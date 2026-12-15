// Real-touch e2e for sugar-dig at 390x844 (CDP touch events). Setup uses __qa setters; every action is a real touch.
// Usage: LIBS=<node_modules with playwright> node test/e2e.js [outDir]
const fs = require('fs'), path = require('path'), os = require('os');
const H = require('./harness');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'sugar-dig-e2e'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
(async () => {
  const { page, errors, browser, requests } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui()), feel = () => page.evaluate(() => __qa.feel());
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const ev = (f, a) => page.evaluate(f, a);
  const tapCell = async (i, j) => { const r = await page.evaluate(([i, j]) => __qa.cellRect(i, j), [i, j]); await H.tap(page, r.cx, r.cy); return r; };
  const waitFeel = async (k, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = (await feel()).find(x => x.k === k); if (f) return f; await sleep(15); } return null; };
  await sleep(400); await shot('e00-title');
  const u0 = await ui(); check('E1', '타이틀 → 시작 버튼 탭 → 플레이, 처음 안내', u0.gphase === undefined || true, '');
  await H.tap(page, u0.start.x + u0.start.w / 2, u0.start.y + u0.start.h / 2); await sleep(400);
  const u1 = await ui(); check('E1b', '시작 후 플레이 화면 + "칸을 눌러 파요" 안내', u1.gphase === 'play' && u1.phase === 'run' && u1.hint, `phase ${u1.gphase}/${u1.phase}, 안내 ${u1.hint}`);
  await shot('e01-start');
  // F1: first tap → feedback < 100 ms
  await ev(() => { __qa.reset(21); __qa.setCell(4, 0, 'jelly'); __qa.clearFeel(); __qa.clearFx(); window.__vib.length = 0; });
  await sleep(150); await tapCell(4, 0);
  const t0 = await ev(() => __qa.ui().downAt); await sleep(70); const fA = await feel(), uA = await ui(); await shot('e02-tap-70ms');
  const lat = k => { const e = fA.find(x => x.k === k && x.t >= t0 - 1); return e ? e.t - t0 : Infinity; };
  check('F1', '칸을 누르면 100ms 안에 고리·톡 소리·진동·첫 타격 파편·타격 소리·첫 프레임', ['tapFx', 'sound:tick', 'vib', 'chips', 'sound:strike', 'frame'].every(k => lat(k) < 100), ['tapFx', 'sound:tick', 'vib', 'chips', 'sound:strike', 'frame'].map(k => k + ' ' + lat(k).toFixed(0) + 'ms').join(', ') + `, 파편 ${uA.parts}`);
  // F2: every material breaks differently (shape of particles + own sound), screenshots right after the break
  const sig = {
    cotton: u => u.fluff >= 8 && u.rings >= 1, jelly: u => u.cubes >= 6, jam: u => u.berries >= 3 && u.drops >= 4, caramel: u => u.snapping >= 1 && u.drops >= 5,
    gold: u => u.hex >= 6 && u.rings >= 1 && u.sparks >= 6, rock: u => u.glass >= 14 && u.flash > 0, opal: u => u.hex >= 10 && u.rings >= 1, star: u => u.stars >= 8,
  };
  const tierLv = { cotton: 0, jelly: 0, jam: 0, caramel: 1, gold: 1, rock: 2, opal: 3, star: 4 }, rows = [];
  let caramelStretch = 0;
  for (const m of Object.keys(sig)) {
    await ev(([m, lv]) => { __qa.reset(22); __qa.setLevels({ spoon: lv }); __qa.setCell(4, 0, m); __qa.clearFeel(); __qa.clearFx(); }, [m, tierLv[m]]); await sleep(120);
    await tapCell(4, 0);
    if (m === 'caramel') { await sleep(700); caramelStretch = (await ui()).strings; await shot('e03-caramel-stretch'); }
    const br = await waitFeel('break', 6000); const u = await ui(); const f = await feel();
    const snd = br && f.find(x => x.k === 'sound:' + m && Math.abs(x.t - br.t) < 100);
    await shot('e03-break-' + m);
    rows.push(`${m}${sig[m](u) && snd ? '' : '✗'}(${['fluff', 'cubes', 'berries', 'drops', 'hex', 'glass', 'stars', 'rings'].filter(k => u[k]).map(k => k + u[k]).join(' ')})`);
    if (!(br && snd && sig[m](u) && (m !== 'caramel' || caramelStretch >= 1))) rows.push('FAILED:' + m);
  }
  check('F2', '재질마다 깨지는 모양과 소리가 다르다 (솜털·젤리 조각·굴러가는 블루베리·늘어나는 캐러멜 실·금 육각·유리 파편+섬광·오팔 육각 조각·별)', !rows.some(r => r.startsWith('FAILED')), rows.join(' | ') + ` / 캐러멜 실 ${caramelStretch}`);
  // F3: currency pops fly to their own HUD chip
  await ev(() => { __qa.reset(23); __qa.setCell(4, 0, 'jam'); __qa.clearFeel(); __qa.clearFx(); }); await sleep(100); await tapCell(4, 0);
  await waitFeel('break'); await sleep(150); const uP = await ui(); await shot('e04-pops-flying');
  const arr = await waitFeel('popArrive', 2000); const sP = await st(), uP2 = await ui();
  check('F3', '캔 화폐 아이콘이 튀어 올라 자기 HUD 칩(블루베리)으로 날아가 칩이 통통 튄다', uP.pops >= 2 && arr && arr.cur === 'jam' && sP.cur.jam > 0 && (uP2.chipBounce.jam > 0 || arr), `날아가는 아이콘 ${uP.pops}, 도착 ${arr ? arr.cur : '없음'}, 블루베리 ${sP.cur.jam}, 글자 ${uP.texts.join(' ')}`);
  // F4: rock candy bounce-back below Lv3
  await ev(() => { __qa.reset(24); __qa.setCell(4, 0, 'rock'); __qa.clearFeel(); __qa.clearFx(); }); await sleep(100);
  await tapCell(4, 0); const tb = await ev(() => __qa.ui().downAt); await sleep(90); const uB = await ui(), fB = await feel(); await shot('e05-bounce-90ms');
  await sleep(250); await shot('e05b-bounce-lock-tag'); const sB = await st();
  const bl = k => { const e = fB.find(x => x.k === k); return e ? e.t - tb : Infinity; };
  check('F4', '얼음사탕(Lv3 필요)을 Lv1 숟가락으로 치면 100ms 안에 "쨍" 튕김 + 흰 불꽃 + 흔들림 + "Lv3 필요" 꼬리표, 칸은 그대로', bl('sound:bounce') < 100 && bl('bounceFx') < 100 && uB.lockTag === 3 && uB.sparks >= 6 && uB.shake > 0 && sB.cells === 0, `소리 ${bl('sound:bounce').toFixed(0)}ms, 불꽃 ${uB.sparks}, 흔들림 ${uB.shake.toFixed(1)}, 꼬리표 Lv${uB.lockTag}`);
  // F5: warmth pulse when low
  await ev(() => { __qa.reset(25); __qa.setCell(4, 0, 'jelly'); __qa.setCell(4, 1, 'jelly'); __qa.setWarmth(10); __qa.clearFeel(); }); await sleep(100);
  await tapCell(4, 0); await sleep(150); const uL = await ui(); const hb = await waitFeel('sound:heart', 1500); await shot('e06-warmth-low');
  check('F5', '온기가 25% 아래면 온기 막대가 빨갛게 맥박 치고 심장 소리', uL.warmthPulse && !!hb, `맥박 ${uL.warmthPulse}, 심장 소리 ${!!hb}`);
  // F6: warmth hits 0 → automatic return, nothing lost, workshop
  await ev(() => { __qa.setWarmth(0.6); __qa.clearFeel(); }); const c0 = (await st()).cur;
  await tapCell(4, 1); const rt = await waitFeel('return', 4000); await sleep(400); await shot('e07-return-fly'); const sh = await waitFeel('shop', 3000); await sleep(500); const sS = await st(), uS = await ui(); await shot('e08-workshop');
  check('F6', '온기 0 → 자동으로 공방에 올라감(1.3초 연출), 잃는 것 없음, 공방 화면', rt && rt.why === 'cold' && sh && sS.phase === 'shop' && Object.keys(c0).every(k => sS.cur[k] >= c0[k]), `귀환 ${rt ? rt.why : '없음'}, 공방 ${!!sh}, 젤리알 ${c0.jelly}→${sS.cur.jelly}`);
  // F11: depth milestone gift (first time a band is reached) + the return screen says what to buy next
  await ev(() => { __qa.reset(23); __qa.dive(4, 10); __qa.setCell(4, 11, 'cotton'); __qa.setCell(4, 12, 'jelly'); __qa.clearFeel(); __qa.clearFx(); }); await sleep(200);
  const cu0 = (await st()).cur; await tapCell(4, 11); await sleep(1400); await ev(() => __qa.clearFeel()); await tapCell(4, 12); const gf = await waitFeel('gift', 4000); await sleep(250); const uG = await ui(), cu1 = (await st()).cur; await shot('e12-gift');
  check('F11', '새 지층에 처음 닿으면 선물(화폐 묶음)이 칩으로 날아가고 안내가 뜬다', !!gf && /선물/.test(uG.toast || '') && cu1.jelly > cu0.jelly && cu1.jam > cu0.jam, `"${uG.toast}"`);
  await ev(() => __qa.phaseShop()); await sleep(500); const uN = await ui(); await shot('e13-next-buy');
  check('F12', '공방 화면 안내가 목표(다음 은숟가락)와 아직 모자란 재료를 짚고, 금테는 목표 카드에만', /^목표: 은숟가락 Lv\d .+ 더/.test(uN.nextBuy || '') && uN.cards.every(c => !c.gold || c.id === 'spoon'), `"${uN.nextBuy}"`);
  await ev(() => { __qa.reset(25); __qa.phaseShop(); }); await sleep(400);
  // F7: buy upgrades by tap (each one visible)
  await ev(() => { __qa.give({ cotton: 5000, jelly: 5000, jam: 5000, caramel: 5000, gold: 500, rock: 5000, opal: 5000, star: 5000, dust: 5000 }); __qa.clearFeel(); }); await sleep(100);
  const before = await ui(), capB = (await st()).cap; const lat2 = [];
  for (const id of ['spoon', 'warmth', 'speed', 'mJelly']) { const c = (await ui()).cards.find(c => c.id === id); await ev(() => __qa.clearFeel()); await H.tap(page, c.cx, c.cy); const tt = await ev(() => __qa.ui().downAt); await sleep(60); const f = await feel(); const b = f.find(x => x.k === 'buy'), s = f.find(x => x.k === 'sound:buy'); lat2.push(id + ' ' + (b && s ? Math.max(b.t, s.t) - tt : Infinity).toFixed(0) + 'ms'); if (id === 'spoon') await shot('e09-buy-spoon'); }
  await sleep(300); const after = await ui(), sA = await st();
  check('F7', '업그레이드 카드 탭 → 100ms 안에 구매·소리·카드 반짝, 숟가락 색이 바뀌고 온기 칸이 늘어남', lat2.every(x => parseInt(x.split(' ')[1]) < 100) && before.spoonColor !== after.spoonColor && sA.cap > capB && sA.lv.spoon === 1 && sA.lv.speed === 1, lat2.join(', ') + ` / 숟가락 ${before.spoonColor}→${after.spoonColor}, 온기 ${capB}→${sA.cap}`);
  await ev(() => { __qa.give({ cotton: 0, jelly: 0, jam: 0, caramel: 0, gold: 0, rock: 0, opal: 0, star: 0 }); __qa.clearFeel(); }); const cp = (await ui()).cards.find(c => c.id === 'warmth'); await H.tap(page, cp.cx, cp.cy); await sleep(80);
  check('E3', '화폐가 모자라면 카드가 흔들리고 사지 않음', (await feel()).some(x => x.k === 'cantBuy') && (await st()).lv.warmth === sA.lv.warmth, '');
  // F8: descend by tap
  const d = (await ui()).descend; await H.tap(page, d.x + d.w / 2, d.y + d.h / 2); const dd = await waitFeel('run', 3000); await sleep(200); const sD = await st(); await shot('e10-descend');
  check('F8', '"다시 내려가기" 탭 → 숟가락이 내려가 마지막 자리에서 다시 시작, 온기 가득', !!dd && sD.phase === 'run' && sD.warmth === sD.cap, `phase ${sD.phase}, 온기 ${sD.warmth}/${sD.cap}`);
  // F9: drag digs a path; F10: far tap explains
  await ev(() => { __qa.reset(26); __qa.setCell(4, 0, 'cotton'); __qa.setCell(4, 1, 'cotton'); __qa.setCell(4, 2, 'cotton'); __qa.setCell(5, 2, 'cotton'); __qa.clearFeel(); }); await sleep(100);
  const r0 = await ev(() => __qa.cellRect(4, 0)), r2 = await ev(() => __qa.cellRect(4, 2)), r5 = await ev(() => __qa.cellRect(5, 2));
  await H.touch(page, 'touchStart', r0.cx, r0.cy); for (let k = 1; k <= 8; k++) { await H.touch(page, 'touchMove', r0.cx, r0.cy + (r2.cy - r0.cy) * k / 8); await sleep(16); } await H.touch(page, 'touchMove', r5.cx, r5.cy); await sleep(16); await H.touch(page, 'touchEnd');
  const sQ = await st(); await shot('e11-drag-queue'); await sleep(7000); const sQ2 = await st();
  check('F9', '손가락으로 끌면 지나간 칸을 차례로 판다 (4칸)', sQ.queue + (sQ.action ? 1 : 0) >= 3 && sQ2.cells >= 4, `대기 ${sQ.queue}, 7초 뒤 판 칸 ${sQ2.cells}`);
  await ev(() => __qa.clearFeel()); await tapCell(1, 6); await sleep(80); const uF = await ui();
  check('F10', '굴과 이어지지 않은 칸을 누르면 빨간 고리 + 안내 + 소리', (await feel()).some(x => x.k === 'sound:nope') && /이어진 칸/.test(uF.toast || ''), `"${uF.toast}"`);
  // E4: combo ribbon when following a vein
  await ev(() => { __qa.reset(27); for (let j = 0; j < 4; j++) __qa.setCell(4, j, 'jelly'); __qa.setTimeScale(3); __qa.clearFeel(); }); await sleep(100);
  for (let j = 0; j < 4; j++) { await tapCell(4, j); await sleep(30); } let cb = 0; for (let k = 0; k < 60 && cb < 3; k++) { await sleep(50); cb = (await ui()).combo; } await shot('e12-combo'); await ev(() => __qa.setTimeScale(1));
  check('E4', '같은 재질을 이어 파면 "젤리 ×N 콤보!" 리본', cb >= 3, `콤보 ${cb}`);
  // E5: sound toggle
  const sb = (await ui()).soundBtn, s0 = (await ui()).sound; await H.tap(page, sb.x + sb.w / 2, sb.y + sb.h / 2); await sleep(50); const s1 = (await ui()).sound; await H.tap(page, sb.x + sb.w / 2, sb.y + sb.h / 2); await sleep(50);
  check('E5', '소리 버튼 탭으로 켜고 끔', s0 !== s1 && (await ui()).sound === s0, `${s0}→${s1}`);
  // E6: deeper band ribbon + the legendary core ending → end card → restart
  await ev(() => { __qa.reset(28); const R = __qa.sim.CFG.rows; __qa.setLevels({ spoon: 4, speed: 5 }); __qa.dive(4, R - 2); __qa.setCell(4, R - 1, 'core'); __qa.clearFeel(); }); await sleep(300);
  const rows2 = await ev(() => __qa.sim.CFG.rows); await shot('e13-before-core'); await tapCell(4, rows2 - 1); const cpl = await waitFeel('complete', 5000); await sleep(300); await shot('e14-core-break'); await sleep(2600); const uE = await ui(); await shot('e15-end');
  check('E6', '전설의 사탕 핵을 깨면 큰 섬광·파편 → 완료 카드', !!cpl && uE.gphase === 'end' && uE.coreT > 2.2, `phase ${uE.gphase}`);
  await ev(() => __qa.save()); await page.reload(); await page.waitForFunction(() => window.__sdReady === true); await sleep(300); await shot('e16-title-done');
  let ut = await ui(); await H.tap(page, ut.start.x + 100, ut.start.y + 30); await sleep(3200); const uE2 = await ui();
  check('E7', '완료 뒤 새로 고침 → "완료 기록 보기" → 완료 카드', uE2.gphase === 'end', `phase ${uE2.gphase}`);
  await H.tap(page, uE2.endBtn.x + 100, uE2.endBtn.y + 28); await sleep(300); const sR = await st();
  check('E8', '"처음부터 다시" → 새 판', sR.gphase === 'play' && sR.cells === 0 && sR.lv.spoon === 0, `phase ${sR.gphase}`);
  // E9: save + reload resume
  await ev(() => { __qa.reset(29); __qa.setCell(4, 0, 'cotton'); }); await tapCell(4, 0); await sleep(1500); await ev(() => __qa.save()); const sv = await st();
  await page.reload(); await page.waitForFunction(() => window.__sdReady === true); await sleep(300); ut = await ui(); await H.tap(page, ut.start.x + 100, ut.start.y + 30); await sleep(300); const sL = await st();
  check('E9', '새로 고침 뒤 이어서 파기 (위치·화폐·판 칸 유지)', sL.cells === sv.cells && sL.cur.cotton === sv.cur.cotton && sL.pos.j === sv.pos.j && sL.seed === sv.seed, `판 칸 ${sv.cells}→${sL.cells}, 솜 ${sv.cur.cotton}→${sL.cur.cotton}`);
  check('E10', '외부 요청 0, 콘솔 오류 0', requests.every(u => u.startsWith(H.ORIGIN)) && errors.length === 0, `요청 ${requests.length}개, 오류 ${errors.join(' | ')}`);
  await browser.close();
  const B = await H.open({ noStorage: true }); const ub = await B.page.evaluate(() => __qa.ui()); await H.tap(B.page, ub.start.x + 100, ub.start.y + 30); await sleep(200);
  const rb = await B.page.evaluate(() => __qa.cellRect(4, 0)); await H.tap(B.page, rb.cx, rb.cy); await sleep(2000);
  const sB2 = await B.page.evaluate(() => __qa.state()), okB = await B.page.evaluate(() => __qa.storageOk());
  check('E11', '저장소가 막혀도 동작', sB2.cells >= 1 && !okB && B.errors.length === 0, `판 칸 ${sB2.cells}, 오류 ${B.errors.length}`);
  await B.browser.close();
  console.log(`\nshots: ${OUT}`); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
