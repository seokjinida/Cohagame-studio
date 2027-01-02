// Forge Valley. X and Z denote map coordinates, with north toward negative Z.
function forgeTerrain(T,scene){
 const PI=Math.PI,TAU=PI*2,{sin,cos}=Math
 let seed=10467
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const range=(a,b)=>a+(b-a)*rand(),pick=a=>a[Math.floor(rand()*a.length)]
 scene.background=new T.Color('#63c2d6')
 const sun=new T.DirectionalLight(0xfff4db,2.04),rim=new T.DirectionalLight(0xbcecff,.75)
 sun.position.set(-7,13,4);rim.position.set(4,6,-8)
 scene.add(sun,rim,new T.HemisphereLight(0xfffcf6,0xdddfec,1.76))
 const biomes=[
  ['#85c969','#a0d86f','#e8c487','#4caf58','#178064','#ffe980','#637e71','#41f5f2'],
  ['#d48c52','#eda655','#f5ce91','#ef722e','#b6402a','#ffdf46','#8e6054','#78faba'],
  ['#8577c0','#9b88cc','#cab0cd','#6255ab','#413977','#ffaafe','#55527e','#ff81ee']
 ]
 const steel='#334764',ink='#1e2c47',iron='#677f99',trim='#ffde99',orange='#ff8530',hot='#fff483',teal='#68ffe4'
 const zone=z=>biomes[z<-35?2:z<-19?1:0]
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=2560
 const c=canvas.getContext('2d');c.scale(40,40);c.translate(12.8,55)
 function oval(x,z,w,d,color,a=0){
  c.beginPath();c.ellipse(x,z,w/2,d/2,a,0,TAU);c.fillStyle=color;c.fill()
 }
 function shade(x,z,w,d){
  oval(x+.22,z-.17,w*1.25,d*1.05,'#14254326',-.38)
  oval(x,z,w*.9,d*.81,'#18284042')
 }
 function path(points,w,col){
  c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round'
  c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.stroke()
 }
 for(let j=0;j<3;j++){
  const [base,leaf,dirt]=biomes[j],north=[-19,-35,-55][j],south=[9,-19,-35][j]
  c.save();c.beginPath();c.rect(-13,north,26,south-north);c.clip()
  c.fillStyle=base;c.fillRect(-13,north,26,south-north)
  for(let i=0;i<260;i++)oval(range(-12,12),range(north,south),range(.5,4),range(.35,2),leaf+'88',range(-.3,.3))
  const route=[0,south+2,0,south-1,.52,south-6,-.42,north+6,0,north+2,0,north-2]
  path(route,4.25,'#633b4322');path(route,3.98,dirt)
  if(!j){
   for(const w of [6.6,6.1])path([-7,.8,-4,2.55,0,3.2,4,2.55,7,.8],w,w>6.2?'#68433a22':dirt)
  }
  for(let i=0;i<700;i++){
   let z=range(north,south),x=range(-12,12)
   oval(x,z,range(.07,.6),range(.04,.21),pick(['#42254613','#ffffff31','#fff4bb4f']))
   if(Math.abs(x)>2.6&&z<-3&&rand()>.58){
    path([x-.11,z-.05,x,z+.05,x+.08,z-.1],.045,'#33334d25')
   }
  }
  for(let z=north+.7;z<south-1;z+=3.4){
   if(z>-3)continue
   for(const s of [-1,1]){
    const x=s*1.24
    path([x,z,x,z+.54],.13,'#89534730')
    path([x+.25*s,z,x+.25*s,z+.54],.06,'#89534730')
   }
  }
  c.restore()
 }
 for(let z=-6;z>-52;z-=8)for(let i=0;i<2;i++)
  path([-.6,z+.46*i,0,z-.32+.46*i,.6,z+.46*i],.16,'#fff9d1b0')
 // Inlaid brass collection target.
 for(const [r,color] of [[3.25,'#976649'],[3.14,trim],[3,'#98867a'],[2.86,'#d3b697']])oval(0,2,r*2,r*2,color)
 for(let i=0;i<12;i++){
  c.save();c.translate(0,2);c.rotate(i*PI/6)
  path([-.27,-2.83,0,-2.54,.27,-2.83],.11,'#fff4bb')
  c.restore()
 }
 for(let s of [-1,1])for(let k=0;k<3;k++)path([s*(.45+k*.34),1.6,s*(.45+k*.34),2.4],.14,'#85584555')
 const shape={block:new T.BoxGeometry(),stone:new T.DodecahedronGeometry(.5),pine:new T.ConeGeometry(.5,1,7),pillar:new T.CylinderGeometry(.5,.42,1,7),gem:new T.OctahedronGeometry(.5),disc:new T.CylinderGeometry(.5,.5,1,32),band:new T.RingGeometry(.44,.5,48).rotateX(-PI/2)}
 const skin=new T.MeshLambertMaterial({flatShading:true}),bright=new T.MeshBasicMaterial()
 const temp=new T.Object3D(),color=new T.Color(),fixed={},live={}
 let batch=fixed
 function put(kind,x,y,z,w,h,d,col,a=0,tilt=0,lit=false){
  const key=kind+(lit?'L':'')
  let m=batch[key]
  if(!m){
   m=new T.InstancedMesh(shape[kind],lit?bright:skin,batch===live?128:1400)
   m.frustumCulled=false;m.count=0;scene.add(m);batch[key]=m
  }
  temp.position.set(x,y,z);temp.rotation.set(0,a,tilt,'YXZ');temp.scale.set(w,h,d);temp.updateMatrix()
  m.setMatrixAt(m.count,temp.matrix);m.setColorAt(m.count++,color.set(col))
 }
 const box=(...args)=>put('block',...args),rock=(...args)=>put('stone',...args)
 function tree(x,z,h,p){
  shade(x,z,h*.86,h*.57)
  box(x,h*.25,z,.31,h*.5,.31,'#7b4b38')
  if(p===biomes[1]||rand()<.29){
   rock(x,h*.55,z,h*.74,h*.62,h*.72,p[4])
   rock(x-.12,h*.73,z+.04,h*.68,h*.58,h*.59,p[3],.38)
   rock(x+.21,h*.89,z-.08,h*.43,h*.3,h*.41,p[5],.59)
  }else for(let i=0;i<3;i++)put('pine',x,h*(.43+.2*i),z,h*(.84-i*.16),h*.59,h*(.84-i*.16),[p[4],p[3],p===biomes[2]?'#ad99f6':'#8bd849'][i],i*.24)
 }
 // The valley hangs above a turquoise sea.
 for(let s of [-1,1]){
  for(let i=0;i<45;i++){
   const z=7.6-1.38*i,p=zone(z),x=s*range(11.9,12.46),h=range(.06,.46)
   put('pillar',x,-2.2+h,z,2.58,4.4,2.47,p[6],i)
   put('pillar',x,h,z,2.6,.4,2.51,p[0],i)
   if(rand()<.63)tree(x,z,range(1.7,3.25),p)
   else for(let q=-1;q<=1;q++)put('gem',x+q*.43,h+.54,z+q*.23,.56,q?1.55:2.21,.68,p[7],.5,-q*.37)
  }
 }
 for(let i=0;i<18;i++){
  let x=-11.9+i*1.4
  for(const z of [-54.1,8.05]){
   put('pillar',x,-2.28,z,2.63,4.91,2.5,zone(z)[6],i)
   if(i%3)tree(x,z,range(1.65,2.8),zone(z))
  }
 }
 for(let i=0;i<130;i++){
  const z=range(-66,23),x=range(-22,22)
  if(Math.abs(x)<12&&z>-54&&z<8)continue
  box(x,-4,z,range(.7,3.8),.08,.11,pick(['#9ce5dc','#bfeee2','#5bb3cc']))
  if(rand()<.32&&Math.abs(z-12)>2)rock(x,-4,z,range(1.1,3),range(1,3),range(.9,2.1),'#52738b')
 }
 for(let i=0;i<85;i++){
  const z=range(-52,6),x=(rand()<.5?-1:1)*range(9.95,11),p=zone(z)
  shade(x,z,.67,.56)
  rock(x,.1,z,.64,.52,.55,p[6],i)
  rock(x+.32,.07,z+.26,.34,.29,.3,p[1])
  for(const q of [-1,1])put('pine',x-.28+q*.1,.19,z,.22,.47,.28,p[3],0,q*.33)
  if(i%2)rock(x-.36,.38,z,.22,.21,.22,p[5])
 }
 // Side trails connect the old treasure cairns.
 for(const s of [-1,1])for(const z of [-8,-14,-24,-30,-40,-46]){
  const p=zone(z),x=8*s
  path([1.75*s,z-.8,4.5*s,z+.36,x,z],1.26,p[2]+'77')
  for(let j=0;j<5;j++)oval((3.4+j*.88)*s,z+sin(j)*.25,.54,.4,'#fff4dc75')
  oval(x,z,3.65,3.65,p[6]+'80')
  oval(x,z,3,3,p[2])
  for(let j=0;j<10;j++){
   const a=j*TAU/10
   box(x+sin(a)*1.55,.063,z+cos(a)*1.55,.74,.13,.28,j%5?p[6]:trim,a)
  }
 }
 for(const z of [-11,-27,-43])for(const s of [-1,1]){
  const x=8.5*s,p=zone(z)
  if(s<0){
   for(const [w,d,col] of [[5.5,3.75,p[2]],[5.1,3.4,p[4]],[4.9,3.13,z===-11?'#49cbcb':z===-27?'#a44e39':'#573883'],[3.92,2.45,z===-11?'#319ec4':z===-27?'#c46739':'#43286c']])oval(x,z,w,d,col)
   for(let j=0;j<13;j++){
    const a=j*TAU/13
    if(z===-11){
     oval(x+range(-1.8,1.8),z+range(-1,1),.52,.09,'#aafef9')
     if(j%2)rock(x+cos(a)*2.44,.12,z+sin(a)*1.56,.81,.65,.58,p[6],a)
     else put('disc',x+cos(a)*1.45,.03,z+sin(a),.45,.034,.42,p[3])
    }else if(z===-27){
     const u=(j-6)*.3
     if(j%2===0)for(const q of [-1,1])put('pine',x+u,.35,z+q*.63,.24,1.03,.26,'#ffe0a7',PI*.5,-q*.65)
     box(x+u,.11,z,.28,.22,.32,'#ffddab')
    }else put('gem',x+cos(a)*2.12,.46,z+sin(a)*1.38,.63,.94+rand(),.63,j%2?teal:p[7],a,.27)
   }
  }else if(z===-11){
   shade(x,z,3,2)
   put('pillar',x,.82,z,1.77,1.7,1.81,'#ffda90')
   put('pine',x,2.18,z,2.14,1.21,2.11,'#d1512e')
   box(x,.44,z+.79,.55,.85,.14,'#70362f')
  }else if(z===-27){
   for(let j=0;j<4;j++){
    const a=x+j*.73-1.1,h=range(.7,2.24)
    shade(a,z,1.6,1.4)
    put('pillar',a,h*.5,z,1.1,h,1.13,'#b65436')
    put('pillar',a,h*.78,z,1.09,.22,1.18,'#ef9251')
    put('pillar',a,h,z,1.31,.27,1.39,'#ffc278')
   }
  }else{
   for(const q of [-1,1]){
    shade(x+q,z,1.4,1.2)
    box(x+q,.84,z,.71,1.68,.7,steel)
    box(x+q,1.57,z,.81,.27,.81,trim)
    box(x+q,.81,z+.357,.21,.97,.04,teal,0,0,true)
   }
   box(x,1.95,z,3.41,.5,.96,ink)
   put('gem',x,1.93,z+.54,.65,.9,.27,p[7])
  }
 }
 // Base. Cart tracks, timber roof, stationary loading bays.
 const pads=[[-5,3,'#ff853b'],[0,5,'#50e6fd'],[5,3,'#b3ef56']]
 for(const [x,z,col] of pads){
  shade(x,z,3.39,3.35)
  for(const [r,color] of [[3.26,ink],[3.04,col],[2.76,steel],[2.41,iron]])oval(x,z,r,r,color)
  for(let i=0;i<8;i++){
   const a=i*PI/4
   box(x+1.46*sin(a),.036,z+1.46*cos(a),.31,.074,.18,trim,a)
  }
 }
 shade(-8.55,0,3.85,3.8)
 box(-8.55,.67,0,2.8,1.36,2.25,'#b56437')
 for(const s of [-1,1]){
  box(-8.55+s*1.25,.77,1.13,.26,1.56,.25,trim)
  box(-8.55+s*.58,.69,1.17,.73,1.26,.12,ink)
  for(let j=0;j<5;j++)box(-8.55+s*.86,1.79,-1.33+j*.66,1.99,.25,.65,j%2?'#138297':'#37acc0',0,-s*.5)
 }
 box(-8.55,2.26,0,.26,.27,3.33,trim)
 for(const x of [-9.7,-8.65,-7.68]){
  box(x,.42,2.31,.93,.85,.92,'#bd743a')
  box(x,.42,2.78,1,.12,.04,trim,0,.64)
  for(const s of [-1,1])box(x+s*.37,.44,2.31,.1,.9,.95,'#864227')
 }
 shade(8.21,.35,3.22,3.54)
 for(const [w,y,h,col] of [[3,.29,.58,ink],[2.82,.73,.52,iron],[2.62,1.12,.29,orange],[2.4,1.43,.32,steel],[2.12,1.64,.14,hot],[1.74,1.74,.11,orange]])
  put('disc',8.21,y,.35,w,h,w,col)
 for(let j=0;j<10;j++){
  const a=j*PI/5
  box(8.21+1.18*sin(a),1.71,.35+1.18*cos(a),.6,.36,.36,iron,a)
 }
 for(const x of [7.26,9.12]){
  put('disc',x,1.33,-.94,.72,2.66,.72,steel)
  put('disc',x,2.62,-.94,.91,.31,.91,orange)
  put('disc',x,2.79,-.94,.67,.06,.67,ink)
 }
 box(4.68,.13,.35,4.63,.26,1.37,ink)
 for(const s of [-1,1])box(4.68,.24,.35+.67*s,4.65,.24,.14,orange)
 for(const z of [-19,-35]){
  path([-11.6,z,11.6,z],.89,steel)
  for(let i=-11;i<=11;i++)box(i,.045,z,.52,.087,.79,'#ffbe36',.32)
  for(const x of [-10.6,-3.24,3.24,10.6]){
   shade(x,z,1.47,1.45)
   box(x,.63,z,1.11,1.26,1.07,steel)
   box(x,1.24,z,1.21,.23,1.15,orange)
   box(x,1.51,z,.93,.36,.88,ink)
  }
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
 const plane=new T.PlaneGeometry(22.6,60.6).rotateX(-PI/2),uv=plane.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,(1.5+uv.getX(i)*22.6)/25.6,(1.7+uv.getY(i)*60.6)/64)
 const ground=new T.Mesh(plane,new T.MeshBasicMaterial({map:texture}))
 ground.position.z=-23;scene.add(ground)
 batch=live
 return function update(r,d,t){
  for(const m of Object.values(live))m.count=0
  for(const z of [-19,-35]){
   const locked=r.gate>=z
   for(const x of [-10.6,-3.24,3.24,10.6])box(x,1.72,z,.61,.14,.58,locked?'#ff3652':teal,0,0,true)
   if(locked)for(const y of [.41,.81])box(0,y,z,21.3,.115,.14,'#ff3957',0,0,true)
  }
  for(let i=0;i<11;i++){
   const x=2.3+((i+t*2.3)%11)*.42
   box(x,.291,.35,.358,.1,1.12,iron)
   if(i%4===0)rock(x,.51,.35,.48,.42,.52,i===4?teal:trim,i)
  }
  for(let i=0;i<4;i++){
   const a=t*.83+i*PI/2
   box(8.5+.77*sin(a),1.71+.77*cos(a),-10.05,.31,1.39,.1,trim,0,-a)
   box(8.5+.89*sin(a),1.71+.89*cos(a),-9.98,.18,.71,.08,'#da6530',0,-a)
  }
  rock(8.5,1.71,-9.92,.41,.42,.47,steel)
  for(let i=0;i<8;i++){
   const k=(t*.48+i*.237)%1,x=(i%2?7.26:9.12)+k*.39,w=.52*(1-k)+.23
   rock(x,2.91+1.5*k,-.94-k*.26,w,w,w,i%3?'#d0d9e1':'#a5bcc7',k)
   const a=i*TAU/8
   put('gem',8.21+.46*sin(a),1.84,.35+.46*cos(a),.52,.95+.48*sin(t*5+i),.47,i%2?hot:orange,0,.12,true)
  }
  // Freight barge shuttles between distant outposts.
  const boat=(t*.96+13)%40-20,wave=-4+.12*sin(t*2)
  box(boat,wave,12,4.48,.88,1.83,ink)
  box(boat,wave+.41,12,4.58,.19,1.91,orange)
  box(boat,wave+.52,12,4.17,.1,1.61,trim)
  box(boat-1.26,wave+.97,12,1.24,.96,1.44,iron)
  box(boat-1.26,wave+1.36,12,1.11,.37,1.49,ink)
  box(boat-1.26,wave+1.63,12,1.41,.19,1.62,trim)
  put('disc',boat-1.49,wave+1.88,12,.48,.56,.48,steel)
  for(let i=0;i<3;i++){
   box(boat-.08+i*.81,wave+.97,12,.71,.76,1.47,[orange,steel,'#19a6b8'][i])
   for(const s of [-1,1])box(boat-.08+i*.81,wave+1.37,12+s*.43,.72,.075,.09,trim)
  }
  for(const s of [-1,1])for(let j=0;j<6;j++){
   const age=(j+t*1.8)%6
   box(boat-1.18-age*.83,-4,12+s*(1.11+.27*age),1.02,.08,.24-age*.035,'#bef8e8',s*.27)
  }
  for(const m of Object.values(live)){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
 }
}
