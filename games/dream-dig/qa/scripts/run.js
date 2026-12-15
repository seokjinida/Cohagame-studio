// QA independent real-touch full run (390x844, CDP touch). Feel bursts at 1x, fast elsewhere.
process.env.LIBS = '/tmp/claude-0/s/179477471352/scratchpad/libs/node_modules';
const H = require('/home/user/game-studio/games/dream-dig/src/test/harness.js');
const fs = require('fs'); const OUT = '/tmp/claude-0/s/179477471352/scratchpad/qa/shots'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let { page, errors, requests, context, browser } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui());
  const shot = (n) => page.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 72 });
  const log = [];
  await H.tap(page, 195, 614); await sleep(400);
  // G2 burst 1: first touch at 1x
  await shot('a0-before'); await H.touch(page, 'touchStart', 200, 420);
  for (const t of [60, 160, 350, 700, 1500]) { await sleep(t - (t === 60 ? 0 : 0)); await shot('a1-hold-' + t); }
  // keep holding until first rip seen in feel log at 1x
  await page.evaluate(() => __qa.clearFeel()); let ripShot = 0;
  for (let i = 0; i < 80 && !ripShot; i++) { await sleep(50); if ((await page.evaluate(() => __qa.feel())).some(e => e.k === 'rip')) { await shot('a2-rip-0'); await sleep(120); await shot('a2-rip-120'); await sleep(250); await shot('a2-rip-370'); ripShot = 1; } }
  log.push('rip shot ' + ripShot);
  await H.touch(page, 'touchEnd');
  // full run with real touch: hold, release to buy gold cards
  let TS = 10; await page.evaluate(x => __qa.setTimeScale(x), TS);
  let holding = false, buys = 0, reloaded = false, lastLayer = 0, peelDone = {}, layerShot = {};
  const t0 = Date.now(); let preFinds = null;
  while (Date.now() - t0 < 600000) {
    const s = await st(); if (s.phase !== 'play') break;
    const toNext = (await page.evaluate(() => DDSim.starts[__qa.state().layer + 1] ?? 1e9)) - s.depth;
    const wantTS = toNext < s.speedActive * 1.2 && !peelDone[s.layer] ? 1 : 10;
    if (wantTS !== TS) { TS = wantTS; await page.evaluate(x => __qa.setTimeScale(x), TS); }
    if (TS === 1 && !peelDone[s.layer]) { // peel burst
      if (!holding) { await H.touch(page, 'touchStart', 200, 420); holding = true; }
      await page.evaluate(() => __qa.clearFeel()); let got = false;
      for (let i = 0; i < 80 && !got; i++) { await sleep(40); got = (await page.evaluate(() => __qa.feel())).some(e => e.k === 'peel'); }
      const L = s.layer; for (const ms of [0, 300, 650, 1000, 1450, 2200]) { await sleep(ms ? ms - [0, 0, 300, 650, 1000, 1450][[0, 300, 650, 1000, 1450, 2200].indexOf(ms)] : 0); await shot(`p${L}-peel-${ms}`); }
      peelDone[L] = 1; continue;
    }
    if (s.layer !== lastLayer) { lastLayer = s.layer; await page.evaluate(() => __qa.setTimeScale(1)); await sleep(1500); await shot(`l${s.layer}-dig`); await page.evaluate(x => __qa.setTimeScale(x), TS); }
    if (!reloaded && s.layer === 3) { // G1 save survives reload
      if (holding) { await H.touch(page, 'touchEnd'); holding = false; }
      await sleep(5200 / TS + 300); const b = await st(); await page.evaluate(() => __qa.save && __qa.save());
      await page.reload(); await page.waitForFunction(() => window.__ddReady === true); await H.tap(page, 195, 614); await sleep(400);
      const a = await st(); log.push(`reload: before L${b.layer} ${b.depth.toFixed(1)}m frags ${b.frags.toFixed(0)} t ${b.t.toFixed(0)} finds ${b.finds} ks ${b.keepsakes.length} lv ${JSON.stringify(b.lv)} | after L${a.layer} ${a.depth.toFixed(1)}m frags ${a.frags.toFixed(0)} t ${a.t.toFixed(0)} finds ${a.finds} ks ${a.keepsakes.length} lv ${JSON.stringify(a.lv)}`);
      reloaded = true; preFinds = b.finds; await page.evaluate(x => __qa.setTimeScale(x), TS); continue;
    }
    const u = await ui(); const c = u.cards.filter(c => c.can).sort((a, b) => a.cost - b.cost)[0];
    if (c) { if (holding) { await H.touch(page, 'touchEnd'); holding = false; } const lv0 = JSON.stringify(s.lv); await H.tap(page, c.cx, c.cy); await sleep(80); if (JSON.stringify((await st()).lv) !== lv0) buys++; if (buys === 3) await shot('b-3-upgrades'); continue; }
    if (!holding) { await H.touch(page, 'touchStart', 160 + Math.random() * 80, 300 + Math.random() * 250); holding = true; }
    await sleep(100);
  }
  if (holding) await H.touch(page, 'touchEnd');
  await page.evaluate(() => __qa.setTimeScale(1)); await sleep(1500); await shot('w-wake'); await sleep(3000); await shot('e-endcard');
  const e = await st(); log.push(`end: phase ${e.phase} t ${e.t.toFixed(1)}s endT ${e.endT.toFixed(1)} ks ${e.keepsakes.length} finds ${e.finds} cons ${e.cons} total ${e.total.toFixed(0)} buys ${buys}`);
  // reload on end card
  await page.reload(); await page.waitForFunction(() => window.__ddReady === true); await sleep(500); await shot('e2-after-reload'); await H.tap(page, 195, 614); await sleep(800); await shot('e3-after-reload-tap');
  const r = await st(); log.push(`reload at end: phase ${r.phase} endT ${r.endT} t ${r.t.toFixed(1)} complete ${r.complete} depth ${r.depth.toFixed(1)}`);
  log.push('errors ' + errors.length + ' ' + errors.join('|')); log.push('external ' + requests.filter(u => !u.startsWith(H.ORIGIN)).length + ' total ' + requests.length);
  console.log(log.join('\n')); fs.writeFileSync(OUT + '/../run.log', log.join('\n')); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
