// End-to-end test on an emulated 390x844 touch phone (Playwright + SwiftShader).
// Drives the player with real CDP touch events (floating joystick) and records before/after screenshots
// of every core action (D-009). Usage: LIBS=/path/to/node_modules node test/e2e.js [screenshotDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'frost-camp-shots');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const rows = [];
function check(id, name, ok, detail) { rows.push({ id, name, ok, detail }); if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 620;

async function shot(page, name) { await page.screenshot({ path: path.join(OUT, name + '.png') }); return name; }
const st = page => page.evaluate(() => __qa.state());
const ui = page => page.evaluate(() => __qa.ui());
const feel = page => page.evaluate(() => __qa.feel());
// hold the joystick and steer toward a world point with real touch moves (screen right = +x, screen down = +z)
async function walkTo(page, x, z, arrive, opts = {}) {
  await H.touch(page, 'touchStart', JX, JY); await sleep(40);
  const t0 = Date.now(); let s = await st(page), d = 1e9;
  while (Date.now() - t0 < (opts.timeout || 15000)) {
    s = await st(page); const dx = x - s.pos[0], dz = z - s.pos[1]; d = Math.hypot(dx, dz);
    if (d < arrive) break;
    if (opts.until && await opts.until(s)) break;
    const k = Math.min(1, d / 1.2) * 60 + 8;
    await H.touch(page, 'touchMove', JX + dx / d * k, JY + dz / d * k); await sleep(40);
  }
  if (!opts.hold) { await H.touch(page, 'touchEnd'); }
  return d;
}
async function waitFeel(page, type, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = (await feel(page)).find(e => e.type === type); if (f) return f; await sleep(15); } return null; }
function feelOk(f, needVib) { return !!f && f.lat < 100 && f.fx.length > 0 && f.snd.length > 0 && (!needVib || f.vib.length > 0); }
const fdesc = f => f ? `lat ${f.lat.toFixed(1)}ms, fx[${[...new Set(f.fx)].join(',')}], snd[${f.snd.join(',')}], vib ${JSON.stringify(f.vib)}` : 'no event';

(async () => {
  const s = await H.open({ vibrateLog: true });
  const { page, errors, requests } = s;
  // 1. title -> hint -> drag moves the player
  await shot(page, '00-title');
  await H.tap(page, 195, 500); await sleep(300);
  await page.evaluate(() => __qa.reset(1, 'new', { live: true, hint: true })); await sleep(300);
  let u = await ui(page);
  await shot(page, '01-hint');
  const p0 = (await st(page)).pos;
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX + 50, JY); await sleep(120);
  const u1 = await ui(page); await sleep(400); const p1 = (await st(page)).pos; await H.touch(page, 'touchEnd');
  check('1', '끌어서 걷기 안내 → 끌면 조이스틱·이동이 즉시 보임', u.hint && u1.joy && p1[0] - p0[0] > 0.5, `hint ${u.hint}, joy ${u1.joy}, moved ${(p1[0] - p0[0]).toFixed(2)}m`);

  // 2. chop + pickup + tree fall (real touch walk to the nearest thawed tree)
  await page.evaluate(() => { __qa.reset(1, 'new', { live: true }); __qa.clearFeel(); });
  let S0 = await st(page); const tree = S0.trees.filter(t => t.thawed).sort((a, b) => Math.hypot(a.x - S0.pos[0], a.z - S0.pos[1]) - Math.hypot(b.x - S0.pos[0], b.z - S0.pos[1]))[0];
  await walkTo(page, tree.x, tree.z, 1.9, { hold: true });
  await shot(page, '02-chop-before');
  await walkTo(page, tree.x, tree.z, 1.0);
  let fHit = await waitFeel(page, 'hit', 3000); await sleep(60); await shot(page, '02-chop-after');
  check('4a', '도끼질: 100ms 안에 화면(나뭇조각·흔들림)+소리+진동', feelOk(fHit, true), fdesc(fHit));
  let fGain = await waitFeel(page, 'gain', 3000); await shot(page, '03-pickup-before'); await sleep(200); await shot(page, '03-pickup-after');
  check('4b', '장작 줍기: 100ms 안에 날아와 쌓임+소리+진동', feelOk(fGain, true) && fGain.fx.some(x => x.startsWith('fly')), fdesc(fGain));
  const fFell = await waitFeel(page, 'fell', 8000); await sleep(250); await shot(page, '04-tree-fall');
  check('4c', '나무 쓰러짐: 눈가루+소리+진동', feelOk(fFell, true), fdesc(fFell));

  // 5. stack sway: carry 5, run then release
  await page.evaluate(() => { __qa.setStack(['log', 'log', 'log', 'log', 'log']); __qa.setPos(0, 4.5); });
  await H.touch(page, 'touchStart', JX, JY); await H.touch(page, 'touchMove', JX + 60, JY); await sleep(700); await H.touch(page, 'touchEnd');
  let maxT = 0; const tStop = Date.now(); let settled = null; await shot(page, '05-sway-stop');
  let late = 0; while (Date.now() - tStop < 2200) { const el = Date.now() - tStop, t = (await ui(page)).tilt; maxT = Math.max(maxT, t); if (el >= 1500) late = Math.max(late, t); if (maxT >= 0.05 && t < 0.02 && settled == null) settled = el; await sleep(25); }
  check('5', '등짐 흔들림: 멈추면 0.05rad 이상 휘청 → 1.5초 뒤에는 0.02 아래', maxT >= 0.05 && late < 0.02, `max ${maxT.toFixed(3)} rad, 처음 0.02 아래 ${settled}ms, 1.5~2.2초 최대 ${late.toFixed(3)}`);

  // 6. feed the fire
  await page.evaluate(() => { __qa.reset(2, 'lv1', { live: true }); __qa.setStack(['log', 'log', 'log', 'log', 'log', 'log']); __qa.setPos(0, 4.4); __qa.setFuel(30); __qa.clearFeel(); });
  await sleep(200); await shot(page, '06-feed-before');
  const fs0 = (await ui(page)).flameScale;
  await walkTo(page, 0, 0, 1.8, { hold: true, until: async s => s.stack.length < 6 });
  const fFeed = await waitFeel(page, 'feed', 3000); await H.touch(page, 'touchEnd');
  let maxFlame = 0; const tf = Date.now(); while (Date.now() - tf < 300) { maxFlame = Math.max(maxFlame, (await ui(page)).flameScale); await sleep(20); }
  await shot(page, '06-feed-after');
  check('4d', '화로에 넣기: 100ms 안에 장작이 날아감·불꽃·물결+소리+진동', feelOk(fFeed, true) && fFeed.fx.includes('pulse'), fdesc(fFeed));
  check('6', '넣은 뒤 0.3초 안에 불꽃 1.2배 이상', maxFlame >= 1.2, `flame ${fs0.toFixed(2)} → max ${maxFlame.toFixed(2)}`);

  // 7. level up: ice melts
  await page.evaluate(() => { __qa.reset(3, 'new', { live: true }); __qa.setHeat(4); __qa.setStack(['log']); __qa.setPos(0, 4.0); __qa.clearFeel(); });
  await sleep(250); await shot(page, '07-melt-before'); const tv0 = (await ui(page)).thawVis;
  await walkTo(page, 0, 0, 1.8, { hold: true, until: async s => s.level > 0 }); await H.touch(page, 'touchEnd');
  const fLv = await waitFeel(page, 'level', 3000); await sleep(150); await shot(page, '07-melt-after1'); await sleep(700); await shot(page, '07-melt-after2');
  const tv1 = (await ui(page)).thawVis;
  check('4e', '얼음 녹음(Lv 상승): 100ms 안에 물결·불똥·글자+소리+진동, 녹은 땅이 커짐', feelOk(fLv, true) && tv1 > tv0 + 1, `${fdesc(fLv)}, thaw ${tv0.toFixed(1)} → ${tv1.toFixed(1)}`);

  // 8. pay a pad and build
  await page.evaluate(() => { __qa.reset(4, 'lv1', { live: true }); __qa.setStack(['log', 'log', 'log', 'log', 'log', 'log']); __qa.setPos(-3.4, 5.2); __qa.clearFeel(); });
  await sleep(250); await shot(page, '08-pad-before');
  await walkTo(page, -3.4, 2.6, 0.4, { hold: true, until: async s => s.stack.length < 6 });
  const fPay = await waitFeel(page, 'pay', 3000); await sleep(80); await shot(page, '08-pad-after');
  const fBuild = await waitFeel(page, 'build', 3000); await H.touch(page, 'touchEnd'); await sleep(120); await shot(page, '09-build-after1'); await sleep(500); await shot(page, '09-build-after2');
  u = await ui(page);
  check('4f', '발판 지불: 100ms 안에 재료가 날아가고 게이지+소리+진동', feelOk(fPay, true), fdesc(fPay));
  check('4g', '건설 완료: 100ms 안에 꽃가루·흙먼지+소리+진동, 토스트', feelOk(fBuild, true) && u.toasts.some(t => t.includes('배낭')), `${fdesc(fBuild)}, toast ${JSON.stringify(u.toasts)}`);

  // 9. wolf bonk during a storm
  await page.evaluate(() => { __qa.reset(5, 'mid', { live: true }); __qa.startStorm(); __qa.setPos(0, 4.5); __qa.clearFeel(); });
  await sleep(1200); await page.evaluate(() => __qa.spawnWolf(0, 8.5)); await sleep(500); await shot(page, '10-wolf-before');
  const fBonk = await waitFeel(page, 'bonk', 4000); await sleep(150); await shot(page, '10-wolf-after');
  check('4h', '늑대 쫓기: 깨갱 튐+소리+진동', feelOk(fBonk, true), fdesc(fBonk));
  u = await ui(page); check('S', '눈보라: 어두워짐·남은 초 표시', u.night > 0.3 && /눈보라 \d+초/.test(u.storm), `night ${u.night}, "${u.storm}"`);

  // 10. cold: fire out -> circle shrinks -> frost vignette -> faint with reason
  await page.evaluate(() => { __qa.reset(6, 'lv1', { live: true }); __qa.setFuel(0); __qa.setPos(0, 5.5); __qa.setStack(['log', 'log', 'log', 'log']); __qa.clearFeel(); });
  await sleep(300); await shot(page, '11-cold-before');
  await sleep(5200); u = await ui(page); await shot(page, '11-cold-after');
  check('C', '불씨 상태에서 원 밖: 서리 비네트가 보임', u.frost > 0.4, `frost ${u.frost}, effR ${(await st(page)).effR.toFixed(1)}`);
  await page.evaluate(() => __qa.setCold(0.98)); const fFaint = await waitFeel(page, 'faint', 2000); await sleep(200); u = await ui(page); await shot(page, '12-faint');
  check('3', '꽁꽁: 이유 글자가 뜸', !!fFaint && u.reasons.some(r => r.includes('꽁꽁')), JSON.stringify(u.reasons));

  // 11. vibration actually reached navigator.vibrate
  const vibs = await page.evaluate(() => window.__vib.length);
  check('V', 'navigator.vibrate 호출됨', vibs > 5, `${vibs} calls`);

  // 12. HUD layout and console
  await page.evaluate(() => { __qa.reset(7, 'mid', { live: true }); __qa.setPos(0, 3.5); }); await sleep(600); await shot(page, '13-hud');
  const boxes = await page.evaluate(() => ['carry', 'warm', 'fuel', 'stormLab', 'chips'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [id, r.left, r.top, r.right, r.bottom]; }).concat([['snd', ...(() => { const r = document.querySelector('#hud .sndBtn').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()]]));
  let overlap = []; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a[1] < b[3] - 1 && b[1] < a[3] - 1 && a[2] < b[4] - 1 && b[2] < a[4] - 1 && a[3] > a[1]) overlap.push(a[0] + '/' + b[0]); }
  const offscreen = boxes.filter(b => b[1] < 0 || b[3] > 390);
  check('15', '390×844: HUD 요소 겹침·화면 밖 없음, 콘솔 오류 0', !overlap.length && !offscreen.length && errors.length === 0, `overlap ${JSON.stringify(overlap)}, errors ${JSON.stringify(errors.slice(0, 3))}`);

  // 13. save and reload
  await page.evaluate(() => { __qa.reset(8, 'mid', { live: true }); __qa.setFuel(33); }); await sleep(200);
  const before = await st(page); await page.evaluate(() => __qa.save());
  await page.reload(); await page.waitForFunction(() => window.__fcReady === true, null, { timeout: 30000 });
  const after = await st(page);
  check('14a', '저장 후 새로고침: 온기 Lv·발판·연료 유지', after.level === before.level && JSON.stringify(after.pads) === JSON.stringify(before.pads) && Math.abs(after.fuel - before.fuel) < 1.5, `Lv ${before.level}→${after.level}, fuel ${before.fuel.toFixed(1)}→${after.fuel.toFixed(1)}`);
  const ext = requests.filter(r => !r.startsWith(H.ORIGIN) && !r.includes('cdn.jsdelivr.net/npm/three@0.170.0'));
  check('16a', 'three.js 외 외부 요청 없음', ext.length === 0, JSON.stringify(ext.slice(0, 3)));
  // completion: last level -> 3rd blizzard -> dawn -> done screen (time-scaled)
  await page.evaluate(() => { __qa.reset(10, 'end', { live: true }); const s = __qa.state(); __qa.setHeat(s.need - 1); __qa.setStack(['log', 'log', 'log']); __qa.setPos(0, 1.7); __qa.setTimeScale(12); });
  await page.waitForFunction(() => __qa.ui().done, null, { timeout: 40000 }).catch(() => {});
  await page.evaluate(() => __qa.setTimeScale(1)); u = await ui(page); await shot(page, '15-done');
  check('D', '마지막 Lv → 세 번째 눈보라 → 완성 화면', u.done && (await st(page)).stormRes.length === 3, `done ${u.done}`);
  // fps (reference only)
  await page.evaluate(() => __qa.reset(9, 'end', { live: true })); await sleep(2500);
  console.log(`INFO fps (SwiftShader, 참고값): ${(await st(page)).fps.toFixed(1)}`);
  await s.browser.close();

  // 14. storage blocked, CDN blocked
  const s2 = await H.open({ noStorage: true }); await H.tap(s2.page, 195, 500); await sleep(500);
  await s2.page.evaluate(() => __qa.reset(1, 'new', { live: true })); await sleep(500);
  check('14b', 'localStorage 막힘: 오류 없이 플레이', s2.errors.length === 0, JSON.stringify(s2.errors.slice(0, 2))); await s2.browser.close();
  const s3 = await H.open({ blockCdn: true }); await s3.page.waitForSelector('#err:not(.hidden)', { timeout: 25000 }).catch(() => {});
  const errShown = await s3.page.evaluate(() => !document.getElementById('err').classList.contains('hidden'));
  await s3.page.screenshot({ path: path.join(OUT, '14-cdn-blocked.png') });
  check('16b', 'CDN 막힘: 오류 화면', errShown); await s3.browser.close();

  fs.writeFileSync(path.join(OUT, 'e2e-result.json'), JSON.stringify(rows, null, 1));
  console.log(`screenshots: ${OUT}`);
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
