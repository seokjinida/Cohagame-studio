const H=require('../../src/test/harness');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ui=p=>p.evaluate(()=>__qa.ui());const C=r=>[r.x+r.w/2,r.y+r.h/2];
(async()=>{const {page,browser,errors}=await H.open({dpr:2});await page.evaluate(()=>__qa.reset(4,null,{noTips:false}));await sleep(500);
let u=await ui(page);const a=u.acts.find(a=>a.act==='open');if(a){await H.tap(page,...C(a));await sleep(500);}
u=await ui(page);await page.screenshot({path:require('path').resolve(__dirname,'../shots')+'/q00-coach.jpg',type:'jpeg',quality:72});
const t0=Date.now();await H.tap(page,...C(u.spin));
for(const ms of [200,700,1300,1900,2600,3400,4400]){await sleep(ms-(Date.now()-t0));await page.screenshot({path:require("path").resolve(__dirname,"../shots")+`/q${String(ms).padStart(4,'0')}-spin.jpg`,type:'jpeg',quality:72});}
while(!(await page.evaluate(()=>__qa.idle())))await sleep(50);console.log('spin to idle ms',Date.now()-t0);
u=await ui(page);console.log('coach',u.coach,'banner',u.banner,'sheet',u.sheet);console.log(errors);await browser.close()})();
