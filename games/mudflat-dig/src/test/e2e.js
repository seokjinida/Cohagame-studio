// End-to-end test on an emulated 390x844 touch phone (Playwright + SwiftShader).
// Every action is a real CDP touch event; __qa only sets up situations (position, levels, stock) and reads state.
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

  // 2. tap a sign -> ripple/sound/vibration within 100ms, walks there and digs
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.clearFeel(); }); await sleep(700);
  let sp = (await spotOf(page, ['bajirak'])) || (await spotOf(page, ['dongjuk']));   // mud clam: more strokes to watch
  sp = await settled(page, sp.id);
  await shot(page, '02-tap-before');
  await H.tap(page, sp.sx, sp.sy);
  let fTap = await waitFeel(page, 'tap', 1000), fOrd = await waitFeel(page, 'order', 500);
  await sleep(90); await shot(page, '02-tap-after');
  check('F1a', '표시 탭: 100ms 안에 물결 고리 + 소리 + 진동, 걸어가기 시작', !!fTap && fTap.lat < 100 && fTap.fx.includes('ripple') && fTap.snd.length > 0 && fTap.vib.length > 0 && !!fOrd, fdesc(fTap) + `, order ${!!fOrd}`);
  const dig = await until(page, () => { const a = __qa.state().act; return a && a.type === 'dig' ? a.spot : null; }, 8000);
  check('2', '도착하면 자동으로 파기 시작', !!dig, `spot ${dig}`);

  // 3. strokes: crater deepens, mud/sand flies; extra taps add strokes
  await page.evaluate(() => __qa.clearFeel());
  const d0 = (await ui(page)).craters.find(c => c.id === dig);
  await shot(page, '03-dig-before');
  const ds = (await page.evaluate(() => { const a = __qa.state().act; return __qa.spots().find(q => a && q.id === a.spot); })) || { sx: 195, sy: 420 };   // tap the hole being dug (another sign would retarget)
  for (let i = 0; i < 5 && (await st(page)).act && (await st(page)).act.type === 'dig'; i++) { await H.tap(page, ds.sx, ds.sy); await sleep(170); }
  const u3 = await ui(page); await shot(page, '03-dig-after');
  const strokes = (await feel(page)).filter(f => f.type === 'stroke'), fast = strokes.filter(f => f.lat > 0);
  const d1 = u3.craters.find(c => c.id === dig);
  check('F1b', '호미질마다 구덩이가 깊어지고 흙이 튐 (연타로 호미질 추가)', strokes.length >= 2 && d1 && (!d0 || d1.depth > d0.depth) && strokes.every(f => f.fx.some(x => /burst|crater|shake/.test(x)) && f.snd.length > 0) && fast.length >= 1 && fast.every(f => f.lat < 100), `strokes ${strokes.length} (탭으로 ${fast.length}, 최대 지연 ${Math.max(0, ...fast.map(f => f.lat)).toFixed(1)}ms), depth ${d0 ? d0.depth : 0}→${d1 && d1.depth}, fx[${[...new Set(strokes.flatMap(f => f.fx))].join(',')}]`);
  const fCatch = await waitFeel(page, 'catch', 6000); await shot(page, '04-catch');
  const S4 = await st(page);
  check('3', '잡으면 생물이 바구니로 날아들고 바구니 수가 늘어남 + 새 생물 카드', !!fCatch && fCatch.fx.some(x => x.startsWith('fly:')) && fCatch.fx.includes('card') && S4.bN > 0, `${fdesc(fCatch)}, basket ${S4.bN}`);

  // 4. salt + grab: razor clam
  await page.evaluate(() => { __qa.reset(3, 'mid', { live: true, skipEbb: true }); __qa.setSalt(4); __qa.clearFeel(); });
  sp = await placeNear(page, ['mat']);
  if (sp) {
    await H.tap(page, sp.sx, sp.sy);
    const g = await until(page, () => __qa.ui().grab ? __qa.ui().grabPos : null, 8000);
    await shot(page, '05-grab-before');
    const m0 = (await st(page)).bask.mat;
    if (g) { await H.tap(page, g.cx, g.cy); }
    const fGrab = await waitFeel(page, 'catch', 1500); await sleep(120); await shot(page, '05-grab-after');
    const S5 = await st(page);
    check('4', '맛조개: 소금 뿌림 → 솟음 → "잡아!" 고리 탭으로 잡음', !!g && S5.bask.mat > m0 && S5.salt === 3, `ring ${!!g}, mat ${m0}→${S5.bask.mat}, salt 4→${S5.salt}, ${fdesc(fGrab)}`);
  } else check('4', '맛조개: 소금 뿌림 → 솟음 → 잡기', false, 'no razor sign on screen');

  // 5. locked: crab without a rake
  await page.evaluate(() => { __qa.reset(3, 'mid', { live: true, skipEbb: true }); __qa.setLv({ rake: 0 }); __qa.clearFeel(); });
  sp = await placeNear(page, ['crab']);
  if (sp) {
    await H.tap(page, sp.sx, sp.sy);
    const fL = await waitFeel(page, 'locked', 15000); await sleep(150); await shot(page, '06-locked');
    const u5 = await ui(page);
    const lt = await page.evaluate(() => [...document.querySelectorAll('.wl.msg')].map(e => e.textContent).join(' | '));
    check('5', '도구가 없으면 표시 앞에서 멈추고 안내 (갈퀴) + 소리·진동', !!fL && /갈퀴/.test(lt) && fL.snd.length > 0 && fL.vib.length > 0, `${fdesc(fL)}, "${lt}"`);
  } else check('5', '도구가 없으면 안내', false, 'no crab sign on screen');

  // 6. basket full
  await page.evaluate(() => { __qa.reset(1, null, { live: true, skipEbb: true }); __qa.st.bN = 15; __qa.st.bask.dongjuk = 15; __qa.clearFeel(); }); await sleep(600);
  sp = await spotOf(page, ['dongjuk', 'bajirak']); sp = await settled(page, sp.id);
  await H.tap(page, sp.sx, sp.sy);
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
    await H.tap(page, sp.sx, sp.sy);
    for (let i = 0; i < 40 && !(await st(page)).complete; i++) { await H.tap(page, 195, 420); await sleep(160); }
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
  sp = await spotOf(page, ['dongjuk', 'bajirak']); sp = await settled(page, sp.id); await H.tap(page, sp.sx, sp.sy);
  await waitFeel(page, 'catch', 12000); const caught = (await st(page)).bN;
  await page.reload(); await page.waitForFunction(() => window.__mdReady === true, null, { timeout: 30000 });
  const rec = await page.evaluate(() => document.getElementById('rec').textContent);
  await H.tap(page, 195, 560); await sleep(500);
  const S13 = await st(page), kept = Object.values(S13.store).reduce((a, b) => a + b, 0);
  check('13', '물때 도중에 닫았다 열어도 잡은 것이 창고에 남음 (잡을 때마다 저장)', caught > 0 && kept >= caught, `닫기 전 바구니 ${caught}, 다시 연 뒤 창고 ${kept}, 타이틀 "${rec}"`);

  // 14. performance and console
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
