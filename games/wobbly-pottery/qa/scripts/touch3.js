// Fix re-check by real touch (commit 4d582e8): predictive gauge (early red) and "버텼다!", toast stacking (B-05),
// landscape HUD (B-06), saved position 0 (B-07). Usage: LIBS=... NODE_PATH=<global node_modules> node touch3.js <outDir>
const fs = require('fs'), path = require('path');
const H = require(path.resolve(__dirname, '../../src/test/harness.js'));
const OUT = process.argv[2] || '/tmp/wpq'; fs.mkdirSync(OUT, { recursive: true });
const log = (k, v) => console.log(k.padEnd(30), JSON.stringify(v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const qs = p => p.evaluate(() => __qa.state()), ui = p => p.evaluate(() => __qa.ui());
const OX = 195, OY = 640;
(async () => {
  let { browser, page, errors, requests } = await H.open({ vibrateLog: true });
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForFunction(() => window.__wpReady === true);
  await H.tap(page, 195, 500); await sleep(300);
  // 6 pots, run up 1.3 s, flick 90 deg right. Variant A: keep holding (spill?). Variant B: release 0.25 s after red is shown.
  for (const [name, release] of [['hold', false], ['release', true], ['release2', true]]) {
    await page.evaluate(() => { __qa.reset(11, 'bench'); __qa.live(true); __qa.setUpgrades({ rack: 1, rope: 0, shoes: 0 }); __qa.setPos(-2, 8); __qa.setStack('pot', 6); });
    await sleep(1500); const sp0 = (await qs(page)).stats.spills, sv0 = (await qs(page)).stats.saves || 0;
    await H.touch(page, 'touchStart', OX, OY); await H.touch(page, 'touchMove', OX, OY - 60); const tt = Date.now();
    let spillUi = null, redR = 0, flip = null, redAt = null, yelAt = null, spillAt = null, relAt = null, savedText = null, shotRed = false, maxR = 0;
    while (Date.now() - tt < 3500) {
      const q = await qs(page), el = Date.now() - tt; maxR = Math.max(maxR, q.r);
      if (!flip && el > 1300) { flip = el; await H.touch(page, 'touchMove', OX + 60, OY); }
      if (flip && q.warn >= 1 && yelAt == null) yelAt = el;
      if (flip && q.warn >= 2 && redAt == null) { redAt = el; redR = q.r; if (!shotRed) { shotRed = true; await shot(page, `t3-red-${name}`); } }
      if (release && redAt != null && relAt == null && el - redAt >= 250) { relAt = el; await H.touch(page, 'touchEnd'); }
      if (q.stats.spills > sp0 && spillAt == null) { spillAt = el; await sleep(120); const g = await ui(page); spillUi = { reasons: g.reasons, tip: g.tip }; await shot(page, `t3-spill-${name}`); }
      const s = await page.evaluate(() => [...document.querySelectorAll('.pop.saved')].map(e => e.textContent));
      if (s.length && !savedText) { savedText = s; await shot(page, `t3-saved-${name}`); }
      await sleep(20);
    }
    if (!relAt) await H.touch(page, 'touchEnd');
    const q = await qs(page);
    log('touch 90deg pot6 ' + name, { flipAt: flip, yellowAt: yelAt, redAt, redRnow: +redR.toFixed(2), releasedAt: relAt, spillAt, maxR: +maxR.toFixed(2), savedPop: savedText, savesStat: (q.stats.saves || 0) - sv0, spillUi, vib: await page.evaluate(() => window.__vib.slice(-4)) });
  }
  // B-05: three cards tapped 0.15 s apart
  await page.evaluate(() => { __qa.reset(3, 'bench'); __qa.live(true); __qa.setPos(1.0, -1.5); __qa.setMoney(300); }); await sleep(300);
  { await H.touch(page, 'touchStart', OX, OY); await sleep(30); const t0 = Date.now(); while (Date.now() - t0 < 6000) { const q = await qs(page); const dx = 3.6 - q.pos[0], dz = 0 - q.pos[1], d = Math.hypot(dx, dz); if (d < 0.4) break; await H.touch(page, 'touchMove', OX + dx / d * 50, OY + dz / d * 50); await sleep(60); } await H.touch(page, 'touchEnd'); await sleep(700); }
  const cardBox = id => page.evaluate(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  log('sheet open', (await ui(page)).sheetOpen);
  for (const id of ['rope', 'rack', 'shoes']) { const [x, y] = await cardBox(id); await H.tap(page, x, y); await sleep(150); }
  await sleep(100); await shot(page, 't3-toasts');
  const tb = await page.evaluate(() => [...document.querySelectorAll('.gm-toast')].map(e => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.top), Math.round(r.bottom)]; }));
  const overlap = tb.some((a, i) => tb.some((b, j) => i < j && a[1] < b[2] && b[1] < a[2]));
  log('B-05 toasts', { tb, overlap });
  // completion -> 처음부터 by touch
  await page.evaluate(() => { __qa.reset(6, 'all'); __qa.live(true); __qa.setMoney(720); __qa.setPos(0, -8.6); });
  await page.waitForFunction(() => __qa.ui().done, null, { timeout: 20000 }).catch(() => {}); await sleep(1200);
  const doneShown = (await ui(page)).done;
  const rb = await page.evaluate(() => { const r = document.getElementById('bReset').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await H.tap(page, rb[0], rb[1]); await sleep(600); { const q = await qs(page), u = await ui(page); log('완성 -> 처음부터', { doneShown, money: q.money, built: q.built.filter(Boolean).length, upg: q.upg, hint: u.hint, doneHidden: !u.done }); }
  // B-07: saved pos [0,0]
  await page.evaluate(() => { for (const ev of ['visibilitychange', 'pagehide', 'beforeunload']) window.addEventListener(ev, e => e.stopImmediatePropagation(), true); localStorage.setItem('wobbly-pottery.v1', '{"v":1,"fresh":false,"money":50,"built":[true],"stock":{"pos":[0,0]}}'); });
  await page.reload(); await page.waitForFunction(() => window.__wpReady === true); await H.tap(page, 195, 500); await sleep(400);
  log('B-07 saved pos [0,0] ->', (await qs(page)).pos.map(v => +v.toFixed(2)));
  // save + reload of a normal game
  await page.evaluate(() => { __qa.reset(4, 'bench'); __qa.live(true); __qa.setMoney(77); __qa.setUpgrades({ rack: 2, rope: 1, shoes: 1 }); __qa.setStack('pot', 3); __qa.save(); });
  const b = await qs(page); await page.reload(); await page.waitForFunction(() => window.__wpReady === true); await H.tap(page, 195, 500); await sleep(400); const a = await qs(page);
  log('reload', { before: [b.money, b.built.filter(Boolean).length, b.upg, b.stack.length], after: [a.money, a.built.filter(Boolean).length, a.upg, a.stack.length] });
  log('requests', [...new Set(requests.map(r => r.replace(/\?.*/, '')))]);
  log('console errors', errors);
  await browser.close();
  // B-06 landscape
  ({ browser, page, errors } = await H.open({ viewport: { width: 844, height: 390 } }));
  await H.tap(page, 422, 200); await sleep(500); await shot(page, 't3-landscape');
  const ls = await page.evaluate(() => ['#progN', '#hint'].map(s => { const e = document.querySelector(s); if (!e) return [s, null]; const t = e.closest('.hud-pill, .pill, div') || e; const r = t.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(t).lineHeight) || 20; return [s, t.textContent.trim(), Math.round(r.height), Math.round(lh)]; }));
  log('B-06 landscape [sel, text, height, lineHeight]', ls); log('landscape errors', errors);
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
