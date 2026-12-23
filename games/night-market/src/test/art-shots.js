// Art shots for games/night-market/art/shots/ (390x844, JPEG), the screens a first-time player meets, in order:
//  title, first evening card, evening 1 spins 1-3 (the first cook and serve with captions, the first swap with its pulsing
//  cells, the first pick), each later evening's market card (its one new rule) and its first moment, the shop, a result,
//  the end, the 포차 한상 moment, a sheet of every code-drawn sprite, the goal card, leftovers being sold, and evenings 2-6
//  with the most customers they can have, in the swap phase, at 390x844 and 360x640; a customer on the last spin, the new-dish
//  banner and the last evening ending at its goal.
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
  await sleep(400); await tap('#bSpin'); await sleep(900); await shot('07-e1-spin2-cook');
  await idle(); await sleep(300); await tap('#bSpin'); await idle(); await tap('#bSpin'); await idle(); await sleep(600); await shot('08-e1-spin3-pick');
  for (const K of [2, 3, 4, 5, 6]) {   // each later evening: the market card naming its one new rule, then its first moment
    await page.evaluate(k => __qa.reset(7, 'market' + k), K); await sleep(700); await shot(`${String(5 + K * 2).padStart(2, '0')}-e${K}-market`);
    if (K === 6) { await tap('#modal [data-buy="0"]'); await sleep(200); } await tap('#modal [data-act="start"]'); await idle(); await sleep(400); await shot(`${String(6 + K * 2).padStart(2, '0')}-e${K}-start`);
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
  // the goal met: the evening ends at once, the win shows on the stall (then the result card); and leftovers cleared
  await page.evaluate(() => { __qa.reset(5, 'tools', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.heart = __qa.sim.CFG.eve[s.eve].target - 1; s.board = new Array(20).fill(null); s.board[6] = 'tteok'; s.board[7] = 'kkochi';
    s.seats = [{ id: 1, look: 2, order: 'tteokbar', pat: 3, max: 4 }, { id: 2, look: 3, order: 'eomuktang', pat: 3, max: 4 }, null, null]; s.seen = { serve: 1, keep: 1 }; s.made = { tteokbar: 1 }; __qa.sync(); });
  await sleep(300); await tap('#bSpin');
  for (let i = 0; i < 300 && !/목표 달성/.test(await page.evaluate(() => __qa.ui().banner || '')); i++) await sleep(20);
  await sleep(250); await shot('25-goal-card'); await idle();
  await page.evaluate(() => { __qa.reset(5, 'tools', { noTips: true }); const s = __qa.st; s.seen = { keep: 1 }; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 0;
    s.board = new Array(20).fill(null); for (const [a, b] of [[0, 1], [3, 4], [10, 11], [13, 14]]) { s.board[a] = 'tteok'; s.board[b] = 'kkochi'; }
    s.seats = [{ id: 801, look: 1, order: 'yangnyeom', pat: 3, max: 4 }, null, null, null]; __qa.sync(); });
  await sleep(300); await tap('#bSpin');
  for (let i = 0; i < 300 && !(await page.evaluate(() => __qa.pops().some(t => t.endsWith('개까지만 남아요')))); i++) await sleep(20);
  await sleep(120); await shot('26-leftover-sold'); await idle();
  // every later evening with the most customers it can have (a stool from evening 5), in the swap phase, on the big and the small phone
  for (const [W, Hh] of [[390, 844], [360, 640]]) {
    await page.setViewportSize({ width: W, height: Hh }); await sleep(300);
    for (const K of [2, 3, 4, 5, 6]) {
      await page.evaluate(k => { __qa.reset(7, 'market' + k, { noTips: true }); if (k >= 5) __qa.st.stool = 1; }, K); await sleep(500);
      await page.evaluate(() => { const g = document.querySelector('#modal [data-buy="0"]'); if (g) g.click(); document.querySelector('#modal [data-act="start"]').click(); }); await idle();
      await page.evaluate(() => { const s = __qa.st; s.phase = 'ready'; __qa.sim.spin(s); s.events.length = 0; __qa.sync(); }); await sleep(1900);
      await shot(`${27 + (W === 360 ? 5 : 0) + K - 2}-e${K}-full-${W}`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(200);
  // a customer on the last spin: the bubble says what leaving costs
  await page.evaluate(() => { __qa.reset(5, 'tools', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 1; s.seats = [{ id: 1, look: 2, order: 'tteokbar', pat: 1, max: 4 }, { id: 2, look: 3, order: 'yangnyeom', pat: 3, max: 4 }, null, null]; __qa.sync(); });
  await sleep(600); await shot('37-last-spin');
  // a new dish: the banner sits under the board, clear of the orders
  await page.evaluate(() => { __qa.reset(5, 'tools', { noTips: true }); const s = __qa.st; s.seen = {}; s.made = {}; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.board = new Array(20).fill(null); s.board[6] = 'tteok'; s.board[7] = 'kkochi'; s.board[8] = 'sauce';
    s.seats = [{ id: 1, look: 2, order: 'yangnyeom', pat: 3, max: 4 }, { id: 2, look: 3, order: 'tteokbar', pat: 3, max: 4 }, null, null]; __qa.sync(); });
  await sleep(300); await tap('#bSpin');
  for (let i = 0; i < 300 && !(await page.evaluate(() => document.getElementById('banner').classList.contains('on'))); i++) await sleep(20);
  await sleep(150); await shot('38-new-dish-banner'); await idle();
  // the last evening ends at its goal: the result card
  await page.evaluate(() => { __qa.reset(5, 'late', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.heart = __qa.sim.CFG.eve[5].target - 5; s.spinsLeft = 5; s.board = new Array(20).fill(null); s.board[7] = 'eggbokki'; s.board[8] = 'eomuk'; s.board[9] = 'pa';
    s.seats = [{ id: 1, look: 2, order: 'pocha', pat: 3, max: 4 }, null, null, null]; __qa.sync(); });
  await sleep(300); await tap('#bSpin'); await idle(); for (let i = 0; i < 100 && (await page.evaluate(() => __qa.ui().modal)) !== 'result'; i++) await sleep(50);
  await sleep(500); await shot('39-last-evening-goal');
  // sprite sheet
  const spr = await page.evaluate(() => __qa.sprites());
  await page.setContent(`<body style="margin:0;background:#2a1a12;font:bold 13px sans-serif;color:#f6e2be;display:flex;flex-wrap:wrap;width:390px">${Object.entries(spr).map(([k, u]) => `<div style="width:97px;text-align:center;padding:4px 0"><img src="${u}" width="80" height="80"><div>${k}</div></div>`).join('')}</body>`);
  await sleep(300); await page.screenshot({ path: path.join(OUT, '24-sprites.jpg'), type: 'jpeg', quality: 88, fullPage: true });
  console.log(`${fs.readdirSync(OUT).length} shots in ${OUT}; console errors ${errors.length}`);
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
