// Fixed-step arena. Stats may be replaced mid-fight without resetting timers.
function newBattle(stage=1,mode='story',stats={}){
 stage=Math.max(1,Math.floor(stage)||1)
 const raid=mode==='raid',tower=mode==='tower',elite=!tower&&(raid||stage%10===0)
 const scale=1.055**(Math.min(stage,100)-1)*(1+Math.max(0,stage-100)*.025)**2
 const dt=1/60,len=Math.hypot,dist=(a,b)=>len(a.x-b.x,a.z-b.z)
 let seed=stage|0,bank=0,recoil=0,dash=0,cool=0,bladeTick=0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function body(id,x,z,r,hp,boss=false){
  return {id,x,z,r,hp,maxHp:hp,boss,alive:true,angle:0,vx:0,vz:0,dx:0,dz:-1,wind:0,charge:0,wait:1+random()*2,stun:0}
 }
 const h=body(0,0,3,.86,100),es=[],timers=[2.1,3.8,1,2.8]
 const r={stage,mode,hero:h,enemies:es,events:[],time:0,limit:raid?25:tower?40:35,phase:'run',kills:0,
  total:raid?1:tower?14:elite?4:6+Math.min(4,Math.floor(stage/6)),heat:0,radius:7.3,tapCool:0,shield:0,blades:0,vortex:0,step,tap,setStats}
 let atk,speed,crit,tier,skills
 function setStats(s){
  atk=Math.max(1,s.atk??10);speed=Math.max(1,s.speed??9);crit=s.crit??.1;tier=s.tier||0;skills=s.skills||[]
  const hp=Math.max(1,Math.round(s.hp??100))
  h.hp=Math.max(0,Math.min(hp,h.hp+hp-h.maxHp))
  if(h.alive)h.hp=Math.max(1,h.hp)
  h.maxHp=hp;h.r=.86+tier*.045
 }
 setStats(stats)
 for(let i=0;i<r.total;i++){
  const big=elite&&i===0,a=i*2.4+stage*.18,d=big?3:i%2?5.6:3.9
  const ramp=Math.min(60,stage-1)
  const base=big?(raid?505:254+35*ramp):tower?36:24+8*ramp
  const b=body(i+1,big?0:Math.sin(a)*d,big?-3:-Math.cos(a)*d,big?1.85:.68,Math.round(base*scale),big)
  if(dist(h,b)<3)b.z-=3.7
  for(let j=1;j<=60 && (dist(h,b)<2.4||es.some(c=>dist(c,b)<c.r+b.r+.15));j++){
   b.x=Math.sin(a+.31*j)*d;b.z=-Math.cos(a+.31*j)*d
  }
  es.push(b)
 }
 function emit(kind,b,extra={}){
  r.events.push({kind,x:b.x,z:b.z,id:b.id,...extra})
 }
 function hit(b,power,skill=-1){
  if(!b.alive||r.phase!=='run')return
  const critical=b!==h&&random()<crit
  const amount=Math.max(1,Math.round(power*(critical?2:1)))
  b.hp=Math.max(0,b.hp-amount)
  emit('hit',b,{amount,crit:critical,skill})
  if(!b.hp){
   b.alive=false;emit('out',b)
   if(b===h)r.phase='lose'
   else if(++r.kills===r.total)r.phase='win'
  }
 }
 function nearest(){
  let t=null
  for(const b of es)if(b.alive&&(!t||dist(b,h)<dist(t,h)))t=b
  return t
 }
 function cast(skill){
  const targets=es.filter(b=>b.alive).sort((a,b)=>dist(h,a)-dist(h,b))
  if(skill===0)targets.splice(4)
  emit('skill',h,{skill,targets:targets.map(({x,z})=>({x,z}))})
  if(skill===1)r.vortex=2.4
  if(skill===2)r.shield=3
  if(skill===3)r.blades=3.5
  if(skill===0||skill===4)for(const b of targets)hit(b,atk*(skill===0?1.5:1.1),skill)
 }
 function heat(n){
  r.heat+=n
  if(r.heat>=100){r.heat=0;cast(4)}
 }
 function tap(){
  if(r.phase!=='run'||r.tapCool>0)return false
  r.tapCool=.2;dash=.32;recoil=0;emit('tap',h);heat(20)
  return true
 }
 function move(b){
  b.x+=b.vx*dt;b.z+=b.vz*dt;b.angle+=dt*(b===h?speed*2.4+(dash>0?15:0):-10)
  const d=len(b.x,b.z),m=r.radius-b.r
  if(d>m){
   const x=b.x/d,z=b.z/d,k=Math.max(0,b.vx*x+b.vz*z)*1.65
   b.x=x*m;b.z=z*m;b.vx-=x*k;b.vz-=z*k
  }
 }
 function updateEnemy(b){
  const d=dist(h,b)||1,x=(h.x-b.x)/d,z=(h.z-b.z)/d
  b.wait-=dt
  if(b.wind>0){
   b.wind=Math.max(0,b.wind-dt);b.vx*=.8;b.vz*=.8
   if(!b.wind){b.charge=.46;b.vx=17*b.dx;b.vz=17*b.dz}
  }else if(b.charge>0)b.charge-=dt
  else if(b.stun>0){b.stun-=dt;b.vx*=.94;b.vz*=.94}
  else if(b.wait<=0&&d<7){
   b.dx=x;b.dz=z;b.wind=b.boss?.7:.42;b.wait=b.boss?2.1:3.5+random()*2
  }else{
   const v=r.vortex>0?7:tier>=4?2.4:1.1
   b.vx+=(x*v-z*.9-b.vx)*.09;b.vz+=(z*v+x*.9-b.vz)*.09
  }
  // Separate idle spinners, allowing charge and vortex attacks to pass.
  if(b.charge<=0&&!b.boss&&!b.wind&&!r.vortex)for(const c of es){
   if(c===b||!c.alive)continue
   const gap=dist(b,c)||.001,push=(b.r+c.r-gap)*.35
   if(push>0){b.x+=(b.x-c.x)*push/gap;b.z+=(b.z-c.z)*push/gap}
  }
  move(b)
  if(dist(h,b)>h.r+b.r)return
  if(b.charge>0){
   b.charge=0
   if(!r.shield&&cool<=0){hit(h,scale*(b.boss?13:5));cool=.42}
  }
  if(r.phase!=='run'||b.stun>0||recoil>0)return
  const impact=Math.min(1.6,len(h.vx,h.vz)/9)
  hit(b,atk*(.76+.29*impact))
  const k=b.boss?3:9
  b.vx=-k*x;b.vz=-k*z;b.stun=.36
  if(b.alive||tier<2){
   h.vx=x*10;h.vz=z*10;recoil=.22
  }
  if(r.phase==='run')heat(5)
 }
 function tick(){
  r.time+=dt;cool-=dt;recoil-=dt;dash-=dt;bladeTick-=dt
  for(const k of ['tapCool','shield','blades','vortex'])r[k]=Math.max(0,r[k]-dt-1e-10)
  for(const i of skills){
   if((timers[i]-=dt)<=0){timers[i]=[5,7,8,7][i];cast(i)}
   if(r.phase!=='run')return
  }
  if(r.blades>0&&bladeTick<=0){
   bladeTick=.55
   for(const b of es)if(b.alive&&dist(h,b)<3+b.r)hit(b,atk*.55,3)
   if(r.phase!=='run')return
  }
  const t=nearest(),d=dist(h,t)||1
  if(recoil<=0){
   h.dx=(t.x-h.x)/d;h.dz=(t.z-h.z)/d
   const v=speed*(dash>0?1.7:1)
   h.vx+=(h.dx*v-h.vx)*.28;h.vz+=(h.dz*v-h.vz)*.28
  }
  move(h)
  for(const b of es)if(b.alive){
   updateEnemy(b)
   if(r.phase!=='run')return
  }
  if(r.time>=r.limit-1e-8){r.time=r.limit;r.phase='lose'}
 }
 function step(seconds){
  if(!Number.isFinite(seconds)||seconds<=0)return
  bank+=seconds
  while(bank>=dt-1e-9&&r.phase==='run'){tick();bank-=dt}
 }
 return r
}
if(typeof module!=='undefined'&&module.exports)module.exports={newBattle}
