const H=require('../../src/test/harness');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await H.launch();for(const w of [360,375,390,412]){const {page}=await H.open({browser:b,viewport:{width:w,height:740}});await H.tap(page,w/2,450);await sleep(200);
for(const pre of [null,'mid','late']){await page.evaluate(p=>__qa.reset(5,p,{noTips:true}),pre);await sleep(500);
const r=await page.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right)]};const wk=document.getElementById('wkBtn');return {catN:R(document.getElementById('catN')),area:R(document.getElementById('areaName')),wk:wk.classList.contains('hidden2')?null:R(wk)}});
console.log(w,pre,JSON.stringify(r),r.wk&&r.catN[1]>r.wk[0]?'OVERLAP '+(r.catN[1]-r.wk[0])+'px':'ok');}
await page.context().close();}await b.close()})();
