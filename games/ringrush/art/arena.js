// Original arena for Ring Rush. Arena coordinate system: XZ, gameplay surface at Y=0.
function makeArena(T,scene){
 const tau=Math.PI*2,{sin,cos}=Math
 const palettes=[
  ['#33e8ff','#307dff','#faffff','#152c48','#061327','#081430','#f56631'],
  ['#e489ff','#854dff','#ffecff','#2b214d','#130f2c','#1c0b32','#35ffc1'],
  ['#ffd276','#ff892c','#fff9df','#263747','#0a1828','#102537','#38e8ff']
 ]
 const mat=(c)=>new T.MeshBasicMaterial({color:c})
 const stage=new T.Group(),stands=new T.Group()
 scene.add(stage,stands)
 const ambient=new T.HemisphereLight(0xe3eeff,0x7385ad,1.75)
 const key=new T.DirectionalLight(0xfff1de,2.3),back=new T.DirectionalLight(0x74c9ff,2.2)
 key.position.set(-7,13,7);back.position.set(5,4,-8)
 scene.add(ambient,key,back)
 let seed=850141
 const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function mesh(geometry,material,y,parent=stage){
  const m=new T.Mesh(geometry,material); m.position.y=y;parent.add(m);return m
 }
 const dark=mat(0x0a1528),side=mat(0x203c59),beam=mat(0x37f0ff),warning=mat(0xff4255)
 mesh(new T.CylinderGeometry(7.5,7.33,.48,128),dark,-.243)
 mesh(new T.CylinderGeometry(7.34,6.58,.94,96),side,-.956)
 mesh(new T.CylinderGeometry(6.57,5.7,1.3,96),dark,-2.05)
 mesh(new T.CylinderGeometry(5.72,3.6,1.6,80),side,-3.47)
 mesh(new T.CylinderGeometry(3.61,3.65,14,64),dark,-11.26)
 for(const [r,y,h,m] of [[7.51,-.10,.085,warning],[7.49,-.29,.04,warning],[6.62,-1.426,.054,beam],[5.75,-2.68,.115,beam],[4.07,-3.955,.05,beam]]){
  mesh(new T.CylinderGeometry(r,r,h,128,1,true),m,y)
 }
 // Floor markings are drawn once per biome into one texture.
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=1024
 const c=sheet.getContext('2d'),map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 mesh(new T.CircleGeometry(7.5,160),new T.MeshBasicMaterial({map}),0).rotation.x=-Math.PI/2
 function surface(p){
  const [a,b,hi,base,low]=p
  c.setTransform(1,0,0,1,512,512)
  function arc(r,w,col,s=0,e=tau,glow=0){
   c.lineWidth=w;c.strokeStyle=col;c.shadowColor=col;c.shadowBlur=glow
   c.beginPath();c.arc(0,0,r,s,e);c.stroke();c.shadowBlur=0
  }
  function path(points,fill){
   c.beginPath();for(const pair of points)c.lineTo(...pair);c.closePath();c.fillStyle=fill;c.fill()
  }
  const bg=c.createRadialGradient(0,-115,5,0,0,515)
  bg.addColorStop(0,base);bg.addColorStop(.83,low);bg.addColorStop(.94,'#3c1830');bg.addColorStop(1,'#b83141')
  c.fillStyle=bg;c.fillRect(-512,-512,1024,1024)
  // Brushed surface and recessed panel seams.
  for(let i=0;i<1800;i++){
   const s=rng()*tau
   arc(15+rng()*477,.55,'#dbedff0b',s,s+rng()*.32)
  }
  for(let i=0;i<16;i++){
   if(i===0)c.rotate(tau/16)
   path([[-2,148],[-8,376],[-25,398],[-27,458],[-21,458],[-20,399],[-5,380]],'#020c1944')
   if(i%2===0)path([[-3,178],[-3,398],[2,398],[2,178]],a+'13')
   arc(417,3,a+'56',.032,.36)
   arc(407,1.3,hi+'39',.085,.308)
   arc(453,5,'#ff7767cc',.02,.37)
   arc(476,11,'#fc4a44',.012,.38,11)
   arc(476,4,'#ffd497',.018,.375)
   arc(490,6,'#471120',.012,.38)
   for(let j=0;j<4;j++){
    c.rotate(tau/64)
    c.fillStyle='#fff4ebaa';c.fillRect(-2,429,4,j%2?10:16)
   }
  }
  arc(501,11,'#f03b3e',0,tau,16);arc(505,5,'#fff2b5')
  arc(449,2,'#ff9d8d')
  for(let i=0;i<4;i++){
   c.rotate(tau/4)
   arc(393,5,a+'88',-.70,.70,9)
   arc(393,2,hi+'aa',-.68,.68)
   arc(294,2,b+'88',-.73,.73)
   arc(148,3,a+'75',-.57,.57)
   arc(152,1,hi+'60',-.56,.56)
   for(let j=0;j<3;j++){
    const y=346-j*14
    path([[-21,y+9],[0,y-4],[21,y+9],[21,y+3],[0,y-11],[-21,y+3]],a+['94','5b','2c'][j])
   }
  }
  arc(117,2,a+'77')
  arc(107,9,b+'28')
  // Three swept blades surrounding the central spindle.
  for(let i=0;i<3;i++){
   c.rotate(tau/3)
   path([[-3,-21],[13,-51],[63,-51],[28,-89],[68,-66],[89,-26],[33,-27],[18,-6]],a+'60')
  }
  arc(16,6,hi+'64');map.needsUpdate=true
 }
 // City and terraced spectator banks. Each palette index is a single instanced batch.
 const cube=new T.BoxGeometry(),groups={},dummy=new T.Object3D()
 function block(x,y,z,w,h,d,paint,angle=0,roll=0){
  dummy.position.set(x,y,z);dummy.rotation.set(0,angle,roll,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix()
  ;(groups[paint]??=[]).push(dummy.matrix.clone())
 }
 function ringBlock(a,r,y,w,h,d,col){block(sin(a)*r,y,cos(a)*r,w,h,d,col,a)}
 // Landing gantries remain fixed as the central platform contracts.
 for(let i=0;i<40;i++){
  const a=i*tau/40
  ringBlock(a,8.39,-1.42,1.22,.16,1.87,'#111e35')
  ringBlock(a,8.43,-1.31,.91,.045,1.58,'#20304c')
  ringBlock(a,8.35,-1.27,.09,.03,.73,i%5?1:0)
  ringBlock(a,7.53,-1.28,1.01,.05,.062,1)
  ringBlock(a,7.31,-1.84,.75,.48,.46,'#20304c')
  ringBlock(a,7.12,-1.84,.49,.14,.07,0)
 }
 const count=24,span=tau/count
 for(let i=0;i<count;i++){
  const a=i*span
  ringBlock(a,9.86,-2.35,2.45,3.3,.44,'#101e37')
  ringBlock(a,9.63,-.61,2.44,.13,.085,0)
  ringBlock(a,9.68,-.96,2.41,.18,.06,1)
  ringBlock(a,9.68,-1.2,1.4,.032,.06,2)
  for(let j=0;j<4;j++){
   const r=10.41+j*.77,h=-.7+j*.44
   ringBlock(a,r,h-.59,r*.236,1.22,.83,j%2?'#192b45':'#122137')
   for(let k=-4;k<5;k++){
    const q=a+k*span*.092
    if(rng()<.13)continue
    ringBlock(q,r,h+.17,.225,.34,.24,rng()<.35?'#374560':'#112239')
    ringBlock(q,r,h+.36,.155,.15,.158,rng()<.48?'#a97863':'#43567a')
    if(rng()<.45)ringBlock(q,r-.17,h+.31,.10,.086,.075,[0,0,1,2,6][Math.floor(rng()*5)])
   }
  }
  ringBlock(a,13.48,.72,3.29,1.18,.35,'#0b1831')
  ringBlock(a,13.3,1.34,3.28,.092,.11,i%3===0?6:0)
  if(i%3===1){
   ringBlock(a,13.63,2.55,.34,4,.32,'#273b5a')
   ringBlock(a,13.56,4.48,2.6,.93,.33,'#0b1631')
   for(let j=0;j<2;j++)for(let k=-3;k<=3;k++)ringBlock(a+k*.024,13.34,4.29+j*.37,.255,.23,.1,j?2:0)
  }
 }
 // A stepped skyline with warm office windows, elevator strips and antenna beacons.
 for(let i=0;i<108;i++){
  const a=i*tau/108,r=16.75+rng()*8,ht=rng()*7+((i%3===0)?5:-1.4),w=.7+rng()*2.35,d=.8+rng()*1.8
  ringBlock(a,r,(ht-22)*.5,w,ht+22,d,['#0a152d','#1b2943','#1b2540','#132843'][i%4])
  ringBlock(a,r,ht+.14,w*.68,.3,d*.69,'#253551')
  if(i%4===0){
   ringBlock(a,r,ht+.87,.052,1.52,.052,'#46506b')
   ringBlock(a,r,ht+1.65,.114,.135,.114,'#ff4453')
   ringBlock(a,r-d/2-.02,ht-2.52,.073,5,.054,1)
  }
  for(let j=0;j<12;j++)if(rng()<.67)ringBlock(a+(rng()-.5)*.014,r-d/2-.025,ht-.4-.56*j,w*(.12+rng()*.55),.104,.04,pickWindow(i,j))
 }
 function pickWindow(i,j){return i%6===0&&j<6?0:['#487aa8','#30476c','#ffc989','#425e89','#243954'][Math.floor(rng()*5)]}
 for(let i=0;i<215;i++){
  const a=tau*rng(),r=28+rng()*12
  ringBlock(a,r,rng()*16+3,.037,.037,.04,'#abc9fa')
 }
 const batches=[]
 for(const [key,items] of Object.entries(groups)){
  const m=new T.InstancedMesh(cube,mat(key.startsWith('#')?key:0xffffff),items.length)
  items.forEach((matrix,i)=>m.setMatrixAt(i,matrix))
  if(!key.startsWith('#'))batches.push([+key,m.material])
  stands.add(m)
 }
 const haze=new T.Fog('#0a1b34',16,44)
 const sky=new T.Color()
 let last=-1
 return function update(n=1,radius=7.5,t=0,home=false){
  const bi=Math.min(2,Math.max(0,Math.floor((n-1)/6)))
  if(last!==bi){
   last=bi
   const p=palettes[bi]
   surface(p);sky.set(p[5]);haze.color.copy(sky)
   for(const [k,m] of batches)m.color.set(p[k])
   side.color.set(p[3]);beam.color.set(p[0]);back.color.set(p[0])
  }
  scene.background=sky;scene.fog=home?haze:null
  stage.scale.set(radius/7.5,1,radius/7.5)
  warning.color.setRGB(1,.045+.07*(1+sin(t*5)),.056)
  beam.color.set(palettes[bi][0]).multiplyScalar(.81+.19*cos(t*4))
 }
}
