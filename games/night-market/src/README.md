# 야시장 포차 — 코드 안내

한 파일 게임: `index.html` (2D 캔버스, 외부 파일·CDN 없음). 빌드 단계 없이 브라우저로 열면 된다.

## 구조 (index.html 안의 스크립트 3개)
| 블록 | 내용 |
|---|---|
| `<script id="gm-meta">` | `games/_common/meta.js`를 바이트 그대로 넣은 GameMeta (저장, 토스트, 소리 토글) |
| `<script id="nm-sim">` | 순수 시뮬레이션 `window.NMSim` (DOM 없음, Node에서도 돈다). 모든 수치는 맨 앞 `CFG`. 난수는 상태 안의 mulberry32(`st.rs`)라 상태 JSON만으로 이어진다 |
| `<script id="nm-game">` | 심볼 그리기(ART), 저장, 소리(WebAudio 합성), 배치, 배경, 애니메이션 타임라인, 입력, 화면(시트·카드), `window.__qa` |

시뮬레이션 흐름: `create(seed)` → `begin` → `spin` → (`swap`/`respin` 도구) → `cook`(요리 계획 `plan` → 내기 → 남은 요리 보온대/팔기 → 인내 → 새 손님 → 카드) → `pick`/`skip` → … → 밤 끝 `result` → `next` → `shop`(`trim`, `buy`) → `leaveShop` → … → `won`/`over`.
- `plan(board, unlocked, want)`: 이어진 칸의 레시피를 점수 순으로 반복 요리(연쇄 포함). `wanted(st)`가 주문 보호에 쓰인다.
- 이벤트는 `st.events`에 쌓이고 화면의 `playEvents()`가 시간 순서대로 애니메이션·소리·진동으로 바꾼다. 모든 행동 직후 `persist()`가 저장한다.
- 봇: `makeBot('smart'|'random')`, `runBot(kind, seed)`. 사람형 초보 봇은 `test/human.js`(화면과 같은 `CFG.anim` 시간 사용).

## 조작 (탭만)
- 돌리기(아래 가운데 큰 버튼). 도구가 있으면 돌린 뒤 버튼이 "요리!"로 바뀌고, 집게(누르고 이웃 칸 두 개 탭) / 다시 담기(누르고 줄 탭)를 쓸 수 있다.
- 판 사이 시트: 카드 탭으로 고르기, 재료 빼기는 카드 → 바구니 줄의 재료 탭, 넘기기.
- 말풍선 탭 = 그 요리 조합식, 철판 칸 탭 = 그 재료/요리. 레시피·바구니 버튼. 카드 화면 버튼은 연 터치 직후 350 ms 동안 무시(유령 클릭 방지).

## 테스트 (`src/`에서 실행)
라이브러리: `LIBS=<node_modules>` (playwright). Chromium은 `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` → 시스템 Chrome 순서로 찾고, `CHROME=<경로>`로 바꿀 수 있다.

| 파일 | 내용 | 시간 |
|---|---|---|
| `test/sim.test.js [--quick]` | M0 메타 동일, R1–R14 규칙(이웃, 연쇄, 주문 보호, 내기·보온대·팔기, 인내·떠남, 등불·끝, 도구, 고르기, 장보기, 아무거나, 저장/불러오기), P1 smart vs random, P2 한 판 길이·첫 요리, P3 초보 승률·실패 이유, P4 무작위 고르기 비교 | 전체 약 1분 30초, quick 30초 |
| `test/human.js [n]` | 사람형 초보 봇. `FIRST=21` 시드 묶음, `VERBOSE=1`, `PICK=random` | 20시드 약 15초 |
| `test/gaps.js [묶음]` | 시드 1–120 묶음별 중앙값, 엄격 간격 45초 이하, 첫 내기 60초, 승률 + 봇 비교. `NO_BOTS=1` | 약 2분 |
| `test/e2e.js [dir]` | 390x844·360x640 실제 CDP 터치: 처음 화면, 첫 밤, 돌리기 반응, 첫 요리+내기, 고르기·넘기기, 새로고침 후 이어서, 집게·다시 담기, 재료 빼기, 마감·장보기(정리·사기)·다음 밤, 수첩·바구니·말풍선, 끝 화면·다시 하기, 모든 터치 100 ms, 진동, 가로 안내, 콘솔 오류 / 저장소 막힘 / 스크립트 오류 화면 | 약 2분 |
| `test/touch.js [seed] [dir]` | 터치만으로 한 판 끝까지(봇은 결정만), 모든 행동 저장 확인, 반응 시간, 콘솔 오류 | 약 3분 |
| `test/layout.js [dir]` | 360x640·375x667·390x844: HUD·철판·버튼 겹침, 버튼 크기, 손님 5명 말풍선, 손보기, 시트 46% 이하·카드, 마감·장보기(스크롤로 닿음)·끝·수첩·바구니, 코치, 가로 안내 | 약 1분 |
| `test/art-shots.js [dir]` | `art/shots/` 다시 만들기 | 약 40초 |

`load-sim.js`는 index.html에서 `gm-meta`, `nm-sim` 블록을 꺼내 Node vm에서 돌린다. `NM_SIM_JS=<파일>`이면 그 파일을 시뮬레이션으로 쓴다(수치 실험용). `harness.js`는 `NM_SRC=<다른 빌드>`로 다른 index.html을 띄운다.

## 반응 시간 기록
`__qa.feel()`의 각 항목: `lat` = 입력 → 첫 화면 효과 적용(게임 자체 지연), `frameLat` = 입력 → 다음 프레임, `fx`/`snd`/`vib` = 같이 나간 효과. SwiftShader 값이며 실제 기기 값이 아니다.

## QA 훅 (`window.__qa`)
`reset(seed, preset, {noTips})` (preset: `tools` 셋째 밤 도구 2개씩, `pick`, `result`, `shop`, `late` 마지막 밤, `end`), `state()`, `ui()`(버튼·칸·자리·카드 사각형), `sync()`(상태를 바꾼 뒤 화면 다시 맞춤), `reopen()`(고르기 시트 다시 열기), `speed(k)`, `idle()`, `feel/clearFeel`, `save()`, `layout()`, `sprites()`, `sim`, `st`.
