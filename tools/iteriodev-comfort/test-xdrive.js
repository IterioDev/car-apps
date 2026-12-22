'use strict';
// 0.6.14: {op:'xdrive'} - the front axle off / on through the DSC's own switch. Node 8, Linux (a unix socket). All units are fake.
// Part 1: createXdrive alone. Part 2: the whole service with this file as its hmictl (`serve`).
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), net = require('net'), os = require('os');
const { spawn } = require('child_process');
const hex = (a) => Buffer.from(a).toString('hex');

/* the car: a DSC that takes the write only in 10 03, a DME (OBD speed / rpm), the transfer case */
function units(c) {
    let session = 1;
    return (t, sid, d) => {
        const key = `${t.toString(16)} ${sid.toString(16)} ${hex(d)}`;
        if (c.nrc && c.nrc[key] !== undefined) return [0x7f, sid, c.nrc[key]];
        if (c.silent && c.silent.indexOf(key) >= 0) return null;
        if (key === '12 1 0c0d') return [0x41].concat(c.rpm === null ? [] : [0x0c, (c.rpm * 4) >> 8, (c.rpm * 4) & 255], c.speed === null ? [] : [0x0d, c.speed]);
        if (key === '29 22 f150') return [0x62, 0xf1, 0x50].concat(c.index);
        if (key === '29 22 dbe1') return [0x62, 0xdb, 0xe1, c.rpm >= 50 ? c.on : 0];
        if (t === 0x29 && sid === 0x10) { session = d[0]; return [0x50, d[0], 0, 50, 1, 244]; }
        if (t === 0x29 && sid === 0x2e) {
            if (session !== 3) return [0x7f, sid, 0x7f];
            if (c.rpm >= 50 && c.index[1] !== 0x28) return [0x7f, sid, 0x33];
            c.on = d[2]; return [0x6e, 0xdb, 0xe1];
        }
        if (key === '19 22 db32') return [0x62, 0xdb, 0x32, 0, 0, 0, 0x20, 0, 0, 0, c.on ? 0x20 : 0xe8];
        return [0x7f, sid, 0x31];
    };
}
const G20 = [0x0f, 0x25, 0x10], G30N = [0x0f, 0x28, 0x50];

if (process.argv[2] === 'serve') {                     // the fake hmictl: every diagnostic request in FAKE_LOG, the car in FAKE_CAR
    // FAKE_HOLD: this answer comes after 1.3 s (10 03: 2.4 s), a getter sent meanwhile is held 1 s longer, and the car starts to move in between
    const answer = units(JSON.parse(process.env.FAKE_CAR)), slow = process.env.FAKE_SLOW || '', hold = process.env.FAKE_HOLD || '', D = /^12/.test(hold) ? 1300 : 2400; let late = 0;
    require('readline').createInterface({ input: process.stdin }).on('line', (l) => {
        if (/^(sub|poll) /.test(l)) { console.log('ok'); return; }
        const m = /^call 0xf8a6 128 1 1 f2(..)(..)00(.{4})(.{8})(.*)00$/.exec(l);
        if (l === 'call 0xb519 1 8 1') fs.appendFileSync(process.env.FAKE_LOG, 'getter\n');
        if (!m) { const wait = late - Date.now(), say = (t) => (wait > 0 ? setTimeout(() => console.log('error timeout'), wait) : console.log(t)); say(l === 'call 0xb519 1 8 1' && process.env.FAKE_SPEED ? 'ok ' + process.env.FAKE_SPEED : 'error not offered'); return; }
        const t = parseInt(m[1], 16), sid = parseInt(m[2], 16), d = Array.from(Buffer.from(m[5], 'hex')), key = `${m[1]} ${m[2]} ${m[5]}`;
        assert.strictEqual(parseInt(m[3], 16), d.length); assert.strictEqual(parseInt(m[4], 16), d.length);
        fs.appendFileSync(process.env.FAKE_LOG, key + '\n'); console.log('ok 00000001');
        const u = answer(t, sid, d); if (!u) return;
        if (key === hold) { late = Date.now() + D + 1000; setTimeout(() => console.log('ev 0xb519 0x8008 0640'), D + 500); }
        const b = Buffer.concat([Buffer.from([0xf0, 0xf2, 0x71, 1, 0x0f, 0x0b, t, 0, u.length]), Buffer.from(u)]);
        setTimeout(() => console.log(`ev 0xf8a6 0x8001 ${('0000000' + b.length.toString(16)).slice(-8)}${b.toString('hex')}000c00000000`), key === hold ? D : key === slow ? 700 : 5);
    }).on('close', () => process.exit(0));
    return;
}

const src = fs.readFileSync(path.join(__dirname, 'comfort.js'), 'utf8');
const fn = (name) => { const a = src.indexOf(`function ${name}(`), m = /\r?\n\}\r?\n/.exec(src.slice(a)); return src.slice(a, a + m.index + m[0].length); };
const ctx = { Buffer, Date }; vm.runInNewContext(`${fn('createXdrive')}${fn('diagAllowed')}\nthis.make = createXdrive; this.allowed = diagAllowed;`, ctx);

let clock = 0;
function bench(over, opt) {
    const c = Object.assign({ on: 1, speed: 0, rpm: 0, index: G20 }, over), o = opt || {}, sent = [], log = [], answer = units(c);
    const send = (t, sid, d, ms, cleanup, gate) => new Promise((res, rej) => setImmediate(() => {
        const key = `${t.toString(16)} ${sid.toString(16)} ${hex(d)}`;
        if (o.before) o.before(key, c);
        const why = gate ? gate() : ''; if (why) { rej(new Error(why)); return; }
        sent.push(key + (cleanup ? ' cleanup' : ''));
        if (o.gateway === key) { rej(Object.assign(new Error('refused by the gateway (25)'), { code: 0x25, gateway: true })); return; }
        const u = answer(t, sid, Array.from(d));
        if (!u) rej(Object.assign(new Error('no answer'), { code: 'timeout' }));
        else if (u[0] === 0x7f) rej(Object.assign(new Error('NRC ' + u[2].toString(16)), { code: u[2] })); else res(u);
    }));
    const x = ctx.make({ send, moving: () => !!c.moving, seatWork: () => !!c.seat, log: (m) => log.push(m), now: () => clock });
    return { x, c, sent, log };
}
const R = { index: '29 22 f150', sw: '29 22 dbe1', obd: '12 1 0c0d', ext: '29 10 03', off: '29 2e dbe100', on: '29 2e dbe101', end: '29 10 01 cleanup', tc: '19 22 db32' };
const writes = (b) => b.sent.filter((s) => /^\w+ (?!22|1 |10 )/.test(s));
let n = 0; const eq = (a, b, m) => { assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m); n++; };

(async () => {
    // the write, byte by byte, and nothing else
    let b = bench(); eq(await b.x.run(0), { ok: true, on: 0, running: false, state: 'off', back: false }); eq(b.sent, [R.index, R.sw, R.obd, R.ext, R.off, R.end, R.tc]); eq(b.log.length, 1);
    // the variant is not known: 2WD all the same, as Dyno Mode
    b = bench({ silent: [R.index] }); eq(await b.x.run(0), { ok: true, on: 0, running: false, state: 'off', back: false }); b = bench({ nrc: { [R.index]: 0x31 } }); eq((await b.x.run(0)).ok, true);
    // back on: only DSC_G30N, with the engine running too
    b = bench({ on: 0 }); let r = await b.x.run(1); eq([r.ok, r.why], [false, 'variant']); eq(b.sent, [R.index]);
    b = bench({ on: 0, rpm: 700, index: G30N }); eq(await b.x.run(1), { ok: true, on: 1, running: true, state: 'on', back: true }); eq(b.sent, [R.index, R.sw, R.obd, R.ext, R.on, R.end, R.tc]);
    b = bench({ rpm: 700, index: G30N }); eq(await b.x.run(0), { ok: true, on: 0, running: true, state: 'off', back: true });
    b = bench({ on: 0, index: [] }); eq((await b.x.run(1)).why, 'variant'); b = bench({}, {}); b.c.silent = [R.index]; eq((await b.x.run(1)).why, 'failed'); eq(writes(b), []);
    // the engine running: this DSC refuses, then it is not asked again with the engine running; with it off it is
    b = bench({ rpm: 700 }); r = await b.x.run(0); eq([r.ok, r.why, r.state], [false, 'engine', 'on']); eq(b.sent, [R.index, R.sw, R.obd, R.ext, R.off, R.end, R.tc]);
    b.sent.length = 0; eq((await b.x.run(0)).why, 'engine'); eq(b.sent, [R.index, R.sw, R.obd]); b.c.rpm = 0; eq((await b.x.run(0)).ok, true);
    // only the DSC's no to the write for its conditions (22, 33) says that: not busy, not a refused session, nothing with the engine off
    for (const [over, why] of [[{ rpm: 700, nrc: { [R.off]: 0x21 } }, 'dsc'], [{ rpm: 700, nrc: { [R.off]: 0x72 } }, 'dsc'], [{ rpm: 700, nrc: { [R.ext]: 0x22 } }, 'dsc'], [{ rpm: 700, nrc: { [R.ext]: 0x33 } }, 'dsc'], [{ rpm: 0, nrc: { [R.off]: 0x22 } }, 'dsc'],
        [{ rpm: 700, silent: [R.off] }, 'failed'], [{ rpm: 700, nrc: { [R.off]: 0x22 } }, 'engine'], [{ rpm: 700, nrc: { [R.off]: 0x33 } }, 'engine']]) {
        b = bench(over); eq((await b.x.run(0)).why, why); b.c.nrc = b.c.silent = null; b.c.rpm = 700; b.c.index = G30N; eq((await b.x.run(0)).ok, why !== 'engine', JSON.stringify(over));
    }
    // no write: moving (OBD, our own speed), no speed, no rpm, no OBD answer, a seat moving, no switch in the DSC, a bad value
    for (const [over, why] of [[{ speed: 1 }, 'moving'], [{ speed: 120 }, 'moving'], [{ moving: true }, 'moving'], [{ speed: null }, 'speed'], [{ rpm: null }, 'speed'], [{ silent: [R.obd] }, 'speed'],
        [{ nrc: { [R.obd]: 0x12 } }, 'speed'], [{ seat: true }, 'seat'], [{ nrc: { [R.sw]: 0x31 } }, 'variant'], [{ silent: [R.sw] }, 'failed']]) {
        b = bench(over); r = await b.x.run(0); eq([r.ok, r.why], [false, why], JSON.stringify(over)); eq(writes(b), []); eq(b.sent.indexOf(R.ext), -1); eq(b.x.busy(), false);
    }
    for (const v of [undefined, null, '0', '1', true, false, 2, -1, 0.5, [0], {}]) { b = bench(); eq((await b.x.run(v)).why, 'bad'); eq(b.sent, []); }
    // it starts to move after the speed reading: before 10 03, and between 10 03 and the write (10 01 follows)
    b = bench({}, { before: (k, c) => { if (k === R.ext) c.moving = true; } }); eq((await b.x.run(0)).why, 'moving'); eq(b.sent, [R.index, R.sw, R.obd]);
    b = bench({}, { before: (k, c) => { if (k === R.off) c.moving = true; } }); eq((await b.x.run(0)).why, 'moving'); eq(b.sent, [R.index, R.sw, R.obd, R.ext, R.end, R.tc]);
    // the reading too old when the step leaves the queue
    b = bench({}, { before: (k) => { if (k === R.ext) clock += 2001; } }); eq((await b.x.run(0)).why, 'failed'); eq(b.sent, [R.index, R.sw, R.obd]);
    b = bench({}, { before: (k) => { if (k === R.off) clock += 5001; } }); eq((await b.x.run(0)).why, 'failed'); eq(writes(b), []); eq(b.sent.indexOf(R.end) > 0, true);
    // refusals and silence: 10 01 always, once; the transfer case tells the state
    b = bench({ nrc: { [R.ext]: 0x22 } }); eq((await b.x.run(0)).why, 'dsc'); eq(b.sent, [R.index, R.sw, R.obd, R.ext, R.end, R.tc]);
    b = bench({ silent: [R.off] }); r = await b.x.run(0); eq([r.why, r.error, r.state], ['failed', 'no answer', 'on']); eq(b.sent, [R.index, R.sw, R.obd, R.ext, R.off, R.end, R.tc]);
    b = bench({}, { gateway: R.off }); r = await b.x.run(0); eq([r.why, /gateway/.test(r.error)], ['failed', true]); eq(b.sent.indexOf(R.end) > 0, true);
    b = bench({ rpm: 700 }, { gateway: R.off }); await b.x.run(0); b.sent.length = 0; await b.x.run(0); eq(b.sent.indexOf(R.ext) > 0, true, 'a gateway refusal is not the DSC\'s word');
    b = bench({ silent: ['29 10 01', R.tc] }); eq(await b.x.run(0), { ok: true, on: 0, running: false, state: null, back: false }); eq(b.x.busy(), false);
    // one at a time
    b = bench(); const p = b.x.run(0); eq(b.x.busy(), true); eq((await b.x.run(0)).why, 'busy'); eq((await b.x.run(1)).why, 'busy'); eq((await p).ok, true); eq(writes(b).length, 1); eq(b.x.busy(), false);
    // the general relay still lets none of it through
    for (const [t, s, d] of [[0x29, 0x2e, [0xdb, 0xe1, 0]], [0x29, 0x2e, [0xdb, 0xe1, 1]], [0x29, 0x10, [3]], [0x29, 0x10, [1]], [0x19, 0x2e, [0xdf, 0xf2, 0, 0]], [0x29, 0x11, [1]], [0x29, 0x31, [1, 0, 0]]]) eq(ctx.allowed({ target: t, sid: s, data: d }), false);
    console.log(`xdrive: ${n} checks (the switch alone)`);

    /* the service itself */
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comfort-xd-')), wait = (ms) => new Promise((res) => setTimeout(res, ms));
    async function service(car, opt) {
        const o = opt || {}, id = path.join(dir, String(Math.random()).slice(2)), LOG = id + '.log', CTL = path.join(id, 'ctl.sock'), ROOT = path.join(id, 'root.sock'); fs.mkdirSync(id); fs.writeFileSync(LOG, '');
        const p = spawn(process.execPath, [path.join(__dirname, 'comfort.js')], { stdio: ['ignore', 'pipe', 'inherit'], env: Object.assign({}, process.env, { COMFORT_CTL: CTL, COMFORT_DATA: path.join(id, 'data.json'),
            COMFORT_RESET: id + '.reset', COMFORT_HMICTL: __filename, FAKE_LOG: LOG, FAKE_SLOW: o.slow || '', FAKE_HOLD: o.hold || '', FAKE_SPEED: o.speed || '', FAKE_CAR: JSON.stringify(Object.assign({ on: 1, speed: 0, rpm: 0, index: G20 }, car)) }) });
        let out = ''; p.stdout.on('data', (d) => { out += d; });
        const gone = new Promise((res) => p.on('exit', (code) => res(code)));
        for (let i = 0; i < 100 && !fs.existsSync(ROOT); i++) await wait(50);
        const lines = [], c = net.connect(o.open ? CTL : ROOT); let buf = '';
        c.on('error', () => {}); c.on('data', (d) => { buf += d; for (let k; (k = buf.indexOf('\n')) >= 0; buf = buf.slice(k + 1)) lines.push(JSON.parse(buf.slice(0, k))); });
        const until = async (f, ms) => { for (let i = 0; i < (ms || 8000) / 20; i++) { const v = f(); if (v) return v; await wait(20); } throw new Error('timeout\n' + out); };
        const sent = () => fs.readFileSync(LOG, 'utf8').split('\n').filter((l) => /^(29|19) /.test(l) || l === '12 01 0c0d');
        return { p, c, lines, until, sent, gone, log: LOG, CTL, ROOT, out: () => out, ask: (q) => c.write(JSON.stringify(q) + '\n'), reply: () => until(() => (lines.find((l) => l.xdrive) || {}).xdrive) };
    }
    const FULL = ['29 22 f150', '29 22 dbe1', '12 01 0c0d', '29 10 03', '29 2e dbe100', '29 10 01', '19 22 db32'];
    // the public socket (0666, as before) knows the command but refuses it; root's socket is 0600
    let s = await service({}, { open: true }); eq((await s.until(() => s.lines.find((l) => l.state))).state.xdrive, false); s.ask({ op: 'xdrive', id: 'p', on: 0, root: true });
    eq(await s.reply(), { id: 'p', ok: false, on: null, why: 'root', error: 'root only', state: null }); eq(s.sent(), []); eq([fs.statSync(s.CTL).mode & 0o777, fs.statSync(s.ROOT).mode & 0o777], [0o666, 0o600]);
    s.ask({ op: 'diag', id: 2, target: 0x19, sid: 0x22, data: [0xdb, 0x32] }); eq((await s.until(() => s.lines.find((l) => l.diag))).diag.ok, true, 'reads as before'); s.p.kill('SIGTERM'); eq(await s.gone, 0);
    s = await service({}); eq((await s.until(() => s.lines.find((l) => l.state))).state.xdrive, false, 'told to every client');
    s.ask({ op: 'diag', id: 1, target: 0x29, sid: 0x2e, data: [0xdb, 0xe1, 0] }); eq((await s.until(() => s.lines.find((l) => l.diag))).diag.error, 'not allowed');
    s.ask({ op: 'xdrive', id: 'a', on: 0, target: 0x40, data: [1, 2, 3] }); eq(await s.reply(), { id: 'a', ok: true, on: 0, running: false, state: 'off', back: false }); eq(s.sent(), FULL);
    s.p.kill('SIGTERM'); eq(await s.gone, 0);
    s = await service({}, { speed: '0100' }); await wait(2600); s.ask({ op: 'xdrive', id: 'b', on: 0 }); eq((await s.reply()).why, 'moving', 'the head unit\'s own speed, 4 km/h'); eq(s.sent(), FULL.slice(0, 3)); s.p.kill('SIGTERM'); await s.gone;
    // the car starts to move while the step waits for hmictl behind a getter that hangs: before 10 03, and before the write
    const getter = async () => { const k = () => fs.readFileSync(s.log, 'utf8').split('getter').length, a = k(); await s.until(() => k() > a); await wait(1200); };      // the next one falls into the wait
    s = await service({}, { hold: '12 01 0c0d', speed: '0000' }); await getter(); s.ask({ op: 'xdrive', id: 'f', on: 0 }); eq(['moving', 'failed'].indexOf((await s.reply()).why) >= 0, true); eq(s.sent(), FULL.slice(0, 3)); s.p.kill('SIGTERM'); eq(await s.gone, 0);
    s = await service({}, { hold: '29 10 03', speed: '0000' }); s.ask({ op: 'xdrive', id: 'g', on: 0 }); eq(['moving', 'failed'].indexOf((await s.reply()).why) >= 0, true); eq(s.sent(), FULL.slice(0, 4).concat(FULL.slice(5))); s.p.kill('SIGTERM'); eq(await s.gone, 0);
    // the client goes in the middle: the job ends as always
    s = await service({}, { slow: '29 10 03' }); s.ask({ op: 'xdrive', id: 'c', on: 0 }); await s.until(() => s.sent().indexOf('29 10 03') >= 0); s.c.destroy(); await s.until(() => s.sent().length === 7); eq(s.sent(), FULL); s.p.kill('SIGTERM'); eq(await s.gone, 0);
    // the service is stopped while 10 03 is out: no write, 10 01 still goes. While the write is out: 10 01 too
    s = await service({}, { slow: '29 10 03' }); s.ask({ op: 'xdrive', id: 'd', on: 0 }); await s.until(() => s.sent().indexOf('29 10 03') >= 0); s.p.kill('SIGTERM'); eq(await s.gone, 0); eq(s.sent(), FULL.slice(0, 4).concat('29 10 01'));
    s = await service({}, { slow: '29 2e dbe100' }); s.ask({ op: 'xdrive', id: 'e', on: 0 }); await s.until(() => s.sent().indexOf('29 2e dbe100') >= 0); s.p.kill('SIGTERM'); eq(await s.gone, 0); eq(s.sent(), FULL.slice(0, 6));
    console.log(`xdrive: ${n} checks in all, ok`); process.exit(0);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
