const S = require(process.argv[2]).load();
const st = S.create(1); S.applyPreset(st, 'lv1');
const lvl = st.level;
// thawed rocks & their distance from fire
const rs = st.rocks.map((r,i)=>({i,x:+r.x.toFixed(1),z:+r.z.toFixed(1),d:+Math.hypot(r.x,r.z).toFixed(1),th:S.thawed(st,r.x,r.z)})).filter(r=>r.th);
console.log('level', lvl, 'thawed rocks', JSON.stringify(rs));
const r = st.rocks[rs[0].i];
st.p.x = r.x + 1.0; st.p.z = r.z; st.p.stack = [];
let t=0; while (t < 15) { S.step(st, {x:0,z:0}, 1/60); t+=1/60; if (!r.alive) { r.alive = true; r.logs = 4; } }
console.log('after 15s next to rock: stack', st.p.stack.join(','), 'cap', S.cap(st));
// visible pads needing stone?
const vis = S.CFG.pads.map((d,i)=>i).filter(i=>S.padVisible(st,i));
console.log('visible pads', vis.map(i=>S.CFG.pads[i].id+':'+JSON.stringify(S.padNeed(st,i))).join(' '));
// walk to fire and stand 5s
st.p.x=0; st.p.z=1.5; const h0=st.heat; for(let k=0;k<300;k++) S.step(st,{x:0,z:0},1/60);
console.log('fed at fire? heat', h0, '->', st.heat, 'stack', st.p.stack.length);
// try chopping a tree
const tr = st.trees.find(t=>t.alive && S.thawed(st,t.x,t.z)); st.p.x=tr.x+1.0; st.p.z=tr.z; for(let k=0;k<300;k++) S.step(st,{x:0,z:0},1/60);
console.log('at tree 5s: stack', st.p.stack.length, 'logs', S.count(st.p.stack,'log'));
