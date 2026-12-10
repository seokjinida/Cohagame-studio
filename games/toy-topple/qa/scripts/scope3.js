// QA rework check helper (227ec69). Usage: LIBS=... node scope3.js
const { open } = require('./h.js');
const SOL = require('../../src/test/solutions.json');
(async () => { const { browser, page } = await open();
  const r = await page.evaluate((SOL) => { const T = __tt, o = {};
    for (let L = 1; L <= 13; L++) { T.load(L); const row = [];
      for (const s of SOL[L]) { const n = []; for (const sc of [0, 1, 2]) { T.save.upgrades.scope = sc; const p = T.preview(s[0], s[1]); n.push((p.pts || p.points || []).length + (p.hit ? 'h' : '')); } row.push(n.join('/')); }
      // fraction of the power range (yaw 0 and solution yaw) where scope2 adds dots before the hit
      let more = 0, tot = 0; for (const y of [0, SOL[L][0][0]]) for (let pw = 0; pw <= 1.0001; pw += 0.05) { T.save.upgrades.scope = 0; const a = T.preview(y, pw); T.save.upgrades.scope = 2; const b = T.preview(y, pw); tot++; if ((b.pts || b.points || []).length > (a.pts || a.points || []).length) more++; }
      T.save.upgrades.scope = 0; o[L] = { sol: row, powerRangeLonger: more + '/' + tot }; }
    o.keys = Object.keys(T.preview(0, 0.5)); return o; }, SOL);
  console.log(JSON.stringify(r)); await browser.close(); })();
