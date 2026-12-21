// How much do the results depend on the novice model's assumption that it spots the BEST swap (the game's own bestSwap)
// 50-75% of the time? Variants wrap S.makeBot('smart').tool, which human.js uses for the swap decision:
//   novice   unchanged (sees the best swap with p 0.5-0.75, otherwise no swap)
//   half     sees it half as often
//   first    instead of the best swap, takes the first swap that makes any ordered dish (a plausible "good enough" swap)
//   none     never swaps (taps 요리 right away)
// Usage: node games/night-market/qa/tools/swap-sens.js [seeds=120]
const HM = require(require('path').resolve(__dirname, '../../src/test/human.js')), S = HM.S, C = S.CFG, N = +(process.argv[2] || 120);
const mk0 = S.makeBot; let MODE = 'novice', R = Math.random;
function firstOrderSwap(st) {   // scan pairs left-to-right, top-to-bottom; keep the first swap whose preview serves more orders
  const base = S.boardValue(st, st.board);
  for (let a = 0; a < C.N; a++) for (const b of S.NB[a]) { if (b < a) continue; const bd = st.board.slice(); const t = bd[a]; bd[a] = bd[b]; bd[b] = t; if (S.boardValue(st, bd) >= base + 5) return { t: 'swap', a, b }; }
  return null;
}
S.makeBot = (k, seed) => { const b = mk0(k, seed); if (k !== 'smart') return b; const tool0 = b.tool.bind(b);
  b.tool = st => { const a = tool0(st); if (!a || a.t !== 'swap' || MODE === 'novice') return a;
    if (MODE === 'none') return null; if (MODE === 'half') return R() < 0.5 ? a : null; if (MODE === 'first') return firstOrderSwap(st); return a; };
  return b; };
const med = a => { a = a.slice().sort((x, y) => x - y); return a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
for (const m of ['novice', 'half', 'first', 'none']) {
  MODE = m; let seedR = 1; R = () => { seedR = (seedR * 16807) % 2147483647; return seedR / 2147483647; };
  const rows = []; for (let s = 1; s <= N; s++) { const ev = {}; let po = 0, r6 = false, sw = 0; const r = HM.runHuman(s, { dbg: (st, t, evs) => { if (st.eve === 5) r6 = true; for (const e of evs) { if (e.type === 'eveEnd') ev[st.eve] = e.pass; if (e.type === 'cook' && e.r === 'pocha') po++; if (e.type === 'swap') sw++; } } }); r.ev = ev; r.po = po; r.r6 = r6; r.sw = sw; rows.push(r); }
  const pass = C.eve.map((_, i) => `${rows.filter(r => r.ev[i]).length}/${rows.filter(r => r.ev[i] != null).length}`);
  console.log(`swap=${m}: won ${rows.filter(r => r.won).length}/${N}, median ${med(rows.map(r => r.min))} min, swaps/run ${(rows.reduce((a, r) => a + r.sw, 0) / N).toFixed(1)}, pass ${pass.join(' ')}, 포차 한상 ${rows.filter(r => r.po).length}/${rows.filter(r => r.r6).length}`);
}
