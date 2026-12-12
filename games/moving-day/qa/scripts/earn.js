const S = require('/home/user/game-studio/games/moving-day/src/test/load-sim.js').load();
const B = S.CFG.bots; B.alt = Object.assign({}, B.novice, { pick: [0, 1, 0] });
const med = a => { a = a.slice().sort((x,y)=>x-y); return (a[9]+a[10])/2; };
for (const p of ['tidy','novice','alt','sloppy']) { const e=[], tr=[]; let trapCnt=0, places=0;
  for (let s=1;s<=20;s++){ const st=S.runBot(p,s,{onStep:x=>{for(const ev of x.events) if(ev.type==='place'){places++; trapCnt += S.trapped(x).length? 1:0;}}}); e.push(st.stats.pay+st.stats.bonus); }
  console.log(p, 'earned med', med(e), 'placements with trapped holes in truck %', (100*trapCnt/places).toFixed(1)); }
