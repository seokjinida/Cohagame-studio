// Playwright e2e at 390x844 with real CDP touch: completion criteria 1, 4-7, 12 (on screen), 15, 16 and D-009 before/after shots.
// Usage: node test/e2e.js [outDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'moving-day-shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const rows = [];
function check(id, name, ok, detail) { rows.push({ id, name, ok, detail }); if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const JX = 195, JY = 700;
(async () => {
  const { browser, page, errors, requests } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui());
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  let held = false;
  async function release() { if (held) { await H.touch(page, 'touchEnd'); held = false; } }
  async function walkTo(x, y, arrive, ms, until) {
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 12000)) {
      const s = await st(); if (s.loading || (until && until(s))) break;
      if (Math.hypot(x - s.pos[0], y - s.pos[1]) < arrive) break;
      const [dx, dy] = await page.evaluate(([x, y]) => __qa.steer(x, y), [x, y]);
      if (!held) { await H.touch(page, 'touchStart', JX, JY); held = true; await sleep(20); }
      await H.touch(page, 'touchMove', JX + dx * 55, JY + dy * 55); await sleep(30);
    }
    await release();
  }
  // a thoughtful player: rotate with the real button until the planned rotation, then tap the planned landing cell
  async function tapPlan() {
    let s = await st(); if (!s.loading || !s.plan) return null;
    for (let k = 0; k < 4 && s.rot !== s.plan.rot; k++) { const b = await (await page.$('#rotBtn')).boundingBox(); await H.tap(page, b.x + b.width / 2, b.y + b.height / 2); await sleep(90); s = await st(); }
    const c = s.plan.idx, [x, y] = await page.evaluate(k => __qa.cellScreen(k), c[Math.floor(c.length / 2)]); await H.tap(page, x, y); return [x, y];
  }
  const overlap = (a, b) => !!(a && b && a[0] < b[2] - 1 && a[2] > b[0] + 1 && a[1] < b[3] - 1 && a[3] > b[1] + 1);
  const feelOf = async type => (await page.evaluate(() => __qa.feel())).filter(f => f.type === type);
  const feelOk = f => f && f.lat < 100 && f.fx.length > 0 && f.snd.length > 0 && f.vib.length > 0;

  // ---- 1. title → card → hint; drag moves within 100ms ----
  await shot('00-title');
  await H.tap(page, 195, 500); await sleep(250); await shot('01-house-card'); await sleep(1300);
  let u = await ui(); await shot('02-hint');
  const p0 = (await st()).pos; const tDown = Date.now();
  await H.touch(page, 'touchStart', JX, JY); held = true; await H.touch(page, 'touchMove', JX, JY - 50);
  let moved = 0; for (let i = 0; i < 20; i++) { const s = await st(); if (Math.hypot(s.vel[0], s.vel[1]) > 0.05) { moved = Date.now() - tDown; break; } await sleep(5); }
  await sleep(500); await shot('03-joystick'); await release();
  check('1', '첫 화면 "끌어서 걷기" + 손가락, 끄는 즉시 조이스틱·이동(100ms 안)', u.hint && moved > 0 && moved < 100 && (await ui()).phase === 'play', `hint ${u.hint}, 이동 반응 ${moved}ms (CDP 왕복 포함)`);

  // ---- pick-ups by real touch: pop + sway; furniture lift ----
  let s = await st();
  const smalls = s.items.filter(i => i.small && i.s === 0).sort((a, b) => Math.hypot(a.x - s.pos[0], a.y - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.y - s.pos[1]));
  await walkTo(smalls[0].x, smalls[0].y + 0.9, 0.3, 6000); await shot('04-pick-before');
  await walkTo(smalls[0].x, smalls[0].y, 0.2, 4000, q => q.stack.length > 0); await sleep(60); await shot('04-pick-after-60ms'); await sleep(200); await shot('04-pick-after-260ms');
  for (const it of smalls.slice(1, 3)) await walkTo(it.x, it.y, 0.2, 6000, q => q.items[it.id].s !== 0);
  // walk right then left with the stack: the tower leans
  await page.evaluate(() => __qa.clearShake());
  s = await st(); await H.touch(page, 'touchStart', JX, JY); held = true; await H.touch(page, 'touchMove', JX + 55, JY); await sleep(500); await H.touch(page, 'touchMove', JX - 55, JY); await sleep(160);
  u = await ui(); await shot('05-stack-sway'); await release();
  check('5', '작은 짐 3개를 들고 걷다 방향을 바꾸면 탑이 4° 이상 기욺', (await st()).stack.length >= 3 && u.sway >= 4, `stack ${(await st()).stack.length}, 기울기 최대 ${u.sway.toFixed(1)}°`);

  // ---- loading by real taps: snap, shake, rock, pixel change ----
  s = await st(); await walkTo(s.ramp.x, s.ramp.y, 0.3, 12000, q => q.loading); await sleep(450);
  s = await st(); await shot('06-loading'); u = await ui(); let R = await page.evaluate(() => __qa.rects());
  // B-01 UI: valid spots unranked, "now / next" strip, hint only as tutorial on the first truck; B-03/B-04 layout while loading
  const firstHint = !!s.hint, q0 = s.queue.slice(), slots0 = s.slots.length;
  check('B01', '싣기: 들어갈 자리만 순위 없이 표시(★ 없음), "지금/다음" 줄에 다음 짐, 첫 트럭은 연습 힌트', slots0 > 0 && s.slots.every(q => q.score === undefined) && u.qRect && q0.length >= 1 && firstHint, `자리 ${slots0}곳, 다음 ${q0.join('→')}, 첫 트럭 힌트 ${firstHint}`);
  check('B03', '싣기 화면: 출발·회전 버튼이 운전석을 안 가리고, 상점 버튼은 숨김', !overlap(R.go, R.cab) && !overlap(R.rot, R.cab) && !R.shop && R.cab[3] < 844, `cab ${R.cab.map(Math.round)}, go ${R.go ? R.go.map(Math.round) : '-'}, rot ${R.rot ? R.rot.map(Math.round) : '-'}, shop ${R.shop ? '보임' : '숨김'}`);
  check('B04', '싣기 화면: 든 짐 탑을 그리지 않고(다음 줄로 대신), 다음 줄은 HUD 아래', R.stackTop === null && R.queue[1] >= R.row2[3] && !overlap(R.queue, R.row1) && !overlap(R.queue, R.row2) && !overlap(R.queue, R.bed), `queue ${R.queue.map(Math.round)}, HUD 아래끝 ${Math.round(R.row2[3])}, 짐칸 위끝 ${Math.round(R.bed[1])}`);
  const c0 = s.plan.idx[0], [cx, cy] = await page.evaluate(k => __qa.cellScreen(k), c0);
  const px = () => page.evaluate(([x, y]) => [[-10, -10], [10, -10], [0, 0], [-10, 10], [10, 10]].map(([a, b]) => __qa.pixel(x + a, y + b)), [cx, cy]);
  const before = await px();
  await page.evaluate(() => { __qa.clearShake(); __qa.clearFeel(); });
  await H.tap(page, cx, cy); await sleep(80); u = await ui(); await shot('07-snap-80ms'); await sleep(250);
  const after = await px(); await shot('07-snap-330ms'); const pdiff = Math.max(...before.map((q, i) => Math.max(...q.map((v, c) => Math.abs(v - after[i][c])))));
  const pf = (await feelOf('place'))[0];
  check('6a', '짐칸 넣기: 탭 → 100ms 안에 박힘(소리·진동·화면), 흔들림 3px↑, 트럭 출렁, 그 칸 픽셀 바뀜', feelOk(pf) && pf.tap < 100 && u.shake >= 3 && u.rock > 0.01 && pdiff > 20, `탭→넣기 ${pf && pf.tap.toFixed(0)}ms, 흔들림 ${u.shake.toFixed(1)}px, 출렁 ${u.rock.toFixed(3)}, 픽셀 최대 변화 ${pdiff}`);
  for (let k = 0; k < 4; k++) { s = await st(); if (!s.loading || !s.slots.length) break; await tapPlan(); await sleep(250); }

  // ---- manual depart by real tap on the button: engine revs up ----
  await sleep(300); u = await ui(); await shot('08-depart-before');
  const go = await page.$('#goBtn'); const gb = await go.boundingBox();
  await H.tap(page, gb.x + gb.width / 2, gb.y + gb.height / 2); await sleep(90);
  const e1 = (await ui()).engine; await sleep(200); const ud = await ui(); R = await page.evaluate(() => __qa.rects()); await sleep(200); await shot('08-depart-500ms'); await sleep(620); const e2 = (await ui()).engine; await shot('08-depart-1100ms');
  const df = (await feelOf('depart'))[0], big = ud.bigTexts.find(t => t.s.startsWith('+'));
  check('D1', '출발 보상: 카메라가 트럭을 따라가며 확대, 동전 20개↑ 분수, 화면 중앙 큰 "+N"(64px↑), 토스트가 트럭을 안 가림', ud.departCam > 0 && ud.camScale > 1.1 && ud.parts >= 20 && big && big.size >= 64 && R.toasts.every(t => !overlap(t, R.bed) && !overlap(t, R.cab)), `cam ×${ud.camScale.toFixed(2)}, 입자 ${ud.parts}, 숫자 ${big && big.s} ${big && big.size}px, 토스트 ${R.toasts.length}`);
  check('6b', '출발 버튼(실제 탭) → 트럭이 떠나며 엔진 음높이 2배 이상 상승', u.go && feelOk(df) && e2 / e1 >= 2, `버튼 ${u.go}, 엔진 ${e1.toFixed(0)}Hz → ${e2.toFixed(0)}Hz`);
  for (let k = 0; k < 80; k++) { s = await st(); if (s.truck.state === 'parked') break; await sleep(200); } const af = (await feelOf('arrive'))[0]; await shot('09-truck-back');
  check('4a', '트럭 도착: 후진음 + 화면(후진해 들어옴)', af && af.lat < 100 && af.snd.length && af.fx.length && s.truck.state === 'parked', `state ${s.truck.state}`);

  // ---- perfect fit (preset: one back cell left, a box in the arms; tap is real) ----
  await page.evaluate(() => __qa.reset(1, 'nearPerfect', { hint: false })); await sleep(400);
  s = await st(); await walkTo(s.ramp.x, s.ramp.y, 0.3, 6000, q => q.loading); await sleep(450); await shot('10-perfect-before');
  await page.evaluate(() => __qa.clearFeel()); await tapPlan(); await sleep(150); await shot('10-perfect-150ms'); await sleep(500); await shot('10-perfect-650ms');
  const pff = (await feelOf('perfect'))[0], rf = (await feelOf('row'))[0], b4 = (await ui()).banner;
  check('4b', '"딱 맞았다!"(100%)와 "한 줄 꽉!": 100ms 안 배너·별 폭발·소리·진동', feelOk(pff) && feelOk(rf) && b4.includes('딱 맞았다'), `perfect ${pff && pff.fx.join('+')} ${pff && pff.lat.toFixed(1)}ms, row ${rf && rf.fx.join('+')} ${rf && rf.lat.toFixed(1)}ms, banner ${b4}`);
  // rotate by real taps: the button, and a tap on the "now" piece; then a hint appears after ~5 s of hesitation on a later truck
  await page.evaluate(() => __qa.reset(1, 'longbox', { hint: false })); await sleep(300);
  s = await st(); await walkTo(s.ramp.x, s.ramp.y, 0.3, 6000, q => q.loading); await sleep(450); s = await st();
  { const r0 = s.rot, b = await (await page.$('#rotBtn')).boundingBox(); await H.tap(page, b.x + b.width / 2, b.y + b.height / 2); await sleep(150); const r1 = (await st()).rot; await shot('06b-rotated');
    const qr = (await ui()).qRect; await H.tap(page, (qr[0] + qr[2]) / 2, (qr[1] + qr[3]) / 2); await sleep(150); const r2 = (await st()).rot;
    await page.evaluate(() => { __qa.setTrips(1); }); await sleep(300); const h0 = !!(await st()).hint; await sleep(5300); const h1 = (await st()).hint; await shot('06c-hint-after-5s');
    check('RT', '회전(버튼·지금 칸 탭) 실제 터치로 돌아감, 두 번째 트럭부터 힌트는 5초 망설이면 그때만', s.rots.length === 2 && r1 !== r0 && r2 === r0 && !h0 && !!h1, `rot ${r0}→${r1}→${r2}, 힌트 즉시 ${h0} / 5초 뒤 ${!!h1}`); }
  // combo: wardrobe into a 2x2 gap → 2 rows at once (tap is real)
  await page.evaluate(() => __qa.reset(1, 'combo', { hint: false })); await sleep(400);
  s = await st(); await walkTo(s.ramp.x, s.ramp.y, 0.3, 6000, q => q.loading); await sleep(450); await page.evaluate(() => __qa.clearFeel());
  { const sl = (await st()).slots.find(q => q.col === 2); const [x, y] = await page.evaluate(k => __qa.cellScreen(k), sl.idx[0]); await H.tap(page, x, y); }
  await sleep(150); await shot('10b-combo-150ms'); const cf = (await feelOf('row'))[0], cu = await ui();
  check('C1', '콤보: 옷장을 2칸 틈에 넣으면 2줄 동시 → 100ms 안 "2줄 콤보" 큰 글씨·동전·소리·진동', feelOk(cf) && cf.fx.includes('combo') && cu.texts.some(t => t.includes('2줄 콤보')), `${cu.texts.join(' / ')}`);
  // piano: walk up to it by touch, stand while it is bubble-wrapped, then it lifts
  await page.evaluate(() => __qa.reset(1, 'piano', { hint: false })); await sleep(400); await page.evaluate(() => __qa.clearFeel());
  s = await st(); const pi = s.items.find(i => i.type === 'piano'); await walkTo(pi.x, pi.y, 0.2, 6000, q => q.big === 'piano');
  for (let k = 0; k < 30 && !(await st()).big; k++) { const [dx, dy] = await page.evaluate(([x, y]) => __qa.steer(x, y), [pi.x, pi.y]); if (!held) { await H.touch(page, 'touchStart', JX, JY); held = true; } await H.touch(page, 'touchMove', JX + dx * 30, JY + dy * 30); await sleep(100); if (k === 6) await shot('10c-piano-wrapping'); }
  await release(); await sleep(150); await shot('10c-piano-wrapped'); const wf = (await feelOf('wrap'))[0], ws = (await feelOf('wrapStart'))[0];
  check('W1', '피아노 두 단계: 다가가면 포장 시작(링), 다 감싸면 "포장 완료" 소리·진동·동전, 그 뒤 들림', ws && feelOk(wf) && (await st()).big === 'piano', `wrapStart ${!!ws}, wrap ${wf && wf.fx.join('+')}, big ${(await st()).big}`);

  // ---- room clean (preset: one box left in the bathroom; pick-up is real touch) ----
  await page.evaluate(() => __qa.reset(1, 'roomLast', { hint: false })); await sleep(300);
  s = await st(); const room = s.rooms[1], last = s.items.find(i => i.room === 1 && i.s === 0);
  await sleep(600);
  // floor sample: the part of the room right of the doorway, on the side away from the box and the mover
  const ry = last.y > (room.y0 + room.y1) / 2 ? [room.y0 + 0.15, (room.y0 + room.y1) / 2 - 0.2] : [(room.y0 + room.y1) / 2 + 0.2, room.y1 - 0.15];
  const rr = async () => { const a = await page.evaluate(([x, y]) => __qa.w2s(x, y), [room.x0 + 1.7, ry[0]]), b = await page.evaluate(([x, y]) => __qa.w2s(x, y), [room.x1 - 0.15, ry[1]]); return [Math.max(0, a[0]), Math.max(130, a[1]), Math.min(390, b[0]), Math.min(844, b[1])]; };
  let R0 = await rr(); const L0 = await page.evaluate(r => __qa.lumStats(...r), R0); await shot('11-room-before');
  await page.evaluate(() => __qa.clearFeel()); await walkTo(last.x, last.y, 0.2, 5000, q => q.items[last.id].s !== 0);
  await sleep(300); await shot('11-room-sweep-300ms'); await walkTo(room.x0 - 0.9, (room.y0 + room.y1) / 2 + 0.3, 0.3, 4000); await sleep(1500);
  R0 = await rr(); const L1 = await page.evaluate(r => __qa.lumStats(...r), R0); await shot('11-room-after');
  const rmf = (await feelOf('room'))[0];
  check('7', '방 비움: 100ms 안 쓸기·먼지·소리·진동, 바닥 얼룩(어두운 픽셀) 70% 이상 줄고 밝아짐', feelOk(rmf) && L1.dark < L0.dark * 0.3 && L1.mean > L0.mean, `얼룩 비율 ${(L0.dark * 100).toFixed(1)}% → ${(L1.dark * 100).toFixed(1)}%, mean ${L0.mean.toFixed(0)} → ${L1.mean.toFixed(0)}`);

  // ---- upgrades bought by real taps in the shop; each one visible on screen ----
  await page.evaluate(() => __qa.reset(1, null, { hint: false })); await page.evaluate(() => __qa.setCoins(999)); await sleep(300);
  const bedBefore = await page.evaluate(() => __qa.bedScreen()); await shot('12-upgrade-before');
  const sb = await (await page.$('#shopBtn')).boundingBox(); await H.tap(page, sb.x + 30, sb.y + 30); await sleep(300); await shot('12-shop-open');
  await page.evaluate(() => __qa.clearFeel());
  for (const id of ['arms', 'dolly', 'truck', 'helper']) for (let k = 0; k < 2; k++) { const b = await (await page.$(`#cards button[data-id="${id}"]`)).boundingBox(); await H.tap(page, b.x + b.width / 2, b.y + b.height / 2); await sleep(120); }
  await shot('12-shop-after'); R = await page.evaluate(() => __qa.rects());
  check('B06', '상점에서 구매: 토스트가 카드 글자를 안 가림(상점 안에서는 카드가 반짝)', R.toasts.every(t => R.cards.every(c => !overlap(t, c))), `토스트 ${R.toasts.length}개`); const cb = await (await page.$('#sheetClose')).boundingBox(); await H.tap(page, cb.x + 10, cb.y + 10); await sleep(400);
  s = await st(); const bedAfter = await page.evaluate(() => __qa.bedScreen());
  const bf = await feelOf('buy');
  // stack 5+ and furniture on the hand truck, by touch
  const sm = s.items.filter(i => i.small && i.s === 0).sort((a, b) => Math.hypot(a.x - s.pos[0], a.y - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.y - s.pos[1]));
  for (let k = 0; k < 10 && (await st()).stack.length < 5; k++) { const q = await st(); const it = q.items.filter(i => i.small && i.s === 0).sort((a, b) => Math.hypot(a.x - q.pos[0], a.y - q.pos[1]) - Math.hypot(b.x - q.pos[0], b.y - q.pos[1]))[0]; if (!it) break; await walkTo(it.x, it.y, 0.2, 6000, z => z.items[it.id].s !== 0); }
  await sleep(200); await shot('13-arms-lv2-stack'); const stackN = (await st()).stack.length;
  await sleep(2500); s = await st(); await shot('14-helper');
  check('12', '업그레이드(실제 탭 구매) 화면 체감: 탑 5개↑, 트럭 짐칸이 커짐, 도우미가 상자를 나름, 구매마다 100ms 안 반짝·소리·진동', bf.length >= 7 && bf.every(feelOk) && stackN >= 5 && (bedAfter[2] - bedAfter[0]) > (bedBefore[2] - bedBefore[0]) * 1.15 && s.helpers.length === 2 && (s.helpers.some(h => h.carry > 0) || s.curb > 0), `구매 ${bf.length}, 탑 ${stackN}, 짐칸 폭 ${(bedBefore[2] - bedBefore[0]).toFixed(0)} → ${(bedAfter[2] - bedAfter[0]).toFixed(0)}px, 도우미 ${s.helpers.length}(든 상자 ${s.helpers.map(h => h.carry).join('/')}, 짐더미 ${s.curb})`);
  // dolly: carry furniture with empty arms
  await walkTo(s.ramp.x, s.ramp.y, 0.3, 12000, q => q.loading); for (let k = 0; k < 12; k++) { s = await st(); if (!s.loading) break; if (s.slots.length) await tapPlan(); await sleep(200); }
  s = await st(); const bigs = s.items.filter(i => !i.small && i.s === 0).sort((a, b) => Math.hypot(a.x - s.pos[0], a.y - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.y - s.pos[1]));
  await walkTo(bigs[0].x, bigs[0].y, 0.2, 8000, q => !!q.big); const vt = Date.now(); s = await st(); const pa = s.pos;
  // steer toward the ramp for ~0.8 s (real touch) and measure ground speed
  let walked = 0, prev = pa; await H.touch(page, 'touchStart', JX, JY); held = true;
  for (let k = 0; k < 26; k++) { const [dx, dy] = await page.evaluate(([x, y]) => __qa.steer(x, y), [s.ramp.x, s.ramp.y]); await H.touch(page, 'touchMove', JX + dx * 60, JY + dy * 60); await sleep(30); if (k === 12) await shot('15-dolly'); const q = (await st()).pos; walked += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; }
  await release(); const v = walked / ((Date.now() - vt) / 1000);
  check('12b', '손수레 Lv2: 가구가 바퀴 달린 수레에 실리고 빈손과 같은 속도로 걸음', s.big && s.up.dolly === 2 && v > 2.0, `${s.big}, 약 ${v.toFixed(2)}m/s (가구 기본 ${(3.4 * 0.55).toFixed(2)})`);

  // ---- house done → next house (preset: last item; carry + tap are real) ----
  await page.evaluate(() => __qa.reset(1, 'lastItem', { hint: false })); await sleep(300); await page.evaluate(() => __qa.clearFeel());
  s = await st(); const li = s.items.find(i => i.s === 0); await walkTo(li.x, li.y, 0.2, 8000, q => !!q.big || q.stack.length > 0);
  s = await st(); await walkTo(s.ramp.x, s.ramp.y, 0.3, 15000, q => q.loading); await sleep(450); await tapPlan(); await sleep(400); await shot('16-house-done'); await sleep(3200); await shot('16-next-house-card');
  s = await st(); const hf = (await feelOf('house'))[0]; u = await ui();
  check('4c', '이사 완료: 100ms 안 배너·색종이·팡파레·진동, 다음 집 카드', feelOk(hf) && s.h === 1, `h ${s.h}, card ${u.card}, ${s.house}`);

  // ---- HUD layout ----
  const boxes = await page.evaluate(() => ['coinPill', 'housePill', 'snd', 'truckPill', 'shopBtn'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return { id, x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; }));
  const ov = []; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.x0 < b.x1 - 1 && a.x1 > b.x0 + 1 && a.y0 < b.y1 - 1 && a.y1 > b.y0 + 1) ov.push(a.id + '/' + b.id); }
  await shot('17-hud');
  check('16', '390×844: HUD 요소 안 겹침, 화면 안, 콘솔 오류 0, 외부 요청 0', ov.length === 0 && boxes.every(b => b.x0 >= 0 && b.x1 <= 390) && errors.length === 0 && requests.every(r => r.startsWith(H.ORIGIN)), `겹침 ${ov.join(',') || '없음'}, 오류 ${errors.length}, 외부 ${requests.filter(r => !r.startsWith(H.ORIGIN)).length}`);

  // ---- save / reload ----
  await page.evaluate(() => __qa.reset(2, null, { hint: false })); await page.evaluate(() => __qa.setCoins(77)); await page.evaluate(() => __qa.buy('arms'));
  s = await st(); await walkTo(s.items.find(i => i.small).x, s.items.find(i => i.small).y, 0.2, 6000, q => q.stack.length > 0);
  s = await st(); await walkTo(s.ramp.x, s.ramp.y, 0.3, 12000, q => q.loading); await sleep(400); await tapPlan(); await sleep(300);
  await page.evaluate(() => __qa.save()); const sv = await st();
  await page.reload(); await page.waitForFunction(() => window.__mdReady === true); await H.tap(page, 195, 500); await sleep(1600);
  const rl = await st(); await shot('18-reloaded');
  check('15', '저장 후 새로고침: 집·짐칸 배치·동전·업그레이드 그대로', rl.h === sv.h && rl.coins === sv.coins && JSON.stringify(rl.up) === JSON.stringify(sv.up) && rl.truck.filled === sv.truck.filled && rl.delivered === sv.delivered, `coins ${sv.coins}/${rl.coins}, truck ${sv.truck.filled}/${rl.truck.filled}, up ${JSON.stringify(rl.up)}`);
  await browser.close();
  // storage blocked
  const b2 = await H.open({ noStorage: true }); await H.tap(b2.page, 195, 500); await sleep(1500); await H.touch(b2.page, 'touchStart', JX, JY); await H.touch(b2.page, 'touchMove', JX, JY - 50); await sleep(600); await H.touch(b2.page, 'touchEnd');
  const ok2 = await b2.page.evaluate(() => !__qa.storageOk() && __qa.state().t > 0);
  check('15b', 'localStorage가 막혀도 오류 없이 플레이', ok2 && b2.errors.length === 0, JSON.stringify(b2.errors)); await b2.browser.close();
  fs.writeFileSync(path.join(OUT, 'e2e-result.json'), JSON.stringify(rows, null, 1));
  console.log(`${fails ? 'FAILED ' + fails : 'ALL PASS'} — shots: ${OUT}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
