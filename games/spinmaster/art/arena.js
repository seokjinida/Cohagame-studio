// The celestial court. All decorative geometry lies outside the duel circle.
function masterArena(T,scene){
 const {PI,cos,sin}=Math,tau=PI*2
 const themes=[
  ['#142f4b','#295269','#50f5de','#133054','#749dac'],
  ['#312554','#534572','#d59cff','#251744','#9f82ae'],
  ['#153f40','#386256','#beef79','#124043','#87b597'],
  ['#443343','#765052','#ffad55','#482743','#d58065'],
  ['#1c3f67','#416487','#cefaff','#12355f','#83c4df'],
  ['#3c1830','#692d43','#ff535b','#280f27','#b64a4a'],
  ['#282449','#434375','#8bbfff','#110e35','#7258ae']
 ]
 const sun=new T.DirectionalLight(0xffeed2,2.24),rim=new T.DirectionalLight(0x80f4ff,2)
 sun.position.set(-8,13,6);rim.position.set(4,5,-9)
 scene.add(sun,rim,new T.HemisphereLight(0xfffbff,0xb2b4de,1.7))
 const mist=scene.fog=new T.Fog(0x555588,39,65)
 function canvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  return [tex,c.getContext('2d')]
 }
 const [sky,b]=canvas(16,256),[stone,c]=canvas(1024,1024),[flare,f]=canvas(64,64)
 scene.background=sky
 const haze=f.createRadialGradient(32,32,0,32,32,32)
 haze.addColorStop(0,'#fff');haze.addColorStop(.25,'#ffffff77');haze.addColorStop(1,'#ffffff00')
 f.fillStyle=haze;f.fillRect(0,0,64,64)
 const gold='#efbc70'
 function paint([deep,mid,light,top,low]){
  const clouds=b.createLinearGradient(0,0,0,256)
  clouds.addColorStop(0,top);clouds.addColorStop(.55,low);clouds.addColorStop(1,top)
  b.fillStyle=clouds;b.fillRect(0,0,16,256);sky.needsUpdate=true
  c.save();c.translate(512,512)
  const grad=c.createRadialGradient(0,0,0,0,0,512)
  grad.addColorStop(0,mid);grad.addColorStop(.89,deep);grad.addColorStop(1,mid)
  c.fillStyle=grad;c.fillRect(-512,-512,1024,1024)
  function circle(r,color,w){c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function line(a,color,w,fill){
   c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
   if(fill){c.fillStyle=fill;c.fill()}
   c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  const seam='#0717277a',shine='#e6ffff27',ink='#f9d5916b'
  for(let k=0;k<16;k++){
   c.rotate(tau/16)
   c.beginPath();c.arc(0,0,442,0,tau/16);c.lineTo(0,0)
   c.fillStyle=k%2?'#0008160d':'#ffffff04';c.fill()
   line([118,0,510,0],seam,3);line([118,3,510,3],shine,2)
   line([361,0,378,-8,425,0,378,8,361,0],ink,1.7,'#ffe29714')
   line([121,0,196,28,258,0,196,-28,121,0],shine,2,'#00152c20')
   if(k%2===0)line([51,0,124,-31,214,0,124,31,51,0],ink,2,'#8bfaf911')
  }
  for(const r of [115,264,360,436,490]){
   circle(r,seam,5);circle(r+3,shine,2)
  }
  for(const r of [70,110,270,430])circle(r,ink,2)
  circle(463,'#060f2077',46)
  for(const r of [442,485,502])circle(r,gold,3)
  circle(496,light,5);circle(34,ink,3)
  for(let j=0;j<96;j++){
   c.rotate(tau/96)
   if(j%6===0){
    line([436,0,463,-16,490,0,463,16,436,0],gold,3,deep)
    line([451,0,463,-7,475,0,463,7,451,0],light,2,light)
   }else{
    c.save();if(j%2)c.scale(1,-1)
    line([452,-7,472,-7,464,0,474,8,453,8],gold,3)
    if(j%3)line([453,-8,462,0,453,8],gold,2)
    c.restore()
   }
   if(j%12===0)line([273,-22,298,0,273,22,282,0,273,-22],ink,2,ink)
  }
  c.fillStyle='#b7eeff0e'
  for(let i=0;i<19500;i++)c.fillRect(Math.random()*1024-512,Math.random()*1024-512,Math.random()*4,1.4)
  c.restore();stone.needsUpdate=true
 }
 scene.add(new T.Mesh(new T.CircleGeometry(7.3,128).rotateX(-PI/2),new T.MeshBasicMaterial({map:stone})))
 const basalt='#182439',carved='#354861',brass='#bc7741'
 const slabs=[],gems=[],lanterns=[],lights=[]
 function part(list,x,y,z,w,h,d,color,angle=0){list.push([x,y,z,w,h,d,color,angle])}
 function batch(data,geo,mat){
  const obj=new T.InstancedMesh(geo,mat,data.length),temp=new T.Object3D()
  data.forEach(([x,y,z,w,h,d,col,a],i)=>{
   temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.y=a;temp.updateMatrix()
   obj.setMatrixAt(i,temp.matrix);obj.setColorAt(i,new T.Color(col))
  })
  scene.add(obj);return obj
 }
 const stoneMat=new T.MeshStandardMaterial({flatShading:true,roughness:.74})
 const crystal=new T.MeshStandardMaterial({flatShading:true,roughness:.2,emissiveIntensity:.45})
 const amber=new T.MeshBasicMaterial({color:0xffdc86})
 const base=[]
 for(const [r,y,h,col] of [[7.3,-.18,.34,carved],[7.32,-.36,.09,brass],[7.16,-.58,.36,basalt],[7,-.85,.2,carved],[6.8,-1,.14,brass],[6.65,-1.5,.9,basalt]])
  part(base,0,y,0,r,h,r,col)
 batch(base,new T.CylinderGeometry(1,1,1,96),stoneMat)
 for(let k=0;k<32;k++){
  const a=k*tau/32
  part(slabs,7.1*sin(a),-.65,7.1*cos(a),.48,1.05,.52,k%4?carved:brass,a)
 }
 for(let k=0;k<12;k++){
  const a=(k+.5)*tau/12,x=9.1*sin(a),z=9.1*cos(a)
  for(const [y,w,h,col] of [[-2,.9,3,basalt],[-.57,1.06,.18,brass],[-.38,.89,.24,carved],[.39,.94,.12,brass],[.53,.68,.18,basalt],[.69,.28,.16,brass]])
   part(slabs,x,y,z,w,h,w,col,a)
  part(lanterns,x,.04,z,.62,.61,.62,'white',a)
  for(const u of [-.31,.31])for(const v of [-.31,.31])
   part(slabs,x+u*cos(a)+v*sin(a),.04,z+v*cos(a)-u*sin(a),.071,.67,.071,brass,a)
  lights.push(x,.35,z)
 }
 const islands=[]
 for(let k=0;k<19;k++){
  const a=k*tau/19,r=12+(k*7%5),x=r*sin(a),z=r*cos(a),y=-3.8-(k%3)*1.8,s=1+(k*5%7)*.22
  part(islands,x,y-2*s,z,s,4*s,s,carved,a)
  part(slabs,x,y,z,1.4*s,.41,1.4*s,basalt,a)
  part(slabs,x,y+.25,z,1.27*s,.15,1.27*s,brass,a)
  part(slabs,x,y+.38,z,1.19*s,.15,1.19*s,carved,a)
  for(let j=-1;j<=1;j++)part(gems,x+j*.49*s,y+s,z+j*.17*s,(j?.24:.42)*s,(j?.82:1.67)*s,(j?.24:.42)*s,'white',a+j)
 }
 batch(islands,new T.CylinderGeometry(1,.03,1,6),stoneMat)
 batch(slabs,new T.BoxGeometry(),stoneMat)
 batch(lanterns,new T.BoxGeometry(),amber)
 const stones=batch(gems,new T.OctahedronGeometry(),crystal)
 function points(xyz,size,color){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  const p=new T.Points(g,new T.PointsMaterial({size,color,map:flare,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  scene.add(p);return p
 }
 const lamps=points(lights,66,0xff9c40),dust=[]
 for(let i=0;i<230;i++){
  const a=Math.random()*tau,r=7.9+Math.random()*10
  dust.push(r*cos(a),Math.random()*9-3,r*sin(a))
 }
 const motes=points(dust,6,0xffe6a6)
 let last=-1
 return function update(stage,t,home,mode){
  const id=mode==='raid'?5:mode==='tower'?6:Math.max(0,Math.floor((stage-1)/10))%5
  if(id!==last){
   const theme=themes[id];paint(theme);last=id
   crystal.color.set(theme[2]);crystal.emissive.set(theme[2]);rim.color.set(theme[2])
   mist.color.set(theme[3])
  }
  mist.near=home?10:39;mist.far=home?30:65
  lamps.material.size=home?2.8:66;lamps.material.opacity=.82+.08*sin(t*5)
  stones.position.y=.18*sin(t*1.55)
  motes.material.size=home?.25:6;motes.rotation.y=t*.045;motes.position.y=.32*sin(t*.6)
 }
}
