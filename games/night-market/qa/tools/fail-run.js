// Failure reasons on screen: play by touch, always skipping the pick (a careless player), until an evening fails and the run
// ends. Captures the failed result card and the end screen. Usage: node games/night-market/qa/tools/fail-run.js [seed]
const path = require('path'), H = require(path.resolve(__dirname, '../../src/test/harness'));
const sleep = ms => new Promise(r => setTimeout(r, ms)), C = r => [r.x + r.w / 2, r.y + r.h / 2];
const OUT = path.resolve(__dirname, '../shots');
(async () => {
  const { page, browser, errors } = await H.open({ dpr: 2 });
  await page.evaluate(s => { __qa.reset(s, null, { noTips: true }); __qa.speed(4); }, +(process.argv[2] || 1)); await sleep(300);
  let fails = 0; const t0 = Date.now();
  while (Date.now() - t0 < 400000) {
    while (!(await page.evaluate(() => __qa.idle()))) await sleep(60);
    const s = await page.evaluate(() => __qa.state()), u = await page.evaluate(() => __qa.ui());
    if (s.phase === 'over' || s.phase === 'won') { await sleep(500); await page.screenshot({ path: path.join(OUT, 'f02-end-' + s.phase + '.jpg'), type: 'jpeg', quality: 76 }); console.log('END', s.phase, (await page.evaluate(() => document.getElementById('mbox').textContent.replace(/\s+/g, ' '))).slice(0, 400)); break; }
    if (u.modal) {
      const txt = await page.evaluate(() => document.getElementById('mbox').textContent.replace(/\s+/g, ' '));
      if (u.modal === 'result' && s.result && !s.result.pass) { fails++; if (fails === 1) await page.screenshot({ path: path.join(OUT, 'f01-failed-evening.jpg'), type: 'jpeg', quality: 76 }); console.log('FAILED EVENING', s.eve + 1, txt.slice(0, 300)); }
      const a = u.acts.find(a => ['open', 'next', 'start', 'close'].includes(a.act)); if (a) { if (a.y + a.h > 844) { await page.evaluate(() => { const b = document.querySelector('#modal [data-act="start"],#modal [data-act="next"]'); b && b.scrollIntoView(); }); } const u2 = await page.evaluate(() => __qa.ui()); const a2 = u2.acts.find(x => x.act === a.act); await H.tap(page, ...C(a2)); await sleep(500); continue; }
    }
    if (s.phase === 'ready' || s.phase === 'tool') { await H.tap(page, ...C(u.spin)); await sleep(200); continue; }
    if (s.phase === 'pick' && u.sheet) { await sleep(400); await H.tap(page, ...C(u.skip)); await sleep(200); continue; }
    await sleep(200);
  }
  console.log('errors', errors); await browser.close();
})();
