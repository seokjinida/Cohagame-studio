// Re-check (6bfe868): natural touch-only loop, stand-still feeding, stone basket, chop/pickup frame strips.
const path = require('path'), fs = require('fs');
const H = require(path.resolve(__dirname, '../../src/test/harness.js'));
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 620, R = {};
const st = p => p.evaluate(() => __qa.state());
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });
const logs = s => s.stack.filter(x => x === 'log').length, stones = s => s.stack.filter(x => x === 'stone').length;
async function steer(page, x, z, arrive, timeout = 20000, keep = false) {
  await H.touch(page, 'touchStart', JX, JY); await sleep(40); const t0 = Date.now(); let d = 1e9;
  while (Date.now() - t0 < timeout) { const s = await st(page); const dx = x - s.pos[0], dz = z - s.pos[1]; d = Math.hypot(dx, dz); if (d < arrive) break;
    const k = Math.min(1, d / 1.2) * 60 + 8; await H.touch(page, 'touchMove', JX + dx / d * k, JY + dz / d * k); await sleep(40); }
  if (!keep) await H.touch(page, 'touchEnd'); return d;
}
async function waitFor(page, fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(page); if (fn(s)) return s; await sleep(50); } return st(page); }
async function nearestTree(page, from) { const s = await st(page); return s.trees.filter(t => t.thawed && t.alive).sort((a, b) => Math.hypot(a.x - from[0], a.z - from[1]) - Math.hypot(b.x - from[0], b.z - from[1]))[0]; }
async function fill(page, label) {
  for (let k = 0; k < 6; k++) { const s = await st(page); if (logs(s) >= s.cap) return s; const t = await nearestTree(page, s.pos);
    await steer(page, t.x, t.z, 1.05);
    if (label) { for (let i = 0; i < 6; i++) { await shot(page, `${label}-${i}`); await sleep(80); } label = null; }
    await waitFor(page, q => logs(q) >= q.cap || !(q.trees.find(w => w.x === t.x && w.z === t.z) || {}).alive, 15000); }
  return st(page);
}
(async () => {
  const s = await H.open({ vibrateLog: true }); const { page, errors } = s;
  await shot(page, 'a00-title'); await H.tap(page, 195, 500); await sleep(400);
  const t0 = Date.now();
  let a = await fill(page, 'b-chop'); R.fill1 = { logs: logs(a), cap: a.cap, sim_t: +a.t.toFixed(1) };
  // walk past the fire while still holding (orbit r=1.4 for ~2.5s), then stop and release
  const h0 = (await st(page)).heat, lv0 = (await st(page)).level;
  await steer(page, 1.4, 0, 0.5, 15000, true);
  const tOrb = Date.now(); let ang = 0;
  while (Date.now() - tOrb < 2500) { const q = await st(page); ang = Math.atan2(q.pos[1], q.pos[0]) + 0.9; const tx = Math.cos(ang) * 1.4, tz = Math.sin(ang) * 1.4; const dx = tx - q.pos[0], dz = tz - q.pos[1], d = Math.hypot(dx, dz) || 1; await H.touch(page, 'touchMove', JX + dx / d * 60, JY + dz / d * 60); await sleep(40); }
  const orb = await st(page); R.orbit = { logsBefore: a.cap, logsAfterOrbit: logs(orb), fedWhileMoving: (orb.level - lv0) * 100 + orb.heat - h0 };
  await H.touch(page, 'touchEnd'); const tRel = Date.now();
  const fed1 = await waitFor(page, q => logs(q) < logs(orb), 3000); R.orbit.msToFirstFeedAfterRelease = Date.now() - tRel;
  for (let i = 0; i < 5; i++) { await shot(page, `c-feed-${i}`); await sleep(110); }
  await waitFor(page, q => logs(q) === 0, 5000); await sleep(900); await shot(page, 'c-feed-end');
  // hold finger still on joystick center (no release) at fire: should feed
  a = await fill(page); await steer(page, 0, 1.5, 0.5, 15000, true); await H.touch(page, 'touchMove', JX, JY);
  const hold = await waitFor(page, q => logs(q) === 0, 4000); R.holdCenterFeedsAll = logs(hold) === 0; await H.touch(page, 'touchEnd');
  // level cadence during natural play
  R.afterTwoTrips = { level: hold.level, sim_t: +hold.t.toFixed(1) };
  // backpack pad
  a = await fill(page); await steer(page, -3.4, 2.6, 0.5); await sleep(1500); await shot(page, 'd-build');
  let q = await st(page); R.bag = { cap: q.cap, padLvl: q.pads[0] };
  // stone basket: stand at nearest thawed rock 10s, then go chop
  const rk = await page.evaluate(() => { const s = __qa.state(); return null; });
  R.errors = errors; R.wall_s = (Date.now() - t0) / 1000;
  console.log(JSON.stringify(R, null, 1)); await s.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
