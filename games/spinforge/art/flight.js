// Each primitive has a single instanced draw across monsters, pickups and particles.
function forgeRenderer(T,canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.setSize(360,700,false)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-9.5,9.5,19*350/360,-19*350/360,.1,115)
 const terrain=forgeTerrain(T,scene),tau=Math.PI*2,pi=Math.PI
 const dummy=new T.Object3D(),col=new T.Color(),batches=[]
 const steel=new T.MeshStandardMaterial({roughness:.39,metalness:.2,flatShading:true})
 const glow=new T.MeshBasicMaterial()
 function batch(geo,mat,cap){
  const m=new T.InstancedMesh(geo,mat,cap)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false
  m.count=0;scene.add(m);batches.push(m)
  return (x,y,z,w,h,l,c,yaw=0,roll=0,pitch=0)=>{
   if(m.count>=cap)return
   dummy.position.set(x,y,z);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.scale.set(w,h,l);dummy.updateMatrix()
   m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,col.set(c))
  }
 }
 const cube=new T.BoxGeometry(),can=new T.CylinderGeometry(.5,.5,1,8)
 const box=batch(cube,steel,1350),lit=batch(cube,glow,700),drum=batch(can,steel,500),lamp=batch(can,glow,400)
 const spark=batch(new T.OctahedronGeometry(1),glow,650),spike=batch(new T.ConeGeometry(.5,1,5),steel,300)
 const shade=batch(new T.CircleGeometry(1,16).rotateX(-pi/2),new T.MeshBasicMaterial({transparent:true,opacity:.42,depthWrite:false}),350)
 const ring=batch(new T.RingGeometry(.95,1,48).rotateX(-pi/2),glow,50)
 const arc=batch(new T.RingGeometry(.929,1,24,1,0,1.65).rotateX(-pi/2),glow,90)
 const ink=0x10182e,gun=0x354565,metal=0xafcde5,gold=0xffaa22,cyan=0x36fffe,white=0xfffcee
 const tops=[],tones=[0x4efeff,0x89ff94,0x45afff,0xff8b36,0xffde52,0xf99aff]
 let prev=null,tailX=0,tailZ=0
 function robot(b,h,t,flash){
  const {x,z,r:s}=b,k=b.type||0,boss=b.boss
  const a=b.wind>0||b.charge>0?Math.atan2(b.dx,b.dz):Math.atan2(h.x-x,h.z-z)
  const c=Math.cos(a),u=Math.sin(a),phase=t*8+b.id*1.73
  const lift=(k===1?.26:.065)*Math.sin(phase*.57)+(k===1?.24:0)
  const paint=boss?0xd71842:[0xff5832,0x954ced,0xf69013][k]
  const signal=b.wind>0?0xff3c15:k===1?0xff80fe:0xffef79
  shade(x,.042,z,s,1,s*.86,0x010416)
  function part(fn,i,y,j,w,v,l,color,roll=0,pitch=0,yaw=0){
   fn(x+s*(i*c+j*u),s*(y+lift),z+s*(j*c-i*u),w*s,v*s,l*s,flash?white:color,a+yaw,roll,pitch)
  }
  // Drive chassis with inset visor and dorsal eye visible from above.
  part(drum,0,.55,0,1.41,.55,1.35,ink)
  part(drum,0,.84,0,1.55,.42,1.38,paint)
  part(drum,0,1.105,-.05,1.19,.135,1.03,gun)
  part(lamp,0,1.179,-.06,.77,.036,.72,signal)
  part(drum,0,1.212,-.06,.49,.07,.44,ink)
  part(box,0,.89,.606,1.04,.39,.342,ink)
  part(lit,0,.96,.788,.79,.128,.046,signal)
  part(box,0,.94,.812,.1,.19,.051,gun)
  for(const sign of [-1,1]){
   const wave=sign*Math.sin(phase)*.135
   if(k===1&&!boss){
    part(drum,sign*.843,.62,0,.518,.516,.674,gun)
    part(lamp,sign*.843,.335,0,.425,.115,.522,signal)
    part(spike,sign*.885,.92,-.23,.7,1.39,.34,paint,-sign*.61,-1.13)
    part(lit,sign*.84,.966,0,.32,.041,.67,signal,0,0,sign*t*17)
   }else{
    for(const d of [-1,1]){
     part(box,sign*.72,.378,d*.49+wave,.39,.42,.59,ink,sign*.18,0,sign*d*.54)
     part(box,sign*.72,.612,d*.49+wave,.33,.102,.459,k===2?metal:paint,0,0,sign*d*.54)
    }
    part(box,sign*.724,.776,.192,.385,.352,.738,gun,0,-.12)
    part(box,sign*.739,.954,.181,.439,.175,.685,boss?gold:paint)
    if(k===2||boss){
     part(drum,sign*.759,.74,.825+wave,.516,.55,.57,ink,0,pi/2)
     part(lamp,sign*.759,.74,1.116+wave,.38,.075,.41,signal,0,pi/2)
    }else part(spike,sign*.716,.758,.79+wave,.376,.734,.37,metal,0,pi/2)
   }
   if(boss){
    part(spike,sign*.609,1.42,-.439,.435,1.37,.483,gold,-sign*.6,-.664)
    part(box,sign*.912,.971,-.096,.385,.433,.935,paint,-sign*.31)
    part(lit,sign*.924,1.189,-.116,.129,.055,.65,signal,-sign*.31)
   }
  }
  if(boss){
   part(spike,0,1.51,-.427,.368,1.09,.418,gold,0,-.513)
   arc(x,.115,z,s*1.27,1,s*1.27,0xff4a36,-t*3)
   arc(x,.115,z,s*1.27,1,s*1.27,0xff4a36,pi-t*3)
  }
 }
 function worker(t){
  const f=t*pi*.5,x=2.52*Math.sin(f),z=2+1.27*Math.sin(f*2),y=1.92+.17*Math.cos(t*4)
  shade(x,.047,z,.63,1,.44,ink)
  box(x,y,z,.876,.55,.677,gold);box(x,y,z+.323,.685,.355,.2,ink)
  lit(x,y+.024,z+.443,.49,.11,.06,cyan)
  for(const q of [-1,1]){
   drum(x+.548*q,y,z,.371,.464,.471,gun)
   lamp(x+.548*q,y-.25,z,.3,.093,.392,cyan)
   box(x+.548*q,y+.29,z,.812,.046,.105,metal,t*17*q)
   box(x+q*.264,y-.465,z,.11,.449,.194,ink,0,q*.22)
  }
  box(x,y-.52,z,.41,.26,.542,metal)
 }
 let leadX=0,leadZ=0,zoom=0
 return function draw(r,d,t,dt,fx=[]){
  const h=r.hero,x=h.x,z=h.z,s=h.r,tier=Math.min(5,Math.floor((d.atk+1)/2)),tone=tones[tier]
  const speed=Math.hypot(h.vx,h.vz),v=Math.min(1,speed/8),gain=1-Math.exp(-dt*4.3)
  if(prev!==r){prev=r;tailX=x;tailZ=z+1.32;leadX=leadZ=zoom=0}
  leadX+=(1.5*h.vx/Math.max(8,speed)-leadX)*gain
  leadZ+=(2.4*h.vz/Math.max(8,speed)-leadZ)*gain
  zoom+=(v-zoom)*(1-Math.exp(-dt*3))
  const view=r.view={x:x+leadX,z:z+leadZ,scale:1/(1+.12*zoom)}
  cam.zoom=view.scale;cam.updateProjectionMatrix()
  cam.position.set(view.x,32,view.z+18);cam.lookAt(view.x,0,view.z)
  terrain(r,d,t)
  for(const m of batches)m.count=0
  const visible=o=>Math.abs(o.x-view.x)<14&&Math.abs(o.z-view.z)<27
  for(let i=0;i<d.zone*2;i++){
   const x=i%2?8:-8,z=-8-i%2*6-16*Math.floor(i/2)
   if(!visible({x,z})||d.found[(d.world-1)*6+i])continue
   shade(x,.058,z,.88,1,.64,ink)
   box(x,.42,z,1.34,.75,.88,0x83371d)
   box(x,.91,z,1.43,.34,.98,0xbc4815)
   lit(x,.74,z,1.45,.1,.99,0xffd463)
   for(const sign of [-1,1])box(x+sign*.49,.6,z,.12,1.05,1.02,gold)
   lit(x,.72,z+.52,.28,.32,.09,0xffeb73)
   spark(x,1.95+.15*Math.sin(t*3),z,.28,.43,.28,0xfff791,t)
  }
  const hits=new Set()
  for(const e of fx)if(e.kind==='hit'&&t-e.t<.088)hits.add(e.id)
  for(const b of r.enemies)if(b.alive&&visible(b))robot(b,h,t,hits.has(b.id))
  if(d.worker&&z>-22)worker(t)
  for(const p of r.drops){
   if(!visible(p))continue
   const a=t*3+p.id*.73,y=.316+.101*Math.sin(a),sc=p.value>1?1.24:1
   shade(p.x,.041,p.z,.31,1,.23,ink)
   drum(p.x,y,p.z,.558*sc,.228,.558*sc,gold,a,.19)
   lamp(p.x,y+.117,p.z,.409*sc,.091,.409*sc,0xfff277,a,.19)
   drum(p.x,y+.156,p.z,.221,.084,.221,gun,a,.19)
   spark(p.x+.265*Math.cos(a),y+.343,p.z+.265*Math.sin(a),.067,.116,.067,0xffeb8c)
  }
  if(!tops[tier]){
   const g=makeTop(T,'hero',0,tier,tier,tier,tier,tier)
   tops[tier]=g;scene.add(g)
  }
  for(const g of tops)if(g)g.visible=g===tops[tier]
  const top=tops[tier]
  top.scale.setScalar(s);top.position.set(x,.063,z);top.rotation.set(.011*h.vz,h.angle,-.011*h.vx,'ZXY')
  for(const m of top.children)if(m.material.emissive)m.material.emissive.set(hits.has(h.id)?0xff7157:0)
  shade(x,.044,z,s,1,s,ink)
  ring(x,.088,z,s*1.12,1,s*1.12,hits.has(h.id)?0xff3048:tone)
  const reach=s*(r.dashTime>0?1.68:1.24)
  for(const q of [0,pi]){
   const a=t*(7+tier)+q
   arc(x,.581*s,z,reach,1,reach,r.dashTime>0?white:tone,a)
   if(tier>=3)spark(x+reach*Math.cos(a),.58*s,z-reach*Math.sin(a),.116,.13,.125,tone)
  }
  // A short tow hitch limits separation even after recall and sharp turns.
  let dx=tailX-x,dz=tailZ-z,l=Math.hypot(dx,dz)
  if(!l||l>5){dx=0;dz=1;l=1}
  const dir=Math.atan2(dx,dz),dist=s+.81
  tailX=x+dist*dx/l;tailZ=z+dist*dz/l
  if(d.bag>0){
   const pieces=Math.min(9,Math.ceil(9*d.bag/Math.max(1,r.capacity)))
   shade(tailX,.047,tailZ,.564,1,.584,ink)
   box((x+tailX)/2,.287,(z+tailZ)/2,.173,.151,dist,gun,dir)
   box(tailX,.288,tailZ,1.023,.27,.947,ink,dir)
   lit(tailX,.431,tailZ,.978,.055,.897,cyan,dir)
   for(let j=0;j<pieces;j++){
    const a=dir+(j%2?-.16:.16),y=.551+j*.192
    box(tailX,y,tailZ,.795,.187,.649,j%2?gold:metal,a)
    box(tailX,y+.103,tailZ,.203,.024,.644,gun,a)
   }
  }
  for(const e of fx){
   if(!visible(e))continue
   const age=t-e.t,f=age/.79,out=e.kind==='out',hit=e.kind==='hit',loot=e.kind==='pickup'||e.kind==='deposit'
   if(f<0||f>=1)continue
   if(out||hit||loot){
    const u=out?f:f*2.8
    if(u>=1)continue
    for(let j=0;j<(out?17:6);j++){
     const a=j*2.4+(e.id||0),len=(out?2.9:1.39)*u*(.8+.29*Math.sin(3*j))
     const px=e.x+len*Math.cos(a),pz=e.z+len*Math.sin(a),py=.37+(out?7:3.9)*u*(1-u)
     if(out&&j%2===0){
      const size=(1-u)*.366
      box(px,py,pz,size,size*.85,size*.92,[metal,0xfe5c26,gun][j%3],u*8,a,u*11)
     }else spark(px,py,pz,.064*(1-u),.073*(1-u),.34*(1-u),loot?gold:j%2?0xffb435:white,pi/2-a)
    }
   }else if(['dash','upgrade','level','worker'].includes(e.kind)){
    const rad=.45+f*3
    if(f<.74)ring(e.x,.127,e.z,rad,1,rad,e.kind==='dash'?cyan:gold)
   }
  }
  for(const m of batches){
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
  renderer.render(scene,cam)
 }
}
