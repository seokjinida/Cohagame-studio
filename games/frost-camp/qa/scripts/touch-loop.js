// Independent QA: natural full loop from title using only real CDP touch (no setStack/setPos).
const path = require('path'), fs = require('fs');
const H = require(require('path').resolve(__dirname, '../../src/test/harness.js'));
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 620; const R = {};
const st = p => p.evaluate(() => __qa.state()); const ui = p => p.evaluate(() => __qa.ui());
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });
async function walkTo(page, x, z, arrive, timeout = 20000) {
  await H.touch(page, 'touchStart', JX, JY); await sleep(40);
  const t0 = Date.now(); let d = 1e9;
  while (Date.now() - t0 < timeout) { const s = await st(page); const dx = x - s.pos[0], dz = z - s.pos[1]; d = Math.hypot(dx, dz); if (d < arrive) break;
    const k = Math.min(1, d / 1.2) * 60 + 8; await H.touch(page, 'touchMove', JX + dx / d * k, JY + dz / d * k); await sleep(40); }
  await H.touch(page, 'touchEnd'); return d;
}
async function waitFor(page, fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(page); if (fn(s)) return s; await sleep(50); } return st(page); }
async function burst(page, name, n, gap) { for (let i = 0; i < n; i++) { await shot(page, `${name}-${i}`); await sleep(gap); } }
(async () => {
  const s = await H.open({ vibrateLog: true }); const { page, errors } = s;
  await shot(page, 'a00-title');
  await H.tap(page, 195, 500); await sleep(400);
  const u0 = await ui(page); R.mode = u0.mode; R.hint = u0.hint;
  // G1: joystick
  const p0 = (await st(page)).pos;
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX, JY - 55); await sleep(600);
  const ujoy = await ui(page); await shot(page, 'a01-joystick'); await H.touch(page, 'touchEnd');
  const p1 = (await st(page)).pos; R.joy = { visible: ujoy.joy, dz: +(p1[1] - p0[1]).toFixed(2) };
  // trees from sim state
  const trees = await page.evaluate(() => __qa.state().trees.filter(t => t.thawed && t.alive !== false));
  const t0 = Date.now(); let fedLv = null;
  let loops = 0, lastS;
  async function chopTrip(label) {
    let s = await st(page);
    const tr = trees.filter(t => true).sort((a, b) => Math.hypot(a.x - s.pos[0], a.z - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.z - s.pos[1]));
    for (const t of tr) { const cur = (await st(page)).trees.find(q => q.x === t.x && q.z === t.z); if (cur && cur.alive === false) continue;
      await walkTo(page, t.x, t.z, 1.05);
      if (label) { await burst(page, label, 4, 90); label = null; }
      s = await waitFor(page, q => q.stack.length >= q.cap || (q.trees.find(w => w.x === t.x && w.z === t.z) || {}).alive === false, 15000);
      if (s.stack.length >= s.cap) return s; }
    return s;
  }
  // trip 1: chop until full
  let sA = await chopTrip('b-chop'); R.trip1 = { stack: sA.stack.length, cap: sA.cap, sec: (Date.now() - t0) / 1000 };
  await shot(page, 'b-full');
  // feed
  await walkTo(page, 0, 1.6, 0.6); await burst(page, 'c-feed', 5, 120);
  let sB = await waitFor(page, q => q.stack.length === 0, 5000); await sleep(1300); await shot(page, 'c-feed-melt-end');
  R.afterFeed1 = { level: sB.level, heat: sB.heat, fuel: +sB.fuel.toFixed(1), thawR: sB.thawR, effR: +sB.effR.toFixed(2), sec: (Date.now() - t0) / 1000 };
  // keep chopping/feeding until Lv1 (should be already)
  while ((await st(page)).level < 1 && loops++ < 4) { await chopTrip(); await walkTo(page, 0, 1.6, 0.6); await waitFor(page, q => q.stack.length === 0, 5000); }
  R.lv1sec = (Date.now() - t0) / 1000;
  // trip for backpack pad (5 logs)
  const pads0 = (await st(page)).pads; R.padsVisible = JSON.stringify(pads0).slice(0, 300);
  await chopTrip(); await shot(page, 'd-pad-before-walk');
  await walkTo(page, -3.4, 2.6, 0.5); await burst(page, 'd-pay', 6, 100);
  await sleep(1500); await shot(page, 'd-build-end');
  const sC = await st(page); R.afterPad = { cap: sC.cap, stack: sC.stack.length, sec: (Date.now() - t0) / 1000, level: sC.level };
  // feed leftover logs
  await walkTo(page, 0, 1.6, 0.6); await waitFor(page, q => q.stack.length === 0, 4000);
  // stone trap: stand next to the Lv1 rock by touch
  await walkTo(page, 2.4 + 1.0, 6.1, 0.35); 
  const sD = await waitFor(page, q => q.stack.length >= 4, 12000); await sleep(800);
  await shot(page, 'e-stones');
  const tr2 = trees.sort((a, b) => Math.hypot(a.x - 2.4, a.z - 6.1) - Math.hypot(b.x - 2.4, b.z - 6.1))[0];
  await walkTo(page, 0, 1.6, 0.6); await sleep(1500); const sE = await st(page);
  R.stoneTrap = { stack: sE.stack.join(','), cap: sE.cap, heatBefore: sD.heat, heatAfterFire: sE.heat };
  await shot(page, 'e-stones-at-fire');
  // low fuel readability: let real time pass? use setFuel only for screenshot of ring states
  await page.evaluate(() => __qa.setFuel(40)); await sleep(800); await shot(page, 'f-ring-fuel40');
  await page.evaluate(() => __qa.setFuel(5)); await sleep(1500); await shot(page, 'f-ring-fuel5');
  await page.evaluate(() => __qa.setFuel(40)); await sleep(300);
  // save + reload
  const before = await st(page); await page.evaluate(() => __qa.save());
  await page.reload(); await page.waitForFunction(() => window.__fcReady === true, null, { timeout: 30000 }); await sleep(500);
  await shot(page, 'g-after-reload');
  await H.tap(page, 195, 500); await sleep(500);
  const after = await st(page);
  R.save = { before: { level: before.level, heat: before.heat, fuel: +before.fuel.toFixed(1), pads: before.pads.map(p => p.lvl).join(''), stack: before.stack.length }, after: { level: after.level, heat: after.heat, fuel: +after.fuel.toFixed(1), pads: after.pads.map(p => p.lvl).join(''), stack: after.stack.length } };
  R.errors = errors; R.vib = (await page.evaluate(() => window.__vib.length));
  console.log(JSON.stringify(R, null, 1));
  await s.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
