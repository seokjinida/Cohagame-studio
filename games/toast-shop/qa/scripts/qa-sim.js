const S = require('/home/user/game-studio/games/toast-shop/src/test/load-sim.js').load();
const T = S.TUNE, seeds = Array.from({length:20},(_, i)=>i+1);
const sum = (a)=>a.reduce((x,y)=>x+y,0);
function preset(day){ return Object.assign({griddle:0,butter:0,radio:0,menu:0}, T.presets[day]); }
function agg(profile){ let net=0, served=0, tips=0, waste=0, made=0;
  for (const sd of seeds) for (let d=2; d<=5; d++){ const upg=preset(d); const met=S.metBefore(d, upg.menu);
    const s=S.runDay(profile, sd*1000+d, {day:d, upg, met}); net+=s.net; served+=s.served; tips+=(s.tips||0)+(s.bonus||0); waste+=s.wasteN||0; made+=(s.made||s.served+(s.wasteN||0)); }
  return {net, served, tips, waste, made}; }
const r=agg('reading'), m=agg('memorizer'), sp=agg('spam'), bl=agg('blind');
console.log('keys', Object.keys(S.runDay('reading',1,{day:2,upg:preset(2),met:[0]})).join(','));
console.log(JSON.stringify({mem_ratio:(m.net/r.net).toFixed(3), mem_served:(m.served/r.served).toFixed(3), mem_tips:(m.tips/r.tips).toFixed(3), spam_ratio:(sp.net/r.net).toFixed(3), spam_waste:(sp.waste/sp.made).toFixed(3), blind_ratio:(bl.net/r.net).toFixed(3)}));
// novice campaign + memory load timeline + shop affordability
const mins=[], intro={}, buysPerShop=[]; let noBuyShops=0, shops=0, maxGap=0, gapInfo=null;
for (const sd of seeds){ const c=S.runCampaign('novice', sd); mins.push(c.minutes); }
// replicate campaign for timeline
for (const sd of seeds){
  const upg={griddle:0,butter:0,radio:0,menu:0}; let coins=0, day=1, met=[], att=0; const R=S.rng(sd*13+5), memo={};
  const remember=ri=>{ if(!(ri in memo)) memo[ri]=R()<S.PROFILES.novice.memory; return memo[ri]; };
  const line=[];
  while(day<=5 && att<40){ att++;
    // own day loop with idle gap measurement
    const st=S.create(sd*100+att,{day,upg,met,tutorial:day===1&&att===1,remember}), bot=S.makeBot(st,'novice',{remember});
    let last=0, g=0; while(st.phase==='play'&&g++<60*400){ S.botStep(bot,st); S.step(st);
      const busy = st.street.length||st.queue.length||st.spots.some(Boolean);
      if (busy) last=st.t; else if (st.t-last>maxGap && st.dayT < T.dayLen-5){ maxGap=st.t-last; gapInfo={sd,day,at:st.dayT}; } }
    const s=st.stats; const newMet=st.met.filter(x=>!met.includes(x)); met=st.met.slice(); coins=Math.max(0,coins+(s.sales+s.tips+s.bonus-s.cost));
    line.push(`D${day}${s.sales+s.tips+s.bonus-s.cost>=T.days[day-1].target?'':'x'}[m${upg.menu}]+${newMet.length}=${met.length}`);
    if (s.sales+s.tips+s.bonus-s.cost>=T.days[day-1].target){ day++; } 
    if (day<=5){ shops++; let b=0; for(let k=0;k<8;k++){ const id=T.shopOrder.find(id=>S.UP.canBuy(id,upg[id],coins)); if(!id)break; S.UP.buy(upg,id,{spend:n=>{coins-=n;return true;}}); b++; } if(!b) noBuyShops++; buysPerShop.push(b); }
  }
  intro[sd]=line.join(' ');
}
mins.sort((a,b)=>a-b);
console.log('novice minutes median', ((mins[9]+mins[10])/2).toFixed(2), 'min', mins[0].toFixed(2), 'max', mins[19].toFixed(2));
console.log('shops', shops, 'shops with no buy', noBuyShops, 'maxIdleGap(no customer visible) s', maxGap.toFixed(1), JSON.stringify(gapInfo));
for (const k in intro) console.log('seed', k, intro[k]);
