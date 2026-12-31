/* 초보 모델(src/test/players.js)에서 점선 자리가 뜬 뒤의 행동만 design.md의 표(읽기 1.5초, 돌리기 1.2초, 밀기 1.8초, 스미기 1.6초)에 맞춘다. 시간 값은 하나도 바꾸지 않는다.
 * 원래 모델은 점선이 떠도 눈썰미로 훑던 자리를 다 훑고 나서야(19~30초) 점선을 봤다. 여기서는 하던 동작 하나만 끝내고 읽기를 시작한다.
 * 고칠 줄이 원본에 정확히 한 번 있지 않으면 멈춘다. BLEND_MODEL=old면 원래 모델 */
const fs = require('fs'), path = require('path'), Module = require('module'), UP = 'g.help && !st.blindHelp';
const EDITS = [
  // 훑기: 지금 보는 곳까지만 보고 멈춘다
  ['for (const p of l) { plan.splice(', `for (const p of l) { if (${UP}) break; plan.splice(`],
  // 이유 읽기, 돌리기 다음에 다른 동작을 잇지 않는다
  ["if (cur) tried.push(cur); cur = null; } }\n", `if (cur) tried.push(cur); cur = null; } if (${UP}) continue; }\n`],
  ['if (z !== g.pose) { if (!w(1.6, .2)) continue; turn(st); } if (!w(2.2, .2)) continue;', `if (z !== g.pose) { if (!w(1.6, .2)) continue; turn(st); if (${UP}) continue; } if (!w(2.2, .2)) continue;`],
  ['if (p.pose !== g.pose) { if (!w(1.6, .2)) return; turn(st); }', `if (p.pose !== g.pose) { if (!w(1.6, .2)) return; turn(st); if (${UP}) return; }`],
  ['aim(p, .025);\n      if (ok(st)) continue;', `aim(p, .025);\n      if (ok(st) || ${UP}) continue;`],
  // 점선까지 정확히 3px 남으면 게임은 아직 "점선 자리로 밀어요"라고 한다. 모델도 그때는 민다
  ['Math.hypot(g.pos.x - g.help.x, g.pos.y - g.help.y) > 3)', 'Math.hypot(g.pos.x - g.help.x, g.pos.y - g.help.y) >= 3)']
];
module.exports = SRC => { const file = path.resolve(SRC, 'test/players.js'); if (process.env.BLEND_MODEL === 'old') return require(file); let s = fs.readFileSync(file, 'utf8'); for (const [a, b] of EDITS) { if (s.split(a).length !== 2) throw new Error('모델의 고칠 줄을 찾지 못함: ' + a); s = s.replace(a, () => b); } const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file)); m._compile(s, file); return m.exports; };
