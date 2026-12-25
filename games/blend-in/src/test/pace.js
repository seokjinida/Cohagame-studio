/* the novice plays the whole run inside the real page: its own rendering of the sets, background reads, clock and phases. Seeds from 201: not used anywhere else.
 * node test/pace.js [runs=8] */
const { open, SP, path } = require('./lib.js'), { report } = require('./stats.js'), N = +process.argv[2] || 8, W = 4;
(async () => {
  const R = await Promise.all(Array.from({ length: W }, async (_, w) => {
    const { browser, page, errors } = await open(390, 844), out = []; for (const f of ['solver.js', 'players.js']) await page.addScriptTag({ path: path.join(__dirname, f) });
    for (let s = w; s < N; s += W) out.push(await page.evaluate(seed => { const T = __test, g = T.g, V = new Map(); T.save.data.run = null; document.getElementById('title').classList.remove('on'); return BlendPlayers.wholeRun(g, seed, 'novice', dt => g.tick(dt), g => { const k = g.spot.id + g.look, v = g.v; if (!V.has(k)) { const s = BlendSolver.makeSolver(v.bg, v.body, v.geo, !!g.spot.turn); s.step(); V.set(k, s); } return { bg: v.bg, body: v.body, geo: v.geo, solver: V.get(k) }; }); }, 201 + s));
    await browser.close(); return { out, errors };
  })); const e = R.flatMap(r => r.errors), r = report(R.flatMap(r => r.out), SP.LOOKS.map(l => l.id), 'novice in the real page'); console.log(r.text); console.log('errors', e.length ? e : 'none'); process.exit(e.length || !R.every(q => q.out.every(o => o.done)) ? 1 : 0);
})();
