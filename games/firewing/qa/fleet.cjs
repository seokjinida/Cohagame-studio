'use strict'
// Independent simulation checks. Run from the game directory with node qa/fleet.cjs.
const {newFire} = require('../src/sim.js')
const assert = require('node:assert/strict')
const {test} = require('node:test')
const near = (a,b,tolerance=1e-7) => assert.ok(Math.abs(a-b)<=tolerance, a+' expected '+b)
const dt=1/60

test('airframes stack with tank and engine upgrades',()=>{
 assert.equal(newFire().craft,0)
 for(const craft of [0,1,2])for(const level of [0,1,2,3]){
  const r=newFire(2,{craft,tank:level,engine:level})
  assert.equal(r.craft,craft)
  assert.equal(r.cap,100+level*20+(craft===2?50:0))
  assert.equal(r.water,r.cap)
  const speed=5.4+.5*level+[0,1,-.45][craft]
  near(r.speed,speed)
  r.step(.8,1,0)
  near(r.vx,speed,.001)
 }
})

test('spray damage and metered water usage match airframe and mod',()=>{
 for(const craft of [0,1,2])for(const mod of [0,1,2]){
  const r=newFire(2,{craft,mod})
  const f=r.fires[0], hp=f.hp, rate=craft===2?18:12
  r.x=f.x;r.z=f.z;r.step(1)
  near(hp-f.hp,rate)
  near(r.cap-r.water,rate*(mod===2?.75:1))
 }
})

test('rescue takes 0.5s in the fast craft and 0.85s otherwise, fire still blocks',()=>{
 for(const craft of [0,1,2]){
  const r=newFire(2,{craft})
  const [blocked,safe]=r.people
  r.x=blocked.x;r.z=blocked.z;r.water=0;r.step(1)
  assert.equal(r.saved,0)
  r.x=safe.x;r.z=safe.z
  r.step((craft===1?.5:.85)-dt)
  assert.equal(r.saved,0)
  r.step(dt)
  assert.equal(r.saved,1,'rescue tick, craft '+craft)
 }
})

test('mission lock, single shared choice, retry reset, terminal states',()=>{
 for(const type of ['rain','boost']){
  for(let n=1;n<=15;n++){
   const r=newFire(n)
   assert.equal(r.used,false)
   assert.equal(r.support(type),n>=2)
   assert.equal(r.used,n>=2)
   assert.equal(r.support('rain'),false)
   assert.equal(r.support('boost'),false)
  }
  for(const end of ['win','lose']){
   const r=newFire(2)
   if(end==='win'){
    r.people=[];r.fires=[];r.x=r.pad.x;r.z=r.pad.z
   }
   r.step(60)
   assert.equal(r.phase,end)
   assert.equal(r.support(type),false)
   assert.equal(r.used,false)
  }
 }
})

test('boost refills once and actual speed returns to baseline after eight seconds',()=>{
 for(const craft of [0,1,2]){
  const r=newFire(2,{craft})
  const speed=r.speed
  r.water=7;r.z=11;r.x=-6
  assert.ok(r.support('boost'))
  near(r.boost,8);near(r.water,47)
  r.step(.75,1,0)
  near(r.vx,speed*1.65,.001)
  r.step(7.25-dt)
  near(r.boost,dt);near(r.water,47)
  r.step(dt);near(r.boost,0)
  r.step(.75,1,0)
  near(r.vx,speed,.001)
  assert.equal(r.support('rain'),false)
  const full=newFire(2,{craft})
  full.water-=3;full.support('boost');near(full.water,full.cap)
 }
})

test('rain locks launch X, resolves once after 36 ticks across the map, respects edges',()=>{
 const r=newFire(2)
 r.x=2;r.z=10;r.water=0
 const fire=(x,z,id,hp)=>({x,z,id,hp,max:hp})
 const a=fire(2,-10,1,49),b=fire(-.2,4,2,24),c=fire(4.2,-4,3,30),d=fire(4.21,0,4,18)
 r.fires=[a,b,c,d]
 assert.ok(r.support('rain'))
 near(r.strikeX,2);near(r.rain,.6)
 r.step(35*dt,1,0)
 assert.ok(r.x>4.21);near(r.strikeX,2)
 assert.equal(a.hp,49);assert.equal(r.kills,0);near(r.rain,dt)
 r.step(dt)
 near(r.rain,0);near(a.hp,19);near(d.hp,18)
 assert.deepEqual(r.fires.map(f=>f.id),[1,4])
 assert.equal(r.kills,2);near(r.water,0)
 r.step(1)
 near(a.hp,19);assert.equal(r.kills,2);near(r.water,0)
 assert.equal(r.events.filter(e=>e.kind==='out').length,2)
 assert.equal(r.support('boost'),false)
})

test('rain finishes a timed cabin contract and enables landing when the last fire goes out',()=>{
 const r=newFire(3)
 r.x=r.side.x;r.support('rain');r.step(.65)
 assert.equal(r.side.state,'won')
 const t=newFire(3)
 t.fires=[t.fires[4]];t.x=t.fires[0].x
 t.support('rain');t.step(.65)
 assert.equal(t.ready,true);assert.equal(t.fires.length,0)
})
