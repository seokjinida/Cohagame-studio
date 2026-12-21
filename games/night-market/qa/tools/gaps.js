// QA strict gap analysis for night-market (independent of src/test/gaps.js; uses the novice model src/test/human.js only to
// play, and builds its own step log from the sim events through human.js's dbg hook, with the model's clock).
// Steps, each counted at most once per phase (a spin/cook, a pick, a shop visit):
//   recipe  a dish made for the first time in the run
//   tier    a new recipe tier opened
//   ing     a new ingredient type stocked (NOT the 4 starting ingredients at the first evening)
//   tool    a tool type held for the first time
//   clear   an evening cleared
//   serve*  variants: (all) every cook that served someone; (first) only the first serve of each dish per evening; (none)
// Usage: node games/night-market/qa/tools/gaps.js [batches]
const T = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(T + 'human.js');
const spec = (process.argv[2] || '1-20,21-40,41-60,61-80,81-100,101-120').split(',').map(s => s.split('-').map(Number));
function run(seed, pick) {
  const L = []; let lastT = -1, served = {}, eve = -1;
  const r = HM.runHuman(seed, { pick, dbg: (st, t, evs) => {
    const once = {};
    const add = (k, x) => { const key = k + (x || ''); if (once[key]) return; once[key] = 1; L.push({ t, k, x }); };
    for (const e of evs) {
      if (e.type === 'eve') { eve = e.eve; served = {}; }
      if (e.type === 'stock' && e.eve > 0) for (const k of e.ing) add('ing', k);
      if (e.type === 'tier' && e.tier > 1) add('tier', e.tier);
      if (e.type === 'cook' && e.first) add('recipe', e.r);
      if ((e.type === 'pick' || e.type === 'buy') && e.first && e.o && e.o.k === 'util') add('tool', e.o.id);
      if (e.type === 'eveEnd' && e.pass) add('clear');
      if (e.type === 'serve') { add('serveAll'); const d = e.r || e.dish || e.order; if (!served[d]) { served[d] = 1; add('serveFirst', d); } }
    }
  } });
  r.L = L; return r;
}
function gap(r, keep) { const m = [6]; for (const s of r.L) if (keep(s.k)) m.push(s.t); m.push(r.min * 60); m.sort((a, b) => a - b); let g = 0; for (let i = 1; i < m.length; i++) g = Math.max(g, m[i] - m[i - 1]); return g; }
const base = k => ['recipe', 'tier', 'ing', 'tool', 'clear'].includes(k);
const V = { serveAll: k => base(k) || k === 'serveAll', serveFirst: k => base(k) || k === 'serveFirst', noServe: base };
if (require.main === module) {
  for (const [a, b] of spec) {
    const rows = []; for (let s = a; s <= b; s++) rows.push(run(s));
    const n = rows.length, m = rows.map(r => r.min).sort((x, y) => x - y), med = (m[(n - 1) >> 1] + m[n >> 1]) / 2;
    const out = Object.entries(V).map(([k, f]) => { const g = rows.map(r => gap(r, f)); return `${k} ${g.filter(x => x <= 45).length}/${n} (worst ${Math.max(...g).toFixed(0)}, median ${g.sort((x, y) => x - y)[n >> 1].toFixed(0)})`; });
    const fs = rows.map(r => r.firstServe);
    console.log(`seeds ${a}-${b}: median ${med.toFixed(2)} min (${m[0]}-${m[n - 1]}), won ${rows.filter(r => r.won).length}/${n}, first serve<=60 ${fs.filter(x => x <= 60).length}/${n} (median ${fs.sort((x, y) => x - y)[n >> 1].toFixed(0)} s)`);
    console.log('  ' + out.join(' | '));
    const sv = rows.map(r => r.L.filter(s => s.k === 'serveAll').length), sf = rows.map(r => r.L.filter(s => s.k === 'serveFirst').length);
    console.log(`  per run: serve-cooks ${(sv.reduce((x, y) => x + y) / n).toFixed(1)}, first-serve-of-dish-per-evening ${(sf.reduce((x, y) => x + y) / n).toFixed(1)}, other steps ${(rows.map(r => r.L.filter(s => base(s.k)).length).reduce((x, y) => x + y) / n).toFixed(1)}`);
  }
}
module.exports = { run, gap, V };
