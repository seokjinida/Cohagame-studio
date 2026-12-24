'use strict'
// Run with node qa/test.cjs [samples]. Uses only visible unit positions for aiming.
// Input assumptions (not user metrics): 2 s aim, 3 s between attempts, 45 gold/win, 6/loss.
const {newTide,tideLevel}=require('../src/sim.js')
const assert=require('node:assert/strict')
const rnd=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const fresh=()=>({power:0,volley:0,mod:0})
const price=[70,160,300]
function shop(g,level){
 for(const k of ['power','volley']){
  if(g.gold>=price[g[k]]){g.gold-=price[g[k]];g[k]++}
 }
 g.mod=level>5?2:level>2?1:0
}
function equip(n){
 const g={...fresh(),gold:0}
 for(let i=2;i<=n;i++){g.gold+=45;shop(g,i)}
 return g
}
const aim=(u,bank=0)=>Math.atan2((bank===1?688-u.x:bank===-1?32-u.x:u.x)-180,565-u.y)
function blocked(r,u,a){
 const dx=Math.sin(a),dy=-Math.cos(a)
 return r.units.some(v=>{
  if(v.kind!=='reef')return false
  const x=v.x-180,y=v.y-565,d=x*dx+y*dy
  return d>0 && d<Math.hypot(u.x-180,u.y-565) && Math.abs(y*dx-x*dy)<v.radius+4
 })
}
function pick(r,mode,rand){
 if(mode==='random') return (rand()-.5)*2.62
 const targets=r.units.filter(u=>u.target)
 const nearest=targets.sort((a,b)=>b.y-a.y)[0]
 assert(nearest)
 if(mode==='straight')return aim(nearest)
 const expert=mode==='expert',intent=expert||rand()>.17
 const score=u=>{
  if(u.target)return u.y+(u.kind==='boss'?32:0)
  if(!intent)return -1
  if(u.kind==='barrel'){
   const adjacent=targets.filter(v=>Math.hypot(u.x-v.x,u.y-v.y)<108)
   if(adjacent.length>0)return Math.max(...adjacent.map(v=>v.y))+50*adjacent.length
  }
  if(u.kind==='bonus'&&r.turn<=2&&nearest.y<420)return nearest.y+40
  return -1
 }
 const u=r.units.reduce((best,c)=>score(c)>score(best)?c:best,nearest)
 const bank=(u.kind==='armor'||blocked(r,u,aim(u)))&&intent
 let a=aim(u,bank?(u.x>180?1:-1):0)
 if(Math.abs(a)>1.32)a=aim(u)
 // Normal aim jitters roughly 1.3 degrees. Expert jitter is ~0.35 degrees.
 const z=Math.sqrt(-2*Math.log(1-rand()))*Math.cos(2*Math.PI*rand())
 return Math.max(-1.32,Math.min(1.32,a+z*(expert?.006:.023)))
}
function play(n,mode,seed,g=equip(n)){
 const rand=rnd(seed),r=newTide(n,g)
 assert.equal(r.phase,'aim')
 assert.equal(r.turn,1)
 assert(r.remaining>0)
 let time=0,shots=0
 while(r.phase==='aim'){
  const a=pick(r,mode,rand),oldTurn=r.turn
  assert.equal(r.limit,r.turn-1+Math.ceil((520-Math.max(...r.units.filter(u=>u.target).map(u=>u.y)))/r.advance))
  assert(++shots<=r.limit)
  const path=r.guide(a)
  assert(path.length>=2&&path.every(v=>Number.isFinite(v.x+v.y)))
  assert.equal(r.shoot(a),true)
  assert.equal(r.phase,'fire')
  assert.equal(r.shoot(-a),false)
  let frames=0
  while(r.phase==='fire'){
   r.step(1/30);assert(++frames<360,'stalled volley')
   r.events.length=0
  }
  time+=frames/30+2
  if(r.phase==='aim') assert.equal(r.turn,oldTurn+1)
  assert(r.units.every(u=>Number.isFinite(u.x+u.y+u.radius)))
  assert.equal(r.remaining,r.units.filter(u=>u.target).length)
 }
 assert.equal(r.phase,r.remaining===0?'win':'lose')
 const phase=r.phase
 r.shoot(0);r.step(1)
 assert.equal(r.phase,phase)
 return {win:Number(phase==='win'),shots,time:time+3,best:r.best}
}
function checks(){
 // Resolve one shot at three frame rates and compare the board and events.
 function first(n,gear={},hz=60){
  const r=newTide(n,gear)
  assert.equal(r.shoot(NaN),false)
  assert.equal(r.shoot(0),true)
  let ticks=0
  while(r.phase==='fire'){assert(++ticks<hz*10);r.step(1/hz)}
  return r
 }
 const opening=first(1)
 assert.equal(opening.kills,2)
 assert.equal(opening.best,2)
 assert.equal(first(2).events.filter(e=>e.kind==='boom').length,3)
 assert(first(2,{mod:2}).events.some(e=>e.kind==='boom'&&e.amount===153))
 assert.equal(first(3).kills,0)
 assert.equal(first(4).ammo,6)
 assert.equal(first(4,{power:3}).events.find(e=>e.kind==='hit'&&e.source==='ship').amount,6)
 for(const hz of [24,120])assert.deepEqual(first(1,{},hz).events,opening.events)
 // Isolated armor at x=180, y=250, hit directly and after reflection.
 function armor(bank,mod){
  const r=newTide(3,{mod})
  r.units=[{id:1,kind:'armor',x:180,y:250,radius:22,hp:80,max:80,target:true}]
  r.total=r.remaining=1
  r.shoot(aim(r.units[0],bank));r.step(5)
  return r.events.find(e=>e.kind==='hit').amount
 }
 assert.deepEqual([armor(0,0),armor(-1,0),armor(1,1)],[1,3,5])
 const breach=newTide(3)
 while(breach.phase==='aim'){
  breach.shoot(0);breach.step(5)
  if(breach.turn>25)throw Error('infinite turns')
 }
 assert.equal(breach.phase,'lose')
 assert(breach.units.some(u=>u.target&&u.y>=520))
 console.log('PASS opening, chain, ammo, armor, frame rate, input lock & breach')
 for(let n=1;n<=15;n++){
  const level=tideLevel(n),r=newTide(n,fresh())
  assert(level.name&&level.hint)
  assert.equal(newTide(n,{...fresh(),volley:3}).ammo,r.ammo+3)
  for(const a of [-1.32,-.6,0,.6,1.32])assert(r.guide(a).length>=2)
 }
}
function campaign(samples){
 const times=[],tries=[],stuck={}
 for(let i=0;i<samples;i++){
  const g={...fresh(),gold:0}
  let time=0,count=0,n=1
  for(;n<=15;n++){
   let success=false
   for(let k=0;k<12&&!success;k++){
    shop(g,n)
    const result=play(n,'normal',967*i+n*83+k*561,g)
    count++;time+=result.time;success=result.win
    g.gold+=success?40+5*Number(result.best>=4)+5*Number(result.best>=7):6
   }
   if(!success){stuck[n]=(stuck[n]||0)+1;break}
  }
  if(n===16){times.push(time);tries.push(count)}
 }
 const mean=a=>+(a.reduce((s,v)=>s+v,0)/a.length).toFixed(1)
 console.log({completed:times.length,samples,meanSec:mean(times),meanTries:mean(tries),stuck})
}
function table(samples){
 const rows=[]
 for(let n=1;n<=15;n++){
  const row={n,name:tideLevel(n).name}
  for(const mode of ['straight','random','normal','expert']){
   let wins=0,time=0,shots=0
   const count=mode==='straight'?1:samples
   for(let i=0;i<count;i++){
    const r=play(n,mode,263*i+971*n)
    wins+=r.win;time+=r.time;shots+=r.shots
   }
   row[mode]=Math.round(100*wins/count)
   if(mode==='normal'){row.sec=Math.round(time/count);row.shots=+(shots/count).toFixed(1)}
  }
  rows.push(row)
 }
 console.table(rows)
}
if(require.main===module){
 const samples=Number(process.argv[2])||30
 checks();table(samples);campaign(samples)
}
module.exports={pick,play,equip}
