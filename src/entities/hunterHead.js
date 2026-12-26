import { hash3, jitter, mix, shade } from '../engine/voxel.js';

/**
 * A human head for Hunters, sculpted at the fine (double) resolution over the block head.
 *
 * The block head stays the frame everything else is built on: hair, hats and helms are still laid out on the
 * 12 x 12 x 12 box in humanoid.js. This pass replaces the box's bare skin with a rounded skull, a jaw that
 * tapers to a chin, a nose that stands off the face, a brow ridge over set-in eyes, lips, and ears, then paints
 * the eyes, brows and mouth onto that surface. Hair and helm voxels are left where they are, apart from the
 * hair at the head's four upright corners, which is trimmed to follow the rounder skull.
 *
 * Head units below are block-head voxels: X to the hunter's left from the middle of the face, Y up from the
 * underside of the chin, Z forward from the middle of the head.
 */

/** Kinds a block-head cell can be, as humanoid.js hands them over in `kind`. */
export const CELL = { EMPTY: 0, SKIN: 1, HAIR: 2, OTHER: 3 };

const CX = 10;
const CZ = 10;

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

/** Half the width of the face at each height: narrow chin, jaw angle, cheekbones, temples. */
const FACE_HALF = [[0, 1.7], [0.8, 2.7], [2.2, 3.75], [3.4, 4.45], [4.6, 4.95], [6, 5.2], [8.6, 5.25]];
/** How far forward the face stands at each height: under the chin, chin, lips, cheeks, eye line, brow, forehead. */
const FACE_FRONT = [[0, 4.6], [0.7, 5.5], [1.6, 5.4], [2.6, 5.55], [3.4, 5.5], [5.0, 5.45], [6.2, 5.3], [7.6, 5.9], [8.5, 5.65], [9.2, 5.3]];
/** The back edge of the jaw, rising from under the chin to behind the ear; the skull rounds off the head behind it. */
const JAW_BACK = [[0, 1.2], [1, 0.0], [2, -1.3], [3, -2.5], [4, -3.3], [5, -3.6], [8.6, -3.2]];
const FACE_TOP = 8.6;
/** Where the face's section is widest, front to back. */
const FACE_MID = 0.4;
const SKULL = { y: 7.3, z: -0.2, rx: 5.6, ry: 5.4, rz: 5.8 };
const EYE_X = 2.5;
const EYE_Y0 = 5.5;

function inSocket(ax, y) {
  return ax > 1.1 && ax < 3.9 && y > 5.4 && y < 6.9;
}

/** Whether a point (head units) is inside the bare head: skull, face, nose, lips and ears. */
export function headSolid(X, Y, Z) {
  const ax = Math.abs(X);
  // Skull.
  const sx = X / SKULL.rx;
  const sy = (Y - SKULL.y) / SKULL.ry;
  const sz = (Z - SKULL.z) / SKULL.rz;
  if (sx * sx + sy * sy + sz * sz <= 1) {
    // The face plane cuts the skull's front off below the forehead, so the eyes sit in under the brow.
    if (Y < 7 && inSocket(ax, Y) && Z > curve(FACE_FRONT, Y) - 0.5) return false;
    return true;
  }
  if (Y >= 0 && Y < FACE_TOP) {
    // Face and jaw: a rounded section between the jaw's back edge and the front of the face.
    const hw = curve(FACE_HALF, Y);
    let front = curve(FACE_FRONT, Y);
    if (inSocket(ax, Y)) front -= 0.5;
    // Lips, a little proud of the face.
    if (ax < 1.5 && Y > 1.75 && Y < 2.75) front += 0.3;
    // The front half is the same rounded section at every height, so the cheeks are clean planes; only the
    // half behind it follows the jaw's back edge.
    const back = curve(JAW_BACK, Y);
    const zc = Math.max(FACE_MID, back);
    const u = ax / hw;
    const v = Z >= zc ? (Z - zc) / (front - zc) : back < zc ? (zc - Z) / (zc - back) : 2;
    if (Math.pow(u, 2.6) + Math.pow(v, 2.6) <= 1) return true;
    // Nose: a narrow bridge from between the eyes widening to the tip, undercut below it.
    if (Y > 3.2 && Y < 7.0 && Z > 0) {
      const t = (7.0 - Y) / 3.3;
      let out = 0.3 + 1.2 * Math.pow(Math.min(1, t), 1.15);
      if (Y < 3.7) out -= (3.7 - Y) * 2.6;
      const depth = Z - curve(FACE_FRONT, Y);
      if (out > 0 && depth <= out) {
        const wide = 0.5 + 0.8 * Math.min(1, t) * Math.min(1, t);
        if (ax <= wide * (1 - 0.45 * Math.max(0, depth / out))) return true;
      }
    }
    // Ears: flat ovals standing off the side of the head, a lobe below.
    if (Y > 4.0 && Y < 7.3 && Z > -2.3 && Z < 0.5) {
      const ey = (Y - 5.8) / 1.55;
      const ez = (Z + 0.85) / (Y > 5.2 ? 1.3 : 0.9);
      if (ey * ey + ez * ez <= 1) {
        const stand = 0.55 + Math.max(0, -Z - 0.6) * 0.4;
        // The ear hangs from the skull's side, which the narrower cheek under it no longer reaches.
        const side = Math.max(hw, 5.25);
        if (ax >= hw - 0.6 && ax <= side + stand) return true;
      }
    }
  }
  return false;
}

/**
 * How freely the surface smoothing may move a corner of the refined head grid: 0 on the nose, which is only a few
 * voxels of shape and keeps every one of them, rising to 1 a little way off it.
 */
export function fineFeatures(rowY0) {
  return (cx, cy, cz) => {
    const X = Math.abs(cx / 2 - CX);
    const Y = cy / 2 - rowY0;
    const Z = cz / 2 - CZ;
    if (Z < 3) return 1;
    const dx = Math.max(0, X - 1.4);
    const dy = Math.max(0, 3.1 - Y, Y - 7.1);
    const dz = Math.max(0, curve(FACE_FRONT, Math.max(0, Math.min(FACE_TOP, Y))) - 0.4 - Z);
    return Math.min(1, Math.hypot(dx, dy, dz) / 0.9);
  };
}

/**
 * Resculpt a refined head model `R` (twice the block head's resolution).
 * `kind` gives each block-head cell's CELL kind, `o` the look: { skin, hair, eye, beard, seed, rowY0 }.
 */
export function sculptHead(R, kind, o) {
  const { sx, sy, sz } = R;
  const csx = sx >> 1;
  const csy = sy >> 1;
  const y0 = o.rowY0;
  const seed = o.seed || 0;
  const mark = new Uint8Array(R.data.length);
  const kindAt = (x, y, z) => kind[(x >> 1) + csx * ((y >> 1) + csy * (z >> 1))];
  const hx = (x) => (x + 0.5) / 2 - CX;
  const hy = (y) => (y + 0.5) / 2 - y0;
  const hz = (z) => (z + 0.5) / 2 - CZ;
  const skinAt = (x, y, z) => jitter(o.skin, 0.02, hash3(x, y, z, seed + 1));
  const cell = (cx, cy, cz) => (cx < 0 || cy < 0 || cz < 0 || cx >= csx || cy >= csy || cz >= sz >> 1 ? CELL.EMPTY : kind[cx + csx * (cy + csy * cz)]);
  // A nose or ear does not grow out through a visor, cheek plate or hair worn over it, nor the crown through a hat.
  const covers = (k) => k === CELL.OTHER || k === CELL.HAIR;
  const worn = (x, y, z, X, Y, Z) =>
    covers(cell((x >> 1) + (X > 0 ? -1 : 1), y >> 1, z >> 1)) ||
    covers(cell(x >> 1, y >> 1, (z >> 1) + (Z > 0 ? -1 : 1))) ||
    (Y > 8 && covers(cell(x >> 1, (y >> 1) - 1, z >> 1)));

  // 1. Skin: carve the block to the head's shape and grow the parts that stand off it.
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const k = kindAt(x, y, z);
        const i = R.idx(x, y, z);
        const X = hx(x);
        const Y = hy(y);
        const Z = hz(z);
        if (k === CELL.SKIN || k === CELL.EMPTY) {
          if (headSolid(X, Y, Z) && !(k === CELL.EMPTY && worn(x, y, z, X, Y, Z))) {
            R.set(x, y, z, skinAt(x, y, z));
            mark[i] = 1;
          } else if (k === CELL.SKIN) R.data[i] = 0;
        } else if (k === CELL.HAIR && R.data[i] && Y < 11.5) {
          // Hair laid on the block's upright corners is drawn in to the rounder skull.
          const dx = Math.abs(X) - 2.7;
          const dz = Math.abs(Z) - 2.7;
          if (dx > 0 && dz > 0 && Math.hypot(dx, dz) > 3.75) R.data[i] = 0;
        }
      }

  const isSkin = (x, y, z) => R.inside(x, y, z) && mark[R.idx(x, y, z)] === 1;
  /** The frontmost skin voxel of a column of the face, or -1. */
  const faceZ = (x, y) => {
    for (let z = sz - 1; z >= sz / 2; z--) {
      if (!R.inside(x, y, z)) continue;
      const v = R.data[R.idx(x, y, z)];
      if (!v) continue;
      return mark[R.idx(x, y, z)] === 1 ? z : -1;
    }
    return -1;
  };
  const paint = (x, y, col) => {
    const z = faceZ(x, y);
    if (z < 0) return false;
    R.set(x, y, z, col);
    mark[R.idx(x, y, z)] = 2;
    return true;
  };
  const fx = (X) => Math.round(X * 2 + CX * 2 - 0.5);
  const fy = (Y) => Math.round((Y + y0) * 2 - 0.5);

  // 2. Form shading: light from above, so undersides and hollows sit a shade darker. How far a voxel faces up or down
  // is read from the mass around it, not from its own step, so a cheek shades as a curve and not as a flight of stairs.
  const solidAt = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < sx && y < sy && z < sz && R.data[x + sx * (y + sy * z)] !== 0;
  const facing = (x, y, z) => {
    let gx = 0;
    let gy = 0;
    let gz = 0;
    for (let dz = -2; dz <= 2; dz++)
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (solidAt(x + dx, y + dy, z + dz)) {
            gx -= dx;
            gy -= dy;
            gz -= dz;
          }
    const l = Math.hypot(gx, gy, gz);
    return l < 1 ? 0 : gy / l;
  };
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = R.idx(x, y, z);
        if (mark[i] !== 1) continue;
        const X = hx(x);
        const Y = hy(y);
        const Z = hz(z);
        let f = 1 - Math.pow(Math.abs(X) / 6, 2) * 0.1;
        if (!R.has(x, y + 1, z) || !R.has(x, y - 1, z) || !R.has(x + 1, y, z) || !R.has(x - 1, y, z) || !R.has(x, y, z + 1) || !R.has(x, y, z - 1)) {
          const up = facing(x, y, z);
          f *= up > 0 ? 1 + up * 0.06 : 1 + up * 0.17;
        }
        const ax = Math.abs(X);
        // The nose stands off a face lit as one curve: its sides fall into shade, its ridge catches the light.
        if (Y > 3.2 && Y < 6.5 && Z > curve(FACE_FRONT, Y) + 0.05) f *= ax > 0.4 ? 0.9 : 1.04;
        else if (Y > 2.75 && Y <= 3.3 && ax < 0.9 && Z > 4.8) f *= 0.93;
        if (Z > 3) {
          if (inSocket(ax, Y)) f *= 0.93;
          if (Y > 4.0 && Y < 5.3 && ax > 2.2 && ax < 4.4) f *= 1.03;
          if (Y > 7.9) f *= 1.02;
        }
        // The hollow of the ear.
        if (ax > 5.2 && Y > 4.9 && Y < 6.7 && Z > -1.5 && Z < -0.3 && !R.has(x + (X > 0 ? 1 : -1), y, z)) f *= 0.8;
        if (Y < 0.5) f *= 0.9;
        const v = R.data[i];
        R.data[i] = (v & ~0xffffff) | shade(v & 0xffffff, f);
      }

  // 3. The face: eyes under dark lashes, brows on the ridge, lips.
  const white = 0xf1ede2;
  const iris = o.eye ?? 0x4a3020;
  const pupil = shade(iris, 0.35);
  const lash = shade(o.hair, 0.42);
  const brow = shade(o.hair, 0.72);
  const lip = mix(o.skin, 0xa8483e, 0.4);
  const ey = fy(EYE_Y0);
  const lid = shade(o.skin, 0.8);
  for (const s of [-1, 1]) {
    // An eye as wide as the space between the two: white, iris and pupil, white, under the lid's shadow and a line
    // of lashes, on a lower lid a shade darker than the cheek.
    const inner = fx(s * (EYE_X - 0.75));
    for (let k = 0; k < 4; k++) {
      const x = inner + s * k;
      paint(x, ey + 1, k === 0 || k === 3 ? white : k === 1 ? mix(iris, pupil, 0.45) : iris);
      paint(x, ey + 2, k === 1 || k === 2 ? lash : mix(lash, o.skin, 0.4));
      paint(x, ey, mix(lid, o.skin, k === 0 || k === 3 ? 0.85 : 0.6));
    }
    // The outer corner.
    paint(inner + s * 4, ey + 1, mix(lid, o.skin, 0.4));
    // Brow: a single stroke on the ridge, lighter at the nose, dropping at the temple.
    for (let k = 0; k < 6; k++) {
      const x = fx(s * 1.05) + s * k;
      paint(x, fy(7.9) + (k >= 5 ? -1 : 0), k === 0 ? mix(brow, o.skin, 0.4) : k === 5 ? mix(brow, o.skin, 0.25) : brow);
    }
  }
  // Lips: a parting line under a darker upper lip, the lower lip fuller and lit.
  const my = fy(1.85);
  for (let x = fx(-1.5); x <= fx(1.5); x++) {
    const end = x === fx(-1.5) || x === fx(1.5);
    paint(x, my + 1, shade(lip, end ? 0.74 : 0.8));
    if (!end) paint(x, my, shade(lip, x === fx(-1.5) + 1 || x === fx(1.5) - 1 ? 0.98 : 1.1));
  }
  // Nostrils, and a touch of warmth on the cheeks.
  for (const s of [-1, 1]) {
    const x = fx(s * 0.55);
    const y = fy(3.3);
    for (let z = sz - 1; z >= sz / 2; z--) {
      if (!isSkin(x, y, z)) continue;
      if (!R.has(x, y - 1, z)) {
        const i = R.idx(x, y, z);
        R.data[i] = (R.data[i] & ~0xffffff) | shade(o.skin, 0.62);
        break;
      }
    }
    for (let X = 2.7; X < 4.3; X += 0.5) for (const Y of [3.4, 3.9]) {
      const px = fx(s * X);
      const py = fy(Y);
      const z = faceZ(px, py);
      if (z >= 0 && mark[R.idx(px, py, z)] === 1) R.set(px, py, z, mix(skinAt(px, py, z), 0xd05a4a, 0.13));
    }
  }

  // 4. A beard follows the jaw: every skin voxel that faces out below the cheeks, a voxel proud of the skin.
  if (o.beard) {
    const hairAt = (x, y, z) => shade(o.hair, [0.8, 1, 1.15, 0.92][Math.floor(hash3(x >> 1, y >> 1, z >> 1, seed + 6) * 4)]);
    const grow = [];
    for (let z = 0; z < sz; z++)
      for (let y = 0; y < sy; y++)
        for (let x = 0; x < sx; x++) {
          const i = R.idx(x, y, z);
          if (mark[i] !== 1) continue;
          const X = hx(x);
          const Y = hy(y);
          const Z = hz(z);
          const ax = Math.abs(X);
          const jaw = Y < 3.1 && Z > curve(JAW_BACK, Math.max(0, Y)) - 0.2;
          const sideburn = Y >= 3.1 && Y < 5.0 && ax > curve(FACE_HALF, Y) - 1.0 && Z > -1.2 && Z < 1.6;
          if (!jaw && !sideburn) continue;
          // Leave the lower lip and the skin under it down to the chin crease bare.
          if (ax < 1.3 && Y > 1.45 && Y < 2.9 && Z > 4) continue;
          // The neck's side of the jaw is hidden; only grow where a face of the voxel is open.
          let open = false;
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            if (!R.has(x + dx, y + dy, z + dz)) {
              open = true;
              if (R.inside(x + dx, y + dy, z + dz) && kindAt(x + dx, y + dy, z + dz) <= CELL.SKIN) grow.push([x + dx, y + dy, z + dz]);
            }
          }
          if (open) {
            R.set(x, y, z, hairAt(x, y, z));
            mark[i] = 3;
          }
        }
    for (const [x, y, z] of grow) {
      // Keep the mouth open: nothing grows over the lips.
      if (Math.abs(hx(x)) < 1.9 && hy(y) > 1.5 && hy(y) < 2.9 && hz(z) > 4) continue;
      if (!R.has(x, y, z)) R.set(x, y, z, hairAt(x, y, z));
    }
  }
}
