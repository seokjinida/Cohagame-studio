const {newRun}=require('../src/sim.js')
const assert=require('node:assert/strict')
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
const fixed=[-4.5,-3,-1.5,0,1.5,3,4.5]
function run(stage,upgrade,seed,mode) {
 let seed0=seed*157+stage, rand=()=>((seed0=(Math.imul(seed0,1664525)+1013904223)>>>0)/4294967296)
 const r=newRun(stage,upgrade,seed)
 const slow=mode==='slow', expert=mode==='expert', decide=expert?.14:slow?.46:.34
 let next=0,target=r.x,queue=[],to=r.x,first=Infinity,blasts=0,boosted=0,hurt=0,kills=0
 while (r.status==='run'){
  if(typeof mode==='number')to=mode
  else if(mode==='sweep')to=4.5*Math.sin(r.time*2)
  else if(mode==='track'||mode==='expert'||mode==='novice'||slow){
   if(r.time>=next){
    next=r.time+decide
    const close=r.objects.filter(o=>!o.passed&&o.z>(mode==='novice'||slow?5:0)&&o.z<(expert?60:48))
    const lead=close[0]
    if(lead){
     const row=close.filter(o=>o.z<=lead.z+1)
     let candidates=row.filter(o=>o.kind==='car'||(mode!=='track'&&(o.kind==='truck'?r.boost>(o.z-4)/(r.speed-8)+.04:o.kind==='repair'?r.hp<3:o.kind==='cell')))
     const score=o=>Math.abs(o.x-r.x)+(o.kind==='cell'?3:o.kind==='repair'?(r.hp===1?-3:2):0)
     candidates.sort((a,b)=>score(a)-score(b))
     const c=candidates[0]
     if(c&&(slow?rand()>.22:(mode!=='novice'||rand()>.15)))target=c.x+(mode==='track'?0:(rand()-.5)*(expert?.7:slow?3:2.4))
     else if(mode!=='track'&&row.some(o=>o.kind==='truck'&&Math.abs(o.x-r.x)<2)){
      target=[-4.5,-1.5,1.5,4.5].filter(x=>!row.some(o=>o.kind==='truck'&&Math.abs(o.x-x)<2)).sort((a,b)=>Math.abs(a-r.x)-Math.abs(b-r.x))[0]??r.x
     }
    }
    queue.push([r.time+(slow?.27:mode==='novice'?.2:0),target])
   }
   while(queue.length&&queue[0][0]<=r.time+1e-7)to=queue.shift()[1]
  }
  r.step(1/30,to)
  if(r.boost>0)boosted+=1/30
  for(const e of r.events){
   if(e.kind==='smash'){first=Math.min(first,r.time);kills++}
   if(e.kind==='boost')blasts++
   if(e.kind==='hurt')hurt++
  }
  r.events.length=0
  if(!Number.isFinite(r.x)||r.time>90||r.hp<0||r.hp>3||r.charge>=100)throw Error('invalid state')
 }
 assert.equal(kills,r.kills)
 assert.equal(r.status==='win',r.hp>0&&r.kills>=r.goal&&r.distance>=r.length)
 return {stars:r.stars,win:+(r.status==='win'),hp:+(r.reason==='hp'),time:r.time,kills,best:r.best,boosted,hurt,blasts,first}
}
function table(n=30){
 const data=[], modes=[...fixed,'sweep','track','slow','novice','expert']
 for(let stage=1;stage<=12;stage++){
  const up=[2,5,9,14].filter(k=>k<=stage-1).length
  let row={stage,up}
  for(const mode of modes){
   const a=Array.from({length:n},(_,k)=>run(stage,up,600+k,mode))
   const avg=key=>+mean(a.map(r=>r[key])).toFixed(2)
   row[mode]=+(100*avg('win')).toFixed(1)
   if(mode==='novice')Object.assign(row,{time:avg('time'),kills:avg('kills'),best:avg('best'),stars:avg('stars')})
  }
  data.push(row)
 }
 console.table(data)
 console.log('minutes, no retries',data.reduce((a,b)=>a+b.time+3,0)/60)
}
module.exports={run,mean}
if(require.main===module)table(+process.argv[2]||30)
