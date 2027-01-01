const assert=require('node:assert/strict'),{newBattle}=require('../src/sim.js')
const fresh=newBattle(1)
assert.equal(fresh.hero.hp,100)
assert(fresh.tap())
assert(!fresh.tap())
fresh.step(.2)
assert(fresh.tap())
fresh.setStats({hp:180})
assert.equal(fresh.hero.hp,180)
for(const mode of ['story','raid','tower']){
 const r=newBattle(10,mode,{atk:1,hp:1e6,skills:[0,1,2,3]})
 for(let j=0;j<5;j++){r.tap();r.step(.2)}
 r.step(42)
 assert.equal(r.phase,'lose')
 assert.equal(r.time,r.limit)
 assert.deepEqual(new Set(r.events.filter(e=>e.kind==='skill').map(e=>e.skill)),new Set([0,1,2,3,4]))
 const fast=newBattle(10,mode,{atk:1e6,hp:1e5})
 fast.step(45)
 assert.equal(fast.phase,'win')
 assert.equal(fast.kills,fast.total)
 assert.equal(fast.enemies.some(e=>e.boss),mode!=='tower')
}
const fragile=newBattle(10,'raid',{hp:1})
fragile.step(35)
assert.equal(fragile.hero.hp,0)
assert.equal(fragile.phase,'lose')
const p=require('../src/progress.js'),d=p.masterData()
let seconds=0,failed=0
while(d.stage<=60&&failed<20){
 const n=d.stage
 while(p.train(d,d.levels[0]<=d.levels[1]?0:1)){}
 d.skills=d.record>=5?[0,1]:d.record>=2?[0]:[]
 const r=newBattle(n,'story',p.attrs(d))
 r.step(36)
 if(n%5===0||r.phase!=='win'||n===1)console.log(n,r.phase,r.time.toFixed(1),r.kills,d.levels[0])
 seconds+=r.time
 if(r.phase!=='win')failed++
 for(const b of [r.hero,...r.enemies])assert(Math.hypot(b.x,b.z)+b.r<=7.30001)
 p.payout(d,n,'story',r.phase==='win')
 p.fuse(d)
}
console.log('60 stage seconds',seconds,'losses',failed)
assert.equal(d.stage,61)
assert(seconds>=600&&seconds<=900)
