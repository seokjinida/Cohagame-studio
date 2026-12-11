const S = require(process.argv[2]).load();
const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
function run(label, seeds, prof) {
  const rs = seeds.map(s => S.runBot(prof, 1800, { seed: s }));
  const T = rs.map(r => r.done ? r.doneT / 60 : 99), G = rs.map(r => r.maxGap);
  const st = [0, 1, 2].map(k => rs.filter(r => r.storms[k] === true).length + '/' + rs.filter(r => r.storms.length > k).length);
  console.log(label, 'done', rs.filter(r => r.done).length + '/' + rs.length, 'medT', med(T).toFixed(2), 'maxT', Math.max(...T).toFixed(2), 'gap max', Math.max(...G).toFixed(1), 'gap>45', G.filter(g => g > 45).length, 'gap>40', G.filter(g => g > 40).length, 'storms', st.join(' '), 'freezes', med(rs.map(r=>r.stats.freezes||r.stats.faints||0)));
}
const seeds = Array.from({ length: 60 }, (_, i) => i + 21);
run('novice s21-80', seeds, 'novice');
const P = S.PROFILES;
P.slow = Object.assign({}, P.novice, { think: 1.0, noiseDeg: 22, mag: 0.75, pauseEvery: 15, pauseLen: [1.5, 4] });
run('slow-novice s1-20', Array.from({ length: 20 }, (_, i) => i + 1), 'slow');
const one = S.runBot('novice', 1500, { seed: 1 }); console.log('stats keys', Object.keys(one.stats).join(','), Object.keys(one).join(','));
