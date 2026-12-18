// QA real-touch session for alley-cats (CDP Input.dispatchTouchEvent only for inputs; __qa only to read what is on screen
// and to set up late-game situations). Writes screenshots to qa/shots/ and a JSON summary to stdout.
// Usage (repo root): LIBS=<node_modules> CHROME=/opt/pw-browsers/chromium-1243/chrome-linux/chrome node games/alley-cats/qa/tools/touch-qa.js [part]
//   part: first | small | wobble | ending | save | rotate | latency | all (default)
const fs = require('fs'), path = require('path');
const H = require(path.resolve(__dirname, '../../src/test/harness'));
const OUT = path.resolve(__dirname, '../shots'); fs.mkdirSync(OUT, { recursive: true });
const PART = process.argv[2] || 'all';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 78 });
const R = {}; const log = (k, v) => { R[k] = v; console.log(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v))); };
const st = p => p.evaluate(() => __qa.state());
// ui(): waits until the work sheet has finished sliding (a player taps what they see, not a card in motion)
async function ui(p) { let a = await p.evaluate(() => __qa.ui()); for (let i = 0; i < 20; i++) { await sleep(60); const b = await p.evaluate(() => __qa.ui()); if (Math.abs(b.sheetRect.y - a.sheetRect.y) < 0.5) return b; a = b; } return a; }
// thumb steering: press at the anchor (lower middle, where a right thumb rests) and push toward the target's screen position
async function steer(page, A, x, z, r = 0.45, ms = 20000) {
  // a drag that starts on the open work sheet does not walk: put the thumb just above the sheet then (B-15)
  const sh = await page.evaluate(() => { const u = __qa.ui(); return u.sheetOpen ? u.sheetRect.y : 1e9; }); if (A[1] > sh - 50) A = [A[0], sh - 70];
  await H.touch(page, 'touchStart', A[0], A[1]); const t0 = Date.now(); let q;
  while (Date.now() - t0 < ms) {
    q = await page.evaluate(([x, z]) => { const s = __qa.state(), a = __qa.screenOf(s.p.x, s.p.z), b = __qa.screenOf(x, z); return { d: Math.hypot(x - s.p.x, z - s.p.z), dx: b.x - a.x, dy: b.y - a.y }; }, [x, z]);
    if (q.d < r) break;
    const L = Math.hypot(q.dx, q.dy) || 1, k = Math.min(1, Math.max(0.5, q.d / 1.2)); await H.touch(page, 'touchMove', A[0] + q.dx / L * 46 * k, A[1] + q.dy / L * 46 * k); await sleep(30);
  }
  await H.touch(page, 'touchEnd'); await sleep(150); return q && q.d;
}
const padXY = (page, i) => page.evaluate(i => { const p = __qa.st.pads[i]; return { x: p.x, z: p.z }; }, i);
// overlap audit of transient UI: toasts vs each other, vs viewport, vs card/banner/tip; tiny text
async function audit(page) {
  return page.evaluate(() => {
    const vw = innerWidth, out = { toasts: 0, offscreen: [], overlaps: [] };
    const vis = el => el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const ts = [...document.querySelectorAll('#toasts .gm-toast')].filter(e => !e.classList.contains('out'));
    out.toasts = ts.length;
    const rs = ts.map(e => e.getBoundingClientRect());
    rs.forEach((r, i) => { if (r.left < 0 || r.right > vw) out.offscreen.push(ts[i].textContent.slice(0, 40) + ` [${r.left.toFixed(0)},${r.right.toFixed(0)}]`); });
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (rs[i].bottom > rs[j].top + 2 && rs[j].bottom > rs[i].top + 2) out.overlaps.push('toast/toast');
    for (const id of ['card', 'banner', 'tip']) { const el = document.getElementById(id); if (!vis(el)) continue; const b = el.getBoundingClientRect(); rs.forEach((r, i) => { if (r.bottom > b.top + 2 && b.bottom > r.top + 2 && r.right > b.left && b.right > r.left) out.overlaps.push('toast/' + id + ': ' + ts[i].textContent.slice(0, 24)); }); }
    const c = document.getElementById('card'), bn = document.getElementById('banner');
    if (vis(c) && vis(bn)) { const a = c.getBoundingClientRect(), b = bn.getBoundingClientRect(); if (a.bottom > b.top && b.bottom > a.top) out.overlaps.push('card/banner'); }
    return out;
  });
}
async function fontAudit(page) {
  return page.evaluate(() => {
    const small = {};
    for (const el of document.querySelectorAll('body *')) {
      if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      let p = el, hidden = false; while (p) { if (p.classList && (p.classList.contains('hidden') || p.classList.contains('off'))) { hidden = true; break; } p = p.parentElement; } if (hidden) continue;
      const fs = parseFloat(cs.fontSize); if (fs < 13) { const k = fs + 'px ' + (el.id || el.className || el.tagName); small[k] = (small[k] || '') + (small[k] && small[k].length > 60 ? '' : ' «' + el.textContent.trim().slice(0, 18) + '»'); }
    }
    return small;
  });
}
async function cardsAudit(page) {
  const u = await ui(page);
  return { sheet: u.sheetRect, n: u.cards.length, minH: Math.min(...u.cards.map(c => c.h)), minW: Math.min(...u.cards.map(c => c.w)), visible: u.cards.filter(c => c.y + c.h <= u.sheetRect.y + u.sheetRect.h && c.y >= u.sheetRect.y).length, cards: u.cards.map(c => `${c.id}${c.can ? '' : '(x)'} ${c.w.toFixed(0)}x${c.h.toFixed(0)}@${c.y.toFixed(0)}`) };
}
async function stackVisible(page, i) {   // is the top of pad i's stack on screen and above the sheet?
  return page.evaluate(i => { const p = __qa.st.pads[i], inf = __qa.sim.info(p.stack), top = __qa.screenOf(p.x, p.z, inf.h + 0.3), base = __qa.screenOf(p.x, p.z, 0), u = __qa.ui(); const sheetTop = u.sheetOpen ? u.sheetRect.y : innerHeight; return { h: inf.h, topY: Math.round(top.y), baseY: Math.round(base.y), sheetTop: Math.round(sheetTop), topAboveSheet: top.y < sheetTop, baseAboveSheet: base.y < sheetTop }; }, i);
}

async function partFirst(browser, vp, tag) {
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2, vibrateLog: true });
  const A = [vp.width / 2, vp.height * 0.72];
  await sleep(400); await shot(page, tag + '01-title');
  await H.tap(page, vp.width / 2, vp.height * 0.6); await sleep(400);
  await shot(page, tag + '02-first-tip'); log(tag + 'tip', (await ui(page)).tip); log(tag + 'goal', (await ui(page)).goal);
  log(tag + 'fonts-hud', await fontAudit(page));
  // first pickup: walk to the nearest box using the thumb
  const its = (await page.evaluate(() => __qa.items())).filter(i => i.kind === 'box').sort((a, b) => a.z - b.z);
  const s0 = await st(page);
  const box = its.sort((a, b) => Math.hypot(a.x - s0.p.x, a.z - s0.p.z) - Math.hypot(b.x - s0.p.x, b.z - s0.p.z))[0];
  // steer until just before, then take shots right around the pickup
  await steer(page, A, box.x, box.z, 1.6);
  await H.touch(page, 'touchStart', A[0], A[1]);
  let picked = false; const t0 = Date.now();
  while (Date.now() - t0 < 6000 && !picked) {
    const q = await page.evaluate(([x, z]) => { const s = __qa.state(), a = __qa.screenOf(s.p.x, s.p.z), b = __qa.screenOf(x, z); return { dx: b.x - a.x, dy: b.y - a.y, bag: s.bag.box }; }, [box.x, box.z]);
    if (q.bag > 0) { picked = true; break; }
    const L = Math.hypot(q.dx, q.dy) || 1; await H.touch(page, 'touchMove', A[0] + q.dx / L * 46, A[1] + q.dy / L * 46); await sleep(15);
  }
  await shot(page, tag + '03a-first-pickup'); await sleep(250); await shot(page, tag + '03b-first-pickup-350ms');
  await H.touch(page, 'touchEnd'); await sleep(200);
  log(tag + 'pickup', { picked, ui: (await ui(page)).toasts, audit: await audit(page) });
  // follow the goal line with real touches until the first cat moves in, auditing toasts as we go
  let taps = 0; const lost = []; let firstBuild = false, sawComing = false, arrived = false, maxToasts = 0, overl = new Set(), offs = new Set();
  const T0 = Date.now(); let lastShotCome = false, sheetShot = false;
  while (Date.now() - T0 < 300000) {
    const s = await st(page); const a = await audit(page); maxToasts = Math.max(maxToasts, a.toasts); a.overlaps.forEach(o => overl.add(o)); a.offscreen.forEach(o => offs.add(o));
    if (s.area >= 1) { await sleep(600); await shot(page, tag + '08-gate-open'); log(tag + 'gate', { area: s.area, ui: (await ui(page)).catN, t: Math.round(s.t) }); break; }
    if (s.housed >= 1 && !arrived) { arrived = true; await shot(page, tag + '07-first-cat-arrival'); log(tag + 'firstCat', { t: Math.round(s.t), card: (await ui(page)).card }); await sleep(1200); await shot(page, tag + '07b-cat-on-stack'); }
    const coming = s.pads.findIndex(p => p.coming);
    if (coming >= 0) {
      if (!sawComing) { sawComing = true; await shot(page, tag + '06-cat-coming'); log(tag + 'coming', { banner: (await ui(page)).banner, padInfo: (await ui(page)).padInfo }); }
      const C = await padXY(page, coming);
      if (Math.hypot(s.p.x - C.x, s.p.z - C.z) < 3) await steer(page, A, C.x * 0.1, Math.max(1, C.z + (C.z > 6 ? -3.4 : 3.4)), 0.6); else await sleep(300);
      continue;
    }
    const g = s.goal; if (!g) { await sleep(300); continue; }
    const P = await padXY(page, g.pad);
    if (g.remove || (g.next && !Object.keys(g.miss).length)) {
      if (s.atPad !== g.pad) await steer(page, A, P.x - Math.sign(P.x) * 0.3, P.z - 0.3, 1.0);
      await sleep(400);
      const u = await ui(page);
      if (!sheetShot && u.sheetOpen) { sheetShot = true; await shot(page, tag + '04-first-sheet'); log(tag + 'sheet', await cardsAudit(page)); log(tag + 'fonts-sheet', await fontAudit(page)); log(tag + 'stack-before', await stackVisible(page, g.pad)); }
      const id = g.remove ? 'rm' : g.next, c = u.cards.find(c => c.id === id);
      if (c) {
        const before = JSON.stringify(s.pads[g.pad].stack) + JSON.stringify(s.bag);
        await page.evaluate(() => { window.__ev = []; for (const t of ['pointerdown', 'pointerup']) if (!window.__evOn) addEventListener(t, e => __ev.push(t + ':' + (e.target.closest && e.target.closest('.card') ? e.target.closest('.card').dataset.id : e.target.id || e.target.className) + '@' + Math.round(performance.now())), true); window.__evOn = 1; });
        await H.tap(page, c.cx, c.cy); taps++;
        setTimeout(async () => { try { const s2 = await st(page); const after = JSON.stringify(s2.pads[g.pad].stack) + JSON.stringify(s2.bag); if (after === before && !s2.pads[g.pad].coming) lost.push({ id, card: [Math.round(c.cx), Math.round(c.cy)], ev: await page.evaluate(() => __ev), sheet: (await ui(page)).sheetOpen }); } catch (e) {} }, 1200);
        if (!firstBuild) { firstBuild = true; await sleep(60); await shot(page, tag + '05a-first-build-60ms'); await sleep(250); await shot(page, tag + '05b-first-build-300ms'); await sleep(500); await shot(page, tag + '05c-first-build-800ms'); log(tag + 'stack-after', await stackVisible(page, g.pad)); log(tag + 'build-toasts', await audit(page)); }
        await sleep(300);
      } else await steer(page, A, s.p.x, s.p.z + 0.8, 0.3, 1500);
      continue;
    }
    const items = await page.evaluate(() => __qa.items()); const zmax = await page.evaluate(() => __qa.sim.zMax(__qa.st));
    const want = items.filter(it => g.miss[it.kind] && it.z < zmax).sort((a, b) => Math.hypot(a.x - s.p.x, a.z - s.p.z) - Math.hypot(b.x - s.p.x, b.z - s.p.z));
    if (want.length) await steer(page, A, want[0].x, want[0].z, 0.3); else await sleep(600);
  }
  await sleep(1500); log(tag + 'taps', { taps, lost });
  log(tag + 'toastAudit', { maxToasts, overlaps: [...overl], offscreen: [...offs] });
  log(tag + 'errors', errors);
  await page.context().close();
}

async function partSmall(browser) {   // 360x640: sheet with many cards, stack visibility, HUD wrap
  const vp = { width: 360, height: 640 };
  const { page } = await H.open({ browser, viewport: vp, dpr: 2 });
  await H.tap(page, 180, 400); await sleep(300);
  await page.evaluate(() => __qa.reset(3, 'rich', { noTips: true })); await sleep(300);
  const A = [180, 470];
  const P = await padXY(page, 0); await steer(page, A, P.x - Math.sign(P.x) * 0.3, P.z - 0.3, 1.0); await sleep(500);
  await shot(page, 's360-01-sheet-rich'); log('s360-sheet', await cardsAudit(page)); log('s360-fonts', await fontAudit(page));
  // stack 4 pieces with taps and check that the top stays visible above the sheet
  for (const f of ['step', 'boxhouse', 'cushion', 'hammock']) { const c = (await ui(page)).cards.find(c => c.id === f); if (c) { await H.tap(page, c.cx, c.cy); await sleep(700); } }
  await sleep(800); await shot(page, 's360-02-stack4'); log('s360-stack4', await stackVisible(page, 0)); log('s360-cards-after', await cardsAudit(page));
  // can the thumb walk away while the sheet is open? a drag that starts on the sheet background
  const u = await ui(page); const s0 = await st(page);
  await H.drag(page, 180, u.sheetRect.y + 20, 180, u.sheetRect.y - 60, 8, 30); await sleep(300); const s1 = await st(page);
  log('s360-drag-from-sheet-moves', Math.hypot(s1.p.x - s0.p.x, s1.p.z - s0.p.z).toFixed(2));
  log('s360-walkable-area-above-sheet-px', Math.round(u.sheetRect.y));
  await page.context().close();
  // 390x844 same rich sheet for comparison
  const b = await H.open({ browser, dpr: 2 }); const p2 = b.page;
  await H.tap(p2, 195, 500); await sleep(300); await p2.evaluate(() => __qa.reset(3, 'rich', { noTips: true })); await sleep(300);
  const P2 = await padXY(p2, 0); await steer(p2, [195, 610], P2.x - Math.sign(P2.x) * 0.3, P2.z - 0.3, 1.0); await sleep(500);
  for (const f of ['step', 'boxhouse', 'cushion', 'hammock']) { const c = (await ui(p2)).cards.find(c => c.id === f); if (c) { await H.tap(p2, c.cx, c.cy); await sleep(700); } }
  await sleep(800); await shot(p2, '390-stack4-rich-sheet'); log('390-sheet-rich', await cardsAudit(p2)); log('390-stack4', await stackVisible(p2, 0));
  await b.context.close();
}

async function partWobble(browser) {
  const { page } = await H.open({ browser, dpr: 2 });
  await H.tap(page, 195, 500); await sleep(300);
  await page.evaluate(() => { __qa.reset(5, null, { noTips: false }); __qa.give({ yarn: 2, cap: 4, blanket: 4, box: 2 }); }); await sleep(300);
  const P = await padXY(page, 2); await steer(page, [195, 610], P.x - Math.sign(P.x) * 0.3, P.z - 0.3, 1.0); await sleep(500);
  let c = (await ui(page)).cards.find(c => c.id === 'toy'); await H.tap(page, c.cx, c.cy); await sleep(1200);
  c = (await ui(page)).cards.find(c => c.id === 'cushion'); log('wobble-card', c.text);
  await H.tap(page, c.cx, c.cy); await sleep(120); await shot(page, 'w01-wobble-120ms'); await sleep(300); await shot(page, 'w02-wobble-420ms'); await sleep(1500); await shot(page, 'w03-wobble-settled');
  const u = await ui(page); log('wobble-state', { padTags: u.padTags, padInfo: u.padInfo, rot: u.stackRot[2], tip: u.tip });
  c = (await ui(page)).cards.find(c => c.id === 'rm'); await H.tap(page, c.cx, c.cy); await sleep(800); await shot(page, 'w04-after-remove');
  log('wobble-after-remove', (await ui(page)).padTags);
  await page.context().close();
}

async function partEnding(browser) {
  const { page, errors } = await H.open({ browser, dpr: 2 });
  await H.tap(page, 195, 500); await sleep(300);
  await page.evaluate(() => { __qa.reset(7, 'late', { noTips: true }); __qa.setTimeScale(4); __qa.runBot('smart', 400, 7); });
  const t0 = Date.now(); let s, bossShot = false;
  while (Date.now() - t0 < 240000) { s = await st(page); if (!bossShot && s.cats.boss && s.cats.boss.st === 'come') { bossShot = true; await page.evaluate(() => __qa.setTimeScale(1)); await sleep(1500); await shot(page, 'e01-boss-coming'); await page.evaluate(() => __qa.setTimeScale(4)); } if (s.complete) break; await sleep(500); }
  await sleep(400); await shot(page, 'e02-boss-on-top'); await sleep(4000); await shot(page, 'e03-done-screen');
  const u = await ui(page); log('ending', { complete: s.complete, done: u.done, t: Math.round(s.t), housed: s.housed, errors });
  // tap "처음부터 다시" if present
  const btn = await page.evaluate(() => { const b = [...document.querySelectorAll('#done button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }); return b; });
  log('done-buttons', btn);
  await page.context().close();
}

async function partSave(browser) {
  // reload in the middle of: (a) a cat walking over, (b) right after a card tap (drop animation), (c) a stash guide walk, (d) standing on a pad with the sheet open
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const res = {};
  const { page } = await H.open({ browser });
  await H.tap(page, 195, 500); await sleep(300);
  await page.evaluate(() => { __qa.reset(2, null, { noTips: true }); __qa.give({ box: 2 }); }); await sleep(200);
  let P = await padXY(page, 0); await steer(page, [195, 610], P.x - Math.sign(P.x) * 0.3, P.z - 0.3, 1.0); await sleep(400);
  let c = (await ui(page)).cards.find(c => c.id === 'boxhouse'); await H.tap(page, c.cx, c.cy); await sleep(150);
  const before = await st(page);
  // (b) reload right after the tap
  await page.reload(); await page.waitForFunction(() => window.__acReady === true); await sleep(300);
  await H.tap(page, 195, 500); await sleep(500);
  let s = await st(page); res.b_afterTap = { stack0: s.pads[0].stack, coming: s.pads[0].coming, kitten: s.cats.kitten.st, bagBox: s.bag.box, beforeComing: before.pads[0].coming, sheet: (await ui(page)).sheetOpen, atPad: s.atPad };
  await shot(page, 'sv01-reload-on-pad');
  // (a) step away, let the kitten start walking, reload mid-walk
  await steer(page, [195, 610], 0, 5, 0.6); await sleep(1500); s = await st(page); res.a_midWalk_before = { kitten: s.cats.kitten.st, x: +s.cats.kitten.x.toFixed(1), z: +s.cats.kitten.z.toFixed(1) };
  await page.reload(); await page.waitForFunction(() => window.__acReady === true); await sleep(300); await H.tap(page, 195, 500); await sleep(3000);
  s = await st(page); res.a_midWalk_after = { kitten: s.cats.kitten.st, pad0: s.pads[0].coming || s.pads[0].cat, housed: s.housed };
  await sleep(6000); s = await st(page); res.a_after9s = { kitten: s.cats.kitten.st, housed: s.housed };
  // (c) stash guide: wait for the guide (35 s after arrival) and reload while the cat walks
  await page.evaluate(() => __qa.setTimeScale(4)); let tries = 0; while (tries++ < 60) { s = await st(page); if (s.cats.kitten.st === 'guide') break; await sleep(250); }
  await page.evaluate(() => __qa.setTimeScale(1)); res.c_guide_before = s.cats.kitten.st;
  await page.reload(); await page.waitForFunction(() => window.__acReady === true); await sleep(300); await H.tap(page, 195, 500); await sleep(500);
  s = await st(page); const sv = await page.evaluate(() => __qa.save()); res.c_guide_after = { kitten: s.cats.kitten.st, stash: sv.sim && sv.sim.stash };
  await page.evaluate(() => __qa.setTimeScale(4)); await sleep(15000); s = await st(page); await page.evaluate(() => __qa.setTimeScale(1));
  const sv2 = await page.evaluate(() => __qa.save()); res.c_guide_60s_later = { kitten: s.cats.kitten.st, stash: sv2.sim && sv2.sim.stash && sv2.sim.stash.sk, t: Math.round(s.t) };
  log('save', res);
  await page.context().close(); await ctx.close();
}

async function partRotate(browser) {
  const { page } = await H.open({ browser });
  await H.tap(page, 195, 500); await sleep(300); await page.evaluate(() => __qa.reset(2, null, { noTips: true }));
  // hold the joystick, rotate mid-drag, release in landscape, rotate back
  await H.touch(page, 'touchStart', 195, 600); for (let i = 1; i <= 5; i++) { await H.touch(page, 'touchMove', 195, 600 - i * 10); await sleep(16); }
  await sleep(500); const s0 = await st(page);
  await page.setViewportSize({ width: 844, height: 390 }); await sleep(800); await shot(page, 'r01-landscape-phone');
  const s1 = await st(page); await sleep(1000); const s2 = await st(page);
  await H.touch(page, 'touchEnd');
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(1000); const s3 = await st(page); await sleep(800); const s4 = await st(page);
  const ov = await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display);
  log('rotate', { overlayAfterBack: ov, tPaused: +(s2.t - s1.t).toFixed(2), movedWhileLandscape: +Math.hypot(s2.p.x - s1.p.x, s2.p.z - s1.p.z).toFixed(2), movingAfterBack: +Math.hypot(s4.p.x - s3.p.x, s4.p.z - s3.p.z).toFixed(2), stickAfterBack: s4.stick, joy: (await ui(page)).joy });
  await shot(page, 'r02-back-portrait');
  await page.setViewportSize({ width: 1024, height: 700 }); await sleep(800); await shot(page, 'r03-landscape-tablet');
  const a = await st(page); await sleep(1000); const b = await st(page); log('rotate-tablet', { overlay: await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display), tRuns: +(b.t - a.t).toFixed(2) });
  await page.context().close();
}

async function partLatency(browser) {
  // input → painted frame: touchstart timestamp to the first rAF after the joystick ring became visible, and the same with
  // shadows off (to see how much of the delay is SwiftShader frame time)
  const out = {};
  for (const mode of ['default', 'noShadow']) {
    const { page } = await H.open({ browser });
    await H.tap(page, 195, 500); await sleep(300); await page.evaluate(() => __qa.reset(2, null, { noTips: true }));
    if (mode === 'noShadow') await page.evaluate(() => __qa.quality({ shadows: false }));
    await page.evaluate(() => { window.__lat = []; let ts = null; addEventListener('pointerdown', e => { ts = e.timeStamp; }, true);
      const joy = document.getElementById('joy'); new MutationObserver(() => { if (joy.classList.contains('on') && ts != null) { const t = ts; ts = null; const hs = performance.now(); requestAnimationFrame(f => __lat.push({ handler: hs - t, frame: f - t })); } }).observe(joy, { attributes: true }); });
    for (let i = 0; i < 12; i++) { await H.touch(page, 'touchStart', 150 + i * 8, 620); await sleep(120); await H.touch(page, 'touchEnd'); await sleep(400); }
    const L = await page.evaluate(() => __lat), fps = (await st(page)).fps;
    const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
    out[mode] = { n: L.length, fps, handlerMed: +med(L.map(l => l.handler)).toFixed(0), handlerMax: +Math.max(...L.map(l => l.handler)).toFixed(0), frameMed: +med(L.map(l => l.frame)).toFixed(0), frameMax: +Math.max(...L.map(l => l.frame)).toFixed(0) };
    await page.context().close();
  }
  log('latency', out);
}

(async () => {
  const browser = await H.launch();
  try {
    if (PART === 'all' || PART === 'latency') await partLatency(browser);
    if (PART === 'all' || PART === 'first') await partFirst(browser, { width: 390, height: 844 }, '');
    if (PART === 'all' || PART === 'first360') await partFirst(browser, { width: 360, height: 640 }, 's360-');
    if (PART === 'all' || PART === 'small') await partSmall(browser);
    if (PART === 'all' || PART === 'wobble') await partWobble(browser);
    if (PART === 'all' || PART === 'save') await partSave(browser);
    if (PART === 'all' || PART === 'rotate') await partRotate(browser);
    if (PART === 'all' || PART === 'ending') await partEnding(browser);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
