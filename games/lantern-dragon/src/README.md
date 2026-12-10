# 등불용 행렬 (lantern-dragon) — 실행·테스트

## 파일
- `index.html`: 게임 전체가 든 HTML 한 장. Claude 아티팩트로 그대로 게시한다. 외부 URL, 라이브러리, 물리 엔진, 네트워크 요청이 없다. 그래픽은 canvas 2D이고, 소리는 WebAudio로 합성한다.
  - `<script id="ld-boot">`: 오류 화면과 다시 불러오기 버튼을 연결한다. 가장 먼저 실행된다.
  - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta v1. `games/_common/meta.js`와 바이트 단위로 같다. 테스트 `meta`가 이를 확인한다.
  - `<script id="ld-sim">`: 순수 시뮬레이션 `LDSim`. DOM을 쓰지 않는다. 1/60초 고정 스텝, 시드 PRNG(mulberry32), 공간 해시(64u)로 돈다.
    - 모든 수치는 맨 앞 `TUNE` 한 곳에 있다.
    - 봇 프로필, 카드 규칙, `runStage`, `runCampaign`도 이 블록에 있다.
  - `<script id="ld-game">`: 렌더링, 입력(어디서나 시작하는 조이스틱), UI(레벨업 3택, 자리 고르기, 줄 바꾸기, 결과, 상점, 완성), 소리, 저장, `window.__qa`를 맡는다.
- `test/load-sim.js`: index.html에서 GameMeta와 LDSim 블록을 꺼내 Node에서 실행한다.
- `test/sim.test.js`: 규칙·밸런스 테스트. Node만 있으면 되고 브라우저는 필요 없다. 그룹은 다음과 같다.
  - `meta`: 메타 모듈이 원본과 같은지 확인한다.
  - `tune`: 완료 조건 23. TUNE 값이 설계 표와 맞는지 본다.
  - `syn`: 완료 조건 11. 시너지 8종이 모두 발동하는지 본다.
  - `first`: 첫 레벨업 고정 카드, 카드 보장 규칙, 완료 조건 16b.
  - `novice`: 완료 조건 3, 5, 6, 7, 8, 9, 20, 21b.
  - `shortcut`: 완료 조건 14. 멈춤 규칙, idle 봇, circle 봇으로 지름길을 확인한다.
  - `upgrade`: 완료 조건 15, 16a.
  - `order`: 완료 조건 10. 실제 3장 밀도에서 마디 순서가 결과를 바꾸는지 본다.
  - `builds`: 완료 조건 13. build-A, build-B를 본다.
  - `expert`: 완료 조건 6. expert로 빌드 A, B를 본다.
  - `careless`: 완료 조건 6, 4.
  - `random`: 완료 조건 12.
- `test/harness.js`: Playwright 하네스. 가짜 origin에서 페이지를 띄우고, 그 밖의 요청은 모두 막아 기록한다. 폰은 390×844 터치로 흉내 낸다.
- `test/e2e.js`: 폰 에뮬레이션 종단 테스트.
  - 페이지 규칙: doctype, title, claude:search, viewport-fit, safe-area, 외부 요청 0, alert/confirm/prompt 없음, 로딩 화면, 오류 화면, 가로 화면 프레임, DPR 상한, 첫 제스처 뒤 오디오, 탭 숨김 시 일시정지.
  - 터치 조작: 네 곳에서 조이스틱이 뜨는지, 3프레임 안에 머리가 돌기 시작하는지, HUD에서는 조이스틱이 뜨지 않는지, 힌트가 사라지는지, 멈추면 경고와 어두운 등불이 보이는지(`14d`) 본다.
  - UI: 카드 3장, "+" 자리 고르기와 시너지, 줄 바꾸기, 실패 화면(1위 적과 비율, 마지막 일격, 팁), 상점(흔들림, 토스트), 다음 장의 칩·체력 막대·자석 원을 본다.
  - 저장: 새로고침, 버전 불일치, localStorage가 막힌 경우를 본다.
  - 성능: 4× CPU 스로틀, DPR 2에서 `stress(20)`을 돌려 상한과 fps를 잰다. fps 항목(`21`)은 참고용이다.

## 실행
- 폰이나 브라우저에서 `index.html`을 아티팩트로 게시하거나 그냥 연다.
- localStorage가 막혀 있으면 메모리 저장으로 플레이된다.

## 테스트
```
cd games/lantern-dragon/src
node test/sim.test.js                         # 전체 약 6~8분(20시드)
node test/sim.test.js novice shortcut         # 그룹만 고르기. --seeds 10, --json out.json
node test/e2e.js [스크린샷폴더] [--noperf]   # 약 1~2분(성능 포함)
```
- Playwright는 `/opt/node22/lib/node_modules`에 있는 것을 쓴다. 다른 위치면 `LIBS=/path/to/node_modules`로 지정한다.
- 실패한 항목이 있으면 종료 코드가 1이다.

## QA 훅 `window.__qa`
- `reset(seed, { stage, upg, build, campaign, hint, god })`: 새 장을 수동 진행 모드로 시작한다.
- `setInput(dx, dy)`, `clearInput()`: 화면 기준 조이스틱 벡터. 길이가 mag이고, dy가 +이면 화면 아래다.
- `tick(frames)`: 1/60초 스텝을 동기로 진행한다.
- `live(true)`: 실시간 진행으로 되돌린다.
- `state()`: 시뮬레이션 요약. `synergies`, `synActive`, `cards`, `counts`, `hazards`, `stats`, `mode`가 들어 있다.
- `ui()`: 화면 상태. 조이스틱, 힌트, 오디오, 오버레이, 저장, 토스트, 칩, 체력 막대 폭, 자석 원 px, 결과, 멈춤 경고(`stillWarn`, `dimmed`, `magnetOn`)가 들어 있다.
- `choose(cardIndex, slot)`: 카드를 고른다. 추가 카드는 slot이 넣을 자리이고, 줄 바꾸기는 `[[i, j], ...]`를 넘긴다.
- `setBuild([{type, lv}])`, `setUpgrades({hp, gift, magnet, xp})`, `setCoins(n)`, `buy(id)`
- `forceCards(list)`, `endStage(cleared)`, `hurt(n, src)`: e2e용 보조 훅.
- `runStage(profile, seed, opts)`, `runCampaign(profile, seed, opts)`: 헤드리스 봇. 장 하나가 약 0.1~0.3초에 끝난다.
  - `opts`: `{ stage, upg, build, firstPick, lockBuild, god, maxTime, targetBuild, retry }`
  - 캠페인 opts: `{ noShop, targetBuild }`
- `stress(seconds)`: 모든 상한을 채운 채(마디 8개 Lv3) 실시간으로 돌리고 `perf()`와 `maxCounts`를 돌려준다.
- `perf()`: `{ fps, frameMsAvg, frameMsP99, counts, quality }`
- `setTimeScale(x)`
- 봇 프로필: novice, idle, circle, expert, build-A, build-B, careless, random-cards. build-C는 프로필만 있고 테스트하지 않는다.
- 시간은 시뮬레이션 시간에 설계의 화면 시간 모델을 더해 잰다.

## 수치 위치
- 모든 수치는 `TUNE`에 있고, 값은 `design.md`의 표와 같다(체력·무적 시간·몸 피해 30%·머리 전용 공격·웨이브 표 포함).
- 차별점 규칙: `TUNE.vanguard`(선봉 창), `TUNE.rear`(후미 폭죽), `TUNE.link`(빛줄 하나당 피해). 마디의 빛줄 수는 `refreshSyn`이 `seg.links`에 넣는다.
- 멈춤 규칙: `TUNE.still`. `trackStill`이 정지·제자리 맴돌기를 세어 `st.stillT`에 넣는다. 화면 표시는 `drawStillWarn`, 등불 어둡게, 자석 원 회색.
- 재도전 선물: `TUNE.retryGift`. 게임은 직전 결과가 같은 장 실패면 준다(메모리에만 기억).
- 장 배율: `stages[].rateMul`, `hpMul`, `fodderHp`, `fodderXp`(먹물방울·박쥐에만).
- 성능: 자동 품질 강등과 상한(적 140, 파티클 250 등)은 그대로다. 헤드리스 소프트웨어 렌더링의 fps(e2e `21`)는 합격 기준이 아니며 기록만 한다.
