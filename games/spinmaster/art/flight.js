function masterRenderer(T,canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.setSize(360,460,false)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,11.5,-11.5,.1,120)
 cam.position.set(0,32,18);cam.lookAt(0,0,0)
 const title=new T.PerspectiveCamera(40,360/460,.1,120)
 title.position.set(0,3.28,4.58);title.lookAt(0,1.08,0)
 const arena=masterArena(T,scene),pool=new Map(),tau=Math.PI*2
 const shadow=new T.CircleGeometry(.98,32).rotateX(-Math.PI/2)
 const shade=new T.MeshBasicMaterial({color:0x020420,transparent:true,opacity:.65,depthWrite:false})
 const ring=(inner,outer,color,opacity)=>{
  const mesh=new T.Mesh(new T.RingGeometry(inner,outer,72).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
  scene.add(mesh);return mesh
 }
 const halo=ring(.957,1,0x64fcff,.85),glow=ring(.8,1,0x64fcff,.18)
 const waves=[ring(.95,1,0xffffff,1),ring(.84,1,0x66dfff,.6)]
 const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,opacity:.93,depthWrite:false,blending:T.AdditiveBlending}),200)
 shards.frustumCulled=false;shards.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(shards)
 const tmp=new T.Object3D(),color=new T.Color()
 let used=0,previous=null
 function dash(x,y,z,w,h,l,yaw,c){
  if(used>=200)return
  tmp.position.set(x,y,z);tmp.scale.set(w,h,l);tmp.rotation.set(0,yaw,0)
  tmp.updateMatrix();shards.setMatrixAt(used,tmp.matrix);shards.setColorAt(used++,color.set(c))
 }
 const trail=[],auraColors=[0x5eeeff,0x5fff91,0x358cff,0xff66cc,0xffbd47,0xbe79ff]
 const tierColors=[0x6dfaff,0xaaffef,0x49ccff,0xff6618,0xffda56,0xcc61ff]
 function playerFx(g,t,tier,aura,heat,home){
  const tone=tierColors[tier],accent=auraColors[aura],s=g.scale.x,x=g.position.x,z=g.position.z
  for(const m of [halo,glow]){
   m.position.set(x,.047,z);m.scale.setScalar(s*(1.1+aura*.025+.021*Math.sin(4*t)));m.material.color.set(heat>=100?0xff8d26:accent)
  }
  const y=g.children[0].position.y
  function local(a,r,h,w,b,l,c,angle=0){
   dash(x+s*r*Math.cos(a),s*(y+h),z+s*r*Math.sin(a),s*w,s*b,s*l,-a+angle,c)
  }
  for(let i=0;i<5+aura*2;i++){
   const a=t*2+tau*i/(5+aura*2)
   local(a,1.1+.025*aura,.085,.047,.047,.076+.015*aura,accent)
  }
  if(tier===2){
   for(let i=0;i<36;i++){
    const a=t*3+i*tau/36,u=1.06+.063*Math.sin(i*23+Math.floor(t*13)),v=1.06+.063*Math.sin((i+1)%36*23+Math.floor(t*13))
    local(a,(u+v)*.5,.86,.026,.029,.126,tone,Math.atan2(v-u,.184))
   }
  }else if(tier===3){
   for(let i=0;i<45;i++){
    const a=t*3.4+i*tau/45,f=.5+.5*Math.sin(i*13+t*10)
    local(a,.95+.13*f,.74+.2*f,.08,.1+.23*f,.17,i%3?tone:0xffcd42,.45)
   }
  }else if(tier===4){
   for(let i=0;i<3;i++){
    const a=t*2.5+i*tau/3
    for(let j=0;j<11;j++){
     const d=.14*(1-j/12)
     local(a-j*.058,1.21,.97+.17*Math.sin(2*a-j*.116),d,d,d,j?0xff9e21:0xffffda)
    }
   }
  }else if(tier===5){
   for(let i=0;i<72;i++){
    const a=t*2.7+i*tau/72,r=.97+.26*Math.sin(a*2-t*3)
    local(a,r,.93+.34*Math.sin(a),.066,.026,.139,i%4?tone:0xffd8fe,.43)
   }
  }
 }
 return function draw(r,t,dt,home,fx=[],gear={}){
  arena(r.stage,t,home,r.mode)
  const [blade,disc,tip,core,aura]=gear.parts||[0,0,0,0,0],tier=gear.tier||0,skin=gear.skin||0
  used=0
  for(const g of pool.values())g.visible=false
  halo.visible=glow.visible=false
  const counts={}
  function body(b,hero,out){
   if(!b||!home&&!out&&b.hp<=0)return
   const kind=hero?'hero':b.boss?'boss':['basic','swift','heavy'][(Number(b.id)||0)%3]
   const args=hero?[kind,skin,blade,disc,tip,core,tier]:[kind]
   const key=args.join('.')+'_'+(counts[kind]=(counts[kind]||0)+1)
   if(!pool.has(key)){
    const g=new T.Group()
    g.add(makeTop(T,...args),new T.Mesh(shadow,shade));scene.add(g);pool.set(key,g)
   }
   const g=pool.get(key),[top,sh]=g.children
   const age=out?Math.max(0,t-out.t):0
   g.visible=true;g.scale.setScalar(home?1:b.r)
   g.position.set(home?0:out?out.x:b.x,0,home?0:out?out.z:b.z)
   top.position.y=home?.29+.054*Math.sin(t*2):.04
   top.rotation.set(home?.27:0,home?t*.91:b.angle||0,home?-.16:0,'ZXY')
   sh.visible=!out;sh.position.y=.025
   explodeTop(T,top,Math.min(1,age/.79))
   if(hero&&!out){halo.visible=glow.visible=true;playerFx(g,t,tier,aura,r.heat,home)}
  }
  body(r.hero,true)
  if(!home){
   for(const b of r.enemies)body(b,false)
   for(const e of fx)if(e.kind==='out'){
    const hero=e.id===r.hero.id
    body(e.body||(hero?r.hero:r.enemies.find(b=>b.id===e.id))||{id:e.id,r:.72},hero,e)
   }
  }
  // Release obsolete loadouts while retaining all shared enemy buffers.
  for(const [key,g] of pool)if(!g.visible&&key.startsWith('hero.')){
   const top=g.children[0]
   for(let j=0;j<3;j++){
    const m=top.children[j]
    for(const piece of explodeTop.ranges?.get(m.geometry)||[])piece?.dispose()
    m.geometry.dispose();m.material.dispose()
   }
   makeTop.cache.delete(key.split('_')[0].replace('hero.','hero').replaceAll('.','-'))
   pool.delete(key);scene.remove(g)
  }
  if(previous!==r||home)trail.length=0
  previous=r
  while(trail.length&&t-trail[0].t>.25)trail.shift()
  if(!home&&r.hero.hp>0){
   const {x,z,r:s}=r.hero
   if(!trail.length||t-trail[trail.length-1].t>.014)trail.push({x,z,t})
   for(let j=1;j<trail.length;j++){
    const p=trail[j-1],q=trail[j],dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz)
    if(l<.005||l>2)continue
    const f=1-(t-p.t)*4
    for(const sign of [-1,1]){
     const d=sign*.52*s/l
     dash(p.x+dx*.5+dz*d,.42*s,p.z+dz*.5-dx*d,.16*s*f,.09*s*f,l*.85+.07,Math.atan2(dx,dz),r.heat>=100?0xffb23b:auraColors[aura])
    }
   }
  }
  const skill=!home&&fx.filter(e=>e.kind==='skill').pop()
  waves.forEach((w,i)=>{
   const f=skill?(t-skill.t)*1.7-i*.11:2
   w.visible=f>=0&&f<1
   if(!w.visible)return
   w.position.set(skill.x??r.hero.x,.19,skill.z??r.hero.z)
   w.scale.setScalar(.6+6*f);w.material.opacity=(1-f)*(i?.46:1)
  })
  shards.count=used;shards.instanceMatrix.needsUpdate=true
  if(shards.instanceColor)shards.instanceColor.needsUpdate=true
  renderer.render(scene,home?title:cam)
 }
}
