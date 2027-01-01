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
  startAlt: 3300, deployAlt: 900, friends: 3,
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
function create(seed = 0, opt = {}) {
  return { seed, t: 0, alt: CFG.startAlt, state: 'fall', p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 6, z: 0 }, tx: 0, tz: 0,
    open: 1, hold: false, stun: 0, stop: 0, members: [{ who: 0, cell: [0, 0], off: { x: 0, y: 0, z: 0 } }], ev: [],
    stats: { bumps: 0, catches: [], presses: 0 },
    friends: (opt.place || place(seed)).map((f, i) => ({ id: i + 1, kind: f.kind, home: { x: f.x, y: f.y, z: f.z }, p: { x: f.x, y: f.y, z: f.z }, v: { x: 0, y: 0, z: 0 },
      spin: 0, kx: 0, kz: 0, come: false, held: false, pull: -1, ph: i * 1.7 + seed })) };
}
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
function friendMove(f, s, dt) {
  const o = { ...f.p }, t = s.t; let dx = 0, dy = 0, dz = 0;
  if (f.kind === 'bob') dy = 1.6 * Math.sin(t * 1.1 + f.ph);
  if (f.kind === 'drift') { dx = 2.5 * Math.sin(t * .6 + f.ph); dz = 2.5 * Math.cos(t * .6 + f.ph); }
  if (f.spin > 0) { f.spin -= dt; f.home.x += f.kx * dt; f.home.z += f.kz * dt; }
  const up = f.home.y - s.p.y;
  if (up > CFG.comeAt) f.come = true;
  if (f.come) { f.cv = toward(f.cv || 0, up > CFG.comeTo + (f.cv || 0) ** 2 / (2 * CFG.accBrake) ? -CFG.comeV : 0, CFG.accBrake * dt); f.home.y += f.cv * dt; if (up <= CFG.comeTo + .5 && f.cv > -.5) { f.come = false; f.cv = 0; } }
  f.p = { x: f.home.x + dx, y: f.home.y + dy, z: f.home.z + dz };
  if (dt > 0) f.v = V.mul(V.sub(f.p, o), 1 / dt);
}
/* empty cells touching the star */
function openCells(s) {
  const used = new Set(s.members.map(m => key(m.cell))), out = new Map();
  for (const m of s.members) for (const n of NB) { const c = [m.cell[0] + n[0], m.cell[1] + n[1]]; if (!used.has(key(c))) out.set(key(c), c); }
  return [...out.values()];
}
function bestCell(s, fp) { let b = null, bd = 1e9; for (const c of openCells(s)) { const o = cellOff(c), d = Math.hypot(fp.x - s.p.x - o.x, fp.z - s.p.z - o.z); if (d < bd) { bd = d; b = c; } } return b; }
/* middle and width of the star */
function shape(s) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const m of s.members) { a = Math.min(a, m.off.x); b = Math.max(b, m.off.x); c = Math.min(c, m.off.z); d = Math.max(d, m.off.z); } return { mid: { x: (a + b) / 2, y: 0, z: (c + d) / 2 }, w: Math.max(b - a, d - c) + CFG.tall }; }
/* would a friend at fp with relative velocity rv touch the star, and how? p = star position to test */
function touch(s, p, fp, rel) {
  let side = 1e9, near = 1e9;
  for (const m of s.members) { const dx = fp.x - p.x - m.off.x, dy = fp.y - p.y - m.off.y, dz = fp.z - p.z - m.off.z; side = Math.min(side, Math.hypot(dx, dz)); near = Math.min(near, Math.hypot(dx, dy, dz)); }
  const dy = fp.y - p.y;
  if (rel <= CFG.vCatch && side <= CFG.catchSide && Math.abs(dy) <= CFG.catchY) return 'catch';
  if (rel > CFG.vCatch && near <= CFG.bumpR) return 'bump';
  return '';
}
/* what happens if I let go right now */
function letGo(s, f) {
  const p = { ...s.p }, v = { ...s.v }, q = { ...f.p }, dt = 1 / 60, n = count(s);
  for (let t = 0; t < 2.2; t += dt) {
    const r0 = touch(s, p, q, V.len(V.sub(v, f.v))); if (r0) return r0;
    motion(v, false, 0, 0, n, dt);
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; q.x += f.v.x * dt; q.y += f.v.y * dt; q.z += f.v.z * dt;
  }
  return '';
}
/* where I stop sideways if I let go now */
const glide = s => { const k = 2 * CFG.accSide * weight(count(s)), h = Math.hypot(s.v.x, s.v.z); return { x: s.p.x + s.v.x * h / k, z: s.p.z + s.v.z * h / k }; };
/* height above the friend at which to let go (0: already slow enough, or not holding) */
function hoop(s, f) { const v = f.v.y - s.v.y; return s.hold && s.p.y > f.p.y && v > CFG.vCatch ? (v * v - 4) / (2 * CFG.accBrake * weight(count(s))) + 2 : 0; }
/* the friend's sign: far, over (my shadow is in the circle), open (let go now and it is a catch), late (even letting go now is a bump) */
function sign(s, f) {
  const r = letGo(s, f); if (r === 'bump') return 'late'; if (r === 'catch') return 'open';
  const g = glide(s); return s.members.some(m => Math.hypot(g.x + m.off.x - f.p.x, g.z + m.off.z - f.p.z) <= CFG.catchSide) ? 'over' : 'far';
}
function beginPull(s, f, rel) {
  f.pull = 0; f.cell = bestCell(s, f.p); f.from = V.sub(f.p, s.p); s.ev.push({ k: 'reach', id: f.id, rel });
  f.rel = rel;
}
function endPull(s, f) {
  f.held = true; f.pull = -1; s.members.push({ who: f.id, cell: f.cell, off: cellOff(f.cell) });
  s.stop = CFG.hitStop; s.stats.catches.push({ t: s.t, rel: f.rel });
  s.ev.push({ k: 'catch', id: f.id, n: count(s), rel: f.rel });
  if (s.friends.every(q => q.held)) { s.state = 'won'; s.ev.push({ k: 'won' }); }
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
  s.t += dt; if (s.stop > 0) { s.stop -= dt; dt *= CFG.hitStopK; }
  const hold = s.state === 'fall' && !!inp.hold && s.stun <= 0;
  if (hold && !s.hold) { s.stats.presses++; s.tx = 0; s.tz = 0; }
  s.hold = hold; s.stun = Math.max(0, s.stun - dt);
  s.open += ((hold ? 0 : 1) - s.open) * ease(CFG.poseT, dt);
  const k = ease(CFG.tiltT, dt); s.tx += ((hold ? inp.x : 0) - s.tx) * k; s.tz += ((hold ? inp.z : 0) - s.tz) * k;
  if (s.state === 'won') { s.v.y = toward(s.v.y, 0, 14 * dt); s.v.x = toward(s.v.x, 0, 20 * dt); s.v.z = toward(s.v.z, 0, 20 * dt); }
  else if (s.stun <= 0) motion(s.v, hold, s.tx, s.tz, count(s), dt);
  const T = hold ? target(s, s.cur) : null; s.help = { x: 0, z: 0 };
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
  if (!s.friends.some(f => f.pull >= 0)) for (const f of s.friends) {
    if (f.held || f.spin > 0 || s.stun > 0) continue;
    const rel = V.len(V.sub(s.v, f.v)), t = touch(s, s.p, f.p, rel);
    if (t === 'catch') { beginPull(s, f, rel); break; }
    if (t === 'bump') { bump(s, f, rel); break; }
  }
  if (s.alt + s.p.y <= CFG.deployAlt) { s.state = 'lost'; s.ev.push({ k: 'lost', left: s.friends.filter(f => !f.held).length }); }
  return s;
}
/* whom the signs are about */
function target(s, cur) {
  const g = glide(s); let b = null, bs = 1e9;
  for (const f of s.friends) if (!f.held) { const q = f.pull >= 0 ? -99 : Math.hypot(g.x - f.p.x, g.z - f.p.z) + .3 * Math.abs(s.p.y - f.p.y) - (f.id === cur ? 4 : 0); if (q < bs) { bs = q; b = f; } }
  s.cur = b ? b.id : 0; return b;
}

/* ---- camera, pure as well, so that the bot sees exactly what the screen shows. Yaw and roll are always 0. ---- */
const camCreate = () => ({ init: false, pitch: 0, dist: 0, anchor: .32, look: { x: 0, y: 0, z: 0 }, pos: { x: 0, y: 0, z: 0 } });
function camStep(c, s, T, mode, aspect, dt) {
  const th = Math.tan(CFG.fov * DEG / 2), H = T ? s.p.y - T.p.y : 0, sh = shape(s), w = sh.w, me = V.add(s.p, sh.mid); let look = me, dist, pitch, anchor, kl = CFG.camSide;
  /* C: look down on a friend below (A), turn level when the friend is above (B) */
  if (mode === 'C') { c.up = T && (c.up ? H < 1 : H < -2); mode = c.up ? 'B' : 'A'; }
  if (mode === 'B' && T) {
    const K = CFG.B; pitch = K.pitch; anchor = .5; kl = .3; look = V.add(me, V.mul(V.sub(T.p, me), K.bias)); const b = basis(pitch * DEG); dist = K.min + w;
    for (const q of [me, T.p]) { const d = V.sub(q, look), f = V.dot(d, b.f); dist = Math.max(dist, (Math.abs(V.dot(d, b.u)) + 2) * K.fit / th - f, (Math.abs(d.x) + 1.5) * K.fit / (th * aspect) - f); }
    dist = Math.min(K.max, dist);
  } else {
    const K = CFG.A; pitch = K.near + (K.far - K.near) * clamp((H - K.hNear) / (K.hFar - K.hNear), 0, 1); anchor = K.anchor;
    dist = clamp(w * K.distK, K.min, K.max) + (H < 0 ? K.up * Math.min(K.upMax, -H) : 0);
  }
  if (!c.init) { c.pitch = pitch; c.dist = dist; c.look = { ...look }; c.anchor = anchor; c.init = true; }
  c.pitch += clamp((pitch - c.pitch) * ease(.35, dt), -CFG.A.degps * dt, CFG.A.degps * dt);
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
const api = { CFG, V, rng, ease, clamp, place, create, step, motion, touch, letGo, glide, hoop, sign, target, memberPos, cellOff, openCells, bestCell, shape, weight, count, camCreate, camStep, project, basis };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
