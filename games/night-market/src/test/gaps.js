// Strict meaningful-step gaps and run length per seed batch (human novice model), plus the bot comparison table.
// Usage: node test/gaps.js [batches]   e.g. "1-20,21-40" (default 1-120 in batches of 20)
// Strict steps (human.js marks): serve (a customer served, once per cook), recipe (a recipe first made), type (a new ingredient
// or tool type acquired), tier (a new recipe tier opened), clear (an evening cleared). Routine spins, coins, sells, a customer
// arriving and picks of a kind already owned do not count. No hint or helper exists only for this metric.
// Pass per batch: gap <= 45 s in >= 18/20, median 9.5–12.5 min, first cook + serve <= 60 s in >= 19/20.
const { runHuman, gapOf, S } = require('./human.js');
const spec = (process.argv[2] || '1-20,21-40,41-60,61-80,81-100,101-120').split(',').map(s => s.split('-').map(Number));
const med = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
let ok = true; const all = [];
console.log('batch      | median min | gap<=45s | first serve<=60s | novice won | worst gap');
for (const [a, b] of spec) {
  const rows = []; for (let s = a; s <= b; s++) rows.push(runHuman(s));
  const n = rows.length, m = med(rows.map(r => r.min)), gs = rows.map(gapOf), c45 = gs.filter(x => x.g <= 45).length;
  const first = rows.filter(r => r.firstServe <= 60).length, won = rows.filter(r => r.won).length;
  console.log(`${(a + '-' + b).padEnd(10)} | ${m.toFixed(2).padStart(10)} | ${(c45 + '/' + n).padStart(8)} | ${(first + '/' + n).padStart(16)} | ${(won + '/' + n).padStart(10)} | ${Math.max(...gs.map(x => x.g)).toFixed(0)} s`);
  rows.forEach((r, i) => { if (gs[i].g > 45) console.log(`  seed ${r.seed}: gap ${gs[i].g.toFixed(0)} s after ${gs[i].at.toFixed(0)} s`); });
  if (c45 < Math.ceil(n * 0.9) || m < 9.5 || m > 12.5 || first < Math.ceil(n * 0.95)) ok = false;
  all.push(...rows);
}
const cnt = {}; for (const r of all) for (const l of r.log) { const k = l.split(' ')[1]; cnt[k] = (cnt[k] || 0) + 1; }
console.log('strict steps per run: ' + Object.entries(cnt).map(([k, v]) => k + ' ' + (v / all.length).toFixed(1)).join(', '));
const fails = {}; for (const r of all) if (!r.won) { const k = 'evening ' + (r.fail ? r.fail.eve + 1 : '?'); fails[k] = (fails[k] || 0) + 1; }
console.log('novice losses (evening where the last lantern went out): ' + Object.entries(fails).sort().map(([k, v]) => k + ' ' + v).join(', '));
// bots over the same seeds
if (!process.env.NO_BOTS) {
  const seeds = all.map(r => r.seed), wr = k => seeds.filter(s => S.runBot(k, s).phase === 'won').length;
  const sm = wr('smart'), rd = wr('random');
  const rp = seeds.map(s => runHuman(s, { pick: 'random' }));
  const at5 = rows => med(rows.map(r => r.at5.rep));
  console.log(`bots (${seeds.length} seeds): smart win ${sm}, random win ${rd}; novice win ${all.filter(r => r.won).length}, novice with random picks win ${rp.filter(r => r.won).length}`);
  console.log(`first 5 min, median reputation: novice ${at5(all)}, novice with random picks ${at5(rp)}`);
  if (sm <= rd * 2 || rp.filter(r => r.won).length >= all.filter(r => r.won).length) ok = false;
}
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
