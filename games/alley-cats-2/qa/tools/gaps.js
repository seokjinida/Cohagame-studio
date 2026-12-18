// QA strict gap analysis for alley-cats-2 (independent of src/test/gaps.js). Usage: node games/alley-cats-2/qa/tools/gaps.js [batches]
// Steps (each kind/id counted once): cat moved in, first piece/toy/snack of a kind, taste type opened, worker slot opened, gate,
// boss condition. Not counted: wish/heart/relax reactions, "starts coming", worker deliveries, first item.
// Stash ("숨은 물건 더미") is checked separately: the sim fires a cat's stash guide as soon as no meaningful step happened for
// 24 s (CFG.guideIdle, keyed on the same BEATS the metric counts), otherwise 70 s after the move-in. A step that the game fires
// *because* the metric is about to fail is not progress, so the QA count keeps only stashes released by the 70 s timer.
const H = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(H + 'human.js'), S = HM.S, C = S.CFG;
const step0 = S.step; let trig = null;
S.step = (st, dt) => {   // classify each guide start: 'idle' (pacing trigger) or 'timer' (guideMax)
  const pre = {}; for (const id in st.cats) pre[id] = st.cats[id].guideAt;
  const r = step0(st, dt);
  for (const e of st.events) if (e.type === 'guide' && trig) { const ga = pre[e.cat]; trig[e.stash] = ga != null && st.t >= ga + C.guideMax - 1e-6 ? 'timer' : 'idle'; }
  return r;
};
const kind = w => w;
function gapOf(log, end, keep) { const m = [0]; for (const l of log) { if (/^\s/.test(l)) continue; const [t, w, id] = l.split(' '); if (keep(w, id)) m.push(+t); } m.push(end); m.sort((a, b) => a - b); let g = 0, at = 0; for (let i = 1; i < m.length; i++) if (m[i] - m[i - 1] > g) { g = m[i] - m[i - 1]; at = m[i - 1]; } return { g, at }; }
const base = w => w === 'cat' || w === 'furn' || w === 'type' || w === 'slot' || w === 'gate' || (w && w.startsWith('boss-'));
const spec = (process.argv[2] || '1-20,21-40,41-60,61-80,81-100,101-120').split(',').map(s => s.split('-').map(Number));
let tot = { idle: 0, timer: 0 };
for (const [a, b] of spec) {
  const rows = [];
  for (let s = a; s <= b; s++) { trig = {}; const r = HM.runHuman(s); r.trig = trig; rows.push(r); for (const k in trig) tot[trig[k]]++; }
  const n = rows.length, m = rows.map(r => r.min).sort((x, y) => x - y), med = n % 2 ? m[n >> 1] : (m[n / 2 - 1] + m[n / 2]) / 2;
  const end = r => r.min * 60 - 8;
  const V = {
    builder: r => gapOf(r.log, end(r), w => base(w) || w === 'stash'),
    noStash: r => gapOf(r.log, end(r), w => base(w)),
    timerStash: r => gapOf(r.log, end(r), (w, id) => base(w) || (w === 'stash' && r.trig[id] === 'timer')),
    catsOnly: r => gapOf(r.log, end(r), w => w === 'cat' || w === 'gate'),
  };
  const out = [];
  for (const k in V) { const gs = rows.map(V[k]); out.push(`${k} ${gs.filter(x => x.g <= 45).length}/${n} (<=60 ${gs.filter(x => x.g <= 60).length}, worst ${Math.max(...gs.map(x => x.g)).toFixed(0)})`); }
  console.log(`seeds ${a}-${b}: median ${med.toFixed(2)} (${m[0]}-${m[n - 1]}), done ${rows.filter(r => r.done).length}/${n}, first cat<=60 ${rows.filter(r => r.firstCat <= 60).length}/${n}`);
  console.log('  ' + out.join(' | '));
}
console.log('stash guide triggers (all seeds): ' + JSON.stringify(tot));
