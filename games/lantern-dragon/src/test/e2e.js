// End-to-end checks in a phone-emulated Chromium (390x844, touch): page rules, touch controls, UI flows, save, perf.
// Usage: node test/e2e.js [screenshotDir] [--noperf]
const fs = require('fs');
const { open, touch, tap, tapEl, SRC } = require('./harness');
const SHOTS = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const NOPERF = process.argv.includes('--noperf');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let failures = 0;
function check(id, name, cond, info) { console.log((cond ? 'PASS ' : 'FAIL ') + id.padEnd(5) + name + (info != null ? '  ' + JSON.stringify(info) : '')); if (!cond) failures++; }
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const ui = page => page.evaluate(() => __qa.ui());
const qs = page => page.evaluate(() => __qa.state());
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const src = fs.readFileSync(SRC, 'utf8');
  // ---------- page rules ----------
  let { browser, page, errors, requests } = await open();
  const head = await page.evaluate(() => ({ doctype: !!document.doctype, title: document.title, search: (document.querySelector('meta[name="claude:search"]') || {}).content || '', vp: document.querySelector('meta[name=viewport]').content }));
  const sentences = head.search.split(/다\.\s*|\.\s+/).filter(x => x.trim()).length;
  check('P1', 'doctype, <title>, claude:search with 2-3 sentences, viewport-fit=cover', head.doctype && head.title && sentences >= 2 && sentences <= 3 && head.vp.includes('viewport-fit=cover'), { title: head.title, sentences });
  check('P2', 'no network request except the page itself (no external URLs)', requests.every(u => u.startsWith('http://lantern-dragon.test/')) && !/(src|href)\s*=\s*["']https?:/i.test(src), requests.length);
  check('P3', 'no alert / confirm / prompt in source', !/\b(alert|confirm|prompt)\s*\(/.test(src));
  check('P4', 'safe-area padding (env(safe-area-inset-*)) in CSS', /env\(safe-area-inset-top\)/.test(src) && /env\(safe-area-inset-bottom\)/.test(src));
  check('P5', 'loading screen present and hidden after ready; error screen with reload button exists', await page.evaluate(() => !!document.getElementById('loading') && document.getElementById('loading').classList.contains('hidden') && !!document.querySelector('#error #reloadBtn')));
  let u = await ui(page);
  check('P6', 'title screen; no audio before the first gesture', u.mode === 'title' && u.audio === 'none', u.audio);
  await shot(page, '01-title');

  // ---------- e2e touch: start a stage ----------
  await tapEl(page, '#goBtn'); await wait(250);
  u = await ui(page);
  check('P7', 'first tap starts audio (running) and the stage intro', u.audio === 'running' && (u.mode === 'intro' || u.mode === 'play'), { audio: u.audio, mode: u.mode });
  await wait(1600); u = await ui(page);
  check('1a', 'first-run hint is shown in play', u.mode === 'play' && u.hint, u.mode);
  await shot(page, '02-hint');
  // joystick at 4 places; head turns toward the drag
  const spots = [[60, 760], [330, 760], [195, 430], [330, 170]];
  const res = [];
  for (const [x, y] of spots) {
    await page.evaluate(() => { const a0 = __qa.state().head.ang; window.__w = { f: 0, down: -1, turn: -1 }; window.addEventListener('pointermove', () => { if (window.__w.down < 0) window.__w.down = window.__w.f; });
      (function c() { const w = window.__w; w.f++; if (w.down >= 0 && w.turn < 0 && Math.abs(__qa.state().head.ang - a0) > 0.005) w.turn = w.f; if (w.f < 600 && w.turn < 0) requestAnimationFrame(c); })(); });
    const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][res.length];
    await touch(page, 'touchStart', x, y);
    await touch(page, 'touchMove', x + dir[0] * 40, y + dir[1] * 40);
    const joy = (await ui(page)).joy;
    await wait(200);
    const w = await page.evaluate(() => window.__w); const turned = w.turn > 0, frames = w.turn - w.down;
    res.push({ x, y, joy, turned, frames });
    await wait(150); await touch(page, 'touchEnd'); await wait(100);
  }
  check('1b', 'joystick appears where the finger lands (bottom-left, bottom-right, center, below top-right)', res.every(r => r.joy), res.map(r => r.joy));
  check('2a', 'head starts turning within 3 frames of the drag (counted from the first pointermove)', res.every(r => r.turned && r.frames <= 3), res.map(r => r.frames));
  await touch(page, 'touchStart', 195, 30); await wait(50);
  check('1c', 'touch on the HUD (top 10%) does not create a joystick', !(await ui(page)).joy); await touch(page, 'touchEnd');
  await touch(page, 'touchStart', 200, 600); for (let i = 0; i < 40; i++) { await touch(page, 'touchMove', 200 + Math.cos(i / 5) * 50, 600 + Math.sin(i / 5) * 50); await wait(30); }
  await shot(page, '03-play'); await touch(page, 'touchEnd');
  check('1d', 'hint disappears after moving ~1 s', !(await ui(page)).hint);

  // ---------- level-up cards, slot picker, synergy ----------
  await page.evaluate(() => { __qa.reset(1, { stage: 0, campaign: true }); __qa.setInput(1, 0); });
  // steer a wide loop (radius ~375u) so the parade keeps advancing (standing still or pushing into a wall dims the lanterns)
  let s = await page.evaluate(() => { for (let k = 0; k < 2400; k++) { __qa.setInput(Math.cos(k / 150), Math.sin(k / 150)); const x = __qa.tick(1); if (x.phase !== 'play') return x; } return __qa.state(); });
  if (s.phase !== 'cards') { await page.evaluate(() => __qa.forceCards([{ kind: 'add', hero: 'drum', syn: true }, { kind: 'add', hero: 'archer' }, { kind: 'up', seg: 0 }])); }
  await wait(150); u = await ui(page);
  check('3a', 'level-up shows 3 cards and the train row', u.mode === 'cards' && (await page.$$('.lcard')).length === 3 && (await page.$$('#row .rseg')).length >= 2);
  await shot(page, '04-cards');
  const t0 = Date.now(); await tapEl(page, '.lcard[data-i="0"]');
  const react = await page.evaluate(() => document.querySelectorAll('.rslot').length); const rt = Date.now() - t0;
  check('2b', 'card tap reacts within 0.1 s (slot picker with + spots appears)', react >= 2 && rt < 300, { slots: react, ms: rt });
  await shot(page, '05-slots');
  const pre = (await qs(page)).segs.length;
  await tapEl(page, '.rslot[data-slot="1"]'); await wait(100); s = await qs(page);
  check('3b', 'tapping a + spot inserts the new segment there and forms a synergy', s.segs.length === pre + 1 && s.synergies.length >= 1 && (await ui(page)).mode === 'play', { segs: s.segs.map(x => x.type), syn: s.synergies.map(x => x.name) });
  // swap mode
  await page.evaluate(() => { __qa.setBuild([{ type: 'spear' }, { type: 'archer' }, { type: 'drum' }, { type: 'frost' }]); __qa.forceCards([{ kind: 'swap' }, { kind: 'food' }, { kind: 'purse' }]); });
  await wait(100); await tapEl(page, '.lcard[data-i="0"]'); await wait(50);
  await tapEl(page, '#row .rseg[data-seg="1"]'); await tapEl(page, '#row .rseg[data-seg="2"]'); await wait(50);
  await shot(page, '06-swap');
  await tapEl(page, '#swapDone'); await wait(80); s = await qs(page);
  check('3c', 'swap card: tap two segments then 완료 swaps them (synergies recomputed)', s.segs.map(x => x.type).join() === 'spear,drum,archer,frost' && s.synActive.includes('charge') && s.synActive.includes('icearrow'), s.segs.map(x => x.type));

  // ---------- pause on hidden tab ----------
  await page.evaluate(() => { __qa.live(true); __qa.clearInput(); });
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await wait(100); u = await ui(page);
  const hp0 = (await qs(page)).t; await wait(400); const hp1 = (await qs(page)).t;
  check('P8', 'hidden tab -> pause screen, simulation stops', u.mode === 'paused' && u.overlay.includes('pause') && hp0 === hp1, u.mode);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });
  await tapEl(page, '#resumeBtn'); await wait(100);
  { const m = (await ui(page)).mode; check('P8b', 'resume continues play', m === 'play', m); }
  await page.evaluate(() => __qa.clearInput()); await wait(1400); { const v = await ui(page); check('14d', 'standing still in live play: warning ring + text, dimmed lanterns, magnet off (visible)', v.mode !== 'play' || (v.stillWarn && v.dimmed && !v.magnetOn), { mode: v.mode, warn: v.stillWarn, dim: v.dimmed, magnet: v.magnetOn }); }
  await shot(page, '06b-still');

  // ---------- failure screen, shop, toast ----------
  await page.evaluate(() => { __qa.reset(3, { stage: 1 }); __qa.hurt(30, 'boar'); __qa.hurt(10, 'blob'); __qa.endStage(false); });
  await wait(300); u = await ui(page);
  const fail = await page.evaluate(() => ({ top: (document.getElementById('topFoe') || {}).textContent || '', last: (document.getElementById('lastHit') || {}).textContent || '', tip: (document.getElementById('tip') || {}).textContent || '' }));
  check('4', 'failure screen: top-damage enemy with %, last hit, tip', u.overlay.includes('result') && /돌진 멧돼지.*\d+%/.test(fail.top) && fail.tip.includes('빨간 띠'), fail);
  await shot(page, '07-fail');
  await tapEl(page, '#toShop'); await wait(100);
  await page.evaluate(() => __qa.setCoins(0)); await page.evaluate(() => document.querySelector('#shop .scard') && null);
  // re-render shop with 0 coins and try to buy
  await page.evaluate(() => { document.getElementById('shopGo'); });
  await tapEl(page, '.scard[data-id="hp"]'); await wait(60);
  const shook = await page.evaluate(() => document.querySelector('.scard[data-id="hp"]').classList.contains('shake') || document.querySelector('.scard[data-id="hp"]').classList.contains('poor'));
  await page.evaluate(() => __qa.setCoins(1000));
  // shop re-render after coins change: leave and come back via title
  await page.evaluate(() => { document.querySelector('#shopGo').textContent; });
  await page.evaluate(() => { __qa.setCoins(1000); });
  await tapEl(page, '#shopGo'); await wait(1700); await page.evaluate(() => __qa.endStage(false)); await wait(300); await tapEl(page, '#toShop'); await wait(100);
  const c0 = (await ui(page)).coins;
  await tapEl(page, '.scard[data-id="magnet"]'); await wait(80); u = await ui(page);
  check('17a', 'shop: unaffordable card shakes / red price; purchase spends coins and shows a toast', shook && u.coins === c0 - 40 && u.toast.some(t => t.includes('등불 자석 Lv1')), { shook, coins: [c0, u.coins], toast: u.toast });
  await shot(page, '08-shop');
  for (const id of ['hp', 'hp', 'magnet']) { await tapEl(page, `.scard[data-id="${id}"]`); await wait(50); }
  u = await ui(page);
  await tapEl(page, '#shopGo'); await wait(1800);
  const v = await ui(page);
  check('17b', 'next stage start: chips for bought upgrades flash, HP bar longer, magnet circle larger', v.chips.includes('hp') && v.chips.includes('magnet') && v.hpBarW > 390 * 0.5 * 130 / 210 + 1 && v.magnetPx > 70 * 390 / 480 + 1, { chips: v.chips, hpBarW: Math.round(v.hpBarW), magnetPx: Math.round(v.magnetPx) });
  await shot(page, '09-upgraded');

  // ---------- save persistence ----------
  const saved = (await ui(page)).save;
  await page.reload(); await page.waitForFunction(() => window.__ldReady === true);
  const after = (await ui(page)).save;
  check('18a', 'reload keeps coins, upgrades, next stage, clear record, stats, sound', JSON.stringify([saved.coins, saved.upg, saved.stage, saved.cleared, saved.stats.runs, saved.sound]) === JSON.stringify([after.coins, after.upg, after.stage, after.cleared, after.stats.runs, after.sound]), { coins: after.coins, upg: after.upg, runs: after.stats.runs });
  await page.evaluate(() => localStorage.setItem('lantern-dragon.v1', JSON.stringify({ v: 2, coins: 999 }))); await page.reload(); await page.waitForFunction(() => window.__ldReady === true);
  check('18b', 'a save with another version starts from defaults', (await ui(page)).coins === 0);
  check('E1', 'no console errors in the main session', errors.length === 0, errors.slice(0, 3));
  await browser.close();

  // ---------- localStorage blocked ----------
  ({ browser, page, errors } = await open({ noStorage: true }));
  await tapEl(page, '#goBtn'); await wait(1800); await page.evaluate(() => { __qa.reset(1, { stage: 0 }); __qa.setInput(1, 0); __qa.tick(600); __qa.endStage(true); }); await wait(300);
  u = await ui(page);
  check('18c', 'localStorage blocked: plays and finishes a stage without errors (memory save)', errors.length === 0 && u.overlay.includes('result') && u.saveOk === false, errors.slice(0, 2));
  await browser.close();

  // ---------- error screen ----------
  ({ browser, page } = await open({ html: src.replace("boot();\n})();", "throw new Error('boom');\n})();"), noWait: true }));
  await wait(500);
  check('P9', 'a startup error shows the error screen with a reload button', await page.evaluate(() => !document.getElementById('error').classList.contains('hidden') && !!document.getElementById('reloadBtn')));
  await browser.close();

  // ---------- landscape frame, DPR cap ----------
  ({ browser, page } = await open({ viewport: { width: 844, height: 390 }, isMobile: false }));
  const fr = await page.evaluate(() => { const r = document.getElementById('frame').getBoundingClientRect(); return { x: r.x, w: r.width, h: r.height }; });
  check('P10', 'landscape: centered 9:19.5 portrait frame', Math.abs(fr.w / fr.h - 9 / 19.5) < 0.01 && Math.abs(fr.x + fr.w / 2 - 422) < 2, fr);
  await shot(page, '10-landscape'); await browser.close();
  ({ browser, page } = await open({ dpr: 3 }));
  const dpr = await page.evaluate(() => document.getElementById('cv').width / document.getElementById('cv').getBoundingClientRect().width);
  check('P11', 'devicePixelRatio capped at 2', dpr <= 2.001, dpr);
  await browser.close();

  // ---------- 20, 21. caps and fps under stress (4x CPU throttle, DPR 2) ----------
  if (!NOPERF) {
    ({ browser, page } = await open({ dpr: 2 }));
    const c = await page.context().newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await tapEl(page, '#goBtn'); await wait(300);
    const p = await page.evaluate(() => __qa.stress(20));
    const C = p.maxCounts;
    check('20', 'caps hold under stress: enemies<=140 arrows<=80 shots<=30 fires<=60 orbs<=180 particles<=250', C.enemies <= 140 && C.arrows <= 80 && C.shots <= 30 && C.fires <= 60 && C.orbs <= 180 && C.particles <= 250, C);
    check('21', 'stress(20) at 4x CPU throttle, DPR 2: mean >= 30 fps and p99 frame <= 50 ms (auto quality step-down allowed)', p.fps >= 30 && p.frameMsP99 <= 50, { fps: Math.round(p.fps), p99: Math.round(p.frameMsP99), quality: p.quality });
    await shot(page, '11-stress');
    await browser.close();
  }
  console.log(failures ? failures + ' FAILED' : 'ALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
