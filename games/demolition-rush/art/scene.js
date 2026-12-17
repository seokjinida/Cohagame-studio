// 철거왕 · vector scenery, 390 × 844
function drawScene(c){
  c.save();
  const box=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)},
  dot=(x,y,r,k)=>{c.fillStyle=k;c.beginPath();c.arc(x,y,r,0,7);c.fill()},
  line=(x,y,X,Y,w,k)=>{c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()};
  let sky=c.createLinearGradient(0,0,0,566);
  sky.addColorStop(0,'#54cfdf');sky.addColorStop(.67,'#aeefe8');sky.addColorStop(1,'#fff2c4');
  box(-20,-20,430,694,sky);
  for(const [r,k] of [[75,'#fffbd633'],[55,'#fffbd655'],[40,'#fffbe6']])dot(301,178,r,k);
  for(const [x,y,s] of [[-26,207,1.22],[237,241,.8],[111,294,.45],[338,352,.77],[-34,392,.9]]){
    c.save();c.translate(x,y);c.scale(s,s);
    for(const [X,R] of [[0,10],[25,24],[61,34],[96,19],[118,9]]){
      dot(X,-R*.36,R,'#fffbe6');box(X-R,0,R*2,7,'#fffbe6')
    }
    box(-21,7,159,4,'#fffbe6');box(70,19,71,3,'#ffffff94');c.restore()
  }
  for(const [x,y,s] of [[165,178,1],[188,165,.67],[154,160,.6]]){
    c.beginPath();c.moveTo(x-s*8,y);c.quadraticCurveTo(x-3*s,y,x,y+4*s);c.quadraticCurveTo(x+3*s,y,x+8*s,y);c.strokeStyle='#489fae';c.lineWidth=1.8*s;c.stroke()
  }
  for(let i=0;i<23;i++){
    let x=i*19-13,y=432+Math.sin(i*33)*43;
    box(x,y,20,650-y,'#b2dfdc');box(x+5,y-7,9,9,'#b2dfdc')
  }
  // Lattice crane
  c.save();c.globalAlpha=.77;
  let t='#f29949',u='#d97846';
  for(let i=0;i<14;i++){
    let y=318+16*i;line(72,y,87,y+16,2,t);line(87,y,72,y+16,2,t);box(72,y,15,2,u);
  }
  box(71,300,4,246,t);box(85,300,4,246,t);
  line(14,303,80,267,1.8,u);line(80,267,213,303,1.8,u);
  line(70,303,80,265,4,t);line(90,303,80,265,4,t);
  for(let i=0;i<26;i++)line(6+i*9,303+i%2*11,15+i*9,314-i%2*11,2,t);
  box(5,301,235,4,t);box(5,313,235,4,u);box(7,307,36,17,'#7599a8');
  box(88,310,22,23,t);box(92,313,15,11,'#5389a0');box(98,313,2,11,'#ffbd71');
  box(154,315,14,6,u);box(157,321,1,46,'#618795');box(164,321,1,46,'#618795');
  box(155,365,12,10,t);c.beginPath();c.arc(161,379,5,-1.6,2.9);c.strokeStyle='#648897';c.lineWidth=2;c.stroke();
  c.restore();
  for(let i=0;i<13;i++){
    let x=i*35-18,y=491+Math.cos(i*4)*52;
    box(x+9,y-10,18,11,'#92c9d2');box(x+14,y-24,2,15,'#92c9d2');
    box(x,y,37,650-y,'#96ccd3');box(x+26,y,11,650-y,'#81bdcc');box(x,y,27,3,'#d8f3e4');
    for(let Y=y+10;Y<582;Y+=13)for(let j=0;j<3;j++)box(x+4+j*7,Y,4,7,'#78b6c7')
  }
  box(-10,581,410,69,'#70aabb');
  for(let i=0;i<28;i++){
    let x=i*16-15,y=585+Math.sin(i*27)*12;
    dot(x,y,20,'#87c8a6');dot(x+4,y+9,17,'#5eb5a1');dot(x+10,y+24,19,'#469e98')
  }
  box(-10,616,410,34,'#62889b');box(-10,612,410,5,'#b4d4d4');
  for(let i=0;i<14;i++){box(i*31,614,3,36,'#4a7388');box(i*31+3,615,2,35,'#92b4be')}
  box(-20,650,430,220,'#14283f');box(-20,650,430,18,'#42556b');box(-20,650,430,4,'#fae1a1');
  for(let i=0;i<17;i++)line(i*26,667,i*26+9,655,9,'#f6ac38');
  box(-20,668,430,5,'#0d2036');
  for(let i=0;i<19;i++){box(i*23,674,22,7+i%4*4,'#203850');dot(i*23+10,679,2,'#496077')}
  c.restore()
}
function drawBall(c,x,y,r,angle=0){
  c.save();c.translate(x,y);c.scale(r/24,r/24);
  const orb=(x,y,r,k)=>{c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=k;c.fill()};
  orb(0,0,24,'#101b32');
  let m=c.createRadialGradient(-10,-13,1,-5,-8,30);
  ['#edf5ff','#8098b3','#445977','#1f304c','#0b1427','#4d718d'].forEach((k,i)=>m.addColorStop(i/5,k));
  orb(0,0,21.8,m);c.clip();c.rotate(angle-.36);
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);orb(0,-17,2.5,'#13263c');orb(0,-17.3,1.8,'#839bb0');orb(-.5,-18,.75,'#e8ffff')
  }
  c.fillStyle='#13203a';c.fillRect(-24,-6,48,13);
  let g=c.createLinearGradient(-22,0,22,0);['#b66b18','#fff49e','#ffd32d','#ffae19','#b05512'].forEach((k,i)=>g.addColorStop(i/4,k));
  c.fillStyle=g;c.fillRect(-24,-4,48,9);c.fillStyle='#fff6b2';c.fillRect(-24,-4,48,1.4);
  c.restore()
}
function drawBlock(c,x,y,w,h,kind){
  if(!(w>0&&h>0))return;
  c.save();c.translate(x-w/2,y-h/2);
  const box=(a,b,d,e,k)=>{c.fillStyle=k;c.fillRect(a,b,d,e)},
  p=({glass:['#166783','#bffff8','#43dbea','#198ab4'],brick:['#823f39','#ffc47e','#ff8752','#ce503a'],steel:['#324760','#e0edf4','#96acbf','#58748e'],weak:['#613417','#fff2a2','#ffd635','#f28a19']})[kind]||['#324760','#e0edf4','#96acbf','#58748e'];
  let d=Math.min(1.4,w/5,h/5);
  c.beginPath();c.roundRect(d/2,d/2,w-d,h-d,Math.min(3,w/5,h/5));
  c.fillStyle=p[2];c.fill();c.strokeStyle=p[0];c.lineWidth=d;c.stroke();c.clip();
  if(kind==='glass'){
    box(1,1,w/2,h,'#92fff544');
    c.save();c.transform(1,0,-.53,1,0,0);
    for(let i=-8;i<w+h;i+=27){box(i,0,7,h,'#e5ffff9a');box(i+9,0,2,h,'#fff9')}
    c.restore()
  }else if(kind==='weak'){
    c.save();if(h>w){c.translate(w,0);c.rotate(Math.PI/2)}
    const a=Math.max(w,h),b=Math.min(w,h),q=Math.max(5,Math.min(10,b*.55));
    c.transform(1,0,-.63,1,0,0);
    for(let i=3;i<a+b;i+=2*q)box(i,0,q,b,'#262735');
    c.restore()
  }else if(kind==='brick'){
    for(let j=0;j<h/12;j++){
      if(j){box(0,j*12,w,1.5,'#ae4b39');box(0,j*12+1.5,w,1,'#ffbb77')}
      for(let i=10+12*(j%2);i<w;i+=24)box(i,j*12,1.5,12,'#b6573f')
    }
  }else{
    box(3,3,w-6,h-6,'#506987');box(4,4,w-8,h-8,'#7e95ac');
    if(w>10&&h>10)for(let a of [4,w-4])for(let b of [4,h-4]){box(a-1.5,b-1,3,3,p[0]);box(a-1,b-1.4,2,2,p[1])}
  }
  box(0,0,w,2.6,p[1]);box(0,0,1.7,h,'#ffffff77');box(0,h-2.8,w,3,p[3]);box(w-2,1,2,h,'#101c3044');
  c.lineWidth=d;c.strokeStyle=p[0];c.stroke();c.restore()
}
