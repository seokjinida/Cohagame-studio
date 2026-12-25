/* shared by the tests. Temporary files go to $BLEND_TMP (default: the OS temp folder). */
const path = require('path'), fs = require('fs'), os = require('os');
const TMP = process.env.BLEND_TMP || path.join(os.tmpdir(), 'blend-in'); fs.mkdirSync(TMP, { recursive: true });
const S = require('../parts/sim.js'), SP = require('../parts/spots.js');
const PAGE = 'file://' + path.join(__dirname, '../index.html');
async function open(w, h, dpr = 1, query = '?test=1', touch = true) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), errors = [], requests = [];
  page.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); }); page.on('pageerror', e => errors.push(String(e.stack))); page.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url()); });
  await page.goto(PAGE + query); await page.waitForFunction(() => window.__test || !location.search.includes('test=1'));
  return { browser, ctx, page, errors, requests };
}
function load(w = 390) {
  const j = JSON.parse(fs.readFileSync(path.join(TMP, `bake-${w}.json`))), body = S.makeBody(j[0].bodyH), out = {};
  for (const b of j) { const spot = SP.SPOTS.find(s => s.id === b.id), un = s => { const q = Buffer.from(s, 'base64'); return new Uint8Array(q.buffer, q.byteOffset, q.length); }; out[b.id] = { spot, body, bg: S.makeBg(b.w, b.h, un(b.rgb), un(b.pat), b.patterns), geo: SP.geometry(spot.looks[0], b.w, b.h, b.bodyH) }; }
  return out;
}
function rng(seed) { let a = seed * 0x9E3779B1 >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.n = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()); r.log = (m, s) => m * Math.exp(s * r.n()); return r; }
module.exports = { TMP, S, SP, open, load, rng, path, fs };
