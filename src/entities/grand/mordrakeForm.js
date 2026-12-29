import { both, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cloth, cut, fist, hide, lit, metal, rucked, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { SILVER, WINE, wave } from './housePaint.js';

/**
 * Mordrake, the Headsman of Castle Sangrave, carved in pieces. He is as broad as the door he works behind, and stoops from it; and all there is to be seen of a face is an iron
 * hood that leans over backwards, with one slit in it. An apron of plate goes from his breastbone to his shins. Two chains cross on him and are locked where they do, and he has a key
 * at every end of them, and not one is the right one. He keeps count: on his arm, until there was no room; and then on the door.
 *
 * On his back he has the block, with its face to whoever comes behind him. The head of his axe was the door of the castle chapel: oak planks, three hinges, a knocker, and the round window
 * over it, with a light on inside; and down the side that used to open, an edge.
 *
 * One unit is MORDRAKE_U metres; +z is the way he faces, the axe is on his right hand, which is at +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
export const MORDRAKE_U = 0.04;
export const MORDRAKE_BONES = { hip: 22.18, waist: 1.6, neck: [0, 17.2, 4.8], shoulder: [11.8, 14.6, 0.4], arm: 10.8, grip: 11.4, wrist: 11.4, leg: [4.7, 0, 0], thigh: 10, shin: 9, sole: 3.18 };
/** The axe, from the middle of what his right hand has: its foot; where on the door the knocker is, and its window; where the edge is worst. */
export const AXE = { foot: -23, head: [13, 42], ring: [1.9, 22, 13.4], window: [0, 33, 9.4], edge: [0, 27, 25.6], left: -13 };
/** The block: how high it stands, how far out it goes; and where it is on his back. */
export const BLOCK = { high: 10, wide: 8.6, back: [0, 8.4, -14.6] };
/** Where they cross, and what is there. */
export const LOCK = [0, 9.2, 11.2];
/** The four ends of them. */
export const ENDS = [[9.2, -0.6, 8.2], [-9.2, -0.6, 8.2], [9.6, 2.4, -6.4], [-9.6, 2.4, -6.4]];
/** How far one link of the great chains is from the next; how far a key hangs; the stone. */
export const LINK = 3.7;
export const KEY = 9.4;
export const STONE = 5.4;
/** The cage, how high its ring is over its floor. */
export const CAGE = { high: 41, wide: 10.4 };
const K = 1.65;
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const SKIN = [0x35292d, 0x5e4c4d, 0x8a746f, 0xb09a8f, 0xcfbdae, 0xe6d8ca];
const LASH = [0x4a2329, 0x75373d, 0x9b5553];
const INK = 0x2c2a3c;
const IRON = [0x08090c, 0x12141a, 0x1f232b, 0x313742, 0x4b5361, 0x747d8d];
const PLATE = [0x0a0b0f, 0x16191f, 0x242932, 0x373d4a, 0x525a69, 0x828b9b];
const EDGE = [0x3a424e, 0x6e7a89, 0xa6b2c0, 0xd8e0e8, 0xffffff];
const OAK = [0x1a0f0a, 0x342117, 0x523626, 0x714c35, 0x916749, 0xb48a66];
const END = [0x4c3020, 0x7a5437, 0xa47a53, 0xc9a075, 0xe4c69c];
const LEATHER = [0x100908, 0x251614, 0x3e2620, 0x5c3b2f, 0x7f5745];
const BRASS = [0x3c2208, 0x6c4413, 0x9f6d22, 0xcd9c3e, 0xefca72, 0xfff0b8];
const SLATE = [0x24282a, 0x40484b, 0x636e71, 0x8b9799, 0xb8c3c4];
const DARK = 0x07060a;
const burns = (list) => list.map((c) => c | GLOW);
const EYE = burns([0x5a0410, 0xc4101e, 0xff4a34, 0xffd9a8]);
const LAMP = burns([0x6a0814, 0xb8122a, 0xf03a44, 0xffb08a]);

const flesh = (q, more = 0, ramp = SKIN) => toneAt(ramp, lit(q, more, { base: 0.5, top: 0.26, front: 0.08, fold: 0.42, mottle: 0.12, size: 2.4 }));
const iron = (q, more = 0) => metal(IRON, q, more);
const plate = (q, more = 0) => metal(PLATE, q, more - 0.05 * (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 1501) > 0.66 ? 1 : 0));
const steel = (q, more = 0) => metal(EDGE, q, more);
const brass = (q, more = 0) => metal(BRASS, q, more);
const wine = (q, more = 0) => cloth(WINE, q, more, { base: 0.4, top: 0.24, front: 0.06, fold: 0.42, mottle: 0.06 });
const oak = (q, u, v, more = 0) => toneAt(OAK, clamp01(lit(q, more, { mottle: 0.05 }) + 0.34 * (vnoise(u * 1.6, v * 0.15, 3, 1502) - 0.5) - 0.12 * (vnoise(u * 3.6, v * 0.28, 7, 1503) > 0.7 ? 1 : 0)));
const leather = (q, more = 0) => hide(LEATHER, q, more);
const paints = (o) => (q) => { const f = o[q.tag]; return f && !(q.d > 0) ? f(q) : 0; };
/** Four strokes and one across them, over and over: is there one at (u, v)? `w` wide each, `h` high. */
const tally = (u, v, w = 8, h = 6.4) => {
  const [a, b] = [u - floor(u / w) * w, v - floor(v / h) * h];
  if (b < 0.8 || b > h - 0.9 || a > w - 1) return false;
  const k = (b - 0.8) / (h - 1.7);
  return abs(a - 0.5 - (w - 2) * k) < 0.42 || (abs(((a + 0.75) % 1.5) - 0.75) < 0.34 && a < w - 1.5);
};

/* ------------------------------------------------------------ chains ------------------------------------------------------------ */

const norm = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** One link: `c` its middle, along `dir`, flat to `up`; `half` its straight, `wide` its bend, `r` its iron. */
function link(tag, c, dir, up, half, wide, r) {
  const a = norm(dir);
  const b = norm(cross(up, a));
  const n = cross(a, b);
  const all = half + wide + r;
  return { tag, hard: true, d: (x, y, z) => {
    const p = [x - c[0], y - c[1], z - c[2]];
    const far = hypot(...p) - all;
    if (far > 1.6) return far;
    const [u, v, w] = [a, b, n].map((e) => p[0] * e[0] + p[1] * e[1] + p[2] * e[2]);
    return hypot(hypot(max(abs(u) - half, 0), v) - wide, w) - r;
  } };
}
/** Links all along `pts`, that lie against whatever is behind them (`out`: which way is off it). */
function chain(tag, pts, out, { half = 0.95, wide = 0.95, r = 0.44, from = 0 } = {}) {
  const pitch = 2 * (half + wide - r) + 0.1;
  const seg = pts.slice(1).map((b, i) => hypot(...b.map((v, j) => v - pts[i][j])));
  const total = seg.reduce((a, b) => a + b, 0);
  const n = Math.round(total / pitch);
  return Array.from({ length: n }, (_, i) => {
    let s = ((i + 0.5) / n) * total;
    let k = 0;
    while (k < seg.length - 1 && s > seg[k]) s -= seg[k++];
    const t = s / seg[k];
    const c = pts[k].map((v, j) => v + (pts[k + 1][j] - v) * t);
    const dir = pts[k + 1].map((v, j) => v - pts[k][j]);
    const up = norm(out(c));
    // Every other one stands on its edge.
    return link(tag, c, dir, (i + from) % 2 ? cross(norm(dir), up) : up, half, wide, r);
  });
}

/* ------------------------------------------------------------ his trunk ------------------------------------------------------------ */

const TRUNK = loft('skin', 'y', [
  [-4, 0, 0.4, 7.8, 6.6, 6], [0, 0, 0.9, 9.4, 8.2, 6.4], [5, 0, 1.1, 10.6, 8.8, 7], [10, 0, 0.9, 12, 8.4, 7.8], [14, 0, 0.4, 12.2, 7.2, 8], [17.4, 0, 0.6, 9, 5.8, 7.4], [20, 0, 2, 5.6, 4.6, 5.6],
]);
const BULK = [
  ...both((s) => [ell('skin', [s * 5, 12.4, 5.4], [5.4, 3.7, 3.9]), ell('skin', [s * 6.4, 17.6, -1], [5.6, 3.7, 5.2]), ell('skin', [s * 10.6, 14.4, -0.2], [5.2, 5, 5.8])]),
  // He stoops: there is a great deal of him behind his neck.
  ell('skin', [0, 16.4, -3.4], [8, 4.6, 5]),
];
/** How far before him he goes, at (x, y). */
const front = (x, y) => { let [a, b] = [0, 16]; for (let i = 0; i < 14; i++) { const z = (a + b) / 2; if (min(TRUNK.d(x, y, z), ...BULK.map((s) => s.d(x, y, z))) < 0) a = z; else b = z; } return a; };
const BIB = { top: 8.6, wide: (y) => 8.8 - 0.16 * max(0, y + 1) - 2.6 * max(0, (y - 5.4) / 3.2) ** 2 };
const lames = (y, step = 3.1) => { const k = y / step - floor(y / step); return k; };
const outward = (c) => [c[0] * 0.5, 0.1, c[2] > 0 ? 9 : -9];
/** Over the one shoulder, across him, and round the other side of his belt. */
const sashOf = (s) => [
  [s * 7.6, 10.4, -9.6], [s * 9.4, 16.4, -8], [s * 9.6, 20.4, -2.6], [s * 8.6, 19.4, 3.6],
  ...[[7.2, 15.6], [5.2, 13], [2.8, 10.8], [0, 8.8], [-3, 6.4], [-6, 3.6], [-8.4, 0.8]].map(([x, y]) => [s * x, y, front(s * x, y) + (y < 9 ? 2.5 : 1.1)]),
  [-s * 10.8, 0.9, 5], [-s * 11.6, 1.6, 0], [-s * 9.6, 2.8, -5.4],
];
const chest = () => ({
  K, box: [-17, 17, -5, 24, -13.4, 16], blend: 1.5, shell: 0, core: SKIN[0],
  shapes: [
    TRUNK, ...BULK,
    // The bib of his apron, plate over plate; the strap of it goes round his neck.
    { tag: 'bib', hard: true, d: (x, y, z) => { if (z < 0) return 9; const t = min(TRUNK.d(x, y, z), BULK[0].d(x, y, z), BULK[3].d(x, y, z)); return max(abs(t - 0.9 - 0.7 * (1 - lames(y + 1.2))) - 0.75, abs(x) - BIB.wide(y), -5 - y, y - BIB.top); } },
    ...both((s) => [path('strap', [[s * 5.6, 8, front(s * 5.6, 8) + 0.8], [s * 6, 13, front(s * 6, 13) + 0.3], [s * 6.6, 18.6, 4.2], [s * 5.6, 21, -1.4]], 1, 1, { hard: true, flat: 1.4 })]),
    ...both((s) => [6.4, 2.6].map((y) => ell('rivet', [s * (BIB.wide(y) - 1.3), y, front(s * (BIB.wide(y) - 1.3), y) + 2.3], 0.62, H))),
    ...chain('chain', sashOf(1), outward, { from: 1 }), ...chain('chain', sashOf(-1), outward),
    // Mail, where his neck goes in; and what is in there.
    less({ tag: 'mail', hard: true, d: (x, y, z) => { const r = hypot(x, (z - 3.2) * 0.96); const w = 7.8 - 0.5 * (y - 16.4); return max(abs(r - w) - 0.7, 16 - y + 0.04 * z, y - 21.4); } }),
    { tag: 'hole', hard: true, d: (x, y, z) => max(hypot(x, z - 3.2) - 5.6, abs(y - 19.6) - 0.6) },
    hoop('rim', [0, 21.3, 3.2], 5.3, 0.75, 'y', H),
  ],
  paint: paints({
    skin: (q) => {
      const { x, y, z } = q;
      // Whoever had him first had a whip.
      if (z < -2 && abs(((y + x * 0.55 + 40) % 5.4) - 2.7) < 0.42 && vnoise(x * 0.3, y * 0.5, 0, 1504) > 0.42) return toneAt(LASH, lit(q, 0.1));
      return flesh(q, z > 0 && abs(x) < 0.5 && y > 9 ? -0.14 : 0);
    },
    bib: (q) => { const k = lames(q.y + 1.2); return q.y > BIB.top - 0.9 || abs(q.x) > BIB.wide(q.y) - 0.7 ? plate(q, 0.24) : k < 0.2 ? plate(q, 0.22) : k > 0.86 ? plate(q, -0.32) : plate(q, 0.02); },
    strap: (q) => leather(q, 0.06), rivet: (q) => steel(q, 0.06), chain: (q) => metal(SILVER, q, -0.02), rim: (q) => iron(q, 0.24), hole: () => DARK,
    mail: (q) => iron(q, (floor(atan2(q.x, q.z - 3.2) * 6.4) + floor(q.y * 0.9)) & 1 ? 0.02 : -0.22),
  }),
});
/** It is as wide as his hand; and there is a keyhole in it. */
const lock = () => ({
  K: 2.2, box: [-4.4, 4.4, -7.2, 1.4, -1.6, 2.2], shell: 0,
  shapes: [
    { tag: 'body', hard: true, d: (x, y, z) => max(hypot(max(abs(x) - 2, 0), max(abs(y + 3) - 1.7, 0)) - 1.9, abs(z) - 1.3) }, { tag: 'band', hard: true, d: (x, y, z) => { const d = hypot(max(abs(x) - 2, 0), max(abs(y + 3) - 1.7, 0)) - 1.9; return max(abs(d + 0.4) - 0.45, abs(z) - 1.65); } },
    ...both((s) => [ell('nail', [s * 2.7, -0.6, 1.5], 0.5, H), ell('nail', [s * 2.7, -5.4, 1.5], 0.5, H)]), hoop('eye', [0, -2.7, 1.3], 1.15, 0.42, 'z', H),
  ],
  paint: paints({ body: (q) => { const { x, y, z } = q; return z > 0.6 && (hypot(x, y + 2.7) < 0.85 || (abs(x) < 0.34 + 0.12 * max(0, -3 - y) && y < -2.7 && y > -5)) ? EYE[1] : brass(q, -0.1); }, band: (q) => brass(q, 0.1), nail: (q) => brass(q, 0.3), eye: (q) => brass(q, 0.26) }),
});
const shackle = () => ({
  K: 2.2, box: [-3, 3, -1.4, 4.6, -1.2, 1.2], shell: 0, shapes: [path('iron', [[-1.9, -1.4, 0], [-1.9, 1.6, 0], [-1.3, 3, 0], [0, 3.5, 0], [1.3, 3, 0], [1.9, 1.6, 0], [1.9, -1.4, 0]], 0.7, 0.7, H)],
  paint: paints({ iron: (q) => steel(q, -0.1) }),
});

/* ------------------------------------------------------------ his hood ------------------------------------------------------------ */

const HOOD = loft('hood', 'y', [
  [-4.6, 0, 0.6, 6.8, 6.4, 6.6], [-2, 0, 0.6, 5.7, 5.7, 5.8], [1.6, 0, 0.6, 4.9, 5.3, 5.2], [5.4, 0, 0.3, 4.9, 5.1, 5.2], [9, 0, -0.8, 4.2, 4.2, 4.8], [12.4, 0, -2.8, 3, 2.9, 3.6], [15.4, 0, -5.4, 1.9, 1.8, 2.4], [17.4, 0, -8, 0.9, 0.9, 1.2],
]);
const SLIT = { y: 4.4, half: 3.7, high: 0.62 };
const hood = () => ({
  K: 2, box: [-8, 8, -5, 19, -12.6, 8], blend: 0.8, shell: 0,
  shapes: [
    less(HOOD, { d: (x, y, z) => max(abs(y - SLIT.y - 0.05 * abs(x)) - SLIT.high, abs(x) - SLIT.half, 2 - z) }),
    { tag: 'dark', hard: true, d: (x, y, z) => HOOD.d(x, y, z) + 1.3 },
    // What there is to see of him.
    { tag: 'eye', hard: true, d: (x, y, z) => max(abs(y - SLIT.y - 0.05 * abs(x)) - 0.9, abs(x) - SLIT.half - 0.4, HOOD.d(x, y, z) + 1, 2 - z) },
    // A keel down the front of it, and one over the top; a brow to the slit; and a hem.
    { tag: 'keel', hard: true, d: (x, y, z) => max(HOOD.d(x, y, z) - 0.75, abs(x) - 0.62, abs(y - SLIT.y) < 1.1 && z > 0 ? 1 : -1, -4.2 - y) },
    { tag: 'brow', hard: true, d: (x, y, z) => max(HOOD.d(x, y, z) - 0.85, min(abs(y - SLIT.y - 0.05 * abs(x) - 1.35), abs(y - SLIT.y - 0.05 * abs(x) + 1.3)) - 0.5, abs(x) - 4.9, 0.4 - z) },
    { tag: 'hem', hard: true, d: (x, y, z) => max(abs(HOOD.d(x, y, z) - 0.2) - 0.7, abs(y + 3.9) - 0.7) },
    { tag: 'band', hard: true, d: (x, y, z) => max(HOOD.d(x, y, z) - 0.55, abs(y - 8.6 + 0.24 * z) - 0.7) },
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + 0.35; const [x, z] = [sin(a), cos(a)]; let r = 0; while (HOOD.d(x * r, 8.6 - 0.24 * z * r, z * r - 0.7) < 0.4) r += 0.1; return ell('rivet', [x * r, 8.6 - 0.24 * z * r, z * r - 0.7], 0.5, H); }),
    ...both((s) => [ell('rivet', [s * 4.4, SLIT.y + 1.4, 3.4], 0.5, H), ell('rivet', [s * 4.4, SLIT.y - 1.3, 3.5], 0.5, H)]),
    // The end of it has been hammered over, and there is a ring through that to hang it up by.
    hoop('ring', [0, 16.6, -9.6], 1.35, 0.4, 'x', H),
  ],
  paint: paints({
    dark: () => DARK, eye: ({ x, y }) => { const r = hypot((abs(x) - 1.7) / 1.1, (y - SLIT.y) / 0.7); return r < 0.5 ? EYE[3] : r < 1 ? EYE[2] : EYE[1]; },
    hood: (q) => {
      const { x, y, z } = q;
      // Somebody had to breathe in there once.
      if (z > 3 && y < 1.6 && y > -2.4 && abs(x) > 1 && abs(x) < 3.8 && abs(((abs(x) - 1) % 1.4) - 0.7) < 0.36 && abs(((y + 10) % 1.4) - 0.7) < 0.36) return DARK;
      const a = atan2(x, z + 0.4);
      return iron(q, wave(a + PI / 5, TAU / 5) > 0.95 ? -0.26 : 0);
    },
    keel: (q) => iron(q, 0.3), brow: (q) => iron(q, 0.34), hem: (q) => iron(q, 0.28), band: (q) => iron(q, 0.2), rivet: (q) => steel(q, 0), ring: (q) => iron(q, 0.3),
  }),
});

/* ------------------------------------------------------------ below the belt ------------------------------------------------------------ */

const hips = () => ({
  K, box: [-12, 12, -6.4, 4.4, -9.4, 11], blend: 1.3, shell: 0,
  shapes: [
    loft('hose', 'y', [[-6, 0, 0, 5.6, 5.2, 5.6], [-3, 0, 0, 8.6, 6.8, 7], [0.4, 0, 0.4, 9.4, 7.8, 7], [3.8, 0, 0.8, 9.2, 8, 6.6]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.17, z - 0.7) - 8.5) - 0.75, abs(y - 1.9) - 1.5) },
    { tag: 'buckle', hard: true, d: (x, y, z) => { const [a, b] = [abs(x) - 2.3, abs(y - 1.9) - 1.5]; return max(abs(max(a, b)) - 0.55, abs(z - 9.8) - 0.9); } }, slab('buckle', [0, 1.9, 9.8], [0.4, 1.5, 0.8], 0.2),
    slab('pouch', [-9.7, -1.4, 3], [1.5, 2.6, 2.4], 0.7), slab('flap', [-10, 0.2, 3], [1.6, 1.3, 2.7], 0.5),
  ],
  paint: paints({ hose: (q) => wine(q, wave(atan2(q.x, q.z) * 7, 2.6) > 0.7 ? -0.12 : 0), belt: (q) => (wave(atan2(q.x, q.z) * 8.5 + 1.2, 2.4) < 0.22 && abs(q.y - 1.9) < 0.6 ? toneAt(BRASS, 0.7) : leather(q, 0.02)), buckle: (q) => steel(q, 0), pouch: (q) => leather(q, 0.12), flap: (q) => leather(q, 0.24) }),
});
const APRON = loft('apron', 'y', [[-18, 0, 0.6, 12.4, 11.4, 11], [-10, 0, 0.6, 11.8, 10.6, 10], [-4, 0, 0.6, 11, 9.6, 9], [1.4, 0, 0.6, 10.2, 8.9, 8]]);
const SPAN = { top: 0.6, low: -15.2, step: 3.2, split: -5.6 };
/** To his shins, in plates, each over the next; and there is a slit in it from the knee, or he could not walk. */
const apron = () => ({
  K, box: [-13.4, 13.4, -17, 1.6, -2, 14.6], shell: 0,
  shapes: [
    { tag: 'apron', hard: true, d: (x, y, z) => { const a = atan2(x, z); const k = lames(y - SPAN.top, SPAN.step); const hem = SPAN.low - 0.9 * cos(a * 2.4); return max(abs(APRON.d(x, y, z) - 0.7 * (1 - k)) - 0.62, (abs(a) - 1.02) * 11, hem - y, y - SPAN.top, y < SPAN.split ? 0.42 - abs(x) : -1); } },
    ...both((s) => [-2.6, -5.8, -9, -12.2].map((y) => { const a = s * 0.86; let r = 6; while (APRON.d(sin(a) * r, y, cos(a) * r) < 1.1) r += 0.1; return ell('rivet', [sin(a) * r, y, cos(a) * r], 0.6, H); })),
    ...both((s) => [-9, -12.2].map((y) => { let r = 6; while (APRON.d(s * 1.6, y, r) < 1.1) r += 0.1; return ell('rivet', [s * 1.6, y, r], 0.52, H); })),
  ],
  paint: paints({
    apron: (q) => {
      const { x, y, z } = q;
      if (APRON.d(x, y, z) < -0.1) return leather(q, -0.1);
      const k = lames(y - SPAN.top, SPAN.step);
      const a = atan2(x, z);
      // What he has wiped off on it, and what has been through it.
      return abs(a) > 0.95 || k < 0.2 || y < SPAN.low + 0.4 ? plate(q, 0.24) : k > 0.86 ? plate(q, -0.34) : vnoise(x * 0.42, y * 0.2, 2, 1505) > 0.7 ? plate(q, -0.16) : plate(q, 0.02);
    },
    rivet: (q) => steel(q, 0.02),
  }),
});
/** A rag of the house's own velvet, that he has through his belt to wipe it with. */
const rag = () => ({
  K: 1.8, box: [-3.4, 3.4, -13.4, 1.4, -1.6, 1.8], shell: 0,
  shapes: [{ tag: 'rag', hard: true, d: (x, y, z) => { const w = 1.5 + 0.13 * -y; return max(abs(z - 0.5 * sin(x * 1.7 + y * 0.2) * clamp01(-y / 5)) - 0.45, abs(x) - w, y - 1, -11.4 - 1.2 * sin(x * 1.4) - y); } }],
  paint: paints({ rag: (q) => wine(q, 0.12 + 0.2 * sin(q.x * 1.7 + q.y * 0.2)) }),
});

const LEG = [[-11, 0, 0.1, 3.2, 3.3, 3.4], [-6, 0, 0.2, 4.1, 4.3, 4.2], [-1, 0, 0, 5, 5.2, 5.4], [2.2, 0, 0, 4.2, 4.6, 4.8]];
const thigh = (s) => () => ({
  K, box: [-6.2, 6.2, -12.6, 3, -6.2, 6.4], blend: 1.2, shell: 0,
  shapes: [rucked(loft('hose', 'y', LEG), -9.6, 3, 0.3), ...(s < 0 ? [{ tag: 'strap', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 4.6) - 0.55, abs(y + 4 - x * 0.12) - 0.9) }] : [])],
  paint: paints({ hose: (q) => wine(q, wave(atan2(q.x, q.z) * 5 + q.y * 0.3, 2.6) > 0.72 ? -0.12 : 0), strap: (q) => leather(q, 0.1) }),
});
const SHIN = [[-8.6, 0, 0, 2.6, 2.7, 2.8], [-4.4, 0, -0.3, 3.3, 3.3, 4], [-0.6, 0, 0, 3.5, 3.7, 3.7], [1.6, 0, 0, 3.2, 3.5, 3.3]];
const shin = (s) => () => ({
  K, box: [-5.6, 5.6, -10, 3.4, -6, 6.6], blend: 1, shell: 0,
  shapes: [
    loft('hose', 'y', SHIN),
    // A plate on the front of it, with a knee to that; and round the left ankle, what he came with.
    { tag: 'greave', hard: true, d: (x, y, z) => { const f = 3.8 + 0.03 * y; const r = hypot(x, z * (z > 0 ? 0.9 - 0.02 * abs(x) : 1)); return max(abs(r - f - 0.12 * (-y - 4)) - 0.6, (abs(atan2(x, z)) - 1.25) * 4, y + 0.2, -8.4 - y); } },
    cut(ell('knee', [0, 0.6, 1.2], [3.9, 3, 4.2], H), (x, y, z) => 0.6 - z), ell('boss', [0, 0.7, 5.2], [1.1, 1.1, 0.8], H),
    ...[-2.4, -6].map((y) => ({ tag: 'strap', hard: true, d: (x, y0, z) => max(abs(hypot(x, z + 0.2) - 4) - 0.55, abs(y0 - y) - 0.7, z - 1) })),
    ...(s < 0 ? [hoop('cuff', [0, -7.9, 0], 3.7, 0.95, 'y', H), link('loose', [-4.4, -8, 1], [0, -1, 0.2], [1, 0, 0], 0.9, 0.95, 0.42)] : []),
  ],
  paint: paints({ hose: (q) => wine(q, -0.04), greave: (q) => plate(q, abs(q.x) < 0.5 ? 0.24 : q.y > -0.9 || q.y < -7.7 ? 0.22 : 0), knee: (q) => plate(q, 0.14), boss: (q) => steel(q, 0), strap: (q) => leather(q, 0.1), cuff: (q) => iron(q, 0.3), loose: (q) => metal(SILVER, q, 0) }),
});
const foot = (s) => () => ({
  K: 1.8, box: [-4.4, 4.4, -3, 3, -4.6, 8.2], blend: 0.9, shell: 0,
  shapes: [
    path('boot', [[0, 2, 0], [0, -0.6, 0.2]], 2.9, 2.8),
    loft('boot', 'z', [[-3.6, 0, -1, 1.9, 1.4, 1.5], [-1.4, 0, -0.7, 2.9, 1.9, 1.8], [2, s * 0.2, -0.8, 3.1, 1.8, 1.7], [5.2, s * 0.4, -1.1, 3.2, 1.4, 1.4], [7, s * 0.4, -1.4, 2.4, 0.9, 1.1]]),
    { ...cut(worked(loft('cap', 'z', [[-3.6, 0, -1, 1.9, 1.4, 1.5], [-1.4, 0, -0.7, 2.9, 1.9, 1.8], [2, s * 0.2, -0.8, 3.1, 1.8, 1.7], [5.2, s * 0.4, -1.1, 3.2, 1.4, 1.4], [7, s * 0.4, -1.4, 2.4, 0.9, 1.1]]), () => 0.55), (x, y, z) => max(3.6 - z, -2.5 - y)), hard: true },
    slab('sole', [s * 0.24, -2.6, 2], [3.2, 0.4, 5.4], 0.3), { tag: 'buckle', hard: true, d: (x, y, z) => max(abs(hypot(x, (y + 0.2) * 1.1, 0) - 3.1) - 0.5, abs(z - 1.6 + 0.3 * y) - 0.7, -1.4 - y) },
  ],
  paint: paints({ boot: (q) => leather(q, 0.02), cap: (q) => plate(q, abs(q.z - 3.9) < 0.5 ? 0.26 : 0.04), sole: () => LEATHER[0], buckle: (q) => leather(q, 0.24) }),
});

/* ------------------------------------------------------------ his arms ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-7, 7, -13, 6, -7, 7], blend: 1.3, shell: 0, core: SKIN[0],
  shapes: [
    ell('skin', [s * 0.8, -0.6, 0], [5.4, 5.6, 5.8]), ell('skin', [s * 0.3, -5.6, 1.3], [4.4, 4, 4.2]), ell('skin', [s * 0.4, -5.4, -1.8], [4, 4.6, 3.6]),
    loft('skin', 'y', [[-12, 0, 0, 3.2, 3.2, 3.3], [-9, 0, 0, 3.7, 3.9, 3.8], [-4, 0, 0, 4.2, 4.4, 4.4]]),
    ...(s < 0 ? [{ tag: 'strap', hard: true, d: (x, y, z) => max(abs(hypot(x + 0.4, z) - 4.7) - 0.6, abs(y + 9.6) - 0.9) }] : []),
  ],
  paint: paints({ strap: (q) => leather(q, 0.1), skin: (q) => (s < 0 && q.x < -1.4 && q.y < 3.6 && q.y > -8.4 && tally(q.z + 20, q.y + 20, 7, 5.6) ? INK : flesh(q)) }),
});
/** Over the shoulder the axe comes down past: three plates, and the top one has a collar to it. */
const pauldron = () => {
  const domes = [[[0.8, 0.4, 0], [7.4, 6.2, 7.6]], [[1.6, -2.6, 0], [7.4, 5.8, 7.4]], [[2, -5.6, 0], [6.8, 5.2, 6.8]]];
  const skin = (i) => { const [c, r] = domes[i]; return { tag: `lame${i}`, hard: true, d: (x, y, z) => { const e = hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]); return max(abs((e - 1) * r[1]) - 0.7, c[1] - 0.6 - y, -3.4 - x); } }; };
  return {
    K, box: [-4.6, 10.4, -7.6, 10.6, -8.8, 8.8], shell: 0,
    shapes: [
      skin(0), skin(1), skin(2),
      { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(z * 0.86, (y - 3.4) * 0.9) - 6.2 + 0.1 * x) - 0.6, abs(x + 2.8 - 0.14 * (y - 6)) - 0.6, 5 - y) },
      horn('spike', [3.6, 6, 0], [0.5, 1, 0], 4.6, 1.5), horn('spike', [2.6, 5.6, 4.4], [0.4, 0.9, 0.5], 3.6, 1.3), horn('spike', [2.6, 5.6, -4.4], [0.4, 0.9, -0.5], 3.6, 1.3),
      ...[-5, 0, 5].map((z) => ell('rivet', [8.4 - 0.05 * z * z, -2.8, z], 0.65, H)),
    ],
    paint: paints({ ...Object.fromEntries([0, 1, 2].map((i) => [`lame${i}`, (q) => plate(q, q.y < domes[i][0][1] + 0.6 ? 0.26 : i ? -0.06 : 0.04)])), collar: (q) => plate(q, q.y > 8 ? 0.28 : 0.06), spike: (q) => steel(q, -0.22 + 0.4 * q.shape.along(q.x, q.y, q.z)), rivet: (q) => steel(q, 0) }),
  };
};
const wound = Array.from({ length: 40 }, (_, i) => { const a = i * 0.56; const r = 4.15 - i * 0.018; return [sin(a) * r, -1.4 - i * 0.165, cos(a) * r]; });
const fore = (s) => () => ({
  K, box: [-6, 6, -11.4, 4, -6, 6], blend: 1.1, shell: 0, core: SKIN[0],
  shapes: [
    loft('skin', 'y', [[-10.4, 0, 0, 2.1, 2.3, 2.2], [-7.6, 0, 0, 2.7, 2.9, 2.8], [-3, 0, 0.2, 4, 4, 3.9], [0.6, 0, 0, 3.7, 3.7, 3.8], [3, 0, 0, 2.6, 2.6, 2.8]]),
    ...(s > 0
      ? [{ tag: 'bracer', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3.9 - 0.2 * (y + 4)) - 0.6, abs(y + 5) - 3.9) }, ...[-1.6, -5, -8.4].map((y) => hoop('band', [0, y, 0], 4 + 0.2 * (y + 4), 0.75, 'y', H))]
      : [...chain('chain', wound, (c) => [c[0], 0, c[2]], { half: 0.8, wide: 0.85, r: 0.42 })]),
    { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3 - 0.16 * (y + 10)) - 0.6, abs(y + 9.4) - 1.5) },
  ],
  paint: paints({ skin: (q) => flesh(q), bracer: (q) => leather(q, 0.06), band: (q) => iron(q, 0.26), chain: (q) => metal(SILVER, q, -0.04), cuff: (q) => leather(q, 0.16) }),
});
const hand = (s) => () => ({ K: 2, box: [-4, 4, -3.4, 4, -3.6, 3.6], blend: 0.7, shell: 0, shapes: fist(s, 1.75), paint: paints({ hand: (q) => leather(q, 0.1), finger: (q) => leather(q, 0.2) }) });

/* ------------------------------------------------------------ his axe ------------------------------------------------------------ */

const DOOR = { z: [1.2, 16.6], y: [14, 38.6] };
/** How far in from the outline of the door a place is. */
const inDoor = (y, z) => {
  const mid = (DOOR.z[0] + DOOR.z[1]) / 2;
  const half = (DOOR.z[1] - DOOR.z[0]) / 2;
  // Its arch comes to a point.
  const top = 28 + sqrt(max(0, 13 ** 2 - (abs(z - mid) + 13 - half) ** 2));
  return min(z - DOOR.z[0], DOOR.z[1] - z, y - DOOR.y[0], (top - y) * 0.75);
};
const edgeOf = (y) => 25.6 - ((y - 27) / 19.6) ** 2 * 6.6;
const HINGES = [17.4, 24, 30];
const axe = () => ({
  K: 1.9, box: [-4.2, 4.2, -24, 48, -9.4, 27], shell: 0,
  shapes: [
    path('haft', [[0, -22, 0], [0, 45, 0]], 1.35, 1.25, H),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.6 - 0.22 * wave(y + atan2(x, z) * 0.35, 2.2), abs(y + 6) - 11) },
    { tag: 'door', hard: true, d: (x, y, z) => max(-inDoor(y, z), abs(x) - 1.35) },
    { tag: 'frame', hard: true, d: (x, y, z) => { const e = inDoor(y, z); return max(-e, e - 1.5, abs(x) - 1.95); } },
    // A round window, leaded; there is a light on inside.
    { tag: 'lamp', hard: true, d: (x, y, z) => max(hypot(y - AXE.window[1], z - AXE.window[2]) - 3.1, abs(x) - 1.55) },
    { tag: 'lead', hard: true, d: (x, y, z) => { const [a, b] = [y - AXE.window[1], z - AXE.window[2]]; const r = hypot(a, b); return max(min(abs(r - 3.2) - 0.5, max(min(abs(a), abs(b)) - 0.34, r - 3.2)), abs(x) - 2.05); } },
    // Three hinges, and a leaf at the end of each.
    ...HINGES.map((h) => ({ tag: 'hinge', hard: true, d: (x, y, z) => max(min(max(abs(y - h) - 1 + 0.02 * z, abs(z - 5) - 6.6), hypot((z - 12.4) / 1.5, y - h) - 1.4), abs(x) - 1.9) })),
    ...HINGES.map((h) => ({ tag: 'hinge', hard: true, d: (x, y, z) => max(hypot(x, z) - 2.4, abs(y - h) - 1.6) })),
    ...HINGES.flatMap((h) => [4.4, 8.2, 12.2].flatMap((z) => both((s) => [ell('nail', [s * 1.9, h, z], 0.52, H)]))),
    // A knocker.
    ...both((s) => [hoop('ring', [s * 2.1, AXE.ring[1] - 1.5, AXE.ring[2]], 1.6, 0.44, 'x', H), ell('ring', [s * 1.9, AXE.ring[1] + 0.2, AXE.ring[2]], 0.85, H)]),
    // The edge, longer than the door is above it and below; and what it is swung by, behind.
    { tag: 'edge', hard: true, d: (x, y, z) => { const out = edgeOf(y) - z; const at = 15.6 + 0.075 * max(0, abs(y - 26.4) - 11) ** 1.9; return max((abs(x) - 0.22 - 1.5 * min(1, max(0, out) / 6.4)) * 0.9, -out, at - z, abs(y - 27) - 19.4); } },
    slab('weight', [0, 26, -5.4], [2.9, 6, 2.9], 0.9), slab('neck', [0, 26, -2.2], [1.7, 4.4, 2.2], 0.4), ...both((s) => [22.4, 29.6].map((y) => ell('nail', [s * 2.9, y, -5.4], 0.85, H))),
    horn('spike', [0, 44, 0], [0, 1, 0], 3.6, 1.5), hoop('collar', [0, 43.6, 0], 1.3, 0.8, 'y', H), hoop('collar', [0, 12.4, 0], 1.4, 0.8, 'y', H), slab('foot', [0, -22.2, 0], [1.9, 1.2, 1.9], 0.5),
  ],
  paint: paints({
    haft: (q) => oak(q, atan2(q.x, q.z) * 2, q.y, 0.04), grip: (q) => leather(q, wave(q.y + atan2(q.x, q.z) * 0.35, 2.2) > 0.75 ? 0.24 : 0.04),
    door: (q) => {
      const { y, z } = q;
      if (y < 31 && y > 14.8 && tally(z - 1.4 + (floor(y / 6.4) & 1) * 1.2, y + 0.4, 7.4, 6.6)) return OAK[5];
      return wave(z - 2.6, 3.1) > 0.84 ? OAK[0] : oak(q, z, y, 0.08 + 0.1 * (floor((z - 1) / 3.1) & 1));
    },
    frame: (q) => iron(q, 0.24), lamp: ({ y, z }) => { const r = hypot(y - AXE.window[1], z - AXE.window[2]); return LAMP[r < 0.9 ? 3 : r < 1.9 ? 2 : 1]; }, lead: (q) => iron(q, 0.1), hinge: (q) => iron(q, 0.12), nail: (q) => steel(q, -0.04), ring: (q) => brass(q, 0.14),
    edge: (q) => { const out = edgeOf(q.y) - q.z; return out < 1.1 ? EDGE[4] : out < 3.4 ? steel(q, 0.1) : out < 4 ? steel(q, -0.4) : plate(q, 0.06); },
    weight: (q) => plate(q, abs(q.y - 26) > 5 ? 0.24 : -0.04), neck: (q) => iron(q, 0.1), spike: (q) => steel(q, 0), collar: (q) => iron(q, 0.3), foot: (q) => iron(q, 0.24),
  }),
});

/* ------------------------------------------------------------ the block, his keys, his stone ------------------------------------------------------------ */

/** Oak; bound twice round; with a place in the edge of it for a chin, and more than one mark across the middle. */
const CUTS = [[-1.2, 0.1, 5.4], [0.2, -0.06, 6.4], [1.5, 0.16, 4.2], [-2.8, 0.22, 3], [2.9, -0.14, 3.4]];
const block = () => {
  const drum = lathe('oak', [0, 0, 0], [[-5, 8], [-4.4, 8.4], [0, 8.1], [4.4, 8.4], [5, 8]]);
  return {
    K, box: [-9.8, 9.8, -5.2, 5.4, -9.8, 9.8], shell: 0,
    shapes: [
      less(drum, { d: (x, y, z) => hypot(x / 1.1, y - 6.6, 0) - 3.6 + 0.62 * max(0, 8.6 - z) }, { d: (x, y, z) => max(min(...CUTS.map(([a, b, l]) => max(abs(z + 1.2 - a - b * x) - 0.3, abs(x) - l))), 4.1 - y) }),
      ...[-2.7, 2.5].map((y) => ({ tag: 'band', hard: true, d: (x, y0, z) => max(abs(hypot(x, z) - 8.5) - 0.65, abs(y0 - y) - 0.95, abs(y0 - y) < 1 && y > 0 && z > 7 && abs(x) < 3 ? 1 : -1) })),
      ...both((s) => [hoop('ring', [s * 9, 0, 0], 1.2, 0.42, 'z', H)]),
    ],
    paint: paints({
      band: (q) => (wave(atan2(q.x, q.z) * 8.5, 3) < 0.2 ? steel(q, 0) : iron(q, 0.2)), ring: (q) => iron(q, 0.3),
      oak: (q) => {
        const { x, y, z } = q;
        if (abs(q.ny) < 0.6) return wave(atan2(x, z) * 8.4, 2.6) > 0.86 ? OAK[0] : oak(q, atan2(x, z) * 8.4, y, 0.06);
        if (y > 3.6 && y < 4.5) return OAK[1];
        const r = hypot(x - 0.7, z + 0.5) + 0.7 * vnoise(x * 0.4, z * 0.4, 0, 1506);
        // They have been scrubbing at it for three hundred years.
        return y > 0 && hypot(x / 1.3, z + 1.2) < 3.8 + 1.6 * vnoise(x * 0.5, z * 0.5, 0, 1507) ? toneAt([0x3c1a16, 0x5a2a22, 0x77402f], lit(q, 0.1)) : toneAt(END, lit(q, wave(r, 1.7) > 0.72 ? -0.2 : 0.04));
      },
    }),
  };
};
/** Its ring is at the top, and the end of it at the bottom. */
const key = () => ({
  K: 2.3, box: [-2.4, 3, -9.6, 0.8, -0.9, 0.9], shell: 0,
  shapes: [hoop('brass', [0, -1.4, 0], 1.5, 0.46, 'z', H), ...both((s) => [ell('brass', [s * 1.6, -1.4, 0], [0.7, 0.7, 0.55], H)]), path('brass', [[0, -3, 0], [0, -9, 0]], 0.55, 0.55, H), hoop('brass', [0, -3.6, 0], 0.55, 0.42, 'y', H), slab('brass', [1.4, -8.3, 0], [1.2, 0.8, 0.35], 0.1), slab('brass', [1, -6.7, 0], [0.8, 0.4, 0.35], 0.1)],
  paint: paints({ brass: (q) => brass(q, 0.08) }),
});
const stone = () => ({ K: 2.2, box: [-1.3, 1.3, -3, 3, -1.1, 1.1], shell: 0, shapes: [slab('stone', [0, 0, 0], [0.95, STONE / 2, 0.7], 0.4)], paint: paints({ stone: (q) => toneAt(SLATE, lit(q, 0.1)) }) });

/* ------------------------------------------------------------ and what is the dungeon's ------------------------------------------------------------ */

/** A gibbet: iron bars in the shape of somebody, with a lid, a lock, and a ring to hang it from. Its floor is at 0. */
const cage = () => {
  const R = (y) => (y < 22 ? 9.4 + 0.06 * y - 0.0026 * y * y : 9.5 - 5 * clamp01((y - 22) / 7) ** 1.3);
  const bars = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU + 0.2; return path('bar', [0, 6, 12, 18, 22, 25, 29, 33].map((y) => { const r = y > 29 ? 4.4 : R(y); return [sin(a) * r, y, cos(a) * r]; }), 0.62, 0.62, H); });
  return {
    K: 1.35, box: [-11, 11, -4, 42, -11, 11.6], shell: 0,
    shapes: [
      ...bars, ...[1, 8.4, 16, 23.4].map((y) => hoop('hoop', [0, y, 0], R(y) + 0.2, 0.85, 'y', H)), hoop('hoop', [0, 29.4, 0], 4.7, 0.8, 'y', H),
      { tag: 'floor', hard: true, d: (x, y, z) => max(hypot(x, z) - 9.4, abs(y - 0.6) - 0.6, min(abs(((x + 30) % 2.6) - 1.3), abs(((z + 30) % 2.6) - 1.3)) - 0.5) },
      lathe('lid', [0, 38, 0], [[0, 1], [1, 1.6], [2.8, 4], [4, 5.4], [5.4, 5.4]]), hoop('ring', [0, 39.2, 0], 1.7, 0.62, 'z', H),
      ...Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * TAU + 0.4; return horn('spike', [sin(a) * 7, 0.2, cos(a) * 7], [0, -1, 0], 3.6, 1); }),
      slab('lock', [0, 15.6, 10.2], [2, 2.4, 1], 0.4),
    ],
    paint: paints({ bar: (q) => plate(q, 0.02), hoop: (q) => plate(q, 0.14), floor: (q) => iron(q, 0.16), lid: (q) => plate(q, q.y < 34.2 ? 0.26 : -0.04), ring: (q) => iron(q, 0.3), spike: (q) => steel(q, -0.1), lock: (q) => (hypot(q.x, q.y - 15.8) < 0.7 ? DARK : brass(q, 0.06)) }),
  };
};
/** What goes on the end of a chain, its point turned back the way it came. It hangs from 0. */
const hook = () => ({
  K: 1.8, box: [-3, 9, -14.6, 2, -1.8, 1.8], shell: 0,
  shapes: [hoop('iron', [0, 0, 0], 1.4, 0.55, 'z', H), path('iron', [[0, -1.4, 0], [0, -7.6, 0], [1.4, -11.4, 0], [4.4, -12.8, 0], [7, -11, 0], [7.4, -7.6, 0], [6.6, -4.6, 0]], 1.15, 0.5, H), path('iron', [[7.1, -8, 0], [5, -8.6, 0]], 0.7, 0.4, H)],
  paint: paints({ iron: (q) => (q.x > 5.6 ? steel(q, 0.1) : plate(q, 0.06)) }),
});
/** One link of the great ones, its length along y. */
const great = () => ({ K: 2.2, box: [-1.9, 1.9, -2.9, 2.9, -0.8, 0.8], shell: 0, shapes: [link('iron', [0, 0, 0], [0, 1, 0], [0, 0, 1], 1.15, 1.15, 0.5)], paint: paints({ iron: (q) => metal(SILVER, q, -0.06) }) });

const ONCE = { hips, chest, head: hood, apron, rag, lock, shackle, pauldron, axe, block, key, stone, cage, hook, link: great };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function mordrakeForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], MORDRAKE_U, list));
}
