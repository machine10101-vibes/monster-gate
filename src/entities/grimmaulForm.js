import { both, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { fur } from './coat.js';
import { cut, lit, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Grimmaul, the Kennel Beast of Castle Hollowmere, carved in pieces. He was the Duke's boar-hound, bred for size and then for temper, and
 * it did not stop there: he stands as well on two feet as on four now, deep in the chest and drawn in at the loin, with his hackles up
 * for good. He has on what they put on such a dog for the boar: a coat of quilted cloth with the Duke's black rose on both flanks,
 * strapped under him, burst down the back by what he has become; a red collar with spikes to it; and the chain, and at the end of the chain
 * the ring, and round the ring a piece of the kennel wall. Somebody has tried a boar-spear on him. One unit is GRIM_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const GRIM_U = 0.036;
/** From his hock down: where his toes begin, and how thick his pads are. */
export const TOES = [0, -9, 2.4];
export const PAD = 1.6;
export const GRIM_BONES = { hip: 33.1, waist: 1.5, neck: [0, 18, 3], shoulder: [8.8, 15.2, 0.6], arm: 12.2, grip: 13.4, wrist: 13.4, leg: [4.2, 0, 0], thigh: 11.6, shin: 10.9, sole: PAD - TOES[1] };
/** From his wrist to the points of his claws. */
export const CLAW = 10.2;
export const JAW = [0, 4.6, 3.6];
export const EAR = [3.1, 10.4, 0.8];
/** What closes over his eyes turns on this. */
export const LID_AT = [0, 8.5, 4.4];
export const TAIL_AT = [0, 3.4, -3.8];
export const TAIL = [6.4, 6.4, 6.4, 6];
/** Where his collar is hinged, behind his neck, how it is tilted, and how far round it he is. */
export const COLLAR_AT = [0, 19.6, -4.7];
export const COLLAR = { tilt: 0.3, r: 7.1, ring: [-3, 0.2, -0.9] };
/** How long one piece of his chain is, and how far below the end of it the wall he took with him goes. */
export const LINK = 4.4;
export const WALL = { far: 9.4, wide: 4.6 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const PELT = [0x0f0e13, 0x1c1a21, 0x2c2930, 0x3f3a41, 0x575055, 0x756c6d];
const BRINDLE = [0x1a130d, 0x302318, 0x4b3725, 0x6a4e34, 0x896846, 0xa8865e];
const GRIZZLE = [0x242126, 0x3b373b, 0x565154, 0x767070, 0x99928d, 0xbfb8ae];
const MANE = [0x0d0b0e, 0x1a171b, 0x2a2529, 0x3f3638, 0x5e4c45, 0x8c6c50];
const HIDE = [0x110e12, 0x211b20, 0x362b30, 0x4e3f42, 0x6b5757];
const SCAR = [0x5c3734, 0x84544c, 0xa9756a, 0xc89a8c];
const COAT = [0x22060a, 0x3b0b12, 0x58131c, 0x781e28, 0x9a3138, 0xb84e4e];
const RED = [0x3a0408, 0x64090f, 0x941019, 0xc02026, 0xe24440];
const GOLD = [0x33240c, 0x624818, 0x98722a, 0xd0a648, 0xf8dc88];
const IRON = [0x15161a, 0x2a2c33, 0x474a54, 0x6b6f7c, 0x9a9eac, 0xccd0dc];
const BONE = [0x5a4c3a, 0x8a7860, 0xbaa888, 0xe0d2b2, 0xfaf0d8];
const HORN = [0x18130f, 0x31271e, 0x544434, 0x7e6a52, 0xb09a7c];
const GUM = [0x24070c, 0x4a1119, 0x7a222c, 0xa63c44];
const TONGUE = [0x5c1c28, 0x8c3340, 0xb8525c, 0xd87c80];
const STONE = [0x1c1d21, 0x303238, 0x484a50, 0x63656a, 0x818383, 0xa09f9a];
const WOOD = [0x2a1a10, 0x4a3020, 0x6c4a32, 0x8f6848, 0xb48c66];
export const AMBER = [0xfff6cc, 0xffd260, 0xff9a1e, 0xb8500a].map((c) => c | GLOW);

const wave = (v, step) => abs((((v / step) % 1) + 1) % 1 - 0.5) * 2;
const LIGHT = { base: 0.5, top: 0.26, front: 0.08, fold: 0.34, mottle: 0.14 };
/** His coat: black, brindled on the flank, and going grey at the muzzle and under him. `run` the way it lies, `round` across it; `grey` how far it has gone. */
const pelt = (q, run, round, { size = 2.2, wide = 1.3, lip = 0.4, more = 0, grey = 0, brindle = 0 } = {}) => {
  const old = grey > 0 && 0.24 + 0.52 * vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 1101) < grey;
  // Tiger-striped, as such dogs are: round his ribs and down his legs, each stripe broken somewhere.
  const striped = !old && brindle > 0 && wave(run + 1.1 * sin(round * 0.42 + run * 0.3) + 1.6 * vnoise(q.x * 0.22, q.y * 0.22, q.z * 0.22, 1102), 3.7) < 0.36 * brindle;
  return fur(q, run, round, { ramp: old ? GRIZZLE : striped ? BRINDLE : PELT, size, wide, lip, more, tip: 0.18, seed: 11, light: LIGHT });
};
/** His hackles: nearly black at the root, and a singed brown where they end. */
const bristle = (q) => { if (q.d > 0) return 0; const t = q.shape.along(q.x, q.y, q.z); return toneAt(MANE, clamp01(0.1 + 0.62 * t ** 1.5 + 0.22 * q.ny - 0.2 * q.crease + (vnoise(q.x * 2, q.y * 2, q.z * 2, 1103) - 0.5) * 0.2)); };
const hide = (q, more = 0) => toneAt(HIDE, lit(q, more, { base: 0.48, top: 0.3, fold: 0.4, size: 0.9 }));
const iron = (q, more = 0) => toneAt(IRON, lit(q, more, { base: 0.42, top: 0.36, front: 0.12, fold: 0.42, mottle: 0.16, size: 1 }));
const gold = (q, more = 0) => toneAt(GOLD, lit(q, more, { base: 0.48, top: 0.36, front: 0.12, fold: 0.44, mottle: 0.14, size: 1 }));
const claw = (q) => { const t = q.shape.along(q.x, q.y, q.z); return toneAt(HORN, clamp01(0.3 + 0.6 * t ** 1.4 + 0.24 * q.ny)); };
const tooth = (q) => toneAt(BONE, clamp01(0.36 + 0.56 * q.shape.along(q.x, q.y, q.z) + 0.1 * q.ny));
const K = 1.8;
const FINE = 2.1;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('fur', 'y', [[-3.4, 0, 0, 4.2, 3.2, 3.4], [1, 0, 0, 4.5, 3.5, 3.6], [5, 0, 0.2, 6, 5.4, 4.3], [9.5, 0, 0.4, 7.7, 7.5, 5.1], [13.4, 0, 0.5, 7.9, 7, 5.4], [16.8, 0, 1.2, 6, 5, 4.9], [19.6, 0, 2.6, 4.2, 3.7, 4]]);
const BRAWN = pair(ell('fur', [6.4, 14, -0.3], [3.8, 4.7, 4.5]));
const skin = (x, y, z) => min(TRUNK.d(x, y, z), BRAWN.d(x, y, z) + 0.5);
/** How far round him from his breastbone: 0 there, PI down the back. */
const about = (x, z) => atan2(x, z - 0.4);
/** The coat: it has come apart along his back, and somebody's claws have been through it on the right. Below 0 where it is still whole. */
const burst = (y) => 1.5 + 0.11 * y + 1.3 * (vnoise(y * 0.7, 0, 3, 1104) - 0.4) + 0.5 * wave(y, 1.9);
const slashes = (x, y, z) => (x > 0 ? min(...[0, 1, 2].map((i) => abs(y - 5.6 - i * 1.7 + 1.1 * (about(x, z) - 1.5) * 1.6) - 0.42 * clamp01(1.5 - abs(about(x, z) - 1.5) * 1.9))) : 9);
const spread = (x, z) => abs(about(x, z)) * 5.8;
const whole = (x, y, z) => max(z < 0 ? burst(y) - abs(x) : -9, 3.4 - spread(x, z), 1.7 - y + 0.4 * wave(about(x, z) * 5.8, 2.3), y - 11.6 - 1.6 * clamp01(-z * 0.3), -slashes(x, y, z) * 2);
/** The Duke's: a black rose on a field of old white. */
const ROSE = [1.62, 8.6];
const crest = (x, y, z) => { const u = (abs(about(x, z)) - ROSE[0]) * 6; const v = y - ROSE[1]; return [hypot(u, v), atan2(u, v)]; };
const STRAPS = [3.6, 7.8, 11.6];
const strap = (y) => min(...STRAPS.map((h) => abs(y - h)));
/** The way his hackles stand: from the nape to the loin, longest at the shoulder. */
const hackles = [];
for (let i = 0; i < 11; i++) {
  // (Not where the collar lies.)
  const y = i ? 17.6 - i * 1.6 : 22.2;
  const long = 7.2 * sin(clamp01((i + 1.6) / 11) * PI * 0.82 + 0.5) + 0.6 * (i % 3);
  const back = -([2.2, 5, 5.2, 5.2, 5, 4.7, 4.5, 4.3, 4, 3.7, 3.5][i]) + 1.2;
  hackles.push(horn('lock', [(i & 1 ? 0.4 : -0.4), y, back], [(i & 1 ? 0.08 : -0.08), -0.42, -1], long, 1.15, [0, -1, 0]));
  for (const s of [-1, 1]) hackles.push(horn('lock', [s * 1.7, y - 0.8, back + 0.5], [s * 0.5, -0.46, -0.9], long * 0.78 - (i + (s > 0 ? 1 : 0)) % 2, 1.05, [0, -1, 0]));
}
const chest = () => ({
  K, box: [-11.4, 11.4, -4, 24, -14, 8.4], blend: 1.4, shell: 0.45, core: PELT[0],
  shapes: [
    TRUNK, BRAWN, pair(ell('fur', [3.2, 12.4, 5], [3.4, 3.4, 2.4])), path('fur', [[0, 14.6, 1], [0, 19.6, 3.4]], 5, 4.2),
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(skin(x, y, z) - 0.72) - 0.42, whole(x, y, z)) },
    { tag: 'bound', hard: true, d: (x, y, z) => { const w = whole(x, y, z); return max(abs(skin(x, y, z) - 0.86) - 0.6, abs(w + 0.2) - 0.42, slashes(x, y, z) < 0.8 ? 1 : -9); } },
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(skin(x, y, z) - 0.7) - 0.36, strap(y) - 0.66, spread(x, z) - 4.6) },
    ...STRAPS.map((y, i) => ({ tag: 'buckle', hard: true, d: (x, h, z) => { const u = abs(x - 1.2); const v = abs(h - y); return max(max(u - 1.05, v - 1.15), -max(u - 0.5, v - 0.6), abs(z - [4.9, 6.8, 7.9][i] + (i === 2 ? 0.7 : 0)) - 0.5); } })),
    ...hackles,
    // Whoever it was got it into him as far as the lugs.
    path('shaft', [[-4.2, 11, -3.4], [-7.4, 16.6, -9.6]], 0.62, 0.6, H), path('shaft', [[-7.2, 16.2, -9.2], [-7.9, 17.8, -10.4]], 0.5, 0.14, H), path('spear', [[-3.8, 10.3, -2.8], [-5, 12.4, -5]], 1, 0.84, H), path('spear', [[-6.3, 11.4, -4.6], [-3.4, 13.1, -5.2]], 0.42, 0.42, H),
    // And the grey of his throat hangs over it all.
    ...both((s) => [0, 1, 2].map((i) => horn('beard', [s * (0.7 + i * 1.3), 13.6 - i * 0.5, 6.2 - i * 0.6], [s * 0.2, -1, 0.34], 3.8 - i * 0.4, 1.1, [0, 0, -0.6]))),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'lock') return bristle(q);
    if (tag === 'beard') return q.d > 0 ? 0 : toneAt(GRIZZLE, clamp01(0.24 + 0.5 * q.shape.along(x, y, z) + 0.2 * q.ny));
    if (tag === 'coat') {
      if (q.d > 0) return 0;
      if (skin(x, y, z) < 0.5 && whole(x, y, z) > -0.5) return GRIZZLE[2];
      const [r, a] = crest(x, y, z);
      if (r < 2.9) {
        if (r > 2.5) return gold(q, 0.04);
        // Five petals and the eye of it.
        const petal = 1.5 + 0.44 * cos(a * 5);
        return r < 0.5 ? GOLD[3] : r < petal ? (wave(a * 5 / PI, 2) > 0.86 && r > 0.8 ? HIDE[3] : HIDE[0]) : toneAt(GRIZZLE, lit(q, 0.26));
      }
      const u = spread(x, z) * (x < 0 ? -1 : 1);
      if (wave(u + y, 3) < 0.13 || wave(u - y, 3) < 0.13) return COAT[0];
      const worn = vnoise(x * 0.5, y * 0.5, z * 0.5, 1105);
      return toneAt(COAT, lit(q, 0.02 + 0.16 * (min(wave(u + y, 3), wave(u - y, 3)) - 0.5) - (worn > 0.66 ? 0.22 : 0), { base: 0.5, top: 0.2, front: 0.06, fold: 0.3 }));
    }
    if (tag === 'bound') return q.d > 0 ? 0 : wave(y + spread(x, z), 1.1) < 0.24 ? GOLD[1] : gold(q, -0.06);
    if (tag === 'strap') return q.d > 0 ? 0 : abs(strap(y) - 0.42) < 0.1 ? HORN[3] : toneAt(HORN, lit(q, -0.04));
    if (tag === 'buckle') return q.d > 0 ? 0 : gold(q, 0.1);
    if (tag === 'shaft') return q.d > 0 ? 0 : toneAt(WOOD, lit(q, wave(x + z, 0.9) > 0.8 ? -0.2 : 0.08));
    if (tag === 'spear') return q.d > 0 ? 0 : iron(q, vnoise(x, y, z, 1106) > 0.6 ? -0.2 : 0.06);
    const under = clamp01((z - 2.6) / 3);
    return pelt(q, -y - 0.3 * z, about(x, z) * 6, { grey: 0.62 * under * clamp01((5.4 - abs(x)) / 3), brindle: 0.8 * clamp01((7 - y) / 5) * (1 - under) });
  },
});

const LOIN = loft('fur', 'y', [[-4.8, 0, -0.8, 2.2, 1.8, 2.4], [-2, 0, -0.7, 4.7, 3.2, 4.4], [1.4, 0, -0.4, 5, 3.6, 4.5], [5, 0, 0, 4.5, 3.4, 3.7]]);
const hips = () => ({
  K, box: [-6.8, 6.8, -6, 5.6, -7.4, 4.6], blend: 1.4, shell: 0.45, core: PELT[0],
  shapes: [LOIN, pair(ell('fur', [3.4, -0.6, -0.8], [2.8, 3.4, 3.8])), path('fur', [[0, 2, -2], [0, 3.6, -5]], 2.6, 1.9), ...[0, 1, 2].map((i) => horn('lock', [0, 4 - i * 0.6, -3.2 - i * 0.3], [0, 0.1 - 0.3 * i, -1], 2.4, 0.9))],
  paint: (q) => (q.tag === 'lock' ? bristle(q) : pelt(q, -q.y - 0.4 * q.z, atan2(q.x, q.z) * 5, { grey: 0.4 * clamp01((q.z - 1.6) / 2), brindle: 0.8 })),
});

/** What is left of the coat behind: two rags of it, gold along the hem. */
const ragged = (a, y) => -7.4 - 2 * vnoise(a * 2.2, 0, 7, 1107) + 1.6 * wave(a * 5, 3.1) - y;
const skirts = () => ({
  K: 1.9, box: [-8.6, 8.6, -11.4, 3.8, -8.4, 5], blend: 0.1, core: COAT[0],
  shapes: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const a = atan2(x, z + 0.6); const flare = 0.5 + 0.13 * max(0, 2 - y) + 0.3 * sin(a * 9 + y * 0.3); return max(abs(LOIN.d(x, max(y, -1.4), z) - flare - 0.4) - 0.42, ragged(a, y), y - 3.2, 1.05 - abs(a), abs(a) > 2.5 ? (abs(a) - 2.5) * 5 : -9); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const a = atan2(q.x, q.z + 0.6);
    const edge = ragged(a, q.y);
    if (edge > -1.3 && edge < -0.5) return gold(q, -0.1);
    if (LOIN.d(q.x, max(q.y, -1.4), q.z) < 0.9 + 0.13 * max(0, 2 - q.y)) return GRIZZLE[1];
    if (wave(a * 5.4 + q.y, 3) < 0.13 || wave(a * 5.4 - q.y, 3) < 0.13) return COAT[0];
    return toneAt(COAT, lit(q, -0.04, { base: 0.5, top: 0.2, front: 0.06 }));
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYES = [2.5, 8.5, 6];
const eyeAt = (x, y, z) => hypot((abs(x) - EYES[0]) * 0.8, y - EYES[1] - (abs(x) - EYES[0]) * 0.4, (z - EYES[2]) * 0.8);
const TOP = loft('fur', 'z', [[2, 0, 7.2, 3.9, 3.6, 2.6], [5, 0, 6.9, 3.3, 3, 2.1], [8, 0, 6.3, 2.5, 2.1, 1.7], [12, 0, 5.9, 2.15, 1.7, 1.4], [14.8, 0, 5.7, 1.7, 1.4, 1.2]]);
const head = () => {
  const ridge = [];
  for (let i = 0; i < 6; i++) {
    const [y, z] = [[11, 0.8], [10.4, -1.4], [8.8, -3], [6.6, -3.9], [4.2, -4.3], [1.8, -4.7]][i];
    ridge.push(horn('lock', [0, y, z], [0, 0.72 - i * 0.24, -1], 4.4 + i * 0.5, 1.15));
    for (const s of [-1, 1]) ridge.push(horn('lock', [s * (1.7 + i * 0.12), y - 0.6, z + 0.3], [s * 0.5, 0.5 - i * 0.22, -1], 3.8 + i * 0.5 - ((i + (s > 0 ? 1 : 0)) % 2), 1.1));
  }
  return {
    K: FINE, box: [-8.8, 8.8, -5.4, 15.4, -10.4, 17], blend: 1.1, shell: 0.4, core: PELT[0],
    shapes: [
      path('fur', [[0, -3.2, -1.8], [0, 1.6, -0.6], [0, 5.6, 0.6]], 4.5, 3.9), ell('fur', [0, 7.8, 1.8], [4.3, 3.7, 4.6]), less(TOP, slab('', [0, 3.3, 9], [1.35, 1.9, 6], 0.4)),
      pair(ell('fur', [3, 5.8, 2.8], [1.9, 2.8, 3.2])), pair(path('fur', [[0.7, 9.7, 7], [2.5, 10.2, 6.2], [4, 9.3, 4]], 0.95, 1.05)),
      // His lips hang; and the snarl of them.
      pair(path('lip', [[2.6, 4.7, 5.4], [2.1, 4.2, 9.6], [1.5, 4.5, 13.6]], 0.72, 0.55, H)), pair(path('fur', [[1.5, 7.3, 8.6], [1.7, 6.6, 11.6]], 0.75, 0.6)),
      pair(ell('eye', EYES, [0.95, 0.74, 0.95], { hard: true, rot: [0, 0, 0.3] })),
      ell('nose', [0, 6.7, 15.3], [1.45, 1.15, 1.1], H),
      path('gum', [[0, 5, 4], [0, 5.2, 12.8]], 1.1, 0.9, H),
      ...both((s) => [
        horn('tooth', [s * 1.35, 4.9, 13], [s * 0.1, -1, 0.12], 4, 0.72, [0, 0, -0.5]), horn('tooth', [s * 0.5, 4.8, 14.3], [0, -1, 0.1], 1.5, 0.42), ...[0, 1, 2, 3].map((i) => horn('tooth', [s * (1.75 + i * 0.12), 4.7, 11.1 - i * 1.5], [s * 0.05, -1, 0], i === 2 ? 2.5 : 1.8, 0.56)),
        ...[0, 1].map((i) => horn('ruff', [s * (3.4 + i * 0.3), 5 - i * 1.7, 1.8 - i * 0.9], [s * 0.8, -0.7, -0.34], 3.8 + (i & 1), 1.15)),
      ]),
      ...ridge,
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      if (tag === 'tooth') return q.d > 0 ? 0 : tooth(q);
      if (tag === 'gum') return q.d > 0 ? 0 : toneAt(GUM, lit(q, 0.1));
      if (tag === 'nose') return q.d > 0 ? 0 : hypot(abs(x) - 0.75, y - 6.6) < 0.36 && z > 15.6 ? 0x050406 : hide(q, 0.1);
      if (tag === 'lip') return q.d > 0 ? 0 : hide(q, 0.02);
      if (tag === 'lock') return bristle(q);
      if (tag === 'ruff') return q.d > 0 ? 0 : toneAt(q.shape.along(x, y, z) > 0.55 ? GRIZZLE : PELT, clamp01(0.3 + 0.3 * q.shape.along(x, y, z) + 0.2 * q.ny));
      if (tag === 'eye') return q.d > 0 ? 0 : AMBER[y > EYES[1] + 0.3 ? 2 : abs(abs(x) - 2.7) < 0.36 ? 0 : 1];
      if (z > 4 && eyeAt(x, y, z) < 1.5) return q.d > 0 ? 0 : HIDE[0];
      if (y < 5.1 && z > 4.6 && abs(x) < 1.6) return q.d > 0 ? 0 : toneAt(GUM, lit(q, -0.1));
      // Three old claws, from between his eyes to the corner of his mouth.
      if (z > 5.6 && y > 4.8 && [0, 1, 2].some((i) => abs(x - 0.4 + (z - 9) * 0.42 - i * 1.05) < 0.2) && z < 13 && x > -1) return q.d > 0 ? 0 : toneAt(SCAR, lit(q, 0.06));
      const grey = clamp01((z - 6.2) / 5) * 0.9 + 0.5 * clamp01((4.6 - y) / 3) * clamp01((z + 1) / 3);
      const fine = z > 4;
      return pelt(q, fine ? -z * 1.1 : -y * 0.4 - z, fine ? atan2(x, y - 5) * 4 : atan2(x, y - 6) * 4.4, { size: fine ? 1.5 : 2.2, wide: fine ? 0.9 : 1.3, lip: fine ? 0.16 : 0.4, grey, more: z > 4 && y > 9.2 && y < 10.6 ? 0.1 : 0 });
    },
  };
};
const jaw = () => ({
  K: FINE, box: [-3.4, 3.4, -4, 4.2, -2, 11.4], blend: 0.9, shell: 0.2, core: PELT[0],
  shapes: [
    loft('fur', 'z', [[-1.4, 0, -0.8, 2.2, 1.2, 1.9], [2.4, 0, -1, 2.1, 0.9, 1.7], [6.4, 0, -0.9, 1.75, 0.8, 1.3], [9.6, 0, -0.6, 1.35, 0.7, 1]]), path('tongue', [[0, -0.1, 0.6], [0, 0.5, 5.6], [0, 0.2, 8.4]], 1.05, 0.72, { flat: 1.3, hard: true }),
    ...both((s) => [horn('tooth', [s * 1, -0.2, 9], [s * 0.14, 1, 0.08], 3.4, 0.62), ...[0, 1, 2, 3].map((i) => horn('tooth', [s * (1.4 + i * 0.1), -0.2, 7.4 - i * 1.5], [s * 0.04, 1, 0], i === 2 ? 2 : 1.5, 0.5)), horn('ruff', [s * 0.8, -1.8, 5.4], [s * 0.1, -1, -0.3], 2, 0.75)]),
  ],
  paint(q) {
    if (q.tag === 'tooth') return q.d > 0 ? 0 : tooth(q);
    if (q.tag === 'tongue') return q.d > 0 ? 0 : abs(q.x) < 0.16 ? TONGUE[0] : toneAt(TONGUE, lit(q, 0.06));
    if (q.tag === 'ruff') return q.d > 0 ? 0 : toneAt(GRIZZLE, clamp01(0.3 + 0.4 * q.shape.along(q.x, q.y, q.z)));
    if (q.y > -0.3 && q.ny > 0.3) return q.d > 0 ? 0 : toneAt(GUM, lit(q, -0.06));
    return pelt(q, -q.z * 1.1, q.x * 1.3, { size: 1.5, wide: 0.9, lip: 0.16, grey: 0.6 + 0.4 * clamp01(q.z / 8) });
  },
});
/** Pricked; and one of them has been in somebody's teeth. */
const ear = (s) => () => ({
  K: FINE, box: [-3.4, 3.4, -1.8, 9.4, -3.6, 2.4], blend: 0.4, shell: 0.2, core: PELT[0],
  shapes: [
    less(path('fur', [[0, -0.8, 0], [s * 0.8, 3.4, -0.3], [s * 1.5, 8.4, -1.3]], 2.2, 0.3, { flat: 1.12 }), path('', [[0, 0.4, 1.7], [s * 0.8, 3.6, 1.2], [s * 1.4, 7, -0.2]], 1.6, 0.2),
      ...(s > 0 ? [ell('', [2.7, 6, -0.8], [1.6, 1.3, 2.4]), { d: (x, y, z) => 7.2 - y + 0.8 * wave(x, 1.4) + 0 * z }] : [])),
  ],
  paint: (q) => (q.nz > 0.15 && q.d < 0.05 && abs(q.x - s * 0.18 * q.y) < 1.5 - 0.14 * q.y ? toneAt(SCAR, lit(q, -0.5)) : pelt(q, q.y, q.x, { size: 1.6, wide: 0.9, lip: 0.14, more: 0.04 })),
});
/** His eyelids. */
const lids = () => ({
  K: FINE, box: [-4.6, 4.6, -1.4, 1.4, 0, 3.4], blend: 0.2, core: HIDE[0],
  shapes: [pair(ell('lid', [EYES[0], 0, 1.7], [1.5, 1, 0.7], { hard: true, rot: [0, 0, 0.3] }))], paint: (q) => (q.d > 0 ? 0 : hide(q, 0.12)),
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const limb = (rows, box, { tufts = [], more = [], grey = () => 0, brindle = 0.5, paint = null } = {}) => ({
  K, box, blend: 1.1, shell: 0.45, core: PELT[0],
  shapes: [loft('fur', 'y', rows), ...tufts.map(([p, d, len, r = 0.95]) => horn('tuft', p, d, len, r)), ...more],
  paint(q) {
    if (q.tag === 'tuft') return q.d > 0 ? 0 : toneAt(PELT, clamp01(0.16 + 0.5 * q.shape.along(q.x, q.y, q.z) + 0.24 * q.ny));
    const own = paint?.(q);
    if (own != null) return own;
    return pelt(q, -q.y, atan2(q.x, q.z) * 3.6, { grey: grey(q.y), brindle });
  },
});
const arm = (s) => () => limb([[-13, 0, 0, 2.3, 2.4, 2.5], [-9, 0, 0.1, 3.1, 3.3, 3.4], [-3.4, 0, 0, 4, 4, 4.2], [0.8, 0, 0, 3.4, 3.5, 3.8], [3.4, 0, 0, 1.4, 1.6, 1.7]], [-5.2, 5.2, -14.6, 5, -8, 5], {
  tufts: [[[0, -10.6, -2], [0, -0.7, -1], 3.4], [[s * 0.8, -8.4, -2.4], [s * 0.2, -0.8, -1], 3.4], [[-s * 0.6, -6.4, -2.8], [-s * 0.1, -0.8, -1], 3.6], [[s * 0.4, -4, -3], [0.1 * s, -0.7, -1], 3.4]],
});
const fore = (s) => () => limb([[-13.6, 0, 0, 2, 2.05, 2.1], [-9.6, 0, 0, 2.4, 2.5, 2.7], [-4.2, 0, -0.1, 3.3, 3.2, 3.7], [-0.4, 0, 0, 3, 2.8, 3.2], [1.8, 0, 0, 1.6, 1.6, 1.7]], [-4.4, 4.4, -14.4, 2.8, -7.4, 4.2], {
  grey: (y) => 0.7 * clamp01((-y - 6) / 7),
  tufts: [0, 1, 2, 3].map((i) => [[s * (i & 1 ? 0.6 : -0.6), -2 - i * 2.5, -2.9 + i * 0.34], [0, -0.75, -1], 3.8 - i * 0.5]),
  // The left one was chained as well.
  more: s < 0 ? [{ tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3) - 0.55, abs(y + 10.6) - 1.25) }, path('cuff', [[-3.1, -10.6, 1.4], [-4.1, -10.6, 1.9]], 0.6, 0.6, H)] : [],
  paint: (q) => {
    if (q.tag === 'cuff') return q.d > 0 ? 0 : abs(abs(q.y + 10.6) - 0.95) < 0.25 ? IRON[4] : iron(q, vnoise(q.x, q.y, q.z, 1108) > 0.62 ? -0.18 : 0);
    // Somebody bit him here once.
    if (s > 0 && q.nx > 0.2 && [0, 1, 2, 3].some((i) => hypot(q.z - 1.5 + i * 1, q.y + 4.6 + 0.5 * abs(i - 1.5)) < 0.42)) return q.d > 0 ? 0 : SCAR[2];
    return null;
  },
});
const FINGERS = [-2.1, -0.72, 0.72, 2.1];
const hand = (s) => () => ({
  K: FINE, box: [-3.8, 3.8, -CLAW - 0.4, 2.2, -4.4, 5.4], blend: 0.7, shell: 0.3, core: PELT[0],
  shapes: [
    ell('fur', [0, -0.4, 0], [1.9, 2.2, 2]), ell('fur', [s * 0.2, -2.8, 0], [1.55, 2.4, 2.75]),
    ...FINGERS.flatMap((z, i) => {
      const n = i % 3 ? 1 : 0.9;
      return [
        path('fur', [[s * 0.2, -3.6, z * 0.9], [s * 0.5, -5.6 * n, z * 1.2], [-s * 0.4, -7.5 * n, z * 1.36]], 1.05, 0.86), ell('pad', [-s * 0.95, -7 * n, z * 1.32], [0.62, 0.95, 0.68], H),
        path('claw', [[-s * 0.2, -7.4 * n, z * 1.36], [-s * 0.7, -9 * n, z * 1.46], [-s * 1.9, -CLAW * n, z * 1.5]], 0.72, 0.2, H),
      ];
    }),
    ell('pad', [-s * 1.3, -3.4, 0], [0.7, 1.5, 1.7], H), path('fur', [[-s * 0.3, -1.4, 1.8], [-s * 0.8, -3, 3.4]], 0.95, 0.8), path('claw', [[-s * 0.8, -2.9, 3.4], [-s * 1.3, -4.2, 4.1], [-s * 2.4, -5.2, 4.3]], 0.6, 0.2, H),
  ],
  paint: (q) => (q.tag === 'claw' ? (q.d > 0 ? 0 : claw(q)) : q.tag === 'pad' ? (q.d > 0 ? 0 : hide(q, 0.04)) : pelt(q, -q.y, q.z * 1.2 + q.x, { size: 1.5, wide: 0.9, lip: 0.16, grey: 0.5 })),
});
const thigh = (s) => () => limb([[-12.4, 0, 0.3, 1.9, 2.2, 2], [-7.6, 0, 0.4, 2.9, 3.6, 3], [-2.8, 0, 0.2, 3.6, 4.6, 4.2], [0.8, 0, 0, 3.5, 4.2, 4.2], [3.4, 0, 0, 1.9, 2.2, 2.2]], [-5, 5, -13.6, 5, -8, 6.2], {
  brindle: 0.8, tufts: [[[0, -4, -3.4], [0, -0.9, -0.8], 3.6], [[s * 0.9, -6, -2.8], [s * 0.1, -1, -0.7], 3.4], [[-s * 0.7, -7.6, -2.4], [0, -1, -0.7], 3]],
});
const shin = (s) => () => limb([[-11.2, 0, -0.3, 1.4, 1.3, 1.6], [-7.4, 0, -0.3, 1.7, 1.7, 2], [-2.8, 0, 0, 2.5, 2.5, 3], [0.6, 0, 0.2, 2.2, 2.4, 2.2], [2, 0, 0.2, 1.4, 1.4, 1.4]], [-4, 4, -13, 3.4, -6.4, 4], {
  grey: (y) => 0.6 * clamp01((-y - 5) / 6), brindle: 0.6, tufts: [[[0, -8.4, -1.8], [0, -0.8, -1], 2.8, 0.8], [[s * 0.4, -10.2, -1.5], [0, -0.9, -0.8], 2.6, 0.75]],
});
const foot = () => () => ({
  K: FINE, box: [-2.8, 2.8, -11, 2.4, -3.8, 5], blend: 0.8, shell: 0.3, core: PELT[0],
  shapes: [path('fur', [[0, 0, -0.2], [0, -4, 0.7], TOES], 1.6, 1.62), path('fur', [[0, 0.9, -1.5], [0, -1.2, -0.7]], 1.25, 1.1), horn('tuft', [0, -2.4, -1], [0, -1, -0.5], 2.2, 0.7), path('claw', [[0, -6.4, -0.3], [0, -7.8, -0.9]], 0.6, 0.2, H)],
  paint: (q) => (q.tag === 'claw' ? (q.d > 0 ? 0 : claw(q)) : q.tag === 'tuft' ? (q.d > 0 ? 0 : PELT[2]) : pelt(q, -q.y, q.x + q.z, { size: 1.6, wide: 0.9, lip: 0.2, grey: 0.6 })),
});
/** Four of them, and the great pad under them. */
const toes = () => () => ({
  K: FINE, box: [-4, 4, -PAD, 3, -3, 8], blend: 0.6, shell: 0.2, core: PELT[0],
  shapes: [
    ell('fur', [0, 0.1, 0.5], [2.5, 1.6, 2.5]), ell('pad', [0, -1.1, 0.4], [1.9, 0.7, 1.7], H),
    ...FINGERS.flatMap((x, i) => { const n = i % 3 ? 1 : 0.84; return [path('fur', [[x * 0.72, 0.3, 1.4], [x * 1.02, 0.5, 3.4 * n], [x * 1.1, -0.5, 4.8 * n]], 1.05, 0.95), path('claw', [[x * 1.1, -0.2, 5.2 * n], [x * 1.2, -0.5, 6.5 * n], [x * 1.24, -1.4, 7.6 * n]], 0.6, 0.2, H)]; }),
  ].map((o) => cut(o, (x, y) => -PAD - y)),
  paint: (q) => (q.tag === 'claw' ? (q.d > 0 ? 0 : claw(q)) : q.tag === 'pad' ? (q.d > 0 ? 0 : hide(q)) : pelt(q, q.z, q.x * 1.2, { size: 1.5, wide: 0.9, lip: 0.14, grey: 0.6 })),
});

/** A quarter of his tail, `i` of them from the root. */
const tail = (i) => () => {
  const r = [1.75, 1.6, 1.4, 1.15, 0.5];
  const L = TAIL[i];
  return {
    K, box: [-3, 3, -L - 4.4, 2, -3.6, 4.4], blend: 0.8, shell: 0.4, core: PELT[0],
    shapes: [path('fur', [[0, 0.3, 0], [0, -L, 0]], r[i], r[i + 1]), ...[0, 1, 2].flatMap((n) => [-1, 1].map((s) => horn('tuft', [s * 0.5, -0.8 - n * (L / 3), 0.5], [s * 0.3, -1, 0.62], 3 + 0.4 * ((n + i + (s > 0 ? 1 : 0)) % 2) - (i === 3 ? 0.5 : 0), 0.85))), ...(i === 3 ? [horn('tuft', [0, -L + 0.4, 0], [0, -1, 0.1], 3.6, 0.8)] : [])],
    paint: (q) => (q.tag === 'tuft' ? (q.d > 0 ? 0 : toneAt(i === 3 ? GRIZZLE : PELT, clamp01(0.14 + 0.52 * q.shape.along(q.x, q.y, q.z) + 0.2 * q.ny))) : pelt(q, -q.y, atan2(q.x, q.z) * 2.4, { size: 1.7, wide: 1 })),
  };
};

/* ------------------------------------------------------------ what they put on him ------------------------------------------------------------ */

/** Half of his collar, from its hinge at the nape: as wide as a door is thick, with a spike for every dog that ever went for his throat. */
const collar = (s) => () => {
  const { r } = COLLAR;
  const spikes = [0.36, 0.86, 1.36, 1.86, 2.36, 2.84].map((a) => horn('spike', [s * sin(a) * (r + 0.3), 0, r - cos(a) * (r + 0.3)], [s * sin(a), 0, -cos(a)], 3.6, 1.05));
  const round = (x, z) => atan2(s * x, r - z);
  return {
    K: 2, box: s > 0 ? [-0.1, 11.6, -2.4, 2.4, -4.6, 18.8] : [-11.6, 0.1, -2.4, 2.4, -4.6, 18.8], blend: 0.1, core: RED[0],
    shapes: [
      { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x, z - r) - r - 0.1) - 0.55, abs(y) - 1.9, -s * x) }, { tag: 'edge', hard: true, d: (x, y, z) => max(abs(hypot(x, z - r) - r - 0.2) - 0.7, abs(abs(y) - 1.8) - 0.36, -s * x) },
      ...spikes, ...spikes.map((k, i) => { const a = [0.36, 0.86, 1.36, 1.86, 2.36, 2.84][i]; return ell('boss', [s * sin(a) * (r + 0.5), 0, r - cos(a) * (r + 0.5)], [1.05, 1.05, 1.05], H); }),
      // The ring at the back of it, for the chain. On the other half, the buckle.
      ...(s < 0 ? [{ tag: 'ring', hard: true, d: (x, y, z) => hypot(hypot(x - COLLAR.ring[0], z - COLLAR.ring[2]) - 1.25, y - COLLAR.ring[1]) - 0.42 }] : [slab('buckle', [0.9, 0, r * 2 + 0.7], [1.1, 1.5, 0.45], 0.2)]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'spike') return toneAt(IRON, clamp01(0.3 + 0.6 * q.shape.along(q.x, q.y, q.z) + 0.2 * q.ny));
      if (q.tag === 'edge') return gold(q, -0.02);
      if (q.tag === 'boss' || q.tag === 'ring') return iron(q, 0.06);
      if (q.tag === 'buckle') return gold(q, 0.1);
      if (hypot(q.x, q.z - r) < r) return HORN[1];
      return abs(abs(q.y) - 1.15) < 0.13 && wave(round(q.x, q.z) * r, 0.9) > 0.4 ? RED[4] : toneAt(RED, lit(q, 0.02 - (vnoise(q.x, q.y, q.z, 1109) > 0.7 ? 0.2 : 0)));
    },
  };
};
const ringed = (c, flat) => ({ tag: 'link', hard: true, d: (x, y, z) => { const [u, v] = flat ? [x, z] : [z, x]; return hypot(hypot(u, max(0, abs(y - c) - 0.72)) - 0.86, v) - 0.4; } });
/** Two links of his chain, down from where it hangs. */
const chain = () => ({ K: 2, box: [-1.5, 1.5, -LINK - 0.8, 0.8, -1.5, 1.5], blend: 0, core: IRON[0], shapes: [ringed(-1.1, true), ringed(-3.3, false)], paint: (q) => (q.d > 0 ? 0 : iron(q, vnoise(q.x, q.y, q.z, 1110) > 0.6 ? -0.16 : 0.08)) });
/** The staple of it, and as much of the wall as came too: two courses, the mortar still in them. */
const wall = () => {
  const face = (x, y, z) => max(abs(x) - WALL.wide - 0.6 * vnoise(y, z, 1, 1111), abs(z) - 3.6 - 0.8 * vnoise(x, y, 2, 1111), abs(y + 6) - 3.1 - 0.9 * vnoise(x * 0.8, z * 0.8, 3, 1111));
  const joints = (x, y, z) => { const up = z > 0.1; return min(abs(z - 0.1), abs(x - (up ? 1.6 : -1.3))) - 0.34; };
  return {
    K: 1.8, box: [-5.6, 5.6, -WALL.far - 0.8, 1.2, -4.8, 4.8], blend: 0.1, core: STONE[0],
    shapes: [
      worked({ tag: 'stone', hard: true, d: face }, (x, y, z) => -0.55 * clamp01(1 - joints(x, y, z) * 2.4) - 0.5 * clamp01(vnoise(x * 0.5, y * 0.5, z * 0.5, 1112) * 3 - 2)),
      slab('plate', [0, -2.4, 0], [1.9, 0.5, 1.9], 0.2), ...both((a) => both((b) => [ell('nail', [a * 1.3, -1.9, b * 1.3], [0.42, 0.4, 0.42], H)])), ringed(-0.4, true), ell('moss', [3.2, -3.2, -2.4], [1.8, 0.7, 1.4], H),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'plate' || tag === 'link' || tag === 'nail') return iron(q, tag === 'nail' ? 0.2 : 0);
      if (tag === 'moss') return [0x2a3a1c, 0x3f5528, 0x5a7436][floor(clamp01(0.5 + 0.5 * q.ny) * 2.9)];
      if (joints(x, y, z) < 0.12) return toneAt(GRIZZLE, lit(q, 0.1));
      return toneAt(STONE, lit(q, (vnoise(x * 1.7, y * 1.7, z * 1.7, 1113) - 0.5) * 0.3, { base: 0.46, top: 0.28, mottle: 0.24, size: 1.2 }));
    },
  };
};

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, jaw, lids, chain, wall };
const SIDES = { arm, fore, hand, thigh, shin, foot, toes, ear, collar };
let form = null;
export function grimmaulForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  TAIL.forEach((_, i) => list.push([`tail${i}`, () => carveForm(tail(i)())]));
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], GRIM_U, list));
}
