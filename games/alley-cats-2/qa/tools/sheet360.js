const H=require('../../src/test/harness');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const shot=(p,n)=>p.screenshot({path:require('path').resolve(__dirname,'../shots')+'/'+n+'.jpg',type:'jpeg',quality:76});
const struct=s=>JSON.stringify(s.pads.map(p=>[p.base,p.pil,p.top,p.sides]));
(async()=>{for(const vp of [{width:360,height:640},{width:390,height:844}]){const tag=vp.width+'-';const {page,browser,errors}=await H.open({viewport:vp,dpr:2});await H.tap(page,vp.width/2,vp.height*0.6);await sleep(300);
await page.evaluate(()=>{__qa.reset(5,'late',{noTips:true});__qa.give({box:9,blanket:9,stick:9,cap:9,pot:9,yarn:9,feather:9,fish:9,milk:9,churu:9});});await sleep(300);
const t=await page.evaluate(()=>{const i=__qa.st.pads.findIndex(p=>!p.cat&&!p.coming&&p.z<__qa.sim.zMax(__qa.st)-0.5);const t=__qa.sim.padTarget(__qa.st.pads[i]);__qa.setPos(t.x,t.z);return i});
await sleep(900);
let u=await page.evaluate(()=>__qa.ui());const sb=u.sheetRect.y+u.sheetRect.h;
const full=c=>c.y>=u.sheetRect.y&&c.y+c.h<=sb-2;
const ft=await page.evaluate(()=>{const e=document.getElementById('sheetFt');const r=e.getBoundingClientRect();return {top:Math.round(r.top),bot:Math.round(r.bottom),txt:e.textContent.slice(0,40)}});
console.log(tag,'sheet frac',(u.sheetRect.h/vp.height).toFixed(2),'cards',u.cards.length,'fully visible',u.cards.filter(full).length,'more',u.more&&1,'footer',JSON.stringify(ft));
// tap a base card that is visible, then another base: swap?
const bases=u.cards.filter(c=>c.can&&full(c)).slice(0,2);
for(const b of bases){u=await page.evaluate(()=>__qa.ui());const c=u.cards.find(x=>x.id===b.id);if(!c){console.log(tag,'card gone after tap:',b.id,'now',u.cards.map(c=>c.id+(c.can?'+':'')+(full(c)?'':'(hidden)')).join(' '));continue;}await H.tap(page,c.cx,c.cy);await sleep(400);const p=await page.evaluate(i=>{const p=__qa.st.pads[i];return [p.base,p.pil,p.top,p.sides.join('+')]},t);console.log(tag,'tap',b.id,'->',JSON.stringify(p));}
// build up: tap every can card fully visible a few times
for(let k=0;k<6;k++){u=await page.evaluate(()=>__qa.ui());const c=u.cards.find(c=>c.can&&full(c)&&!c.text.includes('♥ ')&&c.id&&c.id!=='rm');if(!c)break;await H.tap(page,c.cx,c.cy);await sleep(350);}
u=await page.evaluate(()=>__qa.ui());const p=await page.evaluate(i=>{const p=__qa.st.pads[i];return [p.base,p.pil,p.top,p.sides.join('+')]},t);
const rm=await page.evaluate(()=>{const b=document.querySelector('#sheet [data-id="rm"]');if(!b)return null;const r=b.getBoundingClientRect();return {top:Math.round(r.top),bot:Math.round(r.bottom),inView:r.bottom<=innerHeight,txt:b.textContent.slice(0,30)}});
const top=await page.evaluate(i=>__qa.padScreen(i),t);
console.log(tag,'stack',JSON.stringify(p),'rm',JSON.stringify(rm),'padScreen',JSON.stringify(top),'sheetTop',Math.round(u.sheetRect.y));
await shot(page,tag+'r01-rich-stack');
if(rm&&rm.inView){const before=await page.evaluate(i=>__qa.st.pads[i].sides.length+'|'+__qa.st.pads[i].top,t);const r=await page.evaluate(()=>{const b=document.querySelector('#sheet [data-id="rm"]').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}});await H.tap(page,r.x,r.y);await sleep(400);console.log(tag,'rm tap',before,'->',await page.evaluate(i=>__qa.st.pads[i].sides.length+'|'+__qa.st.pads[i].top,t));}
// drag from a fully visible card: walks, no build
u=await page.evaluate(()=>__qa.ui());const c0=u.cards.find(full);const s0=await page.evaluate(()=>__qa.state());const st0=struct(s0);
await H.drag(page,c0.cx,c0.cy,c0.cx,c0.cy-80,8,30,true);await sleep(900);await H.touch(page,'touchEnd');await sleep(200);const s1=await page.evaluate(()=>__qa.state());
console.log(tag,'drag from card',c0.id,'moved',Math.hypot(s1.p.x-s0.p.x,s1.p.z-s0.p.z).toFixed(2),'built',struct(s1)!==st0);
console.log(tag,'errors',errors);await browser.close();}})();
