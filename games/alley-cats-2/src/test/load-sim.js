// Loads the pure simulation (GameMeta + AC2Sim) from index.html into Node, no browser needed.
// AC2_SIM_JS=<file>: tuning, read a loose sim file instead of the built page.
const fs = require('fs'), path = require('path'), vm = require('vm');
function html() { return fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8'); }
function grab(id) {
  if (id === 'ac2-sim' && process.env.AC2_SIM_JS) return fs.readFileSync(process.env.AC2_SIM_JS, 'utf8');
  if (id === 'gm-meta' && process.env.AC2_SIM_JS) return fs.readFileSync(path.resolve(__dirname, '../../../_common/meta.js'), 'utf8');
  const m = html().match(new RegExp('<script id="' + id + '">\\n?([\\s\\S]*?)</script>')); if (!m) throw new Error('block ' + id + ' not found'); return m[1]; }
function load() {
  const ctx = { console, Math, JSON, Object, Array, Error, Set, Map, setTimeout };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(grab('gm-meta'), ctx); vm.runInContext(grab('ac2-sim'), ctx);
  return ctx.AC2Sim;
}
module.exports = { load, grab };
