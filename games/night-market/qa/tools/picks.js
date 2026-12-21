// Do the picks matter? Same novice model (same timing, tools, shop habits), only the 1-of-3 pick policy changes, paired seeds.
// Also the game's own smart/random bots. Usage: node games/night-market/qa/tools/picks.js [seeds=120]
const T = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(T + 'human.js'), S = HM.S, C = S.CFG;
const N = +(process.argv[2] || 120);
const med = a => { a = a.slice().sort((x, y) => x - y); return a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
const res = {};
const POL = { smart: { pick: 'smart', swap: 'smart' }, novice: {}, random: { pick: 'random' }, randomSwap: { swap: 'random' }, randomBoth: { pick: 'random', swap: 'random' } };
for (const pk of Object.keys(POL)) {
  const rows = []; for (let s = 1; s <= N; s++) {
    const eveRep = {}; let pocha = 0, r6 = false;
    const r = HM.runHuman(s, Object.assign({ dbg: (st, t, evs) => { if (st.eve === 5) r6 = true; for (const e of evs) { if (e.type === 'eveEnd') eveRep[st.eve] = { h: st.heart, target: C.eve[st.eve].target, pass: e.pass }; if (e.type === 'cook' && e.r === 'pocha') pocha++; } } }, POL[pk]));
    r.eveRep = eveRep; r.pocha = pocha; r.r6 = r6; rows.push(r);
  }
  res[pk] = rows;
  const passBy = C.eve.map((_, i) => rows.filter(r => r.eveRep[i]).length ? `${rows.filter(r => r.eveRep[i] && r.eveRep[i].pass).length}/${rows.filter(r => r.eveRep[i]).length}` : '-');
  const margin = C.eve.map((E, i) => { const xs = rows.filter(r => r.eveRep[i]).map(r => r.eveRep[i].h - E.target); return xs.length ? med(xs) : '-'; });
  console.log(`policy=${pk}: won ${rows.filter(r => r.won).length}/${N}, at 5 min: ♥ median ${med(rows.map(r => r.at5.rep))}, evening reached median ${med(rows.map(r => r.at5.eve)) + 1}, cleared ${med(rows.map(r => r.at5.cleared))}`);
  console.log(`   evening pass (reached): ${passBy.join(' ')}   median ♥ - target: ${margin.join(' ')}`);
  console.log(`   포차 한상 made in ${rows.filter(r => r.pocha).length}/${rows.filter(r => r.r6).length} runs that reached evening 6 (total ${rows.reduce((a, r) => a + r.pocha, 0)})`);
}
// paired: at 5 min novice vs random picks, same seed
const d5 = res.novice.map((r, i) => r.at5.rep - res.random[i].at5.rep);
console.log(`paired ♥ at 5 min novice - random picks: median ${med(d5)}, novice ahead in ${d5.filter(x => x > 0).length}/${N}, tie ${d5.filter(x => x === 0).length}, behind ${d5.filter(x => x < 0).length}`);
// game bots
for (const k of ['smart', 'random']) { let w = 0; for (let s = 1; s <= N; s++) { const r = S.runBot(k, s); if (r.won || r.phase === 'won') w++; } console.log(`game bot ${k}: won ${w}/${N}`); }
// baseline: never pick (always skip), never trim or buy, no tools
{ let w = 0; const cl = [], at = []; for (let s = 1; s <= N; s++) { const st = S.create(s); S.begin(st); for (let g = 0; g < 3000; g++) { const p = st.phase; if (p === 'ready') S.spin(st); else if (p === 'tool') S.cook(st); else if (p === 'pick') S.skip(st); else if (p === 'result') S.next(st); else if (p === 'shop') S.leaveShop(st); else if (p === 'intro') S.begin(st); else break; st.events.length = 0; } if (st.phase === 'won') w++; cl.push(st.log.eve.filter(e => e.pass).length); }
  const cnt = k => cl.filter(x => x === k).length; console.log(`always skip (no picks, no shop): won ${w}/${N}, evenings cleared median ${med(cl)} (0:${cnt(0)} 1:${cnt(1)} 2:${cnt(2)} 3:${cnt(3)} 4+:${cl.filter(x => x >= 4).length})`); }
