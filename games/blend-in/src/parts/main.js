/* blend-in: rendering, input, feel. Rules live in sim.js / game.js, colours and shapes in look.js, places in spots.js. */
(function () {
'use strict';
const T3 = window.THREE, S = window.BlendSim, SP = window.BlendSpots, K = window.BlendLook, CFG = S.CFG, A = window.BlendAudio, $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search), TEST = Q.get('test') === '1', INK = K.INK, ICON = K.ICON; K.three();
const stage = $('stage'), ov = $('ov'), cx2 = ov.getContext('2d'); let c2 = cx2;
const stats = { reads: 0, readMs: [], frames: 0, latency: [], pending: 0, fps: [] };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out3 = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

/* ---------------- layout ---------------- */
let W = 390, VH = 844, TOP = 104, BOT = 164, SH = 576, pr = 1, prCap = 2, bodyH = 190, body = null, geo = null, curView = null;
let renderer, scene, camera, bodyMesh, bodyMat, setGroup, pieces3d = [], glOK = true;
function layout() {
  const vw = innerWidth, vh = innerHeight, land = matchMedia('(pointer:coarse)').matches && vw > vh; $('land').classList.toggle('on', land); hold('land', land);
  if (land) return false;
  W = Math.min(vw, Math.round(vh * 0.62), 480); VH = vh; const small = VH < 740; stage.classList.toggle('small', small); stage.classList.toggle('narrow', W < 384);
  TOP = small ? 80 : 104; BOT = small ? 152 : 164; SH = VH - TOP - BOT;
  stage.style.width = W + 'px'; stage.style.height = VH + 'px'; stage.style.setProperty('--top', TOP + 'px'); stage.style.setProperty('--bot', BOT + 'px');
  pr = Math.min(prCap, window.devicePixelRatio || 1);
  bodyH = clamp(Math.floor(Math.min(W / CFG.frameW, SH / CFG.frameH)), 120, CFG.bodyHMax); bodyH -= bodyH & 1; while (Math.abs(bodyH * K.PERIOD / 2 % 1 - .5) < .2) bodyH -= 2;   // even (a symmetric mask), and stripes close to whole pixels
  ov.width = Math.round(W * pr); ov.height = Math.round(VH * pr); if (renderer) { renderer.setPixelRatio(pr); renderer.setSize(W, VH, false); }
  body = S.makeBody(bodyH); makeParts(); return true;
}
const view = { k: 1, tx: 0, ty: 0 }, BASE = { k: 1, tx: 0, ty: 0 };     // stage px = k * base px + t : every camera move is this 2D similarity
function applyCamera(v, G) {
  G = G || geo; const E = { x: SP.EYE.x, y: -SP.EYE.y, d: SP.EYE.d }, s = G.H * v.k, n = 0.5, f = 20, ox = G.fx * v.k + v.tx, oy = (G.fy + TOP) * v.k + v.ty;
  const l = -ox / s - E.x, r = l + W / s, t = oy / s - E.y, b = t - VH / s, q = n / E.d;
  camera.position.set(E.x, E.y, E.d); camera.projectionMatrix.makePerspective(l * q, r * q, t * q, b * q, n, f); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
}

/* ---------------- the set. World units = H; world (x, -y) = frame (x, y) at the body plane z = 0 ---------------- */
const LD = new T3.Vector3(...K.LIGHT.d).normalize(), FRONT = K.LIGHT.amb + K.LIGHT.dir * Math.max(0, LD.z);
const albedo = c => { const k = new T3.Color(c); k.multiplyScalar(1 / FRONT); return k; };     // a face turned to the owner then shows exactly this colour
function frontTexture(F, i) {
  const str = K.STR[F[0]], f = extend(F), w = f[2] - f[0], h = f[3] - f[1], r = Math.min(str ? 400 : 300, 2000 / Math.max(w, h)), c = el('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r);
  const g2 = c.getContext('2d'), X = x => (x - f[0]) * c.width / w, Y = y => (y - f[1]) * c.height / h, [, , dress] = K.KIND[F[5]];
  if (str) { const v = str.axis === 'y', a0 = v ? f[1] : f[0], a1 = v ? f[3] : f[2], P = K.PERIOD / 2, Z = v ? Y : X; for (let n = Math.floor((a0 - F[6]) / P); F[6] + n * P < a1; n++) { g2.fillStyle = str.c[n & 1]; const a = Z(F[6] + n * P), b = Z(F[6] + (n + 1) * P); v ? g2.fillRect(0, a, c.width, b - a + .5) : g2.fillRect(a, 0, b - a + .5, c.height); } }
  else { g2.fillStyle = F[0]; g2.fillRect(0, 0, c.width, c.height); (K.DRESS[dress || F[5]])(g2, F[0], X, Y, r, f, i); }
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* faces that touch the frame go on beyond it: for the strip above, small margins and the wider camera moves */
/* edges are laid on whole pixels, so every screen density shows (and reads) the same border */
let snapG = null; const snap = (v, o) => snapG ? (Math.round(snapG[o] + v * snapG.H) - snapG[o]) / snapG.H : v;
const extend = F => [F[1] <= 0 ? -.8 : snap(F[1], 'fx'), F[2] <= 0 ? -2.2 : snap(F[2], 'fy'), F[3] >= 2.05 ? 2.85 : snap(F[3], 'fx'), F[4] >= 2.4 ? 3.9 : snap(F[4], 'fy')];
const at = (x, y, z) => { const E = SP.EYE, q = (E.d - z) / E.d; return [E.x + (x - E.x) * q, -(E.y + (y - E.y) * q), z, q]; };   // the frame point (x, y), standing at depth z
function mesh(geom, mat, p, cast) { const m = new T3.Mesh(geom, mat); m.position.set(p[0], p[1], p[2]); m.castShadow = !!cast; m.receiveShadow = true; setGroup.add(m); return m; }
const pieceX = (spot, i) => spot.feast ? 0 : (i - (spot.value - 1) / 2) * K.SNACK_GAP;
let builtFor = null, dropping = [];
/* old: the look whose table is being laid again: whatever was not there before drops in */
function buildSet(spot, look, old) {
  if (setGroup) { scene.remove(setGroup); setGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); }
  setGroup = new T3.Group(); scene.add(setGroup); pieces3d = []; dropping = []; const L = spot.looks[look]; snapG = SP.geometry(L, W, SH, bodyH); const ids = SP.patterns(L, { H: 1, fx: 0, fy: 0 }), had = old ? spot.looks[old - 1].faces.map(String) : null;
  scene.background = new T3.Color(K.STR[L.faces[0][0]] ? '#fff' : L.faces[0][0]);
  L.faces.forEach((F, i) => {
    const [z, deep, , loose] = K.KIND[F[5]], f = extend(F), p = at((f[0] + f[2]) / 2, (f[1] + f[3]) / 2, z), w = (f[2] - f[0]) * p[3], h = (f[3] - f[1]) * p[3], parts = [];
    const m = mesh(new T3.PlaneGeometry(w, h), new T3.MeshLambertMaterial({ map: frontTexture(F, i), color: albedo('#ffffff') }), [p[0], p[1], z + i * .0004], loose); m.receiveShadow = false; parts.push(m);   // no shadow ever falls where the body can be
    m.userData.pat = Math.max(0, ids.findIndex(q => q && q.face === i));
    if (deep) parts.push(mesh(new T3.BoxGeometry(w, h, deep), new T3.MeshLambertMaterial({ color: albedo(K.STR[F[0]] ? K.STR[F[0]].c[0] : F[0]).multiplyScalar(.86) }), [p[0], p[1], z - deep / 2 - .002], true));
    if (had && !had.includes(String(F))) for (const q of parts) dropping.push({ m: q, y: q.position.y, x: (f[0] + f[2]) / 2, top: f[1] });
  });
  for (const P of K.PROPS[spot.id] || []) {
    const [t, x, y, z, ...a] = P, p = at(x, y, z), G = new T3.Group(); G.position.set(p[0], p[1], z); G.scale.setScalar(p[3]); setGroup.add(G);
    for (const [ge, c, o, r] of K.PROP[t](...a)) { const m = new T3.Mesh(ge, new T3.MeshLambertMaterial({ color: albedo(c), side: T3.DoubleSide })); if (o) m.position.set(...o); if (r) m.rotation.set(...r); m.castShadow = m.receiveShadow = true; G.add(m); }
  }
  for (const [x, y, r] of K.BLOBS[spot.id] || []) { const p = at(x, y, .01), m = mesh(new T3.CircleGeometry(r, 28), new T3.MeshBasicMaterial({ color: '#2A1A10', transparent: true, opacity: .26, depthWrite: false }), [p[0], p[1], .012]); m.scale.y = .2; }
  const [sx, sy] = L.snack, plate = mesh(new T3.LatheGeometry([[0, -.012], [.07, -.012], [.12, .012], [.11, .014], [0, 0]].map(p => new T3.Vector2(...p)), 28), new T3.MeshLambertMaterial({ color: albedo('#F4F1EA'), side: T3.DoubleSide }), at(sx, sy + .098, .06).slice(0, 3));
  for (let i = 0, n = spot.feast ? 3 : spot.value; i < n; i++) {
    const p = at(sx + pieceX(spot, i), sy, .08), G = new T3.Group(); G.position.set(p[0], p[1], .08); setGroup.add(G); pieces3d.push(G);
    K.SNACK3D[spot.snack]((ge, c, a, b, d) => { const m = new T3.Mesh(ge, new T3.MeshLambertMaterial({ color: albedo(c) })); m.position.set(a || 0, b || 0, d || 0); m.receiveShadow = true; G.add(m); return m; }, i);
  }
  renderer.shadowMap.needsUpdate = true;
}
const showPieces = (spot, look, n) => pieces3d.forEach((p, i) => { p.visible = spot.feast ? i >= look : i < n; });

/* ---------------- the body: a flat plate, unlit, with its own shader ---------------- */
const U = { a0: { value: null }, a1: { value: null }, a2: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null },
  pa: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] }, pb: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] },
  sp: { value: [new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0)] },
  al: { value: new T3.Vector3(1, 1, 1) }, ra: { value: new T3.Vector3() }, rb: { value: new T3.Vector3() },
  size: { value: new T3.Vector2(158, 190) }, squash: { value: new T3.Vector2(1, 1) }, shear: { value: new T3.Vector2() }, pull: { value: new T3.Vector2() }, grab: { value: new T3.Vector3(0, 0, 45) },
  jelly: { value: new T3.Vector4(0, 0, 0, 0) }, gloss: { value: 0 }, shade: { value: 1 }, puff: { value: 0 }, dent: { value: new T3.Vector3(0, 0, 0) }, gone: { value: 0 } };
const VERT = `attribute vec2 uvb; varying vec2 vP; varying vec2 vU;
uniform vec2 size, squash, shear, pull; uniform vec3 grab; uniform vec4 jelly; uniform float puff; uniform vec3 dent;
void main(){ vec2 p=position.xy; vP=p; vU=uvb;
 float L=length(shear); if(L>0.01){ p+=shear*(dot(p,shear)/L)/size.y; }
 vec2 d=p-jelly.xy; float r=length(d)+.001; p+=d/r*sin(r*.075-jelly.w*34.)*jelly.z*smoothstep(0.,30.,r);
 p.x*=1.+puff*exp(-pow((p.y/size.y+.24)*7.,2.));
 vec2 k=p-dent.xy; p-=k*dent.z*.34*exp(-dot(k,k)/900.);
 vec2 g=p-grab.xy; p+=pull*exp(-dot(g,g)/(2.*grab.z*grab.z));
 p.y=(p.y-size.y*.5)*squash.y+size.y*.5; p.x*=squash.x;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,-p.y,0.,1.); }`;
const FRAG = `precision highp float; varying vec2 vP; varying vec2 vU;
uniform sampler2D a0,a1,a2,b0,b1,b2; uniform vec2 pa[3], pb[3]; uniform vec4 sp[3]; uniform vec2 size; uniform float gloss, shade, gone; uniform vec3 al, ra, rb, dent;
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
 if(dent.z>.001){ vec2 q=vP-dent.xy; float r=length(q); c*=1.-dent.z*.30*smoothstep(26.,4.,r); c=mix(c,vec3(1.),dent.z*.45*smoothstep(8.,0.,abs(r-29.))*smoothstep(10.,-22.,q.y)); }
 if(gone>0.){ float e=min(1.-abs(vU.x),min(vU.y,1.-vU.y)*2.6), g=gone*1.12; c=mix(c,vec3(1.),.5*smoothstep(.10,0.,abs(e-g))*(1.-gone)); w*=smoothstep(g-.05,g+.01,e); }
 gl_FragColor=vec4(c,w); }`;

const texCache = new WeakMap();
function paintTex(p) {
  p = p || S.WHITE; p = p.src || p; let t = texCache.get(p); if (t) return t;
  const d = new Uint8Array(p.nx * p.ny * 4); for (let i = 0; i < p.nx * p.ny; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(p.tile[i * 3 + c]); d[i * 4 + 3] = 255; }
  t = new T3.DataTexture(d, p.nx, p.ny, T3.RGBAFormat); t.wrapS = t.wrapT = T3.RepeatWrapping; t.magFilter = t.minFilter = p.kind === 'solid' ? T3.NearestFilter : T3.LinearFilter; t.needsUpdate = true; texCache.set(p, t); return t;
}

const css = p => 'rgb(' + (p.kind === 'solid' ? p.rgb : [p.tile[0], p.tile[1], p.tile[2]]).map(Math.round).join(',') + ')';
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
function readBackground(spot, look) {
  const t0 = performance.now(), gl = renderer.getContext(), pw = Math.round(W * pr), ph = Math.round(SH * pr), y0 = Math.round(VH * pr) - Math.round(TOP * pr) - ph, vis = bodyMesh.visible; bodyMesh.visible = false; applyCamera(BASE);
  const grab = () => { const b = new Uint8Array(pw * ph * 4); gl.readPixels(0, y0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  let buf = null; for (let tries = 0; tries < 2; tries++) { renderer.setRenderTarget(null); renderer.render(scene, camera); buf = grab(); let any = 0; for (let i = 0; i < buf.length; i += 997 * 4) any |= buf[i] | buf[i + 1] | buf[i + 2]; if (any) break; buf = null; }
  if (!buf) { bodyMesh.visible = vis; if (!renderer.getContext().isContextLost()) { $('err').classList.add('on'); hold('err', true); } return null; }
  const pats = SP.patterns(spot.looks[look], geo), pat = new Uint8Array(W * SH), rgb = new Uint8Array(W * SH * 3), X = [], Y = [];
  for (let x = 0; x <= W; x++) X.push(Math.min(pw, Math.round(x * pr))); for (let y = 0; y <= SH; y++) Y.push(Math.min(ph, Math.round(y * pr)));
  if (pr === 1) { for (let y = 0; y < SH; y++) { let i = (ph - 1 - y) * pw * 4, o = y * W * 3; for (let x = 0; x < W; x++, i += 4, o += 3) { rgb[o] = buf[i]; rgb[o + 1] = buf[i + 1]; rgb[o + 2] = buf[i + 2]; } } }
  else for (let y = 0, k = 0; y < SH; y++) for (let x = 0; x < W; x++, k++) { let r = 0, g = 0, l = 0, n = 0; for (let j = Y[y]; j < Y[y + 1]; j++) for (let i = X[x]; i < X[x + 1]; i++) { const o = ((ph - 1 - j) * pw + i) * 4; r += buf[o]; g += buf[o + 1]; l += buf[o + 2]; n++; } rgb[k * 3] = r / n + .5; rgb[k * 3 + 1] = g / n + .5; rgb[k * 3 + 2] = l / n + .5; }
  if (pats.length > 1) {                 // which pixels belong to a patterned face
    const keep = [], bgc = scene.background, black = new T3.MeshBasicMaterial({ color: 0, side: T3.DoubleSide }); scene.background = new T3.Color(0);
    const ids = pats.map((_, i) => { const m = new T3.MeshBasicMaterial(); m.color.setRGB(i * 40 / 255, i * 40 / 255, i * 40 / 255, T3.SRGBColorSpace); return m; });
    setGroup.traverse(o => { if (o.isMesh) { keep.push([o, o.material]); o.material = o.userData.pat ? ids[o.userData.pat] : black; } });
    renderer.render(scene, camera); const b = grab(); for (let y = 0, k = 0; y < SH; y++) for (let x = 0; x < W; x++, k++) { const v = b[((ph - 1 - Y[y]) * pw + X[x]) * 4], q = b[((ph - 1 - (Y[y + 1] - 1)) * pw + X[x + 1] - 1) * 4]; if (v && v === q && v % 40 === 0) pat[k] = v / 40; }
    for (const [o, m] of keep) o.material = m; scene.background = bgc; black.dispose(); ids.forEach(m => m.dispose());
  }
  const bg = S.makeBg(W, SH, rgb, pat, pats); bodyMesh.visible = vis; applyCamera(view); renderer.render(scene, camera);
  stats.reads++; stats.readMs.push(Math.round(performance.now() - t0)); if (stats.readMs.length > 60) stats.readMs.shift(); return bg;
}
function openView(spot, look, pieces) {
  const key = [spot.id, look, W, SH].join(); if (builtFor !== key) { buildSet(spot, look); builtFor = key; } for (const d of dropping) d.m.position.y = d.y;
  showPieces(spot, look, pieces); geo = SP.geometry(spot.looks[look], W, SH, bodyH); const bg = readBackground(spot, look) || curView && curView.bg; return curView = { bg, body, geo };
}

/* ---------------- feel state ---------------- */
const fx0 = () => ({ drops: [], squash: 0, squashT: 9, soakT: 9, glossT: 9, jellyT: 9, over: { x: 0, y: 0 }, snap: null, vel: { x: 0, y: 0 }, sweep: 9, sweeps: 1, blink: null, no: 9, meter: 0, flyers: [], xray: 9, turnT: 9, turnA: 0, turnFrom: 0, taut: 9, tied: false, puffT: 9, eaten: 0, look: { x: 0, y: 0, t: 0 }, dent: 0, dentTo: 0, bounce: 9, flash: 9, goldT: 9, wasGold: false, dust: [], slid: false, cue: {}, hand: 0, photo: null });
let fx = fx0(), glDirty = true, animUntil = 0, speed = 1, sayT = 0, passN = 0, fps = { n: 0, t: 0 };
const alive = s => { animUntil = Math.max(animUntil, performance.now() + s * 1000); };
const heldBy = new Set(); function hold(why, yes) { yes ? heldBy.add(why) : heldBy.delete(why); A.pause(heldBy.has('hidden') || heldBy.has('land') || heldBy.has('pause')); }
function say(t, s) { const e = $('say'); if (t) { e.textContent = t; e.classList.add('on'); sayT = s || 1.2; } else e.classList.remove('on'); }
function setPaints(target, paints, per) { paints.forEach((p, i) => { p = p || S.WHITE; U[target + i].value = paintTex(p); per.value[i].set(p.px, p.py); U['r' + target].value.setComponent(i, p.at ? 1 : 0); }); }
const bare = () => { setPaints('a', [null, null, null], U.pa); setPaints('b', [null, null, null], U.pb); for (const s of U.sp.value) s.z = 1; };

/* ---------------- save (GameMeta) ---------------- */
const save = window.GameMeta.createSave({ key: 'blend-in', version: 1, defaults: { sound: true, run: null, album: {}, best: 0, gifts: [] } }); save.load(); const D = () => save.data;
function store() {
  if (g.run && !g.run.fill && g.phase !== 'title') D().run = g.run.done ? null : g.run;
  if (save.save()) return; for (const id in D().album) if (D().album[id].img) { delete D().album[id].img; if (save.save()) return; }     // over the quota: photos go first, records stay
}
const albumIds = SP.ROOMS.flatMap(r => r.teach.concat(r.pick)), have = () => albumIds.filter(id => D().album[id]).length;

/* ---------------- the game ---------------- */
const g = window.BlendGame.createGame({ view: openView, on: event });
function event(type, d) {
  if (type !== 'print') { glDirty = true; alive(type === 'slide' ? .2 : .6); }
  if (type === 'phase') {
    stage.dataset.p = d; if (d !== 'paint') { ptr = null; A.slide(0); fx.dent = fx.dentTo = 0; }
    $('room').classList.toggle('out', d === 'arrive'); if (d !== 'arrive') $('room').classList.toggle('on', d === 'room'); $('gift').classList.toggle('on', d === 'gift');
    if (d === 'room') openRoom();
    if (d === 'arrive') { fx = fx0(); bare(); $('gold').classList.remove('on'); $('gold').innerHTML = ICON.frame(26, false); bodyMesh.visible = true; A.musicOn(true); A.tense(0); if (!heldBy.size) A.play('hop'); }
    if (d === 'gaze') { say(''); A.musicOn(false); fx.cue = {}; if (g.verdict) { const o = [g.from.x - g.pos.x, g.from.y - g.pos.y]; fx.snap = { x: o[0], y: o[1], t: 0, d: CFG.tSlam }; fx.blink = null; A.play('slam'); A.play('ice'); buzz(25); } else A.play('ice'); }
    if (d === 'caught') { A.play('gasp'); say('어? 저게 뭐지?', .95); fx.cue = {}; }
    if (d === 'eat') { say(K.PASS[passN++ % K.PASS.length], 1.0); A.play('safe'); if (g.score.shown >= CFG.gold) { A.play('gold'); fx.flash = 0; } fx.cue = {}; fx.eaten = 0; bodyMesh.visible = true; U.gone.value = 0; A.musicOn(true); A.tense(0); }
    if (d === 'door') { A.play('door'); }
    if (d === 'gift') { A.play('gift'); $('cards').innerHTML = ''; for (const k of g.offers()) { const b = el('button', 'key card', ICON[k](56) + `<span><b>${GIFT[k][0]}</b>${GIFT[k][1]}</span>`); b.dataset.k = k; b.addEventListener('click', () => { A.init(); g.gift(k); }); $('cards').append(b); } }
    if (d === 'done') { D().gifts = g.run.gifts.slice(); if (!D().best || g.run.time < D().best) D().best = Math.round(g.run.time); store(); A.play('end'); openEnd('done'); }
    if (d === 'album') openEnd('fill'); if (d !== 'done' && d !== 'album') $('end').classList.remove('on');
    hud();
  }
  if (type === 'save') store();
  if (type === 'gift') { A.play(d === 'socks' ? 'socks' : 'gift'); }
  if (type === 'note') window.GameMeta.toast(stage, d);
  if (type === 'soak') {
    setPaints('a', d.prev, U.pa); setPaints('b', g.paints, U.pb); const [lx, ly] = unrot(d.x - g.pos.x, d.y - g.pos.y); for (let i = 0; i < 3; i++) U.sp.value[i].set(lx, ly, d.part === i ? 0 : 1, Math.random() * 6);
    fx.soakT = fx.glossT = fx.jellyT = fx.squashT = 0; U.jelly.value.set(lx, ly, 0, 0); fx.squash = .09; fx.xray = 9; fx.dentTo = 0;
    for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 190; fx.drops.push({ x: d.x, y: d.y + TOP, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130, r: 3 + Math.random() * 5, t: 0, c: css(d.paint) }); }
    A.play('soak', d.part); buzz(15);
  }
  if (type === 'slide') { fx.over = d.over; fx.xray = 9; fx.slid = true; hudMeter(); if (d.tied && !fx.tied) { fx.taut = 0; A.play('taut'); buzz(8); if (!event.tied) { event.tied = 1; say('간식을 놓치면 안 돼요', 1.6); } } fx.tied = d.tied; }
  if (type === 'turn') { fx.turnFrom = fx.turnA; fx.turnT = 0; fx.xray = 9; fx.slid = true; const o = [d.from.x - d.to.x, d.from.y - d.to.y]; if (o[0] || o[1]) fx.snap = { x: o[0], y: o[1], t: 0, d: CFG.tTurn }; A.play('turn'); buzz(10); fx.look = { x: d.pose ? -1 : 1, y: .6, t: .3 }; }
  if (type === 'snap') { const ox = d.from.x - d.to.x + fx.over.x, oy = d.from.y - d.to.y + fx.over.y, moved = Math.hypot(d.from.x - d.to.x, d.from.y - d.to.y); if (Math.hypot(ox, oy) > .5) fx.snap = { x: ox, y: oy, t: 0, d: .08 }; fx.over = { x: 0, y: 0 }; fx.tied = false; A.slide(0); if (moved > .5) { fx.sweep = 0; fx.sweeps = g.run.gifts.includes('dough') ? 2 : 1; A.play('snap'); buzz(20); } }
  if (type === 'score') { if (d.crossed) { A.play('up'); $('ice').classList.remove('ok'); void $('ice').offsetWidth; if (fx.sweep > .1) { fx.sweep = 0; fx.sweeps = 1; } } goldCheck(); hud(); }
  if (type === 'lesson') hud();
  if (type === 'nod') { const b = $('turn'); b.classList.remove('nod'); void b.offsetWidth; b.classList.add('nod'); }
  if (type === 'notyet') { fx.no = 0; fx.blink = { part: d.part, t: 0 }; A.play('no'); event.not = 1; hud(); clearTimeout(event.n); event.n = setTimeout(() => { event.not = 0; hud(); }, 1300); }
  if (type === 'print') { const s = $('prints').children[d - 1]; if (s) s.classList.add('on'); const socks = g.printsMax > CFG.steps && d <= CFG.sockSteps; A.play('step', d / g.printsMax); if (socks) A.play('socks'); A.tense(d / g.printsMax); if (d >= g.printsMax - 2) { $('steps').classList.add('near'); A.play('rattle'); } }
  if (type === 'clock') { footprints(d); A.tense(0); A.play('rattle'); hud(); }
  if (type === 'robbed') { A.play('robbed'); const c = $('cells').children[g.run.belly + d]; if (c && c.classList.contains('next')) { c.classList.add('fall'); A.play('drop'); } hud(true); }
  if (type === 'saved') { A.play('boing'); say('보자기가 막아 줬어요!', 1.0); hud(); }
  if (type === 'back') { fx.xray = 0; A.musicOn(true); }
  if (type === 'photo') photo(d);
  if (type === 'change') { buildSet(g.spot, d, d); builtFor = [g.spot.id, d, W, SH].join(); showPieces(g.spot, d, 1); for (const q of dropping) q.m.position.y = q.y + 4; say('주인이 상을 더 차려요', 1.5); fx.cue = {}; fx.slid = true; $('steps').classList.add('none'); }
}
const GIFT = { socks: ['방울 양말', '주인이 세 걸음 늦게 와요'], dough: ['쫀득 반죽', '몸이 더 멀리서도 딱 붙어요'], wrap: ['찰떡 보자기', '방마다 한 번, 들켜도 간식을 안 뺏겨요'] };
function goldCheck() { const now = g.score.shown >= CFG.gold; if (now && !fx.wasGold && g.phase === 'paint') { fx.goldT = 0; $('gold').innerHTML = ICON.frame(26, true); $('gold').classList.add('on'); A.play('photo'); } else if (!now && fx.wasGold) { $('gold').innerHTML = ICON.frame(26, false); $('gold').classList.remove('on'); } fx.wasGold = now; }

/* ---------------- HUD (DOM) ---------------- */
$('face').innerHTML = ICON.owner(32); $('door').innerHTML = ICON.door; $('gold').innerHTML = ICON.frame(26, false);
function footprints(n) {
  const s = $('prints'); s.innerHTML = ''; $('steps').classList.remove('near'); for (let i = 0; i < n; i++) { const e = el('span', n > CFG.steps && i < CFG.sockSteps ? 'sock' : '', ICON.print); e.style.left = (i + .55) / n * 100 + '%'; s.append(e); }
}
function hudMeter() { const p = g.score.shown, ok = p >= CFG.pass; $('meter').className = (ok ? 'ok' : '') + (p >= CFG.gold ? ' gold' : ''); goldCheck(); }
function hud(keepCells) {
  const r = g.run; if (!r) return; const P = g.phase, room = SP.ROOMS[r.room], painting = P === 'paint', ok = g.score.shown >= CFG.pass, sp = g.spot;
  $('gifts').innerHTML = r.gifts.map(k => `<button data-k="${k}" aria-label="${GIFT[k][0]}" class="${k === 'wrap' && r.wrapUsed ? 'used' : ''}">${ICON[k](27)}</button>`).join('');
  if (!keepCells) {
    const flying = P === 'eat' && !r.fill ? (sp && sp.feast ? 1 : g.ate) - fx.eaten : 0, full = r.belly - Math.max(0, flying), next = sp && ['arrive', 'paint', 'caught', 'gaze', 'change'].includes(P) ? (sp.feast ? 1 : g.pieces) : flying;
    if (r.fill) { $('cells').innerHTML = ''; $('bn').textContent = room.name + ' · 사진 채우기'; }
    else { let h = ''; for (let i = 0; i < room.belly; i++) h += i < full ? '<i class="on"></i>' : i < full + next && sp ? `<i class="next">${ICON[sp.snack](17)}</i>` : '<i></i>'; $('cells').innerHTML = h; $('cells').classList.toggle('many', room.belly > 7); $('bn').textContent = full + '/' + room.belly; }
  }
  if (!sp) return;
  $('ice').className = 'key' + (ok && painting ? ' ok' + (g.lesson && g.lesson.type === 'ice' ? ' call' : '') : ''); $('ices').textContent = event.not ? '아직 보여요' : ok ? '숨을 참아요' : CFG.pass + '%부터'; $('icon').innerHTML = Array.from({ length: g.pieces }, () => ICON[sp.snack](22)).join('');
  $('turn').style.display = sp.turn ? '' : 'none'; $('turn').classList.toggle('call', !!(g.lesson && g.lesson.type === 'turn')); $('other').style.display = !sp.feast && (r.fill || !sp.teach) ? '' : 'none';
  hudMeter(); $('eye').innerHTML = ok ? '<path d="M3 10Q12 19 21 10M6 14l-2 3M12 16v3M18 14l2 3" stroke="#3A2E2A" stroke-width="2.6" fill="none" stroke-linecap="round"/>' : '<path d="M2 12Q12 2 22 12Q12 22 2 12z" fill="#fff" stroke="#3A2E2A" stroke-width="2.4"/><circle cx="12" cy="12" r="3.6" fill="#3A2E2A"/>';
  const n = sp.feast ? 3 : sp.value; let h = ''; for (let i = 0; i < n; i++) h += (sp.feast ? i < g.look : i >= g.pieces) ? `<span class="gone">${ICON[sp.snack](24)}</span>` : ICON[sp.snack](24); $('info').innerHTML = h;
  if (painting) { $('steps').classList.toggle('none', !g.clockMax); $('free').innerHTML = g.free ? ICON.owner(30, true) + '안경을 찾고 있어요' + ICON.glasses(26) : '주인은 아직 멀리 있어요'; }
  const L = painting && (g.reason ? { text: g.reason.text, why: 1 } : g.lesson && g.lesson.text ? g.lesson : null); $('hint').classList.toggle('hide', !L); if (L) { $('hint').textContent = L.text; $('hint').classList.toggle('why', !!L.why); } $('info').style.visibility = L && (L.why || VH < 740) ? 'hidden' : '';
}
$('gifts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) say(GIFT[b.dataset.k][1], 1.8); });

/* ---------------- the room: every place of the room as the owner sees it ---------------- */
const thumbs = new Map(); let cells = [], todo = [];
function openRoom() {
  const R = SP.ROOMS[g.run.room], fill = g.run.fill, ids = (fill ? R.teach : []).concat(R.pick), n = ids.length, rows = Math.ceil(n / 2), gap = 18, w = Math.floor((W - gap * 3) / 2), area = VH - TOP - 62, h = Math.floor((area - gap * (rows + .2)) / rows); cells = []; todo = []; const shelf = $('shelf'); shelf.innerHTML = '';
  if (prCap > 1 && fps.t > 2 && fps.n / fps.t < 26) { prCap = prCap > 1.5 ? 1.5 : 1; fps = { n: 0, t: 0 }; setTimeout(relayout, 0); } fps = { n: 0, t: 0 };
  ids.forEach((id, i) => {
    const sp = SP.spot(id), eaten = !fill && g.run.eaten.includes(id), b = el('button', 'cell'), alone = i === n - 1 && n % 2, x = alone ? (W - w) / 2 : gap + (i % 2) * (w + gap), y = gap * .7 + Math.floor(i / 2) * (h + gap), k = Math.min(w / CFG.frameW, h / CFG.frameH) / bodyH, G = SP.geometry(sp.looks[0], W, SH, bodyH), pcs = eaten ? 0 : sp.value - (g.run.lost[id] || 0);
    const v = { k, tx: x + (w - CFG.frameW * bodyH * k) / 2 - G.fx * k, ty: TOP + y + h - (G.fy + TOP + CFG.frameH * bodyH) * k }; b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; b.dataset.id = id; b.disabled = eaten; b.setAttribute('aria-label', sp.name + ' ' + SP.SNACKS[sp.snack].name + ' ' + pcs);
    const cell = { id, sp, x, y, w, h, v, G, pcs, b }; const q = [(G.snack.x) * k + v.tx - x, (G.snack.y + TOP - .13 * bodyH) * k + v.ty - TOP - y];
    if (eaten) b.append(el('div', 'ate', '다 먹었어요')); else { const t = el('div', 'tag', Array.from({ length: pcs }, () => ICON[sp.snack](26)).join('')), half = 9 + 13 * pcs, bx = G.start.x * k + v.tx - x, by = (G.start.y + TOP) * k + v.ty - TOP - y, bw = bodyH * k * .43 + 3, bh = bodyH * k * .52 + 2; let X = clamp(q[0], half + 2, w - half - 2), Y = Math.max(36, q[1]), below = false;
      const over = (X, Y) => Math.abs(X - bx) < half + bw && Y - 36 < by + bh && Y > by - bh;      // the tag never covers the dotted body: aside first, then under the snack
      if (over(X, Y)) { const l = [bx - bw - half, bx + bw + half].filter(z => z >= half + 2 && z <= w - half - 2 && Math.abs(z - q[0]) <= 40).sort((a, b) => Math.abs(a - q[0]) - Math.abs(b - q[0])); if (l.length) X = l[0]; else { const u = q[1] + .32 * bodyH * k + 36; if (!over(X, u) && u < h) { Y = u; below = true; } else if (by - bh - 2 >= 36) Y = by - bh - 2; } }
      t.style.left = X + 'px'; t.style.top = Y + 'px'; t.classList.toggle('below', below); t.classList.toggle('aside', Math.abs(X - q[0]) > half - 8 || !below && Y !== Math.max(36, q[1])); b.append(t); }
    if (fill) b.append(el('div', 'want', D().album[id] && D().album[id].img && D().album[id].v >= CFG.gold ? ICON.frame(34, true) : ICON.frame(34, false)));
    b.addEventListener('click', () => { A.init(); if (heldBy.size) return; from = cell.v; g.choose(id); }); shelf.append(b); cells.push(cell); const key = [id, pcs, w, h, pr].join(); if (thumbs.has(key)) b.prepend(thumbs.get(key)); else todo.push([cell, key]);
  });
  $('pick').textContent = fill ? '채울 자리를 골라요' : '간식을 골라요';
}
let from = null;                         // the cell the camera grows out of
$('room').addEventListener('pointerdown', e => { if (!e.target.closest('.cell:not(:disabled)')) for (const c of cells) if (!c.b.disabled) { c.b.classList.remove('hop'); void c.b.offsetWidth; c.b.classList.add('hop'); } });
function thumb([cell, key]) {
  const { sp, x, y, w, h, G, pcs } = cell, v = { k: cell.v.k, tx: cell.v.tx - x, ty: cell.v.ty - TOP - y }; buildSet(sp, 0); builtFor = [sp.id, 0, W, SH].join(); showPieces(sp, 0, pcs); bodyMesh.visible = false; applyCamera(v, G); renderer.render(scene, camera); bodyMesh.visible = true;
  const c = el('canvas'); c.width = Math.round(w * pr); c.height = Math.round(h * pr); const q = c.getContext('2d'); q.drawImage($('gl'), 0, 0, c.width, c.height, 0, 0, c.width, c.height); q.setTransform(pr, 0, 0, pr, 0, 0);
  if (pcs) { q.translate(G.start.x * v.k + v.tx, (G.start.y + TOP) * v.k + v.ty); q.scale(v.k, v.k); q.beginPath(); outline().forEach((p, i) => i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1])); q.closePath(); q.fillStyle = 'rgba(255,255,255,.22)'; q.fill(); q.lineWidth = 9; q.strokeStyle = 'rgba(58,46,42,.55)'; q.stroke(); q.setLineDash([15, 11]); q.lineWidth = 6; q.strokeStyle = '#fff'; q.stroke(); }
  thumbs.set(key, c); if (thumbs.size > 24) thumbs.delete(thumbs.keys().next().value); cell.b.prepend(c);
}

/* ---------------- photos, album, end ---------------- */
function photo({ id, shown }) {
  const o = D().album[id]; fx.photo = { t: 0, gold: shown >= CFG.gold }; if (o && o.v >= shown && o.img) return; let img = null;
  try {
    const vis = bodyMesh.visible, keep = [U.shade.value, U.gone.value], side = Math.round(bodyH * 1.34), X = clamp(Math.round(g.pos.x - side / 2), 0, Math.max(0, W - side)), Y = clamp(Math.round(g.pos.y + TOP - side / 2), TOP, TOP + SH - side);
    bodyMesh.visible = true; U.shade.value = U.gone.value = U.gloss.value = 0; U.al.value.set(1, 1, 1); U.squash.value.set(1, 1); U.shear.value.set(0, 0); U.pull.value.set(0, 0); placeBody(g.pos.x, g.pos.y + TOP, fx.turnA); applyCamera(BASE); renderer.render(scene, camera);
    const c = el('canvas'); c.width = c.height = 240; const q = c.getContext('2d'); q.drawImage($('gl'), X * pr, Y * pr, side * pr, side * pr, 0, 0, 240, 240); q.scale(240 / side, 240 / side); q.translate(g.pos.x - X, g.pos.y + TOP - Y); q.rotate(fx.turnA); c2 = q; try { eyes('open'); } finally { c2 = cx2; }
    img = c.toDataURL('image/jpeg', .6); bodyMesh.visible = vis; [U.shade.value, U.gone.value] = keep; glDirty = true;
  } catch (e) { console.warn(e); }
  D().album[id] = { v: Math.max(shown, o ? o.v : 0), img }; g.run.fresh = (g.run.fresh || []).concat(id); (event.got = event.got || new Set()).add(id);
}
function openEnd(mode) {                 // done: the run is over | fill: a photo was added | book: from the title
  const box = $('album'), got = event.got || new Set(); box.innerHTML = ''; let k = 0;
  for (const id of albumIds) { const a = D().album[id], sp = SP.spot(id), e = el('div', 'ph' + (a ? (a.v >= CFG.gold ? ' gold' : '') + (got.has(id) ? ' new' : '') : ' void')); if (a) { e.innerHTML = (a.img ? `<img src="${a.img}" alt="${sp.name}">` : ICON[sp.snack](26)) + `<em>${a.v}</em>`; if (got.has(id)) e.style.animationDelay = (.15 + k++ * .09) + 's'; } else e.innerHTML = `<span class="mute">${ICON[sp.snack](26)}</span>${SP.ROOMS[sp.room].name}`; box.append(e); }
  event.got = new Set(); const miss = albumIds.filter(id => !D().album[id]), dull = albumIds.filter(id => D().album[id] && D().album[id].v < CFG.gold), T = g.run ? g.run.time : 0;
  $('eh').textContent = mode === 'done' ? `다 먹었다! ${Math.floor(T / 60)}분 ${Math.floor(T % 60)}초` : `사진첩 ${have()}/${albumIds.length}`; $('letter').style.display = mode === 'done' ? '' : 'none';
  $('none').textContent = miss.length ? `아직 못 숨은 자리 ${miss.length}곳` : dull.length ? `금색 사진까지 ${dull.length}장` : '모두 감쪽!'; const to = miss[0] || dull[0]; $('fillgo').style.display = to && (mode !== 'book' || D().best) ? '' : 'none'; $('fillgo').textContent = miss.length ? '빈 자리 채우러 가기' : '금색 채우러 가기'; $('fillgo').dataset.room = to ? SP.spot(to).room : 0;
  $('again').textContent = mode === 'book' ? '닫기' : '처음부터 다시'; $('again').dataset.m = mode; $('end').classList.add('on');
}
function openTitle() { g.phase = 'title'; g.spot = null; stage.dataset.p = 'title'; for (const i of ['room', 'gift', 'end', 'paused']) $(i).classList.remove('on'); hold('pause', false); $('title').classList.add('on'); const r = D().run; $('go').textContent = r ? '이어 하기' : '시작'; $('anew').hidden = !r; $('book').textContent = `사진첩 ${have()}/${albumIds.length}`; $('blocked').hidden = save.ok; A.musicOn(false); glDirty = true; }
const begin = run => { $('title').classList.remove('on'); $('end').classList.remove('on'); from = null; g.start(run && JSON.parse(JSON.stringify(run))); };

/* ---------------- input: one finger ---------------- */
let ptr = null, hint = { key: '', t: 0 };
const local = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, half = () => g.pose ? [body.H / 2, body.W / 2] : [body.W / 2, body.H / 2];
/* the part under the finger as it is SEEN now, also in the middle of a turn */
function partSeen(x, y) { if (fx.turnT >= CFG.tTurn) return g.partAt(x, y); const q = unrot(x - g.pos.x, y - g.pos.y); return body.partAt(q[0], q[1], 0, CFG.bodyPad); }
function down(e) {
  const t0 = performance.now(); e.preventDefault(); A.init(); if (ptr || heldBy.size) return; const p = local(e); if (g.hurry()) return;
  if (g.phase !== 'paint' || p.y < TOP || p.y >= VH - BOT) return; const part = partSeen(p.x, p.y - TOP);
  if (part < 0) { fx.look = { x: Math.sign(p.x - g.pos.x) * Math.min(1, Math.abs(p.x - g.pos.x) / 60), y: clamp((p.y - TOP - g.pos.y) / 90, -1, 1), t: .8 }; fx.bounce = 0; fx.squashT = 0; fx.squash = .05; A.play('wobble'); glDirty = true; alive(.7); stats.pending = t0; ptr = { id: e.pointerId, mode: 'bg', x: p.x, y: p.y }; try { ov.setPointerCapture(e.pointerId); } catch (_) {} return; }
  ptr = { id: e.pointerId, mode: 'body', part, sx: p.x, sy: p.y, x: p.x, y: p.y, t0: e.timeStamp || t0, far: 0, moved: false, from: { x: g.pos.x, y: g.pos.y } }; try { ov.setPointerCapture(e.pointerId); } catch (_) {}
  const l = unrot(p.x - pose.x, p.y - pose.y); U.dent.value.set(l[0], l[1], 0); fx.dent = .45; fx.dentTo = 1; A.play('press'); glDirty = true; alive(.6); stats.pending = t0;
}
function move(e) {
  if (!ptr || e.pointerId !== ptr.id) return; const p = local(e), dx = p.x - ptr.x, dy = p.y - ptr.y, now = e.timeStamp || performance.now(); ptr.x = p.x; ptr.y = p.y; if (ptr.mode !== 'body') return; alive(.4);
  const X = p.x - ptr.sx, Y = p.y - ptr.sy, d = Math.hypot(X, Y); ptr.far = Math.max(ptr.far, d);
  if (!ptr.moved) { if (g.turning > 0 || g.phase !== 'paint' || d <= (now - ptr.t0 > CFG.slowS * 1000 ? CFG.tapSlow : CFG.tap)) return; ptr.moved = true; ptr.from = { x: g.pos.x, y: g.pos.y }; fx.snap = { x: -X, y: -Y, t: 0, d: CFG.catchUp }; fx.dentTo = 0; hud(); }     // the first px are caught up at once
  g.slide(ptr.from.x + X, ptr.from.y + Y); fx.vel.x = lerp(fx.vel.x, dx, .4); fx.vel.y = lerp(fx.vel.y, dy, .4); glDirty = true;
}
function up(e, cancelled) {
  if (!ptr || e.pointerId !== ptr.id) return; if (!cancelled) move(e); const q = ptr; ptr = null; fx.dentTo = 0; glDirty = true; alive(1); if (q.mode !== 'body' || g.phase !== 'paint') return;
  const quick = !cancelled && q.far <= CFG.tapQuick && (e.timeStamp || performance.now()) - q.t0 < CFG.quickS * 1000;
  if (q.moved) { if (quick) { g.slideEnd(q.from); g.soak(q.part, q.sx, q.sy - TOP); } else g.slideEnd(); } else if (!cancelled) g.soak(q.part, q.sx, q.sy - TOP);
}
ov.addEventListener('pointerdown', down); ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', e => up(e)); ov.addEventListener('pointercancel', e => up(e, true));
for (const t of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
const press = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); A.init(); fn(e); }), tapdown = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (ptr || heldBy.size) return; A.init(); const t = performance.now(); if (fn() !== false) { stats.pending = t; glDirty = true; } });
tapdown('ice', () => g.ice()); tapdown('turn', () => g.turn()); press('other', () => { if (!ptr && !heldBy.size) { from = null; g.leave(); } });
press('go', () => { A.play('door'); begin(D().run); }); press('anew', () => { A.play('door'); begin(null); }); press('book', () => openEnd('book'));
press('again', e => { if ($('again').dataset.m === 'book') $('end').classList.remove('on'); else begin(null); });
press('fillgo', () => { $('title').classList.remove('on'); $('end').classList.remove('on'); from = null; g.fill(+$('fillgo').dataset.room, D().gifts); });
press('pause', () => { if (ptr) return; $('paused').classList.add('on'); hold('pause', true); }); press('cont', () => { $('paused').classList.remove('on'); hold('pause', false); }); press('home', () => { store(); openTitle(); });
A.setOn(D().sound); window.GameMeta.soundToggle({ button: $('snd'), get: () => D().sound, set: v => { D().sound = v; save.save(); }, onChange: v => { A.init(); A.setOn(v); } });
document.addEventListener('visibilitychange', () => { hold('hidden', document.hidden); if (document.hidden && ptr) { const q = ptr; ptr = null; fx.dentTo = 0; if (q.moved) g.slideEnd(); } });

/* ---------------- frame ---------------- */
let last = 0;
function deform(x, y) {                  // same as the vertex shader, for the eyes and outlines
  const sh = U.shear.value, L = Math.hypot(sh.x, sh.y); if (L > .01) { const k = (x * sh.x + y * sh.y) / L / body.H; x += sh.x * k; y += sh.y * k; }
  const p = U.pull.value, gr = U.grab.value, e = Math.exp(-((x - gr.x) ** 2 + (y - gr.y) ** 2) / (2 * gr.z * gr.z)); x += p.x * e; y += p.y * e; const q = U.squash.value; return [x * q.x, (y - body.H / 2) * q.y + body.H / 2];
}
function rot(x, y) { const c = Math.cos(fx.turnA), s = Math.sin(fx.turnA); return [x * c - y * s, x * s + y * c]; }
function unrot(x, y) { const c = Math.cos(fx.turnA), s = Math.sin(fx.turnA); return [x * c + y * s, -x * s + y * c]; }
const pose = { x: 0, y: 0, hop: 0 };     // body centre in base px (stage)
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - last) / 1000 || 0); last = now; stats.frames++; if (!glOK) return;
  if (g.phase === 'title') { drawTitle(now / 1000); return; }
  const dt = heldBy.size ? 0 : real * speed, was = g.phase; if (dt) g.tick(dt); if (sayT > 0 && (sayT -= dt) <= 0) say('');
  if (g.phase === 'paint' && was === 'paint' && real < .1 && !heldBy.size) { fps.n++; fps.t += real; }
  if (g.phase === 'room') { if (todo.length) thumb(todo.shift()); clear(); return; }
  if (!g.spot || ['done', 'album', 'gift', 'door'].includes(g.phase)) { clear(); if (g.phase === 'door') drawDoor(); return; }
  animate(dt); draw(dt); if (g.phase === 'arrive') $('room').classList.toggle('on', $('room').classList.contains('out') && g.t < .18);
  if (stats.pending) { stats.latency.push(performance.now() - stats.pending); stats.pending = 0; if (stats.latency.length > 200) stats.latency.shift(); }
}
const clear = () => { c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, ov.width, ov.height); c2.setTransform(pr, 0, 0, pr, 0, 0); };
const PY = [-.36, 0, .33];
function animate(dt) {
  for (const k of ['squashT', 'soakT', 'glossT', 'jellyT', 'sweep', 'no', 'xray', 'flash', 'turnT', 'taut', 'bounce', 'puffT', 'goldT']) fx[k] += dt;
  const c = g.pos, P = g.phase, t = g.t; if (performance.now() < animUntil || P !== 'paint' || fx.soakT < .6) glDirty = true;
  pose.x = c.x + fx.over.x; pose.y = c.y + TOP + fx.over.y; pose.hop = 0;
  if (fx.snap) { fx.snap.t += dt; const u = fx.snap.t / fx.snap.d, q = 1 - out3(u); pose.x += fx.snap.x * q; pose.y += fx.snap.y * q; if (u >= 1) fx.snap = null; glDirty = true; }
  { const to = g.pose * Math.PI / 2, u = fx.turnT / CFG.tTurn, dir = Math.sign(to - fx.turnFrom) || 0;     // turning: 90 degrees, 5 more, and back
    if (u < 1) { const e = 1 - Math.pow(1 - u, 2.2); fx.turnA = lerp(fx.turnFrom, to, e) + dir * .087 * e * e; glDirty = true; } else if (fx.turnT < .5 && P === 'paint') { fx.turnA = to + dir * .087 * Math.exp(-(fx.turnT - CFG.tTurn) * 26) * Math.cos((fx.turnT - CFG.tTurn) * 30); glDirty = true; } else fx.turnA = to; }
  let sq = fx.squashT < .4 ? fx.squash * Math.exp(-fx.squashT * 9) * Math.cos(fx.squashT * 26) : 0, sx = 1 + sq, sy = 1 - sq * 1.1;
  if (fx.bounce < .5) { const q = Math.sin(fx.bounce * 22) * .05 * (1 - fx.bounce / .5); sx -= q; sy += q; glDirty = true; }
  U.jelly.value.z = fx.jellyT < .25 ? 6 * Math.exp(-fx.jellyT * 12) * Math.min(1, fx.jellyT * 60) : 0; U.jelly.value.w = fx.jellyT;
  if (fx.dent !== fx.dentTo) { fx.dent = Math.abs(fx.dentTo - fx.dent) < .02 ? fx.dentTo : lerp(fx.dent, fx.dentTo, 1 - Math.exp(-dt * (fx.dentTo ? 40 : 22))); glDirty = true; } U.dent.value.z = P === 'paint' ? fx.dent : 0;
  const sp = clamp(fx.soakT / CFG.tSoak, 0, 1); for (let i = 0; i < 3; i++) if (U.sp.value[i].z < 1) U.sp.value[i].z = sp >= .999 ? 1 : Math.max(.03, ease(sp * .5 + .5) * 2 - 1) * .97;
  U.gloss.value = fx.glossT < .4 ? Math.pow(1 - fx.glossT / .4, 1.5) : 0;
  const dragging = ptr && ptr.mode === 'body' && ptr.moved, f = Math.exp(-dt * 14); fx.vel.x *= f; fx.vel.y *= f; const v = Math.hypot(fx.vel.x, fx.vel.y); if (dragging) A.slide(v); else if (v > .01) { fx.vel.x *= .5; fx.vel.y *= .5; }
  const rub = Math.hypot(fx.over.x, fx.over.y); { const l = unrot(clamp(fx.vel.x * 1.1, -9, 9) + fx.over.x * .8, clamp(fx.vel.y * 1.1, -9, 9) + fx.over.y * .8); U.shear.value.set(l[0], l[1]); } if (v > .05 || rub > .1) glDirty = true;
  if (fx.no < .45) { U.shear.value.x += Math.sin(fx.no * 42) * 16 * (1 - fx.no / .45); pose.x += Math.sin(fx.no * 42) * 5 * (1 - fx.no / .45); glDirty = true; }
  { const x = P === 'paint' && fx.xray < CFG.tXray ? (fx.xray < .75 ? .2 : lerp(.2, 1, (fx.xray - .75) / .25)) : 1;      // see-through: while sliding; white parts stay a little so; and once after being seen
    [0, 1, 2].forEach(i => { const a = Math.min(x, P !== 'paint' ? 1 : dragging ? (g.paints[i] ? CFG.slideSoaked : CFG.slideWhite) : fx.slid && !g.paints[i] ? CFG.restWhite : 1), o = U.al.value.getComponent(i), w = P !== 'paint' || fx.xray < CFG.tXray || Math.abs(a - o) < .02 ? a : lerp(o, a, 1 - Math.exp(-dt * 26)); if (w !== o) { U.al.value.setComponent(i, w); glDirty = true; } }); if (fx.xray < 1.1) glDirty = true; }
  U.pull.value.set(0, 0); U.shade.value = 0; U.puff.value = 0; U.gone.value = 0; bodyMesh.visible = true;
  // camera: always k * base + t
  let k = 1, tx = 0, ty = 0; const fxx = c.x, fyy = c.y + TOP, mid = TOP + SH / 2, aim = (kk, X, Y) => { k = kk; tx = X - kk * fxx; ty = Y - kk * fyy; }, once = (n, u, at, fn) => { if (u >= at && !fx.cue[n]) { fx.cue[n] = 1; fn(); } };
  if (P === 'arrive') {
    const z = ease(seg(t, .05, .85)), h = seg(t, .1, .95), v0 = from || { k: .62, tx: W * .19, ty: mid * .38 }; k = Math.exp(lerp(Math.log(v0.k), 0, z)); const q = (k - v0.k) / ((1 - v0.k) || 1); tx = lerp(v0.tx, 0, q); ty = lerp(v0.ty, 0, q);
    const n = 3, a0 = h * n, i = Math.floor(a0), a = a0 - i, x0 = fxx < W / 2 ? W + 150 : -150; pose.x = lerp(x0, fxx, h); pose.hop = h < 1 ? Math.sin(a * Math.PI) * 60 : 0; once('h' + i, t, .1, () => { if (i && i < 3) A.play('hop'); });
    if (h < 1) { sy = 1 + Math.sin(a * Math.PI) * .10 - .05; sx = 2 - sy; } else once('slap', 1, 0, () => { A.play('slap'); buzz(12); fx.squash = .16; fx.squashT = 0; fx.jellyT = 0; U.jelly.value.set(0, 0, 0, 0); dust(12); }); U.shade.value = 1 - seg(t, .95, 1.1);
  }
  if (P === 'gaze') {
    const u = g.knock ? t - CFG.tKnock : t; if (g.knock) once('k', t, .1, () => { A.play('knob'); say('철컥…', .8); });
    if (g.verdict) {                     // "착": pressed flat, a breath of dust, then gone from the outline inwards
      const s = seg(t, 0, .06), r = seg(t, .06, CFG.tVanish); sx = 1 + Math.sin(s * Math.PI) * .055; sy = 1 + Math.sin(s * Math.PI) * .045; once('d', t, .05, () => dust(16)); U.gone.value = r; U.gloss.value = .5 * Math.sin(seg(t, 0, .2) * Math.PI); if (t >= CFG.tVanish) bodyMesh.visible = false;
      const b = Math.sin(seg(t, .02, .2) * Math.PI) * .018; aim(1 + b, fxx, fyy);
    }
    if (g.again) { once('o', u, .05, () => A.play('door')); once('h', u, .5, () => { A.play('heart'); buzz([20, 120, 20]); }); }
    else { once('o', u, .3, () => A.play('door')); once('s', u, .55, () => A.play('step', .9)); once('s2', u, .85, () => A.play('step', 1)); once('h', u, 1.0, () => { A.play('heart'); buzz([20, 120, 20]); }); once('h2', u, 1.35, () => A.play('heart')); if (g.verdict) once('g', u, 1.6, () => A.play('step', .6)); }
    if (u > .25) { const a = ease(seg(u, .25, .5)) * (g.verdict ? 1 - ease(seg(u, g.dur - (g.knock ? CFG.tKnock : 0) - .3, g.dur - (g.knock ? CFG.tKnock : 0))) : 1), sweep = Math.cos(seg(u, .3, g.again ? .95 : 1.55) * Math.PI) * 38, stop = g.verdict ? 0 : ease(seg(u, 1.0, 1.25)), k0 = lerp(1, .86, a); aim(lerp(k0, 1.06, stop), lerp(lerp(fxx, W / 2 + (fxx - W / 2) * .86, a) + sweep * a, lerp(fxx, W / 2, .4), stop), lerp(lerp(fyy, mid + (fyy - mid) * .86, a), fyy, stop)); }
  }
  if (P === 'caught') {
    const part = g.reason.part, py = PY[part] * body.H, z = out3(seg(t, 0, .2)) * (1 - ease(seg(t, .85, 1.25))); aim(lerp(1, 1.34, z), lerp(fxx, W / 2, z), lerp(fyy, VH * .43, z));
    once('p', t, .28, () => A.play('stretch')); once('b', t, .78, () => { A.play('boing'); buzz(40); fx.squash = .22; fx.squashT = 0; fx.jellyT = 0; U.jelly.value.set(0, py, 0, 0); }); once('e', t, 1.0, () => say('안경… 안경…', 1.1));
    const pl = t < .78 ? ease(seg(t, .3, .74)) : 0; U.grab.value.set(body.W * .16, py, 36); { const l = unrot(W * .30 * pl, W * .26 * pl); U.pull.value.set(l[0], l[1]); } fx.hand = pl;
  }
  if (P === 'eat') {
    const ids = g.spot.feast ? [g.look] : Array.from({ length: g.ate }, (_, i) => i), n = ids.length, gap = .27;
    if (!g.spot.feast) once('pop', t, .08, () => { if (g.pose) { fx.turnFrom = fx.turnA; fx.turnT = 0; } bare(); fx.squash = -.22; fx.squashT = 0; A.play('hop'); dust(8); }); U.shade.value = g.spot.feast ? .5 * seg(t, .08, .18) : seg(t, .08, .18); if (!g.spot.feast && t >= .08) fx.turnA = g.pose * Math.PI / 2 * (1 - out3(seg(t, .08, .26)));
    pose.hop = t < .45 ? Math.sin(seg(t, .08, .42) * Math.PI) * 26 : 0; U.gone.value = 0;
    ids.forEach((id, i) => { once('f' + i, t, .32 + i * gap, () => { if (pieces3d[id]) pieces3d[id].visible = false; }); once('e' + i, t, .50 + i * gap, () => { fx.puffT = 0; fx.squash = .1; fx.squashT = 0; A.play('bite', g.spot.snack); buzz(10); fx.flyers.push({ t: 0, last: i === n - 1 }); for (let q = 0; q < 5; q++) fx.drops.push({ x: pose.x, y: pose.y - body.H * .2, vx: (Math.random() - .5) * 260, vy: -120 - Math.random() * 90, r: 2 + Math.random() * 2.5, t: 0, c: '#D9A866' }); }); });
    U.puff.value = .16 * Math.min(1, t > .5 ? 1 : 0) * (1 + .5 * Math.sin(fx.puffT * 26) * Math.exp(-fx.puffT * 5));
  }
  if (P === 'change') for (const [i, d] of dropping.entries()) { const at = .15 + (i % 8) * .14, u = seg(t, at, at + .28); d.m.position.y = d.y + (1 - out3(u)) * 3.2 * (u < 1 ? 1 : 0); once('p' + i, t, at + .22, () => { if (i % 2 === 0) A.play('place'); }); }
  view.k = k; view.tx = tx; view.ty = ty; U.squash.value.set(sx, sy);
  if (P !== 'gaze') { const tgt = g.score.value; fx.meter = Math.abs(tgt - fx.meter) < .3 ? tgt : lerp(fx.meter, tgt, 1 - Math.exp(-dt * 26)); $('fill').style.transform = `scaleX(${fx.meter / 100})`; $('pct').textContent = (fx.meter === tgt ? g.score.shown : Math.floor(fx.meter)) + '%'; }
  if (P === 'paint' && g.clockMax) $('face').style.left = (1 - g.clock / g.clockMax) * 100 + '%';
  placeBody(pose.x, pose.y - pose.hop, fx.turnA);
}
function placeBody(x, y, a) { bodyMesh.position.set((x - geo.fx) / geo.H, -(y - TOP - geo.fy) / geo.H, 0); bodyMesh.rotation.z = -a; bodyMesh.scale.setScalar(1 / geo.H); }
function dust(n) { const h = half(); for (let i = 0; i < n; i++) { const a = i / n * 6.28, x = Math.cos(a), y = Math.sin(a); fx.drops.push({ x: g.pos.x + x * h[0], y: g.pos.y + TOP + y * h[1], vx: x * 110, vy: y * 110, r: 3 + Math.random() * 3, t: .12, c: '#FFFBF1', dust: 1 }); } }

/* ---------------- 2D overlay ---------------- */
const toScreen = (x, y) => [view.k * x + view.tx, view.k * y + view.ty], outline = () => S.ROWS.map(v => S.mapUV(1, v, body.W, body.H)).concat(S.ROWS.slice().reverse().map(v => S.mapUV(-1, v, body.W, body.H)));
function path(poly) { c2.beginPath(); poly.forEach((p, i) => { const q = deform(p[0], p[1]); i ? c2.lineTo(q[0], q[1]) : c2.moveTo(q[0], q[1]); }); c2.closePath(); }
function inBody(fn) { c2.save(); c2.translate(...toScreen(pose.x, pose.y - pose.hop)); c2.scale(view.k, view.k); c2.rotate(fx.turnA); fn(); c2.restore(); }
function hand(x, y, press, a) {          // teaching hand; the finger tip is at x,y
  c2.save(); c2.globalAlpha = a; c2.translate(x, y); c2.rotate(-.35); c2.scale(1 - press * .08, 1 - press * .08); c2.lineJoin = 'round'; c2.beginPath(); c2.moveTo(-9, 8); c2.arc(0, 8, 9, Math.PI, 0); c2.lineTo(9, 38); c2.quadraticCurveTo(28, 34, 34, 44); c2.quadraticCurveTo(40, 74, 24, 88); c2.lineTo(-8, 88); c2.quadraticCurveTo(-20, 74, -27, 58); c2.quadraticCurveTo(-26, 46, -9, 54); c2.closePath();
  c2.lineWidth = 9; c2.strokeStyle = 'rgba(255,255,255,.95)'; c2.stroke(); c2.fillStyle = '#FFE3CF'; c2.fill(); c2.lineWidth = 3; c2.strokeStyle = INK; c2.stroke(); c2.beginPath(); for (const q of [13, 22]) { c2.moveTo(q, 46); c2.lineTo(q, 58); } c2.stroke(); c2.restore();
}
const ring = (x, y, r, a) => { c2.save(); c2.globalAlpha = a; c2.lineWidth = 6; c2.strokeStyle = '#fff'; c2.beginPath(); c2.arc(x, y, r, 0, 7); c2.stroke(); c2.lineWidth = 2.5; c2.strokeStyle = INK; c2.stroke(); c2.restore(); };
function arrow(x, y, ang, s) { c2.save(); c2.translate(x, y); c2.rotate(ang); c2.scale(s, s); c2.beginPath(); c2.moveTo(-18, -8); c2.lineTo(2, -8); c2.lineTo(2, -20); c2.lineTo(24, 0); c2.lineTo(2, 20); c2.lineTo(2, 8); c2.lineTo(-18, 8); c2.closePath(); c2.lineJoin = 'round'; c2.lineWidth = 8; c2.strokeStyle = '#fff'; c2.stroke(); c2.fillStyle = '#E0402E'; c2.fill(); c2.lineWidth = 2.5; c2.strokeStyle = INK; c2.stroke(); c2.restore(); }
function glove(x, y, ang, pinch, len) {  // the owner's hand: yellow rubber glove, pink knitted sleeve; the pinch is at x,y
  c2.save(); c2.translate(x, y); c2.rotate(ang); c2.lineWidth = 4; c2.strokeStyle = INK; c2.lineJoin = c2.lineCap = 'round'; c2.fillStyle = '#F0A3B0'; c2.beginPath(); c2.roundRect(-46, 150, 92, len || 500, 18); c2.fill(); c2.stroke(); c2.lineWidth = 2; c2.beginPath(); for (let i = -30; i < 40; i += 15) { c2.moveTo(i, 156); c2.lineTo(i, 186); } c2.stroke(); c2.lineWidth = 4;
  c2.fillStyle = '#F7CF3F'; c2.beginPath(); c2.moveTo(-40, 158); c2.quadraticCurveTo(-62, 100, -46, 62); c2.quadraticCurveTo(-40, 26, -8 - pinch * 14, 2); c2.quadraticCurveTo(2 - pinch * 14, -6, 5 - pinch * 14, 6); c2.quadraticCurveTo(-8, 34, -4, 54); c2.quadraticCurveTo(10, 28, 6 + pinch * 14, 6); c2.quadraticCurveTo(12 + pinch * 14, -8, 24 + pinch * 14, 4); c2.quadraticCurveTo(52, 34, 58, 70); c2.quadraticCurveTo(62, 116, 42, 158); c2.closePath(); c2.fill(); c2.stroke(); c2.fillStyle = 'rgba(255,255,255,.5)'; c2.beginPath(); c2.ellipse(-36, 88, 6, 20, .2, 0, 7); c2.fill(); c2.restore();
}
const imgs = {}; function icon(name, x, y, s, a) { let i = imgs[name + a]; if (!i) { i = imgs[name + a] = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(ICON[name](64, a)); } if (i.complete && i.naturalWidth) c2.drawImage(i, x - s / 2, y - s / 2, s, s); }
function eyes(force) {
  const P = g.phase, t = g.t, now = performance.now() / 1000; let mode = 'open', lx = Math.sin(now * .9) * 2.4, ly = Math.cos(now * .7) * 1.2, a = 1;
  if (ptr && ptr.mode === 'body') { const d = Math.hypot(ptr.x - pose.x, ptr.y - pose.y) || 1; lx = (ptr.x - pose.x) / d * 4; ly = (ptr.y - pose.y) / d * 4; mode = 'squeeze'; }
  if (fx.look.t > 0) { fx.look.t -= .016; lx = fx.look.x * 4; ly = fx.look.y * 4; } if (now % 3.4 < .13 || fx.soakT < .12) mode = 'shut';
  [lx, ly] = unrot(lx, ly); if (fx.turnT < .34) { const q = fx.turnFrom - g.pose * Math.PI / 2, k = 5 * (1 - fx.turnT / .34); lx += q * k * .3; ly -= Math.abs(q) * k * .5; }
  if (P === 'gaze' && g.verdict) { mode = t < .14 ? 'squeeze' : 'shut'; a = 1 - seg(t, .20, CFG.tVanish); } else if (P === 'gaze') mode = 'wide'; if (P === 'caught') mode = t < 1.2 ? 'wide' : 'open'; if (P === 'eat') mode = t > .15 ? 'happy' : 'open';
  if (force) { mode = force; a = 1; lx = ly = 0; } if (a <= 0) return; face(mode, lx, ly, a, U.shade.value > .5 && !force, P === 'eat' && fx.puffT < .22, t);
}
function face(mode, lx, ly, a, soft, chew, t) {
  c2.save(); c2.globalAlpha = a; const R = body.H * .047;
  for (const s of [-1, 1]) {
    const [x, y] = deform(s * body.W * .15, -body.H * .27); c2.save(); c2.translate(x, y); c2.lineCap = 'round';
    if (mode === 'shut' || mode === 'happy') { c2.lineWidth = 3.4; c2.strokeStyle = INK; c2.beginPath(); mode === 'happy' ? c2.arc(0, 4, R * .8, Math.PI * 1.1, Math.PI * 1.9) : c2.arc(0, -3, R * .8, Math.PI * .15, Math.PI * .85); c2.stroke(); }
    else { const r = mode === 'wide' ? R * 1.45 : R, h = mode === 'squeeze' ? .72 : 1; c2.fillStyle = '#fff'; c2.strokeStyle = INK; c2.lineWidth = 2.4; c2.beginPath(); c2.ellipse(0, 0, r, r * h, 0, 0, 7); c2.fill(); c2.stroke(); c2.fillStyle = INK; c2.beginPath(); c2.arc(mode === 'wide' ? 0 : lx, mode === 'wide' ? 0 : ly * h, r * (mode === 'wide' ? .28 : .5), 0, 7); c2.fill(); } c2.restore();
  }
  if (soft) { c2.fillStyle = 'rgba(240,130,130,.5)'; for (const s of [-1, 1]) { const [x, y] = deform(s * body.W * .30, -body.H * .19); c2.beginPath(); c2.ellipse(x, y, 13, 8, 0, 0, 7); c2.fill(); } c2.strokeStyle = INK; c2.lineWidth = 3; const [mx, my] = deform(0, -body.H * .19); c2.beginPath(); chew ? c2.ellipse(mx, my, 7, 6 + Math.sin(t * 40) * 4, 0, 0, 7) : c2.arc(mx, my - 5, 7, .3, 2.84); c2.stroke(); }
  c2.restore();
}
function draw(dt) {
  if (glDirty) { applyCamera(view); renderer.render(scene, camera); glDirty = performance.now() < animUntil; } clear();
  const now = performance.now() / 1000, P = g.phase, t = g.t, bob = Math.sin(now * 5) * .5 + .5, R = g.reason, drag = ptr && ptr.mode === 'body' && ptr.moved; strand();
  if (P === 'paint') inBody(() => {      // where the parts end: only while it means something
    if (drag || g.paints.some(p => !p)) { c2.setLineDash([5, 6]); c2.lineWidth = 2; for (const s of [CFG.seam1, CFG.seam2]) { const a = S.mapUV(-1, s, body.W, body.H), b = S.mapUV(1, s, body.W, body.H); c2.strokeStyle = 'rgba(255,255,255,.8)'; c2.lineDashOffset = 0; c2.beginPath(); c2.moveTo(a[0] + 4, a[1]); c2.lineTo(b[0] - 4, b[1]); c2.stroke(); c2.strokeStyle = 'rgba(58,46,42,.7)'; c2.lineDashOffset = 5.5; c2.stroke(); } c2.setLineDash([]); }
    if (drag) { path(outline()); c2.lineWidth = 2; c2.strokeStyle = 'rgba(255,255,255,.85)'; c2.stroke(); for (const s of [CFG.seam1, CFG.seam2]) for (const q of [-1, 1]) { const x = q * (body.W / 2 + 4), y = (s - .5) * body.H; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + q * 13, y); c2.lineWidth = 6; c2.strokeStyle = 'rgba(255,255,255,.9)'; c2.stroke(); c2.lineWidth = 2.5; c2.strokeStyle = INK; c2.stroke(); } }
    if (fx.bounce < .45) partPoly.forEach((q, i) => { const u = seg(fx.bounce, i * .07, i * .07 + .28); if (u > 0 && u < 1) { path(q); c2.lineWidth = 5 * Math.sin(u * Math.PI); c2.strokeStyle = '#fff'; c2.stroke(); } });
  });
  if (R && (P === 'caught' && t < 1.1 || P === 'paint' && !drag)) reason(R, now);
  if (fx.blink) { const b = fx.blink; b.t += dt; if (b.t > .8) fx.blink = null; else if (Math.floor(b.t / .2) % 2 === 0) inBody(() => { path(partPoly[b.part]); c2.fillStyle = 'rgba(224,64,46,.35)'; c2.fill(); c2.lineWidth = 4; c2.strokeStyle = '#E0402E'; c2.stroke(); }); }
  if (P === 'paint' && fx.sweep < .3 * fx.sweeps) sweepLight((fx.sweep % .3) / .3);
  inBody(() => eyes());
  if (fx.goldT < .7 && P === 'paint') { const u = fx.goldT / .7, s = 1 + (1 - out3(u * 1.6)) * .5, h = half(), a = 1 - seg(u, .7, 1); c2.save(); c2.globalAlpha = a; c2.translate(pose.x, pose.y); c2.scale(s, s); c2.beginPath(); c2.roundRect(-h[0] - 12, -h[1] - 12, h[0] * 2 + 24, h[1] * 2 + 24, 12); c2.lineWidth = 13; c2.strokeStyle = INK; c2.stroke(); c2.lineWidth = 8; c2.strokeStyle = '#FFD04A'; c2.stroke(); c2.restore(); }
  for (const d of fx.drops) { d.t += dt; const v = d.dust ? Math.exp(-dt * 6) : 1; if (!d.dust) d.vy += 900 * dt; d.vx *= v; d.vy *= v; d.x += d.vx * dt; d.y += d.vy * dt; const a = 1 - d.t / .5; if (a > 0) { const p = toScreen(d.x, d.y); c2.globalAlpha = Math.min(1, a * 2) * (d.dust ? .7 : 1); c2.fillStyle = d.c; c2.beginPath(); c2.arc(p[0], p[1], d.r * (.5 + a * .5) * view.k, 0, 7); c2.fill(); c2.globalAlpha = 1; } } fx.drops = fx.drops.filter(d => d.t < .5);
  if (P === 'paint') guide(now, bob);
  if (P === 'eat') eatFx(t, dt); if (P === 'gaze') gazeFx(t); if (P === 'caught') caughtFx(t); if (P === 'change') changeFx(t);
  if (fx.flash < .7) { const u = fx.flash / .7; c2.strokeStyle = `rgba(255,205,70,${1 - u})`; c2.lineWidth = 26 * (1 - u) + 6; c2.strokeRect(0, 0, W, VH); c2.font = '900 54px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 10; c2.lineJoin = 'round'; c2.strokeStyle = `rgba(58,46,42,${1 - u})`; c2.fillStyle = `rgba(255,215,106,${1 - u})`; c2.strokeText('감쪽!', W / 2, VH * .80 - u * 30); c2.fillText('감쪽!', W / 2, VH * .80 - u * 30); }
}
function sweepLight(u) {                 // the light that runs along what has just joined up; along the stripes if they did
  inBody(() => { const X = lerp(-body.W * .95, body.W * .95, ease(u)), grad = (a, b, c, d) => { const q = c2.createLinearGradient(a, b, c, d); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); return q; };
    c2.strokeStyle = grad(X - 70, 0, X + 70, 0); c2.lineWidth = 5; for (const [i, s] of [[0, CFG.seam1], [1, CFG.seam2]]) if (g.paints[i] && g.paints[i + 1]) { const y = (s - .5) * body.H; c2.beginPath(); c2.moveTo(X - 70, y); c2.lineTo(X + 70, y); c2.stroke(); } path(outline()); c2.strokeStyle = grad(X - 60, -60, X + 60, 60); c2.lineWidth = 3; c2.stroke(); });
  g.paints.forEach((p, i) => { if (!p || p.kind !== 'pattern') return; c2.save(); c2.lineWidth = 4; for (const [a, b] of lineEnds(i)) { const q = u * 1.4 - .2; c2.strokeStyle = 'rgba(255,255,255,.95)'; c2.beginPath(); c2.moveTo(lerp(a[0], b[0], clamp(q, 0, 1)), lerp(a[1], b[1], clamp(q, 0, 1))); c2.lineTo(lerp(a[0], b[0], clamp(q + .25, 0, 1)), lerp(a[1], b[1], clamp(q + .25, 0, 1))); c2.stroke(); } c2.restore(); });
}
/* both ends of every stripe border inside one part, in stage px */
function lineEnds(i) {
  const p = g.paints[i], vert = (p.axis !== 'y') === (p.at === g.pose), per = (p.px < 1e5 ? p.px : p.py) / 2, out = []; for (let k = -6; k <= 6; k++) { let a = null, b = null; for (let s = -body.H; s <= body.H; s += 3) { const x = vert ? k * per : s, y = vert ? s : k * per; if (body.partAt(x, y, g.pose) === i) { b = [pose.x + x, pose.y + y]; a = a || b; } } if (a && Math.hypot(a[0] - b[0], a[1] - b[1]) > 8) out.push([a, b]); } return out;
}
function reason(R, now) {
  const on = Math.floor(now * 2.6) % 2 === 0, poly = (a, w) => inBody(() => { path(partPoly[R.part]); if (a) { c2.fillStyle = `rgba(224,64,46,${a})`; c2.fill(); } c2.setLineDash([9, 7]); c2.lineDashOffset = -now * 24; c2.lineWidth = w + 2.5; c2.strokeStyle = 'rgba(255,255,255,.9)'; c2.stroke(); c2.lineWidth = w; c2.strokeStyle = '#E0402E'; c2.stroke(); });
  if (g.phase === 'caught') { poly(0, 3.5); return; }
  if (R.kind === 'place') { poly(0, 2.5); const c = body.cells[g.pose].mid; c2.save(); c2.beginPath(); for (let i = 0, k = 0, j = 0; i < c.n; i++) if (c.p[i] === R.part) { if (R.rest[j] === k) { c2.rect(pose.x + c.x[i] - 1.5, pose.y + c.y[i] - 1.5, 4.2, 4.2); j++; } k++; } c2.clip(); c2.fillStyle = 'rgba(255,255,255,.30)'; c2.fillRect(pose.x - 130, pose.y - 130, 260, 260); c2.lineWidth = 3.4; c2.strokeStyle = '#D8301E'; c2.beginPath(); for (let i = -30; i < 30; i++) { c2.moveTo(pose.x + i * 10, pose.y - 130); c2.lineTo(pose.x + i * 10 - 130, pose.y + 130); } c2.stroke(); c2.restore(); }
  else if (R.kind === 'line') { if (on) for (const e of lineEnds(R.part)) for (const p of e) { c2.beginPath(); c2.arc(p[0], p[1], 6, 0, 7); c2.fillStyle = '#fff'; c2.fill(); c2.beginPath(); c2.arc(p[0], p[1], 4, 0, 7); c2.fillStyle = '#E0402E'; c2.fill(); } }
  else poly(on ? .28 : 0, 3.5);
}
function guide(now, bob) {
  const m = !ptr && !g.lesson && g.lineArrow(); if (m) arrows(m, bob); const L = g.lesson; if (ptr || !L || g.turning > 0) return; const C = g.pos, u = (now * .55) % 1;
  if (L.type === 'tap') { const o = rot(body.W * .20, [-.30, .02, .33][L.part] * body.H), d = Math.abs(Math.sin(now * 3.2)); hand(C.x + o[0], C.y + TOP + o[1] + d * 14, 1 - d, 1); if (d < .35) ring(C.x + o[0], C.y + TOP + o[1], 26 * (1 - d), .9 - d * 2); }
  if (L.type === 'slide') { const e = ease(seg(u, .2, .75)), dx = L.by[0] * body.H, dy = L.by[1] * body.H, q = 1.6; hand(C.x + 26 + dx * q * e, C.y + TOP + 22 + dy * q * e, 1, Math.min(1, u * 8, (1 - u) * 8)); }
}
function arrows(d, bob) { const C = g.pos, y = C.y + TOP, h = half(); if (Math.abs(d.y) > Math.abs(d.x)) { const s = Math.sign(d.y), right = C.x + h[0] + 24 < W - 14; arrow(right ? C.x + h[0] + 22 : C.x - h[0] - 22, y + s * bob * 8, s * Math.PI / 2, .62); } else { const s = Math.sign(d.x), low = y + h[1] + 24 > TOP + SH - 20; arrow(C.x + s * bob * 8, low ? y - h[1] - 20 : y + h[1] + 22, s < 0 ? Math.PI : 0, .62); } }
/* the mochi arm between the snack and the body: slack when near, thin and straight at its end */
function strand() {
  const P = g.phase; if (P !== 'paint' && !(P === 'gaze' && g.t < .16) && P !== 'change') return; const s = [geo.snack.x, geo.snack.y + TOP], back = P === 'gaze' ? out3(g.t / .16) : 0, d = Math.hypot(pose.x - s[0], pose.y - s[1]); if (d < 24) return;
  const q = clamp(d / geo.R, 0, 1), e0 = Math.min(17, d * .3) / d, a = [lerp(s[0] + (pose.x - s[0]) * e0, pose.x, back), lerp(s[1] + (pose.y - s[1]) * e0, pose.y, back)], shake = fx.taut < .5 ? Math.sin(fx.taut * 90) * 5 * (1 - fx.taut / .5) : 0, sag = (1 - q) * (1 - back) * 46, nx = -(pose.y - s[1]) / d, ny = (pose.x - s[0]) / d, mx = (a[0] + pose.x) / 2 + nx * shake, my = (a[1] + pose.y) / 2 + sag + ny * shake, w = lerp(12, 4.5, q);
  c2.save(); c2.beginPath(); c2.rect(0, TOP, W, SH); c2.clip(); c2.beginPath(); c2.rect(0, 0, W, VH); c2.save(); c2.translate(...toScreen(pose.x, pose.y - pose.hop)); c2.rotate(fx.turnA); outline().forEach((p, i) => { const z = deform(p[0], p[1]); i ? c2.lineTo(z[0], z[1]) : c2.moveTo(z[0], z[1]); }); c2.closePath(); c2.restore(); c2.clip('evenodd');
  c2.lineCap = 'round'; c2.beginPath(); c2.moveTo(a[0], a[1]); c2.quadraticCurveTo(mx, my, pose.x, pose.y); c2.lineWidth = w + 4; c2.strokeStyle = INK; c2.stroke(); c2.lineWidth = w; c2.strokeStyle = fx.tied ? '#FFD9D2' : '#FFFBF2'; c2.stroke(); c2.beginPath(); c2.arc(a[0], a[1], w * .7, 0, 7); c2.lineWidth = 2; c2.strokeStyle = INK; c2.fillStyle = '#FFFBF2'; if (!back) { c2.fill(); c2.stroke(); } c2.restore();
}
function eatFx(t, dt) {
  const f = g.spot.feast, n = f ? 1 : g.ate; for (let i = 0; i < n; i++) { const u = seg(t, .32 + i * .27, .50 + i * .27); if (u <= 0 || u >= 1) continue; const L = g.spot.looks[g.look], p = SP.project(geo, L.snack[0] + pieceX(g.spot, i), L.snack[1]); icon(g.spot.snack, lerp(p[0], pose.x, u), lerp(p[1] + TOP, pose.y - body.H * .2, u) - Math.sin(u * Math.PI) * 40, 40); }
  if (!g.run.fill) { const sr = stage.getBoundingClientRect(); for (const b of fx.flyers) { b.t += dt; const u = b.t / .32, c = $('cells').children[Math.min(SP.ROOMS[g.run.room].belly, g.run.belly) - g.ate + fx.eaten] || $('cells').lastElementChild, r = c && c.getBoundingClientRect(); if (!r) continue; if (u >= 1) { b.done = 1; fx.eaten++; hud(); const e = $('cells').children[g.run.belly - g.ate + fx.eaten - 1]; if (e) e.classList.add('pop'); A.play('tick'); } else icon(g.spot.snack, lerp(pose.x, r.left - sr.left + 10, ease(u)), lerp(pose.y - body.H * .2, r.top - sr.top + 12, u * u), lerp(38, 20, u)); } fx.flyers = fx.flyers.filter(b => !b.done); }
  if (fx.photo && t > .95) { const u = seg(t, .95, 1.15), v = ease(seg(t, 1.28, 1.58)), a = D().album[g.spot.id], x = lerp(W * .74, 40, v), y = lerp(VH * .70, VH - 40, v), s = lerp(lerp(150, 92, out3(u)), 26, v); if (a && a.img) { if (!fx.photo.i) { fx.photo.i = new Image(); fx.photo.i.src = a.img; A.play('photo'); } c2.save(); c2.translate(x, y); c2.rotate(.06 + v * .4); c2.globalAlpha = Math.min(1, u * 2); c2.fillStyle = INK; c2.beginPath(); c2.roundRect(-s / 2 - 9, -s / 2 - 9, s + 18, s + 18, 6); c2.fill(); c2.fillStyle = fx.photo.gold ? '#FFCB3A' : '#fff'; c2.beginPath(); c2.roundRect(-s / 2 - 6, -s / 2 - 6, s + 12, s + 12, 5); c2.fill(); if (fx.photo.i.complete && fx.photo.i.naturalWidth) c2.drawImage(fx.photo.i, -s / 2, -s / 2, s, s); c2.restore(); if (v > 0) icon('album', 40, VH - 40, 44); } }
}
let vignette = 1;
function gazeFx(t) {
  const u = g.knock ? t - CFG.tKnock : t, a = out3(t / .3) * vignette, gr = c2.createRadialGradient(W / 2, VH * .47, W * .42, W / 2, VH * .47, VH * .62); gr.addColorStop(0, 'rgba(20,14,12,0)'); gr.addColorStop(1, `rgba(20,14,12,${.8 * a})`); c2.fillStyle = gr; c2.fillRect(0, 0, W, VH); if (!vignette) return;
  const lid = q => { if (q <= .01) return; const h = VH * .5 * q; c2.fillStyle = '#2A1712'; c2.beginPath(); c2.moveTo(0, 0); c2.lineTo(W, 0); c2.lineTo(W, h * .8); c2.quadraticCurveTo(W / 2, h * 1.35, 0, h * .8); c2.fill(); c2.beginPath(); c2.moveTo(0, VH); c2.lineTo(W, VH); c2.lineTo(W, VH - h * .8); c2.quadraticCurveTo(W / 2, VH - h * 1.35, 0, VH - h * .8); c2.fill(); };
  if (g.again) lid(u < .3 ? 0 : 1 - seg(u, .3, .5)); else lid(u < .26 ? 0 : 1 - seg(u, .32, .58)); if (g.verdict) lid(seg(u, g.dur - (g.knock ? CFG.tKnock : 0) - .12, g.dur) * .25);
  if (u > .35) { c2.fillStyle = 'rgba(20,14,12,.7)'; c2.beginPath(); c2.roundRect(W / 2 - 58, 18, 116, 32, 16); c2.fill(); c2.fillStyle = '#fff'; c2.font = '800 16px system-ui'; c2.textAlign = 'center'; c2.fillText('주인의 눈', W / 2, 40); }
  if (!g.verdict && u > 1.1) { const s = Math.min(1, (u - 1.1) / .12), y = Math.max(110, g.pos.y + TOP - half()[1] - 34); c2.save(); c2.translate(W / 2, y); c2.scale(s, s); c2.rotate(Math.sin(u * 6) * .1); c2.font = '900 64px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 12; c2.lineJoin = 'round'; c2.strokeStyle = INK; c2.strokeText('?', 0, 20); c2.fillStyle = '#fff'; c2.fillText('?', 0, 20); c2.restore(); }
}
function caughtFx(t) {
  const gr = U.grab.value, L = g.spot.looks[g.look], n = g.robbed && !g.saved ? g.pieces : g.pieces - 1;
  if (t > .1 && t < 1.15) { const [x, y] = rot(gr.x + U.pull.value.x, gr.y + U.pull.value.y), s = toScreen(pose.x + x, pose.y + y), inn = out3(seg(t, .1, .3)), o = ease(seg(t, .80, 1.1)); glove(s[0] + o * 40, s[1] + (1 - inn) * 420 + o * 460, -.18, t < .3 || t > .78 ? .7 : 0); }
  if (t > .55) { const p = SP.project(geo, L.snack[0] + pieceX(g.spot, n), L.snack[1]), s = toScreen(p[0], p[1] + TOP), side = p[0] < W / 2 ? -1 : 1, u = ease(seg(t, .55, .78)), o = ease(seg(t, .92, 1.3)), d = (1 - u + o) * 330 * side, take = g.robbed && !g.saved && g.loses, pat = !g.loses ? Math.sin(seg(t, .78, .95) * Math.PI * 2) * 8 : 0; if (o < 1) { glove(s[0] + d, s[1] - Math.abs(d) * .2 + pat, side > 0 ? -1.75 : 1.75, take ? .3 : .8, 300); if (take) icon(g.spot.snack, s[0] + d, s[1] - Math.abs(d) * .2, 38); if (g.saved && g.robbed) icon('wrap', s[0], s[1], 60 * (1 + .3 * Math.sin(seg(t, .8, 1.1) * Math.PI))); } }
  if (t < .25) { c2.fillStyle = `rgba(255,255,255,${.5 * (1 - t / .25)})`; c2.fillRect(0, 0, W, VH); }
}
function changeFx(t) { const i = dropping.findIndex((d, i) => { const at = .15 + (i % 8) * .14; return t < at + .34; }); if (i < 0 || !dropping[i]) return; const d = dropping[i], p = SP.project(geo, d.x, d.top), s = toScreen(p[0], p[1] + TOP), at = .15 + (i % 8) * .14, u = out3(seg(t, at, at + .28)); glove(s[0], s[1] - (1 - u) * 300, Math.PI + .1, .5, 500); }
/* ---------- title and doors: plain 2D scenes ---------- */
function mochi(x, y, k, mode, jar, now) {
  c2.save(); c2.translate(x, y); c2.scale(k, k); const o = outline(); c2.beginPath(); o.forEach((p, i) => i ? c2.lineTo(p[0], p[1]) : c2.moveTo(p[0], p[1])); c2.closePath(); const q = c2.createRadialGradient(-body.W * .2, -body.H * .3, 10, 0, 0, body.H * .8); q.addColorStop(0, '#fff'); q.addColorStop(.6, '#FBF1E2'); q.addColorStop(1, '#E9C3A8'); c2.fillStyle = q; c2.fill(); c2.lineWidth = 3.5; c2.strokeStyle = INK; c2.stroke();
  if (jar) { const w = Math.sin(now * 9) * (now % 3 < .7 ? 3 : 0); c2.save(); c2.translate(w, body.H * .16); c2.beginPath(); c2.ellipse(0, 0, body.W * .30, body.H * .20, 0, 0, 7); c2.fillStyle = 'rgba(150,205,225,.35)'; c2.fill(); c2.lineWidth = 3; c2.strokeStyle = INK; c2.setLineDash([9, 6]); c2.stroke(); c2.setLineDash([]); c2.beginPath(); c2.arc(-body.W * .13, -body.H * .05, body.W * .11, 3.3, 4.6); c2.lineWidth = 6; c2.strokeStyle = 'rgba(255,255,255,.9)'; c2.lineCap = 'round'; c2.stroke(); c2.restore(); }
  U.squash.value.set(1, 1); U.shear.value.set(0, 0); U.pull.value.set(0, 0); face(mode, Math.sin(now * .8) * 4, 0, 1, true, false, now); c2.restore();
}
function doorway(x, y, w, h, open, now) { c2.fillStyle = '#8A5534'; c2.fillRect(x - 12, y - 12, w + 24, h + 12); c2.fillStyle = '#FFD98E'; c2.fillRect(x, y, w, h); c2.save(); c2.beginPath(); c2.rect(x, y, w, h); c2.clip(); const X = x + w * .55 + Math.sin(now * 1.4) * w * .1; c2.fillStyle = 'rgba(74,30,30,.8)'; c2.beginPath(); c2.arc(X, y + h * .42, w * .24, 0, 7); c2.fill(); c2.beginPath(); c2.arc(X, y + h * .42 - w * .29, w * .11, 0, 7); c2.fill(); c2.beginPath(); c2.roundRect(X - w * .30, y + h * .42 + w * .2, w * .60, h, w * .2); c2.fill(); c2.fillStyle = '#FFE296'; for (const s of [-1, 1]) { c2.beginPath(); c2.arc(X + s * w * .09, y + h * .42, w * .06, 0, 7); c2.fill(); } c2.fillStyle = '#A8693F'; const d = w * (1 - open); c2.fillRect(x, y, d, h); c2.fillStyle = '#6E3F26'; c2.fillRect(x + d - 6, y, 6, h); c2.restore(); }
function drawTitle(now) {
  clear(); c2.fillStyle = '#E8B98A'; c2.fillRect(0, 0, W, VH); const fy = VH * .70; c2.fillStyle = '#9A6240'; c2.fillRect(0, fy, W, VH - fy); doorway(W * .66, VH * .34, W * .25, fy - VH * .34, .72, now);
  c2.fillStyle = 'rgba(42,26,16,.26)'; c2.beginPath(); c2.ellipse(W * .37, fy + 26, body.W * .45, 14, 0, 0, 7); c2.fill(); const b = Math.sin(now * 2.6) * .012; c2.save(); c2.translate(W * .37, fy + 26); c2.scale(1 - b, 1 + b); mochi(0, -body.H * .5 * 1.05, 1.05, now % 5 < .15 ? 'shut' : 'open', true, now); c2.restore();
  const x = W * .33, y = fy - body.H * 1.40; c2.fillStyle = '#fff'; c2.strokeStyle = INK; c2.lineWidth = 3; for (const [a, d, r] of [[-6, 46, 6], [-2, 62, 4], [0, 0, 36]]) { c2.beginPath(); c2.arc(x + a, y + d, r, 0, 7); c2.fill(); c2.stroke(); } icon('candy', x, y + Math.sin(now * 3) * 2, 46);
  if (Math.floor(now / 3) !== drawTitle.n) { drawTitle.n = Math.floor(now / 3); if ($('title').classList.contains('on') && !$('end').classList.contains('on')) A.play('hungry'); }
}
function drawDoor() { const t = g.t / CFG.tDoor, R = SP.ROOMS[g.run.room]; c2.fillStyle = '#C99A66'; c2.fillRect(0, 0, W, VH); const w = W * .46, h = VH * .5; doorway((W - w) / 2, VH * .22, w, h, ease(t), 0); c2.fillStyle = '#FFF6E6'; c2.strokeStyle = INK; c2.lineWidth = 9; c2.lineJoin = 'round'; c2.font = '900 38px system-ui'; c2.textAlign = 'center'; c2.strokeText(R.name, W / 2, VH * .82); c2.fillText(R.name, W / 2, VH * .82); mochi(lerp(-80, W / 2, ease(t)), VH * .62 - Math.abs(Math.sin(t * 9)) * 24, .62, 'open', false, 0); }

/* ---------------- start ---------------- */
function initGL() {
  renderer = new T3.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: false, powerPreference: 'high-performance' }); renderer.outputColorSpace = T3.SRGBColorSpace; renderer.toneMapping = T3.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  scene = new T3.Scene(); camera = new T3.PerspectiveCamera(); scene.add(new T3.AmbientLight(0xffffff, K.LIGHT.amb * Math.PI)); const sun = new T3.DirectionalLight(0xffffff, K.LIGHT.dir * Math.PI); sun.position.copy(LD).multiplyScalar(20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.position.x += 1; sun.position.y -= 1.1; sun.target.position.set(1, -1.1, 0); scene.add(sun.target); const q = sun.shadow.camera; q.left = -2.6; q.right = 2.6; q.top = 3; q.bottom = -3; q.near = 1; q.far = 45; sun.shadow.bias = -.0008; sun.shadow.normalBias = .012; sun.shadow.radius = 5; scene.add(sun);
  $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); glOK = false; hold('gl', true); if (ptr) { const p = ptr; ptr = null; if (p.moved) g.slideEnd(); } });
  $('gl').addEventListener('webglcontextrestored', () => setTimeout(() => { glOK = true; hold('gl', false); builtFor = null; if (setGroup) { scene.remove(setGroup); setGroup = null; } $('err').classList.remove('on'); hold('err', false); if (g.phase === 'room') { thumbs.clear(); openRoom(); } else if (g.spot) g.refreshView(); glDirty = true; }, 0));
}
/* the screen changed: the place in the frame and the soaked colours stay */
function relayout() {
  const old = geo, oh = bodyH; if (!glOK || !layout()) return; makeBodyMesh(); A.slide(0); ptr = null; fx.dentTo = 0; thumbs.clear(); from = null;
  if (g.phase === 'room') openRoom();
  if (g.spot && old) { const n = SP.geometry(g.spot.looks[g.look], W, SH, bodyH), r = n.H / old.H; if (oh !== bodyH) g.paints = g.paints.map(p => p && p.kind === 'pattern' ? Object.assign({}, p, { px: p.px < 1e5 ? p.px * r : p.px, py: p.py < 1e5 ? p.py * r : p.py, src: p.src || p }) : p); g.pos = { x: Math.round(n.fx + (g.pos.x - old.fx) * r), y: Math.round(n.fy + (g.pos.y - old.fy) * r) }; if (g.sliding) g.slideEnd(); g.refreshView(); setPaints('a', g.paints, U.pa); setPaints('b', g.paints, U.pb); }
  glDirty = true; alive(.3); hud();
}
if (!layout()) { body = S.makeBody(bodyH); makeParts(); }
try { initGL(); renderer.setPixelRatio(pr); renderer.setSize(W, VH, false); makeBodyMesh(); bare(); geo = SP.geometry(SP.SPOTS[0].looks[0], W, SH, bodyH); } catch (e) { console.error(e); $('err').classList.add('on'); return; }
openTitle(); let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 120); }); requestAnimationFrame(frame);

if (TEST) window.__test = {
  g, S, SP, K, CFG, stats, U, audio: A, save, get fx() { return fx; }, body: () => body, geo: () => geo, view, get layout() { return { W, VH, TOP, BOT, SH, pr, bodyH }; }, get ptr() { return ptr; }, event, get todo() { return todo.length; },
  speed: v => { speed = v; }, vignette: v => { vignette = v; }, held: () => [...heldBy], begin, openTitle, openEnd, prCap: v => { prCap = v; relayout(); },
  /* id: K1 .. S5, T1 T2 T3; skip the arrival. room: which gifts and belly the run has */
  goto(id, skip, run) { const l = SP.LOOKS.find(q => q.id === id); $('title').classList.remove('on'); $('end').classList.remove('on'); from = null; g.run = Object.assign(g.fresh(), { room: l.spot.room, feast: l.spot.feast ? l.i : 0 }, run); g.goto(l.spot.id, l.i); if (skip) { g.t = 99; g.tick(0); hud(); } },
  state: () => ({ phase: g.phase, spot: g.spot && g.spot.id, look: g.look, shown: g.score.shown, value: g.score.value, parts: g.score.parts, pos: g.pos, pose: g.pose, paints: g.paints.map(p => p && p.kind), pieces: g.pieces, run: g.run, lesson: g.lesson && g.lesson.type, reason: g.reason && { kind: g.reason.kind, part: g.reason.part, text: g.reason.text }, clock: g.clock, clockMax: g.clockMax, prints: g.prints }),
  /* the listed right place, on the best pixel nearby, and the three colours that soak in there (tests only) */
  answer() { const [p, x, y] = g.spot.looks[g.look].answer, q = SP.project(geo, x, y); let b = null; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const X = Math.round(q[0]) + i, Y = Math.round(q[1]) + j; if (!S.reachable(geo, p, X, Y)) continue; const s = S.soakAll(curView.bg, body, p, X, Y, 'coarse'), v = S.measure(curView.bg, body, s.paints, p, X, Y, 'mid').value - Math.hypot(i, j) * .05; if (!b || v > b.v) b = { v, x: X, y: Y, pose: p }; } b.paints = S.soakAll(curView.bg, body, p, b.x, b.y, 'fine').paints; return b; },
  setPaint(paints, pos, pz) { g.paints = paints; if (pos) g.pos = { x: pos.x, y: pos.y }; g.pose = pz || 0; g.reason = null; g.turning = 0; fx.turnFrom = fx.turnA = g.pose * Math.PI / 2; fx.turnT = 9; fx.snap = null; setPaints('a', g.paints, U.pa); setPaints('b', g.paints, U.pb); for (const s of U.sp.value) s.z = 1; fx.soakT = fx.glossT = fx.jellyT = fx.squashT = fx.xray = 9; g.score = S.measure(curView.bg, body, g.paints, g.pose, g.pos.x, g.pos.y); g.wasPass = g.score.shown >= CFG.pass; g.idle = 0; hud(); glDirty = true; alive(.2); },
  exportBg() { const b = curView.bg, enc = a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }; return { w: b.w, h: b.h, bodyH, rgb: enc(b.rgb), pat: enc(b.pat), patterns: b.patterns }; },
  /* the screen read back from the canvas: same formula, but the body colour comes from the real frame */
  readScreen() {
    const gl = renderer.getContext(), pw = Math.round(W * pr), ph = Math.round(SH * pr), y0 = Math.round(VH * pr) - Math.round(TOP * pr) - ph, b = new Uint8Array(pw * ph * 4), keep = Object.assign({}, view);
    bodyMesh.visible = true; placeBody(g.pos.x, g.pos.y + TOP, g.pose * Math.PI / 2); U.squash.value.set(1, 1); U.shear.value.set(0, 0); U.pull.value.set(0, 0); U.jelly.value.z = U.dent.value.z = U.shade.value = U.gloss.value = U.gone.value = 0; U.al.value.set(1, 1, 1); applyCamera(BASE); renderer.render(scene, camera); gl.readPixels(0, y0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); applyCamera(keep);
    const B = curView.bg, c = body.cells[g.pose].fine, q = [0, 0, 0]; let s = 0;
    for (let i = 0; i < c.n; i++) { const x = g.pos.x + c.x[i], y = g.pos.y + c.y[i]; let r = 0, gg = 0, bb = 0, n = 0; for (let yy = Math.round(y * pr); yy < Math.round((y + 1) * pr); yy++) for (let xx = Math.round(x * pr); xx < Math.round((x + 1) * pr); xx++) { const o = ((ph - 1 - yy) * pw + xx) * 4; r += b[o]; gg += b[o + 1]; bb += b[o + 2]; n++; } S.lab(r / n, gg / n, bb / n, q); const o = (y * B.w + x) * 3; s += S.cellScore(Math.hypot(q[0] - B.lab[o], q[1] - B.lab[o + 1], q[2] - B.lab[o + 2])); }
    glDirty = true; return s / c.n * 100;
  },
  /* pixels of the frame being shown that differ from the picture without the body (camera at rest) */
  ghost() { const gl = renderer.getContext(), pw = Math.round(W * pr), ph = Math.round(VH * pr), a = new Uint8Array(pw * ph * 4), b = new Uint8Array(pw * ph * 4), v = bodyMesh.visible; applyCamera(BASE); renderer.render(scene, camera); gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, a); bodyMesh.visible = false; renderer.render(scene, camera); gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); bodyMesh.visible = v; applyCamera(view); let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }
};
})();
