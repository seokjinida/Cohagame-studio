// Original procedural low-poly models and Caribbean water. No external art.
function makeSea(T,canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-180,180,330,-330,.1,2400);
 const pi=Math.PI,sin=Math.sin,cos=Math.cos;
 const sun=new T.DirectionalLight(0xffeacd,2.02);
 sun.position.set(-340,600,230);scene.add(sun,new T.HemisphereLight(0xfffaff,0x799cef,1.97));
 const water=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{t:{value:0},h:{value:0}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 v;
 uniform float t,h;
 float rand(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(rand(a),rand(a+vec2(1,0)),b.x),mix(rand(a+vec2(0,1)),rand(a+1.),b.x),b.y);}
 float d(vec2 a,vec2 b){return length(a/b);}
 void main(){
  vec2 p=vec2(v.x,1.-v.y)*vec2(360.,660.);
  float e=min(p.x,360.-p.x);
  float time=t*.6;
  float n=noise(p*.024+vec2(.01,time*.06));
  float f=noise(p*vec2(.075,.19)+vec2(time*.13,time*.3));
  float w=noise(p*vec2(.052,.108)+vec2(-time*.16,-time*.25));
  float sand=min(d(p-mix(vec2(-23,192),vec2(8,256),h),vec2(60,42)),d(p-mix(vec2(380,406),vec2(356,184),h),vec2(67,55)));
  sand=min(sand,d(p-mix(vec2(-13,542),vec2(39,530),h),vec2(67,56)));
  sand=min(sand,d(p-vec2(359,596),vec2(67,78)));
  float shoal=min(1.2*e/75.+1.2,sand)+.29*(n-.5)+.09*f;
  float light=clamp(.39+.24*cos(p.y*.013-2.5)+.32*n+.08*f,0.,1.);
  vec3 col=mix(vec3(.018,.194,.353),vec3(.027,.54,.687),light);
  col=mix(col,vec3(.02,.768,.786),.83*(1.-smoothstep(.8,2.75,shoal)));
  col=mix(col,vec3(.40,.924,.82),.77*(1.-smoothstep(.78,1.22,shoal)));
  col+=vec3(.033,.059,.061)*smoothstep(.44,.49,f+w*.25)*(1.-smoothstep(.49,.56,f+w*.25));
  col+=vec3(.38,.52,.51)*smoothstep(1.50,1.77,f+w);
  col+=vec3(.46,.55,.51)*(1.-smoothstep(.013,.052,abs(shoal-.846-.044*sin(t*1.7))));
  if(h<.5){
    float edge=min(e-12.,p.y-85.);
    float d=abs(edge+1.5*(f-.5)+sin(p.y*.15+t)*.65);
    col+=vec3(.24,.33,.33)*(1.-smoothstep(.05,1.9,d));
    col*=.76+.24*smoothstep(-5.,2.,edge);
  }else col*=.65+.35*smoothstep(.0,.46,v.y);
  gl_FragColor=vec4(col,1.);
 }`});
 const sea=new T.Mesh(new T.PlaneGeometry(2,2),water);sea.frustumCulled=false;sea.renderOrder=-100;scene.add(sea);
 const ink=0x182640,teak=0x893f28,wood=0xcd7433,gold=0xffb324,sunlit=0xffdd72,white=0xfff2ca,silk=0xfffbef,red=0xe4342d,blue=0x105697;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,flatShading:true,side:T.DoubleSide});
 const boxShape=new T.BoxGeometry(),gemShape=new T.IcosahedronGeometry(1,0),sphereShape=new T.SphereGeometry(1,10,7);
 const verts=[],colors=[],pt=new T.Vector3(),ang=new T.Euler(),tint=new T.Color();
 function tri(c,a,b,d){tint.set(c);verts.push(...a,...b,...d);for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b)}
 function quad(c,a,b,d,e){tri(c,a,b,d);tri(c,a,d,e)}
 function stamp(g,c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const a=g.attributes.position;ang.set(rx,ry,rz);tint.set(c);
  for(let i=0;i<(g.index?g.index.count:a.count);i++){
   pt.fromBufferAttribute(a,g.index?g.index.array[i]:i);
   pt.set(pt.x*sx,pt.y*sy,pt.z*sz).applyEuler(ang);
   verts.push(pt.x+x,pt.y+y,pt.z+z);colors.push(tint.r,tint.g,tint.b)
  }
 }
 const box=(...a)=>stamp(boxShape,...a),gem=(...a)=>stamp(gemShape,...a);
 const cylShapes=new Map();
 function cyl(c,x,y,z,r,l,rx=0,k=1,s=12){
  const id=k+':'+s;if(!cylShapes.has(id))cylShapes.set(id,new T.CylinderGeometry(k,1,1,s));
  stamp(cylShapes.get(id),c,x,y,z,r,l,r,rx);
 }
 function rope(c,a,b,w){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a)),m=new T.Vector3(...a).addScaledVector(v,.5);
  const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()));
  box(c,m.x,m.y,m.z,w,v.length(),w,e.x,e.y,e.z)
 }
 function bake(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  verts.length=colors.length=0;return new T.Mesh(g,mat)
 }
 function hull(c,base){
  const points=[[0,-1.24],[.39,-.78],[.56,-.29],[.56,.57],[.44,.96],[-.44,.96],[-.56,.57],[-.56,-.29],[-.39,-.78]];
  let last;
  for(const [y,s,col] of [[-.06,.70,ink],[.16,.88,base],[.21,.94,gold],[.39,1,c],[.444,1.01,sunlit],[.45,.88,ink]]){
   const curr=points.map(([x,z])=>[x*s,y,z*s]);
   if(last)curr.forEach((p,i)=>{const n=(i+1)%curr.length;quad(col,last[i],p,curr[n],last[n])});
   last=curr;
  }
  last.forEach((p,i)=>tri(wood,p,last[(i+1)%last.length],[0,.45,0]));
  for(let i=-2;i<=2;i++)box(teak,i*.148,.453,.01,.01,.008,1.42);
  for(const s of [-1,1]){
   for(let j=0;j<3;j++){
    const z=.42-j*.32;
    box(ink,s*.56,.32,z,.062,.142,.16);
    if(j<2)box(0x344457,s*.614,.324,z,.092,.076,.094);
   }
   box(c,s*.484,.52,.615,.12,.16,.36,0,-s*.20);
   box(sunlit,s*.484,.61,.615,.13,.028,.37,0,-s*.20)
  }
 }
 function sail(z,y,r,team,c){
  cyl(teak,0,.4+y/2,z,.036,y,0,.75);cyl(gold,0,y+.405,z,.046,.117);
  const top=y+.19,mid=top-r*.43;
  box(teak,0,top,z,1.84*r,.04,.045);
  const p=(i,j)=>[i*r*(.755+.097*j),top-j*r*.93-.052*i*i,z-.24*r*sin(j*pi)+.04*i*i];
  for(let i=-4;i<4;i++)for(let j=0;j<6;j++){
   quad(i===-4||i===3?c:(i%2?team:white),p(i/4,j/6),p(i/4,(j+1)/6),p((i+1)/4,(j+1)/6),p((i+1)/4,j/6));
  }
  for(const s of [-1,1])rope(ink,[s*.81*r,top,z],[s*.46,.47,z+.36],.009);
  const w=.24*r;
  for(let i=0;i<8;i++){
   const a=i*pi/4,b=a+pi/4;
   tri(c,[0,mid,z-.264*r],[w*sin(a),mid+w*cos(a),z-.264*r],[w*sin(b),mid+w*cos(b),z-.264*r]);
   const a1=a+pi/8;
   tri(gold,[0,mid,z-.279*r],[w*.39*sin(a1),mid+w*.39*cos(a1),z-.279*r],[w*(i%2?.64:1.22)*sin(a),mid+w*(i%2?.64:1.22)*cos(a),z-.279*r]);
  }
  tri(red,[0,y+.45,z],[0,y+.29,z],[.08,y+.36,z+.56]);
 }
 function hero(){
  hull(blue,ink);
  box(blue,0,.58,.73,.87,.29,.49);box(teak,0,.75,.73,.96,.065,.56);box(gold,0,.785,.73,.985,.035,.58);
  for(let i=-2;i<=2;i++)box(0x83e4ff,i*.142,.59,.47,.097,.14,.023);
  for(const s of [-1,1]){
   for(let j=0;j<4;j++)box(teak,s*.457,.85,.5+j*.158,.03,.14,.035);
   box(ink,s*.457,.93,.73,.044,.04,.58)
  }
  rope(wood,[0,.365,-.91],[0,.77,-1.62],.051);
  rope(ink,[0,.77,-1.62],[0,1.94,-.17],.011);
  tri(white,[.015,1.74,-.26],[.015,.76,-1.43],[.015,.78,-.49]);
  sail(.60,1.43,.72,silk,0x17819b);
  sail(-.20,1.79,1.12,silk,blue);
  return bake()
 }
 function unit(kind){
  if(kind==='reef'){
   for(let i=0;i<7;i++){const a=i*2.42;gem(i%2?0x697691:0x5a5471,.55*sin(a),.16,.55*cos(a),.5,.55,.58,.14,a)}
   gem(0x858398,.05,.4,-.1,.74,.9,.68,.3);gem(0x80bd4a,.05,.93,-.17,.60,.26,.54,.2)
  }else if(kind==='barrel'||kind==='bonus'){
   const c=kind==='bonus'?0x12d989:red;
   cyl(c,0,.48,0,.8,1.1);
   for(let j=0;j<2;j++)cyl(ink,0,.14+j*.76,0,.84,.145);
   cyl(gold,0,1.052,0,.78,.05);cyl(c,0,1.09,0,.65,.04);
   if(kind==='bonus'){box(white,0,1.14,0,.91,.06,.22);box(white,0,1.14,0,.22,.06,.91)}
   else{cyl(ink,0,1.15,0,.26,.12);gem(sunlit,.03,1.31,.05,.175,.25,.17)}
  }else{
   const player=kind==='player',boss=kind==='boss',arm=kind==='armor',c=player?blue:boss?0x8234ba:arm?0x4d6886:red;
   hull(c,ink);
   box(c,0,.53,.674,.8,.19,.42);
   box(gold,0,.637,.674,.85,.04,.45);
   if(player){
    cyl(ink,0,.58,-.14,.48,.23);cyl(gold,0,.72,-.14,.4,.08);
   }else{
    const tint=arm?0xa2bdcb:c;
    box(ink,0,.57,-.48,.43,.22,.45);
    cyl(ink,0,.67,-.75,.145,.54,-pi/2);
    cyl(gold,0,.67,-1,.16,.064,-pi/2);
    if(arm||boss)for(let s of [-1,1]){box(tint,s*.571,.5,.0,.24,.16,1.12);box(ink,s*.575,.6,.0,.082,.05,.94)}
    box(tint,0,.79,.06,1.37,.18,.67,.22);box(tint,0,.67,-.21,1.37,.32,.16);
    box(white,0,.89,.07,.26,.04,.66,.22);
    for(let s of [-1,1])box(gold,s*.667,.79,.06,.047,.24,.74,.22);
    cyl(teak,0,.82,.53,.035,.8);
    tri(boss?red:tint,[0,1.22,.53],[0,.96,.53],[.39,1.01,.92]);
    if(boss)for(let s of [-1,1])gem(gold,s*.38,.88,-.45,.19,.53,.21,0,0,s*.6);
   }
  }
  return bake()
 }
 function island(){
  cyl(0xffce74,0,.025,0,1,.09,0,.84,14);
  cyl(0xffe5a1,0,.078,0,.82,.03,0,.94);
  for(let i=0;i<8;i++)gem(i%2?0x698d45:0x42b54a,sin(i*5)*.36,.088,cos(i*5)*.34,.32,.24,.36,0,i);
  for(let i=0;i<2;i++){
   const s=i?.69:1,x=i?-.36:.23,z=i?.21:0;
   rope(teak,[x-.19,.09,z],[x,.96*s,z],.089);
   for(let j=0;j<9;j++){
    const a=2*pi*j/9,l=(j%2?.74:.52)*s,c=[0xa6dd30,0x37ac43,0x32c675][j%3];
    const p=(k,v,h)=>[x+l*(k*sin(a)+v*cos(a)),.96*s+h*l,z+l*(k*cos(a)-v*sin(a))];
    tri(c,p(0,0,0),p(.51,-.215,.15),p(.53,.21,.15));
    tri(c,p(1,0,-.19),p(.53,.21,.15),p(.51,-.215,.15));
   }
  }
  return bake()
 }
 const land=island(),lands=Array.from({length:4},()=>land.clone());
 scene.add(...lands);
 const flag=hero(),kinds={};
 for(const name of ['ship','armor','boss','barrel','bonus','reef','player'])kinds[name]=unit(name);
 const player=kinds.player;
 cyl(ink,0,.85,-.55,.22,1.28,-pi/2,.82);cyl(gold,0,.85,-1.12,.236,.12,-pi/2);
 cyl(ink,0,.85,-1.22,.18,.12,-pi/2);
 const gun=bake();player.add(gun);
 const shade=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:0x052641,transparent:true,opacity:.43,depthWrite:false}));
 shade.rotation.x=-pi/2;
 const myShade=shade.clone();
 for(let s of [-1,1])for(let i=0;i<=12;i++){
  const y=-245+i*37;
  cyl(i%2?white:gold,168*s,.13,y/.89,2.2,3);
  cyl(ink,168*s,.21,y/.89,2.3,.95);
 }
 const border=bake();
 scene.add(flag,player,myShade,border);
 const projectiles=[],units=new Map(),bits=[],sinking=[];
 stamp(sphereShape,0xffc334,0,0,0,4.8,4.8,4.8);
 const ball=bake();
 box(white,0,0,0,1,1,1);const shard=bake();
 const shMat=[gold,teak,white,red].map(color=>new T.MeshBasicMaterial({color}));
 for(let i=0;i<40;i++){const m=shard.clone();m.material=shMat[i%4];m.visible=false;scene.add(m);bits.push(m)}
 let ptr=0,homeMode,recoil=0;
 function emit(e){
  if(e.kind==='launch')recoil=1;
  if(e.kind==='sink'&&units.has(e.id)){
   const {m,sh}=units.get(e.id);units.delete(e.id);scene.remove(sh);
   sinking.push({m,life:0,size:m.scale.x,base:m.position.y});
  }
  if(['sink','boom','bonus'].includes(e.kind)){
   for(let i=0;i<10;i++){
    const m=bits[ptr++%bits.length],a=i*2.4;
    m.visible=true;m.position.set(e.x-180,6,(e.y-330)/.89);
    m.userData={vx:sin(a)*70,vy:62+32*(i%4),vz:cos(a)*70};
    m.scale.set(2+3*(i%3),2.8,2.4)
   }
  }
 }
 function resize(){
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  renderer.setSize(360,660,false)
 }
 resize();
 function clear(){
  for(const {m,sh} of units.values())scene.remove(m,sh);
  for(const f of sinking)scene.remove(f.m);sinking.length=0;units.clear();projectiles.forEach(m=>m.visible=false);bits.forEach(m=>m.visible=false);recoil=0;
 }
 function render(r,angle=0,time=0,dt=0,home=false){
  home=!!home||!r;const s=home?.485:.89;
  if(homeMode!==home){
   homeMode=home;clear();camera.position.set(0,900*s,900*Math.sqrt(1-s*s));camera.lookAt(0,0,0);
   flag.visible=!!home;player.visible=border.visible=!home;
   water.uniforms.h.value=home?1:0;
   const xy=home?[[8,256,42],[356,184,46],[39,530,44],[359,596,66]]:[[-23,192,29],[380,406,27],[-13,542,24],[359,596,34]];
   lands.forEach((m,i)=>{const [x,y,w]=xy[i];m.position.set(x-180,0,(y-330)/s);m.scale.set(w,w,w*.73/s)})
  }
  water.uniforms.t.value=time;
  if(home){
   flag.position.set(-8,1.8*sin(time*1.4),55/s);
   flag.scale.setScalar(94);flag.rotation.set(.022*sin(time),-2.38+.1*sin(time*.43),.043*sin(time*1.34));
   myShade.position.set(5,.4,62/s);myShade.scale.set(106,114,1)
  }else{
   const Z=235/s;
   player.position.set(0,.45*sin(time*2.1),Z);player.scale.setScalar(28);
   gun.rotation.y=-angle;recoil=Math.max(0,recoil-8*dt);gun.position.set(-sin(angle)*.28*recoil,0,cos(angle)*.28*recoil);
   myShade.scale.set(18,34,1);myShade.position.set(2,.25,Z+3);
   for(let i=sinking.length-1;i>=0;i--){
    const f=sinking[i],k=f.life+=dt*2.2;
    if(k>=1){scene.remove(f.m);sinking.splice(i,1);continue}
    f.m.scale.setScalar(f.size*(1-k*k));f.m.position.y=f.base+f.size*(.93*sin(pi*k)-.6*k);
    f.m.rotation.z=k*1.67;f.m.rotation.x=-k*.78;
   }
   const ids=new Set();
   for(const o of r.units){
    ids.add(o.id);
    if(!units.has(o.id)){
     const m=kinds[o.kind].clone(),sh=shade.clone();
     units.set(o.id,{m,sh});scene.add(m,sh)
    }
    const {m,sh}=units.get(o.id),k=o.radius;
    m.position.set(o.x-180,.51*sin(time*2+o.x),(o.y-330)/s+k*.25);
    m.rotation.y=['barrel','bonus','reef'].includes(o.kind)?0:pi+.17*sin(o.x+time*.72);
    m.scale.setScalar(k);sh.scale.set(k*.97,k*1.18,1);sh.position.set(m.position.x+2,.4,m.position.z+1)
   }
   for(const [id,{m,sh}] of units)if(!ids.has(id)){scene.remove(m,sh);units.delete(id)}
   while(projectiles.length<r.balls.length){const m=ball.clone();scene.add(m);projectiles.push(m)}
   projectiles.forEach((m,i)=>{const b=r.balls[i];m.visible=!!b;if(b)m.position.set(b.x-180,32,(b.y-330+14.6)/s)});
   for(const m of bits)if(m.visible){
    const v=m.userData;v.vy-=360*dt;m.position.x+=v.vx*dt;m.position.y+=v.vy*dt;m.position.z+=v.vz*dt;
    m.rotation.x+=dt*7;m.rotation.z+=dt*10;if(m.position.y<0)m.visible=false;
   }
  }
  renderer.render(scene,camera);
 }
 return {render,emit,clear,resize}
}
