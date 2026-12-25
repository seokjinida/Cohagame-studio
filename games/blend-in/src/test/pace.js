/* the novice plays the whole run inside the real page: its own set building, background reads, solver, clock and phase lengths. Time is the game's own clock.
 * node test/pace.js [runs=24]   reports time per spot, and the gaps between two eaten snacks, split by whether the player was seen in between */
const { open, SP, path } = require('./lib.js'), N = +process.argv[2] || 24, W = 4, med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; }, q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN; };
async function worker(w) {
  const { browser, page, errors } = await open(390, 844), out = []; await page.addScriptTag({ path: path.join(__dirname, 'players.js') });
  for (let s = w; s < N; s += W) out.push(await page.evaluate(seed => {
    const T = __test, g = T.g, r = BlendPlayers.rng(seed * 131 + 7), log = []; g.hold = false; T.goto('K1', false); g.belly = 0; g.spotted = 0; g.results = []; g.time = 0;
    const step = () => { const p = g.phase, sp = g.spot && g.spot.id; g.tick(.05); if (g.phase !== p) log.push([g.time, g.phase, sp, g.phase === 'eat' ? g.score.shown : 0, g.pieces]); };
    const st = { g, r, slides: 0, paints: 0, turns: 0, looks: [], get V() { return g.v; }, ice: () => { const id = g.spot.id; g.ice(); log.push([g.time, 'gaze', id, 0, 0]); }, wait: s => { for (let t = 0; t < s && g.phase === 'paint'; t += .05) step(); return g.phase === 'paint'; }, alive: () => g.phase === 'paint' && g.spot === cur && g.time < 1500 }; let cur = null;
    while (g.phase !== 'done' && g.time < 1500) { if (g.phase !== 'paint') { step(); continue; } cur = g.spot; BlendPlayers.PLAYERS.novice(st); }
    return { log, total: g.time, belly: g.belly, spotted: g.spotted, done: g.phase === 'done' };
  }, s + 1));
  await browser.close(); return { out, errors };
}
Promise.all(Array.from({ length: W }, (_, i) => worker(i))).then(R => {
  const runs = R.flatMap(r => r.out), ids = SP.SPOTS.map(s => s.id), per = {}, clean = [], dirty = [], back = []; ids.forEach(i => per[i] = { t: [], first: 0, seen: 0, shown: [], free: [] });
  for (const { log } of runs) { let last = 0, seen = 0, looks = {}; for (const [t, ph, id, shown] of log) {
    if (ph === 'caught') { seen++; looks[id] = 1; per[id].seen++; per[id].at = t; }
    if (ph === 'gaze' && per[id].at) { back.push(t - per[id].at); per[id].at = 0; }
    if (ph === 'eat') { per[id].t.push(t - last); if (!looks[id]) per[id].first++; per[id].shown.push(shown); (seen ? dirty : clean).push(t - last); (seen ? per[id].free : []).push(t - last); last = t; seen = 0; } } }
  console.log(`${runs.length} runs in the real page. finished ${runs.filter(r => r.done).length}, total median ${(med(runs.map(r => r.total)) / 60).toFixed(1)} min (${(Math.min(...runs.map(r => r.total)) / 60).toFixed(1)}-${(Math.max(...runs.map(r => r.total)) / 60).toFixed(1)}), belly median ${med(runs.map(r => r.belly))}/13, seen per run median ${med(runs.map(r => r.spotted))}`);
  for (const id of ids) { const p = per[id]; console.log(`  ${id}: median ${med(p.t).toFixed(0)}s, 90% under ${q(p.t, .9).toFixed(0)}s | first look ${(p.first / runs.length * 100).toFixed(0)}% | seen ${(p.seen / runs.length).toFixed(2)} per run | ends at median ${med(p.shown)}%`); }
  const g = (n, a) => console.log(`  ${n}: n ${a.length}, median ${med(a).toFixed(0)}s, 90% ${q(a, .9).toFixed(0)}s, longest ${Math.max(...a).toFixed(0)}s, over 45s: ${a.filter(x => x > 45).length}`);
  g('gap between snacks, never seen in between', clean); g('gap between snacks, seen at least once', dirty); g('from being seen to the next look', back);
  const e = R.flatMap(r => r.errors); console.log('errors', e.length ? e : 'none'); process.exit(e.length || runs.some(r => !r.done) ? 1 : 0);
});
