// Art before/after shots on a 390x844 phone at deviceScaleFactor 2 with real CDP touch.
//   LR_SRC=old.html node test/art-shots.js outDir before
//   node test/art-shots.js outDir after
// Scenes: title, early mowing, mid zone (playground half cut), a restoration, a later zone.
const path = require('path'), fs = require('fs');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'lawn-revive-art'), TAG = process.argv[3] || 'after';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 640;
async function botTo(page, seed, secs) {
  await page.evaluate(o => { __qa.reset(o.seed, null, { live: false }); __qa.runBot('novice', o.secs, { seed: o.seed }); }, { seed, secs });
  await sleep(3300); await page.evaluate(() => __qa.live(true)); await sleep(200);
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, `${TAG}-${n}.png`) });
async function drive(page, dx, dy, ms) { await H.touch(page, 'touchStart', JX, JY); await sleep(30); await H.touch(page, 'touchMove', JX + dx, JY + dy); await sleep(ms); }
(async () => {
  const { browser, page, errors } = await H.open({ dpr: 2 });
  await sleep(1200); await shot(page, '1-title');
  await H.tap(page, 195, 500); await sleep(300);
  // early mowing: first pass across the front yard
  await page.evaluate(() => { __qa.reset(1, null, { live: true }); __qa.setPos(10, 37.6, 0); });
  await sleep(200); await drive(page, 58, 0, 1900); await shot(page, '2-early'); await H.touch(page, 'touchEnd');
  // mid zone: a novice bot plays 5.5 minutes (yard and playground restored, plaza about half mowed)
  await botTo(page, 6, 330); await drive(page, 0, -45, 900); await shot(page, '3-mid'); await H.touch(page, 'touchEnd');
  // restoration: the playground reaches 100% -> before/after wipe, bloom
  await page.evaluate(() => { __qa.reset(5, 'z2', { live: true }); __qa.cutZone(1, 0.95); __qa.setPos(8, 26, 0); });
  await sleep(2250); await shot(page, '4-restore');
  await sleep(2000);
  // later zone: the same bot at 8 minutes (three zones restored, garden alley in progress)
  await botTo(page, 6, 480); await drive(page, 45, 0, 900); await shot(page, '5-later'); await H.touch(page, 'touchEnd');
  console.log(JSON.stringify({ tag: TAG, errors }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
