// QA recheck (d228c76: B-18, B-19, B-20) by real CDP touch at one size. Usage: LIBS=... node recheck9.js <w> <h> <dir>
const H = require('../../src/test/harness'); const fs = require('fs'), path = require('path');
const [W, Hh, DIR] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4] || '/tmp/qa9'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, name, d) => console.log(`${c ? 'PASS' : 'FAIL'} [${W}x${Hh}] ${name}${d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900) : ''}`);
const ov = (a, b) => a && b && a.w > 0 && b.w > 0 && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
const COACHED = { swap: 1, tongs: 1, respin: 1, spin: 1, cook: 1, pick: 1, again: 1, rule_pocha: 1, rule_chain: 1, rule_three: 1, rule_tools: 1, waitBar: 1 };
(async () => {
  const browser = await H.launch();
  const { page, errors } = await H.open({ browser, viewport: { width: W, height: Hh } });
  const shot = n => page.screenshot({ path: path.join(DIR, `${W}x${Hh}-${n}.png`) });
  const tap = (x, y) => H.tap(page, x, y, 20);
  const ui = () => page.evaluate(() => __qa.ui());
  const idle = async () => { for (let k = 0; k < 1500; k++) { if (await page.evaluate(() => __qa.idle())) return; await sleep(15); } };
  const clearTips = () => page.evaluate(() => { const t = __qa.tips(); const o = {}; for (const k in t) o[k] = null; __qa.tips(o); });
  const tipInfo = () => page.evaluate(() => { const t = document.getElementById('tip'); if (t.classList.contains('hidden')) return null; const r = t.getBoundingClientRect(); return { text: t.textContent, x: r.left, y: r.top, w: r.width, h: r.height }; });
  const scene = () => page.evaluate(() => { const u = __qa.ui(); const rect = e => { if (!e || e.classList.contains('hidden') || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return r.width ? { id: e.id, x: r.left, y: r.top, w: r.width, h: r.height } : null; };
    const c0 = u.cells[0], c19 = u.cells[19];
    return { bubs: (u.seats || []).filter(x => x && x.bub).map(x => x.bub), coach: rect(document.getElementById('coach')), ctrls: ['bSpin', 'bBook', 'bBasket', 'tTongs', 'tRespin', 'warmLbl'].map(id => rect(document.getElementById(id))).filter(Boolean), grid: { x: c0.x - 6, y: c0.y - 6, w: c19.x + c19.w - c0.x + 12, h: c19.y + c19.h - c0.y + 12 } }; });
  const setup = (pre, board, seats, extra) => page.evaluate(([pre, board, seats, extra]) => { __qa.reset(71, pre, {}); const st = __qa.st; st.board = board; st.phase = 'tool'; st.undo = []; const p = st.seats.find(Boolean); st.seats = st.seats.map((_, i) => seats[i] ? Object.assign({}, p, { id: 900 + i, order: seats[i], pat: 3, max: 4 }) : null); Object.assign(st, extra); __qa.sync(); }, [pre, board, seats, extra]);
  const fill = (m, F) => { const b = []; for (let i = 0; i < 20; i++) b.push(m[i] || F[i % F.length]); return b; };
  const F6 = ['banjuk', 'pat', 'honey', 'kkochi'], F3 = ['banjuk', 'pat', 'honey', 'egg'];
  const NOSW = { swaps: 0, spinsLeft: 5, tools: { tongs: 0, respin: 0 } };
  const served = id => page.evaluate(id => !__qa.st.seats.some(c => c && c.id === id), id);

  // ---------- B-18
  {
    // a) evening 6 conflict, by itself: kept 계란 떡볶이 wanted, 어묵탕 next to it, 포차 한상 customer → no line; the one-time tip is not used up
    await clearTips(); await page.evaluate(c => __qa.tips(c), Object.assign({}, COACHED, { waitBar: 1 }));
    await setup('late', fill({ 7: 'eggbokki', 8: 'eomuktang' }, F6), ['eggbokki', 'pocha', null, null], NOSW); await page.evaluate(() => __qa.idleNow()); await sleep(400);
    const a1 = await tipInfo(), keptGoA = await page.evaluate(() => !!__qa.tips().keptGo);
    let u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(250); const a2 = await tipInfo(); await shot('b18-conflict-eve6');
    await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); const aServ = { egg: await served(900), pocha: await served(901) };
    ok(!(a1 && /함께 나가요/.test(a1.text)) && !(a2 && /함께 나가요/.test(a2.text)) && !keptGoA && !aServ.egg && aServ.pocha, 'B-18 evening 6 conflict: no line by itself or by tap, keptGo not used up, 요리! makes 포차 한상 (계란 떡볶이 customer not served)', { self: a1 && a1.text, tap: a2 && a2.text, keptGoA, aServ });
    // b) right after, same save: a plain case (kept 어묵탕 wanted, nothing bigger) → the automatic tip now shows (it was not used up), and it is true
    await setup('late', fill({ 12: 'eomuktang' }, F6), ['eomuktang', null, null, null], NOSW); await page.evaluate(() => __qa.idleNow()); await sleep(400);
    const b1 = await tipInfo(), sc = await scene(); await shot('b18-plain-self');
    u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); const bServ = await served(900);
    ok(b1 && /함께 나가요/.test(b1.text) && bServ && !sc.bubs.some(b => ov(b1, b)) && !sc.ctrls.some(c => ov(b1, c)), 'B-18 plain case after a suppressed one: automatic tip shows (not used up), covers nothing, 요리! serves the kept 어묵탕', { tip: b1 && b1.text, bServ });
    // c) evening 3 conflict by tap: kept 떡꼬치 wanted, 고추장 next to it, 양념 떡꼬치 customer → no line
    await page.evaluate(c => __qa.tips(Object.assign({ keptGo: 1 }, c)), COACHED);
    await setup('tools', fill({ 7: 'tteokbar', 8: 'sauce' }, F3), ['tteokbar', 'yangnyeom', null, null], NOSW); await sleep(400);
    u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(250); const c1 = await tipInfo(); await shot('b18-conflict-eve3');
    await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); const cServ = { tb: await served(900), yang: await served(901) };
    ok(!(c1 && /함께 나가요/.test(c1.text)) && c1 && !cServ.tb && cServ.yang, 'B-18 evening 3 conflict by tap: formula without the line; 요리! makes 양념 떡꼬치', { tip: c1 && c1.text, cServ });
    // d) evening 3 plain by tap: kept 떡꼬치 wanted, no 고추장 next to it → line, and served
    await setup('tools', fill({ 7: 'tteokbar' }, F3), ['tteokbar', 'yangnyeom', null, null], NOSW); await sleep(400);
    u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(250); const d1 = await tipInfo();
    await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); const dServ = await served(900);
    ok(d1 && /함께 나가요/.test(d1.text) && dServ, 'B-18 evening 3 plain by tap: line shown and 요리! serves the kept 떡꼬치', { tip: d1 && d1.text, dServ });
    // e) fuzz: random kept dishes and neighbours on evenings 3 and 6; line shown ⇒ that kept dish goes out as itself to a customer who ordered it
    let n = 0, shown = 0; const bad = [];
    const POOL6 = ['eomuk', 'egg', 'pa', 'tteok', 'sauce', 'eomuktang', 'eggbokki', 'tteokbokki', 'banjuk', 'pat'], POOL3 = ['tteok', 'kkochi', 'sauce', 'pa', 'eomuk', 'tteokbar', 'yangnyeom', 'eomuktang', 'banjuk', 'pat'];
    const D6 = ['eggbokki', 'eomuktang', 'pocha', 'tteokbokki'], D3 = ['tteokbar', 'yangnyeom', 'eomuktang'];
    let rs = W * 7 + 3; const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648; const pick = a => a[Math.floor(rnd() * a.length)];
    for (let t = 0; t < 40; t++) {
      const six = t % 2 === 0, P = six ? POOL6 : POOL3, D = six ? D6 : D3; const b = []; for (let i = 0; i < 20; i++) b.push(pick(P)); const i = Math.floor(rnd() * 20); const r = pick(six ? ['eggbokki', 'eomuktang', 'tteokbokki'] : ['tteokbar', 'eomuktang']); b[i] = r;
      const seats = [r, pick(D), pick(D), null];
      await page.evaluate(c => __qa.tips(Object.assign({ keptGo: 1 }, c)), COACHED);
      await setup(six ? 'late' : 'tools', b, seats, NOSW); await sleep(250);
      u = await ui(); await tap(u.cells[i].cx, u.cells[i].cy); await sleep(200); const tp = await tipInfo(); const line = !!(tp && /함께 나가요/.test(tp.text));
      const before = await page.evaluate(() => __qa.st.seats.map(c => c && { id: c.id, order: c.order }));
      await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(250);
      const after = await page.evaluate(i => ({ cell: __qa.st.board[i], seats: __qa.st.seats.map(c => c && c.id) }), i);
      // the kept cell is emptied and some customer who ordered r was served
      const servedR = before.some(c => c && c.order === r && !after.seats.includes(c.id));
      n++; if (line) { shown++; if (!(servedR && after.cell !== r)) bad.push({ t, i, r, seats, cell: after.cell, servedR, board: b.join(' ') }); }
    }
    ok(bad.length === 0, `B-18 fuzz: ${n} boards (evenings 3 and 6), line shown ${shown}; every shown line came true`, bad.slice(0, 4));
  }

  // ---------- B-19: all 20 cells, three tip kinds (kept dish with the line, dimmed ingredient, used ingredient), and with a coach up
  {
    const bad = []; let n = 0, coachSeen = 0; const pos = { up: 0, down: 0 };
    for (const kind of ['kept', 'dim', 'used', 'coach-dim']) for (let i = 0; i < 20; i++) {
      await page.evaluate(c => __qa.tips(Object.assign({ keptGo: 1, dim_banjuk: null, dim_pat: null, dim_honey: null, dim_kkochi: null }, c)), COACHED);
      if (kind === 'coach-dim') await page.evaluate(() => __qa.tips({ swap: null, tongs: null }));
      const m = {}; m[i] = kind === 'kept' ? 'eomuktang' : kind === 'used' ? 'egg' : 'kkochi';
      const board = fill(m, ['banjuk', 'pat', 'honey', 'kkochi']);   // nothing else cooks: the kept dish goes out as itself
      await setup('late', board, kind === 'kept' ? ['eomuktang', 'pocha', 'eggbokki', null] : ['pocha', 'eggbokki', 'eomuktang', null], kind === 'coach-dim' ? { swaps: 0, spinsLeft: 5, tools: { tongs: 1, respin: 0 } } : NOSW);
      if (kind === 'coach-dim') await page.evaluate(() => __qa.idleNow());
      await sleep(kind === 'coach-dim' ? 500 : 200);
      const u = await ui(); await tap(u.cells[i].cx, u.cells[i].cy); await sleep(180);
      const tp = await tipInfo(), sc = await scene(); n++;
      if (!tp) { if (kind !== 'coach-dim') bad.push({ kind, i, why: 'no tip' }); continue; }
      if (kind === 'kept' && !/함께 나가요/.test(tp.text)) bad.push({ kind, i, why: 'no line', text: tp.text });
      if (sc.coach) coachSeen++;
      tp.y + tp.h <= u.cells[i].y + 1 ? pos.up++ : pos.down++;
      const hits = sc.ctrls.filter(c => ov(tp, c)).map(c => c.id).concat(sc.bubs.filter(b => ov(tp, b)).map(() => 'order')).concat(sc.coach && ov(tp, sc.coach) ? ['coach'] : []);
      const out = tp.x < 0 || tp.x + tp.w > W || tp.y < sc.grid.y - 1 || tp.y + tp.h > sc.grid.y + sc.grid.h + 1;
      if (hits.length || out) { bad.push({ kind, i, hits, out, tip: [tp.x, tp.y, tp.w, tp.h].map(Math.round), grid: [sc.grid.y, sc.grid.y + sc.grid.h].map(Math.round) }); if (bad.length <= 2) await shot(`b19-bad-${bad.length}`); }
      if (kind === 'kept' && i === 17) await shot('b19-kept-17'); if (kind === 'dim' && i === 2) await shot('b19-dim-2'); if (kind === 'coach-dim' && i === 12) await shot('b19-coach-12');
    }
    ok(bad.length === 0, `B-19: ${n} cell tips (kept-with-line, dimmed, used, dimmed with a coach up; 20 cells each): none covers a button, the guide line, a coach or an order, all inside the griddle (above the cell ${pos.up}, below ${pos.down}; coach on screen in ${coachSeen})`, bad.slice(0, 5));
  }

  // ---------- B-20: evening 2, the first bar drop on the same playback as the first 떡꼬치 caption; with and without a speed-up tap
  {
    let shownTotal = 0, overl = 0, runs = 0; const det = [];
    for (const top of [0, 1, 2, 5, 6]) for (const hurry of [false, true]) {
      await clearTips(); await page.evaluate(c => { const o = Object.assign({}, c); delete o.waitBar; __qa.tips(o); }, COACHED);
      await page.evaluate(top => { __qa.reset(91 + top, 'market2', {}); }, top); await sleep(400);
      const e = await page.evaluate(() => { const e = document.querySelector('#modal [data-act="start"]'); e.scrollIntoView({ block: 'nearest' }); document.getElementById('frame').scrollTop = 0; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await tap(e[0], e[1]); await sleep(900); await idle();
      await page.evaluate(top => { const st = __qa.st; const F = ['banjuk', 'pat', 'banjuk', 'pat', 'eomuk']; st.board = st.board.map((_, i) => F[i % 5]); st.board[top] = 'tteok'; st.board[top + 1] = 'kkochi'; st.phase = 'tool'; st.swaps = 0; st.undo = []; const p = st.seats.find(Boolean);
        st.seats = st.seats.map((_, i) => i === 0 ? Object.assign({}, p, { id: 801, order: 'tteokbar', pat: 3, max: 4 }) : i === 1 ? Object.assign({}, p, { id: 802, order: 'tteokbokki', pat: 4, max: 4 }) : i === 2 ? Object.assign({}, p, { id: 803, order: 'bungeo', pat: 4, max: 4 }) : null); st.seen = Object.assign({}, st.seen); delete st.seen.tteokbar; if (st.made) delete st.made.tteokbar; __qa.sync();
        window.__b20 = { wb: 0, ov: [] }; clearInterval(window.__b20t); window.__b20t = setInterval(() => { const pr = __qa.popRects(); const wb = pr.find(p => /줄이 다 줄면/.test(p.text)); if (wb) { window.__b20.wb++; for (const p of pr) if (p !== wb && p.w && wb.x < p.x + p.w - 1 && p.x < wb.x + wb.w - 1 && wb.y < p.y + p.h - 1 && p.y < wb.y + wb.h - 1) window.__b20.ov.push(p.text); } }, 25); }, top);
      await sleep(300); const u = await ui(); await tap(u.spin.cx, u.spin.cy);
      if (hurry) { await sleep(300); await tap(u.cells[19].cx, u.cells[19].cy); }
      await idle(); await sleep(3800);
      const r = await page.evaluate(() => { clearInterval(window.__b20t); return Object.assign({ tip: !!__qa.tips().waitBar }, window.__b20); });
      runs++; if (r.wb) shownTotal++; overl += r.ov.length; det.push(`${top}${hurry ? 'h' : ''}:${r.wb ? 'shown' : '-'}${r.ov.length ? '/ov' : ''}${r.tip ? '' : '/notUsed'}`);
      if (top === 0 && !hurry) await shot('b20-eve2');
    }
    ok(overl === 0 && shownTotal === runs, `B-20 evening 2: ${runs} playbacks (first 떡꼬치 caption + first bar drop, 5 places, with/without a speed-up tap): waiting-bar tip shown ${shownTotal}, overlapping another caption 0`, det.join(' '));
    // once per save: the same save, another bar drop → no tip
    await page.evaluate(() => { const st = __qa.st; if (st.phase !== 'tool' && st.phase !== 'ready') return; }); 
    const again = await page.evaluate(async () => { window.__seen2 = 0; const t = setInterval(() => { if (__qa.popRects().some(p => /줄이 다 줄면/.test(p.text))) window.__seen2++; }, 25); return true; });
    for (let k = 0; k < 3; k++) { const ph = await page.evaluate(() => __qa.st.phase); const u = await ui(); if (ph === 'pick') { const b = await page.evaluate(() => { const q = document.getElementById('bSkip').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await tap(b[0], b[1]); await idle(); continue; } if (ph !== 'ready' && ph !== 'tool') break; await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(600); }
    const seen2 = await page.evaluate(() => window.__seen2);
    ok(seen2 === 0, 'B-20 once per save: later bar drops in the same save show no waiting-bar tip', { seen2 });
  }
  ok(errors.length === 0, 'console errors 0', errors.slice(0, 3));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
