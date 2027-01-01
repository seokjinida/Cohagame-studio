/* What is remembered, and how a damaged save is made safe again. Pure, so node can test it. */
(function (root) {
'use strict';
const S = typeof module !== 'undefined' && module.exports ? require('./sim.js') : root.SIM, KINDS = ['plain', 'umbrella', 'big', 'dog', 'octo'];
const DEFAULTS = { run: null, album: {}, recent: [], owned: [], wear: [], done: 0, sound: true, calm: false, said: [], last: null };
const int = (v, a, b, d) => Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null, pic = v => typeof v === 'string' && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 400000 ? v : '';
/* a star is good when every person is known once, every place is taken once, and everybody holds on to me */
function star(list, jump) { if (!Array.isArray(list)) return []; const seen = new Set([0]), cells = new Set(['0,0']), out = []; for (const c of list.slice(0, 29)) { if (!obj(c) || !Number.isInteger(c.who) || c.who < 1 || c.who > 29 || seen.has(c.who) || !Array.isArray(c.cell) || c.cell.length !== 2 || !c.cell.every(v => Number.isInteger(v) && Math.abs(v) < 40)) continue; const k = c.cell.join(); if (cells.has(k)) continue; seen.add(c.who); cells.add(k); out.push({ who: c.who, kind: KINDS.includes(c.kind) ? c.kind : 'plain', cell: c.cell.slice() }); }
  const mine = S.flood([[0, 0], ...out.map(c => c.cell)]).find(g => g.some(c => c[0] === 0 && c[1] === 0)).map(String); return out.filter(c => mine.includes(String(c.cell))); }
const JUMPS = 6, least = { 1: 0, 2: 1, 3: 6, 4: 6, 5: 10, 6: 7 };
function photo(p) { p = obj(p); if (!p || !S.SHAPES.includes(p.shape)) return null; return { shape: p.shape, n: int(p.n, 0, 29, 0), jump: int(p.jump, 1, JUMPS, 1), beds: int(p.beds, 0, 999, 0), img: pic(p.img) }; }
/* version 1 had five jumps: the lantern evening came in as the third, so everything from the old third on moves up by one */
function migrate(d) {
  d = obj(d); if (!d || (d.v !== undefined && d.v !== 1)) return d; d = JSON.parse(JSON.stringify(d)); const up = j => Number.isFinite(j) && j >= 3 ? j + 1 : j, pic1 = p => { if (obj(p)) p.jump = up(p.jump); }, list = q => { if (Array.isArray(q.photos)) { q.photos = q.photos.slice(0, 5); q.photos.forEach(pic1); while (q.photos.length < 2) q.photos.push(null); q.photos.splice(2, 0, null); } if (obj(q.stars)) { const z = {}; for (const k in q.stars) z[up(+k)] = q.stars[k]; if (q.stars[3]) z[3] = q.stars[3]; q.stars = z; } };
  if (obj(d.run)) { d.run.jump = up(d.run.jump); list(d.run); } if (obj(d.last)) list(d.last); if (obj(d.album)) Object.values(d.album).forEach(pic1); if (Array.isArray(d.recent)) d.recent.forEach(pic1); d.v = 2; return d; }
function clean(d) {
  d = obj(d) || {}; const o = JSON.parse(JSON.stringify(DEFAULTS)); o.v = d.v; for (const k of ['sound', 'calm']) if (typeof d[k] === 'boolean') o[k] = d[k]; o.done = int(d.done, 0, 9999, 0);
  const A = obj(d.album) || {}; for (const k of S.SHAPES) { const p = photo(A[k]); if (p) o.album[k] = { ...p, shape: k }; } if (Array.isArray(d.recent)) o.recent = d.recent.map(photo).filter(p => p && p.img).slice(0, 12);
  if (Array.isArray(d.owned)) o.owned = [...new Set(d.owned.filter(v => Number.isInteger(v) && v >= 0 && v < 9))]; if (Array.isArray(d.wear)) o.wear = [...new Set(d.wear.filter(v => o.owned.includes(v)))]; if (Array.isArray(d.said)) o.said = d.said.filter(v => typeof v === 'string').slice(0, 40);
  const R = obj(d.run); if (R) { const jump = int(R.jump, 1, JUMPS, 1), carry = star(R.carry, jump), r = { jump, seed: int(R.seed, 1, 2e9, 1), carry, beds: int(R.beds, 0, 999, 0), time: Number.isFinite(R.time) ? Math.max(0, Math.min(1e6, R.time)) : 0, photos: [], stars: {} }; for (let i = 0; i < JUMPS; i++) r.photos.push(i < jump - 1 ? photo(Array.isArray(R.photos) ? R.photos[i] : null) : null); const Z = obj(R.stars) || {}; for (let j = 1; j <= jump; j++) r.stars[j] = star(Z[j], j); if (carry.length < least[jump]) { /* the star is broken: go back to a jump whose start is whole */ let j = jump; while (j > 1 && r.stars[j].length < least[j]) j--; r.jump = j; r.carry = j > 1 ? r.stars[j] : []; r.photos = r.photos.map((p, i) => i < j - 1 ? p : null); } o.run = r; }
  const L = obj(d.last); if (L) { const st = obj(L.stars) || {}, l = { time: Number.isFinite(L.time) ? Math.max(0, L.time) : 0, photos: [], stars: {} }; for (let i = 0; i < JUMPS; i++) l.photos.push(photo(Array.isArray(L.photos) ? L.photos[i] : null)); for (let j = 1; j <= JUMPS; j++) l.stars[j] = star(st[j], j); o.last = l; }
  return o;
}
const api = { DEFAULTS, JUMPS, migrate, clean, star, least }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KEEP = api;
})(typeof window !== 'undefined' ? window : globalThis);
