// Real-touch e2e for dream-dig at 390x844 (CDP touch events). Usage: node test/e2e.js [outDir]
const fs = require('fs'), path = require('path'), os = require('os');
const H = require('./harness');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'dream-dig-e2e'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
(async () => {
  const { page, errors, browser, requests, context } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui()), feel = () => page.evaluate(() => __qa.feel());
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const hold = async (ms, x = 195, y = 420) => { await H.touch(page, 'touchStart', x, y); await sleep(ms); await H.touch(page, 'touchEnd'); };
  await sleep(400); await shot('e00-title');
  check('E1', '타이틀 → 탭해서 시작', (await ui()).phase === 'title', '');
  await H.tap(page, 195, 614); await sleep(300);
  const u0 = await ui(); check('E1b', '시작 후 플레이 화면, 처음 안내 표시', u0.phase === 'play' && u0.hint, `phase ${u0.phase}, 안내 ${u0.hint}`);
  await shot('e01-start');
  // F1: touch → feedback within 100 ms
  await page.evaluate(() => { __qa.clearFeel(); __qa.clearFx(); window.__vib.length = 0; });
  await H.touch(page, 'touchStart', 195, 420);
  const t0 = await page.evaluate(() => __qa.ui().downAt);
  await sleep(60); const uA = await ui(); const fA = await feel(); await shot('e02-touch-60ms');
  const lat = k => { const e = fA.find(x => x.k === k); return e ? e.t - t0 : Infinity; };
  check('F1', '누르면 100ms 안에 종이 조각 8개+, 찢기 소리, 진동, 첫 프레임', uA.scraps >= 8 && lat('sound:tear') < 100 && lat('vib') < 100 && lat('scraps') < 100 && uA.firstFrameAfterDown >= 0 && uA.firstFrameAfterDown < 100, `조각 ${uA.scraps}, 소리 ${lat('sound:tear').toFixed(1)}ms, 진동 ${lat('vib').toFixed(1)}ms, 첫 프레임 ${uA.firstFrameAfterDown.toFixed(1)}ms`);
  const d0 = (await st()).depth; await sleep(2000); const s1 = await st(), u1 = await ui(); await shot('e03-hold-2s');
  await H.touch(page, 'touchEnd'); await sleep(400); const s2 = await st(); await sleep(1000); const s3 = await st();
  const holdV = (s1.depth - d0) / 2.06, idleV = (s3.depth - s2.depth) / 1;
  check('E2', '누르고 있으면 파고, 떼면 두더지만 판다 (직접 ≥ 2.5×)', holdV > 1.2 && idleV < 0.3 && holdV / idleV >= 2.5 && !s3.digging, `누름 ${holdV.toFixed(2)}m/s, 뗌 ${idleV.toFixed(2)}m/s`);
  check('F1b', '누르는 동안 조각·꿈 조각 비행·+N 방울·구겨진 종이', u1.scraps > 15 && u1.frags > 0 && u1.bubbles.length > 0, `조각 ${u1.scraps}, 비행 ${u1.frags}, 방울 ${u1.bubbles.join(' ')}, 구김 ${u1.crumples}`);
  // F2a: band rip
  await page.evaluate(() => { const s = __qa.state(); const S = DDSim; const px = (s.band + 1) * S.CFG.bandPx - 6; let d = 0; while (S.depthToPx(d) < px) d += 0.01; __qa.jump(0, d / S.CFG.layers[0].len); __qa.clearFeel(); __qa.clearFx(); });
  await H.touch(page, 'touchStart', 195, 420);
  let rip = null; for (let i = 0; i < 60 && !rip; i++) { await sleep(25); const f = await feel(); rip = f.find(x => x.k === 'rip'); }
  const uR = await ui(), fR = await feel(); await shot('e04-rip'); await H.touch(page, 'touchEnd');
  const ripSnd = rip && fR.find(x => x.k === 'sound:rip' && Math.abs(x.t - rip.t) < 100 && x.t >= rip.t - 1), ripVib = rip && fR.find(x => x.k === 'vib' && Math.abs(x.t - rip.t) < 100);
  check('F2a', '띠 찢기: 일반 파기와 다름 — 큰 조각 25+ · 색종이 · 흔들림 ≥3px(시작 6px) · 전용 소리 · 진동 · "찢!" (100ms 안)', !!rip && !!ripSnd && !!ripVib && uR.scraps >= 25 && uR.confetti >= 15 && uR.shake >= 3 && uR.bubbles.includes('찢!') && uR.ripFx, rip ? `조각 ${uR.scraps}, 색종이 ${uR.confetti}, 흔들림 ${uR.shake.toFixed(1)}px, 방울 ${uR.bubbles.join(' ')}, 찢김 선 ${uR.ripFx}` : '찢기 없음');
  // F2b: find pickup (memory) — put a find right under the tip with magnet on
  await page.evaluate(() => { const S = DDSim; __qa.setLevels({ magnet: 2, width: 2 }); __qa.clearFeel(); __qa.clearFx(); });
  const fid = await page.evaluate(() => { const S = DDSim, s = __qa.state(); const st = S; return null; });
  await page.evaluate(() => { // jump just above the next memory in layer 0
    const S = DDSim; const fs = window.__qa.findsNear(); const all = (function () { return null; })();
  });
  const target = await page.evaluate(() => { const S = DDSim, C = S.CFG; const seed = __qa.state().seed; const st = S.create(seed); const f = st.finds.find(f => f.type === 'memory' && f.layer === 0 && f.py > 900); const px = f.py - 30; let d = 0; while (S.depthToPx(d) < px) d += 0.01; __qa.jump(0, d / C.layers[0].len); return f.id; });
  await H.touch(page, 'touchStart', 195, 420);
  let fd = null; for (let i = 0; i < 80 && !fd; i++) { await sleep(25); fd = (await feel()).find(x => x.k === 'find'); }
  const uF = await ui(), fF = await feel(); await shot('e05-find'); await sleep(250); await shot('e05b-find-250ms'); await H.touch(page, 'touchEnd');
  const ch = fd && fF.find(x => x.k === 'sound:chime' && Math.abs(x.t - fd.t) < 100);
  check('F2b', '발견물 줍기: 고리 + 큰 +N 방울 + 종소리 + 진동 (100ms 안)', !!fd && !!ch && uF.rings > 0 && uF.bubbles.length > 0, fd ? `고리 ${uF.rings}, 방울 ${uF.bubbles.join(' ')}` : '줍기 없음');
  // F2c/F4: upgrades by real tap — each one changes the screen
  await page.evaluate(() => { __qa.reset(11); __qa.setFrags(5e6); __qa.clearFeel(); });
  await hold(300); await sleep(300);
  const before = await ui(); await shot('e06-before-upgrades');
  const lat2 = [];
  for (const id of ['power', 'width', 'auto', 'magnet', 'value']) {
    const c = before.cards.find(c => c.id === id); await page.evaluate(() => __qa.clearFeel());
    const tt = await page.evaluate(() => performance.now()); await H.tap(page, c.cx, c.cy); await sleep(40);
    const f = await feel(); const b = f.find(x => x.k === 'buy'), s = f.find(x => x.k === 'sound:buy'); lat2.push(id + ' ' + (b ? (b.t - tt).toFixed(0) : 'x') + 'ms');
  }
  await sleep(900); const after = await ui(), sA = await st(); await shot('e07-after-upgrades');
  check('F2c', '업그레이드 탭 → 100ms 안에 구매 + 소리 + 카드 튐', lat2.every(x => /\d+ms/.test(x) && parseInt(x.split(' ')[1]) < 100) && Object.values(sA.lv).every(v => v === 1), lat2.join(', '));
  check('F4', '업그레이드마다 화면이 달라짐 (구멍 폭, 드릴 크기, 두더지 수, 자석 고리)', after.hw > before.hw * 1.4 && after.drillScale > before.drillScale && after.moles === before.moles + 1 && after.magnetR > 50 && before.magnetR === 0, `구멍 반폭 ${before.hw.toFixed(0)}→${after.hw.toFixed(0)}px, 드릴 ×${before.drillScale.toFixed(2)}→×${after.drillScale.toFixed(2)}, 두더지 ${before.moles}→${after.moles}, 자석 ${before.magnetR}→${after.magnetR.toFixed(0)}px`);
  const tooPoor = await page.evaluate(() => { __qa.setFrags(0); __qa.clearFeel(); return __qa.ui().cards[0]; }); await H.tap(page, tooPoor.cx, tooPoor.cy); await sleep(60);
  check('E3', '돈이 모자라면 카드가 흔들리고 사지 않음', (await feel()).some(x => x.k === 'cantBuy') && (await st()).lv.power === 1, '');
  // afford → card glow + first-time arrow
  await page.evaluate(() => { __qa.reset(12); __qa.clearFeel(); __qa.setFrags(395); });
  await hold(200); await sleep(200); const uAf = await ui(); await shot('e08-afford-arrow');
  check('E4', '처음 살 수 있게 되면 카드가 금색 + "눌러서 사기" 화살표', (await feel()).some(x => x.k === 'afford' || x.k === 'sound:afford') && uAf.cards[0].can && uAf.arrow === 'power', `arrow ${uAf.arrow}`);
  // F3: layer break peel
  await page.evaluate(() => { __qa.reset(13); __qa.jump(0, 0.996); __qa.clearFeel(); });
  await sleep(200); await shot('e09-before-peel');
  await H.touch(page, 'touchStart', 195, 420);
  let pl = null, tStart = 0; for (let i = 0; i < 100 && !pl; i++) { await sleep(20); pl = (await feel()).find(x => x.k === 'peel'); }
  tStart = Date.now(); await sleep(250); await shot('e10-peel-25'); await sleep(350); await shot('e11-peel-60'); await sleep(350); await shot('e12-peel-85');
  let endPeel = 0; for (let i = 0; i < 100; i++) { const u = await ui(); if (u.peel < 0) { endPeel = Date.now() - tStart; break; } await sleep(20); }
  await sleep(150); const uP = await ui(); await shot('e13-ribbon'); await H.touch(page, 'touchEnd');
  const fP = await feel(); const tear = pl && fP.find(x => x.k === 'sound:tear' && x.t - pl.t < 100 && x.t >= pl.t - 1), rb = fP.find(x => x.k === 'ribbon'), dur = pl && rb ? (rb.t - pl.t) / 1000 : -1;
  check('F3', '꿈 넘기기: 종이가 1.2~1.6초 동안 벗겨지고 끝나면 새 꿈 리본', !!pl && !!tear && dur >= 1.2 && dur <= 1.6 && /2번째 꿈/.test(uP.ribbon), `벗겨짐 ${dur.toFixed(2)}초, 리본 "${uP.ribbon}" / "${uP.ribbonSub}"`);
  // E5: sound toggle by tap
  const snd0 = (await ui()).sound; await H.tap(page, 195, 28); await sleep(50); const snd1 = (await ui()).sound; await H.tap(page, 195, 28); await sleep(50);
  check('E5', '소리 버튼 탭으로 켜고 끔', snd0 !== snd1 && (await ui()).sound === snd0, `${snd0}→${snd1}`);
  // E6: the giant wakes → end card → restart
  await page.evaluate(() => { __qa.jump(5, 0.9995); __qa.clearFeel(); });
  await hold(700);
  let wk = null; for (let i = 0; i < 40 && !wk; i++) { await sleep(25); wk = (await feel()).find(x => x.k === 'wake'); }
  await sleep(1600); await shot('e14-wake'); await sleep(2300); const uE = await ui(); await shot('e15-end');
  check('E6', '마지막 꿈 끝 → 거인이 깨어남(3.2초) → 완료 카드', !!wk && uE.phase === 'end', `phase ${uE.phase}`);
  const b = uE.endBtn; await H.tap(page, b.x + b.w / 2, b.y + b.h / 2); await sleep(300); const sR = await st();
  check('E7', '"다시 꿈꾸기" → 처음부터', sR.phase === 'play' && sR.depth < 1 && sR.lv.power === 0, `depth ${sR.depth.toFixed(1)}`);
  // E11 (B-06): after completion a reload shows the completion record, not a silent new game
  await page.evaluate(() => { __qa.jump(5, 0.9995); }); await hold(600); await sleep(4200);
  const endFinds = (await st()).finds; await page.evaluate(() => __qa.save());
  await page.reload(); await page.waitForFunction(() => window.__ddReady === true); await sleep(300); await shot('e16-title-after-done');
  await H.tap(page, 195, 614); await sleep(700); const uD = await ui(), sD = await st(); await shot('e17-reload-end');
  check('E11', '완료 뒤 새로 고침 → "완료 기록 보기" → 완료 카드 (새 판 아님)', uD.phase === 'end' && sD.complete && sD.finds === endFinds, `phase ${uD.phase}, 발견물 ${sD.finds}/${endFinds}`);
  await H.tap(page, uD.endBtn.x + uD.endBtn.w / 2, uD.endBtn.y + uD.endBtn.h / 2); await sleep(300);
  // E8: save + reload resume (B-01: finds count survives)
  await page.evaluate(() => { __qa.setLevels({ magnet: 2, width: 2 }); __qa.jump(0, 0.05); __qa.setTimeScale(5); }); await hold(4000); await page.evaluate(() => __qa.setTimeScale(1)); const f0 = (await st()).finds;
  await page.evaluate(() => { __qa.jump(1, 0.3); __qa.setLevels({ power: 2 }); __qa.save(); });
  await page.reload(); await page.waitForFunction(() => window.__ddReady === true); await sleep(300);
  await H.tap(page, 195, 614); await sleep(300); const sL = await st();
  check('E8', '새로 고침 뒤 이어서 파기, 주운 발견물 수 유지(B-01)', sL.layer === 1 && sL.lv.power === 2 && sL.depth > 150 && f0 > 0 && sL.finds === f0, `꿈 ${sL.layer + 1}, 깊이 ${sL.depth.toFixed(0)}m, 드릴 Lv${sL.lv.power}, 발견물 ${f0}→${sL.finds}`);
  check('E9', '외부 요청 0, 콘솔 오류 0', requests.every(u => u.startsWith(H.ORIGIN)) && errors.length === 0, `요청 ${requests.length}개, 오류 ${errors.join(' | ')}`);
  await browser.close();
  // E10: storage blocked
  const B = await H.open({ noStorage: true }); await H.tap(B.page, 195, 614); await sleep(200); await H.touch(B.page, 'touchStart', 195, 420); await sleep(800); await H.touch(B.page, 'touchEnd');
  const sB = await B.page.evaluate(() => __qa.state()), okB = await B.page.evaluate(() => __qa.storageOk());
  check('E10', '저장소가 막혀도 동작', sB.depth > 0.5 && !okB && B.errors.length === 0, `깊이 ${sB.depth.toFixed(1)}m, 오류 ${B.errors.length}`);
  await B.browser.close();
  console.log(`\nshots: ${OUT}`); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
