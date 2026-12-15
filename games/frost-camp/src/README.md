# 꽁꽁 모닥불 캠프 (frost-camp) — 실행·테스트

## 파일
- `index.html` — 게임 전체(HTML 한 장). Claude 아티팩트로 그대로 게시한다.
  - three@0.170.0만 importmap으로 `cdn.jsdelivr.net`에서 불러온다(wobbly-pottery와 같은 방식). 그 외 네트워크 요청 없음. 물리 엔진 없음.
  - 스크립트 블록 3개:
    - `<script id="gm-meta">`: 공통 메타 모듈 GameMeta. `games/_common/meta.js`와 바이트 단위로 같다(테스트 M이 확인).
    - `<script id="fc-sim">`: 순수 시뮬레이션 FCSim(DOM·three.js 없음, 시드 PRNG). **모든 수치는 맨 앞 `CFG` 블록**에 있다. 고정 맵 배치(`LAYOUT`), 봇(idle, campfire, novice, slow, efficient), 저장 변환, QA 프리셋도 여기 있다.
    - `<script type="module" id="fc-game">`: 렌더링, 플로팅 조이스틱, HUD, WebAudio 합성음, 진동, 저장, `window.__qa` 훅.
      - 아트(`../art/direction.md`): 모든 모델은 코드로 만든 로우폴리이며 정점 색으로 칠해 물체마다 지오메트리 하나로 합친다(`part`/`merge`). 나무·바위·얼음 덩어리는 InstancedMesh(나무는 크기별 1개 + 반투명용 1개)로 그린다. `trees[i].g`, `rocks[i].g`는 화면에 없는 변환용 Object3D이고, `syncInstances()`가 매 프레임 인스턴스 행렬로 옮긴다.
      - 얼음판·녹은 땅·불빛·눈송이 텍스처는 Canvas로 만든다. 외부 에셋 파일은 없다(`../art/ASSETS.md`).
      - 로딩: three.js 모듈이 들어오면 50%, 장면을 만드는 단계마다 진행 막대(`#lbar`)를 올린다.
- `test/load-sim.js` — index.html에서 GameMeta와 FCSim 블록을 꺼내 Node에서 실행한다.
- `test/sim.test.js` — 규칙·밸런스 테스트(완료 조건 2, 8~14, 규칙 R1~R7, 돌 바구니 B1). novice·slow·efficient 각 20시드.
- `test/harness.js` — Playwright 하네스. 가짜 origin, CDN URL을 로컬 three로 대신 줌, 390×844 터치 폰, SwiftShader WebGL. `FC_SRC=다른.html`이면 그 빌드를 연다.
- `test/feel-shots.js` — 도끼질·줍기 손맛 비교 띠. 같은 장면(캐릭터 앞에 나무)을 첫 타격 +30/110/200ms, 줍기 +150ms에 찍는다. 이전 빌드(`FC_SRC`)와 현재 빌드를 각각 찍어 `test/shots/feel-chop-before-after.jpg`로 붙였다.
- `test/shots/stack-feed-before-after.jpg` — 화로에 다 넣은 뒤(0개) 등짐 비교. 왼쪽 수정 전(장작 메시가 남음), 오른쪽 수정 후.
- `test/art-shots.js` — 아트 전후 스크린샷. 390×844, deviceScaleFactor 2, 실제 터치로 타이틀·초반·중반 온기 원·눈보라·건설을 찍는다. 결과는 `../art/shots/`(`compare.jpg`가 전후 비교).
- `test/e2e.js` — 실제 CDP 터치로 조이스틱을 끌어 플레이하며 완료 조건 1, 3~7b, 14~16과 완성 흐름, QA 반영 항목(B1 돌 바구니, B4 가득 팁, B5 라벨, B6 토스트, F1 가리는 나무 반투명·카메라 펀치·+1, T1 눈보라 불 위험, S1 등짐 메시 수 = 들고 있는 장작·돌 수: 넣기·지불·꽁꽁 언 뒤·새로고침 뒤)을 확인하고 핵심 동작 전후 스크린샷을 남긴다(D-009).

## 실행
- 폰/브라우저: `index.html`을 아티팩트로 게시하거나 정적 서버로 연다(jsDelivr 접속 필요).
- localStorage가 막혀 있으면 메모리 저장으로 플레이된다. 저장 키 `frost-camp.v1`.

## 테스트
```
cd games/frost-camp/src
node test/sim.test.js                      # 약 30초. --quick: 5시드, --json out.json: 수치 저장
LIBS=/path/to/node_modules node test/e2e.js [스크린샷폴더]   # 약 2분. 기본 폴더: $TMPDIR/frost-camp-shots
LIBS=... [FC_SRC=이전.html] node test/art-shots.js ../art/shots after|before   # 아트 전후 스크린샷
```
- `LIBS`는 `three@0.170.0`이 있는 node_modules 경로다. playwright는 LIBS, 전역 설치 순으로 찾는다.
- Chromium은 SwiftShader 옵션(`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`)으로 실행한다(하네스에 포함). fps는 참고값으로만 출력한다.
- 실패한 항목이 있으면 종료 코드가 1이다.

## 스크린샷 (e2e 결과 폴더)
`00-title`, `01-hint`, `02-chop-before/after`, `03-pickup-before/after`, `04-tree-fall`, `05-sway-stop`, `06-feed-before/after/after-back`, `07-melt-before/after1/after2`, `08-pad-before/after`, `09-build-after1/after2`, `10-wolf-before/after`, `11-cold-before/after`, `12-faint`, `13-hud`, `14-cdn-blocked`, `15-done`, `20-fade-before/after`, `21-stones-full-still-chop`, `22-full-reason`, `23-labels-edge`, `24-storm-fire-danger`, 그리고 `e2e-result.json`.

## QA 훅 `window.__qa`
- `reset(seed, preset, {live, hint})`: 새 상태. preset = `new | lv1 | storm | mid | end`(온기 Lv 0/2/11/18/39, mid·end는 건물 일부·전부 지음). `live:true`면 실시간 진행, 아니면 `tick(frames)`로 수동 진행.
- `setInput(dx, dy)`, `tick(n)`, `live(on)`, `setTimeScale(x)`.
- `state()`: 위치, 등짐, 온기 Lv·진행, 연료, 실제 온기 반지름, 추위, 눈보라, 늑대, 발판, 나무꾼, 통계, fps.
- `ui()`: 화면 상태(조이스틱, 안내, 팁, 토스트, 이유 글자, 서리·밤 불투명도, HUD 글자, 발판 라벨과 화면 좌우 위치 `labels`, 반투명 나무 수 `faded`, 파티클 수, 녹은 땅 표시 반지름, 불꽃 배율 `flameScale`, 등짐 기울기 `tilt`, 등짐에 실제로 붙은 메시 수 `stackVis {log, stone}`, 완성 화면).
- `feel()` / `clearFeel()`: 손맛 기록. 시뮬레이션 이벤트마다 `{type, lat(이벤트 발생 → 효과 처리 ms), fx[], snd[], vib[]}`.
- `setStack([...])`, `setPos(x, z)`, `setFuel(f)`, `setCold(c)`, `setHeat(h)`, `startStorm()`, `spawnWolf(x, z)`, `runBot(profile, seconds, {seed})`, `save()`, `stress()`.

## 구현 메모 (설계와 다른 점 없음, 설계 문서는 구현 수치로 맞춤)
- 손맛 지연(`lat`)은 시뮬레이션 이벤트가 생긴 시각부터 화면 효과·소리·진동을 부른 시각까지다. 둘은 같은 프레임 안에서 처리된다. 입력 → 이벤트 사이의 시간(예: 나무 옆에 도착 후 첫 도끼질 약 0.1초)은 설계 규칙의 일부다.
- 나무꾼의 화로 소리는 플레이어가 화로 9m 안에 있을 때만 낸다. 늑대 등장 울음은 50% 확률.
- 손맛 기록에는 시뮬레이션 이벤트 외에 화면 쪽 경고 `danger`(눈보라 중 연료 15 미만)도 들어간다.
- 프리셋 `end`로 완성 화면을 띄우면 걸린 시간이 실제 플레이 시간이 아니다(QA 전용).
