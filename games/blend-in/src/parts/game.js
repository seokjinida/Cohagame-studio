/* blend-in: the run (phases, clock, lessons, snacks). No DOM. Time only moves through tick(dt).
 * Every visible change is announced through on(type, data). */
(function (root) {
'use strict';
const S = root.BlendSim || require('./sim.js');
const CFG = S.CFG;

function createGame(opt) {
  /* opt: { blind (bots that ignore guidance), spots, on(type,data), view(spot) -> {bg, body, geo} (background is read once per spot) } */
  const on = opt.on || (() => {}), spots = opt.spots;
  const g = {
    phase: 'title', i: -1, spot: null, t: 0, dur: 0, fast: false, time: 0,
    paints: [null, null, null], off: { x: 0, y: 0 }, held: null, whole: false,
    clock: 0, clockMax: 0, clockOn: false, prints: 0, knock: false,
    pieces: 0, fails: 0, spotted: 0, belly: 0, results: [], reason: null, lesson: null, idle: 0,
    score: { value: 0, shown: 0, parts: [0, 0, 0], lost: [1, 1, 1] }, shift: null, wasPass: false, taught: {}, look: 0
  };
  let v = null;                         // {bg, body, geo}

  const enter = (p, d) => { g.phase = p; g.t = 0; g.dur = d || 0; g.fast = false; on('phase', p); };
  const rescore = () => { g.score = S.measure(v.bg, v.body, g.paints, v.geo.bx + g.off.x, v.geo.by + g.off.y); };
  const passes = () => g.score.shown >= CFG.pass;

  g.goto = i => {
    if (i >= spots.length) { g.spot = null; enter('done'); return; }
    g.i = i; g.spot = spots[i]; g.whole = !!g.spot.whole;
    g.paints = [null, null, null]; g.off = { x: 0, y: 0 }; g.held = null; g.reason = null; g.shift = null; g.wasPass = false;
    g.pieces = g.spot.value; g.fails = 0; g.idle = 0; g.lesson = null; g.taught = {}; g.prints = 0; g.look = 0;
    v = opt.view(g.spot); g.v = v; rescore();
    enter('arrive', CFG.tArrive);
  };
  g.start = () => g.goto(0);
  g.refreshView = () => { v = opt.view(g.spot); g.v = v; g.off = S.clampOff(v.geo.range, Math.round(g.off.x), Math.round(g.off.y)); rescore(); };

  /* ----- lessons: one at a time, exactly when needed ----- */
  const setLesson = () => { const n = lessonNow(), o = g.lesson; if (!n || !o || n.type !== o.type || n.text !== o.text) g.lesson = n; else o.to = n.to; };
  function lessonNow() {
    if (g.phase !== 'paint' || g.reason) return null;
    const teach = g.spot.teach || [], p = passes(), any = g.paints.some(Boolean), stuck = g.idle >= CFG.hintAgain;
    if (p) return teach.includes('pick') || stuck ? { type: 'ice', text: '안 보여요! "얼음!"을 눌러요' } : null;
    if (teach.includes('pick')) return { type: 'poke', text: any ? '몸 바로 뒤에 보이는 색을 콕!' : '뒤 색을 콕!' };
    const first = teach.includes('part') || teach.includes('pattern');
    if (g.held && ((first && !g.taught.applied) || stuck)) return { type: 'tapPart', text: '바를 곳을 눌러요' };
    if (first && !g.taught.applied) return { type: 'drag', text: teach.includes('pattern') ? '줄무늬도 집혀요 · 끌어서 철썩!' : '색을 끌어서 몸에 철썩!' };
    if (g.shift && ((teach.includes('slide') || teach.includes('pattern')) && !g.taught.slid || stuck))
      return { type: 'slide', text: g.paints.some(q => q && q.kind === 'pattern') ? '몸을 밀어 줄을 맞춰요' : '몸을 밀어 경계를 맞춰요', to: g.shift };
    if (stuck) return g.paints.some(q => !q) ? { type: 'bare', text: '하얀 곳이 남았어요 · 뒤 색을 끌어다 발라요' } : { type: 'again', text: '튀어 보이는 곳을 다시 바르거나 몸을 밀어요' };
    return null;
  }
  const holdsClock = () => {
    const L = g.lesson; if (!L || !g.spot.teach) return false;
    return (L.type === 'drag' || L.type === 'tapPart') && !g.taught.applied || L.type === 'slide' && !g.taught.slid;
  };
  function changed(kind) {              // after paint or slide has settled
    const before = g.wasPass; rescore(); g.idle = 0;
    const p = passes();
    g.shift = null;
    if (!opt.blind && !p && g.paints.every(Boolean)) { const s = S.bestShift(v.bg, v.body, g.paints, v.geo, g.off); if (s.v >= CFG.pass) g.shift = { x: s.x - g.off.x, y: s.y - g.off.y }; }
    if (g.reason) g.reason = p ? null : opt.blind ? g.reason : S.explain(v.bg, v.body, g.paints, v.geo, g.off, g.whole);
    g.wasPass = p; setLesson();
    on('score', { kind, pass: p, crossed: p && !before });
  }

  /* ----- input (px in the scene area) ----- */
  g.centre = () => ({ x: v.geo.bx + g.off.x, y: v.geo.by + g.off.y });
  g.partAt = (x, y) => { const c = g.centre(); return v.body.partAt(x - c.x, y - c.y); };
  g.pick = (x, y) => {
    if (g.phase !== 'paint') return null;
    g.held = S.pickAt(v.bg, x, y); g.idle = 0; setLesson(); on('pick', { x, y, paint: g.held }); return g.held;
  };
  g.apply = (part, x, y) => {           // x,y: where the splash starts
    if (g.phase !== 'paint' || !g.held) return false;
    const prev = g.paints.slice();
    if (g.whole) { g.paints = [g.held, g.held, g.held]; } else g.paints[part] = g.held;
    g.taught.applied = true;
    on('splat', { part: g.whole ? -1 : part, x, y, prev, paint: g.held });
    if (g.whole) g.held = null;
    changed('splat'); return true;
  };
  g.drop = () => { g.held = null; };
  /* off: wanted offset, may leave the range; returned value includes the rubber */
  g.slide = (x, y) => {
    if (g.phase !== 'paint') return null;
    const c = S.clampOff(v.geo.range, x, y), rub = d => Math.sign(d) * CFG.rubber * (1 - Math.exp(-Math.abs(d) / 24));
    g.off = { x: Math.round(c.x), y: Math.round(c.y) }; g.idle = 0; rescore();
    on('slide', { over: { x: rub(x - c.x), y: rub(y - c.y) } });
    return g.off;
  };
  g.slideEnd = () => {
    if (g.phase !== 'paint') return;
    const from = g.off; settle(); rescore(); on('snap', { from, to: g.off });
    if (passes()) g.taught.slid = true; changed('snap');
  };
  function settle() { if (g.paints.some(Boolean)) g.off = S.magnet(v.bg, v.body, g.paints, v.geo, g.off); }
  g.ice = () => {
    if (g.phase !== 'paint') return false;
    if (!passes()) { let w = 0; g.score.lost.forEach((l, i) => { if (l > g.score.lost[w]) w = i; }); on('notyet', { part: g.whole ? -1 : w }); return false; }
    freeze(false); return true;
  };
  function freeze(byClock) {
    g.held = null; g.clockOn = false; g.lesson = null; g.again = g.fails > 0; g.knock = byClock;
    rescore(); g.verdict = passes(); g.frozen = g.score;
    enter('gaze', (g.again ? CFG.tGazeAgain : CFG.tGaze) + (byClock ? CFG.tKnock : 0));
  }
  g.hurry = () => { if (g.phase === 'arrive' || g.phase === 'eat') { g.fast = true; return true; } return false; };

  /* ----- time ----- */
  function setClock(s) { g.clockMax = s; g.clock = s; g.clockOn = s > 0; g.prints = 0; on('clock', s); }
  g.tick = dt => {
    if (g.phase === 'title' || g.phase === 'done') return;
    g.time += dt; g.t += dt * (g.fast ? 2 : 1);
    switch (g.phase) {
      case 'arrive': if (g.t >= g.dur) { enter('paint'); setClock(g.spot.clock ? CFG.steps : 0); setLesson(); } break;
      case 'paint': {
        g.idle += dt; if (g.idle >= CFG.hintAgain && !g.lesson || g.lesson && g.lesson.type === 'drag') setLesson();
        if (!g.clockOn || holdsClock() || g.hold) break;
        g.clock -= dt;
        const n = Math.min(10, Math.floor((1 - g.clock / g.clockMax) * 10 + 1e-6));
        while (g.prints < n) { g.prints++; on('print', g.prints); }
        if (g.clock <= 0) { settle(); rescore(); freeze(true); }
        break;
      }
      case 'gaze': if (g.t >= g.dur) {
        on('verdict', g.verdict);
        if (g.verdict) { g.belly += g.pieces; g.results.push({ id: g.spot.id, shown: g.score.shown, gold: g.score.shown >= CFG.gold, pieces: g.pieces, of: g.spot.value, fails: g.fails, time: g.time }); enter('eat', CFG.tEat); }
        else {
          g.spotted++; g.fails++; g.reason = S.explain(v.bg, v.body, g.paints, v.geo, g.off, g.whole); g.robbed = false; g.loses = g.pieces > 1;
          enter('caught', CFG.tCaught);
        }
      } break;
      case 'caught':
        if (g.loses && !g.robbed && g.t >= 1.35) { g.robbed = true; g.pieces--; on('robbed', g.pieces); }
        if (g.t >= g.dur) { enter('paint'); g.idle = 0; g.wasPass = false; setClock(g.fails >= CFG.freeFails ? 0 : CFG.stepsGlasses); }
        break;
      case 'eat': if (g.t >= g.dur) g.goto(g.i + 1); break;
    }
  };
  return g;
}
root.BlendGame = { createGame };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BlendGame;
})(typeof globalThis !== 'undefined' ? globalThis : this);
