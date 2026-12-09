// QA criterion 11: replay each level's recorded 3-star solution with REAL touch drags (CDP), real-time loop, no upgrades.
// drag: dx = -yaw/0.25 px, dy = 15 + power*150 px. Ammo type picked by tapping the tray icon. Level started by tapping its map node.
const { open, drag, tap } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
(async () => {
  const { browser, page, errors } = await open(); page.setDefaultTimeout(0);
  await page.evaluate(() => { __tt.save.seenTutorial = true; __tt.unlockAll(); const u = __tt.save.upgrades; u.scope = 0; u.powder = 0; u.spare = 0; });
  const res = [];
  for (let L = 1; L <= 15; L++) {
    await page.evaluate(() => { __tt.map(); });
    await page.waitForTimeout(200);
    const node = (await page.$$('#mapPath .node'))[L - 1]; await node.scrollIntoViewIfNeeded(); const bb = await node.boundingBox();
    await tap(page, bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 15000 });
    let st;
    for (const [yaw, p, type] of SOL[L]) {
      const sel = await page.evaluate(() => __tt.state().sel);
      if (sel !== type) { const b = await page.$(`#tray .ammo[data-t="${type}"]`); const bx = await b.boundingBox(); await tap(page, bx.x + bx.width / 2, bx.y + bx.height / 2); await page.waitForTimeout(100); }
      const dx = Math.round(-yaw / 0.25), dy = Math.round(15 + p * 150);
      await drag(page, 195, 470, 195 + dx, 470 + dy, 10, 60);
      const t0 = await page.evaluate(() => __tt.state().t);
      await page.waitForFunction((t0) => { const s = __tt.state(); return s.won || s.phase === 'lost' || (s.t - t0 > 7) || (s.t - t0 > 1.5 && s.sleeping >= s.dyn); }, t0, { timeout: 120000, polling: 100 });
      st = await page.evaluate(() => __tt.state()); if (st.won || st.phase === 'lost') break;
    }
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 120000, polling: 200 }).catch(() => {});
    st = await page.evaluate(() => __tt.state());
    const panel = (await page.textContent('#resultPanel')).replace(/\s+/g, ' ').slice(0, 40);
    res.push({ L, won: st.won, shots: st.shots, starsSaved: st.stars[L - 1], panel });
    console.log(JSON.stringify(res[res.length - 1]));
  }
  console.log('errors', errors.length);
  await browser.close();
})();
