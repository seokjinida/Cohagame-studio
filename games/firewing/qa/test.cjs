'use strict'
// node qa/test.cjs 50. Predictive model only, not timings from human players.
const assert=require('node:assert/strict')
const {newFire,fireLevel}=require('../src/sim.js')
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function rng(seed){
 let x=seed>>>0
 return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
}
function checks(){
 const drop=newFire(4);drop.x=5;drop.z=1;assert(drop.burst());assert.equal(drop.kills,2);assert.equal(drop.water,64);assert(!drop.burst());assert(!newFire(1).burst())
 const lesson=newFire(1);lesson.z=3;assert(lesson.burst());assert.equal(lesson.kills,2);assert.equal(lesson.water,100);assert(!lesson.burst())
 for(let n=2;n<=15;n++){
  const flight=newFire(n),target=flight.side
  flight.x=target.x;flight.z=target.z;flight.water=50;flight.step(5)
  assert.equal(target.state,'won','contract '+n)
  assert.equal(flight.events.filter(e=>e.kind==='sideWin').length,1)
  if(target.type==='crate')assert(flight.water>50)
  const idle=newFire(n);idle.step(19)
  assert.equal(idle.phase,'run')
  assert.equal(idle.side.state,target.type==='crate'?'active':'lost')
 }
 const shore=newFire(3,{mod:1});shore.step(.4,0,-1);shore.step(1);assert(shore.events.filter(e=>e.kind==="full").length<=1)
 for(let n=1;n<=15;n++){
  const r=newFire(n)
  assert.equal(r.limit,fireLevel(n).limit)
  assert.equal(r.total,fireLevel(n).total)
  assert.equal(r.fires.length,fireLevel(n).count)
  r.step(200)
  assert.equal(r.phase,'lose')
  assert.equal(r.stars,0)
  assert.equal(r.events.filter(e=>e.kind==='lose').length,1)
  assert(r.events.filter(e=>e.kind==='spread').length<=fireLevel(n).spread)
  const t=r.time;r.step(10,1,1);assert.equal(r.time,t)
 }
 const sim=fps=>{
  const r=newFire(3)
  for(let i=0;i<12*fps;i++)r.step(1/fps,0,i<fps?-1:i<3*fps?0:i<4*fps?1:0)
  assert(r.events.some(e=>e.kind==='out'))
  assert(r.events.some(e=>e.kind==='spread'))
  assert(r.events.some(e=>e.kind==='full'))
  return [r.x,r.z,r.kills,r.water,r.fires,r.events]
 }
 assert.deepEqual(sim(24),sim(60));assert.deepEqual(sim(120),sim(60))
 const a=[0,1,2].map(mod=>newFire(1,{tank:3,engine:3,mod}))
 assert.deepEqual(a.map(r=>r.cap),[160,160,160])
 assert.equal(a[0].speed,6.9);assert(a[1].range>a[0].range)
 for(const r of a){r.step(.78,0,-1);r.step(1)}
 assert(Math.abs((160-a[2].water)-.75*(160-a[0].water))<.001)
 const p=newFire(2);assert(p.people.some(q=>q.blocked))
 const early=newFire(1);early.step(1,1,0);early.step(1)
 assert.equal(early.phase,'run');assert.equal(early.landing,0)
}
const profiles={
 expert:{interval:.16,offset:.18,miss:.01,force:.98,react:.16},
 normal:{interval:.32,offset:.86,miss:.1,force:.85,react:.38},
 slow:{interval:.41,offset:1.3,miss:.16,force:.77,react:.51}
}
function play(n,gear,seed,profile='normal'){
 const r=newFire(n,gear),rnd=rng(seed),cfg=profiles[profile]
 let target,offsetX=0,offsetZ=0,fill=false,idle=.75,dx=0,dz=0,next=0
 let rescues=0,kills=0,spread=0,refill=0
 while(r.phase==='run'){
  if(r.time>=next){
   next=r.time+cfg.interval*(.8+.4*rnd())
   if(r.time<idle||rnd()<cfg.miss){dx=0;dz=0}
   else{
    if(r.water===0&&r.fires.length)fill=true
    if(r.water>=r.cap*.98)fill=false
    const choices=[...r.fires,...r.people.filter(p=>!p.blocked)]
    if(!choices.includes(target)&&!fill&&!r.ready){
     choices.sort((a,b)=>distance(a,r)-distance(b,r))
     target=choices[Number(choices.length>1&&rnd()<cfg.miss)]
     offsetX=(rnd()*2-1)*cfg.offset
     offsetZ=(rnd()*2-1)*cfg.offset
    }
    let goal=r.ready?r.pad:fill?r.lake:target
    const err=goal===target?1:0
    const x=goal.x-r.x+offsetX*err,z=goal.z-r.z+offsetZ*err
    const d=Math.hypot(x,z),angle=(rnd()-.5)*cfg.offset*.6
    const stop=goal===target&&target.hp?1.25:.75
    const magnitude=d<stop?0:cfg.force/Math.max(d,1.7)
    dx=(x*Math.cos(angle)-z*Math.sin(angle))*magnitude
    dz=(x*Math.sin(angle)+z*Math.cos(angle))*magnitude
    if(!magnitude){offsetX*=.65;offsetZ*=.65}
   }
  }
  r.step(1/30,dx,dz)
  for(const e of r.events){
   if(e.kind==='rescue')rescues++
   if(e.kind==='out')kills++
   if(e.kind==='spread')spread++
   if(e.kind==='full')refill++
   if(e.kind==='ready'||e.kind==='empty'||e.kind==='full'||(e.id&&e.id===target?.id))idle=r.time+cfg.react*(.6+.8*rnd())
  }
  r.events.length=0
  assert(r.water>=0&&r.water<=r.cap&&Math.abs(r.x)<=8&&Math.abs(r.z)<=12)
 }
 assert.equal(kills,r.kills);assert.equal(rescues,r.saved)
 assert.equal(r.fires.length+kills,fireLevel(n).count+spread)
 if(r.phase==='win'){
  assert(r.ready&&r.landing===1&&r.stars>=1&&distance(r.pad,r)<=1.9)
  assert.equal(r.total,r.saved);assert.equal(r.fires.length,0)
 }
 return {win:r.phase==='win',seconds:r.time,stars:r.stars,spread,refill}
}
function buy(g,n){
 for(const k of ['tank','engine']){
  const price=[70,160,300][g[k]]
  if(g.gold>=price){g.gold-=price;g[k]++}
 }
 g.mod=n>5?2:n>2?1:0
}
function run(samples){
 checks()
 const gear={tank:0,engine:0,mod:0,gold:0},rows=[]
 for(let n=1;n<=15;n++){
  buy(gear,n)
  const row={n,gear:[gear.tank,gear.engine,gear.mod].join('/')}
  for(const profile of ['slow','normal','expert']){
   let wins=0,time=0,refills=0,stars=0
   for(let i=0;i<samples;i++){
    const a=play(n,gear,n*3153+i*397,profile)
    wins+=Number(a.win);time+=a.seconds;refills+=a.refill;stars+=a.stars
   }
   row[profile]=Math.round(100*wins/samples)
   if(profile==='normal'){row.sec=+(time/samples).toFixed(1);row.refills=+(refills/samples).toFixed(1);row.stars=+(stars/samples).toFixed(2)}
  }
  rows.push(row);gear.gold+=45
 }
 console.table(rows)
 let complete=0,total=0,tries=0,stuck={}
 for(let i=0;i<samples;i++){
  let t=0,attempts=0,n=1,g={tank:0,engine:0,mod:0,gold:0}
  while(n<=15&&attempts<45){
   buy(g,n)
   const a=play(n,g,i*977+(++attempts)*233,'normal')
   t+=a.seconds+3
   g.gold+=a.win?45:8
   if(a.win)n++
  }
  if(n===16){complete++;total+=t;tries+=attempts}
  else stuck[n]=(stuck[n]||0)+1
 }
 console.log({complete,samples,meanSeconds:Math.round(total/complete),meanAttempts:tries/complete,stuck})
}
if(require.main===module)run(Number(process.argv[2])||30)
module.exports={play,buy,checks}
