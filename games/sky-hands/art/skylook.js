/* Sky Hands look kit. Needs window.THREE (r170). No images, no fonts, no network: everything is geometry, shaders and two small canvases.
   Body space: head toward -z, belly toward -y, 2.4 m long, feet at +z. 1 unit = 1 m. See STYLE.md. */
(function () {
'use strict';
const T = window.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
const col = h => new T.Color(h), lerp = (a, b, k) => a + (b - a) * k;

const PAL = {
  navy: '#1E2A5A', ok: '#FFD21F', bad: '#F0322B', zap: '#37C8FF', skin: '#FFD3AE', cream: '#FFF6E2',
  me: ['#FFB60A', '#FFE573'],
  octopus: ['#FF6F61', '#FFC2B0'],
  friends: [['#EE3B3B', '#FF8E7E'], ['#0B8F8C', '#5FD6C6'], ['#7440D0', '#B694FF'], ['#F2680F', '#FFB45C'], ['#1F5FE0', '#7DB6FF'], ['#DE2F88', '#FF97C4']],
};
/* one record per jump. sun = direction toward the light */
const THEMES = {
  morning: { ground: 'fields', hole: '#4FA58C', edge: '#5A64B8', sun: [-.62, .62, -.38], light: '#FFF0D2', shade: '#8E7BC8', sky: ['#4E9BE6', '#A9DCF5', '#FFE3C2'], haze: '#FBE6D2', rim: '#FFF3DA',
    fields: ['#C9DDA0', '#F0DD9A', '#F2B9AE', '#B5D3A0', '#D9C4E4', '#E3E2A6'], wood: '#98C6A4', water: '#9FDCE8', path: '#FFF3DA', cloud: ['#FFFFFF', '#FFE9D6', '#B9C2EA'] },
  noon: { ground: 'sea', hole: '#2FA9C4', edge: '#3C7CC4', sun: [-.35, .86, -.3], light: '#FFFDF2', shade: '#7E8FD0', sky: ['#1F7FE0', '#7CCBF7', '#DDF6FA'], haze: '#B4E4EC', rim: '#F2FFFF',
    fields: ['#8FDDE0', '#7CCFE0', '#A9E8DD', '#FFF0C4', '#A8D59A', '#98E0E4'], wood: '#8CC79B', water: '#8AD8E4', path: '#FFFFFF', cloud: ['#FFFFFF', '#EAF6FF', '#A9C4EE'] },
  peaks: { ground: 'peaks', calm: .12, hole: '#2F62C8', edge: '#3E4FB0', sun: [-.7, .55, -.2], light: '#FFF7E8', shade: '#8A93DA', sky: ['#2F7FE6', '#8CCBF8', '#FFF1DC'], haze: '#CFE2F8', rim: '#FFFFFF',
    fields: ['#F6FAFF', '#B4C4EE', '#93B7E6', '#A9D3C6', '#DCE8FA', '#9FC3EA'], wood: '#8FBFB4', water: '#8ED2EE', path: '#F6FAFF', cloud: ['#FFFFFF', '#EDF0FF', '#9FB2EC'] },
  sunset: { ground: 'valley', calm: .34, hole: '#FFB070', edge: '#3A2A6E', sun: [-.62, .58, -.50], light: '#FFE6C0', shade: '#7A5FB8', sky: ['#4A4FA6', '#E2789A', '#FFC07A'], haze: '#D98A94', rim: '#FFD9A0',
    fields: ['#A88AA8', '#9980A2', '#B792A6', '#8A769E', '#BE9CA8', '#A086A4'], wood: '#7A6A98', water: '#F2A583', path: '#D9A9A8', cloud: ['#F2B8B2', '#CE8FB0', '#7A5CA6'], lamp: '#FFC070', lit: 0, dark: 1 },
  storm: { ground: 'storm', hole: '#CFE8FF', edge: '#1D2A44', sun: [.55, .7, -.45], light: '#F1F4FF', shade: '#56698F', sky: ['#1E2C44', '#3F5670', '#C9C79A'], haze: '#4A6078', rim: '#D6F4FF',
    fields: ['#3E5467', '#465D6C', '#3A4E62', '#4B6270', '#41586C', '#3C5266'], wood: '#2F4456', water: '#8FB2C4', path: '#5C7480', cloud: ['#AEBDCB', '#7B8EA3', '#3F5069'], lamp: '#E9F6FF', lit: 0, dark: 1 },
  night: { ground: 'city', hole: '#FFB65C', edge: '#150F3C', sun: [-.5, .7, .4], light: '#FFF0DC', shade: '#5A4AA0', sky: ['#0B0D38', '#2A1F66', '#B2507E'], haze: '#3B2A6E', rim: '#FFC98A',
    fields: ['#1B1F55', '#232764', '#191C4C', '#2A2B6C', '#1F245E', '#26306E'], wood: '#173A54', water: '#2B3F92', path: '#FFC46B', cloud: ['#8A7CCB', '#574C9E', '#231E5E'], lamp: '#FFC46B', lit: .45, dark: 1 },
};
const JUMPS = ['morning', 'noon', 'sunset', 'peaks', 'storm', 'night']; /* THEMES[JUMPS[n - 1]] */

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
  const oct = kind === 'octopus'; if (!oct) lathe(nb, (lo ? [[.56, .02, .02], [.46, .30, .27], [.1, .41, .35], [-.3, .27, .25], [-.46, .05, .05]] : [[.57, .01, .01], [.54, .19, .18], [.41, .34, .30], [.16, .41, .35], [-.1, .38, .33], [-.3, .30, .27], [-.42, .17, .16], [-.47, .05, .05]]), 0, 0);
  else ball(lo ? 7 : 10, lo ? 4 : 6, [0, 0, .02], [.34, .28, .42], 0, 0);
  /* parachute pack, a soft pillow */
  ball(lo ? 6 : 9, lo ? 3 : 5, [0, .32, .05], [.27, .15, .32], 0, 1);
  /* head: centre at the origin of the head frame, face toward +z, up +y */
  ball(lo ? 9 : 14, lo ? 6 : 9, [0, oct ? .06 : 0, 0], oct ? [.60, .62, .58] : [.50, .48, .48], 1, 4);
  if (kind === 'dog') { for (const s of [-1, 1]) ball(6, 5, [s * .58, -.05, .02], [.16, .42, .24], 1, 7); ball(lo ? 6 : 8, lo ? 3 : 4, [0, -.17, .46], [.19, .14, .15], 1, 8); ball(5, 3, [0, -.10, .59], [.075, .055, .05], 1, 10); ball(6, 4, [0, .34, .50], [.15, .14, .15], 16, 8); }
  else if (!lo && !oct) for (const s of [-1, 1]) ball(7, 4, [s * .47, -.03, 0], [.10, .17, .17], 1, 7);
  /* octopus: two long arms that hold hands and six legs, all tapering */
  if (oct) { const pr = lo ? [[0, .16, .15], [.5, .12, .11], [1, .06, .06]] : [[0, .16, .15], [.25, .145, .135], [.5, .12, .11], [.75, .095, .09], [1, .07, .07]]; for (const q of [2, 3, 10, 11, 12, 13, 14, 15]) { lathe(lo ? 4 : 6, pr, q, 9, true); ball(5, 3, [0, 0, 0], [.095, .09, .10], q, 8, 1); } }
  if (!oct) for (const s of [0, 1]) {
    lathe(nl, lo ? [[0, .17, .17], [.5, .175, .175], [.93, .15, .15]] : [[0, .17, .17], [.25, .19, .185], [.5, .175, .17], [.78, .175, .17], [.95, .13, .13]], 2 + s, 0, true);
    ball(lo ? 5 : 8, lo ? 3 : 4, [0, 0, .06], [.20, .165, .21], 2 + s, 2, 1);
    lathe(nl, lo ? [[0, .2, .2], [.5, .2, .2], [.95, .16, .16]] : [[0, .21, .21], [.28, .235, .225], [.55, .215, .21], [.82, .20, .195], [.98, .16, .16]], 4 + s, 0, true);
    ball(lo ? 5 : 8, lo ? 3 : 4, [0, -.03, .05], [.205, .25, .22], 4 + s, 3, 1);
    grid(lo ? 2 : 6, lo ? 2 : 4, (u, v) => [[0, 0, 0], [0, 1, 0], [u, v], [6 + s, 5, u]], false);
  }
  if (!oct) grid(lo ? 2 : 4, lo ? 2 : 4, (u, v) => [[0, 0, 0], [0, 1, 0], [u, v], [8, 5, u]], false);
  if (!lo && kind === 'person') { /* scarf collar and two tails; only drawn for "me" (iPose.w) */
    grid(9, 3, (s, v) => { const a = s * 6.2832, b = v * 6.2832, r = .33 + .11 * Math.cos(b); return [[Math.cos(a) * r, Math.sin(a) * r * .95, -.40 + .11 * Math.sin(b)], [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)], [s, v], [9, 6, 0]]; }, false);
    grid(7, 1, (u, v) => [[.05, 0, 0], [0, 1, 0], [u, v], [9, 6, .01 + u]], false); }
  const fix = L => { const q = i => V3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2] + A[i * 3 + 2] * ((A[i * 3] > 1 && A[i * 3] < 6) || (A[i * 3] > 9 && A[i * 3] < 16) ? 1 : 0)); /* make every triangle face outward */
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
void octC(float i, out vec3 a, out vec3 b, out vec3 c){ float o=iPose.x, g=mix(-1.95,1.95,i/5.), f=sin(uT*7.+iPose.z*3.+i*1.7), e=mod(i,2.)*2.-1.; vec3 d=vec3(sin(g),0.,cos(g)); a=vec3(d.x*.2,-.02,.1+d.z*.2);
  c=mix(vec3(d.x*.22,.10*e,1.35+.1*f), d*1.12+vec3(.16*f,.12+.10*f,.22), o); b=mix(vec3(d.x*.34,0.,.75), d*.72+vec3(d.z*.34*e,-.12,.1-d.x*.34*e), o); }
void main(){
  float part=aPart.x, u=aPart.z, o=iPose.x, s=(part==2.||part==4.||part==6.)?-1.:1.; vec3 p=position, n=normal, a,b,c; vL=position; vUv2=uv;
  if(part==1.){ vec3 hc=vec3(0.,.10+.06*o,-.74); p=qr(iHead,p)+hc; n=qr(iHead,n); }
  else if((part>1.5&&part<5.5)||(part>9.5&&part<15.5)){ if(part>9.) octC(part-10.,a,b,c); else if(part<3.5) armC(s,a,b,c); else legC(s,a,b,c);
    vec3 t=bt(a,b,c,u), x=normalize(cross(vec3(0.,1.,.02),t)), y=cross(t,x); p=bz(a,b,c,u)+x*p.x+y*p.y+t*p.z; n=x*n.x+y*n.y+t*n.z; }
  else if(part>5.5&&part<7.5){ vec3 q,r,w; armC(s,a,b,c); legC(s,q,r,w); float v=uv.y, k=u*(1.-.20*sin(3.1416*v)); 
    vec3 A=bz(a,b,c,k*.93), B=mix(vec3(s*.27,.02,-.2), bz(q,r,w,.86), k); p=mix(A,B,v); float f=sin(3.1416*v)*sin(3.1416*min(1.,u*.8+.1));
    p.y+=o*f*(.16+.05*sin(uT*23.+iPose.z*5.+u*5.)); n=normalize(vec3(s*(.5-v)*-.9,1.,.35*(u-.5))); }
  else if(part==8.){ vec3 q,r,w; legC(-1.,a,b,c); legC(1.,q,r,w); float v=uv.y,k=u*.86*(1.-.3*sin(3.1416*v)); p=mix(bz(a,b,c,k),bz(q,r,w,k),v); p.y+=.07*o*sin(3.1416*v); n=normalize(vec3((v-.5)*.8,1.,0.)); }
  else if(part==9.){ if(iPose.w<.5) p=vec3(0.,0.,-.4); else if(u>0.){ float k=u-.01, e=sin(uT*13.-k*7.)*.26*k*(1.2-.5*k); p=vec3(.20+position.x+k*.16+e, .40+k*(.20+.10*(1.-o))+e*.5, -.34+k*(.95+.3*(1.-o))+(uv.y-.5)*.1); p.x+=(uv.y-.5)*(.24+.10*k); n=normalize(vec3(e*3.-.3,1.,.1)); } }
  else if(part==16.){ p.x+=sin(uT*15.+iPose.z)*.07; }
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
uniform vec3 uSun,uLight,uShade,uRim,uSkin,uCream,uNavy; uniform float uHull,uFlat,uFlatA,uGold,uEdge; uniform vec3 uFlatC,uBad; varying float vSh; uniform sampler2D uFaces;
varying vec3 vN,vW,vL,vC,vC2; varying vec2 vUv2; varying vec3 vP; varying float vMe,vFace;
float aa(float d){ float w=fwidth(d)+1e-5; return 1.-smoothstep(-w,w,d); }
void main(){
  if(uFlat>.5){ gl_FragColor=vec4(mix(uFlatC,uBad,step(.5,vSh)),uFlatA*(vSh>.2&&vSh<.45?.26:1.)); 
    #include <colorspace_fragment>
    return; }
  if(uHull>.5){ gl_FragColor=vec4(vMe>.5?vec3(1.):mix(mix(uNavy,vC,.25)*.7,mix(vC2,vec3(1.),.45),uEdge),1.);
    #include <colorspace_fragment>
    return; }
  float z=floor(vP.y+.5), gloss=.5, glow=0.; vec3 c=vC, V=normalize(cameraPosition-vW), N=normalize(vN); if(!gl_FrontFacing) N=-N;
  if(z==0.){ /* padded suit: stitched tubes, pale belt and cuffs */
    float q = vP.x<.5 ? (vL.z+.5)*5.2 : vP.z*3.6, e=abs(fract(q)-.5); c*=1.-.2*smoothstep(.36,.5,e); N=normalize(N+ (vP.x<.5?vec3(0.,0.,1.):vec3(0.))*0.);
    if(vP.x>.5&&vP.x<6.) c=mix(c,vC2,aa(.80-vP.z)*aa(vP.z-.9)); else c=mix(c,vC2,aa(abs(vL.z-.34)-.045)); }
  else if(z==1.){ /* pack: cream pillow with a six petal flower in the suit colour */
    vec2 p=vec2(vL.x,vL.z-.05)*1.; float r=length(p), a=atan(p.y,p.x); c=uCream; float d=r-(.105+.045*cos(a*6.)); c=mix(c,vC,aa(d)); c=mix(c,vMe>.5?vec3(1.):uCream,aa(r-.045)); c*=1.-.22*aa(abs(length(p/vec2(.27,.32))-.9)-.03); gloss=.25; }
  else if(z==2.){ c=mix(uCream,vec3(1.,.78,.2),uGold); glow=uGold; gloss=.3; }
  else if(z==3.){ c=mix(uCream,vC2,step(.07,vL.z)); gloss=.4; }
  else if(z==7.){ c=vC2; } else if(z==8.){ c=uCream; gloss=.2; } else if(z==10.){ c=uNavy; gloss=1.; }
  else if(z==9.){ c=mix(c,vC2,smoothstep(.25,1.,vP.z)*.85); } /* octopus leg: bands */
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
  const L = th.light, u = { uT: { value: 0 }, uHull: { value: +(mode === 'hull' || mode === 'ghostEdge') }, uPx: { value: 1 / 422 }, uFlat: { value: +(mode !== 'body' && mode !== 'hull') }, uSquash: { value: +(mode === 'shadow') }, uBad: { value: col(PAL.bad) }, uFlatY: { value: 0 }, uFlatA: { value: .7 }, uFlatC: { value: col(th.dark ? '#DCE6FF' : PAL.navy) }, uGold: { value: 0 }, uEdge: { value: th.dark ? 1 : 0 }, uFaces: { value: null },
    uSun: { value: V3(...th.sun).normalize() }, uLight: { value: col(L) }, uShade: { value: col(th.shade) }, uRim: { value: col(th.rim) }, uSkin: { value: col(PAL.skin) }, uCream: { value: col(PAL.cream) }, uNavy: { value: col(PAL.navy) } };
  const m = new T.ShaderMaterial({ uniforms: u, vertexShader: PERSON_V, fragmentShader: PERSON_F, side: mode === 'hull' || mode === 'ghostEdge' ? T.BackSide : T.DoubleSide });
  if (mode === 'shadow') Object.assign(m, { transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }); /* stencil: overlapping limbs stay one flat tone */
  if (mode === 'ghost' || mode === 'ghostEdge') { Object.assign(m, { transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 2, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }); m.uniforms.uFlatA.value = mode === 'ghost' ? .8 : .95; m.uniforms.uFlatC.value = col(mode === 'ghost' ? '#FFEE8C' : PAL.navy); }
  return m;
}
/* the whole crowd: 2 draws (body, outline) + 1 for the shadow. Needs WebGLRenderer({stencil:true}) */
function makePeople(scene, th, max = 48, opt = {}) {
  const at = {}, mk = (n, s) => at[n] = new T.InstancedBufferAttribute(new Float32Array(max * s), s).setUsage(T.DynamicDrawUsage);
  mk('iCol', 3); mk('iCol2', 3); mk('iPose', 4); mk('iArmL', 4); mk('iArmR', 4); mk('iHead', 4); const faces = makePeople.faces || (makePeople.faces = faceSheet()), im = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(T.DynamicDrawUsage);
  const mesh = (low, mode) => { const g = personGeometry({ ...opt, low }); if (mode === 'hull' || mode === 'ghostEdge') g.setIndex(g.userData.solid); for (const k in at) g.setAttribute(k, at[k]); const m = new T.InstancedMesh(g, personMaterial(th, mode), max); m.instanceMatrix = im; m.material.uniforms.uFaces.value = faces; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const body = mesh(opt.low, 'body'), hull = mesh(opt.low, 'hull'), shadow = mesh(true, 'shadow'); hull.renderOrder = -1; shadow.renderOrder = 6; shadow.visible = false;
  const sm = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(T.DynamicDrawUsage); shadow.instanceMatrix = sm; const ish = new T.InstancedBufferAttribute(new Float32Array(max), 1); shadow.geometry.setAttribute('iSh', ish);
  const gm = new T.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(T.DynamicDrawUsage), ghosts = ['ghost', 'ghostEdge'].map((k, i) => { const m = mesh(true, k); m.instanceMatrix = gm; m.visible = false; m.renderOrder = 7 + i; return m; }); const c = new T.Color(), m4 = new T.Matrix4(), one = V3(1, 1, 1), sc = V3(1, 1, 1); let n = 0;
  return { body, hull, shadow, ghosts, begin() { n = 0; for (const g of ghosts) g.visible = false; },
    /* "this is where we would fit": the first k people again in clear yellow with a navy edge, moved by (dx,dy,dz) */
    preview(k, dx, dy, dz) { for (let i = 0; i < k; i++) { m4.fromArray(im.array, i * 16); m4.elements[12] += dx; m4.elements[13] += dy; m4.elements[14] += dz; m4.toArray(gm.array, i * 16); } gm.needsUpdate = true; for (const g of ghosts) { g.visible = k > 0; g.count = k; } },
    /* q: {pos, quat, scale, stretch:Vector3, colors:[suit, wing], open, face, phase, me, armL:[x,y,z,bulge], armR, head:Quaternion} ; order matters only for the shadow, which takes the first `k` */
    add(q) { m4.compose(q.pos, q.quat, sc.copy(one).multiplyScalar(q.scale || 1).multiply(q.stretch || one)).toArray(im.array, n * 16); c.set(q.colors[0]).toArray(at.iCol.array, n * 3); c.set(q.colors[1]).toArray(at.iCol2.array, n * 3);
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
  const take = (i, j) => { const h = head[j], p = list[i]; let best = null; for (const s of [-1, 1]) { const k = j + '_' + s, x = list[j].x - h[0] * 1.02 - h[1] * s * .56, z = list[j].z - h[1] * 1.02 + h[0] * s * .56, d = Math.hypot(x - p.x, z - p.z); if (!boots.has(k) && (!best || d < best.d)) best = { x, z, d, k, j, s }; } if (!best) return false; const s = side(i, best.x - p.x, best.z - p.z); if (out[i][s]) return false; boots.add(best.k); out[i][s] = best; return true; };
  for (let i = 1; i < list.length; i++) if (R[i] > 1) for (const j of inner[i]) if (j && take(i, j)) break;
  for (let i = 1; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (near(i, j) && Math.abs(Math.hypot(list[i].x, list[i].z) - Math.hypot(list[j].x, list[j].z)) < .8) { const a = side(i, list[j].x - list[i].x, list[j].z - list[i].z), b = side(j, list[i].x - list[j].x, list[i].z - list[j].z); if (!out[i][a] && !out[j][b]) out[i][a] = out[j][b] = { x: (list[i].x + list[j].x) / 2, z: (list[i].z + list[j].z) / 2 }; }
  const ends = []; for (let i = 1; i < list.length; i++) if (R[i] === 1 && (!out[i][0] || !out[i][1])) ends.push(i);
  const hold = (i, j) => { const a = Math.hypot(list[j].x - list[i].x, list[j].z - list[i].z); return { x: list[j].x + (list[i].x - list[j].x) / a * .5, z: list[j].z + (list[i].z - list[j].z) / a * .5, body: j }; }; /* a hand on the other one's side */
  for (const i of ends) { const p = list[i], s = side(0, p.x, p.z); let m = out[0][s] || (out[0][s] = { x: p.x * .47, z: p.z * .47 }); if (Math.hypot(m.x - p.x, m.z - p.z) > 2.1) m = hold(i, 0); out[i][out[i][0] ? 1 : 0] = m; }
  for (const s of [0, 1]) if (!out[0][s]) { let b = 0, bd = 9; for (let i = 1; i < list.length; i++) if (R[i] === 1 && side(0, list[i].x, list[i].z) === s && Math.abs(list[i].z) < bd) { bd = Math.abs(list[i].z); b = i; } if (b && bd < 1) out[0][s] = { x: list[b].x * .53, z: list[b].z * .53 }; }
  /* nobody floats beside the star: every part that hangs on no hand yet takes hold of a neighbour of the rest */
  for (let n = 0; n < list.length; n++) {
    const up = list.map((_, i) => i), f = i => up[i] === i ? i : f(up[i]); out.forEach((g, i) => g.forEach(h => { if (!h) return; if (h.j !== undefined) up[f(i)] = f(h.j); else if (h.body !== undefined) up[f(i)] = f(h.body); else for (let j = 0; j < list.length; j++) if (j !== i && out[j].includes(h)) up[f(i)] = f(j); }));
    let b = null; for (let i = 0; i < list.length; i++) if (f(i) !== f(0)) for (let j = 0; j < list.length; j++) if (f(j) === f(0) && near(i, j)) for (const [p, q] of [[i, j], [j, i]]) { const s = side(p, list[q].x - list[p].x, list[q].z - list[p].z), o = out[p][s], cost = !o ? 0 : !out[p][1 - s] ? 1 : 2 + (o.j !== undefined || o.body !== undefined ? 1 : 0); if (!b || cost < b.cost) b = { cost, p, q, s: cost === 1 ? 1 - s : s }; }
    if (!b) break; if (b.cost > 1) { const o = out[b.p][b.s]; /* let go of a hand that others still hold */ const mate = list.findIndex((_, j) => j !== b.p && out[j].includes(o)); if (mate >= 0) { const k = out[mate].indexOf(o); out[mate][k] = hold(mate, b.p); } } out[b.p][b.s] = hold(b.p, b.q); }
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
uniform vec3 F[6]; uniform vec3 wood,water,path; uniform vec2 sun; uniform float mood;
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
  if(mood>.5){ float q=fb(p*.13+50.); c=mix(c,F[0],.35); c*=.72+.62*fb(p*.10+9.); c=mix(c,water,.55*smoothstep(rw+.05,rw-.1,rv)); gl_FragColor=vec4(c,smoothstep(.50,.72,q)); return; }
  gl_FragColor=vec4(c,1.); }`, { mood: { value: +(th.ground === 'storm') }, F: { value: th.fields.map(raw) }, wood: { value: raw(th.wood) }, water: { value: raw(th.water) }, path: { value: raw(th.path) }, sun: { value: new T.Vector2(th.sun[0], -th.sun[2]).normalize() } }, T.MirroredRepeatWrapping);
}
const groundUniforms = th => ({ F: { value: th.fields.map(raw) }, wood: { value: raw(th.wood) }, water: { value: raw(th.water) }, path: { value: raw(th.path) }, sun: { value: new T.Vector2(th.sun[0], -th.sun[2]).normalize() } }), GU = 'uniform vec3 F[6]; uniform vec3 wood,water,path; uniform vec2 sun;';
/* shallow turquoise sea: sand islands with palms, foam, pale reef, little sails */
function bakeSea(R, th, size = 2048) {
  return bake(R, size, size, GU + `
/* x: signed distance to the nearest shore (100 m), y: island id */
vec2 isle(vec2 p){ vec2 o=vec2(9.,0.); vec2 b=floor(p/8.5); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=b+vec2(float(i),float(j)); float h=h1(c+2.3); if(h<.34) continue; vec2 k=(c+.5+.55*(h2(c)-.5))*8.5, d=p-k; float a=h*19., R=.7+2.0*h1(c+6.); d=vec2(d.x*cos(a)+d.y*sin(a),(d.y*cos(a)-d.x*sin(a))*(1.25+h)); float r=length(d)-R; r+=1.5*(fb(p*.75+h*30.)-.5)+.35*(fb(p*2.6)-.5); if(r<o.x) o=vec2(r,h); } return o; }
void main(){ vec2 p=v*50.; vec2 s=isle(p); float d=s.x, n=fb(p*.5+3.);
  vec3 deep=F[1], mid=F[0], low=F[2]; vec3 c=mix(mid,deep,smoothstep(.9,3.4,d+1.6*(n-.5))); c=mix(low,c,smoothstep(.15,1.15,d+.5*(n-.5)));
  float reef=smoothstep(.56,.64,fb(p*.9+17.))*smoothstep(3.4,1.6,d)*smoothstep(.5,.9,d); c=mix(c,F[4]*vec3(.86,1.,.98),reef*.45);
  /* long soft swell and thin sun glints */
  float sw=sin(dot(p,vec2(.55,1.))*3.2+4.*fb(p*.35)); c*=1.+.022*sw; c+=.10*smoothstep(.66,.80,fb(vec2(p.x*1.1,p.y*5.5)+4.))*smoothstep(.3,1.,d);
  float f1=abs(d-.10-.05*sin(p.x*3.+p.y*2.)), f2=abs(d-.42-.10*sin(p.x*1.7-p.y*2.3)); c=mix(c,vec3(1.),.75*smoothstep(.07,.03,f1)+.35*smoothstep(.05,.02,f2)*step(.45,n));
  vec3 sand=F[3]*(1.-.06*fb(p*4.)); c=mix(c,sand,smoothstep(.03,-.03,d));
  float g=d+.42+.35*(fb(p*1.6+8.)-.5); vec3 gr=mix(F[4],F[4]*vec3(.90,.97,.92),fb(p*1.3)); c=mix(c,gr,smoothstep(.04,-.04,g));
  /* palms: dark little stars with a shadow on the sand */
  if(d<.05){ for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 q=floor(p*3.2)+vec2(float(i),float(j)); if(h1(q+4.)<.35) continue; vec2 k=(q+.5+.6*(h2(q)-.5))/3.2; if(isle(k).x>-.22) continue; for(int m=0;m<2;m++){ vec2 e=p-k+(m==0?sun*.07:vec2(0.)); float a=atan(e.y,e.x)+h1(q)*6., r=length(e), w=.17*(.55+.45*abs(cos(a*2.5))); float al=smoothstep(w,w-.03,r); c=mix(c,m==0?c*.82:mix(wood,wood*1.18,step(0.,dot(e,sun))),al*(m==0?.7:1.)); } } }
  /* huts and a pier on some islands */
  /* sails: white triangle, shadow, short wake */
  { vec2 q=floor(p/3.4); if(h1(q+8.)>.72){ vec2 k=(q+.5+.5*(h2(q+1.)-.5))*3.4; if(isle(k).x>.9){ vec2 e=p-k; float a=h1(q)*6.28; e=vec2(e.x*cos(a)+e.y*sin(a),e.y*cos(a)-e.x*sin(a)); vec2 sh=e+vec2(.06,-.05); c=mix(c,c*.86,step(abs(sh.y),.06*(1.-abs(sh.x)/.17))*step(abs(sh.x),.17)); float wk=step(.1,e.x)*step(e.x,1.1)*smoothstep(.02,0.,abs(abs(e.y)-(e.x-.1)*.16)-.006); c=mix(c,vec3(1.),wk*.5*(1.1-e.x)); float hl=length(vec2(e.x/.16,e.y/.055))-1.; c=mix(c,vec3(.93,.56,.46),step(hl,0.)); float sl=max(abs(e.y-.0)-.10*(1.-(e.x+.10)/.22),max(-e.x-.10,e.x-.12)); c=mix(c,vec3(1.,.99,.95),step(sl,0.)*step(0.,e.y)); } } }
  gl_FragColor=vec4(c,1.); }`, groundUniforms(th), T.MirroredRepeatWrapping);
}
/* snowy mountains: F = snow, snow shade, rock, valley, soft snow, ice */
function bakePeaks(R, th, size = 2048) {
  return bake(R, size, size, GU + `
float rg(vec2 p){ float a=.5,s=0.,w=1.; for(int i=0;i<6;i++){ float n=1.-abs(2.*vn(p)-1.); n*=n; s+=a*n*w; w=clamp(n*1.6,0.,1.); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float H(vec2 p){ p+=.5*(vec2(fb(p*.5),fb(p*.5+9.))-.5); return rg(p*.15+3.)*(.60+.75*fb(p*.08+30.)); }
void main(){ vec2 p=v*50.; float e=.09, h=H(p); vec2 g=vec2(H(p+vec2(e,0.))-H(p-vec2(e,0.)),H(p+vec2(0.,e))-H(p-vec2(0.,e)))/(2.*e); float sl=length(g), lt=.5-dot(g,sun)*2.1;
  float snow=smoothstep(.27,.36,h+.10*(fb(p*1.1)-.5)-max(0.,sl-.45)*.18); vec3 val=mix(F[3],wood,smoothstep(.45,.6,fb(p*.5+6.)));
  vec2 b=floor(p*3.4), k=(b+.5+.5*(h2(b)-.5))/3.4; float tr=smoothstep(.12,.09,length(p-k))*step(.4,h1(b+1.)); val=mix(val,wood*(.88+.2*step(0.,dot(p-k,sun))),tr*.8);
  vec3 c=mix(mix(val,F[2],smoothstep(.20,.28,h)),F[4],snow); c=mix(mix(c*F[1],F[1]*.92,snow*.7),c,smoothstep(.34,.50,lt)); c=mix(c,F[0],snow*smoothstep(.50,.62,lt)); c=mix(c,F[2]*.94,.8*smoothstep(.52,.62,fb(p*2.6+4.))*smoothstep(.45,.9,sl)*snow);
  float lake=smoothstep(.115,.10,h); c=mix(c,water,lake); c=mix(c,vec3(1.),.6*smoothstep(.012,.0,abs(h-.118)));
  gl_FragColor=vec4(c,1.); }`, groundUniforms(th), T.MirroredRepeatWrapping);
}
/* night town around a bent river. alpha = where the lamps are, so that makeGround().light(k) can switch them on */
function bakeCity(R, th, size = 2048) {
  return bake(R, size, size, GU + `
float river(vec2 p){ return p.x-25.-6.*sin(p.y*.15+.9)-1.6*sin(p.y*.41+2.); }
float ln(float x,float w){ return smoothstep(w,w*.35,abs(x)); }
void main(){ vec2 p=v*50.; float a=.32+.10*sin(p.y*.08); vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p+.5*vec2(fb(p*.18),fb(p*.18+9.)); float rv=abs(river(p)), rw=1.5+.4*fb(p*.4); float dens=smoothstep(.36,.62,fb(p*.12+2.)+.25*smoothstep(20.,4.,length(p-vec2(25.,25.)))); float park=smoothstep(.60,.63,fb(p*.20+44.))*(1.-dens*.6);
  vec2 bl=floor(q*1.25), f=fract(q*1.25)-.5; vec3 c=mix(F[2],F[int(floor(h1(bl)*3.999))==0?0:1],.8); vec2 hb=floor(q*3.75), hf=fract(q*3.75)-.5; float ht=h1(hb+3.); float roof=step(max(abs(hf.x),abs(hf.y)),.40)*step(.2,ht)*(1.-park); c=mix(c,mix(F[4],F[3],ht)*(.92+.22*ht),roof); c*=1.-.25*step(max(abs(hf.x-.10),abs(hf.y+.10)),.44)*(1.-roof)*(1.-park);
  float L=0.; /* windows */ vec2 wc=floor(q*15.); vec2 wf=fract(q*15.)-.5; L+=roof*step(.80-.34*dens,h1(wc+.7))*smoothstep(.36,.18,max(abs(wf.x),abs(wf.y)))*(.35+.65*h1(wc+5.));
  vec2 mn=abs(f); float st=max(ln(.5-mn.x,.075),ln(.5-mn.y,.075)); vec2 dt=fract(q*9.)-.5; L=max(L,st*(.20+.42*smoothstep(.35,.1,length(dt)))*(1.-park)*(.35+.65*dens));
  vec2 A=abs(fract(q/4.8)-.5)*4.8; float av=max(ln(2.4-A.x,.085),ln(2.4-A.y,.085)), ring=max(ln(length(p-vec2(25.,25.))-6.5,.08),ln(length(p-vec2(25.,25.))-15.,.08)); av=max(av,ring); float glow=max(smoothstep(.75,0.,2.4-max(A.x,A.y)),smoothstep(.7,0.,abs(length(p-vec2(25.,25.))-6.5))); c+=vec3(.20,.09,.10)*glow*.55;
  c=mix(c,wood*(.85+.3*fb(p*3.)),park); { vec2 b=floor(p*4.),k=(b+.5+.5*(h2(b)-.5))/4.; c=mix(c,wood*1.25,park*smoothstep(.10,.07,length(p-k))*.7); L=max(L*(1.-park),park*.8*smoothstep(.03,.015,length(p-k-.08))*step(.75,h1(b+3.))); }
  L=max(L,av); float w=smoothstep(rw+.04,rw-.04,rv); vec3 wa=mix(water,water*.72,smoothstep(.2,rw,rv)); /* reflections reach in from both banks */
  float rf=pow(fb(vec2(p.y*5.5,p.x*.9)),2.5)*smoothstep(rw-1.3,rw,rv)*1.7; c=mix(c,wa,w); float br=av*step(.5,w); L=mix(L,max(rf,0.)*.9,w*(1.-br)); L=max(L,smoothstep(.06,.02,abs(rv-rw-.08))*(.5+.5*step(.5,fract(p.y*3.))));
  /* a big wheel by the river */
  vec2 wh=p-vec2(25.+6.*sin(23.*.15+.9)+1.6*sin(23.*.41+2.)+3.0,23.); float r=length(wh), an=atan(wh.y,wh.x); if(r<1.15){ c=mix(c,F[3],.8); L=max(ln(r-.95,.05),max(ln(r-.55,.03),.7*smoothstep(.06,.0,abs(fract(an/6.2832*12.)-.5)*r*.5)))*step(r,1.05); }
  gl_FragColor=vec4(c,clamp(L,0.,1.)); }`, groundUniforms(th), T.MirroredRepeatWrapping);
}
/* sunset valley: terraced paddies that mirror the evening sky, a bent canyon river, small villages. alpha = village lamps for light(k) */
function bakeValley(R, th, size = 2048) {
  return bake(R, size, size, GU + `
float river(vec2 p){ return p.x-25.-6.5*sin(p.y*.15+1.2)-2.4*sin(p.y*.39+.4); }
float H(vec2 p){ return fb(p*.11+21.)*1.15+.012*min(abs(river(p)),16.); }
void main(){ vec2 p=v*50.; float e=.25, h=H(p); vec2 g=vec2(H(p+vec2(e,0.))-H(p-vec2(e,0.)),H(p+vec2(0.,e))-H(p-vec2(0.,e)))/(2.*e); float lt=dot(-g,sun);
  float q=h*26., id=floor(q), f=fract(q), w=fwidth(q)+1e-4; float r=h1(vec2(id,3.)+floor(vec2(fb(p*.22)*7.,1.))); vec3 c=F[int(floor(r*5.999))];
  /* field ridges across the terraces */ vec2 cr=p+1.2*(vec2(fb(p*.3),fb(p*.3+8.))-.5); float cut=abs(fract((cr.x*.7+cr.y*.5)*.62+h1(vec2(id,9.)))-.5); float cid=floor((cr.x*.7+cr.y*.5)*.62+h1(vec2(id,9.)));
  float rr=h1(vec2(id*1.7,cid)); c=mix(c,F[int(floor(rr*5.999))],.6); float wet=step(.70,rr)*smoothstep(.18,.30,f)*smoothstep(.47,.44,cut)*smoothstep(.95,.88,f); vec3 wa=mix(water,mix(water,vec3(1.,.86,.70),.5),fb(p*vec2(.5,2.)+5.)); c=mix(c,wa,wet*.62);
  c*=1.-.16*smoothstep(.20,.0,f); c=mix(c,path,.45*smoothstep(.86,.98,f)); c=mix(c,F[3]*.96,.5*smoothstep(.46,.49,cut));
  c*=1.+clamp(lt*3.2,-.24,.20); c=mix(c,vec3(1.,.74,.60),clamp(lt*1.7,0.,.22));
  float wd=smoothstep(.56,.585,fb(p*.23+60.)+.04*(fb(p*1.4)-.5)); vec2 b=floor(p*2.6); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=b+vec2(float(i),float(j)),k=(o+.5+.5*(h2(o)-.5))/2.6; float R=(.34+.24*h1(o+9.))/2.6; vec2 d=p-k; float keep=step(.55-.6*wd,h1(o+2.)*.55+.0*wd); keep*=step(.5,max(wd,step(.90,h1(o+5.)))); c=mix(c,c*.80,.7*keep*smoothstep(R*1.2,R*.7,length(d+sun*R))); c=mix(c,mix(c,wood*(.95+.30*smoothstep(-.2,.9,dot(d/R,sun))),.62),keep*smoothstep(R,R*.85,length(d))); }
  float rv=abs(river(p)), rw=.95+.5*fb(p*.7); c=mix(c,F[3]*.80,smoothstep(rw+.75,rw+.3,rv)*.85); c=mix(c,path,smoothstep(rw+.24,rw+.10,rv)*.8); vec3 rc=mix(water,vec3(1.,.84,.66),smoothstep(.45,.75,fb(vec2(p.x*1.2,p.y*4.)))); rc=mix(rc,F[1],.55*smoothstep(rw*.5,rw,rv)); c=mix(c,rc,smoothstep(rw+.04,rw-.04,rv));
  float L=0.; vec2 hv=p*1.9,hc=floor(hv); float vil=smoothstep(.60,.72,fb(p*.16+90.))*step(1.9,rv); if(h1(hc+2.)<vil*.34){ vec2 hp=fract(hv)-.5,hs=vec2(.30,.20); if(h1(hc)>.5) hs=hs.yx; vec2 sh=hp+sun*.18; c*=1.-.28*step(abs(sh.x),hs.x)*step(abs(sh.y),hs.y); if(abs(hp.x)<hs.x&&abs(hp.y)<hs.y){ float l=hs.x>hs.y?hp.y:hp.x; c=mix(vec3(.93,.60,.55),vec3(.70,.42,.55),step(l,0.)); L=.8*smoothstep(.10,.03,length(hp)); } }
  gl_FragColor=vec4(c,L); }`, groundUniforms(th), T.MirroredRepeatWrapping);
}
const GROUNDS = { fields: bakeFields, storm: bakeFields, sea: bakeSea, peaks: bakePeaks, city: bakeCity, valley: bakeValley };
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
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: raw(th.sky[0]) }, b: { value: raw(th.sky[1]) }, c: { value: raw(th.sky[2]) }, haze: { value: raw(th.haze) }, kind: { value: Math.max(0, ['fields', 'sea', 'peaks', 'storm', 'city', 'valley'].indexOf(th.ground)) }, sun: { value: V3(...th.sun).normalize() } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 a,b,c,sun; uniform vec3 haze; uniform float kind; varying vec3 p;' + NOISE + `
float rd(float x){ return 1.-abs(2.*fract(x)-1.); }
void main(){ vec3 d=normalize(p); float h=d.y, za=atan(d.x,-d.z); vec3 k=mix(c,b,smoothstep(-.01,.16,h)); k=mix(k,a,smoothstep(.1,.7,h));
  if(kind>.5){ float s=max(0.,dot(d,sun));
    if(kind<1.5){ /* sea */ k+=vec3(1.,.95,.8)*(.16*pow(s,8.)+.4*pow(s,90.)); for(int i=0;i<2;i++){ float q=float(i); float y=.016*smoothstep(.45,.75,vn(vec2(za*5.+q*9.,q)))*(.7+.5*vn(vec2(za*40.,q))); k=mix(k,mix(vec3(.45,.72,.66),c,.45-.15*q),smoothstep(y+.0015,y-.0015,h)*step(.0005,y)); } k=mix(haze*vec3(.86,.96,.98),k,smoothstep(-.0015,.0015,h)); k=mix(k,haze,smoothstep(0.,-.05,h)); }
    else if(kind<2.5){ /* white peaks */ k+=vec3(1.,.9,.7)*(.2*pow(s,6.)+.5*pow(s,70.)); for(int i=0;i<3;i++){ float q=float(i), x=za*(3.2+q*1.3)+q*3.7; float y=(.135-.035*q)*(.25+.75*rd(x+.25*vn(vec2(x*2.,q))))*(.55+.6*vn(vec2(x*.9,q+4.)))+.012*rd(x*5.3); float in_=smoothstep(y+.0015,y-.0015,h); float sl=fract(x+.25*vn(vec2(x*2.,q))); float lit=step(.5,sl+.10*(vn(vec2(za*60.,h*90.))-.5)); vec3 sn=mix(vec3(.66,.75,.95),vec3(1.,1.,1.),1.-lit); vec3 rk=vec3(.50,.63,.88); vec3 m=mix(rk,sn,smoothstep(.30,.48,h/max(y,.001)+.25*(vn(vec2(za*45.,h*60.))-.5))); k=mix(k,mix(m,c,.55-.22*q),in_); } k=mix(haze,k,smoothstep(-.01,.035,h)); }
    else if(kind<3.5){ /* thunder heads over a yellow slit of light */ for(int i=0;i<4;i++){ float q=float(i); vec2 x=vec2(za*(2.4+q*.9)+q*5.,h*5.5-q*.9); float n=fb(x*1.6+q*3.); float y=.34-.085*q; float m=smoothstep(.10,-.05,h-y-.34*(n-.45))*smoothstep(.03+.012*q,.07+.03*q,h+.03*(n-.5)); vec3 t=mix(vec3(.17,.23,.34),vec3(.42,.53,.64),smoothstep(.35,.75,fb(x*3.+vec2(.15,-.25)))); k=mix(k,mix(t,b,.15*q),m*.92); } k=mix(haze,k,smoothstep(-.02,.012,h)); float rn=smoothstep(.75,1.,sin((za*1.5+h*.7)*260.))*.05*smoothstep(.0,.2,h); k+=rn; }
    else if(kind>4.5){ /* low sun, lit streaks, table mountains, far balloons */ vec3 sd=normalize(vec3(-.13,.085,-1.)); float so=acos(clamp(dot(d,sd),-1.,1.)); k=mix(k,vec3(1.,.66,.36),.75*exp(-max(h,0.)*9.)); k+=vec3(1.,.55,.25)*(.42*exp(-so*4.5)+.30*exp(-so*14.)); k=mix(k,vec3(1.,.95,.78),smoothstep(.088,.083,so));
      for(int i=0;i<3;i++){ float q=float(i); float y=.13+.13*q; float n=fb(vec2(za*(2.2+q)+q*7.,h*(26.-q*5.))); float m=smoothstep(.50,.68,n)*smoothstep(.14,.03,abs(h-y)); k=mix(k,mix(vec3(1.,.72,.55),vec3(.78,.45,.68),smoothstep(-.06,.10,h-y+.05*(n-.5)+.05*q)),m*.75); }
      for(int i=0;i<3;i++){ float q=float(i), x=za*(3.1+q*1.2)+q*4.1; float u=vn(vec2(x,q*3.)), y=(.075-.020*q)*smoothstep(.34,.60,u)+.018-.005*q+.006*vn(vec2(x*9.,q)); float t=smoothstep(y+.0015,y-.0015,h); vec3 m=mix(vec3(.80,.42,.55),vec3(.40,.27,.52),q*.42); /* evening light on the top edge, soft haze at the foot: no stripes, they looked like stairs */ m=mix(m,vec3(.93,.58,.56),.45*smoothstep(.030,.0,h-.006*q)); m=mix(m,m*1.18,smoothstep(y-.012,y-.001,h)); k=mix(k,m,t); }
      for(int i=0;i<6;i++){ float q=float(i); vec2 o=vec2(-1.05+q*.42+.12*sin(q*5.),.10+.07*fract(q*.618)*2.); float z=.016+.012*fract(q*.37+.2); vec2 e=(vec2(za,h)-o)/z; float b=length(e*vec2(1.,e.y>0.?1.:.72))-1.; float ff=.09; b=max(b,abs(e.x)-.30-max(0.,(e.y+1.5)*.9)); vec3 m=mix(vec3(.96,.50,.45),vec3(.45,.36,.66),step(.5,fract(q*.5))); m=mix(m,vec3(1.,.88,.72),step(.45,fract(asin(clamp(e.x/max(.2,sqrt(max(0.,1.-e.y*e.y))),-1.,1.))*1.1))); m*=.82+.28*smoothstep(1.,-1.,e.x); k=mix(k,m,smoothstep(ff,-ff,b)); float bs=max(abs(e.x)-.20,abs(e.y+1.75)-.14); k=mix(k,vec3(.35,.22,.36),smoothstep(ff,-ff,bs)); }
      k=mix(haze,k,smoothstep(-.03,.008,h)); }
    else { /* stars, moon, town edge */ vec2 g=vec2(za*34.,h*46.), e=fract(g)-.5; float r=h1(floor(g)); k+=step(.82,r)*smoothstep(.10+.08*fract(r*9.),0.,length(e))*smoothstep(.06,.3,h)*(.5+.5*fract(r*31.)); vec3 md=normalize(vec3(-.30,.42,-1.)); float mo=acos(clamp(dot(d,md),-1.,1.)); k+=vec3(.5,.45,.7)*.35*smoothstep(.35,.0,mo); float cr=smoothstep(.062,.059,mo); k=mix(k,vec3(1.,.95,.80)*(1.-.08*vn(d.xy*60.)),cr); for(int i=0;i<2;i++){ float q=float(i), x=floor(za*(26.+q*14.)+q*7.), y=(.018+.06*h1(vec2(x,q+2.))*h1(vec2(x,q)))*(1.1-.35*q); float in_=step(h,y); vec3 t=mix(vec3(.30,.18,.42),vec3(.13,.11,.32),q); vec2 w=vec2(za*(26.+q*14.)+q*7.,h*420.); w.x*=7.; float wn=step(.62,h1(floor(w)+q))*step(.25,fract(w.x))*step(.35,fract(w.y)); t=mix(t,vec3(1.,.78,.44),wn*(.5+.4*q)); k=mix(k,t,in_); } k=mix(haze,k,smoothstep(-.02,.004,h)); }
    gl_FragColor=vec4(k,1.); return; }
  for(int i=0;i<3;i++){ float q=float(i), az=atan(d.x,-d.z); float y=.045-.013*q+(.030-.006*q)*(sin(az*(7.+q*5.)+q*2.)*.5+sin(az*(17.+q*9.)+q)*.28+sin(az*41.+q*5.)*.12); k=mix(k,mix(b*vec3(.80,.86,1.02),c,.35+.2*q),smoothstep(y+.002,y-.002,h)); } k=mix(c,k,smoothstep(-.012,.03,h)*.85+.0); float s=max(0.,dot(d,sun)); k+=vec3(1.,.82,.55)*(.28*pow(s,6.)+.5*pow(s,60.)); k=mix(k,vec3(1.,.98,.9),smoothstep(.9985,.999,s)); gl_FragColor=vec4(k,1.); }` });
  const s = new T.Mesh(new T.SphereGeometry(5000, 20, 14), m); s.renderOrder = -10; s.frustumCulled = false; scene.add(s); return { mesh: s, update(cam) { s.position.copy(cam.position); } };
}
/* ground + cloud field below me. y values are world heights; the ground takes the cloud shadows from the same picture */
function makeGround(R, scene, th, size) {
  const map = (GROUNDS[th.ground] || bakeFields)(R, th, size), cl = bakeCloudField(R, th);
  const vs = 'varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', sun2 = new T.Vector2(th.sun[0], th.sun[2]).divideScalar(th.sun[1]);
  const gu = { map: { value: map }, cl: { value: cl }, haze: { value: raw(th.haze) }, wash: { value: th.dark ? .10 : .24 }, calm: { value: th.calm === undefined ? (th.dark ? 0 : .42) : th.calm }, lamp: { value: raw(th.lamp || '#000000') }, lit: { value: new T.Vector3(th.lit || 0, 0, 1) }, far: { value: 5200 }, off: { value: new T.Vector2() }, sh: { value: new T.Vector2() }, tint: { value: raw('#8F93D0') } };
  const g = new T.Mesh(new T.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: gu, vertexShader: vs, fragmentShader: `uniform sampler2D map,cl; uniform vec3 haze,tint; uniform float wash,far,calm; uniform vec3 lamp,lit; uniform vec2 off,sh; varying vec3 w;
void main(){ vec2 p=w.xz+off; vec2 m=vec2(p.x,-p.y)/5000.+.5; vec4 tx=texture2D(map,m); vec3 c=mix(tx.rgb,texture2D(map,m,4.5).rgb,calm); /* calm: softer pattern, same colours */ float s=texture2D(cl,vec2(p.x+sh.x,-(p.y+sh.y))/1500.,1.5).g; c=mix(c,c*tint*1.25,s*.42); float d=distance(w,cameraPosition); c=mix(c,haze,max(wash,smoothstep(.16,1.,d/far))); float on=max(lit.x,lit.z*smoothstep(0.,500.,lit.y*6500.-distance(w.xz,cameraPosition.xz))); float la=clamp(tx.a*on*1.5,0.,1.)*(1.-s*.6)*(1.-smoothstep(.45,1.,d/far)); c=mix(c,lamp*(1.+.10*la),la*.94); c+=lamp*lamp*texture2D(map,m,3.5).a*on*.45; gl_FragColor=vec4(c,1.); }` })); g.renderOrder = -9; g.frustumCulled = false; scene.add(g);
  const cu = { cl: { value: cl }, a: { value: raw(th.cloud[0]) }, b: { value: raw(th.cloud[1]) }, c: { value: raw(th.cloud[2]) }, haze: gu.haze, off: gu.off, far: gu.far, op: { value: .96 } };
  const c = new T.Mesh(new T.PlaneGeometry(16000, 16000, 16, 16).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: cu, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: vs, fragmentShader: `uniform sampler2D cl; uniform vec3 a,b,c,haze; uniform vec2 off; uniform float far,op; varying vec3 w;
void main(){ vec2 p=w.xz+off; vec2 t=texture2D(cl,vec2(p.x,-p.y)/1500.).rg; if(t.y<.01) discard; vec3 k=mix(c,b,smoothstep(.28,.55,t.x)); k=mix(k,a,smoothstep(.52,.78,t.x)); float d=distance(w,cameraPosition); k=mix(k,haze,smoothstep(.2,1.,d/far)); gl_FragColor=vec4(k,t.y*op*(1.-smoothstep(.75,1.,d/far))); }` })); c.renderOrder = -8; c.frustumCulled = false; scene.add(c);
  return { ground: g, clouds: c, map, /* lamps (night: town lights spread outward, storm: light under the clouds). k 0..1, peak = brightness where they are on */ light(k, peak = 1) { if (!th.lamp) return; gu.lit.value.y = k; gu.lit.value.z = peak; }, free() { scene.remove(g, c); map.userData.free(); cl.userData.free(); for (const q of [g, c]) { q.geometry.dispose(); q.material.dispose(); } }, set(groundY, cloudY, ox = 0, oz = 0) { g.position.y = groundY; c.position.y = cloudY; c.visible = true; gu.off.value.set(ox, oz + 1500); /* keeps the mirror line of the picture behind the camera */ const h = cloudY - groundY; gu.sh.value.copy(sun2).multiplyScalar(h); }, uniforms: gu };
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
  const u = { L: { value: 0 }, kind: { value: 0 }, c: { value: raw('#ffffff') }, navy: { value: raw(PAL.navy) }, uT: { value: 0 }, R: { value: r }, op: { value: 1 } };
  const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 p; uniform float R,L; void main(){ vec3 q=position*vec3(R*1.5+L,1.,R*1.5); p=q.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',
    fragmentShader: `uniform float kind,uT,R,L,op; uniform vec3 c,navy; varying vec2 p; void main(){ /* L: half the straight part of a long ring */ float mx=clamp(p.x,-L,L); vec2 v=vec2(p.x-mx,p.y); float r=length(v), a=atan(v.y,v.x)+(v.y>0.?-mx:mx)/R, d; float w=kind<.5?.13:kind<1.5?.20:kind<2.5?.42:.3; if(kind>3.5) w=.10; if(kind>4.5) w=.22;
      if(kind>2.5&&kind<3.5){ float t=abs(fract((a+uT*.5)/6.2832*16.)-.5)*2.; d=max(R*.84-r, r-R*(.98+.30*t)); } else d=abs(r-R)-w; if(kind<.5){ float s=abs(fract(a/6.2832*14.+uT*.1)-.5); d=max(d,(s-.3)*r*.45); }
      if(kind>4.5){ /* gone past: broken, with three arrows that run down the picture */ float s=abs(fract(a/6.2832*6.)-.5); d=max(d,(s-.28)*r); for(int i=0;i<3;i++){ vec2 q=p/R-vec2(0.,(float(i)-1.)*.42+fract(uT*1.6)*.42-.2); d=min(d,(abs(q.y+abs(q.x)*.7-.12)-.075+max(0.,abs(q.x)-.34)*4.)*R); } }
      float e=kind<.5||(kind>3.5&&kind<4.5)?.10:.16, f=fwidth(r)+1e-4; float in_=smoothstep(f,-f,d), out_=smoothstep(f,-f,d-e); float halo=kind>1.5&&kind<2.5?.22*smoothstep(R,R*.2,r)*step(r,R)*.6+.12*step(r,R):0.; float al=max(out_,halo); if(al*op<.01) discard; gl_FragColor=vec4(mix(out_>halo?navy:c,c,in_),al*op); }` })); m.renderOrder = 5; scene.add(m);
  return { mesh: m, long(l, turn) { u.L.value = l; m.rotation.y = turn; }, set(state, x, y, z, t = 0, scale = 1, color) { const k = { far: 0, over: 1, open: 2, late: 3, tip: 4, past: 5 }[state]; u.kind.value = k; u.c.value.copy(raw(color || (k === 2 ? PAL.ok : k === 3 ? PAL.bad : k === 5 ? '#8FA0D8' : '#ffffff'))); u.uT.value = t; m.position.set(x, y, z); m.scale.setScalar(scale); } };
}
/* an arrow that goes round a friend: this way, and the cross is gone. from, sweep: angles in the ground plane (x to z) */
function makeTurn(scene) {
  const u = { from: { value: 0 }, sweep: { value: 1 }, uT: { value: 0 }, c: { value: raw('#ffffff') }, navy: { value: raw(PAL.navy) } };
  const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, vertexShader: 'varying vec2 p; void main(){ p=position.xz*1.25; gl_Position=projectionMatrix*modelViewMatrix*vec4(position*vec3(1.25,1.,1.25),1.); }',
    fragmentShader: `uniform float from,sweep,uT; uniform vec3 c,navy; varying vec2 p; void main(){ float r=length(p), L=abs(sweep), a=mod((atan(p.y,p.x)-from)*sign(sweep)+12.566371,6.2831853); if(a>L+.9) a-=6.2831853; float h=.34, b=abs(r-1.);
      float body=max(b-.065,max(-a,a-(L-h))), s=a-(L-h), head=max(-s,b-.20*(1.-s/h)); float run=.72+.28*sin((a/L-uT*1.3)*12.566); float d=min(body,head), f=fwidth(r)+1e-4; float in_=smoothstep(f,-f,d), out_=smoothstep(f,-f,d-.05); if(out_<.01) discard; gl_FragColor=vec4(mix(navy,mix(c*.82,c,run),in_),out_); }` })); m.renderOrder = 8; m.visible = false; scene.add(m);
  return { mesh: m, set(x, y, z, r, from, sweep, t) { m.visible = true; u.from.value = from; u.sweep.value = sweep; u.uT.value = t; m.position.set(x, y, z); m.scale.set(r, 1, r); } };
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
  const u = { map: { value: tex }, E: { value: E }, drop: { value: 0 }, op: { value: 1 }, c: { value: raw('#FFFFFF') }, navy: { value: raw(PAL.navy) }, glow: { value: raw(dark ? '#9FE6FF' : '#FFFFFF') } };
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'attribute float iI; uniform float E,drop; varying vec2 p; varying float k; void main(){ k=iI/6.; p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*E,-drop*k,position.z*E,1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 c,navy,glow; uniform float op; varying vec2 p; varying float k; void main(){ float d=(texture2D(map,p*.5+.5).r-.5)*16.; float f=fwidth(d)+1e-4, a; vec3 o;
      if(k<.01){ float b=abs(d)-.30, e=b-.30; a=smoothstep(f,-f,e); o=mix(navy,c,smoothstep(f,-f,b)); a=max(a,.10*step(d,0.)); if(a<.11) o=glow; } else { a=smoothstep(.55+f,.1,abs(d))*.26*(1.-k*.55); o=glow; } a*=op; if(a<.01) discard; gl_FragColor=vec4(o,a); }` }), N);
  const I = new T.Matrix4(); for (let i = 0; i < N; i++) m.setMatrixAt(i, I); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
  return { mesh: m, color(h) { u.c.value.copy(raw(h)); }, set(x, y, z, drop, op = 1) { m.position.set(x, y, z); m.visible = op > .01; u.drop.value = Math.max(0, drop); u.op.value = op; m.count = drop > 1 ? N : 1; } };
}
/* a thick sheet: lumpy top, dark underside, round puffs as the wall of each hole. 3 draws. `full` = bakeCloudField(R, th, 1024, true), shared by all sheets */
function makeCloudDeck(scene, th, full, holes, texs, rnd) {
  const G = new T.Group(), u = { full: { value: full }, op: { value: 1 }, a: { value: raw(th.cloud[0]) }, b: { value: raw(th.cloud[1]) }, c: { value: raw(th.cloud[2]) }, seed: { value: new T.Vector2(rnd() * 9, rnd() * 9) }, hole: { value: raw(th.hole || '#3A7FC0') }, edge: { value: raw(th.edge || PAL.navy) }, ho: { value: th.dark ? new T.Vector2(.86, .55) : new T.Vector2(.62, .30) }, low: { value: 0 } }; for (let i = 0; i < 2; i++) { const h = holes[i]; u['h' + i] = { value: h ? texs[i] : texs[0] }; u['q' + i] = { value: h ? new T.Vector4(h.x, h.z, texs[i].userData.E, 1) : new T.Vector4(0, 0, 1, 0) }; }
  const fs = `uniform sampler2D full,h0,h1; uniform vec4 q0,q1; uniform vec3 a,b,c,hole,edge; uniform vec2 ho; uniform float op,low; uniform vec2 seed; varying vec2 p;
float sd(sampler2D t,vec4 q){ vec2 k=(p-q.xy)/q.z; if(q.w<.5||max(abs(k.x),abs(k.y))>.99) return 8.; return (texture2D(t,k*.5+.5).r-.5)*16.; }
void main(){ float d=min(sd(h0,q0),sd(h1,q1)); vec4 t=texture2D(full,vec2(p.x,-p.y)/170.+seed); if(low<.5){ if(d<.0) discard; } else if(d<.3+.5*t.r){ gl_FragColor=vec4(hole,op*mix(ho.x,ho.y,smoothstep(-.2,-5.,d))); return; } float r=length(p)+t.r*26.; float al=smoothstep(128.,112.,r)*op; if(al<.01) discard;
  float l=t.r; if(low<.5){ l=mix(l,.95,smoothstep(3.2,.4,d)*.8); } else l=.18+.15*t.r; vec3 k=mix(c,b,smoothstep(.25,.52,l)); k=mix(k,a,smoothstep(.5,.78,l)); if(low<.5){ float f=fwidth(length(p))+1e-4, w=max(.45,f*2.4); k=mix(k,c*.9,.55*smoothstep(w*5.5,w*2.6,d)); k=mix(k,mix(a,vec3(1.),.75),smoothstep(w*2.9+f,w*2.9-f,d)); k=mix(k,edge,smoothstep(w+f,w-f,d)); } gl_FragColor=vec4(k,al); }`;
  const plane = low => { const m = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...u, low: { value: low } }, transparent: true, side: T.DoubleSide, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: fs })); m.position.y = low ? -6 : 0; m.renderOrder = low ? 0 : 2; m.frustumCulled = false; G.add(m); return m; }; plane(1); plane(0);
  const sdf = (h, x, z) => { let d = 1e9; for (const g of h.segs) { const bx = g[2] - g[0], bz = g[3] - g[1], px = x - h.x - g[0], pz = z - h.z - g[1], t = Math.max(0, Math.min(1, (px * bx + pz * bz) / Math.max(1e-6, bx * bx + bz * bz))); d = Math.min(d, Math.hypot(px - bx * t, pz - bz * t)); } return d - h.R; }, all = (x, z) => Math.min(...holes.map(h => sdf(h, x, z)));
  const list = []; holes.forEach((h, i) => { const E = texs[i].userData.E, pts = []; for (let n = 0; n < 5000 && pts.length < 48; n++) { const x = h.x + (rnd() * 2 - 1) * E, z = h.z + (rnd() * 2 - 1) * E, d = all(x, z), r = 1.5 + rnd() * .9; if (Math.abs(d - r) < .25 && pts.every(q => Math.hypot(q[0] - x, q[1] - z) > r * .95)) pts.push([x, z, r]); } for (const [x, z, r] of pts) { list.push([x, -r - .25, z, r]); list.push([x, -4.0 - rnd() * .6, z, r * 1.02]); } });
  const wall = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.ShaderMaterial({ uniforms: { ...u, sun: { value: V3(...th.sun).normalize() } }, transparent: true, vertexShader: 'varying vec3 n; varying float y; void main(){ n=normal; vec4 w=instanceMatrix*vec4(position,1.); y=w.y; gl_Position=projectionMatrix*modelViewMatrix*w; }', fragmentShader: 'uniform vec3 a,b,c,sun,edge,hole; uniform float op; varying vec3 n; varying float y; void main(){ float l=.52+.42*dot(normalize(n),sun)+.05*y; vec3 k=mix(c,b,smoothstep(.1,.45,l)); k=mix(k,a,smoothstep(.45,.75,l)); k=mix(k,mix(c,hole,.55),.35+.55*smoothstep(0.,-4.5,y)); gl_FragColor=vec4(k,op); }' }), Math.max(1, list.length)), I = new T.Matrix4(); list.forEach(([x, y, z, r], i) => wall.setMatrixAt(i, I.makeScale(r, r * .95, r).setPosition(x, y, z))); wall.count = list.length; wall.frustumCulled = false; wall.renderOrder = 1; G.add(wall); scene.add(G);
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
/* ------------------------------------------------ props */
const TOON = 'uniform vec3 sun,light,shade; vec3 toon(vec3 c,vec3 n){ float d=dot(normalize(n),sun); return mix(c*mix(shade,vec3(1.),.42),c*light*1.04,smoothstep(-.18,.22,d)); }', toonU = th => ({ sun: { value: V3(...th.sun).normalize() }, light: { value: col(th.light) }, shade: { value: col(th.shade) } });
/* umbrellas and parachutes: eight gores, suit colour and cream, one draw for all. type 'umbrella' (radius .86, held on the back) or 'chute' (radius 2.3, 4.4 m above) */
function makeCanopies(scene, th, type = 'umbrella', max = 16) {
  const um = type === 'umbrella', P = [], A = [], I = [], R = um ? .86 : 2.3, Hh = um ? .42 : 1.25, Y = um ? .95 : 4.2, nr = 5, ns = 4; /* A: gore side -1..1, ring 0..1, kind, gore parity */
  for (let g = 0; g < 8; g++) for (let i = 0; i <= nr; i++) for (let k = 0; k <= ns; k++) { const a = (g + k / ns) * Math.PI / 4, e = k / ns * 2 - 1, v = i / nr, b = v * 1.35, sag = (1 - e * e), r = Math.sin(b) / Math.sin(1.35) * R * (1 - .07 * sag * v * v); P.push(Math.cos(a) * r, Y + Hh * (Math.cos(b) - Math.cos(1.35)) / (1 - Math.cos(1.35)) + .10 * R * sag * v * v * (um ? .5 : .9), Math.sin(a) * r); A.push(e, v, 0, g & 1); }
  const W = ns + 1; for (let g = 0; g < 8; g++) for (let i = 0; i < nr; i++) for (let k = 0; k < ns; k++) { const o = (g * (nr + 1) + i) * W + k; I.push(o, o + 1, o + W, o + 1, o + W + 1, o + W); }
  const rod = (a, b, w) => { const d = V3().subVectors(b, a), s = V3(1, 0, .3).cross(d).normalize(), t = V3().crossVectors(d, s).normalize(), o = P.length / 3; for (const q of [a, b]) for (let j = 0; j < 3; j++) { const c = j * 2.0944; P.push(q.x + (s.x * Math.cos(c) + t.x * Math.sin(c)) * w, q.y + (s.y * Math.cos(c) + t.y * Math.sin(c)) * w, q.z + (s.z * Math.cos(c) + t.z * Math.sin(c)) * w); A.push(0, q === b ? 1 : 0, um ? 1 : 2, 0); } for (let j = 0; j < 3; j++) { const k = (j + 1) % 3; I.push(o + j, o + k, o + 3 + j, o + k, o + 3 + k, o + 3 + j); } };
  if (um) rod(V3(0, .1, 0), V3(0, Y + Hh + .14, 0), .035); else for (let g = 0; g < 8; g++) rod(V3(Math.cos(g * Math.PI / 4) * .12, .25, Math.sin(g * Math.PI / 4) * .12), V3(Math.cos(g * Math.PI / 4) * R, Y, Math.sin(g * Math.PI / 4) * R), .016);
  const g = new T.BufferGeometry(), ic = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3), io = new T.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aG', new T.Float32BufferAttribute(A, 4)); g.setAttribute('iCol', ic); g.setAttribute('iO', io); g.setIndex(I); g.computeVertexNormals();
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...toonU(th), cream: { value: col(PAL.cream) }, navy: { value: col(PAL.navy) }, Y: { value: Y }, um: { value: +um } },
    vertexShader: 'attribute vec4 aG; attribute vec3 iCol; attribute float iO; uniform float Y,um; varying vec3 n,c; varying vec4 g; void main(){ vec3 p=position; float o=iO; if(aG.z<.5||aG.z>1.5){ float k=aG.z>1.5?aG.y:1.; p.xz*=mix(1.,mix(.13,1.,o),k); if(aG.z<.5) p.y-=(1.-o)*aG.y*(um>.5?.62:1.7); else p.y-=(1.-o)*aG.y*1.2; } vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); n=mat3(instanceMatrix)*normal; c=iCol; g=aG; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: TOON + 'uniform vec3 cream,navy; varying vec3 n,c; varying vec4 g; void main(){ vec3 k; if(g.z>1.5) k=cream; else if(g.z>.5) k=navy; else { k=mix(c,cream,step(.5,g.w)); float f=fwidth(g.x)+1e-4, r=fwidth(g.y)+1e-4; k=mix(k,k*.72,smoothstep(1.-f*1.6,1.-f*.4,abs(g.x))); k=mix(k,mix(navy,c,.3),smoothstep(1.-max(.05,r*1.8)-r,1.-max(.05,r*1.8),g.y)); k=toon(k,dot(n,vec3(0.,1.,0.))<0.?-n:n); if(!gl_FrontFacing) k*=.86; } gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' }), max); m.frustumCulled = false; m.count = 0; scene.add(m); const m4 = new T.Matrix4(), sc = V3(), c = new T.Color();
  return { mesh: m, /* [{pos, quat, color, open 0..1 (may overshoot to 1.1), scale}] : pos = the person's own position, quat = up axis of the canopy */ set(list) { list.slice(0, max).forEach((q, i) => { m.setMatrixAt(i, m4.compose(q.pos, q.quat, sc.setScalar(q.scale || 1))); c.set(q.color).toArray(ic.array, i * 3); io.array[i] = q.open; }); m.count = Math.min(max, list.length); m.instanceMatrix.needsUpdate = ic.needsUpdate = io.needsUpdate = true; } };
}
/* where an umbrella sits on a lying body: over the hips, leaning to the feet, so that the face stays visible */
function umbrellaAt(pos, bodyQ, scale = 1) { const q = bodyQ.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(.42, 0, 0))); return { pos: V3(0, .22, .74).multiplyScalar(scale).applyQuaternion(bodyQ).add(pos), quat: q, scale }; }

/* the airship door, seen from the cabin: a round cream door frame, wooden sill and a string of flags. Put the camera about 12 m behind z = 0 and let it fly out through the opening. Opening 5.6 x 10.6 m, sill at y = 0 */
function makeDoor(scene, th) {
  const G = new T.Group(), u = { ...toonU(th) }, mat = (c, x = '') => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...u, c: { value: col(c) }, d: { value: col(PAL.navy) } }, vertexShader: 'varying vec3 n,p; void main(){ n=mat3(modelMatrix)*normal; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: TOON + 'uniform vec3 c,d; varying vec3 n,p; void main(){ vec3 k=c; ' + x + ' k=toon(k,gl_FrontFacing?n:-n); gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' });
  const rr = (w, y0, y1, r, P = T.Shape) => { const s = new P(), x = w / 2; s.moveTo(-x + r, y0); s.lineTo(x - r, y0); s.quadraticCurveTo(x, y0, x, y0 + r); s.lineTo(x, y1 - r); s.absarc(x - r, y1 - r, r, 0, Math.PI / 2, false); s.lineTo(-x + r, y1); s.absarc(-x + r, y1 - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-x, y0 + r); s.quadraticCurveTo(-x, y0, -x + r, y0); return s; };
  const slab = (o, i, d, z, m) => { const s = rr(...o); if (i) s.holes.push(rr(...i, T.Path)); const q = new T.Mesh(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }), m); q.position.z = z; G.add(q); return q; };
  slab([40, -16, 30, 1], [6.5, -.45, 11.1, 2.9], .6, 0, mat('#F6C9A2', 'float s=abs(fract(p.x*.55)-.5); k*=1.-.10*smoothstep(.47,.5,s); k=mix(k,k*vec3(.93,.90,.98),smoothstep(6.,-6.,p.y));'));
  slab([7.3, -.85, 11.5, 3.3], [5.95, -.18, 10.83, 2.68], .5, .35, mat(PAL.navy)); slab([7.1, -.75, 11.4, 3.2], [6.05, -.22, 10.88, 2.72], .9, .1, mat(PAL.cream));
  slab([6.15, -.25, 10.95, 2.75], [5.6, 0, 10.6, 2.5], 1.1, -.05, mat('#63C9BE'));
  const sill = new T.Mesh(new T.BoxGeometry(9, .5, 7), mat('#D98E5A', 'float s=abs(fract(p.x*.9)-.5); k*=1.-.22*smoothstep(.46,.5,s); k*=.96+.06*step(.5,fract(floor(p.x*.9)*.37));')); sill.position.set(0, -.27, 3.3); G.add(sill); const lip = new T.Mesh(new T.BoxGeometry(5.9, .34, .5), mat('#FFF6E2')); lip.position.set(0, -.17, -.25); G.add(lip);
  /* rivets and flags: one geometry each */
  const rv = new T.InstancedMesh(new T.SphereGeometry(.10, 8, 5), mat('#63C9BE'), 22), M = new T.Matrix4(), pts = rr(6.62, -.5, 11.14, 2.96).getSpacedPoints(22); pts.slice(0, 22).forEach((q, i) => rv.setMatrixAt(i, M.makeTranslation(q.x, q.y, 1.02))); G.add(rv);
  const fp = [], fc = []; const c = new T.Color(); for (let i = 0; i < 9; i++) { const t0 = i / 9, t1 = (i + .82) / 9, f = t => [(t - .5) * 7.0, 9.4 - Math.sin(t * Math.PI) * 1.15 + 1.0], [ax, ay] = f(t0), [bx, by] = f(t1); fp.push(ax, ay, 1.25, bx, by, 1.25, (ax + bx) / 2, (ay + by) / 2 - .85, 1.35); c.set(i === 4 ? PAL.me[0] : PAL.friends[i % 6][0]); for (let k = 0; k < 3; k++) fc.push(c.r, c.g, c.b); const o = .07, L = [[ax, ay], f((i + 1) / 9)]; fp.push(L[0][0], L[0][1] + o, 1.24, L[1][0], L[1][1] + o, 1.24, L[1][0], L[1][1] - .02, 1.24, L[0][0], L[0][1] + o, 1.24, L[1][0], L[1][1] - .02, 1.24, L[0][0], L[0][1] - .02, 1.24); c.set(PAL.navy); for (let k = 0; k < 6; k++) fc.push(c.r, c.g, c.b); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3)); G.add(new T.Mesh(fg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }))); scene.add(G);
  return { mesh: G, free() { scene.remove(G); G.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); } };
}
/* the cloud bed: one big soft pillow. set(x,y,z) = top centre, press(k, x, z, r): k 0..1 sinks up to 3 m under the star of radius r (k may go below 0 for the bounce) */
function makeCloudBed(scene, th, full, R = 26) {
  const g = new T.CircleGeometry(1, 48, 0, 6.2832), N = 40, P = [], I = []; for (let j = 0; j <= 18; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.28319, r = Math.pow(j / 18, .85); P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } for (let j = 0; j < 18; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setIndex(I); g.dispose();
  const u = { full: { value: full }, a: { value: raw(th.cloud[0]) }, b: { value: raw(th.cloud[1]) }, c: { value: raw(th.cloud[2]) }, sun: { value: V3(...th.sun).normalize() }, R: { value: R }, pr: { value: new T.Vector4(0, 0, 4, 0) } };
  const m = new T.Mesh(q, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: `uniform float R; uniform vec4 pr; varying vec3 n; varying vec2 p2; varying float dn;
float lob(float a){ return .86+.14*abs(sin(a*4.5+.6))*.9; } float H(vec2 p){ float r=length(p)/(R*lob(atan(p.y,p.x))); float h=R*.34*(sqrt(max(0.,1.-r*r))-1.); h+=(1.1*sin(p.x*.43+1.)*sin(p.y*.39+.4)+.45*sin(p.x*.9+p.y*.5)*sin(p.y*.83-p.x*.3))*(1.-r*r); float d=length(p-pr.xy)/pr.z; return h-pr.w*3.2*exp(-d*d*1.1)+pr.w*.9*exp(-(d-1.9)*(d-1.9)*3.); }
void main(){ vec2 k=position.xz, p=k*R*lob(atan(k.y,k.x))*.999; float e=.25, h=H(p); n=normalize(vec3(H(p-vec2(e,0.))-H(p+vec2(e,0.)),2.*e,H(p-vec2(0.,e))-H(p+vec2(0.,e)))); dn=length(k); float d=length(p-pr.xy)/pr.z; dn=max(dn*dn*dn*dn,clamp(pr.w,0.,1.)*.55*exp(-d*d*1.3)); p2=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,h,p.y,1.); }`,
    fragmentShader: 'uniform sampler2D full; uniform vec3 a,b,c,sun; varying vec3 n; varying vec2 p2; varying float dn; void main(){ float t=texture2D(full,vec2(p2.x,-p2.y)/90.).r; float l=.06+.66*dot(normalize(n),sun)+.55*(t-.55)-.40*dn; vec3 k=mix(c,b,smoothstep(.1,.42,l)); k=mix(k,a,smoothstep(.42,.72,l)); gl_FragColor=vec4(k,1.); }' })); m.frustumCulled = false; scene.add(m);
  return { mesh: m, set(x, y, z) { m.position.set(x, y, z); }, press(k, x = 0, z = 0, r = 4) { u.pr.value.set(x - m.position.x, z - m.position.z, r, k); }, free() { scene.remove(m); q.dispose(); m.material.dispose(); } };
}
/* person-shaped dents in a cloud sheet, one draw: [{x,y,z,rot,a}] rot = heading angle about y (0 = head toward -z) */
function makeDents(scene, th, max = 16) {
  const g = new T.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), ia = new T.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('iA', ia); const m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { lo: { value: raw(th.edge) }, mid: { value: raw(th.cloud[2]) }, hi: { value: raw(th.cloud[0]) } }, vertexShader: 'attribute float iA; varying vec2 p; varying float al; void main(){ p=position.xz; al=iA; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 lo,mid,hi; varying vec2 p; varying float al; float sg(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,e=b-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r; } float sm(float a,float b){ float h=clamp(.5+.5*(b-a)/.12,0.,1.); return mix(b,a,h)-.12*h*(1.-h); } float D(vec2 p){ vec2 q=vec2(abs(p.x),p.y); float d=length(q-vec2(0.,-.74))-.50; d=sm(d,sg(q,vec2(0.,-.2),vec2(0.,.3),.38)); d=sm(d,sg(q,vec2(.25,-.27),vec2(1.,-.82),.19)); return sm(d,sg(q,vec2(.18,.38),vec2(.56,1.05),.22)); } void main(){ float d=D(p), e=D(p+vec2(.10,.10))-d; float f=fwidth(d); float in_=smoothstep(f,-f,d); vec3 c=mix(mid,lo,.35+.45*smoothstep(-.02,.09,e)); float lip=smoothstep(.20,.06,d)*(1.-in_); c=mix(hi,c,in_); float a=max(in_*.9,lip)*al; if(a<.01) discard; gl_FragColor=vec4(c,a); }' }), max); m.frustumCulled = false; m.renderOrder = 3; m.count = 0; scene.add(m); const M = new T.Matrix4();
  return { mesh: m, set(list) { list.slice(0, max).forEach((q, i) => { m.setMatrixAt(i, M.makeRotationY(q.rot || 0).setPosition(q.x, q.y, q.z)); ia.array[i] = q.a === undefined ? 1 : q.a; }); m.count = Math.min(max, list.length); m.instanceMatrix.needsUpdate = ia.needsUpdate = true; } };
}

/* ------------------------------------------------ effects: one pool, one draw. Spawn once, the GPU moves them */
/* kind 0 flat ring, 1 petal, 2 star, 3 spark, 4 streak along its speed, 5 lens-facing ring, 6 cloud puff */
function makeFx(scene, th, max = 640) {
  const g = new T.PlaneGeometry(2, 2), mk = n => new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage), at = { iA: mk(), iB: mk(), iC: mk(), iD: mk() }; for (const k in at) g.setAttribute(k, at[k]); at.iA.array.fill(-1e6);
  const u = { uT: { value: 0 }, navy: { value: raw(PAL.navy) }, shade: { value: raw(th.cloud[1]) } };
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute vec4 iA,iB,iC,iD; uniform float uT; varying vec2 p; varying vec3 c; varying float k,kd; /* iA pos,birth iB vel,life iC rgb,kind iD size0,size1,drag,gravity */
void main(){ float t=uT-iA.w; k=t/iB.w; kd=iC.w; c=iC.rgb; p=position.xy; if(t<0.||k>=1.){ gl_Position=vec4(9.,9.,9.,1.); return; } float dg=iD.z, m=dg>.01?(1.-exp(-dg*t))/dg:t; vec3 w=iA.xyz+iB.xyz*m; w.y-=iD.w*t*t; float e=1.-(1.-k)*(1.-k), s=mix(iD.x,iD.y,e);
  if(kd<.5){ gl_Position=projectionMatrix*viewMatrix*vec4(w+vec3(p.x,0.,-p.y)*s,1.); return; } vec4 q=viewMatrix*vec4(w,1.);
  if(kd>3.5&&kd<4.5){ vec3 vv=mat3(viewMatrix)*iB.xyz; vec2 d=normalize(vv.xy+1e-4); q.xy+=d*p.y*(s*8.+min(1.6,length(vv.xy)*.07))+vec2(d.y,-d.x)*p.x*s; }
  else if(kd>.5&&kd<2.5){ float a=iA.x*7.+iA.z*3.+t*(kd<1.5?5.:4.); mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 z=p; if(kd<1.5) z.x*=.35+.65*abs(cos(t*6.+iA.z)); q.xy+=r*z*s; } else q.xy+=p*s;
  gl_Position=projectionMatrix*q; }`, fragmentShader: `uniform vec3 navy,shade; varying vec2 p; varying vec3 c; varying float k,kd; float S(float d){ float f=fwidth(d)+1e-4; return smoothstep(f,-f,d); }
void main(){ float r=length(p), a=0.; vec3 o=c; float fade=1.-smoothstep(.6,1.,k);
  if(kd<.5||(kd>4.5&&kd<5.5)){ float w=(kd<1.?.10:.085)*(1.-k)+.012; if(kd>.1&&kd<.5) w*=.4; float d=abs(r-.85)-w; a=S(d-.03)*mix(1.,.75,k); o=mix(mix(navy,c,smoothstep(.15,.6,k)),c,S(d)); if(kd>.1&&kd<.5) o=c; }
  else if(kd<1.5){ vec2 q=vec2(abs(p.x),p.y*.9); float d=length(q+vec2(.45,0.))-1.; float n=length(p-vec2(0.,1.02))-.20; d=max(d,-n); a=S(d); o=mix(c,mix(c,vec3(1.),.5),smoothstep(.5,-.8,p.y)); o=mix(mix(navy,c,.45),o,S(d+.10)); }
  else if(kd<2.5){ float an=atan(p.x,p.y); float d=r-(.58+.24*cos(an*5.)); a=S(d-.10); o=mix(navy,c,S(d)); }
  else if(kd<3.5){ float g=exp(-r*r*6.); a=max(g*.8,S(r-.34)); o=mix(c,vec3(1.),S(r-.18)*.85); }
  else if(kd<4.5){ a=(1.-abs(p.x))*smoothstep(-1.,.7,p.y)*smoothstep(1.,.85,p.y)*.9; o=mix(c,vec3(1.),.35*(1.-abs(p.x))); }
  else { float d=1e3; for(int i=0;i<6;i++){ float n=float(i)*1.047; d=min(d,length(p-vec2(cos(n),sin(n))*.45)-.42+.05*sin(n*3.)); } d=min(d,r-.5); a=smoothstep(.06,-.10,d); o=mix(shade,c,smoothstep(-.7,.5,p.y-p.x*.4)); }
  a*=fade; if(a<.01) discard; gl_FragColor=vec4(o,a); }` });
  const m = new T.InstancedMesh(g, mat, max); m.frustumCulled = false; m.renderOrder = 8; scene.add(m); let n = 0, now = 0, seed = 7; const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647, c = new T.Color();
  const one = (x, y, z, vx, vy, vz, life, color, kind, s0, s1, drag = 0, grav = 0, late = 0) => { const i = n++ % max; at.iA.array.set([x, y || 0, z, now + late], i * 4); at.iB.array.set([vx, vy, vz, life], i * 4); c.copy(raw(color)); at.iC.array.set([c.r, c.g, c.b, kind], i * 4); at.iD.array.set([s0, s1, drag, grav], i * 4); for (const k in at) at[k].needsUpdate = true; };
  return { mesh: m, one, update(t) { now = t; u.uT.value = t; }, clear() { at.iA.array.fill(-1e6); at.iA.needsUpdate = true; },
    /* hands meet at p. gold = a perfect one */ clap(p, color, gold) { one(p.x, p.y + .3, p.z, 0, 0, 0, .38, PAL.ok, 5, .4, gold ? 3.0 : 2.1); if (gold) one(p.x, p.y + .3, p.z, 0, 0, 0, .5, '#FFFFFF', 5, .2, 4.2, 0, 0, .06); for (let i = 0; i < (gold ? 12 : 6); i++) { const a = i * 6.283 / (gold ? 12 : 6) + .3; one(p.x, p.y + .4, p.z, Math.cos(a) * 7, 2 + rn() * 2, Math.sin(a) * 7, .55 + rn() * .15, i & 1 ? PAL.ok : color, 1, .34, .22, 3.5, 2); } },
    /* let go: the air catches */ open(p, r = 1.2) { one(p.x, p.y, p.z, 0, 3, 0, .30, '#FFFFFF', 0, r, r * 3.4); for (let i = 0; i < 10; i++) { const a = i * .6283; one(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, Math.cos(a) * 9, 9, Math.sin(a) * 9, .28, '#FFFFFF', 4, .05, .03, 3); } },
    /* too fast */ bump(p) { one(p.x, p.y, p.z, 0, 0, 0, .25, '#FFFFFF', 5, .5, 2.6); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; one(p.x, p.y + .5, p.z, Math.cos(a) * 6, 4, Math.sin(a) * 6, .7, '#FFF0B8', 2, .55, .45, 3, 3); } },
    /* golden push: call each frame for 0.6 s with everybody's position */ gold(list) { for (const p of list) one(p.x + rn() * .4 - .2, p.y + .5, p.z + rn() * .4 - .2, 0, 24, 0, .34, PAL.ok, 4, .13, .05, 4); },
    /* wind past the edges: one line, call 24 / 6 times a second */ wind(x, y, z, speed) { one(x, y, z, 0, speed, 0, .4, '#FFFFFF', 4, .06, .05); },
    /* through the hole: soft puffs rush by on both sides, stars if nobody was lost */ pass(p, r, clean) { for (let i = 0; i < 10; i++) { const s = i & 1 ? 1 : -1; one(p.x + s * (r + 2 + rn() * 2), p.y - 12 - rn() * 10, p.z - 6 + rn() * 12, s * 3, 46, 0, .5 + rn() * .15, th.cloud[0], 6, 2.2 + rn(), 3.4); } if (clean) for (let i = 0; i < 14; i++) { const a = i * .4488; one(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, Math.cos(a) * 5, 6, Math.sin(a) * 5, .8, i & 1 ? PAL.ok : '#FFF6E2', 2, .42, .25, 2, 1); } },
    /* the flower opens: petals in the friends' colours. list = positions with color, from the middle outward */ bloom(list) { list.forEach((q, i) => { const l = Math.hypot(q.x - list[0].x, q.z - list[0].z) || .01, late = i * .03; for (let j = 0; j < 3; j++) { const a = Math.atan2(q.z - list[0].z, q.x - list[0].x) + (rn() - .5) * 1.6; one(q.x, q.y + .6, q.z, Math.cos(a) * (5 + rn() * 5), 3 + rn() * 3, Math.sin(a) * (5 + rn() * 5), 1.6 + rn() * .9, q.color, 1, .75, .6, 2, .8, late); } if (i === 0) for (const [s, d] of [[9, 0], [15, .12]]) one(q.x, q.y - .5, q.z, 0, 0, 0, .7, '#FFFFFF', 0, 1, s, 0, 0, d); }); },
    /* a lantern lights */ lantern(p) { one(p.x, p.y, p.z, 0, 0, 0, .34, '#FFE3A0', 5, .5, 1.9); for (let i = 0; i < 4; i++) { const a = i * 1.571 + rn(); one(p.x, p.y, p.z, Math.cos(a) * 4, 3 + rn() * 2, Math.sin(a) * 4, .5, '#FFC060', 3, .22, .10, 3, 2); } },
    /* the whole swarm is lit. Call makeLanterns().wave() with it */ swarm(p, r = 12) { for (const [s, d] of [[1, 0], [1.5, .14]]) one(p.x, p.y - 1, p.z, 0, 0, 0, .85, d ? '#FFD9A0' : '#FFF3D0', .2, 1, r * s, 0, 0, d); for (let i = 0; i < 40; i++) { const a = i * 2.4, d = r * Math.sqrt((i + .5) / 40); one(p.x + Math.cos(a) * d, p.y - 2 + rn() * 2, p.z + Math.sin(a) * d, Math.cos(a) * 3, 7 + rn() * 7, Math.sin(a) * 3, 1.2 + rn() * .8, i % 3 ? '#FFC060' : '#FFF0C0', i % 4 ? 3 : 2, i % 4 ? .34 : .42, .12, 1.2, .6, d / 30); } },
    /* one burst of a firework made of `dots` [{x,y,z,color}] growing from centre o in `grow` s */ burst(o, dots, grow = 1.1, life = 2.2) { for (const q of dots) { const k = 3.2, v = k / (1 - Math.exp(-k * grow)), dx = q.x - o.x, dy = q.y - o.y, dz = q.z - o.z; one(o.x, o.y, o.z, dx * v, dy * v, dz * v, life * (.85 + rn() * .3), q.color, 3, q.s || 1, (q.s || 1) * .7, k, .6); if (q.tail) one(o.x + dx * .15, o.y + dy * .15, o.z + dz * .15, dx * v * .85, dy * v * .85, dz * v * .85, grow * .8, q.color, 4, (q.s || 1) * .22, .02, k); } } };
}
/* my own star written in the sky: cells [{x,z,color}] become a flower of light standing upright at `o`, `size` metres across. Returns dots for fx.burst */
function fireworkFlower(cells, o, size) { let e = 1; for (const q of cells) e = Math.max(e, Math.hypot(q.x, q.z)); const k = size / 2 / (e + 1.2), out = []; for (const q of cells) { const X = o.x + q.x * k, Y = o.y - q.z * k; out.push({ x: X, y: Y, z: o.z, color: q.color, s: size * .062 }); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .5; out.push({ x: X + Math.cos(a) * 1.15 * k, y: Y + Math.sin(a) * 1.15 * k, z: o.z, color: q.color, s: size * .030, tail: i % 2 === 0 }); } } return out; }
/* lightning: a jagged ribbon with side branches, one draw, plus the soft white flash (never above .35) as a second */
function makeBolt(scene) {
  const N = 22, B = 3, n = N + B * 7, g = new T.BufferGeometry(), P = new T.BufferAttribute(new Float32Array(n * 2 * 3), 3), D = new T.BufferAttribute(new Float32Array(n * 2 * 4), 4), I = []; let o = 0; for (const l of [N, 7, 7, 7]) { for (let i = 0; i < l - 1; i++) { const a = (o + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } o += l; } g.setAttribute('position', P); g.setAttribute('aD', D); g.setIndex(I);
  const u = { k: { value: 1 }, c: { value: raw(PAL.zap) } }, m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, uniforms: u, vertexShader: 'attribute vec4 aD; varying float s,h; void main(){ s=aD.x; h=aD.z; vec4 q=modelViewMatrix*vec4(position,1.); q.x+=aD.x*aD.y; gl_Position=projectionMatrix*q; }', fragmentShader: 'uniform float k; uniform vec3 c; varying float s,h; void main(){ float a=abs(s), core=smoothstep(.34,.24,a), edge=smoothstep(.62,.5,a), gl=pow(1.-a,1.6)*.55; float al=max(max(core,edge*.95),gl)*(1.-smoothstep(.45,1.,k))*step(h,k*9.); if(al<.01) discard; gl_FragColor=vec4(mix(c,vec3(1.),core),al); }' })); m.frustumCulled = false; m.renderOrder = 9; m.visible = false;
  const f = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { a: { value: 0 } }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor=vec4(.93,.97,1.,a); }' })); f.frustumCulled = false; f.renderOrder = 20; f.visible = false; scene.add(m, f); let t0 = -9;
  return { mesh: m, flash: f, /* from y1 (sky) down to y0 at x,z */ strike(x, y0, z, y1, t, rnd = Math.random) { t0 = t; let k = 0; const put = (X, Y, w, h) => { for (const s of [-1, 1]) { P.setXYZ(k, X, Y, z); D.setXYZW(k++, s, w, h, 0); } }, H = y1 - y0, pts = []; for (let i = 0; i < N; i++) { const q = i / (N - 1), j = i % 2 ? 1 : -1; const X = x + (i && i < N - 1 ? (rnd() * .7 + .3) * j * H * .035 : 0) + Math.sin(q * 5 + rnd()) * H * .02 * (1 - q); pts.push([X, y1 - q * H]); put(X, y1 - q * H, H * .020 * (1.1 - .5 * q), q); } for (let b = 0; b < B; b++) { const a = pts[5 + b * 5], s = b & 1 ? 1 : -1; for (let i = 0; i < 7; i++) put(a[0] + s * i * H * .028 + (i % 2 ? .012 : -.012) * H * (i ? 1 : 0), a[1] - i * H * .026, H * .011 * (1 - i / 7.5), (5 + b * 5) / N + i * .02); } P.needsUpdate = D.needsUpdate = true; },
    update(t) { const q = (t - t0) / .5; m.visible = q >= 0 && q < 1; u.k.value = q; const a = t - t0; f.material.uniforms.a.value = a >= 0 && a < .28 ? .35 * (1 - a / .28) : 0; f.visible = f.material.uniforms.a.value > .005; } };
}
/* ------------------------------------------------ sunset balloon festival */
/* hot-air balloons seen from above: a big soft cushion with sixteen gores, a friend can sit on the middle. One draw for all. Top of the cloth at pos, default radius 4 m */
const BALLOONS = [['#F27E72', '#FFF3DC', '#FFC98A'], ['#35A7A0', '#FFF3DC', '#FFC27A'], ['#9A7FDC', '#FFF3DC', '#FFB98F'], ['#5FA6EA', '#FFF3DC', '#F7A8BE']]; /* 0 stripes, 1 flower, 2 zigzag, 3 diamonds */
const balloonY = (d, press = 0) => { const a = Math.min(1, d); return Math.sqrt(1 - a * a) - 1 - press * .30 * Math.exp(-d * d * 7); }; /* height of the cloth at distance d (in radii) from the middle, in radii */
function makeBalloons(scene, th, max = 8) {
  const P = [], A = [], I = [], N = 32, prof = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.72; prof.push([Math.sin(a), Math.cos(a) - 1]); } prof.push([.80, -1.62], [.56, -1.98], [.33, -2.26]);
  prof.forEach(([r, y], j) => { for (let i = 0; i <= N; i++) { const a = i / N * 6.28319, g = i & 1 ? 1.035 : 1; P.push(Math.cos(a) * r * (1 + (g - 1) * Math.min(1, j / 4)), y, Math.sin(a) * r * (1 + (g - 1) * Math.min(1, j / 4))); A.push(0, j < 9 ? j / 8 * .78 : .78 + (j - 8) * .0733); } });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  const box = (x, y, z, w, h, d, k) => { const g = new T.BoxGeometry(w, h, d), o = P.length / 3, p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); A.push(k, 0); } for (const q of g.index.array) I.push(q + o); g.dispose(); };
  box(0, -2.92, 0, .46, .34, .46, 1); box(0, -2.74, 0, .54, .07, .54, 2); for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(s[0] * .22, -2.5, s[1] * .22, .02, .5, .02, 2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); { const n = g.attributes.normal; for (let j = 0; j < prof.length; j++) { const a = j * (N + 1), b = a + N, v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } for (let i = 0; i <= N; i++) n.setXYZ(i, 0, 1, 0); }
  const at = {}; for (const k of ['c1', 'c2', 'c3']) g.setAttribute(k, at[k] = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3)); for (const k of ['iD', 'iE']) g.setAttribute(k, at[k] = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4));
  const u = { uT: { value: 0 }, sun: { value: V3(...th.sun).normalize() }, light: { value: raw(th.light) }, shade: { value: raw(th.shade) }, rim: { value: raw(th.rim) }, navy: { value: raw(PAL.navy) }, haze: { value: raw(th.haze) } };
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: u, vertexShader: 'attribute vec2 aB; attribute vec3 c1,c2,c3; attribute vec4 iD,iE; uniform float uT; varying vec3 n,w,a,b,c,l; varying vec2 B; varying vec2 E; /* iD: press x,z,amount / kind  iE: glow, phase */ void main(){ vec3 p=position; l=p; n=normal; if(aB.x<.5){ float d=length(p.xz-iD.xy); float top=step(aB.y,.7); float s=iD.z*exp(-d*d*7.)*top; p.y-=.30*s; n=normalize(n-vec3(p.x-iD.x,0.,p.z-iD.y)*s*3.2); p.xz*=1.+.03*iD.z*smoothstep(.3,.8,aB.y); p*=1.+.006*sin(uT*1.3+iE.y); } vec4 q=instanceMatrix*vec4(p,1.); w=q.xyz; n=normalize(mat3(instanceMatrix)*n); a=c1; b=c2; c=c3; B=aB; E=vec2(iD.w,iE.x); gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `uniform vec3 sun,light,shade,rim,navy,haze; varying vec3 n,w,a,b,c,l; varying vec2 B,E; float S(float d){ float f=fwidth(d)+1e-4; return smoothstep(-f,f,d); }
void main(){ vec3 N=normalize(gl_FrontFacing?n:-n), V=normalize(cameraPosition-w), k; if(B.x>1.5) k=navy*1.3; else if(B.x>.5) k=vec3(.80,.52,.33)*(.9+.14*step(.5,fract(l.y*18.))); else {
  float an=atan(l.z,l.x), g=an*16./6.28319, e=abs(fract(g)-.5)*2., r=B.y, id=mod(floor(g)+16.,16.);
  if(E.x<.5){ k=mix(a,b,mod(id,2.)); k=mix(k,c,S(r-.60)*(1.-S(r-.68))*mod(id,2.)); }
  else if(E.x<1.5){ float pt=abs(sin(an*4.)); k=mix(a,b,S(.20+.34*pow(pt,.6)-r)); k=mix(k,c,S(.13+.13*pt-r)); k=mix(k,b,S(r-.70)*(1.-S(r-.77))); }
  else if(E.x<2.5){ float z=r-.07*(1.-e); k=a; k=mix(k,b,S(z-.22)*(1.-S(z-.34))); k=mix(k,c,S(z-.42)*(1.-S(z-.52))); k=mix(k,b,S(z-.62)*(1.-S(z-.70))); }
  else { float q=mod(floor(r*7.+1e-3),2.); vec2 d=vec2(e*.9,abs(fract(r*7.)-.5)*2.); k=mix(a,b,S(1.-d.x-d.y)*step(.14,r)); k=mix(k,mix(a,c,S(1.-d.x-d.y)),q*step(.14,r)); }
  k=mix(k,b,S(.085-r)); k*=1.-.22*smoothstep(.72,1.,e)*smoothstep(.05,.2,r); /* seams */
  vec3 t=normalize(vec3(-l.z,0.,l.x)+1e-5); N=normalize(N+t*(fract(g)-.5)*.75*smoothstep(.06,.3,r)); }
  float d=dot(N,sun); vec3 o=mix(k*mix(shade,vec3(1.),.45),k*light*1.05,smoothstep(-.25,.45,d)); float f=1.-max(0.,dot(N,V)); o+=rim*.30*pow(f,3.)*smoothstep(-.2,.5,d); if(B.x<.5){ o=mix(o,mix(k,vec3(1.,.80,.45),.5)*1.18,E.y*(.35+.5*smoothstep(.1,.8,B.y))); o=mix(o,o*vec3(.55,.48,.72),smoothstep(.72,1.,f)*.55); }
  o=mix(o,haze,smoothstep(160.,900.,distance(w,cameraPosition))*.6); gl_FragColor=vec4(min(o,1.),1.); }` }), max); m.frustumCulled = false; m.count = 0; scene.add(m); const M = new T.Matrix4(), Q = new T.Quaternion(), s3 = V3(), p3 = V3(), up = V3(0, 1, 0), c = new T.Color();
  return { mesh: m, tris: I.length / 3, update(t) { u.uT.value = t; }, /* [{x,y,z, r=4, kind 0..3, rot, press 0..1, px, pz (metres from the middle), glow 0..1, colors:[main,light,accent]}] */
    set(list) { const n = Math.min(max, list.length); for (let i = 0; i < n; i++) { const q = list[i], r = q.r || 4, k = (q.kind || 0) % 4, C = q.colors || BALLOONS[k]; m.setMatrixAt(i, M.compose(p3.set(q.x, q.y, q.z), Q.setFromAxisAngle(up, q.rot || 0), s3.setScalar(r))); ['c1', 'c2', 'c3'].forEach((a, j) => c.copy(raw(C[j])).toArray(at[a].array, i * 3)); const co = Math.cos(q.rot || 0), si = Math.sin(q.rot || 0), x = (q.px || 0) / r, z = (q.pz || 0) / r; at.iD.array.set([x * co - z * si, x * si + z * co, q.press || 0, k], i * 4); at.iE.array.set([q.glow || 0, i * 1.7, 0, 0], i * 4); } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; for (const k in at) at[k].needsUpdate = true; },
    /* where somebody sits: world height of the cloth under (x, z) */ top(q, x = q.x, z = q.z) { const r = q.r || 4; return q.y + r * balloonY(Math.hypot(x - q.x - (q.px || 0), z - q.z - (q.pz || 0)) < 1e-3 ? 0 : Math.hypot(x - q.x, z - q.z) / r, q.press || 0); }, free() { scene.remove(m); g.dispose(); m.material.dispose(); } };
}
/* paper lanterns, 1.6 m wide and never smaller than 16 px. Off: dark violet paper in a pale frame. On: orange light with a flame on the lid, a pop in size and a soft halo. Marked (letting go would light it): yellow rim. All movement is in the shader, so the CPU only writes when something changes. Two draws */
function makeLanterns(scene, th, max = 240, size = .8) {
  const P = [], A = [], I = [], N = 12, prof = [[.02, .90], [.62, .88], [.86, .74], [1, .35], [.98, -.3], [.84, -.82], [.50, -.98], [.02, -1.0]]; /* a pillow-soft square box of paper: top, sides, a little narrower below */
  for (const [r, y] of prof) for (let i = 0; i <= N; i++) { const a = i / N * 6.28319 + .7854, c = Math.cos(a), d = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 3.4) + Math.pow(Math.abs(d), 3.4), -1 / 3.4); P.push(c * r * k, y, d * r * k); A.push(0); } for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } { const o = P.length / 3; P.push(-.10, -1, 0, .10, -1, 0, 0, -2.0, 0); A.push(2, 2, 2); I.push(o, o + 1, o + 2); }
  const mk = () => new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage), iA = mk(), iB = mk(), iC = mk(); for (let i = 0; i < max; i++) iB.array.set([0, 1e9, 1e9, 0], i * 4);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(A, 1)); g.setIndex(I); const h = new T.InstancedBufferGeometry(); { const q = new T.PlaneGeometry(2, 2); h.setAttribute('position', q.attributes.position); h.setIndex(q.index); } for (const q of [g, h]) { q.setAttribute('iA', iA); q.setAttribute('iB', iB); q.setAttribute('iC', iC); q.instanceCount = 0; }
  const u = { uT: { value: 0 }, size: { value: size }, px: { value: 800 }, minPx: { value: 8 }, off1: { value: raw('#6A54B0') }, off2: { value: raw('#35286E') }, pale: { value: raw('#DCD2FF') }, ok: { value: raw(PAL.ok) }, on1: { value: raw('#FFF6C4') }, on2: { value: raw('#FF9838') }, sun: { value: V3(...th.sun).normalize() } };
  const V = `attribute vec4 iA,iB,iC; uniform float uT,size,px,minPx; varying float on,wv,mk; /* iA xyz phase, iB scale, lit at, wave at, rise, iC marked, ready */
vec3 place(out float s){ float t=uT-iB.y, k=clamp(t/.55,0.,1.), w=uT-iB.z; on=smoothstep(0.,.12,t); wv=w>0.?exp(-w*2.2):0.; vec3 c=iA.xyz; float rd=iC.y*(1.-on); mk=iC.x*(1.-on); c.y+=.16*sin(uT*1.1+iA.w*6.); c.x+=(.10*sin(uT*.7+iA.w*9.))+.11*rd*sin(uT*17.+iA.w*40.); if(w>0.) c.y+=iB.w*(w*w/(1.+w*.5)); s=size*iB.x*(1.+.16*rd+.10*mk+.75*sin(3.14159*pow(k,.6))*(1.-k)*step(0.,t)+.18*on+.9*(w>0.?sin(min(w*5.,3.14159)):0.)); vec4 v=viewMatrix*vec4(c,1.); s=iB.x<.001?0.:max(s,minPx*max(1.,-v.z)/px); return c; }`;
  const body = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: V + 'attribute float aK; varying vec3 n,p; varying float k; void main(){ float s; vec3 c=place(s); p=position; k=aK; float a=(iA.w-.5)*.7+.15*sin(uT*.8+iA.w*5.); mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 q=position; q.xz=r*q.xz; n=normalize(vec3(q.x,q.y*.55,q.z)); float tl=(.10+.16*iC.y*(1.-on))*sin(uT*mix(1.3,11.,iC.y)+iA.w*7.); q.x+=q.y*tl; gl_Position=projectionMatrix*viewMatrix*vec4(c+q*s*vec3(1.,.95,1.),1.); }', side: T.DoubleSide,
    fragmentShader: `uniform vec3 off1,off2,pale,ok,on1,on2,sun; varying vec3 n,p; varying float k,on,wv,mk; void main(){ float l=smoothstep(-.35,.6,dot(normalize(n),sun)); vec3 q=abs(p); float top=smoothstep(.70,.80,p.y); float e=mix(abs(q.x-q.z),abs(max(q.x,q.z)-.60),top); /* frame: four corners and a square on the lid */ float f=fwidth(e)+1e-4, wd=mix(.095,.16,mk), fr=smoothstep(wd+f,wd-f,e); vec2 m=p.xz;
  /* a flame on the lid, only when lit */ vec2 z=vec2(m.x,m.y-.08); float fw=.27*sqrt(max(0.,1.-pow(clamp((z.y-.10)/.36,-1.,1.),2.)))*smoothstep(-.52,.15,z.y); float pet=abs(z.x)-fw; float ff=fwidth(pet)+1e-4, fl=smoothstep(ff,-ff,pet)*step(-.5,z.y)*step(z.y,.46)*top;
  vec3 a=mix(off2,off1,l); a=mix(a,mix(pale*mix(.72,1.,l),ok,mk),fr); a=mix(a,ok,mk*.25); float hot=mix(smoothstep(1.3,.1,length(p.xy-vec2(0.,-.3))*.6+length(p.zy-vec2(0.,-.3))*.6),smoothstep(.95,.1,length(m)),top); vec3 b=mix(on2,on1,hot); b=mix(b,mix(vec3(1.,.95,.55),vec3(.98,.36,.14),smoothstep(-.10,.0,pet+.05*(z.y))),fl); b=mix(b,vec3(.80,.30,.16),fr*.85); vec3 c=mix(a,b,on); if(k>1.5) c=mix(pale*.8,vec3(.95,.36,.30),on); c+=wv*.25*on; gl_FragColor=vec4(min(c,1.),1.); }` }));
  const halo = new T.Mesh(h, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, vertexShader: V + 'varying vec2 q; void main(){ float s; vec3 c=place(s); q=position.xy; vec4 v=viewMatrix*vec4(c,1.); v.xy+=q*s*(3.1+1.0*wv)*step(.01,on); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 q; varying float on,wv; void main(){ float r=length(q); if(r>1.) discard; float a=(exp(-r*r*5.)-.0067)*on*(.72+.15*wv); gl_FragColor=vec4(vec3(1.,.58,.20)*a,1.); }' }));
  for (const m of [body, halo]) { m.frustumCulled = false; scene.add(m); } halo.renderOrder = 7; let now = 0, n = 0; const grow = i => { if (i >= n) { n = Math.min(max, i + 1); g.instanceCount = h.instanceCount = n; } }, dirty = () => { iA.needsUpdate = iB.needsUpdate = true; };
  const L = { mesh: body, halo, max, tris: I.length / 3, uniforms: u, /* cssH * pixelRatio is not needed: px = metres to CSS pixels at 1 m */ update(t, cssH = 844, fov = 60) { now = t; u.uT.value = t; u.px.value = cssH / 2 / Math.tan(fov * Math.PI / 360); },
    set(i, x, y, z, scale = 1, lit = false) { if (i >= max) return; grow(i); iA.array.set([x, y, z, (i * .618034) % 1], i * 4); iB.array.set([scale, lit ? now - 9 : 1e9, 1e9, 0], i * 4); iC.array.set([0, 0, 0, 0], i * 4); dirty(); iC.needsUpdate = true; },
    /* before lighting: marked = inside my shadow (yellow rim), ready = I am within 6 m of their height (they swell and shiver) */ hint(i, marked, ready) { const a = marked ? 1 : 0, b = ready ? 1 : 0; if (iC.array[i * 4] !== a || iC.array[i * 4 + 1] !== b) { iC.array[i * 4] = a; iC.array[i * 4 + 1] = b; iC.needsUpdate = true; } },
    move(i, x, y, z) { iA.array[i * 4] = x; iA.array[i * 4 + 1] = y; iA.array[i * 4 + 2] = z; iA.needsUpdate = true; }, hide(i) { iB.array[i * 4] = 0; iB.needsUpdate = true; }, isLit: i => iB.array[i * 4 + 1] < 1e8,
    /* somebody brushed it */ light(i, late = 0) { if (!L.isLit(i)) { iB.array[i * 4 + 1] = now + late; iB.needsUpdate = true; return true; } return false; },
    /* a whole swarm is done: a pulse runs outward from (x, z) at 30 m/s and they all rise. ids = lantern numbers */ wave(ids, x, z, rise = 1.6) { for (const i of ids) { const d = Math.hypot(iA.array[i * 4] - x, iA.array[i * 4 + 2] - z); iB.array[i * 4 + 2] = now + d / 30; iB.array[i * 4 + 3] = rise; } iB.needsUpdate = true; },
    clear() { n = 0; g.instanceCount = h.instanceCount = 0; }, free() { scene.remove(body, halo); for (const m of [body, halo]) { m.geometry.dispose(); m.material.dispose(); } } }; return L;
}
/* the last scene: a sky full of lit lanterns, near ones as paper lanterns, far ones as lights. One draw of flat pictures. update(t, k, x, y, z): k 0..1 lights them from the middle outward */
function makeLanternSky(scene, th, n = 900, seed = 5) {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.setAttribute('position', q.attributes.position); g.setIndex(q.index); const a = new Float32Array(n * 4); let s = seed; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const r = 34 + 420 * Math.pow(rn(), 1.1), b = rn() < .78 ? -1.5708 + (rn() - .5) * 1.5 : rn() * 6.28319; a.set([Math.cos(b) * r, rn(), Math.sin(b) * r, rn()], i * 4); } g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = { uT: { value: 0 }, k: { value: 0 }, o: { value: V3() }, px: { value: 800 } }, m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: u, vertexShader: 'attribute vec4 iA; uniform float uT,k,px; uniform vec3 o; varying vec2 q; varying float a,f; void main(){ float d=length(iA.xz), H=60.+d*.80; a=smoothstep(0.,.10,k*1.15-d/470.); f=iA.w; float y=fract(iA.y+uT*(2.+1.5*iA.w)/H); a*=smoothstep(0.,.08,y)*smoothstep(1.,.9,y); vec3 c=vec3(iA.x+3.*sin(uT*.3+iA.w*20.),(y-.36)*H,iA.z)+o; vec4 v=viewMatrix*vec4(c,1.); float s=max(.95+.5*iA.w,(2.6+2.2*iA.w*iA.w)*max(1.,-v.z)/px); q=position.xy*3.; v.xy+=position.xy*s*3.*step(.01,a); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying vec2 q; varying float a,f; void main(){ float r=length(q); vec2 p=q*vec2(1.,1.)+vec2(0.,.1); float w=mix(.60,.80,smoothstep(-1.,1.,p.y)); float d=max(abs(p.x)-w+.12*p.y*p.y,abs(p.y)-.92), e=fwidth(d); float b=smoothstep(e,-e,d); vec3 c=mix(vec3(1.,.52,.20),vec3(1.,.95,.72),smoothstep(1.,-.6,p.y+abs(p.x)*.5)); c*=1.-.35*step(.80,p.y); float h=(exp(-r*r*.55)-.007)*(.30+.12*f); vec3 o=mix(vec3(1.,.55,.22)*max(h,0.),c,b)*a; gl_FragColor=vec4(o,b*a); }' })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
  return { mesh: m, update(t, k = 1, x = 0, y = 0, z = 0, cssH = 844) { u.uT.value = t; u.k.value = k; u.o.value.set(x, y, z); u.px.value = cssH / 1.1547; m.visible = k > 0; }, free() { scene.remove(m); g.dispose(); m.material.dispose(); } };
}

/* ------------------------------------------------ wardrobe: nine outfits for me. Two are suits (colours + things sewn on), one is a trail. One draw each */
const SUITS = { 5: ['#F0476A', '#FFC9D6'], 8: ['#4B3FA8', '#FFE573'] };
function makeOutfits(scene, th) {
  const u = { uT: { value: 0 }, uO: { value: 1 }, sun: { value: V3(...th.sun).normalize() }, light: { value: raw(th.light) }, shade: { value: raw(th.shade) }, navy: { value: raw(PAL.navy) } };
  const mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: u, vertexShader: `attribute vec3 aC; attribute vec2 aM; uniform float uT,uO; varying vec3 n,c,l; varying vec2 M; /* aM: 0 stiff 1 cape 2 wing 3 ribbon 4 ear 5 star cape, how far from the fixed end */
void main(){ vec3 p=position; n=normal; float k=aM.y; M=aM; l=p; if(aM.x==1.||aM.x==5.){ float f=sin(uT*7.-k*4.+p.x*1.5); p.y+=k*k*(.10*f+.34*(1.-uO)); p.x*=mix(.62,1.,mix(1.,uO,k)); n=normalize(n+vec3(0.,0.,-.35*k*cos(uT*7.-k*4.))); } else if(aM.x==2.){ float a=(.30+.34*sin(uT*6.))*sign(p.x), x=p.x; p.x=x*cos(a); p.y+=abs(x)*abs(sin(a))*sign(a)*sign(x); n.xy+=vec2(-sin(a),0.); } else if(aM.x==3.){ float f=uT*6.-k*5.; p.y+=k*(.25*sin(f)+1.3*(1.-uO)); p.x+=k*.35*sin(f*.7); } else if(aM.x==4.){ p.z-=k*k*(.18+.10*sin(uT*5.+p.x*3.)+.25*(1.-uO)); }
  c=aC; n=mat3(modelMatrix)*n; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: `uniform vec3 sun,light,shade,navy; varying vec3 n,c,l; varying vec2 M; float star(vec2 p,float r){ float a=atan(p.x,p.y); return length(p)-r*(.72+.28*cos(a*5.)); }
void main(){ vec3 k=c; float f; if((M.x>.5&&M.x<1.5)||M.x>4.5){ vec2 q=vec2(l.x,M.y*1.9); if(M.x>4.5){ float d=1e3; d=min(d,star(q-vec2(0.,.95),.30)); d=min(d,star(q-vec2(-.40,1.45),.15)); d=min(d,star(q-vec2(.40,1.40),.18)); d=min(d,star(q-vec2(-.28,.50),.11)); d=min(d,star(q-vec2(.27,.46),.09)); f=fwidth(d); k=mix(k,vec3(1.,.90,.45),smoothstep(f,-f,d)); } else { vec2 e=q-vec2(0.,.95); float a=atan(e.y,e.x), d=length(e)-.30*(.55+.45*abs(cos(a*3.))); f=fwidth(d); k=mix(k,vec3(1.,.965,.886),smoothstep(f,-f,d)); d=length(e)-.08; k=mix(k,c,smoothstep(f,-f,d)); } float h=.93-M.y; f=fwidth(h); k=mix(k,vec3(1.,.965,.886),smoothstep(f,-f,h)); }
  vec3 N=normalize(gl_FrontFacing?n:-n); float d=dot(N,sun); vec3 o=mix(k*mix(shade,vec3(1.),.5),k*light*1.04,smoothstep(-.25,.3,d)); gl_FragColor=vec4(min(o,1.),1.); }` });
  const part = (L, g, c, x = 0, y = 0, z = 0, m = 0, ramp) => { if (g.index) g = g.toNonIndexed(); g.translate(x, y, z); const n = g.attributes.position.count, C = new Float32Array(n * 3), M = new Float32Array(n * 2), q = raw(c); for (let i = 0; i < n; i++) { C.set([q.r, q.g, q.b], i * 3); M[i * 2] = m; M[i * 2 + 1] = ramp ? ramp(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)) : 0; } L.push({ p: g.attributes.position.array, n: g.attributes.normal.array, C, M }); g.dispose(); };
  const join = L => { const g = new T.BufferGeometry(), cat = k => { const o = new Float32Array(L.reduce((s, a) => s + a[k].length, 0)); let i = 0; for (const a of L) { o.set(a[k], i); i += a[k].length; } return o; }; g.setAttribute('position', new T.BufferAttribute(cat('p'), 3)); g.setAttribute('normal', new T.BufferAttribute(cat('n'), 3)); g.setAttribute('aC', new T.BufferAttribute(cat('C'), 3)); g.setAttribute('aM', new T.BufferAttribute(cat('M'), 2)); const m = new T.Mesh(g, mat); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
  const ball = (r, x = 1, y = 1, z = 1, a = 9, b = 6) => new T.SphereGeometry(r, a, b).scale(x, y, z), cape = (c, clasp, m) => { const L = [], g = new T.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, k = p.getZ(i) + .5, w = .34 + .56 * Math.pow(k, .8); p.setXYZ(i, x * w, .56 + .17 * Math.sin(Math.min(1, k * 1.5) * 1.5708) - .16 * x * x * (1 - .9 * k) + .03 * Math.cos(x * 9) * k, -.38 + k * 1.75 + .07 * k * Math.abs(Math.cos(x * 4.7))); } g.computeVertexNormals(); part(L, g, c, 0, 0, 0, m, (x, y, z) => Math.min(1, Math.max(0, (z + .38) / 1.75))); part(L, new T.TorusGeometry(.36, .09, 6, 16).rotateX(.25), c, 0, .05, -.40); part(L, ball(.11, 1, .6, 1), clasp, 0, -.34, -.44); return join(L); };
  const o = {}; let L;
  o[0] = cape('#2C6BEA', '#FFD21F', 1); o[7] = cape('#6434C4', '#FFE573', 5);
  /* helmet: a shell with an opening for the face (head frame: face +z, top +y) */
  L = []; { const al = 1.74, tilt = -Math.PI / 2 + .50, Rr = .62; for (const [r, a, b, c] of [[Rr, 0, 6.28319, '#E5383B'], [Rr + .015, -.17, .34, '#FFF6E2'], [Rr + .015, Math.PI - .17, .34, '#FFF6E2']]) part(L, new T.SphereGeometry(r, b > 1 ? 18 : 2, 9, a + 1.5708, b, 0, al).rotateX(tilt), c); part(L, new T.TorusGeometry(Rr * Math.sin(al), .055, 7, 22).rotateX(Math.PI / 2).translate(0, Rr * Math.cos(al), 0).rotateX(tilt), '#D9302F'); } o[1] = join(L);
  /* rainbow trail from the boots */
  L = []; ['#EE3B3B', '#F2680F', '#FFC91F', '#1FA88F', '#2C6BEA', '#7B48D8'].forEach((c, i) => { const g = new T.PlaneGeometry(1, 1, 2, 12).rotateX(-Math.PI / 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = p.getZ(j) + .5, w = .17 * (1 - .15 * k) * (k > .9 ? 1 - (k - .9) * 6 : 1), x = (i - 2.5) * .172 * (1 + .55 * k); p.setXYZ(j, x + p.getX(j) * w * (1 + .55 * k), .05 + .06 * Math.cos((i - 2.5) * .5), .95 + k * (2.5 - .09 * Math.abs(i - 2.5) * 2)); } g.computeVertexNormals(); part(L, g, c, 0, 0, 0, 3, (x, y, z) => Math.max(0, (z - .95) / 2.5)); }); o[2] = join(L);
  L = []; for (const s of [-1, 1]) { const ear = (r, h, c, dz) => { const g = new T.SphereGeometry(r, 9, 8); g.scale(1, h / r, .55); g.rotateZ(-s * .20); part(L, g, c, s * .26, .84, dz, 4, (x, y) => Math.max(0, (y - .42) / .9)); }; ear(.17, .50, '#FFF6E2', 0); ear(.095, .37, '#FF8FB8', .065); } part(L, new T.TorusGeometry(.50, .045, 6, 18, Math.PI), '#FF8FB8', 0, .0, 0); o[3] = join(L);
  L = []; for (const s of [-1, 1]) for (const [x, z, a, b, r, c] of [[.72, .02, .62, .46, .5, '#E8418F'], [.58, .66, .44, .37, -.45, '#FF9A3D']]) { const w = (k, y, q) => { const g = new T.SphereGeometry(1, 14, 5).scale(a * k, .045, b * k); g.rotateY(s * r); part(L, g, q, s * x, .56 + y, z, 2, () => 1); }; w(1.08, 0, '#3A2A6E'); w(.96, .018, c); w(.52, .04, '#FFF0C8'); w(.24, .06, '#3A2A6E'); } part(L, ball(.09, 1, 1, 4.6), '#3A2A6E', 0, .56, .32); o[4] = join(L);
  /* strawberry: leaf collar and seeds on the back and arms */
  L = []; for (let i = 0; i < 9; i++) { const g = new T.ConeGeometry(.13, .46, 4).scale(1, 1, .45); g.rotateX(Math.PI / 2 - .35); g.translate(0, .36, .12); g.rotateZ(i * .698); part(L, g, i % 2 ? '#4FB35A' : '#3C9A50', 0, 0, -.40); } for (const [x, z] of [[-.33, .02], [.33, .02], [-.30, .26], [.30, .26], [-.36, -.18], [.36, -.18], [-.16, .42], [.16, .42], [0, .46]]) part(L, ball(.055, .75, .7, 1.35, 6, 4), '#FFF0B8', x, .34 * Math.sqrt(Math.max(0, 1 - (x / .44) ** 2)) + .05, z); o[5] = join(L);
  L = []; { const g = new T.CylinderGeometry(.40, .35, .20, 20, 1, true); part(L, g, '#FFC21F', 0, .50, -.02); part(L, new T.TorusGeometry(.36, .045, 6, 20).rotateX(Math.PI / 2), '#FFE08A', 0, .41, -.02); for (let i = 0; i < 7; i++) { const a = i * .8976 + 1.5708, x = Math.cos(a) * .395, z = Math.sin(a) * .395 - .02; part(L, new T.ConeGeometry(.12, .30, 4), '#FFC21F', x, .72, z); part(L, ball(.06, 1, 1, 1, 7, 5), ['#F2486E', '#3FA7F0', '#FFF6E2'][i % 3], x * 1.02, .89, z * 1.02); } part(L, ball(.09, .8, 1, .5, 8, 6), '#F2486E', 0, .51, .375); part(L, ball(.33, 1, .55, 1, 10, 6), '#C93A58', 0, .52, -.02); } o[6] = join(L);
  /* night sky suit: a moon on the back and stars sewn on */
  L = []; { const g = new T.TorusGeometry(.17, .075, 6, 14, 3.9); g.rotateX(-Math.PI / 2); g.rotateY(.5); part(L, g, '#FFE573', 0, .50, .06); for (const [x, z, r] of [[-.25, -.14, .07], [.25, -.10, .09], [-.29, .30, .09], [.27, .34, .07], [0, .44, .08]]) { const st = new T.CircleGeometry(r, 10), p = st.attributes.position; for (let i = 1; i < p.count; i++) { const k = i % 2 ? 1.25 : .55; p.setXY(i, p.getX(i) * k, p.getY(i) * k); } st.rotateX(-Math.PI / 2); part(L, st, '#FFF6E2', x, .35 * Math.sqrt(Math.max(0, 1 - (x / .44) ** 2)) + .05, z); } } o[8] = join(L);
  /* small hats that come with the two suits, worn only when nothing else is on the head */
  L = []; for (let i = 0; i < 6; i++) { const g = new T.SphereGeometry(.24, 7, 5).scale(.55, .16, 1.15); g.rotateX(.62); g.translate(0, -.02, .25); g.rotateY(i * 1.0472 + .5); part(L, g, i % 2 ? '#4FB35A' : '#3C9A50', 0, .55, 0); } part(L, new T.CylinderGeometry(.04, .06, .24, 6), '#3C9A50', 0, .68, 0); o['5h'] = join(L);
  L = []; { const g = new T.ConeGeometry(.47, .92, 14, 5, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / .92 + .5; p.setX(i, p.getX(i) + k * k * .50); p.setY(i, p.getY(i) - k * k * .30); } g.computeVertexNormals(); part(L, g, '#5E4FC4', 0, .78, -.04); part(L, new T.TorusGeometry(.45, .085, 6, 18).rotateX(Math.PI / 2), '#FFF6E2', 0, .33, -.04); const q = new T.SphereGeometry(.13, 8, 6); part(L, q, '#FFE573', .50, .94, -.04); } o['8h'] = join(L);
  const H = V3(0, .16, -.74), q = new T.Quaternion(), HEAD = { 1: 1, 3: 1, 6: 1, '5h': 1, '8h': 1 };
  return { parts: o, hide() { for (const k in o) o[k].visible = false; }, /* wear = outfit numbers; pos, quat, head, scale, open = the values given to people.add for me */
    set(wear, pos, quat, head, scale = 1, open = 1, t = 0) { u.uT.value = t; u.uO.value = Math.max(0, Math.min(1, open)); for (const k in o) { const m = o[k]; m.visible = k[1] === 'h' ? wear.includes(+k[0]) && !wear.some(w => HEAD[w]) : wear.includes(+k); if (!m.visible) continue; m.scale.setScalar(scale); if (HEAD[k]) { m.position.copy(H).multiplyScalar(scale).applyQuaternion(quat).add(pos); m.quaternion.copy(quat).multiply(head); } else { m.position.copy(pos); m.quaternion.copy(quat); } } }, suit: wear => SUITS[wear.find(w => SUITS[w])], free() { for (const k in o) { scene.remove(o[k]); o[k].geometry.dispose(); } mat.dispose(); } };
}
/* ------------------------------------------------ souvenir photo frame: white paper with a see-through window, drawn over the photo. jump = a THEMES key */
function drawPhotoFrame(cv, jump, w = 300, h = 470, pad = 6, foot = 76) {
  const d = Math.min(3, window.devicePixelRatio || 1); cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px'; const x = cv.getContext('2d'); x.scale(d, d); const N = PAL.navy, C = { morning: ['#FFF9EC', '#F2B9AE'], noon: ['#F3FCFC', '#7CCFE0'], sunset: ['#FFF4EA', '#F59A6C'], peaks: ['#F6F9FF', '#9DB6F0'], storm: ['#F4F6FA', '#7F93B4'], night: ['#F7F3FF', '#8A7CCB'] }[jump] || ['#FFF9EC', '#F2B9AE'];
  x.fillStyle = C[0]; x.fillRect(0, 0, w, h); x.fillStyle = C[1]; x.globalAlpha = .28; for (let i = 0; i < w; i += 14) x.fillRect(i, h - 5, 7, 5); x.globalAlpha = 1; const r = 7, a = pad, b = pad, W = w - 2 * pad, H = h - foot;
  const win = () => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + W, b, a + W, b + H, r); x.arcTo(a + W, b + H, a, b + H, r); x.arcTo(a, b + H, a, b, r); x.arcTo(a, b, a + W, b, r); x.closePath(); }; x.save(); x.globalCompositeOperation = 'destination-out'; win(); x.fill(); x.restore(); win(); x.strokeStyle = C[1]; x.lineWidth = 2.5; x.stroke();
  const dot = (X, Y, R, c, line = 2) => { x.beginPath(); x.arc(X, Y, R, 0, 7); x.fillStyle = c; x.fill(); if (line) { x.lineWidth = line; x.strokeStyle = N; x.stroke(); } }, path = (f, c, line = 2) => { x.beginPath(); f(); x.closePath(); x.fillStyle = c; x.fill(); if (line) { x.lineWidth = line; x.lineJoin = 'round'; x.strokeStyle = N; x.stroke(); } };
  const flower = (X, Y, R, c) => { for (const pass of [0, 1]) for (let i = 0; i < 6; i++) { const q = i * 1.0472; x.beginPath(); x.ellipse(X + Math.cos(q) * R * .55, Y + Math.sin(q) * R * .55, R * .42 + (pass ? 0 : 2), R * .27 + (pass ? 0 : 2), q, 0, 7); x.fillStyle = pass ? c : N; x.fill(); } dot(X, Y, R * .2, '#FFF6E2', 0); }, cloud = (X, Y, k, c) => { for (const e of [2, 0]) { x.fillStyle = e ? N : c; x.beginPath(); for (const [p, q, R] of [[-16, 2, 9], [-4, -6, 13], [12, 0, 11], [0, 5, 10]]) { x.moveTo(X + p * k + R * k + e, Y + q * k); x.arc(X + p * k, Y + q * k, R * k + e, 0, 7); } x.fill(); } };
  const balloon = (X, Y, k, c) => { path(() => { x.moveTo(X - 5 * k, Y + 17 * k); x.bezierCurveTo(X - 24 * k, Y, X - 17 * k, Y - 20 * k, X, Y - 20 * k); x.bezierCurveTo(X + 17 * k, Y - 20 * k, X + 24 * k, Y, X + 5 * k, Y + 17 * k); }, c); path(() => { x.moveTo(X - 2 * k, Y + 17 * k); x.bezierCurveTo(X - 9 * k, Y, X - 7 * k, Y - 20 * k, X, Y - 20 * k); x.bezierCurveTo(X + 7 * k, Y - 20 * k, X + 9 * k, Y, X + 2 * k, Y + 17 * k); }, '#FFF3DC', 0); path(() => x.rect(X - 5 * k, Y + 21 * k, 10 * k, 7 * k), '#C98652'); }, lamp = (X, Y, k) => { const g = x.createRadialGradient(X, Y, 2, X, Y, 22 * k); g.addColorStop(0, '#FFB14AAA'); g.addColorStop(1, '#FFB14A00'); x.fillStyle = g; x.fillRect(X - 24 * k, Y - 24 * k, 48 * k, 48 * k); path(() => x.ellipse(X, Y, 9 * k, 10 * k, 0, 0, 7), '#FFC25E'); path(() => x.rect(X - 4 * k, Y - 13 * k, 8 * k, 4 * k), '#B8452F'); };
  const star = (X, Y, R, c) => path(() => { for (let i = 0; i < 10; i++) { const q = i * .6283 - 1.5708, k = i % 2 ? R * .48 : R; x.lineTo(X + Math.cos(q) * k, Y + Math.sin(q) * k); } }, c);
  const Bt = b + H; if (jump === 'morning') { flower(22, 20, 17, '#FF8E7E'); flower(w - 20, Bt - 4, 20, '#B694FF'); flower(w - 52, Bt + 7, 11, '#FFC24A'); } else if (jump === 'noon') { path(() => { x.moveTo(w - 62, Bt + 6); x.quadraticCurveTo(w - 38, Bt + 18, w - 12, Bt + 6); }, '#FFF6E2'); path(() => { x.moveTo(w - 38, Bt + 2); x.lineTo(w - 38, Bt - 34); x.lineTo(w - 14, Bt + 2); }, '#FF8E7E'); path(() => { x.moveTo(w - 43, Bt + 2); x.lineTo(w - 43, Bt - 24); x.lineTo(w - 60, Bt + 2); }, '#FFF6E2'); dot(24, 22, 12, '#FFD98A'); for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(24 + Math.cos(i * .785) * 16, 22 + Math.sin(i * .785) * 16); x.lineTo(24 + Math.cos(i * .785) * 21, 22 + Math.sin(i * .785) * 21); x.stroke(); } }
  else if (jump === 'sunset') { balloon(28, 28, .95, '#F27E72'); lamp(w - 24, Bt - 6, 1.05); lamp(w - 54, Bt + 5, .72); } else if (jump === 'peaks') { path(() => { x.moveTo(w - 84, Bt + 10); x.lineTo(w - 52, Bt - 32); x.lineTo(w - 36, Bt - 12); x.lineTo(w - 24, Bt - 24); x.lineTo(w - 4, Bt + 10); }, '#8FA9EA'); path(() => { x.moveTo(w - 63, Bt - 17); x.lineTo(w - 52, Bt - 32); x.lineTo(w - 41, Bt - 18); x.lineTo(w - 48, Bt - 14); x.lineTo(w - 54, Bt - 20); }, '#FFFFFF'); cloud(26, 20, .95, '#FFFFFF'); }
  else if (jump === 'storm') { cloud(30, 20, 1.05, '#AEBDCB'); path(() => { [[w - 26, Bt - 34], [w - 44, Bt - 6], [w - 32, Bt - 6], [w - 40, Bt + 16], [w - 14, Bt - 14], [w - 27, Bt - 14], [w - 16, Bt - 34]].forEach(p => x.lineTo(...p)); }, '#7FE0FF'); } else if (jump === 'night') { star(24, 24, 15, '#FFE573'); for (let j = 0; j < 20; j++) { const i = j % 10, q = i * .6283; x.strokeStyle = j < 10 ? N : ['#FF7DB4', '#FFC02E', '#6FA2FF'][i % 3]; x.lineWidth = j < 10 ? 7.5 : 3.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(w - 26 + Math.cos(q) * 8, Bt - 6 + Math.sin(q) * 8); x.lineTo(w - 26 + Math.cos(q) * 19, Bt - 6 + Math.sin(q) * 19); x.stroke(); } star(w - 58, Bt + 7, 7, '#FFE573'); }
}
/* ------------------------------------------------ flat pictures for the HUD: a friend's face in a ring, and the two photo stamps */
function drawFace(cv, colors, face = 0, css = 44) { const d = Math.min(3, window.devicePixelRatio || 1); cv.width = cv.height = css * d; const x = cv.getContext('2d'), S = 256, src = (makePeople.faces || (makePeople.faces = faceSheet())).image; x.scale(css * d / 100, css * d / 100); const E = (X, Y, a, b, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, 7); x.fill(); };
  E(50, 50, 49, 49, PAL.navy); E(50, 50, 43, 43, colors[1]); E(50, 51, 40, 40, colors[0]); E(50, 57, 36, 31, PAL.cream); E(50, 58, 32, 27, PAL.skin); x.drawImage(src, face % 4 * S, (face / 4 | 0) * S, S, S, 18, 30, 64, 54); E(39, 21, 10, 8, PAL.cream); E(61, 21, 10, 8, PAL.cream); E(39, 21, 7, 5.5, '#54B8E8'); E(61, 21, 7, 5.5, '#54B8E8'); }
function drawStamp(cv, kind, css = 54) { const d = Math.min(3, window.devicePixelRatio || 1); cv.width = cv.height = css * d; const x = cv.getContext('2d'), c = kind === 'sun' ? PAL.bad : '#4D66C4'; x.scale(css * d / 100, css * d / 100); x.translate(50, 50); x.rotate(-.21); x.strokeStyle = x.fillStyle = c; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(0, 0, 44, 0, 7); x.stroke();
  if (kind === 'sun') { x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fill(); for (let i = 0; i < 8; i++) { const a = i * .7854; x.beginPath(); x.moveTo(Math.cos(a) * 23, Math.sin(a) * 23); x.lineTo(Math.cos(a) * 32, Math.sin(a) * 32); x.stroke(); } } else { x.beginPath(); for (const [X, Y, r] of [[-15, 4, 12], [0, -6, 16], [16, 3, 13], [0, 8, 10]]) { x.moveTo(X + r, Y); x.arc(X, Y, r, 0, 7); } x.fill(); x.fillRect(-16, 4, 33, 12); } }
window.SKYLOOK = { PAL, THEMES, POSE, personGeometry, personMaterial, faceSheet, makePeople, armPose, bodyQuat, headQuat, reach, grips, bakeFields, bakeCloudField, bakeCloudSprites, makeSky, makeGround, makeCloudSprites, makeSmoke, makeMark, makeTurn, makeHoop, bakeHole, makeFrame, makeCloudDeck, makeBadges, drawShape,
  JUMPS, bakeSea, bakePeaks, bakeCity, makeCanopies, umbrellaAt, makeDoor, makeCloudBed, makeDents, makeFx, makeBolt, fireworkFlower, drawFace, drawStamp,
  bakeValley, BALLOONS, balloonY, makeBalloons, makeLanterns, makeLanternSky, SUITS, makeOutfits, drawPhotoFrame };
})();
