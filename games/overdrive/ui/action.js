// World-space stunt and workshop rendering. All traffic positions come from the fixed-step sim.
function makeAction(T,scene){
 const PI=Math.PI,ink=0x101728,steel=0x8697ad,ice=0x81ffff,hot=0xff552b,yellow=0xffce26;
 const cube=new T.BoxGeometry(),ring=new T.RingGeometry(.932,1,60).rotateX(-PI/2);
 const temp=new T.Object3D(),tint=new T.Color(),sides=[-1,1];
 function batch(parent,shape,capacity,material){
  const mesh=new T.InstancedMesh(shape,material,capacity);
  mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);return mesh;
 }
 const lit=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial();
 const props=batch(scene,cube,450,lit),neon=batch(scene,cube,320,bright);
 const gearRoot=new T.Group(),parts=batch(gearRoot,cube,84,lit),lights=batch(gearRoot,cube,64,bright);
 const wheels=batch(gearRoot,new T.TorusGeometry(.35,.035,6,18).rotateY(PI/2),12,bright);
 function box(m,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
  if(m.count>=m.instanceMatrix.count)return;
  temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(rx,ry,rz);temp.updateMatrix();
  m.setMatrixAt(m.count,temp.matrix);m.setColorAt(m.count++,tint.setHex(c));
 }
 function commit(m){
  m.visible=m.count>0;
  if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
 }
 function equip(hero,gear=[0,0,0,0]){
  const [engine,bumper,boost,tires]=gear;
  hero.add(gearRoot);parts.count=lights.count=wheels.count=0;
  const grade=n=>n===5?yellow:n>=3?0xc780ff:ice;
  if(engine){
   // Intake stacks on the hood, finned intercooler on the rear deck.
   box(parts,0,.86,-1.46,.78,.41,.67,ink);
   box(parts,0,1.082,-1.52,.87,.09,.61,steel);
   box(parts,0,1.032,1.49,.86,.20,.47,ink);
   for(let i=0;i<engine;i++){
    const x=(i-(engine-1)/2)*.14;
    box(lights,x,.98,-1.81,.086,.15,.04,grade(engine));
    box(lights,x,1.142,1.49,.086,.025,.39,grade(engine));
   }
  }
  if(bumper){
   for(const s of sides){
    box(parts,0,.38,s*2.28,2.12,.22,.18,ink);
    box(lights,0,.36,s*2.379,1.72,.041,.028,grade(bumper));
    for(const a of sides){
     box(parts,a*.93,.43,s*2.28,.18,.44,.23,steel);
     box(parts,a*1.023,.35,s*2.08,.14,.21,.58,ink);
     if(bumper>2)box(lights,a*.9,.67,s*2.285,.17,.04,.18,grade(bumper));
    }
   }
  }
  for(const s of sides){
   if(boost){
    box(parts,s*.805,.559,2.23,.279,.288,.447,ink);
    box(parts,s*.805,.559,2.44,.239,.242,.075,steel);
    box(lights,s*.805,.559,2.49,.177,.174,.036,grade(boost));
    box(parts,s*.81,.52,2.516,.204,.024,.018,ink);
    if(boost>=3)box(lights,s*1.012,.35,.08,.04,.044,1.41,grade(boost));
   }
   if(tires)for(const z of [-1.35,1.36]){
    box(wheels,s*1.044,.395,z,1,.96,.96,grade(tires));
    box(parts,s*1.034,.77,z,.156,.096,.72,ink);
    box(lights,s*1.034,.824,z,.09,.015,.55,grade(tires));
    if(tires>=3)box(wheels,s*1.054,.395,z,1,.62,.62,steel);
   }
  }
  [parts,lights,wheels].forEach(commit);
 }
 const waves=Array.from({length:12},()=>{
  const mesh=new T.Mesh(ring,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(mesh);mesh.visible=false;return {mesh};
 });
 let cursor=0;
 function pulse(x,z,size,c,delay=0){
  const a=waves[cursor++%waves.length];a.mesh.visible=false;
  a.mesh.position.set(x,.07,-z);a.mesh.material.color.setHex(c);
  a.t=-delay;a.life=.24+size*.016;a.size=size;a.live=true;
 }
 function emit(e){
  if(e.kind==='wave'||e.kind==='blast'||e.kind==='fever'){
   const big=e.kind==='blast',color=big?hot:e.kind==='fever'?yellow:ice,size=e.radius||7;
   pulse(e.x,e.z||0,size,color);pulse(e.x,e.z||0,size*.83,0xffffcc,.064);
  }else if(e.kind==='dent'||e.chain)pulse(e.x,e.z||0,3.6,hot);
 }
 // Each type reuses the authored vehicle geometry, even across retries.
 const cache=new Map(),used=new Map();
 function vehicle(kind,color){
  const k=kind+color,index=used.get(k)||0;
  if(!cache.has(k))cache.set(k,[]);
  const cars=cache.get(k);
  if(!cars[index]){
   const m=makeVehicle(T,kind,color);scene.add(m);cars.push(m);
  }
  used.set(k,index+1);cars[index].visible=true;return cars[index];
 }
 function reset(){
  for(const [k,n] of used)for(let i=0;i<n;i++)cache.get(k)[i].visible=false;
  used.clear();props.count=neon.count=0;
 }
 function ramp(x,z){
  const slope=.255;
  box(props,x,.46,z,2.48,.166,4.1,ink,slope);
  for(let i=0;i<8;i++){
   const dz=1.75-.5*i,h=.45-dz*Math.tan(slope);
   if(h>.01)box(props,x,h*.5,z+dz,2.37,h,.51,0x076569);
  }
  for(const s of sides){
   box(neon,x+s*1.128,.558,z,.10,.055,4.1,0x20ffcf,slope);
   for(let k=-1;k<=1;k++){
    const dz=k*1.19;
    box(neon,x+s*.41,.572-dz*Math.tan(slope),z+dz,1.05,.05,.295,ice,slope,-s*.61);
   }
  }
 }
 function trailer(o){
  const x=o.x,z=-o.z,truck=vehicle('truck',0xeb5519);
  truck.scale.set(1,1,8/7);truck.position.set(x,0,z);
  box(props,x,2.55,z+4.1,2.41,1.36,.173,ink);
  for(const s of sides){
   box(props,x+s*1.212,3.16,z+1.1,.135,.35,5.88,steel);
   box(neon,x+s*1.212,3.37,z+1.1,.068,.08,5.88,hot);
   for(let j=0;j<2;j++)box(neon,x+s*.48,2.30+j*.43,z+4.21,1.19,.2,.022,yellow,0,0,s*.5);
  }
  box(props,x,3.9,z+3.71,2.94,.69,.17,ink);
  for(let i=0;i<3;i++)box(neon,x+.93*(i-1),3.9,z+3.81,.82,.435,.05,i<o.hp?hot:0x444753);
 }
 function flying(o){
  const m=vehicle('car',o.color),a=o.spin||0;
  m.getObjectByName('contact').visible=false;
  // Rotate around the centre of mass instead of rolling around the bottom face.
  m.rotation.z=a;m.position.set(o.x+.7*Math.sin(a),o.y+.7*(1-Math.cos(a)),-o.z);
  box(props,o.x,.025,-o.z,1.64,.015,3.54,0x312939);
  for(const s of sides)box(neon,o.x+.38*s,o.y+.82,-o.z+2.47,.064,.075,1.1,yellow);
 }
 const path=[];
 let prevJump=0,contact;
 function clear(){
  if(contact)contact.visible=true;
  reset();path.length=0;prevJump=0;
  for(const a of waves)a.live=a.mesh.visible=false;
 }
 function step(r,dt,hero){
  reset();
  for(const o of r.objects){
   if(o.z>139||o.z< -8)continue;
   if(o.kind==='trailer')trailer(o);
   if(o.kind==='ramp')ramp(o.x,-o.z);
   if(o.kind==='launched')flying(o);
  }
  for(const a of waves)if(a.live){
   const k=(a.t+=dt)/a.life;
   if(k<0)continue;
   if(k>=1){a.mesh.visible=a.live=false;continue}
   a.mesh.visible=true;a.mesh.scale.setScalar(a.size*(1-(1-k)**2));
   a.mesh.material.opacity=.93*(1-k);a.mesh.position.z+=dt*r.speed*.27;
  }
  const height=r.jump||0,swing=Math.sign(r.drift||0),x=r.x,fire=r.fever>0;
  contact=hero.getObjectByName('contact');contact.visible=height<=0;
  if(height>0){
   hero.position.y+=height;hero.rotation.x=Math.min(.23,Math.max(-.19,(height-prevJump)/Math.max(.001,dt)*.018));
   box(props,x,.03,.03,1.88,.02,3.88,0x252434);
  }
  prevJump=height;
  if(swing&&!height){
   hero.rotation.y-=swing*.29;hero.rotation.z-=swing*.084;
   for(let i=0;i<11;i++){
    const u=(i*.71+r.time*3.7)%1;
    box(neon,x-swing*(1.27+u*1.24),.08+u*.74,1.03+u*2.12,.046,.044,.41,i%2?yellow:hot,-.32,-swing*.59);
   }
  }
  if(r.combo>=5||fire)for(const s of sides){
   const length=(fire?2.52:r.combo>=10?1.2:.72)*(.89+.15*Math.sin(r.time*58+s));
   for(let j=0;j<4;j++){
    const w=(4-j)*.057;
    box(neon,x+s*.63+Math.sin(r.time*38+j)*.029,height+.46,2.24+length*(j+.5)/4,w,w,length*.28,j===0?0xffffe4:j===1?yellow:hot);
   }
  }
  if(fire||r.combo>=10||swing){
   path.unshift({x,height,d:r.distance});
   while(path.length>30||r.distance-path[path.length-1].d>7)path.pop();
   for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dz=a.d-b.d,dx=b.x-a.x,dy=b.height-a.height;
    for(const s of sides)box(neon,(a.x+b.x)/2+s*.955,.12+(a.height+b.height)/2,1.54+r.distance-(a.d+b.d)/2,.12*(1-i/path.length)+.02,.036,Math.hypot(dx,dy,dz)+.025,fire?yellow:swing?hot:ice,-Math.atan2(dy,dz),Math.atan2(dx,dz));
   }
  }else path.length=0;
  if(fire)for(const s of sides)for(let i=0;i<12;i++){
   const u=(i*.37+r.time*2)%1;
   box(neon,x+s*(1.16+u*.4),height+.2+u*.6,3*u-1.3,.074,.11,1.24,i%2?yellow:hot,-.32,s*.16);
  }
  commit(props);commit(neon);
 }
 return {step,emit,clear,equip};
}
