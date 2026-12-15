// 공용: 390x844 DPR2 캔버스, 시드 난수, 10x15 격자 단면 지도, 공통 그리기 순서
const W = 390, H = 844, DPR = 2, S = 39, GY = 150, COLS = 10, ROWS = 15;
const FONT = '"WenQuanYi Zen Hei", sans-serif';
let _s = 777;
function rnd() { _s = (_s * 16807) % 2147483647; return (_s - 1) / 2147483646; }
function rr(a, b) { return a + (b - a) * rnd(); }
function setup() {
  const c = document.getElementById('c');
  c.width = W * DPR; c.height = H * DPR; c.style.width = W + 'px'; c.style.height = H + 'px';
  const ctx = c.getContext('2d'); ctx.scale(DPR, DPR); return ctx;
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// a~f 재질, '.' 플레이어가 판 굴. 12~14행은 아직 안 보이는 깊이(안개)
const MAP = [
  'aaaa.aaaab', 'abaa.aabaa', 'aab...aaba', 'bcab.cbacc', 'ccdc.ccdcc',
  'cdc......c', 'cedcdcc.dc', 'eecddcc.ce', 'ecdfccdeee', 'eedfcedeec',
  'edeeceedef', 'eeeefeedee', 'eedeeeefee', 'eeeeeeedee', 'feeeeeeeee'];
const at = (i, j) => (j < 0 || j >= ROWS || i < 0 || i >= COLS) ? 'x' : MAP[j][i];
const cx = i => i * S, cy = j => GY + j * S;
const DIG = { i: 7, j: 7 };      // 디거 위치
const CRACK = { i: 8, j: 7 };    // 파는 중인 블록(금 감)
const LOCK = { i: 7, j: 8 };     // 단단해서 막힌 블록
function crackLines(g, x, y, k, col, w) {   // 금: k단계
  g.save(); g.strokeStyle = col; g.lineWidth = w || 1.6; g.lineCap = 'round';
  const pts = [[.5, .5, .1, .2], [.5, .5, .9, .15], [.5, .5, .2, .9], [.5, .5, .85, .8], [.3, .3, .05, .55]];
  for (let n = 0; n < k; n++) { const p = pts[n]; g.beginPath(); g.moveTo(x + S * p[0], y + S * p[1]);
    g.lineTo(x + S * (p[0] + p[2]) / 2 + 4, y + S * (p[1] + p[3]) / 2 - 3); g.lineTo(x + S * p[2], y + S * p[3]); g.stroke(); }
  g.restore();
}
function drawGrid(g, T) {
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const t = at(i, j); if (t !== '.') T.cell(g, t, cx(i), cy(j), i, j); }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (at(i, j) === '.') T.tunnel(g, cx(i), cy(j), i, j);
}
function txt(g, s, x, y, size, col, align, weight) { g.font = (weight || 'bold') + ' ' + size + 'px ' + FONT; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
function done() { document.title = 'ready'; }
