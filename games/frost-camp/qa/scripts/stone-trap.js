// B-01 re-check: stand next to the first thawed rock, then try to chop and feed.
const S = require(process.argv[2]).load();
const st = S.create(1); S.applyPreset(st, 'lv1');
const lg = () => S.count(st.p.stack, 'log'), sn = () => st.p.stack.length - lg();
let ri = st.rocks.findIndex(r => S.thawed(st, r.x, r.z));
while (ri < 0) { S.levelUp(st); ri = st.rocks.findIndex(r => S.thawed(st, r.x, r.z)); }
const r = st.rocks[ri]; console.log('level', st.level, 'rock', r.x.toFixed(1), r.z.toFixed(1));
st.p.x = r.x + 1.0; st.p.z = r.z; st.p.stack = [];
for (let t = 0; t < 40; t += 1 / 60) { S.step(st, { x: 0, z: 0 }, 1 / 60); if (!r.alive) { r.alive = true; r.logs = 4; } }
console.log('stones', sn(), 'logs', lg(), 'log cap', S.cap(st));
const tr = st.trees.find(t => t.alive && S.thawed(st, t.x, t.z)); st.p.x = tr.x + 1.0; st.p.z = tr.z;
for (let k = 0; k < 600; k++) S.step(st, { x: 0, z: 0 }, 1 / 60);
console.log('after 10s at tree: logs', lg(), 'stones', sn());
st.p.x = 0; st.p.z = 1.5; const h = st.level * 1000 + st.heat; for (let k = 0; k < 300; k++) S.step(st, { x: 0, z: 0 }, 1 / 60);
console.log('fed at fire:', (st.level * 1000 + st.heat) - h > 0, 'logs left', lg(), 'stones kept', sn());
