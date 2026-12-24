// Invisible-ingredient repro (00f658a): taps on the board / 요리! while a cook plays, then the next spin; after it settles every
// cell's drawn record must be the state's ingredient at full size, alpha 1, in its own cell (and visible in canvas pixels).
// Usage: LIBS=... node hurry8.js <w> <h> <trials> <seed>
const H = require('../../src/test/harness'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const [W, Hh, N, SEED] = [+process.argv[2] || 375, +process.argv[3] || 667, +process.argv[4] || 60, +process.argv[5] || 1];
let rs = SEED * 131 + 3; const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648; const ri = n => Math.floor(rnd() * n);
(async () => {
  const { page, browser, errors } = await H.open({ viewport: { width: W, height: Hh } });
  const idle = async () => { for (let k = 0; k < 800 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15); };
  const check = () => page.evaluate(() => { const st = __qa.st, d = __qa.drawn(), u = __qa.ui(); const o = []; const cv = document.getElementById('cv'), g = cv.getContext('2d'), fr = cv.getBoundingClientRect(), k = cv.width / fr.width;
    for (let i = 0; i < 20; i++) { const s = st.board[i], x = d[i]; if (!s) continue; const isDish = !!__qa.sim.CFG.rec[s]; const bad = !x || x.s !== s || x.a < 0.4 || Math.abs(x.x - x.cx) > 6 || x.size < x.full * 0.7;
      const c = u.cells[i]; const im = g.getImageData(Math.round((c.x - fr.left + c.w * .25) * k), Math.round((c.y - fr.top + c.h * .25) * k), Math.max(2, Math.round(c.w * .5 * k)), Math.max(2, Math.round(c.h * .5 * k))).data; let a = 0, b = 0, n = 0; for (let j = 0; j < im.length; j += 4) { const L = .299 * im[j] + .587 * im[j + 1] + .114 * im[j + 2]; a += L; b += L * L; n++; } const sd = Math.sqrt(Math.max(0, b / n - (a / n) ** 2));
      if (bad || sd < 9) o.push({ i, s, sd: +sd.toFixed(1), x: x && { s: x.s, a: +x.a.toFixed(2), dx: Math.round(x.x - x.cx), size: Math.round(x.size), full: Math.round(x.full) } }); }
    return { o, phase: st.phase, sheet: u.sheet, modal: u.modal }; });
  let n = 0, taps = 0; const bad = [];
  for (let t = 0; t < N; t++) {
    await page.evaluate(([s, p]) => { __qa.reset(s, p, { noTips: true }); __qa.st.noFail = true; }, [5000 + SEED * 100 + t, ['tools', 'late'][t % 2]]); await sleep(250);
    const u = await page.evaluate(() => __qa.ui());
    for (let r = 0; r < 4; r++) {
      let ph = await page.evaluate(() => __qa.st.phase);
      if (ph === 'pick') { await sleep(420); const b = await page.evaluate(() => { const q = document.getElementById('bSkip').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await H.tap(page, b[0], b[1]); await idle(); ph = await page.evaluate(() => __qa.st.phase); }
      if (ph !== 'ready') break;
      await H.tap(page, u.spin.cx, u.spin.cy, 10); await idle();
      // cook, and tap during the playback
      await H.tap(page, u.spin.cx, u.spin.cy, 10); const t0 = Date.now(); const nT = 1 + ri(6);
      for (let k = 0; k < nT; k++) { await sleep([0, 30, 80, 150, 250, 400, 600][ri(7)]); if (rnd() < 0.7) { const i = ri(20); await H.tap(page, u.cells[i].cx, u.cells[i].cy, 8); } else await H.tap(page, u.spin.cx, u.spin.cy, 8); taps++; }
      await idle(); await sleep(150);
      ph = await page.evaluate(() => __qa.st.phase);
      if (ph === 'ready') { await H.tap(page, u.spin.cx, u.spin.cy, 10); await idle(); await sleep(200); const c = await check(); if (!c.sheet && !c.modal) { n++; if (c.o.length) { bad.push({ t, r, o: c.o }); if (bad.length <= 2) await page.screenshot({ path: `/tmp/claude-0/s/179477471352/scratchpad/r8/hurry-${W}-${bad.length}.png` }); } } }
      else if (ph === 'tool') { const c = await check(); n++; if (c.o.length) bad.push({ t, r, where: 'tool-after-cook?', o: c.o }); }
    }
  }
  console.log(`[${W}x${Hh}] taps during cook playback then next spin: ${n} boards checked, ${taps} taps during playback, bad ${bad.length}, errors ${errors.length}`, JSON.stringify(bad.slice(0, 4)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
