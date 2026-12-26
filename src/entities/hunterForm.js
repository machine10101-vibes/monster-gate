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

/**
 * How full each level of the arm is: fist, wrist, forearm, then the elbow and upper arm as built, up to the round
 * of the shoulder. The forearm is built a voxel wider than the upper arm to carry bracers and cuffs, so it is
 * drawn in the most.
 */
export const ARM_FORM = [[3, 1], [6.5, 1], [7.5, 0.76], [9, 0.79], [11.5, 0.86], [14, 0.86], [17, 0.92], [20, 0.95], [23, 1], [27, 1], [28, 0.9], [29, 0.74]];
/** The leg: foot, ankle, calf, under the knee, knee, and a thigh that fills out to the hip. */
/** Arm armour is painted flared well past the forearm it covers, so a vambrace or gauntlet cuff is drawn in further. */
export const ARM_FORM_ARMORED = ARM_FORM.map(([row, f]) => [row, row > 6 && row < 14.5 ? f * 0.88 : f]);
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
 * `core` fits the section to the bulk of each level, leaving fins and spikes that stand out past it untouched.
 * `power` sets how round the section is: 2 is an ellipse, higher values keep more of the box.
 */
export function roundPart(R, { power = 3, form = null, depth = null, row0 = 0, from = 0, to = R.sy, core = false } = {}) {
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
    // `core`: fit the section to the bulk of the level and leave what stands out past it (a fin, a spike) alone,
    // so one fin does not stretch the fit and spare the whole level.
    const fullX0 = x0;
    const fullX1 = x1;
    const fullZ0 = z0;
    const fullZ1 = z1;
    if (core) {
      const nx = new Uint16Array(sx);
      const nz = new Uint16Array(sz);
      let mx = 0;
      let mz = 0;
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++)
          if (row[x + sx * z]) {
            if (++nx[x] > mx) mx = nx[x];
            if (++nz[z] > mz) mz = nz[z];
          }
      while (nx[x0] < mx * 0.5) x0++;
      while (nx[x1] < mx * 0.5) x1--;
      while (nz[z0] < mz * 0.5) z0++;
      while (nz[z1] < mz * 0.5) z1--;
    }
    const f = form ? curve(form, row0 + (y + 0.5) / 2) : 1;
    const cx = (x0 + x1 + 1) / 2;
    const cz = (z0 + z1 + 1) / 2;
    const hx = ((x1 - x0 + 1) / 2) * f;
    // `depth` shapes the part front to back only, on top of `form`.
    const hz = ((z1 - z0 + 1) / 2) * f * (depth ? curve(depth, row0 + (y + 0.5) / 2) : 1);
    // A level only a few voxels across has no corners worth cutting.
    if (hx < 2 || hz < 2) continue;
    let cut = false;
    for (let z = fullZ0; z <= fullZ1; z++)
      for (let x = fullX0; x <= fullX1; x++) {
        const i = x + sx * z;
        if (!row[i]) continue;
        const u = Math.abs(x + 0.5 - cx) / hx;
        const v = Math.abs(z + 0.5 - cz) / hz;
        keep[i] = 1;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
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
    for (let z = fullZ0; z <= fullZ1; z++)
      for (let x = fullX0; x <= fullX1; x++) {
        const i = x + sx * z;
        if (keep[i] !== 2 || !row[i]) continue;
        const held = (x > 0 && row[i - 1] && keep[i - 1]) || (x < sx - 1 && row[i + 1] && keep[i + 1]) || (z > 0 && row[i - sx] && keep[i - sx]) || (z < sz - 1 && row[i + sx] && keep[i + sx]);
        if (!held) keep[i] = 0;
      }
    for (let z = fullZ0; z <= fullZ1; z++)
      for (let x = fullX0; x <= fullX1; x++) {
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
  const BX0 = 8;
  const BX1 = 17;
  const BZ0 = 8;
  const BZ1 = 19;
  // The hand itself is cut a voxel inside the block all round: nearer a real fist against the forearm above it.
  const X0 = 9;
  const X1 = 16;
  const Y0 = 6;
  const Y1 = 13;
  const Z0 = 9;
  const Z1 = 18;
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
  for (let z = BZ0; z <= BZ1; z++)
    for (let y = Y0; y <= Y1; y++)
      for (let x = BX0; x <= BX1; x++) {
        const v = get(x, y, z);
        if (v && !solid(x, y, z)) R.data[R.idx(fx(x), y, z)] = 0;
      }
  const has = (x, y, z) => !!get(x, y, z);
  const tint = (x, y, z, f) => has(x, y, z) && put(x, y, z, shade(tone(x, y, z), f));
  // Fingers: three partings between four fingers, across the underside and up both the outer and the palm side.
  for (const z of [Z0 + 2, Z0 + 5, Z0 + 7]) {
    for (let x = X0; x <= X1; x++)
      for (let y = Y0; y <= Y0 + 5; y++) {
        if (!has(x, y, z)) continue;
        const under = !has(x, y - 1, z);
        const outer = !has(x + 1, y, z) && y <= Y0 + 2;
        const palm = !has(x - 1, y, z) && y <= Y0 + 4;
        if (under || outer || palm) tint(x, y, z, 0.74);
      }
  }
  // Knuckles: a lit bump at the head of each finger, on the outer edge.
  for (const z of [Z0, Z0 + 3, Z0 + 6, Z0 + 8]) {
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

/**
 * An open hand in place of the fist, for a caster's gestures: a flat palm, four fingers spread a little and
 * curled only at the tips, and the thumb standing off the palm's front edge. Built on the same refined end piece
 * as sculptFist, in the fist's own frame: the palm faces in (toward the body at rest), the back of the hand out,
 * the fingers hang down from the knuckles and the thumb is at the front. A glove or gauntlet keeps its colour:
 * the hand is drawn in the fist block's own tone. `side` is +1 for the right arm.
 */
export function sculptOpenHand(R, side, skin) {
  const X0 = 8;
  const X1 = 17;
  const Y1 = 13;
  const Z0 = 8;
  const Z1 = 19;
  const fx = (x) => (side > 0 ? x : R.sx - 1 - x);
  const inside = (x, y, z) => R.inside(fx(x), y, z);
  const get = (x, y, z) => (inside(x, y, z) ? R.data[R.idx(fx(x), y, z)] : 0);
  const put = (x, y, z, col) => inside(x, y, z) && R.set(fx(x), y, z, col);
  // The hand's tone: the mean of the fist block (skin, or whatever glove was painted over it).
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let z = Z0; z <= Z1; z++)
    for (let y = 2; y <= Y1 - 2; y++)
      for (let x = X0; x <= X1; x++) {
        const v = get(x, y, z) & 0xffffff;
        if (!v) continue;
        r += v >> 16;
        g += (v >> 8) & 0xff;
        b += v & 0xff;
        n++;
      }
  const tone = n ? (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n) : skin;
  // Clear the fist (and anything under it) up to the wrist, leaving a cuff that hangs round the wrist alone.
  for (let z = 0; z < R.sz; z++)
    for (let y = 0; y <= Y1; y++)
      for (let x = X0 - 1; x <= X1 + 1; x++) {
        if (y > Y1 - 2 && (x < X0 || x > X1 || z < Z0 || z > Z1)) continue;
        if (inside(x, y, z)) R.data[R.idx(fx(x), y, z)] = 0;
      }
  // Palm: a slab a third of the fist's depth, narrowing into the wrist.
  const PX0 = 11;
  const PX1 = 14;
  for (let y = 6; y <= Y1; y++) {
    const pull = y >= 12 ? 1 : 0;
    for (let z = Z0 + pull; z <= Z1 - pull; z++)
      for (let x = PX0; x <= PX1; x++) {
        let f = 1;
        if (x === PX0) f = y % 3 === 1 ? 0.8 : 0.88; // palm side, with its creases
        else if (x === PX1) f = y === 6 ? 1.08 : 1.02; // back of the hand, the knuckle row lit
        put(x, y, z, shade(tone, f));
      }
  }
  // Fingers, little finger at the back (low z) to the index finger at the front: [z, length, splay].
  const fingers = [
    [Z0, 4, -1],
    [Z0 + 3, 5, 0],
    [Z0 + 6, 6, 0],
    [Z0 + 9, 5, 1],
  ];
  for (const [z0, len, splay] of fingers) {
    for (let k = 0; k < len; k++) {
      const y = 5 - k;
      const curl = k >= len - 2 ? 1 : 0;
      const dz = k >= 2 ? splay : 0;
      for (let w = 0; w < 2; w++)
        for (let x = PX0 + curl; x <= PX1 - 1 + curl - (k === len - 1 ? 1 : 0); x++) {
          const tip = k === len - 1;
          put(x - curl * 2, y, z0 + w + dz, shade(tone, tip ? 1.06 : x === PX0 ? 0.86 : k === 0 ? 1.04 : 1));
        }
    }
  }
  // Thumb: off the front edge of the palm on its inner side, angled down and forward.
  const thumb = [
    [12, Z1 + 1],
    [11, Z1 + 1],
    [10, Z1 + 2],
    [9, Z1 + 2],
    [8, Z1 + 3],
  ];
  thumb.forEach(([y, z], k) => {
    for (let x = PX0 - 1; x <= PX0 + 1; x++) put(x, y, z, shade(tone, k === thumb.length - 1 ? 1.06 : x === PX0 - 1 ? 0.86 : 1));
  });
  return R;
}
