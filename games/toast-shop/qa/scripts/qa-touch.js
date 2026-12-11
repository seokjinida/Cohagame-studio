const { open, touch, tap, tapEl } = require('/home/user/game-studio/games/toast-shop/src/test/harness.js');
const OUT = '/home/user/game-studio/games/toast-shop/qa/shots'; require('fs').mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ui = p => p.evaluate(() => __qa.ui()), qs = p => p.evaluate(() => __qa.state());
async function px(page, x, y) { return page.evaluate(([x, y]) => { const c = document.getElementById('cv').getBoundingClientRect(); const s = Math.min(c.width / 390, c.height / 844); return [c.left + (c.width - 390 * s) / 2 + x * s, c.top + (c.height - 844 * s) / 2 + y * s]; }, [x, y]); }
async function tapR(page, r) { const [x, y] = await px(page, r.x + r.w / 2, r.y + r.h / 2); await tap(page, x, y); }
const B = async (page, k) => (await ui(page)).layout.btn.find(b => b.k === k);
const log = (...a) => console.log(...a);
(async () => {
  let { browser, page, errors, requests } = await open({ dpr: 2 });
  await tapEl(page, '#goBtn'); await wait(2400);
  let u = await ui(page); log('mode after start', u.mode);
  // live real-time tutorial loop by touch only
  await tapR(page, await B(page, 'butter')); await wait(2700);
  await tapR(page, await B(page, 'egg')); await wait(150);
  await tapR(page, await B(page, 'cab')); await wait(3000);
  const L = u.layout;
  await tapR(page, L.slots[0]); let s = await qs(page); log('flip', JSON.stringify(s.slots[0]));
  for (let i = 0; i < 40 && (await qs(page)).slots[0].s !== 'ready'; i++) await wait(100);
  await tapR(page, L.slots[0]); await wait(100);
  await tapR(page, await B(page, 'sauce')); await tapR(page, await B(page, 'sugar'));
  await tapR(page, L.wrap); await wait(100);
  s = await qs(page); log('tray', JSON.stringify(s.tray), 'spot0', JSON.stringify(s.spots));
  const si = s.spots.findIndex(Boolean);
  await tapR(page, L.spots[si]); await wait(300);
  s = await qs(page); u = await ui(page); log('served', s.stats.served, 'fx', u.fx, 'hint', u.hint);
  await page.screenshot({ path: OUT + '/01-first-sale.png' });
  // end day -> summary -> shop by touch
  await page.evaluate(() => __qa.endDay()); await wait(400);
  await page.screenshot({ path: OUT + '/02-summary.png' });
  await tapEl(page, '#sumNext'); await wait(300); u = await ui(page); log('after sumNext', u.mode, u.overlay);
  await page.evaluate(() => __qa.setCoins(500)); await page.evaluate(() => __qa.openShop()); await wait(200);
  for (const id of ['griddle', 'butter', 'radio', 'menu']) { await tapEl(page, `.scard[data-id="${id}"]`); await wait(120); }
  await page.screenshot({ path: OUT + '/03-shop-toasts.png' });
  u = await ui(page); log('toasts visible', JSON.stringify(u.toast));
  const rects = await page.evaluate(() => Array.from(document.querySelectorAll('.gm-toast')).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), getComputedStyle(e).opacity]; }));
  log('toast rects', JSON.stringify(rects));
  const shopFont = await page.evaluate(() => Array.from(document.querySelectorAll('#shop *')).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(x => x).reduce((a, b) => Math.min(a, b), 99));
  log('shop min font', shopFont);
  // reload during shop: save survives?
  await page.reload(); await page.waitForFunction(() => window.__tsReady === true); u = await ui(page);
  log('after reload', JSON.stringify({ mode: u.mode, day: u.day, coins: u.coins, save: u.save, go: await page.textContent('#goBtn') }));
  await tapEl(page, '#goBtn'); await wait(2500); u = await ui(page); log('back to play mode', u.mode, 'slots', u.griddleSlots, 'menuRows', u.menuRows);
  await page.screenshot({ path: OUT + '/04-day2-play-upgraded.png' });
  // counter crowd: day 5 full upgrades, live a bit
  await page.evaluate(() => { __qa.reset(7, { day: 5, upg: { griddle: 2, butter: 2, radio: 2, menu: 2 }, met: [0, 1, 2, 3, 4, 5], tutorial: false }); });
  let found = false;
  for (let i = 0; i < 400; i++) { await page.evaluate(() => __qa.tick(15)); s = await qs(page); if (s.street.filter(c => c.reg >= 0).length && s.queue.length >= 2 && s.spots.filter(Boolean).length >= 2) { found = true; break; } }
  log('crowd frame', found, JSON.stringify({ street: s.street, queue: s.queue, spots: s.spots.map(c => c && [c.reg, c.intro, c.known]) }));
  await page.screenshot({ path: OUT + '/05-day5-crowd.png' });
  await page.screenshot({ path: OUT + '/05b-counter-crop.png', clip: { x: 0, y: 50, width: 390, height: 290 } });
  // walk-in: single regular on the street, empty queue
  await page.evaluate(() => __qa.reset(3, { day: 3, upg: { griddle: 1, menu: 1 }, met: [0, 1, 2, 3], tutorial: false }));
  for (let i = 0; i < 400; i++) { await page.evaluate(() => __qa.tick(6)); s = await qs(page); const r = s.street.find(c => c.reg >= 0); if (r && r.app < 4) break; }
  log('walk-in', JSON.stringify(s.street));
  await page.screenshot({ path: OUT + '/06-regular-walkin.png', clip: { x: 0, y: 50, width: 390, height: 290 } });
  // intro bubble (first visit)
  await page.evaluate(() => __qa.reset(11, { day: 2, upg: {}, met: [], tutorial: false }));
  for (let i = 0; i < 600; i++) { await page.evaluate(() => __qa.tick(6)); s = await qs(page); const c = s.spots.find(c => c && c.reg >= 0 && c.intro && c.spotT > 1.1); if (c) break; }
  log('intro spot', JSON.stringify(s.spots));
  u = await ui(page); log('fx', JSON.stringify(u.fx));
  await page.screenshot({ path: OUT + '/07-intro-bubble.png', clip: { x: 0, y: 50, width: 390, height: 290 } });
  // menu board text
  await page.screenshot({ path: OUT + '/08-menuboard.png', clip: { x: 0, y: 300, width: 390, height: 110 } });
  log('errors', JSON.stringify(errors), 'external', requests.filter(r => !r.startsWith('http://toast-shop.test/')).length, 'total req', requests.length);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
