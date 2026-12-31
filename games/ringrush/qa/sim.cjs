const {newRing,ringLevel}=require('../src/sim.js')
const assert=require('node:assert/strict')
function checks(){
 const start=fps=>{
  let r=newRing(1)
  assert(!r.dash(0,0));assert(!r.dash(0,NaN));assert(r.dash(0,-1));assert(!r.dash(1,0))
  while(r.phase==='run')r.step(1/fps)
  assert.equal(r.phase,'win');assert.equal(r.kills,1);assert(!r.dash(1,0))
  assert.deepEqual(r.events.map(e=>e.kind),['dash','hit','out','win'])
  return r.events
 }
 assert.deepEqual(start(24),start(120));assert.deepEqual(start(60),start(90))
 for(let n=1;n<=18;n++){
  const r=newRing(n);assert.equal(r.total,ringLevel(n).total)
  r.step(100)
  assert.notEqual(r.phase,'run')
 }
}
function trial(n,seed,mode='normal',gear={}){
 const r=newRing(n,gear),rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const h=r.hero,dist=b=>Math.hypot(b.x-h.x,b.z-h.z)
 let next=.65+rand(),out=0
 while(r.phase==='run'){
  if(!r.cool&&!r.delay&&r.time>=next&&mode!=='idle'){
   const a=r.bodies.filter(b=>b.id&&b.alive).sort((a,b)=>dist(a)-dist(b))[0]
   const error=mode==='expert'?.045:mode==='slow'?.21:.115
   let theta=Math.atan2(a.z-h.z,a.x-h.x)+(rand()+rand()-1)*2*error
   if(mode==='random')theta=rand()*Math.PI*2
   r.dash(Math.cos(theta),Math.sin(theta))
   next=r.time+r.maxCool+(mode==='expert'?.05:mode==='slow'?.75:.36)*(.6+rand())
  }
  r.step(1/30)
  for(const e of r.events)if(e.kind==='out'&&e.id)out++
  r.events.length=0
 }
 assert.equal(out,r.kills);assert.equal(r.phase==='win',h.alive&&r.kills===r.total)
 return r
}
function gearAt(n){
 return {power:Math.min(3,Math.floor(n/4)),grip:Math.min(3,Math.floor(n/5)),mod:n>5?2:n>2?1:0}
}
function table(count){
 let seconds=0,attempts=0
 for(let n=1;n<=18;n++){
  const row=[n]
  const g=gearAt(n)
  for(let mode of ['idle','random','slow','normal','expert']){
   let wins=0,time=0
   for(let i=0;i<count;i++){
    const r=trial(n,n*983+7919*i,mode,g)
    time+=r.time+3;wins+=Number(r.phase==='win')
   }
   row.push(Math.round(wins/count*100))
   if(mode==='normal'){
    seconds+=time/Math.max(1,wins);attempts+=count/Math.max(1,wins)
    row.push(+(time/count).toFixed(1))
   }
  }
  console.log(...row)
 }
 console.log({seconds,attempts})
}
if(require.main===module){checks();console.log('stage idle random slow normal sec expert');table(Number(process.argv[2])||40)}
module.exports={trial,gearAt}
function campaign(samples){
 let complete=0,time=0,attempts=0
 for(let i=0;i<samples;i++){
  const g={power:0,grip:0,mod:0}
  let credits=0,level=1,t=0,attempt=0
  while(level<=18&&attempt<45){
   for(const k of ['power','grip']){
    const cost=[50,105,170][g[k]]
    if(credits>=cost){g[k]++;credits-=cost}
   }
   g.mod=level>5?2:level>2?1:0
   const r=trial(level,i*8293+(++attempt)*331,'normal',g)
   t+=r.time+3
   if(r.phase==='win'){credits+=35+5*r.stars;level++}
   else credits+=5
  }
  if(level>18){complete++;time+=t;attempts+=attempt}
 }
 console.log({complete,samples,avgSeconds:+(time/complete).toFixed(1),avgAttempts:+(attempts/complete).toFixed(1)})
}
if(require.main===module)campaign(Number(process.argv[2])||40)
