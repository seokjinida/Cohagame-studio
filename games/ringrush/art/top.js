// Original Ring Rush machined spinner forms. Each unit draws in three material batches.
function makeTop(T,kind,mod=0){
 const hero=kind==='hero',boss=kind==='boss',speed=kind==='swift'||hero&&mod===1,heavy=kind==='heavy'||hero&&mod===2
 const key=kind+(hero?mod:'')
 const cache=makeTop.cache||(makeTop.cache=new Map())
 if(cache.has(key))return cache.get(key).clone()
 const [shell,enamel,light,trim,alloy]=({
  hero0:[0xeffbff,0x008edf,0x21f9ff,0xffb029,0xb1d0ed],
  hero1:[0xf2ffff,0x00ac95,0x50ffcb,0x29dffa,0xa4d8de],
  hero2:[0xffc239,0xed8900,0x8af9ff,0xfffbdf,0xf1f7ff],
  basic:[0xff352e,0xa11024,0xff7051,0xffb469,0xa2b0c7],
  heavy:[0xff8909,0xab3700,0xffbe29,0xffeb8d,0xb5b8cb],
  swift:[0xa447ff,0x5824ad,0xf68eff,0x6af1ff,0xadb7ea],
  boss:[0xd4083a,0x71052d,0xff2445,0xffc329,0xffc43e]
 })[key]||[0xff352e,0xa11024,0xff7051,0xffb469,0xa2b0c7]
 const group=new T.Group(),pi=Math.PI,tau=2*pi
 const ink=0x0c1327,iron=0x283656,spine=0x506181,white=0xffffff
 const count=heavy?6:speed?5:boss?5:hero?3:4
 const sets=[{vertices:[],colors:[]},{vertices:[],colors:[]},{vertices:[],colors:[]}]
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
 band(.036,0,.096,.07,alloy,0,10);cap(.036,0,iron,0,10)
 band(.096,.07,.122,.18,spine,0,10)
 band(.122,.18,.265,.22,ink);band(.265,.22,.265,.255,light,2)
 band(.265,.255,.325,.269,iron)
 band(.325,.269,.345,.323,alloy)
 band(.345,.323,.49,.372,ink)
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
 // Swept impact teeth. The leading chamfer lies exactly on the unit collision circle.
 for(let i=0;i<count;i++){
  const a=tau*i/count,d=tau/count
  const blade=(coords,h,c,m=0,bottom=null,side=iron)=>{
   const path=coords.map(([r,f])=>pt(r,a+f*d,h))
   for(let j=1;j<path.length-1;j++)tri(path[0],path[j],path[j+1],c,m)
   if(bottom!==null)for(let j=0;j<path.length;j++){
    const u=path[j],v=path[(j+1)%path.length]
    face(u,v,[v[0],bottom,v[2]],[u[0],bottom,u[2]],side,0)
   }
  }
  const tooth=heavy?[[.58,.12],[.855,.037],[1,.12],[1,.62],[.91,.76],[.62,.71]]:
   [[.52,.32],[.815,.09],[1,speed?-.082:.029],[.967,.339],[.821,.552],[.571,.736]]
  blade(tooth,.875,alloy,0,base+.018,spine)
  blade(tooth,.888,alloy,0,.813,alloy)
  if(heavy){
   blade([[.6,.19],[.864,.08],[.955,.15],[.955,.591],[.89,.703],[.593,.66]],.969,shell,1,.887,enamel)
   blade([[.618,.222],[.89,.154],[.89,.43],[.59,.51]],.977,enamel,1)
   blade([[.702,.253],[.892,.218],[.892,.302],[.692,.348]],.984,light,2)
   blade([[.985,.16],[1,.16],[1,.58],[.985,.58]],.904,ink,0,.864)
  }else{
   blade([[.505,.33],[.798,.13],[.975,speed?-.038:.084],[.875,.362],[.655,.577],[.486,.643]],.963,shell,1,.887,enamel)
   blade([[.535,.45],[.792,.268],[.885,.198],[.774,.4],[.522,.652]],.972,enamel,1)
   blade([[.613,.476],[.835,.249],[.764,.395],[.611,.555]],.979,light,2)
   blade([[.638,.642],[.878,.46],[.74,.677],[.588,.746]],.939,trim,1,.888,iron)
   if(boss)blade([[.7,.75],[1,.48],[.877,.771],[.742,.815]],1.013,trim,1,.845,enamel)
  }
  const [x,,z]=pt(.716,a+.267*d,0)
  cap(.043,.988,ink,0,8,x,z);cap(.029,.991,alloy,0,6,x,z)
 }
 // Raised chassis and luminous segmented annulus.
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
 // Faceted hub and raised insignia: wings, crown, or opposing claws.
 const ring=boss?trim:light
 band(.308,1.071,.275,1.118,ring,2,12)
 cap(.276,1.119,hero?0x0b3659:enamel,1,12)
 const mark=(x,z,h=1.126)=>[x,h,z]
 for(const s of [-1,1]){
  if(hero){
   face(mark(0,-.211),mark(.21*s,.1),mark(.086*s,.05),mark(0,.18),white,2)
   tri(mark(0,-.126,1.133),mark(.077*s,.041,1.133),mark(0,.115,1.133),light,2)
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
  const mat=i===2?new T.MeshBasicMaterial(props):new T.MeshStandardMaterial({...props,roughness:i?.39:.36,metalness:i?.11:.35,flatShading:true})
  const mesh=new T.Mesh(g,mat);mesh.name=['alloy','paint','core'][i];group.add(mesh)
 }
 group.name='spinner-'+key
 cache.set(key,group)
 return group.clone()
}
