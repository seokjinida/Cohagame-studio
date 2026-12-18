// Real-touch play of the opening on a 390x844 phone: every input is a CDP touch event.
//  - walk: press anywhere and drag (floating joystick); the thumb steers toward what it sees on screen
//  - pick up: walk over items
//  - build / craft / snack / play: stop on the spot, tap the card in place; the play mini-game is played with flicks or wiggles
//  - workers: tap the HUD worker button, then tap the cat
//  - step away from a shy cat so it comes in
// The page's own smart planner (AC2Sim.smartTarget) only decides WHAT to go for, like a player reading the goal line;
// __qa reads screen positions and state. Screenshots go to [dir].
// Usage: LIBS=/path/to/node_modules node test/touch.js [dir] [cats=8]   env TOUCH_PRESET=mid, DEBUG=1
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'alley-cats-2-touch');
const CATS = +(process.argv[3] || 8), PRESET = process.env.TOUCH_PRESET || null, DEBUG = !!process.env.DEBUG;
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const trace = (...a) => { if (process.env.DEBUG) console.log('  ·', ...a); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AX = 195, AY = 560, JR = 46;
const ui = page => page.evaluate(() => __qa.ui());
async function steer(page, x, z, r, ms = 20000) {
  await H.touch(page, 'touchStart', AX, AY); const t0 = Date.now(); let d = 99;
  while (Date.now() - t0 < ms) {
    const q = await page.evaluate(([x, z]) => { const s = __qa.state(), d = Math.hypot(x - s.p.x, z - s.p.z) || 1, a = __qa.screenOf(s.p.x, s.p.z), b = __qa.screenOf(s.p.x + (x - s.p.x) / d, s.p.z + (z - s.p.z) / d); return { d, dx: b.x - a.x, dy: b.y - a.y }; }, [x, z]);
    d = q.d; if (d < r) break;
    const L = Math.hypot(q.dx, q.dy) || 1, k = Math.min(1, Math.max(0.5, d / 1.2)); await H.touch(page, 'touchMove', AX + q.dx / L * JR * k, AY + q.dy / L * JR * k); await sleep(30);
  }
  await H.touch(page, 'touchEnd'); await sleep(150); return d;
}
async function tapCard(page, id) {
  const slot = await page.evaluate(id => { const F = __qa.sim.CFG.furn[id]; return F ? F.slot : null; }, id);   // hideout sheet: pick the slot tab first
  if (slot) { const u = await ui(page); if (u.tab && u.tab !== slot) { const t = u.tabs.find(x => x.id === slot); if (t) { await H.tap(page, t.cx, t.cy); await sleep(250); } } }
  if (await page.evaluate(id => { const b = document.querySelector(`#sheet [data-id="${id}"]`); if (b) b.scrollIntoView({ block: 'nearest' }); return !!b; }, id)) await sleep(150);
  const c = (await ui(page)).cards.find(c => c.id === id); if (!c) return false;
  await H.tap(page, c.cx, c.cy); await sleep(250); return true;
}
// what a player would go for next, with the place to stand
const nextTask = () => {
  const S = __qa.sim, st = __qa.st;
  const shy = Object.values(st.cats).find(c => c.shy);
  if (shy) { const pad = st.pads[shy.pad]; return { type: 'wait', x: Math.max(-2, Math.min(2, pad.x * 0.2)), z: Math.max(1, Math.min(S.zMax(st), pad.z + (pad.z > st.p.z ? -3.5 : 3.5))), r: 0.6 }; }
  const T = S.smartTarget(st); if (!T) return null;
  let p = null;
  if (T.type === 'item') p = S.itemTarget(T.it);
  else if (T.type === 'place' || T.type === 'take') p = S.padTarget(T.pad);
  else if (T.type === 'craft') p = S.spotTarget(T.spot);
  else if (T.type === 'play' || T.type === 'snack') p = S.catTarget(st, T.cat);
  else if (T.type === 'wait') p = { x: T.x, z: T.z, r: 0.6 };
  const o = { type: T.type, f: T.f, cat: T.cat, pad: T.pad ? T.pad.i : null, spot: T.spot };
  if (p) { o.x = p.x; o.z = p.z; o.r = Math.max(0.3, p.ok || p.r || 0.3); }
  if (T.type === 'take') { const pad = T.pad; o.rmF = pad.sides.length ? pad.sides[pad.sides.length - 1] : pad.top ? pad.top : pad.pil ? 'step' : pad.base; }
  return o;
};
(async () => {
  const { browser, page, errors } = await H.open();
  await H.tap(page, 195, 500); await sleep(300);
  await page.evaluate(PRESET => { __qa.reset(11, PRESET, { noTips: true }); __qa.clearFeel(); }, PRESET);
  const t0 = Date.now(); let lastSig = '', lastChange = Date.now(), maxIdle = 0, taps = 0, n = 0, plays = 0, assigns = 0, snacks = 0;
  while (Date.now() - t0 < 600000) {
    const s = await page.evaluate(() => __qa.state());
    const sig = JSON.stringify([s.bag, s.pads.map(p => [p.base, p.pil, p.top, p.sides.length, p.cat]), s.housed, s.heart, s.workers]);
    if (sig !== lastSig) { maxIdle = Math.max(maxIdle, Date.now() - lastChange); lastChange = Date.now(); lastSig = sig; }
    if (s.housed >= CATS) break;
    const T = await page.evaluate(nextTask);
    if (DEBUG) console.log(Math.round(s.t), s.housed, JSON.stringify(T), JSON.stringify(s.goal && { cat: s.goal.cat, pad: s.goal.pad, miss: s.goal.miss }));
    if (!T) { await sleep(500); continue; }
    if (T.type === 'assign') {
      const u = await ui(page); if (!u.wkVisible) { await sleep(400); continue; }
      await H.tap(page, u.wkBtn.cx, u.wkBtn.cy); await sleep(400);
      if (await tapCard(page, 'cat:' + T.cat)) { assigns++; taps++; }
      await tapCard(page, 'close'); await sleep(200); continue;
    }
    if (T.x == null) { await sleep(400); continue; }
    const d = await steer(page, T.x, T.z, T.r); trace('steer', d.toFixed(2)); if (process.env.DEBUG && d > T.r + 1) trace(JSON.stringify(await page.evaluate(() => { const u = __qa.ui(), s = __qa.state(); return { p: s.p, stick: s.stick, play: s.play, sheet: u.sheet, card: u.card, banner: u.banner, joy: u.joy, playUI: u.play, bottomVis: u.bottomVis, tip: u.tip, done: u.done }; })));
    if (T.type === 'item' || T.type === 'wait') { if (T.type === 'wait') await sleep(1200); continue; }
    if (d > T.r + 0.3) continue;
    await sleep(350);
    let ok = false; trace('act', T.type, T.f || T.cat);
    if (T.type === 'place' || T.type === 'craft') ok = await tapCard(page, T.f);
    else if (T.type === 'take') ok = T.f === T.rmF || T.f === 'step' ? await tapCard(page, 'rm') : await tapCard(page, T.f);
    else if (T.type === 'snack') { ok = await tapCard(page, 'snack'); if (ok) snacks++; }
    else if (T.type === 'play') {
      ok = await tapCard(page, 'play');
      if (ok) {
        plays++; await sleep(300);
        const toy = (await page.evaluate(() => __qa.state())).play, wand = toy && toy.toy === 'wand';
        if (wand) {   // hold and wiggle left-right
          await H.touch(page, 'touchStart', 60, 520); let x = 60, dir = 1;
          for (let i = 0; i < 80; i++) { x += dir * 90; if (x >= 330 || x <= 60) dir = -dir; await H.touch(page, 'touchMove', x, 520 + (i % 3) * 4); if (i === 6) await page.screenshot({ path: path.join(OUT, 'touch-play.png') }); if (i % 2 === 1 && !(await page.evaluate(() => !!__qa.st.play))) break; }
          await H.touch(page, 'touchEnd');
        } else {   // flick up
          for (let i = 0; i < 40 && (await page.evaluate(() => !!__qa.st.play)); i++) { await H.drag(page, 195, 600, 195, 420, 3, 10); if (i === 2) await page.screenshot({ path: path.join(OUT, 'touch-play.png') }); }
        }
        ok = !!(await page.evaluate(c => __qa.st.heart[c].play, T.cat));
      }
    }
    trace('ok', ok);
    if (ok) { taps++; if (n++ === 0) await page.screenshot({ path: path.join(OUT, 'touch-build.png') }); }
    else await steer(page, s.p.x, s.p.z + 0.8, 0.3, 1500);   // not on the spot: nudge and retry
  }
  maxIdle = Math.max(maxIdle, Date.now() - lastChange);
  const s = await page.evaluate(() => __qa.state()); const L = await page.evaluate(() => __qa.feel());
  await page.screenshot({ path: path.join(OUT, 'touch-end.png') });
  const lat = t => L.filter(f => f.type === t).map(f => f.lat);
  const first = s.stats.cats[0];
  check('T1', `실제 터치(조이스틱·지나가며 줍기·제자리 카드 탭·HUD 일꾼 버튼)만으로 고양이 ${CATS}마리를 이사시킨다`, s.housed >= CATS, `고양이 ${s.housed}, 카드 탭 ${taps}번, 일꾼 ${assigns}, 놀이 ${plays}, 간식 ${snacks}, 게임 시간 ${Math.round(s.t)}초, 실제 ${Math.round((Date.now() - t0) / 1000)}초`);
  check('T2', '첫 고양이는 게임 시간 60초 안에 온다', !!first && first[1] <= 60, first ? `${first[0]} ${first[1]}초` : 'none');
  check('T3', '멈춰 버린 구간 없음 (상태 변화 없이 30초 이상 없음, SwiftShader 실시간 기준)', maxIdle < 30000, `최대 ${(maxIdle / 1000).toFixed(1)}초`);
  const all = ['stick', 'place', 'craft', 'stop', 'pick', 'take', 'assign', 'snack', 'play', 'workers'].flatMap(lat);
  check('T4', '반응: 조이스틱 누름, 줍기, 멈춤, 카드 탭이 모두 100ms 안에 화면 반응', all.length > 10 && Math.max(...all) < 100, `${all.length}번, 최대 ${Math.max(...all).toFixed(1)}ms`);
  check('T5', '콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
