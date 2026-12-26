import { VoxelModel } from '../engine/voxel.js';
import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { fur, tuft } from './coat.js';
import { GLOW } from './piratePaint.js';
import { BONE, GUM, HIDE, ICE, LEATHER, LIP, PELT, SNOW, TONGUE, TOOTH, clawPaint, coat, flat, fringe, icePaint, limb, lit, lockOf, rough, shagPaint } from './snowYetiForm.js';
import { buildWeaponVoxels } from './weaponModels.js';

/**
 * The Ravenous Snow Yeti King, carved in pieces for the rig of src/entities/man.js. His people starve (src/entities/
 * snowYetiForm.js); he does not: he is a hill of a thing with a belly on him, twice as broad, and old. He sat on the ice so
 * long that it has grown into his back, and when he stands up the back of his throne comes with him: a fan of blue crystal
 * behind his shoulders, with the swords of those who came for him still frozen in it. His crown is ice grown out of a gold
 * band. He wears a wolf's skull on one shoulder and blue scale on the other, the frostheart where his straps cross, the helms
 * of two hunters at his belt, and his beard in braids. The axe is the very one a hunter can win from him
 * (src/entities/weaponsKing.js). One unit is 0.088 m; +z is the way he faces, his axe is on +x.
 */
const { sin, cos, abs, atan2, hypot, sqrt, max, min, PI, floor } = Math;
export const KING_U = 0.088;
const K = 2.3;

const GOLD = [0x3d2409, 0x744a14, 0xad7a22, 0xdca840, 0xf8dc86];
const BLUE = [0x0c1c40, 0x15356c, 0x1f5596, 0x3580bd, 0x63aedb];
const STEEL = [0x1b222c, 0x39444f, 0x5f6d78, 0x8e9ba3, 0xc6d0d4];
/** The ice he sat in: older and bluer than what hangs off his people. */
const GLACIER = [0x0d3a66, 0x1c6698, 0x3a97c8, 0x7cc8ea, 0xc6eefb, 0xf6feff];
const LIT = 0x8fe6ff | GLOW;
const HOT = 0xe9fdff | GLOW;

/** His head is so much bigger than it was carved. */
const HEAD = 1.16;
const sized = (at) => at.map((v) => v * HEAD);

/** His bones, for the rig, and where whatever else he has hangs. */
export const KING = {
  bones: { hip: 17, waist: 2, neck: [0, 12.4, 6.2], shoulder: [11.6, 11.4, 0.6], arm: 10, grip: 10.6, wrist: 10.6, leg: [5, 0, 0], thigh: 7.4, shin: 6.6 },
  jaw: sized([0, 1, 2]), crown: sized([0, 8, 0]), beard: sized([0, -2.6, 4.4]), finger: [0, -4.2, 0.2], sole: 3, helms: [[7.6, -2.4, 4.6], [-7.8, -2.6, 4.2]],
  /** How big a voxel of the axe is, in units, and how far up its haft he has hold of it. */
  axe: 0.232, hold: 58,
};

/* ------------------------------------------------------------ paint and shapes ------------------------------------------------------------ */

const gold = (q, more = 0) => (q.d > 0 ? 0 : toneAt(GOLD, lit(q, more, { base: 0.46, top: 0.4, fold: 0.4, mottle: 0.1, size: 1.2 })));
const steel = (q, more = 0) => (q.d > 0 ? 0 : toneAt(STEEL, lit(q, more, { base: 0.44, top: 0.4, fold: 0.4, mottle: 0.14, size: 1.2 })));
const leather = (q, more = 0) => (q.d > 0 ? 0 : toneAt(LEATHER, lit(q, more)));
const tusk = (q) => (q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.16 + q.shape.along(q.x, q.y, q.z) * 0.85)));

/**
 * A crystal standing at `p` along `d`: six flat sides and a point, `len` long and `r` thick; `snap` cuts it off short. Its
 * `facet` is which way the side a point is on faces, as light on it.
 */
function crystal(tag, p, d, len, r, { roll = 0, point = 0.42, snap = 0 } = {}) {
  const l = hypot(...d);
  const w = d.map((v) => v / l);
  const u0 = abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const n = (v) => { const h = hypot(...v); return v.map((c) => c / h); };
  const a = n(cross(u0, w));
  const b = cross(w, a);
  const sides = Array.from({ length: 6 }, (_, i) => { const t = roll + (i * PI) / 3; const [c, s] = [cos(t), sin(t)]; return a.map((v, j) => v * c + b[j] * s); });
  const out = { t: 0, side: 0, edge: 0 };
  const find = (x, y, z) => {
    const [X, Y, Z] = [x - p[0], y - p[1], z - p[2]];
    out.t = (X * w[0] + Y * w[1] + Z * w[2]) / len;
    let [best, next] = [-1e9, -1e9];
    for (let i = 0; i < 6; i++) {
      const v = X * sides[i][0] + Y * sides[i][1] + Z * sides[i][2];
      if (v > best) { next = best; best = v; out.side = i; } else if (v > next) next = v;
    }
    out.edge = best - next;
    out.far = best;
    return out;
  };
  const end = snap || 1;
  return {
    tag, hard: true,
    d(x, y, z) {
      const o = find(x, y, z);
      const wide = r * (o.t > 1 - point ? max(0.06, (1 - o.t) / point) : 0.86 + 0.14 * clamp01(o.t / (1 - point)));
      return max((o.far - wide) * 0.92, (o.t - end) * len, -o.t * len - r * 0.4);
    },
    along: (x, y, z) => clamp01(find(x, y, z).t),
    facet: (x, y, z) => { const o = find(x, y, z); const s = sides[o.side]; return { light: 0.5 + 0.34 * s[1] + 0.2 * s[2] - 0.16 * s[0], edge: o.edge, t: o.t }; },
  };
}
/** Glacier ice: dark at the root, one flat tone to a side, white along the edges and at the point. */
const crystalC = (q, more = 0, vein = 0) => {
  if (q.d > 0) return 0;
  const f = q.shape.facet(q.x, q.y, q.z);
  if (vein && f.t > 0.24 && f.t < 0.86 && f.edge > 0.9 && f.edge < 1.5) return LIT;
  return toneAt(GLACIER, clamp01(f.light * 0.52 - 0.05 + floor(clamp01(f.t) * 5) * 0.06 + (f.t > 0.93 ? 0.2 : f.edge < 0.34 ? 0.2 : 0) + more));
};

/** Turns [x, y, z] the way `slab` turns with `rot`, about `c`. */
const turned = ([ax, ay, az], c) => ([x, y, z]) => {
  const [y1, z1] = [y * cos(ax) - z * sin(ax), y * sin(ax) + z * cos(ax)];
  const [x2, z2] = [x * cos(ay) + z1 * sin(ay), z1 * cos(ay) - x * sin(ay)];
  return [c[0] + x2 * cos(az) - y1 * sin(az), c[1] + x2 * sin(az) + y1 * cos(az), c[2] + z2];
};
/** A sword with the middle of its guard at `c`, its blade down -y before it is turned by `rot`. */
const sword = (c, rot, len, wide = 0.95) => {
  const at = turned(rot, c);
  return [
    slab('blade', at([0, -len / 2, 0]), [wide, len / 2, 0.42], 0.2, { rot, hard: true }), path('hilt', [at([-2.5, 0.3, 0]), at([0, 0, 0]), at([2.5, 0.3, 0])], 0.56, 0.56, { hard: true }),
    path('wrap', [at([0, 0.4, 0]), at([0, 3.4, 0])], 0.52, 0.46, { hard: true }), ell('hilt', at([0, 3.9, 0]), 0.85, { hard: true }),
  ];
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** How far a point is from the middle of the strap over his left shoulder (`s` 1) or his right (-1). */
const strapAt = (s, x, y) => (y - 2.2) * 0.72 - x * s * 0.69;

const chest = () => {
  const ruff = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 10; i++) {
    const a = 0.78 + ((i + (row % 2) * 0.5) / 10) * (PI - 0.7);
    const [s, c] = [sin(a), cos(a)];
    ruff.push(lockOf([s * (7.8 + row * 1.25), 13.4 - row * 3 - abs(c) * 0.4, c * (5.4 + row * 1.5) - 1.6], [s * 0.7, -1, c * 0.8], 5.4 + ((i * 7) % 3) * 0.8, 1.7, [0, -0.9, 0], (i + row) % 5 === 1));
  }
  return carveForm({
    K, box: [-17, 17, -8.6, 21, -13.6, 14.4], shell: 1.05, blend: 2.8, core: SNOW[1],
    shapes: [
      loft('body', 'y', [[-7.4, 0, 0.4, 7.6, 6, 5.4], [-4, 0, 0.6, 9.8, 8.4, 6.6], [0, 0, 0.8, 11, 9.6, 7.2], [4, 0, 0.4, 11, 8.8, 7.4], [8, 0, 0, 11.4, 7.6, 8], [11.6, 0, -0.4, 10.4, 6, 8.2], [14.4, 0, -0.8, 7.6, 4.4, 7], [16.6, 0, -1, 4.2, 2.8, 5]]),
      ell('body', [0, 12.4, -5.2], [10, 5.6, 5.6]),
      // A breast like two sides of beef, and the belly under it.
      pair(ell('skin', [4.6, 8.4, 5.2], [4.7, 3.3, 3], { rot: [0.1, 0, -0.16] })), ell('skin', [0, -1.2, 4.6], [9.4, 6.4, 7.6]),
      ...ruff.map(pair),
      slab('frame', [0, 2.2, 10.9], [2.5, 2.5, 1.2], 0.3, { rot: [0, 0, PI / 4], hard: true }), slab('gem', [0, 2.2, 11.9], [1.55, 1.55, 0.9], 0.5, { rot: [0, 0, PI / 4], hard: true }), ...[[0, 3.5], [0, -3.5], [3.5, 0], [-3.5, 0]].map(([x, y]) => ell('frame', [x, 2.2 + y, 10.8 - abs(y) * 0.1], 0.8, { hard: true })),
    ],
    paint(q) {
      const { x, y, z } = q;
      if (q.tag === 'shag') return shagPaint(q);
      if (q.tag === 'frame') return gold(q, 0.06);
      if (q.tag === 'gem') return q.d > 0 ? 0 : abs(x) + abs(y - 2.2) < 0.9 ? HOT : abs(x) < 0.3 || abs(y - 2.2) < 0.3 ? LIT : toneAt(ICE, clamp01(0.4 + (y - 2.2) * 0.14 - x * 0.1)) | GLOW;
      const round = atan2(abs(x), z);
      let near = 9;
      for (const s of [1, -1]) near = min(near, abs(strapAt(s, x, y)));
      if (near < 1.35 && y > -5 && y < 15.6) {
        if (q.d > 0.8) return 0;
        const run = (x * 0.7 + y * 0.72 + 40) * 0.42;
        if (near < 0.62 && run % 1 < 0.3) return q.d > 0.72 ? 0 : gold({ ...q, d: 0 }, 0.1);
        return toneAt(LEATHER, clamp01(lit(q, 0.08) - (near > 1.05 ? 0.24 : 0) + (near > 0.8 && near < 1 ? 0.18 : 0)));
      }
      const edge = 7.4 - abs(y - 2) * 0.24 + (tuft(y / 1.7, x > 0 ? 3 : 8, 5).id - 0.5) * 1.8;
      if (z > 1.2 && abs(x) < edge && y < 11.4) {
        if (q.d > 0) return 0;
        // What a long life has left on him: three claws down his breast, a spear in his belly, and it closed over.
        const c = (x + y * 0.42 - 6) / 1.15;
        if (x > 0.8 && y > 5.2 && y < 10.6 && c > 0 && c < 3 && c % 1 < 0.28) return q.d > -0.42 ? 0 : 0xa8a0a4;
        if (abs(hypot((x + 4.4) / 1.5, (y - 0.6) / 1.1) - 1) < 0.24) return 0x9a94a0;
        if (hypot((x + 4.4) / 1.1, (y - 0.6) / 0.8) < 0.7) return q.d > -0.4 ? 0 : LIP[2];
        if (hypot(x, (y + 2.6) * 0.7) < 0.62) return q.d > -0.5 ? 0 : LIP[1];
        const fold = abs(y - 4.3 + x * x * 0.028) < 0.34 || abs(y + 4.8 - x * x * 0.03) < 0.3 ? -0.26 : 0;
        return toneAt(HIDE, lit(q, fold + (q.tag === 'skin' ? 0.1 : -0.02)));
      }
      const dim = clamp01(ramp01(6, -4, y) * 0.4 + ramp01(0.4, 1.2, round) * ramp01(2.4, 1.4, round) * 0.24 + (vnoise(y * 0.2, round * 1.6, x > 0 ? 3 : 8, 21) - 0.5) * 0.5);
      return coat(q, 26 - y, round * 10 + (x > 0 ? 0 : 60), { size: 3.9, wide: 1.7, dim });
    },
  });
};

/** The back of his throne: [from, along, how long, how thick, how it is turned, snapped]. */
const SPIRES = [
  [[0, 11, -9.4], [0.03, 1, -0.3], 25, 2.6, 0.2], [[4, 11, -9], [0.27, 1, -0.32], 21, 2.2, 0.5], [[-4.2, 11, -9], [-0.3, 1, -0.3], 19.5, 2.3, 0.1], [[7.4, 10.4, -8.2], [0.62, 1, -0.34], 17, 1.9, 0.7], [[-7.6, 10.2, -8.2], [-0.66, 1, -0.34], 18.4, 2, 0.4],
  [[9.6, 8, -7.8], [1, 0.72, -0.4], 12.6, 1.7, 0.2], [[-9.4, 7.6, -7.8], [-1, 0.62, -0.42], 14, 1.7, 0.9, 0.62], [[9.4, 4.6, -7.4], [1, 0.16, -0.62], 8.4, 1.4, 0.4], [[-9.2, 4.2, -7.4], [-1, 0.1, -0.66], 9, 1.45, 0.1],
  [[2, 10, -11.4], [0.16, 1, -0.78], 13.4, 1.6, 0.3], [[-2.4, 9, -11.4], [-0.24, 0.8, -0.9], 11.6, 1.6, 0.8], [[5.6, 7.6, -11], [0.5, 0.6, -1], 9.6, 1.5, 0.2], [[-5.6, 7, -11], [-0.56, 0.5, -1], 9, 1.4, 0.6], [[1, 4.6, -11.4], [0.1, 0.12, -1], 7.4, 1.6, 0.5], [[-6, 2.4, -9.4], [-0.6, -0.3, -1], 6, 1.2, 0.1], [[5.6, 2.2, -9.4], [0.5, -0.36, -1], 6.4, 1.3, 0.9],
];
const throne = () => carveForm({
  K: 2, box: [-24, 24, -3.4, 37, -24, -3.6], shell: 0, blend: 0.4, core: ICE[0],
  shapes: [
    ...[[[0, 8.4, -8.4], [9, 6.8, 3.8]], [[4.8, 4.8, -8], [5.4, 5, 3.2]], [[-5.2, 5.4, -8], [5.4, 5.4, 3.2]]].map(([c, r]) => ell('rime', c, r, { hard: true })),
    ...SPIRES.map(([p, d, len, r, roll, snap]) => crystal('ice', p, d, len, r, { roll, snap })),
    // What was left in him.
    ...sword([12.6, 21.4, -11.4], [-0.16, 0.5, -0.62], 14), ...sword([-9.4, 23.2, -11.8], [-0.3, -0.7, 0.36], 13, 0.8), path('shaft', [[8.6, 1, -8], [17.4, -1, -14.4]], 0.5, 0.46, { hard: true }), path('shaft', [[-3, 14, -10], [-5.4, 20.6, -19.4]], 0.42, 0.4, { hard: true }), pair(slab('fletch', [-5.1, 19.8, -18.3], [0.14, 1, 1.5], 0.1, { rot: [0.95, 0, 0.2], hard: true })),
  ].filter((s) => s.tag !== 'fletch'),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'blade') return steel(q, 0.16 + (vnoise(x, y, z, 4) > 0.7 ? -0.26 : 0));
    if (q.tag === 'hilt') return gold(q, -0.12);
    if (q.tag === 'wrap') return toneAt(LEATHER, (y * 1.5 + 40) % 1 < 0.4 ? 0.24 : 0.6);
    if (q.tag === 'shaft') return toneAt([0x2a1d12, 0x4b3621, 0x6d5133, 0x8c6c47], lit(q));
    if (q.tag === 'ice') return crystalC(q);
    // Old ice in blocks, snow lying along the top of it.
    if (q.ny > 0.62) return toneAt(SNOW, 0.72 + 0.3 * vnoise(x, y, z, 3));
    const [a, b] = [x * 0.34 + y * 0.12, y * 0.36 - x * 0.1];
    const block = vnoise(floor(a) * 3.7, floor(b) * 5.1, 1, 12);
    const seam = min(a - floor(a), b - floor(b)) < 0.1;
    return toneAt(ICE, clamp01(0.14 + block * 0.36 + q.ny * 0.24 + (seam ? 0.3 : 0)));
  },
});

const hips = () => {
  const skirt = [];
  for (let i = 0; i < 8; i++) {
    const a = 0.4 + (i / 7) * (PI - 0.7);
    skirt.push(pair(lockOf([sin(a) * 7.2, -2.4, cos(a) * 6], [sin(a) * 0.35, -1, cos(a) * 0.3], 4.2 + (i % 3) * 0.7, 1.6, [0, -0.5, 0])));
  }
  return carveForm({
    K, box: [-11.4, 11.4, -9.4, 5.4, -9.6, 10.4], shell: 0.95, blend: 2, core: SNOW[1],
    shapes: [
      loft('body', 'y', [[-6.6, 0, 0, 5.4, 4.4, 5], [-4, 0, 0, 7.8, 6, 6.4], [0, 0, 0.2, 9, 7.2, 7], [2.4, 0, 0.4, 9, 7.4, 6.8], [4.4, 0, 0.4, 8, 6.6, 6]]),
      ...skirt,
      { tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x / 9.4, (z - 0.3) / 7.6) - 1) * 8 - 0.75, abs(y + 0.7 - 0.012 * z * abs(z)) - 1.7) },
      { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x / 9.4, (z - 0.3) / 7.6) - 1) * 8 - 1.1, abs(abs(y + 0.7 - 0.012 * z * abs(z)) - 1.7) - 0.36) },
      // The buckle: the frostheart again, in gold.
      lathe('rim', [0, 0, 7.4], [[0, 3], [1.1, 2.9], [1.6, 2.3]], 'z'), slab('gem', [0, 0, 9], [1.05, 1.05, 0.7], 0.4, { rot: [0, 0, PI / 4], hard: true }),
      ...KING.helms.map(([x, y, z]) => hoop('rim', [x, y + 0.7, z + 0.4], 0.8, 0.3, 'z', { hard: true })),
    ],
    paint(q) {
      if (q.tag === 'shag') return shagPaint(q, -0.04);
      if (q.tag === 'rim') return gold(q, 0.02);
      if (q.tag === 'gem') return q.d > 0 ? 0 : abs(q.x) + abs(q.y) < 0.7 ? HOT : LIT;
      const round = atan2(q.x, q.z);
      if (q.tag === 'belt') {
        if (q.d > 0) return 0;
        const n = abs(((round * 3.4 + 40) % 1) - 0.5);
        return n < 0.09 ? gold(q, -0.06) : leather(q, 0.02 + (abs(q.y + 0.7) > 1 ? 0.14 : 0));
      }
      return coat(q, 20 - q.y, round * 8, { dim: 0.5, more: -0.05 });
    },
  });
};

/** Blue cloth with his mark on it in gold, and white fur at the hem: before him, and longer behind. */
const skirts = () => {
  const bell = loft('scale', 'y', [[-14, 0, 0.4, 11.6, 9.6, 9.4], [-6, 0, 0.3, 10.4, 8.6, 8.2], [1, 0, 0.2, 9.4, 7.6, 7.2]]);
  const hem = (x, back) => (back ? -13 : -11.4) + abs(x) * (back ? 0.36 : 0.62);
  const wide = (y, back) => (back ? 6.6 : 4.6) - 0.06 * y;
  return carveForm({
    K, box: [-9.6, 9.6, -14, 1.4, -10.8, 11], shell: 0, blend: 0.2, core: BLUE[1],
    shapes: [{ tag: 'scale', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z)) - 0.46, y - 0.8, hem(x, z < 0) - y, abs(x) - wide(y, z < 0), 3 - abs(z)) },
      ...[-1, 1].flatMap((s) => [-3.4, -1.7, 0, 1.7, 3.4].map((x) => horn('shag', [x, hem(x, s < 0) + 0.7, s * 9.2], [x * 0.05, -1, s * 0.08], 2.6, 0.95, [0, 0, 0])))],
    paint(q) {
      if (q.tag === 'shag') return shagPaint(q, 0.05);
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const back = z < 0;
      const [u, v] = [y - hem(x, back), wide(y, back) - abs(x)];
      if (min(u, v) < 0.85) return gold(q, min(u, v) < 0.3 ? -0.14 : 0.08);
      // A star of frost, and the folds.
      const [sx, sy] = [x, y - (back ? -7.6 : -5.4)];
      const far = hypot(sx, sy);
      const ray = abs((((atan2(sx, sy) / (PI / 3)) % 1) + 1.5) % 1 - 0.5) * (PI / 3) * far;
      const barb = abs(far - 1.75) < 0.3 && ray < 0.8;
      if (far < 2.9 && (ray < 0.3 || barb || far < 0.7)) return gold(q, 0.16);
      const fold = sin(x * 1.5 + sin(y * 0.3) * 0.6);
      return toneAt(BLUE, clamp01(lit(q, -0.06) + fold * 0.16 - ramp01(2, -1, y) * 0.16));
    },
  });
};

/* ------------------------------------------------------------ what he wears on his shoulders ------------------------------------------------------------ */

/** Blue scale in three laps over his right shoulder, gold along every edge, and ice standing in it. */
const padR = () => {
  const dome = (s) => ell('', [1.3, 0.4, 0], [6 * s, 6.4 * s, 6.6 * s]);
  const lap = [[1.24, 2.7], [1.12, -0.6], [1, -4]].map(([s, low]) => ({ low, s: dome(s) }));
  const edge = (l, x, z) => l.low + 0.9 * abs(((atan2(z, x - 1.3) * 2.1 + 40) % 1) - 0.5) * 2;
  return carveForm({
    K, box: [-6, 13.4, -5.4, 15.4, -8.8, 8.8], shell: 0, blend: 0.2, core: BLUE[1],
    shapes: [
      ...lap.map((l, i) => ({ tag: 'scale', i, hard: true, edge: (x, y, z) => y - edge(l, x, z), d: (x, y, z) => max(abs(l.s.d(x, y, z)) - 0.5, edge(l, x, z) - y, -3.8 - x, y - [12, 4.4, 1.2][i]) })),
      crystal('ice', [2, 5.4, 0.4], [0.24, 1, -0.06], 9, 1.55, { roll: 0.3 }), crystal('ice', [4.6, 4.2, -2.6], [0.8, 1, -0.4], 7.4, 1.35, { roll: 0.6 }), crystal('ice', [4.8, 3.8, 2.8], [0.86, 0.9, 0.4], 6, 1.2), crystal('ice', [-0.6, 5.4, -3], [-0.06, 1, -0.5], 6, 1.2, { roll: 0.4 }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'ice') return crystalC(q, 0.04);
      const e = q.shape.edge(q.x, q.y, q.z);
      if (e < 0.8) return gold(q, e < 0.3 ? -0.1 : 0.12);
      const a = atan2(q.z, q.x - 1.3) * 2.1 + 40;
      const f = abs((a % 1) - 0.5);
      return toneAt(BLUE, clamp01(lit(q, 0.02) + (f > 0.44 ? -0.3 : f < 0.1 ? 0.16 : 0) + (e < 1.3 ? -0.2 : 0)));
    },
  });
};
/** The skull of a wolf as big as a horse over his left. It is at -x. */
const padL = () => {
  const eye = [2.35, 5, 2.5];
  const u = (x) => x + 1.8;
  return carveForm({
    K, box: [-11.4, 7, -5.6, 13, -10, 13.4], shell: 0, blend: 0.9, core: BONE[1],
    shapes: [
      // Its hide is still on the back of it, and hangs down his arm.
      { tag: 'pelt', hard: true, d: (x, y, z) => { const s = ell('', [-1.4, 0.4, -0.4], [6.7, 6.9, 7]); return max(abs(s.d(x, y, z)) - 0.6, -4.4 + 1.5 * vnoise(atan2(z, x + 1.4) * 3, 0, 0, 4) - y, x - 3.4, y - 5.6); } },
      ell('bone', [-1.8, 5.6, -2.2], [3.7, 3, 4.4]), ell('bone', [-1.8, 5.2, 1.6], [3.5, 2.3, 2.6]), path('bone', [[-1.8, 5, 2.6], [-1.8, 3.9, 6.6], [-1.8, 3.5, 9.8]], 2.4, 1.5), path('bone', [[-1.8, 6.6, 1.4], [-1.8, 5.6, 6]], 0.9, 0.6), path('bone', [[-1.8, 8, -5], [-1.8, 8.4, -1]], 0.5, 0.9),
      ...[-1, 1].flatMap((s) => [
        path('bone', [[-1.8 + s * 3, 4.6, 3.8], [-1.8 + s * 4.6, 4, 0.6], [-1.8 + s * 3.8, 4.4, -2.6]], 0.75, 0.6), path('bone', [[-1.8 + s * 1.6, 6.6, 3], [-1.8 + s * 3.4, 6.2, 1.8]], 0.7, 0.55),
        path('tooth', [[-1.8 + s * 1.35, 2.9, 9.4], [-1.8 + s * 1.6, 0.6, 10], [-1.8 + s * 1.5, -1.3, 9.4]], 0.72, 0.14, { hard: true }), ...[7.4, 6, 4.6].map((z, i) => path('tooth', [[-1.8 + s * (1.75 + i * 0.2), 2.8, z], [-1.8 + s * (1.85 + i * 0.2), 1.3 + i * 0.1, z]], 0.55, 0.16, { hard: true })),
      ]),
      crystal('ice', [-4.6, 6.4, -4.4], [-0.6, 1, -0.4], 7, 1.3), crystal('ice', [-1.2, 7.4, -4.4], [0.1, 1, -0.5], 6.4, 1.2, { roll: 0.5 }),
    ],
    paint(q) {
      const { x, y, z } = q;
      if (q.tag === 'pelt') return fur(q, 24 - y, atan2(z, x + 1.4) * 6, { ramp: PELT, size: 2.6, wide: 1.3, lip: 0.6 });
      if (q.d > 0) return 0;
      if (q.tag === 'ice') return crystalC(q);
      if (q.tag === 'tooth') return tusk(q);
      const s = abs(u(x));
      if (hypot((s - eye[0]) / 1.35, (y - eye[1]) / 1.05, (z - eye[2]) / 1.35) < 1) return q.d > -0.7 ? 0 : 0x0a0d14;
      if (z > 9.6 && hypot((s - 0.5) / 0.55, (y - 4.1) / 0.75) < 1) return q.d > -0.6 ? 0 : 0x0a0d14;
      const crack = abs(x + 2.6 + sin(y * 1.3) * 0.3 + (z + 2) * 0.2) < 0.17 && z < 2 && y > 6;
      return toneAt(BONE, clamp01(lit(q, 0) - (crack ? 0.4 : 0) - ramp01(-3, -7, z) * 0.12));
    },
  });
};

/* ------------------------------------------------------------ the limbs: carved for his right side, and turned over for his left ------------------------------------------------------------ */

const arm = limb(
  [[-11, 0, 0, 3.2, 3.3, 3.4], [-7.2, 0, 0, 3.8, 4, 4.1], [-3, 0, 0, 4.7, 5, 5.1], [0.6, 0, 0, 5.2, 5.6, 5.6], [3.6, -0.3, 0, 4.4, 4.8, 4.8], [5.4, -0.6, 0, 2.4, 2.8, 2.8]],
  [-7.6, 9.4, -15.4, 6.8, -9.4, 7.4],
  fringe([[-0.4, 1.5, 5.6], [-1, 2.3, 5.2, 1], [-0.8, 0.7, 5.8], [-3, 1.1, 5.2], [-3.4, 0.2, 5.6], [-3.4, 1.9, 5], [-6, 0.6, 5, 1], [-6, 1.5, 4.6]], 3.7),
  { k: K, size: 3.6, wide: 1.6, dim: (q) => 0.14 + ramp01(-2, -10, q.y) * 0.2 },
);
/** Bound in gold and grown over with ice from the wrist to the elbow. */
const fore = () => carveForm({
  K, box: [-6.4, 12, -14, 4.4, -11.4, 6.4], shell: 0.95, blend: 1.4, core: SNOW[1],
  shapes: [
    loft('body', 'y', [[-10.4, 0, 0, 2.7, 2.7, 2.7], [-8, 0, 0, 3.4, 3.4, 3.4], [-4.4, 0, 0, 4.2, 4.1, 4.4], [-1, 0, 0, 4, 4, 4.4], [2, 0, 0, 3.1, 3.1, 3.5]]),
    ...fringe([[1, 0.5, 5.2], [0.6, 1.5, 5], [0.8, 2.3, 4.6], [0.4, 0, 5.4], [-0.2, 1, 5.4, 1]], 3.1),
    lathe('cuff', [0, -4.6, 0], [[0, 4.9], [2.2, 4.75], [5.2, 4]], 'y', { wall: 0.9 }), ...[[-4.7, 4.95], [-9.8, 4.05]].map(([y, r]) => hoop('rim', [0, y, 0], r, 0.5, 'y', { h: 1.25, hard: true })), hoop('rim', [0, -7.2, 0], 4.55, 0.34, 'y', { h: 1.2, hard: true }),
    crystal('ice', [2.6, -6.6, -2.6], [0.8, 0.7, -0.8], 7.6, 1.3, { roll: 0.2 }), crystal('ice', [3.4, -7.6, 0.6], [1, 0.62, 0.1], 6.4, 1.2, { roll: 0.5 }), crystal('ice', [0, -7, -3.4], [0.05, 0.62, -1], 7, 1.25), crystal('ice', [2.4, -8.6, 2.4], [0.7, 0.34, 0.8], 4, 0.95),
  ],
  paint(q) {
    if (q.tag === 'shag') return shagPaint(q);
    if (q.tag === 'ice') return crystalC(q);
    if (q.tag === 'rim') return gold(q, 0.04);
    if (q.tag === 'cuff') {
      if (q.d > 0) return 0;
      const a = atan2(q.x, q.z) * 1.9 + 40;
      const f = abs((a % 1) - 0.5);
      return f < 0.08 && abs(q.y + 6) < 0.8 ? gold(q, 0.1) : toneAt(BLUE, clamp01(lit(q, 0) + (f > 0.44 ? -0.3 : 0.08)));
    }
    return coat(q, 24 - q.y, atan2(q.x, q.z) * 5, { size: 3.2, wide: 1.4, dim: 0.24 });
  },
});
/** Shut round the haft, which goes through it from back to front. */
const fist = () => carveForm({
  K, box: [-4.6, 4.8, -4.2, 4.4, -5, 5.2], shell: 0.5, blend: 0.8, core: HIDE[1],
  shapes: [
    path('skin', [[0.4, 3.6, 0], [0.9, 1, 0]], 2.4, 2.4), slab('skin', [1.9, -0.1, 0], [1.5, 2.6, 3.2], 1.1, { hard: false }), ...[-2.4, -0.8, 0.8, 2.4].map((z) => ell('knuckle', [2.7, -1.6, z], [1.1, 1.1, 0.95])),
    ...[-2.45, -0.82, 0.82, 2.45].flatMap((z, i) => [path('finger', [[2.5, -1.9, z], [0.4, -2.7, z], [-1.6, -1.7, z], [-1.7, 0, z]], 1.02, 0.84, { hard: true }), path('claw', [[-1.8, 0, z], [-2.1, 1.3, z + 0.1], [-1.5, 2.5 - (i % 2) * 0.3, z + 0.2]], 0.62, 0.16, { hard: true })]),
    path('finger', [[1.6, 2, 2.6], [-0.6, 2, 3], [-2.2, 1.1, 2.4]], 1.15, 0.9, { hard: true }), path('claw', [[-2.2, 1.1, 2.3], [-3.2, 0.2, 1.6], [-3.4, -1, 0.8]], 0.66, 0.16, { hard: true }),
    ...fringe([[3.2, 1.5, 3.2], [3, 0.8, 3.2], [3, 2.3, 3]], 1.9),
  ],
  paint(q) {
    if (q.tag === 'claw') return clawPaint(q);
    if (q.tag === 'shag') return shagPaint(q, -0.08);
    if (q.y > 1.8 && q.x > 0) return coat(q, 24 - q.y, q.z * 1.2, { size: 2, wide: 1, lip: 0.4, dim: 0.5 });
    return rough(q, q.tag === 'knuckle' ? 0.18 : 0.02);
  },
});
/** His other hand, the palm in and the thumb before; the left one. */
const hand = () => carveForm({
  K, box: [-4, 4.8, -6.6, 3, -4.6, 6], shell: 0.5, blend: 1.1, core: HIDE[1],
  shapes: [
    path('skin', [[0, 2, 0], [0, -1, 0]], 2.4, 2.6), ell('skin', [0, -2.6, 0.1], [1.9, 2.3, 3.4]), ...[-2.4, -0.8, 0.8, 2.4].map((z) => ell('skin', [-0.4, -4.1, z + 0.2], [1.35, 1.1, 1.1])),
    path('skin', [[0.4, -0.8, 2.4], [0.9, -2.6, 4], [1.5, -4.2, 4.2]], 1.2, 0.95), path('claw', [[1.6, -4.2, 4.2], [2.2, -5.2, 4], [3, -5.8, 3.4]], 0.7, 0.16, { hard: true }), ...fringe([[2, 1.5, 3.2], [1.8, 0.6, 3.2], [1.8, 2.5, 3], [1.8, -1.5, 3.2], [1.8, -2.5, 3]], 2),
  ],
  paint(q) {
    if (q.tag === 'claw') return clawPaint(q);
    if (q.tag === 'shag') return shagPaint(q, -0.08);
    if (q.y > -1.6 - (tuft(q.z, 1, 3).id - 0.5) && q.x < 0.4) return coat(q, 24 - q.y, q.z * 1.2, { size: 2, wide: 1, lip: 0.4, dim: 0.5 });
    return rough(q, q.x > 0.8 ? 0.14 : 0);
  },
});
const fingers = () => carveForm({
  K, box: [-1.9, 5.4, -8, 1.3, -4.4, 4.6], shell: 0, blend: 0.5, core: HIDE[1],
  shapes: [-2.4, -0.8, 0.8, 2.4].flatMap((z, i) => {
    const l = [3, 3.5, 3.4, 2.8][i];
    const s = z * 1.1;
    return [path('skin', [[-0.4, 0, z], [-0.5, -l * 0.55, s], [0.2, -l, s]], 1.05, 0.86), path('claw', [[0.1, -l + 0.2, s], [0.6, -l - 1.6, s * 1.03], [1.7, -l - 2.9, s * 1.04], [2.9, -l - 3.4, s * 1.04]], 0.78, 0.16, { hard: true })];
  }),
  paint: (q) => (q.tag === 'claw' ? clawPaint(q) : rough(q, q.nx < -0.3 && (q.y * 1 + 9) % 1 < 0.3 ? -0.16 : 0.02)),
});

const thigh = limb(
  [[-8.4, 0, 0.2, 3.3, 3.5, 3.4], [-5, 0, 0.3, 4.3, 4.6, 4.5], [0, 0, 0.2, 4.9, 5.4, 5.6], [3, 0, 0, 3.9, 4.4, 4.6], [4.8, 0, 0, 2, 2.4, 2.6]],
  [-7, 8, -12.4, 5.8, -9, 7.4],
  fringe([[-2.6, 0.4, 5], [-2.8, 1.5, 4.8], [-5, 0.9, 4.8], [-4.8, 2.2, 4.4], [-2.6, 2.6, 4.6]], 3.4),
  { k: K, dim: () => 0.34 },
);
const shin = limb(
  [[-7.4, 0, 0, 2.6, 2.6, 2.7], [-4.6, 0, 0, 3.3, 3.2, 3.6], [-1.2, 0, 0, 3.6, 3.6, 4], [1.8, 0, 0, 3.2, 3.5, 3.3], [3.2, 0, 0, 2, 2.3, 2.1]],
  [-6.4, 7, -10.4, 4.2, -8, 6],
  [...fringe([[-0.6, 0.3, 4.6], [-1, 1.4, 4.4, 1], [-3, 0.8, 4], [-2.6, 2.2, 4, 1], [-3.2, 1.7, 3.8], [-3.4, 0, 4]], 2.8), lockOf([0.4, -2.8, 2.2], [0.1, -1, 0.4], 3.6, 1.4, [0, -0.2, 0]), lockOf([-1.4, -3, 2], [-0.1, -1, 0.4], 3.2, 1.2, [0, -0.2, 0])],
  { k: K, dim: () => 0.44, bare: (q) => q.nz > 0.55 && hypot(q.x / 2.1, (q.y - 0.9) / 1.8) < 1 },
);
const foot = () => {
  const y0 = -KING.sole;
  const toe = [-2.8, -1.2, 0.4, 1.9, 3.1];
  const z = (i) => 5 - i * 0.4 - (i > 3 ? 0.5 : 0);
  return carveForm({
    K, box: [-5.4, 5.8, y0, 3.6, -5.6, 9.8], shell: 0.5, blend: 1.1, core: HIDE[1],
    shapes: [
      path('skin', [[0, 1.8, 0], [0, -0.8, 0.2]], 2.5, 2.8), ell('skin', [0, y0 + 1.7, -1.3], [2.6, 1.9, 2.8]), ell('skin', [0.1, y0 + 1.8, 2.5], [3.5, 1.85, 3.5]),
      ...toe.map((x, i) => ell('toe', [x, y0 + 1.2, z(i)], [i ? 0.92 : 1.2, 1.2, 1.7])), ...toe.map((x, i) => path('claw', [[x, y0 + 1.4, z(i) + 1], [x * 1.05, y0 + 1.3, z(i) + 2.3], [x * 1.08, y0 + 0.35, z(i) + 3.4]], 0.64, 0.16, { hard: true })),
      ...[[2.2, 0.2, 0.6], [-2.2, 0.2, 0.6], [0.8, 0.5, 2.2], [-0.9, 0.5, 2.1], [0, 0.2, -2.1], [1.9, 0, -1.3], [-1.8, 0, -1.3]].map(([x, y, zz]) => lockOf([x, y + 1, zz], [x * 0.3, -1, zz * 0.4], 3.2, 1.4, [0, 0, 0])),
    ],
    paint(q) {
      if (q.y < y0) return 0;
      if (q.tag === 'claw') return clawPaint(q);
      if (q.tag === 'shag') return shagPaint(q, -0.08);
      if (q.y > y0 + 2.2 && q.z < 4.2 - tuft(q.x, 2, 4).id) return coat(q, 20 + q.z, q.x * 1.2, { size: 2, wide: 1, lip: 0.4, dim: 0.5 });
      if (q.tag === 'toe' && q.crease > 0.8 && q.z > 3.2) return flat(q, LIP, -0.1);
      return rough(q, q.tag === 'toe' ? 0.1 : 0);
    },
  });
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */


const head = () => {
  const mane = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = i / 6;
      mane.push(lockOf([s * (4.6 + a * 0.6), 3.8 - a * 4.4, 2 - a * 0.9], [s * (0.8 - a * 0.4), -0.7 - a * 0.6, -0.3], 4.8 + (i % 2) * 1.3, 1.45, [0, -1, 0], i === 4));
      mane.push(lockOf([s * 4.4, 5.2 - a * 5.6, -1.8 - a * 0.4], [s * 0.8, -0.7, -0.6], 5.2 + (i % 2), 1.5, [0, -1, 0]));
    }
    // His brows, long as whiskers, swept up at the ends; and his moustache, down past his tusks.
    for (let i = 0; i < 3; i++) mane.push(lockOf([s * (1.6 + i * 1.15), 6.1 + i * 0.12, 6.5 - i * 0.9], [s * 1, 0.4 + i * 0.12, 0.2 - i * 0.3], 3.1 + i * 0.5, 0.72, [0, 0.6, -0.4]));
    for (let i = 0; i < 3; i++) mane.push(lockOf([s * (1.5 + i * 0.75), 1.5 + i * 0.2, 8.2 - i * 0.9], [s * (0.55 + i * 0.1), -1, 0.3], 4.6 - i * 0.3, 0.86, [s * 0.5, 0, 0]));
  }
  for (let i = 0; i < 5; i++) mane.push(lockOf([(i - 2) * 2, 4.6 - abs(i - 2) * 0.3, -4.6], [(i - 2) * 0.2, -0.7, -0.9], 5.6, 1.6, [0, -1.2, 0]));
  return carveForm({
    K: 2.6, box: [-11.4, 11.4, -8.4, 11, -11, 11.4], shell: 0.6, blend: 1.1, core: SNOW[1],
    shapes: [
      ell('hair', [0, 4.4, -0.6], [5.2, 5, 5.2]), ell('hair', [0, 1.4, -1.6], [5, 4, 4]),
      loft('skin', 'z', [[0.4, 0, 1.8, 4.4, 2.8, 2.5], [3.4, 0, 1.7, 4.2, 2.8, 2], [6, 0, 1.4, 3.6, 2.4, 1.6], [7.9, 0, 1.2, 2.9, 1.7, 1.3], [8.8, 0, 1.1, 2.1, 1.1, 1]]),
      pair(ell('skin', [3.7, 2.1, 4.5], [1.7, 1.35, 2], { rot: [0, 0.3, -0.3] })), pair(ell('eye', [2.35, 3.7, 6.55], [1.35, 0.6, 0.9], { rot: [0, 0.35, 0.5], hard: true })), pair(path('brow', [[0.2, 4.1, 7.5], [2.3, 5.2, 7.1], [4.7, 6.2, 5]], 0.95, 0.9)), path('skin', [[0, 4.2, 6.4], [0, 2.8, 8.2]], 1, 1.2), ell('nose', [0, 2.5, 8.6], [1.5, 0.85, 0.9]), pair(ell('nose', [1.05, 2.2, 8.4], [0.8, 0.7, 0.85])),
      ...mane,
      ...[-1, 1].flatMap((s) => [path('tooth', [[s * 2.1, 0.5, 7.4], [s * 2.3, -1.2, 7.8], [s * 2.2, -2.4, 7.6]], 0.68, 0.16, { hard: true }), ...[[0.4, 8.5, 1], [1.15, 8.2, 1.1], [2.8, 6, 1.2], [3, 4.6, 1]].map(([x, z, l]) => path('tooth', [[s * x, 0.3, z], [s * x, 0.3 - l, z + 0.1]], 0.4, 0.18, { hard: true }))]),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z } = q;
      if (q.tag === 'tooth') return tusk(q);
      if (q.tag === 'shag') return shagPaint(q, 0.05);
      if (q.tag === 'nose') return q.d > 0.02 ? 0 : z > 8.5 && hypot((x - 0.95) / 0.45, (y - 2.15) / 0.4) < 1 ? 0x030509 : flat(q, LIP, y > 2.8 ? 0.3 : 0.14);
      if (z > 2.4 && y < 0.3 && q.ny < -0.4) return q.d > 0 ? 0 : x > 2.6 || z > 7.9 ? GUM[1] : toneAt(GUM, z * 1.1 % 1 < 0.4 ? 0.7 : 0.4);
      if (q.tag === 'eye') return q.d > 0 ? 0 : hypot(x - 2.1, (y - 3.6) * 1.3) < 0.42 ? HOT : 0x35b4ff | GLOW;
      if (hypot((x - 2.35) / 1.6, (y - 3.75) / 1.02) < 1 && z > 4.6) return flat(q, LIP, -0.1);
      // The cut that nearly had his right eye.
      if (q.x > 1 && z > 3 && abs(q.x - 3.1 + (y - 3.6) * 0.3) < 0.24 && y > 0.8 && y < 6.6) return q.d > -0.3 ? 0 : 0xb0a4a8;
      if (q.tag === 'brow') return flat(q, HIDE, 0.14 + (q.ny > 0.4 ? 0.2 : 0));
      if (q.tag === 'skin' || (z > 4.4 && x < 4.2 && y < 4.6)) {
        if (y < 0.8) return flat(q, LIP, 0.12);
        const crease = z > 5.4 && z < 8.4 && y > 1.8 && (z * 0.7 + x * 0.5) % 1 < 0.3 ? -0.24 : 0;
        const cheek = z < 5.4 && y < 3.6 && (y * 0.8 - x * 0.6 + 9) % 1 < 0.26 ? -0.16 : 0;
        return flat(q, HIDE, 0.32 + crease + cheek);
      }
      return coat(q, (z > 1 ? 15 - z + (7 - y) * 0.2 : 14 - z) + (y < 3 ? (3 - y) * 0.6 : 0), atan2(q.x, y - 1) * 5, { size: 2.6, wide: 1.2, lip: 0.5, dim: 0.1 });
    },
  });
};

const jaw = () => {
  const beard = [];
  for (let i = 0; i < 6; i++) beard.push(pair(lockOf([1 + i * 0.66, -2 + i * 0.24, 6 - i * 1.3], [0.16 + i * 0.12, -1, 0.3 - i * 0.12], 4.4 - i * 0.2 + (i % 2) * 0.8, 1.25, [0, -0.5, -0.5], i % 2 === 1)));
  for (let i = 0; i < 3; i++) beard.push(pair(lockOf([1.1 + i * 0.9, -2.4, 3.4 - i], [0.12, -1, -0.1], 5.4 - i * 0.5, 1.3, [0, 0, -0.5])));
  return carveForm({
    K: 2.6, box: [-6.4, 6.4, -11.4, 6.4, -3, 9.4], shell: 0.3, blend: 0.9, core: HIDE[1],
    shapes: [
      loft('skin', 'z', [[-2.2, 0, -1.1, 3.9, 1.1, 1.8], [1.6, 0, -1, 3.8, 1.1, 1.8], [4.2, 0, -0.85, 3.3, 1, 1.6], [6.4, 0, -0.7, 2.4, 0.9, 1.3]]), path('tongue', [[0, -0.1, 0], [0, 0.35, 3], [0, 0, 5.4]], 1.4, 1, { flat: 1.3 }),
      // His tusks, gold round both; the left one broken off and capped.
      path('tooth', [[2.8, -0.6, 5], [4.5, 0.2, 5.9], [5.4, 1.9, 6.1], [5.3, 4, 5.5]], 1.02, 0.18, { hard: true }), path('tooth', [[-2.8, -0.6, 5], [-4.4, 0.2, 5.8], [-5, 1.2, 6]], 1.02, 0.84, { hard: true }), ell('band', [-5.1, 1.5, 6], [1, 0.72, 1], { hard: true }), hoop('band', [5.05, 0.9, 6], 0.84, 0.32, 'y', { h: 1.5, hard: true }),
      ...[[0.45, 6.5, 1], [1.3, 6.1, 1], [3.2, 3.2, 1.1], [3.3, 1.8, 0.9]].map(([x, z, l]) => pair(path('tooth', [[x, -0.2, z], [x, -0.1 + l, z]], 0.42, 0.18, { hard: true }))), ...beard,
    ],
    paint(q) {
      const x = abs(q.x);
      if (q.tag === 'tooth') return tusk(q);
      if (q.tag === 'band') return gold(q, 0.12);
      if (q.tag === 'tongue') return q.d > 0 ? 0 : x < 0.2 ? TONGUE[0] : flat(q, TONGUE, 0.1);
      if (q.tag === 'shag') return shagPaint(q, 0.03);
      if (q.ny > 0.5 && q.y > -1.1) return q.d > 0 ? 0 : x > 2.1 ? GUM[2] : GUM[1];
      return flat(q, q.y > -1.3 ? LIP : HIDE, 0.1);
    },
  });
};
/** Three braids off his chin, gold round them and frozen at the ends. */
const beard = () => {
  const braid = (x0, z0, len, r) => {
    const out = [];
    const n = Math.round(len / (r * 1.15));
    for (let i = 0; i < n; i++) {
      const [a, y] = [i % 2 ? 1 : -1, -(i + 0.4) * r * 1.15];
      const s = 1 - 0.3 * (i / n);
      out.push(Object.assign(ell('braid', [x0 + a * r * 0.42 * s, y, z0], [r * 0.86 * s, r * 0.98 * s, r * 0.9 * s], { rot: [0, 0, a * 0.55], hard: true }), { mid: x0 }));
    }
    const end = -n * r * 1.15;
    out.push(hoop('band', [x0, end * 0.46, z0], r * 0.98, 0.34, 'y', { h: 2, hard: true }), hoop('band', [x0, end, z0], r * 0.74, 0.36, 'y', { h: 2.2, hard: true }), lockOf([x0, end - 0.2, z0], [0, -1, 0], x0 ? r * 3.2 : 1.8, r * 0.8, [0, 0, 0], true));
    return out;
  };
  return carveForm({
    K: 2.6, box: [-5.4, 5.4, -18, 1, -2.4, 2.4], shell: 0, blend: 0.2, core: SNOW[1],
    shapes: [...braid(0, 0.5, 4.6, 1.45), ...braid(3.4, -0.6, 8.4, 1.2), ...braid(-3.4, -0.6, 8.4, 1.2)],
    paint(q) {
      if (q.tag === 'shag') return shagPaint(q, 0.04);
      if (q.tag === 'band') return gold(q, 0.1);
      return q.d > 0 ? 0 : toneAt(SNOW, clamp01(0.62 + q.ny * 0.24 + q.nz * 0.1 - q.crease * 0.42 + (abs((((q.x - q.shape.mid) * 0.8 + q.y * 1.5 + 60) % 1) - 0.5) < 0.16 ? -0.2 : 0)));
    },
  });
};

/** A band of gold, and the ice that has grown up out of it: the front one the tallest, a light in the heart of each. */
const crown = () => {
  const spikes = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    const len = [13.4, 6.4, 9.6, 5.4, 8, 5, 7.4, 5.2, 8.8, 5.8, 10][i];
    spikes.push(crystal('ice', [sin(a) * 4.9, 0.9, cos(a) * 5], [sin(a) * 0.26, 1, cos(a) * 0.24], len, len > 7 ? 1.35 : 1.05, { roll: a }));
  }
  return carveForm({
    K: 2.6, box: [-9.4, 9.4, -2, 16, -9.4, 9.6], shell: 0, blend: 0.2, core: ICE[0],
    shapes: [
      lathe('band', [0, 1.5, 0], [[0, 5.75], [2.9, 5.5]], 'y', { wall: 1.1 }), hoop('rim', [0, 1.5, 0], 5.55, 0.46, 'y', { hard: true }), hoop('rim', [0, -1.3, 0], 5.35, 0.46, 'y', { hard: true }), ...spikes,
      slab('rim', [0, 0.4, 5.9], [1.75, 1.75, 0.7], 0.25, { rot: [0, 0, PI / 4], hard: true }), slab('gem', [0, 0.4, 6.4], [1.1, 1.1, 0.7], 0.35, { rot: [0, 0, PI / 4], hard: true }), ...[1.05, 2.1, -1.05, -2.1, PI].map((a) => ell('gem', [sin(a) * 5.7, 0.1, cos(a) * 5.7], 0.7, { hard: true })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'rim') return gold(q, 0.1);
      if (q.tag === 'band') return toneAt(BLUE, clamp01(lit(q, -0.12)));
      if (q.tag === 'gem') return abs(q.x) + abs(q.y - 0.4) < 0.7 && q.z > 0 ? HOT : LIT;
      return crystalC(q, 0.08, 1);
    },
  });
};

/* ------------------------------------------------------------ at his belt, and in his fist ------------------------------------------------------------ */

/** What is left of two who came for the crown: a knight's bucket of a helm, and a horned one. Each hangs by a chain. */
const helm = (horned) => () => carveForm({
  K, box: [-5, 5, -7.6, 1, -3.4, 3.8], shell: 0, blend: 0.3, core: STEEL[1],
  shapes: [
    path('chain', [[0, 0.4, 0], [0, -1.6, 0]], 0.36, 0.36, { hard: true }),
    ...(horned
      ? [ell('steel', [0, -4, 0], [2.5, 2.7, 2.8], { hard: true }), less(slab('cut', [0, -7, 0], [4, 1.6, 4], 0.1)), hoop('gold', [0, -4.7, 0], 2.62, 0.36, 'y', { h: 1.4 }), path('gold', [[0, -4.6, 2.8], [0, -5.9, 3]], 0.45, 0.34, { hard: true }), pair(path('horn', [[2.2, -3.6, 0], [3.7, -3.2, 0], [4.2, -1.4, 0.2]], 0.72, 0.16, { hard: true }))]
      : [lathe('steel', [0, -1.6, 0], [[0, 1.9], [0.9, 2.5], [5.2, 2.4]], 'y'), hoop('gold', [0, -3.8, 0], 2.55, 0.3, 'y', { h: 1.3 }), path('gold', [[0, -2.2, 2.4], [0, -6.6, 2.6]], 0.34, 0.34, { hard: true })]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'gold') return gold(q, -0.12);
    if (q.tag === 'horn') return tusk(q);
    if (!horned && q.z > 1 && abs(q.y + 3.4) < 0.34 && abs(q.x) < 1.9 && abs(q.x) > 0.3) return 0x05070b;
    if (!horned && q.z > 1 && q.y < -4.6 && hypot((abs(q.x) * 1.3) % 1 - 0.5, ((q.y + 20) * 1.2) % 1 - 0.5) < 0.24 && abs(q.x) > 0.5) return 0x05070b;
    return steel(q, vnoise(q.x, q.y, q.z, 8) > 0.66 ? -0.24 : 0.04);
  },
});

/** His axe: the voxels a hunter's is made of, stood up along y with its two edges fore and aft, about where he holds it. */
const axe = () => {
  const { M, ox, oy, oz } = buildWeaponVoxels('yetikingaxe');
  const out = new VoxelModel(M.sy, M.sz, M.sx);
  for (let z = 0; z < M.sz; z++) for (let y = 0; y < M.sy; y++) for (let x = 0; x < M.sx; x++) {
    const c = M.data[x + M.sx * (y + M.sy * z)];
    if (c) out.data[y + out.sx * (z + out.sy * x)] = c;
  }
  return { M: out, res: 1 / KING.axe, ox: oy, oy: oz + KING.hold, oz: ox };
};

/** A piece `k` times the size it was carved. */
const big = (k, fn) => () => { const f = fn(); return { ...f, res: f.res / k }; };

let form = null;
export function yetiKingForm() {
  const both = (id, fn) => [`${id}R`, fn, { twin: `${id}L` }];
  return (form ||= joinForms([], KING_U, [
    ['hips', hips], ['chest', chest], ['throne', throne], ...Object.entries({ head, jaw, beard, crown }).map(([id, fn]) => [id, big(HEAD, fn)]), ['skirts', skirts], ['padR', padR], ['padL', padL], ['helmR', helm(false)], ['helmL', helm(true)],
    both('arm', arm), both('fore', fore), ['handR', fist], ['handL', hand], ['fingerL', fingers], both('thigh', thigh), both('shin', shin), both('foot', foot), ['axe', axe],
  ]));
}
