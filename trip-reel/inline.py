"""Copy trip-reel/reel.js and the pencil plates into index.html.

Why: index.html is shared as one self-contained file (images are embedded too),
so the reel's code and its background drawings have to live inside it.
- The code goes right after the reel section, so the reel starts before the rest of the page loads.
- The plates (about 1 MB of pictures) go at the very end, so they never hold up the page.
Edit reel.js or the plates, then run:
    python3 trip-reel/inline.py
"""
import base64, json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
page = root / "index.html"
js = (root / "trip-reel" / "reel.js").read_text()
plates = {}
for name in ("marina", "underwater", "deck", "dock"):
    data = (root / "trip-reel" / "plates" / f"{name}.jpg").read_bytes()
    plates[name] = "data:image/jpeg;base64," + base64.b64encode(data).decode()


def fill(html, tag, block):
    start, end = f"<!-- TRIP REEL {tag} START -->", f"<!-- TRIP REEL {tag} END -->"
    i, j = html.index(start) + len(start), html.index(end)
    return html[:i] + "\n" + block + "\n" + html[j:]


html = page.read_text()
html = fill(html, "SCRIPT", "<script>\n" + js + "</script>")
html = fill(html, "PLATES", "<script>TripReel.setPlates(" + json.dumps(plates) + ");</script>")
page.write_text(html)
print(f"Inlined {len(js)} bytes of code and {sum(map(len, plates.values()))} bytes of plates into index.html")
