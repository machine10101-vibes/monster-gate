import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Omm, the Unhatched, carved in pieces. It is the only one of Ysmera's that never came out: a grub the size of a boat, cream and rose and blind,
 * with its hinder half still in the egg that it was laid in and the end of the shell on its head. Round the egg is a silver ribbon, and the
 * bow on that is her own knot, the one for something that is meant for a child. It has been fed for two hundred years on whatever came down
 * the well; it would not give back the bucket.
 *
 * One unit is 0.05 m (the game makes it nearly three times as big); +z is the way it faces. The egg lies on its side, its narrow end foremost,
 * and is carved round its own middle. A roll of the grub is carved round its middle too, along +z; its head from the neck forward; an arm from
 * the shoulder forward, for its left side; the bucket stands on (0, 0, 0).
 */
const { abs, sin, cos, atan2, hypot, max, min, floor, PI } = Math;

const SHELL = [0x1c3038, 0x34565c, 0x4c787a, 0x679892, 0x88b4a8, 0xaccfbe];
const RIM = 0xe4e2cc;
const SPECK = [0x3a281e, 0x5a4030, 0x7a5c46];
const LINING = [0x5c2c3c, 0x84485a, 0xac6c78, 0xcc9498];
const SKIN = [0x5c1e2c, 0x8c3a44, 0xb85c56, 0xcf7e66, 0xda9e78, 0xe6be94, 0xf0d8b0];
const GUM = [0x4c0f1e, 0x7a2030, 0xa83c46, 0xcc6262];
const TOOTH = [0xa89a80, 0xd6ccb0, 0xf4efdc, 0xffffff];
const PLUM = [0x1a0c22, 0x2c1836, 0x46284c, 0x6c3e5e];
const CLAW = [0x1c1220, 0x34243a, 0x54405a, 0x7e6a84];
const SILVER = [0x343c54, 0x5c6884, 0x8c9ab8, 0xbcc8de, 0xe6eefa];
const OAK = [0x1e140c, 0x362414, 0x523820, 0x6e5030, 0x8c6a42];
const IRON = [0x14161c, 0x282c36, 0x424856, 0x626a7a];
const DAMP = [0x8c4a62, 0xb87486, 0xd8a0a6, 0xeec8c4, 0xfae8e0];
const ACID = [0x3e7008, 0x6cae12, 0xa6e02e, 0xdcff7e, 0xf8ffd4].map((c) => c | GLOW);
const YOLK = [0x8a5a08, 0xcc8c14, 0xf4bc34, 0xffe27c, 0xfff6cc].map((c) => c | GLOW);

/** The egg: how thick, how long behind its middle and before it; where it is broken off, and how thick the shell is. */
export const EGG = { r: 17, back: 19, fore: 27, broken: 14, shell: 1.6, band: [-6, 2] };
export const OMM = {
  /** How far behind him the middle of the egg is as he rests, and how high; and his neck, held up. */
  egg: [0, 17, -32], head: [0, 19, 17],
  /** The rolls of him from the egg to his neck: how thick each is, for the piece that it is cut from. */
  rolls: [11.6, 12.6, 13, 12.8, 12.2, 11.2, 10], cut: [12.8, 11], long: 5.1,
  mouth: [0, -3, 10.4], arm: { claw: [1.6, -3.4, 10] }, bucket: { r: 4.7, high: 7.4, grip: 5 },
  /** What of the shell is loose, over his back: round from the top of it, and along. */
  shards: [[-0.56, 1.2], [0.4, 0.6], [-0.06, 5.6], [-0.66, 7], [0.62, 6.6]],
  bow: [0, 17.4, -6], buds: [3.4, 12.6, 4.6], waves: 20, slick: [10, 40],
};

const LIGHT = { base: 0.5, top: 0.26, front: 0.06, fold: 0.42, mottle: 0.1, size: 3.4, seed: 81 };
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(shine(q, LIGHT) + more)));

/* ------------------------------------------------------------ the egg ------------------------------------------------------------ */

/** How far (x, y, z) is outside the egg. */
const eggAt = (x, y, z) => {
  const long = z < 0 ? EGG.back : EGG.fore;
  const [a, b, c] = [x / EGG.r, y / EGG.r, z / long];
  const k = hypot(a, b, c);
  return (k * (k - 1)) / (hypot(a / EGG.r, b / EGG.r, c / long) || 1e-6);
};
/** Where the end of it broke off, round it: up and down, and no two teeth of it the same. */
const TEETH = [1.6, -2.4, 2.4, -0.6, 1.2, -2.6, 0.8, 2.2, -1.8, 2.6, -1, 0.6, -2.2];
const broken = (x, y) => {
  const at = ((atan2(y, x) / (2 * PI) + 1) % 1) * TEETH.length;
  const i = floor(at);
  return EGG.broken + TEETH[i % TEETH.length] + (TEETH[(i + 1) % TEETH.length] - TEETH[i % TEETH.length]) * (at - i);
};
/** Its speckles, thickest at the blunt end: which way out from the middle of it each is, and how big. */
const DOTS = Array.from({ length: 74 }, (_, i) => {
  const [r1, r2, r3] = [94, 95, 96].map((n) => (abs(sin((i + 1) * 12.9898 + n * 78.233)) * 43758.5453) % 1);
  const z = 1 - 2 * r1 ** 0.8;
  const [a, w] = [r2 * 2 * PI, Math.sqrt(1 - z * z)];
  return [cos(a) * w, sin(a) * w, -z, 0.035 + 0.075 * r3 ** 3 + (i % 9 ? 0 : 0.04), i % 3 ? SPECK[1] : SPECK[2]];
});
const speckled = (q, more = 0) => {
  const { x, y, z } = q;
  const [a, b, c] = [x / EGG.r, y / EGG.r, z / (z < 0 ? EGG.back : EGG.fore)];
  const k = hypot(a, b, c) || 1;
  for (const [u, v, w, big, ink] of DOTS) if (hypot(a / k - u, b / k - v, c / k - w) < big) return ink;
  return toneAt(SHELL, clamp01(0.56 + 0.28 * q.ny + 0.08 * q.nz + 0.2 * (vnoise(x * 0.16, y * 0.16, z * 0.16, 84) - 0.5) + more));
};
/** The part of the shell that is loose: which piece of it (x, y, z) is on (from 0), how near a crack; -1 for the rest. */
const loose = (x, y, z) => {
  const th = atan2(x, y);
  if (abs(th) > 1.02 + 0.1 * sin(z * 0.9) || z < -2.4 + 1 * sin(th * 6) || z > 9 + 0.8 * sin(th * 7 + 1)) return { i: -1, gap: 9 };
  const at = OMM.shards.map(([a, b], i) => [hypot((th - a) * 14, z - b), i]).sort((a, b) => a[0] - b[0]);
  return { i: at[0][1], gap: (at[1][0] - at[0][0]) * 0.5 };
};
/** Round the egg from the top of it, in units, and along: no crack like another. */
const CRACKS = [
  [[13, 3], [16, 5], [18, 3.4], [22, 5.6], [24, 4], [28.6, 5]], [[18, 3.4], [19.6, 0.6], [23, -0.4]], [[13, 8], [15.6, 9.6], [17, 13]],
  [[-13, 5], [-15.4, 3], [-18.6, 4.6], [-20, 8], [-23.6, 9]], [[-18.6, 4.6], [-22, 2.4], [-24, 3], [-27, 0.4]],
].map((at) => path('crack', at.map(([a, z]) => [a, z, 0]), 0, 0));
const K = 1.1;
const egg = () => carveForm({
  K, box: [-18.6, 18.6, -18.6, 18.6, -20.2, 17], core: LINING[0], blend: 0.2, skin: 1.6,
  shapes: [
    { tag: 'shell', hard: true, d(x, y, z) {
      const d = eggAt(x, y, z);
      // Whole, but for the hollow that he looks out of; and where the shell of it is loose, what is under that.
      return max(d + (z < 12 && d > -3 && loose(x, y, z).i >= 0 ? EGG.shell : 0), z - broken(x, y), min(-d - EGG.shell - (z < 11 && y > 6 && loose(x, y, z).i >= 0 ? 1.7 : 0), z - 4));
    } },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(eggAt(x, y, z) - 0.3) - 0.6, abs(z - EGG.band[0]) - EGG.band[1]) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'band') return toneAt(SILVER, clamp01(0.5 + 0.34 * q.ny + (abs(z - EGG.band[0]) > 1.4 ? -0.24 : 0.1)));
    const d = eggAt(x, y, z);
    if (z > 3 && d < -EGG.shell + 0.3 && (loose(x, y, z).i < 0 || d < -EGG.shell - 1)) return toneAt(LINING, clamp01(0.3 + 0.03 * z + 0.2 * vnoise(x * 0.5, y * 0.5, z * 0.5, 85)));
    if (loose(x, y, z).i >= 0) return toneAt(YOLK, clamp01(0.34 + 0.6 * vnoise(x * 0.3, y * 0.3, z * 0.3, 86)));
    if (z > broken(x, y) - 1.1) return RIM;
    // Cracks, out from where it is loose, and down either side.
    const th = atan2(x, y);
    if (CRACKS.some((c) => c.d(th * 14, z, 0) < 0.5)) return SHELL[0];
    return speckled(q);
  },
});
const shard = (i) => () => {
  const at = shardAt(i);
  return carveForm({
    K, box: [at[0] - 9, at[0] + 9, max(3, at[1] - 9), 18.4, at[2] - 7, at[2] + 7], pivot: at, core: SHELL[1],
    shapes: [{ tag: 'shell', hard: true, d(x, y, z) { const d = eggAt(x, y, z); const L = loose(x, y, z); return max(d, -d - EGG.shell, L.i === i ? 0.42 - L.gap : 3); } }],
    paint: (q) => (q.d > 0 ? 0 : eggAt(q.x, q.y, q.z) < -0.9 ? LINING[2] : loose(q.x, q.y, q.z).gap < 1.1 ? RIM : speckled(q, 0.06)),
  });
};
/** Where the middle of a loose piece is, on the egg. */
export function shardAt(i) {
  const [th, z] = OMM.shards[i];
  const r = EGG.r * Math.sqrt(1 - (z / EGG.fore) ** 2);
  return [sin(th) * r, cos(th) * r, z];
}
/** The end of it: what he has on his head. It is carved from where it broke off. */
const cap = () => carveForm({
  K, box: [-16, 16, -16, 16, 10.8, 27.6], pivot: [0, 0, EGG.broken], core: SHELL[1],
  shapes: [{ tag: 'shell', hard: true, d(x, y, z) { const d = eggAt(x, y, z); return max(d, -d - EGG.shell, broken(x, y) + 0.3 - z); } }],
  paint: (q) => (q.d > 0 ? 0 : eggAt(q.x, q.y, q.z) < -1 ? LINING[2] : q.z < broken(q.x, q.y) + 1.4 ? RIM : speckled(q, 0.04)),
});

/** The bow; and one end of the ribbon, down the side of the egg and out over the floor. */
const LOOP = path('loop', [[0.6, 0.6, 0], [3, 4, 0], [7, 6.6, 0], [10.6, 5.8, 0], [11, 2.8, 0], [7.2, 0.8, 0], [0.6, 0, 0]], 0, 0);
const bow = () => carveEven({
  K: 1.3, box: [-13, 13, -1.8, 9, -4.2, 4.2], core: SILVER[1], blend: 0.3,
  shapes: [pair({ tag: 'loop', hard: true, d: (x, y, z) => max(LOOP.d(x, y, 0) - 0.78, abs(z) - 1.6 - 0.2 * abs(x)) }), ell('knot', [0, 0.9, 0], [2.4, 2.1, 2.7], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : toneAt(SILVER, clamp01(0.42 + 0.36 * q.ny + (q.tag === 'knot' ? 0.16 : abs(q.z) > 0.8 + 0.2 * abs(q.x) ? -0.24 : 0.06)))),
});
const HANG = path('tail', [[0, 0.2, 0], [6.6, -1.2, 0], [12.4, -5, 0], [16.6, -11, 0], [18.4, -18, 0], [19, -26, 0], [20.6, -31.4, 0], [25, -33.6, 0]], 0, 0);
const tail = () => carveForm({
  K: 1.3, box: [-0.4, 26.4, -34.6, 1.4, -9, 2.6], core: SILVER[1],
  shapes: [{ tag: 'tail', hard: true, d(x, y, z) { const t = HANG.along(x, y, 0); return max(HANG.d(x, y, 0) - 0.52, abs(z + 6 * t * t) - 2.3, (t - 0.985 + 0.03 * abs(z + 6 * t * t)) * 50); } }],
  paint(q) { if (q.d > 0) return 0; const t = HANG.along(q.x, q.y, 0); return toneAt(SILVER, clamp01(0.6 + 0.2 * q.ny + 0.1 * sin(t * 20) + (abs(q.z + 6 * t * t) > 1.2 ? -0.24 : 0))); },
});

/* ------------------------------------------------------------ the grub ------------------------------------------------------------ */

/** Skin that has never been in the light: cream where it is stretched and rose in the folds, and in it, faintly, the veins. */
const soft = (q, more = 0) => {
  const { x, y, z } = q;
  const vein = abs(vnoise(x * 0.22, y * 0.22, z * 0.3, 88) - 0.5) < 0.018 && q.ny > -0.4 ? -0.16 : 0;
  return toneAt(SKIN, clamp01(0.6 + 0.26 * q.ny - 0.5 * q.crease + 0.12 * (vnoise(x * 0.3, y * 0.3, z * 0.3, 89) - 0.5) + vein + more));
};
/** A roll of him, `r` thick: fat, and hanging down at the sides; with the hole in either flank that he breathes by. */
const roll = (r) => () => ({
  K: 1.25, box: [-r - 1.4, r + 1.4, -r - 0.6, r + 0.6, -OMM.long - 0.6, OMM.long + 0.6], blend: 1.6, core: SKIN[1], skin: 1.6,
  shapes: [
    ell('skin', [0, 0, 0], [r, r * 0.95, OMM.long]), pair(ell('skin', [r * 0.6, -r * 0.42, 0.4], [r * 0.46, r * 0.46, OMM.long * 0.84])),
    pair(ell('hole', [r * 1.0, r * 0.06, 0], [1.5, 2.7, 2.3], { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'hole') return hypot((q.y - r * 0.06) / 1.4, q.z) < 1 ? ACID[2] : SKIN[0];
    const far = hypot(q.x, q.y);
    // (What of it is against the next one.)
    if (far < r * 0.62) return SKIN[1];
    return soft(q, 0.08 - 0.44 * ramp01(2.2, 4.6, abs(q.z)));
  },
});
const head = () => ({
  K: 1.7, box: [-12, 12, -11, 11, -7, 15], blend: 1.8, core: SKIN[1], skin: 1.6,
  shapes: [
    (() => {
      const [skull, hole] = [ell('skin', [0, 0, 2], [10.4, 9.8, 9.2]), ell('', [0, OMM.mouth[1], 12], [5.4, 5.4, 8])];
      return { ...skull, d: (x, y, z) => max(skull.d(x, y, z), -hole.d(x, y, z)) };
    })(),
    pair(ell('skin', [6.6, -3.6, 5.4], [4.4, 4.2, 4.4])), pair(ell('lid', [5.5, 4.5, 6.8], [3.4, 3.1, 3.2])),
    hoop('lip', [0, OMM.mouth[1], 9.6], 5.9, 1.5, 'z', { hard: false }),
    ...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 2 * PI + 0.2; const [c, s] = [cos(a), sin(a)]; const long = [2.4, 1.9, 2.6, 2.1][i % 4]; return path('tooth', [[c * 5.5, OMM.mouth[1] + s * 5.5, 9.6], [c * (5.5 - long), OMM.mouth[1] + s * (5.5 - long), 10.8]], 1.1, 0.5, { hard: true }); }),
    ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 2 * PI; return path('tooth', [[cos(a) * 4.6, OMM.mouth[1] + sin(a) * 4.6, 6.6], [cos(a) * 2.7, OMM.mouth[1] + sin(a) * 2.7, 7.6]], 0.95, 0.5, { hard: true }); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'tooth') return toneAt(TOOTH, clamp01(0.3 + 0.7 * q.shape.along(x, y, z)));
    const r = hypot(x, y - OMM.mouth[1]);
    if (r < 5.5 && z < 9.4 && z > 0) return z < 6.2 ? ACID[r < 1.8 ? 2 : r < 3 ? 1 : 0] : GUM[z < 8 ? 0 : 1];
    // Drawn up, all round, as a bag is by its string.
    if (q.tag === 'lip') return flat(q, GUM, (r < 5.4 ? -0.1 : 0.2) - (abs(((atan2(y - OMM.mouth[1], x) / PI + 1) * 9) % 1 - 0.5) > 0.36 ? 0.3 : 0));
    // It has eyes, and there is skin over them.
    const e = hypot(abs(x) - 5.6, (y - 4.6) * 1.1);
    if (z > 5 && e < 2.7) return e < 0.9 && x < 0 === y < 4.6 ? PLUM[2] : e < 1.9 ? PLUM[hypot(abs(x) - 4.9, y - 5.6) < 0.8 ? 3 : 0] : e < 2.3 ? PLUM[1] : PLUM[3];
    if (z > 5 && e < 3.3) return SKIN[2];
    if (z > 9 && hypot(abs(x) - 1.2, y - 3.9) < 0.6) return SKIN[0];
    // Rose in the cheeks.
    return soft(q, 0.1 - 0.3 * ramp01(3.4, 1, hypot(abs(x) - 7.4, y + 2.6)) * ramp01(3, 7, z) - (y > 5 && abs(((y + 0.03 * x * x) % 2.6) - 1.3) < 0.24 ? 0.2 : 0));
  },
});
/** One of its little arms, the left, held out before it. */
const arm = () => carveForm({
  K: 1.6, box: [-3, 6, -6.4, 3, -3, 12], blend: 0.9, core: SKIN[1], skin: 1.6,
  shapes: [path('skin', [[0, 0, 0], [2.4, -1.4, 2.6], [3, -2.8, 5.8], [2.2, -3.2, 8]], 2.4, 1.5), ell('skin', [2.6, -2.4, 4.6], [2.1, 2, 2]), horn('claw', [2.2, -3.2, 8], [-0.3, -0.12, 1], 3, 1.1, [0, 0, 0])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? flat(q, CLAW, 0.1) : soft(q, -0.04)),
});
/** What will be its wings, if it ever is anything: wet, and never unfolded. */
const bud = () => carveForm({
  K: 1.6, box: [-1, 18.6, -3, 3.4, -8, 5.4], core: DAMP[1],
  shapes: [{ tag: 'bud', hard: true, d(x, y, z) {
    const t = clamp01(x / 17.6);
    const wide = 1.2 + 5.4 * sin(PI * min(1, t * 0.92 + 0.06)) ** 0.7;
    return max(abs(z + 1.4 * t) - wide - 0.5 * sin(x * 1.5), -x, x - 17.6, abs(y - 1.1 * sin(x * 0.8 + z * 0.5) - 0.5 * sin(z * 1.3)) - 0.42);
  } }],
  paint(q) {
    if (q.d > 0) return 0;
    const vein = abs(((q.z + 1.4 * (q.x / 17.6)) / (0.4 + q.x * 0.12)) % 1) < 0.2;
    if (hypot(q.x - 11, q.z + 1.6) < 2.2) return hypot(q.x - 11, q.z + 1.6) < 1.2 ? DAMP[4] : PLUM[3];
    return toneAt(DAMP, clamp01((vein ? 0.14 : 0.5) + 0.3 * vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 90)));
  },
});

/* ------------------------------------------------------------ the bucket ------------------------------------------------------------ */

const bucket = () => carveForm({
  K: 1.7, box: [-6.4, 6.4, 0, 8.6, -5.8, 9.6], core: OAK[0], blend: 0.2,
  shapes: [
    { tag: 'oak', hard: true, d(x, y, z) { const r = hypot(x, z); const out = 3.6 + 0.13 * y; return max(r - out, y - OMM.bucket.high + (abs(atan2(z, x) - 1) < 0.34 ? 1.4 : 0), -y, y > 1.2 ? out - 0.95 - r : -9); } },
    { tag: 'iron', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3.7 - 0.13 * y) - 0.42, min(abs(y - 1.5), abs(y - 5.4)) - 0.62) },
    // The handle, fallen down before it, and what is left of the rope.
    { tag: 'iron', hard: true, d(x, y, z) { const u = -0.62 * (y - 6.4) + 0.78 * z; return max(hypot(hypot(x, u) - 5.4, 0.78 * (y - 6.4) + 0.62 * z) - 0.46, -u); } },
    path('rope', [[0, 3, 4.4], [0.4, 1.6, 5.4], [1.6, 0.7, 6.8], [4, 0.7, 7.4], [5.4, 0.7, 8.6]], 0.75, 0.65, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'iron') return flat(q, IRON, 0.1);
    if (q.tag === 'rope') return toneAt(SPECK, 0.6 + 0.4 * sin(q.x * 6));
    const stave = abs((((atan2(q.z, q.x) / PI + 1) * 7) % 1) - 0.5);
    // Where it has been chewed it is pale.
    if (q.y > 5.9 && vnoise(q.x, q.y, q.z, 91) > 0.44) return OAK[4];
    return stave > 0.42 ? OAK[0] : toneAt(OAK, clamp01(0.4 + 0.2 * q.ny + 0.3 * vnoise(q.x * 2, q.y * 0.4, q.z * 2, 92)));
  },
});

/* ------------------------------------------------------------ what comes up ------------------------------------------------------------ */

const drop = () => carveForm({ K: 1.6, box: [-2, 2, -2, 2, -2.6, 2.6], core: ACID[1], shapes: [ell('drop', [0, 0, 0], [1.6, 1.6, 2.2], { hard: true })], paint: (q) => (q.d > 0 ? 0 : ACID[q.y > 1.4 ? 4 : q.y > -0.2 ? 3 : 2]) });
const string = () => carveForm({ K: 2, box: [-0.8, 0.8, -8.4, 0.3, -0.8, 0.8], core: ACID[2], shapes: [path('drool', [[0, 0, 0], [0, -4, 0]], 0.36, 0.3, { hard: true }), path('drool', [[0, -4, 0], [0, -7.4, 0]], 0.3, 0.75, { hard: true })], paint: (q) => (q.d > 0 ? 0 : ACID[q.y < -6 ? 3 : 2]) });
/** How far out the edge of a spill is, for one as big as 1. */
const runs = (a, seed) => 0.86 + 0.14 * sin(a * 3 + seed) + 0.08 * sin(a * 7 + seed * 2);
const spill = (x, z, e, more) => { const b = vnoise(x * 0.3 + more, 1, z * 0.3, 93); return ACID[e < 0.08 ? 3 : b > 0.72 ? 3 : b > 0.42 ? 2 : 1]; };
const pool = () => carveForm({
  K: 0.72, box: [-21, 21, 0, 2.8, -21, 21], core: ACID[1],
  shapes: [{ tag: 'pool', hard: true, d(x, y, z) { const e = 1 - hypot(x, z) / (20 * runs(atan2(z, x), 1)); const lump = max(...[[6, 5, 3.4], [-8, 2, 2.6], [2, -9, 3]].map(([a, b, r]) => r - hypot(x - a, z - b))); return max(-e * 12, y - (e < 0.08 ? 1.3 : 0.7) - max(0, lump) * 0.5, -y); } }],
  paint: (q) => (q.d > 0 ? 0 : spill(q.x, q.z, 1 - hypot(q.x, q.z) / (20 * runs(atan2(q.z, q.x), 1)), 0)),
});
const slick = () => {
  const [wide, long] = OMM.slick;
  const edge = (x, z) => { const t = z / long; return 1 - abs(x) / (wide * (0.42 + 0.58 * ramp01(0, 0.5, t)) * (0.92 + 0.08 * sin(z * 0.6 + (x > 0 ? 1 : 3)))); };
  return carveForm({
    K: 0.72, box: [-wide - 1, wide + 1, 0, 2.1, 0, long + 1], core: ACID[1],
    shapes: [{ tag: 'slick', hard: true, d(x, y, z) { const e = edge(x, z); return max(-e * 6, y - (e < 0.12 ? 1.4 : 0.7), -y, -z, hypot(x * 0.8, max(0, z - long + wide * 0.8)) - wide * 0.8, z - long); } }],
    paint: (q) => (q.d > 0 ? 0 : spill(q.x, q.z, edge(q.x, q.z), 40)),
  });
};
/** What is thrown up all round when he shakes. */
const wave = () => carveForm({
  K: 0.9, box: [-22, 22, 0, 5.4, -22, 22], core: ACID[1],
  shapes: [{ tag: 'wave', hard: true, d(x, y, z) { const [r, a] = [hypot(x, z), atan2(z, x)]; const high = 2.2 + 1.5 * abs(sin(a * 11)) + 1.2 * abs(sin(a * 7 + 1)); return max(abs(r - 20 - 0.12 * y * y) - 0.9 + 0.18 * y, y - high, -y); } }],
  paint: (q) => (q.d > 0 ? 0 : ACID[q.y > 4 ? 4 : q.y > 2.2 ? 3 : q.y > 1 ? 2 : 1]),
});
const bubble = () => carveForm({ K: 1.4, box: [-5.4, 5.4, -5.4, 5.4, -5.4, 5.4], core: ACID[2], shapes: [{ tag: 'bubble', hard: true, d: (x, y, z) => abs(hypot(x, y, z) - 4.8) - 0.42 }], paint: (q) => (q.d > 0 ? 0 : hypot(q.x + 2, q.y - 2.6, q.z - 3) < 1.5 ? ACID[4] : ACID[q.y < -2.4 ? 1 : 2]) });

let form = null;
export function ommForm() {
  if (form) return form;
  const even = (f) => () => carveEven(f());
  form = joinForms([], 0.05, [
    ['egg', egg], ...OMM.shards.map((_, i) => [`shard${i}`, shard(i)]), ['cap', cap], ['bow', bow], ['tailL', tail, { twin: 'tailR' }],
    ['roll0', even(roll(OMM.cut[0]))], ['roll1', even(roll(OMM.cut[1]))], ['head', even(head)], ['armL', arm, { twin: 'armR' }], ['budL', bud, { twin: 'budR' }], ['bucket', bucket],
    ['drop', drop], ['drool', string], ['pool', pool], ['slick', slick], ['wave', wave], ['bubble', bubble],
  ]);
  return form;
}
