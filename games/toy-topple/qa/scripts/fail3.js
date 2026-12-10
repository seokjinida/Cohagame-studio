// QA rework check helper (227ec69). Usage: LIBS=... node fail3.js
const { open } = require('./h.js');
const D = '/tmp/claude-0/s/179477471352/scratchpad/qa3/vis';
(async () => { const { browser, page } = await open();
  await page.evaluate(() => { __tt.unlockAll(); __tt.save.seenTutorial = true; __tt.load(6); __tt.hold(true); for (let i = 0; i < 3; i++) { __tt.fire(0, 0.4, 'wood'); __tt.simulate(i < 2 ? 3 : 0.5); } __tt.hold(false); });
  await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 20000 });
  await page.waitForTimeout(200); await page.screenshot({ path: D + '/L6-fail.png' });
  await page.evaluate(() => { document.getElementById('result').style.display = 'none'; });
  await page.waitForTimeout(100); await page.screenshot({ path: D + '/L6-fail-nopanel.png' });
  await browser.close(); })();
