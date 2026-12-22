# AGENTS.md — 코덱스(Codex) 등 다른 AI 에이전트용 안내

이 저장소는 AI 팀이 운영하는 모바일 게임 스튜디오다. 규칙은 다른 에이전트와 같다.

## 가장 먼저 읽을 것 (이 순서로)
1. `docs/AGREEMENTS.md` — 오너와 합의한 규칙. **정본**이다. 다른 문서와 충돌하면 이것을 따른다.
2. `CLAUDE.md` — 운영 규칙: 팀 구성, 문서 구조, 작업 사이클, 품질 기준, 커밋 규칙.
   - 이 파일의 "디렉터" 규칙은 메인 에이전트인 너에게도 그대로 적용된다.
3. `docs/DECISIONS.md` — 팀 내부 결정. 특히 다음을 참고한다.
   - D-002: 물리 퍼즐 합격선
   - D-004, D-022: 플레이 시간·진행 기준
   - D-009: 손맛 점검
   - D-013: 사람형 봇
   - D-014: 아트 단계
   - D-016: 디깅 핵심
4. `docs/WORKFLOW.md` — 단계별 실행 절차.
5. `games/INDEX.md` — 게임 목록과 상태.

## 역할
- 역할 정의는 `.claude/agents/<역할>.md`에 있다: planner, engineer, ui-designer, artist, qa, marketer.
- 서브에이전트를 쓸 수 없으면, 해당 역할의 파일을 읽고 그 역할의 규칙과 수정 범위를 지키며 순서대로 수행한다. 순서는 기획 → 아트 방향·UI 설계 → 구현 → 화면 다듬기 → QA → UX 직관성 검토다.
- QA는 구현과 분리해서 냉정하게 다시 검증한다. 구현 때 낸 수치를 그대로 믿지 않는다.
- UX 직관성 검토는 설계 문서와 코드를 보지 않은 새 서브에이전트나 새 세션에 맡긴다. 이미 규칙을 아는 에이전트가 대신할 수 없다. 방법은 `.claude/agents/qa.md`에 있다.
- 검증 뒤에 고친 것이 있으면 배포 전에 QA가 다시 확인한다.

## 오너와 대화
- 답은 짧게, 물어본 것만 한다. 요청하지 않은 대안은 제시하지 않는다.
- 무조건 동의하지 않고 냉정하게 평가한다.
- 확정된 내용만 기록한다. 오너와 규칙이 확정되면 `docs/AGREEMENTS.md`에 기록한다.
- 새 MVP는 오너가 승인할 때에만 시작한다. 클로드와 코덱스는 오너 승인을 받으면 서로 다른 게임 폴더에서 동시에 만들 수 있다.

## 게임 파일과 테스트
- 각 게임은 HTML 한 장이다: `games/<id>/src/index.html`.
  - 3D 게임은 three@0.170.0을 쓰고, 일부 게임은 cannon-es@0.20.0도 쓴다. 둘 다 jsDelivr에서 불러온다.
  - 공통 메타 모듈 `games/_common/meta.js`는 게임 안에 바이트 단위로 똑같이 넣는다.
- 테스트는 `games/<id>/src/test/`에 있다. 사용법은 각 게임의 `src/README.md`를 본다.
- Playwright 테스트는 CDN 주소를 로컬 라이브러리로 바꿔 쓴다. 준비 방법:
  ```
  npm install --prefix /opt/libs playwright three@0.170.0 cannon-es@0.20.0
  npx --prefix /opt/libs playwright install --with-deps chromium
  export LIBS=/opt/libs/node_modules
  ```
- 브라우저 옵션은 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`이고, 화면은 390x844 터치폰 기준이다.

## 배포 (GitHub Pages)
- `main` 브랜치에 반영되면 https://seokjinida.github.io/Cohagame-studio/ 에 배포된다.
- 게임을 내놓거나 판정이 바뀌면 다음 셋을 함께 갱신한다.
  - 루트 `index.html`의 `GAMES` 목록
  - 썸네일 `thumbs/<id>.jpg` (240x520, 게임 타이틀 화면)
  - `games/INDEX.md`
- 오너용 보고는 `reports/LATEST.md`에 쓴다.

## 커밋
- 형식은 `[역할] 요약`이다. 예: `[engineer] 점프 로직 구현`. 작은 단위로 자주 커밋한다.

## 다른 에이전트와 함께 쓰기
- 이 저장소는 다른 AI 에이전트도 함께 작업한다.
- 작업 전에 최신 `main`을 받는다.
- 오너가 맡기지 않은 게임 폴더는 수정하지 않는다.
- 공용 파일(`index.html`, `games/INDEX.md`, `docs/`, `reports/`)은 바꾸기 직전에 다시 받아서 충돌을 피한다.
