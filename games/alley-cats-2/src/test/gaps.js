// Strict meaningful-step gap report per seed batch, human novice model. Usage: node test/gaps.js [batches]  e.g. "1-20,21-40"
// Strict steps: a cat moved in (cat), first piece / toy / snack of a kind (furn), a taste type opened (type), a worker slot
// opened (slot), an area opened (gate), a stash shown (stash), a boss condition met (boss-*). Not counted: first item, a cat
// starting to come, hearts, wish reactions, worker deliveries.
// Pass: every batch has gap <= 45 s in >= 18/20 seeds, median 9.5–12.5 min, all done.
const { runHuman } = require('./human.js');
const strict = w => w === 'cat' || w === 'furn' || w === 'type' || w === 'slot' || w === 'gate' || w === 'stash' || w.startsWith('boss-');
function gap(log, end) { const m = [0]; for (const l of log) { if (/^\s/.test(l)) continue; const [t, w] = l.split(' '); if (strict(w)) m.push(+t); } m.push(end); m.sort((a, b) => a - b); let g = 0, at = 0; for (let i = 1; i < m.length; i++) if (m[i] - m[i - 1] > g) { g = m[i] - m[i - 1]; at = m[i - 1]; } return { g, at }; }
const spec = (process.argv[2] || '1-20,21-40,41-60,61-80,81-100,101-120').split(',').map(s => s.split('-').map(Number));
let ok = true; const all = [];
for (const [a, b] of spec) {
  const rows = []; for (let s = a; s <= b; s++) rows.push(runHuman(s));
  const n = rows.length, mins = rows.map(r => r.min).sort((x, y) => x - y), med = n % 2 ? mins[n >> 1] : (mins[n / 2 - 1] + mins[n / 2]) / 2;
  const gs = rows.map(r => gap(r.log, r.min * 60 - 8)), c45 = gs.filter(x => x.g <= 45).length, first = rows.filter(r => r.firstCat <= 60).length;
  console.log(`seeds ${a}-${b}: median ${med.toFixed(2)} min (${mins[0]}-${mins[n - 1]}), done ${rows.filter(r => r.done).length}/${n}, first cat<=60s ${first}/${n}, strict gap<=45s ${c45}/${n} (worst ${Math.max(...gs.map(x => x.g)).toFixed(0)}s)`);
  rows.forEach((r, i) => { if (gs[i].g > 45) console.log(`  seed ${r.seed}: gap ${gs[i].g.toFixed(0)}s after ${gs[i].at.toFixed(0)}s`); });
  if (c45 < Math.ceil(n * 0.9) || med < 9.5 || med > 12.5 || rows.some(r => !r.done)) ok = false;
  all.push(...rows);
}
const cnt = {}; for (const r of all) for (const l of r.log) { if (/^\s/.test(l)) continue; const k = l.split(' ')[1].replace(/^boss-.*/, 'boss'); cnt[k] = (cnt[k] || 0) + 1; }
console.log('events/game: ' + Object.entries(cnt).map(([k, v]) => k + ' ' + (v / all.length).toFixed(1)).join(', '));
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
