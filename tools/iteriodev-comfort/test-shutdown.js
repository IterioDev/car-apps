'use strict';
// Node 8. All clocks, helper processes, sockets and vehicle replies are fake.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),EE=require('events');
const root=path.resolve(process.argv[2]||__dirname),service=fs.readFileSync(path.join(root,'comfort.js'),'utf8').replace(/\r\n/g,'\n');
let checks=0;const eq=(a,b)=>{assert.deepStrictEqual(a,b);checks++;},ok=(v,m)=>{assert.ok(v,m);checks++;};
const ticks=async()=>{for(let i=0;i<100;i++)await Promise.resolve();};
const watch=setTimeout(()=>{console.error('shutdown test did not settle');process.exit(1);},5000);
const start=service.indexOf('    function shutdown() {');
const snippet=service.slice(start>=0?start:service.indexOf("    process.on('SIGTERM'"),service.indexOf('    log(`comfort:'));
async function stopping(fail,ambient,deadlineOnly,delayedAmbient,wheel){
 const events=[],timers=[],acks=[],module={exports:{}};let exited=null,kills=0,handler,haltCalls=0,release=[],sent=[];
 const timer=(fn,ms)=>{const t={fn,ms,active:true};timers.push(t);return t;};
 vm.runInNewContext(fs.readFileSync(path.join(root,'seat.js'),'utf8'),{module,require:()=>{throw Error('unexpected import');},Buffer,process:{argv:[]},console,setInterval:()=>1,setTimeout:timer,clearTimeout:t=>{if(t)t.active=false;}});
 const m=new module.exports.Mover({send:(target,sid,data)=>{eq(target,wheel?0x40:0x6d);eq(Array.from(data),wheel?[0xd0,0x72,0,0]:[0xd7,8,0,0,0]);return new Promise((resolve,reject)=>{events.push('STOP');acks.push(()=>{events.push('reply');if(fail)reject(Error('test failure'));else resolve([0x6e]);});});}},()=>true,()=>{});
 m.hall=()=>false;m.session=async()=>{};m.write=async()=>events.push('motor');const halt=m.halt.bind(m);m.halt=()=>{haltCalls++;halt();};
 if(wheel)m.read=async()=>{m.wheel={norm:1,soft:{LEN:{1:false}},moving:true};return {LEN:10};};
 const move=m.drive(wheel?'wheel':'driver',wheel?'LEN':'SLV',1,()=>null,{});await ticks();eq(m.busy,true);
 const ctx={shuttingDown:false,transportClosed:false,busy:null,queue:[],lowQueue:[],SEATS:['driver','passenger'],want:{driver:{},passenger:{}},SHUTDOWN_LIMIT_MS:20000,mover:m,xdrive:{busy:()=>false},busyJob:null,autoRun:false,writing:!!delayedAmbient,lightTimer:null,saveTimer:null,busyTimer:null,data:{},save:()=>{},log:x=>events.push(x),diag:{beginShutdown:()=>events.push('gate'),send:(u,sid,b)=>{eq(u,16);events.push('ambient release');sent.push(b.join());return delayedAmbient?new Promise(r=>{release.push(r);}):Promise.resolve();}},lightUnit:16,lit:ambient,mods:ambient?[{bus:'lin1',nad:3}]:null,noAll:{},amb:{BDC:64,release:m=>[m.bus,m.nad]},child:{kill:()=>{kills++;}},process:{on:(n,f)=>{handler=f;},exit:c=>{exited=c;}},setTimeout:timer,clearTimeout:t=>{if(t)t.active=false;}};
 vm.runInNewContext(snippet,ctx);handler();handler();await ticks();eq(kills,0);eq(haltCalls,1);eq(ctx.want.driver,null);eq(ctx.want.passenger,null);eq(acks.length,1);
 if(deadlineOnly){timers.find(t=>t.ms===20000).fn();eq(exited,1);eq(kills,1);ok(events.some(x=>x.includes('deadline')));return;}
 acks.shift()();await ticks();eq(kills,0);eq(acks.length,1);acks.shift()();await move;await ticks();
 if(delayedAmbient){eq(events.includes('ambient release'),false);ctx.writing=false;}
 const poll=timers.find(t=>t.ms===20&&t.active);ok(poll);poll.fn();await ticks();
 if(delayedAmbient){eq(kills,0);ok(release.length===2);release.forEach(r=>r());await ticks();}
 eq(kills,1);eq(exited,fail?1:0);eq(events.includes('ambient release'),ambient);eq(sent,ambient?['lin1,3','lin1,0']:[]);eq(ctx.transportClosed,true);eq(m.stopFailures,fail?2:0);
}
async function transport(){
 const U=require(path.join(root,'uds')),wire=[],u=new U.Uds((l,low,cleanup)=>{wire.push({l,cleanup});return Promise.resolve('ok');});u.arm=()=>{};
 const current=u.send(0x6d,0x22,[0xd7,2]);const queued=u.send(0x6d,0x2e,[0xd7,8,0,1,100]).then(()=>'',e=>e.message);const stop=u.send(0x6d,0x2e,[0xd7,8,0,0,0]);
 await ticks();u.beginShutdown();u.beginShutdown();eq(await queued,'service shutting down');eq(wire.length,1);u.finish([0x62]);await current;await ticks();eq(wire.length,2);eq(wire[1].cleanup,true);u.finish([0x6e]);await stop;
 eq(await u.send(0x6d,0x2e,[0xd7,8,0,1,100]).then(()=>'',e=>e.message),'service shutting down');eq(wire.length,2);
 const release=u.send(0x40,0x2e,[0xd5,0],undefined,true);await ticks();eq(wire[2].cleanup,true);u.finish([0x6e]);await release;
}
function fixture(){
 const timers=[],children=[],commands=[],logs=[],writes=[];let now=100000,exited=null,halted=0;
 const server=new EE();server.listen=(p,f)=>{if(f)f();};
 const fakefs={readFileSync:()=>JSON.stringify({memories:{driver:[{SLV:33000}]},exit:{driver:{SLV:32900}}}),mkdirSync:()=>{},unlinkSync:()=>{},chmodSync:()=>{},statSync:()=>({size:0}),appendFileSync:()=>{},writeFileSync:(p,b)=>writes.push(p),renameSync:()=>{}};
 class FakeUds {constructor(hmi){this.hmi=hmi;}beginShutdown(){this.stopping=true;}send(t,sid,data,ms,cleanup){if(this.stopping&&!cleanup)return Promise.reject(Error('service shutting down'));commands.push({t,sid,data,cleanup});return Promise.resolve([]);}onEvent(){}}
 class Mover {constructor(uds){this.uds=uds;this.pos={driver:{},passenger:{}};this.stopFailures=0;this.hasWheel=false;}axes(){return ['SLV'];}hall(){return true;}halt(){halted++;}probe(){}read(){return Promise.resolve({SLV:33000});}recall(){return this.uds.send(0x6d,0x2e,[0xd7,8,0,1,100]).then(()=> 'done');}jog(){commands.push('jog');}}
 const spawn=()=>{const c=new EE();c.stdout=new EE();c.stdin=new EE();c.stdin.write=l=>c.lines.push(l.trim());c.lines=[];c.kill=()=>{c.killed=true;};children.push(c);return c;};
 const req=id=>{if(id==='fs')return fakefs;if(id==='net')return {createServer:()=>server};if(id==='path')return path;if(id==='child_process')return {spawn};if(id==='./ambient')return require('./ambient');if(id==='./uds')return {Uds:FakeUds};if(id==='./seat')return {Mover,AXES:['SLV']};throw Error(id);};
 const mod={exports:{}};const context={module:mod,require:req,__dirname:root,Buffer,console:{log:l=>logs.push(l)},Date:class extends Date{static now(){return now;}},process:{argv:[],env:{},umask:()=>0,on:()=>{},exit:c=>{exited=c;}},setInterval:()=>1,setTimeout:(fn,ms)=>{const t={fn,ms,active:true};timers.push(t);return t;},clearTimeout:t=>{if(t)t.active=false;}};
 const marker='    subscribe();\n    setInterval';ok(service.includes(marker));const s=service.replace(marker,'    module.exports.hooks={shutdown,request,hmi,subscribe,refreshAmbient,pollAmbient,status,car,canLight,poll,door,cond,mover,diag,data,sp21:()=>{lightUnit=0x10;car.legacySeen=false;}};return;\n    setInterval');vm.runInNewContext(s,context,{filename:'fake-service.js'});
 const h=mod.exports.hooks;return {h,commands,children,timers,logs,writes,advance:ms=>{now+=ms;},exited:()=>exited,halted:()=>halted,request:(q,c)=>{let reply;h.request(Object.assign({write:s=>{reply=JSON.parse(s);}},c),q);return reply;}};
}
// 0.6.14: a car that gives the old status keeps our colour whatever AmbientLight says. steps: [line hmictl gets, its answer] | [null, events]
async function oldStatusWins() {
 const ON = '0000000000000001', OFF = '0000000000000000', A = 'sub 0xb512 1 1 1 0x8003', B = 'sub 0xb09e 1 1 1 0x8003 0x8017 0x8005', G = 'call 0xb512 1 3 1', N = 'call 0xb09e 1 3 1';
 const run = async (steps, cond) => {
    const f = fixture(); if (steps.sp21) f.h.sp21(); f.h.refreshAmbient(); if (cond) f.h.cond('0a000112020a02');
    for (const [line, answer] of steps) {
       if (line === 'sp21') { f.h.sp21(); continue; }
       if (line === 'poll') { f.advance(30000); f.h.refreshAmbient(); continue; }
       const c = f.children[0]; if (line) eq(c.lines.shift(), line);
       c.stdout.emit('data', answer + '\n'); await ticks();
    }
    eq(f.children[0].lines, []); return [f.h.status().state.ambient.carOn, f.h.canLight()];
 };
 // the old status on, AmbientLight off: by its events, before and after; it is not even asked
 eq(await run([[A, 'ok'], [B, 'ok'], [G, 'ok ' + ON], [null, 'ev 0xb09e 0x8003 00'], ['poll'], [G, 'ok ' + ON]], true), [true, true]);
 eq(await run([[A, 'ok'], [null, 'ev 0xb09e 0x8003 00'], [B, 'ok'], [G, 'ok ' + ON]], true), [true, true]);
 // no VehicleCondition: as before 0.6.14, also if AmbientLight was first
 eq(await run([[A, 'ok'], [B, 'ok'], [G, 'ok ' + ON], [null, 'ev 0xb09e 0x8003 01']]), [true, true]);
 eq(await run([[A, 'ok'], [B, 'ok'], [null, 'ev 0xb09e 0x8003 01'], [null, 'ev 0xb512 0x8003 ' + ON], [G, 'ok ' + ON]]), [true, true]);
 // the old status by event only, its getter fails
 eq(await run([[A, 'ok'], [null, 'ev 0xb512 0x8003 ' + ON], [B, 'ok'], [G, 'error not offered'], ['poll'], [G, 'error not offered']], true), [true, true]);
 // one failed getter: the last state stays, on and off
 eq(await run([[A, 'ok'], [B, 'ok'], [G, 'ok ' + ON], ['poll'], [G, 'error timeout'], ['poll'], [G, 'ok ' + ON]], true), [true, true]);
 eq(await run([[A, 'ok'], [B, 'ok'], [G, 'ok ' + OFF], ['poll'], [G, 'error timeout'], [null, 'ev 0xb09e 0x8003 01']], true), [false, false]);
 // the light switched off in the car: off
 eq(await run([[A, 'ok'], [B, 'ok'], [G, 'ok ' + ON], [null, 'ev 0xb512 0x8003 ' + OFF]], true), [false, false]);
 // SP21: only AmbientLight; it needs the car's state
 const sp = [[A, 'error not offered'], [B, 'ok'], [G, 'error not offered'], [N, 'ok 01'], ['call 0xb09e 1 23 1', 'ok 50'], ['call 0xb09e 1 29 1', 'ok 0005']];
 // an SP21 body controller was found: an old status (any value, before or after) does not count
 for (const x of [OFF, 'ffffffffffffffff', ON]) eq(await run([[A, 'ok'], [B, 'ok'], [G, 'ok ' + x], ['sp21'], ['poll'], [G, 'ok ' + x], [N, 'ok 01'], sp[4], sp[5], [null, 'ev 0xb512 0x8003 ' + OFF], ['poll'], [N, 'ok 01'], sp[4], sp[5]], true), [true, true]);
 // and if that car has no AmbientLight answer: its old status
 eq(await run([[A, 'ok'], [B, 'ok'], [G, 'ok ' + ON], ['sp21'], ['poll'], [G, 'ok ' + ON], [N, 'error not offered']], true), [true, true]);
 eq(await run(sp, true), [true, true]); eq(await run(sp), [true, false]); eq(await run(sp.concat([[null, 'ev 0xb09e 0x8003 00']]), true), [false, false]);
}
// 0.6.14: while the xDrive switch runs no seat is jogged (a silent DSC would hold up its STOP); it runs only for root's socket
async function xdriveGates() {
 const f = fixture(), jog = { op: 'jog', seat: 'driver', axis: 'SLV', dir: 1 }, jogs = () => f.commands.filter(c => c === 'jog').length;
 f.request(jog); eq(jogs(), 1);
 for (const c of [undefined, { root: false }, { root: 1 }, { root: 'true' }]) eq(f.request({ op: 'xdrive', id: 7, on: 0 }, c).xdrive, { id: 7, ok: false, on: null, why: 'root', error: 'root only', state: null });
 eq(f.request({ op: 'xdrive', id: 7, on: 0, root: true }).xdrive.why, 'root'); eq(f.commands.filter(c => c.t).length, 0); eq(f.h.status().state.xdrive, false);
 let go; f.h.diag.send = () => new Promise(r => { go = r; }); f.request({ op: 'xdrive', id: 8, on: 0 }, { root: true }); await ticks(); eq(f.h.status().state.xdrive, true);
 f.request(jog); eq(jogs(), 1); f.request({ op: 'stop' }); eq(f.halted(), 1);
 f.h.diag.send = () => Promise.resolve([]); go([]); await ticks(); eq(f.h.status().state.xdrive, false); f.request(jog); eq(jogs(), 2);
}
async function ambientConnection() {
 const f = fixture();
 const status = () => f.h.status().state.ambient;
 const reply = async (line, result) => {
    const c = f.children[f.children.length - 1];
    eq(c.lines.shift(), line);
    c.stdout.emit('data', result + '\n');
    await ticks();
 };
 const connect = async () => {
    f.h.refreshAmbient();
    if (f.children.length === 1) await reply('sub 0xb512 1 1 1 0x8003', 'ok');
    await reply('sub 0xb09e 1 1 1 0x8003 0x8017 0x8005', 'ok');
 };
 // a car without the old status (SP21): AmbientLight, asked after it
 await connect();
 await reply('call 0xb512 1 3 1', 'error absent');
 await reply('call 0xb09e 1 3 1', 'ok 01');
 await reply('call 0xb09e 1 23 1', 'ok 78');
 await reply('call 0xb09e 1 29 1', 'ok 000d');
 eq(status().carOn, true);
 f.children[0].stdout.emit('data', 'ev 0xb09e 0x8003 01\nev 0xb09e 0x8005 0004\n');
 eq(status().profile, 4);
 f.h.refreshAmbient();
 await reply('call 0xb512 1 3 1', 'error absent');
 await reply('call 0xb09e 1 3 1', 'ok 01');
 await reply('call 0xb09e 1 23 1', 'ok 78');
 await reply('call 0xb09e 1 29 1', 'ok 000d');
 eq([status().profile, status().brightness], [13, 120]);
 f.h.refreshAmbient();
 await reply('call 0xb512 1 3 1', 'error absent');
 await reply('call 0xb09e 1 3 1', 'ev 0xb09e 0x8003 00\nok 01');
 await reply('call 0xb09e 1 23 1', 'ev 0xb09e 0x8017 50\nok 78');
 await reply('call 0xb09e 1 29 1', 'ev 0xb09e 0x8005 0004\nok 000d');
 eq([status().carOn, status().profile, status().brightness], [false, 4, 80]);
 f.h.refreshAmbient();                              // the old status without an answer 3 times: not asked again
 await reply('call 0xb09e 1 3 1', 'error absent');
 eq([status().carOn, status().profile], [null, null]);
 await f.h.refreshAmbient();
 eq(f.children[0].lines.length, 0);
 f.children[0].emit('exit', 1);
 await connect();
 await reply('call 0xb512 1 3 1', 'error absent');
 await reply('call 0xb09e 1 3 1', 'ok 01');
 eq(status().carOn, true);
 f.children[1].emit('exit', 1);
 eq(status().carOn, null);
 eq(f.commands.some(c => c.sid !== 0x22), false);
 const absent = fixture();
 absent.h.pollAmbient();
 eq(absent.children.length, 0);
 absent.h.data.ambient.on = true;
 absent.h.pollAmbient();
 eq(absent.children.length, 1);
 const legacy = fixture();
 const h = legacy.h;
 const pending = h.hmi('sub fake');
 const child = legacy.children[0];
 child.stdout.emit('data', 'ok\nev 0xb512 0x8003 0000000000000001\n');
 await pending;
 eq(h.canLight(), true);
 h.cond('0a000112020102');
 eq(h.canLight(), false);
 child.emit('exit', 1);
 eq(h.car.cond, 1);
 h.car.ambientOn = true;
 eq(h.canLight(), false);
}
async function serviceGates(){
 const f=fixture();f.h.shutdown();f.h.shutdown();eq(f.halted(),1);eq(f.exited(),0);
 for(const q of [{op:'jog',seat:'driver',axis:'SLV',dir:1},{op:'memory',seat:'driver',slot:0},{op:'exit',seat:'driver'},{op:'set',settings:{easyExit:false}},{op:'ambient',settings:{on:true}}])eq(f.request(q).error,'service shutting down');
 f.h.cond('0a000112020a02');f.h.door('000001000000000000000000000000');f.h.subscribe();f.h.poll('call test',()=>{});await ticks();eq(f.commands.filter(c=>c.sid!==0x22).length,0);eq(f.children.length,0);eq(await f.h.hmi('sub later'),'error service shutting down');
 // A capture already awaiting its read cannot become a new movement after shutdown.
 const capture=fixture();capture.h.cond('0a000112020102');let finish;capture.h.mover.read=()=>new Promise(r=>{finish=r;});capture.request({op:'exit',seat:'driver'});await ticks();ok(finish);capture.h.shutdown();finish({SLV:33000});await ticks();eq(capture.commands.filter(c=>c.sid!==0x22).length,0);
 // An acknowledged deferred save does not change saved memories after shutdown.
 const save=fixture();let finishSave;save.h.mover.read=()=>new Promise(r=>{finishSave=r;});save.request({op:'memory',seat:'driver',slot:1,save:true});save.h.shutdown();finishSave({SLV:33100});await ticks();eq(save.h.data.memories.driver[1],null);
 // Helper remains alive for allowed cleanup, normal queued lines are discarded.
 const q=fixture();q.h.mover.busy=true;const first=q.h.hmi('call ordinary in-flight'),pending=q.h.hmi('call queued motor');q.h.shutdown();const stop=q.h.hmi('call STOP',false,true);await ticks();eq(await pending,'error service shutting down');eq(q.children[0].lines.length,1);q.children[0].stdout.emit('data','ok\n');await first;await ticks();eq(q.children[0].lines[1],'call STOP');q.children[0].stdout.emit('data','ok\n');await stop;
 q.children[0].emit('exit',1);eq(q.timers.some(t=>t.ms===2000),false);eq(await q.h.hmi('call STOP again',false,true),'error service shutting down');eq(q.children.length,1);
}
(async()=>{await stopping(false,false,false,false);await stopping(false,true,false,false);await stopping(true,false,false,false);await stopping(false,false,true,false);await stopping(false,true,false,true);await stopping(false,false,false,false,true);await transport();await oldStatusWins();await xdriveGates();await ambientConnection();await serviceGates();const unit=fs.readFileSync(path.join(root,'iteriodev-comfort.service'),'utf8');ok(unit.includes('TimeoutStopSec=25s'));clearTimeout(watch);console.log('shutdown: '+checks+' assertions passed (fake vehicle/process/time only)');})().catch(e=>{clearTimeout(watch);console.error(e.stack);process.exitCode=1;});