// Original Spin Eater machined spinner forms. Each unit draws in three material batches.
function makeTop(T,kind,mod=0,level=1){
 const tier=Math.max(1,Math.min(5,level)),blade=tier===5?1:tier===4?2:0,disc=tier>=4?2:tier===3?1:0,tip=tier>=3?1:0
 const hero=kind==='hero',boss=kind==='boss'||kind==='nemesis',speed=kind==='swift'||hero&&mod===1,heavy=kind==='heavy'||hero&&mod===2
 const key=kind+(hero?mod:'')
 const id=[key,tier].join('-')
 const cache=makeTop.cache||(makeTop.cache=new Map())
 if(cache.has(id))return cache.get(id).clone()
 const [shell,enamel,light,trim,alloy]=({
  hero0:[0xeffbff,0x008edf,0x21f9ff,0xffb029,0xb1d0ed],
  hero1:[0xf2ffff,0x00ac95,0x50ffcb,0x29dffa,0xa4d8de],
  hero2:[0xffc239,0xed8900,0x8af9ff,0xfffbdf,0xf1f7ff],
  basic:[0xff352e,0xa11024,0xff7051,0xffb469,0xa2b0c7],
  heavy:[0xff8909,0xab3700,0xffbe29,0xffeb8d,0xb5b8cb],
  swift:[0xa447ff,0x5824ad,0xf68eff,0x6af1ff,0xadb7ea],
  nemesis:[0xff3583,0x73103e,0xffc4ec,0xafffff,0xe8f6ff],
  boss:[0xd4083a,0x71052d,0xff2445,0xffc329,0xffc43e]
 })[key]||[0xff352e,0xa11024,0xff7051,0xffb469,0xa2b0c7]
 const group=new T.Group(),pi=Math.PI,tau=2*pi
 const ink=0x0c1327,iron=0x283656,spine=0x506181,white=0xffffff
 const block=!boss&&(blade===2||!blade&&heavy),sweep=blade===1||!blade&&speed||boss
 const count=boss?9:[0,3,4,5,6,8][tier]
 const sets=[{vertices:[],colors:[]},{vertices:[],colors:[]},{vertices:[],colors:[]}]
 const parts=group.userData.parts=[]
 const split=(x,y,z)=>{
  const start=sets.map(s=>s.vertices.length/3)
  parts.push({start,x,y:y*1.1,z})
 }
 split(0,.22,0)
 const cols=new Map()
 function pt(r,a,y){return [r*Math.cos(a),y,r*Math.sin(a)]}
 function tri(a,b,c,col,m=0){
  if(!cols.has(col))cols.set(col,new T.Color(col))
  const v=cols.get(col),data=sets[m]
  data.vertices.push(...a,...b,...c)
  data.colors.push(v.r,v.g,v.b,v.r,v.g,v.b,v.r,v.g,v.b)
 }
 function face(a,b,c,d,col,m=0){tri(a,b,c,col,m);tri(a,c,d,col,m)}
 function band(r0,h0,r1,h1,col,m=0,n=24,start=0,arc=tau){
  for(let i=0;i<n;i++){
   const a=start+arc*i/n,b=start+arc*(i+1)/n
   face(pt(r0,a,h0),pt(r0,b,h0),pt(r1,b,h1),pt(r1,a,h1),col,m)
  }
 }
 function cap(r,y,col,m=0,n=24,x=0,z=0){
  for(let i=0;i<n;i++){
   const a=i*tau/n,b=(i+1)*tau/n
   tri([x,y,z],[x+r*Math.cos(b),y,z+r*Math.sin(b)],[x+r*Math.cos(a),y,z+r*Math.sin(a)],col,m)
  }
 }
 // Axis, stabilizer and stepped hard rubber grip.
 const base=heavy?.55:speed?.66:.60
 if(tip===1){
  band(.021,0,.11,.15,trim,0,8);band(.11,.15,.122,.18,light,2)
 }else if(tip===2){
  cap(.139,0,ink);band(.139,0,.18,.059,ink)
  band(.18,.059,.18,.118,light,2);band(.18,.118,.122,.18,alloy)
 }else{
 band(.036,0,.096,.07,alloy,0,10);cap(.036,0,iron,0,10)
 band(.096,.07,.122,.18,spine,0,10)
 }
 band(.122,.18,.265,.22,ink);band(.265,.22,.265,.255,light,2)
 band(.265,.255,.325,.269,iron)
 band(.325,.269,.345,.323,alloy)
 band(.345,.323,.49,.372,ink)
 cap(.49,.372,iron)
 split(0,.66,0)
 cap(.49,.372,ink)
 band(.49,.372,.55,.405,enamel,1)
 band(.55,.405,.589,.461,shell,1)
 band(.589,.461,.58,.49,spine)
 band(.58,.49,.74,base-.03,ink)
 band(.74,base-.03,.78,base,alloy)
 band(.78,base,.78,base+.09,iron)
 band(.78,base+.09,.79,base+.12,light,2)
 band(.79,base+.12,.815,base+.17,ink)
 band(.815,base+.17,.79,.856,spine)
 band(.79,.856,.625,.896,enamel,1)
 band(.625,.896,.473,.91,ink);cap(.473,.91,ink)
 for(let i=0;i<12;i++){
  const a=i*tau/12
  band(.59,.464,.733,base-.014,i%2?spine:iron,0,2,a,.316)
  band(.786,base+.006,.786,base+.074,i%2?enamel:shell,1,2,a,.343)
  band(.745,.87,.65,.904,alloy,0,2,a,.208)
 }
 if(disc){
  const r=disc===1?.86:.91
  band(.56,.426,r,base-.056,disc===1?iron:alloy)
  band(r,base-.056,r,base+.023,disc===1?light:trim,disc===1?2:1)
  band(r,base+.023,.78,base+.04,spine)
  for(let j=0;j<16;j++)band(r+.005,base-.048,r+.005,base+.016,ink,0,2,j*tau/16,.13)
 }
 // Swept impact teeth. The leading chamfer lies exactly on the unit collision circle.
 for(let i=0;i<count;i++){
  const a=tau*i/count,d=tau/count
  split(...pt(.755,a+.34*d,.808))
  const blade=(coords,h,c,m=0,bottom=null,side=iron)=>{
   const path=coords.map(([r,f])=>pt(r,a+f*d,h))
   for(let j=1;j<path.length-1;j++)tri(path[0],path[j],path[j+1],c,m)
   if(bottom!==null)for(let j=1;j<path.length-1;j++){
    const low=k=>[path[k][0],bottom,path[k][2]]
    tri(low(0),low(j+1),low(j),iron)
   }
   if(bottom!==null)for(let j=0;j<path.length;j++){
    const u=path[j],v=path[(j+1)%path.length]
    face(u,v,[v[0],bottom,v[2]],[u[0],bottom,u[2]],side,0)
   }
  }
  if(tier===1&&!boss){
   blade([[.57,.10],[.86,.12],[1,.28],[.915,.54],[.56,.61]],.928,shell,1,base+.04,alloy)
   blade([[.62,.19],[.84,.22],[.92,.30],[.845,.445],[.65,.49]],.943,enamel,1)
   blade([[.62,.26],[.777,.28],[.815,.35],[.63,.39]],.954,light,2)
   continue
  }
  const tooth=block?[[.58,.12],[.855,.037],[1,.12],[1,.62],[.91,.76],[.62,.71]]:
   [[.52,.32],[.815,.09],[1,sweep?-.082:.029],[.967,.339],[.821,.552],[.571,.736]]
  blade(tooth,.875,alloy,0,base+.018,spine)
  blade(tooth,.888,alloy,0,.813,alloy)
  if(block){
   blade([[.6,.19],[.864,.08],[.955,.15],[.955,.591],[.89,.703],[.593,.66]],.969,shell,1,.887,enamel)
   blade([[.618,.222],[.89,.154],[.89,.43],[.59,.51]],.977,enamel,1)
   blade([[.702,.253],[.892,.218],[.892,.302],[.692,.348]],.984,light,2)
   blade([[.985,.16],[1,.16],[1,.58],[.985,.58]],.904,ink,0,.864)
  }else{
   blade([[.505,.33],[.798,.13],[.975,sweep?-.038:.084],[.875,.362],[.655,.577],[.486,.643]],.963,shell,1,.887,enamel)
   blade([[.535,.45],[.792,.268],[.885,.198],[.774,.4],[.522,.652]],.972,enamel,1)
   blade([[.613,.476],[.835,.249],[.764,.395],[.611,.555]],.979,light,2)
   blade([[.638,.642],[.878,.46],[.74,.677],[.588,.746]],.939,trim,1,.888,iron)
   if(boss)blade([[.7,.75],[1,.48],[.877,.771],[.742,.815]],1.013,trim,1,.845,enamel)
  }
  if(tier>=4||boss){
   blade([[.605,.155],[.81,.039],[1,.024],[.811,.203],[.606,.29]],.996,trim,1,.873,iron)
   blade([[.7,.154],[.924,.054],[.81,.128],[.702,.206]],1.001,light,2)
  }
  const [x,,z]=pt(.716,a+.267*d,0)
  cap(.043,.988,ink,0,8,x,z);cap(.029,.991,alloy,0,6,x,z)
 }
 // Raised chassis and luminous segmented annulus.
 split(0,1.02,0)
 cap(.463,.90,iron)
 band(.463,.90,.576,.968,iron)
 band(.576,.968,.537,1.018,alloy)
 band(.537,1.018,.485,1.024,ink)
 band(.485,1.024,.433,1.024,enamel,1)
 band(.433,1.024,.405,1.076,shell,1)
 band(.405,1.076,.356,1.088,trim,1)
 band(.356,1.088,.32,1.067,iron)
 cap(.322,1.067,ink)
 for(let i=0;i<8;i++){
  const a=tau*i/8
  band(.478,1.029,.439,1.029,light,2,3,a,.63)
  band(.579,.972,.538,1.021,trim,1,1,a-.06,.12)
 }
 if(disc)for(let j=0;j<(disc===1?3:6);j++){
  const a=j*tau/(disc===1?3:6)
  band(.556,1.002,.526,1.035,disc===1?light:trim,2,4,a,disc===1?1.6:.54)
  band(.526,1.035,.482,1.035,disc===1?trim:alloy,0,4,a,disc===1?1.6:.54)
 }
 if(tip)for(let j=0;j<(tip===1?3:6);j++){
  const a=j*tau/(tip===1?3:6)
  band(.399,1.086,.354,1.096,tip===1?light:ink,tip===1?2:0,4,a,.47)
 }
 // Recessed intake with helical vanes surrounding a plasma spindle.
 const ring=boss?trim:light
 cap(.348,1.073,ink)
 const vanes=tier+4
 for(let i=0;i<vanes;i++){
  const a=i*tau/vanes,f=tau/vanes
  face(pt(.175,a,1.088),pt(.323,a+.55*f,1.096),pt(.329,a+1.28*f,1.096),pt(.18,a+.47*f,1.088),i%2?alloy:trim,0)
  tri(pt(.175,a,1.09),pt(.322,a+.57*f,1.098),pt(.289,a+.88*f,1.098),ring,2)
 }
 band(.206,1.084,.178,1.123,ring,2,12)
 cap(.18,1.123,hero?0x092340:enamel,1,12)
 const mark=(x,z,h=1.126)=>[x*.72,h,z*.72]
 for(const s of [-1,1]){
  if(hero){
   tri(mark(0,-.203),mark(s*.205,.006),mark(0,.189),white,2)
   tri(mark(0,-.119,1.133),mark(s*.1,.006,1.133),mark(0,.102,1.133),enamel,1)
  }else if(boss){
   face(mark(0,-.214),mark(.11*s,.042),mark(.111*s,.117),mark(0,.117),trim,2)
   tri(mark(.048*s,.117),mark(.211*s,-.116),mark(.148*s,.117),trim,2)
  }else{
   tri(mark(s*.196,-.11),mark(-s*.087,s*.035),mark(s*.123,.14),light,2)
   tri(mark(0,.202,1.133),mark(s*.104,.089,1.133),mark(0,.042,1.133),white,2)
  }
 }
 for(let i=0;i<sets.length;i++){
  const data=sets[i],g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data.vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3))
  g.scale(1,1.1,1);g.computeVertexNormals()
  const props={vertexColors:true,side:T.DoubleSide}
  const mat=i===2?new T.MeshBasicMaterial(props):new T.MeshStandardMaterial({...props,roughness:i?.29:.225,metalness:i?.16:.49,flatShading:true})
  // Stylized arena strip lights in view space, no extra environment texture.
  if(i===0)mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 refl=reflect(-normalize(vViewPosition),normal);
    float strip=pow(abs(dot(refl,normalize(vec3(.36,.84,.42)))),12.);
    float edge=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
    outgoingLight+=diffuseColor.rgb*(vec3(.18,.31,.54)*(.6+refl.y*.38)+strip*1.35)+vec3(.18,.46,.77)*edge;
    #include <opaque_fragment>`)
  }
  const mesh=new T.Mesh(g,mat);mesh.name=['alloy','paint','core'][i];group.add(mesh)
 }
 group.name='spinner-'+key
 cache.set(id,group)
 return group.clone()
}

// Fragment meshes share the intact vertex buffers. Only allocate on the first hit.
function explodeTop(T,group,progress){
 const p=Math.min(1,Math.max(0,progress)),parts=group.userData.parts
 for(let i=0;i<3;i++)group.children[i].visible=p===0
 let debris=group.children.find(o=>o.name==='breakup')
 if(!p||p===1){if(debris)debris.visible=false;return}
 if(!debris){
  debris=new T.Group();debris.name='breakup';group.add(debris)
  const ranges=explodeTop.ranges||(explodeTop.ranges=new WeakMap())
  parts.forEach(({start,x,y,z},i)=>{
   const pivot=new T.Group();debris.add(pivot)
   start.forEach((first,j)=>{
    const src=group.children[j],base=src.geometry
    const n=(parts[i+1]?.start[j]??base.attributes.position.count)-first
    if(!n)return
    if(!ranges.has(base))ranges.set(base,[])
    const pieces=ranges.get(base)
    if(!pieces[i]){
     const g=new T.BufferGeometry()
     for(const name in base.attributes)g.setAttribute(name,base.attributes[name])
     g.setDrawRange(first,n);pieces[i]=g
    }
    const mesh=new T.Mesh(pieces[i],src.material)
    mesh.position.set(-x,-y,-z);pivot.add(mesh)
   })
  })
  if(!explodeTop.spark)explodeTop.spark=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffdf83,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  for(let i=0;i<18;i++)debris.add(explodeTop.spark.clone())
 }
 debris.visible=true
 for(let i=0;i<debris.children.length;i++){
  const obj=debris.children[i],part=parts[i],a=i*2.4
  if(part){
   const {x,y,z}=part,hub=i===parts.length-1
   const travel=p*(i===1?1.9:hub?3.2:4.3+Math.cos(a))
   const dir=(x||z)?Math.atan2(z,x)+.37:a
   const h=y+p*((hub?12:i===1?5:8+Math.sin(a)*3)-13*p)
   obj.position.set(x+travel*Math.cos(dir),Math.max(.15, h),z+travel*Math.sin(dir))
   obj.rotation.set(p*(5+Math.sin(a)*3),p*(i%2?12:-9),p*(4*Math.cos(a)))
   obj.scale.setScalar(Math.min(1,(1-p)*4))
  }else{
   const t=p*(1.5+.42*Math.sin(i)),r=t*(4+Math.cos(i)*1.6)
   obj.visible=t<1
   if(!obj.visible)continue
   obj.position.set(Math.cos(a)*r,.85+t*(4+2*Math.sin(a*3)-6*t),Math.sin(a)*r)
   obj.rotation.set(0,-a,.75-t*1.75,'YXZ')
   obj.scale.set(.29*(1-t),.042*(1-t),.042*(1-t))
  }
 }
}
