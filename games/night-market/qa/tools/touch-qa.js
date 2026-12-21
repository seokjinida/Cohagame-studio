// QA real-touch session for night-market. Every input is a CDP touch (Input.dispatchTouchEvent); __qa only reads rects/state
// and sets up presets. Decisions (which card) come from a simple player rule written here: take an ingredient of what the
// seated customers order, else the first card. Screenshots go to qa/shots/, a summary to stdout.
// Usage (repo root): LIBS=<node_modules> node games/night-market/qa/tools/touch-qa.js [play|tools|shop|sys|all]
const fs = require('fs'), path = require('path');
const H = require(path.resolve(__dirname, '../../src/test/harness'));
const OUT = path.resolve(__dirname, '../shots'); fs.mkdirSync(OUT, { recursive: true });
const PART = process.argv[2] || 'all';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 76 });
const log = (k, v) => console.log(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const ui = p => p.evaluate(() => __qa.ui());
const st = p => p.evaluate(() => __qa.state());
const ET = () => { window.__ev = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__ev.push({ n: e.name, q: Math.round(e.processingStart - e.startTime), h: Math.round(e.processingEnd - e.processingStart), d: Math.round(e.duration) }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); };
async function idle(p, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(() => __qa.idle())) return true; await sleep(80); } return false; }
const C = r => [r.x + r.w / 2, r.y + r.h / 2];
async function tapR(p, r) { const [x, y] = C(r); await H.tap(p, x, y); }
// tap a modal button; if it is below the fold, scroll the modal with a real touch drag first
async function tapAct(p, pred, vp) {
  for (let k = 0; k < 6; k++) {
    const u = await ui(p); const a = u.acts.find(pred); if (!a) return 'none';
    if (a.y + a.h <= vp.height - 4 && a.y >= 0) { await tapR(p, a); await sleep(420); return k ? 'scrolled' + k : 'ok'; }
    const m = u.mboxRect; const x = m.x + m.w / 2, y0 = Math.min(vp.height - 60, m.y + m.h - 40);
    await H.touch(p, 'touchStart', x, y0); for (let i = 1; i <= 8; i++) { await H.touch(p, 'touchMove', x, y0 - i * 30); await sleep(16); } await H.touch(p, 'touchEnd'); await sleep(400);
  }
  return 'unreachable';
}
async function chooseCard(p) {
  return p.evaluate(() => {
    const S = __qa.sim, Cf = S.CFG, s = __qa.st, need = {};
    const add = r => { for (const x of Cf.rec[r].in) { if (Cf.rec[x]) add(x); else need[x] = (need[x] || 0) + 1; } };
    for (const c of s.seats) if (c && Cf.rec[c.order]) add(c.order);
    let best = -1, bs = -1; s.offers.forEach((o, i) => { const sc = o.k === 'ing' ? (need[o.id] || 0) * 10 - s.pool[o.id] * 0.1 : 1; if (sc > bs) { bs = sc; best = i; } });
    const unneeded = s.ings.filter(k => s.pool[k] > 1 && !need[k]);
    return { i: best, offer: s.offers[best], rm: unneeded[0] || s.ings[0] };
  });
}
async function pickByTouch(p, tag, first) {
  const ch = await chooseCard(p); let u = await ui(p);
  const card = u.cards.find(c => c.i === ch.i); if (!card) return 'no card';
  await tapR(p, card); await sleep(450);
  if (ch.offer.id === 'remove') { u = await ui(p); const b = u.basketItems.find(b => b.id === ch.rm) || u.basketItems[0]; if (b) { await tapR(p, b); await sleep(400); } }
  return ch.offer.k + ':' + ch.offer.id;
}
async function feelSummary(p) {
  const f = await p.evaluate(() => __qa.feel()); const E = await p.evaluate(() => (window.__ev || []).filter(e => /pointer|click|touch/.test(e.n)));
  const lat = f.map(x => x.lat).filter(x => x != null), noFx = f.filter(x => !(x.fx && x.fx.length) && !(x.snd && x.snd.length));
  const q = a => a.length ? [Math.min(...a), Math.max(...a)].map(v => +v.toFixed(1)) : null;
  return { inputs: f.length, gameLatMinMax: q(lat), withoutFxOrSound: noFx.map(x => x.type), kinds: [...new Set(f.map(x => x.type))], etHandlerMax: E.length ? Math.max(...E.map(e => e.h)) : null, etQueueMax: E.length ? Math.max(...E.map(e => e.q)) : null };
}

async function partPlay(browser, vp, tag) {
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2, vibrateLog: true, init: ET });
  await sleep(300); await shot(page, tag + '01-title');
  const t0 = Date.now();
  let u = await ui(page); const bNew = await page.evaluate(() => { const r = document.getElementById('bNew').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await tapR(page, bNew); await sleep(500); await shot(page, tag + '02-intro');
  u = await ui(page); log(tag + 'intro modal', { modal: u.modal, acts: u.acts.map(a => a.act), boxH: Math.round(u.mboxRect.h) });
  log(tag + 'intro act', await tapAct(page, a => a.act === 'open', vp)); await sleep(300);
  u = await ui(page); log(tag + 'coach after start', u.coach); await shot(page, tag + '03-ready');
  log(tag + 'spin button', { label: u.spinLabel, w: Math.round(u.spin.w), h: Math.round(u.spin.h) });
  let spins = 0, firstServeWall = null, served0 = 0, picks = [], phases = {}, shotsDone = {};
  while (Date.now() - t0 < 300000) {
    const s = await st(page); phases[s.phase] = (phases[s.phase] || 0) + 1;
    if (s.eve >= 2 || s.phase === 'over' || s.phase === 'won') break;
    u = await ui(page);
    if (s.phase === 'ready' && !u.modal) {
      await tapR(page, u.spin); spins++;
      if (spins === 1) { await sleep(350); await shot(page, tag + '04-spinning'); await sleep(900); await shot(page, tag + '05-cooking'); }
      await idle(page);
      const s2 = await st(page);
      if (s2.served > served0 && firstServeWall == null) { firstServeWall = (Date.now() - t0) / 1000; await shot(page, tag + '06-after-first-serve'); }
      served0 = s2.served; continue;
    }
    if (s.phase === 'tool') { u = await ui(page); await tapR(page, u.spin); await idle(page); continue; }
    if (s.phase === 'pick') {
      await idle(page); u = await ui(page);
      if (!u.sheet) { await sleep(300); continue; }
      if (!shotsDone.pick) { shotsDone.pick = 1; await shot(page, tag + '07-pick'); log(tag + 'pick sheet', { frac: +(u.sheetRect.h / vp.height).toFixed(2), cards: u.cards.map(c => [Math.round(c.w), Math.round(c.h)]), coach: u.coach }); }
      picks.push(await pickByTouch(page, tag)); await idle(page); continue;
    }
    if (s.phase === 'result') { if (!shotsDone.result) { shotsDone.result = 1; await sleep(400); await shot(page, tag + '08-result'); u = await ui(page); log(tag + 'result text', await page.evaluate(() => document.getElementById('mbox').textContent.replace(/\s+/g, ' ').slice(0, 220))); }
      log(tag + 'result next', await tapAct(page, a => a.act === 'next', vp)); await idle(page); continue; }
    if (s.phase === 'shop') {
      await sleep(400); if (!shotsDone.shop) { shotsDone.shop = 1; await shot(page, tag + '09-shop'); }
      u = await ui(page); const tr = u.acts.find(a => a.trim && !a.disabled);
      if (tr) { const pool0 = (await st(page)).pool[tr.trim]; log(tag + 'trim ' + tr.trim, await tapAct(page, a => a.trim === tr.trim && !a.disabled, vp)); log(tag + 'trim pool', [pool0, (await st(page)).pool[tr.trim]]); }
      u = await ui(page); const by = u.acts.find(a => a.buy != null && !a.disabled);
      if (by) { const c0 = (await st(page)).coins; log(tag + 'buy', await tapAct(page, a => a.buy === by.buy, vp)); log(tag + 'coins', [c0, (await st(page)).coins]); }
      log(tag + 'shop start', await tapAct(page, a => a.act === 'start', vp)); await idle(page); continue;
    }
    if (u.modal) { const a = u.acts.find(a => a.act); if (a) { await tapR(page, a); await sleep(400); continue; } }
    await sleep(200);
  }
  const s = await st(page);
  log(tag + 'reached', { eve: s.eve, phase: s.phase, heart: s.heart, served: s.served, left: s.left, spins, wallSec: Math.round((Date.now() - t0) / 1000), firstServeWallSec: firstServeWall });
  log(tag + 'picks', picks);
  log(tag + 'feel', await feelSummary(page));
  log(tag + 'vibrate calls', await page.evaluate(() => window.__vib.length));
  log(tag + 'errors', errors);
  await page.context().close();
}

async function partTools(browser, vp, tag) {
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2, vibrateLog: true, init: ET });
  await page.evaluate(() => __qa.reset(3, 'tools', { noTips: true })); await sleep(500); await idle(page);
  let s = await st(page), u = await ui(page); log(tag + 'tools preset', { phase: s.phase, tools: s.tools, eve: s.eve, toolsBtns: u.tools.map(t => t.id) });
  await tapR(page, u.spin); await idle(page); s = await st(page); u = await ui(page);
  log(tag + 'after spin', { phase: s.phase, spinLabel: u.spinLabel, tools: u.tools.map(t => t.id) });
  await shot(page, tag + 't01-tool-phase');
  // tongs: tap tool, tap two adjacent cells
  const tg = u.tools.find(t => t.id === 'tongs');
  if (tg) { const b0 = s.board.slice(); await tapR(page, tg); await sleep(300); u = await ui(page);
    let a = 0, b = 1; for (let i = 0; i < 19; i++) if (i % 5 < 4 && JSON.stringify(b0[i]) !== JSON.stringify(b0[i + 1])) { a = i; b = i + 1; break; }
    await tapR(page, u.cells[a]); await sleep(250); await shot(page, tag + 't02-tongs-selected'); await tapR(page, u.cells[b]); await idle(page);
    const b1 = (await st(page)).board; log(tag + 'tongs swap', { a, b, before: [b0[a], b0[b]], after: [b1[a], b1[b]], ok: JSON.stringify(b1[a]) === JSON.stringify(b0[b]) && JSON.stringify(b1[b]) === JSON.stringify(b0[a]), toolsLeft: (await st(page)).tools });
    await shot(page, tag + 't03-after-swap'); }
  u = await ui(page); const rs = u.tools.find(t => t.id === 'respin');
  if (rs) { const b0 = (await st(page)).board.slice(); await tapR(page, rs); await sleep(300); u = await ui(page); await tapR(page, u.cells[2 + 5 * 1]); await idle(page);
    const b1 = (await st(page)).board; const col = [2, 7, 12, 17]; log(tag + 'respin col 2', { changed: col.filter(i => JSON.stringify(b0[i]) !== JSON.stringify(b1[i])).length, otherChanged: b0.filter((x, i) => !col.includes(i) && JSON.stringify(x) !== JSON.stringify(b1[i])).length }); }
  // tap a customer bubble -> recipe tip
  u = await ui(page); const seat = u.seats.find(x => x);
  if (seat) { await H.tap(page, seat.x, seat.y - 40); await sleep(300); u = await ui(page); log(tag + 'bubble tap tip', u.tip); await shot(page, tag + 't04-bubble'); }
  u = await ui(page); await tapR(page, u.spin); await idle(page); s = await st(page);
  log(tag + 'cooked', { phase: s.phase, served: s.served, warm: s.warm });
  await shot(page, tag + 't05-after-cook');
  // pick: try fire / remove cards via preset pick
  await page.evaluate(() => __qa.reset(7, 'pick', { noTips: true })); await sleep(600); await idle(page);
  u = await ui(page); s = await st(page); log(tag + 'pick preset offers', s.offers.map(o => o.k + ':' + o.id + (o.r ? '(' + o.r + ')' : '')));
  await shot(page, tag + 't06-pick-sheet');
  const rmi = s.offers.findIndex(o => o.id === 'remove');
  if (rmi >= 0) { const c = u.cards.find(c => c.i === rmi); await tapR(page, c); await sleep(450); u = await ui(page); await shot(page, tag + 't07-remove-basket'); const bi = u.basketItems.find(b => (s.pool[b.id] || 0) >= 4) || u.basketItems[0]; const p0 = s.pool[bi.id]; await tapR(page, bi); await idle(page); log(tag + 'remove card', { ing: bi.id, pool: [p0, (await st(page)).pool[bi.id]] }); }
  else { const c = u.cards[0]; const p0 = s.pool[s.offers[0].id]; await tapR(page, c); await idle(page); log(tag + 'pick card 0', { offer: s.offers[0].id, pool: [p0, (await st(page)).pool[s.offers[0].id]] }); }
  // skip button
  for (let k = 0; k < 6; k++) { s = await st(page); if (s.phase === 'pick') break; u = await ui(page); if (s.phase === 'ready' || s.phase === 'tool') { await tapR(page, u.spin); await idle(page); } else break; }
  s = await st(page); u = await ui(page);
  if (s.phase === 'pick' && u.sheet) { const c0 = s.coins; await tapR(page, u.skip); await idle(page); log(tag + 'skip', { coins: [c0, (await st(page)).coins] }); }
  // recipe book + basket buttons
  u = await ui(page); await tapR(page, u.book); await sleep(450); await shot(page, tag + 't08-book'); u = await ui(page); log(tag + 'book', { modal: u.modal, rows: await page.evaluate(() => document.querySelectorAll('#mbox .row').length), locked: await page.evaluate(() => document.querySelectorAll('#mbox .row.lock').length) });
  log(tag + 'book close', await tapAct(page, a => a.act === 'close', vp));
  u = await ui(page); await tapR(page, u.basket); await sleep(450); await shot(page, tag + 't09-basket'); u = await ui(page); log(tag + 'basket', { modal: u.modal, sheet: u.sheet });
  const cl = await tapAct(page, a => a.act === 'close', vp); log(tag + 'basket close', cl);
  log(tag + 'feel', await feelSummary(page)); log(tag + 'errors', errors);
  await page.context().close();
}

async function partShop(browser, vp, tag) {
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2 });
  for (const pre of ['result', 'shop', 'late', 'end']) {
    await page.evaluate(p => __qa.reset(11, p, { noTips: true }), pre); await sleep(700); await idle(page);
    const u = await ui(page); await shot(page, tag + 'x-' + pre);
    const below = u.acts.filter(a => a.y + a.h > vp.height).map(a => a.act || (a.buy != null ? 'buy' + a.buy : 'trim:' + a.trim));
    const fonts = await page.evaluate(() => { const o = {}; for (const el of document.querySelectorAll('#modal *')) { if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const f = parseFloat(getComputedStyle(el).fontSize); if (f < 13) o[f + 'px ' + (el.className || el.tagName)] = (o[f + 'px ' + (el.className || el.tagName)] || 0) + 1; } return o; });
    log(tag + pre, { modal: u.modal, boxH: Math.round(u.mboxRect.h), vpH: vp.height, actsBelowFold: below, fontsUnder13: fonts, text: (await page.evaluate(() => document.getElementById('mbox').textContent.replace(/\s+/g, ' '))).slice(0, 260) });
    if (pre === 'shop') {
      const s0 = await st(page); const by = u.acts.find(a => a.buy != null && !a.disabled);
      if (by) { log(tag + 'shop buy (touch scroll if needed)', await tapAct(page, a => a.buy === by.buy, vp)); const s1 = await st(page); log(tag + 'shop coins', [s0.coins, s1.coins]); }
      await shot(page, tag + 'x-shop-scrolled');
      log(tag + 'shop start', await tapAct(page, a => a.act === 'start', vp)); await idle(page); log(tag + 'after shop', (await st(page)).phase);
    }
  }
  log(tag + 'errors', errors); await page.context().close();
}

async function partSys(browser) {
  const vp = { width: 390, height: 844 };
  let o = await H.open({ browser, viewport: vp });
  await o.page.evaluate(() => __qa.reset(21, null, { noTips: true })); await sleep(400);
  let u = await ui(o.page); if (u.modal) await tapAct(o.page, a => a.act === 'open', vp); await idle(o.page);
  for (let k = 0; k < 3; k++) { const s = await st(o.page); u = await ui(o.page); if (s.phase === 'ready') { await tapR(o.page, u.spin); await idle(o.page); } else if (s.phase === 'pick') { await pickByTouch(o.page); await idle(o.page); } }
  // reload during the spin animation (mid-action)
  let s = await st(o.page); u = await ui(o.page); if (s.phase === 'pick') { await pickByTouch(o.page); await idle(o.page); u = await ui(o.page); }
  await tapR(o.page, u.spin); await sleep(250);
  const pre = await st(o.page);
  await o.page.reload(); await o.page.waitForFunction(() => window.__nmReady === true); await sleep(400);
  const title = await o.page.evaluate(() => ({ title: !document.getElementById('title').classList.contains('hidden'), cont: !document.getElementById('bContinue').classList.contains('hidden') && getComputedStyle(document.getElementById('bContinue')).display !== 'none' }));
  const bc = await o.page.evaluate(() => { const r = document.getElementById('bContinue').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await tapR(o.page, bc); await sleep(600); await idle(o.page);
  const post = await st(o.page);
  const same = k => JSON.stringify(pre[k]) === JSON.stringify(post[k]);
  log('reload mid-spin', { title, phase: [pre.phase, post.phase], spinNo: [pre.spinNo, post.spinNo], heart: [pre.heart, post.heart], same: { board: same('board'), seats: same('seats'), pool: same('pool'), coins: same('coins') } });
  await o.page.screenshot({ path: path.join(OUT, 's01-after-reload.jpg'), type: 'jpeg', quality: 70 });
  // rotate
  await o.page.setViewportSize({ width: 844, height: 390 }); await sleep(600);
  const rot = await o.page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display);
  await o.page.screenshot({ path: path.join(OUT, 's02-landscape.jpg'), type: 'jpeg', quality: 70 });
  await o.page.setViewportSize(vp); await sleep(500);
  log('rotate', { landscape: rot, back: await o.page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display) });
  log('sys errors', o.errors); await o.context.close();
  // error screen: break the boot script (same kind of failure as a bad deploy)
  const html = fs.readFileSync(path.resolve(__dirname, '../../src/index.html'), 'utf8').replace('showTitle();\nrequestAnimationFrame(frameLoop);', 'showTitle(); null.x;\nrequestAnimationFrame(frameLoop);');
  o = await H.open({ browser, viewport: vp, html, noWait: true }); await sleep(900);
  log('error screen', await o.page.evaluate(() => ({ shown: !document.getElementById('err').classList.contains('hidden'), text: document.getElementById('err').textContent.replace(/\s+/g, ' ').slice(0, 80) })));
  await o.page.screenshot({ path: path.join(OUT, 's03-error.jpg'), type: 'jpeg', quality: 70 }); await o.context.close();
  o = await H.open({ browser, viewport: vp, noStorage: true }); await o.page.evaluate(() => __qa.reset(3, null, { noTips: true })); await sleep(300); u = await ui(o.page); if (u.modal) await tapAct(o.page, a => a.act === 'open', vp); await idle(o.page); u = await ui(o.page); await tapR(o.page, u.spin); await idle(o.page);
  log('noStorage', { spinNo: (await st(o.page)).spinNo, errors: o.errors }); await o.context.close();
}

(async () => {
  const browser = await H.launch();
  try {
    if (PART === 'play' || PART === 'all') { await partPlay(browser, { width: 390, height: 844 }, '390-'); await partPlay(browser, { width: 360, height: 640 }, '360-'); }
    if (PART === 'tools' || PART === 'all') { await partTools(browser, { width: 390, height: 844 }, '390-'); await partTools(browser, { width: 360, height: 640 }, '360-'); }
    if (PART === 'shop' || PART === 'all') { await partShop(browser, { width: 390, height: 844 }, '390-'); await partShop(browser, { width: 360, height: 640 }, '360-'); }
    if (PART === 'sys' || PART === 'all') await partSys(browser);
  } catch (e) { console.log('SCRIPT ERROR', e.stack); }
  await browser.close();
})();
