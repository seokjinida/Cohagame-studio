# 물때 갯벌 (mudflat-dig) — 실행·테스트

## 파일
- `index.html` — 게임 전체(HTML 한 장). three@0.170.0만 importmap으로 `cdn.jsdelivr.net`에서 불러온다. 그 외 네트워크 요청 없음.
  - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta. `games/_common/meta.js`와 바이트 단위로 같다(e2e F2a, sim.test M0).
  - `<script id="md-sim">`: 순수 시뮬레이션 `MDSim`(DOM·three.js 없음, 시드 PRNG, 고정 dt 1/30). **모든 수치는 맨 앞 `CFG`**. 물때, 표시 생성, 파기·소금·잡기, 좌판 주문, 업그레이드, 목표(`goal`), 저장 변환, 봇(`smart`, `naive`)이 여기 있다.
  - `<script type="module" id="md-game">`: 렌더링(갯벌 셰이더, 바다 시트, 하늘 PMREM), 탭 입력, HUD·좌판·알림, 필요 화살표, WebAudio 합성음, 진동, 저장, `window.__qa`.
  - 로딩 실패(CDN 차단, WebGL 없음) 시 `#err` 화면과 "다시 불러오기".
- `test/load-sim.js` — index.html에서 GameMeta와 MDSim을 꺼내 Node에서 실행한다.
- `test/human.js` — 사람형 봇(D-013): 시야 제한, 생물을 잡아 봐야 앎, 호기심, 생각 시간, 연타, 잡기 반응·실수, 물 경고 무시, 좌판 읽는 시간. `node test/human.js`로 20시드 요약.
- `test/sim.test.js` — 규칙 R1~R10, 밸런스 P1~P6 (P1·P2는 시드 1~20, P6은 21~40·41~60·61~80). 약 10초.
- `test/load-sim.js`에 `MD_SIM_JS=파일`을 주면 index.html 대신 그 시뮬레이션 파일을 읽는다(수치 조정용).
- `test/harness.js` — Playwright 하네스. 가짜 origin, CDN URL → 로컬 three, 390x844 터치 폰, SwiftShader. `MD_SRC=다른.html`이면 그 빌드를 연다.
- `test/e2e.js` — 실제 CDP 터치로 핵심 동작 확인 + 전후 스크린샷(D-009): 시작, 표시 탭(100ms 안 고리·소리·진동), 자동 파기, 연타 호미질과 구덩이·흙, 잡기, 소금·잡아!, 도구 잠김, 바구니 가득, 물 경고·밀려남·좌판, 구매와 모습 변화, 못 살 때, 다음 물때, 황금 백합 완료, 콘솔 오류 0, CDN 차단 화면. 약 2분.
- `test/touch.js` — 실제 터치만으로 처음 물때들을 플레이(화면에 보이는 표시·고리·버튼·카드만 탭). 기본 2물, 약 2분.
- `test/art-shots.js` — 아트 전후 스크린샷(DPR 2) → `../art/shots/`.
- `test/hard-shots.js` — 첫 물때 단단함 비교(모래 동죽, 펄 바지락, 큰 숨구멍)를 첫 호미질 직후에 찍는다 → `../art/shots/first-tide-*.jpg`.

## 조작
- 표시를 탭: 걸어가서 자동으로 판다. 아는 생물의 말풍선 점 개수 = 필요한 호미질 수. 파는 중 같은 구멍 연타: 호미질 추가.
- "잡아!" 고리가 뜨면 탭: 맛조개·꽃게 잡기.
- 빈 갯벌 탭: 걷기. "뭍으로": 돌아가 바구니를 비우고 좌판 열기(뭍에 서 있으면 "좌판"으로 바로 열림). 좌판 카드 탭: 도구 사기. "갯벌로" / "다음 물때 ▶".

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
