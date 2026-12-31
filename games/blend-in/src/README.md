# 감쪽같이 — 코드 안내

`index.html` 하나로 실행된다(three.js r170 포함, 외부 요청 없음). 브라우저로 열면 된다. 처음(타이틀)부터 끝 화면까지 21곳, 눈길 23개. 아트는 `../art/STYLE.md`와 `../art/shots/`를 따른다.

## 구조
`parts/`를 고친 뒤 `node build.js`로 `index.html`을 만든다. `index.html`은 직접 고치지 않는다.
| 파일 | 내용 |
|---|---|
| `parts/sim.js` | 규칙 계산: `CFG`(수치 한곳), 몸 모양과 마스크, 스미기(`soak`: 단색도 줄무늬도 뒤에 보이는 그대로. 줄무늬는 `stamp`가 줄 위치 `dx, dy`와 그때 자세를 함께 적고, 그 뒤로는 몸을 따라간다), 안 보임 %, 자석, "착"(`slam`), 들킨 이유(`explain`), 다시 톡해도 그대로인지(`settled`). DOM 없음 |
| `parts/look.js` | **아트가 바꾸는 곳**: 방별 색(`PAL`), 줄무늬(`STR`), 빛(`LIGHTS`, `ROOM_LIGHT`), 면 종류별 깊이와 겉장식(`KIND`, `DRESS`), 소품(`PROPS`, `PROP`), 간식 모형, 그림 글자(`ICON`) |
| `parts/spots.js` | 숨을 곳 데이터(단위 H, design.md의 표와 같은 좌표): 방, 간식, 시작 자리(`start`, 다시 놓은 사탕은 `again`), 색 면. `answer`는 맞는 자리 근처다. 게임이 그 둘레에서 정확한 자리를 찾아 배우는 자리의 안내, 들킨 뒤의 화살표와 점선 자리에 쓰고, 테스트도 읽는다 |
| `parts/game.js` | 진행: 방, 간식, 단계, 발소리, 안내(배우는 자리는 `follow`), 막혔을 때의 점선 자리(`rightPlace`: 25초, 또는 들킨 뒤 헛수고 두 번)와 화살표(`toward`), 선물(`socks`, `keen`, `wrap`). 시간은 `tick(dt)`로만 흐른다 |
| `parts/audio.js` | WebAudio 합성음 |
| `parts/main.js` | three.js 렌더, 배경 읽기, 입력, 연출, 방 보기, 사진첩, 저장, `window.__test`(`?test=1`일 때만) |
| `parts/shell.html` | 화면 요소와 CSS |
| `parts/three.iife.min.js` | three.module.min.js(MIT)의 export만 `window.THREE`로 바꾼 것 |
| `../../_common/meta.js` | 빌드할 때 바이트 그대로 들어간다 |

색 면이나 소품을 바꾸면 `bake.js`와 `validate.js`를 다시 돌린다. 면의 겉장식은 색 거리 4 안에서만 하고, 소품은 맞는 자리와 가짜 자리 뒤에 두지 않는다.

배경 만들기와 읽기는 `setSteps`, `readSteps`가 조각으로 나눠 프레임마다 조금씩 한다. 다 될 때까지 앞 화면이 남는다.

## 테스트
임시 파일은 `BLEND_TMP`(기본: OS 임시 폴더)에 둔다. 배경이 바뀌면 `bake.js`를 먼저 돌린다.
| 명령 | 내용 |
|---|---|
| `node test/bake.js` | 실제 화면에서 눈길별 배경 배열 저장 (390, 360) |
| `node test/validate.js [K3,L4]` | 배경 제작 규칙 8가지, 두 크기 |
| `node test/meter.js` | 막대와 화면 읽기 비교(배율 1, 2, 3), "얼음!" 뒤 남은 픽셀, 읽기 횟수 |
| `node test/reasons.js` | 들킨 이유 4가지가 사실인지 (눈길마다 400개 상태) |
| `node test/bots.js [횟수]` | 견주는 17곳과 잔칫상의 첫 눈길: 초보, 무작위, 제자리, 한 자세, 늘 눕기, 막대만, 익숙함, 기다리기. 봇은 `test/players.js` |
| `node test/runs.js [봇] [1-120]` | 초보의 전체 판(시간, 공백). 61부터는 조정에 쓰지 않는 시드. `unlucky`는 매번 들키는 판 |
| `node test/pace.js [판 수]` | 같은 초보가 실제 페이지에서 하는 전체 판 (시드 201부터) |
| `node test/gifts.js` | 선물을 얻기 전후. "눈썰미"를 쓰는 방식은 `players.js`에 적은 가정이다 |
| `node test/guide.js [횟수]` | 배우는 자리 4곳: 아무 자리에서나 안내만 따라 하면 통과하는지 |
| `node test/perf.js [CPU 느리게 배수]` | 눈길별 그리기 호출, 삼각형, 프레임당 스크립트 시간, 배경 읽기 시간 |
| `node test/touch.js` | 실제 터치: 톡과 끌기, 1:1, 팔 끝, 90% 부근의 3~15 px 끌기, 잘못 누른 입력 (390x844, 360x640) |
| `node test/words.js` | 미는 동안 %, 막대, 문구, 단추, 눈 그림이 점수와 같은지, 경계에서 떨 때, 민 채 시간이 끝날 때 (두 크기) |
| `node test/meta.js` | 들킴, 시간 초과, 새로 고침, 선물, 잔칫상, 끝, 사진 채우기, 멈춤, 탭 숨김, WebGL 끊김, 저장 막힘, 잔칫상의 새 물건 안내, 사진 크게 보기와 연타, 21/21 축하, 보자기 문구, 몸의 줄무늬가 실제 화면에서도 점수와 같은지, 채울 방의 닫기 |
| `node test/arrows.js` | 스민 줄무늬를 1~24 px 밀어 90% 미만이 되면 이유가 그 칸을 말하는지, 말대로 톡하면 바로 맞는지, 헛톡을 시키지 않는지 |
| `node test/rescue.js [횟수]` | 들킨 뒤 글, 화살표, 점선만 따라 하면 23개 눈길 모두 숨는지 |
| `node test/drags.js` | 실제 터치로 눈길 23개를 8방향 끝까지 끌기: 막히면 이유가 뜨는지, 놓은 뒤 14 px 넘게 움직이지 않는지 (오래 걸린다) |
| `node test/shots.js [scenes\|fixes]` | `test/shots/`: 눈길 23개의 시작과 정답, 주요 장면, 첫 만남 검토 뒤 고친 화면(30~51번) |
