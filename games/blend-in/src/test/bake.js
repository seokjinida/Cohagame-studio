/* renders every look in the real page and saves the background arrays for the Node tests */
const { open, TMP, LOOKS, fs, path } = require('./lib.js');
Promise.all([[390, 844], [360, 640]].map(async ([w, h]) => {
  const { browser, page, errors } = await open(w, h), out = []; for (const l of LOOKS) out.push(Object.assign({ id: l.id }, await page.evaluate(id => { __test.goto(id, true); return __test.exportBg(); }, l.id)));
  fs.writeFileSync(path.join(TMP, `bake-${w}.json`), JSON.stringify(out)); await browser.close(); console.log('baked', w, out.map(o => o.id).join(' '), errors);
}));
