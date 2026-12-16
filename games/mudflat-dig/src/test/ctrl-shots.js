// Controls before/after shots on a 390x844 phone at deviceScaleFactor 2 with real CDP touch.
//   LIBS=... MD_SRC=old.html node test/ctrl-shots.js outDir before   (tap-to-walk build: tap ring + walk marker, "잡아!" ring)
//   LIBS=... node test/ctrl-shots.js outDir after                    (joystick, gold target ring, flick arrow)
const path = require('path'), fs = require('fs');
const H = require('./harness');
const OUT = process.argv[2] || path.join(__dirname, '..', '..', 'art', 'shots'), TAG = process.argv[3] || 'after';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, n) => page.screenshot({ path: path.join(OUT, `ctrl-${TAG}-${n}.png`) });
async function until(page, fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await sleep(40); } return false; }
const near = async (page, kinds, dz) => {   // stand dz m shore-side of the nearest sign of these kinds, let the camera settle
  const s = (await page.evaluate(k => __qa.spots().filter(s => k.includes(s.kind) && s.st === 'sign' && s.z > 2 && Math.abs(s.x) < 4), kinds)).sort((a, b) => a.z - b.z)[0];
  await page.evaluate(([x, z]) => __qa.setPos(x, z), [s.x, s.z - dz]); await sleep(1500);
  return (await page.evaluate(() => __qa.spots())).find(q => q.id === s.id);
};
(async () => {
  const { browser, page, errors } = await H.open({ dpr: 2 });
  await H.tap(page, 195, 560); await sleep(300);
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.setTimeScale(0.35); }); await sleep(800);
  let sp = await near(page, ['bajirak'], 3.2);
  if (TAG === 'before') {
    await H.tap(page, sp.sx, sp.sy); await sleep(120); await shot(page, '1-walk');   // tap the sign: ripple + marker, walks there
    await until(page, () => __qa.state().act && __qa.state().act.type === 'dig', 8000); await sleep(200); await shot(page, '2-dig');
  } else {
    // thumb down low on the screen and pushed toward the clam: base + knob, the sign in reach gets the gold ring and chevron
    await H.touch(page, 'touchStart', 300, 715); let shotDone = false;
    for (let i = 0; i < 400; i++) {
      const r = await page.evaluate(id => { const s = __qa.state(), q = __qa.spots().find(q => q.id === id), ps = __qa.screenOf(s.p.x, s.p.z); return { d: Math.hypot(q.x - s.p.x, q.z - s.p.z), dx: q.sx - ps.x, dy: q.sy - ps.y, tg: s.target }; }, sp.id);
      if (!shotDone && r.tg === sp.id) { shotDone = true; await shot(page, '1-walk'); }
      if (r.d < 0.62) break;
      const L = Math.hypot(r.dx, r.dy) || 1; await H.touch(page, 'touchMove', 300 + r.dx / L * 40, 715 + r.dy / L * 40); await sleep(40);
    }
    await H.touch(page, 'touchEnd');   // let go: the marked sign is dug
    await until(page, () => __qa.state().act && __qa.state().act.type === 'dig', 3000); await sleep(250); await shot(page, '2-dig');
  }
  // razor clam pops
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} __qa.reset(3, 'mid', { live: true, skipEbb: true }); __qa.setSalt(4); __qa.setTimeScale(1); }); await sleep(600);
  sp = await near(page, ['mat'], TAG === 'before' ? 2 : 0.6);
  if (TAG === 'before') await H.tap(page, sp.sx, sp.sy);
  await until(page, () => !!__qa.state().pop, 8000); await page.evaluate(() => { __qa.setTimeScale(0.15); document.getElementById('banner').classList.add('hidden'); }); await sleep(450); await shot(page, '3-grab');   // SwiftShader frames are slow: hide the tide banner instead of waiting it out
  console.log(JSON.stringify({ tag: TAG, errors }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
