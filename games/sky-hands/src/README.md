# 손에 손잡고: 점프 1, 3, 5 시제품

빈 하늘에서 거리와 높이가 읽히는지, 속도를 맞춰 손을 잡는 맛이 있는지 확인하는 시제품이다. 그림은 임시다.

## 여는 법
- `node build.js`로 `index.html`을 만들고 브라우저(세로 화면)에서 연다. 파일 하나이고 외부 요청이 없다.
- 누르면 내려가고, 떼면 펴서 느려지고, 누른 채 끌면 그쪽으로 간다.
- 왼쪽 위 **시험** 버튼: 카메라 3종, 기둥·그림자 / 고리 / 몸짓·원 / 바람·구름 켜고 끄기, 기둥 자르기, 30명 대형, 다음 배치.
- 주소로도 정한다: `?cam=A|B|C&seed=3&off=column,hoop,sign,wind&crowd=30`
- 점프: `?jump=1|3|5`. 점프 3은 `&v=fixed`(구멍 모양이 정해짐, 기본) 또는 `v=design`(설계대로 내 모양으로 뚫림). 점프 5는 `&v=design` 또는 `v=hot`(번개가 잦고 바깥 친구를 노림). 붙을 자리 표시는 `&ghost=group|me`, 끄기는 `off=ghost`, 걸릴 친구 표시 끄기는 `off=snag`
  - A 위에서 내려다보기(design.md의 카메라), B 나와 대상을 함께 담기, C 친구가 아래면 A, 위면 B(기본)

## 구조
| 파일 | 내용 |
|---|---|
| `parts/sim.js` | 규칙, 물리, 잡기, 승패, 카메라 계산. 화면 없이 node에서도 돈다. 게임 수치는 모두 맨 위 `CFG` |
| `parts/look.js` | three.js 그리기. 모양 수치는 `LOOK`. 사람은 `makePerson`을 바꾸면 교체된다 |
| `parts/audio.js`, `parts/main.js`, `parts/shell.html` | 소리, 터치와 진행, 화면 틀 |
| `parts/three.iife.min.js` | three.js r170 (MIT) |

## 시험
| 명령 | 하는 일 |
|---|---|
| `node test/run.js 120 cams C` | 화면만 보는 봇으로 거리감 장치 조합 비교(A, B, C 따로) |
| `node test/run.js 120 player` / `60 lazy` | 처음 하는 사람 / 꼼수 |
| `node test/jumps.js 3 60 fixed` (또는 `design`) | 구름 산: 고르는 방식별 성공률, 잃은 친구, 모양에 따라 길이 달라지는 비율 |
| `node test/jumps.js 5 30 a` (또는 `b`, `a-hot`, `b-hot`) | 번개 구름: 순서·붙이는 면·번개 피하기별 결과 |
| `node test/shots35.js OUT 3 fixed 2` | 점프 3, 5를 실제 터치로 하며 사진 |
| `node test/checks.js` | design.md "시제품에서 먼저 확인할 것"의 수치와 친구 몸짓의 정직함 |
| `node test/shots.js OUT C` | 실제 터치로 첫 점프를 하며 사진 |
| `node test/stills.js OUT A on` | 거리 읽기 시험용 정지 화면 12장과 정답 |
| `node test/crowd.js OUT` | 30명 대형의 계산 시간과 그리기 횟수 |
