// FIREWING | Original procedural airframe. Nose −Z, lift +Y. No imported art.
function makeChopper(T){
 const group=new T.Group(), pi=Math.PI,V=T.Vector3, sides=[-1,1]
 const amber=0xffae09,yellow=0xffd22c,red=0xe63421,white=0xfffae5,iron=0x354153,dark=0x131f2f,
  steel=0x91a6ad,blue=0x154667,sky=0x53a8c5,glass=0x102e48
 let pts=[],rgb=[]
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true,roughness:.42,metalness:.19})
 function tri(a,b,c,col){
  const t=new T.Color(col)
  pts.push(...a,...b,...c)
  for(let i=0;i<3;i++)rgb.push(t.r,t.g,t.b)
 }
 function face(a,b,c,d,col){tri(a,b,c,col);tri(c,d,a,col)}
 function bake(parent,name){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,mat)
  mesh.name=name;parent.add(mesh);pts=[];rgb=[]
  return mesh
 }
 function shape(g,x,y,z,c,q){
  if(q)g.applyQuaternion(q)
  g.translate(x,y,z)
  const pos=g.attributes.position
  const v=i=>{const k=g.index?g.index.getX(i):i;return [pos.getX(k),pos.getY(k),pos.getZ(k)]}
  for(let i=0;i<(g.index?g.index.count:pos.count);i+=3)tri(v(i),v(i+1),v(i+2),c)
  g.dispose()
 }
 function box(x,y,z,w,h,d,c){shape(new T.BoxGeometry(w,h,d),x,y,z,c)}
 function rod(a,b,r,c,r2=r,n=8){
  const start=new V(...a),end=new V(...b),delta=end.clone().sub(start),center=start.lerp(end,.5)
  const g=new T.CylinderGeometry(r2,r,delta.length(),n)
  shape(g,center.x,center.y,center.z,c,new T.Quaternion().setFromUnitVectors(new V(0,1,0),delta.normalize()))
 }
 // Cabin loft. Window edges, rescue stripe and chin follow the same contours.
 const rings=[
 [-1.05,.16,-.19,-.065,.01,.10],[-.97,.32,-.30,-.094,.02,.23],
 [-.73,.445,-.37,-.11,.035,.398],[-.50,.479,-.39,-.11,.036,.451],
 [-.405,.48,-.39,-.11,.036,.456],[-.12,.48,-.39,-.11,.036,.456],
 [-.055,.48,-.39,-.11,.036,.456],[.29,.48,-.373,-.11,.036,.443],
 [.49,.412,-.31,-.08,.065,.39],[.74,.224,-.12,.016,.14,.325]
 ].map(([z,w,f,l,b,t])=>[
  [0,t,z],[w*.72,t,z],[w,t-(t-b)*.29,z],[w,b,z],[w,l,z],[w*.87,f+.07,z],[w*.58,f,z],[0,f,z]])
 for(const s of sides){
  const mir=p=>[p[0]*s,p[1],p[2]]
  for(let i=0;i<rings.length-1;i++){
   const A=rings[i],B=rings[i+1]
   for(let j=0;j<7;j++){
    let c=[yellow,yellow,amber,red,amber,red,dark][j]
    if(i<3&&j<3)c=[blue,sky,glass][j]
    if((i===4||i===6)&&j===2)c=i===4?glass:blue
    if(i===7&&j<=4)c=red
    if(i===8&&j===4)c=red
    face(mir(A[j]),mir(A[j+1]),mir(B[j+1]),mir(B[j]),c)
   }
  }
  for(const i of [0,9]){
   let A=rings[i].map(mir)
   for(let j=1;j<7;j++)tri(A[0],A[j],A[j+1],i?amber:dark)
  }
  for(const j of [0,1,3])for(let i=0;i<3;i++)
   rod(mir(rings[i][j]),mir(rings[i+1][j]),j===0?.014:.011,j===3?yellow:dark)
  for(const i of [3,4,5,6,7])rod(mir(rings[i][2]),mir(rings[i][3]),.014,dark)
  for(const i of [4,6])rod(mir(rings[i][2]),mir(rings[i+1][2]),.012,dark)
  // Laminated canopy trim, separate windscreen wiper, cabin rain rail.
  rod(mir([.055,.11,-1.048]),mir([.248,.294,-.871]),.009,dark)
  rod(mir([.08,.202,-.992]),mir([.21,.327,-.799]),.009,0xb0edff)
  rod(mir([.322,.13,-.97]),mir([.445,.275,-.73]),.009,0x86d7ea)
  rod(mir([.47,.317,-.465]),mir([.47,.317,.29]),.018,amber)
  box(.487*s,.042,.11,.029,.015,.348,iron)
  box(.486*s,.056,-.26,.023,.014,.293,iron)
  box(.492*s,-.03,-.088,.021,.426,.013,0x953d1a)
  box(.483*s,-.04,.291,.02,.442,.014,0x862816)
  for(let i=0;i<6;i++)box(.44*s,-.222,-.39+i*.125,.018,.015,.015,steel)
  for(let i=0;i<3;i++)rod(mir([.475,.065,.323+i*.042]),mir([.445,.24,.38+i*.042]),.012,iron)
  // Sliding door, white medical marking and running boards.
  box(.482*s,-.042,.118,.026,.134,.36,red)
  box(.481*s,-.147,.118,.028,.10,.36,red)
  box(.5*s,-.075,.118,.012,.184,.066,white)
  box(.5*s,-.075,.118,.014,.066,.184,white)
  box(.492*s,-.042,-.33,.018,.031,.099,dark)
  box(.489*s,.272,.09,.025,.024,.237,sky)
  box(.489*s,.251,-.268,.025,.021,.15,sky)
  // External tank level markings, cable hoist and vented boarding step.
  for(let i=0;i<5;i++)box(.505*s,-.355,.144-i*.11,.025,.034,.045,amber)
  box(.498*s,.32,.17,.112,.065,.25,iron)
  rod(mir([.552,.323,.12]),mir([.552,.323,.262]),.05,yellow)
  rod(mir([.552,.327,.12]),mir([.552,.185,.12]),.012,dark)
  box(.552*s,.186,.12,.045,.044,.053,red)
  box(.463*s,-.355,-.12,.102,.032,.77,iron)
  for(const z of [-.51,.29])rod([.316*s,-.268,z],[.478*s,-.603,z+.081],.026,iron)
  const x=.479*s
  rod([x,-.60,-.737],[x,-.60,.586],.033,dark)
  rod([x,-.60,-.737],[x,-.514,-.88],.033,iron,.023)
  rod([x,-.60,.586],[x,-.585,.66],.033,iron,.021)
  // Twin intake shrouds with dark louvres and exhausts.
  const a=.231*s
  rod([a,.407,-.16],[a,.427,.41],.136,yellow,.125)
  rod([a,.407,-.17],[a,.407,-.163],.108,dark)
  rod([a,.434,.346],[a,.48,.636],.106,steel,.079)
  rod([a,.48,.63],[a,.481,.653],.071,dark)
  for(let j=0;j<5;j++)box(a,.541,-.108+j*.062,.14,.014,.031,iron)
  rod([s*.213,-.136,-.98],[s*.213,-.135,-1.023],.053,iron)
  rod([s*.213,-.135,-1.023],[s*.213,-.135,-1.03],.039,white)
  box(s*.474,.003,-.14,.054,.038,.048,s===1?0x45ffbd:0xff2913)
 }
 // Suppression tank and forward-facing discharge pipe.
 box(0,-.399,-.115,.57,.17,.82,white)
 for(const z of [-.39,.16])box(0,-.41,z,.595,.181,.067,red)
 rod([0,-.411,-.46],[0,-.435,-.797],.067,dark)
 rod([0,-.435,-.787],[0,-.446,-.91],.087,steel,.06)
 rod([0,-.446,-.91],[0,-.451,-.939],.051,0x0a6388)
 // Nose radome and chin-mounted searchlight.
 rod([0,-.124,-1.04],[0,-.122,-1.108],.115,iron,.078)
 rod([0,-.124,-1.108],[0,-.122,-1.119],.064,white)
 for(const s of sides){
  rod([.301*s,-.21,-.805],[.379*s,-.231,-1.024],.011,steel)
  rod([.225*s,.252,.382],[.286*s,.366,.938],.01,dark)
  for(const z of [-.36,.1])box(s*.297,-.425,z,.034,.112,.134,steel)
 }
 // Tapered tail with diagonal hazard bands.
 rod([0,.118,.40],[0,.337,1.8],.213,amber,.069)
 for(let i=0;i<3;i++){
  let z=1.169+i*.161,y=.118+.1564*(z-.4),r=.22-.103*(z-.4)
  rod([0,y,z],[0,y+.011,z+.07],r,i===1?white:red,r-.007)
 }
 box(0,.294,1.368,.86,.042,.154,red)
 for(const s of sides)box(s*.408,.315,1.368,.04,.076,.154,white)
 const fin=new T.Shape()
 fin.moveTo(1.56,.295);fin.lineTo(1.826,.757);fin.lineTo(1.955,.757);fin.lineTo(1.884,.31);fin.lineTo(1.77,.165);fin.lineTo(1.63,.165)
 shape(new T.ExtrudeGeometry(fin,{depth:.083,bevelEnabled:false}).rotateY(-pi/2),.041,0,0,red)
 box(0,.69,1.866,.093,.058,.15,white)
 rod([-.136,.352,1.764],[.14,.352,1.764],.045,iron)
 rod([0,.434,-.123],[0,.681,-.123],.05,steel)
 rod([0,.429,-.123],[0,.55,-.123],.147,iron,.084)
 rod([0,.652,-.123],[0,.747,-.123],.101,red,.068)
 // Emergency stabilizer, strakes and top medical panel visible from above.
 box(0,.314,.929,.157,.038,.34,red)
 box(0,.341,.936,.125,.019,.048,white)
 box(0,.341,.936,.044,.02,.144,white)
 for(const s of sides){
  box(.287*s,.32,1.373,.036,.012,.154,white)
  box(.307*s,.32,1.373,.011,.012,.154,white)
  rod([.06*s,.509,-.123],[.17*s,.648,-.123],.017,steel)
  rod([.09*s,.479,-.23],[.09*s,.634,-.23],.011,iron)
  rod([.42*s,-.606,-.58],[.5*s,-.606,-.58],.029,red)
  box(.49*s,-.153,-.26,.018,.089,.202,dark)
  for(let i=0;i<3;i++)box(.505*s,-.15,-.314+i*.051,.015,.011,.031,white)
 }
 bake(group,'FW-7 / rescue airframe')
 const main=new T.Group(),tail=new T.Group()
 group.add(main,tail);main.position.set(0,.677,-.123);tail.position.set(.121,.352,1.764)
 for(const s of sides){
  for(const [a,b,c] of [[0,.19,steel],[.19,1.102,dark],[1.102,1.176,white],[1.176,1.30,red]]){
   const mid=s*(a+b)*.5
   box(mid,0,0,b-a,.018,.081,c)
   box(0,.003,mid,.081,.018,b-a,c)
  }
 }
 bake(main,'Lift rotor')
 for(let i=0;i<4;i++){
  const m=new T.Mesh(new T.RingGeometry(.255,1.30,26,1,i*pi/2,.85),new T.MeshBasicMaterial({transparent:true,opacity:.12,color:0xceeaff,side:T.DoubleSide,depthWrite:false}))
  m.rotation.x=-pi/2;main.add(m)
 }
 box(0,0,0,.02,.555,.05,dark)
 for(const s of sides)box(0,.25*s,0,.023,.054,.053,yellow)
 bake(tail,'Anti-torque rotor')
 const bladeArc=new T.Mesh(new T.RingGeometry(1.272,1.298,80),new T.MeshBasicMaterial({color:0xffe6b0,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide}))
 bladeArc.rotation.x=-pi/2;main.add(bladeArc)
 const beacon=new T.Mesh(new T.SphereGeometry(.037,8,5),new T.MeshBasicMaterial({color:0xff3323}))
 beacon.position.set(0,.546,.34);group.add(beacon)
 function spin(time,dt,power=1){
  const rot=dt*(9+power*24)
  main.rotation.y=(main.rotation.y+rot)%(2*pi)
  tail.rotation.x=(tail.rotation.x+rot*2.41)%(2*pi)
  beacon.material.color.setHex(time%1.2<.15?0xffefad:0xe61d0c)
 }
 return {group,spin}
}
