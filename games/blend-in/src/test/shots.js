/* pictures into test/shots: every look at the start and hidden, and the scenes of the game. node test/shots.js */
const { open, LOOKS, path } = require('./lib.js'), OUT = path.join(__dirname, 'shots/'); require('fs').mkdirSync(OUT, { recursive: true });
const shot = (page, n, clip) => page.screenshot({ path: OUT + n + '.jpg', type: 'jpeg', quality: 62, clip }), W = (p, ms) => p.waitForTimeout(ms);
/* plays by hand: frames advance by exactly dt, so moments can be photographed on time */
async function looks(ids) { const { browser, page, errors } = await open(390, 844); for (const id of ids) {
  await page.evaluate(id => { __test.goto(id, true); __test.g.hold = true; }, id); await W(page, 350); await shot(page, `look-${id}-1start`);
  await page.evaluate(() => { const a = __test.answer(); __test.setPaint(a.paints, a, a.pose); __test.fx.slid = true; __test.fx.goldT = 9; }); await W(page, 250); await shot(page, `look-${id}-2answer`);
} await browser.close(); return errors; }
async function scenes(w, h) {
  const { browser, page, errors } = await open(w, h), t = w === 390 ? '' : '-' + w, ev = (f, a) => page.evaluate(f, a), S = async (n, ms) => { await W(page, ms || 0); await shot(page, n + t); }, phase = p => page.waitForFunction(p => __test.g.phase === p, p, { polling: 15 });
  /* a moment inside a phase: slow the game down near it */
  const at = async (n, t0) => { await ev(t0 => new Promise(r => { const T = __test, f = () => { if (T.g.t >= t0 - .02) { T.speed(0); requestAnimationFrame(() => requestAnimationFrame(r)); } else requestAnimationFrame(f); }; T.speed(.25); f(); }), t0); await shot(page, n + t); await ev(() => __test.speed(1)); };
  await S('00-title', 700); await page.click('#go'); await phase('paint'); await S('01-first-lesson', 500);
  for (const [i, ms] of [[1, .03], [2, .09], [3, .16], [4, .30]]) { if (i === 1) await ev(() => { __test.speed(.0001); __test.g.soak(0); }); await ev(ms => { __test.speed(0); const f = __test.fx; f.soakT = f.glossT = f.jellyT = f.squashT = ms; __test.U.sp.value[0].z = ms >= .18 ? 1 : Math.max(.03, ms / .18) * .97; }, ms); await S(`02-soak-${i}`, 60); } await ev(() => __test.speed(1));
  await ev(() => { __test.g.soak(1); __test.g.soak(2); }); await S('03-ready', 700);
  await ev(() => { const a = __test.answer(); __test.goto('L1', true, { eaten: ['K1'] }); __test.g.hold = true; }); await ev(() => { const a = __test.answer(); __test.setPaint(a.paints, { x: a.x + 6, y: a.y - 5 }, a.pose); }); await W(page, 200); await ev(() => { __test.speed(.05); __test.g.ice(); });
  await at('04-ice-1-press', .04); await at('04-ice-2-fade', .13); await at('04-ice-3-gone', .22); await at('04-ice-4-eyes', .42); await at('04-ice-5-gone-look', 1.2); await phase('eat'); await at('05-eat-1', .12); await at('05-eat-2', .45); await at('05-eat-3', .9); await at('05-eat-4-photo', 1.25);
  await ev(() => __test.begin(Object.assign(__test.g.fresh(), { room: 1, belly: 1, eaten: ['L1'] }))); await S('06-room-living', 900); await page.click('.cell[data-id=L4]'); await at('07-zoom-in', .3); await phase('paint'); await S('08-search-L4', 300);
  await ev(() => { const g = __test.g; g.hold = false; g.soak(0); g.soak(1); g.soak(2); g.clock = .05; }); await phase('gaze'); await at('09-seen-1-knock', .5); await at('09-seen-2-stop', 2.3); await phase('caught'); await at('09-seen-3-pinch', .6); await at('09-seen-4-take', .86); await at('09-seen-5-snap', 1.1); await phase('paint'); await S('10-reason', 1200);
  await ev(() => __test.begin(Object.assign(__test.g.fresh(), { room: 3, belly: 1, eaten: ['S1'], gifts: ['socks', 'wrap'] }))); await S('11-room-night', 900);
  await ev(() => { __test.goto('C1', true, { gifts: ['socks'] }); __test.g.hold = true; }); await S('12-turn-lesson', 300); await ev(() => { __test.goto('S1', true); __test.g.hold = true; __test.g.soak(1); __test.g.soak(0); }); await S('13-stripes', 700);
  { const a = await ev(() => { __test.goto('K4', true); __test.g.hold = true; __test.g.soak(1); const p = __test.g.pos; return [p.x, p.y + __test.layout.TOP]; }); await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(a[0] + 50, a[1] - 20, { steps: 5 }); await S('14-sliding', 150); await page.mouse.up(); }
  await ev(() => { const g = __test.g; g.run = Object.assign(g.fresh(), { room: 1, belly: 8, eaten: ['L1', 'L2'] }); __test.begin(g.run); }); await S('15-gift', 500);
  await ev(() => { const T = __test; T.goto('T1', true, { gifts: ['socks', 'wrap'] }); const a = T.answer(); T.setPaint(a.paints, a, a.pose); T.g.ice(); }); await phase('change'); await at('16-feast-changes', .5); await phase('paint'); await S('17-feast-2', 300);
  await ev(async () => { const T = __test, D = T.save.data; for (const l of T.SP.LOOKS) { if (['C3', 'S2', 'T1', 'T2'].includes(l.id)) continue; T.goto(l.id, true, { room: l.spot.room }); const a = T.answer(); T.setPaint(a.paints, l.id < 'L' ? { x: a.x + 5, y: a.y } : a, a.pose); T.event('photo', { id: l.spot.id, shown: T.g.score.shown }); } T.g.run = Object.assign(T.g.fresh(), { done: true, time: 641, room: 4 }); T.begin(T.g.run); }); await S('18-end-album', 2600);
  for (const r of [0, 2]) { await ev(r => __test.begin(Object.assign(__test.g.fresh(), { room: r, belly: 1, eaten: ['K1', 'K2', 'C1'] })), r); await S('19-room-' + r, 900); }
  await ev(() => __test.g.fill(0, [])); await S('20-fill', 900);
  await browser.close(); return errors;
}
Promise.all([looks(LOOKS.slice(0, 12).map(l => l.id)), looks(LOOKS.slice(12).map(l => l.id)), scenes(390, 844), scenes(360, 640)]).then(e => { console.log('errors', e.flat().length ? e.flat() : 'none'); });
