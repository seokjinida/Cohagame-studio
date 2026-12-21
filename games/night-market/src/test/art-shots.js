// Art shots for games/night-market/art/shots/ (390x844, JPEG):
//  title, first evening card, reels spinning, cooking + serving moment, tool preview, pick sheet, shop, result, end,
//  the six evening themes (stall, sky, weather, guests), the tier-4 포차 한상 moment, and a sheet of every code-drawn sprite.
// Usage: LIBS=/path/to/node_modules node test/art-shots.js [outDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(__dirname, '..', '..', 'art', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { page, browser, errors } = await H.open();
  const shot = name => page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 84 });
  const idle = async () => { for (let i = 0; i < 400; i++) { if (await page.evaluate(() => __qa.idle())) return; await sleep(25); } };
  const tap = async sel => { const r = await page.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel); await H.tap(page, r.x, r.y, 30); };
  await sleep(600); await shot('01-title');
  await page.evaluate(() => __qa.reset(3)); await sleep(500); await shot('02-intro');
  await sleep(400); await tap('#modal [data-act="open"]'); await idle(); await sleep(300);
  await tap('#bSpin'); await sleep(420); await shot('03-spin');
  await sleep(1050); await shot('04-cook');
  await sleep(700); await shot('05-serve');
  await idle(); await sleep(400); await shot('06-pick');
  await page.evaluate(() => __qa.reset(5, 'tools', { noTips: true })); await idle(); await tap('#bSpin'); await idle(); await sleep(300); await shot('07-tool-preview');
  await page.evaluate(() => __qa.reset(9, 'result', { noTips: true })); await sleep(600); await shot('08-result');
  await page.evaluate(() => __qa.reset(9, 'shop', { noTips: true })); await sleep(600); await shot('09-shop');
  await page.evaluate(() => __qa.reset(5, 'end', { noTips: true })); await sleep(600); await shot('10-end');
  for (let e = 0; e < 6; e++) {   // every evening's look, with a full counter of its guests and a cooked board
    await page.evaluate(e => {
      __qa.reset(5, 'late', { noTips: true }); const s = __qa.st, C = __qa.sim.CFG; s.eve = e; const menu = Object.keys(C.eve[e].menu);
      const n = C.eve[e].seats; s.seats = Array.from({ length: n }, (_, i) => ({ id: 700 + i, look: (i * 3 + e) % 9, order: i === n - 1 && C.eve[e].vip ? C.eve[e].vip : menu[i % menu.length], pat: 1 + (i % 4), max: 4 }));
      const ings = Object.keys(C.ing); s.board = Array.from({ length: C.N }, (_, i) => i % 7 === 3 ? menu[i % menu.length] : ings[(i * 5 + e) % ings.length]); s.phase = 'tool'; __qa.sync();
    }, e);
    await sleep(900); await shot(`11-evening-${e + 1}`);
  }
  // the top tier: a kept 계란 떡볶이 + 어묵 + 파 next to it → 어묵탕 → 포차 한상 for the regular
  await page.evaluate(() => { __qa.reset(5, 'late', { noTips: true }); const s = __qa.st, ings = ['tteok', 'sauce', 'kkochi', 'banjuk', 'pat', 'honey', 'egg'];
    s.board = Array.from({ length: 20 }, (_, i) => ings[(i * 3) % ings.length]); s.board[7] = 'eggbokki'; s.board[8] = 'eomuk'; s.board[9] = 'pa';
    s.seats = [{ id: 901, look: 2, order: 'pocha', pat: 5, max: 6 }, { id: 902, look: 4, order: 'eomuktang', pat: 3, max: 4 }, { id: 903, look: 6, order: 'eggbokki', pat: 2, max: 4 }, null]; s.phase = 'tool'; s.swaps = 1; __qa.sync(); });
  await sleep(700); await shot('13-pocha-before');
  await tap('#bSpin'); await sleep(560); await shot('14-pocha-cook'); await sleep(450); await shot('15-pocha-serve');
  await idle();
  // sprite sheet
  const spr = await page.evaluate(() => __qa.sprites());
  await page.setContent(`<body style="margin:0;background:#2a1a12;font:bold 13px sans-serif;color:#f6e2be;display:flex;flex-wrap:wrap;width:390px">${Object.entries(spr).map(([k, u]) => `<div style="width:97px;text-align:center;padding:4px 0"><img src="${u}" width="80" height="80"><div>${k}</div></div>`).join('')}</body>`);
  await sleep(300); await page.screenshot({ path: path.join(OUT, '12-sprites.jpg'), type: 'jpeg', quality: 88, fullPage: true });
  console.log(`${fs.readdirSync(OUT).length} shots in ${OUT}; console errors ${errors.length}`);
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
