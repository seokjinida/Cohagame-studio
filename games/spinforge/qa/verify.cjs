'use strict'
// node qa/verify.cjs. Use real fixed-step combat with controlled contacts and saved snapshots.
const {test}=require('node:test')
const a=require('node:assert/strict')
const {newForge,forgeDefaults}=require('../src/sim.js')
const dt=1/60,make=patch=>newForge({...forgeDefaults(),...patch})
const reload=r=>newForge(JSON.parse(JSON.stringify(r.d)))
const events=(r,k)=>r.events.filter(e=>e.kind===k)
function place(r,x,z){Object.assign(r.hero,{x,z})}
function marked(r,b=r.enemies[0]){
 place(r,b.x,b.z)
 b.hp=1
 r.step(dt)
 a.equal(b.alive,false)
}
test('all permanent progress survives reload, transient hero returns to base',()=>{
 const r=make({world:2,zone:2,kills:5,level:4,xp:8,perks:[1,1,1],bag:23,cap:2,atk:3,stock:9,worker:1,gold:42})
 a.ok(r.travel());a.ok(r.dash())
 const t=reload(r)
 a.deepEqual(t.d,r.d)
 a.equal(t.hero.hp,135);a.equal(t.hero.z,1);a.equal(t.dashTime,0)
 a.equal(t.capacity,40);a.equal(t.damage,Math.round(10*1.18**3*1.2))
 t.step(dt);a.equal(t.d.bag,0);a.equal(t.d.stock,32)
 t.step(7);a.equal(t.d.gold,75);a.equal(t.d.stock,0)
})
test('defeat loses a rounded-up quarter once; manual recall never charges',()=>{
 for(const bag of [0,1,4,5,15,16]){
  const r=make({bag,kills:2,xp:2})
  place(r,0,-7);r.hero.hp=1
  for(const b of r.enemies)Object.assign(b,{x:0,z:-7,vx:0,vz:0,charge:.25})
  r.step(dt)
  a.equal(r.hero.z,1);a.equal(r.hero.hp,100)
  a.equal(r.d.bag,bag-Math.ceil(bag/4))
  a.equal(r.d.kills,2);a.equal(r.d.xp,2)
  a.deepEqual(events(r,'recall').map(e=>e.amount),[Math.ceil(bag/4)])
  const saved=r.d.bag
  a.ok(r.recall());a.equal(r.d.bag,saved)
  r.step(dt);a.equal(r.d.stock,saved);a.equal(r.d.bag,0)
 }
})
test('last regular enemy unlocks both boss and perk; pausing and reload cannot skip or duplicate choice',()=>{
 const r=make({kills:13,level:2,xp:9,perks:[1,0,0]})
 marked(r);a.equal(r.phase,'choice');a.equal(r.d.kills,14)
 a.ok(r.boss);a.equal(r.enemies.length,1)
 for(const i of [0,1,2]){
  const t=reload(r)
  a.equal(t.phase,'choice');a.ok(t.boss)
  a.equal(t.recall(),false);a.equal(t.dash(),false);a.equal(t.advance(),false)
  a.equal(t.travel(),false);a.equal(t.choose(3),false)
  t.step(10);a.equal(t.time,0)
  a.ok(t.choose(i));a.equal(t.choose(i),false)
  a.equal(t.d.level,3);a.equal(t.d.xp,0);a.equal(t.need,15)
  if(i===0)a.equal(t.damage,14)
  if(i===1)a.equal(t.hero.hp,135)
  if(i===2){a(t.speed>8.4);a(t.magnet>3.6)}
  a.equal(reload(t).phase,'run')
 }
})
test('all boss transitions and clear screen survive reload; world reset preserves economy',()=>{
 for(let world=1;world<=3;world++){
  for(let zone=1;zone<=3;zone++){
   const index=(world-1)*3+zone-1
   const r=make({world,zone,kills:14+2*index,level:3,xp:2,perks:[1,1,0],bag:5,stock:2,worker:1,atk:4,cap:1})
   a(r.boss);a.equal(r.enemies.length,1);marked(r,r.boss)
   a.equal(r.d.gold,20*(index+1))
   if(zone!==3){
    a.equal(r.d.zone,zone+1);a.equal(r.d.kills,0);a.equal(r.boss,null)
    a.ok(r.recall());a.ok(r.travel());a.equal(r.travel(),false)
    a.equal(r.hero.z,-5-zone*16)
    a.equal(r.advance(),false)
   }else{
    const t=reload(r)
    a.equal(t.phase,'clear');a.equal(t.enemies.length,0)
    t.step(15);a.equal(t.time,0);a.equal(t.recall(),false);a.equal(t.dash(),false)
    a.ok(t.advance());a.equal(t.advance(),false);a.equal(t.phase,'run')
    a.deepEqual(t.d,{...r.d,world:world%3+1,zone:1,level:1,xp:0,kills:0,done:false,perks:[0,0,0]})
    a.equal(t.hero.hp,100);a.equal(t.hero.z,1)
   }
  }
 }
})
test('pad hold, leave/reset, insufficient funds, one purchase per visit and level cap',()=>{
 for(const [id,cost] of [['atk',3],['cap',8],['worker',12]]){
  const r=make({gold:cost-1}),p=r.pads.find(o=>o.id===id)
  place(r,p.x,p.z);r.step(1);a.equal(r.d[id],0);a.equal(p.progress,0)
  r.d.gold=1000;r.step(.6);place(r,0,1);r.step(dt);a.equal(p.progress,0)
  place(r,p.x,p.z);r.step(41*dt);a.equal(r.d[id],0)
  r.step(dt);a.equal(r.d.gold,1000-cost);a.equal(r.d[id],1)
  r.step(1);a.equal(events(r,'upgrade').length,1)
  r.recall();r.step(dt);place(r,p.x,p.z);r.step(.7);a.equal(r.d[id],2)
  const max=make({gold:1e8,[id]:15})
  place(max,p.x,p.z);max.step(1);a.equal(max.d[id],15)
  a.equal(events(max,'upgrade').length,0)
 }
})
test('partial pickup leaves remainder; recall, pickup and processor conserve resources',()=>{
 const r=make({bag:15})
 place(r,-10,-4);r.drops.push({id:888,x:-10,z:-4,value:9})
 r.step(dt);a.equal(r.d.bag,16);a.equal(r.drops[0].value,8)
 r.recall();r.step(4);a.equal(r.d.gold,16);a.equal(r.d.stock,0)
 place(r,-10,-4);r.step(dt);a.equal(r.d.bag,8);a.equal(r.drops.length,0)
 r.recall();r.step(2);a.equal(r.d.gold,24)
})
test('dash cannot bypass gate, strike twice or dodge cooldown with recall',()=>{
 const r=make({kills:14}),b=r.boss
 place(r,0,-9);a.ok(r.dash());a.equal(r.dash(),false);r.step(.25)
 a.equal(events(r,'hit').filter(e=>e.amount===2*r.damage).length,1)
 a.ok(b.hp<b.maxHp);r.recall();a.equal(r.dash(),false)
 r.step(1.75);a.ok(r.dash())
 r.step(2,0,-1);a(r.hero.z>=r.gate+r.hero.r-1e-8)
})
