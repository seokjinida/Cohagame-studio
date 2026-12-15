const path=require('path').resolve(__dirname,'../src/test/harness.js');const H=require(path);
const fs=require('fs');const OUT=process.argv[2]||require('os').tmpdir()+'/sugar-dig-qa';fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const R={};
(async()=>{
 const {page,errors,requests,browser}=await H.open({dpr:2});
 const ev=(f,a)=>page.evaluate(f,a),st=()=>ev(()=>__qa.state()),ui=()=>ev(()=>__qa.ui());
 const tapR=async r=>H.tap(page,r.x+r.w/2,r.y+r.h/2);
 const waitIdle=async(ms=4000)=>{const t=Date.now();while(Date.now()-t<ms){const s=await st();if(!s.action&&!s.queue)return s;await sleep(40);}return st();};
 await sleep(300);await tapR((await ui()).start);await sleep(300);await ev(()=>__qa.setTimeScale(2));
 // G1: dig by touch
 let digs=0;for(let n=0;n<22;n++){const s=await st();if(s.phase!=='run')break;const need=Object.keys((await ui()).cards.find(c=>c.id==='spoon').cost||{});
  const cs=(await ev(()=>__qa.cells())).filter(c=>c.frontier&&c.ok);cs.sort((a,b)=>(Math.abs(a.i-s.pos.i)+Math.abs(a.j-s.pos.j)-(need.includes(a.m)?3:0))-(Math.abs(b.i-s.pos.i)+Math.abs(b.j-s.pos.j)-(need.includes(b.m)?3:0)));
  const before=s.cells;await H.tap(page,cs[0].x,cs[0].y);const a=await waitIdle();if(a.cells>before)digs++;}
 R.digTouch=digs;let s=await st();R.afterDig={cells:s.cells,cur:s.cur,warm:s.warmth};
 await page.screenshot({path:OUT+'/g3-run-hud.png'});
 if(s.phase==='run'){await tapR((await ui()).ret);} await sleep(1500);s=await st();R.returnPhase=s.phase;
 await sleep(300);await page.screenshot({path:OUT+'/g1-shop.png'});
 let u=await ui();const can=u.cards.filter(c=>c.can);R.canBuy=can.map(c=>c.id);
 const b0=s.buys;if(can.length){const c=can.find(c=>c.id==='spoon')||can[0];await H.tap(page,c.cx,c.cy);await sleep(200);}
 s=await st();R.buyTouch=s.buys-b0;R.lvAfterBuy=s.lv;
 await tapR(u.descend);await sleep(1200);s=await st();R.descend={phase:s.phase,warm:s.warmth,cap:s.cap,pos:s.pos};
 for(let n=0;n<3;n++){const cs=(await ev(()=>__qa.cells())).filter(c=>c.frontier&&c.ok);await H.tap(page,cs[0].x,cs[0].y);await waitIdle();}
 const pre=await st();await ev(()=>__qa.save());
 await page.reload();await page.waitForFunction(()=>window.__sdReady===true);await sleep(300);await page.screenshot({path:OUT+'/g1-reload-title.png'});
 await tapR((await ui()).start);await sleep(300);const post=await st();
 R.save={same:JSON.stringify([pre.cells,pre.cur,pre.lv,pre.pos,pre.runN,pre.buys])===JSON.stringify([post.cells,post.cur,post.lv,post.pos,post.runN,post.buys]),pre:[pre.cells,pre.pos,pre.runN,pre.buys],post:[post.cells,post.pos,post.runN,post.buys]};
 // G3: gating view above the rock gatekeeper with spoon 2
 await ev(()=>{__qa.setLevels({spoon:2});__qa.dive(4,33);__qa.clearFx();});await sleep(500);await page.screenshot({path:OUT+'/g3-gate-rock.png'});
 R.g3cells=await ev(()=>{const c=__qa.cells();const m={};c.forEach(x=>{m[x.m]=m[x.m]||{n:0,ok:0};m[x.m].n++;if(x.ok)m[x.m].ok++;});return m;});
 R.g3goal=(await ui()).cards.find(c=>c.id==='spoon').cost;
 // G2 feel per material
 await ev(()=>{__qa.setLevels({spoon:5});__qa.setTimeScale(1);});
 const mats=['cotton','jelly','jam','caramel','gold','rock','opal','star'];R.feel={};
 for(const m of mats){const p=await st();await ev(([i,j,m])=>{__qa.setCell(i,j,m);__qa.setCell(i-1,j,m);__qa.setCell(i+1,j,m);__qa.clearFx();__qa.setWarmth(999);},[p.pos.i,p.pos.j+1,m]);await sleep(150);
  const r=await ev(([i,j])=>__qa.cellRect(i,j),[p.pos.i,p.pos.j+1]);await H.tap(page,r.cx,r.cy);
  const t=Date.now();let pk=null;while(Date.now()-t<6000){const q=await st();if(q.cells>p.cells){break;}await sleep(15);}
  await sleep(60);const clip={x:0,y:Math.max(0,r.cy-260),width:390,height:420};await page.screenshot({path:`${OUT}/m-${m}-a.png`,clip});
  const u1=await ui();await sleep(260);await page.screenshot({path:`${OUT}/m-${m}-b.png`,clip});
  R.feel[m]={fluff:u1.fluff,cubes:u1.cubes,berries:u1.berries,drops:u1.drops,hex:u1.hex,stars:u1.stars,glass:u1.glass,sparks:u1.sparks,pops:u1.pops,strings:u1.strings+u1.snapping,rings:u1.rings,shake:+u1.shake.toFixed(1),texts:u1.texts};
  await waitIdle(1500);}
 // pops to chips full screenshot
 { const p=await st();await ev(([i,j])=>{__qa.setCell(i,j,'gold');__qa.clearFx();},[p.pos.i,p.pos.j+1]);const r=await ev(([i,j])=>__qa.cellRect(i,j),[p.pos.i,p.pos.j+1]);await H.tap(page,r.cx,r.cy);
  const t=Date.now();while(Date.now()-t<4000){if((await st()).cells>p.cells)break;await sleep(15);} for(const d of [80,250,450]){await sleep(d===80?80:d-(d===250?80:250));await page.screenshot({path:`${OUT}/pop-${d}.png`});} }
 // rock bounce
 await ev(()=>__qa.setLevels({spoon:1}));{const p=await st();await ev(([i,j])=>{__qa.setCell(i,j,'rock');__qa.clearFx();__qa.clearFeel();},[p.pos.i,p.pos.j+1]);const r=await ev(([i,j])=>__qa.cellRect(i,j),[p.pos.i,p.pos.j+1]);
  await H.tap(page,r.cx,r.cy);const clip={x:0,y:Math.max(0,r.cy-260),width:390,height:420};for(const d of [40,140,300]){await sleep(d===40?40:100+(d===300?60:0));await page.screenshot({path:`${OUT}/rock-${d}.png`,clip});}
  R.rock={feel:(await ev(()=>__qa.feel())).map(e=>e.k),vib:await ev(()=>window.__vib.slice(-2)),lock:(await ui()).lockTag,cellStill:(await st()).cells===p.cells};}
 // low warmth pulse
 await ev(()=>{__qa.clearFx();__qa.setWarmth(__qa.state().cap*0.18);__qa.clearFeel();});for(const d of [0,250,500]){await sleep(250);await page.screenshot({path:`${OUT}/warm-${d}.png`,clip:{x:0,y:0,width:390,height:110}});}
 R.warm={pulse:(await ui()).warmthPulse,feel:[...new Set((await ev(()=>__qa.feel())).map(e=>e.k))]};
 // end screen: dive near core and dig core by touch
 await ev(()=>{__qa.setLevels({spoon:5,speed:7});const C=__qa.sim.CFG;__qa.dive(4,C.rows-2);__qa.setWarmth(999);});await sleep(400);
 const rows=await ev(()=>__qa.sim.CFG.rows);const core=(await ev(()=>__qa.cells())).find(c=>c.j===rows-1&&c.i===4);R.coreCell=core&&core.m;
 const pe=await st();await H.tap(page,core.x,core.y);const t=Date.now();while(Date.now()-t<12000){if((await st()).phase==='end')break;await sleep(100);}await sleep(3000);
 const se=await st();R.end={phase:se.phase,endT:se.endT,cells:se.cells,runN:se.runN,buys:se.buys};await page.screenshot({path:OUT+'/g1-end.png'});
 R.errors=errors;R.external=requests.filter(x=>!x.startsWith(H.ORIGIN));R.reqs=requests.length;
 console.log(JSON.stringify(R,null,1));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
