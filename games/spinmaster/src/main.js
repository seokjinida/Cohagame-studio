(()=>{
const $=id=>document.getElementById(id),ink=$('ink'),c=ink.getContext('2d'),num=v=>Math.floor(v).toLocaleString('ko-KR'),short=v=>v>999999?+(v/1e6).toFixed(2)+'M':v>9999?+(v/1000).toFixed(1)+'K':num(v)
const save=GameMeta.createSave({key:'koha-spinmaster-1',version:1,defaults:masterData()})
save.load()
const d=save.data,names=['연쇄 번개','소용돌이','수호막','위성 칼날','초과 회전'],gates=[2,5,9,15]
let paid=false,r,mode='load',t=0,last=0,fx=[],draw,audio,wait=0,until=0,note='',shake=0,gear,bonus,clock=0
function persist(){d.stamp=Date.now();save.save()}
function resize(){
 const b=$('safe').getBoundingClientRect(),s=Math.min(b.width/360,b.height/700)
 Object.assign($('game').style,{left:(b.width-360*s)/2+'px',top:(b.height-700*s)/2+'px',transform:'scale('+s+')'})
}
resize();window.addEventListener('resize',resize);if(window.ResizeObserver)new ResizeObserver(resize).observe($('safe'))
function sound(freq,dur,gain=.06){
 if(!audio||!d.sound)return
 const o=audio.createOscillator(),g=audio.createGain(),s=audio.currentTime
 o.type='triangle';o.frequency.setValueAtTime(freq,s);o.frequency.exponentialRampToValueAtTime(48,s+dur);g.gain.setValueAtTime(gain,s);g.gain.exponentialRampToValueAtTime(.001,s+dur);o.connect(g);g.connect(audio.destination);o.start();o.stop(s+dur)
}
document.addEventListener('pointerdown',()=>{if(window.AudioContext&&d.sound){audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}})
function screen(k){
 mode=k
 for(const id of ['load','hud','desk','preview','modal'])$(id).hidden=id!==k&&!(k==='hud'&&id==='desk')
}
function msg(v,dur=2){note=v;until=t+dur}
function txt(id,v){if($(id).textContent!==v)$(id).textContent=v}
function box(tag,title,body){
 screen('modal');$('box').innerHTML='<small>'+tag+'</small><h2>'+title+'</h2>'+body
 if($('back'))$('back').onclick=resume
}
const back='<div class="row"><button id="back">전투로</button></div>'
function refresh(){
 gear={parts:equipped(d),tier:grade(d),skin:d.skin}
 const s=attrs(d);r.setStats(s)
 txt('power','⚔ '+short(s.atk)+'　♥ '+short(s.hp));txt('cash','● '+short(d.gold))
 txt('rate','치명타 '+Math.round(s.crit*100)+'%')
 $('tools').innerHTML=['공격력','최대 체력','회전 속도'].map((v,i)=>{
  const p=price(d,i),l=d.levels[i],max=l>=(i===2?30:350)
  return '<div class="line"><div class="icon">'+['⚔','♥','↻'][i]+'</div><div>'+v+'　Lv.'+(l+1)+'<small>'+['피해량 +4.6%','체력 +4.6%',(l<27?'이속 +'+Math.min(.15,4-l*.15).toFixed(2):'이속 최대')+' · 치명타 +1.3%p'][i]+'</small></div><button data-k="'+i+'" '+(max||p>d.gold?'disabled':'')+'>'+(max?'최대':'↑　● '+short(p))+'</button></div>'
 }).join('')
 document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{if(train(d,+b.dataset.k)){sound(550,.13);refresh();persist();msg('강화 성공　·　즉시 적용',1)}})
 txt('gear',d.bag.some(row=>row.slice(0,5).some(v=>v>=3))?'장비 ●':'장비')
 txt('skill',d.skills.length<Math.min(2,gates.filter(v=>d.record>=v).length)?'스킬 ●':'스킬')
}
function resume(){if(paid)return start();screen('hud');refresh();hud()}
function start(type='story'){
 const n=type==='story'?d.stage:type==='raid'?10+d.raid*6:6+d.tower*4
 paid=false;r=newBattle(n,type,attrs(d));wait=shake=0;fx=[];resume()
}
function hud(){
 const h=r.hero,story=r.mode==='story',boss=r.enemies.find(o=>o.boss&&o.alive)
 txt('tag',story?'SPIN MASTER':r.mode==='raid'?'BOSS RAID':'TOWER')
 txt('title',story?'스테이지 '+r.stage:r.mode==='raid'?'레이드 '+(d.raid+1):'무한의 탑 '+(d.tower+1)+'층')
 txt('clock',Math.ceil(Math.max(0,r.limit-r.time))+'s')
 txt('hp','♥ '+short(h.hp)+' / '+short(h.maxHp))
 txt('goal',boss?'보스 '+Math.ceil(boss.hp*100/boss.maxHp)+'%':'격파 '+r.kills+' / '+r.total)
 $('life').style.width=100*h.hp/h.maxHp+'%';$('heat').style.width=r.heat+'%'
 txt('msg',t<until?note:r.phase!=='run'?r.phase==='win'?'전투 승리':'재정비 중':r.stage===1?'자동 전투 중　·　경기장을 눌러 돌진!':d.record>=2&&!d.skills.length?'스킬 메뉴에서 연쇄 번개 장착 가능':grades[gear.tier]+'　·　회전력 '+Math.floor(r.heat)+'%　·　터치로 가속')
}
function inventory(){
 screen('preview');refresh()
 txt('grade',grades[gear.tier]+' 팽이')
 txt('evo',gear.tier<5?asc[gear.tier+1]+' 스테이지 돌파 시 '+grades[gear.tier+1]+' 진화':'신화 등급 · 중력 흡인')
 const can=d.bag.some(a=>a.slice(0,5).some(v=>v>=3))
 $('kit').innerHTML=slots.map((v,i)=>{
  const g=gear.parts[i]
  return '<div class="line"><b>'+v+'</b>'+grades[g]+' ×'+d.bag[i][g]+'<small>'+['공격 +'+24*g+'%','체력 +'+29*g+'%','속도 +'+(g*.42).toFixed(2),'공격 +'+g*10+'% · 치명 +'+(g*4.5)+'%p','체력 +'+10*g+'%'][i]+'</small></div>'
 }).join('')+'<p>최고 등급 자동 장착 · 같은 부품 3개로 합성</p><div class="row"><button id="book">도감</button><button id="skin">색상 변경</button><button id="merge" class="gold" '+(can?'':'disabled')+'>일괄 합성</button></div><div class="row"><button id="done">전투로</button></div>'
 $('merge').onclick=()=>{let k=fuse(d);sound(810,.32);persist();inventory();txt('evo','합성 '+k+'회 성공 · 최고 등급 장착 완료')}
 $('skin').onclick=()=>{d.skin=(d.skin+1)%3;persist();inventory()}
 $('book').onclick=book;$('done').onclick=resume
}
function book(){
 box('COLLECTION　·　'+d.book.reduce((n,g)=>n+g+1,0)+' / 30','부품 도감','<p>일반 · 고급 · 희귀 · 영웅 · 전설 · 신화</p>'+slots.map((v,i)=>'<div class="card"><b>'+d.bag[i].map((k,g)=>g<=d.book[i]?'◆':'◇').join(' ')+'</b>'+v+'<small>보유　'+d.bag[i].join('　')+'</small></div>').join('')+'<p>상위 등급을 획득하면 하위 기록도 열립니다.</p><button id="return">장비로</button>')
 $('return').onclick=inventory
}
function skills(){
 box('AUTO SKILL　 /　 '+d.skills.length+' OF 2','자동 스킬','<p>최대 두 개를 선택하면 전투 중 자동 발동합니다.</p>'+names.slice(0,4).map((v,i)=>'<button class="card '+(d.skills.includes(i)?'selected':'')+'" data-s="'+i+'" '+(gates[i]>d.record?'disabled':'')+'><b>'+(gates[i]>d.record?gates[i]+'단계 후':d.skills.includes(i)?'장착 중':'장착')+'</b>'+v+'<small>'+['여러 적을 잇는 번개 공격','2.4초 동안 적을 내 쪽으로 끌어당김','잠시 적의 공격을 막는 방어막','공전하는 칼날로 주변 공격'][i]+'</small></button>').join('')+'<small id="guide"></small>'+back)
 document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.s
  if(d.skills.includes(i))d.skills=d.skills.filter(k=>k!==i)
  else if(d.skills.length<2)d.skills.push(i)
  else return txt('guide','장착 중인 스킬을 먼저 해제하세요')
  persist();refresh();skills()
 })
}
function challenges(){
 if(r.mode!=='story'){box('CHALLENGE','도전 진행 중','<p>지금 포기하면 보상 없이 일반 전투로 돌아갑니다.</p><button id="exit">도전 포기</button>'+back);$('exit').onclick=()=>start();return}
 box('CHALLENGE','특별 도전','<p>일반 전투를 중단하고 입장합니다.<br>도전을 마치면 기존 스테이지에서 다시 시작합니다.</p><button class="card" id="raid" '+(d.record<10?'disabled':'')+'><b>'+(d.record<10?'10단계 후':(d.raid+1)+'차')+'</b>보스 레이드<small>25초 안에 처치 · 상위 등급 부품 획득</small></button><button class="card" id="tower" '+(d.record<5?'disabled':'')+'><b>'+(d.record<5?'5단계 후':(d.tower+1)+'층')+'</b>무한의 탑<small>14대 격파 · 층마다 공격력과 체력 +2.5%</small></button><p>누적 탑 보너스　+'+d.tower*2.5+'%</p>'+back)
 for(const k of ['raid','tower'])$(k).onclick=()=>start(k)
}
function prestige(){
 const gain=Math.floor((d.stage-1)/10)
 box('REBIRTH　 /　 '+d.rebirths+'회','환생','<p>현재 영혼 '+d.souls+'개 · 공격력과 체력 +'+18*d.souls+'%<br>20단계 돌파 후 10단계당 영혼 1개 획득</p><div class="card">초기화<small>스테이지, 능력치 강화, 골드</small></div><div class="card">유지<small>진화 등급, 장비, 도감, 스킬, 탑과 레이드 기록</small></div><button id="ascend" class="gold" '+(gain<2?'disabled':'')+'>영혼 '+gain+'개로 환생</button>'+back)
 $('ascend').onclick=()=>{box('REBIRTH','환생을 확정할까요?','<p>1단계로 돌아가며 되돌릴 수 없습니다.</p><button id="yes">확정 · 영혼 +'+gain+'</button>'+back);$('yes').onclick=()=>{if(rebirth(d)){persist();start();msg('환생 완료 · 영혼 +'+gain)}}}
}
function settings(){
 box('SPIN MASTER','전투 일시 정지','<p>자동으로 추적하고 충돌해 적을 분쇄합니다.<br>경기장을 누르면 돌진하며 회전력이 오릅니다.<br>100%에서 충격파가 발동합니다.</p><p>10단계마다 보스 등장 · 패배 시 골드를 얻고 재도전<br>게임 종료 후 1분부터 최대 8시간까지 골드 적립</p><button id="sound">소리 '+(d.sound?'켬':'끔')+'</button>'+back)
 $('sound').onclick=()=>{d.sound=!d.sound;persist();settings()}
}
for(const [id,fn] of Object.entries({gear:inventory,skill:skills,challenge:challenges,reset:prestige,menu:settings,clock:settings,train:()=>msg('원하는 능력치 옆 골드 버튼을 누르세요')}))$(id).onclick=fn
function finish(){
 if(paid)return
 paid=true
 const win=r.phase==='win',a=payout(d,r.stage,r.mode,win)
 persist()
 const loot=win?grades[a.g]+' '+slots[a.i]+' ×'+a.count:''
 if(r.mode!=='story'){
  box(r.mode==='tower'?'TOWER':'RAID',win?'도전 성공':r.hero.hp?'시간 초과':'도전 실패','<p>골드 +'+short(a.gold)+'<br>'+loot+'</p><button id="more" class="gold">'+(win?'다음 도전':'재도전')+'</button><div class="row"><button id="leave">일반 전투로</button></div>')
  $('more').onclick=()=>start(r.mode);$('leave').onclick=()=>start();return
 }
 const s=win?a.evolve?grades[grade(d)]+' 진화!　'+loot:'● +'+short(a.gold)+'　·　'+loot:'패배　● +'+short(a.gold)+(r.hero.hp?'　·　공격력을 강화하세요':'　·　최대 체력을 강화하세요')
 start();msg(s,3)
}
function offline(){
 const reward=away(d,Date.now());persist()
 if(!reward)return
 refresh()
 box('OFFLINE　 /　 최대 8시간','방치 보상','<p>'+Math.floor(reward.sec/60)+'분 동안 모은 골드를 지급했습니다.</p><h2>● +'+num(reward.gold)+'</h2>'+back)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();else{last=performance.now();offline()}})
window.addEventListener('pagehide',()=>{if(!document.hidden)persist()})
ink.onpointerdown=e=>{if(mode==='hud'&&r.tap()){noiseTap();if(t>until)msg('돌진!　회전력 +20',.45)}}
function noiseTap(){sound(380,.11,.09)}
const X=x=>180+x*20,Y=z=>230+z*17.43
function circle(x,y,radius,col,w=0){
 c.beginPath();c.ellipse(x,y,radius,.87*radius,0,0,7)
 if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}else{c.fillStyle=col;c.fill()}
}
function label(x,y,s,col,size){
 c.font='1000 '+size+'px system-ui';c.textAlign='center';c.fillStyle=col;c.strokeStyle='#030d22';c.lineWidth=3;c.strokeText(s,x,y);c.fillText(s,x,y)
}
function flat(home){
 const bg=c.createRadialGradient(180,230,5,180,230,230);bg.addColorStop(0,'#365a77');bg.addColorStop(1,'#050e26');c.fillStyle=bg;c.fillRect(0,0,360,460)
 for(const rad of [34,83,139,146,165])circle(180,230,rad,'#dbbd7488',2)
 for(const b of home?[r.hero]:[r.hero,...r.enemies])if(b.alive){
  c.save();c.translate(home?180:X(b.x),home?230:Y(b.z));const s=home?5.8:b.r;c.scale(s,s)
  const col=b.id?b.boss?'#ffae45':'#ff5363':['#71f9ff','#82ffc1','#70cfff','#ff9851','#ffd548','#d26bff'][gear.tier]
  circle(0,0,19,'#0a152a');circle(0,0,17,col,3);c.rotate(home?t:b.angle)
  for(let j=0;j<8;j++){c.rotate(Math.PI/4);c.fillStyle=j%2?'#e9faff':col;c.fillRect(6,-4,13,6)}
  circle(0,0,6,col);c.restore()
 }
}
function paint(home,dt){
 if(draw)draw(r,t,dt,home,fx,gear)
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,460)
 if(!draw)flat(home)
 if(home)return
 for(const b of [r.hero,...r.enemies])if(b.alive){
  const x=X(b.x),y=Y(b.z),w=b.boss?52:26
  if(b.wind>0){
   c.save();c.translate(x,y);c.rotate(Math.atan2(b.dz*.87,b.dx));c.fillStyle='#ff50414a';c.fillRect(0,-10,132,20);c.restore()
  }
  c.fillStyle='#041022';c.fillRect(x-w/2,y-b.r*21-6,w,5);c.fillStyle=b.id?'#ff6452':'#62feca';c.fillRect(x-w/2+1,y-b.r*21-5,(w-2)*b.hp/b.maxHp,3)
  if(!b.id&&r.shield)circle(x,y,27,'#7defff',3)
 }
 for(const e of fx){
  const a=(t-e.t)/.8,x=X(e.x),y=Y(e.z)
  c.globalAlpha=Math.max(0,1-a)
  if(e.kind==='hit')label(x,y-18-43*a,(e.crit?'✦ ':'')+short(e.amount),!e.id?'#ff8970':e.crit?'#ffcf44':'white',e.crit?21:14)
  if(e.kind==='tap')circle(x,y,17+50*a,'#7affef',2)
  if(e.kind==='out')circle(x,y,12+42*a,'#ffdc83',3)
  if(e.kind==='skill'){
   if(e.skill===0&&a<.47){
    c.beginPath();c.moveTo(x,y)
    for(const b of e.targets)c.lineTo(X(b.x),Y(b.z))
    c.strokeStyle='#81faff';c.lineWidth=3;c.stroke()
   }
   label(180,124-17*a,names[e.skill],'#ffea99',18)
  }
 }
 c.globalAlpha=1
}
function frame(now){
 const dt=Math.min(.09,(now-last)/1000);last=now
 if(!document.hidden&&mode!=='modal'){
  t+=dt
  if(mode==='hud'){
   if(r.phase==='run')r.step(dt)
   for(const e of r.events.splice(0)){
    fx.push({...e,t,body:e.kind==='out'?(e.id?r.enemies.find(b=>b.id===e.id):r.hero):null})
    if(e.kind==='out'){shake=3;sound(196,.16,.09)}
    if(e.kind==='skill')sound(580,.22,.08)
   }
   shake=Math.max(0,shake-dt*18)
   $('arena').style.transform='translate('+shake*Math.cos(t*135)+'px,'+shake*Math.sin(t*130)+'px)'
   fx=fx.filter(e=>t-e.t<.8);hud()
   if(r.phase!=='run'&&(wait+=dt)>.86)finish()
  }
  if(mode!=='modal')paint(mode==='preview',dt)
  if((clock+=dt)>10){persist();clock=0}
 }
 requestAnimationFrame(frame)
}
async function boot(){
 start();screen('load')
 try{
 const T=await Promise.race([import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'),new Promise((_,reject)=>setTimeout(reject,6000))])
 draw=masterRenderer(T,$('world'));draw(r,0,.01,false,[],gear)
 }catch(err){console.warn(err);draw=null}
 resume();offline();requestAnimationFrame(frame)
}
boot()
})()
