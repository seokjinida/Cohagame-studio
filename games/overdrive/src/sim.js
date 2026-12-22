// Units: metres and seconds. All collision and generation ticks are fixed at 120 Hz.
function newRun(stage,upgrade=0,seed=1) {
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
  stage=clamp(stage|0,1,12)
  upgrade=clamp(upgrade|0,0,4)
  const lanes=[-4.5,-1.5,1.5,4.5], paints=[0x9ee036,0x29a8ff,0x7666ef,0xac69ff,0x31dda1]
  const cfg={
    length:[1760,1800,1840,1880,1900,1940,1980,2020,2050,2080,2110,2130],
    goal:[15,19,22,25,28,30,32,34,36,39,42,45],
    truckChance:[.14,.22,.3,.33,.37,.39,.43,.46,.47,.49,.5,.54],
    normal:34+.7*(stage-1), traffic:8, boosted:55, tick:1/120, horizon:205,
    steer:15, turn:14, recovery:1.5, repairEvery:12
  }
  let state=(seed|0)^Math.imul(stage,0x9E3779B9)
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const pick=list=>list[Math.floor(rand()*list.length)]
  const r={stage,upgrade,x:-1.5,speed:cfg.normal,distance:0,length:cfg.length[stage-1],
    goal:cfg.goal[stage-1],hp:3,combo:0,comboTime:0,comboMax:2.7,best:0,kills:0,
    charge:0,boost:0,boostMax:3+.4*upgrade,invuln:0,time:0,objects:[],events:[],
    status:'run',reason:'',stars:0,step}
  let row=0,id=0,nextZ=25,lane=1,direction=1,acc=0
  function schedule(){
    while(nextZ<=cfg.horizon && nextZ<r.length-r.distance+4){
      const used=new Set()
      function put(kind,l,to=l){
        if(l==null||used.has(l)||used.has(to))return
        used.add(l);used.add(to)
        const color=kind==='car'?pick(paints):kind==='truck'?0xe4402e:kind==='cell'?0x35ecff:0x65ff86
        r.objects.push({id:++id,kind,color,x:lanes[l],z:nextZ,from:lanes[l],to:lanes[to]})
      }
      const free=()=>[0,1,2,3].filter(l=>!used.has(l))
      if(stage===1&&row<5){
        put(['car','car','cell','car','truck'][row],1)
      }else if(row<3){
        lane=row===2?2:1
        put('car',lane)
      }else if(row%5===4){
        // Alternate two-lane checkpoints. A driver can weave through or smash them on boost.
        const [a,b]=[[0,2],[0,1],[2,3],[1,3]][Math.floor(row/5)%4]
        put('truck',a);put('truck',b)
        lane=pick(free());put('car',lane)
      }else{
        const phase=(row-3)%12
        if(stage===1)lane=pick([0,1,2,3].filter(l=>Math.abs(l-lane)<=2))
        else if(stage===2||stage===5||stage===9||stage===12){
          if(lane+direction<0||lane+direction>3)direction*=-1
          if(phase%3!==2)lane+=direction
        }else if(stage===3||stage===7||stage===10){
          if(phase%3===0)lane=3-lane
          else lane=clamp(lane+(rand()<.5?-1:1),0,3)
        }else lane=pick([0,1,2,3].filter(l=>Math.abs(l-lane)<=2))
        const change=stage>=4 && (phase===3||phase===9||stage>=8&&phase===6)
        if(stage<=4&&row%5!==1&&lane===1)lane=pick([0,2,3])
        const from=change?pick([lane-1,lane+1].filter(l=>l>=0&&l<4)):lane
        put('car',from,lane)
        const barrier=(stage>=5&&phase===5)||(stage>=7&&phase===10)||(stage>=11&&phase===1)
        if(barrier||rand()<cfg.truckChance[stage-1])put('truck',pick(free()))
        if(barrier)put('truck',pick(free()))
        if(row%cfg.repairEvery===10)put('repair',pick(stage<=4?free().filter(l=>l!==1):free()))
        else if((stage>=5&&phase===3)||(stage>=7&&phase===8)||row%5===3)put('cell',pick(free()))
        else if(!barrier&&rand()<.2)put('car',pick(stage<=4?free().filter(l=>l!==1):free()))
      }
      nextZ+=row<3?25:((stage>=6&&row%6<3)?18:24)+rand()*6
      row++
    }
  }
  function emit(kind,o){
    r.events.push({kind,id:o?.id||0,source:o?.kind||'',x:o?.x??r.x,z:o?.z||0,
      color:o?.color||0xffffff,kills:r.kills,combo:r.combo})
  }
  function charge(n,o){
    r.charge+=n
    if(r.charge>=100){
      r.charge=0;r.boost=r.boostMax;emit('boost',o)
    }
  }
  function collide(o){
    if(o.kind==='repair'){
      r.hp=Math.min(3,r.hp+1);emit('repair',o)
    }else if(o.kind==='cell'){
      emit('cell',o)
      if(r.boost>0)r.boost=Math.min(r.boostMax,r.boost+.65)
      else charge(40,o)
    }else if(o.kind==='truck'&&r.boost<=0){
      if(r.invuln<=0){
        r.hp--;r.speed=30;r.invuln=cfg.recovery;r.combo=r.comboTime=0;emit('hurt',o)
      }
    }else{
      r.kills++;r.combo++;r.comboTime=r.comboMax;r.best=Math.max(r.best,r.combo);emit('smash',o)
      if(r.boost<=0)charge(r.combo>=3?25:20,o)
    }
  }
  function tick(x){
    const dt=cfg.tick
    r.time+=dt
    r.boost=Math.max(0,r.boost-dt);r.invuln=Math.max(0,r.invuln-dt)
    r.comboTime=Math.max(0,r.comboTime-dt)
    if(!r.comboTime)r.combo=0
    r.x+=clamp((x-r.x)*cfg.turn,-cfg.steer,cfg.steer)*dt
    const desired=r.boost>0?cfg.boosted:cfg.normal
    r.speed+=clamp(desired-r.speed,-40*dt,(r.boost>0?62:13)*dt)
    r.distance=Math.min(r.length,r.distance+r.speed*dt)
    const dz=(r.speed-cfg.traffic)*dt
    nextZ-=dz
    for(const o of r.objects){
      o.z-=dz
      if(o.from!==o.to){
        const f=clamp((72-o.z)/36,0,1)
        o.x=o.from+(o.to-o.from)*f*f*(3-2*f)
      }
    }
    for(let i=r.objects.length-1;i>=0;i--){
      const o=r.objects[i]
      if(o.z < -12){r.objects.splice(i,1);continue}
      if(o.passed)continue
      const truck=o.kind==='truck',car=o.kind==='car'
      if(o.z>(truck?4.7:car?3.7:2.4))continue
      if(Math.abs(o.x-r.x)<(truck?1.72:car?1.61:1.39)){
        r.objects.splice(i,1);collide(o)
        for(const q of r.objects)if(Math.abs(o.z-q.z)<.01)q.passed=true
        break
      }
      if(o.z<=0)o.passed=true
    }
    if(!r.hp||r.distance>=r.length){
      r.reason=!r.hp?'hp':r.kills<r.goal?'goal':'finish'
      r.status=r.reason==='finish'?'win':'lose'
      if(r.status==='win')r.stars=1+(r.kills>=Math.ceil(r.goal*1.25)?1+Number(r.best>=8):0)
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
if(typeof module!=='undefined'&&module.exports)module.exports={newRun}
