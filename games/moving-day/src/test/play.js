// Real-touch free play of house 1 (no setters, no presets): walk with the floating joystick, pick up,
// carry to the ramp, tap the ★ spot for every item, until the house is moved. Judges feel from real play.
// Usage: node test/play.js [outDir]   (TS = time scale, default 1.5)
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'moving-day-play'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 700, TS = +(process.env.TS || 1.5);
let fails = 0; const rows = [];
function check(id, name, ok, detail) { rows.push({ id, name, ok, detail }); if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
(async () => {
  const { page, errors, browser } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui());
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  await H.tap(page, 195, 500); await sleep(1500); await page.evaluate(x => __qa.setTimeScale(x), TS);
  await shot('p0-start');
  let held = false; const shots = {}; let swayMax = 0, turns = 0;
  async function release() { if (held) { await H.touch(page, 'touchEnd'); held = false; } }
  async function walkTo(x, y, arrive, ms, until) {
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 15000)) {
      const s = await st(); if (s.loading || s.cine > 0 || (until && until(s))) break;
      const [dx, dy, d] = await page.evaluate(([x, y]) => __qa.steer(x, y), [x, y]);
      if (Math.hypot(x - s.pos[0], y - s.pos[1]) < arrive) break;
      if (!held) { await H.touch(page, 'touchStart', JX, JY); held = true; await sleep(20); }
      await H.touch(page, 'touchMove', JX + dx * 55, JY + dy * 55);
      const u = await ui(); swayMax = Math.max(swayMax, Math.abs(u.swayNow));
      if (s.stack.length >= 2 && !shots.sway && Math.abs(u.swayNow) > 4) { shots.sway = 1; await shot('p2-stack-sway'); }
      await sleep(30);
    }
    await release();
  }
  async function load() {
    for (let k = 0; k < 40; k++) {
      let s = await st(); if (!s.loading) { await sleep(80); s = await st(); if (!s.loading) break; }
      if (!s.cands.length) { await sleep(100); continue; }
      if (!shots.load) { shots.load = 1; await sleep(350); await shot('p3-loading'); }
      const c = s.cands[0].idx, [x, y] = await page.evaluate(k => __qa.cellScreen(k), c[Math.floor(c.length / 2)]);
      await page.evaluate(() => __qa.clearShake());
      await H.tap(page, x, y); await sleep(70);
      const u = await ui(); rows.push({ tapShake: u.shake });
      if (!shots.snap) { shots.snap = 1; await shot('p4-snap-70ms'); }
      const s2 = await st();
      if (s2.stats.rows > 0 && !shots.row) { shots.row = 1; await sleep(120); await shot('p5-row-clear'); }
      if (s2.truck.state === 'leaving' && !shots.depart) { shots.depart = 1; await sleep(500 / TS); await shot('p6-truck-depart'); }
      await sleep(260 / TS);
    }
  }
  const t0 = Date.now();
  while (Date.now() - t0 < 360000) {
    let s = await st(); if (s.h > 0 || s.complete) break;
    if (s.cine > 0) { if (!shots.house) { shots.house = 1; await sleep(300); await shot('p8-house-done'); } await sleep(200); continue; }
    if (s.loading) { await load(); continue; }
    const full = s.big || s.stack.length >= s.cap || (s.stack.length && !s.items.some(i => i.s === 0 && i.small));
    const any = s.items.filter(i => i.s === 0 && (!s.stack.length || i.small));
    if (full || !any.length) {
      if (!any.length && !s.stack.length && !s.big && s.truck.state === 'parked' && s.truck.placed && s.remaining === 0) { await sleep(200); continue; }
      await walkTo(s.ramp.x, s.ramp.y, 0.35, 15000, q => q.loading);
      if (s.truck.state !== 'parked') await sleep(300);
      continue;
    }
    any.sort((a, b) => Math.hypot(a.x - s.pos[0], a.y - s.pos[1]) - Math.hypot(b.x - s.pos[0], b.y - s.pos[1]));
    const it = any[0], n0 = s.stack.length;
    await walkTo(it.x, it.y, 0.25, 9000, q => q.items[it.id].s !== 0);
    s = await st();
    if (!shots.pick && s.stack.length > n0) { shots.pick = 1; await shot('p1-pickup'); }
    if (!shots.lift && s.big) { shots.lift = 1; await sleep(150); await shot('p1b-lift-furniture'); }
    const cleaned = s.rooms.filter(r => r.clean).length;
    if (cleaned && !shots.room) { shots.room = 1; await sleep(250); await shot('p7-room-clean'); }
  }
  await release();
  await sleep(2500 / TS); await shot('p9-next-house');
  const s = await st(), feel = await page.evaluate(() => __qa.feel());
  const types = {}; for (const f of feel) (types[f.type] = types[f.type] || []).push(f);
  const need = ['pick', 'lift', 'place', 'snug', 'row', 'depart', 'arrive', 'room', 'house'];
  const bad = need.filter(t => !types[t] || types[t].some(f => f.lat > 100 || !f.fx.length || !f.snd.length || (t !== 'arrive' && !f.vib.length)));
  const taps = types.place ? types.place.map(f => f.tap).filter(x => x != null) : [];
  const shakes = rows.filter(r => r.tapShake != null).map(r => r.tapShake);
  check('P1', '실제 터치만으로 집 1 이사 완료(다음 집으로 넘어감)', s.h === 1 || s.complete, `게임 시간 ${s.t.toFixed(0)}s, 왕복 ${s.stats.trips}, 넣기 ${s.stats.placed}, 한 줄 꽉 ${s.stats.rows}, 딱 맞았다 ${s.stats.perfect}`);
  check('P2', '핵심 동작 9종이 100ms 안에 화면+소리(+진동) 기록', bad.length === 0, need.map(t => `${t} ${types[t] ? types[t].length : 0}`).join(', ') + (bad.length ? ' / 빠짐: ' + bad.join(',') : ''));
  check('P3', '탭 → 짐칸에 박힘 100ms 안, 흔들림 3px 이상', taps.length > 0 && Math.max(...taps) < 100 && Math.min(...shakes) >= 3, `탭→넣기 최대 ${taps.length ? Math.max(...taps).toFixed(0) : '-'}ms, 흔들림 최소 ${Math.min(...shakes).toFixed(1)}px`);
  check('P4', '짐을 든 채 걷는 동안 탑 기울기 4° 이상', swayMax >= 4, `최대 ${swayMax.toFixed(1)}°`);
  check('P5', '콘솔 오류 0', errors.length === 0, JSON.stringify(errors));
  fs.writeFileSync(path.join(OUT, 'play-result.json'), JSON.stringify(rows.filter(r => r.id), null, 1));
  console.log(`${fails ? 'FAILED ' + fails : 'ALL PASS'} — shots: ${OUT}`);
  await browser.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
