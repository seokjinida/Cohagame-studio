// Exact ray-circle and wall contacts. Screen space, pixels and seconds.
const tideSpecs=[
 // Name, clue, objective, advance, ship hp, fleet. Row origin is 180,155.
 ['첫 출항','가운데를 향해 쏘면 두 배를 한 번에 뚫어요','all',41,8,
  's.1.s','..1..','.s.s.'],
 ['불붙은 만','빨간 화약통을 맞혀 연쇄 폭발을 일으키세요','all',42,14,
  'ss.ss','.b.b.','..b..','s...s'],
 ['산호 협곡','암초나 벽에 튕기면 철갑을 무시해요','armor',42,23,
  '.a.a.','..r..','s...s','.r.r.'],
 ['쌍둥이 해협','추가탄을 맞히면 이번 전투 내내 두 발 더 발사해요','all',28,23,
  's.s.s','.s.s.','s.+.s','.s.s.'],
 ['붉은 깃발','호위선을 피해 기함만 격침하세요','boss',47,18,
  '..B..','sb.bs','.a.a.','..+..'],
 ['화약 밀수선','화약통은 뒤쪽 철갑선까지 폭발에 휘말리게 해요','all',34,49,
  'a.s.a','sb.bs','.sbs.','s.r.s'],
 ['바늘 수로','벽을 타고 암초 뒤의 표적을 노리세요','armor',24,31,
  'a.a.a','.r.r.','s.+.s','.a.a.'],
 ['포위망','가까운 함선부터 막고 추가탄을 확보하세요','all',23,55,
  's.s.s','.a.a.','s.b.s','.s.s.','+...+'],
 ['검은 절벽','철갑선 사이로 화약통에 도화선을 붙이세요','all',19,48,
  'sbsbs','a.r.a','.+.+.','.s.s.','s...s'],
 ['쌍두 함대','양쪽 기함의 방어선이 닿기 전에 모두 격침하세요','boss',31,30,
  '.B.B.','b.s.b','a.+.a','.r.r.'],
 ['유령 어장','중앙의 추가탄을 확보하고 두 측면으로 도탄을 노리세요','all',19,42,
  's.a.s','.s.s.','ar.ra','.s.s.','s.+.s'],
 ['뇌관 작전','화약통 폭발은 철갑을 무시해요','armor',19,60,
  'a.a.a','.b.b.','ar.ra','s.+.s','.a.a.'],
 ['역류','맨 앞의 두 배를 먼저 막으세요','all',23,58,
  'sra.s','sb.bs','.r.r.','a.+.a','.s.s.'],
 ['해적의 왕관','철갑선보다 기함을 먼저 노리세요','boss',25,42,
  '.B.B.','s.r.s','.a.a.','+...+','.s.s.'],
 ['폭풍의 심장','기함 세 척을 격침하면 바다가 열립니다','boss',26,38,
  'B...B','.b.b.','..B..','s.+.s','.ara.']
]
function tideLevel(n){
 const [name,hint,type,advance,hp,...rows]=tideSpecs[n-1]
 const objective={all:'적선 전멸',armor:'철갑선 격침',boss:'기함 격침'}[type]
 return {name,hint,type,objective,advance,hp,rows}
}
function newTide(n=1,gear={}){
 const spec=tideLevel(n),clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
 const left=16,right=344,top=89,end=580,speed=585,ttl=2.48,spacing=.103
 const mod=gear.mod|0
 const r={units:[],balls:[],events:[],phase:'aim',turn:1,combo:0,best:0,kills:0,
  total:0,remaining:0,limit:Infinity,advance:spec.advance,damage:3+clamp(gear.power|0,0,3),
  ammo:4+clamp(gear.volley|0,0,3),shoot,step,guide}
 let uid=0,angle=0,pending=0,delay=0,slide=0,rest=0,acc=0
 const h=spec.hp,types={s:['ship',19,h],'1':['ship',19,3],a:['armor',22,h+4],
  B:['boss',31,n===5?132:n===10?182:n===14?223:192],b:['barrel',16,1],r:['reef',22,0],'+':['bonus',16,1]}
 spec.rows.forEach((row,j)=>[...row].forEach((key,i)=>{
  if(key==='.')return
  const [kind,radius,hp]=types[key],x=180+(i-2)*64,y=155+63*j
  const target=spec.type==='all'?['ship','armor','boss'].includes(kind):spec.type===kind
  if(target){r.total++;r.limit=Math.min(r.limit,Math.ceil((520-y)/spec.advance))}
  r.units.push({id:++uid,x,y,kind,radius,hp,max:hp,target})
 }))
 r.remaining=r.total
 function emit(kind,o,amount=0){
  r.events.push({kind,x:o?.x??180,y:o?.y??565,id:o?.id??0,source:o?.kind||'',amount,combo:r.combo})
 }
 function ray(p,max){
  let t=max,hit=null
  const edge=(d,k)=>{if(d>=-1e-5&&d<=t){t=Math.max(0,d);hit=k}}
  if(p.vx)edge(((p.vx<0?left:right)-p.x)/p.vx,'x')
  if(p.vy)edge(((p.vy<0?top:end)-p.y)/p.vy,p.vy<0?'y':'end')
  for(const u of r.units){
   const x=u.x-p.x,y=u.y-p.y,a=x*p.vx+y*p.vy
   if(a<=0)continue
   const b=(u.radius+4)**2-(x*p.vy-y*p.vx)**2
   if(b>0)edge(a-Math.sqrt(b),u)
  }
  p.x+=p.vx*t;p.y+=p.vy*t
  return {hit,t}
 }
 function bounce(p,u){
  if(u==='x')p.vx=-p.vx
  else if(u==='y')p.vy=-p.vy
  else{
   const nx=(p.x-u.x)/(u.radius+4),ny=(p.y-u.y)/(u.radius+4),dot=2*(nx*p.vx+ny*p.vy)
   p.vx-=dot*nx;p.vy-=dot*ny
   const k=Math.hypot(p.vx,p.vy);p.vx/=k;p.vy/=k
  }
  p.bank=true
 }
 function ball(a){return {x:180,y:565,vx:Math.sin(a),vy:-Math.cos(a),bank:false,age:0}}
 function guide(a){
  const p=ball(clamp(a,-1.32,1.32)),path=[{x:p.x,y:p.y}]
  let dist=920
  for(let i=0;i<5&&dist>0;i++){
   const {hit,t}=ray(p,dist)
   path.push({x:p.x,y:p.y});dist-=t
   if(!hit||hit==='end'||(hit.kind&&hit.kind!=='reef'))break
   bounce(p,hit)
  }
  return path
 }
 function shoot(a){
  if(r.phase!=='aim'||!Number.isFinite(a))return false
  angle=clamp(a,-1.32,1.32);pending=r.ammo;delay=0;r.combo=0;r.phase='fire';fire()
  return true
 }
 function fire(){
  const p=ball(angle);p.id=++uid;r.balls.push(p);emit('launch',p);pending--;delay+=spacing
 }
 function hurt(u,damage){
  const idx=r.units.indexOf(u)
  if(idx<0||u.kind==='reef')return
  damage=Math.min(u.hp,damage);u.hp-=damage
  r.combo++;r.best=Math.max(r.combo,r.best);emit('hit',u,damage)
  if(u.hp)return
  r.units.splice(idx,1)
  if(u.target){
   r.remaining--
   if(r.remaining)r.limit=r.turn-1+Math.ceil((520-Math.max(...r.units.filter(v=>v.target).map(v=>v.y)))/r.advance)
  }
  if(u.kind==='barrel'){
   const radius=108+(mod===2?45:0)
   emit('boom',u,radius)
   for(const v of [...r.units])if(Math.hypot(v.x-u.x,v.y-u.y)<=radius)hurt(v,18)
  }else if(u.kind==='bonus'){
   r.ammo+=2;pending+=2;emit('bonus',u,2)
  }else{r.kills++;emit('sink',u)}
 }
 function move(p,dt){
  let dist=speed*dt
  for(let j=0;j<8&&dist>0;j++){
   const {hit,t}=ray(p,dist);dist-=t
   if(!hit)break
   if(hit==='end')return false
   if(!hit.kind||hit.kind==='reef'){bounce(p,hit);emit('bounce',p);continue}
   const damage=r.damage+(mod===1&&p.bank?2:0)-(hit.kind==='armor'&&!p.bank?2:0)
   hurt(hit,damage)
   if(mod===2)for(const v of [...r.units])if(v!==hit&&Math.hypot(v.x-hit.x,v.y-hit.y)<=65)hurt(v,1)
   if(hit.hp>0)bounce(p,hit)
  }
  p.age+=dt
  return p.age<ttl
 }
 function tick(dt){
  if(slide>0){
   const delta=Math.min(slide,dt);slide-=delta
   for(const u of r.units)u.y+=delta*r.advance/.32
   if(slide<=0){
    for(const u of r.units)u.y=Math.round(u.y)
    const breach=r.units.find(u=>u.target&&u.y>=520)
    r.units=r.units.filter(u=>u.target||u.y<520)
    if(breach){r.phase='lose';emit('lose',breach)}
    else{r.turn++;r.phase='aim'}
   }
   return
  }
  delay-=dt
  if(pending&&delay<=0)fire()
  for(let i=r.balls.length-1;i>=0;i--)if(!move(r.balls[i],dt))r.balls.splice(i,1)
  if(!r.remaining||(!pending&&!r.balls.length)){
   rest+=dt
   if(rest<.27)return
   rest=0
   if(!r.remaining){r.phase='win';r.balls.length=0;emit('win');return}
   slide=.32;emit('advance',null,r.advance)
  }
 }
 function step(dt){
  if(!Number.isFinite(dt)||dt<=0||r.phase!=='fire')return
  acc+=dt
  while(acc>=1/60&&r.phase==='fire'){tick(1/60);acc-=1/60}
  if(r.phase!=='fire')acc=0
 }
 return r
}
if(typeof module!=='undefined'&&module.exports)module.exports={tideLevel,newTide}
