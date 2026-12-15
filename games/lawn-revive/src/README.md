# 싹둑싹둑 우리 동네 (lawn-revive) — 실행·테스트

## 파일
- `index.html` — 게임 전체(HTML 한 장, 외부 요청 없음). Claude 아티팩트로 그대로 게시한다. 2D 캔버스, 라이브러리 없음.
  - 스크립트 블록 3개:
    - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta. `games/_common/meta.js`와 바이트 단위로 같다(sim 테스트 15가 확인).
    - `<script id="lr-sim">`: 순수 시뮬레이션 LRSim(DOM 없음, 시드 PRNG). **모든 규칙 수치는 맨 앞 `CFG` 블록**에 있다. 0.25m 풀 칸 격자, 구역·발판·깜짝 발견 고정 배치(`LAYOUT`), 봇(idle, novice, slow, efficient), 저장 변환, QA 프리셋(`z2`, `end`).
    - `<script id="lr-game">`: 렌더링(맨 앞 `V` 블록에 화면 수치), 플로팅 조이스틱, HUD·정비소, WebAudio 합성음(엔진 톱니파 + 깎는 노이즈), 진동, 저장, `window.__qa` 훅.
  - 아트(`art/direction.md`): 모든 그래픽은 코드로 그린다. 스프라이트(발판 고친/부서진 모습, 주민·동물·발견물, 잔디깎이 Lv·날 폭·수거통 조합, 압축기, 로봇, 장애물, 꽃)는 처음 쓸 때 64px/m 오프스크린 캔버스에 한 번 그리고(`makeSprite`, 부서진 모습은 `ruinify`), 땅(풀밭·보도블록·경계목·덤불)도 한 장(`groundC`)으로 미리 그린다. 키 큰 풀은 화면 크기 레이어(`glC`)에 저해상도 풀 색을 그리고 선명한 풀잎 무늬를 남은 풀에만 겹친다(`source-atop`). 미복원 구역은 `saturation` 합성으로 색만 뺀다(지원하지 않으면 회색 막). 화면 빛은 `lightC`.
  - 풀은 텍스처 캔버스 3장(키 큰 풀 32px/m, 풀 그림자 12px/m, 줄무늬 32px/m)이다. 처음 풀은 한 번만 그려 `beforeC`에 두고 복사한다. 깎을 때 칼날 캡슐(둥근 끝)을 풀·그림자에서 지우고(`destination-out`) 줄무늬 캔버스에 지도 고정 1m 띠 패턴(가로/세로 2개, 축 전환 히스테리시스 `V.axisSwitch` 1.6)을 칠한다. 복원 때는 구역 전체에 가로 띠 잔디를 새로 깐다(`restoreLawn`). 복원 와이프의 "전" 화면은 시작 때 복사해 둔 풀 텍스처다.
- `test/load-sim.js` — index.html에서 GameMeta와 LRSim 블록을 꺼내 Node에서 실행한다.
- `test/sim.test.js` — 규칙·밸런스 테스트(완료 조건 2, 3, 8~12, 13s, 15, 규칙 R1~R7, 배치 L1, 장치 T1·T2, 표시 %=복원 판정 B4). novice·slow 각 20시드, efficient 5시드.
- `test/harness.js` — Playwright 하네스. 가짜 origin(다른 요청은 모두 차단), 390×844 터치 폰.
- `test/e2e.js` — 실제 CDP 터치로 조이스틱을 끌어 플레이하며 완료 조건 1, 4~7, 11(날·로봇 화면 확인), 13, 13b, 14와 완성 화면을 확인하고 핵심 동작 전후 스크린샷을 남긴다(D-009).
- `test/play.js` — 프리셋 없이 실제 CDP 터치로 구역 1을 처음부터 끝까지 깎는 자유 플레이(줄 맞춰 왕복, 가득 차면 압축기, 발판·장난감 반환, 85% 뒤 반짝이는 남은 풀 따라가기). P1 복원, P2 풀 조각 화면 6~15px + 먼지 퍼프, P3 남은 풀 표시, P4 콘솔 오류 0. `node test/play.js [폴더]`, `TS` 환경변수로 시간 배율(기본 2).
- `test/art-shots.js` — 아트 전후 스크린샷(390×844, deviceScaleFactor 2, 실제 터치): 타이틀, 처음 깎기, 중간 구역, 복원, 후반 구역. `LR_SRC=이전.html node test/art-shots.js 폴더 before`, `node test/art-shots.js 폴더 after`. 결과는 `art/shots/`.
- `test/shots/feel-before-after.jpg` — e2e 스크린샷 중 핵심 동작 14쌍(전 → 후)을 붙인 띠.
- `test/shots/play-touch.jpg` — 실제 터치 플레이 6장(깎는 중 2, 남은 풀 반짝임, 장난감 반환, 복원 직후, 복원 뒤 잔디). 같은 폴더에 `p1-mow-1`, `p4-left-highlight`, `p6-toy-return`, `p9-after-restore-still` 원본 크기.

## 실행
- 폰/브라우저: `index.html`을 아티팩트로 게시하거나 파일로 연다. 네트워크가 필요 없다.
- localStorage가 막혀 있으면 메모리 저장으로 플레이된다. 저장 키 `lawn-revive.v1`.

## 테스트
```
cd games/lawn-revive/src
node test/sim.test.js                 # 약 50초. --quick: 5시드, --json out.json: 수치 저장
node test/e2e.js [스크린샷폴더]        # 약 1분 30초. 기본 폴더: $TMPDIR/lawn-revive-shots
node test/play.js [스크린샷폴더]       # 약 2분. 기본 폴더: $TMPDIR/lawn-revive-play
```
- playwright는 `LIBS`, 전역 설치(`/opt/node-tools/node_modules`) 순으로 찾는다. 실패한 항목이 있으면 종료 코드 1.
- fps는 참고값으로만 출력한다(헤드리스 60).

## 스크린샷 (e2e 결과 폴더)
`00-title`, `01-hint`, `02-cut-during/after`, `03-stripes-before/after`, `04-full-before/after`, `05-unload-before/after`, `06-bale-after`, `07-pad-before/after`, `08-build-after1/2`, `09-find-before/after1/after2`, `10-ms-before/after`, `11-restore-before`, `12-restore-wipe-300/900/1500/2300/3300`, `13-shop-before/open/after`, `14-wide-blade`, `15-robot`, `16-done`, `17-hud`, `18-reloaded`, `e2e-result.json`.

## QA 훅 `window.__qa`
- `reset(seed, preset, {live, hint})`: 새 상태. preset = 없음 | `z2`(구역 1 복원, 구역 2 열림) | `end`(구역 1~4 복원, 구역 5 90%, 마지막 발판만 남음). `live:false`면 `tick(frames)`로 수동 진행.
- `setInput(dx, dz)` (null이면 터치 입력), `tick(n)`, `live(on)`, `setTimeScale(x)`.
- `state()`: 위치, 수거통·용량·가득, 건초, 동전, 업그레이드, 구역(%·열림·완료), 발판, 깜짝 발견, 압축기, 로봇 수, 연출 남은 시간, 통계, 깎인 칸 수, fps.
- `ui()`: 화면 상태(단계, 안내, 조이스틱, 팁, 토스트, 배너, 수거통 가득 표시, 구역 이름·%·번쩍임, 정비소 빨간 점, 파티클·풀 조각 수, 연출과 카메라 배율, 엔진 음높이 `engine`, 안내 화살표, 주민 수, 꽃 피는 시간, 마지막 터치 시각 `downAt`, 남은 풀 표시 덩어리 수 `left`, 최근 풀 조각 화면 크기 `clipPx`, 먼지 퍼프 `puffs`, 싣고 있는 장난감 `toys`, 부스트 `boost`).
- `leftBlocks()`: 85% 이후 반짝이는 남은 풀 덩어리의 월드 좌표 목록.
- `feel()` / `clearFeel()`: 손맛 기록. 시뮬레이션 이벤트마다 `{type, lat(이벤트 발생 → 효과 처리 ms), wall, fx[], snd[], vib[]}`. 깎기는 초당 4개 + 진동이 난 이벤트만 기록.
- `setPos(x, z, a)`, `setHopper(u)`, `setBales(n)`, `setCoins(n)`, `cutZone(k, frac)`, `revealPad(id)`, `buy(id)`, `openShop()`, `closeShop()`, `pixel(x, z)`(그 월드 지점의 화면 RGB), `w2s(x, z)`, `runBot(profile, seconds, {seed})`, `save()`, `storageOk()`.

## 구현 메모 (설계 대비 바뀐 점 — 설계 문서는 구현 값으로 맞춤)
- 수치 조정: 구역 사각형·밀도, 업그레이드 값·가격, 발판 비용, 100% 판정(실제 88%), 깜짝 발견 수(구역 넓이 ÷ 7/10/12/13/13 m²의 흔들린 격자, 동전 꾸러미는 21%)를 봇 측정에 맞춰 바꿨다. 값은 `design.md`에 반영했다.
- 칼날은 운전석보다 0.6m 앞에 있고 움직일 때만(직진·회전) 깎는다. 서 있기만 하면 깎이지 않는다. 터치 → 첫 깎임 실측 46ms.
- "짙은 풀" 진동은 구역 밀도가 아니라 부하(최근 깎은 양의 이동 평균 ÷ 초당 3단위 ≥ 0.55)로 판정한다. 새 풀을 칼날 폭 가득 깎을 때만 떨린다.
- 수거통은 남은 자리가 풀 한 칸보다 작으면 "가득"으로 본다.
- 깜짝 발견은 누가 깎든(로봇, 마무리 쓸기 포함) 나오고 동전을 준다. 장난감은 플레이어가 찾으면 싣고 다니다 아이 1.8m 안에서 건네고, 로봇·마무리 쓸기가 찾으면 바로 건넨 것으로 친다.
- 봇은 꽃밭·바위·지은 건물을 피해 돌아가고, 잡초 칸이 운전석 바로 밑이면 앞으로 지나쳤다 돌아온다(제자리 회전 방지).
- 표시 %와 복원 판정은 같은 함수(`zonePct`)를 쓴다. 100%가 보이면 그 프레임에 복원이 시작된다.
- 정체 구간 측정 이벤트: 마일스톤, 발판 드러남·완성, 업그레이드 구매, 깜짝 발견, 구역 복원. 비우기와 건초 생산은 넣지 않았다.
