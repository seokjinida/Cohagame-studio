// Loads the pure simulation (GameMeta + MDSim) from index.html into Node, no browser needed.
const fs = require('fs'), path = require('path'), vm = require('vm');
function html() { return fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8'); }
function grab(id) {
  if (id === 'md-sim' && process.env.MD_SIM_JS) return fs.readFileSync(process.env.MD_SIM_JS, 'utf8');   // tuning: a loose sim file instead of the built page
  if (id === 'gm-meta' && process.env.MD_SIM_JS) return fs.readFileSync(path.resolve(__dirname, '../../../_common/meta.js'), 'utf8');
  const m = html().match(new RegExp('<script id="' + id + '">\\n?([\\s\\S]*?)</script>')); if (!m) throw new Error('block ' + id + ' not found'); return m[1]; }
function load() {
  const ctx = { console, Math, JSON, Object, Array, Error, setTimeout };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(grab('gm-meta'), ctx); vm.runInContext(grab('md-sim'), ctx);
  return ctx.MDSim;
}
module.exports = { load, grab };
