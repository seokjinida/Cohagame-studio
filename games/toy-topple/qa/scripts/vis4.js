// QA fix check (f16e945): B-11 x-ray ghost + facing arrow (start, after a wake, fail screen), B-12 intro orbit frames,
// B-13 scope Lv1 ring/"!" (L1) and Lv2 walk path (L2) while holding a real touch drag, B-15 tips.
// Usage: LIBS=... node vis4.js <outDir>
const { open, cdp, touch } = require('./h.js');
const fs = require('fs');
const DIR = process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/qa4/vis';
fs.mkdirSync(DIR, { recursive: true });
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
const shot = (page, n) => page.screenshot({ path: `${DIR}/${n}.png` });
const log = (k, v) => console.log(k, JSON.stringify(v));
// hold a real touch drag for (yaw°, power01): dx = -yaw / 0.25, dy = 15 + 150 * power
async function holdAim(page, yaw, p, name) {
  const x0 = 195, y0 = 520, x1 = x0 - yaw / 0.25, y1 = y0 + 15 + 150 * p;
  const c = await cdp(page); await touch(c, 'touchStart', x0, y0);
  for (let i = 1; i <= 10; i++) { await touch(c, 'touchMove', x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await page.waitForTimeout(16); }
  await page.waitForTimeout(250); await shot(page, name);
  await touch(c, 'touchMove', x0, y0 + 5); await page.waitForTimeout(30); await touch(c, 'touchEnd'); await c.detach(); // cancel (< dead zone)
}
(async () => {
  const { browser, page, errors, requests } = await open();
  await page.evaluate(() => { __tt.unlockAll(); __tt.save.seenTutorial = true; });
  // (1) start view of every level: ghost flags + screenshot
  for (let L = 1; L <= 13; L++) {
    await page.evaluate(L => { __tt.load(L); __tt.hold(false); }, L);
    await page.waitForTimeout(700);
    log('start.L' + L, { ghosts: await page.evaluate(() => __tt.ghosts()), tip: (await page.evaluate(() => __tt.ui())).tip });
    await shot(page, `S-L${String(L).padStart(2, '0')}-start`);
  }
  // (2) after a wake: solution first shot on L4, L6, L7, L10, L12; frames during walk and after the stop
  for (const L of [4, 6, 7, 10, 12]) {
    const [y, p, t] = SOL[L][0];
    await page.evaluate(([L, y, p, t]) => { __tt.load(L); __tt.hold(false); __tt.fire(y, p, t); }, [L, y, p, t]);
    await page.waitForTimeout(2000); await shot(page, `W-L${L}-walk`);
    await page.waitForTimeout(3500); await shot(page, `W-L${L}-stop`);
    log('wake.L' + L, { ghosts: await page.evaluate(() => __tt.ghosts()), robots: (await page.evaluate(() => __tt.state())).robots.map(r => [r.state, r.defeated, r.p]) });
  }
  // (3) fail screens: 3 middle shots (L4, L6, L10, L12 uses its ammo order)
  for (const L of [4, 6, 10, 12]) {
    await page.evaluate(L => { __tt.load(L); __tt.hold(true); const n = Object.values(__tt.state().ammo).reduce((a, b) => a + b, 0);
      for (let i = 0; i < n; i++) { const a = __tt.state().ammo; const t = Object.keys(a).find(k => a[k] > 0 && k !== 'spare'); __tt.fire(0, 0.4, t); __tt.simulate(i < n - 1 ? 3 : 0.5); } __tt.hold(false); }, L);
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(300); await shot(page, `F-L${L}-fail`);
    log('fail.L' + L, { won: (await page.evaluate(() => __tt.state())).won, ghosts: await page.evaluate(() => __tt.ghosts()) });
    await page.evaluate(() => { document.getElementById('result').style.display = 'none'; });
    await page.waitForTimeout(100); await shot(page, `F-L${L}-fail-nopanel`);
    await page.evaluate(() => { document.getElementById('result').style.display = ''; });
  }
  // (4) intro orbit via the real map path, real time
  for (const L of [4, 6, 7, 10, 12, 13]) {
    await page.evaluate(() => __tt.map()); await page.waitForTimeout(300);
    await page.evaluate(L => document.querySelector(`#mapPath .node[data-level="${L}"]`).click(), L);
    const t0 = Date.now();
    for (const ms of [100, 300, 500, 700, 900, 1100]) { const w = ms - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); await shot(page, `I-L${L}-${ms}`); }
  }
  // (5) scope Lv1 on L1 (ring + "!"), Lv2 on L2 (walk path), real touch hold
  await page.evaluate(() => { __tt.save.upgrades.scope = 1; __tt.load(1); __tt.hold(false); });
  await page.waitForTimeout(800); log('scope1.L1', await page.evaluate(([y, p]) => __tt.scopeView(y, p), SOL[1][0]));
  await holdAim(page, SOL[1][0][0], SOL[1][0][1], 'C-L1-scope1');
  await page.evaluate(() => { __tt.save.upgrades.scope = 2; __tt.load(2); __tt.hold(false); });
  await page.waitForTimeout(800); log('scope2.L2', await page.evaluate(([y, p]) => __tt.scopeView(y, p), SOL[2][0]));
  await holdAim(page, SOL[2][0][0], SOL[2][0][1], 'C-L2-scope2');
  await page.evaluate(() => { __tt.load(6); __tt.hold(false); });
  await page.waitForTimeout(800); await holdAim(page, SOL[6][0][0], SOL[6][0][1], 'C-L6-scope2');
  log('errors', errors);
  log('extReq', requests.filter(u => !u.startsWith('http://qa.test/') && !u.startsWith('https://cdn.jsdelivr.net/')));
  await browser.close();
})();
