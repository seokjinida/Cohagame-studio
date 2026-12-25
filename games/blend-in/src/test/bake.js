/* renders every spot in the real page and saves the background arrays for the Node tests */
const { open, TMP, SP, fs, path } = require('./lib.js');
Promise.all([[390, 844], [360, 640]].map(async ([w, h]) => {
  const { browser, page, errors } = await open(w, h), out = [];
  for (const s of SP.SPOTS) out.push(await page.evaluate(id => { __test.goto(id, true); return __test.exportBg(); }, s.id));
  fs.writeFileSync(path.join(TMP, `bake-${w}.json`), JSON.stringify(out)); await browser.close(); console.log('baked', w, out.map(o => o.id).join(' '), errors);
}));
