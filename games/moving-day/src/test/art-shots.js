// Art before/after shots on a 390x844 phone at deviceScaleFactor 2 with real CDP touch.
//   MD_SRC=old.html node test/art-shots.js outDir before
//   node test/art-shots.js outDir after
// Scenes: title, picking up, loading the truck, row clear (perfect fill), truck departure.
const path = require('path'), fs = require('fs');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'moving-day-art'), TAG = process.argv[3] || 'after';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 700;
(async () => {
  const { browser, page, errors } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state());
  const shot = n => page.screenshot({ path: path.join(OUT, `${TAG}-${n}.png`) });
  async function walkTo(x, y, arrive, ms, until) {
    await H.touch(page, 'touchStart', JX, JY); await sleep(30);
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 8000)) {
      const s = await st(); if (Math.hypot(x - s.pos[0], y - s.pos[1]) < arrive || (until && until(s))) break;
      const [dx, dy] = await page.evaluate(([x, y]) => __qa.steer(x, y), [x, y]);
      await H.touch(page, 'touchMove', JX + dx * 55, JY + dy * 55); await sleep(30);
    }
    await H.touch(page, 'touchEnd');
  }
  await sleep(1200); await shot('1-title');
  await H.tap(page, 195, 500); await sleep(1700);
  // picking up: three small things in the arms, walking
  let s = await st();
  const smalls = s.items.filter(i => i.small && i.s === 0).sort((a, b) => Math.hypot(a.x - s.pos[0], a.y - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.y - s.pos[1]));
  for (const it of smalls.slice(0, 2)) await walkTo(it.x, it.y, 0.2, 6000, q => q.items[it.id].s !== 0);
  const it3 = smalls[2]; await walkTo(it3.x, it3.y, 0.2, 6000, q => q.items[it3.id].s !== 0); await sleep(120); await shot('2-pickup');
  // loading: truck full except one cell, a box in the arms; walk onto the ramp
  await page.evaluate(() => __qa.reset(1, 'nearPerfect', { hint: false })); await sleep(300);
  s = await st(); await walkTo(s.ramp.x, s.ramp.y, 0.3, 6000, q => q.loading); await sleep(700); await shot('3-loading');
  // row clear + perfect: tap the last cell
  s = await st(); const c = s.slots[0].idx[0], [x, y] = await page.evaluate(k => __qa.cellScreen(k), c);
  await H.tap(page, x, y); await sleep(160); await shot('4-row-clear');
  await sleep(900); await shot('5-depart');
  console.log(JSON.stringify({ tag: TAG, errors }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
