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
let W = 390, VH = 844, TOP = 104, BOT = 164, SH = 576, pr = 1, bodyH = 230, body = null;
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
  bodyH = clamp(Math.round(230 * Math.min(W / 390, SH / 440)), CFG.bodyHMin, CFG.bodyHMax);
  ov.width = Math.round(W * pr); ov.height = Math.round(VH * pr);
  if (renderer) { renderer.setPixelRatio(pr); renderer.setSize(W, VH, false); }
  body = S.makeBody(bodyH); makeParts();
  return true;
}
const view = { k: 1, tx: 0, ty: 0 };     // stage px = k * base px + t : every camera move is this 2D similarity
function applyCamera(v) {
  const E = SP.EYE, s = geo.s * v.k, n = 0.5, f = 60, ox = geo.cx * v.k + v.tx, oy = (geo.cy + TOP) * v.k + v.ty;
  const l = -ox / s - E.x, r = l + W / s, t = oy / s - E.y, b = t - VH / s, q = n / E.d;
  camera.position.set(E.x, E.y, E.d); camera.projectionMatrix.makePerspective(l * q, r * q, t * q, b * q, n, f);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
}
const BASE = { k: 1, tx: 0, ty: 0 };

/* ---------------- set (grey box) ---------------- */
const LIGHT = { amb: 0.66, dir: 0.34 * 1.45, d: new T3.Vector3(0.42, 0.75, 0.62).normalize() };
let sun;
const factor = n => LIGHT.amb + LIGHT.dir * Math.max(0, n.dot(LIGHT.d));
const FRONT = factor(new T3.Vector3(0, 0, 1)), UP = factor(new T3.Vector3(0, 1, 0));
/* albedo such that the lit face shows exactly the wanted screen colour */
function albedo(c, up) { const k = new T3.Color(c); k.multiplyScalar(1 / (up ? UP : FRONT)); return k; }
function stripes(tex, w, left, h, top) {
  const c = el('canvas'); c.width = 256; c.height = 4; const g = c.getContext('2d'); g.fillStyle = tex.colors[1]; g.fillRect(0, 0, 256, 4); g.fillStyle = tex.colors[0]; g.fillRect(0, 0, 64, 4); g.fillRect(192, 0, 64, 4);
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = 4;
  t.repeat.set(w / tex.period, 1); t.offset.set((left - (tex.origin || 0)) / tex.period, 0); return t;
}
function lamplight(tex, w, h, cx, cy) {
  const N = 1024, c = el('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), B = S.hex(tex.bright), D = S.hex(tex.shade);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = cx - w / 2 + (i + 0.5) / N * w, y = cy + h / 2 - (j + 0.5) / N * h, e = clamp((y - tex.edge) / tex.soft + 0.5, 0, 1), m = e * e * (3 - 2 * e);
    const r = Math.hypot(x - tex.cx, (y - tex.edge) * 0.9), q = 1 - tex.fall * Math.max(0, r - tex.flat) / 1.0, o = (j * N + i) * 4;   // away from the lamp the same wall gets darker
    for (let k = 0; k < 3; k++) im.data[o + k] = clamp((D[k] + (B[k] - D[k]) * m) * Math.max(0.45, q), 0, 255); im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t;
}
function add(geom, mat, x, y, z, p, id) { const m = new T3.Mesh(geom, mat); m.position.set(x, y, z); m.castShadow = !!(p && p.cast); m.receiveShadow = true; m.userData.pat = id || 0; setGroup.add(m); return m; }
function buildSet(spot) {
  if (setGroup) { scene.remove(setGroup); setGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); }
  setGroup = new T3.Group(); scene.add(setGroup); scene.background = new T3.Color(spot.back); pieces3d = [];
  let pid = 0;
  for (const p of spot.set) {
    const [x, y, z] = p.at || [0, 0, 0];
    if (p.t === 'floor') { const m = add(new T3.PlaneGeometry(24, 12), new T3.MeshLambertMaterial({ color: albedo(p.c, true) }), 0, p.y, 6); m.rotation.x = -Math.PI / 2; continue; }
    if (p.t === 'box') {
      const [w, h, d] = p.size, mats = []; let map = null, id = 0;
      if (p.tex) { if (p.tex.kind === 'stripes') { map = stripes(p.tex, w, x - w / 2); id = ++pid; } else map = lamplight(p.tex, w, h, x, y); }
      const front = new T3.MeshLambertMaterial(map ? { map, color: albedo('#ffffff') } : { color: albedo(p.c) }), side = new T3.MeshLambertMaterial({ color: albedo(p.c) });
      for (let i = 0; i < 6; i++) mats.push(i === 4 ? front : side);
      const m = add(new T3.BoxGeometry(w, h, d), mats, x, y, z - d / 2, p, id);
      if (p.cushion) { m.castShadow = true; for (const sx of [-1, 1]) { const c = add(new T3.CylinderGeometry(h * 0.46, h * 0.46, d, 20), side, x + sx * w / 2, y, z - d / 2 - 0.05, null); c.rotation.x = Math.PI / 2; c.scale.x = 0.35; } }
      continue;
    }
    const mat = p.glow ? new T3.MeshBasicMaterial({ color: p.c }) : new T3.MeshLambertMaterial({ color: albedo(p.c) });
    if (p.t === 'cyl') add(new T3.CylinderGeometry(p.r, p.r, p.h, 24), mat, x, y + 0, z, p);
    if (p.t === 'cone') add(new T3.CylinderGeometry(p.r0, p.r1, p.h, 24), mat, x, y, z, p);
    if (p.t === 'ball') add(new T3.SphereGeometry(p.r, 24, 16), mat, x, y, z, p);
  }
  // snack on a little shelf
  const [sx, sy] = spot.shelf, n = spot.value, w = 0.36 * n + 0.14, sn = SP.SNACKS[spot.snack];
  add(new T3.BoxGeometry(w, 0.06, 0.3), new T3.MeshLambertMaterial({ color: albedo('#F4F1EA') }), sx, sy - 0.21, 0.16);
  for (let i = 0; i < n; i++) {
    const x = sx + (i - (n - 1) / 2) * 0.36, G = new T3.Group(); G.position.set(x, sy, 0.16); setGroup.add(G);
    const M = c => new T3.MeshLambertMaterial({ color: albedo(c) }), put = (g, c, a, b, d) => { const m = new T3.Mesh(g, M(c)); m.position.set(a || 0, b || 0, d || 0); G.add(m); return m; };
    if (spot.snack === 'candy') { put(new T3.SphereGeometry(0.11, 20, 14), sn.color, 0, -0.06); put(new T3.ConeGeometry(0.07, 0.1, 12), '#F7D9DF', -0.14, -0.06).rotation.z = -Math.PI / 2; put(new T3.ConeGeometry(0.07, 0.1, 12), '#F7D9DF', 0.14, -0.06).rotation.z = Math.PI / 2; }
    else if (spot.snack === 'yakgwa') { for (let a = 0; a < 6; a++) put(new T3.SphereGeometry(0.065, 12, 10), sn.color, Math.cos(a * 1.047) * 0.085, -0.03 + Math.sin(a * 1.047) * 0.085); put(new T3.SphereGeometry(0.07, 12, 10), '#8A4E1C', 0, -0.03, 0.04); }
    else { put(new T3.BoxGeometry(0.28, 0.09, 0.2), '#F3D28B', 0, -0.13); put(new T3.BoxGeometry(0.28, 0.05, 0.2), '#FFF6F0', 0, -0.06); put(new T3.BoxGeometry(0.28, 0.07, 0.2), sn.color, 0, 0); put(new T3.SphereGeometry(0.06, 12, 10), '#D9273F', 0, 0.08); }
    pieces3d.push(G);
  }
}

/* ---------------- the body: a flat plate, unlit, with its own shader ---------------- */
const U = { a0: { value: null }, a1: { value: null }, a2: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null },
  pa: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] }, pb: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] },
  sp: { value: [new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0)] },
  size: { value: new T3.Vector2(190, 230) }, squash: { value: new T3.Vector2(1, 1) }, shear: { value: new T3.Vector2() }, pull: { value: new T3.Vector2() }, grab: { value: new T3.Vector3(0, 0, 45) },
  jelly: { value: new T3.Vector4(0, 0, 0, 0) }, gloss: { value: 0 }, shade: { value: 1 }, alpha: { value: 1 }, puff: { value: 0 } };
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
uniform sampler2D a0,a1,a2,b0,b1,b2; uniform vec2 pa[3], pb[3]; uniform vec4 sp[3]; uniform vec2 size; uniform float gloss, shade, alpha;
vec3 splash(vec3 A, vec3 B, vec4 s){ if(s.z>=1.) return B; vec2 d=vP-s.xy; float an=atan(d.y,d.x);
 float R=s.z*size.y*1.25+ (sin(an*5.+s.w)*9.+sin(an*9.-s.w*2.)*6.+sin(an*17.+s.w*3.)*3.)*min(1.,s.z*3.);
 float r=length(d), aa=1.2; vec3 c=mix(B,A,smoothstep(-aa,aa,r-R)); float rim=smoothstep(12.,0.,abs(r-R+6.)); return r<R? mix(c,vec3(1.),rim*.45):c; }
void main(){ float v=vP.y/size.y+.5; vec3 A,B; vec4 s;
 if(v<.3){A=texture2D(a0,vP/pa[0]).rgb;B=texture2D(b0,vP/pb[0]).rgb;s=sp[0];}
 else if(v<.7){A=texture2D(a1,vP/pa[1]).rgb;B=texture2D(b1,vP/pb[1]).rgb;s=sp[1];}
 else {A=texture2D(a2,vP/pa[2]).rgb;B=texture2D(b2,vP/pb[2]).rgb;s=sp[2];}
 vec3 c=splash(A,B,s);
 if(gloss>0.){ vec2 q=vP/size; float h=smoothstep(.16,.0,length((q-vec2(-.2,-.27))*vec2(1.,1.7)))+.7*smoothstep(.10,.0,length((q-vec2(.22,.05))*vec2(1.6,1.)))+.5*smoothstep(.93,1.,abs(vU.x)); c=mix(c,vec3(1.),clamp(h,0.,1.)*gloss*.65); }
 if(shade>0.){ vec2 n=vec2(vU.x,(vU.y-.5)*2.); float l=clamp(1.-.30*pow(abs(n.x),3.)-.34*pow(clamp(n.y*.5+.5,0.,1.),2.5)+.10*(1.-smoothstep(0.,.5,length(n-vec2(-.35,-.55)))),0.,1.1); c=mix(c,c*l*vec3(1.,.985,.96),shade); }
 gl_FragColor=vec4(c,alpha); }`;
const texCache = new WeakMap();
function paintTex(p) {
  p = p || S.WHITE; let t = texCache.get(p); if (t) return t;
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
  const pats = SP.patterns(spot, geo), pat = new Uint8Array(W * SH), rgb = new Uint8Array(W * SH * 3), X = [], Y = [];
  for (let x = 0; x <= W; x++) X.push(Math.min(pw, Math.round(x * pr))); for (let y = 0; y <= SH; y++) Y.push(Math.min(ph, Math.round(y * pr)));
  const each = (b, fn) => { for (let y = 0; y < SH; y++) for (let x = 0; x < W; x++) fn(y * W + x, x, y, b); };
  if (pr === 1) { for (let y = 0; y < SH; y++) { let i = (ph - 1 - y) * pw * 4, o = y * W * 3; for (let x = 0; x < W; x++, i += 4, o += 3) { rgb[o] = buf[i]; rgb[o + 1] = buf[i + 1]; rgb[o + 2] = buf[i + 2]; } } }
  else each(buf, (k, x, y, b) => { let r = 0, g = 0, l = 0, n = 0; for (let j = Y[y]; j < Y[y + 1]; j++) for (let i = X[x]; i < X[x + 1]; i++) { const o = ((ph - 1 - j) * pw + i) * 4; r += b[o]; g += b[o + 1]; l += b[o + 2]; n++; } rgb[k * 3] = r / n + .5; rgb[k * 3 + 1] = g / n + .5; rgb[k * 3 + 2] = l / n + .5; });
  if (pats.length > 1) {                 // which pixels belong to a patterned face (what a ray from the finger would hit)
    const keep = [], bgc = scene.background, black = new T3.MeshBasicMaterial({ color: 0 }); scene.background = new T3.Color(0);
    const ids = pats.map((_, i) => { const m = new T3.MeshBasicMaterial(); m.color.setRGB(i * 40 / 255, i * 40 / 255, i * 40 / 255, T3.SRGBColorSpace); return m; });
    setGroup.traverse(o => { if (o.isMesh) { keep.push([o, o.material]); o.material = o.userData.pat ? [black, black, black, black, ids[o.userData.pat], black] : black; } });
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
  geo = SP.geometry(spot.looks[g.look || 0], W, SH, bodyH);
  curView = { bg: readBackground(spot), body, geo }; return curView;
}

/* ---------------- feel state ---------------- */
const fx = { drops: [], rings: [], squash: 0, squashT: 9, splatT: 9, glossT: 9, jellyT: 9, over: { x: 0, y: 0 }, snap: null, vel: { x: 0, y: 0 }, sweep: 9, blinkPart: null, no: 9, fly: null, wink: 9, meter: 0, loupe: null, belly: [], shown: 0, xray: 9, fade: 9, puff: 0, eaten: 0, look: { x: 0, y: 0 }, dent: null, flash: 9, grabbed: false };
let glDirty = true, animUntil = 0;
const alive = s => { animUntil = Math.max(animUntil, performance.now() + s * 1000); };
const heldBy = new Set(); function hold(why, on) { on ? heldBy.add(why) : heldBy.delete(why); A.pause(heldBy.has('hidden') || heldBy.has('land') || heldBy.has('pause')); }
let speed = 1, sayT = 0;
function say(t, s) { const e = $('say'); if (t) { e.textContent = t; e.classList.add('on'); sayT = s || 1.2; } else e.classList.remove('on'); }
function setPaints(target, paints, per) { paints.forEach((p, i) => { p = p || S.WHITE; U[target + i].value = paintTex(p); per.value[i].set(p.px, p.py); }); }

const PASS = ['…아무것도 없네', '조용하네', '집에 나뿐이구나', '아무도 없지, 뭐', '음, 그대로네', '청소나 할까'];
let passN = 0, lastShown = 0;
const g = window.BlendGame.createGame({ spots: SP.SPOTS, view: openView, on: event });
function event(type, d) {
  if (type !== 'pick' && type !== 'print') { glDirty = true; alive(type === 'slide' ? .2 : .6); }
  if (type === 'phase') {
    stage.classList.toggle('off', d === 'gaze' || d === 'caught' || d === 'title' || d === 'done' || d === 'arrive');
    if (d !== 'paint') { ptr = null; fx.loupe = null; fx.fly = null; A.slide(0); }
    if (d === 'arrive') { setPaints('a', [null, null, null], U.pa); setPaints('b', [null, null, null], U.pb); fx.hops = 0; fx.eaten = 0; fx.fade = 0; fx.shown = 0; fx.puff = 0; fx.meter = 0; lastShown = 0; fx.over = { x: 0, y: 0 }; fx.snap = null; stage.classList.remove('off'); A.musicOn(true); A.tense(0); }
    if (d === 'gaze') { A.musicOn(false); A.play('ice'); fx.cue = {}; if (g.knock) A.play('knob'); }
    if (d === 'caught') { A.play('gasp'); say('어? 저게 뭐지?', 1.0); fx.cue = {}; }
    if (d === 'eat') { say(PASS[passN++ % PASS.length], 1.3); A.play('safe'); if (g.score.shown >= CFG.gold) { A.play('gold'); fx.flash = 0; } fx.cue = {}; A.musicOn(true); A.tense(0); }
    if (d === 'paint' && g.fails) { fx.xray = 0; A.musicOn(true); say('뒤는 이랬어요', 1.0); }
    if (d === 'done') { showDone(); A.play('end'); }
    hud();
  }
  if (type === 'pick') { A.play('pick', d.paint.lab ? d.paint.lab[0] : 75); buzz(8); }
  if (type === 'splat') {
    setPaints('a', d.prev, U.pa); setPaints('b', g.paints, U.pb); const c = g.centre(), lx = d.x - c.x, ly = d.y - c.y;
    for (let i = 0; i < 3; i++) U.sp.value[i].set(lx, ly, d.part === -1 || d.part === i ? 0 : 1, Math.random() * 6);
    fx.splatT = 0; fx.glossT = 0; fx.jellyT = 0; U.jelly.value.set(lx, ly, 0, 0); fx.squashT = 0; fx.squash = 0.10; fx.xray = 9;
    const n = 7 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 130 + Math.random() * 230; fx.drops.push({ x: d.x, y: d.y + TOP, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 3 + Math.random() * 6, t: 0, p: d.paint }); }
    A.play('splat'); buzz(15);
  }
  if (type === 'slide') { fx.over = d.over; fx.xray = 9; hud(); }
  if (type === 'snap') { const ox = d.from.x - d.to.x + fx.over.x, oy = d.from.y - d.to.y + fx.over.y; fx.snap = Math.hypot(ox, oy) > 0.5 ? { x: ox, y: oy, t: 0 } : null; fx.over = { x: 0, y: 0 }; A.slide(0); if (fx.snap) A.play('tick'); }
  if (type === 'score') {
    const best = d.kind === 'snap' && g.score.shown >= CFG.gold && lastShown < CFG.gold;
    if (d.kind === 'snap' && d.crossed || best) { fx.sweep = 0; A.play('snap'); buzz(20); }
    if (d.crossed) { A.play('up'); $('ice').classList.remove('ok'); void $('ice').offsetWidth; }
    lastShown = g.score.shown; hud();
  }
  if (type === 'notyet') { fx.no = 0; fx.blinkPart = { part: d.part, t: 0 }; A.play('no'); $('ices').textContent = '아직 보여요'; clearTimeout(event.n); event.n = setTimeout(hud, 1300); }
  if (type === 'print') { const s = $('steps').children[d - 1]; if (s) s.classList.add('on'); A.play('step', d / 10); A.tense(d / 10); if (d === 1 && !event.told) { event.told = 1; say('발소리가 끝나면 주인이 와요', 2.2); } }
  if (type === 'clock') { [...$('steps').children].forEach(s => s.classList.remove('on')); A.tense(0); hud(); }
  if (type === 'robbed') { pieces3d[d].visible = false; A.play('robbed'); g.refreshView(); hud(); }
}

/* ---------------- HUD (DOM) ---------------- */
const TOTAL = SP.SPOTS.reduce((a, s) => a + s.value, 0);
(function () {
  for (let i = 0; i < TOTAL; i++) $('cells').append(el('i'));
  for (let i = 0; i < 10; i++) $('steps').append(el('span', i > 6 ? 'red' : '', `<svg viewBox="0 0 22 26" fill="currentColor" style="transform:rotate(90deg) scaleX(${i % 2 ? 1 : -1})"><ellipse cx="11" cy="9" rx="6" ry="8"/><ellipse cx="12" cy="21.5" rx="4.2" ry="4"/></svg>`));
  $('steps').append(el('span', 'door', '<svg viewBox="0 0 26 30"><path d="M3 29V3q0-2 2-2h16q2 0 2 2v26z" fill="#C98F4E" stroke="#3A2E2A" stroke-width="2.5"/><circle cx="18" cy="16" r="2" fill="#3A2E2A"/></svg>'));
  $('steps').lastChild.style.visibility = 'visible'; $('steps').append(el('b', 'free'));
})();
function hud() {
  if (!g.spot) return;
  const p = g.score.shown, ok = p >= CFG.pass, painting = g.phase === 'paint';
  $('ice').className = ok && painting ? 'ok' + (g.lesson && g.lesson.type === 'ice' ? ' call' : '') : ''; $('ices').textContent = ok ? '' : '85%부터';
  $('meter').className = (ok ? 'ok' : '') + (p >= CFG.gold ? ' gold' : '');
  $('eye').innerHTML = ok ? '<path d="M3 10Q12 19 21 10M6 14l-2 3M12 16v3M18 14l2 3" stroke="#3A2E2A" stroke-width="2.6" fill="none" stroke-linecap="round"/>' : '<path d="M2 12Q12 2 22 12Q12 22 2 12z" fill="#fff" stroke="#3A2E2A" stroke-width="2.4"/><circle cx="12" cy="12" r="3.6" fill="#3A2E2A"/>';
  const cells = $('cells').children, shownBelly = g.belly - (g.phase === 'eat' ? g.pieces - fx.eaten : 0); for (let i = 0; i < TOTAL; i++) cells[i].classList.toggle('on', i < shownBelly);
  $('bn').textContent = shownBelly + '/' + TOTAL;
  const sn = SP.SNACKS[g.spot.snack], left = g.phase === 'eat' ? g.pieces - fx.eaten : g.pieces; let h = ''; for (let i = 0; i < g.spot.value; i++) h += `<i class="${i < left ? '' : 'gone'}" style="--c:${sn.color}"></i>`; $('snack').innerHTML = h + ` ${sn.name} ${left}${sn.unit}`;
  const free = painting && !g.clockMax; $('steps').classList.toggle('none', free); $('steps').querySelector('.free').textContent = g.fails ? '주인이 안경을 못 찾고 있어요' : '주인은 아직 멀리 있어요';
  const L = g.reason && painting ? { text: g.reason.text, why: 1 } : painting ? (ptr && ptr.mode === 'scene' && ptr.moved && g.lesson ? { text: '바를 곳에 놓아요' } : g.lesson) : null; $('hint').classList.toggle('hide', !L); if (L) { $('hint').textContent = L.text; $('hint').classList.toggle('why', !!L.why); }
}
function showDone() {
  $('list').innerHTML = g.results.map(r => { const s = SP.SPOTS.find(q => q.id === r.id); return `<div class="${r.gold ? 'g' : ''}"><span>${s.name}</span><span>${SP.SNACKS[s.snack].name} ${r.pieces}/${r.of}</span><span>${r.shown}%</span></div>`; }).join('') + `<div style="border-top:2px solid #3A2E2A;margin-top:6px"><b>배 ${g.belly}/${TOTAL}</b><span>들킴 ${g.spotted}번 · ${Math.floor(g.time / 60)}분 ${Math.round(g.time % 60)}초</span></div>`;
  $('done').classList.add('on');
}

/* ---------------- input: one finger ---------------- */
let ptr = null;
const local = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const lift = p => { const c = g.centre(), on = Math.abs(p.x - c.x) < body.W / 2 + 6 && Math.abs(p.y - TOP - c.y) < body.H / 2 + 6; return on ? CFG.dropLiftOnBody : CFG.dropLift; };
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
  if (!ptr.moved && Math.hypot(p.x - ptr.sx, p.y - ptr.sy) > CFG.tapSlop) { ptr.moved = true; if (ptr.mode === 'scene') { fx.loupe = null; A.play('whoosh'); hud(); } else { ptr.gx = p.x - g.off.x; ptr.gy = p.y - g.off.y; } }
  if (ptr.moved && ptr.mode === 'body') { g.slide(p.x - ptr.gx, p.y - ptr.gy); fx.vel.x = lerp(fx.vel.x, dx, .4); fx.vel.y = lerp(fx.vel.y, dy, .4); glDirty = true; }
}
const dropAt = () => ({ x: ptr.x, y: ptr.y - ptr.lift });
function targetPart() {                  // the part under the drop, or under the finger when the drop is off the body
  const d = dropAt(), a = g.partAt(d.x, d.y - TOP); return a >= 0 ? a : g.partAt(ptr.x, ptr.y - TOP);
}
function flyTo(part) { const c = g.centre(), from = ptr && ptr.moved ? dropAt() : { x: ptr.x, y: ptr.y - 40 }; fx.fly = { x0: from.x, y0: from.y, x1: c.x, y1: c.y + TOP, t: 0, part }; alive(.5); }
function up(e, cancelled) {
  if (!ptr || e.pointerId !== ptr.id) return; const q = ptr; if (!cancelled) { const p = local(e); q.x = p.x; q.y = p.y; }
  if (g.phase !== 'paint') { ptr = null; return; }
  if (q.mode === 'scene') {
    if (fx.loupe) fx.loupe.live = false;
    const part = q.moved && !cancelled ? targetPart() : -1;
    if (part >= 0) { const d = dropAt(), c = g.centre(), on = g.partAt(d.x, d.y - TOP) >= 0; ptr = null; g.apply(part, on ? d.x : q.x, on ? d.y - TOP : q.y - TOP); }
    else if (g.whole && !cancelled) { flyTo(-1); ptr = null; }
    else { fx.pop = 0; ptr = null; g.lesson = g.lesson; hud(); }
  } else {
    ptr = null;
    if (q.moved) g.slideEnd();
    else if (!cancelled) {
      if (g.held) g.apply(q.part, q.x, q.y - TOP);
      else { fx.jellyT = 0; const c = g.centre(); U.jelly.value.set(q.x - c.x, q.y - TOP - c.y, 0, 0); fx.squashT = 0; fx.squash = .06; A.play('wobble'); fx.look = { x: 1, y: -.4, t: 1 }; if (!g.nagged) { g.nagged = g.spot.id; say('색을 먼저 집어요', 1.4); } }
    }
  }
  glDirty = true; alive(1);
}
ov.addEventListener('pointerdown', down); ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', e => up(e)); ov.addEventListener('pointercancel', e => up(e, true));
for (const t of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
const press = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); A.init(); fn(); });
$('ice').addEventListener('pointerdown', e => { e.preventDefault(); if (ptr || heldBy.size) return; A.init(); g.ice(); });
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
const pose = { x: 0, y: 0, hop: 0, tilt: 0 };   // body centre in base px (stage)
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(.1, (now - last) / 1000 || 0); last = now; if (!g.spot && g.phase !== 'title') return;
  const dt = heldBy.size ? 0 : real * speed;
  const old = g.lesson; if (dt) g.tick(dt); if (g.lesson !== old) hud();
  if (!g.spot) return;
  if (sayT > 0 && (sayT -= dt) <= 0) say('');
  animate(dt); draw();
  if (stats.pending) { stats.latency.push(performance.now() - stats.pending); stats.pending = 0; if (stats.latency.length > 200) stats.latency.shift(); }
  stats.frames++;
}
function animate(dt) {
  for (const k of ['squashT', 'splatT', 'glossT', 'jellyT', 'sweep', 'no', 'wink', 'xray', 'fade', 'flash']) fx[k] += dt;
  if (fx.pop !== undefined) fx.pop += dt;
  const c = g.centre(), P = g.phase, t = g.t, moving = performance.now() < animUntil || P !== 'paint' || fx.splatT < .6;
  if (moving) glDirty = true;
  pose.x = c.x + fx.over.x; pose.y = c.y + TOP + fx.over.y; pose.hop = 0;
  if (fx.snap) { fx.snap.t += dt; const k = 1 - out3(fx.snap.t / .08); pose.x += fx.snap.x * k; pose.y += fx.snap.y * k; if (fx.snap.t >= .08) fx.snap = null; glDirty = true; }
  // squash and jelly
  let sq = fx.squashT < .4 ? fx.squash * Math.exp(-fx.squashT * 9) * Math.cos(fx.squashT * 26) : 0, sx = 1 + sq, sy = 1 - sq * 1.1;
  U.jelly.value.z = fx.jellyT < .32 ? 5.5 * Math.exp(-fx.jellyT * 11) * Math.min(1, fx.jellyT * 60) : 0; U.jelly.value.w = fx.jellyT;
  const sp = out3(fx.splatT / .18); for (let i = 0; i < 3; i++) if (U.sp.value[i].z < 1) U.sp.value[i].z = sp >= .999 ? 1 : Math.max(.03, sp * .97);
  U.gloss.value = fx.glossT < .4 ? Math.pow(1 - fx.glossT / .4, 1.5) : 0;
  // stretch while sliding; velocity fades when the finger rests
  const dragging = ptr && ptr.mode === 'body' && ptr.moved; const f = Math.exp(-dt * 14); fx.vel.x *= f; fx.vel.y *= f; const v = Math.hypot(fx.vel.x, fx.vel.y); if (dragging) A.slide(v); else if (v > .01) { fx.vel.x *= .5; fx.vel.y *= .5; }
  const rub = Math.hypot(fx.over.x, fx.over.y); U.shear.value.set(clamp(fx.vel.x * 1.1, -9, 9) + fx.over.x * .8, clamp(fx.vel.y * 1.1, -9, 9) + fx.over.y * .8); if (v > .05 || rub > .1) glDirty = true;
  if (fx.no < .45) { U.shear.value.x += Math.sin(fx.no * 42) * 16 * (1 - fx.no / .45); pose.x += Math.sin(fx.no * 42) * 5 * (1 - fx.no / .45); glDirty = true; }
  U.alpha.value = P === 'paint' && fx.xray < CFG.tXray ? (fx.xray < .75 ? .2 : lerp(.2, 1, (fx.xray - .75) / .25)) : 1; if (fx.xray < 1.1) glDirty = true;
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
      once('d', .3, () => A.play('door')); once('s', .62, () => A.play('step', .9)); once('s2', .9, () => A.play('step', 1)); once('h', 1.25, () => { A.play('heart'); buzz([20, 120, 20]); }); once('h2', 1.95, () => A.play('heart'));
      const a = ease(seg(u, .3, .5)), b = ease(seg(u, .95, 1.35)), e = Z(), pan = Math.sin(seg(u, .3, 1.15) * Math.PI * 2) * 34 * (1 - b), k0 = lerp(1, .84, a);
      aim(lerp(k0, e[0], b), lerp(lerp(fxx, W / 2 + (fxx - W / 2) * .84, a) + pan, e[1], b), lerp(lerp(fyy, mid + (fyy - mid) * .84, a), e[2], b));
    }
  }
  if (P === 'caught') {
    const cue = fx.cue, once = (n, at, fn) => { if (t >= at && !cue[n]) { cue[n] = 1; fn(); } }, part = g.reason.part, py = g.whole ? .1 * body.H : [-.36, 0, .33][part] * body.H;
    const zi = out3(seg(t, 0, .22)), zo = ease(seg(t, 1.1, 1.36)), z = zi * (1 - zo); aim(lerp(1.0, 1.36, z), lerp(fxx, W / 2, z), lerp(fyy, VH * .42, z));
    once('p', .4, () => { A.play('stretch'); }); once('b', 1.12, () => { A.play('boing'); buzz(40); fx.squash = .2; fx.squashT = 0; fx.jellyT = 0; U.jelly.value.set(0, py, 0, 0); }); once('o', 1.3, () => { if (!g.loses) say('안경… 안경…', 1); }); once('g', 1.75, () => { say(['안경… 안경…', '돋보기… 돋보기…', '쌍안경이 어딨더라…'][Math.min(2, g.fails - 1)], .5); });
    const pl = t < 1.12 ? ease(seg(t, .42, 1.08)) : 0; U.grab.value.set(body.W * .16, py, 40); U.pull.value.set(body.W * .24 * pl, body.H * .46 * pl); fx.hand = pl;
  }
  if (P === 'eat') {
    const z = out3(seg(t, 0, .3)); aim(lerp(1.12, 1, z), lerp(lerp(fxx, W / 2, .6), fxx, z), lerp(lerp(fyy, midV, .35), fyy, z)); U.shade.value = seg(t, .12, .22);
    if (t > .12 && !fx.cue.pop) { fx.cue.pop = 1; setPaints('b', [null, null, null], U.pb); setPaints('a', [null, null, null], U.pa); for (const s of U.sp.value) s.z = 1; fx.squash = -.22; fx.squashT = 0; A.play('hop'); }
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
  bodyMesh.position.set((pose.x - geo.cx) / geo.s, -(pose.y - pose.hop - TOP - geo.cy) / geo.s, 0); bodyMesh.scale.setScalar(1 / geo.s);
}

/* ---------------- 2D overlay ---------------- */
const c2 = cx2;
function toScreen(x, y) { return [view.k * x + view.tx, view.k * y + view.ty]; }
function path(poly) { c2.beginPath(); poly.forEach((p, i) => { const q = deform(p[0], p[1]); i ? c2.lineTo(q[0], q[1]) : c2.moveTo(q[0], q[1]); }); c2.closePath(); }
function inBody(fn) { c2.save(); c2.translate(...toScreen(pose.x, pose.y - pose.hop)); c2.scale(view.k, view.k); fn(); c2.restore(); }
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
  const now = performance.now() / 1000, P = g.phase, t = g.t, C = g.centre(), bob = Math.sin(now * 5) * .5 + .5;
  // guide lines on the body: only while they mean something
  if (P === 'paint' && !g.whole) {
    const carrying = ptr && ptr.mode === 'scene' && ptr.moved, target = carrying ? targetPart() : -1, holding = g.held && (!ptr || ptr.mode === 'body') && g.score.shown < CFG.pass;
    inBody(() => {
      if (carrying || holding || g.paints.some(p => !p)) { c2.setLineDash([5, 6]); c2.lineWidth = 2; for (const s of [CFG.seam1, CFG.seam2]) { const a = S.mapUV(-1, s, body.W, body.H), b = S.mapUV(1, s, body.W, body.H); c2.strokeStyle = 'rgba(255,255,255,.8)'; c2.lineDashOffset = 0; c2.beginPath(); c2.moveTo(a[0] + 4, a[1]); c2.lineTo(b[0] - 4, b[1]); c2.stroke(); c2.strokeStyle = 'rgba(58,46,42,.7)'; c2.lineDashOffset = 5.5; c2.stroke(); } c2.setLineDash([]); }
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
  if (P === 'paint' && g.held && !g.whole && !fx.fly && !(ptr && ptr.mode === 'scene')) { const e = Math.min(1, (fx.pop || 1) / .15); teardrop(pose.x, Math.max(TOP + 34, pose.y - body.H / 2 - 24 - bob * 5), 17 * e, g.held, bob * .05); }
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
  const L = g.lesson, T = g.spot.looks[0].teachAt || {}, px = p => { const q = SP.project(geo, p[0], p[1], 0); return [q[0], q[1] + TOP]; }, u = (now * .55) % 1, a = Math.min(1, u * 8, (1 - u) * 8);
  if (!L) return;
  if (L.type === 'poke') { const [x, y] = px(T.pick), d = Math.abs(Math.sin(now * 3.2)); hand(x, y + d * 14, 1 - d, 1); if (d < .35) ring(x, y, 26 * (1 - d), .9 - d * 2, '#fff'); }
  if (L.type === 'drag') { const [x, y] = px(T.drag), q = [C.x + 34, C.y + TOP + [-.33, 0, .36][T.part] * body.H], m = ease(seg(u, .2, .75)), hx = lerp(x, q[0], m), hy = lerp(y, q[1], m); if (u > .14 && u < .8) teardrop(hx, hy - 34, 15, guide.p && guide.s === g.spot ? guide.p : (guide.s = g.spot, guide.p = S.pickAt(curView.bg, x, y - TOP)), 0); else if (u <= .14) ring(x, y, 24, .9, '#fff'); hand(hx, hy, u < .8 ? 1 : 0, a); }
  if (L.type === 'tapPart') { let b = g.paints.findIndex(p => !p); if (b < 0) b = 1; const d = Math.abs(Math.sin(now * 3.2)); hand(C.x + 40, C.y + TOP + [-.33, 0, .36][b] * body.H + d * 14, 1 - d, 1); }
  if (L.type === 'slide' && g.shift) { const m = ease(seg(u, .2, .75)), l = Math.hypot(g.shift.x, g.shift.y) || 1, q = Math.max(46, l) / l; arrows(g.shift, bob); hand(C.x + 26 + g.shift.x * q * m, C.y + TOP + 12 + g.shift.y * q * m, 1, a); }
}
function arrows(d, bob) { const C = g.centre(), y = C.y + TOP; if (Math.abs(d.y) > 4) { const s = Math.sign(d.y); for (const q of [-1, 1]) arrow(C.x + q * (body.W / 2 + 28), y + s * bob * 10, s * Math.PI / 2, .9, 1); } if (Math.abs(d.x) > 4) { const s = Math.sign(d.x); arrow(C.x + s * bob * 10, y + body.H / 2 + 26 > TOP + SH - 46 ? y - body.H / 2 - 24 : y + body.H / 2 + 26, s < 0 ? Math.PI : 0, .9, 1); } }
function snackFly(t) {
  const n = g.pieces, gap = n > 1 ? .42 : 0; for (let i = 0; i < n; i++) { const u = seg(t, .45 + i * gap, .65 + i * gap); if (u <= 0 || u >= 1) continue; const w = g.spot.shelf, p = SP.project(geo, w[0] + (i - (g.spot.value - 1) / 2) * .36, w[1], .16), x = lerp(p[0], pose.x, u), y = lerp(p[1] + TOP, pose.y - body.H * .2, u) - Math.sin(u * Math.PI) * 40; c2.fillStyle = SP.SNACKS[g.spot.snack].color; c2.strokeStyle = INK; c2.lineWidth = 3; c2.beginPath(); c2.arc(x, y, 16, 0, 7); c2.fill(); c2.stroke(); }
}
function gazeFx(t) {
  const u = g.knock ? t - CFG.tKnock : t, gr = c2.createRadialGradient(W / 2, VH * .47, W * .35, W / 2, VH * .47, VH * .62), a = out3(t / .3); gr.addColorStop(0, 'rgba(20,14,12,0)'); gr.addColorStop(1, `rgba(20,14,12,${.85 * a})`); c2.fillStyle = gr; c2.fillRect(0, 0, W, VH);
  const lid = q => { if (q <= 0) return; const h = VH * .5 * q; c2.fillStyle = '#1b1311'; c2.beginPath(); c2.moveTo(0, 0); c2.lineTo(W, 0); c2.lineTo(W, h * .8); c2.quadraticCurveTo(W / 2, h * 1.35, 0, h * .8); c2.fill(); c2.beginPath(); c2.moveTo(0, VH); c2.lineTo(W, VH); c2.lineTo(W, VH - h * .8); c2.quadraticCurveTo(W / 2, VH - h * 1.35, 0, VH - h * .8); c2.fill(); };
  const b = g.again ? .75 : 1.5; lid(Math.sin(seg(u, b, b + .2) * Math.PI)); lid(1.0 * (1 - seg(u, g.again ? 0 : .28, g.again ? .25 : .55)) * (u > (g.again ? 0 : .12) ? 1 : 0) * (u < .28 && !g.again ? seg(u, .12, .28) : 1));
  if (u < 0) { c2.fillStyle = '#fff'; c2.font = '900 30px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 8; c2.strokeStyle = INK; const x = W / 2 + Math.sin(t * 60) * 3; c2.strokeText('철컥…', x, TOP + 60); c2.fillText('철컥…', x, TOP + 60); }
  const q = g.again ? .7 : 1.45; if (u > q) { const s = Math.min(1, (u - q) / .12); c2.save(); c2.translate(W / 2, TOP + 56); c2.scale(s, s); c2.rotate(Math.sin(u * 6) * .1); c2.font = '900 70px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 12; c2.lineJoin = 'round'; c2.strokeStyle = INK; c2.strokeText('?', 0, 20); c2.fillStyle = '#fff'; c2.fillText('?', 0, 20); c2.restore(); }
}
function caughtFx(t) {
  const gr = U.grab.value, pl = fx.hand || 0;
  if (t > .15 && t < 1.55) { const [x, y] = [gr.x + U.pull.value.x, gr.y + U.pull.value.y], s = toScreen(pose.x + x, pose.y + y), inn = out3(seg(t, .15, .42)), o = ease(seg(t, 1.12, 1.5)); glove(s[0] + (o * 40), s[1] + (1 - inn) * 420 + o * 460, -.18, t < .42 || t > 1.12 ? .7 : 0); }
  if (g.loses && t > 1.1) { const i = g.robbed ? g.pieces : g.pieces - 1, w = g.spot.shelf, p = SP.project(geo, w[0] + (i - (g.spot.value - 1) / 2) * .36, w[1], .16), s = toScreen(p[0], p[1] + TOP), u = ease(seg(t, 1.1, 1.35)), o = ease(seg(t, 1.45, 1.8)), d = (1 - u + o) * 320; if (g.robbed && o < 1) { c2.fillStyle = SP.SNACKS[g.spot.snack].color; c2.strokeStyle = INK; c2.lineWidth = 3; c2.beginPath(); c2.arc(s[0] + d, s[1] - d * .2, 17, 0, 7); c2.fill(); c2.stroke(); } if (o < 1) glove(s[0] + d, s[1] - d * .2, -1.75, g.robbed ? .3 : .8, 300); }
  if (t < .3) { c2.fillStyle = `rgba(255,255,255,${.5 * (1 - t / .3)})`; c2.fillRect(0, 0, W, VH); }
}

/* ---------------- start ---------------- */
function initGL() {
  renderer = new T3.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T3.SRGBColorSpace; renderer.toneMapping = T3.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  scene = new T3.Scene(); camera = new T3.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  scene.add(new T3.AmbientLight(0xffffff, LIGHT.amb * Math.PI)); sun = new T3.DirectionalLight(0xffffff, LIGHT.dir * Math.PI); sun.position.copy(LIGHT.d).multiplyScalar(20); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const q = sun.shadow.camera; q.left = -8; q.right = 8; q.top = 9; q.bottom = -9; q.near = 1; q.far = 45; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 5; scene.add(sun);
  $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); hold('gl', true); }); $('gl').addEventListener('webglcontextrestored', () => { hold('gl', false); builtFor = null; if (g.spot) g.refreshView(); glDirty = true; });
}
function relayout() {
  const old = bodyH; if (!layout()) return; makeBodyMesh(); A.slide(0); ptr = null; fx.fly = null;
  const spot = g.spot || SP.SPOTS[0]; if (g.spot) { const r = bodyH / old; g.off = { x: Math.round(g.off.x * r), y: Math.round(g.off.y * r) }; g.refreshView(); } else openView(spot);
  setPaints('b', g.paints, U.pb); glDirty = true; alive(.3); if (!g.spot) titleShot();
}
function titleShot() { const s = SP.SPOTS[0]; pose.x = geo.bx; pose.y = geo.by + TOP; U.shade.value = 1; bodyMesh.position.set((geo.bx - geo.cx) / geo.s, -(geo.by - geo.cy) / geo.s, 0); bodyMesh.scale.setScalar(1 / geo.s); view.k = .8; view.tx = W * .1; view.ty = VH * .1; applyCamera(view); renderer.render(scene, camera); c2.setTransform(pr, 0, 0, pr, 0, 0); c2.clearRect(0, 0, W, VH); g.phase = 'title'; inBody(eyes); }
layout(); body = body || S.makeBody(bodyH); makeParts();
try { initGL(); renderer.setPixelRatio(pr); renderer.setSize(W, VH, false); makeBodyMesh(); setPaints('a', [null, null, null], U.pa); setPaints('b', [null, null, null], U.pb); openView(SP.SPOTS[0]); titleShot(); } catch (e) { console.error(e); $('err').classList.add('on'); return; }
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 120); });
requestAnimationFrame(frame);

if (TEST) window.__test = {
  g, S, SP, CFG, stats, fx, audio: A, body: () => body, geo: () => geo, view, get layout() { return { W, VH, TOP, BOT, SH, pr, bodyH }; },
  speed: v => { speed = v; }, get ptr() { return ptr; }, U,
  goto(id, skip) { $('title').classList.remove('on'); $('done').classList.remove('on'); g.goto(SP.SPOTS.findIndex(s => s.id === id)); if (skip) { g.t = 99; g.tick(0); } },
  state: () => ({ phase: g.phase, spot: g.spot && g.spot.id, shown: g.score.shown, value: g.score.value, parts: g.score.parts, off: g.off, held: !!g.held, paints: g.paints.map(p => p && p.kind), pieces: g.pieces, fails: g.fails, belly: g.belly, lesson: g.lesson && g.lesson.type, reason: g.reason, clock: g.clock, prints: g.prints, centre: g.spot && g.centre() }),
  answer() { const L = g.spot.looks[0], s = L.answer; return { off: { x: Math.round(s.shift[0] * bodyH), y: -Math.round(s.shift[1] * bodyH) }, pick: s.pick.map(p => { const q = SP.project(geo, p[0], p[1], 0); return { x: q[0], y: q[1] }; }) }; },
  setPaint(paints, off) { g.paints = paints; g.off = off; g.held = null; g.reason = null; setPaints('a', paints, U.pa); setPaints('b', paints, U.pb); for (const s of U.sp.value) s.z = 1; fx.splatT = fx.glossT = fx.jellyT = fx.squashT = 9; fx.xray = 9; g.refreshView && (g.score = S.measure(curView.bg, body, paints, geo.bx + off.x, geo.by + off.y)); g.lesson = null; hud(); glDirty = true; alive(.2); },
  exportBg() { const b = curView.bg, enc = a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }; return { id: g.spot.id, w: b.w, h: b.h, bodyH, rgb: enc(b.rgb), pat: enc(b.pat), patterns: b.patterns }; },
  /* the frozen screen read back from the canvas: same formula, but the body colour comes from the real frame */
  readScreen(freeze) { const gl = renderer.getContext(), pw = Math.round(W * pr), ph = Math.round(SH * pr), y0 = Math.round(VH * pr) - Math.round(TOP * pr) - ph, b = new Uint8Array(pw * ph * 4), keep = Object.assign({}, view); bodyMesh.position.set((geo.bx + g.off.x - geo.cx) / geo.s, -(geo.by + g.off.y - geo.cy) / geo.s, 0); U.squash.value.set(1, 1); U.shear.value.set(0, 0); U.jelly.value.z = 0; U.shade.value = U.gloss.value = 0; U.alpha.value = 1; applyCamera(BASE); renderer.render(scene, camera); gl.readPixels(0, y0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); applyCamera(keep);
    const B = curView.bg, c = body.fine, X0 = geo.bx + g.off.x, Y0 = geo.by + g.off.y, q = [0, 0, 0]; let s = 0; for (let i = 0; i < c.n; i++) { const x = X0 + c.x[i], y = Y0 + c.y[i]; let r = 0, gg = 0, bb = 0, n = 0; for (let yy = Math.round(y * pr); yy < Math.round((y + 1) * pr); yy++) for (let xx = Math.round(x * pr); xx < Math.round((x + 1) * pr); xx++) { const o = ((ph - 1 - yy) * pw + xx) * 4; r += b[o]; gg += b[o + 1]; bb += b[o + 2]; n++; } S.lab(r / n, gg / n, bb / n, q); const o = (y * B.w + x) * 3; s += S.cellScore(Math.hypot(q[0] - B.lab[o], q[1] - B.lab[o + 1], q[2] - B.lab[o + 2])); } glDirty = true; return s / c.n * 100; }
};
})();
