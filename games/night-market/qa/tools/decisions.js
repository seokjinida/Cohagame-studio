// Fatigue check: what the novice actually does per minute (taps that are choices vs taps that are "spin / continue").
// Usage: node games/night-market/qa/tools/decisions.js [seeds=40]
const T = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(T + 'human.js'), S = HM.S;
const N = +(process.argv[2] || 40);
const tot = {}; let mins = 0; const offersSeen = { ing: 0, util: 0 }, pickedKinds = {};
for (let s = 1; s <= N; s++) {
  const r = HM.runHuman(s, { dbg: (st, t, evs) => { for (const e of evs) { tot[e.type] = (tot[e.type] || 0) + 1; if (e.type === 'pick') { const k = e.o ? e.o.k + ':' + e.o.id : '?'; pickedKinds[e.o ? e.o.k : '?'] = (pickedKinds[e.o ? e.o.k : '?'] || 0) + 1; } } } });
  mins += r.min;
}
const per = k => ((tot[k] || 0) / mins).toFixed(2);
console.log(`novice ${N} seeds, ${(mins / N).toFixed(2)} min per run`);
console.log(`per minute: spin ${per('spin')}, pick ${per('pick')}, skip ${per('skip')}, swap(tongs) ${per('swap')}, respin ${per('respin')}, remove ${per('remove')}, trim/shop buy ${per('buy')}, serve ${per('serve')}, leave ${per('leave')}, cook steps ${per('cook')}, sell ${per('sell')}, warm ${per('warm')}`);
console.log('per run: ' + Object.entries(tot).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(', '));
console.log('picked kinds per run: ' + Object.entries(pickedKinds).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(', '));
// chain depth: dishes cooked per run by tier, and served by tier (novice)
{ const Cf = S.CFG, cooked = {}, served = {}; let n = 0;
  for (let s = 1; s <= N; s++) { HM.runHuman(s, { dbg: (st, t, evs) => { for (const e of evs) { if (e.type === 'cook') { const t2 = Cf.rec[e.r].tier; cooked[t2] = (cooked[t2] || 0) + 1; } if (e.type === 'serve' && Cf.rec[e.r]) { const t2 = Cf.rec[e.r].tier; served[t2] = (served[t2] || 0) + 1; } } } }); n++; }
  console.log('cooked per run by tier: ' + Object.keys(cooked).map(k => `T${k} ${(cooked[k] / n).toFixed(1)}`).join(', ') + ' | served per run by tier: ' + Object.keys(served).map(k => `T${k} ${(served[k] / n).toFixed(1)}`).join(', ')); }
