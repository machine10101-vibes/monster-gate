import { both, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fur } from '../coat.js';
import { cloth, cut, hide, lit, metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { wave } from './housePaint.js';

/**
 * Lupharr, the Moonbound, carved in pieces. He was master of the hunt at Castle Sangrave, and he has the coat on: scarlet, faced with black velvet and frogged
 * with silver, split down the back by what came up through it, one sleeve gone at the shoulder, its tails in rags; buff breeches, burst at the knee; the top of one
 * boot; and his horn, on its strap. In it is a wolf as tall as a house that stands like a man, silver where the light has got at him and slate where it has not, all
 * rib and shoulder, with the new moon on his brow. They had him by the neck and by both wrists. The collar has come open; one cuff is on him still, with the chain
 * of it wound up his arm, and at the other end of the chain is the other cuff.
 *
 * And there is a man, asleep. One unit is LUPHARR_U metres; +z is the way he faces, his right is +x.
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
export const LUPHARR_U = 0.036;
/** From his hock down: where his toes begin, and how thick his pads are. */
export const TOES = [0, -9.6, 2.6];
export const PAD = 1.6;
export const LUPHARR_BONES = { hip: 36.6, waist: 1.5, neck: [0, 17, 2.4], shoulder: [9.1, 14.6, 0.2], arm: 12.8, grip: 13.8, wrist: 13.8, leg: [3.9, 0, 0], thigh: 13, shin: 12.4, sole: PAD - TOES[1] };
export const JAW = [0, 4.7, 3.4];
export const EAR = [2.9, 9.9, 0.6];
/** What closes over his eyes turns on this. */
export const LID_AT = [0, 8.3, 4.5];
/** Where his fingers bend, below the wrist, and how far it is from there to their points. */
export const FINGER = [0, -4.1, 0];
export const CLAW = 8.4;
export const TAIL_AT = [0, 3, -3.8];
export const TAIL = [7, 7.2, 7, 6.4];
/** Where his horn hangs, on the left of him, and where in it he blows: from the ring it hangs by. */
export const HORN_AT = [-6.4, 0.6, -0.6];
export const HORN = { mouth: [0, -2.2, 8.6], grip: [0, -9.9, 0.6] };
/** How far one link of the chain is from the next; and where on his arm it comes from, from the elbow. */
export const LINK = 3.1;
export const STAPLE = [2.9, -12, -1.6];
const H = { hard: true };
const K = 1.8;
const FINE = 2.1;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const PELT = [0x0c0e16, 0x171c29, 0x272e3e, 0x3b4559, 0x56637a, 0x7f8da6];
const PALE = [0x39435a, 0x5a6880, 0x8292aa, 0xacb9cc, 0xd2dbe8, 0xf0f4fb];
/** A lock of him: slate at the root and silver at the end. */
const LOCK = [0x0f121d, 0x1c2333, 0x333e55, 0x586884, 0x8d9fba, 0xd0ddf0];
const SCARLET = [0x16030a, 0x2b060d, 0x460a13, 0x620f19, 0x7f1720, 0xa32a30];
const VELVET = [0x07070c, 0x11101a, 0x1f1d2a, 0x35323f, 0x55515e];
const LINED = [0x0d0b12, 0x1b1722, 0x2d2634];
const SILVER = [0x1e2331, 0x3b4359, 0x626d88, 0x929fba, 0xc6d0e2, 0xf2f6fd];
const BUFF = [0x1e1914, 0x383027, 0x584c3e, 0x7a6b58, 0x9c8c76, 0xbfb09a];
const LEATHER = [0x0d0806, 0x1e130d, 0x352218, 0x523727, 0x74523a];
const GOLD = [0x241505, 0x4b2f0b, 0x7c5214, 0xae7d24, 0xdcae48, 0xf8e39a];
const HIDE = [0x0c0b12, 0x191823, 0x2a2937, 0x413f50, 0x5f5c70];
const GUM = [0x24070f, 0x471220, 0x74222f, 0x9e3c48];
const TONGUE = [0x54182a, 0x833046, 0xae5062, 0xd37c88];
const TOOTH = [0x6a6250, 0x988e76, 0xc6bca2, 0xe8e0ca, 0xfcf8ec];
const CLAWS = [0x0b0b12, 0x1c1e2a, 0x363c4e, 0x66708a, 0xaab6cc, 0xe8eefa];
const LINEN = [0x4a4640, 0x7c766c, 0xaaa396, 0xd0c9ba, 0xece7da];
const SKIN = [0x5c3c30, 0x865c48, 0xb08466, 0xd2a888, 0xe8c8ac];
const GREY = [0x3e3c44, 0x6a6872, 0x9a98a2, 0xc6c4cc, 0xe8e7ec];
const lights = (list) => list.map((c) => c | GLOW);
const EYES = lights([0xffffff, 0xcfe6ff, 0x7fbcff, 0x2f62b8]);
/** The moon, and what it falls on. */
const MOON = lights([0x8fa6cc, 0xb4c8e6, 0xd6e4f8, 0xf4f9ff]);

const LIGHT = { base: 0.48, top: 0.28, front: 0.06, fold: 0.34, mottle: 0.14 };
/** His coat: slate, and silver where he is turned to the light; `pale` how far it has gone. */
const pelt = (q, run, round, { size = 2.3, wide = 1.3, lip = 0.42, more = 0, pale = 0 } = {}) => {
  const light = pale > 0 && 0.24 + 0.52 * vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 1301) < pale;
  return fur(q, run, round, { ramp: light ? PALE : PELT, size, wide, lip, more: more + (light ? -0.04 : 0), tip: light ? 0.2 : 0.3, seed: 31, light: LIGHT });
};
const lock = (q, ramp = LOCK, from = 0.08) => { if (q.d > 0) return 0; const t = q.shape.along(q.x, q.y, q.z); return toneAt(ramp, clamp01(from + 0.74 * t ** 1.4 + 0.2 * q.ny - 0.2 * q.crease + (vnoise(q.x * 2, q.y * 2, q.z * 2, 1303) - 0.5) * 0.18)); };
const scarlet = (q, more = 0) => (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 1305) > 0.68 ? cloth(SCARLET, q, more - 0.16) : cloth(SCARLET, q, more));
const velvet = (q, more = 0) => cloth(VELVET, q, more - 0.06);
const silver = (q, more = 0) => metal(SILVER, q, more);
const gold = (q, more = 0) => metal(GOLD, q, more);
const leather = (q, more = 0) => hide(LEATHER, q, more);
const claw = (q) => { const t = q.shape.along(q.x, q.y, q.z); return toneAt(CLAWS, clamp01(0.1 + 0.8 * t ** 1.3 + 0.24 * q.ny)); };
const tooth = (q) => toneAt(TOOTH, clamp01(0.36 + 0.56 * q.shape.along(q.x, q.y, q.z) + 0.1 * q.ny));
const nap = (q, more = 0) => toneAt(HIDE, lit(q, more, { base: 0.48, top: 0.3, fold: 0.4, size: 0.9 }));
const paints = (o, other) => (q) => { const f = o[q.tag]; return f ? (q.d > 0 ? 0 : f(q)) : other(q); };

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const ROWS = [[-3.6, 0, 0, 3.7, 2.9, 3.1], [0.6, 0, 0, 3.8, 3, 3.2], [4.6, 0, 0.2, 5.6, 5, 4.2], [9.4, 0, 0.5, 7.6, 7.3, 5], [13.4, 0, 0.4, 7.7, 6.7, 5.3], [16.4, 0, 0.9, 5.8, 4.9, 4.9], [19, 0, 2.2, 3.9, 3.6, 4]];
const TRUNK = loft('fur', 'y', ROWS);
const BRAWN = pair(ell('fur', [6.7, 14, -0.2], [3.9, 4.6, 4.7]));
const skin = (x, y, z) => min(TRUNK.d(x, y, z), BRAWN.d(x, y, z) + 0.5);
/** A place on the skin of him: `a` round him from his breastbone, to his right, `y` up it, `out` from it. */
const onSkin = (a, y, out = 0) => {
  let i = 0;
  while (i < ROWS.length - 2 && y > ROWS[i + 1][0]) i++;
  const k = clamp01((y - ROWS[i][0]) / (ROWS[i + 1][0] - ROWS[i][0]));
  const [, , cz, rx, rf, rb] = ROWS[i].map((v, j) => v + (ROWS[i + 1][j] - v) * k);
  return [sin(a) * (rx + out), y, cz + cos(a) * ((cos(a) > 0 ? rf : rb) + out)];
};
const about = (x, z) => atan2(x, z - 0.4);
/** The coat: cut away in front from the breast to the hip; and it has come apart down his back. Below 0 where it still is. */
const front = (y) => 0.3 + 0.026 * max(0, 13 - y);
const burst = (y) => 1 + 0.12 * y + 1.2 * (vnoise(y * 0.7, 0, 5, 1307) - 0.4) + 0.5 * wave(y, 1.9);
const slit = (x, y, z) => (x > 0 ? min(...[0, 1, 2].map((i) => abs(y - 4.4 - i * 1.8 + 1.5 * (about(x, z) - 1.5)) - 0.4 * clamp01(1.4 - abs(about(x, z) - 1.6) * 1.9))) : 9);
const edge = (x, y, z) => (front(y) - abs(about(x, z))) * 6;
const whole = (x, y, z) => max(z < 0 ? burst(y) - abs(x) : -9, edge(x, y, z), -2.4 - y, y - 16.6, -slit(x, y, z) * 2);
const FROGS = [3.2, 6, 8.8, 11.6];
const strapAt = (x, y) => abs(y - 7 - 1.33 * x) / 1.664;
/** The collar they had on him: round the root of his neck, lower before than behind, and sprung. */
const NECK = { at: [0, 18.9, 1.9], tilt: 0.34, r: 6.7 };
const ringed = (x, y, z) => { const [Y, Z] = [y - NECK.at[1], z - NECK.at[2]]; const [c, s] = [cos(NECK.tilt), sin(NECK.tilt)]; return [hypot(x, Z * c - Y * s), Y * c + Z * s, atan2(x, Z * c - Y * s)]; };
const collar = { tag: 'collar', hard: true, d: (x, y, z) => { const [r, v, a] = ringed(x, y, z); return max(abs(r - NECK.r) - (abs(v) > 1.2 ? 0.75 : 0.5), abs(v) - 1.8, (0.3 - abs(a)) * NECK.r); } };
const stud = (a) => { const [c, n] = [cos(NECK.tilt), sin(NECK.tilt)]; const [x, z] = [sin(a), cos(a)]; return horn('stud', [x * NECK.r, NECK.at[1] - z * NECK.r * n, NECK.at[2] + z * NECK.r * c], [x, -z * n, z * c], 2.6, 0.9); };
const hackles = [];
for (let i = 0; i < 11; i++) {
  const y = i ? 17.2 - i * 1.6 : 21;
  const long = 8.6 * sin(clamp01((i + 1.6) / 11) * PI * 0.8 + 0.5) + 0.7 * (i % 3);
  const back = -([1.8, 4.8, 5.2, 5.2, 5, 4.7, 4.4, 4.1, 3.7, 3.3, 3.1][i]) + 1.2;
  hackles.push(horn('lock', [(i & 1 ? 0.4 : -0.4), y, back], [(i & 1 ? 0.08 : -0.08), -0.3, -1], long, 1.2, [0, -1.6, 0]));
  for (const s of [-1, 1]) hackles.push(horn('lock', [s * 1.7, y - 0.8, back + 0.5], [s * 0.5, -0.4, -0.9], long * 0.78 - (i + (s > 0 ? 1 : 0)) % 2, 1.05, [0, -1.4, 0]));
}
const ruff = [];
for (let i = 0; i < 13; i++) {
  const a = (i / 13) * PI * 2 + 0.24;
  if (cos(a) < -0.86) continue;
  const [r, y] = [5.6, 14.9 - 2.5 * cos(a)];
  ruff.push(horn(cos(a) > 0.1 ? 'white' : 'lock', [sin(a) * r, y - 0.8, 1.6 + cos(a) * r], [sin(a) * 0.5, -1, cos(a) * 0.34], 4.2 + (i % 3) * 0.7, 1.15, [0, -0.6, 0]));
}
const ribs = [0, 1, 2, 3].flatMap((i) => both((s) => [path('rib', [0.14, 0.42, 0.78, 1.16].map((a) => onSkin(a * s, 9.6 - i * 2 + (a - 0.14) * 0.6 - 0.9 * a * a, 0.02)), 0.72, 0.6, H)]));
const chest = () => ({
  K, box: [-12, 12, -4.4, 23.6, -14, 11.6], blend: 1.3, shell: 0.45, core: PELT[0],
  shapes: [
    TRUNK, BRAWN, pair(ell('fur', [3.1, 12.6, 4.9], [3.3, 3.2, 2.3])), path('fur', [[0, 14.6, 0.8], [0, 19, 2.8]], 4.8, 4), ...ribs,
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(skin(x, y, z) - 0.72) - 0.42, whole(x, y, z)) },
    { tag: 'bound', hard: true, d: (x, y, z) => { const w = whole(x, y, z); const e = edge(x, y, z); return max(abs(skin(x, y, z) - 0.9) - 0.6, e < -0.7 ? 1 : -9, abs(w + 0.24) - 0.36); } },
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(skin(x, y, z) - 1.4) - 0.36, strapAt(x, y) - 0.95, -2 - y) },
    { tag: 'buckle', hard: true, d: (x, y, z) => { const [u, v] = [(x * 0.6 + (y - 6.6) * 0.8), (x * 0.8 - (y - 6.6) * 0.6)]; return max(max(abs(u) - 1.5, abs(v) - 1.4), -max(abs(u) - 0.8, abs(v) - 0.75), abs(skin(x, y, z) - 1.9) - 0.4, 2 - z); } },
    // Frogs of silver cord across the breast, and a button to each; one of them gone.
    ...FROGS.flatMap((y, i) => both((s) => (s < 0 && i === 1 ? [] : [path('cord', [0.12, 0.5, 0.92].map((a) => onSkin(s * (front(y) + a), y + 0.1 * a, 1.25)), 0.42, 0.3, H), ell('button', onSkin(s * (front(y) + 0.16), y, 1.5), [0.8, 0.8, 0.8], H)]))),
    // The stand of his coat collar, and the stock at his throat, undone.
    { tag: 'stand', hard: true, d: (x, y, z) => { const r = hypot(x * 0.95, z - 0.9); return max(abs(r - 7.1 - (y - 15.4) * 0.12) - 0.42, abs(y - 16.8 - 0.24 * -z * 0.4) - 1.8, (1.1 - abs(atan2(x, z - 0.9))) * 5, (abs(atan2(x, z - 0.9)) - 2.55) * 5); } },
    collar, ...[0.62, 1.2, 1.8, 2.4, 3, 3.6, 4.2, 4.8, 5.4].map(stud), path('staple', [[-2.2, 16.2, 8.4], [-3.1, 14.9, 9.4], [-4, 16.4, 7.4]], 0.46, 0.46, H),
    ...ruff, ...hackles,
    ...both((s) => [0, 1, 2, 3].map((i) => horn('white', [s * (0.6 + (i % 2) * 1.5), 13.4 - i * 1.7, 6.6 + 0.24 * i - 0.12 * i * i], [s * 0.2, -1, 0.4], 4.4 - i * 0.5, 1.15, [0, 0, -0.8]))),
    // Out at the shoulder that has no sleeve.
    ...[0, 1, 2, 3].map((i) => horn('lock', [8.6, 16.4 - i * 0.5, 3 - i * 2.2], [1, 0.2 - i * 0.1, 0.4 - i * 0.36], 4.4, 1.05, [0, -1.6, 0])),
  ],
  paint: paints({
    lock, white: (q) => lock(q, PALE, 0.2), rib: (q) => toneAt(PALE, clamp01(lit(q, -0.14))), collar: (q) => (abs(ringed(q.x, q.y, q.z)[1]) > 1.2 ? silver(q, -0.08) : leather(q, -0.04)), stud: (q) => silver(q, 0.1), staple: silver, buckle: silver, cord: (q) => silver(q, -0.12), button: (q) => silver(q, 0.08), bound: (q) => silver(q, -0.1),
    strap: (q) => (abs(strapAt(q.x, q.y) - 0.62) < 0.1 ? LEATHER[4] : leather(q, 0.02)), stand: (q) => (q.y > 18 ? silver(q, -0.1) : velvet(q)),
    coat: (q) => {
      const { x, y, z } = q;
      if (skin(x, y, z) < 0.5 && whole(x, y, z) > -0.5) return LINED[1];
      // Faced with velvet as far as the breast; and patched, once, by somebody who cared how it looked.
      if (edge(x, y, z) > -2 && y > 4 && z > 0) return velvet(q, 0.02);
      return scarlet(q, 0.1 * (wave(about(x, z) * 6 + 0.2 * y, 2.6) - 0.5));
    },
  }, (q) => {
    const { x, y, z } = q;
    const under = clamp01((z - 2.2) / 3) * clamp01((6 - abs(x)) / 3);
    return pelt(q, -y - 0.3 * z, about(x, z) * 6, { pale: 0.9 * under, more: 0.02 });
  }),
});

const LOIN = loft('cloth', 'y', [[-5.2, 0, -0.7, 2.4, 2, 2.6], [-2, 0, -0.6, 4.9, 3.4, 4.5], [1.4, 0, -0.3, 4.9, 3.6, 4.4], [5, 0, 0, 4.1, 3.2, 3.5]]);
const hips = () => ({
  K, box: [-6.8, 6.8, -6.4, 5.4, -7.4, 5.8], blend: 1.3, shell: 0.4, core: BUFF[0],
  shapes: [
    LOIN, pair(ell('cloth', [3.4, -0.8, -0.7], [2.8, 3.4, 3.7])), path('fur', [[0, 2.4, -2], [0, 3.2, -5]], 2.6, 2.1), ...[0, 1, 2].map((i) => horn('lock', [0, 4 - i * 0.6, -3.2 - i * 0.3], [0, 0.1 - 0.3 * i, -1], 2.6, 0.95)),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(LOIN.d(x, 3, z) - 0.5) - 0.5, abs(y - 2.8) - 1.05) },
    // A crescent for a buckle.
    { tag: 'moon', hard: true, d: (x, y, z) => max(hypot(x, y - 2.8) - 1.9, 1.35 - hypot(x - 0.7, y - 3.3), abs(z - 4.6) - 0.5) },
    // The knife is gone; that is where it was.
    path('sheath', [[5.2, 2.2, 1.4], [6, -4.6, 0.6]], 0.85, 0.6, H), path('tip', [[5.8, -3.6, 0.7], [6, -5.4, 0.5]], 0.9, 0.5, H),
  ],
  paint: paints({ lock, belt: (q) => (abs(abs(q.y - 2.8) - 0.7) < 0.12 ? LEATHER[4] : leather(q)), moon: (q) => silver(q, 0.12), sheath: leather, tip: silver }, (q) => {
    if (q.tag === 'fur') return pelt(q, -q.y, q.x * 1.4);
    if (q.d > 0) return 0;
    return abs(abs(q.x) - 1.5) < 0.16 && q.z > 0 && q.y > -3.4 ? BUFF[1] : cloth(BUFF, q, -0.02);
  }),
});

/** The tails of his coat: as far as his knee, once. */
const hem = (a, y) => -20 + 4.4 * vnoise(a * 2.4, 0, 9, 1309) + 2 * wave(a * 5, 2.7) - y;
const FROM = 1.12;
const tails = () => ({
  K: 1.7, box: [-11.4, 11.4, -21.4, 2.6, -11, 5.4], blend: 0.1, core: SCARLET[0],
  shapes: [
    { tag: 'cloth', hard: true, d: (x, y, z) => { const a = atan2(x, z + 0.6); const flare = 0.5 + 0.2 * max(0, 2 - y) + 0.34 * sin(a * 9 + y * 0.2); return max(abs(LOIN.d(x, max(y, -1.4), z) - flare - 0.4) - 0.42, hem(a, y), y - 2.4, (FROM + 0.02 * max(0, -y) - abs(a)) * 5, (abs(a) - 2.7 - 0.02 * y) * 5); } },
    pair(slab('flap', [5.8, -3, 0.6], [1.6, 1, 2.3], 0.3)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const a = atan2(q.x, q.z + 0.6);
    if (q.tag === 'flap') return abs(q.y + 3.7) < 0.24 ? SILVER[2] : scarlet(q, 0.1);
    const flare = 0.9 + 0.2 * max(0, 2 - q.y) + 0.34 * sin(a * 9 + q.y * 0.2);
    if (LOIN.d(q.x, max(q.y, -1.4), q.z) < flare - 0.06) return toneAt(LINED, lit(q));
    const ends = min(abs(hem(a, q.y) + 0.9), abs((FROM + 0.02 * max(0, -q.y) - abs(a)) * 5 + 0.7));
    if (ends < 0.4 && vnoise(a * 9, q.y, 3, 1311) > 0.3) return silver(q, -0.14);
    return scarlet(q, 0.18 * (wave(a * 7 + 0.05 * q.y, 1.5) - 0.5));
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYE = [2.35, 8.3, 6.1];
const eyeAt = (x, y, z) => hypot((abs(x) - EYE[0]) * 0.8, y - EYE[1] - (abs(x) - EYE[0]) * 0.42, (z - EYE[2]) * 0.8);
const TOP = loft('fur', 'z', [[1.6, 0, 7, 4.1, 3.4, 2.6], [5, 0, 6.7, 3.6, 2.9, 2.2], [7.6, 0, 6.2, 2.75, 2.2, 1.8], [11, 0, 5.9, 2.35, 1.8, 1.6], [14.4, 0, 5.7, 1.95, 1.5, 1.3]]);
/** The new moon, on his brow. */
const SKULL = ell('fur', [0, 7.6, 1.6], [4, 3.6, 4.5]);
const FOREHEAD = ell('fur', [0, 9.7, 3.5], [2.9, 2.7, 3.1]);
const brow = { tag: 'moon', hard: true, d: (x, y, z) => { const v = (y - 11.4) * 0.8 - (z - 5.4) * 0.6; return max(hypot(x, v) - 1.9, 1.55 - hypot(x, v - 1), abs(FOREHEAD.d(x, y, z) - 0.2) - 0.55, 3.4 - z); } };
const head = () => {
  const mane = [];
  for (let i = 0; i < 6; i++) {
    const [y, z] = [[10.6, 0.2], [9.8, -1.8], [8.2, -3.2], [6, -4], [3.6, -4.3], [1.2, -4.6]][i];
    mane.push(horn('lock', [0, y, z], [0, 0.66 - i * 0.24, -1], 5.2 + i * 0.6, 1.2, [0, -1, 0]));
    for (const s of [-1, 1]) mane.push(horn('lock', [s * (1.8 + i * 0.12), y - 0.6, z + 0.3], [s * 0.55, 0.46 - i * 0.22, -1], 4.6 + i * 0.6 - ((i + (s > 0 ? 1 : 0)) % 2), 1.1, [0, -1, 0]));
  }
  return {
    K: FINE, box: [-9.6, 9.6, -5.6, 14.6, -12, 18.6], blend: 1, shell: 0.36, core: PELT[0],
    shapes: [
      path('fur', [[0, -3.2, -1.6], [0, 1.6, -0.6], [0, 5.4, 0.4]], 4.3, 3.7), SKULL, FOREHEAD, brow, less(TOP, slab('', [0, 3.3, 8.6], [1.6, 1.9, 6.4], 0.4)),
      pair(ell('fur', [3.4, 5.4, 2], [2.3, 3, 3.3])), pair(path('fur', [[0.6, 9.4, 7], [2.4, 10.1, 6.2], [4, 9.1, 3.8]], 0.95, 1.05)),
      pair(path('lip', [[3, 4.6, 4.8], [2.5, 4.1, 9], [1.8, 4.5, 13.2]], 0.7, 0.55, H)), pair(path('fur', [[1.9, 7.1, 8], [1.9, 6.7, 11.4]], 0.8, 0.6)),
      // His nose is wrinkled up from his teeth.
      ...both((s) => [0, 1, 2].map((i) => path('fold', [[s * 0.4, 8 - i * 0.14, 8.8 + i * 1.4], [s * 2.1, 6.8 - i * 0.1, 9.5 + i * 1.4]], 0.42, 0.3, H))),
      pair(ell('eye', EYE, [0.95, 0.72, 0.95], { hard: true, rot: [0, 0, 0.32] })), ell('nose', [0, 6.7, 15.2], [1.65, 1.25, 1.1], H), path('gum', [[0, 5, 4], [0, 5.2, 12.6]], 1.3, 1.1, H),
      ...both((s) => [
        horn('tooth', [s * 1.6, 4.9, 12.5], [s * 0.1, -1, 0.12], 3.3, 0.62, [0, 0, -0.6]), horn('tooth', [s * 0.55, 4.8, 13.9], [0, -1, 0.1], 1.1, 0.38), ...[0, 1, 2, 3].map((i) => horn('tooth', [s * (2 + i * 0.13), 4.6, 10.6 - i * 1.6], [s * 0.05, -1, 0], i === 2 ? 1.9 : 1.1, 0.5)),
        ...[0, 1, 2].map((i) => horn('white', [s * (3.3 + i * 0.3), 6.4 - i * 1.8, 2.4 - i * 1], [s * 0.95, -0.4 - i * 0.14, -0.7], 4 + (i & 1), 1.1, [0, -0.8, 0])),
      ]),
      ...mane,
    ],
    paint: paints({
      tooth, lock, moon: () => MOON[3], white: (q) => lock(q, PALE, 0.24), gum: (q) => toneAt(GUM, lit(q, 0.1)), nose: (q) => (hypot(abs(q.x) - 0.85, q.y - 6.5) < 0.42 && q.z > 15.6 ? 0x040409 : nap(q, 0.04)), lip: (q) => nap(q, 0.02), fold: (q) => toneAt(PELT, lit(q, 0.1)),
      eye: (q) => EYES[q.y > EYE[1] + 0.26 ? 2 : abs(abs(q.x) - 2.5) < 0.36 ? 0 : 1],
    }, (q) => {
      const { x, y, z } = q;
      if (z > 4 && eyeAt(x, y, z) < 1.45) return q.d > 0 ? 0 : HIDE[0];
      if (y < 5.1 && z > 4.6 && abs(x) < 1.9) return q.d > 0 ? 0 : toneAt(GUM, lit(q, -0.1));
      // A mask: pale along the jaw, dark over the eyes and down the ridge of his nose.
      const mask = clamp01((6.7 - y) / 1.4) * clamp01((z + 1) / 3);
      const fine = z > 4;
      return pelt(q, fine ? -z * 1.1 : -y * 0.4 - z, fine ? atan2(x, y - 5) * 4 : atan2(x, y - 6) * 4.4, { size: fine ? 1.5 : 2.2, wide: fine ? 0.9 : 1.3, lip: fine ? 0.14 : 0.4, pale: mask, more: z > 4 && y > 9.2 && y < 10.6 ? 0.12 : 0 });
    }),
  };
};
const jaw = () => ({
  K: FINE, box: [-3.4, 3.4, -5, 4.4, -2, 13], blend: 0.9, shell: 0.2, core: PALE[0],
  shapes: [
    loft('fur', 'z', [[-1.4, 0, -0.8, 2.6, 1.2, 2], [2.6, 0, -1, 2.4, 0.9, 1.8], [6.4, 0, -0.9, 2, 0.8, 1.4], [9.6, 0, -0.5, 1.55, 0.7, 1.1]]), path('tongue', [[0, -0.1, 0.6], [0, 0.5, 5.4], [0, 0.1, 8.6]], 1.25, 0.85, { flat: 1.3, hard: true }),
    ...both((s) => [horn('tooth', [s * 1.25, -0.2, 8.9], [s * 0.14, 1, 0.08], 2.7, 0.54), ...[0, 1, 2, 3].map((i) => horn('tooth', [s * (1.6 + i * 0.12), -0.2, 7.3 - i * 1.5], [s * 0.04, 1, 0], i === 2 ? 1.5 : 1, 0.45)), horn('white', [s * 0.8, -1.8, 5.8], [s * 0.1, -1, -0.4], 2.6, 0.8), horn('white', [s * 1.5, -1.6, 2.4], [s * 0.3, -1, -0.5], 3.2, 0.9)]),
  ],
  paint: paints({ tooth, white: (q) => lock(q, PALE, 0.24), tongue: (q) => (abs(q.x) < 0.16 ? TONGUE[0] : toneAt(TONGUE, lit(q, 0.06))) }, (q) => (q.y > -0.3 && q.ny > 0.3 ? (q.d > 0 ? 0 : toneAt(GUM, lit(q, -0.06))) : pelt(q, -q.z * 1.1, q.x * 1.3, { size: 1.5, wide: 0.9, lip: 0.14, pale: 1 }))),
});
/** Long ones; and the right of them has been in somebody's teeth. */
const ear = (s) => () => ({
  K: FINE, box: [-3.6, 3.6, -1.8, 10.6, -4, 2.4], blend: 0.4, shell: 0.2, core: PELT[0],
  shapes: [
    less(path('fur', [[0, -0.8, 0], [s * 0.8, 3, -0.2], [s * 1.7, 7.4, -1.2]], 2.6, 0.24, { flat: 1 }), path('', [[0, 0.4, 2], [s * 0.8, 3.2, 1.5], [s * 1.5, 6.2, 0.2]], 1.8, 0.2), ...(s > 0 ? [ell('', [3.4, 3.8, -0.4], [1.5, 0.8, 2.4]), ell('', [3.4, 5.6, -0.8], [1.3, 0.6, 2.4])] : [])),
    ...(s < 0 ? [{ tag: 'ring', hard: true, d: (x, y, z) => hypot(hypot(x + 2.7, y - 2.6) - 0.9, z + 0.2) - 0.3 }] : []), horn('white', [s * 0.4, 0.6, 1.1], [s * 0.3, 1, 0.3], 3.4, 0.6),
  ],
  paint: paints({ ring: (q) => silver(q, 0.16), white: (q) => lock(q, PALE, 0.2) }, (q) => (q.nz > 0.15 && q.d < 0.05 && abs(q.x - s * 0.22 * q.y) < 1.8 - 0.2 * q.y ? toneAt(HIDE, lit(q, 0.06)) : pelt(q, q.y, q.x, { size: 1.6, wide: 0.9, lip: 0.14, more: 0.06 }))),
});
const lids = () => ({ K: FINE, box: [-4.6, 4.6, -1.4, 1.4, 0, 3.4], blend: 0.2, core: HIDE[0], shapes: [pair(ell('lid', [EYE[0], 0, 1.7], [1.5, 1, 0.7], { hard: true, rot: [0, 0, 0.32] }))], paint: (q) => (q.d > 0 ? 0 : nap(q, 0.12)) });

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const limb = (rows, box, { tufts = [], more = [], pale = () => 0, tags = {}, own = null } = {}) => ({
  K, box, blend: 1.1, shell: 0.42, core: PELT[0], shapes: [loft('fur', 'y', rows), ...tufts.map(([p, d, len, r = 0.95]) => horn('lock', p, d, len, r, [0, -0.8, 0])), ...more],
  paint: paints({ lock, ...tags }, (q) => own?.(q) ?? pelt(q, -q.y, atan2(q.x, q.z) * 3.6, { pale: pale(q.y, q) })),
});
const ARM = [[-13.4, 0, 0, 2.1, 2.2, 2.3], [-9, 0, 0.1, 2.9, 3.1, 3.2], [-3.6, 0, 0, 3.7, 3.8, 4], [0.8, 0, 0, 3.3, 3.4, 3.7], [3.4, 0, 0, 1.4, 1.6, 1.7]];
const FORE = [[-13.6, 0, 0, 1.8, 1.85, 1.9], [-9.6, 0, 0, 2.15, 2.3, 2.5], [-4.2, 0, -0.1, 3, 3, 3.5], [-0.4, 0, 0, 2.8, 2.7, 3.1], [1.8, 0, 0, 1.6, 1.6, 1.7]];
/** Something worn over a limb: `t` how far off it, from `top` down to where it ends. */
const worn = (tag, rows, t, top, ends, w = 0.45) => { const L = loft('', 'y', rows); return { tag, hard: true, d: (x, y, z) => max(abs(L.d(x, max(-13, min(1, y)), z) - t - 0.16 * sin(y * 1.7 + atan2(x, z) * 2)) - w, y - top, ends(atan2(x, z), y) - 0) }; };
/** The right of them is bare: of the sleeve there is what the stitches held. The left has all of it. */
const arm = (s) => () => (s > 0
  ? limb(ARM, [-5.2, 5.6, -15, 5, -8.6, 5.2], {
    tufts: [[[0, -10.4, -2], [0, -0.7, -1], 4], [[0.8, -8, -2.4], [0.2, -0.8, -1], 4], [[-0.6, -5.8, -2.8], [-0.1, -0.8, -1], 4.2], [[2.4, -3.4, -2], [0.7, -0.9, -0.7], 4], [[3, -3, 1], [0.9, -1, 0.1], 3.6]],
    more: [worn('rag', ARM, 0.55, 3, (a, y) => -0.2 + 3.4 * vnoise(a * 2.2, 0, 2, 1313) - 2.4 * wave(a * 4, 2.1) - y)], tags: { rag: (q) => (q.y < 0.6 && wave(atan2(q.x, q.z) * 6, 1.2) > 0.8 ? SCARLET[0] : scarlet(q)) },
  })
  : { K, box: [-5.8, 5.4, -14.6, 5, -6.4, 5.6], blend: 1, shell: 0.4, core: SCARLET[0],
    shapes: [loft('cloth', 'y', ARM.map((r) => [r[0], r[1], r[2], r[3] + 0.7, r[4] + 0.7, r[5] + 0.6])), ell('cloth', [-0.6, 1.4, 0], [3.9, 3, 4.2]), path('cord', [[-1.4, 4.1, -3], [-3.6, 3, 0], [-1.4, 4.1, 3]], 0.5, 0.5, H), path('cord', [[-2.4, 3.5, 2.2], [-4.6, 0.4, 2.2], [-4.2, 2.6, -2.2]], 0.36, 0.36, H)],
    paint: paints({ cord: (q) => (wave(q.x + q.y + q.z, 0.9) > 0.7 ? SILVER[1] : silver(q, 0.06)) }, (q) => {
      if (q.d > 0) return 0;
      // The seam has gone where he bends it.
      if (q.z < 0 && abs(q.x + 0.3 * sin(q.y * 2)) < 0.6 + 0.7 * vnoise(q.y, 1, 1, 1315) && q.y < -4) return PELT[3];
      return scarlet(q, 0.16 * (wave(q.y + 0.5 * sin(atan2(q.x, q.z) * 2), 2.4) - 0.5));
    }) });
/** Round and round the right one goes the chain; and there is a great turned-back cuff to the left, with a wolf's arm out of it. */
const wound = Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * PI * 2 * 3.2; const y = -10.2 + 7 * (i / 72); const r = 2.85 + 0.6 * clamp01((y + 10) / 5); return [sin(a) * r, y, cos(a) * r * 1.05 - 0.2]; });
const along = (x, y, z) => atan2(x, z) * 3 + y;
const fore = (s) => () => limb(FORE, [-5.4, 5.4, -14.6, 3, -7.8, 5.4], {
  pale: (y) => 0.8 * clamp01((-y - 6) / 7),
  tufts: s > 0 ? [0, 1].map((i) => [[i ? -0.6 : 0.6, -0.6 - i * 0.9, -2.9], [0, -0.6, -1], 4 - i * 0.6]) : [0, 1, 2].map((i) => [[(i - 1) * 1.1, -8.8 - i * 0.4, -1.8], [(i - 1) * 0.3, -0.9, -0.8], 3.4, 0.8]),
  more: s > 0
    ? [
      { ...path('chain', wound, 0.72, 0.72, H) }, { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.7) - 0.5, abs(y + 12) - 1.25) }, { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.9) - 0.6, abs(abs(y + 12) - 1.1) - 0.3) },
      path('cuff', [[2.2, -11.4, -1.6], [3.8, -11.6, -2.6], [2.4, -12.6, -2]], 0.46, 0.46, H),
    ]
    : [worn('sleeve', FORE, 0.75, 2.4, (a, y) => -7 - y), { tag: 'turned', hard: true, d: (x, y, z) => max(abs(hypot(x, z * 0.96) - 4.1 + 0.1 * (y + 6)) - 0.5, abs(y + 6.2) - 2.2) }, ...[0, 1, 2].map((i) => ell('button', [-4.6, -6.2, (i - 1) * 2], [0.7, 0.8, 0.8], H))],
  tags: {
    chain: (q) => (wave(along(q.x, q.y, q.z), 1.7) > 0.62 ? SILVER[0] : silver(q, -0.06)), cuff: (q) => (abs(abs(q.y + 12) - 0.6) < 0.16 ? SILVER[1] : silver(q, 0.1)), button: (q) => silver(q, 0.16),
    sleeve: (q) => scarlet(q, 0.14 * (wave(q.y, 1.9) - 0.5)), turned: (q) => (abs(abs(q.y + 6.2) - 1.9) < 0.34 ? silver(q, -0.06) : velvet(q, 0.06)),
  },
});
const ROW = [-2.05, -0.7, 0.7, 2.05];
const hand = (s) => () => ({
  K: FINE, box: [-3.8, 3.8, -7.4, 2.2, -3.8, 6], blend: 0.7, shell: 0.28, core: PELT[0],
  shapes: [
    ell('fur', [0, -0.4, 0], [1.75, 2.2, 1.85]), ell('fur', [s * 0.2, -2.6, 0], [1.45, 2.3, 2.65]), ell('pad', [-s * 1.2, -3.2, 0], [0.7, 1.4, 1.6], H), horn('lock', [s * 1.2, -1, -0.6], [s * 0.3, -1, -0.5], 2.8, 0.7),
    path('fur', [[-s * 0.3, -1.4, 1.7], [-s * 0.8, -3, 3.4], [-s * 1, -4.2, 4]], 0.9, 0.72), path('claw', [[-s * 1, -3.9, 3.9], [-s * 1.4, -5.6, 4.7], [-s * 2.8, -7, 4.7]], 0.62, 0.16, H),
  ],
  paint: paints({ claw, lock, pad: (q) => nap(q, 0.04) }, (q) => pelt(q, -q.y, q.z * 1.2 + q.x, { size: 1.5, wide: 0.9, lip: 0.16, pale: 0.5 })),
});
/** Four fingers, and a sickle on each. */
const claws = (s) => () => ({
  K: FINE, box: [-4.2, 2.6 + 1, -CLAW - 0.4, 1.4, -4.4, 4.4].map((v, i) => (i === 0 ? (s > 0 ? -4.4 : -2.2) : i === 1 ? (s > 0 ? 2.2 : 4.4) : v)), blend: 0.6, shell: 0.2, core: PELT[0],
  shapes: ROW.flatMap((z, i) => {
    const n = i % 3 ? 1 : 0.9;
    return [path('fur', [[s * 0.2, 0.4, z * 0.94], [s * 0.5, -1.8 * n, z * 1.24], [-s * 0.3, -3.9 * n, z * 1.42]], 0.98, 0.76), ell('pad', [-s * 0.8, -3.4 * n, z * 1.38], [0.55, 0.85, 0.6], H), path('claw', [[-s * 0.1, -3.6 * n, z * 1.42], [-s * 0.3, -5.6 * n, z * 1.54], [-s * 1.4, -7.4 * n, z * 1.6], [-s * 2.8, -CLAW * n, z * 1.6]], 0.7, 0.14, H)];
  }),
  paint: paints({ claw, pad: (q) => nap(q, 0.04) }, (q) => pelt(q, -q.y, q.z * 1.2 + q.x, { size: 1.4, wide: 0.9, lip: 0.14, pale: 0.4 })),
});
const THIGH = [[-13.8, 0, 0.3, 1.8, 2.1, 1.9], [-8.4, 0, 0.4, 2.7, 3.4, 2.8], [-3, 0, 0.2, 3.5, 4.4, 4], [0.8, 0, 0, 3.4, 4, 4.1], [3.4, 0, 0, 1.9, 2.2, 2.2]];
const thigh = (s) => () => limb(THIGH, [-5.2, 5.2, -15.2, 5, -7.4, 6], {
  tufts: [[[s * 0.6, -11, -1.6], [s * 0.1, -1, -0.6], 3.2, 0.8], [[-s * 0.7, -10.6, -1.5], [0, -1, -0.7], 3, 0.8]],
  more: [ell('breeches', [0, 0.3, 0], [4, 3.4, 4.6], H), worn('breeches', THIGH, 0.3, 0.8, (a, y) => -13.4 + 2.4 * vnoise(a * 2, s, 4, 1317) + 1.8 * wave(a * 4, 2.3) - y, 0.6)],
  tags: { breeches: (q) => (abs(abs(atan2(q.x * s, q.z)) - 1.6) < 0.07 ? BUFF[0] : cloth(BUFF, q, -0.02 + (q.y < -8 ? -0.12 : 0))) },
});
const shin = (s) => () => limb([[-12.8, 0, -0.3, 1.3, 1.25, 1.5], [-8.4, 0, -0.3, 1.6, 1.6, 1.9], [-3, 0, 0, 2.35, 2.4, 2.9], [0.6, 0, 0.2, 2.1, 2.3, 2.1], [2, 0, 0.2, 1.4, 1.4, 1.4]], [-4.4, 4.4, -14.4, 3.4, -6, 4.4], {
  pale: (y) => 0.8 * clamp01((-y - 6) / 6), tufts: [[[0, -9.4, -1.8], [0, -0.8, -1], 3, 0.8], [[s * 0.4, -11.4, -1.5], [0, -0.9, -0.8], 2.8, 0.75]],
  // One boot had a good top to it.
  more: s < 0 ? [{ tag: 'top', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(hypot(x, z + 0.1) - 3.1 - 0.1 * (y + 4)) - 0.42, y + 0.8, -8.2 + 1.8 * wave(a * 3, 2.3) - y); } }, { tag: 'turn', hard: true, d: (x, y, z) => max(abs(hypot(x, z + 0.1) - 3.75) - 0.36, abs(y + 1.9) - 1.1) }] : [],
  tags: { top: leather, turn: (q) => (abs(abs(q.y + 1.9) - 0.8) < 0.2 ? LEATHER[1] : cloth(BUFF, q, -0.08)) },
});
const foot = (s) => () => ({
  K: FINE, box: [-2.8, 2.8, -11.6, 2.4, -6.4, 5], blend: 0.8, shell: 0.28, core: PELT[0],
  shapes: [
    path('fur', [[0, 0, -0.2], [0, -4.4, 0.8], TOES], 1.5, 1.55), path('fur', [[0, 0.9, -1.5], [0, -1.2, -0.7]], 1.2, 1.05), horn('lock', [0, -2.4, -1], [0, -1, -0.5], 2.4, 0.7), path('claw', [[0, -7, -0.3], [0, -8.4, -1]], 0.55, 0.18, H),
    // And one spur.
    ...(s < 0 ? [{ tag: 'strap', hard: true, d: (x, y, z) => max(abs(hypot(x, z - 0.3 + (y + 2) * 0.17) - 1.9) - 0.34, abs(y + 2) - 0.6) }, path('spur', [[0, -2, -1.5], [0, -2.2, -3.8]], 0.42, 0.36, H), { tag: 'spur', hard: true, d: (x, y, z) => { const a = atan2(y + 2.2, z + 4.6); return max(hypot(y + 2.2, z + 4.6) - 1 - 0.5 * wave(a * 5 / PI, 2), abs(x) - 0.3); } }] : []),
  ],
  paint: paints({ claw, lock, strap: leather, spur: (q) => silver(q, 0.1) }, (q) => pelt(q, -q.y, q.x + q.z, { size: 1.6, wide: 0.9, lip: 0.2, pale: 0.8 })),
});
const toes = () => () => ({
  K: FINE, box: [-4.2, 4.2, -PAD, 3, -3, 8.6], blend: 0.6, shell: 0.2, core: PELT[0],
  shapes: [
    ell('fur', [0, 0.1, 0.5], [2.5, 1.6, 2.5]), ell('pad', [0, -1.1, 0.4], [1.9, 0.7, 1.7], H),
    ...ROW.flatMap((x, i) => { const n = i % 3 ? 1 : 0.84; return [path('fur', [[x * 0.72, 0.3, 1.4], [x * 1.04, 0.5, 3.6 * n], [x * 1.14, -0.5, 5.2 * n]], 1.02, 0.92), path('claw', [[x * 1.14, -0.2, 5.6 * n], [x * 1.24, -0.4, 7 * n], [x * 1.3, -1.4, 8.2 * n]], 0.6, 0.18, H)]; }),
  ].map((o) => cut(o, (x, y) => -PAD - y)),
  paint: paints({ claw, pad: (q) => nap(q) }, (q) => pelt(q, q.z, q.x * 1.2, { size: 1.5, wide: 0.9, lip: 0.14, pale: 0.8 })),
});
/** A quarter of his tail, `i` of them from the root. */
const tail = (i) => () => {
  const r = [1.6, 2.1, 2.3, 1.9, 0.5];
  const L = TAIL[i];
  return {
    K, box: [-4.4, 4.4, -L - 5.4, 2, -4.4, 5], blend: 0.8, shell: 0.4, core: PELT[0],
    shapes: [path('fur', [[0, 0.3, 0], [0, -L, 0]], r[i], r[i + 1]), ...[0, 1, 2].flatMap((n) => [-1, 1, 0].map((s) => horn('lock', [s * r[i] * 0.4, -0.6 - n * (L / 3), s ? 0.6 : -0.8], [s * 0.42, -1, s ? 0.5 : -0.6], 4.2 + 0.6 * ((n + i + (s > 0 ? 1 : 0)) % 2) - (i === 3 ? 0.4 : 0), 1))), ...(i === 3 ? [horn('white', [0, -L + 0.8, 0], [0, -1, 0.1], 4.4, 1.1)] : [])],
    paint: paints({ lock: (q) => lock(q, i > 1 ? PALE : LOCK, i > 1 ? 0.1 : 0.08), white: (q) => lock(q, PALE, 0.4) }, (q) => pelt(q, -q.y, atan2(q.x, q.z) * 2.6, { size: 1.9, wide: 1.1, pale: i === 3 ? 0.9 : i === 2 ? 0.4 : 0 })),
  };
};

/* ------------------------------------------------------------ what he has with him ------------------------------------------------------------ */

/** His horn: twice round, of brass that has been polished, with a scarlet cord to it. It hangs by a ring at the top of the coil. */
const COIL = { y: -5.6, r: 4.6 };
const round = (a, r = COIL.r, x = 0) => [x, COIL.y + cos(a) * r, sin(a) * r];
const huntHorn = () => {
  const turns = Array.from({ length: 61 }, (_, i) => round(0.5 + (i / 60) * PI * 3.55, COIL.r, -0.7 + 1.4 * (i / 60)));
  const bell = [round(0.5 + PI * 3.55, COIL.r, 0.7), [0.8, -8.4, -6.6], [0.9, -5.6, -10], [1, -3.4, -12.2]];
  return {
    K: 1.9, box: [-3.6, 4.6, -11.6, 1.2, -15.4, 10], blend: 0.1, core: GOLD[1],
    shapes: [
      path('brass', turns, 0.5, 0.86, H), less(path('brass', bell, 0.9, 2.3, H), path('', [[0.9, -5.6, -10], [1.1, -2.2, -13.8]], 0.7, 2.3)), { tag: 'rim', hard: true, d: (x, y, z) => { const v = (y + 3.2) * 0.55 - (z + 12.4) * 0.83; const u = (y + 3.2) * 0.83 + (z + 12.4) * 0.55; return max(abs(hypot(x - 1, u) - 2.6) - 0.5, abs(v) - 0.5); } },
      path('brass', [round(0.5, COIL.r, -0.7), [-0.4, -1.9, 4.8], [0, -2.1, 7.6]], 0.5, 0.42, H), ell('rim', HORN.mouth, [0.9, 0.9, 0.7], H),
      { tag: 'silver', hard: true, d: (x, y, z) => hypot(hypot(z, y - 0) - 0.8, x) - 0.3 },
      ...[2.4, 3.1, 3.8].map((a) => { const [, y, z] = round(a); return ell('cord', [0, y, z], [1.7, 1.15, 1.15], H); }), path('tassel', [[0, -10.4, 0.6], [0.3, -11.6, 0.8]], 0.5, 0.8, H),
    ],
    paint: paints({ rim: (q) => gold(q, 0.14), silver, cord: (q) => (wave(q.x, 0.8) > 0.6 ? SCARLET[2] : SCARLET[4]), tassel: (q) => SCARLET[q.ny > 0.2 ? 5 : 3] }, (q) => (q.d > 0 ? 0 : gold(q, vnoise(q.x, q.y, q.z, 1319) > 0.66 ? -0.18 : 0.02))),
  };
};
const link = () => ({ K: 2.2, box: [-1.6, 1.6, -LINK - 0.9, 0.9, -0.6, 0.6], blend: 0, core: SILVER[0], shapes: [{ tag: 'link', hard: true, d: (x, y, z) => hypot(hypot(x, max(0, abs(y + LINK / 2) - 1)) - 0.95, z) - 0.38 }], paint: (q) => (q.d > 0 ? 0 : silver(q, 0.08)) });
/** The other cuff: whoever had hold of it did not have hold of it for long. */
const cuff = () => ({
  K: 2, box: [-3.8, 3.8, -8.4, 0.8, -1.8, 1.8], blend: 0, core: SILVER[0],
  shapes: [
    { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, y + 4.4) - 2.9) - 0.5, abs(z) - 1.3, 0.5 - hypot(x - 0.4, y + 7.4) * 0.4) }, { tag: 'edge', hard: true, d: (x, y, z) => max(abs(hypot(x, y + 4.4) - 3) - 0.62, abs(abs(z) - 1.2) - 0.32, 0.5 - hypot(x - 0.4, y + 7.4) * 0.4) }, { tag: 'edge', hard: true, d: (x, y, z) => hypot(hypot(x, y + 0.7) - 0.9, z) - 0.42 }],
  paint: (q) => (q.d > 0 ? 0 : silver(q, q.tag === 'edge' ? 0.16 : 0.02)),
});

/* ------------------------------------------------------------ the moon ------------------------------------------------------------ */

const SEAS = [[-3, 3.4, 8.8, 3.4], [2.6, 4.6, 8, 2.4], [4.4, 0.6, 8.4, 2.6], [-1.2, -1.6, 9.8, 2.1], [-5.8, -2.6, 7.2, 2.6], [1.6, -5.8, 7.6, 1.5], [6.6, -4, 6, 1.6]];
export const MOON_R = 10;
const moon = () => ({
  K: 1.35, box: [-10.6, 10.6, -10.6, 10.6, -3.4, 10.6], blend: 0, core: MOON[0], shapes: [cut(ell('moon', [0, 0, 0], [MOON_R, MOON_R, MOON_R], H), (x, y, z) => -2.6 - z)],
  paint(q) {
    if (q.d > 0) return 0;
    const sea = min(...SEAS.map(([x, y, z, r]) => hypot(q.x - x, q.y - y, q.z - z) - r + 0.8 * (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 1321) - 0.5) * 2));
    return MOON[hypot(q.x, q.y) > 9.3 ? 1 : sea < -0.5 ? 0 : sea < 0.2 ? 1 : vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 1323) > 0.6 ? 2 : 3];
  },
});
/** What comes through the window, on the floor: two tall lights and a rose over them, and the leads. */
const window = () => {
  const lancet = (x, z) => { const u = abs(abs(x) - 5.6); return max(u - 4.8, -17 - z, z > 6 ? hypot(u + 4, z - 6) - 8.8 : -9); };
  const rose = (x, z) => hypot(x, z - 19) - 4.4 - 0.5 * cos(atan2(x, z - 19) * 6);
  return {
    K: 1.1, box: [-11.4, 11.4, 0.02, 0.96, -18, 25], blend: 0, core: MOON[1],
    shapes: [{ tag: 'light', hard: true, d: (x, y, z) => max(min(lancet(x, z), rose(x, z)), abs(y - 0.4) - 0.4, 0.42 - min(abs(((z + 100) % 5.6) - 2.8), 9)) }], paint: (q) => (q.d > 0 ? 0 : MOON[1]),
  };
};
/** What four claws leave in a floor, with the light in it: from here on ahead. */
const gash = () => ({
  K: 1.6, box: [-5, 5, 0.02, 1, -0.6, 24.6], blend: 0, core: MOON[1],
  shapes: ROW.map((x, i) => cut(path('gash', [[x * 1.5, 0.3, 0.6 + (i % 3 ? 0 : 1.6)], [x * 1.7, 0.3, 12], [x * 1.4, 0.3, 24 - (i % 3 ? 0 : 3)]], 0.72, 0.2, { flat: 1, hard: true }), (_x, y) => -y)), paint: (q) => (q.d > 0 ? 0 : MOON[abs(q.d) < 0.2 ? 1 : 3]),
});

/* ------------------------------------------------------------ the man ------------------------------------------------------------ */

/** He lies on his right side with his knees drawn up and his hands under his cheek, his head toward -x. y is up from the floor. */
const sleeper = () => {
  const coat = [path('coat', [[-9, 4.4, 0], [-3.4, 4.6, -0.8], [3, 4.4, -0.8], [7.6, 4.2, 0]], 4.1, 4), ell('coat', [-8.6, 5.8, 0.2], [3.4, 3.4, 3.6]), path('coat', [[6.4, 3.4, -2.6], [12, 1.7, -5], [17.4, 0.9, -6.4]], 3, 2, { flat: 1.7 }), path('coat', [[7.6, 4.8, -0.8], [12.4, 3.2, -2], [16, 1.6, -3.4]], 2.6, 1.6)];
  return {
    K: 2, box: [-22.6, 21.4, 0, 11.4, -9.4, 14.6], blend: 1, core: SCARLET[0],
    shapes: [
      ...coat, path('legs', [[7.4, 5.2, 0.4], [9.8, 5.6, 9.4]], 2.7, 2.1), path('legs', [[7, 2.7, 0.6], [8, 2.4, 9.8]], 2.6, 2), path('hose', [[9.8, 5.4, 9.6], [17.6, 3.2, 6.6]], 1.75, 1.15), path('hose', [[8, 2, 10], [16, 1.3, 8.6]], 1.6, 1.1),
      path('foot', [[17.6, 3, 6.6], [19.8, 2.3, 9]], 1.15, 0.85), path('foot', [[16, 1.2, 8.6], [18.4, 1.1, 11]], 1.1, 0.8),
      // An arm down before him, and both hands under his cheek.
      path('coat', [[-9.4, 7, 1.6], [-5.6, 5.2, 7], [-9.4, 2.6, 8.4]], 1.9, 1.5), path('coat', [[-9, 2, 2], [-7.6, 1.6, 7], [-11, 1.5, 7.4]], 1.8, 1.5), path('turned', [[-9.2, 2.7, 8.4], [-11, 2.1, 7.9]], 1.9, 1.9, H), path('skin', [[-11.4, 1.9, 7.6], [-14.4, 1.5, 5.4]], 1.05, 0.85), path('skin', [[-11.4, 1.1, 6.8], [-14.6, 0.9, 4]], 1, 0.8),
      ell('skin', [-16, 4.4, 1.2], [2.9, 2.7, 3.1]), path('skin', [[-13.4, 4.2, 0.4], [-11.4, 4.5, 0]], 1.5, 1.6), ell('skin', [-14.9, 4.1, 3.8], [1.5, 1.6, 1.3]), path('nose', [[-16, 4.4, 4.2], [-15.2, 4.4, 5.2]], 0.5, 0.55, H), ell('skin', [-15.8, 7, 0.9], [0.8, 0.5, 0.9]),
      // His hair has come down; there is a ribbon in it somewhere.
      ell('hair', [-17.2, 4.8, -0.4], [2.9, 2.9, 3.3]), path('hair', [[-17, 6.2, -1.6], [-15.4, 3.4, -4.4], [-13, 1, -5.6]], 1.7, 0.8), path('hair', [[-18.6, 4.4, 0.6], [-20, 1.8, 0.4], [-20.8, 0.7, -1.6]], 1.5, 0.6), path('ribbon', [[-15.6, 3.8, -4.4], [-14.6, 2.4, -5]], 1.3, 1.2, H), path('beard', [[-14.6, 6.1, 2.6], [-13.8, 4, 3.6], [-14.6, 2.2, 2.8]], 0.7, 0.7), path('brow', [[-16.7, 5.9, 3.7], [-16.7, 4.9, 4.2]], 0.32, 0.3, H), path('lash', [[-15.9, 6, 3.7], [-15.9, 5, 4.1]], 0.28, 0.28, H),
      path('linen', [[-12.2, 5.8, 1.8], [-12.4, 3, 2.4]], 1.3, 1.1),
    ].map((o) => cut(o, (_x, y) => -y)),
    paint: paints({
      coat: (q) => { const { x, y, z } = q; const skirt = x > 9; if (skirt && z < -5.8 - 0.3 * (y - 1)) return silver(q, -0.14); return scarlet(q, 0.14 * (wave(skirt ? z * 1.2 + x * 0.3 : x + 0.6 * sin(z), 2.8) - 0.5) + 0.04); }, turned: (q) => velvet(q, 0.06), linen: (q) => cloth(LINEN, q),
      legs: (q) => cloth(BUFF, q), hose: (q) => cloth(LINEN, q, -0.12), foot: (q) => toneAt(SKIN, lit(q, 0)), skin: (q) => toneAt(SKIN, lit(q, 0.04)), nose: (q) => toneAt(SKIN, lit(q, 0.1)), hair: (q) => toneAt(GREY, clamp01(lit(q, 0.02) + 0.34 * (wave(q.y * 0.9 + q.x * 0.6 + 0.6 * sin(q.z), 1.3) - 0.5))), beard: (q) => toneAt(GREY, lit(q, -0.1)), brow: () => GREY[1], lash: () => SKIN[0], ribbon: (q) => velvet(q),
    }, () => 0),
  };
};

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, tails, head, jaw, lids, huntHorn, link, cuff, moon, window, gash, sleeper };
const SIDES = { arm, fore, hand, claws, thigh, shin, foot, toes, ear };
let form = null;
export function lupharrForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  TAIL.forEach((_, i) => list.push([`tail${i}`, () => carveForm(tail(i)())]));
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], LUPHARR_U, list));
}
