import { both, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fur } from '../coat.js';
import { cloth, cut, fist, hide, lit, metal, rucked, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { wave } from './housePaint.js';

/**
 * Gristle, the Stitched Larder, carved in pieces: everything that was hanging in the cold room at Castle Sangrave, sewn together with butcher's twine and stood up.
 * It is four hides wide. Its head is half of a boar and half of a pig, with the cook's hat sewn on it; its right arm is an ox's, and has the inspector's stamp; its left is the
 * cook's, in the sleeve he had on, with his ring. One leg is in his trousers and his clog, and the other never wore any. There is an iron yoke across its back for what would not
 * go in; and the larder's own door let into its belly, on its hinges, with a grating in it. Behind that are three jars on a shelf. They are warm.
 *
 * And there is what it is made of. One unit is GRISTLE_U metres; +z is the way it faces, its right is +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const GRISTLE_U = 0.04;
export const GRISTLE_BONES = { hip: 19.72, waist: 2, neck: [0, 17.2, 5], shoulder: [12.6, 14.2, 0.2], arm: 11.4, grip: 11.6, wrist: 11.6, leg: [5.4, 0, 0], thigh: 8.8, shin: 7.8, sole: 3.12 };
/** Where the cook's arm is let in: further down and further in than the other. */
export const COOKS = [-11, 14.2, 1.6];
export const JAW = [0, 1.4, 1.6];
export const EAR = [3.5, 8, -0.8];
export const HAT = [0, 8.3, -1.1];
export const APPLE = [0, -0.3, 7.4];
export const PAUNCH = [0, 1, 2];
/** The door: where its hinge begins, how far it leans back with his belly, how wide it is and how high. */
export const HATCH = { at: [6.1, 0.8, 15.3], tilt: 0.29, wide: 12.2, high: 13.4 };
/** Its shelf, and how far apart the three of them stand on it. */
export const JARS = [[-3.8, 2.3, 10.4], [0, 2.3, 10.6], [3.8, 2.3, 10.4]];
/** What hangs on it, and where on its yoke. */
export const HUNG = [['ham', [13, 18.2, -8.6]], ['goose', [5, 19.6, -10.8]], ['string', [-4.6, 19.6, -10.8]], ['pan', [-12.4, 18.2, -8.4]]];
/** The cleaver, from the middle of the grip: where its steel begins and ends. */
export const BLADE = [4.6, 24];
/** How far a link of its chain is from the next; and how far down the hook its point is, from the eye. */
export const LINK = 3.3;
export const HOOK = 13.6;
export const RAIL = 48;
const H = { hard: true };
const K = 1.6;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const PIG = [0x34150f, 0x5f2f26, 0x8c5141, 0xb0745d, 0xcb9780, 0xe2b9a2];
const OX = [0x120906, 0x281710, 0x42281a, 0x5f3d27, 0x7f5638, 0xa17750];
const COW = [0x3f382f, 0x6e6453, 0x9c907a, 0xc4b79e, 0xe0d5bd];
const OLD = [0x191b1c, 0x303534, 0x4a524e, 0x68726a, 0x88927f];
const BRISTLE = [0x0d0908, 0x1f1713, 0x352822, 0x503e34, 0x705a4a, 0x978068];
const COOK = [0x4e2c22, 0x7f5242, 0xad7d64, 0xd0a488, 0xe9c9ad];
const TWINE = [0x5c421c, 0x8e6c34, 0xbf9b56, 0xe6cb8c];
const OAK = [0x170d07, 0x2e1b0e, 0x4a2f1a, 0x6a472a, 0x8c633c, 0xb0865a];
const IRON = [0x07080b, 0x13151a, 0x22262d, 0x383e47, 0x586069, 0x8a939d];
const STEEL = [0x1f2429, 0x414950, 0x69737c, 0x959fa7, 0xc4cdd2, 0xf4f8f9];
const LINEN = [0x4c4437, 0x7f7461, 0xb0a48c, 0xd7ccb4, 0xf0e8d4];
const CHECK = [0x141a27, 0x232d42, 0x38465f, 0x54647f];
const LEATHER = [0x0f0806, 0x22140d, 0x3a2417, 0x573924, 0x785238];
const COPPER = [0x2c1108, 0x5a2510, 0x8f401b, 0xbf642c, 0xe5975a, 0xffd3a0];
const PEWTER = [0x24272b, 0x474c52, 0x71777d, 0xa0a6aa, 0xd2d6d8];
const TOOTH = [0x5d4f38, 0x8f7e5c, 0xc0ae88, 0xe6d9b8, 0xfbf4e0];
const GUM = [0x2a0b0c, 0x4e191a, 0x7a2f2d, 0xa34d46];
const HOOFS = [0x0c0908, 0x1c1613, 0x322822, 0x4d4037, 0x70604f];
const SMOKED = [0x2a0f07, 0x54200f, 0x82381a, 0xab562a, 0xcf8048];
const LEAN = [0x4e1512, 0x7e2822, 0xa84438, 0xcb6d5a];
const FAT = [0x8d7450, 0xc4ab82, 0xe8d6b0, 0xfaf0d6];
const SAUSAGE = [0x2c0c08, 0x541a10, 0x7d2c1a, 0xa4452a, 0xc96f48];
const FOWL = [0x6e5638, 0xa28562, 0xcdb28c, 0xe9d6b6];
const CHEESE = [0x6a4210, 0xa3701f, 0xd29a36, 0xefc364, 0xfbe39e];
const WAXED = [0x3a0a0a, 0x661513, 0x93261f, 0xbd4334];
const APPLES = [0x2a0506, 0x5e0d0e, 0x941a16, 0xc43324, 0xec7a50];
const GRAVY = 0x4a240e;
const INK = 0x3b3a68;
const lights = (list) => list.map((c) => c | GLOW);
/** In there: what the three of them are in, and what they light. */
const BROTH = lights([0x4a1206, 0x7c260c, 0xb04616, 0xd8691f]);
const HEART = lights([0xff9a3c, 0xffc46a, 0xffe9b4]);
const WARM = lights([0x1c0703, 0x330e05, 0x54200b, 0x7c3512]);
const EYE = lights([0xff8a1e, 0xffc850, 0xfff0b8]);

const flesh = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.5, top: 0.26, front: 0.07, fold: 0.38, mottle: 0.16, size: 2.4 }));
const oak = (q, u, v, more = 0) => toneAt(OAK, clamp01(lit(q, more, { mottle: 0.06 }) + 0.3 * (vnoise(u * 1.7, v * 0.16, 3, 1401) - 0.5) - 0.1 * (vnoise(u * 4, v * 0.3, 7, 1402) > 0.7 ? 1 : 0)));
const iron = (q, more = 0) => metal(IRON, q, more);
const steel = (q, more = 0) => metal(STEEL, q, more);
const copper = (q, more = 0) => metal(COPPER, q, more);
const twine = (q) => toneAt(TWINE, lit(q, 0.14));
/** Its linen, and what has been wiped on it. */
const linen = (q, more = 0, wiped = 0.62) => (vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 1403) > wiped ? (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 1404) > 0.5 ? cloth(LINEN, q, more - 0.34) : GRAVY) : cloth(LINEN, q, more));
const cow = (q, more = 0) => (vnoise(q.x * 0.3 + 4, q.y * 0.3, q.z * 0.3, 1405) > 0.55 ? flesh(BRISTLE, q, more - 0.06) : flesh(COW, q, more));
const ox = (q, run, round, more = 0) => fur(q, run, round, { ramp: OX, size: 2.2, wide: 1.5, lip: 0.36, more, tip: 0.18, seed: 41 });
const checked = (q, u, v, more = 0) => ((floor(u / 2.1) + floor(v / 2.1)) & 1 ? cloth(CHECK, q, more) : cloth(LINEN, q, more - 0.24));
/**
 * Hides sewn edge to edge. `seams`: [how far to one side of the seam the point is, how far along it]; what is not on one is `skin`. The twine stands out of it.
 */
function sewn(q, seams, skin) {
  let [off, along] = [9, 0];
  for (const [f, s] of seams) if (abs(f) < abs(off)) [off, along] = [f, s];
  if (abs(off) < 1.05 && wave(along + off * 0.3, 2.4) < 0.3) return q.d > 0.42 ? 0 : twine(q);
  if (q.d > 0) return skin.proud ? skin(q) : 0;
  return abs(off) < 0.3 ? 0x1a0b08 : skin(q, abs(off) < 0.9 ? -0.12 : 0);
}
const paints = (o, other = () => 0) => (q) => { const f = o[q.tag]; return f ? (q.d > 0 && !f.proud ? 0 : f(q)) : other(q); };
const proud = (f) => Object.assign(f, { proud: true });

/* ------------------------------------------------------------ its trunk ------------------------------------------------------------ */

const TRUNK = loft('hide', 'y', [
  [-4, 0, 0.6, 9, 9, 7], [0, 0, 1.3, 11.2, 11.8, 7.6], [5, 0, 1.5, 12.6, 12.6, 8.4], [10, 0, 1, 12.9, 11.6, 9], [14.5, 0, 0.2, 13, 9, 8.8], [18, 0, 0, 9.6, 7.2, 7.4], [20.6, 0, 1.6, 5, 5, 5],
]);
const [LEAN_C, LEAN_S] = [cos(HATCH.tilt), sin(HATCH.tilt)];
/** Up the door, and out of it, from the foot of its hinge. */
const door = (y, z) => { const [a, b] = [y - HATCH.at[1], z - HATCH.at[2]]; return [a * LEAN_C - b * LEAN_S, a * LEAN_S + b * LEAN_C]; };
const HOLE = { d: (x, y, z) => { const [v, w] = door(y, z); return max(abs(x) - 6, abs(v - 6.7) - 6.7, -9 - w); } };
const roundIt = (x, z) => atan2(x, z - 1);
const shoulders = both((s) => [ell('hide', [s * 10.4, 14.6, -0.4], [5.6, 5.2, 6.2])]);
const trunkSeams = ({ x, y, z }) => {
  const [a, r] = [roundIt(x, z), hypot(x, z - 1)];
  return [[(a - 0.98 - 0.09 * sin(y * 0.6)) * r, y], [(a + 0.9 + 0.08 * sin(y * 0.5 + 1)) * r, y], [(abs(a) - 2.42) * r, y + (a > 0 ? 0 : 1)], [y - 16.4 - 0.7 * sin(a * 3), a * 9]];
};
const trunkSkin = (q, more = 0) => {
  const { x, y, z } = q;
  const a = roundIt(x, z);
  if (y > 16.4 + 0.7 * sin(a * 3) || abs(a) > 2.42) return flesh(OX, q, more);
  if (a > 0.98 + 0.09 * sin(y * 0.6)) return cow(q, more);
  if (a < -0.9 - 0.08 * sin(y * 0.5 + 1)) return flesh(OLD, q, more);
  return flesh(PIG, q, more);
};
const ends = [[-8.4, 19.4, -4], [-9.6, 19.2, 0.6], [-10.4, 17.2, 5], [-10.2, 13.6, 7.9], [-9.4, 9.8, 9.9], [-9.7, 6.2, 10.6]];
const chest = () => ({
  K, box: [-17, 17, -5, 26, -14, 17.6], blend: 1.6, shell: 0.45, core: PIG[0],
  shapes: [
    less(TRUNK, HOLE), ...shoulders.map((s) => less(s, HOLE)),
    { tag: 'frame', hard: true, d: (x, y, z) => { const [v, w] = door(y, z); return max(abs(x) - 7.9, v - 15.2, -1.5 - v, abs(w + 0.7) - 1.6, -max(abs(x) - 6.2, abs(v - 6.7) - 6.8)); } },
    { tag: 'shelf', hard: true, d: (x, y, z) => max(abs(x) - 6.2, abs(y - 1.6) - 0.6, abs(z - 10) - 4) },
    ...both((s) => [1.4, 6.7, 12].map((v) => { const w = 1; return ell('bolt', [s * 7.1, HATCH.at[1] + v * LEAN_C + w * LEAN_S, HATCH.at[2] - v * LEAN_S + w * LEAN_C], 0.75, H); })),
    // The yoke, its chain round the neck, and the hooks along it.
    path('iron', [[-13.4, 18, -6.6], [-7, 19.4, -8.4], [0, 20, -8.8], [7, 19.4, -8.4], [13.4, 18, -6.6]], 0.95, 0.95, H),
    ...both((s) => [
      path('iron', [[s * 13, 18, -6.6], [s * 15, 21.6, -6.8], [s * 15.4, 23.6, -4.4], [s * 14.6, 23.2, -2.2]], 0.7, 0.22, H), path('iron', [[s * 6.4, 19.4, -8.2], [s * 7.6, 23, -8.8], [s * 8, 24.8, -6.4], [s * 7.4, 24, -4.6]], 0.7, 0.22, H),
      path('strap', [[s * 8.4, 19, -8], [s * 8.8, 18.9, -3], [s * 8.2, 17.6, 4], [s * 7.6, 15.2, 8.6]], 0.8, 0.8, { hard: true, flat: 1.5 }),
    ]),
    ...HUNG.map(([, [x, y, z]]) => path('iron', [[x * 0.98, y + 0.7, z + 2.4], [x, y + 0.9, z], [x, y - 0.6, z - 0.7], [x, y - 0.4, z + 0.6]], 0.42, 0.3, H)),
    // One string of sausages goes over its shoulder.
    ...ends.slice(1).map((b, i) => path('sausage', [ends[i].map((v, j) => v + (b[j] - v) * 0.12), ends[i].map((v, j) => v + (b[j] - v) * 0.5 + (j === 1 ? 0.3 : 0)), ends[i].map((v, j) => v + (b[j] - v) * 0.88)], 1.25, 1.25, H)),
  ],
  paint: paints({
    frame: (q) => iron(q, wave(q.y + q.x, 5) > 0.9 ? 0.06 : 0), bolt: (q) => iron(q, 0.2), iron: (q) => iron(q, 0.02), strap: (q) => hide(LEATHER, q), sausage: (q) => toneAt(SAUSAGE, lit(q, 0.06)),
    shelf: () => WARM[2],
    hide: proud((q) => {
      const { x, y, z } = q;
      const [v, w] = door(y, z);
      // In there it is lit by what is on the shelf.
      if (abs(x) < 6.7 && abs(v - 6.7) < 7.4 && w > -9.8 && w < -1.6 && HOLE.d(x, y, z) < 1.3) return q.d > 0 ? 0 : WARM[min(3, max(0, floor(3.6 - 0.34 * abs(y - 5) - 0.16 * abs(x) + 1.4 * (vnoise(x * 0.6, y * 0.2, z, 1406) - 0.5))))];
      return sewn(q, trunkSeams(q), trunkSkin);
    }),
  }),
});
/** What hangs over his belt. */
const paunch = () => ({
  K, box: [-13, 13, -11, 2.4, -9, 14], blend: 1.4, shell: 0.45, core: PIG[0], pivot: [0, 0, 0],
  shapes: [ell('hide', [0, -3.7, 2.2], [11.6, 5, 9.9]), ell('hide', [0, -5.2, 3.4], [8.4, 4.4, 8.2])],
  paint: paints({ hide: proud((q) => {
    const { x, y, z } = q;
    const navel = hypot(x + 0.6, y + 4.6);
    if (z > 6 && navel < 1.5) { const cross = min(abs(x + 0.6 - (y + 4.6)), abs(x + 0.6 + (y + 4.6))); return cross < 0.5 ? (q.d > 0.42 ? 0 : twine(q)) : q.d > 0 ? 0 : PIG[0]; }
    const a = atan2(x, z - 1);
    return sewn(q, [[(a - 1.16) * 10, y], [(a + 0.72 + 0.03 * y) * 10, y], [y + 7.4 - 0.4 * sin(a * 4), a * 9]], (p, more = 0) => (a > 1.16 ? cow(p, more) : a < -0.72 - 0.03 * y ? flesh(OX, p, more) : flesh(PIG, p, more)));
  }) }),
});

/* ------------------------------------------------------------ the door ------------------------------------------------------------ */

const PANE = { x: [-10, -2.4], y: [4.2, 9.8] };
const barred = (x, y) => abs(((x - PANE.x[0]) % 1.9) - 0.95) > 0.58 || abs(y - 7) < 0.42;
/** Oak, and iron, on its two hinges: it opens to its right. (Its own right edge is where it turns.) */
const hatch = () => ({
  K: 1.9, box: [-12.6, 1.6, -0.6, 14, -2, 2.6], shell: 0,
  shapes: [
    { tag: 'oak', hard: true, d: (x, y, z) => max(abs(x + 6.1) - 6, abs(y - 6.7) - 6.6, abs(z) - 0.75, -max(PANE.x[0] - x, x - PANE.x[1], PANE.y[0] - y, y - PANE.y[1])) },
    { tag: 'grate', hard: true, d: (x, y, z) => max(PANE.x[0] - x, x - PANE.x[1], PANE.y[0] - y, y - PANE.y[1], abs(z) - 0.45, barred(x, y) ? -9 : 0.4) },
    { tag: 'grate', hard: true, d: (x, y, z) => { const [a, b] = [abs(x + 6.2) - 3.8, abs(y - 7) - 2.8]; return max(abs(max(a, b)) - 0.5, abs(z) - 1.05); } },
    ...[2, 11.9].map((y) => ({ tag: 'strap', hard: true, d: (x, y0, z) => max(abs(x + 5.6) - 6.2, abs(y0 - y) - 0.8 - 0.3 * (x < -10 ? 1 : 0), abs(z) - 1.15) })),
    ...[2, 11.9].map((y) => ({ tag: 'strap', hard: true, d: (x, y0, z) => max(hypot(x - 0.3, z) - 1.05, abs(y0 - y) - 1.5) })),
    ...[2, 11.9].flatMap((y) => [-10.4, -7.4, -4.4, -1.6].map((x) => ell('nail', [x, y, 1.2], 0.5, H))),
    hoop('ring', [-11, 6.6, 1.5], 1.2, 0.34, 'z'), ell('ring', [-11, 7.9, 1.1], 0.6, H),
  ],
  paint: paints({ oak: (q) => (wave(q.x, 2.4) > 0.86 ? OAK[0] : oak(q, q.x, q.y, 0.05)), grate: (q) => iron(q, 0.06), strap: (q) => iron(q, 0.02), nail: (q) => iron(q, 0.24), ring: (q) => iron(q, 0.16) }),
});
/** A heart, in a jar. It is still going. */
const jar = () => ({
  K: 2.6, box: [-2.3, 2.3, 0, 7.4, -2.3, 2.3], shell: 0,
  shapes: [lathe('broth', [0, 5.6, 0], [[0, 1.5], [0.7, 1.85], [5.2, 1.85]]), lathe('rim', [0, 0.7, 0], [[0, 2.05], [0.7, 2.05]]), lathe('rim', [0, 6.2, 0], [[0, 1.7], [0.7, 1.7]]), lathe('lid', [0, 7.2, 0], [[0, 1.2], [0.4, 1.9], [1.1, 1.9]])],
  paint: paints({
    rim: (q) => iron(q, 0.1), lid: (q) => cloth(LINEN, q, -0.06),
    broth: ({ x, y, z }) => {
      if (z < 0.2) return BROTH[y > 3.6 ? 1 : 0];
      const [u, v] = [abs(x + 0.1), y - 3];
      const f = hypot(u - 0.42, v - 0.36) - 0.72;
      const heart = min(f, max(u + 0.75 * -v - 0.72, v - 0.4, -1.5 - v));
      return heart < -0.36 ? HEART[2] : heart < 0 ? HEART[1] : heart < 0.34 ? HEART[0] : BROTH[y > 4.4 ? 3 : y > 2 ? 2 : 1];
    },
  }),
});

/* ------------------------------------------------------------ below the belt ------------------------------------------------------------ */

const hips = () => ({
  K, box: [-12, 12, -8, 4, -13, 11], blend: 1.4, shell: 0,
  shapes: [
    loft('trews', 'y', [[-7.4, 0, 0, 6, 5.4, 6], [-4, 0, 0, 9.2, 7.6, 8], [0, 0, 0.4, 10, 8.8, 8], [3.6, 0, 0.6, 9.6, 8.6, 7.6]]),
    { tag: 'belt', hard: true, d: (x, y, z) => { const r = hypot(x / 1.13, z - 0.4); return max(abs(r - 9) - 0.7, abs(y - 1.6) - 1.3); } },
    // His apron is tied behind it, in a bow.
    ell('bow', [2.9, 2.2, -9.4], [2.6, 1.5, 0.9], { hard: true, rot: [0, 0, 0.35] }), ell('bow', [-2.9, 2.4, -9.4], [2.6, 1.5, 0.9], { hard: true, rot: [0, 0, -0.3] }), ell('knot', [0, 1.9, -9.8], [1, 1.1, 1], H),
    path('bow', [[0.4, 1.4, -9.8], [1.8, -2, -10.4], [1.4, -5.4, -10]], 0.75, 0.6, { hard: true, flat: 1.6 }), path('bow', [[-0.4, 1.4, -9.8], [-1.6, -1.6, -10.4], [-2.4, -4.2, -10.2]], 0.75, 0.6, { hard: true, flat: 1.6 }),
  ],
  paint: paints({ trews: (q) => checked(q, atan2(q.x, q.z) * 9, q.y), belt: (q) => hide(LEATHER, q, 0.04), bow: (q) => linen(q, 0.04, 0.7), knot: (q) => linen(q, -0.08) }),
});
const hem = (x, a) => -10.4 - 0.6 * sin(a * 7) - 1.1 * sin(a * 2.4 + 0.7) + (vnoise(x * 0.5, 0, 0, 1407) > 0.7 ? 1.7 : 0);
const APRON = loft('apron', 'y', [[-12, 0, 0, 11, 11.2, 11], [-7, 0, 0.4, 10.9, 11.2, 10.6], [-3, 0, 0.6, 10.4, 10.2, 9], [0.4, 0, 0.6, 10.2, 9.6, 8]]);
/** The front of him, that was white, and is torn off at the knee: it has odd feet, and they are to be seen. There is a spoon in the pocket. */
const apron = () => ({
  K: 1.7, box: [-13, 13, -13, 1.4, 0, 15], shell: 0,
  shapes: [
    { tag: 'apron', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(APRON.d(x, y, z) - 0.36 * sin(a * 11) * clamp01(-y / 12)) - 0.42, (abs(a) - 1.14) * 10, hem(x, a) - y); } },
    { tag: 'pocket', hard: true, d: (x, y, z) => max(abs(APRON.d(x, y, z) - 0.9) - 0.5, abs(x - 4.4) - 2.6, abs(y + 6) - 2) },
    path('spoon', [[5, -6, 11.8], [5.6, -4, 12.8], [5.8, -2.6, 13.2]], 0.42, 0.42, H), ell('spoon', [5.9, -1.4, 13.4], [1.1, 1.5, 0.6], H), path('knife', [[3.4, -6, 12.2], [3.2, -3.4, 13]], 0.5, 0.6, H),
  ],
  paint: paints({ apron: (q) => (q.y > hem(q.x, atan2(q.x, q.z)) + 0.9 ? linen(q, 0.06, 0.6) : cloth(LINEN, q, -0.3)), pocket: (q) => (q.y > -4.7 ? cloth(LINEN, q, -0.24) : linen(q, 0.1, 0.56)), spoon: (q) => toneAt(OAK, lit(q, 0.24)), knife: (q) => hide(LEATHER, q, 0.06) }),
});
const LEG = [[-9.8, 0, 0, 3.7, 3.8, 3.9], [-5, 0, 0.2, 4.7, 4.9, 4.9], [0, 0, 0, 5.4, 5.8, 5.8], [2.4, 0, 0, 4.6, 5, 5]];
const torn = (x, z) => -4.6 + 1.6 * vnoise(x * 0.7, 0, z * 0.7, 1408) + 0.9 * wave(atan2(x, z) * 5, 2.4);
const thigh = (s) => () => ({
  K, box: [-6.8, 6.8, -11.6, 3, -7, 7], blend: 1.2, shell: 0.45, core: OX[0],
  shapes: s > 0 ? [loft('ox', 'y', LEG.map(([y, a, b, ...r]) => [y, a, b, ...r.map((v) => v - 0.35)])), { ...cut(loft('trews', 'y', LEG.map(([y, a, b, ...r]) => [y, a, b, ...r.map((v) => v + 0.3)])), (x, y, z) => torn(x, z) - y), hard: true }] : [loft('trews', 'y', LEG)],
  paint: paints({ ox: proud((q) => ox(q, -q.y, atan2(q.x, q.z) * 4)), trews: (q) => checked(q, atan2(q.x, q.z) * 5, q.y) }),
});
const shin = (s) => () => ({
  K, box: [-6, 6, -9.4, 2.6, -6, 6], blend: 1, shell: 0.45, core: OX[0],
  shapes: s > 0
    ? [loft('ox', 'y', [[-8, 0, 0, 2.6, 2.7, 2.7], [-4.6, 0, -0.3, 3.2, 3.2, 3.8], [-0.6, 0, 0, 3.7, 3.8, 3.7], [1.6, 0, 0, 3.2, 3.3, 3.2]]), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * PI * 2 + 0.3; return horn('lock', [sin(a) * 2.2, -5 - (i % 2), cos(a) * 2.2], [sin(a) * 0.62, -1, cos(a) * 0.62], 4 + (i % 3) * 0.4, 1.15, [0, -0.2, 0]); })]
    : [loft('sock', 'y', [[-8.4, 0, 0, 2.3, 2.4, 2.5], [-4.8, 0, -0.4, 3, 2.9, 3.7], [-1, 0, 0, 3.5, 3.6, 3.6], [1.6, 0, 0, 3.4, 3.5, 3.4]]), { tag: 'trews', hard: true, d: (x, y, z) => max(hypot(x, z) - 4.4 - 0.12 * sin(y * 2), abs(y - 0.2) - 1.9) }, hoop('garter', [0, -2.5, -0.1], 3.2, 0.5, 'y')],
  paint: paints({ ox: proud((q) => ox(q, -q.y, atan2(q.x, q.z) * 3)), lock: (q) => toneAt(OX, clamp01(0.16 + 0.7 * q.shape.along(q.x, q.y, q.z) + 0.16 * q.ny)), sock: (q) => cloth(LINEN, q, wave(q.y, 2.2) > 0.5 ? -0.12 : -0.34), trews: (q) => checked(q, atan2(q.x, q.z) * 4.4, q.y + 0.4, -0.04), garter: (q) => twine(q) }),
});
/** To the right, what an ox stands on; to the left, a clog. */
const foot = (s) => () => ({
  K: 1.8, box: [-4.6, 4.6, -3, 2.6, -4.6, 7.4], blend: 0.9, shell: 0,
  shapes: s > 0
    ? [path('ox', [[0, 1.4, 0], [0, -0.6, 0.4]], 2.5, 2.7), ...both((k) => [loft('hoof', 'z', [[-2.8, k * 1.6, -1.3, 1.5, 1.2, 1.5], [0.4, k * 1.8, -1.1, 1.75, 1.9, 1.7], [3.6, k * 1.8, -1.5, 1.6, 1.3, 1.3], [5.4, k * 1.4, -2, 0.9, 0.6, 0.8]], H), ell('hoof', [k * 1.5, -0.6, -3], [0.8, 0.8, 0.9], H)])]
    : [path('sock', [[0, 1.4, 0], [0, 0, 0.2]], 2.2, 2.4), less({ ...loft('clog', 'z', [[-3.6, 0, -1.2, 1.7, 1.3, 1.6], [-1.6, 0, -0.9, 2.6, 1.7, 1.9], [1.4, 0, -0.9, 3, 1.9, 1.9], [4.4, 0, -1.1, 2.5, 1.6, 1.7], [6.6, 0, -0.4, 0.9, 0.8, 1.1]]), hard: true }, ell('x', [0, 1.1, -0.4], [2, 1.6, 2.4])), slab('clog', [0, -2.4, -2], [1.9, 0.4, 1.4], 0.2), slab('clog', [0, -2.4, 2.8], [2.1, 0.4, 1.3], 0.2)],
  paint: paints({ ox: (q) => flesh(OX, q, -0.06), hoof: (q) => toneAt(HOOFS, lit(q, 0.06)), sock: (q) => cloth(LINEN, q, -0.2), clog: (q) => oak(q, q.x, q.z * 1.4, 0.16) }),
});

/* ------------------------------------------------------------ an ox's arm, and a cook's ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: s > 0 ? [-7, 8, -14.6, 6.4, -7.6, 7.6] : [-5, 5, -13.8, 4.6, -5, 5], blend: 1.4, shell: 0.45, core: OX[0],
  shapes: s > 0
    ? [ell('hide', [1, -0.6, 0], [5.9, 6.2, 6.2]), loft('hide', 'y', [[-13.4, 0, 0, 3.4, 3.4, 3.4], [-11, 0, 0, 4.5, 4.6, 4.5], [-6, 0.4, 0, 5.3, 5.6, 5.3], [-1, 0.6, 0, 5.4, 5.7, 5.6]])]
    : [rucked(ell('sleeve', [0, -0.8, 0], [3.7, 4, 3.8]), -2, 3), rucked(loft('sleeve', 'y', [[-10.6, 0, 0, 3.3, 3.3, 3.4], [-6, 0, 0, 3.1, 3.1, 3.1], [0, 0, 0, 3.2, 3.3, 3.3]]), -8, 4, 0.26), { tag: 'roll', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.9) - 0.9, abs(y + 10.8) - 1.3) }, path('skin', [[0, -8, 0], [0, -12, 0]], 2.2, 2.1), hoop('stitch', [0.4, 1.6, 0], 3.4, 0.42, 'y')],
  paint: paints({
    hide: proud((q) => { const [a, y] = [atan2(q.x, q.z), q.y]; return sewn(q, [[y + 6.4 + 0.6 * sin(a * 2), a * 5.2], [y - 3.4 - 0.4 * sin(a * 3), a * 4.6]], (p, more = 0) => (y < -6.4 - 0.6 * sin(a * 2) ? flesh(PIG, p, more) : y > 3.4 + 0.4 * sin(a * 3) ? flesh(COW, p, more) : flesh(OX, p, more + 0.02))); }),
    sleeve: (q) => linen(q, 0.04, 0.68), roll: (q) => linen(q, wave(q.y, 1.3) > 0.8 ? -0.3 : 0.1, 0.7), skin: (q) => flesh(COOK, q), stitch: (q) => (wave(atan2(q.x, q.z) * 3.4, 1.7) < 0.5 ? twine(q) : 0x1a0b08),
  }),
});
const wound = Array.from({ length: 34 }, (_, i) => { const a = i * 0.62; const r = 2.45 - i * 0.012; return [sin(a) * r, -2 - i * 0.21, cos(a) * r]; });
const fore = (s) => () => ({
  K: s > 0 ? K : 1.9, box: s > 0 ? [-6.6, 6.6, -12.4, 5, -6.6, 6.6] : [-4, 4, -11.6, 3.4, -4, 4], blend: 1.2, shell: 0.45, core: PIG[0],
  shapes: s > 0
    ? [loft('hide', 'y', [[-11.4, 0, 0, 2.7, 2.8, 2.7], [-9, 0, 0, 3.5, 3.6, 3.5], [-5, 0.4, 0, 5, 5, 4.8], [-1.6, 0.3, 0, 5.1, 5, 4.9], [1.6, 0, 0, 4.2, 4.2, 4.2], [3.8, 0, 0, 2.6, 2.6, 2.6]])]
    : [loft('skin', 'y', [[-10.6, 0, 0, 1.4, 1.5, 1.5], [-6, 0, 0, 1.9, 1.95, 1.9], [-1.6, 0, 0, 2.2, 2.3, 2.2], [1.4, 0, 0, 2.1, 2.1, 2.1]]), path('chain', wound, 0.62, 0.62, H)],
  paint: paints({
    hide: proud((q) => {
      const { x, y, z } = q;
      // Passed fit for the table.
      if (x > 2.4) { const [u, v] = [z * 0.95, (y + 4.4) * 0.72]; const r = hypot(u, v); if (abs(r - 2.5) < 0.34 || (r < 1.9 && (abs(v) < 0.34 || (abs(abs(u) - 0.9) < 0.3 && abs(v) < 1.2)))) return q.d > 0 ? 0 : INK; }
      const a = atan2(x, z);
      return sewn(q, [[(a + 1.9) * 4.6, y], [y + 9.2, a * 3.4]], (p, more = 0) => (y < -9.2 ? flesh(OX, p, more) : flesh(PIG, p, more)));
    }),
    skin: (q) => flesh(COOK, q), chain: (q) => iron(q, wave(q.shape.along(q.x, q.y, q.z) * 53, 2) > 0.5 ? 0.26 : -0.1),
  }),
});
const hand = (s) => () => ({
  K: s > 0 ? 1.9 : 2.4, box: s > 0 ? [-4.4, 4.4, -4, 4.4, -4, 4] : [-2.6, 2.6, -2.4, 2.8, -2.4, 2.4], blend: 0.7, shell: 0,
  shapes: [...fist(s, s > 0 ? 1.95 : 1.18), ...(s < 0 ? [ell('ring', [0.1, -1.72, 0.44], [0.8, 0.55, 0.42], H)] : [])],
  paint: paints({ hand: (q) => flesh(s > 0 ? OX : COOK, q, 0.04), finger: (q) => flesh(s > 0 ? OX : COOK, q, 0.12), ring: (q) => metal(PEWTER, q, 0.2) }),
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const half = ({ x, y, z }) => x - 0.2 - 0.34 * sin(z * 0.7 + y * 0.5);
/** Half of one and half of the other. */
const halves = proud((q) => sewn(q, [[half(q), q.z * 0.8 + q.y]], proud((p, more = 0) => (half(p) > 0 ? fur(p, -p.z + p.y * 0.3, atan2(p.x, p.y - 4) * 4, { ramp: BRISTLE, size: 1.9, wide: 1.1, lip: 0.4, more: more + 0.04, tip: 0.24, seed: 43 }) : p.d > 0 ? 0 : flesh(PIG, p, more + 0.02)))));
const head = () => ({
  K: 1.9, box: [-7.4, 7.4, -3.6, 11, -7, 13], blend: 1.3, shell: 0.45, core: PIG[0],
  shapes: [
    ell('skull', [0, 4.8, -0.6], [4.8, 4.5, 5.2]), path('skull', [[0, 4.4, 2.6], [0, 3.1, 6.2], [0, 2.7, 9]], 3.9, 2.4), ...both((s) => [ell('skull', [s * 3.5, 2.2, 1.4], [2.6, 3, 3.4])]), path('skull', [[0, 1.6, -2], [0, -1, -4]], 4.4, 4.4),
    path('brow', [[4.6, 7, 2.6], [2.6, 7.6, 4.3], [0.5, 6.7, 5]], 1, 0.8), path('brow', [[-4.2, 7.3, 2.8], [-2.6, 7.6, 4.2], [-0.6, 6.4, 5.2]], 0.9, 0.7),
    path('crease', [[2.6, 3.8, 6.6], [0, 5.6, 6.6], [-2.6, 3.8, 6.6]], 0.6, 0.6), path('crease', [[2.3, 3.4, 8.4], [0, 4.9, 8.4], [-2.3, 3.4, 8.4]], 0.52, 0.52),
    ell('disc', [0, 2.8, 11.2], [2.8, 2.45, 1.1], H),
    ell('eye', [2.6, 5.5, 4.9], [1.3, 1, 1.1], H), { tag: 'button', hard: true, d: (x, y, z) => { const [a, b, c] = [x + 2.7, y - 5.5, z - 5.6]; return max(hypot(a, b) - 1.5, abs(c - 0.35 * a) - 0.6); } },
    // Two of its teeth are in the top of it.
    ...both((s) => [horn('tooth', [s * 2.3, 1, 7.6], [s * 0.5, -1, 0.2], s > 0 ? 2 : 1.4, 0.5)]),
  ],
  paint: paints({
    skull: halves, brow: halves, crease: halves, eye: ({ x, y }) => { const r = hypot((x - 2.7) / 1.3, (y - 5.5) / 1); return r < 0.32 ? 0x120503 : r < 0.62 ? EYE[2] : r < 0.86 ? EYE[1] : EYE[0]; },
    disc: (q) => (hypot(abs(q.x) - 1.05, (q.y - 2.8) * 0.72) < 0.66 && q.z > 11.2 ? 0x1c0806 : flesh(PIG, q, 0.06)),
    button: ({ x, y }) => { const [a, b] = [x + 2.7, y - 5.5]; return min(abs(a - b), abs(a + b)) < 0.4 && hypot(a, b) < 1 ? TWINE[3] : hypot(a, b) > 1.1 ? 0x4a4a58 : 0x121216; }, tooth: (q) => toneAt(TOOTH, clamp01(0.4 + 0.5 * q.shape.along(q.x, q.y, q.z))),
  }),
});
const jaw = () => ({
  K: 1.9, box: [-5, 5, -5.6, 5.6, -3, 9.6], blend: 1, shell: 0.45, core: GUM[0],
  shapes: [
    path('skull', [[0, -2.4, -0.4], [0, -3, 4], [0, -2.9, 7]], 2.5, 1.65), ell('skull', [0, -3.4, 1.4], [3.2, 1.9, 3.4]), { ...cut(path('lip', [[2, -1.6, 1], [1.7, -1.5, 6.4], [0, -1.6, 8.2], [-1.7, -1.5, 6.4], [-2, -1.6, 1]], 0.6, 0.6), (_x, y) => y + 0.9), hard: true }, path('gum', [[0, -1.5, 1], [0, -1.5, 6.6]], 1.3, 1),
    horn('tusk', [2.2, -1.6, 5.8], [0.5, 1, 0.2], 6, 1.05, [0.7, 0.2, -1.4]), horn('tusk', [-2.2, -1.6, 5.8], [-0.5, 1, 0.24], 3, 1, [0, 0, 0]), ell('cap', [-3.3, 0.8, 6.3], [0.85, 0.7, 0.85], H),
    ...[-0.9, 0, 0.9].map((x) => slab('tooth', [x, -0.9, 7.2 - 0.3 * abs(x)], [0.36, 0.6, 0.34], 0.12)),
  ],
  paint: paints({ skull: halves, lip: (q) => flesh(PIG, q, -0.16), gum: (q) => toneAt(GUM, lit(q, 0)), tusk: (q) => toneAt(TOOTH, clamp01(0.24 + 0.7 * q.shape.along(q.x, q.y, q.z) + 0.14 * q.ny)), cap: (q) => metal(COPPER, q, 0.16), tooth: (q) => toneAt(TOOTH, lit(q, 0.1)) }),
});
/** A boar's stands up; a pig's hangs down, and has a ticket on it. */
const ear = (s) => () => ({
  K: 2, box: s > 0 ? [-2, 5.6, -1.6, 7, -3, 3] : [-6.4, 2, -5.6, 3, -2.6, 4.4], blend: 0.8, shell: 0.4,
  shapes: s > 0 ? [path('back', [[0, 0, 0], [1.6, 2.4, 0], [3.4, 5.8, -0.4]], 2, 0.5, { flat: 1 }), ell('in', [1.5, 2.2, 1.3], [1, 2.1, 0.9], { rot: [0, 0, -0.5] })] : [path('pink', [[0, 0, 0], [-2.6, 0.9, 1], [-4.4, -1.4, 2], [-4.6, -4, 2.2]], 1.5, 0.7, { flat: 1.3 }), ell('tag', [-4.9, -3, 2.9], [1.1, 1.1, 0.4], H)],
  paint: paints({ back: proud((q) => fur(q, q.y, q.x, { ramp: BRISTLE, size: 1.8, wide: 1, lip: 0.36, more: 0.02, tip: 0.24, seed: 45 })), in: (q) => flesh(PIG, q, -0.24), pink: (q) => flesh(PIG, q), tag: (q) => (abs(q.y + 3) < 0.3 ? 0x3a1c0a : metal(COPPER, q, 0.2)) }),
});
const lids = () => ({ K: 2.2, box: [-2, 2, -1.8, 1.6, -0.6, 1.8], blend: 0.5, shell: 0, shapes: [ell('lid', [0, 0, 0.1], [1.6, 1.3, 1.3], H)], paint: (q) => (q.d > 0 ? 0 : flesh(BRISTLE, q, q.y < -0.5 ? -0.2 : 0.06)) });
/** It has come down on one side. */
const hat = () => ({
  K, box: [-10, 8, -1.4, 12.4, -8, 7.4], blend: 1.6, shell: 0.35,
  shapes: [
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x, z * 0.96) - 4.5) - 0.55, abs(y - 1.4) - 2.2) }, worked(ell('puff', [-0.6, 6, -0.4], [6, 3.6, 5.8]), (x, y, z) => 0.42 * sin(atan2(x + 0.6, z) * 10)), ell('puff', [-3.6, 6.6, 0.8], [4, 3, 4]), ell('puff', [2.4, 7.8, -1.8], [3.6, 2.8, 3.8]), ell('puff', [-1.4, 8.8, 0.2], [3.4, 2.4, 3.4]), ell('puff', [0, 3.6, 0], [4.8, 1.6, 4.6]),
    path('skewer', [[-7.6, 4.2, 4], [5.4, 7.8, -5.4]], 0.5, 0.46, H), hoop('skewer', [-8.2, 4, 4.4], 0.85, 0.42, 'z'),
  ],
  paint: paints({
    band: proud((q) => { const a = atan2(q.x, q.z); if (q.y < 0.7) return abs(q.y - 0.1) < 1.1 && wave(a * 4.6, 1.9) < 0.42 ? (q.d > 0.35 ? 0 : twine(q)) : q.d > 0 ? 0 : cloth(LINEN, q, -0.2); return q.d > 0 ? 0 : linen(q, 0.02, 0.7); }),
    puff: (q) => linen(q, 0.12 + 0.12 * (wave(atan2(q.x + 0.6, q.z), 0.63) - 0.6), 0.74), skewer: (q) => iron(q, 0.24),
  }),
});
const apple = () => ({ K: 2.4, box: [-2.2, 2.2, -2.2, 3, -2.2, 2.2], shell: 0, shapes: [worked(ell('apple', [0, 0, 0], [2, 1.85, 2]), (x, y, z) => -0.6 * max(0, 1 - hypot(x, z) / 0.9) * (y > 0 ? 1 : 0.6)), path('stalk', [[0, 1.2, 0], [0.3, 2.4, 0.2]], 0.24, 0.24, H)], paint: paints({ apple: (q) => toneAt(APPLES, lit(q, vnoise(q.x, q.y * 0.4, q.z, 1409) > 0.66 ? 0.2 : 0.04)), stalk: () => OAK[1] }) });

/* ------------------------------------------------------------ what it works with ------------------------------------------------------------ */

const cleaver = () => ({
  K: 1.9, box: [-2.2, 2.2, -6.8, 24.6, -4.4, 11.4], blend: 0.4, shell: 0,
  shapes: [
    loft('grip', 'y', [[-5.6, 0, 0.3, 1.1, 1.5, 1.3], [-3, 0, 0, 1, 1.2, 1.2], [0, 0, 0, 1.05, 1.3, 1.3], [3.4, 0, 0, 1, 1.2, 1.2]], H), hoop('iron', [0, -5.8, 0.4], 0.8, 0.34, 'x'), slab('iron', [0, 4.2, 0], [1.25, 0.9, 1.5], 0.3),
    { tag: 'steel', hard: true, d: (x, y, z) => { const thin = 0.72 - 0.052 * (z + 2.4); const chip = z > 8 ? 1.4 * max(0, vnoise(y * 0.9, 0, 0, 1410) - 0.5) : 0; const corner = hypot(max(0, y - 21.8), max(0, z - 7)) - 2.2; return max(abs(x) - max(0.3, thin), BLADE[0] - y, y - BLADE[1], -2.6 - z + 0.05 * abs(y - 12), z - 9.8 - 0.012 * (y - 12) ** 2 * -1 + chip, y > 21.8 && z > 7 ? corner : -9, 1.15 - hypot(y - 20.6, z + 0.1)); } },
  ],
  paint: paints({ grip: (q) => (abs(q.x) > 0.7 && min(abs(q.y + 3.4), abs(q.y), abs(q.y - 2.6)) < 0.42 && abs(q.z) < 0.5 ? COPPER[3] : oak(q, q.z, q.y, 0.08)), iron: (q) => iron(q, 0.1), steel: (q) => { const { y, z } = q; if (z > 8) return toneAt(STEEL, clamp01(0.8 + 0.2 * vnoise(y * 0.7, z, 0, 1411))); return vnoise(y * 0.3, z * 0.34, 2, 1412) > 0.76 ? GRAVY : steel(q, z < -1.4 ? -0.2 : -0.04 + 0.2 * (vnoise(y * 0.5, z * 0.9, 4, 1413) - 0.5)); } }),
});
const hook = () => ({
  K: 2, box: [-2.4, 2.4, -14.6, 1, -3.4, 10.4], shell: 0,
  shapes: [hoop('iron', [0, -1.2, 0], 1.3, 0.62, 'x'), path('iron', [[0, -2.6, 0], [0, -8.6, 0], [0, -11.4, 0.8], [0, -13, 3], [0, -12.9, 5.6], [0, -11, 7.6], [0, -8, 8.4]], 0.98, 0.98, H), horn('point', [0, -8.4, 8.3], [0, 1, 0.12], 4, 0.95, [0, 0, 0.8]), horn('point', [0, -9.6, 7.8], [0, -0.1, -1], 2.2, 0.7, [0, 0.4, 0])],
  paint: paints({ iron: (q) => iron(q, 0.12), point: (q) => steel(q, 0.1 + 0.3 * q.shape.along(q.x, q.y, q.z)) }),
});
const link = () => ({
  K: 2.4, box: [-1.6, 1.6, -4.4, 0.9, -1, 1], shell: 0,
  shapes: [{ tag: 'iron', hard: true, d: (x, y, z) => { const v = max(0, abs(y + 1.75) - 1.1); return hypot(hypot(x, v) - 0.95, z) - 0.46; } }], paint: (q) => (q.d > 0 ? 0 : iron(q, 0.16)),
});
const rail = () => ({
  K: 1.15, box: [-RAIL - 1, RAIL + 1, -9, 6, -3.4, 3.4], shell: 0,
  shapes: [
    slab('oak', [0, 0, 0], [RAIL, 1.9, 2], 0.3), ...[-44, -30, -15, 0, 15, 30, 44].map((x) => slab('iron', [x, 0, 0], [1.2, 2.4, 2.5], 0.3)), ...[-37, -22.5, -7.5, 7.5, 22.5, 37].map((x) => path('iron', [[x, -1.6, 0], [x, -5.6, 0], [x, -7.4, 1.2], [x, -6.8, 2.6], [x, -5.4, 2.8]], 0.7, 0.4, H)),
    ...both((s) => [0, 1].map((i) => hoop('iron', [s * 30, 3.2 + i * 1.6, 0], 1, 0.5, i ? 'x' : 'z'))),
  ],
  paint: paints({ oak: (q) => oak(q, q.y + q.z, q.x, 0.06), iron: (q) => iron(q, 0.12) }),
});

/* ------------------------------------------------------------ and what it is made of ------------------------------------------------------------ */

const ham = () => ({
  K, box: [-4.4, 4.4, -13.6, 0.8, -4, 4.4], blend: 1.4, shell: 0,
  shapes: [path('twine', [[0, 0.4, 0], [0, -2.4, 0]], 0.36, 0.36, H), hoop('twine', [0, -2.8, 0], 1.1, 0.4, 'y'), path('bone', [[0, -1.8, 0.2], [0, -4, 0]], 0.85, 0.9, H), ell('bone', [0.4, -1.6, 0.2], [0.9, 0.7, 0.8], H), loft('ham', 'y', [[-13, 0, 0.6, 2, 1.8, 1.8], [-11, 0, 0.6, 3.9, 3.2, 3], [-8.4, 0, 0.3, 4, 3.4, 3.1], [-5.6, 0, 0, 2.6, 2.3, 2.2], [-3.2, 0, 0, 1.3, 1.3, 1.3]])],
  paint: paints({ twine, bone: (q) => toneAt(TOOTH, lit(q, 0.08)), ham: (q) => { const f = q.z * 0.8 - (q.y + 9) * 0.4 - 2.6; if (f > 0) return hypot(q.x, (q.y + 9.4) * 0.9) < 0.8 ? TOOTH[3] : hypot(q.x / 3.2, (q.y + 9.4) / 2.8) > 0.8 ? toneAt(FAT, lit(q, 0.1)) : toneAt(LEAN, lit(q, 0.16)); return abs((q.x + q.y) % 2.6) < 0.36 ? SMOKED[0] : toneAt(SMOKED, lit(q, 0.04)); } }),
});
/** Hung by its feet. It was a good goose. */
const goose = () => ({
  K, box: [-4, 4, -18.4, 0.8, -3.2, 4], blend: 1, shell: 0.4,
  shapes: [
    ...both((s) => [path('feet', [[s * 0.3, 0.2, 0], [s * 1, -2.6, 0]], 0.42, 0.5, H), path('fowl', [[s * 1.1, -2.6, 0], [s * 1.7, -5.4, 0.3]], 0.8, 1.6), path('fowl', [[s * 2.6, -8, 0.2], [s * 3, -11.6, 0.4], [s * 2.4, -13.4, 0.8]], 1, 0.5)]), hoop('twine', [0, -1, 0], 0.9, 0.34, 'y'),
    ell('fowl', [0, -7.4, 0.3], [2.7, 4, 2.6]), path('down', [[0, -10.6, 0.4], [0.5, -13.6, 0.9], [0.2, -16, 1.4]], 1.4, 0.8), ell('down', [0.1, -16.6, 1.8], [0.95, 1, 1.1]), horn('bill', [0.1, -16.8, 2.4], [0, -0.7, 1], 1.8, 0.5),
  ],
  paint: paints({ feet: (q) => toneAt(CHEESE, lit(q, -0.12)), bill: (q) => toneAt(CHEESE, lit(q, -0.04)), twine, fowl: (q) => (vnoise(q.x * 3, q.y * 3, q.z * 3, 1414) > 0.74 ? FOWL[1] : toneAt(FOWL, lit(q, 0.06))), down: proud((q) => fur(q, -q.y, atan2(q.x, q.z) * 1.4, { ramp: LINEN, size: 1.5, wide: 0.9, lip: 0.34, more: 0.16, tip: 0.1, seed: 47 })) }),
});
const beads = (n, at) => Array.from({ length: n }, (_, i) => { const [a, b] = [at(i), at(i + 1)]; return path('sausage', [[0.12, 0], [0.5, 0.36], [0.88, 0]].map(([k, out]) => a.map((v, j) => v + (b[j] - v) * k + (j === 0 ? out * (i % 2 ? 1 : -1) : 0))), 1.15, 1.15, H); });
const string = () => ({
  K, box: [-3.6, 3.6, -17.4, 0.8, -2.6, 2.6], shell: 0,
  shapes: [path('twine', [[0, 0.4, 0], [0, -1, 0]], 0.36, 0.36, H), ...beads(5, (i) => [-0.9 - 0.4 * i, -0.8 - i * 3.2, 0.5]), ...beads(4, (i) => [0.9 + 0.4 * i, -0.8 - i * 2.9, -0.5])],
  paint: paints({ twine, sausage: (q) => toneAt(SAUSAGE, lit(q, 0.08)) }),
});
const pan = () => ({
  K, box: [-5.2, 5.2, -15, 1.4, -2, 3], shell: 0,
  shapes: [hoop('iron', [0, -0.2, 0], 0.9, 0.36, 'z'), path('iron', [[0, -1, 0], [0, -6, 0]], 0.6, 0.7, H), less(lathe('copper', [0, -10, -1.2], [[0, 4], [0.7, 4.6], [3, 4.9]], 'z'), lathe('x', [0, -10, -0.4], [[0, 3.9], [3, 4.2]], 'z'))],
  paint: paints({ iron: (q) => iron(q, 0.14), copper: (q) => copper(q, q.z > -0.6 && hypot(q.x, q.y + 10) < 4.4 ? -0.24 : 0.04) }),
});
const barrel = () => ({
  K, box: [-5.4, 5.4, 0, 11.4, -5.4, 5.4], shell: 0,
  shapes: [lathe('oak', [0, 11.2, 0], [[0, 3.6], [0.6, 4.1], [5.6, 4.9], [10.6, 4.1], [11.2, 3.9]]), ...[1.4, 4, 7.2, 9.8].map((y) => lathe('iron', [0, y + 0.5, 0], [[0, 4.35 + (abs(y - 5.6) < 3 ? 0.68 : 0.2)], [1, 4.35 + (abs(y - 5.6) < 3 ? 0.68 : 0.2)]]))],
  paint: paints({ oak: (q) => (q.ny > 0.8 && hypot(q.x, q.z) < 3.3 ? oak(q, q.x, q.z, -0.1) : wave(atan2(q.x, q.z) * 4.6, 2.4) > 0.88 ? OAK[0] : oak(q, atan2(q.x, q.z) * 4, q.y, 0.08)), iron: (q) => iron(q, 0.06) }),
});
const cheese = () => ({
  K, box: [-5.6, 5.6, 0, 4, -5.6, 5.6], shell: 0,
  shapes: [less(lathe('cheese', [0, 3.8, 0], [[0, 4.8], [0.4, 5.2], [3.4, 5.2], [3.8, 4.9]]), { d: (x, y, z) => max(-x + 0.2, 0.5 * x - z) }, ell('x', [-1, 3.6, 0.6], 0.8), ell('x', [0.2, 1.6, 2], 0.7), ell('x', [0.2, 2.5, 3.6], 0.5))],
  paint: paints({ cheese: (q) => (hypot(q.x, q.z) > 4.6 || (q.ny > 0.7 && q.y > 3.4) || q.y < 0.4 ? toneAt(WAXED, lit(q, 0.04)) : toneAt(CHEESE, lit(q, 0.1))) }),
});
const pot = () => ({
  K, box: [-6.4, 6.4, 0, 9.6, -6.4, 6.4], shell: 0,
  shapes: [less(ell('copper', [0, 5, 0], [5, 4.4, 5], H), { d: (_x, y) => 7.6 - y }, ell('x', [0, 5.6, 0], [4.3, 4, 4.3])), hoop('copper', [0, 7.5, 0], 4.2, 0.5, 'y'), ell('stew', [0, 5.8, 0], [4, 0.7, 4], H), ...[0, 1, 2].map((i) => path('iron', [[sin(i * 2.09) * 3, 2.4, cos(i * 2.09) * 3], [sin(i * 2.09) * 3.8, 0.5, cos(i * 2.09) * 3.8]], 0.6, 0.5, H)), path('iron', [[-4.6, 7, 0], [-5.4, 8.6, 0], [-5.4, 6, 0]], 0.36, 0.36, H), path('iron', [[4.6, 7, 0], [5.4, 8.6, 0], [5.4, 6, 0]], 0.36, 0.36, H)],
  paint: paints({ copper: (q) => copper(q, 0.02), stew: (q) => (vnoise(q.x, 0, q.z, 1415) > 0.6 ? CHEESE[2] : GRAVY), iron: (q) => iron(q, 0.12) }),
});
const sack = () => ({
  K, box: [-5.2, 5.2, 0, 11.6, -4.6, 4.6], blend: 1.6, shell: 0,
  shapes: [ell('sack', [0, 3.4, 0], [4.6, 3.4, 4.1]), ell('sack', [0.3, 5.6, 0.1], [3.7, 3.4, 3.2]), path('sack', [[0.3, 8, 0.1], [0.8, 11, 0.4]], 1.1, 1.7), hoop('twine', [0.3, 8.7, 0.1], 1.2, 0.42, 'y')],
  paint: paints({ sack: (q) => (q.z > 1 && hypot(q.x, q.y - 4.6) < 1.9 && hypot(q.x, q.y - 4.6) > 1.3 ? 0x5a3a2a : cloth(LINEN, q, -0.12 + 0.16 * (vnoise(q.x * 2, q.y * 2, q.z * 2, 1416) - 0.5))), twine }),
});
/** The twine that was in him. */
const thread = () => ({ K: 2, box: [-2.4, 2.4, 0, 15, -2.2, 2.2], shell: 0, shapes: [path('twine', Array.from({ length: 15 }, (_, i) => [1.4 * sin(i * 1.1), 0.4 + i, 1.3 * cos(i * 0.9)]), 0.42, 0.3, H)], paint: (q) => (q.d > 0 ? 0 : twine(q)) });
/** And what was in him before that. */
const ring = () => ({ K: 3, box: [-2.2, 2.2, -2.2, 2.2, -0.9, 0.9], shell: 0, shapes: [{ tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - 1.55) - 0.4, abs(z) - 0.75) }], paint: (q) => (q.d > 0 ? 0 : metal(PEWTER, q, 0.16)) });

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, paunch, hatch, jar, hips, apron, head, jaw, lids, hat, apple, cleaver, hook, link, rail, ham, goose, string, pan, barrel, cheese, pot, sack, thread, ring };
const SIDES = { arm, fore, hand, thigh, shin, foot, ear };
let form = null;
export function gristleForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], GRISTLE_U, list));
}
