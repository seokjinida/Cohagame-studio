// End-to-end test on an emulated 390x844 touch phone (Playwright + SwiftShader).
// Every action is a real CDP touch event; __qa only sets up situations (position, levels, stock) and reads state.
// Controls: one-thumb floating joystick (drag anywhere), lift next to a sign = dig by itself, flick to grab, buttons = tap in place.
// Records before/after screenshots of each core action (D-009).
// Usage: LIBS=/path/to/node_modules node test/e2e.js [screenshotDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'mudflat-dig-shots');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });
const st = page => page.evaluate(() => __qa.state());
const ui = page => page.evaluate(() => __qa.ui());
const feel = page => page.evaluate(() => __qa.feel());
async function until(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await page.evaluate(fn, arg); if (v) return v; await sleep(40); } return null; }
async function waitFeel(page, type, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = (await feel(page)).find(e => e.type === type); if (f) return f; await sleep(20); } return null; }
const fdesc = f => f ? `lat ${f.lat.toFixed(1)}ms, fx[${[...new Set(f.fx)].join(',')}], snd[${[...new Set(f.snd)].join(',')}], vib ${f.vib.length}` : 'no event';
// nearest on-screen sign of one of the kinds (screen coords for a real tap)
async function spotOf(page, kinds, near) {
  const sp = (await page.evaluate(() => __qa.spots())).filter(s => kinds.includes(s.kind) && s.st === 'sign' && s.on && s.sy < 700);
  const p = near || (await st(page)).p; sp.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); return sp[0];
}
async function settled(page, id) {   // wait until the camera stops moving (the sign's screen position is stable)
  let prev = null; for (let i = 0; i < 40; i++) { await sleep(150); const q = (await page.evaluate(() => __qa.spots())).find(q => q.id === id); if (prev && q && Math.hypot(q.sx - prev.sx, q.sy - prev.sy) < 1.5) return q; prev = q; } return prev;
}
async function placeNear(page, kinds) {   // stand 2m shore-side of the nearest sign of these kinds and let the camera settle
  const s = (await page.evaluate(k => __qa.spots().filter(s => k.includes(s.kind) && s.st === 'sign' && s.z > 1), kinds)).sort((a, b) => a.z - b.z)[0];
  if (!s) return null; await page.evaluate(([x, z]) => __qa.setPos(x, z), [s.x, s.z - 2]);
  // wait for the camera to settle (screen position of the sign stops moving), then aim at it
  let prev = null; for (let i = 0; i < 40; i++) { await sleep(150); const q = (await page.evaluate(() => __qa.spots())).find(q => q.id === s.id); if (prev && q && Math.hypot(q.sx - prev.sx, q.sy - prev.sy) < 1.5) return q.on ? q : null; prev = q; }
  return spotOf(page, kinds, { x: s.x, z: s.z - 2 });
}

// the thumb: press at the rest point and steer the joystick toward a sign (closed loop on what is on screen), lift within 0.6 m
const AX = 195, AY = 640, JR = 46;
async function steer(page, id, ms = 12000, keepDown = false) {
  let r = null;
  for (let tries = 0; tries < 4; tries++) {   // like a person: if it slid past the sign, nudge back (gentler each time)
    await H.touch(page, 'touchStart', AX, AY); const t0 = Date.now(), lo = 0.45 / (1 + tries);
    while (Date.now() - t0 < ms) {
      r = await page.evaluate(id => { const s = __qa.state(), q = __qa.spots().find(q => q.id === id); if (!q) return null; const ps = __qa.screenOf(s.p.x, s.p.z); return { d: Math.hypot(q.x - s.p.x, q.z - s.p.z), dx: q.sx - ps.x, dy: q.sy - ps.y }; }, id);
      if (!r || r.d < 0.62) break;
      const L = Math.hypot(r.dx, r.dy) || 1, k = Math.min(1 / (1 + tries), Math.max(lo + 0.19, r.d / 1.5)); await H.touch(page, 'touchMove', AX + r.dx / L * JR * k, AY + r.dy / L * JR * k); await sleep(30);
    }
    if (keepDown) return r;
    await H.touch(page, 'touchEnd'); await sleep(250);
    const ok = await page.evaluate(id => { const s = __qa.state(); return !!s.pop || s.target === id || (s.act && s.act.spot === id) || !__qa.spots().some(q => q.id === id && q.st === 'sign'); }, id);
    if (ok || !r) return r;
  }
  return r;
}
const flickUp = page => H.drag(page, 200, 640, 204, 480, 5, 12);

(async () => {
  const meta = fs.readFileSync(path.resolve(__dirname, '../../../_common/meta.js'), 'utf8');
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  const m = html.match(/<script id="gm-meta">\n([\s\S]*?)<\/script>/);
  check('F2a', '메타 블록이 _common/meta.js와 바이트 단위로 같음', !!m && m[1] === meta, m ? `${m[1].length} / ${meta.length} bytes` : 'block missing');

  const s = await H.open({ vibrateLog: true });
  const { page, errors } = s;
  // 1. title -> real tap starts the game
  await shot(page, '00-title');
  await H.tap(page, 195, 560); await sleep(600);
  let u = await ui(page);
  check('1', '타이틀을 탭하면 시작 (HUD·뭍으로 버튼이 보임)', u.started && !u.title && u.home.vis, `started ${u.started}, title ${u.title}`);
  await sleep(1400); await shot(page, '01-start');

  // 2. joystick: press anywhere -> base + knob within 100ms; drag -> walks; the sign that will be dug gets a gold ring
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.clearFeel(); }); await sleep(700);
  let sp = (await spotOf(page, ['bajirak'])) || (await spotOf(page, ['dongjuk']));   // mud clam: more strokes to watch
  sp = await settled(page, sp.id);
  await shot(page, '02-stick-before');
  const p20 = (await st(page)).p;
  await H.touch(page, 'touchStart', AX, AY);
  const fStick = await waitFeel(page, 'stick', 1000); await sleep(60); const uJ = await ui(page); await shot(page, '02-stick-press');
  await H.touch(page, 'touchMove', AX, AY - 30); await H.touch(page, 'touchMove', AX, AY - JR);
  const fGo = await waitFeel(page, 'stickGo', 1000); await sleep(500); const uJ2 = await ui(page); await shot(page, '02-stick-drag');
  const p21 = (await st(page)).p;
  check('J1', '조이스틱: 아무 데나 누르면 100ms 안에 받침·손잡이가 보이고, 끌면 그쪽으로 걷는다 (화면 위 = 바다 쪽)', !!fStick && fStick.lat < 100 && fStick.fx.includes('joy') && uJ.joy && Math.abs(uJ.joyPos.cx - AX) < 3 && !!fGo && fGo.lat < 100 && uJ2.knob.cy < uJ2.joyPos.cy - 20 && p21.z > p20.z + 0.8,
    `누름 ${fdesc(fStick)}, 받침 (${uJ.joyPos.cx},${uJ.joyPos.cy}), 끌기 ${fdesc(fGo)}, 걸음 z ${p20.z.toFixed(2)}→${p21.z.toFixed(2)}`);
  await H.touch(page, 'touchEnd'); await sleep(300);
  // 2b. steer to the mud clam and let go next to it: the ring marks it, digging starts within 100ms of lifting the thumb
  await page.evaluate(() => __qa.clearFeel());
  await steer(page, sp.id, 12000, true); await sleep(80);
  const uAim = await ui(page), sAim = await st(page); await shot(page, '02-aim-before-release');
  await H.touch(page, 'touchEnd');
  const fDig = await waitFeel(page, 'digStart', 1500); await sleep(90); await shot(page, '02-dig-start');
  const dig = (await st(page)).act && (await st(page)).act.spot;
  check('J2', '표시 옆에서 손을 떼면 저절로 파기 시작 (100ms 안), 팔 표시에 금색 고리', !!fDig && fDig.lat < 100 && dig === sp.id && !!uAim.aim && sAim.target === sp.id && Math.hypot(uAim.aim.x - sp.x, uAim.aim.z - sp.z) < 0.01,
    `파기 시작 ${fdesc(fDig)}, 대상 ${dig}/${sp.id}, 고리 ${uAim.aim ? 'on' : 'off'}`);

  // 3. strokes by themselves: crater deepens, mud/sand flies, no tapping
  await page.evaluate(() => __qa.clearFeel());
  const d0 = (await ui(page)).craters.find(c => c.id === dig);
  await shot(page, '03-dig-before');
  await until(page, () => __qa.feel().filter(f => f.type === 'stroke').length >= 2, 4000);
  const u3 = await ui(page); await shot(page, '03-dig-after');
  const strokes = (await feel(page)).filter(f => f.type === 'stroke');
  const d1 = u3.craters.find(c => c.id === dig);
  check('F1b', '서 있으면 호미질이 저절로 이어지고 구덩이가 깊어지며 흙이 튐 (연타 없음)', strokes.length >= 2 && d1 && (!d0 || d1.depth > d0.depth) && strokes.every(f => f.fx.some(x => /burst|crater|shake/.test(x)) && f.snd.length > 0),
    `strokes ${strokes.length}, depth ${d0 ? d0.depth : 0}→${d1 && d1.depth}, fx[${[...new Set(strokes.flatMap(f => f.fx))].join(',')}], snd[${[...new Set(strokes.flatMap(f => f.snd))].join(',')}]`);
  // 3b. moving away stops the dig, the hole keeps its progress; coming back finishes it
  const prog0 = (await page.evaluate(id => __qa.spots().find(q => q.id === id), dig)).prog;
  await H.drag(page, AX, AY, AX + JR, AY, 4, 16, true); await sleep(350);
  const S3b = await st(page), prog1 = (await page.evaluate(id => __qa.spots().find(q => q.id === id), dig)).prog;
  await H.touch(page, 'touchEnd'); await sleep(200);
  check('J3', '파다가 움직이면 멈추고, 판 만큼은 그 구멍에 남는다', !(S3b.act && S3b.act.type === 'dig') && prog1 >= prog0 && prog1 > 0, `움직인 뒤 act ${S3b.act ? S3b.act.type : 'none'}, 진행 ${prog0.toFixed(2)}→${prog1.toFixed(2)}`);
  await steer(page, dig, 8000);
  const fCatch = await waitFeel(page, 'catch', 8000); await shot(page, '04-catch');
  const S4 = await st(page);
  check('3', '잡으면 생물이 바구니로 날아들고 바구니 수가 늘어남 + 새 생물 카드', !!fCatch && fCatch.fx.some(x => x.startsWith('fly:')) && fCatch.fx.includes('card') && S4.bN > 0, `${fdesc(fCatch)}, basket ${S4.bN}`);

  // 4. salt + flick: razor clam (standing on its keyhole salts it by itself; flick up anywhere pulls it out; the first time a big arrow shows how)
  await page.evaluate(() => { __qa.reset(3, 'mid', { live: true, skipEbb: true }); __qa.setSalt(4); __qa.clearFeel(); });
  sp = await placeNear(page, ['mat']);
  if (sp) {
    await steer(page, sp.id);
    const g = await until(page, () => __qa.ui().grab ? __qa.ui() : null, 8000);
    await sleep(150); const uHint = await ui(page); await shot(page, '05-grab-before');
    const m0 = (await st(page)).bask.mat;
    await H.drag(page, 120, 640, 280, 650, 5, 12);   // sideways: not a pull, nothing happens (a nudge says "up")
    await sleep(100); const side = (await st(page)).pop;
    await page.evaluate(() => __qa.clearFeel());
    await flickUp(page);
    const fFl = await waitFeel(page, 'flick', 1500), fGrab = await waitFeel(page, 'catch', 1500); await sleep(120); await shot(page, '05-grab-after');
    const S5 = await st(page);
    check('4', '맛조개: 열쇠구멍 옆에 서면 소금을 뿌려 솟고, 처음엔 큰 화살표, 위로 쓸어 올리면 잡힘 (옆으로는 안 잡힘), 100ms 안에 반응', !!g && /up/.test(uHint.flick || '') && !/small/.test(uHint.flick || '') && !!side && S5.bask.mat > m0 && S5.salt === 3 && !!fFl && fFl.lat < 100,
      `솟음 ${!!g}, 힌트 "${uHint.flick}", 옆으로 쓸기 뒤 아직 나와 있음 ${!!side}, mat ${m0}→${S5.bask.mat}, salt 4→${S5.salt}, 튕기기 ${fdesc(fFl)}`);
    // a miss costs nothing: the clam goes back down, the salt comes back, standing still tries again
    await page.evaluate(() => { __qa.reset(4, 'mid', { live: true, skipEbb: true }); __qa.setSalt(4); __qa.clearFeel(); });
    const sp2 = await placeNear(page, ['mat']);
    if (sp2) { await steer(page, sp2.id); const popped = await until(page, () => !!__qa.state().pop, 8000); const salt0 = (await st(page)).salt; await page.evaluate(() => __qa.setTimeScale(3));
      const esc = await waitFeel(page, 'escape', 15000); await page.evaluate(() => __qa.setTimeScale(1)); await sleep(200); const S5b = await st(page);
      const uh = await ui(page);
      check('4b', '놓쳐도 벌이 없다: 맛조개는 다시 들어가고 소금은 돌려받고, 서 있으면 다시 뿌린다', !!popped && !!esc && S5b.salt + (S5b.act && S5b.act.type === 'salt' ? 1 : 0) + (S5b.pop ? 1 : 0) >= salt0 + 1 && esc.vib.every(v => (Array.isArray(v) ? Math.max(...v) : v) <= 20), `솟음 ${!!popped}, 소금 ${salt0}→${S5b.salt}(+진행 중), ${fdesc(esc)}`); }
    else check('4b', '놓쳐도 벌이 없다', false, 'no second razor sign');
  } else check('4', '맛조개: 소금 뿌림 → 솟음 → 잡기', false, 'no razor sign on screen');

  // 5. locked: crab without a rake
  await page.evaluate(() => { __qa.reset(3, 'mid', { live: true, skipEbb: true }); __qa.setLv({ rake: 0 }); __qa.clearFeel(); });
  sp = await placeNear(page, ['crab']);
  if (sp) {
    await steer(page, sp.id);
    const fL = await waitFeel(page, 'locked', 15000); await sleep(150); await shot(page, '06-locked');
    const u5 = await ui(page);
    const lt = await page.evaluate(() => [...document.querySelectorAll('.wl.msg')].map(e => e.textContent).join(' | '));
    check('5', '도구가 없으면 표시 앞에서 멈추고 안내 (갈퀴) + 소리·진동', !!fL && /갈퀴/.test(lt) && fL.snd.length > 0 && fL.vib.length > 0, `${fdesc(fL)}, "${lt}"`);
  } else check('5', '도구가 없으면 안내', false, 'no crab sign on screen');

  // 6. basket full
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.st.bN = 15; __qa.st.bask.dongjuk = 15; __qa.clearFeel(); }); await sleep(600);
  sp = await spotOf(page, ['dongjuk', 'bajirak']); sp = await settled(page, sp.id);
  await steer(page, sp.id);
  const fFull = await waitFeel(page, 'full', 8000); await sleep(150); await shot(page, '07-full');
  const u6 = await ui(page);
  check('6', '바구니가 가득이면 파지 않고 "뭍으로" 안내, 버튼 강조', !!fFull && u6.homeCan, `${fdesc(fFull)}, tip "${u6.tip}", homeCan ${u6.homeCan}`);

  // 7. tide: warning then swept back, nothing lost, shop opens
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.st.bN = 3; __qa.st.bask.bajirak = 3; __qa.setPos(0, 9); __qa.setTimeScale(3); __qa.clearFeel(); });   // SwiftShader runs the sim slower than real time
  await page.evaluate(() => __qa.setTT(__qa.sim.CFG.tide.still + (__qa.st.low - 13.5) / __qa.sim.CFG.tide.speed));
  const fWarn = await waitFeel(page, 'warn', 8000); await sleep(200); await shot(page, '08-warn');
  const u7 = await ui(page);
  const fSw = await waitFeel(page, 'swept', 10000); await sleep(300); await shot(page, '09-swept');
  const shop = await until(page, () => __qa.ui().shopOpen, 15000); await sleep(500); await shot(page, '10-shop');
  const S7 = await st(page); await page.evaluate(() => __qa.setTimeScale(1));
  check('7', '물 경고(파도 소리·HUD) → 물에 닿으면 밀려남 → 뭍에서 좌판, 잡은 것 그대로', !!fWarn && fWarn.snd.length > 0 && u7.warn && !!fSw && shop && S7.store.bajirak >= 3, `warn ${fdesc(fWarn)}, hud ${u7.warn}, swept ${!!fSw}, shop ${!!shop}, 창고 바지락 ${S7.store.bajirak}`);

  // 8. shop: real tap buys, looks change on the player
  await page.evaluate(() => { __qa.reset(2, 'rich', { live: true, skipEbb: true }); __qa.setPos(0, 2); __qa.clearFeel(); }); await sleep(300);
  const hb = (await ui(page)).home; await H.tap(page, hb.cx, hb.cy);
  await until(page, () => __qa.ui().shopOpen, 8000); await sleep(600);
  let u8 = await ui(page); const look0 = u8.looks; await shot(page, '11-shop-before');
  for (const id of ['basket', 'boots', 'salt', 'hoe']) { const c = (await ui(page)).cards.find(c => c.id === id); if (c) { await H.tap(page, c.cx, c.cy); await sleep(250); } }
  const fBuy = (await feel(page)).find(f => f.type === 'buy');
  await page.evaluate(() => { document.querySelector('#shop') && (document.querySelector('#shop').style.opacity = 1); }); await sleep(400);
  u8 = await ui(page); const S8 = await st(page); await shot(page, '11-shop-after');
  check('8', '좌판 카드 탭 → 도구 단계 오름 + 플레이어 모습이 바뀜 (바구니 크기·장화 색·소금통·호미)', S8.lv.basket === 1 && S8.lv.boots === 1 && S8.lv.salt === 1 && S8.lv.hoe === 1 && u8.looks.basket > look0.basket && u8.looks.boot !== look0.boot && u8.looks.salt && !!fBuy && fBuy.lat < 100, `lv ${JSON.stringify(S8.lv)}, basket ${look0.basket}→${u8.looks.basket}, boot ${look0.boot}→${u8.looks.boot}, salt ${u8.looks.salt}, ${fdesc(fBuy)}`);
  // cannot buy -> shake + sound
  await page.evaluate(() => { for (const k in __qa.st.store) __qa.st.store[k] = 0; __qa.clearFeel(); }); await sleep(300);
  const cc = (await ui(page)).cards.find(c => c.id === 'rake'); await H.tap(page, cc.cx, cc.cy);
  const fNo = await waitFeel(page, 'cantBuy', 800);
  check('8b', '모자라면 카드가 흔들리고 소리·진동', !!fNo && fNo.snd.length > 0 && fNo.vib.length > 0, fdesc(fNo));
  // next tide
  const t0 = (await st(page)).tide; const bn = (await ui(page)).bNext; await H.tap(page, bn.cx, bn.cy);
  const nt = await until(page, t => __qa.state().tide === t + 1 && !__qa.ui().shopOpen, 5000, t0); await sleep(1700); await shot(page, '12-next-tide');
  check('9', '"다음 물때 ▶" → 물이 더 멀리 빠지고 새 표시', !!nt && (await st(page)).low > 17, `tide ${t0}→${(await st(page)).tide}, low ${(await st(page)).low}`);

  // 10. golden clam ending
  await page.evaluate(() => { __qa.reset(5, 'sari', { live: true, skipEbb: true }); __qa.setLv({ boots: 6 }); __qa.setTimeScale(2); __qa.clearFeel(); });
  sp = await placeNear(page, ['golden']);
  if (sp) {
    await shot(page, '13-golden-before');
    await steer(page, sp.id);   // then just stand there: 16 strokes of work, no tapping
    const done = await until(page, () => __qa.ui().done, 15000); await shot(page, '14-done');
    const u10 = await ui(page);
    check('10', '사리에 황금 백합을 캐면 완료 화면 (시간·물때·잡은 수)', !!done && /걸린 시간/.test(await page.textContent('#done')), `complete ${(await st(page)).complete}, done ${u10.done}`);
  } else check('10', '황금 백합 → 완료', false, 'no golden sign on screen');
  await page.evaluate(() => __qa.setTimeScale(1));

  // 11. B-10: standing on the beach, the button opens the stall without walking out first
  await page.evaluate(() => { __qa.reset(2, 'rich', { live: true, skipEbb: true }); __qa.clearFeel(); }); await sleep(500);
  const u11 = await ui(page), homeTxt = await page.textContent('#home'); await H.tap(page, u11.home.cx, u11.home.cy);
  const beachShop = await until(page, () => __qa.ui().shopOpen, 3000);
  check('11', '물때 시작 때 뭍에 서 있어도 "좌판" 버튼으로 바로 좌판이 열림', !!beachShop && /좌판/.test(homeTxt), `버튼 "${homeTxt}", shop ${!!beachShop}`);
  // 12. B-05: a phone turned sideways shows the rotate overlay and the tide waits
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); }); await sleep(300);
  await page.setViewportSize({ width: 844, height: 390 }); await sleep(400);
  const t12a = (await st(page)).t; await sleep(1200); const t12b = (await st(page)).t;
  const rotVis = await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display !== 'none');
  await shot(page, '16-landscape');
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(600);
  const rotHid = await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display === 'none'), t12c = (await st(page)).t;
  check('12', '폰을 가로로 돌리면 "세로로 돌려 주세요" 화면, 그동안 물때가 멈춤, 세로로 돌아오면 이어짐', rotVis && Math.abs(t12b - t12a) < 0.05 && rotHid && t12c > t12b, `가로 안내 ${rotVis}, 가로 동안 시간 ${t12a.toFixed(2)}→${t12b.toFixed(2)}, 세로 복귀 ${rotHid}, ${t12c.toFixed(2)}`);
  // 13. B-01: a catch is saved right away; closing mid-tide keeps it
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.clearFeel(); }); await sleep(300);
  sp = await spotOf(page, ['dongjuk', 'bajirak']); sp = await settled(page, sp.id); await steer(page, sp.id);
  await waitFeel(page, 'catch', 12000); const caught = (await st(page)).bN;
  await page.reload(); await page.waitForFunction(() => window.__mdReady === true, null, { timeout: 30000 });
  const rec = await page.evaluate(() => document.getElementById('rec').textContent);
  await H.tap(page, 195, 560); await sleep(500);
  const S13 = await st(page), kept = Object.values(S13.store).reduce((a, b) => a + b, 0);
  check('13', '물때 도중에 닫았다 열어도 잡은 것이 창고에 남음 (잡을 때마다 저장)', caught > 0 && kept >= caught, `닫기 전 바구니 ${caught}, 다시 연 뒤 창고 ${kept}, 타이틀 "${rec}"`);

  // 14. buttons and the joystick never mix: a drag that starts on 뭍으로 neither moves the player nor presses it; a joystick drag that
  //     ends on the button does not press it; a tap on the button does not show the joystick; stall buttons behave the same
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.setPos(0, 3); __qa.clearFeel(); }); await sleep(600);
  const hb14 = (await ui(page)).home, p14 = (await st(page)).p;
  await H.drag(page, hb14.cx, hb14.cy, hb14.cx - 120, hb14.cy - 200, 8, 20); await sleep(300);
  const S14a = await st(page), u14a = await ui(page), f14a = await feel(page);
  const a1 = !S14a.act && Math.hypot(S14a.p.x - p14.x, S14a.p.z - p14.z) < 0.05 && !f14a.some(f => f.type === 'home' || f.type === 'stick') && !u14a.shopOpen;
  await H.drag(page, 120, 520, hb14.cx, hb14.cy, 8, 20); await sleep(300);
  const S14b = await st(page), f14b = await feel(page);
  const a2 = !f14b.some(f => f.type === 'home') && !(S14b.act && S14b.act.type === 'walk') && f14b.some(f => f.type === 'stick');
  await page.evaluate(() => __qa.clearFeel()); await H.tap(page, hb14.cx, hb14.cy); await sleep(150);
  const S14c = await st(page), u14c = await ui(page), f14c = await feel(page);
  const a3 = f14c.some(f => f.type === 'home') && !f14c.some(f => f.type === 'stick') && !u14c.joy && S14c.stick === 0 && S14c.act && S14c.act.type === 'walk';
  await until(page, () => __qa.ui().shopOpen, 8000); await sleep(500);
  const u14d = await ui(page), tide14 = (await st(page)).tide; await page.evaluate(() => __qa.clearFeel());
  await H.drag(page, u14d.bNext.cx, u14d.bNext.cy, u14d.bNext.cx, u14d.bNext.cy - 150, 6, 20); await H.drag(page, 195, 300, u14d.bOut.cx, u14d.bOut.cy, 6, 20); await sleep(300);
  const a4 = (await ui(page)).shopOpen && (await st(page)).tide === tide14;
  await H.tap(page, u14d.bOut.cx, u14d.bOut.cy); await sleep(300); const a5 = !(await ui(page)).shopOpen;
  check('14', '버튼과 조이스틱이 섞이지 않음: 버튼에서 시작한 끌기는 걷지도 누르지도 않고, 조이스틱이 버튼 위에서 끝나도 안 눌리고, 버튼 탭은 조이스틱을 안 띄움 (좌판 버튼도 같음)', a1 && a2 && a3 && a4 && a5,
    `버튼에서 끌기 ${a1}, 조이스틱→버튼 위 ${a2}, 버튼 탭 ${a3}, 좌판 버튼 끌기 무시 ${a4}, 좌판 탭 ${a5}`);

  // 15. performance and console
  const fps = (await st(page)).fps;
  check('F2b', '콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
  console.log(`info: fps(SwiftShader) ${fps}`);
  await s.browser.close();

  // 12. CDN blocked -> readable error screen, no blank page
  const b = await H.open({ blockCdn: true });
  await b.page.waitForFunction(() => !document.getElementById('err').classList.contains('hidden'), null, { timeout: 15000 }).catch(() => {});
  const errVis = await b.page.evaluate(() => !document.getElementById('err').classList.contains('hidden'));
  await shot(b.page, '15-cdn-blocked');
  check('F2c', 'three.js를 못 불러오면 다시 불러오기 화면', errVis, `err screen ${errVis}`);
  await b.browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
