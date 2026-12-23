// QA: is "손님이 ♥를 가장 많이 주는 쪽으로 요리해요" true? Independent brute force (own connectivity + recipe expansion, no game
// search code) over every tool-phase board the novice model meets on fresh seeds, compared with S.planOf(st).value and with the
// ♥ the customers actually give after S.cook (+1 for a last-spin customer who would have left). Also: preview groups == cook.
// Usage: node plan-brute.js [from=2001] [n=60]
const T = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(T + 'human.js'), S = HM.S, C = S.CFG, R = C.rec, W = 5, H = 4, N = 20;
const A = +(process.argv[2] || 2001), NS = +(process.argv[3] || 60);
const nb = i => { const c = i % W, r = (i / W) | 0, a = []; if (r) a.push(i - W); if (r < H - 1) a.push(i + W); if (c) a.push(i - 1); if (c < W - 1) a.push(i + 1); return a; };
const key = a => a.slice().sort().join(',');
const LM = {};   // all leaf multisets of r (a dish already on the board may stand for itself at any level)
function leafSets(r, cook) { const k = r + cook.join(); if (LM[k]) return LM[k]; let out = [[r]];
  if (cook.includes(r)) { let acc = [[]]; for (const x of R[r].in) { const o = R[x] ? leafSets(x, cook).map(s => s.split(",")) : [[x]], nx = []; for (const a of acc) for (const b of o) nx.push(a.concat(b)); acc = nx; } out = out.concat(acc); }
  return (LM[k] = [...new Set(out.map(key))]); }
function connectedSets(board, maxK) {   // every connected set of occupied cells up to maxK, as bitmasks
  const res = new Set(); const grow = (mask, cells) => { if (res.has(mask)) return; res.add(mask); if (cells.length >= maxK) return;
    for (const c of cells) for (const j of nb(c)) if (board[j] && !(mask & (1 << j))) grow(mask | (1 << j), cells.concat(j)); };
  for (let i = 0; i < N; i++) if (board[i]) grow(1 << i, [i]); return [...res]; }
function brute(st) {
  const cook = S.cookable(st), board = st.board, sets = connectedSets(board, 6);
  const symsOf = m => { const o = []; for (let i = 0; i < N; i++) if (m & (1 << i)) o.push(board[i]); return key(o); };
  const byKey = {}; for (const m of sets) (byKey[symsOf(m)] = byKey[symsOf(m)] || []).push(m);
  const cust = st.seats.map((c, s) => c && { s, r: c.order, v: R[c.order].h * (st.fire[c.order] ? 2 : 1) + (c.pat <= 1 ? C.leaveH : 0) }).filter(Boolean);
  const cand = cust.map(c => { const o = []; for (const k of leafSets(c.r, cook)) for (const m of (byKey[k] || [])) o.push(m); return o; });
  let best = 0, nodes = 0;
  const dfs = (k, used, v) => { nodes++; if (v > best) best = v; if (k >= cust.length) return; let rest = 0; for (let j = k; j < cust.length; j++) if (cand[j].length) rest += cust[j].v; if (v + rest <= best) return;
    for (const m of cand[k]) if (!(m & used)) dfs(k + 1, used | m, v + cust[k].v); dfs(k + 1, used, v); };
  dfs(0, 0, 0); return { best, nodes, cust };
}
module.exports = { brute, leafSets, connectedSets };
if (require.main === module) {
let boards = 0, mism = [], cookMism = [], capped0 = S.planStat ? S.planStat.capped : 0, maxNodes = 0, ties = 0;
// wrap S.cook so every real cook in the novice runs is checked first
const realCook = S.cook;
S.cook = function (st) {
  if (st.phase === 'tool') {
    boards++; const b = brute(st), p = S.planOf(st); maxNodes = Math.max(maxNodes, b.nodes);
    if (b.best !== p.value) mism.push({ eve: st.eve, brute: b.best, plan: p.value, board: st.board.join(' '), seats: b.cust.map(c => c.r + ':' + c.v).join(' ') });
    const cl = JSON.parse(JSON.stringify(st)); cl.events = []; realCook(cl);
    let got = 0; const vs = {}; for (const c of b.cust) vs[c.s] = c.v; for (const e of cl.events) if (e.type === 'serve') got += vs[e.seat];
    if (got !== p.value) cookMism.push({ eve: st.eve, plan: p.value, served: got });
    // preview groups = the dishes the cook leaves (served or not) before serving
    const made = cl.events.filter(e => e.type === 'cook').map(e => e.r), fin = p.groups.map(g => g.r);
    for (const r of fin) { const ix = made.lastIndexOf(r); const held = p.groups.find(g => g.r === r && !(g.mask & (g.mask - 1)) ); if (ix < 0 && !held) cookMism.push({ eve: st.eve, what: 'preview dish not cooked', r }); }
  }
  return realCook(st);
};
for (let seed = A; seed < A + NS; seed++) { HM.runHuman(seed, { noFail: true }); HM.runHuman(seed, { noFail: true, pick: 'random', swap: 'random' }); }
console.log(`boards checked ${boards}, brute≠plan ${mism.length}, plan≠served ${cookMism.length}, planner node cap hits ${(S.planStat ? S.planStat.capped : 0) - capped0}, max brute nodes ${maxNodes}`);
for (const m of mism.slice(0, 8)) console.log(' MISMATCH', JSON.stringify(m));
for (const m of cookMism.slice(0, 8)) console.log(' COOK', JSON.stringify(m));
}
