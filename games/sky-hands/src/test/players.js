/* Players that know only what the screen shows (shadow, hoop, signs, yellow preview, shape picture), with the human errors of design.md "봇 검증".
   make(seed, opt) -> {act(s, dt) -> input}. opt.err: size of every error (1 = first-timer, .25 = practised).
   opt.style: 'human' | 'hold' (never lets go) | 'none' | 'creep' (short taps) | 'below' (passes the friend and waits).
   opt.face: 'mix' (the first-timer) | 'fit' | 'near' | 'round' | 'long' | 'side' | 'around' | 'hollow'; opt.hole4: 'mix' | 'easy' | 'crowd' | 'round' | 'long' | 'random'; opt.pair: '' | 'umbrella' | 'big' */
const S = require('../parts/sim.js'), { CFG, V } = S;
const moved = (c, d) => [c[0] + d[0], c[1] + d[1]], width = cells => { const p = cells.map(S.cellOff); let w = 0; for (const a of p) for (const b of p) w = Math.max(w, Math.hypot(a.x - b.x, a.z - b.z)); return w; };
const union = (s, f, c) => [...S.cellsOf(s), ...f.cells.map(q => moved(q, c))];
/* how far the shadow is from the spot that gives this cell */
const way = (s, f, c, g) => { const o = S.cellOff(c); return [f.p.x - o.x - g.x, f.p.z - o.z - g.z]; };
function make(seed, o = {}) {
  const r = S.rng(seed * 977 + 13), g = () => { let a = 0; for (let i = 0; i < 12; i++) a += r(); return a - 6; }, E = o.err === undefined ? 1 : o.err, style = o.style || 'human', react = Math.exp(.18 * g() * E) * (E < 1 ? .6 : 1);
  let sw3q = null, f9 = 0, f = null, cell = null, wait = 0, redo = 0, inp = { hold: false, x: 0, z: 0 }, bx = 0, bz = 0, late = 0, lastN = 0, stun = false, hole = null, hk = -1, hwait = 0, off = null, flee = 0, metBig = 0, reader = r() < .5, want5 = r() < .5 ? 0 : 1, missed = 0, tap = 0, trail = 0, bad = 0, turn = (r() * 6) | 0, pairPick = 0;
  const rest = () => (inp = { hold: false, x: 0, z: 0 });
  const errs = s => { bx = g() * 1.8 * E; bz = g() * 1.8 * E; late = s.jump === 1 && s.stats.catches.length < 2 ? .10 * E + g() * .28 * E : .03 * E + g() * .18 * E; };
  const closeness = (s, a) => { const G = S.glide(s), p = S.nearPair(s, a, G); return Math.hypot(...p) + .3 * Math.abs(s.p.y - a.p.y); };
  function both(s, pr) { /* one spot over which both friends of a pair are in reach? */ const G = S.glide(s), R = S.reach(s) - .8; let b = null, bd = 1e9; for (let x = -18; x <= 18; x += 1) for (let z = -18; z <= 18; z += 1) { const p = { x: G.x + x, y: 0, z: G.z + z }; if (Math.hypot(x, z) < bd && pr.every(q => S.sideGap(s, q, p) < R)) { bd = Math.hypot(x, z); b = [p.x, p.z]; } } return b; }
  function choose(s) {
    const list = S.catchable(s).filter(a => a.p.y - s.p.y < 60); if (!list.length) return null; off = null;
    const pairs = [...new Set(list.filter(a => a.pair).map(a => a.pair))]; if (pairs.length > 1) { const P = pairs.map(p => list.filter(a => a.pair === p)).map(p => ({ p, one: both(s, p), d: Math.min(...p.map(a => closeness(s, a))) })); let q; if (o.pair) q = P.sort((a, b) => b.p.filter(x => x.kind === o.pair).length - a.p.filter(x => x.kind === o.pair).length)[0]; else if (r() < .6 || E < 1) q = P.find(x => x.one) || P.sort((a, b) => a.d - b.d)[0]; else q = P.sort((a, b) => a.d - b.d)[0]; off = q.one; pairPick = q.p[0].pair; return q.p.sort((a, b) => closeness(s, a) - closeness(s, b))[0]; }
    list.sort((a, b) => closeness(s, a) - closeness(s, b)); return list[0];
  }
  function goal(s) { return s.jump === 5 ? S.curSheet(s).holes[0] : s.jump === 6 ? S.curSheet(s).holes[want5] : null; }
  function face(s, a) { /* which side do I want it on? */
    const G = S.glide(s), ps = S.places(s, a.cells).map(c => ({ c, d: Math.hypot(...way(s, a, c, G)) })).sort((x, y) => x.d - y.d), h = goal(s); let how = o.face || 'mix'; if (!h && !['side', 'around', 'hollow', 'round', 'long'].includes(how)) return null; if (how === 'mix') how = reader ? 'fit' : 'near3';
    const fit = p => p.n === undefined ? (p.n = S.bestFit(union(s, a, p.c), h, S.slack(s)).n) : p.n;
    if (how === 'near') return ps[0].c; if (how === 'near3') return ps.slice(0, 3).sort((x, y) => fit(x) - fit(y) || x.d - y.d)[0].c;
    if (how === 'fit') return ps.slice().sort((x, y) => fit(x) - fit(y) || x.d - y.d)[0].c;
    if (how === 'round') return ps.slice().sort((x, y) => width(union(s, a, x.c)) - width(union(s, a, y.c)) || x.d - y.d)[0].c; if (how === 'long') return ps.slice().sort((x, y) => width(union(s, a, y.c)) - width(union(s, a, x.c)) || x.d - y.d)[0].c;
    if (how === 'side') return ps.slice().sort((x, y) => (S.cellOff(y.c).x - Math.abs(S.cellOff(y.c).z)) - (S.cellOff(x.c).x - Math.abs(S.cellOff(x.c).z)))[0].c;
    const ang = (how === 'hollow' ? ring(s) : turn++ * 2.1); return ps.slice().sort((x, y) => score(how, s, y.c, ang) - score(how, s, x.c, ang))[0].c; }
  const ring = () => 0, RING = [[1, 0], [0, 1], [-1, 2], [-2, 2], [-2, 1], [-1, 0]];
  const score = (how, s, c, ang) => { const p = S.cellOff(c), l = Math.hypot(p.x, p.z); if (how === 'around') return Math.cos(Math.atan2(p.z, p.x) - ang) * 2 - l * .6; /* hollow: fill the six cells around [-1,1] and keep that one free */ const i = RING.findIndex(q => q[0] === c[0] && q[1] === c[1]); return i >= 0 ? 20 - i : c[0] === -1 && c[1] === 1 ? -50 : -l; };
  function steer(s, dx, dz, H) { const l = Math.hypot(dx, dz), a = Math.atan2(dz, dx) + g() * 18 / 57.3 * E; const t = S.clamp((H - 12) / 20, .25, 3), m = l < 1.1 ? 0 : S.clamp(l / (21 * t) * 1.5, .3, 1); return { hold: true, x: Math.cos(a) * m, z: Math.sin(a) * m }; }
  function toHole(s, dt) {
    const q = S.curSheet(s), H = S.toSheet(s), G = S.glide(s);
    if (q.k !== hk) { hk = q.k; hole = null; hwait = .9 * react * (E < 1 ? .5 : 1); errs(s); } if ((hwait -= dt) > 0) return rest();
    if (!hole) { const n = h => S.fitOf(s, h).n, w = h => h.seats.length, near = h => Math.hypot(h.x - G.x, h.z - G.z) * .001; let fn = { easy: h => -n(h) * 10 - near(h), crowd: h => w(h) * 10 - n(h), round: h => (h.type === 'round' ? 50 : 0) - n(h), long: h => (h.type[0] === 'l' ? 50 : 0) - n(h), random: () => r() }[o.hole4 || (s.jump === 4 ? (E < 1 ? 'net' : r() < .6 ? 'easy' : 'crowd') : 'easy')] || (h => w(h) - n(h) * 1.05 - near(h));
      const hs = q.holes.slice().sort((a, b) => fn(b) - fn(a)); if (o.hole4 !== 'random' && r() < .2 * E && !o.noMiss) hs.reverse(); hole = hs[0]; }
    const fit = S.fitOf(s, hole), near = Math.min(1, .35 + H / 150), dx = hole.x + fit.x + bx * near - G.x, dz = hole.z + fit.z + bz * near - G.z, l = Math.hypot(dx, dz);
    if (inp.hold && !inp.down && dx * inp.x + dz * inp.z < .3) { rest(); redo = .2; }
    if ((redo -= dt) <= 0) { redo = .45 * react; if (l > 1.2) { const a = Math.atan2(dz, dx) + g() * 18 / 57.3 * E, m = S.clamp(l / 9, .25, 1); inp = { hold: true, x: Math.cos(a) * m, z: Math.sin(a) * m }; } else if (H > 130 && s.jump !== 4) inp = { hold: true, x: 0, z: 0, down: true }; else if (H > 130 && (E < 1 || o.hasty)) inp = { hold: true, x: 0, z: 0, down: true }; else rest(); } return inp;
  }
  /* jump 3. A sweep is a straight line for my own place from a to b: how many lanterns would it light, and whom would a balloon take? */
  let sw = null, swHi = false, seen = 0, blind = false, turn3 = -1, pause3 = 0, sweeps = 0, pick3 = 0, lastLit = 0;
  const sweepOf = (s, q, ax, az, bx, bz) => { const R = S.litR(s) - .4, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5)), lit = new Set(), D = S.dark(q), all = S.live3(s).flatMap(k => k.balls), sit = all.map(() => new Set()); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; for (const m of s.members) { const X = x + m.off.x, Z = z + m.off.z; for (const l of D) if (!lit.has(l) && Math.hypot(l.x - X, l.z - Z) < R) lit.add(l); all.forEach((b, j) => { if (Math.hypot(b.x - X, b.z - Z) < b.r + .3) sit[j].add(m.who); }); } } return { lit: lit.size, hit: sit.reduce((a, h, j) => a + Math.min(S.roomOn(s, all[j]), h.size) + (h.has(0) ? 2 : 0), 0) }; };
  function plan3(s, list, G) { let b = null; const mid = S.shape(s).mid, a0 = r() * .5; for (const q of list) { const D = S.dark(q); if (!D.length) continue; const spots = [...D.map(l => [l.x, l.z])]; for (let i = 0; i < 10; i++) { const a = a0 + i * Math.PI / 10, c = Math.cos(a), d = Math.sin(a); const on = spots.map(p => [p[0] * c + p[1] * d, -p[0] * d + p[1] * c]), vs = on.map(p => p[1]), lo = Math.min(...vs), hi = Math.max(...vs); for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, w = S.shape(s).w / 2 + 2, us = on.filter(p => Math.abs(p[1] - v) < w).map(p => p[0]); if (!us.length) continue; let u0 = Math.min(...us), u1 = Math.max(...us); const P = (u, v) => [u * c - v * d - mid.x, u * d + v * c - mid.z]; for (const sh of [0, .6]) { const k0 = u0 + sh, k1 = Math.max(k0, u1 - sh), A = P(k0, v), B = P(k1, v), e = sweepOf(s, q, ...A, ...B); if (!e.lit) continue; for (const [X, Y] of [[A, B], [B, A]]) { const go = Math.hypot(X[0] - G.x, X[1] - G.z), all = e.lit >= D.length - CFG.J3.auto ? 4 : 0, len = Math.hypot(X[0] - Y[0], X[1] - Y[1]), m = (e.lit + all - 6 * e.hit) * 1 - .35 * go - .12 * len; if (!b || m > b.m) b = { m, q, a: X, b: Y, lit: e.lit, hit: e.hit }; } } } } } return b; }
  function lanterns(s, dt) { const L = S.live3(s), G = S.glide(s); if (!L.length) return rest();
    if (s.turnAt !== turn3) { turn3 = s.turnAt; sw = null; pick3 = o.swarm === 'random' ? L[r() * L.length | 0].id : 0; pause3 = .9 * react * Math.exp(.35 * g() * E) * (E < 1 ? .5 : 1); rest(); }
    const q0 = L[0], H = s.p.y - q0.y, stop = S.stop3(s, q0);
    /* fall on the way, even while thinking where to sweep */
    if ((pause3 -= dt) > 0) return rest();
    if (!sw) { const list = pick3 ? L.filter(q => q.id === pick3) : sw3q && L.includes(sw3q) ? [sw3q] : L, p = plan3(s, list.length ? list : L, G); if (!p) return rest(); sweeps++; sw3q = p.q; p.shape = p.q.type; const e1 = g() * 1.1 * E, e2 = g() * 1.1 * E, t = g() * 16 / 57.3 * E, dx = p.b[0] - p.a[0], dz = p.b[1] - p.a[1]; p.a = [p.a[0] + e1, p.a[1] + e2]; p.b = [p.a[0] + dx * Math.cos(t) - dz * Math.sin(t), p.a[1] + dx * Math.sin(t) + dz * Math.cos(t)]; sw = p; sw.on = false; blind = r() < .2 * E; swHi = true; (s.stats.sweeps = s.stats.sweeps || []).push({ k: s.lit, type: p.q.type }); }
    const to = sw.on ? sw.b : sw.a; let dx = to[0] - G.x, dz = to[1] - G.z, l = Math.hypot(dx, dz);
    if (!sw.on && l < 2 && H < 9) { sw.on = true; return inp; } if (sw.on && l < 1.6) { sw = null; pause3 = .45 * react * Math.exp(.3 * g() * E); return rest(); }
    if ((sw.t = (sw.t || 0) + dt) > 9) { sw = null; pause3 = .3; return rest(); }
    if (H < -4) swHi = false; else if (H > 0) swHi = true; if (!swHi && style !== 'hold') return rest(); /* too low: let go and float up */
    if ((seen -= dt) <= 0) { seen = .25; const n = l || 1; dx /= n; dz /= n; if (!blind) { /* see the balloon on the way, go round it */ for (const b of L.flatMap(q => q.balls)) for (const m of s.members) { const X = b.x - G.x - m.off.x, Z = b.z - G.z - m.off.z, f = X * dx + Z * dz, c = X * -dz + Z * dx; if (f > -1 && f < Math.min(l + 3, 9) && Math.abs(c) < b.r + .8) { const k = c > 0 ? -1 : 1; if (!sw.turnK) sw.turnK = k; dx += -dz * sw.turnK * .9; dz += dx * sw.turnK * .9; const q = Math.hypot(dx, dz); dx /= q; dz /= q; f9 = 1; break; } } }
      const e = (sw.on ? 0 : g() * 16 / 57.3 * E), c = Math.cos(e), d = Math.sin(e), m = H > stop + 6 ? S.clamp(l / 12, 0, H > 22 ? .55 : .9) : S.clamp(l / 7, .4, 1); inp = { hold: true, x: (dx * c - dz * d) * m, z: (dx * d + dz * c) * m }; }
    if (!sw.on && H > 0 && H <= stop + 1 && l < 3) return rest(); return inp; }
  return { get plan() { return { f, cell, hole }; }, act(s, dt) {
    if (style === 'none' || s.state !== 'fall') return rest();
    if (s.stun > 0) { stun = true; return rest(); } if (stun) { stun = false; wait = .8 * react * E; errs(s); cell = null; }
    if (s.jump === 3) { if (style === 'still') return rest(); return lanterns(s, dt); }
    if (S.focusHole(s)) { if (style === 'hold') return inp = { ...toHole(s, dt), hold: true }; return toHole(s, dt); }
    const list = S.catchable(s); if (!list.includes(f) || (!S.friendsOf(s) && !f)) { f = null; }
    if (!f) { const was = S.count(s); f = choose(s); if (!f) return rest(); cell = null; errs(s); flee = f.kind === 'big' && !f.calm && r() < (metBig++ ? .1 : .5) * E ? 1 : 0; wait = .9 * react * Math.exp(.35 * g() * E) * (E < 1 ? .45 : 1) + (s.jump >= 5 ? 1.2 * (E < 1 ? .5 : 1) * react : 0); reader = o.face ? reader : r() < .5; missed = 0; lastN = was; }
    if ((wait -= dt) > 0) return rest();
    if (!cell) { const c = face(s, f); cell = c || 'any'; }
    const G = S.glide(s), T = S.target(s, s.cur), H = s.p.y - f.p.y, rel = f.v.y - s.v.y, c = cell === 'any' ? S.bestCell(s, f, G) : cell; let [dx, dz] = off && list.filter(a => a.pair === f.pair).length > 1 ? [off[0] - G.x, off[1] - G.z] : way(s, f, c, G); 
    dx += bx; dz += bz; const l = Math.hypot(dx, dz), hp = S.hoop(s, f), L = l;
    /* the yellow preview shows the wrong side: judge the shadow again */
    if (cell !== 'any' && T === f && L < 1.3 && H > 9 && (bad += dt) > .6 * react) { bad = 0; const p = S.bestCell(s, f, G); if (p && (p[0] !== c[0] || p[1] !== c[1])) { bx *= .4; bz *= .4; } }
    /* the ring stays dashed although I feel right above: look again */
    if (cell === 'any' && T === f && L < 1.3 && S.sign(s, f) === 'far' && (bad += dt) > .6 * react) { bad = 0; bx *= .4; bz *= .4; }
    if (style === 'hold') { if ((redo -= dt) <= 0) { redo = .45 * react; inp = L > 1.1 ? steer(s, dx, dz, Math.abs(H)) : { hold: true, x: 0, z: 0 }; } return inp; }
    if (style === 'creep') { if ((redo -= dt) <= 0) { redo = .12; const v = -s.v.y, hv = Math.hypot(s.v.x, s.v.z); if (H > 5 && v < 7 && hv < 9) inp = L > 1.2 ? steer(s, dx, dz, 30) : { hold: true, x: 0, z: 0 }; else if (H > -7 && L > 2 && hv < 9) { inp = steer(s, dx, dz, 14); } else rest(); } return inp; }
    if (style === 'below') { if ((redo -= dt) <= 0) { redo = .45 * react; const away = 6; if (H > -14 && trail === 0) { const k = l || 1, side = [dx + dz / k * away, dz - dx / k * away]; inp = steer(s, side[0], side[1], 40); } else { trail = 1; if (L > 1.6 && H > -14) { inp = steer(s, dx, dz, 14); } else rest(); if (H > 12) trail = 0; } } return inp; }
    if (inp.hold) { /* when to let go */
      const chase = f.kind === 'big' && !f.calm && f.v.y < -5; if (chase && flee && H < 14) { flee = 0; wait = .7; return rest(); }
      if (hp > 0) { const gap = H - hp; if (gap / rel <= -late * (s.slow > 0 ? s.slowK : 1)) { redo = .3 * react; missed++; errs(s); return rest(); } }
      if (H < 5 && !chase && L < 2) { redo = .2; return rest(); }
      if ((inp.x || inp.z) && dx * inp.x + dz * inp.z < .25) { if (H < 9 || !inp.dive) { redo = .2; rest(); } else inp = { hold: true, x: 0, z: 0, dive: true }; }
    }
    if ((redo -= dt) <= 0) { redo = .45 * react;
      const slow = rel < 5;
      if (inp.hold) { if (L > 1.3) inp = { ...steer(s, dx, dz, H), dive: inp.dive }; else if (H > 9 || (f.kind === 'big' && H > 0)) inp = { hold: true, x: 0, z: 0, dive: true }; else rest(); }
      else if (slow) { if (H > 9) inp = { ...(L > 1.3 ? steer(s, dx, dz, H) : { hold: true, x: 0, z: 0 }), dive: true }; else if (f.kind === 'big' && !f.calm && H > 0) inp = { ...(L > 1.3 ? steer(s, dx, dz, H) : { hold: true, x: 0, z: 0 }), dive: true }; else if (L > 2.2 && H > -9) inp = { ...steer(s, dx, dz, 14), dive: false }; else if (L > 3 && H <= -9) inp = { ...steer(s, dx, dz, 14), dive: false }; } }
    return inp; } };
}
module.exports = { make, union, width, moved };
