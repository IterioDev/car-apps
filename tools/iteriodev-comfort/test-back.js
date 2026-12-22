'use strict';
// 0.6.11 (G20 report 2026-11-30: back in after a few minutes, engine on, the seat stayed in its exit position): Comfort up
// with the car already on and the door shut (the door's first state) still drives the seat back, and the way back waits
// for a standing reading instead of giving up at once. Fake filesystem, helper, clock and mover only; no vehicle I/O.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),EE=require('events');
const source=fs.readFileSync(path.resolve(process.argv[2]||path.join(__dirname,'comfort.js')),'utf8').replace(/\r\n/g,'\n');
const tick=async()=>{for(let i=0;i<70;i++)await Promise.resolve();};
const HP={SLV:33000,SHV:32700};
function fixture(){
 let now=100000;const calls=[],timers=[],mod={exports:{}};
 const file=JSON.stringify({exit:{driver:{SLV:32000}},pre:{driver:{SLV:33500}},out:{driver:HP}});
 const fakefs={readFileSync:()=>file,mkdirSync:()=>{},unlinkSync:()=>{},chmodSync:()=>{},statSync:()=>({size:0}),appendFileSync:()=>{},writeFileSync:()=>{},renameSync:()=>{}};
 const server=new EE();server.listen=(p,f)=>{if(f)f();};
 class Uds{send(){throw Error('unexpected diagnostic request');}onEvent(){}}
 class Mover{constructor(){this.pos={driver:HP,passenger:{}};this.hasWheel=false;this.found={};}axes(s){return s==='driver'?['SLV','SHV']:[];}hall(){return true;}halt(){}probe(){}read(){return Promise.resolve(Object.assign({},HP));}recall(s,p){calls.push(`recall ${s} ${p.SLV}`);return Promise.resolve('done');}}
 const spawn=()=>{const c=new EE();c.stdin=new EE();c.stdout=new EE();c.stdin.write=()=>{};c.kill=()=>{};return c;};
 const req=id=>{if(id==='fs')return fakefs;if(id==='net')return {createServer:()=>server};if(id==='path')return path;if(id==='child_process')return {spawn};if(id==='./uds')return {Uds};if(id==='./seat')return {Mover,AXES:['SLV','SHV']};if(id==='./ambient')return require('./ambient');throw Error(id);};
 const ctx={module:mod,require:req,__dirname,Buffer,console:{log:()=>{}},Date:class extends Date{static now(){return now;}},process:{argv:[],env:{},umask:()=>0,on:()=>{},exit:()=>{}},setTimeout:(f,ms)=>{timers.push({f,ms});return timers.length;},clearTimeout:()=>{},setInterval:()=>1};
 const marker='    subscribe();\n    setInterval';assert(source.includes(marker));vm.runInNewContext(source.replace(marker,'    module.exports.h={car,cond,door,occupancy,status};return;\n    setInterval'),ctx,{filename:'fake-back-service.js'});
 // run the waiting timer of this length (the way back's settle / its standing poll)
 const fire=async(ms)=>{const t=timers.find(x=>x.ms===ms&&!x.done);assert(t,`a ${ms} ms timer waits`);t.done=true;t.f();await tick();};
 return {h:mod.exports.h,calls,fire,now:()=>now,pre:()=>mod.exports.h.status().state.seats.pre.driver};
}
const ON='0a000112020802', DOORS_SHUT='000800000000000000000000';
(async()=>{
 // the car on, then the doors' first state (shut): back to where it sat, after the settle
 const a=fixture();a.h.cond(ON);a.h.car.speed=0;a.h.car.speedAt=a.now();a.h.door(DOORS_SHUT);await tick();
 assert.deepStrictEqual([a.calls,a.pre()],[[],true],'waits ON_SETTLE_MS first');
 await a.fire(2000);
 assert.deepStrictEqual([a.calls,a.pre()],[['recall driver 33500'],false],'the first door state (shut, car on): back');
 // no speed reading yet when it is due (the head unit just woke): waited for, then back
 const b=fixture();b.h.cond(ON);b.h.door(DOORS_SHUT);await tick();await b.fire(2000);
 assert.deepStrictEqual(b.calls,[],'not standing yet: no move');
 b.h.car.speed=0;b.h.car.speedAt=b.now();await b.fire(500);
 assert.deepStrictEqual([b.calls,b.pre()],[['recall driver 33500'],false],'a standing reading came: back');
 // review: a fresh reading that says moving is not waited out (no move at the next stop in traffic)
 const m=fixture();m.h.cond(ON);m.h.car.speed=6400;m.h.car.speedAt=m.now();m.h.door(DOORS_SHUT);await tick();await m.fire(2000);
 assert.deepStrictEqual([m.calls,m.pre()],[[],true],'moving: not waited for, nothing moves');
 // review: a child seat reported while it waits (occupancy comes after the doors at a start): no longer wanted
 const k=fixture();k.h.cond(ON);k.h.car.speed=0;k.h.car.speedAt=k.now();k.h.door(DOORS_SHUT);await tick();
 k.h.occupancy('0000000401010300');await k.fire(2000);
 assert.deepStrictEqual([k.calls,k.pre()],[[],true],'a child seat on it: nothing moves');
 // the car off: the first door state moves nothing
 const c=fixture();c.h.door(DOORS_SHUT);await tick();
 assert.deepStrictEqual([c.calls,c.pre()],[[],true],'car off: nothing');
 console.log('easy exit back: ok (first door state, standing waited for)');
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
