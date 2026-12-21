const H=require('../../src/test/harness');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ui=p=>p.evaluate(()=>__qa.ui()),st=p=>p.evaluate(()=>__qa.state());const C=r=>[r.x+r.w/2,r.y+r.h/2];
const shot=(p,n)=>p.screenshot({path:require('path').resolve(__dirname,'../shots')+'/'+n+'.jpg',type:'jpeg',quality:76});
(async()=>{const b=await H.launch();
for(const vp of [{width:360,height:640},{width:375,height:667},{width:390,height:844}]){
let {page}=await H.open({browser:b,viewport:vp,dpr:2});
for(const [seed,pre] of [[11,'shop'],[5,'late']]){
await page.evaluate(([s,p])=>__qa.reset(s,p,{noTips:true}),[seed,pre]);await sleep(1200);
// get to a shop with more goods: late preset is the last evening; instead use the shop after evening 3 via sim
let u=await ui(page);if(u.modal!=='shop'){await page.evaluate(()=>{const S=__qa.sim,s=__qa.st;});}
if(u.modal!=='shop')continue;
const buys=u.acts.filter(a=>a.buy!=null),start=u.acts.find(a=>a.act==='start');
const cover=await page.evaluate(bs=>bs.map(b=>{const e=document.elementFromPoint(b.x+b.w/2,b.y+b.h/2);return e?(e.dataset.act||e.closest('[data-buy]')&&'buy'||e.tagName):null}),buys);
console.log(vp.width,pre,'buys',JSON.stringify(buys.map(a=>[a.buy,Math.round(a.y),Math.round(a.y+a.h)])),'start',[Math.round(start.y),Math.round(start.y+start.h)],'center hits',JSON.stringify(cover));
await shot(page,`${vp.width}-shop-${pre}-top`);
// real touch scroll in the body
const m=u.mboxRect;const x=m.x+m.w/2,y0=m.y+m.h*0.55;await H.touch(page,'touchStart',x,y0);for(let i=1;i<=10;i++){await H.touch(page,'touchMove',x,y0-i*25);await sleep(16);}await H.touch(page,'touchEnd');await sleep(500);
u=await ui(page);const buys2=u.acts.filter(a=>a.buy!=null);const cover2=await page.evaluate(bs=>bs.map(b=>{const e=document.elementFromPoint(b.x+b.w/2,b.y+b.h/2);return e?(e.dataset.act||(e.closest('[data-buy]')?'buy':e.tagName)):null}),buys2);
console.log('   after touch scroll: scrollTop',await page.evaluate(()=>document.querySelector('.mbody, #mbody') && document.querySelector('.mbody, #mbody').scrollTop),'buys',JSON.stringify(buys2.map(a=>[a.buy,Math.round(a.y),Math.round(a.y+a.h)])),'hits',JSON.stringify(cover2));
await shot(page,`${vp.width}-shop-${pre}-scrolled`);
}
await page.context().close();}
await b.close()})();
