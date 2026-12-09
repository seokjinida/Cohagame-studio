// QA criterion 8: real touch drag → direction/power mapping; preview dots vs actual ball path (pre-contact).
const { open, drag } = require('./h.js');
(async () => {
  const { browser, page } = await open(); page.setDefaultTimeout(0);
  await page.evaluate(() => { __tt.save.seenTutorial = true; __tt.unlockAll(); });
  const out = [];
  for (const [L, dx, dy] of [[1, 40, 60], [1, -40, 60], [8, 0, 165], [7, 60, 100], [15, -80, 30]]) {
    await page.evaluate(L => { __tt.load(L); __tt.hold(false); }, L);
    // expected per design: t=clamp((dy-15)/150), yaw=-dx*0.25
    const t = Math.min(1, Math.max(0, (dy - 15) / 150)), yaw = Math.max(-25, Math.min(25, -dx * 0.25));
    const pv = await page.evaluate(([y, t]) => __tt.preview(y, t).pts.map(p => [p.x, p.y, p.z]), [yaw, t]);
    await page.evaluate(() => __tt.hold(true));
    // perform drag while held: pointer events still processed; release fires
    await drag(page, 195, 500, 195 + dx, 500 + dy, 10);
    const fired = await page.evaluate(() => ({ shots: __tt.state().shots, b: __tt.balls()[0] }));
    // step and compare to preview dots at matching times (dotStep 0.06 = 3.6 physics steps → use 120Hz? compare every 0.06 by stepping 1/60 and interpolating)
    const path = await page.evaluate(() => { const p = []; for (let k = 0; k < 120; k++) { __tt.simulate(1 / 60); const b = __tt.balls()[0]; if (!b) break; p.push(b); } return p; });
    // cut the comparison at the ball's first contact (first step where its acceleration differs from gravity)
    const ana = await page.evaluate(([y, t]) => { const m = __tt.muzzle(), v = __tt.shotVel(y, t), g = __tt.CFG.gravity; const a = []; for (let k = 1; k <= 120; k++) { const tt = k / 60; a.push([m.x + v.x * tt, m.y + v.y * tt + 0.5 * g * tt * tt, m.z + v.z * tt]); } return a; }, [yaw, t]);
    let contactK = path.length; const g2 = -15 / 3600;
    for (let k = 1; k < path.length - 1; k++) { const ax = path[k + 1][0] - 2 * path[k][0] + path[k - 1][0], ay = path[k + 1][1] - 2 * path[k][1] + path[k - 1][1] - g2, az = path[k + 1][2] - 2 * path[k][2] + path[k - 1][2]; if (Math.hypot(ax, ay, az) > 0.002) { contactK = k; break; } }
    path.length = Math.min(path.length, contactK);
    let worst = 0, n = 0;
    for (let i = 0; i < pv.length; i++) { const tt = (i + 1) * 0.06; const k = tt * 60 - 1; const k0 = Math.floor(k), f = k - k0; if (k0 + 1 >= path.length) break;
      const q = path[k0].map((v, j) => v + (path[k0 + 1][j] - v) * f); const d = Math.hypot(q[0] - pv[i][0], q[1] - pv[i][1], q[2] - pv[i][2]); worst = Math.max(worst, d); n++; }
    out.push({ L, dx, dy, expectYaw: yaw, expectPower: +t.toFixed(3), shots: fired.shots, ballXAfter1s: path[59] ? +path[59][0].toFixed(2) : null, previewDotsCompared: n, maxDotErr: +worst.toFixed(3) });
  }
  console.log(JSON.stringify(out, null, 1)); await browser.close();
})();
