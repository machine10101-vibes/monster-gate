"""Lay the sheets of two versions side by side, a few sets to a page.

    python3 agent-logs/armor-fit/pages.py <before-dir> <after-dir> <out-dir>

Each set is a row: before on the left, after on the right, each with its front, side and back over its close-ups
(head, chest, arm, legs). The directories hold what sheets.mjs wrote.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

BEFORE, AFTER, OUT = sys.argv[1:4]
NAMES = {
    'starter': ('Starter sets', 'novicecloth noviceleather squiremail recruitplate footpad'),
    'metals-1': ('Metal armor', 'copper iron steel mithril'),
    'metals-2': ('Metal armor', 'adamite titanium platinum rune dragonite'),
    'budge': ("Budge's sets", 'budgecloth budgeleather budgeset'),
    'darksycle': ('Dark Syce and Blackrock', 'darkcloth darkleather darksyceset blackrockset'),
    'grandiose': ('Grandiose', 'grandiosecloth grandioseleather grandioseset'),
    'varkarn': ('Varkarn', 'varkarncloth varkarnleather varkarnset'),
    'morrowgaunt': ('Morrowgaunt', 'morrowgauntcloth morrowgauntleather morrowgauntset'),
    'bellwarden': ('Bellwarden', 'bellwardencloth bellwardenleather bellwardenset'),
    'velthra': ('Velthra', 'velthracloth velthraleather velthraset'),
    'skyrend': ('Skyrend', 'skyrendcloth skyrendleather skyrendset'),
    'quagmaw': ('Quagmaw', 'quagmawcloth quagmawleather quagmawset'),
    'grimthresh': ('Grimthresh', 'grimthreshcloth grimthreshleather grimthreshset'),
    'sobekar': ('Sobekar', 'sobekarcloth sobekarleather sobekarset'),
    'giants': ('Cyclops and Magma', 'cyclopsset magmaset'),
    'volcanum': ('Volcanum', 'volcanumcloth volcanumleather volcanumset'),
    'yeti': ('Yeti', 'yeticloth yetileather yetiset'),
    'rex-raptor': ('Rex and Raptor', 'rexcloth rexleather rexset raptorcloth raptorleather'),
    'tiger-pirate': ('Tiger and Pirate', 'tigercloth tigerleather piratecloth pirateset'),
    'demon-holy': ('Demon, Holy and Noctyr', 'demonset holyset noctyrset'),
    'robes-1': ('Woven robes', 'meadowrobes highlandrobes frostfleecerobes'),
    'robes-2': ('Woven robes', 'stormfleecerobes moonfleecerobes starfleecerobes'),
    'furs': ('Furs', 'bearfurs colossusfurs rimefurs tigerfurs wolffurs'),
}
os.makedirs(OUT, exist_ok=True)


def font(size):
    for f in ('DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    return ImageFont.load_default(size)


BG, INK = (28, 32, 44), (240, 236, 224)
W = 900  # one side of a row
SCALE = W / 1680


def side(path):
    im = Image.open(path).convert('RGB')
    ImageDraw.Draw(im).rectangle((0, 0, 260, 26), fill=(74, 84, 104))  # the sheet's own label
    full = im.crop((0, 0, 1680, 560)).resize((W, round(560 * SCALE)), Image.LANCZOS)
    close = im.crop((0, 560, 1680, 980)).resize((W, round(420 * SCALE)), Image.LANCZOS)
    out = Image.new('RGB', (W, full.height + close.height + 4), BG)
    out.paste(full, (0, 0))
    out.paste(close, (0, full.height + 4))
    return out


def page(name, title, ids):
    rows = [(i, side(f'{BEFORE}/{i}.jpg'), side(f'{AFTER}/{i}.jpg')) for i in ids]
    h = rows[0][1].height
    img = Image.new('RGB', (W * 2 + 30, 64 + len(rows) * (h + 44) + 6), BG)
    d = ImageDraw.Draw(img)
    d.text((10, 14), f'{title}: before', fill=INK, font=font(30))
    d.text((W + 30, 14), 'after', fill=INK, font=font(30))
    for k, (i, a, b) in enumerate(rows):
        y = 64 + k * (h + 44)
        d.text((10, y + 6), i, fill=(190, 196, 214), font=font(20))
        img.paste(a, (5, y + 36))
        img.paste(b, (W + 25, y + 36))
    img.save(f'{OUT}/{name}.jpg', quality=86, optimize=True)


used = set()
for name, (title, ids) in NAMES.items():
    ids = ids.split()
    used.update(ids)
    page(name, title, ids)

# The relic helms: only the head changes.
relics = sorted(f[:-4] for f in os.listdir(AFTER) if f.startswith('relic'))
Q = 220
img = Image.new('RGB', (4 * (Q * 2 + 14) + 10, 64 + -(-len(relics) // 4) * (Q + 34)), BG)
d = ImageDraw.Draw(img)
d.text((10, 14), 'Relic helms: before (left) and after (right)', fill=INK, font=font(28))
for k, i in enumerate(relics):
    x, y = 8 + (k % 4) * (Q * 2 + 14), 64 + (k // 4) * (Q + 34)
    d.text((x, y), i[5:], fill=(190, 196, 214), font=font(16))
    for j, folder in enumerate((BEFORE, AFTER)):
        img.paste(Image.open(f'{folder}/{i}.jpg').crop((0, 560, 420, 980)).resize((Q, Q), Image.LANCZOS), (x + j * (Q + 2), y + 24))
img.save(f'{OUT}/relic-helms.jpg', quality=88, optimize=True)

missing = sorted(f[:-4] for f in os.listdir(AFTER) if f.endswith('.jpg') and not f.startswith('relic') and f[:-4] not in used)
print(len(used), 'sets and', len(relics), 'relic helms on', len(NAMES) + 1, 'pages;', 'not on a page:', missing or 'none')
