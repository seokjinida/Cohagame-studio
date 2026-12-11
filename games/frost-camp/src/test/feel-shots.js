// Chop / pickup feel strip: the same scripted moment (player just north of a tree, so the tree is between
// player and camera) shot at fixed times after the first axe hit. Run once per build to compare:
//   LIBS=... FC_SRC=old.html node test/feel-shots.js outDir before
//   LIBS=... node test/feel-shots.js outDir after
const path = require('path'), fs = require('fs');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'frost-camp-feel'), TAG = process.argv[3] || 'after';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { browser, page } = await H.open();
  await H.tap(page, 195, 500); await sleep(300);
  const tr = await page.evaluate(() => { __qa.reset(1, 'new', { live: true }); const s = __qa.state(); const t = s.trees.filter(t => t.thawed && t.z > 0.5).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]; __qa.setPos(t.x, t.z - 2.2); return t; });
  await sleep(900);   // let the camera settle, then step into reach
  await page.evaluate(t => { __qa.setPos(t.x, t.z - 1.05); __qa.clearFeel(); }, tr);
  const t0 = Date.now(); let hitAt = 0;
  while (Date.now() - t0 < 4000) { const f = await page.evaluate(() => __qa.feel().find(e => e.type === 'hit')); if (f) { hitAt = Date.now(); break; } await sleep(5); }
  const names = [];
  for (const ms of [30, 110, 200]) { await sleep(Math.max(0, hitAt + ms - Date.now())); const n = `${TAG}-hit+${ms}ms.png`; await page.screenshot({ path: path.join(OUT, n), clip: { x: 0, y: 200, width: 390, height: 460 } }); names.push(n); }
  const t1 = Date.now(); while (Date.now() - t1 < 4000) { if (await page.evaluate(() => __qa.feel().some(e => e.type === 'gain'))) break; await sleep(5); }
  await sleep(150); const n = `${TAG}-gain+150ms.png`; await page.screenshot({ path: path.join(OUT, n), clip: { x: 0, y: 200, width: 390, height: 460 } }); names.push(n);
  const ui = await page.evaluate(() => __qa.ui ? __qa.ui() : {});
  console.log(JSON.stringify({ tag: TAG, tree: tr, faded: ui.faded, shots: names }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
