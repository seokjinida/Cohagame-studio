// Refine on a tuning seed sequence. Final validation uses separate seeds.
const {levels,random,stats,solve,run}=require('./solve.cjs')
const routeTypes=['drill','blast','iron']
function optimise(n,initial){
 const l=levels[n-1],rng=random(n*334901+(+process.env.QA_SEED||0)),pick=arr=>arr[Math.floor(rng()*arr.length)]
 const pools=[]
 function mutate(r){
   let s=r.map(m=>m.slice())
   const i=Math.floor(rng()*s.length),j=Math.floor(rng()*s.length)
   switch(Math.floor(rng()*7)){
    case 0:[s[i],s[j]]=[s[j],s[i]];break
    case 1:s[i][0]=pick(routeTypes.filter(t=>t==='iron'||!s.some(a=>a[0]===t)));break
    case 2:s[i][1]=pick([0,6,12,17,22,27,32,36,40,45,53,58,62,65,69,72]);s[i][2]=pick([.62,.69,.8,.9,1,1,1]);break
    case 3:s[i][2]=Math.max(.48,Math.min(1,s[i][2]+(rng()-.5)*.16));break
    default:s[i][1]=Math.max(0,Math.min(82,s[i][1]+Math.floor(rng()*13)-6))
   }
   return s
 }
 function test(route,seed=1751+(+process.env.QA_SEED||0),trials=16){
   const s=stats(l,route,trials,seed),exact=run(l,route)
   return {route,val:(s.wins+.65*s.stars)/trials+s.score*.0004+.04*exact.ok}
 }
 const first=initial||solve(n).route
 while(first.length<l.shots)first.push([pick(routeTypes.filter(t=>t==='iron'||!first.some(a=>a[0]===t))),pick([6,12,20,25,35,44,62]),1])
 pools.push(test(first))
 for(let j=0;j<17;j++){
    const options=pools.slice(0,6)
    for(let k=0;k<34;k++){
      let s=mutate(pick(options).route)
      if(rng()<.5)s=mutate(s)
      pools.push(test(s))
    }
    pools.sort((a,b)=>b.val-a.val)
    pools.splice(8)
    if(j>2&&pools[0].val>1.83)break
 }
 const top=pools.map(c=>test(c.route,11389,45)).sort((a,b)=>b.val-a.val)[0]
 return {n,route:top.route,nominal:run(l,top.route),sample:stats(l,top.route,120,433299+n)}
}
if(require.main===module)for(const num of process.argv.slice(2))console.log(JSON.stringify(optimise(+num)))
module.exports={optimise}
