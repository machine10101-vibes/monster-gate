import { clamp01, ell, horn, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import {
  EAR, FACE, FINE, GOLD, HAIR, HIDE, K, LEAN, SKIN, STEEL, ear, elfBoot, elfEye, faceC, hairC, handOf, joinElf, lights, neck, round, skullOf, worn,
} from './elfForm.js';
import { around, cloth, fist, foreArm, metal, rucked, shin, thigh, upperArm, worked } from './manForm.js';
import { edged, keeled, lapped, plate, solid } from './plateForm.js';

/**
 * The Dark Elf Rogue, carved in pieces over the elf of src/entities/elfForm.js: a deep hood edged with gold, a
 * crimson mask and a scarf with long tails, black leather under a pointed mantle, a coat cut to the calf, fins of steel on
 * his forearms, and a hooked dagger with a violet edge in each hand.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const VIOLET = lights([0x43108a, 0x7a2be0, 0xb06cff, 0xdcb4ff, 0xf8eeff]);
const INK = [0x0b0812, 0x15101f, 0x211930, 0x302444, 0x43335c, 0x5a4778];
const WINE = [0x1c050c, 0x330a14, 0x500f1d, 0x711829, 0x952437, 0xb93a4a];
const RED = [0x3a060c, 0x620c14, 0x8c141d, 0xb4232a, 0xd63f3e, 0xee6a5c];
const ASH = [0x1a171f, 0x2a2631, 0x3d3845, 0x534d5c, 0x6e6878];

const gold = (q, more = 0) => metal(GOLD, q, more);
const steel = (q, more = 0) => metal(STEEL, q, more - 0.3);
const black = (q, more = 0) => worn(INK, q, more);
const leather = (q, more = 0) => worn(HIDE, q, more - 0.1);

/** The two straps that cross on his chest: how far off the middle of each a point is. */
const crossed = (x, y) => min(abs(x * 0.72 + (y - 6.4) * 0.69), abs(-x * 0.72 + (y - 6.4) * 0.69));
const mantleHem = (a) => 7.6 + 2.3 * abs(sin(a * 2.5 + 0.35)) - (abs(a) < 0.55 ? (0.55 - abs(a)) * 3.4 : 0);

const chest = () => {
  const cape = loft('mantle', 'y', [[5.4, 0, -0.2, 8.2, 5.3, 5.8], [8.6, 0, -0.2, 7.8, 5, 5.4], [11.4, 0, -0.2, 6.8, 4.5, 4.7], [13.2, 0, -0.2, 4.6, 3.7, 3.8], [14.6, 0, -0.2, 3.2, 3, 3.2]]);
  return {
    K, box: [-9, 9, -3.4, 17, -8, 7.4], blend: 1.1, core: INK[0], skin: 1.3,
    shapes: [
      LEAN, neck(),
      lapped(solid('band', LEAN, 0.5, (x, y, z) => max(y - 4.4, -2.6 - y)), 1.8, 0.3, { from: -2.6, dip: -0.2 }),
      // A jack of black leather, one breast lapped over the other and edged with gold.
      solid('jack', LEAN, 0.8, (x, y) => max(3 + abs(x) * 0.1 - y, y - 12.4, abs(x) - 5.6)),
      plate('strap', LEAN, 1.12, 0.36, (x, y, z) => max(crossed(x, y) - 0.78, y - 12.6, -z - 9)),
      ell('ring', [0, 6.4, 4.7], [1.75, 1.75, 0.75], { hard: true }),
      // Phials in the strap on his left, throwing spikes in the other.
      ...[0, 1].flatMap((i) => [path('glass', [[-2.1 - i * 1.3, 8.1 + i * 1.36, 5], [-2.7 - i * 1.3, 9.5 + i * 1.36, 5 - i * 0.2]], 0.52, 0.46, { hard: true }), ell('cork', [-2.95 - i * 1.3, 10.1 + i * 1.36, 5 - i * 0.2], [0.42, 0.42, 0.42], { hard: true })]),
      ...[0, 1].map((i) => path('spike', [[1.6 + i * 1.2, 9.6 + i * 1.25, 5], [3.2 + i * 1.2, 7.9 + i * 1.25, 4.9]], 0.34, 0.12, { hard: true })),
      // The mantle of his hood, cut to points.
      { tag: 'mantle', hard: true, d: (x, y, z) => max(abs(cape.d(x, y, z)) - 0.45, mantleHem(atan2(x, z)) - y, y - 14.4) },
      worked(loft('scarf', 'y', [[12.3, 0, -0.1, 4.9, 4.7, 4.3], [13.6, 0, 0, 4.6, 4.8, 4.3], [15, 0, -0.1, 3.6, 3.9, 3.7], [15.8, 0, -0.2, 2.7, 3, 3]], { hard: true }), (x, y, z) => 0.36 * sin(y * 2.5 + atan2(x, z) * 1.1) + 0.14 * sin(atan2(x, z) * 6)),
      ell('knot', [-2.9, 13.6, -3.7], [1.4, 1.2, 1.2], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'skin': return toneAt(SKIN, 0.2);
        case 'scarf': return cloth(RED, q, -0.16 + 0.1 * sin(y * 2.5 + round(q) * 1.1 + 2));
        case 'knot': return cloth(RED, q, 0.1);
        case 'ring': { const r = hypot(x, y - 6.4); return r < 0.85 ? (d > -0.25 ? 0 : VIOLET[r < 0.4 ? 3 : 2]) : gold(q, r > 1.4 ? -0.14 : 0.08); }
        case 'glass': return q.shape.along(x, y, z) > 0.75 ? 0x8a93a4 : VIOLET[z > 5.3 ? 3 : 1];
        case 'cork': return GOLD[3];
        case 'spike': return steel(q, 0.3);
        case 'strap': return crossed(x, y) > 0.5 ? leather(q, 0.3) : leather(q, 0.02);
        case 'mantle': {
          const v = y - mantleHem(atan2(x, z));
          if (cape.d(x, y, z) < -0.12) return cloth(WINE, q, -0.2);
          return v < 0.5 ? gold(q, -0.1) : v < 0.95 ? INK[0] : cloth(INK, q, 0.05 + 0.1 * sin(atan2(x, z) * 7));
        }
        case 'band': { const l = q.shape.lame(x, y, z); return black(q, l > 0.84 ? -0.3 : l < 0.22 ? 0.3 : 0.04); }
        case 'jack': {
          if (q.shape.edge(x, y, z) < 0.42) return gold(q, -0.14);
          const seam = z > 0 ? x - (y - 3) * 0.24 + 1.4 : 9;
          return abs(seam) < 0.24 ? gold(q, -0.12) : seam < 0 ? cloth(WINE, q, 0.06) : black(q, 0.1);
        }
        default: return black(q);
      }
    },
  };
};

const hips = () => ({
  K, box: [-8, 8, -4.8, 3.6, -7, 7.2], blend: 1.1, core: INK[0], skin: 1.2,
  shapes: [
    loft('hose', 'y', [[-4.4, 0, 0, 4.7, 2.9, 3.4], [-2, 0, 0, 4.9, 3.2, 3.5], [0.4, 0, 0, 4.6, 3.3, 3.3], [3.4, 0, 0.1, 4.2, 3.2, 2.9]]),
    // A sash of crimson under two narrow belts that cross.
    loft('sash', 'y', [[-0.7, 0, 0, 5.2, 3.9, 3.8], [2.4, 0, 0, 4.9, 3.8, 3.6]], { hard: true }),
    ...[-1, 1].map((s) => ({ tag: 'belt', hard: true, s, d: (x, y, z) => { const r = hypot(x / 5.7, z / 4.4); return max(abs(r - 1) * 4.4 - 0.3, abs(y - 0.3 - s * x * 0.24) - 0.55); } })),
    slab('buckle', [0, 0.3, 4.5], [1.15, 1.15, 0.45], 0.3, { rot: [0, 0, 0.785] }),
    slab('pouch', [-4.6, -2.4, 2.9], [1.1, 1.2, 0.95], 0.45, { rot: [0, -0.9, 0] }), slab('flap', [-4.75, -1.8, 3.1], [1.25, 0.7, 0.95], 0.35, { rot: [0, -0.9, 0] }),
    slab('pouch', [5.6, -2.2, 0.6], [0.9, 1.3, 1.1], 0.45), slab('flap', [5.75, -1.5, 0.6], [0.95, 0.75, 1.25], 0.35),
    // The empty sheaths, crossed at the small of his back.
    ...[-1, 1].map((s) => path('sheath', [[s * 4.4, 2.2, -4.4 - (s > 0 ? 0.7 : 0)], [0, 0.4, -4.9 - (s > 0 ? 0.7 : 0)], [-s * 3.8, -2.2, -4.6 - (s > 0 ? 0.7 : 0)]], 0.85, 0.5, { hard: true })),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'buckle': return abs(x) + abs(y - 0.3) < 0.75 ? (d > -0.25 ? 0 : VIOLET[2]) : gold(q, 0.04);
      case 'sash': return cloth(WINE, q, 0.14 * sin(y * 3.4 + round(q)));
      case 'belt': return leather(q, abs(((round(q) * 5 + 40) % 1.7) - 0.85) < 0.26 ? 0.5 : 0.06);
      case 'pouch': return black(q, 0.06);
      case 'flap': return black(q, 0.24);
      case 'sheath': { const t = q.shape.along(x, y, q.z); return t < 0.1 || t > 0.88 ? gold(q, -0.06) : leather(q, 0.04); }
      default: return black(q, -0.04);
    }
  },
});

/** The skirts of his coat: two short points before him, two long ones behind that come down to his calves. */
const skirts = () => {
  const bell = loft('coat', 'y', [[-22, 0, -1.4, 7.6, 5, 7.4], [-14, 0, -0.8, 7.2, 5, 6.4], [-7, 0, -0.3, 6.4, 4.8, 5.2], [-1.5, 0, 0, 5.4, 4.2, 4.2], [1, 0, 0, 5, 3.9, 3.9]]);
  const hung = worked(bell, (x, y, z) => 0.3 * sin(atan2(x, z) * 8) * clamp01(-y / 9));
  /** Where a point is on the panel it belongs to: how far from the panel's edge, and how far above its hem. */
  const cloths = (x, y, z) => {
    const a = abs(atan2(x, z));
    const r = max(1, hypot(x, z));
    const behind = a > 1.62;
    const mid = behind ? 2.38 : 1.05;
    const half = behind ? 0.7 : 0.5;
    const low = behind ? -18.6 : -11;
    const off = abs(a - mid) / half;
    const taper = half * (1 - 0.5 * clamp01((y - low - 6) / -6)) - abs(a - mid);
    return [taper * r, y - low - off ** 2 * 5 - 0.8 * vnoise(x * 1.1, 5, z * 1.1, 3)];
  };
  return {
    K, box: [-8.8, 8.8, -19.6, 1, -9.4, 6.8], blend: 0.2, core: INK[1],
    shapes: [{ tag: 'coat', hard: true, d: (x, y, z) => { const [w, v] = cloths(x, y, z); return max(abs(hung.d(x, y, z)) - 0.42, y - 0.6, -w * 0.9, -v * 0.8); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const [w, v] = cloths(x, y, z);
      if (hung.d(x, y, z) < -0.14) return cloth(WINE, q, -0.1);
      if (w < 0.5 || v < 0.6) return gold(q, -0.16);
      if (w < 1.05 || v < 1.2) return INK[0];
      return cloth(INK, q, 0.1 * sin(atan2(x, z) * 8) + 0.08);
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const HOOD = loft('hood', 'y', [[-2.8, 0, -0.4, 5.7, 4, 5.4], [-0.8, 0, -0.5, 4.3, 3.2, 4], [2, 0, -0.6, 4, 2.9, 4.2], [5, 0, -0.7, 4.15, 3.5, 4.7], [7, 0, -0.9, 3.8, 4.1, 5], [8.4, 0, -1.3, 3, 3.6, 5.1], [9.4, 0, -1.9, 2, 2.5, 4.9], [10.1, 0, -2.8, 0.95, 1.1, 4.3]]);
/** How far inside the arch of the hood's opening a point before his face is. */
const arch = (x, y) => (y < 4.3 ? 3.3 - max(0, 0.8 - y) * 0.75 : 3.3 * (1 - ((y - 4.3) / 3) ** 2)) - abs(x);
const head = () => ({
  K: FACE, box: [-6.2, 6.2, -7.2, 12, -8, 6.4], shell: 0.5, blend: 0.75, core: SKIN[0], skin: 2,
  shapes: [
    ...skullOf(false),
    { tag: 'hood', hard: true, d: (x, y, z) => max(abs(HOOD.d(x, y, z)) - 0.5, z > 0 && y < 7.4 ? arch(x, y) * 0.9 : -9, -2.6 - y + 0.5 * abs(sin(atan2(x, z) * 3))) },
    // The mask, drawn tight over his nose and round his jaw, its point hanging down before his throat.
    ell('mask', [0, 1.6, 1.5], [2.5, 2.7, 2.75], { hard: true }), path('mask', [[0, 3.4, 3.7], [0, 2.5, 4], [0, 1, 3.8], [0, -0.4, 3.4]], 0.75, 0.55, { hard: true }), ell('mask', [0, -0.5, 2.1], [1.5, 1.5, 1.5], { hard: true }),
    // A stone at the peak of the hood, and silver swept back from his temples.
    { tag: 'stone', hard: true, d: (x, y, z) => max(abs(x) * 0.8 + abs(y - 7.6) * 0.55 - 0.66, abs(z - 3.3) - 0.8) },
    pair(path('horn', [[3.6, 6.6, 1.2], [4.8, 7.2, -0.2], [5.1, 8.2, -2.8], [4.5, 9.8, -5.4]], 0.74, 0.16, { hard: true })),
    // Two silver plaits that come out from under it and lie on his chest.
    ...[-1, 1].map((s) => path('plait', [[s * 3, 3.6, 2.6], [s * 3.35, 0.6, 3.5], [s * 3.2, -3, 4.2], [s * 2.9, -6.6, 4.6]], 0.46, 0.3, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'hood') {
      if (HOOD.d(x, y, z) < -0.1) return cloth(WINE, q, -0.24);
      if (z > 0 && y < 8) { const r = -arch(x, y); if (r < 0.5 || (y > 6.8 && y < 7.9 && abs(x) < 1.6)) return gold(q, 0.02); if (r < 1) return INK[0]; }
      return cloth(INK, q, abs(x) < 0.22 && y > 7.6 ? 0.36 : 0.1);
    }
    if (q.tag === 'stone') return VIOLET[abs(x) + abs(y - 7.6) < 0.6 ? 3 : 2];
    if (q.tag === 'horn') return steel(q, 0.4 + (floor(q.shape.along(x, y, z) * 9) % 2 ? -0.16 : 0));
    if (q.tag === 'plait') return abs(y + 5.4) < 0.36 ? gold(q, 0.1) : y < -6 ? HAIR[3] : hairC(HAIR, q, x * 3, floor((y + (x > 0 ? 0.5 : 0)) * 1.3 + 40) % 2 ? 0.02 : -0.24);
    const edge = 3.75 - abs(x) * 0.12;
    if (q.tag === 'mask' || y < edge) return y > edge ? 0 : toneAt(RED, clamp01(0.2 + 0.2 * q.ny + 0.1 * q.nz + 0.05 * clamp01(y / 3) + (abs(y - edge + 0.35) < 0.26 ? 0.24 : 0) + 0.07 * sin(atan2(x, 5 - y) * 13) + (vnoise(x * 1.3, y * 1.3, z * 1.3, 5) - 0.5) * 0.12));
    if (z > 1.2 && (q.tag === 'skin' || q.tag === 'brow')) {
      const e = elfEye(x, y, VIOLET, { at: [1.36, 4.62], high: 0.6, wide: 1.1 });
      if (e) return e;
    }
    return q.tag === 'brow' ? INK[1] : faceC(q, -0.2);
  },
});

/** One third of a tail of his scarf, hung from its top: `i` 0 to 2, and each a little narrower and more worn than the last. */
export const LAP = 6.6;
const strip = (i) => () => {
  const wide = 1.5 - i * 0.16;
  const end = i === 2;
  return {
    K, box: [-2, 2, -LAP - 0.6, 0.5, -0.9, 0.9], blend: 0.2, core: RED[1],
    shapes: [{ tag: 'scarf', hard: true, d: (x, y, z) => max(abs(z - 0.2 * sin(x * 2 + i)) - 0.36, abs(x) - wide, y - 0.35, end ? -LAP + 1.1 * abs(sin(x * 2.4)) + vnoise(x * 2, 1, 0, 3) - y : -LAP - 0.35 - y) }],
    paint: (q) => (q.d > 0 ? 0 : end && abs(q.y + LAP - 2.6) < 0.34 ? gold(q, -0.1) : cloth(RED, q, 0.12 * sin(q.x * 2.4 + i) - 0.05 * i)),
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const CAP = [6.3, 12.3, -0.2];
/** Black steel on either shoulder, two plates of it and a hooked spike. */
const pauldron = () => {
  const dome = keeled(ell('steel', [1, 0, 0], [3.7, 3.2, 3.9]), 0.3, 1.4, true);
  return {
    K, box: [-3.4, 7.4, -6, 6, -5, 5], blend: 0.4, core: STEEL[0], skin: 1.3,
    shapes: [
      solid('steel', dome, 0.45, (x, y, z) => max(-0.8 - y + abs(z) * 0.3, (-1.9 - x) * 0.9)),
      solid('steel', ell('steel', [1.3, -1.8, 0], [3.2, 3.2, 3.4]), 0.42, (x, y, z) => max(-3.8 - y + abs(z) * 0.45, y + 0.3, (-0.6 - x) * 0.9)),
      path('spike', [[2.8, 2.2, 0], [4.6, 3.6, -0.2], [5.2, 5.6, -0.7]], 1, 0.14, { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'spike') return steel(q, 0.08 + 0.36 * q.shape.along(q.x, q.y, q.z));
      return edged(q, steel, gold, 0.48);
    },
  };
};

const arm = (side) => () => ({
  K, box: [-3.6, 3.6, -10.2, 3, -3.6, 3.6], shell: 0.5, blend: 1.2, core: INK[1],
  shapes: upperArm('sleeve', side, 0.84).map((s) => rucked(s, -8, 3, 0.2)),
  paint(q) {
    const { y, d } = q;
    for (const at of [-4, -5.7]) if (abs(y - at) < 0.36) return d > 0.45 ? 0 : gold(q, -0.04);
    return d > 0 ? 0 : abs(y + 4.85) < 0.5 ? cloth(WINE, q, 0.1) : black(q, 0.06 + (floor((around(q) * 1.9 + y * 0.8 + 40) / 0.9) % 2 ? 0.05 : -0.05));
  },
});
/** Steel to the elbow, with three fins standing off the outside of it. */
const fore = (side) => () => ({
  K, box: [-4.8, 4.8, -9, 3, -4, 4.6], blend: 0.8, core: INK[0],
  shapes: [
    ...foreArm('sleeve', 0.88),
    solid('steel', keeled(loft('steel', 'y', [[-7.6, 0, 0, 1.55, 1.65, 1.6], [-5, 0, 0.05, 1.9, 1.95, 1.9], [-2, 0, 0.1, 2.35, 2.35, 2.3], [0.4, 0, 0.1, 2.6, 2.6, 2.5]]), 0.2, 1.2, true), 0.3, (x, y, z) => max(-7.4 - y, y + 0.6 - max(0, x * side) * 0.6)),
    ...[-6, -4.1, -2.2].map((y, i) => horn('fin', [side * (1.6 + i * 0.25), y, -0.4], [side * 0.8, 0.75, -0.5], 2.3 + i * 0.35, 0.62)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fin') return steel(q, 0.06 + 0.4 * q.shape.along(q.x, q.y, q.z));
    if (q.tag === 'sleeve') return black(q);
    return edged(q, steel, gold, 0.42);
  },
});
const glove = (q) => (q.y > 1 ? gold(q, -0.1) : leather(q, 0.06));
const finger = (q) => (q.y > -0.3 && q.y < 0.5 ? steel(q, 0.1) : leather(q, 0.12));
const handR = handOf(() => fist(1, 1), glove, finger);
const handL = handOf(() => fist(-1, 1), glove, finger);

const leg = (side) => () => ({
  K, box: [-3.9, 3.9, -13.2, 2.8, -3.9, 3.9], shell: 0.45, blend: 1.1, core: INK[0],
  shapes: thigh('hose', side, 0.88).map((s) => rucked(s, -10.4, 3, 0.2)),
  paint(q) {
    const { x, y, d } = q;
    for (const at of [-4.2, -6.2]) if (abs(y - at + x * side * 0.14) < 0.42) return d > 0.42 ? 0 : leather(q, x * side > 1.6 && abs(q.z) < 0.6 ? 0.6 : 0.16);
    return d > 0 ? 0 : black(q, x * side > 1.4 && abs(q.z) < 1.4 ? 0.2 : 0);
  },
});
/** Linen wound round his shins, a blade of steel down the front, and a plate on the knee. */
const calf = () => () => ({
  K, box: [-3.6, 3.6, -11.8, 3.6, -4, 4.4], blend: 0.8, core: ASH[0], skin: 1.3,
  shapes: [
    ...shin('wrap', 0.95),
    plate('steel', keeled(loft('steel', 'y', [[-10.4, 0, 0, 1.5, 1.7, 1.6], [-7, 0, 0, 1.6, 1.8, 1.7], [-3.6, 0, 0, 1.9, 2.1, 2], [0, 0, 0, 1.9, 2.2, 1.9]]), 0.5, 1.2), 0.55, 0.36, (x, y, z) => max(abs(x) - 1.25 - y * 0.03, -9.4 - y + abs(x) * 1.4, y + 1.5, -z)),
    solid('steel', keeled(ell('steel', [0, 0.7, 0.8], [1.95, 2.2, 1.75]), 0.4, 1.1), 0.3, (x, y, z) => 0.3 - z),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'steel') return edged(q, steel, gold, 0.42);
    return q.y > -0.6 ? black(q) : cloth(ASH, q, ((q.y * 0.72 + around(q) * 0.16 + 40) % 1) < 0.24 ? -0.34 : 0.1);
  },
});
const foot = (side) => () => ({
  K, box: [-2.8, 2.8, -3, 2.6, -3.2, 6.4], blend: 0.8, core: INK[0], shapes: elfBoot(side), skin: 1.4,
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return INK[0];
    if (q.z > 3.8) return steel(q, 0.02);
    return leather(q, abs(q.y - 0.2 + q.z * 0.3) < 0.32 ? 0.34 : 0.02);
  },
});

/* ------------------------------------------------------------ his daggers ------------------------------------------------------------ */

const LONG = 14.5;
const bow = (t) => -1.5 * sin(PI * t * 0.8) + 3.3 * t ** 3;
const broad = (t) => (0.95 + 0.6 * sin(PI * min(1, t * 1.2))) * (t < 0.5 ? 1 : 1 - ((t - 0.5) / 0.5) ** 1.8);
/** One of them, its grip at the origin, its point up along y and hooked to the front, the lit edge inside the hook. */
const dagger = () => {
  const way = (y) => clamp01((y - 1.1) / (LONG - 1.1));
  const steelOf = {
    tag: 'steel', hard: true, across: (y, z) => (z - bow(way(y))) / max(0.1, broad(way(y))),
    d(x, y, z) {
      const t = way(y);
      const w = broad(t);
      const u = (z - bow(t)) / max(0.1, w);
      // Two notches in the back of it, near the hilt.
      const bite = t > 0.12 && t < 0.36 && u < -0.4 ? 0.5 * max(0, abs(((y * 0.55 + 20) % 1) - 0.5) * 4 - 1) : 0;
      return max(abs(x) - (u < -0.2 ? 0.4 : max(0.06, 0.4 - 0.34 * clamp01((u + 0.2) / 1.2))), (abs(z - bow(t)) - w + bite) * 0.8, 1.2 - y, y - LONG);
    },
  };
  return {
    K: FINE, box: [-1.7, 1.7, -4, LONG + 0.2, -4, 4], blend: 0.3, core: STEEL[1], skin: 1.8,
    shapes: [
      steelOf, path('grip', [[0, -2.2, 0.1], [0, 1.1, 0]], 0.58, 0.6, { hard: true }),
      path('gold', [[0, 2.3, 2.5], [0, 1.3, 1.5], [0, 1.3, -1.2], [0, 0.4, -2.4]], 0.4, 0.36, { hard: true }), horn('gold', [0, 2.2, 2.4], [0, 1, 0.5], 1.3, 0.36), ell('gold', [0, -2.8, 0.1], [0.8, 0.8, 0.8], { hard: true }),
      ell('stone', [0, 1.35, 0.1], [0.72, 0.55, 0.55], { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'gold') return gold(q, 0.04);
      if (q.tag === 'stone') return VIOLET[2];
      if (q.tag === 'grip') return floor(y * 1.8 + z * 0.6 + 20) % 2 ? RED[2] : RED[0];
      const u = q.shape.across(y, z);
      if (u > 0.42) return VIOLET[u > 0.76 ? 4 : u > 0.58 ? 3 : 2];
      if (u > 0.24) return STEEL[0];
      return toneAt(STEEL, clamp01(0.42 + (x > 0 ? 0.08 : -0.06) + (u < -0.72 ? 0.16 : 0) + (vnoise(y * 0.7, z, x, 4) - 0.5) * 0.3));
    },
  };
};
export const EDGE = [2.6, LONG];

const ring = (q) => gold(q, 0.12);
const RINGS = [path('ring', [[2.6, 0.7, -1.4], [3.1, 0.1, -1.1], [3.1, -0.7, -1.1], [2.5, -0.9, -1.3], [2.2, -0.3, -1.5], [2.6, 0.7, -1.4]], 0.2, 0.2, { hard: true })];

/** Where the pieces that are the rogue's own hang: his ears come out through the hood, further out than a bare head's. */
export const ROGUE_AT = { ear: [EAR[0] + 0.55, EAR[1] + 0.3, EAR[2] - 0.2], cap: CAP, ends: [[-1.9, 13.5, -4.9], [-3.6, 13.2, -4.5]] };
export const ROGUE_PIECES = { chest, hips, skirts, head, pauldron, dagger, strip0: strip(0), strip1: strip(1), strip2: strip(2), ear: ear(RINGS, ring), arm, fore, thigh: leg, shin: calf, foot, handR, handL };

let form = null;
export function darkElfRogueForm() {
  return (form ||= joinElf(ROGUE_PIECES, ['chest', 'hips', 'skirts', 'head', 'dagger', 'strip0', 'strip1', 'strip2'], ['ear', 'pauldron']));
}
