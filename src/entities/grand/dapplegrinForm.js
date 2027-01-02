import { both, carveForm, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BRASS, BULB, CANVAS, CREAM, DAPPLE, ENAMEL, GILT, LEAF, NIGHT, ROSE, SCARLET, SILK, TEAK, brass, bulb, bulbC, dapple, enamel, gilt, lives, striped, wool } from './gildPaint.js';

/**
 * Dapplegrin, the Runaway, carved in pieces, from where they stand on the floor: a carousel horse as big as the end of a house, limewood and dapple grey, with the paint
 * cracked all over him like an old plate. His mane and his tail are gold leaf. There is a garland of roses on him and a bulb in the middle of every one; a red
 * saddlecloth, and a gilt saddle nobody has sat in; a rank of organ pipes behind that; and the barley-sugar pole, which goes in at the saddle and out at the
 * girth, with the top of the roundabout still on the end of it. (How he goes about it: src/entities/grand/dapplegrin.js.)
 *
 * With him are the little ones that go round with him (`pony`), and what comes off him (`splinter`).
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
export const HORSE_U = 0.05;
const U = HORSE_U;
const H = { hard: true };
export const HORSE = {
  body: [0, 32, -1], rump: [0, 33, -7], neck: [0, 36, 9], head: [0, 51.5, 18], jaw: [0, 47.6, 20], ear: [2, 54.4, 16.8], eye: [2.9, 50.4, 22.4],
  arm: [5, 29, 8.5], fore: [5.2, 16.6, 8.4], hoof: [5.2, 4.6, 7.4], thigh: [4.6, 31, -10], shank: [5.6, 22.4, -6.8], hock: [5.4, 13, -13.6], toes: [5.4, 4.6, -12.2],
  tail: [[0, 37.4, -15.6], [0, 30, -20.6], [0, 20.4, -22.4]], tailEnd: [0, 11.6, -21.4],
  /** The pole: how high the roof of it is, and when it has come down. */
  pole: { roof: 68, shut: 41, r: 1.35 }, mouth: [0, 44.4, 32],
  /** The pipes, by where the mouth of each is. */
  pipes: [0, 1, 2, 3].map((i) => [1.7 + 1.9 * i, 54.4 - 2.9 * i, -12.4 - 0.5 * i]),
};
const V = HORSE;

const BARREL = loft('hide', 'z', [[-13, 0, 32, 6.2, 6, 5.4], [-7, 0, 32.2, 7, 6.6, 6.8], [0, 0, 31.6, 7.4, 6.8, 7.8], [7, 0, 32, 7.2, 7, 7.8], [12, 0, 33, 5.8, 6, 6.4], [15, 0, 34, 3.2, 3.6, 3.6]]);
/** How far out the side of him is at (y, z), `off` proud of it. */
function flank(y, z, off = 0) { let x = 12; for (let i = 0; i < 120 && BARREL.d(x, y, z) > off; i++) x -= 0.1; return x; }
/** And how far before him his chest is. */
function breast(x, y, off = 0) { let z = 20; for (let i = 0; i < 160 && BARREL.d(x, y, z) > off; i++) z -= 0.1; return z; }

/** A rose of carved wood at `p`, looking along `n`, and the bulb in the heart of it. */
function bloom(p, n, r, on) {
  const l = hypot(...n) || 1;
  const w = n.map((v) => v / l);
  const a = abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const s = cross(a, w); const sl = hypot(...s); const e = s.map((v) => v / sl); const f = cross(w, e);
  const at = (i, j, k) => p.map((v, c) => v + e[c] * i + f[c] * j + w[c] * k);
  return [
    ...Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * TAU; return ell('rose', at(sin(t) * r * 0.7, cos(t) * r * 0.7, 0), [r * 0.55, r * 0.55, r * 0.55], H); }),
    ...Array.from({ length: 3 }, (_, i) => { const t = (i / 3) * TAU + 0.4; return ell('leaf', at(sin(t) * r * 1.35, cos(t) * r * 1.35, -0.3 * r), [r * 0.42, r * 0.42, r * 0.42], H); }),
    bulb(at(0, 0, 0.5 * r), r * 0.5, on),
  ];
}
/** A scroll of gilt along the side of him: out from (y, z), `s` as big, and it curls up on itself. */
const curl = (y, z, s, way, off = 0.4) => both((side) => path('gilt', Array.from({ length: 13 }, (_, i) => { const t = i / 12; const a = t * TAU * 1.35; const R = s * (1 - 0.78 * t); const [v, w] = [y + s - cos(a) * R, z + way * sin(a) * R]; return [side * flank(v, w, off), v, w]; }), 0.62, 0.4, H));
const roseC = (q) => toneAt(ROSE, lit(q, 0.02, { base: 0.5, top: 0.26, fold: 0.5 }));
const leafC = (q) => toneAt(LEAF, lit(q, 0.04, { base: 0.5, top: 0.26 }));
/** What is on all of him: roses and their leaves, straps, gilt and bulbs. */
function dressing(q) {
  const { tag } = q;
  if (tag === 'rose') return roseC(q);
  if (tag === 'leaf') return leafC(q);
  if (tag === 'bulb' || tag === 'dead') return bulbC(q);
  if (tag === 'gilt' || tag === 'mane') return gilt(q, tag === 'mane' ? 0.1 * sin((q.along ?? 0) * 9 + q.z * 0.9 + q.y * 0.7) : 0.04);
  if (tag === 'strap') return wool(SCARLET, q, 0.06);
  if (tag === 'stud') return brass(q, 0.1);
  return null;
}
const wood = (q, more = 0, o = {}) => dapple(q, more, { k: 1.1, ...o });

/* ------------------------------ his body ------------------------------ */

const clothLow = (z) => 24.6 + 1.1 * abs(sin((z + 1) * 0.72));
const CLOTH = { tag: 'cloth', hard: true, d: (x, y, z) => max(abs(BARREL.d(x, y, z) - 0.62) - 0.44, abs(z + 0.6) - 6.4, clothLow(z) - y) };
const GIRTH = { tag: 'strap', hard: true, d: (x, y, z) => max(abs(BARREL.d(x, y, z) - 0.5) - 0.34, abs(z - 7.6) - 0.85) };
/** The garland goes from his withers down round his chest. */
const swag = (t) => { const a = t * 1.28; const x = 7 * sin(a); const y = 29.4 + 7 * (1 - cos(a)) + 2.2 * abs(t) ** 3; return [x, y, breast(x, y, 0.5)]; };
const body = () => ({
  K: 2, box: [-10.6, 10.6, 23, 56, -16, 18], pivot: V.body, blend: 1.2, core: TEAK[1],
  shapes: [
    BARREL, ell('hide', [0, 30.6, 11], [5.6, 6, 5]), ...both((s) => ell('hide', [s * 4.4, 31, 8], [3.6, 7, 4.8])), ell('hide', [0, 38, 5.4], [2.8, 2.6, 5]), CLOTH, GIRTH,
    // The saddle: a seat, the scrolls at the two ends of it, and a collar where the pole goes in.
    slab('seat', [0, 39.4, -0.8], [3.6, 0.9, 4.4], 0.8, H), path('gilt', [[-4, 39.6, -5.6], [-2.6, 42.4, -6.4], [0, 43.4, -6.6], [2.6, 42.4, -6.4], [4, 39.6, -5.6]], 0.8, 0.8, H), path('gilt', [[0, 39.4, 3.8], [0, 42, 4.6], [0, 43, 3.6], [0, 42.2, 3]], 0.85, 0.55, H),
    hoop('gilt', [0, 40.4, -1], 1.9, 0.5, 'y', H), hoop('gilt', [0, 23.9, -1], 2.2, 0.55, 'y', H),
    // Stirrups, and a little looking-glass on either side of the cloth.
    ...both((s) => path('strap', [[s * 5.6, 38, 1.4], [s * flank(33, 1.8, 1.1), 33, 1.8], [s * flank(29, 2, 1.1), 29, 2]], 0.5, 0.5, H)), ...both((s) => hoop('gilt', [s * (flank(28, 2, 1) + 0.2), 27.2, 2], 1.3, 0.36, 'x', H)),
    ...both((s) => ell('glass', [s * flank(31.4, -3.2, 1), 31.4, -3.2], [0.4, 2.1, 1.7], H)), ...both((s) => hoop('gilt', [s * (flank(31.4, -3.2, 1) + 0.05), 31.4, -3.2], 1.95, 0.42, 'x', H)),
    // The pipes of the organ that is in him, a rank to each side; and the rail of them.
    ...V.pipes.flatMap(([x, y, z], i) => both((s) => path('pipe', [[s * (1.5 + 1.5 * i), 37.6 - 0.9 * i, -9], [s * x, y, z]], 0.8, 0.98, H))), ...both((s) => path('gilt', [[s * 0.6, 43.4, -10.1], [s * 5, 42.2, -10.5], [s * 7, 40.2, -10.6]], 0.62, 0.5, H)),
    path('leaf', Array.from({ length: 11 }, (_, i) => swag(i / 5 - 1)), 0.8, 0.8, H), ...[-0.94, -0.48, 0, 0.48, 0.94].flatMap((t, i) => { const p = swag(t); return bloom(p, [p[0] * 1.3, 1.5, p[2] - 4], i === 2 ? 2.5 : 1.95, i !== 1); }),
    ...curl(33.4, 9.6, 1.7, -1), ...curl(30.6, -9.8, 1.5, 1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (hypot(x, z + 1) < 1.5 && y < 41.4) return 0;
    const on = dressing(q);
    if (on != null) return on;
    if (tag === 'cloth') {
      const edge = min(y - clothLow(z), 6.4 - abs(z + 0.6));
      if (edge < 1.3) return sin(z * 7) > -0.1 || edge > 0.9 ? gilt(q, 0.02) : TEAK[1];
      return abs(edge - 2.2) < 0.26 ? gilt(q) : wool(SCARLET, q, -0.02);
    }
    if (tag === 'seat') return wool(SCARLET, q, 0.16);
    if (tag === 'glass') return q.ny > 0.1 || vnoise(y, z, 1, 921) > 0.6 ? ENAMEL[4] : NIGHT[4];
    if (tag === 'pipe') {
      const a = (y - 40) / 14;
      const top = V.pipes[min(3, max(0, Math.round((abs(x) - 1.7) / 1.9)))][1];
      if (y > top - 0.3) return BRASS[0];
      // The lip it speaks by.
      return abs(y - (42.6 - 0.34 * abs(x))) < 0.7 && q.nz < -0.1 ? BRASS[0] : brass(q, 0.06 + 0.05 * a);
    }
    return wood(q);
  },
});
const rump = () => ({
  K: 2, box: [-10, 10, 23.4, 42, -19, -2.6], pivot: V.rump, blend: 1.3, core: TEAK[1],
  shapes: [
    ell('hide', [0, 33.8, -9.4], [6.4, 5.8, 7.4]), ...both((s) => ell('hide', [s * 4, 31.6, -10], [4.4, 7.2, 6])), ell('hide', [0, 36.6, -13.6], [2.8, 2.6, 3]),
    // The crupper, and a rose to each side of it.
    path('strap', [[0, 40, -4.6], [0, 39.9, -9], [0, 38.6, -14]], 0.72, 0.72, H), ...both((s) => path('strap', [[0, 39.8, -8.6], [s * 5, 37.6, -9], [s * 8, 33, -9.2], [s * 8.2, 28.6, -8.6]], 0.64, 0.6, H)), ...both((s) => bloom([s * 7.9, 34.6, -9.2], [s, 0.3, -0.1], 1.9, s > 0)).flat(),
  ],
  paint: (q) => (q.d > 0 ? 0 : dressing(q) ?? wood(q)),
});

/* ------------------------------ his neck, and his head ------------------------------ */

const NECK = loft('hide', 'y', [[31, 0, 8.6, 5, 6.6, 6.6], [37, 0, 10.8, 4.3, 5.8, 6], [43, 0, 13.6, 3.5, 4.5, 5.2], [49, 0, 16.4, 2.9, 3.6, 4.4], [53.4, 0, 17.6, 2.4, 2.8, 3.4]]);
const crest = (t) => [35 + 19 * t, 4 + 9.6 * t + 1.2 * sin(t * 3)];
const neck = () => ({
  K: 2, box: [-7.4, 7.4, 30, 61, -8, 23], pivot: V.neck, blend: 1, core: TEAK[1],
  shapes: [
    NECK, { tag: 'strap', hard: true, d: (x, y, z) => max(abs(NECK.d(x, y, z) - 0.4) - 0.36, abs(y - 37.4 + 0.5 * (z - 11)) - 0.8) },
    // Gold leaf, and all of it going the one way: he was carved at a gallop.
    ...Array.from({ length: 9 }, (_, i) => { const t = i / 8; const [y, z] = crest(t); const s = i % 2 ? 1 : -1; const l = 7.4 + 3 * vnoise(i * 1.9, 3, 1, 923); return [
      path('mane', [[0, y - 0.6, z + 1.2], [s * 0.7, y + 1.8, z - l * 0.34], [s * 1.5, y + 1.2, z - l * 0.72], [s * 1, y + 2.6, z - l]], 1.95, 0.34, H),
      ...both((e) => path('mane', [[e * 0.9, y - 0.4, z + 1.6], [e * (3.1 - t), y - 1.2, z - l * 0.16], [e * (3.9 - t), y - 3.4, z - l * 0.4], [e * (3.5 - t), y - 3.2, z - l * 0.76]], 1.75, 0.34, H)),
    ]; }).flat(),
    ...both((s) => bloom([s * 4.2, 38, 12.4], [s, 0.2, 0.5], 1.6, s < 0)).flat(),
  ],
  paint: (q) => (q.d > 0 ? 0 : dressing(q) ?? wood(q)),
});
const SKULL = loft('hide', 'z', [[14.6, 0, 50.6, 2, 2.6, 3], [18, 0, 50.9, 3.1, 3.3, 4.2], [22, 0, 50, 3, 2.9, 3.6], [26, 0, 48, 2.3, 2.2, 2.3], [30, 0, 46.2, 2.1, 1.9, 1.9], [32.6, 0, 45.6, 1.5, 1.4, 1.5]]);
const band = (z, y, slope, w = 0.7) => ({ tag: 'strap', hard: true, d: (a, b, c) => max(abs(SKULL.d(a, b, c) - 0.34) - 0.34, abs((c - z) + slope * (b - y)) - w) });
const head = () => ({
  K: 2.4, box: [-5.4, 5.4, 41.6, 61, 9, 34.6], pivot: V.head, blend: 0.8, core: TEAK[1],
  shapes: [
    SKULL, ...both((s) => ell('hide', [s * 1.9, 48.8, 19.6], [1.7, 3.2, 3.2])), ...both((s) => ell('hide', [s * 1.4, 46.4, 31.4], [1, 1.2, 1.3])), ...both((s) => path('hide', [[s * 2.5, 52.3, 20.2], [s * 3.2, 52.7, 22.2], [s * 2.5, 51.4, 24.6]], 0.75, 0.5)),
    // (His lip is up off them.)
    ...both((s) => path('lip', [[s * 1.9, 44.5, 26], [s * 1.95, 44.6, 29.4], [s * 1, 44.7, 32.4]], 0.55, 0.5)), ...both((s) => path('gum', [[s * 1.4, 44.1, 26], [s * 1.4, 44.1, 30], [s * 0.3, 44.1, 32]], 0.7, 0.66, H)),
    { tag: 'teeth', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.7, max(0, z - 29.6) / 2.6) - 0.92) * 1.7 - 0.5, abs(y - 43.1) - 0.95, 25.4 - z) },
    band(27, 47, -0.3), band(19.4, 50, 0.35), { tag: 'strap', hard: true, d: (x, y, z) => max(abs(SKULL.d(x, y, z) - 0.34) - 0.34, abs(y - 47.6 + 0.42 * (z - 27)) - 0.6, abs(z - 23.4) - 3.9) }, path('strap', [[-3, 53.2, 19.8], [0, 54, 21.2], [3, 53.2, 19.8]], 0.55, 0.55, H),
    ...both((s) => ell('stud', [s * 2.6, 47.6, 27], [0.9, 0.9, 0.9], H)), ...both((s) => hoop('stud', [s * 2.5, 44.6, 27], 1.15, 0.32, 'x', H)), ...both((s) => bloom([s * 3.3, 53.2, 19], [s, 0.5, 0.1], 1.25, s > 0)).flat(),
    hoop('stud', [0, 53.4, 22.2], 1.05, 0.42, 'z', H), ell('gem', [0, 53.4, 22.4], [0.95, 1.05, 0.8], H),
    // His forelock has come down between his eyes.
    ...[[-1, 3], [0.2, 4.4], [1.2, 2.6]].map(([x, l]) => path('mane', [[x * 0.6, 54.6, 16.4], [x, 56.6, 18.6], [x * 1.4, 55.6, 20.8], [x * 1.9, 53.6 - 0.2 * l, 22.4 + 0.3 * l]], 1, 0.3, H)),
    ...[-1, 0, 1].map((x) => path('mane', [[x * 0.7, 54, 15.6], [x * 1.6, 57.4, 14.4], [x * 2.2, 57.8, 11.4 - abs(x)]], 1.2, 0.3, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return (q.ny > 0.2 ? 0xffb0d4 : 0xff4a9a) | GLOW;
    if (tag === 'teeth') return abs(((z > 30.6 ? x + 9 : z) % 1.1) - 0.55) > 0.4 ? TEAK[2] : toneAt(CREAM, 0.72 + 0.1 * vnoise(x, y, z, 925));
    if (tag === 'gum' || tag === 'lip') return tag === 'lip' && q.ny > 0.1 ? SILK[2] : toneAt(ROSE, lit(q, 0, { base: 0.4 }));
    const on = dressing(q);
    if (on != null) return on;
    if (hypot(abs(x) - 1.9, y - 46.7, z - 32.2) < 0.85) return SCARLET[1];
    // Round the eye it is red, and it was not painted so.
    const e = hypot((y - V.eye[1]) * 1.05, z - V.eye[2]);
    if (abs(x) > 1.8 && e < 2.5) return e < 1.9 ? SILK[1] : SCARLET[2];
    if (z > 28.6) return toneAt(DAPPLE, lit(q, -0.3, { base: 0.42 }));
    return wood(q, 0.04, { k: 0.8 });
  },
});
const jaw = () => ({
  K: 2.4, box: [-3.4, 3.4, 38.6, 48.6, 17, 33], pivot: V.jaw, blend: 0.7, core: TEAK[1],
  shapes: [
    path('hide', [[0, 46, 19.4], [0, 42.8, 24.6], [0, 40.8, 30.4]], 1.9, 1.25), ell('hide', [0, 40.4, 30.4], [1.5, 1.2, 1.5]), ell('tongue', [0, 42.6, 28.4], [0.9, 0.55, 3], H),
    { tag: 'teeth', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.4, max(0, z - 29) / 2.3) - 0.9) * 1.4 - 0.42, abs(y - 42.3 + 0.1 * (z - 29)) - 0.85, 25.4 - z) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tongue' ? toneAt(ROSE, lit(q, 0.1)) : q.tag === 'teeth' ? (abs(((q.z > 29.6 ? q.x + 9 : q.z) % 1) - 0.5) > 0.38 ? TEAK[2] : toneAt(CREAM, 0.68)) : q.z > 27 ? toneAt(DAPPLE, lit(q, -0.3, { base: 0.42 })) : wood(q, -0.04, { k: 0.8 })),
});
const ear = (s) => () => ({
  K: 2.6, box: [-0.2 - 2.4, 2.6, -1, 5.6, -4.4, 1.6], blend: 0.2, core: TEAK[1],
  shapes: [path('ear', [[0, -0.4, 0], [s * 0.4, 1.8, -0.9], [s * 0.3, 4.4, -2.9]], 1.25, 0.3, H)],
  paint: (q) => (q.d > 0 ? 0 : q.x * s > 0.5 + 0.06 * q.y && q.nx * s > 0.5 ? toneAt(ROSE, 0.12) : wood(q, 0.04, { k: 0.6 })),
});
/** Each of them rolls, and not the way the other does. */
const eye = (s) => () => ({
  K: 3.4, box: [-1.7, 1.7, -1.7, 1.7, -1.7, 1.7], blend: 0.1, core: ENAMEL[2],
  shapes: [ell('eye', [0, 0, 0], [1.45, 1.45, 1.45], H)],
  paint(q) {
    if (q.d > 0) return 0;
    const r = Math.acos(max(-1, min(1, q.nx * s * 0.86 + q.nz * 0.5)));
    if (r < 0.24) return SILK[0];
    if (r < 0.56) return (r < 0.4 ? 0x9af4e4 : 0x3ad8c8) | GLOW;
    return r < 0.64 ? SILK[1] : vnoise(q.x * 3, q.y * 3, q.z * 3, 927) > 0.74 ? SCARLET[4] : enamel(q, 0.08);
  },
});

/* ------------------------------ his legs ------------------------------ */

const bandage = (p, r) => hoop('gilt', p, r, 0.42, 'y', H);
const arm = (s) => () => ({
  K: 2, box: [0.2 * s + Math.min(0, s) * 10, 0.2 * s + Math.max(0, s) * 10, 14, 34, 3, 14], pivot: [s * V.arm[0], V.arm[1], V.arm[2]], blend: 1, core: TEAK[1],
  shapes: [path('hide', [[s * 4.8, 31, 8.8], [s * 5.3, 25, 9], [s * 5.2, 17, 8.4]], 3.3, 1.7), ell('hide', [s * 5.6, 27, 9], [2.3, 4, 3.2]), ell('hide', [s * 5.2, 16.6, 8.6], [1.95, 2, 2.1])],
  paint: (q) => (q.d > 0 ? 0 : wood(q)),
});
const fore = (s) => () => ({
  K: 2, box: [s * 5.2 - 3, s * 5.2 + 3, 3.4, 19, 4, 12], pivot: [s * V.fore[0], V.fore[1], V.fore[2]], blend: 0.8, core: TEAK[1],
  shapes: [path('hide', [[s * 5.2, 17, 8.6], [s * 5.2, 12, 8.3], [s * 5.2, 5.4, 7.4]], 1.75, 1.35), ell('hide', [s * 5.2, 5.6, 7.3], [1.75, 1.5, 1.8]), bandage([s * 5.2, 13.6, 8.4], 1.75), bandage([s * 5.2, 9.4, 8], 1.6)],
  paint: (q) => (q.d > 0 ? 0 : dressing(q) ?? wood(q, -0.02 * (17 - q.y), { k: 0.8 })),
});
/** A hoof, gilt, and a curl of painted feather all round over it: about its own joint. */
const hoofOf = (s, [, hy], ahead = 0.4) => () => ({
  K: 2.1, box: [-4, 4, -hy - 0.2, 2.4, -4.6, 4.8], blend: 0.3, core: TEAK[1],
  shapes: [
    lathe('hoof', [0, -0.6, ahead], [[0, 1.9], [1.2, 2.1], [hy - 1, 2.75], [hy - 0.6, 2.75]]), ell('hide', [0, 0.2, 0], [1.6, 1.7, 1.7]),
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + 0.2; const [x, z] = [sin(a), cos(a)]; return path('feather', [[x * 1.5, 1.2, z * 1.5], [x * 2.5, -0.6, z * 2.5 + 0.2], [x * 2.9, -1.9, z * 2.8], [x * 3.5, -1.5, z * 3.3]], 0.85, 0.3, H); }),
  ],
  paint: (q) => (q.d > 0 || q.y < -hy ? 0 : q.tag === 'hoof' ? gilt(q, -0.02) : q.tag === 'feather' ? (q.y < -1.4 ? gilt(q, 0.06) : toneAt(CREAM, lit(q, -0.06 + 0.14 * sin(atan2(q.x, q.z) * 9), { base: 0.46 }))) : wood(q, 0, { k: 0.7 })),
});
const thigh = (s) => () => ({
  K: 2, box: [s * 5 - 4.8, s * 5 + 4.8, 19, 38, -17, -1], pivot: [s * V.thigh[0], V.thigh[1], V.thigh[2]], blend: 1, core: TEAK[1],
  shapes: [path('hide', [[s * 4.4, 32.4, -10.4], [s * 5.6, 27, -8.6], [s * 5.7, 22.4, -7]], 4.4, 2.2), ell('hide', [s * 5.6, 22.6, -6.6], [2.2, 2.3, 2.3])],
  paint: (q) => (q.d > 0 ? 0 : wood(q)),
});
const shank = (s) => () => ({
  K: 2, box: [s * 5.5 - 3.6, s * 5.5 + 3.6, 11, 25, -17, -3], pivot: [s * V.shank[0], V.shank[1], V.shank[2]], blend: 1, core: TEAK[1],
  shapes: [path('hide', [[s * 5.6, 22.6, -6.9], [s * 5.6, 18, -10], [s * 5.4, 13.4, -13.4]], 2.5, 1.35)],
  paint: (q) => (q.d > 0 ? 0 : wood(q, -0.04, { k: 0.9 })),
});
const hock = (s) => () => ({
  K: 2, box: [s * 5.4 - 3, s * 5.4 + 3, 3.4, 16.4, -17, -9], pivot: [s * V.hock[0], V.hock[1], V.hock[2]], blend: 0.8, core: TEAK[1],
  shapes: [path('hide', [[s * 5.4, 14.6, -14.2], [s * 5.4, 11, -13.4], [s * 5.4, 5.4, -12.2]], 1.55, 1.35), ell('hide', [s * 5.4, 13.2, -13.6], [1.6, 1.9, 1.9]), ell('hide', [s * 5.4, 5.6, -12.2], [1.75, 1.5, 1.8]), bandage([s * 5.4, 9.2, -13], 1.65)],
  paint: (q) => (q.d > 0 ? 0 : dressing(q) ?? wood(q, -0.1, { k: 0.8 })),
});

/* ------------------------------ his tail ------------------------------ */

const strands = (a, b, n, r0, r1, wide) => Array.from({ length: n }, (_, i) => { const u = (i / (n - 1)) * 2 - 1; const mid = a.map((v, c) => (v + b[c]) / 2); return path('mane', [[a[0] + u * wide * 0.5, a[1], a[2]], [mid[0] + u * wide, mid[1] + 0.6 * abs(u), mid[2] - 1.2 + 1.2 * cos(i * 2.3)], [b[0] + u * wide * 0.8, b[1] + 1.4 * sin(i * 3.1), b[2] + 0.8 * cos(i * 1.7)]], r0, r1, H); });
const tail = (i) => () => {
  const a = V.tail[i]; const b = i < 2 ? V.tail[i + 1] : V.tailEnd;
  return {
    K: 2, box: [-4.4, 4.4, min(a[1], b[1]) - 3, a[1] + 2.6, min(a[2], b[2]) - 4, max(a[2], b[2]) + 3], pivot: a, blend: 0.2, core: GILT[0],
    shapes: i ? strands(a, b, 5, 1.55, i === 2 ? 0.34 : 1.2, 2) : [ell('strap', [0, 37, -16.2], [1.9, 1.6, 1.6], H), ...strands([0, 37, -16.6], b, 4, 1.4, 1.5, 1.5)],
    paint: (q) => (q.d > 0 ? 0 : dressing(q)),
  };
};

/* ------------------------------ the pole, and the top of the roundabout ------------------------------ */

const P = V.pole;
const pole = () => ({
  K: 2.1, box: [-2.9, 2.9, 2.9, P.roof + 1, -2.9, 2.9], blend: 0.1, core: BRASS[0],
  shapes: [
    { tag: 'pole', hard: true, d: (x, y, z) => max((hypot(x, z) - P.r - 0.42 * sin(atan2(x, z) * 2 + y * 0.72)) * 0.8, 3.4 - y, y - P.roof) },
    hoop('gilt', [0, 4, 0], 1.7, 0.5, 'y', H), hoop('gilt', [0, 58, 0], 1.7, 0.5, 'y', H), ell('gilt', [0, P.roof - 4, 0], [2.3, 1.5, 2.3], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gilt' ? gilt(q, 0.04) : brass(q, 0.02 + 0.3 * sin(atan2(q.x, q.z) * 2 + q.y * 0.72))),
});
/** And the rod that is inside that, with the ball on the foot of it: it draws out as he goes up. */
const rod = () => ({
  K: 2.1, box: [-2.9, 2.9, -0.1, 30, -2.9, 2.9], blend: 0.1, core: BRASS[0],
  shapes: [{ tag: 'pole', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.95, 1 - y, y - 29) }, ell('gilt', [0, 1.9, 0], [2.3, 1.9, 2.3], H)],
  paint: (q) => (q.d > 0 || q.y < 0.05 ? 0 : q.tag === 'gilt' ? gilt(q, 0.04) : brass(q, 0.1)),
});
/** How wide the roof is, and the lights along the edge of it. */
export const ROOF = { r: 13, lights: 12 };
const SCALLOP = (a) => abs(sin((a * ROOF.lights) / 2));
const edgeAt = (i) => { const a = ((i + 0.5) / ROOF.lights) * TAU; return [sin(a) * ROOF.r, -2.6, cos(a) * ROOF.r]; };
const roof = () => ({
  K: 1.7, box: [-14.4, 14.4, -4.8, 13, -14.4, 14.4], blend: 0.1, core: TEAK[1],
  shapes: [
    lathe('cloth', [0, 7.4, 0], [[0, 1.4], [1.4, 3], [4, 8], [6.2, 11.6], [7.6, ROOF.r]], 'y', { wall: 0.8 }),
    { tag: 'vale', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(hypot(x, z) - ROOF.r + 0.1) - 0.5, y - 0.5, -2.1 - 1.7 * SCALLOP(a) - y); } }, hoop('gilt', [0, 0.3, 0], ROOF.r, 0.66, 'y', H), hoop('gilt', [0, 6.9, 0], 2, 0.6, 'y', H),
    // The ribs of it, and the leaf of gold on the top.
    ...Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * TAU; return path('gilt', [[sin(a) * 2, 6, cos(a) * 2], [sin(a) * 8, 2.6, cos(a) * 8], [sin(a) * ROOF.r, 0, cos(a) * ROOF.r]], 0.5, 0.5, H); }),
    ell('gilt', [0, 8, 0], [1.7, 1.5, 1.7], H), { tag: 'gilt', hard: true, d: (x, y, z) => max((abs(x) + abs(y - 10.6) * 0.55 - 1.5) * 0.8, abs(z) - 0.5) },
    { tag: 'flag', hard: true, d: (x, y, z) => max(abs(z - 0.5 * sin(x * 0.9)) - 0.36, x - 7.4, 0.3 - x, abs(y - 10.6) - 1.5 + 0.18 * x) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    if (tag === 'gilt') return gilt(q, 0.02);
    if (tag === 'flag') return wool(x % 3 < 1.5 ? SCARLET : CANVAS, q, 0.06);
    if (tag === 'vale') return y < -1.5 - 1.7 * SCALLOP(a) ? gilt(q) : (floor(((a + PI) / TAU) * ROOF.lights) & 1) === 0 ? wool(SCARLET, q, 0) : wool(CANVAS, q, -0.06);
    return q.ny < -0.3 ? NIGHT[1] : striped(q, ((a + PI) / TAU) * ROOF.lights, 1, SCARLET, CANVAS, -0.12);
  },
});
const lights = (n) => () => ({
  K: 2, box: [-15, 15, -4.4, -0.8, -15, 15], blend: 0.1, core: BULB.mid | GLOW,
  shapes: Array.from({ length: ROOF.lights }, (_, i) => i).filter((i) => i % 3 === n).map((i) => bulb(edgeAt(i), 1.15, lives(i, 2))), paint: (q) => (q.d > 0 ? 0 : bulbC(q)),
});

/* ------------------------------ what goes round with him, and what comes off ------------------------------ */

/** One of the little ones, at full gallop on a pole of its own; from the floor up, `PONY.up` of its units to the middle of it. */
export const PONY = { up: 15, top: 34 };
const pony = () => ({
  K: 1.5, box: [-5, 5, 0, PONY.top + 1, -14, 15], blend: 0.9, core: TEAK[1],
  shapes: [
    loft('hide', 'z', [[-7, 0, 15.6, 2.6, 3, 2.6], [0, 0, 15, 3.1, 3, 3.3], [6, 0, 15.6, 2.8, 3.2, 3]]), path('hide', [[0, 16.6, 5.4], [0, 20.4, 8.4], [0, 22.6, 9.4]], 2.3, 1.4), path('hide', [[0, 22.8, 9], [0, 20.6, 13.4]], 1.5, 0.95),
    ...both((s) => path('hide', [[s * 1.9, 13.4, 5.6], [s * 2, 11.8, 9.6], [s * 2, 8.6, 9]], 1.3, 0.7)), ...both((s) => path('hide', [[s * 1.9, 14.4, -6], [s * 2.1, 11.6, -8.4], [s * 2, 8.8, -12]], 1.6, 0.7)), ...both((s) => ell('gilt', [s * 2, 8, 9], [0.95, 0.9, 1], H)), ...both((s) => ell('gilt', [s * 2, 8.4, -12.6], [0.95, 0.9, 1], H)),
    ...[0, 1, 2, 3].map((i) => path('mane', [[0, 24 - 1.8 * i, 8.4 - 1.3 * i], [0, 24.4 - 1.8 * i, 5.6 - 1.3 * i], [0, 23 - 1.8 * i, 3.6 - 1.3 * i]], 0.95, 0.3, H)), path('mane', [[0, 17, -7.4], [0, 16.4, -11], [0, 13, -13]], 1.1, 0.4, H),
    slab('cloth', [0, 16.4, -0.6], [3.4, 2, 2.6], 0.6, H), { tag: 'pole', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.62 - 0.2 * sin(atan2(x, z) * 2 + y), 0.4 - y, y - PONY.top) }, ell('gilt', [0, PONY.top - 0.8, 0], [1.2, 1.2, 1.2], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pole' ? brass(q, 0.1) : q.tag === 'cloth' ? (abs(q.z + 0.6) > 1.9 || q.y < 15 ? gilt(q) : wool(SCARLET, q, 0.06)) : dressing(q) ?? (hypot(abs(q.x) - 1, q.y - 22.8, q.z - 10.6) < 0.6 ? 0x3ad8c8 | GLOW : wood(q, 0.06, { k: 0.5, craze: 0 }))),
});
const splinter = () => ({
  K: 2, box: [-1.4, 1.4, -1.2, 1.2, -7.6, 7.6], blend: 0.1, core: TEAK[3],
  shapes: [path('chip', [[0, 0, -7], [0.3, 0.1, 0], [0, 0, 7]], 0.5, 0.2, H), path('chip', [[0.3, 0, -5], [0, 0, 2.4]], 1, 0.3, H)], paint: (q) => (q.d > 0 ? 0 : q.ny > 0.3 ? DAPPLE[4] : toneAt(CREAM, lit(q, -0.1))),
});

let form = null;
export function dapplegrinForm() {
  const pairOf = (id, make) => [[`${id}L`, () => carveForm(make(1)())], [`${id}R`, () => carveForm(make(-1)())]];
  return (form ||= joinForms([], U, [
    ['body', () => carveForm(body())], ['rump', () => carveForm(rump())], ['neck', () => carveForm(neck())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())], ...pairOf('ear', ear), ...pairOf('eye', eye),
    ...pairOf('arm', arm), ...pairOf('fore', fore), ...pairOf('thigh', thigh), ...pairOf('shank', shank), ...pairOf('hock', hock), ['hoof', () => carveForm(hoofOf(1, V.hoof)())],
    ...[0, 1, 2].map((i) => [`tail${i}`, () => carveForm(tail(i)())]), ['pole', () => carveForm(pole())], ['rod', () => carveForm(rod())], ['roof', () => carveForm(roof())], ...[0, 1, 2].map((n) => [`lights${n}`, () => carveForm(lights(n)())]), ['pony', () => carveForm(pony())], ['splinter', () => carveForm(splinter())],
  ]));
}
