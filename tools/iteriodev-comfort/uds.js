'use strict';
/*
 * uds.js - iteriodev-comfort: UDS through the head unit's diagnostic gateway (TASU, SOME/IP 0xF8A6 instance 128),
 * over one `hmictl serve` session. The reply event is selective (sent only to the caller), so the subscription and
 * every request go through the same hmictl process (car-tested on mgu-m4 2026-11-07).
 *   request  method 1 sendTasuRequest: sourceAddress F2, target, service, subroutine 0, length u16,
 *            ByteBuffer (u32 length + bytes), deadlockTime 0. The UDS data does not repeat the service byte.
 *   reply    event 0x8001: ByteBuffer (u32 length + bytes) + u16 length + error u32; in the bytes [2] 0x7F = refused
 *            by the transport (code at [4]), [6] the unit that answered, the UDS reply from [9].
 * One request at a time: the gateway answers one caller's requests in order, and a reply carries no request id.
 */
const SUB = 'sub 0xf8a6 128 1 1 0x8001';
const EV = 0x8001, SVC = 0xf8a6;
const TIMEOUT_MS = 3000, PENDING_MS = 10000;       // 7F xx 78 = response pending: BMW waits up to 10 s

const hex2 = (n) => (n & 0xff).toString(16).padStart(2, '0');

/** the hmictl line for one request; data = the UDS bytes after the service byte */
function line(target, sid, data) {
    const d = Buffer.from(data || []), n = d.length;
    return `call 0xf8a6 128 1 1 f2${hex2(target)}${hex2(sid)}00${n.toString(16).padStart(4, '0')}` +
        `${n.toString(16).padStart(8, '0')}${d.toString('hex')}00`;
}

/** an event payload (hex) -> { unit, uds: [bytes] } | { reject: code } | null */
function parse(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]+$/i.test(hex) || hex.length < 8 || hex.length % 2) return null;
    const n = parseInt(hex.slice(0, 8), 16), b = Buffer.from(hex.slice(8, 8 + 2 * n), 'hex');
    if (b.length !== n) return null;
    if (b.length >= 5 && b[2] === 0x7f) return { reject: b[4] };
    if (b.length < 10) return null;
    return { unit: b[6], uds: Array.from(b.slice(9)) };
}

/**
 * The request queue. hmi(line) -> Promise<"ok .." | "error ..">; feed every "ev 0xf8a6 0x8001 <hex>" line to onEvent.
 * send(target, sid, data) -> Promise<[uds bytes]> with the positive reply, rejects with an Error (code: NRC or 'timeout').
 */
// Recognize only the existing seat/column STOP payloads, not arbitrary writes.
function isStop(target, sid, d) {
    return sid === 0x2e && (([0x6d, 0x6e].indexOf(target) >= 0 && d.length === 5 &&
        d[0] === 0xd7 && d[1] === 8 && d[2] >= 0 && d[2] < 8 && d[3] === 0 && d[4] === 0) ||
        (target === 0x40 && d.length === 4 && d[0] === 0xd0 && d[1] === 0x72 && d[2] === 0 && d[3] === 0));
}
class Uds {
    constructor(hmi, log) { this.hmi = hmi; this.log = log || (() => {}); this.q = []; this.cur = null; }

    /** ms: how long to wait for the answer (a probe of a unit the car may lack: shorter, the queue waits behind it);
     * low: another tool's read (the ctl.sock relay) - after our own queued work;
     * gate (0.6.13, the cluster reset): () => '' | why not, asked when the request leaves the queue - why not: rejected
     * with it as the message, never sent;
     * wire (0.6.14, the xDrive switch): the gate asked once more as the line goes out to hmictl, which may hold it up
     * behind a getter for seconds */
    send(target, sid, data, ms, cleanup, low, gate, wire) {
        return new Promise((res, rej) => {
            const c = { target, sid, data: Array.from(data || []), ms, res, rej, cleanup: cleanup === true, low: low === true, gate, wire: wire === true };
            if (this.shuttingDown && !isStop(target, sid, c.data) && !c.cleanup) {
                rej(new Error('service shutting down')); return;
            }
            // Keep the current request: gateway replies carry no request ID. Only
            // queued work is reordered, with FIFO order among multiple STOPs.
            // 0.6.11: our own work before the relay's reads (the cluster tool's boost, up to 5 a second, waited in front
            // of every seat request); FIFO within each
            const first = isStop(target, sid, c.data) ? (x) => !isStop(x.target, x.sid, x.data) : c.low ? null : (x) => x.low;
            const next = first ? this.q.findIndex(first) : -1;
            if (next < 0) this.q.push(c); else this.q.splice(next, 0, c);
            this.pump();
        });
    }

    /** Discard queued ordinary work; retain the in-flight request and existing STOPs.
     * cleanup=true in send() is reserved for the service's final ambient release. */
    beginShutdown() {
        this.shuttingDown = true;
        const waiting = this.q.splice(0);
        waiting.forEach(c => {
            if (isStop(c.target, c.sid, c.data) || c.cleanup) this.q.push(c);
            else c.rej(new Error('service shutting down'));
        });
        this.pump();
    }

    pump() {
        if (this.cur || !this.q.length) return;
        const c = this.q.shift(), why = c.gate ? c.gate() : '';
        if (why) { c.rej(new Error(why)); this.pump(); return; }
        this.cur = c;
        // the answer's time counts from the request's going out, not from its waiting behind hmictl's line before it
        this.hmi(line(c.target, c.sid, c.data), false, isStop(c.target, c.sid, c.data) || c.cleanup, c.wire ? c.gate : undefined).then((r) => {
            if (this.cur !== c) return;
            // A response-pending event can arrive before this method ACK.
            if (/^ok/.test(r)) { if (!c.pending) this.arm(c.ms || TIMEOUT_MS); }
            else this.finish(null, new Error(/^refused /.test(r) ? r.slice(8) : 'gateway: ' + r));
        }, (e) => { if (this.cur === c) this.finish(null, e); });
    }

    arm(ms) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.finish(null, Object.assign(new Error('no answer'), { code: 'timeout' })), ms);
    }

    finish(uds, err) {
        const c = this.cur;
        if (!c) return;
        clearTimeout(this.timer);
        this.cur = null;
        if (err) c.rej(err); else c.res(uds);
        this.pump();
    }

    /** one "ev" line's svc, event id and payload */
    onEvent(svc, ev, hex) {
        if (svc !== SVC || ev !== EV || !this.cur) return;
        const r = parse(hex), c = this.cur;
        if (!r) return;
        if (r.reject !== undefined) { this.finish(null, Object.assign(new Error(`refused by the gateway (${hex2(r.reject)})`), { code: r.reject, gateway: true })); return; }
        if (r.unit !== c.target) return;
        const u = r.uds;
        if (u[0] === 0x7f && u[1] === c.sid) {
            if (u[2] === 0x78) { c.pending = true; this.arm(PENDING_MS); return; }
            this.finish(null, Object.assign(new Error('NRC ' + hex2(u[2])), { code: u[2] }));
        } else if (u[0] === c.sid + 0x40) {
            // Match echoed DIDs/subfunctions as well as unit/SID. This rejects
            // a late reply for another identifier, not a late identical request.
            const count = c.sid === 0x22 || c.sid === 0x2e ? 2 : c.sid === 0x10 ? 1 : 0;
            if (count && (u.length < count + 1 || c.data.length < count ||
                c.data.slice(0, count).some((v, i) => u[i + 1] !== (c.sid === 0x10 ? v & 0x7f : v)))) return;
            this.finish(u);
        }
    }
}

module.exports = { SUB, SVC, EV, line, parse, Uds };

if (require.main === module && process.argv.includes('--test')) {
    const assert = require('assert');
    // the requests sent on the car (2026-11-07)
    assert.strictEqual(line(0x40, 0x22, [0xf1, 0x50]), 'call 0xf8a6 128 1 1 f2402200000200000002f15000');
    assert.strictEqual(line(0x6e, 0x2e, [0xd7, 0x08, 0, 1, 0x64]), 'call 0xf8a6 128 1 1 f26e2e00000500000005d70800016400');
    // replies seen on the car
    assert.deepStrictEqual(parse('0000000ff0f271010f0b40000662f1500f2680000f00000000'), { unit: 0x40, uds: [0x62, 0xf1, 0x50, 0x0f, 0x26, 0x80] });
    assert.deepStrictEqual(parse('0000000cf0f271010f0b6e00037f2e31000c00000000'), { unit: 0x6e, uds: [0x7f, 0x2e, 0x31] });
    assert.strictEqual(parse('zz'), null);
    // the queue: one at a time, pending extends, NRC rejects, the next one goes after
    const sent = [], hmi = (l) => { sent.push(l); return Promise.resolve('ok 00000001'); };
    const u = new Uds(hmi), out = [];
    const ev = (unit, bytes) => {
        const b = Buffer.concat([Buffer.from([0xf0, 0xf2, 0x71, 1, 0x0f, 0x0b, unit, 0, bytes.length]), Buffer.from(bytes)]);
        u.onEvent(SVC, EV, b.length.toString(16).padStart(8, '0') + b.toString('hex') + '000c00000000');
    };
    u.send(0x40, 0x22, [0xf1, 0x50]).then((r) => out.push(r));
    u.send(0x6e, 0x2e, [0xfd, 0xfd, 0]).catch((e) => out.push(e.code));
    setImmediate(() => {
        assert.strictEqual(sent.length, 1);
        ev(0x6e, [0x62, 0xf1, 0x50]);                  // another unit: not ours
        ev(0x40, [0x7f, 0x22, 0x78]);                  // pending
        ev(0x40, [0x62, 0xf1, 0x50, 0x0f, 0x26, 0x80]);
        setImmediate(() => {
            assert.strictEqual(sent.length, 2);
            ev(0x6e, [0x7f, 0x2e, 0x31]);
            setImmediate(() => {
                assert.deepStrictEqual(out, [[0x62, 0xf1, 0x50, 0x0f, 0x26, 0x80], 0x31]);
                clearTimeout(u.timer);
                // 0.6.11: the relay's reads (low) wait behind our own queued work; STOPs first, FIFO within each
                const u2 = new Uds(() => new Promise(() => {})), k = (c) => `${c.target.toString(16)} ${c.sid.toString(16)} ${c.data.join(',')}`;
                u2.send(0x12, 0x22, [0x42, 0x05], 5000, false, true);    // in flight
                u2.send(0x12, 0x22, [0x42, 0x01], 5000, false, true);
                u2.send(0x6e, 0x22, [0xd7, 0x02]);
                u2.send(0x6e, 0x2e, [0xd7, 0x08, 0, 0, 0]);
                u2.send(0x6e, 0x2e, [0xd7, 0x08, 0, 1, 100]);
                u2.send(0x12, 0x22, [0x42, 0x02], 5000, false, true);
                assert.deepStrictEqual(u2.q.map(k), ['6e 2e 215,8,0,0,0', '6e 22 215,2', '6e 2e 215,8,0,1,100', '12 22 66,1', '12 22 66,2']);
                assert.strictEqual(k(u2.cur), '12 22 66,5');
                // 0.6.13: a gated request (the cluster reset, not low) goes ahead of the relay's reads, after our work
                // queued before it, ahead of work queued after it; its gate is asked when it leaves the queue
                const sent3 = [], r3 = [], u3 = new Uds((l) => { sent3.push(l.slice(22, 26)); return new Promise(() => {}); });
                let gate = '', asked = 0;
                u3.send(0x6e, 0x22, [0xd7, 0x02]);                        // in flight
                u3.send(0x6e, 0x2e, [0xd7, 0x08, 0, 1, 100]);              // seat work, queued
                u3.send(0x12, 0x22, [0x42, 0x01], 5000, false, true);    // a relay read
                u3.send(0x60, 0x11, [1], 5000, false, false, () => { asked++; return gate; }).then(() => r3.push('ok'), (e) => r3.push(e.message));
                u3.send(0x6d, 0x2e, [0xd7, 0x08, 0, 1, 100]);              // seat work after it
                assert.deepStrictEqual([u3.q.map(k), asked], [['6e 2e 215,8,0,1,100', '60 11 1', '6d 2e 215,8,0,1,100', '12 22 66,1'], 0]);
                u3.finish([0x62, 0xd7, 0x02]); u3.finish([0x6e]);         // the two before it answered
                assert.deepStrictEqual([k(u3.cur), asked], ['60 11 1', 1]);
                u3.finish([0x51, 0x01]);
                // refused when it would leave (the car moving by then): never sent, the next one goes
                gate = 'not parked';
                u3.send(0x60, 0x11, [1], 5000, false, false, () => { asked++; return gate; }).then(() => r3.push('ok'), (e) => r3.push(e.message));
                u3.finish([0x6e]);                                        // the seat work in front of it answered
                assert.deepStrictEqual([sent3, asked, k(u3.cur)], [['6e22', '6e2e', '6011', '6d2e', '1222'], 2, '12 22 66,1']);
                setImmediate(() => {
                    assert.deepStrictEqual(r3, ['ok', 'not parked']);
                    console.log('uds ok');
                });
            });
        });
    });
}
