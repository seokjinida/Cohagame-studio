/* The game: input, the order of the screens, the clock, and what is said and heard. Rules are in sim.js, pictures in look.js, signs in ui.js. */
(function () {
const S = SIM, { CFG, V, clamp, key } = S, $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), test = Q.get('test') === '1', cv = $('gl'), stage = $('stage');
const save = GameMeta.createSave({ key: 'sky-hands', version: 2, defaults: KEEP.DEFAULTS, migrate: KEEP.migrate }); save.load(); save.data = KEEP.clean(save.data); save.data.v = 2; const D = () => save.data;
let W; try { W = LOOK3D.makeWorld(cv); } catch (e) { UI.size(); $('set').classList.add('hide'); UI.layer(`<div class="h" style="top:40%;font-size:18px">이 브라우저에서는 열 수 없어요</div><button class="btn main" data-b="re" style="left:${UI.W / 2 - 100}px;top:50%;width:200px;height:56px">다시 열기</button>`, true); UI.on('re', () => location.reload()); return; }
const rndSeed = () => 1 + (Math.random() * 2e9 | 0), newRun = () => ({ jump: 1, seed: rndSeed(), carry: [], beds: 0, time: 0, photos: [null, null, null, null, null, null], stars: { 1: [] } });
let mode = 'title', s, c = S.camCreate(), T0 = null, sg = '', openT = 9, solo = null, plans = [], cleanBad = null, badNow = false, boltT = 9, fall = 0, paused = true, manual = false, speed = 1, left = 0, acc = 0, last = 0, bl = null, photoOf = null, since = 0, doorT = 0, doorLock = 0, spin = 0, back = 'title', late = [], frameMs = [], saveT = 0, draggedFar = false, counting = null, settingsOpen = false, title0 = 0;
let storeTold = false; function store() { const d = D(), all = d.recent.slice(), no = () => { d.recent = all; return false; }; if (save.save()) return true; /* the box is full: let go of the oldest pictures first */ while (d.recent.length) { d.recent.pop(); if (save.save()) return true; } const A = Object.keys(d.album); for (const k of A) { const was = d.album[k].img; d.album[k].img = ''; if (save.save()) return true; d.album[k].img = was; } /* nothing can be kept: at least they stay until the page is closed */ return no(); }

/* ---- input: one finger, one pad that starts wherever the finger lands */
let pad = null, px = 0, py = 0;
const onPad = e => e.target === cv || (e.target.closest && !e.target.closest('button') && !e.target.closest('#win') && !(e.target.closest('.scroll')) && !$('layer').classList.contains('paper'));
addEventListener('pointerdown', e => { if (pad || !onPad(e) || turned()) return; /* when the finger came down, not when a busy page got to hear of it */ const at = Math.min(e.timeStamp || 1e12, performance.now()); AU.start(); pad = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), fresh: true }; px = e.clientX; py = e.clientY; AU.wake(); if (mode === 'title' && !settingsOpen && at > doorLock) { begin(); } else if (mode === 'door' && at > doorLock && doorT > .1) { jumpOff(); } else if (mode !== 'bloom' && mode !== 'play') pad.dead = true; });
addEventListener('pointermove', e => { if (!pad || e.pointerId !== pad.id) return; px = e.clientX; py = e.clientY; const d = Math.hypot(px - pad.x, py - pad.y), m = CFG.dragDead + CFG.dragPx; if (d > 30) draggedFar = true; if (d > m) { const k = (d - m) / d; pad.x += (px - pad.x) * k; pad.y += (py - pad.y) * k; } });
const lift = e => { if (pad && (!e || e.pointerId === pad.id)) { pad = null; } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault());
const input = () => { if (!pad || pad.dead) return { hold: false, x: 0, z: 0 }; const x = px - pad.x, y = py - pad.y, d = Math.hypot(x, y), l = clamp((d - CFG.dragDead) / CFG.dragPx, 0, 1); return { hold: true, x: d ? x / d * l : 0, z: d ? y / d * l : 0 }; };

/* ---- the order of things */
const run = () => D().run, octo = () => D().done > 0;
function build(j, seed, carry) { counting = null; UI.count(''); s = S.create(j, seed, carry, { octo: octo() }); s.eyeSet = true; T0 = null; sg = ''; plans = []; cleanBad = null; badNow = false; boltT = 9; left = 0; acc = 0; bl = null; fail = false; late = []; lampAt = flyAt = -9; lampRun = 0; W.reset(); UI.hud(false); UI.hush(); UI.bloomBtn(false); UI.cards('', ''); UI.edge(null); UI.swarms([]); UI.lift(null); UI.holdHand(false); UI.pad(null); W.theme(LOOK3D.THEME[j]); tuneRatio(); }
function toTitle() { mode = 'title'; solo = null; const r = run(); build(r ? r.jump : 1, r ? r.seed : 7, r ? r.carry : []); if (r) s.beds = 0; c = S.camCreate(); title0 = performance.now(); doorLock = performance.now() + 400; UI.title({ album: D().album, owned: D().owned, resume: r ? r.jump : 0, ok: save.ok }); UI.gear(true); UI.on('album', () => album('title')); UI.on('closet', () => closet('title')); UI.on('anew', () => { AU.tap(); UI.confirm(); settingsOpen = true; UI.on('no', () => { UI.window(''); settingsOpen = false; doorLock = performance.now() + 300; }); UI.on('yes', () => { UI.window(''); settingsOpen = false; D().run = null; D().said = []; store(); toTitle(); }); }); AU.hum([], false); }
function begin() { if (!run()) { const r = newRun(); r.seed = s.seed === 7 ? rndSeed() : s.seed; D().run = r; D().said = []; store(); if (!solo) build(1, r.seed, []); } jumpOff(); }
function door(j, seed, carry) { mode = 'door'; build(j, seed, carry); c = S.camCreate(); doorT = 0; doorLock = performance.now() + 400; UI.door(j); UI.gear(true); AU.hum(carry.map(f => f.who), true); }
function jumpOff() { mode = 'play'; paused = false; UI.layer('', false); UI.hud(true); UI.gear(true); UI.holdHand(false); c.swoop = 1.4; const top = CFG.J[s.jump].alt; UI.bar(s, top, 1000); s.beds0 = solo ? 0 : run().beds; AU.fold(); AU.buzz(8); draggedFar = false; if (s.jump === 3) { UI.say(`등불 ${CFG.J3.goal}개를 켜요`, 0, { ms: 3200, big: true }); once('sweep', '끌어서 등불을 덮어요', 0, { ms: 9000, ok: () => s.lit >= 20 }); } if (s.jump === 6) UI.say(`${CFG.J6.want}명이 손잡아요`, 0, { ms: 3200, big: true }); }
const said = k => D().said.includes(k), once = (k, text, pri, o) => { if (said(k)) return; D().said.push(k); UI.say(text, pri, o); };
function toBloom() { mode = 'bloom'; bl = { t: 0, bud: 0, held: 0, idle: 0, open: -1, need: !!pad, shot: false }; UI.fade(0); UI.bloomBtn(false); UI.edge(null); UI.swarms([]); UI.lift(null); UI.pad(null); UI.hush(); UI.gear(false); AU.won(); }
function takePhoto() {
  const size = Math.min(cv.width, cv.height * .75), h = size * 4 / 3, cx = cv.width / 2, cy = cv.height * .46, x = cx - size / 2, y = clamp(cy - h / 2, 0, cv.height - h), o = document.createElement('canvas'); o.width = 300; o.height = 400; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, x, y, size, h, 0, 0, 300, 400);
  if (s.rest && s.rest.length) { /* friends who did not come through wave from the edge, under parachutes */ const n = Math.min(8, s.rest.length); for (let i = 0; i < n; i++) { const X = i % 2 ? 282 - (i >> 2) * 4 : 18 + (i >> 2) * 4, Y = 60 + (i >> 1) * 88, col = W.colors(s, s.rest[i]); g.fillStyle = col[0]; g.strokeStyle = '#1E2A5A'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 14, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(X - 12, Y); g.lineTo(X, Y + 20); g.lineTo(X + 12, Y); g.stroke(); g.beginPath(); g.arc(X, Y + 21, 6, 0, 7); g.fillStyle = '#FFD3AE'; g.fill(); g.stroke(); g.fillStyle = col[0]; g.fillRect(X - 5, Y + 27, 10, 9); g.strokeRect(X - 5, Y + 27, 10, 9); } }
  return o.toDataURL('image/jpeg', .7);
}
function finishJump(img) {
  const shape = S.shapeName(S.cellsOf(s), s.flower), n = S.friendsOf(s), d = D(), beds = s.beds + (s.beds0 || 0), p = { shape, n, jump: s.jump, beds, img }, fresh = !d.album[shape]; let outfit = '';
  if (fresh || n >= d.album[shape].n) d.album[shape] = p; if (fresh && d.owned.length < 9) { const i = d.owned.length; d.owned.push(i); d.wear = d.wear.filter(w => LOOK3D.OUTFITS[w][1] !== LOOK3D.OUTFITS[i][1]); d.wear.push(i); outfit = LOOK3D.OUTFITS[i][0]; }
  d.recent.unshift(p); d.recent.length = Math.min(12, d.recent.length); const carry = S.carryOf(s); let photos, button;
  if (solo) { photos = [null, null, null, null, null, null]; photos[s.jump - 1] = p; button = '끝 화면으로'; }
  else { const r = run(); r.photos[s.jump - 1] = p; photos = r.photos; button = s.jump === 6 ? '사진 모두 보기' : '다음 점프'; if (s.jump < 6) { r.jump = s.jump + 1; r.carry = s.jump === 1 ? carry.filter(f => f.who === 1).map(f => ({ ...f, cell: near1(f.cell) })) : carry; r.stars[r.jump] = r.carry; r.seed = rndSeed(); if (test && Q.get('seed')) r.seed = +Q.get('seed') * 10 + r.jump; r.beds = 0; } else { d.last = { time: r.time, photos: r.photos.slice(), stars: r.stars }; r.over = true; d.first = !d.done; d.done++; d.run = null; } }
  store(); photoOf = p; mode = 'photo'; UI.hud(false); UI.gear(false); (again = () => { UI.photo({ photo: p, photos, fresh, outfit, button, album: D().album }); UI.on('next', next); })(); AU.hum([], false); AU.wind(44, false);
}
const near1 = c => S.NB.some(d => key(d) === key(c)) ? c : [1, 0];
function next() { AU.tap(); if (solo || s.jump === 6) { solo = null; return end(); } const r = run(); door(r.jump, r.seed, r.carry); }
function end() { mode = 'end'; back = 'end'; again = end; UI.gear(false); UI.hud(false); const d = D(), L = d.last || { time: 0, photos: [], stars: {} }, first = d.first; d.first = false; UI.end({ time: L.time, photos: L.photos, album: d.album, octo: first });
  if (first) { const o = $('octo'), shut = () => { o.remove(); UI.hold(400); }; setTimeout(() => o.addEventListener('pointerup', shut), 800); setTimeout(() => o.isConnected && shut(), 3300); }
  UI.on('again', () => { AU.start(); d.run = newRun(); d.said = []; store(); door(1, d.run.seed, []); }); UI.on('album', () => album('end')); UI.on('closet', () => closet('end')); hows(); document.querySelectorAll('#layer [data-pic]').forEach(b => b.addEventListener('click', () => { const p = L.photos[+b.dataset.pic]; if (p) big(p); }));
  UI.on('pick', () => { UI.pick({ photos: L.photos }); UI.on('shut', () => UI.window('')); document.querySelectorAll('#win [data-j]').forEach(b => b.addEventListener('click', () => { const j = +b.dataset.j; UI.window(''); solo = { j }; const st = L.stars[j] || [], ok = st.length >= KEEP.least[j] ? st : S.roundCells(KEEP.least[j] + 1).slice(1).map((c, i) => ({ who: i + 1, kind: 'plain', cell: c })); door(j, rndSeed(), j === 1 ? [] : ok); })); }); }
function big(p) { UI.big(p); UI.on('shut', () => UI.window('')); }
/* an empty place tells how the shape is made */
const hows = () => document.querySelectorAll('#layer [data-how]').forEach(b => b.addEventListener('click', () => { AU.tap(); UI.how(b.dataset.how); UI.on('shut', () => UI.window('')); }));
const goBack = to => to === 'end' ? end() : toTitle();
function album(from) { mode = 'album'; again = () => album(from); UI.gear(false); const d = D(); UI.album(d); UI.on('close', () => goBack(from)); hows(); document.querySelectorAll('#layer [data-shape]').forEach(b => b.addEventListener('click', () => big(d.album[b.dataset.shape]))); document.querySelectorAll('#layer [data-recent]').forEach(b => b.addEventListener('click', () => big(d.recent[+b.dataset.recent]))); }
function closet(from) { again = () => closet(from); if (mode !== 'closet') { build(1, 7, []); s.friends = []; } mode = 'closet'; UI.gear(false); const d = D(); UI.closet(d); UI.on('close', () => goBack(from)); document.querySelectorAll('#layer [data-w]').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.w; if (d.wear.includes(i)) d.wear = d.wear.filter(w => w !== i); else { d.wear = d.wear.filter(w => LOOK3D.OUTFITS[w][1] !== LOOK3D.OUTFITS[i][1]); d.wear.push(i); } spin = .001; store(); AU.tap(); closet(from); })); }
function settings() { if (settingsOpen || !['title', 'play', 'door'].includes(mode)) return; settingsOpen = true; const was = mode; lift(); AU.wind(44, false); AU.hum([], false); UI.settings({ title: was === 'title' }); UI.toggle('snd', D().sound); UI.toggle('calm', D().calm);
  GameMeta.soundToggle({ button: $('snd'), get: () => D().sound, set: v => { D().sound = v; AU.muted = !v; }, onChange: v => { UI.toggle('snd', v); store(); if (v) { AU.start(); AU.tap(); } } }); $('calm').addEventListener('click', () => { D().calm = !D().calm; UI.toggle('calm', D().calm); store(); AU.tap(); });
  UI.on('back', () => { UI.window(''); settingsOpen = false; doorLock = performance.now() + 300; if (was === 'play') resume(); }); UI.on('home', () => { UI.window(''); settingsOpen = false; if (solo) { solo = null; end(); } else { keepPenalty(); toTitle(); } }); }
$('set').addEventListener('click', settings); $('bloom').addEventListener('click', () => { if (mode === 'play' && s.state === 'fall' && s.goal && S.friendsOf(s) >= s.goal) { AU.tap(); S.finish(s); } });
/* reloading or going back to the title never wipes out a landing on the cloud bed, nor the time already spent */
function keepPenalty() { if (solo || !run()) return; run().beds = (s.beds0 || 0) + s.beds; store(); }
function resume() { counting = { t: 2 }; UI.count('2'); }

/* ---- what the next holes would say about my shape: worked out only when a place, a friend or a hole changes */
function think() {
  if (s.jump === 3) { plans = []; const on = mode === 'play' && s.state === 'fall'; cleanBad = on ? S.sitting(s) : null; badNow = on && cleanBad.size > 0; /* said while the crosses are there */ badAt = badNow ? badAt || performance.now() : 0; if (badNow && !UI.saying && performance.now() - badAt > 250) once('sit', '✕ 친구는 앉아요', 1, { ms: 2800, ok: () => !badNow }); if (mode === 'play') UI.cards('', ''); return; }
  const q = S.curSheet(s), j = s.jump, on = mode === 'play' && q && (j === 5 || (j === 4 && S.focusHole(s))) && s.state === 'fall'; fits = mode === 'play' && q && s.state === 'fall' && S.focusHole(s) && !S.reds(s).length; if (!on) { badNow = false; if (plans.length) plans = []; cleanBad = null; if (mode === 'play') UI.cards('', ''); return; }
  const f = T0 && T0.pull < 0 && T0.pv && !S.focusHole(s) ? T0 : null, add = f ? f.cells.map(c => S.plus(c, f.pv)) : [], k = s.members.map(m => key(m.cell)).join(' ') + '/' + add.map(key).join(' ') + '/' + q.k + '.' + q.holes.map(h => h.R.toFixed(1)) + '.' + (q.tries || 0) + (s.easy ? '!' : ''); badNow = S.focusHole(s);
  if (k !== plans.k) { plans = q.holes.map(h => { const me = S.cellsOf(s), sl = S.slack(s), all = me.concat(add), fit = S.bestFit(all, h, sl), out = (cells, ft) => new Set(cells.filter(c => { const p = S.cellOff(c); return S.holeD(h, h.x + p.x + ft.x, h.z + p.z + ft.z) > sl; }).map(key)), bad = out(all, fit); return { h, me, add, fit, bad, enough: all.length - bad.size > s.goal, worse: add.length > 0 && all.length - bad.size <= s.goal && bad.size > S.bestFit(me, h, sl).n }; }); plans.k = k; }
  if (badNow) { cleanBad = new Set(S.reds(s).map(m => key(m.cell))); } else { const b = plans.slice().sort((a, b) => a.bad.size - b.bad.size)[0]; cleanBad = b.bad; }
  if (j === 5) { const [w, h] = UI.cardSize(j), ck = plans.k + badNow; if (ck !== think.k) { const hit = think.n && think.n < s.members.length; think.k = ck; think.n = s.members.length; UI.cards(plans.map((p, i) => UI.card({ hole: p.h, me: p.me, add: p.add, fit: p.fit, bad: p.bad, worse: p.worse, enough: p.enough, grow: performance.now() < widen, w, h })) .join(''), ck, hit ? 'hit' : ''); } }
}

/* ---- events from the rules: picture, sound and touch in the same frame */
const WORD = { umbrella: '우산 덕에 빨리 멈춰요', big: '덩치 덕에 우리도 빨라져요', dog: '강아지 덕에 옆으로 휙', octo: '문어 팔은 멀리 닿아요' }, NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const swims = f => f && f.swim && s.t - f.missAt < .1; /* "I am coming" is said instead */
function events() {
  for (const e of s.ev.splice(0)) switch (e.k) {
    case 'push': W.fx.push(s); AU.push(); AU.buzz(20); break;
    case 'hoop': if (T0) W.fx.hoop(s, T0); AU.hoop(); AU.buzz(10); break;
    case 'catch': if (e.add > 1) pop('+' + e.add, e.at, 1); W.fx.catch(s, e); AU.clap(e.whos, e.gold); AU.buzz(25); c.pop = .25; fail = false; if (WORD[e.kind] && e.whos.length === 1) once('kind-' + e.kind, WORD[e.kind], 2, { ms: 2000 }); break;
    case 'bump': W.fx.bump(s, e); AU.bump(); AU.buzz(40); fail = true; pop('너무 늦었어요', e.at); break;
    case 'miss': { const f = s.friends.find(f => f.id === e.id); fail = true; if (f && !swims(f)) { const n = W.near(s, f); pop(e.why === 'far' ? '너무 멀어요' : '너무 일러요', { x: n.x, y: f.p.y, z: n.z }); AU.miss(); } break; }
    case 'bolt': boltT = 0; W.fx.bolt(s); AU.bolt(); AU.buzz(30); UI.say('번개에 흩어졌어요!', 0, { ms: 1800, now: true }); once('bolt', '구멍에 맞게 이어요', 0, { ms: 5000 }); break;
    case 'ours': UI.say('우리 모양 구멍이에요!', 0, { ms: 3000, now: true }); AU.chord(12); AU.buzz(20); break;
    case 'cloud': { W.fx.cloud(s, e, e.sheet); AU.pass(e.clean); AU.buzz(20); if (e.lost) { AU.snag(e.lost); AU.buzz(30); if (e.through) once('snag', '✕ 친구는 걸려요', 1, { ms: 2800 }); } if (s.jump === 5 && e.through) { UI.say('통과!', 0, { ms: 1400, now: true }); AU.chord(20); } if (s.jump === 6 && e.through) { UI.say('모두 통과!', 0, { ms: 1400, now: true }); W.fx.fire(s, S.count(s) >= CFG.J6.want); AU.fire(); AU.buzz(60); } break; }
    case 'bed': { AU.bed(); AU.buzz(40); W.fx.bed(s); UI.say(e.why === 'hole' ? (s.jump === 6 ? '그림자를 구멍에 쏙' : '구멍을 놓쳤어요') : e.why === 'few' ? (NUM[e.left] || e.left) + ' 명 모자라요' : (NUM[e.left] || e.left) + ' 명만 더!', 0, { ms: 2200, now: true }); UI.blink(); keepPenalty(); break; }
    case 'lamp': { if (s.t - lampAt > .7) lampRun = 0; lampAt = s.t; const was = lampRun; lampRun += e.n; AU.lamps(was % 15, e.n); if ((was / 15 | 0) < (lampRun / 15 | 0)) { AU.chord(lampRun % 24); AU.buzz(20); } if (s.t - flyAt > .16) { flyAt = s.t; const p = S.project(c, e.at, UI.W, UI.H); UI.lampFly(p.x, p.y); } break; }
    case 'join': AU.swarm(e.n); AU.buzz([15, 30, 25]); pop('+' + (e.back || 1), e.at, 1); break;
    case 'sit': AU.soft(); AU.buzz(25); break; case 'soft': AU.soft(); AU.buzz(25); c.pop = .25; break;
    case 'swim': { const f = s.friends.find(f => f.id === e.id); if (f) { const n = W.near(s, f); pop('내가 갈게요!', { x: n.x, y: f.p.y, z: n.z }, 1); } break; }
    case 'go': UI.say('이제 구멍으로!', 0, { ms: 2200, now: true }); AU.chord(7); break;
    case 'again': UI.say('구멍이 넓어졌어요', 0, { ms: 2600, now: true }); widen = performance.now() + 1300; break;
    case 'help': break; case 'wave': break; case 'won': break;
  }
}
function words() { const h = S.hoop(s, T0 || { v: s.v, p: s.p }); if (s.jump === 1) { if (S.count(s) === 1 && T0 && s.hold && h && s.p.y - T0.p.y - h < 22) once('hoop', '노랄 때 손을 떼요', 0, { ms: 6000, ok: () => !s.hold || S.count(s) > 1 }); if (S.count(s) === 2 && T0 && !s.friends.some(f => f.pull >= 0)) { if (!said('drag')) draggedFar = false; once('drag', '누른 채 끌어요', 0, { ms: 9000, ok: () => draggedFar }); } }
  if (s.jump === 2) { if (T0 && T0.kind === 'big' && !T0.calm) once('big', '노랄 때까지 꾹!', 0, { ms: 7000, ok: () => !s.friends.some(f => f.kind === 'big' && f.pull < 0) }); if (T0 && T0.pair) once('pair', '한 번에 둘 다?', 0, { ms: 3000 }); } if (s.jump === 4) once('sheet', '그림자를 구멍에 쏙', 0, { ms: 4000 }); if (s.jump === 5 && !S.curSheet(s)?.go && S.focusHole(s) && S.toSheet(s) <= CFG.focus) once('go', '이제 구멍으로!', 0, { ms: 3000 }); }
/* a word right where it happened */
function pop(text, at, good) { const p = S.project(c, at, UI.W, UI.H); UI.pop(text, p.z > 1 ? p.x : UI.W / 2, p.z > 1 ? p.y : UI.H / 2, good); }

/* ---- one tick of the clock */
function tick(dt, inp) { since += dt;
  fall += (CFG.fallFriend - (mode === 'play' ? s.v.y : 0)) * dt; if (spin > 0) { spin += dt * 9; if (spin > 6.28) spin = 0; } boltT += dt;
  if (mode === 'play') {
    if (!solo && run()) run().time += dt; const was = s.hold, old = T0 && T0.id; if (s.jump === 3) s.eye = c.f ? c.pos : null; S.step(s, inp, dt); T0 = s.state === 'fall' ? S.target(s, s.cur) : null; if (was !== s.hold && s.stun <= 0) { if (s.hold) { AU.fold(); AU.buzz(8); } else { AU.open(); AU.buzz(12); W.fx.open(s); } }
    const g = T0 ? S.sign(s, T0) : ''; if (g === 'open' && sg !== 'open') openT = 0; else openT += dt; sg = g; events(); if (s.state === 'fall') words();
    if (s.state === 'won' && !s.friends.some(f => f.pull >= 0)) { left += dt; if (left > (s.jump === 3 ? 2.3 : .35)) toBloom(); } if ((saveT += dt) > 8) { saveT = 0; if (!solo) store(); }
  } else if (mode === 'bloom') {
    if (!solo && run()) run().time += dt; S.step(s, { hold: false, x: 0, z: 0 }, dt); s.ev.length = 0; bl.t += dt; if (bl.need && !pad) bl.need = false; const hold = pad && !bl.need && bl.open < 0, before = bl.bud;
    if (bl.open >= 0) { bl.open += dt; bl.bud = 0; } else { if (hold) { if (!bl.held) AU.bud(); bl.held += dt; bl.idle = 0; if (bl.held >= .4 && bl.held - dt < .4) AU.buzz(10); } else { if (bl.held >= .4) openFlower(); else { if (bl.held) { bl.auto = true; bl.autoT = bl.held; bl.held = 0; } /* a short tap is enough */ if (bl.t > 1.2) bl.idle += dt; if (bl.auto) { bl.autoT += dt; if (bl.autoT > .45) openFlower(); } else if (bl.idle > 2.5) { bl.auto = true; bl.autoT = 0; AU.bud(); } } } if (bl.open < 0) bl.bud = S.clamp(bl.bud + (hold || bl.auto ? dt / .16 : -dt / .2), 0, 1); }
  } else if (mode === 'door') doorT += dt;
  if (s.state === 'bed' && mode === 'play') { /* soft cloud below us */ }
  const cm = mode === 'title' ? 'title' : mode === 'bloom' ? 'bloom' : mode === 'door' ? 'door' : s.jump === 3 && s.state === 'won' ? 'glow' : 'play'; if (c.pop > 0) c.pop -= dt; c.punch = D().calm || !(c.pop > 0) ? 0 : .04 * Math.sin(Math.PI * c.pop / .25);
  if (mode === 'closet') { const H = UI.H, y = (UI.small ? 150 : 178) / H; /* room for ears and a crown under the title */ Object.assign(c, { pitch: 76, dist: UI.small ? 13.5 : 13, look: { ...s.p }, init: true }); place(y); } else if (cm === 'title') { const sh = S.shape(s), th = Math.tan(CFG.fov * Math.PI / 360); Object.assign(c, { pitch: 64, dist: Math.max(15, (sh.w / 2 + 1.5) / (th * UI.W / UI.H)), look: V.add(s.p, sh.mid), anchor: .5, init: true }); place(.5); }
  else { if (c.swoop > 0) c.swoop -= dt; const rate = CFG.cam.degps; CFG.cam.degps = c.swoop > 0 ? 60 : rate; S.camStep(c, s, T0, UI.W / UI.H, dt, cm, D().calm); CFG.cam.degps = rate; }
}
function place(anchor) { Object.assign(c, S.basis(c.pitch * Math.PI / 180)); const th = Math.tan(CFG.fov * Math.PI / 360); c.anchor = anchor; c.pos = V.add(V.sub(c.look, V.mul(c.f, c.dist)), V.mul(c.u, -(1 - 2 * anchor) * th * c.dist)); }
function openFlower() { bl.open = 0; bl.bud = 0; AU.bloom(S.friendsOf(s)); if (s.jump === 6) AU.fire(); AU.buzz(60); W.fx.bloom(s, s.jump === 6 && S.count(s) >= CFG.J6.want); UI.ringer(null); UI.holdHand(false); UI.hush(); }

function draw(dt) {
  if (['photo', 'end', 'album'].includes(mode)) return; think(); if (manual) dt = Math.min(.5, since); since = 0;
  if (!c.f) S.camStep(c, s, T0, UI.W / UI.H, 1e-6, mode === 'door' ? 'door' : 'play', D().calm);
  W.draw({ s, cam: c, fits, dt, mode: mode === 'bloom' && bl.open >= 0 ? 'photo' : mode, T: T0, sign: sg, openT, bad: cleanBad, badNow, bud: bl ? bl.bud : 0, bloomT: bl ? bl.open : -1, boltT, glowT: s.state === 'won' ? left + (bl ? bl.t : 0) + .01 : 0, fall, calm: D().calm, wear: D().wear, spin });
  if (mode === 'play') { UI.tick(s, { color: i => { const m = s.members[i + 1]; return m ? W.colors(s, m.who)[0] : SKYLOOK.PAL.friends[i % 6][0]; }, bolt: boltT < .5, calm: D().calm }); UI.sayTick(); AU.wind(44 + Math.max(0, 6 - s.v.y) * (s.state === 'bed' ? 0 : 1), !settingsOpen && !counting); AU.hum(s.members.slice(1).map(m => m.who), !settingsOpen && !counting);
    let e = null, p = null; if (T0 && s.state === 'fall') { p = S.project(c, T0.p, UI.W, UI.H); if (p.z < 1) p = { x: UI.W / 2, y: T0.p.y > s.p.y ? -50 : UI.H + 50 }; if (p.x < -8 || p.x > UI.W + 8 || p.y < -8 || p.y > UI.H + 8) e = p; } if (s.jump === 3) edges3(); UI.edge(e, T0 && W.colors(s, T0.whos[0])[0], T0 && T0.p.y > s.p.y + 2);
    /* the hand that lets go: beside the ring, exactly as long as it is yellow. In the first two jumps always, later after a miss */
    const g = W.view.ringAt; if (g && W.view.ringOpen && s.hold && (s.jump < 3 || fail)) { const h = S.project(c, g, UI.W, UI.H), r = g.r * h.k; let x = h.x + r + 30; if (x > UI.W - 84) x = h.x - r - 30; UI.lift(h.z > 0 ? { x, y: clamp(h.y, 150, UI.H - 40) } : null); } else UI.lift(null);
    UI.pad(pad && !pad.dead && s.state === 'fall' ? pad : null, px, py); UI.bloomBtn(s.jump === 2 && s.state === 'fall' && S.friendsOf(s) >= s.goal && s.friends.some(f => !f.leave) && !(pad && inBtn())); }
  else if (mode === 'bloom') { const auto = !pad && bl.t > 1.2 && bl.open < 0; UI.holdHand(auto && !bl.auto); if (s.jump === 1 && bl.open < 0 && bl.t > .2) UI.say('눌렀다 떼면 찰칵!', 0, { ms: 60000 }); UI.sayTick(); UI.ringer(pad && !bl.need && bl.open < 0 ? { x: px, y: py } : null, clamp(bl.held / .4, 0, 1)); AU.wind(46, true);
    if (bl.open >= .62 + S.shape(s).w / 6 * .06 && !bl.shot) { bl.shot = true; bl.img = takePhoto(); UI.flash(.35, .12); AU.snap(); } if (bl.shot && bl.open > (s.jump === 6 ? 2.6 : 1.15) + S.shape(s).w / 6 * .06) finishJump(bl.img); }
  else if (mode === 'door') { UI.holdHand(doorT > 1.5); AU.wind(46, true); }
}
let fits = false, fail = false, badAt = 0, widen = 0, lampAt = -9, lampRun = 0, flyAt = -9;
/* no lantern to be seen ahead: point at the next ones */
function edges3() { if (s.state !== 'fall') return UI.swarms([]); let n = null; for (const q of s.swarms) for (const l of q.lamps) { const H = s.p.y - q.y - l.dy; if (l.lit || H < 2 || H > 60) continue; const p = S.project(c, { x: l.x, y: q.y + l.dy, z: l.z }, UI.W, UI.H); if (p.z > 1 && p.x > 0 && p.x < UI.W && p.y > 0 && p.y < UI.H) return UI.swarms([]); if (!n || H < n.H) n = { H, id: q.id, ...p }; } UI.swarms(n ? [n] : []); }
const inBtn = () => { const r = stage.getBoundingClientRect(); return px > r.right - 140 && py > r.bottom - 130; };

/* ---- clock */
const stepAll = dt => { if (settingsOpen || hidden || turned()) return 0; if (counting) { const o = Math.ceil(counting.t); counting.t -= dt; if (counting.t <= 0) { counting = null; UI.count(''); } else if (Math.ceil(counting.t) !== o) UI.count(String(Math.ceil(counting.t))); return 0; } return dt; };
let hidden = false; const turned = () => getComputedStyle($('turn')).display !== 'none';
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = true; lift(); AU.sleep(); if (!solo && run()) keepPenalty(); } else { hidden = false; AU.wake(); last = 0; if (mode === 'play' && !settingsOpen) resume(); } }); addEventListener('pagehide', () => { if (mode === 'play') keepPenalty(); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); hidden = true; lift(); }); cv.addEventListener('webglcontextrestored', () => { W.rebuild(); hidden = false; if (mode === 'play') resume(); });
function resize() { const [w, h] = UI.size(); W.size(w, h); if (mode === 'play') UI.bar(s, CFG.J[s.jump].alt, 1000); think.k = ''; plans.k = ''; }
/* the pages made of paper are laid out again when the window really has another size, not while the phone lies on its side */
let again = null, laid = ''; addEventListener('resize', () => { if (turned()) { lift(); return; } resize(); const k = UI.W + 'x' + UI.H, other = k !== laid; laid = k; if (mode === 'title') toTitle(); else if (other && again && ['photo', 'end', 'album', 'closet'].includes(mode)) { UI.window(''); again(); } });
function tuneRatio() { if (frameMs.length < 200) return; const a = frameMs.reduce((x, y) => x + y, 0) / frameMs.length; frameMs = []; if (a > 1000 / 45) { const r = W.ratio; W.ratio = r > 1.5 ? 1.5 : Math.min(r, 1.25); W.size(UI.W, UI.H); } }
function frame(t) { requestAnimationFrame(frame); if (manual) return; const raw = last ? t - last : 16; last = t; if (mode === 'play' && raw < 250) { frameMs.push(raw); if (frameMs.length > 1200) frameMs.shift(); } const dt = Math.min(.1, raw / 1000) * speed; acc += stepAll(dt); let n = 0; while (acc >= 1 / 60 && n++ < 4 * speed) { acc -= 1 / 60; tick(1 / 60, input()); } if (n > 4 * speed) acc = 0; draw(stepAll(1e-9) ? Math.min(dt, .05) : 0); }
AU.muted = !D().sound; resize(); laid = UI.W + 'x' + UI.H; toTitle(); requestAnimationFrame(frame);
if (test) window.__test = { S, W, get s() { return s; }, get c() { return c; }, get mode() { return mode; }, get T() { return T0; }, get save() { return save; }, get plans() { return plans; }, get bad() { return cleanBad; }, get counting() { return counting; }, input, set speed(v) { speed = v; }, pause() { manual = true; }, play() { manual = false; last = 0; }, run(n, f) { for (let i = 0; i < n; i++) { const k = stepAll(1 / 60); if (k) tick(1 / 60, f ? f() : input()); } }, draw(dt = 1 / 30) { draw(dt); }, go(j, seed, carry) { const r = newRun(); r.jump = j; r.seed = seed; r.carry = carry; r.stars[j] = carry; D().run = r; UI.window(''); settingsOpen = false; door(j, seed, carry); jumpOff(); }, door(j, seed, carry) { D().run = { ...newRun(), jump: j, seed, carry }; door(j, seed, carry); }, end, closetNow() { closet('title'); }, finish() { S.finish(s); },
  get info() { const q = S.curSheet(s); return { state: s.state, jump: s.jump, H: T0 ? s.p.y - T0.p.y : 0, rel: T0 ? T0.v.y - s.v.y : 0, hoop: T0 ? S.hoop(s, T0) : 0, sign: sg, cells: S.cellsOf(s), hole: q && q.holes.map(h => h.type), snag: cleanBad && [...cleanBad], lit: s.lit, passed: s.passed, goal: s.goal, n: S.friendsOf(s) }; } };
})();
