# 감쪽같이 — 코드 안내 (회색 상자)

`index.html` 하나로 실행된다(three.js r170 포함, 외부 요청 없음). 브라우저로 열면 된다. K1 → L1 → L2 → L4 → C1 → C5 → S1 → S5 여덟 자리를 차례로 한다. 방 보기, 나머지 자리, 선물, 사진첩, 아트는 없다.

## 구조
`parts/`를 고친 뒤 `node build.js`로 `index.html`을 만든다. `index.html`은 직접 고치지 않는다.
| 파일 | 내용 |
|---|---|
| `parts/sim.js` | 규칙 계산: `CFG`(수치 한곳), OKLab, 몸 모양과 마스크, 색 집기, 안 보임 %, 두 자세(서기·눕기), 간식에서 갈 수 있는 범위, 자석, 맞는 자리 찾기(`makeSolver`), 들킨 이유(`explain`). DOM 없음 |
| `parts/spots.js` | 숨을 곳 데이터(단위 H, design.md의 표와 같은 좌표): 간식, 시작 자리, 답(테스트용), 색 면 `faces`, 소품 `props`, 바닥 그림자 `blobs`. 아트는 이 셋을 바꾼다. 색 면 위 장식은 색 거리 3 안에서만 |
| `parts/game.js` | 진행: 단계, 발소리, 안내, 조각. 시간은 `tick(dt)`로만 흐른다 |
| `parts/audio.js` | WebAudio 합성음 |
| `parts/main.js` | three.js 렌더, 배경 읽기, 입력, 손맛 연출, `window.__test`(`?test=1`일 때만) |
| `parts/shell.html` | 화면 요소와 CSS |
| `parts/three.iife.min.js` | three.module.min.js(MIT)의 export만 `window.THREE`로 바꾼 것 |
| `../../_common/meta.js` | 빌드할 때 바이트 그대로 들어간다 |

## 테스트
임시 파일은 `BLEND_TMP`(기본: OS 임시 폴더)에 둔다. `bake.js`를 먼저 한 번 돌린다.
| 명령 | 내용 |
|---|---|
| `node test/bake.js` | 실제 화면에서 자리별 배경 배열 저장 (390, 360) |
| `node test/validate.js` | 배경 제작 규칙 8가지 |
| `node test/meter.js` | 막대와 화면 읽기 비교(배율 1, 2, 3), 읽기 횟수, 첫 반응 시간 |
| `node test/reasons.js` | 들킨 이유가 사실인지, 안내만 따라 해도 90%에 닿는지 (자리마다 틀린 상태 150개) |
| `node test/bots.js [시드 수]` | 초보와 비교 봇의 첫 눈길. `CLOCK=30`으로 발소리 시간을 바꿔 볼 수 있다. 봇은 `test/players.js` |
| `node test/pace.js [판 수]` | 초보 모델이 실제 페이지 안에서 여덟 자리를 한다. 자리별 시간, 통과한 뒤와 들킨 뒤의 공백 |
| `node test/touch.js` | 실제 터치로 여덟 자리와 잘못 누른 입력 (390x844, 360x640) |
| `node test/shots.js` | `test/shots/` 상태별 화면, `test/shots/sort/` 막대 80·87·90·97% 분류용 40장과 정답 `key.json` |
