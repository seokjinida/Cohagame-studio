// Rules, map, progression and choice tests for sugar-dig (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const S = load(), C = S.CFG;
const quick = process.argv.includes('--quick'), N = quick ? 6 : 20;
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const mn = x => (x / 60).toFixed(2), f0 = x => x.toFixed(0), f1 = x => x.toFixed(1);
function stepN(st, n, inp) { const ev = []; for (let i = 0; i < n; i++) { S.step(st, i === 0 ? inp : {}, C.dt); ev.push(...st.events); st.events.length = 0; } return ev; }
const idx = (i, j) => j * C.cols + i;
// full run with a bot; collects afford gaps, novelty events (new material / new band), run lengths, choice samples
function run(profile, seed, maxT) {
  const st = S.create(seed), bot = S.makeBot(profile, seed), nov = [0], choice = [], steps = [];
  while (!st.complete && st.t < (maxT || 3600)) {
    const inp = S.botInput(st, bot);
    if (inp.dig) { const B = S.bfs(st), ms = new Set(); for (let j = 0; j < C.rows; j++) for (let i = 0; i < C.cols; i++) if (S.frontier(st, i, j)) { const m = S.matName(S.at(st, i, j)); if (S.tierOK(st, m) && S.approach(st, i, j, B)) ms.add(m); } choice.push(ms.size); }
    S.step(st, inp, C.dt);
    for (const e of st.events) { if ((e.type === 'break' && e.newMat) || e.type === 'band') nov.push(st.t); if (e.type === 'gift' || e.type === 'orderDone') steps.push(st.t); }
    st.events.length = 0;
  }
  const at = [0, ...st.stats.affords.map(a => a.t), st.t], gaps = []; for (let i = 1; i < at.length; i++) gaps.push(at[i] - at[i - 1]);
  const nv = [...new Set(nov.map(x => Math.round(x)))].sort((a, b) => a - b), ngaps = []; for (let i = 1; i < nv.length; i++) ngaps.push(nv[i] - nv[i - 1]);
  const spoonT = st.stats.buys.filter(b => b.id === 'spoon').map(b => b.t);
  // meaningful steps: a non-polish upgrade becomes affordable, a depth gift, a finished workshop order
  const mt = [0, ...st.stats.affords.filter(a => !C.polish[a.id]).map(a => a.t), ...steps, st.t].sort((a, b) => a - b), mgaps = []; for (let i = 1; i < mt.length; i++) mgaps.push(mt[i] - mt[i - 1]);
  return { st, gaps, mgaps, ngaps, end: st.complete ? st.endT : Infinity, runs: st.stats.runs, choice, spoonT };
}

check('P0', 'GameMeta 블록이 _common/meta.js와 바이트 단위로 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));

// ---------------- rules ----------------
{
  const st = S.create(3); // dig the cell under the spoon: (4,0)
  const m0 = S.matName(S.at(st, 4, 0)), r1 = S.order(st, 4, 0), r2 = S.order(st, 4, 5);
  const ev = stepN(st, Math.ceil((S.digTime(st, m0) + 0.2) / C.dt), {});
  check('R1', '굴에 붙은 칸만 팔 수 있고, 파면 그 재질의 화폐가 들어온다', r1 === 'ok' && r2 === 'far' && S.at(st, 4, 0) === 0 && ev.some(e => e.type === 'break' && e.cur === C.mats[m0].cur) && st.cur[C.mats[m0].cur] > 0, `(4,0) ${m0}: ${r1}, (4,5): ${r2}, ${C.curName[C.mats[m0].cur]} +${st.cur[C.mats[m0].cur]}`);
  // hardness: warmth spent per cell rises with hardness; rock bounces below Lv3
  const per = m => C.mats[m].drain * C.mats[m].time;
  check('R2', '단단할수록 한 칸에 온기를 더 쓴다 (솜사탕 < 젤리 < 캐러멜 < 얼음사탕 < 오팔 ≤ 별사탕)', per('cotton') < per('jelly') && per('jelly') < per('caramel') && per('caramel') < per('rock') && per('rock') < per('opal') && per('opal') <= per('star'), MATS().map(m => C.mats[m].name + ' ' + per(m).toFixed(2)).join(', '));
  const s2 = S.create(4); s2.grid[idx(4, 0)] = S.MI.rock; const w0 = s2.warmth; const rb = S.order(s2, 4, 0); const eb = stepN(s2, 20, {}); const wb = w0 - s2.warmth; const still = S.at(s2, 4, 0) === S.MI.rock;
  s2.lv.spoon = 2; S.order(s2, 4, 0); const eb2 = stepN(s2, Math.ceil((S.digTime(s2, 'rock') + 1) / C.dt), {});
  check('R3', '얼음사탕은 은숟가락 Lv3 미만이면 튕겨 내고(안 파짐, 온기 조금), Lv3이면 파진다', rb === 'locked' && eb.some(e => e.type === 'bounce' && e.need === 3) && wb < 2 && still && eb2.some(e => e.type === 'break' && e.m === 'rock'), `튕김 ${eb.filter(e => e.type === 'bounce').length}회(온기 -${wb.toFixed(1)}), Lv3 뒤 파기 ${eb2.some(e => e.type === 'break' && e.m === 'rock')}`);
  // warmth 0 → automatic return, nothing lost
  const s3 = S.create(5); s3.warmth = 0.5; const p3 = Object.assign({}, s3.pos); s3.cur.cotton = 77; S.order(s3, 4, 0); const e3 = stepN(s3, Math.ceil(3 / C.dt), {});
  check('R4', '온기가 0이 되면 자동으로 공방에 돌아가고, 잃는 것이 없다', e3.some(e => e.type === 'return' && e.why === 'cold') && s3.phase === 'shop' && s3.cur.cotton >= 77, `phase ${s3.phase}, 솜 ${s3.cur.cotton}`);
  S.descend(s3); stepN(s3, Math.ceil(1.2 / C.dt), {});
  check('R5', '다시 내려가면 온기가 가득 차고 마지막 자리에서 이어 판다', s3.phase === 'run' && s3.warmth === S.cap(s3) && s3.pos.i === p3.i && s3.pos.j === p3.j, `온기 ${s3.warmth}/${S.cap(s3)}, 위치 (${s3.pos.i},${s3.pos.j})`);
  // combo
  const s4 = S.create(6); const ys = []; for (let k = 1; k <= 6; k++) ys.push(S.yieldOf(s4, 'jelly', k));
  check('R6', '같은 재질을 이어 파면 콤보로 산출이 늘어난다 (6연속 ≥ ×2)', ys[5] >= ys[0] * 2 && ys.every((y, k) => k === 0 || y >= ys[k - 1]), `젤리 1~6연속: ${ys.join(', ')}`);
  // upgrades buy & are felt (each level ≥ +10% of its own number)
  const s5 = S.create(7); s5.phase = 'shop'; for (const k of C.curs) s5.cur[k] = 1e6; const okb = S.buy(s5, 'spoon'); const poor = S.create(7); poor.phase = 'shop'; const nob = S.buy(poor, 'warmth');
  const bad = []; for (const id of C.upOrder) { const v = C.up[id].values; for (let i = 1; i < v.length; i++) if (v[i] / v[i - 1] < 1.1) bad.push(id + i); if (C.up[id].costs.length !== v.length - 1) bad.push(id + ':len'); }
  check('R7', '업그레이드: 화폐가 있으면 사고 없으면 못 산다, 레벨마다 자기 수치 +10% 이상', okb && s5.lv.spoon === 1 && !nob && bad.length === 0, `미달 ${bad.join(',') || '없음'}`);
  const s6 = S.create(8); let n6 = 0; for (let i = 0; i < 600 / C.dt; i++) { S.step(s6, {}, C.dt); n6 += s6.events.length; s6.events.length = 0; }
  check('R8', '방치하면 아무 일도 없다 (10분 동안 판 칸 0, 화폐 0)', s6.stats.cells === 0 && C.curs.every(k => s6.cur[k] === 0), `판 칸 ${s6.stats.cells}`);
}
function MATS() { return ['cotton', 'jelly', 'caramel', 'rock', 'opal', 'star']; }

// ---------------- map ----------------
{
  let minVeins = 1e9, minMix = 1e9, crustOK = true; const det = [];
  for (let seed = 1; seed <= N; seed++) {
    const g = S.genMap(seed); let r0 = 0;
    for (let b = 0; b < C.bands.length; b++) {
      const B = C.bands[b], j0 = S.bandStart[b], fill = Object.entries(B.w).sort((a, c) => c[1] - a[1])[0][0], seen = new Uint8Array(g.length); let veins = 0; const mix = new Set();
      for (let j = j0; j < j0 + B.rows; j++) for (let i = 0; i < C.cols; i++) { const k = g[idx(i, j)]; mix.add(k); if (seen[idx(i, j)] || S.matName(k) === fill) continue; let n = 0; const q = [[i, j]]; seen[idx(i, j)] = 1; while (q.length) { const [a, c] = q.pop(); n++; for (const [da, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = a + da, y = c + dc; if (x < 0 || x >= C.cols || y < j0 || y >= j0 + B.rows || seen[idx(x, y)] || g[idx(x, y)] !== k) continue; seen[idx(x, y)] = 1; q.push([x, y]); } } if (n >= 3) veins++; }
      minVeins = Math.min(minVeins, veins); minMix = Math.min(minMix, mix.size);
      if (B.crust) for (let i = 0; i < C.cols; i++) if (S.matName(g[idx(i, j0)]) !== B.crust) crustOK = false;
      if (seed === 1) det.push(B.name + ' 줄기 ' + veins + '·재질 ' + mix.size); if (veins < 3 && process.env.DBG) console.log('M1 low', seed, B.id, veins);
    }
  }
  check('M1', `시드 지도 ${N}개: 지층마다 3칸 이상 줄기(군집) ≥ 3개, 재질 ≥ 3종, 문지기 줄(지층 첫 줄)은 새 재질`, minVeins >= 3 && minMix >= 3 && crustOK, `최소 줄기 ${minVeins}, 최소 재질 ${minMix}종 / 시드1: ${det.join(', ')}`);
}

// ---------------- progression (bots, N seeds) ----------------
const R = {}; for (const p of ['novice', 'human', 'smart', 'nearest']) { R[p] = []; for (let s = 1; s <= N; s++) R[p].push(run(p, s, 3600)); }
{
  const nv = R.novice, ends = nv.map(r => r.end), m = med(ends);
  const inb = ends.filter(e => e >= 540 && e <= 810).length;
  check('P1', `초보 완주(전설의 사탕 핵) 중앙값 9.5~12.5분, 9~13.5분 안 시드 ≥ 90%`, m >= 570 && m <= 750 && inb >= Math.ceil(N * 0.9), `중앙값 ${mn(m)}분, 범위 ${mn(Math.min(...ends))}~${mn(Math.max(...ends))}분, 범위 안 ${inb}/${N}`);
  const hu = R.human, hm = hu.map(r => mean(r.gaps)), hx = hu.map(r => Math.max(...r.mgaps)), okn = hx.filter(x => x <= 90).length, hmm = hu.map(r => mean(r.mgaps));
  const hEnd = med(hu.map(r => r.end));
  check('P2', '사람형(60% 활동) 봇: 의미 있는 단계(광내기 제외 업그레이드가 살 수 있게 됨·깊이 선물·공방 주문 완료) 사이 최대 간격 ≤90초인 시드 ≥ 90%', okn >= Math.ceil(N * 0.9), `최대 ≤90초 ${okn}/${N}시드 (최대 간격 중앙값 ${f0(med(hx))}초, 최악 ${f0(Math.max(...hx))}초, 평균 간격 ${f1(med(hmm))}초)`);
  console.log(`INFO [P2m] 사람형 봇: 광내기 포함 새로 살 수 있는 업그레이드 평균 간격 ${f1(med(hm))}초, 완주 중앙값 ${mn(hEnd)}분`);
  const nm = nv.map(r => mean(r.gaps)), nx = nv.map(r => Math.max(...r.gaps));
  results.P2b = { name: '초보 업그레이드 간격(참고)', ok: true, detail: `평균 ${f1(med(nm))}초, 최대 중앙값 ${f0(med(nx))}초` }; console.log(`INFO [P2b] 초보 업그레이드 간격 — 평균 ${f1(med(nm))}초, 최대 중앙값 ${f0(med(nx))}초`);
  const ng = [].concat(...nv.map(r => r.ngaps.filter(x => x > 5))), ngx = nv.map(r => Math.max(...r.ngaps));
  check('P3', '초보: 새 재질 또는 새 지층이 약 2분마다 (간격 중앙값 ≤2.5분, 최대 ≤4분)', med(ng) <= 150 && Math.max(...ngx) <= 240, `간격 중앙값 ${mn(med(ng))}분, 시드별 최대 ${mn(Math.min(...ngx))}~${mn(Math.max(...ngx))}분`);
  const early = [].concat(...nv.map(r => r.runs.slice(0, 3).map(x => x.t1 - x.t0)));
  check('P4', '초보: 초반 판(1~3번째) 길이 중앙값 60~120초', med(early) >= 60 && med(early) <= 120, `중앙값 ${f0(med(early))}초 (범위 ${f0(Math.min(...early))}~${f0(Math.max(...early))}초, ${early.length}판)`);
  const sm = med(R.smart.map(r => r.end)), ne = med(R.nearest.map(r => r.end)), ratio = ne / sm;
  const sp4 = med(R.smart.map(r => r.spoonT[2] || 3600)), np4 = med(R.nearest.map(r => r.spoonT[2] || 3600));
  check('P5', '고르는 재미: 필요한 재질을 노리는 봇이 가장 가까운 칸만 파는 봇보다 25% 이상 빠르다 (완주 시간)', ratio >= 1.25, `똑똑한 봇 ${mn(sm)}분, 가까운 칸 봇 ${mn(ne)}분 → ×${ratio.toFixed(2)} (은숟가락 Lv4까지 ${mn(sp4)} vs ${mn(np4)}분, ×${(np4 / sp4).toFixed(2)})`);
  const trips = nv.map(r => r.runs.length), cold = nv.map(r => r.runs.filter(x => x.why === 'cold' || x.w < 0.6).length);
  check('P6', '한계가 의미 있다: 초보가 공방을 6번 이상 오가고, 그중 절반 이상은 온기를 40% 넘게 쓴 뒤(다 식었거나 60% 아래에서 돌아감)', Math.min(...trips) >= 6 && med(cold.map((c, i) => c / trips[i])) >= 0.5, `왕복 ${Math.min(...trips)}~${Math.max(...trips)}번, 온기 40% 넘게 쓴 판 비율 중앙값 ${(med(cold.map((c, i) => c / trips[i])) * 100).toFixed(0)}%`);
  const ch = [].concat(...nv.map(r => r.choice)), two = ch.filter(x => x >= 2).length / ch.length, three = ch.filter(x => x >= 3).length / ch.length;
  check('P7', '고를 거리: 초보가 칸을 고를 때 팔 수 있는 재질이 2종 이상인 비율 ≥ 90%', two >= 0.9, `2종 이상 ${(two * 100).toFixed(0)}%, 3종 이상 ${(three * 100).toFixed(0)}% (${ch.length}번 고름)`);
  const allDone = ['novice', 'human', 'smart', 'nearest'].every(p => R[p].every(r => r.st.complete));
  const helps = ['novice', 'human', 'smart', 'nearest'].map(p => R[p].reduce((a, r) => a + (r.st.stats.helps || 0), 0)), hmax = ['novice', 'human', 'smart'].map(p => Math.max(...R[p].map(r => r.st.stats.helps || 0)));
  check('P8', '모든 봇·시드가 끝까지 간다. 재료가 바닥나 공방이 채워 주는 일은 초보·사람형·똑똑한 봇에서 한 판(완주)당 1번 이하', allDone && Math.max(...hmax) <= 1, ['novice', 'human', 'smart', 'nearest'].map((p, k) => p + ' ' + R[p].filter(r => r.st.complete).length + '/' + N + '(채움 ' + helps[k] + (k < 3 ? ', 한 판 최대 ' + hmax[k] : '') + ')').join(', '));
  results.summary = { novice: ends, human: R.human.map(r => r.end), smart: R.smart.map(r => r.end), nearest: R.nearest.map(r => r.end), humanGapMax: hx, humanGapMean: hm };
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
