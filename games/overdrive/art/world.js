// Coastal expressway. Positive distance scrolls all world geometry toward the camera.
function makeRoute(THREE,scene,stage=1){
  const T=THREE, root=new T.Group(),night=stage>=9,day=stage>=5&&!night,choose=(a,b,c)=>night?c:day?b:a;
  scene.add(root);root.name='coastal-route';
  let seed=9173+stage*73;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const fog=choose('#ffb383','#bbddea','#4e4c86'), gold=choose('#ffb965','#ffdf87','#2fdbff');
  scene.fog=new T.Fog(fog,19,143);
  root.add(new T.HemisphereLight(choose(0xfff3e9,0xfff9f6,0xb5cdff),0x66739b,night?1.27:1.64));
  const sun=new T.DirectionalLight(choose(0xffdbc0,0xfffbe9,0x95baff),night?1.29:2.04);
  sun.position.set(-18,30,-22);root.add(sun);
  const back=new T.DirectionalLight(choose(0xffd1ac,0xcbeaff,0xff70aa),night?1.35:.75);
  back.position.set(12,8,26);root.add(back);
  function tex(w,h,draw){
    const s=document.createElement('canvas');s.width=w;s.height=h;draw(s.getContext('2d'),w,h);
    const t=new T.CanvasTexture(s);t.colorSpace=T.SRGBColorSpace;return t;
  }
  function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  const bg=tex(2048,1024,(c,W,H)=>{
    const v=690, sx=1024+(stage%2?-1:1)*62,sy=v-choose(100,163,132);
    const g=c.createLinearGradient(0,110,0,v+10);
    const stops=choose(['#352858','#714986','#ce657b','#fc8157','#ffd98d'],['#114385','#257bbb','#67c4ef','#abe4fd','#fff5dd'],['#040921','#151645','#463078','#a84593','#fe877b']);
    [0,.44,.72,.86,1].forEach((p,i)=>g.addColorStop(p,stops[i]));rect(c,g,0,0,W,H);
    if(night)for(let i=0;i<1300;i++)rect(c,'#ffffff85',rand()*W,rand()*560,rand()*2,1.5);
    const glow=c.createRadialGradient(sx,sy,15,sx,sy,night?128:240);
    glow.addColorStop(0,night?'#8bcbffcc':'#fffaba');glow.addColorStop(.44,night?'#938aff47':'#ffe68c71');glow.addColorStop(1,'#ffd39600');rect(c,glow,0,0,W,v);
    c.fillStyle=night?'#ecf6ff':'#fffbdc';c.beginPath();c.arc(sx,sy,choose(54,34,36),0,7);c.fill();
    for(let j=0;j<70;j++){
      let x=rand()*W,y=334+rand()*305,w=40+rand()*215,h=2+rand()*9;
      c.fillStyle=night?'#d891ef18':day?'#ffffff69':'#ffe2b94a';c.beginPath();c.moveTo(x,y);
      for(let k=1;k<9;k++)c.lineTo(x+k*w/9,y-h*(.12+rand())*Math.sin(k/9*Math.PI));
      c.lineTo(x+w,y);c.lineTo(x+w*.32,y+h*.32);c.fill();
      rect(c,night?'#af9dc827':'#fff3ca73',x+w*.24,y+3,w*.93,1.1)
    }
    for(let j=0;j<3;j++){
      c.fillStyle=choose(['#c37779','#9f6777','#795e78'],['#83bdd0','#82a7bc','#5887a8'],['#863675','#4d2e69','#303460'])[j];
      c.beginPath();c.moveTo(0,v);for(let x=0;x<=W+20;x+=12){
        const a=Math.min(1,Math.abs(x-1024)/210);c.lineTo(x,v-60+j*16+(1-a)*35+Math.sin(x*.037+j*7)*a*16+Math.cos(x*.092)*a*7+rand()*9)
      }c.lineTo(W,v);c.fill();
    }
    for(let i=0;i<2;i++)for(let x=0;x<W;x+=8+rand()*23){
      const a=Math.min(1,Math.abs(x-1024)/195),w=7+rand()*24,h=9+rand()**1.4*(20+a*169);
      const k=choose(i?'#504862':'#996679',i?'#42648b':'#698da8',i?'#202142':'#3e386d');
      rect(c,k,x,v-h,w,h);rect(c,k,x+2,v-h-6,w*.47,9);
      rect(c,choose('#da8975','#a0c3cd','#864987'),x+(x<sx?w-2:0),v-h,2,h);
      if(rand()<.3)rect(c,k,x+w/2,v-h-28,1,30);
      for(let y=v-h+4;y<v;y+=5)for(let n=3;n<w-3;n+=4)if(rand()<.26)rect(c,rand()<.4?'#fff7bda1':'#96ceee65',x+n,y,2,1.5)
    }
    rect(c,choose('#735e77','#367eac','#162542'),0,v,W,H-v)
  });
  function plane(t,w,h,x,y,z,flat=false,useFog=true){
    let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,fog:useFog}));
    if(flat)m.rotation.x=-Math.PI/2;m.position.set(x,y,z);root.add(m);return m;
  }
  const sky=plane(bg,300,150,0,(690-512)*300/2048,-145,false,false);
  sky.material.depthWrite=false;sky.renderOrder=-50;
  const sea=tex(512,512,(c,W,H)=>{
    rect(c,choose('#885a65','#1b719a','#1c2c54'),0,0,W,H);
    for(let i=0;i<1800;i++)rect(c,rand()<.7?'#13173245':'#ffefbf67',rand()*W,rand()*H,2+rand()*46,1+rand()*3)
  });
  sea.wrapT=sea.wrapS=T.RepeatWrapping;sea.repeat.set(6,7);plane(sea,370,190,0,-6,-73,true);
  const asphalt=tex(1024,2048,(c,W,H)=>{
    const rgb=choose([56,50,63],[61,70,84],[34,35,56]);
    const img=c.createImageData(W,H),v=img.data;
    for(let x=0;x<W;x++){
      const wheel=Math.sin((x-512)*Math.PI/236)**2;
      const gleam=choose(24,13,13)*Math.exp(-((x-421)**2)/36000);
      const light=gleam+wheel*4+rand()*5-4-14*Math.exp(-Math.min(x,W-x)/61);
      for(let y=0;y<H;y++){
        let n=(y*W+x)*4,a=light+(rand()-.5)*28;
        v[n]=rgb[0]+a;v[n+1]=rgb[1]+a*.82;v[n+2]=rgb[2]+a*.7;v[n+3]=255;
      }
    }c.putImageData(img,0,0);
    for(let i=0;i<1250;i++)rect(c,rand()>.48?'#dfdeeb14':'#100f2319',rand()*W,rand()*H,rand()*2,rand()*113);
    for(let n=0;n<4;n++)for(let s of [-1,1]){
      const x=512+(n-1.5)*236+s*58;
      rect(c,'#12142326',x,0,13,H);rect(c,'#13131a25',x+2,0,2,H)
    }
    for(let y=0;y<H;y+=1024){rect(c,'#1a1b2a9f',0,y,W,4);rect(c,'#d5d9ff25',0,y+4,W,2)}
    for(let x of [276,512,748])for(let y=0;y<H;y+=512){
      rect(c,'#15152799',x-7,y,14,204);rect(c,night?'#cad7ef':'#fff4dc',x-5,y,10,201);
      rect(c,'#edf8ff',x-3,y+345,6,8)
    }
    for(let s of [-1,1]){
      const x=512+466*s;
      rect(c,gold,x-6,0,12,H);rect(c,'#fff5df',x-14*s,0,3,H);
      for(let y=0;y<H;y+=128)rect(c,'#fff2ba55',x+14*s-4,y,8,66)
    }
  });
  asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.y=7;asphalt.anisotropy=4;
  plane(asphalt,13,182,0,0,-78,true);
  const geo=new T.BoxGeometry(),basic=new T.MeshBasicMaterial({color:0xffffff}),items=[],lamps=[],fixed=[],moving=[];
  function cube(a,x,y,z,w,h,l,col,rz=0){a.push({x,y,z,w,h,l,col,rz})}
  function bunch(a,mat,period=0,ratio=1){
    const m=new T.InstancedMesh(geo,mat,a.length),o=new T.Object3D();
    a.forEach(({x,y,z,w,h,l,col,rz},j)=>{o.position.set(x,y,z);o.scale.set(w,h,l);o.rotation.z=rz;o.updateMatrix();m.setMatrixAt(j,o.matrix);m.setColorAt(j,new T.Color(col))});
    m.frustumCulled=false;root.add(m);if(period)moving.push([m,period,ratio]);return m
  }
  for(const s of [-1,1]){
    cube(fixed,s*6.56,.23,-76,.32,.5,181,night?0x192541:0x474759);
    cube(fixed,s*6.48,.505,-76,.35,.06,181,night?0x599cce:0xa9a0a2);
    for(let y of [.75,1.05]){
      cube(fixed,s*6.49,y,-76,.13,.12,181,night?0x556696:0x948f9e);
      cube(fixed,s*6.49,y+.069,-76,.14,.024,181,night?0xb7f9ff:0xffe3af)
    }
    for(let z=-172;z<14;z+=2.5){
      cube(items,s*6.53,.76,z,.1,.68,.13,0x313243);
      if(Number.isInteger(z)){
        cube(items,s*6.36,.32,z,.1,.17,2.4,gold);
        cube(items,s*6.49,1.23,z,.16,.28,.14,0x253043);cube(items,s*6.49,1.27,z+.08,.13,.15,.03,0xffed9b)
      }
    }
    for(let z=-181;z<15;z+=24){
      const p=night?0x151833:0x3d3c55;
      cube(lamps,s*6.85,4,z,.14,8,.15,p);cube(lamps,s*6.85,4,z+.08,.04,8,.018,0x93808b);
      cube(lamps,s*6.03,8.29,z,1.91,.12,.12,p,-s*.37);
      cube(lamps,s*4.61,8.61,z,1.31,.17,.35,p);
      cube(lamps,s*4.61,8.5,z,1.14,.084,.3,night?0x81fbff:0xfffbe0)
    }
  }
  bunch(fixed,basic);bunch(items,basic,5);bunch(lamps,basic,24);
  const facades=tex(128,256,(c,W,H)=>{
    rect(c,'#a6a8c4',0,0,W,H);for(let x=0;x<W;x+=8)for(let y=0;y<H;y+=10){
      rect(c,rand()<.22?'#fcf2df':'#515972',x,y,7,8)
    }
  });
  const city=[];
  for(let s of [-1,1])for(let i=0;i<10;i++){
    const x=s*(25+rand()*62),z=7-i*11,w=6+rand()*11,h=8+rand()**1.8*57;
    const k=choose(0x966a85,0x80a8c8,0x4b5182);
    cube(city,x,h/2-6,z,w,h,w,k);cube(city,x,h-6,z,w*.58,4,w*.73,k);
    cube(city,x,h/2-6,z+w*.503,.45,h,.25,night?0x56eaff:0xf2ad71)
  }
  city.push(...city.map(a=>({...a,z:a.z-110})),...city.map(a=>({...a,z:a.z-220})));
  bunch(city,new T.MeshBasicMaterial({map:facades}),110,.57);
  const portal=[];
  for(let z of [-48,-156,-264]){
    for(let s of [-1,1]){
      cube(portal,s*7.2,5,z,.58,10,.72,0x353449);
      cube(portal,s*7.2,5,z+.38,.16,10,.08,gold);
      cube(portal,s*6.65,8.9,z,2.6,.58,.68,0x443e57,s*-.83)
    }
    cube(portal,0,10,z,15,.45,.72,0x353449);
    cube(portal,0,10.25,z,15,.06,.78,0xad8680);
    for(let x of [-4.5,-1.5,1.5,4.5]){
      cube(portal,x,9.72,z+.48,2.4,1.17,.16,0x102238);
      for(let s of [-1,1])cube(portal,x+s*.18,9.69,z+.58,.52,.13,.034,0x58ffd1,s*.69)
    }
  }
  bunch(portal,basic,108);
  const update=(distance,time)=>{
    asphalt.offset.y=distance/26;sea.offset.y=distance/70+time*.009;
    for(let [m,span,rate] of moving)m.position.z=distance*rate%span
  };
  update.dispose=()=>{
    const done=new Set();
    root.traverse(m=>{if(m.isInstancedMesh)m.dispose();for(let a of [m.geometry,m.material,m.material?.map])if(a&&!done.has(a)){done.add(a);a.dispose()}});
    scene.remove(root)
  };
  return update
}
