// Spin Eater — Helix reclamation yard. Decorative objects sit outside the playable disk.
function eatArena(T,scene){
 const {PI,sin,cos}=Math,tau=PI*2
 const colors=[
  ['#25495c','#17384e','#56f5e8','#0ca5b2','#233d56','#113045','#88d7f4'],
  ['#464861','#293249','#ff9b5a','#b95a3a','#543943','#443242','#ffbf8b'],
  ['#313d64','#1e2343','#67edff','#7b64e6','#342755','#21163a','#b685ff']
 ]
 const hemi=new T.HemisphereLight(0xf4fcff,0x8296ae,1.8)
 const sun=new T.DirectionalLight(0xfff0dd,2.25),edge=new T.DirectionalLight(0x86edff,2.25)
 sun.position.set(-6,12,7);edge.position.set(5,5,-9)
 const sky=new T.Color(),mist=new T.Fog(0x214250,20,62)
 const disk=new T.Group(),outer=new T.Group()
 scene.add(hemi,sun,edge,disk,outer)
 const basic=color=>new T.MeshBasicMaterial({color})
 function mesh(parent,g,m,y){
  const o=new T.Mesh(g,m);o.position.y=y;parent.add(o);return o
 }
 function loop(parent,inner,r,y,material,N=128){
  const m=mesh(parent,new T.RingGeometry(inner,r,N),material,y)
  m.rotation.x=-PI/2;return m
 }
 function drum(parent,r,y,h,material,N=128){
  return mesh(parent,new T.CylinderGeometry(r,r,h,N),material,y)
 }
 const black=basic(0x0a1927),steel=basic(0x456073),electric=basic(0x5effef),warm=basic(0xffbe32)
 const screen=document.createElement('canvas')
 screen.width=screen.height=1536
 const c=screen.getContext('2d'),map=new T.CanvasTexture(screen)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const floor=mesh(disk,new T.CircleGeometry(28,192),new T.MeshBasicMaterial({map}),0)
 floor.rotation.x=-PI/2
 function floorArt(p){
  let seed=525
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function polygon(x,y,r){
   c.beginPath()
   const d=8
   c.moveTo(x+d,y);c.lineTo(x+r-d,y);c.lineTo(x+r,y+d);c.lineTo(x+r,y+r-d)
   c.lineTo(x+r-d,y+r);c.lineTo(x+d,y+r);c.lineTo(x,y+r-d);c.lineTo(x,y+d);c.closePath()
  }
  function arc(r,start,end,w,col){
   c.beginPath();c.lineWidth=w;c.strokeStyle=col;c.arc(0,0,r,start,end);c.stroke()
  }
  function wedge(x,y,scale,paint){
   c.save();c.translate(x,y);c.scale(scale,scale)
   c.fillStyle=paint;c.beginPath();c.moveTo(-28,11);c.lineTo(0,-7);c.lineTo(28,11);c.lineTo(28,-2);c.lineTo(0,-20);c.lineTo(-28,-2);c.fill();c.restore()
  }
  c.setTransform(1,0,0,1,768,768);c.fillStyle='#0f2431';c.fillRect(-768,-768,1536,1536)
  // Square press-formed plates, stamped seams, recessed fasteners, and maintenance latches.
  for(let z=-5;z<=5;z++)for(let x=-5;x<=5;x++){
   const u=x*150-74,v=z*150-74,g=c.createLinearGradient(u,v,u+50,v+150)
   g.addColorStop(0,p[0]);g.addColorStop(1,p[1])
   polygon(u,v,148);c.fillStyle=g;c.fill()
   c.fillStyle=rand()>.5?'#0014270a':'#afdcef08';c.fill()
   polygon(u+1,v+1,146);c.strokeStyle='#91caee31';c.lineWidth=1.6;c.stroke()
   for(const a of [0,1])for(const b of [0,1]){
    const X=u+11+a*126,Y=v+11+b*126
    c.fillStyle='#9cc8eb66';c.fillRect(X-2,Y,5,4)
    c.fillStyle='#0e2336';c.fillRect(X-2,Y-1,5,4)
   }
   if((x+z)%2===0){
    c.fillStyle='#0e2137b0';c.fillRect(u+56,v+2,36,9)
    c.fillStyle=p[2]+'88';c.fillRect(u+61,v+5,13,3)
    c.fillStyle='#91c6dd66';c.fillRect(u+76,v+5,10,3)
   }
   if(rand()>.69)for(let j=0;j<5;j++){
    c.fillStyle='#0c1b2780';c.fillRect(u+117,v+47+j*8,17,4)
    c.fillStyle='#c8dff044';c.fillRect(u+117,v+51+j*8,17,1)
   }
   if(rand()>.73){
    c.fillStyle='#b7dde04d';c.font='900 9px monospace';c.textAlign='left'
    c.fillText('HX '+(z+5)+'-'+(x+5),u+13,v+129)
   }
  }
  // Subtle wheel scars and broad directional paint. Kept dark to avoid competing with pickups.
  for(let j=0;j<3800;j++){
   c.fillStyle=j%2?'#afdfed12':'#0f203218'
   c.fillRect(rand()*1536-768,rand()*1536-768,rand()*9+.4,rand()*1.7)
  }
  for(let i=0;i<125;i++){
   const a=rand()*tau
   arc(25+rand()*730,a,a+rand()*1.8,rand()*1.6+.3,'#c5dfea0f')
  }
  for(const r of [121,365,630]){
   arc(r,0,tau,2.2,p[2]+'43');arc(r+10,0,tau,1,'#efedcf52')
   for(let i=0;i<24;i++){
    const a=i*tau/24
    arc(r+5,a,a+.126,5,p[2]+'35')
    if(i%3===0){
     c.save();c.rotate(a)
     for(let k=0;k<2;k++)wedge(0,-r+35+k*14,.73,p[2]+'4f')
     c.restore()
    }
   }
  }
  for(let i=0;i<4;i++){
   c.rotate(PI/2)
   c.fillStyle='#ffdd893b';c.fillRect(-1,170,2,126)
   c.fillRect(-1,396,2,158)
   c.fillStyle='#d0efff2b';c.font='1000 35px Arial';c.textAlign='center'
   c.fillText('0'+(1+i),0,-286)
   for(let k=0;k<7;k++){
    c.fillStyle='#e8dec43d';c.fillRect(42,547+k*6,16,3);c.fillRect(-58,547+k*6,16,3)
   }
  }
  arc(73,0,tau,7,p[2]+'3e')
  for(let i=0;i<3;i++){
   c.rotate(tau/3);arc(44,.15,1.94,16,p[2]+'68')
   wedge(43,1,.34,p[2]+'77')
  }
  const shade=c.createRadialGradient(0,0,5,0,0,775)
  shade.addColorStop(0,'#85e8ff0c');shade.addColorStop(.72,'#01192c00');shade.addColorStop(1,'#00142c60')
  c.fillStyle=shade;c.fillRect(-768,-768,1536,1536)
  map.needsUpdate=true
 }
 drum(disk,27.99,-.52,1,black)
 drum(disk,27.86,-1.37,.78,steel)
 drum(disk,27.91,-1.22,.21,electric)
 drum(disk,27.22,-3.9,4.3,black)
 drum(disk,27.3,-2.62,.15,warm)
 // A fixed-width hazard stripe at the current drop-off.
 const caution=new T.ShaderMaterial({uniforms:{phase:{value:0},span:{value:28}},vertexShader:`
 varying vec2 pos;
 void main(){pos=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec2 pos;uniform float phase;uniform float span;
 void main(){
  float d=(28.-length(pos))*span/28.;
  if(d>1.01)discard;
  float a=atan(pos.y,pos.x)/6.2831853;
  float z=fract(a*108.+d*.65);
  vec3 c=mix(vec3(.035,.055,.095),vec3(.98,.68,.13),smoothstep(.47,.52,z));
  if(d<.14)c=vec3(1.,.32,.07);
  if(d>.71)c=vec3(.055,.092,.125);
  if(d>.82&&d<.905)c=vec3(1.,.78,.28)*(.8+.19*sin(phase*3.+a*50.265));
  if(d<.05)c=vec3(1.,.95,.61);
  gl_FragColor=vec4(c,1.);
 }`})
 mesh(disk,new T.RingGeometry(24.6,28,192).rotateX(-PI/2),caution,.016)
 // Independent mechanical drum surrounding the edge. Geometry never crosses into play.
 const body=new T.BoxGeometry(),tmp=new T.Object3D(),paint=new T.Color()
 let seed=5179
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const staticParts=[],runners=[]
 function block(dst,x,y,z,w,h,d,col,rot=0,roll=0){
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,rot,roll,'YXZ');tmp.updateMatrix()
  dst.push([tmp.matrix.clone(),col])
 }
 function radial(dst,a,r,y,w,h,d,col,roll=0){
  block(dst,sin(a)*r,y,cos(a)*r,w,h,d,col,a,roll)
 }
 function batch(dst,parent){
  const m=new T.InstancedMesh(body,new T.MeshLambertMaterial(),dst.length)
  dst.forEach(([mx,col],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,paint.set(col))})
  parent.add(m);return m
 }
 const fanCenters=[]
 for(let i=0;i<24;i++){
  const a=i*tau/24
  radial(staticParts,a,34,-7.32,8.46,6.83,10.5,0x1a2834)
  radial(staticParts,a,34,-3.95,8.39,.59,9.32,0x384854)
  radial(staticParts,a,30.18,-3.52,7.83,.31,.73,0x5d6e76)
  radial(staticParts,a,29.62,-3.38,6.82,.14,.16,0x27cddd)
  radial(staticParts,a,37.97,-2.77,9.55,1.68,.43,0x728591)
  if(i%2===0){
   const r=34.04
   fanCenters.push([sin(a)*r,cos(a)*r,i])
   for(let j=0;j<32;j++){
    const q=j*tau/32
    block(staticParts,sin(a)*r+sin(q)*3.23,-3.25,cos(a)*r+cos(q)*3.23,.55,.61,.39,j%4===0?0xf5b638:0x617484,q)
   }
  }else{
   for(let j=-4;j<=4;j++){
    radial(staticParts,a+j*.021,33.25,-3.5,.41,.23,4.35,0x1c2f42)
    radial(staticParts,a+j*.021,33.25,-3.36,.1,.05,4.1,0x5d747a)
   }
   for(const i of [-1,1]){
    radial(staticParts,a+i*.079,36.05,-2.98,2.57,1.55,1.48,0xd97822)
    radial(staticParts,a+i*.079,36.05,-2.13,2.68,.16,1.55,0xffb82e)
   }
  }
 }
 for(let i=0;i<72;i++){
  const a=i*tau/72
  radial(staticParts,a,28.82,-2.49,1.54,.44,1.33,0x273644)
  radial(staticParts,a,28.79,-2.24,.88,.08,.66,i%3===0?0xfbae2c:0x718998)
 }
 batch(staticParts,outer)
 // Ventilation rotors and exposed planetary teeth use a single dynamic draw call.
 const fanCount=fanCenters.length
 const rotor=new T.InstancedMesh(body,new T.MeshLambertMaterial(),fanCount*26)
 const ventGeometry=new T.CylinderGeometry(3.1,3.1,.5,32)
 const vents=new T.InstancedMesh(ventGeometry,black,fanCount)
 for(const [i,[x,z]] of fanCenters.entries()){
  vents.setMatrixAt(i,new T.Matrix4().makeTranslation(x,-3.36,z))
  for(let j=0;j<26;j++)rotor.setColorAt(i*26+j,paint.set(j===0?0xe9b036:j===1?0x273849:j<10?0x638195:0x445360))
 }
 outer.add(vents,rotor);rotor.frustumCulled=false;rotor.instanceMatrix.setUsage(T.DynamicDrawUsage)
 function turn(t){
  let index=0
  function piece(x,y,z,w,h,d,a,b=0){
   tmp.position.set(x,y,z);tmp.rotation.set(0,a,b,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
   rotor.setMatrixAt(index++,tmp.matrix)
  }
  for(const [x,z,index] of fanCenters){
   const f=t*(index%4?1.07:-1.15)+index
   piece(x,-2.61,z,1.2,.49,1.2,f)
   piece(x,-2.33,z,.85,.19,.85,f)
   for(let j=0;j<8;j++){
    const a=j*tau/8+f
    piece(x+sin(a)*1.59,-2.82,z+cos(a)*1.59,.68,.14,2.3,a+.17,.29)
   }
   for(let j=0;j<16;j++){
    const a=j*tau/16-f*.28
    piece(x+sin(a)*2.92,-2.85,z+cos(a)*2.92,.54,.22,.33,a)
   }
  }
  rotor.instanceMatrix.needsUpdate=true
 }
 // Raised shipyards, floating skyline pylons, cranes and dock lights.
 const city=[],lights=[]
 for(let i=0;i<78;i++){
  const a=i*tau/78,r=43+random()*17,y=3+random()*19,w=2+random()*3.72
  radial(city,a,r,y-18,w,36,w,random()<.5?0x243947:0x263047)
  radial(city,a,r,y+.45,w*.79,1,w*.79,0x617184)
  if(i%3===0){
   radial(city,a,r,y+2.4,.11,3.5,.11,0x89959d)
   radial(lights,a,r,y+4.21,.24,.25,.24,0xff3f21)
   radial(lights,a,r-w*.51,y-3.22,.14,6.42,.08,0x7cfaff)
  }
  for(let j=0;j<12;j++)if(random()<.72)radial(lights,a,r-w*.51,y-j*.85-.51,w*(.23+random()*.58),.17,.06,random()<.6?0x43d1e9:0xffbf65)
 }
 for(let i=0;i<9;i++){
  const a=(i+.47)*tau/9
  radial(city,a,39,3,1.4,12,1.4,0x945327)
  radial(city,a,39,9.02,2.3,2,2.19,0xee9432)
  radial(lights,a,37.9,9.26,1.92,.8,.04,0xffce75)
  radial(city,a,39,10.43,14,.62,1.2,0xcb812b)
  radial(city,a+.137,38.5,7.9,.08,4.62,.08,0x182539)
  radial(city,a+.137,38.5,5.47,.62,.62,.6,0xd57c23)
 }
 const skyline=new T.Group();scene.add(skyline);batch(city,skyline);const led=batch(lights,skyline);led.material.dispose();led.material=basic(0xffffff)
 let last=-1
 return function update(n=1,radius=28,t=0,home=false){
  const biome=Math.min(2,Math.max(0,Math.floor((n-1)/3))),p=colors[biome]
  if(last!==biome){
   last=biome;floorArt(p);sky.set(p[4]);mist.color.copy(sky);edge.color.set(p[6]);electric.color.set(p[2])
  }
  scene.background=sky;scene.fog=home?mist:null
  // On the chase camera the skyline sits below the yard even when the player
  // hugs the south lip. The showroom raises its distant towers behind the rotor.
  skyline.position.y=home?-2:-23
  skyline.scale.set(home?.42:1,home?.47:1,home?.42:1)
  const s=home?.15:radius/28
  disk.scale.set(s,1,s);outer.scale.set(s,1,s)
  map.repeat.set(s,s);map.offset.set(.5-.5*s,.5-.5*s)
  caution.uniforms.phase.value=t;caution.uniforms.span.value=home?10:radius
  turn(t)
 }
}
