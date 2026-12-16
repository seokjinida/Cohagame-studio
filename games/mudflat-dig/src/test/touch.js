// Real-touch play of the first tides on a 390x844 phone with the one-thumb controls: every input is a CDP touch event.
//  - walk: press anywhere on the flat and drag (floating joystick); the thumb steers toward a sign it can see on screen
//  - dig: lift the thumb next to the sign (digging starts by itself, no tapping)
//  - grab: when a razor clam / crab pops, flick up anywhere
//  - 뭍으로, stall cards, 갯벌로 / 다음 물때: taps in place
// __qa is used only to read what a player would see (screen positions, HUD). Screenshots go to [dir].
// Usage: LIBS=/path/to/node_modules node test/touch.js [dir] [tides]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'mudflat-dig-touch');
const TIDES = +(process.argv[3] || 2);
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }

(async () => {
  const { page, errors, browser } = await H.open({ vibrateLog: true });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await H.tap(page, 195, 560); await sleep(300);
  await page.evaluate(() => __qa.setTimeScale(1.5));   // SwiftShader renders slowly; keep the tide pace close to a real phone
  const t0 = Date.now(); let n = 0, lastShot = 0, taps = 0, drags = 0, flicks = 0, buys = 0, maxIdle = 0, lastProg = Date.now(), lastSig = '';
  let down = false, tgt = null, steerT = 0; const AX = 195, AY = 640, R = 46;   // where the thumb rests
  const lift = async () => { if (down) { await H.touch(page, 'touchEnd'); down = false; } };
  while (Date.now() - t0 < 8 * 60e3) {
    const s = await page.evaluate(() => __qa.state()), u = await page.evaluate(() => __qa.ui());
    const sig = `${s.bN}|${Object.values(s.store).join(',')}|${s.tide}|${JSON.stringify(s.lv)}|${s.p.x.toFixed(1)},${s.p.z.toFixed(1)}|${u.shopOpen}|${s.act && s.act.type}`;
    if (sig !== lastSig) { lastSig = sig; lastProg = Date.now(); } maxIdle = Math.max(maxIdle, Date.now() - lastProg);
    if (Date.now() - lastShot > 15000) { lastShot = Date.now(); await page.screenshot({ path: path.join(OUT, `t${String(n++).padStart(2, '0')}-${u.shopOpen ? 'shop' : 'flat'}.png`) }); }
    if (u.shopOpen) {
      await lift(); tgt = null;
      if (s.tide > TIDES) break;
      const c = u.cards.find(c => c.can && c.goal) || u.cards.find(c => c.can);
      if (c) { await H.tap(page, c.cx, c.cy); buys++; taps++; await sleep(500); continue; }
      await sleep(600);
      if (s.tideOver || s.water < 3) { if (s.tide >= TIDES) break; await H.tap(page, u.bNext.cx, u.bNext.cy); }
      else await H.tap(page, u.bOut.cx, u.bOut.cy);
      taps++; await sleep(1200); continue;
    }
    if (s.phase !== 'flat') { await sleep(200); continue; }
    if (s.pop) { await lift(); await H.drag(page, 200, 620, 205, 470, 5, 12); flicks++; await sleep(250); tgt = null; continue; }   // flick up anywhere
    if (s.act && s.act.type !== 'walk' || s.swept) { await lift(); await sleep(200); continue; }   // digging by itself
    const home = s.bN >= s.cap || u.warn || s.water - s.p.z < 6;
    if (home) { await lift(); tgt = null; if (!(s.act && s.act.type === 'walk')) { await H.tap(page, u.home.cx, u.home.cy); taps++; } await sleep(400); continue; }
    if (s.act && s.act.type === 'walk') { await sleep(250); continue; }
    const spots = await page.evaluate(() => __qa.spots());
    if (tgt && !spots.some(q => q.id === tgt && q.st === 'sign')) tgt = null;
    if (!tgt) {
      // choose a sign on screen: needed > known, nearest first; skip locked ones
      const sp = spots.filter(q => q.st === 'sign' && q.on && q.ok && (q.kind !== 'mat' || s.salt > 0) && q.z < s.water - 3);
      const need = s.goal && s.goal.id !== 'golden' ? await page.evaluate(id => __qa.sim.missing(__qa.st, id, true), s.goal.id) : {};
      sp.sort((a, b) => ((need[a.kind] ? 0 : 6) + Math.hypot(a.x - s.p.x, a.z - s.p.z)) - ((need[b.kind] ? 0 : 6) + Math.hypot(b.x - s.p.x, b.z - s.p.z)));
      if (sp[0]) { tgt = sp[0].id; steerT = Date.now(); }
      else { if (!down) { await H.touch(page, 'touchStart', AX, AY); down = true; drags++; } await H.touch(page, 'touchMove', AX, AY - R); await sleep(300); continue; }   // walk seaward
    }
    const q = spots.find(q => q.id === tgt), d = Math.hypot(q.x - s.p.x, q.z - s.p.z);
    if (d < 0.6 || Date.now() - steerT > 12000) { await lift(); if (Date.now() - steerT > 12000) tgt = null; await sleep(300); continue; }   // next to it: let go and it digs
    const ps = await page.evaluate(p => __qa.screenOf(p.x, p.z), s.p);
    let dx = q.sx - ps.x, dy = q.sy - ps.y; const L = Math.hypot(dx, dy) || 1, k = Math.min(1, Math.max(0.45, d / 1.5));
    if (!down) { await H.touch(page, 'touchStart', AX, AY); down = true; drags++; }
    await H.touch(page, 'touchMove', AX + dx / L * R * k, AY + dy / L * R * k);
    await sleep(60);
  }
  await lift();
  const s = await page.evaluate(() => __qa.state());
  await page.screenshot({ path: path.join(OUT, 'end.png') });
  const feel = await page.evaluate(() => __qa.feel());
  const kinds = Object.keys(s.found).length, bought = Object.values(s.lv).reduce((a, b) => a + b, 0);
  check('T1', `실제 터치(조이스틱·손 떼기·튕기기·탭)로 ${TIDES}물까지 플레이: 2종 이상 잡고 도구 1개 이상 삼`, kinds >= 2 && bought >= 1, `물때 ${s.tide}, 발견 ${kinds}종, 도구 단계 합 ${bought}, 끌기 ${drags}번, 튕기기 ${flicks}번, 버튼 탭 ${taps}번, 실제 ${((Date.now() - t0) / 1000).toFixed(0)}초`);
  check('T2', '멈춰 버린 구간 없음 (상태 변화 없이 20초 이상 없음)', maxIdle < 20000, `최대 ${(maxIdle / 1000).toFixed(1)}초`);
  const lat = ty => feel.filter(f => f.type === ty).map(f => f.lat), mx = a => a.length ? Math.max(...a).toFixed(0) : '-';
  const L = { stick: lat('stick'), digStart: lat('digStart'), flick: lat('flick') };
  check('T4', 'D-009 반응: 조이스틱 누름, 손 떼고 파기 시작, 튕기기 모두 100ms 안에 화면 반응', L.stick.length && L.digStart.length && L.stick.every(x => x < 100) && L.digStart.every(x => x < 100) && L.flick.every(x => x < 100),
    `조이스틱 ${L.stick.length}번 최대 ${mx(L.stick)}ms, 파기 시작 ${L.digStart.length}번 최대 ${mx(L.digStart)}ms, 튕기기 ${L.flick.length}번 최대 ${mx(L.flick)}ms (참고: 손가락→핸들러 대기 중앙값 ${(q => q.length ? q.sort((a, b) => a - b)[q.length >> 1].toFixed(0) : '-')(feel.filter(f => f.q != null).map(f => f.q))}ms, SwiftShader 렌더 부하 포함)`);
  check('T3', '콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
