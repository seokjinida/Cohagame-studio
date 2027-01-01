/* Sky Hands look kit. Needs window.THREE (r170). No images, no fonts, no network: everything is geometry, shaders and two small canvases.
   Body space: head toward -z, belly toward -y, 2.4 m long, feet at +z. 1 unit = 1 m. See STYLE.md. */
(function () {
'use strict';
const T = window.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
const col = h => new T.Color(h), lerp = (a, b, k) => a + (b - a) * k;

const PAL = {
  navy: '#1E2A5A', ok: '#FFD21F', bad: '#F0322B', zap: '#37C8FF', skin: '#FFD3AE', cream: '#FFF6E2',
  me: ['#FFB60A', '#FFE573'],
  friends: [['#EE3B3B', '#FF8E7E'], ['#0B8F8C', '#5FD6C6'], ['#7440D0', '#B694FF'], ['#F2680F', '#FFB45C'], ['#1F5FE0', '#7DB6FF'], ['#DE2F88', '#FF97C4']],
};
/* one record per jump. sun = direction toward the light */
const THEMES = {
  morning: { sun: [-.62, .62, -.38], light: '#FFF0D2', shade: '#8E7BC8', sky: ['#4E9BE6', '#A9DCF5', '#FFE3C2'], haze: '#FBE6D2', rim: '#FFF3DA',
    fields: ['#C9DDA0', '#F0DD9A', '#F2B9AE', '#B5D3A0', '#D9C4E4', '#E3E2A6'], wood: '#98C6A4', water: '#9FDCE8', path: '#FFF3DA', cloud: ['#FFFFFF', '#FFE9D6', '#B9C2EA'] },
  noon: { sun: [-.35, .86, -.3], light: '#FFFDF2', shade: '#7E8FD0', sky: ['#1F7FE0', '#7CCBF7', '#DDF6FA'], haze: '#D6F1F6', rim: '#F2FFFF',
    fields: ['#8FDDE0', '#7CCFE0', '#A9E8DD', '#FFF0C4', '#A8D59A', '#98E0E4'], wood: '#8CC79B', water: '#8AD8E4', path: '#FFFFFF', cloud: ['#FFFFFF', '#EAF6FF', '#A9C4EE'] },
  peaks: { sun: [-.7, .55, -.2], light: '#FFF7E8', shade: '#8A93DA', sky: ['#3E8FE8', '#9AD4F8', '#FFF1DC'], haze: '#E3EEFA', rim: '#FFFFFF',
    fields: ['#B9CDEB', '#C6D8F2', '#AFC3E6', '#D3E2F6', '#BECBEA', '#CAD3F0'], wood: '#9DB6D6', water: '#BFE0F2', path: '#F6FAFF', cloud: ['#FFFFFF', '#F3EEFF', '#A4B4EA'] },
  storm: { sun: [.55, .7, -.45], light: '#E9E4FF', shade: '#5B5BB8', sky: ['#2A2C66', '#4B4C96', '#8C7FC0'], haze: '#5E5FA6', rim: '#BFE9FF',
    fields: ['#5A6AA0', '#6470A6', '#53639A', '#6A70AC', '#5F68A8', '#566AA0'], wood: '#465A8E', water: '#7C9CD0', path: '#8088B8', cloud: ['#B9B6E6', '#8B8ACB', '#4D4F96'], dark: 1 },
  night: { sun: [-.5, .7, .4], light: '#FFF0DC', shade: '#4A4AA0', sky: ['#0E1240', '#27286E', '#7A4C93'], haze: '#3A3478', rim: '#FFC98A',
    fields: ['#252A62', '#2B2F6C', '#22285C', '#30306E', '#282C66', '#2A3470'], wood: '#1F2C58', water: '#3A4C98', path: '#FFC46B', cloud: ['#8C86C8', '#625FA8', '#33367A'], dark: 1 },
};

/* ------------------------------------------------ person geometry */
/* aPart = (part, zone, u). part: 0 torso 1 head 2/3 arm L/R 4/5 leg L/R 6/7 wing L/R 8 tail wing 9 scarf.
   zone: 0 suit 1 pack 2 mitten 3 boot 4 head 5 wing 6 scarf 7 ear/tail. For limbs `position` is (across, over, along) measured from the limb curve at u. */
function personGeometry(opt = {}) {
  const lo = !!opt.low, kind = opt.kind || 'person', P = [], N = [], UV = [], A = [], I = [], solid = [];
  const vert = (p, n, uv, a) => (P.push(...p), N.push(...n), UV.push(...uv), A.push(...a), P.length / 3 - 1);
  const grid = (nu, nv, f, hull = true, pole = false) => { const b = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) vert(...f(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1, t = []; if (!pole || j > 0) t.push(a, a + 1, c + 1); if (!pole || j < nv - 1) t.push(a, c + 1, c); I.push(...t); if (hull) solid.push(...t); } };
  /* ellipsoid whose poles are on z (v=0 at +z) */
  const ball = (nu, nv, c, r, part, zone, u = 0) => grid(nu, nv, (s, v) => { const a = s * 2 * Math.PI, b = v * Math.PI, n = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)], m = V3(n[0] / r[0], n[1] / r[1], n[2] / r[2]).normalize();
    return [[c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], [m.x, m.y, m.z], [s, v], [part, zone, u]]; }, true, true);
  /* tube of the profile [[z, rx, ry]...] */
  const lathe = (nu, pr, part, zone, limb) => grid(nu, pr.length - 1, (s, v) => { const i = Math.round(v * (pr.length - 1)), q = pr[i], p0 = pr[Math.max(0, i - 1)], p1 = pr[Math.min(pr.length - 1, i + 1)], a = s * 2 * Math.PI, dz = p1[0] - p0[0], dr = p1[1] - p0[1], l = Math.hypot(dz, dr) || 1;
    const nr = Math.abs(dz) / l, nz = -dr / l * Math.sign(dz || 1); return [[Math.cos(a) * q[1], Math.sin(a) * q[2], limb ? 0 : q[0]], [Math.cos(a) * nr, Math.sin(a) * nr, nz], [s, v], [part, zone, limb ? q[0] : 0]]; });
  const nb = lo ? 7 : 11, nl = lo ? 5 : 6;
  /* torso: a pear, belly toward the feet */
  lathe(nb, (lo ? [[.56, .02, .02], [.46, .30, .27], [.1, .41, .35], [-.3, .27, .25], [-.46, .05, .05]] : [[.57, .01, .01], [.54, .19, .18], [.41, .34, .30], [.16, .41, .35], [-.1, .38, .33], [-.3, .30, .27], [-.42, .17, .16], [-.47, .05, .05]]), 0, 0);
  /* parachute pack, a soft pillow */
  ball(lo ? 6 : 9, lo ? 3 : 5, [0, .32, .05], [.27, .15, .32], 0, 1);
  /* head: centre at the origin of the head frame, face toward +z, up +y */
  ball(lo ? 9 : 14, lo ? 6 : 9, [0, 0, 0], [.50, .48, .48], 1, 4);
  if (kind === 'dog') for (const s of [-1, 1]) ball(6, 4, [s * .47, .18, -.04], [.12, .31, .19], 1, 7);
  else if (!lo) for (const s of [-1, 1]) ball(7, 4, [s * .47, -.03, 0], [.10, .17, .17], 1, 7);
  for (const s of [0, 1]) {
    lathe(nl, lo ? [[0, .17, .17], [.5, .175, .175], [.93, .15, .15]] : [[0, .17, .17], [.25, .19, .185], [.5, .175, .17], [.78, .175, .17], [.95, .13, .13]], 2 + s, 0, true);
    ball(lo ? 5 : 8, lo ? 3 : 4, [0, 0, .06], [.20, .165, .21], 2 + s, 2, 1);
    lathe(nl, lo ? [[0, .2, .2], [.5, .2, .2], [.95, .16, .16]] : [[0, .21, .21], [.28, .235, .225], [.55, .215, .21], [.82, .20, .195], [.98, .16, .16]], 4 + s, 0, true);
    ball(lo ? 5 : 8, lo ? 3 : 4, [0, -.03, .05], [.205, .25, .22], 4 + s, 3, 1);
    grid(lo ? 2 : 6, lo ? 2 : 4, (u, v) => [[0, 0, 0], [0, 1, 0], [u, v], [6 + s, 5, u]], false);
  }
  grid(lo ? 2 : 4, lo ? 2 : 4, (u, v) => [[0, 0, 0], [0, 1, 0], [u, v], [8, 5, u]], false);
  if (!lo) { /* scarf collar and two tails; only drawn for "me" (iPose.w) */
    grid(9, 3, (s, v) => { const a = s * 6.2832, b = v * 6.2832, r = .33 + .11 * Math.cos(b); return [[Math.cos(a) * r, Math.sin(a) * r * .95, -.40 + .11 * Math.sin(b)], [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)], [s, v], [9, 6, 0]]; }, false);
    grid(7, 1, (u, v) => [[.05, 0, 0], [0, 1, 0], [u, v], [9, 6, .01 + u]], false); }
  const fix = L => { const q = i => V3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2] + A[i * 3 + 2] * ((A[i * 3] | 0) > 1 && A[i * 3] < 6 ? 1 : 0)); /* make every triangle face outward */
    for (let i = 0; i < L.length; i += 3) { const a = q(L[i]), n = q(L[i + 1]).sub(a).cross(q(L[i + 2]).sub(a)), k = L[i] * 3, k2 = L[i + 1] * 3, k3 = L[i + 2] * 3; if (n.x * (N[k] + N[k2] + N[k3]) + n.y * (N[k + 1] + N[k2 + 1] + N[k3 + 1]) + n.z * (N[k + 2] + N[k2 + 2] + N[k3 + 2]) < 0) { const t = L[i + 1]; L[i + 1] = L[i + 2]; L[i + 2] = t; } } }; fix(I); fix(solid);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('aPart', new T.Float32BufferAttribute(A, 3)); g.setIndex(I);
  g.userData = { tris: I.length / 3, solid }; return g;
}

/* ------------------------------------------------ person shader: limbs are soft curves bent on the GPU */
const PERSON_V = `
attribute vec3 aPart; attribute vec3 iCol, iCol2; attribute vec4 iPose, iArmL, iArmR, iHead;  /* iPose: open, face, phase, me */
attribute float iSh; uniform float uT, uHull, uPx, uSquash, uFlatY; varying float vSh;
varying vec3 vN, vW, vL, vC, vC2; varying vec2 vUv2; varying vec3 vP; varying float vMe, vFace;
vec3 qr(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
vec3 bz(vec3 a, vec3 b, vec3 c, float u){ float w=1.-u; return a*w*w + b*2.*u*w + c*u*u; }
vec3 bt(vec3 a, vec3 b, vec3 c, float u){ return normalize((b-a)*(1.-u) + (c-b)*u + 1e-5); }
void armC(float s, out vec3 a, out vec3 b, out vec3 c){ vec4 h = s<0. ? iArmL : iArmR; a=vec3(s*.25,.03,-.27); c=h.xyz; vec3 d=c-a; float l=length(d.xz)+1e-4; b=mix(a,c,.5)+vec3(-d.z,0.,d.x)/l*h.w*s; b.y-=.05; }
void legC(float s, out vec3 a, out vec3 b, out vec3 c){ float o=iPose.x, f=sin(uT*17.+iPose.z*3.+s)*.035*o; a=vec3(s*.17,0.,.38); c=mix(vec3(s*.13,.02,1.2), vec3(s*.56,.34+f,1.02+f), o); b=mix(vec3(s*.15,-.02,.8), vec3(s*.42,-.12,.86), o); }
void main(){
  float part=aPart.x, u=aPart.z, o=iPose.x, s=(part==2.||part==4.||part==6.)?-1.:1.; vec3 p=position, n=normal, a,b,c; vL=position; vUv2=uv;
  if(part==1.){ vec3 hc=vec3(0.,.10+.06*o,-.74); p=qr(iHead,p)+hc; n=qr(iHead,n); }
  else if(part>1.5&&part<5.5){ if(part<3.5) armC(s,a,b,c); else legC(s,a,b,c);
    vec3 t=bt(a,b,c,u), x=normalize(cross(vec3(0.,1.,.02),t)), y=cross(t,x); p=bz(a,b,c,u)+x*p.x+y*p.y+t*p.z; n=x*n.x+y*n.y+t*n.z; }
  else if(part>5.5&&part<7.5){ vec3 q,r,w; armC(s,a,b,c); legC(s,q,r,w); float v=uv.y, k=u*(1.-.20*sin(3.1416*v)); 
    vec3 A=bz(a,b,c,k*.93), B=mix(vec3(s*.27,.02,-.2), bz(q,r,w,.86), k); p=mix(A,B,v); float f=sin(3.1416*v)*sin(3.1416*min(1.,u*.8+.1));
    p.y+=o*f*(.16+.05*sin(uT*23.+iPose.z*5.+u*5.)); n=normalize(vec3(s*(.5-v)*-.9,1.,.35*(u-.5))); }
  else if(part==8.){ vec3 q,r,w; legC(-1.,a,b,c); legC(1.,q,r,w); float v=uv.y,k=u*.86*(1.-.3*sin(3.1416*v)); p=mix(bz(a,b,c,k),bz(q,r,w,k),v); p.y+=.07*o*sin(3.1416*v); n=normalize(vec3((v-.5)*.8,1.,0.)); }
  else if(part==9.){ if(iPose.w<.5) p=vec3(0.,0.,-.4); else if(u>0.){ float k=u-.01, e=sin(uT*13.-k*7.)*.26*k*(1.2-.5*k); p=vec3(.20+position.x+k*.16+e, .40+k*(.20+.10*(1.-o))+e*.5, -.34+k*(.95+.3*(1.-o))+(uv.y-.5)*.1); p.x+=(uv.y-.5)*(.24+.10*k); n=normalize(vec3(e*3.-.3,1.,.1)); } }
  #ifdef USE_INSTANCING
  mat4 M=modelMatrix*instanceMatrix;
  #else
  mat4 M=modelMatrix;
  #endif
  vec4 w=M*vec4(p,1.); vN=normalize(mat3(M)*n); if(uSquash>.5) w.y=uFlatY; vSh=iSh;
  vW=w.xyz; vP=vec3(part,aPart.y,u); vC=iCol; vC2=iCol2; vMe=iPose.w; vFace=iPose.y;
  gl_Position=projectionMatrix*viewMatrix*w;
  if(uHull>.5){ vec3 vn=mat3(viewMatrix)*vN; vec2 d=normalize(vn.xy+1e-4); gl_Position.xy+=d*uPx*mix(1.5,3.6,iPose.w)*gl_Position.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.); gl_Position.z+=.0006*gl_Position.w; }
}`;
const PERSON_F = `
uniform vec3 uSun,uLight,uShade,uRim,uSkin,uCream,uNavy; uniform float uHull,uFlat,uFlatA,uGold; uniform vec3 uFlatC,uBad; varying float vSh; uniform sampler2D uFaces;
varying vec3 vN,vW,vL,vC,vC2; varying vec2 vUv2; varying vec3 vP; varying float vMe,vFace;
float aa(float d){ float w=fwidth(d)+1e-5; return 1.-smoothstep(-w,w,d); }
void main(){
  if(uFlat>.5){ gl_FragColor=vec4(mix(uFlatC,uBad,step(.5,vSh)),uFlatA); 
    #include <colorspace_fragment>
    return; }
  if(uHull>.5){ gl_FragColor=vec4(vMe>.5?vec3(1.):mix(uNavy,vC,.25)*.7,1.);
    #include <colorspace_fragment>
    return; }
  float z=floor(vP.y+.5), gloss=.5, glow=0.; vec3 c=vC, V=normalize(cameraPosition-vW), N=normalize(vN); if(!gl_FrontFacing) N=-N;
  if(z==0.){ /* padded suit: stitched tubes, pale belt and cuffs */
    float q = vP.x<.5 ? (vL.z+.5)*5.2 : vP.z*3.6, e=abs(fract(q)-.5); c*=1.-.2*smoothstep(.36,.5,e); N=normalize(N+ (vP.x<.5?vec3(0.,0.,1.):vec3(0.))*0.);
    if(vP.x>.5) c=mix(c,vC2,aa(.80-vP.z)*aa(vP.z-.9)); else c=mix(c,vC2,aa(abs(vL.z-.34)-.045)); }
  else if(z==1.){ /* pack: cream pillow with a six petal flower in the suit colour */
    vec2 p=vec2(vL.x,vL.z-.05)*1.; float r=length(p), a=atan(p.y,p.x); c=uCream; float d=r-(.105+.045*cos(a*6.)); c=mix(c,vC,aa(d)); c=mix(c,vMe>.5?vec3(1.):uCream,aa(r-.045)); c*=1.-.22*aa(abs(length(p/vec2(.27,.32))-.9)-.03); gloss=.25; }
  else if(z==2.){ c=mix(uCream,vec3(1.,.78,.2),uGold); glow=uGold; gloss=.3; }
  else if(z==3.){ c=mix(uCream,vC2,step(.07,vL.z)); gloss=.4; }
  else if(z==7.){ c=vC2; }
  else if(z==4.){ vec3 h=normalize(vL/vec3(.50,.48,.48)); c=vC; c=mix(c,vC2,aa(abs(h.x)-.17)); 
    if(h.z>-.3){ vec2 g=vec2(abs(h.x)-.27,(h.y-.66)*1.25); float gd=length(g/vec2(1.,.95))-.20; c=mix(c,uNavy,aa(abs(h.y-.64)-.075)); c=mix(c,uCream,aa(gd-.07)); c=mix(c,mix(vec3(.16,.55,.85),vec3(.75,.95,1.),smoothstep(-.1,.16,g.y-g.x*.6)),aa(gd)); gloss=.8; }
    float f=length(vec2(h.x/.80,(h.y+.20)/.66))-1.; f=h.z>0.?f:1.; c=mix(c,uCream,aa(f-.13)); 
    if(f<.05){ vec3 k=uSkin; vec2 q=vec2(h.x/.80,(h.y+.20)/.66)*.5+.5; float id=floor(vFace+.5); vec4 t=texture2D(uFaces,(clamp(q,.01,.99)+vec2(mod(id,4.),1.-floor(id/4.)))/vec2(4.,2.)); k=mix(k,t.rgb/max(t.a,.001),t.a); c=mix(c,k,aa(f)); gloss=mix(.5,.0,aa(f)); glow=.12*aa(f); } }
  else if(z==5.){ /* petal: pale cloth, a darker heart near the body, cream hem */
    float e=vUv2.x; c=mix(vC2,vec3(1.),.10); if(vP.x<7.5) c=mix(c,vC,.75*aa(e-.34-.10*cos((vUv2.y-.5)*9.))); c=mix(c,vMe>.5?vec3(1.):uCream,aa(.90-e)); gloss=.1; }
  else if(z==6.){ c=vec3(1.,.74,.05); if(vP.z>.005){ c=mix(c,vec3(1.,.93,.45),step(.5,fract(vP.z*2.5))); c=mix(c,vec3(1.),max(step(.36,abs(vUv2.y-.5)),step(.93,vP.z))); } gloss=.1; glow=.5; }
  float d=dot(N,uSun), lit=smoothstep(-.18,.22,d), hi=smoothstep(.45,.85,d);
  if(z==5.) lit=.55+.45*lit; /* thin cloth lets the sun through */
  vec3 sh=c*mix(uShade,vec3(1.),vMe>.5?.62:.42), col=mix(sh,c*uLight*1.03,lit); col=mix(col,c*uLight*1.16+.02,hi*.6);
  col*=mix(.84,1.,smoothstep(-.8,.3,N.y));
  float nv=max(0.,dot(N,V)), rim=pow(1.-nv,2.6); col+=uRim*rim*(.14+.36*lit)*(z==5.?.35:1.);
  vec3 H=normalize(uSun+V); float sp=smoothstep(.955,.985,dot(N,H)); col=mix(col,vec3(1.),sp*gloss*.75);
  col=mix(col,c,glow); if(z==2.) col+=vec3(.5,.34,.05)*uGold;
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

/* eight faces on one 1024 x 512 sheet: 0 smile 1 cheer 2 wow 3 squeeze (covering) 4 dizzy 5 flinch 6 wink 7 calm */
function faceSheet() {
  const c = document.createElement('canvas'), S = 256; c.width = S * 4; c.height = S * 2; const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round';
  const ink = '#2B1E3F', eye = (X, Y = 118, r = 23) => { x.fillStyle = ink; x.beginPath(); x.ellipse(X, Y, r * .82, r * 1.12, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X - r * .22, Y - r * .42, r * .36, 0, 7); x.arc(X + r * .3, Y + r * .42, r * .17, 0, 7); x.fill(); };
  const line = (w, ...p) => { x.strokeStyle = ink; x.lineWidth = w; x.beginPath(); p.forEach((q, i) => x[i % 1 || i ? 'lineTo' : 'moveTo'](q[0], q[1])); x.stroke(); };
  const arc = (X, Y, r, a, b, w = 10) => { x.strokeStyle = ink; x.lineWidth = w; x.beginPath(); x.arc(X, Y, r, a, b); x.stroke(); };
  const mouth = (w, h, Y = 158) => { x.fillStyle = '#8E2440'; x.beginPath(); x.moveTo(128 - w, Y); x.quadraticCurveTo(128, Y - 6, 128 + w, Y); x.bezierCurveTo(128 + w, Y + h * 1.25, 128 - w, Y + h * 1.25, 128 - w, Y); x.fill(); x.save(); x.clip(); x.fillStyle = '#FF7D8E'; x.beginPath(); x.ellipse(128, Y + h, w * .7, h * .45, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(128 - w * .7, Y - 8, w * 1.4, 13); x.restore(); };
  const L = 78, R = 178; for (let i = 0; i < 8; i++) { x.save(); x.translate(i % 4 * S, (i / 4 | 0) * S); x.fillStyle = 'rgba(255,110,110,.5)'; for (const X of [48, 208]) { x.beginPath(); x.ellipse(X, 158, 23, 15, 0, 0, 7); x.fill(); }
    if (i === 0) { eye(L); eye(R); mouth(26, 24); } if (i === 1) { arc(L, 126, 24, 3.4, 6.02, 13); arc(R, 126, 24, 3.4, 6.02, 13); mouth(40, 42, 150); }
    if (i === 2) { eye(L, 112, 27); eye(R, 112, 27); x.fillStyle = '#8E2440'; x.beginPath(); x.ellipse(128, 176, 18, 25, 0, 0, 7); x.fill(); }
    if (i === 3) { line(13, [L - 20, 98], [L + 18, 116], [L - 20, 134]); line(13, [R + 20, 98], [R - 18, 116], [R + 20, 134]); line(11, [98, 178], [113, 167], [128, 178], [143, 167], [158, 178]); }
    if (i === 4) { for (const X of [L, R]) { x.strokeStyle = ink; x.lineWidth = 9; x.beginPath(); for (let a = 0; a < 15; a += .3) x.lineTo(X + Math.cos(a) * a * 1.9, 116 + Math.sin(a) * a * 1.9); x.stroke(); } x.fillStyle = '#8E2440'; x.beginPath(); x.ellipse(128, 176, 22, 14, .2, 0, 7); x.fill(); }
    if (i === 5) { line(13, [L - 20, 100], [L + 18, 117], [L - 20, 134]); eye(R, 116, 24); line(11, [102, 172], [114, 180], [126, 170], [138, 180], [152, 171]); x.fillStyle = '#5CC5F5'; x.beginPath(); x.moveTo(222, 62); x.quadraticCurveTo(244, 98, 222, 102); x.quadraticCurveTo(200, 98, 222, 62); x.fill(); }
    if (i === 6) { eye(L); arc(R, 126, 24, 3.4, 6.02, 13); mouth(32, 32, 154); } if (i === 7) { arc(L, 106, 21, .35, 2.8, 11); arc(R, 106, 21, .35, 2.8, 11); arc(128, 150, 20, .4, 2.74, 10); }
    x.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = false; return t;
}
function personMaterial(th, mode = 'body') { /* body | hull | shadow */
  const L = th.light, u = { uT: { value: 0 }, uHull: { value: +(mode === 'hull' || mode === 'ghostEdge') }, uPx: { value: 1 / 422 }, uFlat: { value: +(mode !== 'body' && mode !== 'hull') }, uSquash: { value: +(mode === 'shadow') }, uBad: { value: col(PAL.bad) }, uFlatY: { value: 0 }, uFlatA: { value: .7 }, uFlatC: { value: col(PAL.navy) }, uGold: { value: 0 }, uFaces: { value: null },
    uSun: { value: V3(...th.sun).normalize() }, uLight: { value: col(L) }, uShade: { value: col(th.shade) }, uRim: { value: col(th.rim) }, uSkin: { value: col(PAL.skin) }, uCream: { value: col(PAL.cream) }, uNavy: { value: col(PAL.navy) } };
  const m = new T.ShaderMaterial({ uniforms: u, vertexShader: PERSON_V, fragmentShader: PERSON_F, side: mode === 'hull' || mode === 'ghostEdge' ? T.BackSide : T.DoubleSide });
  if (mode === 'shadow') Object.assign(m, { transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }); /* stencil: overlapping limbs stay one flat tone */
  if (mode === 'ghost' || mode === 'ghostEdge') { Object.assign(m, { transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 2, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }); m.uniforms.uFlatA.value = mode === 'ghost' ? .8 : .95; m.uniforms.uFlatC.value = col(mode === 'ghost' ? '#FFEE8C' : PAL.navy); }
  return m;
}
/* the whole crowd: 2 draws (body, outline) + 1 for the shadow. Needs WebGLRenderer({stencil:true}) */
function makePeople(scene, th, max = 48, opt = {}) {
  const at = {}, mk = (n, s) => at[n] = new T.InstancedBufferAttribute(new Float32Array(max * s), s).setUsage(T.DynamicDrawUsage);
  mk('iCol', 3); mk('iCol2', 3); mk('iPose', 4); mk('iArmL', 4); mk('iArmR', 4); mk('iHead', 4); const faces = faceSheet(), im = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(T.DynamicDrawUsage);
  const mesh = (low, mode) => { const g = personGeometry({ ...opt, low }); if (mode === 'hull' || mode === 'ghostEdge') g.setIndex(g.userData.solid); for (const k in at) g.setAttribute(k, at[k]); const m = new T.InstancedMesh(g, personMaterial(th, mode), max); m.instanceMatrix = im; m.material.uniforms.uFaces.value = faces; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const body = mesh(opt.low, 'body'), hull = mesh(opt.low, 'hull'), shadow = mesh(true, 'shadow'); hull.renderOrder = -1; shadow.renderOrder = 6; shadow.visible = false;
  const sm = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(T.DynamicDrawUsage); shadow.instanceMatrix = sm; const ish = new T.InstancedBufferAttribute(new Float32Array(max), 1); shadow.geometry.setAttribute('iSh', ish);
  const gm = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(T.DynamicDrawUsage), ghosts = ['ghost', 'ghostEdge'].map((k, i) => { const m = mesh(true, k); m.instanceMatrix = gm; m.visible = false; m.renderOrder = 7 + i; return m; }); const c = new T.Color(), m4 = new T.Matrix4(), one = V3(1, 1, 1), sc = V3(1, 1, 1); let n = 0;
  return { body, hull, shadow, ghosts, begin() { n = 0; for (const g of ghosts) g.visible = false; },
    /* "this is where we would fit": the first k people again in clear yellow with a navy edge, moved by (dx,dy,dz) */
    preview(k, dx, dy, dz) { for (let i = 0; i < k; i++) { m4.fromArray(im.array, i * 16); m4.elements[12] += dx; m4.elements[13] += dy; m4.elements[14] += dz; m4.toArray(gm.array, i * 16); } gm.needsUpdate = true; for (const g of ghosts) { g.visible = k > 0; g.count = k; } },
    /* q: {pos, quat, scale, colors:[suit, wing], open, face, phase, me, armL:[x,y,z,bulge], armR, head:Quaternion} ; order matters only for the shadow, which takes the first `k` */
    add(q) { m4.compose(q.pos, q.quat, sc.copy(one).multiplyScalar(q.scale || 1)).toArray(im.array, n * 16); c.set(q.colors[0]).toArray(at.iCol.array, n * 3); c.set(q.colors[1]).toArray(at.iCol2.array, n * 3);
      at.iPose.array.set([q.open, q.face || 0, q.phase || 0, q.me ? 1 : 0], n * 4); at.iArmL.array.set(q.armL, n * 4); at.iArmR.array.set(q.armR, n * 4); q.head.toArray(at.iHead.array, n * 4); n++; },
    /* star outline at height y, moved by (dx,dz); k = first k people; bad = list of indices that will snag (red) */
    cast(k, dx, dz, y, color, alpha, bad = []) { for (let i = 0; i < k; i++) ish.array[i] = bad.includes(i) ? 1 : 0; ish.needsUpdate = true; const u = shadow.material.uniforms; for (let i = 0; i < k; i++) { m4.fromArray(im.array, i * 16); m4.elements[12] += dx; m4.elements[14] += dz; m4.toArray(sm.array, i * 16); } sm.needsUpdate = true; shadow.count = k; shadow.visible = k > 0; u.uFlatY.value = y; if (color) u.uFlatC.value.set(color); if (alpha) u.uFlatA.value = alpha; },
    end(t, cssH, gold = 0) { for (const k in at) at[k].needsUpdate = true; im.needsUpdate = true; for (const m of [body, hull]) m.count = n; for (const m of [body, hull, shadow, ...ghosts]) { m.material.uniforms.uT.value = t; m.material.uniforms.uPx.value = (m === ghosts[1] ? 3.4 : 2) / cssH; m.material.uniforms.uGold.value = gold; } } };
}
/* ------------------------------------------------ poses, all in body space */
const POSE = { open: [1.0, .14, -.82, .2], fold: [.33, .06, .55, -.1], wave: [.8, .25, -1.2, .12], wide: [1.28, .05, -.5, .1], cover: [.17, -.44, -.98, .5] };
/* name: open fold wave1 wave2 wide cover. Blend the returned numbers yourself (time constant .07 s) */
function armPose(name, side, t, open = 1) {
  let p = POSE[name]; if (!p) { if (name === 'wave2' || side > 0) { p = POSE.wave.slice(); p[0] += Math.sin(t * 9 + side) * .28; } else p = POSE.open; }
  if (name === 'open' || name === 'fold') { const k = name === 'fold' ? 0 : open; p = POSE.fold.map((a, i) => lerp(a, POSE.open[i], k)); p[1] += Math.sin(t * 21 + side * 2) * .04 * k; }
  return [p[0] * side, p[1], p[2], p[3]];
}
const q0 = new T.Quaternion(), m0 = new T.Matrix4(), v0 = V3(), v1 = V3(), v2 = V3();
function bodyQuat(hx, hy, hz, out = new T.Quaternion()) { const z = v0.set(-hx, -hy, -hz).normalize(), x = v1.set(0, 1, -.35).cross(z).normalize(); return out.setFromRotationMatrix(m0.makeBasis(x, v2.copy(z).cross(x), z)); }
/* face toward `dir` (world) with the top of the head toward `up` (world), returned in body space */
function headQuat(bodyQ, dir, up, out = new T.Quaternion()) { const z = v0.copy(dir).normalize(), x = v1.copy(up).cross(z).normalize(); return out.setFromRotationMatrix(m0.makeBasis(x, v2.copy(z).cross(x), z)).premultiply(q0.copy(bodyQ).invert()); }
const reach = (pos, quat, w) => { const p = v0.copy(w).sub(pos).applyQuaternion(q0.copy(quat).invert()); return [p.x, p.y, p.z, .1]; };
/* who holds whom. list: [{x,z}] with [0] = me. Returns [[left|null, right|null], ...] of world points {x,z}: ring neighbours hold hands, chain ends reach me, outer people hold an inner friend's boot */
function grips(list, hex = 3.0) {
  const R = list.map(p => Math.round(Math.hypot(p.x, p.z) / hex * 1.05)), out = list.map(() => [null, null]), head = list.map(p => { const l = Math.hypot(p.x, p.z); return l ? [-p.x / l, -p.z / l] : [0, -1]; });
  const side = (i, x, z) => (x * -head[i][1] + z * head[i][0]) > 0 ? 1 : 0, near = (i, j) => Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z) < hex * 1.08, boots = new Set();
  const inner = list.map((p, i) => list.map((q, j) => j).filter(j => j !== i && near(i, j) && Math.hypot(list[j].x, list[j].z) < Math.hypot(p.x, p.z) - .3));
  const take = (i, j) => { const h = head[j], p = list[i]; let best = null; for (const s of [-1, 1]) { const k = j + '_' + s, x = list[j].x - h[0] * 1.02 - h[1] * s * .56, z = list[j].z - h[1] * 1.02 + h[0] * s * .56, d = Math.hypot(x - p.x, z - p.z); if (!boots.has(k) && (!best || d < best.d)) best = { x, z, d, k }; } if (!best) return false; const s = side(i, best.x - p.x, best.z - p.z); if (out[i][s]) return false; boots.add(best.k); out[i][s] = best; return true; };
  for (let i = 1; i < list.length; i++) if (R[i] > 1) for (const j of inner[i]) if (j && take(i, j)) break;
  for (let i = 1; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (near(i, j) && Math.abs(Math.hypot(list[i].x, list[i].z) - Math.hypot(list[j].x, list[j].z)) < .8) { const a = side(i, list[j].x - list[i].x, list[j].z - list[i].z), b = side(j, list[i].x - list[j].x, list[i].z - list[j].z); if (!out[i][a] && !out[j][b]) out[i][a] = out[j][b] = { x: (list[i].x + list[j].x) / 2, z: (list[i].z + list[j].z) / 2 }; }
  const ends = []; for (let i = 1; i < list.length; i++) if (R[i] === 1 && (!out[i][0] || !out[i][1])) ends.push(i);
  for (const i of ends) { const p = list[i], s = side(0, p.x, p.z), m = out[0][s] || (out[0][s] = { x: p.x * .47, z: p.z * .47 }); out[i][out[i][0] ? 1 : 0] = m; }
  for (const s of [0, 1]) if (!out[0][s]) { let b = 0, bd = 9; for (let i = 1; i < list.length; i++) if (R[i] === 1 && side(0, list[i].x, list[i].z) === s && Math.abs(list[i].z) < bd) { bd = Math.abs(list[i].z); b = i; } if (b && bd < 1) out[0][s] = { x: list[b].x * .53, z: list[b].z * .53 }; }
  return out;
}

/* ------------------------------------------------ baked textures: a shader runs once, then it is a plain picture */
const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+37.7)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+11.3; a*=.5; } return s; }`;
function bake(R, w, h, frag, uniforms, wrap = T.ClampToEdgeWrapping, mip = true) {
  const rt = new T.WebGLRenderTarget(w, h, { wrapS: wrap, wrapT: wrap, generateMipmaps: mip, minFilter: mip ? T.LinearMipmapLinearFilter : T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, colorSpace: T.NoColorSpace }); rt.texture.anisotropy = 4;
  const m = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v;' + NOISE + frag }), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), s = new T.Scene(), old = R.getRenderTarget(); s.add(q); q.frustumCulled = false; R.setRenderTarget(rt); R.render(s, new T.Camera()); R.setRenderTarget(old); m.dispose(); q.geometry.dispose(); rt.texture.userData = { free: () => rt.dispose() }; return rt.texture;
}
const raw = h => { const c = new T.Color(); c.setStyle(h, T.LinearSRGBColorSpace); return c; }; /* keep sRGB numbers as they are: baked pictures are stored and shown in sRGB */
/* morning flower fields, 5 km square, mirrored at the edges */
function bakeFields(R, th, size = 2048) {
  return bake(R, size, size, `
uniform vec3 F[6]; uniform vec3 wood,water,path; uniform vec2 sun;
vec3 cell(vec2 q){ vec2 b=floor(q),f=fract(q); float d1=9.,d2=9.; float id=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)),c=b+o,r=o+.15+.7*h2(c)-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=h1(c+3.1);}else if(d<d2)d2=d; } return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id); }
float hill(vec2 p){ return fb(p*.16+4.); }
float river(vec2 p){ return p.x-25.-7.*sin(p.y*.16+.6)-2.2*sin(p.y*.43+2.); }
/* round tree crowns with a long morning shadow: x crown y light z shadow */
vec3 tree(vec2 p,float s){ vec3 o=vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=floor(p*s)+vec2(float(i),float(j)),k=(c+.5+.5*(h2(c)-.5))/s; float r=(.34+.3*h1(c+9.))/s; vec2 d=p-k; float m=smoothstep(r,r*.86,length(d)); float l=.5+.5*dot(d/r,sun); if(m>o.x) o.y=l; o.x=max(o.x,m); vec2 e=d+sun*r*1.1; o.z=max(o.z,smoothstep(r*1.25,r*.7,length(e))); } return o; }
void main(){ vec2 p=v*50.; float e=.35; vec2 g=vec2(hill(p+vec2(e,0.))-hill(p-vec2(e,0.)),hill(p+vec2(0.,e))-hill(p-vec2(0.,e)))/e;
  vec2 w=p+2.6*(vec2(fb(p*.13),fb(p*.13+20.))-.5)*2.; vec3 k=cell(w*vec2(.30,.42)); float a=(k.z-.5)*2.2+.5; vec2 dir=vec2(cos(a),sin(a));
  int id=int(floor(k.z*5.999)); vec3 c=F[0]; for(int i=0;i<6;i++) if(i==id) c=F[i];
  float row=dot(w,dir)*mix(3.5,6.,fract(k.z*17.)); c*=1.+.045*sin(row*6.2832); c=mix(c,F[int(mod(float(id)+2.,6.))==0?1:0],.0);
  if(id==2||id==4){ float s=smoothstep(.3,.5,abs(fract(row*.33)-.5)); c=mix(c,F[0],s*.75); }
  c=mix(c,F[3]*.93,smoothstep(.075,.03,k.y)); c*=1.-.10*smoothstep(.16,.07,k.y)*step(.05,k.y);
  float wd=smoothstep(.535,.56,fb(p*.21+31.)+.05*(fb(p*1.2)-.5)); float rv=abs(river(p)); wd*=smoothstep(2.,2.6,rv);
  vec3 t=tree(p,3.1); float scat=step(.86,h1(floor(p*3.1)+5.))*(1.-wd);
  vec3 t2=tree(p,1.15); float hedge=step(k.y,.09)*step(.45,h1(floor(w*1.4)));
  c=mix(c,wood*.92,wd); c=mix(c,wood*(.93+.18*t.y),t.x*max(wd,hedge*.9)); c*=1.-.15*t.z*(1.-t.x)*max(wd,hedge);
  float n=.5*fb(p*.9); float rw=1.05+n; c=mix(c,F[1]*1.02,smoothstep(rw+.45,rw+.2,rv)); vec3 wa=water*(1.04-.10*smoothstep(0.,rw,rw-rv)); wa+=.10*smoothstep(.62,.8,fb(vec2(p.x*1.2,p.y*5.))); c=mix(c,wa,smoothstep(rw+.06,rw-.02,rv)); c*=1.-.10*smoothstep(.12,.0,abs(rv-rw+.05));
  float rd=abs(p.y-21.-3.*sin(p.x*.2)-1.2*sin(p.x*.53)); c=mix(c,path,smoothstep(.2,.13,rd)); float r2=abs(p.x-38.-3.*sin(p.y*.17+1.)); c=mix(c,path,smoothstep(.16,.09,r2));
  /* villages: little warm roofs near the crossing */
  vec2 hv=p*1.7,hc=floor(hv); float near=smoothstep(5.5,2.,min(length(p-vec2(38.,24.)),length(p-vec2(13.,17.)))); if(h1(hc+2.)<near*.62&&rd>.35&&r2>.3&&rv>2.){ vec2 hp=fract(hv)-.5; vec2 hs=vec2(.30,.2); if(h1(hc)>.5) hs=hs.yx; vec2 sh=hp+sun*.16; c*=1.-.25*step(abs(sh.x),hs.x)*step(abs(sh.y),hs.y); if(abs(hp.x)<hs.x&&abs(hp.y)<hs.y){ float l=hs.x>hs.y?hp.y:hp.x; vec3 rf=h1(hc+7.)>.4?vec3(.94,.55,.45):vec3(.98,.93,.85); c=rf*(l>0.?1.04:.88);} }
  float s=dot(g,sun); c*=1.-clamp(s*.55,-.16,.16); c=mix(c,vec3(1.,.95,.84),clamp(-s*.35,0.,.16));
  gl_FragColor=vec4(c,1.); }`, { F: { value: th.fields.map(raw) }, wood: { value: raw(th.wood) }, water: { value: raw(th.water) }, path: { value: raw(th.path) }, sun: { value: new T.Vector2(th.sun[0], -th.sun[2]).normalize() } }, T.MirroredRepeatWrapping);
}
/* fluffy cloud field seen from above. rgb = nothing, r light, g alpha; tiles */
function bakeCloudField(R, th, size = 1024, full = false) {
  return bake(R, size, size, `uniform vec2 sun; uniform float full;
vec2 hp(vec2 c,float n){ return h2(mod(c,n)+.5); }
float puff(vec2 q,float n,float keep){ vec2 b=floor(q),f=fract(q); float m=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)),c=b+o,r=o+hp(c,n)-f; float R=.45+.5*hp(c+9.,n).x; float d=1.-dot(r,r)/(R*R); if(d>0.) m=max(m,sqrt(d)*R);} return m; }
float mask(vec2 q){ vec2 b=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hp(b,5.).x,hp(b+vec2(1,0),5.).x,f.x),mix(hp(b+vec2(0,1),5.).x,hp(b+1.,5.).x,f.x),f.y); }
float H(vec2 u){ float k=max(full,smoothstep(.60,.92,mask(u*5.))); if(k<=0.) return 0.; float a=puff(u*16.,16.,1.)*1.1, b=puff(u*34.+.3,34.,1.)*.36, c=puff(u*80.,80.,1.)*.09; return max(0.,(a+b+c)*(.55+.75*k)-(1.-k)*.95); }
void main(){ float e=1./700.; float h=H(v), a=smoothstep(.02,.22,h); vec2 g=vec2(H(v+vec2(e,0.))-H(v-vec2(e,0.)),H(v+vec2(0.,e))-H(v-vec2(0.,e))); float l=.60-dot(g,sun)*1.5+(h-.7)*.25; gl_FragColor=vec4(clamp(l,0.,1.),a,0.,1.); }`, { sun: { value: new T.Vector2(th.sun[0], -th.sun[2]).normalize() }, full: { value: +full } }, T.RepeatWrapping);
}
/* four side-view cumulus pictures, 2 x 2: r light, g alpha */
function bakeCloudSprites(R, th, size = 1024) {
  return bake(R, size, size, `uniform vec3 sun;
void main(){ vec2 q=v*2., c=floor(q), p=fract(q)*2.-1.; float s=c.x+c.y*2.; p+=.05*(vec2(fb(p*3.+s*9.),fb(p*3.+40.+s))-.5); float z=-9.; vec3 n=vec3(0.,0.,1.); float al=0.;
  for(int i=0;i<26;i++){ vec2 r=h2(vec2(float(i)*1.7+s*31.,s*7.+2.)), r2=h2(vec2(float(i)*3.1+s*13.,s*5.+71.)); float x=(r.x*2.-1.)*.68, top=.5*(1.-x*x*1.7); vec2 k=vec2(x,-.34+r.y*top*1.15); float R=(.17+.17*r2.x)*(1.-.45*abs(x)); vec2 d=p-k; float q2=R*R-dot(d,d); if(q2>0.){ float h=sqrt(q2)+(r2.y-.5)*.25; if(h>z){ z=h; n=vec3(d,sqrt(q2))/R; } al=max(al,smoothstep(0.,.10,sqrt(q2)/1.)); } }
  float w=fb(p*9.+s*3.); n=normalize(n+.55*vec3(w-.5,fb(p*9.+70.)-.5,0.)); float l=.5+.42*dot(n,sun)+.22*(p.y+.1); al*=smoothstep(-.62,-.40,p.y+.1*w); gl_FragColor=vec4(clamp(l,0.,1.),al,0.,1.); }`, { sun: { value: V3(th.sun[0] * .9, .75, .35).normalize() } });
}

/* ------------------------------------------------ world pieces */
function makeSky(scene, th) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: raw(th.sky[0]) }, b: { value: raw(th.sky[1]) }, c: { value: raw(th.sky[2]) }, sun: { value: V3(...th.sun).normalize() } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 a,b,c,sun; varying vec3 p; void main(){ vec3 d=normalize(p); float h=d.y; vec3 k=mix(c,b,smoothstep(-.01,.16,h)); k=mix(k,a,smoothstep(.1,.7,h)); for(int i=0;i<3;i++){ float q=float(i), az=atan(d.x,-d.z); float y=.045-.013*q+(.030-.006*q)*(sin(az*(7.+q*5.)+q*2.)*.5+sin(az*(17.+q*9.)+q)*.28+sin(az*41.+q*5.)*.12); k=mix(k,mix(b*vec3(.80,.86,1.02),c,.35+.2*q),smoothstep(y+.002,y-.002,h)); } k=mix(c,k,smoothstep(-.012,.03,h)*.85+.0); float s=max(0.,dot(d,sun)); k+=vec3(1.,.82,.55)*(.28*pow(s,6.)+.5*pow(s,60.)); k=mix(k,vec3(1.,.98,.9),smoothstep(.9985,.999,s)); gl_FragColor=vec4(k,1.); }' });
  const s = new T.Mesh(new T.SphereGeometry(5000, 20, 14), m); s.renderOrder = -10; s.frustumCulled = false; scene.add(s); return { mesh: s, update(cam) { s.position.copy(cam.position); } };
}
/* ground + cloud field below me. y values are world heights; the ground takes the cloud shadows from the same picture */
function makeGround(R, scene, th, size) {
  const map = bakeFields(R, th, size), cl = bakeCloudField(R, th);
  const vs = 'varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', sun2 = new T.Vector2(th.sun[0], th.sun[2]).divideScalar(th.sun[1]);
  const gu = { map: { value: map }, cl: { value: cl }, haze: { value: raw(th.haze) }, wash: { value: .2 }, far: { value: 5200 }, off: { value: new T.Vector2() }, sh: { value: new T.Vector2() }, tint: { value: raw('#8F93D0') } };
  const g = new T.Mesh(new T.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: gu, vertexShader: vs, fragmentShader: `uniform sampler2D map,cl; uniform vec3 haze,tint; uniform float wash,far; uniform vec2 off,sh; varying vec3 w;
void main(){ vec2 p=w.xz+off; vec3 c=texture2D(map,vec2(p.x,-p.y)/5000.+.5).rgb; float s=texture2D(cl,vec2(p.x+sh.x,-(p.y+sh.y))/1500.,1.5).g; c=mix(c,c*tint*1.25,s*.42); float d=distance(w,cameraPosition); c=mix(c,haze,max(wash,smoothstep(.16,1.,d/far))); gl_FragColor=vec4(c,1.); }` })); g.renderOrder = -9; g.frustumCulled = false; scene.add(g);
  const cu = { cl: { value: cl }, a: { value: raw(th.cloud[0]) }, b: { value: raw(th.cloud[1]) }, c: { value: raw(th.cloud[2]) }, haze: gu.haze, off: gu.off, far: gu.far, op: { value: .96 } };
  const c = new T.Mesh(new T.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: cu, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: vs, fragmentShader: `uniform sampler2D cl; uniform vec3 a,b,c,haze; uniform vec2 off; uniform float far,op; varying vec3 w;
void main(){ vec2 p=w.xz+off; vec2 t=texture2D(cl,vec2(p.x,-p.y)/1500.).rg; if(t.y<.01) discard; vec3 k=mix(c,b,smoothstep(.28,.55,t.x)); k=mix(k,a,smoothstep(.52,.78,t.x)); float d=distance(w,cameraPosition); k=mix(k,haze,smoothstep(.2,1.,d/far)); gl_FragColor=vec4(k,t.y*op*(1.-smoothstep(.75,1.,d/far))); }` })); c.renderOrder = -8; c.frustumCulled = false; scene.add(c);
  return { ground: g, clouds: c, set(groundY, cloudY, ox = 0, oz = 0) { g.position.y = groundY; c.position.y = cloudY; c.visible = true; gu.off.value.set(ox, oz); const h = cloudY - groundY; gu.sh.value.copy(sun2).multiplyScalar(h); }, uniforms: gu };
}
/* clouds that rush past: camera-facing pictures in one draw. items: [{x,y,z,s,k,a}] k = picture 0..3, a = opacity */
function makeCloudSprites(R, scene, th, max = 16) {
  const map = bakeCloudSprites(R, th), g = new T.PlaneGeometry(2, 2), at = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), at2 = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2); g.setAttribute('iP', at); g.setAttribute('iK', at2);
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: map }, a: { value: raw(th.cloud[0]) }, b: { value: raw(th.cloud[1]) }, c: { value: raw(th.cloud[2]) } },
    vertexShader: 'attribute vec4 iP; attribute vec2 iK; varying vec2 v; varying float al; void main(){ v=(clamp(uv,.004,.996)+vec2(mod(iK.x,2.),floor(iK.x/2.)))*.5; al=iK.y; vec4 q=viewMatrix*vec4(iP.xyz,1.); q.xy+=position.xy*iP.w; gl_Position=projectionMatrix*q; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 a,b,c; varying vec2 v; varying float al; void main(){ vec2 t=texture2D(map,v).rg; if(t.y<.01) discard; vec3 k=mix(c,b,smoothstep(.22,.52,t.x)); k=mix(k,a,smoothstep(.5,.78,t.x)); gl_FragColor=vec4(k,t.y*al); }' }), max); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  return { mesh: m, set(list) { list.slice(0, max).forEach((q, i) => { at.array.set([q.x, q.y, q.z, q.s], i * 4); at2.array.set([q.k, q.a === undefined ? 1 : q.a], i * 2); }); at.needsUpdate = at2.needsUpdate = true; m.count = Math.min(max, list.length); } };
}
/* smoke: a camera-facing ribbon from y0 to y1, thick and full at the friend, one draw for everybody */
function makeSmoke(scene, max = 32) {
  const g = new T.PlaneGeometry(1, 1, 1, 1), at = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), ac = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), aw = new T.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('iA', at); g.setAttribute('iC', ac); g.setAttribute('iW', aw);
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } }, vertexShader: 'attribute vec4 iA,iC; attribute float iW; varying vec2 v; varying vec4 c; varying float len; void main(){ float k=uv.y; vec3 p=vec3(iA.x,mix(iA.y,iA.w,k),iA.z); vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-p)); p+=r*position.x*iW*2.; v=vec2(uv.x*2.-1.,uv.y); len=abs(iA.w-iA.y); c=iC; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'uniform float uT; varying vec2 v; varying vec4 c; varying float len;' + NOISE + `void main(){ float y=v.y*len; vec2 i=vec2(0.,0.); float q=y*.55-uT*1.6, n=vn(vec2(q,3.)), m=vn(vec2(q*1.7+9.,sign(v.x)*3.+5.)), b=vn(vec2(q*3.1+v.x*.8,v.x*2.6+uT*.3)); /* one soft plume: wandering middle, lumpy edge, sun from the left */
      float wd=(.50+.34*m)*(1.-.45*v.y), x=(v.x-(n-.5)*.35*(.3+v.y))/wd; float a=smoothstep(1.,.72,abs(x)), l=smoothstep(.15,.85,.52-.34*x+.75*(b-.5)); vec3 k=mix(c.rgb*.9,mix(c.rgb,vec3(1.),.30),l); a*=c.a*(1.-.22*v.y)*smoothstep(1.6,3.8,y)*smoothstep(0.,1.2,len-y); if(a<.01) discard; gl_FragColor=vec4(k,a); }` });
  const m = new T.InstancedMesh(g, mat, max); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  return { mesh: m, set(list, t) { list.forEach((q, i) => { at.array.set([q.x, q.y0, q.z, q.y1], i * 4); const c = raw(q.color); ac.array.set([c.r, c.g, c.b, q.a || .95], i * 4); aw.array[i] = q.w || .5; }); at.needsUpdate = ac.needsUpdate = aw.needsUpdate = true; m.count = list.length; mat.uniforms.uT.value = t; } };
}
/* flat marks drawn as distance fields on one square: catch ring (far dashed, over solid, open yellow, late saw), the end ring of the smoke. Every mark has a navy edge on both sides */
function makeMark(scene, r = 4) {
  const u = { kind: { value: 0 }, c: { value: raw('#ffffff') }, navy: { value: raw(PAL.navy) }, uT: { value: 0 }, R: { value: r }, op: { value: 1 } };
  const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 p; uniform float R; void main(){ p=position.xz*R*1.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position*vec3(R*1.5,1.,R*1.5),1.); }',
    fragmentShader: `uniform float kind,uT,R,op; uniform vec3 c,navy; varying vec2 p; void main(){ float r=length(p), a=atan(p.y,p.x), d; float w=kind<.5?.13:kind<1.5?.20:kind<2.5?.42:.3; if(kind>3.5) w=.10;
      if(kind>2.5&&kind<3.5){ float t=abs(fract((a+uT*.5)/6.2832*16.)-.5)*2.; d=max(R*.84-r, r-R*(.98+.30*t)); } else d=abs(r-R)-w; if(kind<.5){ float s=abs(fract(a/6.2832*14.+uT*.1)-.5); d=max(d,(s-.3)*r*.45); }
      float e=kind<.5||kind>3.5?.10:.16, f=fwidth(r)+1e-4; float in_=smoothstep(f,-f,d), out_=smoothstep(f,-f,d-e); float halo=kind>1.5&&kind<2.5?.22*smoothstep(R,R*.2,r)*step(r,R)*.6+.12*step(r,R):0.; float al=max(out_,halo); if(al*op<.01) discard; gl_FragColor=vec4(mix(out_>halo?navy:c,c,in_),al*op); }` })); m.renderOrder = 5; scene.add(m);
  return { mesh: m, set(state, x, y, z, t = 0, scale = 1, color) { const k = { far: 0, over: 1, open: 2, late: 3, tip: 4 }[state]; u.kind.value = k; u.c.value.copy(raw(color || (k === 2 ? PAL.ok : k === 3 ? PAL.bad : '#ffffff'))); u.uT.value = t; m.position.set(x, y, z); m.scale.setScalar(scale); } };
}
/* the let-go hoop: white tube with a navy outline, so that it holds on pale clouds as well */
function makeHoop(scene, r = 3.5) {
  const g = new T.TorusGeometry(r, .19, 8, 48).rotateX(Math.PI / 2), g2 = new T.TorusGeometry(r, .27, 6, 48).rotateX(Math.PI / 2), a = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { c: { value: raw('#ffffff') } }, vertexShader: 'varying float y; void main(){ y=normal.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float y; void main(){ gl_FragColor=vec4(c*mix(vec3(.80,.83,.96),vec3(1.),smoothstep(-.3,.25,y)),1.); }' })), b = new T.Mesh(g2, new T.MeshBasicMaterial({ color: PAL.navy, side: T.BackSide })), o = new T.Group(); o.add(a, b); scene.add(o);
  return { mesh: o, color(h) { a.material.uniforms.c.value.copy(raw(h)); } };
}
/* ---- cloud sheets. hole = the sim's {x, z, R, segs:[[ax,az,bx,bz]...]} (segs relative to x,z): one small distance picture per hole, shared by the frame and the sheet */
function bakeHole(R, hole, px = 192) {
  let e = 0; const a = []; for (const g of hole.segs.slice(0, 64)) { e = Math.max(e, Math.hypot(g[0], g[1]), Math.hypot(g[2], g[3])); a.push(new T.Vector4(...g)); } const n = a.length, E = e + hole.R + 7; while (a.length < 64) a.push(new T.Vector4());
  const t = bake(R, px, px, `uniform vec4 S[64]; uniform float n,rad,E; void main(){ vec2 p=(v*2.-1.)*E; float d=1e5; for(int i=0;i<64;i++){ if(float(i)>=n) break; vec2 a=S[i].xy,b=S[i].zw-a,q=p-a; d=min(d,length(q-b*clamp(dot(q,b)/max(dot(b,b),1e-5),0.,1.))); } gl_FragColor=vec4(clamp((d-rad)/16.+.5,0.,1.),0.,0.,1.); }`, { S: { value: a }, n: { value: n }, rad: { value: hole.R }, E: { value: E } }, T.ClampToEdgeWrapping, false); t.userData.E = E; return t;
}
/* the real-size outline 45 m below me, and a soft light curtain down to the real hole. draw order: under the shadow */
function makeFrame(scene, tex, dark) {
  const N = 7, g = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), at = new T.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5, 6]), 1), E = tex.userData.E; g.setAttribute('iI', at);
  const u = { map: { value: tex }, E: { value: E }, drop: { value: 0 }, op: { value: 1 }, c: { value: raw('#FFFFFF') }, navy: { value: raw(PAL.navy) }, glow: { value: raw(dark ? '#9FE6FF' : '#FFF2B8') } };
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'attribute float iI; uniform float E,drop; varying vec2 p; varying float k; void main(){ k=iI/6.; p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*E,-drop*k,position.z*E,1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 c,navy,glow; uniform float op; varying vec2 p; varying float k; void main(){ float d=(texture2D(map,p*.5+.5).r-.5)*16.; float f=fwidth(d)+1e-4, a; vec3 o;
      if(k<.01){ float b=abs(d)-.30, e=b-.30; a=smoothstep(f,-f,e); o=mix(navy,c,smoothstep(f,-f,b)); a=max(a,.10*step(d,0.)); if(a<.11) o=glow; } else { a=smoothstep(.55+f,.1,abs(d))*.26*(1.-k*.55); o=glow; } a*=op; if(a<.01) discard; gl_FragColor=vec4(o,a); }` }), N);
  const I = new T.Matrix4(); for (let i = 0; i < N; i++) m.setMatrixAt(i, I); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
  return { mesh: m, set(x, y, z, drop, op = 1) { m.position.set(x, y, z); m.visible = op > .01; u.drop.value = Math.max(0, drop); u.op.value = op; m.count = drop > 1 ? N : 1; } };
}
/* a thick sheet: lumpy top, dark underside, round puffs as the wall of each hole. 3 draws. `full` = bakeCloudField(R, th, 1024, true), shared by all sheets */
function makeCloudDeck(scene, th, full, holes, texs, rnd) {
  const G = new T.Group(), u = { full: { value: full }, op: { value: 1 }, a: { value: raw(th.cloud[0]) }, b: { value: raw(th.cloud[1]) }, c: { value: raw(th.cloud[2]) }, seed: { value: new T.Vector2(rnd() * 9, rnd() * 9) }, low: { value: 0 } }; for (let i = 0; i < 2; i++) { const h = holes[i]; u['h' + i] = { value: h ? texs[i] : texs[0] }; u['q' + i] = { value: h ? new T.Vector4(h.x, h.z, texs[i].userData.E, 1) : new T.Vector4(0, 0, 1, 0) }; }
  const fs = `uniform sampler2D full,h0,h1; uniform vec4 q0,q1; uniform vec3 a,b,c; uniform float op,low; uniform vec2 seed; varying vec2 p;
float sd(sampler2D t,vec4 q){ vec2 k=(p-q.xy)/q.z; if(q.w<.5||max(abs(k.x),abs(k.y))>.99) return 8.; return (texture2D(t,k*.5+.5).r-.5)*16.; }
void main(){ float d=min(sd(h0,q0),sd(h1,q1)); vec4 t=texture2D(full,vec2(p.x,-p.y)/170.+seed); if(d<.15+.5*t.r*low) discard; float r=length(p)+t.r*26.; float al=smoothstep(128.,112.,r)*op; if(al<.01) discard;
  float l=t.r; if(low<.5){ l=mix(l,.95,smoothstep(3.2,.4,d)*.8); } else l=.18+.15*t.r; vec3 k=mix(c,b,smoothstep(.25,.52,l)); k=mix(k,a,smoothstep(.5,.78,l)); gl_FragColor=vec4(k,al); }`;
  const plane = low => { const m = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...u, low: { value: low } }, transparent: true, side: T.DoubleSide, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: fs })); m.position.y = low ? -6 : 0; m.renderOrder = low ? 0 : 2; m.frustumCulled = false; G.add(m); return m; }; plane(1); plane(0);
  const sdf = (h, x, z) => { let d = 1e9; for (const g of h.segs) { const bx = g[2] - g[0], bz = g[3] - g[1], px = x - h.x - g[0], pz = z - h.z - g[1], t = Math.max(0, Math.min(1, (px * bx + pz * bz) / Math.max(1e-6, bx * bx + bz * bz))); d = Math.min(d, Math.hypot(px - bx * t, pz - bz * t)); } return d - h.R; }, all = (x, z) => Math.min(...holes.map(h => sdf(h, x, z)));
  const list = []; holes.forEach((h, i) => { const E = texs[i].userData.E, pts = []; for (let n = 0; n < 5000 && pts.length < 48; n++) { const x = h.x + (rnd() * 2 - 1) * E, z = h.z + (rnd() * 2 - 1) * E, d = all(x, z), r = 1.5 + rnd() * .9; if (Math.abs(d - r) < .25 && pts.every(q => Math.hypot(q[0] - x, q[1] - z) > r * .95)) pts.push([x, z, r]); } for (const [x, z, r] of pts) { list.push([x, -.9 - rnd() * .5, z, r]); list.push([x, -3.6 - rnd(), z, r * 1.02]); } });
  const wall = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.ShaderMaterial({ uniforms: { ...u, sun: { value: V3(...th.sun).normalize() } }, transparent: true, vertexShader: 'varying vec3 n; varying float y; void main(){ n=normal; vec4 w=instanceMatrix*vec4(position,1.); y=w.y; gl_Position=projectionMatrix*modelViewMatrix*w; }', fragmentShader: 'uniform vec3 a,b,c,sun; uniform float op; varying vec3 n; varying float y; void main(){ float l=.52+.42*dot(normalize(n),sun)+.05*y; vec3 k=mix(c,b,smoothstep(.1,.45,l)); k=mix(k,a,smoothstep(.45,.75,l)); gl_FragColor=vec4(k,op); }' }), Math.max(1, list.length)), I = new T.Matrix4(); list.forEach(([x, y, z, r], i) => wall.setMatrixAt(i, I.makeScale(r, r * .95, r).setPosition(x, y, z))); wall.count = list.length; wall.frustumCulled = false; wall.renderOrder = 1; G.add(wall); scene.add(G);
  return { mesh: G, fade(a) { u.op.value = a; G.visible = a > .01; }, free() { scene.remove(G); G.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); } };
}
/* small signs that always face the lens: kind 0 red cross (will snag), 1 yellow dot (the hand that will hold). One draw */
function makeBadges(scene, max = 32) {
  const g = new T.PlaneGeometry(2, 2), at = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), k = new T.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('iP', at); g.setAttribute('iK', k);
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { navy: { value: raw(PAL.navy) }, bad: { value: raw(PAL.bad) }, ok: { value: raw(PAL.ok) } }, vertexShader: 'attribute vec4 iP; attribute float iK; varying vec2 p; varying float kd; void main(){ p=position.xy; kd=iK; vec4 q=viewMatrix*vec4(iP.xyz,1.); q.xy+=p*iP.w; gl_Position=projectionMatrix*q; }',
    fragmentShader: 'uniform vec3 navy,bad,ok; varying vec2 p; varying float kd; void main(){ float d; if(kd<.5){ vec2 q=abs(p); float m=(q.x+q.y)*.5; d=length(q-min(m,.52))-.17; } else d=length(p)-.55; float f=fwidth(d)+1e-4, a=smoothstep(f,-f,d-.28); vec3 c=mix(navy,vec3(1.),smoothstep(f,-f,d-.15)); c=mix(c,kd<.5?bad:ok,smoothstep(f,-f,d)); if(a<.01) discard; gl_FragColor=vec4(c,a); }' }), max); m.frustumCulled = false; m.renderOrder = 9; m.count = 0; scene.add(m);
  return { mesh: m, set(list) { list.slice(0, max).forEach((q, i) => { at.array.set([q.x, q.y, q.z, q.s || .7], i * 4); k.array[i] = q.k || 0; }); at.needsUpdate = k.needsUpdate = true; m.count = Math.min(max, list.length); } };
}
/* the 96 px picture of the next hole. dots: [{x,z,k}] in hole space, k: 0 fits (cream) 1 snags (red cross) 2 would join (yellow, navy edge) */
function drawShape(cv, hole, dots, css = 96) {
  const d = Math.min(3, window.devicePixelRatio || 1); cv.width = cv.height = css * d; const x = cv.getContext('2d'); let e = 0; for (const g of hole.segs) e = Math.max(e, Math.hypot(g[0], g[1]), Math.hypot(g[2], g[3])); for (const q of dots) e = Math.max(e, Math.hypot(q.x, q.z) - hole.R + 1); const k = (css / 2 - 9) / (e + hole.R); x.scale(d, d);
  x.fillStyle = PAL.cream; x.strokeStyle = PAL.navy; x.lineWidth = 3; x.beginPath(); x.roundRect(1.5, 1.5, css - 3, css - 3, 20); x.fill(); x.stroke(); x.translate(css / 2, css / 2); x.lineCap = x.lineJoin = 'round';
  const path = (w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (const g of hole.segs) { x.moveTo(g[0] * k, g[1] * k); x.lineTo(g[2] * k + .01, g[3] * k); } x.stroke(); }; path(hole.R * 2 * k + 5, PAL.navy); path(hole.R * 2 * k, '#4D66C4');
  const r = Math.max(3.2, 1.05 * k); for (const q of dots) { const X = q.x * k, Y = q.z * k; if (q.k === 1) { for (const [w, c] of [[6, '#fff'], [3.4, PAL.bad]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(X - r, Y - r); x.lineTo(X + r, Y + r); x.moveTo(X + r, Y - r); x.lineTo(X - r, Y + r); x.stroke(); } } else { x.beginPath(); x.arc(X, Y, r, 0, 7); x.fillStyle = q.k ? PAL.ok : '#fff'; x.fill(); if (q.k) { x.strokeStyle = PAL.navy; x.lineWidth = 2; x.stroke(); } } }
}
window.SKYLOOK = { PAL, THEMES, POSE, personGeometry, personMaterial, faceSheet, makePeople, armPose, bodyQuat, headQuat, reach, grips, bakeFields, bakeCloudField, bakeCloudSprites, makeSky, makeGround, makeCloudSprites, makeSmoke, makeMark, makeHoop, bakeHole, makeFrame, makeCloudDeck, makeBadges, drawShape };
})();
