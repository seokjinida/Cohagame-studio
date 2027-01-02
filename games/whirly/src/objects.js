// Original procedural miniatures by Coha Studio. No third-party assets or licenses.
function prop(c,kind,variant=0){
 const v=variant&3,cache=prop.cache??=new Map(),key=kind+v,S=kind==='boss'?132:90
 let bmp=cache.get(key)
 if(!bmp){
  bmp=document.createElement('canvas')
  bmp.width=bmp.height=S*2
  const g=bmp.getContext('2d')
  g.scale(2,2);g.translate(S/2,S/2)
  let seed=v+13
  const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const fill=f=>{g.fillStyle=f;g.fill()},rect=(x,y,w,h,r,f)=>{g.beginPath();g.roundRect(x,y,w,h,r);fill(f)},
   dot=(x,y,w,h,f)=>{g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);fill(f)},
   path=(f,...p)=>{g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();fill(f)},
   grad=(x,y,X,Y,...cols)=>{const a=g.createLinearGradient(x,y,X,Y);cols.forEach((s,i)=>a.addColorStop(i/(cols.length-1),s));return a},
   vert=(...a)=>grad(0,-21,0,21,...a),
   metal=grad(-21,-14,19,19,'#343944','#fcfdfa','#a7afba','#56616a','#f5fbff','#808693'),
   paint=['#bb3323','#147686','#e79917','#39634c'][v],steel='#313741',white='#fff9e9'
  function grain(n,r){
   g.save();g.clip()
   for(let i=0;i<n;i++)rect(R()*r*2-r,R()*r*2-r,R()*1.5+.3,R()*1.8+.3,.2,R()<.5?'#37150426':'#fffde64c')
   g.restore()
  }
  if(kind==='block'||kind==='sugar'){
   const toy=kind==='block'
   rect(-21,-17,42,39,4,toy?grad(-21,0,22,0,'#a55f2f','#e4a061','#94552c','#592e1a'):vert('#deded8','#a5998a'))
   rect(-21,-23,42,38,3,toy?vert('#ffe2ab','#e5b278'):'#fffcec');grain(toy?145:760,23)
   if(toy){
    rect(-19,-21,38,34,2,paint)
    rect(-15,-17,30,26,1,vert('#cf924f','#ffe1a6'));grain(85,18)
    g.font='bold 27px Georgia,serif';g.textAlign='center'
    g.fillStyle='#fffada';g.fillText('ABCD'[v],0,6)
    g.fillStyle=paint;g.fillText('ABCD'[v],0,5)
   }
  }else if(kind==='domino'){
   rect(-18,-9,36,22,3,'#090a0e')
   rect(-18,-13,36,20,3,vert('#afb4bd','#373840','#111214'))
   rect(-17,-12,34,18,2,vert('#55565f','#171820'))
   rect(-.5,-11,1,16,0,'#9b9586')
   for(let j of [-1,1]){
    const n=j<0?[1,2,3,5][v]:[5,4,6,2][v]
    for(let i=0;i<n;i++){
     const x=j*8.6+(i===4||n===1||i===2&&n===3?0:i%2?4:-4),y=-3+(n===6&&i>=4?0:n%2&&i===n-1?0:[-5,5,5,-5][i])
     dot(n===6&&i===4?x-4:x,y,1.75,1.75,white)
    }
   }
  }else if(kind==='pencil'){
   g.rotate(-.62)
   rect(-28,-7,49,14,1,grad(0,-7,0,7,'#ffdd85','#ffbc23','#ff9b13','#8b460d'))
   rect(-28,-7,9,14,2,grad(0,-7,0,7,'#ffc6ac','#ee7b69','#973833'))
   rect(-20,-7,7,14,1,grad(0,-7,0,7,steel,white,'#939ca2',steel))
   path(grad(0,-7,0,7,white,'#c78856'),20,-7,33,0,20,7,18,4,20,0,18,-4)
   path(steel,28,-2.7,34,0,28,2.7)
   rect(-11,-4,28,1,0,'#fff2ac')
  }else if(kind==='eraser'){
   rect(-24,-11,48,26,4,'#b69f90');rect(-24,-15,48,25,4,vert('#fffef9','#eedec9'));grain(100,25)
   rect(-15,-15,29,30,1,'#153449');rect(-15,-15,29,25,1,vert('#3294bc','#184774'))
   for(let i=0;i<3;i++)path(white,-11+i*7,-5,-6+i*7,-5,-3+i*7,0,-8+i*7,0)
  }else if(kind==='cookie'||kind==='stone'){
   const stone=kind==='stone',p=[]
   for(let i=0,N=stone?9:38;i<N;i++){let a=i*Math.PI*2/N,r=20+R()*3;p.push(Math.cos(a)*r,Math.sin(a)*r*.88)}
   g.translate(0,3);path(stone?'#413c39':'#774221',...p);g.translate(0,-5)
   path(stone?grad(-12,-16,16,12,'#dbd5ca','#898a88','#595954'):vert('#ffdc93','#df923d'));grain(360,22)
   if(stone)path('#ffffff38',...p.slice(10),0,-7)
   else for(let i=0;i<10;i++){
    let a=i*2.4,r=5+i*1.3,x=r*Math.cos(a),y=r*Math.sin(a)*.9
    dot(x,y,3,2.7,'#f9c677');dot(x,y-.7,2.8,2.4,'#532918');dot(x-.8,y-1,1.2,.7,'#996041')
   }
  }else if(kind==='nut'||kind==='bolt'){
   const hex=(y,r,f)=>path(f,...[-r,y,-r/2,y-r*.84,r/2,y-r*.84,r,y,r/2,y+r*.84,-r/2,y+r*.84])
   if(kind==='bolt'){
    g.rotate(.65);rect(-8,-13,16,40,2,grad(-8,0,8,0,steel,white,steel))
    for(let y=0;y<26;y+=3)path('#42434b',-8,y,8,y-3,8,y-1,-8,y+1)
    hex(-8,16,steel);hex(-13,16,metal);hex(-13,8,steel)
   }else{
    hex(4,23,steel);hex(2,23,metal);hex(-4,23,'#ebeeef');hex(-4,22,metal)
    dot(0,-3,12,10,'#e7e7dc');dot(0,-4,12,10,vert('#080910','#303235','#b9bec0'));dot(0,-1,10,7,'#281f1b')
   }
  }else if(kind==='pot'){
   dot(0,3,21,20,grad(-21,0,21,0,'#9c4025','#dc7946','#662c1b'))
   dot(0,-4,23,19,'#efa16e');dot(0,-4,19,16,'#452b1e');grain(160,21)
   for(let i=0;i<9;i++){
    g.rotate(2.4);let l=18-i
    path(grad(-6,0,6,0,'#334c16','#91b23f','#30642f'),0,3,-6,-l*.5,0,-l,6,-l*.5)
   }
  }else{
   const lacquer=grad(-28,0,28,0,'#561d16',paint,'#efdfb5',paint,paint,'#40201d')
   for(let i of [-1,1])for(let j of [-1,1]){
    rect(27*i-8,23*j-12,16,25,4,vert('#141517','#45474b','#101116'))
    for(let k=-9;k<=9;k+=4)rect(27*i-7,23*j+k,14,1,0,'#08090b')
   }
   rect(-27,-39,54,80,13,steel);rect(-27,-42,54,78,13,lacquer)
   rect(-25,-42,50,6,3,metal)
   for(let i of [-1,1]){
    dot(i*17,-34,6,5,'#fde795');dot(i*17,-35,4,3,white)
    rect(i*6-2,-36,4,70,0,white)
   }
   rect(-22,-18,44,41,8,metal)
   rect(-20,-16,40,37,7,grad(-11,-12,14,14,'#132637','#7498a3','#172938'))
   rect(-21,-5,42,18,4,lacquer)
   dot(0,4,9,9,steel);dot(0,3,7,7,metal)
   for(let i of [-1,1]){dot(i*8,0,10,10,'#67431c');dot(i*8,-2,10,10,'#fac353');dot(i*8,-2,5,5,'#462815')}
   rect(-24,34,48,6,2,metal)
  }
  const mask=document.createElement('canvas');mask.width=mask.height=S*2;mask.getContext('2d').drawImage(bmp,0,0)
  g.resetTransform();g.clearRect(0,0,S*2,S*2)
  g.shadowBlur=12;g.shadowOffsetX=8;g.shadowOffsetY=12;g.shadowColor='#2813038a';g.drawImage(mask,0,0)
  g.shadowBlur=4;g.shadowOffsetX=2;g.shadowOffsetY=3;g.shadowColor='#200c0190';g.drawImage(mask,0,0)
  cache.set(key,bmp)
 }
 c.drawImage(bmp,-S/2,-S/2,S,S)
}
