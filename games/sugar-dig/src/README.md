# sugar-dig 실행·테스트

- 게임: `index.html` 한 파일(외부 요청 없음). 폰·데스크톱 브라우저로 바로 연다. 세로 390x844 기준, 터치 우선(마우스도 됨).
- 구조: `<script id="gm-meta">`(공통 GameMeta, `_common/meta.js`와 바이트 동일) → `<script id="sd-sim">`(순수 시뮬레이션 SDSim, 모든 수치는 `CFG` 한곳) → `<script id="sd-game">`(그리기·입력·소리·저장·QA 훅).
- 아트: 전부 코드로 그린다. 재질 칸(재질 9종 × 변형)과 지층 배경 띠는 시작할 때 오프스크린 캔버스에 미리 그린다(`art/direction.md`, `art/ASSETS.md`).
- 소리: WebAudio 합성음(재질별 타격·깨짐 소리 + UI 소리). 진동: `navigator.vibrate`.

## 테스트 (Node 18+, Playwright)
```
cd games/sugar-dig/src
node test/sim.test.js                 # 규칙·지도·진행 20시드 (약 2~3분). --quick = 6시드, --json out.json
LIBS=<playwright가 있는 node_modules> node test/e2e.js [outDir]    # 실제 터치 390x844 손맛·흐름 23항목
LIBS=... node test/play.js [outDir]   # 실제 터치만으로 처음 두 판 + 공방 2번 (TS=3 배속, 약 60초)
LIBS=... node test/art-shots.js       # art/shots/ 지층별 스크린샷(deviceScaleFactor 2) + sheet.jpg
```
- Playwright는 `LIBS`, `/opt/node-tools/node_modules`, `/opt/node22/lib/node_modules`, 전역 설치 순서로 찾는다.
- 테스트 화면 모음: `test/shots/play-touch.jpg`(play.js 실제 터치 10장).
- 헤드리스 fps는 합격 기준이 아니다(참고용 `__qa.fps()`).

## QA 훅 (`window.__qa`)
- `state()`, `ui()`(버튼·카드·칩 위치, 공방의 목표 안내 `nextBuy`, 카드별 금테 `gold`, 파티클 종류별 수, 토스트, 콤보, 첫 프레임 지연), `cells()`(화면 안 칸: 재질, 굴에 붙었는지, 팔 수 있는지), `cellRect(i, j)`, `feel()` / `clearFeel()`(소리·진동·연출 시각 기록).
- `reset(seed)`, `setTimeScale(x)`, `give({화폐: 양})`(설탕 가루는 `dust`), `setLevels({...})`, `setWarmth(w)`, `setCell(i, j, 재질)`, `dive(i, j)`, `phaseShop()`, `clearFx()`, `save()`, `saved()`, `storageOk()`, `fps()`.
- `runBot(profile, seconds, seed)`: `novice`, `human`, `smart`, `nearest`, `idle` (SDSim.PROFILES).

## 봇 모델 (SDSim.PROFILES)
| 봇 | 탭 간격 | 활동 | 고르기 | 사기 |
|---|---|---|---|---|
| novice | 0.35~0.9초 | 계속 | 70%는 필요한 재질과 공방 주문 재질을 3칸 안에서 노림, 나머지는 가까운 칸 | 은숟가락 먼저, 그다음 싼 것. 은숟가락을 살 수 있으면 돌아가고, 살 수 있는 카드가 있고 온기가 60% 아래이면 돌아감 |
| human | novice와 같음 | 3~15초 하고 2~8초 쉼(약 64%) | novice와 같음 | novice와 같음 |
| smart | 0.35~0.9초 | 계속 | 늘 필요한 재질을 노림(주문은 덜 쫓음), 은숟가락 최대 뒤 핵으로 직행 | 은숟가락 먼저, 살 것이 있고 온기 60% 아래이면 돌아감 |
| nearest | 0.35~0.9초 | 계속 | 늘 가장 가까운 칸 | 은숟가락 먼저 |
| idle | 안 누름 | - | - | - |
