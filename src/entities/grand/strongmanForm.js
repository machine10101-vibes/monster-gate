import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fist, lit, worked } from '../manForm.js';
import { AMBER, CREAM, RED, TAN, gilt, iron, leather, oiled as tan, star5, striped, wool } from './showPaint.js';
import { EMBER, nub } from './squibPaint.js';
import { GLOW } from '../piratePaint.js';

/**
 * The Great Bolo, Strongest Man Alive, carved in pieces over the kit's man with the bones of something a good deal larger: shoulders three heads across, a chest like a
 * boiler, and short legs under it that have never been asked to hurry. He is in his bathing suit, red stripes and cream, to the knee. The
 * belt was given to him, and the plate on the front of it is as big as a cartwheel and has the spokes. His head shines; he sees to it. The
 * moustache is waxed out past his ears and round at the ends.
 *
 * The barbell is two cannonballs and an axle. It says on them what they weigh. (How he goes about it: src/entities/grand/strongman.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const BOLO_U = 0.046;
const U = BOLO_U;
export const BOLO_BONES = { hip: 18.2, waist: 2.2, neck: [0, 16.4, 1.9], shoulder: [10.2, 13.6, -0.2], arm: 9.4, grip: 10.6, wrist: 9.4, leg: [4.7, 0, 0], thigh: 8, shin: 7.4, sole: 2.8 };
const H = { hard: true };
/** His bathing suit's own white, and what he blacks his moustache with. */
const WHITE = [0x3c3226, 0x675843, 0x8e7d62, 0xb0a084, 0xcfc1a4, 0xe2d8c0];
const BLACKED = [0x070506, 0x100c0c, 0x1a1414, 0x271e1c, 0x3a2d28, 0x54433a];
const SHINE = [0xe8c8a4, 0xf4dfc4];

/* ------------------------------------------------------------ his chest, and what there is of the suit there ------------------------------------------------------------ */

const TRUNK = loft('skin', 'y', [[-3, 0, 0.2, 7.2, 6, 5.4], [0.4, 0, 0.5, 7.9, 6.9, 5.6], [4, 0, 0.5, 8.7, 7, 6], [8, 0, 0.3, 10, 6.9, 6.5], [11.4, 0, 0, 10.4, 6.3, 6.4], [14, 0, -0.5, 8.4, 4.5, 5.4], [16.2, 0, 0, 5, 3.6, 4.2], [18, 0, 0.9, 3.6, 3.2, 3.6]]);
const PECS = both((s) => ell('skin', [s * 4.5, 10, 4], [4.9, 3.7, 3.3]));
const BODY = [TRUNK, ...PECS];
const skinAt = (x, y, z) => min(...BODY.map((o) => o.d(x, y, z)));
/** Where the suit stops: low before him, and a strap over each shoulder. */
const neckline = (x, y, z) => { const a = abs(x); const scoop = (z > 0 ? 9.6 : 11) + 0.05 * x * x - y; return max(-max(scoop, 1.55 - abs(a - 5.9 + 0.1 * (y - 10))), a - 9.6 + 0.24 * max(0, y - 9)); };
const row = (x, y, z) => y + 0.03 * x * x * (z > 0 ? 0.6 : 0.3) + 60;
const chest = () => ({
  K: 2.1, box: [-12.6, 12.6, -4, 19.6, -8.4, 9.4], blend: 1.1, core: TAN[1],
  shapes: [
    ...BODY, ...both((s) => ell('skin', [s * 8.8, 13.4, -0.4], [3.4, 2.9, 3.6])), ...both((s) => path('skin', [[s * 3, 17, 0.2], [s * 6, 15.4, -1], [s * 8.6, 14, -1]], 2.6, 2.4)), path('skin', [[0, 15, 0.6], [0, 19, 1.9]], 4, 3.7),
    { tag: 'suit', hard: true, d: (x, y, z) => max(abs(skinAt(x, y, z) - 0.28) - 0.46, neckline(x, y, z)) },
    // His first medal, pinned to the strap.
    slab('ribbon', [-5.6, 11.4, 6.9], [0.8, 1.2, 0.35], 0.2, { rot: [-0.2, -0.3, 0] }), { tag: 'medal', hard: true, d: (x, y, z) => max(hypot(x + 5.7, y - 9.5) - 1.15, abs(z - 7.5) - 0.5) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'suit') return neckline(x, y, z) > -0.5 ? wool(WHITE, q, 0) : striped(q, row(x, y, z), 1.9, 0.02, RED, WHITE);
    if (tag === 'ribbon') return wool(RED, q, 0.3);
    if (tag === 'medal') return gilt(q, 0.16);
    // Hair, in the middle of it, in one curl.
    if (z > 4 && y > 9.6 && abs(x) < 2.4 && abs(hypot(x, y - 11.8) - 0.9 - 0.16 * atan2(y - 11.8, x)) < 0.28) return BLACKED[1];
    return tan(q, 0.02 + (z > 3 && abs(x) < 0.4 && y > 7 ? -0.18 : 0));
  },
});

/* ------------------------------------------------------------ the belt, and the rest of the suit ------------------------------------------------------------ */

const WAIST = loft('belt', 'y', [[-3, 0, 0.1, 7.6, 6.2, 5.8], [0.4, 0, 0.4, 7.9, 6.9, 5.9], [4, 0, 0.5, 8.1, 7, 5.7]]);
/** The plate: its middle, and how big round. */
const PLATE = { at: [0, 0.9, 8.5], r: 5 };
const wheel = (x, y) => { const [u, v] = [x, y - PLATE.at[1]]; const r = hypot(u, v); const a = (atan2(u, v) / (2 * PI)) * 8; const across = abs(a - floor(a + 0.5)) * ((2 * PI) / 8) * r; return { r, across, u, v }; };
const hips = () => ({
  K: 2.2, box: [-10, 10, -6.4, 7, -8, 11], blend: 0.8, core: RED[1],
  shapes: [
    loft('suit', 'y', [[-5.6, 0, 0, 7.4, 4.8, 5], [-2, 0, 0, 8, 5.7, 6.2], [2, 0, 0.3, 7.6, 6.2, 5.6]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(WAIST.d(x, y, z) - 0.5) - 0.62, abs(y - 0.9) - 2.8) }, ...both((k) => ({ tag: 'edge', hard: true, d: (x, y, z) => hypot(WAIST.d(x, y, z) - 1, y - 0.9 - k * 2.6) - 0.44 })),
    { tag: 'plate', hard: true, d: (x, y, z) => { const { r, across } = wheel(x, y); const w = z - PLATE.at[2] + 0.02 * r * r; return max(min(max(abs(r - PLATE.r + 0.55) - 0.75, abs(w) - 0.85), max(across - 0.5, abs(w) - 0.6, r - PLATE.r), max(r - 1.9, abs(w - 0.2) - 1), max(r - PLATE.r, abs(w + 0.5) - 0.35)), r - PLATE.r - 0.25); } },
    ...both((s) => ({ tag: 'side', hard: true, d: (x, y, z) => { const a = hypot((z - 1) * 1, y - 0.9); return max(a - 2, abs(WAIST.d(x, y, z) - 1.2) - 0.4, 4 - x * s); } })),
    ...[-4.4, 4.4].map((x) => nub('stud', [x, 0.9, -5.6], 0.7)), slab('buckle', [0, 0.9, -7], [1.8, 1.7, 0.5], 0.3),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'belt') return leather(q, 0.02);
    if (tag === 'edge' || tag === 'stud' || tag === 'buckle') return gilt(q, 0.02);
    if (tag === 'side') return hypot(z - 1, y - 0.9) < 0.9 ? wool(RED, q, 0.2) : gilt(q, 0.06);
    if (tag === 'plate') {
      const { r, across, u, v } = wheel(x, y);
      if (r < 1.9) return star5(u, v, 1.9) < 1 ? gilt(q, 0.28) : wool(RED, q, 0.12);
      return r > PLATE.r - 1.4 || across < 0.55 ? gilt(q, r > PLATE.r - 1.4 && abs((atan2(u, v) / (2 * PI)) * 16 - floor((atan2(u, v) / (2 * PI)) * 16 + 0.5)) < 0.16 ? -0.2 : 0.06) : BLACKED[1];
    }
    return striped(q, row(x, y - 18, z), 1.9, 0.02, RED, WHITE);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

export const TACHE = [0.5, 3, 5.1];
const SKULL = [
  ell('skin', [0, 6.6, -0.5], [4.3, 4.7, 4.7]), ell('skin', [0, 2.7, 0.7], [4.4, 3.5, 4]), ...both((s) => ell('skin', [s * 2.6, 3.4, 3.1], [1.7, 1.4, 1.5])), path('skin', [[-2.8, 6.3, 3.3], [0, 6.1, 4.1], [2.8, 6.3, 3.3]], 0.95, 0.95),
  ell('skin', [0, 0.1, 3.4], [2, 1.5, 1.6]), path('nose', [[0, 5.8, 4], [0, 4.4, 5.2]], 0.7, 1.15), ell('nose', [0, 3.9, 4.9], [1.5, 0.8, 0.9]),
];
const head = () => ({
  K: 2.8, box: [-6.2, 6.2, -2.8, 12, -6, 7.2], blend: 0.9, core: TAN[1],
  shapes: [
    ...SKULL, ...both((s) => ell('ear', [s * 4.55, 4.9, -0.5], [0.7, 1.5, 1.1], { rot: [0.1, s * 0.4, 0] })), ...both((s) => path('brow', [[s * 0.9, 6.9, 4.9], [s * 2.3, 7.6, 4.4], [s * 3.8, 7, 3]], 0.52, 0.3, H)),
    path('lip', [[-1.1, 1.75, 4.5], [0, 1.6, 4.8], [1.1, 1.75, 4.5]], 0.42, 0.42, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'brow') return BLACKED[1];
    if (tag === 'lip') return 0x8a4434;
    if (tag === 'nose') return tan(q, z > 5.2 ? 0.1 : 0.04);
    if (tag === 'skin' && z > 2.4) {
      const [u, v] = [abs(x) - 1.9, y - 5.25];
      if (abs(u) < 0.95 && abs(v) < 0.5) return v > 0.28 ? TAN[0] : hypot(u + 0.05 * Math.sign(x), v) < 0.4 ? 0x2a160a : 0xd8cebc;
      // Two red cheeks, for he is always just about to lift something.
      if (hypot(abs(x) - 3, y - 3.6) < 1.15) return toneAt(TAN, lit(q, 0.06)) === TAN[5] ? 0xd08a6c : 0xb06a50;
    }
    // He sees to it with a cloth, every night.
    const g = hypot(x + 1.6, y - 9.9, (z - 2.2) * 1.1);
    if (tag === 'skin' && g < 1.5) return SHINE[g < 0.7 ? 1 : 0];
    if (tag === 'skin' && y > 7.4 && vnoise(x, y, z, 941) > 0.84) return tan(q, -0.04);
    return tan(q, tag === 'ear' ? -0.02 : y > 8 ? 0.08 : 0.02);
  },
});
/** Half of the moustache, about where it leaves his nose: out past his ear, and round. */
const tache = (s) => () => {
  const pts = [[0.2, 0.1, 0.2], [2, -0.45, 0.2], [4.2, -0.5, -0.5], [6.6, 0.3, -1.1], [8.5, 1.9, -1.4], [9.1, 3.6, -1.3], [8.3, 4.7, -1.2], [7.2, 4.4, -1.1], [7.1, 3.5, -1]].map(([x, y, z]) => [s * x, y, z]);
  return carveForm({
    K: 3.2, box: [min(0, s * 9.6) - 0.9, max(0, s * 9.6) + 0.9, -2, 5.8, -2.6, 1.6], blend: 0.2, core: BLACKED[0],
    shapes: [path('tache', pts, 0.9, 0.3, H)], paint: (q) => (q.d > 0 ? 0 : q.ny > 0.5 && sin(q.x * 3.4) > 0.1 ? BLACKED[4] : wool(BLACKED, q, -0.04)),
  });
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K: 2.2, box: [-5.6, 5.6, -11.6, 4.6, -5.4, 5.6], blend: 1, core: TAN[1],
  shapes: [
    ell('skin', [s * 0.7, -0.5, 0], [4.3, 4.3, 4.4]), loft('skin', 'y', [[-10.6, 0, 0, 2.7, 2.7, 2.8], [-7.6, s * 0.2, 0.3, 3.5, 3.6, 3.5], [-4.4, s * 0.4, 0.3, 3.9, 4.2, 3.9], [0, s * 0.4, 0, 3.5, 3.6, 3.8]]), ell('skin', [0, -5.2, 2.2], [2.6, 3, 2.3]),
    ...(s < 0 ? [hoop('band', [s * 0.2, -7.6, 0.2], 3.5, 0.5, 'y', { h: 1.5, hard: true })] : []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'band') return leather(q, 0.06);
    // On his right shoulder, where he can see it: a heart, with a name across it.
    const [u, v] = [(atan2(q.z, q.x * s) * 4.6) / 1.15, (q.y + 1) / 1.15];
    if (s > 0 && q.x > 1 && v > -2.6 && v < 2.2) { const a = abs(u); const heart = (a * 0.8 - 0.75) ** 2 + (v - 0.5 - 0.3 * a) ** 2 < 1.1 || (v < 0.9 && a * 0.9 < 1.5 + 0.72 * v); if (heart) return abs(v) < 0.42 ? CREAM[4] : 0x8a3038; }
    return tan(q, 0.02);
  },
});
const fore = (s) => () => ({
  K: 2.3, box: [-4.6, 4.6, -11.4, 3.4, -4.6, 4.6], blend: 0.8, core: TAN[1],
  shapes: [
    loft('skin', 'y', [[-9.8, 0, 0, 1.9, 2.1, 2], [-6.6, 0, 0.1, 2.5, 2.6, 2.5], [-3, s * 0.2, 0.2, 3.3, 3.4, 3.2], [0, 0, 0, 2.9, 3, 3], [1.6, 0, 0, 2.3, 2.3, 2.5]]), ell('skin', [s * 1.2, -2.2, 0.8], [2.4, 3, 2.4]),
    worked(lathe('cuff', [0, -5.6, 0], [[0, 2.7], [0.4, 3], [3.4, 2.7], [3.8, 2.4]]), () => 0), ...[-6.3, -8.7].map((y) => hoop('edge', [0, y, 0], y > -7 ? 3 : 2.7, 0.3, 'y', H)), ...Array.from({ length: 7 }, (_, i) => nub('stud', [2.95 * sin(i * 0.9), -7.5, 2.95 * cos(i * 0.9)], 0.5)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? leather(q, 0) : q.tag === 'stud' || q.tag === 'edge' ? gilt(q, 0.04) : tan(q, 0.02)),
});
const hand = (s) => () => ({ K: 2.5, box: [-4.2, 4.2, -3.6, 4, -4.2, 4.4], blend: 0.5, core: TAN[1], shapes: fist(s, 1.66), paint: (q) => (q.d > 0 ? 0 : tan(q, q.tag === 'finger' ? 0.08 : 0.02)) });
const thigh = (s) => () => ({
  K: 2.2, box: [-5.8, 5.8, -10.4, 3, -5.8, 5.8], blend: 0.9, core: RED[1],
  shapes: [worked(loft('suit', 'y', [[-8.6, 0, 0.1, 3.7, 3.8, 3.7], [-6, s * 0.1, 0.1, 4.2, 4.4, 4.2], [-2, s * 0.1, 0.1, 4.7, 4.9, 4.8], [1.8, 0, 0, 4.1, 4.3, 4.3]]), (x, y, z) => 0.1 * sin(y * 2 + x * 0.7 + z * 0.4)), hoop('hem', [0, -8.6, 0.1], 3.5, 0.5, 'y', H), loft('skin', 'y', [[-9.9, 0, 0.1, 2.9, 3, 3], [-7, 0, 0.1, 3.2, 3.3, 3.2]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? tan(q) : q.tag === 'hem' ? wool(WHITE, q, 0) : striped(q, q.y + 42 - 0.5, 1.9, 0.02, RED, WHITE)),
});
/** Bare to the calf; and then a sock turned down over a laced boot. */
const shin = (s) => () => ({
  K: 2.3, box: [-5, 5, -8.4, 3.4, -5, 5], blend: 0.8, core: TAN[1],
  shapes: [
    loft('skin', 'y', [[-5, 0, -0.1, 2.5, 2.4, 2.8], [-2.6, 0, -0.3, 3, 2.7, 3.6], [0, 0, 0, 2.9, 3, 3], [1.6, 0, 0.2, 2.6, 2.9, 2.6]]), ell('skin', [0, 0.4, 2.2], [1.9, 1.9, 1.4]),
    loft('boot', 'y', [[-7.8, 0, 0, 2.5, 2.5, 2.6], [-4.4, 0, -0.1, 3, 2.9, 3.2]], H), hoop('sock', [0, -4, -0.1], 2.9, 0.75, 'y', { h: 1.3, hard: true }), ...[-5.4, -6.6, -7.6].map((y) => path('lace', [[-1.1, y + 0.3, 2.7], [0, y, 3.1], [1.1, y + 0.3, 2.7]], 0.3, 0.3, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? tan(q) : q.tag === 'sock' ? (q.y > -3.9 ? wool(WHITE, q, -0.04) : wool(RED, q, 0.1)) : q.tag === 'lace' ? CREAM[4] : boots(q)),
});
const boots = (q, more = 0) => leather(q, more - 0.12);
const foot = (s) => () => ({
  K: 2.3, box: [-4.4, 4.4, -2.8, 2.8, -4.4, 8], blend: 0.7, core: 0x140c07,
  shapes: [
    path('boot', [[0, 1.8, 0], [0, -0.3, -0.1]], 2.5, 2.7), loft('boot', 'z', [[-3.2, 0, -0.9, 1.9, 1.8, 1.5], [0, 0, -0.8, 2.8, 2.2, 1.5], [3.4, s * 0.2, -1.1, 3.1, 1.6, 1.3], [6, s * 0.3, -1.3, 2.9, 1.2, 1.1], [7.2, s * 0.3, -1.5, 1.8, 0.8, 0.9]]),
    slab('sole', [s * 0.2, -2.4, 2], [3.1, 0.4, 5], 0.35), slab('sole', [0, -2.2, -2], [2.6, 0.6, 1.5], 0.35), ...[1.3, 2.7].map((z) => path('lace', [[-1.2, 0.9 - 0.25 * z, z], [0, 1.5 - 0.3 * z, z + 0.2], [1.2, 0.9 - 0.25 * z, z]], 0.32, 0.32, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? CREAM[1] : q.tag === 'lace' ? CREAM[4] : q.z > 5.6 ? boots(q, 0.14) : boots(q)),
});

/* ------------------------------------------------------------ the barbell ------------------------------------------------------------ */

/** About its middle: how far off the cannonballs are, how big round, and how thick the bar is. */
export const BAR = { at: 18.4, r: 7.4, thick: 1.15 };
/** What it says on them, in a sign-writer's hand: 1000. */
const DIGITS = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 0: ['###', '#.#', '#.#', '#.#', '###'] };
function says(u, v, text = '1000', cell = 0.8) {
  const wide = text.length * 4 - 1;
  const [i, j] = [floor(u / cell + wide / 2), floor(2.5 - v / cell)];
  if (i < 0 || i >= wide || j < 0 || j > 4) return false;
  return (i & 3) < 3 && DIGITS[text[i >> 2]][j][i & 3] === '#';
}
const knurl = (q) => (sin(q.y * 4.4 + atan2(q.x, q.z) * 2) > 0.75 ? -0.14 : 0);
const bar = () => ({
  K: 2.1, box: [-8.2, 8.2, -BAR.at - 9.2, BAR.at + 9.2, -8.2, 8.2], blend: 0.2, core: 0x1c1c21,
  shapes: [
    path('bar', [[0, -BAR.at, 0], [0, BAR.at, 0]], BAR.thick, BAR.thick, H),
    ...both((s) => ell('ball', [0, s * BAR.at, 0], [BAR.r, BAR.r, BAR.r], H)), ...both((s) => hoop('band', [0, s * (BAR.at + 5), 0], 5.5, 0.55, 'y', H)), ...both((s) => hoop('band', [0, s * (BAR.at - 5), 0], 5.5, 0.55, 'y', H)),
    ...both((s) => lathe('collar', [0, s * (BAR.at - BAR.r) + 1.6, 0], [[0, s > 0 ? 2.8 : 2], [1.4, 2.5], [3.2, s > 0 ? 2 : 2.8]])), ...both((s) => lathe('collar', [0, s * (BAR.at + BAR.r) + 0.9, 0], [[0, 1.6], [1.8, 1.6]])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bar') return iron(q, abs(y) < 9 ? 0.1 + knurl(q) : 0.06);
    if (tag === 'collar') return gilt(q, 0.02);
    if (tag === 'band') return gilt(q, -0.04);
    // On the two sides of each, the right way up as he carries it, so that it can be read from the cheap seats.
    const e = x > 0 ? 1 : -1;
    if (says(-e * (y - Math.sign(y) * BAR.at), BAR.r * Math.asin(max(-1, min(1, -z / BAR.r))), '1000', 0.64)) return CREAM[4];
    return iron(q, -0.12 + (vnoise(x * 0.4, y * 0.4, z * 0.4, 943) > 0.72 ? -0.1 : 0));
  },
});
/** One of the shot that he juggles. */
export const SHOT = 3.3;
const shot = () => ({ K: 2.5, box: [-4, 4, -4, 4, -4, 4], blend: 0.1, core: 0x1c1c21, shapes: [ell('ball', [0, 0, 0], [SHOT, SHOT, SHOT], H)], paint: (q) => (q.d > 0 ? 0 : abs(q.y) < 0.6 ? iron(q, 0.14) : iron(q, -0.1)) });

/* ------------------------------------------------------------ and the High Striker, as much of it as comes ------------------------------------------------------------ */

/** The bell at the top of it, by its crown; and the puck. */
export const BELL = { deep: 15, r: 9.4 };
const bell = () => ({
  K: 1.6, box: [-11, 11, -BELL.deep - 4.6, 4.4, -11, 11], blend: 0.2, core: 0x472e0b,
  shapes: [lathe('bell', [0, 0, 0], [[0, 2.4], [1.2, 4.6], [3.4, 5.6], [8, 6.3], [12, 7.8], [14.2, 9.4], [BELL.deep, 9.6]], 'y', { wall: 1.1 }), ...[3.4, 11.6].map((y) => hoop('band', [0, -y, 0], y < 4 ? 5.7 : 7.8, 0.5, 'y', H)), hoop('ring', [0, 2, 0], 1.7, 0.6, 'z', H), path('tongue', [[0, -2, 0], [0, -BELL.deep + 0.4, 0]], 0.5, 0.5, H), ell('tongue', [0, -BELL.deep - 1.4, 0], [1.9, 2.1, 1.9], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tongue' ? iron(q, 0) : gilt(q, q.tag === 'bell' ? (q.y > -11 && q.y < -5 && star5(atan2(q.x, q.z) * 6.6 - Math.round(atan2(q.x, q.z) * 1) * 6.6, q.y + 7.8, 2.1) < 1 ? 0.3 : 0.02) : 0.18)),
});
const puck = () => ({
  K: 2, box: [-5, 5, -1, 6, -5, 5], blend: 0.2, core: RED[1],
  shapes: [lathe('puck', [0, 4.2, 0], [[0, 2.4], [0.8, 3.6], [2.6, 4.2], [4, 4.2]]), nub('glow', [0, 4.2, 0], 1.3), hoop('rim', [0, 0.9, 0], 4.1, 0.55, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'glow' ? EMBER[4] | GLOW : q.tag === 'rim' ? EMBER[3] | GLOW : abs(sin(atan2(q.x, q.z) * 4)) > 0.7 ? AMBER[4] | GLOW : wool(RED, q, 0.2)),
});

let form = null;
export function strongmanForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['head', () => carveForm(head())], ['tacheR', tache(1)], ['tacheL', tache(-1)],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore(s)())], [`hand${k}`, () => carveForm(hand(s)())], [`thigh${k}`, () => carveForm(thigh(s)())], [`shin${k}`, () => carveForm(shin(s)())], [`foot${k}`, () => carveForm(foot(s)())]]),
    ['bar', () => carveForm(bar())], ['shot', () => carveForm(shot())], ['bell', () => carveForm(bell())], ['puck', () => carveForm(puck())],
  ]));
}
