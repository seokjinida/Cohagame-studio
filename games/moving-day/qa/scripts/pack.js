// QA: packing-choice comparison incl. a stronger local greedy (contact + combo coins - 3*trapped holes)
const S = require('/home/user/game-studio/games/moving-day/src/test/load-sim.js').load();
const STRICT = new Set(['row','perfect','depart','room','house','buy','ms','find','wrap']);
function rng(seed){let s=(seed>>>0)||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const strategies = {
  local: st => { let b=null; for (const q of S.allPl(st)) if(!b||q.score>b.score) b=q; return b; },
  // local2: local + also avoid making columns whose remaining depth can't host the next item (cheap 1-step: max over next item)
  local2: st => { const all=S.allPl(st), nx=S.queue(st)[0]; let b=null,bv=-1e9;
    for (const q of all){ let v=q.score; if(nx!=null){ const g=st.truck.grid.slice(); for(const k of q.idx) g[k]=1; const tr={cols:st.truck.cols,rows:st.truck.rows,grid:g,placed:[],ver:-1};
        const save=st.truck; st.truck=Object.assign({},save,tr); const ps=S.placements(st, st.items[nx].type); st.truck=save; v += ps.length? Math.max(...ps.map(p=>p.score)) : -40; }
      if(v>bv){bv=v;b=q;} } return b; },
};
function run(profile, seed, custom) {
  const st = S.create(seed, 0), b = S.botInit(st, profile, seed), R = rng(seed*31+7);
  let tapAt=-1, plan=null, last=0, gS=0, ev={};
  while (st.t < 1800) {
    let inp;
    if (custom && st.loading && st.cine<=0) { inp={};
      if (tapAt<0) tapAt=st.t+0.8+R()*0.6;
      if (st.t>=tapAt){ if(!plan||plan.id!==st.curItem||plan.ver!==st.truck.ver){ const q=strategies[custom](st); plan=q&&{q,id:st.curItem,ver:st.truck.ver}; }
        if(plan&&plan.q.rot!==st.rot){inp.rotate=true;tapAt=st.t+0.35;} else {tapAt=-1; if(plan) inp.pl={rot:plan.q.rot,col:plan.q.col}; plan=null;} }
    } else inp = S.botInput(st, b);
    S.step(st, inp, 1/30);
    for (const e of st.events){ ev[e.type]=(ev[e.type]||0)+1; if(STRICT.has(e.type)){ gS=Math.max(gS,e.t-last); last=e.t; } }
    st.events.length=0; if (st.complete && st.cine<=0) break;
  }
  return { earned: st.stats.pay+st.stats.bonus, t: st.completeT/60, trips: st.stats.trips, combo: st.stats.combo||0, perfect: st.stats.perfect, gS: Math.max(gS, st.completeT-last), ev };
}
const med=a=>{a=a.slice().sort((x,y)=>x-y);return (a[9]+a[10])/2};
const rows = [['look','look'],['local2',null,'local2'],['local',null,'local'],['greedy','greedy'],['novice','novice'],['slow','slow'],['random','random']];
const res={};
for (const [name, prof, custom] of rows){ const r=[]; for(let s=1;s<=20;s++) r.push(run(prof||'greedy', s, custom)); res[name]=r;
  console.log(name.padEnd(7),'earned',med(r.map(x=>x.earned)),'time',med(r.map(x=>x.t)).toFixed(2),'trips',med(r.map(x=>x.trips)),'combo',med(r.map(x=>x.combo)),'perfect',med(r.map(x=>x.perfect)),'| strictGap max',Math.max(...r.map(x=>x.gS)).toFixed(1),'med',med(r.map(x=>x.gS)).toFixed(1),'>45',r.filter(x=>x.gS>45).length); }
const m=n=>med(res[n].map(x=>x.earned));
console.log('look/local', (m('look')/m('local')).toFixed(3), 'look/local2', (m('look')/m('local2')).toFixed(3), 'look/greedy', (m('look')/m('greedy')).toFixed(3), 'local/random', (m('local')/m('random')).toFixed(3));
const e=res.novice[0].ev; console.log('novice seed1 events', JSON.stringify({ms:e.ms,find:e.find,wrap:e.wrap,row:e.row,depart:e.depart,room:e.room,buy:e.buy}));
