const {levels,run,stats}=require('./solve.cjs'), routes=require('./routes.json')
const assert=require('node:assert/strict')
const createWorld=require('../src/physics.js')
const results=[]
for(const [i,level] of levels.entries()){
 const seq=routes[i]
 const w=createWorld(level)
 assert.ok(w.fire('iron',0,.28))
 assert.equal(w.fire('iron',0,.28),false)
 while(w.active)w.step(1/60)
 assert.ok(!w.damage&&!w.events.some(e=>e.kind==='fall'),'unstable stage '+(i+1))
 assert.ok(seq.length<=level.shots)
 const exact=run(level,seq)
 const {wins,stars}=stats(level,seq,200,2126041+i*733)
 results.push({level:i+1,wins,stars,ideal:exact.count,ok:exact.ok&&wins>=160&&stars>=100})
}
console.table(results)
if(results.some(r=>!r.ok))process.exitCode=1
const intro=levels[0]
for(let i=1;i<=intro.shots;i++){
 const r=run(intro,[...Array.from({length:i-1},()=>['iron',0,.28]),routes[0][0]])
 assert.ok(r.ok&&r.count===i)
}
for(const first of ['iron','drill','blast']){
 let winner={clears:-1}
 for(let a=0;a<=85;a+=1)for(let p=40;p<=100;p+=5){
   const cleared=levels.map((l,i)=>run(l,Array.from({length:l.shots},(_,j)=>[j?'iron':first,a,p/100])).ok?i+1:0).filter(Boolean)
   if(cleared.length>winner.clears)winner={first,a,p,clears:cleared.length,cleared}
 }
 console.log(JSON.stringify(winner))
}
