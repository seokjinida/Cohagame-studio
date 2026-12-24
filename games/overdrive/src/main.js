const el=id=>document.getElementById(id);
function fail(){const overlay=el('loading');document.body.append(overlay);overlay.style.cssText='position:fixed;padding:24px;line-height:1.7;background:#0b1020';overlay.hidden=false;el('loading').innerHTML='<div>3D 화면을 열 수 없어요.<br>인터넷 연결과 브라우저의 WebGL 설정을 확인하세요.<br><br><button onclick="location.reload()">다시 시도</button><br><a style="color:#58edff" href="../qa/evidence.html">주행 화면 보기</a></div>'}
const timer=setTimeout(fail,18000)
try{
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
 init(T);clearTimeout(timer);
}catch(err){console.error(err);clearTimeout(timer);fail()}
function init(T){
const game=el('game'),road=el('road'),ctx=el('flash').getContext('2d');
const renderer=new T.WebGLRenderer({canvas:road,antialias:true,alpha:false,powerPreference:'high-performance'});
const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,.5,.1,260);
let hero=makeVehicle(T,'player'),fx=makeCrashFX(T,scene);
scene.add(hero);
const save=GameMeta.createSave({key:'koha-overdrive-v1',version:1,defaults:{stars:[],stage:1,sound:true,vehicle:0,finish:0,record:0,meters:0,clears:[],personal:[],career:0,coins:90,levels:[1,1,1,1],loadouts:Array.from({length:4},()=>[false,false,false,false])}});save.load();const d=save.data;
const sum=()=>d.stars.reduce((n,s)=>n+(s||0),0),lv=()=>[2,5,9,14].filter(n=>sum()>=n).length;
const names=['선셋 브리지','오렌지 램프','서부 순환로','노을 분기점','코발트 만','해상 직선로','바람의 다리','클라우드 시티','네온 진입로','심야 특송','자정의 관문','라스트 스퍼트'];
const pad=n=>('0'+n).slice(-2),cap=(n,l,h)=>Math.max(l,Math.min(h,n));
let mode='home',stage=d.stage,r,route,skin=-1,clock=0,shake=0,hit=0,boostHit=0,red=0,freeze=0,slow=0,time=0,steer=-1.5,drag=null,H=800,scale=1,tilt=0,flashTime=0,feedback='',ac,wind,engine,gain,pressed={},seed=1,prevBoost=false,film=0;
const live=new Map(),pool=new Map(),items={},flames=[];
for(let side of [-1,1]){
 const plume=new T.Mesh(new T.ConeGeometry(.148,1,10),new T.MeshBasicMaterial({color:0x42faff,transparent:true,opacity:.86,blending:T.AdditiveBlending,depthWrite:false}));
 plume.rotation.x=Math.PI/2;plume.position.set(.61*side,.45,2.45);hero.add(plume);flames.push(plume)
}

const action=makeAction(T,scene);
const gear=(v=d.vehicle)=>d.levels.map((n,i)=>d.loadouts[v][i]?n:0);
let paid=0,saveAt=0,calloutTime=0;
function bank(force=false){
 if(!r||(!force&&r.time<saveAt))return;
 saveAt=r.time+1;
 if(r.coins>paid){d.coins+=r.coins-paid;paid=r.coins;save.save()}
}
function pop(str,t=.72){
 calloutTime=t;el('popup').textContent=str;el('popup').hidden=false;
 el('popup').animate([{transform:'scale(1.24)',opacity:.35},{transform:'scale(1)',opacity:1}],{duration:170})
}
const openTuning=makeTuning(game,d,save,home,()=>action.equip(hero,gear()));
function tune(){home();screen('tune');openTuning()}
el('shop').onclick=el('pit').onclick=el('garageTune').onclick=tune;
const models=[hero],cars=[
 ['아펙스 GT','균형 잡힌 기본형',0],
 ['랠리 RS','콤보 유지 시간 +0.55초',2],
 ['볼트 EV','전지 충전량 +20%p',4],
 ['타이탄 V8','시작 · 최대 내구도 +1',5]
];
const finishes=[['기본',0],['체리 레드',7],['울트라 바이올렛',10],['챔피언 골드',12]];
let preview=0,finish=d.finish;
el('paint').onclick=()=>{finish=(finish+1)%finishes.length;selectCar(preview)};
function selectCar(i){
 preview=(i+cars.length)%cars.length;
 const key=preview+4*finish;
 if(!models[key])models[key]=makeVehicle(T,'player',preview,finish);
 el('paint').textContent='도색  ·  '+finishes[finish][0]+'   ›';
 scene.remove(hero);hero=models[key];scene.add(hero);hero.visible=true;
 for(const f of flames)hero.add(f);
 action.equip(hero,gear(preview));el('garageTune').hidden=preview!==d.vehicle;
 const [name,perk,n]=cars[preview],open=!n||d.clears[n];
 el('carIndex').textContent='GARAGE  /  0'+(preview+1)+' / 04';
 el('model').textContent=name;el('perk').textContent=perk;
 el('unlock').textContent=open?'누적 파괴 '+d.career+'대  ·  무한 최고 '+d.record.toLocaleString()+'점':'신규 '+pad(n)+' 구간 통과 시 획득 · '+mission(n).label;
 const needed=finishes[finish][1],locked=needed&&!d.clears[needed];
 if(locked)el('unlock').textContent=pad(needed)+' 구간에서 도색 해금';
 el('equip').disabled=!!(!open||locked);el('equip').textContent=(!open||locked)?'잠김':preview===d.vehicle&&finish===d.finish?'선택 완료':'이 차량으로 변경'
}
el('garageBtn').onclick=()=>{screen('garage');selectCar(d.vehicle)};
el('prevCar').onclick=()=>selectCar(preview-1);
el('nextCar').onclick=()=>selectCar(preview+1);
el('equip').onclick=()=>{d.vehicle=preview;d.finish=finish;save.save();home()};
el('garageBack').onclick=home;
el('infinite').onclick=()=>launch(0);
const objective=n=>mission(n).label+' '+mission(n).goal;
const tip=n=>n===2?'콤보가 끊기기 전에 다음 차를 노리세요':mission(n).hint;
function resize(){
 const rect=el('view').getBoundingClientRect(),w=Math.min(rect.width,visualViewport?.width||rect.width),h=Math.min(rect.height,visualViewport?.height||rect.height);
 if(w<=0||h<=0)return;
 H=cap(390*h/w,590,900);scale=Math.min(w/390,h/H);
 Object.assign(game.style,{left:(w-390*scale)/2+'px',top:(h-H*scale)/2+'px',height:H+'px',transform:'scale('+scale+')',visibility:'visible'});
 renderer.setPixelRatio(Math.min(1.65,devicePixelRatio*scale));renderer.setSize(390,H,false);
 el('flash').width=780;el('flash').height=Math.round(H*2);ctx.setTransform(2,0,0,2,0,0);
 cam.aspect=390/H;cam.updateProjectionMatrix();drag=null;
}
new ResizeObserver(resize).observe(el('view'));window.visualViewport?.addEventListener('resize',resize);resize();
function audio(){
 try{
 if(!ac){
  ac=new AudioContext();wind=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
  let f=wind.getChannelData(0);for(let i=0;i<f.length;i++)f[i]=Math.random()*2-1;
  engine=ac.createOscillator();engine.type='triangle';gain=ac.createGain();gain.gain.value=0;engine.connect(gain);gain.connect(ac.destination);engine.start()
 }ac.resume()
 }catch{}
}
function tone(a,b,len,vol,noise=false,delay=0){
 if(!d.sound||!ac)return;
 let at=ac.currentTime+delay,s=noise?ac.createBufferSource():ac.createOscillator(),filter=s;
 if(noise){s.buffer=wind;filter=ac.createBiquadFilter();s.connect(filter)}
 filter.frequency.setValueAtTime(a,at);filter.frequency.exponentialRampToValueAtTime(b,at+len);
 const v=ac.createGain();v.gain.setValueAtTime(.0001,at);v.gain.linearRampToValueAtTime(vol,at+.007);v.gain.exponentialRampToValueAtTime(.0001,at+len);
 filter.connect(v);v.connect(ac.destination);s.start(at);s.stop(at+len)
}
function token(kind){
 if(items[kind])return items[kind].clone();
 const g=new T.Group(),cell=kind==='cell',color=cell?0x36edff:0x50ff87;
 const mat=new T.MeshBasicMaterial({color}),icon=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});
 const ring=new T.Mesh(new T.TorusGeometry(.83,.095,8,20),mat);g.add(ring);
 const bg=new T.Mesh(new T.CircleGeometry(.8,24),new T.MeshBasicMaterial({color:cell?0x007da0:0x097a4b}));bg.position.z=-.02;g.add(bg);
 if(cell){
 const s=new T.Shape();s.moveTo(.15,.66);for(let v of [[-.4,-.07],[-.07,-.07],[-.16,-.66],[.4,.1],[.07,.1],[.15,.66]])s.lineTo(...v);
 g.add(new T.Mesh(new T.ShapeGeometry(s),icon))
 }else for(let a of [0,Math.PI/2]){const m=new T.Mesh(new T.BoxGeometry(.29,1.05,.1),icon);m.rotation.z=a;g.add(m)}
 items[kind]=g;return g.clone()
}
function sync(list){
 const ids=new Set(list.map(o=>o.id));
 for(const [id,m] of live)if(!ids.has(id)){scene.remove(m);pool.get(m.userData.key).push(m);live.delete(id)}
 for(const o of list){
 let m=live.get(o.id);const car=o.kind==='truck'||o.kind==='car';
 if(!m){
 const k=o.kind+o.color;if(!pool.has(k))pool.set(k,[]);
 m=pool.get(k).pop()||(car?makeVehicle(T,o.kind,o.color):token(o.kind));m.userData.key=k;live.set(o.id,m);scene.add(m)
 }
 m.position.set(o.x,car?0:1.32+.17*Math.sin(time*5),-o.z);m.rotation.y=car?((o.z>36&&o.z<72)?(o.from-o.to)*.09:0):.28*Math.sin(time*4)
 }
}
function screen(id){
 mode=id;for(let key of ['home','map','hud','panel','garage'])el(key).hidden=key!==id;drag=null;pressed={};
 if(gain)gain.gain.value=0
}
function environment(){
 let ns=Math.floor(((stage||9)-1)/4);
 if(ns!==skin){if(route)route.dispose();route=makeRoute(T,scene,stage||9);skin=ns}
 sync([]);fx.clear();action.clear();hero.visible=true;hero.rotation.set(0,0,0);flames.forEach(f=>f.visible=false);
 hit=shake=red=boostHit=freeze=slow=film=tilt=0;prevBoost=false
}
function firstOpen(){for(let n=1;n<=d.stage;n++)if(!d.clears[n])return n;return d.stage}
function home(){
 stage=firstOpen();finish=d.finish;selectCar(d.vehicle);environment();screen('home');
 el('balance').textContent='● '+d.coins.toLocaleString();
 el('site').textContent='ROUTE '+pad(stage)+' / 12   ★ '+sum()+'  ·  '+cars[d.vehicle][0];el('place').textContent=names[stage-1]+' · '+objective(stage);
 el('hint').textContent=tip(stage);
 el('garageBtn').textContent='차고  '+cars.filter(c=>!c[2]||d.clears[c[2]]).length+'/4';
 el('infinite').textContent='∞ 무한 질주'+(d.record?' · '+d.record.toLocaleString():'');
 el('start').firstChild.nodeValue=d.clears.some(Boolean)?'이어서 질주':'질주 시작';el('sound').textContent=d.sound?'♫':'×'
}
function map(){
 screen('map');el('grid').replaceChildren();
 for(let i=1;i<=12;i++){let b=document.createElement('button');b.disabled=i>d.stage;b.innerHTML=pad(i)+'<em>'+objective(i)+'</em><small>'+(b.disabled?'잠김':'★'.repeat(d.stars[i-1]||0)+'☆'.repeat(3-(d.stars[i-1]||0)))+'</small>';b.onclick=()=>launch(i);el('grid').append(b)}
}
function launch(n){
 audio();stage=n;environment();paid=saveAt=calloutTime=0;el('popup').hidden=true;r=newRun(n,lv(),n===1?1:1+Math.floor(Math.random()*999999),d.vehicle,gear());steer=r.x;screen('hud');
 el('stage').textContent=n?pad(n)+'  '+names[n-1]:'∞ 무한 질주  ·  최고 '+d.record.toLocaleString();
 message(tip(n),3.2);
 tone(310,850,.25,.11);hud()
}
function message(txt,duration){feedback=txt;flashTime=duration;el('msg').innerHTML='<span>'+txt+'</span>'}
function showResult(){
 const win=r.status==='win',before=lv(),fresh=win&&!d.clears[stage],reward=cars.find(c=>c[2]===stage)||finishes.find(c=>c[1]===stage);
 const record=r.score>d.record;
 bank(true);d.career+=r.kills;
 el('pit').hidden=false;el('earn').textContent='● +'+r.coins+' 코인   ·   연쇄 파괴 '+r.chains+'대';
 if(!stage){d.record=Math.max(r.score,d.record);d.meters=Math.max(d.meters,Math.floor(r.distance))}
 if(win){d.clears[stage]=true;d.stars[stage-1]=Math.max(d.stars[stage-1]||0,r.stars);d.stage=Math.min(12,Math.max(d.stage,stage+1))}
 d.personal[stage]=Math.max(d.personal[stage]||0,r.score);save.save();
 screen('panel');
 el('sub').textContent=stage?'ROUTE '+pad(stage)+'   /   '+names[stage-1]:'ENDLESS  /  '+Math.floor(r.distance)+' m';
 el('headline').textContent=!stage?(record?'최고 기록!':'질주 종료'):win?(stage===12?'전 구간 완주!':'구간 통과'):r.reason==='hp'?'차량 파손':'목표 미달';
 el('stars').textContent=win?'★'.repeat(r.stars)+'☆'.repeat(3-r.stars):'';
 const bonus=lv()>before?'부스터 강화 '+r.boostMax.toFixed(1)+' → '+(3+.4*lv()+gear()[2]*.2).toFixed(1)+'초\n':'';
 const nextCar=cars.find(c=>c[2]&&!d.clears[c[2]]);
 const nextPaint=finishes.find(c=>c[1]&&!d.clears[c[1]]);
 const gift=fresh&&reward?'차고에 '+reward[0]+' 입고!':nextCar?pad(nextCar[2])+' 통과 → '+nextCar[0]:nextPaint?pad(nextPaint[1])+' 통과 → '+nextPaint[0]:'차량 · 도색 수집 완료';
 const stats=r.score.toLocaleString()+'점 · 파괴 '+r.kills+'대 · 최고 '+r.best+'콤보';
 el('info').textContent=stage?mission(stage).label+' '+r.progress+' / '+r.goal+'\n'+stats+'\n'+bonus+gift+'\n'+(win?(stage<12?'다음  '+objective(stage+1):'무한 질주에서 기록에 도전하세요'):tip(stage)):stats+'\n최고 '+d.record.toLocaleString()+'점 · 최장 '+d.meters+' m\n'+gift;
 el('retry').hidden=!win;el('next').textContent=win?(stage<12?'다음 구간':'구간 선택'):'재도전';
 el('next').onclick=()=>win?(stage<12?launch(stage+1):map()):launch(stage);
 if(win)[350,440,554,700].forEach((a,i)=>tone(a,a,.32,.12,false,.085*i));else tone(170,45,.65,.17)
}
function pause(){
 if(mode!=='hud'||r.status!=='run')return;
 bank(true);el('pit').hidden=true;el('earn').textContent='● +'+r.coins+' 코인';
 screen('panel');el('sub').textContent='PAUSE';el('stars').textContent='';el('headline').textContent='일시 정지';
 el('info').textContent=tip(stage)+'\n'+(stage?'★★ 목표 '+Math.ceil(r.goal*1.25)+' · ★★★ 추가 8콤보':'트럭은 부스트 중에만 파괴할 수 있어요');
 el('info').textContent+='\n\n빠르게 밀어 측면 공격 · 점프 후 착지 충격파\n10콤보 가속 · 20 충격파 · 30 피버 · 50 폭발';
 el('retry').hidden=false;el('next').textContent='계속 달리기';el('next').onclick=()=>{audio();screen('hud')}
}
el('start').onclick=()=>launch(firstOpen());el('mapBtn').onclick=map;el('back').onclick=el('options').onclick=home;el('retry').onclick=()=>launch(stage);el('pause').onclick=pause;
el('sound').onclick=()=>{d.sound=!d.sound;save.save();el('sound').textContent=d.sound?'♫':'×';audio();tone(440,650,.2,.1)};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='hud')bank(true);pause()}});
road.onpointerdown=e=>{if(mode!=='hud'||!e.isPrimary)return;drag={id:e.pointerId,x:e.clientX};road.setPointerCapture(e.pointerId)};
road.onpointermove=e=>{if(drag?.id===e.pointerId){steer=cap(steer+(e.clientX-drag.x)*.044/scale,-5.4,5.4);drag.x=e.clientX}};
road.onpointercancel=road.onlostpointercapture=()=>drag=null;
window.onkeydown=e=>{pressed[e.key]=true;if(e.key==='Escape')pause()};window.onkeyup=e=>pressed[e.key]=false;
function hud(){
 function txt(id,s){if(el(id).textContent!==s)el(id).textContent=s}
 txt('hp','♥'.repeat(r.hp)+'♡'.repeat(r.maxHp-r.hp));txt('dist',(stage?Math.ceil(r.length-r.distance):Math.floor(r.distance))+' m');
 txt('cash','● '+r.coins+'   ·   연쇄 '+r.chains);
 el('combo').classList.toggle('hot',r.fever>0);
 const v=r.progress;
 if(el('count').dataset.value!=v+':'+stage){el('count').dataset.value=v+':'+stage;el('count').classList.toggle('done',!!stage&&v>=r.goal);el('count').innerHTML=stage?v+' <small>/ '+r.goal+' '+mission(stage).label+(v>=r.goal?' ✓ 완주하세요':'')+'</small>':r.score.toLocaleString()+' <small>점</small>'}
 el('track').firstElementChild.style.width=(stage?100*r.distance/r.length:100*(r.distance%1000)/1000)+'%';
 el('combo').hidden=r.combo<2;el('combo').firstElementChild.nextSibling.nodeValue=' COMBO  ·  점수 ×'+Math.min(10,1+Math.floor(r.combo/5));el('combo').firstElementChild.textContent=r.combo;el('clock').style.transform='scaleX('+r.comboTime/r.comboMax+')';
 txt('boost',r.fever>0?'FEVER  '+r.fever.toFixed(1)+'s':r.boost>0?'BOOST  '+r.boost.toFixed(1)+'s':'BOOST LV.'+(1+lv())+'   '+Math.floor(r.charge)+'%');
 el('gauge').firstElementChild.style.width=(r.boost?Math.min(100,100*r.boost/r.boostMax):r.charge)+'%';txt('speed',Math.round(r.speed*3.6)+' km/h');
 el('msg').hidden=flashTime<=0
}
function reaction(e){
 if(e.kind==='end')return;
 action.emit(e);
 if(e.kind==='debris'){fx.emit({...e,kind:'smash'});return}
 if(e.kind==='dent'){fx.emit({...e,kind:'hurt'});shake=.2;tone(190,38,.32,.27);pop('트레일러 · '+e.hp+'회 남음');return}
 if(e.kind==='drift'){tone(950,170,.18,.035,true);return}
 if(e.kind==='jump'){pop('점프!',.44);tone(180,950,.34,.15);return}
 if(['wave','blast','fever'].includes(e.kind)){
  shake=.19;boostHit=1;pop(e.kind==='wave'?'충격파!':e.kind==='blast'?'대폭발!':'FEVER   ×   5초',1);
  tone(118,32,.47,.35);tone(200,1700,.32,.1,true);navigator.vibrate?.(28);return
 }
 fx.emit(e.launched?{...e,kind:'boost'}:e);
 if(e.kind==='smash'){
  if(e.combo===10)pop('10 COMBO  ·  가속!');
  else if(e.chain&&r.fever<=0&&calloutTime<.4)pop('연쇄 파괴   +5',.52);
 }
 if(e.kind==='hurt'||e.kind==='smash'){
 const hurt=e.kind==='hurt';shake=hurt?.19:.09;freeze=hurt?.075:.038;hit=.75;red=hurt?1:0;
 tone(hurt?115:160,42,.35,.28);tone(4400,105,.32,.27,true);tone(7200,800,.14,.13,true,.05);
 if(hurt){message('트럭 충돌   −1 ♥',1.15);navigator.vibrate?.(38)}
 else{if(e.color===0x9922ff||e.color===0xffcc00){message(e.color===0x9922ff?'장갑차 격파!':'황금차 격파!',.8);tone(800,1600,.3,.12);shake=.17}
 tone(390+32*Math.min(14,e.combo),680+44*Math.min(14,e.combo),.105,.07);navigator.vibrate?.(12)}
 }else if(e.kind==='boost'){
 boostHit=1;message(mission(stage).type==='boss'?'부스트! 보라색 장갑차를 노리세요':'부스트! 트럭도 돌파하세요',1.35);tone(160,1100,.62,.1);tone(240,4200,.9,.12,true)
 }else{tone(520,1200,.23,.1);message(e.kind==='repair'?'차체 수리 +1':'부스트 충전',.75)}
}
function run(dt){
 if(r.status!=='run'){film+=dt;fx.step(dt,r.speed);if(film>.72)showResult();return}
 if(freeze>0){freeze-=dt;return}
 if(pressed.ArrowLeft||pressed.a)steer=cap(steer-dt*12,-5.4,5.4);
 if(pressed.ArrowRight||pressed.d)steer=cap(steer+dt*12,-5.4,5.4);
 const old=r.x;r.step(dt,steer);tilt+=((r.x-old)/Math.max(dt,.001)-tilt)*Math.min(1,dt*11);
 bank();calloutTime-=dt;el('popup').hidden=calloutTime<=0;
 if(r.time>=5.8&&r.time-dt<5.8&&stage===1)message('좌우로 빠르게 밀어 측면 공격!',2);
 flashTime-=dt;fx.step(dt,r.speed);
 for(const e of r.events.splice(0))reaction(e);
 if(prevBoost&&!r.boost&&!r.fever)message('부스트 종료 · 트럭을 피하세요',1.25);
 prevBoost=r.boost>0;sync(r.objects.filter(o=>o.z<140&&!["trailer","launched","ramp"].includes(o.kind)));route(r.distance,time);
 hero.position.set(r.x,.012*Math.sin(time*36),0);hero.rotation.set(0,-tilt*.017,-tilt*.006);hero.visible=r.invuln<=0||Math.sin(time*28)>.12;
 for(const f of flames){f.visible=!!r.boost||r.combo>=5;f.scale.y=(r.boost?1.3:.48)+.16*Math.sin(time*51);f.position.z=2.18+f.scale.y*.5}
 action.step(r,dt,hero);
 const j=shake*Math.sin(220*time);
 cam.position.set(r.x*.72+j,5.25+j*.64,10.4);cam.lookAt(.48*r.x,.05,-19);
 cam.fov=60+cap((r.speed-40)/15,0,1)*8;cam.updateProjectionMatrix();
 if(gain){gain.gain.setTargetAtTime(d.sound?.046:0,ac.currentTime,.05);engine.frequency.setTargetAtTime(r.speed*2.4+r.combo%4*6,ac.currentTime,.08)}
 hud();
}
function draw(dt){
 ctx.clearRect(0,0,390,H);
 if(mode!=='hud')return;
 shake*=Math.exp(-dt*17);hit*=Math.exp(-dt*10);red*=Math.exp(-dt*7);boostHit*=Math.exp(-dt*4);
 if(r.boost>0||hit>.03||red>.04||boostHit>.03){
 const col=red>.05?'255,30,0':r.boost>0?'33,216,255':'255,188,110',k=red*.63+boostHit*.4+hit*.38+(r.boost?.18:0);
 const grad=ctx.createLinearGradient(0,0,390,0);for(let x of [0,.22,.78,1])grad.addColorStop(x,'rgba('+col+','+((x===0||x===1)?k:0)+')');
 ctx.fillStyle=grad;ctx.fillRect(0,0,390,H)
 }
 if(r.boost>0){
 ctx.strokeStyle='#aafaff99';ctx.lineWidth=1.6;ctx.beginPath();
 for(let n=0;n<30;n++){const f=.53+((time*1.9+n*.731)%1)*.81,a=n*2.4,x=Math.cos(a)*340,y=Math.sin(a)*H*.72;ctx.moveTo(195+x*f,H*.35+y*f);ctx.lineTo(195+x*(f+.12),H*.35+y*(f+.12))}ctx.stroke()
 }
}
function frame(now){
 const dt=Math.max(.001,Math.min(.065,(now-clock)/1000));clock=now;
 if(mode==='home'||mode==='garage'||mode==='hud'){
 time+=dt;
 if(mode==='garage'){
 hero.position.set(0,0,0);hero.rotation.set(0,time*.42,0);
 cam.position.set(0,3.5,12);cam.lookAt(0,.45,0);cam.fov=53;cam.updateProjectionMatrix();route(0,time)
 }else if(mode==='home'){
 hero.position.set(-1.5,0,0);hero.rotation.y=-.05;cam.position.set(.9+Math.sin(time*.35)*.28,2.25,6.65);
 cam.lookAt(-1.5,1.82,0);cam.fov=51;cam.updateProjectionMatrix();route(time*5,time)
 }else run(dt);
 draw(dt);renderer.render(scene,cam)
 }
 requestAnimationFrame(frame)
}
road.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();fail()});
home();frame(0);el('loading').hidden=true
}
