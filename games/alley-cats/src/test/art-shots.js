// Fixed-view screenshots for the art pass. Usage: node test/art-shots.js <prefix>   (AC_SRC=<other build> for a before shot)
// Writes art/shots/<prefix>-{title,start,alley,stack,late,cats}.png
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
