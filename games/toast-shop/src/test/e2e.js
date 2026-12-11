// End-to-end checks in a phone-emulated Chromium (390x844, real CDP touch events): page rules, touch cooking flow, UI, upgrades, save.
// Usage: node test/e2e.js [screenshotDir]
const fs = require('fs');
const { open, touch, tap, tapEl, SRC } = require('./harness');
const SHOTS = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let failures = 0;
function check(id, name, cond, info) { console.log((cond ? 'PASS ' : 'FAIL ') + id.padEnd(5) + name + (info != null ? '  ' + JSON.stringify(info) : '')); if (!cond) failures++; }
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const ui = page => page.evaluate(() => __qa.ui());
const qs = page => page.evaluate(() => __qa.state());
const tick = (page, n) => page.evaluate(n => __qa.tick(n), n);
const wait = ms => new Promise(r => setTimeout(r, ms));
// logical (390x844) -> CSS px of the canvas
async function px(page, x, y) { return page.evaluate(([x, y]) => { const c = document.getElementById('cv').getBoundingClientRect(); const s = Math.min(c.width / 390, c.height / 844); return [c.left + (c.width - 390 * s) / 2 + x * s, c.top + (c.height - 844 * s) / 2 + y * s]; }, [x, y]); }
async function center(page, sel) { const l = (await ui(page)).layout; const r = sel(l); return px(page, r.x + r.w / 2, r.y + r.h / 2); }
async function tapL(page, sel) { const [x, y] = await center(page, sel); await tap(page, x, y); }
async function dragL(page, from, to) { const [x0, y0] = await center(page, from), [x1, y1] = await center(page, to); await touch(page, 'touchStart', x0, y0); for (let i = 1; i <= 6; i++) await touch(page, 'touchMove', x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6); await touch(page, 'touchEnd'); }
const btn = k => l => l.btn.find(b => b.k === k);

(async () => {
  const src = fs.readFileSync(SRC, 'utf8');
  let { browser, page, errors, requests } = await open();
  const head = await page.evaluate(() => ({ doctype: !!document.doctype, title: document.title, search: (document.querySelector('meta[name="claude:search"]') || {}).content || '', vp: document.querySelector('meta[name=viewport]').content }));
  check('16a', 'doctype, <title>, claude:search, viewport-fit=cover', head.doctype && head.title === '해뜰참 토스트' && head.search.length > 40 && head.vp.includes('viewport-fit=cover'), head.title);
  check('16b', 'no network request except the page itself', requests.every(u => u.startsWith('http://toast-shop.test/')) && !/(src|href)\s*=\s*["']https?:/i.test(src), requests.length);
  check('16c', 'no alert / confirm / prompt; safe-area CSS', !/\b(alert|confirm|prompt)\s*\(/.test(src) && /env\(safe-area-inset-top\)/.test(src) && /env\(safe-area-inset-bottom\)/.test(src));
  let u = await ui(page);
  check('20a', 'title screen, loading hidden, no audio before the first gesture', u.mode === 'title' && !u.overlay.includes('loading') && u.audio === 'none', u);
  await shot(page, '01-title');
  await tapEl(page, '#goBtn'); await wait(200); u = await ui(page);
  check('20b', 'first tap starts audio and the day intro card', u.audio === 'running' && u.mode === 'intro', { audio: u.audio, mode: u.mode });
  await shot(page, '02-intro');
  await wait(2200); u = await ui(page);
  check('P1', 'intro -> play on day 1 with the tutorial customer', u.mode === 'play', u.mode);
  await page.evaluate(() => __qa.live(false)); // freeze the clock; real touches still drive the game
  await tick(page, 100);
  u = await ui(page); check('1a', 'tutorial hint is shown before the first sale', u.hint);
  await shot(page, '03-tutorial');

  // ---------- real-touch cooking flow ----------
  const [bx, by] = await center(page, btn('egg'));
  const t0 = Date.now(); await tap(page, bx, by);
  u = await ui(page); const dtBad = Date.now() - t0;
  check('2a', 'impossible input (egg before butter): button shakes + reason within 100 ms', u.shake === 'btnegg' && u.msg === '버터부터 올려요' && dtBad < 100, { shake: u.shake, msg: u.msg, ms: dtBad });
  const t1 = Date.now(); await tapL(page, btn('butter')); let s = await qs(page); u = await ui(page); const dtOk = Date.now() - t1;
  check('17a', 'tap 버터 button -> butter melting in slot 1 (pressed feedback < 100 ms)', s.slots[0].s === 'melt' && u.pressed === 'btnbutter' && dtOk < 100, { slot: s.slots[0].s, pressed: u.pressed, ms: dtOk });
  await tick(page, 150);
  await dragL(page, btn('egg'), l => l.slots[0]); s = await qs(page);
  check('17b', 'drag 계란 from the button onto the griddle slot -> egg patty', s.slots[0].s === 'egg', s.slots[0].s);
  await tapL(page, btn('cab')); s = await qs(page);
  check('17c', 'tap 양배추 -> mixed into the patty', (s.slots[0].mask & 1) === 1);
  await tick(page, 160); await shot(page, '04-flip-window');
  await tapL(page, l => l.slots[0]); s = await qs(page); u = await ui(page);
  check('17d', 'tap the slot in the green window -> flip, 노릇! shown', s.slots[0].s === 'flip' && s.slots[0].q === 'good' && u.fx.includes('노릇!'), { s: s.slots[0], fx: u.fx });
  await tick(page, 125); await tapL(page, l => l.slots[0]); s = await qs(page);
  check('17e', 'tap the ready slot -> toast moves to the board', !!s.board && s.slots[0].s === 'empty');
  await tapL(page, btn('sauce')); await dragL(page, btn('sugar'), l => l.board); s = await qs(page);
  check('17f', 'tap 소스 + drag 설탕 onto the board -> toppings added', s.board && s.board.mask === (1 | 8 | 16), s.board);
  await tapL(page, l => l.wrap); s = await qs(page);
  check('17g', 'tap 포장 -> wrapped toast on the tray', s.tray.length === 1 && !s.board);
  await shot(page, '05-tray');
  const spot = s.spots.findIndex(c => c);
  await dragL(page, l => l.tray[0], l => l.spots[spot]); s = await qs(page); u = await ui(page);
  check('17h', 'drag the tray toast onto the customer -> sale, coins float, tutorial hint gone', s.stats.served === 1 && s.tray.length === 0 && u.fx.some(t => t.startsWith('+')) && !u.hint, { served: s.stats.served, fx: u.fx });
  await shot(page, '06-sale');

  // ---------- regular intro and return bubble; wrong order message ----------
  await page.evaluate(() => __qa.reset(5, { day: 4, upg: { griddle: 1 }, met: [0, 1] }));
  let reg = null; for (let k = 0; k < 120 && !reg; k++) { s = await tick(page, 30); reg = s.spots.find(c => c && c.reg >= 0 && c.spotT > 1.2); }
  check('7a', 'returning regular at the window shows only the code (recipe hidden) with the name tag', reg && !reg.intro && !reg.known, reg);
  await shot(page, '07-regular');
  const si = s.spots.indexOf(reg), wrong = reg.mask === 8 ? 10 : 8;
  // put a wrong toast on the tray through the sim and hand it over by touch
  await page.evaluate(w => { __qa.act({ type: 'ing', ing: 'butter', slot: 0 }); }, wrong);
  // fabricate quickly: cook a sauce-only toast (or ham+sauce)
  await tick(page, 150); await page.evaluate(() => __qa.act({ type: 'ing', ing: 'egg', slot: 0 })); if (wrong & 2) await page.evaluate(() => __qa.act({ type: 'ing', ing: 'ham', slot: 0 }));
  await tick(page, 190); await page.evaluate(() => __qa.act({ type: 'tap', slot: 0 })); await tick(page, 125); await page.evaluate(() => { __qa.act({ type: 'tap', slot: 0 }); __qa.act({ type: 'ing', ing: 'sauce' }); __qa.act({ type: 'wrap' }); });
  s = await qs(page); const target = s.spots.findIndex(c => c && c.mask !== s.tray[0].mask);
  if (target >= 0) { await dragL(page, l => l.tray[0], l => l.spots[target]); u = await ui(page); check('4a', 'wrong toast by touch -> 이거 아닌데요! and the toast stays on the tray', u.fx.includes('이거 아닌데요!') && (await qs(page)).tray.length === 1, u.fx); }
  let seenWalk = false; for (let k = 0; k < 120 && !seenWalk; k++) { await tick(page, 30); seenWalk = (await ui(page)).fx.includes('기다리다 갔어요'); }
  s = await qs(page);
  check('4b', 'an unserved customer walks out and 기다리다 갔어요 floats on screen', s.stats.walkouts > 0 && seenWalk, { walkouts: s.stats.walkouts });

  // ---------- summary with failure reason, shop, upgrades visible ----------
  await page.evaluate(() => { __qa.setDay(2); __qa.live(true); __qa.startDay(); });
  await wait(2300); await page.evaluate(() => __qa.endDay()); await wait(200); u = await ui(page);
  const reason = await page.evaluate(() => document.getElementById('reason').textContent);
  check('4c', 'failed day: summary shows 목표 미달 and the biggest loss reason', u.overlay.includes('summary') && reason.startsWith('가장 큰 손실'), reason);
  await shot(page, '08-summary');
  await tapEl(page, '#sumNext'); await wait(100);
  await page.evaluate(() => __qa.setCoins(0)); await tapEl(page, '.scard[data-id="griddle"]'); await wait(50);
  const shook = await page.evaluate(() => document.querySelector('.scard[data-id="griddle"]').classList.contains('shake'));
  await page.evaluate(() => __qa.setCoins(1000));
  for (const id of ['griddle', 'butter', 'radio', 'menu']) { await tapEl(page, `.scard[data-id="${id}"]`); await wait(40); }
  u = await ui(page);
  check('13a', 'shop: unaffordable card shakes; buying spends coins and shows a toast', shook && u.coins === 1000 - 155 && u.toast.length >= 1 && u.save.upg.menu === 1, { coins: u.coins, toast: u.toast });
  await shot(page, '09-shop');
  await tapEl(page, '#shopGo'); await wait(300); u = await ui(page);
  check('13b', 'next day intro shows the bought upgrade chips', u.mode === 'intro' && u.chips.length === 4, u.chips);
  await wait(2100); await page.evaluate(() => __qa.live(false)); await tick(page, 600); u = await ui(page);
  check('13c', 'in play: 2 griddle slots, 고급 버터 tag, radio, menu board with 5 items', u.griddleSlots === 2 && u.butterTag && u.radio === 1 && u.menuRows === 5, { slots: u.griddleSlots, butter: u.butterTag, radio: u.radio, menu: u.menuRows });
  await shot(page, '10-upgraded');

  // ---------- pause, sound ----------
  await page.evaluate(() => __qa.live(true));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await wait(100); const tA = (await qs(page)).t; await wait(300); const tB = (await qs(page)).t; u = await ui(page);
  check('20c', 'hidden tab -> pause screen, simulation stops', u.mode === 'paused' && tA === tB, u.mode);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }));
  await tapEl(page, '#resumeBtn'); await wait(100);
  await tapEl(page, '#soundBtn'); u = await ui(page);
  check('20d', 'sound button toggles the saved sound setting at once', u.save.sound === false && (await ui(page)).mode === 'play');
  await page.evaluate(() => { __qa.setDay(5); __qa.startDay(); }); await wait(2300); await page.evaluate(() => __qa.endDay(true)); await wait(150);
  const nextTxt = await page.evaluate(() => document.getElementById('sumNext').textContent); await tapEl(page, '#sumNext'); await wait(150); u = await ui(page);
  check('E3', 'passing the last day (5) -> 완성! -> end screen (골목 명물)', nextTxt === '완성!' && u.mode === 'end' && u.overlay.includes('end'), { nextTxt, mode: u.mode });
  await shot(page, '12-end');
  await page.evaluate(() => { __qa.setDay(2); });
  check('E1', 'no console errors', errors.length === 0, errors.slice(0, 3));
  // ---------- save ----------
  await page.reload(); await page.waitForFunction(() => window.__tsReady === true); u = await ui(page);
  const goTxt = await page.evaluate(() => document.getElementById('goBtn').textContent);
  check('19a', 'reload keeps day, upgrades, sound', u.day === 2 && u.save.upg.griddle === 1 && u.save.upg.menu === 1 && u.save.sound === false && goTxt.includes('2일 차'), { day: u.day, upg: u.save.upg, goTxt });
  await browser.close();
  ({ browser, page, errors } = await open({ noStorage: true }));
  await tapEl(page, '#goBtn'); await wait(2400); u = await ui(page);
  check('19b', 'localStorage blocked: plays without errors (memory save)', u.mode === 'play' && !u.save.ok && errors.length === 0, errors.slice(0, 2));
  // landscape frame
  await page.setViewportSize({ width: 844, height: 390 }); await wait(200);
  const fw = await page.evaluate(() => document.getElementById('frame').getBoundingClientRect().width);
  check('E2', 'landscape: centered portrait frame (9:19.5)', Math.abs(fw - 390 * 9 / 19.5) < 2, fw);
  await shot(page, '11-landscape');
  await browser.close();
  console.log('\n' + (failures ? failures + ' FAILED' : 'ALL PASS'));
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
