# Tiles shots into one picture: python3 sheet.py <tag> <out.jpg> name name ...  (COLS=3, W=640)
import os, sys
from PIL import Image
tag, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
cols = int(os.environ.get('COLS', 3)); w = int(os.environ.get('W', 640)); h = w * 9 // 16
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots')
sheet = Image.new('RGB', (cols * w, ((len(names) + cols - 1) // cols) * h))
for i, n in enumerate(names):
    sheet.paste(Image.open(os.path.join(d, f'{tag}-{n}.jpg')).resize((w, h)), ((i % cols) * w, (i // cols) * h))
sheet.save(out if os.path.isabs(out) else os.path.join(d, out), quality=82)
