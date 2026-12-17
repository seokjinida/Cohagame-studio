// Real-touch play of the opening on a 390x844 phone with the one-thumb controls: every input is a CDP touch event.
//  - walk: press anywhere and drag (floating joystick); the thumb steers toward what it sees on screen
//  - pick up: walk over items
//  - build: stop on the hideout spot named in the goal line, tap the card in place, then step away so the shy cat comes in
// __qa is used only to read what a player would see (goal line, screen positions). Screenshots go to [dir].
// Usage: LIBS=/path/to/node_modules node test/touch.js [dir] [cats=3]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'alley-cats-touch');
const CATS = +(process.argv[3] || 3);
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AX = 195, AY = 560, JR = 46;
async function steer(page, x, z, r, ms = 20000) {
  await H.touch(page, 'touchStart', AX, AY); const t0 = Date.now(); let q;
  while (Date.now() - t0 < ms) {
    q = await page.evaluate(([x, z]) => { const s = __qa.state(), a = __qa.screenOf(s.p.x, s.p.z), b = __qa.screenOf(x, z); return { d: Math.hypot(x - s.p.x, z - s.p.z), dx: b.x - a.x, dy: b.y - a.y, zmax: __qa.sim.zMax(__qa.st) }; }, [x, z]);
    if (q.d < r) break;
    const L = Math.hypot(q.dx, q.dy) || 1, k = Math.min(1, Math.max(0.5, q.d / 1.2)); await H.touch(page, 'touchMove', AX + q.dx / L * JR * k, AY + q.dy / L * JR * k); await sleep(30);
  }
  await H.touch(page, 'touchEnd'); await sleep(150); return q;
}
(async () => {
  const { browser, page, errors } = await H.open();
  await H.tap(page, 195, 500); await sleep(300);
  await page.evaluate(() => { __qa.reset(11, null, { noTips: true }); __qa.clearFeel(); });
  const t0 = Date.now(); let lastSig = '', lastChange = Date.now(), maxIdle = 0, taps = 0, n = 0;
  while (Date.now() - t0 < 480000) {
    const s = await page.evaluate(() => __qa.state());
    const sig = JSON.stringify([s.bag, s.pads.map(p => p.stack.length + (p.cat || '')), s.housed]);
    if (sig !== lastSig) { maxIdle = Math.max(maxIdle, Date.now() - lastChange); lastChange = Date.now(); lastSig = sig; }
    if (s.housed >= CATS) break;
    const g = s.goal; if (!g) { await sleep(500); continue; }
    const pad = s.pads[g.pad], P = await page.evaluate(i => { const p = __qa.st.pads[i]; return { x: p.x, z: p.z }; }, g.pad);
    const coming = s.pads.find(p => p.coming);
    if (coming) {   // a cat is on its way: step back so it is not shy
      const ci = s.pads.indexOf(coming), C = await page.evaluate(i => { const p = __qa.st.pads[i]; return { x: p.x, z: p.z }; }, ci);
      if (Math.hypot(s.p.x - C.x, s.p.z - C.z) < 3) { await steer(page, C.x * 0.1, Math.max(1, C.z + (C.z > 6 ? -3.4 : 3.4)), 0.6); } else await sleep(400);
      continue;
    }
    if (g.remove || (g.next && !Object.keys(g.miss).length)) {
      if (s.atPad !== g.pad) await steer(page, P.x - Math.sign(P.x) * 0.3, P.z - 0.3, 0.45);
      await sleep(400);
      const u = await page.evaluate(() => __qa.ui()); const id = g.remove ? 'rm' : g.next; const c = u.cards.find(c => c.id === id);
      if (c) { await H.tap(page, c.cx, c.cy); taps++; await sleep(300); if (n++ === 0) await page.screenshot({ path: path.join(OUT, 'touch-build.png') }); }
      else await steer(page, s.p.x, s.p.z + 0.8, 0.3, 1500);   // not on the spot: nudge and retry
      continue;
    }
    const items = await page.evaluate(() => __qa.items()); const want = items.filter(it => g.miss[it.kind] && it.z < s.p.z + 30);
    const zmax = await page.evaluate(() => __qa.sim.zMax(__qa.st));
    const reach = want.filter(it => it.z < zmax).sort((a, b) => Math.hypot(a.x - s.p.x, a.z - s.p.z) - Math.hypot(b.x - s.p.x, b.z - s.p.z));
    if (reach.length) await steer(page, reach[0].x, reach[0].z, 0.3); else await sleep(800);
  }
  maxIdle = Math.max(maxIdle, Date.now() - lastChange);
  const s = await page.evaluate(() => __qa.state()); const L = await page.evaluate(() => __qa.feel());
  await page.screenshot({ path: path.join(OUT, 'touch-end.png') });
  const lat = t => L.filter(f => f.type === t).map(f => f.lat);
  check('T1', `실제 터치(조이스틱·지나가며 줍기·제자리 카드 탭)만으로 고양이 ${CATS}마리를 이사시키고 대문이 열린다`, s.housed >= CATS && s.area >= 1, `고양이 ${s.housed}, 구역 ${s.area}, 카드 탭 ${taps}번, 게임 시간 ${Math.round(s.t)}초, 실제 ${Math.round((Date.now() - t0) / 1000)}초`);
  check('T2', '멈춰 버린 구간 없음 (상태 변화 없이 30초 이상 없음, SwiftShader 실시간 기준)', maxIdle < 30000, `최대 ${(maxIdle / 1000).toFixed(1)}초`);
  const all = ['stick', 'craft', 'padStop', 'pick'].flatMap(lat);
  check('T3', 'D-009 반응: 조이스틱 누름, 줍기, 아지트에 멈춤, 카드 탭이 모두 100ms 안에 화면 반응', all.length > 10 && Math.max(...all) < 100, `${all.length}번, 최대 ${Math.max(...all).toFixed(1)}ms`);
  check('T4', '콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
