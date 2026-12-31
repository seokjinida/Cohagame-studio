/* blend-in: the run (rooms, snacks, phases, clock, lessons, gifts). No DOM. Time only moves through tick(dt).
 * Every visible change is announced through on(type, data). g.run is plain JSON: main.js stores it on 'save'.
 * phases: title door room arrive paint gaze eat caught change full gift done album */
(function (root) {
'use strict';
const S = root.BlendSim || require('./sim.js'), SP = root.BlendSpots || require('./spots.js');
const CFG = S.CFG, GIFTS = ['socks', 'keen', 'wrap'];

function createGame(opt) {
  /* opt: { view(spot, look index, pieces) -> {bg, body, geo} (reads the background once), on(type,data), blind: bots that ignore guidance } */
  const on = opt.on || (() => {}), rooms = opt.rooms || SP.ROOMS;
  const g = {
    phase: 'title', run: null, spot: null, look: 0, t: 0, dur: 0, fast: false, hold: false,
    paints: [null, null, null], pose: 0, pos: { x: 0, y: 0 }, pieces: 0,
    clock: 0, clockMax: 0, prints: 0, printsMax: CFG.steps, free: false, knock: false, again: false,
    reason: null, lesson: null, idle: 0, best: 0, fits: false, sliding: false, turning: 0, queue: { turn: false, part: -1 },
    score: { value: 0, shown: 0, parts: [0, 0, 0], lost: [1, 1, 1] }, wasPass: false, v: null, verdict: false,
    stuck: 0, still: 0, off: null, goal: null, help: null, tries: 0, moved: false, edge: null, clear: null, stale: false, news: false      // news: the owner has put new things on the table and the body has neither moved nor soaked since; stuck: s without passing where no footsteps run; help: the dotted place; clear: parts with one single colour behind them (gift)
  };
  let v = null;
  const enter = (p, d) => { g.phase = p; g.t = 0; g.dur = d || 0; g.fast = false; if (p !== 'paint') g.lesson = null; on('phase', p); };
  const has = gift => g.run.gifts.includes(gift), passes = () => g.score.shown >= CFG.pass, room = () => rooms[g.run.room];
  const rescore = () => { g.stale = false; g.score = S.measure(v.bg, v.body, g.paints, g.pose, g.pos.x, g.pos.y); };

  /* ---------- the run ---------- */
  g.fresh = () => ({ room: 0, belly: 0, eaten: [], lost: {}, gifts: [], wrapUsed: false, feast: 0, time: 0, seen: 0, got: {}, refilled: 0 });
  g.start = run => { g.run = run || g.fresh(); g.run.gifts = g.run.gifts.map(k => k === 'dough' ? 'keen' : k).filter(k => GIFTS.includes(k)); g.spot = null; on('save'); if (run && !room().feast && run.belly >= room().belly) afterFull(); else if (run) begin(); else { g.first = true; enter('door', CFG.tFirst); } };      // a new run shows the name of the first room
  /* filling the empty places of the album: every snack of one room, no belly */
  g.fill = (r, gifts, id) => { g.run = Object.assign(g.fresh(), { room: r, fill: true, gifts: gifts || [] }); g.spot = null; if (rooms[r].feast) go('T', 0); else if (id) go(id, 0); else enter('room'); };      // id: straight to this place
  /* the snacks of a room. extra: put out when they ran out, a place from before that was never solved */
  g.ids = () => { const l = room().teach.concat(room().pick); return g.run.extra ? l.map(id => id === room().candy ? g.run.extra : id) : l; };
  /* the room's candy put out again: the body starts somewhere else */
  g.startOf = (spot, look, geo) => { const a = spot.looks[look].again; if (!a || !g.run || g.run.fill || !g.run.moved || room().candy !== spot.id) return geo.start; const q = SP.project(geo, a[0], a[1]); return { x: Math.round(q[0]), y: Math.round(q[1]) }; };
  g.left = () => g.ids().filter(id => !g.run.eaten.includes(id));
  function begin() {
    const R = room(); if (g.run.done || g.run.feast >= 3) { g.run.done = true; g.spot = null; enter('done'); return; }
    if (!R.feast && g.run.belly >= R.belly) return roomDone();
    const next = R.teach.find(id => !g.run.eaten.includes(id));
    if (next) return go(next, 0); if (R.feast) return go('T', g.run.feast);
    let note = null; if (!g.left().length) {
      const r = g.run, id = rooms.slice(0, r.room).flatMap(q => q.pick).find(q => !(q in r.got) && SP.spot(q)); r.refilled++; r.extra = id || null;
      if (id) { r.eaten = r.eaten.filter(q => q !== id); r.lost[id] = 0; note = '주인이 다른 간식을 꺼내 놨어요'; } else { r.eaten = r.eaten.filter(q => q !== R.candy); r.lost[R.candy] = 0; r.moved = !r.moved; note = '주인이 사탕을 또 꺼내 놨어요'; }
    }
    g.spot = null; enter('room'); if (note) on('note', note);
  }
  g.choose = id => { if (g.phase !== 'room' || !(g.run.fill ? g.ids() : g.left()).includes(id)) return false; go(id, 0); return true; };
  g.canLeave = () => g.phase === 'paint' && !g.spot.feast && (g.run.fill || !g.spot.teach);
  g.leave = () => { if (!g.canLeave() || g.turning > 0) return false; g.spot = null; g.reason = null; if (g.run.fill) enter('room'); else begin(); return true; };
  function go(id, look) {
    g.spot = SP.spot(id); g.look = look; g.paints = [null, null, null]; g.pose = 0; g.reason = null; g.wasPass = g.sliding = g.free = g.again = false; g.pieces = g.spot.value - (g.run.lost[id] || 0);
    g.clock = g.clockMax = g.prints = 0; g.idle = g.best = g.turning = 0; g.queue = { turn: false, part: -1 }; g.fits = false;
    v = g.v = opt.view(g.spot, look, g.pieces); { const s = g.startOf(g.spot, look, v.geo); g.pos = { x: s.x, y: s.y }; } g.goal = g.off = null; g.news = false; g.still = 0; g.score = { value: 0, shown: 0, parts: [0, 0, 0], lost: [1, 1, 1] }; g.stale = true; g.stuck = g.tries = 0; g.moved = false; g.help = g.clear = g.edge = right = null; enter('arrive', CFG.tArrive);
  }
  g.goto = go;
  /* the picture changed (piece taken, table laid again, new size): the caller keeps the place, colours stay */
  g.refreshView = () => { v = g.v = opt.view(g.spot, g.look, g.pieces); const c = S.clampPos(v.geo, g.pose, g.pos.x, g.pos.y); g.pos = { x: c.x, y: c.y }; rescore(); };
  function finishSnack() {
    const r = g.run, id = g.spot.id;
    if (g.spot.feast && g.look < 2) { g.look++; r.feast = g.look; on('save'); on('change', g.look); enter('change', CFG.tChange); return; }
    if (r.fill) { enter('album'); return; }
    if (g.spot.feast) { r.done = true; on('save'); enter('done'); return; }
    begin();
  }
  const roomDone = () => { g.spot = null; enter('full', CFG.tFull); };
  function afterFull() { const n = g.run.room; if ((n === 1 || n === 2) && g.run.gifts.length < n) { g.spot = null; enter('gift'); } else nextRoom(); }
  g.offers = () => GIFTS.filter(k => !has(k));
  g.gift = k => { if (g.phase !== 'gift' || !g.offers().includes(k)) return false; g.run.gifts.push(k); on('gift', k); nextRoom(); return true; };
  function nextRoom() { Object.assign(g.run, { room: g.run.room + 1, belly: 0, eaten: [], lost: {}, wrapUsed: false, extra: null, moved: false }); g.first = false; on('save'); enter('door', CFG.tDoor); }

  /* ---------- lessons: one at a time, exactly when needed ---------- */
  function lessonNow() {
    const T = g.spot && g.spot.teach; if (g.phase !== 'paint' || opt.blind) return null; if (g.sliding && g.lesson) return g.lesson; if (g.reason && !g.help && !T) return passes() ? null : toward();
    const p = passes(), stuck = g.idle >= CFG.hint;
    if (p) return T === 'tap' || stuck ? { type: 'ice' } : null;
    if (g.help) return atHelp() ? g.off && Math.hypot(g.off.x, g.off.y) >= 2 ? { type: 'line', move: g.off, text: lineText() } : { type: 'tap', part: wrongest() >= 0 ? wrongest() : worst(), text: '몸을 톡!' } : g.help.pose !== g.pose ? { type: 'turn', text: '점선처럼 돌려요' } : { type: 'place', text: '점선 자리로 밀어요' };
    if (T) return follow(T);
    if (g.off && g.still >= CFG.lineSay) return { type: 'line', move: g.off, text: lineText() };
    return null;
  }
  /* a lesson place: the next step from wherever the body is now. Whoever only does what it says always gets through */
  let seenAt = '', step = null;
  function follow(T) {
    const key = [g.pose, g.pos.x, g.pos.y, g.score.value].join(); if (key === seenAt) return step; seenAt = key;
    const at = S.soakAll(v.bg, v.body, g.pose, g.pos.x, g.pos.y), bare = [1, 2, 0].findIndex(q => !g.paints[q]), slide = text => { const t = g.goal = g.goal || rightPlace(); return !t ? null : t.pose !== g.pose ? { type: 'turn', text: t.pose ? '눕혀 볼까요?' : '다시 세워요' } : (t.x !== g.pos.x || t.y !== g.pos.y) ? { type: 'slide', move: { x: t.x - g.pos.x, y: t.y - g.pos.y }, text } : null; };
    return step = T === 'turn' && g.pose === 0 ? { type: 'turn', text: '눕혀 볼까요?' } : at.free < CFG.pass + 1 ? slide('경계에 맞춰 밀어요')
      : g.off ? { type: 'line', move: g.off, text: lineText() } : bare >= 0 ? { type: 'tap', part: [1, 2, 0][bare], text: T === 'stripe' && !g.paints.some(Boolean) ? '줄무늬도 톡!' : '몸을 톡!' }
      : (q => q >= 0 ? { type: 'tap', part: q, text: '몸을 톡!' } : slide('조금 더 밀어요'))(wrongest());
  }
  /* the part to soak again: of those that would change, the one that is off the most */
  const wrongest = () => [0, 1, 2].filter(q => !S.settled(v.bg, v.body, g.paints, g.pose, g.pos, q)).reduce((b, q) => b < 0 || g.score.lost[q] > g.score.lost[b] ? q : b, -1);
  /* a soaked pattern always starts at the middle of the body, so whether its lines meet the picture depends only on where the body was: at the
   * first place of a run where they are off, the words say so */
  const lineText = () => g.run.lined === g.spot.id ? S.LINE1 : S.LINE;
  const setLesson = () => { const n = lessonNow(), o = g.lesson; if (!n !== !o || n && (n.type !== o.type || n.part !== o.part || n.text !== o.text || n.move !== o.move)) { g.lesson = n; on('lesson'); } };
  /* striped and the lines are off: a small arrow, together with the words, shows which way they join */
  g.lineArrow = () => { if (opt.blind || g.phase !== 'paint' || g.sliding || passes() || !g.off || g.still < CFG.lineSay || g.reason && g.reason.kind !== 'line') return null; return g.off; };
  const why = () => { const e = S.explain(v.bg, v.body, g.paints, g.pose, g.pos, !!g.spot.teach, v.geo); if (e.kind === 'place' && !opt.blind) { const q = goodPlace(); if (q && q.pose !== g.pose) e.text = e.text.replace('몸을 옮겨요', '몸을 돌려요'); } if (e.kind === 'line') e.text = lineText(); return e; };
  /* "move the body" comes with an arrow towards a right place (or with the turn button) */
  let right = null, towardAt = '', towardIs = null; const goodPlace = () => right = right || rightPlace();
  function toward() {
    if (g.reason.kind !== 'place') return null; const key = [g.pose, g.pos.x, g.pos.y].join(), q = goodPlace(); if (key === towardAt && towardIs && towardIs.to === q) return towardIs; towardAt = key;
    return towardIs = !q ? null : q.pose !== g.pose ? { type: 'turn', to: q } : Math.hypot(q.x - g.pos.x, q.y - g.pos.y) > 3 ? { type: 'toward', move: { x: q.x - g.pos.x, y: q.y - g.pos.y }, to: q } : null;
  }
  const placeFits = () => { if (!g.fits && S.soakAll(v.bg, v.body, g.pose, g.pos.x, g.pos.y).free >= CFG.pass) { g.fits = true; g.idle = 0; } return g.fits; };
  /* stuck: seen before, or in a lesson without footsteps, and not hidden for CFG.help seconds: one right place is drawn dotted (never its colours) */
  function rightPlace() {
    const [z, ax, ay] = g.spot.looks[g.look].answer, q = SP.project(v.geo, ax, ay); let b = null;
    const go = (cx, cy, R, st, grain) => { for (let j = -R; j <= R; j += st) for (let i = -R; i <= R; i += st) { const x = Math.round(cx) + i, y = Math.round(cy) + j; if (!S.reachable(v.geo, z, x, y)) continue; const w = S.soakAll(v.bg, v.body, z, x, y, grain).free - Math.hypot(x - q[0], y - q[1]) * .05; if (!b || w > b.w) b = { w, x, y, pose: z }; } };
    go(q[0], q[1], 6, 3, 'coarse'); if (!b) return null; const c = b; b = null; go(c.x, c.y, 2, 1, 'mid'); return { x: b.x, y: b.y, pose: z };
  }
  const atHelp = () => g.help && g.help.pose === g.pose && Math.hypot(g.pos.x - g.help.x, g.pos.y - g.help.y) < 3;
  function helpTick(dt) {
    if (opt.blind || passes() || !(g.free || g.spot.teach && !g.clockMax)) return; g.stuck += dt; if (g.help || g.stuck < CFG.help) return;
    giveHelp();
  }
  const giveHelp = () => { g.help = goodPlace(); if (g.help) on('help', g.help); };
  /* after being seen: soaking at a new place that can never hide the body is a try in vain */
  function countTry(kind) { if (kind === 'snap' || kind === 'turn') g.moved = true; if (opt.blind || kind !== 'soak' || !g.free || !g.moved || g.help || passes()) return; if (S.soakAll(v.bg, v.body, g.pose, g.pos.x, g.pos.y).free >= CFG.pass && !S.clash(v.bg, v.body, g.paints, g.pose, g.pos, v.geo)) return; g.moved = false; if (++g.tries >= CFG.helpTries) giveHelp(); }
  /* the footsteps of a lesson begin once the lesson is done */
  function maybeClock() { const T = g.spot.teach; if (g.clockMax || g.free || T === 'tap') return; if (!T || T === 'slide' && (g.fits || passes()) || T === 'turn' && g.pose === 1 || T === 'stripe' && g.paints.some(p => p && p.kind === 'pattern')) setClock(CFG.steps + (has('socks') ? CFG.sockSteps : 0)); }
  function changed(kind) {              // after soaking, sliding or turning has settled
    g.still = 0; if (kind !== 'snap' || Math.hypot(g.pos.x - g.from0.x, g.pos.y - g.from0.y) > 3) g.news = false; g.off = S.broken(v.bg, v.body, g.paints, g.pose, g.pos, v.geo); if (g.off && !g.run.lined) g.run.lined = g.spot.id; seenAt = '';
    const before = g.wasPass; rescore(); const p = passes(); if (g.score.value > g.best + 1 || p && !before) { g.best = g.score.value; g.idle = 0; g.nodded = false; }
    if (g.spot.teach) placeFits(); if (g.reason) g.reason = p ? null : why(); g.wasPass = p; countTry(kind); maybeClock(); setLesson(); on('score', { kind, pass: p, crossed: p && !before });
  }

  /* ---------- input (px in the scene area) ---------- */
  g.partAt = (x, y) => v.body.partAt(x - g.pos.x, y - g.pos.y, g.pose, CFG.bodyPad);
  /* pressing this part again changes nothing: there even a drag of 3 px is a drag */
  g.settledAt = part => part >= 0 && S.settled(v.bg, v.body, g.paints, g.pose, g.pos, part);
  g.soak = (part, x, y) => {            // x,y: where the finger was
    if (g.phase !== 'paint' || part < 0) return false; if (g.turning > 0) { g.queue.part = part; return true; }
    const prev = g.paints.slice(), k = S.soak(v.bg, v.body, g.pose, g.pos.x, g.pos.y, part, 'fine'); g.paints[part] = k.paint; if (x === undefined) { const o = S.toScreen(g.pose, 0, S.PARTMID[part] * v.body.H); x = g.pos.x + o[0]; y = g.pos.y + o[1]; }
    on('soak', { part, x, y, prev, paint: k.paint }); changed('soak'); return true;
  };
  /* x,y: wanted centre, may be out of reach; `over` is the rubber beyond the limit */
  g.slide = (x, y) => {
    if (g.phase !== 'paint' || g.turning > 0) return null;
    if (!g.sliding) { g.from0 = g.want = g.pos; g.stops = false; }
    /* the arm holds: along the way of the finger, the body stops where it can go no further and waits there until the finger comes back */
    const n = Math.max(1, Math.ceil(Math.hypot(x - g.want.x, y - g.want.y) / 6)), w0 = g.want; let c = { x: g.pos.x, y: g.pos.y };
    for (let i = 1; i <= n; i++) { const X = w0.x + (x - w0.x) * i / n, Y = w0.y + (y - w0.y) * i / n, k = S.clampPos(v.geo, g.pose, X, Y); { const far = Math.hypot(X - k.x, Y - k.y); g.stops = k.tied && far > 2; g.edge = !k.tied && far > CFG.edge ? { x: Math.abs(X - k.x) > CFG.edge ? Math.sign(X - k.x) : 0, y: Math.abs(Y - k.y) > CFG.edge ? Math.sign(Y - k.y) : 0 } : null; } if (!k.tied || Math.hypot(X - k.x, Y - k.y) <= CFG.holdOut * v.geo.H) c = k; }
    g.want = { x, y }; const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy), k = d > 1 ? CFG.rubber * (1 - Math.exp(-d / 24)) / d : 0;
    g.pos = { x: c.x, y: c.y }; g.sliding = true; rescore(); g.clear = has('keen') ? single() : null; if (g.spot.teach === 'slide' && !g.fits && placeFits()) { maybeClock(); setLesson(); }
    on('slide', { over: { x: dx * k, y: dy * k }, tied: g.stops, edge: g.edge }); return g.pos;
  };
  const settle = () => {
    const h = g.help, long = Math.hypot(g.pos.x - g.from0.x, g.pos.y - g.from0.y), t = g.spot.teach && !opt.blind && g.goal; if (g.stops && !(h && h.pose === g.pose && Math.hypot(g.pos.x - h.x, g.pos.y - h.y) <= CFG.helpSnap)) return;          // at the end of the arm the body stays where it was let go
    if (t && t.pose === g.pose && !g.paints.some(Boolean) && Math.hypot(g.pos.x - t.x, g.pos.y - t.y) <= Math.min(CFG.magnet, long / 2)) { g.pos = { x: t.x, y: t.y }; return; }
    if (h && h.pose === g.pose && Math.hypot(g.pos.x - h.x, g.pos.y - h.y) <= CFG.helpSnap) g.pos = { x: h.x, y: h.y }; else g.pos = S.magnet(v.bg, v.body, g.paints, g.pose, v.geo, g.pos, long / 2); };
  /* the gift: which parts have one single colour (or one pattern) right behind them */
  const single = () => [0, 1, 2].map(q => S.soak(v.bg, v.body, g.pose, g.pos.x, g.pos.y, q, 'coarse').share >= CFG.single);
  g.slideEnd = from0 => {               // from0: a press that turned out to be a tap goes back
    if (!g.sliding) return; g.sliding = false; g.clear = g.edge = null; if (g.phase !== 'paint') return; if (from0) { g.pos = { x: from0.x, y: from0.y }; rescore(); on('slide', { over: { x: 0, y: 0 } }); return; }
    const from = g.pos; settle(); rescore(); on('snap', { from, to: g.pos }); changed('snap');
  };
  g.turn = () => {
    if (g.phase !== 'paint' || !g.spot.turn || g.sliding) return false; if (g.turning > 0) { g.queue.turn = true; return true; }
    const from = g.pos, c = S.clampPos(v.geo, 1 - g.pose, from.x, from.y); g.pose = 1 - g.pose; g.pos = { x: c.x, y: c.y }; g.turning = CFG.tTurn; rescore(); on('turn', { from, to: g.pos, pose: g.pose }); g.goal = null; changed('turn'); return true;
  };
  const worst = () => g.score.lost.indexOf(Math.max(...g.score.lost));
  g.ice = () => { if (g.phase !== 'paint') return false; if (g.sliding) g.slideEnd(); if (!passes()) { const e = why(); on('notyet', { part: e.part, why: e }); return false; } freeze(false); return true; };
  function freeze(byClock) {
    g.clockMax = 0; g.knock = byClock; g.again = g.free; g.turning = 0; g.queue = { turn: false, part: -1 }; rescore(); g.verdict = passes(); g.from = g.pos;
    if (!g.verdict) { const r = g.run, id = g.spot.id; r.seen++; g.loses = !g.spot.feast && g.pieces > 1 && !r.lost[id]; g.saved = g.loses && has('wrap') && !r.wrapUsed; if (g.saved) r.wrapUsed = true; else if (g.loses) r.lost[id] = 1; on('save'); }      // booked and stored at once: a reload does not undo it
    if (g.verdict) g.pos = S.slam(v.bg, v.body, g.paints, g.pose, v.geo, g.pos);      // the score stays what was shown
    enter('gaze', (g.verdict ? g.again ? CFG.tAgain : CFG.tPass : CFG.tSeen) + (byClock ? CFG.tKnock : 0));
  }
  g.hurry = () => { if (g.phase === 'arrive' || g.phase === 'eat' || g.phase === 'change' || g.phase === 'full' || g.phase === 'door') { g.fast = true; return true; } return false; };

  /* ---------- time ---------- */
  function setClock(n) { g.printsMax = n; g.clockMax = g.clock = n * CFG.step; g.prints = 0; on('clock', n); }
  g.tick = dt => {
    if (g.phase === 'title' || g.phase === 'done' || g.phase === 'album' || !g.run) return;
    g.run.time += dt; g.t += dt * (g.fast ? 2 : 1);
    switch (g.phase) {
      case 'door': if (g.t >= g.dur) begin(); break;
      case 'full': if (g.t >= g.dur) afterFull(); break;
      case 'arrive': if (g.t >= g.dur) { rescore(); g.best = g.score.value; enter('paint'); maybeClock(); setLesson(); } break;
      case 'paint': {
        if (g.turning > 0 && (g.turning -= dt) <= 0) { g.turning = 0; const q = g.queue; if (q.turn) { q.turn = false; g.turn(); } else if (q.part >= 0) { const p = q.part; q.part = -1; g.soak(p); } }
        g.idle += dt; if (!g.sliding) g.still += dt; helpTick(dt); setLesson(); if (g.reason && g.spot.turn && g.idle >= CFG.hint && !g.nodded) { g.nodded = true; on('nod'); }
        if (!g.clockMax || g.hold) break;
        g.clock -= dt; const n = Math.min(g.printsMax, Math.floor((1 - g.clock / g.clockMax) * g.printsMax + 1e-6)); while (g.prints < n) { g.prints++; on('print', g.prints); }
        if (g.clock <= 0) { if (g.sliding) { g.sliding = false; settle(); } if (g.queue.part >= 0) { const p = g.queue.part; g.turning = 0; g.soak(p); } freeze(true); }   // caught in the middle of a slide: the magnet still helps
        break;
      }
      case 'gaze': if (g.t >= g.dur) {
        on('verdict', g.verdict); const r = g.run, id = g.spot.id;
        if (g.verdict) {
          const n = g.spot.feast ? 1 : g.pieces; if (!r.fill) r.belly = Math.min(room().belly, r.belly + n); g.ate = n; if (!g.spot.feast) r.eaten.push(id); r.got[id] = g.score.shown; if (g.spot.feast) r.feast = g.look + 1;
          on('photo', { id, shown: g.score.shown }); on('save'); enter('eat', CFG.tEat + CFG.tPraise);
        } else {
          g.reason = why(); g.robbed = false; enter('caught', CFG.tCaught);
        }
      } break;
      case 'caught':
        if (g.loses && !g.robbed && g.t >= CFG.tRobbed) { g.robbed = true; if (g.saved) on('saved'); else { g.pieces--; on('robbed', g.pieces); v = g.v = opt.view(g.spot, g.look, g.pieces); g.stale = true; } }
        if (g.t >= g.dur) { if (g.stale) { rescore(); g.reason = why(); } g.free = true; g.clockMax = 0; enter('paint'); g.idle = 0; g.nodded = false; g.best = g.score.value; g.wasPass = false; on('back'); }   // no time limit from here on
        break;
      case 'eat': if (g.t >= g.dur) finishSnack(); break;
      case 'change': if (g.t >= g.dur) { g.reason = null; g.free = g.again = g.wasPass = g.fits = false; g.stuck = g.tries = 0; g.moved = false; g.help = right = null; g.refreshView(); g.wasPass = passes(); g.news = !g.wasPass; g.idle = g.still = 0; g.off = S.broken(v.bg, v.body, g.paints, g.pose, g.pos, v.geo); on('changed', g.look); g.best = g.score.value; enter('paint'); maybeClock(); } break;
    }
  };
  return g;
}
root.BlendGame = { createGame, GIFTS };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BlendGame;
})(typeof globalThis !== 'undefined' ? globalThis : this);
