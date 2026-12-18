// Art shots for games/alley-cats-2/art/shots/ (390x844):
//  - before/after: the same moment (preset + player spot) in alley-cats (before) and alley-cats-2 (after), plus a side-by-side compare-*.png
//  - after-only: title, cat lineup with idle poses, quality tiers high/low, new-friend card, play mini-game
// Usage: LIBS=/path/to/node_modules node test/art-shots.js [outDir]
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || path.join(__dirname, '..', '..', 'art', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GAMES = path.join(__dirname, '..', '..', '..');
const SCENES = [   // name, preset, player x, z
  ['start', null, null, null],
  ['mid', 'mid', 0, 14],
  ['late', 'late', 0, 27],
];
async function scene(H, preset, x, z) {
  const { browser, page } = await H.open();
  await page.evaluate(([p, x, z]) => { __qa.reset(5, p, { noTips: true }); __qa.quiet(); if (x != null) __qa.setPos(x, z); }, [preset, x, z]);
  await sleep(2500); await page.evaluate(() => __qa.quiet()); await sleep(200);
  return { browser, page };
}
async function sideBySide(page, a, b, out) {
  const u = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  await page.setViewportSize({ width: 780, height: 870 });
  await page.setContent(`<body style="margin:0;background:#222;font:bold 16px sans-serif;color:#fff;display:flex">
    <div><div style="height:26px;padding:3px 8px">before · alley-cats</div><img src="${u(a)}" width="390"></div>
    <div><div style="height:26px;padding:3px 8px">after · alley-cats-2</div><img src="${u(b)}" width="390"></div></body>`);
  await sleep(300); await page.screenshot({ path: out });
}
(async () => {
  const before = require(path.join(GAMES, 'alley-cats', 'src', 'test', 'harness.js'));
  const after = require('./harness');
  for (const [name, preset, x, z] of SCENES) {
    const fb = path.join(OUT, `before-${name}.png`), fa = path.join(OUT, `after-${name}.png`);
    let r = await scene(before, preset, x, z); await r.page.screenshot({ path: fb }); await r.browser.close();
    r = await scene(after, preset, x, z); await r.page.screenshot({ path: fa });
    await sideBySide(r.page, fb, fa, path.join(OUT, `compare-${name}.png`)); await r.browser.close();
    console.log('shot', name);
  }
  // after-only shots
  const { browser, page } = await after.open();
  await page.screenshot({ path: path.join(OUT, 'after-title.png') });
  await page.evaluate(() => { __qa.reset(5, 'late', { noTips: true }); __qa.quiet(); __qa.lineup(Object.keys(__qa.st.cats), 3); __qa.setPos(-3.3, 8.5); __qa.cam([0, 7.6, -3.6, 0, 0, 6.4]); });
  await sleep(2500); await page.screenshot({ path: path.join(OUT, 'after-cats.png') });
  await page.evaluate(() => __qa.cam(null));
  for (const q of ['high', 'low']) {
    await page.evaluate(q => { __qa.quality(q); __qa.reset(5, 'mid', { noTips: true }); __qa.quiet(); __qa.setPos(0, 14); }, q);
    await sleep(2200); await page.evaluate(() => __qa.quiet()); await page.screenshot({ path: path.join(OUT, `after-quality-${q}.png`) });
  }
  await page.evaluate(() => __qa.quality('auto'));
  // new friend card: the opening with the smart bot until the first cat moves in
  await page.evaluate(() => { __qa.reset(11, null, { noTips: true }); __qa.runBot('smart', 120, 11); });
  for (let i = 0; i < 300 && !(await page.evaluate(() => __qa.ui().card)); i++) await sleep(100);
  await page.evaluate(() => __qa.stopBot()); await sleep(600); await page.screenshot({ path: path.join(OUT, 'after-newfriend.png') });
  // play mini-game
  await page.evaluate(() => { __qa.reset(5, 'mid', { noTips: true }); __qa.quiet(); const s = __qa.st; for (const id in s.cats) if (s.cats[id].st === 'hide' && id !== 'bangul') s.cats[id].st = 'later'; __qa.give({ bell: 1 }); const c = s.cats.bangul; __qa.setPos(c.x - 1.1, c.z); });
  await sleep(1200);
  const c = (await page.evaluate(() => __qa.ui())).cards.find(c => c.id === 'play');
  if (c) { await page.mouse.click(c.cx, c.cy); await sleep(500); await page.evaluate(() => { __qa.st.play && (__qa.st.play.prog = 0.45); }); await sleep(400); await page.screenshot({ path: path.join(OUT, 'after-play.png') }); }
  await browser.close();
  console.log('shots in', OUT);
})().catch(e => { console.error(e); process.exit(1); });
