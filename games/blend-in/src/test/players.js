/* the players of design.md ("봇 검증"). They run in Node on the baked backgrounds (bots.js) and inside the real page (pace.js).
 * st: { g, V: {bg, body, geo, solver}, r (random), wait(s) -> still painting?, alive(), looks } */
(function (root) {
'use strict';
const S = root.BlendSim || require('../parts/sim.js'), CFG = S.CFG, DECOY = { S5: .20 };
function rng(seed) { let a = seed * 0x9E3779B1 >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.n = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()); r.log = (m, s) => m * Math.exp(s * r.n()); return r; }
/* every visible point of the picture with its colour, once per background */
function grid(V) {
  if (V.grid) return V.grid; const pal = [], pts = [];
  for (let y = 12; y < V.bg.h - 30; y += 9) for (let x = 12; x < V.bg.w - 12; x += 9) { const p = S.pickAt(V.bg, x, y); let k = pal.findIndex(q => q.kind === p.kind && (p.kind === 'pattern' ? q.id === p.id : S.dist(q.lab, p.lab) < 2.5)); if (k < 0) k = pal.push(p) - 1; pts.push({ x, y, k }); }
  return V.grid = { pal, pts };
}
const ok = st => st.g.score.shown >= CFG.pass, over = (st, x, y) => st.V.body.contains(x - st.g.pos.x, y - st.g.pos.y, st.g.pose);
/* the visible colour that suits this part here, as near as possible */
function beside(st, part) {
  const { V, g } = st, G = grid(V), c = V.body.cells[g.pose].coarse, o = S.toScreen(g.pose, 0, [-.35, 0, .35][part] * V.body.H), val = G.pal.map(p => S.partSum(V.bg, c, part, S.stamp(p, g.pose), g.pos.x, g.pos.y) / c.area[part] * 100);
  let b = null; for (const q of G.pts) { const v = val[q.k] - Math.hypot(q.x - g.pos.x - o[0], q.y - g.pos.y - o[1]) * .04; if (b && v <= b.v || over(st, q.x, q.y) || over(st, q.x + 12, q.y) || over(st, q.x - 12, q.y)) continue; b = { v, x: q.x, y: q.y, best: val[q.k] }; } return b;
}
const press = (st, p, s) => { for (let k = 0; k < 9; k++) { const x = p.x + st.r.n() * s, y = p.y + st.r.n() * s; if (x > 2 && y > 2 && x < st.V.bg.w - 2 && y < st.V.bg.h - 2 && !over(st, x, y)) return [x, y]; } return [p.x, p.y]; };
const paint = (st, x, y, part) => { const { g } = st, o = S.toScreen(g.pose, 0, [-.35, 0, .35][part] * st.V.body.H); g.pick(x, y); st.paints++; return g.apply(part, g.pos.x + o[0], g.pos.y + o[1]); };
const slide = (st, x, y) => { st.g.slide(x, y); st.g.slideEnd(); st.slides++; }, turn = st => { st.g.turn(); st.turns++; };

const novice = (pace, noTurn) => st => {
  const { r, g, V } = st, f = pace * r.log(1, .13), id = g.spot.id, gold = r() < .2, lesson = g.spot.teach || []; let blind = false, plan = null, here = false, tried = 0;
  const parts = () => g.score.parts, worst = () => { let w = 0; parts().forEach((p, i) => { if (p * 1 < parts()[w]) w = i; }); return w; };
  const paintPart = (part, free) => {
    if (!free && !st.wait(3.0 * f * r.log(1, .25))) return false;
    let [x, y] = press(st, beside(st, part), 9), to = part;
    if (g.whole) { paint(st, x, y, 0); return true; }
    if (r() < .06) to = (part + 1 + (r() * 2 | 0)) % 3;
    if (r() < (DECOY[id] || .05)) { const G = grid(V), q = G.pts[r() * G.pts.length | 0]; if (!over(st, q.x, q.y)) { paint(st, q.x, q.y, to); if (!st.wait(1.5 * f)) return false; if (ok(st)) return true; to = part; [x, y] = press(st, beside(st, part), 9); } }
    paint(st, x, y, to); if (to !== part && !ok(st)) { if (!st.wait(1.5 * f)) return false; paint(st, ...press(st, beside(st, part), 9), part); } return true;
  };
  const makePlan = () => { V.solver.step(); const l = V.solver.places.filter(p => p.v >= 70 && !(noTurn && p.pose)).map(p => ({ p, v: p.v + r.n() * 12 })).sort((a, b) => b.v - a.v).map(q => q.p); return l; };
  const go = p => { if (p.pose !== g.pose) { if (!st.wait(1.6 * f)) return false; turn(st); } if (Math.hypot(p.x - g.pos.x, p.y - g.pos.y) > 8) { if (!st.wait(2.2 * f)) return false; slide(st, p.x + r.n() * 7, p.y + r.n() * 7); } return true; };
  st.wait(4.0 * f * r.log(1, .3) + (lesson.length ? 4 : 0));
  if (!lesson.length && r() < .12 || g.whole) here = true;             // starts painting where it stands
  while (st.alive()) {
    if (ok(st)) { if (st.wait(1.2 * r.log(1, .4) * f + (gold ? 4 : 0)) && ok(st)) st.ice(); continue; }
    const R = g.reason;
    if (R && !blind) {
      if (!st.wait(5.0 * f * r.log(1, .25))) continue; if (r() < .1) { blind = true; plan = null; here = false; continue; }
      const q = g.reason; if (!q) continue;
      if (q.kind === 'bare') { const p = q.target || { x: g.pos.x, y: g.pos.y, pose: g.pose }; if (!go(p)) continue; here = true; blind = true; continue; }
      if (q.turn && !noTurn) turn(st); if (q.arrow || q.target) { const t = q.target || { x: g.pos.x + q.arrow.x, y: g.pos.y + q.arrow.y }; slide(st, t.x + r.n() * 7, t.y + r.n() * 7); }
      if (q.kind === 'place') { if (!ok(st) && st.wait(4.0 * f)) for (let k = 0; k < 3 && !ok(st); k++) { const w = worst(); if (parts()[w] > 85) break; paintPart(w, true); } }
      else if (q.ring) paint(st, ...press(st, q.ring, 6), q.part);
      continue;
    }
    const L = g.lesson;
    if (L && L.type === 'turn' && !noTurn) { if (st.wait(1.6 * f)) turn(st); here = true; continue; }
    if (L && L.type === 'slide' && L.to) { if (st.wait(2.2 * f)) slide(st, g.pos.x + L.to.x + r.n() * 7, g.pos.y + L.to.y + r.n() * 7); here = true; continue; }
    if (lesson.length && !lesson.includes('slide')) here = true;
    if (!here) { if (!plan || !plan.length) { plan = makePlan(); if (!plan.length) { here = true; continue; } } if (!go(plan.shift())) continue; here = true; tried = 0; }
    const bare = g.paints.findIndex(p => !p); if (bare >= 0) { paintPart(bare); continue; }
    const s = S.bestShift(V.bg, V.body, g.paints, g.pose, V.geo, g.pos), w = worst();
    if (s && s.v >= CFG.pass) { if (!st.wait(2.0 * f * r.log(1, .4))) continue; if (r() < .15) { paintPart(w); continue; } if (st.wait(2.2 * f)) slide(st, s.x + r.n() * 7, s.y + r.n() * 7); continue; }
    if (tried < 3 && parts()[w] < beside(st, w).best - 15) { tried++; paintPart(w); continue; }       // a colour left over from the last place
    if (!st.wait(1.0 * f)) continue; here = false; tried = 0; blind = false;                                      // nothing more to win here: the next place
  }
};
const any = st => { const { V, r } = st; for (;;) { const x = 4 + r() * (V.bg.w - 8), y = 4 + r() * (V.bg.h - 8); if (!over(st, x, y)) return [x, y]; } };
const place = st => { const { V, r, g } = st, b = S.bounds(V.geo, g.pose); for (;;) { const x = b.x0 + r() * (b.x1 - b.x0), y = b.y0 + r() * (b.y1 - b.y0); if (S.reachable(V.geo, g.pose, x, y)) return [x, y]; } };
const PLAYERS = {
  novice: novice(1), slow: novice(1.15), quick: novice(.8), noTurn: novice(1, true),
  random: st => { while (st.alive()) { if (!st.wait(2)) continue; paint(st, ...any(st), st.r() * 3 | 0); if (st.g.spot.turn && st.r() < .25) turn(st); slide(st, ...place(st)); if (ok(st)) st.ice(); } },
  oneColour: st => { while (st.alive()) { if (!st.wait(2)) continue; const p = beside(st, st.r() * 3 | 0); for (let q = 0; q < 3; q++) paint(st, p.x, p.y, q); if (st.g.spot.turn && st.r() < .25) turn(st); slide(st, ...place(st)); if (ok(st)) st.ice(); } },
  noSearch: st => { while (st.alive()) { for (let q = 0; q < 3 && st.wait(1.5); q++) { const p = beside(st, q); paint(st, p.x, p.y, q); } if (ok(st)) st.ice(); } },
  meterOnly: st => { while (st.alive()) { if (!st.wait(1.5)) continue; const { g } = st, v = g.score.value, P = g.paints.slice(), o = g.pos, z = g.pose, k = st.r(); if (k < .5) paint(st, ...any(st), st.r() * 3 | 0); else { if (g.spot.turn && k < .65) turn(st); slide(st, ...place(st)); } if (g.score.value <= v) { g.paints = P; g.pose = z; g.slide(o.x, o.y); } if (ok(st)) st.ice(); } },
  skilled: st => { const { g, V, r } = st, [z, x, y] = g.spot.looks[0].answer[0], A = { x: V.geo.fx + x * V.body.H, y: V.geo.fy + y * V.body.H }; while (st.alive()) { if (!st.wait(1.2)) continue; if (g.pose !== z) turn(st); slide(st, A.x + r.n() * 4, A.y + r.n() * 4); for (let q = 0; q < 3 && st.wait(.9); q++) paint(st, ...press(st, beside(st, q), 4), q); if (!ok(st)) { st.wait(.8); slide(st, A.x + r.n() * 4, A.y + r.n() * 4); } if (ok(st)) st.ice(); } },
  waiting: st => { while (st.alive()) st.wait(5); }
};
root.BlendPlayers = { PLAYERS, rng };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BlendPlayers;
})(typeof globalThis !== 'undefined' ? globalThis : this);
