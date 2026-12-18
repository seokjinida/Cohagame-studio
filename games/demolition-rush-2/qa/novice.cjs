// Before each attempt, introduce aiming noise around a plan. This estimates time, not user behavior.
const {levels,run,random}=require('./solve.cjs'),routes=require('./routes.json')
for(const error of [5,8,11]){
 const results=[]
 for(let seed=500;seed<600;seed++){
   const rng=random(seed+error*131)
   let shots=0,time=0,attempts=0,finished=0
   for(const [i,l] of levels.entries()){
     for(let trial=0;trial<15;trial++){
       attempts++
       const scale=Math.max(.35,Math.pow(.8,trial))
       const plan=routes[i].map(([t,a,p])=>{
         const d=(rng()*2-1)*scale
         const f=(rng()*2-1)*scale
         return [t,Math.min(85,Math.max(0,a+error*d)),Math.min(1,Math.max(.28,p+.16*f))]
       })
       // One in three first attempts starts with an ordinary ball.
       if(trial===0&&rng()<1/3)plan[0][0]='iron'
       const r=run(l,plan)
       shots+=r.count
       time+=r.seconds+.55*r.count+.64+2.5
       if(r.ok){finished++;break}
     }
   }
   results.push({time,shots,attempts,finished})
 }
 const mean=fn=>+(results.reduce((sum,r)=>sum+fn(r),0)/results.length).toFixed(1)
 console.log({error,completed:results.filter(r=>r.finished===levels.length).length,shots:mean(r=>r.shots),attempts:mean(r=>r.attempts),time:[3,5,7].map(a=>mean(r=>r.time+r.shots*a))})
}
