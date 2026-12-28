(()=>{
const $=id=>document.getElementById(id),ink=$('ink'),c=ink.getContext('2d'),pad=n=>String(n).padStart(2,'0'),cap=(v,l,h)=>Math.max(l,Math.min(v,h))
const save=GameMeta.createSave({key:'koha-firewing-1',version:1,defaults:{badges:[],stars:[],next:1,gold:0,engine:0,tank:0,mod:0,sound:true}})
save.load()
const d=save.data,rotor=new Audio('data:audio/mpeg;base64,@@sound@@')
rotor.loop=true;rotor.volume=.21
let r=newFire(1),draw3=null,mode='home',t=0,last=0,drag=null,keys={},toast='',until=0,fx=[],started=false,scoreTime=0,homeBg=true
function resize(){
 const b=$('safe').getBoundingClientRect(),s=Math.min(b.width/360,b.height/660)
 Object.assign($('game').style,{left:(b.width-360*s)/2+'px',top:(b.height-660*s)/2+'px',transform:'scale('+s+')'})
}
resize();window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize)
function screen(m){
 mode=m;keys={};drag=null
 for(const k of ['home','modal','hud'])$(k).hidden=k!==m
 if(m==='hud'&&d.sound)rotor.play().catch(()=>{});else rotor.pause()
}
const total=()=>d.stars.reduce((a,b)=>a+(b||0),0)
function home(){
 homeBg=true;r=newFire(1);fx=[];screen('home')
 const n=d.next,l=fireLevel(n),side=newFire(n).side
 $('mission').innerHTML='<span>★ '+total()+' / 45</span><small>MISSION　'+pad(n)+' / 15</small>'+l.name+'<em>화재 '+l.count+'곳　·　'+(l.total?'구조 '+l.total+'명　·　':'')+(side?'◆ '+side.label+' +25':'일제 살수 훈련')+'</em>'
 $('sound').textContent=d.sound?'♪':'×';$('cash').textContent='●  '+d.gold
 $('start').textContent=d.stars[14]?'다시 출동　›':d.next>1?'이어서 출동　›':'출동하기　›'
}
function box(tag,title,content){
 screen('modal');$('box').innerHTML='<small>'+tag+'</small><h2>'+title+'</h2>'+content
}
function chart(zone=Math.floor((d.next-1)/5)){
 const tabs=['솔숲 지대','단풍 계곡','설산 지대'].map((title,i)=>'<button data-tab="'+i+'" class="'+(i===zone?'selected':'')+'">'+title+'</button>').join('')
 const rows=Array.from({length:5},(_,i)=>{
  const n=zone*5+i+1,l=fireLevel(n),q=newFire(n).side,k=d.stars[n-1]
  return '<button class="route" data-n="'+n+'" '+(n>d.next?'disabled':'')+'><b>'+pad(n)+'</b><span>'+l.name+'<small>'+l.limit+'초 · '+(q?q.label:'일제 살수 훈련')+'</small></span><span>'+(n>d.next?'잠김':k?(d.badges[n]?'◆ ':'')+'★'.repeat(k):'출동 ›')+'</span></button>'
 }).join('')
 box('★ '+total()+' / 45　　◆ '+d.badges.filter(Boolean).length+' / 14','임무 선택','<div class="tabs">'+tabs+'</div>'+rows+'<div class="row"><button id="back">돌아가기</button></div>')
 $('back').onclick=home
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>chart(+b.dataset.tab))
 document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n))
}
const mods=['표준 노즐','장거리 노즐','포말 노즐'],cost=[70,160,300]
function shop(){
 const lines=['tank','engine'].map((k,i)=>{
  const l=d[k],price=cost[l],value=j=>i?(5.4+j*.5).toFixed(1)+' m/s':100+j*20+' L'
  return '<div class="item"><div>'+(i?'엔진':'물탱크')+'　Lv.'+(l+1)+'<small>'+value(l)+(price?' → '+value(l+1):'')+'</small></div><button data-k="'+k+'" '+(!price||price>d.gold?'disabled':'')+'>'+(price?'강화 '+price:'최대')+'</button></div>'
 }).join('')
 box('보유 크레딧　● '+d.gold,'격납고',lines+'<p>임무에 맞춰 노즐 하나를 선택하세요.</p>'+mods.map((name,i)=>{
  const gate=[0,2,5][i],open=d.next>gate
  return '<div class="item"><div>'+name+'<small>'+['기본 사거리 2.35 m','사거리 3.25 m','물 소모량 25% 감소'][i]+'</small></div><button data-m="'+i+'" '+(open?'':'disabled')+'>'+(!open?gate+'단계 후':d.mod===i?'✓ 장착 중':'장착')+'</button></div>'
 }).join('')+'<div class="row"><button id="back">돌아가기</button><button id="go">출동하기</button></div>')
 $('back').onclick=home;$('go').onclick=()=>start(d.next)
 document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k,v=cost[d[k]];if(v&&v<=d.gold){d.gold-=v;d[k]++;save.save();shop()}})
 document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{d.mod=+b.dataset.m;save.save();shop()})
}
function start(n){
 homeBg=false;r=newFire(n,d);started=false;scoreTime=until=0;fx=[];screen('hud')
 $('name').textContent=pad(n)+'　'+fireLevel(n).name;hud()
}
function pause(){
 if(mode!=='hud'||r.phase!=='run')return
 box('PAUSE','일시 정지','<p>손가락을 밀어 이동하고 놓으면 정지합니다.<br>불 옆에서 자동 진화 · 호수에서 자동 급수<br>구조 신호 위에서 잠시 정지 후 H로 귀환</p><small>★★★ '+(r.limit*.7).toFixed(1)+'초 이내　★★ '+(r.limit*.87).toFixed(1)+'초 이내</small><p>'+mods[d.mod]+'　·　'+r.cap+' L　·　'+r.speed.toFixed(1)+' m/s</p><button class="cta" id="resume">계속 비행</button><div class="row"><button id="again">재도전</button><button id="back">기지로</button></div>')
 $('resume').onclick=()=>screen('hud');$('again').onclick=()=>start(r.n);$('back').onclick=home
}
function result(){
 const n=r.n,win=r.phase==='win',bonus=win&&r.side?.state==='won',reward=win?45+(bonus?25:0):8,unlock=win&&!d.stars[n-1]&&(n===2||n===5)
 d.gold+=reward;if(bonus)d.badges[n]=true
 if(win){d.stars[n-1]=Math.max(r.stars,d.stars[n-1]||0);d.next=Math.max(d.next,Math.min(n+1,15))}
 save.save()
 const note=win&&n===3?'일제 살수 해금! 물 36 L로 주변 불길을 동시에 끕니다.':!win&&n>=10?'격납고에서 물탱크와 엔진을 강화하고 포말 노즐을 장착해 보세요':unlock?mods[n===2?1:2]+' 해금! 격납고에서 장착하세요.':win?n===15?'모든 임무를 완수했습니다':'다음 임무　'+fireLevel(n+1).name+'<br>'+fireLevel(n+1).hint:r.ready?'시간 안에 H 착륙장에 복귀하세요':r.fires.length?'남은 불길 '+r.fires.length+'곳 · 호수에서 급수하세요':'구조 신호 위에서 잠시 정지하세요'
 box(pad(n)+'　'+fireLevel(n).name,win?'임무 완수!':'시간 초과',(win?'<div class="stars">'+'★'.repeat(r.stars)+'☆'.repeat(3-r.stars)+'</div>':'')+'<p>진화 '+r.kills+'곳　·　구조 '+r.saved+'명　·　'+r.time.toFixed(1)+'초<br>최고 '+r.best+'연속 진화　·　+'+reward+' 크레딧</p>'+(r.side?'<small>◆ '+r.side.label+(bonus?' 성공 · 보너스 25 포함':' · 보너스 미획득')+'</small>':'')+'<p>'+note+'</p><button id="next" class="cta">'+(win?n===15?'임무 선택':'다음 출동':'다시 도전')+'</button><div class="row"><button id="back">기지로</button><button id="dock">격납고</button></div>')
 $('next').onclick=()=>win&&n===15?chart():start(win?n+1:n);$('back').onclick=home;$('dock').onclick=shop
}
$('start').onclick=()=>start(d.next);$('sound').onclick=()=>{d.sound=!d.sound;save.save();home()}
$('pause').onclick=pause;$('shop').onclick=shop;$('map').onclick=()=>chart()
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
const pos=e=>{const b=ink.getBoundingClientRect();return [(e.clientX-b.left)*360/b.width,(e.clientY-b.top)*660/b.height]}
ink.onpointerdown=e=>{if(mode!=='hud'||!e.isPrimary)return;const [x,y]=pos(e);drag={id:e.pointerId,x,y,dx:0,dz:0};ink.setPointerCapture(drag.id)}
ink.onpointermove=e=>{if(e.pointerId!==drag?.id)return;let [x,y]=pos(e),u=x-drag.x,v=y-drag.y,m=Math.max(49,Math.hypot(u,v));drag.dx=u/m;drag.dz=v/m;drag.x=x-49*drag.dx;drag.y=y-49*drag.dz}
ink.onlostpointercapture=ink.onpointerup=ink.onpointercancel=()=>drag=null
window.onkeydown=e=>{keys[e.key]=1;if(e.key==='Escape')pause()};window.onkeyup=e=>delete keys[e.key]
function text(id,s){if($(id).textContent!==s)$(id).textContent=s}
function hud(){
 const left=Math.max(0,Math.ceil(r.limit-r.time))
 text('timer',pad(Math.floor(left/60))+':'+pad(left%60));$('timer').style.color=left<=10?'#ffad78':'#fff'
 text('target',r.ready?'H 착륙장으로 복귀':'불길 '+r.fires.length+'곳'+(r.total?'　·　구조 '+r.saved+'/'+r.total:''))
 $('fill').style.width=100*r.water/r.cap+'%';text('water',Math.ceil(r.water)+' L')
 const q=r.side
 $('side').hidden=!q
 if(q)text('side','◆ '+q.label+(q.state==='won'?' ✓  귀환 시 +25':q.state==='lost'?' 종료 · 기본 임무 계속':(q.type==='crate'?'  물 +45 L':'  '+Math.ceil(q.deadline-r.time)+'초')+'  /  추가 +25'))
 $('burst').hidden=(!r.freeBurst&&r.n<4)||!r.fires.length
 const count=r.fires.filter(f=>Math.hypot(f.x-r.x,f.z-r.z)<=4.2).length
 const ok=count>0&&(r.freeBurst||r.water>=36)&&!r.cool&&Math.hypot(r.x,r.z-8)>2.5
 $('burst').classList.toggle('lit',ok)
 text('burst',r.freeBurst?(ok?'무료 살수 ×'+count:'무료 살수 1회'):r.cool?'대기 '+Math.ceil(r.cool)+'초':ok?'일제 살수 ×'+count:'일제 살수 · 36L')
 const p=r.people.find(o=>o.progress>0),hint=!started?'화면을 밀어 비행 · 놓으면 제자리 정지':r.ready?'오른쪽 아래 H에 착륙하세요':p?'구조 중 '+Math.round(p.progress*100)+'%':r.refill?'급수 중 · 호수 위에서 기다리세요':!r.water&&r.fires.length?'물이 없습니다! 파란 호수로 이동하세요':t<until?toast:r.spray?'진화 중　'+Math.ceil(r.spray.hp/r.spray.max*100)+'%':!r.fires.length?'SOS 표시 위에 잠시 머무세요':fireLevel(r.n).hint
 text('help',r.freeBurst&&ok&&count>1?'지금 무료 살수를 눌러 두 곳을 동시에 끄세요':r.n===1&&(!r.freeBurst||r.fires.length<3)&&r.fires.length&&!r.spray&&t>=until?'남은 불에 가까이 가면 자동으로 물을 뿌려요':hint)
}
$('burst').onclick=()=>{
 if(mode!=='hud')return
 if(r.burst()){started=true;navigator.vibrate?.(32)}
 else{toast=r.cool>0?'재사용 대기 중':r.water<36?'호수에서 36 L 이상 채우세요':'불길 가까이 비행하세요';until=t+1.2}
}
function tick(dt){
 const dx=drag?.dx??((keys.ArrowRight||keys.d||0)-(keys.ArrowLeft||keys.a||0)),dz=drag?.dz??((keys.ArrowDown||keys.s||0)-(keys.ArrowUp||keys.w||0))
 if(Math.hypot(dx,dz)>.06)started=true
 const focus=r.freeBurst&&r.fires.length===3&&r.z<5.35&&r.z>1&&Math.abs(r.x+1.2)<2.5
 if(started)r.step(focus?dt*.32:dt,dx,dz)
 rotor.playbackRate=.9+Math.hypot(r.vx,r.vz)*.035
 for(const e of r.events.splice(0)){
  fx.push({...e,t})
  const msg={out:r.combo>1?r.combo+'연속 진화!':'진화 완료',rescue:'구조 성공!',full:'급수 완료',spread:'불길이 번졌습니다',sideWin:'추가 임무 성공! 귀환 시 +25',sideLost:'추가 임무 종료 · 비행을 계속하세요'}[e.kind]
  if(msg){toast=msg;until=t+1.2;if(e.kind!=='spread')navigator.vibrate?.(20)}
 }
 hud()
 if(r.phase!=='run'){scoreTime+=dt;if(scoreTime>.8)result()}
}
function disc(x,y,s,fill,stroke,w=2,f=1){
 c.beginPath();c.arc(x,y,s,-1.57,-1.57+Math.PI*2*f)
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function label(x,y,s,color='#fff',size=12){
 c.font='900 '+size+'px system-ui';c.lineWidth=3;c.strokeStyle='#0c3135';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.strokeText(s,x,y);c.fillText(s,x,y)
}
const X=x=>180+x*20,Y=z=>330+z*17.48
function flat(){
 c.fillStyle='#92bb67';c.fillRect(0,0,360,660)
 for(let i=0;i<125;i++){
  const x=i*113%365,y=i*67%662
  if(x>34&&x<326&&y<539&&y>120)continue
  disc(x+3,y+5,13,'#577e4b');disc(x,y,13,'#1e6446');disc(x-2,y-3,9,'#328555')
 }
 disc(180,Y(8),50,'#21b9d4','#fde39a',4);disc(290,Y(8),35,'#425865','#fff');label(290,Y(8),'H','#fff',29)
 for(const f of r.fires){disc(X(f.x),Y(f.z),16,'#ef4520');disc(X(f.x),Y(f.z),8+3*Math.cos(t*12),'#ffd739')}
 for(const p of r.people)disc(X(p.x),Y(p.z),8,'#ffb345','#fff')
 if(r.spray){c.strokeStyle='#b9faff';c.lineWidth=6;c.beginPath();c.moveTo(X(r.x),Y(r.z));c.lineTo(X(r.spray.x),Y(r.spray.z));c.stroke()}
 c.save();c.translate(homeBg?180:X(r.x),homeBg?330:Y(r.z)-20);c.scale(homeBg?4:1,homeBg?4:1);c.rotate(homeBg?1.02:Math.hypot(r.vx,r.vz)>.1?Math.atan2(-r.vx,-r.vz):0)
 function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
 rect(-3,9,6,32,'#eb4925');rect(-9,37,18,5,'#ffbd22')
 disc(0,-2,13,'#ffb61f','#192f37');disc(0,-7,9,'#153749');rect(-10,1,20,10,'#ea4024');rect(-2,1,4,10,'white');rect(-5,4,10,4,'white')
 c.rotate(t*17);rect(-29,-1,58,2,'#112132be');rect(-1,-29,2,58,'#112132be');disc(0,0,3,'#fff');c.restore()
}
function overlay(){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,660)
 if(!draw3)flat()
 if(homeBg)return
 const x=X(r.x),y=Y(r.z)
 if(r.fires.length&&r.water>0)disc(x,y,r.range*20,null,'#eaffff77',1)
 for(const f of r.fires){
  const a=X(f.x),b=Y(f.z)-36
  c.fillStyle='#451d13';c.fillRect(a-14,b,28,5);c.fillStyle='#ffda54';c.fillRect(a-13,b+1,26*f.hp/f.max,3)
 }
 for(const p of r.people){
  const a=X(p.x),b=Y(p.z)
  disc(a,b,17,null,'#feffbe',1.5);disc(a,b,18,null,'#36fff4',4,p.progress)
  label(a,b-27,p.blocked?'진화 우선':'SOS',p.blocked?'#ffac77':'#fff794')
 }
 const q=r.side
 if(q?.state==='active'){
  const a=X(q.x),b=Y(q.z),crate=q.type==='crate'
  disc(a,b,21+3*Math.sin(t*5),null,'#ffe253',2.4)
  if(crate){
   c.fillStyle='#0b3045';c.fillRect(a-15,b-14,30,26)
   c.fillStyle='#fa771c';c.fillRect(a-13,b-12,26,19)
   c.fillStyle='#ffd66a';c.fillRect(a-13,b-12,26,4)
   c.fillStyle='#fff';c.fillRect(a-6,b-4,12,4);c.fillRect(a-2,b-8,4,12)
  }
  label(a,b-(crate?29:49)+2*Math.sin(t*5),crate?'◆ 보급':q.type==='cabin'?'◆ 산장':'◆ 긴급','#ffdf54',13)
 }
 if(r.landing)disc(290,Y(8),34,null,'#55ffdb',5,r.landing)
 if(r.ready||r.water<27&&r.fires.length){
  const a=r.ready?290:180,b=Y(8)
  disc(a,b,(r.ready?36:48)+5*Math.sin(t*5),null,'#fcff89',3)
  label(a,b-50,r.ready?'착륙':'급수','#fff39b',16)
 }
 if(!started){label(96,453,'↑ 밀어서 비행', '#fff',14);disc(96,481,11+Math.sin(t*4)*3,'#ffffff77','#fff')}
 if((r.freeBurst||r.n>=4)&&!r.cool&&r.water>=36&&r.fires.length)disc(x,y,80,null,'#ffe98099',1)
 fx=fx.filter(e=>t-e.t<.8)
 for(const e of fx){
  const a=(t-e.t)/.8;c.globalAlpha=1-a
  if(e.kind==='burst'){
   disc(X(e.x),Y(e.z),82*Math.sqrt(a),'#75ecff80','#eaffff',4)
   for(let k=0;k<30;k++)disc(X(e.x)+Math.sin(k*7)*82*a,Y(e.z)+Math.cos(k*7)*74*a-18*Math.sin(a*3.14),3,'#f2ffff')
  }
  disc(X(e.x),Y(e.z),10+27*a,null,e.kind==='spread'?'#ff5b15':'#fffed7',3)
  if(e.kind==='out'||e.kind==='rescue')label(X(e.x),Y(e.z)-20-a*35,e.kind==='out'?'진화!':'구조!','#fff48c',17)
 }
 c.globalAlpha=1
 if(drag){disc(drag.x,drag.y,49,'#092f4c44','#ffffff88');disc(drag.x+drag.dx*49,drag.y+drag.dz*49,17,'#fff9','#fff')}
}
function frame(now){
 const dt=Math.min(.075,(now-last)/1000);last=now;t+=dt
 if(mode!=='modal'){
  if(mode==='hud')tick(dt)
  if(draw3)draw3(r,r.n,t,dt,homeBg)
  overlay()
 }
 requestAnimationFrame(frame)
}
async function boot(){
 home()
 try{
 const T=await Promise.race([import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'),new Promise((_,reject)=>setTimeout(reject,6000))])
 draw3=makeFlight(T,$('world'));draw3(r,1,0,.01,true)
 }catch(e){console.warn(e);draw3=null}
 $('load').hidden=true;requestAnimationFrame(frame)
}
boot()
})()
