// All permanent progress lives in d. Combat resumes at the base on reload.
function forgeDefaults(){
 return {world:1,zone:1,kills:0,atk:0,cap:0,worker:0,gold:0,bag:0,stock:0,level:1,xp:0,perks:[0,0,0],done:false}
}
function newForge(d=forgeDefaults()){
 const dt=1/60,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clip=(v,a,b)=>Math.min(b,Math.max(a,v))
 const home={x:0,z:2,id:0}
 let uid=0,bank=0,seed=1369+d.world*199+d.zone,spawn=0,attack=0,processor=0,center,index,desired,heal=0
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function body(x,z,r,hp,type,boss=false){
  return {id:uid++,x,z,r,hp,maxHp:hp,type,boss,alive:true,angle:0,vx:0,vz:0,dx:0,dz:-1,
   wind:0,charge:0,invuln:0,wait:1.1+random(),course:random()*6.28,stun:0,dashed:false}
 }
 const h=body(0,1,.83,100,0)
 const pads=['atk','cap','worker'].map((id,i)=>({id,x:5*i-5,z:i===1?5:3,r:1.6,max:15,cost:0,progress:0,locked:false}))
 const r={d,hero:h,enemies:[],drops:[],pads,events:[],time:0,phase:d.done?'clear':'run',quota:0,need:0,
  damage:0,capacity:0,dashCool:0,dashMax:2,dashTime:0,gate:0,boss:null,reach:2.35,workerTimer:4,
  step,dash,choose,advance,recall,travel}
 function emit(kind,b,amount=0){r.events.push({kind,x:b.x,z:b.z,id:b.id,amount})}
 function update(){
  r.capacity=16+12*d.cap
  r.damage=Math.round(10*1.18**d.atk*(1+.2*d.perks[0]))
  h.maxHp=100+35*d.perks[1]
  r.speed=8.4*(1+.1*d.perks[2]);r.magnet=3.6+.7*d.perks[2]
  r.need=5*d.level
  for(const p of pads){
   const k=d[p.id]
   p.cost=k>=p.max?0:Math.round(({atk:3,cap:8,worker:12})[p.id]*(p.id==='atk'?1.58:1.42)**k)
  }
 }
 function add(boss=false){
  let x=0,z=center
  const first=!d.kills&&!r.enemies.length&&d.zone===1
  if(first)z=-5.8
  else if(!boss)for(let i=0;i<40;i++){
   x=random()*18-9;z=center+random()*12-6
   if(dist(h,{x,z})>4&&r.enemies.every(b=>dist(b,{x,z})>3.2))break
  }
  const type=boss?2:first?0:Math.floor(random()*Math.min(3,index+2))
  const hp=first?20:Math.round((boss?200:[23,30,40][type])*1.34**index)
  const b=body(x,z,boss?1.85:.74+.12*type,hp,type,boss)
  r.enemies.push(b)
  if(boss){r.boss=b;emit('boss',b)}
 }
 function zone(){
  center=-11-16*(d.zone-1);index=(d.world-1)*3+d.zone-1
  r.gate=d.zone===3?-53:center-8
  r.quota=14+2*index;desired=6+Math.min(3,index)
  r.enemies.length=0;r.boss=null;spawn=0
  if(d.done)return
  if(d.kills>=r.quota)add(true)
  else for(let j=0;j<desired;j++)add()
 }
 function drop(b,value){
  const p={x:b.x,z:b.z,id:uid++,value}
  r.drops.push(p);emit('drop',p,value)
 }
 function defeated(b){
  b.alive=false;emit('out',b)
  if(b.boss){
   d.gold+=20*(index+1);emit('gold',b,20*(index+1))
   if(d.zone===3){
    d.done=true;r.phase='clear';emit('clear',b);return
   }
   d.zone++;d.kills=0;zone();emit('zone',h,d.zone)
  }else{
   drop(b,3+index);d.kills++;d.xp++
   r.enemies.splice(r.enemies.indexOf(b),1)
   if(d.kills>=r.quota){
    for(const other of r.enemies)other.alive=false
    r.enemies.length=0;add(true)
   }
   if(d.xp>=r.need){r.phase='choice';emit('level',h,d.level+1)}
  }
 }
 function strike(b,power){
  b.hp=Math.max(0,b.hp-power);emit('hit',b,power)
  if(!b.hp)return defeated(b)
  if(!b.wind&&!b.charge&&!b.boss){
   const f=5/(dist(b,h)||1)
   b.vx=(b.x-h.x)*f;b.vz=(b.z-h.z)*f;b.stun=.1
  }
 }
 function goHome(lost){
  d.bag-=lost
  Object.assign(h,{x:0,z:1,vx:0,vz:0,dx:0,dz:-1,hp:h.maxHp,invuln:1})
  r.dashTime=0;emit('recall',h,lost)
 }
 function travel(){
  if(r.phase!=='run'||h.z<-3||d.zone<2)return false
  Object.assign(h,{x:0,z:center+6,vx:0,vz:0,dx:0,dz:-1,invuln:3})
  r.dashTime=0;emit('travel',h);return true
 }
 function recall(){
  if(r.phase!=='run')return false
  goHome(0);return true
 }
 function advance(){
  if(r.phase!=='clear')return false
  Object.assign(d,{world:d.world%3+1,zone:1,kills:0,level:1,xp:0,perks:[0,0,0],done:false})
  r.phase='run';r.drops.length=0;r.dashCool=0
  update();goHome(0);zone();return true
 }
 function choose(i){
  if(r.phase!=='choice'||![0,1,2].includes(i))return false
  d.perks[i]++;d.xp-=r.need;d.level++;update()
  if(i===1)h.hp=h.maxHp
  r.phase='run';return true
 }
 function dash(){
  if(r.phase!=='run'||r.dashCool>0)return false
  r.dashTime=.23;r.dashCool=r.dashMax;h.invuln=Math.max(h.invuln,.37)
  for(const b of r.enemies)b.dashed=false
  emit('dash',h);return true
 }
 function base(){
  if(h.z>=-3){
   heal+=dt*35
   if(heal>=1){h.hp=Math.min(h.maxHp,h.hp+1);heal--}
   if(d.bag&&dist(h,home)<=3.2){d.stock+=d.bag;emit('deposit',h,d.bag);d.bag=0}
  }
  r.workerTimer-=dt
  if(r.workerTimer<=1e-9){
   r.workerTimer=4;d.stock+=d.worker
   if(d.worker)emit('worker',home,d.worker)
  }
  if(d.stock){
   processor+=dt*(4+d.worker)
   if(processor>=1-1e-9){
    const k=Math.min(d.stock,Math.floor(processor+1e-9))
    d.stock-=k;d.gold+=k;processor-=k;emit('gold',home,k)
   }
  }
  for(const p of pads){
   if(dist(h,p)>p.r){p.locked=false;p.progress=0;continue}
   if(!p.cost||d.gold<p.cost||p.locked)continue
   p.progress=Math.min(1,p.progress+dt/.7)
   if(p.progress>=1-1e-9){
    d.gold-=p.cost;d[p.id]++;p.locked=true;p.progress=0;update();emit('upgrade',p,d[p.id])
   }
  }
 }
 function enemy(b){
  const d0=dist(h,b)||1,x=(h.x-b.x)/d0,z=(h.z-b.z)/d0
  const active=h.z<-3&&d0<(b.boss?17:6.8)
  b.wait-=dt
  if(b.wind>0){
   b.wind=Math.max(0,b.wind-dt);b.vx=b.vz=0
   if(!b.wind){b.charge=b.boss?.54:.31;b.vx=b.dx*(b.boss?19:13);b.vz=b.dz*(b.boss?19:13)}
  }else if(b.charge>0)b.charge=Math.max(0,b.charge-dt)
  else if(b.stun>0)b.stun-=dt
  else if(active&&b.wait<=0&&d0<(b.boss?11:4.5)){
   b.wind=b.boss?1:.52;b.dx=x;b.dz=z;b.wait=b.boss?2.6:3.4+random()
  }else{
   b.course+=dt*Math.sin(b.id+r.time)
   const v=b.boss?3.6:b.type===1?3:2
   b.vx+=((active?x*v:Math.sin(b.course))-b.vx)*.18
   b.vz+=((active?z*v:Math.cos(b.course))-b.vz)*.18
  }
  b.x=clip(b.x+b.vx*dt,-11+b.r,11-b.r)
  b.z=clip(b.z+b.vz*dt,r.gate+b.r,center+8-b.r)
  b.angle+=dt*(b.wind?18:4)
  if(b.charge>0&&h.z<-3&&dist(b,h)<b.r+h.r+.3&&!h.invuln){
   const amount=b.boss?24+2*index:6+index
   h.hp=Math.max(0,h.hp-amount);emit('hit',h,amount);h.invuln=.8
   if(!h.hp)goHome(Math.ceil(d.bag*.25))
  }
 }
 function tick(dx,dz){
  r.time+=dt;attack-=dt
  r.dashCool=Math.max(0,r.dashCool-dt-1e-9);h.invuln=Math.max(0,h.invuln-dt)
  const l=Math.hypot(dx,dz)
  if(l>.02&&!r.dashTime){h.dx=dx/l;h.dz=dz/l}
  const v=r.dashTime?24:r.speed*Math.min(l,1)
  h.vx=h.dx*v;h.vz=h.dz*v
  h.x=clip(h.x+dt*h.vx,-11+h.r,11-h.r);h.z=clip(h.z+dt*h.vz,r.gate+h.r,7-h.r)
  h.angle+=dt*(r.dashTime?40:17)
  base()
  for(let i=r.drops.length-1;i>=0&&d.bag<r.capacity;i--){
   const p=r.drops[i],l=dist(p,h)
   if(l<1.1){
    const amt=Math.min(r.capacity-d.bag,p.value)
    d.bag+=amt;p.value-=amt;emit('pickup',p,amt)
    if(!p.value)r.drops.splice(i,1)
   }else if(l<r.magnet){p.x+=(h.x-p.x)*dt*22/l;p.z+=(h.z-p.z)*dt*22/l}
  }
  if(!r.boss&&r.enemies.length<desired&&(spawn-=dt)<=0){add();spawn=1.8}
  let target=null
  for(const b of r.enemies){
   enemy(b)
   if(h.z>=-3)continue
   if(r.dashTime&&!b.dashed&&dist(h,b)<h.r+b.r+.6){
    b.dashed=true;strike(b,r.damage*2);break
   }
   if(dist(h,b)<r.reach+b.r&&(!target||dist(h,b)<dist(h,target)))target=b
  }
  r.dashTime=Math.max(0,r.dashTime-dt)
  if(attack<=0&&target&&target.alive&&r.phase==='run'&&h.z<-3){
   attack=.4;strike(target,r.damage)
  }
 }
 function step(seconds,dx=0,dz=0){
  if(r.phase!=='run'||!Number.isFinite(seconds)||seconds<=0)return
  if(!Number.isFinite(dx)||!Number.isFinite(dz))dx=dz=0
  bank+=seconds
  while(bank>=dt-1e-9&&r.phase==='run'){tick(dx,dz);bank-=dt}
  if(r.phase!=='run')bank=0
 }
 update();h.hp=h.maxHp;zone()
 if(!d.done&&d.xp>=r.need)r.phase='choice'
 return r
}
if(typeof module!=='undefined'&&module.exports)module.exports={newForge,forgeDefaults}
