// Real-touch free play of zone 1 (no setters): serpentine mowing, unloading, pads, toy return, leftovers, restore.
// Judges feel from real play screenshots. Usage: node test/play.js [outDir]   (TS=time scale, default 2)
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'lawn-revive-play'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const JX = 195, JY = 640, TS = +(process.env.TS || 2);
let fails = 0; const rows = [];
function check(id, name, ok, detail) { rows.push({ id, name, ok, detail }); if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
(async () => {
  const { page, errors, browser } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui());
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  await H.tap(page, 195, 500); await sleep(300); await page.evaluate(x => __qa.setTimeScale(x), TS);
  let held = false;
  async function steer(x, z) { const s = await st(); const dx = x - s.pos[0], dz = z - s.pos[1], d = Math.hypot(dx, dz); if (!held) { await H.touch(page, 'touchStart', JX, JY); held = true; await sleep(20); } const k = Math.min(1, d / 0.7) * 50 + 10; await H.touch(page, 'touchMove', JX + dx / d * k, JY + dz / d * k); return d; }
  async function release() { if (held) { await H.touch(page, 'touchEnd'); held = false; } }
  async function goTo(x, z, arrive, ms) { const t0 = Date.now(); let d = 1e9; while (Date.now() - t0 < (ms || 12000)) { const s = await st(); if (s.cine > 0) { await release(); await sleep(80); continue; } d = await steer(x, z); if (d < arrive) break; await sleep(30); } return d; }
  const clipPx = [], puffs = [], shots = {}; let mowShots = 0, lastMowShot = 0, sawLeft = false;
  async function sample(tag) { const u = await ui(); if (u.clipPx.length) { clipPx.push(...u.clipPx); puffs.push(u.puffs); } if (tag && Date.now() - lastMowShot > 2500 && mowShots < 4 && u.clips > 0) { lastMowShot = Date.now(); await shot('p1-mow-' + mowShots++); } if (u.left > 0 && !sawLeft) { sawLeft = true; await release(); await sleep(150); await shot('p4-left-highlight'); shots.left = u.left; } return u; }
  async function service() {
    let s = await st();
    if (s.full) {
      if (!shots.full) { shots.full = 1; await shot('p2-full'); }
      await goTo(s.baler.x, s.baler.z + 1.9, 0.8); await release();
      for (let i = 0; i < 30; i++) { s = await st(); if (s.hopper < 0.5 && s.baler.buf < 10 && s.baler.pallet === 0) break; await sleep(80); }
      if (!shots.unload) { shots.unload = 1; await shot('p3-unload'); }
      for (const p of s.pads.filter(p => p.zone === 0 && p.revealed && !p.built)) { s = await st(); if (!s.bales) break; await goTo(p.x, p.z + (p.r || 0) + 0.9, 0.6, 8000); await release(); for (let i = 0; i < 25; i++) { s = await st(); if (!s.bales || s.pads.find(q => q.id === p.id).built) break; await sleep(100); } if (s.pads.find(q => q.id === p.id).built && !shots.build) { shots.build = 1; await sleep(200); await shot('p5-build'); } }
    }
    s = await st();
    if (s.toys && s.toys.length) {}
    const u = await ui(); if (u.toys.length) { await goTo(5.6, 39, 1.2, 8000); await release(); await sleep(300); if (!shots.toy) { shots.toy = 1; await shot('p6-toy-return'); } }
  }
  // serpentine rows across zone 1
  const t0 = Date.now(); let rowZ = 35.45, dir = 1;
  while (rowZ < 42.8 && Date.now() - t0 < 300000) {
    const tx = dir > 0 ? 24.5 : 7.5;
    for (let k = 0; k < 400; k++) { const s = await st(); if (s.zones[0].done) break; if (s.full) { await release(); await service(); } const d = await steer(tx, rowZ); await sample(true); if (d < 0.6 || Math.abs(s.pos[0] - tx) < 0.5) break; await sleep(30); }
    if ((await st()).zones[0].done) break;
    rowZ += 0.8; dir = -dir; await goTo(tx, rowZ, 0.6, 4000);
  }
  // leftovers: follow the highlight rings
  for (let k = 0; k < 200; k++) { const s = await st(); if (s.zones[0].done) break; if (s.full) { await release(); await service(); continue; } const b = await page.evaluate(() => __qa.leftBlocks()); if (!b.length) { await goTo(16, 39, 1, 2000); continue; } b.sort((p, q) => Math.hypot(p[0] - s.pos[0], p[1] - s.pos[1]) - Math.hypot(q[0] - s.pos[0], q[1] - s.pos[1])); await goTo(b[0][0], b[0][1], 0.3, 3000); await sample(false); }
  await release();
  const sD = await st(); const tDone = sD.t;
  for (const ms of [200, 900, 1500, 2600]) { await sleep(ms / TS); await shot('p7-restore-' + ms); }
  await sleep(1500); await shot('p8-after-restore');
  await page.evaluate(() => __qa.setTimeScale(1)); await sleep(300); await shot('p9-after-restore-still');
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1] || 0; };
  check('P1', '실제 터치로 구역 1 복원', sD.zones[0].done, `game time ${tDone.toFixed(0)}s, toys ${JSON.stringify((await ui()).toys)}`);
  check('P2', '풀 조각 화면 크기 6~15px, 깎는 동안 먼지 퍼프', med(clipPx) >= 6 && med(clipPx) <= 15 && puffs.some(n => n > 0), `clip px median ${med(clipPx).toFixed(1)}, max ${Math.max(...clipPx).toFixed(1)}, puffs max ${Math.max(...puffs)}`);
  check('P3', '85% 이후 남은 풀 반짝임 표시', sawLeft, `blocks ${shots.left}`);
  check('P4', '콘솔 오류 0', errors.length === 0, JSON.stringify(errors));
  fs.writeFileSync(path.join(OUT, 'play-result.json'), JSON.stringify(rows, null, 1));
  console.log(`${fails ? 'FAILED ' + fails : 'ALL PASS'} — shots: ${OUT}`);
  await browser.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
