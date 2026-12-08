---
description: 한 개발 사이클 실행 (계획 → 위임 → 검수 → 기록 → 보고)
---
CLAUDE.md의 작업 사이클을 한 번 수행해라.

1. `docs/VISION.md`, `board/SPRINT.md`, `board/OWNER_QUEUE.md`를 읽고 오너의 답변(`ANSWER:` 줄)이 있으면 반영한다.
2. SPRINT의 미완료 항목 중 우선순위가 높은 것부터, 담당 서브에이전트에게 위임한다. 독립 작업은 병렬로.
3. 결과를 비전/스펙/완료 조건에 비추어 검수하고, 코드 변경은 `qa`에게 검증시킨다.
4. SPRINT 체크박스, BACKLOG, DECISIONS를 갱신하고 커밋한다.
5. SPRINT가 비었거나 끝났으면 `/plan-sprint`를 먼저 수행한다.
6. 마지막에 `/report`를 수행한다.

추가 지시: $ARGUMENTS
