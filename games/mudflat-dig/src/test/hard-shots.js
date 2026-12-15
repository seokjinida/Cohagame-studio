// First-tide hardness shots (D-016): the same hoe on sand (동죽) and mud (바지락), plus a big hole, caught mid-dig.
// Real CDP touch at 390x844, DPR 2. Usage: LIBS=... node test/hard-shots.js [outDir]
const path = require('path'), fs = require('fs');
const H = require('./harness');
const OUT = process.argv[2] || path.join(__dirname, '..', '..', 'art', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await page.evaluate(fn, arg); if (v) return v; await sleep(30); } return null; }
async function digShot(page, seed, pick, name) {
  await page.evaluate(s => { __qa.reset(s, null, { live: true, skipEbb: true }); }, seed);
  const s = await page.evaluate(pick); if (!s) return null;
  await page.evaluate(([x, z]) => __qa.setPos(x, z - 1.6), [s.x, s.z]);
  let q = null, prev = null; for (let i = 0; i < 40; i++) { await sleep(150); q = (await page.evaluate(() => __qa.spots())).find(v => v.id === s.id); if (prev && Math.hypot(q.sx - prev.sx, q.sy - prev.sy) < 1.5) break; prev = q; }
  await page.evaluate(() => __qa.clearFeel()); await H.tap(page, q.sx, q.sy);
  await until(page, () => __qa.state().act && __qa.state().act.type === 'dig', 8000); await page.evaluate(() => __qa.setTimeScale(0.2));   // slow motion so the shot lands between strokes
  await until(page, () => __qa.feel().filter(f => f.type === 'stroke').length >= 1, 8000);   // first stroke: the pips show how many strokes this hole takes
  await sleep(300); await page.screenshot({ path: path.join(OUT, name + '.png') }); await page.evaluate(() => __qa.setTimeScale(1));
  const info = await page.evaluate(id => { const sp = __qa.st.spots.find(v => v.id === id); return { kind: sp.kind, big: !!sp.big, ground: __qa.sim.groundAt(__qa.st.map, sp.x, sp.z), strokes: Math.ceil(__qa.sim.workOf(sp) * __qa.sim.hardAt(__qa.st, sp) / __qa.sim.power(__qa.st, sp.kind) - 1e-9), yield: sp.yield }; }, s.id);
  return info;
}
(async () => {
  const { browser, page, errors } = await H.open({ dpr: 2 });
  await H.tap(page, 195, 560); await sleep(300);
  const near = k => `(() => { const sp = __qa.st.spots.filter(s => ${k} && s.st === 'sign' && s.z > 2 && Math.abs(s.x) < 4.5).sort((a, b) => a.z - b.z); return sp[0] ? { id: sp[0].id, x: sp[0].x, z: sp[0].z } : null; })()`;
  const res = {};
  res.sand = await digShot(page, 1, near("s.kind === 'dongjuk' && !s.big"), 'first-tide-1-sand');
  res.mud = await digShot(page, 1, near("s.kind === 'bajirak' && !s.big"), 'first-tide-2-mud');
  let big = null; for (let seed = 1; seed < 12 && !big; seed++) big = await digShot(page, seed, near("s.big"), 'first-tide-3-big');
  res.big = big;
  console.log(JSON.stringify({ res, errors }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
