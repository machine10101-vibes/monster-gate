import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = int(sys.argv[1]) if len(sys.argv) > 1 else 3
src = Image.open('src/ui/title-logo.jpg').convert('RGB').resize((1200, 800), Image.LANCZOS)
a = np.asarray(src).astype(np.float32)
lum = a.max(axis=2)
obj = Image.fromarray(((lum >= 40) * 255).astype(np.uint8))
grow = obj
for _ in range(R): grow = grow.filter(ImageFilter.MaxFilter(9))
pad = Image.fromarray(np.pad(np.array(grow), 1, constant_values=0)).copy()
ImageDraw.floodfill(pad, (0, 0), 128)
filled = Image.fromarray(((np.array(pad)[1:-1, 1:-1] != 128) * 255).astype(np.uint8))
shrink = filled
for _ in range(R): shrink = shrink.filter(ImageFilter.MinFilter(9))
solid = np.array(shrink.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
soft = np.clip((lum - 6) / 40, 0, 1)
alpha = np.maximum(solid, soft)
safe = np.maximum(alpha, 1e-3)[..., None]
rgb = np.where(alpha[..., None] > 0.02, np.clip(a / safe, 0, 255), 0)
img = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')
img.save('src/ui/title-logo.webp', 'WEBP', quality=88, method=6)
bg = Image.new('RGBA', img.size, (40, 90, 60, 255))
for y in range(0, 800, 40):
    ImageDraw.Draw(bg).rectangle([0, y, 1200, y + 20], fill=(70, 130, 170, 255))
bg.alpha_composite(img); bg.convert('RGB').resize((600, 400)).save(sys.argv[2])
