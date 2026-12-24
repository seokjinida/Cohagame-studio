// QA recheck (00f658a: ux-7 fixes, B-17, R-06) by real CDP touch at one size.
// Usage: LIBS=... node recheck8.js <w> <h> <dir>
const H = require('../../src/test/harness'); const fs = require('fs'), path = require('path');
const [W, Hh, DIR] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4] || '/tmp/qa8'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (c, name, d) => { res.push({ ok: !!c, name, d }); console.log(`${c ? 'PASS' : 'FAIL'} [${W}x${Hh}] ${name}${d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700) : ''}`); };
const ov = (a, b) => a && b && a.w > 0 && b.w > 0 && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
(async () => {
  const browser = await H.launch();
  let { page, errors, context } = await H.open({ browser, viewport: { width: W, height: Hh } });
  const allErr = [errors];
  const shot = n => page.screenshot({ path: path.join(DIR, `${W}x${Hh}-${n}.png`) });
  const tap = (x, y, hold) => H.tap(page, x, y, hold || 25);
  const ui = () => page.evaluate(() => __qa.ui());
  const idle = async (max = 1200) => { for (let k = 0; k < max; k++) { if (await page.evaluate(() => __qa.idle())) return k; await sleep(15); } return -1; };
  const tapSel = async s => { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, s); if (r) await tap(r.x, r.y); return r; };
  const clearTips = () => page.evaluate(() => { const t = __qa.tips(); const o = {}; for (const k in t) o[k] = null; __qa.tips(o); });
  const tipInfo = () => page.evaluate(() => { const t = document.getElementById('tip'); if (t.classList.contains('hidden')) return null; const r = t.getBoundingClientRect(); return { text: t.textContent, x: r.left, y: r.top, w: r.width, h: r.height }; });
  const scene = () => page.evaluate(() => { const u = __qa.ui(); const rect = e => { if (!e || e.classList.contains('hidden') || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };
    return { bubs: (u.seats || []).filter(x => x && x.bub).map(x => x.bub), coach: rect(document.getElementById('coach')), ctrls: ['bSpin', 'bBook', 'bBasket', 'tTongs', 'tRespin'].map(id => rect(document.getElementById(id))).filter(Boolean), cells: u.cells }; });

  // ---------- 1. title HUD, strip and lamps (B-17)
  {
    const hud = () => page.evaluate(() => { const vis = e => { let p = e; while (p) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) return false; p = p.parentElement; } return true; };
      const o = {}; for (const id of ['eveName', 'spinsLeft', 'hLbl', 'hNum', 'hBar']) o[id] = vis(document.getElementById(id)) ? document.getElementById(id).textContent.trim() || '(bar)' : null;
      o.lamps = [...document.querySelectorAll('#lamps > *')].filter(vis).length; o.title = !document.getElementById('title').classList.contains('hidden'); o.cont = document.getElementById('bContinue').offsetParent !== null; return o; });
    const blank = h => h.title && !h.eveName && !h.spinsLeft && !h.hNum && !h.hLbl && h.hBar === null && h.lamps === 0;
    // the strip is drawn on the canvas: compare its area with the title up against a canvas cleared of a strip. Use pixel variance of the strip band.
    // the strip is drawn on the canvas under the title: read it from a real screenshot of the band (pixel spread of its luminance)
    const stripVar = async () => { const L = await page.evaluate(() => __qa.layout()); const y = Math.round(L.hudB + 6), h = 56; const b64 = (await page.screenshot({ clip: { x: 0, y, width: W, height: h } })).toString('base64');
      return page.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0, s2 = 0, n = 0; for (let j = 0; j < d.length; j += 8) { const v = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]; s += v; s2 += v * v; n++; } return +Math.sqrt(s2 / n - (s / n) ** 2).toFixed(1); }, b64); };
    const cases = [];
    { const f = await H.open({ browser, viewport: { width: W, height: Hh } }); allErr.push(f.errors); const p0 = page; page = f.page; await sleep(400); cases.push(['fresh', await hud(), await stripVar()]); await shot('title-fresh'); await f.context.close(); page = p0; }
    // in a run: the strip's variance for comparison
    await page.evaluate(() => __qa.reset(41, 'late', { noTips: true })); await sleep(600); const runVar = await stripVar(); const runHud = await hud();
    for (const pre of ['tools', 'pick', 'result', 'market3', 'market6', 'late']) {
      await page.evaluate(p => __qa.reset(41, p, { noTips: true }), pre); await sleep(500);
      await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(600);
      const h1 = await hud(), v1 = await stripVar(); if (pre === 'late') await shot('title-saved-run');
      await tapSel('#bContinue'); await sleep(900);
      const m = await page.evaluate(() => { const st = __qa.st, E = __qa.sim.CFG.eve[st.eve]; const t = id => document.getElementById(id).textContent.replace(/\s+/g, ' ').trim(); return { ok: t('eveName').startsWith(`밤 ${st.eve + 1}/6`) && t('spinsLeft') === `남은 판 ${Math.max(0, st.spinsLeft)}` && t('hNum').replace(/\s/g, '').includes(`${st.heart}/${E.target}`) && document.querySelectorAll('#lamps > *').length === 3, hud: [t('eveName'), t('spinsLeft'), t('hNum')], lamps: [...document.querySelectorAll('#lamps .ic')].length }; });
      const h2 = await hud(), v2 = await stripVar();
      cases.push(['saved ' + pre, h1, v1]);
      ok(m.ok && !h2.title && h2.eveName, `B-17: 이어서 하기 (${pre}) → HUD = state, lamps shown`, { m, stripAfter: v2 });
    }
    await page.evaluate(() => __qa.reset(42, 'end', { noTips: true })); await sleep(600);
    await tapSel('#modal [data-act="title"]'); await sleep(800); cases.push(['after end', await hud(), await stripVar()]); await shot('title-after-end');
    await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(600); cases.push(['after end + reload', await hud(), await stripVar()]);
    await tapSel('#bNew'); await sleep(900); const hn = await hud();
    ok(cases.every(c => blank(c[1])), 'B-17: title HUD and lamps blank: fresh, saved run (6 stages), after an ended run, after it + reload', cases.filter(c => !blank(c[1])));
    ok(cases.every(c => c[2] <= cases[0][2] + 5), `B-17: recipe strip blank under the title (pixel spread of the strip band on the title = fresh title ${cases[0][2]} ± 5; in a run ${runVar})`, cases.map(c => c[0] + ':' + c[2]));
    ok(!hn.title && hn.eveName && hn.eveName.startsWith('밤 1/6'), 'B-17: 새로 시작 → HUD of the new run', hn);
  }
  // ---------- 2. evening-4 card tool lines, and that they are true
  {
    await page.evaluate(() => __qa.reset(51, 'market4', { noTips: true })); await sleep(600);
    const card = await page.evaluate(() => [...document.querySelectorAll('.tools3 > span')].map(s => ({ name: s.querySelector('b').textContent, fx: s.querySelector('small') && s.querySelector('small').textContent, fs: s.querySelector('small') && getComputedStyle(s.querySelector('small')).fontSize, r: (() => { const r = s.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; })() })));
    await shot('card-eve4');
    ok(card.length === 3 && card.map(c => c.fx).join('|') === '바꾸기 2번 더|세로줄 다시 담기 2번|오늘 밤 한 요리 ♥ 두 배' && card.every(c => parseFloat(c.fs) >= 13 && c.r[0] >= 0 && c.r[1] <= W), 'evening-4 card: three tool effect lines (13 px, on screen)', card);
    // true in play: tongs card → +2 swaps; 다시 담기 card → +2, one column refilled only (kept dishes stay); 센 불 → that dish ♥ doubled tonight only
    const pickCard = async (o) => { await page.evaluate(o => { __qa.reset(52, 'tools', { noTips: true }); const st = __qa.st; st.eve = 3; st.tools = { tongs: 0, respin: 0 }; st.fire = {}; st.phase = 'pick'; st.offers = [{ k: 'ing', id: 'tteok', n: 3 }, o, { k: 'ing', id: 'eomuk', n: 3 }]; __qa.reopen(); }, o); await sleep(500); await tapSel('#cards .card[data-i="1"]'); await sleep(500); return page.evaluate(() => ({ tools: Object.assign({}, __qa.st.tools), fire: Object.assign({}, __qa.st.fire), phase: __qa.st.phase })); };
    const t1 = await pickCard({ k: 'util', id: 'tongs' });
    const t2 = await pickCard({ k: 'util', id: 'respin' });
    // respin one column: the rest of the board unchanged, the kept dish in that column stays
    await page.evaluate(() => { const st = __qa.st; st.phase = 'ready'; __qa.sync(); }); await sleep(300); let u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(200);
    await page.evaluate(() => { const st = __qa.st; st.board[7] = 'tteokbar'; st.undo = []; __qa.sync(); }); await sleep(300);
    const b0 = await page.evaluate(() => __qa.st.board.slice());
    await tapSel('.tool[data-t="respin"]'); await sleep(200); u = await ui(); await tap(u.cells[2].cx, u.cells[2].cy); await idle(); await sleep(200);
    const b1 = await page.evaluate(() => ({ b: __qa.st.board.slice(), r: __qa.st.tools.respin }));
    const otherSame = b0.every((x, i) => i % 5 === 2 || b1.b[i] === x), keptStays = b1.b[7] === 'tteokbar';
    const t3 = await pickCard({ k: 'util', id: 'fire', r: 'eomuktang' });
    // serve a tteokbar with fire, then after the evening fire is gone
    const fireServe = await page.evaluate(() => { const st = __qa.st; st.phase = 'tool'; st.swaps = 0; st.tools.tongs = 0; st.undo = []; const F = ['banjuk', 'pat', 'honey', 'kkochi']; st.board = st.board.map((_, i) => F[i % 4]); st.board[0] = 'eomuk'; st.board[1] = 'pa'; const p = st.seats.find(Boolean); st.seats = st.seats.map((_, i) => i === 0 ? Object.assign({}, p, { id: 991, order: 'eomuktang', pat: 3, max: 4 }) : null); st.heart = 0; st.spinsLeft = 4; __qa.sync(); return 0; });
    await sleep(400); u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300);
    const fs1 = await page.evaluate(() => ({ heart: __qa.st.heart, h: __qa.sim.CFG.rec.eomuktang.h }));
    const nextFire = await page.evaluate(() => { const S = __qa.sim, st = JSON.parse(JSON.stringify(__qa.st)); st.phase = 'result'; st.result = { pass: true, out: false, last: false }; S.next(st); return Object.keys(st.fire).length; });
    ok(t1.tools.tongs === 2 && t2.tools.respin === 2 && otherSame && keptStays && b1.r === 1 && t3.fire.eomuktang === 1 && fs1.heart === fs1.h * 2 && nextFire === 0,
      'evening-4 lines are true: 집게 +2 바꾸기, 다시 담기 +2 and refills one column only (kept dish stays), 센 불 doubles that dish tonight and ends with the night', { t1: t1.tools, t2: t2.tools, otherSame, keptStays, fire: t3.fire, heart: fs1, nextFire });
  }
  // ---------- 3. waiting-bar tip (first bar drop, once per save, covers no order)
  {
    const firstEve = async (seedTag) => {
      await page.evaluate(() => { localStorage.removeItem('night-market'); }); await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(400);
      await tapSel('#bNew'); await sleep(900); await tapSel('#modal [data-act="open"]'); await sleep(900);
      const seen = []; let overlapBad = [];
      for (let spinK = 0; spinK < 8; spinK++) {
        let ph = await page.evaluate(() => __qa.st.phase); if (ph === 'result' || ph === 'shop') break;
        if (ph === 'pick') { await sleep(450); await tapSel('#bSkip'); await idle(); continue; }
        if (ph === 'tool') { const u = await ui(); await tap(u.spin.cx, u.spin.cy); }
        else if (ph === 'ready') { const u = await ui(); await tap(u.spin.cx, u.spin.cy); }
        for (let k = 0; k < 500; k++) { const s = await page.evaluate(() => ({ pr: __qa.popRects(), idle: __qa.idle(), fr: document.getElementById('cv').getBoundingClientRect().top })); const wb = s.pr.find(p => /줄이 다 줄면/.test(p.text));
          if (wb) { const sc = await scene(); const r = { x: wb.x, y: wb.y + s.fr, w: wb.w, h: wb.h }; if (!seen.length || Date.now() - seen[seen.length - 1].t > 3500) { seen.push({ t: Date.now(), text: wb.text, spin: await page.evaluate(() => __qa.st.spinNo), r }); if (seen.length === 1) await shot('waitbar-tip'); }
            const bad = sc.bubs.filter(b => ov(r, b)).length + (sc.coach && ov(r, sc.coach) ? 1 : 0) + sc.ctrls.filter(c => ov(r, c)).length + s.pr.filter(p => p !== wb && ov(r, { x: p.x, y: p.y + s.fr, w: p.w, h: p.h })).length; if (bad) overlapBad.push({ r, bubs: sc.bubs, coach: sc.coach }); }
          if (s.idle && k > 5) break; await sleep(25); }
        await sleep(200);
      }
      return { seen, overlapBad, tipKey: await page.evaluate(() => __qa.tips().waitBar) };
    };
    const a = await firstEve(1);
    // same save: a new run does not show it again
    await page.evaluate(() => __qa.reset(61, null, {})); await sleep(300);
    await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(400);
    const keep = await page.evaluate(() => __qa.tips().waitBar);
    await tapSel('#bNew'); await sleep(900); await tapSel('#modal [data-act="open"]'); await sleep(900);
    let again = 0; for (let spinK = 0; spinK < 6; spinK++) { const ph = await page.evaluate(() => __qa.st.phase); if (ph === 'pick') { await sleep(450); await tapSel('#bSkip'); await idle(); continue; } if (ph !== 'ready' && ph !== 'tool') break; const u = await ui(); await tap(u.spin.cx, u.spin.cy); for (let k = 0; k < 400; k++) { if ((await page.evaluate(() => __qa.pops())).some(p => /줄이 다 줄면/.test(p))) again++; if (await page.evaluate(() => __qa.idle()) && k > 5) break; await sleep(25); } }
    ok(a.seen.length === 1 && /줄이 다 줄면 손님이 떠나요 · ♥-1/.test(a.seen[0].text) && a.tipKey === 1, 'waiting-bar tip: shown once in the first evening of a fresh save, text right', a.seen.map(x => ({ text: x.text, spin: x.spin })));
    ok(a.overlapBad.length === 0, 'waiting-bar tip covers no order, coach, control or other caption', a.overlapBad.slice(0, 2));
    ok(keep === 1 && again === 0, 'waiting-bar tip: not again in a new run on the same save', { keep, again });
  }
  // ---------- 4. kept-dish tip
  {
    const setup = (board, seats, extra) => page.evaluate(([board, seats, extra]) => { __qa.reset(71, 'late', {}); const st = __qa.st; st.board = board; st.phase = 'tool'; st.undo = []; const p = st.seats.find(Boolean); st.seats = st.seats.map((_, i) => seats[i] ? Object.assign({}, p, { id: 900 + i, order: seats[i], pat: 3, max: 4 }) : null); Object.assign(st, extra); __qa.sync(); }, [board, seats, extra]);
    const F = ['banjuk', 'pat', 'honey', 'kkochi'];
    const fill = m => { const b = []; for (let i = 0; i < 20; i++) b.push(m[i] || F[i % 4]); return b; };
    // by itself, once: a kept 어묵탕 wanted by a customer, idle in the tool phase with no coach
    await clearTips(); await page.evaluate(() => __qa.tips({ swap: 1, tongs: 1, respin: 1, spin: 1, cook: 1, pick: 1, again: 1, rule_pocha: 1, rule_chain: 1, rule_three: 1, rule_tools: 1 }));
    await setup(fill({ 7: 'eomuktang' }), ['eomuktang', 'pocha', null, null], { swaps: 1, spinsLeft: 5 }); await sleep(200);
    await page.evaluate(() => __qa.idleNow()); await sleep(300);
    const k1 = await tipInfo(); const sc1 = await scene(); await shot('kept-tip-self');
    const coachOn = !!sc1.coach;
    ok(k1 && /요리!를 누르면 함께 나가요/.test(k1.text) && !sc1.bubs.some(b => ov(k1, b)) && !(sc1.coach && ov(k1, sc1.coach)) && !sc1.ctrls.some(c => ov(k1, c)), 'kept-dish tip by itself: shown for the wanted kept dish, covers no order, coach or control', { k1, coachOn });
    // it is true: 요리! serves it
    const h0 = await page.evaluate(() => __qa.st.heart); let u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300);
    const sv = await page.evaluate(() => ({ heart: __qa.st.heart, served: !__qa.st.seats.some(c => c && c.id === 900), stillOnBoard: __qa.st.board.includes('eomuktang') }));
    ok(sv.served && !sv.stillOnBoard && sv.heart > h0, 'kept-dish tip is true here: 요리! serves the kept 어묵탕', { h0, ...sv });
    // once: same save, another kept wanted dish → no self tip
    await setup(fill({ 9: 'eomuktang' }), ['eomuktang', null, null, null], { swaps: 1, spinsLeft: 5 }); await page.evaluate(() => __qa.idleNow()); await sleep(300);
    const k2 = await tipInfo(); ok(!k2, 'kept-dish tip by itself only once per save', k2);
    // not shown when nobody wants it (fresh tips)
    await clearTips(); await page.evaluate(() => __qa.tips({ swap: 1, tongs: 1, respin: 1, spin: 1, cook: 1, pick: 1, again: 1, rule_pocha: 1, rule_chain: 1, rule_three: 1, rule_tools: 1 }));
    await setup(fill({ 7: 'eomuktang' }), ['pocha', 'eggbokki', null, null], { swaps: 1, spinsLeft: 5 }); await page.evaluate(() => __qa.idleNow()); await sleep(300);
    const k3 = await tipInfo(); ok(!k3, 'kept-dish tip not shown when no customer wants the kept dish', k3);
    // waits for a coach: with a coach up, no self tip
    await clearTips(); await setup(fill({ 7: 'eomuktang' }), ['eomuktang', null, null, null], { swaps: 1, spinsLeft: 5 }); await page.evaluate(() => __qa.idleNow()); await sleep(300);
    const sc4 = await scene(), k4 = await tipInfo(); ok(!(k4 && sc4.coach && ov(k4, sc4.coach)), 'kept-dish tip never on top of a coach', { coach: !!sc4.coach, tip: k4 && k4.text });
    // by tap (no swaps left: an info tap): wanted → the line, not wanted → formula only
    await page.evaluate(() => __qa.tips({ keptGo: 1, swap: 1, tongs: 1, respin: 1, spin: 1, cook: 1, pick: 1, again: 1, rule_pocha: 1, rule_chain: 1, rule_three: 1, rule_tools: 1 }));
    await setup(fill({ 7: 'eomuktang', 12: 'tteokbokki' }), ['eomuktang', 'pocha', null, null], { swaps: 0, spinsLeft: 5, tools: { tongs: 0, respin: 0 } }); await sleep(300);
    u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(200); const kt = await tipInfo(); const sc5 = await scene();
    await tap(u.cells[12].cx, u.cells[12].cy); await sleep(200); const kn = await tipInfo();
    await shot('kept-tip-tap');
    ok(kt && /함께 나가요/.test(kt.text) && kn && !/함께 나가요/.test(kn.text) && !sc5.bubs.some(b => ov(kt, b)), 'kept-dish tip by tap: wanted dish gets the line (tip stays on the griddle), unwanted dish does not', { wanted: kt && kt.text, other: kn && kn.text });
    // with swaps left a tap on the dish selects it for a swap instead (no tip): note the behaviour
    await setup(fill({ 7: 'eomuktang' }), ['eomuktang', null, null, null], { swaps: 1, spinsLeft: 5 }); await sleep(300); u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(200);
    const ks = await tipInfo(); const selS = (await ui()).sel; console.log(`   info: tap on a wanted kept dish with a swap left → ${ks ? 'tip "' + ks.text + '"' : 'no tip'}, sel=${selS}`);
    await tap(u.cells[7].cx, u.cells[7].cy); await sleep(100);
    // is the line always true? a kept 계란 떡볶이 wanted by one customer, while 어묵탕 next to it makes a 포차 한상 for another
    await page.evaluate(() => __qa.tips({ keptGo: null }));
    await setup(fill({ 7: 'eggbokki', 8: 'eomuktang' }), ['eggbokki', 'pocha', null, null], { swaps: 0, spinsLeft: 5, tools: { tongs: 0, respin: 0 } }); await page.evaluate(() => __qa.idleNow()); await sleep(300);
    const kf = await tipInfo(); const plan = await page.evaluate(() => __qa.marks().list.map(g => g.r));
    u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300);
    const kfs = await page.evaluate(() => ({ eggbokkiServed: !__qa.st.seats.some(c => c && c.id === 900), pochaServed: !__qa.st.seats.some(c => c && c.id === 901) }));
    await shot('kept-tip-conflict');
    ok(!(kf && /함께 나가요/.test(kf.text) && !kfs.eggbokkiServed), 'kept-dish tip is never false: a kept dish wanted by one customer but cooked into a bigger dish for another', { tip: kf && kf.text, plan, ...kfs });
  }
  // ---------- 4b. the same conflict by tap and on evening 3 (kept 떡꼬치 wanted, 고추장 next to it, a 양념 떡꼬치 customer)
  {
    const fill = (m, F) => { const b = []; for (let i = 0; i < 20; i++) b.push(m[i] || F[i % F.length]); return b; };
    await page.evaluate(() => __qa.tips({ keptGo: 1, swap: 1, tongs: 1, respin: 1, spin: 1, cook: 1, pick: 1, again: 1, rule_pocha: 1, rule_chain: 1, rule_three: 1, rule_tools: 1 }));
    await page.evaluate(b => { __qa.reset(72, 'tools', {}); const st = __qa.st; st.board = b; st.phase = 'tool'; st.undo = []; st.swaps = 0; st.tools = { tongs: 0, respin: 0 }; const p = st.seats.find(Boolean); st.seats = st.seats.map((_, i) => i === 0 ? Object.assign({}, p, { id: 900, order: 'tteokbar', pat: 3, max: 4 }) : i === 1 ? Object.assign({}, p, { id: 901, order: 'yangnyeom', pat: 3, max: 4 }) : null); __qa.sync(); }, fill({ 7: 'tteokbar', 8: 'sauce' }, ['banjuk', 'pat', 'honey', 'egg']));
    await sleep(400); let u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(200); const t = await tipInfo(); const plan = await page.evaluate(() => __qa.marks().list.map(g => g.r));
    await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); const r = await page.evaluate(() => ({ tteokbarServed: !__qa.st.seats.some(c => c && c.id === 900), yangServed: !__qa.st.seats.some(c => c && c.id === 901) }));
    await shot('kept-tip-conflict-eve3');
    ok(!(t && /함께 나가요/.test(t.text) && !r.tteokbarServed), 'kept-dish tip by tap is never false (evening 3: kept 떡꼬치 + 고추장, 떡꼬치 and 양념 떡꼬치 customers)', { tip: t && t.text, plan, ...r });
  }
  // ---------- 5. pick-card dish icons for every used ingredient on every evening
  {
    const bad = []; let n = 0;
    for (let e = 0; e < 6; e++) {
      const r = await page.evaluate(e => { __qa.reset(81, 'late', { noTips: true }); const st = __qa.st, C = __qa.sim.CFG; st.eve = e; const strip = []; const addR = r => { if (strip.includes(r)) return; strip.push(r); for (const x of C.rec[r].in) if (C.rec[x]) addR(x); }; Object.keys(C.eve[e].menu).forEach(addR);
        const leaf = (r, o) => { for (const x of C.rec[r].in) { if (C.rec[x]) leaf(x, o); else o[x] = 1; } return o; };
        const used = Object.keys(C.ing).filter(k => strip.some(r => leaf(r, {})[k])); const out = [];
        for (let i = 0; i < used.length; i += 3) { st.phase = 'pick'; st.offers = used.slice(i, i + 3).map(k => ({ k: 'ing', id: k, n: 3 })); __qa.reopen();
          for (const c of document.querySelectorAll('#cards .card')) { const o = st.offers[+c.dataset.i]; const u = c.querySelector('.uses'); out.push({ id: o.id, shown: (u.dataset.rs || '').split(',').filter(Boolean), icons: u.querySelectorAll('.ic').length, mine: strip.filter(r => leaf(r, {})[o.id]), clipped: (() => { const a = u.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.right > b.right + 0.5 || a.left < b.left - 0.5 || u.scrollWidth > u.clientWidth + 1; })() }); } }
        return out; }, e);
      for (const x of r) { n++; if (x.shown.slice().sort().join() !== x.mine.slice().sort().join() || x.icons !== x.mine.length || x.clipped) bad.push(Object.assign({ eve: e + 1 }, x)); }
      if (e === 2) await shot('pick-icons-eve3');
    }
    ok(bad.length === 0, `pick cards: dish icons = QA's own strip-leaf calculation (chained dishes included), ${n} ingredient cards on six evenings, none clipped`, bad.slice(0, 4));
  }
  ok(allErr.every(e => e.length === 0), 'no console errors', allErr.flat().slice(0, 3));
  fs.writeFileSync(path.join(DIR, `recheck8-${W}x${Hh}.json`), JSON.stringify(res, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
