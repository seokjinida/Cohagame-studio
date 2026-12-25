/* the comparison bots on the first look of the 17 places one compares and the 3 looks of the feast: how often is the first look passed?
 * node test/bots.js [tries=200] */
const { S, LOOKS, load, solve, spread } = require('./lib.js'), P = require('./players.js'), WHO = ['novice', 'keen', 'clumsy', 'random', 'stay', 'oneStance', 'alwaysLying', 'meterOnly', 'skilled', 'waiting'];
if (process.argv[2] === '-') {
  const N = +process.argv[3], { createGame } = require('../parts/game.js'), out = {};
  for (const id of process.argv[4].split(',')) { const V = load(390, [id])[id]; solve(V); out[id] = {}; for (const who of WHO) { const M = { novice: N, random: N, oneStance: N / 2, alwaysLying: N / 2, stay: 4, waiting: 1 }[who] || N / 4; let n = 0, skip = !V.spot.turn && (who === 'alwaysLying' || who === 'oneStance'); for (let s = 0; s < M && !skip; s++) {
    const g = createGame({ view: () => V, blind: who !== 'novice' }), r = P.rng(s * 977 + id.charCodeAt(0) * 31 + id.charCodeAt(1)); let first = null; g.run = Object.assign(g.fresh(), { room: V.spot.room }); g.goto(V.spot.id, V.i); while (g.phase !== 'paint') g.tick(.05);
    const st = { g, r, V, person: r.log(1, .13), slides: 0, ice: () => { g.ice(); }, alive: () => g.phase === 'paint', wait: t => { for (let q = 0; q < t && g.phase === 'paint'; q += .05) g.tick(.05); return g.phase === 'paint'; } }; P.PLAYERS[who](st); if (g.verdict) n++;
  } out[id][who] = skip ? null : n / M * 100; } } process.send(out, () => process.exit(0)); return;
}
(async () => {
  const N = +process.argv[2] || 200, ids = LOOKS.filter(l => !l.spot.teach).map(l => l.id), R = Object.assign({}, ...await spread(__filename, Array.from({ length: 10 }, (_, i) => ['-', N, ids.filter((_, k) => k % 10 === i).join()]))), bad = []; const ok = (c, t) => { if (!c) bad.push(t); };
  console.log('look '.padEnd(6) + WHO.map(w => w.slice(0, 9).padStart(10)).join('')); for (const id of ids) console.log(id.padEnd(6) + WHO.map(w => (R[id][w] === null ? '-' : R[id][w].toFixed(1)).padStart(10)).join('')); const mean = w => { const a = ids.map(i => R[i][w]).filter(v => v !== null); return a.reduce((x, y) => x + y, 0) / a.length; }; console.log('mean'.padEnd(6) + WHO.map(w => mean(w).toFixed(1).padStart(10)).join(''));
  ok(mean('novice') >= 60 && mean('novice') <= 75, 'novice mean 60-75'); for (const id of ids) { const r = R[id]; ok(r.novice >= 50 && r.novice <= 85, `novice ${id} 50-85: ${r.novice}`); ok(r.random <= 15, `random ${id} <= 15: ${r.random}`); ok(r.stay === 0, 'stay ' + id); ok(r.meterOnly <= r.novice / 3, `meterOnly ${id} <= novice/3: ${r.meterOnly}`); ok(r.skilled >= 95, `skilled ${id} >= 95: ${r.skilled}`); ok(r.waiting === 0, 'waiting ' + id); if ('C2 C3 C5 S2 S4 S5 T2'.split(' ').includes(id)) ok(r.oneStance === 0, `one stance ${id}: ${r.oneStance}`); if ('C4 S3 T1 T3'.split(' ').includes(id)) ok(r.alwaysLying === 0, `always lying ${id}: ${r.alwaysLying}`); }
  ok(mean('random') <= 5, 'random mean <= 5'); ok(mean('meterOnly') <= 10, 'meter only mean <= 10'); console.log(bad.length ? 'outside the range:\n  ' + bad.join('\n  ') : 'all in range'); process.exit(bad.length ? 1 : 0);
})();
