const S = require(process.argv[2]).load(); const med=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]};
for (const [lab,prof,seeds] of [['novice s21-60','novice',40],['slow s1-20','slow',20]]) {
 const base = lab.startsWith('novice')?21:1; const rs=[...Array(seeds)].map((_,i)=>S.runBot(prof,1800,{seed:base+i}));
 const G=rs.map(r=>r.maxGap), T=rs.map(r=>r.done?r.doneT/60:99);
 const lt = rs[0].levelT; const ints = lt? lt.slice(1).map((t,i)=>t-lt[i]) : [];
 console.log(lab,'done',rs.filter(r=>r.done).length,'medT',med(T).toFixed(2),'gapMax',Math.max(...G).toFixed(1),'>45',G.filter(g=>g>45).length,'storms',[0,1,2].map(k=>rs.filter(r=>r.storms[k]===true).length+'/'+rs.length).join(' '),'fireOuts med',med(rs.map(r=>r.stats.fireOuts)),'lvl interval med/max',ints.length?med(ints).toFixed(1)+'/'+Math.max(...ints).toFixed(1):'-');
}
