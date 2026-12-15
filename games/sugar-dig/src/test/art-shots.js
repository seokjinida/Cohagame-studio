// Screenshots of every band at deviceScaleFactor 2 (a real tap on a cell while shooting) → games/sugar-dig/art/shots/
// plus the workshop, the rock-candy bounce, the ending, and sheet.jpg (all shots side by side).
// Usage: node test/art-shots.js [outDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.resolve(__dirname, '..', '..', 'art', 'shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAMES = ['1-cream', '2-jelly', '3-caramel', '4-rock', '5-opal', '6-star'];
const SPOON = [1, 1, 2, 3, 4, 5]; // spoon value needed to dig the band's own material
(async () => {
  const { page, errors, browser } = await H.open({ dpr: 2 });
  const files = []; const jpg = async n => { const f = path.join(OUT, n + '.jpg'); await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); files.push(f); };
  const ev = (f, a) => page.evaluate(f, a);
  await sleep(400); await jpg('0-title');
  const u0 = await ev(() => __qa.ui()); await H.tap(page, u0.start.x + u0.start.w / 2, u0.start.y + u0.start.h / 2); await sleep(300);
  const starts = await ev(() => { const S = __qa.sim; return S.CFG.bands.map((b, k) => S.bandStart[k]); });
  for (let b = 0; b < 6; b++) {
    const j = starts[b] + 3, lv = { spoon: SPOON[b] - 1, warmth: b, speed: Math.min(b, 4) };
    await ev(([j, lv, b]) => { __qa.reset(3); __qa.setLevels(lv); __qa.dive(4, j); __qa.setWarmth(__qa.state().cap * (b === 3 ? 0.2 : 0.8)); __qa.clearFx(); }, [j, lv, b]);
    await sleep(700);
    const c = (await ev(() => __qa.cells())).find(q => q.frontier && q.ok && q.j >= j) || (await ev(() => __qa.cells())).find(q => q.frontier && q.ok);
    if (c) await H.tap(page, c.x, c.y);
    await sleep(b >= 3 ? 900 : 650); await jpg(NAMES[b]);
  }
  // rock-candy bounce (spoon too weak)
  await ev(() => { __qa.reset(4); __qa.setCell(4, 0, 'rock'); __qa.clearFx(); }); await sleep(300);
  const r = await ev(() => __qa.cellRect(4, 0)); await H.tap(page, r.cx, r.cy); await sleep(110); await jpg('7-bounce');
  // workshop with a few things to buy
  await ev(() => { __qa.reset(5); __qa.give({ cotton: 300, jelly: 240, jam: 260, caramel: 120 }); __qa.phaseShop(); }); await sleep(600);
  const sp = (await ev(() => __qa.ui())).cards.find(c => c.id === 'spoon'); await H.tap(page, sp.cx, sp.cy); await sleep(180); await jpg('8-workshop-buy');
  // the ending: dig a legendary core
  await ev(() => { __qa.reset(6); const C = __qa.sim.CFG; __qa.setLevels({ spoon: 4, speed: 6, warmth: 7 }); __qa.dive(4, C.rows - 2); __qa.clearFx(); }); await sleep(600);
  const cr = await ev(() => { const C = __qa.sim.CFG; return __qa.cellRect(4, C.rows - 1); }); await H.tap(page, cr.cx, cr.cy);
  await sleep(3600); await jpg('9-core'); await sleep(3800); await jpg('10-end');
  // contact sheet
  const imgs = files.map(f => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'));
  const sheet = await browser.newPage({ viewport: { width: 390 * 6 + 70, height: 844 * 2 + 30 }, deviceScaleFactor: 1 });
  await sheet.setContent(`<body style="margin:0;background:#1a1026;display:grid;grid-template-columns:repeat(6,390px);gap:10px;padding:10px">${imgs.map(s => `<img src="${s}" style="width:390px;height:844px">`).join('')}</body>`);
  await sleep(300); await sheet.screenshot({ path: path.join(OUT, 'sheet.jpg'), type: 'jpeg', quality: 80 });
  console.log('shots:', files.length + 1, 'errors:', errors.length, '→', OUT); await browser.close();
})().catch(e => { console.error(e); process.exit(2); });
