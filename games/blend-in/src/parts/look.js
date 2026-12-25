/* blend-in: LOOK. Everything the art side may replace lives here: colours, stripes, what each kind of face looks like, props, light, snacks, icons, voices.
 * GREY BOX: simple clay shapes. Rules for whoever changes it (test/validate.js checks them on the real render):
 *   - the colour of a face is the colour the body soaks up: keep the hex of design.md, dress a face only with tone(c, d), |d| <= 2.9
 *   - PROPS are 3D pieces: keep them, their labels and their shadows out of the places where the body fits or nearly fits (y < 0 is always free) */
(function (root) {
'use strict';
const S = root.BlendSim || require('./sim.js');
const INK = '#3A2E2A', PERIOD = 0.36;
/* ---------- colours per room, by the names design.md uses ---------- */
const PAL = [
  { 민트: '#6FDAC1', 버터: '#F2C95C', 선반: '#5A4636', 타일: '#A2C7EA', 조리대: '#B88144', 바닥: '#61805A', 유리병: '#C3433E', 버터통: '#F2C95C', 냄비: '#3F5B9C', 국자: '#F16A6F', 틀: '#7A5A44', 다홍: '#D9483B', 연두: '#97C84A', 남색: '#3B4F82', 도마: '#E2AA48', 꽃병: '#DB87AB', 접시: '#F8B7B6', 쌀통: '#913A5E', 벽: '#B0C1F0', 빨강: '#C4453F', 초록: '#5E9A50' },
  { 벽: '#9DC0E3', 스탠드: '#5A4636', 분홍: '#E79AB3', 크림: '#F0CF85', 초록: '#6BA25A', 빨강: '#C4453F', 파랑: '#3F5B9C', 유리창: '#90F2F2', 마루: '#B88144', 깔개: '#61805A', 액자: '#8C395D', 나무: '#826449' },
  { 벽: '#9CC6E6', 선반: '#5A4636', 마루: '#97734A', 빨강: '#B5354A', 노랑: '#F0B714', 파랑: '#3F5B9C', 나무: '#C79765', 초록: '#74A34E', 분홍: '#EA99B9', 상자: '#DF5B2A' },
  { 선반: '#653F17', 장판: '#B88752', 깔개: '#62835F', 화분: '#196443', 어두운_벽: '#393C5C', 남색: '#1B4EA8', 노랑: '#E3AC38', 초록상자: '#527A16', 장롱: '#6B4A3A', 보라: '#8F53B3', 밝은_빛: '#9A93B4', 문갑: '#8E3A5C', 액자: '#D8B65A', 천_바탕: '#937F77', 청록: '#149C91' },
  { 밤_벽: '#47285C', 선반: '#334332', 상: '#7B4831', 분홍천: '#D69CB6', 빨강: '#C4453F', 남색: '#375486', 노랑: '#E0A435', 보라: '#8E59A6', 청록: '#2E968E', 꽃병: '#7FC3AF', 선물: '#FAD43A' }
];
/* stripes: the first colour begins at the origin; axis y = horizontal lines */
const STR = { A: { c: ['#E9BBC2', '#4B77AC'] }, B: { c: ['#E9DF91', '#A85567'] }, C: { c: ['#E9DF91', '#AB4A65'] }, D: { c: ['#D9D2B1', '#5B9C79'], axis: 'y' }, F: { c: ['#E4CCB4', '#3D7AC1'] } };

/* ---------- light: a face turned to the owner always shows exactly its colour ---------- */
const LIGHT = { amb: 0.66, dir: 0.34 * 1.45, d: [0.42, 0.75, 0.62] };

/* ---------- kinds of faces: where they stand (z), how deep the thing behind them is, who dresses them ---------- */
const KIND = {
  wall: [-.5, 0], tile: [-.5, 0], paper: [-.5, 0], glass: [-.5, 0], light: [-.45, 0, 'none'], shelf: [-.36, 0], cabinet: [-.32, 0], cloth: [-.3, 0], board: [-.12, .2], frame: [-.1, 0],
  counter: [-.04, 0], floor: [-.03, 0], rug: [-.02, 0], table: [-.01, 0, 'board'], towel: [-.005, 0, 'towel', 1], quilt: [-.005, 0, 'quilt', 1], garment: [-.005, 0, 'towel', 1],
  fridge: [0, 0], ladle: [0, 0, 'jar'], jar: [0, 0], pot: [0, 0, 'jar'], bottle: [0, 0, 'jar'], plank: [0, 0], door: [0, 0], drawer: [0, .3], tub: [0, .3], bookH: [0, .3], bookV: [0, .2], block: [0, .3], box: [0, .3], crate: [0, .3], cushion: [0, .3], chair: [0, .3],
  front: [.04, .1, 'jar']
};
/* the same colour, d OKLab units lighter (d > 0) or darker */
function tone(c, d) {
  d = Math.max(-2.9, Math.min(2.9, d)); const h = S.hex(c), l0 = S.lab(h[0], h[1], h[2]); let a = 0, b = 1;
  for (let i = 0; i < 12; i++) { const m = (a + b) / 2, q = h.map(v => d < 0 ? v * (1 - m) : v + (255 - v) * m); if (S.dist(S.lab(q[0], q[1], q[2]), l0) < Math.abs(d)) a = m; else b = m; }
  return 'rgb(' + h.map(v => Math.round(d < 0 ? v * (1 - a) : v + (255 - v) * a)).join(',') + ')';
}
const VP = [1.025, .35];
function emblem(c, n, x, y, r) { c.beginPath(); if (n % 3 === 0) c.arc(x, y, r, 0, 7); else if (n % 3 === 1) for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i & 1 ? r * .5 : r * 1.1; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } else { c.moveTo(x, y - r); c.lineTo(x + r, y + r * .8); c.lineTo(x - r, y + r * .8); } c.closePath(); c.fill(); }
const panel = (c, k, X, Y, r, f, g, d) => { c.strokeStyle = tone(k, d); c.lineWidth = r * .014; c.beginPath(); c.roundRect(X(f[0] + g), Y(f[1] + g), r * (f[2] - f[0] - g * 2), r * (f[3] - f[1] - g * 2), r * .03); c.stroke(); };
const rows = (c, k, X, Y, r, f, step, d) => { c.fillStyle = tone(k, d); for (let y = f[1] + step; y < f[3] - .02; y += step) c.fillRect(0, Y(y), 1e4, r * .012); };
/* c = 2D context, k = colour, X(x) Y(y) = frame -> canvas px, r = px per H, f = [x0,y0,x1,y1], n = number of the face */
const DRESS = {
  none() {},
  wall(c, k, X, Y, r, f) { c.fillStyle = tone(k, -2.2); for (let j = Math.floor(f[1] / .17); j < f[3] / .17; j++) for (let i = Math.floor(f[0] / .17); i < f[2] / .17; i++) { c.beginPath(); c.ellipse(X((i + (j & 1) * .5) * .17), Y(j * .17), r * .010, r * .018, 0, 0, 7); c.fill(); } },
  tile(c, k, X, Y, r, f) { c.fillStyle = tone(k, -2.4); for (let x = Math.floor(f[0] / .23) * .23; x < f[2]; x += .23) c.fillRect(X(x), 0, r * .010, 1e4); for (let y = f[3]; y > f[1]; y -= .23) c.fillRect(0, Y(y), 1e4, r * .010); },
  glass(c, k, X, Y, r, f) { c.fillStyle = tone(k, 2.9); for (const [x, w] of [[.18, .10], [.36, .03], [1.22, .13], [1.44, .04]]) { c.beginPath(); c.moveTo(X(x + .4), Y(f[1])); c.lineTo(X(x + w + .4), Y(f[1])); c.lineTo(X(x + w - .1), Y(f[3])); c.lineTo(X(x - .1), Y(f[3])); c.fill(); } },
  floor(c, k, X, Y, r, f) { c.strokeStyle = tone(k, -2.9); c.lineWidth = r * .010; for (let i = -14; i <= 14; i++) { const q = i * .26, a = f[1] - VP[1], b = f[3] - VP[1]; c.beginPath(); c.moveTo(X(VP[0] + q * a), Y(f[1])); c.lineTo(X(VP[0] + q * b), Y(f[3])); c.stroke(); } },
  counter(c, k, X, Y, r, f) { c.fillStyle = tone(k, 2.6); c.fillRect(0, Y(f[1] + .03), 1e4, r * .014); rows(c, k, X, Y, r, [0, f[1] + .1, 0, f[3]], .2, -1.8); },
  rug(c, k, X, Y, r, f) { const y1 = Math.min(f[3], 2.9); c.strokeStyle = tone(k, 2.8); c.lineWidth = r * .016; for (const q of [.05, .09]) { c.beginPath(); c.moveTo(0, Y(f[1] + q)); c.lineTo(1e4, Y(f[1] + q)); c.stroke(); } c.strokeStyle = tone(k, -2.6); c.lineWidth = r * .014; for (let y = f[1] + .17; y < y1; y += .13) { c.beginPath(); for (let i = Math.floor(f[0] / .11); i * .11 <= f[2]; i++) c.lineTo(X(i * .11), Y(y + (i & 1 ? .03 : 0))); c.stroke(); } },
  shelf(c, k, X, Y, r, f) { c.fillStyle = tone(k, -2.9); for (let x = Math.floor(f[0] / .34) * .34; x < f[2]; x += .34) c.fillRect(X(x), 0, r * .012, 1e4); c.fillStyle = tone(k, 2.9); c.fillRect(0, Y(f[3] - .035), 1e4, r * .012); },
  cabinet(c, k, X, Y, r, f) { c.strokeStyle = tone(k, -2.4); c.lineWidth = r * .008; for (let y = Math.floor(f[1] / .21) * .21; y < f[3]; y += .21) { c.beginPath(); for (let x = f[0]; x <= f[2] + .1; x += .1) c.lineTo(X(x), Y(y + .018 * Math.sin(x * 5 + y * 9))); c.stroke(); } },
  board(c, k, X, Y, r, f) { c.fillStyle = tone(k, 2.9); c.fillRect(0, Y(f[1] + .015), 1e4, r * .012); c.fillStyle = tone(k, -2.9); c.fillRect(0, Y(f[3] - .02), 1e4, r * .02); },
  frame(c, k, X, Y, r, f) { panel(c, k, X, Y, r, f, .04, 2.9); panel(c, k, X, Y, r, f, .07, -2.9); },
  fridge(c, k, X, Y, r, f) { c.fillStyle = tone(k, -2.6); c.fillRect(0, Y(f[3] - .02), 1e4, r * .02); },
  door(c, k, X, Y, r, f) { panel(c, k, X, Y, r, f, .04, -2.9); panel(c, k, X, Y, r, f, .055, 2.6); c.fillStyle = tone(k, -2.9); const left = (f[0] + f[2]) / 2 < 1.02; c.beginPath(); c.arc(X(left ? f[2] - .085 : f[0] + .085), Y((f[1] + f[3]) / 2), r * .022, 0, 7); c.fill(); },
  drawer(c, k, X, Y, r, f) { panel(c, k, X, Y, r, f, .012, -2.8); c.strokeStyle = tone(k, 2.9); c.lineWidth = r * .02; c.lineCap = 'round'; const m = (f[0] + f[2]) / 2, y = (f[1] + f[3]) / 2; c.beginPath(); c.moveTo(X(m - .09), Y(y)); c.quadraticCurveTo(X(m), Y(y + .05), X(m + .09), Y(y)); c.stroke(); },
  tub(c, k, X, Y, r, f) { const h = f[3] - f[1]; c.fillStyle = tone(k, 2.9); c.fillRect(0, Y(f[1] + .02), 1e4, r * .016); c.fillStyle = tone(k, -2.6); c.fillRect(0, Y(f[1] + Math.min(.08, h * .3)), 1e4, r * .012); c.fillRect(0, Y(f[3] - .015), 1e4, r * .015); c.fillStyle = tone(k, 2); c.fillRect(X(f[0] + .06), Y(f[1] + h * .4), r * .03, r * h * .4); },
  bookH(c, k, X, Y, r, f, n) { const h = f[3] - f[1], m = (f[1] + f[3]) / 2; c.fillStyle = tone(k, -2.9); for (const x of [f[0] + .07, f[0] + .11, f[2] - .09]) c.fillRect(X(x), 0, r * .016, 1e4); c.fillStyle = tone(k, 2.9); const w = [.42, .30, .36][n % 3]; c.beginPath(); c.roundRect(X((f[0] + f[2]) / 2 - w / 2), Y(m - Math.min(.05, h * .22)), r * w, r * Math.min(.10, h * .44), r * .02); c.fill(); },
  bookV(c, k, X, Y, r, f, n) { const m = (f[0] + f[2]) / 2, w = f[2] - f[0]; c.fillStyle = tone(k, -2.9); for (const y of [f[1] + .07, f[1] + .11, f[3] - .10]) c.fillRect(0, Y(y), 1e4, r * .016); c.fillStyle = tone(k, 2.9); c.beginPath(); c.roundRect(X(m - w * .22), Y(f[1] + .22 + (n % 3) * .05), r * w * .44, r * .28, r * .02); c.fill(); },
  crate(c, k, X, Y, r, f) { rows(c, k, X, Y, r, f, .17, -2.9); c.fillStyle = tone(k, -2.2); for (const x of [f[0] + .06, f[2] - .07]) c.fillRect(X(x), 0, r * .012, 1e4); },
  towel(c, k, X, Y, r, f) { const w = f[2] - f[0]; for (let i = 0; i < 4; i++) { c.fillStyle = tone(k, i & 1 ? 1.6 : -1.6); c.beginPath(); c.moveTo(X(f[0] + w * (.12 + i * .22)), 0); c.lineTo(X(f[0] + w * (.20 + i * .22)), 0); c.lineTo(X(f[0] + w * (.24 + i * .22)), 1e4); c.lineTo(X(f[0] + w * (.10 + i * .22)), 1e4); c.fill(); } c.fillStyle = tone(k, 2.9); for (const y of [f[3] - .13, f[3] - .09]) c.fillRect(0, Y(y), 1e4, r * .02); },
  box(c, k, X, Y, r, f, n) { const h = f[3] - f[1]; panel(c, k, X, Y, r, f, .03, -2.9); c.fillStyle = tone(k, 2.9); for (const x of f[2] - f[0] > .5 ? [.25, .5, .75] : [.5]) emblem(c, n + (x === .5 ? 1 : 0), X(f[0] + x * (f[2] - f[0])), Y((f[1] + f[3]) / 2), r * Math.min(.08, h * .2)); },
  block(c, k, X, Y, r, f, n) { const w = f[2] - f[0], q = Math.min(w, .3), h = (f[3] - f[1]) / 3; for (let i = 0; i < 3; i++) { const y = f[1] + i * h; panel(c, k, X, Y, r, [f[0], y, f[2], y + h], .02, -2.9); c.fillStyle = tone(k, 2.9); emblem(c, n + i, X((f[0] + f[2]) / 2), Y(y + h / 2), r * q * .22); } },
  cushion(c, k, X, Y, r, f) { panel(c, k, X, Y, r, f, .02, 2.9); panel(c, k, X, Y, r, f, .035, -2.4); },
  chair(c, k, X, Y, r, f) { panel(c, k, X, Y, r, f, .035, -2.9); c.fillStyle = tone(k, 2.6); for (let x = f[0] + .12; x < f[2] - .08; x += .15) c.fillRect(X(x), Y(f[1] + .07), r * .018, r * (f[3] - f[1] - .14)); },
  plank(c, k, X, Y, r, f) { c.fillStyle = tone(k, 2.6); c.fillRect(X(f[0] + .03), Y(f[1] + .03), r * .014, r * (f[3] - f[1] - .06)); },
  jar(c, k, X, Y, r, f) { const w = f[2] - f[0], h = f[3] - f[1]; c.fillStyle = tone(k, 2.9); c.beginPath(); c.roundRect(X(f[0] + w * .14), Y(f[1] + h * .2), r * w * .1, r * h * .5, r * .02); c.fill(); c.fillStyle = tone(k, -2.9); c.fillRect(0, Y(f[1] + Math.min(.06, h * .16)), 1e4, r * .012); },
  quilt(c, k, X, Y, r, f, n) { c.strokeStyle = tone(k, 2.9); c.lineWidth = r * .010; c.setLineDash([r * .03, r * .022]); c.strokeRect(X(f[0] + .025), Y(f[1] + .025), r * (f[2] - f[0] - .05), r * (f[3] - f[1] - .05)); c.setLineDash([]); },
  cloth(c, k, X, Y, r, f) { c.strokeStyle = tone(k, -1.8); c.lineWidth = r * .007; for (let v = -1.2; v < 4; v += .08) { c.beginPath(); c.moveTo(X(v), 0); c.lineTo(X(v), 1e4); c.moveTo(0, Y(v)); c.lineTo(1e4, Y(v)); c.stroke(); } }
};

/* ---------- props: [kind, x, y, z, sizes..., colour] ; most stand on the ledge above the frame (y < 0) ---------- */
const shelf = c => ['slab', 1.025, -.035, .06, 2.9, .05, .2, c];
const PROPS = {
  K1: [['rbox', .16, .95, .10, .07, .70, .06, '#F4F1EA'], ['bowl', .55, -.12, .2, .16, '#F2C14E'], ['ball', .55, -.22, .2, .12, '#E98F6B'], ['cyl', 1.40, -.16, .2, .10, .24, '#D9705F'], shelf('#4FB9A0')],
  K2: [], K3: [shelf('#6A4B37'), ['pot', .5, -.17, .2, .14, .28, '#B5603C'], ['jar', 1.5, -.15, .2, .10, .26, '#F6F0E2']], K4: [], K5: [['frame', .28, -.28, -.4, .30, .30, '#C89058', '#F4D06F']],
  L1: [['frame', 1.5, -.3, -.4, .38, .30, '#C89058', '#F4D06F']], L2: [], L3: [['ball', .5, -.02, -.1, .12, '#F4F1EA'], ['jar', 1.56, -.18, -.1, .10, .26, '#7FC3AF'], ['slab', 1.56, -.035, -.2, .9, .04, .2, '#8A5534']],
  L4: [['ball', .30, -.17, -.2, .13, '#F4F1EA'], ['cone', .23, -.29, -.2, .0, .05, .10, '#F4F1EA'], ['cone', .37, -.29, -.2, .0, .05, .10, '#F4F1EA'], ['ball', .50, -.12, -.2, .09, '#F4F1EA'], ['slab', .42, -.03, -.2, .8, .04, .2, '#8A5534'], ['frame', 1.5, -.3, -.4, .30, .30, '#C89058', '#E79AB3']],
  L5: [shelf('#6A5039'), ['bowl', .5, -.12, .1, .15, '#F4F1EA'], ['jar', 1.5, -.15, .1, .10, .26, '#D9705F']],
  C1: [['rod', 1.02, .685, .06, .018, 1.42, '#F4F1EA'], ['ball', .31, .685, .06, .035, '#F4F1EA'], ['ball', 1.73, .685, .06, .035, '#F4F1EA'], ['jar', .30, .02, .0, .09, .22, '#EA99B9'], ['rbox', .78, .02, .0, .16, .22, .2, '#DF5B2A'], ['ball', 1.20, .03, .0, .10, '#279393']],
  C2: [['frame', .5, -.28, -.4, .34, .30, '#C89058', '#F4D06F'], ['ball', 1.55, -.3, -.4, .12, '#EA99B9']], C3: [['rbox', .5, -.16, -.1, .4, .18, .2, '#279393'], ['ball', 1.4, -.18, -.1, .11, '#EA99B9'], shelf('#A97B4C')],
  C4: [shelf('#A97B4C'), ['ball', .5, -.13, .1, .12, '#C98F6A'], ['rbox', 1.5, -.12, .1, .22, .22, .2, '#279393']],
  C5: [shelf('#A97B4C'), ['ball', .42, -.15, .0, .14, '#C98F6A'], ['ball', .31, -.27, .0, .05, '#C98F6A'], ['ball', .53, -.27, .0, .05, '#C98F6A'], ['ball', 1.55, -.14, .0, .13, '#DF5B2A']],
  S1: [['bowl', .55, .20, .12, .10, '#F4F1EA'], ['jar', .95, .14, .12, .08, .22, '#8E3A5C'], ['jar', 1.45, .15, .12, .08, .22, '#149C91']], S2: [['jar', .40, .16, .1, .08, .22, '#8E3A5C'], ['bowl', 1.0, .22, .1, .11, '#D8A93F']],
  S3: [shelf('#54382B'), ['pot', .5, -.17, .1, .13, .28, '#D8B65A']], S4: [['jar', .30, -.17, .1, .08, .24, '#149C91'], ['bowl', 1.6, -.10, .1, .11, '#D8A93F'], shelf('#7D5426')],
  S5: [['rod', 1.025, -.03, .04, .014, 2.9, '#D8A93F'], ['ball', .4, -.2, .1, .10, '#AB4A65'], ['ball', 1.55, -.2, .1, .09, '#D8A93F']], T: [['bowl', .35, -.10, .1, .12, '#D8A93F'], ['jar', .9, -.17, .1, .08, .24, '#C4453F'], ['ball', 1.6, -.14, .1, .10, '#F0B714'], shelf('#47604A')]
};
const BLOBS = {};                        // soft contact shadows [x, y, r]

/* ---------- 3D pieces (sizes in H); each returns [geometry, colour, offset, rotation] parts ---------- */
let T3 = null; const three = () => (T3 = T3 || root.THREE);
function rounded(w, h, d, r) { const s = new T3.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g3 = new T3.ExtrudeGeometry(s, { depth: Math.max(.001, d - r * .8), bevelEnabled: true, bevelSize: 0, bevelThickness: r * .4, bevelSegments: 2, curveSegments: 6 }); g3.translate(0, 0, -d / 2); return g3; }
const lath = pts => new T3.LatheGeometry(pts.map(p => new T3.Vector2(p[0], p[1])), 28);
const PROP = {
  slab: (w, h, d, c) => [[new T3.BoxGeometry(w, h, d), c]],
  rbox: (w, h, d, c, tilt) => [[rounded(w, h, d, Math.min(w, h) * .22), c, null, [0, 0, -(tilt || 0)]]],
  ball: (r, c) => [[new T3.SphereGeometry(r, 26, 18), c]],
  cyl: (r, h, c) => [[new T3.CylinderGeometry(r, r, h, 24), c]],
  cone: (a, b, h, c) => [[new T3.CylinderGeometry(a, b, h, 24), c]],
  bowl: (r, c) => [[lath([[r * .45, -r * .5], [r * .75, -r * .32], [r, r * .28], [r * .92, r * .28], [r * .6, -r * .2], [0, -r * .3]]), c]],
  pot: (r, h, c) => [[lath([[0, -h / 2], [r * .72, -h / 2], [r * .92, h * .30], [r * 1.08, h * .30], [r * 1.08, h / 2], [r * .9, h / 2], [r * .85, h * .3], [0, h * .3]]), c]],
  jar: (r, h, c) => [[lath([[0, -h / 2], [r * .8, -h / 2], [r, -h * .3], [r, h * .12], [r * .55, h * .3], [r * .62, h * .5], [0, h * .5]]), c]],
  rod: (r, l, c) => [[new T3.CylinderGeometry(r, r, l, 14), c, null, [0, 0, Math.PI / 2]]],
  frame: (w, h, c, inner) => [[rounded(w, h, .05, .02), c], [new T3.BoxGeometry(w - .07, h - .07, .02), inner, [0, 0, .03]]]
};
const extent = q => { const [t, , , , a, b] = q; return t === 'rod' ? [b / 2, a] : ['rbox', 'slab', 'frame'].includes(t) ? [a / 2, b / 2] : ['cyl', 'pot', 'jar'].includes(t) ? [a, b / 2] : t === 'cone' ? [Math.max(a, b), q[6] / 2] : t === 'bowl' ? [a, a / 2] : [a, a]; };   // half size, for the checks

/* ---------- snacks: 3D pieces inside 0.24 x 0.22 H, and the same as small pictures ---------- */
const SNACK_GAP = .078;
/* put(geometry, colour, x, y, z) adds a part of piece i of n */
const SNACK3D = {
  candy(put) { put(new T3.SphereGeometry(.068, 22, 16), '#E8506B', 0, -.02); for (const s of [-1, 1]) put(new T3.ConeGeometry(.045, .055, 12), '#F7D9DF', s * .085, -.02).rotation.z = s * Math.PI / 2; },
  yakgwa(put, i) { const o = i ? .012 : -.012; for (let a = 0; a < 6; a++) put(new T3.SphereGeometry(.026, 12, 10), '#B8702E', o + Math.cos(a * 1.047) * .032, -.04 + Math.sin(a * 1.047) * .032); put(new T3.SphereGeometry(.026, 12, 10), '#8A4E1C', o, -.04, .016); },
  cake(put) { put(new T3.BoxGeometry(.070, .045, .1), '#F3D28B', 0, -.062); put(new T3.BoxGeometry(.070, .022, .1), '#FFF6F0', 0, -.028); put(new T3.BoxGeometry(.070, .045, .1), '#F3D28B', 0, .004); put(new T3.BoxGeometry(.074, .03, .104), '#F7D9DF', 0, .040); put(new T3.SphereGeometry(.021, 12, 10), '#D9273F', 0, .073); },
  /* one tier; i = 0 is the top one, eaten first */
  feast(put, i) { const r = [.05, .078, .105][i], y = [.045, -.015, -.075][i]; put(new T3.CylinderGeometry(r, r, .045, 28), '#F3D28B', 0, y); put(new T3.CylinderGeometry(r * 1.05, r * 1.05, .016, 28), ['#F7D9DF', '#FFF6F0', '#CFE0A8'][i], 0, y + .028); if (!i) put(new T3.SphereGeometry(.022, 12, 10), '#D9273F', 0, y + .052); }
};
const svg = (b, s) => `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" width="${s || 32}" height="${s || 32}">${b}</svg>`, LN = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
const ICON = {
  candy: s => svg(`<path d="M9 16L1.5 10v12zM23 16l7.500-6v12z" fill="#F7D9DF" ${LN}/><circle cx="16" cy="16" r="8.500" fill="#E8506B" ${LN}/><path d="M11.500 11.500q5 3 9 9" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>`, s),
  yakgwa: s => svg(`<path d="M16 3q4 0 4.500 4q4-1.500 6 2q2 3.500-1.500 6q3.500 2.500 1.500 6q-2 3.500-6 2q-.5 4-4.500 4t-4.500-4q-4 1.500-6-2q-2-3.500 1.500-6q-3.500-2.500-1.500-6q2-3.500 6-2q.5-4 4.500-4z" fill="#C88238" ${LN}/><circle cx="16" cy="15" r="4" fill="#8A4E1C"/>`, s),
  cake: s => svg(`<path d="M3 13L22 6q7 1 7 7z" fill="#F7D9DF" ${LN}/><path d="M3 13h26v13H3z" fill="#F3D28B" ${LN}/><path d="M3 19h26" stroke="#fff" stroke-width="3"/><circle cx="21" cy="6.500" r="3.500" fill="#D9273F" ${LN}/>`, s),
  feast: s => svg(`<rect x="2" y="27" width="28" height="3" rx="1.500" fill="#fff" ${LN}/><rect x="4" y="19" width="24" height="8" fill="#F0B95C" ${LN}/><path d="M4 19h24v2.500q-3 3-6 0q-3 3-6 0q-3 3-6 0q-3 3-6 0z" fill="#CFE0A8"/><rect x="8" y="11" width="16" height="8" fill="#FFF1D8" ${LN}/><path d="M8 11h16v2q-2.700 3-5.300 0q-2.700 3-5.400 0q-2.600 3-5.300 0z" fill="#F29DB0"/><circle cx="12" cy="8.500" r="2.500" fill="#D9273F"/><circle cx="20" cy="8.500" r="2.500" fill="#D9273F"/><circle cx="16" cy="7.500" r="2.800" fill="#D9273F"/>`, s),
  frame: (s, gold) => svg(`<rect x="3" y="3" width="26" height="26" rx="4" fill="${gold ? '#FFD04A' : '#fff'}" ${LN}/><rect x="9" y="9" width="14" height="14" rx="2" fill="${gold ? '#FFF3C4' : '#E9DFD2'}" ${LN}/>`, s),
  socks: s => svg(`<path d="M10 3h9v13l6 4q3 3 0 6t-7 1l-8-6z" fill="#D9483B" ${LN}/><path d="M10 8h9" stroke="#fff" stroke-width="3"/><circle cx="8" cy="22" r="4.500" fill="#FFD04A" ${LN}/><path d="M8 22v4" ${LN}/>`, s),
  dough: s => svg(`<path d="M4 20q-2-9 6-9q3-7 10-3q9-1 8 8q3 8-6 9q-9 4-13 0q-4 0-5-5z" fill="#FFF6E6" ${LN}/><path d="M11 17q5 4 10 0" fill="none" ${LN}/>`, s),
  wrap: s => svg(`<path d="M5 14h22l-3 14H8z" fill="#279393" ${LN}/><path d="M16 14q-9-1-8-7t8 5q7-11 8-5t-8 7z" fill="#EA99B9" ${LN}/>`, s),
  album: s => svg(`<rect x="4" y="4" width="24" height="25" rx="3" fill="#8E3A5C" ${LN}/><rect x="10" y="10" width="13" height="11" rx="1.500" fill="#FFF6E6" ${LN}/><path d="M4 9h-2M4 16h-2M4 23h-2" ${LN}/>`, s),
  owner: (s, glasses) => svg(`<path d="M5 27q-2-17 11-18q13 1 11 18z" fill="#F6CFB0" ${LN}/><path d="M4 15q0-11 12-11t12 11q-4-5-12-5T4 15z" fill="#9A8F97" ${LN}/><circle cx="16" cy="4.500" r="3" fill="#9A8F97" ${LN}/>${glasses ? `<path d="M9 19h4M19 19h4" ${LN}/>` : `<circle cx="11" cy="19" r="3.600" fill="#fff" ${LN}/><circle cx="21" cy="19" r="3.600" fill="#fff" ${LN}/><circle cx="11.500" cy="19" r="1.200"/><circle cx="21.500" cy="19" r="1.200"/>`}<path d="M13 25q3 2 6 0" fill="none" ${LN}/>`, s),
  glasses: s => svg(`<circle cx="9" cy="17" r="6" fill="#DDF3FF" ${LN}/><circle cx="23" cy="17" r="6" fill="#DDF3FF" ${LN}/><path d="M15 17h2M3 15l-1-4M29 15l1-4" fill="none" ${LN}/>`, s),
  print: '<svg viewBox="0 0 22 26" fill="currentColor"><ellipse cx="11" cy="9" rx="6" ry="8"/><ellipse cx="12" cy="21.500" rx="4.200" ry="4"/></svg>',
  door: '<svg viewBox="0 0 26 30"><path d="M3 29V3q0-2 2-2h16q2 0 2 2v26z" fill="#C98F4E" stroke="#3A2E2A" stroke-width="2.5"/><circle cx="18" cy="16" r="2" fill="#3A2E2A"/></svg>'
};
const PASS = ['…아무것도 없네', '조용하네', '집에 나뿐이구나', '아무도 없지, 뭐', '음, 그대로네', '청소나 할까'];

const api = { INK, PAL, STR, PERIOD, LIGHT, KIND, DRESS, PROPS, BLOBS, PROP, SNACK_GAP, SNACK3D, ICON, PASS, tone, extent, three };
root.BlendLook = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
