(()=>{
const $=s=>document.getElementById(s),canvas=$('field'),c=canvas.getContext('2d'),bg=document.createElement('canvas'),fx=makeFX(),types=['iron','drill','blast'];
const save=GameMeta.createSave({key:'rush-port-2',version:1,defaults:{level:0,stars:[],audio:true}});save.load();const data=save.data;
const num=n=>String(n).padStart(2,'0'),total=()=>data.stars.reduce((a,b)=>a+(b||0),0);
let w,level,i=0,ammo,left,type,mode='title',aim,zoom=1,rot=false,ac,noise,freeze=0,slow=0,kick=0,trail=[],pop=[],wait=0,broken=0,first=false,awarded=0,selectedFrom='',lastAngle=16,lastPower=0,lastEnd=null,hitDelay=0;
function fit(){
 rot=innerHeight>innerWidth;zoom=Math.min(Math.max(innerWidth,innerHeight)/960,Math.min(innerWidth,innerHeight)/480);
 $('app').style.transform='translate(-50%,-50%) rotate('+(rot?90:0)+'deg) scale('+zoom+')';
 const d=Math.min(2,Math.max(1,devicePixelRatio*zoom));
 canvas.width=bg.width=Math.round(960*d);canvas.height=bg.height=Math.round(480*d);
 for(const a of [c,bg.getContext('2d')])a.setTransform(canvas.width/960,0,0,canvas.height/480,0,0);
 backdrop();aim=null;paint(0)
}
function backdrop(){drawScene(bg.getContext('2d'),i)}
function wake(){try{if(!ac){ac=new AudioContext();noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const a=noise.getChannelData(0);for(let n=0;n<a.length;n++)a[n]=Math.random()*2-1}if(ac.state==='suspended')ac.resume()}catch{}}
function play(f,end,dur,v,delay=0,hiss=false){
 if(!data.audio||!ac)return;
 const t=ac.currentTime+delay,g=ac.createGain(),s=hiss?ac.createBufferSource():ac.createOscillator();
 let p=s;if(hiss){s.buffer=noise;p=ac.createBiquadFilter();p.type='lowpass';s.connect(p)}
 p.frequency.setValueAtTime(f,t);p.frequency.exponentialRampToValueAtTime(end,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 p.connect(g);g.connect(ac.destination);s.start(t);s.stop(t+dur+.02)
}
function thud(loud,k){
 play(loud?128:170,35,loud?.66:.3,.36);play(loud?7200:3700,90,loud?.78:.36,.46,0,true);
 if(k==='glass')for(let n=0;n<6;n++)play(1900+n*345,1040+n*276,.2,.05,n*.018);
 else for(let n=0;n<4;n++)play(1300+250*n,180,.11,.14,.05*n+.06,true)
}
function screen(m){mode=m;for(let id of ['home','hud','modal','select'])$(id).hidden=id!==m;aim=null}
function prompt(msg){$('prompt').textContent=msg;$('prompt').hidden=!msg}
function setup(n){
 i=n;level=LEVELS[n];w=createWorld(level);left=level.shots;ammo={iron:99,drill:1,blast:1};type='iron';freeze=slow=kick=wait=broken=hitDelay=lastPower=0;first=false;lastAngle=16;lastEnd=null;trail=[];pop=[];fx.clear();backdrop()
}
function home(){setup(7);screen('home');$('start').innerHTML=(data.stars.some(Boolean)?'현장 '+num(data.level+1)+' 계속':'철거 시작')+' <span>➜</span>';paint(0)}
function start(n){
 wake();setup(n);screen('hud');$('stage').innerHTML='<b>'+num(n+1)+'</b>'+level.name;
 $('mark').style.left=level.goal+'%';prompt(level.hint.replaceAll("코어","발전기"));hud();paint(0)
}
function hud(){
 $('core').textContent='◆ 발전기 '+w.targets;
 $('bar').style.width=w.damage+'%';$('score').textContent=Math.floor(w.damage)+' / '+level.goal+'%';
 $('shots').textContent='잔탄 '+left;$('sound').textContent=data.audio?'♫':'×';
 for(let t of types){$(t).classList.toggle('on',type===t);$(t).disabled=!ammo[t]||!!aim||w.active||!!wait;if(t!=='iron')$(t).querySelector('em').textContent=ammo[t]}
 $('tip').textContent=w.active||wait?'파괴율 '+Math.floor(w.damage)+'%  ·  '+broken+'개 파쇄':aim?'손을 떼면 발사  ·  시작점으로 돌아가면 취소':type==='iron'?'화면을 왼쪽 아래로 당겼다 놓으세요':type==='drill'?'겹친 벽을 뚫고 안쪽까지 관통':'첫 충돌 지점에서 주변을 폭파';
 $('power').textContent=aim||lastPower?Math.round(aim?.a??lastAngle)+'°\n'+Math.round((aim?.p??lastPower)*100)+'%':'★ '+total()
}
function done(){
 const win=!w.targets&&w.damage>=level.goal;
 if(!win&&left){if(!ammo[type])type='iron';prompt(!broken?'점선 끝을 표적에 맞춰 보세요':w.targets?'남은 발전기 '+w.targets+'개를 파괴하세요':'발전기 제거 완료 · 남은 벽체를 부수세요');hud();return}
 const stars=win?Math.min(3,1+left):0;
 let extra='';
 if(win){
  const prev=total();data.stars[i]=Math.max(stars,data.stars[i]||0);data.level=Math.min(LEVELS.length-1,Math.max(data.level,i+1));save.save();
  if(prev<3&&total()>=3)extra='\n조준기 강화 · 다음 발부터 충돌 범위 표시';
  [330,415,494,660].forEach((v,n)=>play(v,v*1.02,.36,.1,.07*n))
 }else play(210,60,.55,.13)
 $('tag').textContent='SITE '+num(i+1)+'   /   RED PORT';
 $('headline').textContent=win?(i===LEVELS.length-1?'붉은 부두 철거 완료':'철거 완료'):'잔탄 소진';
 $('stars').textContent=win?'★'.repeat(stars)+'☆'.repeat(3-stars):'';
 $('detail').textContent='파괴율 '+Math.floor(w.damage)+'% / 목표 '+level.goal+'%  ·  발전기 '+w.targets+'개 남음'+(win?extra:'\n'+level.hint.replaceAll('코어','발전기'));
 $('next').textContent=win&&i!==LEVELS.length-1?'다음 현장  ›':'현장 선택';$('next').onclick=win&&i<LEVELS.length-1?()=>start(i+1):menu;screen('modal')
}
function menu(){
 if(w.active||wait||aim)return;selectedFrom=mode;screen('select');$('grid').replaceChildren();
 LEVELS.forEach((l,n)=>{const b=document.createElement('button');b.disabled=n>data.level;b.innerHTML=num(n+1)+'<span>'+(b.disabled?'잠김':'★'.repeat(data.stars[n]||0)+'☆'.repeat(3-(data.stars[n]||0)))+'</span>';b.onclick=()=>start(n);$('grid').append(b)})
}
$('choose').onclick=$('menu').onclick=menu;$('back').onclick=()=>{screen(selectedFrom);hud()};$('title').onclick=home;
$('start').onclick=()=>start(data.level);$('retry').onclick=$('again').onclick=()=>start(i);
$('sound').onclick=()=>{wake();data.audio=!data.audio;save.save();hud();play(500,690,.1,.1)};
for(let t of types)$(t).onclick=()=>{if(!w.active&&!aim&&ammo[t]){type=t;wake();play(330,730,.08,.11);hud()}};
function pos(e){let x=e.clientX-innerWidth/2,y=e.clientY-innerHeight/2;return {x:480+(rot?y:x)/zoom,y:240+(rot?-x:y)/zoom}}
function track(e){
 const p=pos(e),dx=aim.x-p.x,dy=p.y-aim.y;
 aim.a=Math.min(85,Math.max(0,Math.atan2(dy,Math.max(dx,.1))*180/Math.PI));aim.p=Math.min(1,Math.hypot(dx,dy)/135);aim.ok=dx>1&&aim.p>.1;aim.p=Math.max(.28,aim.p);aim.to=p;
 hud()
}
canvas.onpointerdown=e=>{if(mode!=='hud'||w.active||wait||aim||e.button!==0||!e.isPrimary)return;wake();aim={...pos(e),id:e.pointerId};canvas.setPointerCapture(e.pointerId);prompt('');track(e)};
canvas.onpointermove=e=>{if(aim?.id===e.pointerId)track(e)};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(aim?.id===e.pointerId){aim=null;hud()}};
canvas.onpointerup=e=>{
 if(aim?.id!==e.pointerId)return;track(e);let q=aim;aim=null;
 if(!q.ok){prompt(level.hint);hud();return}
 if(!w.fire(type,q.a,q.p))return;
 lastAngle=q.a;lastPower=q.p;left--;ammo[type]--;broken=0;first=true;trail=[];lastEnd=null;kick=3;hud();play(170,34,.4,.4);play(3700,240,.28,.33,0,true)
};
function impact(dt){
 if(freeze>0){freeze-=dt;return}
 let d=slow>0?dt*.48:dt;slow-=dt;hitDelay-=dt;
 fx.step(d);kick*=Math.exp(-12*dt);
 for(let p of pop){p.y-=22*d;p.t-=d}pop=pop.filter(p=>p.t>0);
 if(wait){wait-=dt;if(wait<=0){wait=0;done()}return}
 if(!w.active)return;
 w.step(d);if(w.ball){trail.push([w.ball.x,w.ball.y]);if(trail.length>11)trail.shift()}else trail=[];
 const events=w.events.splice(0);let startCount=broken;
 for(let e of events){
  fx.emit(e);if(e.kind==='break')broken++;
  if(e.kind==='hit'&&first){first=false;lastEnd=e;freeze=.054;slow=.24;kick=5;thud(false,e.k);navigator.vibrate?.(18)}
  if(e.kind==='boom'){kick=9;slow=.3;thud(true,e.k);navigator.vibrate?.([20,20,25])}
  if((e.kind==='break'||e.kind==='fall')&&hitDelay<=0){play(1800,120,.27,.15,0,true);play(98,45,.18,.16);hitDelay=.09;kick=Math.max(kick,2.4)}
 }
 if(broken!==startCount&&broken>=3){pop=[{x:Math.max(200,Math.min(837,events[0].x)),y:Math.max(115,events[0].y-80),t:.84,msg:broken+' 연쇄'}]}
 if(events.length)hud();
 if(!w.active){wait=(!w.targets&&w.damage>=level.goal||!left)?.82:.18;hud()}
}
function arc(){
 const a=aim.a*Math.PI/180,v=aim.p*850,r=type==='iron'?14:type==='drill'?10:13;
 c.save();c.fillStyle='#fff6cc';c.strokeStyle='#ffce5e';c.lineWidth=2;
 for(let n=1;n<=370;n++){
  let t=n/120,x=124+Math.cos(a)*v*t,y=332-Math.sin(a)*v*t+290*t*t;
  if(x>=959)break;
  let hit=y+r>=412||w.blocks.some(b=>!b.dead&&Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(y-b.y)-b.h/2))<=r);
  if(hit){c.beginPath();c.arc(x,y,9,0,7);c.stroke();if(total()>=3){c.setLineDash([5,5]);c.beginPath();c.arc(x,y,type==='blast'?112:r,0,7);c.fillStyle='#ffd77922';c.fill();c.stroke()}break}
  if(n%3===1){c.beginPath();c.arc(x,y,2.6,0,7);c.fill()}
 }
 c.lineWidth=3;c.setLineDash([]);c.beginPath();c.moveTo(aim.x,aim.y);c.lineTo(aim.to.x,aim.to.y);c.stroke();c.beginPath();c.arc(aim.x,aim.y,7,0,7);c.fill();c.restore()
}
function paint(dt){
 c.save();if(lastEnd&&mode==='hud'&&(slow>0||freeze>0)){
   const scale=1+.065*Math.min(1,slow/.24),x=Math.min(855,Math.max(340,lastEnd.x));
   c.translate(x,335);c.scale(scale,scale);c.translate(-x,-335)
 }
 if(kick>.2)c.translate(kick*Math.sin(performance.now()*.093),kick*Math.cos(performance.now()*.16));
 c.drawImage(bg,0,0,960,480);
 for(let b of w.blocks)if(!b.dead)drawBlock(c,b);
 drawLauncher(c,aim?.a??lastAngle,type,aim?.p||0);
 if(aim?.ok)arc();
 if(mode==='hud'&&i===0&&!aim&&left===level.shots&&!w.active){
  const t=(performance.now()%1900)/1900, progress=Math.min(1,t*1.6);
  c.save();c.globalAlpha=Math.min(1,t*7,(1-t)*6);c.translate(307,250);
  c.lineCap="round";c.strokeStyle="#1c2238ec";c.lineWidth=7;
  for(let k=0;k<2;k++){c.beginPath();c.moveTo(0,0);c.lineTo(-103,24);c.lineTo(-90,10);c.moveTo(-103,24);c.lineTo(-84,31);c.stroke();c.lineWidth=3;c.strokeStyle="#ffe5a2"}
  c.beginPath();c.arc(-103*progress,24*progress,14,0,7);c.fillStyle="#ffffffb0";c.fill();c.strokeStyle="#142030";c.stroke();c.restore()
 }
 if(w.ball&&w.ball.y<75){
  const x=Math.min(930,w.ball.x);
  c.save();c.translate(x,69);c.fillStyle="#141925";c.beginPath();c.roundRect(-23,9,46,36,8);c.fill();
  c.fillStyle="#ffc449";c.beginPath();c.moveTo(0,-4);c.lineTo(-12,8);c.lineTo(12,8);c.fill();
  drawBall(c,0,27,12,w.ball.type,performance.now()*.013);c.restore()
 }
 if(w.ball){let b=w.ball;c.fillStyle='#ffce7790';for(let n=0;n<trail.length;n++){c.globalAlpha=n/trail.length*.6;c.beginPath();c.arc(...trail[n],b.r*n/trail.length,0,7);c.fill()}c.globalAlpha=1;drawBall(c,b.x,b.y,b.r,b.type,performance.now()*.014)}
 fx.draw(c);c.textAlign='center';c.font='1000 26px system-ui';c.lineWidth=5;c.strokeStyle='#131421';c.fillStyle='#ffcd57';
 for(let p of pop){c.globalAlpha=Math.min(1,p.t*4);c.strokeText(p.msg,p.x,p.y);c.fillText(p.msg,p.x,p.y)}
 c.restore()
}
let last=0;
function tick(t){const dt=Math.min(.05,(t-last)/1000);last=t;if(mode==='hud'){impact(dt);paint(dt)}requestAnimationFrame(tick)}
setup(0);fit();home();$('load').hidden=true;addEventListener('resize',fit);requestAnimationFrame(tick)
})();
