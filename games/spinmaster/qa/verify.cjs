'use strict'
// node qa/verify.cjs — pure state checks, no DOM and no battle tap inputs.
const {test}=require('node:test')
const a=require('node:assert/strict')
const p=require('../src/progress.js'),{newBattle}=require('../src/sim.js')
const near=(x,y)=>a(Math.abs(x-y)<1e-7,x+' expected '+y)
test('offline: no first-load income, no reverse time, 60 seconds and 8 hour cap, no duplicate',()=>{
 const d=p.masterData(),base=1766600000000
 a.equal(p.away(d,base),null)
 d.stamp=base
 for(const gap of [-3600000,0,59999])a.equal(p.away(d,base+gap),null)
 a.equal(d.gold,60)
 a.deepEqual(p.away(d,base+60000),{gold:50,sec:60})
 a.equal(d.gold,110)
 d.stage=12
 const now=base+86400000
 const gold=Math.floor(28800*Math.floor(55*1.039**11)/65)
 a.deepEqual(p.away(d,now),{gold,sec:28800})
 a.equal(p.away(d,now),null)
 a.equal(d.gold,gold+110);a.equal(d.stamp,now)
})
test('first drop and recursive 3:1 fuse preserve material and equip highest grade',()=>{
 const d=p.masterData()
 const w=p.payout(d,1,'story',true)
 a.equal(w.count,2);a.equal(w.i,0)
 a.equal(p.fuse(d),1);near(p.attrs(d).atk,12.4)
 for(let i=0;i<5;i++)p.grant(d,i,0,3**5*4+9*i)
 const weight=row=>row.reduce((sum,c,i)=>sum+c*3**i,0),before=d.bag.map(weight)
 a(p.fuse(d)>0);a.equal(p.fuse(d),0)
 a.deepEqual(d.bag.map(weight),before)
 a.deepEqual(p.equipped(d),[5,5,5,5,5]);a.deepEqual(d.book,p.equipped(d))
 for(const row of d.bag){a(row.slice(0,5).every(v=>v>=0&&v<3));a.equal(row[5],4)}
})
test('prestige: must clear stage 20, restart training and preserve permanent gains',()=>{
 const d=p.masterData()
 Object.assign(d,{stage:20,record:19,gold:1234,levels:[3,4,5],skills:[1,3],raid:2,tower:3,skin:2})
 p.grant(d,3,4,2)
 const before=structuredClone(d)
 a.equal(p.rebirth(d),false);a.deepEqual(d,before)
 p.payout(d,20,'story',true)
 const saved=structuredClone(d)
 a(p.rebirth(d))
 a.deepEqual(d,{...saved,souls:2,rebirths:1,stage:1,gold:60,levels:[0,0,0]})
 a.equal(p.rebirth(d),false)
 const reference=p.attrs({...d,souls:0})
 near(p.attrs(d).atk/reference.atk,1.36);near(p.attrs(d).hp/reference.hp,1.36)
 p.payout(d,1,'story',true);a.equal(d.record,20)
})
test('mode rewards and stages isolated, failure grants only gold',()=>{
 for(const mode of ['story','raid','tower']){
  const d=p.masterData();d.stage=10;d.record=9
  const snapshot=structuredClone(d)
  const lost=p.payout(d,10,mode,false)
  a(lost.gold>0);a.deepEqual(d,{...snapshot,gold:snapshot.gold+lost.gold})
  const win=p.payout(d,10,mode,true)
  a.equal(win.gold,Math.floor(55*1.039**9)*(mode==='story'?3:2))
  a.equal(d.stage,mode==='story'?11:10);a.equal(d.record,mode==='story'?10:9)
  a.equal(d.raid,Number(mode==='raid'));a.equal(d.tower,Number(mode==='tower'))
  a.equal(win.count,mode==='tower'?2:1);a.equal(win.g,mode==='raid'?2:1)
  if(mode==='tower'){near(p.attrs(d).atk/p.attrs(snapshot).atk,1.025*1.24);near(p.attrs(d).hp/p.attrs(snapshot).hp,1.025)}
 }
})
test('no-tap battles: victory, timeout, end freeze and fixed timestep invariance',()=>{
 for(const [mode,n,count,bosses,limit] of [['story',1,6,0,35],['story',10,4,1,35],['raid',10,1,1,25],['tower',6,14,0,40]]){
  const stats={atk:300,hp:3000,skills:[0,3]}
  const r=newBattle(n,mode,stats),small=newBattle(n,mode,stats)
  a.equal(r.total,count);a.equal(r.limit,limit)
  a.equal(r.enemies.filter(e=>e.boss).length,bosses)
  r.step(50);while(small.phase==='run')small.step(1/60)
  a.equal(r.phase,'win');a.equal(r.kills,count)
  a.deepEqual(r.events,small.events);a.equal(r.time,small.time)
  a.equal(r.events.filter(e=>e.kind==='tap').length,0)
  const before=JSON.stringify(r);r.step(60);a.equal(JSON.stringify(r),before)
  const slow=newBattle(n,mode,{atk:1,hp:500000,crit:0})
  slow.step(50);a.equal(slow.phase,'lose');a.equal(slow.time,limit)
 }
})
test('idle without menus vs no combat taps with between-stage upgrades',()=>{
 for(const upgrade of [false,true]){
  const d=p.masterData()
  let losses=0,seconds=0
  while(d.stage<=60&&losses<10){
   if(upgrade){
    d.skills=d.record>=5?[0,1]:d.record>=2?[0]:[]
    for(let i=0;i<100;i++){
     const k=d.levels[0]*.7<=d.levels[1]?0:1
     if(!p.train(d,k))break
    }
    p.fuse(d)
   }
   const r=newBattle(d.stage,'story',p.attrs(d))
   r.step(36);seconds+=r.time
   a.notEqual(r.phase,'run')
   if(r.phase!=='win')losses++
   p.payout(d,d.stage,'story',r.phase==='win')
  }
  console.log({upgrade,cleared:d.record,losses,seconds:Math.round(seconds)})
  a(d.record>=(upgrade?60:1))
 }
})
