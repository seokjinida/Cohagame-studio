/* blend-in: hiding spots as data. GREY BOX: simple clay shapes, final colours and measures.
 * Everything is in H (body height). Frame: x 0..2.05 to the right, y 0..2.4 downwards, as in design.md.
 * z is towards the owner's eye. A face or prop at any z is scaled so that it is SEEN exactly at its frame coordinates.
 *   faces: [colour, x0,y0,x1,y1, kind, extra]  later ones are drawn on top; kind only chooses how the front is dressed
 *          (all dressing stays within OKLab 4 of the colour, so it never costs score) and how deep the box behind it is
 *   props: real 3D pieces outside the places where the body fits
 *   blobs: [x, y, r] soft contact shadows
 * answer: for tests only. The rules find every place that works from the rendered picture. */
(function (root) {
'use strict';
const EYE = { x: 1.025, y: 0.35, d: 6 };        // looks straight along -z: fronts are exactly perpendicular to the view
const STR = { A: ['#E9BBC2', '#4B77AC'], C: ['#E9DF91', '#AB4A65'] }, PERIOD = 0.36;

const C2 = { glass: '#90F2F2', wall: '#9DC0E3', floor: '#B88144', rug: '#61805A', pot: '#186141', shelf: '#5A4636', pink: '#E79AB3', wood: '#C89058', lamp: '#F4D06F', green: '#6BA25A', red: '#C4453F', blue: '#3F5B9C', cream: '#F0CF85' };
const C3 = { wall: '#9CC6E6', shelf: '#5A4636', floor: '#97734A', red: '#B5354A', yellow: '#F0B714', blue: '#3F5B9C', wood: '#C79765', green: '#74A34E' };
const C4 = { shelf: '#653F17', mat: '#B88752', rug: '#62835F', pot: '#196443', navy: '#1B4EA8', yellow: '#E3AC38', purple: '#8F53B3', cloth: '#937F77', teal: '#149C91' };

const SPOTS = [
{ id: 'K1', room: '부엌', name: '냉장고 문', snack: 'candy', value: 1, whole: true, teach: ['pick'], clock: 0,
  looks: [{ snack: [1.66, 0.50], start: [1.02, 1.25], answer: [[0, 1.02, 1.25]], teachAt: [1.68, 1.42],
    faces: [['#F3E3C3', 0, 0, 2.05, 2.4, 'wall'], ['#8FD3BE', .07, -.5, 1.98, 2.5, 'fridge']],
    props: [['rbox', .185, .92, .10, .07, .78, .06, '#F4F1EA'], ['box', .30, 1.98, .02, .20, .24, .01, '#FFF9EC'], ['ball', .30, 1.88, .05, .028, '#D9483B'], ['ball', 1.80, 1.96, .05, .045, '#F2C14E'], ['ball', 1.70, 2.08, .05, .035, '#D9483B'],
      ['bowl', .55, -.42, .2, .16, '#F2C14E'], ['ball', .55, -.52, .2, .12, '#E98F6B'], ['cyl', 1.50, -.50, .2, .10, .24, '#D9705F']] }] },

{ id: 'L1', room: '거실', name: '창가 화분 옆', snack: 'candy', value: 1, teach: ['part'], clock: 0,
  looks: [{ snack: [1.60, .42], start: [1.10, 1.05], answer: [[0, 1.10, 1.05]],
    faces: [[C2.glass, 0, 0, 2.05, .55, 'glass'], [C2.wall, 0, .55, 2.05, 1.25, 'wall'], [C2.floor, 0, 1.25, 2.05, 1.95, 'floor'], [C2.rug, 0, 1.95, 2.05, 2.40, 'rug']],
    blobs: [[.22, 1.46, .20], [1.80, 1.62, .11]],
    props: [['box', 1.025, .515, .05, 2.8, .05, .12, '#F4F1EA'], ['box', .98, .0, .03, .035, 1.0, .05, '#F4F1EA'], ['curtain', .10, -.1, .10, .26, 1.2, '#F0CF85'], ['curtain', 1.98, -.1, .10, .24, 1.2, '#F0CF85'],
      ['pot', .22, 1.30, .22, .17, .30, '#B5523B'], ['ball', .20, .98, .22, .20, C2.pot], ['ball', .33, .84, .30, .13, '#20704D'], ['ball', .10, .80, .26, .15, '#134F35'], ['ball', .23, .70, .20, .11, C2.pot],
      ['frame', 1.76, .86, .02, .24, .28, '#C89058', '#F4F1EA'], ['ball', 1.80, 1.52, .3, .10, '#D9705F'], ['rbox', 1.86, 1.36, -.1, .3, .10, .2, '#E79AB3']] }] },

{ id: 'L2', room: '거실', name: '스탠드 옆', snack: 'candy', value: 1, teach: ['slide'], clock: 0,
  looks: [{ snack: [1.72, .42], start: [1.10, 1.25], answer: [[0, 1.10, 1.05]],
    faces: [[C2.shelf, 0, 0, 2.05, .55, 'shelf'], [C2.pink, 0, .55, 2.05, 1.25, 'wall'], [C2.wood, 0, 1.25, 2.05, 1.95, 'floor'], [C2.rug, 0, 1.95, 2.05, 2.40, 'rug']],
    blobs: [[.20, 1.47, .22], [1.82, 1.44, .15]],
    props: [['rbox', .12, .32, .12, .08, .38, .2, C2.red], ['rbox', .21, .35, .12, .08, .32, .2, C2.cream], ['rbox', .30, .30, .12, .09, .42, .2, C2.blue], ['rbox', .42, .36, .12, .09, .34, .2, C2.green, .22], ['jar', .78, .38, .15, .10, .22, '#7FC3AF'], ['ball', 1.12, .40, .15, .09, '#EB4D37'], ['bowl', 1.12, .45, .18, .13, '#F4F1EA'],
      ['cone', 1.82, .70, .20, .09, .17, .26, C2.lamp, 1], ['cyl', 1.82, 1.08, .20, .018, .56, '#8A6A3A'], ['cyl', 1.82, 1.41, .20, .12, .05, '#8A6A3A'],
      ['bowl', .20, 1.36, .25, .20, '#A8743F'], ['ball', .12, 1.20, .28, .10, '#EB4D37'], ['ball', .27, 1.18, .25, .11, '#F4F1EA'], ['ball', .19, 1.08, .25, .08, '#7FC3AF']] }] },

{ id: 'L4', room: '거실', name: '책 두 더미', snack: 'yakgwa', value: 2, clock: 30,
  looks: [{ snack: [1.02, .42], start: [.50, 1.05], answer: [[0, 1.54, 1.30]],
    faces: [[C2.wall, 0, 0, 2.05, 2.4, 'wall'],
      [C2.green, .04, .30, .98, .54, 'bookH', [0, .02]], [C2.red, .04, .54, .98, .90, 'bookH', [.015, 0]], [C2.blue, .04, .90, .98, 1.12, 'bookH', [-.02, .02]], [C2.cream, .04, 1.12, .98, 1.48, 'bookH', [.02, -.01]], [C2.green, .04, 1.48, .98, 1.72, 'bookH', [0, .025]], [C2.floor, .04, 1.72, .98, 2.40, 'crate'],
      [C2.green, 1.06, .62, 2.02, .78, 'bookH', [-.01, 0]], [C2.red, 1.06, .78, 2.02, 1.10, 'bookH', [0, .02]], [C2.blue, 1.06, 1.10, 2.02, 1.50, 'bookH', [.01, -.02]], [C2.cream, 1.06, 1.50, 2.02, 1.84, 'bookH', [-.015, .015]], [C2.green, 1.06, 1.84, 2.02, 2.04, 'bookH', [.01, 0]], [C2.floor, 1.06, 2.04, 2.02, 2.40, 'crate']],
    props: [['ball', .30, .17, -.2, .13, '#F4F1EA'], ['cone', .23, .05, -.2, .0, .05, .10, '#F4F1EA'], ['cone', .37, .05, -.2, .0, .05, .10, '#F4F1EA'], ['ball', .50, .22, -.2, .09, '#F4F1EA'], ['jar', 1.82, .50, -.2, .09, .20, '#EB4D37'], ['torus', 1.93, .50, -.2, .05, '#EB4D37'],
      ['frame', .42, -.38, -.4, .38, .30, '#C89058', '#F4D06F'], ['frame', 1.62, -.34, -.4, .30, .38, '#C89058', '#E79AB3']] }] },

{ id: 'C1', room: '아이 방', name: '걸린 수건', snack: 'candy', value: 1, turn: true, teach: ['turn'], clock: 0,
  looks: [{ snack: [1.60, .50], start: [1.02, 1.24], answer: [[1, 1.02, 1.24]],
    faces: [[C3.wall, 0, 0, 2.05, 2.4, 'wall'], [C3.floor, 0, 2.10, 2.05, 2.4, 'floor'], [C3.shelf, 0, .14, 2.05, .34, 'board'],
      [C3.red, .42, .62, .82, 1.95, 'towel'], [C3.yellow, .82, .62, 1.22, 1.95, 'towel'], [C3.blue, 1.22, .62, 1.62, 1.95, 'towel']],
    blobs: [[1.81, 2.18, .13], [.20, 2.19, .17]],
    props: [['rod', 1.02, .60, .06, .022, 1.42, '#F4F1EA'], ['ball', .31, .60, .06, .04, '#F4F1EA'], ['ball', 1.73, .60, .06, .04, '#F4F1EA'], ['peg', .50, .62, .10], ['peg', .74, .62, .10], ['peg', .90, .62, .10], ['peg', 1.14, .62, .10], ['peg', 1.30, .62, .10], ['peg', 1.54, .62, .10],
      ['jar', .20, .02, .0, .09, .22, '#EA99B9'], ['cyl', .46, .05, .0, .07, .16, '#F4F1EA'], ['rbox', .78, .02, .0, .16, .22, .2, '#DF5B2A'], ['ball', 1.20, .03, .0, .10, '#279393'], ['jar', 1.84, .0, .0, .10, .26, '#F4F1EA'],
      ['ball', 1.80, 2.08, .25, .10, '#F0B714'], ['ball', 1.88, 1.96, .28, .065, '#F0B714'], ['cone', 1.95, 1.97, .30, .0, .03, .06, '#DF5B2A'], ['bowl', .20, 2.10, .3, .17, '#EA99B9']] }] },

{ id: 'C5', room: '아이 방', name: '장난감 벽장', snack: 'cake', value: 3, turn: true, clock: 35,
  looks: [{ snack: [1.02, 1.22], start: [.55, .85], answer: [[1, .58, 1.87]],
    faces: [[C3.wood, 0, 0, 2.05, 2.4, 'cabinet'],
      [C3.red, .05, .16, .95, .50, 'toybox'], [C3.yellow, .05, .50, .95, .72, 'toybox'], [C3.blue, .05, .72, .95, 1.06, 'toybox'], [C3.green, .05, 1.06, .95, 1.26, 'toybox'],
      [C3.green, 1.02, .20, 1.32, 1.08, 'bookV'], [C3.red, 1.32, .20, 1.56, 1.08, 'bookV'], [C3.blue, 1.56, .20, 2.00, 1.08, 'bookV'],
      [C3.yellow, .05, 1.44, .38, 2.30, 'block'], [C3.green, .38, 1.44, .78, 2.30, 'block'], [C3.red, .78, 1.44, 1.12, 2.30, 'block'], [C3.blue, 1.12, 1.44, 1.28, 2.30, 'block'], [C3.yellow, 1.28, 1.44, 1.56, 2.30, 'block'], [C3.green, 1.56, 1.44, 1.96, 2.30, 'block']],
    blobs: [[1.60, 1.385, .20]],
    props: [['rbox', 1.60, 1.28, .10, .30, .09, .16, '#EA99B9'], ['rbox', 1.60, 1.21, .10, .16, .08, .14, '#F4F1EA'], ['wheel', 1.51, 1.345, .20, .04, '#4A3A33'], ['wheel', 1.69, 1.345, .20, .04, '#4A3A33'],
      ['ball', .42, -.22, .0, .16, '#C98F6A'], ['ball', .30, -.34, .0, .06, '#C98F6A'], ['ball', .54, -.34, .0, .06, '#C98F6A'], ['ball', .42, -.19, .14, .06, '#F3D9B8'], ['rbox', 1.02, -.12, .0, .22, .22, .2, '#279393'], ['ball', 1.55, -.15, .0, .15, '#DF5B2A'], ['cone', 1.88, -.16, .0, .0, .11, .28, '#EA99B9'], ['slab', 1.025, .02, .08, 2.6, .07, .2, '#A97B4C']] }] },

{ id: 'S1', room: '할머니 방', name: '줄무늬 벽지', snack: 'candy', value: 1, turn: true, teach: ['pattern'], clock: 0,
  looks: [{ snack: [1.86, .62], start: [1.02, .80], answer: [[0, 1.08, .76], [0, 1.08, 1.16]], teachAt: [1.70, .82],
    faces: [[C4.shelf, 0, 0, 2.05, .30, 'shelf'], ['A', 0, .30, 2.05, .96, 'paper', 0], [C4.mat, 0, .96, 2.05, 1.36, 'floor'], [C4.rug, 0, 1.36, 2.05, 1.76, 'rug'], [C4.mat, 0, 1.76, 2.05, 2.40, 'floor']],
    blobs: [[.15, 1.20, .17], [1.76, 1.80, .14]],
    props: [['pot', .15, 1.06, .18, .14, .26, '#8E3A5C'], ['ball', .14, .78, .18, .17, C4.pot], ['ball', .24, .64, .22, .11, '#217A54'], ['ball', .07, .60, .2, .12, '#134F35'],
      ['bowl', .55, .20, .12, .12, '#F4F1EA'], ['jar', .88, .14, .12, .09, .24, '#8E3A5C'], ['cyl', 1.18, .19, .12, .06, .14, '#D8A93F'], ['jar', 1.45, .15, .12, .08, .22, '#149C91'], ['slab', 1.025, .285, .10, 2.8, .035, .2, '#7D5426'],
      ['bowl', 1.76, 1.72, .3, .15, '#D8A93F'], ['ball', 1.76, 1.62, .3, .09, '#E9DF91']] }] },

{ id: 'S5', room: '할머니 방', name: '조각보', snack: 'cake', value: 3, turn: true, clock: 35,
  looks: [{ snack: [1.02, 1.20], start: [1.45, .60], answer: [[1, .83, 1.85]],
    faces: [[C4.cloth, 0, 0, 2.05, 2.4, 'cloth'],
      [C4.yellow, .05, .12, .35, .98, 'quilt'], ['C', .35, .12, .59, .98, 'quilt', .11], [C4.navy, .59, .12, .99, .98, 'quilt'],
      [C4.purple, 1.09, .08, 2.00, .42, 'quilt'], [C4.yellow, 1.09, .42, 2.00, .66, 'quilt'], [C4.navy, 1.09, .66, 2.00, 1.00, 'quilt'], [C4.teal, 1.09, 1.00, 2.00, 1.20, 'quilt'],
      [C4.navy, .05, 1.42, .29, 2.28, 'quilt'], [C4.purple, .29, 1.42, .63, 2.28, 'quilt'], ['A', .63, 1.42, 1.03, 2.28, 'quilt', .11], [C4.yellow, 1.03, 1.42, 1.37, 2.28, 'quilt'], [C4.teal, 1.37, 1.42, 1.52, 2.28, 'quilt'], [C4.navy, 1.52, 1.42, 1.99, 2.28, 'quilt'],
      ['A', .12, 1.09, .60, 1.32, 'quilt', .12]],
    props: [['rod', 1.025, -.02, .04, .018, 2.8, '#D8A93F'], ['peg', .12, .10, .06], ['peg', .92, .10, .06], ['peg', .17, 1.10, .06], ['peg', .55, 1.10, .06], ['peg', 1.16, .05, .06], ['peg', 1.93, .05, .06], ['rod', 1.025, 1.335, .04, .012, 2.8, '#D8A93F'], ['peg', .10, 1.395, .06], ['peg', .34, 1.395, .06], ['peg', 1.42, 1.395, .06], ['peg', 1.92, 1.395, .06],
      ['ball', .40, -.24, .2, .10, '#AB4A65'], ['cone', .40, -.12, .2, .02, .08, .14, '#AB4A65'], ['ball', 1.55, -.30, .2, .09, '#D8A93F'], ['cone', 1.55, -.18, .2, .02, .07, .14, '#D8A93F']] }] }
];

const SNACKS = {
  candy: { name: '사탕', unit: '알', color: '#E8506B' },
  yakgwa: { name: '약과', unit: '조각', color: '#B8702E' },
  cake: { name: '케이크', unit: '조각', color: '#F7D9DF' }
};

/* px geometry of a look in a scene area of w x h: the frame sits at the bottom, centred */
function geometry(look, w, h, H) {
  const fx = Math.round((w - 2.05 * H) / 2), fy = Math.round(h - 2.4 * H), px = p => ({ x: Math.round(fx + p[0] * H), y: Math.round(fy + p[1] * H) });
  return { H, w, h, fx, fy, snack: px(look.snack), start: px(look.start), R: Math.round(1.05 * H) };
}
/* frame coordinates -> px */
const project = (geo, x, y) => [geo.fx + x * geo.H, geo.fy + y * geo.H];
/* patterned faces, as the measure needs them (px); the index is the pattern id */
function patterns(look, geo) {
  const out = [null]; for (const f of look.faces) if (STR[f[0]]) { const per = PERIOD * geo.H, o = project(geo, f[6] || 0, f[6] || 0); f.id = out.length; out.push({ axis: 'x', px: per, py: per, ox: o[0], oy: o[1], name: f[0] }); }
  return out;
}
const api = { EYE, SPOTS, SNACKS, STR, PERIOD, geometry, project, patterns };
root.BlendSpots = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
