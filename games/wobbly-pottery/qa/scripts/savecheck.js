// Corrupt / wrong-typed saves that reach WPSim.fromSave (fresh:false), and rope band visibility with a tower.
const path = require('path'); const H = require(path.resolve(__dirname, '../../src/test/harness.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { browser, page, errors } = await H.open();
  const cases = ['{"v":1,"fresh":false,"money":"abc","built":"x","upg":{"rack":99,"rope":-3},"stock":{"kiln":{"inQ":"zzz"}}}',
    '{"v":1,"fresh":false,"money":50,"built":[true,true],"stats":null,"stock":{"carry":["pot","nope","pot"],"pos":[0,0]}}',
    '{"v":1,"fresh":false,"money":1e309,"pads":[1e9],"upg":{"rack":"2"},"stats":{"sold":null}}',
    '{"v":1,"fresh":false,"money":10,"built":[true],"done":true,"free":false}'];
  for (const bad of cases) {
    const e0 = errors.length;
    await page.evaluate(b => { for (const ev of ['visibilitychange', 'pagehide', 'beforeunload']) window.addEventListener(ev, e => e.stopImmediatePropagation(), true); localStorage.setItem('wobbly-pottery.v1', b); }, bad);
    await page.reload(); await page.waitForFunction(() => window.__wpReady === true); await H.tap(page, 195, 500); await sleep(500);
    const q = await page.evaluate(() => { const s = __qa.state(); return { mode: s.mode, money: s.money, built: s.built.filter(Boolean).length, pads0: s.pads[0], upg: s.upg, stack: s.stack, pos: s.pos.map(v => +v.toFixed(2)), done: __qa.ui().done }; });
    console.log(bad.slice(0, 60).padEnd(62), JSON.stringify(q), 'errors', JSON.stringify(errors.slice(e0)));
  }
  await page.evaluate(() => { __qa.reset(1, 'bench'); __qa.live(true); __qa.setStack('pot', 5); __qa.setUpgrades({ rope: 0 }); }); await sleep(300);
  const r0 = (await page.evaluate(() => __qa.ui())).ropeBands; await page.evaluate(() => __qa.setUpgrades({ rope: 2 })); await sleep(300); const r2 = (await page.evaluate(() => __qa.ui())).ropeBands;
  console.log('rope bands with a 5-pot tower: rope0', r0, 'rope2', r2, '(with no tower they are hidden)');
  await browser.close();
})();
