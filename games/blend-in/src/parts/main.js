/* blend-in: rendering, input, feel. Rules live in sim.js / game.js. */
(function () {
'use strict';
const T3 = window.THREE, S = window.BlendSim, SP = window.BlendSpots, CFG = S.CFG, A = window.BlendAudio, $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search), TEST = Q.get('test') === '1';
const stage = $('stage'), ov = $('ov'), cx2 = ov.getContext('2d');
const INK = '#3A2E2A';
const stats = { reads: 0, readMs: [], frames: 0, latency: [], pending: 0 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), out3 = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

/* ---------------- layout ---------------- */
let W = 390, VH = 844, TOP = 104, BOT = 164, SH = 576, pr = 1, bodyH = 190, body = null;
let renderer, scene, camera, bodyMesh, bodyMat, setGroup, clickables = [], pieces3d = [];
function layout() {
  const vw = innerWidth, vh = innerHeight;
  const touch = matchMedia('(pointer:coarse)').matches;
  const land = touch && vw > vh; $('land').classList.toggle('on', land); hold('land', land);
  if (land) return false;
  W = Math.min(vw, Math.round(vh * 0.62), 480); VH = vh;
  const small = VH < 740; stage.classList.toggle('small', small);
  TOP = small ? 80 : 104; BOT = small ? 152 : 164; SH = VH - TOP - BOT;
  stage.style.width = W + 'px'; stage.style.height = VH + 'px';
  stage.style.setProperty('--top', TOP + 'px'); stage.style.setProperty('--bot', BOT + 'px');
  pr = Math.min(2, window.devicePixelRatio || 1);
  bodyH = clamp(Math.floor(Math.min(W / CFG.frameW, SH / CFG.frameH)), 120, CFG.bodyHMax); bodyH -= bodyH & 1; while (Math.abs(bodyH * SP.PERIOD / 2 % 1 - .5) < .2) bodyH -= 2;   // even (a symmetric mask), and stripes close to whole pixels
  ov.width = Math.round(W * pr); ov.height = Math.round(VH * pr);
  if (renderer) { renderer.setPixelRatio(pr); renderer.setSize(W, VH, false); }
  body = S.makeBody(bodyH); makeParts();
  return true;
}
const view = { k: 1, tx: 0, ty: 0 };     // stage px = k * base px + t : every camera move is this 2D similarity
function applyCamera(v) {
  const E = { x: SP.EYE.x, y: -SP.EYE.y, d: SP.EYE.d }, s = geo.H * v.k, n = 0.5, f = 20, ox = geo.fx * v.k + v.tx, oy = (geo.fy + TOP) * v.k + v.ty;
  const l = -ox / s - E.x, r = l + W / s, t = oy / s - E.y, b = t - VH / s, q = n / E.d;
  camera.position.set(E.x, E.y, E.d); camera.projectionMatrix.makePerspective(l * q, r * q, t * q, b * q, n, f);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
}
const BASE = { k: 1, tx: 0, ty: 0 };

/* ---------------- set (grey box). World units = H; world (x, -y) = frame (x, y) at the body plane z = 0 ---------------- */
const LIGHT = { amb: 0.66, dir: 0.34 * 1.45, d: new T3.Vector3(0.42, 0.75, 0.62).normalize() };
let sun;
const factor = n => LIGHT.amb + LIGHT.dir * Math.max(0, n.dot(LIGHT.d));
const FRONT = factor(new T3.Vector3(0, 0, 1));
/* albedo such that a face turned to the owner shows exactly the wanted screen colour */
function albedo(c) { const k = new T3.Color(c); k.multiplyScalar(1 / FRONT); return k; }
/* the same colour, d OKLab units lighter (d > 0) or darker: all dressing on a front is made with this, so it never costs score */
function tone(c, d) {
  d = Math.max(-2.9, Math.min(2.9, d)); const h = S.hex(c), l0 = S.lab(h[0], h[1], h[2]); let a = 0, b = 1;
  for (let i = 0; i < 12; i++) { const m = (a + b) / 2, q = h.map(v => d < 0 ? v * (1 - m) : v + (255 - v) * m); if (S.dist(S.lab(q[0], q[1], q[2]), l0) < Math.abs(d)) a = m; else b = m; }
  return 'rgb(' + h.map(v => Math.round(d < 0 ? v * (1 - a) : v + (255 - v) * a)).join(',') + ')';
}
/* where each kind of front stands, and how deep the thing behind it is */
const KIND = { wall: [-.5, 0], glass: [-.5, 0], paper: [-.5, 0], cloth: [-.3, 0], cabinet: [-.32, 0], shelf: [-.36, 0], floor: [-.02, 0], rug: [-.01, 0], fridge: [0, .5], bookH: [0, .42], crate: [0, .42], board: [-.12, .36], towel: [-.05, 0], toybox: [0, .3], bookV: [0, .3], block: [0, .3], quilt: [-.05, 0] };
const VP = [SP.EYE.x, SP.EYE.y];
/* X(x), Y(y): frame coordinates -> canvas px; r = px per H; f = [x0,y0,x1,y1] of the front */
const DRESS = {
  wall(c, k, X, Y, r, f) { c.fillStyle = tone(k, -2.6); for (let j = Math.floor(f[1] / .17); j < f[3] / .17; j++) for (let i = Math.floor(f[0] / .17); i < f[2] / .17; i++) { c.beginPath(); c.ellipse(X((i + (j & 1) * .5) * .17), Y(j * .17), r * .012, r * .022, 0, 0, 7); c.fill(); } },
  glass(c, k, X, Y, r, f) { c.fillStyle = tone(k, 3); for (const [x, w] of [[.18, .10], [.36, .03], [1.22, .13], [1.44, .04]]) { c.beginPath(); c.moveTo(X(x + .4), Y(f[1])); c.lineTo(X(x + w + .4), Y(f[1])); c.lineTo(X(x + w - .1), Y(f[3])); c.lineTo(X(x - .1), Y(f[3])); c.fill(); } },
  floor(c, k, X, Y, r, f) { c.strokeStyle = tone(k, -3.4); c.lineWidth = r * .012; for (let i = -14; i <= 14; i++) { const q = i * .26, a = (f[1] - VP[1]), b = (f[3] - VP[1]); c.beginPath(); c.moveTo(X(VP[0] + q * a), Y(f[1])); c.lineTo(X(VP[0] + q * b), Y(f[3])); c.stroke(); if (i & 1) { const y = f[1] + (f[3] - f[1]) * (.25 + .5 * ((i * 7 & 3) / 3)), m = y - VP[1]; c.beginPath(); c.moveTo(X(VP[0] + q * m), Y(y)); c.lineTo(X(VP[0] + (q + .26) * m), Y(y)); c.stroke(); } } },
  rug(c, k, X, Y, r, f) { const y1 = Math.min(f[3], 2.6); c.strokeStyle = tone(k, 3.2); c.lineWidth = r * .02; for (const q of [.07, .11]) { c.beginPath(); c.moveTo(0, Y(f[1] + q)); c.lineTo(X(f[2]), Y(f[1] + q)); c.stroke(); } c.strokeStyle = tone(k, -3.2); c.lineWidth = r * .016; for (let y = f[1] + .2; y < y1; y += .13) { c.beginPath(); for (let i = Math.floor(f[0] / .11); i * .11 <= f[2]; i++) c.lineTo(X(i * .11), Y(y + (i & 1 ? .035 : 0))); c.stroke(); } },
  shelf(c, k, X, Y, r, f) { c.fillStyle = tone(k, -3); for (let x = Math.floor(f[0] / .34) * .34; x < f[2]; x += .34) c.fillRect(X(x), 0, r * .014, 1e4); c.fillRect(0, Y(f[3] - .05), 1e4, r * .012); },
  cabinet(c, k, X, Y, r, f) { c.strokeStyle = tone(k, -3); c.lineWidth = r * .01; for (let y = Math.floor(f[1] / .21) * .21; y < f[3]; y += .21) { c.beginPath(); for (let x = f[0]; x <= f[2] + .1; x += .1) c.lineTo(X(x), Y(y + .018 * Math.sin(x * 5 + y * 9))); c.stroke(); } },
  board(c, k, X, Y, r, f) { c.fillStyle = tone(k, 3.2); c.fillRect(0, Y(f[1] + .025), 1e4, r * .014); c.fillStyle = tone(k, -3); c.fillRect(0, Y(f[3] - .035), 1e4, r * .035); },
  fridge(c, k, X, Y, r, f) { c.strokeStyle = tone(k, 3.4); c.lineWidth = r * .02; c.beginPath(); c.roundRect(X(f[0] + .05), Y(-.2), r * (f[2] - f[0] - .1), r * 2.62, r * .1); c.stroke(); c.fillStyle = tone(k, -3); c.fillRect(X(f[0]), Y(.28), r * 3, r * .014); },
  bookH(c, k, X, Y, r, f, n) { const h = f[3] - f[1], m = (f[1] + f[3]) / 2; c.fillStyle = tone(k, -3.4); for (const x of [f[0] + .07, f[0] + .11, f[2] - .09]) c.fillRect(X(x), 0, r * .018, 1e4); c.fillStyle = tone(k, 3.6); const w = [.42, .30, .36][n % 3]; c.beginPath(); c.roundRect(X((f[0] + f[2]) / 2 - w / 2), Y(m - Math.min(.05, h * .22)), r * w, r * Math.min(.10, h * .44), r * .02); c.fill(); if (n & 1) { c.fillStyle = tone(k, -2); c.fillRect(X((f[0] + f[2]) / 2 - w * .35), Y(m - .008), r * w * .7, r * .016); } },
  bookV(c, k, X, Y, r, f, n) { const m = (f[0] + f[2]) / 2, w = f[2] - f[0]; c.fillStyle = tone(k, -3.4); for (const y of [f[1] + .07, f[1] + .11, f[3] - .10]) c.fillRect(0, Y(y), 1e4, r * .018); c.fillStyle = tone(k, 3.6); c.beginPath(); c.roundRect(X(m - w * .22), Y(f[1] + .24 + (n % 3) * .05), r * w * .44, r * .30, r * .02); c.fill(); },
  crate(c, k, X, Y, r, f) { c.fillStyle = tone(k, -3.6); for (let y = f[1] + .17; y < f[3]; y += .17) c.fillRect(0, Y(y), 1e4, r * .016); for (const x of [f[0] + .09, f[2] - .10]) { c.fillRect(X(x), 0, r * .012, 1e4); } c.fillStyle = tone(k, -2.5); for (let y = f[1] + .085; y < f[3]; y += .17) for (const x of [f[0] + .045, f[2] - .045]) { c.beginPath(); c.arc(X(x), Y(y), r * .012, 0, 7); c.fill(); } },
  towel(c, k, X, Y, r, f) { const w = f[2] - f[0]; for (let i = 0; i < 4; i++) { c.fillStyle = tone(k, i & 1 ? 1.8 : -1.8); c.beginPath(); c.moveTo(X(f[0] + w * (.12 + i * .22)), 0); c.lineTo(X(f[0] + w * (.20 + i * .22)), 0); c.lineTo(X(f[0] + w * (.24 + i * .22)), 1e4); c.lineTo(X(f[0] + w * (.10 + i * .22)), 1e4); c.fill(); } c.fillStyle = tone(k, 3.6); for (const y of [f[3] - .16, f[3] - .11]) c.fillRect(0, Y(y), 1e4, r * .025); c.fillStyle = tone(k, -3.4); for (let x = f[0]; x < f[2]; x += .03) c.fillRect(X(x), Y(f[3] - .035), r * .01, r * .035); },
  toybox(c, k, X, Y, r, f, n) { const h = f[3] - f[1], m = (f[1] + f[3]) / 2; c.strokeStyle = tone(k, -3.4); c.lineWidth = r * .014; c.beginPath(); c.roundRect(X(f[0] + .035), Y(f[1] + .035), r * (f[2] - f[0] - .07), r * (h - .07), r * .04); c.stroke(); c.fillStyle = tone(k, 3.6); for (const x of [.25, .5, .75]) emblem(c, n + (x === .5 ? 1 : 0), X(f[0] + x * (f[2] - f[0])), Y(m), r * h * .2); },
  block(c, k, X, Y, r, f, n) { const w = f[2] - f[0]; c.strokeStyle = tone(k, -3.4); c.lineWidth = r * .014; const q = Math.min(w, .3); for (let y = f[1]; y < f[3] - .05; y += (f[3] - f[1]) / 3) { c.beginPath(); c.roundRect(X(f[0] + .025), Y(y + .025), r * (w - .05), r * ((f[3] - f[1]) / 3 - .05), r * .03); c.stroke(); c.fillStyle = tone(k, 3.6); emblem(c, n++, X((f[0] + f[2]) / 2), Y(y + (f[3] - f[1]) / 6), r * q * .24); } },
  quilt(c, k, X, Y, r, f, n) { c.strokeStyle = tone(k, 3.6); c.lineWidth = r * .010; c.setLineDash([r * .03, r * .022]); c.strokeRect(X(f[0] + .025), Y(f[1] + .025), r * (f[2] - f[0] - .05), r * (f[3] - f[1] - .05)); c.setLineDash([]); c.strokeStyle = tone(k, -2); c.save(); c.beginPath(); c.rect(X(f[0] + .045), Y(f[1] + .045), r * (f[2] - f[0] - .09), r * (f[3] - f[1] - .09)); c.clip(); c.lineWidth = r * .009; for (let i = -20; i < 20; i++) for (const s of n & 1 ? [1] : [1, -1]) { c.beginPath(); c.moveTo(X(f[0] + i * .12), Y(f[1])); c.lineTo(X(f[0] + i * .12 + s * 2), Y(f[1] + 2)); c.stroke(); } c.restore(); },
  cloth(c, k, X, Y, r, f) { c.strokeStyle = tone(k, -2.2); c.lineWidth = r * .008; for (let v = -3; v < 4; v += .06) { c.beginPath(); c.moveTo(X(v), 0); c.lineTo(X(v), 1e4); c.moveTo(0, Y(v)); c.lineTo(1e4, Y(v)); c.stroke(); } }
};
function emblem(c, n, x, y, r) { c.beginPath(); if (n % 3 === 0) c.arc(x, y, r, 0, 7); else if (n % 3 === 1) for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i & 1 ? r * .5 : r * 1.1; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } else { c.moveTo(x, y - r); c.lineTo(x + r, y + r * .8); c.lineTo(x - r, y + r * .8); } c.closePath(); c.fill(); }
function frontTexture(look, i) {
  const F = look.faces[i], str = SP.STR[F[0]], f = extend(F), w = f[2] - f[0], h = f[3] - f[1], r = Math.min(str ? 400 : 300, 2000 / Math.max(w, h)), c = el('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r);
  const g2 = c.getContext('2d'), X = x => (x - f[0]) * c.width / w, Y = y => (y - f[1]) * c.height / h;
  if (str) { const o = F[6] || 0; for (let n = Math.floor((f[0] - o) / SP.PERIOD * 2); o + n * SP.PERIOD / 2 < f[2]; n++) { g2.fillStyle = str[n & 1 ? 1 : 0]; const a = X(o + n * SP.PERIOD / 2), b = X(o + (n + 1) * SP.PERIOD / 2); g2.fillRect(a, 0, b - a + .5, c.height); } }
  else { g2.fillStyle = F[0]; g2.fillRect(0, 0, c.width, c.height); if (DRESS[F[5]]) DRESS[F[5]](g2, F[0], X, Y, r, f, i); }
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* fronts that touch the frame go on beyond it, for the strip above and for the wider camera moves */
function extend(F) { const e = !KIND[F[5]][1] || F[5] === 'board' || F[5] === 'cabinet'; return [e && F[1] <= 0 ? -1.7 : F[1], e && F[2] <= 0 ? -2.2 : F[2], e && F[3] >= 2.05 ? 3.75 : F[3], e && F[4] >= 2.4 || F[4] > 2.4 ? 3.9 : F[4]]; }
/* frame point seen at (x, y), standing at depth z */
const at = (x, y, z) => { const E = SP.EYE, q = (E.d - z) / E.d; return [E.x + (x - E.x) * q, -(E.y + (y - E.y) * q), z, q]; };
function rounded(w, h, d, r) { const s = new T3.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g3 = new T3.ExtrudeGeometry(s, { depth: Math.max(.001, d - r * .8), bevelEnabled: true, bevelSize: 0, bevelThickness: r * .4, bevelSegments: 2, curveSegments: 6 }); g3.translate(0, 0, -d / 2); return g3; }
const lath = (pts, n) => new T3.LatheGeometry(pts.map(p => new T3.Vector2(p[0], p[1])), n || 28);
const PROP = {                          // sizes in H; each returns [geometry, colour, extra position, rotation] parts
  box: (w, h, d, c) => [[new T3.BoxGeometry(w, h, d), c]],
  slab: (w, h, d, c) => [[new T3.BoxGeometry(w, h, d), c]],
  rbox: (w, h, d, c, tilt) => [[rounded(w, h, d, Math.min(w, h) * .22), c, null, [0, 0, -(tilt || 0)]]],
  ball: (r, c) => [[new T3.SphereGeometry(r, 26, 18), c]],
  cyl: (r, h, c) => [[new T3.CylinderGeometry(r, r, h, 24), c]],
  cone: (a, b, h, c, glow) => [[new T3.CylinderGeometry(a, b, h, 24), c, null, null, glow]],
  bowl: (r, c) => [[lath([[r * .45, -r * .5], [r * .75, -r * .32], [r, r * .28], [r * .92, r * .28], [r * .6, -r * .2], [0, -r * .3]]), c]],
  pot: (r, h, c) => [[lath([[0, -h / 2], [r * .72, -h / 2], [r * .92, h * .30], [r * 1.08, h * .30], [r * 1.08, h / 2], [r * .9, h / 2], [r * .85, h * .3], [0, h * .3]]), c]],
  jar: (r, h, c) => [[lath([[0, -h / 2], [r * .8, -h / 2], [r, -h * .3], [r, h * .12], [r * .55, h * .3], [r * .62, h * .5], [0, h * .5]]), c]],
  torus: (r, c) => [[new T3.TorusGeometry(r, r * .3, 10, 24), c]],
  wheel: (r, c) => [[new T3.CylinderGeometry(r, r, .06, 20), c, null, [Math.PI / 2, 0, 0]], [new T3.CylinderGeometry(r * .4, r * .4, .07, 14), '#F4F1EA', null, [Math.PI / 2, 0, 0]]],
  rod: (r, l, c) => [[new T3.CylinderGeometry(r, r, l, 14), c, null, [0, 0, Math.PI / 2]]],
  peg: () => [[rounded(.035, .085, .03, .008), '#E9C79A']],
  curtain: (w, h, c) => [0, 1, 2, 3].map(i => [new T3.CylinderGeometry(w * .15, w * .17, h, 14), c, [(i - 1.5) * w * .26, 0, (i & 1) * .03], null]),
  frame: (w, h, c, inner) => [[rounded(w, h, .05, .02), c], [new T3.BoxGeometry(w - .07, h - .07, .02), inner, [0, 0, .03]], [new T3.SphereGeometry(Math.min(w, h) * .17, 18, 12), '#6BA25A', [-w * .08, -h * .08, .03], null], [new T3.SphereGeometry(Math.min(w, h) * .09, 18, 12), '#D9483B', [w * .16, h * .12, .03], null]]
};
function mesh(geom, mat, p, cast, id) { const m = new T3.Mesh(geom, mat); m.position.set(p[0], p[1], p[2]); m.castShadow = !!cast; m.receiveShadow = true; m.userData.pat = id || 0; setGroup.add(m); return m; }
const SNACK_GAP = .078;
const snackAt = i => { const s = g.spot.looks[0].snack; return [s[0] + (i - (g.spot.value - 1) / 2) * SNACK_GAP, s[1]]; };
function buildSet(spot) {
  if (setGroup) { scene.remove(setGroup); setGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); }
  setGroup = new T3.Group(); scene.add(setGroup); pieces3d = [];
  const L = spot.looks[0]; scene.background = new T3.Color(L.faces[0][5] === 'cabinet' ? '#8A6A48' : SP.STR[L.faces[0][0]] ? '#fff' : L.faces[0][0]);
  SP.patterns(L, { H: 1, fx: 0, fy: 0 }); // numbers the patterned fronts
  L.faces.forEach((F, i) => {
    const [z, deep] = KIND[F[5]], f = extend(F), jit = F[5] === 'bookH' && F[6] || [0, 0], x0 = f[0] + jit[0], x1 = f[2] + jit[1], p = at((x0 + x1) / 2, (f[1] + f[3]) / 2, z), w = (x1 - x0) * p[3], h = (f[3] - f[1]) * p[3], loose = F[5] === 'towel' || F[5] === 'quilt';
    const m = mesh(new T3.PlaneGeometry(w, h), new T3.MeshLambertMaterial({ map: frontTexture(L, i), color: albedo('#ffffff') }), [p[0], p[1], z + i * .0004], loose, F.id); m.receiveShadow = z < -.25 && !SP.STR[F[0]] && F[2] <= 0 && F[5] !== 'glass';   // no shadow ever falls where the body can fit if (loose) m.material.side = T3.DoubleSide;
    if (deep) mesh(new T3.BoxGeometry(w, h, deep), new T3.MeshLambertMaterial({ color: albedo(F[0]).multiplyScalar(.86) }), [p[0], p[1], z - deep / 2 - .002], true);
    if (F[5] === 'bookH' || F[5] === 'bookV') { const c = new T3.MeshLambertMaterial({ color: albedo('#FFF6E0') }); if (F[5] === 'bookH') mesh(new T3.BoxGeometry(w * .96, h * .8, deep), c, [p[0], p[1], z - deep / 2 - .03], false); }
  });
  for (const P of L.props) {
    const [t, x, y, z, ...a] = P, p = at(x, y, z), G = new T3.Group(); G.position.set(p[0], p[1], z); G.scale.setScalar(p[3]); setGroup.add(G);
    for (const [ge, c, o, r, glow] of PROP[t](...a)) { const m = new T3.Mesh(ge, glow ? new T3.MeshBasicMaterial({ color: c }) : new T3.MeshLambertMaterial({ color: albedo(c), side: T3.DoubleSide })); if (o) m.position.set(...o); if (r) m.rotation.set(...r); m.castShadow = true; m.receiveShadow = true; G.add(m); }
  }
  for (const [x, y, r] of L.blobs || []) { const p = at(x, y, .01), m = mesh(new T3.CircleGeometry(r, 28), new T3.MeshBasicMaterial({ color: '#2A1A10', transparent: true, opacity: .26, depthWrite: false }), [p[0], p[1], .012]); m.scale.y = .2; }   // contact shadows
  // the snack, 0.24 x 0.22 with its plate
  const n = spot.value, sn = SP.SNACKS[spot.snack], [sx, sy] = L.snack, M = c => new T3.MeshLambertMaterial({ color: albedo(c) }), pl = mesh(lath([[0, -.012], [.07, -.012], [.12, .012], [.11, .014], [0, 0]]), M('#F4F1EA'), at(sx, sy + .098, .06).slice(0, 3)); pl.material.side = T3.DoubleSide;
  for (let i = 0; i < n; i++) {
    const p = at(sx + (i - (n - 1) / 2) * SNACK_GAP, sy, .08), G = new T3.Group(); G.position.set(p[0], p[1], .08); setGroup.add(G);
    const put = (ge, c, a, b, d) => { const m = new T3.Mesh(ge, M(c)); m.position.set(a || 0, b || 0, d || 0); m.receiveShadow = true; G.add(m); return m; };
    if (spot.snack === 'candy') { put(new T3.SphereGeometry(.068, 22, 16), sn.color, 0, -.02); for (const s of [-1, 1]) put(new T3.ConeGeometry(.045, .055, 12), '#F7D9DF', s * .085, -.02).rotation.z = s * Math.PI / 2; }
    else if (spot.snack === 'yakgwa') { const y = -.02 - .0 * i; for (let a = 0; a < 6; a++) put(new T3.SphereGeometry(.026, 12, 10), sn.color, (i ? .012 : -.012) + Math.cos(a * 1.047) * .032, y - .02 + Math.sin(a * 1.047) * .032); put(new T3.SphereGeometry(.026, 12, 10), '#8A4E1C', i ? .012 : -.012, y - .02, .016); }
    else { put(new T3.BoxGeometry(.070, .045, .1), '#F3D28B', 0, -.062); put(new T3.BoxGeometry(.070, .022, .1), '#FFF6F0', 0, -.028); put(new T3.BoxGeometry(.070, .045, .1), '#F3D28B', 0, .004); put(new T3.BoxGeometry(.074, .03, .104), sn.color, 0, .040); put(new T3.SphereGeometry(.021, 12, 10), '#D9273F', 0, .073); }
    pieces3d.push(G);
  }
}

/* ---------------- the body: a flat plate, unlit, with its own shader ---------------- */
const U = { a0: { value: null }, a1: { value: null }, a2: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null },
  pa: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] }, pb: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] },
  sp: { value: [new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0)] },
  al: { value: new T3.Vector3(1, 1, 1) }, ra: { value: new T3.Vector3() }, rb: { value: new T3.Vector3() },
  size: { value: new T3.Vector2(158, 190) }, squash: { value: new T3.Vector2(1, 1) }, shear: { value: new T3.Vector2() }, pull: { value: new T3.Vector2() }, grab: { value: new T3.Vector3(0, 0, 45) },
  jelly: { value: new T3.Vector4(0, 0, 0, 0) }, gloss: { value: 0 }, shade: { value: 1 }, puff: { value: 0 } };
const VERT = `attribute vec2 uvb; varying vec2 vP; varying vec2 vU;
uniform vec2 size, squash, shear, pull; uniform vec3 grab; uniform vec4 jelly; uniform float puff;
void main(){ vec2 p=position.xy; vP=p; vU=uvb;
 float L=length(shear); if(L>0.01){ p+=shear*(dot(p,shear)/L)/size.y; }
 vec2 d=p-jelly.xy; float r=length(d)+.001; p+=d/r*sin(r*.075-jelly.w*34.)*jelly.z*smoothstep(0.,30.,r);
 p.x*=1.+puff*exp(-pow((p.y/size.y+.24)*7.,2.));
 vec2 g=p-grab.xy; p+=pull*exp(-dot(g,g)/(2.*grab.z*grab.z));
 p.y=(p.y-size.y*.5)*squash.y+size.y*.5; p.x*=squash.x;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,-p.y,0.,1.); }`;
const FRAG = `precision highp float; varying vec2 vP; varying vec2 vU;
uniform sampler2D a0,a1,a2,b0,b1,b2; uniform vec2 pa[3], pb[3]; uniform vec4 sp[3]; uniform vec2 size; uniform float gloss, shade; uniform vec3 al, ra, rb;
vec2 tl(float r, vec2 per){ return (r>.5? vec2(-vP.y,vP.x) : vP)/per; }   // a pattern put on while lying keeps that direction
vec3 splash(vec3 A, vec3 B, vec4 s){ if(s.z>=1.) return B; vec2 d=vP-s.xy; float an=atan(d.y,d.x);
 float R=s.z*size.y*1.25+ (sin(an*5.+s.w)*9.+sin(an*9.-s.w*2.)*6.+sin(an*17.+s.w*3.)*3.)*min(1.,s.z*3.);
 float r=length(d), aa=1.2; vec3 c=mix(B,A,smoothstep(-aa,aa,r-R)); float rim=smoothstep(12.,0.,abs(r-R+6.)); return r<R? mix(c,vec3(1.),rim*.45):c; }
void main(){ float v=vP.y/size.y+.5; vec3 A,B; vec4 s; float w;
 if(v<.3){A=texture2D(a0,tl(ra.x,pa[0])).rgb;B=texture2D(b0,tl(rb.x,pb[0])).rgb;s=sp[0];w=al.x;}
 else if(v<.7){A=texture2D(a1,tl(ra.y,pa[1])).rgb;B=texture2D(b1,tl(rb.y,pb[1])).rgb;s=sp[1];w=al.y;}
 else {A=texture2D(a2,tl(ra.z,pa[2])).rgb;B=texture2D(b2,tl(rb.z,pb[2])).rgb;s=sp[2];w=al.z;}
 vec3 c=splash(A,B,s);
 if(gloss>0.){ vec2 q=vP/size; float h=smoothstep(.16,.0,length((q-vec2(-.2,-.27))*vec2(1.,1.7)))+.7*smoothstep(.10,.0,length((q-vec2(.22,.05))*vec2(1.6,1.)))+.5*smoothstep(.93,1.,abs(vU.x)); c=mix(c,vec3(1.),clamp(h,0.,1.)*gloss*.65); }
 if(shade>0.){ vec2 n=vec2(vU.x,(vU.y-.5)*2.); float l=clamp(1.-.30*pow(abs(n.x),3.)-.34*pow(clamp(n.y*.5+.5,0.,1.),2.5)+.10*(1.-smoothstep(0.,.5,length(n-vec2(-.35,-.55)))),0.,1.1); c=mix(c,c*l*vec3(1.,.985,.96),shade); }
 gl_FragColor=vec4(c,w); }`;
const texCache = new WeakMap();
function paintTex(p) {
  p = p || S.WHITE; p = p.src || p; let t = texCache.get(p); if (t) return t;
  const d = new Uint8Array(p.nx * p.ny * 4); for (let i = 0; i < p.nx * p.ny; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(p.tile[i * 3 + c]); d[i * 4 + 3] = 255; }
  t = new T3.DataTexture(d, p.nx, p.ny, T3.RGBAFormat); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = t.minFilter = p.kind === 'solid' ? T3.NearestFilter : T3.LinearFilter; t.needsUpdate = true; texCache.set(p, t); return t;
}
const css = p => 'rgb(' + p.rgb.map(Math.round).join(',') + ')';
function paintFill(p, ox, oy) {          // canvas fill for drops and loupe
  if (p.kind === 'solid') return css(p);
  if (!p.cv) { const c = el('canvas'); c.width = p.nx; c.height = p.ny; const g = c.getContext('2d'), im = g.createImageData(p.nx, p.ny); for (let i = 0; i < p.nx * p.ny; i++) { for (let k = 0; k < 3; k++) im.data[i * 4 + k] = p.tile[i * 3 + k]; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); p.cv = c; }
  const f = cx2.createPattern(p.cv, 'repeat'); f.setTransform(new DOMMatrix().translate(ox, oy).scale(p.nx > 1 ? p.px / p.nx : 1, p.ny > 1 ? p.py / p.ny : 1)); return f;
}
function makeBodyMesh() {
  const N = 24, pos = [], uv = [], idx = [];
  for (const v of S.ROWS) for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, p = S.mapUV(u, v, body.W, body.H); pos.push(p[0], p[1], 0); uv.push(u, v); }
  for (let j = 0; j < S.ROWS.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uvb', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (!bodyMat) bodyMat = new T3.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: T3.DoubleSide });
  if (bodyMesh) { scene.remove(bodyMesh); bodyMesh.geometry.dispose(); }
  bodyMesh = new T3.Mesh(g, bodyMat); bodyMesh.renderOrder = 10; bodyMesh.frustumCulled = false; scene.add(bodyMesh); U.size.value.set(body.W, body.H);
}
let partPoly = [];
function makeParts() {
  const cut = [[0, CFG.seam1], [CFG.seam1, CFG.seam2], [CFG.seam2, 1]];
  partPoly = cut.map(([a, b]) => { const vs = [a, ...S.ROWS.filter(v => v > a && v < b), b], p = vs.map(v => S.mapUV(1, v, body.W, body.H)); if (b === 1) for (let i = 1; i < 24; i++) p.push(S.mapUV(1 - i / 12, 1, body.W, body.H)); return p.concat(vs.slice().reverse().map(v => S.mapUV(-1, v, body.W, body.H))); });
}

/* ---------------- reading the background from the real render ---------------- */
let geo = null, curView = null;
function readBackground(spot) {
  const t0 = performance.now(), gl = renderer.getContext(), pw = Math.round(W * pr), ph = Math.round(SH * pr), y0 = Math.round(VH * pr) - Math.round(TOP * pr) - ph;
  const vis = bodyMesh.visible; bodyMesh.visible = false; applyCamera(BASE);
  const grab = () => { const b = new Uint8Array(pw * ph * 4); gl.readPixels(0, y0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  let buf = null;
  for (let tries = 0; tries < 2; tries++) { renderer.setRenderTarget(null); renderer.render(scene, camera); buf = grab(); let any = 0; for (let i = 0; i < buf.length; i += 997 * 4) any |= buf[i] | buf[i + 1] | buf[i + 2]; if (any) break; buf = null; }
  if (!buf) { bodyMesh.visible = vis; $('err').classList.add('on'); hold('err', true); throw new Error('background unreadable'); }
  const pats = SP.patterns(spot.looks[0], geo), pat = new Uint8Array(W * SH), rgb = new Uint8Array(W * SH * 3), X = [], Y = [];
  for (let x = 0; x <= W; x++) X.push(Math.min(pw, Math.round(x * pr))); for (let y = 0; y <= SH; y++) Y.push(Math.min(ph, Math.round(y * pr)));
  const each = (b, fn) => { for (let y = 0; y < SH; y++) for (let x = 0; x < W; x++) fn(y * W + x, x, y, b); };
  if (pr === 1) { for (let y = 0; y < SH; y++) { let i = (ph - 1 - y) * pw * 4, o = y * W * 3; for (let x = 0; x < W; x++, i += 4, o += 3) { rgb[o] = buf[i]; rgb[o + 1] = buf[i + 1]; rgb[o + 2] = buf[i + 2]; } } }
  else each(buf, (k, x, y, b) => { let r = 0, g = 0, l = 0, n = 0; for (let j = Y[y]; j < Y[y + 1]; j++) for (let i = X[x]; i < X[x + 1]; i++) { const o = ((ph - 1 - j) * pw + i) * 4; r += b[o]; g += b[o + 1]; l += b[o + 2]; n++; } rgb[k * 3] = r / n + .5; rgb[k * 3 + 1] = g / n + .5; rgb[k * 3 + 2] = l / n + .5; });
  if (pats.length > 1) {                 // which pixels belong to a patterned face (what a ray from the finger would hit)
    const keep = [], bgc = scene.background, black = new T3.MeshBasicMaterial({ color: 0 }); scene.background = new T3.Color(0);
    const ids = pats.map((_, i) => { const m = new T3.MeshBasicMaterial(); m.color.setRGB(i * 40 / 255, i * 40 / 255, i * 40 / 255, T3.SRGBColorSpace); return m; });
    setGroup.traverse(o => { if (o.isMesh) { keep.push([o, o.material]); o.material = ids[o.userData.pat] && o.userData.pat ? ids[o.userData.pat] : black; } });
    renderer.render(scene, camera); const b = grab(); each(b, (k, x, y) => { const v = b[((ph - 1 - Y[y]) * pw + X[x]) * 4], q = b[((ph - 1 - (Y[y + 1] - 1)) * pw + X[x + 1] - 1) * 4]; if (v && v === q && v % 40 === 0) pat[k] = v / 40; });
    for (const [o, m] of keep) o.material = m; scene.background = bgc; black.dispose(); ids.forEach(m => m.dispose());
  }
  const bg = S.makeBg(W, SH, rgb, pat, pats);
  bodyMesh.visible = vis; applyCamera(view); renderer.render(scene, camera);
  stats.reads++; stats.readMs.push(Math.round(performance.now() - t0)); return bg;
}
let builtFor = null;
function openView(spot) {
  if (builtFor !== spot) { buildSet(spot); builtFor = spot; renderer.shadowMap.needsUpdate = true; }
  geo = SP.geometry(spot.looks[0], W, SH, bodyH);
  const bg = readBackground(spot); curView = { bg, body, geo, solver: S.makeSolver(bg, body, geo, !!spot.turn) }; curView.solver.step(0); return curView;   // its longest single step runs here, not under the first touch
}

/* ---------------- feel state ---------------- */
const fx = { drops: [], rings: [], squash: 0, squashT: 9, splatT: 9, glossT: 9, jellyT: 9, over: { x: 0, y: 0 }, snap: null, vel: { x: 0, y: 0 }, sweep: 9, blinkPart: null, no: 9, fly: null, wink: 9, meter: 0, loupe: null, belly: [], shown: 0, xray: 9, fade: 9, turnT: 9, turnA: 0, turnFrom: 0, taut: 9, tied: false, queued: false, see: 0, puff: 0, eaten: 0, look: { x: 0, y: 0 }, dent: null, flash: 9, grabbed: false };
let glDirty = true, animUntil = 0;
const alive = s => { animUntil = Math.max(animUntil, performance.now() + s * 1000); };
const heldBy = new Set(); function hold(why, on) { on ? heldBy.add(why) : heldBy.delete(why); A.pause(heldBy.has('hidden') || heldBy.has('land') || heldBy.has('pause')); }
let speed = 1, sayT = 0;
function say(t, s) { const e = $('say'); if (t) { e.textContent = t; e.classList.add('on'); sayT = s || 1.2; } else e.classList.remove('on'); }
function setPaints(target, paints, per) { paints.forEach((p, i) => { p = p || S.WHITE; U[target + i].value = paintTex(p); per.value[i].set(p.px, p.py); U['r' + target].value.setComponent(i, p.at ? 1 : 0); }); }

const PASS = ['…아무것도 없네', '조용하네', '집에 나뿐이구나', '아무도 없지, 뭐', '음, 그대로네', '청소나 할까'];
let passN = 0, lastShown = 0;
const g = window.BlendGame.createGame({ spots: SP.SPOTS, view: openView, on: event });
function event(type, d) {
  if (type !== 'pick' && type !== 'print') { glDirty = true; alive(type === 'slide' ? .2 : .6); }
  if (type === 'phase') {
    stage.classList.toggle('off', d === 'gaze' || d === 'caught' || d === 'title' || d === 'done' || d === 'arrive');
    if (d !== 'paint') { ptr = null; fx.loupe = null; fx.fly = null; A.slide(0); }
    if (d === 'arrive') { setPaints('a', [null, null, null], U.pa); setPaints('b', [null, null, null], U.pb); fx.hops = 0; fx.eaten = 0; fx.fade = 0; fx.shown = 0; fx.puff = 0; fx.meter = 0; lastShown = 0; fx.over = { x: 0, y: 0 }; fx.snap = null; fx.turnT = 9; fx.turnA = 0; fx.queued = false; fx.tied = false; fx.see = 0; stage.classList.remove('off'); A.musicOn(true); A.tense(0); }
    if (d === 'gaze') { say(''); A.musicOn(false); A.play('ice'); fx.cue = {}; if (g.knock) A.play('knob'); }
    if (d === 'caught') { A.play('gasp'); say('어? 저게 뭐지?', 1.0); fx.cue = {}; }
    if (d === 'eat') { say(PASS[passN++ % PASS.length], 1.3); A.play('safe'); if (g.score.shown >= CFG.gold) { A.play('gold'); fx.flash = 0; } fx.cue = {}; A.musicOn(true); A.tense(0); }
    if (d === 'paint' && g.fails) { fx.xray = 0; A.musicOn(true); say('뒤는 이랬어요', 1.0); }
    if (d === 'done') { showDone(); A.play('end'); }
    hud();
  }
  if (type === 'pick') { A.play('pick', d.paint.lab ? d.paint.lab[0] : 75); buzz(8); }
  if (type === 'splat') {
    setPaints('a', d.prev, U.pa); setPaints('b', g.paints, U.pb); const [lx, ly] = unrot(d.x - g.pos.x, d.y - g.pos.y);
    for (let i = 0; i < 3; i++) U.sp.value[i].set(lx, ly, d.part === -1 || d.part === i ? 0 : 1, Math.random() * 6);
    fx.splatT = 0; fx.glossT = 0; fx.jellyT = 0; U.jelly.value.set(lx, ly, 0, 0); fx.squashT = 0; fx.squash = 0.10; fx.xray = 9;
    const n = 7 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 130 + Math.random() * 230; fx.drops.push({ x: d.x, y: d.y + TOP, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 3 + Math.random() * 6, t: 0, p: d.paint }); }
    A.play('splat'); buzz(15);
  }
  if (type === 'slide') {
    fx.over = d.over; fx.xray = 9; hud();
    if (d.tied && !fx.tied) { fx.taut = 0; A.play('taut'); buzz(8); if (!event.tied) { event.tied = 1; say('간식에서 이만큼까지만 갈 수 있어요', 2.0); } } fx.tied = d.tied;
  }
  if (type === 'turn') {
    fx.turnFrom = fx.turnA; fx.turnT = 0; fx.xray = 9; fx.snap = { x: d.from.x - d.to.x, y: d.from.y - d.to.y, t: 0, d: CFG.tTurn }; A.play('turn'); buzz(10); fx.look = { x: d.pose ? -1 : 1, y: .6, t: .3 };
  }
  if (type === 'snap') { const ox = d.from.x - d.to.x + fx.over.x, oy = d.from.y - d.to.y + fx.over.y; fx.snap = Math.hypot(ox, oy) > 0.5 ? { x: ox, y: oy, t: 0 } : null; fx.over = { x: 0, y: 0 }; fx.tied = false; A.slide(0); if (fx.snap) A.play('tick'); }
  if (type === 'score') {
    const best = d.kind === 'snap' && g.score.shown >= CFG.gold && lastShown < CFG.gold;
    if (d.kind !== 'splat' && d.crossed || best) { fx.sweep = 0; A.play('snap'); buzz(20); }
    if (d.crossed) { A.play('up'); $('ice').classList.remove('ok'); void $('ice').offsetWidth; }
    lastShown = g.score.shown; hud();
  }
  if (type === 'notyet') { fx.no = 0; fx.blinkPart = { part: d.part, t: 0 }; A.play('no'); $('ices').textContent = '아직 보여요'; clearTimeout(event.n); event.n = setTimeout(hud, 1300); }
  if (type === 'print') { const s = $('steps').children[d - 1]; if (s) s.classList.add('on'); A.play('step', d / g.printsMax); A.tense(d / g.printsMax); if (d === 1 && !event.told) { event.told = 1; say('발소리가 끝나면 주인이 와요', 2.2); } }
  if (type === 'clock') { footprints(g.printsMax); A.tense(0); hud(); }
  if (type === 'reason') hud();
  if (type === 'robbed') { pieces3d[d].visible = false; A.play('robbed'); g.refreshView(); hud(); }
}

/* ---------------- HUD (DOM) ---------------- */
function footprints(n) {
  const s = $('steps'); s.innerHTML = '';
  for (let i = 0; i < n; i++) s.append(el('span', i >= n - 3 ? 'red' : '', `<svg viewBox="0 0 22 26" fill="currentColor" style="transform:rotate(90deg) scaleX(${i % 2 ? 1 : -1})"><ellipse cx="11" cy="9" rx="6" ry="8"/><ellipse cx="12" cy="21.5" rx="4.2" ry="4"/></svg>`));
  s.append(el('span', 'door', '<svg viewBox="0 0 26 30"><path d="M3 29V3q0-2 2-2h16q2 0 2 2v26z" fill="#C98F4E" stroke="#3A2E2A" stroke-width="2.5"/><circle cx="18" cy="16" r="2" fill="#3A2E2A"/></svg>'));
  s.lastChild.style.visibility = 'visible'; s.append(el('b', 'free'));
}
const TOTAL = SP.SPOTS.reduce((a, s) => a + s.value, 0);
(function () {
  for (let i = 0; i < TOTAL; i++) $('cells').append(el('i'));
  footprints(12);
})();
function hud() {
  if (!g.spot) return;
  const p = g.score.shown, ok = p >= CFG.pass, painting = g.phase === 'paint';
  $('ice').className = ok && painting ? 'ok' + (g.lesson && g.lesson.type === 'ice' ? ' call' : '') : ''; $('ices').textContent = ok ? '' : CFG.pass + '%부터';
  $('turn').style.visibility = g.spot.turn ? 'visible' : 'hidden'; $('turn').className = painting && !ok && (g.lesson && g.lesson.type === 'turn' || g.reason && g.reason.turn || g.lesson && g.lesson.to && g.lesson.to.turn) ? 'call' : '';
  $('meter').className = (ok ? 'ok' : '') + (p >= CFG.gold ? ' gold' : '');
  $('eye').innerHTML = ok ? '<path d="M3 10Q12 19 21 10M6 14l-2 3M12 16v3M18 14l2 3" stroke="#3A2E2A" stroke-width="2.6" fill="none" stroke-linecap="round"/>' : '<path d="M2 12Q12 2 22 12Q12 22 2 12z" fill="#fff" stroke="#3A2E2A" stroke-width="2.4"/><circle cx="12" cy="12" r="3.6" fill="#3A2E2A"/>';
  const cells = $('cells').children, shownBelly = g.belly - (g.phase === 'eat' ? g.pieces - fx.eaten : 0); for (let i = 0; i < TOTAL; i++) cells[i].classList.toggle('on', i < shownBelly);
  $('bn').textContent = shownBelly + '/' + TOTAL;
  const sn = SP.SNACKS[g.spot.snack], left = g.phase === 'eat' ? g.pieces - fx.eaten : g.pieces; let h = ''; for (let i = 0; i < g.spot.value; i++) h += `<i class="${i < left ? '' : 'gone'}" style="--c:${sn.color}"></i>`; $('snack').innerHTML = h + ` ${sn.name} ${left}${sn.unit}`;
  const free = painting && !g.clockMax; $('steps').classList.toggle('none', free); $('steps').querySelector('.free').textContent = g.fails ? '주인이 안경을 못 찾고 있어요' : '주인은 아직 멀리 있어요';
  const L = g.reason && painting ? { text: g.reason.text, why: 1 } : painting ? (ptr && ptr.mode === 'scene' && ptr.moved && g.lesson ? { text: '바를 곳에 놓아요' } : g.lesson) : null; $('info').classList.toggle('under', !!L && (!!L.why || VH < 740)); $('hint').classList.toggle('hide', !L); if (L) { $('hint').textContent = L.text; $('hint').classList.toggle('why', !!L.why); }
}
function showDone() {
  $('list').innerHTML = g.results.map(r => { const s = SP.SPOTS.find(q => q.id === r.id); return `<div class="${r.gold ? 'g' : ''}"><span>${s.name}</span><span>${SP.SNACKS[s.snack].name} ${r.pieces}/${r.of}</span><span>${r.shown}%</span></div>`; }).join('') + `<div style="border-top:2px solid #3A2E2A;margin-top:6px"><b>배 ${g.belly}/${TOTAL}</b><span>들킴 ${g.spotted}번 · ${Math.floor(g.time / 60)}분 ${Math.round(g.time % 60)}초</span></div>`;
  $('done').classList.add('on');
}

/* ---------------- input: one finger ---------------- */
let ptr = null;
const local = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const half = () => g.pose ? [body.H / 2, body.W / 2] : [body.W / 2, body.H / 2];
const lift = p => { const c = g.pos, q = half(), on = Math.abs(p.x - c.x) < q[0] + 6 && Math.abs(p.y - TOP - c.y) < q[1] + 6; return on ? CFG.dropLiftOnBody : CFG.dropLift; };
function down(e) {
  const t0 = performance.now(); e.preventDefault(); if (ptr || heldBy.size) return; A.init();
  const p = local(e);
  if (g.hurry()) return;
  if (g.phase === 'gaze') { fx.wink = 0; return; }
  if (g.phase !== 'paint' || p.y < TOP || p.y >= VH - BOT) return;
  const part = g.partAt(p.x, p.y - TOP);
  ptr = { id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false, mode: part >= 0 ? 'body' : 'scene', part, lift: CFG.dropLift };
  try { ov.setPointerCapture(e.pointerId); } catch (_) {}
  fx.fly = null;
  if (ptr.mode === 'scene') { g.pick(p.x, p.y - TOP); fx.loupe = { x: p.x, y: p.y, t: 0, p: g.held, live: true }; fx.dent = { x: p.x, y: p.y, t: 0 }; }
  else { fx.squashT = 0; fx.squash = 0.03; glDirty = true; alive(.6); }
  stats.pending = t0; hud();
}
function move(e) {
  if (!ptr || e.pointerId !== ptr.id) return; const p = local(e), dx = p.x - ptr.x, dy = p.y - ptr.y; ptr.x = p.x; ptr.y = p.y; if (ptr.mode === 'body') alive(0.4);
  if (!ptr.moved && Math.hypot(p.x - ptr.sx, p.y - ptr.sy) > CFG.tapSlop) { ptr.moved = true; if (ptr.mode === 'scene') { fx.loupe = null; A.play('whoosh'); hud(); } else { ptr.gx = p.x - g.pos.x; ptr.gy = p.y - g.pos.y; fx.see = 1; } }
  if (ptr.moved && ptr.mode === 'body') { g.slide(p.x - ptr.gx, p.y - ptr.gy); fx.vel.x = lerp(fx.vel.x, dx, .4); fx.vel.y = lerp(fx.vel.y, dy, .4); glDirty = true; }
}
const dropAt = () => ({ x: ptr.x, y: ptr.y - ptr.lift });
function targetPart() {                  // the part under the drop, or under the finger when the drop is off the body
  const d = dropAt(), a = g.partAt(d.x, d.y - TOP); return a >= 0 ? a : g.partAt(ptr.x, ptr.y - TOP);
}
function flyTo(part) { const c = g.pos, from = ptr && ptr.moved ? dropAt() : { x: ptr.x, y: ptr.y - 40 }; fx.fly = { x0: from.x, y0: from.y, x1: c.x, y1: c.y + TOP, t: 0, part }; alive(.5); }
function up(e, cancelled) {
  if (!ptr || e.pointerId !== ptr.id) return; const q = ptr; if (!cancelled) { const p = local(e); q.x = p.x; q.y = p.y; }
  if (g.phase !== 'paint') { ptr = null; return; }
  if (q.mode === 'scene') {
    if (fx.loupe) fx.loupe.live = false;
    const part = q.moved && !cancelled ? targetPart() : -1;
    if (part >= 0) { const d = dropAt(), c = g.pos, on = g.partAt(d.x, d.y - TOP) >= 0; ptr = null; g.apply(part, on ? d.x : q.x, on ? d.y - TOP : q.y - TOP); }
    else if (g.whole && !cancelled) { flyTo(-1); ptr = null; }
    else { fx.pop = 0; ptr = null; g.lesson = g.lesson; hud(); }
  } else {
    ptr = null;
    if (q.moved) g.slideEnd();
    else if (!cancelled) {
      if (g.held) g.apply(q.part, q.x, q.y - TOP);
      else { fx.jellyT = 0; const c = g.pos; const l = unrot(q.x - c.x, q.y - TOP - c.y); U.jelly.value.set(l[0], l[1], 0, 0); fx.squashT = 0; fx.squash = .06; A.play('wobble'); fx.look = { x: 1, y: -.4, t: 1 }; if (!g.nagged) { g.nagged = g.spot.id; say('색을 먼저 집어요', 1.4); } }
    }
  }
  glDirty = true; alive(1);
}
ov.addEventListener('pointerdown', down); ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', e => up(e)); ov.addEventListener('pointercancel', e => up(e, true));
for (const t of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
const press = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); A.init(); fn(); });
$('ice').addEventListener('pointerdown', e => { e.preventDefault(); if (ptr || heldBy.size) return; A.init(); g.ice(); });
function turn() {                        // a press while it is still turning waits, and turns once more afterwards
  if (g.phase !== 'paint' || !g.spot.turn || heldBy.size || ptr) return;
  if (fx.turnT < CFG.tTurn) { fx.queued = true; return; }
  g.turn();
}
$('turn').addEventListener('pointerdown', e => { e.preventDefault(); A.init(); turn(); });
press('go', () => { $('title').classList.remove('on'); A.play('door'); g.start(); });
press('again', () => { $('done').classList.remove('on'); g.belly = 0; g.spotted = 0; g.results = []; g.time = 0; g.start(); });
press('pause', () => { if (ptr) return; $('paused').classList.add('on'); hold('pause', true); });
press('cont', () => { $('paused').classList.remove('on'); hold('pause', false); });
const save = window.GameMeta.createSave({ key: 'blend-in', version: 1, defaults: { sound: true } }); save.load(); A.setOn(save.data.sound);
window.GameMeta.soundToggle({ button: $('snd'), get: () => save.data.sound, set: v => { save.data.sound = v; save.save(); }, onChange: v => { A.init(); A.setOn(v); } });
document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));

/* ---------------- frame ---------------- */
let last = 0;
function deform(x, y) {                  // same as the vertex shader, for the eyes and outlines
  const sh = U.shear.value, L = Math.hypot(sh.x, sh.y); if (L > .01) { const k = (x * sh.x + y * sh.y) / L / body.H; x += sh.x * k; y += sh.y * k; }
  const p = U.pull.value, gr = U.grab.value, e = Math.exp(-((x - gr.x) ** 2 + (y - gr.y) ** 2) / (2 * gr.z * gr.z)); x += p.x * e; y += p.y * e;
  const q = U.squash.value; return [x * q.x, (y - body.H / 2) * q.y + body.H / 2];
}
/* body frame <-> screen, with the angle shown right now */
function rot(x, y) { const c = Math.cos(fx.turnA), s = Math.sin(fx.turnA); return [x * c - y * s, x * s + y * c]; }
function unrot(x, y) { const c = Math.cos(fx.turnA), s = Math.sin(fx.turnA); return [x * c + y * s, -x * s + y * c]; }
const pose = { x: 0, y: 0, hop: 0, tilt: 0 };   // body centre in base px (stage)
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(.1, (now - last) / 1000 || 0); last = now; if (!g.spot && g.phase !== 'title') return;
  const dt = heldBy.size ? 0 : real * speed;
  const old = g.lesson; if (dt) g.tick(dt); if (g.lesson !== old) hud();
  if (!g.spot) return;
  if (sayT > 0 && (sayT -= dt) <= 0) say('');
  if ((g.phase === 'paint' && !ptr || g.phase === 'caught') && dt) curView.solver.step(5);   // finds the places that fit, a little per frame
  animate(dt); draw();
  if (stats.pending) { stats.latency.push(performance.now() - stats.pending); stats.pending = 0; if (stats.latency.length > 200) stats.latency.shift(); }
  stats.frames++;
}
function animate(dt) {
  for (const k of ['squashT', 'splatT', 'glossT', 'jellyT', 'sweep', 'no', 'wink', 'xray', 'fade', 'flash', 'turnT', 'taut']) fx[k] += dt;
  if (fx.pop !== undefined) fx.pop += dt;
  const c = g.pos, P = g.phase, t = g.t, moving = performance.now() < animUntil || P !== 'paint' || fx.splatT < .6;
  if (moving) glDirty = true;
  pose.x = c.x + fx.over.x; pose.y = c.y + TOP + fx.over.y; pose.hop = 0;
  if (fx.snap) { fx.snap.t += dt; const D = fx.snap.d || .08, k = 1 - out3(fx.snap.t / D); pose.x += fx.snap.x * k; pose.y += fx.snap.y * k; if (fx.snap.t >= D) fx.snap = null; glDirty = true; }
  // turning: 90 degrees, 5 more, and back
  { const to = g.pose * Math.PI / 2, u = fx.turnT / CFG.tTurn, dir = Math.sign(to - fx.turnFrom) || 0;
    if (u < 1) { const e = 1 - Math.pow(1 - u, 2.2); fx.turnA = lerp(fx.turnFrom, to, e) + dir * .087 * e * e; glDirty = true; }
    else { fx.turnA = to + dir * .087 * Math.exp(-(fx.turnT - CFG.tTurn) * 26) * Math.cos((fx.turnT - CFG.tTurn) * 30); if (fx.turnT < .5) glDirty = true; else fx.turnA = to; }
    if (fx.queued && u >= 1) { fx.queued = false; if (g.phase === 'paint') g.turn(); } }
  // squash and jelly
  let sq = fx.squashT < .4 ? fx.squash * Math.exp(-fx.squashT * 9) * Math.cos(fx.squashT * 26) : 0, sx = 1 + sq, sy = 1 - sq * 1.1;
  U.jelly.value.z = fx.jellyT < .32 ? 5.5 * Math.exp(-fx.jellyT * 11) * Math.min(1, fx.jellyT * 60) : 0; U.jelly.value.w = fx.jellyT;
  const sp = out3(fx.splatT / .18); for (let i = 0; i < 3; i++) if (U.sp.value[i].z < 1) U.sp.value[i].z = sp >= .999 ? 1 : Math.max(.03, sp * .97);
  U.gloss.value = fx.glossT < .4 ? Math.pow(1 - fx.glossT / .4, 1.5) : 0;
  // stretch while sliding; velocity fades when the finger rests
  const dragging = ptr && ptr.mode === 'body' && ptr.moved; const f = Math.exp(-dt * 14); fx.vel.x *= f; fx.vel.y *= f; const v = Math.hypot(fx.vel.x, fx.vel.y); if (dragging) A.slide(v); else if (v > .01) { fx.vel.x *= .5; fx.vel.y *= .5; }
  const rub = Math.hypot(fx.over.x, fx.over.y); { const l = unrot(clamp(fx.vel.x * 1.1, -9, 9) + fx.over.x * .8, clamp(fx.vel.y * 1.1, -9, 9) + fx.over.y * .8); U.shear.value.set(l[0], l[1]); } if (v > .05 || rub > .1) glDirty = true;
  if (fx.no < .45) { U.shear.value.x += Math.sin(fx.no * 42) * 16 * (1 - fx.no / .45); pose.x += Math.sin(fx.no * 42) * 5 * (1 - fx.no / .45); glDirty = true; }
  // see-through: while sliding; white parts stay a little so while a place is being looked for; and once after being seen
  { const x = P === 'paint' && fx.xray < CFG.tXray ? (fx.xray < .75 ? .2 : lerp(.2, 1, (fx.xray - .75) / .25)) : 1, looking = P === 'paint' && g.slid && !g.whole, now3 = [0, 1, 2].map(i => Math.min(x, P !== 'paint' ? 1 : dragging ? (g.paints[i] ? CFG.dragAlpha : CFG.dragAlphaBare) : looking && !g.paints[i] ? CFG.restAlphaBare : 1));
    now3.forEach((a, i) => { const o = U.al.value.getComponent(i), v2 = P !== 'paint' || fx.xray < CFG.tXray ? a : Math.abs(a - o) < .02 ? a : lerp(o, a, 1 - Math.exp(-dt * 26)); if (v2 !== o) { U.al.value.setComponent(i, v2); glDirty = true; } }); }
  if (fx.xray < 1.1) glDirty = true;
  U.pull.value.set(0, 0); U.shade.value = 0; U.puff.value = 0;
  // camera: always k * base + t
  let k = 1, fxx = c.x, fyy = c.y + TOP, tx = 0, ty = 0; const mid = TOP + SH / 2, midV = VH / 2;
  const aim = (kk, X, Y) => { k = kk; tx = X - kk * fxx; ty = Y - kk * fyy; };
  if (P === 'arrive') {
    const h = seg(t, 0, .92), z = ease(seg(t, .25, 1.05)); aim(lerp(.62, 1, z), lerp(W / 2 + (fxx - W / 2) * .62, fxx, z), lerp(mid, fyy, z));
    const n = 3, q = h * n, i = Math.floor(q), a = q - i; pose.x = lerp(-150, fxx, h); pose.hop = h < 1 ? Math.sin(a * Math.PI) * 70 : 0; if (h < 1 && i !== fx.hops - 1) { fx.hops = i + 1; A.play('hop'); }
    if (h < 1) { sy = 1 + Math.sin(a * Math.PI) * .10 - .05; sx = 2 - sy; } else { if (fx.hops !== 99) { fx.hops = 99; A.play('slap'); buzz(12); fx.squash = .16; fx.squashT = 0; fx.jellyT = 0; U.jelly.value.set(0, 0, 0, 0); } }
    U.shade.value = 1 - seg(t, .92, 1.1);
  }
  if (P === 'gaze') {
    const u = g.knock ? t - CFG.tKnock : t, cue = fx.cue, once = (n, at, fn) => { if (u >= at && !cue[n]) { cue[n] = 1; fn(); } };
    const Z = () => { const m = lerp(fyy, midV, .35); return [1.12, lerp(fxx, W / 2, .6), m]; };
    if (g.again) { once('d', .02, () => A.play('door')); once('h', .45, () => { A.play('heart'); buzz([20, 120, 20]); }); const z = ease(seg(u, .1, .6)), e = Z(); aim(lerp(1, e[0], z), lerp(fxx, e[1], z), lerp(fyy, e[2], z)); }
    else {
      if (g.glance) {                      // 97% and up: the look never stops
        once('d', .25, () => A.play('door')); once('s', .5, () => A.play('step', .9)); once('s2', .8, () => A.play('step', .9)); once('s3', 1.1, () => A.play('step', .8)); once('s4', 1.4, () => A.play('step', .7)); once('s5', 1.65, () => A.play('step', .6));
        const a = ease(seg(u, .2, .45)) * (1 - ease(seg(u, 1.6, 2))), pan = Math.cos(seg(u, .35, 1.75) * Math.PI) * 40 * a, k0 = lerp(1, .84, a); aim(k0, lerp(fxx, W / 2 + (fxx - W / 2) * .84, a) + pan, lerp(fyy, mid + (fyy - mid) * .84, a));
      } else {
      once('q', 1.3, () => say('흐음…', 1.0)); once('d', .3, () => A.play('door')); once('s', .62, () => A.play('step', .9)); once('s2', .9, () => A.play('step', 1)); once('h', 1.25, () => { A.play('heart'); buzz([20, 120, 20]); }); once('h2', 1.95, () => A.play('heart'));
      const a = ease(seg(u, .3, .5)), b = ease(seg(u, .95, 1.35)), e = Z(), pan = Math.sin(seg(u, .3, 1.15) * Math.PI * 2) * 34 * (1 - b), k0 = lerp(1, .84, a);
      aim(lerp(k0, e[0], b), lerp(lerp(fxx, W / 2 + (fxx - W / 2) * .84, a) + pan, e[1], b), lerp(lerp(fyy, mid + (fyy - mid) * .84, a), e[2], b));
      }
    }
  }
  if (P === 'caught') {
    const cue = fx.cue, once = (n, at, fn) => { if (t >= at && !cue[n]) { cue[n] = 1; fn(); } }, part = g.reason.part, py = g.whole ? .1 * body.H : [-.36, 0, .33][part] * body.H;
    const zi = out3(seg(t, 0, .22)), zo = ease(seg(t, 1.1, 1.36)), z = zi * (1 - zo); aim(lerp(1.0, 1.36, z), lerp(fxx, W / 2, z), lerp(fyy, VH * .42, z));
    once('p', .4, () => { A.play('stretch'); }); once('b', 1.12, () => { A.play('boing'); buzz(40); fx.squash = .2; fx.squashT = 0; fx.jellyT = 0; U.jelly.value.set(0, py, 0, 0); }); once('o', 1.3, () => { if (!g.loses) say('안경… 안경…', 1); }); once('g', 1.75, () => { say(['안경… 안경…', '돋보기… 돋보기…', '쌍안경이 어딨더라…'][Math.min(2, g.fails - 1)], .5); });
    const pl = t < 1.12 ? ease(seg(t, .42, 1.08)) : 0; U.grab.value.set(g.pose ? 0 : body.W * .16, py, 36); { const l = unrot(body.W * .24 * pl, body.H * .46 * pl); U.pull.value.set(l[0], l[1]); } fx.hand = pl;
  }
  if (P === 'eat') {
    const z = out3(seg(t, 0, .3)); aim(lerp(g.glance ? 1 : 1.12, 1, z), g.glance ? fxx : lerp(lerp(fxx, W / 2, .6), fxx, z), g.glance ? fyy : lerp(lerp(fyy, midV, .35), fyy, z)); U.shade.value = seg(t, .12, .22);
    if (t > .12 && !fx.cue.pop) { fx.cue.pop = 1; if (g.pose) { fx.turnFrom = fx.turnA; fx.turnT = 0; g.pose = 0; } setPaints('b', [null, null, null], U.pb); setPaints('a', [null, null, null], U.pa); for (const s of U.sp.value) s.z = 1; fx.squash = -.22; fx.squashT = 0; A.play('hop'); }
    pose.hop = t < .5 ? Math.sin(seg(t, .12, .5) * Math.PI) * 26 : 0;
    const n = g.pieces, gap = n > 1 ? .42 : 0; for (let i = 0; i < n; i++) { const at = .45 + i * gap; if (t >= at && !fx.cue['f' + i]) { fx.cue['f' + i] = 1; pieces3d[i].visible = false; } if (t >= at + .2 && !fx.cue['e' + i]) { fx.cue['e' + i] = 1; fx.eaten++; fx.puffT = 0; fx.squash = .1; fx.squashT = 0; A.play('bite', g.spot.snack); buzz(10); fx.belly.push({ t: 0, i: g.belly - n + i }); } }
    fx.puffT = (fx.puffT === undefined ? 9 : fx.puffT + dt); U.puff.value = .16 * Math.min(1, fx.eaten) * (1 + .5 * Math.sin(fx.puffT * 26) * Math.exp(-fx.puffT * 5)); sy *= 1; if (t > 1.8) stage.classList.remove('x');
  }
  if (P !== 'gaze' && P !== 'caught' && P !== 'eat' && P !== 'arrive') { k = 1; tx = ty = 0; }
  view.k = k; view.tx = tx; view.ty = ty; U.squash.value.set(sx, sy);
  // the drop that flies by itself
  if (fx.fly) { fx.fly.t += dt; if (fx.fly.t >= .16) { const q = fx.fly; fx.fly = null; g.apply(q.part, q.x1, q.y1 - TOP); } }
  if (ptr && ptr.mode === 'scene' && ptr.moved) ptr.lift = lerp(ptr.lift, lift(ptr), 1 - Math.exp(-dt * 22));
  // meter
  const tgt = g.score.value; fx.meter = Math.abs(tgt - fx.meter) < .3 ? tgt : lerp(fx.meter, tgt, 1 - Math.exp(-dt * 26)); $('fill').style.transform = `scaleX(${fx.meter / 100})`; const near = fx.meter === tgt; $('pct').textContent = (near ? g.score.shown : Math.floor(fx.meter)) + '%';
  placeBody(pose.x, pose.y - pose.hop, fx.turnA);
}

function placeBody(x, y, a) { bodyMesh.position.set((x - geo.fx) / geo.H, -(y - TOP - geo.fy) / geo.H, 0); bodyMesh.rotation.z = -a; bodyMesh.scale.setScalar(1 / geo.H); }

/* ---------------- 2D overlay ---------------- */
const c2 = cx2;
function toScreen(x, y) { return [view.k * x + view.tx, view.k * y + view.ty]; }
function path(poly) { c2.beginPath(); poly.forEach((p, i) => { const q = deform(p[0], p[1]); i ? c2.lineTo(q[0], q[1]) : c2.moveTo(q[0], q[1]); }); c2.closePath(); }
function inBody(fn) { c2.save(); c2.translate(...toScreen(pose.x, pose.y - pose.hop)); c2.scale(view.k, view.k); c2.rotate(fx.turnA); fn(); c2.restore(); }
function teardrop(x, y, r, p, wob) {
  c2.save(); c2.translate(x, y); c2.scale(1 + wob, 1 - wob); c2.beginPath(); c2.moveTo(0, -r * 1.55); c2.bezierCurveTo(r * .55, -r * .8, r, -r * .3, r, r * .12); c2.arc(0, r * .12, r, 0, Math.PI); c2.bezierCurveTo(-r, -r * .3, -r * .55, -r * .8, 0, -r * 1.55); c2.closePath();
  c2.lineWidth = 7; c2.strokeStyle = '#fff'; c2.stroke(); c2.fillStyle = paintFill(p, 0, 0); c2.fill(); c2.lineWidth = 2.5; c2.strokeStyle = INK; c2.stroke();
  c2.fillStyle = 'rgba(255,255,255,.75)'; c2.beginPath(); c2.ellipse(-r * .38, -r * .1, r * .16, r * .3, .4, 0, 7); c2.fill(); c2.restore();
}
function hand(x, y, press, a) {          // teaching hand; the finger tip is at x,y
  c2.save(); c2.globalAlpha = a; c2.translate(x, y); c2.rotate(-.35); c2.scale(1 - press * .08, 1 - press * .08); c2.lineJoin = 'round'; c2.beginPath();
  c2.moveTo(-9, 8); c2.arc(0, 8, 9, Math.PI, 0); c2.lineTo(9, 38); c2.quadraticCurveTo(28, 34, 34, 44); c2.quadraticCurveTo(40, 74, 24, 88); c2.lineTo(-8, 88); c2.quadraticCurveTo(-20, 74, -27, 58); c2.quadraticCurveTo(-26, 46, -9, 54); c2.closePath();
  c2.lineWidth = 9; c2.strokeStyle = 'rgba(255,255,255,.95)'; c2.stroke(); c2.fillStyle = '#FFE3CF'; c2.fill(); c2.lineWidth = 3; c2.strokeStyle = INK; c2.stroke(); c2.beginPath(); for (const q of [13, 22]) { c2.moveTo(q, 46); c2.lineTo(q, 58); } c2.stroke(); c2.restore();
}
function ring(x, y, r, a, col) { c2.save(); c2.globalAlpha = a; c2.lineWidth = 6; c2.strokeStyle = '#fff'; c2.beginPath(); c2.arc(x, y, r, 0, 7); c2.stroke(); c2.lineWidth = 3; c2.strokeStyle = col || INK; c2.stroke(); c2.restore(); }
function arrow(x, y, ang, s, a) { c2.save(); c2.globalAlpha = a; c2.translate(x, y); c2.rotate(ang); c2.scale(s, s); c2.beginPath(); c2.moveTo(-18, -8); c2.lineTo(2, -8); c2.lineTo(2, -20); c2.lineTo(24, 0); c2.lineTo(2, 20); c2.lineTo(2, 8); c2.lineTo(-18, 8); c2.closePath(); c2.lineJoin = 'round'; c2.lineWidth = 8; c2.strokeStyle = '#fff'; c2.stroke(); c2.fillStyle = '#E0402E'; c2.fill(); c2.lineWidth = 2.5; c2.strokeStyle = INK; c2.stroke(); c2.restore(); }
function glove(x, y, ang, pinch, len) {  // the owner's hand: yellow rubber glove, pink knitted sleeve; the pinch is at x,y
  c2.save(); c2.translate(x, y); c2.rotate(ang); c2.lineWidth = 4; c2.strokeStyle = INK; c2.lineJoin = c2.lineCap = 'round';
  c2.fillStyle = '#F0A3B0'; c2.beginPath(); c2.roundRect(-46, 150, 92, len || 500, 18); c2.fill(); c2.stroke(); c2.lineWidth = 2; c2.beginPath(); for (let i = -30; i < 40; i += 15) { c2.moveTo(i, 156); c2.lineTo(i, 186); } c2.stroke(); c2.lineWidth = 4;
  c2.fillStyle = '#F7CF3F'; c2.beginPath(); c2.moveTo(-40, 158); c2.quadraticCurveTo(-62, 100, -46, 62); c2.quadraticCurveTo(-40, 26, -8 - pinch * 14, 2); c2.quadraticCurveTo(2 - pinch * 14, -6, 5 - pinch * 14, 6); c2.quadraticCurveTo(-8, 34, -4, 54); c2.quadraticCurveTo(10, 28, 6 + pinch * 14, 6); c2.quadraticCurveTo(12 + pinch * 14, -8, 24 + pinch * 14, 4); c2.quadraticCurveTo(52, 34, 58, 70); c2.quadraticCurveTo(62, 116, 42, 158); c2.closePath(); c2.fill(); c2.stroke();
  c2.fillStyle = 'rgba(255,255,255,.5)'; c2.beginPath(); c2.ellipse(-36, 88, 6, 20, .2, 0, 7); c2.fill(); c2.restore();
}
function eyes() {
  const P = g.phase, t = g.t, now = performance.now() / 1000; let mode = 'open', lx = Math.sin(now * .9) * 2.4, ly = Math.cos(now * .7) * 1.2;
  if (ptr) { const d = Math.hypot(ptr.x - pose.x, ptr.y - pose.y) || 1; lx = (ptr.x - pose.x) / d * 4; ly = (ptr.y - pose.y) / d * 4; if (ptr.mode === 'body') mode = 'squeeze'; }
  if (fx.look.t > 0) { fx.look.t -= .016; lx = fx.look.x * 4; ly = fx.look.y * 4; }
  if (now % 3.4 < .13 || fx.splatT < .16) mode = 'shut';
  [lx, ly] = unrot(lx, ly); if (fx.turnT < .34) { const q = fx.turnFrom - g.pose * Math.PI / 2, k = 5 * (1 - fx.turnT / .34); lx += q * k * .3; ly -= Math.abs(q) * k * .5; }
  let a = 1;
  if (P === 'gaze') { mode = 'shut'; a = 1 - seg(t, 0, .18); if (fx.wink < .5) { mode = 'wink'; a = Math.sin(fx.wink / .5 * Math.PI); } }
  if (P === 'caught') mode = t < 1.9 ? 'wide' : 'open';
  if (P === 'eat') mode = t > .2 ? 'happy' : 'open';
  if (a <= 0) return;
  c2.save(); c2.globalAlpha = a; const R = body.H * .047;
  for (const s of [-1, 1]) {
    const [x, y] = deform(s * body.W * .15, -body.H * .27); c2.save(); c2.translate(x, y); c2.lineCap = 'round';
    if (mode === 'shut' || mode === 'happy' || mode === 'wink' && s < 0) { c2.lineWidth = 3.4; c2.strokeStyle = INK; c2.beginPath(); mode === 'happy' ? c2.arc(0, 4, R * .8, Math.PI * 1.1, Math.PI * 1.9) : c2.arc(0, -3, R * .8, Math.PI * .15, Math.PI * .85); c2.stroke(); }
    else { const r = mode === 'wide' ? R * 1.45 : R, h = mode === 'squeeze' ? .72 : 1; c2.fillStyle = '#fff'; c2.strokeStyle = INK; c2.lineWidth = 2.4; c2.beginPath(); c2.ellipse(0, 0, r, r * h, 0, 0, 7); c2.fill(); c2.stroke(); c2.fillStyle = INK; c2.beginPath(); c2.arc(mode === 'wide' ? 0 : lx, mode === 'wide' ? 0 : ly * h, r * (mode === 'wide' ? .28 : .5), 0, 7); c2.fill(); }
    c2.restore();
  }
  if (U.shade.value > .5) { c2.fillStyle = 'rgba(240,130,130,.5)'; for (const s of [-1, 1]) { const [x, y] = deform(s * body.W * .30, -body.H * .19); c2.beginPath(); c2.ellipse(x, y, 13, 8, 0, 0, 7); c2.fill(); } c2.strokeStyle = INK; c2.lineWidth = 3; const [mx, my] = deform(0, -body.H * .19), ch = P === 'eat' && fx.puffT < .3; c2.beginPath(); ch ? c2.ellipse(mx, my, 7, 6 + Math.sin(t * 40) * 4, 0, 0, 7) : c2.arc(mx, my - 5, 7, .3, 2.84); c2.stroke(); }
  c2.restore();
}
function draw() {
  if (glDirty) { applyCamera(view); renderer.render(scene, camera); glDirty = performance.now() < animUntil; }
  c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, ov.width, ov.height); c2.setTransform(pr, 0, 0, pr, 0, 0);
  const now = performance.now() / 1000, P = g.phase, t = g.t, C = g.pos, bob = Math.sin(now * 5) * .5 + .5;
  strand(now);
  if (P === 'paint' && g.fails >= CFG.freeFails && g.score.shown < CFG.pass && !(ptr && ptr.mode === 'scene')) ghost(now);
  // guide lines on the body: only while they mean something
  if (P === 'paint' && !g.whole) {
    const carrying = ptr && ptr.mode === 'scene' && ptr.moved, target = carrying ? targetPart() : -1, holding = g.held && (!ptr || ptr.mode === 'body') && g.score.shown < CFG.pass;
    inBody(() => {
      if (carrying || holding || ptr && ptr.mode === 'body' && ptr.moved || g.paints.some(p => !p)) { c2.setLineDash([5, 6]); c2.lineWidth = 2; for (const s of [CFG.seam1, CFG.seam2]) { const a = S.mapUV(-1, s, body.W, body.H), b = S.mapUV(1, s, body.W, body.H); c2.strokeStyle = 'rgba(255,255,255,.8)'; c2.lineDashOffset = 0; c2.beginPath(); c2.moveTo(a[0] + 4, a[1]); c2.lineTo(b[0] - 4, b[1]); c2.stroke(); c2.strokeStyle = 'rgba(58,46,42,.7)'; c2.lineDashOffset = 5.5; c2.stroke(); } c2.setLineDash([]);
        if (ptr && ptr.mode === 'body' && ptr.moved) for (const s of [CFG.seam1, CFG.seam2]) for (const q of [-1, 1]) { const x = q * (body.W / 2 + 4), y = (s - .5) * body.H; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + q * 13, y); c2.lineWidth = 6; c2.strokeStyle = 'rgba(255,255,255,.9)'; c2.stroke(); c2.lineWidth = 2.5; c2.strokeStyle = INK; c2.stroke(); } }   // part ends, to hold against the things beside the body
      if (holding || carrying && target < 0) for (const q of partPoly) { path(q); c2.lineWidth = 3; c2.strokeStyle = `rgba(255,255,255,${.35 + bob * .5})`; c2.stroke(); }
      if (target >= 0) { path(partPoly[target]); c2.lineWidth = 9; c2.strokeStyle = '#fff'; c2.stroke(); c2.lineWidth = 4; c2.strokeStyle = INK; c2.stroke(); }
    });
  }
  const R = g.reason;
  if (R && (P === 'caught' && t < 1.2 || P === 'paint')) inBody(() => { path(R.whole ? S.ROWS.map(v => S.mapUV(1, v, body.W, body.H)).concat(S.ROWS.slice().reverse().map(v => S.mapUV(-1, v, body.W, body.H))) : partPoly[R.part]); c2.setLineDash([9, 7]); c2.lineDashOffset = -now * 24; c2.lineWidth = 6; c2.strokeStyle = 'rgba(255,255,255,.9)'; c2.stroke(); c2.lineWidth = 3.5; c2.strokeStyle = '#E0402E'; c2.stroke(); });
  if (fx.blinkPart) { const b = fx.blinkPart; b.t += .016; if (b.t > .8) fx.blinkPart = null; else if (Math.floor(b.t / .2) % 2 === 0) inBody(() => { for (const q of b.part < 0 ? partPoly : [partPoly[b.part]]) { path(q); c2.fillStyle = 'rgba(224,64,46,.35)'; c2.fill(); c2.lineWidth = 4; c2.strokeStyle = '#E0402E'; c2.stroke(); } }); }
  if (fx.sweep < .42) {                  // "딱": a light runs along the borders that have just joined up
    const u = fx.sweep / .42; inBody(() => {
      const X = lerp(-body.W * .95, body.W * .95, ease(u)), line = (y) => { const gr = c2.createLinearGradient(X - 70, 0, X + 70, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.strokeStyle = gr; c2.lineWidth = 5; c2.beginPath(); c2.moveTo(X - 70, y); c2.lineTo(X + 70, y); c2.stroke(); };
      if (g.paints[0] !== g.paints[1]) line((CFG.seam1 - .5) * body.H); if (g.paints[1] !== g.paints[2]) line((CFG.seam2 - .5) * body.H);
      path(S.ROWS.map(v => S.mapUV(1, v, body.W, body.H)).concat(S.ROWS.slice().reverse().map(v => S.mapUV(-1, v, body.W, body.H)))); const gr = c2.createLinearGradient(X - 60, -60, X + 60, 60); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.strokeStyle = gr; c2.lineWidth = 3; c2.stroke(); });
  }
  inBody(eyes);
  // splash droplets
  for (const d of fx.drops) { d.t += .016 * speed; d.vy += 900 * .016 * speed; d.x += d.vx * .016 * speed; d.y += d.vy * .016 * speed; const a = 1 - d.t / .5; if (a > 0) { c2.globalAlpha = Math.min(1, a * 2); c2.fillStyle = css(d.p.kind === 'solid' ? d.p : { rgb: [d.p.tile[0], d.p.tile[1], d.p.tile[2]] }); c2.beginPath(); c2.arc(d.x, d.y, d.r * (.5 + a * .5), 0, 7); c2.fill(); c2.globalAlpha = 1; } } fx.drops = fx.drops.filter(d => d.t < .5);
  if (fx.dent) { const d = fx.dent; d.t += .016; const q = d.t / .28; if (q >= 1) fx.dent = null; else { const r = 22 * (.6 + q * .7); const gr = c2.createRadialGradient(d.x, d.y, 0, d.x, d.y, r); gr.addColorStop(0, `rgba(0,0,0,${.30 * (1 - q)})`); gr.addColorStop(.75, `rgba(0,0,0,${.10 * (1 - q)})`); gr.addColorStop(.86, `rgba(255,255,255,${.75 * (1 - q)})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gr; c2.beginPath(); c2.arc(d.x, d.y, r, 0, 7); c2.fill(); } }
  if (fx.loupe) { const l = fx.loupe; if (!l.live) l.t2 = (l.t2 || 0) + .016; l.t += .016; if (l.t2 > .22) fx.loupe = null; else {
    const s = Math.min(1, l.t / .07) * (1 + .18 * Math.sin(Math.min(1, l.t / .16) * Math.PI)) * (l.t2 ? 1 - l.t2 / .22 : 1), side = l.y - 78 < TOP + 40, x = clamp(side ? l.x + (l.x < W / 2 ? 80 : -80) : l.x, 42, W - 42), y = side ? Math.max(TOP + 44, l.y) : l.y - 78;
    c2.save(); c2.translate(x, y); c2.scale(s, s); c2.beginPath(); c2.arc(0, 0, 36, 0, 7); c2.fillStyle = paintFill(l.p, 0, 0); c2.fill(); c2.lineWidth = 8; c2.strokeStyle = '#fff'; c2.stroke(); c2.lineWidth = 3; c2.strokeStyle = INK; c2.beginPath(); c2.arc(0, 0, 40, 0, 7); c2.stroke(); c2.restore(); } }
  if (ptr && ptr.mode === 'scene' && ptr.moved && g.held) { const d = dropAt(); teardrop(d.x, d.y, 19, g.held, Math.sin(now * 22) * .06); }
  if (fx.fly) { const q = fx.fly, u = q.t / .16; teardrop(lerp(q.x0, q.x1, u), lerp(q.y0, q.y1, u) - Math.sin(u * Math.PI) * 40, 19, g.held, -.12); }
  if (P === 'paint' && g.held && !g.whole && !fx.fly && !(ptr && ptr.mode === 'scene')) { const e = Math.min(1, (fx.pop || 1) / .15); teardrop(pose.x, Math.max(TOP + 34, pose.y - half()[1] - 24 - bob * 5), 17 * e, g.held, bob * .05); }
  if (P === 'paint') guide(now, bob, C, R);
  if (fx.belly.length) { const cells = $('cells').children, sr = stage.getBoundingClientRect(); for (const b of fx.belly) { b.t += .016 * speed; const u = Math.min(1, b.t / .34), r = cells[b.i].getBoundingClientRect(), x = lerp(pose.x, r.left - sr.left + 7, ease(u)), y = lerp(pose.y - body.H * .2, r.top - sr.top + 9, u * u); c2.fillStyle = SP.SNACKS[g.spot.snack].color; c2.strokeStyle = INK; c2.lineWidth = 2; if (u >= 1 && !b.done) { b.done = 1; cells[b.i].classList.add('pop'); hud(); } } fx.belly = fx.belly.filter(b => !b.done); for (const b of fx.belly) { const u = b.t / .34, r = cells[b.i].getBoundingClientRect(); c2.beginPath(); c2.arc(lerp(pose.x, r.left - sr.left + 7, ease(u)), lerp(pose.y - body.H * .2, TOP + 14, u), 9, 0, 7); c2.fill(); c2.stroke(); } }
  if (P === 'eat') snackFly(t);
  if (P === 'gaze') gazeFx(t); if (P === 'caught') caughtFx(t);
  if (fx.flash < .7) { const u = fx.flash / .7; c2.strokeStyle = `rgba(255,205,70,${1 - u})`; c2.lineWidth = 26 * (1 - u) + 6; c2.strokeRect(0, 0, W, VH); c2.font = '900 54px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 10; c2.strokeStyle = `rgba(58,46,42,${1 - u})`; c2.fillStyle = `rgba(255,215,106,${1 - u})`; c2.strokeText('감쪽!', W / 2, VH * .80 - u * 30); c2.fillText('감쪽!', W / 2, VH * .80 - u * 30); }
  if (fx.fade < .25) { c2.fillStyle = `rgba(36,28,26,${1 - fx.fade / .25})`; c2.fillRect(0, 0, W, VH); }
}
function guide(now, bob, C, R) {
  if (ptr || fx.fly) return;
  if (R) {
    if (R.ring) { const x = R.ring.x, y = R.ring.y + TOP; ring(x, y, 20 + bob * 6, 1, '#E0402E'); ring(x, y, 8, .9, '#E0402E'); }
    if (R.arrow) arrows(R.arrow, bob); return;
  }
  const L = g.lesson, u = (now * .55) % 1, a = Math.min(1, u * 8, (1 - u) * 8); if (!L) return;
  const partAtScreen = p => rot(body.W * .2, [-.33, 0, .36][p] * body.H);
  if (L.type === 'poke') { const q = SP.project(geo, ...(g.spot.looks[0].teachAt || g.spot.looks[0].start)), x = q[0], y = q[1] + TOP, d = Math.abs(Math.sin(now * 3.2)); hand(x, y + d * 14, 1 - d, 1); if (d < .35) ring(x, y, 26 * (1 - d), .9 - d * 2, '#fff'); }
  if (L.type === 'drag') {
    const key = [g.spot.id, L.part, C.x, C.y, g.pose].join(); if (guide.key !== key) { guide.key = key; guide.from = S.ringFor(curView.bg, body, g.pose, C.x, C.y, L.part, geo); guide.p = guide.from && S.pickAt(curView.bg, guide.from.x, guide.from.y); } if (!guide.from) return;
    const x = guide.from.x, y = guide.from.y + TOP, o = partAtScreen(L.part), q = [C.x + o[0], C.y + TOP + o[1]], m = ease(seg(u, .2, .75)), hx = lerp(x, q[0], m), hy = lerp(y, q[1], m);
    if (u > .14 && u < .8) teardrop(hx, hy - 34, 15, guide.p, 0); else if (u <= .14) ring(x, y, 24, .9, '#fff'); hand(hx, hy, u < .8 ? 1 : 0, a);
  }
  if (L.type === 'tapPart') { let b = g.paints.findIndex(p => !p); if (b < 0) b = 1; const o = partAtScreen(b), d = Math.abs(Math.sin(now * 3.2)); hand(C.x + o[0], C.y + TOP + o[1] + d * 14, 1 - d, 1); }
  if (L.type === 'slide' && L.to && !L.to.turn) { const m = ease(seg(u, .2, .75)), l = Math.hypot(L.to.x, L.to.y) || 1, q = Math.max(46, l) / l; arrows(L.to, bob); hand(C.x + 26 + L.to.x * q * m, C.y + TOP + 12 + L.to.y * q * m, 1, a); }
}
/* the mochi strand between the snack and the body: slack when near, thin and straight at its end */
function strand(now) {
  const P = g.phase; if (P !== 'paint' && !(P === 'gaze' && g.t < .22)) return;
  const s = [geo.snack.x, geo.snack.y + TOP], back = P === 'gaze' ? out3(g.t / .2) : 0, d = Math.hypot(pose.x - s[0], pose.y - s[1]); if (d < 24) return;
  const q = clamp(d / geo.R, 0, 1), e0 = Math.min(17, d * .3) / d, a = [lerp(s[0] + (pose.x - s[0]) * e0, pose.x, back), lerp(s[1] + (pose.y - s[1]) * e0, pose.y, back)], shake = fx.taut < .5 ? Math.sin(fx.taut * 90) * 5 * (1 - fx.taut / .5) : 0, sag = (1 - q) * (1 - back) * 46, nx = -(pose.y - s[1]) / d, ny = (pose.x - s[0]) / d, mx = (a[0] + pose.x) / 2 + nx * shake, my = (a[1] + pose.y) / 2 + sag + ny * shake, w = lerp(12, 4.5, q);
  c2.save(); c2.beginPath(); c2.rect(0, TOP, W, SH); c2.clip(); c2.beginPath(); c2.rect(0, 0, W, VH); c2.save(); c2.translate(...toScreen(pose.x, pose.y - pose.hop)); c2.rotate(fx.turnA); outline().forEach((p, i) => { const z = deform(p[0], p[1]); i ? c2.lineTo(z[0], z[1]) : c2.moveTo(z[0], z[1]); }); c2.closePath(); c2.restore(); c2.clip('evenodd');
  c2.lineCap = 'round'; c2.beginPath(); c2.moveTo(a[0], a[1]); c2.quadraticCurveTo(mx, my, pose.x, pose.y); c2.lineWidth = w + 4; c2.strokeStyle = INK; c2.stroke(); c2.lineWidth = w; c2.strokeStyle = fx.tied ? '#FFD9D2' : '#FFFBF2'; c2.stroke(); c2.beginPath(); c2.arc(a[0], a[1], w * .7, 0, 7); c2.lineWidth = 2; c2.strokeStyle = INK; c2.fillStyle = '#FFFBF2'; if (!back) { c2.fill(); c2.stroke(); } c2.restore();
}
const outline = () => S.ROWS.map(v => S.mapUV(1, v, body.W, body.H)).concat(S.ROWS.slice().reverse().map(v => S.mapUV(-1, v, body.W, body.H)));
/* after two misses in a row one fitting place is shown as a dotted body */
function ghost(now) {
  const f = g.reason && g.reason.target || curView.solver.places && curView.solver.nearest(g.pose, g.pos.x, g.pos.y); if (!f || Math.hypot(f.x - g.pos.x, f.y - g.pos.y) < 4 && f.pose === g.pose) return;
  c2.save(); c2.translate(f.x, f.y + TOP); c2.rotate(f.pose * Math.PI / 2); c2.beginPath(); outline().forEach((p, i) => i ? c2.lineTo(p[0], p[1]) : c2.moveTo(p[0], p[1])); c2.closePath(); for (const s of [CFG.seam1, CFG.seam2]) { const a = S.mapUV(-1, s, body.W, body.H), b = S.mapUV(1, s, body.W, body.H); c2.moveTo(a[0], a[1]); c2.lineTo(b[0], b[1]); }
  c2.lineWidth = 6; c2.strokeStyle = 'rgba(58,46,42,.55)'; c2.stroke(); c2.setLineDash([10, 8]); c2.lineDashOffset = -now * 18; c2.lineWidth = 3.5; c2.strokeStyle = '#fff'; c2.stroke(); c2.restore();
}
function arrows(d, bob) { const C = g.pos, y = C.y + TOP, h = half(); if (Math.abs(d.y) > 4) { const s = Math.sign(d.y), out = h[0] + 26 < Math.min(C.x, W - C.x) - 16 ? h[0] + 26 : h[0] - 24; for (const q of [-1, 1]) arrow(C.x + q * out, y + s * bob * 10, s * Math.PI / 2, .85, 1); } if (Math.abs(d.x) > 4) { const s = Math.sign(d.x), low = y + h[1] + 26 > TOP + SH - 24; arrow(C.x + s * bob * 10, low ? y - h[1] - 24 : y + h[1] + 24, s < 0 ? Math.PI : 0, .85, 1); } }
function snackFly(t) {
  const n = g.pieces, gap = n > 1 ? .42 : 0; for (let i = 0; i < n; i++) { const u = seg(t, .45 + i * gap, .65 + i * gap); if (u <= 0 || u >= 1) continue; const p = SP.project(geo, ...snackAt(i)), x = lerp(p[0], pose.x, u), y = lerp(p[1] + TOP, pose.y - body.H * .2, u) - Math.sin(u * Math.PI) * 40; c2.fillStyle = SP.SNACKS[g.spot.snack].color; c2.strokeStyle = INK; c2.lineWidth = 3; c2.beginPath(); c2.arc(x, y, 16, 0, 7); c2.fill(); c2.stroke(); }
}
function gazeFx(t) {
  const u = g.knock ? t - CFG.tKnock : t, gr = c2.createRadialGradient(W / 2, VH * .47, W * .35, W / 2, VH * .47, VH * .62), a = out3(t / .3); gr.addColorStop(0, 'rgba(20,14,12,0)'); gr.addColorStop(1, `rgba(20,14,12,${.85 * a})`); c2.fillStyle = gr; c2.fillRect(0, 0, W, VH);
  const lid = q => { if (q <= 0) return; const h = VH * .5 * q; c2.fillStyle = '#1b1311'; c2.beginPath(); c2.moveTo(0, 0); c2.lineTo(W, 0); c2.lineTo(W, h * .8); c2.quadraticCurveTo(W / 2, h * 1.35, 0, h * .8); c2.fill(); c2.beginPath(); c2.moveTo(0, VH); c2.lineTo(W, VH); c2.lineTo(W, VH - h * .8); c2.quadraticCurveTo(W / 2, VH - h * 1.35, 0, VH - h * .8); c2.fill(); };
  if (g.glance) { lid(1 - seg(u, .1, .4)); lid(seg(u, 1.8, 2) * .3); return; }
  const b = g.again ? .75 : 1.5; lid(Math.sin(seg(u, b, b + .2) * Math.PI)); lid(1.0 * (1 - seg(u, g.again ? 0 : .28, g.again ? .25 : .55)) * (u > (g.again ? 0 : .12) ? 1 : 0) * (u < .28 && !g.again ? seg(u, .12, .28) : 1));
  if (u < 0) { c2.fillStyle = '#fff'; c2.font = '900 30px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 8; c2.strokeStyle = INK; const x = W / 2 + Math.sin(t * 60) * 3; c2.strokeText('철컥…', x, TOP + 60); c2.fillText('철컥…', x, TOP + 60); }
  const q = g.again ? .7 : 1.45; if (u > q) { const s = Math.min(1, (u - q) / .12); c2.save(); c2.translate(W / 2, TOP + 128); c2.scale(s, s); c2.rotate(Math.sin(u * 6) * .1); c2.font = '900 70px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 12; c2.lineJoin = 'round'; c2.strokeStyle = INK; c2.strokeText('?', 0, 20); c2.fillStyle = '#fff'; c2.fillText('?', 0, 20); c2.restore(); }
}
function caughtFx(t) {
  const gr = U.grab.value, pl = fx.hand || 0;
  if (t > .15 && t < 1.55) { const [x, y] = rot(gr.x + U.pull.value.x, gr.y + U.pull.value.y), s = toScreen(pose.x + x, pose.y + y), inn = out3(seg(t, .15, .42)), o = ease(seg(t, 1.12, 1.5)); glove(s[0] + (o * 40), s[1] + (1 - inn) * 420 + o * 460, -.18, t < .42 || t > 1.12 ? .7 : 0); }
  if (g.loses && t > 1.1) { const i = g.robbed ? g.pieces : g.pieces - 1, p = SP.project(geo, ...snackAt(i)), s = toScreen(p[0], p[1] + TOP), u = ease(seg(t, 1.1, 1.35)), o = ease(seg(t, 1.45, 1.8)), d = (1 - u + o) * 320; if (g.robbed && o < 1) { c2.fillStyle = SP.SNACKS[g.spot.snack].color; c2.strokeStyle = INK; c2.lineWidth = 3; c2.beginPath(); c2.arc(s[0] + d, s[1] - d * .2, 17, 0, 7); c2.fill(); c2.stroke(); } if (o < 1) glove(s[0] + d, s[1] - d * .2, -1.75, g.robbed ? .3 : .8, 300); }
  if (t < .3) { c2.fillStyle = `rgba(255,255,255,${.5 * (1 - t / .3)})`; c2.fillRect(0, 0, W, VH); }
}

/* ---------------- start ---------------- */
function initGL() {
  renderer = new T3.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T3.SRGBColorSpace; renderer.toneMapping = T3.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  scene = new T3.Scene(); camera = new T3.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  scene.add(new T3.AmbientLight(0xffffff, LIGHT.amb * Math.PI)); sun = new T3.DirectionalLight(0xffffff, LIGHT.dir * Math.PI); sun.position.copy(LIGHT.d).multiplyScalar(20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.position.x += 1; sun.position.y -= 1.1; sun.target.position.set(1, -1.1, 0); scene.add(sun.target); const q = sun.shadow.camera; q.left = -2.6; q.right = 2.6; q.top = 3; q.bottom = -3; q.near = 1; q.far = 45; sun.shadow.bias = -.0008; sun.shadow.normalBias = .012; sun.shadow.radius = 5; scene.add(sun);
  $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); hold('gl', true); }); $('gl').addEventListener('webglcontextrestored', () => { hold('gl', false); builtFor = null; if (g.spot) g.refreshView(); glDirty = true; });
}
function relayout() {
  const old = geo; if (!layout()) return; makeBodyMesh(); A.slide(0); ptr = null; fx.fly = null;
  const spot = g.spot || SP.SPOTS[0]; if (g.spot) { const n = SP.geometry(spot.looks[0], W, SH, bodyH), r = n.H / old.H; g.pos = { x: Math.round(n.fx + (g.pos.x - old.fx) * r), y: Math.round(n.fy + (g.pos.y - old.fy) * r) }; g.refreshView(); } else openView(spot);
  setPaints('b', g.paints, U.pb); glDirty = true; alive(.3); if (!g.spot) titleShot();
}
function titleShot() { pose.x = geo.start.x; pose.y = geo.start.y + TOP; fx.turnA = 0; U.shade.value = 1; U.al.value.set(1, 1, 1); placeBody(pose.x, pose.y, 0); view.k = .8; view.tx = W * .1; view.ty = VH * .1; applyCamera(view); renderer.render(scene, camera); c2.setTransform(pr, 0, 0, pr, 0, 0); c2.clearRect(0, 0, W, VH); g.phase = 'title'; inBody(eyes); }
layout(); body = body || S.makeBody(bodyH); makeParts();
try { initGL(); renderer.setPixelRatio(pr); renderer.setSize(W, VH, false); makeBodyMesh(); setPaints('a', [null, null, null], U.pa); setPaints('b', [null, null, null], U.pb); openView(SP.SPOTS[0]); titleShot(); } catch (e) { console.error(e); $('err').classList.add('on'); return; }
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 120); });
requestAnimationFrame(frame);

if (TEST) window.__test = {
  g, S, SP, CFG, stats, fx, audio: A, body: () => body, geo: () => geo, view, get layout() { return { W, VH, TOP, BOT, SH, pr, bodyH }; },
  speed: v => { speed = v; }, get ptr() { return ptr; }, U,
  goto(id, skip) { $('title').classList.remove('on'); $('done').classList.remove('on'); g.goto(SP.SPOTS.findIndex(s => s.id === id)); if (skip) { g.t = 99; g.tick(0); hud(); } },
  state: () => ({ phase: g.phase, spot: g.spot && g.spot.id, shown: g.score.shown, value: g.score.value, parts: g.score.parts, pos: g.pos, pose: g.pose, held: !!g.held, paints: g.paints.map(p => p && p.kind), pieces: g.pieces, fails: g.fails, belly: g.belly, lesson: g.lesson && g.lesson.type, reason: g.reason, clock: g.clock, prints: g.prints}),
  /* where the listed answer stands and what one would paint there (tests only) */
  answer() { const [p, x, y] = g.spot.looks[0].answer[0], q = SP.project(geo, x, y), s = curView.solver; let b = null; for (let i = -2; i <= 2; i++) { const X = Math.round(q[0]) + i, Y = Math.round(q[1]), r = s.best(p, X, Y, 'fine'); if (!b || r.v > b.v + (i ? .5 : 0)) b = { v: r.v, x: X, y: Y, pose: p, paints: r.pick.map(k => s.pal[k].paint) }; } return b; },
  setPaint(paints, pos, pz) { g.paints = paints.map(p => p && S.stamp(p, pz || 0)); if (pos) g.pos = { x: pos.x, y: pos.y }; g.pose = pz || 0; g.held = null; g.reason = null; fx.turnA = g.pose * Math.PI / 2; fx.turnT = 9; setPaints('a', g.paints, U.pa); setPaints('b', g.paints, U.pb); for (const s of U.sp.value) s.z = 1; fx.splatT = fx.glossT = fx.jellyT = fx.squashT = 9; fx.xray = 9; g.score = S.measure(curView.bg, body, g.paints, g.pose, g.pos.x, g.pos.y); g.lesson = null; hud(); glDirty = true; alive(.2); },
  exportBg() { const b = curView.bg, enc = a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }; return { id: g.spot.id, w: b.w, h: b.h, bodyH, rgb: enc(b.rgb), pat: enc(b.pat), patterns: b.patterns }; },
  /* the frozen screen read back from the canvas: same formula, but the body colour comes from the real frame */
  readScreen() {
    const gl = renderer.getContext(), pw = Math.round(W * pr), ph = Math.round(SH * pr), y0 = Math.round(VH * pr) - Math.round(TOP * pr) - ph, b = new Uint8Array(pw * ph * 4), keep = Object.assign({}, view);
    placeBody(g.pos.x, g.pos.y + TOP, g.pose * Math.PI / 2); U.squash.value.set(1, 1); U.shear.value.set(0, 0); U.pull.value.set(0, 0); U.jelly.value.z = 0; U.shade.value = U.gloss.value = 0; U.al.value.set(1, 1, 1); applyCamera(BASE); renderer.render(scene, camera); gl.readPixels(0, y0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); applyCamera(keep);
    const B = curView.bg, c = body.cells[g.pose].fine, q = [0, 0, 0]; let s = 0;
    for (let i = 0; i < c.n; i++) { const x = g.pos.x + c.x[i], y = g.pos.y + c.y[i]; let r = 0, gg = 0, bb = 0, n = 0; for (let yy = Math.round(y * pr); yy < Math.round((y + 1) * pr); yy++) for (let xx = Math.round(x * pr); xx < Math.round((x + 1) * pr); xx++) { const o = ((ph - 1 - yy) * pw + xx) * 4; r += b[o]; gg += b[o + 1]; bb += b[o + 2]; n++; } S.lab(r / n, gg / n, bb / n, q); const o = (y * B.w + x) * 3; s += S.cellScore(Math.hypot(q[0] - B.lab[o], q[1] - B.lab[o + 1], q[2] - B.lab[o + 2])); }
    glDirty = true; return s / c.n * 100;
  }
};
})();
