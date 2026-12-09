// QA re-verification 2: visual checks with real touch on emulated phone (390x844).
// Usage: LIBS=... node vis.js <outDir>
//  - B-08: fresh save L1, touch down while hint is drawing, 120 ms capture
//  - level start screenshots (L1, L2, L4, L6, L8, L10, L13, L14)
//  - landing ring at mid power on L8 / L11 / L14 (real touch drag held) + preview hit per power 0..1
//  - frame sequences: L10 side robot woken (walk off pedestal), L4 robot tipped then woken (self-righting), L15 robot 1 woken
const { open, drag, tap, cdp, touch } = require('./h.js');
const fs = require('fs');
const DIR = process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/rv2/vis';
fs.mkdirSync(DIR, { recursive: true });
const shot = (page, n, clip) => page.screenshot({ path: `${DIR}/${n}.png`, clip });
const log = (k, v) => console.log(k, JSON.stringify(v));
(async () => {
  {
    const { browser, page, errors } = await open();
    await tap(page, 195, 600);
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 10000 });
    await page.waitForTimeout(1500); // hint mid-trajectory (hint cycle 1.6 s)
    await shot(page, 'b08-before');
    const c = await cdp(page);
    await touch(c, 'touchStart', 195, 557); await page.waitForTimeout(120);
    await shot(page, 'b08-touchdown');
    await touch(c, 'touchMove', 196, 565); await page.waitForTimeout(100);
    await shot(page, 'b08-drag8px');
    await touch(c, 'touchEnd'); await c.detach();
    log('b08.shots', (await page.evaluate(() => __tt.state().shots)));
    log('errors1', errors);
    await browser.close();
  }
  {
    const { browser, page, errors } = await open();
    await page.evaluate(() => { __tt.unlockAll(); __tt.save.seenTutorial = true; });
    for (const L of [1, 2, 4, 6, 8, 10, 13, 14]) {
      await page.evaluate(L => { __tt.load(L); __tt.hold(false); }, L);
      await page.waitForTimeout(900);
      await shot(page, `start-L${L}`);
    }
    for (const L of [8, 11, 14]) {
      const pv = await page.evaluate(L => { __tt.load(L); const r = []; for (let p = 0; p <= 1.0001; p += 0.1) { const v = __tt.preview(0, p); r.push([+p.toFixed(1), v.hit ? [v.hit.x, v.hit.y, v.hit.z].map(a => +a.toFixed(2)) : null]); } return r; }, L);
      log(`ring.L${L}`, pv);
      await page.evaluate(L => { __tt.load(L); __tt.hold(false); }, L);
      await page.waitForTimeout(500);
      const c = await cdp(page);
      await touch(c, 'touchStart', 195, 520);
      for (let i = 1; i <= 10; i++) { await touch(c, 'touchMove', 195, 520 + 10 * i); await page.waitForTimeout(16); } // 100 px down → power 0.57
      await page.waitForTimeout(250); await shot(page, `ring-L${L}`);
      await touch(c, 'touchEnd'); await c.detach();
      await page.waitForTimeout(300);
    }
    // frame sequences (real-time rendering)
    const seq = async (name, setup, n = 12, dt = 250) => {
      await page.evaluate(setup); const tr = [];
      for (let k = 0; k < n; k++) { await page.waitForTimeout(dt); if (k % 2 === 0) await shot(page, `${name}-${String(k).padStart(2, '0')}`); tr.push(await page.evaluate(() => __tt.state().robots.map(r => [r.state, r.upright, ...r.p]))); }
      log(name, tr.map(t => t.map(r => r.join(' '))));
    };
    await seq('seq-L10-side', () => { __tt.load(10); __tt.hold(false); __tt.wake(1); }, 16);
    await seq('seq-L4-tip', () => { __tt.load(4); __tt.hold(false); __tt.tip(0); setTimeout(() => __tt.wake(0), 600); }, 16);
    await seq('seq-L15-r1', () => { __tt.load(15); __tt.hold(false); __tt.wake(1); }, 14);
    log('errors2', errors);
    await browser.close();
  }
})();
