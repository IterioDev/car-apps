'use strict';
// 0.6.6: the control socket's diag op - any read (22 + 2-byte DID, any unit), writes only the ambient light's. Node 8.
// 0.6.13: the cluster tool's KOMBI reset (11 01 to 0x60: parked 3 s, no seat work, one a minute) and the DME ethanol read
// (23 14 B00060D2 01 to 0x12)
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), EE = require('events');
const src = fs.readFileSync(path.join(__dirname, 'comfort.js'), 'utf8');
const fn = (name) => {                                // one top-level function, CRLF or LF
    const a = src.indexOf(`function ${name}(`), m = /\r?\n\}\r?\n/.exec(src.slice(a));
    return src.slice(a, a + m.index + m[0].length);
};
const ctx = {};
vm.runInNewContext(`${fn('diagAllowed')}${fn('resetRefused')}\nthis.f = diagAllowed; this.r = resetRefused;`, ctx);
const ok = (target, sid, data) => ctx.f({ target, sid, data });
assert.strictEqual(ok(0x07, 0x22, [0xdd, 0xbc]), true, 'the SME battery %');
assert.strictEqual(ok(0x12, 0x22, [0x40, 0x0a]), true, 'a DME read (boost)');
assert.strictEqual(ok(0x10, 0x22, [0xf1, 0x90]), true, 'the VIN');
assert.strictEqual(ok(0x40, 0x22, [0xda, 0x5f]), true, 'the ambient table, as before');
assert.strictEqual(ok(0x40, 0x22, [0xda]), false, 'a 1-byte DID');
assert.strictEqual(ok(0x100, 0x22, [0xf1, 0x90]), false, 'no such unit');
assert.strictEqual(ok(0x12, 0x2e, [0x40, 0x0a, 0]), false, 'no other write');
assert.strictEqual(ok(0x40, 0x2e, [0xda, 0x5e, 1, 1, 100, 0, 0, 254, 254]), true, 'the ambient write, as before');
assert.strictEqual(ok(0x40, 0x22, [0xda, 300]), false, 'bytes 0-255 only');

// 0.6.13 the reset's shape (when: resetRefused, below)
assert.strictEqual(ok(0x60, 0x11, [0x01]), true, 'the KOMBI hardReset');
assert.strictEqual(ok(0x40, 0x11, [0x01]), false, '11 01 to the BDC');
assert.strictEqual(ok(0x12, 0x11, [0x01]), false, '11 01 to the DME');
assert.strictEqual(ok('0x60', 0x11, [0x01]), false, '11: the target as a string');
assert.strictEqual(ok(96, '17', [0x01]), false, '11: the sid as a string');
assert.strictEqual(ok(0x60, 0x11, [0x81]), false, '11 81 (no positive answer)');
assert.strictEqual(ok(0x60, 0x11, [0x01, 0x00]), false, '11 with 2 bytes');
assert.strictEqual(ok(0x60, 0x11, []), false, '11 without a type');
assert.strictEqual(ok(0x60, 0x11, [0x02]), false, 'keyOffOnReset');
assert.strictEqual(ok(0x60, 0x11, [0x03]), false, 'softReset');
assert.strictEqual(ok(0x60, 0x11, [1.5]), false, '11: a non-integer byte');
assert.strictEqual(ok(0x60, 0x11, ['1']), false, '11: a string byte');
// the DME memory read: the listed address only
const rd = [0x14, 0xb0, 0x00, 0x60, 0xd2, 0x01];
assert.strictEqual(ok(0x12, 0x23, rd), true, 'the ethanol read');
assert.strictEqual(ok('0x12', 0x23, rd), false, '23: the target as a string');
assert.strictEqual(ok(0x12, '35', rd), false, '23: the sid as a string');
assert.strictEqual(ok(0x40, 0x23, rd), false, '23 to the BDC');
assert.strictEqual(ok(0x60, 0x23, rd), false, '23 to the KOMBI');
assert.strictEqual(ok(0x12, 0x23, [0x14, 0xb0, 0x00, 0x60, 0xd3, 0x01]), false, 'another address');
assert.strictEqual(ok(0x12, 0x23, [0x14, 0x00, 0x1a, 0x2b, 0x3c, 0x01]), false, 'another address (2)');
assert.strictEqual(ok(0x12, 0x23, rd.slice(0, 5)), false, '23 with 5 bytes');
assert.strictEqual(ok(0x12, 0x23, rd.concat([0])), false, '23 with 7 bytes');
assert.strictEqual(ok(0x12, 0x23, [0x24, 0xb0, 0x00, 0x60, 0xd2, 0x01]), false, 'ALFID 24');
assert.strictEqual(ok(0x12, 0x23, [0x14, 0xb0, 0x00, 0x60, 0xd2, 0x02]), false, 'size 2');
assert.strictEqual(ok(0x12, 0x23, [0x14, 0xb0, 0x00, 0x60, 0xd2, 0x00]), false, 'size 0');
assert.strictEqual(ok(0x12, 0x23, [0x14, 0xb0, 0x00, 0x60, 0xd2, 1.0000001]), false, '23: a non-integer byte');
assert.strictEqual(ok(0x12, 0x23, [0x14, 0xb0, 256, 0x60, 0xd2, 0x01]), false, '23: a byte over 255');
assert.strictEqual(ok(0x12, 0x23, [0x14, 0xb0, -1, 0x60, 0xd2, 0x01]), false, '23: a negative byte');
assert.strictEqual(ok(0x12, 0x23, [0x14, 'b0', 0x00, 0x60, 0xd2, 0x01]), false, '23: a string byte');
assert.strictEqual(ok(0x12, 0x23, '14b00060d201'), false, '23: data not an array');
// resetRefused({ speed fresh or null, zeroMs, busy, now, last }) - ms on a monotonic clock
const r = (o) => ctx.r(Object.assign({ speed: 0, zeroMs: 3000, busy: false, now: 5000, last: null }, o));
assert.strictEqual(r({}), '', 'parked 3 s, no reset yet');
assert.strictEqual(r({ speed: 1 }), 'not parked', 'moving (1/64 km/h)');
assert.strictEqual(r({ speed: 64 * 50 }), 'not parked', 'moving (50 km/h)');
assert.strictEqual(r({ speed: null }), 'not parked (no fresh speed)', 'speed stale / unknown');
assert.strictEqual(r({ speed: undefined }), 'not parked (no fresh speed)', 'speed undefined');
assert.strictEqual(r({ zeroMs: 2900 }), 'not parked (standing under 3 s)', '0 for 2.9 s');
assert.strictEqual(r({ zeroMs: 0 }), 'not parked (standing under 3 s)', '0 just now');
assert.strictEqual(r({ zeroMs: undefined }), 'not parked (standing under 3 s)', '0 since unknown');
assert.strictEqual(r({ busy: true }), 'a seat is moving', 'seat work');
assert.strictEqual(r({ now: 5000 + 59999, last: 5000 }), 'one reset a minute', 'a second reset within a minute');
assert.strictEqual(r({ now: 5000 + 60000, last: 5000 }), '', 'a minute later: allowed again');
assert.strictEqual(r({ now: 5000, last: 9000 }), '', 'a last one ahead of now (a broken file): none');
assert.strictEqual(r({ speed: 64, now: 65000, last: 5000 }), 'not parked', 'a minute later but moving');

// the service's own wiring (request(): its speed reading and 0-hold, SPEED_FRESH_MS, seat work, the clock, RESET_FILE,
// the queue's gate, the log) - fakes as test-standing.js; the UDS queue is held until leave(), which asks the gate as
// uds.js pump() does (uds.js --test: the real one)
const RESET = '/run/iteriodev-comfort-reset';
function service(files, clock) {                      // files: the fake disk; clock: { now (Date.now), sec (process.hrtime) }
    const sent = [], logs = [], replies = [], queued = [], fail = { mem: '' };
    const fakefs = { readFileSync: (p) => { if (!(p in files)) throw new Error('ENOENT ' + p); return files[p]; },
        writeFileSync: (p, s) => { files[p] = String(s); }, mkdirSync() {}, unlinkSync() {}, chmodSync() {},
        statSync: () => ({ size: 0 }), appendFileSync() {}, renameSync() {} };
    const server = new EE(); server.listen = (p, f) => { if (f) f(); };
    class Uds { send(t, s, d, ms, cleanup, low, gate) { return new Promise((res, rej) => queued.push({ t, s, d, ms, low, gate, res, rej })); } onEvent() {} }
    const leave = () => {
        const q = queued.shift(), no = q.gate ? q.gate() : '';
        if (no) { q.rej(new Error(no)); return; }
        sent.push([q.t, q.s].concat(q.d));
        if (q.s === 0x23 && fail.mem) q.rej(Object.assign(new Error(fail.mem), { code: 0x31 }));
        else q.res(q.s === 0x11 ? [0x51, 0x01] : [0x63, 0x2a]);
    };
    class Mover { constructor() { this.pos = { driver: {}, passenger: {} }; } axes() { return []; } hall() { return false; } halt() {} probe() {} }
    const req = (id) => ({ fs: fakefs, net: { createServer: () => server }, path, child_process: { spawn() {} }, './uds': { Uds },
        './seat': { Mover, AXES: [] }, './ambient': require('./ambient') })[id];
    const c = { module: { exports: {} }, require: req, __dirname, Buffer, console: { log: (m) => logs.push(m) },
        Date: class extends Date { static now() { return clock.now; } }, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1,
        process: { argv: [], env: {}, umask: () => 0, on() {}, exit() {}, hrtime: () => [clock.sec, 0] } };
    const marker = '    subscribe();\n    setInterval', s = src.replace(/\r\n/g, '\n');
    assert(s.includes(marker));
    vm.runInNewContext(s.replace(marker, '    module.exports.h = { car, request, speed, mover, job: (j) => { busyJob = j; } };return;\n    setInterval'), c);
    const h = c.module.exports.h;
    return { h, sent, replies, queued, fail, diagLogs: () => logs.filter((l) => /^diag /.test(l)),
        ask: (target, sid, data) => h.request({ write: (l) => replies.push(JSON.parse(l).diag) }, { op: 'diag', id: 1, target, sid, data }),
        feed: (v) => h.speed(v.toString(16).padStart(4, '0') + '00'), leave };
}
(async () => {
    const tick = () => new Promise((res) => setImmediate(res));
    const files = {}, clock = { now: 1764500000000, sec: 50 }, wall = (ms) => { clock.now += ms; }, exp = [];
    let x = service(files, clock);
    const last = () => x.replies[x.replies.length - 1], L = (m) => exp.push(`diag 60 11 01: ${m}`);
    const ask = async () => { x.ask(0x60, 0x11, [1]); await tick(); };
    const go = async () => { x.leave(); await tick(); };          // the request leaves the UDS queue
    const refused = (why) => { assert.deepStrictEqual([x.queued.length, last()], [0, { id: 1, ok: false, error: why }]); L(why); };
    const hold = (ms) => { for (let t = 0; t < ms; t += 1000) { wall(1000); x.feed(0); } };   // 0 read every second
    const STALE = 'not parked (no fresh speed)', SHORT = 'not parked (standing under 3 s)', MIN = 'one reset a minute', SEAT = 'a seat is moving';
    // refused when asked: nothing queued
    await ask(); refused(STALE);                                  // no speed yet
    x.feed(64); await ask(); refused('not parked');
    x.feed(0); await ask(); refused(SHORT);                       // 0 just now
    wall(2900); x.feed(0); await ask(); refused(SHORT);           // 2.9 s
    wall(100); x.feed(0); await ask();                            // 3 s: queued not behind the relay's reads, 1.5 s, a gate
    assert.deepStrictEqual([x.queued.length, x.queued[0].low, x.queued[0].ms, typeof x.queued[0].gate, x.sent.length], [1, false, 1500, 'function', 0]);
    await go();
    assert.deepStrictEqual([x.sent, last(), files[RESET]], [[[0x60, 0x11, 1]], { id: 1, ok: true, uds: '5101' }, '50000']);
    L('5101');
    x.feed(64); wall(1000); x.feed(0); await ask(); refused(SHORT);   // moving between: the 0-hold starts again
    wall(3000); await ask(); refused(STALE);
    x.feed(0); await ask(); refused(SHORT);                       // after a stale gap too
    hold(3000);
    clock.sec += 30; await ask(); refused(MIN);                   // 30 s after the one sent
    wall(-3600000); x.feed(0); hold(3000); clock.sec += 29; await ask(); refused(MIN);   // 59 s; the wall clock set back an hour
    clock.sec += 1; await ask(); await go();                      // 60 s
    assert.deepStrictEqual([x.sent.length, last().ok, files[RESET]], [2, true, '110000']); L('5101');
    // seat / column work: refused when asked, or when the reset would leave the queue
    clock.sec += 60; hold(1000);
    x.h.mover.busy = true; await ask(); refused(SEAT);
    x.h.mover.busy = false; x.h.mover.next = {}; await ask(); refused(SEAT);
    x.h.mover.next = null; x.h.job('back'); await ask(); refused(SEAT);
    x.h.job(null); await ask(); x.h.mover.busy = true; await go();
    assert.deepStrictEqual([x.sent.length, last()], [2, { id: 1, ok: false, error: SEAT }]); L(SEAT);
    x.h.mover.busy = false;
    // parked when asked, moving / stale by the time it leaves the queue: refused, never sent, the minute not started
    await ask(); x.feed(64); await go();
    assert.deepStrictEqual([x.sent.length, last().error], [2, 'not parked']); L('not parked');
    x.feed(0); hold(3000); await ask(); wall(3000); await go();
    assert.deepStrictEqual([x.sent.length, last().error], [2, STALE]); L(STALE);
    // two queued at once: the second refused when it leaves
    x.feed(0); hold(3000); x.ask(0x60, 0x11, [1]); await ask();
    assert.strictEqual(x.queued.length, 2);
    await go(); await go();
    assert.deepStrictEqual([x.sent.length, x.replies.slice(-2), files[RESET]], [3, [{ id: 1, ok: true, uds: '5101' }, { id: 1, ok: false, error: MIN }], '170000']);
    L('5101'); L(MIN);
    // wrong target / length / strings: not even queued
    x.ask(0x40, 0x11, [1]); x.ask(0x60, 0x11, [1, 0]); x.ask('0x60', 0x11, [1]); x.ask(0x60, 0x11, [0x81]); await tick();
    assert.deepStrictEqual([x.queued.length, x.replies.slice(-4).map((d) => d.error)], [0, ['not allowed', 'not allowed', 'not allowed', 'not allowed']]);
    // a restart (same boot): the last reset from RESET_FILE; this service's log checked first
    const restart = () => { assert.deepStrictEqual(x.diagLogs(), exp); exp.length = 0; x = service(files, clock); };
    clock.sec += 5; restart();
    x.feed(0); hold(3000); await ask(); refused(MIN);
    clock.sec += 55; await ask(); await go();
    assert.deepStrictEqual([last().ok, files[RESET]], [true, '230000']); L('5101');
    // unreadable, broken or ahead-of-now file: none
    for (const bad of ['', 'garbage', '-5', '999999999']) {
        files[RESET] = bad; restart();
        x.feed(0); hold(3000); await ask(); await go();
        assert.strictEqual(last().ok, true, `file ${JSON.stringify(bad)}`); L('5101');
    }
    delete files[RESET]; restart(); x.feed(0); hold(3000); await ask(); await go();
    assert.strictEqual(last().ok, true, 'no file'); L('5101');
    // the ethanol read: any speed, low, the request's own ms, no gate, no log; a failure logged when its text changes
    const eth = async () => { x.ask(0x12, 0x23, rd); await tick(); await go(); };
    x.feed(64); x.ask(0x12, 0x23, rd); await tick();
    assert.deepStrictEqual([x.queued[0].low, x.queued[0].ms, x.queued[0].gate], [true, 5000, undefined]);
    await go();
    assert.deepStrictEqual(last(), { id: 1, ok: true, uds: '632a' });
    x.fail.mem = 'NRC 31'; await eth(); await eth(); await eth();
    exp.push('diag 12 23 14b00060d201: NRC 31');
    assert.deepStrictEqual(last(), { id: 1, ok: false, error: 'NRC 31', code: 0x31 });
    x.fail.mem = 'no answer'; await eth(); await eth();
    exp.push('diag 12 23 14b00060d201: no answer');
    x.fail.mem = ''; await eth();                                 // answered again: ...
    x.fail.mem = 'no answer'; await eth();                        // ... the next failure logged again
    exp.push('diag 12 23 14b00060d201: no answer');
    assert.deepStrictEqual(x.diagLogs(), exp);
    console.log('diag allowed ok');
})().catch((e) => { console.error(e); process.exit(1); });
