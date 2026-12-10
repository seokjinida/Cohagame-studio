const S = require('/home/user/game-studio/games/lantern-dragon/src/test/load-sim.js').load();
const N = 20, SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const med = a => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, r1 = x => Math.round(x * 10) / 10, pct = (k, n) => Math.round(k / n * 100);
const out = {};
// G3: novice campaign
const C = SEEDS.map(s => S.runCampaign('novice', s, {}));
const mins = C.map(c => c.totalSec / 60);
out.novice = { median: r1(med(mins)), in8to13: mins.filter(m => m >= 8 && m <= 13).length, min: r1(Math.min(...mins)), max: r1(Math.max(...mins)), done: C.filter(c => c.done).length, fails: C.map(c => c.attempts.filter(a => !a.cleared).length).join('') };
const all = C.flatMap(c => c.attempts);
out.maxGapSec = r1(Math.max(...all.map(a => a.maxGapSec)));
// independent seeds (101..120) for playtime
const C2 = SEEDS.map(s => S.runCampaign('novice', 100 + s, {})); const m2 = C2.map(c => c.totalSec / 60);
out.noviceAltSeeds = { median: r1(med(m2)), in8to13: m2.filter(m => m >= 8 && m <= 13).length, maxGap: r1(Math.max(...C2.flatMap(c => c.attempts).map(a => a.maxGapSec))) };
// idle / circle
const id = SEEDS.map(s => S.runStage('idle', 200 + s, { stage: 0 })), nv = SEEDS.map(s => S.runStage('novice', 200 + s, { stage: 0 }));
out.idle = { clear: pct(id.filter(r => r.cleared).length, N), meanSec: r1(mean(id.map(r => r.timeSec))), noviceSec: r1(mean(nv.map(r => r.timeSec))), ratio: pct(mean(id.map(r => r.timeSec)), mean(nv.map(r => r.timeSec))) };
const U = C.map(c => { const a = c.attempts.find(x => x.stage === 2); return a ? a.upg : c.upg; });
const ci = SEEDS.map((s, i) => S.runStage('circle', 300 + s, { stage: 2, upg: U[i] })), n3 = SEEDS.map((s, i) => S.runStage('novice', 300 + s, { stage: 2, upg: U[i] }));
out.circle = { clear3: pct(ci.filter(r => r.cleared).length, N), novice3: pct(n3.filter(r => r.cleared).length, N), meanSec: r1(mean(ci.map(r => r.timeSec))), lv: r1(mean(ci.map(r => r.level))), noviceLv: r1(mean(n3.map(r => r.level))) };
// order
const mkB = b => b.map(t => ({ type: t, lv: 2 }));
const A = ['spear', 'spear', 'drum', 'frost', 'archer', 'fire'];
const dmg = r => r.totalDamage != null ? r.totalDamage : Object.values(r.dealtBy || r.damageDealt || {}).reduce((x, y) => x + y, 0);
const run = (b, s) => S.runStage('expert', 400 + s, { stage: 2, build: mkB(b), lockBuild: true, god: true, maxTime: 90 });
const f = SEEDS.map(s => run(A, s)), rv = SEEDS.map(s => run([...A].reverse(), s));
out.order = { keys: Object.keys(f[0]).join(','), front: Math.round(mean(f.map(dmg))), reversed: Math.round(mean(rv.map(dmg))) };
out.order.gainPct = Math.round((out.order.front / out.order.reversed - 1) * 100);
// 6f per director definition
const upgAt = (c, st) => { const a = c.attempts.find(x => x.stage === st); return a ? a.upg : c.upg; };
out.expert = {};
for (const b of ['A', 'B', 'C']) {
  const noU = [0, 1, 2].map(st => pct(SEEDS.filter(s => S.runStage('expert', 500 + s, { stage: st, targetBuild: b }).cleared).length, N));
  const wU = [0, 1, 2].map(st => pct(SEEDS.filter((s, i) => S.runStage('expert', 500 + s, { stage: st, targetBuild: b, upg: upgAt(C[i], st) }).cleared).length, N));
  out.expert[b] = { noUpg: noU, noviceUpg: wU };
}
out.upgSample = U.slice(0, 3);
console.log(JSON.stringify(out, null, 1));
