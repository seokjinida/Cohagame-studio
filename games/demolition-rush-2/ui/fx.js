function makeFX(){
  const chips=[],puffs=[],flares=[],sparks=[],pile=new Uint8Array(240);
  const palette={
    brick:['#782f28','#bd5033','#f6945b','#ffcc93'],
    wood:['#633821','#af6429','#ffb950','#ffe8a7'],
    glass:['#3a7e92','#7ccade','#cdfaff','#fff'],
    concrete:['#4a4646','#827872','#bbb0a1','#fff1d5'],
    steel:['#222f41','#46566a','#889aaa','#ffe1b8'],
    tnt:['#692016','#cc3118','#fa7434','#fff0c9'],
    core:['#562e1e','#ff8521','#ffda58','#fff']
  };
  const R=Math.random, spread=n=>(R()-.5)*2*n, add=(a,p,n)=>{if(a.length>=n)a.shift();a.push(p)};
  // Reuse soft particles instead of blurring each cloud every frame.
  const sprites=['255,204,154','74,61,62','255,101,10','255,244,169','196,187,171'].map(rgb=>{
    const b=document.createElement('canvas');b.width=b.height=64;
    const c=b.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba('+rgb+',1)');g.addColorStop(.45,'rgba('+rgb+',.58)');g.addColorStop(1,'rgba('+rgb+',0)');
    c.fillStyle=g;c.fillRect(0,0,64,64);return b;
  });
  function emit({kind,x,y,k='concrete',w=20,h=20,vx=0,vy=0}){
    const boom=kind==='boom',hit=kind==='hit',fall=kind==='fall',glass=k==='glass',wood=k==='wood';
    const ratio=Math.max(1,Math.hypot(vx,vy)),dx=vx/ratio,dy=vy/ratio;
    const power=boom?340:hit?115:fall?95:205;
    const count=boom?19:hit?4:fall?3:glass?11:7;
    for(let i=0;i<count;i++){
      const s=(hit?1:2)+R()*(hit?2:Math.min(7,Math.max(3,Math.min(w,h)*.32)));
      const a=R()*6.283,f=power*(.32+R()*.83);
      const px=x+spread(Math.min(27,w*.39)),py=Math.min(409,y+spread(Math.min(26,h*.39)));
      add(chips,{x:px,y:py,u:Math.cos(a)*f+dx*power*.64,v:Math.sin(a)*f-power*.54+dy*power*.31,
        r:a,spin:spread(15),s,l:s*(wood?2.2:glass?1.42:1),b:s*(wood?.2:.65),glass,wood,
        p:palette[k]||palette.concrete,shade:R()<.45?1:2,rest:false},230);
    }
    const smoke=boom?16:hit?2:k==='concrete'?7:glass?1:4;
    for(let i=0;i<smoke;i++){
      const fire=boom&&i%2===0;
      add(puffs,{x:x+spread(10),y:y+spread(7),u:spread(power*.52)+dx*42,v:spread(34)-(boom?95:26),
        age:0,life:fire?.36+R()*.24:boom?1.4+R()*.6:.48+R()*.55,
        size:(.6+R()*.6)*(boom?91:hit?19:42),color:fire?2:boom?1:k==='concrete'?4:0},70);
    }
    if(!fall){
      const paths=[];
      for(let i=0;i<6;i++){
        let a=(i+R()*.56)*Math.PI/3,l=(hit?21:36)*(.54+R()*.68);
        paths.push([Math.cos(a)*l,Math.sin(a)*l,spread(.23)]);
      }
      add(flares,{x,y,age:0,boom,paths},12);
    }
    for(let i=0;i<(boom?35:fall?2:k==='steel'?17:6);i++){
      const angle=R()*6.283,f=power*(.6+R()*1.5);
      add(sparks,{x,y,u:f*Math.cos(angle)+dx*85,v:f*Math.sin(angle)-82,age:0,life:.16+R()*.37,glass},110);
    }
  }
  function step(dt){
    dt=Math.max(0,Math.min(.075,dt));
    for(const q of chips){
      if(q.rest)continue;
      q.v+=775*dt;q.x+=q.u*dt;q.y+=q.v*dt;q.r+=q.spin*dt;
      const j=Math.max(0,Math.min(239,Math.floor(q.x/4))),floor=412-q.b-pile[j];
      if(q.y>=floor&&q.v>0){
        q.y=floor;q.v*=-.32;q.u*=.65;q.spin=q.u*.12;
        if(Math.abs(q.v)<20&&Math.abs(q.u)<24){
          q.rest=true;q.r=spread(.26);pile[j]=Math.min(10,pile[j]+Math.ceil(q.b*.64));
        }
      }
    }
    for(const a of [puffs,sparks,flares])for(let i=a.length-1;i>=0;i--){
      const p=a[i];p.age+=dt;
      if(p.age>=(p.life||.19)){a[i]=a[a.length-1];a.pop();continue}
      if(a===flares)continue;
      p.x+=p.u*dt;p.y+=p.v*dt;
      if(a===sparks){p.v+=590*dt;if(p.y>412){p.y=411;p.v=-Math.abs(p.v)*.4}}
      else{p.u*=Math.exp(-2.4*dt);p.v-=22*dt}
    }
  }
  function draw(c){
    c.save();c.beginPath();c.rect(0,60,960,353);c.clip();
    for(const p of puffs){
      const t=p.age/p.life,r=p.size*(.21+Math.sqrt(t));
      c.globalAlpha=(1-t)*(p.color===2?1:.48);
      c.drawImage(sprites[p.color],p.x-r,p.y-r,2*r,2*r);
    }
    c.globalAlpha=1;
    for(const q of chips){
      const {x,y,l,b,p,glass,wood}=q;
      if(x< -16||x>976)continue;
      c.save();c.translate(x,y);c.rotate(q.r);
      c.beginPath();c.moveTo(-l,-b*.65);c.lineTo(l*.52,-b);c.lineTo(l,b*.37);
      if(!glass)c.lineTo(wood?-.65*l:.63*l,b);
      c.lineTo(-l*.79,b*.76);c.closePath();
      c.fillStyle=glass&&Math.cos(3*q.r)>.43?p[3]:p[q.shade];c.fill();
      c.beginPath();c.moveTo(-l,-b*.65);c.lineTo(l*.52,-b);c.lineTo(l,b*.37);
      c.strokeStyle=p[3];c.lineWidth=.85;c.stroke();
      if(!glass){c.beginPath();c.moveTo(-l*.79,b*.76);c.lineTo(l,b*.37);c.lineTo(l*.63,b);c.fillStyle=p[0];c.fill()}
      c.restore();
    }
    for(const f of flares){
      const t=f.age/.19;
      c.globalAlpha=1-t;c.beginPath();
      for(const [u,v,d] of f.paths){
        const a=Math.min(1,.18+t*2);
        c.moveTo(f.x,f.y);c.lineTo(f.x+u*.42*a-v*d,f.y+v*.42*a+u*d);
        c.lineTo(f.x+u*a,f.y+v*a);
      }
      c.lineWidth=2.8;c.strokeStyle='#522e21';c.stroke();c.lineWidth=1;c.strokeStyle='#ffefae';c.stroke();
      const r=(f.boom?113:28)*(.56+t);
      c.drawImage(sprites[3],f.x-r,f.y-r,r*2,r*2);
      c.beginPath();c.arc(f.x,f.y,r*(.4+t*.6),0,Math.PI*2);c.lineWidth=3*(1-t);c.stroke();
    }
    c.globalCompositeOperation='lighter';c.lineWidth=1.65;
    for(const p of sparks){
      c.globalAlpha=1-p.age/p.life;c.strokeStyle=p.glass?'#abffff':'#ffae44';
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.u*.026,p.y-p.v*.026);c.stroke();
    }
    c.restore();
  }
  function clear(){chips.length=puffs.length=flares.length=sparks.length=0;pile.fill(0)}
  return {emit,step,draw,clear};
}
