/* synthesised sound only */
(function () {
let A = null, wf, wg, master, nb;
const AU = { muted: false,
  start() { if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); master = A.createGain(); master.gain.value = .7; master.connect(A.destination);
    nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = A.createBufferSource(); s.buffer = nb; s.loop = true; wf = A.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = .6; wg = A.createGain(); wg.gain.value = 0; s.connect(wf); wf.connect(wg); wg.connect(master); s.start(); },
  wind(speed, on) { if (!A) return; const u = Math.max(0, Math.min(1, (speed - 44) / 28)), t = A.currentTime; wf.frequency.setTargetAtTime(380 + 1500 * u, t, .06); wg.gain.setTargetAtTime(on && !AU.muted ? .07 + .2 * u : 0, t, .06); },
  tone(f, t0, d, g, type = 'triangle', f2) { if (!A || AU.muted) return; const t = A.currentTime + t0, o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(v); v.connect(master); o.start(t); o.stop(t + d); },
  noise(f, t0, d, g, q = 1) { if (!A || AU.muted) return; const t = A.currentTime + t0, s = A.createBufferSource(), b = A.createBiquadFilter(), v = A.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b); b.connect(v); v.connect(master); s.start(t, Math.random()); s.stop(t + d); },
  fold() { AU.noise(900, 0, .16, .35); }, open() { AU.noise(260, 0, .28, 1.1, .8); AU.tone(120, 0, .16, .35, 'sine', 60); },
  hoop() { AU.tone(1900, 0, .05, .3, 'square'); },
  clap(n) { AU.noise(1700, 0, .09, 1.5, .8); AU.tone(190, 0, .1, .5, 'sine', 90); const ch = [392, 494, 587, 784, 988]; for (let i = 0; i < Math.min(5, n); i++) AU.tone(ch[i], .03 + i * .05, .9, .16); },
  warn() { for (let i = 0; i < 8; i++) AU.noise(3200, i * .2, .07, .35, 4); }, bolt() { AU.noise(1400, 0, .12, 1.8, .5); AU.noise(120, .05, 1.1, 1.8, .6); },
  bump() { AU.tone(150, 0, .25, .7, 'sine', 45); AU.noise(400, 0, .15, .9); },
  won() { [523, 659, 784, 1047].forEach((f, i) => AU.tone(f, .15 + i * .1, 1.1, .2)); }, chute() { AU.noise(300, 0, .5, 1.1, .5); },
  buzz(p) { if (!AU.muted && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} } };
window.AU = AU;
})();
