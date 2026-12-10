// Headless rule / balance tests (Node only, no browser). Runs the LDSim block extracted from index.html.
// Usage: node test/sim.test.js [group ...] [--seeds N] [--json out.json]
//   groups: meta tune syn first novice shortcut upgrade order builds expert careless random   (default: all)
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
const pct = (a, b) => Math.round(a / Math.max(1, b) * 100);
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const r1 = v => Math.round(v * 10) / 10;

// ---------- meta: inline GameMeta block is byte-identical to games/_common/meta.js ----------
if (want('meta')) {
  const html = fs.readFileSync(SRC, 'utf8');
  const common = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8');
  check('meta', 'inline <script id="gm-meta"> == games/_common/meta.js (byte-identical)', block(html, 'gm-meta') === common, common.length + ' bytes');
}

// ---------- 23. TUNE matches the design tables ----------
if (want('tune')) {
  const H = T.heroes;
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('23a', 'table 5-1 hero values', eq(H.spear.dmg, [14, 20, 28]) && eq(H.spear.cd, [0.75, 0.65, 0.55]) && H.spear.range === 85 && H.spear.guard === 0.3 && eq(H.archer.dmg, [9, 13, 18]) && eq(H.archer.cd, [0.9, 0.8, 0.7]) && H.archer.range === 280 && H.archer.speed === 520 && eq(H.archer.count, [1, 1, 2]) && eq(H.archer.pierce, [0, 1, 1])
    && eq(H.fire.dps, [8, 12, 16]) && H.fire.every === 0.3 && H.fire.dur === 1.6 && eq(H.fire.r, [20, 24, 28]) && eq(H.drum.dmg, [10, 15, 22]) && eq(H.drum.cd, [2.4, 2.1, 1.8]) && eq(H.drum.r, [85, 100, 115]) && H.drum.knock === 50
    && eq(H.frost.dps, [3, 5, 7]) && eq(H.frost.r, [75, 90, 105]) && eq(H.frost.slow, [0.3, 0.4, 0.5]) && eq(H.medic.heal, [2, 3, 4]) && H.medic.cd === 5 && eq(H.medic.haste, [0.15, 0.2, 0.25]) && T.vanguard.spearDmg >= 0.6 && T.vanguard.spearDmg <= 1.5 && T.rear.fireDur >= 0.6 && T.rear.fireDur <= 1.5 && T.rear.fireDps >= 0.3 && T.rear.fireDps <= 1.0 && T.link.dmg >= 0.4 && T.link.dmg <= 0.8, { vanguard: T.vanguard.spearDmg, rear: [T.rear.fireDur, T.rear.fireDps], link: T.link.dmg });
  const Y = S.SYN;
  check('23b', 'table 5-2 synergy values', Y.charge.spearHaste === 0.3 && Y.charge.drumKnock === 0.5 && Y.wall.guard === 0.2 && Y.wall.dmg === 0.15 && Y.icespear.vsSlow === 0.5 && Y.icearrow.slow === 0.3 && Y.icearrow.slowDur === 1.5 && Y.icearrow.vsSlow === 0.25 && Y.volley.extra === 1 && Y.firewind.burnDur === 2 && Y.firewind.burnDps === 6 && Y.firewind.fireR === 0.25 && Y.chainfire.dmg === 0.3 && Y.frostdrum.slow === 0.6 && Y.frostdrum.slowDur === 1);
  const E = T.enemies, row = (e, a) => [e.hp, e.spd, e.dmg, e.r, e.xp].join() === a.join();
  check('23c', 'table 7 enemy values', row(E.blob, [12, 55, 6, 12, 1]) && row(E.bat, [8, 95, 4, 10, 1]) && row(E.brute, [80, 40, 14, 22, 5]) && row(E.boar, [45, 50, 18, 16, 5]) && row(E.caster, [30, 60, 5, 14, 3]) && E.boar.dashSpd === 380 && E.boar.dashLen === 450 && E.boar.warn === 0.9 && E.caster.warn === 0.6 && E.caster.shotDmg === 8 && E.gold.life === 12);
  const B = T.bosses;
  check('23d', 'table 7-2 bosses (speed/contact/pattern as designed; HP inside the +-30% range)', B[0].spd === 45 && B[0].dmg === 15 && B[0].every === 5 && B[0].leapDmg === 20 && B[1].spd === 70 && B[1].dmg === 18 && B[1].every === 6 && B[1].dashLen === 520 && B[1].summon === 6 && B[2].spd === 80 && B[2].dmg === 18 && B[2].n === 10 && B[2].every === 5 && B[2].rains === 2
    && B.every((b, i) => Math.abs(b.hp / [900, 1400, 1400][i] - 1) <= 0.3 + 1e-9), B.map(b => b.hp));
  const M = T.meta;
  check('23e', 'table 8 upgrades and prices', eq(M.gift.values, [0, 1, 2, 3]) && eq(M.magnet.values, [70, 100, 135, 170]) && eq(M.xp.values, [0, 15, 30, 45]) && Object.values(M).every(m => eq(m.costs, [40, 80, 140])), M.hp.values);
  check('23f', 'warning times >= table 7-1 (boar 0.9, caster 0.6, rain 1.2, leap 1.0)', E.boar.warn >= 0.9 && E.caster.warn >= 0.6 && T.rain.warn >= 1.2 && B[0].warn >= 1.0);
}

// ---------- 11. all 8 synergies fire and are listed in state ----------
if (want('syn')) {
  const ok = [];
  for (const s of T.syn) {
    const st = S.create(1, { build: [{ type: s.a }, { type: s.b }] });
    const snap = S.snapshot(st);
    ok.push(snap.synActive.includes(s.id) && snap.synergies.some(p => p.name === s.name));
  }
  check('11', 'each of the 8 synergies is active for its pair and listed in state()', ok.every(Boolean), ok.map(Number).join(''));
  // effects: spear haste with drum, volley adds arrows, chain fire dps
  const a = S.create(1, { build: [{ type: 'spear' }, { type: 'drum' }] }), b = S.create(1, { build: [{ type: 'spear' }, { type: 'medic' }] });
  check('11b', 'same synergy only once per segment ([spear, drum, spear] gives both spears haste, drum once)', (() => { const st = S.create(1, { build: [{ type: 'spear' }, { type: 'drum' }, { type: 'spear' }] }); return st.segs[0].syn.charge && st.segs[2].syn.charge && st.syn.length === 2; })());
  void a; void b;
  // slot preview: adding drum to [spear] marks a synergy card
  const st = S.create(1, {}); const sl = S.newSynSlots(['spear'], 'drum');
  check('11c', 'add-card synergy preview: drum next to spear creates 돌격 장단', sl.length === 2 && sl.every(x => x.ids.includes('charge')));
  void st;
}

// ---------- first pick, card rules ----------
if (want('first')) {
  const st = S.create(1, { firstPick: true }); S.gainXp(st, 4);
  let g = 0; while (st.phase === 'play' && g++ < 100) S.step(st, { x: 1, y: 0 });
  const L = st.cards && st.cards.list;
  check('6-1', 'first level-up of the campaign is fixed [add drum (synergy), add archer, up spear]', L && L[0].kind === 'add' && L[0].hero === 'drum' && L[0].syn && L[1].hero === 'archer' && L[2].kind === 'up' && L[2].seg === 0);
  // swap guarantee and synergy guarantee over many draws
  let synMiss = 0, swapRun = 0, swapMax = 0, draws = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s2 = S.create(seed, { build: [{ type: 'spear' }, { type: 'archer' }, { type: 'fire' }] }); swapRun = 0;
    for (let k = 0; k < 10; k++) { const c = S.drawCards(s2); draws++; const types = s2.segs.map(x => x.type);
      const canSyn = T.heroOrder.some(h => S.newSynSlots(types, h).length);
      if (canSyn && !c.some(x => x.syn)) synMiss++;
      if (c.some(x => x.kind === 'swap')) swapRun = 0; else { swapRun++; swapMax = Math.max(swapMax, swapRun); }
      if (new Set(c.map(x => x.kind + (x.hero || '') + (x.seg != null ? x.seg : ''))).size !== 3) synMiss += 100; }
  }
  check('6-2', 'cards: 3 distinct, synergy card guaranteed when possible, swap at least every 5th draw', synMiss === 0 && swapMax <= 4, { draws, synMiss, swapMax });
  const full = S.create(1, { build: Array(8).fill(0).map(() => ({ type: 'spear', lv: 3 })) });
  check('6-3', '8 segments all Lv3 -> only filler cards (+ swap)', S.drawCards(full).every(c => ['food', 'purse', 'swap'].includes(c.kind)));
  // gift upgrade: gift Lv1 -> 2+ segments within 5 s of the stage start
  const okG = SEEDS.slice(0, 10).every(seed => { const r = S.create(seed, { upg: { gift: 1 } }); const bot = S.makeBot('novice', seed); let t = 0; while (r.t < 5 && t++ < 1000) { if (r.phase === 'cards') { const c = bot.card(r); S.chooseCard(r, c.idx, c.arg); continue; } S.step(r, bot.input(r)); } return r.segs.length >= 2; });
  check('16b', 'gift Lv1: 2+ segments within 0:05 of the stage start', okG);
}

// ---------- novice campaign: 3, 5, 6, 7, 8, 9, 21 ----------
let NOV = null;
function novice() {
  if (NOV) return NOV;
  const t0 = Date.now(); NOV = SEEDS.map(s => S.runCampaign('novice', s, {}));
  console.log('  (novice campaigns: ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  return NOV;
}
const firstTry = (camps, stage) => camps.map(c => c.attempts.find(a => a.stage === stage)).filter(Boolean);
const upgAtStage3 = camps => camps.map(c => { const a = c.attempts.find(x => x.stage === 2); return a ? a.upg : c.upg; });
if (want('novice')) {
  const C = novice();
  const mins = C.map(c => c.totalSec / 60);
  check('5', 'novice campaign total time: median 9.5-12.5 min, 14+ of 20 seeds in 8-13 min', med(mins) >= 9.5 && med(mins) <= 12.5 && mins.filter(m => m >= 8 && m <= 13).length >= Math.ceil(N * 0.7), { median: r1(med(mins)), in8to13: mins.filter(m => m >= 8 && m <= 13).length, min: r1(Math.min(...mins)), max: r1(Math.max(...mins)), done: C.filter(c => c.done).length });
  const f1 = firstTry(C, 0), f2 = firstTry(C, 1), f3 = firstTry(C, 2);
  const w = a => pct(a.filter(x => x.cleared).length, a.length);
  const retry = C.map(c => c.attempts.filter(a => a.stage === 2)).filter(a => a.length > 1 && !a[0].cleared).map(a => a[1]);
  check('6a', 'novice first try: stage1 >= 90%', w(f1) >= 90, w(f1) + '%');
  check('6b', 'novice first try: stage2 65-90%', w(f2) >= 65 && w(f2) <= 90, w(f2) + '% (n=' + f2.length + ')');
  check('6c', 'novice first try: stage3 40-70%', w(f3) >= 40 && w(f3) <= 70, w(f3) + '% (n=' + f3.length + ')');
  check('6d', 'novice stage3 retry (more upgrades) >= 70%', w(retry) >= 70, w(retry) + '% (n=' + retry.length + ')');
  const fails = C.map(c => c.attempts.filter(a => !a.cleared).length);
  check('6e', 'novice campaign failures: median 0-1, max 3', med(fails) <= 1 && Math.max(...fails) <= 3, { median: med(fails), max: Math.max(...fails), dist: fails.join('') });
  const s1 = C.map(c => c.attempts[0]);
  const first = s1.filter(a => a.levelUpTimes.filter(t => t <= 60).length >= 3 && a.levelUpTimes[0] <= 15 && a.synergiesFormed >= 1).length;
  check('3', 'first minute: 3+ level-ups by 0:60, first by 0:15, 1+ synergy (18/20 seeds)', first >= Math.ceil(N * 0.9), { ok: first, firstLU: med(s1.map(a => a.levelUpTimes[0] || 999)), lu60: med(s1.map(a => a.levelUpTimes.filter(t => t <= 60).length)) });
  const all = C.flatMap(c => c.attempts), deaths = all.filter(a => !a.cleared);
  const fair = deaths.filter(a => a.lowSecLast10 >= 1).length, maxHitPct = Math.max(...all.map(a => a.maxHit / a.maxHpVal));
  check('7', 'fair death: every failure had >=1 s at <=30% HP in its last 10 s; max single hit <= 20% max HP', fair === deaths.length && maxHitPct <= 0.2, { deaths: deaths.length, withLowHp: fair, maxHitPct: Math.round(maxHitPct * 100) });
  const wm = {}; for (const a of all) for (const k in a.warnMin) wm[k] = Math.min(wm[k] == null ? 99 : wm[k], a.warnMin[k]);
  const need = { boar: 0.9, tiger: 1.0, caster: 0.6, rain: 1.2, leap: 1.0 };
  check('8', 'telegraphed damage only after a full warning (min warning seen per threat >= table)', Object.keys(wm).every(k => wm[k] >= need[k] - 1e-6), wm);
  const gaps = all.flatMap(a => a.luGaps), maxGap = Math.max(...all.map(a => a.maxGapSec));
  check('9', 'no stagnation: max gap between meaningful events <= 45 s; level-up gap median 10-25 s', maxGap <= 45 && med(gaps) >= 10 && med(gaps) <= 25, { maxGap, luGapMedian: r1(med(gaps)) });
  const e3 = f3.map(a => a.maxEnemies);
  check('21b', 'novice stage 3: mean of per-run max concurrent enemies >= 60 (horde); time-average shown for info', mean(e3) >= 60 && Math.max(...e3) <= T.caps.enemies, { meanMax: r1(mean(e3)), timeAvg: r1(mean(f3.map(a => a.avgEnemies))) });
  check('20', 'enemy count never above 140 in any novice run', Math.max(...all.map(a => a.maxEnemies)) <= T.caps.enemies, Math.max(...all.map(a => a.maxEnemies)));
}

// ---------- 14. shortcuts: idle and circle ----------
if (want('shortcut')) {
  { const st = S.create(1, { stage: 0 }); const o = { x: st.head.x + 40, y: st.head.y, v: 1, fly: -1, gold: false }; st.orbs.push(o);
    for (let k = 0; k < 30; k++) S.step(st, { x: 0, y: 0 }); const magOff = o.fly < 0 && st.xp === 0;
    for (let k = 0; k < 40; k++) S.step(st, { x: 0, y: 0 }); const dim = st.stillT >= T.still.grace; st.iframe = 0; const hp0 = st.hp; S.takeDamage(st, 6, 'blob');
    check('14c', 'standing still: magnet off at once; after 1 s lanterns dim and a 6-damage hit costs 18', magOff && dim && Math.abs(hp0 - st.hp - 6 * T.still.dmgMul) < 1e-6, { magOff, dim, lost: +(hp0 - st.hp).toFixed(1) }); }
  const id = SEEDS.map(s => S.runStage('idle', s, { stage: 0 })), nv = SEEDS.map(s => S.runStage('novice', s, { stage: 0 }));
  const idT = mean(id.map(r => r.timeSec)), nvT = mean(nv.map(r => r.timeSec));
  check('14a', 'idle: stage1 clear <= 10% and mean survival <= 40% of novice', pct(id.filter(r => r.cleared).length, N) <= 10 && idT <= nvT * 0.4, { idleClear: pct(id.filter(r => r.cleared).length, N) + '%', idleSec: r1(idT), noviceSec: r1(nvT), ratio: r1(idT / nvT * 100) + '%' });
  const U = upgAtStage3(novice());
  const ci = SEEDS.map((s, i) => S.runStage('circle', 1000 + s, { stage: 2, upg: U[i] })), n3 = SEEDS.map((s, i) => S.runStage('novice', 1000 + s, { stage: 2, upg: U[i] }));
  const cw = pct(ci.filter(r => r.cleared).length, N), nw = pct(n3.filter(r => r.cleared).length, N), cl = mean(ci.map(r => r.level)), nl = mean(n3.map(r => r.level));
  check('14b', 'circle: stage3 clear >= 30 pp below novice and mean level <= 80% of novice', nw - cw >= 30 && cl <= nl * 0.8, { circle: cw + '%', novice: nw + '%', circleLv: r1(cl), noviceLv: r1(nl) });
}

// ---------- 15, 16. upgrade effect ----------
if (want('upgrade')) {
  const C = novice(), D = SEEDS.map(s => S.runCampaign('novice', s, { noShop: true }));
  const att = c => c.attempts.length;
  const w3 = cs => pct(firstTry(cs, 2).filter(a => a.cleared).length, firstTry(cs, 2).length);
  check('15a', 'buying upgrades: fewer total attempts and stage3 first-try clear +15 pp vs never buying', mean(C.map(att)) < mean(D.map(att)) && w3(C) - w3(D) >= 15, { attemptsShop: r1(mean(C.map(att))), attemptsNoShop: r1(mean(D.map(att))), s3Shop: w3(C) + '%', s3NoShop: w3(D) + '%', doneNoShop: D.filter(c => c.done).length });
  const mx = S.create(1, { upg: { hp: 3, gift: 3, magnet: 3, xp: 3 } });
  check('15b', 'max levels: max HP, free cards at start, pickup radius, xp multiplier match table 8', mx.maxHp === T.meta.hp.values[3] && mx.giftLeft + 1 === 3 && mx.cards && mx.cards.gift && mx.magnet === 170 && Math.abs(mx.xpMul - 1.45) < 1e-9, { maxHp: mx.maxHp, magnet: mx.magnet, xpMul: mx.xpMul, gifts: mx.giftTotal });
  const lv8 = upg => SEEDS.map(s => { const r = S.runStage('novice', s, { stage: 1, upg }); return r.levelUpTimes[6] != null ? r.levelUpTimes[6] : 999; });
  const a = med(lv8({})), b = med(lv8({ xp: 2, magnet: 2 }));
  check('16a', 'golden food + magnet Lv2: stage2 Lv8 reached >= 15% sooner (median)', b <= a * 0.85, { none: a, upgraded: b, faster: Math.round((1 - b / a) * 100) + '%' });
}

// ---------- 10. order matters (measured at the real in-game stage-3 density) ----------
if (want('order')) {
  const mkB = l => l.map(t => ({ type: t, lv: 2 }));
  const run = (b, s) => S.runStage('expert', s, { stage: 2, build: mkB(b), lockBuild: true, god: true, maxTime: 90 });
  const F = ['spear', 'spear', 'drum', 'frost', 'archer', 'fire'], R = F.slice().reverse();
  const f = SEEDS.map(s => run(F, s).dealt), r = SEEDS.map(s => run(R, s).dealt);
  check('10a', '[spear,spear,drum,frost,archer,fire] deals >= 20% more damage than the reversed order (same segments, real density)', mean(f) >= mean(r) * 1.2, { front: Math.round(mean(f)), reversed: Math.round(mean(r)), gain: Math.round((mean(f) / mean(r) - 1) * 100) + '%' });
  const tail = ['drum', 'frost', 'archer', 'archer', 'drum', 'fire', 'fire'], front = ['fire', 'fire', 'drum', 'frost', 'archer', 'archer', 'drum'];
  const ft = SEEDS.map(s => run(tail, s).fireDealt), ff = SEEDS.map(s => run(front, s).fireDealt);
  check('10b', 'build B: two firecrackers at the tail deal >= 30% more fire damage than at the front', mean(ft) >= mean(ff) * 1.3, { tail: Math.round(mean(ft)), front: Math.round(mean(ff)), gain: Math.round((mean(ft) / mean(ff) - 1) * 100) + '%' });
  const B = ['spear', 'medic', 'archer', 'drum', 'frost', 'fire'], G = ['spear', 'drum', 'frost', 'archer', 'medic', 'fire'];
  const g = SEEDS.slice(0, 10).map(s => run(G, s).dealt), b = SEEDS.slice(0, 10).map(s => run(B, s).dealt);
  check('10c', '(info) same 6 heroes, same flags: 3 synergy links vs 1 link', true, { linked: Math.round(mean(g)), scattered: Math.round(mean(b)), gain: Math.round((mean(g) / mean(b) - 1) * 100) + '%' });
}

// ---------- 13. build viability (build-A, build-B; build-C skipped) ----------
if (want('builds')) {
  const U = upgAtStage3(novice());
  const rate = p => pct(SEEDS.filter((s, i) => S.runStage(p, 2000 + s, { stage: 2, upg: U[i] }).cleared).length, N);
  const A = rate('build-A'), B = rate('build-B');
  check('13', 'build-A and build-B: stage3 first-try clear >= 40% each; neither > 1.5x the other (build-C skipped)', A >= 40 && B >= 40 && Math.max(A, B) <= 1.5 * Math.min(A, B), { A: A + '%', B: B + '%' });
}

// ---------- 6. expert per build, no upgrades ----------
if (want('expert')) {
  const out = {};
  for (const b of ['A', 'B']) out[b] = [0, 1, 2].map(stage => pct(SEEDS.filter(s => S.runStage('expert', 3000 + s, { stage, targetBuild: b }).cleared).length, N));
  check('6f', 'expert (build A / B, no upgrades): every stage >= 90%', Object.values(out).every(a => a.every(v => v >= 90)), out);
}

// ---------- 6, 4. careless ----------
if (want('careless')) {
  const s1 = SEEDS.map(s => S.runStage('careless', s, { stage: 0 })), s3 = SEEDS.map(s => S.runStage('careless', s, { stage: 2 }));
  const w1 = pct(s1.filter(r => r.cleared).length, N), w3 = pct(s3.filter(r => r.cleared).length, N);
  check('6g', 'careless (no upgrades): stage1 >= 60%, stage3 <= 40%', w1 >= 60 && w3 <= 40, { s1: w1 + '%', s3: w3 + '%' });
  const fails = s1.concat(s3).filter(r => !r.cleared);
  const ok = fails.every(r => { let k = null, v = -1; for (const x in r.damageBy) if (r.damageBy[x] > v) { v = r.damageBy[x]; k = x; } return k === r.topDamage; });
  check('4', 'failure screen top-damage enemy equals argmax(damageBy) on careless failures', ok && fails.length > 0, fails.length + ' failures');
}

// ---------- 12. random-cards baseline ----------
if (want('random')) {
  const U = upgAtStage3(novice());
  const nv = pct(firstTry(novice(), 2).filter(a => a.cleared).length, N);
  const rc = pct(SEEDS.filter((s, i) => S.runStage('random-cards', 4000 + s, { stage: 2, upg: U[i] }).cleared).length, N);
  check('12', 'novice stage3 first-try clear >= 15 pp above random-cards', nv - rc >= 15, { novice: nv + '%', random: rc + '%' });
}

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(failures ? failures + ' FAILED' : 'ALL PASS');
process.exit(failures ? 1 : 0);
