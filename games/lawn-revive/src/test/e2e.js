// End-to-end test on an emulated 390x844 touch phone (Playwright, Chromium).
// Drives the mower with real CDP touch events (floating joystick) and saves before/after screenshots of every core action (D-009).
// Usage: node test/e2e.js [screenshotDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'lawn-revive-shots');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const rows = [];
function check(id, name, ok, detail) { rows.push({ id, name, ok, detail }); if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 640;
async function shot(page, name) { await page.screenshot({ path: path.join(OUT, name + '.png') }); return name; }
const st = page => page.evaluate(() => __qa.state());
const ui = page => page.evaluate(() => __qa.ui());
const feel = page => page.evaluate(() => __qa.feel());
// hold the joystick and steer toward a world point (screen right = +x, screen down = +z)
async function driveTo(page, x, z, arrive, opts = {}) {
  await H.touch(page, 'touchStart', JX, JY); await sleep(30);
  const t0 = Date.now(); let d = 1e9;
  while (Date.now() - t0 < (opts.timeout || 15000)) {
    const s = await st(page); const dx = x - s.pos[0], dz = z - s.pos[1]; d = Math.hypot(dx, dz);
    if (d < arrive) break;
    if (opts.until && await opts.until(s)) break;
    const k = Math.min(1, d / 1.0) * 52 + 10;
    await H.touch(page, 'touchMove', JX + dx / d * k, JY + dz / d * k); await sleep(35);
  }
  if (!opts.hold) await H.touch(page, 'touchEnd');
  return d;
}
async function waitFeel(page, type, ms, pred) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = (await feel(page)).find(e => e.type === type && (!pred || pred(e))); if (f) return f; await sleep(15); } return null; }
function feelOk(f, needVib) { return !!f && f.lat < 100 && f.fx.length > 0 && f.snd.length > 0 && (!needVib || f.vib.length > 0); }
const fdesc = f => f ? `lat ${f.lat.toFixed(1)}ms, fx[${[...new Set(f.fx)].join(',')}], snd[${f.snd.join(',')}], vib ${JSON.stringify(f.vib)}` : 'no event';
const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

(async () => {
  const s = await H.open();
  const { page, errors, requests } = s;
  // ---- 1. title -> hint -> drag: joystick, movement and cut grass right away ----
  await shot(page, '00-title');
  await H.tap(page, 195, 500); await sleep(250);
  await page.evaluate(() => __qa.reset(1, null, { live: true, hint: true })); await sleep(300);
  let u = await ui(page); await shot(page, '01-hint');
  const p0 = (await st(page)).pos;
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX, JY + 55); await sleep(150);
  const u1 = await ui(page); await sleep(1600); const s1 = await st(page); await H.touch(page, 'touchEnd'); const u2 = await ui(page);
  check('1', '"끌어서 운전" 안내 → 끌면 조이스틱·이동, 잔디에 닿으면 깎이고 안내가 사라짐', u.hint && u1.joy && s1.pos[1] - p0[1] > 1.5 && s1.cutCount > 0 && !u2.hint, `hint ${u.hint}→${u2.hint}, joy ${u1.joy}, moved ${(s1.pos[1] - p0[1]).toFixed(2)}m, cut ${s1.cutCount}`);
  // touch -> first cut latency, standing in grass
  await page.evaluate(() => { __qa.setPos(12, 37.5, 0); }); await sleep(300); await page.evaluate(() => __qa.clearFeel());
  const px0 = await page.evaluate(() => __qa.pixel(14, 37.5));
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX + 55, JY);
  const fCut = await waitFeel(page, 'cut', 1500); const u3 = await ui(page); await shot(page, '02-cut-during'); await sleep(1000); await shot(page, '02-cut-after'); await H.touch(page, 'touchEnd');
  await page.evaluate(() => __qa.setPos(16, 33.2, 0)); await sleep(200);
  const px1 = await page.evaluate(() => __qa.pixel(14, 37.5));
  check('4a', '깎기: 100ms 안에 풀 조각·줄무늬+소리, 터치 → 첫 깎임 100ms 이내', feelOk(fCut, false) && fCut.fx.includes('clippings') && fCut.wall - u3.downAt < 100, `${fdesc(fCut)}, touch→cut ${(fCut ? fCut.wall - u3.downAt : -1).toFixed(0)}ms`);
  { // dense grass haptics: cutting a fresh swath vibrates lightly (5ms, at most every 0.12 s)
    const cuts = (await feel(page)).filter(e => e.type === 'cut'); const v = cuts.filter(e => e.vib.length);
    check('4a2', '짙은 풀 깎기: 가벼운 진동(5ms) 기록', v.length > 0 && v.every(e => e.vib.every(x => x === 5)), `cut feels ${cuts.length}, with vib ${v.length}`);
  }
  await page.evaluate(() => { __qa.reset(2, null, { live: true }); __qa.setPos(10, 42, -Math.PI / 2); __qa.clearFeel(); });
  // drive up along x=10, then shift and drive down along x=11.2
  await shot(page, '03-stripes-before');
  await driveTo(page, 10, 36, 0.4); await driveTo(page, 11.3, 35.8, 0.4); await driveTo(page, 11.3, 42, 0.4);
  await sleep(200); await shot(page, '03-stripes-after');
  const pUp = await page.evaluate(() => __qa.pixel(10, 39)), pDn = await page.evaluate(() => __qa.pixel(11.3, 39));
  const grass = await page.evaluate(() => __qa.pixel(14, 39));
  check('5', '줄무늬: 깎인 자리는 풀색과 다르고, 위로 몬 자리와 아래로 몬 자리의 밝기가 다름(8 이상)', Math.abs(lum(pUp) - lum(pDn)) >= 8 && Math.abs(lum(pUp) - lum(grass)) >= 8 && Math.abs(lum(px1) - lum(px0)) >= 8, `grass ${lum(grass).toFixed(0)}, up ${lum(pUp).toFixed(0)}, down ${lum(pDn).toFixed(0)}, 첫 깎기 ${lum(px0).toFixed(0)}→${lum(px1).toFixed(0)}`);
  // engine pitch: cutting vs empty road
  await page.evaluate(() => { __qa.reset(3, null, { live: true }); __qa.setPos(16, 29.6 + 4, 0); });
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX - 60, JY); await sleep(250);
  let road = 0; for (let i = 0; i < 6; i++) { road = Math.max(road, (await ui(page)).engine); await sleep(40); } await H.touch(page, 'touchEnd');
  await page.evaluate(() => { __qa.setPos(8, 38.5, 0); }); await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX + 60, JY); await sleep(700);
  let cutE = 1e9; for (let i = 0; i < 6; i++) { cutE = Math.min(cutE, (await ui(page)).engine); await sleep(40); } await H.touch(page, 'touchEnd');
  check('6', '엔진 음높이: 깎는 중이 빈 길보다 낮음', cutE < road - 3, `road ${road.toFixed(1)}Hz, cutting ${cutE.toFixed(1)}Hz`);

  // ---- full hopper ----
  await page.evaluate(() => { __qa.reset(5, null, { live: true }); __qa.setPos(10, 39, 0); const s = __qa.state(); __qa.setHopper(s.cap - 0.05); __qa.clearFeel(); });
  await sleep(150); await shot(page, '04-full-before');
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX + 60, JY);
  const fFull = await waitFeel(page, 'full', 3000); await sleep(150); u = await ui(page); await shot(page, '04-full-after'); await H.touch(page, 'touchEnd');
  check('4b', '수거통 가득: 100ms 안에 깜빡·"가득!"+소리+진동, 이유 글자와 압축기 화살표', feelOk(fFull, true) && u.hopFull && u.tip.includes('압축기') && !!u.arrow, `${fdesc(fFull)}, tip "${u.tip}", arrow ${!!u.arrow}`);

  // ---- unload -> bales ----
  await page.evaluate(() => { __qa.setPos(16, 35, -Math.PI / 2); __qa.clearFeel(); });
  await sleep(200); await shot(page, '05-unload-before');
  await driveTo(page, 16, 31.6, 0.5);
  const fUn = await waitFeel(page, 'unload', 3000); await sleep(120); await shot(page, '05-unload-after');
  const fBale = await waitFeel(page, 'bale', 3000); await sleep(200); await shot(page, '06-bale-after');
  await sleep(1200); const sB = await st(page);
  check('4c', '비우기: 100ms 안에 풀 덩어리가 날아감·압축기 덜컹+소리+진동', feelOk(fUn, true) && fUn.fx.includes('clumps'), fdesc(fUn));
  check('4d', '건초 더미: 100ms 안에 튀어나와 트레일러로+소리+진동, 건초가 늘어남', feelOk(fBale, true) && sB.bales >= 1, `${fdesc(fBale)}, bales ${sB.bales}`);

  // ---- pay & build (mailbox) ----
  await page.evaluate(() => { __qa.reset(6, null, { live: true }); const i = __qa.revealPad('mailbox'); __qa.setBales(6); __qa.setPos(13, 37.2, Math.PI); __qa.clearFeel(); });
  await sleep(250); await shot(page, '07-pad-before');
  await driveTo(page, 10.6, 37.2, 0.5, { hold: true });
  const fPay = await waitFeel(page, 'pay', 3000); await sleep(60); await shot(page, '07-pad-after');
  const fBuild = await waitFeel(page, 'build', 3000); await H.touch(page, 'touchEnd'); await sleep(120); await shot(page, '08-build-after1'); await sleep(500); await shot(page, '08-build-after2');
  u = await ui(page);
  check('4e', '발판 지불: 100ms 안에 건초가 날아가고 게이지+소리+진동', feelOk(fPay, true), fdesc(fPay));
  check('4f', '건설: 100ms 안에 흙먼지·꽃가루·솟음+소리+진동, 토스트', feelOk(fBuild, true) && u.toasts.some(t => t.includes('우체통')), `${fdesc(fBuild)}, toast ${JSON.stringify(u.toasts)}`);

  // ---- hidden find (sleeping cat) ----
  const cat = await page.evaluate(() => { __qa.reset(7, null, { live: true }); const it = __qa.state().items.find(i => i.zone === 0 && i.type === 'cat'); __qa.setPos(it.x - 2, it.z, 0); __qa.clearFeel(); return it; });
  await sleep(200); await shot(page, '09-find-before');
  await driveTo(page, cat.x + 0.6, cat.z, 0.4);
  const fFind = await waitFeel(page, 'find', 3000, e => e.snd.includes('cat')); await sleep(150); await shot(page, '09-find-after1'); await sleep(350); await shot(page, '09-find-after2');
  check('4g', '깜짝 발견(고양이): 100ms 안에 튀어나와 달아남·글자·동전+소리+진동', feelOk(fFind, true) && fFind.snd.includes('cat'), fdesc(fFind));

  // ---- 25% milestone ----
  await page.evaluate(() => { __qa.reset(8, null, { live: true }); __qa.cutZone(0, 0.215); __qa.setPos(8, 38.5, 0); __qa.clearFeel(); });
  await sleep(200); await shot(page, '10-ms-before');
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX + 60, JY);
  const fMs = await waitFeel(page, 'ms', 5000); await sleep(100); u = await ui(page); await shot(page, '10-ms-after'); await H.touch(page, 'touchEnd');
  check('4h', '25% 마일스톤: 100ms 안에 % 막대 번쩍·꽃가루+소리+진동', feelOk(fMs, true) && u.zoneFlash && u.zonePct === '25%', `${fdesc(fMs)}, bar ${u.zonePct}, flash ${u.zoneFlash}`);

  // ---- zone restore: before/after wipe ----
  await page.evaluate(() => { __qa.reset(9, null, { live: true }); __qa.cutZone(0, 0.875); __qa.setPos(7.8, 42.5, 0); __qa.clearFeel(); });
  await sleep(250); await shot(page, '11-restore-before');
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX + 60, JY);
  const fRes = await waitFeel(page, 'restore', 8000); await H.touch(page, 'touchEnd');
  const cineShots = []; for (const ms of [300, 900, 1500, 2300, 3300]) { const t0 = Date.now(); await shot(page, '12-restore-wipe-' + ms); const uu = await ui(page); cineShots.push({ ms, cine: uu.cine, camS: uu.camS, banner: uu.banner, bloom: uu.bloom[0] }); await sleep(Math.max(0, 600 - (Date.now() - t0))); }
  const sR = await st(page);
  check('4i', '복원: 100ms 안에 연출 시작+팡파레+진동, 카메라가 구역을 비추고 전/후 와이프 → 배너·꽃, 다음 구역 열림', feelOk(fRes, true) && fRes.fx.includes('wipe') && cineShots.some(c => c.cine && c.camS < 0.95) && cineShots.some(c => c.banner.includes('복원')) && cineShots.some(c => c.bloom > 0) && sR.zones[1].open, `${fdesc(fRes)}, ${JSON.stringify(cineShots.map(c => [c.ms, c.cine ? +c.cine.t.toFixed(2) : null, +c.camS.toFixed(2), c.banner, +c.bloom.toFixed(1)]))}`);

  // ---- upgrade through the shop with real taps ----
  await page.evaluate(() => { __qa.reset(10, null, { live: true }); __qa.setCoins(30); __qa.setPos(12, 38.5, 0); __qa.clearFeel(); });
  await sleep(300); u = await ui(page); await shot(page, '13-shop-before');
  const btn = await page.evaluate(() => { const r = document.getElementById('shopBtn').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await H.tap(page, btn[0], btn[1]); await sleep(250); await shot(page, '13-shop-open');
  const card = await page.evaluate(() => { const b = document.querySelector('.card[data-id="width"] button').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await H.tap(page, card[0], card[1]);
  const fUp = await waitFeel(page, 'upgrade', 2000);
  const cl = await page.evaluate(() => { const b = document.getElementById('sheetClose').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await H.tap(page, cl[0], cl[1]); await sleep(120); await shot(page, '13-shop-after');
  const sU = await st(page);
  check('4j', '업그레이드(넓은 날): 버튼에 빨간 점, 실제 탭으로 구매 → 100ms 안에 반짝·토스트+소리+진동, 날 폭이 넓어짐', u.shopCan && feelOk(fUp, true) && sU.up.width === 1, `${fdesc(fUp)}, width Lv ${sU.up.width}, shop dot ${u.shopCan}`);
  // width is felt: one second of mowing cuts more cells
  const cutPerSec = async (lvl) => page.evaluate(async (lvl) => { __qa.reset(11, null, { live: false }); const s0 = __qa.state(); __qa.setCoins(999); for (let i = 0; i < lvl; i++) __qa.buy('width'); __qa.setPos(8, 38.5, 0); __qa.setInput(1, 0); __qa.tick(60); __qa.setInput(null); const n = __qa.state().cutCount; __qa.live(true); return n; }, lvl);
  const c0 = await cutPerSec(0), c2 = await cutPerSec(2);
  await shot(page, '14-wide-blade');
  check('11e', '넓은 날 Lv2: 같은 1초에 깎는 칸 +40% 이상', c2 >= c0 * 1.4, `${c0} → ${c2} cells`);
  // robot visible and working
  await page.evaluate(() => { __qa.reset(12, null, { live: true }); __qa.cutZone(0, 0.3); __qa.setCoins(200); __qa.buy('robot'); __qa.setPos(16, 33, 0); });
  await sleep(5000); const sRb = await st(page); await shot(page, '15-robot');
  check('11r', '로봇: 사면 보이고 25% 넘게 깎은 구역을 깎음', sRb.robots === 1 && sRb.stats.robotCells > 0, `robot cells ${sRb.stats.robotCells}`);

  // ---- complete screen ----
  await page.evaluate(() => { __qa.reset(13, 'end', { live: true }); });
  const endPad = await page.evaluate(() => { const s = __qa.state(); const p = s.pads.find(p => !p.built); return p; });
  await page.evaluate(p => { __qa.revealPad(p.id); __qa.setPos(p.x, p.z + p.r + 1.6, -Math.PI / 2); __qa.setBales(p.cost); __qa.cutZone(4, 1); }, endPad);
  await sleep(4500); await driveTo(page, endPad.x, endPad.z + endPad.r + 0.6, 0.4, { hold: true, until: async s => s.complete }); await H.touch(page, 'touchEnd');
  { const t0 = Date.now(); do { await sleep(200); u = await ui(page); } while (!u.done && Date.now() - t0 < 8000); } await sleep(400); await shot(page, '16-done');
  check('D', '완성 화면: "우리 동네가 다시 살아났어요!"와 도장', u.done && u.doneTxt.includes('걸린 시간'), u.doneTxt);

  // ---- HUD layout, errors, network ----
  await page.evaluate(() => { __qa.reset(14, null, { live: true }); __qa.setPos(16, 37, 0); __qa.revealPad('house'); __qa.setBales(2); });
  await sleep(400); await shot(page, '17-hud');
  const boxes = await page.evaluate(() => ['hopWrap', 'zoneBox', 'shopBtn', 'snd'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [id, r.left, r.top, r.right, r.bottom]; }).concat([...document.querySelectorAll('#row1 .pill')].map((e, i) => { const r = e.getBoundingClientRect(); return ['pill' + i, r.left, r.top, r.right, r.bottom]; })));
  const ov = []; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a[0] === 'hopWrap' && b[0] === 'pill0' || a[0] === 'snd' || b[0] === 'snd' && a[0].startsWith('pill')) continue; if (a[1] < b[3] - 1 && b[1] < a[3] - 1 && a[2] < b[4] - 1 && b[2] < a[4] - 1) ov.push(a[0] + '/' + b[0]); }
  const inside = boxes.every(b => b[1] >= 0 && b[3] <= 390 && b[2] >= 0 && b[4] <= 844);
  check('14', '390×844: HUD 요소가 겹치지 않고 화면 안, 콘솔 오류 0, 외부 요청 0', !ov.length && inside && errors.length === 0 && requests.every(r => r.startsWith(H.ORIGIN)), `overlap ${JSON.stringify(ov)}, errors ${JSON.stringify(errors)}, requests ${new Set(requests).size}`);

  // ---- save & reload ----
  await page.evaluate(() => { __qa.reset(15, null, { live: false }); __qa.setCoins(30); __qa.buy('hopper'); __qa.runBot('novice', 150, { seed: 3 }); __qa.save(); });
  const before = await st(page); await sleep(200); const pixB = await page.evaluate(() => { const s = __qa.state(); return __qa.pixel(s.pos[0], s.pos[1] + 2); });
  await page.reload(); await page.waitForFunction(() => window.__lrReady === true);
  await H.tap(page, 195, 500); await sleep(400);
  const after = await st(page); await shot(page, '18-reloaded');
  check('13', '저장 후 새로고침: 깎인 자리·구역 %·발판·건초·동전·업그레이드 그대로', after.cutCount === before.cutCount && JSON.stringify(after.zones.map(z => z.pct)) === JSON.stringify(before.zones.map(z => z.pct)) && after.bales === before.bales && after.coins === before.coins && JSON.stringify(after.up) === JSON.stringify(before.up) && after.pads.filter(p => p.built).length === before.pads.filter(p => p.built).length, `cut ${before.cutCount}/${after.cutCount}, zones ${after.zones.map(z => z.pct).join('/')}, bales ${after.bales}, coins ${after.coins}, up ${JSON.stringify(after.up)}`);
  console.log('fps (headless, 참고):', (await st(page)).fps.toFixed(1));
  await s.browser.close();
  // ---- storage blocked ----
  const s2 = await H.open({ noStorage: true });
  await H.tap(s2.page, 195, 500); await sleep(300); await H.touch(s2.page, 'touchStart', JX, JY); await H.touch(s2.page, 'touchMove', JX, JY + 50); await sleep(1800); await H.touch(s2.page, 'touchEnd');
  const ns = await s2.page.evaluate(() => ({ ok: __qa.storageOk(), cut: __qa.state().cutCount }));
  check('13b', 'localStorage가 막혀도 오류 없이 플레이', s2.errors.length === 0 && ns.cut > 0 && !ns.ok, `errors ${JSON.stringify(s2.errors)}, cut ${ns.cut}`);
  await s2.browser.close();
  fs.writeFileSync(path.join(OUT, 'e2e-result.json'), JSON.stringify(rows, null, 1));
  console.log(`${fails ? 'FAILED ' + fails : 'ALL PASS'} — screenshots: ${OUT}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
