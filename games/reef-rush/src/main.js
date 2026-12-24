(()=>{
const $=id=>document.getElementById(id),canvas=$('ink'),ctx=canvas.getContext('2d'),pad=n=>String(n).padStart(2,'0')
const save=GameMeta.createSave({key:'koha-cannon-tide-v1',version:1,defaults:{gold:0,power:0,volley:0,mod:0,stars:[],next:1,sound:true}});save.load()
const d=save.data,cost=[70,160,300],names=['기본탄','도탄','폭발탄']
let cancel=false,sea=null,r=null,n=d.next,mode='home',angle=0,drag=null,time=0,last=0,finished=0,effects=[],shake=0,toast='',until=0,aimTime=0
const shot=new Audio('data:audio/mpeg;base64,@@shot@@'),sounds=Array.from({length:6},()=>shot.cloneNode());let voice=0
function play(rate=1,volume=.4){if(!d.sound)return;let a=sounds[voice++%6];a.pause();a.currentTime=0;a.preservesPitch=false;a.playbackRate=rate;a.volume=volume;a.play().catch(()=>{})}
function size(){
 const b=$('safe').getBoundingClientRect(),s=Math.min(b.width/360,b.height/660)
 Object.assign($('game').style,{transform:'scale('+s+')',top:(b.height-s*660)/2+'px',left:(b.width-s*360)/2+'px'})
 if(sea)sea.resize()
}
window.addEventListener('resize',size);window.visualViewport?.addEventListener('resize',size);size()
function screen(m){mode=m;drag=null;for(const key of ['home','modal','hud'])$(key).hidden=m!==key}
function home(){
 r=null;sea?.clear();effects=[];shake=0;screen('home')
 $('gold').textContent=d.gold;$('sound').textContent=d.sound?'♪':'×'
 $('chapter').textContent=pad(d.next)+'　'+tideLevel(d.next).name+'　·　★ '+d.stars.reduce((a,b)=>a+(b||0),0)
 $('start').textContent=d.stars[14]?'다시 출항　›':d.next===1?'출항하기　›':'이어서 출항　›'
}
function popup(tag,title,html){
 screen('modal');$('box').innerHTML='<div class="eyebrow">'+tag+'</div><h2>'+title+'</h2>'+html
}
function chart(){
 popup('SEA CHART　/　15','해도','<div class="grid">'+Array.from({length:15},(_,i)=>'<button data-n="'+(i+1)+'" '+(i+1>d.next?'disabled':'')+'>'+pad(i+1)+'<small>'+(i+1>d.next?'잠김':d.stars[i]?'★'.repeat(d.stars[i]):tideLevel(i+1).name)+'</small></button>').join('')+'</div><div class="row"><button id="back">돌아가기</button></div>')
 $('box').querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>start(+b.dataset.n));$('back').onclick=home
}
function shop(){
 let html=['power','volley'].map((k,i)=>{
 const l=d[k],max=l>=3
 return '<div class="item"><div>'+(i?'연발 포대':'함포')+'　Lv.'+(l+1)+'<small>'+(i?'발사 수 ':'공격력 ')+(3+i+l)+(max?' · 최대':' → '+(4+i+l))+'</small></div><button data-key="'+k+'" '+(max||d.gold<cost[l]?'disabled':'')+'>'+(max?'최대':'강화 '+cost[l])+'</button></div>'
 }).join('')
 html+='<p>특수탄은 한 종류만 장착할 수 있어요</p>'+names.map((v,i)=>{
 const gate=[0,2,5][i],open=!gate||d.next>gate
 return '<div class="item"><div>'+v+'<small>'+['기본 함포 사격','벽·암초에 튕기면 피해 +2','주변 피해 +1 · 화약통 범위 증가'][i]+'</small></div><button data-mod="'+i+'" '+(!open?'disabled':d.mod===i?'class="active"':'')+'>'+(!open?gate+'해역 후':d.mod===i?'장착 중':'장착')+'</button></div>'
 }).join('')
 popup('SHIPYARD　/　보유 금화 '+d.gold,'조선소',html+'<div class="row"><button id="back">돌아가기</button><button id="go" class="primary">출항하기</button></div>')
 $('back').onclick=home;$('go').onclick=()=>start(d.next)
 $('box').querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{const k=b.dataset.key,c=cost[d[k]];if(!(d.gold>=c))return;d.gold-=c;d[k]++;save.save();shop()})
 $('box').querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>{d.mod=+b.dataset.mod;save.save();shop()})
}
function start(num){
 n=num;r=newTide(n,d);effects=[];shake=angle=finished=until=0;aimTime=time;sea?.clear();screen('hud')
 $('stage').textContent=pad(n)+'　'+tideLevel(n).name;hud()
}
function hud(){
 const spec=tideLevel(n)
 $('objective').textContent=spec.objective+'　'+(r.total-r.remaining)+'/'+r.total
 const left=Math.min(...r.units.filter(u=>u.target).map(u=>Math.ceil((520-u.y)/r.advance)))
 $('counter').textContent=Number.isFinite(left)?Math.max(0,left)+'회':'완료'
 $('counter').style.color=left<=2?'#ffab77':'#fff'
 $('combo').textContent=r.phase==='fire'&&r.combo>1?r.combo+' HIT COMBO':''
 const tip=time<until?toast:r.phase==='fire'?'포격 중　·　'+r.ammo+'발':drag!==null&&cancel?'손을 떼면 취소':drag!==null?'손을 떼면 발사　·　아래로 내려 취소':n===1&&r.turn===1?'화면을 누르고 조준한 뒤 <b>손을 떼어 발사!</b>':time-aimTime<3.8?(n===1&&r.turn>1?'앞줄부터 막으세요 · 적선은 매 턴 전진합니다':spec.hint):'<b>'+names[d.mod]+' × '+r.ammo+'　</b>붉은 선에 닿기 전에 격침하세요'
 if($('tip').innerHTML!==tip)$('tip').innerHTML=tip
}
function pause(){
 if(mode!=='hud'||finished||r.phase==='win'||r.phase==='lose')return
 popup('PAUSED','일시 정지','<p>'+tideLevel(n).hint+'</p><p>한 번 쏠 때마다 적선이 전진합니다.<br>금색 테두리의 표적을 먼저 격침하세요.<br>한 번의 포격으로 4연타 시 ★★ · 7연타 시 ★★★<br>화면 아래로 끌어내리면 조준이 취소됩니다.</p><button class="primary" id="resume">계속하기</button><div class="row"><button id="retry">다시 시작</button><button id="back">항구로</button></div>')
 $('resume').onclick=()=>screen('hud');$('retry').onclick=()=>start(n);$('back').onclick=home
}
function result(){
 const win=r.phase==='win',stars=win?1+Number(r.best>=4)+Number(r.best>=7):0
 const reward=win?35+5*stars:6,first=!d.stars[n-1],unlock=win&&first&&(n===2||n===5)
 d.gold+=reward
 if(win){d.next=Math.max(d.next,Math.min(n+1,15));d.stars[n-1]=Math.max(stars,d.stars[n-1]||0)}
 save.save()
 const msg=unlock?(n===2?'도탄':'폭발탄')+' 해금! 조선소에서 장착하세요':win?(n===15?'전 해역을 되찾았습니다!':'다음 해역　'+tideLevel(n+1).name):'적선이 방어선을 넘었습니다.<br>'+tideLevel(n).hint
 popup(pad(n)+'　'+tideLevel(n).name,win?'해역 탈환!':'방어 실패',(win?'<div class="stars">'+'★'.repeat(stars)+'☆'.repeat(3-stars)+'</div>':'')+'<p>포격 '+r.turn+'회　·　최고 '+r.best+'연타　·　<span class="gold">+'+reward+' 금화</span></p><p>'+msg+'</p><button class="primary" id="next">'+(win?n===15?'해도 보기':'다음 해역':'재도전')+'</button><div class="row"><button id="back">항구로</button><button id="dock">조선소</button></div>')
 $('next').onclick=()=>win&&n===15?chart():start(win?n+1:n);$('back').onclick=home;$('dock').onclick=shop
}
$('start').onclick=()=>start(d.next);$('map').onclick=chart;$('shop').onclick=shop;$('pause').onclick=pause
$('sound').onclick=()=>{d.sound=!d.sound;save.save();home();play()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
function aim(e){
 const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*360/b.width,y=(e.clientY-b.top)*660/b.height
 cancel=y>=606;if(cancel){$('tip').textContent='손을 떼면 취소';return false}
 angle=Math.max(-1.32,Math.min(1.32,Math.atan2(x-180,Math.max(30,565-y))));return true
}
canvas.onpointerdown=e=>{if(mode!=='hud'||r.phase!=='aim'||drag!==null||!e.isPrimary)return;drag=e.pointerId;canvas.setPointerCapture(drag);until=0;aim(e)}
canvas.onpointermove=e=>{if(e.pointerId===drag)aim(e)}
canvas.onpointerup=e=>{if(e.pointerId!==drag)return;drag=null;if(aim(e)&&mode==='hud'&&r.shoot(angle)){play();navigator.vibrate?.(14)}}
canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null
function event(e){
 sea?.emit(e)
 if(e.kind==='advance'||e.kind==='win'||e.kind==='lose')return
 const boom=e.kind==='boom',sink=e.kind==='sink'
 if(e.kind==='hit'||boom||sink){shake=boom?5:sink?3:1.2;if(boom||sink){play(boom?.7:1.35,.23);navigator.vibrate?.(20)}}
 if(e.kind==='bonus'){toast='추가 포탄 +2';until=time+1.5}
 effects.push({...e,t:time})
}
function disc(x,y,r,c,line,w=1.5){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
 if(c){ctx.fillStyle=c;ctx.fill()}if(line){ctx.strokeStyle=line;ctx.lineWidth=w;ctx.stroke()}
}
function label(a,x,y,col='#fff',size=13){
 ctx.font='900 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#062037';ctx.lineWidth=3;ctx.strokeText(a,x,y);ctx.fillStyle=col;ctx.fillText(a,x,y)
}
function flat(){
 const g=ctx.createLinearGradient(0,0,220,660);g.addColorStop(0,'#067b99');g.addColorStop(.52,'#19c6c5');g.addColorStop(1,'#074973')
 ctx.fillStyle=g;ctx.fillRect(0,0,360,660)
 for(let i=0;i<140;i++){ctx.fillStyle='#b3fffb44';ctx.fillRect((i*179+Math.sin(time+i)*9)%360,(i*73+time*8)%660,6+i%15,1.4)}
 function boat(x,y,s,c,rot){
 ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.scale(s,s)
 ctx.fillStyle='#03527088';ctx.beginPath();ctx.ellipse(3,3,14,23,0,0,7);ctx.fill()
 const path=(d,c)=>{let p=new Path2D(d);ctx.fillStyle=c;ctx.fill(p);ctx.lineWidth=1;ctx.strokeStyle='#492533';ctx.stroke(p)}
 path('M0 -24 Q19 -8 10 18 L-10 18 Q-19 -8 0 -24','#89442c')
 path('M0 -21 Q15 -5 8 15 L-8 15 Q-15 -5 0 -21','#efae5a')
 ctx.fillStyle='#382131';ctx.fillRect(-1,-16,2,30)
 for(const a of [-12,1]){ctx.save();ctx.translate(0,a);path('M-13 0 Q0 -5 13 0 L15 10 Q0 6 -15 10Z',c);ctx.fillStyle='#ffca40';ctx.fillRect(-2,-2,4,10);ctx.restore()}
 ctx.restore()
 }
 if(!r){boat(180,330,6.1,'#ffeed1',.65+.08*Math.sin(time));return}
 for(let x of [12,348])for(let y=90;y<520;y+=23)disc(x,y,3,'#ffe7a0')
 for(let u of r.units){
  if(['ship','armor','boss'].includes(u.kind))boat(u.x,u.y,u.radius/20,u.kind==='armor'?'#aab6cb':u.kind==='boss'?'#923893':'#eb4837',Math.PI)
  else {disc(u.x,u.y,u.radius*.84,({reef:'#586470',barrel:'#fa3926',bonus:'#fcc534'})[u.kind],'#233b4c');label(({reef:'▲',barrel:'🔥',bonus:'+2'})[u.kind],u.x,u.y)}
 }
 boat(180,565,1.35,'#fff2cc',angle)
 for(const b of r.balls)disc(b.x,b.y,4,'#122338','#ffd982')
}
function paint(){
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,360,660)
 if(!sea)flat()
 if(!r)return
 ctx.beginPath();ctx.setLineDash([7,6]);ctx.strokeStyle='#ff5946';ctx.lineWidth=2;ctx.moveTo(10,520);ctx.lineTo(350,520);ctx.stroke();ctx.setLineDash([])
 for(const u of r.units){
 if(u.kind==='bonus'){label('+2',u.x,u.y-17,'#fff1a1');continue}
 if(u.kind==='reef'||u.kind==='barrel')continue
 const y=u.y-u.radius-6
 disc(u.x,y,11,'#06253eec',u.target?'#ffcf61':'#b9d4df',u.target?2:1)
 label(u.hp,u.x,y,u.target?'#fff3aa':'#fff',12)
 }
 if(r.phase==='aim'){
 const path=r.guide(angle);ctx.save();ctx.beginPath();ctx.moveTo(180,565)
 for(let p of path)ctx.lineTo(p.x,p.y)
 ctx.lineWidth=4;ctx.setLineDash([1,10]);ctx.lineCap='round';ctx.lineDashOffset=-time*25;ctx.strokeStyle=drag===null?'#ffffffaf':'#fff4b4';ctx.stroke();ctx.restore()
 let end=path[path.length-1];disc(end.x,end.y,7,null,'#fff496',2)
 }
 effects=effects.filter(e=>time-e.t<.64)
 for(const e of effects){
 const a=(time-e.t)/.64;ctx.globalAlpha=1-a
 if(e.kind==='hit')label('−'+e.amount,e.x+14,e.y-12-a*36,'#ffec84',16)
 else if(e.kind==='boom')disc(e.x,e.y,Math.sqrt(a)*e.amount,'#ff87206b','#ffe75e',4)
 else if(e.kind==='sink'){disc(e.x,e.y,6+a*29,null,'#fffbd0',3);disc(e.x,e.y,5+a*19,null,'#acf8ff',2)}
 else if(a<.45)disc(e.x,e.y-(e.kind==='launch'?26:0),4+a*28,'#fff69d88','#fff8c8')
 }
 ctx.globalAlpha=1
}
function loop(now){
 const dt=Math.min(.065,(now-last)/1000||.016);last=now;time+=dt
 if(mode==='hud'){
 const before=r.phase
 r.step(dt);if(before!==r.phase&&r.phase==='aim')aimTime=time
 for(const e of r.events.splice(0))event(e)
 hud()
 if(r.phase==='win'||r.phase==='lose'){finished+=dt;if(finished>.9)result()}
 }
 if(mode!=='modal'){
 shake*=Math.exp(-dt*15);$('sea').style.transform='translateY('+shake*Math.sin(time*116)+'px)'
 if(sea)sea.render(r,angle,time,dt,!r)
 paint()
 }
 requestAnimationFrame(loop)
}
async function boot(){
 home()
 try{
 const T=await Promise.race([import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'),new Promise((_,reject)=>setTimeout(reject,5500))])
 sea=makeSea(T,$('sea'));sea.render(null,0,0,.01,true)
 }catch{sea=null}
 $('boot').hidden=true;requestAnimationFrame(loop)
}
boot()
})()
