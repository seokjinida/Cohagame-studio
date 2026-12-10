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
  await shot(page, '01-title');
  // ---- G1: start, hint, joystick, reach the wheel ----
  await H.tap(page, 195, 500); const tStart = Date.now(); await sleep(400);
  let u = await ui(page); log('G1 hint after start', { mode: u.mode, hint: u.hint, guide: await page.evaluate(() => __qa.guide()) });
  await shot(page, '02-hint-arrow');
  // touch latency: touchstart -> #joy.on -> next frame
  await page.evaluate(() => { window.__l = {}; const j = document.getElementById('joy'); document.getElementById('frame').addEventListener('pointerdown', () => window.__l.t0 = performance.now(), { capture: true, once: true }); new MutationObserver((m, o) => { if (j.classList.contains('on')) { window.__l.t1 = performance.now(); requestAnimationFrame(() => window.__l.t2 = performance.now()); o.disconnect(); } }).observe(j, { attributes: true }); });
  await H.touch(page, 'touchStart', OX, OY); await sleep(150);
  const l = await page.evaluate(() => window.__l); log('G2 touch->joystick ms', +(l.t2 - l.t0).toFixed(1));
  const p0 = (await qs(page)).pos; await page.evaluate(() => { window.__mv = null; const t0 = performance.now(); const id = setInterval(() => { const q = __qa.state(); if (Math.hypot(q.vel[0], q.vel[1]) > 0.05) { window.__mv = performance.now() - t0; clearInterval(id); } }, 5); });
  await H.touch(page, 'touchMove', OX - 40, OY - 15); await sleep(250);
  log('G2 drag->movement ms (poll 5ms)', await page.evaluate(() => window.__mv && +window.__mv.toFixed(0)));
  await shot(page, '03-joystick-drag');
  await H.touch(page, 'touchEnd'); await sleep(200); log('G2 release hides joystick', !(await ui(page)).joy);
  // ---- first minute by touch, following the guide arrow ----
  const M = { wheelAt: null, firstYellow: null, firstRed: null, firstCash: null, firstBuild: null, maxR: 0 };
  const el = () => (Date.now() - tStart) / 1000;
  const poll = async () => { const q = await qs(page); const g = await ui(page); if (q.stack.length) M.maxR = Math.max(M.maxR, q.r);
    if (!M.firstYellow && q.stack.length && q.r >= 0.6) { M.firstYellow = el(); await shot(page, '04-first-warning'); }
    if (!M.firstRed && q.stack.length && q.r >= 0.85) M.firstRed = el();
    if (!M.firstCash && q.money > 0) M.firstCash = el(); };
  for (let k = 0; k < 40 && !M.firstBuild; k++) {
    const g = await page.evaluate(() => __qa.guide()); const q = await qs(page);
    if (q.built[0]) { M.firstBuild = el(); break; }
    if (g.kind === 'pick') { await driveTo(page, g.pos[0], g.pos[1], { onPoll: poll, r: 0.6 }); if (!M.wheelAt) M.wheelAt = el(); // wait until 4 pots (full)
      for (let i = 0; i < 60; i++) { const s = await qs(page); if (s.slots >= s.cap) break; await sleep(100); } if (!R.shotCarry) { R.shotCarry = 1; } }
    else if (g.kind === 'drop') { await driveTo(page, g.pos[0], g.pos[1], { onPoll: poll, r: 0.6 }); if (!R.shotTower) { R.shotTower = 1; } for (let i = 0; i < 30; i++) { if (!(await qs(page)).stack.length) break; await sleep(100); } }
    else await driveTo(page, g.pos[0], g.pos[1], { onPoll: poll, r: 0.6 });
    if (!M.firstCash && (await qs(page)).money > 0) { M.firstCash = el(); await shot(page, '05-first-sale'); }
    await poll();
  }
  await sleep(300); await shot(page, '06-first-build');
  log('first minute (s since start tap)', Object.fromEntries(Object.entries(M).map(([k, v]) => [k, v == null ? null : +v.toFixed(1)])));
  // ---- sheet + upgrades by touch ----
  await page.evaluate(() => __qa.setMoney(300));
  await driveTo(page, 3.6, 0, { r: 0.4 }); await sleep(500); u = await ui(page); log('sheet opens on bench', u.sheetOpen);
  const cardBox = async id => page.evaluate(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  for (const id of ['rope', 'rack', 'shoes']) { const [x, y] = await cardBox(id); await H.tap(page, x, y); await sleep(120); }
  await sleep(200); await shot(page, '07-upgrade-toast-chip'); u = await ui(page);
  log('upgrade feedback', { toasts: u.toasts, chips: u.chips, ropeBands: u.ropeBands, jige: u.jigeLevel, shoe: u.shoeColor, money: u.money });
  await page.evaluate(() => __qa.setMoney(0)); { const [x, y] = await cardBox('rope'); await H.tap(page, x, y); await sleep(80); }
  log('buy without money: card shake class', await page.evaluate(() => document.querySelector('.card[data-id="rope"]').className));
  // ---- spill by touch: 6 pots, rope back to 0, full-speed run then hard 180 ----
  await page.evaluate(() => { __qa.setUpgrades({ rope: 0, shoes: 0, rack: 1 }); });
  await driveTo(page, 0, 6, { r: 0.6 }); await page.evaluate(() => __qa.setStack('pot', 6));
  const trace = []; const sp0 = (await qs(page)).stats.spills; await page.evaluate(() => { window.__vib.length = 0; });
  await H.touch(page, 'touchStart', OX, OY); await H.touch(page, 'touchMove', OX, OY - 60);   // run up (-z)
  const tt = Date.now(); let flipped = false, spillT = null;
  while (Date.now() - tt < 4000) { const q = await qs(page), g = await ui(page); trace.push([Date.now() - tt, +q.r.toFixed(2), g.gaugeColor, g.knobColor, q.stats.spills]);
    if (!flipped && Date.now() - tt > 1300) { flipped = true; await H.touch(page, 'touchMove', OX, OY + 60); }
    if (q.stats.spills > sp0 && !spillT) { spillT = Date.now() - tt; await sleep(120); await shot(page, '08-spill-reason'); }
    await sleep(25); }
  await H.touch(page, 'touchEnd'); u = await ui(page);
  const firstYellow = trace.find(t => t[1] >= 0.6), firstRed = trace.find(t => t[1] >= 0.85);
  log('spill by touch U-turn', { spillAtMs: spillT, flipAt: 1300, yellowAt: firstYellow && firstYellow[0], redAt: firstRed && firstRed[0], vib: await page.evaluate(() => window.__vib.slice(0, 8)) });
  await sleep(400); u = await ui(page); log('spill text + tip', { reasons: u.reasons, tip: u.tip }); await shot(page, '09-spill-tip');
  // ---- network / errors so far ----
  log('requests', [...new Set(requests.map(r => r.replace(/\?.*/, '')))]);
  // ---- hidden tab: open another tab in front ----
  await page.evaluate(() => __qa.setStack('pot', 3));
  const ctx = page.context(); const t1 = (await qs(page)).t; const p2 = await ctx.newPage(); await p2.goto('about:blank'); await p2.bringToFront(); await sleep(1500);
  const hidden = await page.evaluate(() => document.hidden); const t2 = (await qs(page)).t; await page.bringToFront(); await p2.close(); await sleep(800); const t3 = (await qs(page)).t;
  if (!hidden) { await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); const a = (await qs(page)).t; await sleep(1200); const b = (await qs(page)).t; await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(600); const c = (await qs(page)).t; log('hidden tab (simulated visibilitychange)', { pausedAdvance: +(b - a).toFixed(3), resumedAdvance: +(c - b).toFixed(3) }); }
  else log('hidden tab (real background tab)', { hidden, advanceWhileHidden: +(t2 - t1).toFixed(3), advanceAfter: +(t3 - t2).toFixed(3) });
  // ---- reload keeps progress ----
  await page.evaluate(() => __qa.setMoney(123)); await page.evaluate(() => __qa.save()); const before = await qs(page);
  await page.reload(); await page.waitForFunction(() => window.__wpReady === true); await H.tap(page, 195, 500); await sleep(300); const after = await qs(page);
  log('reload keeps progress', { same: before.money === after.money && JSON.stringify(before.built) === JSON.stringify(after.built) && JSON.stringify(before.upg) === JSON.stringify(after.upg), before: [before.money, before.built.filter(Boolean).length, before.upg], after: [after.money, after.built.filter(Boolean).length, after.upg, after.stack.length], hint: (await ui(page)).hint });
  // ---- corrupt saves ----
  for (const bad of ['{bad json', '{"v":1,"money":"abc","built":"x","upg":{"rack":99,"rope":-3},"stock":{"kiln":{"inQ":"zzz"}}}', '{"v":1,"money":50,"stats":null,"stock":{"carry":["pot","nope","pot"]}}']) {
    const e0 = errors.length; await page.evaluate(b => localStorage.setItem('wobbly-pottery.v1', b), bad); await page.reload(); await page.waitForFunction(() => window.__wpReady === true); await H.tap(page, 195, 500); await sleep(400);
    const q = await qs(page); log('corrupt save ' + bad.slice(0, 18), { mode: q.mode, money: q.money, upg: q.upg, stack: q.stack, newErrors: errors.slice(e0) }); }
  // ---- completion screen ----
  await page.evaluate(() => { __qa.reset(5, 'all'); __qa.live(true); __qa.setMoney(720); __qa.setPos(0, -6.5); });
  await driveTo(page, 0, -9, { r: 0.6, timeout: 8000 }); await H.touch(page, 'touchStart', OX, OY); await sleep(200); await H.touch(page, 'touchEnd');
  await page.waitForFunction(() => __qa.ui().done, null, { timeout: 15000 }).catch(() => {});
  await sleep(500); await shot(page, '10-complete'); u = await ui(page);
  log('completion screen', { done: u.done, text: await page.evaluate(() => document.querySelector('#done .panel').innerText.replace(/\n+/g, ' | ')) });
  let b = await page.evaluate(() => { const r = document.getElementById('bCont').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; });
  await H.tap(page, b[0], b[1]); await sleep(500); let q = await qs(page); u = await ui(page);
  log('계속 장사하기', { mode: q.mode, free: q.free, doneHidden: !u.done, padsVisible: u.padVisible.filter(Boolean).length, guide: await page.evaluate(() => __qa.guide()), btn: b.slice(2) });
  await driveTo(page, -2, -2, { r: 0.8, timeout: 3000 }); log('free play moves', (await qs(page)).pos.map(v => +v.toFixed(2)));
  await page.reload(); await page.waitForFunction(() => window.__wpReady === true); await H.tap(page, 195, 500); await sleep(400); q = await qs(page); log('reload in free play', { mode: q.mode, free: q.free, done: q.done });
  await page.evaluate(() => { __qa.reset(6, 'all'); __qa.live(true); __qa.setMoney(720); __qa.setPos(0, -6.5); });
  await driveTo(page, 0, -9, { r: 0.6, timeout: 8000 }); await page.waitForFunction(() => __qa.ui().done, null, { timeout: 15000 }).catch(() => {});
  b = await page.evaluate(() => { const r = document.getElementById('bReset').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await H.tap(page, b[0], b[1]); await sleep(500); q = await qs(page); u = await ui(page);
  log('처음부터', { mode: q.mode, money: q.money, built: q.built.filter(Boolean).length, upg: q.upg, hint: u.hint, best: await page.evaluate(() => JSON.parse(localStorage.getItem('wobbly-pottery.v1')).best) });
  await shot(page, '11-restart');
  // ---- fps (software rendering) ----
  await page.evaluate(() => { __qa.reset(7, 'all'); __qa.live(true); }); await sleep(3000); const f1 = (await qs(page)).fps;
  await page.evaluate(() => __qa.stress()); await sleep(1500); const f2 = (await qs(page)).fps; log('fps (SwiftShader, dpr1)', { normal: +f1.toFixed(1), shards200: +f2.toFixed(1), customers: (await ui(page)).customers });
  log('console errors (main session)', errors);
  await browser.close();
  // ---- landscape ----
  ({ browser, page, errors } = await H.open({ viewport: { width: 844, height: 390 } }));
  const fr = await page.evaluate(() => { const r = document.getElementById('frame').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  log('landscape frame', { rect: fr.map(Math.round), ratio: +(fr[3] / fr[2]).toFixed(3), centred: Math.abs(fr[0] + fr[2] / 2 - 422) < 2 });
  await H.tap(page, 422, 200); await sleep(400); await shot(page, '12-landscape'); log('landscape errors', errors); await browser.close();
  // ---- blocked storage ----
  ({ browser, page, errors } = await H.open({ noStorage: true })); await H.tap(page, 195, 500); await sleep(300); await driveTo(page, -3.3, 0, { timeout: 4000 });
  log('blocked storage', { errors, stack: (await qs(page)).stack.length }); await browser.close();
  // ---- dpr 2 fps ----
  ({ browser, page, errors } = await H.open({ dpr: 2 })); await page.evaluate(() => { __qa.reset(7, 'all'); __qa.live(true); }); await sleep(3000); log('fps (SwiftShader, dpr2)', +(await qs(page)).fps.toFixed(1)); await browser.close();
  fs.writeFileSync(path.join(OUT, 'touch-results.json'), JSON.stringify(R, null, 1));
})().catch(e => { console.error('FATAL', e); process.exit(1); });
