/* turns the logs of whole runs into the numbers design.md asks for (used by runs.js and pace.js) */
const med = a => q(a, .5), q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN; };
function measure(run) {                  // progress = a new piece eaten (the moment the look is passed) or a new room
  const o = { clean: [], dirty: [], stay: [], looks: {}, gaps: [], second: 0, first: 0, seen: run.seen, time: run.time }; let last = 0, hit = false, came = 0, here = false, eaten = 0;
  for (const [t, ph, id, look, , room] of run.log) {
    const k = id === 'T' ? 'T' + (look + 1) : id;
    if (ph === 'arrive' || ph === 'change') { came = t; here = false; }
    if (ph === 'gaze' && !o.first) o.first = t;
    if (ph === 'caught') { hit = here = true; if (!(k in o.looks)) o.looks[k] = 0; (o.where = o.where || {})[k] = (o.where[k] || 0) + 1; }
    if (ph === 'eat') { if (!(k in o.looks)) o.looks[k] = 1; if (++eaten === 2) o.second = t; if (here) o.stay.push(t - came); (hit ? o.dirty : o.clean).push(t - last); o.gaps.push(t - last); last = t; hit = false; }
    if (ph === 'door') { (hit ? o.dirty : o.clean).push(t - last); o.gaps.push(t - last); last = t; hit = false; }
  }
  o.max = Math.max(...o.gaps); return o;
}
function report(runs, ids, name) {
  const M = runs.map(measure), n = M.length, bad = [], out = [`${name}: ${n} runs, finished ${runs.filter(r => r.done).length}, candy put back in ${runs.filter(r => r.refilled).length}`], f = v => v.toFixed(1), all = k => M.flatMap(m => m[k]), ok = (c, t) => { if (!c) bad.push(t); out.push(`  ${c ? 'ok  ' : 'FAIL'} ${t}`); };
  ok(runs.every(r => r.done), 'every run is finished'); ok(med(M.map(m => m.time)) / 60 >= 9.5 && med(M.map(m => m.time)) / 60 <= 12.5, `time median ${f(med(M.map(m => m.time)) / 60)} min (10-90%: ${f(q(M.map(m => m.time), .1) / 60)}-${f(q(M.map(m => m.time), .9) / 60)})`);
  ok(med(M.map(m => m.seen)) >= 3 && med(M.map(m => m.seen)) <= 8, `seen per run median ${med(M.map(m => m.seen))} (10-90%: ${q(M.map(m => m.seen), .1)}-${q(M.map(m => m.seen), .9)})`);
  ok(q(all('clean'), .95) <= 30, `gap without being seen: median ${f(med(all('clean')))} s, 95% ${f(q(all('clean'), .95))} s, longest ${f(Math.max(...all('clean')))} s`);
  ok(med(all('stay')) <= 50, `a snack where one is seen, arriving to eating: median ${f(med(all('stay')))} s, 90% ${f(q(all('stay'), .9))} s`); out.push(`       gap with being seen: median ${f(med(all('dirty')))} s, 90% ${f(q(all('dirty'), .9))} s, longest ${f(Math.max(...all('dirty')))} s`);
  out.push(`       longest gap of a run: median ${f(med(M.map(m => m.max)))} s, 90% ${f(q(M.map(m => m.max), .9))} s; runs whose longest gap is 45 s or less: ${M.filter(m => m.max <= 45).length} of ${n}`);
  const s = M.filter(m => m.second <= 60).length; ok(s >= n * .95, `second snack within 60 s: ${s} of ${n}`); ok(Math.max(...M.map(m => m.first)) <= 30, `first look: median ${f(med(M.map(m => m.first)))} s, latest ${f(Math.max(...M.map(m => m.first)))} s`);
  const rate = {}; for (const id of ids) { const a = M.filter(m => id in m.looks); rate[id] = a.length ? a.reduce((x, m) => x + m.looks[id], 0) / a.length * 100 : NaN; } out.push('       first look passed: ' + ids.map(i => `${i} ${rate[i].toFixed(0)}`).join(' ')); return { text: out.join('\n'), bad, M, rate };
}
module.exports = { med, q, measure, report };
