# 손에 손잡고

세로 화면 3D 스카이다이빙. 누르면 급강하, 떼면 멈춤, 누른 채 끌면 옆으로 간다. 살살 닿으면 친구와 손을 잡는다. 규칙의 정본은 `../design.md`, 화면은 `../ui/flow.md`.

## 여는 법
`node build.js`로 `index.html`을 만들고 브라우저에서 연다. 파일 하나이고 외부 요청이 없다. `three`, `../../_common/meta.js`, `../art/skylook.js`는 사본 없이 그대로 읽어 넣는다.

| 파일 | 내용 |
|---|---|
| `parts/sim.js` | 규칙, 물리, 카메라 계산. 화면 없이 node에서도 돈다. 수치는 모두 맨 위 `CFG` |
| `parts/save.js` | 저장 내용과 망가진 저장 고치기 |
| `parts/look.js` | three.js 그리기. 모양은 `art/skylook.js` |
| `parts/ui.js`, `parts/shell.html` | 화면의 글과 버튼, 연타 보호 |
| `parts/main.js` | 입력, 화면 순서, 시계 |
| `parts/audio.js` | 소리와 진동 |

`?test=1`이면 `window.__test`가 생긴다.

## 시험 (한 번에 2분 안)
| 명령 | 하는 일 |
|---|---|
| `node test/pace.js 1 30 new` | 초보 모델의 전체 시간과 진행 공백. `good hold none creep below`도 된다. `CFG='{"J4":{"rounds":5}}'`로 다른 수치를 재 본다 |
| `node test/checks.js signs\|play\|saves` | 표시와 판정, 잡는 시간 폭, 겹침, 카메라, 망가진 저장 |
| `node test/four.js 40 hands\|grid` | 점프 4의 잇는 방식 비교 |
| `node test/choices.js 3 40 first` / `5 30` | 점프 3, 5에 정답이 하나로 굳는지 |
| `node test/variety.js shape\|kinds\|push 20` | 방식, 친구 종류, 밀어 주기의 차이 |
| `node test/touch.js play\|guard\|save` | 실제 터치, 연타, 저장 |
| `node test/screens.js [360 640]` | 모든 화면의 사진과 글 겹침 |
| `node test/stills.js 4`, `node test/feel.js` | 점프별 사진, 손맛 연속 사진 (`test/shots/`) |

## 조절한 수치
| 항목 | 설계 | 지금 | 까닭 |
|---|---|---|---|
| 점프 4 구름까지 | 2,100m | 2,500m | 전체 시간 |
| 점프 5 물결 사이 | 2초 | 14초 | 마지막 구름까지의 긴 공백을 나눔 |
| 두 구멍을 고를 때 카메라 거리 | 대형 폭 기준 | 최소 42m | 두 구멍이 함께 보이게 |
