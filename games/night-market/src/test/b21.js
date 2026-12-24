// B-21 regression (deterministic): a tap that speeds up the animation right after a cook step has landed, followed by a frame whose
// timestamp is earlier than the tap (the main thread was busy), must not leave a cell half-faded. The page's clock and frames are
// driven by hand: requestAnimationFrame only queues, performance.now returns window.__now.
// Usage: LIBS=... node test/b21.js
const { open, launch } = require('./harness');
let fails = 0; const check = (ok, name, d) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d ? ' — ' + d : ''}`); };
const init = () => {
  window.__now = 1000; window.__raf = [];
  performance.now = () => window.__now;
  window.requestAnimationFrame = cb => { window.__raf.push(cb); return window.__raf.length; };
  window.__tick = t => { window.__now = t; const cbs = window.__raf.splice(0); for (const cb of cbs) cb(t); };
  window.__run = (ms, step) => { const end = window.__now + ms; while (window.__now < end) window.__tick(window.__now + step); };
  window.__settle = () => { for (let k = 0; k < 4000 && !(window.__qa && __qa.idle()); k++) window.__tick(window.__now + 16); window.__run(200, 16); };
};
(async () => {
  const browser = await launch();
  for (const [W, H] of [[390, 844], [360, 640]]) {
    const { page, errors, context } = await open({ browser, viewport: { width: W, height: H }, init });
    await page.waitForFunction(() => !!window.__qa, null, { timeout: 10000 });
    const res = await page.evaluate(() => {
      __qa.reset(9, 'tools', { noTips: true }); __qa.speed(1);
      const s = __qa.st; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 0;
      // one cookable group in the top-left (떡 + 꼬치 → 떡꼬치), nothing else cooks
      s.board = 'tteok kkochi banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat'.split(' ');
      __qa.sync(); __settle();
      const spin = document.getElementById('bSpin'), cv = document.getElementById('cv'), fr = document.getElementById('frame').getBoundingClientRect();
      spin.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      // small frames until the cook step lands: the consumed cell (1, the one that is not the result) stops being drawn
      const drawnAt = i => { const d = __qa.drawn()[i]; return d && d.s; };
      let landedAt = -1, frames = 0;
      for (; frames < 3000; frames++) { const before = drawnAt(0) && drawnAt(1); window.__tick(window.__now + 4); if (before && (!drawnAt(0) || !drawnAt(1))) { landedAt = window.__now; break; } }
      // the tap comes 12 ms after that frame; the next frame carries a timestamp from before the tap
      const fPrev = window.__now; window.__now = fPrev + 12;
      cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: fr.left + 6, clientY: fr.top + fr.height - 6 }));
      const hurried = __qa.hurry();
      window.__tick(fPrev + 1);
      const mid = __qa.vcells().slice(0, 2);
      __settle();
      const after = __qa.vcells()[1];
      if (__qa.st.phase === 'pick') { document.getElementById('bSkip').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); __settle(); }   // the real button: no resync of the drawn board
      // the next spin refills the consumed cells; every ingredient must be drawn whole
      __qa.st.swaps = 0; document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); __settle();
      const st = __qa.st, d = __qa.drawn(), bad = [];
      for (let i = 0; i < 20; i++) { const x = d[i], sy = st.board[i]; if (sy && (!x || x.a < 0.999 || Math.abs(x.size - x.full) > 0.5 || Math.abs(x.x - x.cx) > 1)) bad.push(`${i}:${sy} a=${x ? x.a.toFixed(2) : '-'} size=${x ? (x.size / x.full).toFixed(2) : '-'}`); }
      return { landedAt, hurried, phase: st.phase, bad, mid, after, fPrev };
    });
    if (process.env.DBG) console.log(JSON.stringify(res));
    check(res.landedAt > 0 && res.hurried === 3, `[${W}x${H}] setup: the tap landed just after the cook step's landing and sped the animation up`, `landed at ${res.landedAt}, hurry ${res.hurried}`);
    check(res.bad.length === 0 && res.after.a === 1 && res.after.sc === 1, `[${W}x${H}] B-21: after a speed-up tap and an earlier-stamped frame, every ingredient on the next board is drawn whole`, (res.bad.join('; ') || 'board whole') + `; consumed cell after the cook: a ${res.after.a.toFixed(2)} sc ${res.after.sc.toFixed(2)}`);
    check(errors.length === 0, `[${W}x${H}] no console errors`, errors.slice(0, 3).join(' | '));
    await context.close();
  }
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
