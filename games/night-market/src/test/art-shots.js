// Art shots for games/night-market/art/shots/ (390x844, JPEG), the screens a first-time player meets, in order:
//  title, first evening card, evening 1 spins 1-3 (the first cook and serve with captions, the first swap with its pulsing
//  cells, the first pick), each later evening's market card (its one new rule) and its first moment, the shop, a result,
//  the end, the 포차 한상 moment, and a sheet of every code-drawn sprite.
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
  await tap('#bNew'); await sleep(300); await page.evaluate(() => __qa.reset(3)); await sleep(500); await shot('02-intro');
  await sleep(400); await tap('#modal [data-act="open"]'); await idle(); await sleep(300); await shot('03-e1-ready');
  await tap('#bSpin'); await sleep(1400); await shot('04-e1-spin1-cook');
  await sleep(2600); await shot('05-e1-spin1-serve');
  await idle(); await sleep(300); await tap('#bSpin'); await idle(); await sleep(400); await shot('06-e1-spin2-swap');
  const h = await page.evaluate(() => __qa.hint()); const cells = (await page.evaluate(() => __qa.ui())).cells;
  for (const i of [h.a, h.b]) { await H.tap(page, cells[i].cx, cells[i].cy, 30); await sleep(150); }
  await sleep(900); await shot('07-e1-spin2-cook');
  await idle(); await sleep(300); await tap('#bSpin'); await idle(); await tap('#bSpin'); await idle(); await sleep(600); await shot('08-e1-spin3-pick');
  for (const K of [2, 3, 4, 5, 6]) {   // each later evening: the market card naming its one new rule, then its first moment
    await page.evaluate(k => __qa.reset(7, 'market' + k), K); await sleep(700); await shot(`${String(5 + K * 2).padStart(2, '0')}-e${K}-market`);
    await tap('#modal [data-act="start"]'); await idle(); await sleep(400); await shot(`${String(6 + K * 2).padStart(2, '0')}-e${K}-start`);
  }
  await page.evaluate(() => __qa.reset(9, 'result', { noTips: true })); await sleep(600); await shot('19-result');
  await page.evaluate(() => __qa.reset(5, 'end', { noTips: true })); await sleep(600); await shot('20-end');
  // the top tier: a kept 계란 떡볶이 + 어묵 + 파 next to it → 어묵탕 → 포차 한상 for the regular
  await page.evaluate(() => { __qa.reset(5, 'late', { noTips: true }); const s = __qa.st, ings = ['tteok', 'sauce', 'kkochi', 'banjuk', 'pat', 'honey', 'egg'];
    s.board = Array.from({ length: 20 }, (_, i) => ings[(i * 3) % ings.length]); s.board[7] = 'eggbokki'; s.board[8] = 'eomuk'; s.board[9] = 'pa';
    s.seats = [{ id: 901, look: 2, order: 'pocha', pat: 5, max: 6 }, { id: 902, look: 4, order: 'eomuktang', pat: 3, max: 4 }, { id: 903, look: 6, order: 'eggbokki', pat: 2, max: 4 }, null]; s.phase = 'tool'; s.swaps = 1; __qa.sync(); });
  await sleep(700); await shot('21-pocha-before');
  await tap('#bSpin'); await sleep(1200); await shot('22-pocha-cook'); await sleep(1600); await shot('23-pocha-serve');
  await idle();
  // sprite sheet
  const spr = await page.evaluate(() => __qa.sprites());
  await page.setContent(`<body style="margin:0;background:#2a1a12;font:bold 13px sans-serif;color:#f6e2be;display:flex;flex-wrap:wrap;width:390px">${Object.entries(spr).map(([k, u]) => `<div style="width:97px;text-align:center;padding:4px 0"><img src="${u}" width="80" height="80"><div>${k}</div></div>`).join('')}</body>`);
  await sleep(300); await page.screenshot({ path: path.join(OUT, '24-sprites.jpg'), type: 'jpeg', quality: 88, fullPage: true });
  console.log(`${fs.readdirSync(OUT).length} shots in ${OUT}; console errors ${errors.length}`);
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
