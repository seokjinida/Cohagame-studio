// B-01: how often the tier-4 dish (포차 한상) is made, and what happens to its orders on the last evening.
// Usage: node games/night-market/qa/tools/pocha.js [seeds=120]
const HM = require(require('path').resolve(__dirname, '../../src/test/human.js')), C = HM.S.CFG, N = +(process.argv[2] || 120);
for (const pk of ['novice', 'smart']) {
  let reach6 = 0, t4runs = 0, ords = 0, left = 0, served = 0;
  for (let s = 1; s <= N; s++) { let a = 0, r6 = false; const seen = new Set();
    HM.runHuman(s, { pick: pk, dbg: (st, t, evs) => { for (const e of evs) if (e.type === 'cook' && C.rec[e.r].tier === 4) a++; if (st.eve !== 5) return; r6 = true; for (const c of st.seats) if (c && c.order === 'pocha') seen.add(c.id); for (const e of evs) { if (e.type === 'leave' && e.r === 'pocha') left++; if (e.type === 'serve' && e.r === 'pocha') served++; } } });
    if (r6) reach6++; if (a) t4runs++; ords += seen.size; }
  console.log(`${pk}: reached night 6 ${reach6}/${N}, runs that made 포차 한상 ${t4runs}, night-6 포차 한상 orders ${ords}: served ${served}, left ${left}`);
}
