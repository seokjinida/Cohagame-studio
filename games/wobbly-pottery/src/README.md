# 휘청휘청 도자기 장터 (wobbly-pottery) — 실행·테스트

## 파일
- `index.html` — 게임 전체(HTML 한 장). Claude 아티팩트로 그대로 게시한다.
  - three@0.170.0만 importmap으로 `cdn.jsdelivr.net`에서 불러온다. 그 외 네트워크 요청 없음. 물리 엔진 없음(설계 4절의 커스텀 흔들림 모델).
  - 스크립트 블록 3개:
    - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta(저장, 재화, 업그레이드 표, 토스트, 소리 토글). `games/_common/meta.js`와 같은 코드다. 테스트가 둘이 같은지 확인한다.
    - `<script id="wp-sim">`: 순수 시뮬레이션 WPSim(DOM·three.js 없음, 고정 스텝 1/60초, 시드 PRNG). 모든 수치는 맨 앞 `CFG` 블록에 있다. 봇 프로필(careless, careful, slowpoke, lowstack, novice, expert)과 경로 탐색도 여기 있다.
    - `<script type="module" id="wp-game">`: 렌더링, 입력(플로팅 조이스틱), UI, WebAudio 합성음, 저장, `window.__qa` 훅.
- `test/load-sim.js` — index.html에서 GameMeta와 WPSim 블록을 꺼내 Node에서 실행한다(브라우저 불필요).
- `test/sim.test.js` — 규칙·밸런스 테스트. 완료 조건 3~16, 19, 20(저장 왕복): 보정표 C1~C7, 쏟아짐 규칙, 이유 판정, 사발 라인 30분 봇(쏟아짐 비율, 지름길, 업그레이드 체감), 견습생, novice 20시드 플레이 시간과 패드 도달 시각.
- `test/harness.js` — Playwright 하네스. 가짜 origin으로 페이지를 띄우고 CDN URL을 로컬 three로 대신 준다. 폰 390×844, 터치, SwiftShader WebGL.
- `test/e2e.js` — 폰 에뮬레이션 종단 테스트. 완료 조건 1, 2, 4, 6, 10~14, 17, 18, 20~22, 오류 화면, 가로 화면 프레임, 페이지 안 `__qa` 훅을 확인한다. 23(성능)은 fps를 참고값으로만 출력한다.

## 실행
- 폰/브라우저: `index.html`을 아티팩트로 게시하거나 정적 서버로 연다(jsDelivr 접속 필요).
- localStorage가 막혀 있으면 메모리 저장으로 플레이된다.

## 테스트
```
cd games/wobbly-pottery/src
node test/sim.test.js                 # 약 15초. --quick: 10분 봇·5시드, --json out.json: 수치 저장
LIBS=/path/to/node_modules node test/e2e.js [스크린샷폴더]   # 약 1~2분
```
- `LIBS`는 `three@0.170.0`과 `playwright`가 있는 node_modules 경로다. 없으면 한 번 설치한다.
  `mkdir -p /tmp/wp-libs && cd /tmp/wp-libs && npm init -y && npm i three@0.170.0 playwright`
- Chromium은 SwiftShader 옵션(`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`)으로 실행한다(하네스에 포함).
- 실패한 항목이 있으면 종료 코드가 1이다.

## QA 훅 `window.__qa`
- `reset(seed, preset)`: 새 상태로 시작하고 수동 진행 모드로 바꾼다. preset은 `new | bench | bowlLine | jarLine | all | done`(앞에서부터 지어 둔 패드 수 0/1/3/6/7/8).
- `setInput(dx, dy)`: 화면 기준 조이스틱 벡터(길이 = mag, dy +가 화면 아래). `tick(frames)`: 1/60초 스텝을 동기로 진행. `live(true)`: 실시간 진행으로 되돌림.
- `state()`, `ui()`: 상태 요약, 화면 표시 상태(조이스틱, 게이지 색, 시트, 토스트, 칩, 팁, 쏟아짐 글자 등).
- `setUpgrades({rack, rope, shoes})`, `setStack(type, n)`, `setMoney(n)`, `setPos(x, z)`, `setTheta(x°, z°)`, `buy(id)`, `guide()`, `save()`, `stress()`(조각 200개 생성).
- `maneuver(code)`: C1~C7 최대 r(h = 1.0, s = 0). `maneuverInfo(code, {h, s, spill, n})`: 쏟아짐과 이유까지.
- `runBot(profile, seconds, opts)`: 헤드리스 봇. `opts = { seed, scenario: 'full' | 'bowlLine', rack, rope, shoes, noGrace }`. 실시간보다 훨씬 빠르게 돈다(30분 ≈ 0.5초).
- `setTimeScale(x)`: 실시간 진행 배율.
- 상태의 `warn`(0 초록 / 1 노랑 / 2 빨강)이 예측 경고 단계다. `WPSim.warnLevel(st, ix, iz)`, `WPSim.aheadR(st, ix, iz, T)`(스틱을 유지할 때 T초 안의 최대 r)로 직접 계산할 수 있다. 빨강을 늦춰 버티면 `save` 이벤트와 `stats.saves`가 늘어난다.
- `runBot` 결과의 `cycleTime`: 경로 운반의 출발-출발 간격(왕복 시간).

## 수치 위치
- `CFG.sway`(ω0, ζ, K, 속도 평활 spTau, 높이 계수 hAdd/hDiv, 임계 T), `CFG.accel`, `CFG.speeds`·`CFG.upgrades`(짚신은 빈손일 때만, `maxSpeed`), `CFG.predict`(예측 경고), `CFG.props`(소품 위치), `CFG.priceMul`, `CFG.cust`, `CFG.appr`, `CFG.botNoise`(봇 손 오차).
- 봇 novice의 업그레이드 규칙은 설계대로다. `WPSim.PROFILES.novice.upgMax = 0.6`으로 "다음 패드 가격의 60% 이하인 업그레이드만 먼저 산다" 규칙을 시험할 수 있다(기본은 꺼짐).
