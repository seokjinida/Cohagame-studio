const fs = require('fs'), path = require('path');
const H = require('/home/user/game-studio/games/moving-day/src/test/harness.js');
const OUT = '/tmp/claude-0/s/179477471352/scratchpad/r2/qa'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 700; const log = {};
(async () => {
  const { page, errors, requests, browser } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui());
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const ts = x => page.evaluate(x => __qa.setTimeScale(x), x);
  const rect = id => page.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }, id);
  async function tapEl(id) { const r = await rect(id); await H.tap(page, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2); }
  await H.tap(page, 195, 500); await sleep(1500); await ts(2);
  let held = false;
  async function walkTo(x, y, arrive, ms, until) {
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 15000)) {
      const s = await st(); if (s.loading || s.cine > 0 || (until && until(s))) break;
      if (Math.hypot(x - s.pos[0], y - s.pos[1]) < arrive) break;
      const [dx, dy] = await page.evaluate(([x, y]) => __qa.steer(x, y), [x, y]);
      if (!held) { await H.touch(page, 'touchStart', JX, JY); held = true; await sleep(20); }
      await H.touch(page, 'touchMove', JX + dx * 55, JY + dy * 55); await sleep(30);
    }
    if (held) { await H.touch(page, 'touchEnd'); held = false; }
  }
  let snapDone = false, departDone = false, shopDone = false, reloadDone = false, ovl = false;
  async function load() {
    for (let k = 0; k < 40; k++) {
      let s = await st(); if (!s.loading) { await sleep(80); s = await st(); if (!s.loading) break; }
      if (!s.slots.length || !s.plan) { await sleep(100); continue; }
      if (s.stats.trips >= 1 && !log.hes) { log.hes = 1; await ts(1); await sleep(5600); await shot('q-hesitate-5s'); log.hint = (await st()).hint; log.rot = await rect('rotBtn'); log.go2 = await rect('goBtn'); await ts(2); s = await st(); }
      for (let r = 0; r < 4 && s.rot !== s.plan.rot; r++) { await tapEl('rotBtn'); await sleep(80); s = await st(); }
      if (!s.loading || !s.plan) continue;
      if (!ovl && (await ui()).go) { ovl = true; await sleep(300); log.goBtnLoading = await rect('goBtn'); log.shopBtn = await rect('shopBtn'); log.bed = await page.evaluate(() => __qa.bedScreen()); await shot('q-overlap-loading'); }
      const c = s.plan.idx, [x, y] = await page.evaluate(k => __qa.cellScreen(k), c[Math.floor(c.length / 2)]);
      if (!snapDone && s.truck.placed >= 1) { snapDone = true; await ts(1); await sleep(200); await shot('q-snap-0before');
        await H.tap(page, x, y); for (const d of [30, 60, 150, 350]) { await sleep(d === 30 ? 30 : d - [0,30,60,150][[30,60,150,350].indexOf(d)]); await shot('q-snap-' + d + 'ms'); } await ts(2); }
      else await H.tap(page, x, y);
      await sleep(200);
    }
  }
  const t0 = Date.now();
  while (Date.now() - t0 < 420000) {
    let s = await st(); if (s.h > 0) break;
    if (s.cine > 0) { await sleep(200); continue; }
    if (s.loading) { await load(); s = await st();
      // manual depart by real button tap once (after loading ends, still on ramp)
      if (!departDone && !s.loading && s.truck.state === 'parked' && s.truck.placed > 0 && (await ui()).go) {
        departDone = true; await ts(1); await shot('q-depart-0before'); await tapEl('goBtn');
        let prev = 0; for (const d of [150, 500, 900, 1400, 2000]) { await sleep(d - prev); prev = d; await shot('q-depart-' + d + 'ms'); }
        log.engine = (await ui()).engine; await ts(2);
      }
      continue; }
    if (!shopDone && s.coins >= 15 && !s.loading) {
      shopDone = true; await tapEl('shopBtn'); await sleep(300); await shot('q-shop-open');
      const up0 = JSON.stringify(s.up), cap0 = s.cap;
      const b = await page.evaluate(() => { const b = [...document.querySelectorAll('#cards button')].find(b => !b.disabled); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, b.dataset.id]; });
      if (b) { await H.tap(page, b[0], b[1]); await sleep(150); await shot('q-shop-bought'); log.shopTip = (await ui()).tip; }
      await tapEl('sheetClose'); await sleep(300);
      const s2 = await st(); log.buy = { item: b && b[2], up0, up1: JSON.stringify(s2.up), cap0, cap1: s2.cap, coins: [s.coins, s2.coins] };
      continue;
    }
    if (!reloadDone && departDone && s.stats.trips >= 1 && s.truck.state === 'parked' && !s.stack.length && !s.big) {
      reloadDone = true; await page.evaluate(() => __qa.save()); await sleep(300);
      const a = await st(); const pick = q => ({ h: q.h, coins: q.coins, up: q.up, delivered: q.delivered, truckPlaced: q.truck.placed, itemsS: q.items.map(i => i.s).join('') });
      await page.reload(); await page.waitForFunction(() => window.__mdReady === true); await H.tap(page, 195, 500); await sleep(1500); await ts(2);
      const b2 = await st(); log.reload = { before: pick(a), after: pick(b2) }; log.reload.same = JSON.stringify(pick(a)) === JSON.stringify(pick(b2));
      continue;
    }
    const ld = s.stack.length + (s.big ? 2 : 0), smallsLeft = s.items.some(i => i.s === 0 && i.small), bigsLeft = s.items.some(i => i.s === 0 && !i.small);
    const smallOk = ld + 1 + (bigsLeft ? 2 : 0) <= s.cap || (!bigsLeft && ld < s.cap);
    const any = s.items.filter(i => i.s === 0 && (i.small ? smallOk : !s.big && ld + 2 <= s.cap && !(smallOk && smallsLeft)));
    const full = !!s.big || !any.length && (ld > 0);
    if (full || !any.length) { if (!any.length && !ld && s.remaining === 0) { await sleep(200); continue; }
      await walkTo(s.ramp.x, s.ramp.y, 0.35, 15000, q => q.loading); if (s.truck.state !== 'parked') await sleep(300); continue; }
    any.sort((a, b) => Math.hypot(a.x - s.pos[0], a.y - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.y - s.pos[1]));
    const it = any[0]; await walkTo(it.x, it.y, 0.25, 9000, q => q.items[it.id].s !== 0);
  }
  await sleep(2500); const s = await st(); await shot('q-next-house');
  log.end = { h: s.h, t: s.t, trips: s.stats.trips, perfect: s.stats.perfect };
  log.goBtnWalk = await rect('goBtn');
  log.errors = errors; log.external = requests.filter(u => !u.startsWith(H.ORIGIN));
  log.flags = { snapDone, departDone, shopDone, reloadDone };
  console.log(JSON.stringify(log, null, 1)); await browser.close();
})().catch(e => { console.error(e); process.exit(2); });
