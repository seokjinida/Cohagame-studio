# 진행 보고 — 2026-12-25

**한 줄 요약**: 야시장 포차를 규칙이 이해되도록 고쳐 다시 배포했습니다. 게임 목록: https://seokjinida.github.io/Cohagame-studio/

## 이번 사이클 결과
| 게임 | 한 일 | 근거 (파일/커밋) |
|---|---|---|
| night-market | 새 규칙을 밤마다 하나씩 열고, 엽전과 가게를 없애고, 요리 규칙과 안내를 다시 만듦. 재료가 안 보이던 버그 수정 | games/night-market/design.md, D-024 |
| reef-rush (코덱스) | 게임 목록 문서에 등록 | games/INDEX.md |

## QA 결과
| 게임 | 통과 | 실패 | 확인 못 함 | 남은 버그 |
|---|---|---|---|---|
| night-market | QA 재확인 (부하를 준 전체 플레이 40번에서 재료 안 보임 0번) | UX 직관성 검토 7회 모두 불합격. 마지막에 막힌 도구 설명은 고쳤고, 추가 검토 없이 배포하는 것을 오너가 승인 | 실제 휴대폰, 고친 도구 설명을 처음 보는 사람이 이해하는지 | S4 2개 (B-22, B-23) |

## 오너 판정 대기
toy-topple, frost-camp, lawn-revive, moving-day, mudflat-dig, alley-cats, alley-cats-2, night-market, demolition-rush(코덱스), demolition-rush-2(코덱스), overdrive(코덱스), reef-rush(코덱스)

## 막힌 작업
| 게임 | 막힌 이유 |
|---|---|
| 없음 | |
