// Local +Z is the tail. Each prototype has three draw calls and shared buffers.
function makeVehicle(THREE,kind,color=0x168bb3,finish=0){
  const T=THREE,hero=kind==='player',truck=kind==='truck';
  const cache=makeVehicle.cache||(makeVehicle.cache=new Map());
  const variant=hero&&[1,2,3].includes(color)?color:0;
  const rally=variant===1,ev=variant===2,tank=variant===3;
  const boss=truck&&color===0x9922ff,gold=kind==='car'&&color===0xffcc00;
  const key=kind+':'+(hero?variant+'-'+finish:truck?Number(boss):color);
  if(cache.has(key))return cache.get(key).clone();
  const car=new T.Group(), P=[[],[]],C=[[],[]];
  car.name=kind;
  const ink=0x0b1120,rubber=0x111420,edge=0x354254,metal=0xa1afbf,glass=0x183249,shine=0x4d7d96,
        orange=hero?[0xff6324,0xffea27,0x44faff,0xff3f25][variant]:boss?0xd390ff:0xff6324,paint=hero?[null,0xff244d,0x9043ff,0xffb512][finish]||[0xfff8e5,0x1655e8,0x03b9bb,0x494959][variant]:truck?(boss?0x9922ff:0xe85c16):color,red=0xff1d2e;
  const tint=(col,s)=>new T.Color(col).multiplyScalar(s);
  function tri(a,b,d,col,lit=0){
    const q=new T.Color(col);
    P[lit].push(...a,...b,...d);
    for(let k=0;k<3;k++)C[lit].push(q.r,q.g,q.b);
  }
  function quad(a,b,d,e,col,lit=0){tri(a,b,d,col,lit);tri(a,d,e,col,lit)}
  function loft(rings,col,lit=0){
    const n=rings[0].length;
    for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[i-1],b=rings[i];
      quad(a[j],a[k],b[k],b[j],typeof col==='function'?col(i,j):col,lit);
    }
    for(const ring of [rings[0],rings.at(-1)])for(let j=1;j<n-1;j++)tri(ring[0],ring[j],ring[j+1],typeof col==='function'?col(0,0):col,lit);
  }
  function box(x,y,z,w,h,d,col,lit=0){
    const a=w/2,b=h/2;
    loft([z-d/2,z+d/2].map(u=>[[x-a,y-b,u],[x+a,y-b,u],[x+a,y+b,u],[x-a,y+b,u]]),col,lit);
  }
  function tube(x,y,z,r,width,col,axis=0,n=12,lit=0){
    loft([-width/2,width/2].map(t=>Array.from({length:n},(_,i)=>{
      const a=i*Math.PI*2/n,c=r*Math.cos(a),s=r*Math.sin(a);
      return axis===0?[x+t,y+s,z+c]:[x+c,y+s,z+t];
    })),col,lit);
  }
  function shell(rows,col){
    loft(rows.map(([z,w,low,high,top])=>[[-w*.9,low,z],[w*.9,low,z],[w,low+.105,z],[w,high-.09,z],[top,high,z],[-top,high,z],[-w,high-.09,z],[-w,low+.105,z]]),col);
  }
  function wheels(x,zs,r,w){
    for(let s of [-1,1])for(let z of zs){
      tube(s*(x-w/2),r,z,r,w,rubber,0,hero?16:12);
      tube(s*x,r,z,r*.71,.024,hero?orange:metal);
      tube(s*(x+.012),r,z,r*.58,.018,edge);
      if(hero)for(let j=0;j<5;j++){
        const spokes=(a,k)=>[s*(x+.022),r+r*k*Math.cos(a),z+r*k*Math.sin(a)],a=j*1.256637;
        quad(spokes(a,.11),spokes(a+.45,.11),spokes(a+.53,.62),spokes(a+.28,.62),metal);
      }
      tube(s*(x+.024),r,z,r*.21,.022,ink,0,8);
    }
  }
  if(truck){
    box(0,.64,0,2.05,.42,6.8,ink);
    wheels(1.21,[-2.4,1.65,2.62],.46,.46);
    shell([[-3.5,1.05,.45,2.37,.95],[-3.27,1.19,.43,2.65,1.05],[-1.66,1.19,.46,2.68,1.08]],paint);
    box(0,1.94,-2.68,2.395,.78,1.26,glass);
    box(0,1.94,-3.421,2.09,.74,.165,glass);
    box(0,2.76,-2.32,2.32,.21,1.26,orange);
    box(0,2.035,.93,2.44,2.27,5.08,0x302f36);
    for(const s of [-1,1]){
      box(s*1.223,2.04,.94,.036,2.16,5.05,boss?0x541784:0xd8591c);
      for(let j=0;j<17;j++)box(1.238*s,2.04,-1.46+j*.298,.025,2.05,.074,boss?0x250e46:0x983313);
      for(let y of [.955,3.13])box(s*1.224,y,.95,.051,.089,5.08,boss?0xda8aff:0xffb34e);
      box(.60*s,2.03,3.477,1.16,2.13,.058,boss?0x411968:0xdb5119);
      box(.61*s,2.03,3.521,1.024,1.96,.038,boss?0x9922ff:0xf37a27);
      for(let j=0;j<5;j++)box(s*.61,1.23+j*.4,3.547,1.05,.036,.024,boss?0x5a16a8:0xb53d11);
      for(let x of [.12,1.09])box(s*x,2.03,3.56,.043,2.07,.06,metal);
      for(let y of [1.1,2.98])box(s*.22,y,3.59,.29,.062,.044,ink);
      for(let y of [1.32,1.9,2.48]){
        const a=.21*s,b=1.01*s;
        quad([a,y+.31,3.58],[b,y,3.58],[b,y+.25,3.58],[a,y+.56,3.58],ink);
      }
      box(s*.89,.645,3.4,.61,.29,.2,ink);
      box(s*.89,.66,3.51,.44,.13,.03,red,1);
      box(s*1.06,3.155,3.49,.24,.075,.04,0xffdf74,1);
    }
    box(0,.39,3.36,2.43,.13,.22,metal);
    for(let j=-3;j<=3;j++)box(j*.34,.39,3.48,.182,.11,.03,0xe3401e);
    if(boss){
      // Reinforced transport with overlapping roof plates and corner beacons.
      for(let j=0;j<6;j++)box(0,3.21,-1.19+j*.84,2.17,.1,.71,j%2?edge:ink);
      for(const a of [-1,1]){
        box(1.12*a,3.28,.92,.19,.22,5.03,ink);
        box(1.12*a,3.406,.92,.085,.037,4.95,0xef70ff,1);
        box(.88*a,3.41,3.22,.51,.21,.37,0xff159b,1);
        box(a,1.99,3.61,.23,2.18,.11,ink);
        box(a,1.99,3.67,.1,1.85,.025,0xff5cff,1);
      }
      box(0,.92,3.59,2.38,.21,.21,ink);
    }
  }else{
    const w=hero?1.011:.903,f=hero?2.19:1.97,base=hero?(tank?1.04:rally?.98:ev?.82:.892):.96;
    const dark=tint(paint,.55);
    box(0,.305,0,w*1.91,.26,f*1.97,ink);
    shell([[-f,w*.86,.211,.54,w*.68],[-f+.26,w*.985,.178,.688,w*.82],[-1.25,w,.2,base-.06,w*.84],[-.4,w*.96,.21,base,w*.86],[.65,w*.95,.21,base+.021,w*.86],[1.39,w,.18,base+.055,w*.85],[f-.18,w,.23,base,w*.83],[f,w*.94,.25,base-.026,w*.84]],
       (i,j)=>j===0&&i>0?ink:j===1||j===7?dark:paint);
    const h=hero?(rally?1.51:tank?1.46:ev?1.16:1.265):1.445;
    const glassRoof=[[-1.23,.86*w,base-.08,base+.12,.79*w],[-.457,.799*w,base-.04,h-.014,.642*w],[.493,.804*w,base-.023,h,.644*w],[hero?(rally?1.18:tank?1.12:1.50):1.272,.84*w,base-.05,base+.12,.76*w]];
    shell(glassRoof,(i,j)=>j===4&&i===2?ink:j===4?glass:j===5||j===3?shine:glass);
    box(0,h-.017,.02,1.26*w,.055,1,hero?ink:paint);
    for(const s of [-1,1]){
      box(s*w*.81,base+.036,.007,.024,.06,1.06,ink);
      box(s*w*.802,(base+h)/2,.028,.024,h-base-.062,.072,ink);
      if(hero)box(s*w*.714,base+.043,1.29,.12,.105,.52,paint);
      box(s*w*.904,base+.086,-.68,.18,.092,.184,hero?orange:paint);
      box(s*w*.967,.226,.01,.093,.115,1.89,ink);
      box(s*w*.989,.242,.012,.053,.036,1.75,hero?orange:metal);
      if(hero){
        quad([s*w*.986,.32,.12],[s*w*1.008,.32,.93],[s*w*1.008,.78,.995],[s*w*.986,.52,.34],ink);
        for(let i=0;i<3;i++)box(s*w*1.009,.41+i*.087,.78,.019,.027,.27,edge)
      }else box(s*.889,.728,.416,.027,.032,.148,metal);
      box(s*w*.578,.499,-f+.025,.413,.071,.095,0xf7faff,1);
      box(s*w*.67,.377,f-.034,.32,.043,.092,red,1);
    }
    wheels(w+.048,hero?[-1.365,1.38]:[-1.216,1.213],hero?(tank?.44:rally?.414:.394):.35,.325);
    box(0,.56,f-.005,w*1.825,.44,.063,ink);
    box(0,.753,f+.019,w*1.76,.042,.016,red,1);
    box(0,.577,f+.034,.35,.117,.024,0xb7c3cc);
    box(0,.34,f+.019,.76,.18,.079,edge);
    for(const s of [-1,1]){
      box(s*w*.627,.684,f+.043,.504,.105,.035,0xbb0016,1);
      for(let j=0;j<3;j++)box(s*w*(.445+j*.18),.695,f+.069,.116,.067,.027,0xff4334,1);
      tube(s*w*.622,.453,f+.067,.101,.117,metal,2);
      tube(s*w*.622,.453,f+.129,.079,.02,ink,2);
      if(hero)tube(s*w*.622,.453,f+.14,.047,.02,orange,2,10,1);
    }
    if(hero){
      box(0,.174,2.04,1.87,.08,.26,ink);
      for(let j=-3;j<=3;j++)box(j*.12,.294,2.138,.032,.202,.227,ink);
      if(rally){
        // Roof scoop, auxiliary lamps, high dual-plane gravel wing.
        box(0,h+.069,.05,.66,.126,.53,paint);
        box(0,h+.073,.325,.5,.065,.015,orange);
        box(0,h+.03,-.44,1.24,.11,.12,ink);
        for(let i=-2;i<=2;i++)box(i*.235,h+.061,-.51,.18,.088,.04,0xfff6da,1);
        box(0,1.02,1.72,1.69,.09,.85,paint);
        box(0,1.078,1.72,.56,.022,.81,orange);
        box(0,1.468,1.92,2.01,.1,.32,orange);
        box(0,1.365,1.96,1.94,.065,.24,ink);
        for(const a of [-1,1]){
          box(a*.86,1.278,1.91,.085,.6,.43,ink);
          box(a*.57,1.24,1.88,.07,.42,.14,edge);
          box(a*.92,.19,1.849,.238,.27,.065,orange);
          box(a*.54,h+.02,0,.122,.03,.94,orange);
          for(const z of [-1.36,1.38])box(a*.963,.84,z,.18,.15,.92,paint);
        }
      }else if(ev){
        // Low, wingless coupe with a continuous luminous light bar.
        box(0,.899,1.76,1.57,.051,.76,ink);
        box(0,.927,2.09,1.9,.064,.146,paint);
        box(0,.925,2.169,1.86,.044,.024,orange,1);
        box(0,.346,2.195,.78,.052,.05,orange,1);
        for(const a of [-1,1]){
          box(a*.617,h+.014,0,.036,.029,.966,orange,1);
          for(let j=0;j<4;j++)box(a*(.3+j*.055),.934,1.52+j*.126,.39,.028,.056,orange,1);
          box(a*.986,.205,0,.064,.044,1.82,orange,1);
        }
      }else if(tank){
        // Heavy fastback, louvered rear deck and armored fenders.
        box(0,1.03,1.65,1.93,.144,.95,edge);
        box(0,1.156,2.004,1.99,.15,.23,ink);
        for(let j=0;j<5;j++)box(0,1.436-j*.073,.6+j*.158,1.44,.076,.111,ink);
        for(const a of [-1,1]){
          box(a*.236,h+.028,.014,.23,.042,.981,orange);
          box(a*.236,1.11,1.603,.23,.03,.72,orange);
          box(a*.236,1.238,2.004,.23,.02,.23,orange);
          for(const z of [-1.37,1.38])box(a*.949,.874,z,.23,.211,1.075,ink);
          box(a*.938,.547,2.164,.18,.56,.17,edge);
          box(a*.905,.3,.01,.21,.26,1.73,metal);
          box(a*.76,1.165,1.572,.29,.119,.53,ink);
          for(let j=0;j<3;j++)box(a*.76,1.225,1.38+j*.17,.2,.03,.066,metal);
        }
      }else{
      box(0,.89,1.831,1.42,.068,.61,ink);
      for(let j=0;j<5;j++)box(0,.94,1.575+j*.108,1.12-j*.041,.044,.065,edge);
      for(const s of [-1,1]){
        box(.14*s,h+.015,.012,.096,.016,.961,orange);
        box(.813*s,.944,1.543,.116,.036,.532,paint);
        box(.533*s,1.063,1.91,.068,.41,.189,ink);
        box(.975*s,1.269,1.935,.058,.21,.462,ink);
        box(.975*s,1.35,1.932,.063,.044,.452,orange);
        box(.872*s,.261,2.117,.16,.046,.215,orange);
      }
      box(0,1.246,1.936,1.94,.074,.346,ink);
      box(0,1.26,2.118,1.935,.046,.027,orange);
      box(0,1.25,2.14,.41,.04,.019,red,1);
    }
  }
  }
  // Emissive road markers are batched with the lamps in local tail space.
  if(gold||boss){
    const y=boss?4.54:2.57,z=boss?3.45:1.78;
    function patch(points,s,c,d){
      const pts=points.map(([x,v])=>[x*s,y+v*s,z+d]);
      if(pts.length===3)tri(...pts,c,1);else quad(...pts,c,1);
    }
    for(const [s,c,d] of [[1.18,ink,0],[1,boss?0xff7bff:0xffd71f,.018]]){
      for(const a of [-1,1]){
        if(boss){
          patch([[0,-.41],[a*.82,-.41],[a*1.01,.55],[0,-.101]],s,c,d);
          patch([[0,-.41],[a*.55,-.28],[0,.77]],s,c,d);
        }else patch([[0,-.58],[a*.819,.04],[a*.819,.53],[0,-.05]],s,c,d);
      }
    }
    if(boss)box(0,y-.64,z,1.59,.142,.061,0xffec78,1);
    else{
      box(0,1.47,0,.42,.04,.988,0xfffbad,1);
      box(0,.892,1.968,1.48,.087,.048,0xffdf11,1);
    }
  }
  // Normalize only the body to the exact collision footprint.
  for(let i=0;i<2;i++){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(P[i],3));g.setAttribute('color',new T.Float32BufferAttribute(C[i],3));
    g.computeVertexNormals();
    let mat=i?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:26,specular:0x27232a});
    let m=new T.Mesh(g,mat);m.name=i?'lamps':'body';car.add(m)
  }
  const bounds=new T.Box3().setFromObject(car),scaleX=(truck?2.5:hero?2.05:1.85)/(bounds.max.x-bounds.min.x),scaleZ=(truck?7:hero?4.4:4)/(bounds.max.z-bounds.min.z);
  for(const m of car.children){
    m.geometry.translate(0,0,-(bounds.max.z+bounds.min.z)*.5);m.geometry.scale(scaleX,1,scaleZ);
  }
  const base=new T.CircleGeometry(1,24);
  const shadow=new T.Mesh(base,new T.MeshBasicMaterial({color:0x040612,transparent:true,opacity:.47,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(truck?1.76:1.32,truck?4.25:hero?2.65:2.41,1);shadow.position.y=.016;shadow.name='contact';car.add(shadow);
  cache.set(key,car);return car.clone();
}
