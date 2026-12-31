(()=>{
const $=id=>document.getElementById(id),ink=$('ink'),c=ink.getContext('2d'),pad=n=>String(n).padStart(2,'0')
const save=GameMeta.createSave({key:'koha-ringrush',version:1,defaults:{next:1,gold:0,stars:[],best:[],mod:0,power:0,grip:0,sound:true}})
save.load()
const d=save.data,mods=['펄스','제트','타이탄'],gates=[0,2,5],colors=['#4eeaff','#5effb6','#ffcd43']
let r,mode,t=0,last=0,drag=null,buffer=null,active=false,fx=[],wait=0,shake=0,freeze=0,audio,draw,menu=true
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
 mode=k;drag=buffer=null
 for(const id of ['hud','home','modal','load'])$(id).hidden=id!==k
}
function home(){
 menu=true;r=newRing(d.next,d);fx=[];shake=freeze=0;screen('home')
 $('money').textContent='⬡ '+d.gold+'　 ★ '+d.stars.reduce((a,b)=>a+(b||0),0)+'/54'
 $('sound').textContent=d.sound?'소리 켬':'소리 끔'
 $('stage').innerHTML='<small>LEAGUE　'+pad(d.next)+' / 18　·　'+mods[d.mod]+'</small>'+r.name
}
function box(tag,title,body){
 screen('modal');$('panel').innerHTML='<small>'+tag+'</small><h2>'+title+'</h2>'+body
 if($('back'))$('back').onclick=home
}
function chart(){
 let cells=''
 for(let n=1;n<=18;n++){
  const k=d.stars[n-1],l=ringLevel(n)
  cells+='<button data-n="'+n+'" '+(n>d.next?'disabled':'')+'>'+pad(n)+'<small>'+(k?'★'.repeat(k):n>d.next?'잠김':l.name)+'</small></button>'
 }
 box('RING RUSH　 /　 18','리그 선택','<div class="grid">'+cells+'</div><button id="back">로비로</button>')
 document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n))
}
function shop(){
 const lines=['power','grip'].map((k,i)=>{
  const v=d[k],cost=[50,105,170][v]
  return '<div class="bar"><div>'+(i?'접지력':'충격력')+'　Lv.'+(v+1)+'<small>'+(i?'받는 충격 −':'밀어내는 힘 +')+v*7+'%</small></div><button data-k="'+k+'" '+(!cost||d.gold<cost?'disabled':'')+'>'+(cost?'강화 '+cost:'최대')+'</button></div>'
 }).join('')
 box('보유 토큰　⬡ '+d.gold,'팽이 정비',lines+'<p>프레임 하나를 장착하세요</p>'+mods.map((v,i)=>'<div class="bar"><div>'+v+'<small>'+['표준형 · 재충전 1.04초','기동형 · 재충전 0.78초','충격 +18% · 재충전 1.18초'][i]+'</small></div><button data-m="'+i+'" '+(d.next<=gates[i]?'disabled':'')+'>'+(d.next<=gates[i]?gates[i]+'승 후':d.mod===i?'장착 중':'장착')+'</button></div>').join('')+'<div class="row"><button id="back">로비로</button><button id="go">경기 시작</button></div>')
 $('go').onclick=()=>start(d.next)
 document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{let k=b.dataset.k,v=[50,105,170][d[k]];if(v&&d.gold>=v){d[k]++;d.gold-=v;save.save();shop()}})
 document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{d.mod=+b.dataset.m;save.save();shop()})
}
function start(n){
 menu=false;r=newRing(n,d);fx=[];wait=shake=freeze=0;active=false;screen('hud')
 $('name').textContent=pad(n)+'　'+r.name;$('mod').textContent=mods[d.mod]+'　돌진';hud()
}
function pause(){
 if(mode!=='hud'||r.phase!=='run')return
 box('TIME OUT','일시 정지','<p>원하는 방향으로 밀었다 놓으면 돌진합니다.<br>상대를 링 밖으로 밀어내세요.<br>붉은 점선은 상대의 돌진 방향입니다.</p><button class="primary" id="resume">계속하기</button><div class="row"><button id="retry">다시 도전</button><button id="back">로비로</button></div>')
 $('resume').onclick=()=>screen('hud');$('retry').onclick=()=>start(r.n)
}
function result(){
 const n=r.n,win=r.phase==='win',fresh=!d.stars[n-1],gold=win?(fresh?35:15)+r.stars*5:5
 d.gold+=gold
 if(win){d.next=Math.max(d.next,Math.min(n+1,18));d.stars[n-1]=Math.max(d.stars[n-1]||0,r.stars);d.best[n-1]=Math.min(d.best[n-1]||Infinity,r.time)}
 save.save()
 let tip=win?fresh&&[2,5].includes(n)?mods[n===2?1:2]+' 해금! 정비소에서 장착하세요':n===18?'최종 리그 제패!':'다음 경기　'+ringLevel(n+1).name:r.hero.alive?'시간이 끝났습니다. 상대를 가장자리로 몰아보세요.':'링 밖으로 밀려났습니다. 가장자리에서는 중앙을 향해 돌진하세요.'
 box(pad(n)+'　'+r.name,win?'승리!':r.hero.alive?'시간 종료':'링 아웃',(win?'<div class="stars">'+'★'.repeat(r.stars)+'☆'.repeat(3-r.stars)+'</div>':'')+'<p>격퇴 '+r.kills+'　·　'+r.time.toFixed(1)+'초　·　⬡ +'+gold+(win?'<br>개인 최고 '+d.best[n-1].toFixed(1)+'초':'')+'</p><p>'+tip+'</p><button class="primary" id="next">'+(win?n===18?'리그 선택':'다음 경기':'다시 도전')+'</button><div class="row"><button id="back">로비로</button><button id="dock">팽이 정비</button></div>')
 $('next').onclick=()=>win&&n===18?chart():start(win?n+1:n);$('dock').onclick=shop
}
$('sound').onclick=()=>{d.sound=!d.sound;save.save();home()}
$('start').onclick=()=>{noise(370,.14);start(d.next)}
$('pause').onclick=pause;$('map').onclick=chart;$('shop').onclick=shop
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
const point=e=>{const b=ink.getBoundingClientRect();return [(e.clientX-b.left)*360/b.width,(e.clientY-b.top)*660/b.height]}
ink.onpointerdown=e=>{
 if(mode!=='hud'||!e.isPrimary||r.phase!=='run')return
 const [x,y]=point(e);drag={x,y,u:0,v:0,id:e.pointerId};ink.setPointerCapture(e.pointerId)
}
ink.onpointermove=e=>{if(e.pointerId===drag?.id){const [x,y]=point(e);drag.u=x-drag.x;drag.v=y-drag.y}}
function launch(u,v){
 if(mode!=='hud'||r.phase!=='run'||Math.hypot(u,v)<7)return
 const m=Math.hypot(u,v/.874),a=u/m,b=v/.874/m
 if(r.dash(a,b)){active=true;buffer=null}
 else if(r.cool>0)buffer=[a,b]
}
ink.onpointerup=e=>{if(e.pointerId===drag?.id){ink.onpointermove(e);launch(drag.u,drag.v);drag=null}}
ink.onpointercancel=ink.onlostpointercapture=()=>drag=null
window.onkeydown=e=>{if(e.key==='Escape')pause();const a={ArrowUp:[0,-10],ArrowDown:[0,10],ArrowLeft:[-10,0],ArrowRight:[10,0]}[e.key];if(a&&!e.repeat)launch(...a)}
function txt(id,v){if($(id).textContent!==v)$(id).textContent=v}
function hud(){
 const sec=Math.max(0,Math.ceil(r.limit-r.time))
 txt('clock',pad(Math.floor(sec/60))+':'+pad(sec%60));$('clock').style.color=sec<10?'#ff806a':'white'
 txt('status','격퇴 '+r.kills+' / '+r.total+(r.waves>1?'　웨이브 '+r.wave+'/'+r.waves:''))
 txt('hint',!active?'밀었다 놓아 상대를 링 밖으로!':r.delay>0?'다음 상대가 진입합니다':r.phase!=='run'?r.phase==='win'?'승리!':'경기 종료':buffer?'충전 후 자동 돌진 · 다시 밀어 방향 수정':ringLevel(r.n).hint)
 txt('ready',r.cool>0?r.cool.toFixed(1)+'초':'준비 완료')
 $('charge').style.width=100*(1-r.cool/r.maxCool)+'%'
}
function render3(T){
 const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(360,660,false)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,16.5,-16.5,.1,100),title=new T.PerspectiveCamera(42,360/660,.1,100)
 cam.position.set(0,32,18);cam.lookAt(0,0,0);title.position.set(0,5,8);title.lookAt(0,1.5,0)
 const arena=makeArena(T,scene),pool=new Map(),shadow=new T.CircleGeometry(1,30).rotateX(-Math.PI/2),mat=new T.MeshBasicMaterial({transparent:true,opacity:.54,color:0x000617,depthWrite:false})
 return ()=>{
  arena(r.n,r.radius,t,menu)
  for(const a of pool.values())a.visible=false
  const counts={}
  for(const b of menu?[r.hero]:r.bodies){
   const out=!b.alive&&fx.find(e=>e.kind==='out'&&e.id===b.id)
   if(!b.alive&&!out)continue
   const key=b.kind+(b.id===0?d.mod:'')+'_'+(counts[b.kind]=(counts[b.kind]||0)+1)
   if(!pool.has(key)){
    const g=new T.Group();g.add(makeTop(T,b.kind,d.mod),new T.Mesh(shadow,mat));scene.add(g);pool.set(key,g)
   }
   const g=pool.get(key),[top,sh]=g.children,a=out?t-out.t:0
   g.visible=true;g.scale.setScalar(menu?1.36:b.r)
   g.position.set(menu?0:b.x+(out?out.vx*a*.7:0),out?3*a-24*a*a:0,menu?0:b.z+(out?out.vz*a*.7:0))
   top.position.y=menu?.31+.09*Math.sin(2*t):.045
   top.rotation.set(menu?.22:a*9-.012*b.vz,menu?t*.8:b.angle+a*22+(!active?t*2:0),menu?-.2:.012*b.vx,'ZXY')
   sh.visible=!out;sh.position.y=.028;sh.scale.setScalar(.93)
  }
  renderer.render(scene,menu?title:cam)
 }
}
const X=x=>180+x*20,Y=z=>330+z*17.43
function ring(x,y,s,color,width=2,fill=false){
 c.beginPath();c.ellipse(x,y,s,s*.872,0,0,7);c.lineWidth=width
 if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
}
function label(x,y,str,col,size=14){
 c.font='1000 '+size+'px system-ui';c.textAlign='center';c.fillStyle=col;c.lineWidth=4;c.strokeStyle='#070921';c.strokeText(str,x,y);c.fillText(str,x,y)
}
function arrow(x,y,u,v,len,col,dash){
 const a=Math.atan2(v,u)
 c.save();c.translate(x,y);c.rotate(a);c.strokeStyle=col;c.fillStyle=col;c.lineWidth=dash?2:4
 if(dash)c.setLineDash([6,4])
 c.beginPath();c.moveTo(20,0);c.lineTo(len-9,0);c.stroke()
 c.beginPath();c.moveTo(len,0);c.lineTo(len-15,-7);c.lineTo(len-15,7);c.fill();c.restore()
}
function flat(){
 c.fillStyle='#0a1335';c.fillRect(0,0,360,660)
 for(let i=0;i<120;i++)ring(i*83%360,i*53%660,1,'#7789df',1)
 for(let i=0;i<5;i++)ring(180,330,r.radius*20-i*29,i?'#275488':'#ff5959',i?1:5)
 for(const b of menu?[r.hero]:r.bodies)if(b.alive){
  c.save();c.translate(menu?180:X(b.x),menu?330:Y(b.z));c.scale(menu?5:b.r,menu?5:b.r)
  const col=b.id?'#ff554b':colors[d.mod]
  ring(0,0,20,'#1a2851',1,true);ring(0,0,18,col,3);c.rotate(menu?t:b.angle)
  for(let i=0;i<6;i++){c.rotate(Math.PI/3);c.fillStyle=i%2?col:'white';c.fillRect(6,-3,12,6)}
  ring(0,0,6,col,1,true);c.restore()
 }
}
function overlay(){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,660)
 if(!draw)flat()
 if(menu)return
 const h=r.hero,x=X(h.x),y=Y(h.z),col=colors[d.mod]
 for(const b of r.bodies)if(b.alive){
  const a=X(b.x),z=Y(b.z)
  if(b.wind>0)arrow(a,z,b.dx,b.dz*.872,95,'#ff6550',true)
  if(b.kind==='boss')label(a,z-34,'BOSS','#ffca4e',11)
  if(b.dashTime>0||Math.hypot(b.vx,b.vz)>6){
   c.save();c.globalCompositeOperation='lighter'
   for(let j=1;j<9;j++){c.globalAlpha=.24-j*.025;ring(a-b.vx*j*.46,z-b.vz*j*.4,16-j,b.id?'#f84c28':col,1,true)}
   c.restore()
  }
 }
 if(h.alive)ring(x,y,22,col,2)
 if(!active&&!drag){label(x,y+40,'내 팽이',col,13);if(r.n===1)arrow(x,y,0,-1,74+10*Math.sin(t*5),'white',false)}
 if(drag||buffer){
  const [u,v]=drag?[drag.u,drag.v]:[buffer[0],buffer[1]*.874]
  if(Math.hypot(u,v)>0.01)arrow(x,y,u,v,100,r.cool?'#ffc34e':col,false)
  if(drag){ring(drag.x,drag.y,19,'#fff9');ring(drag.x+u,drag.y+v,11,'#fff9',1,true)}
 }
 for(const e of fx){
  const j=(t-e.t)/.65,a=X(e.x),b=Y(e.z),out=e.kind==='out'
  c.globalAlpha=Math.max(0,1-j)
  ring(a,b,8+Math.sqrt(j)*44,out?'#ff875c':'#fff',3)
  for(let i=0;i<19;i++){
   const m=6+j*(26+i%5*13)
   c.fillStyle=i%3?'#ffcb55':'white';c.fillRect(a+m*Math.sin(i*7),b+m*Math.cos(i*7)+24*j*j,3,4)
  }
  if(out)label(Math.min(306,Math.max(54,a)),b-22*j,e.id?'K.O.!':'OUT',e.id?'#ffeb67':'#ff6949',25)
 }
 c.globalAlpha=1
}
function frame(now){
 let dt=Math.min(.065,(now-last)/1000);last=now;t+=dt
 if(mode!=='modal'){
  if(!menu){
   fx=fx.filter(e=>t-e.t<.65)
   if(buffer&&r.cool<=0&&r.delay<=0&&r.phase==='run'){r.dash(...buffer);buffer=null}
   if(freeze>0)freeze-=dt
   else if(active)r.step(dt)
   for(const e of r.events.splice(0)){
    if(e.kind==='dash')noise(540,.12)
    if(e.kind==='out'||e.kind==='hit'){
     fx.push({...e,t});shake=5;freeze=.045;noise(e.kind==='out'?490:230,.24,.24);navigator.vibrate?.(22)
    }
   }
   shake=Math.max(0,shake-dt*32)
   const move='translate('+shake*Math.cos(t*130)+'px,'+shake*Math.sin(t*132)+'px)'
   ink.style.transform=$('world').style.transform=move
   hud()
  }
  if(draw)draw()
  overlay()
  if(!menu&&r.phase!=='run'&&(wait+=dt)>.85)result()
 }
 requestAnimationFrame(frame)
}
async function boot(){
 r=newRing(d.next,d)
 try{
  const T=await Promise.race([import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'),new Promise((_,reject)=>setTimeout(reject,5500))])
  draw=render3(T);draw()
 }catch(err){console.warn(err);draw=null}
 home();requestAnimationFrame(frame)
}
boot()
})()
