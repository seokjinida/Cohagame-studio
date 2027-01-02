(()=>{
const $=id=>document.getElementById(id),ink=$('ink'),c=ink.getContext('2d'),pad=n=>String(n).padStart(2,'0')
const save=GameMeta.createSave({key:'koha-spinforge',version:1,defaults:{...forgeDefaults(),stamp:0,sound:true,found:[],cycles:0}})
save.load()
const d=save.data,r=newForge(d),h=r.hero,areas=['비취숲','황혼 협곡','별빛 광산'],up={atk:'공격력',cap:'적재함',worker:'드론'}
let mode='load',t=0,last=0,drag=null,fx=[],audio,draw,keys={},notice='',until=0,timer=0,shake=0
function resize(){
 const b=$('safe').getBoundingClientRect(),s=Math.min(b.width/360,b.height/700)
 Object.assign($('game').style,{left:(b.width-360*s)/2+'px',top:(b.height-700*s)/2+'px',transform:'scale('+s+')'})
}
resize();window.addEventListener('resize',resize);if(window.ResizeObserver)new ResizeObserver(resize).observe($('safe'))
function noise(freq,dur,gain=.07){
 if(!d.sound||!window.AudioContext)return
 audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})
 const a=audio,o=a.createOscillator(),g=a.createGain(),s=a.currentTime
 o.type='triangle';o.frequency.setValueAtTime(freq,s);o.frequency.exponentialRampToValueAtTime(40,s+dur);g.gain.setValueAtTime(gain,s);g.gain.exponentialRampToValueAtTime(.001,s+dur);o.connect(g);g.connect(a.destination);o.start();o.stop(s+dur)
}
const dist=b=>Math.hypot(b.x-h.x,b.z-h.z),gold=n=>Math.floor(n).toLocaleString('ko-KR')
const zone=()=>h.z>=-3?0:h.z>=-19?1:h.z>=-35?2:3
const relics=Array.from({length:6},(_,i)=>({x:i%2?8:-8,z:-8-i%2*6-16*Math.floor(i/2),area:1+Math.floor(i/2),i}))
const found=b=>!!d.found[(d.world-1)*6+b.i]
function persist(){d.stamp=Date.now();save.save()}
function toast(s,dur=2){notice=s;until=t+dur}
function screen(k){
 mode=k;drag=null;keys={}
 for(const id of ['hud','modal','load'])$(id).hidden=id!==k
}
function text(id,v){if($(id).textContent!==v)$(id).textContent=v}
function box(tag,title,body){
 screen('modal');$('box').innerHTML='<small>'+tag+'</small><h2>'+title+'</h2>'+body
 if($('back'))$('back').onclick=resume
}
function resume(){
 screen('hud')
 if(r.phase==='choice'){
  box('LEVEL UP　/　'+(d.level+1),'이번 원정의 능력 선택',['분쇄력','합금 장갑','자력 엔진'].map((v,i)=>'<button class="card" data-p="'+i+'"><b>Lv.'+d.perks[i]+' → '+(d.perks[i]+1)+'</b>'+v+'<small>'+['공격력 +20%','최대 체력 +35 · 즉시 완전 회복','속도 +10% · 수집 범위 +0.7m'][i]+'</small></button>').join('')+'<p>기지 강화는 다음 월드에도 유지됩니다.</p>')
  document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{r.choose(+b.dataset.p);persist();noise(800,.22);resume()})
 }else if(r.phase==='clear'){
  box('WORLD '+pad(d.world)+'　·　BOSS DOWN',d.world===3?'세 월드 제패!':'월드 돌파!','<p>발견한 유적 '+d.found.filter(Boolean).length+' / 18<br>기지 강화와 자원은 유지됩니다.<br>원정 레벨과 능력은 초기화됩니다.</p><button id="next" class="primary">'+(d.world===3?'첫 월드부터 다시 탐험':'다음 월드')+'</button>')
  $('next').onclick=()=>{if(d.world===3)d.cycles++;r.advance();persist();resume()}
 }
}
function menu(){
 if(mode!=='hud')return
 box('SPIN FORGE　 /　 WORLD '+pad(d.world),'탐험 지도',areas.map((v,i)=>{
 const n=i+1
 return '<div class="card"><b>'+(d.zone===n?'사냥 중':d.zone>n?'돌파':'잠김')+'</b>'+pad(n)+'　'+v+'<small>유적 '+relics.filter(b=>b.area===n&&found(b)).length+' / 2　·　'+['연못과 풍차','뼈 무덤과 사암 절벽','수정 제단과 룬 유적'][i]+'</small></div>'
 }).join('')+'<p>드래그 이동 · 접근 시 자동 공격 · 돌진으로 회피<br>좌우의 유적을 찾아 숨은 골드를 얻으세요.<br>기지 바닥의 발판에 머무르면 골드를 사용합니다.</p><small>공격 '+r.damage+'　·　적재 '+r.capacity+'　·　드론 '+d.worker+'대<br>드론 1대당 4초에 고철 1개 · 방치 최대 8시간</small><div class="row"><button id="sound">소리 '+(d.sound?'켬':'끔')+'</button><button id="back" class="primary">계속하기</button></div>')
 $('sound').onclick=()=>{d.sound=!d.sound;persist();text('sound','소리 '+(d.sound?'켬':'끔'))}
}
function offline(){
 const sec=d.stamp?Math.max(0,Math.min(28800,Math.floor((Date.now()-d.stamp)/1000))):0
 const g=Math.min(d.stock,sec*(4+d.worker)),bonus=d.worker*Math.floor(sec/4)
 d.gold+=g+bonus;d.stock-=g;persist()
 if(sec>=60&&bonus+g)box('SPIN FORGE　·　기지 생산','골드 +'+gold(g+bonus),'<p>'+Math.floor(sec/60)+'분 동안 드론과 제련소가 모은 골드입니다.<br>보유량에 반영했습니다.</p><button id="back" class="primary">탐험 계속</button>')
 else resume()
}
window.addEventListener('pagehide',()=>{if(!document.hidden)persist()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){drag=null;keys={};persist()}else{last=performance.now();offline()}})
$('menu').onclick=$('goal').onclick=menu
$('home').onclick=()=>{
 drag=null;keys={}
 if(h.z>=-3&&d.zone>1&&!d.bag)r.travel()
 else if(h.z>=-3&&!d.bag)menu()
 else r.recall()
}
$('dash').onpointerdown=e=>{if(mode==='hud')r.dash()}
const pos=e=>{const b=ink.getBoundingClientRect();return [(e.clientX-b.left)*360/b.width,(e.clientY-b.top)*700/b.height]}
ink.onpointerdown=e=>{
 if(mode!=='hud'||drag)return
 const [x,y]=pos(e);drag={id:e.pointerId,x,y,u:0,v:0};ink.setPointerCapture(e.pointerId);noise(320,.08,.02)
}
ink.onpointermove=e=>{
 if(e.pointerId!==drag?.id)return
 const [x,y]=pos(e),u=x-drag.x,v=y-drag.y,l=Math.max(40,Math.hypot(u,v))
 drag.u=u/l;drag.v=v/l;drag.x=x-40*drag.u;drag.y=y-40*drag.v
}
ink.onpointerup=ink.onpointercancel=ink.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null}
window.onkeydown=e=>{if(e.key==='Escape')menu();if(mode!=='hud')return;keys[e.key]=1;if(e.key===' ')r.dash()}
window.onkeyup=e=>delete keys[e.key]
function hud(){
 const a=zone(),p=r.pads.find(b=>dist(b)<b.r)
 text('lv','Lv.'+d.level+'　⚔ '+r.damage);text('hp','♥ '+h.hp+' / '+h.maxHp)
 text('loc',d.world+' · '+(a?areas[a-1]:'제련 기지'));text('xp','XP '+d.xp+'/'+r.need)
 text('gold','● '+gold(d.gold))
 text('goal',r.boss?areas[d.zone-1]+'　보스 '+Math.ceil(100*r.boss.hp/r.boss.maxHp)+'%　›':areas[d.zone-1]+'　기계수 '+d.kills+' / '+r.quota+'　›')
 text('loadout','고철 '+d.bag+' / '+r.capacity)
 text('stock',d.stock?'제련 대기 '+d.stock:d.worker?'드론 '+d.worker+'대 가동':'드론 미가동')
 text('home',!a&&!d.bag?d.zone>1?'전선 이동':'지도':'기지 귀환')
 text('cool',r.dashCool?r.dashCool.toFixed(1)+'초':'준비 완료')
 $('dash').style.setProperty('--pct',100*(1-r.dashCool/r.dashMax)+'%');$('dash').classList.toggle('cool',r.dashCool>0)
 for(const [id,pct] of [['life',h.hp/h.maxHp],['exp',d.xp/r.need],['fill',d.bag/r.capacity]])$(id).style.width=pct*100+'%'
 const hint=p?p.locked?'강화 완료 · 발판을 나갔다 다시 진입':!p.cost?'최대 레벨':d.gold<p.cost?up[p.id]+' 강화까지 '+(p.cost-d.gold)+' 골드 필요':up[p.id]+' 강화 중':!a?d.bag?'중앙 제련소로 이동하세요':d.gold>=r.pads[0].cost&&r.pads[0].cost?'강화 발판에 머물러 투자하세요':'위로 밀어 사냥터로 이동하세요':d.bag===r.capacity?'적재함 가득 참 · 기지 귀환으로 제련':a<d.zone?'북쪽 관문을 지나 다음 사냥터로!':r.boss?'붉은 예고를 보고 옆으로 돌진!':relics.some(b=>b.area===a&&!found(b)&&dist(b)<6)?'빛나는 상자에 다가가 골드를 획득하세요':'기계수에 접근하면 자동 공격합니다'
 text('tip',t<until?notice:hint)
}
function tick(dt){
 const x=drag?.u??((keys.ArrowRight||keys.d||0)-(keys.ArrowLeft||keys.a||0)),z=drag?.v??((keys.ArrowDown||keys.s||0)-(keys.ArrowUp||keys.w||0))
 r.step(dt,x,z)
 let dirty=false
 for(const b of relics)if(b.area<=d.zone&&!found(b)&&dist(b)<1.52){
  d.found[(d.world-1)*6+b.i]=true
  const amt=10*d.world*b.area;d.gold+=amt
  r.events.push({kind:'cache',x:b.x,z:b.z,amount:amt})
 }
 for(const e of r.events.splice(0)){
  if(e.kind!=='gold'||e.amount>1)fx.push({...e,t})
  if(e.kind==='hit'){shake=e.id?1.4:4;noise(e.id?205:92,.12,.11)}
  if(e.kind==='out'){noise(290,.26,.14);navigator.vibrate?.(14)}
  if(e.kind==='dash')noise(490,.24)
  if(e.kind==='pickup'&&d.atk===0&&d.bag>=3)toast('첫 강화 가능! 귀환 후 왼쪽 발판으로',3)
  if(e.kind==='pickup')noise(760,.09,.035)
  let msg=({upgrade:up[e.id]+' Lv.'+e.amount+' 강화 완료',zone:'관문 개방!　'+areas[d.zone-1]+'으로 이동',cache:'숨은 유적 발견!　● +'+e.amount,travel:'전선 도착 · 3초간 무적',boss:'보스 출현!　돌진으로 공격을 피하세요',recall:e.amount?'파손 귀환 · 고철 '+e.amount+'개 손실':'기지 귀환 · 체력 회복',deposit:'고철 '+e.amount+'개 투입 · 자동 제련 시작'})[e.kind]
  if(e.kind==='recall'||e.kind==='travel'){drag=null;keys={};fx=[]}
  if(msg){if(!notice.includes('파손')||t>=until||e.kind!=='deposit')toast(msg);dirty=true;noise(560,.21)}
 }
 fx=fx.filter(e=>t-e.t<.8)
 shake=Math.max(0,shake-dt*25)
 ink.style.translate=$('world').style.translate=shake*Math.sin(110*t)+'px '+shake*Math.cos(145*t)+'px'
 if(dirty||r.phase!=='run'||(timer+=dt)>4){persist();timer=0}
 hud()
 if(r.phase!=='run')resume()
}
const X=x=>180+(x-r.view.x)*19*r.view.scale,Y=z=>350+(z-r.view.z)*16.51*r.view.scale
function disc(x,y,s,col,line=0){
 c.beginPath();c.ellipse(x,y,s,s*.87,0,0,7)
 if(line){c.lineWidth=line;c.strokeStyle=col;c.stroke()}else{c.fillStyle=col;c.fill()}
}
function label(x,y,str,col='#fff',size=13){
 c.font='1000 '+size+'px system-ui';c.fillStyle=col;c.strokeStyle='#0a2730';c.lineWidth=3;c.textAlign='center';c.strokeText(str,x,y);c.fillText(str,x,y)
}
function flat(){
 r.view={x:h.x,z:h.z,scale:1}
 c.fillStyle='#4eafc2';c.fillRect(0,0,360,700)
 for(let i=0;i<4;i++){
  c.fillStyle=['#c7ae7a','#86b963','#d38e5e','#7063a4'][i];c.fillRect(X(-11),Y(i?-3-i*16:-3),418,(i?16:10)*16.51+1)
 }
 for(let i=0;i<120;i++){
  const a=X((i*17%23)-11),b=Y(-i*.46)
  disc(a,b,4+i%4,'#23454140')
 }
 for(const p of r.pads)disc(X(p.x),Y(p.z),29,'#2b5862')
 for(const p of r.drops)disc(X(p.x),Y(p.z),6,'#ffca38')
 for(const b of [h,...r.enemies]){
  c.save();c.translate(X(b.x),Y(b.z));c.rotate(b.angle);c.scale(b.r,b.r);disc(0,0,20,'#143148')
  for(let i=0;i<6;i++){c.rotate(Math.PI/3);c.fillStyle=b.id?'#ff8541':'#76fffb';c.fillRect(3,-4,16,8)}
  disc(0,0,7,'white');c.restore()
 }
}
function overlay(){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,700)
 if(!draw)flat()
 const x=X(h.x),y=Y(h.z),s=r.view.scale,a=zone()
 if(a)disc(x,y,19*s*r.reach,'#ebfff67d',1.5)
 for(const p of r.pads){
  const u=X(p.x),v=Y(p.z)
  label(u,v-8,up[p.id]+' '+d[p.id],'#fff',12)
  label(u,v+11,p.cost?'● '+p.cost:'MAX',d.gold>=p.cost?'#ffeb61':'#ffbd9a')
  if(p.progress)disc(u,v,28*s,'#fff469',4*p.progress+1)
 }
 if(d.bag&&h.z<-.5)label(X(0),Y(2),'제련소','#ffe069')
 if(d.zone<3&&Y(r.gate)>160)label(X(0),Y(r.gate)-18,'보스 처치 시 개방','#ffe38c',12)
 for(const b of relics){
  if(b.area>d.zone||found(b))continue
  const u=X(b.x),v=Y(b.z)-15+Math.sin(3*t)*3
  disc(u,v+15,16,'#ffde64',2);if(!draw)label(u,v,'◆','#ffe572',22)
 }
 for(const b of r.enemies){
  const u=X(b.x),v=Y(b.z),w=b.boss?60:27
  if(b.wind>0){
   c.save();c.translate(u,v);c.rotate(Math.atan2(b.dz*.87,b.dx))
   const l=(b.boss?195:80)*s
   c.fillStyle='#ff381960';c.fillRect(0,-b.r*15,l,30*b.r);c.strokeStyle='#ff7754';c.lineWidth=2;c.setLineDash([7,4]);c.strokeRect(0,-b.r*15,l,30*b.r);c.restore()
  }
  const top=v-32*b.r*s-7
  c.fillStyle='#2d1b15';c.fillRect(u-w/2,top,w,6);c.fillStyle='#ff5c37';c.fillRect(u-w/2+1,top+1,(w-2)*b.hp/b.maxHp,4)
  if(b.boss)label(u,top-5,'BOSS','#ffe565')
 }
 if(h.invuln>0)disc(x,y,21*s,'#fff4a2',2)
 const target=r.boss||r.enemies.reduce((v,b)=>!v||dist(b)<dist(v)?b:v,null)
 if(target&&(!a||dist(target)>7)){
  const u=target.x-h.x,v=(target.z-h.z)*.87
  c.save();c.translate(x,y);c.rotate(Math.atan2(v,u));c.translate(56+4*Math.sin(t*5),0)
  c.beginPath();c.moveTo(13,0);c.lineTo(-7,-9);c.lineTo(-3,0);c.lineTo(-7,9);c.closePath();c.fillStyle='#fff678';c.strokeStyle='#14372c';c.lineWidth=2;c.fill();c.stroke();c.restore()
 }
 for(const e of fx){
  const j=(t-e.t)/.8,u=X(e.x),v=Y(e.z)
  c.globalAlpha=1-j
  if(e.kind==='hit')label(u,v-25-j*40,'−'+e.amount,e.id?'#fff37f':'#ff784e',16)
  if(e.kind==='pickup'||e.kind==='gold'||e.kind==='cache')label(u,v-20-j*33,'+'+e.amount,e.kind==='pickup'?'#beffff':'#ffe970',15)
  if(['out','dash','upgrade','cache'].includes(e.kind))disc(u,v,10+45*j,'#fffca5',3)
 }
 c.globalAlpha=1
 if(drag){disc(drag.x,drag.y,40,'#09203154');disc(drag.x,drag.y,40,'#fff9',2);disc(drag.x+40*drag.u,drag.y+40*drag.v,17,'#ffffffe0')}
}
function frame(now){
 const dt=Math.min(.08,(now-last)/1000);last=now
 if(!document.hidden&&mode==='hud'){
  t+=dt;tick(dt)
  if(draw)draw(r,d,t,dt,fx)
  overlay()
 }
 requestAnimationFrame(frame)
}
async function boot(){
 try{
  const T=await Promise.race([import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'),new Promise((_,reject)=>setTimeout(reject,6000))])
  draw=forgeRenderer(T,$('world'));draw(r,d,0,.01,[])
 }catch(err){console.warn(err);draw=null}
 offline();requestAnimationFrame(frame)
}
boot()
})()
