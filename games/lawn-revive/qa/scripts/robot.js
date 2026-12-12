const {load}=require('/home/user/game-studio/games/lawn-revive/src/test/load-sim.js'); const S=load();
for(const prof of ['novice','slow']){ const rows=[];
for(let seed=1;seed<=20;seed++){ let robotT=null; let zoneDoneT=[]; const st=S.runBot(prof,seed,{seconds:1500,onStep:s=>{ if(robotT===null&&s.robots.length) robotT=s.t; s.zones.forEach((z,k)=>{ if(z.done&&zoneDoneT[k]==null) zoneDoneT[k]=s.t; }); }});
 rows.push({t:(st.completeT||st.t)/60, robotShare:st.stats.robotCells/st.stats.cells, robotAt:robotT, trips:st.stats.trips, up:JSON.stringify(st.up), zones:zoneDoneT.map(v=>(v/60).toFixed(1)).join('/'), finds:st.stats.finds}); }
const avg=k=>rows.reduce((a,r)=>a+r[k],0)/rows.length; const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
console.log(prof,'median min',med(rows.map(r=>r.t)).toFixed(2),'robotShare avg',(avg('robotShare')*100).toFixed(1)+'%','max',(Math.max(...rows.map(r=>r.robotShare))*100).toFixed(1)+'%','robot bought at(s) median',med(rows.map(r=>r.robotAt||9999)).toFixed(0),'trips avg',avg('trips').toFixed(0));
console.log(' sample',JSON.stringify(rows[0]));}
