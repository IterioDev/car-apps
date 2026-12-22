"use strict";
// Node 8, fake gateway and virtual time only. Never starts Comfort or its native helper.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ambient = require('./ambient');
const source = path.resolve(process.argv[2] || path.join(__dirname, 'comfort.js'));
const service = fs.readFileSync(source, 'utf8');
const start = service.indexOf('    /* ---- ambient ---- */'), end = service.indexOf('    /* ---- seats ---- */');
assert.ok(start >= 0 && end > start, 'ambient implementation boundaries');
let checks = 0;
const eq = (a, b, message) => { assert.deepStrictEqual(a, b, message); checks++; };
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
function fixture(options) {
    options = options || {};
    let now = 100000, sequence = 0;
    const timers = [], calls = [], logs = [], module = { exports: {} };
    const data = { ambient: ambient.settings(null, { on: options.on === undefined ? false : options.on, rgb: [7, 8, 9], bright: 50 }) };
    const car = { mode: 1, ambientOn: true, cond: 5 };
    const state = { inside: true, read: options.read, write: options.write };
    const buses = [{ name: 'lin1', read: [1, 1] }, { name: 'lin2', read: [1, 2] }];
    const context = { module, shuttingDown: false, READ_MS: 15000, Date: class extends Date { static now() { return now; } }, data, car,
        setTimeout: (fn, ms) => { const t = { fn, at: now + ms, id: ++sequence, active: true }; timers.push(t); return t; },
        clearTimeout: t => { if (t) t.active = false; },
        inCar: () => state.inside, push: () => {}, save: () => {}, log: line => logs.push(line),
        diag: { send: async (unit, sid, payload, ms, cleanup, low, gate) => {
            if (gate && options.queued) {
                options.queued(car);
                const why = gate();
                if (why) throw Error(why);
            }
            calls.push({ unit, sid, payload: Array.from(payload), at: now });
            if (sid !== 0x22) return state.write ? state.write(Array.from(payload)) : [];
            if (payload[0] === 0xf1) return options.index || [];
            if (state.read) return state.read(payload, unit);
            throw Object.assign(Error('no answer'), { code: 'timeout' });   // as uds.js's timeout
        } },
        amb: { BUSES: buses, BDC: 64,
            effective: ambient.effective, settings: ambient.settings,
            parse: modules => modules, split: modules => modules,
            key: m => m.bus + '.' + m.nad,
            plan: (modules, settings) => modules.map(m => ({ m, off: !settings.on, rgb: settings.rgb, bright: settings.bright })),
            release: m => [m.nad, 0, 0], frame: (m, rgb, bright) => [m.nad, rgb[0], bright], toAll: () => []
        }
    };
    // 0.6.12: the real writes (all lights NAD 0, then each listed one) over the fake reads
    if (options.real) ['plan', 'toAll', 'frame', 'release', 'key'].forEach(f => { context.amb[f] = ambient[f]; });
    vm.runInNewContext(service.slice(start, end) + '\nmodule.exports = { light, lightSoon, state: () => ({ lit, writing, force, modules: mods, oem }) };', context, { filename: source });
    const advance = async ms => {
        await flush(); const until = now + ms;
        for (let i = 0; i < 1000; i++) {
            const t = timers.filter(t => t.active && t.at <= until).sort((a, b) => a.at - b.at || a.id - b.id)[0];
            if (!t) { now = until; await flush(); return; }
            now = t.at; t.active = false; t.fn(); await flush();
        }
        throw Error('unbounded virtual timer loop');
    };
    const apply = async renew => { const pending = module.exports.light(renew); await advance(500); await pending; };
    const reads = () => calls.filter(c => c.sid === 0x22);
    const writes = () => calls.filter(c => c.sid === 0x2e);
    return { data, car, state, calls, logs, api: module.exports, advance, apply, reads, writes };
}
const modules = payload => [{ bus: 'lin' + payload[1], nad: payload[1], name: 'fixture', zone: 'front', bright: 30 }];
const cases = [];
const test = (name, run) => cases.push({ name, run });
test('BCP lights: verify the gateway index, use its buses for colour and release', async () => {
    const read = (p, unit) => {
        if (unit === 0x40) throw Object.assign(Error('no answer'), { code: 'timeout' });
        return modules(p);
    };
    const t = fixture({ on: true, read, index: [0x62, 0xf1, 0x50, 0x0f, 0x28, 0xb0] });
    await t.apply(true);
    eq(t.reads().map(c => [c.unit, ...c.payload]), [[64, 1, 1], [64, 1, 2], [16, 241, 80], [16, 1, 1], [16, 1, 2]]);
    eq(t.writes().map(c => c.unit), [16, 16]);
    t.data.ambient.on = false;
    await t.apply(true);
    eq(t.writes().slice(2).map(c => [c.unit, c.payload[1]]), [[16, 0], [16, 0]]);
    const other = fixture({ on: true, read, index: [0x62, 0xf1, 0x50, 0x0f, 0x25, 0xf0] });
    await other.apply(true);
    eq(other.reads().length, 3);
    eq(other.writes().length, 0);
});
test('passive BCP inventory waits for occupancy, never for a colour request', async () => {
    const t = fixture({ index: [0x62, 0xf1, 0x50, 15, 40, 176], read: (p, unit) => {
        if (unit === 64) throw Object.assign(Error('gateway'), { gateway: true });
        return ambient.parse([0x62, 0xda, 0x5f, p[1] === 1 ? 5 : 20, 1, 2, 3, 80, 0, 0, 0, 0, 0], 'lin' + p[1]);
    } });
    t.car.ambientOn = t.car.cond = null;
    await t.apply(true);
    eq(t.reads().map(c => c.unit), [64, 64]);
    t.car.cond = 5;
    await t.apply(true);
    eq(t.api.state().modules.length, 2);
    eq(t.api.state().modules.some(m => m.zone === 'roof'), false);
    t.data.ambient.on = true;
    await t.apply(true);
    eq(t.writes().length, 0);
    t.car.ambientOn = true;
    await t.apply(true);
    eq(t.writes().map(c => c.unit), [16, 16]);
});
test('a queued colour cancelled at dispatch needs no release', async () => {
    const t = fixture({ on: true, read: modules, queued: car => { car.ambientOn = false; } });
    await t.apply(true);
    await t.apply(true);
    eq(t.writes().length, 0);
    eq(t.api.state().lit, false);
});
test('native light requires occupancy and stops the round on loss of status', async () => {
    const t = fixture({ on: true, read: modules, write: () => { t.car.ambientOn = null; } });
    t.car.nativeSeen = true;
    t.car.cond = null;
    await t.apply(true);
    eq(t.writes().length, 0);
    t.car.cond = 8;
    await t.apply(true);
    eq(t.writes().length, 1);
    await t.apply(true);
    eq(t.writes().slice(1).map(c => c.payload[1]), [0, 0]);
});
test('disabled startup discovers once, no retries over one minute', async () => {
    const t = fixture(); await t.apply(true); await t.advance(60000);
    eq(t.reads().length, 3); eq(t.writes().length, 0); eq(t.api.state().writing, false);
});
test('repeated disabled renewals and scheduled UI updates do not discover again', async () => {
    const t = fixture(); for (let i = 0; i < 4; i++) await t.apply(true);
    t.api.lightSoon(); await t.advance(1000); eq(t.reads().length, 3); eq(t.api.state().force, false);
});
test('enabled override still discovers and retries missing buses', async () => {
    const t = fixture({ on: true }); await t.apply(true); eq(t.reads().length, 3);
    await t.advance(20000); eq(t.reads().length, 6); eq(t.logs.some(x => x.indexOf('no answer') >= 0), true);
});
test('disabling override prevents previously scheduled discovery retries', async () => {
    const t = fixture({ on: true }); await t.apply(true); t.data.ambient.on = false;
    await t.advance(60000); eq(t.reads().length, 3); eq(t.writes().length, 0); eq(t.api.state().lit, false);
});
test('hardware light OFF and absent cabin readiness: one discovery, no writes, no retries', async () => {
    const a = fixture({ on: true }); a.car.ambientOn = false; await a.apply(true); await a.advance(60000); eq([a.reads().length, a.writes().length], [3, 0]);
    const b = fixture({ on: true }); b.state.inside = false; await b.apply(true); await b.advance(60000); eq([b.reads().length, b.writes().length], [2, 0]);
});
test('losing hardware/readiness prevents pending rediscovery', async () => {
    for (const reason of ['hardware', 'cabin']) {
        const t = fixture({ on: true }); await t.apply(true);
        if (reason === 'hardware') t.car.ambientOn = false; else t.state.inside = false;
        await t.advance(60000); eq(t.reads().length, 3);
    }
});
test('enabling later still discovers and writes normally', async () => {
    const t = fixture({ read: modules }); await t.apply(true); eq([t.reads().length, t.writes().length], [2, 0]);
    t.data.ambient.on = true; await t.apply(true); eq(t.reads().length, 2); eq(t.writes().length, 2); eq(t.api.state().lit, true);
});
test('drive-mode override is evaluated before deciding to discover', async () => {
    const t = fixture({ read: modules }); t.data.ambient.modes = { on: true, rgb: { 1: [10, 20, 30] } };
    await t.apply(true); eq(t.reads().length, 2); eq(t.writes().length, 2);
});
test('settings changed during awaited discovery prevent unwanted writes', async () => {
    let resolveRead;
    const t = fixture({ on: true, read: payload => payload[1] === 1 ? new Promise(resolve => { resolveRead = resolve; }) : modules(payload) });
    const pending = t.api.light(true); await flush(); eq(t.reads().length, 1);
    t.data.ambient.on = false; resolveRead(modules([1, 1])); await pending;
    eq(t.writes().length, 0); eq(t.api.state().lit, false); eq(t.api.state().writing, false);
});
test('latest settings are used after discovery completes', async () => {
    let resolveRead;
    const t = fixture({ on: true, read: payload => payload[1] === 1 ? new Promise(resolve => { resolveRead = resolve; }) : modules(payload) });
    const pending = t.api.light(true); await flush(); t.data.ambient.rgb = [9, 9, 9];
    resolveRead(modules([1, 1])); await pending; eq(t.writes().length, 2); eq(t.writes().every(c => c.payload[1] === 9), true);
});
test('pending partial-discovery retry releases known outputs after disabling', async () => {
    const t = fixture({ on: true, read: payload => { if (payload[1] === 2) throw Error('missing bus'); return modules(payload); } });
    await t.apply(true); eq(t.writes().length, 1); eq(t.api.state().lit, true);
    t.data.ambient.on = false;
    t.state.read = () => { throw Error('both buses now unavailable'); };
    // Let the retry be the next caller: keep the known module even if rediscovery would now fail.
    await t.advance(20000); eq(t.reads().length, 2); eq(t.writes().length, 2);
    eq(t.writes()[1].payload.join(','), '1,0,0'); eq(t.api.state().lit, false); eq(t.api.state().oem['lin1.1'], 30);
});
test('explicit OFF releases owned modules without new discovery', async () => {
    const t = fixture({ on: true, read: modules }); await t.apply(true); t.data.ambient.on = false;
    await t.apply(true); eq(t.reads().length, 2); eq(t.writes().length, 4);
    eq(t.writes().slice(2).every(c => c.payload[1] === 0 && c.payload[2] === 0), true); eq(t.api.state().lit, false);
});
// 0.6.4 (customer M8 2026-11-20): the buses silent at a start while off (car asleep) -> 0 modules all boot
test('buses silent while off: looked for again once wanted', async () => {
    const t = fixture(); await t.apply(true); eq([t.reads().length, t.api.state().modules.length], [3, 0]);
    await t.advance(3600000); eq(t.reads().length, 3);                // off: no looking meanwhile
    t.state.read = modules; t.data.ambient.on = true; await t.apply(true);
    eq(t.reads().length, 5); eq(t.writes().length, 2); eq(t.api.state().lit, true);
    await t.advance(120000); await t.apply(true); eq(t.reads().length, 5);  // all buses answered: no more looking
});
// 0.6.5 (customer M8 2026-11-20): front footwells "faulty" from a read while the car was off, clean later
const faulty = (n) => (payload) => [{ bus: 'lin' + payload[1], nad: payload[1], name: 'fixture', zone: 'front', bright: 30,
    fault: payload[1] === 1 && n-- > 0, faults: payload[1] === 1 && n >= 0 ? ['open load'] : [] }];
test('a fault from the search is read again once, 30 s after the lights are on', async () => {
    const t = fixture({ on: true, read: faulty(1) }); await t.apply(true);
    eq([t.reads().length, t.writes().length, t.api.state().modules[0].fault], [2, 2, true]);
    await t.advance(29000); eq(t.reads().length, 2);
    await t.advance(2000); eq(t.reads().length, 3);                   // only the bus with the faulty light
    eq(t.api.state().modules.map((m) => m.fault).join(), 'false,false'); eq(t.logs.some((x) => /lin1\.1 fixture: no fault now/.test(x)), true);
    await t.advance(600000); await t.apply(true); eq(t.reads().length, 3);   // once
});
test('the inventory logs actual NADs and raw locations before any colour is requested', async () => {
    const t = fixture({ read: p => p[1] === 1 ? [
        { bus: 'lin1', nad: 3, loc: 111, name: 'driver', zone: 'roof' },
        { bus: 'lin1', nad: 9, loc: 112, name: 'passenger', zone: 'roof' }
    ] : [] });
    await t.apply(true);
    eq(t.logs.filter(line => line.includes('NAD=')), ['ambient lin1 NAD=location(hex): 3=6f 9=70']);
    eq(t.reads().length, 2);
    eq(t.writes().length, 0);
});
test('no fault, or the lights off: no fault read', async () => {
    const a = fixture({ on: true, read: modules }); await a.apply(true); await a.advance(120000); eq(a.reads().length, 2);
    const b = fixture({ read: faulty(1) }); await b.apply(true); await b.advance(120000); eq(b.reads().length, 2);
    eq(b.api.state().modules[0].fault, true);                         // off: the search's flag stays
});
test('a fault still there after the read stays, with its kind logged', async () => {
    const t = fixture({ on: true, read: faulty(9) }); await t.apply(true); await t.advance(31000);
    eq([t.reads().length, t.api.state().modules[0].fault], [3, true]); eq(t.logs.some((x) => /fault \(open load\)/.test(x)), true);
});
// 0.6.9 (330e 2026-11-25): the gateway refused both bus reads at the start -> 0 modules all boot
test('a gateway refusal is looked for again after 60 s, a module refusal never', async () => {
    let gw = 2;
    const t = fixture({ on: true, read: (p) => { if (gw-- > 0) throw Object.assign(Error('refused by the gateway'), { code: 0x25, gateway: true }); return modules(p); } });
    await t.apply(true); eq(t.reads().length, 3);
    await t.advance(30000); eq(t.reads().length, 3);                  // not at 20 s
    await t.advance(31000); eq(t.reads().length, 5); eq(t.api.state().modules.length, 2);
    const n = fixture({ on: true, read: () => { throw Object.assign(Error('NRC 10'), { code: 0x10 }); } });
    await n.apply(true); await n.advance(300000); eq(n.reads().length, 2);
});
test('0.6.10: one bus silent, the other refused by the gateway: asked again in 20 s, one retry pending', async () => {
    let first = true;
    const t = fixture({ on: true, read: (p) => {
        if (!first) return modules(p);
        if (p[1] === 2) first = false;
        if (p[1] === 1) throw Object.assign(Error('no answer'), { code: 'timeout' });
        throw Object.assign(Error('refused by the gateway'), { code: 0x25, gateway: true });
    } });
    await t.apply(true); eq(t.reads().length, 3);
    await t.advance(21000); eq(t.reads().length, 5);
    await t.advance(300000); eq(t.reads().length, 5);                // all answered: no second chain
});
test('unchanged enabled output stays deduplicated and renew still writes', async () => {
    const t = fixture({ on: true, read: modules }); await t.apply(true); await t.apply(false);
    eq(t.reads().length, 2); eq(t.writes().length, 2);
    await t.apply(true); eq(t.reads().length, 2); eq(t.writes().length, 4);
});
// 0.6.12 (customer G20 2026-11-30: a retrofitted console light, not in the BDC's list, stayed in the car's colour)
const nads = t => t.writes().map(c => `${c.payload[0] === 0xda ? 'lin1' : 'lin2'}.${c.payload[2]}`);
test('0.6.12: every light of a bus first (NAD 0), then each listed one; unchanged: nothing', async () => {
    const t = fixture({ on: true, read: modules, real: true }); await t.apply(true);
    eq(nads(t), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);
    eq(t.writes()[0].payload, [0xda, 0x5e, 0, 1, 15, 7, 8, 9, 254]);    // the main colour at the listed light's 30 x 50 %
    await t.apply(false); eq(t.writes().length, 4);
    t.data.ambient.rgb = [1, 2, 3]; await t.apply(false); eq(nads(t).slice(4), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);
    await t.apply(true); eq(nads(t).slice(8), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);   // the renewal: all
    // review: zones of their own - no all-lights write (a renewal would flash the main colour over them), back: in full
    t.data.ambient.zones = { front: { rgb: [5, 5, 5] } }; await t.apply(false); eq(nads(t).slice(12), ['lin1.1', 'lin2.2']);
    await t.apply(true); eq(nads(t).slice(14), ['lin1.1', 'lin2.2']);
    t.data.ambient.zones = {}; await t.apply(false); eq(nads(t).slice(16), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);
    // re-review: a zone this car has no light in changes nothing, the all-lights write stays
    t.data.ambient.zones = { roof: { rgb: [5, 5, 5] } }; await t.apply(true); eq(nads(t).slice(20), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);
});
test('0.6.12 re-review: an all-lights write failing 3 times in a row: that bus one light at a time', async () => {
    const t = fixture({ on: true, read: modules, real: true, write: p => { if (p[2] === 0 && p[0] === 0xda) throw Object.assign(Error('NRC 22'), { code: 0x22 }); return []; } });
    for (let i = 0; i < 3; i++) await t.apply(i === 0);
    eq(nads(t).filter(x => x === 'lin1.0').length, 3); eq(t.logs.filter(x => /each light on its own only/.test(x)).length, 1);
    const n = t.writes().length; await t.apply(true); eq(nads(t).slice(n), ['lin2.0', 'lin1.1', 'lin2.2']);
});
test('0.6.12 review: a light the car keeps dimmer is written right after the all-lights write', async () => {
    const t = fixture({ on: true, real: true, read: p => p[1] === 1 ? [{ bus: 'lin1', nad: 1, zone: 'front', bright: 80 }, { bus: 'lin1', nad: 2, zone: 'front', bright: 30 }, { bus: 'lin1', nad: 3, zone: 'front', bright: 80 }] : [] });
    await t.apply(true); eq(nads(t), ['lin1.0', 'lin1.2', 'lin1.1', 'lin1.3']); eq(t.writes().map(c => c.payload[4]), [40, 15, 40, 40]);
});
test('0.6.12 review: a busy all-lights write is tried again; a light whose own write failed is written again', async () => {
    let busy = 1, lost = 1;
    const t = fixture({ on: true, read: modules, real: true, write: p => {
        if (p[2] === 0 && p[0] === 0xda && busy-- > 0) throw Object.assign(Error('NRC 22'), { code: 0x22 });
        if (p[2] === 2 && lost-- > 0) throw Object.assign(Error('no answer'), { code: 'timeout' });
        return [];
    } });
    await t.apply(true); eq(nads(t), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);
    await t.apply(false); eq(nads(t).slice(4), ['lin1.0', 'lin1.1', 'lin2.2']);   // lin1 all again (+ its light), lin2.2 again
    await t.apply(false); eq(t.writes().length, 7);
    await t.apply(true); eq(nads(t).slice(7), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);   // not "each on its own"
});
test('0.6.12: a zone change after a missed all-lights write still rewrites only what changed', async () => {
    let fail = true;
    const t = fixture({ on: true, read: modules, real: true, write: p => { if (p[2] === 0 && p[0] === 0xda && fail) throw Object.assign(Error('no answer'), { code: 'timeout' }); return []; } });
    await t.apply(true); eq(nads(t), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);
    fail = false; await t.apply(false); eq(nads(t).slice(4), ['lin1.0', 'lin1.1']);   // the missed one again, then its bus's light
});
test('0.6.12: the BDC refusing the all-lights write: that bus one light at a time, the gateway refusing: asked again', async () => {
    const t = fixture({ on: true, read: modules, real: true, write: p => {
        if (p[2] === 0 && p[0] === 0xda) throw Object.assign(Error('NRC 31'), { code: 0x31 });
        if (p[2] === 0 && p[0] === 0xe3) throw Object.assign(Error('refused by the gateway (25)'), { code: 0x25, gateway: true });
        return [];
    } });
    await t.apply(true); eq(nads(t), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']);
    eq(t.logs.filter(x => /each light on its own only/.test(x)).length, 1);
    await t.apply(true); eq(nads(t).slice(4), ['lin2.0', 'lin1.1', 'lin2.2']);
});
test('0.6.12: switched off: every light handed back too (NAD 0 first)', async () => {
    const t = fixture({ on: true, read: modules, real: true }); await t.apply(true); t.data.ambient.on = false; await t.apply(true);
    eq(nads(t).slice(4), ['lin1.0', 'lin2.0', 'lin1.1', 'lin2.2']); eq(t.writes().slice(4).every(c => c.payload.slice(3).every(v => v === 0)), true);
    eq(t.api.state().lit, false);
});
test('0.6.12: a busy light read is asked again 2 s later, at most 3 times, then as no answer', async () => {
    let busy = 2;
    const a = fixture({ on: true, read: p => { if (p[1] === 1 && busy-- > 0) throw Object.assign(Error('NRC 21'), { code: 0x21 }); return modules(p); } });
    const pa = a.api.light(true); await a.advance(1000); eq(a.reads().length, 1); await a.advance(5000); await pa;
    eq(a.reads().map(c => c.payload[1]), [1, 1, 1, 2]); eq(a.api.state().modules.length, 2);
    const b = fixture({ on: true, read: p => { if (p[1] === 1) throw Object.assign(Error('NRC 21'), { code: 0x21 }); return modules(p); } });
    const pb = b.api.light(true); await b.advance(6000); await pb;
    eq(b.reads().map(c => c.payload[1]), [1, 1, 1, 2]); eq(b.logs.some(x => /ambient lin1: NRC 21/.test(x)), true);
    await b.advance(26000); eq(b.reads().length, 8);                 // missed: the 20 s search again (3 + 1)
});
(async () => {
    const results = [];
    for (const c of cases) {
        try { await c.run(); results.push({ name: c.name, pass: true }); }
        catch (error) { results.push({ name: c.name, pass: false, error: error.message }); }
    }
    console.log(JSON.stringify({ node: process.version, source, assertions: checks, cases: results, vehicleIO: false }, null, 2));
    if (results.some(x => !x.pass)) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
