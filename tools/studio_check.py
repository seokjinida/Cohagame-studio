"""저장소 루트에서 python3 tools/studio_check.py [게임ID] 실행."""
import re
import sys
from pathlib import Path

errors = []


def read(path):
    try:
        data = Path(path).read_bytes()
        if data.strip():
            return data
    except OSError:
        pass
    errors.append(f"누락 또는 빈 파일: {path}")
    return b""


for name in ("AGENTS.md", "CLAUDE.md", "docs/AGREEMENTS.md", "docs/DECISIONS.md", "docs/WORKFLOW.md"):
    read(name)
for role in "planner engineer ui-designer artist qa marketer".split():
    read(f".claude/agents/{role}.md")

records = {}
for line in read("games/INDEX.md").decode("utf-8", "replace").splitlines():
    cells = [s.strip() for s in line.strip().strip("|").split("|")]
    if len(cells) >= 4 and re.fullmatch("[a-z][a-z0-9-]*", cells[0]) and cells[2] != "단계":
        if cells[0] in records:
            errors.append(f"색인 중복: {cells[0]}")
        records[cells[0]] = cells[3]

html = read("index.html").decode("utf-8", "replace")
games = re.search(r"\bGAMES\s*=\s*\[(.*?)\]\s*;?", html, re.S)
cards = {}
for entry in re.findall(r"\{([^{}]+)\}", games[1] if games else ""):
    fields = dict(re.findall(r"""['"]?\b(id|status)['"]?\s*:\s*['"]([^'"]+)['"]""", entry))
    if "id" not in fields or "status" not in fields:
        errors.append("카드 ID 또는 상태 누락")
        continue
    if fields["id"] in cards:
        errors.append(f"카드 중복: {fields['id']}")
    cards[fields["id"]] = fields["status"]
if not records or not cards:
    errors.append("색인 또는 GAMES 목록을 읽지 못했습니다.")
for key, state in records.items():
    expected = {"폐기": "폐기", "오너 판정 대기": "판정 대기"}.get(state)
    if expected and cards.get(key) != expected:
        errors.append(f"{key}: 색인 {state}, 카드 {cards.get(key, '없음')}")
for key in sorted(cards.keys() - records.keys()):
    errors.append(f"색인에 없는 카드: {key}")

if len(sys.argv) > 1:
    key = sys.argv[1]
    if len(sys.argv) != 2 or key not in records:
        errors.append("색인에 등록된 게임 ID 하나를 지정하세요.")
    else:
        root = Path("games") / key
        for name in ("design.md", "src/README.md", "art/STYLE.md", "art/ASSETS.md",
                     "qa/tests.md", "qa/bugs.md", "qa/ux.md"):
            read(root / name)
        if not any(p.is_file() for p in (root / "ui").rglob("*")):
            errors.append(f"UI 자료 누락: {root}/ui/")
        read(f"thumbs/{key}.jpg")
        if read("games/_common/meta.js") not in read(root / "src/index.html"):
            errors.append(f"{key}: 공통 메타 모듈 바이트 불일치")

if errors:
    print(*errors, sep="\n", file=sys.stderr)
    sys.exit(1)
print(f"구조 점검 통과 · 색인 {len(records)}개 · 카드 {len(cards)}개")
