# 골목 냥아지트 2 — 코드 안내

한 파일 게임: `index.html` (three.js 0.170.0, jsDelivr importmap). 빌드 단계 없이 브라우저로 열면 된다. 1편(`games/alley-cats`)의 코드를 복사해 고쳤고, 1편은 건드리지 않는다.

## 구조 (index.html 안의 스크립트 3개)
| 블록 | 내용 |
|---|---|
| `<script id="gm-meta">` | `games/_common/meta.js`를 바이트 그대로 넣은 GameMeta (저장, 토스트, 소리 토글) |
| `<script id="ac2-sim">` | 순수 시뮬레이션 `window.AC2Sim` (DOM·three 없음, Node에서도 돈다). 모든 수치는 맨 앞 `CFG` |
| `<script type="module" id="ac2-game">` | 렌더링(three.js, 블룸, 화질 단계), 입력(떠다니는 조이스틱, 카드 탭, 꾹 눌러 쓰다듬기, 놀이), UI, 소리(WebAudio 합성), 저장, `window.__qa` |

시뮬레이션 핵심:
- 조립: `place(st, pad, piece)`, `take`, `slotState`, `info(pad)`(특성·높이·흔들림), `judgeAsm`, `judgePlace`(장소·이웃).
- 취향: `typesOf(cat)`, `waitsFor`, `craftAt(st, spot, craft)`, `startPlay/playInput/stopPlay`, `giveSnack`.
- 일꾼: `assign/unassign`, `workerSlot`, `workEvery`(애정 반영), `pet(st, cat, sec)`.
- 목표: `goal`, `goalList`, `planPad`(필요한 조립·빼기 계획), `nextStep`, `hintOn`(첫 고양이, 실패, 25초 머뭇거림).
- 저장: `toSave/applySave`. 이벤트는 `st.events`에 쌓이고 화면 쪽 `handleEvents()`가 효과·소리·저장으로 바꾼다.
- 봇: `makeBot('smart'|'random')`, `botStep`, `runBot(profile, seed, maxT)`, `smartTarget`. 사람형 초보 봇은 `test/human.js`.

## 조작
- 화면 어디든 누른 채 끌기 = 걷기(떠다니는 조이스틱). 손을 떼면 멈춘다. 물건 위를 지나가면 줍는다.
- 아지트 자리, 작업대·간식 테이블, 숨은 고양이 앞에 멈추면 시트가 올라온다. 아지트 시트는 칸 탭(바닥·기둥·꼭대기·옆)으로 한 칸의 카드만 보여 준다(처음에는 할 일이 있는 칸이 골라져 있다). 카드를 제자리에서 탭하면 조립·제작·간식·놀이. 카드에서 시작해도 12 px 넘게 끌면 걷기다.
- 이사 온 고양이 집 시트의 "쓰다듬기"를 꾹 누르고 있으면 쓰다듬는다(골골·하트·진동).
- HUD의 일꾼 버튼으로 어디서나 일꾼 시트. 칸을 고르고 고양이를 누른다. 고양이 목록은 손가락으로 위아래 스크롤된다(이 시트에서만).
- 놀이: 낚싯대는 좌우로 흔들고, 방울 공은 위로 튕긴다.

## 테스트 (`src/`에서 실행)
라이브러리: `LIBS=<node_modules>` (playwright). Chromium은 Playwright 전용 → `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` → 시스템 Chrome 순서로 찾고, `CHROME=<경로>`로 바꿀 수 있다.

| 파일 | 내용 | 시간 |
|---|---|---|
| `test/sim.test.js [--quick]` | 규칙(M0 메타 동일, R 조립, T 취향 종류, W 일꾼, G 목표·힌트), smart vs random(P1), 사람형 봇 6묶음(P2), 첫 고양이 60초(P3) | 전체 약 10분, quick 1분 |
| `test/human.js [n]` | 사람형 초보 봇. `FIRST=21` 시드 묶음, `TRACE=1`/`VERBOSE=1` | 20시드 약 1분 |
| `test/gaps.js [묶음]` | 엄격 간격(고양이·새 조각·새 종류·일꾼 칸·대문·숨은 물건·대장 조건) 45초 이하 18/20, 중앙값 9.5–12.5분 | 6묶음 약 5분 |
| `test/e2e.js [dir]` | 390x844·360x640 실제 CDP 터치: E0–E17(메타, 타이틀, 조이스틱, 줍기, 시트, 칸 조립·흔들림, 빼기·모자람, 카드에서 끌기, 이사·새 친구, 쓰다듬기, 일꾼, 놀이 미니게임, 저장·새로고침, 360x640 카드 4장, 가로 화면, 완주·도감, 콘솔 오류·화질, CDN 차단) | 약 4분 |
| `test/touch.js [dir] [cats=8]` | 실제 터치만으로 처음부터 고양이 n마리(일꾼·놀이 포함), 첫 고양이 60초, 멈춤 구간, 반응 시간. `TOUCH_PRESET=mid`, `DEBUG=1` | 약 4분 |
| `test/layout.js [dir]` | 360x640·375x667·390x844 실제 터치: HUD 겹침(세 구역), 일꾼 시트(맡길 고양이 카드가 보이고 눌림, 손가락 스크롤), 아지트 시트 칸 탭마다 카드 전부 보임·배지 겹침 없음, 첫 입주 팁이 말풍선을 덮지 않음 → `fix-*.jpg` | 약 2분 |
| `test/art-shots.js [dir]` | 1편과 같은 순간의 before/after/compare + 2편 전용 장면 → `art/shots/` | 약 2분 |

`load-sim.js`는 index.html에서 `gm-meta`, `ac2-sim` 블록을 꺼내 Node vm에서 돌린다. `AC2_SIM_JS=<파일>`이면 그 파일을 시뮬레이션으로 쓴다(수치 실험용). `harness.js`는 `AC_SRC=<다른 빌드>`로 다른 index.html을 띄울 수 있다.

## 반응 시간 기록
`__qa.feel()`의 각 항목: `lat` = 입력 처리 시작 → 화면 변화·소리·진동 적용(게임 자체 지연). SwiftShader(소프트웨어 GPU)는 13–20 fps라 화질 자동이 '낮음'으로 내려간다. 실제 기기 값이 아니다.

## QA 훅 (`window.__qa`)
`reset(seed, preset, {noTips, live})` (preset: `mid` 고양이 4, `late` 12, `rich` 물건 가득), `state()`, `ui()`, `items()`, `screenOf(x,z)`, `tick(n)`, `runBot/stopBot`, `give`, `setPos`, `live`, `feel/clearFeel`, `cam([px,py,pz,lx,ly,lz])`, `camInfo()`, `padScreen(i)`, `pose(id, mode)`, `lineup(ids, z)`, `quality(mode)`, `save()`.
