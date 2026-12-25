/* the meter against the real screen: canvas readback at device ratios 1, 2, 3 and a composed page screenshot.
 * Also: 90% verdicts are the same on every ratio, reads per spot, and press-to-change time on an idle page. */
const { open, SP, TMP, path, fs, S } = require('./lib.js'), { execFileSync } = require('child_process');
const N = 24; let bad = 0; const ok = (c, n, v) => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}: ${v}`); };
async function ratio(dpr) {
  const { browser, page, errors } = await open(390, 844, dpr || 1), rows = [];
  if (dpr) for (const s of SP.SPOTS) {
    const r = await page.evaluate(([id, N]) => {
      const T = __test, out = []; T.goto(id, true); const a = T.answer(), G = T.geo(), turn = T.g.spot.turn; let z = 7; const rnd = () => (z = z * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < N; i++) {            // from exact to far off, both poses, some with a wrong or missing colour, some turned after painting
        const k = i / N, pose = turn && i % 4 === 3 ? 1 - a.pose : a.pose, c = T.S.clampPos(G, pose, a.x + (rnd() - .5) * 90 * k, a.y + (rnd() - .5) * 120 * k), Q = a.paints.map(p => T.S.stamp(p, i % 8 === 7 ? pose : a.pose)); if (i % 5 === 4) Q[i % 3] = i % 2 ? null : Q[(i + 1) % 3]; T.setPaint(Q, c, pose); out.push([T.g.score.value, T.g.score.shown, T.readScreen()]); } return out; }, [s.id, N]);
    rows.push({ id: s.id, r });
  }
  const shot = [];
  if (dpr === 1) for (const s of SP.SPOTS) {     // what is really on the page, eyes, strand and guide lines hidden
    await page.evaluate(id => { const T = __test; T.goto(id, true); const a = T.answer(); T.setPaint(a.paints, { x: a.x + (a.pose ? 9 : 0), y: a.y + (a.pose ? 0 : 12) }, a.pose); document.getElementById('ov').style.visibility = 'hidden'; document.getElementById('seen').style.display = 'none'; document.getElementById('hint').style.display = 'none'; document.getElementById('say').style.display = 'none'; T.speed(0); }, s.id);
    await page.waitForTimeout(700); const f = path.join(TMP, `m-${s.id}.png`); await page.screenshot({ path: f });
    const raw = execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nsys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGB").tobytes())', f], { maxBuffer: 1e8 });
    const q = await page.evaluate(() => ({ v: __test.g.score.value, c: __test.g.pos, pose: __test.g.pose, top: __test.layout.TOP, w: __test.layout.W, bodyH: __test.layout.bodyH, bg: __test.exportBg() })), body = S.makeBody(q.bodyH), bg = Buffer.from(q.bg.rgb, 'base64'), c = body.cells[q.pose].fine; let sum = 0;
    for (let i = 0; i < c.n; i++) { const x = q.c.x + c.x[i], y = q.c.y + c.y[i], a = ((y + q.top) * q.w + x) * 3, b = (y * q.w + x) * 3; sum += S.cellScore(S.dist(S.lab(raw[a], raw[a + 1], raw[a + 2]), S.lab(bg[b], bg[b + 1], bg[b + 2]))); }
    shot.push([s.id, q.v, sum / c.n * 100]); await page.evaluate(() => { __test.speed(1); document.getElementById('ov').style.visibility = ''; });
  }
  if (dpr === 0) { const cdp = await page.context().newCDPSession(page); await page.evaluate(() => { __test.goto('L4', true); __test.g.hold = true; __test.stats.latency.length = 0; }); await page.waitForTimeout(1500);
    for (let i = 0; i < 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 40 + i * 3, y: 300 + i * 9 }] }); await page.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500); } const lat = (await page.evaluate(() => __test.stats.latency)).sort((a, b) => a - b); await browser.close(); return lat; }
  const reads = await page.evaluate(() => { const T = __test; const n = T.stats.reads; T.goto('C5', true); const a = T.stats.reads - n; T.g.pick(20, 300); T.g.apply(0, 200, 200); T.g.slide(200, 300); T.g.slideEnd(); T.g.turn(); return [a, T.stats.reads - n - a, T.stats.readMs]; });
  await browser.close(); return { rows, shot, reads, errors };
}
(async () => {
  const [a, b, c] = await Promise.all([ratio(1), ratio(2), ratio(3)]), lat = await ratio(0);
  [a, b, c].forEach((q, d) => { for (const { id, r } of q.rows) { const m = Math.max(...r.map(z => Math.abs(z[0] - z[2]))); ok(m <= 2, `ratio ${d + 1} ${id}: largest gap, meter vs canvas readback, ${N} states`, m.toFixed(2) + '%p'); } });
  let flips = 0, n = 0, gap = 0; a.rows.forEach((q, i) => q.r.forEach((z, j) => { const v = [z, b.rows[i].r[j], c.rows[i].r[j]]; n++; gap = Math.max(gap, Math.max(...v.map(k => k[0])) - Math.min(...v.map(k => k[0]))); if (new Set(v.map(k => k[1] >= 90)).size > 1) flips++; }));
  ok(gap <= 1.5, 'the same state on ratios 1, 2, 3 (a state right at 90 can fall on either side)', `${flips} verdicts differ of ${n}, largest spread ${gap.toFixed(2)}%p`);
  for (const [id, v, s] of a.shot) ok(Math.abs(v - s) <= 2, `${id}: meter vs page screenshot`, `${v.toFixed(1)} vs ${s.toFixed(1)}`);
  ok(a.reads[0] === 1 && a.reads[1] === 0, 'background reads: one per view, none while painting', JSON.stringify(a.reads.slice(0, 2)) + ' | ms on software GL ' + a.reads[2] + ' | ratio 2: ' + b.reads[2]);
  ok(lat[Math.floor(lat.length * .9)] <= 100, 'press reaching the page to first drawn change', `median ${lat[lat.length >> 1].toFixed(0)}ms, max ${lat[lat.length - 1].toFixed(0)}ms`);
  ok(![a, b, c].some(q => q.errors.length), 'console errors', JSON.stringify([a.errors, b.errors, c.errors])); process.exit(bad ? 1 : 0);
})();
