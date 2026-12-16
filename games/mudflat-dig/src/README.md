# 물때 갯벌 (mudflat-dig) — 실행·테스트

## 파일
- `index.html` — 게임 전체(HTML 한 장). three@0.170.0만 importmap으로 `cdn.jsdelivr.net`에서 불러온다. 그 외 네트워크 요청 없음.
  - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta. `games/_common/meta.js`와 바이트 단위로 같다(e2e F2a, sim.test M0).
  - `<script id="md-sim">`: 순수 시뮬레이션 `MDSim`(DOM·three.js 없음, 시드 PRNG, 고정 dt 1/30). **모든 수치는 맨 앞 `CFG`**. 물때, 표시 생성, 파기·소금·잡기, 좌판 주문, 업그레이드, 목표(`goal`), 저장 변환, 조이스틱(`setStick`, `targetOf`, `settle`), 봇(`smart`, `naive`, 조이스틱 손 오차 `makePilot`/`pilotStep`)이 여기 있다.
  - `<script type="module" id="md-game">`: 렌더링(갯벌 셰이더, 바다 시트, 하늘 PMREM), 한 손가락 입력(떠다니는 조이스틱, 튕기기, 버튼 제자리 탭), HUD·좌판·알림, 필요 화살표, WebAudio 합성음, 진동, 저장, `window.__qa`.
  - 로딩 실패(CDN 차단, WebGL 없음) 시 `#err` 화면과 "다시 불러오기".
- `test/load-sim.js` — index.html에서 GameMeta와 MDSim을 꺼내 Node에서 실행한다.
- `test/human.js` — 사람형 봇(D-013): 시야 제한, 생물을 잡아 봐야 앎, 호기심, 생각 시간, 조이스틱 손 오차(빗나가게 밀기, 늦게 떼서 지나침, 다시 다가감), 튕기기 반응·실수, 물 경고 무시, 좌판 읽는 시간. `node test/human.js`로 20시드 요약.
- `test/sim.test.js` — 규칙 R1~R10, 조작 C1~C3, 밸런스 P1~P6 (P1·P2는 시드 1~20, P6은 21~40·41~60·61~80). 약 10초.
- `test/load-sim.js`에 `MD_SIM_JS=파일`을 주면 index.html 대신 그 시뮬레이션 파일을 읽는다(수치 조정용).
- `test/harness.js` — Playwright 하네스. 가짜 origin, CDN URL → 로컬 three, 390x844 터치 폰, SwiftShader. `MD_SRC=다른.html`이면 그 빌드를 연다.
- `test/e2e.js` — 실제 CDP 터치로 핵심 동작 확인 + 전후 스크린샷(D-009): 시작, 조이스틱 누름·끌기(100ms 안 받침·손잡이), 손 떼면 파기 시작(100ms 안, 금색 고리), 저절로 이어지는 호미질과 구덩이·흙, 움직이면 멈추고 진행 남음, 잡기, 소금·위로 튕기기(첫 큰 화살표, 옆으로는 안 잡힘), 놓쳐도 벌 없음, 도구 잠김, 바구니 가득, 물 경고·밀려남·좌판, 구매와 모습 변화, 못 살 때, 다음 물때, 황금 백합 완료, 콘솔 오류 0, 버튼과 조이스틱이 섞이지 않음(14), CDN 차단 화면. 약 4분.
- `test/touch.js` — 실제 터치만으로 처음 물때들을 플레이(조이스틱으로 화면에 보이는 표시까지 가서 손 떼기, 튕겨 잡기, 버튼·카드 탭). 누름·파기 시작·튕기기 지연 100ms 확인. 기본 2물, 약 3분.
- `test/art-shots.js` — 아트 전후 스크린샷(DPR 2) → `../art/shots/`.
- `test/hard-shots.js` — 첫 물때 단단함 비교(모래 동죽, 펄 바지락, 큰 숨구멍)를 첫 호미질 직후에 찍는다 → `../art/shots/first-tide-*.jpg`.

## 조작
- 갯벌 어디든 누른 채 끌기: 걷기(떠다니는 조이스틱). 손을 떼면 멈춘다.
- 서 있으면 손 닿는 곳 앞쪽의 가장 가까운 표시(금색 고리)를 저절로 판다. 맛조개 열쇠구멍이면 소금을 뿌린다. 움직이면 멈추고 진행은 남는다.
- 맛조개가 솟으면 아무 데나 위로 휙, 꽃게가 튀어나오면 아무 쪽으로나 휙 쓸어서 잡는다.
- 버튼은 같은 버튼 위에서 눌렀다 떼야 눌린다. "뭍으로": 돌아가 바구니를 비우고 좌판 열기(뭍에 서 있으면 "좌판"으로 바로 열림). 좌판 카드 탭: 도구 사기. "갯벌로" / "다음 물때 ▶".

## `window.__qa`
`reset(seed, preset, {live, skipEbb})` (preset: `mid`, `sari`, `rich`), `start()`, `tick(n, dt)`, `live(on)`, `setTimeScale(x)`, `state()`, `spots()`(화면 좌표 포함), `screenOf(x, z)`, `ui()`, `feel()`/`clearFeel()`(입력→효과 지연·효과·소리·진동 기록), `give(store)`, `setLv(lv)`, `found(list)`, `setPos(x, z)`, `setTT(t)`, `setSalt(n)`, `runBot(profile, sec, seed)`, `stopBot()`, `save()`. `sim`은 MDSim, `st`는 현재 상태.

## 실행·테스트
```
cd games/mudflat-dig/src
node test/sim.test.js
node test/human.js
LIBS=/path/to/node_modules node test/e2e.js [스크린샷폴더]
LIBS=... node test/touch.js [폴더] [물때 수]
LIBS=... [MD_SRC=이전.html] node test/art-shots.js ../art/shots after|before
```
`LIBS`에는 `playwright`와 `three`(0.170.0)가 있어야 한다. 저장 키 `mudflat-dig`. 잡을 때마다, 뭍에 들어올 때, 주문을 채울 때, 구매·물때 시작 때 저장한다. 폰을 가로로 들면(가로이면서 높이 520px 이하) "세로로 돌려 주세요" 화면이 덮고 물때가 멈춘다.
