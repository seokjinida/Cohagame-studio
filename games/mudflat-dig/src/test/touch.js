// Real-touch play of the first tides on a 390x844 phone: every input is a CDP touch event on what is on screen
// (signs with labels, the "잡아!" ring, the 뭍으로 button, shop cards, the next-tide button).
// __qa is used only to read what a player would see. Screenshots go to [dir].
// Usage: LIBS=/path/to/node_modules node test/touch.js [dir] [tides]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'mudflat-dig-touch');
const TIDES = +(process.argv[3] || 2);
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }

(async () => {
  const { page, errors, browser } = await H.open({ vibrateLog: true });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await H.tap(page, 195, 560); await sleep(300);
  await page.evaluate(() => __qa.setTimeScale(2.5));   // SwiftShader renders slowly; keep the tide pace close to a real phone
  const t0 = Date.now(); let n = 0, lastShot = 0, taps = 0, buys = 0, maxIdle = 0, lastProg = Date.now(), lastSig = '';
  while (Date.now() - t0 < 8 * 60e3) {
    const s = await page.evaluate(() => __qa.state()), u = await page.evaluate(() => __qa.ui());
    const sig = `${s.bN}|${Object.values(s.store).join(',')}|${s.tide}|${JSON.stringify(s.lv)}|${s.p.x.toFixed(1)},${s.p.z.toFixed(1)}|${u.shopOpen}`;
    if (sig !== lastSig) { lastSig = sig; lastProg = Date.now(); } maxIdle = Math.max(maxIdle, Date.now() - lastProg);
    if (Date.now() - lastShot > 15000) { lastShot = Date.now(); await page.screenshot({ path: path.join(OUT, `t${String(n++).padStart(2, '0')}-${u.shopOpen ? 'shop' : 'flat'}.png`) }); }
    if (u.shopOpen) {
      if (s.tide > TIDES) break;
      const c = u.cards.find(c => c.can && c.goal) || u.cards.find(c => c.can);
      if (c) { await H.tap(page, c.cx, c.cy); buys++; taps++; await sleep(500); continue; }
      await sleep(600);
      if (s.tideOver || s.water < 3) { if (s.tide >= TIDES) break; await H.tap(page, u.bNext.cx, u.bNext.cy); }
      else await H.tap(page, u.bOut.cx, u.bOut.cy);
      taps++; await sleep(1200); continue;
    }
    if (s.phase !== 'flat') { await sleep(200); continue; }
    if (u.grab) { await H.tap(page, u.grabPos.cx, u.grabPos.cy); taps++; await sleep(200); continue; }
    if (s.act && s.act.type === 'dig') { const sp = (await page.evaluate(() => __qa.spots())).find(q => q.id === s.act.spot); if (sp) { await H.tap(page, sp.sx, sp.sy); taps++; } await sleep(220); continue; }
    if (s.act && s.act.type !== 'walk' || s.swept) { await sleep(200); continue; }
    const home = s.bN >= s.cap || u.warn || s.water - s.p.z < 6;
    if (home) { if (!(s.act && s.act.type === 'walk' && s.act.spot == null)) { await H.tap(page, u.home.cx, u.home.cy); taps++; } await sleep(400); continue; }
    if (s.act && s.act.type === 'walk') { await sleep(250); continue; }
    // choose a sign on screen: needed (gold ring) > known > unknown, nearest first; skip locked ones
    const sp = (await page.evaluate(() => __qa.spots())).filter(q => q.st === 'sign' && q.on && q.ok && (q.kind !== 'mat' || s.salt > 0) && q.z < s.water - 3);
    const need = s.goal && s.goal.id !== 'golden' ? await page.evaluate(id => __qa.sim.missing(__qa.st, id, true), s.goal.id) : {};
    sp.sort((a, b) => ((need[a.kind] ? 0 : 6) + Math.hypot(a.x - s.p.x, a.z - s.p.z)) - ((need[b.kind] ? 0 : 6) + Math.hypot(b.x - s.p.x, b.z - s.p.z)));
    if (sp[0]) { await H.tap(page, sp[0].sx, sp[0].sy); taps++; }
    else if (u.arrow) { await H.tap(page, 195, 300); taps++; }   // walk seaward toward the arrow
    await sleep(350);
  }
  const s = await page.evaluate(() => __qa.state());
  await page.screenshot({ path: path.join(OUT, 'end.png') });
  const kinds = Object.keys(s.found).length, bought = Object.values(s.lv).reduce((a, b) => a + b, 0);
  check('T1', `실제 터치로 ${TIDES}물까지 플레이: 2종 이상 잡고 도구 1개 이상 삼`, kinds >= 2 && bought >= 1, `물때 ${s.tide}, 발견 ${kinds}종, 도구 단계 합 ${bought}, 탭 ${taps}번, 실제 ${((Date.now() - t0) / 1000).toFixed(0)}초`);
  check('T2', '멈춰 버린 구간 없음 (상태 변화 없이 20초 이상 없음)', maxIdle < 20000, `최대 ${(maxIdle / 1000).toFixed(1)}초`);
  check('T3', '콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
