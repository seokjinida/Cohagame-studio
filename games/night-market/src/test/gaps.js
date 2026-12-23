// Strict meaningful-step gaps and run length per seed batch (human novice model), plus the policy comparison table.
// Usage: node test/gaps.js [batches]   e.g. "1-20,21-40" (default 1-120 in batches of 20).  NO_BOTS=1 skips the comparison.
// Strict steps (human.js marks): serve (customers served, once per cook), recipe (a recipe first made), type (a new
// ingredient or tool type acquired; the 4 starting ingredients do not count), tier (a new recipe tier opened), clear (an
// evening cleared). Routine spins, cleared leftovers and arrivals do not count. No hint or helper exists only for this metric.
// Pass per batch: gap <= 45 s in >= 18/20, median 9.5–12.5 min, first cook + serve <= 60 s in >= 19/20.
// Also reported: the same gap with serves excluded (not a pass criterion), swaps that changed what cooks, decisions per minute.
const { runHuman, gapOf, S } = require('./human.js');
const C = S.CFG;
const spec = (process.argv[2] || '1-20,21-40,41-60,61-80,81-100,101-120').split(',').map(s => s.split('-').map(Number));
const med = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const gapNoServe = r => gapOf({ log: r.log.filter(l => !/ serve$/.test(l)), min: r.min });
let ok = true; const all = [];
console.log('batch      | median min | gap<=45s | gap<=45s w/o serves (median) | first serve<=60s | novice won | worst gap');
for (const [a, b] of spec) {
  const rows = []; for (let s = a; s <= b; s++) rows.push(runHuman(s));
  const n = rows.length, m = med(rows.map(r => r.min)), gs = rows.map(gapOf), c45 = gs.filter(x => x.g <= 45).length;
  const ns = rows.map(gapNoServe), n45 = ns.filter(x => x.g <= 45).length;
  const first = rows.filter(r => r.firstServe <= 60).length, won = rows.filter(r => r.won).length;
  console.log(`${(a + '-' + b).padEnd(10)} | ${m.toFixed(2).padStart(10)} | ${(c45 + '/' + n).padStart(8)} | ${(n45 + '/' + n + ' (' + med(ns.map(x => x.g)).toFixed(0) + ' s)').padStart(28)} | ${(first + '/' + n).padStart(16)} | ${(won + '/' + n).padStart(10)} | ${Math.max(...gs.map(x => x.g)).toFixed(0)} s`);
  rows.forEach((r, i) => { if (gs[i].g > 45) console.log(`  seed ${r.seed}: gap ${gs[i].g.toFixed(0)} s after ${gs[i].at.toFixed(0)} s`); });
  if (c45 < Math.ceil(n * 0.9) || m < 9.5 || m > 12.5 || first < Math.ceil(n * 0.95)) ok = false;
  all.push(...rows);
}
const cnt = {}; for (const r of all) for (const l of r.log) { const k = l.split(' ')[1]; cnt[k] = (cnt[k] || 0) + 1; }
console.log('strict steps per run: ' + Object.entries(cnt).map(([k, v]) => k + ' ' + (v / all.length).toFixed(1)).join(', '));
const mins = all.reduce((x, r) => x + r.min, 0), D = k => (all.reduce((x, r) => x + r.dec[k], 0) / mins).toFixed(2);
const sw = all.reduce((x, r) => x + r.dec.swap, 0), ch = all.reduce((x, r) => x + r.dec.changed, 0);
console.log(`novice per minute: board decisions (swap or cook) ${D('look')}, swaps ${D('swap')}, re-rolls ${D('respin')}, picks ${D('pick')}, shop actions ${D('shop')}; swaps that changed what cooks ${ch}/${sw} (${(ch / Math.max(1, sw) * 100).toFixed(0)}%)`);
if (!process.env.NO_BOTS) {
  const seeds = all.map(r => r.seed);
  const pass = rows => C.eve.map((_, i) => { const r = rows.filter(x => x.eveLog.some(e => e.eve === i)); return r.length ? `${r.filter(x => x.eveLog.find(e => e.eve === i).pass).length}/${r.length}` : '-'; }).join(' ');
  const t4 = rows => { const r6 = rows.filter(r => r.eveLog.length >= 6); return `${r6.filter(r => r.made.pocha).length}/${r6.length}`; };
  const pol = { 'novice': all, 'spin+cook only': seeds.map(s => runHuman(s, { pick: 'skip', swap: 'none' })), 'random picks': seeds.map(s => runHuman(s, { pick: 'random' })), 'random swaps': seeds.map(s => runHuman(s, { swap: 'random' })), 'smart picks+swaps': seeds.map(s => runHuman(s, { pick: 'smart', swap: 'smart' })) };
  console.log(`policy (same human timing, ${seeds.length} seeds) | won | evening pass (reached) | tier-4 made (runs reaching evening 6) | ♥ at 5 min`);
  for (const k in pol) console.log(`  ${k.padEnd(18)} | ${pol[k].filter(r => r.won).length} | ${pass(pol[k])} | ${t4(pol[k])} | ${med(pol[k].map(r => r.at5.rep))}`);
  const sm = seeds.filter(s => S.runBot('smart', s).phase === 'won').length, rd = seeds.filter(s => S.runBot('random', s).phase === 'won').length;
  console.log(`game bots: smart ${sm}/${seeds.length}, random (picks and swaps) ${rd}/${seeds.length}`);
  const wn = all.filter(r => r.won).length;
  // the same bars as sim.test P4/P5: random picks below 0.9 of the novice's wins, random swaps below 0.7
  if (sm <= rd * 2 || pol['random picks'].filter(r => r.won).length >= wn * 0.9 || pol['random swaps'].filter(r => r.won).length >= wn * 0.7) ok = false;
}
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
