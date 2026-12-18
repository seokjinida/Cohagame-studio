// Fixed-view screenshots for the art pass. Usage: node test/art-shots.js <prefix>   (AC_SRC=<other build> for a before shot)
// Writes art/shots/<prefix>-{title,start,alley,stack,sheet,cards,arrive,late,cats,lineup1-3}.png
const path = require('path');
const H = require('./harness');
const OUT = path.resolve(__dirname, '..', '..', 'art', 'shots');
const prefix = process.argv[2] || 'after';
(async () => {
  const { browser, page, errors } = await H.open();
  const shot = n => page.screenshot({ path: path.join(OUT, `${prefix}-${n}.png`) });
  await page.waitForTimeout(600); await shot('title');
  await page.evaluate(() => { __qa.reset(7, null, { noTips: true, live: false }); __qa.tick(45); }); await shot('start');
  // a few minutes of smart play, then pause in area B
  await page.evaluate(() => { __qa.reset(7, null, { noTips: true, live: false }); __qa.runBot('smart', 400, 7); for (let i = 0; i < 400 && __qa.state().housed < 5; i++) __qa.tick(30); __qa.stopBot(); __qa.tick(70); });
  await page.evaluate(() => { __qa.quiet(); __qa.tick(2); }); await shot('alley');
  await page.evaluate(() => { __qa.reset(9, 'rich', { noTips: true, live: false }); const st = __qa.st, S = __qa.sim; st.p.x = 2.6; st.p.z = 5.4; for (const f of ['boxhouse', 'cushion', 'step']) S.craft(st, 2, f); __qa.tick(50); });
  await shot('stack');
  // building: the sheet is up and the stack stands above it; the cards show each piece's traits
  await page.evaluate(() => { __qa.reset(3, 'rich', { noTips: true, live: false }); const st = __qa.st, S = __qa.sim; for (const id in st.cats) if (st.cats[id].st === 'hide') st.cats[id].st = 'later';
    const p = st.pads[1]; __qa.setPos(p.x + 0.3, p.z - 0.2); __qa.tick(5); for (const f of ['boxhouse', 'cushion', 'step']) { S.craft(st, 1, f); __qa.tick(20); } __qa.tick(60); __qa.quiet(); __qa.tick(2); });
  await shot('sheet');
  { const r = await page.evaluate(() => __qa.ui().sheetRect); await page.screenshot({ path: path.join(OUT, `${prefix}-cards.png`), clip: { x: 0, y: r.y, width: r.w, height: r.h } }); }
  // a cat moves in: the camera frames the pad, the "new friend" card sits above it
  await page.evaluate(() => { __qa.reset(5, null, { noTips: true, live: false }); __qa.give({ box: 2 }); const st = __qa.st, S = __qa.sim, p = st.pads[0]; __qa.setPos(p.x - 0.7, p.z - 0.4); __qa.tick(5); S.craft(st, 0, 'boxhouse'); __qa.tick(5);
    __qa.setPos(0, 4.5); for (let i = 0; i < 60 && !st.pads[0].cat; i++) __qa.tick(5); __qa.tick(30); });
  await shot('arrive');
  await page.evaluate(() => { __qa.reset(5, 'late', { noTips: true, live: false }); __qa.tick(60); });
  await shot('late');
  await page.evaluate(() => { __qa.reset(5, 'mid', { noTips: true, live: false }); __qa.setPos(0, 5.5); __qa.tick(60); });
  await shot('cats');
  await page.evaluate(() => { __qa.reset(5, null, { noTips: true, live: false }); __qa.setPos(0, -1.2); const ids = __qa.sim.CFG.catOrder.slice(0, 18).concat(['boss']); __qa.lineup(ids.slice(0, 6), 4.0); __qa.cam([0, 2.9, -0.4, 0, 0.45, 4.9]); __qa.tick(40); });
  await shot('lineup1');
  await page.evaluate(() => { const ids = __qa.sim.CFG.catOrder; __qa.reset(5, null, { noTips: true, live: false }); __qa.setPos(0, -1.2); __qa.lineup(ids.slice(6, 12), 4.0); __qa.cam([0, 2.9, -0.4, 0, 0.45, 4.9]); __qa.tick(40); });
  await shot('lineup2');
  await page.evaluate(() => { const ids = __qa.sim.CFG.catOrder; __qa.reset(5, null, { noTips: true, live: false }); __qa.setPos(0, -1.2); __qa.lineup(ids.slice(12, 17).concat(['boss']), 4.0); __qa.cam([0, 2.9, -0.4, 0, 0.45, 4.9]); __qa.tick(40); });
  await shot('lineup3');
  await page.evaluate(() => __qa.cam(null));
  if (errors.length) console.log('errors', errors);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
