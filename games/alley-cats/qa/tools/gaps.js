// QA strict gap analysis for alley-cats (independent of src/test/gaps.js).
// Usage (from repo root): node games/alley-cats/qa/tools/gaps.js [batches]   e.g. "1-20,21-40,41-60,61-80,81-100,101-120"
// Strict meaningful steps (QA definition): cat moved in ('cat'), first of a furniture type ('furn'), gate ('gate'),
// stash shown ('stash'), boss condition met ('boss-*'). NOT counted: wish reactions, "cat starts coming", gifts.
// Also reported: strict + first-of-item ('item'), builder definition (everything), strict without stash (stash fires on a fixed
// 35 s timer after each arrival, so it is checked separately), cats+gates only. Plus the arrival-to-arrival interval distribution.
const H = require('path').resolve(__dirname, '../../src/test') + '/';
const { runHuman } = require(H + 'human.js');
const kindOf = l => l.split(' ')[1];
function gaps(log, end, keep) {
  const m = [0]; for (const l of log) { if (/^\s/.test(l)) continue; const [t, w] = l.split(' '); if (keep(w)) m.push(+t); }
  m.push(end); m.sort((a, b) => a - b); let g = 0, at = 0;
  for (let i = 1; i < m.length; i++) if (m[i] - m[i - 1] > g) { g = m[i] - m[i - 1]; at = m[i - 1]; }
  return { g, at };
}
const isBoss = w => w.startsWith('boss-');
const DEF = {
  builder: w => true,
  strict: w => w === 'cat' || w === 'furn' || w === 'gate' || w === 'stash' || isBoss(w),
  strictItem: w => w === 'cat' || w === 'furn' || w === 'gate' || w === 'stash' || isBoss(w) || w === 'item',
  strictNoStash: w => w === 'cat' || w === 'furn' || w === 'gate' || isBoss(w),
  catsGates: w => w === 'cat' || w === 'gate',
};
const spec = (process.argv[2] || '1-20,21-40,41-60,61-80,81-100,101-120').split(',').map(s => s.split('-').map(Number));
const all = [];
for (const [a, b] of spec) {
  const rows = []; for (let s = a; s <= b; s++) rows.push(runHuman(s));
  const n = rows.length, mins = rows.map(r => r.min).sort((x, y) => x - y), med = n % 2 ? mins[n >> 1] : (mins[n / 2 - 1] + mins[n / 2]) / 2;
  const end = r => r.min * 60 - 8, res = {};
  for (const k in DEF) res[k] = rows.map(r => gaps(r.log, end(r), DEF[k]));
  const c = (arr, lim) => arr.filter(x => x.g <= lim).length, worst = arr => Math.max(...arr.map(x => x.g)).toFixed(0);
  const cnt = {}; for (const r of rows) for (const l of r.log) { if (/^\s/.test(l)) continue; const k = kindOf(l).replace(/^boss-.*/, 'boss'); cnt[k] = (cnt[k] || 0) + 1; }
  console.log(`seeds ${a}-${b}: median ${med.toFixed(2)} min (${mins[0]}-${mins[n - 1]}), done ${rows.filter(r => r.done).length}/${n}, first cat<=60s ${rows.filter(r => r.firstCat <= 60).length}/${n}`);
  for (const k in DEF) console.log(`  ${k.padEnd(10)} <=45s ${c(res[k], 45)}/${n}  <=60s ${c(res[k], 60)}/${n}  worst ${worst(res[k])}s`);
  console.log('  events/game: ' + Object.entries(cnt).map(([k, v]) => k + ' ' + (v / n).toFixed(1)).join(', '));
  const over = rows.map((r, i) => [r.seed, res.strict[i]]).filter(([, x]) => x.g > 45);
  if (over.length) console.log('  strict >45s: ' + over.map(([s, x]) => `seed ${s} ${x.g.toFixed(0)}s@${x.at.toFixed(0)}s`).join('; '));
  const iv = []; for (const r of rows) { let p = 0; for (const l of r.log) { const [t, w] = l.split(' '); if (w === 'cat') { iv.push(+t - p); p = +t; } } }
  iv.sort((x, y) => x - y); console.log(`  arrival intervals: median ${iv[iv.length >> 1].toFixed(0)}s, p90 ${iv[Math.floor(iv.length * 0.9)].toFixed(0)}s, >60s ${iv.filter(x => x > 60).length}/${iv.length}`);
  all.push({ a, b, rows, res });
}
// where do the strict gaps fall (phase), pooled
const phase = { '0-120': 0, '120-300': 0, '300-480': 0, '480+': 0 };
for (const B of all) B.res.strict.forEach(x => { if (x.g > 45) { const t = x.at; phase[t < 120 ? '0-120' : t < 300 ? '120-300' : t < 480 ? '300-480' : '480+']++; } });
console.log('strict >45s gap start phase (all seeds): ' + JSON.stringify(phase));
if (process.env.SAMPLE) { const r = runHuman(+process.env.SAMPLE); console.log(r.log.join(' | ')); }
