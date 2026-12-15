// Real-touch free play of the first 2 dreams (no setters, no jumps): hold the screen to dig, let go now and then,
// and tap an upgrade card when it turns gold, like a relaxed novice. Judges feel from real play.
// Usage: node test/play.js [outDir]   (TS = time scale, default 3)
const fs = require('fs'), path = require('path'), os = require('os');
const H = require('./harness');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'dream-dig-play'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TS = +(process.env.TS || 3);
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
(async () => {
  const { page, errors, browser } = await H.open({ dpr: 2 });
  const st = () => page.evaluate(() => __qa.state()), ui = () => page.evaluate(() => __qa.ui()), feel = () => page.evaluate(() => __qa.feel());
  const shots = {}; const shot = async n => { if (shots[n]) return; shots[n] = 1; await page.screenshot({ path: path.join(OUT, n + '.png') }); };
  await shot('p0-title'); await H.tap(page, 195, 614); await sleep(300); await page.evaluate(x => __qa.setTimeScale(x), TS);
  await shot('p1-start');
  const lat = [], buyLat = []; let seen = 0, holds = 0, buys = 0, peels = 0, layer1At = -1;
  const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < 300000) {
    const s = await st(); if (s.layer >= 2) { await sleep(1800 / TS * 1.2); await shot('p9-dream3-ribbon'); break; }
    // hold for 2–4 s real (6–12 s game), finger wanders a little
    const x = 150 + (k * 37) % 90, y = 330 + (k * 53) % 200; k++;
    await page.evaluate(() => __qa.clearFeel());
    await H.touch(page, 'touchStart', x, y); holds++;
    const d = await page.evaluate(() => __qa.ui().downAt); await sleep(50);
    const f = await feel(), u = await ui(); const sc = f.find(e => e.k === 'scraps'), so = f.find(e => e.k === 'sound:tear');
    lat.push(Math.max(sc ? sc.t - d : 999, so ? so.t - d : 999, u.firstFrameAfterDown)); if (holds === 1) await shot('p2-first-touch-50ms');
    const holdMs = 2000 + (k % 3) * 1000, h0 = Date.now(); let bought = false;
    while (Date.now() - h0 < holdMs) {
      await sleep(120); const ff = await feel();
      if (ff.some(e => e.k === 'rip')) await shot('p3-paper-rip');
      if (ff.some(e => e.k === 'find')) await shot('p4-find');
      if (ff.some(e => e.k === 'peel')) { if (!shots['p6-peel']) { await sleep(450); await shot('p6-peel'); } }
      if (ff.some(e => e.k === 'ribbon')) { const ss = await st(); if (ss.layer === 1) { if (layer1At < 0) layer1At = ss.t; await shot('p7-dream2-ribbon'); } }
      const uu = await ui(); if (uu.cards.some(c => c.can)) { bought = true; break; }
    }
    await H.touch(page, 'touchEnd');
    if (bought) { // look at the tray, tap the gold card (cheapest), like a novice
      await sleep(250); const uu = await ui(); const c = uu.cards.filter(c => c.can).sort((a, b) => a.cost - b.cost)[0];
      if (c) { await page.evaluate(() => __qa.clearFeel()); const tt = await page.evaluate(() => performance.now()); await H.tap(page, c.cx, c.cy); await sleep(60);
        const bf = (await feel()).find(e => e.k === 'buy'); if (bf) { buys++; buyLat.push(bf.t - tt); if (buys === 1) await shot('p5-first-buy'); if (buys === 4) await shot('p8-four-upgrades'); } }
    } else await sleep(400 + (k % 3) * 200); // a short rest: the moles keep digging
    const ss = await st(); if (ss.layer === 1) await shot('p7b-dream2-dig');
  }
  const s = await st(), f = await page.evaluate(() => __qa.state());
  check('F5', '실제 터치만으로 1~2번째 꿈을 끝내고 업그레이드 3개 이상 구매', s.layer >= 2 && buys >= 3, `게임 시간 ${(s.t / 60).toFixed(2)}분(꿈별 ${s.layerT.slice(1).map((x, i, a) => ((x - (i ? a[i - 1] : 0)) / 60).toFixed(2)).join(', ')}분), 누르기 ${holds}회, 구매 ${buys}개, 발견물 ${s.finds}개, 기념품 ${s.keepsakes.length}개, 조각 ${Math.round(s.total)}`);
  check('F1p', '모든 누르기에서 100ms 안에 조각·찢기 소리·첫 프레임', lat.every(x => x < 100), `최대 ${Math.max(...lat).toFixed(1)}ms (${lat.length}회)`);
  check('F2p', '모든 구매 탭이 100ms 안에 반응', buyLat.every(x => x < 100), `최대 ${buyLat.length ? Math.max(...buyLat).toFixed(0) : '-'}ms`);
  check('F6p', '콘솔 오류 0', errors.length === 0, errors.join(' | '));
  console.log('shots:', Object.keys(shots).join(', '), '→', OUT);
  await browser.close(); console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
