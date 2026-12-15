// 공용 헬퍼: 시드 난수, 둥근 사각형, 캔버스 준비 (390x844, DPR 2)
const W = 390, H = 844, DPR = 2;
let _s = 12345;
function rnd() { _s = (_s * 16807) % 2147483647; return (_s - 1) / 2147483646; }
function rr(a, b) { return a + (b - a) * rnd(); }
function setup() {
  const c = document.getElementById('c');
  c.width = W * DPR; c.height = H * DPR; c.style.width = W + 'px'; c.style.height = H + 'px';
  const ctx = c.getContext('2d'); ctx.scale(DPR, DPR); return ctx;
}
function layer() {
  const c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR;
  const x = c.getContext('2d'); x.scale(DPR, DPR); return x;
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// 물결 경계선 경로 (위쪽 가장자리)
function wavePath(ctx, y, amp, freq, phase, bottom) {
  ctx.beginPath(); ctx.moveTo(0, bottom);
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase * 1.7) * amp * 0.4);
  ctx.lineTo(W, bottom); ctx.closePath();
}
const FONT = '"WenQuanYi Zen Hei", sans-serif';
