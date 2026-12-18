// Salvage harbour • hand-drawn procedural canvas artwork
;(()=>{
function kit(c){
 const grad=(x,y,u,v,...a)=>ramp(c.createLinearGradient(x,y,u,v),a),
 ramp=(g,a)=>{a.forEach((s,i)=>g.addColorStop(i/(a.length-1),s));return g},
 box=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)},
 disc=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()},
 path=p=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])},
 poly=(f,...p)=>{path(p);c.closePath();c.fillStyle=f;c.fill()},
 ln=(f,w,...p)=>{path(p);c.strokeStyle=f;c.lineWidth=w;c.stroke()},
 glow=(x,y,r,...a)=>box(x-r,y-r,2*r,2*r,ramp(c.createRadialGradient(x,y,0,x,y,r),a)),
 metal=(y,h)=>grad(0,y,0,y+h,'#1a1d26','#e0d4bb','#8997a6','#434c5f','#1c2134','#636874'),
 bolt=(x,y,r=2)=>{disc(x,y+.4,r+.45,'#0d1223');disc(x,y,r*.81,'#9197a2');box(x-r*.6,y-r*.64,r,.7,'#ffe9c9')};
 return {grad,ramp,box,disc,poly,ln,glow,metal,bolt}
}
function rng(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
window.drawScene=function(c,stageIndex=0){
 c.save();let R=rng(1017+stageIndex),{grad,box,disc,poly,ln,glow,metal,bolt}=kit(c);
 const sx=439+stageIndex%5*21,sy=211+13*Math.sin(stageIndex);
 box(-15,-20,990,440,grad(0,-10,0,337,'#19263f','#4d506a','#a56562','#fb9360','#ffcb74','#eda17a'));
 glow(sx,sy,290,'#ffeb91','#ffad5577','#ff7e2a00');
 // Windswept layers
 for(let j=0;j<65;j++){
   let x=R()*1150-110,y=R()*229-6,w=34+R()*175,h=(1-y/280)*(2+R()*22);
   c.save();c.translate(x,y);c.rotate(-.05);c.scale(w,h);
   c.globalAlpha=.03+R()*.15;
   let f=grad(0,-1,0,.9,'#2c2137','#40304a','#f29a6c','#ffd69b');
   c.beginPath();c.moveTo(-1,0);
   for(let i=-10;i<=10;i++)c.lineTo(i/10,-(1-Math.abs(i*.1))*(.35+R()));
   for(let i=10;i>=-10;i--)c.lineTo(i/10,(1-Math.abs(i*.1))*R()*.43);
   c.fillStyle=f;c.fill();c.restore()
 }
 glow(sx,sy,118,'#fffcb9','#ffe19193','#ffd28300');disc(sx,sy,30,'#fffbd4');
 for(let i=0;i<65;i++)box(sx-120+R()*148,sy+R()*60-25,R()*112,.3+R()*1.8,'#ffbc6740');
 for(let i=0;i<9;i++){
   let x=494+R()*98,y=132+R()*32;
   ln('#55383bba',1,x-3,y-1,x,y+1,x+4,y-2)
 }
 for(let layer=0;layer<3;layer++){
   let f=['#b56555aa','#854b53ae','#563d51ca'][layer];
   for(let x=-12;x<970;){
     let w=10+R()*28,h=(28+R()**2*119)*(0.43+Math.min(1,Math.abs(x-sx)/250)*.62)*(1-.22*layer),y=333-h;
     box(x,y,w,h+10,f);box(x+w*.2,y-5,w*.54,5,f);box(x+w*.51,y-12,1,12,f);
     box(x+(x<sx?w-4:0),y,4,h,'#ffb87333');
     for(let j=y+6;j<332;j+=5)if(R()<.75)box(x+1,j,w-3,.9,'#f7af7f35');
     for(let j=0;j<h/4;j++)box(x+1+R()*(w-4),y+R()*h,1+R()*2,1,'#ffd89488');
     x+=w+R()*6
   }
 }
 box(-10,233,980,104,grad(0,233,0,337,'#ffb97300','#ffac6950','#ffbe779d'));
 function truss(x,y,X,Y,w,n,f){
   let a=Math.atan2(Y-y,X-x),d=Math.hypot(X-x,Y-y)/n;
   c.save();c.translate(x,y);c.rotate(a);box(0,-w/2,n*d,2,f);box(0,w/2-2,n*d,2,f);
   for(let i=0;i<n;i++)ln(f,1.3,i*d,(i%2-.5)*w,(i+1)*d,(.5-i%2)*w);
   c.restore()
 }
 function crane(x,y,s,f){
   c.save();c.translate(x,y);c.scale(s,Math.abs(s));
   poly(f,-6,4,-56,179,-45,179,7,3);poly(f,5,0,45,179,59,179,14,0);
   truss(-36,120,39,120,11,9,f);truss(-15,50,21,50,9,5,f);
   truss(-77,15,191,-49,14,29,f);truss(-21,4,2,-64,9,8,f);
   ln(f,3,2,-63,34,-13);ln(f,1,-72,10,2,-64,183,-55);ln(f,.7,2,-60,140,-42);
   box(-69,9,35,21,f);box(-13,-4,33,28,f);box(18,4,11,12,f);box(20,5,7,5,'#f6a364aa');
   for(let i=0;i<4;i++)box(-65+8*i,10,1,19,'#ffb46c55');
   box(142,-35,1,83,f);box(148,-36,1,84,f);box(140,47,11,8,f);
   ln(f,2,145,55,145,61,149,63,152,60);disc(2,-65,1.5,'#ff6132');glow(2,-65,7,'#ff592c80','#ff390000');
   c.restore()
 }
 crane(760,237,-.61,'#744352af');crane(176,195,.84,'#533647db');crane(876,160,-1.04,'#413446dc');
 function stack(x,y,w){
   let f='#393047';
   poly(f,x-w,y,x+w,y,x+1.44*w,344,x-w*1.44,344);box(x-w,y,w*.37,338-y,'#cf745749');
   for(let i=y;i<320;i+=24){box(x-w*1.5,i,w*3,2,'#31293d');box(x-w*.94,i+1,w*1.9,5,'#d16b5536')}
   box(x-w*1.4,y-4,w*2.8,1,f);box(x+w,y-4,1,6,f);
   glow(x,y-4,10,'#ff4c21','#ff4a1100');disc(x,y-4,1.6,'#ffac63');
   for(let i=0;i<45;i++){let r=6+i*.52;glow(x+i*2.7,y-8-i*1.72+Math.sin(i*.26)*4,r,'#382b4032','#46364b00')}
 }
 stack(43,140,9);stack(84,192,6);stack(581,209,6);stack(606,230,5);
 for(let x=-10;x<970;){
   let w=16+R()*45,h=10+R()*32,y=343-h;
   if(Math.abs(x-sx)>121){
     box(x,y,w,h,'#362f43');box(x,y,w,1,'#ffb365aa');box(x+3,y-5,w/3,6,'#362f43');
     for(let j=4;j<w-5;j+=6)box(x+j,y+5,4,3,R()>.6?'#ffc477':'#8e5662');
     if(R()<.6){ln('#312d40',4,x+5,y,x+5,y-13,x+w-5,y-13,x+w-5,y);ln('#f2946277',1,x+5,y-15,x+w-5,y-15)}
   }
   x+=w-1
 }
 glow(sx,sy,223,'#fff4b636','#ffad5542','#f9762600');
 box(-8,336,976,77,grad(0,336,0,402,'#975a58','#544255','#222c40'));
 for(let i=0;i<1050;i++){
   let x=R()*960,y=337+R()*61,v=Math.abs(sx-x)<R()*85;
   box(x,y,2+R()*24,.25+R(),v?'#ffcb7999':R()<.5?'#ffc29030':'#231b3550')
 }
 for(let x=-5;x<960;x+=87){
   box(x,373,6,37,'#242639');box(x,373,6,1,'#cc8058');
   c.beginPath();c.moveTo(x,378);c.quadraticCurveTo(x+43,391,x+87,378);c.lineWidth=1.5;c.strokeStyle='#242639';c.stroke()
 }
 for(let x of [-10,760]){
   for(let y of [386,397]){
     box(x,y,209,10,metal(y,10));for(let j=0;j<6;j++)box(x+32*j,y-1,4,12,'#1e2333')
   }
 }
 for(let i=0;i<750;i++){
   let x=R()*959,h=R()*8+(x<250||x>767?R()*15:1);
   poly(R()>.55?'#252638':'#302d3f',x,413,x+R()*9,413-h,x+R()*17,413)
 }
 box(-16,412,992,86,grad(0,412,0,480,'#52515c','#222737','#111627','#0c101b'));
 for(let i=0;i<920;i++)box(R()*960,412+R()*65,R()*5,R()*1.6,R()>.5?'#080e2080':'#ccbaa41c');
 box(-16,412,992,2,'#f0bb78');box(-16,417,992,3,'#121625');
 for(let x=-40;x<960;x+=103){
   box(x,412,2,68,'#090d18');box(x+2,414,1,66,'#b8b4ab44');
   bolt(x+10,427,2.6);bolt(x+94,427,2.6);
   for(let j=0;j<5;j++)poly('#ba7635',x+25+j*11,432,x+29+j*11,423,x+35+j*11,423,x+31+j*11,432)
 }
 for(let i=0;i<24000;i++)box(R()*960,R()*480,1+R()*1.3,.65,R()>.5?'#fffce90d':'#0b112510');
 box(0,0,960,480,grad(0,0,960,0,'#10133162','#10133100','#10133100','#10133100','#10133172'));
 c.restore()
};
window.drawBlock=function(c,b){
 let {x,y,w,h,k,hp,max,angle}=b;if(!(w>0&&h>0))return;
 c.save();c.translate(x,y);c.rotate(angle||0);c.translate(-w/2,-h/2);
 const {grad,box,disc,poly,ln,glow,metal,bolt}=kit(c),R=rng(w*104+h*333);
 const dark='#101421',a=w/2,d=h/2;
 const f=({wood:['#f2b762','#9b5528','#653417'],brick:['#ec8051','#ac472d','#652e28'],steel:['#9db5c9','#647994','#36435c'],glass:['#adeef7','#3bb9d3','#1d637e'],concrete:['#d8c6ac','#aca093','#746959'],tnt:['#fe6243','#d71e14','#780e15'],core:['#ffbe36','#a1580e','#49290d']})[k]||['#ccc','#888','#555'];
 if(k==='core')glow(a,d,Math.max(w,h)*1.02,'#ffe856cc','#ffb71257','#ffc52300');
 box(0,0,w,h,dark);c.beginPath();c.rect(.85,.85,w-1.7,h-1.7);c.clip();
 box(0,0,w,h,grad(0,0,w*.22,h,...f));
 if(k==='wood'){
   for(let j=1;j<h;j+=10){
     box(0,j,w,1,'#391817ad');box(0,j+1,w,.8,'#ffcd798c');
     for(let i=0;i<10;i++){let u=R()*w;box(u,j+2+R()*7,R()*w*.48,.55,i%2?'#ffd078a1':'#4d1c19aa')}
   }
   for(let u of [3,w-6]){box(u,0,3,h,'#3e3837');bolt(u+1.5,d,1.6)}
 }else if(k==='brick'){
   let H=h/Math.max(1,Math.round(h/10));
   for(let j=0;j<h-.5;j+=H){
     box(0,j,w,1.4,'#643027');box(0,j+1.4,w,.7,'#ffc586');
     for(let i=Math.round(j/H)%2?8:17;i<w;i+=18){box(i,j,1.3,H,'#572d28');box(i+1.3,j+1,.8,H-2,'#ffc789');box(i+2,j+2,16,H-2,R()<.5?'#682d2326':'#ffb1771f')}
   }
 }else if(k==='steel'){
   box(0,2,w,h-4,grad(0,0,0,h,'#22324c','#546b82','#223047'));
   for(let i=0;i<w;i+=36)ln('#192638c4',3,i,h-3,i+18,3,i+36,h-3);
   for(let j of [0,h-4])box(0,j,w,4,metal(j,4));
   for(let u of [1,w-7]){box(u,1,6,h-2,f[1]);bolt(u+3,4,1.65);bolt(u+3,h-4,1.65)}
 }else if(k==='glass'){
   for(let i=4;i<w+h;i+=28){poly('#e6fffe6e',i,0,i+7,0,i+7-h*.63,h,i-h*.63,h);ln('#fff9',.9,i+10,0,i+10-h*.63,h)}
   ln('#ddffffcc',1.3,3,h-3,3,3,w-3,3);ln('#103a62aa',1,w-3,3,w-3,h-3,3,h-3)
 }else if(k==='core'){
   let r=Math.min(a,d);
   box(3,3,w-6,h-6,'#2c211f');for(let i=5;i<w-3;i+=5)box(i,4,1.8,h-8,'#695038');
   for(let i=0;i<4;i++){c.save();c.translate(a,d);c.rotate(i*Math.PI/2);poly('#f5a524',-r+3,-r+3,-r*.35,-r+3,-r+3,-r*.35);c.restore()}
   glow(a,d,r*1.35,'#fff9af','#ffba19dc','#ff840000');
   for(let [z,v] of [[.93,'#312111'],[.81,'#ffe673'],[.6,'#9f4a07'],[.45,'#fffde0']])poly(v,a,d-r*z,a+r*z,d,a,d+r*z,a-r*z,d);
 }else if(k==='tnt'){
   for(let i=0;i<w;i+=7)box(i,0,2,h,'#55000c85');
   for(let j of [2,h-5])box(0,j,w,3,'#211826');
   box(1,h*.25,w-2,h*.5,'#b9080d');c.fillStyle='#fff6d7';c.font='bold '+Math.min(w*.45,h*.53)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('TNT',a,d+.6,w-3);
 }else{
   for(let i=0;i<4;i++)disc(i%2?4:w-4,i<2?4:h-4,1.25,'#322f37aa');
   for(let i=0;i<14;i++){let u=R()*w,v=R()*h;poly('#40372c40',u,v,u+R()*4,v-1,u+1,v+2)}
 }
 if(k==='brick'||k==='concrete'||k==='wood')for(let i=0;i<Math.min(68,w*h/19);i++)box(R()*w,R()*h,R()*2+.4,.95,R()<.5?'#21101966':'#ffebd759');
 ln('#1114298f',3,w-1,1,w-1,h-1,1,h-1);ln(k==='glass'?'#ecffff':'#ffdfadb0',1.5,1,h-2,1,1,w-1,1);
 if(hp<max){
   let m=1-hp/max;
   for(let i=0;i<Math.ceil(m*5);i++){
     let p=[a,d],q=Math.PI*.46*i+.5;
     for(let j=1;j<=4;j++)p.push(a+Math.cos(q)*a*j*.33+(R()-.5)*4,d+Math.sin(q)*d*j*.33+(R()-.5)*4);
     ln('#fff1d199',2,...p);ln('#171726',1.4,...p.map(v=>v+.6))
   }
   disc(a,d,1+m*2,dark)
 }
 c.restore()
};
window.drawLauncher=function(c,angle=30,type='iron',pull=0){
 c.save();c.translate(124,332);
 const {grad,box,disc,poly,ln,glow,metal,bolt}=kit(c),ink='#0f1523',gold='#ffb138',light=type==='blast'?'#ff4d25':type==='drill'?'#56f3ff':'#ffb532';
 box(-63,67,126,13,metal(67,13));box(-61,69,122,8,ink);
 for(let i=-57;i<60;i+=8)poly('#697184',i,69,i+5,69,i+3,76,i-2,76);
 poly(ink,-55,66,-45,52,36,52,54,66);
 poly('#9e571d',-47,64,-40,55,35,55,46,64);box(-44,55,83,2,gold);
 for(let i=-36;i<38;i+=11)poly(ink,i,57,i+6,57,i+1,64,i-5,64);
 for(let side of [-1,1]){
   c.save();c.translate(38*side,53);c.rotate(-side*.56);
   box(-6,-58,12,60,ink);box(-3,-58,6,48,grad(-3,0,3,0,'#586072','#f8ecd6','#6f7a8a'));
   box(-7,-34,14,36,grad(-7,0,7,0,'#492b1f','#d2731f','#ffc147','#a95719','#321c1b'));
   for(let j of [-34,-29,-7])box(-8,j,16,4,metal(j,4));
   c.restore()
 }
 poly(ink,-22,54,-18,-1,18,-1,25,54);box(-14,0,28,52,metal(0,55));
 for(let i=0;i<3;i++)box(-10,32+6*i,20,3,ink);
 c.rotate(-angle*Math.PI/180);
 let L=-46-12*pull;
 box(L,-19,58,38,ink);box(L+2,-17,55,34,metal(-17,34));
 for(let i=L-3;i<-16;i+=7){box(i,-18,4,36,ink);box(i,-16,1,30,'#677088')}
 for(let j of [-1,1]){
   c.save();c.scale(1,j);poly(ink,-27,11,23,11,32,17,32,23,-22,23,-32,17);
   poly(grad(0,12,0,23,'#fff2b4','#eda12e','#804313'),-25,13,22,13,29,18,29,21,-21,21,-29,17);
   box(-20,15,32,3,ink);box(-20,15,4+28*pull,3,light);bolt(21,17,2.2);c.restore()
 }
 disc(0,0,18,ink);disc(0,0,15,metal(-15,30));disc(0,0,12,ink);disc(0,0,7,light);
 glow(0,0,23,light+'8a',light+'00');
 c.restore()
};
window.drawBall=function(c,x,y,r,type='iron',angle=0){
 if(!(r>0))return;
 c.save();c.translate(x,y);c.rotate(angle);c.scale(r/20,r/20);
 const {ramp,box,disc,poly,ln,glow,metal,bolt}=kit(c),ink='#0d1422',accent=type==='blast'?'#ff3512':type==='drill'?'#58efff':'#ffb735';
 glow(0,0,30,accent+'57',accent+'00');
 if(type==='drill'){
   poly(ink,-19,-14,1,-14,24,0,1,14,-19,14);poly(metal(-12,24),-17,-12,1,-12,21,0,1,12,-17,12);
   for(let i=0;i<4;i++){let u=i*7-12,h=12-i*2;ln(ink,3,u,-h,u-5,h);ln('#d8eff9',1,u+2,-h,u-3,h)}
   box(-16,-10,3,20,accent)
 }else{
   disc(0,0,20,ink);disc(0,0,18.5,ramp(c.createRadialGradient(-8,-11,1,-3,-5,25),['#fffad5','#9aa8b8','#465369','#141925','#435271']));
   for(let i=0;i<8;i++){c.rotate(Math.PI/4);bolt(0,-14.7,1.9)}
   if(type==='blast'){
     disc(0,0,12,ink);disc(0,0,10,'#b5230f');glow(0,0,16,'#fff4af','#ff390bcc','#ff290000');
     poly('#fff4b8',1,-8,-5,1,-1,1,-2,8,5,-2,1,-2)
   }else{
     c.rotate(-.37);box(-18,-5,36,10,ink);box(-17,-3.5,34,7,accent);
     for(let i=-11;i<15;i+=8)poly(ink,i,-4,i+4,-4,i,4,i-4,4)
   }
 }
 c.restore()
};
})();
