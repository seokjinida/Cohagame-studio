// Headless rule / balance tests (Node only, no browser). Runs the WPSim block extracted from index.html.
// Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const S = require('./load-sim').load();
const C = S.CFG;
const QUICK = process.argv.includes('--quick');
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
let failures = 0; const results = [];
function check(id, name, cond, info) {
  results.push({ id, name, pass: !!cond, info });
  console.log((cond ? 'PASS ' : 'FAIL ') + id.padEnd(5) + name + (info != null ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''));
  if (!cond) failures++;
}
const f2 = v => +v.toFixed(3);

// ---------- common meta module is the same code as games/_common/meta.js ----------
{
  const html = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
  const block = html.match(/<script id="gm-meta">\n?([\s\S]*?)<\/script>/)[1];
  const common = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8');
  check('meta', 'inline GameMeta block == games/_common/meta.js', block.trim() === common.trim());
}

// ---------- 5. calibration table 4-2 ----------
const TABLE = { C1: [1.00, 1.12], C2: [0.78, 0.92], C3: [0.55, 0.70], C4: [0.45, 0.65], C5: [0.38, 0.52], C6: [0.75, 0.82], C7: [0.50, 0.66] };
const cal = {};
for (const k in TABLE) {
  const r = S.maneuver(k).maxR, r14 = S.maneuver(k, { h: 1.4 }).maxR; cal[k] = f2(r);
  check('5-' + k, `maneuver ${k} max r in [${TABLE[k]}]`, r >= TABLE[k][0] && r <= TABLE[k][1], f2(r));
  check('5-' + k + 'h', `${k}: h 1.0 -> 1.4 scales max r by 1.4 (+-5%)`, Math.abs(r14 / r / 1.4 - 1) <= 0.05, f2(r14 / r));
}

// ---------- 6. settle: stopped, r 0.8 -> < 0.1 within 1.0 s ----------
{
  const st = S.create(1); st.noCollide = true; st.p.stack = Array(6).fill('pot'); st.p.spf = 0;
  st.p.thx = 0.8 * C.sway.T; let t = 0;
  while (S.risk(st) >= 0.1 && t < 3) { S.step(st, { x: 0, z: 0 }); t += C.dt; }
  check('6', 'standing still: r 0.8 -> below 0.1 within 1.0 s', t <= 1.0, f2(t) + ' s');
  // right after a full-speed stop as well (smoothed speed still high)
  const st2 = S.create(1); st2.noCollide = true; st2.p.stack = Array(6).fill('pot'); st2.p.vz = -3.5; st2.p.spf = 3.5; st2.p.thx = 0.8 * C.sway.T; t = 0;
  while (S.risk(st2) >= 0.1 && t < 3) { S.step(st2, { x: 0, z: 0 }); t += C.dt; }
  check('6b', 'releasing at full speed with r 0.8 -> below 0.1 within 1.6 s (info)', t <= 1.6, f2(t) + ' s');
}

// ---------- 7. spill rules ----------
{
  const mk = (n, grace) => { const st = S.create(1); st.noCollide = true; st.p.stack = Array(n).fill('bowl'); st.graceLeft = grace; st.upg.rack = 4; return st; };
  const out = {};
  for (const n of [2, 6, 10, 12]) { const st = mk(n, 0); st.p.thx = C.sway.T + 1; S.step(st, { x: 0, z: 0 }); out[n] = n - st.p.stack.length; }
  check('7a', 'k = max(1, ceil(0.35 n)), bottom item kept', out[2] === 1 && out[6] === 3 && out[10] === 4 && out[12] === 5, out);
  const g = mk(10, 2); g.p.thx = C.sway.T + 1; S.step(g, { x: 0, z: 0 }); const k1 = 10 - g.p.stack.length;
  for (let i = 0; i < 60; i++) S.step(g, { x: 0, z: 0 }); g.p.thx = C.sway.T + 1; S.step(g, { x: 0, z: 0 }); const k2 = 9 - g.p.stack.length;
  for (let i = 0; i < 60; i++) S.step(g, { x: 0, z: 0 }); g.p.thx = C.sway.T + 1; S.step(g, { x: 0, z: 0 }); const k3 = 8 - g.p.stack.length;
  check('7b', 'first two spills of the game lose 1 item, the third ceil(35%)', k1 === 1 && k2 === 1 && k3 === 3, [k1, k2, k3]);
  const pr = mk(10, 0); pr.p.thx = C.sway.T + 1; S.step(pr, { x: 0, z: 0 }); const n1 = pr.p.stack.length; pr.p.thx = C.sway.T + 2; S.step(pr, { x: 0, z: 0 }); const protectedOk = pr.p.stack.length === n1;
  for (let i = 0; i < 50; i++) S.step(pr, { x: 0, z: 0 }); pr.p.thx = C.sway.T + 2; S.step(pr, { x: 0, z: 0 });
  check('7c', '0.8 s protection after a spill, spills again after it', protectedOk && pr.p.stack.length < n1, [n1, pr.p.stack.length]);
  const one = mk(1, 0); one.p.thx = C.sway.T + 5; S.step(one, { x: 0, z: 0 });
  check('7d', 'a single item never spills', one.p.stack.length === 1 && one.stats.spills === 0);
  const th = mk(10, 0); th.p.thx = C.sway.T + 1; th.p.wx = 50; S.step(th, { x: 0, z: 0 });
  check('7e', 'after a spill: theta x0.4, theta\' = 0, stagger 0.5 s', Math.abs(th.p.thx / (C.sway.T + 1) - 0.4) < 0.05 && th.p.stagger > 0.45, f2(th.p.thx));
}

// ---------- 4. spill reason labels ----------
{
  const c1 = S.maneuver('C1', { spill: true, n: 10, h: 1.2 }).reasons, c2 = S.maneuver('C2', { spill: true, n: 10, h: 1.3 }).reasons;
  const c3 = S.maneuver('C3', { spill: true, n: 10, h: 1.8 }).reasons, c4 = S.maneuver('C4', { spill: true, n: 10, h: 2.2 }).reasons;
  check('4', 'reason: U-turn -> turn/stop, 90 deg -> turn (stop -> stop, start -> start)', ['turn', 'stop'].includes(c1[0]) && c2[0] === 'turn' && c3[0] === 'stop' && c4[0] === 'start', { C1: c1, C2: c2, C3: c3, C4: c4 });
}

// ---------- 8-12. bowl line, 30 min bot runs ----------
const T = QUICK ? 600 : 1800;
const bl = (pf, o) => S.runBot(pf, T, Object.assign({ scenario: 'bowlLine', seed: 1, noGrace: true }, o));
const m8 = {};
for (const [rack, rope] of [[3, 3], [1, 0]]) for (const pf of ['careless', 'careful']) { const r = bl(pf, { rack, rope }); m8[`${pf}_rack${rack}_rope${rope}`] = { rate: f2(r.spillRate), full: r.fullCarries, perMin: Math.round(r.perMin) }; }
check('8a', 'careless spill rate per full carry 15-50% (rack 12, rope 3)', m8.careless_rack3_rope3.rate >= 0.15 && m8.careless_rack3_rope3.rate <= 0.5, m8.careless_rack3_rope3);
check('8b', 'careful spill rate <= 3% (rack 12, rope 3)', m8.careful_rack3_rope3.rate <= 0.03, m8.careful_rack3_rope3);
check('8c', 'careless 10-50% (rack 6, rope 0)', m8.careless_rack1_rope0.rate >= 0.10 && m8.careless_rack1_rope0.rate <= 0.5, m8.careless_rack1_rope0);
check('8d', 'careful <= 3% (rack 6, rope 0)', m8.careful_rack1_rope0.rate <= 0.03, m8.careful_rack1_rope0);
{
  const a = bl('careful', { rack: 2, rope: 2 }), s = bl('slowpoke', { rack: 2, rope: 2 }), l = bl('lowstack', { rack: 2, rope: 2 });
  check('9a', 'careful income/min >= slowpoke +20%', a.perMin >= s.perMin * 1.2, { careful: Math.round(a.perMin), slowpoke: Math.round(s.perMin), ratio: f2(a.perMin / s.perMin) });
  check('9b', 'careful income/min >= lowstack +40%', a.perMin >= l.perMin * 1.4, { careful: Math.round(a.perMin), lowstack: Math.round(l.perMin), ratio: f2(a.perMin / l.perMin) });
}
{
  const c1 = S.maneuver('C1').maxR, c1r = S.maneuver('C1', { s: C.upgrades.rope.values[3] }).maxR;
  const r0 = bl('careless', { rack: 2, rope: 0 }), r3 = bl('careless', { rack: 2, rope: 3 });
  check('10a', 'rope Lv3 cuts C1 max r by 38% (+-3%)', Math.abs((1 - c1r / c1) - 0.38) <= 0.03, f2(1 - c1r / c1));
  check('10b', 'rope Lv3 cuts careless spill rate by >= 50%', r0.spillRate > 0 && r3.spillRate <= r0.spillRate * 0.5, { rope0: f2(r0.spillRate), rope3: f2(r3.spillRate) });
}
{
  const k0 = bl('careful', { rack: 0, rope: 2 }), k2 = bl('careful', { rack: 2, rope: 2 });
  check('11', 'rack 3 -> 9: careful income/min +40% or more', k2.perMin >= k0.perMin * 1.4, { rack3: Math.round(k0.perMin), rack9: Math.round(k2.perMin), ratio: f2(k2.perMin / k0.perMin) });
  const s0 = bl('careful', { rack: 2, rope: 2, shoes: 0 }), s2 = bl('careful', { rack: 2, rope: 2, shoes: 3 });
  check('12', 'shoes 0 -> 3 (max): careful round trip (loaded leg + light return) -10% or more', s2.cycleTime <= s0.cycleTime * 0.9, { shoes0: f2(s0.cycleTime), shoes3: f2(s2.cycleTime), cut: f2(1 - s2.cycleTime / s0.cycleTime) });
  const c0 = bl('careless', { rack: 2, rope: 2, shoes: 0 }), c2 = bl('careless', { rack: 2, rope: 2, shoes: 3 });
  check('12b', 'shoes 0 -> 3 (max): careless spill rate stays within +5 points (B-03)', c2.spillRate <= c0.spillRate + 0.05, { shoes0: f2(c0.spillRate), shoes3: f2(c2.spillRate) });
}

// ---------- 13. apprentices ----------
{
  const st = S.create(5); S.applyPreset(st, 'all'); st.p.x = 4; st.p.z = 8;
  const k0 = st.stats.sold.pot; let kilnFed = 0, lastIn = 0;
  for (let i = 0; i < 60 * 90; i++) { S.step(st, { x: 0, z: 0 }); const n = st.kiln.inQ.length + st.kiln.slots.length; if (n > lastIn) kilnFed += n - lastIn; lastIn = n; }
  const potsPerMin = (st.stats.sold.pot - k0) / 1.5;
  check('13', 'apprentices: Dolsoe sells pots and Suni feeds the kiln with no player input', potsPerMin > 0 && kilnFed > 0, { potsSoldPerMin: f2(potsPerMin), kilnFed, kilnOut: st.kiln.outQ.length });
}

// ---------- 3, 15, 16. playtime model ----------
{
  const N = QUICK ? 5 : 20, TG = C.pads.map((_, i) => [20, 240, 290, 340, 380, 415, 460, 510][i]);
  const rows = []; for (let s = 1; s <= N; s++) rows.push(S.runBot('novice', 1800, { seed: s }));
  const done = rows.filter(r => r.done), avg = done.reduce((a, r) => a + r.doneT, 0) / Math.max(1, done.length) / 60;
  const minT = Math.min(...done.map(r => r.doneT)) / 60, maxT = Math.max(...done.map(r => r.doneT)) / 60;
  check('15a', `novice (${N} seeds): start -> sign 8-13 min`, done.length === N && avg >= 8 && avg <= 13, { avgMin: f2(avg), min: f2(minT), max: f2(maxT), finished: done.length });
  const ex = [1, 2, 3].map(s => S.runBot('expert', 1800, { seed: s })), exAvg = ex.reduce((a, r) => a + r.doneT, 0) / 3 / 60;
  check('15b', 'expert >= 5.5 min', ex.every(r => r.done) && Math.min(...ex.map(r => r.doneT)) / 60 >= 5.5, { avgMin: f2(exAvg), min: f2(Math.min(...ex.map(r => r.doneT)) / 60) });
  const padAvg = TG.map((_, i) => done.reduce((a, r) => a + r.padT[i], 0) / done.length), ratio = padAvg.map((t, i) => f2(t / TG[i]));
  ratio.forEach((q, i) => check('16-' + (i + 1), `novice reaches pad ${i + 1} (${C.pads[i].name}) within +-40% of ${TG[i]} s`, q >= 0.6 && q <= 1.4, { avgSec: Math.round(padAvg[i]), ratio: q }));
  const first = rows.map(r => r.padT[0]), warn = rows.map(r => r.warnSeen);
  check('3', 'novice: first build <= 60 s and a yellow-or-worse warning within 60 s', first.every(t => t > 0 && t <= 60) && warn.filter(t => t >= 0 && t <= 60).length >= N * 0.8, { firstBuildMax: f2(Math.max(...first)), warnWithin60s: warn.filter(t => t >= 0 && t <= 60).length + '/' + N });
  results.push({ id: 'playtime', rows: rows.map(r => ({ seed: r.seed, doneMin: f2(r.doneT / 60), spills: r.spills, pads: r.padT.map(Math.round) })) });
}

// ---------- 19. table values in code ----------
{
  const w = C.wheels, ok = w.potWheel.interval === 0.8 && w.potWheel.max === 12 && w.bowlWheel.interval === 0.8 && w.bowlWheel.max === 12 && w.jarWheel.interval === 1.2 && w.jarWheel.max === 8
    && C.kiln.time === 1.2 && C.kiln.slots === 4 && C.kiln.inMax === 16 && C.kiln.outMax === 24 && C.glaze.slots === 2 && C.glaze.time === 1.0 && C.glaze.inMax === 8 && C.glaze.outMax === 8
    && C.items.pot.value === 4 && C.items.bowl.value === 9 && C.items.jar.value === 42 && C.stall.displayMax === 20
    && JSON.stringify(C.pads.map(p => p.price)) === '[20,295,210,235,285,235,300,440]'
    && JSON.stringify(C.upgrades.shoes.values) === '[3.5,4.3,5,5.6]' && JSON.stringify(C.upgrades.shoes.costs) === '[20,45,80]' && JSON.stringify(C.upgrades.rack.costs) === '[30,100,180]'
    && JSON.stringify(C.kiln.map) === '{"rawBowl":"bowl","rawJar":"bisque"}' && JSON.stringify(C.glaze.map) === '{"bisque":"jar"}';
  check('19', 'production times, caps, base prices and values match tables 5-1..5-3 (price multiplier ' + C.priceMul + ')', ok);
  const st = S.create(1); S.applyPreset(st, 'jarLine'); st.p.x = C.kiln.inZone[0]; st.p.z = C.kiln.inZone[1]; st.p.stack = ['pot', 'bisque', 'rawBowl', 'rawJar', 'bowl'];
  for (let i = 0; i < 60; i++) S.step(st, { x: 0, z: 0 });
  const kilnTook = st.p.stack.join(','); st.p.x = C.glaze.inZone[0]; st.p.z = C.glaze.inZone[1]; st.p.stack = ['rawJar', 'bisque', 'pot']; for (let i = 0; i < 60; i++) S.step(st, { x: 0, z: 0 });
  check('19b', 'kiln takes only raw bowls/jars, glaze shop only bisque jars', kilnTook === 'pot,bisque,bowl' && st.p.stack.join(',') === 'rawJar,pot', [kilnTook, st.p.stack.join(',')]);
}

// ---------- 20 (pure part). save round trip ----------
{
  const st = S.create(9); S.applyPreset(st, 'bowlLine'); st.money = 123; st.upg.rack = 2; st.stats.spills = 4; st.wheels.potWheel.stock = 7; st.p.stack = ['bowl', 'bowl']; st.lanes[0].display = 3; st.lanes[1].cash = 18;
  const d = JSON.parse(JSON.stringify(S.toSave(st))), r = S.fromSave(d, 1);
  check('20', 'save -> load keeps money, pads, upgrades, stock, stats, carried items', r.money === 123 && r.built[2] && !r.built[3] && r.upg.rack === 2 && r.stats.spills === 4 && r.wheels.potWheel.stock === 7 && r.p.stack.length === 2 && r.lanes[0].display === 3 && r.lanes[1].cash === 18);
}

console.log(`\n${results.filter(r => r.pass === true).length} passed, ${failures} failed`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ cal, results }, null, 1));
process.exit(failures ? 1 : 0);
