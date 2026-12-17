// Meaningful-step gap report per seed batch (adapted from mudflat-dig qa/tools/gaps.js). Usage: node test/gaps.js
// Counted: new item, first furniture, cat starts coming, cat arrives, gate, stash, wish reaction, boss condition. Gifts are not counted.
// Also shows the gap without wish reactions and with only arrivals/gates/stashes ("core"), so the effect of each kind is visible.
const { runHuman } = require('./human.js');
function gaps(log, end, excl) { const m = [0]; for (const l of log) { const [t, ...w] = l.split(' '); if (!excl.some(x => w[0] === x)) m.push(+t); } m.push(end); m.sort((a, b) => a - b); let g = 0, at = 0; for (let i = 1; i < m.length; i++) if (m[i] - m[i - 1] > g) { g = m[i] - m[i - 1]; at = m[i - 1]; } return [g, at]; }
for (const first of [1, 21, 41, 61]) {
  const rows = []; for (let s = first; s < first + 20; s++) rows.push(runHuman(s));
  const mins = rows.map(r => r.min).sort((a, b) => a - b), med = (mins[9] + mins[10]) / 2, end = r => r.min * 60 - 8;
  const g0 = rows.map(r => r.gap), gNoWish = rows.map(r => gaps(r.log, end(r), ['wish'])[0]), gCore = rows.map(r => gaps(r.log, end(r), ['wish', 'come', 'item', 'furn', 'boss-box', 'boss-warm', 'boss-play', 'boss-green', 'boss-food', 'boss-h'])[0]);
  const c = (a, n) => a.filter(x => x <= n).length;
  console.log(`seeds ${first}-${first + 19}: median ${med.toFixed(2)} (${mins[0]}-${mins[19]}), done ${rows.filter(r => r.done).length}; gap<=45 all ${c(g0, 45)}/20 (worst ${Math.max(...g0).toFixed(0)}); w/o wish ${c(gNoWish, 45)}/20 worst ${Math.max(...gNoWish).toFixed(0)}; cats/gates/stash only <=45 ${c(gCore, 45)}/20 <=60 ${c(gCore, 60)}/20 worst ${Math.max(...gCore).toFixed(0)}`);
  rows.forEach((r, i) => { if (r.gap > 45) console.log(`  seed ${first + i}: gap ${r.gap}s after ${r.gapAt}s`); });
}
