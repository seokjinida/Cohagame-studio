// QA criterion 11 (L4, L10): integer-pixel 3-star drags found by QA search, replayed with real touch from the map.
const { open, drag, tap } = require('./h.js');
const SEQ = { 4: [[101, 57, 'wood'], [-69, 68, 'wood'], [-7, 67, 'wood']], 10: [[-32, 67, 'steel']] };
(async () => {
  const { browser, page, errors } = await open(); page.setDefaultTimeout(0);
  await page.evaluate(() => { __tt.save.seenTutorial = true; __tt.unlockAll(); });
  for (const L of [4, 10]) {
    await page.evaluate(() => __tt.map()); await page.waitForTimeout(200);
    const node = (await page.$$('#mapPath .node'))[L - 1]; await node.scrollIntoViewIfNeeded(); const bb = await node.boundingBox();
    await tap(page, bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 15000 });
    for (const [dx, dy, type] of SEQ[L]) {
      if ((await page.evaluate(() => __tt.state().sel)) !== type) { const b = await page.$('#tray .ammo[data-t="' + type + '"]'); const bx = await b.boundingBox(); await tap(page, bx.x + bx.width / 2, bx.y + bx.height / 2); await page.waitForTimeout(100); }
      await drag(page, 195, 470, 195 + dx, 470 + dy, 10, 60);
      const t0 = await page.evaluate(() => __tt.state().t);
      await page.waitForFunction((t0) => { const s = __tt.state(); return s.won || s.phase === 'lost' || (s.t - t0 > 7); }, t0, { timeout: 120000, polling: 100 });
      if ((await page.evaluate(() => __tt.state())).won) break;
    }
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 30000 }).catch(() => {});
    const st = await page.evaluate(() => __tt.state());
    console.log(JSON.stringify({ L, won: st.won, shots: st.shots, stars: st.stars[L - 1] }));
  }
  console.log('errors', errors.length); await browser.close();
})();
