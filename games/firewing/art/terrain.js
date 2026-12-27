// All geometry, palette and animation authored for Firewing.
// World coordinates: x east, +z south, y up. Props are decorative only.
function fireTerrain(T,scene){
 const root=new T.Group(),P=Math.PI,TAU=2*P,{sin,cos,abs,hypot}=Math
 scene.add(root)
 const shape={
  box:new T.BoxGeometry(),cone:new T.ConeGeometry(.5,1,7),disc:new T.CylinderGeometry(.5,.5,1,24),
  stone:new T.DodecahedronGeometry(.5),ridge:new T.ConeGeometry(.5,1,6),
  crown:new T.CylinderGeometry(.2,.5,1,6),ring:new T.RingGeometry(.46,.5,36)
 }
 shape.ring.rotateX(-P/2)
 const skin=new T.MeshLambertMaterial({flatShading:true}),flat=new T.MeshBasicMaterial()
 const object=new T.Object3D(),color=new T.Color(),fixed={},moving={}
 let seed,palette,level
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rn=(a,b)=>a+random()*(b-a)
 const pick=a=>a[Math.floor(random()*a.length)]
 let batch=fixed
 function put(kind,x,y,z,w,h,d,c,rz=0,ry=0,rx=0,bright=false){
  let m=batch[kind+(bright?'L':'')]
  if(!m){
   m=new T.InstancedMesh(shape[kind],bright?flat:skin,batch===moving?512:1600)
   m.count=0;m.frustumCulled=false
   root.add(m);batch[kind+(bright?'L':'')]=m
  }
  if(m.count>=m.instanceMatrix.count)return
  object.position.set(x,y,z);object.scale.set(w,h,d);object.rotation.set(rx,ry,rz,'YXZ');object.updateMatrix()
  m.setMatrixAt(m.count,object.matrix);m.setColorAt(m.count++,color.set(c))
 }
 function flush(group){for(const mesh of Object.values(group)){
  mesh.visible=mesh.count>0
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 }}
 function reset(group){for(const mesh of Object.values(group)){mesh.count=0;mesh.visible=false}}
 const b=(...a)=>put('box',...a),rock=(x,y,z,w,h,d,c,a=0)=>put('stone',x,y,z,w,h,d,c,0,a)
 const disc=(x,z,w,d,c,y=.006,ang=0)=>put('disc',x,y,z,w,.012,d,c,0,ang)
 const line=(x,z,X,Z,w,c,y=.015)=>b((x+X)/2,y,(z+Z)/2,w,.008,hypot(X-x,Z-z)+w*.2,c,0,Math.atan2(X-x,Z-z))
 function tree(x,z,h){
  const w=h*rn(.5,.75),k=rn(.83,1.16)
  disc(x-.17*h,z+.11*h,w*1.55,w*.93,palette[2],rn(.015,.021),.5)
  b(x,h*.22,z,.105*h,.46*h,.105*h,0x67452c)
  if(random()<.2){
   const col=pick(level===1?[0xffb02e,0xfb7830,0xe5bc46]:[0xa2b643,0xd4be3d,0x7eb349])
   rock(x,h*.54,z,w,h*.66,w,col,k)
   rock(x+.1*w,h*.78,z+.12*w,w*.7,h*.5,w*.67,col,k*.4)
  }else{
   const base=pick(level===2?[0x24484f,0x18433d,0x143845]:[0x164e3e,0x1c5e46,0x266541])
   put('cone',x,h*.53,z,w,.66*h,w,base,0,k)
   put('cone',x,h*.74,z,w*.78,.62*h,w*.78,level===2?0x518581:0x328051,0,k+.5)
   put('cone',x,h*.92,z,w*.55,h*.52,w*.55,level===2?0xcde6e5:pick([0x4c9b56,0x719b46,0x368056]),0,k)
  }
 }
 function lodge(x,z,s){
  const wood=0x9d5d31,trim=0xffedc5
  disc(x-.32*s,z+.25*s,3*s,1.94*s,palette[2],.034)
  function cube(X,y,Z,w,h,d,c,rx=0){b(x+X*s,y*s,z+Z*s,w*s,h*s,d*s,c,0,0,rx)}
  cube(0,.13,0,2.04,.25,1.87,0x76563e)
  cube(0,.6,0,1.8,.95,1.4,wood)
  cube(0,.56,.717,.4,.72,.05,0x412f24)
  for(const side of [-1,1]){
   cube(side*.59,.65,.71,.38,.37,.06,trim)
   cube(side*.59,.65,.75,.29,.27,.04,0x2c5865)
   cube(0,1.22,side*.429,2.12,.12,1.066,0xa4382b,side*.54)
   cube(0,.947,side*.87,2.16,.1,.09,trim)
   for(let i=-4;i<=4;i++)cube(i*.22,1.29,side*.429,.025,.05,1.012,0xd15730,side*.54)
  }
  cube(0,1.54,0,2.18,.11,.11,0x712419)
  cube(.53,1.49,-.29,.23,.64,.23,0x6e6961)
  cube(.53,1.83,-.29,.31,.1,.29,0xb8a58b)
 }
 function build(r,n=1){
  clear();batch=fixed;seed=n*9221;level=Math.floor((n-1)/5)%3
  palette=[[0x8fba57,0xa4c664,0x527537,0xd9b470],[0xc2aa52,0xd3bc67,0x8d733e,0xe4ba7e],[0x80a995,0xa2c3a5,0x477669,0xdfcfaa]][level]
  const L=r.lake,H=r.pad,D=L.radius*2
  const safe=(x,z,p)=>hypot(x-L.x,z-L.z)>L.radius+p&&hypot(x-H.x,z-H.z)>1.6+p&&[...r.people,...r.fires].every(q=>hypot(x-q.x,z-q.z)>p+.6)
  b(0,-.52,0,120,1,120,palette[0])
  for(let i=0;i<94;i++){
   let x=rn(-12,12),z=rn(-20,20)
   disc(x,z,rn(.7,5.3),rn(.42,2.9),pick([palette[1],palette[1],level===1?0xb49743:level===2?0x709e90:0x82ae50]),-.013+i*.00014,rn(0,3))
  }
  // Winding ranger access road with a single narrow spur.
  let X=H.x,Z=H.z
  for(let i=1;i<=35;i++){
   const z=H.z-i*1.1,x=H.x*Math.exp(-i*.35)+3.9*sin(i*.26)*cos(n*.7)+2.7*sin(i*.41)
   line(X,Z,x,z,.89,palette[3],.009);line(X,Z,x,z,.47,level===2?0xc0b798:0xc7a364,.016)
   X=x;Z=z
  }
  line(H.x,H.z,H.x+9,19,.78,palette[3])
  for(let i=0;i<240;i++){
   let x=rn(-9,9),z=rn(-16,16)
   if(!safe(x,z,.2))continue
   let h=rn(.04,.18)
   for(let s of [-1,1])b(x+s*.06,h*.5,z,.063,h,.05,i%8?0x708c39:0xffec88,-s*.46)
  }
  for(let i=0;i<175;i++){
   let x=rn(-16,16),z=rn(-24,22)
   if(abs(x)<8.8&&abs(z)<14.1)continue
   tree(x,z,rn(1.6,4.6))
  }
  for(let i=0;i<44;i++){
   let x=rn(-9,9),z=rn(-15,14),h=rn(.62,1.46)
   if(safe(x,z,h*.74))tree(x,z,h)
  }
  for(let s of [-1,1]){
   for(let i=0;i<28;i++){
    const x=s*rn(7.8,10.7),z=rn(-17,16),w=rn(.35,1.85)
    if(!safe(x,z,w*.55))continue
    rock(x,.11,z,w,w*.83,w*1.2,pick([0x9d947b,0x767465,0xb9ad93]),rn(0,3))
    if(i%2)tree(x+s*.5,z,rn(1.3,2.8))
   }
   lodge(s*6.5,-13.68,.99)
   lodge(s*6.2,14.47,1.23)
  }
  for(let i=0;i<33;i++){
   const a=i*TAU/33,x=sin(a)*rn(20,33),z=cos(a)*rn(25,34),h=rn(5,16),w=h*rn(1,1.7)
   put('ridge',x,h/2-.6,z,w,h,w,pick([0x486766,0x64716a,0x75827a]),0,a)
   put('ridge',x,h*.855-.6,z,w*.32,h*.3,w*.32,0xf3f8f7,0,a)
  }
  // Lake, sandbar and a thin white wash around the shallows.
  for(let [i,c] of [0xe9ca83,0xcbffee,0x43d5d1,0x0ba7c4,0x097dba].entries())
   disc(L.x,L.z,D+[.7,.22,.06,-.36,-1.2][i],D+[.65,.22,.02,-.37,-1][i],c,.042+i*.018)
  for(let i=0;i<19;i++){
   const a=i*.5,t=L.radius+.24
   if(i%4===1)continue
   rock(L.x+sin(a)*t,.085,L.z+cos(a)*t,rn(.22,.52),rn(.22,.48),.4,0xa5997a,a)
  }
  disc(H.x,H.z,3.34,3.34,0x897e64,.08);disc(H.x,H.z,3.04,3.04,0x273841,.105)
  put('ring',H.x,.132,H.z,2.66,1,2.66,0xffdf69,0,0,0,true)
  for(let s of [-1,1])b(H.x+s*.46,.137,H.z,.27,.034,1.53,0xfff8d7)
  b(H.x,.137,H.z,.86,.034,.28,0xfff8d7)
  for(let i=0;i<8;i++)put('box',H.x+1.5*sin(i*P/4),.17,H.z+1.5*cos(i*P/4),.18,.16,.18,0xffda41,0,0,0,true)
  flush(fixed);step(r,0)
 }
 function step(r,time){
  if(!r)return
  reset(moving);batch=moving
  for(const man of r.people){
   if(man.saved)continue
   const {x,z}=man,q=sin(9*time+x)*.48
   disc(x,z,.83,.62,0x696938,.036)
   put('ring',x,.148,z,1.34+.16*q,1,1.34+.16*q,0xfffc73,0,0,0,true)
   for(let s of [-1,1]){
    b(x+s*.1,.2,z,.15,.37,.17,0x243968)
    const a=s*(.81+q)
    b(x+s*.18+.188*sin(a),.61+.188*cos(a),z,.135,.41,.15,0xff7d17,-a)
    rock(x+s*.18+.36*sin(a),.61+.36*cos(a),z,.16,.17,.17,0xffc67d)
   }
   b(x,.52,z,.39,.4,.31,0xff6d08);b(x,.52,z+.16,.4,.096,.03,0xffffb9)
   rock(x,.872,z,.49,.5,.47,0xffc68e)
   disc(x,z,.55,.55,0xffbd14,1.007)
   rock(x,1.021,z,.53,.32,.54,0xffd930)
  }
  const L=r.lake
  for(let i=0;i<24;i++){
   const t=time*.76+i*1.94
   const x=L.x+L.radius*.83*cos(1.4*i),z=L.z+L.radius*.61*sin(i*.47)*sin(i*1.4)
   b(x+.09*sin(t),.13,z,.13+.28*(1+sin(t)),.005,.045,0x97f6fc)
  }
  for(let i=0;i<3;i++){
   const x=12*sin(.21*time+i*.065),z=-9+cos(.38*time)*3+abs(i-1)*.85
   for(let s of [-1,1])b(x,3.9,z+s*.18,.093,.047,.39,0x2a4042,0,-s*.52,s*.51*sin(time*7+i))
  }
  flush(moving)
 }
 function clear(){reset(fixed);reset(moving)}
 return {build,step,clear}
}
