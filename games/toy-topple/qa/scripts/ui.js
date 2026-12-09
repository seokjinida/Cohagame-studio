// QA UI / flow / input test with real CDP touch input on emulated phone (390x844, isMobile, hasTouch).
// Usage: LIBS=... node ui.js <screenshotDir>
const { open, drag, tap, cdp, touch } = require('./h.js');
const DIR = process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/qa_shots';
require('fs').mkdirSync(DIR, { recursive: true });
const out = {};
const log = (k, v) => { out[k] = v; console.log(k, JSON.stringify(v)); };
const instr = { fn: () => {
  window.__qa = { audioCreated: null, gains: [], vib: [], firstPointer: null, fxReact: null, sounds: 0 };
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    const W = function (...a) { const c = new AC(...a); window.__qa.audioCreated = performance.now(); const cg = c.createGain.bind(c);
      c.createGain = () => { const g = cg(); window.__qa.gains.push(g); return g; };
      const co = c.createOscillator.bind(c); c.createOscillator = () => { window.__qa.sounds++; return co(); };
      const cb = c.createBufferSource.bind(c); c.createBufferSource = () => { window.__qa.sounds++; return cb(); };
      return c; };
    W.prototype = AC.prototype; window.AudioContext = W; window.webkitAudioContext = W;
  }
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => { window.__qa.vib.push([performance.now(), p]); return true; } });
} };
const shot = (page, n) => page.screenshot({ path: `${DIR}/${n}.png` });
const st = page => page.evaluate(() => __tt.state());
// measure: time from touchstart (pointerdown) to first frame where fx canvas has drawn pixels near the finger
async function reactProbe(page) {
  await page.evaluate(() => {
    window.__qa.react = null;
    const app = document.getElementById('app'), fx = document.getElementById('fx'), g = fx.getContext('2d');
    app.addEventListener('pointerdown', (e) => {
      const t0 = performance.now(), x = e.clientX, y = e.clientY;
      const chk = () => { const d = g.getImageData(x - 30, y - 30, 60, 60).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
        if (n > 20) window.__qa.react = performance.now() - t0; else if (performance.now() - t0 < 1000) requestAnimationFrame(chk); };
      requestAnimationFrame(chk);
    }, { once: true, capture: true });
  });
}
(async () => {
  // ================= A. first-time player flow, real touch =================
  {
    const { browser, page, errors, requests } = await open({ init: [instr] });
    await page.waitForTimeout(600);
    await shot(page, 'A01-title');
    log('A.audioBeforeTap', await page.evaluate(() => window.__qa.audioCreated));
    const tStart = Date.now();
    await tap(page, 195, 600);
    log('A.audioAfterTap', (await page.evaluate(() => window.__qa.audioCreated)) !== null);
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 10000 });
    log('A.titleToAimMs', Date.now() - tStart);
    await page.waitForTimeout(1100);
    await shot(page, 'A02-L1-hint');
    // first-timer imitates the hint: put thumb at hint start, drag down 120px, right 10px
    await reactProbe(page);
    const c = await cdp(page);
    await touch(c, 'touchStart', 195, 557);
    await page.waitForTimeout(120);
    log('A.touchdownReactMs', await page.evaluate(() => window.__qa.react));
    await shot(page, 'A03-touchdown');
    for (let i = 1; i <= 12; i++) { await touch(c, 'touchMove', 195 + 10 * i / 12, 557 + 120 * i / 12); await page.waitForTimeout(16); }
    await page.waitForTimeout(150);
    await shot(page, 'A04-aiming');
    await touch(c, 'touchEnd'); await c.detach();
    const tFire = Date.now();
    await page.waitForTimeout(60);
    await shot(page, 'A05-fire');
    let s = await st(page); log('A.afterRelease', { shots: s.shots, ammo: s.ammo });
    await page.waitForTimeout(700); await shot(page, 'A06-impact');
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 15000 }).catch(() => {});
    s = await st(page); log('A.L1result', { won: s.won, shots: s.shots, stars: s.stars[0], titleToResultMs: Date.now() - tStart, fireToResultMs: Date.now() - tFire });
    await page.waitForTimeout(900); await shot(page, 'A07-L1-clear');
    log('A.vibCalls', await page.evaluate(() => window.__qa.vib.map(v => v[1])));
    // ---- L2 via real touch: aim at the wall middle (drag straight down ~128px)
    await page.click('#rNext');
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 8000 });
    await shot(page, 'A08-L2');
    await drag(page, 195, 560, 203, 560 + 142, 12, 120);
    await page.waitForTimeout(1500); await shot(page, 'A09-L2-walk');
    await page.waitForFunction(() => __tt.state().phase === 'won' || __tt.state().phase === 'lost' || __tt.state().shots >= 1 && __tt.state().phase === 'aim' && performance.now() > 0, null, { timeout: 100 }).catch(() => {});
    await page.waitForTimeout(5000);
    s = await st(page); log('A.L2after1shot', { phase: s.phase, won: s.won, robots: s.robots.map(r => [r.defeated, r.state]), blocksAlive: s.blocksAlive });
    // ---- tray tap reaction: L9 has two ammo types
    await page.evaluate(() => { __tt.unlockAll(); __tt.load(9); __tt.hold(false); });
    await page.waitForTimeout(300);
    await shot(page, 'A10-L9');
    const trayBtns = await page.$$('#tray .ammo');
    const bb = await trayBtns[1].boundingBox();
    await tap(page, bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.waitForTimeout(60);
    log('A.trayTapSelected', (await st(page)).sel);
    // ---- cancel: short drag
    await page.evaluate(() => { __tt.load(3); __tt.hold(false); });
    await drag(page, 195, 560, 197, 570, 4);
    log('A.shortDragShots', (await st(page)).shots);
    // ---- fail flow via real touch (3 shots aimed far left, weak)
    for (let k = 0; k < 3; k++) { await drag(page, 195, 520, 195 + 110, 520 + 20, 8); await page.waitForTimeout(800); }
    await page.waitForFunction(() => __tt.state().phase === 'lost', null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500); await shot(page, 'A11-fail-highlight');
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(300); await shot(page, 'A12-fail-panel');
    log('A.failText', (await page.textContent('#resultPanel')).replace(/\s+/g, ' '));
    // ---- map + shop + sound toggle
    await page.click('#rMap'); await page.waitForTimeout(500); await shot(page, 'A13-map');
    const gain0 = await page.evaluate(() => window.__qa.gains[0] && window.__qa.gains[0].gain.value);
    await page.click('#btnSound'); await page.waitForTimeout(100);
    const gain1 = await page.evaluate(() => window.__qa.gains[0] && window.__qa.gains[0].gain.value);
    const sounds1 = await page.evaluate(() => window.__qa.sounds);
    await page.evaluate(() => { __tt.load(1); __tt.fire(0, 0.5); }); await page.waitForTimeout(300);
    log('A.soundToggle', { gainBefore: gain0, gainAfterOff: gain1, saved: await page.evaluate(() => JSON.parse(localStorage.getItem('toy-topple.v1')).sound) });
    await page.evaluate(() => __tt.map()); await page.waitForTimeout(300);
    await page.click('#btnSound'); await page.waitForTimeout(100);
    log('A.soundBackOn', await page.evaluate(() => window.__qa.gains[0].gain.value));
    await page.click('#btnShop'); await page.waitForTimeout(300); await shot(page, 'A14-shop');
    await page.click('#btnShopClose');
    const nonCdn = [...new Set(requests)].filter(u => !u.startsWith('http://qa.test/') && !u.startsWith('https://cdn.jsdelivr.net/'));
    log('A.nonCdnRequests', nonCdn);
    log('A.consoleErrors', errors);
    await browser.close();
  }
  // ================= B. level screenshots + idle stability (60s real time not needed: 10s sim) =================
  {
    const { browser, page, errors } = await open({ init: [instr] });
    await page.evaluate(() => { __tt.unlockAll(); __tt.save.seenTutorial = true; });
    for (const L of [4, 9, 14, 15]) {
      await page.evaluate(L => { __tt.load(L); __tt.hold(false); }, L);
      await page.waitForTimeout(700);
      await shot(page, `B-L${L}`);
    }
    // aiming state in L15 using real touch held
    const c = await cdp(page);
    await touch(c, 'touchStart', 195, 520);
    for (let i = 1; i <= 10; i++) { await touch(c, 'touchMove', 195 - 3 * i, 520 + 10 * i); await page.waitForTimeout(16); }
    await page.waitForTimeout(200); await shot(page, 'B-L15-aim');
    await touch(c, 'touchEnd'); await c.detach();
    await page.waitForTimeout(600); await shot(page, 'B-L15-impact');
    // landscape
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(600);
    await shot(page, 'B-landscape');
    log('B.landscapeApp', await page.evaluate(() => { const r = document.getElementById('app').getBoundingClientRect(); return { x: r.x, w: r.width, h: r.height, ratio: +(r.height / r.width).toFixed(3) }; }));
    log('B.errors', errors);
    await browser.close();
  }
  // ================= C. visibility pause during motion =================
  {
    const { browser, page } = await open({ init: [instr] });
    await page.evaluate(() => { __tt.unlockAll(); __tt.load(12); __tt.hold(false); __tt.fire(0, 0.25); });
    await page.waitForTimeout(450);
    const before = await page.evaluate(() => ({ t: __tt.state().t, p: __tt.state().robots.map(r => r.p) }));
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(2000);
    const during = await page.evaluate(() => ({ t: __tt.state().t, p: __tt.state().robots.map(r => r.p) }));
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    // sample frames right after resume
    const after = await page.evaluate(() => new Promise(res => { const s = []; let n = 0; const f = () => { s.push({ t: __tt.state().t, p: __tt.state().robots.map(r => r.p) }); if (++n < 6) requestAnimationFrame(f); else res(s); }; requestAnimationFrame(f); }));
    let maxJump = 0; let prev = during;
    for (const a of after) { a.p.forEach((p, i) => { const d = Math.hypot(p[0] - prev.p[i][0], p[1] - prev.p[i][1], p[2] - prev.p[i][2]); maxJump = Math.max(maxJump, d); }); prev = a; }
    log('C.visibility', { tBefore: before.t, tHiddenAfter2s: during.t, tAfterResume: after.map(a => a.t), maxRobotMovePerFrameAfterResume: +maxJump.toFixed(3) });
    await browser.close();
  }
  // ================= D. localStorage blocked =================
  {
    const block = { fn: () => { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('SecurityError: blocked'); } }); } };
    const { browser, page, errors } = await open({ init: [block] });
    await tap(page, 195, 600);
    await page.waitForFunction(() => __tt.state().phase === 'aim', null, { timeout: 10000 });
    await drag(page, 195, 557, 205, 677, 12, 100);
    await page.waitForFunction(() => __tt.state().resultShown, null, { timeout: 15000 }).catch(() => {});
    const s = await st(page);
    await page.click('#rMap').catch(e => errors.push('click rMap ' + e.message)); await page.waitForTimeout(300);
    await page.click('#btnSound'); await page.click('#btnShop'); await page.click('#btnShopClose');
    log('D.noStorage', { won: s.won, stars: s.stars[0], coins: s.coins, mode: (await st(page)).mode, errors });
    await browser.close();
  }
  require('fs').writeFileSync(DIR + '/ui-results.json', JSON.stringify(out, null, 1));
})();
