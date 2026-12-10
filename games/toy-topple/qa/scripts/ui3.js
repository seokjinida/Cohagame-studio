// QA rework check (227ec69): flow G1–G4 with real CDP touch, network/console, save migration from the old 15-level save,
// visibility pause, start view of all 13 levels, upgrades bought through the shop UI and their in-play visuals.
// Usage: LIBS=... node ui3.js <outDir> [sections e.g. A,B,C,D,E]
const { open, drag, tap, cdp, touch } = require('./h.js');
const fs = require('fs');
const DIR = process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/qa3/ui';
const SEC = (process.argv[3] || 'A,B,C,D,E').split(',');
fs.mkdirSync(DIR, { recursive: true });
const shot = (page, n) => page.screenshot({ path: `${DIR}/${n}.png` });
const log = (k, v) => console.log(k, JSON.stringify(v));
const st = page => page.evaluate(() => __tt.state());
async function tapEl(page, sel) { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error('no ' + sel); await tap(page, b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(250); }
const OLD = (stars, extra = {}, key = 'toy-topple.v1') => ({ fn: ([k, v]) => { if (!sessionStorage.getItem('qaSeeded')) { localStorage.setItem(k, v); sessionStorage.setItem('qaSeeded', '1'); } }, arg: [key, JSON.stringify({ stars, coins: 0, upgrades: { scope: 0, powder: 0, spare: 0 }, sound: true, seenTutorial: true, ...extra })] });
// f16e945: save key v2 (v:2, 13 stars). NEW() seeds a current-format save.
const NEW = (stars, extra = {}) => OLD(stars, { v: 2, ...extra }, 'toy-topple.v2');
(async () => {
  if (SEC.includes('A')) { // fresh first-time flow
    const { browser, page, errors, requests } = await open();
    await page.waitForTimeout(500);
    const t0 = Date.now(); await tap(page, 195, 600);
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 10000 });
    log('A.titleToAimMs', Date.now() - t0);
    await page.waitForTimeout(1000); await shot(page, 'A1-L1-hint');
    const pt = await page.evaluate(() => ({ tip: __tt.ui().tip, lvl: __tt.state().level }));
    log('A.L1', pt);
    // follow the hint: drag down 120 px, right 10 px
    await drag(page, 195, 557, 205, 677);
    const tf = Date.now();
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 15000 }).catch(() => {});
    const s1 = await st(page); log('A.L1result', { won: s1.won, shots: s1.shots, fireToResultMs: Date.now() - tf, titleToResultMs: Date.now() - t0 });
    await shot(page, 'A2-L1-result');
    // next → L2 with touch, tip visible?
    await tapEl(page, '#rNext'); await page.waitForTimeout(1500);
    log('A.L2tip', (await page.evaluate(() => __tt.ui())).tip);
    await shot(page, 'A3-L2-tip');
    await drag(page, 195, 557, 195, 670);
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 15000 }).catch(() => {});
    const s2 = await st(page); log('A.L2result', { won: s2.won, shots: s2.shots, robots: s2.robots.map(r => r.defeated) });
    // L3: three naive shots straight at the middle (book shield) → fail panel
    await tapEl(page, '#rNext'); await page.waitForTimeout(1500);
    for (let i = 0; i < 3; i++) { await drag(page, 195, 557, 195, 640); await page.waitForTimeout(900); }
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 20000 }).catch(() => {});
    const s3 = await st(page); log('A.L3fail', { won: s3.won, panel: await page.locator('#resultPanel').innerText() });
    await shot(page, 'A4-L3-fail');
    const ext = requests.filter(u => !u.startsWith('http://qa.test/') && !u.startsWith('https://cdn.jsdelivr.net/'));
    log('A.requests', { total: requests.length, nonPageNonJsdelivr: ext });
    log('A.errors', errors);
    await browser.close();
  }
  if (SEC.includes('B')) { // migration from old 15-level saves
    const cases = {
      oldAll15: OLD(new Array(15).fill(3), { coins: 525, upgrades: { scope: 2, powder: 2, spare: 2 } }),
      oldFirst5: OLD([3, 3, 2, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], { coins: 140 }),
      oldSoundOff: OLD(new Array(15).fill(3), { coins: 525, upgrades: { scope: 2, powder: 2, spare: 2 }, sound: false, fresh: ['scope'] }),
      oldMixed: OLD([3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0], { coins: 300, upgrades: { scope: 1, powder: 0, spare: 1 } }),
      junk: { fn: () => { if (!sessionStorage.getItem('qaSeeded')) { localStorage.setItem('toy-topple.v1', '{"stars":"x","coins":-5,"upgrades":{"scope":9}}'); sessionStorage.setItem('qaSeeded', '1'); } } },
    };
    for (const [name, init] of Object.entries(cases)) {
      const { browser, page, errors } = await open({ init: [init] });
      await tap(page, 195, 600); await page.waitForTimeout(800);
      const s = await page.evaluate(() => ({ mode: __tt.state().mode, stars: __tt.save.stars.slice(), coins: __tt.save.coins, upg: { ...__tt.save.upgrades },
        nodes: [...document.querySelectorAll('#mapPath .node')].map(n => n.classList.contains('locked') ? 'L' : (n.querySelectorAll('.star:not(.off)').length + '')).join('') }));
      s.sound = await page.evaluate(() => __tt.save.sound); s.seen = await page.evaluate(() => __tt.save.seenTutorial);
      s.ls = await page.evaluate(() => ({ v1: !!localStorage.getItem('toy-topple.v1'), v2: localStorage.getItem('toy-topple.v2') }));
      await page.reload(); await page.waitForFunction(() => window.__ttReady === true); await tap(page, 195, 600); await page.waitForTimeout(800);
      s.afterReload = await page.evaluate(() => ({ mode: __tt.state().mode, level: __tt.state().level, stars: __tt.save.stars.join(''), coins: __tt.save.coins, upg: { ...__tt.save.upgrades }, sound: __tt.save.sound }));
      log('B.' + name, { ...s, errors });
      if (name === 'oldAll15') await shot(page, 'B1-map-old15save');
      await browser.close();
    }
  }
  if (SEC.includes('C')) { // visibility pause during a firework explosion (L11 solution shot)
    const { browser, page } = await open();
    await page.evaluate(() => { __tt.unlockAll(); __tt.load(11); __tt.hold(false); __tt.fire(21, 0.3, 'wood'); });
    await page.waitForTimeout(900);
    const before = await st(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(2000);
    const during = await st(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    const after = await page.evaluate(() => new Promise(res => { const s = []; let n = 0; const f = () => { const q = __tt.state(); s.push({ t: q.t, p: q.robots.map(r => r.p) }); if (++n < 8) requestAnimationFrame(f); else res(s); }; requestAnimationFrame(f); }));
    let maxJump = 0, prev = { p: during.robots.map(r => r.p) };
    for (const a of after) { a.p.forEach((p, i) => { maxJump = Math.max(maxJump, Math.hypot(p[0] - prev.p[i][0], p[1] - prev.p[i][1], p[2] - prev.p[i][2])); }); prev = a; }
    await page.waitForTimeout(4000);
    log('C.visibility', { tBefore: before.t, tHidden2s: during.t, tAfter: after.map(a => a.t), maxRobotMovePerFrame: +maxJump.toFixed(3), wonEventually: (await st(page)).won });
    await browser.close();
  }
  if (SEC.includes('D')) { // start view of each level (tip + arrow), plus where the solution shots land on screen
    const { browser, page } = await open();
    await page.evaluate(() => { __tt.unlockAll(); __tt.save.seenTutorial = true; });
    for (let L = 1; L <= 13; L++) {
      await page.evaluate(L => { __tt.load(L); __tt.hold(false); }, L);
      await page.waitForTimeout(700);
      const u = await page.evaluate(() => __tt.ui());
      log('D.L' + L, { tip: u.tip, tipLen: u.tip.length, markers: u.markers });
      await shot(page, `D-L${String(L).padStart(2, '0')}-start`);
    }
    await browser.close();
  }
  if (SEC.includes('E')) { // buy upgrades via the shop UI (real taps), then check visuals in play
    const seed = NEW([3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], { coins: 470 });
    const { browser, page, errors } = await open({ init: [seed] });
    await tap(page, 195, 600); await page.waitForTimeout(800);
    const buy = async (k) => { await tapEl(page, '#btnShop'); await tapEl(page, `#shopList button[data-k="${k}"]`); const r = await page.evaluate(() => ({ coins: __tt.save.coins, upg: { ...__tt.save.upgrades } })); await shot(page, `E-shop-${k}`); await tapEl(page, '#btnShopClose'); return r; };
    const playNode = async (L) => { await page.evaluate(L => { const sc = document.getElementById('mapScroll'); const n = document.querySelector(`#mapPath .node[data-level="${L}"]`); sc.scrollTop = n.offsetTop - sc.clientHeight / 2; }, L); await page.waitForTimeout(200); await tapEl(page, `#mapPath .node[data-level="${L}"]`); await page.waitForTimeout(1600); };
    const back = async () => { await page.evaluate(() => __tt.map()); await page.waitForTimeout(400); };
    // scope Lv1 → L9 lob: toast, chip, gold dots while holding a drag
    log('E.buyScope1', await buy('scope'));
    await playNode(9); log('E.scope1.ui', await page.evaluate(() => __tt.ui())); await shot(page, 'E1-scope1-toast');
    { const c = await cdp(page); await touch(c, 'touchStart', 120, 520); for (let i = 1; i <= 10; i++) { await touch(c, 'touchMove', 120 - 78 * i / 10, 520 + 65 * i / 10); await page.waitForTimeout(16); } await page.waitForTimeout(200); await shot(page, 'E2-scope1-golddots'); await touch(c, 'touchEnd'); await c.detach(); }
    await back();
    // powder Lv1 → L8: toast, chip, barrel ring; fire wood at the stone door twice
    log('E.buyPowder1', await buy('powder'));
    await playNode(8); log('E.powder1.ui', await page.evaluate(() => __tt.ui())); await shot(page, 'E3-powder1-toast-ring');
    await page.evaluate(() => __tt.fire(18, 0.3, 'wood')); await page.waitForTimeout(60); await shot(page, 'E4-powder1-muzzle');
    await page.waitForTimeout(260); await shot(page, 'E5-powder1-impact');
    await page.waitForTimeout(1500);
    log('E.powder1.stoneAfter1', await page.evaluate(() => __tt.blocksInfo().filter(b => b.m === 'stone' || b.t === 'W')));
    await back();
    // spare Lv1 → L3: tray slot
    log('E.buySpare1', await buy('spare'));
    await playNode(3); log('E.spare1.ui', await page.evaluate(() => __tt.ui())); await shot(page, 'E6-spare1-tray');
    await back();
    // Lv2 of all three, then L8
    for (const k of ['scope', 'powder', 'spare']) log('E.buy2.' + k, await buy(k));
    await playNode(8); log('E.lv2.ui', await page.evaluate(() => __tt.ui())); await shot(page, 'E7-lv2-toast-chips');
    await page.evaluate(() => __tt.fire(18, 0.3, 'wood')); await page.waitForTimeout(60); await shot(page, 'E8-powder2-muzzle');
    await page.waitForTimeout(260); await shot(page, 'E9-powder2-impact');
    await page.waitForTimeout(1500);
    log('E.powder2.stoneAfter1', await page.evaluate(() => __tt.blocksInfo().filter(b => b.m === 'stone' || b.t === 'W')));
    await back(); await playNode(8); log('E.lv2.secondLevelUi', await page.evaluate(() => __tt.ui()));
    log('E.errors', errors);
    await browser.close();
  }
})();
