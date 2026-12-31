/* real touch, all 23 looks, 8 directions, both sizes and both ways round: far drags until the body can go no further.
 * Fails if the body moves more than 14 px after letting go, if it was stopped and nothing says why, or if it was stopped without a limit. node test/drags.js [390|360] */
const { open, LOOKS } = require('./lib.js'), DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
async function run(w, h, looks) {
  const { browser, ctx, page, errors } = await open(w, h, 1), cdp = await ctx.newCDPSession(page), bad = [], ev = (f, a) => page.evaluate(f, a); let n = 0, stopped = 0, most = 0, clock = Date.now() / 1000; const says = {};
  const T = (type, pts, dt = 16) => { clock += dt / 1000; return cdp.send('Input.dispatchTouchEvent', { type, timestamp: clock, touchPoints: pts.map(([x, y]) => ({ x, y, id: 0 })) }); };
  /* two frames drawn, whatever the machine needs for them */
  const drawn = () => ev(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))), seen = () => ev(() => { const g = __test.g, o = __test.fx.over, s = document.getElementById('say'); return { x: g.pos.x + o.x, y: g.pos.y + o.y, px: g.pos.x, py: g.pos.y, say: s.classList.contains('on') ? s.textContent : '' }; });
  for (const l of looks) for (const pose of l.spot.turn ? [0, 1] : [0]) for (const soaked of [false, true]) for (const [i, d] of DIRS.entries()) {
    if (soaked && i % 2) continue;                                              // with colours on: the four straight ways, the magnet joins in
    await ev(([id, z, s]) => { const T = __test; T.goto(id, true); T.g.hold = true; T.say = 0; document.getElementById('say').classList.remove('on'); if (z) { T.g.turn(); T.g.tick(.3); } if (s) for (let q = 0; q < 3; q++) T.g.soak(q); T.fx.snap = null; }, [l.id, pose, soaked]); await drawn();
    const a = await ev(() => { const g = __test.g; return [g.pos.x, g.pos.y + __test.layout.TOP]; }), L = Math.hypot(...d), far = 330, N = 11; await T('touchStart', [a]); let p = null;
    for (let k = 1; k <= N; k++) { const x = Math.max(1, Math.min(w - 1, a[0] + d[0] / L * far * k / N)), y = Math.max(1, Math.min(h - 1, a[1] + d[1] / L * far * k / N)); p = [x, y]; await T('touchMove', [p]); }
    await drawn(); const s = await seen(), want = [p[0], p[1] - (await ev(() => __test.layout.TOP))], gap = Math.hypot(want[0] - s.px, want[1] - s.py);
    await T('touchEnd', [], 120); await page.waitForTimeout(140); await drawn(); const e = await seen(), back = Math.hypot(e.x - s.x, e.y - s.y), name = `${l.id}${pose ? ' lying' : ''}${soaked ? ' soaked' : ''} ${['up', 'up right', 'right', 'down right', 'down', 'down left', 'left', 'up left'][i]}`; n++; most = Math.max(most, back);
    if (gap > 8) { stopped++; says[s.say] = (says[s.say] || 0) + 1; if (!/팔이 안 닿아요|여기가 끝이에요/.test(s.say)) bad.push(`${name}: stopped ${gap.toFixed(0)} px short, no reason ("${s.say}")`); } if (back > 14) bad.push(`${name}: moved ${back.toFixed(1)} px after letting go`);
  }
  await browser.close(); if (errors.length) bad.push(...errors); return { w, n, stopped, most, says, bad };
}
const only = process.argv[2], jobs = [[390, 844], [360, 640]].filter(v => !only || v[0] == only).flatMap(v => [0, 1].map(k => run(...v, LOOKS.filter((_, i) => i % 2 === k))));
Promise.all(jobs).then(R => { let bad = 0; for (const w of [...new Set(R.map(r => r.w))]) { const l = R.filter(r => r.w === w), b = l.flatMap(r => r.bad), S = {}; for (const r of l) for (const k in r.says) S[k] = (S[k] || 0) + r.says[k]; bad += b.length; console.log(`${b.length ? 'FAIL' : 'ok  '} @${w}: ${l.reduce((a, r) => a + r.n, 0)} drags, stopped ${l.reduce((a, r) => a + r.stopped, 0)} ${JSON.stringify(S)}, most movement after letting go ${Math.max(...l.map(r => r.most)).toFixed(1)} px${b.length ? '\n  ' + b.slice(0, 30).join('\n  ') : ''}`); } process.exit(bad ? 1 : 0); });
