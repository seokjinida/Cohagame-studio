// QA: the 6-second swap hint (same rule as findHint in index.html: swaps that raise the ♥ the waiting customers give, the one
// with the highest boardValue) against the swap that gives the most ♥. Novice-model tool phases, seeds 3001-3100.
const HM = require('../../src/test/human.js'), S = HM.S;
let n = 0, withHint = 0, worse = 0, loss = 0; const ex = [];
const real = S.cook;
S.cook = function (st) {
  if (st.phase === 'tool' && S.swapsLeft(st) > 0) { n++;
    const base = S.planOf(st, st.board).value; let best = null, top = base;
    for (const [a, b] of S.SETS[2]) { if (st.board[a] === st.board[b]) continue; const B = st.board.slice(); [B[a], B[b]] = [B[b], B[a]]; const pv = S.planOf(st, B).value; if (pv > top) top = pv; if (pv <= base) continue; const v = S.boardValue(st, B) + 1000; if (!best || v > best.v) best = { a, b, v, pv }; }
    if (best) { withHint++; if (best.pv < top) { worse++; loss += top - best.pv; if (ex.length < 3) ex.push({ eve: st.eve, hintGain: best.pv - base, bestGain: top - base }); } }
  }
  return real(st);
};
for (let s = 3001; s <= 3100; s++) HM.runHuman(s, { noFail: true });
console.log(`tool phases with a swap left ${n}, a hint exists ${withHint}, hint gives less ♥ than the best swap ${worse} (${(100 * worse / withHint).toFixed(1)}%), mean shortfall ${(loss / Math.max(1, worse)).toFixed(2)} ♥`, JSON.stringify(ex));
