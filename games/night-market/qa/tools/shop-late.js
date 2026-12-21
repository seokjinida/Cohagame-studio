// Later shops (more goods) at small sizes, reached by real touch play (spin, cook, first card, next) at 4x animation speed.
// Checks: scroll cue, every buy button reachable by a touch scroll and not under the start button, small text.
// Usage: node games/night-market/qa/tools/shop-late.js
const path = require('path'), H = require(path.resolve(__dirname, '../../src/test/harness'));
const sleep = ms => new Promise(r => setTimeout(r, ms)), C = r => [r.x + r.w / 2, r.y + r.h / 2];
const OUT = path.resolve(__dirname, '../shots');
(async () => {
  const b = await H.launch();
  for (const vp of [{ width: 360, height: 640 }, { width: 375, height: 667 }]) {
    const { page, errors } = await H.open({ browser: b, viewport: vp, dpr: 2 });
    await page.evaluate(() => { __qa.reset(5, null, { noTips: true }); __qa.speed(4); }); await sleep(300);
    let shops = 0; const t0 = Date.now();
    while (shops < 3 && Date.now() - t0 < 300000) {
      while (!(await page.evaluate(() => __qa.idle()))) await sleep(50);
      const s = await page.evaluate(() => __qa.state()), u = await page.evaluate(() => __qa.ui());
      if (s.phase === 'over' || s.phase === 'won') break;
      if (u.modal === 'shop') {
        shops++; await sleep(500);
        const info = await page.evaluate(() => { const bd = document.getElementById('mbody'); return { goods: __qa.st.shopOffers.map(o => o.id), cue: document.getElementById('mcue').classList.contains('on'), sh: bd.scrollHeight, ch: bd.clientHeight, small: [...document.querySelectorAll('#modal *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => getComputedStyle(e).fontSize + ' ' + e.textContent.trim().slice(0, 14)) }; });
        await page.screenshot({ path: path.join(OUT, `r2-${vp.width}-shop${shops}-top.jpg`), type: 'jpeg', quality: 72 });
        const m = u.mboxRect, x = m.x + m.w / 2, y0 = m.y + m.h * 0.5; await H.touch(page, 'touchStart', x, y0); for (let i = 1; i <= 14; i++) { await H.touch(page, 'touchMove', x, y0 - i * 25); await sleep(16); } await H.touch(page, 'touchEnd'); await sleep(500);
        const after = await page.evaluate(() => ({ top: document.getElementById('mbody').scrollTop, cue: document.getElementById('mcue').classList.contains('on'), buys: [...document.querySelectorAll('#modal [data-buy]')].map(bb => { const r = bb.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, Math.min(innerHeight - 1, r.y + r.height / 2)); return e && e.closest('[data-buy]') ? 'ok' : 'blocked:' + (e && (e.dataset.act || e.id || e.className)); }) }));
        await page.screenshot({ path: path.join(OUT, `r2-${vp.width}-shop${shops}-scrolled.jpg`), type: 'jpeg', quality: 72 });
        console.log(vp.width, 'shop', shops, 'before evening', s.eve + 2, JSON.stringify(info), 'after scroll', JSON.stringify(after));
        const st0 = await page.evaluate(() => __qa.ui()); const a = st0.acts.find(a => a.act === 'start'); await H.tap(page, ...C(a)); await sleep(500); continue;
      }
      if (u.modal) { const a = u.acts.find(a => a.act === 'open' || a.act === 'next'); if (a) { await H.tap(page, ...C(a)); await sleep(400); continue; } }
      if (s.phase === 'ready' || s.phase === 'tool') { await H.tap(page, ...C(u.spin)); await sleep(150); continue; }
      if (s.phase === 'pick' && u.sheet) { await sleep(450); const u2 = await page.evaluate(() => __qa.ui()); await H.tap(page, ...C(u2.cards[0])); await sleep(150); continue; }
      await sleep(150);
    }
    console.log(vp.width, 'errors', errors); await page.context().close();
  }
  await b.close();
})();
