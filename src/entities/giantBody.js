import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { VoxelModel, hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, clamp01, ell, path, plates, ramp01, toneAt } from './giantForm.js';

/**
 * The bodies of the giants and the cinderkin, set on the swordsman's skeleton (src/entities/pirates.js): the elbow is
 * 13 units below the shoulder and the hand 13.5 below that; the knee is 21 below the hip and the sole 22 below that.
 * Those lengths never change, so every pose made for the swordsman still fits.
 *
 * A build:
 *   W, D        half the breadth and depth of the chest          belly   how much gut hangs over the belt (0 none)
 *   arm, leg    how thick the limbs are                          neck    how thick the neck is
 *   shoulderX, legX   where the shoulders and hips sit           K       voxels carved per unit
 */

/* ------------------------------------------------------------ muscle ------------------------------------------------------------ */

export function torsoForm(B) {
  const { W, D, belly, neck, shoulderX: X } = B;
  const out = [
    ell('hip', [0, 0.5, -0.2], [W * 0.74, 6, D * 0.86]),
    ell('waist', [0, 8, -0.4], [W * 0.75, 8.4, D * 0.82]),
    ell('rib', [0, 15.6, -0.6], [W * 0.9, 9.4, D * 0.92]),
    path('neck', [[0, 21, -1], [0, 29.4, 0.9]], neck * 1.12, neck * 0.94),
    ...both((k) => [
      ell('pec', [k * W * 0.4, 18.4, D * 0.5], [W * 0.45, 4.8, D * 0.54], { rot: [0, 0, k * 0.2] }),
      path('trap', [[k * 2, 27.6, -1.2], [k * X * 0.44, 25, -1.4], [k * (X - 4.6), 22, -0.8]], neck * 0.7, 3.2),
      ell('lat', [k * W * 0.7, 13.6, -1.6], [W * 0.31, 8, D * 0.62]),
      ell('blade', [k * W * 0.42, 18.6, -D * 0.64], [W * 0.36, 5.6, D * 0.34], { rot: [0, 0, k * 0.24] }),
      path('spine', [[k * 2.4, 3, -D * 0.62], [k * 2.7, 13, -D * 0.8], [k * 2, 22, -D * 0.68]], 2.2, 1.6),
      ell('front', [k * (X - 3.4), 20.4, 1], [4.4, 4.2, 5]),
      ell('flank', [k * W * 0.6, 7.4, 0.8], [W * 0.2, 5.2, D * 0.6]),
    ]),
  ];
  if (belly > 0.6) out.push(ell('gut', [0, 7.8, D * 0.3], [W * 0.72, 7.4 * belly, D * (0.7 + 0.16 * belly)]));
  else for (let r = 0; r < 4; r++) out.push(...both((k) => ell('abs', [k * W * 0.17, 13.2 - r * 3, D * (0.74 - r * 0.03) + belly * 1.6], [W * 0.17, 1.75, 1.7])));
  return out;
}

/** The upper arm of side `k` (-1 left, 1 right), from the shoulder to the elbow. */
export function upperArmForm(B, k) {
  const a = B.arm;
  return [
    path('arm', [[0, 0, 0], [0, -13.2, 0]], a * 0.72, a * 0.6),
    ell('delt', [k * a * 0.1, -0.7, 0], [a * 1.04, a * 1.34, a * 1.1]),
    ell('delt2', [k * a * 0.34, -3, 0.2], [a * 0.72, a * 1.02, a * 0.86]),
    ell('bicep', [-k * a * 0.08, -7.2, a * 0.36], [a * 0.74, 5.2, a * 0.66]),
    ell('tricep', [k * a * 0.14, -6.8, -a * 0.36], [a * 0.78, 5.8, a * 0.66]),
    ell('elbow', [0, -13.2, -a * 0.14], [a * 0.64, a * 0.6, a * 0.66]),
  ];
}

/** A fist: the right closed on a haft that runs through it front to back, the left on nothing. */
export function fistForm(a, k) {
  const u = a / 4.9;
  const at = (x, y, z) => [k * x * u, -13.5 + y * u, z * u];
  const out = [ell('hand', at(1, 1.9, 0), [3.1 * u, 2.5 * u, 3.9 * u])];
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 2.05;
    out.push(path('finger', [at(2.6, 1.4, z), at(3.6, -0.7, z), at(2.1, -2.9, z), at(-1.3, -2.8, z), at(-2.6, -0.9, z)], 1.24 * u, 1.02 * u));
  }
  if (k < 0) out.push(ell('hand', at(0.4, -0.7, 0), [2.6 * u, 2 * u, 3.8 * u]));
  out.push(path('thumb', [at(-0.8, 2.4, 2.4), at(-3, 1.2, 3.4), at(-3.1, -1.4, 2.6)], 1.3 * u, 1.02 * u));
  return out;
}

/** An open hand curled over something round: a ball `R` across its middle, `drop` units under the wrist's end. */
export function graspForm(a, k, R, drop) {
  const u = a / 4.9;
  const c = [0, -13.5 - drop, 0.5];
  const out = [ell('hand', [0, -11.6, 0.2], [3.3 * u, 2 * u, 3.4 * u])];
  const finger = (tag, az, reach, r) => {
    const pts = [];
    for (const th of [0.42, 0.85, 1.3, reach]) pts.push([c[0] + Math.sin(th) * Math.cos(az) * (R + r * 0.7), c[1] + Math.cos(th) * (R + r * 0.7), c[2] + Math.sin(th) * Math.sin(az) * (R + r * 0.7)]);
    out.push(path(tag, [[0, -11.6, 0.2], ...pts], r * 1.1, r * 0.82));
  };
  const face = k > 0 ? 0 : Math.PI;
  for (const d of [-0.86, -0.28, 0.3, 0.88]) finger('finger', face + d, 1.76, 1.16 * u);
  finger('thumb', face + Math.PI - k * 0.5, 1.5, 1.24 * u);
  return out;
}

export function foreArmForm(B, k, hand = fistForm(B.arm, k)) {
  const a = B.arm;
  return [
    path('arm', [[0, 0.4, 0], [0, -11.2, 0]], a * 0.66, a * 0.5),
    ell('brach', [k * a * 0.24, -3.8, a * 0.14], [a * 0.66, 5, a * 0.74]),
    ell('flex', [-k * a * 0.26, -4.2, -a * 0.08], [a * 0.6, 4.8, a * 0.7]),
    ...hand,
  ];
}

export function thighForm(B, k) {
  const l = B.leg;
  return [
    path('leg', [[0, 0, 0], [0, -21, 0]], l * 0.9, l * 0.66),
    ell('quad', [k * l * 0.22, -8.6, l * 0.24], [l * 0.76, 9.6, l * 0.8]),
    ell('quad2', [-k * l * 0.26, -12, l * 0.28], [l * 0.6, 7, l * 0.68]),
    ell('ham', [0, -10, -l * 0.36], [l * 0.8, 9, l * 0.62]),
  ];
}

/** The leg below the knee and a bare foot, toes and all. */
export function shinForm(B, k) {
  const l = B.leg;
  const f = l / 6;
  const out = [
    path('leg', [[0, 0, 0], [0, -18.4, 0]], l * 0.64, l * 0.48),
    ell('knee', [0, 0.1, l * 0.44], [l * 0.52, 2.8, l * 0.36]),
    ell('calf', [k * l * 0.06, -6.6, -l * 0.26], [l * 0.7, 6.4, l * 0.7]),
    ell('foot', [0, -19.2, l * 0.42], [l * 0.7, 3.3, l * 1.12]),
    ell('heel', [0, -20, -l * 0.34], [l * 0.56, 2.6, l * 0.5]),
  ];
  for (let i = 0; i < 4; i++) {
    const big = i === 0 ? 1.28 : 1 - i * 0.06;
    out.push(ell('toe', [-k * (3.1 - i * 2.05) * f, -20.6, l * 0.44 + (6.6 - i * 0.55) * f], [1.12 * f * big, 1.3 * f * big, 1.7 * f]));
  }
  return out;
}

/** The leg below the knee of a beast that walks on its toes, the hock thrown back. `foot(f)` is what it stands on. */
const hockForm = (foot) => (B, k) => {
  const l = B.leg;
  const f = l / 6;
  return [
    path('leg', [[0, 0, 0.6 * f], [0, -7, -2.4 * f], [0, -13, -4.4 * f]], l * 0.66, l * 0.42),
    ell('knee', [0, 0.1, l * 0.44], [l * 0.54, 2.9, l * 0.38]),
    ell('calf', [k * l * 0.05, -5, -l * 0.42], [l * 0.66, 5.8, l * 0.64]),
    ell('hock', [0, -13.2, -4.9 * f], [l * 0.42, 2, l * 0.44]),
    path('cannon', [[0, -13, -4.2 * f], [0, -18.4, -0.4 * f]], l * 0.4, l * 0.42),
    ...foot(f, l),
  ];
};
/** A cloven hoof with a tuft over it. */
export const hoofForm = hockForm((f, l) => [
  ell('tuft', [0, -17.4, -0.6 * f], [l * 0.6, 2.7, l * 0.66]),
  ...both((s) => path('hoof', [[s * 1.7 * f, -18.6, 0.2 * f], [s * 2 * f, -20.6, 2.6 * f], [s * 1.8 * f, -21.4, 4.4 * f]], 2 * f, 1.7 * f, { hard: true })),
]);
/** A dog's paw: four toes, and a claw on each. */
export const pawForm = hockForm((f, l) => [
  ell('foot', [0, -19.4, 1.6 * f], [l * 0.62, 2.5, l * 0.9]),
  ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => [ell('toe', [i * 1.75 * f, -20.3, (6.4 - Math.abs(i) * 0.7) * f], [1.05 * f, 1.5, 1.9 * f]), path('claw', [[i * 1.8 * f, -20.4, (7.6 - Math.abs(i) * 0.7) * f], [i * 1.9 * f, -21.4, (9.8 - Math.abs(i) * 0.7) * f]], 0.62 * f, 0.2, { hard: true })]),
]);

/* ------------------------------------------------------------ what covers it ------------------------------------------------------------ */

/** Carves a part from a rule for every voxel, `K` of them to the unit: see `carve` in src/entities/piratePaint.js. */
export function carveAt(K, [x0, x1, y0, y1, z0, z1], fn) {
  const M = new VoxelModel(Math.ceil((x1 - x0) * K), Math.ceil((y1 - y0) * K), Math.ceil((z1 - z0) * K));
  for (let z = 0; z < M.sz; z++) for (let y = 0; y < M.sy; y++) for (let x = 0; x < M.sx; x++) {
    const c = fn(x0 + (x + 0.5) / K, y0 + (y + 0.5) / K, z0 + (z + 0.5) / K);
    if (c) M.set(x, y, z, c & 0xffffff, (c & GLOW) !== 0);
  }
  return { M, ox: -x0 * K, oy: -y0 * K, oz: -z0 * K, res: K, flat: true };
}

/**
 * Half of something hung from the hips; the rig swings each half with its leg. Each of `layers` is a sheet round the
 * waist, the first outermost:
 *   out, thick   how far it stands off the hips, and how thick it is
 *   hem(a)       how long it hangs at the angle `a` round the body (0 the front)
 *   folds, deep  how many folds run down it and how deep they are at the hem
 *   paint(p)     { a, h, t, e, x, z, hem }: `t` down its length, `e` 0 on the inside to 1 on the outside
 */
export function skirtHalf(B, side, { K = B.K, len, flare, open = 0.8, layers }) {
  const reach = flare + 4;
  const zz = B.D + reach + 2;
  const p = { a: 0, h: 0, t: 0, e: 0, x: 0, z: 0, hem: 0, fold: 0 };
  return carveAt(K, side < 0 ? [-(B.W + reach + 1), 0, -(len + 1), 3, -zz, zz] : [0, B.W + reach + 1, -(len + 1), 3, -zz, zz], (dx, uy, dz) => {
    const h = -uy;
    if (h < -2 || h > len) return 0;
    const t = clamp01(h / len);
    if (dz > 0 && Math.abs(dx) < open * (0.5 + t * 1.8)) return 0;
    const hw = B.W * 0.76 + flare * t;
    const hd = B.D * 0.88 + flare * t;
    const rho = (Math.abs(dx / hw) ** 2.4 + Math.abs(dz / hd) ** 2.4) ** (1 / 2.4);
    if (rho < 0.6) return 0;
    const off = Math.hypot(dx, dz) * (1 - 1 / rho);
    if (off < -1.6 || off > 4) return 0;
    const a = Math.atan2(dx / hw, dz / hd);
    for (const L of layers) {
      const fold = L.folds ? Math.sin(a * L.folds + (L.phase || 0) + Math.sin(a * 3) * 0.8) : 0;
      const o = off - L.out - fold * (L.deep || 0) * (0.25 + 0.75 * t);
      if (o < 0 || o > L.thick) continue;
      const hem = L.hem(a);
      if (h > hem || h < (L.from ?? -2)) continue;
      p.a = a;
      p.h = h;
      p.t = t;
      p.e = o / L.thick;
      p.x = dx;
      p.z = dz;
      p.hem = hem - h;
      p.fold = fold;
      const c = L.paint(p);
      if (c) return c;
    }
    return 0;
  });
}

export function hangSkirt(parts, piece, key, opts) {
  parts.clothL.add(piece(`${key}-1`, () => skirtHalf(parts.build, -1, opts)));
  parts.clothR.add(piece(`${key}1`, () => skirtHalf(parts.build, 1, opts)));
}

/** A hem torn into tongues: `n` of them round the body, cut up to `cut` units into `len`. */
export const ragged = (len, n, cut, seed) => (a) => {
  const u = ((a + Math.PI) / (Math.PI * 2)) * n;
  const i = Math.floor(u);
  const f = Math.abs(u - i - 0.5) * 2;
  return len - cut * (0.35 * hash3(i, 0, 0, seed) + 0.65 * f ** 1.6 * (0.5 + 0.5 * hash3(i, 1, 0, seed)));
};

/** Wool: tight curls standing off a surface. `d` is how far out a point is; returns its tone, 0 to 1, or -1 where there is no wool. */
const curl = plates(2.7, 811);
export function wool(x, y, z, d, thick = 1.7) {
  const c = curl(x, y, z);
  const h = thick * (0.35 + 0.65 * ramp01(0, 1.1, c.edge));
  if (d > h) return -1;
  return 0.22 + 0.62 * ramp01(0, 1, c.edge) + (c.id - 0.5) * 0.2 - (h - d > 0.7 ? 0.24 : 0);
}

/** Shaggy fur hanging down a surface, in locks: as `wool`. `a` runs round the surface in units, `y` down it. */
export function shag(a, y, d, thick = 1.9, seed = 821, lock = 4.6) {
  const col = Math.floor(a / 1.5);
  const run = (y + hash3(col, 0, 0, seed) * lock) / lock;
  const f = run - Math.floor(run);
  const r = hash3(col, Math.floor(run), 0, seed + 1);
  // Each lock lifts toward its tip and ends over the root of the next.
  const h = thick * (0.3 + 0.7 * (1 - f)) * (0.6 + 0.4 * r);
  if (d > h) return -1;
  return 0.16 + 0.6 * (1 - f) + (r - 0.5) * 0.36;
}

/** Leather: worn paler along its edges and creased. `e` is how far in from the nearest edge. */
export const leather = (ramp, u, v, e, seed = 831) => toneAt(ramp, (e < 0.45 ? 0.78 : e < 0.95 ? 0.22 : 0.52) + (hash3(Math.floor(u / 2.4), Math.floor(v / 1.5), 0, seed) - 0.5) * 0.34);

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

export function hang(parent, piece, key, make, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x * S, y * S, z * S);
  g.add(piece(key, make));
  parent.add(g);
  return g;
}

/**
 * Takes the swordsman off the skeleton and puts this body on it. Nothing of a joint is scaled, so nothing shears as a
 * limb turns; the shoulders and hips move out to where the broader trunk has them.
 *   paint(part, side, q)   the colour of a voxel of the body: `part` is torso, upperArm, foreArm, thigh or shin
 *   form                   { torso, upperArm, foreArm, thigh, shin }: shapes laid over the muscle (part, side) -> []
 *   hands                  [left, right]: shapes for the hands, if not two fists
 *   shin                   the leg below the knee, if not a man's (`hoofForm`, `pawForm`)
 *   shell                  how far outside the skin the painter builds
 */
export function rebody(parts, piece, B, { paint, head, extra = () => [], hands = [], shin = shinForm, shell = 1.2, blend = 1.4, core }) {
  const strip = (group, ...keep) => {
    for (const ch of [...group.children]) if (!keep.includes(ch)) group.remove(ch);
  };
  strip(parts.body, parts.head, parts.armL, parts.armR);
  strip(parts.head, parts.hat, parts.knot);
  for (const g of [parts.hat, parts.knot, parts.clothL, parts.clothR, parts.sword, parts.kneeL, parts.kneeR]) g.clear();
  strip(parts.armL, parts.elbowL);
  strip(parts.armR, parts.elbowR);
  strip(parts.elbowL, parts.handL);
  strip(parts.elbowR, parts.handR);
  strip(parts.legL, parts.kneeL);
  strip(parts.legR, parts.kneeR);
  const { W, D, arm: a, leg: l, K } = B;
  const m = shell + 1.5;
  const part = (name, k, box, shapes) => () => carveForm({ K, box, shapes: [...shapes, ...extra(name, k)], shell, blend, core, paint: (q) => paint(name, k, q) });
  const w = B.shoulderX - 1;
  parts.body.add(piece('torso', part('torso', 0, [-w - m, w + m, -7, 31, -(D + 4 + m), D * 1.5 + 5 + m], torsoForm(B))));
  parts.head.add(piece('head', head));
  const r = a * 1.35 + m;
  const f = l * 1.1 + m;
  for (const [k, arm, elbow, leg, knee] of [[-1, parts.armL, parts.elbowL, parts.legL, parts.kneeL], [1, parts.armR, parts.elbowR, parts.legR, parts.kneeR]]) {
    arm.position.x = k * B.shoulderX * S;
    leg.position.x = k * B.legX * S;
    arm.add(piece(`upperArm${k}`, part('upperArm', k, [-r - 2, r + 2, -17, a * 1.3 + m + 3, -r, r], upperArmForm(B, k))));
    elbow.add(piece(`foreArm${k}`, part('foreArm', k, [-r - 1, r + 1, -21, a + m, -r - 1, r + 1], foreArmForm(B, k, hands[k < 0 ? 0 : 1]))));
    leg.add(piece(`thigh${k}`, part('thigh', k, [-f, f, -25, l + m, -f, f], thighForm(B, k))));
    knee.add(piece(`shin${k}`, part('shin', k, [-f, f, -22, l * 0.7 + m, -f, l * 1.7 + m + 1], shin(B, k))));
  }
  parts.build = B;
}
