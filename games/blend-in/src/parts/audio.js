/* blend-in: every sound is synthesised (WebAudio). */
(function (root) {
'use strict';
let ac = null, master, music, sfx, noiseBuf, on = true, slideNode = null, timer = 0, step = 0, nextT = 0, playing = false, variant = 0, tense = 0;
function init() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = root.AudioContext || root.webkitAudioContext; if (!C) return;
  ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(comp);
  sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(master);
  music = ac.createGain(); music.gain.value = 0; music.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const T = () => ac.currentTime;
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(type, f0, f1, t, a, peak, d, out) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d * 0.8);
  env(g, t, a, peak, d); o.connect(g).connect(out || sfx); o.start(t); o.stop(t + a + d + 0.05); return o;
}
function noise(type, f0, f1, q, t, a, peak, d, out) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  env(g, t, a, peak, d); s.connect(f).connect(g).connect(out || sfx); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}
const bell = (f, t, p, d) => { tone('sine', f, f, t, 0.004, p, d); tone('sine', f * 2.76, f * 2.76, t, 0.002, p * 0.3, d * 0.4); };
const S = {
  /* the finger sinks into the dough */
  press() { const t = T(); noise('lowpass', 900, 260, 3, t, 0.002, 0.26, 0.05); tone('sine', 190, 120, t, 0.002, 0.2, 0.06); },
  /* "쪽-퐁": suction, then a wet pop that opens up; head, belly and feet are one note apart (0, 1, 2) */
  soak(part) {
    const t = T(), n = [784, 659, 523][part] || 659, k = [1, 1.05, 0.95, 1.02][variant = (variant + 1) % 4];
    noise('bandpass', 1900 * k, 3300 * k, 5, t, 0.004, 0.5, 0.035); tone('sine', n * 0.45, n * 1.2, t, 0.003, 0.3, 0.05);
    const p = t + 0.055; tone('sine', n * 0.42 * k, n * 1.02, p, 0.003, 0.62, 0.11); noise('lowpass', 1500 * k, 320, 4, p, 0.002, 0.42, 0.10); tone('triangle', n, n, p + 0.05, 0.004, 0.17, 0.28); tone('sine', n * 2, n * 2, p + 0.05, 0.003, 0.06, 0.2);
    for (let i = 0; i < 4; i++) { const f = n * (1.4 + Math.random()); tone('sine', f, f * 1.6, p + 0.07 + i * 0.032 + Math.random() * 0.015, 0.002, 0.07, 0.03); }
  },
  /* "착": the body slaps flat onto the wall and is gone; then the ice */
  slam() { const t = T(); noise('highpass', 2600, 1400, .8, t, .001, .8, .022); noise('lowpass', 2600, 240, 1.5, t, .001, .9, .07); tone('sine', 230, 58, t, .001, .9, .13); const v = t + .09; noise('bandpass', 5200, 900, 3, v, .02, .22, .2); [1568, 1175, 784].forEach((f, i) => tone('sine', f, f * .5, v + i * .03, .004, .10, .16)); },
  socks() { const t = T(); for (let i = 0; i < 3; i++) bell(2600 + i * 180, t + i * .07, .05, .22); },
  rattle() { const t = T(); for (let i = 0; i < 4; i++) noise('bandpass', 700 + (i & 1) * 260, 420, 4, t + i * .07, .002, .5, .04); },
  place() { const t = T(); noise('lowpass', 1200, 260, 1, t, .001, .7, .06); tone('sine', 160, 70, t, .002, .6, .12); },
  photo() { const t = T(); noise('highpass', 3200, 5000, 1, t, .001, .5, .02); noise('bandpass', 1500, 2400, 2, t + .06, .001, .4, .03); bell(1976, t + .1, .06, .4); },
  gift() { const t = T(); [659, 784, 988, 1319, 1568].forEach((f, i) => bell(f, t + i * .06, .12, .5)); },
  drop() { const t = T(); tone('sine', 620, 240, t, .002, .35, .12); },
  hungry() { const t = T(), o = tone('sawtooth', 95, 70, t, .05, .09, .6), w = ac.createOscillator(), wg = ac.createGain(); w.frequency.value = 13; wg.gain.value = 26; w.connect(wg).connect(o.frequency); w.start(t); w.stop(t + .8); noise('lowpass', 420, 180, 6, t, .08, .3, .5); },
  /* "딱" + chord */
  snap() { const t = T(); noise('bandpass', 2400, 1800, 2, t, 0.001, 0.8, 0.025); tone('square', 1250, 620, t, 0.001, 0.22, 0.03); [523, 659, 784, 1047].forEach((f, i) => bell(f, t + 0.025 + i * 0.018, 0.13, 0.55)); },
  tick() { const t = T(); noise('bandpass', 1700, 1300, 2, t, 0.001, 0.3, 0.02); tone('sine', 420, 300, t, 0.001, 0.12, 0.04); },
  up() { const t = T(); tone('triangle', 660, 660, t, 0.004, 0.2, 0.12); tone('triangle', 990, 990, t + 0.09, 0.004, 0.22, 0.2); },
  ice() { const t = T(); [2093, 2637, 3136, 4186].forEach((f, i) => bell(f, t + i * 0.012, 0.09, 0.7)); noise('highpass', 5000, 8000, 1, t, 0.002, 0.2, 0.25); },
  no() { const t = T(); tone('triangle', 300, 250, t, 0.005, 0.25, 0.08); tone('triangle', 240, 190, t + 0.11, 0.005, 0.25, 0.12); },
  /* "데굴": a wooden roll */
  turn() { const t = T(); [0, .05, .095, .135, .17].forEach((d, i) => { noise('bandpass', 900 + i * 160, 700, 4, t + d, .001, .42 - i * .04, .03); tone('triangle', 210 + i * 34, 150 + i * 30, t + d, .002, .3, .05); }); tone('sine', 170, 95, t + .18, .002, .4, .1); },
  /* "찌잉": the mochi strand is stretched to its end */
  taut() { const t = T(), o = tone('sawtooth', 330, 470, t, .02, .09, .3), w = ac.createOscillator(), wg = ac.createGain(); w.frequency.value = 31; wg.gain.value = 22; w.connect(wg).connect(o.frequency); w.start(t); w.stop(t + .4); tone('sine', 660, 930, t, .02, .12, .28); noise('bandpass', 1400, 2400, 9, t, .03, .2, .2); },
  wobble() { const t = T(); tone('sine', 260, 420, t, 0.01, 0.2, 0.06); tone('sine', 380, 230, t + 0.07, 0.01, 0.18, 0.1); },
  hop() { const t = T(); tone('sine', 230, 480, t, 0.008, 0.25, 0.09); },
  slap() { const t = T(); noise('lowpass', 2400, 400, 1, t, 0.001, 0.5, 0.07); tone('sine', 170, 80, t, 0.002, 0.5, 0.1); },
  step(k) { const t = T(), p = 0.12 + 0.5 * k; tone('sine', 95, 45, t, 0.003, p * 1.2, 0.14); noise('lowpass', 500, 160, 1, t, 0.002, p, 0.08); if (k > 0.7) noise('bandpass', 1900, 1500, 3, t + 0.02, 0.002, 0.1, 0.03); },
  door() { const t = T(); for (let i = 0; i < 9; i++) tone('sawtooth', 210 + i * 17 + Math.random() * 25, 190 + i * 20, t + i * 0.045, 0.006, 0.045, 0.04); noise('lowpass', 300, 200, 1, t, 0.002, 0.3, 0.06); },
  knob() { const t = T(); [0, 0.13, 0.34].forEach(d => { noise('bandpass', 3000, 2200, 5, t + d, 0.001, 0.4, 0.03); tone('square', 900, 700, t + d, 0.001, 0.05, 0.02); }); },
  heart() { const t = T(); [0, 0.19].forEach((d, i) => tone('sine', 78, 44, t + d, 0.008, i ? 0.55 : 0.8, 0.13)); },
  safe() { const t = T(); noise('bandpass', 900, 380, 1, t, 0.09, 0.28, 0.35); [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('triangle', f, f, t + 0.3 + i * 0.085, 0.005, 0.17, i > 4 ? 0.4 : 0.1)); },
  gold() { const t = T(); [1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(f, t + 0.45 + i * 0.07, 0.13, 0.8)); },
  bite(kind) {
    const t = T();
    if (kind === 'candy') for (let i = 0; i < 5; i++) noise('bandpass', 2600 + Math.random() * 1800, 1800, 4, t + i * 0.055, 0.001, 0.5, 0.025);
    else if (kind === 'yakgwa') for (let i = 0; i < 3; i++) { noise('lowpass', 1300, 500, 3, t + i * 0.1, 0.01, 0.45, 0.06); tone('sine', 260, 180, t + i * 0.1, 0.01, 0.16, 0.05); }
    else { noise('lowpass', 900, 300, 2, t, 0.02, 0.5, 0.1); tone('sine', 190, 330, t + 0.1, 0.02, 0.22, 0.1); }
    tone('sine', 520, 880, t + 0.22, 0.005, 0.12, 0.08);
  },
  gasp() { const t = T(); noise('bandpass', 500, 2600, 2, t, 0.09, 0.4, 0.08); [392, 370, 349].forEach((f, i) => tone('sawtooth', f, f * 0.97, t + 0.05 + i * 0.07, 0.004, 0.09, 0.1)); },
  stretch() { const t = T(), o = tone('sawtooth', 150, 640, t, 0.05, 0.12, 0.62), w = ac.createOscillator(), wg = ac.createGain(); w.frequency.value = 27; wg.gain.value = 28; w.connect(wg).connect(o.frequency); w.start(t); w.stop(t + 0.7); noise('bandpass', 500, 1600, 8, t, 0.1, 0.35, 0.55); },
  boing() { const t = T(); noise('bandpass', 1500, 700, 2, t, 0.001, 0.6, 0.04); tone('sine', 720, 130, t, 0.002, 0.55, 0.16); const o = tone('sine', 240, 200, t + 0.06, 0.01, 0.3, 0.32), w = ac.createOscillator(), wg = ac.createGain(); w.frequency.value = 17; wg.gain.value = 60; w.connect(wg).connect(o.frequency); w.start(t); w.stop(t + 0.5); },
  robbed() { const t = T(); [440, 392, 330].forEach((f, i) => tone('triangle', f, f * 0.96, t + i * 0.1, 0.005, 0.18, 0.12)); },
  end() { const t = T(); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone('triangle', f, f, t + i * 0.12, 0.005, 0.2, 0.3); bell(f * 2, t + i * 0.12, 0.05, 0.4); }); }
};
/* sticky friction while the body slides; v = px per frame-ish speed */
function slide(v) {
  if (!ac || !on) return;
  if (v <= 0) { if (slideNode) { const n = slideNode, t = T(); slideNode = null; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, 0.03); setTimeout(() => { try { n.s.stop(); n.o.stop(); n.l.stop(); } catch (e) {} }, 250); } return; }
  if (!slideNode) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 6; g.gain.value = 0; o.type = 'triangle'; og.gain.value = 0.12; l.type = 'square'; l.frequency.value = 23; lg.gain.value = 60;
    s.connect(f).connect(g); o.connect(og).connect(g); l.connect(lg); lg.connect(f.frequency); lg.connect(o.frequency); g.connect(sfx); s.start(); o.start(); l.start(); slideNode = { s, f, g, o, l };
  }
  const t = T(), k = Math.min(1, v / 14); slideNode.g.gain.setTargetAtTime(0.34 * k, t, 0.025); slideNode.f.frequency.setTargetAtTime(420 + 900 * k, t, 0.03); slideNode.o.frequency.setTargetAtTime(150 + 170 * k, t, 0.03); slideNode.l.frequency.setTargetAtTime(14 + 22 * k, t, 0.05);
}
/* tiptoe music: pizzicato bass and plucks */
const BASS = [48, 0, 55, 0, 51, 0, 55, 0, 46, 0, 53, 0, 50, 0, 53, 0], LEAD = [0, 72, 0, 75, 0, 0, 79, 78, 0, 70, 0, 74, 0, 0, 77, 0, 0, 72, 75, 0, 0, 79, 0, 82, 81, 0, 77, 0, 74, 0, 71, 0];
const mf = n => 440 * Math.pow(2, (n - 69) / 12);
function sched() {
  if (!playing || !ac) return;
  while (nextT < T() + 0.25) {
    const b = BASS[step % 16], l = LEAD[step % 32], t = nextT;
    if (b) { tone('triangle', mf(b), mf(b) * 0.99, t, 0.004, 0.32, 0.17, music); }
    if (l) { tone('triangle', mf(l), mf(l), t, 0.003, 0.11, 0.14, music); tone('sine', mf(l) * 2, mf(l) * 2, t, 0.002, 0.03, 0.06, music); }
    if (step % 4 === 2) noise('highpass', 7000, 6000, 1, t, 0.001, 0.03, 0.03, music);
    nextT += 60 / (108 + tense * 26) / 2; step++;
  }
}
function musicOn(b) { if (!ac) return; playing = b; music.gain.cancelScheduledValues(T()); music.gain.setTargetAtTime(b ? 0.55 : 0, T(), b ? 0.25 : 0.02); if (b) { nextT = Math.max(nextT, T() + 0.05); clearInterval(timer); timer = setInterval(sched, 80); } else clearInterval(timer); }
root.BlendAudio = {
  log: [], init, slide, musicOn, tense(k) { tense = k; },
  play(name, a) { this.log.push(name); if (this.log.length > 200) this.log.shift(); if (ac && on) try { S[name](a); } catch (e) { console.warn(e); } },
  setOn(b) { on = b; if (ac) master.gain.setTargetAtTime(b ? 0.9 : 0, T(), 0.02); if (!b) slide(0); },
  pause(b) { if (ac) b ? ac.suspend() : ac.resume(); }
};
})(window);
