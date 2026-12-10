import { shade } from '../engine/voxel.js';

/**
 * Human form for the Hunter body, worked at the fine (double) resolution after a part is refined.
 *
 * The body is laid out in boxes so that armour painters, joints and sockets all share one grid. These passes
 * leave that layout alone and take the box out of the result: every level of a limb or the torso is drawn in
 * to a rounded section, limbs swell and narrow along their length the way muscle does, and the fist becomes a
 * closed hand. Whatever sat on the surface (a strap, a rivet, a plate) is kept on the new surface.
 *
 * Rows below are the part's own coarse rows, counted up from its foot, wrist or hem.
 */

/** Piecewise-linear curve through [at, value] pairs. */
function curve(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [b, vb] = points[i];
    if (t <= b) {
      const [a, va] = points[i - 1];
      return va + ((vb - va) * (t - a)) / (b - a);
    }
  }
  return points[points.length - 1][1];
}

/** How full each level of the arm is: fist, wrist, the forearm's belly, elbow, biceps, the round of the shoulder. */
export const ARM_FORM = [[3, 1], [7, 1], [7.5, 0.84], [9, 0.9], [11.5, 1], [13, 0.96], [14.5, 0.88], [16.5, 0.92], [20, 1], [24.5, 1], [26.5, 0.94], [27.5, 0.82], [28.5, 0.66]];
/** The leg: foot, ankle, calf, under the knee, knee, and a thigh that fills out to the hip. */
/** The torso front to back, over body rows (0 at the belt): hips, a drawn-in waist, a full chest, the slope to the neck. */
export const TORSO_DEPTH = [[-8, 1], [1, 1], [4.5, 0.97], [6.5, 0.86], [9, 0.9], [11.5, 1], [14, 1], [16, 0.93], [17.5, 0.9], [18.5, 1]];
export const LEG_FORM = [[0, 1], [3.5, 1], [4.5, 0.86], [6.5, 0.88], [9.5, 1], [12, 0.98], [14, 0.9], [15.5, 0.94], [18, 0.95], [24, 1], [35, 1]];

/**
 * Draw every level of a refined part `R` in to a rounded section.
 *
 * Each level keeps what lies inside a superellipse fitted to that level's own extent, scaled by `form` (a curve
 * over coarse rows, with `row0` the coarse row of the part's first level) and, front to back only, by `depth`. A
 * voxel left on the new surface takes
 * the colour of what used to be outside it, so surface detail survives the cut.
 * `power` sets how round the section is: 2 is an ellipse, higher values keep more of the box.
 */
export function roundPart(R, { power = 3, form = null, depth = null, row0 = 0, from = 0, to = R.sy } = {}) {
  const { sx, sz } = R;
  const row = new Uint32Array(sx * sz);
  const keep = new Uint8Array(sx * sz);
  for (let y = Math.max(0, from); y < Math.min(R.sy, to); y++) {
    let x0 = sx;
    let x1 = -1;
    let z0 = sz;
    let z1 = -1;
    for (let z = 0; z < sz; z++)
      for (let x = 0; x < sx; x++) {
        const v = R.data[R.idx(x, y, z)];
        row[x + sx * z] = v;
        if (!v) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
      }
    if (x1 < 0) continue;
    const f = form ? curve(form, row0 + (y + 0.5) / 2) : 1;
    const cx = (x0 + x1 + 1) / 2;
    const cz = (z0 + z1 + 1) / 2;
    const hx = ((x1 - x0 + 1) / 2) * f;
    // `depth` shapes the part front to back only, on top of `form`.
    const hz = ((z1 - z0 + 1) / 2) * f * (depth ? curve(depth, row0 + (y + 0.5) / 2) : 1);
    // A level only a few voxels across has no corners worth cutting.
    if (hx < 2 || hz < 2) continue;
    let cut = false;
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const i = x + sx * z;
        if (!row[i]) continue;
        const u = Math.abs(x + 0.5 - cx) / hx;
        const v = Math.abs(z + 0.5 - cz) / hz;
        keep[i] = 1;
        if (Math.pow(u, power) + Math.pow(v, power) <= 1) continue;
        keep[i] = 2;
        // Only a corner of the mass is cut: a voxel backed on both its inward sides. A stud or the lip of a thin
        // plate standing alone off a face is left, so nothing small is shaved away and the part keeps its extent.
        const bx = x + (x + 0.5 > cx ? -1 : 1);
        const bz = z + (z + 0.5 > cz ? -1 : 1);
        if (!row[bx + sx * z] || !row[x + sx * bz]) continue;
        keep[i] = 0;
        cut = true;
      }
    if (!cut) continue;
    // A spared voxel left with nothing beside it once its neighbours are cut would hang in the air: it goes too.
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const i = x + sx * z;
        if (keep[i] !== 2 || !row[i]) continue;
        const held = (x > 0 && row[i - 1] && keep[i - 1]) || (x < sx - 1 && row[i + 1] && keep[i + 1]) || (z > 0 && row[i - sx] && keep[i - sx]) || (z < sz - 1 && row[i + sx] && keep[i + sx]);
        if (!held) keep[i] = 0;
      }
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const i = x + sx * z;
        if (!row[i]) continue;
        if (!keep[i]) {
          R.data[R.idx(x, y, z)] = 0;
          continue;
        }
        // Bared on the side it mostly faces: wear what used to be the surface out that way. A voxel bared only
        // on its lesser side (the flank of a corner) keeps its own colour, so a plate does not smear round it.
        const ux = Math.abs(x + 0.5 - cx) / hx;
        const uz = Math.abs(z + 0.5 - cz) / hz;
        const dx = ux >= uz ? (x + 0.5 > cx ? 1 : -1) : 0;
        const dz = dx ? 0 : z + 0.5 > cz ? 1 : -1;
        let nx = x + dx;
        let nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= sx || nz >= sz || !row[nx + sx * nz] || keep[nx + sx * nz]) continue;
        let last = row[nx + sx * nz];
        for (;;) {
          nx += dx;
          nz += dz;
          if (nx < 0 || nz < 0 || nx >= sx || nz >= sz || !row[nx + sx * nz]) break;
          last = row[nx + sx * nz];
        }
        R.data[R.idx(x, y, z)] = last;
      }
  }
  return R;
}

/**
 * A closed hand in place of the block fist, on the refined end piece of a bare arm.
 *
 * The fist grips along the arm's front-to-back line: the back of the hand faces out, the knuckles run along its
 * lower outer edge with the fingers curled under and up the palm side, and the thumb lies across the front.
 * `side` is +1 for the right arm; `skin` the skin colour.
 */
/** Whether a coarse arm model's fist is still the bare block `before` held: no gauntlet painted over it. */
export function fistIsBare(A, before, side) {
  for (let z = 4; z < 10; z++)
    for (let y = 3; y < 7; y++)
      for (let x = 4; x < 9; x++) {
        const i = A.idx(side > 0 ? x : A.sx - 1 - x, y, z);
        if (A.data[i] !== before[i]) return false;
      }
  return true;
}

export function sculptFist(R, side, skin) {
  // The block fist: coarse x 4..9, y 3..7, z 4..10 (mirrored for the left arm).
  const X0 = 8;
  const X1 = 17;
  const Y0 = 6;
  const Y1 = 13;
  const Z0 = 8;
  const Z1 = 19;
  const fx = (x) => (side > 0 ? x : R.sx - 1 - x);
  const cx = (X0 + X1 + 1) / 2;
  const cz = (Z0 + Z1 + 1) / 2;
  // Fullness of the hand at each level: rounded under the fingers, widest at the knuckles, drawn in to the wrist.
  const full = [0.8, 0.94, 1, 1, 1, 0.98, 0.93, 0.86];
  const solid = (x, y, z) => {
    if (y < Y0 || y > Y1) return false;
    const f = full[y - Y0];
    const u = Math.abs(x + 0.5 - cx) / (((X1 - X0 + 1) / 2) * f);
    const v = Math.abs(z + 0.5 - cz) / (((Z1 - Z0 + 1) / 2) * (0.9 + 0.1 * f));
    return Math.pow(u, 2.8) + Math.pow(v, 3.4) <= 1;
  };
  const get = (x, y, z) => (R.inside(fx(x), y, z) ? R.data[R.idx(fx(x), y, z)] : 0);
  const put = (x, y, z, col) => R.inside(fx(x), y, z) && R.set(fx(x), y, z, col);
  const tone = (x, y, z) => get(x, y, z) & 0xffffff || skin;
  // Only the fist's own block is carved: a cuff or fringe hanging round it is left as it is.
  for (let z = Z0; z <= Z1; z++)
    for (let y = Y0; y <= Y1; y++)
      for (let x = X0; x <= X1; x++) {
        const v = get(x, y, z);
        if (v && !solid(x, y, z)) R.data[R.idx(fx(x), y, z)] = 0;
      }
  const has = (x, y, z) => !!get(x, y, z);
  const tint = (x, y, z, f) => has(x, y, z) && put(x, y, z, shade(tone(x, y, z), f));
  // Fingers: three partings between four fingers, across the underside and up both the outer and the palm side.
  for (const z of [Z0 + 2, Z0 + 5, Z0 + 8]) {
    for (let x = X0; x <= X1; x++)
      for (let y = Y0; y <= Y0 + 5; y++) {
        if (!has(x, y, z)) continue;
        const under = !has(x, y - 1, z);
        const outer = !has(x + 1, y, z) && y <= Y0 + 2;
        const palm = !has(x - 1, y, z) && y <= Y0 + 4;
        if (under || outer || palm) tint(x, y, z, 0.8);
      }
  }
  // Knuckles: a lit bump at the head of each finger, on the outer edge.
  for (const z of [Z0, Z0 + 3, Z0 + 6, Z0 + 9]) {
    for (let k = 0; k < 2; k++) {
      for (let x = X1; x >= X0; x--) {
        if (!has(x, Y0 + 2, z + k)) continue;
        tint(x, Y0 + 2, z + k, 1.08);
        tint(x, Y0 + 3, z + k, 1.04);
        break;
      }
    }
  }
  // Thumb: lies across the front of the fist over the first finger, from the wrist's palm side down and out.
  const thumb = shade(skin, 1.04);
  for (let k = 0; k < 6; k++) {
    const y = Y1 - 1 - Math.floor(k * 0.7);
    const x = X0 + 1 + k;
    for (let w = 0; w < 3; w++) {
      // Find the front surface of this column and stand the thumb one voxel proud of it.
      for (let z = Z1 + 1; z >= cz; z--) {
        if (!has(x, y - w, z)) continue;
        if (!has(x, y - w, z + 1)) put(x, y - w, z + 1, k === 5 ? shade(thumb, 1.05) : w === 2 ? shade(thumb, 0.84) : thumb);
        break;
      }
    }
  }
  return R;
}
