const S = require('/home/user/game-studio/games/lantern-dragon/src/test/load-sim.js').load();
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1), pct = (k) => Math.round(k / 20 * 100);
const C = SEEDS.map(s => S.runCampaign('novice', s, {}));
const upgAt = (c, st) => { const a = c.attempts.find(x => x.stage === st); return a ? a.upg : c.upg; };
console.log('upg at st2 sample', JSON.stringify(SEEDS.slice(0,5).map((s,i)=>upgAt(C[i],1))));
const out = {};
for (const b of ['A','B','C']) {
  out[b] = { seeds3000_noviceUpg: [1,2].map(st => pct(SEEDS.filter((s,i) => S.runStage('expert', 3000+s, { stage: st, targetBuild: b, upg: upgAt(C[i], st) }).cleared).length)),
             maxUpg: [0,1,2].map(st => pct(SEEDS.filter(s => S.runStage('expert', 3000+s, { stage: st, targetBuild: b, upg: {hp:3,gift:3,magnet:3,xp:3} }).cleared).length)) };
}
console.log(JSON.stringify(out));
