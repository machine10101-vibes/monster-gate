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
 */
class Fit {
  constructor(o) {
    Object.assign(this, { inner: null, lift: null, z0: null }, o);
    const T = (pts) => table(pts, o.rows[0], o.rows[1], 0.25);
    for (const k of ['out', 'front', 'back']) this[k] = T(o[k]);
    if (o.inner) this.innerK = T(o.inner.k);
    if (o.z0) this.z0 = T(o.z0);
    if (o.round) this.roundK = T(o.round);
    this.ring = rounding(o.p);
  }

  axisZ(y) {
    return this.z0 ? this.z0(y) : this.cz;
  }

  /** Where a point of the fitted body was in the block layout. Writes [x, y, z] into `q`. */
  source(X, Y, Z, q) {
    let y = Y;
    if (this.lift) y += this.lift(X - this.cx, Y, Z - this.cz);
    const cz = this.axisZ(y);
    let x = X - this.cx;
    let z = Z - cz;
    // What stands out past the block keeps its thickness and moves with the surface under it.
    const kx = this.out(y);
    const kz = z >= 0 ? this.front(y) : this.back(y);
    if (x < 0 && this.inner) x = -unpress(-x, this.inner.at, this.innerK(y));
    else x = Math.abs(x) <= this.hw * kx ? x / kx : x + Math.sign(x) * this.hw * (1 - kx);
    z = Math.abs(z) <= this.hd * kz ? z / kz : z + Math.sign(z) * this.hd * (1 - kz);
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

/** Chest: square shoulders that slope from the neck, a full chest, a drawn-in waist, hips. Rows count from the belt. */
const TORSO_SHAPE = {
  cx: 13, cz: 9, hw: 7.8, hd: 5, p: 2.7, rows: [-16, 40, 40],
  // Hips, a waist drawn in under the ribs, a chest that fills out to the shoulders: the pectorals stand forward over
  // a flatter belly, the back hollows at the loins and rounds over the seat and the shoulder blades.
  out: [[-14, 0.95], [-4, 0.95], [0, 0.94], [3, 0.91], [6.5, 0.85], [9, 0.89], [12.5, 0.96], [15, 0.96]],
  front: [[-14, 1], [-3, 0.95], [1, 0.93], [6, 0.86], [9, 0.93], [12, 1], [14.5, 0.98], [17, 0.88], [19, 0.86]],
  back: [[-14, 1.03], [-5, 1.04], [-2, 1], [1, 0.95], [5, 0.84], [8, 0.9], [12, 1.02], [15, 1], [18, 0.88]],
  // The yoke slopes down to the shoulders; the breast only a little and over its whole height, so that a gem or a star
  // under the collar keeps its shape.
  lift: (x, y, z) => Math.max(ramp(12.5, 17, y) * Math.max(0, Math.abs(x) - 3.4) * 0.55, ramp(6, 17, y) * Math.min(1.4, Math.max(0, Math.abs(z) - 2.6) * 0.6)),
};
const TORSO = new Fit(TORSO_SHAPE);
/**
 * The trunk with nothing worn over it. The curves above leave room for plate; a bare trunk drawn by them is a size too
 * small between its own shoulders and thighs. This one fills its block: a full chest, a waist that is drawn in but
 * not pinched, and a skirt as wide as its belt.
 */
const TORSO_BARE = new Fit({
  ...TORSO_SHAPE,
  // The body under it is already painted with a waist and a chest; these only round it.
  out: [[-14, 1], [-3, 1], [-0.5, 0.97], [3.5, 0.97], [5.5, 1.06], [9, 1.07], [12.5, 1.07], [15, 1.07]],
  front: [[-14, 1], [-3, 0.98], [1, 0.97], [6, 0.96], [9, 0.98], [12, 1.01], [14.5, 1], [17, 0.9], [19, 0.86]],
  back: [[-14, 1.03], [-5, 1.04], [-2, 1.01], [1, 0.97], [5, 0.94], [8, 0.96], [12, 1.02], [15, 1], [18, 0.88]],
});

/** Arm: a wrist, a forearm fullest under the elbow, a slimmer elbow, the biceps, and the round of the shoulder. */
const ARM_SHAPE = {
  cx: 6.5, cz: 7, hw: 3.9, hd: 3.9, p: 2.5, rows: [0, 34, 34],
  out: [[3, 0.9], [6, 0.88], [7.5, 0.76], [9, 0.8], [12, 0.92], [14, 0.82], [16, 0.84], [19, 0.94], [22, 1], [27, 1.02], [29, 0.95], [33, 0.7]],
  front: [[3, 0.94], [6, 0.9], [7.5, 0.77], [9, 0.8], [12, 0.89], [14, 0.82], [16, 0.88], [19, 0.97], [22, 0.99], [27, 0.97], [29, 0.9], [33, 0.7]],
  back: [[3, 0.94], [6, 0.9], [7.5, 0.77], [9, 0.8], [12, 0.93], [14, 0.86], [16, 0.86], [19, 0.92], [22, 0.98], [27, 0.98], [29, 0.9], [33, 0.7]],
  inner: { at: 3, k: [[3, 0.92], [7.5, 0.84], [12, 0.9], [14, 0.86], [19, 0.92], [22, 1], [33, 1]] },
  // The shoulder falls away from its crown, outward and to the front and back.
  lift: (x, y, z) => ramp(22.5, 27, y) * 0.09 * Math.max(0, (x > 0 ? x * x : 0) + z * z * 0.8 - 2),
};
const ARM = new Fit(ARM_SHAPE);
/** The same arm with a bare hand, which is left as the block sculptFist works on. */
const ARM_BARE = new Fit({
  ...ARM_SHAPE,
  ...Object.fromEntries(['out', 'front', 'back'].map((k) => [k, [[6.5, 1], ...ARM_SHAPE[k].filter(([r]) => r > 7)]])),
  inner: { at: 3, k: [[6.5, 1], ...ARM_SHAPE.inner.k.filter(([r]) => r > 7)] },
  round: [[6.5, 0], [7.5, 1]],
});

/** Leg: a rounded boot with a lower toe, a slim ankle, the calf behind, the knee before, a thigh that fills out. */
const LEG_SHAPE = {
  cx: 6.5, cz: 6.5, hw: 3.9, hd: 3.9, p: 2.6, rows: [0, 35, 35],
  z0: [[0, 7.6], [3.5, 7.4], [6, 6.5]],
  out: [[0, 0.98], [3.5, 0.95], [5, 0.82], [8, 0.9], [11, 0.98], [13.5, 0.87], [15.5, 0.9], [18, 0.95], [23, 1.02], [29, 1.02], [32, 0.9], [35, 0.62]],
  front: [[0, 1], [3.5, 0.98], [5.5, 0.84], [9, 0.9], [13, 0.9], [15.5, 1], [17.5, 0.99], [21, 1], [27, 1], [31, 0.9], [35, 0.6]],
  back: [[0, 0.97], [3.5, 0.92], [5, 0.76], [8, 0.95], [10.5, 1.08], [13, 0.92], [15, 0.8], [18, 0.9], [23, 1.02], [28, 1.04], [31, 0.9], [35, 0.6]],
  inner: { at: 3, k: [[0, 0.96], [5, 0.88], [10, 0.94], [15, 0.9], [23, 0.96], [35, 0.96]] },
  lift: (x, y, z) => (y < 6 ? 0.16 * y * ramp(3.2, 7, z) : 0),
};
const LEG = new Fit(LEG_SHAPE);
/**
 * A leg with no armour on the thigh: its outside comes in a little over the last rows up to the hip, so the thigh
 * runs up under the tunic's skirt and does not stand out from beneath it.
 */
const LEG_BARE = new Fit({
  ...LEG_SHAPE,
  out: [...LEG_SHAPE.out.filter(([y]) => y < 22), [22, 1.02], [26, 0.95], [29, 0.9], [32, 0.86], [35, 0.62]],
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
  for (let i = 0; i < out.length; i++) {
    const v = (from[i] >= 0 && E.data[from[i]]) || (body[i] >= 0 && B.data[body[i]]);
    if (v) out[i] = v;
  }
  return R;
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
export function fitTorso(T, before, B, oy, squeeze, lining = 0x1c1612, bare = false) {
  tieLoose(T, before);
  const E = fineArmor(T, changed(T, before));
  const R = layOut(`torso ${squeeze}${bare ? ' bare' : ''}`, bare ? TORSO_BARE : TORSO, B, E, (q, w) => {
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

export function fitArm(A, before, B, side, map, bareHand) {
  tieLoose(A, before);
  const E = fineArmor(A, changed(A, before));
  const row = rowMap(map);
  return layOut(`arm ${side} ${bareHand}`, bareHand ? ARM_BARE : ARM, B, E, (q, w) => {
    w[0] = q[0];
    w[1] = row(q[1]);
    w[2] = q[2];
  }, { flip: side < 0 });
}

export function fitLeg(L, before, B, side, map, bare = false) {
  tieLoose(L, before);
  const E = fineArmor(L, changed(L, before));
  const row = rowMap(map);
  return layOut(`leg ${side}${bare ? ' bare' : ''}`, bare ? LEG_BARE : LEG, B, E, (q, w) => {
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
 * `slim` thins the lower one, for a wrist that goes into a bare fist. `R` is the whole limb; the piece keeps rows y0..y1 and is given caps at those of its ends that `caps` names.
 */
export function limbPiece(R, y0, y1, caps, axis, slim = 1) {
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
          if (!(data[i] && x > 0 && x < sx - 1 && z > 0 && z < sz - 1 && data[i - 1] && data[i + 1] && data[i - lay * sy] && data[i + lay * sy])) continue;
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

/**
 * Take the steps out of a sculpted surface. Every corner of the mesh is moved along the slope of the mass around it
 * (`D`: density(R, 1)) to where that mass is half full, so a cheek built as a flight of one-voxel stairs becomes the
 * slope it stands for, with the same triangles. Corners that share a place move together, so no seam opens; a part
 * one voxel thick has no slope to follow and is left as it is, and so are fine points. `most` is the furthest a corner
 * goes, in voxels. With `only` (a test of a voxel's colour), a corner moves only where everything that meets at it
 * passes: bare skin is rounded, and the plates, studs and stitching worn next to it keep their edges. `hold` (of a
 * corner's place in the grid, 0 to 1) scales the move where a part knows its own fine features.
 */
export function relaxSurface(geometry, D, { sx, sy, sz, data }, ox, oy, oz, size, wide = D, only = null, hold = null, most = 0.48) {
  if (!geometry) return;
  const pos = geometry.attributes.position.array;
  const xy = sx * sy;
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? 0 : D[x + sx * y + xy * z]);
  const mass = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? 0 : wide[x + sx * y + xy * z]);
  for (let i = 0; i < pos.length; i += 3) {
    const cx = Math.round(pos[i] / size + ox);
    const cy = Math.round(pos[i + 1] / size + oy);
    const cz = Math.round(pos[i + 2] / size + oz);
    if (only) {
      let all = true;
      for (let k = 0; k < 8 && all; k++) {
        const x = cx - (k & 1);
        const y = cy - ((k >> 1) & 1);
        const z = cz - (k >> 2);
        if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) continue;
        const v = data[x + sx * y + xy * z];
        if (v && !only(v & 0xffffff)) all = false;
      }
      if (!all) continue;
    }
    // The eight voxels that meet at this corner.
    const a = at(cx - 1, cy - 1, cz - 1);
    const b = at(cx, cy - 1, cz - 1);
    const c = at(cx - 1, cy, cz - 1);
    const d = at(cx, cy, cz - 1);
    const e = at(cx - 1, cy - 1, cz);
    const f = at(cx, cy - 1, cz);
    const g = at(cx - 1, cy, cz);
    const h = at(cx, cy, cz);
    const here = (a + b + c + d + e + f + g + h) / 8;
    // Down the slope of the mass: from full toward empty, in density per voxel.
    const gx = (a + c + e + g - b - d - f - h) / 4;
    const gy = (a + b + e + f - c - d - g - h) / 4;
    const gz = (a + b + c + d - e - f - g - h) / 4;
    const l = Math.hypot(gx, gy, gz);
    if (l < 0.12) continue;
    // A step on a broad slope has the body's mass behind it and goes all the way; the tip of a nose or the rim of an
    // ear has little around it (`wide`: density(R), over a wider reach) and keeps the shape it was given.
    const round = (mass(cx - 1, cy - 1, cz - 1) + mass(cx, cy - 1, cz - 1) + mass(cx - 1, cy, cz - 1) + mass(cx, cy, cz - 1) +
      mass(cx - 1, cy - 1, cz) + mass(cx, cy - 1, cz) + mass(cx - 1, cy, cz) + mass(cx, cy, cz)) / 8;
    const keep = Math.max(0, Math.min(1, (round - 0.13) / 0.17));
    // Filling the inside of a step never thins anything; shaving its outside does, so near a fine point it does less.
    const want = Math.max(-most, Math.min(most, (here - 0.5) / l));
    const far = want * (want < 0 ? keep * keep * keep : keep) * (hold ? hold(cx, cy, cz) : 1);
    pos[i] += (gx / l) * far * size;
    pos[i + 1] += (gy / l) * far * size;
    pos[i + 2] += (gz / l) * far * size;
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
