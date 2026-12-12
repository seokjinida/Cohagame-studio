const S = require('/home/user/game-studio/games/moving-day/src/test/load-sim.js').load();
const sets = { strictNew: ['row','perfect','depart','room','house','buy','ms','find','wrap'], noFind: ['row','perfect','depart','room','house','buy','ms','wrap'], old: ['row','perfect','depart','room','house','buy'] };
const med=a=>{a=a.slice().sort((x,y)=>x-y);return (a[9]+a[10])/2};
for (const p of ['novice','slow']) for (const [n, arr] of Object.entries(sets)) { const set=new Set(arr), g=[], hmax=[0,0,0];
  for (let s=1;s<=20;s++){ let last=0,m=0,h=0; const st=S.runBot(p,s,{onStep:x=>{for(const e of x.events){ if(e.type==='newhouse')h=e.h; if(set.has(e.type)){ if(e.t-last>m)m=e.t-last; hmax[h]=Math.max(hmax[h],e.t-last); last=e.t;} }}}); g.push(Math.max(m, st.completeT-last)); }
  console.log(p, n.padEnd(9), 'max', Math.max(...g).toFixed(1), 'med', med(g).toFixed(1), '>45', g.filter(x=>x>45).length, 'perHouseMax', hmax.map(x=>x.toFixed(0)).join('/')); }
