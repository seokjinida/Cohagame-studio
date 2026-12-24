const assert=require('node:assert/strict')
const {newRun}=require('../src/sim.js')
function setup(gear=[0,0,0,0]){
 const r=newRun(2,0,1,0,gear)
 r.objects=[]
 return r
}
let id=700
function add(r,kind,z,x=r.x){
 r.objects.push({id:++id,kind,x,z,from:x,to:x,color:0x468ade,hp:3})
}
for(const level of [0,1,5]){
 let r=setup([level,level,level,level])
 assert.equal(r.boostMax,3+.2*level)
 r.step(.1,5)
 assert(Math.abs(r.x+1.5-1.5*(1+.08*level))<.001)
 assert(Math.abs(r.speed-34.7-level)<.001)
 r=setup([level,level,level,level])
 add(r,'car',3);add(r,'car',28)
 r.step(.02)
 assert.equal(r.objects.find(o=>o.kind==='launched').range,32+level*4)
 r.step(.4)
 assert.deepEqual([r.kills,r.chains,r.coins],[2,1,8])
}
for(const [target,event] of [[20,'wave'],[30,'fever'],[50,'blast']]){
 const r=setup();r.combo=target-1;r.comboTime=2
 add(r,'car',2);r.step(.02)
 assert(r.events.some(e=>e.kind===event))
}
const air=setup();add(air,'ramp',1);air.step(.35);assert(air.jump>2);air.step(.5);assert.equal(air.jump,0);assert(air.events.some(e=>e.kind==='wave'))
const trailer=setup();add(trailer,'trailer',3);trailer.step(3.5);assert.equal(trailer.events.filter(e=>e.kind==='dent').length,2);assert.equal(trailer.kills,1)
const drift=setup();drift.step(.2,4.5);assert(drift.drift>0)
console.log('PASS equipment, airborne collision, coins, combo, landing, trailer and drift')
