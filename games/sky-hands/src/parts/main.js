/* page glue: touch, loop, messages, test panel. Query: ?cam=A|B&seed=3&off=column,hoop,sign,wind */
(function () {
const { CFG } = SIM, $ = id => document.getElementById(id), stage = $('stage'), W = LOOKS.makeWorld($('gl')), Q = new URLSearchParams(location.search);
const aids = { column: true, hoop: true, sign: true, wind: true, snag: true, ghost: true }; (Q.get('off') || '').split(',').forEach(k => { if (k in aids) aids[k] = false; });
let mode = 'ABC'.includes(Q.get('cam') || '-') ? Q.get('cam') : 'C', seed = +(Q.get('seed') || 0), s, c, cur, t = 0, w = 390, h = 844, started = false, endT = 0, punch = 9, shake = 9, hoopWas = false, taught = 0, paused = false, crowd = 0, jump = +(Q.get('jump') || 1), variant = Q.get('v') || 'fixed', noteT = 0;
const ptr = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
const inp = () => { if (ptr.id === null) return { hold: false, x: 0, z: 0 }; let dx = ptr.x - ptr.x0, dy = ptr.y - ptr.y0; const l = Math.hypot(dx, dy), m = SIM.clamp((l - CFG.dragDead) / CFG.dragPx, 0, 1) / (l || 1); return { hold: true, x: dx * m, z: dy * m }; };
function restart(sd) { seed = sd; s = SIM.create(seed, crowd ? { place: [] } : { jump, variant }); c = SIM.camCreate(); cur = 0; endT = 0; started = false; hoopWas = false; W.reset(); $('again').style.display = 'none'; $('big').style.opacity = 0;
  if (crowd) { const mem = s.members; while (mem.length < crowd) { const cell = SIM.openCells(s).sort((a, b) => { const A = SIM.cellOff(a), B = SIM.cellOff(b); return Math.hypot(A.x, A.z) - Math.hypot(B.x, B.z); })[0]; mem.push({ who: mem.length, cell, off: SIM.cellOff(cell) }); } s.friends = [{ id: 99, kind: 'calm', home: { x: 9, y: -60, z: 0 }, p: { x: 9, y: -60, z: 0 }, v: { x: 0, y: 0, z: 0 }, spin: 0, kx: 0, kz: 0, held: false, pull: -1, ph: 0, cells: [[0, 0]], whos: [99] }]; }
  $('faces').className = jump === 1 ? 'ui' : 'ui num'; $('faces').innerHTML = jump !== 1 ? '<span></span>' : s.friends.map((f, i) => `<i style="background:#fff6" data-c="#${W.LOOK.friends[i % 6].toString(16)}"></i>`).join(''); }
function fit() { const r = window.innerWidth / window.innerHeight; h = window.innerHeight; w = Math.min(window.innerWidth, Math.round(h * .62)); stage.style.width = w + 'px'; stage.style.height = h + 'px'; W.size(w, h, Math.min(2, devicePixelRatio || 1)); }
function events() { for (const e of s.ev.splice(0)) {
  if (e.k === 'catch') { AU.clap(e.n); AU.buzz(25); punch = 0; W.jolt(); const f = s.friends.find(f => f.id === e.id); W.pop(f.p, 3); const el = $('faces').children[s.friends.indexOf(f)]; if (el && jump === 1) { el.style.background = el.dataset.c; el.className = 'on'; } }
  if (e.k === 'bump') { AU.bump(); AU.buzz([30, 30, 30]); shake = 0; W.pop(e.at, 2); }
  if (e.k === 'sheet') { if (e.lost) { AU.bump(); AU.buzz([20, 30, 20]); note(`${e.lost}명 걸렸다`); } else if (e.got) AU.hoop(); if (e.me) { shake = 0; note('구멍을 벗어났다'); } }
  if (e.k === 'bed') note(`${e.left}명만 더!`); if (e.k === 'burst') { AU.bolt(); AU.buzz(60); shake = 0; W.bolt(s.p.x, s.p.z); }
  if (e.k === 'warn') AU.warn(); if (e.k === 'bolt') { AU.bolt(); AU.buzz(40); W.bolt(e.x, e.z); if (e.lost) note(`${e.lost}명 떨어졌다`); }
  if (e.k === 'won') { AU.won(); big(jump === 1 ? '모두 손잡았다!' : `친구 ${SIM.count(s) - 1}명의 꽃!`); } if (e.k === 'lost') { big(`${e.left}명을 못 잡았다`); } } }
function big(x) { $('big').textContent = x; $('big').style.opacity = 1; }
const note = x => { $('big').textContent = x; $('big').style.opacity = 1; noteT = 1.1; };
function tick(dt) {
  if (noteT > 0 && s.state === 'fall' && (noteT -= dt) <= 0) $('big').style.opacity = 0;
  t += dt; punch += dt; shake += dt; const i = inp(), Tg = SIM.target(s, cur); cur = Tg ? Tg.id : 0;
  const was = s.hold; if (started) SIM.step(s, i, dt); else s.t += dt;
  if (s.hold && !was) AU.fold(); if (!s.hold && was && s.stun <= 0) AU.open();
  if (Tg && s.hold) { const hp = SIM.hoop(s, Tg), gone = hp > 0 && s.p.y < Tg.p.y + hp; if (gone && !hoopWas && aids.hoop) { AU.hoop(); AU.buzz(10); } hoopWas = gone; } else hoopWas = false;
  events(); if (s.state !== 'fall') { const b = endT; endT += dt; if (b < 2.2 && endT >= 2.2) { AU.chute(); s.v.y = 0; } if (endT > 3) $('again').style.display = 'block'; if (endT < 2.2 === false && s.state === 'won') s.stop = 0; }
  c.punch = punch < .25 ? .04 * Math.sin(punch / .25 * Math.PI) : 0;
  const Tc = SIM.target(s, cur); const sh = jump === 3 && SIM.curSheet(s); SIM.camStep(c, s, sh ? { p: { x: s.p.x, y: SIM.sheetY(s, sh), z: s.p.z } } : Tc, mode, w / h, dt);
}
function draw(dt) {
  const Tg = s.friends.find(f => f.id === cur && !f.held) || null;
  W.draw({ s, c, target: Tg, aids, t, dt, chute: Math.max(0, endT - 2.2), shake: shake < .18 ? .25 * Math.sin(shake * 90) * (1 - shake / .18) : 0 });
  AU.wind(CFG.fallFriend - s.v.y, started && s.state === 'fall');
  document.querySelector('#alt b').style.top = SIM.clamp((s.start - s.alt - s.p.y) / (s.start - s.deploy), 0, 1) * 100 + '%';
  if (jump !== 1) $('faces').firstChild.textContent = `친구 ${SIM.count(s) - 1} / ${jump === 3 ? CFG.J3.goal : CFG.J5.goal}`; $('bloom').style.display = jump === 5 && s.state === 'fall' && s.boltT !== -1 && SIM.count(s) > CFG.J5.goal ? 'block' : 'none';
  const say = $('say'), hp = Tg ? SIM.hoop(s, Tg) : 0; let m = ''; if (!started) m = '꾹 누르면 내려간다'; else if (jump === 3 && s.state === 'fall' && !s.stats.log.length) m = '그림자를 구멍 안으로'; else if (jump === 1 && s.state === 'fall' && s.stats.catches.length === 0 && hp && s.p.y < Tg.p.y + hp + 5 && SIM.sign(s, Tg) !== 'late' && aids.hoop) m = '고리에서 떼기!'; else if (jump === 1 && s.state === 'fall' && s.stats.catches.length === 1 && Tg && !s.hold && Tg.pull < 0) m = '누른 채 끌면 옆으로'; if (say.textContent !== m) say.textContent = m;
  const E = $('edge'); let on = false; if (Tg && s.state === 'fall') { const p = SIM.project(c, Tg.p, w, h), beh = p.z < 1; if (beh || p.x < -6 || p.x > w + 6 || p.y < -6 || p.y > h + 6) { on = true; let dx = p.x - w / 2, dy = p.y - h / 2; if (beh) { dx = Tg.p.x - c.pos.x; dy = Tg.p.y > c.pos.y ? -h : h; } const k = Math.min((w / 2 - 42) / Math.abs(dx || 1), (h / 2 - 72) / Math.abs(dy || 1)); E.style.left = w / 2 + dx * k + 'px'; E.style.top = h / 2 + dy * k + 'px'; E.style.background = '#' + (Tg.fc || W.LOOK.friends[(Tg.id - 1) % 6]).toString(16); E.style.setProperty('--a', Math.atan2(dy, dx) + 'rad'); E.textContent = Tg.p.y > s.p.y + 2 ? '▲' : ''; } } E.style.display = on ? 'flex' : 'none';
  const hold = ptr.id !== null, P = $('pad').style, K = $('knob').style; P.display = K.display = hold ? 'block' : 'none'; if (hold) { P.left = ptr.x0 + 'px'; P.top = ptr.y0 + 'px'; K.left = ptr.x + 'px'; K.top = ptr.y + 'px'; }
}
const pos = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
stage.addEventListener('pointerdown', e => { if (e.target.closest('button,#panel') || ptr.id !== null) return; e.preventDefault(); AU.start(); [ptr.x0, ptr.y0] = [ptr.x, ptr.y] = pos(e); ptr.id = e.pointerId; started = true; });
window.addEventListener('pointermove', e => { if (e.pointerId !== ptr.id) return; [ptr.x, ptr.y] = pos(e); const dx = ptr.x - ptr.x0, dy = ptr.y - ptr.y0, l = Math.hypot(dx, dy), m = CFG.dragDead + CFG.dragPx; if (l > m) { ptr.x0 += dx * (1 - m / l); ptr.y0 += dy * (1 - m / l); } });
const up = e => { if (!e || e.pointerId === ptr.id) ptr.id = null; }; window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); document.addEventListener('visibilitychange', () => up()); window.addEventListener('blur', () => up());
document.addEventListener('contextmenu', e => e.preventDefault()); window.addEventListener('resize', fit);
$('again').onclick = () => restart(s.state === 'won' ? seed + 1 : seed);
function panel() { const P = $('panel'), B = [...[1, 3, 5].map(j => [`점프 ${j}`, jump === j, () => { jump = j; restart(seed); }]), [jump === 3 ? '구멍: ' + (variant === 'design' ? '내 모양대로(설계)' : '정해진 모양(제안)') : '번개: ' + (variant === 'hot' ? '자주, 바깥 친구(제안)' : '설계대로'), variant !== 'design', () => { variant = jump === 3 ? (variant === 'design' ? 'fixed' : 'design') : (variant === 'hot' ? 'design' : 'hot'); restart(seed); }], ['걸릴 친구 빨간 그림자', aids.snag, () => aids.snag = !aids.snag], ['붙을 자리: ' + (!aids.ghost ? '끔' : W.LOOK.ghostAt === 'group' ? '친구 옆에 내 모양' : '내 옆에 친구 모양'), aids.ghost, () => { if (!aids.ghost) { aids.ghost = true; W.LOOK.ghostAt = 'group'; } else if (W.LOOK.ghostAt === 'group') W.LOOK.ghostAt = 'me'; else aids.ghost = false; }], ['카메라: ' + ({ A: '위에서 보기', B: '둘 다 담기', C: '자동(아래=위에서, 위=둘 다)' })[mode], mode !== 'A', () => { mode = { A: 'B', B: 'C', C: 'A' }[mode]; c.init = false; }], ['기둥을 내 높이에서 자르기', W.LOOK.colCut, () => W.LOOK.colCut = !W.LOOK.colCut], ['연기 기둥과 그림자', aids.column, () => aids.column = !aids.column], ['떼는 고리', aids.hoop, () => aids.hoop = !aids.hoop], ['친구 몸짓과 원', aids.sign, () => aids.sign = !aids.sign], ['바람과 구름', aids.wind, () => aids.wind = !aids.wind], ['소리', !AU.muted, () => AU.muted = !AU.muted], ['30명 대형', !!crowd, () => { crowd = crowd ? 0 : 30; restart(seed); }], [`배치 ${seed} 다음으로`, false, () => restart(seed + 1)]];
  P.innerHTML = ''; for (const [x, on, f] of B) { const b = document.createElement('button'); b.textContent = x; b.className = on ? 'on' : ''; b.onclick = () => { f(); panel(); }; P.appendChild(b); } }
$('bloom').onclick = () => SIM.finish(s);
$('gear').onclick = () => { const P = $('panel'); P.style.display = P.style.display === 'flex' ? 'none' : 'flex'; panel(); };
if (+Q.get('crowd')) crowd = +Q.get('crowd');
if (Q.get('ghost')) W.LOOK.ghostAt = Q.get('ghost'); fit(); restart(seed);
let acc = 0, lastT = 0; function loop(n) { requestAnimationFrame(loop); if (paused) return; const d = Math.min(.1, (n - lastT) / 1000); lastT = n; acc += d; let k = 0; while (acc >= 1 / 60 && k++ < 4) { tick(1 / 60); acc -= 1 / 60; } if (acc > 1 / 60) acc = 0; draw(d); } requestAnimationFrame(loop);
/* test hooks: freeze the clock, run frames by hand. Input still comes from real touches. */
window.T = { pause() { paused = true; }, run(n) { for (let i = 0; i < n; i++) tick(1 / 60); }, draw(dt = 1 / 30) { draw(dt); }, get s() { return s; }, get c() { return c; }, get input() { return inp(); }, get target() { return s.friends.find(f => f.id === cur && !f.held); }, aids, W, set mode(m) { mode = m; c.init = false; }, set start(v) { started = v; }, restart };
})();
