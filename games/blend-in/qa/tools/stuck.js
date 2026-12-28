/* 막힘 없음: 눈길마다 통과와 들킴을 아무렇게나 정하고 간식과 선물도 아무거나 골라 끝까지 간다. 고를 간식이 없거나 끝나지 않는 판을 찾는다. node stuck.js [판 수] (BLEND_SRC, BLEND_TMP) */
const path = require('path'), SRC = process.env.BLEND_SRC || path.join(__dirname, '../../src'), { createGame } = require(SRC + '/parts/game.js'), S = require(SRC + '/parts/sim.js'), SP = require(SRC + '/parts/spots.js'), { load } = require(SRC + '/test/lib.js');
const key = (sp, l) => sp.id + (sp.feast ? l + 1 : ''), V = load(390);
const sol = {}; const solve = (g, v) => { const k = g.spot.id + g.look; if (!sol[k]) { const [p, x, y] = g.spot.looks[g.look].answer, q = SP.project(v.geo, x, y); let b = { v: 0 }; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const X = Math.round(q[0]) + i, Y = Math.round(q[1]) + j; if (!S.reachable(v.geo, p, X, Y)) continue; const s = S.soakAll(v.bg, v.body, p, X, Y, 'mid'); const m = S.measure(v.bg, v.body, s.paints, p, X, Y).value; if (m > b.v) b = { v: m, p, X, Y, paints: s.paints }; } sol[k] = b; } return sol[k]; };
let bad = 0, refill = 0, most = 0, caught = 0; const N = +process.argv[2] || 200;
for (let s = 0; s < N; s++) {
  let r = 9001 + s * 97; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, p = [.05, .2, .5, .9][s % 4], g = createGame({ view: (sp, l) => V[key(sp, l)] }); g.start(null); let n = 0, looks = 0, why = '';
  while (g.phase !== 'done' && n++ < 2e5) {
    if (g.phase === 'room') { const c = g.left(); if (!c.length) { why = '고를 간식 없음'; break; } if (!g.choose(c[rnd() * c.length | 0])) { why = '골라지지 않음'; break; } }
    else if (g.phase === 'gift') { const o = g.offers(); if (!g.gift(o[rnd() * o.length | 0])) { why = '선물이 골라지지 않음'; break; } }
    else if (g.phase === 'paint') { looks++; if (looks > 3000) { why = '3000번 넘게 봄'; break; } if (rnd() < .1 && g.canLeave()) { g.leave(); continue; } if (rnd() < p || g.free) { const a = solve(g, g.v); g.pose = a.p; g.pos = { x: a.X, y: a.Y }; g.paints = a.paints.slice(); g.refreshView(); g.ice(); } else { g.clockMax = 1; g.clock = .01; caught++; } g.tick(.05); }
    else g.tick(.5);
  }
  if (g.phase !== 'done' || g.run.belly < 0) { bad++; console.log('막힘', s, why, g.phase, JSON.stringify(g.run)); } refill += g.run.refilled; most = Math.max(most, looks);
}
console.log(`${N}판, 막힘 ${bad}; 다시 놓인 간식 ${refill}번, 들킨 눈길 ${caught}번, 한 판 가장 많은 눈길 ${most}`); process.exit(bad ? 1 : 0);
