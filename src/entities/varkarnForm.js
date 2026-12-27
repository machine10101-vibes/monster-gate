import { carveEven, carveForm, clamp01, ell, horn, joinForms, loft, lock, path, pair, ramp01, sleeves, toneAt, vnoise } from './giantForm.js';
import { AMBER, FUR, GOLD, HIDE, IVORY, LACQUER, facets, frac, fur, gold, hide, ivory, lacquer, shellHorn, tri } from './ironhidePaint.js';
import { GLOW } from './piratePaint.js';

/**
 * Varkarn the Unbreakable, carved in pieces: a mammoth with a beetle's armour grown over it. High in the shoulder and sloping
 * away behind; a twin-domed skull with a beetle's forked horn on the brow, ruby eyes, ears like wing cases, a trunk in lapped
 * rings, great curling tusks and a beetle's jaws under them; long fur hanging to its knees; and over its back five plates
 * that lap one another, lift and shut, each with its own ivory spines, and under them the amber it was fused with, which has
 * grown out through them here and there.
 *
 * One unit is 0.05 m and it is drawn twice that size, +z the way it faces, x > 0 its left. The body is carved where it stands
 * over the ground; the trunk, the legs and the tail are carved hanging straight down from their joints (src/entities/varkarn.js).
 */
/** The faces of its crystals, from the shaded side to the lit. */
const GEM = [0x7a2e04, 0xb85208, 0xe08414, 0xffc24a].map((c, i) => (i > 1 ? c | GLOW : c));
const { abs, atan2, cos, hypot, max, min, sin, PI, floor } = Math;
const K = 1.2;

/** Where the joints are, over the ground; the trunk's links and the legs' bones, from the top. */
export const VARKARN = {
  body: [0, 40, -6], neck: [0, 46, 20], head: [0, 49, 31], jaw: [0, 37, 40], ear: [11.4, 55, 36], tusk: [8.4, 38.5, 46], trunk: [0, 42, 51],
  tail: [0, 40, -50], tuft: 11,
  /** The plates over its back, front to back: where each begins and ends. */
  plates: [[29.5, 3], [5, -12], [-10, -26], [-24, -38.5], [-36.5, -52]],
  links: [8, 7.6, 7, 6.4, 5.8, 5.2, 5.4],
  legs: [
    { hip: [15, 36, 17.5], upper: 17, lower: 15.6, f: 1 },
    { hip: [15.6, 36, -7.5], upper: 17, lower: 15.6, f: 0.92 },
    { hip: [14.4, 36, -32], upper: 17, lower: 15.6, f: 0.97 },
  ],
  /** How high the ankle is off the ground. */
  sole: 3.4,
};
/** What a plate turns on as it lifts: a line across its front edge. */
export const hingeOf = (i) => [0, 58 - i * 2.6, VARKARN.plates[i][0] - 1.5];

const tuft = (p, d, len, r, k, bend = [0, 0, 0]) => Object.assign(horn('lock', p, d, len, r, bend), { k });
/** Long hair, plainly: each lock its own shade, dark at the root and pale at the end. */
const strand = (q) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(abs(q.x), q.y, q.z);
  return FUR[max(0, min(4, floor(frac(sin((q.shape.k ?? 0) * 12.9 + 4.1) * 437.5) * 1.9 + (t > 0.3) + (t > 0.66))))];
};
/** Bare hide where there is little to see of it. */
const bare = (q) => (q.d > 0 ? 0 : HIDE[q.ny > 0.45 ? 3 : 2]);
const even = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0));

/* ------------------------------------------------------------ its back ------------------------------------------------------------ */

const DOME = [
  [-54, 0, 40, 5, 4, 5], [-51, 0, 40, 10.5, 9, 7], [-46, 0, 40, 16, 13.4, 9], [-40, 0, 40, 20, 16.6, 11], [-32, 0, 40, 23, 19.8, 12], [-22, 0, 40, 25, 23, 12], [-8, 0, 40, 26.2, 27.4, 12],
  [4, 0, 40.5, 26.6, 31.4, 12], [13, 0, 41, 25.8, 33, 12], [21, 0, 42.5, 22.8, 29.4, 12], [28, 0, 44, 17.6, 22, 12], [31, 0, 45, 14, 17, 12],
];
const dome = loft('plate', 'z', DOME, { hard: true });
/** How far round the back from the ridge a point is: 0 on it, about 1.6 at the lower edge. */
const round = (x, y) => atan2(abs(x), max(0.01, y - 40));
/** Where the back's skin is, `a` round from the ridge at `z`. */
function onBack(a, z, more = 0) {
  let r = 8;
  for (let i = 0; i < 16; i++) r -= dome.d(sin(a) * r, 40 + cos(a) * r, z);
  return [sin(a) * (r + more), 40 + cos(a) * (r + more), z];
}

/** The spines on each plate: [z, how far round, how long, how thick]. */
const SPINES = [
  [[19, 0, 11, 2.7], [8.6, 0, 14.6, 3.2], [13.4, 0.5, 12, 2.8], [7.4, 1, 8.6, 2.3]],
  [[-5, 0, 15.6, 3.2], [-3.4, 0.5, 12.6, 2.8], [-5, 1.02, 9, 2.3]],
  [[-19.4, 0, 14.4, 3], [-18, 0.52, 11.6, 2.6], [-19.4, 1.04, 8.4, 2.2]],
  [[-32.6, 0, 12.6, 2.8], [-31.4, 0.55, 10, 2.4], [-32.6, 1.08, 7.4, 2]],
  [[-42.6, 0, 10, 2.5], [-42, 0.64, 8, 2.1]],
];

const rough = (v) => (Math.round(v / 3) || 0) * 3;
/** One of its plates: a lapped shell with a gold hem, clouded black over the wine, and grooves that run down it. */
const plate = (i) => () => {
  const [from, to] = VARKARN.plates[i];
  const first = i === 0;
  const last = i === VARKARN.plates.length - 1;
  const part = (z) => clamp01((from - z) / (from - to));
  const lift = (z) => 0.5 + 1.9 * part(z) ** 1.6;
  const back = (x, y) => to - 2 * cos(1.7 * round(x, y));
  const hem = (z) => 38 - 3.4 * sin(PI * part(z)) + (first ? max(0, z - 13) ** 1.3 * 0.62 : 0) + (last ? max(0, -43 - z) * 0.42 : 0);
  // Each stands a little prouder down the ridge of it.
  const skin = (x, y, z) => dome.d(x, y, z) - lift(z) - 0.8 * max(0, 1 - abs(x) / 2.4);
  const edge = (x, y, z) => min(z - back(x, y), y - hem(z), first ? from - z : 9);
  const shell = {
    tag: 'plate', hard: true,
    d: (x, y, z) => {
      const s = skin(x, y, z);
      const e = edge(x, y, z);
      // Where nobody looks, inside it, it is cut in big plain steps.
      return max(s - (e < 1.8 ? 0.55 : 0), -skin(rough(x), rough(y), z) - 2.2, -e, z - from);
    },
  };
  return carveEven({
    K, pivot: hingeOf(i), box: [-32, 32, 31, 85, to - 4, from + (first ? 18 : 1)], blend: 0.4, core: HIDE[0],
    shapes: [
      shell,
      ...(first ? [
        pair(path('horn', [[16, 62, 16], [22.6, 69, 20.6], [27, 75.4, 29.6], [26, 79, 39.6], [21, 79.4, 46.4]], 4.6, 0.4, { hard: true, pow: 0.85 })),
        pair(ell('root', [17.6, 63.6, 16.6], [6.4, 5.4, 6.6], { hard: true })),
      ] : []),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const a = abs(x);
      if (tag === 'horn') {
        const t = q.shape.along(a, y, z);
        return t > 0.3 && t < 0.37 ? (t < 0.315 || t > 0.355 ? GOLD[0] : gold(q, 0.12)) : t > 0.3 ? ivory(q, 11) : lacquer(q, 0.06);
      }
      if (tag === 'root') return q.crease > 0.5 ? gold(q, 0.06) : lacquer(q, 0.1);
      if (skin(x, y, z) < -1 || q.nx * x + q.ny * (y - 40) < 0) return HIDE[1];
      const e = edge(x, y, z);
      if (e < 1.8) return gold(q, 0.04);
      if (e < 2.6) return LACQUER[0];
      const ring = e > 4.4 && e < 5.2;
      const w = round(x, y);
      if (ring && w > 0.16) return gold(q, -0.06);
      if (a < 1.4) return lacquer(q, 0.14);
      if (!first && e > 5.2 && tri(w * 2.4 + 0.1) < 0.2) return LACQUER[1];
      if (first) {
        // Black flames from the neck back over the shoulders, as on the shields of its kind.
        const at = w * 24 + (vnoise(x * 0.16, y * 0.16, z * 0.16, 424) - 0.5) * 3;
        const t = clamp01((26 - z) / 22);
        const flame = [[5, 2.4, 0.86], [16, 3.6, 1], [28, 3, 0.8]].some(([m, wide, long]) => abs(at - m) < wide * (1 - (t / long) ** 1.6));
        return lacquer(q, flame ? -0.28 : 0.04);
      }
      const cloud = vnoise(x * 0.09, y * 0.09, z * 0.1, 421) + 0.24 * ramp01(1.05, 1.6, w);
      return lacquer(q, cloud > 0.62 ? -0.24 : cloud > 0.57 ? -0.1 : 0.03);
    },
  });
};
/** The spines of a plate, apart from it: they can be shaken off, and grow again. */
const spines = (i) => () => {
  const [from, to] = VARKARN.plates[i];
  return carveEven({
    K: 1.1, pivot: SPINE_ROOT(i), box: [-37, 37, 44, 92, to - 13, from + 1], blend: 0.2, core: IVORY[1],
    shapes: SPINES[i].map(([z, a, len, r]) => {
      const s = horn('spine', onBack(a, z, 1), [sin(a), cos(a) * 1.05, -0.36], len, r, [0, -len * 0.04, -len * 0.4]);
      return a ? pair(s) : s;
    }),
    paint: (q) => {
      if (q.d > 0) return 0;
      const t = q.shape.along(abs(q.x), q.y, q.z);
      return t < 0.17 ? gold(q, -0.1) : t < 0.2 ? GOLD[0] : ivory(q, 7);
    },
  });
};
/** What the spines of a plate shrink down into. */
const SPINE_ROOT = (i) => [0, 40, (VARKARN.plates[i][0] + VARKARN.plates[i][1]) / 2];
export const spineRootOf = SPINE_ROOT;

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const BARREL = [
  [-52, 0, 40, 6, 5, 6], [-46, 0, 39.6, 13, 10, 10], [-36, 0, 39, 18.6, 15, 13], [-21, 0, 39, 21.6, 20, 14.4], [-7, 0, 39, 22.6, 24.6, 14.6],
  [6, 0, 39.5, 22.8, 28, 14.6], [15, 0, 41, 21, 28.6, 14.6], [23, 0, 43, 17, 23, 14.6], [30, 0, 45, 12.6, 15.4, 12.6],
];
const barrel = loft('barrel', 'z', BARREL);
/** Where the seams between the plates are. */
const SEAMS = [4, -11, -25, -37.5];
const trunkOf = () => carveEven({
  K: 0.6, pivot: VARKARN.body, box: [-27, 27, 22, 74, -54, 34], blend: 1.4, core: HIDE[0],
  shapes: [barrel, ...VARKARN.legs.map(({ hip: [x, y, z], f }) => pair(ell('haunch', [x - 1, y, z], [7.6 * f, 9 * f, 9.4 * f])))],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z } = q;
    if (y < 42) return 0x5f4b2b;
    // The amber under its plates, in the seams of them.
    const seam = min(...SEAMS.map((s) => abs(z - s + 1.4)));
    return seam < 2.6 ? AMBER[seam < 1.2 ? 2 : 1] : HIDE[1];
  },
});
/** Its long hair: a coat down each side that comes to points, shorter where the legs come out of it, a second behind it, and a fringe under its belly and its tail. */
const coat = () => {
  const hair = [];
  let k = 0;
  for (let z = -46; z <= 26; z += 5.5) {
    const i = k++;
    const leg = min(...VARKARN.legs.map((l) => abs(z - l.hip[2])));
    const long = 6 + 9 * ramp01(4, 10, leg) + frac(i * 0.618) * 4;
    const w = widthAt(z);
    hair.push(pair(tuft([w - 0.6, 39, z], [0.24, -1, -0.1], long + 5, 4, i, [-1.8, 0, -1.6])));
    hair.push(pair(tuft([w * 0.86, 33, z + 2.7], [0.14, -1, 0], long + 2, 3.8, i + 31, [-1.4, 0, -1.4])));
  }
  for (let z = -30; z <= 20; z += 8) hair.push(pair(tuft([5.6, 27, z], [0.1, -1, 0], 7 + frac(k * 0.618) * 4, 3.6, k++, [0, 0, -1.6])));
  for (const x of [0, 5.4, 10.4]) hair.push((x ? pair : (s) => s)(tuft([x, 38, -50 + x * 0.5], [0.1, -1, -0.3], 11 + frac(k * 0.618) * 5, 3.4, k++, [0, 0, 1])));
  return carveEven({ K: 0.88, pivot: VARKARN.body, box: [-29, 29, 8, 44, -58, 32], blend: 0.2, core: FUR[0], shapes: hair, paint: strand });
};
/** How wide its body is at `z`. */
function widthAt(z) {
  let r = 10;
  for (let i = 0; i < 14; i++) r -= barrel.d(r, 38, z);
  return r;
}

/** A crystal: six sides and a point, standing at `p` along `d`. */
function crystal(p, d, len, r) {
  const l = hypot(...d);
  const n = d.map((v) => v / l);
  const u = hypot(n[1], n[2]) > 0.1 ? [0, n[2], -n[1]] : [n[2], 0, -n[0]];
  const ul = hypot(...u);
  u.forEach((v, i) => { u[i] = v / ul; });
  const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const s = {
    tag: 'amber', hard: true, side: 0,
    d(x, y, z) {
      const q = [x - p[0], y - p[1], z - p[2]];
      const t = q[0] * n[0] + q[1] * n[1] + q[2] * n[2];
      const a = q[0] * u[0] + q[1] * u[1] + q[2] * u[2];
      const b = q[0] * w[0] + q[1] * w[1] + q[2] * w[2];
      const six = max(abs(a), abs(a * 0.5 + b * 0.866), abs(a * 0.5 - b * 0.866));
      return max(six - r, (t + six * 1.5 - len) * 0.6, -t - 3);
    },
    /** Which of its faces a point is on, and how far up. */
    face: (x, y, z) => {
      const q = [x - p[0], y - p[1], z - p[2]];
      const a = q[0] * u[0] + q[1] * u[1] + q[2] * u[2];
      const b = q[0] * w[0] + q[1] * w[1] + q[2] * w[2];
      return [((floor((atan2(b, a) / PI) * 3 + 0.5) % 6) + 6) % 6, (q[0] * n[0] + q[1] * n[1] + q[2] * n[2]) / len];
    },
  };
  return s;
}
/** Where the amber has grown out through its back: [how far round (its left, or less than 0 its right), z, [[lean round, lean back, length, thickness]…]]. */
const GROWTHS = [
  [0.76, -11.4, [[0, 0, 17, 3.1], [0.42, 0.25, 11.4, 2.5], [-0.34, -0.3, 10.4, 2.3], [0.15, -0.6, 8, 2]]],
  [-0.78, 3.4, [[0, 0.1, 15, 2.9], [0.4, -0.3, 10, 2.3], [-0.4, 0.4, 9, 2.1]]],
  [-0.62, -37.6, [[0, 0, 13, 2.6], [0.44, 0.3, 9, 2.1], [-0.3, -0.4, 8, 1.9]]],
];
const growth = ([a, z, gems]) => () => {
  const at = onBack(abs(a), z, -1);
  at[0] *= Math.sign(a);
  return carveForm({
    K: 1.5, pivot: VARKARN.body, box: [at[0] - 13, at[0] + 13, at[1] - 7, at[1] + 18, z - 12, z + 12], blend: 0.1, core: AMBER[1],
    shapes: gems.map(([ra, rz, len, r]) => crystal([at[0] + ra * 3, at[1] - abs(ra), z + rz * 4], [sin(a + ra), cos(a + ra), rz - 0.15], len, r)),
    paint(q) {
      if (q.d > 0) return 0;
      const [side, t] = q.shape.face(q.x, q.y, q.z);
      // Lit from inside at the foot of it, and along every other face; the rest take the light of the room.
      return t < 0.3 || side === 1 || side === 5 ? GEM[t > 0.7 ? 3 : 2] : t > 0.86 ? GEM[3] : GEM[side & 1 ? 0 : 1];
    },
  });
};

/* ------------------------------------------------------------ its neck and head ------------------------------------------------------------ */

const neckOf = () => {
  const ruff = [];
  let k = 60;
  for (const [z, r, n, out] of [[27.5, 13.6, 7, 0.5], [32, 12, 6, 0.36]]) {
    for (let i = 0; i < n; i++) {
      const a = 0.3 + (i / (n - 1)) * 2.75;
      const low = ramp01(1.3, 2.9, a);
      const len = 7 + 7 * low + frac(k * 0.618) * 3;
      ruff.push(pair(tuft([sin(a) * r, 46 + cos(a) * r, z], [sin(a) * (1 - low * 0.6), cos(a) * 0.9 - 0.4, out], len + 1, 3.6, k++, [0, -2.6 - 3 * low, -1.4])));
    }
  }
  return carveEven({
    K: 0.95, pivot: VARKARN.neck, box: [-25, 25, 12, 66, 14, 46], blend: 1.2, core: HIDE[0],
    shapes: [loft('neck', 'z', [[16, 0, 45, 14, 16, 13], [26, 0, 46, 12.6, 14.6, 12.6], [36, 0, 47, 10.6, 12, 11], [40, 0, 47, 9, 9, 9]]), ...ruff],
    paint: (q) => (q.tag === 'lock' ? strand(q) : q.d > 0 ? 0 : HIDE[1]),
  });
};

const EYE = [11.6, 50, 46];
const HORN = [[0, 60, 45], [0, 66.6, 51.6], [0, 73, 54], [0, 78.4, 53.4]];
const headOf = () => carveEven({
  K: 1.4, pivot: VARKARN.head, box: [-18, 18, 27, 87, 25, 62], blend: 2, core: LACQUER[0], skin: 0.8,
  shapes: [
    ell('skull', [0, 53, 38.4], [11.6, 12.4, 11]), pair(ell('skull', [4.6, 62.4, 36.6], [6.8, 7.6, 8.4])),
    ell('face', [0, 46.4, 45.4], [8.6, 9.4, 8]), pair(ell('cheek', [7.4, 43, 41], [6, 7.4, 8])),
    path('horn', HORN, 3.7, 1.5, { hard: true }),
    pair(path('prong', [[0, 77, 53.6], [2.2, 81, 52.4], [5.4, 85, 53.2]], 1.7, 0.4, { hard: true })),
    ell('ring', [0, 60.4, 45.4], [5, 3.4, 5], { hard: true, rot: [0.7, 0, 0] }),
    pair(ell('rim', [EYE[0] - 0.9, EYE[1], EYE[2] - 1], [3.9, 5.2, 5.1], { hard: true })),
    pair(ell('eye', EYE, [3.7, 4.3, 4.3], { hard: true })),
    pair(path('brow', [[6.6, 52.4, 52.4], [11, 55.8, 49.4], [14.8, 57, 44], [16, 55.4, 38]], 1.45, 0.8, { hard: true })),
    pair(path('socket', [[7.4, 42, 42.4], [9.6, 36.6, 48.6]], 6.2, 5.6, { hard: true })),
    // Its nose, where the trunk begins, in plates that lap.
    pair(horn('spur', [12.4, 41, 36], [1, -0.2, -0.3], 7, 2.1, [0, 2.2, -2])),
    ...even(5, (i) => pair(tuft([0.8 + (i % 2) * 2.2, 68.4 - i * 0.9, 41 - i * 3], [0.2 + (i % 2) * 0.5, 1, 0.5 - i * 0.34], 6.4 + frac(i * 0.618) * 2.6, 2, i + 120, [0, -2.4, -2]))),
    ...even(4, (i) => pair(tuft([12 - i * 0.6, 40 - i * 0.6, 33 + i * 3.4], [0.3, -1, 0.1], 7 + frac(i * 0.618) * 3, 2, i + 130))),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    const a = abs(x);
    if (tag === 'lock') return fur(q);
    if (tag === 'eye') return facets(q, EYE, 1.5);
    if (q.d > 0) return 0;
    if (tag === 'rim' || tag === 'ring') return gold(q, tag === 'ring' ? 0.02 : -0.04);
    if (tag === 'brow') return gold(q, 0.08);
    if (tag === 'horn') return shellHorn(q, 0.5);
    if (tag === 'prong') return toneAt(IVORY.slice(2), 0.3 + q.shape.along(a, y, z) * 0.6 + q.ny * 0.2);
    if (tag === 'spur') return ivory(q, 4, 0.16);
    if (tag === 'socket') {
      const t = q.shape.along(a, y, z);
      return t > 0.99 || t < 0.3 ? gold(q, 0.06) : t > 0.9 ? GOLD[0] : lacquer(q, 0.08);
    }
    if (tag === 'cheek' && y < 44) return hide(q);
    // A mask down the front of it: a gold line each side, and a third that parts round the horn.
    const side = 6.4 + max(0, y - 52) * 0.1;
    if (z > 40 && abs(a - side) < 0.5) return gold(q, 0.1);
    if (a < side && z > 44) {
      const f = frac((y + a * 0.3) / 4.6);
      return f < 0.16 ? LACQUER[0] : lacquer(q, 0.1);
    }
    return lacquer(q, vnoise(x * 0.14, y * 0.14, z * 0.14, 427) > 0.58 ? -0.2 : 0.04);
  },
});

/** The left tusk: out and down, then forward, then in and up again. */
const TUSK = [[8.4, 38.5, 46], [13.4, 28.6, 54], [19.4, 20.6, 62.4], [22.8, 17.6, 71], [21.6, 20.6, 79.4], [16, 27.4, 84.4], [11.4, 33.6, 84]];
const tuskOf = () => carveForm({
  K: 1.3, pivot: VARKARN.tusk, box: [2, 29, 11, 45, 39, 88], blend: 0.4, core: IVORY[1],
  shapes: [path('tusk', TUSK, 4.3, 0.5, { hard: true, pow: 1.35 })],
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    // Two bands of gold: the first men who saw him left them there, and he has not noticed.
    return abs(t - 0.3) < 0.026 || abs(t - 0.44) < 0.02 ? gold(q, 0.14) : ivory(q, 9);
  },
});

const jawOf = () => carveEven({
  K: 1.5, pivot: VARKARN.jaw, box: [-10, 10, 14, 41, 34, 62], blend: 1, core: HIDE[0],
  shapes: [
    ell('jaw', [0, 34, 45], [5, 3.6, 8.4]), ell('mouth', [0, 36, 46], [3.6, 2.2, 7]),
    pair(path('mandible', [[4.2, 33.4, 47], [7.8, 31, 51.4], [6.8, 30, 56.6], [2.4, 30.8, 60]], 2.2, 0.45, { hard: true })),
    ...even(5, (i) => pair(tuft([0.9 + (i % 2) * 2.6, 32 - (i % 2), 50 - i * 3], [0.05, -1, 0.2], 10 + frac(i * 0.618) * 4, 2, i + 140, [0, 0, -1.6]))),
  ],
  paint(q) {
    if (q.tag === 'lock') return fur(q);
    if (q.d > 0) return 0;
    if (q.tag === 'mandible') return shellHorn(q, 0.46);
    if (q.tag === 'mouth') return 0x5a1a1c;
    return hide(q, 0.1);
  },
});

/** Its left ear, folded back along its neck: a wing case, thin, ribbed and rimmed with gold outside, bare hide inside, with a fringe. */
const earOf = () => {
  const [ex, ey, ez] = VARKARN.ear;
  const across = (y, z) => {
    const u = ez - z;
    const v = y - ey;
    return hypot((u - 8) / 10.4, (v + 3) / (v > -3 ? 9.4 : 14.6 - max(0, 5 - u) * 0.5));
  };
  const lie = (y, z) => ex + 0.9 + 0.2 * (ez - z) - 0.02 * (ez - z - 4) ** 2 - 0.012 * (y - ey) ** 2;
  return carveForm({
    K: 1.35, pivot: VARKARN.ear, box: [ex - 6, ex + 8, ey - 26, ey + 9, ez - 23, ez + 4], blend: 0.3, core: LACQUER[0],
    shapes: [
      { tag: 'ear', hard: true, d: (x, y, z) => { const r = across(y, z); return max(abs(x - lie(y, z)) - (r > 0.86 ? 1.15 : 0.8), (r - 1) * 9.6, z - ez - 1.4); } },
      ell('knob', [ex + 0.4, ey - 1, ez - 0.6], [2.4, 3.8, 2.4], { hard: true }),
      ...even(6, (i, t) => tuft([ex + 1.6 - i * 0.24, ey - 14.6 + t * 9 + (i === 0 ? 1 : 0), ez - 5.6 - t * 10.6], [0.05, -1, -0.5 * t], 6 + frac(i * 0.618) * 2.4, 1.5, i + 150)),
    ],
    paint(q) {
      if (q.tag === 'lock') return fur(q);
      if (q.d > 0) return 0;
      if (q.tag === 'knob') return gold(q);
      const r = across(q.y, q.z);
      if (r > 0.87) return gold(q, 0.06);
      if (q.x < lie(q.y, q.z)) return HIDE[r > 0.7 ? 2 : 3];
      if (r > 0.8) return LACQUER[0];
      return tri(atan2(q.y - ey, ez - q.z + 2) * 2.6) < 0.16 && r > 0.25 ? LACQUER[1] : lacquer(q, 0.1);
    },
  });
};

/** A link of its trunk: two lapped rings of plate over the front of it, bare folded hide behind, and a stud on each ring. */
const THICK = [6.5, 5.9, 5.3, 4.7, 4.15, 3.6, 3.1, 2.6];
const linkOf = (i) => () => {
  const long = VARKARN.links[i];
  const [r0, r1] = [THICK[i], THICK[i + 1]];
  const last = i === VARKARN.links.length - 1;
  const m = r0 + 2.6;
  return carveEven({
    K: 1.6, pivot: [0, 0, 0], box: [-m, m, -long - (last ? 1.4 : 2.6), r0, -m, m + 1.4], blend: 0.5, core: HIDE[0],
    shapes: [
      sleeves('ring', [[0, 0, 0], [0, -long, 0]], r0 - 0.5, r1 - 0.5, 2, 1.2),
      ell('ball', [0, 0, 0], r0 * 0.96),
      ...(i < 5 ? [0.32, 0.82].map((t) => horn('stud', [0, -long * t, (r0 + (r1 - r0) * t) * 0.92], [0, 0.35, 1], 3 - i * 0.24, 1.25 - i * 0.06)) : []),
      // Two fingers at the end of it.
      ...(last ? [ell('lip', [0, -long - 0.2, 1.9], [1.5, 1.6, 1.3], { hard: true }), ell('lip', [0, -long + 0.2, -1.6], [1.7, 1.2, 1.2], { hard: true })] : []),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'lip') return HIDE[4];
      if (q.tag === 'stud') return ivory(q, 3, 0.2);
      if (last && q.y < -long + 0.2 && hypot(q.x, q.z) < 1.7) return HIDE[0];
      const f = frac((-q.y / long) * 2);
      const front = q.z / hypot(q.x, q.z);
      if (q.tag === 'ball' || front < -0.3) return HIDE[f > 0.8 ? 1 : q.nz < -0.6 ? 3 : 2];
      if (q.y < -long) return HIDE[1];
      return f > 0.74 ? gold(q, 0.02) : f < 0.14 ? LACQUER[0] : lacquer(q, 0.1);
    },
  });
};

/* ------------------------------------------------------------ its legs and tail ------------------------------------------------------------ */

const thighOf = ({ upper, f }, n) => () => carveForm({
  K: 1.12, pivot: [0, 0, 0], box: [-10, 14.5, -upper - 6, 10, -12.5, 16], blend: 1, core: HIDE[0],
  shapes: [
    loft('leg', 'y', [[-upper - 1, 0, 0, 5.4, 5.6, 5.4], [-upper * 0.66, 0, 0, 6 * f, 6.6 * f, 6.4 * f], [-4, 0, 0, 6.8 * f, 8.4 * f, 8.2 * f], [5, 0, 0, 5.4, 7, 7]]),
    // A plate over the outside of it like the thigh of a beetle, and a cap on the knee.
    ell('guard', [1.6, -5.2, 0], [7.8 * f, 13 * f, 8.6 * f], { hard: true }),
    ell('knee', [0.3, -upper, 1.6], [6.3, 4.4, 6.5], { hard: true }),
    horn('spur', [0.4, -upper + 0.4, 7], [0, 0.3, 1], 5.4, 2, [0, 2.4, 0]),
    horn('spike', [9.8 * f, -3.4, -1], [1, 0.3, -0.2], 5, 2, [0, 2, -1.6]),
    ...even(5, (i, t) => tuft([-1 + sin(PI * (0.72 + t * 0.9)) * 6 * f, -9.4, cos(PI * (0.72 + t * 0.9)) * 6.6 * f], [sin(PI * (0.72 + t * 0.9)) * 0.3, -1, cos(PI * (0.72 + t * 0.9)) * 0.34], 7 + frac(i * 0.618) * 3, 2.7, i + n * 11 + 160)),
  ],
  paint(q) {
    if (q.tag === 'lock') return strand(q);
    if (q.d > 0) return 0;
    if (q.tag === 'spur' || q.tag === 'spike') return ivory(q, 4, 0.18);
    if (q.tag === 'knee') return abs(q.y + upper) > 2.9 ? gold(q, 0.02) : lacquer(q, 0.1);
    if (q.tag === 'guard' && q.x > 0.4) {
      const r = hypot((q.y + 5.2) / (13 * f), q.z / (8.6 * f));
      if (q.x < 2 || r > 0.9) return gold(q, 0.03);
      if (r > 0.82) return LACQUER[0];
      return lacquer(q, abs(q.z) < 2.2 * (1 - ((q.y + 6) / 9) ** 2) ? -0.24 : 0.06);
    }
    return bare(q);
  },
});
const shinOf = ({ lower, f }, n) => () => carveForm({
  K: 1.12, pivot: [0, 0, 0], box: [-10, 10, -lower - 3, 6, -10, 11], blend: 0.8, core: HIDE[0],
  shapes: [
    sleeves('greave', [[0, 1, 0.4], [0, -lower + 2.6, 0]], 5.2 * f, 5.5 * f, 3, 1.5),
    ell('ankle', [0, -lower, 0], [5.4 * f, 4, 5.4 * f]),
    ...even(8, (i) => tuft([sin((i / 8) * 2 * PI) * 5.2 * f, -lower + 4, cos((i / 8) * 2 * PI) * 5.2 * f], [sin((i / 8) * 2 * PI) * 0.34, -1, cos((i / 8) * 2 * PI) * 0.34], 4.4 + frac(i * 0.618) * 1.4, 2, i + n * 11 + 190)),
  ],
  paint(q) {
    if (q.tag === 'lock') return strand(q);
    if (q.d > 0) return 0;
    if (q.tag === 'ankle') return bare(q);
    const t = frac(q.shape.along(q.x, q.y, q.z) * 2.999);
    if (q.z < -3.4 && abs(q.x) < 3.6) return HIDE[t > 0.8 ? 1 : 2];
    return t > 0.74 ? gold(q, 0.02) : t < 0.12 ? LACQUER[0] : lacquer(q, 0.08);
  },
});
const { sole } = VARKARN;
/** A foot like a drum, with four nails. */
const footOf = () => carveForm({
  K: 1.12, pivot: [0, 0, 0], box: [-9, 9, -sole, 3.4, -8.4, 11], blend: 0.8, core: HIDE[0],
  shapes: [
    { ...loft('foot', 'y', [[-sole - 1, 0, 0.6, 7.6, 8.2, 7.4], [-sole + 1, 0, 0.6, 7.6, 8.2, 7.4], [-0.6, 0, 0.4, 6.4, 6.8, 6.4], [3, 0, 0, 4.8, 5, 4.8]]) },
    ...[-1.05, -0.36, 0.36, 1.05].map((a) => ell('nail', [sin(a) * 7.2, -sole + 1.5, 0.6 + cos(a) * 7.7], [1.9, 2.3, 1.7], { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'nail') return toneAt(IVORY, 0.34 + q.ny * 0.3 + q.nz * 0.1);
    return q.y < -sole + 0.8 ? HIDE[1] : bare(q);
  },
});

const tailOf = () => carveEven({
  K: 1.7, pivot: [0, 0, 0], box: [-5, 5, -VARKARN.tuft - 3, 4, -5, 5], blend: 0.4, core: HIDE[0],
  shapes: [sleeves('ring', [[0, 0, 0], [0, -VARKARN.tuft, 0]], 2.9, 1.9, 4, 0.9)],
  paint: (q) => (q.d > 0 ? 0 : frac((-q.y / VARKARN.tuft) * 4) > 0.7 ? gold(q) : lacquer(q, 0.06)),
});
const tuftOf = () => carveEven({
  K: 1.7, pivot: [0, 0, 0], box: [-6, 6, -20, 2.6, -6, 6], blend: 0.4, core: HIDE[0],
  shapes: [ell('cuff', [0, 0, 0], [2.6, 2, 2.6], { hard: true }), ...even(6, (i) => { const a = i * 2.4; return tuft([sin(a) * 1.2, -0.4, cos(a) * 1.2], [sin(a) * 0.2, -1, cos(a) * 0.2], 12 + frac(i * 0.618) * 6, 1.7, i + 220); })],
  paint: (q) => (q.tag === 'lock' ? fur(q) : gold(q)),
});

/** Its pieces, by name. */
export const PARTS = [
  ['body', trunkOf], ['body', coat], ...GROWTHS.map((g) => ['body', growth(g)]),
  ...VARKARN.plates.flatMap((_, i) => [[`plate${i}`, plate(i)], [`spines${i}`, spines(i)]]),
  ['neck', neckOf], ['head', headOf], ['jaw', jawOf], ['tuskL', tuskOf, { twin: 'tuskR' }], ['earL', earOf, { twin: 'earR' }],
  ...VARKARN.links.map((_, i) => [`link${i}`, linkOf(i)]),
  ...VARKARN.legs.flatMap((l, i) => [[`thighL${i}`, thighOf(l, i), { twin: `thighR${i}` }], [`shinL${i}`, shinOf(l, i), { twin: `shinR${i}` }]]),
  ['footL', footOf, { twin: 'footR' }], ['tail', tailOf], ['tuft', tuftOf],
];

let form = null;
export function varkarnForm() {
  if (!form) {
    form = joinForms([], 0.05, PARTS);
    // The one foot is worn six times over.
    const tris = (id) => ['solid', 'glow'].reduce((n, k) => n + (form.geos[id][k]?.index.count ?? 0) / 3, 0);
    form.tris += (tris('footL') + tris('footR')) * 2;
  }
  return form;
}
