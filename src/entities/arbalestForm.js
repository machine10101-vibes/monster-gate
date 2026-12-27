import {
  BARREL, EMBER, FACE, FINE, IRON, JAW, K, LEATHER, SKIN, WOOD, belt, bootC, bootOf, dwarfEye, faceC, gloveOf, hairC, jawOf, joinDwarf, leather, mailC, mawAt, neck, plait, plaitC, shinOf, skullOf, thighOf, way,
} from './dwarfForm.js';
import { black, blue, bronze, edge, mark, peak } from './delvePaint.js';
import { ell, hoop, horn, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, cut, fist, foreArm, hide, lit, skinC, upperArm, worked } from './manForm.js';
import { lapped, solid, steel } from './plateForm.js';

/**
 * The Blackrock Arbalest, carved in pieces over the dwarf of src/entities/dwarfForm.js: a soot-black cowl with an iron band
 * about it, slagglass over one eye, a quilted coat to his knees, a scarf the colour of old blood, an ash-grey beard in two plaits with the points of
 * quarrels on the ends, and on his back a pavise, the tall shield a crossbowman loads behind, with the Delve's mark on it. His
 * arbalest is black iron, spanned by a crank on its side: string, crank and quarrel are pieces of their own.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const HIDE = [0x170f09, 0x2b1c11, 0x442d1b, 0x634429, 0x86613b, 0xa88256];
const SOOT = [0x0d0c0f, 0x19171c, 0x28252c, 0x3a3640, 0x534e59, 0x746e79];
const BLOOD = [0x170505, 0x2c0908, 0x47100c, 0x651911, 0x84291a, 0xa6442f];
const ASH = [0x262424, 0x403d3c, 0x5e5a56, 0x7f7a73, 0xa39d93, 0xc9c3b7];
const CORD = [0x3a342a, 0x5d5444, 0x847960, 0xa89b7c, 0xc9bd9c, 0xe6dcc0];

const soot = (q, more = 0) => cloth(SOOT, q, more);
/** Quilting: lozenges sewn down along two slants, a stud of bronze where every other seam crosses. `u` round him, `v` up. */
const LOZENGE = 3.9;
const seams = (u, v) => { const a = (u + v * 0.8) / LOZENGE + 60; const b = (u - v * 0.8) / LOZENGE + 60; return [abs((a % 1) - 0.5), abs((b % 1) - 0.5), a, b]; };
const puff = (u, v) => { const [a, b] = seams(u, v); return 0.5 * min(1, (0.5 - max(a, b)) * 5) - 0.4; };
const quilt = (q, u, v, more = 0) => {
  const [a, b, i, j] = seams(u, v);
  if (a > 0.385 && b > 0.385 && (floor(i + 0.5) + floor(j + 0.5)) % 2 === 0) return bronze(q, 0.1);
  return toneAt(HIDE, lit(q, more + (max(a, b) > 0.43 ? -0.3 : 0.14 - 0.34 * max(a, b)), { mottle: 0.05, fold: 0.1 }));
};
const girth = (x, z) => atan2(x, z) * 7.4;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

/** The strap across him, from his left shoulder to his right hip, and four quarrels thrust through it. */
const BAND = [[-6.6, 11, 3.4], [-4.4, 8.6, 6.6], [-1, 5.2, 7.9], [2.8, 1.8, 7.8], [6, -1, 6]];
const quarrel = (t, i) => { const n = t * (BAND.length - 1); const k = min(BAND.length - 2, floor(n)); const at = BAND[k].map((v, j) => v + (BAND[k + 1][j] - v) * (n - k)); return [path('shaft', [[at[0] - 1.6, at[1] - 2.5, at[2] + 0.5], [at[0] + 1.2, at[1] + 1.8, at[2] + 0.75]], 0.36, 0.36, { hard: true, i }), horn('point', [at[0] + 1.1, at[1] + 1.65, at[2] + 0.75], [0.54, 0.84, 0.05], 2.1, 0.72)]; };
const chest = () => ({
  K, box: [-11, 11, -3, 16.4, -9.4, 10.4], blend: 1, core: HIDE[0], skin: 1.6,
  shapes: [
    { ...BARREL, tag: 'mail' }, neck(),
    worked(solid('coat', BARREL, 1.05, (x, y, z) => max(y - 11.4, z > 0 ? 0.35 - abs(x) + max(0, y - 6) * 0.5 : -9)), (x, y, z) => puff(girth(x, z), y)),
    // The cape of his cowl over his shoulders, cut in points.
    cut(loft('cape', 'y', [[5, 0, -0.4, 10.6, 7.6, 7.4], [9, 0, -0.4, 9.8, 6.6, 6.8], [11.4, 0, -0.5, 8.2, 5.6, 6.1], [13.4, 0, -0.4, 6, 4.6, 5], [15, 0, -0.2, 4.8, 3.8, 4.2]], { hard: true }), (x, y, z) => dag(x, z) - y),
    // The scarf, twice round his neck, and the end of it down before him.
    ...[[12.2, 5.9, 0.5], [13.9, 5.2, -0.4]].map(([y, r, s]) => path('scarf', [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = (i * PI) / 4; return [sin(a) * r * 1.06, y - 0.7 * cos(a) + s * 0.4 * sin(a * 2), cos(a) * r * 0.92 - 0.2]; }), 1.25, 1.25, { hard: true })),
    path('scarf', [[3, 11.4, 5], [3.8, 8.6, 7.1], [4.1, 5.4, 8], [4.6, 2.6, 8.2]], 1.3, 1.5, { hard: true, flat: 0.42 }),
    path('strap', BAND, 0.95, 0.95, { hard: true, flat: 0.45 }), ...[0.3, 0.45, 0.6, 0.75].flatMap(quarrel),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'skin': return skinC(SKIN, q, -0.2);
      case 'cape': { const up = y - dag(x, z); return up < 0.55 ? bronze(q, -0.06) : up < 1.5 && up > 1 ? toneAt(BLOOD, lit(q, 0.3)) : soot(q, 0.06 * sin(atan2(x, z) * 16)); }
      case 'scarf': return cloth(BLOOD, q, (y < 3.4 && abs(((x * 1.4 + 40) % 1) - 0.5) < 0.2 ? -0.4 : 0) + (abs(((y * 0.55 + x * 0.12 + 40) % 1) - 0.5) < 0.1 && y < 10 ? 0.3 : 0.02));
      case 'strap': return leather(q, abs(((x * 0.62 + 40) % 1) - 0.5) < 0.1 ? 0.3 : -0.08);
      case 'shaft': return toneAt(WOOD, lit(q, 0.2));
      case 'point': return steel(IRON, q, 0.3);
      case 'coat': return z > 0 && abs(x) < 1.1 + max(0, y - 6) * 0.5 ? leather(q, -0.2) : quilt(q, girth(x, z), y);
      default: return mailC(q);
    }
  },
});
/** Where the cape's edge is, round him: nine points, longest over his arms. */
const dag = (x, z) => { const a = atan2(x, z); return 7 + 1.5 * abs((((a / PI) * 5 + 20) % 1) * 2 - 1) - 0.4 * abs(sin(a)); };

/** The hook on his belt that a crossbowman spans with, a case of quarrels at his right hip, and at his left an oil horn and the key for the nut. */
const CASE = [8.6, -3.4, -0.6];
const hips = () => ({
  K, box: [-11.4, 12, -8.6, 4.2, -7.2, 10], blend: 1, core: HIDE[0], skin: 1.4,
  shapes: [
    loft('mail', 'y', [[-5, 0, 0.1, 6.4, 4.6, 4.8], [-2, 0, 0.2, 7.1, 5.6, 5], [2.4, 0, 0.3, 7.1, 6, 5]]), belt(0.1, 1.5, 1.5),
    slab('buckle', [0, 0.1, 8.3], [2.2, 1.9, 0.5], 0.4), pair(path('hook', [[1, 0.4, 8.7], [1, -2.2, 9], [1, -3.4, 9.3], [1, -2.5, 9.7]], 0.46, 0.4, { hard: true })),
    slab('case', CASE, [2, 4.4, 3.1], 0.7, { rot: [0.16, 0, 0.06] }), slab('lid', [8.7, 0.3, 0.1], [2.25, 0.75, 3.35], 0.5, { rot: [0.16, 0, 0.06] }),
    ...[[-1.9, 0], [-0.7, 1], [0.5, 2], [1.7, 3]].flatMap(([z, i]) => [path('shaft', [[8.6, 0.6, z], [8.8 + i * 0.12, 3.2 + (i % 2) * 0.5, z + 0.5]], 0.34, 0.34, { hard: true }), { tag: 'fletch', hard: true, i, d: (X, Y, Z) => max(min(max(abs(X - 8.8) - 0.9, abs(Z - z - 0.35) - 0.26), max(abs(Z - z - 0.35) - 0.9, abs(X - 8.8) - 0.26)), Y - 3.5 - (i % 2) * 0.5, 1.5 - Y) }]),
    path('oil', [[-8.4, -0.6, 2.6], [-9.6, -2.6, 2.2], [-9.8, -4.8, 1], [-9.2, -6.2, -0.6]], 0.7, 1.35, { hard: true }), ell('stop', [-8.4, -0.3, 2.6], [0.8, 0.7, 0.8], { hard: true }),
    path('key', [[-8.6, -0.4, -1.8], [-9.3, -4.6, -2.2]], 0.42, 0.42, { hard: true }), hoop('key', [-8.6, 0.4, -1.8], 0.9, 0.36, 'x'), slab('key', [-9.4, -4.9, -2.7], [0.42, 0.75, 0.95], 0.2),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return abs(y - 0.1) > 1.1 ? bronze(q, -0.16) : abs(((way(q) / 2.4 + 40) % 1) - 0.5) < 0.14 ? bronze(q, 0.1) : leather(q, 0.02);
      case 'buckle': return hypot(x, y - 0.1) < 0.8 ? EMBER[2] : bronze(q, 0.06);
      case 'hook': case 'key': return steel(IRON, q, 0.22);
      case 'case': return abs(((y + 7.2) / 2.9 + 20) % 1 - 0.5) < 0.12 ? bronze(q, -0.04) : leather(q, 0.12);
      case 'lid': return bronze(q, abs(z) > 2.6 ? 0.1 : -0.12);
      case 'shaft': return toneAt(WOOD, lit(q, 0.16));
      case 'fletch': return cloth(q.shape.i % 2 ? SOOT : BLOOD, q, 0.3);
      case 'oil': return toneAt(CORD, lit(q, -0.3 + 0.4 * (1 - q.shape.along(x, y, z))));
      case 'stop': return bronze(q, 0.06);
      default: return mailC(q);
    }
  },
});

/** The skirt of his coat to the knee, open before and behind. */
const HEM = -9.6;
const skirts = () => {
  const bell = loft('coat', 'y', [[HEM, 0, 0, 9.8, 8.6, 8], [-5, 0, 0, 9, 7.6, 7.1], [-1, 0, 0.1, 7.9, 6.6, 5.9], [1, 0, 0.2, 7.5, 6.1, 5.5]]);
  const slit = (x, y, z) => (0.4 + max(0, -2 - y) * (z > 0 ? 0.26 : 0.12) - abs(x));
  const low = (x, z) => HEM + 0.5 * abs(sin(atan2(x, z) * 9));
  const puffed = worked({ d: (x, y, z) => abs(bell.d(x, y, z) - 0.7) - 0.62 }, (x, y, z) => (bell.d(x, y, z) > 0.6 ? puff(girth(x, z), y) : 0));
  return {
    K, box: [-11.6, 11.6, HEM - 0.4, 1.2, -9.8, 10.4], blend: 0.2, core: HIDE[0],
    shapes: [
      { tag: 'coat', hard: true, d: (x, y, z) => max(puffed.d(x, y, z), y - 0.6, low(x, z) - y, slit(x, y, z)) },
      { tag: 'mail', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) + 0.6) - 0.42, y - 0.4, -6.4 - y) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'mail') return mailC(q);
      if (bell.d(x, y, z) < 0.3) return toneAt(BLOOD, lit(q, -0.1));
      // Bound along the hem and the opening.
      if (y - low(x, z) < 1 || slit(x, y, z) > -0.9) return leather(q, -0.24);
      return quilt(q, girth(x, z), y, 0.02);
    },
  };
};

/* The pavise. `u` across, `v` up from its middle: how far outside its rim. */
const PAVISE_AT = [0, 3.6, -8.4];
const bow = (x) => 2.7 * (x / 8) ** 2;
const rimmed = (x, y) => max(abs(x) - 8 + 0.03 * max(0, -y), y - 12.4 + 0.055 * x * x + 0.06 * abs(x), -12.8 + 0.02 * x * x - y);
const DENTS = [[-4.6, 7.2], [5.2, 3.4], [3.6, -9.4], [-5.6, -5.2]];
const pavise = () => ({
  K: 1.8, box: [-9, 9, -13.6, 13.4, -3.2, 5.4], blend: 0.2, core: IRON[0], skin: 1.4,
  shapes: [
    { tag: 'board', hard: true, d: (x, y, z) => max(abs(z - bow(x) + 0.4) - 0.75, rimmed(x, y)), edge: (x, y) => -rimmed(x, y) },
    // A ridge down the middle of it, hollow for the prop, and the iron round its edge.
    { tag: 'ridge', hard: true, d: (x, y, z) => max(abs(x) - 1.5 + 0.5 * max(0, -z - 1.2), -2.4 - z, z - 0.4, rimmed(x, y) + 1.2, min(6.2 - y, y + 7.4)) },
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(z - bow(x) + 0.4) - 1.15, rimmed(x, y), -1.35 - rimmed(x, y)) },
    { tag: 'mark', hard: true, d: (x, y, z) => { const o = bow(x) - z; return max(o - 2.1, 0.6 - o, peak(x, y + 6.4, 2.1) * 0.7); } },
    ...[-1, 1].flatMap((s) => [10, -10.6].map((y) => ell('bolt', [s * 5, y - (y > 0 ? 1.8 : 0), bow(5) - 1.4], [0.95, 0.95, 0.8], { hard: true }))),
    // Inside: two straps, and a quarrel that went in and never came out again.
    ...[5, -3].map((y) => path('strap', [[-4.6, y, 1.4], [0, y, 1.5], [4.6, y, 1.4]], 0.7, 0.7, { hard: true, flat: 0.5 })),
    path('shaft', [[-5.4, 1.2, 0.2], [-6.4, 2.2, -2.9]], 0.4, 0.4, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'rim': return -rimmed(x, y) < 0.55 ? blue(q, 0.16) : abs((((abs(x) > 6 ? y : x) / 2.6 + 40) % 1) - 0.5) < 0.16 ? bronze(q, 0.14) : bronze(q, -0.16);
      case 'ridge': return abs(y) > 4 && abs(x) > 1 ? bronze(q, 0) : blue(q, 0.06);
      case 'mark': return mark(q, x, y + 6.4, 2.1) || black(q);
      case 'bolt': return bronze(q, 0.12);
      case 'strap': return leather(q, 0.06);
      case 'shaft': return toneAt(WOOD, lit(q, 0.1));
      default: {
        // Planks behind; in front hide stretched over them and stained, scraped where it has been struck.
        if (z > bow(x) - 0.3) return toneAt(WOOD, lit(q, (abs(((x / 2.4 + 40) % 1) - 0.5) < 0.08 ? -0.4 : -0.12) + (vnoise(x * 2, y * 0.25, 0, 6) - 0.5) * 0.4));
        for (const [a, b] of DENTS) { const r = hypot((x - a) * 1.5 - (y - b) * 0.5, y - b); if (r < 1.2) return hide(HIDE, q, r < 0.6 ? 0.3 : -0.4); }
        return cloth(BLOOD, q, 0.04 + (vnoise(x * 0.6, y * 0.6, 1, 8) - 0.5) * 0.5);
      }
    }
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const COWL = ell('cowl', [0, 4.1, -0.9], [5.1, 6.4, 5.7]);
const TAIL = [[0, 8.8, -1.6], [0, 11.4, -3.4], [0, 11.7, -6.2], [0, 9.6, -8.2]];
/** The opening of the cowl, before his face. */
const face = (x, y) => max(abs(x) - 3.5 + max(0, y - 4) * 0.3 + max(0, -y) * 0.1, y - 6.7);
const HOODED = [[-3.7, -2.4, 3.2], [-4.1, 1, 3.7], [-4, 4.2, 4.2], [-2.9, 6.9, 4.8], [0, 8, 5.3], [2.9, 6.9, 4.8], [4, 4.2, 4.2], [4.1, 1, 3.7], [3.7, -2.4, 3.2]];
const SIGHT = [1.6, 4.35];
const head = () => ({
  K: FACE, box: [-6.6, 6.6, -3.8, 14, -9.6, 7.6], shell: 0.45, blend: 0.6, core: SOOT[0], skin: 1.5,
  shapes: [
    ...skullOf(),
    { ...COWL, hard: true, d: (x, y, z) => max(COWL.d(x, y, z), -3.4 - y, z > 0.4 ? 0.2 - face(x, y) : -9) }, path('cowl', TAIL, 3.4, 0.7, { hard: true }), path('hem', HOODED, 0.95, 0.95, { hard: true }),
    // The iron about his brow, the mountain on it.
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(COWL.d(x, y, z) - 0.3) - 0.62, abs(y - 7.4 - z * 0.06) - 0.95) }, { tag: 'badge', hard: true, d: (x, y, z) => max(abs(z - 5.3 + abs(x) * 0.25) - 1, peak(x, y - 6.5, 0.72) - 0.2) },
    pair(ell('stud', [4.75, 7.4, 1.6], [0.8, 0.8, 0.8], { hard: true })),
    // Slagglass over the eye he lays along the stock, in a bronze rim screwed to the band.
    hoop('rim', [...SIGHT, 4.6], 1.45, 0.46, 'z'), { tag: 'glass', hard: true, d: (x, y, z) => max(hypot(x - SIGHT[0], y - SIGHT[1]) - 1.2, abs(z - 4.6) - 0.42) }, path('rim', [[2.9, 5, 4.5], [3.7, 6.2, 4.2], [3.8, 7.6, 3.6]], 0.45, 0.45, { hard: true }),
    // His moustache runs down into the plaits.
    pair(path('tash', [[0.4, 2.3, 4.3], [2, 1.7, 4.9], [2.9, 0, 4.9], [2.9, -2, 5]], 1.05, 0.5, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'cowl': return z > 1 && face(x, y) < 0.7 ? SOOT[0] : soot(q, 0.04 + 0.1 * sin(y * 1.1 + abs(x) * 0.6 + z * 0.5));
      case 'hem': return abs(((q.shape.along(x, y, z) * 22) % 1) - 0.5) < 0.22 ? toneAt(CORD, lit(q, -0.2)) : soot(q, 0.22);
      case 'band': return abs(((atan2(x, z) * 4.4 + 40) % 1) - 0.5) < 0.15 && abs(y - 7.4 - z * 0.06) < 0.4 ? bronze(q, 0.14) : steel(IRON, q, 0.08);
      case 'badge': return (z > 5 - abs(x) * 0.25 && mark(q, x, y - 6.5, 0.72)) || bronze(q, 0.08);
      case 'stud': return bronze(q, 0.1);
      case 'rim': return bronze(q, 0.12);
      case 'glass': return EMBER[hypot(x - SIGHT[0] + 0.35, y - SIGHT[1] - 0.35) < 0.5 ? 4 : hypot(x - SIGHT[0], y - SIGHT[1]) < 0.85 ? 3 : 2];
      case 'tash': return hairC(ASH, q, hypot(y - 2, z - 4.4) * 7, 0.06);
      default: {
        if (mawAt(x, y, z)) return 0x1c090c;
        // The other eye is screwed up, from all the years he has looked along a stock.
        if (z > 1.6 && q.tag !== 'nose') { const e = dwarfEye(x, y, EMBER, { high: x < 0 ? 0.36 : 0.54 }); if (e) return e; }
        return faceC(q, ASH, -0.1 - 0.06 * max(0, y - 4));
      }
    }
  },
});

/** Two plaits bound with bronze, a quarrel's point on the end of each. */
const BEARD_AT = [0, -3.6, 3.4];
const beard = () => {
  const tail = [[1.5, 2.4, 0.4], [2, -0.6, 2.9], [2.1, -3.8, 4.4], [2.3, -7, 4.7], [2.4, -9.2, 4.6]];
  const knots = plait('plait', tail, 1.85, 1.15, 6);
  const s = path('', tail, 2.1, 1.5);
  return {
    K: 2.3, box: [-4.8, 4.8, -13.4, 3.6, -2.4, 7.4], blend: 0.3, core: ASH[0], skin: 1.4,
    shapes: [pair(knots), ...[0.5, 0.93].map((t) => pair({ tag: 'bind', hard: true, d: (x, y, z) => max(s.d(x, y, z), abs(s.along(x, y, z) - t) * 12 - 0.6) })), pair(horn('point', [2.4, -9.6, 4.6], [0, -1, 0], 3, 1))],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'bind') return bronze(q, 0.06);
      return q.tag === 'point' ? steel(IRON, q, 0.26) : plaitC(ASH, { ...q, x: abs(q.x) }, 6);
    },
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const CAP = [9.6, 10.4, 0.1];
/** Iron over each shoulder in three lames, the cape's points hanging from under the first. */
const pauldron = () => {
  const top = ell('blue', [0.7, 0.5, 0], [4.7, 3.9, 4.9]);
  return {
    K, box: [-5, 7.4, -7.4, 5.4, -6.4, 6.4], blend: 0.4, core: IRON[0], skin: 1.5,
    shapes: [
      solid('blue', top, 0.55, (x, y, z) => max(-0.6 - y + abs(z) * 0.2, (-3 - x) * 0.9)),
      ...[[-1.5, 4.5, -3.2, 0.4], [-3.4, 4.15, -5.6, -2.4]].map(([y, r, lo, hi]) => solid('blue', ell('', [1.1, y, 0], [r, 4, r]), 0.4, (x, Y, z) => max(lo - Y + abs(z) * 0.24, Y - hi, (-0.6 - x) * 0.9))),
      { tag: 'cloth', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(ell('', [0.9, -2, 0], [3.9, 5.6, 4]).d(x, y, z)) - 0.5, -6.8 + 1.3 * abs((((a / PI) * 4 + 20) % 1) * 2 - 1) - y, y + 2, -0.4 - x); } },
      ell('stud', [4.2, 3.2, 0], [1.1, 1.1, 1.1], { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'cloth' ? soot(q, 0.1) : q.tag === 'stud' ? bronze(q, 0.1) : edge(q, 0.55, q.z)),
  };
};
const sleeve = (q) => around(q) * 3.2;
const arm = (side) => () => ({
  K, box: [-4.8, 4.8, -9.8, 3.6, -4.8, 4.8], shell: 0.5, blend: 1.2, core: HIDE[0],
  shapes: upperArm('coat', side, 1.4).map((s) => worked(s, (x, y, z) => puff(atan2(x, z) * 3.2, y))),
  paint: (q) => (q.d > 0 ? 0 : quilt(q, sleeve(q), q.y, 0.02)),
});
/** His left forearm, that lies under the stock, in iron; his right in hide laced to the elbow. */
const fore = (side) => () => {
  const bar = loft('iron', 'y', [[-7.8, 0, 0, 2.5, 2.6, 2.6], [-4.6, 0, 0, 3, 3, 3], [-1.4, 0, 0, 3.5, 3.4, 3.5], [1, 0, 0, 3.6, 3.5, 3.6]]);
  const bands = lapped(bar, 2.6, 0.55, { from: -7.6 });
  const lace = (x, y, z) => abs(z) < 1.1 && x * side > 0;
  return {
    K, box: [-5.2, 5.2, -8.6, 3.6, -5.2, 5.2], blend: 0.8, core: HIDE[0], skin: 1.4,
    shapes: [
      ...foreArm('mail', 1.24), ell('coat', [0, 0, -0.2], [3.3, 3, 3.3]),
      side < 0 ? solid('iron', bands, 0.25, (x, y) => max(-7.6 - y, y + 1.2)) : solid('hide', bar, 0.1, (x, y) => max(-7.6 - y, y + 1.2)),
      hoop('ring', [0, -7.2, 0], 2.75, 0.44, 'y'), hoop('ring', [0, -1.5, 0], 3.5, 0.44, 'y'),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      switch (q.tag) {
        case 'coat': return quilt(q, sleeve(q), y, 0);
        case 'ring': return bronze(q, 0.02);
        case 'iron': return bands.lame(x, y, z) < 0.2 ? bronze(q, 0) : blue(q, 0.04);
        case 'hide': return lace(x, y, z) ? (abs(abs(z) - ((y * 0.8 + 40) % 1)) < 0.2 ? CORD[3] : leather(q, -0.3)) : leather(q, 0.1);
        default: return mailC(q);
      }
    },
  };
};
const hand = (side) => gloveOf(() => [...fist(side, 1.32), slab('plate', [side * 1.75, 0.1, 0], [0.42, 1.2, 1.7], 0.3)], (q) => (q.tag === 'plate' ? (hypot(q.y - 0.1, q.z) < 0.6 ? bronze(q, 0.14) : blue(q, 0.1)) : leather(q, 0)), (q) => skinC(SKIN, q, 0.06));

const HOSE = [0x121013, 0x201d22, 0x312d34, 0x46414a, 0x605a64, 0x7f7882];
const leg = (side) => () => ({ K, box: [-5, 5, -9.6, 3.4, -5, 5], shell: 0.45, blend: 1.1, core: HOSE[0], shapes: thighOf('hose', side, 0.92), paint: (q) => (q.d > 0 ? 0 : cloth(HOSE, q, abs(((around(q) * 2.2 + 20) % 1) - 0.5) < 0.14 ? -0.2 : 0.06)) });
/** Boots to the knee, strapped, and iron over the knee he kneels on. */
const calf = (side) => () => {
  const on = shinOf('hide', 1.04)[0];
  return {
    K, box: [-4.8, 4.8, -8.4, 4.6, -4.6, 5.6], blend: 0.8, core: LEATHER[0], skin: 1.4,
    shapes: [
      on, hoop('cuff', [0, -0.6, 0], 3.2, 0.75, 'y'),
      ...[-5.8, -3.6].map((y) => ({ tag: 'strap', hard: true, d: (x, Y, z) => max(abs(on.d(x, Y, z) - 0.35) - 0.4, abs(Y - y) - 0.5) })), ...[-5.8, -3.6].map((y) => slab('buckle', [side * 2.75, y, 0.6], [0.5, 0.72, 0.72], 0.2)),
      solid('knee', ell('', [0, 0.6, 0.8], [2.9, 3, 2.7]), 0.4, (x, y, z) => max(0.9 - z, abs(x) - 2.6, y - 3.2)), horn('spike', [0, 0.8, 3.6], [0, 0.25, 1], 1.8, 0.9),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'strap' ? leather(q, -0.26) : q.tag === 'buckle' ? bronze(q, 0.1) : q.tag === 'cuff' ? leather(q, 0.24) : q.tag === 'knee' ? edge(q, 0.5, q.x) : q.tag === 'spike' ? steel(IRON, q, 0.2) : leather(q, 0.06)),
  };
};
const foot = (side) => () => ({ K, box: [-3.9, 3.9, -3.1, 3, -3.8, 6], blend: 0.8, core: LEATHER[0], shapes: bootOf(side, { toe: 4.9, wide: 1.02 }), skin: 1.4, paint: bootC(blue) });

/* ------------------------------------------------------------ his arbalest ------------------------------------------------------------ */

/** Along y from his fist, its back toward -z: how high the string runs, where it is held drawn and where it stops, the ends of the bow, and the middle of the crank and how far its handle is out. */
const HIGH = -2.7;
export const NOCK = [2.8, 14.2];
export const TIP = [13.6, 13.4];
export const CRANK = { at: [-2.1, 4.6, -0.3], arm: 2.5, out: 1.7 };
const crossbow = () => {
  const leaf = (r0, r1, end, z) => { const pts = [[0, 18.6, HIGH + z], [4.4, 18.9, HIGH + z], [8.6, 17.6, HIGH + z], [11.6, 15.4, HIGH + z], [13.7, 13, HIGH + z]]; return path('leaf', pts.slice(0, end), r0, r1, { hard: true, flat: 0.8 }); };
  return {
    K: FINE, box: [-15.6, 15.6, -12.8, 26, -5.6, 5], blend: 0.3, core: IRON[0], skin: 1.6,
    shapes: [
      // The stock: a fish's tail at the butt, slim at the grip, as deep as a beam under the lock.
      loft('stock', 'y', [[-12, 0, 0.7, 1.2, 3.2, 2.5], [-9.4, 0, 0.6, 1.4, 2.4, 1.9], [-4.4, 0, 0.1, 1.1, 1.3, 1.3], [1.4, 0, 0, 1.1, 1.1, 1.3], [3.4, 0, -0.4, 1.65, 1.8, 1.7], [12, 0, -0.4, 1.6, 1.8, 1.7], [19, 0, -0.5, 1.45, 1.4, 1.6]], { hard: true }),
      slab('butt', [0, -12.2, 1], [1.5, 0.6, 3], 0.3), slab('rail', [0, 11, HIGH + 0.8], [0.8, 9, 0.4], 0.2), slab('nut', [0, 2.3, HIGH + 0.7], [1.1, 0.9, 0.8], 0.3),
      // Black iron along its sides, a pane of slagglass over the lock with the fire still in it.
      pair(slab('cheek', [1.65, 8.4, -0.3], [0.4, 5, 1.5], 0.25)), pair(slab('glass', [1.75, 8.6, -0.3], [0.62, 1.5, 0.85], 0.25)),
      ...[2.9, 13.6].map((y) => ({ tag: 'ring', hard: true, d: (x, yy, z) => max(abs(x) - 2.05, abs(z + 0.4) - 2.3, abs(yy - y) - 0.55) })), slab('axle', [-1.9, CRANK.at[1], CRANK.at[2]], [0.6, 1.5, 1.5], 0.5),
      path('lever', [[0, 1.2, 1.4], [0, -0.8, 3], [0, -5, 3.2]], 0.45, 0.36, { hard: true }),
      // The bow: three leaves of iron clamped one on another, bronze at the ends.
      pair(leaf(1.75, 1.05, 5, 0.3)), pair(leaf(1.5, 1.2, 4, -0.7)), pair(leaf(1.35, 1.2, 3, -1.6)), ...[4.6, 9].map((x, i) => pair({ tag: 'clamp', hard: true, d: (X, Y, Z) => max(abs(X - x) - 0.62, abs(Y - 18.8 + i * 1.4) - 2.2, abs(Z - HIGH + 0.4 - i * 0.4) - 2.3 + i * 0.5) })),
      pair(ell('tip', [13.8, 13.2, HIGH + 0.3], [1.15, 1.15, 1.05], { hard: true })), slab('block', [0, 18.6, HIGH + 0.3], [2.6, 2.1, 2.2], 0.4), hoop('stirrup', [0, 23, -0.9], 2.4, 0.5, 'z'),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'butt': case 'ring': case 'tip': case 'clamp': return bronze(q, q.tag === 'butt' ? -0.06 : 0.06);
        case 'rail': case 'nut': case 'lever': case 'stirrup': case 'axle': return steel(IRON, q, 0.2);
        case 'cheek': return min(1.5 - abs(z + 0.3), 5 - abs(y - 8.4)) < 0.4 ? bronze(q, 0.02) : blue(q, 0.04);
        case 'glass': { const r = max(abs(y - 8.6) / 1.5, abs(z + 0.3) / 0.85); return EMBER[r < 0.35 ? 3 : r < 0.7 ? 2 : 1]; }
        case 'block': return z < HIGH && peak(x, y - 17, 0.6) < 0 ? bronze(q, 0.1) : black(q, 0.06);
        case 'leaf': return steel(IRON, q, -0.04 + 0.2 * q.shape.along(abs(x), y, z));
        default: return toneAt(WOOD, lit(q, (vnoise(x * 2, y * 0.28, z * 2, 3) - 0.5) * 0.5 - 0.22));
      }
    },
  };
};
/** The crank, its axle at the origin and lying along x, its handle straight up along the stock. */
const crank = () => ({
  K: 2.6, box: [-3.4, 1, -1.9, CRANK.arm + 1.2, -1.9, 1.9], blend: 0.2, core: IRON[0],
  shapes: [
    { tag: 'wheel', hard: true, d: (x, y, z) => max(abs(x + 0.1) - 0.45, hypot(y, z) - 1.35 - 0.3 * (sin(atan2(y, z) * 8) > 0 ? 1 : 0)) },
    slab('arm', [-0.6, CRANK.arm / 2, 0], [0.38, CRANK.arm / 2 + 0.5, 0.55], 0.2), path('grip', [[-0.8, CRANK.arm, 0], [-3, CRANK.arm, 0]], 0.7, 0.75, { hard: true }), ell('hub', [-0.9, 0, 0], [0.6, 0.7, 0.7], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'grip' ? toneAt(WOOD, lit(q, 0.2)) : q.tag === 'hub' ? bronze(q, 0.12) : q.tag === 'wheel' ? bronze(q, -0.06) : steel(IRON, q, 0.24)),
});
/** One half of its string, a unit bar up y that the rig stretches from the end of the bow to wherever the string is held. */
export const HALF = 10;
const string = () => ({ K: 2.6, box: [-0.8, 0.8, -0.4, HALF + 0.4, -0.8, 0.8], blend: 0.1, core: CORD[3], shapes: [path('cord', [[0, 0, 0], [0, HALF, 0]], 0.38, 0.38, { hard: true })], paint: (q) => (q.d > 0 ? 0 : CORD[floor(q.y * 2.2 + 20) % 2 ? 5 : 3]) });
/** The quarrel that lies on it, its nock at the origin: short, thick, and red-hot at the point. */
const bolt = () => ({
  K: 2.6, box: [-1.8, 1.8, -0.6, 19.4, -1.8, 1.8], blend: 0.1, core: WOOD[1],
  shapes: [
    path('shaft', [[0, 0, 0], [0, 15.4, 0]], 0.5, 0.5, { hard: true }), { tag: 'fletch', hard: true, d: (x, y, z) => max(min(max(abs(x) - 1.4, abs(z) - 0.22), max(z, -z - 1.4, abs(x) - 0.22)), 0.8 - y, y - 4.4) },
    { tag: 'head', hard: true, d: (x, y, z) => max(max(abs(x), abs(z)) - 1.3 * min(1, max(0, (19 - y) / 3)), abs(x) + abs(z) - 1.7 * min(1, max(0, (19 - y) / 3)), 14.8 - y) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'head') return q.y > 15.8 ? EMBER[q.y > 18 ? 4 : q.y > 17 ? 3 : 2] : steel(IRON, q, 0.1);
    return q.tag === 'fletch' ? BLOOD[floor(q.y * 2.4) % 2 ? 3 : 4] : toneAt(WOOD, lit(q, 0.16));
  },
});

/** Where the pieces that are his own hang; `mouth`: the point of the quarrel as it lies on the bow. */
export const ARBALEST_AT = { jaw: JAW, beard: BEARD_AT, cap: CAP, pavise: PAVISE_AT, high: HIGH, mouth: [0, NOCK[0] + 19, HIGH - 0.2] };
const PIECES = { chest, hips, skirts, pavise, head, jaw: jawOf(ASH), beard, pauldron, crossbow, crank, string, bolt, arm, fore, thigh: leg, shin: calf, foot, handR: hand(1), handL: hand(-1) };

let form = null;
export function arbalestForm() {
  return (form ||= joinDwarf(PIECES, ['chest', 'hips', 'skirts', 'pavise', 'head', 'jaw', 'beard', 'crossbow', 'crank', 'string', 'bolt'], ['pauldron']));
}
