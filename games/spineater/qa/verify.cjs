// Independent game-state checks and coarse aim/reaction model, not human timings.
// node qa/verify.cjs [trials per stage]
'use strict'
const {newEat,eatLevel}=require('../src/sim.js')
const assert=require('node:assert/strict')
const dt=1/60
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' expected '+b)
const count=(r,k)=>r.events.filter(e=>e.kind===k).length
function isolate(n=1,gear={}){
 const r=newEat(n,gear)
 r.bodies=[r.hero];r.scrap=[];r.hero.x=r.hero.z=0
 return r
}
function add(r,level,x,z){
 const b={...newEat(1).bodies[1],level,x,z,r:.5+.22*level,id:r.bodies.length}
 r.bodies.push(b)
 return b
}
function checks(){
 const start=newEat()
 assert.equal(start.bodies.length,21)
 start.step(.5,0,-1)
 assert(start.kills>=1)
 assert.equal(start.rank,21-start.kills)
 const empty=isolate()
 empty.step(NaN);empty.step(-1);empty.step(0);near(empty.time,0)
 empty.step(.5,NaN,Infinity);near(empty.hero.x,0);near(empty.hero.z,0)
 for(const mod of [0,1,2]){
  const r=isolate(1,{mod}),h=r.hero
  assert.equal(h.hp,mod===2?4:3)
  r.energy=0;r.step(dt,1,0,true);assert.equal(count(r,'boost'),0)
  r.energy=100;r.step(dt,1,0,true)
  near(r.energy,mod===1?70:65)
  r.step(.5,1,0,true);assert.equal(count(r,'boost'),1)
  assert(h.vx>r.speed*1.84)
  r.step(.25)
  assert.equal(r.burst,0);assert(r.energy>100-r.boostCost)
  r.step(4);near(r.energy,100)
  const c=isolate(1,{mod}),t=add(c,4,0,0)
  c.step(dt);assert.equal(c.hero.hp,mod===2?3:2)
  c.step(.25,0,0,true);assert.equal(count(c,'damage'),1);assert.equal(count(c,'boost'),0)
  assert(t.alive)
  const f=isolate(1,{mod});f.hero.level=5;f.hero.r=1.6
  const edge=add(f,5,f.waveRadius+1.6,0),far=add(f,5,-f.waveRadius-1.61,0)
  add(f,1,0,4)
  f.step(dt,0,0,true)
  assert(!edge.alive&&far.alive);assert.equal(f.kills,2)
  near(f.pulse,.45);assert.equal(f.scrap.length,0)
 }
 const shield=isolate(),large=add(shield,5,0,0)
 shield.step(dt,0,0,true)
 assert.equal(shield.hero.hp,3);assert(large.alive);assert.equal(shield.pulse,0)
 const equal=isolate()
 for(let k=0;k<4;k++)add(equal,1,0,0)
 equal.step(dt);assert.equal(equal.kills,4);assert.equal(equal.hero.level,2)
 assert.equal(equal.xp,1);assert.equal(equal.need,13)
 const loss=isolate();loss.hero.hp=1;add(loss,5,0,0);loss.step(dt)
 assert.equal(loss.reason,'hp');assert.equal(loss.phase,'lose')
 const idle=isolate();idle.step(150)
 assert.equal(idle.reason,'time');near(idle.radius,12);near(idle.time,100)
 for(let n=1;n<=8;n++){
  const r=newEat(n)
  assert.equal(r.limit,100-2*(n-1));assert.equal(r.limit,eatLevel(n).limit)
  r.hero.level=5;r.hero.r=1.6
  for(const b of r.bodies){b.x=0;b.z=0}
  r.step(dt,0,0,true)
  assert.equal(r.rank,1);assert.equal(r.kills,20);assert.equal(count(r,'boss'),1)
  const boss=r.boss
  assert.equal(boss.hp,4+Math.floor((n-1)/2));assert.equal(r.energy,100)
  r.step(1.65);assert(boss.wind>0)
  for(let i=0;i<100&&!boss.lunge;i++)r.step(dt)
  assert(boss.lunge>0)
  boss.x=r.hero.x;boss.z=r.hero.z;r.step(dt);assert.equal(r.hero.hp,2)
  r.step(.5)
  while(boss.alive){
   boss.x=r.hero.x;boss.z=r.hero.z;r.energy=100
   const old=boss.hp
   r.step(dt,0,0,true)
   assert.equal(boss.hp,old-1)
   r.step(.67);assert.equal(boss.hp,old-1)
   r.step(.04)
  }
  assert.equal(r.phase,'win');assert.equal(r.stars,3);assert.equal(count(r,'win'),1)
  assert.equal(r.kills,20);assert.equal(count(r,'out'),21)
  for(const end of [r,loss,idle]){
   const snap=JSON.stringify(end);end.step(5,1,-1,true);assert.equal(JSON.stringify(end),snap)
  }
 }
}
function run(n,gear,seed){
 let rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const r=newEat(n,gear),h=r.hero
 const d=p=>Math.hypot(p.x-h.x,p.z-h.z)
 let bossTime=0
 while(r.phase==='run'){
  const candidates=r.bodies.filter(b=>b!==h&&b.alive&&b.level<=h.level)
  const targets=candidates.length?candidates:r.scrap
  const target=targets.reduce((a,b)=>!a||d(b)<d(a)?b:a,null)
  let angle=target?Math.atan2(target.z-h.z,target.x-h.x):0
  const use=h.level===5&&target&&d(target)<7
  if(r.boss){
   bossTime||=r.time
   if((r.boss.wind||r.boss.lunge)&&r.energy<r.boostCost)angle+=Math.PI/2
  }
  angle+=(rand()-.5)*.55
  r.step(.22+.18*rand(),Math.cos(angle),Math.sin(angle),use)
  assert(r.energy>=0&&r.energy<=100)
  assert(Number.isFinite(h.x)&&Number.isFinite(h.z))
  assert(r.kills<=20&&h.level<=5&&r.rank===21-r.kills)
 }
 return {won:r.phase==='win',bossTime,seconds:r.time,reason:r.reason}
}
checks()
console.log('Edge cases passed. Model: nearest edible or scrap, 220–400ms steering, ±15.8 degrees, boost at level 5, no early evasion.')
const trials=Number(process.argv[2]||10)
for(const gear of [{},{speed:3,turbo:3,magnet:3,mod:1}]){
 console.log('gear',gear)
 for(let n=1;n<=8;n++){
  const a=Array.from({length:trials},(_,i)=>run(n,gear,i*2371+n*591))
  const mean=k=>(a.reduce((sum,v)=>sum+v[k],0)/trials).toFixed(1)
  console.log(n,'won',a.filter(t=>t.won).length+'/'+trials,'reached boss',a.filter(t=>t.bossTime).length,'timeout',a.filter(t=>t.reason==='time').length,'mean seconds',mean('seconds'))
 }
}
// Minimum first-win payout 60. Buy only after clearing prior zones, no grinding.
console.log('progression: speed 1, turbo 1, magnet 1, speed 2, turbo 2. Rapid after zone 2.')
for(let n=1;n<=8;n++){
 const gear={speed:Number(n>=2)+Number(n>=5),turbo:Number(n>=3)+Number(n>=7),magnet:Number(n>=4),mod:Number(n>=3)}
 const a=Array.from({length:trials},(_,i)=>run(n,gear,i*2371+n*591))
 console.log(n,'won',a.filter(t=>t.won).length+'/'+trials,'reached boss',a.filter(t=>t.bossTime).length,'mean seconds',(a.reduce((x,v)=>x+v.seconds,0)/trials).toFixed(1))
}
