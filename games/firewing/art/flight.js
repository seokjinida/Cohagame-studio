function makeFlight(T,canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(360,660,false)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,16.5,-16.5,.1,100),title=new T.PerspectiveCamera(38,360/660,.1,90)
 scene.background=new T.Color(0x89d6ef)
 const fog=new T.Fog(0xffd8b2,11,37)
 cam.position.set(0,36,20);cam.lookAt(0,0,0)
 title.position.set(6,6,14);title.lookAt(0,3,7)
 const light=new T.DirectionalLight(0xffe5bf,2.35);light.position.set(-6,13,5)
 const rim=new T.DirectionalLight(0xffcf91,1.53);rim.position.set(4,5,-7)
 scene.add(rim,light,new T.HemisphereLight(0xe4f6ff,0x99ac9f,1.65))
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
 // Translucent per-instance steam, foam, heat glows and rotor wash.
 const haze=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({transparent:true,opacity:.43,depthWrite:false}),420)
 const rings=new T.InstancedMesh(new T.RingGeometry(.925,1,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.59,depthWrite:false}),48)
 const marks=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.62,depthWrite:false}),56)
 for(const m of [haze,rings,marks]){m.frustumCulled=false;scene.add(m)}
 function stain(m,x,y,z,s,sy,d,c,a=0){
  const i=m.count;if(i>=m.instanceMatrix.count)return
  tmp.position.set(x,y,z);tmp.rotation.set(0,a,0);tmp.scale.set(s,sy,d);tmp.updateMatrix()
  m.setMatrixAt(i,tmp.matrix);m.setColorAt(i,col.setHex(c));m.count++
 }
 const rope=new T.Mesh(new T.CylinderGeometry(.035,.035,1,8),new T.MeshBasicMaterial({color:0x231b23}))
 const ropeUp=new T.Vector3(0,1,0),vec=new T.Vector3()
 scene.add(rope)
 const cooled=[],last=new Map()
 let heading=0,current=null
 function draw(r,n,t,dt,home){
  if(r!==current){if(current)map.clear();map.build(r,n);current=r;heading=0;cooled.length=0;last.clear()}
  scene.fog=home?fog:null;rim.intensity=home?1.55:.38;map.step(r,t,dt)
  const speed=Math.hypot(r.vx,r.vz),lift=r.ready?1-r.landing:1
  if(speed>.2){let a=Math.atan2(-r.vx,-r.vz)-heading;heading+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*12)}
  const y=.73+lift*1.82+.07*Math.sin(t*4)
  h.position.set(home?.12:r.x,home?3.08+.09*Math.sin(t*2):y,home?7:r.z)
  h.scale.setScalar(home?1.025:1.29)
  h.rotation.set(home?.04:-speed*.035,home?-1.70+.12*Math.sin(t*.61):heading,home?.045*Math.cos(t*1.5):-.055*Math.sin(t*3),'YXZ')
  heli.spin(t,dt,home?.65:Math.min(1,.65+speed*.05))
  shadow.visible=!home;shadow.position.set(r.x,.125,r.z);shadow.scale.set(1.12,1.22,1)
  particles.count=haze.count=rings.count=marks.count=0
  const {sin,cos,PI}=Math
  rope.visible=false
  if(!home){
   // Track removals here rather than consuming the shared event queue.
   for(const [id,f] of last)if(!r.fires.some(o=>o.id===id)){cooled.push({...f,time:t});last.delete(id)}
   for(const f of r.fires)last.set(f.id,f)
   for(const f of cooled){
    const age=t-f.time
    stain(marks,f.x,.128,f.z,.94,1,.78,0x412820,f.id)
    for(let i=0;i<4;i++){
     const a=i*1.59+f.id
     dot(f.x+.46*cos(a),.164,f.z+.42*sin(a),.22,.091,0x533831,i)
    }
    if(age<2.4){
     for(let i=0;i<12;i++){
      const u=(age*.83+i/12)%1,a=2.4*i+f.id
      const rad=.39*Math.sin(u*PI)*(1-age/2.4)
      stain(haze,f.x+u*.57+.55*sin(a),.23+u*2.32,f.z+.41*cos(a),rad,rad*1.35,rad,0xe3fffa)
     }
     if(age<.65)stain(rings,f.x,.204,f.z,.3+age*2.1,1,.3+age*2.1,0x9dfffc)
    }
   }
   const p=r.people.find(v=>v.progress>0&&!v.blocked&&Math.hypot(v.x-r.x,v.z-r.z)<1.72)
   if(p){
    const x=r.x+.65*Math.cos(heading),z=r.z-.65*Math.sin(heading),start=y+.34
    vec.set(p.x-x,.42-start,p.z-z);rope.scale.y=vec.length()
    rope.position.set(x+vec.x/2,start+vec.y/2,z+vec.z/2);rope.quaternion.setFromUnitVectors(ropeUp,vec.normalize());rope.visible=true
    for(let i=1;i<7;i++)dot(x+(p.x-x)*i/7,start+(.42-start)*i/7,z+(p.z-z)*i/7,.055,.068,0xffd14b)
   }
   if(Math.hypot(r.x-r.lake.x,r.z-r.lake.z)<r.lake.radius-.45){
    for(let i=0;i<3;i++){
     let a=(t*1.17+i/3)%1
     stain(rings,r.x,.148,r.z,.28+a*1.23,1,.28+a*1.23,0xb7f9ff)
    }
   }
  }
  for(const f of home?[]:r.fires){
   const s=.62+.38*f.hp/f.max
   stain(marks,f.x,.126,f.z,1.02*s,1,.97*s,0x912115,f.id)
   stain(haze,f.x,.5,f.z,.95*s,.88*s,.92*s,0xff480c)
   for(let i=0;i<7;i++){
    const p=(t*(.97+i*.05)+i*.27)%1,a=i*2.03+f.id
    const d=(.4+p*.89)*s,m=(1-p)*.092
    dot(f.x+cos(a)*d+p*.41,.25+p*2*s,f.z+sin(a)*d,m,m*1.84,i%2?0xffd00b:0xff7620,t+i)
   }
   for(let i=0;i<7;i++){
    let a=i*2.4+f.id,p=(t*1.48+i*.31)%1,o=.59*s*(1-p)
    dot(f.x+Math.sin(a)*o,.28+p*1.75*s,f.z+Math.cos(a)*o,.52*(1-p)*s,(.51+.45*(1-p))*s,i%2?0xf4320b:0xff7710,t+i)
   }
   dot(f.x,.54,f.z+.28,.38*s,.76*s,0xffdf48,t)
   for(let i=0;i<6;i++){
    let p=(i/6+t*.66+f.id*.127)%1
    const k=.43*sin(p*PI)
    stain(haze,f.x+p*1.2+.213*sin(i),1.02*s+p*2.12,f.z-.06+.18*cos(i),k,k*1.37,k,p>.66?0xb7ada7:0x503a38,i+t)
   }
  }
  if(!home&&(r.spray||r.refill)){
   const b=r.spray||r
   const nx=r.x+sin(heading)*-.94,nz=r.z+cos(heading)*-.94
   const ox=r.spray?nx:r.x,oz=r.spray?nz:r.z
   for(let i=0;i<42;i++){
    let p=(i/42+t*2.7)%1,j=.18*Math.sin(48*i)*p
    dot(ox+(b.x-ox)*p+j,y-.41-(y-.55)*p*p,oz+(b.z-oz)*p+j*.8,.105,.14,i%2?0x6ddfff:0xe0ffff,t)
   }
   for(let i=0;i<19;i++){
    const a=2.4*i,k=(t*2.4+i/19)%1,q=.19*(1-k)
    stain(haze,b.x+sin(a)*k,.17+2.5*k*(1-k),b.z+cos(a)*k,q,q*1.6,q,0xd8fcff)
   }
   for(let i=0;i<18;i++){
    let p=(t*2+i/15)%1
    dot(b.x+Math.cos(i*13)*p,.12+1.4*p*(1-p),b.z+Math.sin(i*13)*p,.085,.12,0xc3faff)
   }
  }
  for(const m of [particles,haze,rings,marks]){
   m.visible=m.count>0
   if(m.visible){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  }
  renderer.render(scene,home?title:cam)
 }
 return draw
}
