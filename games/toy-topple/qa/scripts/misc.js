// QA misc checks: visibility pause during motion, slow-motion on last robot, coins, powder upgrade, L15 physics cost.
const { open, drag, tap } = require('./h.js');
(async () => {
  const out = {};
  {
    const { browser, page, errors } = await open({ instrument: true }); page.setDefaultTimeout(0);
    // --- slow motion: real-time L1 clear, sample (realDt, gameDt) every frame
    await page.evaluate(() => { __tt.load(1); __tt.hold(false); __tt.fire(-2, 0.75); });
    const frames = await page.evaluate(() => new Promise(res => { const s = []; let lt = performance.now(), lg = __tt.state().t; const f = () => { const n = performance.now(), st = __tt.state(); s.push([+(n - lt).toFixed(1), +((st.t - lg) * 1000).toFixed(1), st.phase, st.robots[0].p[1]]); lt = n; lg = st.t; if (!st.resultShown && s.length < 2000) requestAnimationFrame(f); else res(s); }; requestAnimationFrame(f); }));
    const ratios = frames.filter(f => f[0] > 0).map(f => f[1] / Math.min(f[0], 33.4));
    const slow = frames.filter(f => f[0] > 0 && f[1] / Math.min(f[0], 33.4) < 0.5 && f[1] > 0);
    out.slowmo = { frames: frames.length, avgRealFrameMs: +(frames.reduce((a, f) => a + f[0], 0) / frames.length).toFixed(1), slowFrames: slow.length, slowSample: slow.slice(0, 3) };
    // --- visibility during motion (L12 explosion)
    await page.evaluate(() => { __tt.load(12); __tt.hold(false); __tt.fire(0, 0.25); });
    await page.waitForFunction(() => __tt.state().t > 1.5, null, { timeout: 20000 });
    const W = () => 0;
    const snapFn = () => globalThis.__qaWorld.bodies.filter(b => b.type === 1).map(b => [b.id, b.position.x, b.position.y, b.position.z, b.velocity.length()]);
    const before = await page.evaluate(snapFn);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    const tH0 = (await page.evaluate(() => __tt.state().t)); const pH0 = await page.evaluate(snapFn);
    await page.waitForTimeout(3000);
    const tH1 = (await page.evaluate(() => __tt.state().t)); const pH1 = await page.evaluate(snapFn);
    let movedHidden = 0; pH1.forEach(b => { const a = pH0.find(x => x[0] === b[0]); if (a) movedHidden = Math.max(movedHidden, Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3])); });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    const after = await page.evaluate((src) => new Promise(res => { const snap = eval(src); const s = [snap()]; let n = 0; const t = [__tt.state().t]; const f = () => { s.push(snap()); t.push(__tt.state().t); if (++n < 5) requestAnimationFrame(f); else res({ s, t }); }; requestAnimationFrame(f); }), '(' + snapFn.toString() + ')');
    let maxStep = 0, maxV = 0; for (let i = 1; i < after.s.length; i++) for (const b of after.s[i]) { const a = after.s[i - 1].find(x => x[0] === b[0]); if (a) maxStep = Math.max(maxStep, Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3])); maxV = Math.max(maxV, b[4]); }
    out.visibility = { tAtHide: tH0, tAfter3sHidden: tH1, maxMoveWhileHidden: +movedHidden.toFixed(4), movingBodiesAtHide: pH0.filter(b => b[4] > 0.5).length, tAfterResume: after.t, maxPerFrameMoveAfterResume: +maxStep.toFixed(3), maxSpeedAfterResume: +maxV.toFixed(1) };
    // --- coins: fresh save values
    out.coins = await page.evaluate(() => {
      const T = __tt; T.save.stars.fill(0); T.save.coins = 0; const r = [];
      const play = (seq) => { T.load(1); T.hold(true); for (const s of seq) { T.fire(s[0], s[1]); T.simulate(7); } T.simulate(6); return [T.state().won, T.save.stars[0], T.save.coins]; };
      r.push(['2shots(miss+hit)', play([[25, 0], [-2, 0.75]])]);
      r.push(['replay 1 shot', play([[-2, 0.75]])]);
      r.push(['replay 1 shot again', play([[-2, 0.75]])]);
      return r;
    });
    // --- powder upgrade effect: steel ball power 0.3 at L9 left stone tower
    out.powder = await page.evaluate(() => {
      const T = __tt, r = {};
      for (const lvl of [0, 2]) { T.save.upgrades.powder = lvl; T.load(9); T.hold(true); const b0 = T.state().blocksAlive; T.fire(-17, 0.3, 'steel'); T.simulate(4); r['powder' + lvl] = b0 - T.state().blocksAlive; }
      T.save.upgrades.powder = 0; return r;
    });
    // --- L15 physics cost during big explosion (CPU of this machine, not a phone)
    out.l15cost = await page.evaluate(() => {
      const T = __tt; T.load(15); T.hold(true); T.fire(0, 0.45, 'fire'); const ts = [];
      for (let k = 0; k < 240; k++) { const t0 = performance.now(); T.simulate(1 / 60); ts.push(performance.now() - t0); }
      ts.sort((a, b) => a - b); return { medianMs: +ts[120].toFixed(2), p95Ms: +ts[228].toFixed(2), maxMs: +ts[239].toFixed(2), blocksBroken: T.state().blocks - T.state().blocksAlive };
    });
    out.errors = errors;
    await browser.close();
  }
  console.log(JSON.stringify(out, null, 1));
})();
