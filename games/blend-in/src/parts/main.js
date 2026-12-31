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
const albedo = K.albedo; let sun = null, hemi = null, lightName = '';
/* sun x facing + mean of sky and ground = exactly 1 in every channel: a face turned to the owner keeps its colour in any light */
function setLight(n) {
  if (n === lightName) return K.setRoom(n); lightName = n; const c = K.setRoom(n), d = new T3.Vector3(...c.d).normalize(), avg = c.sun.map(v => 1 - v * d.z); sun.color.setRGB(...c.sun); hemi.color.setRGB(...avg.map((v, i) => v + c.split[i] + .10)); hemi.groundColor.setRGB(...avg.map((v, i) => v - c.split[i] - .10)); veil(n); sun.position.copy(d).multiplyScalar(20); sun.position.x += 1; sun.position.y -= 1.1;
  U.key.value.set(...(n === 'dusk' ? [-.6, -.42, .66] : [.5, -.62, .6])).normalize(); U.bounce.value.setRGB(...{ morning: [.56, .83, .74], day: [.62, .75, .89], dusk: [.95, .70, .50], title: [.85, .55, .35] }[n] || [.55, .45, .70]);
}
const veil = n => { if (veil.n !== n) { veil.n = n; $('veil').style.background = K.VEIL[n] || 'none'; } };
function frontTexture(F, i) {
  const str = K.STR[F[0]], f = extend(F), w = f[2] - f[0], h = f[3] - f[1], r = Math.min(str ? 400 : 300, 2000 / Math.max(w, h)), c = el('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r);
  const g2 = c.getContext('2d'), X = x => (x - f[0]) * c.width / w, Y = y => (y - f[1]) * c.height / h, [, , dress] = K.KIND[F[5]];
  if (str) { const v = str.axis === 'y', a0 = v ? f[1] : f[0], a1 = v ? f[3] : f[2], P = K.PERIOD / 2, Z = v ? Y : X; for (let n = Math.floor((a0 - F[6]) / P); F[6] + n * P < a1; n++) { g2.fillStyle = str.c[n & 1]; const a = Z(F[6] + n * P), b = Z(F[6] + (n + 1) * P); v ? g2.fillRect(0, a, c.width, b - a + .5) : g2.fillRect(a, 0, b - a + .5, c.height); } }
  else { g2.fillStyle = F[0]; g2.fillRect(0, 0, c.width, c.height); (K.DRESS[dress || F[5]])(g2, F[0], X, Y, r, f, i, F[7]); }
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* faces that touch the frame go on beyond it: for the strip above, small margins and the wider camera moves */
/* edges are laid on whole pixels, so every screen density shows (and reads) the same border */
let snapG = null; const snap = (v, o) => snapG ? (Math.round(snapG[o] + v * snapG.H) - snapG[o]) / snapG.H : v;
const extend = F => [F[1] <= 0 ? -.8 : snap(F[1], 'fx'), F[2] <= 0 ? -2.2 : snap(F[2], 'fy'), F[3] >= 2.05 ? 2.85 : snap(F[3], 'fx'), F[4] >= 2.4 ? 3.9 : snap(F[4], 'fy')];
const at = (x, y, z) => { const E = SP.EYE, q = (E.d - z) / E.d; return [E.x + (x - E.x) * q, -(E.y + (y - E.y) * q), z, q]; };   // the frame point (x, y), standing at depth z
const pieceX = (spot, i) => spot.feast ? 0 : (i - (spot.value - 1) / 2) * K.SNACK_GAP;
let builtFor = null, dropping = [], doorG = null;
const lightOf = spot => spot.light || K.ROOM_LIGHT[spot.room];
/* one material of every kind is never freed: its shader stays, so the next set needs no compiling */
const kept = new Map(); function freeMat(m) { const P = renderer.properties.get(m).currentProgram; if (P && !kept.has(P.cacheKey)) { kept.set(P.cacheKey, m); m.map = null; } else m.dispose(); }
const drop3d = G => G && G.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); freeMat(m); } });
/* old: the look whose table is being laid again: whatever was not there before drops in.
 * A generator: every yield is a place where the work may go on in the next frame. The old set stays until the new one is whole */
function* setSteps(spot, look, old) {
  const set = new T3.Group(), pieces = [], falling = [], L = spot.looks[look], G0 = SP.geometry(L, W, SH, bodyH), ids = SP.patterns(L, { H: 1, fx: 0, fy: 0 }), had = old ? spot.looks[old - 1].faces.map(String) : null, light = lightOf(spot); let door = null;
  const mesh = (geom, mat, p, cast) => { const m = new T3.Mesh(geom, mat); m.position.set(p[0], p[1], p[2]); m.castShadow = !!cast; m.receiveShadow = true; set.add(m); return m; };
  const back = L.faces.findIndex(F => K.KIND[F[5]][0] < -.25); let whole = false; try {
  for (const [i, F] of L.faces.concat(K.EXTRA[spot.id] || []).entries()) {
    snapG = G0; K.setRoom(light);        // other work may have run in between
    const [z, deep, , loose] = K.KIND[F[5]], f = extend(F), p = at((f[0] + f[2]) / 2, (f[1] + f[3]) / 2, z), w = (f[2] - f[0]) * p[3], h = (f[3] - f[1]) * p[3], parts = [], tex = frontTexture(F, i);
    const m = mesh(new T3.PlaneGeometry(w, h), new T3.MeshLambertMaterial({ map: tex, alphaTest: .5 }), [p[0], p[1], z + i * .0004], loose); m.receiveShadow = false; parts.push(m);   // no shadow ever falls where the body can be
    m.userData.pat = Math.max(0, ids.findIndex(q => q && q.face === i));
    if (deep) parts.push(mesh(new T3.BoxGeometry(w - .004, h - .004, deep), new T3.MeshLambertMaterial({ color: albedo(K.STR[F[0]] ? K.STR[F[0]].c[0] : F[0]).multiplyScalar(.86) }), [p[0], p[1], z - deep / 2 - .002], true));
    if (i === back) for (const [y0, y1, op] of [[-1.7, 0, .34], [0, 3.9, .026]]) { const q = at(1.025, (y0 + y1) / 2, z), s = mesh(new T3.PlaneGeometry(6 * q[3], (y1 - y0) * q[3]), new T3.ShadowMaterial({ color: '#2A1722', opacity: op, transparent: true, depthWrite: false }), [q[0], q[1], z + .02]); s.userData.veil = true; }   // shadows of the props: strong above the frame, a breath inside it
    if (had && !had.includes(String(F))) for (const q of parts) falling.push({ m: q, y: q.position.y, x: (f[0] + f[2]) / 2, top: f[1] });
    if (i < 3) yield 'next'; renderer.initTexture(tex); yield i < 3 ? 'next' : 0;     // the big walls: painted in one frame, handed over in the next
  }
  for (const P of K.PROPS[spot.id] || spot.props || []) {
    const [t, x, y, z, ...a] = P, p = at(x, y, z), G = new T3.Group(); G.position.set(p[0], p[1], z); G.scale.setScalar(p[3]); set.add(G);
    for (const [ge, c, o, r] of K.PROP[t](...a)) { const m = new T3.Mesh(ge, c && c.isMaterial ? c : K.PH(c)); if (o) m.position.set(...o); if (r) m.rotation.set(...r); m.castShadow = !m.material.isMeshBasicMaterial; m.receiveShadow = true; G.add(m); } yield;
  }
  for (const [x, y, r] of K.BLOBS[spot.id] || []) { const p = at(x, y, .01), m = mesh(new T3.CircleGeometry(r, 28), new T3.MeshBasicMaterial({ color: '#2A1A10', transparent: true, opacity: .26, depthWrite: false }), [p[0], p[1], .012]); m.scale.y = .2; }
  if (spot.door) { const [x, y, z, s] = spot.door, p = at(x, y, z); door = K.door3D(); door.position.set(p[0], p[1], z); door.scale.setScalar(s * p[3]); set.add(door); yield; }
  if (spot.snack) {
    const [sx, sy] = L.snack; mesh(new T3.LatheGeometry([[0, -.012], [.07, -.012], [.12, .012], [.11, .014], [0, 0]].map(p => new T3.Vector2(...p)), 28), K.PH('#F4F1EA', 70, .3), at(sx, sy + .098, .06).slice(0, 3));
    for (let i = 0, n = spot.feast ? 3 : spot.value; i < n; i++) {
      const p = at(sx + pieceX(spot, i), sy, .08), G = new T3.Group(); G.position.set(p[0], p[1], .08); set.add(G); pieces.push(G);
      K.SNACK3D[spot.snack]((ge, c, a, b, d) => { const m = new T3.Mesh(ge, c); m.position.set(a || 0, b || 0, d || 0); m.receiveShadow = true; G.add(m); return m; }, i);
    } yield;
  }
  whole = true; if (setGroup) { scene.remove(setGroup); drop3d(setGroup); } setGroup = set; scene.add(set); pieces3d = pieces; dropping = falling; doorG = door; snapG = G0; setLight(light); scene.background = new T3.Color(K.STR[L.faces[0][0]] ? '#fff' : L.faces[0][0]); renderer.shadowMap.needsUpdate = true; builtFor = [spot.id, look, W, SH].join();
  } finally { if (!whole) drop3d(set); }
}
const buildSet = (spot, look, old) => { for (const _ of setSteps(spot, look, old)); };
const showPieces = (spot, look, n) => pieces3d.forEach((p, i) => { p.visible = spot.feast ? i >= look : i < n; });

/* ---------------- the body: a flat plate, unlit, with its own shader ---------------- */
const U = { a0: { value: null }, a1: { value: null }, a2: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null },
  pa: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] }, pb: { value: [new T3.Vector2(), new T3.Vector2(), new T3.Vector2()] },
  sp: { value: [new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0), new T3.Vector4(0, 0, 1, 0)] },
  al: { value: new T3.Vector3(1, 1, 1) }, ra: { value: new T3.Vector3() }, rb: { value: new T3.Vector3() },
  size: { value: new T3.Vector2(158, 190) }, squash: { value: new T3.Vector2(1, 1) }, shear: { value: new T3.Vector2() }, pull: { value: new T3.Vector2() }, grab: { value: new T3.Vector3(0, 0, 45) },
  jelly: { value: new T3.Vector4(0, 0, 0, 0) }, gloss: { value: 0 }, shade: { value: 1 }, puff: { value: 0 }, dent: { value: new T3.Vector3(0, 0, 0) }, gone: { value: 0 },
  relief: { value: null }, key: { value: new T3.Vector3(.5, -.62, .6).normalize() }, bounce: { value: new T3.Color(.56, .83, .74) }, bean: { value: .5 }, spark: { value: new T3.Vector3() }, now: { value: 0 } };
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
 float R=s.z*size.y*1.25+ (sin(an*7.+s.w)*5.+sin(an*4.-s.w*2.)*3.)*min(1.,s.z*4.);
 float r=length(d), aa=1.2; vec3 c=mix(B,A,smoothstep(-aa,aa,r-R)); float rim=smoothstep(3.4,1.6,abs(r-R+2.6))*.85+smoothstep(15.,2.,R-r)*.30; return r<R? mix(c,min(vec3(1.),B*1.16+.16),rim):c; }
uniform sampler2D relief; uniform vec3 key, bounce; uniform float bean;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 mochi(vec3 skin){
 vec2 q=vP/size.y; vec4 t=texture2D(relief,vec2(q.x+.5,q.y/1.06+.5)); vec3 n=normalize(t.rgb*2.-1.); float th=t.a;
 float d=clamp((dot(n,key)+.38)/1.38,0.,1.);                       // wrap .55: light bleeds round the dough
 vec3 lit=vec3(1.,.985,.945), mid=vec3(.984,.910,.835), low=vec3(.890,.660,.545);   // #FFFBF1 #FDECD9 #F1C3A7: never grey
 vec3 m=mix(low,mid,smoothstep(.02,.60,d)); m=mix(m,lit,smoothstep(.58,.98,d));
 float edge=1.-smoothstep(.10,.62,th);                            // thin dough lets light through
 m+=vec3(.075,.030,-.02)*edge*(.4+.6*smoothstep(.2,-.6,dot(n.xy,key.xy)));
 vec2 b=(q-vec2(.0,.135))/vec2(.215,.185); float bb=1.-smoothstep(.15,1.05,length(b)); m=mix(m,m*vec3(.86,.66,.66),bb*.62*bean);   // red bean filling
 m=mix(m,m*bounce*1.25,.30*smoothstep(.35,1.,1.-n.z)*smoothstep(.15,-.7,dot(n.xy,key.xy)));       // colour of the room in the shade edge
 float hn=smoothstep(-.400,-.440,q.y)*(1.-smoothstep(.055,.085,abs(q.x-.012))); m=mix(m,vec3(.93,.58,.20)*(.78+.30*d),hn);   // honey-dipped horn
 vec3 hv=normalize(key+vec3(0.,0.,1.)); float s=max(dot(n,hv),0.); float flour=h21(floor(vP*1.6))*.5+h21(floor(vP*.7+9.))*.5;
 m+=vec3(1.,.97,.9)*(pow(s,16.)*.07+pow(s,150.)*.60)*(.55+.45*flour); m-=vec3(.010,.014,.018)*(flour-.5);
 return m*skin/vec3(.988,.976,.952); }
void main(){ float v=vP.y/size.y+.5; vec3 A,B; vec4 s; float w;
 if(v<.3){A=texture2D(a0,tl(ra.x,pa[0])).rgb;B=texture2D(b0,tl(rb.x,pb[0])).rgb;s=sp[0];w=al.x;}
 else if(v<.7){A=texture2D(a1,tl(ra.y,pa[1])).rgb;B=texture2D(b1,tl(rb.y,pb[1])).rgb;s=sp[1];w=al.y;}
 else {A=texture2D(a2,tl(ra.z,pa[2])).rgb;B=texture2D(b2,tl(rb.z,pb[2])).rgb;s=sp[2];w=al.z;}
 vec3 c=splash(A,B,s);
 if(gloss>0.){ vec2 q=vP/size; float h=smoothstep(.16,.0,length((q-vec2(-.2,-.27))*vec2(1.,1.7)))+.7*smoothstep(.10,.0,length((q-vec2(.22,.05))*vec2(1.6,1.)))+.5*smoothstep(.93,1.,abs(vU.x)); c=mix(c,vec3(1.),clamp(h,0.,1.)*gloss*.65); }
 if(shade>0.) c=mix(c,mochi(c),shade);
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
/* relief of the real (3D) mochi: solve lap(h) = -1 inside the outline, height = sqrt(h), add cheeks, belly, arms, feet. rgb = normal, a = thickness */
function mochiRelief() { 
  const G = 128, w = G, h = Math.round(G * 1.06), mk = new Uint8Array(w * h), z = new Float32Array(w * h), SX = 1.0 / w, inb = (x, y) => body.contains(x, y, 0);
  const X = i => ((i + .5) / w - .5) * body.H * 1.0, Y = j => ((j + .5) / h - .5) * body.H * 1.06;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) mk[j * w + i] = inb(X(i), Y(j)) ? 1 : 0;
  for (let n = 0; n < 900; n++) for (let q = n & 1, j = 1; j < h - 1; j++) for (let i = 1 + ((j + q) & 1); i < w - 1; i += 2) { const k = j * w + i; if (mk[k]) z[k] += 1.8 * ((z[k - 1] + z[k + 1] + z[k - w] + z[k + w] + 1) / 4 - z[k]); }
  let m = 0; for (const v of z) m = Math.max(m, v); const H = new Float32Array(w * h), bump = (x, y, a, b, t) => t * Math.pow(Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2), 1.2);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (!mk[k]) continue; const x = X(i) / body.H, y = Y(j) / body.H; let v = .27 * Math.pow(z[k] / m, .50); v += bump(Math.abs(x) - .235, y + .15, .13, .10, .030) + bump(x, y - .13, .26, .23, .045);
    const ax = Math.abs(x) - .285, ay = y - .055, c = Math.cos(.55), s2 = Math.sin(.55); v += bump(ax * c + ay * s2, -ax * s2 + ay * c, .052, .115, .055);   // stubby arms on the belly
    v -= .040 * Math.exp(-((x / .024) ** 2)) * seg(y, .37, .47); H[k] = v; }
  for (let n = 0; n < 2; n++) { const o = H.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (mk[k]) H[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - w] + o[k + w]) / 8; } }
  const d = new Uint8Array(w * h * 4), dx = 2 / w, dy = 2 * 1.06 / h; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, g3 = (a, b) => H[Math.max(0, Math.min(h - 1, b)) * w + Math.max(0, Math.min(w - 1, a))]; let nx = -(g3(i + 1, j) - g3(i - 1, j)) / dx, ny = -(g3(i, j + 1) - g3(i, j - 1)) / dy; const l = Math.hypot(nx, ny, 1); d[k * 4] = (nx / l * .5 + .5) * 255; d[k * 4 + 1] = (ny / l * .5 + .5) * 255; d[k * 4 + 2] = (1 / l * .5 + .5) * 255; d[k * 4 + 3] = Math.min(255, H[k] / .32 * 255); }
  for (let n = 0; n < 5; n++) { const o = mk.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (o[k]) continue; const f = [k - 1, k + 1, k - w, k + w].filter(q => o[q]); if (!f.length) continue; for (let c = 0; c < 4; c++) d[k * 4 + c] = f.reduce((a, q) => a + d[q * 4 + c], 0) / f.length; mk[k] = 1; } }
  const t = new T3.DataTexture(d, w, h, T3.RGBAFormat); t.magFilter = t.minFilter = T3.LinearFilter; t.needsUpdate = true; return t;
}
function makeBodyMesh() {
  if (!U.relief.value) U.relief.value = mochiRelief();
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


/* ---------------- reading the background from the real render ----------------
 * Once per picture: right after the set is built, after a piece was taken, when the table is laid again. The scene is drawn small (one pixel
 * per CSS pixel) into a corner of the canvas, copied without waiting for the GPU, and turned into numbers a few rows per frame.
 * Whoever asks for view.bg before it is ready gets it at once: the rest then runs in one go. */
let job = null, work = null;            // work: other sets being built bit by bit (cells of the room, the table laid again)
function* readSteps(V, spot, look, sync) {
  const gl = renderer.getContext(), y0 = VH - TOP - SH, pats = SP.patterns(spot.looks[look], V.geo), n = W * SH * 4, buf = new Uint8Array(n), ids = pats.length > 1 ? new Uint8Array(n) : null;
  const shoot = out => { const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_READ); gl.readPixels(0, y0, W, SH, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return () => { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(b); }; };
  for (let tries = 0; ; tries++) {
    /* one pass into the corner of the canvas; afterwards everything is as it was. The frame itself draws the view over it */
    const pass = (out, prep) => {
      const vis = bodyMesh.visible, was = pieces3d.map(p => p.visible), falls = dropping.map(d => d.m.position.y); bodyMesh.visible = false; for (const d of dropping) d.m.position.y = d.y; showPieces(spot, look, V.pieces); applyCamera(BASE); renderer.setRenderTarget(null); renderer.setViewport(0, 0, W / pr, VH / pr);
      const undo = prep && prep(); renderer.render(scene, camera); const take = shoot(out); if (undo) undo(); renderer.setViewport(0, 0, W, VH); bodyMesh.visible = vis; pieces3d.forEach((p, i) => { p.visible = was[i]; }); dropping.forEach((d, i) => { d.m.position.y = falls[i]; }); applyCamera(view); if (sync()) renderer.render(scene, camera); glDirty = true; return take;
    };
    const take = [pass(buf)]; yield 'next';
    if (ids) take.push(pass(ids, () => {      // which pixels belong to a patterned face
      const keep = [], bgc = scene.background, black = new T3.MeshBasicMaterial({ color: 0, side: T3.DoubleSide }); scene.background = new T3.Color(0); const mats = pats.map((_, i) => { const m = new T3.MeshBasicMaterial(); m.color.setRGB(i * 40 / 255, i * 40 / 255, i * 40 / 255, T3.SRGBColorSpace); return m; });
      setGroup.traverse(o => { if (o.isMesh) { keep.push([o, o.material, o.visible]); if (o.userData.veil) o.visible = false; o.material = o.userData.pat ? mats[o.userData.pat] : black; } }); return () => { for (const [o, m, v] of keep) { o.material = m; o.visible = v; } scene.background = bgc; black.dispose(); mats.forEach(m => m.dispose()); };
    }));
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); yield 'next';
    if (!sync()) for (let i = 0; i < 40; i++) { const s = gl.clientWaitSync(fence, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED || sync()) break; yield 'wait'; } gl.deleteSync(fence); for (const f of take) { f(); yield; }
    let any = 0; for (let i = 0; i < n; i += 997 * 4) any |= buf[i] | buf[i + 1] | buf[i + 2]; if (any) break; if (tries) { if (!gl.isContextLost()) { $('err').classList.add('on'); hold('err', true); } return null; }
  }
  const rgb = new Uint8Array(W * SH * 3), pat = new Uint8Array(W * SH), bg = S.makeBg(W, SH, rgb, pat, pats, true);
  for (let y = 0; y < SH; y++) { let i = (SH - 1 - y) * W * 4, o = y * W * 3; if (ids) for (let x = 0, k = y * W; x < W; x++, k++) { const v = ids[i + x * 4]; if (v && v % 40 === 0) pat[k] = v / 40; } for (let x = 0; x < W; x++, i += 4, o += 3) { rgb[o] = buf[i]; rgb[o + 1] = buf[i + 1]; rgb[o + 2] = buf[i + 2]; } S.bgRows(bg, y, y + 1); if (y % 24 === 23) yield; }
  return bg;
}
/* { body, geo, bg, building }: bg appears as soon as somebody needs it */
function openView(spot, look, pieces) {
  const key = [spot.id, look, W, SH, bodyH, pieces].join(); if (job && job.key === key && !job.dead) { geo = job.V.geo; showPieces(spot, look, pieces); return curView = job.V; }
  let bg = null, sync = false; const V = { body, geo: SP.geometry(spot.looks[look], W, SH, bodyH), pieces, ready: false, building: builtFor !== [spot.id, look, W, SH].join(), get bg() { if (!bg) { sync = true; J.run(1e9); } return bg || (curView && curView !== V ? curView.bg : null); } };
  const steps = (function* () { if (V.building) { yield* setSteps(spot, look); V.building = false; geo = V.geo; showPieces(spot, look, pieces); yield; } return yield* readSteps(V, spot, look, () => sync); })();
  const J = { key, V, dead: false, ms: 0, worst: 0, run(budget) { const t0 = performance.now(); try { for (;;) { const s = steps.next(); if (s.done) { bg = s.value; V.ready = !!bg; J.dead = !bg; stats.reads++; if (bg) { stats.readMs.push(Math.round(J.ms + performance.now() - t0)); if (stats.readMs.length > 60) stats.readMs.shift(); } break; } if (s.value && !sync || performance.now() - t0 > budget) break; } } finally { const d = performance.now() - t0; J.ms += d; J.worst = Math.max(J.worst, d); } glDirty = true; } };
  J.cancel = () => { if (!V.ready) { try { steps.return(); } catch (e) {} J.dead = true; } }; if (job && job.V !== V) job.cancel(); work = null;
  if (!V.building) { geo = V.geo; showPieces(spot, look, pieces); } job = J; return curView = V;
}

/* ---------------- feel state ---------------- */
const fx0 = () => ({ drops: [], squash: 0, squashT: 9, soakT: 9, glossT: 9, jellyT: 9, over: { x: 0, y: 0 }, snap: null, vel: { x: 0, y: 0 }, sweep: 9, sweeps: 1, blink: null, no: 9, meter: 0, flyers: [], xray: 9, turnT: 9, turnA: 0, turnFrom: 0, taut: 9, tied: false, puffT: 9, eaten: 0, look: { x: 0, y: 0, t: 0 }, dent: 0, dentTo: 0, bounce: 9, newT: 9, bareStripe: [false, false, false], edge: null, edgeT: 9, full: 0, dust: [], slid: false, cue: {}, hand: 0, photo: null, clear: [0, 0, 0] });
let fx = fx0(), glDirty = true, animUntil = 0, speed = 1, sayT = 0, passN = 0, fps = { n: 0, t: 0 };
const alive = s => { animUntil = Math.max(animUntil, performance.now() + s * 1000); };
const heldBy = new Set(); function hold(why, yes) { yes ? heldBy.add(why) : heldBy.delete(why); A.pause(heldBy.has('hidden') || heldBy.has('land') || heldBy.has('pause')); }
function say(t, s) { const e = $('say'); if (t) { e.textContent = t; e.classList.toggle('long', t.includes('\n')); e.classList.add('on'); sayT = s || 1.2; } else e.classList.remove('on'); stage.classList.toggle('saying', !!t); }
function setPaints(target, paints, per) { paints.forEach((p, i) => { p = p || S.WHITE; U[target + i].value = paintTex(p); per.value[i].set(p.px, p.py); U['r' + target].value.setComponent(i, p.at ? 1 : 0); }); }
const bare = () => { setPaints('a', [null, null, null], U.pa); setPaints('b', [null, null, null], U.pb); for (const s of U.sp.value) s.z = 1; };

/* ---------------- save (GameMeta) ---------------- */
const save = window.GameMeta.createSave({ key: 'blend-in', version: 1, defaults: { sound: true, run: null, album: {}, best: 0, gifts: [] } }); save.load(); const D = () => save.data;
/* a save whose values have the wrong shape: only the broken parts are dropped */
(function mend() {
  const d = D(), obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, num = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : lo, ids = SP.ROOMS.flatMap(r => r.teach.concat(r.pick)), GIFTS = window.BlendGame.GIFTS, gifts = l => (Array.isArray(l) ? l : []).map(k => k === 'dough' ? 'keen' : k).filter((k, i, a) => GIFTS.includes(k) && a.indexOf(k) === i), pick = (o, ok) => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => ids.includes(k) && ok(v)));
  d.sound = d.sound !== false; d.best = num(d.best, 0, 1e6); d.gifts = gifts(d.gifts); d.album = pick(d.album, a => a && typeof a.v === 'number' && isFinite(a.v)); for (const k in d.album) { const a = d.album[k]; a.v = clamp(Math.round(a.v), 0, 100); if ('l' in a && ![0, 1, 2].includes(a.l)) delete a.l; if (a.img && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.img)) delete a.img; }
  const r = d.run, R = r && Number.isInteger(r.room) && SP.ROOMS[r.room]; if (!R || r.done || r.fill) { d.run = null; return; }
  d.run = { room: r.room, belly: Math.floor(num(r.belly, 0, R.belly)), eaten: Array.isArray(r.eaten) ? r.eaten.filter((k, i, a) => ids.includes(k) && a.indexOf(k) === i) : [], lost: pick(r.lost, v => v === 0 || v === 1), gifts: gifts(r.gifts), wrapUsed: !!r.wrapUsed, feast: Math.floor(num(r.feast, 0, 3)), time: num(r.time, 0, 1e6), seen: Math.floor(num(r.seen, 0, 1e6)), got: pick(r.got, v => typeof v === 'number'), refilled: Math.floor(num(r.refilled, 0, 1e6)), extra: ids.includes(r.extra) ? r.extra : null, moved: !!r.moved, robbed: !!r.robbed };
})();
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
    if (d === 'room' || d === 'gift' || d === 'done' || d === 'album') newScreen(); stage.dataset.p = d; if (d !== 'paint') { ptr = null; A.slide(0); fx.dent = fx.dentTo = 0; }
    if (d !== 'arrive') $('room').classList.remove('out'); if (d !== 'arrive') $('room').classList.toggle('on', d === 'room'); $('gift').classList.toggle('on', d === 'gift');
    if (d === 'room') openRoom();
    if (d === 'arrive') { event.not = null; fx = fx0(); bare(); bodyMesh.visible = true; A.musicOn(true); A.tense(0); if (!heldBy.size) A.play('hop'); }
    if (d === 'gaze') { say(''); A.musicOn(false); fx.cue = {}; if (g.verdict) { const o = [g.from.x - g.pos.x, g.from.y - g.pos.y]; fx.snap = { x: o[0], y: o[1], t: 0, d: CFG.tSlam }; fx.blink = null; A.play('slam'); A.play('ice'); buzz(25); } else A.play('ice'); }
    if (d === 'caught') { A.play('gasp'); say('어? 저게 뭐지?', .95); fx.cue = {}; }
    if (d === 'eat') { say(K.PASS[passN++ % K.PASS.length], 1.0); A.play('safe'); fx.cue = {}; fx.eaten = 0; bodyMesh.visible = true; U.gone.value = 0; A.musicOn(true); A.tense(0); }
    if (d === 'full') { A.play('up'); A.musicOn(true); fx.cue = {}; say('배부르다!', 1.9); }
    if (d === 'gift') say(''); if (d === 'door') { A.play('door'); fx.cue = {}; if (g.first) say(''); else { say('꼬르륵…', 1.3); A.play('hungry'); } }
    if (d === 'gift') { A.play('gift'); $('cards').innerHTML = ''; for (const k of g.offers()) { const b = el('button', 'key card', ICON[k](56) + `<span><b>${GIFT[k][0]}</b>${giftText(k, g.run.room + 1, false).replace('\n', '<br>')}</span>`); b.dataset.k = k; b.addEventListener('click', () => { A.init(); g.gift(k); }); $('cards').append(b); } }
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
  if (type === 'slide') { { const o = event.at || g.pos, j = Math.hypot(o.x - g.pos.x, o.y - g.pos.y); if (event.held && !d.tied && j > 14) fx.snap = { x: o.x - g.pos.x, y: o.y - g.pos.y, t: 0, d: .1 }; event.at = g.pos; event.held = d.tied; } fx.over = d.over; if (g.clear) { const n = g.clear.filter(Boolean).length; if (n > (event.clear || 0)) A.play('tick'); event.clear = n; } fx.xray = 9; fx.slid = true; hudMeter();
    /* wherever the body can go no further it says why: the arm, or the edge of the picture (which lights up) */
    const stop = d.tied ? '팔이 안 닿아요' : d.edge ? '여기가 끝이에요' : ''; if (d.edge) { fx.edge = d.edge; fx.edgeT = 0; } if (stop && stop !== fx.stop) { if (d.tied) fx.taut = 0; A.play('taut'); buzz(8); say(stop, 1.5); } else if (stop && $('say').textContent === stop && $('say').classList.contains('on')) sayT = Math.max(sayT, .9); fx.stop = stop; fx.tied = !!d.tied; }
  if (type === 'turn') { fx.turnFrom = fx.turnA; fx.turnT = 0; fx.xray = 9; fx.slid = true; const o = [d.from.x - d.to.x, d.from.y - d.to.y]; if (o[0] || o[1]) fx.snap = { x: o[0], y: o[1], t: 0, d: CFG.tTurn }; A.play('turn'); buzz(10); fx.look = { x: d.pose ? -1 : 1, y: .6, t: .3 }; }
  if (type === 'snap') { const ox = d.from.x - d.to.x + fx.over.x, oy = d.from.y - d.to.y + fx.over.y, moved = Math.hypot(d.from.x - d.to.x, d.from.y - d.to.y); if (Math.hypot(ox, oy) > .5) fx.snap = { x: ox, y: oy, t: 0, d: .08 }; fx.over = { x: 0, y: 0 }; fx.tied = false; fx.stop = ''; A.slide(0); if (moved > .5) { fx.sweep = 0; fx.sweeps = 1; A.play('snap'); buzz(20); } }
  if (type === 'score') { if (d.crossed) { A.play('up'); $('ice').classList.remove('ok'); void $('ice').offsetWidth; if (fx.sweep > .1) { fx.sweep = 0; fx.sweeps = 1; } } hud(); }
  if (type === 'lesson') hud();
  if (type === 'nod') { const b = $('turn'); b.classList.remove('nod'); void b.offsetWidth; b.classList.add('nod'); }
  if (type === 'notyet') { fx.no = 0; fx.blink = { part: d.part, t: 0 }; A.play('no'); event.not = d.why; hud(); const h = $('hint'); h.classList.remove('jump'); void h.offsetWidth; h.classList.add('jump'); clearTimeout(event.n); event.n = setTimeout(() => { event.not = null; hud(); }, 2600); }
  if (type === 'print') { const f = $('face').firstElementChild; if (f) { f.classList.remove('bob'); void f.offsetWidth; f.classList.add('bob'); } const s = $('prints').children[d - 1]; if (s) s.classList.add('on'); const socks = g.printsMax > CFG.steps && d <= CFG.sockSteps; A.play('step', d / g.printsMax); if (socks) A.play('socks'); A.tense(d / g.printsMax); if (d >= g.printsMax - 2) { $('steps').classList.add('near'); if (d === g.printsMax - 2) $('face').innerHTML = ICON.owner(38, 'peek'); A.play('rattle'); } }
  if (type === 'clock') { footprints(d); A.tense(0); A.play('rattle'); hud(); }
  if (type === 'robbed') { A.play('robbed'); const c = $('cells').children[g.run.belly + d]; if (c && c.classList.contains('next')) { c.classList.add('fall'); A.play('drop'); } hud(true); const q = SP.SNACKS[g.spot.snack]; const calm = calming(); say(q.name + ' 1' + q.unit + '을 뺏겼어요' + (calm ? '\n모자라면 주인이 또 놓아 둬요' : ''), calm ? 3.2 : 2.4); }
  if (type === 'saved') { A.play('boing'); say('보자기가 간식을 지켰어요', 2.4); hud(); }
  if (type === 'back') { fx.xray = 0; A.musicOn(true); }
  if (type === 'photo') photo(d);
  if (type === 'change') { say('주인이 상을 더 차려요', 1.5); fx.cue = {}; fx.slid = true; $('steps').classList.add('none'); const sp = g.spot; dropping = []; work = (function* () { yield* setSteps(sp, d, d); showPieces(sp, d, 1); for (const q of dropping) q.m.position.y = q.y + 4; glDirty = true; const keep = dropping; openView(sp, d, 1); dropping = keep; })(); }     // read while the things are still falling
  if (type === 'changed') { fx.newT = 0; A.play('place'); }
  if (type === 'help') { A.play('photo'); buzz(15); hud(); }
}
/* a piece was just taken: the first time in a run, and when what is left in the room no longer fills the belly, the words say that more will come (it always does) */
function calming() {
  const r = g.run; if (r.fill) return false; const first = !r.robbed, rest = g.left().reduce((n, id) => n + SP.spot(id).value - (r.lost[id] || 0), 0), need = SP.ROOMS[r.room].belly - r.belly;
  if (first) { r.robbed = true; store(); } return first || rest < need && rest + 1 >= need;
}
const GIFT = { socks: ['방울 양말', '주인이 세 걸음 늦게 와요'], keen: ['눈썰미', '밀 때 잘 숨는 칸이 반짝여요'], wrap: ['찰떡 보자기'] };
/* the wrap works once in every room that is still to come, and at the table nothing is ever taken: said with the names of the rooms. r: the room it is about */
function giftText(k, r = g.run.room, used = g.run.wrapUsed) {
  if (k !== 'wrap') return GIFT[k][1]; const R = SP.ROOMS[r], next = !g.run.fill && SP.ROOMS[r + 1] && !SP.ROOMS[r + 1].feast ? SP.ROOMS[r + 1].name + '에서 또 한 번 지켜요' : ''; if (R.feast) return '잔칫상에서는 안 뺏겨요';
  return used ? R.name + '에서는 썼어요' + (next && '\n' + next) : next ? R.name + '에서 들키면 한 번,\n' + next : R.name + '에서 들켜도\n간식을 한 번 지켜요';
}


/* ---------------- HUD (DOM) ---------------- */
$('face').innerHTML = ICON.owner(38, 'hum'); $('door').innerHTML = ICON.door;
function footprints(n) {
  const s = $('prints'); s.innerHTML = ''; $('steps').classList.remove('near'); $('face').innerHTML = ICON.owner(38, 'hum'); for (let i = 0; i < n; i++) { const e = el('span', n > CFG.steps && i < CFG.sockSteps ? 'sock' : '', ICON.print); e.style.left = (i + .55) / n * 100 + '%'; s.append(e); }
}
/* on every step and frame of a slide: words, button, eye and bar go with the score the verdict uses, written anew only when 90% is crossed.
 * Green goes away at once; it comes back when the score has held for tGreen, so that a finger trembling on the border does not make the words flicker */
const tGreen = 60; let greenAt = 0;
function hudMeter() { const ok = g.score.shown >= CFG.pass, now = performance.now(); if (ok === hud.ok) { greenAt = 0; return; } if (ok && g.sliding) { greenAt = greenAt || now; if (now - greenAt < tGreen) return; } greenAt = 0; hud(true); }
function hud(keepCells) {
  const r = g.run; if (!r) return; const P = g.phase, room = SP.ROOMS[r.room], painting = P === 'paint', ok = hud.ok = g.score.shown >= CFG.pass, sp = g.spot;
  $('gifts').innerHTML = r.gifts.map(k => `<button data-k="${k}" aria-label="${GIFT[k][0]}" class="${k === 'wrap' && r.wrapUsed ? 'used' : ''}">${ICON[k](27)}</button>`).join('');
  if (!keepCells) {
    const flying = P === 'eat' && !r.fill ? (sp && sp.feast ? 1 : g.ate) - fx.eaten : 0, full = r.belly - Math.max(0, flying), next = sp && ['arrive', 'paint', 'caught', 'gaze', 'change'].includes(P) ? (sp.feast ? 1 : g.pieces) : flying;
    if (r.fill) { $('cells').innerHTML = ''; $('bn').textContent = room.name + ' · 사진 채우기'; }
    else { let h = ''; for (let i = 0; i < room.belly; i++) h += i < full ? '<i class="on"></i>' : i < full + next && sp ? `<i class="next">${ICON.line(sp.snack)}</i>` : '<i></i>'; $('cells').innerHTML = h; $('cells').classList.toggle('many', room.belly > 6); $('bn').textContent = room.name; $('cells').setAttribute('aria-label', full + '/' + room.belly); }
  }
  if (!sp) return;
  $('ice').className = 'key' + (ok && painting ? ' ok' + (g.lesson && g.lesson.type === 'ice' ? ' call' : '') : ''); $('ices').textContent = event.not ? '아직 보여요' : ok ? '바로 먹기' : CFG.pass + '%부터';
  $('turn').style.display = sp.turn ? '' : 'none'; $('turn').classList.toggle('call', !!(g.lesson && g.lesson.type === 'turn')); $('other').style.display = !sp.feast && (r.fill || !sp.teach) ? '' : 'none';
  $('lab').textContent = ok ? '이제 안 들켜요' : '안 들켜요 ▲'; $('lab').classList.toggle('ok', ok); $('meter').className = ok ? 'ok' : ''; $('eye').innerHTML = ok ? '<path d="M3 10Q12 19 21 10M6 14l-2 3M12 16v3M18 14l2 3" stroke="#3A2E2A" stroke-width="2.6" fill="none" stroke-linecap="round"/>' : '<path d="M2 12Q12 2 22 12Q12 22 2 12z" fill="#fff" stroke="#3A2E2A" stroke-width="2.4"/><circle cx="12" cy="12" r="3.6" fill="#3A2E2A"/>';
  if (painting) { $('steps').classList.toggle('none', !g.clockMax); $('free').innerHTML = g.free ? ICON.owner(36, 'lost') + '안경을 찾고 있어요 · 천천히 해요' : ''; }
  /* one line of words: why it shows (right above the button) or what the lesson says */
  const N = painting && g.news && !g.help && !ok, R = N ? { text: S.NEWS } : painting && !ok && (event.not ? g.reason || event.not : g.reason && !g.help ? g.reason : null), L = R ? { text: R.text } : painting && !ok && g.lesson && g.lesson.text ? g.lesson : null; $('hint').classList.toggle('hide', !L); if (L) { $('hint').textContent = L.text; $('hint').classList.toggle('wide', L.text.length > 24); $('hint').classList.toggle('why', !!R); $('hint').classList.toggle('not', !!event.not); } $('lab').style.visibility = L && (R || VH < 740) ? 'hidden' : '';
}
$('gifts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) say(giftText(b.dataset.k), 1.8); });

/* ---------------- the room: a wooden case, one compartment for every place, as the owner sees it ---------------- */
const thumbs = new Map(); let cells = [], todo = [];
const POST = 16, BEAM = 15;
function openRoom() {
  const R = SP.ROOMS[g.run.room], fill = g.run.fill, ids = g.ids(), n = ids.length, rows = Math.ceil(n / 2), w = Math.floor((W - POST * 3) / 2), area = VH - TOP - (VH < 740 ? fill ? 56 : 46 : 62), h = Math.min(Math.floor((area - 20 - BEAM * rows) / rows), Math.round(w * 1.19)), side = (W - POST * 4 - w) / 2, shelf = $('shelf'); cells = []; todo = []; shelf.innerHTML = ''; $('room').dataset.r = g.run.room;
  const y0 = 0; if (prCap > 1 && fps.t > 2 && fps.n / fps.t < 26) { prCap = prCap > 1.5 ? 1.5 : 1; fps = { n: 0, t: 0 }; setTimeout(relayout, 0); } fps = { n: 0, t: 0 };
  const wood = (c, x, y, a, b) => { const e = el('i', c); e.style.cssText = `left:${x}px;top:${y}px;width:${a}px;height:${b}px`; shelf.append(e); };
  const cellAt = (b, sp, id, x, y, w, pcs) => { const k = Math.min(Math.floor((W - POST * 3) / 2) / CFG.frameW, h / CFG.frameH) / bodyH, G = SP.geometry(sp.looks[0], W, SH, bodyH), fw = id ? (w - CFG.frameW * bodyH * k) / 2 : (w - .92 * bodyH * k) / 2; b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; shelf.append(b);
    const cell = { id, sp, x, y, w, h, G, pcs, b, v: { k, tx: x + fw - G.fx * k, ty: TOP + y + h - (G.fy + TOP + CFG.frameH * bodyH) * k } }, key = [sp.id, pcs, w, h, pr].join(); if (thumbs.has(key)) b.prepend(thumbs.get(key)); else todo.push([cell, key]); return cell; };
  ids.forEach((id, i) => {
    const sp = SP.spot(id), eaten = !fill && g.run.eaten.includes(id), alone = i === n - 1 && n % 2, x = alone ? (W - w) / 2 : POST + (i % 2) * (w + POST), y = y0 + 20 + Math.floor(i / 2) * (h + BEAM), pcs = eaten ? 0 : sp.value - (g.run.lost[id] || 0), b = el('button', 'cell'); b.dataset.id = id; b.disabled = eaten; b.setAttribute('aria-label', sp.name + ' ' + SP.SNACKS[sp.snack].name + ' ' + pcs);
    const cell = cellAt(b, sp, id, x, y, w, pcs), { v, G } = cell, k = v.k, q = [(G.snack.x) * k + v.tx - x, (G.snack.y + TOP - .13 * bodyH) * k + v.ty - TOP - y];
    if (eaten) { const e = el('div', 'ate', '다 먹었어요'); e.style.cssText = `left:${clamp(q[0], 46, w - 46)}px;top:${Math.max(26, q[1] - 2)}px`; b.append(e); } else { const t = el('div', 'tag', Array.from({ length: pcs }, () => ICON[sp.snack](24)).join('')), half = 9 + 12 * pcs; const X = clamp(q[0], half + 2, w - half - 2), Y = Math.max(34, q[1]);
      t.style.left = X + 'px'; t.style.top = Y + 'px'; t.classList.toggle('aside', Math.abs(X - q[0]) > half - 8 || Y !== q[1]); b.append(t); }
    if (fill) { const a = D().album[id]; b.append(el('div', 'want ph' + (a ? '' : ' void'), a && a.img ? `<img src="${a.img}" alt="">` : '')); }      // the same photo as in the album, or its empty place
    b.addEventListener('click', () => { A.init(); if (heldBy.size) return; from = cell.v; g.choose(id); }); cells.push(cell);
    if (alone) [0, 1].forEach(s => { const e = el('div', 'nook'), z = K.SIDE[g.run.room]; cellAt(e, { id: 'SIDE' + g.run.room + s, room: g.run.room, props: z[1 + s], looks: [{ snack: [3.9, .3], start: [1, 1.2], faces: [[z[0], 0, 0, 2.05, 2.4, 'wall']] }] }, '', s ? W - POST - side : POST, y, side, 0); });
  });
  for (let r = 0; r < rows; r++) { const y = y0 + 20 + r * (h + BEAM); for (const x of r === rows - 1 && n % 2 ? [0, POST + side, W - POST * 2 - side, W - POST] : [0, POST + w, W - POST]) wood('post', x, y, POST, h); wood('beam', 0, y + h, W, BEAM); } wood('beam', 0, y0, W, 20);
  $('shut').hidden = !fill; $('pick').textContent = fill ? '채울 자리를 골라요' : '간식을 골라요';
}
let from = null;                         // the cell the camera grows out of
$('room').addEventListener('pointerdown', e => { if (!e.target.closest('.cell:not(:disabled)')) for (const c of cells) if (!c.b.disabled) { c.b.classList.remove('hop'); void c.b.offsetWidth; c.b.classList.add('hop'); } });
function* thumbSteps([cell, key]) {
  const { sp, x, y, w, h, G, pcs } = cell, v = { k: cell.v.k, tx: cell.v.tx - x, ty: cell.v.ty - TOP - y }; yield* setSteps(sp, 0); yield; showPieces(sp, 0, pcs); bodyMesh.visible = false; applyCamera(v, G); renderer.render(scene, camera); bodyMesh.visible = true;
  const c = el('canvas'); c.width = Math.round(w * pr); c.height = Math.round(h * pr); const q = c.getContext('2d'); q.drawImage($('gl'), 0, 0, c.width, c.height, 0, 0, c.width, c.height); q.setTransform(pr, 0, 0, pr, 0, 0);
  thumbs.set(key, c); if (thumbs.size > 24) thumbs.delete(thumbs.keys().next().value); cell.b.prepend(c);
}
/* the outline of the body, white dots with a dark rim; u = one screen px */
function dotted(q, u, shift) { q.beginPath(); outline().forEach((p, i) => i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1])); q.closePath(); q.fillStyle = 'rgba(255,255,255,.18)'; q.fill(); q.lineWidth = 4.2 * u; q.strokeStyle = 'rgba(58,28,18,.45)'; q.stroke(); q.setLineDash([6 * u, 4 * u]); q.lineDashOffset = -(shift || 0) * u; q.lineWidth = 2.4 * u; q.strokeStyle = '#fff'; q.stroke(); q.setLineDash([]); }

/* ---------------- photos, album, end ---------------- */
function photo({ id, shown }) {
  const o = D().album[id], look = g.spot.feast ? g.look : 0; fx.photo = { t: 0 }; let img = null;
  try {
    const vis = bodyMesh.visible, keep = [U.shade.value, U.gone.value], side = Math.round(bodyH * 1.34), X = clamp(Math.round(g.pos.x - side / 2), 0, Math.max(0, W - side)), Y = clamp(Math.round(g.pos.y + TOP - side / 2), TOP, TOP + SH - side);
    bodyMesh.visible = true; U.shade.value = U.gone.value = U.gloss.value = 0; U.al.value.set(1, 1, 1); U.squash.value.set(1, 1); U.shear.value.set(0, 0); U.pull.value.set(0, 0); placeBody(g.pos.x, g.pos.y + TOP, fx.turnA); applyCamera(BASE); renderer.render(scene, camera);
    const c = el('canvas'); c.width = c.height = 360; const q = c.getContext('2d'); q.drawImage($('gl'), X * pr, Y * pr, side * pr, side * pr, 0, 0, 360, 360); q.scale(360 / side, 360 / side); q.translate(g.pos.x - X, g.pos.y + TOP - Y); q.rotate(fx.turnA); c2 = q; try { eyes('open'); } finally { c2 = cx2; }
    img = fx.photo.src = c.toDataURL('image/jpeg', .6); bodyMesh.visible = vis; [U.shade.value, U.gone.value] = keep; glDirty = true;
  } catch (e) { console.warn(e); }
  /* what is shown now is always the place just passed. The album keeps the best one; of the table the latest layer reached (l), so in the end the third */
  const before = have(), keep = o && o.img && (look < (o.l || 0) || look === (o.l || 0) && !g.spot.feast && o.v >= shown); D().album[id] = Object.assign({ v: Math.max(shown, o ? o.v : 0), img: keep ? o.img : img }, look || keep && o.l ? { l: keep ? o.l || 0 : look } : {}); g.run.fresh = (g.run.fresh || []).concat(id); (event.got = event.got || new Set()).add(id); if (before < albumIds.length && have() === albumIds.length) event.full = true;      // the last empty place
}
function openEnd(mode) {                 // done: the run is over | fill: a photo was added | book: from the title
  const box = $('album'), got = event.got || new Set(); box.innerHTML = ''; let k = 0;
  for (const id of albumIds) { const a = D().album[id], sp = SP.spot(id), go = !a && (mode !== 'book' || D().best), see = a && a.img, e = el(go || see ? 'button' : 'div', 'ph' + (a ? got.has(id) ? ' new' : '' : ' void')); if (go) { e.dataset.id = id; e.setAttribute('aria-label', sp.name + ' 채우러 가기'); } if (see) e.setAttribute('aria-label', sp.name + ' 사진 크게 보기'); e.addEventListener('click', () => { A.init(); if (go) return goFill(sp.room, id); if (see) return zoom(a.img, sp.name); e.classList.remove('new', 'shake'); void e.offsetWidth; e.classList.add('shake'); A.play('tick'); }); if (a) { e.innerHTML = (a.img ? `<img src="${a.img}" alt="${sp.name}">` : ICON[sp.snack](26)) + ''; if (got.has(id)) e.style.animationDelay = (.15 + k++ * .09) + 's'; } else e.innerHTML = `<span class="mute">${ICON[sp.snack](24)}</span>`; box.append(e); }
  event.got = new Set(); const miss = albumIds.filter(id => !D().album[id]), T = g.run ? g.run.time : 0;
  $('eh').textContent = mode === 'done' ? '다 먹었다!' : `사진첩 ${have()}/${albumIds.length}`; $('letter').style.display = $('took').style.display = mode === 'done' ? '' : 'none'; $('took').textContent = `걸린 시간 ${Math.floor(T / 60)}분 ${Math.floor(T % 60)}초`; $('end').dataset.m = mode; stage.classList.toggle('book', mode === 'book');
  $('none').innerHTML = miss.length ? `아직 못 숨은 자리 <b>${miss.length}곳</b>` : '모든 자리를 찍었어요!'; const to = miss[0]; $('fillgo').style.display = to && (mode !== 'book' || D().best) ? '' : 'none'; $('fillgo').textContent = '빈 자리 채우러 가기'; $('fillgo').dataset.room = to ? SP.spot(to).room : 0;
  $('again').innerHTML = mode === 'done' ? '처음부터 다시<small>사진첩은 남아요</small>' : '닫기'; $('again').dataset.m = mode; $('end').classList.add('on');
  if (event.full) { event.full = false; party.t = 0; stage.classList.add('party'); A.play('end'); buzz(40); }
}
/* the album is complete: the mochi and the owner cheer, then the album is shown. A tap goes on at once */
const party = { t: -1, len: 4.2 };
function partyOver() { if (party.t < 0) return; party.t = -1; stage.classList.remove('party'); newScreen(); }
$('end').addEventListener('click', () => { if (party.t > .3) partyOver(); });
$('gran').innerHTML = ICON.owner(180, 'hum');
/* a photo, large. A tap anywhere closes it */
function zoom(img, name) { newScreen(); $('big').src = img; $('bigname').textContent = name; $('zoom').classList.add('on'); A.play('photo'); }
$('zoom').addEventListener('click', () => { newScreen(); $('zoom').classList.remove('on'); A.play('tick'); });
function openTitle() { newScreen(); stage.classList.remove('book'); g.phase = 'title'; g.spot = null; stage.dataset.p = 'title'; for (const i of ['room', 'gift', 'end', 'paused', 'sure']) $(i).classList.remove('on'); hold('pause', false); $('title').classList.add('on'); const r = D().run; $('go').textContent = r ? '이어 하기' : '시작'; $('anew').hidden = !r; $('book').innerHTML = `사진첩 ${have()}/${albumIds.length}` + (have() === albumIds.length ? '<i>다 모았어요!</i>' : ''); $('blocked').hidden = save.ok; A.musicOn(false); if (work) work = null; showStage(SP.TITLE); }
const begin = run => { $('title').classList.remove('on'); $('end').classList.remove('on'); from = null; g.start(run && JSON.parse(JSON.stringify(run))); };

/* ---------------- choosing on a screen (cells, cards, buttons of a sheet): the press must have begun on that screen, not right as it came up,
 * and not in the run of quick taps that began before it. A tap of its own, or after a short rest, always counts ---------------- */
const CHOICE = '#shelf .cell,#shut,.sheet button,#zoom,.party #end', press0 = { up: 0, last: -9e9, stamp: -9e9, chain: false, seq: 0, ok: false };
let screenSeq = 0; const newScreen = () => { screenSeq++; press0.up = performance.now(); };
stage.addEventListener('pointerdown', e => { const t = performance.now(), p = press0, gap = Math.min(t - p.last, Math.max(0, e.timeStamp - p.stamp)); p.stamp = e.timeStamp;      // the finger's own times: a slow frame does not stretch the gap
  p.chain = gap < CFG.mash * 1000 && (p.chain || p.last < p.up) || t - p.up < CFG.settleIn * 1000; p.last = t; p.seq = screenSeq; p.ok = !p.chain; const c = !p.ok && e.target.closest && e.target.closest('.cell:not(:disabled)'); if (c) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); } }, true);
stage.addEventListener('click', e => { if (!e.detail || !e.target.closest || !e.target.closest(CHOICE)) return; if (!press0.ok || press0.seq !== screenSeq) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ---------------- input: one finger ---------------- */
let ptr = null, hint = { key: '', t: 0 };
const local = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, half = () => g.pose ? [body.H / 2, body.W / 2] : [body.W / 2, body.H / 2];
/* the part under the finger as it is SEEN now, also in the middle of a turn */
function partSeen(x, y) { if (fx.turnT >= CFG.tTurn) return g.partAt(x, y); const q = unrot(x - g.pos.x, y - g.pos.y); return body.partAt(q[0], q[1], 0, CFG.bodyPad); }
function down(e) {
  const t0 = performance.now(); e.preventDefault(); A.init(); if (ptr || heldBy.size) return; const p = local(e); if (g.hurry()) return;
  if (g.phase !== 'paint' || p.y < TOP || p.y >= VH - BOT) return; const part = partSeen(p.x, p.y - TOP);
  if (part < 0) { fx.look = { x: Math.sign(p.x - g.pos.x) * Math.min(1, Math.abs(p.x - g.pos.x) / 60), y: clamp((p.y - TOP - g.pos.y) / 90, -1, 1), t: .8 }; fx.bounce = 0; fx.squashT = 0; fx.squash = .05; A.play('wobble'); glDirty = true; alive(.7); stats.pending = t0; ptr = { id: e.pointerId, mode: 'bg', x: p.x, y: p.y }; try { ov.setPointerCapture(e.pointerId); } catch (_) {} return; }
  ptr = { id: e.pointerId, mode: 'body', part, fine: g.settledAt(part), sx: p.x, sy: p.y, x: p.x, y: p.y, t0: e.timeStamp || t0, far: 0, moved: false, from: { x: g.pos.x, y: g.pos.y } }; try { ov.setPointerCapture(e.pointerId); } catch (_) {}
  const l = unrot(p.x - pose.x, p.y - pose.y); U.dent.value.set(l[0], l[1], 0); fx.dent = .45; fx.dentTo = 1; A.play('press'); glDirty = true; alive(.6); stats.pending = t0;
}
function move(e) {
  if (!ptr || e.pointerId !== ptr.id) return; const p = local(e), dx = p.x - ptr.x, dy = p.y - ptr.y, now = e.timeStamp || performance.now(); ptr.x = p.x; ptr.y = p.y; if (ptr.mode !== 'body') return; alive(.4);
  const X = p.x - ptr.sx, Y = p.y - ptr.sy, d = Math.hypot(X, Y); ptr.far = Math.max(ptr.far, d);
  if (!ptr.moved) { if (g.turning > 0 || g.phase !== 'paint' || d < (ptr.fine ? CFG.fine : 0) || !ptr.fine && d <= (now - ptr.t0 > CFG.slowS * 1000 ? CFG.tapSlow : CFG.tap)) return; ptr.moved = true; ptr.from = { x: g.pos.x, y: g.pos.y }; fx.snap = { x: -X, y: -Y, t: 0, d: CFG.catchUp }; fx.dentTo = 0; hud(); }     // the first px are caught up at once
  g.slide(ptr.from.x + X, ptr.from.y + Y); fx.vel.x = lerp(fx.vel.x, dx, .4); fx.vel.y = lerp(fx.vel.y, dy, .4); glDirty = true;
}
function up(e, cancelled) {
  if (!ptr || e.pointerId !== ptr.id) return; if (!cancelled) move(e); const q = ptr; ptr = null; fx.dentTo = 0; glDirty = true; alive(1); if (q.mode !== 'body' || g.phase !== 'paint') return;
  const quick = !cancelled && !q.fine && q.far <= CFG.tapQuick && (e.timeStamp || performance.now()) - q.t0 < CFG.quickS * 1000;
  if (q.moved) { if (quick) { g.slideEnd(q.from); g.soak(q.part, q.sx, q.sy - TOP); } else g.slideEnd(); } else if (!cancelled) g.soak(q.part, q.sx, q.sy - TOP);
}
ov.addEventListener('pointerdown', down); ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', e => up(e)); ov.addEventListener('pointercancel', e => up(e, true));
for (const t of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
const press = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); A.init(); fn(e); }), tapdown = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (ptr || heldBy.size) return; A.init(); const t = performance.now(); if (fn() !== false) { stats.pending = t; glDirty = true; } });
tapdown('ice', () => g.ice()); tapdown('turn', () => g.turn()); press('other', () => { if (!ptr && !heldBy.size) { from = null; g.leave(); } });
press('go', () => { A.play('door'); begin(D().run); }); const again = () => { if (D().run) { $('sure').classList.add('on'); return; } A.play('door'); begin(null); };           // a run would be lost: ask first
press('anew', again); press('yes', () => { $('sure').classList.remove('on'); A.play('door'); begin(null); }); press('no', () => $('sure').classList.remove('on')); press('book', () => openEnd('book'));
press('again', e => { if ($('again').dataset.m === 'book') { $('end').classList.remove('on'); stage.classList.remove('book'); } else if ($('again').dataset.m === 'fill') openTitle(); else again(); });
function goFill(room, id) { $('title').classList.remove('on'); $('end').classList.remove('on'); from = null; g.fill(room, D().gifts, id); }      // id: an empty place of the album was pressed
press('shut', () => { A.play('tick'); openTitle(); openEnd('book'); });      // back to the album
press('fillgo', () => goFill(+$('fillgo').dataset.room));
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
const PLACELESS = new Set(['title', 'full', 'door', 'gift', 'done', 'album']);
function frame(now) {
  requestAnimationFrame(frame); const began = performance.now(); if (stats.cpu) queueMicrotask(() => { stats.cpu.push(performance.now() - began); }); const real = Math.min(.1, (now - last) / 1000 || 0); last = now; stats.frames++; if (!glOK) return;
  if (work) { const w = work, t0 = performance.now(); const still = g.phase === 'room'; while (work === w && performance.now() - t0 < (still ? 12 : 6)) { const q = w.next(); if (q.done) { if (work === w) work = null; } if (q.done || q.value && !still) break; } glDirty = true; if (work && g.phase !== 'room') return; }
  if (job && !job.V.ready && !job.dead) { job.run(5); if (job.V.building) return; }                  // the picture before stays until the new one is whole
  if (PLACELESS.has(g.phase)) { if ((g.phase === 'door' || g.phase === 'gift' || g.phase === 'full') && !heldBy.size) { g.tick(real * speed); if (sayT > 0 && (sayT -= real * speed) <= 0) say(''); } if (PLACELESS.has(g.phase)) drawStage(now / 1000); else clear(); return; }
  const dt = heldBy.size ? 0 : real * speed, was = g.phase; if (dt) g.tick(dt); if (sayT > 0 && (sayT -= dt) <= 0) say('');
  if (g.phase === 'paint' && was === 'paint' && real < .1 && !heldBy.size) { fps.n++; fps.t += real; }
  if (g.phase === 'room') { if (!work && todo.length) work = thumbSteps(todo.shift()); clear(); return; }
  if (!g.spot) { clear(); return; } if (g.phase === 'arrive' && !$('room').classList.contains('out')) $('room').classList.add('out');
  animate(dt); draw(dt); if (g.phase === 'arrive') $('room').classList.toggle('on', $('room').classList.contains('out') && g.t < .18);
  if (stats.pending) { stats.latency.push(performance.now() - stats.pending); stats.pending = 0; if (stats.latency.length > 200) stats.latency.shift(); }
}
const clear = () => { c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, ov.width, ov.height); c2.setTransform(pr, 0, 0, pr, 0, 0); };
const PY = [-.36, 0, .33];
function animate(dt) {
  for (const k of ['squashT', 'soakT', 'glossT', 'jellyT', 'sweep', 'no', 'xray', 'turnT', 'taut', 'bounce', 'puffT', 'edgeT', 'newT']) fx[k] += dt;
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
  if (P === 'paint' && fx.newT < 1.5) { const k = fx.newT; for (const d of dropping) d.m.position.y = d.y + (k < .8 ? Math.abs(Math.sin(k / .4 * Math.PI)) * (k < .4 ? .10 : .05) : 0); glDirty = true; }
  if (P === 'paint') stripesBehind();
  const xr = Math.min(fx.xray, Math.max(0, fx.newT - .35));
  { const x = P === 'paint' && xr < CFG.tXray ? (xr < .75 ? .2 : lerp(.2, 1, (xr - .75) / .25)) : 1;      // see-through: while sliding; white parts stay a little so; and once after being seen
    [0, 1, 2].forEach(i => { const a = Math.min(x, P !== 'paint' ? 1 : g.paints[i] ? (dragging ? CFG.slideSoaked : 1) : fx.bareStripe[i] ? (dragging ? CFG.slideStripe : 1) : dragging ? CFG.slideWhite : fx.slid ? CFG.restWhite : 1), o = U.al.value.getComponent(i), w = P !== 'paint' || xr < CFG.tXray || Math.abs(a - o) < .02 ? a : lerp(o, a, 1 - Math.exp(-dt * 26)); if (w !== o) { U.al.value.setComponent(i, w); glDirty = true; } }); if (xr < 1.1) glDirty = true; }
  U.bean.value = g.run.fill ? .6 : .25 + .75 * g.run.belly / SP.ROOMS[g.run.room].belly; U.pull.value.set(0, 0); U.shade.value = 0; U.puff.value = 0; U.gone.value = 0; bodyMesh.visible = true;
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
    once('p', t, .28, () => A.play('stretch')); once('b', t, .78, () => { A.play('boing'); buzz(40); fx.squash = .22; fx.squashT = 0; fx.jellyT = 0; U.jelly.value.set(0, py, 0, 0); }); if (!g.loses) once('e', t, CFG.tRobbed, () => { const w = !g.run.wrapUsed && $('gifts').querySelector('[data-k=wrap]'); if (w) w.classList.add('hop'); say((g.spot.feast ? '잔칫상이라 봐줬어요' : g.pieces < 2 ? '하나뿐이라 봐줬어요' : '이미 뺏어서 봐줬어요') + (w ? '\n보자기는 그대로예요' : ''), 2.2); });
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
  if (P === 'paint' && g.sliding) hudMeter();
  if (P !== 'gaze') { const tgt = g.score.value; fx.meter = Math.abs(tgt - fx.meter) < .3 ? tgt : lerp(fx.meter, tgt, 1 - Math.exp(-dt * 26)); $('fill').style.transform = `scaleX(${fx.meter / 100})`; $('pct').textContent = (fx.meter === tgt || g.sliding ? g.score.shown : Math.floor(fx.meter)) + '%'; }
  if (P === 'paint' && g.clockMax) $('face').style.left = (1 - g.clock / g.clockMax) * 100 + '%';
  placeBody(pose.x, pose.y - pose.hop, fx.turnA);
}
/* bare parts in front of stripes stay white: seen through, the stripes would look joined already */
function stripesBehind() { const b = curView && curView.ready !== false && curView.bg; if (!b) return; for (let i = 0; i < 3; i++) { let n = 0; for (const u of [-.25, 0, .25]) for (const v of [-.09, 0, .09]) { const q = S.toScreen(g.pose, u * body.H, (S.PARTMID[i] + v) * body.H), X = Math.round(g.pos.x + q[0]), Y = Math.round(g.pos.y + q[1]); if (X >= 0 && Y >= 0 && X < b.w && Y < b.h && b.pat[Y * b.w + X]) n++; } fx.bareStripe[i] = n >= 4; } }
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
function glove(x, y, ang, pinch, len) {  // the owner's hand: yellow rubber glove, pink knit, rainbow cuff; the pinch is at x,y
  c2.save(); c2.translate(x, y); c2.rotate(ang); c2.lineJoin = c2.lineCap = 'round'; const lin = (x0, x1, ...st) => { const G = c2.createLinearGradient(x0, 0, x1, 0); st.forEach((q, i) => G.addColorStop(q[0], q[1])); return G; };
  c2.shadowColor = 'rgba(40,14,10,.45)'; c2.shadowBlur = 26; c2.shadowOffsetX = -10; c2.shadowOffsetY = 14;
  // sleeve: pink knit, rainbow (saekdong) cuff
  c2.fillStyle = lin(-52, 52, [0, '#C9697E'], [.25, '#F2A5B4'], [.55, '#F7BCC6'], [1, '#C25F76']); c2.beginPath(); c2.roundRect(-52, 176, 104, len || 520, 20); c2.fill(); c2.shadowColor = 'transparent';
  c2.save(); c2.clip(); c2.lineWidth = 3; for (let j = 0; j < 40; j++) for (let i = -4; i <= 4; i++) { const u = i * 12, v = 236 + j * 11; c2.strokeStyle = 'rgba(150,56,78,.30)'; c2.beginPath(); c2.moveTo(u - 5, v - 5); c2.lineTo(u, v); c2.lineTo(u + 5, v - 5); c2.stroke(); }
  ['#D9483B', '#F0B714', '#F7EBD0', '#279393', '#3F5B9C'].forEach((q, i) => { c2.fillStyle = q; c2.fillRect(-60, 178 + i * 9, 120, 9.5); }); c2.fillStyle = lin(-52, 52, [0, 'rgba(70,20,40,.45)'], [.3, 'rgba(255,255,255,.18)'], [.6, 'rgba(255,255,255,0)'], [1, 'rgba(70,20,40,.42)']); c2.fillRect(-60, 170, 120, 700); c2.restore();
  const P = pinch * 14, palm = () => { c2.beginPath(); c2.moveTo(-46, 176); c2.quadraticCurveTo(-64, 120, -56, 78); c2.quadraticCurveTo(-50, 34, -14 - P, 2); c2.quadraticCurveTo(-2 - P, -10, 5 - P, 5); c2.quadraticCurveTo(4 - P, 24, -10, 44); c2.quadraticCurveTo(-8, 60, 2, 52); c2.quadraticCurveTo(12, 34, 6 + P, 8); c2.quadraticCurveTo(12 + P, -10, 27 + P, 3); c2.quadraticCurveTo(62, 36, 62, 82); c2.quadraticCurveTo(64, 128, 48, 176); c2.closePath(); };
  // folded fingers behind
  for (const [fx2, fy, q] of [[50, 66, .5], [60, 92, .35]]) { c2.save(); c2.translate(fx2, fy); c2.rotate(q); c2.fillStyle = lin(-16, 18, [0, '#F6CB3C'], [.5, '#FFDD62'], [1, '#C98A1C']); c2.beginPath(); c2.roundRect(-18, -20, 36, 54, 18); c2.fill(); c2.restore(); }
  palm(); c2.fillStyle = lin(-60, 62, [0, '#D99A1E'], [.18, '#F6CB3C'], [.48, '#FFE27A'], [.75, '#F5C532'], [1, '#C98A1C']); c2.fill(); c2.save(); c2.clip();
  let G = c2.createLinearGradient(0, 60, 0, 176); G.addColorStop(0, 'rgba(170,90,10,0)'); G.addColorStop(1, 'rgba(170,90,10,.35)'); c2.fillStyle = G; c2.fillRect(-80, 0, 160, 180); c2.strokeStyle = 'rgba(160,90,14,.45)'; c2.lineWidth = 5; c2.beginPath(); c2.moveTo(-6, 52); c2.quadraticCurveTo(-10, 84, -30, 98); c2.stroke(); c2.strokeStyle = 'rgba(255,255,255,.75)'; c2.lineWidth = 8; c2.beginPath(); c2.moveTo(-42, 118); c2.quadraticCurveTo(-46, 74, -24, 34); c2.stroke(); c2.lineWidth = 5; c2.beginPath(); c2.moveTo(36, 34); c2.quadraticCurveTo(46, 52, 47, 70); c2.stroke(); c2.restore();
  // rolled rim of the glove
  c2.fillStyle = lin(-56, 56, [0, '#C98A1C'], [.3, '#FFDD62'], [.7, '#F6CB3C'], [1, '#B87914']); c2.beginPath(); c2.roundRect(-56, 164, 112, 17, 8.5); c2.fill(); c2.restore();
}
/* the belly as a glass jar: k = how full */
function jar(H, k) { const [x, y] = deform(0, H * .135), a = H * .200, b = H * .165; c2.save(); c2.translate(x, y);
  let G = c2.createRadialGradient(0, -b * .2, a * .1, 0, 0, a * 1.15); G.addColorStop(0, 'rgba(128,58,52,.50)'); G.addColorStop(.75, 'rgba(150,72,62,.42)'); G.addColorStop(1, 'rgba(214,140,116,.30)'); c2.fillStyle = G; c2.beginPath(); c2.ellipse(0, 0, a, b, 0, 0, 7); c2.fill();
  if (k > 0) { c2.save(); c2.clip(); const yy = b - 2 * b * k; G = c2.createLinearGradient(0, yy, 0, b); G.addColorStop(0, '#F7A8A0'); G.addColorStop(1, '#D9605E'); c2.fillStyle = G; c2.beginPath(); c2.moveTo(-a, yy); c2.quadraticCurveTo(-a / 2, yy - b * .12, 0, yy); c2.quadraticCurveTo(a / 2, yy + b * .12, a, yy); c2.lineTo(a, b); c2.lineTo(-a, b); c2.fill(); c2.restore(); }
  c2.lineWidth = H * .014; c2.strokeStyle = 'rgba(255,250,240,.95)'; c2.beginPath(); c2.ellipse(0, 0, a, b, 0, 0, 7); c2.stroke(); c2.lineWidth = H * .006; c2.strokeStyle = 'rgba(150,70,60,.45)'; c2.beginPath(); c2.ellipse(0, 0, a * 1.055, b * 1.065, 0, 0, 7); c2.stroke();
  if (!k) { c2.strokeStyle = 'rgba(255,240,224,.92)'; c2.lineWidth = H * .009; c2.setLineDash([H * .022, H * .016]); c2.beginPath(); c2.arc(0, b * .18, H * .042, 0, 7); c2.stroke(); for (const s of [-1, 1]) { c2.beginPath(); c2.moveTo(s * H * .044, b * .18); c2.lineTo(s * H * .088, b * .18 - H * .032); c2.lineTo(s * H * .088, b * .18 + H * .032); c2.closePath(); c2.stroke(); } c2.setLineDash([]); }
  c2.strokeStyle = 'rgba(255,255,255,.85)'; c2.lineCap = 'round'; c2.lineWidth = H * .016; c2.beginPath(); c2.ellipse(0, 0, a * .82, b * .80, 0, Math.PI * 1.08, Math.PI * 1.32); c2.stroke(); c2.beginPath(); c2.arc(-a * .42, -b * .70, H * .008, 0, 7); c2.stroke(); c2.restore(); }
/* two little rice-cake hands drum on the full belly */
function patting(t) { const H = body.H; for (const s of [-1, 1]) { const hit = Math.max(0, Math.sin(t * 13 * .5 + (s > 0 ? Math.PI : 0))), x = s * H * (.30 - .13 * hit), y = H * (.10 - .03 * hit); c2.lineCap = 'round'; for (const [w, c] of [[H * .125, INK], [H * .098, '#FFF6E6']]) { c2.lineWidth = w; c2.strokeStyle = c; c2.beginPath(); c2.moveTo(s * H * .385, H * .02); c2.quadraticCurveTo(s * H * .40, y - H * .02, x, y); c2.stroke(); } } }
const imgs = {}; function icon(name, x, y, s, a) { let i = imgs[name + a]; if (!i) { i = imgs[name + a] = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(ICON[name](64, a)); } if (i.complete && i.naturalWidth) c2.drawImage(i, x - s / 2, y - s / 2, s, s); }
function eyes(force) {
  const P = g.phase, t = g.t, now = performance.now() / 1000; let mode = 'open', lx = Math.sin(now * .9) * 2.4, ly = Math.cos(now * .7) * 1.2, a = 1;
  if (ptr && ptr.mode === 'body') { const d = Math.hypot(ptr.x - pose.x, ptr.y - pose.y) || 1; lx = (ptr.x - pose.x) / d * 4; ly = (ptr.y - pose.y) / d * 4; mode = 'squeeze'; }
  if (fx.look.t > 0) { fx.look.t -= .016; lx = fx.look.x * (U.shade.value > .5 ? 8 : 4); ly = fx.look.y * 4; } if (now % 3.4 < .13 || fx.soakT < .12) mode = 'shut';
  [lx, ly] = unrot(lx, ly); if (fx.turnT < .34) { const q = fx.turnFrom - g.pose * Math.PI / 2, k = 5 * (1 - fx.turnT / .34); lx += q * k * .3; ly -= Math.abs(q) * k * .5; }
  if (P === 'paint' && !ptr && g.score.shown >= CFG.pass && fx.soakT > .3) { mode = 'shut'; }      // hidden well enough: it closes its eyes, nothing of them will show
  if (P === 'gaze' && g.verdict) { mode = t < .14 ? 'squeeze' : 'shut'; a = 1 - seg(t, .20, CFG.tVanish); } else if (P === 'gaze') mode = 'wide'; if (P === 'caught') mode = t < 1.2 ? 'wide' : 'open'; if (P === 'eat') mode = t > .15 ? 'happy' : 'open';
  if (force) { mode = force; a = 1; lx = ly = 0; } if (a <= 0) return; face(mode, lx, ly, a, U.shade.value > .5 && !force, P === 'eat' && fx.puffT < .22, t);
}
/* the face of the round mochi: black-bean eyes, rouge cheeks. lx, ly = where it looks */
function face3(mode, lx, ly, chew, t) {
  const brow = mode === 'hungry' ? -1 : mode === 'focus' ? 1 : 0, full = mode === 'full'; if (full) mode = 'happy';
  const H = body.H, KO = '#33211C'; c2.save(); c2.lineCap = c2.lineJoin = 'round';
  for (const s of [-1, 1]) { const [x, y] = deform(s * H * .245, -H * .165), G = c2.createRadialGradient(x, y, 0, x, y, H * .058); G.addColorStop(0, 'rgba(232,84,78,.62)'); G.addColorStop(.6, 'rgba(236,104,92,.42)'); G.addColorStop(1, 'rgba(240,130,110,0)'); c2.fillStyle = G; c2.beginPath(); c2.arc(x, y, H * .058, 0, 7); c2.fill(); }
  for (const s of [-1, 1]) { const [x, y] = deform(s * H * .125, -H * .235); c2.save(); c2.translate(x, y);
    if (mode === 'shut' || mode === 'happy' || mode === 'wink' && s < 0) { c2.lineWidth = H * .022; c2.strokeStyle = KO; c2.beginPath(); mode === 'happy' ? c2.arc(0, H * .018, H * .036, Math.PI * 1.08, Math.PI * 1.92) : c2.arc(0, -H * .012, H * .036, Math.PI * .1, Math.PI * .9); c2.stroke(); }
    else { const w = H * (mode === 'wide' ? .046 : .037), h = H * (mode === 'wide' ? .056 : .049); c2.translate(lx * .7, ly * .7); const G = c2.createRadialGradient(0, h * .5, 0, 0, 0, h * 1.2); G.addColorStop(0, '#7A4636'); G.addColorStop(.7, KO); G.addColorStop(1, '#20130F'); c2.fillStyle = G; c2.beginPath(); c2.ellipse(0, 0, w, h, 0, 0, 7); c2.fill(); c2.fillStyle = '#fff'; c2.beginPath(); c2.ellipse(w * .30, -h * .38, w * .34, h * .30, .3, 0, 7); c2.fill(); c2.globalAlpha = .75; c2.beginPath(); c2.arc(-w * .34, h * .42, w * .15, 0, 7); c2.fill(); }
    c2.restore(); }
  if (brow) { c2.strokeStyle = KO; c2.lineWidth = H * .016; for (const s of [-1, 1]) { const [x, y] = deform(s * H * .125, -H * .315); c2.beginPath(); c2.moveTo(x - s * H * .04, y + brow * H * .014); c2.lineTo(x + s * H * .035, y - brow * H * .010); c2.stroke(); } }
  if (mode === 'wide') { const [x, y] = deform(0, -H * .145); c2.fillStyle = '#8E2F2A'; c2.strokeStyle = KO; c2.lineWidth = H * .014; c2.beginPath(); c2.ellipse(x, y, H * .020, H * .028, 0, 0, 7); c2.fill(); c2.stroke(); c2.restore(); return; }
  if (full) { const [x, y] = deform(0, -H * .155); c2.fillStyle = '#8E2F2A'; c2.strokeStyle = KO; c2.lineWidth = H * .014; c2.beginPath(); c2.arc(x, y - H * .012, H * .034, 0, Math.PI); c2.closePath(); c2.fill(); c2.stroke(); c2.restore(); return; }
  const [mx, my] = deform(0, -H * .165), ch = chew; c2.lineWidth = H * .016; c2.strokeStyle = KO; c2.beginPath();
  if (ch) { c2.ellipse(mx, my, H * .034, H * (.030 + Math.sin(t * 40) * .02), 0, 0, 7); c2.fillStyle = '#8E2F2A'; c2.fill(); c2.stroke(); } else { c2.moveTo(mx - H * .040, my - H * .010); c2.quadraticCurveTo(mx - H * .020, my + H * .020, mx, my - H * .004); c2.quadraticCurveTo(mx + H * .020, my + H * .020, mx + H * .040, my - H * .010); c2.stroke(); }
  c2.restore();
}
function face(mode, lx, ly, a, soft, chew, t) {
  if (soft) { c2.save(); c2.globalAlpha = a; face3(mode, lx, ly, chew, t); c2.restore(); return; }
  c2.save(); c2.globalAlpha = a; const R = body.H * .047;
  for (const s of [-1, 1]) {
    const [x, y] = deform(s * body.W * .15, -body.H * .27); c2.save(); c2.translate(x, y); c2.lineCap = 'round';
    if (mode === 'shut' || mode === 'happy') { c2.lineWidth = 3.4; c2.strokeStyle = INK; c2.beginPath(); mode === 'happy' ? c2.arc(0, 4, R * .8, Math.PI * 1.1, Math.PI * 1.9) : c2.arc(0, -3, R * .8, Math.PI * .15, Math.PI * .85); c2.stroke(); }
    else { const r = mode === 'wide' ? R * 1.45 : R, h = mode === 'squeeze' ? .72 : 1; c2.fillStyle = '#fff'; c2.strokeStyle = INK; c2.lineWidth = 2.4; c2.beginPath(); c2.ellipse(0, 0, r, r * h, 0, 0, 7); c2.fill(); c2.stroke(); c2.fillStyle = INK; c2.beginPath(); c2.arc(mode === 'wide' ? 0 : lx, mode === 'wide' ? 0 : ly * h, r * (mode === 'wide' ? .28 : .5), 0, 7); c2.fill(); } c2.restore();
  }
  c2.restore();
}
function draw(dt) {
  if (glDirty) { applyCamera(view); renderer.render(scene, camera); glDirty = performance.now() < animUntil; } clear();
  const now = performance.now() / 1000, P = g.phase, t = g.t, bob = Math.sin(now * 5) * .5 + .5, R = g.reason, drag = ptr && ptr.mode === 'body' && ptr.moved; strand();
  if (P === 'paint') inBody(() => {      // where the parts end: only while it means something
    if (drag || g.paints.some(p => !p)) { c2.setLineDash([6, 5]); c2.lineWidth = drag ? 2 : 1.6; for (const s of [CFG.seam1, CFG.seam2]) { const a = S.mapUV(-1, s, body.W, body.H), b = S.mapUV(1, s, body.W, body.H); c2.strokeStyle = 'rgba(255,255,255,.8)'; c2.lineDashOffset = 0; c2.beginPath(); c2.moveTo(a[0] + 4, a[1]); c2.lineTo(b[0] - 4, b[1]); c2.stroke(); c2.strokeStyle = 'rgba(58,46,42,.7)'; c2.lineDashOffset = 5.5; c2.stroke(); } c2.setLineDash([]); }
    if (drag) { path(outline()); c2.lineWidth = 2; c2.strokeStyle = 'rgba(255,255,255,.85)'; c2.stroke(); for (const s of [CFG.seam1, CFG.seam2]) for (const q of [-1, 1]) { const x = q * (body.W / 2 + 4), y = (s - .5) * body.H; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + q * 13, y); c2.lineWidth = 6; c2.strokeStyle = 'rgba(255,255,255,.9)'; c2.stroke(); c2.lineWidth = 2.5; c2.strokeStyle = INK; c2.stroke(); } }
    if (fx.bounce < .45) partPoly.forEach((q, i) => { const u = seg(fx.bounce, i * .07, i * .07 + .28); if (u > 0 && u < 1) { path(q); c2.lineWidth = 5 * Math.sin(u * Math.PI); c2.strokeStyle = '#fff'; c2.stroke(); } });
  });
  if (P === 'paint' && !hud.ok && g.paints.some(p => p && p.kind === 'pattern')) brokenLines();      // not while green: nothing is wrong then
  if (R && (P === 'caught' && t < 1.1 || P === 'paint' && !drag)) reason(R, now);
  if (fx.blink) { const b = fx.blink; b.t += dt; if (b.t > .8) fx.blink = null; else if (Math.floor(b.t / .2) % 2 === 0) inBody(() => { path(partPoly[b.part]); c2.fillStyle = 'rgba(224,64,46,.35)'; c2.fill(); c2.lineWidth = 4; c2.strokeStyle = '#E0402E'; c2.stroke(); }); }
  if (P === 'paint' && fx.sweep < .3 * fx.sweeps) sweepLight((fx.sweep % .3) / .3);
  inBody(() => eyes());
  if (P === 'paint' && g.sliding && g.edge) fx.edgeT = 0; if (P === 'paint' && fx.edgeT < .7) edgeLine();
  for (const d of fx.drops) { d.t += dt; const v = d.dust ? Math.exp(-dt * 6) : 1; if (!d.dust) d.vy += 900 * dt; d.vx *= v; d.vy *= v; d.x += d.vx * dt; d.y += d.vy * dt; const a = 1 - d.t / .5; if (a > 0) { const p = toScreen(d.x, d.y); c2.globalAlpha = Math.min(1, a * 2) * (d.dust ? .7 : 1); c2.fillStyle = d.c; c2.beginPath(); c2.arc(p[0], p[1], d.r * (.5 + a * .5) * view.k, 0, 7); c2.fill(); c2.globalAlpha = 1; } } fx.drops = fx.drops.filter(d => d.t < .5);
  if (P === 'paint' && g.help) { const h = g.help, near = h.pose === g.pose && Math.hypot(h.x - g.pos.x, h.y - g.pos.y) < 3; if (!near) { c2.save(); c2.translate(h.x, h.y + TOP); c2.rotate(h.pose * Math.PI / 2); dotted(c2, 1.25, now * 16); c2.restore(); } }
  if (P === 'paint' && (g.news || fx.newT < 1.5)) newThings();
  if (P === 'paint' && drag && g.clear) sparkle(now);
  if (P === 'paint') guide(now, bob);
  if (P === 'eat') eatFx(t, dt); if (P === 'gaze') gazeFx(t); if (P === 'caught') caughtFx(t); if (P === 'change') changeFx(t);
}
/* the gift: a part with one single colour behind it glitters while the body is being pushed */
function sparkle(now) {
  g.clear.forEach((on, i) => { const k = fx.clear[i] = clamp(fx.clear[i] + (on ? .16 : -.25), 0, 1); if (!k) return; inBody(() => { path(partPoly[i]); c2.save(); c2.clip(); const u = (now * .9 + i * .2) % 1, x = lerp(-body.W * .8, body.W * .8, u), G = c2.createLinearGradient(x - 46, -46, x + 46, 46); G.addColorStop(0, 'rgba(255,250,214,0)'); G.addColorStop(.5, `rgba(255,250,214,${.75 * k})`); G.addColorStop(1, 'rgba(255,250,214,0)'); c2.fillStyle = G; c2.fillRect(-body.W, -body.H, body.W * 2, body.H * 2); c2.restore(); c2.lineWidth = 4; c2.strokeStyle = `rgba(255,214,70,${k})`; path(partPoly[i]); c2.stroke();
    for (let j = 0; j < 4; j++) { const a = Math.abs(Math.sin(now * 5 + j * 1.9 + i)), X = [-.34, .30, -.10, .38][j] * body.W, Y = [-.36, 0, .33][i] * body.H + [-.07, .06, .09, -.05][j] * body.H, R = (5 + 9 * a) * k; c2.beginPath(); for (let q = 0; q < 8; q++) { const z = q * Math.PI / 4, d = q & 1 ? R * .34 : R; c2.lineTo(X + Math.cos(z) * d, Y + Math.sin(z) * d); } c2.closePath(); c2.fillStyle = '#FFE27A'; c2.strokeStyle = '#8A5A10'; c2.lineWidth = 1.6; c2.fill(); c2.stroke(); } }); });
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
/* a striped part whose lines do not meet the picture: every line is drawn on both sides of the body's edge, so the step between them is seen. Gone once they are joined */
let joints = { key: '' };
function brokenLines() {
  const bg = curView && curView.ready !== false && curView.bg; if (!bg) return; const key = [g.pos.x, g.pos.y, g.pose, g.score.value, builtFor].join();
  if (joints.key !== key) {
    joints = { key, l: [] }; const off = S.broken(bg, body, g.paints, g.pose, g.pos); if (off) { const m = Math.max(1, 8 / (Math.hypot(off.x, off.y) || 1)), ox = off.x * m, oy = off.y * m;      // a step of a few px is drawn as 8
      const pat = (x, y) => { const X = Math.round(g.pos.x + x), Y = Math.round(g.pos.y + y); return X >= 0 && Y >= 0 && X < bg.w && Y < bg.h && bg.pat[Y * bg.w + X]; };
      const shut = []; let any = 0; g.paints.forEach((p, i) => { if (!p || p.kind !== 'pattern') return; for (const [a, b] of lineEnds(i)) { const A = [a[0] - pose.x, a[1] - pose.y], B = [b[0] - pose.x, b[1] - pose.y], L = Math.hypot(B[0] - A[0], B[1] - A[1]); let open = 0;
        for (const [e, f] of [[A, B], [B, A]]) { const dx = (e[0] - f[0]) / L, dy = (e[1] - f[1]) / L; if (body.contains(e[0] + dx * 7, e[1] + dy * 7, g.pose)) continue; let n = 0; while (n < 40 && pat(e[0] + off.x + dx * (n + 6), e[1] + off.y + dy * (n + 6))) n += 2; if (n < 10) continue; open++; joints.l.push([e[0] + ox, e[1] + oy, e[0] + ox + dx * n, e[1] + oy + dy * n]); }
        any += open; if (open) joints.l.push([...A, ...B]); else shut.push([A, B]); } });
      for (const [A, B] of shut) if (any) joints.l.push([...A, ...B]); else { const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (pat(M[0] + off.x, M[1] + off.y)) joints.l.push([...M, ...B], [A[0] + ox, A[1] + oy, M[0] + ox, M[1] + oy]); } }                // nothing goes on outside: the lines break in the middle of the part
  }
  if (!joints.l.length) return; c2.save(); c2.translate(pose.x, pose.y); for (const [w, c] of [[6.5, INK], [3.5, '#FFF6E6']]) { c2.lineWidth = w; c2.strokeStyle = c; c2.beginPath(); for (const q of joints.l) { c2.moveTo(q[0], q[1]); c2.lineTo(q[2], q[3]); } c2.stroke(); } c2.restore();
}
/* the edge of the picture the body was pushed against */
function edgeLine() { const e = fx.edge, a = 1 - seg(fx.edgeT, .35, .7), b = S.bounds(geo, g.pose), h = half(), x0 = Math.max(5, b.x0 - h[0]), x1 = Math.min(W - 5, b.x1 + h[0]), y0 = TOP + b.y0 - h[1], y1 = TOP + b.y1 + h[1]; c2.save(); c2.globalAlpha = a; c2.lineCap = 'round'; for (const [w, c] of [[11, INK], [6, '#FFE27A']]) { c2.lineWidth = w; c2.strokeStyle = c; c2.beginPath(); if (e.x) { const x = e.x < 0 ? x0 : x1; c2.moveTo(x, y0 + 8); c2.lineTo(x, y1 - 8); } if (e.y) { const y = e.y < 0 ? y0 : y1; c2.moveTo(x0 + 8, y); c2.lineTo(x1 - 8, y); } c2.stroke(); } c2.restore(); }
/* what the owner has just put on the table: it jumps twice in a bright frame, and the body lets it show through.
 * The frame stays, also across the body, until the body has moved or soaked. A thing that only grew or shifted a little is not new */
function newThings() {
  const t = fx.newT, a = g.news ? 1 : 1 - seg(t, 1.15, 1.5); if (a <= 0 || !g.look) return; const L = g.spot.looks, was = L[g.look - 1].faces, known = f => was.some(o => o[0] === f[0] && Math.min(o[3], f[3]) - Math.max(o[1], f[1]) > .01 && Math.min(o[4], f[4]) - Math.max(o[2], f[2]) > .01); c2.save(); c2.globalAlpha = a; for (const f of L[g.look].faces) { if (known(f)) continue; const p = SP.project(geo, f[1], f[2]), q = SP.project(geo, f[3], f[4]), o = t < 1.5 ? 4 + 5 * Math.abs(Math.sin(t * 7)) : 4 + 1.5 * Math.sin(t * 4); c2.beginPath(); c2.roundRect(p[0] - o, p[1] + TOP - o, q[0] - p[0] + o * 2, q[1] - p[1] + o * 2, 8); c2.lineWidth = 8; c2.strokeStyle = 'rgba(74,31,22,.8)'; c2.stroke(); c2.lineWidth = 5; c2.strokeStyle = '#FFE27A'; c2.stroke(); } c2.restore();
}
function reason(R, now) {
  if ((R.kind === 'place' && R.bare.length || R.bare.length === 3) && g.phase === 'paint') for (const i of R.bare) if (i !== R.part) inBody(() => { path(partPoly[i]); c2.fillStyle = 'rgba(224,64,46,.16)'; c2.fill(); c2.setLineDash([4, 6]); c2.lineWidth = 3; c2.strokeStyle = '#E0402E'; c2.stroke(); });       // still white as well
  const on = Math.floor(now * 2.6) % 2 === 0, poly = (a, w) => inBody(() => { path(partPoly[R.part]); if (a) { c2.fillStyle = `rgba(224,64,46,${a})`; c2.fill(); } c2.setLineDash([9, 7]); c2.lineDashOffset = -now * 24; c2.lineWidth = w + 2.5; c2.strokeStyle = 'rgba(255,255,255,.9)'; c2.stroke(); c2.lineWidth = w; c2.strokeStyle = '#E0402E'; c2.stroke(); });
  if (g.phase === 'caught') { poly(0, 3.5); return; }
  if (R.kind === 'place') { poly(0, 2.5); const c = body.cells[g.pose].mid; c2.save(); c2.beginPath(); for (let i = 0, k = 0, j = 0; i < c.n; i++) if (c.p[i] === R.part) { if (R.rest[j] === k) { c2.rect(pose.x + c.x[i] - 1.5, pose.y + c.y[i] - 1.5, 4.2, 4.2); j++; } k++; } c2.clip(); c2.fillStyle = 'rgba(255,255,255,.30)'; c2.fillRect(pose.x - 130, pose.y - 130, 260, 260); c2.lineWidth = 3.4; c2.strokeStyle = '#D8301E'; c2.beginPath(); for (let i = -30; i < 30; i++) { c2.moveTo(pose.x + i * 10, pose.y - 130); c2.lineTo(pose.x + i * 10 - 130, pose.y + 130); } c2.stroke(); c2.restore(); }
  else if (R.kind === 'line') return;             // the lines themselves show it
  else poly(on ? .28 : 0, 3.5);
}
function guide(now, bob) {
  const L = g.lesson, T = g.spot.teach; if (ptr || g.turning > 0) return; const m = !(L && L.move && L.type !== 'line') && !(event.not && event.not.kind !== 'line') && g.lineArrow(); if (!L || L.type === 'line' && !T) { if (m) arrows(m, bob); return; } const C = g.pos, u = (now * .55) % 1;
  if (L.type === 'tap') { const o = rot([.06, 0, 0][L.part] * body.W, [-.40, .03, .35][L.part] * body.H), d = Math.abs(Math.sin(now * 3.2)); inBody(() => { path(partPoly[L.part]); c2.fillStyle = `rgba(255,226,122,${.15 + .5 * (1 - d)})`; c2.fill(); c2.lineWidth = 7; c2.strokeStyle = INK; c2.stroke(); c2.lineWidth = 4; c2.strokeStyle = '#FFE27A'; c2.stroke(); }); hand(C.x + o[0], C.y + TOP + o[1] + d * 14, 1 - d, 1); if (d < .35) ring(C.x + o[0], C.y + TOP + o[1], 26 * (1 - d), .9 - d * 2); }
  if (L.type === 'toward') arrows(L.move, bob);
  if (L.type === 'slide' || L.type === 'line') { const e = ease(seg(u, .2, .75)), l = Math.hypot(L.move.x, L.move.y) || 1, q = Math.max(1, 34 / l), dx = L.move.x * q, dy = L.move.y * q; arrows(L.move, bob); hand(C.x + 22 + dx * e, C.y + TOP + 18 + dy * e, 1, Math.min(1, u * 8, (1 - u) * 8)); }
}
function arrows(d, bob) { const C = g.pos, y = C.y + TOP, h = half(); if (Math.abs(d.y) > Math.abs(d.x)) { const s = Math.sign(d.y), right = C.x + h[0] + 24 < W - 14; arrow(right ? C.x + h[0] + 22 : C.x - h[0] - 22, y + s * bob * 8, s * Math.PI / 2, .62); } else { const s = Math.sign(d.x), low = y + h[1] + 24 > TOP + SH - 20; arrow(C.x + s * bob * 8, low ? y - h[1] - 20 : y + h[1] + 22, s < 0 ? Math.PI : 0, .62); } }
/* the mochi arm between the snack and the body: slack when near, thin and straight at its end */
function strand() {
  const P = g.phase; if (P !== 'paint' && !(P === 'gaze' && g.t < .16) && P !== 'change') return; const s = [geo.snack.x, geo.snack.y + TOP], back = P === 'gaze' ? out3(g.t / .16) : 0, d = Math.hypot(pose.x - s[0], pose.y - s[1]); if (d < 24) return;
  const q = clamp(d / geo.R, 0, 1), e0 = Math.min(17, d * .3) / d, a = [lerp(s[0] + (pose.x - s[0]) * e0, pose.x, back), lerp(s[1] + (pose.y - s[1]) * e0, pose.y, back)], shake = fx.taut < .5 ? Math.sin(fx.taut * 90) * 5 * (1 - fx.taut / .5) : 0, sag = (1 - q) * (1 - back) * 36, nx = -(pose.y - s[1]) / d, ny = (pose.x - s[0]) / d, mx = (a[0] + pose.x) / 2 + nx * shake, my = (a[1] + pose.y) / 2 + sag + ny * shake;
  c2.save(); c2.beginPath(); c2.rect(0, TOP, W, SH); c2.clip(); c2.beginPath(); c2.rect(0, 0, W, VH); c2.save(); c2.translate(...toScreen(pose.x, pose.y - pose.hop)); c2.rotate(fx.turnA); outline().forEach((p, i) => { const z = deform(p[0], p[1]); i ? c2.lineTo(z[0], z[1]) : c2.moveTo(z[0], z[1]); }); c2.closePath(); c2.restore(); c2.clip('evenodd');
  /* a band of rice cake: 14 px at both ends, thinnest in the middle; the further, the thinner */
  const N = 14, E = lerp(7, 6, q) * (1 - back), M = lerp(4.5, 1.6, q) * (1 - back * .7), up = [], lo = [], mid = [];
  for (let i = 0; i <= N; i++) { const u = i / N, v = 1 - u, x = v * v * a[0] + 2 * u * v * mx + u * u * pose.x, y = v * v * a[1] + 2 * u * v * my + u * u * pose.y; let tx = 2 * v * (mx - a[0]) + 2 * u * (pose.x - mx), ty = 2 * v * (my - a[1]) + 2 * u * (pose.y - my); const l = Math.hypot(tx, ty) || 1; let X = -ty / l, Y = tx / l; if (Y < 0) { X = -X; Y = -Y; } const h = lerp(M, E, Math.pow(Math.abs(2 * u - 1), 2.6)); up.push([x - X * h, y - Y * h]); lo.push([x + X * h, y + Y * h]); mid.push([x + X * h * .34, y + Y * h * .34]); }
  const band = (A, B) => { c2.beginPath(); A.forEach((p, i) => i ? c2.lineTo(p[0], p[1]) : c2.moveTo(p[0], p[1])); for (let i = B.length - 1; i >= 0; i--) c2.lineTo(B[i][0], B[i][1]); c2.closePath(); };
  c2.lineJoin = c2.lineCap = 'round'; if (!back) { c2.beginPath(); c2.arc(a[0], a[1], E + 1.5, 0, 7); c2.fillStyle = '#FFF6E6'; c2.fill(); c2.lineWidth = 2; c2.strokeStyle = INK; c2.stroke(); } band(up, lo); c2.lineWidth = 4; c2.strokeStyle = INK; c2.stroke(); c2.fillStyle = fx.tied ? '#FFDCD2' : '#FFF6E6'; c2.fill(); band(mid, lo); c2.fillStyle = '#F6D9C2'; c2.fill();
  c2.beginPath(); up.forEach((p, i) => { const x = lerp(p[0], mid[i][0], .28), y = lerp(p[1], mid[i][1], .28); i ? c2.lineTo(x, y) : c2.moveTo(x, y); }); c2.lineWidth = 1.5; c2.strokeStyle = '#fff'; c2.stroke(); if (!back) { c2.beginPath(); c2.arc(a[0], a[1], E, 0, 7); c2.fillStyle = '#FFF6E6'; c2.fill(); c2.beginPath(); c2.arc(a[0] - 2, a[1] - 2.5, 1.8, 0, 7); c2.fillStyle = '#fff'; c2.fill(); } c2.restore();
}
function eatFx(t, dt) {
  const ra = Math.min(1, t * 6) * (1 - seg(t, .75, 1.05)); if (ra > 0) { c2.save(); const p = toScreen(pose.x, pose.y - pose.hop); c2.beginPath(); c2.rect(0, 0, W, VH); c2.save(); c2.translate(p[0], p[1]); c2.rotate(fx.turnA); c2.scale(view.k, view.k); outline().forEach((q, i) => { const z = deform(q[0], q[1]); i ? c2.lineTo(z[0], z[1]) : c2.moveTo(z[0], z[1]); }); c2.closePath(); c2.restore(); c2.clip('evenodd'); c2.translate(p[0], p[1]); c2.rotate(t * .8); const G = c2.createRadialGradient(0, 0, body.H * .3, 0, 0, body.H * 1.25); G.addColorStop(0, `rgba(255,214,130,${.75 * ra})`); G.addColorStop(1, 'rgba(255,214,130,0)'); c2.fillStyle = G; c2.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c2.moveTo(0, 0); c2.lineTo(Math.cos(a - .13) * 400, Math.sin(a - .13) * 400); c2.lineTo(Math.cos(a + .13) * 400, Math.sin(a + .13) * 400); } c2.fill(); c2.restore(); }
  const f = g.spot.feast, n = f ? 1 : g.ate; for (let i = 0; i < n; i++) { const u = seg(t, .32 + i * .27, .50 + i * .27); if (u <= 0 || u >= 1) continue; const L = g.spot.looks[g.look], p = SP.project(geo, L.snack[0] + pieceX(g.spot, i), L.snack[1]); icon(g.spot.snack, lerp(p[0], pose.x, u), lerp(p[1] + TOP, pose.y - body.H * .2, u) - Math.sin(u * Math.PI) * 40, 40); }
  if (!g.run.fill) { const sr = stage.getBoundingClientRect(); for (const b of fx.flyers) { b.t += dt; const u = b.t / .32, c = $('cells').children[Math.min(SP.ROOMS[g.run.room].belly, g.run.belly) - g.ate + fx.eaten] || $('cells').lastElementChild, r = c && c.getBoundingClientRect(); if (!r) continue; if (u >= 1) { b.done = 1; fx.eaten++; hud(); const e = $('cells').children[g.run.belly - g.ate + fx.eaten - 1]; if (e) e.classList.add('pop'); A.play('tick'); } else icon(g.spot.snack, lerp(pose.x, r.left - sr.left + 10, ease(u)), lerp(pose.y - body.H * .2, r.top - sr.top + 12, u * u), lerp(38, 20, u)); } fx.flyers = fx.flyers.filter(b => !b.done); }
  if (fx.photo && t > .95) { const u = seg(t, .95, 1.15), v = ease(seg(t, 1.28 + CFG.tPraise, 1.58 + CFG.tPraise)), x = lerp(W * .72, 40, v), y = lerp(Math.min(VH * .70, VH - BOT - 66), VH - 40, v), s = lerp(lerp(150, 92, out3(u)), 26, v); if (fx.photo.src) { if (!fx.photo.i) { fx.photo.i = new Image(); fx.photo.i.src = fx.photo.src; A.play('photo'); A.play('gold'); } c2.save(); c2.translate(x, y); c2.rotate(.06 + v * .4); c2.globalAlpha = Math.min(1, u * 2); c2.fillStyle = INK; c2.beginPath(); c2.roundRect(-s / 2 - 9, -s / 2 - 9, s + 18, s + 18, 6); c2.fill(); c2.fillStyle = '#fff'; c2.beginPath(); c2.roundRect(-s / 2 - 6, -s / 2 - 6, s + 12, s + 12, 5); c2.fill(); if (fx.photo.i.complete && fx.photo.i.naturalWidth) c2.drawImage(fx.photo.i, -s / 2, -s / 2, s, s); if (v < .4) { c2.globalAlpha = Math.min(1, u * 2) * (1 - v / .4); c2.font = '900 30px system-ui'; c2.textAlign = 'center'; c2.lineJoin = 'round'; c2.lineWidth = 9; c2.strokeStyle = INK; c2.strokeText('감쪽같아요!', 0, -s / 2 - 20); c2.fillStyle = '#FFD04A'; c2.fillText('감쪽같아요!', 0, -s / 2 - 20); } c2.restore(); if (v > 0) icon('album', 40, VH - 40, 44); } }
}
let vignette = 1;
function gazeFx(t) {
  const u = g.knock ? t - CFG.tKnock : t, a = out3(t / .3) * vignette, gr = c2.createRadialGradient(W / 2, VH * .47, W * .42, W / 2, VH * .47, VH * .62); gr.addColorStop(0, 'rgba(20,14,12,0)'); gr.addColorStop(1, `rgba(20,14,12,${.8 * a})`); c2.fillStyle = gr; c2.fillRect(0, 0, W, VH); if (!vignette) return;
  const lid = q => { if (q <= .01) return; const h = VH * .5 * q, edge = (y0, y1, y2) => { c2.lineWidth = 2; c2.strokeStyle = '#6E3F2C'; c2.beginPath(); c2.moveTo(0, y0); c2.quadraticCurveTo(W / 2, y1, W, y0); c2.stroke(); }; c2.fillStyle = '#2A1712'; c2.beginPath(); c2.moveTo(0, 0); c2.lineTo(W, 0); c2.lineTo(W, h * .8); c2.quadraticCurveTo(W / 2, h * 1.35, 0, h * .8); c2.fill(); c2.beginPath(); c2.moveTo(0, VH); c2.lineTo(W, VH); c2.lineTo(W, VH - h * .8); c2.quadraticCurveTo(W / 2, VH - h * 1.35, 0, VH - h * .8); c2.fill(); edge(h * .8, h * 1.35); edge(VH - h * .8, VH - h * 1.35);
    c2.strokeStyle = '#2A1712'; c2.lineCap = 'round'; c2.lineWidth = 7; c2.beginPath(); for (let i = 0; i < 5; i++) { const u = .10 + i * .20, x = W * u, y = h * (.8 + 1.1 * u * (1 - u)), a = (u - .5) * 1.5; c2.moveTo(x, y - 2); c2.quadraticCurveTo(x + a * 10, y + 16, x + a * 34, y + 26); } c2.stroke(); };
  if (g.knock && t < CFG.tKnock + .12) { const q = seg(t, 0, .14) * (1 - seg(t, CFG.tKnock - .06, CFG.tKnock + .12)), w = Math.min(150, VH * .19), h = w * K.DOOR.h / K.DOOR.lw / 2, sh = Math.sin(t * 58) * 2.2 * seg(t, .1, .2) * (1 - seg(t, .7, .85)); c2.save(); c2.globalAlpha = q; c2.translate(W / 2 + sh, 14 + h / 2 - (1 - q) * 30); c2.shadowColor = 'rgba(20,8,6,.6)'; c2.shadowBlur = 22; c2.fillStyle = '#4A2819'; c2.fillRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); c2.shadowColor = 'transparent'; K.door2D(c2, -w / 2, -h / 2, w, .05 * seg(t, .75, 1), 0, lerp(1, 1.35, ease(t / CFG.tKnock))); c2.restore(); }
  if (g.verdict && u > g.dur - (g.knock ? CFG.tKnock : 0) - .42) { const o = Math.sin(seg(u, g.dur - (g.knock ? CFG.tKnock : 0) - .42, g.dur - (g.knock ? CFG.tKnock : 0) - .08) * Math.PI) * .8; c2.save(); c2.globalAlpha = o; c2.lineWidth = 13; c2.strokeStyle = '#D8A93F'; const y = TOP + SH * .42, R = W * .24; c2.beginPath(); c2.arc(W * .26, y, R, 0, 7); c2.stroke(); c2.beginPath(); c2.arc(W * .74, y, R, 0, 7); c2.stroke(); c2.lineWidth = 4; c2.strokeStyle = 'rgba(255,248,220,.8)'; c2.beginPath(); c2.arc(W * .26, y, R - 5, 3.5, 4.5); c2.stroke(); c2.beginPath(); c2.arc(W * .74, y, R - 5, 3.5, 4.5); c2.stroke(); c2.restore(); }
  if (g.again) lid(u < .3 ? 0 : 1 - seg(u, .3, .5)); else lid(u < .26 ? 0 : 1 - seg(u, .32, .58)); if (g.verdict) lid(seg(u, g.dur - (g.knock ? CFG.tKnock : 0) - .12, g.dur) * .25);
  if (u > .35) { c2.fillStyle = 'rgba(20,14,12,.7)'; c2.beginPath(); c2.roundRect(W / 2 - 58, 18, 116, 32, 16); c2.fill(); c2.fillStyle = '#fff'; c2.font = '800 16px system-ui'; c2.textAlign = 'center'; c2.fillText('주인의 눈', W / 2, 40); }
  if (!g.verdict && u > 1.1) { const s = Math.min(1, (u - 1.1) / .12), y = Math.max(110, g.pos.y + TOP - half()[1] - 34); c2.save(); c2.translate(W / 2, y); c2.scale(s, s); c2.rotate(Math.sin(u * 6) * .1); c2.font = '900 64px system-ui'; c2.textAlign = 'center'; c2.lineWidth = 12; c2.lineJoin = 'round'; c2.strokeStyle = INK; c2.strokeText('?', 0, 20); c2.fillStyle = '#fff'; c2.fillText('?', 0, 20); c2.restore(); }
}
function caughtFx(t) {
  if (t < .3) { const q = c2.createRadialGradient(W / 2, VH * .47, W * .4, W / 2, VH * .47, VH * .6); q.addColorStop(0, 'rgba(160,40,30,0)'); q.addColorStop(1, `rgba(160,40,30,${.5 * (1 - t / .3)})`); c2.fillStyle = q; c2.fillRect(0, 0, W, VH); }
  const gr = U.grab.value, L = g.spot.looks[g.look], n = g.robbed && !g.saved ? g.pieces : g.pieces - 1;
  if (t > .1 && t < 1.15) { const [x, y] = rot(gr.x + U.pull.value.x, gr.y + U.pull.value.y), s = toScreen(pose.x + x, pose.y + y), inn = out3(seg(t, .1, .3)), o = ease(seg(t, .80, 1.1)); glove(s[0] + o * 40, s[1] + (1 - inn) * 420 + o * 460, -.18, t < .3 || t > .78 ? .7 : 0); }
  if (t > .55) { const p = SP.project(geo, L.snack[0] + pieceX(g.spot, n), L.snack[1]), s = toScreen(p[0], p[1] + TOP), side = p[0] < W / 2 ? -1 : 1, u = ease(seg(t, .55, .78)), o = ease(seg(t, .92, 1.6)), d = (1 - u + o) * 330 * side, lift = o * 90, take = g.robbed && !g.saved && g.loses, pat = !g.loses ? Math.sin(seg(t, .78, .95) * Math.PI * 2) * 8 : 0; if (o < 1) { glove(s[0] + d, s[1] - Math.abs(d) * .2 - lift + pat, side > 0 ? -1.75 : 1.75, take ? .3 : .8, 300); if (take) icon(g.spot.snack, s[0] + d, s[1] - Math.abs(d) * .2 - lift, 38 + 26 * Math.sin(Math.min(1, o * 2) * Math.PI / 2)); if (g.saved && g.robbed) icon('wrap', s[0], s[1], 60 * (1 + .3 * Math.sin(seg(t, .8, 1.1) * Math.PI))); } }
  if (t < .25) { c2.fillStyle = `rgba(255,255,255,${.5 * (1 - t / .25)})`; c2.fillRect(0, 0, W, VH); }
}
function changeFx(t) { const i = dropping.findIndex((d, i) => { const at = .15 + (i % 8) * .14; return t < at + .34; }); if (i < 0 || !dropping[i]) return; const d = dropping[i], p = SP.project(geo, d.x, d.top), s = toScreen(p[0], p[1] + TOP), at = .15 + (i % 8) * .14, u = out3(seg(t, at, at + .28)); glove(s[0], s[1] - (1 - u) * 300, Math.PI + .1, .5, 500); }
/* ---------- the owner's paper door behind the mochi: title, between rooms, gifts, end. The same 3D set and body as in the game ---------- */
function showStage(spot) { if (builtFor !== [spot.id, 0, W, SH].join()) { buildSet(spot, 0); } geo = SP.geometry(spot.looks[0], W, SH, bodyH); setLight('title'); bare(); fx = fx0(); fx.turnA = 0; glDirty = true; }
function drawStage(now) {
  const P = g.phase, hall = P === 'door' || P === 'gift' || P === 'full', spot = hall ? SP.HALL : SP.TITLE; if (builtFor !== [spot.id, 0, W, SH].join() || geo.start.x !== SP.geometry(spot.looks[0], W, SH, bodyH).start.x) showStage(spot);
  const book = $('end').classList.contains('on'), full = P === 'done' || P === 'album', cheer = book && party.t >= 0, t = g.t; if (cheer && (party.t += Math.min(.5, now - (party.now || now))) > party.len) partyOver(); party.now = now; let k = 1.05 * Math.min(1, VH / 844 * 1.04), X = W / 2, Y = VH * .575, mode = 'hungry', jarK = 0, b = Math.sin(now * 2.6) * .015, sway = Math.sin(now * 1.3) * .03, open = .24, sx = 1, sy = 1 + b, lx = -5, ly = -5, ang = 0;
  if (book) { k = VH < 740 ? .74 : 1; Y = VH * (VH < 740 ? .285 : .355); mode = 'full'; jarK = full ? .94 : .94 * have() / albumIds.length; if (jarK < .3) mode = 'hungry'; }
  if (cheer) { const q = party.t * 1.7 % 1; k = .86 * Math.min(1, VH / 844); X = W * .29; Y = VH * .70 - k * bodyH * .47 - Math.sin(q * Math.PI) * 46; sy = 1 + Math.sin(q * Math.PI) * .08 - .04; ang = Math.sin(party.t * 5.3) * .07; mode = 'full'; jarK = .97; }
  if (P === 'gift') { X = W * .37; k = .84 * Math.min(1, VH / 844); Y = VH * .235; mode = 'focus'; ly = 4; lx = 0; open = 0; jarK = -1; }
  if (P === 'full') { k = .92 * Math.min(1, VH / 844); Y = VH * .60; mode = 'full'; jarK = .97; open = 0; sway = 0; const pat = Math.max(0, Math.sin(t * 13)); sy = 1 - .05 * pat; for (let i = 0; i < 4; i++) if (t > .3 + i * .48 && !fx.cue['p' + i]) { fx.cue['p' + i] = 1; A.play('press'); } }
  if (P === 'door') { const u = clamp(t / (g.first ? CFG.tFirst : 1.1), 0, 1), a = u * 3 % 1; k = .92 * Math.min(1, VH / 844); Y = VH * .60; X = lerp(g.first ? W * .1 : -W * .22, W / 2, ease(u * 1.05)); Y -= Math.sin(a * Math.PI) * 34 * (u < 1 ? 1 : 0); sy = 1 + Math.sin(a * Math.PI) * .08 - .03; lx = 6; ly = 0; open = .5 * ease(seg(u, .35, 1)); sway = 0; jarK = g.first ? 0 : .97 * (1 - ease(seg(t, .3, 1.4))); if (jarK < .02) jarK = 0; mode = jarK > .4 ? 'normal' : 'hungry'; ang = (a - .5) * .1 * (u < 1 ? 1 : 0); }
  sx = 2 - sy; pose.x = geo.start.x; pose.y = geo.start.y + TOP; pose.hop = 0; fx.turnA = ang;
  const V0 = hall ? { k: Math.min(1, VH / 844), x: W / 2, y: VH * (P === 'gift' ? .52 : .60) } : cheer ? { k: Math.min(1, VH / 844), x: W / 2, y: VH * .52 } : null;       // here the camera stays and the body moves
  if (V0) { view.k = V0.k; view.tx = V0.x - V0.k * pose.x; view.ty = V0.y - V0.k * pose.y; pose.x += (X - V0.x) / V0.k; pose.y += (Y - V0.y) / V0.k; } else { view.k = k; view.tx = X - k * pose.x; view.ty = Y - k * pose.y; }
  U.squash.value.set(sx, sy); U.shear.value.set(0, 0); U.pull.value.set(0, 0); U.al.value.set(1, 1, 1); U.shade.value = 1; U.bean.value = jarK < 0 ? .5 : 0; U.jelly.value.z = U.dent.value.z = U.gloss.value = U.puff.value = U.gone.value = U.spark.value.x = U.spark.value.y = U.spark.value.z = 0; bodyMesh.visible = true; placeBody(pose.x, pose.y, ang); if (V0) bodyMesh.scale.setScalar(k / V0.k / geo.H);
  if (doorG) doorG.set(open, sway, 1); applyCamera(view); renderer.render(scene, camera); clear();
  c2.save(); c2.translate(...toScreen(pose.x, pose.y)); const kk = V0 ? k : view.k; c2.scale(kk, kk); c2.rotate(ang); if (jarK >= 0) { const g0 = !jarK && now % 2.4 < .5 ? Math.sin(now % 2.4 * 12.6 * 2) * .052 : 0; c2.save(); c2.translate(0, body.H * .135); c2.rotate(g0); c2.translate(0, -body.H * .135); jar(body.H, jarK); c2.restore(); if (P === 'full') patting(t); } face3(now % 3.4 < .13 && mode !== 'full' ? 'shut' : mode, lx, ly, false, now); c2.restore();
  if (cheer) for (let i = 0; i < 46; i++) { const s = i * 12.9898, a = (Math.sin(s) * 43758.5453 % 1 + 1) % 1, b = (Math.sin(s + 7) * 24634.6345 % 1 + 1) % 1, y = ((party.t * (.22 + .2 * b) + a) * 1.15 % 1.15 - .1) * VH, x = b * W + Math.sin(party.t * 2 + i) * 16; c2.save(); c2.translate(x, y); c2.rotate(party.t * (2 + 3 * a) + i); c2.fillStyle = ['#F29DB0', '#FFD04A', '#49B7B0', '#FFF6E6', '#D9483B'][i % 5]; c2.fillRect(-5, -3.5, 10, 7); c2.restore(); }
  if (P === 'title' && !book && Math.floor(now / 2.4) !== drawStage.n) { drawStage.n = Math.floor(now / 2.4); if ($('title').classList.contains('on')) A.play('hungry'); }
  if (P === 'door' || P === 'full') { const n = SP.ROOMS[g.run.room].name, big = (s, y, px) => { c2.fillStyle = '#FFF8EA'; c2.strokeStyle = '#4A1F16'; c2.lineWidth = 10; c2.lineJoin = 'round'; c2.font = `900 ${px}px system-ui`; c2.textAlign = 'center'; c2.strokeText(s, W / 2, y); c2.fillText(s, W / 2, y); }; if (P === 'full') { big(n + '에서', VH * .82, 22); big('배가 꽉 찼어요', VH * .87 + 4, 32); } else { if (!g.first) big('다음은', VH * .82, 22); big(n, VH * .87 + (g.first ? 0 : 6), 38); } }
}

/* ---------------- start ---------------- */
function initGL() {
  renderer = new T3.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: false, powerPreference: 'high-performance' }); renderer.outputColorSpace = T3.SRGBColorSpace; renderer.toneMapping = T3.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  scene = new T3.Scene(); camera = new T3.PerspectiveCamera(); hemi = new T3.HemisphereLight(0xffffff, 0xffffff, Math.PI); scene.add(hemi); sun = new T3.DirectionalLight(0xffffff, Math.PI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.target.position.set(1, -1.1, 0); scene.add(sun.target); const q = sun.shadow.camera; q.left = -2.6; q.right = 2.6; q.top = 3; q.bottom = -3; q.near = 1; q.far = 45; sun.shadow.bias = -.0008; sun.shadow.normalBias = .012; sun.shadow.radius = 5; scene.add(sun);
  $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); glOK = false; hold('gl', true); if (ptr) { const p = ptr; ptr = null; if (p.moved) g.slideEnd(); } });
  $('gl').addEventListener('webglcontextrestored', () => setTimeout(() => { forgetOld(); glOK = true; hold('gl', false); kept.clear(); builtFor = null; job = work = null; if (setGroup) { scene.remove(setGroup); setGroup = null; } $('err').classList.remove('on'); hold('err', false); if (g.phase === 'room') { thumbs.clear(); openRoom(); } else if (g.spot) g.refreshView(); glDirty = true; }, 0));
}
/* after a lost context: whatever is still around must not ask the old three.js instance to delete objects of the old context when it is disposed */
function forgetOld() {
  const off = o => { if (o && o._listeners) delete o._listeners; }, mat = m => { off(m); for (const k in m) if (m[k] && m[k].isTexture) off(m[k]); };
  scene.traverse(o => { off(o.geometry); for (const m of [].concat(o.material || [])) mat(m); }); for (const m of kept.values()) mat(m); for (const k in U) if (U[k].value && U[k].value.isTexture) off(U[k].value); if (sun.shadow.map) { off(sun.shadow.map); off(sun.shadow.map.texture); }
}
/* the screen changed: the place in the frame and the soaked colours stay */
function relayout() {
  const old = geo, oh = bodyH; if (!glOK || !layout()) return; makeBodyMesh(); A.slide(0); ptr = null; fx.dentTo = 0; thumbs.clear(); from = null;
  if (g.phase === 'room') openRoom();
  if (g.spot && old) { const n = SP.geometry(g.spot.looks[g.look], W, SH, bodyH), r = n.H / old.H; if (oh !== bodyH) g.paints = g.paints.map(p => p && p.kind === 'pattern' ? Object.assign({}, p, { px: p.px < 1e5 ? p.px * r : p.px, py: p.py < 1e5 ? p.py * r : p.py, src: p.src || p }) : p); g.pos = { x: Math.round(n.fx + (g.pos.x - old.fx) * r), y: Math.round(n.fy + (g.pos.y - old.fy) * r) }; if (g.sliding) g.slideEnd(); g.refreshView(); setPaints('a', g.paints, U.pa); setPaints('b', g.paints, U.pb); }
  if (work && g.phase === 'change') { work = null; builtFor = null; }
  glDirty = true; alive(.3); hud();
}
if (!layout()) { body = S.makeBody(bodyH); makeParts(); }
try { initGL(); renderer.setPixelRatio(pr); renderer.setSize(W, VH, false); makeBodyMesh(); bare(); geo = SP.geometry(SP.TITLE.looks[0], W, SH, bodyH); } catch (e) { console.error(e); $('err').classList.add('on'); return; }
openTitle(); let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayout, 120); }); requestAnimationFrame(frame);

if (TEST) window.__test = {
  g, S, SP, K, CFG, stats, U, audio: A, save, get fx() { return fx; }, body: () => body, geo: () => geo, view, get layout() { return { W, VH, TOP, BOT, SH, pr, bodyH }; }, get ptr() { return ptr; }, event, get todo() { return todo.length; },
  speed: v => { speed = v; }, vignette: v => { vignette = v; }, held: () => [...heldBy], begin, openTitle, openEnd, prCap: v => { prCap = v; relayout(); },
  /* id: K1 .. S5, T1 T2 T3; skip the arrival. room: which gifts and belly the run has */
  goto(id, skip, run) { const l = SP.LOOKS.find(q => q.id === id); $('title').classList.remove('on'); $('end').classList.remove('on'); from = null; g.run = Object.assign(g.fresh(), { room: l.spot.room, feast: l.spot.feast ? l.i : 0 }, run); g.goto(l.spot.id, l.i); if (skip) { g.t = 99; g.tick(0); hud(); } },
  state: () => ({ phase: g.phase, spot: g.spot && g.spot.id, look: g.look, shown: g.score.shown, value: g.score.value, parts: g.score.parts, pos: g.pos, pose: g.pose, paints: g.paints.map(p => p && p.kind), pieces: g.pieces, run: g.run, lesson: g.lesson && g.lesson.type, reason: g.reason && { kind: g.reason.kind, part: g.reason.part, text: g.reason.text }, clock: g.clock, clockMax: g.clockMax, prints: g.prints }),
  /* the listed right place, on the best pixel nearby, and the three colours that soak in there (tests only) */
  answer() { const [p, x, y] = g.spot.looks[g.look].answer, q = SP.project(geo, x, y); let b = null; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const X = Math.round(q[0]) + i, Y = Math.round(q[1]) + j; if (!S.reachable(geo, p, X, Y)) continue; const s = S.soakAll(curView.bg, body, p, X, Y, 'coarse'), v = S.measure(curView.bg, body, s.paints, p, X, Y, 'mid').value - Math.hypot(i, j) * .05; if (!b || v > b.v) b = { v, x: X, y: Y, pose: p }; } b.paints = S.soakAll(curView.bg, body, p, b.x, b.y, 'fine').paints; return b; },
  setPaint(paints, pos, pz) { g.paints = paints; if (pos) g.pos = { x: pos.x, y: pos.y }; g.pose = pz || 0; g.reason = null; g.off = null; g.still = 0; g.turning = 0; fx.turnFrom = fx.turnA = g.pose * Math.PI / 2; fx.turnT = 9; fx.snap = null; setPaints('a', g.paints, U.pa); setPaints('b', g.paints, U.pb); for (const s of U.sp.value) s.z = 1; fx.soakT = fx.glossT = fx.jellyT = fx.squashT = fx.xray = 9; g.score = S.measure(curView.bg, body, g.paints, g.pose, g.pos.x, g.pos.y); g.wasPass = g.score.shown >= CFG.pass; g.idle = 0; hud(); glDirty = true; alive(.2); },
  exportBg() { const b = curView.bg, enc = a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }; return { w: b.w, h: b.h, bodyH, rgb: enc(b.rgb), pat: enc(b.pat), patterns: b.patterns }; },
  /* the screen read back from the canvas: same formula, but the body colour comes from the real frame */
  /* what the last frame cost: draw calls, triangles, textures; ms of script per frame; the last picture read: total and longest single frame */
  perf: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, geos: renderer.info.memory.geometries, read: job && { ms: job.ms, worst: job.worst, ready: job.V.ready } }),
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
