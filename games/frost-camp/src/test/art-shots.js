// Art before/after shots on a 390x844 phone at deviceScaleFactor 2 with real CDP touch.
//   LIBS=... FC_SRC=old.html node test/art-shots.js outDir before
//   LIBS=... node test/art-shots.js outDir after
// Scenes: title, early play, warm radius at mid-game, blizzard, build.
const path = require('path'), fs = require('fs');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'frost-camp-art'), TAG = process.argv[3] || 'after';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 640;
const st = page => page.evaluate(() => __qa.state());
async function walkTo(page, x, z, arrive, ms, until) {
  await H.touch(page, 'touchStart', JX, JY); await sleep(40);
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 8000)) {
    const s = await st(page), dx = x - s.pos[0], dz = z - s.pos[1], d = Math.hypot(dx, dz);
    if (d < arrive || (until && until(s))) break;
    const k = Math.min(1, d / 1.2) * 60 + 8;
    await H.touch(page, 'touchMove', JX + dx / d * k, JY + dz / d * k); await sleep(40);
  }
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, `${TAG}-${n}.png`) });
(async () => {
  const { browser, page, errors } = await H.open({ dpr: 2 });
  await sleep(1200); await shot(page, '1-title');
  await H.tap(page, 195, 500); await sleep(300);
  // early play: walk to the nearest tree and chop
  await page.evaluate(() => __qa.reset(1, 'new', { live: true }));
  let s = await st(page); const tr = s.trees.filter(t => t.thawed).sort((a, b) => Math.hypot(a.x - s.pos[0], a.z - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.z - s.pos[1]))[0];
  await walkTo(page, tr.x, tr.z, 1.0); await sleep(500); await shot(page, '2-early'); await H.touch(page, 'touchEnd');
  // mid-game: standing near the edge of the warm circle, frozen land beyond
  await page.evaluate(() => { __qa.reset(3, 'mid', { live: true }); __qa.setStack(['log', 'log', 'log', 'log', 'log']); __qa.setPos(-2, 10.5); });
  await sleep(300); await walkTo(page, -2, 12.6, 0.3, 1500); await H.touch(page, 'touchEnd'); await sleep(900); await shot(page, '3-mid-warm');
  // blizzard with wolves
  await page.evaluate(() => { __qa.reset(6, 'storm', { live: true }); __qa.setPos(1.5, 3.5); __qa.startStorm(); });
  await sleep(2500); await page.evaluate(() => { __qa.spawnWolf(4, 8); __qa.spawnWolf(-5, 7.5); });
  await walkTo(page, 0.5, 2.6, 0.3, 1200); await H.touch(page, 'touchEnd'); await sleep(900); await shot(page, '4-blizzard');
  // build: pay the woodcutter hut and catch it rising
  await page.evaluate(() => { __qa.reset(5, 'storm', { live: true }); __qa.setStack(Array(8).fill('log')); __qa.setPos(-5.5, -3.2); __qa.clearFeel(); });
  await sleep(500); await walkTo(page, -5.5, -4.5, 0.3, 8000, s => s.stack.length === 0);
  const t0 = Date.now(); while (Date.now() - t0 < 4000) { if (await page.evaluate(() => __qa.feel().some(e => e.type === 'build'))) break; await sleep(20); }
  await sleep(450); await shot(page, '5-build'); await H.touch(page, 'touchEnd');
  console.log(JSON.stringify({ tag: TAG, errors }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
