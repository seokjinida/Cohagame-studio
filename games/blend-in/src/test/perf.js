/* cost of a frame and of reading the background, for every look, at 390x844 dpr 2. Script time only; the graphics here are software. node test/perf.js [cpu slowdown] */
const { open, LOOKS } = require('./lib.js'), q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN; }, f = v => v.toFixed(1);
(async () => {
  const slow = +process.argv[2] || 1, { browser, ctx, page, errors } = await open(390, 844, 2), ev = (f, a) => page.evaluate(f, a), cdp = await ctx.newCDPSession(page), rows = []; if (slow > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  for (const l of LOOKS) {
    await ev(([i, look]) => { __test.stats.cpu = []; __test.goto(i, false, { belly: 2, feast: look }); __test.g.hold = true; }, [l.id, l.i]); await page.waitForFunction(() => __test.g.phase === 'paint', null, { timeout: 60000 }); const a = await ev(() => { const o = __test.perf(); o.arrive = __test.stats.cpu; __test.stats.cpu = []; return o; });
    const b = await ev(async () => { const g = __test.g, x = g.pos.x, y = g.pos.y; for (let i = 0; i < 30; i++) { g.slide(x + (i % 10), y - (i % 7)); await new Promise(requestAnimationFrame); } g.slideEnd(); const o = __test.perf(); o.slide = __test.stats.cpu; return o; }); rows.push({ id: l.id, ...a, ...b, read: a.read });
  }
  const m = k => Math.max(...rows.map(r => r[k])), at = k => rows.find(r => r[k] === m(k)).id, sl = rows.flatMap(r => r.slide), ar = rows.flatMap(r => r.arrive);
  console.log(`most draw calls ${m('calls')} (${at('calls')}), triangles ${m('tris')} (${at('tris')}), textures ${m('tex')}, geometries ${m('geos')}`);
  console.log(`script per frame while sliding: median ${f(q(sl, .5))}, 95% ${f(q(sl, .95))} ms; while arriving (set built and read in slices): median ${f(q(ar, .5))}, 95% ${f(q(ar, .95))}, longest ${f(Math.max(...ar))} ms`);
  console.log(`building and reading one picture, all slices together: median ${f(q(rows.map(r => r.read.ms), .5))}, most ${f(Math.max(...rows.map(r => r.read.ms)))} ms; longest slice in one frame: median ${f(q(rows.map(r => r.read.worst), .5))}, most ${f(Math.max(...rows.map(r => r.read.worst)))} ms (${rows.reduce((x, r) => r.read.worst > x.read.worst ? r : x).id})`);
  console.log('all read before the player may act:', rows.every(r => r.read.ready)); console.log('errors', errors.length ? errors : 'none'); await browser.close(); process.exit(m('calls') > 110 || m('tris') > 60000 || m('tex') > 40 || errors.length ? 1 : 0);
})();
