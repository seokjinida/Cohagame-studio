/* Everything three.js. Placeholder art: people are built from capsules (swap makePerson for the real model).
   makeWorld(canvas) -> {draw(view)}; it only reads the sim, never changes it. */
(function () {
const T = window.THREE, { CFG, V } = SIM, rnd = SIM.rng(42);
const LOOK = { minPx: 30, groundK: .35, clouds: 11, wind: [6, 24], colW: .45, colCut: true,
  me: 0xffc62e, friends: [0xf0574a, 0x21a79a, 0x8a5bd6, 0xf08a2c, 0x3f7fe0, 0xe0609f], skin: 0xf3c49c, navy: 0x1d2f5c, ok: 0xffd21f, bad: 0xe5352b };
const lam = c => new T.MeshLambertMaterial({ color: c }), flat = (c, o = 1, x = {}) => new T.MeshBasicMaterial({ color: c, transparent: o < 1 || !!x.map, opacity: o, side: T.DoubleSide, depthWrite: false, fog: false, ...x });
const geo = { cap: {}, s: new T.SphereGeometry(1, 12, 9) };
const cap = (r, l) => geo.cap[r + '_' + l] || (geo.cap[r + '_' + l] = new T.CapsuleGeometry(r, l, 3, 8));
const mats = {}, M = c => mats[c] || (mats[c] = lam(c));
const DOWN = new T.Vector3(0, -1, 0), tv = new T.Vector3(), tq = new T.Quaternion();

/* lies along z: head at -z, belly at -y. 2.4 m tall with a slightly big head */
function makePerson(color) {
  const g = new T.Group(), b = new T.Group(); g.add(b);
  const add = (p, ge, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const q = new T.Mesh(ge, m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); p.add(q); return q; };
  const suit = M(color), dark = M(LOOK.navy), skin = M(LOOK.skin), white = M(0xffffff);
  const t = add(b, cap(.27, .5), suit, 0, 0, 0, 1.15, 1, .8); t.rotation.x = Math.PI / 2;
  add(b, new T.BoxGeometry(.46, .2, .6), dark, 0, .26, -.05);                       /* parachute pack */
  const head = new T.Group(); head.position.set(0, .03, -.78); b.add(head);
  add(head, geo.s, white, 0, .05, 0, .33, .31, .33); add(head, geo.s, M(color), 0, .17, -.02, .28, .22, .29);
  add(head, geo.s, skin, 0, -.12, -.03, .28, .24, .28);                               /* the face looks to -y */
  for (const sx of [-1, 1]) add(head, geo.s, dark, sx * .11, -.345, -.1, .05, .04, .07);
  const mouth = add(head, geo.s, M(0xb23a3a), 0, -.335, .08, .08, .03, .05);
  const limb = (x, y, z, r, l1, l2, endM, endR) => { const a = new T.Group(); a.position.set(x, y, z); b.add(a);
    add(a, cap(r, l1 - r), suit, 0, -l1 / 2, 0); const f = new T.Group(); f.position.y = -l1; a.add(f); add(f, cap(r * .9, l2 - r), suit, 0, -l2 / 2, 0); add(f, geo.s, endM, 0, -l2 - .02, 0, endR, endR, endR); return { a, f, len: l1 + l2 }; };
  const arms = [-1, 1].map(s => limb(s * .33, 0, -.36, .1, .46, .46, skin, .13)), legs = [-1, 1].map(s => limb(s * .17, 0, .48, .125, .5, .48, white, .15));
  g.userData = { b, head, arms, legs, mouth, q: new T.Quaternion(), aim: [null, null], color };
  return g;
}
const dir = (x, y, z) => new T.Vector3(x, y, z).normalize();
/* arm directions in body space: [upper, fore bend toward] for the right side, mirrored on the left */
const ARM = { open: [dir(1, .05, -.35), dir(.15, .05, -1)], fold: [dir(.16, 0, 1), dir(.02, 0, 1)], wide: [dir(1, -.15, -.12), dir(1, -.45, -.25)], cover: [dir(.7, -.8, -.35), dir(-.75, -.35, -.7)] };
function setLimb(L, up, fo, mir, k) {
  tv.set(up.x * mir, up.y, up.z); tq.setFromUnitVectors(DOWN, tv); L.a.quaternion.slerp(tq, k); L.a.scale.y += (1 - L.a.scale.y) * k;
  const inv = L.a.quaternion.clone().invert(); tv.set(fo.x * mir, fo.y, fo.z).applyQuaternion(inv); tq.setFromUnitVectors(DOWN, tv); L.f.quaternion.slerp(tq, k);
}
function posePerson(g, o) { /* o: open 0..1, sign, t, k (blend), flap */
  const u = g.userData, k = o.k;
  u.arms.forEach((L, i) => { const m = i ? 1 : -1, a = u.aim[i];
    if (a) { g.updateWorldMatrix(true, true); tv.copy(a); u.b.worldToLocal(tv).sub(L.a.position); const l = tv.length(); tq.setFromUnitVectors(DOWN, tv.normalize()); L.a.quaternion.slerp(tq, Math.min(1, k * 2)); L.a.scale.y = Math.max(.35, l / L.len); L.f.quaternion.slerp(tq.identity(), Math.min(1, k * 2)); return; }
    let p = ARM[o.sign || 'open'], up = p && p[0], fo = p && p[1];
    if (o.sign === 'wave1' || o.sign === 'wave2') { if (o.sign === 'wave1' && !i) { up = ARM.open[0]; fo = dir(.9, .1, .2); } else { const s = Math.sin(o.t * 9 + i * 3) * .55; up = dir(.75, 0, -.8); fo = dir(.15 + s, 0, -1); } }
    if (!o.sign) { up = dir(...['x', 'y', 'z'].map(c => ARM.fold[0][c] + (ARM.open[0][c] - ARM.fold[0][c]) * o.open)); fo = dir(...['x', 'y', 'z'].map(c => ARM.fold[1][c] + (ARM.open[1][c] - ARM.fold[1][c]) * o.open + (c === 'y' ? Math.sin(o.t * 31 + i) * .06 * o.open : 0))); }
    setLimb(L, up, fo, m, k); });
  const w = .1 + .5 * o.open, kn = .75 * o.open; u.legs.forEach((L, i) => { const m = i ? 1 : -1, fl = Math.sin(o.t * 27 + i * 2) * .05 * o.open; setLimb(L, dir(w, .05 * o.open, 1), dir(w * .5, kn + fl, .8), m, k); });
  u.mouth.scale.set(o.sign === 'cover' ? .05 : .09, .03, o.sign === 'wide' ? .09 : .045);
}
function canvasTex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

function makeWorld(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.setClearColor(0x8fc8ee);
  const S = new T.Scene(), cam = new T.PerspectiveCamera(CFG.fov, .46, .5, 9000); cam.rotation.order = 'YXZ';
  S.fog = new T.Fog(0xbfe0f2, 250, 5200);
  S.add(new T.HemisphereLight(0xffffff, 0x9fc4d8, 2.3)); const sun = new T.DirectionalLight(0xfff0d0, 1.9); sun.position.set(-3, 6, 4); S.add(sun);
  /* sky dome: horizon glow at eye level */
  const sky = new T.Mesh(new T.SphereGeometry(8000, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float h=normalize(p).y;vec3 c=mix(vec3(.90,.97,1.),vec3(.20,.52,.86),smoothstep(0.,.55,h));gl_FragColor=vec4(c,1.);}' })); S.add(sky);
  /* ground: patchwork fields, river, woods, village */
  const gt = canvasTex(1024, 1024, (x, w) => { x.fillStyle = '#9cc46f'; x.fillRect(0, 0, w, w); const cs = ['#a9cf78', '#c9d67e', '#8ab866', '#dccf86', '#9ac77c', '#b7c96a', '#7dae62'];
    for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { x.fillStyle = cs[rnd() * cs.length | 0]; const a = i * 86 + 2, b = j * 86 + 2; x.fillRect(a, b, 82, 82); if (rnd() < .5) { x.strokeStyle = 'rgba(70,110,50,.16)'; x.lineWidth = 3; for (let k = 8; k < 82; k += 9) { x.beginPath(); if (i + j & 1) { x.moveTo(a + k, b); x.lineTo(a + k, b + 82); } else { x.moveTo(a, b + k); x.lineTo(a + 82, b + k); } x.stroke(); } }
      if (rnd() < .2) for (let k = 0; k < 26; k++) { x.fillStyle = '#5d9655'; x.beginPath(); x.arc(a + rnd() * 80, b + rnd() * 80, 6 + rnd() * 5, 0, 7); x.fill(); } if (rnd() < .1) for (let k = 0; k < 9; k++) { x.fillStyle = k & 1 ? '#e8795e' : '#f4f0e4'; x.fillRect(a + 8 + rnd() * 60, b + 8 + rnd() * 60, 10, 8); } }
    x.strokeStyle = '#7fc4e4'; x.lineWidth = 34; x.beginPath(); x.moveTo(300, 0); x.bezierCurveTo(200, 300, 700, 500, 560, 760); x.bezierCurveTo(500, 900, 300, 900, 300, 1024); x.stroke(); x.strokeStyle = '#efe6cf'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 430); x.lineTo(1024, 430); x.moveTo(780, 0); x.lineTo(780, 1024); x.stroke(); });
  gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(16, 16); gt.anisotropy = 4;
  const ground = new T.Mesh(new T.PlaneGeometry(16000, 16000), new T.MeshBasicMaterial({ map: gt })); ground.rotation.x = -Math.PI / 2; S.add(ground);
  const hazeM = flat(0xcfe8f5, .4); hazeM.depthTest = true; const haze = new T.Mesh(new T.PlaneGeometry(16000, 16000), hazeM); haze.rotation.x = -Math.PI / 2; haze.renderOrder = -2; S.add(haze);
  /* near clouds that rush up past me */
  const cloudG = new T.SphereGeometry(1, 10, 7), cm = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9fb4c4, emissiveIntensity: .55, transparent: true, opacity: .82 }), puffs = new T.InstancedMesh(cloudG, cm, LOOK.clouds * 5), clouds = []; puffs.frustumCulled = false; S.add(puffs);
  for (let i = 0; i < LOOK.clouds; i++) clouds.push({ y: -300 + i * 400 / LOOK.clouds, x: 0, z: 0, s: 1, p: [0, 1, 2, 3, 4].map(k => [(k - 2) * 1.5, rnd() * .6, rnd() * 1.6 - .8, 1.1 + rnd() * .9]), fresh: true });
  const wind = new T.InstancedMesh(new T.BoxGeometry(.045, 1, .045), flat(0xffffff, .55), 24), lines = [...Array(24)].map(() => ({ x: 0, y: rnd() * 60 - 40, z: 0, l: 1 })); wind.frustumCulled = false; S.add(wind);
  const O = new T.Object3D();
  /* signs */
  const colTex = canvasTex(32, 256, (x, w, h) => { for (let y = 0; y < h; y++) { const u = 1 - y / h, a = (.95 - .45 * u) * (.72 + .28 * Math.sin(u * 6 * 2 * Math.PI)); x.fillStyle = `rgba(255,255,255,${a})`; x.fillRect(0, y, w, 1); } });
  const colG = new T.CylinderGeometry(LOOK.colW, LOOK.colW * .8, CFG.colH, 10, 1, true); colG.translate(0, CFG.colH / 2, 0);
  const tip = new T.Mesh(new T.RingGeometry(.9, 1.35, 24), flat(0xffffff, .95)); tip.rotation.x = -Math.PI / 2; S.add(tip);
  const hoop = new T.Mesh(new T.TorusGeometry(CFG.hoopR, .2, 8, 40), new T.MeshBasicMaterial({ color: 0xffffff, fog: false })); hoop.rotation.x = Math.PI / 2; S.add(hoop);
  const pop = new T.Mesh(new T.TorusGeometry(1, .07, 6, 36), flat(LOOK.ok, .9)); pop.rotation.x = Math.PI / 2; S.add(pop); let popT = 9, popAt = new T.Vector3(), popR = 3;
  const ringOf = (w, c, dash) => { const g = new T.Group(); if (!dash) g.add(new T.Mesh(new T.RingGeometry(CFG.catchSide - w / 2, CFG.catchSide + w / 2, 48), flat(c, .98))); else for (let i = 0; i < 14; i++) g.add(new T.Mesh(new T.RingGeometry(CFG.catchSide - w / 2, CFG.catchSide + w / 2, 4, 1, i * Math.PI / 7, .26), flat(c, .9))); g.rotation.x = -Math.PI / 2; S.add(g); return g; };
  const saw = (() => { const sh = new T.Shape(), n = 18; for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n, r = i & 1 ? 3.5 : 5; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const h = new T.Path(); h.absarc(0, 0, 3.1, 0, 7, true); sh.holes.push(h); const g = new T.Group(); g.add(new T.Mesh(new T.ShapeGeometry(sh), flat(LOOK.bad, .95))); g.rotation.x = -Math.PI / 2; S.add(g); return g; })();
  const rings = { far: ringOf(.22, 0xffffff, true), over: ringOf(.32, 0xffffff), open: ringOf(.75, LOOK.ok), late: saw };
  /* my shadow on the friend's level: same outline as the star */
  const man = canvasTex(128, 128, x => { x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; x.beginPath(); x.ellipse(64, 62, 15, 24, 0, 0, 7); x.fill(); x.beginPath(); x.arc(64, 25, 13, 0, 7); x.fill(); x.lineWidth = 12; x.beginPath(); for (const s of [-1, 1]) { x.moveTo(64 + s * 12, 46); x.lineTo(64 + s * 38, 42); x.lineTo(64 + s * 42, 18); x.moveTo(64 + s * 8, 80); x.lineTo(64 + s * 24, 116); } x.stroke(); });
  const shM = flat(LOOK.navy, .62, { map: man }), shG = new T.PlaneGeometry(2.9, 2.9); shG.rotateX(-Math.PI / 2); const shadows = [], people = new Map(), cols = [];
  const dotM = flat(LOOK.ok, .95), dotG = new T.SphereGeometry(.24, 10, 8), dots = [new T.Mesh(dotG, dotM), new T.Mesh(dotG, dotM)]; dots.forEach(d => S.add(d));
  const chute = c => { const g = new T.Group(), d = new T.Mesh(new T.SphereGeometry(2.3, 14, 7, 0, 6.3, 0, 1.25), new T.MeshLambertMaterial({ color: c, side: T.DoubleSide })); d.position.y = 3.6; g.add(d); for (let i = 0; i < 6; i++) { const a = i * 1.047, l = new T.Mesh(new T.CylinderGeometry(.02, .02, 4.3, 4), M(0xffffff)); l.position.set(Math.cos(a) * 1.05, 2.3, Math.sin(a) * 1.05); l.rotation.set(Math.sin(a) * -.5, 0, Math.cos(a) * -.5 * -1); l.rotation.z = -Math.cos(a) * .48; l.rotation.x = Math.sin(a) * .48; g.add(l); } return g; };
  function person(id) { let p = people.get(id); if (!p) { const c = id ? LOOK.friends[(id - 1) % LOOK.friends.length] : LOOK.me; p = makePerson(c); p.userData.jolt = 9; people.set(id, p); S.add(p); } return p; }
  function column(i, c) { if (!cols[i]) { cols[i] = new T.Mesh(colG, flat(c, 1, { map: colTex.clone(), opacity: .85 })); S.add(cols[i]); } return cols[i]; }
  const q1 = new T.Quaternion(), q2 = new T.Quaternion(), E = new T.Euler(), BACK = new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI)), m3 = new T.Matrix4();
  function bodyQ(out, hx, hy, hz) { /* head toward (hx,hy,hz), back to the camera side */
    const f = new T.Vector3(hx, hy, hz).normalize(), z = f.clone().negate(), up = new T.Vector3(0, 1, -.35), x = up.cross(z).normalize(), y = z.clone().cross(x); return out.setFromRotationMatrix(m3.makeBasis(x, y, z)); }
  let w = 0, h = 0, last = 0;
  function reset() { for (const p of people.values()) S.remove(p); people.clear(); for (const c of cols) S.remove(c); cols.length = 0; for (const c of clouds) c.fresh = true; }
  function size(W, H, dpr) { w = W; h = H; R.setPixelRatio(dpr); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }
  /* view: {s, c, target, aids, t, dt, chute 0..1} */
  function draw(o) {
    const { s, c, target: Tg, aids, t, dt } = o, me = s.p, n = SIM.count(s), k = SIM.ease(.07, dt || .016);
    cam.position.set(c.pos.x + (o.shake || 0), c.pos.y, c.pos.z); cam.rotation.set(-c.pitch * Math.PI / 180, 0, 0); cam.updateMatrixWorld(); sky.position.copy(cam.position);
    const alt = s.alt + me.y, gy = me.y - alt * LOOK.groundK; ground.position.set(0, gy, 0); haze.position.set(0, gy + 2, 0); hazeM.opacity = SIM.clamp(alt / CFG.startAlt * .5, .1, .5);
    const speed = CFG.fallFriend - s.v.y, px = p => SIM.project(c, p, w, h);
    /* people: me and the held ones */
    const inStar = new Map(s.members.map(m => [m.who, m])), lean = n > 1 ? .5 : 1, closed = 1 - s.open;
    const headAim = (g, baseX, baseZ) => { const l = Math.hypot(s.tx, s.tz), a = CFG.tiltMax * Math.PI / 180 * l; bodyQ(q1, baseX, 0, baseZ); const dx = l ? s.tx / l * Math.sin(a) : 0, dz = l ? s.tz / l * Math.sin(a) : 0; bodyQ(q2, dx, -Math.cos(a) - .05, dz - .25); q1.slerp(q2, closed * lean); g.userData.q.slerp(q1, Math.min(1, k * 1.6)); };
    for (const m of s.members) { const g = person(m.who), u = g.userData; u.jolt += dt; const wob = Math.exp(-6 * u.jolt) * Math.sin(u.jolt * 20) * .8;
      g.position.set(me.x + m.off.x, me.y + m.off.y + wob, me.z + m.off.z); g.scale.setScalar(1);
      const l = Math.hypot(m.off.x, m.off.z); headAim(g, l ? -m.off.x / l : 0, l ? -m.off.z / l : -1); g.quaternion.copy(u.q); if (!m.who && s.stun > 0) g.quaternion.multiply(q2.setFromEuler(E.set(s.stun / CFG.stun * 6.283, 0, 0))); u.aim[0] = u.aim[1] = null; }
    /* free friends float on their backs, face to the camera */
    for (const f of s.friends) if (!f.held) { const g = person(f.id), u = g.userData, pr = px(f.p); u.jolt = 9; g.position.set(f.p.x, f.p.y, f.p.z); g.scale.setScalar(Math.max(1, LOOK.minPx / (CFG.tall * pr.k))); u.aim[0] = u.aim[1] = null;
      if (f.pull >= 0) { const d = V.sub(me, f.p), l = Math.hypot(d.x, d.z) || 1; bodyQ(q1, d.x / l, 0, d.z / l); } else { q1.copy(BACK); q1.premultiply(q2.setFromEuler(E.set(.3, 0, 0))); if (f.spin > 0) q1.multiply(q2.setFromEuler(E.set(0, 0, f.spin / CFG.stun * 6.283))); }
      u.q.slerp(q1, f.spin > 0 ? 1 : Math.min(1, k * 1.3)); g.quaternion.copy(u.q); u.pulling = f.pull >= 0; }
    /* hands: every held or reaching friend holds the neighbour closest to me */
    const meG = person(0), used = {};
    const link = (id, cell) => { const g = person(id); let par = 0, bd = 1e9; for (const m of s.members) { if (m.who === id) continue; const a = m.cell[0] - cell[0], b = m.cell[1] - cell[1]; if (Math.abs(a) <= 1 && Math.abs(b) <= 1 && Math.abs(a + b) <= 1) { const d = Math.hypot(m.off.x, m.off.z); if (d < bd) { bd = d; par = m.who; } } }
      const P = person(par), A = g.position, B = P.position, mid = new T.Vector3().lerpVectors(A, B, .56), pu = P.userData; used[par] = used[par] || [];
      const side = new T.Vector3(1, 0, 0).applyQuaternion(pu.q), i = side.dot(tv.copy(A).sub(B)) > 0 ? 1 : 0, mine = new T.Vector3(1, 0, 0).applyQuaternion(g.userData.q), j = mine.dot(tv.copy(B).sub(A)) > 0 ? 1 : 0;
      const free = !used[par].includes(i) ? i : !used[par].includes(1 - i) ? 1 - i : -1; if (free >= 0) { used[par].push(free); pu.aim[free] = mid; }
      (used[id] = used[id] || []).push(j); g.userData.aim[j] = free >= 0 ? mid : new T.Vector3().lerpVectors(A, B, .72); if (!used[id].includes(1 - j)) { g.userData.aim[1 - j] = g.userData.aim[j].clone().add(tv.set(.12, .05, .12)); used[id].push(1 - j); } };
    for (const m of s.members) if (m.who) link(m.who, m.cell);
    for (const f of s.friends) if (f.pull >= 0 && !f.held) link(f.id, f.cell);
    for (const m of s.members) posePerson(person(m.who), { open: s.open, t: t + m.who, k });
    const sg = Tg && !(Tg.pull >= 0) ? SIM.sign(s, Tg) : '';
    tip.visible = false;
    s.friends.forEach((f, i) => { const on = !f.held && f.pull < 0;
      if (!f.held) { let sign = 'wave1'; if (f === Tg && on && aids.sign) sign = { far: 'wave1', over: 'wave2', open: 'wide', late: 'cover' }[sg]; if (!aids.sign) sign = ''; if (f.spin > 0) sign = 'cover'; if (!on) sign = ''; posePerson(person(f.id), { open: 1, sign, t: t + i, k }); }
      const cl = column(i, LOOK.friends[i % 6]); cl.visible = on && aids.column; if (cl.visible) { const sc = f === Tg ? 1 : .7;
        /* cut at my own level: its end is exactly as high as I am, so its length is the height gap and the way to its end is the sideways gap */
        const H = me.y - f.p.y, len = LOOK.colCut ? Math.max(.6, Math.min(CFG.colH * 1.6, Math.abs(H) - .8)) : CFG.colH; cl.position.set(f.p.x, f.p.y + (H >= 0 || !LOOK.colCut ? .4 : -.4), f.p.z); cl.scale.set(sc, len / CFG.colH * (H >= 0 || !LOOK.colCut ? 1 : -1), sc);
        const tx = cl.material.map; if (tx) { tx.repeat.y = len / CFG.colH; }
        if (f === Tg && LOOK.colCut) { tip.visible = Math.hypot(me.x - f.p.x, me.z - f.p.z) > 2.2; tip.position.set(f.p.x, me.y, f.p.z); tip.material.color.set(LOOK.friends[i % 6]); } cl.material.opacity = f === Tg ? .9 : .55; } });
    /* signs for the one target */
    const live = Tg && !(Tg.pull >= 0) && s.state === 'fall', g0 = SIM.glide(s), bc = live ? SIM.bestCell(s, Tg.p) : null, bo = bc && SIM.cellOff(bc);
    while (shadows.length < n) { const q = new T.Mesh(shG, shM); shadows.push(q); S.add(q); }
    shadows.forEach((q, i) => { const m = s.members[i]; q.visible = !!(live && aids.column && m); if (q.visible) { q.position.set(g0.x + m.off.x, Tg.p.y - .35, g0.z + m.off.z); q.rotation.y = m.who ? Math.atan2(m.off.x, m.off.z) : 0; const z = .75 + .25 * s.open; q.scale.set(z, 1, 1); } });
    dots[0].visible = !!live && aids.column && Math.hypot(g0.x - Tg.p.x, g0.z - Tg.p.z) < 14; dots[1].visible = dots[0].visible; if (dots[0].visible) { dots[0].position.set(me.x + bo.x * .55, me.y, me.z + bo.z * .55); dots[1].position.set(g0.x + bo.x * .6, Tg.p.y - .3, g0.z + bo.z * .6); }
    const hh = live ? SIM.hoop(s, Tg) : 0; hoop.visible = !!(hh && aids.hoop); if (hoop.visible) { const gone = me.y < Tg.p.y + hh; hoop.position.set(Tg.p.x, Tg.p.y + hh, Tg.p.z); hoop.material.color.set(gone ? LOOK.ok : 0xffffff); }
    for (const r in rings) { const g = rings[r]; g.visible = !!(live && aids.sign && r === sg); if (g.visible) { const was = last === r ? 1 : 1.3; g.userData.z = last === r ? (g.userData.z || 1) + (1 - (g.userData.z || 1)) * k * 2 : was; g.position.set(Tg.p.x, Tg.p.y - .2, Tg.p.z); g.scale.setScalar(r === 'far' || r === 'over' ? 1 : g.userData.z); if (r === 'late') g.rotation.z = t * 2; } } last = live ? sg : '';
    popT += dt; pop.visible = popT < .45; if (pop.visible) { const u = popT / .45; pop.position.copy(popAt); pop.scale.setScalar(popR * (.4 + u)); pop.material.opacity = .9 * (1 - u); }
    /* air */
    puffs.visible = wind.visible = aids.wind;
    if (aids.wind) { let i = 0;
      for (const q of clouds) { q.y += CFG.fallFriend * dt; if (q.fresh || q.y > cam.position.y + 25) { const sd = rnd() < .5 ? -1 : 1, fresh = q.fresh; q.fresh = false; q.s = 2.5 + rnd() * 4; q.y = me.y + (fresh ? -30 - rnd() * 300 : -260 - rnd() * 140); q.x = me.x + sd * (9 + q.s * 5.2 + rnd() * 40); q.z = me.z - 45 + rnd() * 60; }
        /* never in front of the star: thin out anything between the lens and me */
        const pc = SIM.project(c, q, w, h), hide = pc.z < c.dist + 6 && Math.abs(pc.x - w / 2) < w * .5 + q.s * 5.2 * pc.k ? 1 : 0; q.v = (q.v === undefined ? 1 : q.v) + ((1 - hide) - (q.v === undefined ? 1 : q.v)) * SIM.ease(.06, dt);
        for (const p of q.p) { O.position.set(q.x + p[0] * q.s, q.y + p[1] * q.s, q.z + p[2] * q.s); O.scale.set(p[3] * q.s, p[3] * q.s * .62, p[3] * q.s).multiplyScalar(Math.max(.001, q.v)); O.rotation.set(0, 0, 0); O.updateMatrix(); puffs.setMatrixAt(i++, O.matrix); } } puffs.instanceMatrix.needsUpdate = true;
      const many = LOOK.wind[0] + (LOOK.wind[1] - LOOK.wind[0]) * closed;
      lines.forEach((L, j) => { L.y += speed * 1.3 * dt; if (L.y > me.y + 14 || L.y < me.y - 60) { const sd = j & 1 ? 1 : -1; L.y = me.y - 28 - rnd() * 14; L.x = me.x + sd * (4.2 + rnd() * 5); L.z = me.z - 9 + rnd() * 18; } O.position.set(L.x, L.y, L.z); O.scale.set(1, j < many ? 1.5 + closed * 5 : .001, 1); O.updateMatrix(); wind.setMatrixAt(j, O.matrix); }); wind.instanceMatrix.needsUpdate = true; }
    for (const [id, g] of people) { const u = g.userData; if (o.chute > 0) { if (!u.ch) { u.ch = chute(u.color); S.add(u.ch); } u.ch.position.copy(g.position); u.ch.scale.setScalar(.25 + .75 * Math.min(1, o.chute * 1.6)); } else if (u.ch) { S.remove(u.ch); u.ch = null; } }
    R.render(S, cam);
  }
  return { draw, size, reset: () => { for (const g of people.values()) if (g.userData.ch) S.remove(g.userData.ch); reset(); }, R, LOOK,
    pop(p, r) { popT = 0; popAt.set(p.x, p.y, p.z); popR = r; }, jolt() { for (const g of people.values()) g.userData.jolt = 0; } };
}
window.LOOKS = { makeWorld, LOOK };
})();
