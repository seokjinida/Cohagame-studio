/* Pure logic: no DOM, no three.js. Runs in the page (window.SIM) and in node (module.exports).
   Axes: x right on screen, y up, z toward the camera (away from the camera is -z; the camera never yaws or rolls).
   Frame: y is height in a frame falling at CFG.fallFriend, so a calm friend hangs still and v is already the relative speed.
   Every gameplay number lives in CFG (values follow design.md). */
(function (root) {
const CFG = {
  fallFriend: 50, dive: 22, fallSpread: 44, tiltMax: 75,
  accDive: 20, accBrake: 14, accSide: 28, heavy: .015,
  tiltT: .10, poseT: .11,
  dragDead: 12, dragPx: 78,                       /* px of drag to full tilt */
  catchSide: 4, catchY: 6, vCatch: 12, pullT: .35,
  bumpR: 2.5, bumpUp: 10, bumpSide: 6, stun: .7, bumpPush: 5,
  assistR: 5, assist: 3,
  comeAt: 12, comeTo: 8, comeV: 16,               /* a friend left far above dives back by itself */
  edge: 26, edgeMax: 30, edgeAcc: 24,
  hexX: 3.0, hexZ: 2.6, tall: 2.4,                /* hexagonal star, me in cell (0,0); body length */
  vEasy: 14, easyN: 2,                            /* jump 1: the first friends forgive more */
  startAlt: 3300, deployAlt: 900, friends: 3, offT: .12, openV: 1,
  /* jump 3, cloud sheets */
  J3: { startAlt: 5600, deploy: 1000, first: 600, gap: 520, sheets: 7, more: 2, goal: 8, with: 2, see: 300, slack: .8, ample: 3.5, tight: 1.9,
    apart: [18, 26], slotR: 2.0, roundPad: 1.5, maxSnag: 3, wob: .5, slow: .45, pitch: 78, anchor: .36 },
  /* jump 5, lightning */
  J5: { startAlt: 6500, deploy: 1000, goal: 9, groups: [4, 3, 2, 2], burst: 3, fly: 1.4, down: [15, 75], side: [8, 20], every: 11, warn: 2, r: 3, drop: 20, dropT: 1 },
  /* trial: lightning that matters. It comes sooner and goes for whoever is farthest from me; big groups sink away, pairs float up */
  hot: { first: 2.5, every: 5.5, warn: 1.6, r: 3.5, sink: { 4: -2.5, 3: -1, 2: 1.2, 1: 0 } },
  hitStop: .10, hitStopK: .25,
  colH: 60, hoopR: 3.5,                           /* smoke column, release hoop */
  fov: 60,
  A: { anchor: .32, far: 64, near: 42, hFar: 40, hNear: 8, degps: 15, distK: 2.6, min: 18, max: 60, up: 1.5, upMax: 12 },
  B: { pitch: 20, min: 16, fit: 1.25, bias: .5, max: 75 },
  camSide: .18, camDist: .6,
};
const V = {
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }),
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }),
  mul: (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k }),
  dot: (a, b) => a.x * b.x + a.y * b.y + a.z * b.z,
  len: a => Math.hypot(a.x, a.y, a.z),
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DEG = Math.PI / 180;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ease = (tau, dt) => 1 - Math.exp(-dt / tau);
const toward = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);

function place(seed) {
  if (seed === 0) return [{ kind: 'calm', x: 0, y: -48, z: 0 }, { kind: 'calm', x: 11, y: -92, z: -5 }, { kind: 'bob', x: -4, y: -88, z: -16 }];
  const r = rng(seed * 7919 + 13), R = (a, b) => a + (b - a) * r(); let p = { x: 0, y: 0, z: 0 }; const out = [];
  for (let i = 0; i < CFG.friends; i++) {
    const a = R(0, 6.283), h = i ? R(8, 16) : R(0, 5), dy = i === 0 ? R(-55, -42) : r() < .65 ? R(-50, -28) : R(-6, 7);
    p = { x: clamp(p.x + Math.cos(a) * h, -18, 18), y: p.y + dy, z: clamp(p.z + Math.sin(a) * h, -18, 18) };
    out.push({ kind: ['calm', 'bob', 'drift'][i], ...p });
  }
  return out;
}
const P0 = () => ({ x: 0, y: 0, z: 0 });
/* a friend, or several who already hold hands: cells/whos describe the group, p is where its first cell is */
let uid = 1000;
function group(s, o) { const f = { id: o.id || uid++, kind: o.kind || 'calm', home: { x: o.x, y: o.y, z: o.z }, p: { x: o.x, y: o.y, z: o.z }, v: P0(), spin: 0, kx: 0, kz: 0, come: false, held: false, pull: -1, ph: o.ph || 0, cells: o.cells || [[0, 0]], whos: o.whos || [o.id] }; s.friends.push(f); return f; }
function create(seed = 0, opt = {}) {
  const jump = opt.jump || 1, s = { seed, jump, t: 0, alt: jump === 3 ? CFG.J3.startAlt : jump === 5 ? CFG.J5.startAlt : CFG.startAlt, state: 'fall', p: P0(), v: { x: 0, y: 6, z: 0 }, tx: 0, tz: 0,
    open: 1, hold: false, stun: 0, stop: 0, members: [{ who: 0, cell: [0, 0], off: P0() }], ev: [], r: rng(seed * 991 + jump), variant: opt.variant || 'fixed',
    stats: { bumps: 0, catches: [], presses: 0, log: [] }, friends: [], sheets: [], bolt: null, boltT: 0 };
  s.start = s.alt; s.deploy = jump === 3 ? CFG.J3.deploy : jump === 5 ? CFG.J5.deploy : CFG.deployAlt;
  if (jump === 1) (opt.place || place(seed)).forEach((f, i) => group(s, { ...f, id: i + 1, ph: i * 1.7 + seed }));
  if (jump === 3) { const d = NB[s.r() * 6 | 0]; grow(s, CFG.J3.with, opt.start || (s.r() < .5 ? 'line' : 'round'), d); nextSheet(s); }
  if (jump === 5) { grow(s, CFG.J5.groups.reduce((a, b) => a + b, 0), 'round', NB[0]); s.boltT = -1; }
  return s;
}
function grow(s, n, how, d) { for (let i = 1; i <= n; i++) { let c; if (how === 'line') c = [d[0] * (i & 1 ? (i + 1) / 2 : -i / 2), d[1] * (i & 1 ? (i + 1) / 2 : -i / 2)]; else c = openCells(s).sort((a, b) => { const A = cellOff(a), B = cellOff(b); return A.x * A.x + A.z * A.z - B.x * B.x - B.z * B.z || a[0] - b[0]; })[0]; s.members.push({ who: i, cell: c, off: cellOff(c) }); } s.nextWho = n + 1; }
const cellOff = ([q, r]) => ({ x: CFG.hexX * (q + r / 2), y: 0, z: -CFG.hexZ * r });
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], key = c => c[0] + ',' + c[1];
const memberPos = (s, m) => V.add(s.p, m.off);
const count = s => s.members.length;
const weight = n => 1 / (1 + CFG.heavy * (n - 1));

/* one rule of motion for me, for the prediction behind the signs, and for the bot's "feel". tilt is (x,z), length 0..1 */
function motion(v, hold, tx, tz, n, dt, gain = 1) {
  const k = weight(n) * gain, l = Math.min(1, Math.hypot(tx, tz)), phi = CFG.tiltMax * DEG * l, h = hold ? CFG.dive * Math.sin(phi) / (l || 1) : 0;
  const vy = hold ? -CFG.dive * Math.cos(phi) : CFG.fallFriend - CFG.fallSpread;
  v.y = toward(v.y, vy, (vy < v.y ? CFG.accDive : CFG.accBrake) * k * dt);
  const dx = h * tx - v.x, dz = h * tz - v.z, d = Math.hypot(dx, dz), a = Math.min(1, CFG.accSide * k * dt / (d || 1));
  v.x += dx * a; v.z += dz * a;
}
const friendMove = (f, s, dt) => { const o = f.p; if (f.fly) { const y = f.fly; y.t = Math.min(1, y.t + dt / y.T); const e = y.t * y.t * (3 - 2 * y.t); f.p = f.home = V.add(V.mul(y.a, 1 - e), V.mul(y.b, e)); if (y.t >= 1) f.fly = null; f.v = P0(); return; } drift(f, s, dt); };
function drift(f, s, dt) {
  const o = { ...f.p }, t = s.t; let dx = 0, dy = 0, dz = 0;
  if (f.kind === 'bob') dy = 1.6 * Math.sin(t * 1.1 + f.ph);
  if (f.kind === 'drift') { dx = 2.5 * Math.sin(t * .6 + f.ph); dz = 2.5 * Math.cos(t * .6 + f.ph); }
  f.home = { ...f.home }; if (f.spin > 0) { f.spin -= dt; f.home.x += f.kx * dt; f.home.z += f.kz * dt; }
  if (s.variant === 'hot' && s.jump === 5 && Math.abs(f.home.y - s.p.y) < 70) f.home.y += (CFG.hot.sink[f.cells.length] || 0) * dt;
  const up = f.home.y - s.p.y;
  if (up > CFG.comeAt) f.come = true;
  if (f.come) { f.cv = toward(f.cv || 0, up > CFG.comeTo + (f.cv || 0) ** 2 / (2 * CFG.accBrake) ? -CFG.comeV : 0, CFG.accBrake * dt); f.home.y += f.cv * dt; if (up <= CFG.comeTo + .5 && f.cv > -.5) { f.come = false; f.cv = 0; } }
  f.p = { x: f.home.x + dx, y: f.home.y + dy, z: f.home.z + dz };
  if (dt > 0) f.v = V.mul(V.sub(f.p, o), 1 / dt);
}
const taken = s => { const u = new Set(s.members.map(m => key(m.cell))); for (const f of s.friends) if (f.pull >= 0 && !f.held) for (const c of f.cells) u.add(key([c[0] + f.cell[0], c[1] + f.cell[1]])); return u; };
/* empty cells touching the star */
function openCells(s, used = taken(s)) {
  const out = new Map();
  for (const k of used) { const m = k.split(',').map(Number); for (const n of NB) { const c = [m[0] + n[0], m[1] + n[1]]; if (!used.has(key(c))) out.set(key(c), c); } }
  return [...out.values()];
}
/* where a friend or a whole group would be fitted in: shortest shift, no overlap, at least one shared edge. at = star position to assume */
function bestCell(s, f, at = s.p) {
  const used = taken(s), cells = f.cells || [[0, 0]], fp = f.p || f, tried = new Set(); let b = null, bd = 1e9;
  for (const o of openCells(s, used)) for (const k of cells) { const c = [o[0] - k[0], o[1] - k[1]], id = key(c); if (tried.has(id)) continue; tried.add(id);
    if (cells.some(q => used.has(key([q[0] + c[0], q[1] + c[1]])))) continue;
    const w = cellOff(c), d = Math.hypot(fp.x - at.x - w.x, fp.z - at.z - w.z); if (d < bd) { bd = d; b = c; } }
  return b;
}
/* who still hangs together with me; the others as separate groups of members */
function islands(s) { const left = new Map(s.members.map(m => [key(m.cell), m])), out = []; const flood = m => { const g = [], st = [m]; left.delete(key(m.cell)); while (st.length) { const q = st.pop(); g.push(q); for (const n of NB) { const k = key([q.cell[0] + n[0], q.cell[1] + n[1]]), x = left.get(k); if (x) { left.delete(k); st.push(x); } } } return g; }; out.push(flood(s.members[0])); while (left.size) out.push(flood(left.values().next().value)); return out; }
/* middle and width of the star */
function shape(s) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const m of s.members) { a = Math.min(a, m.off.x); b = Math.max(b, m.off.x); c = Math.min(c, m.off.z); d = Math.max(d, m.off.z); } return { mid: { x: (a + b) / 2, y: 0, z: (c + d) / 2 }, w: Math.max(b - a, d - c) + CFG.tall }; }
const vCatch = s => s.jump === 1 && count(s) <= CFG.easyN ? CFG.vEasy : CFG.vCatch;
/* do the star and a group touch, and how? every pair of people counts */
function touch(s, f, rel) {
  let side = 1e9, near = 1e9; const dy = f.p.y - s.p.y; if (Math.abs(dy) > CFG.catchY) return '';
  for (const q of f.cells) { const o = cellOff(q); for (const m of s.members) { const h = Math.hypot(f.p.x + o.x - s.p.x - m.off.x, f.p.z + o.z - s.p.z - m.off.z); if (h < side) side = h; } }
  near = Math.hypot(side, dy); const vc = vCatch(s);
  if (rel <= vc && side <= CFG.catchSide) return 'catch';
  return rel > vc && near <= CFG.bumpR ? 'bump' : '';
}
/* what happens if I let go right now: the real step is run ahead on a copy, so the sign cannot disagree with the rule */
function letGo(s, f) {
  if (f.fly || f.spin > 0 || s.stun > 0) return '';
  const g = { ...f }, q = { ...s, v: { ...s.v }, probe: true, friends: [g], ev: [], sheets: [], bolt: null, stats: { bumps: 0, catches: [], presses: 0, log: [] } };
  for (let i = 0; i < 150; i++) { step(q, { hold: false, x: 0, z: 0 }, 1 / 60); for (const e of q.ev) if (e.k === 'reach') return 'catch'; else if (e.k === 'bump') return 'bump'; if (g.pull >= 0) return 'catch'; if (q.v.y > 0 && q.p.y > g.p.y + CFG.catchY + 2) return ''; }
  return '';
}
/* where I stop sideways if I let go now */
const glide = s => { const k = 2 * CFG.accSide * weight(count(s)), h = Math.hypot(s.v.x, s.v.z); return { x: s.p.x + s.v.x * h / k, z: s.p.z + s.v.z * h / k }; };
/* height above the friend at which to let go (0: already slow enough, or not holding) */
function hoop(s, f) { const v = f.v.y - s.v.y; return s.hold && s.p.y > f.p.y && v > vCatch(s) ? (v * v - 4) / (2 * CFG.accBrake * weight(count(s))) + 2 : 0; }
/* the friend's sign: far, over (my shadow is in the circle), open (let go now and it is a catch), late (even letting go now is a bump) */
function sign(s, f) {
  const r = letGo(s, f); if (r === 'bump') return 'late'; if (r === 'catch') return 'open';
  const g = glide(s); return f.cells.some(c => { const o = cellOff(c); return s.members.some(m => Math.hypot(g.x + m.off.x - f.p.x - o.x, g.z + m.off.z - f.p.z - o.z) <= CFG.catchSide); }) ? 'over' : 'far';
}
function beginPull(s, f, rel) {
  if (s.probe) { f.pull = 0; s.ev.push({ k: 'reach' }); return; }
  const c = bestCell(s, f); f.cell = c; f.pull = 0; f.from = V.sub(f.p, s.p); s.ev.push({ k: 'reach', id: f.id, rel });
  f.rel = rel;
}
function endPull(s, f) {
  f.held = true; f.pull = -1; f.cells.forEach((q, i) => { const c = [q[0] + f.cell[0], q[1] + f.cell[1]]; s.members.push({ who: f.whos[i], cell: c, off: V.add(cellOff(q), V.sub(f.p, s.p)) }); });
  s.stop = CFG.hitStop; s.stats.catches.push({ t: s.t, rel: f.rel, n: f.cells.length });
  s.ev.push({ k: 'catch', id: f.id, n: count(s), rel: f.rel, add: f.cells.length });
  if (s.jump === 5 && !s.boltT) s.boltT = s.t + (s.variant === 'hot' ? CFG.hot.first : CFG.J5.every);
  if (s.jump !== 3 && s.friends.every(q => q.held)) { s.state = 'won'; s.ev.push({ k: 'won' }); }
}
function bump(s, f, rel) {
  let dx = s.p.x - f.p.x, dz = s.p.z - f.p.z, h = Math.hypot(dx, dz); if (h < .2) { dx = f.id % 2 ? 1 : -1; dz = .3; h = Math.hypot(dx, dz); } dx /= h; dz /= h;
  const sd = s.p.y >= f.p.y ? 1 : -1;
  s.v = { x: dx * CFG.bumpSide, y: CFG.bumpUp * sd, z: dz * CFG.bumpSide }; s.stun = CFG.stun; s.stop = .06; s.stats.bumps++;
  f.spin = CFG.stun; f.kx = -dx * CFG.bumpPush / CFG.stun; f.kz = -dz * CFG.bumpPush / CFG.stun;
  s.ev.push({ k: 'bump', id: f.id, rel, at: V.mul(V.add(s.p, f.p), .5) });
}
/* inp: {hold, x, z}: tilt as a world direction of length 0..1 */
function step(s, inp, dt) {
  s.t += dt; if (s.probe) s.stop = 0; if (s.stop > 0) { s.stop -= dt; dt *= CFG.hitStopK; }
  const hold = s.state === 'fall' && !!inp.hold && s.stun <= 0;
  if (hold && !s.hold) { s.stats.presses++; s.tx = 0; s.tz = 0; }
  s.hold = hold; s.stun = Math.max(0, s.stun - dt);
  s.open += ((hold ? 0 : 1) - s.open) * ease(CFG.poseT, dt);
  const k = ease(CFG.tiltT, dt); s.tx += ((hold ? inp.x : 0) - s.tx) * k; s.tz += ((hold ? inp.z : 0) - s.tz) * k;
  if (s.state === 'won') { s.v.y = toward(s.v.y, 0, 14 * dt); s.v.x = toward(s.v.x, 0, 20 * dt); s.v.z = toward(s.v.z, 0, 20 * dt); }
  else if (s.stun <= 0) motion(s.v, hold, s.tx, s.tz, count(s), dt);
  for (const m of s.members) { const o = cellOff(m.cell), e = ease(CFG.offT, dt); if (!s.probe && (m.off.y || Math.abs(m.off.x - o.x) + Math.abs(m.off.z - o.z) > 1e-4)) m.off = V.add(m.off, V.mul(V.sub(o, m.off), e)); }
  const T = hold && s.jump !== 3 ? target(s, s.cur) : null; s.help = { x: 0, z: 0 };
  if (T) { const g = glide(s), dx = T.p.x - g.x, dz = T.p.z - g.z, h = Math.hypot(dx, dz); if (h < CFG.catchSide + CFG.assistR && h > .3) s.help = { x: dx / h * CFG.assist, z: dz / h * CFG.assist }; }
  s.p = V.add(s.p, V.mul({ x: s.v.x + s.help.x, y: s.v.y, z: s.v.z + s.help.z }, dt));
  const r = Math.hypot(s.p.x, s.p.z); s.gust = clamp((r - CFG.edge) / (CFG.edgeMax - CFG.edge), 0, 1);
  if (s.gust > 0) { const a = CFG.edgeAcc * s.gust * 2 * dt / r; s.v.x -= s.p.x * a; s.v.z -= s.p.z * a; }
  s.alt -= CFG.fallFriend * dt;
  for (const f of s.friends) if (!f.held) {
    if (f.pull >= 0) { /* drawn into the open hand */
      f.pull += dt / CFG.pullT; const u = Math.min(1, f.pull), e = u * u * (3 - 2 * u), o = cellOff(f.cell);
      f.p = V.add(s.p, V.add(V.mul(f.from, 1 - e), V.mul(o, e))); f.v = { ...s.v };
      if (f.pull >= 1) endPull(s, f);
    } else friendMove(f, s, dt);
  }
  if (s.state !== 'fall') return s;
  if (s.jump === 3) clouds(s); if (s.jump === 5 && !s.probe) storm(s);
  if (s.jump === 3) { cloudsAfter(s); return s; }
  if (!s.friends.some(f => f.pull >= 0 && !f.held)) for (const f of s.friends) {
    if (f.held || f.fly || f.spin > 0 || s.stun > 0) continue;
    const rel = V.len(V.sub(s.v, f.v)), t = touch(s, f, rel);
    if (t === 'catch') { beginPull(s, f, rel); break; }
    if (t === 'bump') { bump(s, f, rel); break; }
  }
  if (!s.probe && s.jump !== 3 && s.alt + s.p.y <= s.deploy) { if (s.jump === 5 && count(s) > CFG.J5.goal) finish(s); else { s.state = 'lost'; s.ev.push({ k: 'lost', left: s.jump === 5 ? CFG.J5.goal + 1 - count(s) : s.friends.filter(f => !f.held).length }); } }
  return s;
}
const finish = s => { if (s.state === 'fall') { s.state = 'won'; s.ev.push({ k: 'won' }); } };

/* ---- jump 3: cloud sheets with two holes ---- */
/* a hole is a set of thick strokes: inside = closer than R to one of them. x,z = where the star's own cell (0,0) belongs when it is centred */
const segD = (x, z, g) => { const ax = g[2] - g[0], az = g[3] - g[1], l = ax * ax + az * az, u = l ? clamp(((x - g[0]) * ax + (z - g[1]) * az) / l, 0, 1) : 0; return Math.hypot(x - g[0] - ax * u, z - g[1] - az * u); };
const holeD = (h, x, z) => { let d = 1e9; for (const g of h.segs) d = Math.min(d, segD(x - h.x, z - h.z, g)); return d - h.R; };
function segsOf(cells) { const u = new Set(cells.map(key)), out = []; for (const c of cells) { const a = cellOff(c); out.push([a.x, a.z, a.x, a.z]); for (const n of NB) { const d = [c[0] + n[0], c[1] + n[1]]; if (u.has(key(d))) { const b = cellOff(d); out.push([a.x, a.z, b.x, b.z]); } } } return out; }
function shapeCells(type, n) { const out = []; if (type === 'round') { const q = { members: [{ cell: [0, 0] }], friends: [] }; grow(q, n - 1, 'round', NB[0]); return q.members.map(m => m.cell); }
  for (let i = 0; i < n; i++) { const k = (i & 1 ? (i + 1) / 2 : -i / 2); out.push(type === 'longX' ? [k, 0] : [-Math.floor(k / 2), k]); } return out; }
/* fewest friends left behind if this star went through at its best spot, and that spot */
function bestFit(s, h) { let best = { n: 99, x: 0, z: 0, slack: -9 }; for (let dx = -12; dx <= 12; dx += 1) for (let dz = -12; dz <= 12; dz += 1) { let n = 0, w = 1e9; for (const m of s.members) { const o = cellOff(m.cell), d = CFG.J3.slack - holeD(h, h.x + dx + o.x, h.z + dz + o.z); if (d < 0) n++; w = Math.min(w, d); } if (n < best.n || (n === best.n && w > best.slack)) best = { n, x: dx, z: dz, slack: w }; } return best; }
const snagged = (s, sh, at) => s.members.filter(m => !sh.holes.some(h => holeD(h, at.x + m.off.x, at.z + m.off.z) <= CFG.J3.slack));
const NAMES = ['longX', 'longZ', 'round'];
function nextSheet(s, k = s.sheets.length) {
  const K = CFG.J3, r = s.r, n = count(s), a = r() * 6.283, d = (K.apart[0] + (K.apart[1] - K.apart[0]) * r()) / 2, cx = (r() - .5) * 8, cz = (r() - .5) * 8;
  const A = { x: cx + Math.cos(a) * d * .8, z: cz + Math.sin(a) * d }, B = { x: 2 * cx - A.x, z: 2 * cz - A.z }, sheet = { k, alt: (s.sheets.length ? s.sheets[s.sheets.length - 1].alt - K.gap : s.start - K.first), done: false, holes: [] };
  const mk = (q, type, cells, R, seats, segs) => { const h = { x: q.x, z: q.z, type, R, segs: segs || segsOf(cells), seats: [] }; h.fit = bestFit(s, h); sheet.holes.push(h); h.want = seats; return h; };
  if (s.variant === 'design') { /* one hole cut to my present star with room to spare, one cut for another shape */
    mk(A, 'ample', s.members.map(m => m.cell), K.ample, 1); let pick = null;
    for (const t of NAMES.slice().sort(() => r() - .5)) { const h = mk(B, t, shapeCells(t, n), K.tight, 2); sheet.holes.pop(); if (h.fit.n >= 1 && h.fit.n <= 3) { pick = h; break; } pick = pick && pick.fit.n ? pick : h; } sheet.holes.push(pick);
  } else { /* holes do not care about my star: two of three shapes, each with two friends */
    const two = NAMES.slice().sort(() => r() - .5).slice(0, 2), m = Math.max(5, n + 1);
    two.forEach((t, i) => { const q = i ? B : A, L = Math.min(13, 1.5 * (m - 1) * .8);
      if (t === 'round') mk(q, t, null, (1.5 * Math.sqrt(m) + K.roundPad), 2, [[0, 0, 0, 0]]); else mk(q, t, null, K.slotR, 2, t === 'longX' ? [[-L, 0, L, 0]] : [[0, -L, 0, L]]); });
  }
  /* friends sit on the rim. in long holes at the two ends, so that taking them makes the star longer */
  const back = (s.stuck || []).splice(0), easy = s.variant === 'design' ? sheet.holes[0] : sheet.holes.slice().sort((a, b) => a.fit.n - b.fit.n)[0];
  for (const h of sheet.holes) { const w = []; for (let i = 0; i < h.want; i++) w.push(s.nextWho++); if (h === easy) w.push(...back);
    const a0 = h.type === 'longX' ? 0 : h.type === 'longZ' ? Math.PI / 2 : r() * 6.283; w.forEach((who, i) => { const b = a0 + (i < 2 ? i * (h.type === 'round' ? 1.1 : Math.PI) : .8 + i * 1.3); let l = 0; while (holeD(h, h.x + Math.cos(b) * l, h.z + Math.sin(b) * l) < .9 && l < 40) l += .25; h.seats.push({ who, x: h.x + Math.cos(b) * l, z: h.z + Math.sin(b) * l }); }); }
  s.sheets.push(sheet); return sheet;
}
const sheetY = (s, q) => q.alt - s.alt;
const curSheet = s => s.sheets.find(q => !q.done) || null;
function clouds(s) {
  const q = curSheet(s); if (!q || s.p.y > sheetY(s, q)) return; const K = CFG.J3; q.done = true;
  let out = snagged(s, q, s.p); const me = out.includes(s.members[0]), dist = m => Math.min(...q.holes.map(h => holeD(h, s.p.x + m.off.x, s.p.z + m.off.z)));
  out = out.filter(m => m.who); if (me && !out.length && count(s) > 1) out = [s.members[1]];
  out.sort((a, b) => dist(b) - dist(a)); out = out.slice(0, K.maxSnag);
  const hole = q.holes.slice().sort((a, b) => holeD(a, s.p.x, s.p.z) - holeD(b, s.p.x, s.p.z))[0];
  q.caught = out.map(m => ({ who: m.who, x: s.p.x + m.off.x, z: s.p.z + m.off.z }));
  if (out.length) { s.members = s.members.filter(m => !out.includes(m)); s.stuck = out.map(m => m.who);
    const isl = islands(s); if (isl.length > 1) { s.members = isl[0]; for (const g of isl.slice(1)) for (const m of g) { const at = { x: s.p.x + m.off.x, y: 0, z: s.p.z + m.off.z }; m.cell = bestCell(s, at); s.members.push(m); } } s.stop = K.slow; }
  if (me) s.stun = K.wob;
  const hit = me ? [] : hole.seats; for (const t of hit) { const f = group(s, { id: t.who, x: t.x, y: s.p.y, z: t.z }); beginPull(s, f, 0); } hole.taken = hit.length; q.took = hole; q.me = me;
  s.stats.log.push({ k: q.k, type: hole.type, fit: hole.fit.n, lost: out.length, got: hit.length, me, n: count(s) + hit.length, t: s.t, w: shape(s).w });
  s.ev.push({ k: 'sheet', lost: out.length, got: hit.length, me }); s.friends = s.friends.filter(f => !f.held); q.pass = s.t;
  s.due = true;
}
/* the next sheet is cut once the new friends are in */
function cloudsAfter(s) { if (!s.due || s.friends.some(f => f.pull >= 0 && !f.held)) return; s.due = false; const K = CFG.J3, k = s.sheets.length;
  if (k >= K.sheets && count(s) > K.goal) return finish(s); if (k >= K.sheets + K.more * 3) { s.state = 'lost'; s.ev.push({ k: 'lost', left: K.goal + 1 - count(s) }); return; }
  if (k >= K.sheets && (k - K.sheets) % K.more === 0) { s.stats.beds = (s.stats.beds || 0) + 1; s.ev.push({ k: 'bed', left: K.goal + 1 - count(s) }); } nextSheet(s); }

/* ---- jump 5: lightning ---- */
function breakOff(s, g, y, side, T) { /* members g become a group that slides to a new place */
  const c0 = g[0].cell, a = V.add(s.p, g[0].off), f = group(s, { x: a.x, y: a.y, z: a.z, cells: g.map(m => [m.cell[0] - c0[0], m.cell[1] - c0[1]]), whos: g.map(m => m.who) });
  const l = Math.hypot(a.x + side.x, a.z + side.z), lim = Math.min(1, 22 / (l || 1)); f.fly = { a, b: { x: (a.x + side.x) * lim, y: a.y - y, z: (a.z + side.z) * lim }, t: 0, T }; return f; }
const FORM = { 4: [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]]], 3: [[[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [0, 1], [1, 1]]], 2: [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, -1]]] };
function storm(s) {
  const K = s.variant === 'hot' ? { ...CFG.J5, ...CFG.hot } : CFG.J5, r = s.r;
  if (s.boltT === -1) { if (s.t < K.burst) return; const rest = s.members.slice(1).map(m => m.who), a0 = r() * 6.283, ys = [0, 1, 2, 3].sort(() => r() - .5); let i = 0; const at = s.members; s.members = [s.members[0]]; s.ev.push({ k: 'burst' });
    K.groups.forEach((n, j) => { const cells = FORM[n][r() * FORM[n].length | 0], whos = rest.slice(i, i += n), from = V.add(s.p, at[i].off), a = a0 + j * 1.571 + (r() - .5) * .7, l = K.side[0] + (K.side[1] - K.side[0]) * r(), y = K.down[0] + (K.down[1] - K.down[0]) * (ys[j] + r()) / 4;
      const f = group(s, { x: from.x, y: from.y, z: from.z, cells, whos }); f.fly = { a: { ...from }, b: { x: s.p.x + Math.cos(a) * l, y: s.p.y - y, z: s.p.z + Math.sin(a) * l }, t: 0, T: K.fly }; }); s.boltT = 0; s.born = s.t; return; }
  if (s.bolt) { const b = s.bolt; if (s.t - b.t0 < K.warn) return; s.bolt = null;
    const hit = s.members.filter(m => Math.hypot(s.p.x + m.off.x - b.x, s.p.z + m.off.z - b.z) <= K.r), hurt = hit.filter(m => m.who);
    if (hit.includes(s.members[0])) s.stun = CFG.stun; s.stats.bolts = (s.stats.bolts || 0) + 1; let lost = 0;
    if (hurt.length) { s.members = s.members.filter(m => !hurt.includes(m)); const isl = islands(s); s.members = isl[0]; for (const g of [...hurt.map(m => [m]), ...isl.slice(1)]) { lost += g.length; const o = g[0].off, l = Math.hypot(o.x, o.z) || 1; breakOff(s, g, K.drop, { x: o.x / l * 5, z: o.z / l * 5 }, K.dropT); } s.stats.hits = (s.stats.hits || 0) + 1; s.stats.boltLost = (s.stats.boltLost || 0) + lost; }
    s.friends = s.friends.filter(f => !f.held); s.ev.push({ k: 'bolt', x: b.x, z: b.z, lost }); s.stats.log.push({ bolt: 1, lost, n: count(s), w: shape(s).w }); return; }
  if (s.boltT > 0 && s.t >= s.boltT) { s.boltT = s.t + K.every; const m = s.variant === 'hot' ? s.members.slice(1).sort((a, b) => Math.hypot(b.off.x, b.off.z) - Math.hypot(a.off.x, a.off.z))[r() * 2 | 0] : s.members[1 + (r() * (count(s) - 1) | 0)]; if (m) { s.bolt = { x: s.p.x + m.off.x, z: s.p.z + m.off.z, t0: s.t, who: m.who }; s.ev.push({ k: 'warn' }); } }
}
/* whom the signs are about */
function target(s, cur) {
  const g = glide(s); let b = null, bs = 1e9;
  for (const f of s.friends) if (!f.held && !f.fly && s.jump !== 3) { const q = f.pull >= 0 ? -99 : Math.min(...f.cells.map(c => { const o = cellOff(c); return Math.hypot(g.x - f.p.x - o.x, g.z - f.p.z - o.z); })) + .3 * Math.abs(s.p.y - f.p.y) - (f.id === cur ? 4 : 0); if (q < bs) { bs = q; b = f; } }
  s.cur = b ? b.id : 0; return b;
}

/* ---- camera, pure as well, so that the bot sees exactly what the screen shows. Yaw and roll are always 0. ---- */
const camCreate = () => ({ init: false, pitch: 0, dist: 0, anchor: .32, look: { x: 0, y: 0, z: 0 }, pos: { x: 0, y: 0, z: 0 } });
function camStep(c, s, T, mode, aspect, dt) {
  const th = Math.tan(CFG.fov * DEG / 2), H = T ? s.p.y - T.p.y : 0, sh = shape(s), w = sh.w, me = V.add(s.p, sh.mid); let look = me, dist, pitch, anchor, kl = CFG.camSide;
  /* C: look down on a friend below (A), turn level when the friend is above (B) */
  const won = s.state === 'won'; if (won) { T = null; mode = 'A'; } if (s.jump === 3) mode = 'A';
  if (mode === 'C') { c.up = T && (c.up ? H < 1 : H < -2); mode = c.up ? 'B' : 'A'; }
  if (mode === 'B' && T) {
    const K = CFG.B; pitch = K.pitch; anchor = .5; kl = .3; look = V.add(me, V.mul(V.sub(T.p, me), K.bias)); const b = basis(pitch * DEG); dist = K.min + w;
    for (const q of [me, T.p]) { const d = V.sub(q, look), f = V.dot(d, b.f); dist = Math.max(dist, (Math.abs(V.dot(d, b.u)) + 2) * K.fit / th - f, (Math.abs(d.x) + 1.5) * K.fit / (th * aspect) - f); }
    dist = Math.min(K.max, dist);
  } else {
    const K = CFG.A; pitch = K.near + (K.far - K.near) * clamp((H - K.hNear) / (K.hFar - K.hNear), 0, 1); anchor = K.anchor; if (s.jump === 3) { pitch = CFG.J3.pitch; anchor = CFG.J3.anchor; } if (won) { pitch = 84; anchor = .45; }
    dist = clamp(w * K.distK, K.min, K.max) + (H < 0 ? K.up * Math.min(K.upMax, -H) : 0);
  }
  if (!c.init) { c.pitch = pitch; c.dist = dist; c.look = { ...look }; c.anchor = anchor; c.init = true; }
  c.pitch += clamp((pitch - c.pitch) * ease(.35, dt), -CFG.A.degps * (won ? 4 : 1) * dt, CFG.A.degps * (won ? 4 : 1) * dt);
  c.dist += (dist - c.dist) * ease(mode === 'B' ? .35 : CFG.camDist, dt); c.anchor += (anchor - c.anchor) * ease(.3, dt);
  c.look = V.add(c.look, V.mul(V.sub(look, c.look), ease(kl, dt)));
  Object.assign(c, basis(c.pitch * DEG)); const d = c.dist * (1 - (c.punch || 0));
  /* shift the camera so that the followed point sits at the anchor height, without turning it */
  c.pos = V.add(V.sub(c.look, V.mul(c.f, d)), V.mul(c.u, -(1 - 2 * c.anchor) * th * d));
  return c;
}
const basis = p => { const cp = Math.cos(p), sp = Math.sin(p); return { f: { x: 0, y: -sp, z: -cp }, r: { x: 1, y: 0, z: 0 }, u: { x: 0, y: cp, z: -sp } }; };
function project(c, p, w, h) {
  const d = V.sub(p, c.pos), z = V.dot(d, c.f), k = h / 2 / Math.tan(CFG.fov * DEG / 2) / Math.max(.1, z);
  return { x: w / 2 + d.x * k, y: h / 2 - V.dot(d, c.u) * k, z, k };
}
const api = { vCatch, group, finish, holeD, bestFit, snagged, curSheet, sheetY, nextSheet, islands, CFG, V, rng, ease, clamp, place, create, step, motion, touch, letGo, glide, hoop, sign, target, memberPos, cellOff, openCells, bestCell, shape, weight, count, camCreate, camStep, project, basis };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
