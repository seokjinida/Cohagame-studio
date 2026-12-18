// Fixed-step projectile and stack dynamics. Coordinates are in logical scene pixels.
function createWorld(level) {
  const G=580, ground=412, stepTime=1/120, contact=3.01;
  const hp={glass:1,wood:1.5,tnt:1,core:2,brick:2.5,concrete:5,steel:1e9};
  const ammo={iron:{r:14,energy:4.8},drill:{r:10,energy:13.8},blast:{r:13,energy:0}};
  const blocks=level.blocks.map((b,i)=>({...b,id:i,hp:hp[b.k],max:hp[b.k],
    dead:false,angle:0,vy:0,vx:0,falling:false,drop:0}));
  const total=blocks.filter(b=>b.k!=='steel').length;
  const w={blocks,active:false,ball:null,events:[],damage:0,
    targets:blocks.filter(b=>b.k==='core').length,fire,step};
  let removed=0, dirty=true, moving=[], queue=[], elapsed=0, acc=0, settle=0;
  const boxDist=(b,x,y)=>Math.hypot(Math.max(0,Math.abs(b.x-x)-b.w/2),
    Math.max(0,Math.abs(b.y-y)-b.h/2));
  const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-1;
  function event(kind,b,vx=0,vy=0) {
    w.events.push({kind,x:b.x,y:b.y,k:b.k,w:b.w,h:b.h,vx,vy});
  }
  function damage(b,n,vx=0,vy=0) {
    if(b.dead||b.k==='steel'||n<=0)return;
    b.hp=Math.max(0,b.hp-n);
    if(b.hp>1e-6)return;
    b.hp=0;b.dead=true;dirty=true;removed++;
    w.damage=100*removed/total;
    if(b.k==='core')w.targets--;
    event('break',b,vx,vy);
    if(b.k==='tnt')queue.push({x:b.x,y:b.y,at:elapsed+.115});
  }
  function explode(x,y,k){
    const r=k==='tnt'?134:112, force=k==='tnt'?8:6.8;
    event('boom',{x,y,k,w:r*2,h:r*2});
    for(const b of blocks){
      if(b.dead||b.k==='steel')continue;
      const d=boxDist(b,x,y);
      if(d>=r)continue;
      const impulse=force*(1-d/r);
      damage(b,impulse,(b.x-x)*4,(b.y-y)*4-80);
    }
  }
  function supports(){
    // Gravity works up the stack: anything without a load path falls as a group.
    const stable=[];
    moving=[];
    for(const b of blocks)if(!b.dead&&b.k==='steel')stable.push(b);
    const sorted=blocks.filter(b=>!b.dead&&b.k!=='steel').sort((a,b)=>b.y+b.h/2-a.y-a.h/2);
    for(const b of sorted){
      const base=b.y+b.h/2;
      if(!b.falling && (base>=ground-contact ||
        stable.some(o=>overlaps(b,o)&&Math.abs(o.y-o.h/2-base)<=contact))){
        stable.push(b);continue;
      }
      if(!b.falling){
        b.falling=true;b.drop=0;
        event('fall',b,0,0);
      }
      moving.push(b);
    }
    dirty=false;
  }
  function gravity(){
    if(dirty)supports();
    for(const b of moving){
      if(!b.falling||b.dead)continue;
      const bottom=b.y+b.h/2;
      const delta=(b.vy+G*stepTime/2)*stepTime;
      b.vy+=G*stepTime;
      let gap=Math.max(0,ground-bottom),under=null;
      for(const o of blocks){
        if(o===b||o.dead||o.falling||!overlaps(b,o))continue;
        const dist=o.y-o.h/2-bottom;
        if(dist>=-contact && dist<gap){gap=Math.max(0,dist);under=o}
      }
      const moved=Math.min(gap,delta);
      b.y+=moved;b.drop+=moved;
      b.angle=Math.min(.16,b.drop*.002)*(b.id%2?1:-1);
      if(delta<gap)continue;
      dirty=true;b.angle=0;b.falling=false;
      const speed=b.vy;b.vy=0;
      if(b.drop<4)continue;
      event('hit',b,0,speed);
      // Impact energy is proportional to the height loss. Heavy slabs crush weaker floors.
      const impact=b.drop*.09, mass=Math.max(.6,Math.min(2.5,b.w*b.h/1150));
      if(under)damage(under,impact*mass,0,speed);
      damage(b,impact,0,-speed*.4);
    }
  }
  function projectile(){
    const p=w.ball;
    p.x+=p.vx*stepTime;
    p.y+=(p.vy+G*stepTime/2)*stepTime;p.vy+=G*stepTime;
    if(p.x>960+p.r||p.x<-p.r){w.ball=null;return}
    let hit=null;
    for(const b of blocks){
      if(b.dead||Math.abs(p.x-b.x)>p.r+b.w/2||Math.abs(p.y-b.y)>p.r+b.h/2)continue;
      if(boxDist(b,p.x,p.y)<=p.r){hit=b;break}
    }
    if(!hit&&p.y+p.r<ground)return;
    const impact={x:p.x,y:p.y,k:hit?hit.k:'ground',w:p.r*2,h:p.r*2};
    event('hit',impact,p.vx,p.vy);
    if(p.type==='blast'){explode(p.x,p.y,'blast');w.ball=null;return}
    if(!hit||hit.k==='steel'){w.ball=null;return}
    const cost=hit.hp;
    damage(hit,p.energy,p.vx,p.vy);
    p.energy-=cost;
    if(!hit.dead||p.energy<.5){w.ball=null;return}
    const retention=p.type==='drill'?.984:.86;
    p.vx*=retention;p.vy*=retention;
  }
  function fire(type,angle,power){
    if(w.active||!Object.hasOwn(ammo,type)||!Number.isFinite(angle)||!Number.isFinite(power))return false;
    const a=angle*Math.PI/180,u=Math.max(0,Math.min(1,power)),v=u*850;
    w.ball={type,x:124,y:332,r:ammo[type].r,vx:v*Math.cos(a),vy:-v*Math.sin(a),
      energy:ammo[type].energy*(.38+.62*u)};
    acc=elapsed=settle=0;w.active=true;
    return true;
  }
  function step(dt){
    if(!w.active||!Number.isFinite(dt)||dt<=0)return;
    acc+=dt;
    while(w.active&&acc>=stepTime-1e-10){
      acc-=stepTime;elapsed+=stepTime;
      if(w.ball)projectile();
      while(queue.length&&queue[0].at<=elapsed){
        const t=queue.shift();explode(t.x,t.y,'tnt');
      }
      gravity();
      if(!w.ball&&!moving.length&&!dirty&&!queue.length){
        settle+=stepTime;
        if(settle>=.32)w.active=false;
      }else settle=0;
    }
  }
  return w;
}
if(typeof module!=='undefined'&&module.exports){
  module.exports=createWorld;module.exports.createWorld=createWorld;
}
