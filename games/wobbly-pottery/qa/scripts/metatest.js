// games/_common/meta.js robustness: corrupt / wrong-type / old-version / blocked / quota-full storage, wallet & upgrades edge cases.
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.resolve(__dirname, '../../../_common/meta.js'), 'utf8');
let fails = 0; const ok = (n, c, info) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (info !== undefined ? '  ' + JSON.stringify(info) : '')); if (!c) fails++; };
function mk(storage) { const ctx = { JSON, Math, Object, Array, setTimeout }; if (storage !== undefined) Object.defineProperty(ctx, 'localStorage', { get() { if (storage === 'throw') throw new Error('SecurityError'); return storage; } }); ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx); return ctx.GameMeta; }
function mem(init) { const m = Object.assign({}, init); return { m, getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
const defaults = { money: 0, upg: { a: 0 }, list: [0, 0] };
for (const [name, raw] of [['garbage', '{bad json'], ['number', '123'], ['array', '[1,2]'], ['null', 'null'], ['wrong version', '{"v":0,"money":99}'], ['empty string', '']]) {
  const GM = mk(mem({ k: raw })); const s = GM.createSave({ key: 'k', version: 1, defaults }); let d, err = null; try { d = s.load(); } catch (e) { err = e.message; }
  ok('corrupt save "' + name + '" -> defaults, no throw', !err && d.money === 0 && d.upg.a === 0, err || d);
}
{ const GM = mk(mem({ k: '{"v":1,"money":"abc","upg":null,"list":"x"}' })); const d = GM.createSave({ key: 'k', version: 1, defaults }).load();
  ok('wrong-typed fields are passed through as-is (game must validate; wobbly-pottery fromSave does)', d.money === 'abc' && d.upg === null, d); }
{ const GM = mk(mem({ k: '{"v":0,"money":7}' })); const d = GM.createSave({ key: 'k', version: 1, defaults, migrate: o => ({ v: 1, money: o.money * 2 }) }).load(); ok('migrate() is applied to an older version', d.money === 14, d); }
{ const GM = mk('throw'); const s = GM.createSave({ key: 'k', version: 1, defaults }); let err = null, d; try { d = s.load(); d.money = 5; s.save(); s.clear(); s.reset(); } catch (e) { err = e.message; } ok('blocked storage (getter throws): load/save/reset/clear do not throw, ok=false', !err && s.ok === false, err); }
{ const GM = mk(undefined); const s = GM.createSave({ key: 'k', version: 1, defaults }); let err = null; try { s.load(); s.save(); } catch (e) { err = e.message; } ok('no localStorage at all (Node): no throw', !err && s.ok === false, err); }
{ const st = mem(); st.setItem = () => { throw new Error('QuotaExceededError'); }; const GM = mk(st); const s = GM.createSave({ key: 'k', version: 1, defaults }); s.load(); ok('quota full: save() returns false, no throw', s.save() === false && s.ok === false); }
{ const st = mem(); const GM = mk(st); const s = GM.createSave({ key: 'k', version: 1, defaults }); s.load(); s.data.money = 42; s.data.upg.a = 2; s.save(); const s2 = GM.createSave({ key: 'k', version: 1, defaults }); const d = s2.load(); ok('round trip', d.money === 42 && d.upg.a === 2 && d.v === 1, d);
  ok('defaults object not mutated by load/merge', defaults.money === 0 && defaults.upg.a === 0); }
{ const GM = mk(); const o = { money: 10 }, w = GM.wallet(o); ok('wallet: spend more than held fails, exact spend works', w.spend(11) === false && w.spend(10) === true && o.money === 0); w.add(2.6); ok('wallet: add rounds to integer', o.money === 3, o.money); }
{ const GM = mk(); const U = GM.upgrades({ x: { values: [1, 2, 3], costs: [5, 9] }, y: { values: [0, 1], costs: [3] } }); const lv = { x: 0, y: 0 }, o = { money: 20 }, w = GM.wallet(o);
  ok('upgrades: cheapestAffordable', U.cheapestAffordable(lv, 4) === 'y' && U.cheapestAffordable(lv, 2) === null);
  ok('upgrades: buy to max, then -1', U.buy(lv, 'x', w) === 1 && U.buy(lv, 'x', w) === 2 && U.buy(lv, 'x', w) === -1 && o.money === 6 && U.cost('x', 2) === null);
  ok('upgrades: value clamps level', U.value('x', 99) === 3 && U.value('x', -1) === 1); }
const generic = !/wobbly|pottery|jige|지게|도자기/i.test(SRC); ok('module text has no game-specific names (generic)', generic);
console.log(fails ? fails + ' failed' : 'ALL PASS'); process.exitCode = fails ? 1 : 0;
