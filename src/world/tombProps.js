import { hash3 } from '../engine/voxel.js';
import { GLOW } from '../entities/piratePaint.js';
import { CARN, GOLD, LAPIS, LINEN, TURQ, collarTone, featherTone, glyph } from '../entities/tombModel.js';
import { both, carveForm, ell, hoop, lathe, links, path, slab, toneAt, vnoise } from '../entities/giantForm.js';
import { cast, cup } from './denStone.js';

/**
 * What stands in the Tomb of Riddles (src/world/riddleTomb.js), carved with src/entities/giantForm.js: sandstone cut
 * square and painted, gold, black wood, linen, and the dead kings themselves. A unit is a metre, y 0 the floor.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const SAND = [0x6a4a28, 0x8a6438, 0xa8804c, 0xc49c64, 0xdab680, 0xeccfa0];
const PALE = [0x7a5c38, 0x9c7a4c, 0xbc9864, 0xd4b482, 0xe8cea0, 0xf6e4c0];
const BLACK = [0x0c0b11, 0x18161f, 0x282632, 0x3c3a48, 0x5a5868];
const CEDAR = [0x2a1710, 0x43261a, 0x5e3826, 0x7c4e36, 0x9a6a4c];
const CLAY = [0x5a2a16, 0x7c3e22, 0x9e5632, 0xc07448, 0xdc9666];
const ALAB = [0x8a7a62, 0xb0a084, 0xd0c2a4, 0xe8dcc2, 0xfaf2e0];
const BRONZE = [0x3a2812, 0x5c421c, 0x84622a, 0xae883e, 0xd4b060];
const WHITE = 0xfffbe6 | GLOW;
const SUN = 0xffe07a | GLOW;
const LAMP = 0xffb52a | GLOW;
const EMBER = 0xd8701a | GLOW;
const MOON = 0x8ef0e4 | GLOW;

const mod = (v, n) => ((v % n) + n) % n;
const h1 = (i, s, k = 0) => hash3(i, k, s, 901);
const grain = (q, f, s) => vnoise(q.x * f, q.y * f, q.z * f, s) - 0.5;
const heat = (k) => (k > 0.8 ? WHITE : k > 0.55 ? SUN : k > 0.25 ? LAMP : EMBER);
const au = (q, more = 0) => toneAt(GOLD, 0.52 + q.ny * 0.28 + q.nz * 0.1 - q.crease * 0.2 + more + grain(q, 2, 911) * 0.24);
/** Sandstone laid in courses `course` high (0 for one block), worn at the edges. */
const stone = (q, course = 0, more = 0, ramp = SAND) => (course && mod(q.y, course) < 0.07 ? ramp[0] : toneAt(ramp, 0.52 + q.ny * 0.24 - q.crease * 0.2 + more + grain(q, 1.3, 912) * 0.44));
/** Paint gone in places, the stone showing through. */
const worn = (q, seed, k = 0.68) => vnoise(q.x * 1.6, q.y * 1.6, q.z * 1.6, seed) > k;
/** Letters cut in a face: `u` across, `v` up it, `s` metres to a letter. */
const letter = (u, v, s, seed = 0) => glyph((u / s) * 3, (v / s) * 3, seed);
/** An open eye, the Sphinx's own: `u`, `v` from the middle of it, `r` half as wide as it is. */
export function eyeMark(u, v, r) {
  const a = u / r;
  const b = v / r;
  if (Math.hypot(a, b) < 0.3) return 2;
  if (Math.abs(Math.abs(b) - 0.46 * (1 - a * a)) < 0.11 && Math.abs(a) < 1.02) return 1;
  if (Math.abs(b - 0.72 + a * a * 0.22) < 0.08 && Math.abs(a) < 0.95) return 1;
  // The mark under it, a falcon's.
  if (Math.abs(a - 0.16 - (b + 0.4) * 0.1) < 0.08 && b < -0.36 && b > -1.02) return 1;
  return Math.abs(Math.hypot(a + 0.42, b + 0.76) - 0.24) < 0.07 && b < -0.6 ? 1 : 0;
}
const box = (tag, c, h) => slab(tag, c, h, 0.03);

/* ------------------------------------------------------------ pillars and walls ------------------------------------------------------------ */

/** A painted pillar with a lotus for its head, `tall` metres high. */
export function buildPaintedPillar(seed, tall = 9) {
  const cap = tall - 2;
  const shaft = { tag: 'shaft', hard: true, d: (x, y, z) => Math.max(Math.sqrt(x * x + z * z) - (y < 1.2 ? 0.78 + y * 0.14 : 0.95 - (y - 1.2) * 0.014), 0.3 - y, y - cap) };
  const shapes = [
    slab('base', [0, 0.18, 0], [1.4, 0.2, 1.4], 0.06), lathe('foot', [0, 0.5, 0], [[0, 1.12], [0.3, 1.2]], 'y'), shaft,
    cup('lotus', [0, cap - 0.1, 0], [[0, 0.86], [0.5, 0.94], [1.05, 1.24], [1.5, 1.7]], 3), slab('slab', [0, tall - 0.28, 0], [1.02, 0.3, 1.02], 0.04),
  ];
  return cast(carveForm({
    K: 8, box: [-1.8, 1.8, 0, tall + 0.1, -1.8, 1.8], shapes, core: SAND[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const a = Math.atan2(x, z);
      if (tag === 'base' || tag === 'foot') return stone(q);
      if (tag === 'slab') return Math.abs(y - (tall - 0.28)) < 0.1 && !worn(q, seed) ? TURQ[2] : stone(q, 0, 0.06);
      if (tag === 'lotus') {
        // Petals: turquoise with gold between them, carnelian at the root.
        const p = Math.abs(mod(a * 5.093, 2) - 1);
        const v = (y - cap) / 1.4;
        if (worn(q, seed, 0.76)) return stone(q);
        if (q.ny < -0.94) return SAND[1];
        return v < 0.12 ? CARN[2] : p > 0.86 - v * 0.2 ? GOLD[3] : v > p * 0.9 + 0.12 ? toneAt(LAPIS, 0.55 + grain(q, 3, 913) * 0.3) : toneAt(TURQ, 0.6 + grain(q, 3, 914) * 0.3);
      }
      const band = [[1.5, TURQ[2]], [1.72, GOLD[3]], [1.94, CARN[2]], [cap - 0.9, LAPIS[2]], [cap - 0.68, GOLD[3]], [cap - 0.46, CARN[2]], [cap - 0.24, TURQ[2]]].find(([at]) => Math.abs(y - at) < 0.1);
      if (band) return worn(q, seed) ? stone(q) : band[1];
      if (worn(q, seed, 0.66)) return stone(q);
      if (y < 1.3) return Math.abs(mod(a * 2.546, 1) - 0.5) * 2 > (1.3 - y) * 0.9 ? toneAt(TURQ, 0.4 + grain(q, 3, 915) * 0.3) : SAND[3];
      // Four columns of letters down it, ruled off in blue.
      const u = (mod(a / (Math.PI / 2) + 0.5, 1) - 0.5) * 1.5;
      if (Math.abs(Math.abs(u) - 0.42) < 0.05) return LAPIS[2];
      if (Math.abs(u) < 0.42 && letter(u, y, 0.62, seed + Math.floor(a / (Math.PI / 2) + 0.5))) return toneAt([CARN[1], LAPIS[1], CARN[1]], h1(Math.floor(y / 0.62), seed));
      return toneAt(PALE, 0.62 + q.nz * 0.1 + grain(q, 1.4, 916) * 0.3);
    },
  }), 1);
}

/** A flat pilaster against a wall, letters down it, the winged sun over it. Its back is to -z. */
export function buildPilaster(seed, tall = 6.4) {
  const shapes = [box('stone', [0, tall / 2, 0], [0.8, tall / 2, 0.34]), box('foot', [0, 0.4, 0.06], [1, 0.4, 0.42]), box('brow', [0, tall - 0.1, 0.12], [1.14, 0.34, 0.5]), hoop('roll', [0, tall - 0.56, 0.3], 0.02, 0.01), path('roll', [[-0.98, tall - 0.55, 0.36], [0.98, tall - 0.55, 0.36]], 0.12, 0.12, { hard: true })];
  return cast(carveForm({
    K: 9, box: [-1.3, 1.3, 0, tall + 0.4, -0.4, 0.8], shapes, core: SAND[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, tag } = q;
      if (tag === 'roll') return worn(q, seed) ? stone(q) : mod(x, 0.4) < 0.2 ? LAPIS[2] : GOLD[3];
      if (tag === 'brow') return worn(q, seed) || q.nz < 0.5 ? stone(q, 0, 0.1) : Math.hypot(x, y - tall + 0.1) < 0.24 ? CARN[2] : mod(Math.abs(x), 0.3) < 0.15 ? TURQ[2] : GOLD[2];
      if (tag === 'foot' || q.nz < 0.5) return stone(q, 1.1);
      if (Math.abs(Math.abs(x) - 0.6) < 0.05) return worn(q, seed) ? SAND[1] : CARN[1];
      if (Math.abs(x) < 0.5 && letter(x, y, 0.72, seed)) return worn(q, seed, 0.6) ? SAND[1] : LAPIS[1];
      return stone(q, 0, 0.12, PALE);
    },
  }), 1);
}

/** A door cut in the wall for the dead to come and go by, that opens on nothing. Its back is to -z. */
export function buildFalseDoor(seed) {
  const shapes = [box('frame', [0, 2.6, -0.1], [2.1, 2.6, 0.34]), box('frame', [0, 2.3, 0.14], [1.5, 2.3, 0.3]), box('brow', [0, 5.1, 0.2], [2.4, 0.4, 0.5]), path('roll', [[-2, 4.6, 0.3], [2, 4.6, 0.3]], 0.13, 0.13, { hard: true }), box('step', [0, 0.14, 0.8], [1.6, 0.16, 0.7])];
  const cut = (x, y) => Math.max(Math.abs(x) - 0.62, y - 3.3);
  return cast(carveForm({
    K: 9, box: [-2.6, 2.6, 0, 5.7, -0.5, 1.6], shapes: shapes.map((s) => (s.tag === 'frame' ? { ...s, d: (x, y, z) => Math.max(s.d(x, y, z), z > 0.02 ? -cut(x, y) : -9) } : s)), core: SAND[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, tag } = q;
      if (tag === 'roll') return mod(x, 0.44) < 0.22 ? CARN[2] : GOLD[3];
      if (tag === 'brow') {
        if (q.nz < 0.5) return stone(q, 0, 0.1);
        // The winged sun.
        const v = y - 5.1;
        if (Math.hypot(x, v) < 0.27) return CARN[2];
        if (Math.abs(v) < 0.3 - Math.abs(x) * 0.09) return mod(Math.abs(x) - v * 0.5, 0.28) < 0.07 ? GOLD[1] : Math.abs(x) > 1.2 ? LAPIS[2] : TURQ[2];
        return GOLD[2];
      }
      if (tag === 'step') return stone(q);
      if (cut(x, y) < 0) return x > -0.06 && x < 0.06 ? 0x181008 : toneAt(CARN, 0.32 + grain(q, 2, 917) * 0.5);
      if (q.nz < 0.5) return stone(q, 0.9);
      const e = eyeMark(Math.abs(x) - 1.02, y - 3.9, 0.3);
      if (e) return LAPIS[1];
      if (letter(Math.abs(x) - 1.04, y, 0.66, seed) && y > 0.4 && y < 3.4) return LAPIS[1];
      return Math.abs(Math.abs(x) - 0.7) < 0.05 || Math.abs(Math.abs(x) - 1.36) < 0.05 ? GOLD[2] : stone(q, 0, 0.12, PALE);
    },
  }), 1);
}

/** Linen hung down a wall from a bronze rod, an eye painted on it. Hangs from y 0, its back to -z. */
export function buildHanging(seed) {
  const long = 3.6 + h1(1, seed) * 1.4;
  const hem = (x) => -long + vnoise(x * 2.4, seed, 0, 918) * 1.1;
  const cloth = { tag: 'cloth', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 0.92, y, hem(x) - y, Math.abs(z - 0.2 - Math.sin(x * 5 + y * 0.6) * 0.06) - 0.07) };
  const shapes = [cloth, path('rod', [[-1.2, 0, 0.2], [1.2, 0, 0.2]], 0.08, 0.08, { hard: true }), ...both((k) => ell('rod', [k * 1.22, 0, 0.2], 0.16, { hard: true }))];
  return cast(carveForm({
    K: 11, box: [-1.45, 1.45, -long - 0.1, 0.2, 0, 0.5], shapes, core: LINEN[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y } = q;
      if (q.tag === 'rod') return toneAt(BRONZE, 0.5 + q.ny * 0.3);
      if (vnoise(x * 3, y * 2, seed, 919) > 0.88) return 0;
      if (eyeMark(x, y + 1.6, 0.6)) return LAPIS[1];
      if (Math.abs(Math.abs(x) - 0.74) < 0.06) return [CARN[2], LAPIS[2], TURQ[1]][seed % 3];
      return y < hem(x) + 0.24 && mod(x, 0.3) < 0.15 ? GOLD[3] : toneAt(LINEN, 0.52 + Math.sin(x * 5 + y * 0.6 + 1) * 0.18 + grain(q, 3, 920) * 0.2);
    },
  }), 1);
}

/* ------------------------------------------------------------ the dead ------------------------------------------------------------ */

/** A king in stone, sitting with his hands on his knees, `s` times nine metres high. Faces +z. */
export function buildKing(seed, s = 1) {
  const shapes = [
    box('block', [0, 0.5, 0.4], [1.9, 0.5, 2.6]), box('seat', [0, 2, -0.9], [1.7, 1.5, 1.3]), box('seat', [0, 4.2, -2], [1.7, 0.9, 0.22]),
    // Body, straight up and down as they are always cut.
    ell('body', [0, 4.6, -0.8], [1.2, 1.5, 0.8]), ell('body', [0, 5.4, -0.7], [1.5, 0.8, 0.78]), ell('kilt', [0, 3.6, -0.3], [1.26, 0.6, 1.1]),
    ...both((k) => [
      path('kilt', [[k * 0.6, 3.6, -0.5], [k * 0.62, 3.6, 1.6]], 0.66, 0.6), path('leg', [[k * 0.62, 3.4, 1.7], [k * 0.62, 1.3, 1.75]], 0.52, 0.42), ell('leg', [k * 0.62, 1.2, 2.2], [0.42, 0.26, 0.76]),
      path('arm', [[k * 1.5, 5.6, -0.8], [k * 1.62, 4.3, -0.5]], 0.46, 0.38), path('arm', [[k * 1.62, 4.3, -0.5], [k * 0.72, 4.24, 1.3]], 0.36, 0.28), ell('arm', [k * 0.66, 4.26, 1.6], [0.3, 0.14, 0.42]),
      // The headcloth and its lappets.
      ell('cloth', [k * 0.72, 7.4, -0.9], [0.62, 0.95, 0.6]), path('cloth', [[k * 0.76, 6.9, -0.4], [k * 0.7, 5.5, 0.04]], 0.38, 0.3, { hard: true, flat: 1.3 }),
    ]),
    path('body', [[0, 5.9, -0.7], [0, 6.7, -0.6]], 0.5, 0.46), ell('head', [0, 7.3, -0.42], [0.66, 0.86, 0.72]), ell('head', [0, 6.9, -0.2], [0.48, 0.44, 0.5]), ell('cloth', [0, 8, -0.76], [0.94, 0.56, 0.8]),
    ell('nose', [0, 7.22, 0.28], [0.11, 0.24, 0.16]), path('beard', [[0, 6.6, 0.2], [0, 5.6, 0.42]], 0.2, 0.13, { hard: true }), path('snake', [[0, 7.9, 0.0], [0, 8.4, 0.2], [0, 8.7, 0.06]], 0.13, 0.08, { hard: true }),
  ];
  return cast(carveForm({
    K: 6.5 * s, box: [-2.2, 2.2, 0, 8.9, -2.4, 3.2], shapes, blend: 0.2, core: SAND[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      // The stone is split here and there, and one of them has lost its paint altogether.
      const bare = worn(q, seed, 0.5 + (seed % 3) * 0.1);
      if (tag === 'block' || tag === 'seat') return q.nz > 0.6 && y > 0.2 && y < 0.8 && letter(x, y - 0.12, 0.6, seed) ? SAND[0] : tag === 'seat' && Math.abs(q.nx) > 0.6 && !bare && mod(y, 0.6) < 0.3 ? LAPIS[2] : stone(q, 1.2);
      if (tag === 'head' && z > -0.1) {
        const ex = Math.abs(x) - 0.27;
        if (Math.abs(y - 7.34) < 0.09 && Math.abs(ex) < 0.17) return 0x241a10;
        if (Math.abs(y - 7.56) < 0.05 && Math.abs(ex) < 0.22) return SAND[0];
        if (Math.abs(y - 6.88) < 0.05 && Math.abs(x) < 0.2) return SAND[0];
      }
      if (bare) return stone(q, 0, 0.1, PALE);
      if (tag === 'cloth') return mod(y * 0.9 + Math.abs(x) * 0.3, 0.42) < 0.2 ? LAPIS[2] : GOLD[3];
      if (tag === 'snake') return GOLD[4];
      if (tag === 'beard') return LAPIS[1];
      if (tag === 'kilt') return mod(x * 1.2 + z * 0.4, 0.34) < 0.13 ? LINEN[1] : LINEN[4];
      if (tag === 'body' && y > 5.2) {
        const r = (Math.hypot(x, (y - 6.1) * 1.3) - 0.5) / 1;
        if (r > 0 && r < 1) return collarTone(r, Math.atan2(x, 6.4 - y) * 7);
      }
      return tag === 'arm' && Math.abs(y - 4.5) < 0.14 ? GOLD[3] : stone(q, 0, 0.12, PALE);
    },
  }), s);
}

/** A jackal in black stone lying on a gilded shrine, ears up. Faces +z. */
export function buildJackalShrine(seed) {
  const shapes = [
    slab('chest', [0, 1.2, 0], [0.86, 0.8, 1.5], 0.05), box('lid', [0, 2.1, 0], [1.02, 0.14, 1.66]), box('sled', [0, 0.2, 0], [1.06, 0.2, 1.8]),
    ell('fur', [0, 2.72, -0.7], [0.42, 0.44, 0.7]), ell('fur', [0, 2.86, 0.2], [0.4, 0.46, 0.7]), path('fur', [[0, 3, 0.6], [0, 3.7, 0.84]], 0.34, 0.26), ell('fur', [0, 3.92, 0.86], [0.28, 0.27, 0.34]), path('fur', [[0, 3.86, 1.1], [0, 3.76, 1.66]], 0.17, 0.09),
    ...both((k) => [path('ear', [[k * 0.18, 4.06, 0.74], [k * 0.23, 4.82, 0.66]], 0.13, 0.03, { hard: true, flat: 1.2 }), path('fur', [[k * 0.3, 2.44, 0.5], [k * 0.3, 2.38, 1.5]], 0.15, 0.13), ell('fur', [k * 0.4, 2.54, -0.9], [0.18, 0.34, 0.46]), ell('eye', [k * 0.17, 3.98, 1.12], [0.06, 0.06, 0.12], { hard: true })]),
    path('fur', [[0, 2.6, -1.3], [0, 2.1, -1.74], [0, 1.2, -1.7]], 0.13, 0.09),
  ];
  return cast(carveForm({
    K: 12, box: [-1.15, 1.15, 0, 4.95, -1.95, 1.9], shapes, blend: 0.2, core: BLACK[0],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'eye') return SUN;
      if (tag === 'ear') return q.nz > 0.5 ? GOLD[3] : BLACK[1];
      if (tag === 'fur') return Math.abs(y - 3.34) < 0.12 && z > 0.3 ? (mod(x * 6, 1) < 0.5 ? GOLD[4] : CARN[2]) : toneAt(BLACK, 0.4 + q.ny * 0.34 - q.crease * 0.2 + grain(q, 4, 921) * 0.2);
      if (tag === 'sled') return toneAt(CEDAR, 0.5 + q.ny * 0.2 + grain(q, 3, 922) * 0.4);
      if (tag === 'lid') return au(q);
      const u = Math.abs(q.nx) > 0.6 ? z : x;
      if (Math.abs(q.ny) > 0.6) return au(q);
      if (y < 0.56 || y > 1.84) return mod(u, 0.24) < 0.12 ? LAPIS[2] : GOLD[3];
      // Knots and pillars in pairs, as on the king's own chest.
      const f = mod(u + 0.2, 0.4) - 0.2;
      return Math.abs(f) < 0.05 || (Math.abs(Math.hypot(f * 1.4, y - 1.5) - 0.14) < 0.05) ? GOLD[4] : toneAt(BLACK, 0.3);
    },
  }), 1);
}

/** A painted coffin as a man's shape: standing (`up`) or lying on its bier, the lid's face to the front or the roof. */
export function buildCoffin(seed, up = true) {
  const T = up ? (x, y, z) => [x, y - 0.35, z] : (x, y, z) => [x, z + 1.72, y - 1.32];
  const wide = (v) => (v < 0.5 ? 0.42 : v < 2.3 ? 0.44 + (v - 0.5) * 0.17 : v < 2.75 ? 0.74 - (v - 2.3) * 0.7 : 0.44);
  const body = { tag: 'lid', hard: true, d: (x, y, z) => { const [a, v, w] = T(x, y, z); return Math.max(Math.abs(a) - wide(v), -v, v - 3.4, Math.abs(w) - 0.38, (Math.abs(a) + Math.abs(w)) * 0.74 - wide(v) * 0.94, Math.hypot(a, Math.max(0, v - 3)) - (v > 3 ? 0.44 : 9)); } };
  const P = (a, v, w) => (up ? [a, v + 0.35, w] : [a, w + 1.32, v - 1.72]);
  const shapes = [
    body, ell('face', P(0, 2.95, 0.32), up ? [0.26, 0.32, 0.18] : [0.26, 0.18, 0.32], { hard: true }), ...both((k) => path('arm', [P(k * 0.56, 2.2, 0.3), P(k * -0.24, 1.84, 0.42)], 0.11, 0.09, { hard: true })), path('beard', [P(0, 2.66, 0.44), P(0, 2.3, 0.46)], 0.07, 0.05, { hard: true }),
    ...(up ? [box('stand', [0, 0.18, 0], [0.8, 0.2, 0.6]), box('niche', [0, 2, -0.5], [1.05, 2.1, 0.14])] : [box('stand', [0, 0.9, 0], [0.9, 0.12, 1.94]), ...both((k) => [-1.5, 1.5].map((z) => path('foot', [[k * 0.74, 0, z], [k * 0.7, 0.9, z]], 0.13, 0.16, { hard: true }))), box('stand', [0, 0.4, 0], [0.5, 0.4, 1.4])]),
  ];
  return cast(carveForm({
    K: 13, box: up ? [-1.15, 1.15, 0, 4.2, -0.7, 0.75] : [-1, 1, 0, 2.05, -2, 2], shapes, core: CEDAR[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { tag } = q;
      const [a, v, w] = T(q.x, q.y, q.z);
      if (tag === 'niche') return stone(q, 0.8);
      if (tag === 'foot') return au(q, -0.1);
      if (tag === 'stand') return up ? stone(q) : toneAt(CEDAR, 0.5 + q.ny * 0.2 + grain(q, 3, 923) * 0.4);
      if (tag === 'arm') return au(q, 0.1);
      if (tag === 'beard') return LAPIS[1];
      if (tag === 'face') return Math.abs(v - 3) < 0.04 && Math.abs(Math.abs(a) - 0.1) < 0.07 ? 0x100c10 : Math.abs(v - 2.8) < 0.025 && Math.abs(a) < 0.07 ? GOLD[0] : au(q, 0.14);
      if (w < -0.04) return toneAt(CEDAR, 0.6 + grain(q, 3, 924) * 0.4);
      if (v > 2.5) return mod(v * 1.2 + Math.abs(a) * 0.5, 0.24) < 0.12 ? LAPIS[2] : GOLD[3];
      if (v > 1.95) return collarTone(Math.min(0.99, (2.5 - v) / 0.55), Math.atan2(a, 1) * 12);
      if (v < 0.24) return CARN[2];
      // Bands down the middle and across, letters in them; wings over the rest.
      if (Math.abs(a) < 0.12) return letter(a, v, 0.24, seed) ? LAPIS[1] : GOLD[4];
      if (mod(v, 0.52) < 0.1) return GOLD[3];
      return [[LAPIS, 0.5], [TURQ, 0.5], [CARN, 0.4]].map(([r, l]) => toneAt(r, l + (mod(a * 9, 1) < 0.5 ? 0.2 : 0)))[Math.floor(mod(v / 0.52 + seed, 3))];
    },
  }), 1);
}

/** Four jars for what is taken out of a king, on their stand: the stoppers a man, an ape, a jackal and a falcon. `s` scales one. */
export function buildJars(seed, big = 1) {
  const n = big > 1 ? 1 : 4;
  const at = (k) => (n === 1 ? [0, 0.3, 0] : [-1.2 + k * 0.8, 0.6, 0]);
  const shapes = [box('bench', n === 1 ? [0, 0.15, 0] : [0, 0.3, 0], n === 1 ? [0.72, 0.16, 0.72] : [1.74, 0.3, 0.5])];
  for (let k = 0; k < n; k++) {
    const [x, y, z] = at(k);
    const s = n === 1 ? 2.1 : 1;
    const kind = n === 1 ? seed % 4 : k;
    const p = (a, b, c) => [x + a * s, y + b * s, z + c * s];
    const jar = Object.assign(cup('jar', p(0, 0, 0), [[0, 0.2 * s], [0.5 * s, 0.32 * s], [0.8 * s, 0.3 * s], [0.92 * s, 0.24 * s]], 9), { k });
    shapes.push(jar, ell('head', p(0, 1.12, 0.02), [0.2 * s, 0.22 * s, 0.2 * s], { hard: true }), ell('cloth', p(0, 1.08, -0.06), [0.27 * s, 0.24 * s, 0.2 * s], { hard: true }), ...both((e) => ell('eye', p(e * 0.085, 1.17, 0.2), [0.035 * s, 0.035 * s, 0.04 * s], { hard: true })));
    if (kind === 1) shapes.push(ell('head', p(0, 1.05, 0.2), [0.12 * s, 0.09 * s, 0.13 * s], { hard: true }));
    if (kind === 2) shapes.push(path('ear', [p(0, 1.08, 0.16), p(0, 1.02, 0.44)], 0.08 * s, 0.045 * s, { hard: true }), ...both((e) => path('ear', [p(e * 0.12, 1.26, 0), p(e * 0.15, 1.56, -0.02)], 0.06 * s, 0.02 * s, { hard: true })));
    if (kind === 3) shapes.push(path('beak', [p(0, 1.12, 0.2), p(0, 1.08, 0.33), p(0, 1, 0.33)], 0.06 * s, 0.02 * s, { hard: true }));
  }
  return cast(carveForm({
    K: n === 1 ? 9 : 14, box: n === 1 ? [-0.8, 0.8, 0, 3.7, -0.8, 1.05] : [-1.85, 1.85, 0, 2.3, -0.55, 0.6], shapes, core: ALAB[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const s = n === 1 ? 2.1 : 1;
      const y = (q.y - at(0)[1]) / s;
      if (q.tag === 'bench') return stone(q, 0, 0.06);
      if (q.tag === 'eye') return MOON;
      if (q.tag === 'beak') return GOLD[3];
      if (q.tag === 'ear') return toneAt(BLACK, 0.4 + q.ny * 0.2);
      if (q.tag === 'cloth') return mod(q.y / s, 0.12) < 0.06 ? LAPIS[2] : GOLD[3];
      if (q.tag === 'head') return toneAt(ALAB, 0.6 + q.ny * 0.2);
      if (Math.abs(y - 0.84) < 0.04 || Math.abs(y - 0.2) < 0.03) return GOLD[3];
      return q.nz > 0.55 && y > 0.26 && y < 0.76 && letter((q.x - at(q.shape.k)[0]) / s, y, 0.24, seed + q.shape.k) ? LAPIS[2] : toneAt(ALAB, 0.6 + q.ny * 0.2 + grain(q, 2, 925) * 0.4);
    },
  }), 1);
}

/** The embalmers' couch, lion-headed, a king half wrapped on it, rolls of linen under. Lies along x. */
export function buildCouch(seed) {
  const shapes = [
    ...both((k) => [path('gold', [[-1.8, 1.1, k * 0.52], [1.5, 1.1, k * 0.52]], 0.1, 0.1, { hard: true }), ...[-1.6, 1.4].map((x) => path('gold', [[x, 1.1, k * 0.52], [x + 0.06, 0.5, k * 0.52], [x - 0.06, 0.06, k * 0.52]], 0.11, 0.09, { hard: true })), ell('gold', [1.64, 1.5, k * 0.52], [0.22, 0.26, 0.2]), ell('gold', [1.84, 1.42, k * 0.52], [0.13, 0.12, 0.13]), path('gold', [[-1.8, 1.1, k * 0.52], [-2.1, 1.7, k * 0.52], [-1.8, 2.1, k * 0.52]], 0.07, 0.05, { hard: true })]),
    box('bed', [-0.1, 1.12, 0], [1.6, 0.07, 0.46]),
    // The king, wrapped to the chin.
    path('wrap', [[-1.4, 1.36, 0], [0.7, 1.42, 0]], 0.17, 0.3, { hard: true }), ell('wrap', [0.4, 1.44, 0], [0.4, 0.26, 0.38], { hard: true }), ell('mask', [1.02, 1.5, 0], [0.24, 0.2, 0.19], { hard: true }), ell('wrap', [-1.44, 1.52, 0], [0.14, 0.24, 0.17], { hard: true }),
    ...[0, 1, 2, 3].map((i) => path('roll', [[-1.1 + i * 0.6, 0.18, -0.3], [-1.1 + i * 0.6, 0.18, 0.3]], 0.17, 0.17, { hard: true })), path('strip', [[-0.4, 1.3, 0.4], [-0.5, 0.7, 0.62], [-0.3, 0.05, 0.7]], 0.06, 0.05, { hard: true, flat: 2.4 }),
  ];
  return cast(carveForm({
    K: 13, box: [-2.3, 2.1, 0, 2.2, -0.75, 0.85], shapes, core: LINEN[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? (q.x > 1.5 && Math.abs(q.y - 1.54) < 0.04 && q.nx > 0.3 ? LAPIS[1] : au(q)) : q.tag === 'mask' ? (mod(q.x, 0.14) < 0.07 && Math.abs(q.z) > 0.12 ? LAPIS[2] : au(q, 0.1)) : q.tag === 'bed' ? CEDAR[2] : q.tag === 'roll' ? (Math.abs(q.nz) > 0.6 ? (mod(Math.hypot(q.x - Math.round((q.x + 1.1) / 0.6) * 0.6 + 1.1, q.y - 0.18), 0.09) < 0.04 ? LINEN[1] : LINEN[4]) : LINEN[3]) : mod(q.x * 1.4 + q.z * 0.6 + q.y * 0.5, 0.2) < 0.05 ? LINEN[0] : toneAt(LINEN, 0.6 + q.ny * 0.24 + grain(q, 4, seed) * 0.2)),
  }), 1);
}

/** Linen drying: long strips over a frame of black wood, a vat of natron under it. */
export function buildLinenFrame(seed) {
  const strips = Array.from({ length: 7 }, (_, k) => ({ x: -1.5 + k * 0.5, l: 1.1 + h1(k, seed) * 1.5 }));
  const shapes = [
    ...both((k) => path('wood', [[k * 1.9, 0, 0], [k * 1.8, 3.3, 0]], 0.13, 0.11, { hard: true })), path('wood', [[-2.1, 3.2, 0], [2.1, 3.2, 0]], 0.12, 0.12, { hard: true }), ...both((k) => path('wood', [[k * 1.9, 0.06, -0.6], [k * 1.9, 0.06, 0.6]], 0.11, 0.11, { hard: true })),
    ...strips.map(({ x, l }, k) => ({ tag: 'strip', hard: true, d: (a, y, z) => Math.max(Math.abs(a - x) - 0.19, 3.3 - l - y, y - 3.34, Math.abs(Math.abs(z - Math.sin(y * 2 + k) * 0.04) - 0.15) - 0.045) })),
    cup('vat', [0.5, 0, 0.2], [[0, 0.5], [0.5, 0.62], [0.72, 0.6]], 0.1), ell('salt', [0.5, 0.56, 0.2], [0.5, 0.1, 0.5], { hard: true }),
  ];
  return cast(carveForm({
    K: 11, box: [-2.3, 2.3, 0, 3.5, -0.75, 0.9], shapes, core: CEDAR[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'wood' ? toneAt(CEDAR, 0.4 + grain({ x: q.x, y: q.y * 0.3, z: q.z }, 5, 926)) : q.tag === 'vat' ? (Math.abs(q.y - 0.5) < 0.06 ? LAPIS[2] : toneAt(CLAY, 0.55 + q.ny * 0.2 + grain(q, 2, 927) * 0.3)) : q.tag === 'salt' ? 0xf4f0e4 : mod(q.y + h1(Math.round(q.x * 2), seed), 0.9) < 0.07 ? CARN[2] : toneAt(LINEN, 0.6 + grain(q, 3, 928) * 0.5)),
  }), 1);
}

/* ------------------------------------------------------------ gold and stone ------------------------------------------------------------ */

/** A sun bowl: a stem of bronze reeds, a lotus of gold for its dish. The fire in it is drawn apart, at 1.8 m, unless it is to be cut in with it (`lit`). */
export function buildSunBowl(seed, lit = false) {
  const shapes = [
    ...(lit ? [0, 1, 2, 3].map((k) => path('flame', [[Math.cos(k * 2.1) * (k ? 0.34 : 0), 1.7, Math.sin(k * 2.1) * (k ? 0.34 : 0)], [Math.cos(k * 2.1) * (k ? 0.3 : 0), 2.4 + (k ? 0 : 1), Math.sin(k * 2.1) * (k ? 0.3 : 0)]], 0.28, 0.04, { hard: true })) : []),
    slab('foot', [0, 0.12, 0], [0.62, 0.12, 0.62], 0.05), slab('foot', [0, 0.3, 0], [0.42, 0.08, 0.42], 0.04),
    ...[0, 1, 2, 3].map((k) => path('reed', [[Math.cos(k * 1.571 + 0.785) * 0.26, 0.3, Math.sin(k * 1.571 + 0.785) * 0.26], [Math.cos(k * 1.571 + 0.785) * 0.09, 0.9, Math.sin(k * 1.571 + 0.785) * 0.09], [Math.cos(k * 1.571 + 0.785) * 0.2, 1.5, Math.sin(k * 1.571 + 0.785) * 0.2]], 0.09, 0.1, { hard: true })), hoop('tie', [0, 0.92, 0], 0.16, 0.07, 'y'),
    cup('dish', [0, 1.42, 0], [[0, 0.24], [0.18, 0.62], [0.44, 0.92]], 0.12), ell('coal', [0, 1.74, 0], [0.74, 0.16, 0.74], { hard: true }),
  ];
  return cast(carveForm({
    K: 12, box: [-1, 1, 0, lit ? 3.5 : 2, -1, 1], shapes, core: BRONZE[1],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'flame' ? heat(1.1 - (q.y - 1.7) / 1.7) : q.tag === 'coal' ? heat(0.3 + vnoise(q.x * 6, q.y * 6, q.z * 6, seed) * 0.7) : q.tag === 'dish' ? (Math.abs(mod(Math.atan2(q.x, q.z) * 2.546, 1) - 0.5) * 2 > (q.y - 1.42) * 2.3 ? TURQ[1] : au(q, 0.06)) : q.tag === 'tie' ? GOLD[4] : q.tag === 'reed' ? toneAt(BRONZE, 0.55 + q.nz * 0.2 + grain(q, 4, 929) * 0.3) : au(q, -0.1))
  }), 1);
}

/** An obelisk of red stone, letters down every face of it and alight, its point gold. `tall` metres. */
export function buildObelisk(seed, tall = 9) {
  const w = tall * 0.085;
  const at = (y) => (y < tall * 0.87 ? w * (1.1 - (y / tall) * 0.36) : w * 0.78 * Math.max(0, (tall - y) / (tall * 0.13)));
  const shapes = [box('foot', [0, 0.24, 0], [w * 1.9, 0.24, w * 1.9]), box('foot', [0, 0.62, 0], [w * 1.5, 0.18, w * 1.5]), { tag: 'needle', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - at(y), Math.abs(z) - at(y), 0.7 - y, y - tall) }];
  return cast(carveForm({
    K: 9, box: [-w * 2, w * 2, 0, tall + 0.1, -w * 2, w * 2], shapes, core: CLAY[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'foot') return stone(q);
      if (y > tall * 0.86) return y > tall * 0.93 ? SUN : au(q, 0.1);
      const u = Math.abs(q.nx) > 0.6 ? z : x;
      if (Math.abs(u) < w * 0.56 && y > 1.1 && letter(u, y, w * 1.24, seed + (Math.abs(q.nx) > 0.6 ? 5 : 0))) return vnoise(x, y * 0.6, z, seed) > 0.36 ? LAMP : GOLD[2];
      return Math.abs(Math.abs(u) - w * 0.68) < 0.05 ? CLAY[0] : toneAt(CLAY, 0.5 + q.nz * 0.12 + grain(q, 5, 930) * 0.5);
    },
  }), 1);
}

/** Tall jars of oil and wine on their stands, some broken. */
export function buildAmphorae(seed) {
  const shapes = [];
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    const o = k ? 0.66 : 0;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const t = 1.3 + h1(k, seed) * 0.8;
    const broke = k === 2;
    shapes.push(Object.assign(cup('jar', [x, 0.02, z], [[0, 0.12], [t * 0.34, 0.36], [t * 0.62, 0.38], [t * 0.8, 0.18], ...(broke ? [] : [[t, 0.2]])], 0.07), { k }), hoop('ring', [x, 0.16, z], 0.26, 0.08, 'y'));
    if (!broke) shapes.push(...both((e) => path('ear', [[x + e * 0.18, t * 0.9, z], [x + e * 0.4, t * 0.84, z], [x + e * 0.36, t * 0.62, z]], 0.045, 0.045, { hard: true })));
  }
  return cast(carveForm({
    K: 12, box: [-1.2, 1.2, 0, 2.2, -1.2, 1.2], shapes, core: CLAY[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? CEDAR[2] : q.tag === 'ear' ? CLAY[2] : Math.abs(q.y - 0.8) < 0.05 || Math.abs(q.y - 0.62) < 0.04 ? [LAPIS[2], TURQ[1], CARN[1], 0x1c1410][q.shape.k] : Math.abs(q.y - 0.71) < 0.05 && mod(Math.atan2(q.x, q.z) * 9, 1) < 0.5 ? 0x241610 : toneAt(q.shape.k % 2 ? ALAB : CLAY, 0.56 + q.ny * 0.24 + grain(q, 2, 931) * 0.36)),
  }), 1);
}

/** The treasury's gold: a drift of coin with cups, a chest and a king's mask in it. `w` metres across half of it. */
export function buildHoard(seed, w = 1.5) {
  const shapes = [ell('coin', [0, 0, 0], [w, 0.62 * w, w * 0.92]), ell('coin', [w * 0.5, 0, w * 0.4], [w * 0.7, 0.34 * w, w * 0.6])];
  const top = 0.56 * w;
  if (seed % 2) shapes.push(slab('chest', [-0.2, top, -0.1], [0.62, 0.34, 0.42], 0.05), path('lid', [[-0.82, top + 0.5, -0.42], [0.42, top + 0.5, -0.42]], 0.34, 0.34, { hard: true }), ell('gem', [-0.2, top + 0.36, 0], [0.5, 0.12, 0.34], { hard: true }));
  else shapes.push(ell('mask', [0, top + 0.36, 0.1], [0.3, 0.38, 0.3], { hard: true }), ell('cloth', [0, top + 0.34, -0.06], [0.48, 0.46, 0.3], { hard: true }), ...both((k) => path('cloth', [[k * 0.4, top + 0.2, 0.06], [k * 0.4, top - 0.36, 0.26]], 0.14, 0.12, { hard: true })));
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + seed;
    const [x, z] = [Math.cos(a) * w * 0.7, Math.sin(a) * w * 0.62];
    if (k % 2) shapes.push(cup('cup', [x, 0.26 * w, z], [[0, 0.12], [0.1, 0.07], [0.3, 0.07], [0.42, 0.2], [0.62, 0.24]], 0.06));
    else shapes.push(ell('gem', [x, 0.36 * w, z], 0.12 + h1(k, seed) * 0.08, { hard: true }));
  }
  return cast(carveForm({
    K: 11, box: [-w - 0.1, w * 1.3, 0, top + 1, -w, w * 1.1], shapes, blend: 0.2, core: GOLD[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'gem') return [TURQ[3], CARN[3], LAPIS[4]][Math.floor(hash3(Math.round(x * 5), Math.round(y * 5), Math.round(z * 5), seed) * 3)];
      if (tag === 'coin') return toneAt(GOLD, 0.56 + (hash3(Math.floor(x * 5.5), Math.floor(y * 8), Math.floor(z * 5.5), seed) - 0.5) * 0.7 + q.ny * 0.14);
      if (tag === 'chest' || tag === 'lid') return Math.abs(mod(x, 0.5) - 0.25) > 0.2 ? GOLD[3] : toneAt(CEDAR, 0.5 + grain(q, 4, 932));
      if (tag === 'cloth') return mod(y, 0.16) < 0.08 ? LAPIS[2] : GOLD[4];
      return tag === 'mask' && z > 0.3 && Math.abs(y - top - 0.42) < 0.04 && Math.abs(Math.abs(x) - 0.12) < 0.08 ? 0x120e10 : au(q, 0.16);
    },
  }), 1);
}

/** The scale the hearts are weighed on: twice as tall as a door, all gold, a feather in one pan and a heart in the other. Faces +z. */
export function buildScale() {
  const pan = (x, y) => [cup('pan', [x, y, 0], [[0, 0.5], [0.2, 1.05], [0.34, 1.2]], 0.1), ...[0, 2.1, 4.2].flatMap((a) => links('chain', [x, y + 2.7, 0], [x + Math.cos(a) * 1.12, y + 0.3, Math.sin(a) * 1.12], 0, 0.1))];
  const shapes = [
    box('stone', [0, 0.3, 0], [1.9, 0.3, 1.3]), box('stone', [0, 0.75, 0], [1.4, 0.18, 0.95]), path('post', [[0, 0.8, 0], [0, 6.8, 0]], 0.3, 0.24, { hard: true }), ...[1.6, 3.4, 5.6].map((y) => hoop('band', [0, y, 0], 0.3, 0.1, 'y')),
    // A jackal's head tops it, and the beam has dipped a hand's breadth to the heart.
    path('beam', [[-3, 6.02, 0], [0, 6.3, 0], [3, 6.58, 0]], 0.18, 0.18, { hard: true }), ell('head', [0, 7.3, 0], [0.36, 0.38, 0.4]), path('head', [[0, 7.24, 0.3], [0, 7.1, 0.96]], 0.22, 0.1), ...both((k) => path('ear', [[k * 0.22, 7.5, -0.06], [k * 0.3, 8.4, -0.12]], 0.15, 0.03, { hard: true })),
    ...both((k) => ell('band', [k * 3, k * 0.28 + 6.3, 0], 0.26, { hard: true })), ...pan(-3, 3.1), ...pan(3, 3.66),
    ell('heart', [-3, 3.86, 0], [0.42, 0.52, 0.42], { hard: true }), path('heart', [[-3, 4.3, 0], [-3, 4.6, 0]], 0.2, 0.24, { hard: true }),
    path('quill', [[3.3, 4, 0], [3, 5, 0], [2.86, 6, 0.1]], 0.05, 0.03, { hard: true }), { tag: 'feather', hard: true, d: (x, y, z) => { const t = (y - 4.1) / 1.9; const c = 3.26 - t * 0.44; return Math.max(Math.abs(z - t * 0.1) - 0.07, Math.abs(x - c) - 0.34 * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)), -t, t - 1); } },
  ];
  return cast(carveForm({
    K: 9, box: [-4.3, 4.3, 0, 8.6, -1.4, 1.4], shapes, core: GOLD[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { tag, x, y } = q;
      if (tag === 'stone') return q.nz > 0.6 && y > 0.1 && y < 0.5 && letter(x, y - 0.05, 0.5, 3) ? LAPIS[1] : stone(q);
      if (tag === 'feather') return mod(y + Math.abs(x - 3.26 + ((y - 4.1) / 1.9) * 0.44) * 0.8, 0.22) < 0.05 ? ALAB[1] : 0xfff6e0 | GLOW;
      if (tag === 'quill') return GOLD[4];
      if (tag === 'heart') return Math.abs(y - 4.34) < 0.06 ? GOLD[3] : toneAt(CARN, 0.5 + q.ny * 0.2 + grain(q, 2, 933) * 0.4);
      if (tag === 'head') return Math.abs(y - 7.36) < 0.06 && q.nz > 0.2 && Math.abs(Math.abs(x) - 0.24) < 0.1 ? SUN : toneAt(BLACK, 0.42 + q.ny * 0.3);
      if (tag === 'ear') return q.nz > 0.5 ? GOLD[3] : BLACK[1];
      if (tag === 'band') return LAPIS[2];
      return tag === 'post' && y < 6 && mod(y * 1.1 + Math.atan2(x, q.z) * 0.32, 0.8) < 0.16 ? TURQ[1] : au(q, 0.06);
    },
  }), 1);
}

/** A stone scarab as big as a cart on its plinth, the sun between its forelegs. Faces +z. */
export function buildGreatScarab(seed) {
  const shapes = [
    box('stone', [0, 0.4, 0], [1.5, 0.4, 1.7]), ell('shell', [0, 1.36, -0.3], [1.1, 0.76, 1.16]), ell('neck', [0, 1.2, 0.74], [0.86, 0.5, 0.44]), ell('neck', [0, 1.1, 1.16], [0.5, 0.32, 0.34]),
    ...both((k) => [0, 1, 2].map((i) => path('leg', [[k * 0.8, 1.1, 0.7 - i * 0.7], [k * 1.36, 1.24, 0.9 - i * 0.84], [k * 1.44, 0.82, 1.2 - i * 1.1]], 0.15, 0.09, { hard: true }))), ell('sun', [0, 1.7, 1.42], 0.42, { hard: true }),
  ];
  return cast(carveForm({
    K: 10, box: [-1.65, 1.65, 0, 2.3, -1.75, 1.9], shapes, blend: 0.14, core: LAPIS[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'stone' ? (Math.abs(q.ny) < 0.5 && letter(Math.abs(q.nx) > 0.6 ? q.z : q.x, q.y - 0.08, 0.6, seed) ? SAND[0] : stone(q, 0, 0.04)) : q.tag === 'sun' ? heat(0.6 + q.ny * 0.3) : q.tag === 'leg' ? au(q) : q.tag === 'shell' && (Math.abs(q.x) < 0.06 || q.z > 0.6) ? GOLD[3] : q.tag === 'shell' && mod(Math.abs(q.x), 0.24) < 0.05 ? LAPIS[0] : toneAt(LAPIS, 0.5 + q.ny * 0.26 + grain(q, 2, 934) * 0.2)),
  }), 1);
}

/** Sand that has come in from the dunes and lies against a wall. Its back is to -z; flat enough at its hem to walk over. */
export function buildDrift(seed, w = 2) {
  const shapes = [ell('sand', [0, -0.1, 0], [w, 0.9, w * 0.8]), ell('sand', [w * 0.5, -0.1, 0.3], [w * 0.7, 0.5, w * 0.6]), path('bone', [[-w * 0.3, 0.3, w * 0.5], [-w * 0.1, 0.5, w * 0.6]], 0.08, 0.06, { hard: true })];
  return cast(carveForm({ K: 8, box: [-w, w * 1.25, 0, 0.9, -w * 0.8, w * 0.95], shapes, blend: 0.4, core: SAND[2], paint: (q) => (q.d > 0 ? 0 : q.tag === 'bone' ? ALAB[3] : toneAt(SAND, 0.72 + (mod(q.x * 0.6 + q.z * 1.5 + vnoise(q.x, 0, q.z, seed) * 1.8, 0.8) < 0.2 ? -0.1 : 0) + q.ny * 0.06)) }), 1);
}

/** Bits of pot, beads and coin on the floor. */
export function buildSherds(seed) {
  const shapes = Array.from({ length: 8 }, (_, k) => {
    const a = k * 0.8 + h1(k, seed) * 2;
    const o = 0.2 + h1(k, seed, 1) * 0.8;
    return Object.assign(ell('bit', [Math.cos(a) * o, 0.03, Math.sin(a) * o], [0.08 + h1(k, seed, 2) * 0.1, 0.06, 0.07 + h1(k, seed, 3) * 0.08], { hard: true }), { k });
  });
  return cast(carveForm({ K: 14, box: [-1.2, 1.2, 0, 0.2, -1.2, 1.2], shapes, core: CLAY[1], paint: (q) => (q.d > 0 ? 0 : [CLAY[3], CLAY[2], GOLD[4], TURQ[2], CLAY[3], LAPIS[3], GOLD[3], ALAB[3]][q.shape.k]) }), 1);
}

/** A lion's head in the wall that sand runs out of, and the heap it has made. Back to -z. The sand is drawn apart. */
export function buildSandSpout(seed) {
  const y = 5.4;
  const shapes = [
    box('stone', [0, y, -0.3], [1.3, 1.3, 0.4]), ell('mane', [0, y + 0.1, 0.1], [1.12, 1.14, 0.5]), ell('face', [0, y + 0.16, 0.5], [0.7, 0.72, 0.56]), ell('face', [0, y - 0.26, 0.96], [0.42, 0.34, 0.4]), ell('nose', [0, y - 0.06, 1.3], [0.18, 0.12, 0.12]), ell('mouth', [0, y - 0.58, 1.02], [0.34, 0.2, 0.5], { hard: true }),
    ...both((k) => [ell('eye', [k * 0.32, y + 0.2, 0.94], [0.13, 0.1, 0.12], { hard: true }), ell('face', [k * 0.62, y + 0.8, 0.2], [0.24, 0.26, 0.18])]),
    ell('sand', [0, 0, 1.5], [1.9, 1, 1.5]),
  ];
  return cast(carveForm({
    K: 9, box: [-2, 2, 0, y + 1.4, -0.7, 3.1], shapes, blend: 0.24, core: SAND[1],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'sand' ? toneAt(SAND, 0.7 + q.ny * 0.12 + (mod(q.y * 3 + vnoise(q.x, 0, q.z, seed) * 2, 1) < 0.3 ? -0.1 : 0)) : q.tag === 'mouth' ? 0x2c1c0c : q.tag === 'eye' ? SUN : q.tag === 'nose' ? CARN[1] : q.tag === 'mane' ? (mod(Math.atan2(q.x, q.y - y) * 3.2 + q.nz * 0.6, 0.62) < 0.2 ? GOLD[1] : GOLD[2]) : q.tag === 'stone' ? stone(q) : stone(q, 0, 0.12, PALE)),
  }), 1);
}

/* ------------------------------------------------------------ the doors ------------------------------------------------------------ */

/** A guard as they are painted, head and legs side on and shoulders square: `a` across, `v` up from his soles, four and a half metres of him. */
function guardMark(a, v) {
  const within = (x, w, y0, y1) => Math.abs(a - x) < w && v > y0 && v < y1;
  if (within(0.98, 0.08, 0, 4.7)) return v > 4.3 ? GOLD[4] : CEDAR[1];
  // A jackal's head, ears up, the striped cloth behind it.
  if (within(-0.08, 0.09, 4.3, 4.9) || within(0.12, 0.07, 4.3, 4.74)) return BLACK[0];
  if (Math.hypot(a - 0.02, v - 4.14) < 0.27 || (v > 3.92 && v < 4.12 && a > 0.1 && a < 0.66)) return Math.hypot(a - 0.12, v - 4.2) < 0.07 ? GOLD[4] : BLACK[1];
  if (within(-0.24, 0.17, 3.4, 4.34)) return mod(v, 0.28) < 0.14 ? LAPIS[2] : GOLD[3];
  if (v > 3.38 && v < 3.7 && Math.abs(a) < 0.5) return mod(a * 4, 1) < 0.5 ? TURQ[2] : CARN[2];
  if (within(0.5, 0.5, 2.86, 3.06) || within(-0.62, 0.11, 2, 3.4)) return CLAY[1];
  if (v > 2.3 && v <= 3.4 && Math.abs(a) < 0.24 + (v - 2.3) * 0.28) return CLAY[1];
  if (within(0, 0.32, 2.12, 2.32)) return GOLD[4];
  if (v > 1.36 && v <= 2.14 && a > -0.32 && a < 0.36 + (2.14 - v) * 0.4) return mod(a * 5 + v, 1) < 0.3 ? LINEN[2] : LINEN[4];
  return v > 0 && v <= 1.4 && (Math.abs(a + 0.18) < 0.12 || Math.abs(a - 0.28 - (1.4 - v) * 0.16) < 0.12 || (v < 0.16 && ((a > -0.3 && a < 0.1) || (a > 0.36 && a < 0.8)))) ? (v > 0.3 && v < 0.44 ? GOLD[3] : CLAY[1]) : 0;
}

/** Half the gateway round a door: a pylon of painted sandstone, battered, a pennon's groove down it. Stands about x 0, looks to -z. */
export function buildPylon(seed) {
  const tall = 8.6;
  const w = (y) => 1.7 - y * 0.05;
  const shapes = [{ tag: 'wall', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - w(y), Math.abs(z) - w(y) * 0.72, -y, y - tall) }, path('roll', [[-1.36, tall, -0.94], [1.36, tall, -0.94]], 0.16, 0.16, { hard: true }), path('roll', [[-1.36, tall, 0.94], [1.36, tall, 0.94]], 0.16, 0.16, { hard: true }), { tag: 'brow', hard: true, d: (x, y, z) => { const f = 0.1 + Math.max(0, y - tall) * 0.5; return Math.max(Math.abs(x) - 1.3 - f, Math.abs(z) - 0.86 - f, tall + 0.1 - y, y - tall - 1); } }, box('foot', [0, 0.24, 0], [1.94, 0.24, 1.46])];
  return cast(carveForm({
    K: 7, box: [-2.1, 2.1, 0, tall + 1.1, -1.7, 1.7], shapes, core: SAND[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const bare = worn(q, seed, 0.78);
      if (tag === 'roll') return mod(x, 0.4) < 0.2 ? LAPIS[2] : GOLD[3];
      if (tag === 'brow') return bare ? stone(q, 0, 0.1) : mod(Math.abs(q.nx) > 0.5 ? z : x, 0.44) < 0.2 ? TURQ[1] : mod(Math.abs(q.nx) > 0.5 ? z : x, 0.88) < 0.44 ? CARN[2] : GOLD[3];
      if (tag === 'foot') return stone(q);
      if (Math.abs(q.nz) < 0.6 || q.nz > 0) return stone(q, 0.95);
      // A guard with his staff cut in the face of it, letters over him.
      const v = y - 0.8;
      const a = -x;
      const part = guardMark(a, v);
      if (part) return bare ? SAND[2] : part;
      if (y > 5.9 && y < 7.9 && Math.abs(Math.abs(x) - 0.54) < 0.42 && letter(Math.abs(x) - 0.54, y, 0.74, seed + (x > 0 ? 3 : 0))) return bare ? SAND[1] : LAPIS[1];
      return Math.abs(y - 5.7) < 0.08 || Math.abs(y - 8.1) < 0.08 ? (bare ? SAND[1] : CARN[1]) : stone(q, 0.95, 0.1, PALE);
    },
  }), 1);
}

/** The lintel between two pylons: a winged sun in gold and lapis, nine metres from tip to tip. Looks to -z, hangs from its middle. */
export function buildWingedSun() {
  const shapes = [
    box('beam', [0, 0.3, 0.2], [4.6, 0.62, 0.5]), box('beam', [0, 1.1, 0.2], [4.9, 0.24, 0.7]), ell('sun', [0, 0, -0.34], [0.92, 0.92, 0.26], { hard: true }), hoop('rim', [0, 0, -0.42], 0.96, 0.13, 'z'),
    { tag: 'wing', hard: true, d: (x, y, z) => { const a = Math.abs(x); const t = a / 4.4; const top = 0.5 - t * 0.1; const low = -0.62 + t * 0.55; return Math.max(a - 4.4, y - top, low - y, Math.abs(z + 0.4) - 0.14); } },
    ...both((k) => path('snake', [[k * 0.6, -0.8, -0.4], [k * 1.1, -1, -0.5], [k * 1.2, -0.5, -0.64], [k * 1.2, -0.1, -0.7]], 0.14, 0.1, { hard: true })),
  ];
  return cast(carveForm({
    K: 9, box: [-5, 5, -1.3, 1.5, -0.9, 1], shapes, core: SAND[1],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'sun' ? (q.nz < -0.4 ? LAMP : au(q)) : q.tag === 'rim' || q.tag === 'snake' ? au(q, 0.1) : q.tag === 'wing' ? featherTone(q.y * 3.2 + 9, (Math.abs(q.x) - 0.6) * 4.4, Math.min(1, Math.max(0, (0.5 - q.y) / 1.1))) : q.y > 0.9 ? (mod(q.x, 0.5) < 0.25 ? LAPIS[2] : GOLD[3]) : stone(q)),
  }), 1);
}

/** The door itself: one slab of dark stone `span` wide and `tall` high, the Sphinx's eye cut in it. Looks to -z. */
export function buildDoorSlab(span, tall) {
  const w = span / 2;
  const shapes = [slab('slab', [0, tall / 2, 0], [w, tall / 2, 0.42], 0.05), slab('bar', [0, 0.5, 0], [w + 0.02, 0.3, 0.52], 0.04), slab('bar', [0, tall - 0.4, 0], [w + 0.02, 0.3, 0.52], 0.04), hoop('ring', [0, tall * 0.54, -0.38], 1.72, 0.14, 'z'), ...both((k) => slab('bar', [k * (w - 0.24), tall / 2, 0], [0.22, tall / 2, 0.5], 0.04))];
  return cast(carveForm({
    K: 9, box: [-w - 0.1, w + 0.1, 0, tall + 0.05, -0.7, 0.7], shapes, core: SAND[0],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, tag } = q;
      if (tag === 'ring') return au(q);
      if (tag === 'bar') return mod(x + y, 0.7) < 0.3 ? LAPIS[2] : au(q, -0.04);
      const v = y - tall * 0.54;
      const r = Math.hypot(x, v);
      if (r < 1.6) {
        const e = eyeMark(x, v, 1.24);
        if (e && Math.abs(q.nz) > 0.5) return e === 2 ? WHITE : LAMP;
        return toneAt(LAPIS, 0.3 + grain(q, 1.6, 935) * 0.4);
      }
      // Rays, and the riddle in as many tongues as have been tried.
      if (r < 2.3 && mod(Math.atan2(x, v) * 2.546, 1) < 0.34) return GOLD[3];
      return mod(y, 0.9) < 0.07 ? SAND[0] : letter(mod(x + 9, 0.6) - 0.3, y, 0.42, Math.floor((x + 9) / 0.6)) && r > 2.4 ? SAND[0] : stone(q, 0, -0.08);
    },
  }), 1);
}

/* ------------------------------------------------------------ the Sanctum ------------------------------------------------------------ */

/**
 * The dais of the Question: three steps of gold and lapis, and at the back of it a sun disc as wide as a house is tall
 * between outstretched wings, held up by two kneeling lions. Faces +z.
 */
export function buildDais() {
  const step = (hw, y0, y1, z0, z1) => ({ tag: 'step', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - hw, y0 - y, y - y1, z0 - z, z - z1) });
  const D = [0, 7.6, -2.6];
  const shapes = [
    step(8.4, 0, 0.6, -4, 4.2), step(7.2, 0.6, 1.2, -4, 3), step(6, 1.2, 1.8, -4, 1.8),
    // The sun on its horizon.
    { tag: 'disc', hard: true, d: (x, y, z) => Math.max(Math.hypot(x, y - D[1]) - 3.1, Math.abs(z - D[2]) - 0.3) }, hoop('rim', D, 3.2, 0.3, 'z'), box('horizon', [0, 3, -2.7], [3.4, 1.3, 0.7]),
    { tag: 'wing', hard: true, d: (x, y, z) => { const a = Math.abs(x) - 2.8; const t = a / 4.6; return Math.max(-a, a - 4.6, y - 8.6 - t * 2.4, 5.6 + t * 3.4 - y, Math.abs(z + 2.7) - 0.24); } },
    ...both((k) => [
      ell('lion', [k * 4.6, 2.9, -1.4], [0.9, 1.1, 1.5]), ell('lion', [k * 4.6, 3.6, -0.4], [0.84, 1.1, 0.8]), ell('mane', [k * 4.6, 4.7, -0.1], [0.92, 0.96, 0.7]), ell('lion', [k * 4.6, 4.76, 0.4], [0.5, 0.5, 0.5]), ell('lion', [k * 4.6, 4.5, 0.82], [0.3, 0.25, 0.3]), ...both((e) => [path('lion', [[k * 4.6 + e * 0.42, 3.4, 0.1], [k * 4.6 + e * 0.42, 2, 0.9]], 0.36, 0.28), ell('lion', [k * 4.6 + e * 0.42, 1.98, 1.2], [0.3, 0.2, 0.42]), ell('eye', [k * 4.6 + e * 0.22, 4.86, 0.84], [0.09, 0.08, 0.1], { hard: true })]),
      path('snake', [[k * 1.6, 10.3, -2.6], [k * 1.9, 11.2, -2.4], [k * 1.6, 11.9, -2.1]], 0.3, 0.18, { hard: true }),
    ]),
  ];
  return cast(carveForm({
    K: 5.5, box: [-8.6, 8.6, 0, 12.2, -4.1, 4.4], shapes, blend: 0.3, core: SAND[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'step') {
        if (q.ny > 0.6) return mod(x, 1.2) < 0.1 || mod(z, 1.2) < 0.1 ? GOLD[1] : (Math.floor(x / 1.2) + Math.floor(z / 1.2)) % 2 ? toneAt(LAPIS, 0.4 + grain(q, 1.4, 936) * 0.3) : au(q, -0.12);
        const v = mod(y, 0.6) - 0.3;
        return Math.abs(v) < 0.16 ? (mod(x + z, 0.8) < 0.4 ? LAPIS[2] : CARN[2]) : GOLD[3];
      }
      if (tag === 'disc') {
        const e = eyeMark(x, y - D[1], 2);
        if (Math.abs(q.nz) < 0.5) return au(q);
        const r = Math.hypot(x, y - D[1]);
        return e === 2 ? WHITE : e ? LAPIS[1] : r > 2.5 && mod(Math.atan2(x, y - D[1]) * 3.82, 1) < 0.5 ? SUN : r > 2.4 ? GOLD[3] : heat(0.62 - r * 0.12 + grain(q, 1, 937) * 0.2);
      }
      if (tag === 'rim' || tag === 'snake') return au(q, 0.1);
      if (tag === 'horizon') return Math.abs(q.nz) > 0.5 && letter(mod(x + 9, 0.9) - 0.45, y - 0.2, 0.74, Math.floor((x + 9) / 0.9)) ? LAMP : stone(q, 0, 0, SAND);
      if (tag === 'wing') { const t = (Math.abs(x) - 2.8) / 4.6; return featherTone((y - t * 3) * 2.2 + 9, (Math.abs(x) - 2.8) * 2.6, Math.min(1, Math.max(0, 1 - (y - 5.6 - t * 3.4) / 3))); }
      if (tag === 'eye') return TURQ[3] | GLOW;
      return tag === 'mane' ? (mod(Math.atan2(Math.abs(x) - 4.6, y - 4.7) * 3.2, 0.62) < 0.2 ? LAPIS[2] : LAPIS[3]) : au(q);
    },
  }), 1);
}

/* ------------------------------------------------------------ the Buried Sphinx, above ground ------------------------------------------------------------ */

/** The stone Sphinx the dunes have buried to the shoulders, twelve metres of her still out of the sand. Faces +z, the gate between her paws. */
export function buildBuriedSphinx() {
  const shapes = [
    // Back and haunches, going down into the sand behind.
    ell('body', [0, 1.2, -7], [4.2, 4.2, 8]), ell('body', [0, 2, -1.6], [4, 4.6, 3.6]), ell('body', [0, 0.6, -13], [4.4, 3.4, 4.6]),
    ...both((k) => [path('body', [[k * 3.4, 0.7, 0], [k * 4.4, 0.8, 8.4]], 1.4, 1.24), ell('paw', [k * 4.5, 0.9, 9.4], [1.5, 1.2, 1.6]), ...[-0.9, -0.3, 0.3, 0.9].map((i) => ell('paw', [k * 4.5 + i, 0.6, 10.7], [0.36, 0.7, 0.6]))]),
    path('neck', [[0, 5, -1], [0, 8, -0.4]], 2, 1.7), ell('head', [0, 9.4, 0.4], [1.7, 2.1, 1.7]), ell('head', [0, 8.2, 1], [1.2, 1, 1.2]), ell('nose', [0.12, 9.1, 2.06], [0.3, 0.46, 0.24]), ell('head', [0, 8.36, 1.94], [0.56, 0.18, 0.28]),
    ...both((k) => [ell('cloth', [k * 1.9, 9.2, -0.6], [1.5, 2.4, 1.5]), path('cloth', [[k * 2.3, 8, 0], [k * 2.1, 4.4, 1.2]], 0.96, 0.8, { hard: true, flat: 1.3 }), ell('head', [k * 1.74, 9.3, 0.3], [0.2, 0.4, 0.32]), ell('brow', [k * 0.72, 9.98, 1.76], [0.62, 0.2, 0.4])]),
    ell('cloth', [0, 11.1, -0.3], [2.3, 1.3, 1.9]), path('snake', [[0, 10.9, 1.6], [0, 12, 2], [0, 12.7, 1.6]], 0.36, 0.2, { hard: true }), path('beard', [[0, 7.4, 1.9], [0, 5.9, 2.4]], 0.44, 0.34, { hard: true }),
  ];
  return cast(carveForm({
    K: 4.6, box: [-6.4, 6.4, 0, 13, -14, 11.6], shapes, blend: 0.7, core: SAND[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      // Beds of the hill she was cut from, scoured by the sand; what is left of the paint is on her headcloth.
      const bed = mod(y + vnoise(x * 0.3, 0, z * 0.3, 938) * 0.8, 1.5);
      const scour = bed < 0.24 ? -0.24 : bed > 1.2 ? 0.1 : 0;
      if ((tag === 'head' || tag === 'brow') && z > 0.9) {
        const ex = Math.abs(x) - 0.7;
        if (Math.abs(y - 9.56) < 0.24 - ex * ex * 0.4 && Math.abs(ex) < 0.5) return Math.abs(ex) < 0.2 ? EMBER : 0x2a1c10;
        if (Math.abs(y - 8.36) < 0.09 && Math.abs(x) < 0.6) return SAND[0];
      }
      if (tag === 'cloth') return mod(y * 0.9 + Math.abs(x) * 0.4, 0.8) < 0.36 ? (vnoise(x * 0.7, y * 0.7, z * 0.7, 939) > 0.5 ? LAPIS[2] : SAND[1]) : stone(q, 0, 0.04 + scour, PALE);
      if (tag === 'snake') return vnoise(x, y, z, 940) > 0.45 ? GOLD[3] : SAND[2];
      return toneAt(SAND, 0.56 + q.ny * 0.2 - q.crease * 0.24 + scour + grain(q, 0.8, 941) * 0.36);
    },
  }), 1);
}
