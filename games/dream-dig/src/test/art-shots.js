// Screenshots of every dream at deviceScaleFactor 2 (real touch hold while shooting) → games/dream-dig/art/shots/
// Upgrade levels and fragments for each dream come from a novice bot run (seed 1) at the middle of that dream.
// Usage: node test/art-shots.js [outDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.resolve(__dirname, '..', '..', 'art', 'shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAMES = ['1-cloud', '2-sea', '3-village', '4-forest', '5-stars', '6-heart'];
(async () => {
  const { page, errors, browser } = await H.open({ dpr: 2 });
  const jpg = n => page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 88 });
  await sleep(300); await jpg('0-title');
  await H.tap(page, 195, 614); await sleep(200);
  const prof = await page.evaluate(() => { const S = DDSim, st = S.create(1), bot = S.makeBot('novice-active', 1), out = []; for (let L = 0; L < 6; L++) { while (!(st.layer === L && st.depth >= S.starts[L] + S.CFG.layers[L].len * .45)) { S.step(st, S.botInput(st, bot), S.CFG.dt); st.events.length = 0; } out.push({ lv: Object.assign({}, st.lv), frags: st.frags, stars: st.stars }); } return out; });
  for (let L = 0; L < 6; L++) {
    await page.evaluate(([L, p]) => { __qa.reset(1); __qa.setLevels(p.lv); __qa.setFrags(p.frags); __qa.jump(L, .45); __qa.clearFx(); }, [L, prof[L]]);
    await sleep(500); await H.touch(page, 'touchStart', 195, 420); await sleep(1100); await jpg(NAMES[L]); await H.touch(page, 'touchEnd'); await sleep(100);
  }
  // the layer break (paper peel) and the ending
  await page.evaluate(() => { __qa.reset(2); __qa.setLevels({ power: 2, width: 1, auto: 1, magnet: 1, value: 1 }); __qa.jump(2, .997); __qa.clearFx(); });
  await sleep(400); await H.touch(page, 'touchStart', 195, 420);
  for (let i = 0; i < 100; i++) { if ((await page.evaluate(() => __qa.ui().peel)) >= 0) break; await sleep(20); }
  await sleep(560); await jpg('7-peel'); await H.touch(page, 'touchEnd'); await sleep(1200); await jpg('8-ribbon');
  await page.evaluate(() => { __qa.reset(3); __qa.setLevels({ power: 5, width: 2, auto: 3, magnet: 2, value: 3 }); __qa.jump(5, .999); });
  await H.touch(page, 'touchStart', 195, 420); await sleep(500); await H.touch(page, 'touchEnd'); await sleep(2400); await jpg('9-wake'); await sleep(2200); await jpg('10-end');
  console.log('errors:', errors.length, '→', OUT); await browser.close();
})().catch(e => { console.error(e); process.exit(2); });
