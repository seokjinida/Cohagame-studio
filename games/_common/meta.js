/* ==== GameMeta: common meta module (v1) ====================================
 * Self-contained, no dependencies. Copy this block into an MVP's HTML as a
 * classic <script> (it defines window.GameMeta / globalThis.GameMeta).
 * The pure parts (save data, wallet, upgrades) also run in Node.
 *
 * API
 *  GameMeta.createSave({ key, version, defaults, migrate? })
 *      -> { data, ok, load(), save(), reset(), clear() }
 *      Versioned JSON in localStorage. Every storage call is in try/catch;
 *      when storage is blocked `ok` is false and data lives in memory only.
 *      load() merges stored data over a deep copy of `defaults`; an older
 *      version is passed to migrate(old) (or dropped if migrate is absent).
 *  GameMeta.wallet(obj, field = 'money')
 *      -> { get(), add(n), canAfford(n), spend(n) -> bool }   (integer currency)
 *  GameMeta.upgrades(defs)        defs: { id: { name, values:[v0..vN], costs:[c1..cN] } }
 *      -> { defs, max(id), value(id, lvl), cost(id, lvl) -> cost of next level or null,
 *           canBuy(id, lvl, money), buy(levels, id, wallet) -> new level or -1,
 *           cheapestAffordable(levels, money, ids?) -> id or null }
 *      `levels` is a plain object { id: level } owned by the game (e.g. in save data).
 *  GameMeta.toast(parent, text, { ms = 2500, className = 'gm-toast' })
 *      Short purchase/info toast (DOM). Returns the element.
 *  GameMeta.soundToggle({ button, get, set, onChange? })
 *      Wires a button to a boolean sound setting; updates aria-pressed and
 *      the 'off' class. Returns { refresh() }.
 * ========================================================================= */
(function (root) {
  'use strict';
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function merge(base, over) {
    if (!over || typeof over !== 'object' || Array.isArray(over)) return over === undefined ? base : over;
    const out = (base && typeof base === 'object' && !Array.isArray(base)) ? base : {};
    for (const k of Object.keys(over)) out[k] = merge(out[k], over[k]);
    return out;
  }
  function storage() { try { const s = root.localStorage; if (!s) return null; const t = '__gm_probe'; s.setItem(t, '1'); s.removeItem(t); return s; } catch (e) { return null; } }

  function createSave(opt) {
    const key = opt.key, version = opt.version || 1;
    const api = { data: clone(opt.defaults), ok: false };
    api.load = function () {
      const s = storage(); api.ok = !!s;
      let raw = null;
      try { raw = s ? s.getItem(key) : null; } catch (e) { raw = null; }
      api.data = clone(opt.defaults);
      if (raw) {
        try {
          let d = JSON.parse(raw);
          if (d && d.v !== version) d = opt.migrate ? opt.migrate(d) : null;
          if (d) api.data = merge(api.data, d);
        } catch (e) { /* corrupt save: start fresh */ }
      }
      api.data.v = version;
      return api.data;
    };
    api.save = function () {
      api.data.v = version;
      try { const s = root.localStorage; s.setItem(key, JSON.stringify(api.data)); api.ok = true; return true; } catch (e) { api.ok = false; return false; }
    };
    api.reset = function () { api.data = clone(opt.defaults); api.data.v = version; api.save(); return api.data; };
    api.clear = function () { try { root.localStorage.removeItem(key); } catch (e) {} };
    return api;
  }

  function wallet(obj, field) {
    field = field || 'money';
    return {
      get: function () { return obj[field] || 0; },
      add: function (n) { obj[field] = (obj[field] || 0) + Math.round(n); return obj[field]; },
      canAfford: function (n) { return (obj[field] || 0) >= n; },
      spend: function (n) { if ((obj[field] || 0) < n) return false; obj[field] -= n; return true; },
    };
  }

  function upgrades(defs) {
    const r = { defs: defs };
    r.max = function (id) { return defs[id].values.length - 1; };
    r.value = function (id, lvl) { const v = defs[id].values; return v[Math.max(0, Math.min(v.length - 1, lvl | 0))]; };
    r.cost = function (id, lvl) { const c = defs[id].costs; return (lvl | 0) < c.length ? c[lvl | 0] : null; };
    r.canBuy = function (id, lvl, money) { const c = r.cost(id, lvl); return c != null && money >= c; };
    r.buy = function (levels, id, w) {
      const lvl = levels[id] | 0, c = r.cost(id, lvl);
      if (c == null || !w.spend(c)) return -1;
      levels[id] = lvl + 1; return lvl + 1;
    };
    r.cheapestAffordable = function (levels, money, ids) {
      let best = null, bc = Infinity;
      for (const id of (ids || Object.keys(defs))) { const c = r.cost(id, levels[id] | 0); if (c != null && c <= money && c < bc) { bc = c; best = id; } }
      return best;
    };
    return r;
  }

  function toast(parent, text, o) {
    o = o || {};
    if (!parent || !root.document) return null;
    const el = root.document.createElement('div');
    el.className = o.className || 'gm-toast';
    el.textContent = text;
    parent.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, Math.max(0, (o.ms || 2500) - 300));
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, o.ms || 2500);
    return el;
  }

  function soundToggle(o) {
    function refresh() { const on = !!o.get(); o.button.setAttribute('aria-pressed', on ? 'true' : 'false'); o.button.classList.toggle('off', !on); }
    o.button.addEventListener('click', function (e) { e.stopPropagation(); o.set(!o.get()); refresh(); if (o.onChange) o.onChange(!!o.get()); });
    refresh();
    return { refresh: refresh };
  }

  root.GameMeta = { version: 1, createSave: createSave, wallet: wallet, upgrades: upgrades, toast: toast, soundToggle: soundToggle };
})(typeof window !== 'undefined' ? window : globalThis);
/* ==== end GameMeta ==== */
