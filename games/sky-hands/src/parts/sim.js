/* Pure rules: no DOM, no three.js. Runs in the page (window.SIM) and in node (module.exports).
   Axes: x right on screen, y up, z toward the camera (away is -z; the camera never yaws or rolls).
   Frame: y is height in a frame falling at CFG.fallFriend, so a calm friend hangs still and v is the relative speed.
   Every gameplay number lives in CFG and follows design.md. */
(function (root) {
'use strict';
const CFG = {
  fallFriend: 50, dive: 22, fallSpread: 44, tiltMax: 75,
  accDive: 20, accBrake: 14, accSide: 28, heavy: .015, tiltT: .10, poseT: .10,
  dragDead: 12, dragPx: 78,
  catchSide: 4, catchY: 6, vCatch: 12, vEasy: 14, window: .38, easyN: 2, pullT: .35,
  bumpR: 2.5, bumpUp: 10, bumpSide: 6, stun: .7, bumpPush: 5, assistR: 5, assist: 3,
  perfect: .10, pushV: 6, pushK: 1.6,                      /* let go right at the hoop: friends shove me on the next press */
  comeAt: 12, comeTo: 8, comeV: 16, edge: 26, edgeMax: 30, edgeAcc: 24,
  hexX: 3.0, hexZ: 2.6, tall: 2.4, offT: .12, keep: 1,     /* keep: the promised place only changes for one that is 1 m closer */
  hitStop: .08, hitStopK: .25, hoopR: 3.5,
  kinds: { umbrella: { brake: 4, max: 16 }, big: { dive: 3.5, max: 14, flee: 10, far: 70 }, dog: { side: 4, max: 16, acc: 6, r: 5, T: 6.3 }, octo: { reach: 1.5, max: 3 } }, umbrellaUp: 4,
  deploy: 1000, bedUp: 1500, bedT: 2.2, easyBeds: 2, easy: { reach: 1, v: 14, slack: 1.6 },
  helpT: 20, helpY: 25, helpSide: 6, slowHoop: [.4, .5], slowBump: [.5, .5],
  slack: .8, wob: .5, focus: 380, frame: 45,
  J: { 1: { alt: 5000, goal: 4, sky: 4 }, 2: { alt: 7600, goal: 7, sky: 10 }, 3: { alt: 8400, goal: 0, sky: 15 }, 4: { alt: 6200, goal: 12, sky: 16 }, 5: { alt: 11000, goal: 8, fill: 14 }, 6: { alt: 8000, goal: 0, sky: 29 } },
  J2: { rounds: 3, pairY: 50, pairGap: 15, pairSide: 13 },
  J3: { groups: 9, n: 21, first: 12, apart: 15, next: 45, light: 2.2, easy: 1, band: 6, follow: 8, followV: 10, auto: 2, slow: 20, drift: 4, ball: 3.5, ring: 8, ballIn: 2.8, seats: 3, push: 4, pushT: .33, pushRest: .5, keep: 4, show: 2 },
  J4: { first: 500, gap: 400, sheets: 12, more: 3, round: 1, long: 3.2, longK: 1.35, longMax: 13, seats: 2, own: 2.6, ownAt: [3, 7, 11], apart: [18, 26], sure: 2.5 },
  J5: { first: 3.5, next: 2.5, below: 2300, again: 1400, rounds: 4, rest: 1, slide: 1.4, down: [15, 75], side: [8, 20], round: 1.9, long: 2.8, longK: 1.0, three: 2.7, threeK: .75, maxPieces: 6, near: 15 },
  J6: { cloud: 2000, star: 2.4, starL: 17, dragon: 4.6, dragonL: 18, apart: 30, waves: 5, lines: 2, down: [40, 70], side: [10, 20], rest: 2, every: 24 },
  rush: { to: 200, k: 4, v: 60 },                          /* everybody is here: the next cloud comes up quickly instead of a wait */
  fov: 60,
  cam: { far: 64, near: 42, hFar: 40, hNear: 8, up: 20, hole: 78, fest: 66, festAnchor: .42, festMin: 56, still: 54, anchor: .32, holeAnchor: .36, degps: 15, distK: 2.6, min: 18, max: 60, holeMin: 42, holeMax: 66, holeTop: .09, holeFar: 76, holeSide: .12, holeDist: .25, holeEdge: 1.5, edge: 2.2, under: .27, upMin: 16, upFit: 1.25, upMax: 75, side: .18, dist: .6, upSide: .30, upDist: .35 },
};
const V = { sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }), mul: (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k }), dot: (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, len: a => Math.hypot(a.x, a.y, a.z) };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DEG = Math.PI / 180, TAU = Math.PI * 2;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ease = (tau, dt) => 1 - Math.exp(-dt / tau), toward = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);
const P0 = () => ({ x: 0, y: 0, z: 0 });

/* ================================================================ the star: a hexagonal grid, me in (0,0) */
const cellOff = ([q, r]) => ({ x: CFG.hexX * (q + r / 2), y: 0, z: -CFG.hexZ * r });
const NB = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], key = c => c[0] + ',' + c[1], plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
const count = s => s.members.length, weight = n => 1 / (1 + CFG.heavy * (n - 1));
function shape(s) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const m of s.members) { a = Math.min(a, m.off.x); b = Math.max(b, m.off.x); c = Math.min(c, m.off.z); d = Math.max(d, m.off.z); } return { mid: { x: (a + b) / 2, y: 0, z: (c + d) / 2 }, w: Math.max(b - a, d - c) + CFG.tall }; }
const taken = s => { const u = new Set(s.members.map(m => key(m.cell))); for (const f of s.friends) if (f.pull >= 0) for (const c of f.cells) u.add(key(plus(c, f.cell))); return u; };
function openCells(s, used = taken(s)) { const out = new Map(); for (const k of used) { const m = k.split(',').map(Number); for (const n of NB) { const c = plus(m, n); if (!used.has(key(c))) out.set(key(c), c); } } return [...out.values()]; }
/* every way a group can be fitted to the star without turning it */
function places(s, cells) { const used = taken(s), seen = new Set(), out = []; for (const o of openCells(s, used)) for (const k of cells) { const c = [o[0] - k[0], o[1] - k[1]], id = key(c); if (seen.has(id)) continue; seen.add(id); if (!cells.some(q => used.has(key(plus(q, c))))) out.push(c); } return out; }
/* the shortest shift wins; a promise already shown (f.pv) is kept unless another place is 1 m closer */
function bestCell(s, f, at = s.p) { const fp = f.p || f, cells = f.cells || [[0, 0]]; let b = null, bd = 1e9, pv = 1e9; const near = c => { const w = cellOff(c); return Math.hypot(fp.x - at.x - w.x, fp.z - at.z - w.z); };
  for (const c of places(s, cells)) { const d = near(c); if (d < bd) { bd = d; b = c; } if (f.pv && f.pv[0] === c[0] && f.pv[1] === c[1]) pv = d; }
  return pv <= bd + CFG.keep ? f.pv : b; }
function flood(cells) { const left = new Map(cells.map(m => [key(m.cell || m), m])), out = []; const go = m => { const g = [], st = [m]; left.delete(key(m.cell || m)); while (st.length) { const q = st.pop(); g.push(q); for (const n of NB) { const k = key(plus(q.cell || q, n)), x = left.get(k); if (x) { left.delete(k); st.push(x); } } } return g; }; while (left.size) out.push(go(left.values().next().value)); return out; }
function roundCells(n) { const a = [[0, 0]], u = new Set(['0,0']); while (a.length < n) { let b = null, bd = 1e9; for (const m of a) for (const d of NB) { const c = plus(m, d); if (u.has(key(c))) continue; const o = cellOff(c), l = o.x * o.x + o.z * o.z + (c[0] * .01 + c[1] * .003); if (l < bd) { bd = l; b = c; } } a.push(b); u.add(key(b)); } return a; }

/* friends' gifts while they hold on */
function gifts(s) { const n = { umbrella: 0, big: 0, dog: 0, octo: 0 }, K = CFG.kinds; for (const m of s.members) if (n[s.kind[m.who]] !== undefined) n[s.kind[m.who]]++;
  s.gift = { brake: CFG.accBrake + Math.min(K.umbrella.max, K.umbrella.brake * n.umbrella), dive: CFG.dive + Math.min(K.big.max, K.big.dive * n.big), side: Math.min(K.dog.max, K.dog.side * n.dog), acc: CFG.accSide + K.dog.acc * n.dog, reach: CFG.catchSide + Math.min(K.octo.max, K.octo.reach * n.octo), n }; }
const reach = s => s.gift.reach + (s.easy ? CFG.easy.reach : 0), slack = s => s.easy ? CFG.easy.slack : CFG.slack;
/* how hard a touch may be. Faster falls and shorter stops would squeeze the moment to let go, so the hands get better with them: it always lasts at least CFG.window */
const vCatch = s => Math.max(s.easy || (s.jump === 1 && count(s) <= CFG.easyN) ? CFG.vEasy : CFG.vCatch, Math.sqrt(Math.max(0, 2 * s.gift.brake * weight(count(s)) * (CFG.window * s.gift.dive - 3.5))));

/* ================================================================ building a jump */
let uid = 1000;
function group(s, o) { const f = { id: uid++, kind: o.kind || 'plain', home: { x: o.x, y: o.y, z: o.z }, p: { x: o.x, y: o.y, z: o.z }, v: P0(), spin: 0, kx: 0, kz: 0, come: false, vy: 0, pull: -1, ph: o.ph || 0, cells: o.cells || [[0, 0]], whos: o.whos, pair: o.pair || 0, calm: !!o.calm, pv: null, born: s.t, line: o.line || 0 };
  if (f.whos.length === 1) s.kind[f.whos[0]] = f.kind; if (f.kind === 'dog' && !f.calm) { const K = CFG.kinds.dog; f.p.x += K.r * Math.sin(f.ph); f.p.z += K.r * Math.cos(f.ph); } s.friends.push(f); return f; }
const used = s => new Set([...s.members.map(m => m.who), ...s.friends.flatMap(f => f.whos), ...s.stuck, ...s.sheets.flatMap(q => q.done ? [] : q.holes.flatMap(h => h.seats.map(z => z.who))), ...s.wait.flatMap(w => w.whos), ...s.sat.map(z => z.who)]);
const ORDER = [1, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 2, 3, 4];
const fresh = (s, kind) => { const u = used(s), w = ORDER.find(i => !u.has(i)); if (kind && w) s.kind[w] = kind; return w; };
/* carry: [{who, kind, cell}] from the jump before, without me */
function create(jump, seed, carry = [], opt = {}) {
  const s = { seed, jump, t: 0, alt: CFG.J[jump].alt, state: 'fall', p: P0(), v: { x: 0, y: 6, z: 0 }, tx: 0, tz: 0, open: 1, hold: false, stun: 0, stop: 0, kind: {}, restTo: {}, octo: !!opt.octo,
    members: [{ who: 0, cell: [0, 0], off: P0() }], friends: [], sheets: [], stuck: [], wait: [], ev: [], r: rng(seed * 991 + jump * 77), stage: 0, next: 0, beds: 0, easy: false, lastGot: 0, row: 0, slow: 0, slowK: 1, perfect: 0, boost: false, push: false, hoopAt: -9, cur: 0,
    lit: 0, swarms: [], sat: [], aim: 0, free: 0,
    stats: { bumps: 0, catches: [], presses: 0, sheets: [], beds: 0, perfect: 0, rounds: [] } };
  for (const c of carry) { s.members.push({ who: c.who, cell: c.cell.slice(), off: cellOff(c.cell) }); s.kind[c.who] = c.kind || 'plain'; }
  s.goal = CFG.J[jump].goal; gifts(s); if (jump === 5) while (count(s) - 1 < CFG.J[5].fill) { const c = openCells(s).sort((a, b) => dist0(a) - dist0(b))[0], w = fresh(s, 'plain'); s.members.push({ who: w, cell: c, off: cellOff(c) }); s.kind[w] = 'plain'; }
  if (jump === 4) sheet4(s); if (jump === 5) { s.boltAt = CFG.J5.first; s.types = null; } if (jump === 6) { sheet6(s); wave6(s); }
  if (jump < 3) script(s); if (jump === 3) swarms3(s); return s;
}
const dist0 = c => { const o = cellOff(c); return o.x * o.x + o.z * o.z + c[0] * .01; };
const carryOf = s => s.members.slice(1).map(m => ({ who: m.who, kind: s.kind[m.who] || 'plain', cell: m.cell.slice() }));

/* jumps 1 and 2: who comes next */
function at(s, dx, dy, dz) { const c = { x: clamp(s.p.x + dx, -24, 24), y: s.p.y + dy, z: clamp(s.p.z + dz, -24, 24) }; return c; }
const inside = (s, a, l) => { let x = Math.cos(a) * l, z = Math.sin(a) * l; if (Math.abs(s.p.x + x) > 22) x = -x; if (Math.abs(s.p.z + z) > 22) z = -z; return [x, z]; };
function script(s) {
  const r = s.r, k = s.stage++;
  if (s.jump === 1) { const L = [[0, -45, 0], [12, -60, 0], [-16, -90, -10], [0, -70, -14]][k]; if (!L) return; group(s, { ...at(s, L[0], L[1], L[2]), whos: [k + 1] }); return; }
  if (k < 3) { const kind = ['umbrella', 'big', 'dog'][k], [x, z] = inside(s, r() * TAU, [4, 3, 8][k]); group(s, { ...at(s, x, [-60, -40, -55][k], z), kind, whos: [fresh(s, kind)], ph: r() * TAU }); return; }
  if (k < 3 + CFG.J2.rounds) { /* two pairs at one height: one stands left-right, the other front-back */
    const K = CFG.J2, kinds = (s.pairKinds = s.pairKinds || shuffle(shuffle(s.octo ? ['umbrella', 'big', 'dog', 'octo'] : ['umbrella', 'big', 'dog'], r).slice(0, 3), r)); let a = r() * TAU, c; for (let i = 0; i < 12; i++) { c = [0, Math.PI].map(d => [s.p.x + Math.cos(a + d) * K.pairSide, s.p.z + Math.sin(a + d) * K.pairSide]); if (c.every(q => Math.hypot(...q) < 23)) break; if (i === 10) { c = c.map(q => { const l = Math.hypot(...q), m = Math.min(1, 21 / l); return [q[0] * m, q[1] * m]; }); break; } a += .52; }
    const swap = r() < .5 ? 1 : 0, pick = [0, 1].map(i => { const q = kinds[(k - 3 + i) % 3]; return [q, q]; }); /* both friends of a pair are of one kind, so choosing a pair is choosing a gift */
    c.forEach((q, i) => { const wide = (i + swap) % 2 === 0; [-1, 1].forEach((d, j) => group(s, { x: q[0] + (wide ? d * K.pairGap / 2 : 0), y: s.p.y - K.pairY, z: q[1] + (wide ? 0 : d * K.pairGap / 2), kind: pick[i][j], whos: [fresh(s, pick[i][j])], pair: k * 10 + i, calm: true })); });
  }
}

/* ================================================================ jump 3: paper lanterns and balloons. A swarm is a flat picture of lanterns; whoever of the star comes near lights them */
const LAMPS = { row: u => [16 * u], column: u => [0, 16 * u], ring: (u, i, n) => [CFG.J3.ring * Math.cos(i * TAU / n), CFG.J3.ring * Math.sin(i * TAU / n)], wave: u => [16 * u, 8 * Math.sin(4.2 * u)],
  two: (u, i) => { const k = i >> 1, l = 4.6 * Math.sqrt((k + .3) / 10.5); return [(i % 2 ? 11 : -11) + l * Math.cos(k * 2.4), l * Math.sin(k * 2.4)]; }, vee: u => [15 * u, 20 * Math.abs(u) - 10] }, SWARMS = Object.keys(LAMPS);
const BALLS = { row: [[-8, 13], [8, -13]], column: [[13, -8], [-13, 8]], ring: [[0, 0]], wave: [[-8, 10]], two: [[0, 0]], vee: [[0, 5]] };
const lampsOf = (type, n) => Array.from({ length: n }, (_, i) => { const p = LAMPS[type](i / (n - 1) * 2 - 1, i, n), w = 5 * (i % 3 - 1); return type === 'row' ? [p[0], w] : type === 'column' ? [w, p[1]] : p; });
function swarm(s, type, x, z, n, balls, fx = 1, fz = 1) { const q = { id: uid++, type, x, z, y: s.p.y - CFG.J3.next, born: s.t, leave: 0, done: false, lamps: lampsOf(type, n).map(p => ({ x: x + p[0] * fx, z: z + p[1] * fz, lit: 0 })), balls: balls ? BALLS[type].map(b => ({ x: x + b[0] * fx, z: z + b[1] * fz, r: type === 'ring' || type === 'two' || type === 'vee' ? CFG.J3.ballIn : CFG.J3.ball, hit: -9 })) : [] }; s.swarms.push(q); return q; }
function swarms3(s) { const K = CFG.J3, r = s.r; s.turnAt = s.t; s.aim = 0;
  if (!s.lit) { swarm(s, 'row', (r() < .5 ? -1 : 1) * 6, -5, K.first, false); return; }
  let two; do two = shuffle(SWARMS, r).slice(0, 2); while (s.was && s.was.every(t => two.includes(t))); s.was = two;
  /* the two stand on opposite sides of the middle, turned the way that keeps them inside the calm air and each other's balloons out of the lanterns */
  let b = null; for (let i = 0; i < 16; i++) { const a = r() * TAU, x = Math.cos(a) * K.apart, z = Math.sin(a) * K.apart, f = [0, 1, 2, 3].map(() => r() < .5 ? -1 : 1), mk = (t, k) => { const g = { x: k ? -x : x, z: k ? -z : z, fx: f[k * 2], fz: f[k * 2 + 1] }; g.l = lampsOf(t, K.n).map(p => [g.x + p[0] * g.fx, g.z + p[1] * g.fz]); g.b = BALLS[t].map(p => [g.x + p[0] * g.fx, g.z + p[1] * g.fz]); return g; }, A = mk(two[0], 0), B = mk(two[1], 1);
    const far = q => q.l.reduce((m, p) => m + Math.max(0, Math.hypot(...p) - 27), 0), on = (q, o) => q.b.reduce((m, c) => m + o.l.filter(p => Math.hypot(p[0] - c[0], p[1] - c[1]) < K.ball + 1.5).length, 0), v = far(A) + far(B) + 4 * (on(A, B) + on(B, A)); if (!b || v < b.v) b = { v, A, B }; }
  swarm(s, two[0], b.A.x, b.A.z, K.n, true, b.A.fx, b.A.fz); swarm(s, two[1], b.B.x, b.B.z, K.n, true, b.B.fx, b.B.fz); }
const litR = s => CFG.J3.light + (s.beds >= CFG.easyBeds ? CFG.J3.easy : 0), live3 = s => s.swarms.filter(q => !q.done && !q.leave), dark = q => q.lamps.filter(l => !l.lit);
/* the swarm I am after: the one with an unlit lantern nearest to my shadow; another one has to be 4 m nearer to take over */
function aim3(s, g = glide(s)) { const d = q => Math.min(...dark(q).map(l => Math.min(...s.members.map(m => Math.hypot(l.x - g.x - m.off.x, l.z - g.z - m.off.z))))) - (q.id === s.aim ? CFG.J3.keep : 0); let b = null, bd = 1e9; for (const q of live3(s)) { const e = d(q); if (e < bd) { bd = e; b = q; } } s.aim = b ? b.id : 0; return b; }
const aimed = s => s.swarms.find(q => q.id === s.aim && !q.done && !q.leave) || null;
/* would letting go now bring me to the height where this swarm's lanterns light? */
const inBand = (s, q) => { const v = Math.max(0, -s.v.y), end = s.p.y - v * v / (2 * s.gift.brake * weight(count(s))); return s.p.y >= q.y - CFG.J3.band && end <= q.y + CFG.J3.band; };
const inB = (s, m, b) => Math.hypot(s.p.x + m.off.x - b.x, s.p.z + m.off.z - b.z);
/* friends the balloons would take on the way from here to my shadow */
function sitting(s, g = glide(s)) { const out = new Set(); if (s.jump !== 3) return out; const q = aimed(s); if (!q) return out; for (const k of live3(s)) if (Math.abs(k.y - q.y) < 1) for (const b of k.balls) s.members.filter(m => segD(b.x, b.z, [s.p.x + m.off.x, s.p.z + m.off.z, g.x + m.off.x, g.z + m.off.z]) < b.r + .3).sort((a, c) => inB(s, a, b) - inB(s, c, b)).slice(0, roomOn(s, b)).forEach(m => out.add(key(m.cell))); return out; }
/* people who let go leave; whoever lost the last hand closes up at the nearest open place */
function closeUp(s, out) { s.members = s.members.filter(m => !out.includes(m)); const isl = flood(s.members), mine = isl.find(g => g.some(m => !m.who)); s.members = [mine.find(m => !m.who), ...mine.filter(m => m.who)]; for (const g of isl) if (g !== mine) for (const m of g.sort((a, b) => dist0(a.cell) - dist0(b.cell))) { m.cell = bestCell(s, { x: s.p.x + m.off.x, z: s.p.z + m.off.z }); s.members.push(m); }
  for (const f of s.friends) if (f.pull >= 0) { const p = f.pull; f.pull = -1; f.pv = null; f.cell = bestCell(s, f); f.pull = p; } }
const floatOff = (s, dt) => { for (const q of s.swarms) if (q.leave || q.done) { q.leave += dt; q.y += Math.min(20, q.leave * (q.done ? 10 : 24)) * dt; } s.swarms = s.swarms.filter(q => q.leave < CFG.J3.show); };
/* a balloon has room for a few; the rest pass over it */
const roomOn = (s, b) => CFG.J3.seats - s.sat.filter(z => z.bx === b.x && z.bz === b.z).length;
function festival(s, dt) {
  const K = CFG.J3, L = live3(s);
  if (s.lit >= K.groups) { if (!s.friends.length) finish(s); return; }
  const low = Math.max(...L.map(q => q.y)); if (s.p.y < low - K.follow) { const d = Math.min(low - K.follow - s.p.y, 0) * -1, e = Math.min(d, K.followV * dt); for (const q of L) q.y -= e; }
  const A = aim3(s), R = litR(s);
  if (A && s.t - s.turnAt > K.slow) for (const l of dark(A)) { const dx = s.p.x - l.x, dz = s.p.z - l.z, d = Math.hypot(dx, dz), e = Math.min(d, K.drift * dt); if (d > .1) { l.x += dx / d * e; l.z += dz / d * e; } }
  for (const q of L) { if (Math.abs(s.p.y - q.y) > K.band) continue;
    if (s.t >= s.free) for (const b of q.balls) { const hit = s.members.filter(m => inB(s, m, b) < b.r).sort((a, c) => inB(s, a, b) - inB(s, c, b)).slice(0, roomOn(s, b)); if (!hit.length) continue; b.hit = s.t;
      if (hit.some(m => !m.who)) { /* a balloon gives under me and slides me off; nobody is lost */ let dx = s.p.x - b.x, dz = s.p.z - b.z, l = Math.hypot(dx, dz); if (l < .2) { dx = 1; dz = 0; l = 1; } const v = K.push / K.pushT; s.v = { x: dx / l * v, y: 4, z: dz / l * v }; s.stun = K.pushT; s.free = s.t + K.pushT + K.pushRest; s.tx = s.tz = 0; s.stats.soft = (s.stats.soft || 0) + 1; s.ev.push({ k: 'soft', at: { x: b.x, y: q.y, z: b.z } }); break; }
      for (const m of hit) s.sat.push({ who: m.who, q: q.id, x: s.p.x + m.off.x, z: s.p.z + m.off.z, bx: b.x, bz: b.z, t: s.t }); closeUp(s, hit); gifts(s); s.stats.sat = (s.stats.sat || 0) + hit.length; s.ev.push({ k: 'sit', whos: hit.map(m => m.who), at: { x: b.x, y: q.y, z: b.z } }); }
    const now = []; for (const l of q.lamps) if (!l.lit && s.members.some(m => Math.hypot(s.p.x + m.off.x - l.x, s.p.z + m.off.z - l.z) <= R)) { l.lit = s.t; now.push(l); }
    if (now.length) s.ev.push({ k: 'lamp', n: now.length, of: q.lamps.length - dark(q).length, id: q.id, at: { x: now[0].x, y: q.y, z: now[0].z } });
    if (dark(q).length <= K.auto) { for (const l of dark(q)) l.lit = s.t; groupLit(s, q); return; } }
}
/* a whole swarm shines: everybody who sat comes back, one new friend jumps in, and the next two are already below */
function groupLit(s, q) { const K = CFG.J3; q.done = true; s.lit++; s.lastGot = s.t; for (const o of s.swarms) if (o !== q && !o.leave) o.leave = .01; s.stats.rounds.push({ type: q.type, other: (s.swarms.find(o => o !== q && !o.done && o.leave === .01) || {}).type, t: s.t - s.turnAt, n: count(s), sat: s.sat.length });
  const who = fresh(s, 'plain'), back = s.sat.splice(0), b = q.balls[0] || q, room = CFG.J[3].sky - friendsOf(s) - back.length; if (room > 0) back.push({ who, bx: b.x, bz: b.z, x: b.x, z: b.z, fresh: true }); else s.boost = true;
  back.forEach((z, i) => { const f = group(s, { x: z.x, y: s.p.y, z: z.z, whos: [z.who], kind: s.kind[z.who] || 'plain' }); f.p = { x: z.x, y: q.y + 1, z: z.z }; f.v = { ...s.v }; f.seat = true; beginPull(s, f, 0); });
  s.ev.push({ k: 'swarm', id: q.id, n: s.lit, back: back.length, gold: room <= 0, at: { x: q.x, y: q.y, z: q.z } }); if (s.lit < K.groups) swarms3(s); }

/* ================================================================ holes in the clouds */
/* a hole is a set of thick strokes: a person is through when closer than R (+ slack) to one of them */
const segD = (x, z, g) => { const ax = g[2] - g[0], az = g[3] - g[1], l = ax * ax + az * az, u = l ? clamp(((x - g[0]) * ax + (z - g[1]) * az) / l, 0, 1) : 0; return Math.hypot(x - g[0] - ax * u, z - g[1] - az * u); };
const holeD = (h, x, z) => { let d = 1e9; for (const g of h.segs) { const e = segD(x - h.x, z - h.z, g); if (e < d) d = e; } return d - h.R; };
const outlineSegs = cells => { const u = new Set(cells.map(key)), out = []; for (const c of cells) { const a = cellOff(c); out.push([a.x, a.z, a.x, a.z]); for (const n of NB) { const d = plus(c, n); if (u.has(key(d)) && key(d) > key(c)) { const b = cellOff(d); out.push([a.x, a.z, b.x, b.z]); } } } return out; };
const HOLE = { round: R => ({ R, segs: [[0, 0, 0, 0]] }), longX: (R, L) => ({ R, segs: [[-L, 0, L, 0]] }), longZ: (R, L) => ({ R, segs: [[0, -L, 0, L]] }), three: (R, L) => ({ R, segs: [[1, 0], [-1, 1], [0, -1]].map(c => { const o = cellOff(c), k = L / Math.hypot(o.x, o.z); return [0, 0, o.x * k, o.z * k]; }) }), star: (R, L) => ({ R, segs: [0, 1, 2].map(i => { const a = i * Math.PI / 3; return [-Math.cos(a) * L, -Math.sin(a) * L, Math.cos(a) * L, Math.sin(a) * L]; }) }) };
/* where the star (or any cells) fits best: fewest left outside, then most room. x,z = my own place from the hole's middle */
function bestFit(cells, h, sl = CFG.slack) {
  const pts = cells.map(c => { const o = cellOff(c); return [o.x, o.z]; }); let mx = 0, mz = 0; for (const p of pts) { mx += p[0] / pts.length; mz += p[1] / pts.length; }
  let b = { n: 99, room: -99, x: 0, z: 0 }; const o = { x: 0, z: 0, R: h.R, segs: h.segs };
  const test = (x, z) => { let n = 0, w = 1e9; for (const p of pts) { const d = sl - holeD(o, x + p[0], z + p[1]); if (d < 0) { if (++n > b.n) return; } if (d < w) w = d; } if (n < b.n || (n === b.n && w > b.room + 1e-6)) b = { n, room: w, x, z }; };
  const spread = Math.max(4, ...pts.map(p => Math.hypot(p[0] - mx, p[1] - mz))); for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) test(-mx + i * spread / 6, -mz + j * spread / 6);
  for (const d of [1.2, .5, .2]) for (let k = 0; k < 2; k++) { const c = b; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) test(c.x + i * d, c.z + j * d); }
  return b;
}
const cellsOf = s => s.members.map(m => m.cell);
const fitOf = (s, h) => { const k = s.members.map(m => key(m.cell)).join('|') + (s.easy ? '!' : ''); if (h.fk !== k) { h.fk = k; h.ff = bestFit(cellsOf(s), h, slack(s)); } return h.ff; };
const outside = (s, q, p) => s.members.filter(m => !q.holes.some(h => holeD(h, p.x + m.off.x, p.z + m.off.z) <= slack(s)));
const curSheet = s => s.sheets.find(q => !q.done) || null, sheetY = (s, q) => q.alt - s.alt, toSheet = s => { const q = curSheet(s); return q ? s.p.y - sheetY(s, q) : 1e9; };
const addSheet = (s, alt, holes) => { const q = { k: s.sheets.length, alt, holes, done: false }; holes.forEach(h => { h.seats = h.seats || []; }); s.sheets.push(q); return q; };
const gapOf = (a, b) => { let d = 1e9; for (const g of a.segs) for (let i = 0; i <= 8; i++) d = Math.min(d, holeD(b, a.x + g[0] + (g[2] - g[0]) * i / 8, a.z + g[1] + (g[3] - g[1]) * i / 8)); return d - a.R; };
function twoSpots(r, a, b, lo, hi) { let best = null; for (let i = 0; i < 40; i++) { const w = r() * TAU, d = (lo + (hi - lo) * r()) / 2, cx = (r() - .5) * 6, cz = (r() - .5) * 6; a.x = cx + Math.cos(w) * d; a.z = cz + Math.sin(w) * d; b.x = cx - Math.cos(w) * d; b.z = cz - Math.sin(w) * d; const g = gapOf(a, b); if (!best || g > best[0]) best = [g, a.x, a.z, b.x, b.z]; if (g > 2.5) return; } [, a.x, a.z, b.x, b.z] = best; if (best[0] < 1) { const k = 1 + (1 - best[0]) / Math.hypot(a.x - b.x, a.z - b.z); a.x *= k; a.z *= k; b.x *= k; b.z *= k; } }
function rim(h, a) { let l = 0; while (holeD(h, h.x + Math.cos(a) * l, h.z + Math.sin(a) * l) < .9 && l < 40) l += .2; return { x: h.x + Math.cos(a) * l, z: h.z + Math.sin(a) * l }; }

function sheet4(s) {
  const K = CFG.J4, r = s.r, k = s.sheets.length, n = count(s), m = Math.max(5, n + 1), L = Math.min(K.longMax, K.longK * (m - 1)), mk = t => ({ type: t, ...(t === 'round' ? HOLE.round(1.5 * Math.sqrt(m) + K.round) : HOLE[t](K.long, L)) }); let all = shuffle(['round', 'longX', 'longZ'], r).map(mk); const was = s.stats.sheets.length ? s.stats.sheets[s.stats.sheets.length - 1].type : ''; if (all.some(h => h.type === was)) all = all.filter(h => h.type !== was); /* never the same kind of hole twice running */ else if (k) { /* the best and the worst of the three */ const f = h => bestFit(cellsOf(s), h, slack(s)).n; all.sort((a, b) => f(a) - f(b)); all = shuffle([all[0], all[2]], r); }
  const holes = all.slice(0, 2);
  if (K.ownAt.includes(k)) holes[r() * 2 | 0] = { type: 'own', R: K.own, segs: outlineSegs(cellsOf(s)) };
  const ws = holes.map(h => h.type === 'round' ? [1] : h.type === 'own' ? [] : Array(K.seats).fill(1)), sizes = holes.map(h => bestFit(cellsOf(s), h, slack(s)).n);
  { /* one of the two always suits my star (fully: the first one, and every one after a landing on the cloud bed), the other is as tight as it comes: reading the holes is worth it */ const e = sizes[0] <= sizes[1] ? 0 : 1; for (let i = 0; i < (k && !s.beds ? K.sure : 15) / .25 && bestFit(cellsOf(s), holes[e], slack(s)).n; i++) holes[e].R += .25; }
  twoSpots(r, holes[0], holes[1], ...K.apart); const q = addSheet(s, (k ? s.sheets[k - 1].alt : s.alt + s.p.y) - (k ? K.gap : K.first), holes); holes.forEach(h => { h.seats = []; });
  let room = CFG.J[4].sky - (count(s) - 1) - s.stuck.length; const order = shuffle([0, 1], r);
  for (const i of order) { const h = holes[i], a0 = h.type === 'longX' ? 0 : h.type === 'longZ' ? Math.PI / 2 : r() * TAU; ws[i].forEach((_, j) => { if (room <= 0) return; room--; const kind = (k + 1) % 3 === 0 && j === 0 && h.type !== 'round' ? shuffle(s.octo ? ['umbrella', 'big', 'dog', 'octo'] : ['umbrella', 'big', 'dog'], r)[0] : 'plain', who = fresh(s, kind); h.seats.push({ who, ...rim(h, a0 + j * Math.PI) }); }); }
  const e = holes.slice().sort((a, b) => bestFit(cellsOf(s), a, slack(s)).n - bestFit(cellsOf(s), b, slack(s)).n)[0], o = holes.find(h => h !== e), lg = holes.filter(h => h.type[0] === 'l');
  /* friends who were snagged wait in turns at the long hole and at the one that suits my star, so neither always staying round nor always playing safe brings everybody back */
  s.stuck.splice(0).forEach((who, i) => { const g = i % 2 || s.beds ? e : lg.length === 1 ? lg[0] : o; g.seats.push({ who, back: true, ...rim(g, .9 + i * 1.1) }); });
}

/* jump 5: the star is torn into groups of neighbours */
function pieces(s) { const r = s.r, left = s.members.slice(1), n = left.length, want = n >= 13 ? 5 : n >= 9 ? 4 + (r() < .5 ? 1 : 0) : Math.max(1, Math.round(n / 2.6)), out = [], sizes = []; let rest = n; for (let i = want; i > 0; i--) { const k = clamp(Math.round(rest / i + (r() - .5)), i === 1 ? rest : 2, 4); sizes.push(Math.min(rest, k)); rest -= sizes[sizes.length - 1]; }
  const free = new Map(left.map(m => [key(m.cell), m])), deg = m => NB.filter(d => free.has(key(plus(m.cell, d)))).length;
  for (const size of sizes) { if (!free.size) break; const list = [...free.values()].sort((a, b) => deg(a) - deg(b) || dist0(b.cell) - dist0(a.cell)), g = [list[0]]; free.delete(key(g[0].cell)); while (g.length < size) { const near = [...free.values()].filter(m => g.some(q => NB.some(d => key(plus(q.cell, d)) === key(m.cell)))); if (!near.length) break; near.sort((a, b) => deg(a) - deg(b) || r() - .5); g.push(near[0]); free.delete(key(near[0].cell)); } out.push(g); }
  while (free.size) { const m = free.values().next().value; free.delete(key(m.cell)); const t = out.filter(g => g.length < 4 && g.some(q => NB.some(d => key(plus(q.cell, d)) === key(m.cell)))).sort((a, b) => a.length - b.length)[0]; if (t) t.push(m); else out.push([m]); }
  return out.map(g => ({ whos: g.map(m => m.who), cells: g.map(m => [m.cell[0] - g[0].cell[0], m.cell[1] - g[0].cell[1]]), from: V.add(s.p, g[0].off) })); }
function scatter(s, list, T) { const K = CFG.J5, r = s.r, a0 = r() * TAU, n = list.length, ys = shuffle(list.map((_, i) => i), r);
  list.forEach((g, i) => { const a = a0 + i * TAU / n + (r() - .5) * .5, l = K.side[0] + (K.side[1] - K.side[0]) * r(); let y = K.down[0] + (K.down[1] - K.down[0]) * (ys[i] + r()) / n; y = Math.max(y, l < K.near ? Math.sqrt(K.near * K.near - l * l) + 1 : 0); const c = g.cells.reduce((m, q) => { const o = cellOff(q); return { x: m.x + o.x / g.cells.length, z: m.z + o.z / g.cells.length }; }, { x: 0, z: 0 });
    const b = { x: clamp(s.p.x * .5 + Math.cos(a) * l, -22, 22) - c.x, y: -y, z: clamp(s.p.z * .5 + Math.sin(a) * l, -22, 22) - c.z }, from = g.from || V.add(s.p, { x: b.x * 1.6, y: 30, z: b.z * 1.6 }), f = group(s, { ...from, cells: g.cells, whos: g.whos, kind: g.whos.length === 1 ? s.kind[g.whos[0]] : 'plain', calm: true }); f.fly = { a: from, b: { x: b.x, y: s.p.y + b.y, z: b.z }, t: 0, T }; }); }
function strike(s) { const K = CFG.J5, r = s.r, at = s.stats.rounds.length, one = s.stuck.filter(w => (s.restTo[w] || 0) <= at); /* whoever was snagged by the last cloud sits out this lightning */
  s.stuck = s.stuck.filter(w => !one.includes(w)); const N = count(s) + one.length + s.wait.reduce((a, w) => a + w.whos.length, 0);
  if (!s.types) { const c = ['round', 'longX', 'longZ'].map(t => [t, bestFit(cellsOf(s), hole5(t, N)).n]), m = Math.max(...c.map(q => q[1])), first = shuffle(c.filter(q => q[1] === m), r)[0][0]; s.types = [first, ...shuffle(['round', 'longX', 'longZ'].filter(t => t !== first), r), 'three']; }
  const h = hole5(s.types[s.stats.rounds.length % s.types.length], N), a = r() * TAU, l = 3 + r() * 5; h.x = Math.cos(a) * l; h.z = Math.sin(a) * l; let list = pieces(s); list.push(...s.wait.splice(0));
  while (one.length) { if (list.length + one.length > K.maxPieces && one.length > 1) { const d = NB[r() * 3 | 0]; list.push({ whos: one.splice(0, 2), cells: [[0, 0], d] }); } else list.push({ whos: [one.shift()], cells: [[0, 0]] }); }
  s.members = [s.members[0]]; gifts(s); scatter(s, list, K.slide); addSheet(s, s.alt + s.p.y - K.below, [h]); s.stats.rounds.push({ type: h.type, pieces: list.length, N, t: s.t }); s.lastGot = s.t; s.boost = false; s.ev.push({ k: 'bolt', n: list.length }); }
const hole5 = (t, N) => { const K = CFG.J5; return { type: t, x: 0, z: 0, ...(t === 'round' ? HOLE.round(1.5 * Math.sqrt(N) + K.round) : t === 'three' ? HOLE.three(K.three, K.threeK * (N - 1)) : HOLE[t](K.long, K.longK * (N - 1))) }; };

/* jump 6: two great holes and lines of friends */
function sheet6(s) { const K = CFG.J6, t = s.r() < .5 ? 'longX' : 'longZ', side = s.r() < .5 ? -1 : 1, a = { type: 'star', ...HOLE.star(K.star, K.starL) }, b = { type: 'dragon', dir: t, ...HOLE[t](K.dragon, K.dragonL) }, d = K.apart / 2 * side; a.x = t === 'longX' ? 0 : -d; a.z = t === 'longX' ? -d : 0; b.x = -a.x; b.z = -a.z; addSheet(s, K.cloud, [a, b]); }
function wave6(s) { const K = CFG.J6, r = s.r, w = s.stage++; if (w >= K.waves) return; if (!s.lines) { const u = used(s), left = shuffle(ORDER.filter(i => !u.has(i)), r), n = K.waves * K.lines; s.lines = []; for (let i = 0; i < n; i++) s.lines.push(left.splice(0, Math.ceil(left.length / (n - i)))); s.lines = shuffle(s.lines, r); }
  const ds = shuffle([0, 1, 2], r), a0 = r() * TAU; for (let i = 0; i < K.lines; i++) { const whos = s.lines[w * K.lines + i]; if (!whos || !whos.length) continue; const d = NB[ds[i]], n = whos.length, c0 = -(n - 1) / 2, o = cellOff(d), a = a0 + i * Math.PI + (r() - .5) * .6, l = K.side[0] + (K.side[1] - K.side[0]) * r();
    const x = clamp(s.p.x * .6 + Math.cos(a) * l, -20, 20) + c0 * o.x, z = clamp(s.p.z * .6 + Math.sin(a) * l, -20, 20) + c0 * o.z; whos.forEach(q => { if (!s.kind[q]) s.kind[q] = 'plain'; (s.waveOf = s.waveOf || {})[q] = w + 1; }); group(s, { x, y: s.p.y - K.down[0] - (K.down[1] - K.down[0]) * r(), z, cells: whos.map((_, j) => [d[0] * j, d[1] * j]), whos, kind: n === 1 ? s.kind[whos[0]] : 'plain', calm: true, line: w + 1 }); }
  s.waveAt = s.t; s.ev.push({ k: 'wave', w }); }

/* ================================================================ motion */
/* one rule for me, for the signs' look ahead, and for the bots' own feel */
function motion(v, hold, tx, tz, n, dt, G, push = 1) {
  const k = weight(n), l = Math.min(1, Math.hypot(tx, tz)), phi = CFG.tiltMax * DEG * l, h = hold ? (CFG.dive * Math.sin(phi) + G.side * l) / (l || 1) : 0, vy = hold ? -G.dive * Math.cos(phi) : CFG.fallFriend - CFG.fallSpread;
  v.y = toward(v.y, vy, (vy < v.y ? CFG.accDive * push : G.brake) * k * dt);
  const dx = h * tx - v.x, dz = h * tz - v.z, d = Math.hypot(dx, dz), a = Math.min(1, G.acc * k * dt / (d || 1)); v.x += dx * a; v.z += dz * a;
}
function friendMove(f, s, dt) {
  const o = f.p;
  if (f.fly) { const y = f.fly; y.t = Math.min(1, y.t + dt / y.T); const e = y.t * y.t * (3 - 2 * y.t), b = y.rel ? V.add(s.p, y.b) : y.b; f.p = V.add(V.mul(y.a, 1 - e), V.mul(b, e)); f.home = { ...f.p }; if (y.t >= 1) { f.fly = null; f.kindOff = false; } f.v = P0(); return; }
  if (f.leave) { f.leave += dt; f.home = { ...f.home, y: f.home.y + 30 * dt * Math.min(1, f.leave) }; f.p = { ...f.home }; return; }
  const K = CFG.kinds, H = s.p.y - f.home.y; let dx = 0, dz = 0, vy = 0; f.home = { ...f.home };
  if (f.spin > 0) { f.spin -= dt; f.home.x += f.kx * dt; f.home.z += f.kz * dt; }
  if (!f.calm) { if (f.kind === 'umbrella') vy = CFG.umbrellaUp; if (f.kind === 'big') vy = H > K.big.far ? 0 : -(s.gift.dive - K.big.flee); if (f.kind === 'dog') { const a = s.t * TAU / K.dog.T + f.ph; dx = K.dog.r * Math.sin(a); dz = K.dog.r * Math.cos(a); } }
  if (-H > CFG.comeAt) f.come = true;
  if (f.come) { const stop = f.vy * f.vy / (2 * CFG.accBrake); f.vy = toward(f.vy, -H > CFG.comeTo + stop ? -CFG.comeV : 0, CFG.accBrake * dt); if (-H <= CFG.comeTo + .5 && f.vy > -.5) { f.come = false; f.vy = 0; } vy = f.vy; }
  f.home.y += vy * dt; f.p = { x: f.home.x + dx, y: f.home.y, z: f.home.z + dz }; if (dt > 0) f.v = V.mul(V.sub(f.p, o), 1 / dt);
}
/* do the star and a group touch, and how? every pair of people counts */
function sideGap(s, f, at = s.p) { let d = 1e9; for (const q of f.cells) { const o = cellOff(q), x = f.p.x + o.x - at.x, z = f.p.z + o.z - at.z; for (const m of s.members) { const h = Math.hypot(x - m.off.x, z - m.off.z); if (h < d) d = h; } } return d; }
function touch(s, f) { const dy = f.p.y - s.p.y; if (Math.abs(dy) > CFG.catchY) return ''; const rel = V.len(V.sub(s.v, f.v)), vc = vCatch(s), side = sideGap(s, f); if (rel <= vc) return side <= reach(s) ? 'catch' : ''; return Math.hypot(side, dy) <= CFG.bumpR ? 'bump' : ''; }
/* what happens if I let go right now: the real step is run ahead on a copy, so the sign cannot disagree with the rule */
function letGo(s, f) {
  if (f.fly || f.leave || f.spin > 0 || s.stun > 0) return '';
  const g = { ...f }, q = { ...s, v: { ...s.v }, probe: true, friends: [g], ev: [], sheets: [], stats: { bumps: 0, catches: [], presses: 0 } }, up = g.p.y > s.p.y, n = up ? 360 : 180;
  for (let i = 0; i < n; i++) { step(q, { hold: false, x: 0, z: 0 }, 1 / 60); for (const e of q.ev) if (e.k === 'reach') return 'catch'; else if (e.k === 'bump') return 'bump'; if (!up && q.v.y > g.v.y && q.p.y > g.p.y + CFG.catchY + 1) return ''; if (up && q.p.y > g.p.y + CFG.catchY + 1) return ''; }
  return '';
}
const glide = s => { const k = 2 * s.gift.acc * weight(count(s)), h = Math.hypot(s.v.x, s.v.z); return { x: s.p.x + s.v.x * h / k, z: s.p.z + s.v.z * h / k }; };
function hoop(s, f) { const v = f.v.y - s.v.y; return s.hold && s.p.y > f.p.y && v > vCatch(s) ? (v * v - 4) / (2 * s.gift.brake * weight(count(s))) + 2 : 0; }
/* far, over (my shadow is in the circle), open (let go now: a catch), late (even letting go now: a bump). Worked out once per instant */
function sign(s, f) { if (f.sgT === s.t && !s.probe) return f.sg; const r = letGo(s, f), g = glide(s); f.sgT = s.t; return f.sg = r === 'bump' ? 'late' : r === 'catch' ? 'open' : sideGap(s, f, g) <= reach(s) ? 'over' : 'far'; }

function beginPull(s, f, rel) {
  if (s.probe) { f.pull = 0; s.ev.push({ k: 'reach' }); return; }
  f.pv = bestCell(s, f); f.cell = f.pv; f.pull = 0; f.from = V.sub(f.p, s.p); f.rel = rel; f.gold = s.perfect === f.id; s.perfect = 0; s.ev.push({ k: 'reach', id: f.id });
  if (f.gold) { s.boost = true; s.stats.perfect++; } s.row = 0; s.slow = 0;
  if (f.pair) { for (const o of s.friends) if (o.pair && o.pair !== f.pair && o.pull < 0 && !o.leave) o.leave = .01; }
}
function endPull(s, f) {
  f.cells.forEach((q, i) => s.members.push({ who: f.whos[i], cell: plus(q, f.cell), off: V.add(cellOff(q), V.sub(f.p, s.p)) })); s.friends = s.friends.filter(g => g !== f); gifts(s); s.stop = CFG.hitStop; s.lastGot = s.t;
  s.stats.catches.push({ t: s.t, rel: f.rel, n: f.cells.length, line: f.line }); s.ev.push({ k: 'catch', whos: f.whos, kind: f.kind, n: count(s), add: f.cells.length, gold: f.gold, at: { ...f.p } });
}
function bump(s, f, rel) {
  let b = null, bd = 1e9; for (const q of f.cells) { const o = cellOff(q); for (const m of s.members) { const x = s.p.x + m.off.x - f.p.x - o.x, z = s.p.z + m.off.z - f.p.z - o.z, l = Math.hypot(x, z); if (l < bd) { bd = l; b = [x, z, f.p.x + o.x, f.p.z + o.z]; } } }
  let [dx, dz] = b, h = Math.hypot(dx, dz); if (h < .2) { dx = f.id % 2 ? 1 : -1; dz = .3; h = Math.hypot(dx, dz); } dx /= h; dz /= h;
  s.v = { x: dx * CFG.bumpSide, y: CFG.bumpUp * (s.p.y >= f.p.y ? 1 : -1), z: dz * CFG.bumpSide }; s.stun = CFG.stun; s.stop = .06; s.stats.bumps++; s.row++; s.boost = s.push = false; s.perfect = 0;
  f.spin = CFG.stun; f.kx = -dx * CFG.bumpPush / CFG.stun; f.kz = -dz * CFG.bumpPush / CFG.stun; s.ev.push({ k: 'bump', id: f.id, rel, at: { x: b[2], y: (s.p.y + f.p.y) / 2, z: b[3] }, hoop: hoop({ ...s, hold: true, v: { x: 0, y: -rel, z: 0 } }, f) });
}

/* ================================================================ one step. inp: {hold, x, z}: tilt as a world direction of length 0..1 */
function step(s, inp, dt) {
  s.t += dt; const real = dt;
  if (!s.probe) { if (s.stop > 0) { s.stop -= dt; dt *= CFG.hitStopK; } else if (s.slow > 0) { s.slow -= dt; dt *= s.slowK; } }
  if (s.state === 'bed') return bed(s, real);
  const hold = s.state === 'fall' && !!inp.hold && s.stun <= 0, T = target(s, s.cur), sheet = curSheet(s);
  if (!s.probe && s.state === 'fall') {
    const hp = T ? hoop(s, T) : 0, gap = T ? s.p.y - T.p.y - hp : 0;
    if (hold && !s.hold) { s.stats.presses++; s.tx = s.tz = 0; s.perfect = 0; s.hoopAt = -9; s.crossed = 0; if (s.boost) { s.boost = false; s.push = true; s.v.y = Math.min(s.v.y, -CFG.pushV); s.ev.push({ k: 'push' }); } }
    if (s.hold && hp && gap <= 0 && s.crossed !== T.id) { s.crossed = T.id; s.hoopAt = s.t; s.ev.push({ k: 'hoop' }); }
    if (s.hold && hp && gap <= Math.max(0, -s.v.y * .12) && s.slowFor !== T.id && ((s.jump === 1 && count(s) === 1 && !s.stats.catches.length) || s.row >= 2)) { const q = s.row >= 2 ? CFG.slowBump : CFG.slowHoop; s.slowK = q[0]; s.slow = q[1]; s.slowFor = T.id; }
    if (!hold && s.hold) { s.push = false; if (T && hp && ((s.crossed === T.id && s.t - s.hoopAt <= CFG.perfect) || (gap > 0 && gap <= (T.v.y - s.v.y) * CFG.perfect))) s.perfect = T.id; }
  }
  s.hold = hold; s.stun = Math.max(0, s.stun - dt); s.open += ((hold ? 0 : 1) - s.open) * ease(CFG.poseT, dt);
  const k = ease(CFG.tiltT, dt); s.tx += ((hold ? inp.x : 0) - s.tx) * k; s.tz += ((hold ? inp.z : 0) - s.tz) * k;
  if (s.state === 'won') { s.v.y = toward(s.v.y, 0, 14 * dt); s.v.x = toward(s.v.x, 0, 20 * dt); s.v.z = toward(s.v.z, 0, 20 * dt); }
  else if (s.stun <= 0) { motion(s.v, hold, s.tx, s.tz, count(s), dt, s.gift, s.push ? CFG.pushK : 1); if (s.push && s.v.y <= -s.gift.dive * .99 * Math.cos(CFG.tiltMax * DEG * Math.min(1, Math.hypot(s.tx, s.tz)))) s.push = false; }
  let hx = 0, hz = 0; if (hold) { const g = glide(s); let dx = 0, dz = 0, lim = 0; if (T) { const c = nearPair(s, T, g); dx = c[0]; dz = c[1]; lim = reach(s) + CFG.assistR; } else if (sheet && focusHole(s)) { const h = holeFor(s, sheet, g), f = fitOf(s, h); dx = h.x + f.x - g.x; dz = h.z + f.z - g.z; lim = CFG.assistR; } const l = Math.hypot(dx, dz); if (l < lim && l > .3) { hx = dx / l * CFG.assist; hz = dz / l * CFG.assist; } }
  s.p = V.add(s.p, V.mul({ x: s.v.x + hx, y: s.v.y, z: s.v.z + hz }, dt));
  const r = Math.hypot(s.p.x, s.p.z); s.gust = clamp((r - CFG.edge) / (CFG.edgeMax - CFG.edge), 0, 1); if (s.gust > 0) { const a = CFG.edgeAcc * s.gust * dt / r; s.v.x -= s.p.x * a; s.v.z -= s.p.z * a; if (r > CFG.edgeMax) { s.p.x *= CFG.edgeMax / r; s.p.z *= CFG.edgeMax / r; } }
  s.alt -= CFG.fallFriend * dt;
  if (!s.probe) for (const m of s.members) { const o = cellOff(m.cell); if (Math.abs(m.off.x - o.x) + Math.abs(m.off.z - o.z) + Math.abs(m.off.y) > 1e-4) m.off = V.add(m.off, V.mul(V.sub(o, m.off), ease(CFG.offT, dt))); }
  for (const f of s.friends.slice()) { if (f.pull >= 0) { f.pull += dt / CFG.pullT; const u = Math.min(1, f.pull), e = u * u * (3 - 2 * u); f.p = V.add(s.p, V.add(V.mul(f.from, 1 - e), V.mul(cellOff(f.cell), e))); f.v = { ...s.v }; if (f.pull >= 1) endPull(s, f); } else friendMove(f, s, dt); }
  if (!s.probe && s.jump === 3) floatOff(s, dt);
  if (s.state !== 'fall') return s;
  const shut = sheet && (s.jump === 5 || s.jump === 6) && toSheet(s) <= CFG.focus;
  if (!shut) { const near = []; for (const f of s.friends) { if (f.pull >= 0 || f.fly || f.leave || f.spin > 0 || s.stun > 0) continue; const t = touch(s, f); if (t) near.push([t === 'catch' ? 0 : 1, sideGap(s, f), f, t]); }
    near.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const [, , f, t] of near) { if (f.leave) continue; const rel = V.len(V.sub(s.v, f.v)); if (t === 'catch') beginPull(s, f, rel); else if (!near.some(q => q[3] === 'catch')) { bump(s, f, rel); break; } } }
  if (!s.probe && s.jump === 3) festival(s, dt); if (s.state !== 'fall') return s;
  if (!s.probe && s.jump > 4 && sheet && !sheet.done && focusHole(s) && !s.friends.some(f => !f.leave)) { const K = CFG.rush, H = toSheet(s); if (H > K.to) { const d = Math.min(H - K.to, ((H - K.to) * K.k + K.v) * dt); if (s.jump === 5) sheet.alt += d; else s.alt -= d; } }
  if (!s.probe) { const T1 = s.cur && s.friends.find(f => f.id === s.cur); if (T1 && T1.pull < 0 && s.jump > 1 && (s.tick = (s.tick || 0) + 1) % 3 === 0) T1.pv = bestCell(s, T1, glide(s)); director(s); } return s;
}
/* offset from my shadow's nearest person to the group's nearest person */
function nearPair(s, f, g) { let b = [0, 0], d = 1e9; for (const q of f.cells) { const o = cellOff(q); for (const m of s.members) { const x = f.p.x + o.x - g.x - m.off.x, z = f.p.z + o.z - g.z - m.off.z, l = Math.hypot(x, z); if (l < d) { d = l; b = [x, z]; } } } return b; }
/* where letting go stops me at the height of the lanterns */
const stop3 = (s, q) => { const v = -s.v.y; return s.hold && v > 0 ? v * v / (2 * s.gift.brake * weight(count(s))) : 0; };
const catchable = s => s.friends.filter(f => f.pull < 0 && !f.fly && !f.leave);
/* the hole is what matters now: always in jump 4, near the cloud or with nobody left to hold in 5 and 6 */
function focusHole(s) { const q = curSheet(s); if (!q) return false; if (s.jump === 4) return true; if (toSheet(s) <= CFG.focus) return true; return !s.friends.some(f => !f.leave) && (s.jump !== 6 || s.stage >= CFG.J6.waves); }
const holeFor = (s, q, g) => { if (q.holes.length === 1) return q.holes[0]; const mid = shape(s).mid; return q.holes.slice().sort((a, b) => holeD(a, g.x + mid.x, g.z + mid.z) - holeD(b, g.x + mid.x, g.z + mid.z))[0]; };
function target(s, cur) { if (!s.probe && focusHole(s)) { s.cur = 0; return null; } const g = glide(s); let b = null, bs = 1e9; for (const f of s.friends) { if (f.pull >= 0 || f.fly || f.leave) continue; const q = sideGap(s, f, g) + .3 * Math.abs(s.p.y - f.p.y) - (f.id === cur ? 4 : 0); if (q < bs) { bs = q; b = f; } } if (!s.probe) s.cur = b ? b.id : 0; return b; }

/* ================================================================ what happens next */
const friendsOf = s => count(s) - 1;
function finish(s) { if (s.state !== 'fall') return; s.state = 'won'; s.ev.push({ k: 'won' }); }
function toBed(s) { s.state = 'bed'; s.bedT = 0; s.beds++; s.stats.beds++; s.easy = s.beds >= CFG.easyBeds; s.hold = false; s.v = P0(); s.stun = 0; s.boost = false; s.ev.push({ k: 'bed', left: s.jump === 3 ? CFG.J3.groups - s.lit : s.goal - friendsOf(s) }); }
function bed(s, dt) { const a = s.bedT; s.bedT += dt; const u = Math.min(1, s.bedT / CFG.bedT); s.open += (1 - s.open) * ease(.1, dt); for (const m of s.members) { const o = cellOff(m.cell); m.off = V.add(m.off, V.mul(V.sub(o, m.off), ease(CFG.offT, dt))); }
  const lift = t => t < .25 ? 0 : 1 - (1 - (t - .25) / .75) ** 2, d = (lift(u) - lift(Math.min(1, a / CFG.bedT))) * CFG.bedUp; s.alt += d;
  if (u >= 1) { s.state = 'fall'; s.v = { x: 0, y: 6, z: 0 }; s.lastGot = s.t;
    if (s.jump === 3) { for (const q of live3(s)) q.y = s.p.y - CFG.J3.next; s.turnAt = s.t; }
    if (s.jump < 3) { s.friends = s.friends.filter(f => !f.leave); s.friends.forEach((f, i) => { const a = s.r() * TAU, l = f.pair ? 9 : 5; f.home = { x: clamp(s.p.x + Math.cos(a) * l, -24, 24), y: s.p.y - 30 - s.r() * 20, z: clamp(s.p.z + Math.sin(a) * l, -24, 24) }; f.p = { ...f.home }; f.come = false; f.vy = 0; f.spin = 0; }); }
    if (s.jump === 4) { s.extra = (s.extra || 0) + CFG.J4.more; const K = CFG.J4, was = s.sheets.length; sheet4(s); s.sheets[was].alt = s.alt + s.p.y - K.first; }
    if (s.jump === 5) { const K = CFG.J5, list = s.wait.splice(0), one = s.stuck.splice(0); while (one.length) { if (list.length + one.length > K.maxPieces && one.length > 1) list.push({ whos: one.splice(0, 2), cells: [[0, 0], NB[s.r() * 3 | 0]] }); else list.push({ whos: [one.shift()], cells: [[0, 0]] }); } const N = count(s) + list.reduce((a, g) => a + g.whos.length, 0), h = ['round', 'longX', 'longZ', 'three'].map(t => hole5(t, N)).sort((a, b) => bestFit(cellsOf(s), a).n - bestFit(cellsOf(s), b).n)[0]; /* no second lightning, so the new hole suits the star as it is */ scatter(s, list, K.slide); const a = s.r() * TAU; h.x = Math.cos(a) * 5; h.z = Math.sin(a) * 5; addSheet(s, s.alt + s.p.y - K.again, [h]); s.stats.rounds.push({ type: h.type, pieces: list.length, N, t: s.t, again: true }); } }
  return s; }
function director(s) {
  const pulling = s.friends.some(f => f.pull >= 0), low = s.alt + s.p.y <= CFG.deploy; s.friends = s.friends.filter(f => !f.leave || f.leave < 2.5);
  if (s.jump === 3 && low && !pulling && s.lit < CFG.J3.groups) toBed(s);
  if (s.jump < 3) {
    const live = s.friends.filter(f => !f.leave); if (!live.length && !pulling) { const last = s.jump === 1 ? 4 : 3 + CFG.J2.rounds; if (s.stage >= last) return finish(s); script(s); }
    if (low && !pulling) { if (friendsOf(s) >= s.goal) finish(s); else toBed(s); }
  }
  const q = curSheet(s); if (q && s.p.y <= sheetY(s, q)) cross(s, q);
  if (s.state !== 'fall') return;
  if (s.jump === 4 && !curSheet(s) && !s.friends.some(f => f.pull >= 0)) { if (s.sheets.length < CFG.J4.sheets + (s.extra || 0)) sheet4(s); else if (friendsOf(s) >= s.goal) finish(s); else toBed(s); }
  if (s.jump === 5) { if (s.boltAt && s.t >= s.boltAt) { s.boltAt = 0; strike(s); } }
  if (s.jump === 6 && s.stage < CFG.J6.waves && !focusHole(s)) { const live = s.friends.filter(f => !f.leave).length; if (!live && !s.doneAt) s.doneAt = s.t; if (live) s.doneAt = 0; if ((s.doneAt && s.t - s.doneAt >= CFG.J6.rest) || s.t - s.waveAt >= CFG.J6.every) { s.doneAt = 0; wave6(s); } }
  if (s.jump !== 4 && s.jump !== 3 && s.t - s.lastGot > CFG.helpT && !(q && toSheet(s) <= CFG.focus)) { const f = catchable(s).sort((a, b) => sideGap(s, a) + Math.abs(a.p.y - s.p.y) - sideGap(s, b) - Math.abs(b.p.y - s.p.y))[0]; if (f && s.t - s.lastGot < CFG.helpT + 8 && letGo(s, f) === 'catch') return; /* never swims off while the sign is yellow */ if (f) { const a = s.r() * TAU, l = CFG.helpSide * .8; f.fly = { a: { ...f.p }, b: { x: Math.cos(a) * l, y: -CFG.helpY, z: Math.sin(a) * l }, rel: true, t: 0, T: 1.4 }; f.come = false; f.vy = 0; f.calm = f.kind !== 'plain' ? true : f.calm; s.ev.push({ k: 'help' }); } s.lastGot = s.t; }
}
/* the moment the star meets a cloud */
function cross(s, q) {
  for (const f of s.friends.slice()) if (f.pull >= 0) { f.p = V.add(s.p, cellOff(f.cell)); endPull(s, f); } for (const m of s.members) m.off = cellOff(m.cell); s.stop = 0;
  q.done = true; const all = outside(s, q, s.p), me = all.includes(s.members[0]), out = all.filter(m => m.who), h = holeFor(s, q, s.p); let extra = null;
  if (me && !out.length && count(s) > 1) { extra = s.members.slice(1).sort((a, b) => dist0(a.cell) - dist0(b.cell))[0]; out.push(extra); }
  const N = count(s) + s.friends.reduce((a, f) => a + f.whos.length, 0); q.caught = out.map(m => ({ who: m.who, x: s.p.x + m.off.x, z: s.p.z + m.off.z })); q.pass = s.t; q.hole = h; q.me = me;
  if (out.length) { s.stuck.push(...out.map(m => m.who)); if (s.jump === 5) for (const m of out) s.restTo[m.who] = s.stats.rounds.length + CFG.J5.rest; closeUp(s, out); }
  gifts(s); if (me) { s.stun = CFG.wob; } const clean = !out.length && !me && (s.jump !== 5 || !s.friends.some(f => !f.leave)); if (clean) s.boost = true;
  const seats = me ? [] : h.seats; if (!me) { seats.forEach(z => { const f = group(s, { x: z.x, y: s.p.y, z: z.z, whos: [z.who], kind: s.kind[z.who] || 'plain' }); f.p = { x: z.x, y: s.p.y, z: z.z }; f.seat = true; beginPull(s, f, 0); }); q.took = h; }
  /* friends seated at a hole nobody used who had been caught before come back again */
  for (const o of q.holes) if (o !== q.took) for (const z of o.seats) if (z.back) s.stuck.push(z.who);
  s.lastGot = s.t; const rec = { k: q.k, type: h.type, lost: out.length, me, got: seats.length, n: count(s) + seats.length, N, t: s.t, clean, other: q.holes.filter(o => o !== h).map(o => o.type)[0] }; s.stats.sheets.push(rec); s.ev.push({ ...rec, k: 'cloud', sheet: q });
  if (s.jump === 5) { for (const f of s.friends) if (!f.leave && f.pull < 0) s.wait.push({ whos: f.whos, cells: f.cells }); const R = s.stats.rounds[s.stats.rounds.length - 1]; Object.assign(R, { passed: count(s), lost: out.length, left: s.wait.reduce((a, w) => a + w.whos.length, 0), leftPieces: s.wait.length, t1: s.t }); s.friends = []; if (s.stats.rounds.length < CFG.J5.rounds) s.boltAt = s.t + CFG.J5.next; else if (friendsOf(s) >= s.goal) finish(s); else toBed(s); }
  if (s.jump === 6) { s.through = count(s); s.flower = h.type; s.rest = [...s.stuck, ...s.friends.flatMap(f => f.whos)]; s.friends = []; finish(s); }
}

/* ================================================================ the name of a shape, first match wins */
const SHAPES = ['starflower', 'dragonflower', 'ring', 'line', 'bloom', 'star', 'butterfly', 'train', 'cloud'];
const SHAPE_NAME = { starflower: '별꽃', dragonflower: '용꽃', ring: '고리', line: '한 줄', bloom: '활짝 꽃', star: '별', butterfly: '나비', train: '기차', cloud: '뭉게구름' };
function shapeName(cells, flower) {
  if (flower === 'star') return 'starflower'; if (flower === 'dragon') return 'dragonflower'; const u = new Set(cells.map(key)), has = c => u.has(key(c)), pts = cells.map(cellOff);
  const qs = cells.map(c => c[0]), rs = cells.map(c => c[1]), q0 = Math.min(...qs) - 1, q1 = Math.max(...qs) + 1, r0 = Math.min(...rs) - 1, r1 = Math.max(...rs) + 1, out = new Set([key([q0, r0])]), st = [[q0, r0]]; while (st.length) { const c = st.pop(); for (const d of NB) { const n = plus(c, d); if (n[0] < q0 || n[0] > q1 || n[1] < r0 || n[1] > r1 || out.has(key(n)) || has(n)) continue; out.add(key(n)); st.push(n); } }
  if ((q1 - q0 + 1) * (r1 - r0 + 1) - out.size - cells.length > 0) return 'ring';
  if (cells.length >= 4 && [[1, 0], [0, 1], [-1, 1]].some(d => { const t = cells.map(c => d[0] ? (d[1] ? c[0] + c[1] : c[1]) : c[0]); return t.every(v => v === t[0]); })) return 'line';
  const hex = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;
  if (cells.some(c => NB.every(d => has(plus(c, d))) && cells.every(o => hex(c, o) <= 2))) return 'bloom';
  if (cells.some(c => { const arm = NB.map(d => has(plus(c, d)) && has(plus(c, plus(d, d)))); for (const a of [0, 1]) if (arm[a] && arm[a + 2] && arm[a + 4]) return true; return false; })) return 'star';
  const w = k => Math.max(...pts.map(p => p[k])) - Math.min(...pts.map(p => p[k])) + CFG.tall, mid = (Math.max(...pts.map(p => p.x)) + Math.min(...pts.map(p => p.x))) / 2;
  if (cells.length >= 6 && pts.every(p => pts.some(o => Math.abs(o.x - 2 * mid + p.x) < .1 && Math.abs(o.z - p.z) < .1))) return 'butterfly';
  let long = 0, short = 1e9; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12, e = pts.map(p => p.x * Math.cos(a) + p.z * Math.sin(a)), l = Math.max(...e) - Math.min(...e) + CFG.tall; long = Math.max(long, l); short = Math.min(short, l); } return long >= 2.5 * short ? 'train' : 'cloud';
}

/* ================================================================ camera, pure too: the bots see exactly what the screen shows. Yaw and roll are always 0 */
const camCreate = () => ({ init: false, pitch: 42, dist: 18, anchor: .32, up: false, look: P0(), pos: P0() });
const basis = p => { const cp = Math.cos(p), sp = Math.sin(p); return { f: { x: 0, y: -sp, z: -cp }, r: { x: 1, y: 0, z: 0 }, u: { x: 0, y: cp, z: -sp } }; };
/* jump 4: where to look, and from how far, so that the frames of both holes and the friends on them are in the picture. When they do not all fit, the star comes first, then the hole I am going to, then the other one */
function bothHoles(s, me, aspect, from) {
  const K = CFG.cam, th = Math.tan(CFG.fov * DEG / 2), p = K.hole * DEG, sp = Math.sin(p), cp = Math.cos(p), q = curSheet(s), H = clamp(toSheet(s), 0, CFG.frame) /* where the frames of the holes are drawn */, near = holeFor(s, q, glide(s)), box = (P, h, m) => ({ h, a: Math.min(...P.map(v => v[0])) - m, b: Math.max(...P.map(v => v[0])) + m, c: Math.min(...P.map(v => v[1])) - m, d: Math.max(...P.map(v => v[1])) + m });
  const holes = q.holes.slice().sort((a, b) => (a === near) - (b === near)).map(h => { const e = box(h.segs.flatMap(g => [[h.x + g[0], h.z + g[1]], [h.x + g[2], h.z + g[3]]]), H, h.R + K.holeEdge); for (const t of h.seats) { e.a = Math.min(e.a, t.x - 1.2); e.b = Math.max(e.b, t.x + 1.2); e.c = Math.min(e.c, t.z - 1.2); e.d = Math.max(e.d, t.z + 1.2); } return e; }), all = [...holes, box(s.members.map(m => [s.p.x + m.off.x, s.p.z + m.off.z]), 0, K.edge)];
  const put = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi); for (let dist = from; ; dist += 2) { dist = Math.min(dist, K.holeFar); 
    /* the places of my eye from which a box is in the picture, between the signs at the top and the lower edge */
    const at = k => all.map(e => { const h = e.h * k, D = dist + h * sp, w = th * aspect * D, up = (K.holeAnchor - K.holeTop) * 2 * th * D, dn = (.985 - K.holeAnchor) * 2 * th * D; return [e.b - w, e.a + w, (e.d * sp + h * cp - dn) / sp, (e.c * sp + h * cp + up) / sp]; }), solve = R => { let x = me.x, z = me.z; for (const r of R) { x = put(x, r[0], r[1]); z = put(z, r[2], r[3]); } return { x, z, dist, fits: R.every(r => x > r[0] - .01 && x < r[1] + .01 && z > r[2] - .01 && z < r[3] + .01) }; };
    /* far enough for the moment when I am at the hole, so that it does not pull back at the last second */ if (dist >= K.holeFar || solve(at(0)).fits) return solve(at(1)); } }
/* mode: play, door (horizon), bloom (from above), after (photo done, horizon) */
function camStep(c, s, T, aspect, dt, mode = 'play', still = false) {
  const K = CFG.cam, th = Math.tan(CFG.fov * DEG / 2), sh = shape(s), me = V.add(s.p, sh.mid), H = T ? s.p.y - T.p.y : 20, hole = !T && focusHole(s), fest = s.jump === 3; let look = me, pitch, dist, anchor = K.anchor, ks = K.side, kd = K.dist, rate = K.degps;
  if (s.stun > 0) ks *= .4; /* thrown back: stay with me */
  if (T) c.up = c.up ? H < 1 : H < -2; else c.up = false; dist = clamp(sh.w * K.distK, K.min, K.max);
  if (mode === 'glow') { /* the last scene of the lantern evening: up to the horizon */ pitch = 20; anchor = .62; dist = Math.max(20, (sh.w / 2 + 2) / (th * aspect)); rate = 60; kd = .5; } else if (mode === 'bloom') { pitch = 88; anchor = .46; dist = Math.max(16, (sh.w / 2 + 2) / (th * aspect) * 1.05); rate = 60; kd = .35; } else if (mode === 'door' || mode === 'after') { pitch = mode === 'door' ? 12 : 16; anchor = mode === 'door' ? .5 : .42; dist = mode === 'door' ? 12 + sh.w : Math.max(20, (sh.w / 2 + 2) / (th * aspect)); rate = 60; }
  else if (s.state === 'bed') { pitch = 42; } else if (c.up) { pitch = K.up; anchor = .5; ks = K.upSide; kd = K.upDist; look = V.add(me, V.mul(V.sub(T.p, me), .5)); const b = basis(pitch * DEG); dist = K.upMin + sh.w; for (const q of [me, T.p]) { const d = V.sub(q, look), f = V.dot(d, b.f); dist = Math.max(dist, (Math.abs(V.dot(d, b.u)) + 2) * K.upFit / th - f, (Math.abs(d.x) + 1.5) * K.upFit / (th * aspect) - f); } dist = Math.min(dist, K.upMax); }
  else if (fest) { pitch = K.fest; anchor = K.festAnchor; dist = clamp(sh.w * K.distK, K.festMin, K.holeMax); }
  else if (hole) { pitch = K.hole; anchor = K.holeAnchor; if (s.jump === 4) { const v = bothHoles(s, me, aspect, Math.max(dist, K.holeMin)); dist = v.dist; look = { x: v.x, y: me.y, z: v.z }; if (s.stun <= 0) ks = K.holeSide; kd = K.holeDist; } else if (curSheet(s).holes.length > 1) dist = clamp(Math.max(...curSheet(s).holes.map(h => Math.abs(h.x - me.x) + 3)) / (th * aspect), Math.max(dist, K.holeMin), K.holeMax); /* both holes in sight */ } else pitch = still ? K.still : K.near + (K.far - K.near) * clamp((H - K.hNear) / (K.hFar - K.hNear), 0, 1);
  if (mode === 'play' && count(s) > 3) { /* the whole star stays between the edges, and under the pictures at the top */ let a = 1e9, b = -1e9, n = 1e9; for (const m of s.members) { a = Math.min(a, m.off.x); b = Math.max(b, m.off.x); n = Math.min(n, m.off.z); }
    const hx = (b - a) / 2 + K.edge, sp = Math.sin(pitch * DEG), up = (sh.mid.z - n + 1.5) * sp; const need = hx / (th * aspect) + Math.cos(pitch * DEG) * (sh.w / 2 - 1); if (need > c.dist) kd = .3; dist = Math.max(dist, need); if (s.jump > 4 && !c.up) anchor = Math.max(anchor, Math.min(.46, K.under + up / (2 * th * dist))); }
  if (!c.init) { c.pitch = pitch; c.dist = dist; c.look = { ...look }; c.anchor = anchor; c.init = true; }
  c.pitch += clamp((pitch - c.pitch) * ease(.35, dt), -rate * dt, rate * dt); c.dist += (dist - c.dist) * ease(kd, dt); c.anchor += (anchor - c.anchor) * ease(.3, dt); c.look = V.add(c.look, V.mul(V.sub(look, c.look), ease(ks, dt)));
  Object.assign(c, basis(c.pitch * DEG)); const d = c.dist * (1 - (c.punch || 0)); c.pos = V.add(V.sub(c.look, V.mul(c.f, d)), V.mul(c.u, -(1 - 2 * c.anchor) * th * d)); return c;
}
function project(c, p, w, h) { const d = V.sub(p, c.pos), z = V.dot(d, c.f), k = h / 2 / Math.tan(CFG.fov * DEG / 2) / Math.max(.1, z); return { x: w / 2 + d.x * k, y: h / 2 - V.dot(d, c.u) * k, z, k }; }

const api = { CFG, V, rng, shuffle, ease, clamp, create, step, carryOf, finish, count, friendsOf, gifts, weight, motion, touch, sideGap, letGo, glide, hoop, sign, target, catchable, reach, vCatch, slack, nearPair, cellOff, NB, key, plus, places, bestCell, openCells, roundCells, flood, shape, HOLE, holeD, bestFit, fitOf, cellsOf, outside, curSheet, sheetY, toSheet, focusHole, holeFor, hole5, SWARMS, lampsOf, swarm, live3, dark, aim3, aimed, litR, inBand, roomOn, sitting, stop3, outlineSegs, shapeName, SHAPES, SHAPE_NAME, camCreate, camStep, project, basis };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
