function makeFlight(T,canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(360,660,false)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,16.5,-16.5,.1,100),title=new T.PerspectiveCamera(38,360/660,.1,90)
 scene.background=new T.Color(0x89d6ef)
 const fog=new T.Fog(0x97d6ec,15,46)
 cam.position.set(0,36,20);cam.lookAt(0,0,0)
 title.position.set(6,6,14);title.lookAt(0,3,7)
 const light=new T.DirectionalLight(0xffe5bf,2.22);light.position.set(-6,13,5)
 scene.add(light,new T.HemisphereLight(0xfffaff,0x99ac9f,1.78))
 const map=fireTerrain(T,scene),heli=makeChopper(T),h=heli.group
 scene.add(h)
 const shadow=new T.Mesh(new T.CircleGeometry(1,28),new T.MeshBasicMaterial({transparent:true,opacity:.27,color:0x0f2130,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;scene.add(shadow)
 const tmp=new T.Object3D(),col=new T.Color(),particles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),1000)
 particles.frustumCulled=false;scene.add(particles)
 function dot(x,y,z,s,sy,c,t=0){
  let i=particles.count;if(i>=1000)return
  tmp.position.set(x,y,z);tmp.scale.set(s,sy,s);tmp.rotation.set(t*.2,t,0);tmp.updateMatrix()
  particles.setMatrixAt(i,tmp.matrix);particles.setColorAt(i,col.setHex(c));particles.count++
 }
 let heading=0,current=null
 function draw(r,n,t,dt,home){
  if(r!==current){if(current)map.clear();map.build(r,n);current=r;heading=0}
  scene.fog=home?fog:null;map.step(r,t,dt)
  const speed=Math.hypot(r.vx,r.vz),lift=r.ready?1-r.landing:1
  if(speed>.2){let a=Math.atan2(-r.vx,-r.vz)-heading;heading+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*12)}
  const y=.73+lift*1.82+.07*Math.sin(t*4)
  h.position.set(home?0:r.x,home?3+.09*Math.sin(t*2):y,home?7:r.z)
  h.scale.setScalar(home?1.06:1.21)
  h.rotation.set(home?.04:-speed*.035,home?-1.54+.24*Math.sin(t*.61):heading,home?.045*Math.cos(t*1.5):-.055*Math.sin(t*3),'YXZ')
  heli.spin(t,dt,home?.65:Math.min(1,.65+speed*.05))
  shadow.visible=!home;shadow.position.set(r.x,.125,r.z);shadow.scale.set(1.12,1.22,1)
  particles.count=0
  for(const f of home?[]:r.fires){
   const s=.62+.38*f.hp/f.max
   for(let i=0;i<6;i++){
    let a=i*2.4+f.id,p=(t*1.85+i*.31)%1,o=.44*s*(1-p)
    dot(f.x+Math.sin(a)*o,.28+p*1.52*s,f.z+Math.cos(a)*o,.47*(1-p)*s,.7*s,i%2?0xf4320b:0xff7710,t+i)
   }
   dot(f.x,.54,f.z+.28,.38*s,.76*s,0xffdf48,t)
   for(let i=0;i<3;i++){
    let p=(i/3+t*.77+f.id*.127)%1
    dot(f.x+p*.8,1.22*s+p*1.91,f.z-.06,.28*Math.sin(p*Math.PI),.32*Math.sin(p*Math.PI),p>.6?0xc7b9a2:0x76554d,i+t)
   }
  }
  if(!home&&(r.spray||r.refill)){
   const b=r.spray||r
   for(let i=0;i<42;i++){
    let p=(i/42+t*2.7)%1,j=.18*Math.sin(48*i)*p
    dot(r.x+(b.x-r.x)*p+j,y-.34-(y-.48)*p*p,r.z+(b.z-r.z)*p+j*.8,.105,.14,i%2?0x6ddfff:0xe0ffff,t)
   }
   for(let i=0;i<15;i++){
    let p=(t*2+i/15)%1
    dot(b.x+Math.cos(i*13)*p,.12+1.4*p*(1-p),b.z+Math.sin(i*13)*p,.085,.12,0xc3faff)
   }
  }
  particles.instanceMatrix.needsUpdate=true;if(particles.instanceColor)particles.instanceColor.needsUpdate=true
  renderer.render(scene,home?title:cam)
 }
 return draw
}
