/* shared by the tests. Temporary files go to $BLEND_TMP (default: the OS temp folder). */
const path = require('path'), fs = require('fs'), os = require('os');
const TMP = process.env.BLEND_TMP || path.join(os.tmpdir(), 'blend-in'); fs.mkdirSync(TMP, { recursive: true });
const S = require('../parts/sim.js'), SP = require('../parts/spots.js'), { makeSolver } = require('./solver.js'), LOOKS = SP.LOOKS;
const PAGE = 'file://' + path.join(__dirname, '../index.html');
async function open(w, h, dpr = 1, query = '?test=1', prep) {
  const { chromium } = require('playwright'), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }); if (prep) await ctx.addInitScript(prep); const page = await ctx.newPage(), errors = [], requests = [];
  page.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); }); page.on('pageerror', e => errors.push(String(e.stack))); page.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url()); });
  await page.goto(PAGE + query); if (query.includes('test=1')) await page.waitForFunction(() => window.__test); return { browser, ctx, page, errors, requests };
}
/* the baked real backgrounds: { K1: {id, spot, i, look, body, bg, geo}, .. } */
function load(w = 390, only) {
  const out = {}; for (const b of JSON.parse(fs.readFileSync(path.join(TMP, `bake-${w}.json`)))) { if (only && !only.includes(b.id)) continue; const l = LOOKS.find(q => q.id === b.id), un = s => { const q = Buffer.from(s, 'base64'); return new Uint8Array(q.buffer, q.byteOffset, q.length); }; out[b.id] = Object.assign({}, l, { body: load[b.bodyH] = load[b.bodyH] || S.makeBody(b.bodyH), bg: S.makeBg(b.w, b.h, un(b.rgb), un(b.pat), b.patterns), geo: SP.geometry(l.look, b.w, b.h, b.bodyH) }); } return out;
}
const solve = V => { V.solver = V.solver || makeSolver(V.bg, V.body, V.geo, !!V.spot.turn); V.solver.step(); return V.solver; };
/* splits work over child processes: run(file, [args...] per job) -> what each one sent */
const spread = (file, jobs, n = 4) => { const { fork } = require('child_process'), out = []; let i = 0; const next = async () => { while (i < jobs.length) { const k = i++; out[k] = await new Promise((ok, no) => { let m = null; const c = fork(file, jobs[k].map(String)); c.on('message', q => { m = q; }); c.on('exit', e => m ? ok(m) : no(new Error(jobs[k] + ' exited ' + e))); }); } }; return Promise.all(Array.from({ length: n }, next)).then(() => out); };
module.exports = { TMP, PAGE, S, SP, LOOKS, open, load, solve, makeSolver, spread, path, fs };
