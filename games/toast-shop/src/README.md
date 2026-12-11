# 해뜰참 토스트 (toast-shop) — 실행·테스트

## 파일
- `index.html`: 게임 전체가 든 HTML 한 장. Claude 아티팩트로 그대로 게시한다. 외부 URL·라이브러리·네트워크 요청이 없다. 그래픽은 canvas 2D(논리 좌표 390×844를 화면에 맞춰 확대), 소리는 WebAudio 합성.
  - `<script id="ts-boot">`: 오류 화면과 다시 불러오기 버튼.
  - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta v1. `games/_common/meta.js`와 바이트 단위로 같다(테스트 `18`).
  - `<script id="ts-sim">`: 순수 시뮬레이션 `TSSim`(DOM 없음, 1/60초 고정 스텝, 시드 PRNG mulberry32). 모든 수치는 맨 앞 `TUNE` 한 곳에 있다. 행동 API `act(st, {type: 'ing'|'tap'|'wrap'|'serve'|'trash', ...})`를 터치 UI와 봇이 함께 쓴다. 봇 프로필, `runDay`, `runCampaign`(플레이 시간 모델 포함)도 여기 있다.
  - `<script id="ts-game">`: 렌더링, 터치 입력(탭·끌어 놓기), 화면 흐름(타이틀 → 시작 카드 → 영업 → 정산 → 상점 → 완성), 튜토리얼 손가락 힌트, 소리, 저장(`GameMeta.createSave`, 키 `toast-shop`), `window.__qa`.
- `test/load-sim.js`: index.html에서 GameMeta와 TSSim 블록을 꺼내 Node에서 실행한다.
- `test/sim.test.js`: 규칙·밸런스 테스트(시드 20개). 그룹: `meta`, `tune`(설계 표 값), `rules`(조리·주문·단골 규칙), `first`(완료 조건 1, 3), `memory`(5, 6), `shortcut`(7, 8), `upgrade`(9~12), `campaign`(14, 15).
- `test/harness.js`: Playwright 하네스. 가짜 origin에서 페이지를 띄우고 그 밖의 요청은 막아 기록한다. 390×844 터치 폰.
- `test/e2e.js`: CDP 실제 터치 이벤트로 확인한다. 페이지 규칙(16), 첫 제스처 뒤 오디오(20), 튜토리얼 힌트, 실제 터치 조리 흐름(버터 탭 → 계란 끌어 놓기 → 양배추 → 초록 구간 뒤집기 → 도마 → 소스 탭·설탕 끌기 → 포장 → 손님에게 끌어 건네기, 17), 불가능한 입력의 흔들림과 이유(2), 단골 재방문 말풍선, 잘못 건넴·떠남 문구, 정산의 손실 이유(4), 상점·칩·업그레이드 표시(13), 일시정지·소리, 새로고침 저장·저장소 차단(19), 가로 화면.

## 실행
- `index.html`을 아티팩트로 게시하거나 브라우저에서 연다. localStorage가 막혀 있으면 메모리 저장으로 플레이된다.

## 테스트
```
cd games/toast-shop/src
node test/sim.test.js                  # 약 3초. 그룹 고르기: node test/sim.test.js memory shortcut  (--seeds N, --json out.json)
node test/e2e.js [스크린샷폴더]         # 약 30초
```
- Playwright는 `/opt/node22/lib/node_modules`의 것을 쓴다. 다른 위치면 `LIBS=/path/to/node_modules`.
- 실패 항목이 있으면 종료 코드 1. 헤드리스 fps는 재지 않는다(합격 기준 아님).

## QA 훅 `window.__qa`
- `reset(seed, { day, upg, met, tutorial })`: 새 영업을 수동 진행 모드로 시작한다(시계 정지, `tick`으로 진행). 터치 입력은 그대로 동작한다.
- `act(action)`, `tick(frames)`, `live(on)`, `state()`(시뮬레이션 요약), `ui()`(모드, 오버레이, 오디오, 힌트, 칩, 철판 칸 수, 버터 딱지, 라디오 단계, 메뉴판 줄 수, 눌림·흔들림 키, 이유 문구, 떠 있는 문구, 저장, 토스트, 레이아웃 사각형)
- `runDay(profile, seed, { day, upg, met, tutorial, remember })`, `runCampaign(profile, seed, { noShop })`: 헤드리스 봇. 프로필 `reading`, `memorizer`, `novice`, `spam`, `blind`.
- `setUpgrades(u)`, `setCoins(n)`, `setDay(d)`, `buy(id)`, `startDay()`, `openShop()`, `endDay()`(영업 즉시 종료 → 정산)

## 설계와 다른 점 (design.md에 반영함)
1. 6일 × 90초 → 5일 × 100초, 날별 도착 간격과 목표 순수익을 다시 맞춤(42/61/84/105/124). 6일 × 90초로는 처음 하는 플레이어 시간 모델 중앙값이 12.5분을 넘었다.
2. 창구 자리 2개 → 3개. 2개면 읽기만 하는 플레이어의 처리량이 창구 수에 묶여 철판 3칸 업그레이드가 쓸모없었다.
3. 손님은 골목 끝에서 7초 걸어온 뒤 줄에 선다(새 규칙). 단골은 걸어올 때부터 알아볼 수 있다. 빈 창구로 바로 들어오는 단골은 미리 구울 시간이 없어서 기억의 이득이 거의 없었다(측정 비율 1.13).
4. 단골이 다시 말해 주는 시간 4초 → 5초, 하루 단골 방문을 손님 수의 40%까지로 제한(새 규칙). 제한이 없으면 메뉴판 Lv2에서 손님 대부분이 단골이 되어 메뉴판 업그레이드가 순수익을 깎았다.
5. 라디오 1.25/1.5 → 1.3/1.6.
6. 메뉴판 Lv1·Lv2 메뉴 가격을 공식 대신 표 값으로 올림(16/15/22/17). 공식 가격으로는 메뉴 확장이 손이 더 가는 만큼 손해였다.
7. 화면 배치: 말풍선을 손님 머리 바로 위(146~202)로 내리고, 먼 골목 띠(80~150)에 걸어오는 손님과 줄을, 창틀 띠에 메뉴판 글줄과 라디오를 둔다. 창구 손님의 이름표는 가슴에 붙는다.
8. 1일 차 튜토리얼: 첫 판매 전까지 영업 시계와 손님 도착이 멈춘다. 시간 모델은 고정 20초 대신 실제로 멈춘 시간을 쓴다.
9. 목표 미달도 상점을 거쳐 같은 날을 다시 한다. 쟁반에 토스트가 1개뿐이면 손님 탭만으로 건넬 수 있다.

## 수치 위치
- 모든 수치는 `TUNE`(index.html `ts-sim` 블록 맨 앞)에 있고 design.md 표와 같다. 테스트 `tune`이 대조한다.
- 업그레이드 프리셋(완료 조건 5~12 측정용)은 `TUNE.presets`, 초보 상점 우선순위는 `TUNE.shopOrder`, 시간 모델은 `TUNE.time`.
- 그래픽은 모두 도형 임시 그래픽이다. 교체 지점: `ts-game`의 `person`(손님), `icon`(재료), `slotDraw`(철판), `draw`의 배경.
