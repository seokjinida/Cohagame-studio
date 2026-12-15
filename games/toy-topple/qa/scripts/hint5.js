// 5th QA (rebalance 4472c3d): real touch on 390x844. Fail L4 twice by touch, check the auto hint arrow on try 3,
// measure the yaw a real touch drag produces (0.2°/px) incl. a right-thumb start, clear L4 by touch, reload → save kept.
// Usage: LIBS=... node hint5.js <screenshot dir>
const { open, touchDrag, tap } = require('../../src/test/harness.js');
const fs = require('fs'), path = require('path');
const DIR = process.argv[2] || '.'; fs.mkdirSync(DIR, { recursive: true });
const shot = (p, n) => p.screenshot({ path: path.join(DIR, n + '.png') });
const st = p => p.evaluate(() => __tt.state());
async function cdp(page) { return page.context().newCDPSession(page); }
async function holdDrag(page, x0, y0, x1, y1, steps = 10) { const c = await cdp(page);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= steps; i++) { const t = i / steps; await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] }); await page.waitForTimeout(16); }
  return c; }
async function release(c) { await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c.detach(); }
async function waitAim(page) { await page.waitForFunction(() => { const s = __tt.state(); return s.phase === 'aim' || s.resultShown; }, null, { timeout: 60000 }).catch(async e => { console.log("waitAim timeout", JSON.stringify(await page.evaluate(() => { const s = __tt.state(); return [s.mode, s.phase, s.level, s.resultShown]; }))); throw e; }); await page.waitForTimeout(700); }
async function tapSel(page, sel) { const b = await page.$eval(sel, e => { e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await tap(page, b[0], b[1]); }
// yaw of the ball actually fired by a touch drag (from its first positions)
async function dragYaw(page, x0, y0, x1, y1) {
  const m = await page.evaluate(() => { const m = __tt.muzzle(); return [m.x, m.z]; });
  await touchDrag(page, x0, y0, x1, y1, 10); await page.waitForTimeout(120);
  const b = await page.evaluate(() => __tt.balls()[0]);
  return b ? +(Math.atan2(b[0] - m[0], m[1] - b[2]) * 180 / Math.PI).toFixed(1) : null;
}
(async () => {
  const { browser, page, errors } = await open(); const out = {};
  await tap(page, 195, 500); await page.waitForTimeout(500);
  await page.evaluate(() => { __tt.unlockAll(); __tt.map(); }); await page.waitForTimeout(300);
  await tapSel(page, '#mapPath .node[data-level="4"]'); await waitAim(page);
  out.tipStart = (await page.evaluate(() => __tt.ui())).tip;
  for (let k = 1; k <= 2; k++) {               // fail by touch: weak shots straight ahead
    let guard = 0;
    while (!(await st(page)).resultShown && guard++ < 12) { await touchDrag(page, 195, 560, 195, 590, 6); await waitAim(page); }
    const s = await st(page); out['fail' + k] = { phase: s.phase, shots: s.shots, panel: (await page.textContent('#resultPanel')).replace(/\s+/g, ' ').slice(0, 60) };
    if (k === 2) await shot(page, '43-L4-fail2-panel');
    await tapSel(page, '#rRetry'); await waitAim(page);
  }
  out.hint = await page.evaluate(() => __tt.hintState()); out.tip3 = (await page.evaluate(() => __tt.ui())).tip;
  await shot(page, '44-L4-try3-hint-arrow');
  let c = await holdDrag(page, 195, 560, 112, 683); await page.waitForTimeout(250);   // the hint's first target: yaw +16.6, power 0.72
  await shot(page, '45-L4-try3-hint-aiming'); await release(c); await waitAim(page);
  out.hintAfter1 = await page.evaluate(() => __tt.hintState());
  await shot(page, '46-L4-try3-hint-moved');
  c = await holdDrag(page, 195, 560, 280, 643); await page.waitForTimeout(250);      // second hint target: yaw −17, power 0.45
  await shot(page, '47-L4-try3-hint2-aiming'); await release(c);
  await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 30000 }).catch(() => {});
  const s3 = await st(page); out.try3 = { won: s3.won, shots: s3.shots, stars: s3.stars[3] };
  await shot(page, '48-L4-try3-result');
  // sensitivity: real touch drags on L1 (cheap level), measure the fired ball's yaw
  await page.evaluate(() => __tt.load(1)); await page.waitForTimeout(400);
  const yaws = {};
  for (const [name, x0, x1] of [['center dx-125', 195, 70], ['center dx+125', 195, 320], ['center dx+62', 195, 257], ['rightThumb x300→389 (dx+89)', 300, 389], ['leftThumb x90→1 (dx-89)', 90, 1]]) {
    await page.evaluate(() => __tt.load(1)); await page.waitForTimeout(300);
    yaws[name] = await dragYaw(page, x0, 560, x1, 640);
  }
  out.yaws = yaws;
  // save survives reload
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-topple.v2')));
  await page.reload(); await page.waitForFunction(() => window.__ttReady === true, null, { timeout: 30000 });
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-topple.v2')));
  const mem = await page.evaluate(() => ({ stars: __tt.save.stars.slice(), coins: __tt.save.coins }));
  out.save = { before: { stars: before.stars, coins: before.coins }, afterReload: mem, same: JSON.stringify(before) === JSON.stringify(after) && JSON.stringify(mem.stars) === JSON.stringify(before.stars) };
  out.hintAfterReload = (await page.evaluate(() => { __tt.load(4); return __tt.hintState(); }));
  out.consoleErrors = errors;
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
