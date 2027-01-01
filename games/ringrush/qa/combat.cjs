'use strict'
const assert=require('node:assert/strict')
const {newRing}=require('../src/sim.js')
const {trial}=require('./sim.cjs')
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b)
function opening(gear={}){
 const r=newRing(1,gear)
 assert.equal(r.energy,50)
 assert(!r.skill())
 assert(r.dash(0,-1));r.step(2)
 assert.equal(r.phase,'win')
 assert(r.events.some(e=>e.kind==='hit'&&e.shatter))
 assert(r.events.some(e=>e.kind==='out'&&e.shatter))
 assert(!r.skill())
 return r
}
assert.equal(opening().energy,75)
assert.equal(opening({disc:2}).energy,87)
close(opening({blade:1}).events[1].amount,opening().events[1].amount*1.12)
function intercept(left,blade=0){
 const r=newRing(2,{blade}),b=r.bodies[1]
 b.x=0;b.z=1;b.vz=9;b.dz=1;b.dashTime=left
 assert(r.dash(0,-1));r.step(.05)
 const e=r.events.find(e=>e.kind==='hit')
 assert(e)
 assert.equal(r.counters,Number(e.counter))
 if(e.counter){assert.equal(r.energy,100);assert(e.shatter)}
 return e.counter
}
assert(intercept(.42));assert(!intercept(.15));assert(intercept(.15,2))
function receive(disc){
 const r=newRing(2,{disc}),b=r.bodies[1]
 b.z=1.5;b.x=0;b.vz=8;b.dashTime=.4
 r.step(1/120)
 return r.hero.vz
}
close(receive(1),receive(0)*.85)
close(newRing(2,{tip:1}).maxCool,.92)
function brake(tip){
 const r=newRing(2,{tip});r.dash(0,-1);r.step(.6);return r.hero.z
}
assert(brake(2)>brake(0))
for(let mod=0;mod<3;mod++){
 const r=newRing(2,{mod})
 r.energy=100
 if(!mod){
  assert(!r.skill());assert.equal(r.energy,100)
  r.hero.z=0
 }
 assert(r.skill());assert.equal(r.energy,0);assert(!r.skill())
 assert.equal(r.events[0].kind,'skill')
 if(!mod)assert(r.bodies.slice(1).every(b=>b.stun>0&&b.vz<0))
 if(mod===1){
  assert.equal(r.rush,4);r.dash(0,-1);close(r.cool,.3)
  r.step(.31);close(r.cool,0);const t=newRing(1,{mod});t.energy=100;t.skill();t.step(4.1);close(t.rush,0)
 }
 if(mod===2){
  assert(r.armed);r.dash(-2.5,-5.7);r.step(.5);assert(!r.armed)
  assert(r.events.some(e=>e.kind==='hit'&&e.shatter&&e.amount>30))
 }
}
const boss=newRing(18,{cup:3}),rival=boss.bodies[1]
boss.step(.6);assert.equal(rival.pattern,'double');assert(rival.wind>0)
rival.wind=0;rival.turn=1;rival.attack=0;rival.z=0
boss.step(.1);assert.equal(rival.pattern,'slam');assert(rival.wind>0)
boss.step(1.3);assert(boss.events.some(e=>e.kind==='slam'&&e.radius===4.5))
for(let cup=1;cup<=3;cup++){
 const r=newRing(1,{cup})
 assert.equal(r.n,6*cup);assert.equal(r.waves,1);assert.equal(r.total,1)
 assert.equal(r.bodies[1].kind,['','swift','heavy','boss'][cup])
 const runs=Array.from({length:30},(_,i)=>trial(6*cup,45+i*1243,'normal',{cup,mod:0,power:1,grip:1}))
 console.log(r.name,runs.filter(r=>r.phase==='win').length+'/30',runs.filter(r=>r.counters).length+' counters in 30 matches')
}
console.log('PASS combat, skills, gear, rival selection and bosses')
