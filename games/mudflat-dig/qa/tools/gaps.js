process.env.VERBOSE='1';
const H=require('path').resolve(__dirname,'../../src/test')+'/';
const { runHuman } = require(H+'human.js');
function gaps(log, end, excl){ const m=[0]; for(const l of log){const [t,...w]=l.split(' '); if(!excl.some(x=>w[0]===x)) m.push(+t);} m.push(end); m.sort((a,b)=>a-b); let g=0; for(let i=1;i<m.length;i++) g=Math.max(g,m[i]-m[i-1]); return g;}
for (const first of [1,21,41,61]) {
  const rows=[]; for(let s=first;s<first+20;s++) rows.push(runHuman(s));
  const mins=rows.map(r=>r.min).sort((a,b)=>a-b); const med=(mins[9]+mins[10])/2;
  const end=r=>r.min*60-8;
  const g0=rows.map(r=>r.gap), gNoOrd=rows.map(r=>gaps(r.log,end(r),['order'])), gCore=rows.map(r=>gaps(r.log,end(r),['order','afford','met']));
  const c=(a,n)=>a.filter(x=>x<=n).length;
  console.log(`seeds ${first}-${first+19}: median ${med.toFixed(2)} (${mins[0]}-${mins[19]}), done ${rows.filter(r=>r.done).length}; gap<=45 all ${c(g0,45)}/20 (worst ${Math.max(...g0).toFixed(0)}); w/o orders ${c(gNoOrd,45)}/20 worst ${Math.max(...gNoOrd).toFixed(0)}; buys/new/reveal only <=45 ${c(gCore,45)}/20 <=60 ${c(gCore,60)}/20 worst ${Math.max(...gCore).toFixed(0)}; orders/game med ${rows.map(r=>r.orders).sort((a,b)=>a-b)[10]}`);
}
const r=runHuman(1); console.log(r.log.slice(0,25).join(' | '));
