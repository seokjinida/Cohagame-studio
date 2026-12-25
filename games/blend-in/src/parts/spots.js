/* blend-in: hiding spots as data. GREY BOX: plain shapes, final colours and measures.
 * World units: 1 = 100px at body height 230 (body H = 2.3). z = 0 is the plane the body sticks to,
 * the owner's eye looks straight along -z, so walls are exactly perpendicular to the view.
 * Boxes are given by the centre x,y of their FRONT face, the front z, and size [w,h,depth].
 * slide: how far the body may move from its start, in H (up/down/left/right).
 * answer: only for tests and hints shown by tests; the measure never reads it. */
(function (root) {
'use strict';
const H = 2.3;
const EYE = { x: 0, y: 2.2, d: 14 };
const SKY = '#9CC6E6', FLOOR = '#B9794A', PINK = '#F2A7B5', CREAM = '#FFF3DF', BLUE = '#5B7FC7';
const MUST = '#E0A93B', BRICK = '#B5523B', NAVY = '#3F5B8C', TEAL = '#3E8E8C';
const WALLP = { kind: 'stripes', axis: 'x', period: 0.80, colors: [PINK, CREAM] };

/* L6 stack: thickness in H, from the top */
const stackTop = 1.53;
const cushions = (() => { let y = stackTop; return [[MUST, .36, 3.62], [BRICK, .40, 3.76], [NAVY, .34, 3.66], [MUST, .20, 3.74], [TEAL, .24, 3.60]].map(([c, t, w], i) => { const h = t * H, b = { t: 'box', at: [[0.02, -0.03, 0.03, 0, -0.02][i], y - h / 2, 0], size: [w, h, 3], c, cushion: 1 }; y -= h; return b; }); })();

const SPOTS = [
{ id: 'K1', room: '부엌', name: '냉장고 문', snack: 'candy', value: 1, whole: true, teach: ['pick'], clock: 0,
  back: '#F3E3C3',
  looks: [{ start: [0, 0.02], slide: { up: .26, down: .26, left: .26, right: .26 }, answer: { shift: [0, 0], pick: [[-1.3, -.9], [-1.3, -.9], [-1.3, -.9]] },
    teachAt: { pick: [1.32, -0.75] } }],
  shelf: [1.45, 2.02],
  set: [
    { t: 'box', at: [0, 0, -1.6], size: [16, 22, .2], c: '#F3E3C3' },
    { t: 'floor', y: -4.2, c: '#C98F6A' },
    { t: 'box', at: [0, -0.7, 0], size: [3.56, 6.6, 1.5], c: '#8FD3BE', cast: 1 },
    { t: 'box', at: [0, -2.32, 0.01], size: [3.56, .035, .02], c: '#6FB09C' },
    { t: 'box', at: [-1.68, .9, .16], size: [.08, 1.5, .12], c: '#F4F1EA' },
    { t: 'box', at: [-3.6, -2.4, .3], size: [2.6, 3.4, 1.6], c: '#F2C14E', cast: 1 },
    { t: 'box', at: [3.4, -2.6, .3], size: [2.2, 3.0, 1.6], c: '#E98F6B', cast: 1 }
  ] },

{ id: 'L2', room: '거실', name: '화분 옆', snack: 'candy', value: 1, teach: ['part', 'slide'], clock: 1,
  back: SKY,
  looks: [{ start: [0, 0], slide: { up: .24, down: .22, left: .26, right: .26 }, answer: { shift: [0, .20], pick: [[1.35, .9], [1.35, .9], [1.35, -.9]] },
    teachAt: { drag: [1.42, -0.62], part: 2 } }],
  shelf: [1.45, 2.02],
  set: [
    { t: 'box', at: [0, 5, 0], size: [16, 10, .2], c: SKY },
    { t: 'floor', y: 0, c: FLOOR },
    { t: 'cyl', at: [-2.02, -.02, .5], r: .3, h: .62, c: '#F4F1EA', cast: 1 },
    { t: 'ball', at: [-2.0, .72, .5], r: .42, c: '#4F8A5B', cast: 1 },
    { t: 'ball', at: [-2.12, 1.25, .45], r: .32, c: '#5E9C68', cast: 1 },
    { t: 'box', at: [3.6, .9, 1.2], size: [2.2, 1.9, 1.2], c: '#D9705F' }
  ] },

{ id: 'L6', room: '거실', name: '방석 더미', snack: 'cake', value: 3, clock: 1,
  back: SKY,
  /* answer: body top 0.06H below the top of the stack; the start is 0.40H lower */
  looks: [{ start: [0, stackTop - (.06 + .5 + .40) * H], slide: { up: .46, down: .04, left: .26, right: .26 }, answer: { shift: [0, .40], pick: [[-1.3, 1.1], [-1.3, .3], [-1.3, -.6]] } }],
  shelf: [1.32, 1.98],
  set: [
    { t: 'box', at: [0, 5, -3.2], size: [18, 16, .2], c: SKY },
    { t: 'floor', y: -2.02, c: FLOOR },
    ...cushions,
    { t: 'box', at: [-4.2, -.6, -1], size: [2.4, 2.8, 1.6], c: '#EADBC4', cast: 1 }
  ] },

{ id: 'C4', room: '아이 방', name: '침대 머리맡', snack: 'yakgwa', value: 2, teach: ['pattern'], clock: 1,
  back: CREAM,
  looks: [{ start: [0, 0], slide: { up: .23, down: .21, left: .26, right: .26 }, answer: { shift: [.40 * .80 / H, .20], pick: [[1.4, .9], [1.4, .9], [1.4, -.9]] },
    teachAt: { drag: [1.42, 0.62], part: 0 } }],
  shelf: [1.45, 2.02],
  set: [
    { t: 'box', at: [0, 4, -.06], size: [16, 14, .2], c: CREAM, tex: Object.assign({ origin: .40 * .80 }, WALLP) },
    { t: 'floor', y: -4.0, c: '#D9A77A' },
    { t: 'box', at: [0, -1.25, 0], size: [5.4, 2.5, .06], c: BLUE, cast: 1 },
    { t: 'box', at: [0, -2.75, .5], size: [5.4, 1.0, .5], c: '#F6C945', cast: 1 },
    { t: 'ball', at: [3.3, .3, .3], r: .5, c: '#F6C945', cast: 1 }
  ] },

{ id: 'S5', room: '할머니 방', name: '스탠드 아래', snack: 'cake', value: 3, clock: 1,
  back: '#2C3350',
  looks: [{ start: [.16, -.05], slide: { up: .24, down: .04, left: .26, right: .26 }, answer: { shift: [0, .16], pick: [[1.35, 1.05], [1.35, .3], [1.35, -.5]] } }],
  shelf: [1.32, 2.04],
  set: [
    { t: 'box', at: [0, 1, 0], size: [16, 16, .2], c: '#3C4668', tex: { kind: 'lamplight', bright: '#8C86A0', shade: '#3C4668', edge: -.05 + (.16 + .20) * H, soft: .12, cx: .05, flat: 1.25, fall: .12 } },
    { t: 'floor', y: -4.2, c: '#6B4A2C' },
    { t: 'box', at: [0, -.05 + (.16 - .20) * H - 1.2, .02], size: [5.6, 2.4, .02], c: '#C98F4E' },
    { t: 'cyl', at: [-1.70, -.30, .5], r: .17, h: .34, c: '#8A6A3A', cast: 0 },
    { t: 'cyl', at: [-1.70, .15, .5], r: .035, h: .9, c: '#8A6A3A', cast: 0 },
    { t: 'cone', at: [-1.70, .78, .5], r0: .20, r1: .31, h: .5, c: '#FFE2A0', glow: 1 }
  ] }
];

const SNACKS = {
  candy: { name: '사탕', unit: '알', color: '#E8506B' },
  yakgwa: { name: '약과', unit: '조각', color: '#B8702E' },
  cake: { name: '케이크', unit: '조각', color: '#F7D9DF' }
};

/* px layout of a look: base scale s (px per world unit), start centre, slide range in px */
function geometry(look, w, h, bodyH) {
  const s = bodyH / H, cx = Math.round(w / 2), cy = Math.round(h / 2), S = look.slide;
  return { s, cx, cy, bx: Math.round(cx + look.start[0] * s), by: Math.round(cy - look.start[1] * s),
    range: { x0: -Math.round(S.left * bodyH), x1: Math.round(S.right * bodyH), y0: -Math.round(S.up * bodyH), y1: Math.round(S.down * bodyH) } };
}
/* world point -> px in the scene area (z towards the eye) */
function project(geo, x, y, z) {
  const k = EYE.d / (EYE.d - (z || 0));
  return [geo.cx + (EYE.x + (x - EYE.x) * k) * geo.s, geo.cy - (EYE.y + (y - EYE.y) * k) * geo.s];
}
/* patterned faces of a set, as the measure needs them (px) */
function patterns(spot, geo) {
  const out = [null];
  for (const p of spot.set) if (p.tex && p.tex.kind === 'stripes') {
    const k = EYE.d / (EYE.d - p.at[2]), o = project(geo, p.tex.origin || 0, p.tex.origin || 0, p.at[2]);
    out.push({ axis: p.tex.axis, px: p.tex.period * k * geo.s, py: p.tex.period * k * geo.s, ox: o[0], oy: o[1] });
  }
  return out;
}
const api = { H, EYE, SPOTS, SNACKS, geometry, project, patterns };
root.BlendSpots = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
