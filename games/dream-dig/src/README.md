# dream-dig 실행·테스트

- 게임: `index.html` 한 파일(외부 요청 없음). 폰 브라우저나 데스크톱 브라우저로 바로 연다. 세로 390x844 기준, 터치 우선(마우스도 됨).
- 구조: `<script id="gm-meta">`(공통 GameMeta, `_common/meta.js`와 바이트 동일) → `<script id="dd-sim">`(순수 시뮬레이션 DDSim, 모든 수치는 `CFG` 한곳) → `<script id="dd-game">`(그리기·입력·소리·저장).
- 아트: 전부 코드로 그린다. 꿈마다 먼 배경(1200px 이어짐), 종이 띠(500px 조각, 위아래 32px 겹쳐 그려 이음새 없음, 최대 9조각 캐시), 앞 장(1400px 이어짐)을 오프스크린 캔버스에 미리 그린다.

## 테스트 (Node 18+, Playwright)
```
cd games/dream-dig/src
node test/sim.test.js            # 규칙·진행 20시드 + 사람형 봇 P10 (약 4초). --quick = 5시드, --json out.json
node ../qa/scripts/human.js       # QA 사람형 봇(60% 누르기) 독립 측정
LIBS=<playwright가 있는 node_modules> node test/e2e.js [outDir]       # 실제 터치 390x844 (약 40초)
LIBS=... node test/play.js [outDir]       # 실제 터치만으로 1~2번째 꿈 플레이 (TS=3 배속, 약 70초)
LIBS=... node test/art-shots.js            # art/shots/ 꿈별 스크린샷 (deviceScaleFactor 2)
```
- Playwright는 `LIBS`, `/opt/node-tools/node_modules`, 전역 설치 순서로 찾는다.
- 테스트 화면 모음: `test/shots/play-touch.jpg`(play.js 실제 터치 11장), `test/shots/feel-e2e.jpg`(e2e 동작 전후 18장).

## QA 훅 (`window.__qa`)
- `state()`, `ui()`(카드 위치, 파티클 수, 벗겨짐 진행, 구멍 반폭, 드릴 크기, 두더지 수, 자석 반지름, 첫 프레임 지연), `feel()` / `clearFeel()`(소리·진동·연출 시각 기록).
- `reset(seed)`, `start()`, `setTimeScale(x)`, `jump(layer, frac)`, `setFrags(n)`, `setLevels({...})`, `clearFx()`, `findsNear()`, `save()`, `saved()`, `storageOk()`, `pixel(x, y)`.
- `runBot(profile, seconds, seed)`: `novice-active`, `slow-novice`, `idle-only`, `efficient` (DDSim.PROFILES).

## 봇 모델 (DDSim.PROFILES)
| 봇 | 누르기 | 쉬기 | 살 수 있게 된 뒤 사기까지 | 고르기 |
|---|---|---|---|---|
| novice-active | 6~20초 | 0.8~3.5초 | 2~6초 | 가장 싼 것 |
| slow-novice | 4~12초 | 2~7초 | 4~12초 | 가장 싼 것 |
| efficient | 계속 | 없음 | 0.4~0.8초 | 가성비 |
| idle-only | 안 누름 | - | 45~90초마다 들여다보고 살 수 있는 것 전부 | 가장 싼 것 |
| 사람형(P10, qa/scripts/human.js) | 3~15초 | 2~8초 | 3~15초 | 가장 싼 것 |
