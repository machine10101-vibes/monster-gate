"""Before and after sheets from two runs of film.mjs: python3 sheets.py <before-dir> <after-dir> <out-dir> [names.json]

One row for each attack: the frames of the blow before on the left, after on the right. Attacks that are new have no row
here (see ingame.mjs for those). A plain attack that now has more than one stroke is shown with its first.
"""
import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont

before, after, out = sys.argv[1:4]
CALLED = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {}
os.makedirs(out, exist_ok=True)
FW, FH, PER = 264, 198, 9
SHOWN = (0, 2, 3)
KEEP = len(SHOWN)
BIG = ImageFont.load_default(size=20)
SMALL = ImageFont.load_default(size=15)


def frames(path):
    """The six pictures of a strip (winding up, about to strike, strikes, lands, follows through, recovers), without its caption."""
    im = Image.open(path).convert('RGB')
    w = im.width / 6
    top = im.height - round(w * 3 / 4)
    return [im.crop((round(i * w), top, round((i + 1) * w), im.height)).resize((FW, FH), Image.LANCZOS) for i in SHOWN]


names = [f[:-4] for f in sorted(os.listdir(before)) if f.endswith('.jpg')]
rows = []
for name in names:
    now = f'{after}/{name}.jpg'
    if not os.path.exists(now):
        print('no after for', name)
        continue
    rows.append((name, frames(f'{before}/{name}.jpg'), frames(now)))
W = FW * KEEP * 2 + 30
for s in range(0, len(rows), PER):
    part = rows[s:s + PER]
    sheet = Image.new('RGB', (W, 34 + len(part) * (FH + 26)), (18, 18, 24))
    d = ImageDraw.Draw(sheet)
    d.text((8, 6), 'BEFORE', fill=(255, 190, 120), font=BIG)
    d.text((FW * KEEP + 38, 6), 'AFTER', fill=(140, 255, 170), font=BIG)
    for r, (name, old, new) in enumerate(part):
        y = 34 + r * (FH + 26)
        kind, attack = name.split('.')
        d.text((8, y + 2), f'{CALLED.get(kind, kind)} · {attack}', fill=(230, 230, 235), font=SMALL)
        for side, shown in ((0, old), (FW * KEEP + 30, new)):
            for i, f in enumerate(shown):
                sheet.paste(f, (side + i * FW, y + 22))
    sheet.save(f'{out}/before-after-{s // PER + 1:02d}.jpg', quality=84)
print(len(rows), 'attacks on', -(-len(rows) // PER), 'sheets')
