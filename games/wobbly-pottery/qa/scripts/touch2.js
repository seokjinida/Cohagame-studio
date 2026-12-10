// QA real-touch session at 390x844 (CDP touch events, real-time play, SwiftShader). Uses src/test/harness.js only for
// CDN routing / phone emulation. Usage: LIBS=... NODE_PATH=<global node_modules> node touch.js <outDir>
const fs = require('fs'), path = require('path');
const H = require(path.resolve(__dirname, '../../src/test/harness.js'));
const OUT = process.argv[2] || '/tmp/wpq'; fs.mkdirSync(OUT, { recursive: true });
const R = {}; const log = (k, v) => { R[k] = v; console.log(k.padEnd(28), JSON.stringify(v)); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const qs = p => p.evaluate(() => __qa.state()), ui = p => p.evaluate(() => __qa.ui());
const OX = 195, OY = 640;   // where the thumb lands
// live touch steering toward a world point, following WPSim.findPath waypoints. Returns when within r or timeout.
async function driveTo(page, tx, tz, { r = 0.5, mag = 1, timeout = 15000, onPoll } = {}) {
  const t0 = Date.now(); await H.touch(page, 'touchStart', OX, OY); await sleep(30);
  let res = false;
  while (Date.now() - t0 < timeout) {
    const s = await page.evaluate(([tx, tz]) => { const q = __qa.state(); const tmp = WPSim.create(1); tmp.built = q.built.slice(); WPSim._resetObs(); const pth = WPSim.findPath(tmp, q.pos[0], q.pos[1], tx, tz); WPSim._resetObs(); return { pos: q.pos, wp: pth[0] }; }, [tx, tz]);
    const dEnd = Math.hypot(tx - s.pos[0], tz - s.pos[1]); if (dEnd < r) { res = true; break; }
    const dx = s.wp[0] - s.pos[0], dz = s.wp[1] - s.pos[1], d = Math.hypot(dx, dz) || 1, L = 8 + 52 * mag;
    await H.touch(page, 'touchMove', OX + dx / d * L, OY + dz / d * L);
    if (onPoll) await onPoll();
    await sleep(60);
  }
  await H.touch(page, 'touchEnd'); return res;
}
(async () => {
  let { browser, page, errors, requests } = await H.open({ vibrateLog: true });
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForFunction(() => window.__wpReady === true);
  await H.tap(page, 195, 500); await sleep(300);
  // in-page latency: pointermove -> first rendered frame with velocity
  await page.evaluate(() => { window.__m = {}; document.getElementById('frame').addEventListener('pointermove', () => { if (window.__m.t0) return; window.__m.t0 = performance.now(); const chk = () => { const q = __qa.state(); if (Math.hypot(q.vel[0], q.vel[1]) > 0.05) { window.__m.t1 = performance.now(); requestAnimationFrame(() => window.__m.t2 = performance.now()); } else requestAnimationFrame(chk); }; requestAnimationFrame(chk); }, { capture: true }); });
  await H.touch(page, 'touchStart', OX, OY); await sleep(50); await H.touch(page, 'touchMove', OX - 40, OY - 15); await sleep(300); await H.touch(page, 'touchEnd');
  const m = await page.evaluate(() => window.__m); log('G2 pointermove->moving frame ms', { simMoving: +(m.t1 - m.t0).toFixed(1), painted: +(m.t2 - m.t0).toFixed(1) });
  // sheet + upgrades by touch
  await page.evaluate(() => { __qa.reset(3, 'bench'); __qa.live(true); __qa.setMoney(300); });
  const ok = await driveTo(page, 3.6, 0, { r: 0.45 }); await sleep(600); let u = await ui(page); log('sheet opens on bench', { arrived: ok, pos: (await qs(page)).pos.map(v => +v.toFixed(2)), open: u.sheetOpen });
  await shot(page, '07a-sheet');
  const cardBox = async id => page.evaluate(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; }, id);
  for (const id of ['rope', 'rack', 'shoes']) { const [x, y] = await cardBox(id); await H.tap(page, x, y); await sleep(150); }
  await sleep(150); await shot(page, '07-upgrade-toast-chip'); u = await ui(page);
  log('upgrade feedback', { toasts: u.toasts, chips: u.chips, ropeBands: u.ropeBands, jige: u.jigeLevel, shoe: u.shoeColor, money: u.money, card: (await cardBox('rope')).slice(2) });
  await page.evaluate(() => __qa.setMoney(0)); { const [x, y] = await cardBox('rope'); await H.tap(page, x, y); await sleep(60); }
  log('buy without money', await page.evaluate(() => { const c = document.querySelector('.card[data-id="rope"]'); return { cls: c.className, costColor: getComputedStyle(c.querySelector('.cost')).color }; }));
  // joystick still usable outside the sheet while it is open
  await H.touch(page, 'touchStart', 195, 300); await sleep(80); log('joystick usable above open sheet', (await ui(page)).joy); await H.touch(page, 'touchEnd');
  // clean spill by touch: stand still 1.5 s with 6 pots, run up 1.3 s, flick to the right (90 deg) ; then a U-turn case
  for (const [name, fx, fy, stack, rope, shoes] of [['90deg pot6 shoes0', 60, 0, 6, 0, 0], ['90deg pot6 shoes1', 60, 0, 6, 0, 1], ['U-turn pot6', 0, 60, 6, 0, 0], ['90deg pot4 shoes0', 60, 0, 4, 0, 0]]) {
    await page.evaluate(([n, r, s]) => { __qa.reset(11, 'bench'); __qa.live(true); __qa.setUpgrades({ rack: 1, rope: r, shoes: s }); __qa.setPos(-2, 8); __qa.setStack('pot', n); window.__vib.length = 0; }, [stack, rope, shoes]);
    await sleep(1500); const trace = []; const sp0 = (await qs(page)).stats.spills; let spillT = null, flipped = false, rs = null, tip = null;
    await H.touch(page, 'touchStart', OX, OY); await H.touch(page, 'touchMove', OX, OY - 60); const tt = Date.now();
    while (Date.now() - tt < 3200) { const q = await qs(page), g = await ui(page); trace.push([Date.now() - tt, +q.r.toFixed(2), g.gaugeColor]);
      if (!flipped && Date.now() - tt > 1300) { flipped = Date.now() - tt; await H.touch(page, 'touchMove', OX + fx, fy ? OY + fy : OY); }
      if (q.stats.spills > sp0 && !spillT) { spillT = Date.now() - tt; await sleep(150); const g2 = await ui(page); rs = g2.reasons; tip = g2.tip; await shot(page, '08-spill-' + name.replace(/\s/g, '_')); }
      await sleep(20); }
    await H.touch(page, 'touchEnd');
    const after = trace.filter(t => t[0] >= flipped); const y = after.find(t => t[1] >= 0.6), r = after.find(t => t[1] >= 0.85);
    log('touch ' + name, { flipAt: flipped, maxR: Math.max(...trace.map(t => t[1])), spillAt: spillT, yellowAt: y && y[0], redAt: r && r[0], reasons: rs, tip, vib: await page.evaluate(() => window.__vib.slice(0, 6)) });
  }
  // corrupt saves: block the game's save-on-hide during reload so the planted value survives
  for (const bad of ['{bad json', '{"v":1,"money":"abc","built":"x","upg":{"rack":99,"rope":-3},"stock":{"kiln":{"inQ":"zzz"}}}', '{"v":1,"money":50,"built":[true,true],"stats":null,"stock":{"carry":["pot","nope","pot"]}}', '{"v":1,"money":1e309,"pads":[1e9],"upg":{"rack":"2"}}']) {
    const e0 = errors.length;
    await page.evaluate(b => { window.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true); window.addEventListener('pagehide', e => e.stopImmediatePropagation(), true); window.addEventListener('beforeunload', e => e.stopImmediatePropagation(), true); localStorage.setItem('wobbly-pottery.v1', b); }, bad);
    await page.reload(); await page.waitForFunction(() => window.__wpReady === true); const stored = await page.evaluate(() => localStorage.getItem('wobbly-pottery.v1')); await H.tap(page, 195, 500); await sleep(400);
    const q = await qs(page); log('corrupt save ' + bad.slice(0, 22), { plantedSurvived: stored === bad, mode: q.mode, money: q.money, built: q.built.filter(Boolean).length, pads0: q.pads[0], upg: q.upg, stack: q.stack, newErrors: errors.slice(e0) }); }
  // 처음부터
  await page.evaluate(() => { __qa.reset(6, 'all'); __qa.live(true); __qa.setMoney(720); __qa.setPos(0, -6.5); });
  await driveTo(page, 0, -9, { r: 0.6, timeout: 8000 }); await page.waitForFunction(() => __qa.ui().done, null, { timeout: 15000 }).catch(() => {});
  log('done screen before 처음부터', (await ui(page)).done);
  const b = await page.evaluate(() => { const r = document.getElementById('bReset').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; });
  await H.tap(page, b[0], b[1]); await sleep(600); const q = await qs(page); u = await ui(page);
  log('처음부터', { btn: b, mode: q.mode, money: q.money, built: q.built.filter(Boolean).length, upg: q.upg, hint: u.hint, doneHidden: !u.done, best: await page.evaluate(() => JSON.parse(localStorage.getItem('wobbly-pottery.v1')).best) });
  await shot(page, '11-restart');
  log('console errors', errors);
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
