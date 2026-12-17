"""Copy trip-reel/reel.js into index.html between the TRIP REEL markers.

Why: index.html is shared as one self-contained file (images are embedded too),
so the reel's code has to live inside it. Edit reel.js, then run:
    python3 trip-reel/inline.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
page = root / "index.html"
js = (root / "trip-reel" / "reel.js").read_text()
html = page.read_text()
start, end = "<!-- TRIP REEL SCRIPT START -->", "<!-- TRIP REEL SCRIPT END -->"
i, j = html.index(start) + len(start), html.index(end)
page.write_text(html[:i] + "\n<script>\n" + js + "</script>\n" + html[j:])
print("Inlined", len(js), "bytes of reel.js into index.html")
