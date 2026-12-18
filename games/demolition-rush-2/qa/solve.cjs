// Deterministic QA search. Run in Node, no modifications to game state outside the new world.
const fs=require('node:fs'),path=require('node:path')
const createWorld=require('../src/physics.js')
function readLevels(){
  for(const file of ['../levels.js','../src/levels.js']){
    const fp=path.resolve(__dirname,file)
    if(!fs.existsSync(fp))continue
    const source=fs.readFileSync(fp,'utf8')
    return new Function('window','module',source+'\n; return typeof LEVELS!=="undefined"?LEVELS:window.LEVELS||module.exports;')({},{exports:{}})
  }
  throw Error('levels.js missing')
}
const levels=readLevels()
function random(seed){
  return ()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
}
function success(w,l){return w.damage>=l.goal&&w.targets===0}
function run(l,moves,rng=null){
  const w=createWorld(l)
  let frames=0,count=0
  const used=new Set()
  for(const [type,deg,force] of moves){
    if(success(w,l)) break
    if(type!=='iron'&&used.has(type))throw Error('special ammo repeated')
    used.add(type)
    let a=deg,p=force
    if(rng){a=Math.max(0,Math.min(85,a+(rng()-.5)*3));p=Math.max(.28,Math.min(1,p*(.95+.10*rng())))}
    w.fire(type,a,p)
    let f=0
    while(w.active&&++f<=900)w.step(1/60)
    if(w.active)throw Error('settling exceeded 15s')
    frames+=f;count++
  }
  const ok=success(w,l)
  return {ok,count,damage:w.damage,targets:w.targets,seconds:frames/60,
          score:(ok?300:0)+Math.min(l.goal,w.damage)-w.targets*40+w.damage*.05}
}
function stats(l,moves,N=30,seed=12345){
  const randomUnit=random(seed)
  let wins=0,stars=0,points=0,seconds=0
  for(let trial=0;trial<N;trial++){
    const r=run(l,moves,randomUnit)
    if(r.ok){wins++;if(r.count<=l.shots-2)stars++}
    points+=r.score;seconds+=r.seconds
  }
  return {wins,stars,rate:wins/N,score:points/N,seconds:seconds/N}
}
function search(l,route=[]){
 const pool=[]
 for(const type of ['iron','blast','drill']){
   if(type!=='iron'&&route.some(([t])=>t===type))continue
   for(let a=0;a<=62;a+=3){
     for(const p of [1,.84,.69]){
      const moves=[...route,[type,a,p]]
      const out=run(l,moves)
      pool.push({moves,score:out.score})
     }
   }
 }
 pool.sort((a,b)=>b.score-a.score)
 const shortlist=pool.slice(0,15)
 for(const c of shortlist)c.merit=stats(l,c.moves,6,711).score+c.score*.20
 shortlist.sort((a,b)=>b.merit-a.merit)
 return shortlist[0].moves
}
function solve(n){
 const level=levels[n-1]
 let route=[]
 for(let i=0;i<level.shots;i++){
   route=search(level,route)
   if(run(level,route).ok&&stats(level,route,8).rate>=.875)break
 }
 return {n,route,nominal:run(level,route),sample:stats(level,route,50,321+n*3571)}
}
if(require.main===module)for(const n of process.argv.slice(2).map(Number))console.log(JSON.stringify(solve(n)))
module.exports={levels,run,search,solve,stats,random}
