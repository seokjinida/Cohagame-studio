const S = require('/home/user/game-studio/games/moving-day/src/test/load-sim.js').load();
const STRICT = new Set(['row','perfect','depart','room','house','buy']);
const agg = [[],[],[]];
for (let s=1;s<=20;s++){ let h=0,last=0,g=[0,0,0],tr=[0,0,0],buy=[0,0,0],ev=[0,0,0],rows=[0,0,0];
 const st=S.runBot('novice',s,{onStep:x=>{for(const e of x.events){ if(e.type==='newhouse'){h=e.h;} if(STRICT.has(e.type)){g[h]=Math.max(g[h],e.t-last);last=e.t;ev[h]++;} if(e.type==='depart')tr[h]++; if(e.type==='buy')buy[h]++; if(e.type==='row')rows[h]++; }}});
 const ht=st.stats.houseT; for(let i=0;i<3;i++) agg[i].push({g:g[i],tr:tr[i],buy:buy[i],ev:ev[i],rows:rows[i]}); if(s===1) console.log('houseT', JSON.stringify(ht)); }
const med=a=>{a=a.slice().sort((x,y)=>x-y);return (a[9]+a[10])/2};
for(let i=0;i<3;i++) console.log('house',i+1,'strictGap med',med(agg[i].map(x=>x.g)).toFixed(1),'max',Math.max(...agg[i].map(x=>x.g)).toFixed(1),'trips',med(agg[i].map(x=>x.tr)),'buys',med(agg[i].map(x=>x.buy)),'rows',med(agg[i].map(x=>x.rows)),'strictEvents',med(agg[i].map(x=>x.ev)));
