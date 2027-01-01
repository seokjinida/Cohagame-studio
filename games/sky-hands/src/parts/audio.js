/* synthesised sound only */
(function () {
const hums = {}; let A = null, wf, wg, master, nb;
const AU = { muted: false, sleep() { if (A) A.suspend(); }, wake() { if (A) A.resume(); }, get ctx() { return A; },
  start() { if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); master = A.createGain(); master.gain.value = .7; master.connect(A.destination);
    nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = A.createBufferSource(); s.buffer = nb; s.loop = true; wf = A.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = .6; wg = A.createGain(); wg.gain.value = 0; s.connect(wf); wf.connect(wg); wg.connect(master); s.start(); },
  wind(speed, on) { if (!A) return; const u = Math.max(0, Math.min(1, (speed - 44) / 28)), t = A.currentTime; wf.frequency.setTargetAtTime(380 + 1500 * u, t, .06); wg.gain.setTargetAtTime(on && !AU.muted ? .07 + .2 * u : 0, t, .06); },
  tone(f, t0, d, g, type = 'triangle', f2) { if (!A || AU.muted) return; const t = A.currentTime + t0, o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(v); v.connect(master); o.start(t); o.stop(t + d); },
  noise(f, t0, d, g, q = 1) { if (!A || AU.muted) return; const t = A.currentTime + t0, s = A.createBufferSource(), b = A.createBiquadFilter(), v = A.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b); b.connect(v); v.connect(master); s.start(t, Math.random()); s.stop(t + d); },
  fold() { AU.noise(900, 0, .16, .35); }, open() { AU.noise(260, 0, .28, 1.1, .8); AU.tone(120, 0, .16, .35, 'sine', 60); },
  hoop() { AU.tone(1900, 0, .05, .3, 'square'); },
  /* each friend has one note; the friends we hold hum together, eight at most */
  note: who => [262, 294, 330, 392, 440, 523, 587, 659, 784, 880][(who * 3) % 10],
  clap(whos, gold) { AU.noise(1700, 0, .09, 1.5, .8); AU.tone(190, 0, .1, .5, 'sine', 90); whos.slice(0, 5).forEach((w, i) => AU.tone(AU.note(w) * (gold ? 2 : 1), .02 + i * .06, .9, .2)); },
  hum(whos, on) { if (!A) return; const t = A.currentTime, want = on && !AU.muted ? whos.slice(-8) : []; for (const w of Object.keys(hums)) if (!want.includes(+w)) { const h = hums[w]; h.v.gain.setTargetAtTime(0, t, .15); h.o.stop(t + .8); delete hums[w]; } for (const w of want) if (!hums[w]) { const o = A.createOscillator(), v = A.createGain(); o.type = 'sine'; o.frequency.value = AU.note(w) / 2; v.gain.value = 0; v.gain.setTargetAtTime(.022, t, .5); o.connect(v); v.connect(master); o.start(); hums[w] = { o, v }; } },
  push() { AU.tone(500, 0, .35, .25, 'triangle', 1700); AU.noise(2400, 0, .4, .6, 1); }, pass(clean) { AU.noise(1100, 0, .3, 1.1, .7); if (clean) [523, 659, 784].forEach((f, i) => AU.tone(f, .05 + i * .04, .8, .16)); }, snag(n) { for (let i = 0; i < Math.min(4, n); i++) AU.tone(620 - i * 60, i * .07, .16, .4, 'sine', 240); },
  /* lanterns: every one is a step higher than the last, so a wide sweep runs up the scale */
  lamps(from, n) { const P = [0, 2, 4, 7, 9]; for (let i = 0; i < Math.min(n, 12); i++) { const k = from + i, f = 294 * Math.pow(2, (P[k % 5] + 12 * (k / 5 | 0)) / 12); AU.tone(f, i * .035, .5, .22, 'sine', f * 1.01); AU.tone(f * 2, i * .035, .12, .07); } },
  chord(of) { const b = [294, 370, 440, 587][Math.min(3, of / 6 | 0)]; [1, 1.25, 1.5, 2].forEach(m => AU.tone(b * m, .06, .9, .09)); AU.noise(3200, .02, .25, .25, 2); },
  swarm(n) { const b = 294 * Math.pow(2, (n % 5) * 2 / 12); [1, 1.25, 1.5, 2, 2.5, 3].forEach((m, i) => AU.tone(b * m, .05 + i * .06, 1.3, .13)); AU.noise(900, 0, .5, .6, .7); AU.noise(4000, .15, .6, .25, 2); },
  miss() { AU.tone(330, 0, .14, .18, 'sine', 250); },
  soft() { AU.noise(240, 0, .35, 1.1, .7); AU.tone(170, 0, .32, .4, 'sine', 90); AU.tone(300, .18, .2, .16, 'sine', 460); },
  bolt() { AU.noise(1400, 0, .12, 1.4, .5); AU.noise(120, .05, 1.1, 1.8, .6); }, bump() { AU.tone(150, 0, .25, .7, 'sine', 45); AU.tone(420, 0, .18, .3, 'sine', 190); AU.noise(400, 0, .15, .6); },
  won() { [523, 659, 784, 1047].forEach((f, i) => AU.tone(f, .05 + i * .09, 1, .16)); },
  bud() { [262, 330, 392].forEach((f, i) => AU.tone(f, i * .05, .5, .12, 'sine', f * 1.12)); }, bloom(n) { [392, 523, 659, 784, 1047, 1319].slice(0, 4 + Math.min(2, n / 8 | 0)).forEach((f, i) => AU.tone(f, i * .05, 1.6, .17)); AU.noise(500, 0, .3, .9, .6); }, snap() { AU.noise(3800, 0, .03, 1.2, 2); AU.noise(2600, .07, .04, 1, 2); }, bed() { AU.noise(180, 0, .5, 1.4, .6); AU.tone(110, .25, .6, .4, 'sine', 420); }, fire() { for (let i = 0; i < 5; i++) { AU.noise(700, .3 + i * .16, .25, .5, .6); AU.noise(4200, .36 + i * .16, .4, .18, 1); } }, tap() { AU.tone(700, 0, .05, .15, 'triangle'); },
  buzz(p) { if (!AU.muted && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(p); } catch (e) {} } };
window.AU = AU;
})();
