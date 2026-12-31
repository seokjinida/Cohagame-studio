/* blend-in: rooms and hiding spots as data (design.md, "배경 자료"). Everything is in H (body height).
 * Frame: x 0..2.05 to the right, y 0..2.4 downwards.
 *   faces: `colour x0,y0~x1,y1 kind @origin / ...`  later ones are drawn on top. Colour names, what a kind looks like,
 *          props, light: all in look.js (the art side). A face is exactly as big as the owner SEES it.
 *   start: where the body lands; again: where it lands when the candy is put out a second time. answer [pose, x, y]: near the right place;
 *   the game looks for the exact place around it (lessons, the arrow and the dotted place after being seen), and the tests use it.
 * No spot has rules of its own: teach only chooses which hint is shown and when the footsteps begin. */
(function (root) {
'use strict';
const LOOK = root.BlendLook || require('./look.js'), { PAL, STR, PERIOD } = LOOK;
const EYE = { x: 1.025, y: 0.35, d: 6 };        // looks straight along -z: fronts are exactly perpendicular to the view

const ROOMS = [
  { name: '부엌', belly: 6, teach: ['K1', 'K2'], pick: ['K3', 'K4', 'K5'], candy: 'K3' },
  { name: '거실', belly: 8, teach: [], pick: ['L1', 'L2', 'L3', 'L4', 'L5'], candy: 'L1' },
  { name: '아이 방', belly: 7, teach: ['C1'], pick: ['C2', 'C3', 'C4', 'C5'], candy: 'C2' },
  { name: '할머니 방', belly: 7, teach: ['S1'], pick: ['S4', 'S3', 'S2', 'S5'], candy: 'S4' },
  { name: '잔칫상', belly: 3, teach: [], pick: ['T'], feast: true }
];
const SPOTS = [
{ id: 'K1', room: 0, name: '냉장고', snack: 'candy', value: 1, teach: 'tap',
  looks: [{ snack: [1.66, 0.50], start: [1.02, 1.25], answer: [0, 1.02, 1.25],
    faces: `민트 0,0~2.05,1.45 fridge / 버터 0,1.45~2.05,2.4 fridge` }] },
{ id: 'K2', room: 0, name: '조리대', snack: 'candy', value: 1, teach: 'slide',
  looks: [{ snack: [1.74, 0.36], start: [1.20, 1.25], answer: [0, 1.2, 1.05],
    faces: `선반 0,0~2.05,.55 shelf / 타일 0,.55~2.05,1.25 tile / 조리대 0,1.25~2.05,1.95 counter / 바닥 0,1.95~2.05,2.4 floor / 유리병 .44,.1~.68,.55 jar /
      버터통 .8,.24~1.1,.55 jar / 냄비 1.2,.16~1.5,.55 jar / 국자 1.56,.6~2.02,1.1 ladle` }] },
{ id: 'K3', room: 0, name: '찬장 문', snack: 'candy', value: 1,
  looks: [{ snack: [1.30, 0.90], start: [1.02, 0.62], again: [1.55, 1.85], answer: [0, 1.11, 1.43],
    faces: `틀 0,0~2.05,2.4 cabinet / 버터 .03,.06~1,.86 door / 민트 1.05,.06~2.02,.86 door / 다홍 .03,.91~.62,1.98 door / 연두 .715,.92~1.54,1.92 door /
      민트 1.63,.91~2.02,1.98 door / 남색 .03,2.04~1.1,2.37 door / 버터 1.16,2.04~2.02,2.37 door` }] },
{ id: 'K4', room: 0, name: '도마와 꽃병', snack: 'yakgwa', value: 2,
  looks: [{ snack: [1.02, 0.72], start: [0.52, 1.30], answer: [0, 1.25, 1.35],
    faces: `선반 0,0~2.05,.61 shelf / 타일 0,.61~2.05,1.15 tile / 조리대 0,1.15~2.05,1.87 counter / 바닥 0,1.87~2.05,2.4 floor / 도마 .67,.72~.84,1.78 plank /
      꽃병 1.69,.8~1.89,1.6 front / 접시 .1,.12~.52,.61 jar / 냄비 1.2,.2~1.74,.61 jar / 쌀통 1.1,1.92~1.48,2.4 front / 쌀통 .12,1.92~.46,2.4 front` }] },
{ id: 'K5', room: 0, name: '통 한 더미', snack: 'yakgwa', value: 2,
  looks: [{ snack: [1.72, 1.02], start: [1.00, 1.62], answer: [0, 1, 0.66],
    faces: `벽 0,0~2.05,2.4 wall / 버터 .58,.1~1.45,.46 tin / 빨강 .58,.46~1.45,.86 tin / 남색 .58,.86~1.45,1.17 tin / 민트 .58,1.17~1.45,1.39 tin / 빨강 .58,1.39~1.45,1.68 tin /
      버터 .58,1.68~1.45,1.92 tin / 초록 .58,1.92~1.45,2.18 tin` }] },
{ id: 'L1', room: 1, name: '쿠션 두 더미', snack: 'candy', value: 1,
  looks: [{ snack: [1.02, 1.05], start: [0.55, 0.80], again: [.46, 1.85], answer: [0, 1.56, 1.32],
    faces: `벽 0,0~2.05,2.4 wall / 스탠드 .8,.1~1.02,2.3 plank / 분홍 .08,.16~.66,.68 cushion / 크림 .08,.68~.66,1.14 cushion / 초록 .08,1.14~.66,1.86 cushion /
      분홍 .08,1.86~.66,2.36 cushion / 빨강 1.14,.12~1.99,.47 cushion / 파랑 1.14,.47~1.99,.61 cushion / 크림 1.14,.61~1.99,1.12 cushion /
      초록 1.14,1.12~1.99,1.84 cushion / 빨강 1.14,1.84~1.99,1.99 cushion / 크림 1.14,1.99~1.99,2.3 cushion` }] },
{ id: 'L2', room: 1, name: '빨간 의자들', snack: 'yakgwa', value: 2,
  looks: [{ snack: [1.02, 0.62], start: [0.62, 1.42], answer: [0, 1.54, 1.1],
    faces: `유리창 0,0~2.05,.6 glass / 벽 0,.6~2.05,1.22 wall / 마루 0,1.22~2.05,1.82 floor / 깔개 0,1.82~2.05,2.06 rug / 마루 0,2.06~2.05,2.4 floor / 빨강 .05,.9~.5,1.3 chair /
      빨강 .63,.62~.98,1.3 chair / 빨강 1.14,.9~2,1.3 chair / 액자 1.4,.06~1.84,.52 frame` }] },
{ id: 'L3', room: 1, name: '서랍장', snack: 'cake', value: 3,
  looks: [{ snack: [1.04, 1.20], start: [1.55, 0.80], answer: [0, 0.47, 1.45],
    faces: `벽 0,0~2.05,2.4 wall / 초록 .05,.13~.95,.51 drawer / 파랑 .05,.51~.95,.75 drawer / 크림 .05,.75~.95,.95 drawer / 빨강 .05,.95~.95,1.25 drawer /
      파랑 .05,1.25~.95,1.41 drawer / 파랑 .05,1.41~.95,1.65 drawer / 초록 .05,1.65~.95,1.95 drawer / 크림 .05,1.95~.95,2.16 drawer / 파랑 1.13,.13~2,.7 drawer /
      빨강 1.13,.7~2,.91 drawer / 초록 1.13,.91~2,1.48 drawer / 크림 1.13,1.48~2,1.68 drawer / 빨강 1.13,1.68~2,2.18 drawer` }] },
{ id: 'L4', room: 1, name: '책 두 더미', snack: 'yakgwa', value: 2,
  looks: [{ snack: [1.02, 0.42], start: [0.50, 1.05], answer: [0, 1.54, 1.3],
    faces: `벽 0,0~2.05,2.4 wall / 초록 .04,.3~.98,.54 bookH / 빨강 .04,.54~.98,.9 bookH / 파랑 .04,.9~.98,1.12 bookH / 크림 .04,1.12~.98,1.48 bookH /
      초록 .04,1.48~.98,1.72 bookH / 마루 .04,1.72~.98,2.4 crate / 초록 1.12,.62~1.99,.78 bookH / 빨강 1.12,.78~1.99,1.1 bookH / 파랑 1.12,1.1~1.99,1.5 bookH /
      크림 1.12,1.5~1.99,1.84 bookH / 초록 1.12,1.84~1.99,2.04 bookH / 마루 1.12,2.04~1.99,2.4 crate` }] },
{ id: 'L5', room: 1, name: '네 칸 장식장', snack: 'yakgwa', value: 2,
  looks: [{ snack: [1.02, 1.16], start: [1.02, 0.75], answer: [0, 0.47, 1.77],
    faces: `나무 0,0~2.05,2.4 cabinet / 크림 .06,.08~.96,.44 bookH / 빨강 .06,.44~.96,.69 bookH / 초록 .06,.69~.96,1.08 bookH / 초록 1.24,.08~1.8,.4 bookH / 크림 1.24,.4~1.8,.8 bookH /
      파랑 1.24,.8~1.8,1.12 bookH / 빨강 .07,1.26~.94,1.57 bookH / 초록 .07,1.57~.94,1.97 bookH / 파랑 .07,1.97~.94,2.3 bookH / 파랑 1.08,1.26~1.99,1.42 bookH /
      크림 1.08,1.42~1.99,2 bookH / 빨강 1.08,2~1.99,2.18 bookH / 파랑 1.08,2.18~1.99,2.28 bookH` }] },
{ id: 'C1', room: 2, name: '걸린 수건', snack: 'candy', value: 1, turn: true, teach: 'turn',
  looks: [{ snack: [1.52, 0.50], start: [0.80, 1.24], answer: [1, 1.02, 1.24],
    faces: `벽 0,0~2.05,2.4 wall / 선반 0,.14~2.05,.34 board / 마루 0,2.1~2.05,2.4 floor / 빨강 .42,.7~.82,1.78 towel / 노랑 .82,.7~1.22,1.78 towel /
      파랑 1.22,.7~1.62,1.78 towel` }] },
{ id: 'C2', room: 2, name: '책꽂이', snack: 'candy', value: 1, turn: true,
  looks: [{ snack: [1.02, 0.40], start: [1.36, 1.21], again: [1.59, .54], answer: [1, 0.64, 1.2],
    faces: `벽 0,0~2.05,2.4 wall / 나무 0,.65~2.05,.75 board / 나무 0,1.66~2.05,1.76 board / 초록 0,.75~.1,1.66 bookV / 빨강 .1,.75~.44,1.66 bookV / 노랑 .44,.75~.84,1.66 bookV /
      파랑 .84,.75~1.2,1.66 bookV / 초록 1.2,.75~1.32,1.66 bookV / 빨강 1.32,.75~1.74,1.66 bookV / 노랑 1.74,.75~2.05,1.66 bookV` }] },
{ id: 'C3', room: 2, name: '옷걸이', snack: 'cake', value: 3, turn: true,
  looks: [{ snack: [0.54, 1.12], start: [1.40, 1.50], answer: [1, 1.26, 0.78],
    faces: `벽 0,0~2.05,2.4 wall / 나무 0,.3~2.05,.36 board / 마루 0,2.05~2.05,2.4 floor / 빨강 .02,.36~.34,1.9 garment / 파랑 .34,.36~.74,.88 garment /
      노랑 .74,.36~1.06,1.3 garment / 초록 1.06,.36~1.46,1.95 garment / 분홍 1.46,.36~1.8,1.62 garment / 빨강 1.8,.36~2.03,1.8 garment / 상자 .4,1.36~.72,2.05 crate` }] },
{ id: 'C4', room: 2, name: '책과 상자', snack: 'yakgwa', value: 2, turn: true,
  looks: [{ snack: [1.02, 1.05], start: [0.55, 0.62], answer: [0, 1.5, 1.64],
    faces: `나무 0,0~2.05,2.4 cabinet / 노랑 .05,.1~.58,.96 bookV / 파랑 .58,.1~.89,.96 bookV / 초록 .89,.1~1.07,.96 bookV / 빨강 1.07,.1~1.61,.96 bookV /
      노랑 1.61,.1~1.97,.96 bookV / 빨강 .05,1.2~.38,2.06 bookV / 노랑 .38,1.2~.6,2.06 bookV / 파랑 .6,1.2~.97,2.06 bookV / 초록 1.08,1.12~1.98,1.44 box /
      노랑 1.08,1.44~1.98,1.84 box / 파랑 1.08,1.84~1.98,2.18 box / 빨강 1.08,2.18~1.98,2.36 box` }] },
{ id: 'C5', room: 2, name: '장난감 벽장', snack: 'cake', value: 3, turn: true,
  looks: [{ snack: [1.02, 1.22], start: [0.55, 0.85], answer: [1, 0.58, 1.86],
    faces: `나무 0,0~2.05,2.4 cabinet / 빨강 .05,.16~.95,.5 box / 노랑 .05,.5~.95,.72 box / 파랑 .05,.72~.95,1.06 box / 초록 .05,1.06~.95,1.26 box / 초록 1.02,.2~1.32,1.08 bookV /
      빨강 1.32,.2~1.56,1.08 bookV / 파랑 1.56,.2~2,1.08 bookV / 노랑 .05,1.44~.38,2.3 block / 초록 .38,1.44~.78,2.3 block / 빨강 .78,1.44~1.12,2.3 block /
      파랑 1.12,1.44~1.28,2.3 block / 노랑 1.28,1.44~1.56,2.3 block / 초록 1.56,1.44~1.96,2.3 block` }] },
{ id: 'S1', room: 3, name: '줄무늬 벽지', snack: 'candy', value: 1, turn: true, teach: 'stripe',
  looks: [{ snack: [1.86, 0.62], start: [0.94, 0.94], answer: [0, 1.08, 0.76],
    faces: `선반 0,0~2.05,.3 shelf / A 0,.3~2.05,.96 paper @0 / 장판 0,.96~2.05,1.36 floor / 깔개 0,1.36~2.05,1.76 rug / 장판 0,1.76~2.05,2.4 floor / 화분 0,.45~.34,1.2 pot` }] },
{ id: 'S4', room: 3, name: '창가의 빛기둥', snack: 'candy', value: 1, turn: true,
  looks: [{ snack: [1.02, 0.40], start: [0.80, 1.20], again: [.46, .54], answer: [1, 1.34, 1],
    faces: `어두운_벽 0,0~2.05,2.4 wall / 선반 0,0~2.05,.36 shelf / 밝은_빛 .08,.36~.3,1.62 light / 밝은_빛 1.14,.6~1.54,1.45 light / 장판 0,1.62~2.05,2.4 floor /
      문갑 .36,1.1~.82,1.62 crate / 액자 .38,.52~.8,.84 frame` }] },
{ id: 'S3', room: 3, name: '이불장', snack: 'yakgwa', value: 2, turn: true,
  looks: [{ snack: [1.72, 1.00], start: [1.00, 1.70], answer: [0, 0.98, 1.24],
    faces: `장롱 0,0~2.05,2.4 cabinet / 남색 .5,.1~1.46,.46 cushion / B .5,.46~1.46,.75 cushion @.1 / 보라 .5,.75~1.46,1.04 cushion / A .5,1.04~1.46,1.44 cushion @.26 /
      남색 .5,1.44~1.46,1.78 cushion / 노랑 .5,1.78~1.46,2 cushion / 보라 .5,2~1.46,2.28 cushion` }] },
{ id: 'S2', room: 3, name: '가로줄 담요', snack: 'yakgwa', value: 2, turn: true,
  looks: [{ snack: [1.72, 0.50], start: [1.18, 1.25], answer: [1, 1, 1.13],
    faces: `어두운_벽 0,0~2.05,2.4 wall / 선반 0,0~2.05,.3 shelf / 장판 0,2~2.05,2.4 floor / 남색 .46,.58~.8,1.68 quilt / D .8,.58~1.2,1.68 quilt @.05 /
      노랑 1.2,.58~1.51,1.68 quilt / 초록상자 1.62,1.2~1.98,2 crate / 초록상자 .04,.9~.34,2 crate` }] },
{ id: 'S5', room: 3, name: '조각보', snack: 'cake', value: 3, turn: true,
  looks: [{ snack: [1.02, 1.20], start: [1.45, 0.60], answer: [1, 0.84, 1.83],
    faces: `천_바탕 0,0~2.05,2.4 cloth / 노랑 .05,.12~.35,.98 quilt / C .35,.12~.59,.98 quilt @.11 / 남색 .59,.12~.82,.98 quilt / 보라 1.09,.08~2,.42 quilt /
      노랑 1.09,.42~2,.66 quilt / 남색 1.09,.66~2,1 quilt / 청록 1.09,1~2,1.2 quilt / 남색 .05,1.42~.29,2.28 quilt / 보라 .29,1.42~.63,2.28 quilt /
      A .63,1.42~1.03,2.28 quilt @.11 / 노랑 1.03,1.42~1.37,2.28 quilt / 청록 1.37,1.42~1.52,2.28 quilt / 남색 1.52,1.42~1.99,2.28 quilt /
      A .12,1.09~.6,1.32 quilt @.12` }] },
{ id: 'T', room: 4, name: '잔칫상 케이크', snack: 'feast', value: 1, turn: true, feast: true,
  looks: [{ snack: [1.02, 0.98], start: [1.50, 1.45], answer: [0, 0.48, 1.52],
    faces: `밤_벽 0,0~2.05,2.4 wall / 선반 0,0~2.05,.34 shelf / 상 0,2.26~2.05,2.4 table / 분홍천 0,.5~1,.84 quilt / 빨강 1.3,.46~1.74,.8 quilt / 남색 .05,1.01~.96,1.32 box /
      노랑 .05,1.32~.96,1.72 box / 보라 .05,1.72~.96,2.02 box / 상 .05,2.02~.96,2.26 crate / 빨강 1.02,1.28~1.34,2.22 bottle / 청록 1.34,1.28~1.56,2.22 bottle /
      노랑 1.56,1.28~1.86,2.22 bottle / 보라 1.86,1.28~2.05,2.22 bottle` },
   { snack: [1.02, 0.98], start: [0.52, 1.48], answer: [1, 1.53, 1.71],
    faces: `밤_벽 0,0~2.05,2.4 wall / 선반 0,0~2.05,.34 shelf / 상 0,2.26~2.05,2.4 table / 분홍천 0,.5~1,.84 quilt / 빨강 1.3,.46~1.74,.8 quilt / 남색 .05,1.01~.96,1.32 box /
      노랑 .05,1.32~.96,1.72 box / 보라 .05,1.72~.96,2.02 box / 상 .05,2.02~.96,2.26 crate / 꽃병 .36,1.2~.66,2.06 front / 빨강 1.02,1.28~1.33,2.22 bottle /
      청록 1.33,1.28~1.73,2.22 bottle / 노랑 1.73,1.28~2.05,2.22 bottle` },
   { snack: [1.02, 0.98], start: [1.53, 1.60], answer: [0, 1.53, 0.66],
    faces: `밤_벽 0,0~2.05,2.4 wall / 선반 0,0~2.05,.34 shelf / 상 0,2.26~2.05,2.4 table / 분홍천 0,.5~1,.84 quilt / 빨강 1.06,.12~2,.46 quilt / F 1.06,.46~2,.86 quilt @.09 /
      청록 1.06,.86~2,1.2 quilt / 남색 .05,1.01~.96,1.32 box / 노랑 .05,1.32~.96,1.72 box / 보라 .05,1.72~.96,2.02 box / 상 .05,2.02~.96,2.26 crate /
      꽃병 .36,1.2~.66,2.06 front / 빨강 1.02,1.28~1.33,2.22 bottle / 청록 1.33,1.28~1.73,2.22 bottle / 노랑 1.73,1.28~2.05,2.22 bottle / 선물 1.2,1.45~1.62,2.22 front` }] }
];
const SNACKS = { candy: { name: '사탕', unit: '알' }, yakgwa: { name: '약과', unit: '조각' }, cake: { name: '케이크', unit: '조각' }, feast: { name: '큰 케이크', unit: '층' } };

/* text -> [colour, x0, y0, x1, y1, kind, origin]; a pattern keeps its letter as its colour */
for (const s of SPOTS) for (const l of s.looks) l.faces = l.faces.split('/').map(t => {
  const m = /^(\S+) ([\d.]+),([\d.]+)~([\d.]+),([\d.]+) (\w+)(?: @([\d.]+))?$/.exec(t.trim()); if (!m) throw new Error(s.id + ': ' + t);
  const c = STR[m[1]] ? m[1] : PAL[s.room][m[1]]; if (!c || !LOOK.KIND[m[6]]) throw new Error(s.id + ': unknown ' + t);
  return [c, +m[2], +m[3], +m[4], +m[5], m[6], m[7] === undefined ? undefined : +m[7], m[1]];
});
/* scenes that are not hiding places: door = [x, y, z, size] of the owner's paper door */
const TITLE = { id: 'TITLE', light: 'title', door: [1.03, .79, -.40, 1], looks: [{ snack: [3.9, .3], start: [1.025, 1.17], faces: [['#C98B52', 0, 0, 2.05, 1.62, 'titlewall'], ['#8A5230', 0, 1.62, 2.05, 2.4, 'titlefloor']] }] };
const HALL = { id: 'HALL', light: 'title', door: [1.025, .82, -.35, 1.36], looks: [{ snack: [3.9, .3], start: [1.025, 1.62], faces: [['#2A1722', 0, 0, 2.05, 2.02, 'doorwall'], ['#8A5230', 0, 2.02, 2.05, 2.4, 'titlefloor']] }] };
const spot = id => SPOTS.find(s => s.id === id);

/* px geometry of a look in a scene area of w x h: the frame sits at the bottom, centred */
function geometry(look, w, h, H) {
  const fx = Math.round((w - 2.05 * H) / 2), fy = Math.round(h - 2.4 * H), px = p => ({ x: Math.round(fx + p[0] * H), y: Math.round(fy + p[1] * H) });
  return { H, w, h, fx, fy, snack: px(look.snack), start: px(look.start), R: Math.round(1.05 * H) };
}
const project = (geo, x, y) => [geo.fx + x * geo.H, geo.fy + y * geo.H];      // frame coordinates -> px
/* patterned faces, as the measure needs them (px); the index is the pattern id */
function patterns(look, geo) {
  const out = [null]; look.faces.forEach((f, i) => { const q = STR[f[0]]; if (q) { const per = PERIOD * geo.H, o = project(geo, f[6], f[6]); out.push({ axis: q.axis || 'x', px: per, py: per, ox: o[0], oy: o[1], name: f[0], face: i }); } });
  return out;
}
/* every look of the game, for tests: K1 .. S5, T1 T2 T3 */
const LOOKS = SPOTS.flatMap(s => s.looks.map((look, i) => ({ id: s.looks.length > 1 ? s.id + (i + 1) : s.id, spot: s, i, look })));
const api = { EYE, TITLE, HALL, ROOMS, SPOTS, SNACKS, LOOKS, spot, geometry, project, patterns };
root.BlendSpots = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
