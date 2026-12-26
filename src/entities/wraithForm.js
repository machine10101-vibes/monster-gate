import { carveEven, carveForm, ell, hoop, horn, joinForms, less, links, loft, path, shine, slab, toneAt, clamp01 } from './giantForm.js';
import { hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';

/**
 * The Gate Wraith, carved in pieces: a tattered shroud with nobody under it but a skull in the dark of its hood and a pair
 * of long clawed hands, the shackles still on them, and at its throat a splinter of the Gate that will not let it go. One
 * unit is 0.055 m; +z is the way it faces. Every piece is carved about the joint it hangs from (src/entities/wraith.js).
 */
const { sin, cos, abs, floor, atan2, sqrt, PI, max } = Math;
const K = 2.3;

const ROBE = [0x07060f, 0x0d0a1c, 0x15102b, 0x20183d, 0x2e2453, 0x43366e];
const CAPE = [0x100a24, 0x1d143c, 0x2d2058, 0x413076, 0x594596, 0x7a64b6];
const FRAY = [0x2c2547, 0x43396a, 0x62568e, 0x8b7eb4];
const VOID = 0x06040f;
const BONE = [0x4a4048, 0x7c7068, 0xada088, 0xd6caa8, 0xf2e8c8, 0xfffae4];
const SKULL = [0x1a1626, 0x3a323f, 0x6a5f5c, 0xa0947e, 0xd2c6a6, 0xf4ead0];
const IRON = [0x17161f, 0x272733, 0x3d3e4d, 0x5b5d6e, 0x858799];
const GOLD = [0x5a3a08, 0x946212, 0xd0962a, 0xf8c84c, 0xffeea0];
const RUNE = 0x9c66ff | GLOW;
const EYE = 0x4fe6ff | GLOW;
const HOT = 0xeaffff | GLOW;

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.46, top: 0.24, front: 0.1, fold: 0.24, mottle: 0.16, size: 3, seed: 7, ...o }) + more);
const saw = (v) => abs(((v % 1) + 1) % 1 - 0.5) * 2;
const round = (q, cz = 0) => atan2(q.x, q.z - cz);

/** Everything under a torn hem: teeth `deep` long about the height `y`, `n` of them round it. */
const torn = (y, deep, n, seed) => {
  const at = (x, z) => {
    const a = (atan2(x, z) / PI) * n;
    const i = floor(a);
    const u = a - i;
    const ends = [hash3(i, 1, 1, seed), hash3(i + 1, 1, 1, seed)];
    return y + deep * (saw(a * 2) * 0.62 + (ends[0] * (1 - u) + ends[1] * u) * 0.8 - 0.7);
  };
  return { d: (x, yy, z) => (yy - at(x, z)) * 0.72, at };
};

/** Cloth hanging in `n` folds: dark in the valleys, a frayed pale edge along its hem. */
function cloth(q, ramp, { n = 9, deep = 0.45, hem = null, cz = 0, more = 0, runes = null } = {}) {
  const a = round(q, cz);
  const fold = sin(a * n + sin(q.y * 0.35) * 0.7);
  if (q.d > deep * (0.5 + 0.5 * fold)) return 0;
  const over = hem ? q.y - hem.at(q.x, q.z) : 9;
  // Inside, where the light does not go.
  if (q.nx * q.x + q.nz * (q.z - cz) < -0.12) return VOID;
  if (runes && q.d > -0.6) {
    const mark = runes(q);
    if (mark) return mark;
  }
  if (over < 0.5 && hash3(floor(q.x * 1.4), floor(q.y * 0.7), floor(q.z * 1.4), 77) > 0.3) return toneAt(FRAY, lit(q, 0.1));
  return toneAt(ramp, lit(q, fold * 0.17 + more - clamp01((3 - over) / 5) * 0.16));
}

/** Shoulders and breast, under a ragged mantle, with the shard of the Gate at its throat. */
const chest = () => {
  const hem = torn(-0.6, 3.2, 8, 3);
  const body = loft('robe', 'y', [[-6.4, 0, 0, 3.9, 2.9, 3], [-3, 0, 0, 4.2, 3.1, 3.2], [1, 0, 0, 5, 3.4, 3.7], [4, 0, -0.2, 5, 3.2, 3.8], [6.4, 0, -0.4, 3.4, 2.7, 3.2], [7.4, 0, -0.4, 2.4, 2, 2.4]]);
  const cape = less(loft('cape', 'y', [[-3.4, 0, 0, 9.2, 5, 5.9], [0, 0, -0.1, 9.3, 4.8, 5.7], [3, 0, -0.2, 8.9, 4.4, 5.2], [5.4, 0, -0.4, 7, 3.8, 4.6], [7, 0, -0.5, 4.4, 3.1, 3.8]], { hard: true }), hem);
  return carveEven({
    K, box: [-11, 11, -7, 9.2, -8, 7.2], shell: 0.6, blend: 1, core: ROBE[1],
    shapes: [
      body, cape,
      ell('gold', [0, 2.4, 4.9], [1.9, 2.3, 0.8], { hard: true }),
      ell('gem', [0, 2.4, 5.5], [1.16, 1.6, 0.62], { hard: true }),
      ...links('chain', [1.7, 2.9, 5], [7, 4.6, 2.9], 1.4, 0.7),
      // Cloth heaped on its shoulders.
      path('cape', [[8.2, 3.2, 0], [6.4, 5.2, 1.8], [3.4, 5, 3.2], [0, 4.2, 3.6]], 1.5, 1),
      path('cape', [[8.2, 3.2, 0], [6.2, 5.6, -2.6], [3, 7, -3.8], [0, 7.2, -4.2]], 1.5, 1.4),
    ],
    paint(q) {
      if (q.tag === 'gem') return q.d > 0 ? 0 : abs(q.x) + abs(q.y - 2.4) * 0.6 < 0.5 ? HOT : RUNE;
      if (q.tag === 'gold' || q.tag === 'chain') return q.d > 0 ? 0 : toneAt(GOLD, lit(q, q.crease > 0.6 ? -0.2 : 0.06, { mottle: 0.36, size: 0.8 }));
      if (q.tag === 'cape') return cloth(q, CAPE, { n: 11, hem, deep: 0.5, more: 0.04 });
      return cloth(q, ROBE, { n: 9, deep: 0.35, more: -0.1 });
    },
  });
};

/** The hood: deep, its peak drooping behind, and nothing in it but the dark. */
const hood = () => {
  const hole = ell('', [0, 3.5, 4.6], [3.35, 4.3, 5.4]);
  const cowl = less(ell('hood', [0, 4.1, -0.3], [5.1, 5.7, 5.5]), hole);
  return carveEven({
    K, box: [-7.4, 7.4, -4.6, 14, -12, 7], shell: 0.5, blend: 1.6, core: CAPE[1],
    shapes: [
      cowl,
      less(ell('hood', [0, -1, -0.2], [6, 2.6, 5]), hole),
      path('hood', [[0, 7.8, -1.6], [0, 10.6, -4.4], [0, 10.4, -7.8], [0, 8.2, -10]], 3, 0.5),
    ],
    paint(q) {
      const rim = hole.d(q.x, q.y, q.z);
      if (rim < 0.42) return q.d > 0 ? 0 : VOID;
      if (rim < 1.3 && q.z > -1 && q.y > -1.6) return q.d > 0.4 ? 0 : toneAt(FRAY, lit(q, saw(q.y * 0.8) * 0.22 - 0.04));
      const fold = sin(atan2(q.x, q.y - 3) * 9 + q.z * 0.22);
      if (q.d > 0.24 + 0.24 * fold) return 0;
      return toneAt(CAPE, lit(q, fold * 0.13 + 0.05));
    },
  });
};

/** What looks out of it. */
const skull = () => {
  const socket = ell('', [1.12, 3.5, 3], [0.78, 0.74, 1.3], { rot: [0, 0, 0.3] });
  const nose = ell('', [0.12, 2.35, 3.4], [0.36, 0.56, 0.8]);
  return carveEven({
    K: 3, box: [-3.2, 3.2, 0, 7.4, -2.4, 4], shell: 0, blend: 0.8, core: SKULL[1],
    shapes: [
      less(ell('bone', [0, 4.6, 0.4], [2.35, 2.35, 2.6]), socket, nose),
      less(ell('bone', [1.45, 2.75, 1.7], [0.85, 0.62, 1.2]), socket),
      less(ell('bone', [0, 2.4, 1.7], [1.35, 1.35, 1.6]), socket, nose),
      less(path('bone', [[0.2, 4.4, 2.6], [1.2, 4.6, 2.5], [2.1, 4, 1.7]], 0.42, 0.36), socket),
      ...[0.3, 0.85, 1.3].map((x, i) => horn('tooth', [x, 1.5, 2.95 - i * 0.35], [0, -1, 0.08], 0.95, 0.3)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (socket.d(q.x, q.y, q.z) < 0.16 || nose.d(q.x, q.y, q.z) < 0.12) return VOID;
      if (q.tag === 'tooth') return toneAt(BONE, lit(q, 0.1));
      // Cracked across the brow, and darker the deeper in the hood it lies.
      const crack = abs(q.x - 0.7 - sin(q.y * 2.2) * 0.3) < 0.18 && q.y > 4.9;
      return crack ? SKULL[0] : toneAt(SKULL, lit(q, -0.2 + q.z * 0.13, { mottle: 0.3, size: 1.2 }));
    },
  });
};
const eyes = () => carveEven({
  K: 3.2, box: [-3.4, 3.4, -1.4, 3.4, -2.4, 1.4], blend: 0.3, core: EYE,
  shapes: [ell('eye', [1.12, 0, -0.1], [0.54, 0.44, 0.5]), path('flame', [[1.4, 0.2, 0.2], [2, 0.8, 0], [2.5, 1.9, -0.6]], 0.32, 0.1)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' && (q.x - 1.12) ** 2 + q.y ** 2 < 0.07 ? HOT : EYE),
});
const jaw = () => carveEven({
  K: 3, box: [-2.4, 2.4, -2.8, 1, -0.8, 3.4], blend: 0.5, core: SKULL[1],
  shapes: [path('bone', [[1.75, 0.3, 0], [1.55, -1.1, 0.7], [0.9, -1.5, 2], [0, -1.5, 2.5]], 0.5, 0.56), ...[0.32, 0.85, 1.25].map((x, i) => horn('tooth', [x, -1.1, 2.3 - i * 0.45], [0, 1, 0.05], 0.95, 0.26))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? toneAt(BONE, lit(q, 0.06)) : toneAt(SKULL, lit(q, 0.02))),
});

/** The sleeve from the shoulder to the elbow, and the wide torn one below it with the bone inside. */
const sleeve = () => carveForm({
  K, box: [-3.6, 3.6, -8.8, 3.2, -3.6, 3.6], shell: 0.5, blend: 1, core: ROBE[1],
  shapes: [loft('robe', 'y', [[-8, 0, 0, 1.7, 1.7, 1.7], [-6, 0, 0, 2.1, 2.1, 2.1], [-2, 0, 0, 2.4, 2.5, 2.5], [1.6, 0, 0, 2.3, 2.5, 2.6], [2.6, 0, 0, 1.6, 1.7, 1.7]])],
  paint: (q) => cloth(q, ROBE, { n: 6, deep: 0.4, more: 0.04 }),
});
const cuff = () => {
  const hem = torn(-7.6, 3.4, 6, 11);
  const inside = loft('', 'y', [[-12, 0, 0.6, 3.6, 3, 4], [-7, 0, 0.3, 2.9, 2.6, 3.3], [-2, 0, 0, 1.3, 1.3, 1.4], [-1.4, 0, 0, 0.6, 0.6, 0.6]]);
  return carveForm({
    K, box: [-4.8, 4.8, -10.6, 2.4, -5.4, 4.2], shell: 0.4, blend: 0.8, core: ROBE[1],
    shapes: [
      less(loft('robe', 'y', [[-11, 0, 0.4, 4.2, 3.4, 4.8], [-7, 0, 0.2, 3.5, 3, 4], [-3, 0, 0, 2.3, 2.2, 2.6], [0, 0, 0, 1.9, 1.9, 2], [1.4, 0, 0, 1.6, 1.6, 1.6]], { hard: true }), inside, hem),
      path('bone', [[0.3, -1, 0], [0.38, -5, 0.1], [0.3, -9.4, 0]], 0.5, 0.42, { hard: true }),
      path('bone', [[-0.5, -1, 0], [-0.55, -5, -0.1], [-0.3, -9.4, 0]], 0.36, 0.42, { hard: true }),
    ],
    paint(q) {
      if (q.tag === 'bone') return q.d > 0 ? 0 : toneAt(BONE, lit(q, -0.14));
      return cloth(q, ROBE, { n: 7, deep: 0.34, hem, cz: 0.2, more: 0.08 });
    },
  });
};

/** A hand of bone in its iron cuff; the fingers are a joint of their own. The palm faces back when it hangs. */
const hand = () => carveForm({
  K: 3, box: [-2.6, 2.6, -3.8, 1.4, -2.8, 1.8], shell: 0, blend: 0.5, core: BONE[1],
  shapes: [
    hoop('iron', [0, 0.3, 0], 1, 0.42, 'y', { h: 1.5 }),
    slab('iron', [0, 0.3, 1.15], [0.4, 0.5, 0.42], 0.15),
    ell('bone', [0, -1.3, 0], [1.25, 1.2, 0.56]),
    path('claw', [[1.05, -0.9, -0.2], [1.7, -1.8, -0.8], [1.6, -3, -1.6]], 0.42, 0.12, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'iron') return toneAt(IRON, lit(q, 0, { mottle: 0.5, size: 0.7 }));
    const gap = q.tag === 'bone' && q.y < -0.8 && saw(q.x * 1.55 + 0.25) < 0.26;
    return gap ? BONE[0] : toneAt(BONE, lit(q, 0.06));
  },
});
const fingers = () => carveForm({
  K: 3, box: [-2.8, 2.8, -6.4, 0.8, -3.8, 1.2], blend: 0.2, core: BONE[1],
  shapes: [-1.5, -0.5, 0.5, 1.5].flatMap((i) => {
    const x = i * 0.64;
    const len = 1 - abs(i - 0.5) * 0.1;
    const at = (y, z, w = 1) => [x * (1 + w * 0.32), y * len, z * len];
    return [path('bone', [at(0.2, 0, 0), at(-1.9, 0.25, 0.5)], 0.42, 0.4, { hard: true }), path('bone', [at(-1.9, 0.25, 0.5), at(-3.7, -0.4, 0.9)], 0.42, 0.34, { hard: true }), path('claw', [at(-3.7, -0.4, 0.9), at(-5, -1.4), at(-5.7, -2.8)], 0.34, 0.08, { hard: true })];
  }),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? toneAt(BONE, lit(q, 0.06 - q.shape.along(q.x, q.y, q.z) * 0.3)) : toneAt(BONE, lit(q, q.crease > 0.55 ? -0.2 : 0.2))),
});
/** What is left of the chain that held it. */
const chain = () => carveForm({
  K: 3, box: [-1.4, 1.4, -6.4, 0.8, -1.4, 1.4], blend: 0.2, core: IRON[1],
  shapes: Array.from({ length: 5 }, (_, i) => hoop('iron', [0, -0.5 - i * 1.12, 0], 0.46, 0.24, i % 2 ? 'x' : 'z', {})),
  paint: (q) => (q.d > 0 ? 0 : toneAt(IRON, lit(q, 0.08, { mottle: 0.5, size: 0.8 }))),
});

/** Three marks burned down the front of the shroud, and the arch of the Gate on its back. */
const marks = (q) => {
  if (q.nz > 0.5) {
    for (const [i, y] of [-0.8, -3.5, -6].entries()) {
      const u = abs(q.x) / 1.15;
      const v = abs(q.y - y) / 1.15;
      const m = u + v;
      if (m < 1 && (i === 0 ? m > 0.52 : i === 1 ? u < 0.26 || v < 0.26 : abs(u - v) < 0.26)) return RUNE;
    }
  } else if (q.nz < -0.45) {
    const [u, v] = [q.x / 2.3, (q.y + 3) / 2.9];
    if (v > 0 ? abs(sqrt(u * u + v * v) - 0.82) < 0.12 : abs(abs(u) - 0.82) < 0.12 && v > -1) return RUNE;
    if (abs(u) < 0.09 && v > -0.8 && v < 0.4) return RUNE;
  }
  return 0;
};

/** The shroud below the waist, in three tiers, each torn off over the next, down to a trailing point. */
const tier = (rows, [y, deep, n, seed], more, runes) => () => {
  const hem = torn(y, deep, n, seed);
  const wide = max(...rows.map((r) => max(r[3], r[4], r[5])));
  const inner = loft('', 'y', rows.map(([p, cx, cz, a, b, c], i) => [p, cx, cz, a - (i < 2 ? 0.85 : 1.1), b - (i < 2 ? 0.85 : 1.1), c - (i < 2 ? 0.85 : 1.1)]));
  const low = { d: (x, yy, z) => max(inner.d(x, yy, z), yy - y - 5.5) };
  return carveForm({
    K, box: [-wide - 0.6, wide + 0.6, rows[0][0] - 0.4, rows[rows.length - 1][0] + 0.6, -wide - 1.6, wide + 0.6], shell: 0.5, blend: 1, core: ROBE[1],
    shapes: [less(loft('robe', 'y', rows, { hard: true }), low, hem)],
    paint: (q) => cloth(q, ROBE, { n: 8, deep: 0.5, hem, more, runes, cz: rows[1][2] }),
  });
};
const skirtA = tier([[-11.5, 0, -0.5, 5, 3.9, 4.3], [-7, 0, -0.3, 4.7, 3.6, 3.9], [-2, 0, 0, 4.1, 3.1, 3.2], [1.6, 0, 0, 3.7, 2.8, 2.8]], [-8, 4.4, 7, 21], 0.06, marks);
const skirtB = tier([[-11, 0, -0.9, 3.9, 3.1, 3.4], [-6, 0, -0.5, 3.8, 3, 3.2], [-1, 0, 0, 3.6, 2.7, 2.8], [2, 0, 0, 3.2, 2.4, 2.5]], [-7.6, 4.4, 6, 22], 0);
const skirtC = tier([[-11, 0, -1.4, 1.1, 0.9, 1], [-6, 0, -0.8, 2.1, 1.7, 1.8], [-1, 0, 0, 2.8, 2.2, 2.2], [2, 0, 0, 2.6, 2, 2]], [-8.4, 5.4, 4, 23], -0.05);

/** A strip of rag, upper and lower half. */
const rag = (rows, tip) => () => {
  const hem = tip ? { d: (x, y) => (y + 7.4 - saw(x * 0.7 + 0.5) * 2.6 - abs(x) * 0.8) * 0.7, at: (x) => -7.4 + saw(x * 0.7 + 0.5) * 2.6 + abs(x) * 0.8 } : null;
  const s = loft('robe', 'y', rows, { hard: true });
  return carveForm({
    K, box: [-2.4, 2.4, rows[0][0] - 0.3, 0.9, -1.2, 1.2], shell: 0.24, blend: 0.4, core: ROBE[2],
    shapes: [hem ? less(s, hem) : s],
    paint(q) {
      const crease = sin(q.x * 3.4 + 0.6);
      if (q.d > 0.12 + 0.12 * crease) return 0;
      if (hem && q.y - hem.at(q.x) < 0.7) return toneAt(FRAY, lit(q, 0));
      return toneAt(CAPE, lit(q, crease * 0.14 - 0.08 + (tip ? -0.06 : 0)));
    },
  });
};
const ragA = rag([[-6, 0, 0, 1.35, 0.36, 0.36], [-3, 0, 0, 1.6, 0.42, 0.42], [0.6, 0, 0, 1.5, 0.46, 0.46]]);
const ragB = rag([[-8, 0, 0, 0.7, 0.26, 0.26], [-4, 0, 0, 1.2, 0.3, 0.3], [0.6, 0, 0, 1.4, 0.36, 0.36]], true);

/** Where its joints are, in units: its breast over the ground, and everything else from what it hangs on. */
export const WRAITH = {
  unit: 0.055, chest: 27.5, head: [0, 7, 0.6], eyes: [0, 3.6, 3.3], jaw: [0, 1.7, 0.7], shoulder: [6.4, 4, 0], elbow: [0, -7.2, 0], wrist: [0, -9.2, 0], knuckle: [0, -2.1, 0], shackle: [0, 0, 1.4],
  skirts: [[0, -5, 0], [0, -7.4, -0.3], [0, -7, -0.6]], ragLong: 5.6,
};

let form = null;
export function wraithForm() {
  return (form ||= joinForms([], WRAITH.unit, [
    ['chest', chest], ['hood', hood], ['hood', skull], ['eyes', eyes], ['jaw', jaw], ['sleeveL', sleeve, { twin: 'sleeveR' }], ['cuffL', cuff, { twin: 'cuffR' }],
    ['handL', hand, { twin: 'handR' }], ['fingersL', fingers, { twin: 'fingersR' }], ['chain', chain], ['skirtA', skirtA], ['skirtB', skirtB], ['skirtC', skirtC], ['ragA', ragA], ['ragB', ragB],
  ]));
}
