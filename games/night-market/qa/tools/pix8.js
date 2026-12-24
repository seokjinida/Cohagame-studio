// Invisible-ingredient hunt (00f658a): evenings played without swaps (as a lost evening), with early taps on raw tiles right after the
// spin (select + deselect, as a player asking what a tile is) and quick 요리!. After every settle: drawn = state and canvas pixels per cell.
// Usage: LIBS=... node pix8.js <w> <h> <runs> <seed>
const H = require('../../src/test/harness'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const [W, Hh, N, SEED] = [+process.argv[2] || 390, +process.argv[3] || 844, +process.argv[4] || 10, +process.argv[5] || 1];
let rs = SEED * 31 + 7; const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648; const ri = n => Math.floor(rnd() * n);
(async () => {
  const { page, browser, errors } = await H.open({ viewport: { width: W, height: Hh } });
  const check = () => page.evaluate(() => { const st = __qa.st, d = __qa.drawn(), u = __qa.ui(); const bad = []; const cv = document.getElementById('cv'), g = cv.getContext('2d'), fr = cv.getBoundingClientRect(), k = cv.width / fr.width;
    for (let i = 0; i < 20; i++) { const s = st.board[i], x = d[i]; if (!s) continue; if (!x || x.s !== s || x.a < 0.99) bad.push(i + ':drawn ' + s + '/' + (x && x.s)); const c = u.cells[i]; const im = g.getImageData(Math.round((c.x - fr.left + c.w * .25) * k), Math.round((c.y - fr.top + c.h * .25) * k), Math.max(2, Math.round(c.w * .5 * k)), Math.max(2, Math.round(c.h * .5 * k))).data; let a = 0, b = 0, n = 0; for (let j = 0; j < im.length; j += 4) { const L = .299 * im[j] + .587 * im[j + 1] + .114 * im[j + 2]; a += L; b += L * L; n++; } const sd = Math.sqrt(Math.max(0, b / n - (a / n) ** 2)); if (sd < 9) bad.push(i + ':pix ' + s + ' ' + sd.toFixed(1)); }
    return { bad, n: st.board.filter(Boolean).length, phase: st.phase, modal: u.modal, sheet: u.sheet }; });
  const idle = async () => { for (let k = 0; k < 800 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15); };
  let checks = 0, cells = 0; const bad = [];
  for (let r = 0; r < N; r++) {
    await page.evaluate(([s, p]) => { __qa.reset(s, p, { noTips: true }); }, [7000 + SEED * 100 + r, ['market2', 'market3', 'market4'][r % 3]]); await sleep(500);
    await page.evaluate(() => { const b = document.querySelector('#modal [data-buy="0"]'); if (b) b.click(); }); await sleep(200);
    const st0 = await page.evaluate(() => { const e = document.querySelector('#modal [data-act="start"]'); e.scrollIntoView({ block: 'nearest' }); document.getElementById('frame').scrollTop = 0; const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await H.tap(page, st0[0], st0[1]); await sleep(900);
    for (let k = 0; k < 12; k++) {
      let ph = await page.evaluate(() => __qa.st.phase); if (ph === 'result' || ph === 'shop' || ph === 'over' || ph === 'won') break;
      if (ph === 'pick') { await sleep(420); const b = await page.evaluate(() => { const q = document.getElementById('bSkip').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await H.tap(page, b[0], b[1]); await idle(); continue; }
      const u = await page.evaluate(() => __qa.ui()); await H.tap(page, u.spin.cx, u.spin.cy, 12);
      if (ph === 'ready') { await sleep([0, 200, 600, 900, 1000, 1100, 1250, 1500][ri(8)]);
        if (rnd() < 0.7) { const i = ri(20); await H.tap(page, u.cells[i].cx, u.cells[i].cy, 10); await sleep([0, 40, 120][ri(3)]); await H.tap(page, u.cells[i].cx, u.cells[i].cy, 10); }
        if (rnd() < 0.3) { const i = ri(20); await H.tap(page, u.cells[i].cx, u.cells[i].cy, 10); }
        await idle(); await sleep(120); const c = await check(); if (!c.modal && !c.sheet && c.phase === 'tool') { checks++; cells += c.n; if (c.bad.length) { bad.push({ r, k, when: 'tool', bad: c.bad, pops: await page.evaluate(() => __qa.pops()) }); if (bad.length <= 3) { await page.screenshot({ path: `/tmp/claude-0/s/179477471352/scratchpad/r8/pix-${W}-${bad.length}.png` }); require('fs').writeFileSync(`/tmp/claude-0/s/179477471352/scratchpad/r8/pix-${W}-${bad.length}-cv.png`, Buffer.from((await page.evaluate(() => document.getElementById('cv').toDataURL('image/png'))).split(',')[1], 'base64')); } } }
        // cook straight away (a lost evening: no swaps)
        const sel = await page.evaluate(() => __qa.ui().sel); if (sel >= 0) { await H.tap(page, u.cells[sel].cx, u.cells[sel].cy, 10); await sleep(50); }
        await H.tap(page, u.spin.cx, u.spin.cy, 12); }
      await idle(); await sleep(150); const c2 = await check(); if (!c2.modal && !c2.sheet && (c2.phase === 'ready' || c2.phase === 'tool')) { checks++; cells += c2.n; if (c2.bad.length) bad.push({ r, k, when: 'after cook', bad: c2.bad }); }
    }
  }
  console.log(`[${W}x${Hh}] invisible-ingredient hunt: ${N} evenings without swaps, ${checks} settled boards, ${cells} cells, bad ${bad.length}, errors ${errors.length}`, JSON.stringify(bad.slice(0, 5)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
