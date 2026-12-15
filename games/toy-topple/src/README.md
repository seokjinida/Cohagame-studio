# 와르르 토이박스 (toy-topple) — 실행·테스트

## 파일
- `index.html` — 게임 전체(HTML 한 장). Claude 아티팩트로 그대로 게시한다.
  - three@0.170.0, cannon-es@0.20.0을 importmap으로 `cdn.jsdelivr.net`에서 불러온다. 그 외 네트워크 요청 없음.
  - 모든 수치는 스크립트 앞쪽 `CFG` 블록, 레벨 배치는 `LEVELS` 배열에 모여 있다.
  - 그래픽은 모두 코드로 만든다(외부 이미지·모델 없음). 아트 방향은 `../art/direction.md`, 요소 목록은 `../art/ASSETS.md`. 장면 코드는 `RENDERER / SCENE`(텍스처·조명·방·스탠드), `makeDesk`/`makeBooks`/`makeBlock`/`makeRobot`, `cannon`, `burst`(파티클)에 있다. 화면 요소만 바꾸며 물리 몸체·레벨·조준·수치와는 분리되어 있다.
- `test/harness.js` — Playwright 공통 하네스(가짜 origin으로 페이지를 띄우고, CDN URL을 로컬 npm 패키지로 대체).
- `test/e2e.js` — 폰 에뮬레이션(390×844, 터치) 종단 테스트.
- `test/rules.js` — 규칙·밸런스 테스트(궤적 정확도, 재질·탄, 함정 로봇, sleep, 13레벨 별 3개 재현, 업그레이드 체감: 화약 돌 파괴 횟수·예비탄 슬롯·조준경 궤적 길이).
- `test/search.js` — 레벨별 별 3개 해법 자동 탐색(격자 탐색). 결과는 `test/solutions.json`에 옮겨 둔다.
- `test/solutions.json` — 레벨별 별 3개 해법(yaw°, 힘 0~1, 탄 종류). 모두 화면 가운데(좌우 여유 125px 이상)에서 시작한 정수 px 드래그로 낼 수 있는 값(yaw 0.2° 단위, 힘 1/150 단위)이다. 가장자리 근처에서 시작하면 좌우 곡선이 가팔라져 화면 끝에서 ±25°에 닿는다(`dragYaw`, B-19).
- `test/human.js` — 사람형 봇(폰 터치 기준). 손가락 흔들림 좌우 ±20px·아래 ±18px(`JYPX`/`JPPX`), 미리 시뮬레이션하지 않고 보이는 결과(사라진 로봇, 움직인 로봇)만 보고 다음 샷을 고름, 가끔 의도 대신 로봇을 바로 겨눔(팁 없음 50%·팁 30%·튜토리얼 15%, 판마다 절반, 화살표가 보이면 0), 다음 샷까지 3.5~6초. 시드마다 클리어할 때까지 판을 반복해 첫 판 클리어율·시도 수·별 3개 비율·남은 로봇·초보 플레이 시간을 낸다. `POL=human,direct`로 같은 흔들림의 지름길(로봇 바로 겨누기)도 잰다. `DEBUG=1`이면 실패한 판의 샷을 찍는다.
- `test/robust.js` — 손 오차 견고성 측정(QA 모델: 발사마다 yaw ±1.5°, 힘 ±0.05, 정수 px로 반올림). 정책: direct(남은 첫 로봇 조준), rdirect(남은 로봇 중 무작위 조준), box(폭죽 상자 조준), expert(기록 해법 + 남은 탄 재탐색). 환경변수 `JY`/`JP`로 오차 크기, `UPG='{"spare":1}'`로 업그레이드 상태를 바꿔 측정.

## 실행
- 폰/브라우저: `index.html`을 아티팩트로 게시하거나, 아무 정적 서버로 열면 된다(인터넷 필요: jsDelivr).
- `file://`로 직접 열어도 동작하지만 브라우저에 따라 localStorage가 막힐 수 있다(그래도 메모리 저장으로 플레이됨).

## 테스트 준비 (한 번)
헤드리스 브라우저가 CDN에 못 갈 수 있으므로 같은 버전을 로컬에 설치하고 경로를 `LIBS`로 넘긴다.
```
mkdir -p /tmp/tt-libs && cd /tmp/tt-libs && npm init -y && npm i three@0.170.0 cannon-es@0.20.0
```
Playwright(Chromium)가 설치되어 있어야 한다. WebGL은 SwiftShader 옵션으로 켠다(하네스에 포함).

## 테스트 실행
```
cd games/toy-topple/src
LIBS=/tmp/tt-libs/node_modules node test/e2e.js [스크린샷폴더]
LIBS=/tmp/tt-libs/node_modules node test/rules.js
LIBS=/tmp/tt-libs/node_modules node test/search.js 1,2,3     # 해법 탐색(느림, 레벨당 수 분)
LIBS=/tmp/tt-libs/node_modules POL=human,direct node test/human.js 1,2,3 20 [결과.json]   # 사람형 봇(레벨당 수 초)
LIBS=/tmp/tt-libs/node_modules POL=direct,rdirect,box,expert node test/robust.js 1,2,3 40 [결과.json]   # 견고성(느림)
```

## 디버그 훅 `window.__tt` (게임 동작에는 영향 없음)
- `__tt.load(n)` 레벨 n(1~13) 시작(인트로·안정화 1초 건너뜀), `__tt.map()`, `__tt.title()`
- `__tt.fire(yawDeg, power01, type)` 발사(yaw: +가 오른쪽, power 0~1 → 레벨 속도 범위, 기본 10~28)
- `__tt.preview(yaw, power01)` 궤적 미리보기 점, `__tt.state()` 상태 요약, `__tt.robot(i)` 로봇 상세
- `__tt.hold(true)` 실시간 진행 정지, `__tt.simulate(sec)` 로직을 동기로 sec초 진행(테스트용)
- `__tt.wake(i)` 로봇 i 깨우기, `__tt.tip(i)` 로봇 i를 눕히기(일어서기 테스트용), `__tt.fireBoxPos()` 남은 폭죽 상자 위치, `__tt.unlockAll()`, `__tt.save` 저장 객체, `__tt.blocksInfo()` 블록 목록(재질·hp·위치), `__tt.ui()` 화면 표시 상태(팁·토스트·업그레이드 칩·탄 트레이·목표 표시), `__tt.scopeView(yaw, power01)` 조준경 표시(범위 원·"!" 수·걸을 길 점 수), `__tt.ghosts()` 로봇별 투시 실루엣 여부, `__tt.dragYaw(dx, sx)` 좌우 드래그 → yaw, `__tt.aimNow()` 현재 조준(yaw·힘), `__tt.failTimes(n, k)` 레벨 n의 이번 실행 실패 횟수 설정, `__tt.hintState()` 자동 힌트 상태(실패 수·켜짐·화살표 대상 위치)
- 저장 키는 `toy-topple.v2`(버전 2). 구버전 `toy-topple.v1`은 소리 설정만 읽는다. 테스트 하네스의 `open({ initSave, initSaveKey })`로 시작 저장을 넣을 수 있다.
