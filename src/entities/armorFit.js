import { VoxelModel, shade } from '../engine/voxel.js';
import { GEAR_BIT } from './gearDetail.js';

/**
 * Tailoring: how worn armour is fitted to the Hunter.
 *
 * Painters draw a piece on the block layout (armor.js and its siblings). This module takes what they painted, draws it
 * at the fine (double) resolution with its diagonals and curves smoothed, and lays it on a human shape: the block a
 * piece was painted on is bent into a chest with a waist and sloping shoulders, a forearm that narrows to the wrist, a
 * calf, a rounded boot, a helm that follows the skull. It is a map of space, not a cut: a strap, a rivet or a raised
 * plate goes where its place on the body goes, as thick and as wide as it was, and nothing painted is lost. The body
 * under the armour is laid out by the same map, so nothing pokes through; what is mounted on a set (horns, fins,
 * shells) is seated on the fitted surface by trophySeat.js.
 *
 * Coordinates are the body's own coarse grids in hunterReal.js. x runs outward on a limb (both arms and legs are
 * worked as the right one and mirrored), z forward.
 */

const GLOW = 1 << 25;

/** Piecewise-linear curve through [at, value] pairs, sampled into a table so the inner loops only look it up. */
function table(points, from, to, step) {
  const n = Math.ceil((to - from) / step) + 1;
  const out = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++) {
    const t = from + i * step;
    while (k < points.length - 2 && t > points[k + 1][0]) k++;
    const [a, va] = points[k];
    const [b, vb] = points[Math.min(points.length - 1, k + 1)];
    out[i] = t <= a ? va : t >= b ? vb : va + ((vb - va) * (t - a)) / (b - a);
  }
  return (t) => out[t <= from ? 0 : t >= to ? n - 1 : Math.round((t - from) / step)];
}

const RATIO = 128;
/** How far a square section's rim lies outside the rounded one along a ray, by the ray's lesser/greater ratio. */
function rounding(p) {
  const out = new Float32Array(RATIO + 1);
  for (let i = 0; i <= RATIO; i++) out[i] = Math.pow(1 + Math.pow(i / RATIO, p), 1 / p);
  return out;
}

/** Past `at`, the inner side of a limb is pressed in to half its thickness: the arm clears the ribs, the legs each other. */
const unpress = (d, at, k) => (d <= at * k ? d / k : at + (d - at * k) / 0.5);

/**
 * A fit: the map between the block layout and the body for one part.
 * `cx`, `cz` the part's axis; `hw`, `hd` the half width and depth of the block its armour is painted on; `p` how round
 * the section becomes. `out`/`front`/`back` scale each side by row; `inner` presses a limb's inner side.
 * `lift(x, y, z)` is how far a point is lowered (a shoulder's slope, the dome of a helm, the fall of a toe cap).
 * `relief(x, y, front)` is the muscle on a side: how much deeper than its curve the body is there, as a share of it.
 * `proud` is how much of its thickness what stands out past the block (a strap, a band) keeps, by row.
 */
class Fit {
  constructor(o) {
    Object.assign(this, { inner: null, lift: null, z0: null, relief: null, proud: null }, o);
    const T = (pts) => table(pts, o.rows[0], o.rows[1], 0.25);
    for (const k of ['out', 'front', 'back']) this[k] = T(o[k]);
    if (o.inner) this.innerK = T(o.inner.k);
    if (o.z0) this.z0 = T(o.z0);
    if (o.round) this.roundK = T(o.round);
    if (o.proud) this.proud = T(o.proud);
    this.ring = rounding(o.p);
  }

  axisZ(y) {
    return this.z0 ? this.z0(y) : this.cz;
  }

  /** Undo one side's scale `k`: inside the block of half width `h` it is even; past it a point keeps its height off the surface. */
  stretch(v, h, k, proud) {
    const a = Math.abs(v);
    return a <= h * k ? v / k : Math.sign(v) * (h + (a - h * k) / proud);
  }

  /** Where a point of the fitted body was in the block layout. Writes [x, y, z] into `q`. */
  source(X, Y, Z, q) {
    let y = Y;
    if (this.lift) y += this.lift(X - this.cx, Y, Z - this.cz);
    const cz = this.axisZ(y);
    let x = X - this.cx;
    let z = Z - cz;
    // What stands out past the block keeps its thickness (or `proud` of it) and moves with the surface under it.
    const proud = this.proud ? this.proud(y) : 1;
    const kx = this.out(y);
    let kz = z >= 0 ? this.front(y) : this.back(y);
    if (this.relief) kz *= 1 + this.relief(x, y, z >= 0);
    if (x < 0 && this.inner) x = -unpress(-x, this.inner.at, this.innerK(y));
    else x = this.stretch(x, this.hw, kx, proud);
    z = this.stretch(z, this.hd, kz, proud);
    const u = Math.abs(x) / this.hw;
    const v = Math.abs(z) / this.hd;
    const m = Math.max(u, v);
    if (m > 1e-4) {
      const t = 1 + (this.ring[Math.round((Math.min(u, v) / m) * RATIO)] - 1) * (this.roundK ? this.roundK(y) : 1);
      x *= t;
      z *= t;
    }
    q[0] = this.cx + x;
    q[1] = y;
    q[2] = cz + z;
    return q;
  }
}

const ramp = (a, b, t) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));

/** A smooth swelling round a point, 1 at its middle and 0 at the rim of an ellipse `rx` by `ry`. */
const swell = (dx, dy, rx, ry) => {
  const t = 1 - (dx / rx) ** 2 - (dy / ry) ** 2;
  return t > 0 ? t * (2 - t) : 0;
};

/*
 * One figure for every hunter. The trunk, the arms and the legs below are drawn as one body standing at rest, so each
 * curve ends where its neighbour begins: the neck runs down the trapezius to the round of the shoulder, the ribs
 * narrow to the waist, the waist widens to the hip, and the hip runs on into the thigh, which comes in to the knee.
 * Trunk rows count from the hip joint, limb rows from the sole or the fist (hip 29, shoulder 26).
 */

/** The trunk under and with armour on: the same figure, a plate's thickness wider, its breastplate left smooth. */
const TORSO_SHAPE = {
  cx: 13, cz: 9, hw: 7.8, hd: 5, p: 2.6, rows: [-16, 40, 40],
  out: [[-14, 0.97], [-4, 0.98], [-1, 0.96], [2, 0.91], [5.5, 0.84], [8, 0.88], [11, 0.95], [13.5, 0.98], [17, 0.98], [19, 0.95]],
  front: [[-14, 1], [-3, 0.95], [1, 0.92], [5.5, 0.85], [9, 0.94], [12.5, 1.04], [14.5, 1], [17, 0.88], [19, 0.8]],
  back: [[-14, 1.03], [-5, 1.05], [-2, 1.04], [1, 0.95], [4.5, 0.8], [8, 0.9], [12.5, 1.04], [15, 1.02], [18, 0.86]],
  // The yoke slopes down to the shoulders; the breast only a little and over its whole height, so that a gem or a star
  // under the collar keeps its shape.
  lift: (x, y, z) => Math.max(ramp(12.5, 17, y) * Math.max(0, Math.abs(x) - 3.4) * 0.5, ramp(6, 17, y) * Math.min(1.4, Math.max(0, Math.abs(z) - 2.6) * 0.6)),
};
const TORSO = new Fit(TORSO_SHAPE);
/**
 * The trunk with nothing worn over it: hips, a waist drawn in above them, ribs that spread to the armpits, the breast
 * muscles in front, shoulder blades and the hollow of the spine behind, a seat. The body under it is painted as a
 * plain block 14 voxels wide and 8 deep (hunterReal.js), so these curves are the whole of its shape.
 */
const TRUNK = {
  ...TORSO_SHAPE,
  hw: 7, hd: 4, proud: [[0, 0.6], [1, 0.6]],
  out: [[0, 1.06], [2.5, 0.96], [5.5, 0.89], [8, 0.93], [11, 1.04], [13.5, 1.13], [17, 1.15], [19, 1.08], [21, 0.9]],
  round: [[-14, 0.8], [2, 0.75], [5, 1], [40, 1]],
  front: [[0, 0.95], [3, 0.93], [6, 0.92], [9, 1], [12, 1.08], [14.5, 1.05], [17, 0.92], [19, 0.8]],
  back: [[2, 0.96], [4.5, 0.84], [8, 0.95], [12.5, 1.12], [15, 1.1], [18, 0.88]],
  relief: (x, y, front) => {
    const a = Math.abs(x);
    if (front) return 0.1 * swell(a - 3.2, y - 12.8, 3.6, 3) - 0.07 * swell(x, y - 12.4, 1.1, 3.6) - 0.05 * swell(x, y - 6.5, 1, 3.5);
    return 0.1 * swell(a - 3.9, y - 12.4, 3, 4) - 0.15 * swell(x, y - 8.5, 1.3, 8);
  },
};
/** In a tunic's skirt or a robe, which hangs from the hips over the thighs and falls straight from their fullest part. */
const TORSO_SKIRT = new Fit({
  ...TRUNK,
  out: [[-14, 1.17], [-3, 1.17], [-1, 1.1], ...TRUNK.out.filter(([y]) => y > 0)],
  front: [[-14, 1.2], [-4, 1.16], [-1.5, 1.04], [0, 0.97], ...TRUNK.front.filter(([y]) => y > 0)],
  back: [[-14, 1.26], [-4, 1.26], [-1.5, 1.2], [0, 1.08], ...TRUNK.back.filter(([y]) => y > 0)],
  round: [[-14, 0.45], [-1, 0.5], [2, 0.75], [5, 1], [40, 1]],
});
/** In trousers: under the belt the trunk is the seat of them, and rounds off between the thighs that carry it on. */
const TORSO_SEAT = new Fit({
  ...TRUNK,
  out: [[-14, 0.3], [-4.5, 0.35], [-3.2, 0.62], [-1.5, 0.96], [0, 1.05], ...TRUNK.out.filter(([y]) => y > 0)],
  front: [[-14, 0.5], [-4, 0.62], [-2, 0.86], [0, 0.94], ...TRUNK.front.filter(([y]) => y > 0)],
  back: [[-14, 0.5], [-4, 0.7], [-2.5, 0.96], [-1, 1.06], [0.5, 1.03], ...TRUNK.back.filter(([y]) => y > 0)],
});

/** Arm: a wrist, a forearm fullest under the elbow, a slimmer elbow, the biceps, and the round of the shoulder. */
const ARM_SHAPE = {
  cx: 6.5, cz: 7, hw: 3.9, hd: 3.9, p: 2.4, rows: [0, 34, 34],
  out: [[3, 0.9], [6, 0.88], [7.5, 0.76], [9, 0.8], [12, 0.92], [14, 0.82], [16, 0.84], [18.5, 0.93], [20.5, 0.91], [23, 1], [26, 1.02], [29, 0.95], [33, 0.7]],
  front: [[3, 0.94], [6, 0.9], [7.5, 0.77], [9, 0.8], [12, 0.89], [14, 0.82], [16, 0.88], [18.5, 0.97], [20.5, 0.93], [23, 0.99], [26, 0.97], [29, 0.9], [33, 0.7]],
  back: [[3, 0.94], [6, 0.9], [7.5, 0.77], [9, 0.8], [12, 0.93], [14, 0.86], [16, 0.86], [18.5, 0.93], [20.5, 0.9], [23, 0.98], [26, 0.98], [29, 0.9], [33, 0.7]],
  inner: { at: 3, k: [[3, 0.92], [7.5, 0.84], [12, 0.9], [14, 0.86], [19, 0.92], [22, 1], [33, 1]] },
  // The shoulder falls away from its crown on every side: out over the arm, and in to where the neck's slope meets it.
  lift: (x, y, z) => ramp(21.5, 27, y) * (0.055 * Math.min(6.5, Math.max(0, x + 2)) ** 2 + 0.08 * Math.max(0, z * z - 1.5)),
};
const ARM = new Fit(ARM_SHAPE);
/** The same arm with a bare hand, which is left as the block sculptFist works on. */
const bareHand = (shape) => ({
  ...shape,
  ...Object.fromEntries(['out', 'front', 'back'].map((k) => [k, [[6.5, 1], ...shape[k].filter(([r]) => r > 7)]])),
  inner: { at: 3, k: [[6.5, 1], ...shape.inner.k.filter(([r]) => r > 7)] },
  round: [[6.5, 0], [7.5, 1]],
});
const ARM_BARE = new Fit(bareHand(ARM_SHAPE));
/**
 * An arm with no armour on it: a sleeve on the arm's own muscle, its bracer and shoulder leathers lying close. The
 * shoulder is painted a voxel wider than the arm from row 21 up: the arm fills out to meet it there and it is drawn in,
 * so the one runs into the other without a ledge.
 */
const ARM_PLAIN = new Fit(bareHand({
  ...ARM_SHAPE,
  hw: 3.5, hd: 3.5, proud: [[7, 1], [8, 0.6]],
  out: [[7.5, 0.76], [9, 0.8], [12, 0.92], [14, 0.8], [16, 0.83], [18.5, 0.97], [20.9, 1.12], [21.1, 0.96], [23, 1.05], [26, 1.08], [29, 0.98], [33, 0.7]],
  front: [[7.5, 0.77], [9, 0.8], [12, 0.9], [14, 0.8], [16, 0.87], [18.5, 1.02], [20.9, 1.12], [21.1, 0.89], [23, 0.98], [26, 1], [29, 0.9], [33, 0.7]],
  back: [[7.5, 0.77], [9, 0.8], [12, 0.95], [14, 0.84], [16, 0.85], [18.5, 0.97], [20.9, 1.1], [21.1, 0.87], [23, 0.97], [26, 1], [29, 0.9], [33, 0.7]],
  lift: (x, y, z) => ramp(21, 27, y) * (0.075 * Math.min(6.5, Math.max(0, x + 2.5)) ** 2 + 0.09 * Math.max(0, z * z - 1)),
}));

/**
 * Leg: a rounded boot with a lower toe, a slim ankle, the calf behind, the knee before, a thigh that fills out to the
 * hip. Its inner side comes in as it climbs, so the thighs meet under the body, and above the hip it closes in a round
 * that turns inside the trunk.
 */
const LEG_SHAPE = {
  cx: 6.5, cz: 6.5, hw: 3.9, hd: 3.9, p: 2.5, rows: [0, 35, 35],
  z0: [[0, 7.6], [3.5, 7.4], [6, 6.5]],
  out: [[0, 0.98], [3.5, 0.95], [5, 0.82], [8, 0.9], [10.5, 0.95], [13.5, 0.84], [15.5, 0.86], [19, 0.93], [23, 1], [26, 0.99], [29, 0.9], [31, 0.74], [35, 0.5]],
  front: [[0, 1], [3.5, 0.98], [5.5, 0.84], [9, 0.9], [13, 0.88], [15.5, 0.97], [17.5, 0.95], [21, 1], [26, 1], [29, 0.92], [32, 0.7], [35, 0.5]],
  back: [[0, 0.97], [3.5, 0.92], [5, 0.76], [8, 0.95], [10.5, 1.06], [13, 0.9], [15, 0.8], [18, 0.88], [23, 1], [27, 1.06], [29, 1], [32, 0.75], [35, 0.5]],
  inner: { at: 3, k: [[0, 0.96], [5, 0.88], [10, 0.94], [15, 0.9], [20, 0.98], [24, 1.15], [28, 1.38], [30, 1.3], [35, 0.9]] },
  lift: (x, y, z) => (y < 6 ? 0.16 * y * ramp(3.2, 7, z) : 0),
};
const LEG = new Fit(LEG_SHAPE);
/** A leg with no armour on it: seven voxels of cloth, its straps lying close. */
const LEG_BARE = new Fit({
  ...LEG_SHAPE,
  // All but the toe of the boot, which keeps its length: the feet are planted by it.
  hw: 3.5, hd: 3.5, proud: [[4, 1], [6, 0.6]],
  out: [[0, 0.96], [3.5, 0.92], [5, 0.78], [8, 0.9], [10.5, 0.97], [13.5, 0.82], [15.5, 0.82], [19, 0.93], [23, 1.02], [26, 1.02], [29, 0.9], [30.5, 0.66], [32, 0.4], [35, 0.3]],
  front: [[0, 1], [3.5, 0.96], [5.5, 0.8], [9, 0.88], [13, 0.86], [15.5, 0.97], [17.5, 0.94], [21, 1.05], [25, 1.03], [28, 0.95], [29.5, 0.84], [31, 0.64], [33, 0.35], [35, 0.3]],
  back: [[0, 0.97], [3.5, 0.9], [5, 0.74], [8, 1], [10.5, 1.14], [13, 0.92], [15, 0.78], [18, 0.9], [23, 1.06], [25.5, 1.2], [27.5, 1.26], [29, 1.16], [31, 0.8], [33, 0.4], [35, 0.3]],
  inner: { at: 3, k: [[0, 0.94], [5, 0.84], [10, 0.96], [15, 0.86], [19, 0.98], [22, 1.14], [25, 1.44], [28, 1.52], [29.5, 1.38], [31, 1], [35, 0.5]] },
});

/** The same leg under a robe, which hides the round of the thigh: held in, so the cloth hangs clear of it. */
const LEG_ROBED = new Fit({
  ...LEG_SHAPE,
  hw: 3.5, hd: 3.5, proud: [[4, 1], [6, 0.6]],
  out: [[0, 0.96], [3.5, 0.92], [5, 0.78], [8, 0.9], [10.5, 0.97], [13.5, 0.82], [15.5, 0.82], [19, 0.93], [21, 0.9], [23, 0.84], [28, 0.8], [30.5, 0.6], [32, 0.4], [35, 0.3]],
  front: [[0, 1], [3.5, 0.96], [5.5, 0.8], [9, 0.88], [13, 0.86], [15.5, 0.97], [17.5, 0.94], [20, 0.94], [22.5, 0.86], [28, 0.8], [30.5, 0.6], [33, 0.35], [35, 0.3]],
  back: [[0, 0.97], [3.5, 0.9], [5, 0.74], [8, 1], [10.5, 1.14], [13, 0.92], [15, 0.78], [18, 0.9], [22.5, 0.95], [28, 0.95], [31, 0.7], [33, 0.4], [35, 0.3]],
  inner: { at: 3, k: [[0, 0.94], [5, 0.84], [10, 0.96], [15, 0.86], [19, 0.98], [22, 1.14], [25, 1.44], [28, 1.52], [29.5, 1.38], [31, 1], [35, 0.5]] },
});

/** Helm: in to the skull at the sides, a rounded back, the brow and the crown domed, the jaw drawn in. Rows from the chin. */
const HEAD = new Fit({
  cx: 10, cz: 10, hw: 7, hd: 7, p: 2.5, rows: [-6, 30, 12],
  out: [[-4, 0.86], [0, 0.85], [3, 0.89], [6, 0.91], [9, 0.9], [11, 0.87], [13, 0.8]],
  front: [[-4, 0.9], [0, 0.88], [3, 0.9], [7, 0.92], [10, 0.89], [13, 0.82]],
  back: [[-4, 0.84], [0, 0.85], [3, 0.9], [7, 0.93], [10, 0.9], [13, 0.82]],
  // What stands on top of the crown (a toad's eyes, a comb) keeps the outline it was painted with.
  round: [[-4, 1], [12.5, 1], [15, 0], [30, 0]],
  lift: (x, y, z) => ramp(7, 14, y) * 0.036 * (Math.min(42, Math.max(5, x * x + z * z)) - 5),
});

/** Old limb rows (block layout) for each row of the human one: see ARM_MAP and LEG_MAP in hunterReal.js. */
function rowMap(map) {
  return (y) => {
    for (const [n0, o0, nSpan, oSpan] of map) if (y < n0 + nSpan) return y < n0 ? o0 : o0 + ((y - n0) * oSpan) / nSpan;
    const [n0, o0, , oSpan] = map[map.length - 1];
    return o0 + oSpan + (y - n0) * 0;
  };
}

/** Whether two painted voxels are the same material: painters jitter every voxel's shade a little. */
function same(a, b) {
  if (a === b) return true;
  if ((a ^ b) & GLOW) return false;
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return Math.abs(ar - br) + Math.abs(ag - bg) + Math.abs(ab - bb) < 22 + 0.12 * Math.min(ar + ag + ab, br + bg + bb);
}

const PAIRS = [[0, 1], [1, 2], [0, 2]];

/**
 * What a painter added to a block part, at double resolution. Where one colour steps diagonally past another, or a
 * raised edge climbs in stairs, the half voxel in the step takes the colour (or the air) of the side it belongs to, so
 * emblems, scales and trims come out as drawn curves and not as big squares. Checks and dots are left as they are.
 * `only(i)` says whether coarse voxel `i` is armour; the rest of `M` counts as something to stand on.
 */
export function fineArmor(M, only) {
  const { sx, sy, sz, data } = M;
  const E = new VoxelModel(sx * 2, sy * 2, sz * 2);
  const out = E.data;
  const ex = sx * 2;
  const exy = ex * sy * 2;
  const step = [1, sx, sx * sy];
  const nb = [0, 0, 0, 0, 0, 0];
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        const v = data[i];
        const mine = v && only(i);
        if (v && !mine) continue;
        nb[0] = x > 0 ? data[i - 1] : 0;
        nb[1] = x < sx - 1 ? data[i + 1] : 0;
        nb[2] = y > 0 ? data[i - step[1]] : 0;
        nb[3] = y < sy - 1 ? data[i + step[1]] : 0;
        nb[4] = z > 0 ? data[i - step[2]] : 0;
        nb[5] = z < sz - 1 ? data[i + step[2]] : 0;
        if (!v && !(nb[0] || nb[1] || nb[2] || nb[3] || nb[4] || nb[5])) continue;
        const base = x * 2 + ex * y * 2 + exy * z * 2;
        const thinX = !nb[0] && !nb[1];
        const thinY = !nb[2] && !nb[3];
        const thinZ = !nb[4] && !nb[5];
        for (let o = 0; o < 8; o++) {
          const s = [o & 1, (o >> 1) & 1, o >> 2];
          let col = v;
          if (v) {
            const open = (!thinX && !nb[s[0]]) + (!thinY && !nb[2 + s[1]]) + (!thinZ && !nb[4 + s[2]]);
            if (open >= 2) continue;
            for (const [a, b] of PAIRS) {
              const A = nb[a * 2 + s[a]];
              const B = nb[b * 2 + s[b]];
              if (!A || !B || same(A, v) || !same(A, B)) continue;
              const Ao = nb[a * 2 + 1 - s[a]];
              const Bo = nb[b * 2 + 1 - s[b]];
              if ((Ao && same(Ao, B)) || (Bo && same(Bo, A))) continue;
              // The body showing beside a plate is not a colour of the plate.
              if (!only(i + (s[a] ? step[a] : -step[a])) || !only(i + (s[b] ? step[b] : -step[b]))) continue;
              col = B;
              break;
            }
          } else {
            for (const [a, b] of PAIRS) {
              const A = nb[a * 2 + s[a]];
              const B = nb[b * 2 + s[b]];
              if (!A || !B || nb[a * 2 + 1 - s[a]] || nb[b * 2 + 1 - s[b]]) continue;
              const ia = i + (s[a] ? step[a] : -step[a]);
              const ib = i + (s[b] ? step[b] : -step[b]);
              if (!only(ia) || !only(ib) || (A | B) & GLOW) continue;
              col = B;
              break;
            }
            if (!col) continue;
          }
          out[base + s[0] + ex * s[1] + exy * s[2]] = (col & ~GEAR_BIT) | GEAR_BIT;
        }
      }
  return E;
}

/**
 * Where every voxel of a part's fine grid comes from: the voxel of the armour `E` and, failing that, of the body, as
 * indices (-1 for none). It depends on nothing but the shape of the part, so it is worked out once for each.
 * `toOld` maps a point of the human layout to the block layout the armour was painted on. `flip` works a left limb.
 */
const MAPS = new Map();
function mapOf(key, fit, B, E, toOld, flip, rowShift) {
  const id = `${key} ${B.sx} ${B.sy} ${B.sz} ${E.sx} ${E.sy} ${E.sz} ${rowShift}`;
  const known = MAPS.get(id);
  if (known) return known;
  const { sx, sy, sz } = B;
  const from = new Int32Array(sx * sy * sz).fill(-1);
  const body = new Int32Array(sx * sy * sz).fill(-1);
  const q = [0, 0, 0];
  const w = [0, 0, 0];
  const width = sx / 2;
  const at = (p, M) => {
    const x = Math.floor(p[0] * 2);
    const y = Math.floor(p[1] * 2);
    const z = Math.floor(p[2] * 2);
    return x < 0 || y < 0 || z < 0 || x >= M.sx || y >= M.sy || z >= M.sz ? -1 : x + M.sx * (y + M.sy * z);
  };
  for (let z = 0, i = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++, i++) {
        const X = (x + 0.5) / 2;
        fit.source(flip ? width - X : X, (y + 0.5) / 2 - rowShift, (z + 0.5) / 2, q);
        q[1] += rowShift;
        if (flip) q[0] = width - q[0];
        toOld(q, w);
        from[i] = at(w, E);
        body[i] = at(q, B);
      }
  const map = { from, body };
  MAPS.set(id, map);
  return map;
}

/** Lay the armour `E` (fineArmor) and the body `B` (refined, on the human layout) out on the fitted shape. */
function layOut(key, fit, B, E, toOld, { flip = false, rowShift = 0 } = {}) {
  const { from, body } = mapOf(key, fit, B, E, toOld, flip, rowShift);
  const R = new VoxelModel(B.sx, B.sy, B.sz);
  const out = R.data;
  // Which voxel of the painting each voxel shows, or -1: the surface (armorSurface.js) is drawn from there.
  const shown = new Int32Array(out.length).fill(-1);
  for (let i = 0; i < out.length; i++) {
    const v = from[i] >= 0 && E.data[from[i]];
    if (v) { out[i] = v; shown[i] = from[i]; } else if (body[i] >= 0) out[i] = B.data[body[i]];
  }
  const laid = out.slice();
  const width = B.sx / 2;
  const q = [0, 0, 0];
  R.fit = {
    E,
    /** The voxel of the painting that voxel `i` shows, or -1; and what the body wears under it. */
    shows: (i) => shown[i],
    under: (i) => (body[i] >= 0 ? B.data[body[i]] : 0),
    /** Where a corner of the fine grid lies in the painting, in its voxels. */
    back(x, y, z, w) {
      const X = x / 2;
      fit.source(flip ? width - X : X, y / 2 - rowShift, z / 2, q);
      q[1] += rowShift;
      if (flip) q[0] = width - q[0];
      toOld(q, w);
      w[0] *= 2;
      w[1] *= 2;
      w[2] *= 2;
    },
    /** The head in a helm is part of the layout; what is worked over after that (a strap, a glove's fingers) is not. */
    accept() { laid.set(out); },
    settle() { for (let i = 0; i < out.length; i++) if (out[i] !== laid[i] && out[i]) shown[i] = -2; },
  };
  return R;
}

/** How far apart, in fine voxels, two plates may lie and still be held together by the padding between them. */
const PADDING = 3;
/** How thick the wall of a boot or a legging is left round its opening, and the least that is left of its floor. */
const WALL = 3;
/** The openings of a cuirass, in fine voxels from its middle and its belt: for the neck, and for an arm on each side. */
const NECK = { rx: 8, rz: 7.5, y0: 26 };
const ARMHOLE = { y: 28, ry: 7, rz: 5.5, deep: 5 };

/**
 * A fitted part with nobody in it: the armour alone, as it lies on the ground. The skin, the hair and the clothes that
 * the body showed past it are gone. Plates are often laid on with a gap between them, so where armour is close on both
 * sides the padding under it stays, dark, and holds them in place. `R` is left whole.
 *
 * `part` is what it was worn on. A `head` leaves the helm open inside; an `arm` keeps a gauntlet's fingers, which were
 * worked after it was painted; a `leg` leaves the boot or legging open at the top; a `torso` keeps its padding, and is
 * open for the neck and the arms (`oy` is the row of the belt).
 */
export function hollow(R, part, oy = 0) {
  const { sx, sy, sz, data, fit } = R;
  const A = new VoxelModel(sx, sy, sz);
  const n = data.length;
  const lay = sx * sy;
  const mine = new Uint8Array(n);
  let solid = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const from = data[i] ? fit.shows(i) : -1;
    if (from < 0 && !(part === 'arm' && from === -2)) continue;
    A.data[i] = data[i];
    mine[i] = 1;
    if (data[i] & GLOW) continue;
    solid++;
    for (let c = 0; c < 3; c++) sum[c] += (data[i] >> (16 - 8 * c)) & 255;
  }
  if (!solid) return A;
  const [r, g, b] = sum.map((v) => Math.round((v / solid) * 0.4));
  const padding = (r << 16) | (g << 8) | b;
  // Grown by PADDING and drawn back by it: what that adds is the gaps between plates, and nothing past their ends.
  const step = (from, grow) => {
    const to = from.slice();
    for (let z = 0, i = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, i++) {
      if (from[i] === grow) continue;
      if ((x > 0 && from[i - 1] === grow) || (x < sx - 1 && from[i + 1] === grow) || (y > 0 && from[i - sx] === grow) || (y < sy - 1 && from[i + sx] === grow) || (z > 0 && from[i - lay] === grow) || (z < sz - 1 && from[i + lay] === grow)) to[i] = grow;
    }
    return to;
  };
  let near = mine;
  for (let k = 0; k < PADDING; k++) near = step(near, 1);
  for (let k = 0; k < PADDING; k++) near = step(near, 0);
  for (let i = 0; i < n; i++) if (near[i] && data[i] && !A.data[i]) A.data[i] = padding;
  if (part === 'torso') openCuirass(R, A, mine, padding, oy);
  if (part === 'arm' || part === 'leg') joinPlates(R, A, padding);
  if (part === 'head') hangJaw(A, padding);
  if (part === 'leg') openTop(A);
  return A;
}

/** The padding of a cuirass is whole where plates stand round it; then the holes for the neck and the arms are cut. */
function openCuirass({ sx, sy, sz, data }, A, mine, padding, oy) {
  const lay = sx * sy;
  const y0 = oy * 2;
  const reach = (i, d, k) => { for (let t = 1; t <= k; t++) if (mine[i + d * t]) return 1; return 0; };
  const cx = sx / 2;
  const cz = sz / 2;
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) {
    // How wide the piece is here: an arm goes in at its edge.
    let half = 0;
    for (let x = 0; x < sx; x++) if (mine[x + sx * y + lay * z]) half = Math.max(half, Math.abs(x + 0.5 - cx));
    for (let x = 0; x < sx; x++) {
      const i = x + sx * y + lay * z;
      const dx = x + 0.5 - cx;
      const dz = z + 0.5 - cz;
      const h = y + 0.5 - y0;
      const neck = h > NECK.y0 && Math.hypot(dx / NECK.rx, dz / NECK.rz) < 1;
      const arm = Math.abs(dx) > half - ARMHOLE.deep && Math.hypot((h - ARMHOLE.y) / ARMHOLE.ry, dz / ARMHOLE.rz) < 1;
      if (neck || arm) A.data[i] = 0;
      else if (data[i] && !A.data[i] && reach(i, -1, x) + reach(i, 1, sx - 1 - x) + reach(i, -lay, z) + reach(i, lay, sz - 1 - z) > 2) A.data[i] = padding;
    }
  }
}

/** The separate pieces of a model, the largest first: its voxels and the rows it spans. */
export function pieces({ sx, sy, sz, data }) {
  const lay = sx * sy;
  const seen = new Uint8Array(data.length);
  const out = [];
  for (let from = 0; from < data.length; from++) {
    if (!data[from] || seen[from]) continue;
    const piece = { cells: [], lo: sy, hi: 0 };
    const stack = [from];
    seen[from] = 1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % sx;
      const y = Math.floor(i / sx) % sy;
      const z = Math.floor(i / lay);
      piece.cells.push(i);
      piece.lo = Math.min(piece.lo, y);
      piece.hi = Math.max(piece.hi, y);
      for (let c = Math.max(0, z - 1); c <= Math.min(sz - 1, z + 1); c++) for (let b = Math.max(0, y - 1); b <= Math.min(sy - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(sx - 1, x + 1); a++) {
        const j = a + sx * b + lay * c;
        if (data[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
      }
    }
    out.push(piece);
  }
  return out.sort((a, b) => b.cells.length - a.cells.length);
}

/** Plates that only the limb held together, a shoulder over a bracer or a cuff over a boot: a dark sleeve joins them. */
function joinPlates({ sx, sy, sz, data }, A, padding) {
  const [main, ...rest] = pieces(A);
  for (const p of rest) {
    if (p.cells.length < 40) continue;
    const ends = [Math.min(main.hi, p.hi), Math.max(main.lo, p.lo)].sort((a, b) => a - b);
    for (let z = 0; z < sz; z++) for (let y = Math.max(0, ends[0] - 1); y <= Math.min(sy - 1, ends[1] + 1); y++) for (let x = 0; x < sx; x++) {
      const i = x + sx * y + sx * sy * z;
      if (data[i] && !A.data[i]) A.data[i] = padding;
    }
  }
}

/** A piece of a helm that only the chin or the hair held, a lower jaw say, hangs from the rest by a strap on each side. */
function hangJaw(A, padding) {
  const { sx, sy, data } = A;
  const lay = sx * sy;
  const at = (i) => [i % sx, Math.floor(i / sx) % sy, Math.floor(i / lay)];
  const [main, ...rest] = pieces(A);
  for (const p of rest) {
    if (p.cells.length < 40) continue;
    for (const side of [0, 1]) {
      const mine = (i) => (i % sx >= sx / 2 ? 1 : 0) === side;
      const to = main.cells.filter(mine).map(at);
      let best = Infinity;
      let a = null;
      let b = null;
      for (const i of p.cells.filter(mine)) {
        const q = at(i);
        for (const t of to) {
          const d = (t[0] - q[0]) ** 2 + (t[1] - q[1]) ** 2 + (t[2] - q[2]) ** 2;
          if (d < best) { best = d; a = q; b = t; }
        }
      }
      if (!a) continue;
      const steps = Math.ceil(Math.sqrt(best)) * 2;
      for (let k = 0; k <= steps; k++) {
        const [x, y, z] = a.map((v, c) => Math.round(v + ((b[c] - v) * k) / steps));
        for (let c = 0; c < 2; c++) for (let d = 0; d < 2; d++) if (!A.get(x, y + c, z - d)) A.set(x, y + c, z - d, padding);
      }
    }
  }
}

/** Take the round end off the top of a boot or a legging, and what filled it, down to its floor. */
function openTop(A) {
  const { sx, sy, sz, data } = A;
  const lay = sx * sy;
  const area = new Int32Array(sy);
  for (let i = 0; i < data.length; i++) if (data[i]) area[Math.floor(i / sx) % sy]++;
  let top = sy - 1;
  while (top > 0 && !area[top]) top--;
  let floor = 0;
  while (floor < top && !area[floor]) floor++;
  while (top > floor + 8 && area[top] < 0.8 * Math.max(...area.subarray(top - 6, top))) top--;
  // The well narrows as it goes down: a place is cut only where the row above was, and WALL in from the outside.
  let well = null;
  for (let y = sy - 1; y >= floor; y--) {
    if (y > top) { for (let z = 0; z < sz; z++) data.fill(0, sx * y + lay * z, sx * y + lay * z + sx); continue; }
    if (y < floor + WALL) break;
    const row = new Uint8Array(sx * sz);
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      if (well && !well[x + sx * z]) continue;
      let deep = 1;
      for (let dz = -WALL; dz <= WALL && deep; dz++) for (let dx = -WALL; dx <= WALL && deep; dx++) {
        if (dx * dx + dz * dz > WALL * WALL + 1) continue;
        if (x + dx < 0 || z + dz < 0 || x + dx >= sx || z + dz >= sz || !data[x + dx + sx * y + lay * (z + dz)]) deep = 0;
      }
      row[x + sx * z] = deep;
    }
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) if (row[x + sx * z]) data[x + sx * y + lay * z] = 0;
    well = row;
  }
}

/**
 * Tie loose work to the piece: a wing, a fin or a stud painted a voxel or two clear of the armour hangs in the air on a
 * close look. The shortest way from it to the armour is filled in its own colour, a little darker, as its fixing.
 */
export function tieLoose(M, before, most = 4) {
  const { sx, sy, sz, data } = M;
  const seen = new Uint8Array(data.length);
  const todo = [];
  const visit = (i, each) => {
    const x = i % sx;
    const y = Math.floor(i / sx) % sy;
    const z = Math.floor(i / (sx * sy));
    for (let dz = z ? -1 : 0; dz <= (z < sz - 1 ? 1 : 0); dz++)
      for (let dy = y ? -1 : 0; dy <= (y < sy - 1 ? 1 : 0); dy++)
        for (let dx = x ? -1 : 0; dx <= (x < sx - 1 ? 1 : 0); dx++) each(i + dx + sx * (dy + sy * dz), Math.abs(dx) + Math.abs(dy) + Math.abs(dz) === 1);
  };
  const flood = (s, list) => {
    seen[s] = 1;
    todo.push(s);
    while (todo.length) {
      const i = todo.pop();
      list?.push(i);
      visit(i, (k) => { if (data[k] && !seen[k]) { seen[k] = 1; todo.push(k); } });
    }
  };
  for (let i = 0; i < data.length; i++) if (data[i] && data[i] === before[i] && !seen[i]) flood(i);
  const loose = [];
  for (let i = 0; i < data.length; i++) {
    if (!data[i] || seen[i]) continue;
    const list = [];
    flood(i, list);
    loose.push(list);
  }
  for (const list of loose) {
    const own = new Set(list);
    const from = new Map(list.map((i) => [i, -1]));
    let edge = list;
    let hit = -1;
    for (let step = 0; step <= most && hit < 0 && edge.length; step++) {
      const next = [];
      for (const i of edge) {
        if (hit >= 0) break;
        visit(i, (k, straight) => {
          if (!straight || hit >= 0 || from.has(k)) return;
          if (data[k] && !own.has(k)) { hit = i; return; }
          from.set(k, i);
          next.push(k);
        });
      }
      edge = next;
    }
    if (hit < 0) continue;
    const path = [];
    for (let i = hit; from.get(i) !== -1; i = from.get(i)) path.push(i);
    let root = hit;
    while (from.get(root) !== -1) root = from.get(root);
    const v = (data[root] & ~0xffffff & ~GLOW) | shade(data[root] & 0xffffff, 0.8);
    for (const i of path) data[i] = v;
  }
}

const changed = (M, before) => (i) => M.data[i] !== before[i];

/** A chest piece `T` painted over `before`, with the refined human torso `B`; `oy` is the row of the belt. */
export function fitTorso(T, before, B, oy, squeeze, lining = 0x1c1612, bare = '') {
  tieLoose(T, before);
  const E = fineArmor(T, changed(T, before));
  const R = layOut(`torso ${squeeze} ${bare}`, { seat: TORSO_SEAT, skirt: TORSO_SKIRT }[bare] ?? TORSO, B, E, (q, w) => {
    w[0] = 13 + (q[0] - 13) / squeeze;
    w[1] = q[1];
    w[2] = q[2];
  }, { rowShift: oy });
  lineCollar(R, (oy + 13) * 2, (oy + 21) * 2, lining);
  return R;
}

/** Fill the gap between a cuirass's neckline and the neck with dark cloth, so no plate stands off the body as a rim. */
function lineCollar(R, y0, y1, color) {
  const { sx, sy, sz, data } = R;
  const open = new Uint8Array(sx * sz);
  const todo = [];
  for (let y = y0; y < Math.min(sy, y1); y++) {
    // Whatever air at this level cannot be reached from outside the body is inside the collar.
    open.fill(0);
    const visit = (x, z) => {
      if (x < 0 || z < 0 || x >= sx || z >= sz) return;
      const k = x + sx * z;
      if (open[k] || data[x + sx * (y + sy * z)]) return;
      open[k] = 1;
      todo.push(k);
    };
    for (let x = 0; x < sx; x++) { visit(x, 0); visit(x, sz - 1); }
    for (let z = 0; z < sz; z++) { visit(0, z); visit(sx - 1, z); }
    while (todo.length) {
      const k = todo.pop();
      const x = k % sx;
      const z = (k - x) / sx;
      visit(x + 1, z);
      visit(x - 1, z);
      visit(x, z + 1);
      visit(x, z - 1);
    }
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) if (!open[x + sx * z] && !data[x + sx * (y + sy * z)]) data[x + sx * (y + sy * z)] = shade(color, 0.92 + 0.12 * ((x + z + y) & 1)) | (1 << 24);
  }
}

export function fitArm(A, before, B, side, map, bareHand, plain = false) {
  tieLoose(A, before);
  const E = fineArmor(A, changed(A, before));
  const row = rowMap(map);
  return layOut(`arm ${side} ${bareHand} ${plain}`, plain && bareHand ? ARM_PLAIN : bareHand ? ARM_BARE : ARM, B, E, (q, w) => {
    w[0] = q[0];
    w[1] = row(q[1]);
    w[2] = q[2];
  }, { flip: side < 0 });
}

export function fitLeg(L, before, B, side, map, bare = '') {
  tieLoose(L, before);
  const E = fineArmor(L, changed(L, before));
  const row = rowMap(map);
  return layOut(`leg ${side} ${bare}`, { cloth: LEG_BARE, robe: LEG_ROBED }[bare] ?? LEG, B, E, (q, w) => {
    w[0] = q[0];
    w[1] = row(q[1]);
    w[2] = q[2];
  }, { flip: side < 0 });
}

/**
 * A visor, mask or nose guard is painted a voxel or two in front of the face. Close it to the face behind, and where a
 * mask covers the whole width of a level, close it round the cheek to the helm's side, so no eye looks out past it.
 */
function seatMask(H, before, rowY0) {
  const at = (x, y, z) => { const i = H.idx(x, y, z); return H.data[i] && H.data[i] !== before[i] ? H.data[i] : 0; };
  const dim = (v, f) => (v & ~0xffffff & ~GLOW) | shade(v & 0xffffff, f);
  for (let y = rowY0; y < rowY0 + 13; y++) {
    const face = new Int32Array(H.sx);
    for (let x = 3; x < 17; x++) {
      let z = 19;
      while (z > 14 && !at(x, y, z)) z--;
      if (z < 15) continue;
      face[x] = H.data[H.idx(x, y, z)];
      if (z < 19) for (let k = z - 1; k > 15 && !H.has(x, y, k); k--) if (z - k <= 2) H.data[H.idx(x, y, k)] = dim(face[x], 0.72);
    }
    for (const [edge, wall] of [[4, 3], [15, 16]]) {
      if (!face[edge]) continue;
      let z = 15;
      while (z > 9 && !at(wall, y, z)) z--;
      if (z <= 9) continue;
      const side = H.data[H.idx(wall, y, z)];
      for (let k = z + 1; k <= 16; k++) if (!H.has(wall, y, k)) H.data[H.idx(wall, y, k)] = k < 16 ? dim(side, 0.96) : dim(face[edge], 0.86);
    }
  }
}

/**
 * A helm `H` painted over `before`, set on the sculpted head `K` (hunterHead.js), which keeps its own shape. Whatever
 * of the head, the ears or the hair would come out past the helm is under it instead.
 */
export function fitHelm(H, before, K, rowY0, isHair = () => false) {
  seatMask(H, before, rowY0);
  tieLoose(H, before);
  // A hat's brim is a shelf all round the head: the notches where its disc meets the head's corners are closed, and
  // what is above it is in the hat, so no hair comes out through the brim or the crown.
  let brim = Infinity;
  for (let y = rowY0 + 8; y < rowY0 + 14 && brim === Infinity; y++) if ([[2, 10], [17, 10], [10, 3], [10, 16]].every(([x, z]) => H.has(x, y, z)) && H.has(10, y + 1, 10) && H.data[H.idx(10, y + 1, 10)] !== before[H.idx(10, y + 1, 10)]) brim = y;
  if (brim < Infinity) for (let z = 1; z < H.sz - 1; z++) for (let x = 1; x < H.sx - 1; x++) if (Math.abs(x - 9.5) > 4 && Math.abs(z - 9.5) > 4 && !H.has(x, brim, z) && H.has(x - 1, brim, z) && H.has(x + 1, brim, z)) H.data[H.idx(x, brim, z)] = H.data[H.idx(x + 1, brim, z)];
  const E = fineArmor(H, changed(H, before));
  const none = new VoxelModel(E.sx, E.sy, E.sz);
  const R = layOut('head', HEAD, none, E, (q, w) => {
    w[0] = q[0];
    w[1] = q[1];
    w[2] = q[2];
  }, { rowShift: rowY0 });
  const { sx, sy, sz } = R;
  // The head shows where it was the outermost thing in the block layout, and is under the helm everywhere else. Its own
  // shape stands a little past the block in places (a nose, an ear) and past the drawn-in helm in others.
  const own = new Uint8Array(R.data.length);
  const q = [0, 0, 0];
  const hx = H.sx;
  const hy = H.sy;
  const cover = (X, Y, Z) => {
    const x = Math.floor(X);
    const y = Math.floor(Y);
    const z = Math.floor(Z);
    if (x < 0 || y < 0 || z < 0 || x >= hx || y >= hy || z >= H.sz) return 0;
    const i = x + hx * (y + hy * z);
    return H.data[i] ? (H.data[i] === before[i] ? 1 : 2) : 0;
  };
  for (let y = 0; y < sy; y++)
    for (let z = 0; z < sz; z++)
      for (let x = 0; x < sx; x++) {
        const i = R.idx(x, y, z);
        if (R.data[i] || !K.data[i]) continue;
        HEAD.source((x + 0.5) / 2, (y + 0.5) / 2 - rowY0, (z + 0.5) / 2, q);
        const Y = q[1] + rowY0;
        if (Y > brim - 0.75 && Math.max(Math.abs(q[0] - 10), Math.abs(q[2] - 10)) > 4.4) continue;
        if (Y > brim) continue;
        const my = Math.min(Y, rowY0 + 6);
        const dx = 10 - q[0];
        const dy = my - Y;
        const dz = 10 - q[2];
        const d = Math.hypot(dx, dy, dz) || 1;
        let first = 0;
        for (let t = 0; t < d && !first; t += 0.5) first = cover(q[0] + (dx / d) * t, Y + (dy / d) * t, q[2] + (dz / d) * t);
        if (first !== 2) {
          R.data[i] = K.data[i];
          own[i] = 1;
        }
      }
  // At the back a helm comes down to the hairline: no thin line of hair between its edge and the neck, nor a fleck of it
  // in the middle. Hair that hangs out below by more than that is left hanging.
  const hair = (x, y, z) => y >= 0 && own[R.idx(x, y, z)] && isHair(R.data[R.idx(x, y, z)] & 0xffffff);
  const rim = (x, y, z) => {
    for (let r = 0; r < 4; r++)
      for (let dy = 1; dy < 3; dy++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !R.has(x + dx, y + dy, z + dz)) continue;
            const i = R.idx(x + dx, y + dy, z + dz);
            if (!own[i] && !(R.data[i] & GLOW)) return R.data[i];
          }
    return 0;
  };
  for (let z = 0; z < 18; z++)
    for (let x = 0; x < sx; x++)
      for (let y = sy - 3; y >= 0; y--) {
        if (!hair(x, y, z) || hair(x, y + 1, z)) continue;
        let n = 1;
        while (n < 6 && hair(x, y - n, z)) n++;
        const lid = n < 6 ? rim(x, y, z) : 0;
        if (lid) for (let k = 0; k < n; k++) { R.data[R.idx(x, y - k, z)] = lid; own[R.idx(x, y - k, z)] = 0; }
      }
  R.fit.accept();
  return R;
}

/**
 * A relic helm is sculpted as a round casque wide enough for any head. Draw it in to the skull: close at the temples,
 * in to the jaw and the nape, the crown low on the head. The beast on its brow and its fins ride along unchanged.
 */
const CASQUE = {
  r: 0.2304,
  side: table([[0, 0.74], [0.06, 0.77], [0.12, 0.83], [0.2, 0.87], [0.3, 0.88]], 0, 0.45, 0.01),
  front: table([[0, 0.9], [0.2, 0.94], [0.3, 0.92]], 0, 0.45, 0.01),
  back: table([[0, 0.72], [0.06, 0.78], [0.12, 0.88], [0.2, 0.91], [0.3, 0.9]], 0, 0.45, 0.01),
};
export function fitCasque(group) {
  group.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const on = Math.min(1, CASQUE.r / Math.max(1e-6, Math.hypot(x, z)));
      pos.setXYZ(i, x + x * on * (CASQUE.side(y) - 1), y - Math.max(0, Math.min(0.43, y) - 0.24) * 0.1, z + z * on * ((z >= 0 ? CASQUE.front(y) : CASQUE.back(y)) - 1));
    }
    pos.needsUpdate = true;
    o.geometry.computeBoundingBox();
    o.geometry.computeBoundingSphere();
  });
}

/**
 * Close a joint. The piece above a joint row gets a rounded end below it, and the piece below one above it, both drawn
 * from the ring of armour at the joint, so a bent knee or elbow shows a round joint and not two square ends.
 * `slim` thins the lower one, for a wrist that goes into a bare fist. `R` is the whole limb; the piece keeps rows y0..y1
 * and is given caps at those of its ends that `caps` names. `hand` is the limb with its bare hand sculpted (`M`) and the
 * wrist's row (`y`).
 */
export function limbPiece(R, y0, y1, caps, axis, slim = 1, hand = null) {
  const { sx, sy, sz, data } = R;
  const P = new VoxelModel(sx, sy, sz);
  const lay = sx;
  for (let z = 0; z < sz; z++) for (let y = Math.max(0, y0); y < Math.min(sy, y1); y++) for (let x = 0; x < sx; x++) P.data[x + lay * (y + sy * z)] = data[x + lay * (y + sy * z)];
  const [ax, az] = axis;
  const REACH = 6;
  for (const end of caps) {
    // Sampled from the piece's own last row, so a joint shows what the armour there is made of.
    const from = end === 'top' ? y1 - 1 : y0;
    const dir = end === 'top' ? 1 : -1;
    // At the wrist it lies well inside the hand, whose surface is not the block's.
    const wrist = hand && (end === 'top' ? y1 : y0) === hand.y;
    const over = wrist ? hand.M.data : data;
    for (let k = 1; k <= REACH; k++) {
      const y = from + dir * k;
      if (y < 0 || y >= sy) break;
      // The lower piece's end is the smaller of the two, well inside the upper one's, so a bent joint shows one surface.
      const s = (end === 'bottom' ? slim * 0.86 : 0.64) * Math.sqrt(1 - (k / (REACH + 1)) ** 2);
      for (let z = 0; z < sz; z++)
        for (let x = 0; x < sx; x++) {
          const fx = Math.floor(ax + (x + 0.5 - ax) / s);
          const fz = Math.floor(az + (z + 0.5 - az) / s);
          if (fx < 0 || fz < 0 || fx >= sx || fz >= sz) continue;
          const v = data[fx + lay * (from + sy * fz)];
          if (!v || v & GLOW) continue;
          // Only where the neighbour covers it while the limb is straight: a wide cuff does not come out through the fist.
          const i = x + lay * (y + sy * z);
          if (!(over[i] && x > 0 && x < sx - 1 && z > 0 && z < sz - 1 && over[i - 1] && over[i + 1] && over[i - lay * sy] && over[i + lay * sy])) continue;
          if (wrist && !(x > 1 && x < sx - 2 && z > 1 && z < sz - 2 && over[i - 2] && over[i + 2] && over[i - 2 * lay * sy] && over[i + 2 * lay * sy] && over[i + 1 + lay * sy] && over[i + 1 - lay * sy] && over[i - 1 + lay * sy] && over[i - 1 - lay * sy])) continue;
          P.data[x + lay * (y + sy * z)] = v;
        }
    }
  }
  return P;
}

/**
 * The row a limb is parted at. A cuff or boot top that lies just over the joint belongs to the gauntlet or boot it
 * finishes: left on the upper piece, the lower one would come up through it as soon as the joint bends.
 */
export function partingRow(R, joint, reach = 5) {
  const area = (y) => {
    let n = 0;
    for (let z = 0; z < R.sz; z++) for (let x = 0; x < R.sx; x++) if (R.has(x, y, z)) n++;
    return n;
  };
  let here = area(joint);
  for (let y = joint; y < joint + reach && y + 1 < R.sy; y++) {
    const above = area(y + 1);
    if (above > 0 && here > above * 1.22) return y + 1;
    here = above;
  }
  return joint;
}

/**
 * Fingers and a thumb for a gauntlet or glove. The painted fist keeps its shape and colours; the partings between the
 * four fingers are cut one voxel deep up its outer side, underneath and round to the palm, the knuckles are lit, and
 * the thumb lies across the front in the glove's own colour.
 */
export function sculptGauntlet(R, side) {
  const { sx, sz } = R;
  const fx = (x) => (side > 0 ? x : sx - 1 - x);
  const at = (x, y, z) => (x < 0 || z < 0 || x >= sx || z >= sz || y < 0 ? 0 : R.data[R.idx(fx(x), y, z)]);
  const put = (x, y, z, v) => { if (x >= 0 && z >= 0 && x < sx && z < sz && y >= 0) R.data[R.idx(fx(x), y, z)] = v; };
  const tint = (x, y, z, f) => { const v = at(x, y, z); if (v && !(v & GLOW)) put(x, y, z, (v & ~0xffffff) | shade(v & 0xffffff, f)); };
  // The hand's own extent, at the middle of the fist.
  let z0 = sz;
  let z1 = -1;
  for (let z = 0; z < sz; z++) for (let x = 8; x < 18; x++) if (at(x, 9, z)) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  if (z1 - z0 < 8) return R;
  const len = z1 - z0 + 1;
  const top = 12;
  const clear = [];
  for (let k = 1; k < 4; k++) {
    const z = z0 + Math.round((len * k) / 4 - 0.5);
    for (let y = 0; y <= top; y++)
      for (let x = 0; x < sx; x++) {
        if (!at(x, y, z)) continue;
        const outer = !at(x + 1, y, z) && x > 13 && y <= top - 3;
        const palm = !at(x - 1, y, z) && x < 12 && y <= top - 2;
        const under = !at(x, y - 1, z);
        if (outer || palm || under) clear.push([x, y, z]);
      }
  }
  for (const [x, y, z] of clear) {
    // The parting's floor is what lay under the skin of the glove, in its shade.
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]]) tint(x + dx, y + dy, z, 0.9);
  }
  for (const [x, y, z] of clear) {
    const inside = (at(x - 1, y, z) ? 1 : 0) + (at(x + 1, y, z) ? 1 : 0) + (at(x, y + 1, z) ? 1 : 0);
    if (inside) put(x, y, z, 0);
  }
  // Knuckles: the head of each finger, one voxel proud on the back of the hand.
  for (let f = 0; f < 4; f++) {
    const za = z0 + Math.round((len * f) / 4) + 1;
    const zb = z0 + Math.round((len * (f + 1)) / 4) - 2;
    for (let z = za; z <= zb; z++)
      for (let x = sx - 2; x > 12; x--) {
        const v = at(x, top - 2, z);
        if (!v) continue;
        if (!(v & GLOW)) for (const y of [top - 3, top - 2]) put(x + 1, y, z, (v & ~0xffffff) | shade(v & 0xffffff, 1.08));
        break;
      }
  }
  // Thumb.
  for (let k = 0; k < 6; k++) {
    const y = top - Math.floor(k * 0.7);
    const x = 9 + k;
    for (let w = 0; w < 3; w++)
      for (let z = sz - 2; z > (z0 + z1) / 2; z--) {
        const v = at(x, y - w, z);
        if (!v) continue;
        if (!(v & GLOW)) put(x, y - w, z + 1, (v & ~0xffffff) | shade(v & 0xffffff, w === 2 ? 0.82 : k === 5 ? 1.1 : 1.02));
        break;
      }
  }
  return R;
}

/* ------------------------------------------------------------------ */
/* Surface                                                             */
/* ------------------------------------------------------------------ */

/**
 * How filled the space round each voxel is (0 open air, 1 deep inside), averaged over `2r+1` voxels each way. With `into`
 * and a band of rows, only those rows are worked out and written over it.
 */
export function density(R, r = 2, into = null, y0 = 0, y1 = R.sy) {
  const { sx, sz, data } = R;
  const lay = sx * R.sy;
  const D = into ?? new Float32Array(data.length);
  const lo = Math.max(0, y0 - r);
  const h = Math.min(R.sy, y1 + r) - lo;
  let a = new Float32Array(sx * h * sz);
  for (let z = 0, i = 0; z < sz; z++) for (let k = sx * lo + lay * z, e = k + sx * h; k < e; k++, i++) if (data[k]) a[i] = 1;
  let b = new Float32Array(a.length);
  const n = 2 * r + 1;
  const pass = (len, stride, count, first) => {
    for (let k = 0; k < count; k++) {
      const o = first(k);
      let sum = 0;
      for (let t = 0; t < Math.min(r, len); t++) sum += a[o + t * stride];
      for (let t = 0; t < len; t++) {
        if (t + r < len) sum += a[o + (t + r) * stride];
        if (t - r - 1 >= 0) sum -= a[o + (t - r - 1) * stride];
        b[o + t * stride] = sum / n;
      }
    }
    [a, b] = [b, a];
  };
  pass(sx, 1, h * sz, (k) => k * sx);
  pass(h, sx, sx * sz, (k) => (k % sx) + sx * h * Math.floor(k / sx));
  pass(sz, sx * h, sx * h, (k) => k);
  for (let z = 0; z < sz; z++)
    for (let y = Math.max(0, y0); y < Math.min(R.sy, y1); y++) {
      const o = sx * (y - lo + h * z);
      D.set(a.subarray(o, o + sx), sx * y + lay * z);
    }
  return D;
}

/** 1 metal or shell that shines, 0.45 leather and hide, 0 cloth: by how the painter coloured it. */
function shine(c) {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const sat = mx ? (mx - mn) / mx : 0;
  if (sat < 0.24 && mx > 84) return 1;
  // Gold, brass and copper.
  if (r > 150 && r > b * 1.35 && g > b && g < r) return 1;
  return 0.5;
}

/**
 * Light and wear worked into the armour's surface once it has its shape: hollows and the foot of every raised plate
 * fall into shade, rims catch the light, each band of trim is rounded (lit along its top, shaded along its foot), and
 * metal carries a soft gleam where it turns up toward the sky.
 */
export function finishArmor(R, D, cloth = false) {
  const { sx, sy, sz, data } = R;
  const src = data.slice();
  const xy = sx * sy;
  for (let z = 1; z < sz - 1; z++)
    for (let y = 1; y < sy - 1; y++)
      for (let x = 1; x < sx - 1; x++) {
        const i = x + sx * (y + sy * z);
        const v = src[i];
        if (!v || !(v & GEAR_BIT) || v & GLOW) continue;
        const xp = src[i + 1];
        const xm = src[i - 1];
        const yp = src[i + sx];
        const ym = src[i - sx];
        const zp = src[i + xy];
        const zm = src[i - xy];
        if (xp && xm && yp && ym && zp && zm) continue;
        const c = v & 0xffffff;
        const s = cloth ? 0.25 : shine(c);
        // A flat face reads 0.6 here, a rim less, a hollow more.
        let f = 1 + (0.6 - D[i]) * (0.55 + 0.5 * s);
        if (yp && !same(yp, v)) f *= 1.05 + 0.08 * s;
        if (ym && !same(ym, v)) f *= 0.93 - 0.07 * s;
        // Which way the surface faces, from how the space round it fills.
        const gx = D[i - 1] - D[i + 1];
        const gy = D[i - sx] - D[i + sx];
        const gz = D[i - xy] - D[i + xy];
        const len = Math.hypot(gx, gy, gz);
        if (len > 0.02) {
          const up = gy / len;
          const side = Math.abs(gx) / len;
          // Leaning a little up and out: where a rounded plate would mirror the sky.
          const g = Math.max(0, up * 0.62 + side * 0.4 + (gz / len) * 0.55);
          f *= 1 + s * 0.2 * g * g * g;
          if (up < 0) f *= 1 + up * 0.16;
        }
        data[i] = (v & ~0xffffff) | shade(c, Math.max(0.55, Math.min(1.4, f)));
      }
  return R;
}

/** Turn a built mesh's face normals part way toward the lie of the surface, so rounded armour is lit as a round thing. */
export function softenNormals(geometry, D, { sx, sy, sz }, ox, oy, oz, size, k = 0.85) {
  if (!geometry) return;
  const pos = geometry.attributes.position.array;
  const nor = geometry.attributes.normal.array;
  const xy = sx * sy;
  const lim = (v, n) => (v < 1 ? 1 : v > n - 2 ? n - 2 : v);
  for (let i = 0; i < pos.length; i += 3) {
    // Just inside the face, so both sides of a corner read the same place.
    const x = lim(Math.floor(pos[i] / size + ox - nor[i] * 0.5), sx);
    const y = lim(Math.floor(pos[i + 1] / size + oy - nor[i + 1] * 0.5), sy);
    const z = lim(Math.floor(pos[i + 2] / size + oz - nor[i + 2] * 0.5), sz);
    const q = x + sx * (y + sy * z);
    const gx = D[q - 1] - D[q + 1];
    const gy = D[q - sx] - D[q + sx];
    const gz = D[q - xy] - D[q + xy];
    const l = Math.hypot(gx, gy, gz);
    if (l < 0.02) continue;
    let nx = nor[i] * (1 - k) + (gx / l) * k;
    let ny = nor[i + 1] * (1 - k) + (gy / l) * k;
    let nz = nor[i + 2] * (1 - k) + (gz / l) * k;
    const m = Math.hypot(nx, ny, nz) || 1;
    nx /= m;
    ny /= m;
    nz /= m;
    nor[i] = nx;
    nor[i + 1] = ny;
    nor[i + 2] = nz;
  }
}

/** How many rounds the way a surface faces is averaged over (smoothField). */
const SIDES = 6;

/**
 * Where the surface of `R` lies with its steps taken out. Every corner of the voxel surface is drawn toward the middle
 * of the corners it is joined to, a few times over, so a thigh cut in one-voxel terraces becomes the round it stands
 * for. `give` says of a voxel how far its corners may go, 0 to 1; a corner goes as far as the least of the voxels that
 * meet at it lets it, so a plate keeps its edges and the cloth beside it runs up to them. It is worked out once for a
 * whole part, so the pieces a limb is cut into still meet edge to edge, lit alike. `most` is the furthest a corner
 * goes, in voxels. `hold` (of a corner's place in the grid, 0 to 1) scales that where a part knows its own fine
 * features. `onto` is the field of the part that `R` was cut from: only the round ends the cut added are worked out,
 * and they grow out of the surface already laid.
 */
export function smoothField(R, give, rounds = 5, most = 0.95, hold = null, onto = null) {
  const { sx, sy, sz, data } = R;
  const lay = sx * sy;
  const ex = sx + 1;
  const ey = ex * (sy + 1);
  const at = new Int32Array(ey * (sz + 1)).fill(-1);
  const id = [];
  const quads = [];
  const corner = (k) => {
    if (at[k] < 0) { at[k] = id.length; id.push(k); }
    return at[k];
  };
  const step = [1, ex, ey];
  for (let z = 0, i = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++, i++) {
        if (!data[i]) continue;
        const o = x + ex * y + ey * z;
        for (let f = 0; f < 6; f++) {
          const far = f & 1;
          const a = f >> 1;
          const edge = a === 0 ? (far ? x === sx - 1 : x === 0) : a === 1 ? (far ? y === sy - 1 : y === 0) : far ? z === sz - 1 : z === 0;
          if (!edge && data[i + (far ? 1 : -1) * (a === 0 ? 1 : a === 1 ? sx : lay)]) continue;
          const u = step[(a + 1) % 3];
          const v = step[(a + 2) % 3];
          const c = o + (far ? step[a] : 0);
          if (onto && onto.at[c] >= 0 && onto.at[c + u] >= 0 && onto.at[c + v] >= 0 && onto.at[c + u + v] >= 0) continue;
          // Wound so that the face looks outward.
          quads.push(corner(c), corner(far ? c + u : c + v), corner(c + u + v), corner(far ? c + v : c + u));
        }
      }
  const n = id.length;
  const rest = new Float32Array(n * 3);
  const reach = new Float32Array(n).fill(1);
  for (let k = 0; k < n; k++) {
    const cx = id[k] % ex;
    const cy = Math.floor(id[k] / ex) % (sy + 1);
    const cz = Math.floor(id[k] / ey);
    rest[k * 3] = cx;
    rest[k * 3 + 1] = cy;
    rest[k * 3 + 2] = cz;
    for (let j = 0; j < 8 && reach[k]; j++) {
      const x = cx - (j & 1);
      const y = cy - ((j >> 1) & 1);
      const z = cz - (j >> 2);
      if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) continue;
      const v = data[x + sx * y + lay * z];
      if (v) reach[k] = Math.min(reach[k], give(v));
    }
    if (hold && reach[k]) reach[k] *= hold(cx, cy, cz);
  }
  const P = rest.slice();
  // Corners of the surface already laid stay where they are.
  const laid = onto && id.map((k) => onto.at[k]);
  if (onto) for (let k = 0; k < n; k++) if (laid[k] >= 0) { reach[k] = 0; for (let c = 0; c < 3; c++) P[k * 3 + c] = onto.P[laid[k] * 3 + c]; }
  const sum = new Float32Array(n * 3);
  const num = new Uint16Array(n);
  for (let k = 0; k < quads.length; k++) num[quads[k]] += 2;
  for (let turn = 0; turn < rounds; turn++) {
    sum.fill(0);
    for (let k = 0; k < quads.length; k += 4)
      for (let e = 0; e < 4; e++) {
        const a = quads[k + e] * 3;
        const b = quads[k + ((e + 1) & 3)] * 3;
        for (let c = 0; c < 3; c++) {
          sum[a + c] += P[b + c];
          sum[b + c] += P[a + c];
        }
      }
    for (let k = 0; k < n; k++) {
      const far = most * reach[k];
      if (!far) continue;
      for (let c = k * 3; c < k * 3 + 3; c++) {
        const to = P[c] + (sum[c] / num[k] - P[c]) * 0.65;
        P[c] = Math.max(rest[c] - far, Math.min(rest[c] + far, to));
      }
    }
  }
  // Which way the smoothed surface faces at each corner.
  const N = new Float32Array(n * 3);
  for (let k = 0; k < quads.length; k += 4) {
    const [a, b, c, d] = [quads[k] * 3, quads[k + 1] * 3, quads[k + 2] * 3, quads[k + 3] * 3];
    const ux = P[c] - P[a];
    const uy = P[c + 1] - P[a + 1];
    const uz = P[c + 2] - P[a + 2];
    const vx = P[d] - P[b];
    const vy = P[d + 1] - P[b + 1];
    const vz = P[d + 2] - P[b + 2];
    for (const o of [a, b, c, d]) {
      N[o] += uy * vz - uz * vy;
      N[o + 1] += uz * vx - ux * vz;
      N[o + 2] += ux * vy - uy * vx;
    }
  }
  if (onto) for (let k = 0; k < n; k++) if (laid[k] >= 0) { reach[k] = onto.reach[laid[k]]; for (let c = 0; c < 3; c++) N[k * 3 + c] = onto.N[laid[k] * 3 + c]; }
  // And which way the surface faces on the whole there, whatever stands up from it: the side the painting is seen from.
  const L = new Float32Array(n * 3);
  let S = new Float32Array(n * 3);
  for (let k = 0; k < n * 3; k += 3) {
    const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1;
    L[k] = N[k] / l;
    L[k + 1] = N[k + 1] / l;
    L[k + 2] = N[k + 2] / l;
  }
  for (let turn = 0, from = L, to = S; turn < SIDES; turn++) {
    to.fill(0);
    for (let k = 0; k < quads.length; k += 4) {
      const a = quads[k] * 3;
      const b = quads[k + 1] * 3;
      const c = quads[k + 2] * 3;
      const d = quads[k + 3] * 3;
      for (let j = 0; j < 3; j++) {
        const m = from[a + j] + from[b + j] + from[c + j] + from[d + j];
        to[a + j] += m;
        to[b + j] += m;
        to[c + j] += m;
        to[d + j] += m;
      }
    }
    for (let k = 0; k < n * 3; k += 3) {
      const l = Math.hypot(to[k], to[k + 1], to[k + 2]) || 1;
      to[k] /= l;
      to[k + 1] /= l;
      to[k + 2] /= l;
    }
    S = to;
    [from, to] = [to, from];
  }
  if (onto) for (let k = 0; k < n; k++) if (laid[k] >= 0) for (let c = 0; c < 3; c++) S[k * 3 + c] = onto.S[laid[k] * 3 + c];
  return { at, P, N, S, reach, ex, ey, onto };
}

/**
 * Lay a mesh built from `R`, or from a piece cut out of it, on the smoothed surface, and light it as that surface. A
 * corner that `R` does not show is left as it is.
 */
export function laySmooth(geometry, field, ox, oy, oz, size) {
  if (!geometry) return;
  const pos = geometry.attributes.position.array;
  const nor = geometry.attributes.normal.array;
  for (let i = 0; i < pos.length; i += 3) {
    const c = Math.round(pos[i] / size + ox) + field.ex * Math.round(pos[i + 1] / size + oy) + field.ey * Math.round(pos[i + 2] / size + oz);
    const { at, P, N, reach } = field.at[c] >= 0 || !field.onto ? field : field.onto;
    const k = at[c];
    if (!(k >= 0)) continue;
    const o = k * 3;
    pos[i] = (P[o] - ox) * size;
    pos[i + 1] = (P[o + 1] - oy) * size;
    pos[i + 2] = (P[o + 2] - oz) * size;
    const l = Math.hypot(N[o], N[o + 1], N[o + 2]);
    if (l < 1e-6) continue;
    const f = reach[k];
    const nx = nor[i] * (1 - f) + (N[o] / l) * f;
    const ny = nor[i + 1] * (1 - f) + (N[o + 1] / l) * f;
    const nz = nor[i + 2] * (1 - f) + (N[o + 2] / l) * f;
    const m = Math.hypot(nx, ny, nz) || 1;
    nor[i] = nx / m;
    nor[i + 1] = ny / m;
    nor[i + 2] = nz / m;
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

/**
 * The cloth worn under a piece: a dark, quiet shade of the piece's own colours for the gaps its plates leave, so no odd
 * garment shows through at an elbow or a side seam. Null where the design leaves the garment under it in plain view
 * (over `most` of the surface between rows y0 and y1), which is then part of the look.
 */
export function underTone(M, before, y0 = 0, y1 = M.sy, most = 0.12) {
  const seen = [];
  const { sx, sy, sz, data } = M;
  let bare = 0;
  for (let z = 0; z < sz; z++)
    for (let y = y0; y < y1; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        const v = data[i];
        if (!v || (x > 0 && x < sx - 1 && z > 0 && z < sz - 1 && data[i - 1] && data[i + 1] && data[i - sx * sy] && data[i + sx * sy])) continue;
        if (v === before[i]) bare++;
        else if (!(v & GLOW)) seen.push(v & 0xffffff);
      }
  if (seen.length < 40 || bare > most * (bare + seen.length)) return null;
  const lum = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
  seen.sort((a, b) => lum(a) - lum(b));
  let r = 0;
  let g = 0;
  let b = 0;
  const from = Math.floor(seen.length * 0.1);
  const to = Math.floor(seen.length * 0.5);
  for (let i = from; i < to; i++) {
    r += (seen[i] >> 16) & 255;
    g += (seen[i] >> 8) & 255;
    b += seen[i] & 255;
  }
  const n = Math.max(1, to - from);
  const c = (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n);
  const l = lum(c);
  // Dark enough to sit back behind the plates, never so dark it is a hole.
  return shade(c, l > 78 ? 78 / l : l < 26 ? 26 / Math.max(6, l) : 1);
}
