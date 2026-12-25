/* the bar against the picture read back from the screen: every look, both poses, on and off the right place, at 390x844 (dpr 1, 2, 3) and 360x640 (dpr 1).
 * Also: after 얼음! not one pixel differs from the picture without the body, and the background is read once per look. */
const { open, LOOKS } = require('./lib.js');
Promise.all([[390, 844, 1], [390, 844, 2], [390, 844, 3], [360, 640, 1]].map(async ([w, h, d]) => {
  const { browser, page, errors } = await open(w, h, d), out = []; await page.evaluate(() => __test.prCap(3)); await page.waitForTimeout(400);
  for (const l of LOOKS) out.push(await page.evaluate(id => {
    const T = __test, { S, g } = T; T.goto(id, true); const reads = T.stats.reads, a = T.answer(), rows = [], go = (z, x, y, soak) => { const c = S.clampPos(T.geo(), z, x, y), P = soak || S.soakAll(g.v.bg, T.body(), z, c.x, c.y, 'fine').paints; T.setPaint(P, c, z); rows.push([g.score.value, T.readScreen(), c.x + ',' + c.y]); return P; };
    const P = go(a.pose, a.x, a.y); for (const [i, j] of [[4, 3], [-7, 5], [12, -10], [0, 22]]) go(a.pose, a.x + i, a.y + j, P); if (g.spot.turn) go(1 - a.pose, a.x, a.y); const s = T.geo().start; go(0, s.x, s.y);
    T.setPaint(P, a, a.pose); const shown = g.score.shown; g.ice(); const pass = g.verdict; for (let k = 0; k < 12; k++) { g.tick(.05); } return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { r({ id, rows, shown, pass, ghost: T.ghost(), reads: T.stats.reads - reads, ms: T.stats.readMs.at(-1) }); })));
  }, l.id));
  await browser.close(); return { n: `${w}x${h} @${d}`, out, errors };
})).then(R => {
  let bad = 0; const base = R[0].out; for (const r of R) { const d = r.out.flatMap(o => o.rows.map(q => [Math.abs(q[0] - q[1]), o.id])), m = d.reduce((a, b) => b[0] > a[0] ? b : a), g = r.out.filter(o => o.ghost || !o.pass || o.reads), flip = r.out.filter((o, i) => R.indexOf(r) < 3 && o.rows.some((q, j) => q[2] === base[i].rows[j][2] && q[0] >= 90 !== base[i].rows[j][0] >= 90 && Math.abs(base[i].rows[j][0] - 90) > 1)); if (m[0] > 2 || g.length || r.errors.length || flip.length) bad++;
    console.log(`${r.n}: ${d.length} pictures, worst difference ${m[0].toFixed(2)} %p (${m[1]}); after 얼음! pixels left over: ${r.out.reduce((a, o) => a + o.ghost, 0)}; answers ${Math.min(...r.out.map(o => o.shown))}-${Math.max(...r.out.map(o => o.shown))}%; read ${Math.min(...r.out.map(o => o.ms))}-${Math.max(...r.out.map(o => o.ms))} ms${g.length ? ' BAD ' + g.map(o => o.id + ':' + [o.ghost, o.pass, o.reads]).join(' ') : ''}${flip.length ? ' FLIP ' + flip.map(o => o.id + JSON.stringify([o.rows, base.find(b => b.id === o.id).rows])) : ''}`, r.errors); }
  console.log(bad ? 'FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
});
