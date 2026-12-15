const S=require(require('path').resolve(__dirname,'../src/test/load-sim.js')).load();
const pol=['mCotton','mJelly','mJam','mCaramel','mRock','mOpal'];
const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
let tot=[],pc=[],ng=[],maxg=[],coreGapMax=[],polFirst5=[];
for(let s=1;s<=20;s++){const st=S.runBot('novice',s);const b=st.stats.buys;tot.push(b.length);const p=b.filter(x=>pol.includes(x.id));pc.push(p.length);
 const core=b.filter(x=>!pol.includes(x.id)).map(x=>x.t);let g=0,prev=0;for(const t of core){g=Math.max(g,t-prev);prev=t;}coreGapMax.push(g);
 const a=st.stats.affords.map(x=>x.t??x);let mg=0;prev=0;for(const t of a){mg=Math.max(mg,t-prev);prev=t;}maxg.push(mg);
 polFirst5.push(b.filter(x=>x.t<300&&pol.includes(x.id)).length+'/'+b.filter(x=>x.t<300).length);
 if(s==1)console.log('end',st.t.toFixed(0),'buys',b.map(x=>x.id[0]+x.id.slice(1,4)+'@'+x.t.toFixed(0)).join(' '));}
console.log('novice buys med',med(tot),'polish med',med(pc),'core-only max gap med',med(coreGapMax).toFixed(0),'max',Math.max(...coreGapMax).toFixed(0),'afford maxgap med',med(maxg).toFixed(0),'first5min polish/all',polFirst5.slice(0,6).join(' '));
