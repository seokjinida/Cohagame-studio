// Units: metres and seconds. All collision and generation ticks are fixed at 120 Hz.
function mission(stage){
  const type=['endless','smash','combo','gold','truck','boss','combo','gold','truck','smash','boss','combo','boss'][stage]
  const goal=[0,15,8,5,4,2,13,7,8,39,4,15,5][stage]
  const [label,hint]={
    endless:['점수','콤보를 이어 점수를 높이세요'],
    smash:['차량 파괴','좌우로 밀어 승용차를 부수고 트럭은 피하세요'],
    combo:['최고 콤보','게이지가 줄기 전에 연속 파괴하세요'],
    gold:['황금차','다른 차보다 황금차를 먼저 노리세요'],
    truck:['트럭 파괴','부스트 중 주황 트럭을 들이받으세요'],
    boss:['장갑차','전지 3개를 따라가 보라색 장갑차를 부수세요']
  }[type]
  return {type,goal,label,hint}
}
function newRun(stage,upgrade=0,seed=1,vehicle=0,gear=[0,0,0,0]) {
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
  stage=clamp(stage|0,0,12)
  const [motor,bumper,boostKit,tire]=[0,1,2,3].map(i=>clamp(gear[i]|0,0,5))
  const task=mission(stage),maxHp=vehicle===3?4:3
  let level=stage||1
  upgrade=clamp(upgrade|0,0,4)
  const lanes=[-4.5,-1.5,1.5,4.5], paints=[0x9ee036,0x29a8ff,0x7666ef,0xac69ff,0x31dda1]
  const cfg={
    length:[1760,1800,1840,1880,1900,1940,1980,2020,2050,2080,2110,2130],
    truckChance:[.14,.22,.3,.33,.37,.39,.43,.46,.47,.49,.5,.54],
    normal:34+motor+.7*(level-1), traffic:8, boosted:55+motor, tick:1/120, horizon:205,
    steer:15*(1+.08*tire), turn:14*(1+.08*tire), recovery:1.5, repairEvery:12
  }
  let state=(seed|0)^Math.imul(stage,0x9E3779B9)
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const pick=list=>list[Math.floor(rand()*list.length)]
  const r={stage,upgrade,x:-1.5,speed:cfg.normal,distance:0,length:stage?cfg.length[stage-1]:Infinity,
    goal:task.goal,hp:maxHp,maxHp,score:0,trucks:0,boss:0,gold:0,cells:0,
    get progress(){return r[{smash:'kills',combo:'best',gold:'gold',truck:'trucks',boss:'boss',endless:'score'}[task.type]]},
    combo:0,comboTime:0,comboMax:vehicle===1?3.25:2.7,best:0,kills:0,
    charge:0,boost:0,boostMax:3+.4*upgrade+.2*boostKit,invuln:0,time:0,objects:[],events:[],
    coins:0,chains:0,fever:0,drift:0,jump:0,
    status:'run',reason:'',stars:0,step}
  let row=0,id=0,nextZ=25,lane=1,direction=1,acc=0,convoy=1
  let air=0,slide=0,driftLock=0
  const leap=.73
  function schedule(){
    while(nextZ<=cfg.horizon && nextZ<r.length-r.distance+4){
      const used=new Set()
      function put(kind,l,to=l,paint){
        if(l==null||used.has(l)||used.has(to))return
        used.add(l);used.add(to)
        const color=paint??(kind==='car'?pick(paints):kind==='truck'?0xe4402e:kind==='cell'?0x35ecff:0x65ff86)
        r.objects.push({id:++id,kind,color,x:lanes[l],z:nextZ,from:lanes[l],to:lanes[to]})
      }
      const free=()=>[0,1,2,3].filter(l=>!used.has(l))
      const beat=(row-3)%9
      const hunt=task.type==='boss'||(!stage&&level>=4&&Math.floor((row-3)/9)%4===3)
      const gilded=task.type==='gold'||(!stage&&level>=2)
      if(level===1&&row<5){
        put(['car','car','cell','car','truck'][row],1)
      }else if(row<3){
        lane=row===2?2:1
        put('car',lane)
      }else if(hunt&&beat<4){
        // Three batteries mark the incoming convoy lane. An alternate line stays safe.
        if(beat===0)convoy=pick(free().filter(l=>l!==convoy&&(stage!==5||l!==1)))
        if(beat<3){
          put('cell',convoy)
          put('car',(convoy+2)%4)
        }else{
          const from=level>=10&&row%2?convoy+(convoy<2?1:-1):convoy
          put('truck',from,convoy,0x9922ff)
          if(level>=10)put('truck',pick(free()))
          lane=pick(free());put('car',lane)
        }
      }else if(gilded&&row%4===0){
        // A decoy and the target split. Later gold cars change lanes.
        lane=pick(free().filter(l=>l!==lane))
        const from=level>=7&&row%8?lane+(lane<2?1:-1):lane
        put('car',from,lane,0xffcc00)
        put('car',pick(free()))
        if(level>=7&&row%8===0)put('truck',pick(free()))
      }else if(row%5===4){
        // Alternate two-lane checkpoints. A driver can weave through or smash them on boost.
        const [a,b]=[[0,2],[0,1],[2,3],[1,3]][Math.floor(row/5)%4]
        put('truck',a);put('truck',b)
        lane=pick(free());put('car',lane)
      }else{
        const phase=(row-3)%12
        if(level===1)lane=pick([0,1,2,3].filter(l=>Math.abs(l-lane)<=2))
        else if(level===2||level===5||level===9||level===12){
          if(lane+direction<0||lane+direction>3)direction*=-1
          if(phase%3!==2)lane+=direction
        }else if(level===3||level===7||level===10){
          if(phase%3===0)lane=3-lane
          else lane=clamp(lane+(rand()<.5?-1:1),0,3)
        }else lane=pick([0,1,2,3].filter(l=>Math.abs(l-lane)<=2))
        const change=level>=4 && (phase===3||phase===9||level>=8&&phase===6)
        if(level<=4&&row%5!==1&&lane===1)lane=pick([0,2,3])
        const from=change?pick([lane-1,lane+1].filter(l=>l>=0&&l<4)):lane
        put('car',from,lane)
        const barrier=(level>=5&&phase===5)||(level>=7&&phase===10)||(level>=11&&phase===1)
        if(stage===11&&phase<5)put('car',pick(free()))
        else if(barrier||rand()<cfg.truckChance[level-1])put('truck',pick(free()))
        if(barrier)put('truck',pick(free()))
        if(row%cfg.repairEvery===10)put('repair',pick(level<=4?free().filter(l=>l!==1):free()))
        else if((task.type==='truck'&&row%5===2)||(level>=5&&phase===3)||(level>=7&&phase===8)||row%5===3)put('cell',pick(free()))
        else if(!barrier&&rand()<.2)put('car',pick(level<=4?free().filter(l=>l!==1):free()))
      }
      // Bonus lanes never replace a primary target or a convoy battery.
      if(!hunt&&row>=5){
        if((stage===1&&row===5)||(stage===1&&row===6)){
          if(free().includes(1))put('car',1,1,0x29a8ff)
        }else if((!stage||[8,9,11].includes(stage))&&row%21===7){
          const l=free()[0]
          if(l!=null){put('trailer',l,l,0xcd1743);r.objects[r.objects.length-1].hp=3}
        }else if(row%7===1){
          const l=free().filter(i=>i!==1).sort((a,b)=>Math.abs(a-lane)-Math.abs(b-lane))[0]
          if(l!=null)put('ramp',l,l,0xff9425)
        }
      }
      nextZ+=row<3?25:((level>=6&&row%6<3)?Math.max(18,28-level):24)+rand()*6
      row++
    }
  }
  function emit(kind,o,extra){
    r.events.push({kind,id:o?.id||0,source:o?.kind||'',x:o?.x??r.x,z:o?.z||0,
      color:o?.color||0xffffff,kills:r.kills,combo:r.combo,...extra})
  }
  function charge(n,o){
    r.charge+=n
    if(r.charge>=100){
      r.charge=0;r.boost=r.boostMax;emit('boost',o)
    }
  }
  // One entry point for a scored hit, regardless of how the target broke.
  // Precision objectives require intentional contact. Wrecks cannot clear them remotely.
  const special=o=>o.color===0x9922ff||task.type==='gold'&&o.color===0xffcc00||task.type==='truck'&&o.kind==='truck'
  const hittable=o=>!o.passed&&(o.kind==='car'||o.kind==='truck'||o.kind==='trailer')
  function wave(radius,kind='wave',origin=null){
    emit(kind,origin,{radius})
    for(const o of [...r.objects]){
      if(!hittable(o)||special(o)||o.z<-2)continue
      if(Math.hypot(o.z-(origin?.z||0),o.x-(origin?.x??r.x))<=radius)destroy(o,true)
    }
  }
  function destroy(o,chain=false){
    const i=r.objects.indexOf(o)
    if(i<0)return
    if(o.kind==='trailer'&&o.hp>1){
      o.hp--
      o.kick=.4
      emit('dent',o,{hp:o.hp})
      r.comboTime=r.comboMax
      return
    }
    r.objects.splice(i,1)
    r.kills++;r.combo++;r.comboTime=r.comboMax;r.best=Math.max(r.best,r.combo)
    if(o.kind==='truck')r.trucks++
    if(o.color===0xffcc00)r.gold++
    if(o.color===0x9922ff)r.boss++
    const value=o.color===0x9922ff?750:o.color===0xffcc00?500:o.kind==='truck'?300:100
    r.score+=value*(1+Math.min(9,Math.floor(r.combo/5)))
    r.coins+=chain?5:3
    if(chain)r.chains++
    const launched=o.kind==='car'&&!chain&&(level!==1||r.time>=4)
    if(launched){
      // Resolve momentum relative to traffic. An off-centre strike pushes the wreck sideways.
      const vx=clamp((o.x-r.x)*5+Math.sign(r.drift)*7,-14,14)
      r.objects.push({id:++id,kind:'launched',color:o.color,x:o.x,z:o.z,y:0,vx,
        vz:76+motor,spin:0,travel:0,range:32+bumper*4,passed:true})
    }
    emit('smash',o,{launched,chain})
    if(r.boost<=0)charge(r.combo>=3?25:20,o)
    const combo=r.combo
    if(combo%30===0){
      r.fever=5;r.boost=Math.max(5,r.boost);emit('fever',o)
    }
    if(combo%50===0)wave(78,'blast',o)
    else if(combo>=20&&combo%10===0)wave(30,'wave',o)
    else if(r.fever>0&&!chain)wave(10,'wave',o)
  }
  function fly(o,dt){
    const stride=o.vz*dt
    o.travel+=stride;o.z+=stride;o.x+=o.vx*dt
    const t=Math.min(1,o.travel/o.range)
    o.y=6*t*(1-t);o.spin=(o.vx>0?-1:1)*t*3*Math.PI
    if(Math.abs(o.x)>5.5){o.x=Math.sign(o.x)*5.5;o.vx*=-.65}
    const hit=r.objects.find(q=>hittable(q)&&!special(q)&&Math.abs(q.z-o.z)<(q.kind==='trailer'?6:4)&&Math.abs(q.x-o.x)<1.95+.18*bumper)
    if(hit||t===1){
      r.objects.splice(r.objects.indexOf(o),1)
      emit('debris',o)
      if(hit)destroy(hit,true)
    }
  }
  function collide(o){
    if(o.kind==='ramp'){
      air=leap;emit('jump',o)
    }else if(o.kind==='repair'){
      r.hp=Math.min(maxHp,r.hp+1);emit('repair',o)
    }else if(o.kind==='cell'){
      r.cells++;emit('cell',o)
      if(r.boost>0)r.boost=Math.max(r.boost,Math.min(r.boostMax,r.boost+.65))
      else charge(vehicle===2?60:40,o)
    }else if(o.kind==='truck'&&r.boost<=0){
      if(r.invuln<=0){
        r.hp--;r.speed=30;r.invuln=cfg.recovery;r.combo=r.comboTime=0;emit('hurt',o)
      }
    }else{
      destroy(o);return
    }
    r.objects.splice(r.objects.indexOf(o),1)
  }
  function tick(x){
    const dt=cfg.tick
    r.time+=dt
    if(!stage){
      level=Math.min(12,1+Math.floor(r.distance/650))
      cfg.normal=34+motor+Math.min(14,r.distance/650)
      cfg.boosted=55+motor+Math.min(6,r.distance/1500)
    }
    r.boost=Math.max(0,r.boost-dt);r.invuln=Math.max(0,r.invuln-dt)
    r.comboTime=Math.max(0,r.comboTime-dt)
    if(!r.comboTime)r.combo=0
    const dx=clamp((x-r.x)*cfg.turn,-cfg.steer,cfg.steer)*dt
    r.x+=dx
    r.fever=Math.max(0,r.fever-dt)
    r.drift=Math.sign(r.drift)*Math.max(0,Math.abs(r.drift)-dt)
    driftLock=Math.max(0,driftLock-dt)
    slide=Math.abs(dx)<10*dt?0:(slide*dx>0?slide:0)+dx
    if(!driftLock&&Math.abs(slide)>2.2&&!air){
      driftLock=.85;r.drift=Math.sign(dx)*.32;emit('drift')
    }
    const desired=(r.boost>0?cfg.boosted:cfg.normal)+(r.combo>=10?3:0)
    r.speed+=clamp(desired-r.speed,-40*dt,(r.boost>0?62:13)*dt)
    r.distance=Math.min(r.length,r.distance+r.speed*dt)
    const dz=(r.speed-cfg.traffic)*dt
    nextZ-=dz
    for(const o of r.objects){
      o.z-=dz
      if(o.kick>0){o.z+=85*dt;o.kick=Math.max(0,o.kick-dt)}
      if(o.from!==o.to){
        const f=clamp((72-o.z)/36,0,1)
        o.x=o.from+(o.to-o.from)*f*f*(3-2*f)
      }
    }
    for(let i=r.objects.length-1;i>=0;i--){
      const f=r.objects[i]
      if(f?.kind==='launched')fly(f,dt)
    }
    if(air>0){
      air=Math.max(0,air-dt)
      const t=air/leap
      r.jump=11.2*t*(1-t)
      if(!air)wave(26)
    }
    for(let i=r.objects.length-1;i>=0;i--){
      const o=r.objects[i]
      if(o.z < -12){r.objects.splice(i,1);continue}
      if(o.passed||o.kick>0)continue
      const truck=o.kind==='truck',car=o.kind==='car'
      if(o.z>(truck?4.7:car?3.7:o.kind==='trailer'?6:2.4))continue
      if(truck&&r.jump>1.3){if(o.z<=0)o.passed=true;continue}
      if(Math.abs(o.x-r.x)<(truck?1.72:car&&r.drift?2.65:car?1.61:1.39)){
        collide(o)
        for(const q of r.objects)if(q!==o&&Math.abs(o.z-q.z)<.01)q.passed=true
        break
      }
      if(o.z<=0)o.passed=true
    }
    if(!r.hp||r.distance>=r.length){
      r.reason=!r.hp?'hp':r.progress<r.goal?'goal':'finish'
      r.status=r.reason==='finish'?'win':'lose'
      if(r.status==='win')r.stars=1+(r.progress>=Math.ceil(r.goal*1.25)?1+Number(r.best>=8):0)
      emit('end')
    }else schedule()
  }
  function step(dt,targetX=r.x){
    if(r.status!=='run'||!Number.isFinite(dt)||dt<=0)return
    const x=Number.isFinite(targetX)?clamp(targetX,-5.4,5.4):r.x
    acc+=dt
    while(acc>=cfg.tick-1e-10&&r.status==='run'){tick(x);acc-=cfg.tick}
  }
  schedule()
  return r
}
if(typeof module!=='undefined'&&module.exports)module.exports={newRun,mission}
