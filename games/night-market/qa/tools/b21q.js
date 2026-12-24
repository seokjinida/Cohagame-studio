// QA B-21 check (independent of src/test/b21.js): the page clock and frames are driven by hand, taps are real CDP touches.
// For several cook layouts, a speed-up tap is put at every frame of the cook playback (not only at the landing), with the tap stamped
// G ms after the last frame and the next frame stamped B ms after that last frame (B < G: a frame stamped before the tap).
// After the playback, after skipping the pick and after the next spin, every cell holding an ingredient must be drawn whole
// (vcells a=1, sc=1, dx=dy=0 and drawn() alpha 1, full size, in its cell). Usage: NM_SRC=<html> LIBS=... node b21q.js <w> <h>
const H = require('../../src/test/harness');
const [W, Hh] = [+process.argv[2] || 375, +process.argv[3] || 667];
const init = () => {
  window.__now = 1000; window.__raf = [];
  performance.now = () => window.__now;
  window.requestAnimationFrame = cb => { window.__raf.push(cb); return window.__raf.length; };
  window.__tick = t => { window.__now = t; const cbs = window.__raf.splice(0); for (const cb of cbs) cb(t); };
  window.__settle = () => { for (let k = 0; k < 5000 && !(window.__qa && __qa.idle()); k++) window.__tick(window.__now + 16); for (let k = 0; k < 15; k++) window.__tick(window.__now + 16); };
};
const LAYOUTS = {
  // 떡 + 꼬치 → 떡꼬치 (2 cells, horizontal)
  two: 'tteok kkochi banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat',
  // vertical pair in the middle
  vert: 'banjuk pat banjuk pat banjuk pat banjuk tteok banjuk pat banjuk pat kkochi pat banjuk pat banjuk pat banjuk pat',
  // two groups on one board
  twoGroups: 'tteok kkochi banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat tteok kkochi',
};
(async () => {
  const browser = await H.launch(); const out = { cases: 0, bad: [], hurried: 0 };
  for (const [name, board] of Object.entries(LAYOUTS).filter(([n]) => !process.argv[4] || n === process.argv[4])) for (const [G, B] of [[12, 1], [30, 2], [45, 0], [8, 4]]) {
    // number of frames of the cook playback (4 ms frames)
    const { page, errors, context } = await H.open({ browser, viewport: { width: W, height: Hh }, init });
    await page.waitForFunction(() => !!window.__qa, null, { timeout: 10000 });
    for (let f = 0; ; f += 4) {
      const prep = await page.evaluate(b => { __qa.reset(9, 'tools', { noTips: true }); __qa.speed(1); const s = __qa.st; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 0; s.undo = []; s.board = b.split(' '); __qa.sync(); __settle(); const u = __qa.ui(); return { spin: u.spin, cell: u.cells[19] }; }, board);
      await H.tap(page, prep.spin.cx, prep.spin.cy, 5);   // 요리!
      const r = await page.evaluate(f => { let n = 0; while (n < f && !__qa.idle()) { window.__tick(window.__now + 4); n++; } return { reached: n, idle: __qa.idle(), fPrev: window.__now }; }, f);
      if (r.idle || r.reached < f) break;
      // the tap comes G ms after the last frame (clock moved), then a frame stamped only B ms after that frame
      await page.evaluate(G => { window.__now += G; }, G);
      await H.tap(page, prep.cell.cx, prep.cell.cy, 5);
      const res = await page.evaluate(([fPrev, B]) => {
        window.__tick(fPrev + B); __settle();
        const chk = when => { const v = __qa.vcells(), d = __qa.drawn(), st = __qa.st, o = []; for (let i = 0; i < 20; i++) { const sy = st.board[i]; if (!sy) continue; const c = v[i], x = d[i]; if (c.a < 0.999 || c.sc < 0.999 || Math.abs(c.dx) > 0.5 || Math.abs(c.dy) > 0.5 || !x || x.s !== sy || Math.abs(x.size - x.full) > 0.5 || Math.abs(x.x - x.cx) > 1 || (x.a < 0.999 && !(x.a > 0.44 && x.a < 0.46))) o.push(`${when}:${i}:${sy} a=${c.a.toFixed(2)} sc=${c.sc.toFixed(2)} dx=${Math.round(c.dx)}`); } return o; };
        const bad = chk('after-cook');
        if (__qa.st.phase === 'pick') { document.getElementById('bSkip').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); __settle(); }
        if (__qa.st.phase === 'ready') { document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); __settle(); bad.push(...chk('next-spin')); }
        // the consumed cells also keep no leftover fade even when empty
        const v = __qa.vcells(); for (let i = 0; i < 20; i++) if (v[i].a < 0.999 || v[i].sc < 0.999) { if (!bad.some(b => b.includes(':' + i + ':'))) bad.push(`vb:${i} a=${v[i].a.toFixed(2)} sc=${v[i].sc.toFixed(2)}`); }
        return { bad, phase: __qa.st.phase };
      }, [r.fPrev, B]);
      out.cases++; if (res.bad.length) out.bad.push({ name, G, B, f, bad: res.bad.slice(0, 3) });
    }
    if (errors.length) out.bad.push({ name, G, B, errors: errors.slice(0, 2) });
    await context.close();
  }
  const byFrame = {}; for (const b of out.bad) byFrame[b.name + ' G' + b.G + '/B' + b.B] = (byFrame[b.name + ' G' + b.G + '/B' + b.B] || 0) + 1;
  console.log(`[${W}x${Hh}] ${process.argv[4] || 'all'} ${process.env.NM_SRC ? require('path').basename(process.env.NM_SRC) : 'src'}: cases ${out.cases}, stuck ${out.bad.length}`, JSON.stringify(byFrame), JSON.stringify(out.bad.slice(0, 3)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
