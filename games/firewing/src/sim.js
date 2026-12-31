// Coordinates are ground-plane metres. Burn sites, evacuees and spread budgets are deterministic.
const fireRoutes=[
 // sector, briefing, deadline, spreading ignitions, burn sites [x,z,optional water cost], rescues
 ['첫 비행','두 불길 사이에서 무료 일제 살수를 눌러요',45,0,[[0,3,15],[-2.4,2,18],[2,-4,20]],[]],
 ['산장 구조','주변 불을 끈 뒤 사람 위에 잠시 머무세요',50,0,[[-3,2],[3,0],[1,-6]],[[2.5,-6],[-5,-4]]],
 ['바람길','번지는 불을 끄고 호수에서 물을 채우세요',55,2,[[1,3],[-4,0],[4,-2],[-3,-6],[1,-9]],[]],
 ['양쪽 능선','두 불길 사이에서 일제 살수를 누르세요',57,2,[[5,3],[4,-1],[5,-6],[-5,2],[-4,-4],[-5,-8]],[[4,-8]]],
 ['고립된 캠프','캠프 앞의 큰불부터 막으세요',58,2,[[-2,3],[-5,-1],[0,-4,48],[5,-7],[3,1]],[[1.5,-4],[-4,-8],[5,0]]],
 ['불씨 계곡','불이 번지기 전에 가까운 불부터 끄세요',60,4,[[-4,2],[0,-1],[4,2],[-5,-6],[0,-8],[5,-6]],[[0,-6]]],
 ['산악 초소','구조 중에도 주변 불을 살피세요',61,2,[[4,2],[-4,2],[-5,-4],[5,-4],[2,-8],[-2,-9]],[[5,4],[-5,0],[4,-8],[-4,-9]]],
 ['붉은 능선','큰불은 물이 충분할 때 접근하세요',63,3,[[-3,2],[0,0,42],[4,-1],[4,-6,42],[-4,-7],[-1,-9],[-5,-2]],[[5,-8],[-2,-7]]],
 ['솔바람 고개','북쪽 불길에 가기 전 물을 채우세요',61,5,[[0,3],[4,1],[-4,1],[-5,-4],[5,-4],[-3,-9],[2,-9]],[[0,-4],[-5,-8]]],
 ['대피로','구조와 진화를 한 동선으로 이으세요',64,3,[[-5,3],[3,3],[5,0],[-3,-1],[0,-4],[4,-6],[-5,-7],[0,-9]],[[5,-2],[-2,-1],[-4,-8],[2,-9]]],
 ['잿빛 산맥','물이 부족하면 크게 돌아 호수로 복귀하세요',65,4,[[2,3],[-4,1,40],[-2,-3],[-6,-5],[4,0],[5,-5,44],[0,-7],[4,-9]],[[0,-9],[-5,-3]]],
 ['서쪽 돌풍','연속 진화로 불길을 앞지르세요',64,6,[[-5,3],[-2,0],[3,2],[5,-2],[1,-4],[-4,-5],[-2,-9],[5,-8]],[[0,-2],[5,0],[-5,-9]]],
 ['마지막 초소','양쪽 초소의 구조 신호를 확인하세요',67,4,[[4,3],[-4,2],[0,0],[5,-2],[-5,-2],[-5,-7],[5,-7],[-1,-9,42],[1,-5]],[[5,1],[-3,-2],[4,-8],[-5,-9],[0,-6]]],
 ['화염 전선','가득 채운 물로 두 전선을 돌파하세요',66,5,[[0,3],[-5,1],[5,0],[-2,-2],[3,-4,44],[-5,-5,44],[-2,-8],[2,-9],[6,-8]],[[4,1],[-6,-7],[5,-9]]],
 ['폭풍의 눈','마을 전역을 진화하고 모두를 구출하세요',75,6,[[-4,3],[4,3],[0,0,40],[-5,-1],[5,-2],[-2,-5],[2,-6],[-6,-7],[5,-8],[0,-10,42]],[[5,1],[-3,2],[0,-5],[-5,-9],[4,-9]]]
]
function fireLevel(n){
 const [name,hint,limit,spread,sites,people]=fireRoutes[Math.min(15,Math.max(1,n|0))-1]
 return {name,hint,limit,spread,count:sites.length,total:people.length}
}
function newFire(n=1,gear={}){
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 n=clamp(n|0,1,15)
 const craft=clamp(gear.craft|0,0,2),rescueTime=craft===1?.5:.85,flow=craft===2?18:12
 const [, ,limit,budget,sites,people]=fireRoutes[n-1],cap=100+20*clamp(gear.tank|0,0,3)+(craft===2?50:0)
 const speed=5.4+.5*clamp(gear.engine|0,0,3)+(craft===1?1:craft===2?-.45:0),range=gear.mod===1?3.25:2.35,usage=gear.mod===2?.75:1
 const tickTime=1/60,period=Math.max(5,9-n*.24)
 let id=0,acc=0,spreads=0,comboEnd=0
 function flame(x,z,max=24){return {x,z,id:++id,hp:max,max}}
 const r={n,craft,used:false,boost:0,rain:0,strikeX:0,support,x:0,z:8,vx:0,vz:0,water:cap,cap,speed,range,lake:{x:0,z:8,radius:2.5},pad:{x:5.5,z:8},
 fires:sites.map(p=>flame(...p)),people:people.map(([x,z])=>({id:++id,x,z,progress:0,blocked:false})),
 saved:0,total:people.length,kills:0,combo:0,best:0,limit,time:0,phase:'run',events:[],step,burst,cool:0,freeBurst:n===1,side:null,
 spray:null,refill:false,landing:0,ready:false,stars:0,nextSpread:budget?period:Infinity}
 function emit(kind,p=r){r.events.push({kind,x:p.x,z:p.z,id:p.id||0})}
 // Side contracts never change mandatory objectives, deadlines or evacuation counts.
 if(n>1){
  const round=Math.floor((n-2)/3)
  if(n%3===2){
   const [x,z]=[[-1,-2],[1,-8],[0,-4],[2,-3],[0,-5]][round]
   r.side={type:'crate',label:'보급품 회수',id:-1,x,z,deadline:Infinity,state:'active'}
  }else{
   const cabin=n%3===0
   const target=cabin?r.fires[[4,3,4,5,8][round]]:r.people[[0,3,2,4][round]]
   const {x,z,id}=target
   r.side={type:cabin?'cabin':'priority',label:cabin?'산장 화재 진압':'긴급 구조',x,z,id,deadline:18-round,state:'active'}
  }
 }
 function contract(){
  const s=r.side
  if(!s||s.state!=='active')return
  const crate=s.type==='crate'
  const done=crate?dist(r,s)<=1.45:!(s.type==='cabin'?r.fires:r.people).some(o=>o.id===s.id)
  if(done&&r.time<=s.deadline+1e-7){
   s.state='won'
   if(crate)r.water=Math.min(cap,r.water+45)
   emit('sideWin',s)
  }else if(r.time>=s.deadline-1e-7||r.landing>=1||r.time>=limit-1e-7){
   s.state='lost';emit('sideLost',s)
  }
 }
 function blocked(p){return r.fires.some(f=>dist(f,p)<=2)}
 for(const p of r.people)p.blocked=blocked(p)
 function spread(){
  if(!r.fires.length||r.time<r.nextSpread)return
  const source=r.fires[(spreads*3+n)%r.fires.length]
  for(let i=0;i<16;i++){
   const a=spreads*2.4+n*1.5+i*.393
   const f=flame(source.x+3.15*Math.cos(a),source.z+3.15*Math.sin(a),18)
   if(Math.abs(f.x)>6.4||f.z< -10||f.z>4||r.fires.some(o=>dist(o,f)<2.5)||r.people.some(p=>dist(p,f)<1.2)||(r.side?.type==='crate'&&r.side.state==='active'&&dist(f,r.side)<1.6))continue
   r.fires.push(f);emit('spread',f);break
  }
  r.nextSpread=++spreads>=budget?Infinity:r.time+period
 }
 function soak(f,damage){
  f.hp=Math.max(0,f.hp-damage)
  if(f.hp<1e-6){
   r.fires.splice(r.fires.indexOf(f),1);r.kills++;r.best=Math.max(r.best,++r.combo);comboEnd=r.time+4
   emit('out',f)
  }
 }
 function support(type){
  if(n<2||r.used||r.phase!=='run'||(type!=='boost'&&type!=='rain'))return false
  r.used=true
  if(type==='boost'){
   r.boost=8;r.water=Math.min(r.cap,r.water+40)
  }else{
   r.strikeX=r.x;r.rain=.6
  }
  emit(type)
  return true
 }
 function burst(){
  const list=r.fires.filter(f=>dist(r,f)<=4.2)
  if((n<4&&!r.freeBurst)||r.phase!=='run'||r.cool>0||(!r.freeBurst&&r.water<36)||!list.length||dist(r,r.lake)<=r.lake.radius)return false
  if(r.freeBurst)r.freeBurst=false
  else {r.water-=36;r.cool=6}
  r.spray=null;emit('burst')
  for(const f of list)soak(f,24)
  contract()
  return true
 }
 function tick(dx,dz){
  const dt=tickTime
  r.time+=dt;r.cool=Math.max(0,r.cool-dt)
  const v=speed*(r.boost>0?1.65:1)/Math.max(1,Math.hypot(dx,dz))
  if(r.boost>0)r.boost=r.boost<=dt+1e-9?0:r.boost-dt
  r.vx+=(v*dx-r.vx)*.21;r.vz+=(v*dz-r.vz)*.21
  r.x=clamp(r.x+r.vx*dt,-8,8);r.z=clamp(r.z+r.vz*dt,-12,12)
  if(r.time>comboEnd)r.combo=0
  r.spray=null
  if(r.rain>0){
   r.rain=r.rain<=dt+1e-9?0:r.rain-dt
   if(!r.rain){
    emit('strike',{x:r.strikeX,z:0})
    for(const f of [...r.fires])if(Math.abs(f.x-r.strikeX)<=2.2)soak(f,30)
   }
  }
  const filling=dist(r,r.lake)<=r.lake.radius&&r.water<cap
  if(filling&&!r.refill)emit('refill')
  r.refill=filling
  if(filling){
   r.water=Math.min(cap,r.water+68*dt)
   if(r.water>=cap)emit('full')
  }else if(r.water>0&&dist(r,r.lake)>r.lake.radius){
   let near=null,d=range
   for(const f of r.fires){const m=dist(f,r);if(m<d){d=m;near=f}}
   if(near){
    r.spray=near
    const spent=Math.min(near.hp,flow*dt,r.water/usage)
    r.water=Math.max(0,r.water-spent*usage)
    soak(near,spent)
    if(r.water<1e-6){r.water=0;if(r.fires.length)emit('empty')}
   }
  }
  spread()
  for(let i=r.people.length-1;i>=0;i--){
   const p=r.people[i]
   p.blocked=blocked(p)
   p.progress=clamp(p.progress+(!p.blocked&&dist(p,r)<=1.6?dt/rescueTime:-dt*1.4),0,1)
   if(p.progress>=1-1e-9){r.people.splice(i,1);r.saved++;emit('rescue',p)}
  }
  if(!r.ready&&!r.people.length&&!r.fires.length){r.ready=true;emit('ready')}
  r.landing=r.ready&&dist(r.pad,r)<=1.9?Math.min(1,r.landing+dt/.55):0
  contract()
  if(r.landing>=1){
   r.phase='win';r.stars=1+Number(r.time<=limit*.87)+Number(r.time<=limit*.7);emit('win')
  }else if(r.time>=limit-1e-7){r.time=limit;r.phase='lose';emit('lose')}
 }
 function step(dt,dx=0,dz=0){
  if(r.phase!=='run'||!Number.isFinite(dt)||dt<=0)return
  if(!Number.isFinite(dx)||!Number.isFinite(dz))dx=dz=0
  acc+=dt
  while(acc>=tickTime-1e-10&&r.phase==='run'){tick(dx,dz);acc-=tickTime}
 }
 return r
}
if(typeof module!=='undefined'&&module.exports)module.exports={fireLevel,newFire}
