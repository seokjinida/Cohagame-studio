(()=>{
const $=id=>document.getElementById(id),ink=$('ink'),c=ink.getContext('2d'),pad=n=>String(n).padStart(2,'0')
const save=GameMeta.createSave({key:'koha-spineater',version:1,defaults:{speed:0,magnet:0,turbo:0,trophies:[],next:1,gold:0,stars:[],best:[],mod:0,power:0,grip:0,sound:true}})
save.load()
const d=save.data,mods=['볼트','래피드','가디언'],gates=[0,2,5],colors=['#4eeaff','#5effb6','#ffcd43']
let r,mode,t=0,last=0,drag=null,boost=null,active=false,fx=[],wait=0,shake=0,freeze=0,audio,draw,menu=true
function resize(){
 const b=$('safe').getBoundingClientRect(),s=Math.min(b.width/360,b.height/660)
 Object.assign($('game').style,{left:(b.width-360*s)/2+'px',top:(b.height-660*s)/2+'px',transform:'scale('+s+')'})
}
resize();window.addEventListener('resize',resize);if(window.ResizeObserver)new ResizeObserver(resize).observe($('safe'))
function noise(freq,dur,gain=.07){
 if(!d.sound||!window.AudioContext)return
 audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})
 const a=audio,o=a.createOscillator(),g=a.createGain(),s=a.currentTime
 o.type='triangle';o.frequency.setValueAtTime(freq,s);o.frequency.exponentialRampToValueAtTime(40,s+dur);g.gain.setValueAtTime(gain,s);g.gain.exponentialRampToValueAtTime(.001,s+dur);o.connect(g);g.connect(a.destination);o.start();o.stop(s+dur)
}
function screen(k){
 mode=k;drag=boost=null
 for(const id of ['hud','home','modal','load'])$(id).hidden=id!==k
}
const forms=['스피너','트윈 블레이드','분쇄 톱니','플라즈마','터빈'],cost=[45,100,170]
let tapBoost=false,keys={},notice='',until=0,combo=0,comboTime=0,revenge=false
function home(){
 menu=true;screen('home');r=newEat(d.next,d);fx=[]
 $('money').textContent='⬡ '+d.gold+'　 ★ '+d.stars.reduce((a,b)=>a+(b||0),0)+'/24'
 $('sound').textContent=d.sound?'소리 켬':'소리 끔'
 $('stage').innerHTML='<b>'+mods[d.mod]+'</b><small>ZONE　'+pad(d.next)+' / 08</small>'+r.name+'<span>팽이 20대와 생존 경쟁　·　최종 보스 격파</span>'
}
function box(tag,title,body){
 screen('modal');$('box').innerHTML='<small>'+tag+'</small><h2>'+title+'</h2>'+body
 if($('back'))$('back').onclick=home
}
function chart(){
 let cells=''
 for(let n=1;n<=8;n++){
  const k=d.stars[n-1]
  cells+='<button data-n="'+n+'" '+(n>d.next?'disabled':'')+'>'+pad(n)+' '+eatLevel(n).name+'<small>'+(k?'★'.repeat(k)+(d.trophies[n]?' ◆':''):n>d.next?'잠김':'도전')+'</small></button>'
 }
 box('◆ 55초 내 라이벌 격파 후 우승　'+d.trophies.filter(Boolean).length+' / 8','구역 선택','<div class="grid">'+cells+'</div><button id="back">로비로</button>')
 document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n))
}
function shop(){
 const lines=['speed','magnet','turbo'].map((k,i)=>{
  const v=d[k],price=cost[v]
  return '<div class="line"><div>'+['이동 속도','자석 범위','부스터 충전'][i]+'　Lv.'+(v+1)+'<small>'+['단계당 +0.55 m/s','단계당 +0.8 m','단계당 초당 +2'][i]+'</small></div><button data-k="'+k+'" '+(!price||price>d.gold?'disabled':'')+'>'+(price?'강화 '+price:'최대')+'</button></div>'
 }).join('')
 box('보유 토큰　⬡ '+d.gold,'정비소',lines+'<p>코어 선택　·　강화는 모든 코어에 적용</p>'+mods.map((v,i)=>'<div class="line"><div>'+v+'<small>'+['표준형 · 부스터 소모 35','소모 −5 · 충격파 반경 +1 m','체력 +1 · 피격 후 무적 연장'][i]+'</small></div><button data-m="'+i+'" '+(d.next<=gates[i]?'disabled':'')+'>'+(d.next<=gates[i]?gates[i]+'구역 후':d.mod===i?'장착 중':'장착')+'</button></div>').join('')+'<div class="row"><button id="back">로비로</button><button id="go">사냥 시작</button></div>')
 $('go').onclick=()=>start(d.next)
 document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k,v=cost[d[k]];if(v&&d.gold>=v){d[k]++;d.gold-=v;save.save();shop()}})
 document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{d.mod=+b.dataset.m;save.save();shop()})
}
function start(n){
 menu=false;r=newEat(n,d);fx=[];keys={};active=revenge=false;combo=comboTime=wait=until=shake=0;screen('hud')
 $('name').textContent=pad(n)+'　'+r.name;hud()
}
function pause(){
 if(mode!=='hud'||r.phase!=='run')return
 keys={}
 box('TIME OUT','일시 정지','<p>드래그로 이동하고 손을 놓으면 멈춥니다.<br>부품을 흡수하고 초록 팽이를 분쇄하세요.<br>빨간 팽이는 성장한 뒤 맞서세요.<br>라이벌 격파 시 체력 1 회복<br>55초 안에 잡고 우승하면 +25<br>보스는 부스터로 들이받으세요.</p><button class="primary" id="resume">계속하기</button><div class="row"><button id="retry">다시 도전</button><button id="back">로비로</button></div>')
 $('resume').onclick=()=>screen('hud');$('retry').onclick=()=>start(r.n)
}
function result(){
 const n=r.n,win=r.phase==='win',fresh=!d.stars[n-1],gold=win?(fresh?55:25)+r.stars*5+(revenge?25:0):Math.min(30,r.kills*3)
 d.gold+=gold
 if(win){
  d.next=Math.max(d.next,Math.min(n+1,8));d.stars[n-1]=Math.max(d.stars[n-1]||0,r.stars)
  d.best[n-1]=Math.min(d.best[n-1]||Infinity,r.time);if(revenge)d.trophies[n]=true
 }
 save.save()
 const tip=win?fresh&&gates.includes(n)?mods[gates.indexOf(n)]+' 코어 해금! 정비소에서 장착하세요':n===8?'모든 구역 제패!':'다음 구역　'+eatLevel(n+1).name:r.boss?'보스의 공격을 피하고 부스터로 반격하세요':r.reason==='time'?'화살표를 따라 다음 먹잇감을 찾으세요':'강한 상대가 다가오면 부스터로 벗어나세요'
 box(pad(n)+'　'+r.name,win?'구역 제패!':r.reason==='time'?'시간 종료':'팽이 파손',(win?'<div class="stars">'+'★'.repeat(r.stars)+'☆'.repeat(3-r.stars)+'</div>':'')+'<p>직접 격파 '+r.kills+'대　·　Lv.'+r.hero.level+'　·　⬡ +'+gold+(win?'<br>최고 기록 '+d.best[n-1].toFixed(1)+'초':'')+'</p>'+(win&&revenge?'<small>◆ 라이벌 보너스 25 포함</small>':'')+'<p>'+tip+'</p><button class="primary" id="next">'+(win?n===8?'구역 선택':'다음 구역':'다시 도전')+'</button><div class="row"><button id="back">로비로</button><button id="dock">정비소</button></div>')
 $('next').onclick=()=>win&&n===8?chart():start(win?n+1:n);$('dock').onclick=shop
}
$('sound').onclick=()=>{d.sound=!d.sound;save.save();home()}
$('start').onclick=()=>{noise(370,.14);start(d.next)}
$('pause').onclick=pause;$('map').onclick=chart;$('shop').onclick=shop
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
const point=e=>{const b=ink.getBoundingClientRect();return [(e.clientX-b.left)*360/b.width,(e.clientY-b.top)*660/b.height]}
ink.onpointerdown=e=>{
 if(mode!=='hud'||drag||r.phase!=='run')return
 const [x,y]=point(e);drag={x,y,u:0,v:0,id:e.pointerId};ink.setPointerCapture(e.pointerId)
}
ink.onpointermove=e=>{
 if(e.pointerId!==drag?.id)return
 const [x,y]=point(e),u=x-drag.x,v=y-drag.y,m=Math.max(41,Math.hypot(u,v))
 drag.u=u/m;drag.v=v/m;drag.x=x-41*drag.u;drag.y=y-41*drag.v
}
ink.onpointerup=ink.onpointercancel=ink.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null}
$('boost').onpointerdown=e=>{tapBoost=true;boost=e.pointerId;$('boost').setPointerCapture(boost)}
$('boost').onpointerup=$('boost').onpointercancel=$('boost').onlostpointercapture=e=>{if(e.pointerId===boost)boost=null}
window.onkeydown=e=>{if(e.key==='Escape')pause();else keys[e.key]=1}
window.onkeyup=e=>delete keys[e.key]
function txt(id,v){if($(id).textContent!==v)$(id).textContent=v}
function hud(){
 const h=r.hero,s=Math.max(0,Math.ceil(r.limit-r.time)),boss=r.boss
 txt('clock',pad(Math.floor(s/60))+':'+pad(s%60));$('clock').style.color=s<=10?'#ffae55':'white'
 txt('hp','♥'.repeat(Math.max(0,h.hp)))
 txt('count',boss?'보스 '+boss.hp+' / '+boss.maxHp:'생존 '+r.bodies.filter(b=>b.alive).length+'대')
 txt('score','격파 '+r.kills+'　·　'+mods[d.mod]+(revenge?'　◆':''))
 txt('lv','Lv.'+h.level+' '+forms[h.level-1]);txt('xp',h.level===5?'MAX':Math.floor(r.xp)+'/'+r.need)
 $('fill').style.width=(h.level>=5?100:Math.min(100,100*r.xp/r.need))+'%'
 $('boost').style.setProperty('--power',r.energy+'%')
 txt('energy',r.energy<r.boostCost?'충전 중':Math.floor(r.energy)+'%')
 txt('objective',r.phase!=='run'?r.phase==='win'?'보스 격파!':'사냥 종료':!active?'위로 밀어 초록 팽이를 분쇄하세요':boss?boss.wind>0?'붉은 경로 바깥으로 피하세요!':'점선 안에서 부스터를 눌러 공격!':t<until?notice:h.level>=5?'부스터로 주변의 적을 한 번에 분쇄!':'초록은 사냥　·　빨강은 회피')
}
const X=x=>180+(x-r.hero.x)*360/19,Y=z=>330+(z-r.hero.z)*16.51
function ring(x,y,s,color,width=2,fill=false){
 c.beginPath();c.ellipse(x,y,s,s*.872,0,0,7);c.lineWidth=width
 if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
}
function label(x,y,str,col='#fff',size=13){
 c.font='1000 '+size+'px system-ui';c.textAlign='center';c.fillStyle=col;c.lineWidth=3;c.strokeStyle='#031523';c.strokeText(str,x,y);c.fillText(str,x,y)
}
function flat(){
 c.fillStyle='#112838';c.fillRect(0,0,360,660)
 if(!menu){
  ring(X(0),Y(0),r.radius*360/19,'#255161',1,true)
  ring(X(0),Y(0),r.radius*360/19,'#ffb943',6)
  for(const p of r.scrap)ring(X(p.x),Y(p.z),4,'#ffcf51',1,true)
 }
 for(const b of menu?[r.hero]:r.bodies)if(b.alive){
  c.save();c.translate(X(b.x),Y(b.z));c.scale(menu?6:b.r,menu?6:b.r)
  const col=b.id?(b.level>r.hero.level||b.boss?'#ff554b':'#93ff83'):colors[d.mod]
  ring(0,0,19,'#0c1931',1,true);ring(0,0,17,col,3);c.rotate(menu?t:t*8)
  for(let i=0;i<6;i++){c.rotate(Math.PI/3);c.fillStyle=i%2?col:'white';c.fillRect(6,-3,12,6)}
  ring(0,0,6,col,1,true);c.restore()
 }
}
function overlay(){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,660)
 if(!draw)flat()
 if(menu)return
 const h=r.hero,x=180,y=330
 let closest=Infinity,target
 for(const b of r.bodies){
  if(!b.alive||b===h)continue
  const a=X(b.x),z=Y(b.z),s=b.r*19,edible=b.level<=h.level&&!b.boss,col=edible?'#92ff85':'#ff6657',l=Math.hypot(a-x,z-y)
  if((edible||b.boss)&&l<closest){closest=l;target=b}
  if(b.wind>0){
   c.save();c.translate(a,z);c.rotate(Math.atan2(b.dz*.87,b.dx))
   c.fillStyle='#ff372962';c.fillRect(0,-35,213,70);c.strokeStyle='#ff8861';c.setLineDash([8,6]);c.strokeRect(0,-35,213,70);c.restore()
  }
  if(a<8||a>352||z<119||z>554)continue
  ring(a,z,s+2,col,1.8)
  label(Math.min(323,Math.max(37,a)),z-s-9,b.boss?'BOSS':(b.nemesis?'◆ 라이벌 ':'')+'Lv.'+b.level,col,b.nemesis||b.boss?14:12)
 }
 if(target&&(Math.abs(X(target.x)-180)>155||Math.abs(Y(target.z)-330)>193)){
  const u=X(target.x)-x,v=Y(target.z)-y,f=Math.min(148/Math.abs(u),183/Math.abs(v))
  c.save();c.translate(x+u*f,y+v*f);c.rotate(Math.atan2(v,u));c.fillStyle=target.boss?'#ff9960':'#acf77d'
  c.beginPath();c.moveTo(13,0);c.lineTo(-7,-9);c.lineTo(-3,0);c.lineTo(-7,9);c.fill();c.restore()
 }
 if(h.level===5&&r.energy>=r.boostCost){c.setLineDash([4,7]);ring(x,y,r.waveRadius*19,'#a5fff59c',1.4);c.setLineDash([])}
 if(h.invuln>0)ring(x,y,h.r*19+5,'#ffe89c',3)
 if(r.pulse>0)ring(X(r.pulseX),Y(r.pulseZ),r.waveRadius*19*(1-r.pulse/.45),'#afffff',4)
 if(!active){
  label(x,y+39,'내 팽이','#a7ffff',14)
  label(106,500,'↑ 밀어서 이동','#fff',15);ring(106,527+Math.sin(t*5)*6,13,'#fff9',1,true)
 }
 // Local radar uses absolute coordinates so the remaining opponents are trackable.
 const s=33/r.radius
 ring(44,158,36,'#021721d9',1,true);ring(44,158,36,'#76b5b8',1)
 for(const b of r.bodies)if(b.alive&&b!==h)ring(44+b.x*s,158+b.z*s*.872,b.nemesis||b.boss?3.8:2.2,b.boss||b.nemesis?'#ffd041':h.level>=b.level?'#88ff7a':'#ff5749',1,true)
 ring(44+h.x*s,158+h.z*s*.872,3.5,'white',1,true)
 for(const e of fx){
  const j=(t-e.t)/.8,a=X(e.x),b=Y(e.z)
  c.globalAlpha=1-j
  if(e.kind==='grow'){ring(a,b,24+68*j,'#92ffce',4);label(180,254-j*35,'LV.'+e.level+'  '+forms[e.level-1],'#89ffdd',20)}
  if(e.kind==='out'){
   ring(a,b,12+j*40,'#ffd76a',3)
   label(a,b-20-j*40,e.boss?'K.O.!':e.chain>1?'×'+e.chain+' 연속 분쇄':'분쇄!','#ffe765',17)
  }
  if(e.kind==='damage'){ring(a,b,18+j*40,'#ff5532',4);if(!e.id){c.strokeStyle='#ff5545';c.lineWidth=18;c.strokeRect(0,0,360,660)}}
 }
 c.globalAlpha=1
 if(drag){ring(drag.x,drag.y,42,'#ffffff87');ring(drag.x+drag.u*41,drag.y+drag.v*41,17,'#efffffba',1,true)}
}
function tick(dt){
 const dx=drag?.u??((keys.ArrowRight||keys.d||0)-(keys.ArrowLeft||keys.a||0)),dz=drag?.v??((keys.ArrowDown||keys.s||0)-(keys.ArrowUp||keys.w||0))
 if(Math.hypot(dx,dz)>.06)active=true
 if(active)r.step(dt,dx,dz,tapBoost||boost!==null||!!keys[' '])
 if(dt>=1/60||boost===null)tapBoost=false
 for(const e of r.events.splice(0)){
  if(e.kind==='pickup'){noise(680,.055,.018);continue}
  if(e.kind==='out'){
   combo=t-comboTime<2.5?combo+1:1;comboTime=t
   if(e.nemesis){revenge=r.time<=55;notice=revenge?'◆ 라이벌 격파 · 우승 시 +25':'라이벌 격파!';until=t+2}
   shake=4;noise(220,.24,.18);navigator.vibrate?.(22)
  }
  if(e.kind==='heal'){notice='라이벌 격파　♥ +1'+(revenge?'　◆ +25 도전 성공':'');until=t+2}
  if(e.kind==='damage'){shake=6;noise(160,.24,.19);navigator.vibrate?.(35)}
  if(e.kind==='boost')noise(470,.32)
  if(e.kind==='grow')noise(940,.39)
  fx.push({...e,t,chain:combo})
 }
 fx=fx.filter(e=>t-e.t<.8)
 shake=Math.max(0,shake-28*dt)
 ink.style.transform=$('world').style.transform='translate('+shake*Math.cos(t*120)+'px,'+shake*Math.sin(t*138)+'px)'
 hud()
}
function frame(now){
 const dt=Math.min(.075,(now-last)/1000);last=now
 if(mode!=='modal'){
  t+=dt
  if(!menu)tick(dt)
  if(draw)draw(r,t,dt,menu,fx,d.mod)
  overlay()
  if(!menu&&r.phase!=='run'&&(wait+=dt)>.98)result()
 }
 requestAnimationFrame(frame)
}
async function boot(){
 r=newEat(d.next,d)
 try{
  const T=await Promise.race([import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'),new Promise((_,reject)=>setTimeout(reject,6000))])
  draw=eatRenderer(T,$('world'));draw(r,0,.01,true,[],d.mod)
 }catch(err){console.warn(err);draw=null}
 home();requestAnimationFrame(frame)
}
boot()
})()
