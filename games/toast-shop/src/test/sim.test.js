// Headless rule / balance tests (Node only). Runs the TSSim block extracted from index.html. 20 seeds by default.
// Usage: node test/sim.test.js [group ...] [--seeds N] [--json out.json]
//   groups: meta tune rules first memory shortcut upgrade campaign   (default: all)
const fs = require('fs'), path = require('path');
const { load, block, SRC } = require('./load-sim');
const S = load(), T = S.TUNE;
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const N = +(opt('--seeds') || 20), jsonOut = opt('--json');
const groups = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const want = g => !groups.length || groups.includes(g);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
let failures = 0; const results = [];
function check(id, name, cond, info) {
  results.push({ id, name, pass: !!cond, info });
  console.log((cond ? 'PASS ' : 'FAIL ') + String(id).padEnd(5) + name + (info != null ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''));
  if (!cond) failures++;
}
const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const r2 = v => Math.round(v * 100) / 100;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const preset = d => T.presets[d];
function day(profile, d, upg, seed) { return S.runDay(profile, seed, { day: d, upg, met: S.metBefore(d, upg.menu | 0) }); }
function agg(profile, d, upg) {
  const r = { net: 0, served: 0, walk: 0, tips: 0, made: 0, waste: 0, cook: [], price: 0, regs: new Set() };
  for (const seed of SEEDS) { const x = day(profile, d, upg, seed); r.net += x.net; r.served += x.served; r.walk += x.walkouts; r.tips += x.tips + x.bonus; r.made += x.made; r.waste += x.wasteN; r.cook.push(...x.cookTimes); r.price += x.priceSum / Math.max(1, x.served); }
  r.cook = mean(r.cook); r.price /= SEEDS.length; return r;
}
function week(profile) { // days 2..5 with the design presets, summed
  const t = { net: 0, served: 0, tips: 0, made: 0, waste: 0 };
  for (let d = 2; d <= 5; d++) { const a = agg(profile, d, preset(d)); for (const k in t) t[k] += a[k]; }
  return t;
}

if (want('meta')) {
  const html = fs.readFileSync(SRC, 'utf8');
  const common = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8');
  check('18', 'inline <script id="gm-meta"> == games/_common/meta.js (byte-identical)', block(html, 'gm-meta') === common, common.length + ' bytes');
}

if (want('tune')) {
  check('T1', 'section 4 egg timing and cold time', eq(T.egg, { raw: 2.6, good: 4.0, burn: 5.5, sideB: 2.0, hold: 8 }) && T.cold === 14 && eq(T.cost, { base: 2, ham: 1, cheese: 1 }));
  check('T2', 'section 5 customers', T.patience === 24 && T.queueRate === 0.4 && T.think === 1.0 && T.walkIn === 0.6 && T.wrongPenalty === 0.25 && T.spots === 3 && T.queueMax === 3 && T.trayMax === 3 && T.approach === 7);
  check('T3', 'section 6 menu prices', eq(T.menu.map(m => m.price || S.price(m.mask)), [9, 10, 10, 16, 15, 22, 17]), T.menu.map(m => m.price || S.price(m.mask)));
  check('T4', 'section 7 regulars (price formula, spell 5 s, recognition 3 s / +50%)', eq(T.regulars.map(r => S.price(r.mask)), [11, 10, 7, 14, 8, 13]) && T.spell === 5 && T.recogWin === 3 && T.recogBonus === 0.5 && T.regShare === 0.4);
  check('T5', 'section 8 days (5 days x 100 s, gaps, targets)', T.dayLen === 100 && eq(T.days.map(d => d.target), [42, 61, 84, 105, 124]) && eq(T.days.map(d => d.gap), [[9, 12], [7, 10], [5.5, 7.5], [4.8, 6.5], [4.2, 5.6]]));
  check('T6', 'section 9 upgrades (GameMeta tiers)', eq(T.upg.griddle.values, [1, 2, 3]) && eq(T.upg.griddle.costs, [40, 110]) && eq(T.upg.butter.values, [2.4, 1.4, 0.6]) && eq(T.upg.butter.costs, [30, 70]) && eq(T.upg.radio.values, [1, 1.3, 1.6]) && eq(T.upg.radio.costs, [35, 80]) && eq(T.upg.menu.costs, [50, 120]));
}

if (want('rules')) {
  const mk = () => { const st = S.create(1, { day: 1 }); st.arrivals = []; return st; };
  const run = (st, sec) => { for (let i = 0; i < sec * 60; i++) S.step(st); };
  let st = mk();
  const r1 = S.act(st, { type: 'ing', ing: 'egg' }), r2_ = S.act(st, { type: 'ing', ing: 'butter' }), r3 = S.act(st, { type: 'ing', ing: 'egg' });
  check('R1', 'egg before butter / before melt is refused with a reason', !r1.ok && !r3.ok && r2_.ok && r3.msg === '버터가 아직 안 녹았어요', [r1.msg, r3.msg]);
  run(st, 2.5); S.act(st, { type: 'ing', ing: 'egg' }); run(st, 3.0); const f = S.act(st, { type: 'tap', slot: 0 });
  const late = S.act(st, { type: 'ing', ing: 'cab' });
  check('R2', 'flip at 3.0 s = 노릇 (good); griddle topping after flip refused', f.flip === 'good' && !late.ok && late.msg === '뒤집은 뒤엔 못 넣어요', late.msg);
  run(st, 2.1); S.act(st, { type: 'tap', slot: 0 }); S.act(st, { type: 'ing', ing: 'sauce' }); S.act(st, { type: 'wrap' });
  check('R3', 'ready toast -> board -> topping -> wrap puts it on the tray', st.tray.length === 1 && st.tray[0].mask === S.SAUCE);
  run(st, 14.1);
  check('R4', 'wrapped toast goes cold after 14 s and is thrown away (waste counted)', st.tray.length === 0 && st.stats.wasteN === 1 && st.stats.cold === 1);
  st = mk(); S.act(st, { type: 'ing', ing: 'butter' }); run(st, 2.5); S.act(st, { type: 'ing', ing: 'egg' }); run(st, 5.6);
  check('R5', 'not flipping by 5.5 s burns the toast; tapping throws it away', st.slots[0].s === 'burnt' && S.act(st, { type: 'tap', slot: 0 }).trash && st.slots[0].s === 'empty');
  st = mk(); S.act(st, { type: 'ing', ing: 'butter' }); run(st, 2.5); S.act(st, { type: 'ing', ing: 'egg' }); run(st, 1.0); const raw = S.act(st, { type: 'tap', slot: 0 });
  st = mk(); S.act(st, { type: 'ing', ing: 'butter' }); run(st, 2.5); S.act(st, { type: 'ing', ing: 'egg' }); run(st, 4.5); const over = S.act(st, { type: 'tap', slot: 0 });
  check('R6', 'flip < 2.6 s = raw, 4.0-5.5 s = over', raw.flip === 'raw' && over.flip === 'over');
  st = S.create(2, { day: 3, upg: { griddle: 1 } }); let g = 0; while (!st.spots[0] || st.spots[0].spotT < 1.2) { S.step(st); if (g++ > 6000) break; }
  const c = st.spots[0], wrong = c.mask === S.SAUCE ? S.HAM | S.SAUCE : S.SAUCE; st.tray.push({ id: 99, mask: wrong, q: 'good', cost: 2, warm: 14 }); const p0 = c.pat;
  const w = S.act(st, { type: 'serve', tray: 0, spot: 0 });
  check('R7', 'wrong toast: refused (이거 아닌데요!), back on tray, patience -25% of max', !w.ok && w.msg === '이거 아닌데요!' && st.tray.length === 1 && Math.abs(p0 - c.pat - c.patMax * 0.25) < 0.05);
  st.tray[0].mask = c.mask; const ok = S.act(st, { type: 'serve', tray: 0, spot: 0 });
  check('R8', 'right toast is paid: price + tip by patience', ok.ok && ok.pay === c.price, ok);
  // regular: return visit bubble = code only, spelled after 5 s; recognition bonus within 3 s
  st = S.create(5, { day: 4, upg: { griddle: 1 }, met: [0, 1] }); const reg = st.arrivals.find(a => a.reg >= 0);
  check('R9', 'met regulars come back without intro; first visit of an unmet regular is the intro', reg && !reg.intro && S.create(5, { day: 1 }).arrivals.filter(a => a.reg >= 0).every(a => a.intro));
  g = 0; while (!(st.spots.some(x => x && x.reg >= 0 && x.spotT >= 0)) && g++ < 6000) S.step(st);
  const si = st.spots.findIndex(x => x && x.reg >= 0 && x.spotT >= 0), rc = st.spots[si];
  if (rc) { const k0 = S.custKnown(rc); while (rc.spotT < 1.1) S.step(st); const k1 = S.custKnown(rc); while (rc.spotT < 6.1) S.step(st); const k2 = S.custKnown(rc);
    check('R10', 'return visit: recipe hidden until 1 + 5 s (늘 먹던 걸로!)', !k0 && !k1 && k2); }
  st = S.create(5, { day: 4, upg: { griddle: 1 }, met: [0, 1] }); g = 0; while (!(st.spots.some(x => x && x.reg >= 0 && x.spotT >= 0.5)) && g++ < 6000) S.step(st);
  { const si2 = st.spots.findIndex(x => x && x.reg >= 0), c2 = st.spots[si2]; st.tray.push({ id: 98, mask: c2.mask, q: 'good', cost: 2, warm: 14 }); const r = S.act(st, { type: 'serve', tray: st.tray.length - 1, spot: si2 });
    check('R11', 'regular served within 3 s of reaching the window: 기억 보너스 = 50% of price', r.ok && r.bonus === Math.round(c2.price * 0.5), r); }
}

if (want('first')) {
  const camp = SEEDS.map(s => S.runCampaign('novice', s));
  const fs_ = camp.map(c => c.first.firstSale), fg = camp.map(c => c.first.firstGood);
  check('1', 'novice first sale <= 40 s after day 1 start (tutorial), all seeds', fs_.every(x => x >= 0 && x <= 40), { max: r2(Math.max(...fs_)) });
  check('3', 'novice: a 노릇 sale within the first 60 s in >= 18/20 seeds', fg.filter(x => x >= 0 && x <= 60).length >= Math.ceil(N * 0.9), { n: fg.filter(x => x >= 0 && x <= 60).length, max: r2(Math.max(...fg)) });
}

let W = null;
if (want('memory') || want('shortcut')) W = { reading: week('reading'), memorizer: week('memorizer'), spam: want('shortcut') ? week('spam') : null, blind: want('shortcut') ? week('blind') : null };
if (want('memory')) {
  const a = W.memorizer, b = W.reading;
  check('5', 'memorizer net >= reading x 1.20 (days 2-5, presets)', a.net >= b.net * 1.2, { memorizer: Math.round(a.net / N), reading: Math.round(b.net / N), ratio: r2(a.net / b.net) });
  check('6', 'memorizer served >= +5% and tips+bonus >= +30% vs reading', a.served >= b.served * 1.05 && a.tips >= b.tips * 1.3, { served: r2(a.served / b.served), tips: r2(a.tips / b.tips) });
}
if (want('shortcut')) {
  const b = W.reading, s = W.spam, z = W.blind;
  check('7', 'spam (precook blindly when idle) net <= 90% of reading and waste >= 25% of toasts made', s.net <= b.net * 0.9 && s.waste / s.made >= 0.25, { ratio: r2(s.net / b.net), waste: r2(s.waste / s.made) });
  check('8', 'blind (never reads orders) net <= 60% of reading', z.net <= b.net * 0.6, { ratio: r2(z.net / b.net) });
}

if (want('upgrade')) {
  let a = agg('reading', 5, preset(5)), b = agg('reading', 5, Object.assign({}, preset(5), { griddle: 0 }));
  check('9', 'griddle: day-5 preset (3 slots) with 1 slot instead -> reading served -20% or more', b.served <= a.served * 0.8, { three: a.served / N, one: b.served / N, drop: r2(1 - b.served / a.served) });
  a = agg('reading', 4, Object.assign({}, preset(4), { butter: 0 })); b = agg('reading', 4, Object.assign({}, preset(4), { butter: 2 }));
  check('10', 'butter Lv0 -> Lv2: reading mean toast time (butter -> wrap) -15% or more', b.cook <= a.cook * 0.85, { lv0: r2(a.cook), lv2: r2(b.cook), drop: r2(1 - b.cook / a.cook) });
  a = agg('reading', 4, Object.assign({}, preset(4), { radio: 0 })); b = agg('reading', 4, preset(4));
  const na = agg('novice', 4, Object.assign({}, preset(4), { radio: 0 })), nb = agg('novice', 4, preset(4));
  check('11', 'radio Lv0 -> Lv1 (day-4 preset): reading net +8% or novice walkouts -30%', b.net >= a.net * 1.08 || nb.walk <= na.walk * 0.7, { readingNet: r2(b.net / a.net), noviceWalk: [na.walk, nb.walk] });
  a = agg('reading', 5, Object.assign({}, preset(5), { menu: 0 })); b = agg('reading', 5, preset(5));
  const regs = S.regsFor(5, 2).length > S.regsFor(5, 0).length;
  check('12', 'menu Lv0 -> Lv2 (day-5 preset): average price per sale +15% or more, new regulars appear', b.price >= a.price * 1.15 && regs, { lv0: r2(a.price), lv2: r2(b.price), net: r2(b.net / a.net) });
}

if (want('campaign')) {
  const camp = SEEDS.map(s => S.runCampaign('novice', s));
  const mins = camp.map(c => c.minutes);
  check('14', 'novice campaign time model median 9.5-12.5 min, all seeds done within 20 min', med(mins) >= 9.5 && med(mins) <= 12.5 && camp.every(c => c.done && c.minutes <= 20), { median: r2(med(mins)), min: r2(Math.min(...mins)), max: r2(Math.max(...mins)) });
  const ft = mean(camp.map(c => c.firstTryRate));
  check('15', 'novice first-try day clear rate >= 75%', ft >= 0.75, { rate: r2(ft), retries: camp.map(c => c.retries).join('') });
}

console.log('\n' + (failures ? failures + ' FAILED' : 'ALL PASS') + ' (' + results.length + ' checks, ' + N + ' seeds)');
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
process.exit(failures ? 1 : 0);
