"""Copy the tool's code into index.html (guest page) and desk.html (concierge desk).

Why: each page stays one self-contained file, like the trip reel already does.
Edit the files in tool/, then run:
    python3 tool/build.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent


def fill(page, tag, names):
    path = root / page
    html = path.read_text(encoding="utf-8")
    start, end = f"<!-- {tag} START -->", f"<!-- {tag} END -->"
    i, j = html.index(start) + len(start), html.index(end)
    code = "\n".join((root / "tool" / n).read_text(encoding="utf-8") for n in names)
    assert "</script" not in code.lower(), "the code must not contain a closing script tag"
    path.write_text(html[:i] + "\n<script>\n" + code + "</script>\n" + html[j:], encoding="utf-8")
    print(f"{page}: {len(code)} characters of code")


fill("index.html", "GUEST TOOL", ["catalog.js", "core.js", "guest.js"])
fill("desk.html", "DESK TOOL", ["catalog.js", "core.js", "kpi.js", "desk.js"])
