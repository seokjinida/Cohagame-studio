// Original arena for Ring Rush. Arena coordinate system: XZ, gameplay surface at Y=0.
function makeArena(T,scene){
 const tau=Math.PI*2,{sin,cos}=Math
 const palettes=[
  ['#33e8ff','#307dff','#faffff','#152c48','#061327','#081430','#f56631'],
  ['#e489ff','#854dff','#ffecff','#2b214d','#130f2c','#1c0b32','#35ffc1'],
  ['#ffd276','#ff892c','#fff9df','#263747','#0a1828','#102537','#38e8ff'],
  ['#71ffe1','#158bcd','#ffefd1','#123a4b','#031a27','#02192c','#ffc167'],
  ['#ff65ba','#9e45ea','#fff3bd','#402056','#1b0d2b','#180b22','#ffb75c'],
  ['#ffd86a','#f39c29','#fff5c2','#40304a','#170e21','#1f1136','#70faff']
 ]
 const mat=(c)=>new T.MeshBasicMaterial({color:c})
 const stage=new T.Group(),stands=new T.Group()
 scene.add(stage,stands)
 const ambient=new T.HemisphereLight(0xe3eeff,0x7385ad,1.75)
 const key=new T.DirectionalLight(0xfff1de,2.3),back=new T.DirectionalLight(0x74c9ff,2.2)
 key.position.set(-7,13,7);back.position.set(5,4,-8)
 scene.add(ambient,key,back)
 let seed=850141
 const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function mesh(geometry,material,y,parent=stage){
  const m=new T.Mesh(geometry,material); m.position.y=y;parent.add(m);return m
 }
 const dark=mat(0x0a1528),side=mat(0x203c59),beam=mat(0x37f0ff),warning=mat(0xff4255)
 mesh(new T.CylinderGeometry(7.5,7.33,.48,128),dark,-.243)
 mesh(new T.CylinderGeometry(7.34,6.58,.94,96),side,-.956)
 mesh(new T.CylinderGeometry(6.57,5.7,1.3,96),dark,-2.05)
 mesh(new T.CylinderGeometry(5.72,3.6,1.6,80),side,-3.47)
 mesh(new T.CylinderGeometry(3.61,3.65,14,64),dark,-11.26)
 for(const [r,y,h,m] of [[7.51,-.10,.085,warning],[7.49,-.29,.04,warning],[6.62,-1.426,.054,beam],[5.75,-2.68,.115,beam],[4.07,-3.955,.05,beam]]){
  mesh(new T.CylinderGeometry(r,r,h,128,1,true),m,y)
 }
 // Floor markings are drawn once per biome into one texture.
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=1024
 const c=sheet.getContext('2d'),map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 mesh(new T.CircleGeometry(7.5,160),new T.MeshBasicMaterial({map}),0).rotation.x=-Math.PI/2
 function surface(p,cup){
  const [a,b,hi,base,low]=p
  c.setTransform(1,0,0,1,512,512)
  function arc(r,w,col,s=0,e=tau,glow=0){
   c.lineWidth=w;c.strokeStyle=col;c.shadowColor=col;c.shadowBlur=glow
   c.beginPath();c.arc(0,0,r,s,e);c.stroke();c.shadowBlur=0
  }
  function path(points,fill){
   c.beginPath();for(const pair of points)c.lineTo(...pair);c.closePath();c.fillStyle=fill;c.fill()
  }
  const bg=c.createRadialGradient(0,-115,5,0,0,515)
  bg.addColorStop(0,base);bg.addColorStop(.83,low);bg.addColorStop(.94,'#3c1830');bg.addColorStop(1,'#b83141')
  c.fillStyle=bg;c.fillRect(-512,-512,1024,1024)
  // Inlaid honeycomb composite. One path, no per-frame canvas work.
  c.beginPath()
  for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++){
   const x=(i+(j%2)*.5)*39.84,y=j*34.5
   if(x*x+y*y>363*363)continue
   for(let k=0;k<4;k++){
    const q=k*tau/6,X=x+23*sin(q),Y=y+23*cos(q)
    if(k)c.lineTo(X,Y);else c.moveTo(X,Y)
   }
  }
  c.lineWidth=1.6;c.strokeStyle=a+'12';c.stroke()
  // Reflected banks of lights, baked into the polished surface.
  for(let i=0;i<6;i++){
   const q=(i+.5)*tau/6
   c.save();c.rotate(q);c.translate(0,377);c.scale(1,.42)
   const shine=c.createRadialGradient(0,0,0,0,0,166)
   shine.addColorStop(0,a+'44');shine.addColorStop(.44,b+'1a');shine.addColorStop(1,b+'00')
   c.fillStyle=shine;c.fillRect(-170,-170,340,340);c.restore()
  }
  // Brushed surface and recessed panel seams.
  for(let i=0;i<1800;i++){
   const s=rng()*tau
   arc(15+rng()*477,.55,'#dbedff0b',s,s+rng()*.32)
  }
  for(let i=0;i<16;i++){
   c.save();c.rotate(tau*i/16)
   path([[-2,148],[-8,376],[-25,398],[-27,458],[-21,458],[-20,399],[-5,380]],'#020c1944')
   if(i%2===0)path([[-3,178],[-3,398],[2,398],[2,178]],a+'13')
   arc(417,3,a+'56',.032,.36)
   arc(407,1.3,hi+'39',.085,.308)
   arc(453,5,'#ff7767cc',.02,.37)
   arc(476,11,'#fc4a44',.012,.38,11)
   arc(476,4,'#ffd497',.018,.375)
   arc(490,6,'#471120',.012,.38)
   for(let j=0;j<4;j++){
    c.rotate(tau/64)
    c.fillStyle='#fff4ebaa';c.fillRect(-2,429,4,j%2?10:16)
   }
   c.restore()
  }
  arc(501,11,'#f03b3e',0,tau,16);arc(505,5,'#fff2b5')
  arc(449,2,'#ff9d8d')
  for(let i=0;i<4;i++){
   c.rotate(tau/4)
   arc(393,5,a+'88',-.70,.70,9)
   arc(393,2,hi+'aa',-.68,.68)
   arc(294,2,b+'88',-.73,.73)
   arc(148,3,a+'75',-.57,.57)
   arc(152,1,hi+'60',-.56,.56)
   for(let j=0;j<3;j++){
    const y=346-j*14
    path([[-21,y+9],[0,y-4],[21,y+9],[21,y+3],[0,y-11],[-21,y+3]],a+['94','5b','2c'][j])
   }
  }
  if(cup){
   // Crown and two opposing laurel branches. The number of gold pips marks the cup.
   const gilt='#ffda81'
   for(let i=0;i<8;i++){
    c.rotate(tau/8)
    arc(377,7,gilt+'bb',.114,.67,7)
    arc(367,1.8,gilt+'66',.124,.66)
    path([[-10,309],[0,294],[10,309],[0,324]],gilt+'a3')
    for(let j=0;j<4;j++)arc(403,4,gilt+'a8',.23+j*.09,.27+j*.09)
   }
   for(const dir of [-1,1]){
    c.save();c.scale(dir,1)
    arc(191,5,gilt+'69',-.79,1.29)
    for(let k=0;k<10;k++){
     c.save();c.rotate(1.25-k*.213);c.translate(192,0)
     path([[0,2],[10,-29],[35,-40],[25,-16]],gilt+'8a')
     path([[-1,1],[-16,-10],[-23,-37],[-7,-26]],gilt+'75')
     c.restore()
    }
    c.restore()
   }
   path([[-98,-53],[-36,-20],[0,-85],[36,-20],[98,-53],[69,33],[-69,33]],gilt+'96')
   path([[-68,44],[68,44],[61,57],[-61,57]],gilt+'ac')
   path([[-16,0],[0,-24],[16,0],[0,22]],low)
   for(let k=0;k<cup;k++){
    c.fillStyle=gilt;c.fillRect((k-(cup-1)/2)*22-6,78,12,26)
   }
  }else{
  arc(117,2,a+'77')
  arc(107,9,b+'28')
  // Three swept blades surrounding the central spindle.
  for(let i=0;i<3;i++){
   c.rotate(tau/3)
   path([[-3,-21],[13,-51],[63,-51],[28,-89],[68,-66],[89,-26],[33,-27],[18,-6]],a+'60')
  }
  arc(16,6,hi+'64')
  }
  map.needsUpdate=true
 }
 // City and terraced spectator banks. Each palette index is a single instanced batch.
 const cube=new T.BoxGeometry(),groups={},dummy=new T.Object3D()
 function block(x,y,z,w,h,d,paint,angle=0,roll=0){
  dummy.position.set(x,y,z);dummy.rotation.set(0,angle,roll,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix()
  ;(groups[paint]??=[]).push(dummy.matrix.clone())
 }
 function ringBlock(a,r,y,w,h,d,col){block(sin(a)*r,y,cos(a)*r,w,h,d,col,a)}
 // Landing gantries remain fixed as the central platform contracts.
 for(let i=0;i<40;i++){
  const a=i*tau/40
  ringBlock(a,8.39,-1.42,1.22,.16,1.87,'#111e35')
  ringBlock(a,8.43,-1.31,.91,.045,1.58,'#20304c')
  ringBlock(a,8.35,-1.27,.09,.03,.73,i%5?1:0)
  ringBlock(a,7.53,-1.28,1.01,.05,.062,1)
  ringBlock(a,7.31,-1.84,.75,.48,.46,'#20304c')
  ringBlock(a,7.12,-1.84,.49,.14,.07,0)
 }
 const count=24,span=tau/count
 for(let i=0;i<count;i++){
  const a=i*span
  ringBlock(a,9.86,-2.35,2.45,3.3,.44,'#101e37')
  ringBlock(a,9.63,-.61,2.44,.13,.085,0)
  ringBlock(a,9.68,-.96,2.41,.18,.06,1)
  ringBlock(a,9.68,-1.2,1.4,.032,.06,2)
  for(let j=0;j<4;j++){
   const r=10.41+j*.77,h=-.7+j*.44
   ringBlock(a,r,h-.59,r*.236,1.22,.83,j%2?'#192b45':'#122137')
   for(let k=-4;k<5;k++){
    const q=a+k*span*.092
    if(rng()<.13)continue
    ringBlock(q,r,h+.17,.225,.34,.24,rng()<.35?'#374560':'#112239')
    ringBlock(q,r,h+.36,.155,.15,.158,rng()<.48?'#a97863':'#43567a')
    if(rng()<.45)ringBlock(q,r-.17,h+.31,.10,.086,.075,[0,0,1,2,6][Math.floor(rng()*5)])
   }
  }
  ringBlock(a,13.48,.72,3.29,1.18,.35,'#0b1831')
  ringBlock(a,13.3,1.34,3.28,.092,.11,i%3===0?6:0)
  if(i%3===1){
   ringBlock(a,13.63,2.55,.34,4,.32,'#273b5a')
   ringBlock(a,13.56,4.48,2.6,.93,.33,'#0b1631')
   for(let j=0;j<2;j++)for(let k=-3;k<=3;k++)ringBlock(a+k*.024,13.34,4.29+j*.37,.255,.23,.1,j?2:0)
  }
 }
 // A stepped skyline with warm office windows, elevator strips and antenna beacons.
 for(let i=0;i<108;i++){
  const a=i*tau/108,r=16.75+rng()*8,ht=rng()*7+((i%3===0)?5:-1.4),w=.7+rng()*2.35,d=.8+rng()*1.8
  ringBlock(a,r,(ht-22)*.5,w,ht+22,d,['#0a152d','#1b2943','#1b2540','#132843'][i%4])
  ringBlock(a,r,ht+.14,w*.68,.3,d*.69,'#253551')
  if(i%4===0){
   ringBlock(a,r,ht+.87,.052,1.52,.052,'#46506b')
   ringBlock(a,r,ht+1.65,.114,.135,.114,'#ff4453')
   ringBlock(a,r-d/2-.02,ht-2.52,.073,5,.054,1)
  }
  for(let j=0;j<12;j++)if(rng()<.67)ringBlock(a+(rng()-.5)*.014,r-d/2-.025,ht-.4-.56*j,w*(.12+rng()*.55),.104,.04,pickWindow(i,j))
 }
 function pickWindow(i,j){return i%6===0&&j<6?0:['#487aa8','#30476c','#ffc989','#425e89','#243954'][Math.floor(rng()*5)]}
 for(let i=0;i<215;i++){
  const a=tau*rng(),r=28+rng()*12
  ringBlock(a,r,rng()*16+3,.037,.037,.04,'#abc9fa')
 }
 // Small spectator camera flashes, LED ribbon and the floodlight bloom share
 // one instanced billboard pass. They fade behind opaque actors and never cover the floor.
 const lights=[]
 function glint(a,r,y,w,h,kind){
  lights.push([sin(a)*r,y,cos(a)*r,w,h,kind,rng(),a])
 }
 for(let i=0;i<24;i++){
  const a=i*tau/24
  for(let j=0;j<4;j++){
   glint(a+(.5-rng())*.198,10.2+j*.77,-.24+j*.44,1.08,1.08,0)
  }
  glint(a,9.42,-.44,3.2,1.14,1)
  if(i%3===1)for(let j=-1;j<=1;j++)glint(a+j*.066,13.03,4.52,3,2.6,2)
  if(i%3===0)glint(a,8.38,-1.17,2.5,2.5,3)
 }
 const uniforms={clock:{value:0},won:{value:0},team:{value:new T.Color()},accent:{value:new T.Color()}}
 const flareShader=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
  vertexShader:`
   uniform float clock,won;
   uniform vec3 team,accent;
   varying vec2 xy;
   varying vec3 tint;
   attribute vec3 fx;
   void main(){
    float f=fx.x,p=fx.y,a=fx.z;
    float wave=sin(clock*(won*6.+2.8)+a*4.);
    float pulse=pow(max(0.,wave),6.);
    float flash=max(0.,1.-abs(fract(clock*(.31+p*.38+won*.23)+p*15.)-.5)*(28.-won*11.));
    vec3 gold=vec3(1.,.71,.26);
    if(f<.5)tint=vec3(.82,.93,1.)*flash*flash*2.;
    else if(f<1.5)tint=mix(team,gold,won)*(.16+.48*pulse+.36*won);
    else if(f<2.5)tint=mix(team*.38+vec3(.6),gold,won)*(.39+.18*wave+.3*won);
    else tint=mix(accent,gold,won)*(.09+.7*won+pulse*.2);
    xy=position.xy*2.;
    vec4 pos=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
    pos.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
    gl_Position=projectionMatrix*pos;
   }`,
  fragmentShader:`
   varying vec2 xy;
   varying vec3 tint;
   void main(){
    float r=max(0.,1.-length(xy));
    float star=max(0.,1.-abs(xy.x)*16.)+max(0.,1.-abs(xy.y)*16.);
    gl_FragColor=vec4(tint*r*r*(1.+star*.46),1.);
   }`
 })
 const plane=new T.PlaneGeometry(1,1),params=[]
 const flashes=new T.InstancedMesh(plane,flareShader,lights.length)
 for(const [i,[x,y,z,w,h,f,p,a]] of lights.entries()){
  dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(w,h,1);dummy.updateMatrix()
  flashes.setMatrixAt(i,dummy.matrix);params.push(f,p,a)
 }
 plane.setAttribute('fx',new T.InstancedBufferAttribute(new Float32Array(params),3))
 flashes.frustumCulled=false;stands.add(flashes)
 // Consolidate the non-changing city, stanchions and seats into one draw.
 const batches=[],baseItems=[]

 for(const [key,items] of Object.entries(groups)){
  if(key.startsWith('#')){const color=new T.Color(key);for(const x of items)baseItems.push([x,color]);continue}
  const m=new T.InstancedMesh(cube,mat(0xffffff),items.length)
  items.forEach((matrix,i)=>m.setMatrixAt(i,matrix))
  batches.push([+key,m.material])
  stands.add(m)
 }
 const city=new T.InstancedMesh(cube,mat(0xffffff),baseItems.length)
 baseItems.forEach(([matrix,color],i)=>{city.setMatrixAt(i,matrix);city.setColorAt(i,color)})
 stands.add(city)
 const haze=new T.Fog('#0a1b34',16,44)
 const sky=new T.Color()
 const gold=new T.Color(0xffc450)
 let last=-1
 return function update(n=1,radius=7.5,t=0,home=false,win=false,cup=0){
  const bi=cup?2+Math.max(1,Math.min(3,cup|0)):Math.min(2,Math.max(0,Math.floor((n-1)/6)))
  if(last!==bi){
   last=bi
   const p=palettes[bi]
   surface(p,cup);sky.set(p[5]);haze.color.copy(sky)
   uniforms.team.value.set(p[0]);uniforms.accent.value.set(p[6])
   side.color.set(p[3]);beam.color.set(p[0]);back.color.set(p[0])
  }
  const pulse=win?.65+.35*sin(8*t):0
  uniforms.clock.value=t;uniforms.won.value=win?1:0
  for(const [k,m] of batches)m.color.set(palettes[bi][k]).lerp(gold,pulse)
  back.color.set(palettes[bi][0]).lerp(gold,pulse)
  back.intensity=2.14+.12*sin(t*2.3)+pulse*1.2
  scene.background=sky;scene.fog=home?haze:null
  stage.scale.set(radius/7.5,1,radius/7.5)
  warning.color.setRGB(1,.045+.07*(1+sin(t*5)),.056)
  beam.color.set(palettes[bi][0]).multiplyScalar(.81+.19*cos(t*4))
 }
}
