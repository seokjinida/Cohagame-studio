/* A player who knows only the screen: projected points and apparent sizes, seen 0.3 s late and misjudged, plus a rough feel for the own body.
   guide = smoke column + my shadow: the shadow point on the friend's level is on screen.
   hoop  = the release hoop is on screen. cue = the friend's sign (arms open / face covered) is on screen. */
const S = require('../parts/sim.js'), { CFG, V } = S;
const W = 390, H = 844;
function make(seed, o = {}) {
  const r = S.rng(seed * 31 + 5), g = () => { let a = 0; for (let i = 0; i < 6; i++) a += r(); return (a - 3) / .7071; };
  const opt = { delay: .3, sizeErr: .18, pxErr: 6, feelErr: .15, motor: .05, guide: true, hoop: true, cue: true, ...o };
  const q = [], e = [0, 0, 0, 0, 0], errs = [], hist = []; let prev = null, lastSign = '', signSeen = '';
  const gain = 1 + S.clamp(g(), -2, 2) * opt.feelErr; let mv = { x: 0, y: 6, z: 0 }, out = { hold: false, x: 0, z: 0 }, want = out, wait = 0, think = 0, lastId = 0, pause = 0, lastN = 1, calm = 0;
  const see = (s, c, T, t) => { const f = S.project(c, T.p, W, H), hp = S.hoop(s, T);
    return { t, id: T.id, n: S.count(s), me: { ...s.p }, c: { pos: { ...c.pos }, f: c.f, u: c.u }, f, sh: S.project(c, { x: s.p.x, y: T.p.y, z: s.p.z }, W, H), meK: S.project(c, s.p, W, H).k,
      sign: S.sign(s, T.real || T), hp, truth: V.sub(T.p, s.p), on: f.z > 0 && f.x > -8 && f.x < W + 8 && f.y > -8 && f.y < H + 8 }; };
  const at = (c, x, y, z) => { const k = H / 2 / Math.tan(CFG.fov * Math.PI / 360) / z; return V.add(c.pos, V.add(V.mul(c.f, z), V.add({ x: (x - W / 2) / k, y: 0, z: 0 }, V.mul(c.u, (H / 2 - y) / k)))); };
  function judge(o) {
    const c = o.c, fx = o.f.x + e[1] * opt.pxErr, fy = o.f.y + e[2] * opt.pxErr;
    if (opt.guide) { /* height: cut the sight line to my shadow with the vertical through me; sideways: friend and shadow share one level */
      const a = at(c, o.sh.x, o.sh.y + e[3] * opt.pxErr, 1), d = V.sub(a, c.pos), y = c.pos.y + d.y * (o.me.z - c.pos.z) / Math.min(-.05, d.z);
      const b = at(c, fx, fy, 1), h = V.sub(b, c.pos), k = (y - c.pos.y) / (Math.abs(h.y) < .05 ? -.05 : h.y);
      if (k > 0 && k < 200) return V.sub(V.add(c.pos, V.mul(h, k)), o.me);
    }
    return V.sub(at(c, fx, fy, o.f.z * (1 + e[0] * opt.sizeErr)), o.me); /* only apparent size tells depth */
  }
  return { errs, act(s, c, T, t, dt) {
    const a = Math.exp(-dt / .8), b = Math.sqrt(1 - a * a); for (let i = 0; i < e.length; i++) e[i] = e[i] * a + g() * b;
    const n = S.count(s); if (s.stun > 0 || n !== lastN) { mv = { ...s.v }; lastN = n; }
    S.motion(mv, out.hold, out.x, out.z, n, dt, gain); hist.push({ t, v: { ...mv } }); while (hist.length && hist[0].t < t - opt.delay) hist.shift();
    if (T) q.push(see(s, c, T, t)); while (q.length > 1 && q[1].t <= t - opt.delay) q.shift();
    if (T && T.id !== lastId) { lastId = T.id; q.length = 0; if (opt.look) pause = opt.look * Math.exp(g() * .35); } pause -= dt; if (pause > 0) { out = { hold: false, x: 0, z: 0 }; return out; }
    const o = q[0]; if (!T || !o || o.t > t - opt.delay) { out = { hold: false, x: 0, z: 0 }; return out; }
    let d = judge(o); errs.push([Math.abs(d.y - o.truth.y), Math.hypot(d.x - o.truth.x, d.z - o.truth.z), o.on ? 0 : 1, Math.abs(o.truth.y), Math.hypot(o.truth.x, o.truth.z)]);
    for (const k of hist) d = V.sub(d, V.mul(k.v, dt));
    if ((think -= dt) <= 0) { think = .05;
      const h = Math.hypot(d.x, d.z), below = -d.y, v = -mv.y, W1 = S.weight(n), brake = CFG.accBrake * W1 * gain;
      const hv = Math.hypot(mv.x, mv.z), stop = hv * hv / (2 * CFG.accSide * W1 * gain), ux = d.x / (h || 1), uz = d.z / (h || 1), going = mv.x * ux + mv.z * uz, L = h - (going > 0 ? stop : -stop);
      /* when to let go: read off the hoop if it is drawn, else from the feel for the own braking distance */
      let gap = below - (v > CFG.vCatch - 2 ? (v * v - 4) / (2 * brake) + 2 : 3);
      if (opt.hoop && o.hp) { let gone = 0; for (const k of hist) gone -= k.v.y * dt; gap = -o.truth.y - o.hp + e[4] * opt.pxErr / o.meK - gone - Math.max(0, v * v + 2 * (o.truth.y * 0) - (o.hp - 2) * 2 * CFG.accBrake * W1 - 4) / (2 * brake); }
      const tilt = L < 1.2 ? 0 : S.clamp(Math.atan2(L, Math.max(.5, below - 9)) / (CFG.tiltMax * Math.PI / 180), 0, 1);
      let hold;
      if (out.hold) hold = below > 0 ? gap > v * .04 || (below < 9 && L > 1.8 && v < 9) : below > -7 && L > 1.8;
      else hold = below > 10 ? v < 7 : below > -5 && L > 2.5 && v < 7;
      if (opt.cue && o.sign === 'late') hold = false;
      if (opt.cue && !opt.hoop && o.sign === 'open' && L < 3 && -o.truth.y > 8) hold = false;
      const pick = { hold, x: hold ? ux * tilt : 0, z: hold ? uz * tilt : 0 };
      if (pick.hold !== want.hold) wait = Math.max(0, .02 + Math.abs(g()) * opt.motor); want = pick;
    }
    if (want.hold !== out.hold) { if ((wait -= dt) <= 0) out = want; } else out = want;
    return out;
  } };
}
function play(seed, o = {}) {
  const s = S.create(seed), c = S.camCreate(), b = make(seed + (o.salt || 0) * 997, o), dt = 1 / 60; let cur = 0, miss = 0;
  while (s.state === 'fall' && s.t < 90) {
    const T = S.target(s, cur); cur = T ? T.id : 0; S.camStep(c, s, T, o.cam || 'A', W / H, dt);
    S.step(s, (o.policy || b.act)(s, c, T, s.t, dt), dt); s.ev.length = 0;
  }
  return { s, errs: b.errs };
}
module.exports = { make, play, W, H };
