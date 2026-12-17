// First-run simulation, no user measurements. Feed estimates, not human performance data.
const D=require('../src/test/physics.js')
const {aim}=require('./accuracy.cjs')
function run(seed,aimTime,spread){
  const rng=()=> (seed=(Math.imul(22695477,seed)+1)>>>0)/4294967296
  let sec=0,attempts=0,shots=0,buys=0,money=0
  const levels={size:0,mass:0,wave:0}
  for(let n=1;n<=24;n++){
    for(let attempt=0;attempt<20;attempt++){
      const s=D.make(n,levels)
      attempts++
      while(s.shots>0&&s.remaining>0){
        const [a,p]=aim(s,.76+.2*rng())
        // Over-aim at visible outer walls or under-aim. Repeated visits improve precision.
        const factor=(attempt===0?1:.7)*(n<5?1.2:1)
        const angle=a+factor*spread*(2*rng()-1)+(rng()<.2?20:0)
        const power=Math.min(1,p+factor*.15*(2*rng()-1))
        const hit=D.shoot(s,angle,power)
        shots++
        sec+=aimTime+.09+1.35*(hit.t+(hit.events.at(-1)?.time||0))+(hit.events.length?1.65:.7)
      }
      sec+=.32+2.5
      if(!s.remaining){
        money+=80+10*s.stars+(s.bonus||0)
        const key=Object.keys(levels).sort((a,b)=>levels[a]-levels[b])[0]
        const cost=[40,85,140,205,280][levels[key]]
        if(cost<=money&&n<24){money-=cost;buys++;levels[key]++;sec+=3}
        break
      }
      if(attempt===19)return {incomplete:true}
    }
  }
  return {sec,attempts,shots,buys}
}
for(const spread of [8,12,16]){
 for(const aimTime of [3,5,7]){
  const all=Array.from({length:100},(_,i)=>run(3341+i,aimTime,spread)).filter(s=>!s.incomplete)
  const mean=k=>(all.reduce((a,b)=>a+b[k],0)/all.length).toFixed(1)
  console.log(spread,aimTime,all.length,mean('sec'),mean('shots'),mean('attempts'),mean('buys'))
 }
}
