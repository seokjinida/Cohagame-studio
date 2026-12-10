// End-to-end checks in a phone-emulated Chromium (390x844, touch, SwiftShader WebGL).
// Usage: LIBS=/path/to/node_modules node test/e2e.js [screenshotDir]
const fs = require('fs');
const { open, touch, tap } = require('./harness');
const SHOTS = process.argv[2] || null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let failures = 0;
function check(id, name, cond, info) { console.log((cond ? 'PASS ' : 'FAIL ') + id.padEnd(4) + name + (info != null ? '  ' + JSON.stringify(info) : '')); if (!cond) failures++; }
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const ui = page => page.evaluate(() => __qa.ui());
const qs = page => page.evaluate(() => __qa.state());

(async () => {
  // ---------- 18. load, artifact rules ----------
  let { browser, page, errors, requests } = await open();
  const head = await page.evaluate(() => ({ doctype: !!document.doctype, title: document.title, search: (document.querySelector('meta[name="claude:search"]') || {}).content || '', vp: document.querySelector('meta[name=viewport]').content }));
  check('18a', 'doctype, title, claude:search (2-3 sentences), viewport-fit=cover', head.doctype && head.title && head.search.split(/다\.|\. /).length >= 3 && head.vp.includes('viewport-fit=cover'), head.title);
  check('18b', 'no network request except the page origin and cdn.jsdelivr.net', requests.every(u => u.startsWith('http://wobbly-pottery.test/') || u.startsWith('https://cdn.jsdelivr.net/')), requests.length);
  const src = fs.readFileSync(require('path').resolve(__dirname, '..', 'index.html'), 'utf8');
  check('18c', 'no alert/confirm/prompt in source', !/\b(alert|confirm|prompt)\s*\(/.test(src));
  let u = await ui(page);
  check('21a', 'title screen; no audio before the first tap', u.mode === 'title' && u.audio === 'none', u.audio);
  await shot(page, '01-title');

  // ---------- 1, 2. start, joystick, walking ----------
  await tap(page, 195, 500); await page.waitForTimeout(300);
  u = await ui(page);
  check('21b', 'first tap starts play and audio', u.mode === 'play' && u.audio === 'running', u.audio);
  check('1a', 'finger hint shown on first play, guide points at the pot wheel', u.hint && JSON.stringify((await page.evaluate(() => __qa.guide())).pos) === JSON.stringify([-3.3, 0]));
  await page.evaluate(() => { window.__lat = {}; document.getElementById('frame').addEventListener('pointerdown', () => { window.__lat.t0 = performance.now(); }, { capture: true, once: true });
    new MutationObserver((m, o) => { if (document.getElementById('joy').classList.contains('on')) { window.__lat.t1 = performance.now(); requestAnimationFrame(() => { window.__lat.t2 = performance.now(); }); o.disconnect(); } }).observe(document.getElementById('joy'), { attributes: true }); });
  await touch(page, 'touchStart', 200, 640); await page.waitForTimeout(120);
  const lat = await page.evaluate(() => window.__lat), dtJoy = lat.t2 - lat.t0;
  check('2a', 'touch shows the joystick within 100 ms (pointerdown -> next frame)', lat.t1 != null && dtJoy < 100, Math.round(dtJoy) + ' ms');
  const p0 = (await qs(page)).pos;
  // drag toward the pot wheel (left, slightly up)
  for (let i = 1; i <= 8; i++) { await touch(page, 'touchMove', 200 - i * 7, 640 - i * 2); await page.waitForTimeout(16); }
  await page.waitForTimeout(150); const p1 = (await qs(page)).pos;
  check('2b', 'dragging moves the character within ~100 ms', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.05, { p0, p1 });
  // walk until reaching the wheel zone or 10 s
  let reached = false, tStart = Date.now();
  while (Date.now() - tStart < 10000) { const s = await qs(page); const d = Math.hypot(s.pos[0] + 3.3, s.pos[1]); if (d < 1.0) { reached = true; break; }
    const ang = Math.atan2(0 - s.pos[1], -3.3 - s.pos[0]); await touch(page, 'touchMove', 200 + Math.cos(ang) * 60, 640 + Math.sin(ang) * 60); await page.waitForTimeout(100); }
  await page.waitForTimeout(800);
  const sw = await qs(page);
  u = await ui(page);
  check('1b', 'walk to the pot wheel within 10 s and pick up pots; hint gone', reached && sw.stack.length > 0 && !u.hint, { reached, stack: sw.stack.length, sec: (Date.now() - tStart) / 1000 });
  check('6a', 'tower and floor gauge visible while carrying', u.towerVisible === sw.stack.length && u.gaugeVisible, u);
  await shot(page, '02-pickup');
  await touch(page, 'touchEnd'); await page.waitForTimeout(200);
  check('2c', 'release hides the joystick', !(await ui(page)).joy);

  // ---------- 6. gauge colours ----------
  await page.evaluate(() => { __qa.reset(1, 'bench'); __qa.setStack('pot', 6); __qa.setPos(0, -1); });
  const col = [];
  for (const r of [0.4, 0.7, 0.9]) { await page.evaluate(r => __qa.setTheta(r * 24, 0), r); await page.waitForTimeout(120); col.push((await ui(page)).gaugeColor); }
  check('6b', 'gauge colour green < 0.6 <= yellow < 0.85 <= red(flashing)', col[0] === '#6cc070' && col[1] === '#f5c03a' && ['#e2483d', '#ff9d94'].includes(col[2]), col);
  await shot(page, '03-red-gauge');

  // ---------- 4, 7. spill feedback ----------
  await page.evaluate(() => { __qa.reset(2, 'bowlLine'); __qa.setStack('bowl', 10); __qa.setUpgrades({ rack: 3 }); __qa.setPos(0, 6.5); __qa.setInput(-1, 0); __qa.tick(110); __qa.setInput(1, 0); });
  let sp = null; for (let i = 0; i < 60 && !sp; i++) { const s = await page.evaluate(() => __qa.tick(1)); if (s.stats.spills > 0) sp = s; }
  await page.waitForTimeout(250);
  u = await ui(page);
  check('4a', 'U-turn with a full tower spills: label "급회전!/급정지!" with "−1개" (grace)', sp && u.reasons.length === 1 && /^(급회전!|급정지!)−1개$/.test(u.reasons[0]), u.reasons);
  check('4b', 'first-spill tip shown once', u.tip === '꺾기 전에 엄지를 늦추면 덜 흔들려요', u.tip);
  await page.evaluate(() => __qa.setInput(0, 0));
  await page.waitForTimeout(900); u = await ui(page);
  check('4c', 'falling items shatter into shards', u.shards > 0, u.shards);
  await shot(page, '04-spill');

  // ---------- 10-14. upgrade sheet, toast, chips, visible parts ----------
  await page.evaluate(() => { __qa.reset(3, 'bench'); __qa.setMoney(1000); __qa.setPos(3.6, 0); __qa.setStack('pot', 4); __qa.tick(2); });
  await page.waitForTimeout(400); u = await ui(page);
  check('14a', 'standing on the workbench opens the upgrade sheet', u.sheetOpen);
  await shot(page, '05-sheet');
  const cardBox = async id => page.evaluate(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  const before = await ui(page);
  for (const id of ['rack', 'rope', 'shoes']) { const [x, y] = await cardBox(id); await tap(page, x, y); await page.evaluate(() => __qa.tick(1)); await page.waitForTimeout(80); }
  await page.waitForTimeout(150); u = await ui(page); let s = await qs(page);
  check('14b', 'each purchase shows an effect toast and an HUD chip', u.toasts.length === 3 && u.chips.length === 3 && u.toasts[0].startsWith('지게 Lv1') && u.toasts[1].startsWith('새끼줄 Lv1') && u.toasts[2].startsWith('짚신 Lv1'), { toasts: u.toasts, chips: u.chips });
  check('10c', 'rope band visible right after buying rope', u.ropeBands === 1, u.ropeBands);
  check('11b', 'rack frame grows and n/cap changes', u.jigeLevel === 1 && before.jigeLevel === 0 && s.cap === 6);
  check('12b', 'shoes change colour', u.shoeColor !== before.shoeColor, [before.shoeColor, u.shoeColor]);
  await shot(page, '06-bought');
  await page.evaluate(() => { __qa.setMoney(0); }); const [cx, cy] = await cardBox('rack'); await tap(page, cx, cy); await page.evaluate(() => __qa.tick(1)); await page.waitForTimeout(60);
  check('14c', 'not enough money: card shakes, price red', await page.evaluate(() => { const c = document.querySelector('.card[data-id="rack"]'); return c.classList.contains('shake') && c.classList.contains('poor'); }));
  await page.evaluate(() => { __qa.setPos(0, -1); __qa.tick(2); }); await page.waitForTimeout(350);
  check('14d', 'leaving the zone closes the sheet', !(await ui(page)).sheetOpen);
  // shoes dust trail
  await page.evaluate(() => { __qa.setUpgrades({ shoes: 2 }); __qa.setInput(0, -1); __qa.live(true); }); await page.waitForTimeout(700);
  check('12c', 'dust trail behind fast straw shoes', (await ui(page)).dust > 0);
  await page.evaluate(() => { __qa.setInput(0, 0); __qa.live(false); });

  // ---------- 13. apprentices visible and working ----------
  await page.evaluate(() => { __qa.reset(4, 'all'); __qa.setPos(4, 8); __qa.tick(60 * 30); }); await page.waitForTimeout(300);
  s = await qs(page); u = await ui(page);
  check('13b', 'apprentice meshes exist and carry items', u.apprMeshes.length === 2 && s.appr.length === 2 && s.stats.sold.pot > 0, s.appr);
  await shot(page, '07-apprentices');

  // ---------- 17. completion ----------
  await page.evaluate(() => { __qa.reset(5, 'all'); __qa.setMoney(800); __qa.setPos(0, -9); __qa.tick(150); });
  s = await qs(page); check('17a', 'pads appear in order; 8th built -> done flag', s.done && s.built.every(Boolean), s.built);
  await page.waitForTimeout(3200); u = await ui(page);
  check('17b', 'after the 2.5 s celebration the completion screen shows stats and 3 stamps', u.done && await page.evaluate(() => document.querySelectorAll('#dStamps .stamp').length === 3 && /판 화분/.test(document.getElementById('dStats').textContent)));
  await shot(page, '08-done');
  await page.click('#bCont'); await page.waitForTimeout(200); s = await qs(page); u = await ui(page);
  check('17c', '"계속 장사하기" returns to free play without pads', s.mode === 'play' && s.free && u.padVisible.every(v => !v) && !u.done);
  await page.evaluate(() => { __qa.reset(6, 'all'); __qa.setMoney(800); __qa.setPos(0, -9); __qa.tick(150); }); await page.waitForTimeout(3200);
  await page.click('#bReset'); await page.waitForTimeout(200); s = await qs(page);
  check('17d', '"처음부터" starts a fresh game', s.mode === 'play' && s.built.every(b => !b) && s.money === 0 && !s.done);

  // ---------- 20. persistence ----------
  await page.evaluate(() => { __qa.reset(7, 'bowlLine'); __qa.setMoney(321); __qa.setUpgrades({ rack: 2, rope: 1, shoes: 1 }); __qa.setStack('bowl', 3); __qa.save(); });
  await page.evaluate(() => document.querySelector('#hud [data-snd]').click());   // HUD sound button -> off
  const soundAfterClick = (await ui(page)).sound;
  const gainNow = await page.evaluate(() => document.querySelector('#hud [data-snd]').classList.contains('off'));
  await page.evaluate(() => __qa.save());
  check('21c', 'sound toggle applies immediately (off)', soundAfterClick === false && gainNow);
  await page.reload(); await page.waitForFunction(() => window.__wpReady === true);
  s = await qs(page); u = await ui(page);
  check('20a', 'reload keeps money, buildings, upgrades, carried items, sound setting', s.money === 321 && s.built[2] && !s.built[3] && s.upg.rack === 2 && s.upg.rope === 1 && s.stack.length === 3 && u.sound === soundAfterClick, { money: s.money, upg: s.upg, sound: u.sound });

  // ---------- 22. hidden tab ----------
  await tap(page, 195, 500); await page.waitForTimeout(200);
  await page.evaluate(() => { __qa.setStack('bowl', 8); __qa.setPos(0, -1); __qa.live(true); __qa.setInput(0, -1); });
  await page.waitForTimeout(500);
  const tA = (await qs(page)).t;
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(800); const tB = (await qs(page)).t;
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(400); s = await qs(page);
  check('22', 'hidden tab pauses the simulation; resumes without a jump or a spill', Math.abs(tB - tA) < 0.12 && s.t > tB && s.stats.spills === 0, { tA, tB, tC: s.t, spills: s.stats.spills });
  await page.evaluate(() => { __qa.setInput(0, 0); });

  // ---------- 23. load: 12 customers + 200 shards (SwiftShader, informational) ----------
  await page.evaluate(() => { __qa.reset(8, 'all'); __qa.tick(60 * 15); __qa.live(true); __qa.stress(); });
  await page.waitForTimeout(1500); s = await qs(page); u = await ui(page);
  console.log(`INFO 23  fps with ${u.customers} customers and ${u.shards} shards in software WebGL (CPU): ${s.fps.toFixed(1)}`);
  await shot(page, '09-stress');
  check('errs', 'no console errors', errors.length === 0, errors.slice(0, 3));
  await browser.close();

  // ---------- 20b. storage blocked ----------
  ({ browser, page, errors } = await open({ noStorage: true }));
  await tap(page, 195, 500); await page.waitForTimeout(300);
  await page.evaluate(() => { __qa.live(true); __qa.setInput(-0.8, 0); }); await page.waitForTimeout(600);
  s = await qs(page);
  check('20b', 'localStorage blocked: plays without errors', s.mode === 'play' && errors.length === 0 && Math.abs(s.pos[0] - 0.5) > 0.3, errors.slice(0, 2));
  await browser.close();

  // ---------- error screen when the CDN is unreachable ----------
  ({ browser, page } = await open({ blockCdn: true }));
  await page.waitForTimeout(1500);
  const errVis = await page.evaluate(() => !document.getElementById('err').classList.contains('hidden') && !!document.querySelector('#err button'));
  check('err', 'CDN blocked -> error screen with reload button', errVis);
  await browser.close();

  // ---------- landscape: centred 9:19.5 frame ----------
  ({ browser, page } = await open({ viewport: { width: 844, height: 390 } }));
  const fr = await page.evaluate(() => { const r = document.getElementById('frame').getBoundingClientRect(); return [r.x, r.width, r.height]; });
  check('land', 'landscape shows a centred 9:19.5 frame', Math.abs(fr[1] / fr[2] - 9 / 19.5) < 0.01 && Math.abs(fr[0] + fr[1] / 2 - 422) < 2, fr);
  await shot(page, '10-landscape');
  await browser.close();

  // ---------- QA hooks inside the page ----------
  ({ browser, page } = await open());
  const hk = await page.evaluate(() => ({ c1: __qa.maneuver('C1'), bot: __qa.runBot('careful', 120, { scenario: 'bowlLine', rack: 3, rope: 2 }) }));
  check('qa', '__qa.maneuver and __qa.runBot work in the page', hk.c1 > 1 && hk.bot.carries > 0, { c1: +hk.c1.toFixed(3), carries: hk.bot.carries });
  await browser.close();

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
