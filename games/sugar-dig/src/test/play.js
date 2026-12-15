// Real-touch free play of the first 2 runs + the workshop in between (no setters, no jumps), like a novice:
// tap a cell next to the tunnel (prefer the material the next spoon needs), sometimes drag a short path,
// go back to the workshop when the spoon cools, buy what turns gold, go down again. Judges feel from real play.
// Usage: node test/play.js [outDir]   (TS = time scale, default 3)
const fs = require('fs'), path = require('path'), os = require('os');
const H = require('./harness');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'sugar-dig-play'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TS = +(process.env.TS || 3);
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
(async () => {
  const { page, errors, browser } = await H.open({ dpr: 2 });
  const ev = (f, a) => page.evaluate(f, a);
  const st = () => ev(() => __qa.state()), ui = () => ev(() => __qa.ui()), feel = () => ev(() => __qa.feel());
  const shots = {}; const shot = async n => { if (shots[n]) return; shots[n] = 1; await page.screenshot({ path: path.join(OUT, n + '.png') }); };
  await sleep(400); await shot('p0-title');
  const u0 = await ui(); await H.tap(page, u0.start.x + u0.start.w / 2, u0.start.y + u0.start.h / 2); await sleep(300);
  await ev(x => __qa.setTimeScale(x), TS); await shot('p1-start');
  const lat = [], buyLat = [], mats = new Set(); let taps = 0, drags = 0, buys = 0, shops = 0, k = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const s = await st();
    if (s.phase === 'run') {
      if (shops >= 2) break; // the 3rd run has started: 2 runs + 2 workshop visits done
      if (s.action || s.queue) { await sleep(60); continue; }
      const cells = await ev(() => __qa.cells()), need = Object.keys((await ui()).cards.find(c => c.id === 'spoon').cost || {});
      const cand = cells.filter(c => c.frontier && c.ok); if (!cand.length) { await sleep(100); continue; }
      const d = c => Math.abs(c.i - s.pos.i) + Math.abs(c.j - s.pos.j) + (need.includes(c.m) ? -3 : 0) + ((k * 7 + c.i * 3) % 5) * 0.3;
      cand.sort((a, b) => d(a) - d(b)); const c = cand[0]; k++;
      await ev(() => __qa.clearFeel());
      if (k % 6 === 0) { // a short drag: this cell, then one more below/beside it if it is diggable
        const nx = cells.find(q => q.i === c.i && q.j === c.j + 1 && q.ok) || cells.find(q => q.j === c.j && Math.abs(q.i - c.i) === 1 && q.ok);
        await H.touch(page, 'touchStart', c.x, c.y);
        if (nx) { for (let t = 1; t <= 4; t++) { await H.touch(page, 'touchMove', c.x + (nx.x - c.x) * t / 4, c.y + (nx.y - c.y) * t / 4); await sleep(16); } drags++; }
        await H.touch(page, 'touchEnd');
      } else await H.tap(page, c.x, c.y);
      taps++; mats.add(c.m);
      const dn = await ev(() => __qa.ui().downAt); await sleep(60);
      const f = await feel(), u = await ui(); const r = f.find(e => e.k === 'tapFx'), so = f.find(e => e.k === 'sound:strike' || e.k === 'sound:tick');
      lat.push(Math.max(r ? r.t - dn : 999, so ? so.t - dn : 999, u.firstFrameAfterDown)); if (taps === 1) await shot('p2-first-tap-60ms');
      const t1 = Date.now(); while (Date.now() - t1 < 3000) { const ss = await st(); if (!ss.action && !ss.queue || ss.phase !== 'run') break; await sleep(50); }
      const ff = await feel();
      if (ff.some(e => e.k === 'combo')) await shot('p3-combo');
      if (s.warmth / s.cap < 0.25) await shot('p4-low-warmth');
      if (taps === 12) await shot('p5-digging');
    } else if (s.phase === 'shop') {
      shops++; await sleep(500); await shot('p6-shop-' + shops);
      for (let n = 0; n < 6; n++) { // buy what is gold: spoon first, then the cheapest
        const uu = await ui(); const can = uu.cards.filter(c => c.can); if (!can.length) break;
        const tot = c => Object.values(c.cost).reduce((a, b) => a + b, 0); const c = can.find(c => c.id === 'spoon') || can.sort((a, b) => tot(a) - tot(b))[0];
        await ev(() => __qa.clearFeel()); await H.tap(page, c.cx, c.cy); const tt = await ev(() => __qa.ui().downAt); await sleep(60);
        const bf = (await feel()).find(e => e.k === 'buy'); if (bf) { buys++; buyLat.push(bf.t - tt); if (buys === 1) await shot('p7-first-buy'); } else break;
        await sleep(250);
      }
      const uu = await ui(); await H.tap(page, uu.descend.x + uu.descend.w / 2, uu.descend.y + uu.descend.h / 2);
      await sleep(1200 / TS + 400); await shot('p8-descend-' + shops);
    } else await sleep(100);
  }
  const s = await st();
  check('PL1', '실제 터치만으로 처음 두 판을 파고 공방을 두 번 들러 업그레이드 1개 이상 구매', shops >= 2 && buys >= 1, `게임 시간 ${(s.t / 60).toFixed(2)}분, 판 ${s.runN}, 탭 ${taps}(드래그 ${drags}), 판 칸 ${s.cells}, 재질 ${[...mats].join('/')}, 구매 ${buys}개, 숟가락 ${s.spoon}, 온기 통 ${s.cap}`);
  check('PL2', '모든 탭에서 100ms 안에 고리·소리·첫 프레임', lat.every(x => x < 100), `최대 ${Math.max(...lat).toFixed(1)}ms (${lat.length}회)`);
  check('PL3', '모든 구매 탭이 100ms 안에 반응', buyLat.length > 0 && buyLat.every(x => x < 100), `최대 ${buyLat.length ? Math.max(...buyLat).toFixed(0) : '-'}ms`);
  check('PL4', '콘솔 오류 0', errors.length === 0, errors.join(' | '));
  console.log('shots:', Object.keys(shots).join(', '), '→', OUT);
  await browser.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
