// Crash fragments share four instanced batches. No external textures.
function makeCrashFX(THREE,scene){
 const T=THREE,batches=[],root=new T.Group(),temp=new T.Object3D(),part=new T.Object3D(),mat=new T.Matrix4(),color=new T.Color();
 root.name='impact';scene.add(root);
 function batch(geo,material,limit){
  const m=new T.InstancedMesh(geo,material,limit);
  m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(m);batches.push(m);return m;
 }
 const cube=new T.BoxGeometry(),solid=batch(cube,new T.MeshLambertMaterial(),384);
 const wheel=batch(new T.CylinderGeometry(.5,.5,1,12).rotateZ(Math.PI/2),new T.MeshLambertMaterial(),40);
 const hot=batch(cube,new T.MeshBasicMaterial({toneMapped:false}),420);
 const texels=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++){
  const d=Math.hypot((i%64)-31.5,(i>>6)-31.5)/32;
  texels.set([255,255,255,Math.round(255*Math.pow(Math.max(0,1-d),2.5))],i*4);
 }
 const tex=new T.DataTexture(texels,64,64);tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const glow=batch(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),64);
 const R=Math.random,pm=()=>R()*2-1,cap=380,items=Array.from({length:cap},()=>({life:0,age:0}));let at=0;
 function add(k,x,y,z,u,v,w,life,size,col){
  const a=items[at];at=(at+1)%cap;
  a.k=k;a.x=x;a.y=y;a.z=z;a.u=u;a.v=v;a.w=w;a.life=life;a.age=0;a.s=size;a.col=col;a.sign=Math.sign(u)||1;a.spin=pm();a.g=29;a.bounce=.35;
  return a;
 }
 function emit(e){
  if(!['smash','hurt','cell','repair','boost'].includes(e.kind))return;
  const x=e.x||0,z=-(e.z||2.4),truck=e.source==='truck',smash=e.kind==='smash',hurt=e.kind==='hurt',impact=smash||hurt;
  const tint=smash?0xff8524:hurt?0xff3113:e.kind==='repair'?0x4cff94:0x21eeff;
  const paint=truck?0xeb5519:(e.color||0x4077d0);
  if(smash){
   for(let s of [-1,1]){
    const a=add('shell',x+.48*s,.78,z, s*(7.7+R()*1.8),6+R()*2,-7,.89,truck?1.22:1,paint);
    a.truck=truck;a.g=22;
    for(let j of [-1,1]){
     const tire=add('wheel',x+.9*s,.45,z+1.3*j,s*(3.5+R()*4),2.4+R()*4,-4+pm()*4,1.05,truck?.46:.32,0x121827);
     tire.bounce=.6;
    }
   }
   for(let i=0;i<27;i++){
    const glass=i%3===0;
    add(glass?'glass':'chip',x+pm()*.8,.65+R()*.8,z+pm()*1.55,pm()*13,1+R()*10,pm()*8-4,.48+R()*.4,.09+R()*.3,glass?0xb1f7ff:i%4===1?0x293245:paint);
   }
  }
  const front=impact?z+(truck?2.56:1.55):z;
  for(let i=0;i<(smash?48:hurt?28:19);i++){
   const s=i%2?1:-1;
   const a=add('spark',x+pm()*.7,.6+R()*.52,front+pm()*.55,s*(2+R()*15),pm()*7+4,pm()*9-4,.18+R()*.36,.016+R()*.024,impact?(i%4===0?0xfff5b7:i%2?0xffbd38:tint):tint);
   a.g=impact?25:3;
  }
  for(let i=0;i<(impact?6:3);i++){
   const a=add('flare',x+pm()*.84,.68+R()*.58,front+pm()*.8,pm()*4,1+R()*4,-7,.15+R()*.22,i===0?5.2:2.2+R()*1.3,i===0?0xfffac6:tint);
   a.g=0;
  }
 }
 function stamp(mesh,x,y,z,w,h,d,col,gain=1){
  if(mesh.count>=mesh.instanceMatrix.count)return;
  part.position.set(x,y,z);part.scale.set(w,h,d);part.updateMatrix();
  mat.multiplyMatrices(temp.matrix,part.matrix);
  mesh.setMatrixAt(mesh.count,mat);mesh.setColorAt(mesh.count++,color.setHex(col).multiplyScalar(gain));
 }
 function step(dt,speed=36){
  dt=Math.min(.06,Math.max(0,dt));for(const m of batches)m.count=0;
  for(const a of items){
   if(a.age>=a.life)continue;
   const t=a.age+=dt,frac=t/a.life;
   if(frac>=1)continue;
   a.v-=a.g*dt;a.x+=a.u*dt;a.y+=a.v*dt;
   a.z+=dt*(a.w+speed*(a.k==='shell'?.35:.43));
   if(a.z>8||Math.abs(a.x)>12){a.age=a.life;continue}
   const floor=a.k==='wheel'?a.s:a.k==='shell'?.5:.04;
   if(a.y<floor){a.y=floor;a.v=Math.abs(a.v)*a.bounce;a.u*=.86}
   temp.position.set(a.x,a.y,a.z);
   const scale=a.s*Math.min(1,(1-frac)*4),s=a.sign;
   temp.scale.setScalar(scale);
   if(a.k==='spark'){
    temp.rotation.set(0,-Math.atan2(a.w,a.u),Math.atan2(a.v,Math.hypot(a.w,a.u)),'YXZ');
    temp.updateMatrix();stamp(hot,0,0,0,5+9*(1-frac),1,1,a.col,1.7*(1-frac));continue;
   }
   if(a.k==='flare'){
    temp.rotation.set(-.35,0,0);temp.updateMatrix();stamp(glow,0,0,0,1+frac,1+frac,1,a.col,(1-frac)**2*2.1);continue;
   }
   if(a.k==='shell'){
    temp.rotation.set(-t*(4.5+a.spin),t*s*3,-s*t*(5.5+a.spin),'XYZ');temp.updateMatrix();
    stamp(solid,0,-.18,0,.91,.4,3.72,a.col);
    stamp(solid,0,-.4,0,.83,.12,3.48,0x1a1b27);
    if(a.truck){
     stamp(solid,0,.84,.46,.92,1.9,3.1,0xa6aeb8);
     stamp(solid,0,.62,-1.42,.9,1.38,.84,a.col);
     stamp(solid,0,.72,2.02,.88,.17,.05,0xff9628);
    }else{
     stamp(solid,0,.09,0,.91,.18,3.46,a.col);
     stamp(solid,0,.39,.05,.77,.45,1.96,0x192d41);
     stamp(solid,0,.65,0,.81,.11,1.62,a.col);
     stamp(solid,.385*s,.36,.18,.055,.5,.09,a.col);
    }
    stamp(hot,s*.12,-.09,1.868,.53,.104,.05,0xff2511,1.5);
    stamp(solid,0,-.26,1.9,.94,.11,.09,0x222b38);
   }else if(a.k==='wheel'){
    temp.rotation.set(t*19,t*3*a.spin,t*5*s);temp.updateMatrix();
    stamp(wheel,0,0,0,.76,2,2,0x111523);stamp(wheel,0,0,0,.81,1.18,1.18,0x8899ad);
   }else{
    temp.rotation.set(13*t,21*t*a.spin,10*t*s);temp.updateMatrix();
    stamp(a.k==='glass'?hot:solid,0,0,0,1,.11,.61,a.col,a.k==='glass'?.55+Math.abs(Math.sin(t*17)):.95);
   }
  }
  for(const m of batches){m.visible=m.count>0;if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}
 }
 function clear(){at=0;for(const a of items)a.life=0;for(const m of batches)m.count=0}
 function dispose(){clear();scene.remove(root);for(const m of batches){m.dispose();m.geometry.dispose();m.material.dispose()}tex.dispose()}
 return {emit,step,clear,dispose};
}
