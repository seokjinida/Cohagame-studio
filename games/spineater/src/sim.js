// Spin Eater. Ground in metres, fixed 60 Hz simulation. No rendering dependency.
const eatZones=['스크랩 야드','네온 도크','터빈 공장','태양 정제소','빙하 격납고','플라즈마 코어','황금 분화구','제로 포인트']
function eatLevel(n){
 n=Math.max(1,Math.min(8,n|0))
 return {name:eatZones[n-1],limit:100-2*(n-1)}
}
function newEat(n=1,gear={}){
 const clamp=(a,l,h)=>Math.max(l,Math.min(h,a)),len=(x,z)=>Math.sqrt(x*x+z*z),dt=1/60
 n=clamp(n|0,1,8)
 const mod=clamp(gear.mod|0,0,2),speed=7.5+.55*clamp(gear.speed|0,0,3)
 const magnet=2.6+.8*clamp(gear.magnet|0,0,3),regen=12+2*clamp(gear.turbo|0,0,3)
 const thresholds=[0,7,13,20,28,0],tau=Math.PI*2
 let seed=(n*99531)>>>0,uid=0,pid=0,acc=0,knock=0,kx=0,kz=0,nextScrap=0,boostId=0
 function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 function body(x,z,level,hp=1,boss=false,nemesis=false){
  return {id:uid++,x,z,r:boss?2.3:.5+.22*level,level,hp,maxHp:hp,boss,nemesis,vx:0,vz:0,alive:true,
   wind:0,dx:0,dz:-1,invuln:0,angle:random()*tau,course:random()*tau,think:0,lunge:0,hitBy:-1}
 }
 const hero=body(0,8,1,mod===2?4:3)
 const r={...eatLevel(n),n,phase:'run',time:0,hero,bodies:[hero],scrap:[],radius:28,energy:100,kills:0,events:[],step,
  total:20,rank:21,stars:0,reason:'',boss:null,burst:0,pulse:0,pulseX:0,pulseZ:0,waveRadius:mod===1?6.8:5.8,
  xp:0,need:thresholds[1],boostCost:mod===1?30:35,mod,speed,magnet,regen}
 function emit(kind,b,more){r.events.push({kind,id:b.id,x:b.x,z:b.z,level:b.level,boss:!!b.boss,nemesis:!!b.nemesis,...more})}
 function scatter(){
  const a=random()*tau,d=Math.sqrt(random())*(r.radius-1.4)
  r.scrap.push({x:Math.sin(a)*d,z:Math.cos(a)*d,id:pid++})
 }
 r.bodies.push(body(0,5.25,1))
 for(let i=2;i<20;i++){
  const level=i<=6?1:i<=11?2:i<=15?3:4
  let x,z
  for(let tries=0;tries<100;tries++){
   const a=random()*tau,d=4+random()*20
   x=Math.sin(a)*d;z=Math.cos(a)*d
   if(r.bodies.every(b=>len(x-b.x,z-b.z)>4)&&len(x,z+16)>4&&(level===1||len(x,z-8)>11&&Math.abs(x)>3))break
  }
  r.bodies.push(body(x,z,level))
 }
 r.bodies.push(body(0,-16,5,1,false,true))
 for(let i=0;i<110;i++)scatter()
 for(const [x,z] of [[0,4],[0,2.5],[0,1],[-1,-.4],[1,-.4]])r.scrap.push({x,z,id:pid++})
 function grow(amount){
  if(hero.level===5)return
  r.xp+=amount
  while(r.need&&r.xp>=r.need){
   r.xp-=r.need;hero.level++;hero.r=.5+.22*hero.level;r.need=thresholds[hero.level]
   if(!r.need)r.xp=0
   emit('grow',hero)
  }
 }
 function destroy(b){
  b.alive=false;b.hp=0;emit('out',b,{vx:b.vx,vz:b.vz})
  if(b.boss){
   r.phase='win';r.stars=1+Number(hero.hp>=2)+Number(r.time<r.limit*.8);emit('win',hero);return
  }
  if(b.nemesis&&hero.hp<hero.maxHp){hero.hp++;emit('heal',hero)}
  r.kills++;r.rank=r.total+1-r.kills
  grow(b.level+1)
  r.energy=Math.min(100,r.energy+3)
 }
 function contactBoss(b){
  if(b.hitBy===boostId||b.invuln>0)return
  b.hitBy=boostId;b.hp--;b.invuln=.65;b.wind=b.lunge=0;b.think=1.1
  const d=len(b.x-hero.x,b.z-hero.z)||1
  b.vx=14*(b.x-hero.x)/d;b.vz=14*(b.z-hero.z)/d
  emit('damage',b,{hp:b.hp})
  if(!b.hp)destroy(b)
 }
 function burst(){
  r.energy=Math.max(0,r.energy-r.boostCost);r.burst=.68;boostId++
  emit('boost',hero)
  if(hero.level<5)return
  r.pulse=.45;r.pulseX=hero.x;r.pulseZ=hero.z
  for(const b of r.bodies){
   if(b!==hero&&b.alive&&len(b.x-hero.x,b.z-hero.z)<=r.waveRadius+b.r){
    if(b.boss)contactBoss(b)
    else destroy(b)
   }
  }
 }
 function damage(b){
  if(hero.invuln>0||r.burst>0)return
  hero.hp--;hero.invuln=mod===2?3.3:2.15
  const d=len(hero.x-b.x,hero.z-b.z)||1
  kx=(hero.x-b.x)/d;kz=(hero.z-b.z)/d;knock=.33
  b.vx=-kx*9;b.vz=-kz*9;b.lunge=0
  emit('damage',hero,{hp:hero.hp,other:b.id})
  if(hero.hp<=0){r.phase='lose';r.reason='hp';emit('lose',hero)}
 }
 function keep(b){
  const l=len(b.x,b.z),m=r.radius-b.r
  if(l<=m)return
  const x=b.x/l,z=b.z/l,out=b.vx*x+b.vz*z
  b.x=x*m;b.z=z*m
  if(out>0){b.vx-=x*out*1.5;b.vz-=z*out*1.5}
 }
 function enemy(b){
  const x=hero.x-b.x,z=hero.z-b.z,d=len(x,z)||1
  b.think-=dt;b.invuln=Math.max(0,b.invuln-dt)
  if(b.boss){
   if(b.wind>0){
    b.wind=Math.max(0,b.wind-dt);b.vx*=.8;b.vz*=.8
    if(!b.wind){b.lunge=.52;b.vx=b.dx*22;b.vz=b.dz*22;b.think=2.7-.075*n}
   }else if(b.lunge>0)b.lunge=Math.max(0,b.lunge-dt)
   else if(b.think<=0){
    b.wind=1.12-.025*n;b.dx=x/d;b.dz=z/d
   }else{
    const speed=b.invuln>0?0:d>6?3.8:0
    b.vx+=(x/d*speed-b.vx)*.085;b.vz+=(z/d*speed-b.vz)*.085
   }
  }else if(b.id!==1||r.time>2.5){
   const strong=b.level>hero.level
   if(b.think<=0){b.think=.9+random()*1.45;b.course+=(random()-.5)*3}
   const chase=strong&&d<(b.nemesis?9:6.5)&&r.time>3&&hero.invuln<=0
   const flee=!strong&&d<7
   const v=1.65+.12*n
   const push=chase?2.7+.15*n:flee?-v:0
   const roam=push?.6:v
   b.vx+=(Math.cos(b.course)*roam+x/d*push-b.vx)*.08
   b.vz+=(Math.sin(b.course)*roam+z/d*push-b.vz)*.08
  }
  b.x+=b.vx*dt;b.z+=b.vz*dt;b.angle-=dt*(b.boss?8:14);keep(b)
 }
 function tick(dx,dz,boost){
  r.time+=dt
  r.radius=28-16*clamp((r.time-8)/(r.limit*.62),0,1)
  hero.invuln=Math.max(0,hero.invuln-dt)
  r.burst=Math.max(0,r.burst-dt);r.pulse=Math.max(0,r.pulse-dt)
  if(!r.burst)r.energy=Math.min(100,r.energy+regen*dt)
  if(boost&&!r.burst&&r.energy>=r.boostCost&&knock<=0)burst()
  if(r.phase!=='run')return
  const scale=speed*(r.burst>0?1.85:1)/Math.max(1,len(dx,dz))
  if(knock>0){
   hero.vx=kx*knock*50;hero.vz=kz*knock*50;knock-=dt
  }else{
   hero.vx+=(dx*scale-hero.vx)*.21;hero.vz+=(dz*scale-hero.vz)*.21
  }
  hero.x+=hero.vx*dt;hero.z+=hero.vz*dt;hero.angle+=dt*(r.burst?35:15);keep(hero)
  if(hero.level<5){
   if((nextScrap-=dt)<=0&&r.scrap.length<96){scatter();nextScrap=.33}
   for(let i=r.scrap.length-1;i>=0;i--){
    const p=r.scrap[i],l=len(p.x,p.z)
    if(l>r.radius-.5){p.x*=(r.radius-.5)/l;p.z*=(r.radius-.5)/l}
    const x=hero.x-p.x,z=hero.z-p.z,d=len(x,z)
    if(d<hero.r+.25){
     r.scrap.splice(i,1);emit('pickup',p);grow(1)
    }else if(d<magnet+hero.r){p.x+=x/d*.25;p.z+=z/d*.25}
   }

  }
  for(const b of r.bodies){
   if(b===hero||!b.alive)continue
   enemy(b)
   if(len(hero.x-b.x,hero.z-b.z)>hero.r+b.r)continue
   if(b.boss){
    if(r.burst>0)contactBoss(b)
    else if(b.lunge>0)damage(b)
   }else if(b.level<=hero.level)destroy(b)
   else damage(b)
   if(r.phase!=='run')return
  }
  if(hero.level===5)r.scrap.length=0
  if(r.kills===r.total&&!r.boss){
   const l=len(hero.x,hero.z),d=Math.min(9,r.radius-3)
   r.boss=body(l?-hero.x/l*d:0,l?-hero.z/l*d:-d,5,4+Math.floor((n-1)/2),true)
   r.boss.think=1.6;r.bodies.push(r.boss);r.energy=100;emit('boss',r.boss)
  }
  if(r.time>=r.limit-1e-7){r.time=r.limit;r.phase='lose';r.reason='time';emit('lose',hero)}
 }
 function step(seconds,dx=0,dz=0,boost=false){
  if(!Number.isFinite(seconds)||seconds<=0||r.phase!=='run')return
  if(!Number.isFinite(dx)||!Number.isFinite(dz))dx=dz=0
  acc+=seconds
  while(acc>=dt-1e-10&&r.phase==='run'){tick(dx,dz,boost);acc-=dt}
 }
 return r
}
if(typeof module!=='undefined'&&module.exports)module.exports={newEat,eatLevel}
