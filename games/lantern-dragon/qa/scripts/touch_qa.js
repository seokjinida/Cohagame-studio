const H = require('/home/user/game-studio/games/lantern-dragon/src/test/harness.js');
const { chromium } = require(require.resolve('playwright', { paths: [H.LIBS] }));
const OUT = '/home/user/game-studio/games/lantern-dragon/qa/screens/';
const wait = ms => new Promise(r => setTimeout(r, ms));
const R = {};
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const { context, page, errors } = await H.open({ browser, dpr: 2 });
  const ui = () => page.evaluate(() => __qa.ui());
  const head = () => page.evaluate(() => { const s = __qa.state(); return s.head ? [s.head.x, s.head.y, s.head.ang] : null; });
  R.stateKeys = await page.evaluate(() => Object.keys(__qa.state()).join(','));
  await page.screenshot({ path: OUT + '01_title.png' });
  await H.tapEl(page, '#goBtn'); await wait(2000);
  R.afterGo = (await ui()).mode;
  // touch drag: start lower-left, move up-right, hold
  const h0 = await head();
  await H.touch(page, 'touchStart', 120, 650); await wait(50);
  await H.touch(page, 'touchMove', 170, 600); await wait(600);
  const u1 = await ui(); const h1 = await head();
  R.joystick = u1.joy; R.headMoved = h0 && h1 ? Math.hypot(h1[0] - h0[0], h1[1] - h0[1]) : null; R.headDir = h0 && h1 ? [Math.sign(h1[0]-h0[0]), Math.sign(h1[1]-h0[1])] : null;
  await page.screenshot({ path: OUT + '02_touch_steer.png' });
  // keep steering in a wide loop until the first real level-up
  const pts = [[230, 600], [230, 700], [120, 700], [120, 600]]; let k = 0, t0 = Date.now();
  while ((await ui()).mode !== 'cards' && Date.now() - t0 < 40000) { const p = pts[k++ % 4]; await H.touch(page, 'touchMove', p[0], p[1]); await wait(700); }
  await H.touch(page, 'touchEnd'); R.firstLevelUpRealSec = Math.round((Date.now() - t0) / 100) / 10;
  R.firstCards = await page.$$eval('.lcard', els => els.map(e => e.innerText.replace(/\s+/g, ' ').slice(0, 40)));
  await page.screenshot({ path: OUT + '03_levelup_cards.png' });
  await H.tapEl(page, '.lcard[data-i="0"]'); await wait(200);
  R.afterCardTap = (await ui()).cardUI;
  R.slotLabels = await page.$$eval('.rslot', els => els.map(e => e.innerText.replace(/\s+/g, '') + '|' + e.style.background));
  await page.screenshot({ path: OUT + '04_slot_choice.png' });
  const goldSlot = await page.$$eval('.rslot', els => { const i = els.findIndex(e => e.style.background); return i >= 0 ? els[i].dataset.slot : els[els.length - 1].dataset.slot; });
  await H.tapEl(page, `.rslot[data-slot="${goldSlot}"]`); await wait(300);
  const s1 = await page.evaluate(() => __qa.state());
  R.afterSlot = { mode: (await ui()).mode, synergies: s1.synergies };
  // ⚑ marker: present a firecracker add (rear bonus) via forced card, chosen by touch
  await page.evaluate(() => { __qa.setBuild([{ type: 'spear' }, { type: 'drum' }, { type: 'archer' }]); __qa.forceCards([{ kind: 'add', hero: 'fire' }, { kind: 'add', hero: 'spear' }, { kind: 'food' }]); });
  await wait(200); await H.tapEl(page, '.lcard[data-i="0"]'); await wait(200);
  R.flagSlots = await page.$$eval('.rslot', els => els.map(e => e.dataset.slot + ':' + e.innerText.replace(/\s+/g, '') + (e.style.background ? '(gold)' : '')));
  R.rowLabel = await page.$eval('#rowLabel', e => e.textContent);
  await page.screenshot({ path: OUT + '05_slot_flag_marker.png' });
  const fl = await page.$$eval('.rslot', els => { const e = els.find(x => x.innerText.includes('⚑')); return e ? e.dataset.slot : null; });
  if (fl) await H.tapEl(page, `.rslot[data-slot="${fl}"]`); await wait(300);
  // play some seconds with beams, by touch
  await H.touch(page, 'touchStart', 200, 650); await H.touch(page, 'touchMove', 260, 640); await wait(1500);
  R.beamState = await page.evaluate(() => { const s = __qa.state(); return { syn: s.synergies, segs: (s.segs || []).map(x => x.type + (x.links ? '*' + x.links : '')) }; });
  await page.screenshot({ path: OUT + '06_play_beams_halo_flag.png' });
  await H.touch(page, 'touchEnd');
  // stage end -> result -> shop -> buy -> next stage, all by touch
  await page.evaluate(() => __qa.endStage(true)); await wait(400);
  await page.screenshot({ path: OUT + '07_result.png' });
  await H.tapEl(page, '#toShop'); await wait(300);
  await page.evaluate(() => __qa.setCoins(500)); await wait(100);
  await page.evaluate(() => { const b = document.querySelector('.scard'); }); 
  const before = (await ui()).coins;
  await H.tapEl(page, '.scard[data-id="hp"]'); await wait(150);
  const u2 = await ui(); R.shopBuy = { before, after: u2.coins, upg: u2.upg, toast: u2.toast };
  await page.screenshot({ path: OUT + '08_shop.png' });
  await H.tapEl(page, '#shopGo'); await wait(2200);
  const h2 = await head();
  await H.touch(page, 'touchStart', 300, 500); await H.touch(page, 'touchMove', 250, 450); await wait(700);
  const h3 = await head(); const u3 = await ui();
  R.backToPlay = { mode: u3.mode, joy: u3.joy, moved: h2 && h3 ? Math.round(Math.hypot(h3[0]-h2[0], h3[1]-h2[1])) : null, chips: u3.chips, stage: (await page.evaluate(() => __qa.state().stage)) };
  await page.screenshot({ path: OUT + '09_stage2_play.png' });
  await H.touch(page, 'touchEnd');
  // save across reload
  const saveBefore = (await ui()).save;
  await page.reload(); await page.waitForFunction(() => window.__ldReady === true);
  const saveAfter = (await ui()).save;
  R.saveReload = { same: JSON.stringify(saveBefore) === JSON.stringify(saveAfter), coins: saveAfter.coins, upg: saveAfter.upg, stage: saveAfter.stage };
  R.consoleErrors = errors;
  console.log(JSON.stringify(R, null, 1));
  await browser.close();
})().catch(e => { console.error('ERR', e); console.log(JSON.stringify(R, null, 1)); process.exit(1); });
