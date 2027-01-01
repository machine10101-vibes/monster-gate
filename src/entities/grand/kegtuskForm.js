import { fur } from '../coat.js';
import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit } from '../manForm.js';
import { CORD, CREAM, PITCH, SCARLET, brass, copper, cord, ember, girdle, iron, leather, nub, singed, wood } from './squibPaint.js';

/**
 * Kegtusk, the Powder Boar, carved in pieces. +z is the way he faces, +y up, x > 0 his left; one unit is 0.05 m at his own size, and the game draws him
 * larger (GRAND_BOSSES). All of him is carved where he stands, his legs too, and every piece hangs from the joint named for it in KEGTUSK.
 *
 * A wild boar: all of him in his shoulders, a hump as high as a door with bristles on it a yard long, a wedge of a head hung low before it, and
 * narrow hips. What the squibworks has done to him: caps of black iron on his tusks, a copper ring in his nose, a pack of six powder kegs roped
 * on, and a wick plaited into his tail. Something has gone off on his left side more than once: the bristles there are short and curled, and
 * there is no hair on his ribs. His eyes are small and tired, and he can see the wick.
 */
const { abs, atan2, hypot, max, min, sin, PI } = Math;
export const KEGTUSK_U = 0.05;
export const KEGTUSK = {
  body: [0, 27, 2], rump: [0, 27, -12], neck: [0, 31, 14], head: [0, 29, 22], jaw: [0, 20.4, 28], ring: [0, 15.6, 49.2],
  ear: [6.2, 36, 22.6], lid: [5.7, 27.6, 32.4],
  arm: [8.6, 25, 9], fore: [9.8, 13.6, 10.2], hoof: [9.8, 4.4, 9.2], thigh: [7.4, 27, -17], shank: [9.8, 17.5, -12.6], hock: [9.4, 10.2, -20.4], toes: [9.4, 4.2, -18.6],
  /** How far a hoof's own joint is off the floor. */
  pad: 4.4, tail: [[0, 34, -27.6], [0, 27.6, -31], [0, 20.6, -32.4]], wick: [0, 13.6, -32.6],
  /** His kegs, three to a side: where the middle of each is, and how it lies, turned about y and about z. */
  kegs: [[17.8, 25.4, -3.4, 0.06, 0], [13.6, 40.2, -4.4, -0.1, 0.3], [11.6, 39, -17, 0.3, -0.2]], keg: [5.3, 6.6],
  tusk: [[3.2, 16.6, 38], [8.4, 14.6, 41.6], [13.4, 17.4, 46], [15.6, 24.4, 50], [14.4, 32.4, 52.4]],
};
const V = KEGTUSK;
const COAT = [0x0f0a07, 0x1d130c, 0x2f1f13, 0x45301d, 0x5f452b, 0x7c5e3e, 0x9c7c56];
const BRISTLE = [0x0b0807, 0x17100c, 0x281b12, 0x402c1c, 0x664a30, 0x9a7a54];
const SKIN = [0x23130f, 0x432720, 0x643e34, 0x825548, 0x9e7062, 0xbc9082];
const TUSK = [0x4a3a22, 0x7a6440, 0xa68c60, 0xccb48a, 0xe8d6b0, 0xf8ecd0];
const HOOF = [0x0d0a0a, 0x1b1615, 0x2d2522, 0x473b35, 0x66574c];
const solid = (paint) => (q) => (q.d > 0 ? 0 : paint(q));
const bare = (q, more = 0) => toneAt(SKIN, lit(q, more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 31) - 0.5) * 0.3, { base: 0.42, top: 0.24, front: 0.08, fold: 0.5, mottle: 0.16 }));

/** How badly he has been burnt here, 0 to 1: his left, from the neck to the haunch. */
const burnt = (x, y, z) => clamp01((x - 1.5) / 4) * clamp01((y - 19) / 6) * clamp01((z + 24) / 8) * clamp01((25 - z) / 6) * (0.45 + 0.75 * vnoise(x * 0.16, y * 0.16, z * 0.16, 37));
/** His coat, back along him and down: near black on his back, rusty at the flank; gone where he has been burnt. */
function coat(q, more = 0) {
  const { x, y, z } = q;
  const b = burnt(x, y, z);
  if (b > 0.5) return q.d > 0 ? 0 : singed(q, bare(q, -0.1), 0.3 + 0.3 * (1 - b));
  const back = max(clamp01((y - 33) / 10), 0.6 * clamp01((z - 20) / 8));
  const under = clamp01((19 - y) / 6);
  const c = fur(q, 30 - z * 0.9 - y * 0.6, atan2(abs(x), y - 24) * 11, { ramp: COAT, size: 3.2, wide: 1.5, lip: 0.5, seed: 3, more: more + 0.06 - 0.3 * back - 0.08 * under });
  return c && b > 0.2 ? singed(q, c, 0.4) : c;
}

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const HULL = loft('hide', 'z', [[-16, 0, 27, 10.6, 11.6, 11.6], [-8, 0, 27, 12.2, 14.4, 13.4], [0, 0, 27, 13, 17.4, 14], [6, 0, 27, 12.8, 19.6, 13.8], [11, 0, 27, 11.4, 18, 12.4], [16, 0, 28, 9.4, 13.4, 10.6], [20, 0, 29, 7, 9, 8]]);
/** The ridge of his back: how high it is at `z`. */
const ridge = (z) => (z > 6 ? 46.4 - (z - 6) ** 2 * 0.052 : 46.4 - (6 - z) ** 1.5 * 0.13);
/** The bristles on it from `z0` back to `z1`, `tall` in the middle: a yard of them to his right, and to his left what there is left. */
function crest(z0, z1, tall, top = ridge) {
  const all = [];
  for (let z = z0, i = 0; z > z1; z -= 0.95, i++) {
    for (const x of [-3.2, -1.7, -0.3, 1.1, 2.6]) {
      const j = (i * 7 + Math.round(x * 10)) % 5;
      const k = 0.62 + 0.38 * sin(((z0 - z) / (z0 - z1)) * PI) + 0.12 * ((i * 5) % 3);
      const gone = x > 0.5 || (x > -1 && j === 2);
      const long = gone ? 2 + j * 0.5 : tall * k + j * 0.55;
      all.push(horn(gone ? 'stub' : 'hair', [x + 0.3 * sin(i * 2.1), top(z) - 1.5 - 0.1 * x * x, z + 0.3 * sin(i * 3.7 + x)], [gone ? 0.5 : 0.1 * x + 0.08 * (j - 2), 1, -0.55 - 0.1 * j], long, gone ? 0.62 : 0.72, [gone ? 1.1 : 0, gone ? -0.8 : -0.3, gone ? 0.6 : -1.5]));
    }
  }
  return all;
}
function bristle(q) {
  if (q.d > 0) return 0;
  const u = q.shape.along(q.x, q.y, q.z);
  if (q.tag === 'stub') return u > 0.55 ? PITCH[1] : toneAt(BRISTLE, 0.24 + 0.2 * u);
  return toneAt(BRISTLE, clamp01(0.06 + u * 0.66 + q.nx * 0.1 + q.ny * 0.06));
}
/** What ropes the kegs on: round each of them and under him, twice; and a girth, and a breast strap, of harness leather. */
const loop = (z) => path('rope', [[0, 13, z], [9, 15.6, z], [17.4, 19, z], [23.6, 24.4, z], [22, 30.6, z], [17.6, 33.6, z], [19.8, 40, z], [15.6, 46.2, z], [9.4, 45, z], [5, 42, z], [0, 43.6, z]], 0.62, 0.62, { hard: true });
const body = () => carveForm({
  K: 1.7, pivot: V.body, box: [-25, 25, 11, 60, -22, 21], blend: 1.6, shell: 0.7, core: COAT[1],
  shapes: [
    HULL, pair(ell('hide', [8.8, 25, 8.4], [5.4, 11.4, 8.4], { rot: [0.14, 0, 0.06] })), ell('hide', [0, 40, 4], [5.4, 6.4, 9.4]),
    ...crest(16, -1, 11), ...crest(-1.4, -14, 2.4, (z) => ridge(z) - 0.6),
    girdle('girth', HULL, (x, y, z) => z - 1.4, 1.5, 0.5), girdle('girth', HULL, (x, y, z) => z + 11.4, 1.3, 0.5),
    pair(loop(-7.2)), pair(loop(0.2)),
    // The cloth under the pack, and the pack's own boards.
    { tag: 'pad', hard: true, d: (x, y, z) => max(abs(HULL.d(x, y, z) - 0.5) - 0.6, abs(z + 6) - 8.6, 30 - y, 4 - abs(x)) },
    pair(path('board', [[6, 42.6, 3.2], [13, 36.4, 3.2], [15, 27, 3.2]], 1.1, 1.1, { hard: true })), pair(path('board', [[6, 41.4, -11.4], [12.4, 34.8, -11.4], [14, 26, -11.4]], 1.1, 1.1, { hard: true })),
    pair(nub('buckle', [12.7, 20, 1.4], 1.3)),
  ],
  paint(q) {
    switch (q.tag) {
      case 'hide': return coat(q);
      case 'hair': case 'stub': return bristle(q);
      case 'girth': return q.d > 0 ? 0 : abs(abs(q.z + (q.z < -5 ? 11.4 : -1.4)) - 1) < 0.24 ? CORD[2] : leather(q, 0.06);
      case 'rope': return q.d > 0 ? 0 : cord(q, q.y * 0.7 + q.x * 0.7, 0);
      case 'pad': return q.d > 0 ? 0 : singed(q, toneAt(SCARLET, lit(q, abs(q.z + 6) > 7.4 ? 0.24 : -0.02)), q.x > 0 ? 0.34 : 0.1);
      case 'board': return q.d > 0 ? 0 : wood(q, q.z, q.x + q.y);
      default: return q.d > 0 ? 0 : brass(q, 0.1);
    }
  },
});
const RUMP = loft('hide', 'z', [[-29.4, 0, 30, 2.4, 3, 3], [-27.6, 0, 29, 5.8, 6.4, 6.4], [-23, 0, 28, 9, 9.4, 9.8], [-16, 0, 27.4, 10.8, 11.6, 11.8], [-8, 0, 27, 11.6, 13.6, 12.8]]);
const rump = () => carveForm({
  K: 1.7, pivot: V.rump, box: [-15, 15, 11, 46, -31, -6], blend: 1.6, shell: 0.7, core: COAT[1],
  shapes: [RUMP, pair(ell('hide', [7.2, 22.6, -17], [4.8, 9.6, 7.4], { rot: [-0.2, 0, 0] })), ...crest(-15, -27, 2.6, (z) => 38.8 - (-14 - z) ** 2 * 0.032 - 0.4),
    // The crupper, back from the pack to his tail.
    girdle('strap', RUMP, (x, y, z) => abs(y - 31.6 + (z + 20) * 0.12), 1, 0.4)],
  paint: (q) => (q.tag === 'hide' ? coat(q) : q.tag === 'strap' ? (q.d > 0 ? 0 : leather(q, 0.04)) : bristle(q)),
});
const NECK = loft('hide', 'z', [[9, 0, 29, 10, 15.6, 12], [15, 0, 29, 9.4, 14, 11.6], [21, 0, 28.6, 8.4, 11, 10.4], [26, 0, 27.6, 7.2, 8, 9]]);
const neck = () => carveForm({
  K: 1.7, pivot: V.neck, box: [-13, 13, 14, 58, 6, 28], blend: 1.6, shell: 0.7, core: COAT[1],
  shapes: [NECK, ...crest(25, 11, 7.6, (z) => 44 - (z - 11) * 0.52), girdle('strap', NECK, (x, y, z) => z - 15.4 + (y - 29) * 0.3, 1.3, 0.5), nub('bell', [0, 16.4, 20.6], 1.9)],
  paint: (q) => (q.tag === 'hide' ? coat(q) : q.tag === 'strap' ? (q.d > 0 ? 0 : leather(q, 0.06)) : q.tag === 'bell' ? (q.d > 0 ? 0 : brass(q, 0.1)) : bristle(q)),
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYE = V.lid;
const SNOUT = [[0, 29, 27], [0, 25.4, 34.6], [0, 21.6, 41], [0, 19.4, 46]];
const head = () => carveForm({
  K: 2.1, pivot: V.head, box: [-19, 19, 10, 42, 18, 55], blend: 1.4, core: COAT[1], shell: 0.5,
  shapes: [
    ell('hide', [0, 29.6, 25.6], [7.4, 7.6, 7.6]), path('hide', SNOUT, 6.6, 4.2), pair(ell('hide', [5, 23.6, 28.6], [3.6, 6, 5.4])),
    pair(path('hide', [[2.4, 32.6, 33], [5.4, 31.4, 33.2], [7.6, 29, 30.8]], 1.5, 1.1)),
    // What is under his eyes: he does not sleep.
    pair(path('bag', [[3.6, 26, 35.2], [5.8, 24.9, 34.4], [7.3, 25.8, 32]], 0.8, 0.6)), pair(path('bag', [[3.9, 24.4, 36], [6, 23.2, 35], [7.5, 24.2, 32.6]], 0.6, 0.5)),
    pair(ell('eye', EYE, [2, 1.9, 2], { hard: true })),
    pair(path('lip', [[3.9, 18.8, 44], [4.5, 18.4, 39.6], [4.7, 18.6, 35]], 1.5, 1.2)),
    lathe('disc', [0, 18.8, 45.6], [[0, 4.2], [1.4, 4.9], [2.6, 5], [3.2, 4.4]], 'z', { hard: true }),
    pair(path('tusk', V.tusk.slice(0, 4), 2.5, 1.4, { hard: true })), pair(path('whet', [[3.6, 19.6, 36.6], [6.8, 19.4, 38.6], [8.6, 22.8, 40]], 1.5, 0.3, { hard: true })),
    // His caps: a collar, a shoe of iron, and a point on it.
    pair(path('cap', [[12.2, 16.4, 45], [13.9, 18.6, 46.9], [15.6, 24.4, 50], [15.3, 30, 51.8], [13.6, 35.2, 53]], 2.6, 0.4, { hard: true, pow: 1.5 })), pair(path('collar', [[11.8, 16, 44.5], [12.9, 17, 45.5]], 2.9, 2.9, { hard: true })),
    ...[[6, 33.6, 27], [5, 35, 30]].map((p, i) => horn('hair', [-p[0], p[1], p[2]], [-0.5, 0.8, -0.4], 3.2 - i, 0.6, [0, 0, -0.8])),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    const a = abs(x);
    if (tag === 'hair') return bristle(q);
    if (d > 0) return tag === 'hide' ? coat(q, 0.02 - clamp01((z - 34) / 12) * 0.1) : 0;
    switch (tag) {
      case 'eye': {
        // The white all round it, and where he is looking is behind him.
        const [u, v] = [(a - EYE[0]) * 0.72 - (z - EYE[2]) * 0.4 + 1, y - EYE[1] + 0.1];
        const r = hypot(u, v);
        return r < 0.62 ? 0x0c0806 : r < 1.15 ? 0xc87a1e : vnoise(x * 2, y * 2, z * 2, 41) > 0.72 ? 0xc89484 : CREAM[4];
      }
      case 'bag': return bare(q, 0.02);
      case 'lip': return bare(q, -0.12);
      case 'disc': {
        if (q.nz > 0.5 && hypot((a - 2) / 1.3, (y - 19) / 1.7) < 1) return 0x160a08;
        return bare(q, hypot(x, y - 18.8) > 3.9 ? -0.02 : -0.16);
      }
      case 'tusk': case 'whet': { const u = q.shape.along(x, y, z); return toneAt(TUSK, lit(q, 0.1 - 0.34 * clamp01(1 - u * 3.4) + (vnoise(x * 0.4, y * 2, z * 0.4, 43) - 0.5) * 0.2)); }
      case 'cap': { const u = q.shape.along(x, y, z); return u > 0.86 ? iron(q, 0.34) : abs(u - 0.42) < 0.05 ? iron(q, 0.26) : iron(q, 0.02); }
      case 'collar': return brass(q, 0.08);
      default: return z > 41.4 || (a < 4 && y < 20 && z > 34) ? bare(q, -0.2) : coat(q, 0.02 - clamp01((z - 34) / 12) * 0.1);
    }
  },
});
/** The lid of his eye, half a cup about the middle of it: turned back as he looks at you, and down as he would rather not. */
const lid = () => carveForm({
  K: 2.8, box: [-3, 3, -0.4, 3, -3, 3], core: SKIN[1], shapes: [{ ...ell('lid', [0, 0, 0], [2.55, 2.45, 2.55]), hard: true, d: (x, y, z) => max(hypot(x, y, z) - 2.5, -y - 0.1, 1.7 - hypot(x, y, z)) }],
  paint: solid((q) => (q.y < 0.5 ? COAT[0] : bare(q, 0.04))),
});
const jaw = () => carveEven({
  K: 2.1, pivot: V.jaw, box: [-6, 6, 9, 24, 25, 45], blend: 1.2, core: COAT[1],
  shapes: [path('hide', [[0, 20, 28], [0, 16.8, 35], [0, 15.4, 42]], 3.9, 2.5, { flat: 1.2 }), ...[-1, 1].map((s) => path('beard', [[s * 1.2, 14.6, 36], [s * 1.6, 11.8, 35.2]], 1.3, 0.3)), pair(slab('tooth', [1, 17.9, 43], [0.8, 0.9, 0.6], 0.2))],
  paint: (q) => (q.tag === 'tooth' ? (q.d > 0 ? 0 : TUSK[3]) : q.ny > 0.6 && abs(q.x) < 2.6 ? (q.d > 0 ? 0 : 0x3a1412) : coat(q, -0.02)),
});
/** An ear: `burnt`, half of it. */
const ear = (side, half) => () => carveForm({
  K: 2.1, pivot: [V.ear[0] * side, V.ear[1], V.ear[2]], box: side > 0 ? [3, 17, 33, 48, 16, 27] : [-17, -3, 33, 48, 16, 27], blend: 0.4, core: COAT[1],
  shapes: [{ ...ell('ear', [side * 9.6, 40.4, 21], [3.1, 6.2, 1.3], { hard: true, rot: [0.16, 0, side * -0.62] }), ...(half ? { d: (x, y, z) => max(ell('ear', [side * 9.6, 40.4, 21], [3.1, 6.2, 1.3], { rot: [0.16, 0, side * -0.62] }).d(x, y, z), y - 42 - 1.1 * sin(x * 2.1)) } : {}) }, path('ear', [[side * 6, 35.6, 22.6], [side * 8, 38, 21.6]], 1.6, 1.3),
    ...(half ? [] : [0, 1, 2].map((i) => horn('hair', [side * (11 + i * 0.8), 43.6 + i, 20.6], [side * 0.5, 1, -0.3], 2.6, 0.5, [0, 0, -0.4])))],
  paint(q) {
    if (q.tag === 'hair') return bristle(q);
    if (q.d > 0) return 0;
    return q.nz > 0.35 && hypot((q.x * side - 9.6 - (q.y - 40) * 0.6) / 1.9, (q.y - 40) / 5) < 1 ? bare(q, -0.2) : half && q.y > 40 ? PITCH[1] : toneAt(COAT, lit(q, -0.06));
  },
});
const ring = () => carveForm({ K: 2.4, pivot: V.ring, box: [-5, 5, 6, 18, 47, 51.4], core: 0x4a2010, shapes: [hoop('ring', [0, 12.2, 49.2], 3.3, 0.85, 'z')], paint: solid((q) => copper(q, 0.16)) });

/* ------------------------------------------------------------ his legs, his tail, and what he carries ------------------------------------------------------------ */

const limb = (at, pts, r0, r1, more = [], K = 1.9) => () => {
  const all = [...pts, ...more.flatMap((s) => s.at || [])];
  const r = max(r0, r1) + 1.2;
  const span = (i) => [min(...all.map((p) => p[i])) - r, max(...all.map((p) => p[i])) + r];
  return carveForm({ K, pivot: V[at], box: [...span(0), ...span(1), ...span(2)], blend: 1, core: COAT[1], shapes: [path('hide', pts, r0, r1), ...more.map((s) => s.shape || s)], paint: (q) => (q.tag === 'hide' ? coat(q, -0.3 * clamp01((16 - q.y) / 8)) : trotter(q)) });
};
/** A cloven foot, and the two he does not stand on behind it. */
function trotter(q) {
  if (q.d > 0) return 0;
  return q.tag === 'hoof' ? toneAt(HOOF, lit(q, q.y < 0.9 ? -0.12 : 0.04 + (vnoise(1, q.y * 2, 1, 47) - 0.5) * 0.2)) : coat(q, -0.3);
}
const cloven = ([x, , z]) => [-1, 1].map((s) => ({ tag: 'hoof', hard: true, d: (px, py, pz) => { const [u, v] = [px - x - s * 1.55, pz - z]; const k = py / 4.2; return max(hypot(u / 1.45, (v - 1.3 + k * 1.2) / (3.3 - k)) - 1 + k * 0.16, -py, py - 4) * 1.2; } }));
const spurs = ([x, , z]) => [-1, 1].map((s) => path('hoof', [[x + s * 1.9, 4.6, z - 1.8], [x + s * 2.3, 2.6, z - 3]], 0.9, 0.5, { hard: true }));
const foot = (at) => limb(at, [[V[at][0], 5.4, V[at][2] - 0.3], [V[at][0], 3.2, V[at][2] + 0.6]], 2.3, 2.5, [...cloven(V[at]), ...spurs(V[at]), { at: [[V[at][0], 0, V[at][2] + 3], [V[at][0], 0, V[at][2] - 2.6]], shape: path('hide', [[V[at][0], 5, V[at][2]], [V[at][0], 3.6, V[at][2] + 0.4]], 2.4, 2.4) }], 2.1);

const plait = (pts, r0, r1, pivot, wick = 0.9) => () => {
  const r = max(r0, r1) + 1.4;
  const span = (i) => [min(...pts.map((p) => p[i])) - r, max(...pts.map((p) => p[i])) + r];
  return carveForm({
    K: 2.2, pivot, box: [...span(0), ...span(1), ...span(2)], blend: 0.2, core: BRISTLE[0],
    // Three strands over and under, and one of the three is not his.
    shapes: [0, 1, 2].map((i) => ({ tag: i === 1 ? 'wick' : 'hair', hard: true, d(x, y, z) { const u = clamp01((pts[0][1] - y) / (pts[0][1] - pts[1][1])); const a = y * 0.95 + i * (PI * 2) / 3; const cz = pts[0][2] + (pts[1][2] - pts[0][2]) * u; const w = r0 + (r1 - r0) * u; return max(hypot(x - sin(a) * w * 0.62, z - cz - sin(a * 2) * w * 0.3) - w * (i === 1 ? wick : 0.84), y - pts[0][1] - 0.6, pts[1][1] - 0.5 - y); } })),
    paint: solid((q) => (q.tag === 'wick' ? (((q.y * 1.3 + q.x) % 2 + 2) % 2 < 0.6 ? SCARLET[3] : toneAt(CORD, lit(q, 0.16))) : toneAt(BRISTLE, lit(q, 0)))),
  });
};
/** What is left of the wick below the hair, and the end of it: that is lit. */
const wick = () => carveForm({
  K: 2.4, pivot: V.wick, box: [-3, 3, 4.6, 15, -35.6, -29.6], blend: 0.2, core: CORD[1],
  shapes: [lathe('tie', [0, 14.4, -32.6], [[0, 1.5], [1.5, 1.5]], 'y'), path('wick', [[0, 14, -32.6], [0.2, 10.4, -32.8], [-0.2, 7.6, -32.2]], 1, 0.9, { hard: true }), ell('end', [-0.2, 6.9, -32.2], [1.35, 1.2, 1.35], { hard: true })],
  paint: solid((q) => (q.tag === 'tie' ? copper(q, 0.1) : q.tag === 'end' ? ember(q.y < 6.8 ? 3 : 2) : q.y < 9 ? PITCH[1] : cord(q, q.y, 0.1))),
});
/** A keg of the squibworks' own powder, on its side about its own middle: staves, four hoops, a bung, a red band, and a fuse in the end of it. */
const [KR, KL] = V.keg;
const belly = (z) => KR * (1 - 0.2 * (z / KL) ** 2);
const keg = () => carveForm({
  K: 1.9, box: [-7, 7, -7, 7, -KL - 1, KL + 4], core: 0x42301f,
  shapes: [
    { tag: 'keg', hard: true, d: (x, y, z) => { const r = hypot(x, y); return max(r - belly(z), abs(z) - KL + (r < belly(z) - 1 ? 0.9 : 0)); } },
    ...[-5.4, -2.5, 2.5, 5.4].map((c) => ({ tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - belly(z)) - 0.45, abs(z - c) - 0.62) })),
    ell('bung', [0, KR, 0], [1.1, 0.8, 1.1], { hard: true }), path('fuse', [[1.4, 1.6, KL - 1], [1.8, 2.2, KL + 1.4], [1, 3.4, KL + 2.6]], 0.55, 0.5, { hard: true }),
  ],
  paint: solid((q) => {
    const { x, y, z, tag } = q;
    if (tag === 'band') return hypot((atan2(y, x) * 5) % 4 - 2, z - Math.round(z / 2.7) * 2.7) < 0.5 ? iron(q, 0.3) : iron(q, 0.06);
    if (tag === 'bung') return wood(q, x, z, 0.1);
    if (tag === 'fuse') return z > KL + 2.2 ? PITCH[1] : cord(q, z, 0.14);
    const a = (atan2(y, x) / (PI * 2)) * 15;
    if (abs(q.nz) > 0.7) {
      // On the end of it, what the squibworks puts on everything: a red star.
      const [r, w] = [hypot(x, y), atan2(y, x)];
      return r < 2.1 + 0.9 * sin(w * 5 + 1.5) ? SCARLET[3] : abs(x / 1.5 - Math.round(x / 1.5)) < 0.16 ? 0x24160c : wood(q, x, y, -0.06);
    }
    if (abs(z) < 1.5) return singed(q, toneAt(SCARLET, lit(q, 0.04)), 0.16);
    return abs(a - Math.round(a)) < 0.12 ? 0x24160c : wood(q, a, z, 0.02);
  }),
});

let made = null;
export const kegtuskForm = () => (made ||= joinForms([], KEGTUSK_U, [
  ['body', body], ['rump', rump], ['neck', neck], ['head', head], ['lid', lid], ['jaw', jaw], ['earL', ear(1, true)], ['earR', ear(-1, false)], ['ring', ring],
  ['armL', limb('arm', [[8.6, 26, 9], [9.4, 20, 9.6], [9.8, 13.6, 10.4]], 4.6, 3.2), { twin: 'armR' }], ['foreL', limb('fore', [[9.8, 13.8, 10.4], [9.8, 5, 9.4]], 3.1, 2.3), { twin: 'foreR' }], ['hoofL', foot('hoof'), { twin: 'hoofR' }],
  ['thighL', limb('thigh', [[7.6, 26, -17], [9.4, 20.6, -14.6], [9.8, 17.4, -12.8]], 5.4, 3.6), { twin: 'thighR' }], ['shankL', limb('shank', [[9.8, 17.6, -12.8], [9.5, 13, -17.6], [9.4, 10.2, -20.2]], 3.4, 2.1), { twin: 'shankR' }],
  ['hockL', limb('hock', [[9.4, 10.6, -20.6], [9.4, 5, -19]], 2.2, 2.1), { twin: 'hockR' }], ['toesL', foot('toes'), { twin: 'toesR' }],
  ['tailA', plait([V.tail[0], V.tail[1]], 1.9, 1.8, V.tail[0], 0.7)], ['tailB', plait([V.tail[1], V.tail[2]], 1.8, 1.6, V.tail[1], 0.8)], ['tailC', plait([V.tail[2], V.wick], 1.6, 1.3, V.tail[2])], ['wick', wick], ['keg', keg],
]));
