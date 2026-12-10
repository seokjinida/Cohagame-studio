const H = require('/home/user/game-studio/games/lantern-dragon/src/test/harness.js');
const { chromium } = require(require.resolve('playwright', { paths: [H.LIBS] }));
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const { page, errors } = await H.open({ browser, dpr: 2 });
  await H.tapEl(page, '#goBtn'); await wait(1800);
  await page.evaluate(() => __qa.setBuild([{ type: 'spear', lv: 2 }, { type: 'spear', lv: 2 }, { type: 'drum', lv: 2 }, { type: 'frost', lv: 2 }, { type: 'archer', lv: 2 }, { type: 'fire', lv: 2 }]));
  await H.touch(page, 'touchStart', 195, 600);
  for (const p of [[195, 540], [150, 560], [195, 540], [240, 560]]) { await H.touch(page, 'touchMove', p[0], p[1]); await wait(900); }
  const s = await page.evaluate(() => ({ syn: __qa.state().synergies.map(x => x.name), mode: __qa.ui().mode }));
  await page.screenshot({ path: '/home/user/game-studio/games/lantern-dragon/qa/screens/10_play_6seg_beams.png' });
  await H.touch(page, 'touchEnd');
  console.log(JSON.stringify({ s, errors }));
  await browser.close();
})();
