// End-to-end smoke test on an emulated phone (390x844, touch).
// Usage: LIBS=/path/to/node_modules node test/e2e.js [screenshotDir]
const { open, touchDrag, tap } = require('./harness');
const SHOTS = process.argv[2] || null;
let failures = 0;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) failures++; }
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

(async () => {
  // ---------- 1. normal run ----------
  {
    const { browser, page, errors, requests } = await open();
    await page.waitForTimeout(500);
    await shot(page, '01-title');
    check('title visible', await page.isVisible('#tapStart'));
    await tap(page, 195, 500);
    await page.waitForTimeout(300);
    let st = await page.evaluate(() => __tt.state());
    check('first tap goes straight to level 1', st.mode === 'play' && st.level === 1, st.phase);
    await page.waitForTimeout(1600);
    st = await page.evaluate(() => __tt.state());
    check('intro finished → aim', st.phase === 'aim', st.phase);
    await shot(page, '02-level1-hint');
    // scripted drag: down 52px, right 16px → yaw -4°, power .25 (known 1-shot clear)
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 560 }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195 + 1.6 * i, y: 560 + 5.25 * i }] }); await page.waitForTimeout(16); }
    await page.waitForTimeout(150);
    await shot(page, '03-aiming');
    const dotsVisible = await page.evaluate(() => __tt.preview(-4, 0.25).pts.length);
    check('trajectory preview has dots', dotsVisible > 3, String(dotsVisible));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(80);
    st = await page.evaluate(() => __tt.state());
    check('drag release fires a shot', st.shots === 1 && st.ammo.wood === 2, JSON.stringify(st.ammo));
    const p0 = st.robots[0].p;
    await page.waitForTimeout(500);
    await shot(page, '04-impact');
    await page.waitForTimeout(2500);
    st = await page.evaluate(() => __tt.state());
    check('robot moved under physics', JSON.stringify(st.robots[0].p) !== JSON.stringify(p0), JSON.stringify(st.robots[0].p));
    await page.waitForTimeout(3000);
    st = await page.evaluate(() => __tt.state());
    check('level 1 cleared via touch input', st.won && st.resultShown, st.phase);
    await shot(page, '05-clear');
    check('clear panel shown', await page.isVisible('#rNext'));
    check('stars/coins saved (3★ → 35 coins)', st.stars[0] === 3 && st.coins === 35, `stars=${st.stars[0]} coins=${st.coins}`);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-topple.v2')));
    check('localStorage written', saved && saved.stars[0] === 3 && saved.coins === 35);

    // ---------- next level & cancel ----------
    await page.click('#rNext');
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 5000 }).catch(() => {});
    st = await page.evaluate(() => __tt.state());
    check('next → level 2', st.level === 2 && st.phase === 'aim', st.phase);
    await touchDrag(page, 195, 600, 196, 608, 4);     // < 15px → cancel
    st = await page.evaluate(() => __tt.state());
    check('short drag cancels (no shot)', st.shots === 0);

    // ---------- full yaw range from any start x (B-19) ----------
    const yawAt = async (x0, x1) => {
      const c = await page.context().newCDPSession(page);
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: 560 }] });
      for (let i = 1; i <= 8; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: 560 + 12 * i }] }); await page.waitForTimeout(16); }
      await page.waitForTimeout(120);
      const a = await page.evaluate(() => __tt.aimNow());
      await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0, y: 562 }] }); await page.waitForTimeout(60);   // back to start → cancel
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c.detach(); await page.waitForTimeout(250);
      return a.yaw;
    };
    const yR = await yawAt(300, 389), yL = await yawAt(90, 0), yC = await yawAt(195, 215), yS = await yawAt(300, 320);
    st = await page.evaluate(() => __tt.state());
    check('drag from x=300 to the right edge reaches −25°, from x=90 to the left edge +25°', yR === -25 && yL === 25, `${yR} / ${yL}`);
    check('fine control kept: 20px from the centre = −4°, 20px from x=300 ≤ 1.3× that', yC === -4 && yS < 0 && yS >= -5.2, `${yC} / ${yS}`);
    check('range test drags were cancelled (no shot)', st.shots === 0, String(st.shots));

    // ---------- robot wake & walk ----------
    await page.evaluate(() => { __tt.load(2); __tt.hold(true); __tt.wake(0); });
    const before = await page.evaluate(() => __tt.robot(0));
    await page.evaluate(() => __tt.simulate(1.2));
    const after = await page.evaluate(() => __tt.robot(0));
    check('woken robot walks toward its facing (−z)', after.state === 'walk' && after.p[2] < before.p[2] - 0.5, `z ${before.p[2].toFixed(2)} → ${after.p[2].toFixed(2)}`);
    await page.evaluate(() => __tt.hold(false));

    // ---------- fail ----------
    await page.evaluate(() => { __tt.load(3); });
    await page.evaluate(() => { while (__tt.fire(0, 0.0)); });   // aim centre, weakest → lands short, misses (all ammo)
    await page.waitForTimeout(8500);
    st = await page.evaluate(() => __tt.state());
    check('running out of ammo fails the level', st.phase === 'lost' && st.resultShown, st.phase);
    await shot(page, '06-fail');
    const failText = await page.textContent('#resultPanel');
    check('fail panel explains reason', /탄약 소진/.test(failText) && /로봇 2 남음/.test(failText), failText.replace(/\s+/g, ' '));

    // ---------- map & shop ----------
    await page.click('#rMap');
    await page.waitForTimeout(400);
    st = await page.evaluate(() => __tt.state());
    check('map screen', st.mode === 'map' && await page.isVisible('#mapPath .node'));
    const nodes = await page.$$eval('#mapPath .node', ns => ns.map(n => n.className));
    check('13 nodes, L1+L2 unlocked, L3 locked', nodes.length === 13 && !/locked/.test(nodes[0]) && !/locked/.test(nodes[1]) && /locked/.test(nodes[2]), nodes.length + '');
    await shot(page, '07-map');
    await page.click('#btnShop');
    await page.waitForTimeout(200);
    await shot(page, '08-shop');
    const dis = await page.$$eval('#shopList button', bs => bs.map(b => b.disabled));
    check('price buttons grey when coins insufficient (35 coins)', dis[0] === true && dis[1] === true && dis[2] === true, JSON.stringify(dis));
    await page.evaluate(() => { __tt.save.coins = 500; });
    await page.click('#btnShopClose'); await page.click('#btnShop');
    for (let k = 0; k < 6; k++) { const bs = await page.$$('#shopList button:not([disabled])'); if (!bs.length) break; await bs[0].click(); await page.waitForTimeout(60); }
    st = await page.evaluate(() => __tt.state());
    check('all upgrades purchasable to max', st.upgrades.scope === 2 && st.upgrades.powder === 2 && st.upgrades.spare === 2, JSON.stringify(st.upgrades) + ' coins=' + st.coins);
    await page.click('#btnShopClose');
    await page.evaluate(() => __tt.load(1));
    st = await page.evaluate(() => __tt.state());
    const ui = await page.evaluate(() => __tt.ui());
    check('spare upgrade adds a separate "+2" bonus slot (wood stays 3)', st.ammo.wood === 3 && st.ammo.spare === 2 && ui.tray.includes('spare:+2'), JSON.stringify(st.ammo) + ' ' + JSON.stringify(ui.tray));
    check('upgrade toasts shown on the first level after purchase', /화약 Lv2/.test(ui.toast) && /조준경 Lv2/.test(ui.toast) && /예비탄/.test(ui.toast), ui.toast);
    check('HUD chips show powder / scope tier', /화약 Lv2/.test(ui.chips) && /조준경 Lv2/.test(ui.chips), ui.chips);
    await shot(page, '09-upgraded');
    const ui2 = await page.evaluate(() => { __tt.load(1); return __tt.ui(); });
    check('toasts only once (next level start is quiet)', ui2.toast === '', ui2.toast);
    const plen = await page.evaluate(() => __tt.preview(25, 1).pts.length);
    check('scope upgrade lengthens preview (1.8s → up to 30 dots)', plen > 15, String(plen));

    // ---------- sound toggle persists ----------
    await page.evaluate(() => __tt.map());
    await page.click('#btnSound');
    const snd = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-topple.v2')).sound);
    check('sound toggle saved', snd === false);

    // ---------- reload keeps progress ----------
    await page.reload(); await page.waitForFunction(() => window.__ttReady === true);
    st = await page.evaluate(() => __tt.state());
    check('progress survives reload', st.stars[0] === 3 && st.upgrades.scope === 2 && st.coins === 500 - 40 - 90 - 50 - 110 - 60 - 120);
    await tap(page, 195, 500); await page.waitForTimeout(300);
    st = await page.evaluate(() => __tt.state());
    check('returning player: title → map', st.mode === 'map');

    // ---------- visibility ----------
    await page.evaluate(() => __tt.load(12));
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    const t1 = (await page.evaluate(() => __tt.state())).t; await page.waitForTimeout(800);
    const t2 = (await page.evaluate(() => __tt.state())).t;
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(300);
    const t3 = (await page.evaluate(() => __tt.state())).t;
    check('hidden tab pauses game time', t2 === t1 && t3 > t2 && t3 - t2 < 0.5, `${t1} ${t2} ${t3}`);

    const nonCdn = [...new Set(requests)].filter(u => !u.startsWith('http://toy-topple.test/') && !u.startsWith('https://cdn.jsdelivr.net/npm/'));
    check('no requests outside cdn.jsdelivr.net', nonCdn.length === 0, nonCdn.join(','));
    check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
    await browser.close();
  }
  // ---------- 1b. old 15-level save (toy-topple.v1) → new levels start fresh, sound carries over (B-10) ----------
  {
    const old = { stars: new Array(15).fill(3), coins: 525, upgrades: { scope: 2, powder: 2, spare: 2 }, sound: false, seenTutorial: true, fresh: [] };
    const { browser, page, errors } = await open({ initSave: old, initSaveKey: 'toy-topple.v1' });
    const st = await page.evaluate(() => __tt.state());
    check('[old save] stars/coins/upgrades start fresh', st.stars.every(s => s === 0) && st.coins === 0 && st.upgrades.scope + st.upgrades.powder + st.upgrades.spare === 0, JSON.stringify(st.stars) + ' ' + st.coins);
    check('[old save] sound setting carried over', (await page.evaluate(() => __tt.save.sound)) === false);
    await tap(page, 195, 500); await page.waitForTimeout(300);
    const st2 = await page.evaluate(() => __tt.state());
    check('[old save] title tap → level 1 (new player), level 2 locked', st2.mode === 'play' && st2.level === 1 && (await page.evaluate(() => { __tt.map(); return document.querySelector('#mapPath .node[data-level="2"]').classList.contains('locked'); })));
    const v2 = await page.evaluate(() => { __tt.save.coins = 7; document.querySelector('#btnSound').click(); return JSON.parse(localStorage.getItem('toy-topple.v2')); });
    check('[old save] new progress goes to the v2 key', v2 && v2.v === 2 && v2.stars.length === 13, JSON.stringify(v2));
    check('[old save] no errors', errors.length === 0, errors.join(' | '));
    await browser.close();
  }
  // ---------- 2. localStorage throws ----------
  {
    const { browser, page, errors } = await open({ noStorage: true });
    await tap(page, 195, 500); await page.waitForTimeout(1700);
    await page.evaluate(() => __tt.fire(-4, 0.25));
    await page.waitForTimeout(6000);
    const st = await page.evaluate(() => __tt.state());
    check('[no storage] plays & clears without errors', st.won && errors.length === 0, errors.join(' | '));
    await page.click('#rMap'); await page.click('#btnShop'); await page.click('#btnShopClose');
    check('[no storage] map/shop work', errors.length === 0);
    await browser.close();
  }
  // ---------- 3. CDN blocked ----------
  {
    const { browser, page } = await open({ blockCdn: true });
    await page.waitForTimeout(1500);
    check('[cdn blocked] friendly error message', await page.isVisible('#err') && /3D를 불러오지 못했어요/.test(await page.textContent('#err')));
    check('[cdn blocked] title text shown before load', (await page.textContent('#title')).includes('와르르'));
    await shot(page, '09-error');
    await browser.close();
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  process.exit(failures ? 1 : 0);
})();
