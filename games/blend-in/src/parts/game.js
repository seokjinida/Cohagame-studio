/* blend-in: the run (phases, clock, lessons, snacks). No DOM. Time only moves through tick(dt).
 * Every visible change is announced through on(type, data). */
(function (root) {
'use strict';
const S = root.BlendSim || require('./sim.js');
const CFG = S.CFG;

function createGame(opt) {
  /* opt: { blind (bots that ignore guidance), spots, on(type,data), view(spot) -> {bg, body, geo, solver} (the background is read once per spot) } */
  const on = opt.on || (() => {}), spots = opt.spots;
  const g = {
    phase: 'title', i: -1, spot: null, t: 0, dur: 0, fast: false, time: 0,
    paints: [null, null, null], pose: 0, pos: { x: 0, y: 0 }, held: null, whole: false,
    clock: 0, clockMax: 0, clockOn: false, prints: 0, printsMax: 10, knock: false,
    pieces: 0, fails: 0, spotted: 0, belly: 0, results: [], reason: null, lesson: null, idle: 0,
    score: { value: 0, shown: 0, parts: [0, 0, 0], lost: [1, 1, 1] }, shift: null, wasPass: false, taught: {}, look: 0, slid: false
  };
  let v = null;                         // {bg, body, geo, solver}

  const enter = (p, d) => { g.phase = p; g.t = 0; g.dur = d || 0; g.fast = false; on('phase', p); };
  const rescore = () => { g.score = S.measure(v.bg, v.body, g.paints, g.pose, g.pos.x, g.pos.y); };
  const passes = () => g.score.shown >= CFG.pass;

  g.goto = i => {
    if (i >= spots.length) { g.spot = null; enter('done'); return; }
    g.i = i; g.spot = spots[i]; g.whole = !!g.spot.whole;
    g.paints = [null, null, null]; g.pose = 0; g.held = null; g.reason = null; g.shift = null; g.wasPass = false; g.slid = g.sliding = g.stale = false;
    g.pieces = g.spot.value; g.fails = 0; g.idle = 0; g.lesson = null; g.taught = {}; g.prints = 0; g.look = 0;
    v = opt.view(g.spot); g.v = v; g.pos = { x: v.geo.start.x, y: v.geo.start.y }; rescore();
    enter('arrive', CFG.tArrive);
  };
  g.start = () => g.goto(0);
  /* the picture changed (piece taken, new size): place = position relative to the frame is kept by the caller */
  g.refreshView = () => { v = opt.view(g.spot); g.v = v; const c = S.clampPos(v.geo, g.pose, g.pos.x, g.pos.y); g.pos = { x: c.x, y: c.y }; rescore(); };

  /* ----- lessons: one at a time, exactly when needed ----- */
  const setLesson = () => { const n = lessonNow(), o = g.lesson; if (!n || !o || n.type !== o.type || n.text !== o.text) g.lesson = n; else o.to = n.to; };
  const fits = () => v.solver.best(g.pose, g.pos.x, g.pos.y, 'mid').v >= CFG.pass;
  const aim = () => { const f = v.solver.nearest(g.pose, g.pos.x, g.pos.y); return f && { x: f.x - g.pos.x, y: f.y - g.pos.y, turn: f.pose !== g.pose }; };
  function lessonNow() {
    if (g.phase !== 'paint' || g.reason || opt.blind) return null;
    const teach = g.spot.teach || [], T = t => teach.includes(t), p = passes(), any = g.paints.some(Boolean), stuck = g.idle >= CFG.hintAgain, bare = g.paints.findIndex(q => !q);
    if (p) return T('pick') || stuck ? { type: 'ice', text: '안 보여요! "얼음!"을 눌러요' } : null;
    if (T('pick')) return { type: 'poke', text: any ? '몸 바로 뒤에 보이는 색을 콕!' : '뒤 색을 콕!' };
    if (T('turn') && g.pose === 0 && (!g.taught.turned || stuck)) return { type: 'turn', text: '눕혀 볼까요?' };
    if (T('slide') && !g.taught.slid) { if (fits()) g.taught.slid = true; else return { type: 'slide', text: '몸을 밀어 경계를 맞춰요', to: aim() }; }
    if (T('pattern') && !g.taught.applied && !g.held) return { type: 'poke', text: '줄무늬도 집혀요 · 콕!' };
    if (g.held && (!g.taught.applied || stuck)) return { type: 'tapPart', text: '바를 곳을 눌러요' };
    if (T('part') && bare >= 0) return { type: 'drag', part: bare, text: any ? NAME[bare] + ' 뒤 색을 끌어다 철썩!' : '뒤 색을 끌어서 몸에 철썩!' };
    if (g.shift && (T('pattern') && !g.taught.joined || stuck)) return { type: 'slide', text: g.paints.some(q => q && q.kind === 'pattern') ? '몸을 밀어 줄을 이어요' : '몸을 밀어 경계를 맞춰요', to: g.shift };
    if (teach.length && bare >= 0 && (g.taught.turned || g.taught.slid) && (!any || stuck)) return { type: 'drag', part: bare, text: '뒤 색을 끌어다 발라요' };
    if (stuck) return bare >= 0 ? { type: 'bare', text: any ? '하얀 곳이 남았어요' : '머리·배·발이 딱 맞는 곳을 찾아요' } : { type: 'again', text: '튀어 보이는 곳을 고쳐요' };
    return null;
  }
  const NAME = ['머리', '배', '발'];
  function changed(kind) {              // after paint, slide or turn has settled
    const before = g.wasPass; rescore(); g.idle = 0;
    const p = passes();
    g.shift = null;
    if (p) g.taught.joined = true;
    if (!opt.blind && !p && g.paints.every(Boolean)) { const s = S.bestShift(v.bg, v.body, g.paints, g.pose, v.geo, g.pos); if (s && s.v >= CFG.pass) g.shift = { x: s.x - g.pos.x, y: s.y - g.pos.y }; }
    if (g.reason && !opt.blind) g.reason = p ? null : why();
    g.wasPass = p; setLesson();
    on('score', { kind, pass: p, crossed: p && !before });
  }
  const why = () => S.explain(v.bg, v.body, g.paints, g.pose, v.geo, g.pos, v.solver, g.whole);

  /* ----- input (px in the scene area) ----- */
  g.partAt = (x, y) => v.body.partAt(x - g.pos.x, y - g.pos.y, g.pose);
  g.pick = (x, y) => {
    if (g.phase !== 'paint') return null;
    g.held = S.pickAt(v.bg, x, y); g.idle = 0; setLesson(); on('pick', { x, y, paint: g.held }); return g.held;
  };
  g.apply = (part, x, y) => {           // x,y: where the splash starts
    if (g.phase !== 'paint' || !g.held) return false;
    const prev = g.paints.slice(), p = S.stamp(g.held, g.pose);
    if (g.whole) g.paints = [p, p, p]; else g.paints[part] = p;
    g.taught.applied = true;
    on('splat', { part: g.whole ? -1 : part, x, y, prev, paint: g.held });
    if (g.whole) g.held = null;
    changed('splat'); return true;
  };
  g.drop = () => { g.held = null; };
  /* x,y: wanted centre, may be out of reach; `over` is the rubber beyond the limit */
  g.slide = (x, y) => {
    if (g.phase !== 'paint') return null;
    const c = S.clampPos(v.geo, g.pose, x, y), dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy), k = d > 1 ? CFG.rubber * (1 - Math.exp(-d / 24)) / d : 0;
    g.pos = { x: c.x, y: c.y }; g.idle = 0; g.slid = g.sliding = true; rescore();
    on('slide', { over: { x: dx * k, y: dy * k }, tied: d > 1 && Math.hypot(c.x - v.geo.snack.x, c.y - v.geo.snack.y) >= v.geo.R - 3 });
    return g.pos;
  };
  const settle = () => { g.pos = S.magnet(v.bg, v.body, g.paints, g.pose, v.geo, g.pos); };
  g.slideEnd = () => {
    if (g.phase !== 'paint') return;
    const from = g.pos; g.sliding = false; settle(); rescore(); on('snap', { from, to: g.pos }); changed('snap');
  };
  g.turn = () => {
    if (g.phase !== 'paint' || !g.spot.turn) return false;
    const from = g.pos; g.pose = 1 - g.pose; g.slid = true; settle(); g.taught.turned = true; rescore();
    on('turn', { from, to: g.pos, pose: g.pose }); changed('turn'); return true;
  };
  g.ice = () => {
    if (g.phase !== 'paint') return false;
    if (!passes()) { let w = 0; g.score.lost.forEach((l, i) => { if (l > g.score.lost[w]) w = i; }); on('notyet', { part: g.whole ? -1 : w }); return false; }
    freeze(false); return true;
  };
  function freeze(byClock) {
    g.held = null; g.clockOn = false; g.lesson = null; g.again = g.fails > 0; g.knock = byClock;
    rescore(); g.verdict = passes(); g.glance = g.verdict && g.score.shown >= CFG.gold;
    enter('gaze', (g.again ? CFG.tGazeAgain : g.glance ? CFG.tGlance : g.verdict ? CFG.tGaze : CFG.tSeen) + (byClock ? CFG.tKnock : 0));
  }
  g.hurry = () => { if (g.phase === 'arrive' || g.phase === 'eat') { g.fast = true; return true; } return false; };

  /* ----- time ----- */
  function setClock(s, n) { g.clockMax = s; g.clock = s; g.clockOn = s > 0; g.prints = 0; g.printsMax = n; on('clock', s); }
  g.tick = dt => {
    if (g.phase === 'title' || g.phase === 'done') return;
    g.time += dt; g.t += dt * (g.fast ? 2 : 1);
    switch (g.phase) {
      case 'arrive': if (g.t >= g.dur) { enter('paint'); setClock(g.spot.clock, Math.max(10, Math.round(g.spot.clock / CFG.stepS))); setLesson(); } break;
      case 'paint': {
        if (g.stale && v.solver.places) { g.stale = false; if (g.reason && !passes()) { g.reason = why(); on('reason'); } }
        g.idle += dt;
        if (g.idle >= CFG.hintAgain && !opt.blind) {
          // in a lesson nobody comes to say what is wrong: after a while without progress the same reasons are shown
          if (!g.reason && g.spot.teach && g.paints.every(Boolean) && !passes() && !g.shift) { g.reason = why(); setLesson(); on('reason'); } else if (!g.lesson || g.lesson.type === 'tapPart') setLesson();
        }
        if (!g.clockOn || g.hold) break;
        g.clock -= dt;
        const n = Math.min(g.printsMax, Math.floor((1 - g.clock / g.clockMax) * g.printsMax + 1e-6));
        while (g.prints < n) { g.prints++; on('print', g.prints); }
        if (g.clock <= 0) { if (g.sliding) { g.sliding = false; settle(); } freeze(true); }   // caught in the middle of a slide: the magnet still helps
        break;
      }
      case 'gaze': if (g.t >= g.dur) {
        on('verdict', g.verdict);
        if (g.verdict) { g.belly += g.pieces; g.results.push({ id: g.spot.id, shown: g.score.shown, gold: g.score.shown >= CFG.gold, pieces: g.pieces, of: g.spot.value, fails: g.fails, time: g.time }); enter('eat', CFG.tEat); }
        else {
          g.spotted++; g.fails++; g.reason = opt.blind ? { kind: 'none', text: '' } : why(); g.robbed = false; g.loses = g.pieces > 1;
          enter('caught', CFG.tCaught);
        }
      } break;
      case 'caught':
        if (g.loses && !g.robbed && g.t >= 1.35) { g.robbed = true; g.pieces--; on('robbed', g.pieces); g.stale = !opt.blind; }   // the picture is a little different now: the reason is worked out again as soon as the places are known
        if (g.t >= g.dur) { enter('paint'); g.idle = 0; g.wasPass = false; const free = g.fails >= CFG.freeFails || !g.spot.clock; setClock(free ? 0 : CFG.stepsGlasses, 7); }
        break;
      case 'eat': if (g.t >= g.dur) g.goto(g.i + 1); break;
    }
  };
  return g;
}
root.BlendGame = { createGame };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BlendGame;
})(typeof globalThis !== 'undefined' ? globalThis : this);
