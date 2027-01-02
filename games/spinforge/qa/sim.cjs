const assert=require('node:assert/strict')
const {newForge,forgeDefaults}=require('../src/sim.js')
const first=newForge()
first.step(1.5,0,-1)
assert(first.d.kills&&first.d.bag>=3)
assert(!first.travel())
first.recall();first.step(1)
assert(first.d.gold>=3)
const rich=newForge({...forgeDefaults(),gold:500,worker:1})
Object.assign(rich.hero,{x:-5,z:3})
rich.step(.6)
assert.equal(rich.d.atk,0)
rich.step(5)
assert.equal(rich.d.atk,1)
assert.equal(rich.d.gold,498)
assert(rich.dash());assert(!rich.dash())
const r=newForge(),d=r.d,h=r.hero
const distance=b=>Math.hypot(b.x-h.x,b.z-h.z)
function toward(b,stop){
 const l=distance(b)
 if(l<=stop)r.step(.15)
 else r.step(.15,(b.x-h.x)/l,(b.z-h.z)/l)
}
let visits=0,deaths=0
for(let world=1;world<=3;world++){
 const start=r.time
 while(r.phase!=='clear'&&r.time-start<900){
  if(r.phase==='choice'){
   assert(r.choose([0,1,0,2][d.level%4]))
   continue
  }
  if(h.z>=-3&&d.bag===0&&d.stock>0){r.step(.25);continue}
  const pad=r.pads.find(p=>p.cost&&p.cost<=d.gold&&!p.locked&&(p.id==='atk'||p.id==='cap'&&d.cap<4||p.id==='worker'&&!d.worker))
  if(h.z>=-3&&pad){toward(pad,1);continue}
  if(h.z>=-3&&d.zone>1){
   assert(r.travel());assert(!r.travel())
   assert.equal(h.z,d.zone===2?-21:-37)
  }
  if(h.z<-3&&(h.hp<h.maxHp*.3||d.bag>=r.capacity&&!r.boss)){
   r.recall();r.step(.15);visits++;continue
  }
  const target=r.enemies.slice().sort((a,b)=>distance(a)-distance(b))[0]
  if(!target){r.step(.15);continue}
  toward(target,1.8)
  assert(d.bag<=r.capacity)
  assert(h.z>=r.gate)
  deaths+=r.events.filter(e=>e.kind==='recall'&&e.amount>0).length
  r.events.length=0
 }
 console.log({world,time:Math.round(r.time-start),visits,deaths,atk:d.atk,cap:d.cap,worker:d.worker,gold:d.gold})
 assert.equal(r.phase,'clear')
 assert.equal(d.zone,3)
 assert(r.advance())
 assert.equal(d.world,world%3+1)
 assert.equal(d.level,1)
}
console.log(r.time)
assert(r.time>500&&r.time<800)
const restore=newForge({...forgeDefaults(),zone:2,kills:16,xp:5})
assert.equal(restore.phase,'choice')
assert(restore.boss)
assert(!restore.choose(-1))
assert(restore.choose(1))
assert.equal(restore.hero.maxHp,135)
Object.assign(restore.hero,{x:0,z:-27,hp:1})
restore.d.bag=12
restore.boss.charge=.25
restore.step(1/60)
assert.equal(restore.hero.hp,135)
assert.equal(restore.d.bag,9)
assert.equal(restore.hero.z,1)
assert.equal(restore.events.at(-1).kind,'recall')
const sentry=newForge()
sentry.step(11,0,-1)
assert(sentry.hero.z>=-19)
