// Run from this directory with node accuracy.cjs
const D=require('../src/test/physics.js'), rad=Math.PI/180
let seed=37129
const rng=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
const fresh=n=>D.make(n,{size:0,mass:0,wave:0})
function aim(s,power=.9){
  const t=s.towers.find(t=>t.alive)
  const dx=t.x-D.x, dy=D.y-t.y,v2=(power*D.speed)**2
  const disc=v2*v2-D.g*(D.g*dx*dx+2*dy*v2)
  if(disc<0 && power<1) return aim(s,1)
  const angle=Math.atan((v2-Math.sqrt(Math.max(0,disc)))/(D.g*dx))/rad
  return [angle,power]
}
function play(n,control){
 const s=fresh(n)
 for(let i=0; i<5&&s.shots>0&&s.remaining>0; i++) D.shoot(s,...control(s))
 return s
}
const trials=200
function sample(n){
 let wins=0, stars=0
 for(let j=0;j<trials;j++){
   const t=play(n,s=>{
    const [a,p]=aim(s)
    return [a+(rng()-.5)*3,Math.min(1,p*(.95+.1*rng()))]
   })
   wins+=Number(!t.remaining)
   stars+=Number(t.stars===3)
 }
 return {level:n,aim:aim(fresh(n)),wins,stars,pass:wins>=.8*trials&&stars>=.5*trials}
}
function fixed(){
 let best={wins:-1}
 for(let power=15;power<=100;power+=5)
   for(let angle=-75;angle<=88;angle++){
     let wins=0
     for(let n=1;n<=24;n++) wins+=Number(!play(n,()=>[angle,power/100]).remaining)
     if(wins>best.wins)best={wins,angle,power}
   }
 return best
}
if(require.main===module){
 const results=Array.from({length:24},(_,i)=>sample(i+1))
 const shortcut=fixed()
 console.log(JSON.stringify({trials,results,shortcut},null,2))
 if(results.some(t=>!t.pass)||shortcut.wins===24)process.exitCode=1
}
module.exports={aim,play,fresh}
