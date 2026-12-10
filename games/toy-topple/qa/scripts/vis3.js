// QA rework extra visuals: (1) intro sweep frames for levels whose robots sit behind big books (are they ever seen?),
// (2) powder ring on the barrel after the toast closes, scope gold dots close-up, (3) control run for the visibility check
// (same L11 shot, no hide: per-frame robot displacement during the explosion).
// Usage: LIBS=... node vis3.js <outDir>
const { open, tap, cdp, touch } = require('./h.js');
const fs = require('fs');
const DIR = process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/qa3/vis';
fs.mkdirSync(DIR, { recursive: true });
const log = (k, v) => console.log(k, JSON.stringify(v));
(async () => {
  const { browser, page, errors } = await open();
  await page.evaluate(() => { __tt.unlockAll(); __tt.save.seenTutorial = true; });
  // (1) intro frames via the real map → level path (startLevel, real time)
  for (const L of [4, 6, 12]) {
    await page.evaluate(() => __tt.map()); await page.waitForTimeout(300);
    await page.evaluate(L => document.querySelector(`#mapPath .node[data-level="${L}"]`).click(), L);
    for (const ms of [250, 600, 1000]) { await page.waitForTimeout(ms === 250 ? 250 : ms === 600 ? 350 : 400); await page.screenshot({ path: `${DIR}/intro-L${L}-${ms}.png` }); }
    // robots: projected screen position and whether anything static/dynamic blocks the camera ray to the robot head
    log('robotVis.L' + L, await page.evaluate(() => __tt.state().robots.map(r => r.p)));
  }
  // (2) powder ring after toast, scope dots close-up
  await page.evaluate(() => { __tt.save.upgrades.powder = 2; __tt.save.upgrades.scope = 2; __tt.save.fresh = ['powder']; __tt.map(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#mapPath .node[data-level="9"]').click());
  await page.waitForTimeout(1500); await page.screenshot({ path: `${DIR}/ring-during-toast.png` });
  await page.waitForTimeout(4200); await page.screenshot({ path: `${DIR}/ring-after-toast.png` });
  log('afterToast.ui', await page.evaluate(() => __tt.ui()));
  { const c = await cdp(page); await touch(c, 'touchStart', 120, 520); for (let i = 1; i <= 10; i++) { await touch(c, 'touchMove', 120 - 78 * i / 10, 520 + 50 * i / 10); await page.waitForTimeout(16); } await page.waitForTimeout(200);
    await page.screenshot({ path: `${DIR}/scope2-dots.png` }); await page.screenshot({ path: `${DIR}/scope2-dots-zoom.png`, clip: { x: 40, y: 280, width: 300, height: 340 } }); await touch(c, 'touchEnd'); await c.detach(); }
  // (3) visibility control: same shot as ui3.js C, no hide
  await page.evaluate(() => { __tt.save.upgrades.powder = 0; __tt.save.upgrades.scope = 0; __tt.load(11); __tt.hold(false); __tt.fire(21, 0.3, 'wood'); });
  await page.waitForTimeout(900);
  const fr = await page.evaluate(() => new Promise(res => { const s = []; let n = 0; const f = () => { const q = __tt.state(); s.push({ t: q.t, p: q.robots.map(r => r.p) }); if (++n < 12) requestAnimationFrame(f); else res(s); }; requestAnimationFrame(f); }));
  let mx = 0; for (let i = 1; i < fr.length; i++) fr[i].p.forEach((p, j) => { const q = fr[i - 1].p[j]; mx = Math.max(mx, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); });
  log('visControl', { t: fr.map(f => f.t), maxRobotMovePerFrame: +mx.toFixed(3) });
  log('errors', errors);
  await browser.close();
})();
