/* 120 whole runs of the novice in Node on the baked backgrounds. Seeds 61-120 are never used for tuning.
 * node test/runs.js [player] [from-to] */
const { SP, load, solve, spread } = require('./lib.js'), P = require('./players.js'), { report, med, measure } = require('./stats.js');
if (process.argv[2] === '-') {
  const who = process.argv[3], V = load(390), out = [], { createGame } = require('../parts/game.js'), key = (s, l) => s.id === 'T' ? 'T' + (l + 1) : s.id;
  for (const s of process.argv[4].split(',')) { const g = createGame({ view: (sp, l) => V[key(sp, l)] }); out.push(P.wholeRun(g, +s, who, dt => g.tick(dt), g => { const v = V[key(g.spot, g.look)]; solve(v); return v; })); }
  process.send(out, () => process.exit(0)); return;
}
module.exports = (who, seeds) => { const k = Math.ceil(seeds.length / 4); return spread(__filename, [0, 1, 2, 3].map(i => ['-', who, seeds.slice(i * k, i * k + k).join()]).filter(j => j[2])).then(r => r.flat()); };
if (require.main === module) (async () => {
  const who = process.argv[2] || 'novice', [a, b] = (process.argv[3] || '1-120').split('-').map(Number), seeds = Array.from({ length: b - a + 1 }, (_, i) => a + i), R = await module.exports(who, seeds), ids = SP.LOOKS.map(l => l.id); let bad = 0;
  const half = seeds.map((s, i) => [s, R[i]]); for (const [n, l] of [['seeds to 60', half.filter(q => q[0] <= 60)], ['held-out seeds 61+', half.filter(q => q[0] > 60)]]) if (l.length) { const r = report(l.map(q => q[1]), ids, `${who}, ${n}`); console.log(r.text); bad += r.bad.length; }
  for (let i = 0; i < R.length; i += 20) { const M = R.slice(i, i + 20).map(measure), m = med(M.map(q => q.time)) / 60; if (m < 9.5 || m > 12.5) bad++; console.log(`  batch ${seeds[i]}-${seeds[Math.min(i + 19, R.length - 1)]}: median ${m.toFixed(1)} min, longest gap 45 s or less: ${M.filter(q => q.max <= 45).length}/${M.length}`); }
  console.log(bad ? bad + ' outside the range' : 'all in range'); process.exit(bad ? 1 : 0);
})();
