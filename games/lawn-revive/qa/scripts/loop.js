// QA independent: full loop by real touch only (no setters), continuous shots, reload.
const path='/home/user/game-studio/games/lawn-revive/src/test/harness.js';
const H=require(path); const OUT=process.argv[2]; const fs=require('fs'); fs.mkdirSync(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const JX=195,JY=640; const log=[]; const L=(...a)=>{console.log(...a);log.push(a.join(' '));};
(async()=>{
  const {page,errors,requests,browser}=await H.open({dpr:2});
  const st=()=>page.evaluate(()=>__qa.state()); const ui=()=>page.evaluate(()=>__qa.ui());
  await page.screenshot({path:OUT+'/q00-title.png'});
  await H.tap(page,195,500); await sleep(400); if(process.env.TS) await page.evaluate(x=>__qa.setTimeScale(x),+process.env.TS);
  let s=await st(); L('start pos',s.pos.map(v=>v.toFixed(1)).join(','),'cut',s.cutCount);
  let held=false, shotN=0, lastShot=0, t0=Date.now();
  async function steer(x,z){ s=await st(); const dx=x-s.pos[0],dz=z-s.pos[1],d=Math.hypot(dx,dz);
    if(!held){await H.touch(page,'touchStart',JX,JY);held=true;await sleep(20);}
    const k=Math.min(1,d/0.8)*50+10; await H.touch(page,'touchMove',JX+dx/d*k,JY+dz/d*k); return d; }
  async function release(){ if(held){await H.touch(page,'touchEnd');held=false;} }
  async function maybeShot(tag){ if(shotN<24 && Date.now()-lastShot>700){ lastShot=Date.now(); await page.screenshot({path:`${OUT}/q-mow-${String(shotN).padStart(2,'0')}.png`}); shotN++; } }
  // waypoints: serpentine rows in zone 1 (x 7-25, z 35-43)
  const wps=[]; let dir=1; for(let z=35.5; z<=42.6; z+=0.8){ wps.push(dir>0?[7.6,z]:[24.4,z]); wps.push(dir>0?[24.4,z]:[7.6,z]); dir=-dir; }
  let stuckT=Date.now(),stuckP=0,stucks=0; let sweepLogged=false; let wi=0, fulls=0, unloads=0, paid=0, firstFullShot=false, restoreSeen=false;
  const deadline=Date.now()+(+process.env.DL||420000); let lastLog=0;
  while(Date.now()<deadline){
    s=await st(); if(Date.now()-lastLog>5000){lastLog=Date.now(); const u=await ui(); L('main t',s.t.toFixed(0),'pos',s.pos.map(v=>v.toFixed(1)).join(','),'wi',wi,'/',wps.length,'cut',s.cutCount,'hop',s.hopper.toFixed(1),'full',s.full,'cine',s.cine,'joy',u.joy,'phase',u.phase,'pct',s.zones[0].pct);}
    if(s.zones[0].done){ restoreSeen=true; break; }
    if(s.cine>0){ await release(); await sleep(100); continue; }
    if(s.full){ fulls++; if(!firstFullShot){firstFullShot=true; await page.screenshot({path:OUT+'/q10-full.png'}); const u=await ui(); L('full ui toast/tip',JSON.stringify(u.tip||u.toast||''),'hopperFull',u.hopperFull);}
      // to baler
      let d; do{ d=await steer(s.baler.x, s.baler.z+2.0); await sleep(40);}while(d>1.0 && Date.now()<deadline);
      await release(); if(unloads===0) await page.screenshot({path:OUT+'/q11-unload.png'});
      for(let i=0;i<40;i++){ s=await st(); if(s.hopper<0.5 && s.baler.buf<10 && s.baler.pallet===0) break; await sleep(100);} 
      unloads++; s=await st(); L(`unload#${unloads} t=${s.t.toFixed(0)} bales=${s.bales} coins=${s.coins}`);
      if(unloads===1) await page.screenshot({path:OUT+'/q12-bales.png'});
      // pay pads
      const pads=s.pads.filter(p=>p.zone===0 && p.revealed && !p.built);
      for(const p of pads){ if(s.bales<=0) break; let tp=Date.now(); do{ d=await steer(p.x,p.z); await sleep(40); if(Date.now()-tp>8000){L('pad unreachable',p.id,'d',d.toFixed(2),'pos',s.pos.map(v=>v.toFixed(1)).join(','));break;} }while(d>0.8 && Date.now()<deadline);
        await release(); const b0=s.bales; for(let i=0;i<30;i++){ s=await st(); if(s.bales===0||s.pads.find(q=>q.id===p.id).built) break; await sleep(120);} 
        const pp=s.pads.find(q=>q.id===p.id); paid+=b0-s.bales; L(`pad ${p.id} paid ${pp.paid}/${pp.cost} built ${pp.built}`); if(pp.built && !fs.existsSync(OUT+'/q13-built.png')) await page.screenshot({path:OUT+'/q13-built.png'}); }
      continue;
    }
    if(wi>=wps.length){ // sweep leftovers: pick random waypoint inside zone
      const tgt=await page.evaluate(([px,pz])=>{ __qa.save(); const raw=localStorage.getItem('lawn-revive.v1'); const d=JSON.parse(raw); const sim=d.sim||(d.data&&d.data.sim); const B='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; const S=window.LRSim; let best=null,bd=1e9,un=0; for(let i=0;i<sim.cut.length;i++){const v=B.indexOf(sim.cut[i]); for(let b=0;b<6;b++){const c=i*6+b; if((v>>b)&1) continue; const [x,z]=S.cellXZ(c); if(x<7||x>25||z<35||z>43) continue; un++; const dd=Math.hypot(x-px,z-pz); if(dd<bd&&dd>1.0){bd=dd;best=[x,z];}}} return {best,un}; }, s.pos);
      if(!sweepLogged){sweepLogged=true; L('sweep start: uncut cells in zone1',tgt.un,'pct',s.zones[0].pct,'t',s.t.toFixed(0));}
      wps.push(tgt.best||[16,39]); }
    const d=await steer(...wps[wi]); if(d<0.5){wi++;stuckT=Date.now();stuckP=s.cutCount;} else if(Date.now()-stuckT>1500){ if(s.cutCount-stuckP<3){stucks++;wi++;L('skip wp',wi,'pos',s.pos.map(v=>v.toFixed(1)).join(','));} stuckT=Date.now();stuckP=s.cutCount; }
    await maybeShot(); await sleep(35);
  }
  await release();
  // capture restore cinematic
  if(restoreSeen){ const tr=Date.now(); for(const ms of [300,1000,1600,2300,3500]){ while(Date.now()-tr<ms) await sleep(10); await page.screenshot({path:`${OUT}/q20-restore-${ms}.png`}); } }
  s=await st(); L('after loop: t',s.t.toFixed(0),'z1',s.zones[0].pct,'done',s.zones[0].done,'z2open',s.zones[1].open,'fulls',fulls,'unloads',unloads,'paid',paid,'built',s.pads.filter(p=>p.built).map(p=>p.id).join('/'),'coins',s.coins,'cut',s.cutCount,'stucks',stucks,'realsec',((Date.now()-t0)/1000).toFixed(0));
  // leftover grass check after restore: count uncut cells? pixel-sample zone1 grid
  await sleep(1500); await page.screenshot({path:OUT+'/q21-after-restore.png'});
  // reload
  await page.evaluate(()=>__qa.save()); const before=await st();
  await page.reload(); await page.waitForFunction(()=>window.__lrReady===true); await sleep(500);
  await H.tap(page,195,500); await sleep(600); const after=await st();
  await page.screenshot({path:OUT+'/q30-reloaded.png'});
  const same=k=>JSON.stringify(before[k])===JSON.stringify(after[k]);
  L('reload cut',before.cutCount,after.cutCount,'bales',before.bales,after.bales,'coins',before.coins,after.coins,'zones same',same('zones'),'pads same',JSON.stringify(before.pads.map(p=>[p.paid,p.built]))===JSON.stringify(after.pads.map(p=>[p.paid,p.built])),'up',same('up'));
  const ext=requests.filter(u=>!u.startsWith('http://lawn-revive.test/'));
  L('errors',errors.length,JSON.stringify(errors.slice(0,3)),'external',ext.length,JSON.stringify(ext.slice(0,3)));
  fs.writeFileSync(OUT+'/loop-log.txt',log.join('\n')); await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
