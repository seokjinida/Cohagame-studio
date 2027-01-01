function eatRenderer(T,canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1))
 renderer.setSize(360,660,false)
 const scene=new T.Scene(),height=19*660/360
 const cam=new T.OrthographicCamera(-9.5,9.5,height/2,-height/2,.1,105)
 const title=new T.PerspectiveCamera(40,360/660,.1,110)
 title.position.set(0,4.15,5.51);title.lookAt(0,.88,0)
 const arena=eatArena(T,scene),pool=new Map(),flat=Math.PI/2
 const shadow=new T.CircleGeometry(.98,32).rotateX(-flat)
 const shade=new T.MeshBasicMaterial({color:0x000416,transparent:true,opacity:.64,depthWrite:false})
 const halo=new T.Mesh(new T.RingGeometry(1.04,1.1,64).rotateX(-flat),new T.MeshBasicMaterial({color:0x50faff}))
 scene.add(halo)
 const dummy=new T.Object3D()
 function batch(geo,mat,max){
  const mesh=new T.InstancedMesh(geo,mat,max)
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return mesh
 }
 // Faceted brass collars with a luminous energy cell and orbiting flecks.
 const nuts=batch(new T.CylinderGeometry(.266,.217,.235,6),new T.MeshStandardMaterial({color:0xffaf32,roughness:.29,metalness:.36,flatShading:true}),512)
 const cells=batch(new T.CylinderGeometry(.153,.153,.308,6),new T.MeshBasicMaterial({color:0xfffa98}),512)
 const flecks=batch(new T.OctahedronGeometry(.073),new T.MeshBasicMaterial({color:0xffda63}),512)
 const trail=batch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0x33eaff,transparent:true,opacity:.62,depthWrite:false,blending:T.AdditiveBlending}),30)
 const path=[]
 let prior=null
 return function draw(r,t,dt,home,fx=[],mod=0){
  const h=r.hero,x=home?0:h.x,z=home?0:h.z
  cam.position.set(x,32,z+18);cam.lookAt(x,0,z)
  arena(r.n,r.radius,t,home)
  for(const g of pool.values())g.visible=false
  const counts={}
  halo.visible=false
  for(const b of home?[h]:r.bodies){
   if(!home&&(Math.abs(b.x-x)>14||Math.abs(b.z-z)>25))continue
   const out=!home&&!b.alive&&fx.find(e=>e.kind==='out'&&e.id===b.id)
   if(!home&&!out&&!b.alive)continue
   const hero=b.id===0,kind=hero?'hero':b.boss?'boss':b.nemesis?'nemesis':['basic','swift','heavy'][b.id%3]
   const tier=home||b.boss?5:Math.min(5,Math.max(1,b.level||1))
   const style=hero?mod:0,code=kind+style+'-'+tier
   const key=code+'-'+(counts[code]=(counts[code]||0)+1)
   if(!pool.has(key)){
    const g=new T.Group()
    g.add(makeTop(T,kind,style,tier),new T.Mesh(shadow,shade));scene.add(g);pool.set(key,g)
   }
   const g=pool.get(key),[top,sh]=g.children
   const age=out?Math.max(0,t-out.t):0
   const growth=!home&&fx.find(e=>e.id===b.id&&e.kind==='grow')
   const pop=growth?Math.sin(Math.PI*Math.min(1,(t-growth.t)*4))*.13:0
   const size=home?1:b.r*(1+pop)
   g.visible=true;g.scale.setScalar(size)
   g.position.set(home?0:out?out.x:b.x,0,home?0:out?out.z:b.z)
   const spin=home?t*1.06:(t-age)*(7+tier*.95+b.id%4)+b.id
   top.rotation.set(home?.31:.008*b.vz,spin,home?-.16:-.008*b.vx,'ZXY')
   top.position.y=home?.28+.063*Math.sin(2*t):.04
   explodeTop(T,top,Math.min(1,age/.79))
   sh.visible=!out;sh.position.y=.028
   if(hero&&!out){
    halo.visible=true;halo.position.set(x,.046,z)
    halo.scale.setScalar(size*(home?1.12:1))
    halo.material.color.set(!home&&r.burst>0?0xffef68:[0x50faff,0x54ffbc,0xffca39][style]||0x50faff)
   }
  }
  let n=0
  dummy.scale.setScalar(1)
  if(!home)for(const s of r.scrap){
   if(Math.abs(s.x-x)>10||Math.abs(s.z-z)>21||n>=512)continue
   const a=t*2.9+s.id*.83
   dummy.position.set(s.x,.255+.075*Math.sin(a),s.z)
   dummy.rotation.set(.19*Math.cos(a),a,.33*Math.sin(a))
   dummy.updateMatrix();nuts.setMatrixAt(n,dummy.matrix);cells.setMatrixAt(n,dummy.matrix)
   dummy.position.set(s.x+.32*Math.cos(a),.53+.12*Math.sin(2*a),s.z+.32*Math.sin(a))
   dummy.updateMatrix();flecks.setMatrixAt(n++,dummy.matrix)
  }
  for(const obj of [nuts,cells,flecks]){obj.count=n;obj.instanceMatrix.needsUpdate=true}
  if(home||prior!==r)path.length=0
  prior=r
  while(path.length&&t-path[0].t>.29)path.shift()
  if(!home&&h.alive&&r.burst>0&&(!path.length||t-path[path.length-1].t>.019)){
   if(path.length>=15)path.shift()
   path.push({x,z,t,a:Math.atan2(h.vx,h.vz)})
  }
  let k=0
  for(const p of path){
   const fade=1-(t-p.t)/.29
   for(const side of [-1,1]){
    const d=side*h.r*.64
    dummy.position.set(p.x+d*Math.cos(p.a),.36*h.r,p.z-d*Math.sin(p.a))
    dummy.rotation.set(0,p.a,0);dummy.scale.set(.21*fade,.14*fade,.82*fade)
    dummy.updateMatrix();trail.setMatrixAt(k++,dummy.matrix)
   }
  }
  trail.count=k;trail.instanceMatrix.needsUpdate=true
  renderer.render(scene,home?title:cam)
 }
}
