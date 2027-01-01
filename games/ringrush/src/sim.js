// Fixed-step disc contacts in the horizontal plane. Distances in metres.
const ringRoutes=[
 ['첫 일격','정면의 팽이를 향해 위로 밀고 놓으세요','b',35,7.5],
 ['갈림길','두 팽이가 겹칠 때 한쪽을 밀어 연쇄 충돌을 노리세요','bb',42,7.5],
 ['섬광','가벼운 쾌속형은 돌진 예고가 짧아요','s bb',46,7.5],
 ['강철 테두리','중량형은 바깥쪽으로 연속해서 밀어내세요','h bs h',48,7.5],
 ['철갑 대장','대장의 돌진을 피하고 가장자리에서 반격하세요','bs B',48,7],
 ['양면 포위','두 쾌속형의 돌진 방향을 살펴보세요','ss bh',51,7],
 ['삼각 지대','바깥 팽이를 먼저 밀어내 포위를 푸세요','bbb hs',53,6.7],
 ['쌍둥이 철벽','중량형의 옆구리를 노리세요','hh ss',55,6.7],
 ['균열','시간이 지나면 경기장이 좁아져요','sb sbb',55,5.7],
 ['적색 기어','호위 팽이를 먼저 밀어내세요','bs h Bb',60,6.2],
 ['교차 사격','돌진이 겹치면 빈 곳으로 빠지세요','ss bb hs',63,6.4],
 ['철의 파도','중량형끼리 부딪치게 하세요','hb hhb',64,6.1],
 ['회오리','쾌속형은 반격 직후를 노리세요','sss bhs',65,6],
 ['좁아진 원','중앙을 사수하며 각개 격파하세요','bb hs hh hb',66,5.3],
 ['검은 태양','대장이 조준을 마치면 측면으로 이동하세요','bh ss Bs',66,5.9],
 ['폭풍 전야','연속 충돌로 상대 진형을 무너뜨리세요','sbb ssh bh',70,6.1],
 ['최후의 관문','돌진 표시가 겹치는 순간을 조심하세요','hb B hs',72,5.7],
 ['링의 제왕','두 대장을 차례로 링 밖으로 날리세요','bs Bh ss Bs',85,5.5]
]
function ringLevel(n){
 const [name,hint,layout,limit,minimum]=ringRoutes[Math.max(0,Math.min(17,(n|0)-1))]
 return {name,hint,limit,minimum,total:layout.replace(/ /g,'').length,waves:layout.split(' ').length}
}
function newRing(n=1,gear={}){
 const clamp=(a,x,y)=>Math.max(x,Math.min(y,a)),mag=Math.hypot,dt=1/120
 const cup=clamp(gear.cup|0,0,3)
 n=cup?cup*6:clamp(n|0,1,18)
 const waves=cup?[' shB'[cup]]:ringRoutes[n-1][2].split(' '),p=clamp(gear.power|0,0,3),grip=clamp(gear.grip|0,0,3),mod=clamp(gear.mod|0,0,2)
 const blade=gear.blade|0,disc=gear.disc|0,tip=gear.tip|0
 const counterWindow=blade===2?.39:.24
 const tuning={
  hero:[.85,1,0,0,0],basic:[.8,.92,10,.82,2.8],heavy:[.97,1.46,9,1.02,3.3],
  swift:[.71,.76,13,.62,2.26],boss:[1.16,1.92,11,1.16,2.95]}
 let id=0,acc=0,lastHit=-10
 function create(kind,x,z){
  const [radius,mass]=tuning[kind]
  return {id:id++,x,z,vx:0,vz:0,r:radius,alive:true,angle:0,kind,mass,wind:0,dx:0,dz:1,dashTime:0,attack:0,stun:0,turn:0,pattern:'charge',follow:false,hardUntil:-1}
 }
 const hero=create('hero',0,3)
 const r={...ringLevel(n),n,time:0,phase:'run',stars:0,hero,bodies:[hero],events:[],step,dash,cool:0,maxCool:(mod===1?.78:mod===2?1.18:1.04)-(tip===1?.12:0),kills:0,radius:7.5,wave:1,delay:0,reason:'',dashes:0,energy:50,rush:0,armed:false,mod,cup,skill,counters:0}
 if(cup)Object.assign(r,{name:['','실버 팬텀','아이언 월','크림슨 렉스'][cup],waves:1,total:1,limit:22+cup*5,minimum:5.5,hint:'상대가 돌진하는 순간 맞받아치세요'})
 function emit(kind,b,extra){r.events.push({kind,x:b.x,z:b.z,id:b.id,vx:b.vx,vz:b.vz,...extra})}
 function spawn(){
  const row=waves[r.wave-1]
  r.bodies.length=1
  Object.assign(hero,{x:0,z:3,vx:0,vz:0,dashTime:0,stun:0})
  r.cool=0
  for(let i=0;i<row.length;i++){
   const k={b:'basic',s:'swift',h:'heavy',B:'boss'}[row[i]]
   const x=row.length===1?0:(i-(row.length-1)/2)*(row.length===2?5:3.25)
   const b=create(k,x,n===1?-1.35:Math.abs(x)>3?-1.1:-2.7)
   b.attack=cup?.42:n===1?5:1.25+.77*i+.14*(r.wave%2)
   r.bodies.push(b)
  }
 }
 function skill(){
  if(r.phase!=='run'||r.delay>0||r.energy<100||r.armed||r.rush>0)return false
  const targets=r.bodies.filter(b=>b.alive&&b!==hero&&mag(b.x-hero.x,b.z-hero.z)<=5.5)
  if(!mod&&!targets.length)return false
  r.energy=0;emit('skill',hero,{mod,radius:mod===0?5.5:0})
  if(mod===1){r.cool=0;r.rush=4}
  else if(mod===2)r.armed=true
  else for(const b of targets){
   const x=b.x-hero.x,z=b.z-hero.z,d=mag(x,z)||1,v=24/Math.sqrt(b.mass)
   b.vx=x*v/d;b.vz=z*v/d;b.stun=.86;b.wind=b.dashTime=0;b.follow=false
   b.hardUntil=r.time+1.4
   emit('hit',hero,{other:b.id,x:b.x,z:b.z,amount:v,counter:false,shatter:true})
  }
  return true
 }
 function dash(dx,dz){
  const len=mag(dx,dz)
  if(!Number.isFinite(len)||len<.00001||r.phase!=='run'||r.delay>0||r.cool>0)return false
  hero.dx=dx/len;hero.dz=dz/len
  const speed=mod===1?19:18
  hero.vx=hero.dx*speed;hero.vz=hero.dz*speed;hero.dashTime=.44;hero.stun=0
  r.cool=r.rush>0?.3:r.maxCool;r.dashes++;emit('dash',hero);return true
 }
 function ai(b){
  if(b.stun>0||b.dashTime>0)return
  const [, ,speed,wind,cycle]=tuning[b.kind]
  const x=hero.x-b.x,z=hero.z-b.z,len=mag(x,z)||1
  if(b.wind>0){
   b.wind=Math.max(0,b.wind-dt)
   if(!b.wind){
    b.attack=cycle-n*.026
    if(b.pattern==='slam'){
     emit('slam',b,{radius:4.5})
     if(len<=4.5){
      const v=14*(1-.07*grip)*(disc===1?.85:1)
      hero.vx+=x*v/len;hero.vz+=z*v/len
      emit('hit',hero,{other:b.id,amount:v,counter:false,shatter:false})
     }
    }else{
     b.vx=b.dx*(speed+n*.08);b.vz=b.dz*(speed+n*.08);b.dashTime=.46
     if(b.pattern==='double'){b.follow=true;b.attack=.08}
    }
   }
   return
  }
  if((b.attack-=dt)<=0){
   b.dx=x/len;b.dz=z/len
   if(b.follow){b.pattern='charge';b.wind=.5;b.follow=false}
   else{
    b.pattern=b.kind==='boss'?['double','slam','charge'][b.turn%3]:'charge'
    b.turn++
    b.wind=b.pattern==='slam'?1.2:wind-n*.006
   }
   return
  }
  if(n===1&&b.turn===0)return
  const side=b.kind==='swift'?1.85:.48,dir=(b.id%2?1:-1)*Math.cos(r.time*1.55+b.id)
  const approach=clamp((len-3)*.55,-.8,1.65)
  b.vx+=(x*approach-dir*z*side)*dt*2.5/len
  b.vz+=(z*approach+dir*x*side)*dt*2.5/len
 }
 function contact(a,b){
  const x=b.x-a.x,z=b.z-a.z,d=mag(x,z),over=a.r+b.r-d
  if(over<=0)return
  const nx=d?x/d:1,nz=d?z/d:0,ma=a.mass,mb=b.mass
  a.x-=nx*over*mb/(ma+mb);a.z-=nz*over*mb/(ma+mb)
  b.x+=nx*over*ma/(ma+mb);b.z+=nz*over*ma/(ma+mb)
  const impact=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz
  if(impact<=.01)return
  const hit=a===hero&&a.dashTime>0,enemy=b.dashTime>0,force=1.84*impact/(1/ma+1/mb)
  const counter=hit&&enemy&&b.dashTime>=.46-counterWindow&&b.dx*nx+b.dz*nz<-.2
  const armed=hit&&r.armed
  let pushA=force/ma,pushB=force/mb
  if(hit){
   pushB=Math.max(pushB,14/mb)*(1+.07*p)*(mod===2?1.18:1)*(blade===1?1.12:1)*(armed?2:1)
   if(counter){
    r.counters++;pushB=Math.max(pushB*1.45,32)
    b.follow=false
   }
   if(armed)r.armed=false
   r.energy=Math.min(100,r.energy+(counter?50:25)+(disc===2?12:0))
   pushA=Math.min(pushA,counter?Math.max(0,a.vx*nx+a.vz*nz)*.94:impact*.97)
  }else if(a===hero){
   pushA*=.87*(1-.07*grip)
   if(enemy)pushA+=1.4*(1-.07*grip)
   if(disc===1)pushA*=.85
  }
  a.vx-=nx*pushA;a.vz-=nz*pushA;b.vx+=nx*pushB;b.vz+=nz*pushB
  const shatter=hit&&(counter||armed||pushB>=15||n===1)
  if(shatter)b.hardUntil=r.time+1.4
  if(impact>1||hit){
   a.dashTime=b.dashTime=0
   const armored=(b.kind==='boss'||cup)&&!counter&&!armed
   if(!armored)b.wind=0
   b.stun=armored?.32:.55;b.attack=armored?Math.min(.32,b.attack):Math.max(b.attack,.55)
   if(hit&&b.kind==='boss')b.attack=Math.min(b.attack,.72)
   if(a!==hero){a.wind=0;a.stun=.5}
   if(hit||impact>2||r.time-lastHit>.18){
    emit('hit',a,{other:b.id,x:a.x+nx*a.r,z:a.z+nz*a.r,amount:Math.max(pushA,pushB),counter,shatter})
    lastHit=r.time
   }
  }
 }
 function tick(){
  r.time+=dt;r.rush=Math.max(0,r.rush-dt);r.cool=Math.max(0,r.cool-dt)
  r.radius=7.5-(7.5-r.minimum)*clamp((r.time/r.limit-.2)/.65,0,1)
  if(r.delay>0){
   r.delay=Math.max(0,r.delay-dt)
   if(!r.delay){r.wave++;spawn()}
  }else{
   for(const b of r.bodies){
    if(!b.alive)continue
    b.stun=Math.max(0,b.stun-dt);b.dashTime=Math.max(0,b.dashTime-dt)
    if(b!==hero)ai(b)
    const friction=b.dashTime>0?1.38:b===hero?(tip===2?4.7125:3.25):b.stun>0?(n===1?2.1:3.6+.155*n+(cup?1:0)):2.65
    const damp=Math.exp(-friction*dt)
    b.vx*=damp;b.vz*=damp
    b.x+=b.vx*dt;b.z+=b.vz*dt
    b.angle=(b.angle+(10+.87*mag(b.vx,b.vz))*dt)%(Math.PI*2)
   }
   for(let i=0;i<r.bodies.length;i++)for(let j=i+1;j<r.bodies.length;j++){
    const a=r.bodies[i],b=r.bodies[j]
    if(a.alive&&b.alive)contact(a,b)
   }
   for(const b of r.bodies){
    if(!b.alive||mag(b.x,b.z)<=r.radius)continue
    b.alive=false;emit('out',b,{shatter:b.hardUntil>=r.time});if(b!==hero)r.kills++
   }
   if(!hero.alive){r.phase='lose';r.reason='out'}
   else if(r.kills===r.total){
    r.phase='win';r.stars=1+Number(r.time<r.limit*.81)+Number(r.time<r.limit*.6)
   }else if(!r.bodies.some(b=>b.alive&&b!==hero))r.delay=.95
  }
  if(r.phase==='run'&&r.time>=r.limit-1e-7){r.time=r.limit;r.phase='lose';r.reason='timeout'}
  if(r.phase!=='run')emit(r.phase,hero)
 }
 function step(seconds){
  if(r.phase!=='run'||!Number.isFinite(seconds)||seconds<=0)return
  acc+=seconds
  while(acc>=dt-1e-10&&r.phase==='run'){tick();acc-=dt}
 }
 spawn()
 return r
}
if(typeof module!=='undefined'&&module.exports)module.exports={newRing,ringLevel}
