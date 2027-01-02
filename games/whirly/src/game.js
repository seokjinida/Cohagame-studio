const $=s=>document.querySelector(s),cv=$('canvas'),c=cv.getContext('2d'),save=GameMeta.createSave({key:'koha-littlerotor-v1',version:1,defaults:{stage:0,n:0,special:0,coin:0,l:[0,0,0],stamp:0,sound:true,won:false}})
save.load()
const d=save.data,names=['아이 방','책상','주방','차고','정원'],types=['block block','pencil eraser','cookie sugar','nut bolt','stone pot'],rand=Math.random,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),hyp=Math.hypot
let W,H,S,x,y,vx,vy,cx,cy,t=0,a=0,rpm=0,boost=0,combo=0,chain=0,drag=null,items=[],fx=[],zone,pattern,target,boss,shake=0,until=0,ac,last=0,started=false
function resize(){W=cv.clientWidth;H=cv.clientHeight;S=Math.min(2,devicePixelRatio);cv.width=W*S;cv.height=H*S}
resize();onresize=resize
function saveNow(){d.stamp=Date.now();save.save()}
onpagehide=saveNow
function say(s,dur=2){$('#note').textContent=s;until=t+dur}
function tone(f,len=.09){if(!ac||!d.sound)return;let o=ac.createOscillator(),g=ac.createGain(),now=ac.currentTime;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*.23,now+len);g.gain.value=.09;g.gain.exponentialRampToValueAtTime(.001,now+len);o.connect(g).connect(ac.destination);o.start();o.stop(now+len)}
function sound(){ $('#mute').textContent=d.sound?'♪':'×';$('#mute').ariaLabel=d.sound?'소리 끄기':'소리 켜기'}
sound();$('#mute').onclick=()=>{d.sound=!d.sound;sound();saveNow()}
function cost(i){return Math.round([9,14,24][i]*1.36**d.l[i])}
const buttons=[...document.querySelectorAll('footer button')]
buttons.forEach((b,i)=>b.onclick=()=>{if(d.coin<cost(i))return say('부품 '+(cost(i)-d.coin)+'개 더 필요해요');d.coin-=cost(i);d.l[i]++;tone(1200);say(['충돌 피해 증가','회전 충전 가속 · 폭주 연장','자동 공방 가동 · 분당 '+(12*d.l[2])+'개 생산'][i]);saveNow()})
function make(k,X,Y,rot=0){let hp=k==='domino'?1:(k==='boss'?21:1)*Math.pow(1.215,d.stage%15)*(1+Math.floor(d.stage/15)*.6)*(k==='sugar'?.5:1);let b={k,x:X,y:Y,rot,hp,max:hp,v:Math.floor(rand()*4),cool:0,dx:0,dy:0};items.push(b);return b}
function cluster(X,Y){
 if(X!==-26&&rand()<.27){let prev;for(let j=0;j<6;j++){let b=make('domino',X+26*Math.sin(j*.7),Y-j*34);if(prev)prev.next=b;prev=b}}
 else for(let j=0;j<4;j++)make(types[zone].split(' ')[j%2],X+(j%2)*59,Y-60*(j>>1),rand()*1.4-.7)
}
function needed(){return [0,12+zone*5,14+zone*5][d.stage%3]}
function setup(){
 zone=Math.floor(d.stage%15/3);pattern=c.createPattern(floorTexture(zone),'repeat');pattern.setTransform(new DOMMatrix().scale(.5))
 target=40+6*(d.stage%15);x=cx=0;y=cy=360;vx=vy=rpm=boost=combo=chain=0;items=[];fx=[];boss=null
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(i||j<1)cluster(i*210-26,j*230+20)
 make("block",-118,286,-.22);make("block",117,210,.24);make("block",131,268,.12);make("block",-120,475,.35);make("block",110,507,-.2)
 let prev;for(let j=0;j<7;j++){let b=make('domino',45*Math.sin(j*.52),264-j*32,-.5*Math.cos(j*.52));if(prev)prev.next=b;prev=b}
 say(['위로 밀어 도미노를 쓰러뜨리세요','3연쇄부터 추가 목표에 집계됩니다','계속 움직여 폭주 중에 파괴하세요'][d.stage%3],started?3:9999)
 $('#next').hidden=!d.won
 $('#next').textContent=d.stage%15===14?'일주 성공!  다음 회차 시작 ›':(d.stage%3===2?names[zone+1]+'으로 이동':'다음 구역 열기')+'  ›'
}
setup()
let offline=Math.floor(clamp((Date.now()-d.stamp)/1000,0,28800)/5)*d.l[2];if(offline){d.coin+=offline;say('공방에서 부품 '+offline+'개 생산',4)}saveNow()
$('#next').onclick=()=>{d.stage++;d.n=d.special=0;d.won=false;setup();saveNow()}
cv.onpointerdown=e=>{if(drag||d.won)return;if(!ac&&window.AudioContext)ac=new AudioContext();if(ac)ac.resume();if(!started&&d.stage===0)until=0;started=true;cv.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.offsetX,y:e.offsetY,u:0,v:0}}
cv.onpointermove=e=>{if(drag?.id===e.pointerId){drag.u=e.offsetX-drag.x;drag.v=e.offsetY-drag.y}}
cv.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
function hit(b,n,ux,uy){
 if(b.dead)return
 b.hp-=n;b.cool=.22;shake=Math.max(shake,b.k==='boss'?5:2);tone(({nut:1500,bolt:1300,cookie:190,domino:600,block:350}[b.k]||460)+combo*15)
 let kill=b.hp<=0
 for(let j=0;j<(kill?10:4);j++)fx.push({x:b.x,y:b.y,dx:ux*130+rand()*420-210,dy:uy*130+rand()*420-210,l:.25+rand()*.36,color:['#ffdf88','#fff8d8','#8d542c'][j%3]})
 if(!kill){b.dx=ux*135;b.dy=uy*135;return}
 b.dead=true;combo=chain>0?combo+1:1;chain=1.3
 if(boost>0)boost=Math.min(6,boost+.16)
 if(b.next&&!b.next.dead)b.next.delay=.078
 let gain=(1+zone+Math.floor(d.stage/15)*5)*(combo>=8?2:1)
 if(b===boss){gain*=25;d.won=true;drag=null;$('#next').hidden=false;say('구역 완료  ·  부품 +'+gain,5)}
 else {
 d.n=Math.min(target,d.n+1)
 if((d.stage%3===1&&combo>=3)||(d.stage%3===2&&boost>0))d.special=Math.min(needed(),d.special+1)
}
 d.coin+=gain;fx.push({...b,dx:ux*220,dy:uy*190-90,l:.48,body:true,gain})
 if(d.won)saveNow()
}
function step(dt){
 t+=dt;let u=drag?.u||0,v=drag?.v||0,l=Math.max(34,hyp(u,v)),speed=boost?380:260
 vx+=(speed*u/l-vx)*dt*8;vy+=(speed*v/l-vy)*dt*8
 let X=x,Y=y;x=clamp(x+vx*dt,-585,585);y=clamp(y+vy*dt,-680,565)
 let dist=hyp(x-X,y-Y);chain-=dt;shake*=.79
 if(boost>0){boost=Math.max(0,boost-dt);if(!boost)rpm=0}
 else{rpm=clamp(rpm+(dist?dist*(1+d.l[1]*.09)/1100:-dt*.13),0,1);if(rpm>=1){boost=2.1+d.l[1]*.18;tone(1800,.3);say('폭주!  연속 파괴로 시간 연장',1.4)}}
 a+=dt*(6+rpm*19);cx+=(x+vx*.18-cx)*dt*6;cy+=(y+vy*.18-cy)*dt*6
 if(d.won)return
 if(d.n>=target&&d.special>=needed()&&!boss){boss=make('boss',clamp(x,-460,460),y>-350?y-200:y+200);say('태엽차를 들이받으세요!',2)}
 for(let b of items){
 if(b.dead)continue
 if(b.delay&&(b.delay-=dt)<=0){hit(b,2,0,-1);continue}
 b.cool-=dt
 if(b===boss){b.x+=Math.sin(t*2)*dt*95;b.y+=Math.cos(t*1.5)*dt*60;b.rot=Math.sin(t*2)*.6}
 b.x=clamp(b.x+b.dx*dt,-560,560);b.y=clamp(b.y+b.dy*dt,-665,550);b.dx*=.91;b.dy*=.91
 let dx=b.x-x,dy=b.y-y,r=hyp(dx,dy)||.01
 if(b.cool<=0&&r<(b===boss?66:48))hit(b,(1.15+d.l[0]*.48)*(boost?3:1+rpm*.7),dx/r,dy/r)
 }
 items=items.filter(b=>!b.dead)
 if(items.length<65){let X=rand()*930-465,Y=rand()*920-400;if(hyp(x-X,y-Y)>360)cluster(X,Y)}
}
function label(str,X,Y,color='#fff'){
 c.font='bold 15px sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#231811bd';c.strokeText(str,X,Y);c.fillStyle=color;c.fillText(str,X,Y)
}
function draw(dt){
 c.setTransform(S,0,0,S,0,0);c.save()
 let zoom=Math.max(.58,Math.min(W/386,H/650))*(1-.1*rpm)
 c.translate(W/2+shake*(rand()-.5),H*.53+shake*(rand()-.5));c.scale(zoom,zoom);c.translate(-cx,-cy)
 c.fillStyle=pattern;c.fillRect(-1800,-1800,3600,3600)
 let sun=c.createLinearGradient(-220,150,220,480)
 ;[[0,'#301b1838'],[.24,'#361b1526'],[.28,'#ffefa11a'],[.56,'#fff1ad20'],[.59,'#30131730'],[.62,'#30131730'],[.65,'#ffe4a620'],[.91,'#fff3cb22'],[.95,'#46231438']].forEach(([n,col])=>sun.addColorStop(n,col))
 c.fillStyle=sun;c.fillRect(-1800,-1800,3600,3600)
 c.beginPath();c.rect(-620,-720,1240,1320);c.rect(-1800,-1800,3600,3600);c.fillStyle='#22150baa';c.fill('evenodd')
 c.strokeStyle='#fff2c886';c.lineWidth=3;c.setLineDash([14,12]);c.strokeRect(-611,-711,1222,1302);c.setLineDash([])
 let nearest=boss,near=1e5
 for(let b of items){
 let r=hyp(x-b.x,y-b.y);if(!boss&&r<near){near=r;nearest=b}
 if(Math.abs(b.x-cx)>W/zoom/2+90||Math.abs(b.y-cy)>H/zoom/2+90)continue
 c.save();c.translate(b.x,b.y);c.rotate(b.rot+b.cool*(b.cool>0?.7:0));prop(c,b.k,b.v);c.restore()
 if(b.hp<b.max||b===boss){c.fillStyle='#251e1a';c.fillRect(b.x-23,b.y-38,46,6);c.fillStyle='#ff693e';c.fillRect(b.x-22,b.y-37,44*b.hp/b.max,4)}
 }
 for(let f of fx){
 f.l-=dt;f.x+=f.dx*dt;f.y+=f.dy*dt;f.dy+=530*dt;c.save();c.globalAlpha=clamp(f.l*3,0,1);c.translate(f.x,f.y);c.rotate(f.l*11)
 if(f.body){let k=f.l*1.9;c.scale(k,f.k==='domino'?k*.36:k);prop(c,f.k,f.v)}
 else{c.fillStyle=f.color;c.fillRect(-3,-2,7,4)}c.restore()
 }
 fx=fx.filter(f=>f.l>0)
 c.save();c.translate(x,y);spinner(c,a,boost?1.2:rpm,1+d.l[0]+d.l[1],t);c.restore()
 if(nearest&&!d.won&&hyp(nearest.x-x,nearest.y-y)>100){
 c.save();c.translate(x,y);c.rotate(Math.atan2(nearest.y-y,nearest.x-x));c.beginPath();c.moveTo(68,0);c.lineTo(52,-9);c.lineTo(52,9);c.closePath();c.strokeStyle='#492511';c.lineWidth=3;c.stroke();c.fillStyle=boss?'#ff6344':'#ffe080';c.fill();c.restore()}
 if(chain>0)label(combo>=8?combo+' 연쇄 ×2':combo+' 연쇄',x,y-65,'#ffdf81')
 c.restore()
 if(drag){let l=Math.max(48,hyp(drag.u,drag.v));c.beginPath();c.arc(drag.x,drag.y,46,0,7);c.fillStyle='#2119134a';c.fill();c.beginPath();c.arc(drag.x+drag.u*42/l,drag.y+drag.v*42/l,19,0,7);c.fillStyle='#ffffffa0';c.fill()}
 $('#area').textContent=names[zone]+'   /   '+(1+d.stage%3)+' 구역'
 $('#cash').textContent='⚙ '+d.coin;$('#note').hidden=t>until
 $('#goal').textContent=d.won?'완료':boss?'태엽차  '+Math.ceil(boss.hp/boss.max*100)+'%':'파괴   '+d.n+' / '+target
 if(!boss&&needed())$('#goal').textContent=d.n+'/'+target+'  ·  '+(d.stage%3===1?'3연쇄+ ':'폭주 ')+d.special+'/'+needed()
 $('#bar').style.width=100*(boss?Math.max(0,boss.hp/boss.max):d.n/target)+'%'
 $('#rev').textContent=boost?'폭주  '+boost.toFixed(1)+'초':'회전력  '+Math.floor(rpm*100)+'%'
 $('#power').style.width=rpm*100+'%'
 buttons.forEach((b,i)=>{let s='<small>'+['충격력','베어링','자동 공방'][i]+' Lv.'+d.l[i]+'</small>⚙ '+cost(i);if(b.innerHTML!==s)b.innerHTML=s;b.classList.toggle('ready',d.coin>=cost(i))})
}
function frame(ms){let dt=Math.min(.065,(ms-last)/1000);last=ms;let count=Math.ceil(dt/.016);for(let i=0;i<count;i++)step(dt/count);draw(dt);requestAnimationFrame(frame)}
requestAnimationFrame(frame)
setInterval(()=>{d.coin+=d.l[2];saveNow()},5000)
