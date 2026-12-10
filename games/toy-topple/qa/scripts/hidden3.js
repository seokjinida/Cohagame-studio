// QA rework check helper (227ec69). Usage: LIBS=... node hidden3.js
const { open } = require('./h.js');
const D = '/tmp/claude-0/s/179477471352/scratchpad/qa3/vis';
(async () => { const { browser, page } = await open();
  await page.evaluate(() => { __tt.unlockAll(); __tt.save.seenTutorial = true; });
  // L6 solution shot 1 (left tower alarm) → robot walks right and stops: screenshot at stop
  await page.evaluate(() => { __tt.load(6); __tt.hold(false); __tt.fire(-20, 0.5, 'wood'); });
  await page.waitForTimeout(5500); await page.screenshot({ path: D + '/L6-after-first-wake.png' });
  console.log('L6 robot', JSON.stringify(await page.evaluate(() => __tt.state().robots)));
  await page.evaluate(() => { __tt.load(4); __tt.hold(false); });
  await page.waitForTimeout(600); await page.screenshot({ path: D + '/L4-start.png' });
  await browser.close(); })();
