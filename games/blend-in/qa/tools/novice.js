/* 초보 전체 판. 엔지니어가 쓰지 않은 시드로 돌리고, 시간과 공백은 판의 기록에서 직접 센다(src/test/stats.js를 쓰지 않는다).
 * node novice.js [novice|keen|clumsy|random] [5001-5120] [390|360]   BLEND_SRC=src 폴더, BLEND_TMP=bake.js 결과 폴더. 모델은 model.js를 거친다(BLEND_MODEL=old면 원래 모델) */
const path = require('path'), SRC = process.env.BLEND_SRC || path.join(__dirname, '../../src'), { fork } = require('child_process');
const [who = 'novice', range = '5001-5120', W = '390', part] = process.argv.slice(2), [a, b] = range.split('-').map(Number);
if (part !== undefined) {
  const { load, solve } = require(SRC + '/test/lib.js'), P = require('./model.js')(SRC), { createGame } = require(SRC + '/parts/game.js'), V = load(+W), out = [], key = (s, l) => s.id === 'T' ? 'T' + (l + 1) : s.id;
  for (let s = a + +part; s <= b; s += 4) { let room = 0, helps = 0; const g = createGame({ view: (sp, l) => V[key(sp, l)], on: t => { if (t === 'help') helps++; } }); const r = P.wholeRun(g, s, who, dt => g.tick(dt), g => { const v = V[key(g.spot, g.look)]; solve(v); return v; }); out.push({ s, log: r.log, done: r.done, time: r.time, seen: r.seen, refilled: r.refilled, helps }); }
  process.send(out, () => process.exit(0)); return;
}
Promise.all([0, 1, 2, 3].map(i => new Promise(ok => fork(__filename, [who, range, W, i]).on('message', ok)))).then(r => {
  const R = r.flat().sort((x, y) => x.s - y.s), pc = (l, p) => { l = l.slice().sort((x, y) => x - y); return l[Math.min(l.length - 1, Math.floor(l.length * p))]; }, f = x => x.toFixed(1);
  const clean = [], dirty = [], stay = [], maxAll = [], snack = [], first = [], second = [], perRoom = [[], [], [], [], []]; let worst = null; const over = [];
  for (const o of R) {
    let last = 0, seen = false, dirt = false, came = 0, n = 0, mx = 0, ateAt = 0, roomT = 0;
    for (const e of o.log) { const [t, ph, sp, look, , room] = e; if (ph === 'door' && !room) continue;          // 첫 방 이름은 새 진행이 아니다
      if (ph === 'gaze' && !first[R.indexOf(o)]) first[R.indexOf(o)] = t;
      if (ph === 'arrive' || ph === 'change') { came = t; }
      if (ph === 'caught') seen = dirt = true;
      if (ph === 'eat') { if (!dirt) snack.push(t - ateAt); ateAt = t; dirt = false; }
      if (ph === 'eat' || ph === 'door' || ph === 'done') { if (ph === 'eat' && ++n === 2) second.push(t); const gap = t - last; (seen ? dirty : clean).push(gap); if (seen && ph === 'eat') { stay.push(t - came); if (gap > 90) over.push(`${o.s} ${sp} ${f(gap)}초`); if (!worst || gap > worst.gap) worst = { gap, seed: o.s, at: sp + look, stay: t - came }; } mx = Math.max(mx, gap); last = t; seen = false; }
      if (ph === 'door' || ph === 'done') { perRoom[ph === 'door' ? room - 1 : 4].push(t - roomT); roomT = t; } }
    maxAll.push(mx);
  }
  console.log(`${who} ${W} 시드 ${range}: ${R.length}판, 완주 ${R.filter(o => o.done).length}`);
  for (let i = 0; i < R.length; i += 20) { const q = R.slice(i, i + 20); console.log(`  ${q[0].s}-${q[q.length - 1].s}: 중앙값 ${f(pc(q.map(o => o.time), .5) / 60)}분, 최대 공백 45초 이하 ${maxAll.slice(i, i + 20).filter(x => x <= 45).length}/${q.length}`); }
  const T = R.map(o => o.time / 60); console.log(`  시간: 중앙값 ${f(pc(T, .5))}분, 10~90% ${f(pc(T, .1))}~${f(pc(T, .9))}, 최소 ${f(Math.min(...T))} 최대 ${f(Math.max(...T))}; 방별 중앙값 ${perRoom.map(l => f(pc(l, .5))).join(' / ')}초`);
  console.log(`  들킴: 중앙값 ${pc(R.map(o => o.seen), .5)}, 범위 ${Math.min(...R.map(o => o.seen))}~${Math.max(...R.map(o => o.seen))}; 다시 놓은 간식이 있는 판 ${R.filter(o => o.refilled).length}; 점선 자리가 뜬 횟수 판당 ${f(R.reduce((x, o) => x + o.helps, 0) / R.length)}`);
  console.log(`  안 들킨 공백 ${clean.length}개: 중앙값 ${f(pc(clean, .5))}, 95% ${f(pc(clean, .95))}, 최대 ${f(Math.max(...clean))}초`);
  console.log(`  안 들킨 간식 사이(방이 바뀌는 연출 포함) ${snack.length}개: 중앙값 ${f(pc(snack, .5))}, 95% ${f(pc(snack, .95))}, 최대 ${f(Math.max(...snack))}초`);
  console.log(`  90초를 넘는 공백 ${over.length}개: ${over.join(', ')}`);
  console.log(`  들킨 간식 ${stay.length}개(도착~먹기): 중앙값 ${f(pc(stay, .5))}, 90% ${f(pc(stay, .9))}, 최대 ${f(Math.max(...stay))}초`);
  console.log(`  들킨 공백: 중앙값 ${f(pc(dirty, .5))}, 최대 ${f(Math.max(...dirty))}초, 90초 초과 ${dirty.filter(x => x > 90).length}개`, JSON.stringify(worst));
  console.log(`  첫 눈길 최대 ${f(Math.max(...first))}초; 60초 안에 두 번째 간식 ${second.filter(t => t <= 60).length}/${R.length} (최대 ${f(Math.max(...second))})`);
});
