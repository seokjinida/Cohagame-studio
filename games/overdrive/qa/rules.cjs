const assert=require('node:assert/strict')
const {newRun}=require('../src/sim.js')
const dt=1/120
function feed(r,kind){
  r.objects.length=0
  if(kind)r.objects.push({x:r.x,from:r.x,to:r.x,z:2,id:2000,kind})
  r.step(dt,r.x)
}
function straight(stage,upgrade){
  const r=newRun(stage,upgrade,42)
  let prior=0
  for(let i=1;i<=600;i++){
   r.step(dt,-1.5)
   if(r.events.length>prior){console.log(i/120,r.events.slice(prior).map(e=>e.kind+' '+e.source),r.boost,r.hp,r.combo);prior=r.events.length}
  }
  return r
}
const open=straight(1,0)
assert.deepEqual(open.events.slice(0,6).map(e=>e.kind),['smash','smash','cell','smash','boost','smash'])
assert.equal(open.events[5].source,'truck')
const r=newRun(2)
for(const kind of ['car','car','car'])feed(r,kind)
assert.equal(r.charge,65)
assert.equal(r.combo,3)
feed(r,'truck');assert.equal(r.hp,2);assert.equal(r.combo,0)
feed(r,'truck');assert.equal(r.hp,2);assert.equal(r.kills,3)
feed(r,'repair');feed(r,'repair');assert.equal(r.hp,3)
feed(r,'cell');assert.equal(r.charge,0);assert.equal(r.boost,3)
feed(r,'truck');assert.equal(r.kills,4);assert.equal(r.charge,0)
for(let i=0;i<120;i++)feed(r)
const prev=r.boost
feed(r,'cell');assert.ok(Math.abs(r.boost-prev+dt-.65)<1e-7)
for(let i=0;i<210;i++)feed(r)
assert.equal(r.combo,0)
const spans=[0,1,2,3,4].map(u=>{
 const run=newRun(1,u,1)
 run.charge=60
 feed(run,'cell')
 assert.equal(run.boost,3+.4*u)
 for(let n=1;n<=600;n++)feed(run)
 return +run.distance.toFixed(2)
})
console.log('boost test 5s',spans)
assert.ok(spans.every((x,i)=>i===0||x>spans[i-1]))
function finish(k,combo,truck=false){
 const r=newRun(1)
 r.distance=r.length-.1;r.hp=1;r.kills=k;r.best=combo;feed(r,truck?'truck':null)
 const end=r.time
 r.step(1,0);assert.equal(r.time,end)
 return [r.reason,r.stars]
}
const g=newRun(1).goal
assert.deepEqual(finish(g,8,true),['hp',0])
assert.deepEqual(finish(g-1,8),['goal',0])
assert.deepEqual(finish(g,8),['finish',1])
assert.deepEqual(finish(Math.ceil(g*1.25),7),['finish',2])
assert.deepEqual(finish(Math.ceil(g*1.25),8),['finish',3])
console.log('OK')
