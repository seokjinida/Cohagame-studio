# 영차영차 이삿날 (moving-day) — 실행·테스트

## 파일
- `index.html` — 게임 전체(HTML 한 장, 외부 요청 없음). Claude 아티팩트로 그대로 게시한다. 2D 캔버스, 라이브러리 없음.
  - 스크립트 블록 3개:
    - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta. `games/_common/meta.js`와 바이트 단위로 같다(sim 테스트 17이 확인).
    - `<script id="md-sim">`: 순수 시뮬레이션 MDSim(DOM 없음, 시드 PRNG). **모든 규칙 수치는 맨 앞 `CFG` 블록**에 있다. 집 3개(0.5m 타일 ASCII 지도 + 방별 짐 목록, 고정 시드 배치), 짐칸 쌓기(뒷문 → 운전석 쪽 미끄럼, 추천 3곳, 탭 착지), 트럭 왕복, 도우미, 봇(idle, novice, slow, tidy, sloppy, efficient, helperIdle), 저장 변환.
    - `<script id="md-game">`: 렌더링(맨 앞 `V` 블록에 화면 수치), 플로팅 조이스틱, 싣기 모드 탭/끌기, HUD·상점, WebAudio 합성음, 진동, 저장, `window.__qa` 훅.
  - 바닥은 집마다 한 장의 캔버스(32px/m)에 그린다. 방이 비면 그 방만 깨끗한 바닥으로 다시 칠하고, 비우기 전 모습을 잘라 둔 이미지를 쓸기 띠가 지우며 지나간다.
- `test/load-sim.js` — index.html에서 GameMeta와 MDSim 블록을 꺼내 Node에서 실행한다.
- `test/sim.test.js` — 규칙·밸런스 테스트(완료 조건 2, 3, 9~14, 15s, 17, 배치 L1, 규칙 R1~R7). novice·slow·tidy·sloppy 각 20시드, efficient 5시드. 약 45초.
- `test/harness.js` — Playwright 하네스. 가짜 origin(다른 요청은 모두 차단), 390×844 터치 폰, `navigator.vibrate` 기록.
- `test/e2e.js` — 실제 CDP 터치로 조이스틱·싣기 탭·출발 버튼·상점 버튼을 눌러 완료 조건 1, 4~7, 12(화면), 15, 15b, 16을 확인하고 동작 전후 스크린샷을 남긴다(D-009). 딱 맞았다·방 비움·이사 완료만 프리셋(`nearPerfect`, `roomLast`, `lastItem`)으로 시작하고, 조작은 모두 터치다.
- `test/play.js` — 프리셋·설정 함수 없이 실제 터치만으로 집 1을 처음부터 이사 완료까지 한다(가까운 짐 → 팔이 차면 발판 → ★ 탭). P1 완료, P2 핵심 동작 9종 피드백, P3 탭 → 넣기 100ms·흔들림, P4 탑 기울기, P5 콘솔 오류 0. `TS` 환경변수로 시간 배율(기본 1.5). 상태는 `__qa.state()`로 읽기만 하고, 길 찾기 방향은 `__qa.steer()`로 받는다(입력은 모두 터치).
- `test/shots/play-touch.jpg` — 실제 터치 플레이 10장(줍기, 탑 흔들림, 가구 들기, 싣기 모드, 넣기 70ms, 한 줄 꽉, 출발, 방 비움, 이사 완료, 다음 집). 같은 폴더에 `p2-stack-sway`, `p4-snap-70ms`, `p5-row-clear`, `p7-room-clean` 원본 크기.
- `test/shots/feel-before-after.jpg` — e2e의 핵심 동작 8쌍(전 → 후): 줍기, 넣기, 출발, 딱 맞았다, 방 비움, 업그레이드(탑), 도우미/손수레, 이사 완료.

## 실행
- 폰/브라우저: `index.html`을 아티팩트로 게시하거나 파일로 연다. 네트워크가 필요 없다.
- localStorage가 막혀 있으면 메모리 저장으로 플레이된다. 저장 키 `moving-day.v1`.

## 테스트
```
cd games/moving-day/src
node test/sim.test.js                 # 약 45초. --quick: 5시드, --json out.json: 수치 저장
node test/e2e.js [스크린샷폴더]        # 약 1분 30초. 기본 폴더: $TMPDIR/moving-day-shots
node test/play.js [스크린샷폴더]       # 약 1분 30초. 기본 폴더: $TMPDIR/moving-day-play
```
- playwright는 `LIBS`, 전역 설치 순으로 찾는다. 실패한 항목이 있으면 종료 코드 1.
- fps는 `state().fps`에 참고값으로만 있다(헤드리스는 판정에 쓰지 않음).

## QA 훅 `window.__qa`
- `reset(seed, preset, {live, hint})`: 새 상태. preset = 없음 | `h2` | `h3`(그 집 처음) | `nearPerfect`(짐칸이 뒷줄 오른쪽 1칸만 비고 상자 1개를 든 채 발판 앞) | `roomLast`(집 1 욕실에 상자 1개만 남음) | `lastItem`(집 1에 침대만 남음).
- `setInput(dx, dy)`(null이면 터치), `tick(n)`, `live(on)`, `setTimeScale(x)`.
- `state()`: 위치·속도, 집, 동전, 업그레이드, 팔 한도, 든 짐, 트럭(상태·크기·찬 칸·갇힌 칸), 싣기 모드·지금 짐·추천 자리, 짐더미, 도우미, 남은 짐, 배달 칸/전체, 짐 목록, 방(깨끗함), 발판, 통계, 연출, 완료, fps.
- `ui()`: 단계, 안내·팁·배너, 출발 버튼, 상점 빨간 점, 탑 기울기(`sway` 최근 최대°, `swayNow`), 화면 흔들림(`shake` 기록 최대 px), 트럭 출렁 `rock`, 엔진 음높이 `engine`(Hz), 카메라 배율, 파티클·글자, 화살표, 집 카드, 완료 화면.
- `feel()` / `clearFeel()`: 손맛 기록. 시뮬레이션 이벤트마다 `{type, lat(이벤트 → 효과 처리 ms), tap(탭 → 넣기 ms, place만), fx[], snd[], vib[]}`.
- `steer(x, y)`(길 찾기 방향), `w2s(x, y)`, `cellScreen(k)`, `bedScreen()`, `pixel(x, y)`, `lumStats(x0, y0, x1, y1)`(평균·표준편차·어두운 픽셀 비율), `clearShake()`, `setPos`, `setCoins`, `buy(id)`, `openShop`, `closeShop`, `depart()`, `runBot(profile, seconds, {seed})`, `save()`, `storageOk()`, `reload()`.

## 구현 메모 (설계 대비 바뀐 점 — 설계 문서는 구현 값으로 맞춤)
- 짐칸 쌓기는 "자유 배치"가 아니라 **뒷문으로 넣으면 운전석 쪽으로 미끄러져 박히는** 방식이다. 자유 배치는 1칸 짐이 아무 빈칸이나 메워서 tidy와 sloppy의 차이가 +11%뿐이었다. 미끄럼 방식은 엉성하게 넣은 짐 앞에 갇힌 칸이 생겨(어둡게 × 표시) 차이가 분명하다(+26%).
- 작은 짐에 2칸짜리(긴 상자, 돌돌 만 러그)를 넣었다. 1칸 짐만 있으면 빈틈이 거의 생기지 않는다.
- 보너스: 한 줄 +3, 꽉 찼다(90%) 배달비 +50%, 딱 맞았다(100%) 배달비 2배, 집 진행 25/50/75% +2. "딱!"은 연출만 준다(동전을 주면 sloppy도 자주 받아 차이가 줄었다).
- 수치 조정: 걷기 3.4m/s, 트럭 다녀오기 10초, 도우미 1.8m/s·3개, 짐 바닥 1칸 0.55m, 화면 폭 10.5m.
- 정체 구간에 짐칸 넣기("쿵")와 가구 들기, 집 진행 25/50/75%를 넣었다. 넣지 않으면 slow 봇이 집 3 끝에서 먼 방을 돌며 작은 짐을 모으는 40초대 구간이 정체로 잡혔다.
- 방 비움 판정(완료 조건 7)은 표준편차 대신 얼룩(휘도 165 미만) 비율로 잰다. 깨끗한 타일 바닥은 줄눈과 윤기 때문에 표준편차가 오히려 커진다.
- 출발 버튼은 발판 4m 안에서 트럭에 짐이 있을 때만 보인다. 봇은 버튼을 누르지 않고 자동 출발만 쓴다.
