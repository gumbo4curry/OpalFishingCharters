# Turn any picture into a graphite pencil sketch (the classic "colour dodge" trick):
# grayscale -> invert -> blur -> dodge-blend over the gray image, then add paper grain.
import sys, numpy as np
from PIL import Image, ImageFilter, ImageOps
src, dst, strength = sys.argv[1], sys.argv[2], float(sys.argv[3])
gamma = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0   # >1 darkens a washed-out picture
im = ImageOps.autocontrast(Image.open(src).convert('L').resize((1080, 1920), Image.LANCZOS), cutoff=1)
g = np.asarray(im).astype(np.float32)
blur = np.asarray(Image.fromarray(255 - g.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32)
sketch = np.clip(g * 255.0 / np.maximum(1, 255 - blur), 0, 255)
# keep some of the original tone so dark areas read as shading, not empty outlines
tone = 0.55 * 255 + 0.45 * g
out = sketch * strength + g * (1 - strength)
out = out * (tone / 255.0) ** 0.6
# gentle cross-hatch in the darker regions
yy, xx = np.mgrid[0:1920, 0:1080]
hatch = ((xx + yy) % 9 < 1) * (g < 110) * 35 + ((xx - yy) % 11 < 1) * (g < 60) * 35
out = out - hatch
rng = np.random.default_rng(3)
out = out + rng.normal(0, 2, out.shape)        # light paper grain (heavy grain makes the file much bigger)
out = 255 * (np.clip(out, 0, 255) / 255) ** gamma
out = np.clip(out * 0.94 + 241 * 0.06, 0, 255) # lift toward the paper tone
Image.fromarray(out.astype(np.uint8)).save(dst, quality=60, optimize=True, progressive=True)
