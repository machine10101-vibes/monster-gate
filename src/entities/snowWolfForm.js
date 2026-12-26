import { carveEven, carveForm, clamp01, ell, horn, joinForms, loft, pair, path, ramp01, shine, slab, toneAt, vnoise } from './giantForm.js';
import { fur, tuft } from './coat.js';
import { GLOW } from './piratePaint.js';

/**
 * The Giant Snow Wolf, carved in pieces: a wolf the size of a horse that the glacier has half claimed. All its weight is
 * in front, in a hump of shoulder and a neck like a tree, under a mane that hangs in frozen locks; blades of ice stand
 * out of its spine and its shoulders, icicles hang from its jaw, its breast and its elbows, and its forelegs are cased in
 * ice to the claw. An old cut runs down over its left eye. One unit is 0.05 m; +z is the way it faces. Every piece is
 * carved about the joint it hangs from (src/entities/wolfRig.js) and painted by where it lies on the whole wolf.
 */
const { sin, cos, abs, sqrt, atan2, hypot, PI } = Math;
const K = 1.95;

const CAPE = [0x121d33, 0x1e3050, 0x2f486c, 0x47668c, 0x6b8bac];
const DUSK = [0x46627e, 0x6684a0, 0x8aa5ba, 0xacc1ce, 0xc6d5dd];
const SNOW = [0x7e9ab2, 0xa9bfcd, 0xcad8df, 0xe0e8ea, 0xf1f4f3, 0xfefdf9];
const RAMPS = { cape: CAPE, dusk: DUSK, snow: SNOW };
const ICE = [0x1f5f9c, 0x3f92cc, 0x7cc4ec, 0xbce7fb, 0xf6ffff];
const SCAR = [0x3c1118, 0x5e1e26, 0x84383e, 0xa86a6c];
const PINK = [0x45202e, 0x6d3546, 0x96505f, 0xb9727c];
const MOUTH = [0x190812, 0x34111f, 0x5a1f30, 0x82394a];
const TOOTH = [0x8c784f, 0xc8b78c, 0xece2c2, 0xfffbea];
const NOSE = [0x05060a, 0x0d1018, 0x1b2130, 0x3a4458];

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const SWOLF = {
  chest: [0, 22.8, 6.8], loin: [0, -0.4, -8.6], rump: [0, -0.8, -7.6], neck: [0, 3, 7.6], head: [0, 2.8, 7.4], jaw: [0, -1.05, 2.9], ear: [2.7, 3, -0.2], big: 1.5,
  hackle: [0, 7.8, 1.2], mane: [0, 6.2, -1],
  blade: [4.3, 0.8, 3.2], arm: [0.9, -3.6, 1.8], fore: 8, wrist: 10, thigh: [3.7, -0.4, -3], shank: 8.4, hock: 9.6, toes: [0, -5.8, 2.6],
  tail: [0, 2.2, -6.8], tails: [4.8, 5.6, 6], paw: 3.1, pad: 1.4,
  // Where its feet belong as it stands (how far out, how far forward), how far down it lies, and how high its spine is on its side.
  under: [[0.86, 11], [1, -16.4]], lie: 9, flat: 15,
};
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const CHEST = SWOLF.chest;
const LOIN = add(CHEST, SWOLF.loin);
const RUMP = add(LOIN, SWOLF.rump);
const BLADE = add(CHEST, SWOLF.blade);
const NECK = add(CHEST, SWOLF.neck);

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.54, top: 0.26, fold: 0.32, mottle: 0.14, size: 2.8, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/** The coat at a point: which of the furs is there, lying `run` back and `round` across; `salt` of its tufts are of the next one darker. */
function pelt(q, kind, run, round, { size = 3.4, wide = 1.5, lip = 0.8, more = 0, salt = 0.1 } = {}) {
  const f = tuft(run / size, round / wide, 6);
  let hue = kind;
  if (kind === 'snow' && f.id < salt) hue = 'dusk';
  else if (kind === 'dusk') hue = f.id < salt ? 'cape' : f.id > 0.8 ? 'snow' : 'dusk';
  else if (kind === 'cape' && f.id > 1 - salt * 0.6 && f.at < 0.6) hue = 'dusk';
  return fur(q, run, round, { ramp: RAMPS[hue], size, wide, lip, seed: 6, tip: hue === 'cape' ? 0.24 : 0.16, light: { base: 0.58, top: 0.26, fold: 0.34, mottle: 0.1 }, more: more + (hue === 'dusk' ? 0.08 : 0) });
}
/** Ice: deep blue at the root, white along an edge and at the point. */
const icePaint = (q) => (q.d > 0 ? 0 : toneAt(ICE, clamp01(0.08 + (q.shape.along?.(q.x, q.y, q.z) ?? 0.4) * 0.66 + abs(q.nx) * 0.14 + q.ny * 0.2 + (vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, 5) - 0.5) * 0.26)));
/** A hanging lock of its mane: blue at the root, white down its length, and frozen at the end if it is one of those. */
function lockPaint(q, kind = 'snow') {
  if (q.d > 0) return 0;
  const at = q.shape.along(q.x, q.y, q.z);
  if (q.shape.rime && at > 0.66) return toneAt(ICE, clamp01(0.3 + (at - 0.66) * 1.9 + q.ny * 0.2));
  return toneAt(RAMPS[kind], clamp01(0.24 + at * 0.6 + q.ny * 0.18 + q.nx * 0.1 - q.crease * 0.26 + (vnoise(q.x, q.y, q.z, 3) - 0.5) * 0.18));
}
const lock = (p, d, len, r, bend, rime) => Object.assign(horn('lock', p, d, len, r, bend), { rime });
/** An icicle hanging from `p`, `len` long. */
const icicle = ([x, y, z], len, r = 0.5) => path('ice', [[x, y + 0.6, z], [x, y - len * 0.5, z - 0.1], [x, y - len, z - 0.3]], r, 0.12, { hard: true });
/** A blade of ice standing out of it. */
const shard = (p, d, len, r) => Object.assign(horn('ice', p, d, len, r, [0, 0.1, 0]), { hard: true });

/** Its body: a slate cape over its back, torn along the edge, and snow below. */
const trunk = (at) => (q) => {
  if (q.tag === 'ice') return icePaint(q);
  if (q.tag === 'lock') return lockPaint(q);
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const round = atan2(abs(x), y - 22.6);
  const run = 60 - z + (y < 22 ? (22 - y) * 0.5 : 0);
  const rag = (tuft(run / 3, round * 3.9, 6).id - 0.5) * 0.5 + (vnoise(z * 0.18, round * 1.2, x > 0 ? 3 : 8, 21) - 0.5) * 0.8;
  // It comes down furthest over the shoulder and the haunch.
  const cape = 0.78 + 0.34 * Math.exp(-(((z - 7) / 5) ** 2)) + 0.26 * Math.exp(-(((z + 10) / 5) ** 2));
  const kind = round < cape + rag * 0.5 ? 'cape' : round < cape + 0.34 + rag * 0.6 ? 'dusk' : 'snow';
  return pelt(q, kind, run, round * 5.2, { salt: kind === 'snow' ? ramp01(2, 2.9, round) * 0.4 : 0.12, more: -ramp01(2.2, 3, round) * 0.14 });
};

const chest = () => carveEven({
  K, box: [-8, 8, -14, 11, -11, 12.6], shell: 0.7, blend: 2.4, core: DUSK[1],
  shapes: [
    loft('hide', 'z', [[-10, 0, -0.2, 4, 4.8, 5.2], [-6, 0, 0, 5, 5.6, 6.6], [-2, 0, 0.2, 5.8, 7.4, 7.6], [2, 0, 0.3, 6, 8.8, 7.8], [6, 0, 0.2, 5.7, 8.4, 7.4], [9, 0, 0.4, 4.7, 6.6, 6], [11, 0, 0.8, 3.2, 4.4, 4.4]]),
    ell('hide', [0, -4.8, 7.4], [3.2, 4, 3.2]), ell('hide', [0, -7, 2.6], [2.4, 2.2, 4.6]),
    // The hair of its breast and its belly, and the ice in it.
    ...[[1.2, -8, 8.4, 5, 1], [3, -7, 7.2, 4.4, 0], [0.6, -8.8, 5.6, 5, 0], [2.4, -8.4, 3.8, 4.6, 1], [1, -8.8, 0.8, 4.4, 1], [2.8, -7.8, -0.6, 3.8, 0], [1.2, -7.6, -4, 3.6, 0], [3, -6.6, -4.8, 3.2, 1]].map(([x, y, z, l, rime]) => lock([x, y + 1.6, z], [x * 0.04, -1, -0.4], l, 1.4, [0, 0, -0.5], !!rime)),
  ],
  paint: trunk(CHEST),
});
const loin = () => carveEven({
  K, box: [-6.2, 6.2, -10.4, 7.6, -10, 8.6], shell: 0.7, blend: 2, core: DUSK[1],
  shapes: [
    loft('hide', 'z', [[-9.4, 0, 0.2, 4, 5, 4.4], [-5, 0, 0.2, 4.4, 5.2, 4.8], [0, 0, 0.2, 4.6, 5.4, 5.6], [5, 0, 0.3, 4.9, 5.6, 6], [7.8, 0, 0.2, 4.4, 5.2, 5.6]]),
    ...[[1, -4.6, 3.4, 4.2, 1], [2.6, -4.2, 1.4, 3.8, 0], [0.8, -4, -1.6, 3.8, 0], [2.4, -3.4, -4, 3.2, 1]].map(([x, y, z, l, rime]) => lock([x, y + 1, z], [x * 0.04, -1, -0.5], l, 1.3, [0, 0, -0.4], !!rime)),
  ],
  paint: trunk(LOIN),
});
const rump = () => carveEven({
  K, box: [-6.4, 6.4, -7, 7.6, -10, 7], shell: 0.7, blend: 2, core: DUSK[1],
  shapes: [
    loft('hide', 'z', [[-8.8, 0, 1, 1.8, 1.8, 2.2], [-6.6, 0, 0.8, 3.4, 3.2, 4], [-3, 0, 0.3, 4.6, 5, 5.2], [0, 0, 0.2, 4.8, 5.3, 5], [3.8, 0, 0.4, 4.4, 5, 4.6], [6.4, 0, 0.4, 3.8, 4.6, 4.2]]),
    ell('hide', [2, 3, -1.8], [2, 2.2, 3.2]),
    shard([1.1, 4.6, 1.4], [0.24, 1, -0.8], 3.2, 0.8), shard([1, 4.4, -2.4], [0.3, 1, -0.9], 2.6, 0.7),
  ],
  paint: trunk(RUMP),
});

/** A shoulder: the blade under the skin, the muscle on it, and the ice that has grown out of both. The left one. */
const blade = () => carveForm({
  K, box: [-4.4, 6.6, -10.2, 11, -8, 7.6], shell: 0.7, blend: 2, core: DUSK[1],
  shapes: [
    ell('hide', [-0.8, 1.6, -0.8], [2.5, 5.8, 4.4], { rot: [-0.34, 0, 0.18] }), ell('hide', [0.5, -1.8, 1.3], [3.2, 5.2, 4.4]), ell('hide', [0.6, -5, 1.2], [2.8, 3.4, 3.4]),
    ...[[0.4, 5, -0.4, 5.2, 1.1], [1.4, 3.6, 1.6, 4.4, 1], [1.7, 2.8, -1.8, 4.6, 1], [2.4, 1.2, 0.2, 3.4, 0.86], [0.2, 4, -3, 3.8, 0.9], [2.5, -0.4, 2.2, 2.6, 0.7]].map(([x, y, z, l, r]) => shard([x, y, z], [0.62, 0.9, -0.9], l, r)),
  ],
  paint: trunk(BLADE),
});

/** A leg's piece, hanging straight down from its joint: snow, blue in front higher up, dusky within. */
const limb = (rows, box, top, { blend = 1.4, cape = 0, extra = [], lip = 0.4 } = {}) => () => carveForm({
  K, box, shell: 0.5, blend, core: DUSK[1],
  shapes: [loft('hide', 'y', rows), ...extra],
  paint(q) {
    if (q.tag === 'ice') return icePaint(q);
    if (q.tag === 'plate') return icePlate(q);
    if (q.tag === 'lock') return lockPaint(q);
    const a = abs(atan2(q.z, q.x));
    const down = top - q.y;
    const rag = tuft((down + 20) / 2.4, a * 2, 6).id - 0.5;
    const kind = down < cape + rag * 4 && a < 2 ? 'cape' : down < cape + 3 + rag * 4 || a > 2.4 + rag ? 'dusk' : 'snow';
    return pelt(q, kind, down + 20, a * 2.4 + (q.z < 0 ? 9 : 0), { size: 2.6, wide: 1.1, lip, salt: 0.06 });
  },
});
/** The ice down the front of its leg: broad flat faces of it with white edges. */
function icePlate(q) {
  if (q.d > 0) return 0;
  const crack = vnoise(q.x * 0.8 + 3, q.y * 0.5, q.z * 0.8, 12);
  return toneAt(ICE, clamp01(0.3 + q.nz * 0.24 + q.ny * 0.24 + abs(q.nx) * 0.1 + (abs(crack - 0.5) < 0.05 ? 0.36 : (crack - 0.5) * 0.4)));
}
const arm = limb([[-9.6, 0, 0, 2.1, 2.3, 2.5], [-6, 0, 0, 2.6, 3, 3.1], [-2.6, 0, 0.1, 3.1, 3.8, 3.6], [0.6, 0, 0, 3.2, 4, 3.8], [2.8, 0, 0, 2.4, 2.8, 2.9]], [-4.2, 4.6, -12.4, 4.2, -6.4, 5.4], 2.4, {
  cape: 3, lip: 0.6, extra: [[0.4, -5.6, -2.4, 4.4, 1], [1.4, -4.4, -2.2, 3.8, 0], [-0.8, -4.8, -2.4, 3.6, 0]].map(([x, y, z, l, rime]) => lock([x, y, z], [0.1, -1, -0.5], l, 1.2, [0, 0, -0.4], !!rime)),
});
const foreleg = limb([[-11.2, 0, 0.1, 1.9, 1.9, 1.9], [-9.4, 0, 0, 1.95, 2, 2], [-5, 0, 0, 1.95, 2.05, 2.2], [-1.6, 0, 0, 2.3, 2.5, 2.9], [0.8, 0, -0.2, 2.3, 2.3, 3.1], [2.2, 0, -0.4, 1.5, 1.5, 2.2]], [-3.6, 3.6, -13.2, 3.4, -5, 4], 10.6, {
  extra: [
    ell('hide', [0, -1.6, -2.3], [1.2, 3.6, 1.4]),
    slab('plate', [0, -3.4, 1.9], [1.5, 2.6, 0.7], 0.3, { rot: [0.06, 0, 0] }), slab('plate', [0.2, -7.6, 1.8], [1.6, 2.2, 0.75], 0.3, { rot: [-0.04, 0, 0.08] }), shard([0.5, -1.4, 1.9], [0.24, 1, 0.5], 2.4, 0.7), shard([-0.7, -5.8, 2], [-0.3, 1, 0.5], 2, 0.6),
    icicle([0.2, -4.4, -2.5], 3, 0.5), icicle([-0.7, -3.4, -2.6], 2.2, 0.44),
    // The feathering over its foot.
    ...[0, 1, 2, 3, 4].map((i) => lock([cos(i * 1.26) * 1.4, -8.4, sin(i * 1.26) * 1.4], [cos(i * 1.26) * 0.5, -1, sin(i * 1.26) * 0.5], 3.4, 1.05, [0, 0, 0], i === 1)),
  ],
});
const thigh = limb([[-9.6, 0, 0.1, 2, 2.2, 2.4], [-7, 0, 0.3, 2.6, 3.1, 3.1], [-3.6, 0, 0.2, 3.4, 4.5, 4.3], [-0.4, 0, 0, 3.7, 5, 4.9], [2.2, 0, 0, 2.9, 3.9, 4], [3.8, 0, 0, 1.6, 2.2, 2.4]], [-4.6, 4.8, -11.4, 5, -7.6, 6.2], 3.6, {
  cape: 4, lip: 0.6, extra: [ell('hide', [0, -5, -3], [2, 4, 2.1]), ...[[0.6, -5.6, -3.4, 4.2, 1], [-0.8, -4.4, -3.6, 3.8, 0]].map(([x, y, z, l, rime]) => lock([x, y, z], [0.1, -1, -0.6], l, 1.2, [0, 0, -0.4], !!rime))],
});
const shank = limb([[-10.2, 0, -0.2, 1.4, 1.4, 1.7], [-7.8, 0, -0.3, 1.55, 1.6, 1.9], [-4, 0, -0.3, 2, 2.2, 2.7], [-0.8, 0, 0, 2.5, 2.8, 3], [1.8, 0, 0.2, 2.2, 2.3, 2.3]], [-3.2, 3.2, -11, 3, -4, 3.6], 13, { blend: 1 });

/** From the hock down: the long bone of the foot, with the point of the heel behind it and an icicle on the heel. */
const hock = () => carveForm({
  K: 2, box: [-2.4, 2.4, -7.4, 2.2, -3, 5], shell: 0.35, blend: 0.9, core: DUSK[1],
  shapes: [path('hide', [[0, 0, -0.3], [0, -2.8, 0.7], [0, -5.8, 2.4]], 1.55, 1.7), ell('hide', [0, 0.2, -1], [1.2, 1.4, 1.2]), icicle([0, -0.6, -1.7], 2.4, 0.42)],
  paint(q) {
    if (q.tag === 'ice') return icePaint(q);
    const a = abs(atan2(q.z - 0.4 + q.y * 0.4, q.x));
    return pelt(q, 'snow', 22 - q.y, a * 1.6, { size: 1.9, wide: 0.9, lip: 0.24, salt: 0.1 });
  },
});

/** A paw like a snowshoe: four broad toes with ice for claws. `y0` is where the ground is. */
const pad = (y0, z0, big) => {
  const toe = [-1.5, -0.52, 0.52, 1.5];
  return [
    ell('hide', [0, y0 + 1.2 * big, z0 + 0.2], [2.1 * big, 1.25 * big, 2.2 * big]),
    ...toe.map((x, i) => ell('toe', [x * big, y0 + 0.86 * big, z0 + (i % 3 ? 2.7 : 2) * big], [0.68 * big, 0.88 * big, 1.3 * big])),
    ...toe.map((x, i) => path('claw', [[x * big, y0 + 1 * big, z0 + (i % 3 ? 3.4 : 2.8) * big], [x * 1.08 * big, y0 + 0.9 * big, z0 + (i % 3 ? 4.6 : 3.9) * big], [x * 1.1 * big, y0 + 0.24, z0 + (i % 3 ? 5.5 : 4.7) * big]], 0.5, 0.16, { hard: true })),
  ];
};
const padPaint = (y0, z0) => (q) => {
  if (q.y < y0) return 0;
  if (q.tag === 'claw') return icePaint(q);
  if (q.y < y0 + 0.5 && q.ny < -0.3) return flat(q, NOSE, 0);
  if (q.tag === 'toe' && q.crease > 0.82 && q.z > z0 + 1.6) return flat(q, DUSK, -0.42);
  return pelt(q, 'snow', 30 + q.z, q.x + q.y + 9, { size: 1.6, wide: 0.9, lip: 0.16, salt: 0.06 });
};
const paw = () => carveForm({
  K: 2, box: [-3.8, 3.8, -SWOLF.paw, 2, -3, 8.6], shell: 0.2, blend: 0.9, core: SNOW[1],
  shapes: [path('hide', [[0, 0.4, 0], [0, -1.4, 0.5]], 1.85, 2), ...pad(-SWOLF.paw, 0.6, 1.36)],
  paint: padPaint(-SWOLF.paw, 0.6),
});
const toes = () => carveForm({
  K: 2, box: [-3.4, 3.4, -SWOLF.pad, 2, -2.6, 7.4], shell: 0.2, blend: 0.9, core: SNOW[1],
  shapes: [ell('hide', [0, 0, 0], [1.75, 1.7, 1.8]), ...pad(-SWOLF.pad, 0.1, 1.2)],
  paint: padPaint(-SWOLF.pad, 0.1),
});

/** Its neck, and the mane that hangs from it on all sides in long frozen locks. */
const neck = () => {
  const mane = [];
  for (let row = 0; row < 4; row++) {
    const n = 6 + (row & 1);
    for (let i = 0; i < n; i++) {
      const a = 0.5 + ((i + (row & 1 ? 0 : 0.5)) / (n - 0.5)) * 2.5;
      const R = [5.4, 5.3, 4.9, 4.2][row];
      const under = ramp01(1.5, 2.8, a);
      mane.push(lock([sin(a) * R, [-0.4, 0.4, 1.4, 2.4][row] + cos(a) * (R + 0.8), [0, 2.6, 5, 7][row]], [sin(a) * 0.6, cos(a) * 0.5 - 0.5, -1 + under * 0.7], 6 + under * 3 + (i % 2) * 1.1, 1.7, [0, -1.5, 0], (i + row) % 3 === 0));
    }
  }
  return carveEven({
    K, box: [-12.5, 12.5, -17.4, 11, -10.4, 10.6], shell: 0.7, blend: 1.6, core: DUSK[1],
    shapes: [loft('hide', 'z', [[-6.4, 0, -0.6, 5.4, 6.8, 6.8], [-2, 0, 0, 6.2, 7, 7.6], [2.4, 0, 0.9, 6, 6.3, 7.2], [6, 0, 1.9, 4.9, 5, 6], [9, 0, 2.6, 3.8, 3.8, 4.6]]), ...mane],
    paint(q) {
      const round = atan2(abs(q.x), q.y - q.z * 0.24);
      const run = 60 - q.z - NECK[2];
      const rag = (tuft(run / 3, round * 5, 6).id - 0.5) * 0.6;
      const kind = round < 0.74 + rag * 0.5 ? 'cape' : round < 1.16 + rag * 0.6 ? 'dusk' : 'snow';
      if (q.tag === 'lock') return lockPaint(q, kind);
      return pelt(q, kind, run, round * 5, { size: 3.2, wide: 1.4, lip: 0.8 });
    },
  });
};

/** The ice along its spine, that it puts up when it means it: a double row of blades, lying back. `n` of them over `len`. */
const crest = (len, n, tall, w) => () => {
  const ice = [];
  for (let i = 0; i < n; i++) {
    const z = len * (0.5 - i / (n - 1));
    const up = tall * (0.62 + 0.38 * sin((i / (n - 1)) * PI)) * (i % 2 ? 0.8 : 1.08);
    ice.push(shard([0.3 * w, -1.6, z], [0.1, 1, -0.62], up * 1.25, 1.05), shard([1.25 * w, -2, z - 1], [0.42, 0.9, -0.7], up * 0.86, 0.9));
  }
  return carveEven({ K, box: [-5, 5, -3.4, tall + 3, -len / 2 - tall - 2, len / 2 + 2], blend: 0.3, core: ICE[0], shapes: ice, paint: icePaint });
};

/** Where its eye is: |x| out, y up, z forward; and how far from the middle of it a point lies, its rim at 1. */
const EYE = [2.02, 1.35, 4.5];
const eyeAt = (x, y, z, w, h) => sqrt(((x - EYE[0]) / w) ** 2 + ((y - EYE[1] - (x - EYE[0]) * 0.36) / h) ** 2 + ((z - EYE[2]) / 2.4) ** 2);
/** The old cut: down from its brow on the left, over the eye and out along the cheek. */
const cut = (x, y, z) => x > 0.6 && y > -1.4 && y < 3.6 && z > 2 && abs(x - 2.3 + (y - 1.4) * 0.26) < 0.2 + (y > 2 ? 0.06 : 0);

/** What is on its face at a point: |x| out from the middle, y up, z forward. */
function mask(x, y, z, rag) {
  if (eyeAt(x, y, z, 1.8, 1.3) < 1) return 'cape';
  if (z > 5 && z < 7 && abs(x - 1.5 + (z - 5) * 0.12) < 0.26 && y > 0.3 && y < 1.4) return 'cape';
  if (y > 2 + rag && x < 1.7) return x < 0.7 || z < 2 ? 'cape' : 'dusk';
  if (z > 5 && y > 1.1 + rag * 0.4) return x < 0.6 ? 'cape' : 'dusk';
  if (y > 1.8 + rag) return 'dusk';
  return 'snow';
}

const head = () => {
  const cheek = [];
  for (let i = 0; i < 7; i++) {
    const a = -0.3 + i * 0.28;
    cheek.push(pair(lock([2.6 + cos(a) * 0.4, 0.4 - sin(a) * 2.2, 1.2 - i * 0.1], [cos(a), -sin(a) - 0.2, -0.8], 3 + sin((i / 6) * PI) * 1.2 + (i % 2) * 0.4, 1, [0.05, -0.6, -0.2], i === 3 || i === 5)));
  }
  return carveForm({
    K: 2.7, box: [-7, 7, -6.8, 6, -5, 11.6], shell: 0.3, blend: 1, core: DUSK[1],
    shapes: [
      ell('hide', [0, 1.1, 1.2], [3.5, 3, 3.6]), ell('hide', [0, 1.7, 3.4], [2.7, 2, 2.3]), pair(ell('hide', [2.1, -0.5, 2.4], [1.7, 2.2, 2.7])),
      // A short, heavy muzzle, and the lips hanging over the jaw.
      path('hide', [[0, 1.6, 4.8], [0, 1.1, 7], [0, 0.8, 9]], 1.45, 1.14),
      loft('hide', 'z', [[3.2, 0, -0.1, 2.4, 1.2, 1.4], [6, 0, -0.1, 2.02, 1.12, 1.4], [8.2, 0, -0.1, 1.74, 1.05, 1.32], [9.6, 0, -0.05, 1.42, 0.9, 1.14]]),
      pair(path('brow', [[0.6, 2.15, 5.4], [1.8, 2.8, 4.7], [3.1, 3, 3]], 0.62, 0.5)),
      ell('nose', [0, 0.95, 9.9], [1.06, 0.8, 0.74], { hard: true }),
      ...cheek,
      // Ice on its brow.
      ...[[0.5, 3.1, 2.8, 2.4], [1.5, 3, 1.6, 2.6]].map(([x, y, z, l]) => pair(shard([x, y, z], [0.24, 0.5, -1], l, 0.62))),
      // Fangs like a sabre-tooth's.
      pair(path('tooth', [[1.3, -0.8, 8.5], [1.52, -2.5, 9], [1.3, -4.5, 8.4]], 0.7, 0.16, { hard: true })),
      ...[0.24, 0.72].map((x) => pair(path('tooth', [[x, -0.8, 9.5], [x, -1.7, 9.7]], 0.28, 0.15, { hard: true }))),
      ...[7.1, 6, 4.9].map((z, i) => pair(path('tooth', [[1.66 + i * 0.1, -0.9, z], [1.72 + i * 0.1, -2 - (i === 2 ? 0.2 : 0), z]], 0.44, 0.14, { hard: true }))),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z } = q;
      if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.24 + q.shape.along(q.x, y, z) * 0.76));
      if (q.tag === 'ice') return icePaint(q);
      if (q.tag === 'nose') return q.d > 0.02 ? 0 : z > 10 && hypot((x - 0.56) / 0.3, (y - 0.85) / 0.28) < 1 ? 0x020306 : flat(q, NOSE, y > 1.2 ? 0.24 : 0);
      if (z > 9 && x < 0.16 && y < 0.3) return q.d > 0 ? 0 : NOSE[0];
      if (z > 3 && y < -0.75 && q.ny < -0.4 && x < 2.4) return q.d > 0 ? 0 : x > 1.4 || z > 9.2 ? NOSE[1] : toneAt(MOUTH, clamp01(0.45 + ((z * 1.4) % 1 < 0.4 ? 0.2 : 0)));
      if (z > 3.8 && y < -0.8) return flat(q, NOSE, 0.05);
      if (q.tag === 'lock') return lockPaint(q, y > 1 ? 'dusk' : 'snow');
      // Its eyes: ice, on the slant under a heavy brow; the cut one is paler.
      const eye = q.tag === 'brow' ? 9 : eyeAt(x, y, z, 1.06, q.x > 0 ? 0.52 : 0.7);
      if (eye < 1) {
        if (q.d > 0.02) return 0;
        if (q.x > 0) return 0xa8d4e4 | GLOW;
        return eyeAt(x, y, z, 0.24, 0.5) < 1 ? 0x04121c : y > EYE[1] + 0.2 ? 0x9cf2ff | GLOW : 0x18c4ff | GLOW;
      }
      if (q.tag !== 'brow' || q.x > 0) if (cut(q.x, y, z)) return q.d > -0.16 ? 0 : flat(q, SCAR, 0.1);
      const run = 30 - z + (x > 2.4 ? x * 0.4 : 0);
      const round = atan2(x, y + 1) * 3.8;
      const face = z > 4.2;
      const size = face ? 1.1 : 1.7;
      const rag = tuft(run / size, round / 0.8, 6).id - 0.5;
      return pelt(q, q.tag === 'brow' ? (x > 1.2 && x < 2.4 ? 'snow' : 'dusk') : mask(x, y, z, rag), run, round, { size, wide: 0.8, lip: face ? 0.08 : 0.3, salt: 0.06 });
    },
  });
};

const jaw = () => carveEven({
  K: 2.7, box: [-3.2, 3.2, -6.2, 2.8, -2.4, 7.6], shell: 0.18, blend: 0.7, core: SNOW[1],
  shapes: [
    loft('hide', 'z', [[-1.5, 0, -0.5, 2.2, 0.7, 1.7], [1.4, 0, -0.45, 2.05, 0.6, 1.6], [4.4, 0, -0.35, 1.6, 0.55, 1.3], [6.2, 0, -0.25, 1.16, 0.45, 1]]),
    path('tongue', [[0, 0.2, 0.2], [0, 0.35, 2.8], [0, 0.16, 5.2]], 0.8, 0.52, { flat: 1.4 }),
    path('tooth', [[0.92, 0, 5.9], [1.06, 1.4, 6.2], [0.98, 2.3, 5.9]], 0.42, 0.14, { hard: true }),
    ...[4.6, 3.4, 2.3].map((z) => path('tooth', [[1.4, 0, z], [1.44, 1, z]], 0.4, 0.14, { hard: true })),
    // The beard its breath has frozen.
    icicle([0.4, -1.3, 5.2], 2.2, 0.4), icicle([1.1, -1.3, 3.9], 3.2, 0.5), icicle([0.3, -1.6, 2.8], 3.8, 0.52), icicle([1.4, -1.4, 1.6], 2.6, 0.46), icicle([0.5, -1.7, 0.5], 2.8, 0.5),
  ],
  paint(q) {
    const x = abs(q.x);
    if (q.tag === 'ice') return icePaint(q);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.24 + q.shape.along(q.x, q.y, q.z) * 0.76));
    if (q.tag === 'tongue') return q.d > 0 ? 0 : x < 0.12 ? PINK[0] : flat(q, PINK, 0.06);
    if (q.ny > 0.5 && q.y > -0.55) return q.d > 0 ? 0 : x > 1.25 ? NOSE[1] : MOUTH[1];
    if (q.y > -0.62 && (q.z > 1 || x > 1.5)) return flat(q, NOSE, 0);
    return pelt(q, 'snow', 20 - q.z, atan2(q.x, -q.y) * 2.2, { size: 1.4, wide: 0.8, lip: 0.2, salt: 0.16 });
  },
});

/** An ear: short and thick, dark round its edge, with a bite out of it. The left one. */
const ear = () => carveForm({
  K: 2.7, box: [-2, 2.4, -1.6, 4.4, -1.6, 1.5], shell: 0.14, blend: 0.5, core: CAPE[1],
  shapes: [loft('hide', 'y', [[-1.3, 0, 0, 1.6, 0.9, 1.1], [0.3, 0.05, 0, 1.6, 0.74, 0.86], [1.6, 0.16, -0.05, 1.16, 0.54, 0.6], [2.7, 0.3, -0.12, 0.6, 0.34, 0.38], [3.3, 0.36, -0.16, 0.22, 0.18, 0.2]])],
  paint(q) {
    if (hypot(q.x - 1.4, q.y - 1.5) < 0.6) return 0;
    const w = 1.6 - Math.max(0, q.y - 0.3) * 0.42;
    const r = abs(q.x - 0.04 - Math.max(0, q.y) * 0.08) / Math.max(0.1, w);
    if (q.nz > 0.12 && q.y > -0.6 && q.y < 2.4) return r < 0.6 ? (q.d > -0.2 ? 0 : flat(q, q.y < 1.2 && r < 0.36 ? PINK : DUSK, -0.24)) : flat(q, CAPE, 0.24);
    return q.d > 0 ? 0 : flat(q, q.y > 1.7 || r > 0.84 ? CAPE : DUSK, 0.04);
  },
});

/** One length of its brush, thick as a bolster, and frozen at the end. `from` is how far down it starts. */
const tail = (len, rows, from, last) => () => carveForm({
  K, box: [-5, 5, -6, 4.8, -len - 5, 2.4], shell: 0.7, blend: 1, core: DUSK[1],
  shapes: [loft('hide', 'z', rows), ...(last ? [[0, 0, 3.6], [1.1, -0.6, 2.9], [-1.1, -0.4, 3.1], [0.2, -1.4, 2.8]].map(([x, y, l]) => lock([x, y, -len - 0.4], [x * 0.2, y * 0.2 - 0.1, -1], l, 1.2, [0, 0, 0], true)) : [])],
  paint(q) {
    if (q.tag === 'lock') return lockPaint(q);
    const s = from - q.z;
    const a = abs(atan2(q.x, q.y));
    const rag = tuft(s / 3, a * 3, 6).id - 0.5;
    const kind = a < 0.8 + rag * 0.8 && s < 13 ? 'cape' : a < 1.3 + rag * 0.8 ? 'dusk' : 'snow';
    return pelt(q, kind, s + 20, a * 3, { size: 3, wide: 1.2, lip: 0.9 });
  },
});

/** Its head was carved at the size it has in life; here it is bigger, to be seen from a hunter's height. */
const big = (part) => () => {
  const m = part();
  return { ...m, res: m.res / SWOLF.big };
};

let form = null;
export function snowWolfForm() {
  if (form) return form;
  const [a, b, c] = SWOLF.tails;
  form = joinForms([], 0.05, [
    ['chest', chest], ['loin', loin], ['rump', rump], ['neck', neck], ['head', big(head)], ['jaw', big(jaw)], ['earL', big(ear), { twin: 'earR' }],
    ['hackle', crest(13, 6, 5, 1.1)], ['mane', crest(8, 4, 4.4, 1.1)],
    ['bladeL', blade, { twin: 'bladeR' }], ['armL', arm, { twin: 'armR' }], ['foreL', foreleg, { twin: 'foreR' }], ['pawL', paw, { twin: 'pawR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['toesL', toes, { twin: 'toesR' }],
    ['tailA', tail(a, [[-a - 1, 0, 0, 2.9, 2.6, 3.4], [-a * 0.4, 0, 0, 2.3, 2, 2.8], [1.6, 0, 0, 1.4, 1.4, 1.5]], 0)],
    ['tailB', tail(b, [[-b - 1, 0, 0, 3.2, 2.9, 3.8], [-b * 0.4, 0, 0, 3.4, 3, 4.1], [1.4, 0, 0, 2.4, 2.1, 2.9]], a)],
    ['tailC', tail(c, [[-c - 1, 0, 0, 1, 1, 1.3], [-c * 0.7, 0, 0, 2.2, 2, 2.6], [-c * 0.25, 0, 0, 3, 2.7, 3.6], [1.4, 0, 0, 2.5, 2.3, 3]], a + b, true)],
  ]);
  return form;
}
