// Art before/after shots on a 390x844 phone at deviceScaleFactor 2 with real CDP touch.
//   LIBS=... MD_SRC=old.html node test/art-shots.js outDir before
//   LIBS=... node test/art-shots.js outDir after
// Scenes: title, first dig, mid flat with the tide coming in, shop, golden clam in the sari tide.
const path = require('path'), fs = require('fs');
const H = require('./harness');
const OUT = process.argv[2] || path.join(__dirname, '..', '..', 'art', 'shots'), TAG = process.argv[3] || 'after';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, n) => page.screenshot({ path: path.join(OUT, `${TAG}-${n}.png`) });
async function until(page, fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await sleep(40); } return false; }
async function tapKind(page, kinds) {
  const p = await page.evaluate(() => __qa.state().p);
  const sp = (await page.evaluate(() => __qa.spots())).filter(s => kinds.includes(s.kind) && s.on && s.sy < 700).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (!sp) return null;
  await page.evaluate(([x, z]) => __qa.setPos(x, z), [sp.x, sp.z - 0.6]); await sleep(900);   // stand by it: the joystick build digs by itself
  const q = (await page.evaluate(() => __qa.spots())).find(q => q.id === sp.id); if (q) await H.tap(page, q.sx, q.sy);   // the old tap build needs the tap
  return sp;
}
(async () => {
  const { browser, page, errors } = await H.open({ dpr: 2 });
  await sleep(1500); await shot(page, '1-title');
  await H.tap(page, 195, 560); await sleep(300);
  // first dig: tap the nearest clam sign and catch the mud flying
  await page.evaluate(() => __qa.reset(1, null, { live: true, skipEbb: true })); await sleep(800);
  await tapKind(page, ['bajirak', 'dongjuk']);
  await until(page, () => __qa.state().act && __qa.state().act.type === 'dig', 8000);
  await sleep(500); await shot(page, '2-dig');
  // mid game: gravel and deep mud, tide rolling in
  await page.evaluate(() => { __qa.reset(3, 'mid', { live: true, skipEbb: true }); __qa.setPos(-2.5, __qa.sim.CFG.bands[1] - 1); __qa.setTT(__qa.sim.CFG.tide.still + 6); });
  await sleep(1500); await shot(page, '3-tide');
  // shop with upgraded looks
  await page.evaluate(() => { __qa.reset(2, 'rich', { live: true, skipEbb: true }); __qa.setLv({ basket: 4, boots: 4, salt: 2, hoe: 2 }); __qa.setPos(0, 1.5); });
  const hb = (await page.evaluate(() => __qa.ui())).home; await H.tap(page, hb.cx, hb.cy);
  await until(page, () => __qa.ui().shopOpen, 8000); await sleep(900); await shot(page, '4-shop');
  // sari: the golden clam on the far sandbar
  await page.evaluate(() => { __qa.reset(5, 'sari', { live: true, skipEbb: true }); __qa.setLv({ boots: 6 }); __qa.setPos(0, __qa.sim.CFG.golden.z - 6); });
  await sleep(1500); await shot(page, '5-golden');
  console.log(JSON.stringify({ tag: TAG, errors }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
