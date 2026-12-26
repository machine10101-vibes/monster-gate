import { clamp01, ell, horn, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import {
  EAR, FACE, FINE, FUR, GOLD, HAIR, HIDE, JAW, K, LEAN, SKIN, STEEL, ear, elfBoot, elfEye, faceC, furC, furry, hairC, handOf, jaw, joinElf, lights, neck, round, skullOf, worn,
} from './elfForm.js';
import { around, cloth, fist, foreArm, hide, lit, metal, palm, rucked, shin, skinC, thigh, upperArm, worked } from './manForm.js';
import { edged, lapped, plate, solid } from './plateForm.js';

/**
 * The Dark Elf Scout, carved in pieces over the elf of src/entities/elfForm.js: lean and travel-worn, his silver hair caught
 * up in a gold band, a wolf's pelt over one shoulder and gilded steel on the other, a violet cloak under his bedroll, and a
 * crescent of a blade with a lit jade edge.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const JADE = lights([0x0a6a52, 0x12a37c, 0x2ce0ac, 0x7dffd8, 0xe2fff4]);
const PAINT = [0x0d4a3e, 0x157060, 0x22a088];
const VIOLET = [0x140a26, 0x22123f, 0x341d5c, 0x492b7c, 0x623f9e, 0x8160bc];
const SLATE = [0x1b222e, 0x2b3543, 0x40505f, 0x5a6c7c, 0x7a8d9b, 0x9fb0bb];
const TROUSER = [0x100c12, 0x1c161f, 0x2b2230, 0x3c3042, 0x514257];
const ROLL = [0x4d4638, 0x6f6650, 0x948a6c, 0xb7ad8c, 0xd6ceb0];

const gold = (q, more = 0) => metal(GOLD, q, more);
const steel = (q, more = 0) => metal(STEEL, q, more - 0.14);
const leather = (q, more = 0) => worn(HIDE, q, more);
const FRONT = (y) => 3.3 + 0.75 * ramp01(1, 9, y) - 0.9 * ramp01(10, 13, y);

/** The strap over his left shoulder: how far off its middle a point is, and how far along it. */
const strap = (x, y) => [x * 0.72 + (y - 6.6) * 0.69, (y - 6.6) * 0.72 - x * 0.69];

const chest = () => ({
  K, box: [-8.6, 8.6, -3.2, 17, -9.6, 7.2], blend: 1.1, core: HIDE[0], skin: 1.3,
  shapes: [
    LEAN, pair(ell('body', [2.4, 9.2, 2.2], [2.5, 2, 1.6])), neck(),
    // A jerkin of boiled leather over a violet shirt: a breastpiece, and three bands lapped below it.
    lapped(solid('band', LEAN, 0.5, (x, y, z) => max(y - 5.4 - abs(x) * 0.12, -2.4 - y)), 2.3, 0.32, { from: -2.4, dip: 0.24 }),
    solid('breast', LEAN, 0.85, (x, y, z) => max(4.4 + abs(x) * 0.22 * (z > 0 ? 1 : 0.4) - y, y - 11.6 + max(0, 2.6 - abs(x)) * 0.5, abs(x) - 5.1 - (y < 9 ? 1 : 0))),
    plate('strap', LEAN, 1.15, 0.36, (x, y) => max(abs(strap(x, y)[0]) - 0.95, y - 13)),
    // Two throwing knives in it.
    ...[-2.4, 1].flatMap((t) => {
      const [x, y] = [-t * 0.69, 6.6 + t * 0.72];
      const z = FRONT(y) + 1.6;
      return [slab('blade', [x - 0.75, y - 0.72, z - 0.1], [0.5, 1.5, 0.26], 0.15, { rot: [0, 0, -0.78] }), path('hilt', [[x + 0.1, y + 0.1, z], [x + 1.25, y + 1.2, z - 0.05]], 0.34, 0.34, { hard: true }), ell('stud', [x + 1.5, y + 1.45, z - 0.05], [0.48, 0.48, 0.48], { hard: true })];
    }),
    // His scarf, wound twice round and brought to a point on his chest.
    worked(loft('scarf', 'y', [[11.3, 0, -0.2, 4.6, 4.2, 4], [12.7, 0, -0.1, 4.5, 4.5, 4], [14.2, 0, -0.2, 3.7, 3.8, 3.7], [15.4, 0, -0.3, 2.9, 3, 3.1], [15.9, 0, -0.3, 2.3, 2.4, 2.5]], { hard: true }), (x, y, z) => 0.34 * sin(y * 2.7 + atan2(x, z) * 1.1 + 0.6) + 0.14 * sin(atan2(x, z) * 7)),
    plate('scarf', LEAN, 1.75, 0.36, (x, y, z) => max(abs(x + 0.3) - (y - 8) * 0.62, y - 12.4, 1.2 - z)),
    // The collar of the pelt, behind his neck.
    furry(loft('fur', 'y', [[9.6, 0, -2.4, 6.4, 1.8, 3], [11.4, 0, -2.2, 6.2, 2, 3.4], [13.2, 0, -2, 4.6, 1.8, 3], [14.4, 0, -2.2, 3, 1.2, 2]], { hard: true }), 1),
    // His blankets, rolled, across the top of his back.
    path('roll', [[-5.4, 8.2, -7], [5.4, 8.2, -7]], 2.05, 2.05, { hard: true }),
    ...[-3, 3].map((x) => path('tie', [[x, 10.4, -5.6], [x, 10.3, -7.2], [x, 9, -9], [x, 7.2, -9], [x, 6, -7.4], [x, 6.4, -5]], 0.42, 0.42, { hard: true })),
    ...[-3, 3].map((x) => slab('buckle', [x, 8.2, -9.35], [0.75, 0.8, 0.3], 0.15)),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'skin': return skinC(SKIN, q, -0.08);
      case 'scarf': return cloth(SLATE, q, 0.1 * sin(y * 2.7 + round(q) * 1.1 + 2) + (z > 1 && y < 11 && abs(abs(x + 0.3) - (y - 8) * 0.62 + 0.55) < 0.24 ? 0.3 : 0));
      case 'fur': return furC(FUR, q, -0.04);
      case 'strap': return abs(strap(x, y)[0]) > 0.62 ? leather(q, 0.16) : leather(q, -0.12);
      case 'blade': return steel(q, 0.18);
      case 'hilt': return floor((x + y) * 1.7 + 40) % 2 ? HIDE[1] : VIOLET[3];
      case 'stud': return gold(q, 0.1);
      case 'buckle': return hypot(x - Math.sign(x) * 3, y - 8.2) < 0.36 ? HIDE[0] : gold(q);
      case 'tie': return leather(q, 0.12);
      case 'roll': {
        const r = hypot(y - 8.2, z + 7);
        const a = atan2(y - 8.2, z + 7);
        // The turns of it show at its ends.
        if (abs(x) > 5.6) return abs(((r * 1.35 + a / (2 * PI) + 9) % 1) - 0.5) < 0.17 ? ROLL[0] : toneAt(ROLL, 0.55 + 0.1 * sin(a * 3));
        return abs(abs(x) - 1.3) < 0.34 || abs(abs(x) - 4.7) < 0.3 ? cloth(VIOLET, q, 0.12) : cloth(ROLL, q, 0.1 * sin(a * 5 + x * 0.4));
      }
      case 'band': {
        const l = q.shape.lame ? q.shape.lame(x, y, z) : 0.5;
        return leather(q, l > 0.86 ? -0.34 : l < 0.2 ? 0.22 : 0.02);
      }
      case 'breast': {
        const e = q.shape.edge(x, y, z);
        if (e < 0.5) return leather(q, 0.34);
        if (e < 0.8) return leather(q, -0.24);
        // A crescent burnt into it, and a seam down the back.
        if (z > 0 && abs(e - 1.3) < 0.2 && floor((x + y) * 1.4 + 60) % 2) return HIDE[5];
        return z < 0 && abs(x) < 0.24 ? HIDE[0] : leather(q, 0.02);
      }
      default: return cloth(VIOLET, q, -0.02);
    }
  },
});

const hips = () => ({
  K, box: [-8, 8, -4.8, 3.6, -6.6, 7], blend: 1.1, core: TROUSER[0], skin: 1.2,
  shapes: [
    loft('hose', 'y', [[-4.4, 0, 0, 4.7, 2.9, 3.4], [-2, 0, 0, 4.9, 3.2, 3.5], [0.4, 0, 0, 4.6, 3.3, 3.3], [3.4, 0, 0.1, 4.2, 3.2, 2.9]]),
    loft('belt', 'y', [[-0.2, 0, 0, 5.3, 4, 3.9], [1.6, 0, 0, 5.2, 4, 3.8]], { hard: true }),
    // A second belt, slack over his right hip.
    { tag: 'slack', hard: true, d: (x, y, z) => { const r = hypot(x / 5.9, z / 4.6); return max(abs(r - 1) * 4.6 - 0.32, abs(y + 0.9 + x * 0.2) - 0.6); } },
    slab('buckle', [0, 0.7, 4.2], [1.4, 1.3, 0.5], 0.4),
    // Pouches, and a coil of rope at his left side.
    slab('pouch', [4.4, -2.6, 3], [1.25, 1.35, 1], 0.5, { rot: [0, 0.85, 0] }), slab('flap', [4.6, -1.9, 3.25], [1.4, 0.8, 1], 0.4, { rot: [0, 0.85, 0] }),
    slab('pouch', [5.9, -2.7, -1.2], [0.95, 1.5, 1.3], 0.5), slab('flap', [6.05, -1.9, -1.2], [1, 0.85, 1.45], 0.4),
    ...[0, 1, 2].map((i) => ({ tag: 'rope', hard: true, i, d: (x, y, z) => { const v = hypot(y + 2, z - 0.1) - 1.75 + i * 0.12; return hypot(v, x + 5.5 + i * 0.52) - 0.4; } })),
    // The knife across the small of his back.
    path('sheath', [[2.6, 1.4, -4.6], [-2.8, -0.6, -4.9]], 0.78, 0.5, { hard: true }), path('hilt', [[2.8, 1.5, -4.6], [5, 2.3, -4.4]], 0.42, 0.42, { hard: true }), ell('stud', [5.3, 2.4, -4.4], [0.6, 0.6, 0.6], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'buckle': return hypot(x, y - 0.7) < 0.62 ? (d > -0.3 ? 0 : JADE[hypot(x, y - 0.7) < 0.32 ? 3 : 2]) : gold(q, 0.06);
      case 'stud': return gold(q);
      case 'belt': return y > 1.1 || y < 0.25 ? leather(q, 0.24) : leather(q, abs(((round(q) * 5 + 40) % 1.5) - 0.75) < 0.24 ? 0.4 : -0.04);
      case 'slack': return leather(q, 0.1);
      case 'pouch': return leather(q, -0.02);
      case 'flap': return leather(q, 0.18);
      case 'sheath': return leather(q, -0.14);
      case 'hilt': return floor((x - y) * 1.6 + 40) % 2 ? HIDE[1] : VIOLET[3];
      case 'rope': return toneAt(ROLL, lit(q, sin(atan2(y + 2, z) * 13 + q.shape.i) > 0 ? 0.06 : -0.26));
      default: return hide(TROUSER, q);
    }
  },
});

const torn = (x, s, k = 0.9) => k * vnoise(x * 0.8 + s, 3, 0, 8) + k * 0.6 * abs(sin(x * 1.9 + s));
/** A kilt of pelts, and the violet tongue of his sash down the front of it. */
const skirts = () => {
  const bell = loft('fur', 'y', [[-8.6, 0, -0.2, 6.8, 5, 5.6], [-5, 0, -0.1, 6.1, 4.6, 4.9], [-1.5, 0, 0, 5.3, 4, 4.1], [1, 0, 0, 4.9, 3.7, 3.8]]);
  const hem = (a) => -4.6 - 1.7 * abs(sin(a * 4.5 + 0.4)) - 1.6 * vnoise(a * 3 + 9, 0, 0, 6);
  const pelt = furry(bell, 0.6);
  return {
    K, box: [-8.4, 8.4, -14.6, 1, -7, 7], blend: 0.2, core: FUR[0],
    shapes: [
      { tag: 'fur', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(pelt.d(x, y, z)) - 0.42, hem(a) - y, y - 0.6, z > 0 ? 1.7 - y * 0.12 - abs(x) : -9); } },
      { tag: 'sash', hard: true, d: (x, y, z) => max(abs(z - 4.35 + y * 0.055 - 0.26 * cos(x * 1.5)) - 0.36, abs(x) - 2.1 - y * 0.05, y - 0.9, -13.6 + abs(x) * 1.5 + torn(x, 2, 0.5) - y) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      if (q.tag === 'fur') return bell.d(x, y, q.z) < -0.2 ? toneAt(HIDE, 0.25) : furC(FUR, q, -0.06 - 0.05 * (y + 4));
      const v = y + 13.6 - abs(x) * 1.5 - torn(x, 2, 0.5);
      const w = 2.1 + y * 0.05 - abs(x);
      if (w < 0.42 || (v > 0.5 && v < 1)) return gold(q, -0.16);
      // A crescent worked into it.
      const c = max(hypot(x, y + 8.4) - 1.15, 0.92 - hypot(x, y + 7.7));
      return c < 0 ? toneAt(GOLD, 0.62) : cloth(VIOLET, q, 0.12 * cos(x * 1.5) + 0.06);
    },
  };
};

/** The cloak: it hangs from under the pelt and the bedroll to the middle of his calves, slit to the waist and worn to rags at the hem. */
export const CLOAK_AT = [0, 12, -4];
const cloak = () => {
  const LOW = -27.5;
  const half = (y) => 5.2 + 3.7 * ramp01(1, LOW, y);
  const fold = (x, y) => cos(x * 1.25 + 0.8 * vnoise(y * 0.08, 0, 0, 5)) * (0.2 + 0.8 * ramp01(-3, -22, y));
  const back = (x, y) => -0.7 - 2.1 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (3.6 - 0.9 * ramp01(0, LOW, y)) + 0.6 * fold(x, y);
  const hem = (x) => LOW + torn(x, 3, 1.5) + (x / 9) ** 2 * 2;
  const slit = (y) => (y < -15 ? 0.16 + (-15 - y) * 0.045 : -9);
  return {
    K: 1.9, box: [-9.6, 9.6, LOW - 0.4, 1.6, -5, 4.6], blend: 0.2, core: VIOLET[1],
    shapes: [{ tag: 'cloak', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.42, (abs(x) - half(y)) * 0.8, y - 1, hem(x) - y, slit(y) - abs(x)) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const f = fold(x, y);
      if (z > back(x, y) + 0.02) return cloth(SLATE, q, -0.2 - 0.1 * f);
      const v = y - hem(x);
      const w = min(half(y) - abs(x), y < -15 ? abs(x) - slit(y) : 9);
      // A border of jade thread, and knots of it above the hem.
      if (abs(v - 2.6) < 0.24 || abs(w - 0.8) < 0.22) return PAINT[2];
      const k = abs(((x + 30) % 2.6) - 1.3) + abs(v - 4.3);
      if (k < 0.75) return PAINT[k < 0.4 ? 2 : 1];
      return cloth(VIOLET, q, -0.2 * f + (v < 2.2 ? -0.16 : 0.04));
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** How far above his hairline a point of his head is. */
const line = (x, y, z) => (z > 0 ? y - 7.35 + abs(x) * 0.16 + (1 - min(1, abs(x) / 0.9)) * 0.7 - max(0, abs(x) - 2.2) * 0.9 : y - 1.4 - max(0, z + 1.4) * 2.6);
const head = () => ({
  K: FACE, box: [-4.4, 4.4, -2.8, 12, -5.2, 5], shell: 0.45, blend: 0.75, core: SKIN[0], skin: 1.6,
  shapes: [
    ...skullOf(),
    ell('hair', [0, 8.7, -1.6], [1.75, 1.2, 1.75], { hard: true }),
    loft('band', 'y', [[9.2, 0, -1.7, 1.35, 1.35, 1.35], [9.7, 0, -1.7, 1.55, 1.55, 1.55], [10.7, 0, -1.7, 1.4, 1.4, 1.4]], { hard: true }),
    // The locks that have come loose before his ears.
    pair(path('lock', [[2.35, 7, 1.7], [2.95, 5, 1.9], [2.85, 2, 1.9], [2.6, -0.6, 2.1], [2.75, -2.2, 2.4]], 0.5, 0.14, { hard: true, flat: 0.8 })),
    path('lock', [[1.3, 7.8, 2.5], [2.1, 6.4, 2.9], [2.4, 4.6, 2.9]], 0.34, 0.1, { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (q.tag === 'band') return d > 0 ? 0 : gold(q, abs(y - 10) < 0.2 ? -0.2 : 0.06);
    if (q.tag === 'lock') return d > 0 ? 0 : hairC(HAIR, q, x * 6 + z * 5, 0.06);
    if (q.tag === 'hair') return d > 0 ? 0 : hairC(HAIR, q, atan2(x, z + 1.7) * 9);
    const up = line(x, y, z);
    if (up > 0 && (q.tag === 'skin' || q.tag === 'brow')) return d > 0.42 * min(1, up * 1.6) ? 0 : hairC(HAIR, q, atan2(x, z + 1.7) * 13, up < 0.4 ? -0.24 : 0);
    if (d > 0) return 0;
    if (y < 1.95 && z > 0.9 && z < 2.75 && abs(x) < 1.2) return 0x1c0a1c;
    if (z > 1.4 && q.tag === 'skin' || q.tag === 'brow') {
      const e = q.tag === 'brow' ? 0 : elfEye(x, y, JADE);
      if (e) return e;
      // The mark on his brow.
      const m = abs(x) * 1.5 + abs(y - 6.15);
      if (z > 2 && m < 0.95) return d > -0.1 ? JADE[m < 0.4 ? 3 : 2] : JADE[1];
      // A stroke of war paint under each eye.
      const u = abs(x) - 1.7;
      if (q.tag === 'skin' && z > 1 && abs(y - 2.85 - u * 0.4) < 0.24 && u > -0.6 && u < 1) return PAINT[2];
    }
    return faceC(q);
  },
});

/** The tail of his hair, from the band: up, over and down behind him. */
const TAIL_AT = [0, 10.4, -1.7];
const tail = () => {
  const strands = [[0, 0, 0], [-0.75, 0.3, 1], [0.8, -0.2, 0.8], [0.1, 0.7, 1.7]].map(([x, up, short], i) => path('tail', [[x * 0.4, -0.4, 0], [x * 0.8, 2 + up, -0.8], [x, 2.4 + up, -2.8], [x * 1.2, 0.2 + up, -4.7], [x * 1.3, -4.4, -5], [x * 0.9 + (i - 1.5) * 0.4, -9.6 + short * 1.6, -4.3]], 0.95 - i * 0.08, 0.16, { hard: true }));
  return {
    K: 2.2, box: [-2.8, 2.8, -10.4, 4.6, -6.8, 1.4], blend: 0.3, core: HAIR[1], shapes: strands,
    paint: (q) => (q.d > 0 ? 0 : hairC(HAIR, q, q.x * 7 + q.shape.along(q.x, q.y, q.z) * 3, 0.04 - 0.1 * q.shape.along(q.x, q.y, q.z))),
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

/** Steel lapped over his right shoulder, edged with gold, a crescent of light on it. */
const CAP = [6.3, 12.3, -0.2];
const pauldron = () => {
  const dome = ell('steel', [0.9, 0.2, 0], [4, 3.7, 4.1]);
  const low = (y, r) => ell('steel', [1.2, y, 0], [r, 3.6, r]);
  return {
    K, box: [-4, 6.4, -7, 5, -5.4, 5.4], blend: 0.4, core: STEEL[0], skin: 1.3,
    shapes: [
      solid('steel', dome, 0.45, (x, y, z) => max(-0.7 - y + abs(z) * 0.2, (-2.6 - x) * 0.9)),
      solid('steel', low(-1.6, 3.5), 0.42, (x, y, z) => max(-2.9 - y + abs(z) * 0.24, y + 0.2, (-0.9 - x) * 0.9)),
      solid('steel', low(-3.4, 3.1), 0.42, (x, y, z) => max(-5.2 - y + abs(z) * 0.3, y + 2.4, (-0.5 - x) * 0.9)),
      path('ridge', [[1.2, 4.2, -2.6], [1.5, 4.7, 0], [1.2, 4.2, 2.6]], 0.42, 0.42, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'ridge') return gold(q);
      if (x > 2 && y > -0.4 && q.shape.deep(x, y, z) < 0.8) {
        const c = max(hypot(z, y - 1.3) - 1.35, 1.05 - hypot(z - 0.55, y - 1.75));
        if (c < 0) return d > -0.2 ? 0 : JADE[c < -0.22 ? 3 : 1];
        if (c < 0.34) return STEEL[0];
      }
      return edged(q, steel, gold, 0.52);
    },
  };
};
/** The pelt over his left shoulder, its paw and claws hanging down the front of it (carved for +x, as every piece of his left is turned over). */
const pelt = () => ({
  K, box: [-4.6, 6.6, -9, 5, -6, 6.6], blend: 1, core: FUR[0], skin: 1.4,
  shapes: [
    furry(ell('fur', [0.7, 0.2, -0.1], [4.7, 3.9, 4.9]), 1.1),
    ...[-1.1, -0.6, -0.1, 0.4, 0.9, 1.4, 1.9, 2.4, 2.9, 3.6].map((a, i) => path('fur', [[0.9 + sin(a) * 3.6, -0.8, cos(a) * 3.8], [1.2 + sin(a) * 4.1, -3.4, cos(a) * 4.2], [1.3 + sin(a + 0.12) * 4, -5.6 - (i % 3) * 0.9, cos(a + 0.12) * 4.1]], 1.25, 0.2)),
    // The paw.
    path('paw', [[-1.4, 1.2, 4], [-1.9, -2, 5.1], [-1.8, -4.6, 5.2]], 1.15, 1.05, { hard: true }), ell('paw', [-1.8, -5.2, 5.35], [1.35, 1.15, 0.95], { hard: true }),
    ...[-0.85, 0, 0.85].map((o) => horn('claw', [-1.8 + o, -6, 5.6], [o * 0.2, -1, 0.25], 1.5, 0.32)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'claw') return toneAt(HIDE, 0.5 + 0.4 * q.shape.along(q.x, q.y, q.z));
    if (q.tag === 'paw' && q.y < -4.9 && abs(abs(q.x + 1.8) - 0.45) < 0.13) return FUR[0];
    // Darker along the back of it.
    return furC(FUR, q, 0.02 - 0.26 * max(0, 1 - abs(q.z + 0.6) / 1.6) * (q.y > -1 ? 1 : 0));
  },
});

const arm = (side) => () => ({
  K, box: [-3.6, 3.6, -10.2, 3, -3.6, 3.6], shell: 0.5, blend: 1.2, core: SKIN[1],
  shapes: upperArm('skin', side, 0.82),
  paint(q) {
    const { y, d } = q;
    // A strap round it, and bands of jade drawn on the skin.
    if (abs(y + 4.5) < 0.6) return d > 0.45 ? 0 : leather(q, abs(y + 4.5) > 0.38 ? 0.24 : -0.06);
    if (d > 0) return 0;
    const a = around(q);
    const w = y + 6.5 + 0.55 * abs(((a * 2.2 + 20) % 2) - 1);
    if (abs(w) < 0.24 || abs(w - 0.8) < 0.17) return PAINT[w < 0.3 ? 2 : 1];
    return skinC(SKIN, q);
  },
});
/** A bracer laced up the inside, steel along the outside of the right one. */
const fore = (side) => () => ({
  K, box: [-3.6, 3.6, -9, 1.8, -3.6, 3.8], shell: 0.5, blend: 0.8, core: HIDE[0],
  shapes: [
    ...foreArm('skin', 0.86),
    solid('brace', loft('brace', 'y', [[-7.6, 0, 0, 1.45, 1.55, 1.5], [-5.4, 0, 0.05, 1.7, 1.75, 1.75], [-2.4, 0, 0.1, 2.15, 2.15, 2.1], [-0.6, 0, 0.1, 2.3, 2.3, 2.2]]), 0.3, (x, y, z) => max(-7.4 - y, y + 0.9 - max(0, x * side) * 0.6)),
    ...(side > 0 ? [plate('steel', loft('steel', 'y', [[-7.6, 0, 0, 1.45, 1.55, 1.5], [-2.4, 0, 0.1, 2.15, 2.15, 2.1], [0.6, 0, 0.1, 2.4, 2.4, 2.3]]), 0.75, 0.34, (x, y, z) => max(-6.6 - y + abs(z) * 0.6, y - 1.2 + abs(z) * 0.9, 0.5 - x))] : []),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'steel') return edged(q, steel, gold, 0.42);
    if (q.tag === 'skin') return skinC(SKIN, q);
    if (q.shape.edge(x, y, z) < 0.42) return leather(q, 0.3);
    if (x * side < -0.6 && abs(z) < 0.9) return abs(abs(z) - ((y * 0.9 + 20) % 1)) < 0.2 ? ROLL[3] : leather(q, -0.2);
    return leather(q, abs(((y + 20) % 2.2) - 1.1) < 0.2 ? -0.24 : 0.04);
  },
});
const glove = (q) => (q.y > 0.9 ? hide(HIDE, q, 0.22) : hide(HIDE, q, 0));
const handR = handOf(() => fist(1, 1), glove);
const handL = handOf(() => palm(-1, 0.98), glove);

const leg = (side) => () => ({
  K, box: [-3.9, 3.9, -13.2, 2.8, -3.9, 3.9], shell: 0.45, blend: 1.1, core: TROUSER[0],
  shapes: thigh('hose', side, 0.89).map((s) => rucked(s, -10.4, 3, 0.2)),
  paint(q) {
    const { x, y, z, d } = q;
    // Leather down the outside of it, laced, and a strap with a sheath for a knife on the right.
    const out = x * side > 0.9;
    const tie = abs(y + 5.4 + (side > 0 ? x * 0.12 : -x * 0.12)) < 0.55;
    if (tie) return d > 0.42 ? 0 : leather(q, 0.18);
    if (out && abs(z) < 1.5) return d > 0.2 ? 0 : abs(abs(z) - 1.25) < 0.26 ? leather(q, 0.24) : abs(abs(z) * 0.9 - ((y * 0.8 + 40) % 1)) < 0.2 ? ROLL[2] : leather(q, -0.1);
    return d > 0 ? 0 : hide(TROUSER, q);
  },
});
/** Long soft boots, bound with straps and turned down in fur below the knee. */
const calf = () => () => ({
  K, box: [-4, 4, -11.8, 2.4, -4.2, 4], blend: 0.8, core: HIDE[1],
  shapes: [
    ...shin('boot', 0.95).map((s) => rucked(s, -9.6, 2.2, 0.18, 0.2)),
    furry(loft('fur', 'y', [[-4.8, 0, -0.1, 2.5, 2.4, 2.8], [-3.2, 0, -0.1, 2.9, 2.8, 3.1], [-1.6, 0, 0, 2.7, 2.7, 2.7], [-0.9, 0, 0, 2.1, 2.2, 2.1]], { hard: true }), 0.7),
    ell('knee', [0, 0.7, 1], [1.6, 1.7, 1.5], { hard: true }),
    ...[-6.2, -8.2].map((y) => path('strap', [0, 1, 2, 3, 4, 5, 6].map((i) => [sin((i / 6) * 2 * PI) * 1.95, y + 0.35 * cos((i / 6) * 2 * PI), cos((i / 6) * 2 * PI) * 1.95 - 0.15]), 0.38, 0.38, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fur') return furC(FUR, q, -0.02);
    if (q.tag === 'knee') return leather(q, hypot(q.x, q.y - 0.7) > 1.15 ? 0.3 : 0.06);
    if (q.tag === 'strap') return q.z > 1.4 && abs(q.x) < 0.5 ? gold(q, 0.1) : leather(q, 0.26);
    return q.y > -1 ? hide(TROUSER, q) : leather(q, -0.02 + (abs(q.x) < 0.22 && q.z > 0 ? -0.2 : 0));
  },
});
const foot = (side) => () => ({
  K, box: [-2.8, 2.8, -3, 2.6, -3.2, 6.4], blend: 0.8, core: HIDE[1], shapes: elfBoot(side), skin: 1.4,
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return HIDE[0];
    if (q.z > 3.4) return steel(q, abs(q.z - 3.6) < 0.24 ? -0.24 : 0.06);
    return leather(q, abs(q.y + 0.2 + q.z * 0.2) < 0.32 ? 0.26 : 0);
  },
});

/* ------------------------------------------------------------ his blade ------------------------------------------------------------ */

const LONG = 20.5;
/** Its middle bows back and comes forward again to the point. */
const bow = (t) => -3.1 * sin(PI * t * 0.94) + 1.5 * t * t;
const broad = (t) => (1 + 0.85 * sin(PI * min(1, t * 1.15))) * (t < 0.55 ? 1 : (1 - ((t - 0.55) / 0.45) ** 1.7));
/** A crescent, its grip at the origin and its point up along y, its lit edge on the inside of the curve, to the front. */
const blade = () => {
  const way = (y) => clamp01((y - 1.2) / (LONG - 1.2));
  const crescent = {
    tag: 'steel', hard: true, across: (y, z) => (z - bow(way(y))) / max(0.1, broad(way(y))),
    d(x, y, z) {
      const t = way(y);
      const w = broad(t);
      const u = (z - bow(t)) / max(0.1, w);
      const thick = u < -0.3 ? 0.42 : max(0.06, 0.42 - 0.36 * clamp01((u + 0.3) / 1.3));
      return max(abs(x) - thick, (abs(z - bow(t)) - w) * 0.8, 1.3 - y, y - LONG);
    },
  };
  return {
    K: FINE, box: [-1.8, 1.8, -4.2, LONG + 0.2, -6, 4.4], blend: 0.3, core: STEEL[1], skin: 1.8,
    shapes: [
      crescent,
      path('grip', [[0, -2.4, 0.1], [0, 1.2, 0]], 0.6, 0.62, { hard: true }),
      // A lesser moon for a guard.
      path('gold', [[0, 0.4, 3.4], [0, 1.4, 1.9], [0, 1.7, 0], [0, 1.2, -1.9], [0, -0.1, -3]], 0.42, 0.42, { hard: true }), horn('gold', [0, 0.5, 3.3], [0, -0.7, 0.6], 1.1, 0.4), horn('gold', [0, 0, -2.9], [0, -0.8, -0.5], 1.3, 0.4),
      ell('gold', [0, -3, 0.1], [0.85, 0.85, 0.85], { hard: true }), horn('steel2', [0, 3.4, -3], [0, 0.4, -1], 1.6, 0.5), horn('steel2', [0, 5.6, -4.4], [0, 0.5, -1], 1.3, 0.45),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'gold') return y < -2.4 && abs(x) > 0.5 ? JADE[2] : gold(q, 0.04);
      if (q.tag === 'grip') return floor(y * 1.8 + z * 0.6 + 20) % 2 ? VIOLET[3] : VIOLET[1];
      if (q.tag === 'steel2') return steel(q, 0.1);
      const u = q.shape.across(y, z);
      if (u > 0.46) return JADE[u > 0.78 ? 4 : u > 0.6 ? 3 : 2];
      if (u > 0.3) return STEEL[1];
      // Leaves cut into the flat of it.
      const k = abs(((y + 40) % 2.4) - 1.2) * 0.75 + abs(u + 0.26) * 1.7;
      if (y > 3 && y < 15 && k < 0.42) return STEEL[1];
      return toneAt(STEEL, clamp01(0.72 + (x > 0 ? 0.08 : -0.06) - (u < -0.72 ? -0.14 : 0) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.3));
    },
  };
};
export const EDGE = [3, LONG];

const ring = (q) => gold(q, 0.12);
const RINGS = [path('ring', [[2.4, 0.4, -1.2], [2.9, -0.2, -0.9], [2.9, -1, -0.9], [2.3, -1.2, -1.1], [2, -0.6, -1.3], [2.4, 0.4, -1.2]], 0.2, 0.2, { hard: true }), path('ring', [[3.7, 2, -2.9], [4.3, 1.6, -2.6], [4.4, 2.8, -2.9], [3.8, 3.4, -3.2]], 0.22, 0.22, { hard: true })];

/** Where the pieces that are the scout's own hang. */
export const SCOUT_AT = { jaw: JAW, ear: EAR, tail: TAIL_AT, cloak: CLOAK_AT, cap: CAP };
export const SCOUT_PIECES = { chest, hips, skirts, cloak, head, jaw, tail, pauldron, pelt, blade, ear: ear(RINGS, ring), arm, fore, thigh: leg, shin: calf, foot, handR, handL };

let form = null;
export function darkElfScoutForm() {
  return (form ||= joinElf(SCOUT_PIECES, ['chest', 'hips', 'skirts', 'cloak', 'head', 'jaw', 'tail', 'pauldron', 'blade'], ['ear', 'pelt']));
}
