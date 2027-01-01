const {newEat}=require('../src/sim.js'),assert=require('node:assert/strict')
function play(n,gear){
 const r=newEat(n,gear),h=r.hero,d=b=>Math.hypot(h.x-b.x,h.z-b.z)
 r.step(.5,0,-1)
 assert(r.kills>=1)
 let solo=0
 while(r.phase==='run'){
  const live=r.bodies.filter(b=>b.alive&&b!==h).sort((a,b)=>d(a)-d(b))
  const target=live.find(b=>b.level<=h.level)||r.scrap.slice().sort((a,b)=>d(a)-d(b))[0]
  let dx=(target.x-h.x)/d(target),dz=(target.z-h.z)/d(target)
  let boost=h.level===5&&d(target)<7
  if(r.boss){
   solo||=r.time
   if(r.burst||r.energy<r.boostCost){
    if(target.wind||target.lunge){dx=-target.dz;dz=target.dx}
    else if(d(target)<7){dx*=-1;dz*=-1}
    else {dx=dz=0}
   }
  }else if(!h.invuln){
   for(const b of live)if(b.level>h.level&&d(b)<5){
    dx+=1.5*(h.x-b.x)/d(b);dz+=1.5*(h.z-b.z)/d(b)
   }
  }
  r.step(.15,dx,dz,boost)
  assert(r.energy>=0&&r.energy<=100)
  assert(Math.hypot(h.x,h.z)+h.r<=r.radius+1e-5)
 }
 console.log(n,r.phase,h.hp,h.level,r.kills,solo.toFixed(1),r.time.toFixed(1))
 assert.equal(r.phase,"win");assert.equal(r.boss.hp,0);assert.equal(r.kills,20);assert.equal(h.level,5)
 assert.equal(r.events.filter(e=>e.kind==="out"&&e.nemesis).length,1)
 assert.equal(r.events.filter(e=>e.kind==="damage"&&e.boss).length,r.boss.maxHp)
 return r
}
for(let n=1;n<=8;n++)play(n,{})
for(let n=1;n<=8;n++)play(n,{speed:3,magnet:3,turbo:3,mod:1})
const idle=newEat(1)
idle.step(105)
assert.equal(idle.phase,'lose')
const guard=newEat(1,{mod:2})
assert.equal(guard.hero.hp,4)
guard.step(1/60,0,-1,true)
assert.equal(guard.energy,65)
const rival=guard.bodies.find(b=>b.nemesis)
function ram(){
 rival.x=guard.hero.x+.6;rival.z=guard.hero.z
 guard.step(1/60)
}
ram()
assert.equal(guard.hero.hp,4)
guard.step(.7)
ram();ram()
assert.equal(guard.hero.hp,3)
assert(guard.hero.invuln>3)
