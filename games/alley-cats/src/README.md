# 골목 냥아지트 — 코드 안내

한 파일 게임: `index.html` (three.js 0.170.0, jsDelivr importmap). 빌드 단계 없음. 브라우저로 열면 된다.

## 구조 (index.html 안의 스크립트 3개)
| 블록 | 내용 |
|---|---|
| `<script id="gm-meta">` | `games/_common/meta.js`를 바이트 그대로 넣은 GameMeta (저장, 토스트, 소리 토글) |
| `<script id="ac-sim">` | 순수 시뮬레이션 `window.ACSim` (DOM·three 없음, Node에서도 돈다). 모든 수치는 맨 앞 `CFG` |
| `<script type="module" id="ac-game">` | 렌더링(three.js), 입력(떠다니는 조이스틱, 카드 탭), UI, 소리(WebAudio 합성), 저장, `window.__qa` |

시뮬레이션 핵심 함수: `create(seed, {save})`, `step(st, dt)`, `setStick`, `craft(st, pad, furn)`, `removeTop`, `info(stack)`(특성·높이·흔들림), `judge(cat, info)`, `whoComes`, `hint`(카드 배지: 첫 고양이 전·실패 뒤에만 화면에 보임), `putOff`, `goal`(목표 줄), `toSave/applySave`. 이벤트는 `st.events`에 쌓이고 화면 쪽 `handleEvents()`가 효과·소리·저장으로 바꾼다.

봇: `makeBot('smart'|'random')` + `botStep`, `runBot(profile, seed, maxT)`. 사람형 봇은 `test/human.js`.

## 조작
- 화면 어디든 누른 채 끌기 = 걷기(떠다니는 조이스틱). 손을 떼면 멈춘다.
- 물건 위를 지나가면 줍는다.
- 아지트 자리에 멈추면 작업 시트가 올라오고 카메라가 그 탑을 시트 위로 비춘다. 카드(재료·특성 +n·높이)를 제자리에서 탭하면 만들어서 쌓는다. 시트 맨 아래에 고정된 "맨 위 내리기"로 되돌린다.
- 고양이가 오고 있으면 살짝 비켜 준다.

## 테스트 (`src/`에서 실행)
라이브러리: `LIBS=<node_modules>` (three, playwright). 기본값은 세션 스크래치의 `libs/node_modules`. Playwright 전용 Chromium이 없으면 `/usr/bin/google-chrome` 등을 쓰고, `CHROME=<경로>`로 바꿀 수 있다.

| 파일 | 내용 | 시간 |
|---|---|---|
| `test/sim.test.js [--quick]` | 규칙(R1–R14: R13 오는 중 새로고침, R14 보물 더미), 메타 블록 동일성, smart vs random(P1), 사람형 봇 4묶음(P2), 첫 고양이(P3) | 전체 약 10분, quick 1분 |
| `test/human.js [n] ` | 사람형 초보 봇(D-013). `FIRST=21` 등으로 시드 묶음, `TRACE=1`/`VERBOSE=1` | 20시드 약 2분 |
| `test/gaps.js` | 묶음별 의미 있는 단계 간격 보고(종류별 제외 비교) | 약 8분 |
| `../qa/tools/gaps.js` (QA 소유, 저장소 루트에서) | 엄격 간격(고양이·새 가구·대문·보물·대장 조건) 6묶음 1–120 | 약 15초 |
| `test/e2e.js [dir]` | 390x844 터치폰(CDP 실제 터치): 조이스틱, 줍기, 시트, 카드, 흔들림, 내리기, 고양이 도착, 저장·새로고침, 카드·시트에서 시작한 끌기로 걷기(E9), 오는 중 새로고침(E16), 물건을 다 찾은 시트의 내리기·더 보기·탑 위치(E17), 360x640 카드 4장 이상(E18), 가로 화면, 끝까지, 콘솔 오류, CDN 차단 | 약 2분 |
| `test/touch.js [dir] [cats]` | 실제 터치만으로 고양이 3마리와 대문 열기, 멈춤 구간, 반응 시간 | 약 1–2분 |
| `test/art-shots.js <prefix>` | 고정 시점 스크린샷 → `art/shots/` (`AC_SRC=<다른 빌드>`) | 약 1분 |

`load-sim.js`는 index.html에서 `gm-meta`, `ac-sim` 블록을 꺼내 Node vm에서 돌린다. `AC_SIM_JS=<파일>`이면 그 파일을 시뮬레이션으로 쓴다(수치 실험용).

## 반응 시간 기록 (D-009)
`__qa.feel()`의 각 항목: `lat` = 입력 처리 시작 → 화면 변화·소리·진동 적용(게임 자체 지연), `q` = 입력 이벤트 → 처리 시작(브라우저 대기열), `frameLat` = 처리 → 다음 프레임. SwiftShader(소프트웨어 GPU)에서는 `q`가 250–350ms로 크게 나온다. 이것은 테스트 환경의 프레임 속도(13–20fps) 때문이며 실제 기기 값이 아니다.

## QA 훅 (`window.__qa`)
`reset(seed, preset, {noTips, live})` (preset: `mid`, `late`, `rich`), `state()`, `ui()`, `items()`, `screenOf(x,z)`, `tick(n)`, `runBot/stopBot`, `give`, `setPos`, `setTimeScale`, `live`, `feel/clearFeel`, `cam([px,py,pz,lx,ly,lz])`, `camInfo()`, `padScreen(i)`(아지트 바닥·꼭대기의 화면 좌표), `lineup(ids,z)`, `quality({shadows,dpr})`, `save()`.
