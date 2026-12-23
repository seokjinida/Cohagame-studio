'use strict'
// node qa/v2.cjs [seeds per route]; every policy sees the same seeds.
// Models see simulated positions, not pixels. These are regression comparisons, not user data.
const assert=require('node:assert/strict')
const {newRun,mission}=require('../src/sim.js')
const lanes=[-4.5,-1.5,1.5,4.5]
function drive(stage,seed,mode,vehicle=0,level=Math.max(0,Math.floor((stage-1)/3))){
 const r=newRun(stage,level,seed,vehicle), type=mission(stage).type
 const expert=mode==='expert', slow=mode==='slow', naive=mode==='follow'
 let state=stage*97+seed*311
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)
 let to=r.x, next=0, pending=[],smashes=0,prevScore=0, trucks=0,gold=0,boss=0,score=0,cells=0
 while(r.status==='run'&&r.time<180){
  if(mode!=='idle'&&r.time>=next){
   next=r.time+(expert?.12:slow?.46:.34)
   const delay=expert?.03:slow?.27:.20
   const ahead=r.objects.filter(o=>!o.passed&&o.z>(expert?3:6)&&o.z<65)
   const first=ahead[0]
   if(first&&(expert||rand()>(slow?.22:.15))){
    const row=ahead.filter(o=>o.z<first.z+.5)
    const boosted=r.boost>(first.z-4)/Math.max(1,r.speed-8)+.06
    const rank=o=>{
     const near=-Math.abs(o.x-r.x)
     if(naive)return o.kind==='car'?near:-100
     if(o.kind==='truck'){
      if(!boosted)return -100
      if(o.color===0x9922ff&&type==='boss')return 60+near
      return (type==='truck'?36:14)+near
     }
     if(o.kind==='cell')return (type==='boss'||type==='truck'?30:6)+near
     if(o.kind==='repair')return (r.hp===1?34:r.hp<r.maxHp?17:0)+near
     return (type==='gold'&&o.color===0xffcc00?48:14)+near
    }
    row.sort((a,b)=>rank(b)-rank(a))
    let target=rank(row[0])>-99?row[0].x:r.x
    if(!naive&&rank(row[0])<=-99)target=lanes.filter(x=>!row.some(o=>Math.abs(o.x-x)<2)).sort((a,b)=>Math.abs(r.x-a)-Math.abs(r.x-b))[0]??r.x
    pending.push([r.time+delay,target+(rand()-.5)*(expert?.3:slow?3:2.4)])
   }
  }
  while(pending.length&&pending[0][0]<=r.time+1e-6)to=pending.shift()[1]
  r.step(1/30,to)
  for(const e of r.events){
   if(e.kind==='cell')cells++
   if(e.kind!=='smash')continue
   smashes++
   if(e.source==='truck')trucks++
   if(e.color===0xffcc00)gold++
   if(e.color===0x9922ff)boss++
   const pts=e.color===0xffcc00?500:e.color===0x9922ff?750:e.source==='truck'?300:100
   score+=pts*Math.min(10,1+Math.floor(e.combo/5))
  }
  r.events.length=0
  assert(Number.isFinite(r.score)&&r.score>=prevScore)
  prevScore=r.score
  assert(r.hp>=0&&r.hp<=r.maxHp&&Number.isFinite(r.x))
 }
 assert.deepEqual([r.kills,r.trucks,r.gold,r.boss,r.score,r.cells],[smashes,trucks,gold,boss,score,cells])
 if(stage){
  assert.equal(r.goal,mission(stage).goal)
  assert.equal(r.progress,({smash:r.kills,combo:r.best,gold:r.gold,truck:r.trucks,boss:r.boss})[type])
  assert.equal(r.status==='win',r.hp>0&&r.distance>=r.length&&r.progress>=r.goal)
  assert.equal(r.stars,r.status==='win'?1+(r.progress>=Math.ceil(1.25*r.goal)?1+Number(r.best>=8):0):0)
  assert.notEqual(r.status,'run')
 }else{
  assert.equal(r.length,Infinity)
  assert.equal(r.progress,r.score)
  assert.notEqual(r.status,'win')
 }
 return r
}
function perks(){
 const a=[0,1,2,3].map(v=>newRun(1,0,1,v))
 assert(Math.abs(a[1].comboMax-a[0].comboMax-.55)<1e-6)
 assert.equal(a[3].hp,4);assert.equal(a[3].maxHp,4)
 for(const r of a){
  r.objects=[{kind:'cell',x:r.x,z:1,from:r.x,to:r.x}]
  r.step(.02)
 }
 assert.equal(a[2].charge-a[0].charge,20)
 assert.deepEqual([1,2,3,4,5].map(s=>mission(s).type),['smash','combo','gold','truck','boss'])
 const endless=drive(0,601,'idle')
 assert.equal(endless.hp,0)
 const long=drive(0,610,'expert',3)
 assert(long.score>0)
 assert(long.distance>2500&&long.gold>0&&long.trucks>0)
 console.log('Perks OK. Endless idle seconds / expert metres / score',Math.round(endless.time),Math.round(long.distance),long.score)
}
function table(n){
 let rows=[]
 for(let s=1;s<=12;s++){
  const row={s,type:mission(s).type,goal:mission(s).goal}
  for(const mode of ['idle','follow','slow','normal','expert']){
   const a=Array.from({length:n},(_,i)=>drive(s,600+i,mode))
   const pct=f=>Math.round(a.filter(f).length/n*100)
   row[mode]=pct(r=>r.status==='win')
   if(mode==='normal'){
    row.hpLoss=pct(r=>!r.hp)
    row.threeStars=pct(r=>r.stars===3)
   }
  }
  rows.push(row)
 }
 console.table(rows)
}
module.exports={drive}
if(require.main===module){perks();table(Number(process.argv[2])||30)}
