const S = require('/home/user/game-studio/games/moving-day/src/test/load-sim.js').load();
const B = S.CFG.bots;
B.alt = Object.assign({}, B.novice, { pick: [0, 1, 0] });       // always a non-star recommendation
B.mix = Object.assign({}, B.novice, { pick: [0.5, 0.5, 0] });   // only recommended slots, half star
const STRICT = new Set(['row', 'perfect', 'depart', 'room', 'house', 'buy']);
const NOPLACE = new Set(['snug','row','perfect','depart','room','house','buy','ms']);
function run(profile, seed) {
  let lastS = 0, gS = 0, lastN = 0, gN = 0, trapped = 0, fills = [], hT = [0,0,0], h=0, hStart=0, buys=[], loadT=0, nCand=0, tie=0, loads=0;
  const st = S.runBot(profile, seed, { onStep: s => {
    if (s.loading) loadT += 1/30;
    for (const e of s.events) {
      if (STRICT.has(e.type)) { gS = Math.max(gS, e.t - lastS); lastS = e.t; }
      if (NOPLACE.has(e.type)) { gN = Math.max(gN, e.t - lastN); lastN = e.t; }
      if (e.type === 'depart') fills.push(e.fill);
      if (e.type === 'buy') buys.push([e.id, Math.round(e.t), s.h]);
      if (e.type === 'newhouse') { hT[h] = e.t - hStart; hStart = e.t; h = e.h; }
    }
  }});
  hT[h] = st.completeT - hStart;
  return { t: st.completeT / 60, coins: st.coins + (st.stats.spent || 0), trips: st.stats.trips, perfect: st.stats.perfect, rows: st.stats.rows, gS: Math.max(gS, st.completeT - lastS), gN, maxGap: S.maxGap(st), fill: fills.reduce((a,b)=>a+b,0)/fills.length, hT, buys, loadFrac: loadT/st.completeT, stats: st.stats };
}
const med = a => { a = a.slice().sort((x,y)=>x-y); return a.length%2 ? a[a.length>>1] : (a[a.length/2-1]+a[a.length/2])/2; };
const N = 20, out = {};
for (const p of ['tidy','mix','alt','novice','sloppy','slow']) {
  const r = []; for (let s = 1; s <= N; s++) r.push(run(p, s)); out[p] = r;
  const f = k => med(r.map(x => x[k])).toFixed(2);
  console.log(p.padEnd(7), 'time', f('t'), 'coins', f('coins'), 'trips', f('trips'), 'perfect', f('perfect'), 'rows', f('rows'), 'fill', f('fill'), 'loadFrac', f('loadFrac'),
    '| gapCfg max', Math.max(...r.map(x=>x.maxGap)).toFixed(1), 'gapNoPlace/lift/ms max', Math.max(...r.map(x=>x.gN)).toFixed(1), 'med', f('gN'), '>45:', r.filter(x=>x.gN>45).length, '| strict max', Math.max(...r.map(x=>x.gS)).toFixed(1), 'med', f('gS'), '>45:', r.filter(x=>x.gS>45).length,
    '| house min', [0,1,2].map(i=>med(r.map(x=>x.hT[i]/60)).toFixed(2)).join('/'));
}
console.log('stats keys', Object.keys(out.tidy[0].stats).join(','));
console.log('novice buys seed1', JSON.stringify(out.novice[0].buys));
console.log('novice buys seed2', JSON.stringify(out.novice[1].buys));
