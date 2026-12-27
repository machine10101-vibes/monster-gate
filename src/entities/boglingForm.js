import { carveEven, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, toneAt, vnoise, web } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { EMBER, HIDE, INK, LAMP, PALE, PEARL, THROAT, WISP, caked, ember, fin, flat, frac, gill, gills, lit, nail, reed, rush, snail, strand, tooth, warty, weed, whorls } from './fenPaint.js';

/**
 * The Bogling, carved in pieces: a newt as big as a hound and as wide as a toad, that has lain in the fen so long the fen has
 * settled on it. A flat head broader than its body, split from side to side by its mouth; gold eyes that stand up out of the
 * water when the rest of it does not; three red gills like feathers behind each cheek; a throat it can blow up like a bladder;
 * mud on its back in layers, with moss, a snail, and reeds and bulrushes growing in it; under it all a belly the colour of
 * embers; webbed hands; a tall frilled tail; and, on two stalks over its brow, the lights it fishes with.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. It is carved where it stands, its tail straight out behind it, but
 * for its legs, which hang straight down from the joint each turns on, their outer side toward +z.
 */
const { PI, abs, atan2, cos, floor, hypot, max, sin } = Math;
const K = 2.1;

/** Where the joints are, over the ground; the legs, from what they hang on: how long each bone is, and where its foot rests. */
export const BOGLING = {
  body: [0, 7.5, 2.4], rump: [0, 7.3, -3.4], head: [0, 8.2, 7.6], jaw: [0, 7.7, 8.2], pouch: [0, 5.8, 11], eye: [4.5, 12.9, 12.9], gill: [6, 9, 7.6],
  stalk: [1.9, 12, 11.4], rod: [0.9, 5.4, 1.2], lamp: [0.5, 0.4, 7], tongue: [0, 7.4, 13.4], reeds: [1.6, 12, 0.6],
  tail: [0, 7, -10.6], links: [4.6, 4.6, 4.8, 6.4],
  /** How high the middle of the tail has to be at each of its joints for the frill under it to clear the ground. */
  clear: [3.3, 4.1, 4, 2.9, 0.8],
  arm: { on: 'body', hip: [5.4, 6.7, 6], upper: 6, lower: 6.2, sole: 0.9, rest: [11.2, 8] },
  leg: { on: 'rump', hip: [4.9, 6.7, -6.4], upper: 7.2, lower: 7, sole: 0.9, rest: [11, -8.4] },
};
const { eye: EYE } = BOGLING;

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** Its coat: how far round it a point is decides whether that is hide, or the embers under it. */
function skin(q, cy, more = 0) {
  const { x, y, z } = q;
  const round = atan2(abs(x), y - cy);
  const under = 2.0 + (vnoise(z * 0.5, 1, 1, 81) - 0.5) * 0.5;
  if (round > under) return ember(q, z + 40, x + 20, { more });
  // A row of ember spots where the two meet.
  if (round > under - 0.36 && vnoise(z * 0.9, x > 0 ? 1 : 2, 4, 82) > 0.52) return flat(q, EMBER, 0.06);
  return warty(q, 60 - z, round * 6 + 20, { more });
}
const wavy = (x, z, s = 1) => (vnoise(x * 0.5, z * 0.5, s, 83) - 0.5) * 2;
/** The mud on its back: a crust that breaks off along a ragged edge. */
const crust = (c, r, low, s) => less(ell('mud', c, r, { hard: true }), { d: (x, y, z) => y - low - wavy(x, z, s) });
const body = () => carveForm({
  K, pivot: BOGLING.body, box: [-9, 9, 2.4, 16, -6, 11], shell: 0.45, blend: 2.2, core: HIDE[1], skin: 1,
  shapes: [
    loft('hide', 'z', [[-5.4, 0, 7.3, 5.8, 4.2, 4.3], [-2, 0, 7.4, 6.8, 4.6, 4.6], [1.6, 0, 7.5, 7.1, 4.7, 4.7], [5, 0, 7.5, 6.6, 4.3, 4.3], [8, 0, 7.6, 5.2, 3.6, 3.5], [9.8, 0, 7.7, 3.6, 2.8, 2.6]]),
    pair(ell('hide', [4.9, 7.2, 5.8], [2.7, 2.9, 2.9])),
    crust([0.2, 10.2, 0.6], [6.7, 3.5, 6.8], 9.6, 1), crust([1.6, 11.6, 1.2], [3.6, 2.5, 3.4], 10.6, 2),
    snail([-4.1, 13, -1.4], 2.1),
    ...[[6, 10.4, 3.4, 3.4, 0.9], [6.4, 10, 0.2, 4.6, 1], [5.6, 10.2, -3, 3.8, 0.9], [-6, 10.4, 4.4, 4.4, 1], [-6.5, 10, 1.6, 3.2, 0.8], [-6, 9.8, -4, 4.8, 1]].map(([x, y, z, len, r]) => strand([x, y, z], len, r * 0.72, [Math.sign(x) * 0.9, -1])),
  ],
  paint(q) {
    if (q.tag === 'mud') return caked(q, { seed: 1 });
    if (q.tag === 'snail') return whorls(q);
    if (q.tag === 'weed') return weed(q);
    return skin(q, 7.5);
  },
});

/** The frill down its spine and round its tail: how high it stands over the middle of it, and how low it hangs. */
const saw = (z, n = 1.9) => { const f = frac(-z / n); return f < 0.7 ? f / 0.7 : (1 - f) / 0.3; };
const ALONG = (z) => clamp01((BOGLING.tail[2] - z) / 20.4);
const swell = (t) => sin(PI * clamp01(0.2 + t * 0.8)) ** 0.8;
const crestTop = (z) => (z > -3 ? 0 : 7 + 3 + 3 * clamp01((-3 - z) / 5) * swell(ALONG(z)) + (0.5 + 1.1 * swell(ALONG(z))) * saw(z) - 2.8 * ALONG(z));
const crestFoot = (z) => 7 - 3.6 * swell(ALONG(z)) - 0.5 * saw(z, 1.5) + 1.2 * ALONG(z);
function frill(q) {
  if (q.d > 0) return 0;
  const { y, z } = q;
  const up = y > 7;
  const edge = up ? crestTop(z) - y : y - crestFoot(z);
  if (edge < 0.8) return toneAt(EMBER, clamp01(0.5 + q.ny * 0.2 + saw(z) * 0.2));
  // Its rays, and the bars across them.
  const ray = frac(z / 0.95 + y * 0.16);
  const bar = vnoise(z / 2.2, y / 3, 1, 84) > 0.55;
  return toneAt(bar ? HIDE : EMBER, clamp01((bar ? 0.36 : 0.2) + (ray < 0.34 ? -0.18 : 0.1) + (1 - clamp01(edge / 4)) * 0.22));
}
const rump = () => carveForm({
  K, pivot: BOGLING.rump, box: [-8, 8, 2.4, 15.4, -12.6, 0], shell: 0.42, blend: 2, core: HIDE[1], skin: 1,
  shapes: [
    loft('hide', 'z', [[-12.2, 0, 7, 2.1, 3, 2.5], [-10.4, 0, 7, 3.1, 3.3, 3], [-7.4, 0, 7.1, 4.9, 4, 3.9], [-4.4, 0, 7.2, 6, 4.3, 4.3], [-1, 0, 7.4, 6.3, 4.5, 4.5]]),
    pair(ell('hide', [4.3, 7, -6.4], [2.7, 3.1, 3.3])),
    fin('frill', crestTop, () => 9),
    crust([-2.4, 10.4, -4.2], [3, 1.9, 2.8], 9.8, 3),
    strand([3.4, 10.4, -4.4], 3.2, 0.6, [1.4, -1]),
  ],
  paint: (q) => (q.tag === 'frill' ? frill(q) : q.tag === 'mud' ? caked(q, { seed: 3, moss: 0.4 }) : q.tag === 'weed' ? weed(q) : skin(q, 7.1)),
});
/** Reeds, two bulrushes and a blade or two, rooted in the mud on its back. */
const reeds = () => carveForm({
  K: 2.6, pivot: BOGLING.reeds, box: [-3.4, 7.4, 11.4, 27.4, -6.4, 4.4], blend: 0.3, core: 0x2a2408, skin: 0.6,
  shapes: [
    ...rush([1.6, 12, 0.4], [2.8, 25, -2.6], { bend: [0, 0.2, 0.5], head: 3.4, r: 0.34 }), ...rush([0.6, 12, -0.4], [-1.2, 21.6, -2.4], { bend: [0, 0.2, 0.4], head: 2.8, r: 0.3 }),
    ...rush([2.4, 12, 1], [6.2, 20.6, 0.4], { bend: [-0.4, 0.9, 0], wide: 0.78, n: [0.4, 0, 1] }), ...rush([0.8, 12, 1.2], [-2, 19, 2.6], { bend: [0.2, 0.7, -0.2], wide: 0.74, n: [-0.4, 0, 1] }), ...rush([1.8, 12, -0.8], [3.2, 19.4, -5.4], { bend: [0, 0.8, 0.3], wide: 0.74, n: [1, 0, 0.3] }),
  ],
  paint: reed,
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** The line of its mouth: a toad's, that goes up at the corners. */
const lipAt = (x, z) => 7.6 + clamp01((11.6 - z) / 4) * 0.9 - 0.012 * x * x * 0.5;
const SKULL = [ell('hide', [0, 9.3, 12], [7.2, 3.4, 6.2]), ell('hide', [0, 8.8, 14.6], [5.6, 2.8, 3.7])];
const CHIN = [ell('hide', [0, 6.7, 11.8], [6.9, 2.5, 6.1]), ell('hide', [0, 6.8, 14.4], [5.3, 2.1, 3.6])];
const rim = (S, q) => Math.max(-9, Math.min(...S.map((s) => s.d(q.x, q.y, q.z)))) > -0.95;
/** Teeth round the lip: `n` of them on a side, `dy` which way they point. */
const teeth = (n, dy, off, r, back = 0) => Array.from({ length: n }, (_, i) => {
  const a = 0.16 + ((i + off) / n) * 1.3;
  const [x, z] = [sin(a) * (6.75 - back), 11.9 + cos(a) * (6 - back)];
  return pair(Object.assign(horn('tooth', [x, lipAt(x, z) - dy * 0.1, z], [sin(a) * 0.1, dy, cos(a) * 0.1], 1.4 + (i % 2) * 0.9, r), { hard: true }));
});
const head = () => carveEven({
  K: 2.4, pivot: BOGLING.head, box: [-8.4, 8.4, 5.6, 15, 4.4, 19.2], shell: 0.4, blend: 1.4, core: HIDE[1], skin: 0.9,
  shapes: [
    ...SKULL.map((s) => less(s, { d: (x, y, z) => y - lipAt(x, z) })),
    ell('hide', [0, 8.6, 7.4], [5.6, 3.4, 3]), pair(ell('hide', [4.2, 11.1, 11.9], [2.4, 1.9, 2.5])),
    ...teeth(4, -1, 0.2, 0.52),
    less(ell('mud', [0, 12, 8.8], [3.6, 1.2, 2.9], { hard: true }), { d: (x, y, z) => y - 11.9 - wavy(x, z, 5) * 0.5 }),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return tooth(q);
    if (tag === 'mud') return caked(q, { seed: 5, moss: 0.36 });
    const lip = y - lipAt(x, z);
    if (z > 7.6 && lip < 0.5 && q.ny < -0.55) return q.d > 0 ? 0 : rim(SKULL, q) ? toneAt(THROAT, 0.5) : toneAt(THROAT, clamp01(0.3 + abs(frac(z / 1.3) - 0.5) * 0.7));
    if (z > 8 && lip < 0.46) return flat(q, THROAT, -0.12);
    // Nostrils, high up at the end of its nose.
    if (hypot(x - 1.5, y - 10.5, (z - 17.1) * 0.8) < 0.6) return q.d > -0.3 ? 0 : INK;
    // Ember spots on its cheeks.
    if (y < 9.8 && x > 3 && vnoise(z * 0.8, y * 0.8, 3, 85) > 0.66) return flat(q, EMBER, 0.06);
    return warty(q, 40 - z, x * 1.1 + (12 - y) * 0.8 + 20, { size: 1.6, lip: 0.36, seed: 4 });
  },
});
const jaw = () => carveEven({
  K: 2.4, pivot: BOGLING.jaw, box: [-8, 8, 2.4, 9.8, 5.4, 18.8], shell: 0.3, blend: 1.2, core: THROAT[1], skin: 0.9,
  shapes: [...CHIN.map((s) => less(s, { d: (x, y, z) => lipAt(x, z) - 0.12 - y })), ...teeth(5, 1, 0.8, 0.44, 1.05), ell('hide', [0, 6.8, 7.8], [4.8, 2.1, 2.4])],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return tooth(q);
    if (q.ny > 0.55 && z > 7) return q.d > 0 ? 0 : rim(CHIN, q) ? toneAt(THROAT, 0.56) : toneAt(THROAT, clamp01(0.24 + (abs(x) < 2.4 ? 0.36 : 0) + vnoise(x, z, 1, 86) * 0.2));
    if (y > lipAt(x, z) - 0.62) return flat(q, THROAT, -0.24);
    if (q.d > 0) return 0;
    // Its throat: dark, and freckled with white.
    return vnoise(x * 1.5, y * 1.5, z * 1.5, 87) > 0.7 ? PALE[3] : toneAt(HIDE, lit(q, 0.12));
  },
});
/** The bladder under its chin. */
const pouch = () => carveEven({
  K, pivot: BOGLING.pouch, box: [-5.4, 5.4, 2.6, 7.4, 6.4, 16.4], blend: 0.6, core: PALE[1], skin: 0.9,
  shapes: [ell('hide', [0, 5, 11.4], [4.6, 1.9, 4.3])],
  paint: (q) => (q.d > 0 ? 0 : abs(vnoise(q.x / 1.7, q.y / 1.7, q.z / 1.7, 88) - 0.5) < 0.05 ? EMBER[2] : toneAt(PALE, lit(q, 0.12))),
});
/** An eye: gold, with a toad's pupil, that lies on its side. */
const LOOKS = [0.62, 0.14, 0.77];
const eye = () => carveForm({
  K: 3, pivot: EYE, box: [EYE[0] - 2.2, EYE[0] + 2.2, EYE[1] - 2.2, EYE[1] + 2.2, EYE[2] - 2.2, EYE[2] + 2.2], blend: 0.2, core: INK, skin: 0.6,
  shapes: [ell('eye', EYE, 1.95, { hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    const [a, h, c] = [q.x - EYE[0], q.y - EYE[1], q.z - EYE[2]];
    const ahead = a * LOOKS[0] + h * LOOKS[1] + c * LOOKS[2];
    const s = a * LOOKS[2] - c * LOOKS[0];
    const u = h - ahead * LOOKS[1];
    if (ahead < 0.5) return HIDE[1];
    if (hypot(s + 0.62, u - 0.78) < 0.36) return 0xffffff | GLOW;
    if (hypot(s / 1.16, u / 0.5) < 1) return 0x050604;
    const far = hypot(s, u);
    return far < 1.12 ? LAMP[3] : far < 1.5 ? 0xf4a81c | GLOW : far < 1.74 ? 0xb85c08 | GLOW : INK;
  },
});
/** Its lid: half a shell, turned down over it to shut. */
const lid = () => carveForm({
  K: 2.6, pivot: EYE, box: [EYE[0] - 2.6, EYE[0] + 2.6, EYE[1] - 0.6, EYE[1] + 2.8, EYE[2] - 2.6, EYE[2] + 2.6], blend: 0.2, core: HIDE[1], skin: 0.6,
  shapes: [less(ell('lid', EYE, 2.42, { hard: true }), { d: (x, y) => y - EYE[1] + 0.1 }, ell('eye', EYE, 2))],
  paint: (q) => (q.d > 0 ? 0 : q.y < EYE[1] + 0.5 ? toneAt(PALE, 0.42) : toneAt(HIDE, clamp01(0.4 + (q.y - EYE[1]) * 0.18))),
});
const [GX, GY, GZ] = BOGLING.gill;
const gillsL = () => carveForm({
  K: 2.6, pivot: BOGLING.gill, box: [4.6, 14.4, 4.6, 17, -0.4, 9.6], blend: 0.2, core: 0x46060e, skin: 0.6,
  shapes: [...gill([GX, GY + 0.6, GZ], [GX + 4.2, GY + 6.6, GZ - 4], 1.5, [0.5, 0, 1]), ...gill([GX + 0.3, GY - 0.2, GZ - 0.2], [GX + 7, GY + 2, GZ - 4.6], 1.6, [0.3, -0.4, 1]), ...gill([GX, GY - 1, GZ - 0.4], [GX + 5.4, GY - 2.6, GZ - 4.6], 1.35, [0.4, 0.5, 1])],
  paint: gills,
});

/* The lights: a stalk from its brow, a rod that hangs over from the end of that, and a lamp on it. */
const [ROD, LAMPAT] = [BOGLING.rod, BOGLING.lamp];
const stalkPaint = (q) => (q.d > 0 ? 0 : frac(q.shape.along(q.x, q.y, q.z) * (q.shape.n || 4)) < 0.24 ? EMBER[3] : toneAt(HIDE, lit(q, 0.16)));
const stalk = () => carveForm({ K: 2.6, box: [-1.2, 2.2, -1, 6.4, -1.2, 2.4], blend: 0.3, core: HIDE[1], skin: 0.6, shapes: [path('hide', [[0, -0.6, 0], [0.3, 2.8, 0.2], ROD], 0.78, 0.5, { hard: true })], paint: stalkPaint });
const rod = () => carveForm({ K: 2.6, box: [-0.8, 1.6, -0.8, 4, -0.8, 8], blend: 0.3, core: HIDE[1], skin: 0.6, shapes: [path('hide', [[0, 0, 0], [0.2, 2, 1.4], [0.35, 2.5, 3.8], [0.5, 1.8, 6], LAMPAT], 0.5, 0.36, { hard: true })], paint: stalkPaint });
const lamp = (ramp) => () => carveForm({
  K: 2.8, box: [-2, 2, -4.2, 0.8, -2, 2], blend: 0.3, core: 0x3a2408, skin: 0.6,
  shapes: [ell('lamp', [0, -2.1, 0], [1.6, 1.85, 1.6], { hard: true }), ell('cap', [0, -0.5, 0], [0.95, 0.75, 0.95], { hard: true }), horn('drop', [0, -3.7, 0], [0, -1, 0], 0.5, 0.42)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cap') return toneAt(HIDE, lit(q, 0.1));
    // Veins over the light, as there are bars on a lantern.
    const a = frac((atan2(q.x, q.z) / (PI * 2)) * 5 + 0.1 + (q.y + 2) * 0.03);
    if (q.tag === 'drop' || a < 0.13) return HIDE[2];
    return ramp[Math.min(4, floor(1 + 3.4 * clamp01(1 - abs(a - 0.56) * 1.5 - abs(q.y + 2.3) * 0.16)))];
  },
});
/** Its tongue, as long as the rest of it put together, and what is on the end of that. */
const tongue = () => carveForm({ K: 2, box: [-1.4, 1.4, -1, 1, -0.4, 10.4], blend: 0.3, core: THROAT[2], skin: 0.8, shapes: [path('hide', [[0, 0, 0], [0, 0, 10]], 0.95, 0.66, { hard: true, flat: 1.3 })], paint: (q) => (q.d > 0 ? 0 : toneAt(THROAT, clamp01(0.62 + q.ny * 0.24))) });
const tip = () => carveForm({ K: 2.4, box: [-2, 2, -1.4, 1.8, -1.2, 2.8], blend: 0.5, core: THROAT[2], skin: 0.8, shapes: [ell('hide', [0, 0.1, 0.8], [1.6, 1.15, 1.6]), pair(ell('hide', [0.9, 0.3, 1.7], [0.7, 0.7, 0.8]))], paint: (q) => (q.d > 0 ? 0 : toneAt(THROAT, clamp01(0.68 + q.ny * 0.3))) });

/* ------------------------------------------------------------ the tail ------------------------------------------------------------ */

const FROM = BOGLING.links.map((_, i) => BOGLING.tail[2] - BOGLING.links.slice(0, i).reduce((s, v) => s + v, 0));
const link = (i) => () => {
  const [z0, z1] = [FROM[i], FROM[i] - BOGLING.links[i]];
  const last = i === 3;
  return carveEven({
    K, pivot: [0, 7, z0], box: [-3.2, 3.2, 1.6, 14.6, last ? z1 - 0.4 : z1 - 0.3, z0 + 0.5], shell: 0.3, blend: 0.6, core: HIDE[1], skin: 0.9,
    shapes: [
      loft('hide', 'z', [[-31.4, 0, 6.6, 0.4, 0.5, 0.5], [-26, 0, 6.9, 0.9, 1.1, 1], [-20, 0, 7, 1.4, 1.9, 1.7], [-15, 0, 7, 1.9, 2.5, 2.2], [-10, 0, 7, 2.6, 3.1, 2.7]]),
      fin('frill', crestTop, crestFoot, 0.46),
    ].map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), last ? -99 : z1 - 0.3 - z, z - z0 - 0.5) })),
    paint(q) {
      if (q.tag === 'frill') return frill(q);
      // The bright streak a newt has down each side of its tail.
      const h = q.y - 7 + sin(q.z * 0.6) * 0.3;
      if (abs(h) < 0.62 && vnoise(q.z * 0.7, 1, 1, 89) > 0.3) return flat(q, PEARL, 0.1 - abs(h) * 0.2);
      return h < -1.3 ? ember(q, q.z + 60, q.x + 20) : warty(q, 60 - q.z, q.y + 20, { size: 1.5, lip: 0.3 });
    },
  });
};

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const { arm: A, leg: H } = BOGLING;
/** A limb of wet hide with ember bars on the outer side of it, `n` of them. */
const limb = (len, pts, r0, r1, wide, n, more = []) => () => carveForm({
  K, box: [-wide, wide, -len - 1.4, wide, -wide, wide + 0.8], shell: 0.34, blend: 1, core: HIDE[1], skin: 0.9,
  shapes: [path('hide', pts, r0, r1), ...more],
  paint: (q) => (q.d <= 0 && n && q.nz > 0.1 && frac((-q.y / len) * n + 0.3) < 0.26 && vnoise(q.x, q.y * 0.6, 1, 90) > 0.3 ? toneAt(EMBER, lit(q, 0.04)) : warty(q, 20 - q.y, atan2(q.x, q.z) * 2 + 20, { size: 1.5, lip: 0.3, seed: 6 })),
});
const arm = limb(A.upper, [[0, 0.8, -0.4], [0, -2.6, 0.4], [0, -A.upper, 0]], 2.05, 1.35, 2.6, 3);
const fore = limb(A.lower, [[0, 0, 0], [0, -2.2, 0.3], [0, -A.lower + 0.2, 0]], 1.5, 0.95, 2.1, 3);
const thigh = limb(H.upper, [[0, 0.8, -0.2], [0, -3.4, 0.5], [0, -H.upper, 0]], 2.7, 1.5, 3.4, 3);
const shank = limb(H.lower, [[0, 0, 0], [0, -2.6, 0.5], [0, -H.lower + 0.2, 0]], 1.7, 0.95, 2.5, 3);
/** A webbed foot, flat on the ground: `toes` lists which way each points (from straight ahead round to its outer side) and how long it is. */
const foot = (toes, r) => () => {
  const low = -0.9;
  const end = ([a, len], t = 1, y = low + r) => [sin(a) * len * t, y, cos(a) * len * t];
  return carveForm({
    K: 2.6, box: [-4.4, 7.6, -0.9, 1.6, -4.4, 7.6], blend: 0.5, core: HIDE[1], skin: 0.6,
    shapes: [
      ell('hide', [0.3, -0.1, 0.3], [1.35, 1, 1.35]),
      ...toes.flatMap((t) => [path('toe', [[0, -0.1, 0], end(t, 0.6, low + r * 1.5), end(t)], r * 1.1, r, { hard: true }), ell('pad', end(t), [r * 1.35, r, r * 1.35], { hard: true }), path('nail', [end(t, 0.98, low + r * 1.2), end(t, 1 + 1 / t[1], low + r * 1.1), end(t, 1 + 1.7 / t[1], low + 0.24)], r * 0.62, 0.2, { hard: true })]),
      ...toes.slice(1).map((t, i) => web('web', [0, low + 0.42, 0], end(toes[i], 0.92, low + 0.42), [0.1, low + 0.42, 0.1], end(t, 0.92, low + 0.42), 0.34, { dip: 0.34 })),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'nail' ? nail(q) : q.tag === 'pad' ? toneAt(EMBER, clamp01(0.5 + q.ny * 0.3)) : q.tag === 'web' ? toneAt(EMBER, 0.16 + (frac(hypot(q.x, q.z) / 1.1) < 0.4 ? 0.12 : 0)) : flat(q, HIDE, 0.12)),
  });
};
const hand = foot([[-0.42, 3.4], [0.16, 4.3], [0.74, 4.1], [1.34, 3.2]], 0.5);
const sole = foot([[-0.36, 3.2], [0.1, 4.6], [0.56, 5.2], [1.02, 4.7], [1.5, 3.4]], 0.52);

let form = null;
export function boglingForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['rump', rump], ['reeds', reeds], ['head', head], ['jaw', jaw], ['pouch', pouch], ['eyeL', eye, { twin: 'eyeR' }], ['lidL', lid, { twin: 'lidR' }], ['gillL', gillsL, { twin: 'gillR' }],
    ['stalkL', stalk, { twin: 'stalkR' }], ['rodL', rod, { twin: 'rodR' }], ['lampL', lamp(LAMP)], ['lampR', lamp(WISP)], ['tongue', tongue], ['tip', tip],
    ...BOGLING.links.map((_, i) => [`tail${i}`, link(i)]),
    ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['footL', sole, { twin: 'footR' }],
  ]));
}
