// QA (59b58bc): save and resume at every stage (reload, then 이어서 하기 by touch), an old save from the live build 28dc362,
// sound on/off, the page frozen mid-animation (as a background tab) and hidden, landscape and the error screen.
// Usage: LIBS=... node resume5.js <w> <h> <dir>
const H = require('../../src/test/harness'); const fs = require('fs'), path = require('path'), cp = require('child_process');
const [W, Hh, DIR] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4] || '/tmp/qa5r'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (c, name, d) => { res.push({ ok: !!c, name, d }); console.log(`${c ? 'PASS' : 'FAIL'} [${W}x${Hh}] ${name}${d ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : ''}`); };
(async () => {
  const browser = await H.launch();
  let { page, errors, context } = await H.open({ browser, viewport: { width: W, height: Hh }, init: () => {
    window.__snd = 0; const P = (window.AudioContext || window.webkitAudioContext).prototype; for (const f of ['createOscillator', 'createBufferSource']) { const o = P[f]; P[f] = function () { window.__snd++; return o.apply(this, arguments); }; }
  } });
  const shot = n => page.screenshot({ path: path.join(DIR, `${W}x${Hh}-${n}.png`) });
  const tap = (x, y) => H.tap(page, x, y, 30);
  const idle = async () => { for (let k = 0; k < 800 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15); };
  const tapSel = async s => { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, s); if (r) await tap(r.x, r.y); return r; };
  const snap = () => page.evaluate(() => { const st = __qa.st; return st && JSON.stringify({ phase: st.phase, eve: st.eve, board: st.board, heart: st.heart, spinsLeft: st.spinsLeft, seats: st.seats, pool: st.pool, tools: st.tools, undo: st.undo, bought: st.bought, offers: st.offers, swaps: st.swaps, lamps: st.lamps, fire: st.fire, made: st.made, rs: st.rs }); });
  const view = () => page.evaluate(() => ({ modal: __qa.ui().modal, sheet: __qa.ui().sheet, title: __qa.ui().title, chip: __qa.undoChip(), spinLabel: __qa.ui().spinLabel }));
  const reloadContinue = async (name) => {
    const before = await snap(); const v0 = await view();
    await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(300);
    const hasCont = await page.evaluate(() => { const b = document.getElementById('bContinue'); return !!b && b.offsetParent !== null; });
    if (hasCont) { await tapSel('#bContinue'); await sleep(700); await idle(); }
    const after = await snap(); const v1 = await view();
    await shot(`resume-${name}`);
    return { before, after, v0, v1, hasCont };
  };
  // ---- stages
  const stages = [
    ['ready-eve3', async () => { await page.evaluate(() => __qa.reset(61, 'tools', { noTips: true })); await sleep(300); }],
    ['tool-after-swap', async () => { await page.evaluate(() => __qa.reset(62, 'tools', { noTips: true })); await sleep(300); const u = await page.evaluate(() => __qa.ui()); await tap(u.spin.cx, u.spin.cy); await idle(); const b = await page.evaluate(() => __qa.st.board.slice()); let p = null; for (let i = 0; i < 19 && !p; i++) if (i % 5 < 4 && b[i] !== b[i + 1]) p = [i, i + 1]; await tap(u.cells[p[0]].cx, u.cells[p[0]].cy); await sleep(150); await tap(u.cells[p[1]].cx, u.cells[p[1]].cy); await idle(); }],
    ['mid-cook', async () => { await page.evaluate(() => __qa.reset(63, 'tools', { noTips: true })); await sleep(300); const u = await page.evaluate(() => __qa.ui()); await tap(u.spin.cx, u.spin.cy); await idle(); await tap(u.spin.cx, u.spin.cy); await sleep(250); }],
    ['pick', async () => { await page.evaluate(() => __qa.reset(64, 'pick', { noTips: true })); await sleep(500); }],
    ['result', async () => { await page.evaluate(() => __qa.reset(65, 'result', { noTips: true })); await sleep(500); }],
    ['market3', async () => { await page.evaluate(() => __qa.reset(66, 'market3', { noTips: true })); await sleep(500); }],
    ['market6-unpicked', async () => { await page.evaluate(() => __qa.reset(67, 'market6', { noTips: true })); await sleep(500); }],
    ['market6-picked', async () => { await page.evaluate(() => __qa.reset(68, 'market6', { noTips: true })); await sleep(500); await tapSel('#modal [data-buy="1"]'); await sleep(300); }],
    ['late', async () => { await page.evaluate(() => __qa.reset(69, 'late', { noTips: true })); await sleep(300); }],
    ['end', async () => { await page.evaluate(() => __qa.reset(70, 'end', { noTips: true })); await sleep(500); }],
  ];
  for (const [name, setup] of stages) {
    await setup(); const r = await reloadContinue(name);
    const same = r.before === r.after;
    if (name === 'end') ok(!r.hasCont, 'end: no 이어서 하기 after a finished run', { hasCont: r.hasCont, phase: JSON.parse(r.before).phase });
    else if (name === 'mid-cook') { const b = JSON.parse(r.before), a = JSON.parse(r.after || 'null'); ok(r.hasCont && a && a.phase === b.phase && a.heart === b.heart && JSON.stringify(a.board) === JSON.stringify(b.board), 'mid-cook reload: the cook already counted, same state after 이어서 하기', { before: b.phase + ' ♥' + b.heart, after: a && a.phase + ' ♥' + a.heart, view: r.v1 }); }
    else ok(r.hasCont && same && (r.v0.modal === r.v1.modal) && (r.v0.sheet === r.v1.sheet) && (!!r.v0.chip === !!r.v1.chip), `${name}: reload + 이어서 하기 → same state and same screen`, { hasCont: r.hasCont, same, v0: r.v0, v1: r.v1 });
    if (name === 'tool-after-swap' && r.v1.chip) { await tap(r.v1.chip.x, r.v1.chip.y); await idle(); const u = await page.evaluate(() => (__qa.st.undo || []).length); ok(u === 0, 'after resume the ↶ chip still undoes the swap', u); }
  }
  // ---- sound toggle (title) and no sound while off
  await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(300);
  const t0 = await page.evaluate(() => document.getElementById('bSnd').textContent);
  await tapSel('#bSnd'); await sleep(200); const t1 = await page.evaluate(() => ({ t: document.getElementById('bSnd').textContent, s: __qa.save().sound }));
  await tapSel('#bNew'); await sleep(500); await tapSel('#modal [data-act="open"]'); await idle(); await page.evaluate(() => { window.__snd = 0; });
  let u = await page.evaluate(() => __qa.ui()); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); const off = await page.evaluate(() => window.__snd);
  await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(300);
  const t2 = await page.evaluate(() => document.getElementById('bSnd').textContent);
  await tapSel('#bSnd'); await sleep(200); await tapSel('#bContinue'); await sleep(600); await idle(); await page.evaluate(() => { window.__snd = 0; });
  u = await page.evaluate(() => __qa.ui()); const ph = await page.evaluate(() => __qa.st.phase); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); const on = await page.evaluate(() => window.__snd);
  ok(t0 === '소리 켜짐' && t1.t === '소리 꺼짐' && t1.s === false && off === 0 && t2 === '소리 꺼짐' && on > 0, 'sound: title toggle, nothing played while off, kept after reload, plays again when on', { t0, t1, off, t2, on, ph });
  const inGameSnd = await page.evaluate(() => [...document.querySelectorAll('[data-snd]')].filter(e => e.offsetParent !== null).map(e => e.id || e.className));
  ok(true, 'sound toggles visible during play (info)', inGameSnd);
  // ---- frozen page (background tab) in the middle of a cook, then visible again
  const cdp = await context.newCDPSession(page);
  await page.evaluate(() => __qa.reset(71, 'tools', { noTips: true })); await sleep(300);
  u = await page.evaluate(() => __qa.ui()); await tap(u.spin.cx, u.spin.cy); await idle(); await tap(u.spin.cx, u.spin.cy); await sleep(300);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  const savedHidden = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('night-market') || '{}'); return s.run && s.run.phase; });
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); await sleep(4000); await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  const t3 = Date.now(); await idle(); const back = Date.now() - t3; await sleep(400);
  const fz = await page.evaluate(() => { const st = __qa.st, d = __qa.drawn(); let bad = 0; for (let i = 0; i < 20; i++) if (st.board[i] && (!d[i] || d[i].s !== st.board[i] || d[i].a < 0.99)) bad++; return { phase: st.phase, bad, sheet: __qa.ui().sheet }; });
  await shot('after-freeze');
  ok(fz.bad === 0 && errors.length === 0, 'page frozen 4 s mid-cook (background tab), then back: playback finishes, board whole, no errors', { savedHidden, back, fz });
  // ---- landscape
  await page.setViewportSize({ width: Hh, height: W }); await sleep(400); const rot = await page.evaluate(() => { const r = document.getElementById('rotate'); return r && getComputedStyle(r).display !== 'none' && r.innerText; }); await shot('landscape');
  ok(!!rot && /세로/.test(rot), 'landscape shows the rotate notice', rot);
  await page.setViewportSize({ width: W, height: Hh }); await sleep(300);
  // ---- error screen
  {
    const src = fs.readFileSync(path.resolve(__dirname, '../../src/index.html'), 'utf8');
    const bad = src.replace('showTitle();\nrequestAnimationFrame(frameLoop);', 'showTitle(); null.x;\nrequestAnimationFrame(frameLoop);');
    const o = await H.open({ browser, viewport: { width: W, height: Hh }, html: bad, noWait: true }); await sleep(1500);
    const e = await o.page.evaluate(() => { const r = document.getElementById('err'); return r && { vis: getComputedStyle(r).display !== 'none' && r.offsetParent !== null, text: r.innerText.replace(/\s+/g, ' ').slice(0, 200), more: !!document.getElementById('errMore') }; });
    await o.page.screenshot({ path: path.join(DIR, `${W}x${Hh}-error.png`) });
    ok(bad !== src && e && e.vis && /다시 불러오기/.test(e.text), 'boot error shows the error screen with 다시 불러오기 (details folded)', e);
    await o.context.close();
  }
  // ---- an old save from the live build 28dc362 (v4): play it, then open this build on the same origin with that storage
  {
    const old = cp.execSync('git show 28dc362:games/night-market/src/index.html', { cwd: path.resolve(__dirname, '../../../..'), maxBuffer: 1 << 26 }).toString();
    const o = await H.open({ browser, viewport: { width: W, height: Hh }, html: old });
    await o.page.evaluate(() => { localStorage.clear(); }); await o.page.reload(); await o.page.waitForFunction(() => window.__nmReady === true);
    // play a few spins by touch through the old build's own buttons
    const otap = (x, y) => H.tap(o.page, x, y, 30), oidle = async () => { for (let k = 0; k < 800 && !(await o.page.evaluate(() => __qa.idle())); k++) await sleep(15); };
    const otapSel = async s => { const r = await o.page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, s); if (r) await otap(r.x, r.y); return !!r; };
    await otapSel('#bNew'); await sleep(500); await otapSel('#modal [data-act="open"]'); await oidle();
    for (let k = 0; k < 6; k++) { const ph = await o.page.evaluate(() => __qa.st.phase); const ou = await o.page.evaluate(() => __qa.ui()); if (ph === 'ready' || ph === 'tool') await otap(ou.spin.cx, ou.spin.cy); else if (ph === 'pick') { await sleep(400); await otapSel('#bSkip'); } await oidle(); await sleep(200); }
    const oldSave = await o.page.evaluate(() => localStorage.getItem('night-market'));
    const oldInfo = JSON.parse(oldSave); await o.context.close();
    const n = await H.open({ browser, viewport: { width: W, height: Hh }, init: `if (!sessionStorage.getItem('__inj')) { sessionStorage.setItem('__inj', '1'); localStorage.setItem('night-market', ${JSON.stringify(oldSave)}); }` });
    await sleep(500);
    const t = await n.page.evaluate(() => ({ cont: (() => { const b = document.getElementById('bContinue'); return !!b && b.offsetParent !== null; })(), save: __qa.save(), title: document.getElementById('title').innerText.replace(/\s+/g, ' ').slice(0, 200) }));
    await n.page.screenshot({ path: path.join(DIR, `${W}x${Hh}-old-save-title.png`) });
    ok(!t.cont && !t.save.run && JSON.stringify(t.save.book) === JSON.stringify(oldInfo.book) && n.errors.length === 0, 'old v4 save (28dc362): no 이어서 하기, run dropped, recipe book kept, no errors', { oldRunV: oldInfo.run && oldInfo.run.v, oldPhase: oldInfo.run && oldInfo.run.phase, oldBook: oldInfo.book, newBook: t.save.book, newKeys: Object.keys(t.save), tips: t.save.tips, best: t.save.best, errors: n.errors });
    await n.page.evaluate(() => { const b = document.getElementById('bNew'); }); await H.tap(n.page, ...(await n.page.evaluate(() => { const b = document.getElementById('bNew').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })), 30); await sleep(600);
    const st2 = await n.page.evaluate(() => ({ phase: __qa.st && __qa.st.phase, modal: __qa.ui().modal }));
    ok(st2.phase === 'intro' && n.errors.length === 0, 'a new run starts normally after the old save', st2);
    await n.context.close();
  }
  ok(errors.length === 0, 'no console errors (main page)', errors.slice(0, 3));
  fs.writeFileSync(path.join(DIR, `resume-${W}x${Hh}.json`), JSON.stringify(res, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
