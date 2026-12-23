import * as THREE from 'three';
import { VoxelModel, hash3, shade, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { BUDGE, LAVA_BUDGE, GIANT_BUDGE } from '../data/budge.js';
import { greedyGeometry } from './greedyMesh.js';
import { vnoise, ridge } from './monsterKit.js';

/**
 * The Budge Dragon, sculpted at twice the voxel resolution of the model it replaces (0.027 m voxels, was 0.054),
 * on the same skeleton: the part groups, their pivots and the sizes in metres are unchanged, so the brain and the
 * animations in monsters.js fit as they did.
 *
 * Shapes are smooth fields (ellipsoids and tapered limbs blended together) cut into voxels, then painted from the
 * surface: overlapping scale rows with dark seams and a lit edge, belly scutes, a darker saddle along the back,
 * horn rings, wing membranes with finger bones and a scalloped trailing edge.
 *
 * Three kinds share the body:
 *   green  the Green Budge Dragon: ear frills, swept cream horns, dorsal fins, knee claws.
 *   lava   the Lava Budge Dragon: the same body, with glowing cracks between the scales and ember belly seams.
 *   giant  the Giant Budge Dragon: old and mossed over. Longer horns and a second pair, a chin beard, taller and
 *          broken back fins, moss on everything that faces the sky, glowing veins and tattered wings.
 *
 * Geometry is built once per kind and shared by every dragon of that kind; each dragon has its own material, since
 * the brain flashes it.
 */

/** Old voxel size; every pivot in monsters.js is written in these. */
const S_OLD = 0.054;
/** New voxel size: two to the old one. Part shapes below are written in these. */
const S = S_OLD / 2;
const LIT = 1 << 24;
const lit = (c) => (c & 0xffffff) | LIT;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

/* ------------------------------ shapes ------------------------------ */

const ell = (cx, cy, cz, rx, ry, rz) => {
  const rm = Math.min(rx, ry, rz);
  const f = (x, y, z) => (Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * rm;
  f.bb = [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz];
  return f;
};

/** A limb from a to b, radius ra to rb. sx / sy squash the cross-section on x / y. */
const limb = (a, b, ra, rb, sx = 1, sy = 1) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const ll = dx * dx + dy * dy + dz * dz || 1;
  const f = (x, y, z) => {
    const t = clamp01(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / ll);
    return Math.hypot((x - a[0] - dx * t) / sx, (y - a[1] - dy * t) / sy, z - a[2] - dz * t) - lerp(ra, rb, t);
  };
  const r = Math.max(ra, rb);
  f.bb = [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r];
  return f;
};

const boxOf = (fs, pad = 0) => {
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const f of fs) for (let i = 0; i < 3; i++) (bb[i] = Math.min(bb[i], f.bb[i] - pad)), (bb[i + 3] = Math.max(bb[i + 3], f.bb[i + 3] + pad));
  return bb;
};

/** The shapes melted together: k is how far the fillet between two of them reaches. */
const blend = (fs, k = 3) => {
  const f = (x, y, z) => {
    let d = fs[0](x, y, z);
    for (let i = 1; i < fs.length; i++) {
      const e = fs[i](x, y, z);
      const h = clamp01(0.5 + (0.5 * (e - d)) / k);
      d = lerp(e, d, h) - k * h * (1 - h);
    }
    return d;
  };
  f.bb = boxOf(fs, k * 0.5);
  return f;
};

/** Keep only the part of f where keep(x, y, z) <= 0 (a half-space, usually). */
const cut = (f, keep) => {
  const g = (x, y, z) => Math.max(f(x, y, z), keep(x, y, z));
  g.bb = f.bb;
  return g;
};

/** A canvas for one rigid part. Coordinates are voxels measured from the part's pivot. */
class Part {
  constructor(x0, y0, z0, x1, y1, z1) {
    this.min = [Math.floor(x0), Math.floor(y0), Math.floor(z0)];
    this.max = [Math.ceil(x1), Math.ceil(y1), Math.ceil(z1)];
    this.m = new VoxelModel(this.max[0] - this.min[0], this.max[1] - this.min[1], this.max[2] - this.min[2]);
  }

  set(x, y, z, c) {
    if (c == null) return;
    this.m.set(Math.floor(x) - this.min[0], Math.floor(y) - this.min[1], Math.floor(z) - this.min[2], c & 0xffffff, !!(c & LIT));
  }

  has(x, y, z) {
    return this.m.has(Math.floor(x) - this.min[0], Math.floor(y) - this.min[1], Math.floor(z) - this.min[2]);
  }

  clear(x, y, z) {
    this.m.clear(Math.floor(x) - this.min[0], Math.floor(y) - this.min[1], Math.floor(z) - this.min[2]);
  }

  /**
   * Cut the shape f into voxels. Voxels near the surface are painted by paint(x, y, z, n, d): n is the outward
   * normal, d the depth (negative inside). Deeper ones take `core`.
   */
  fill(f, paint, core = 0x141a16) {
    const b = f.bb;
    const lo = [0, 1, 2].map((i) => Math.max(this.min[i], Math.floor(b[i]) - 1));
    const hi = [0, 1, 2].map((i) => Math.min(this.max[i], Math.ceil(b[i + 3]) + 1));
    const n = [0, 0, 0];
    for (let z = lo[2]; z < hi[2]; z++)
      for (let y = lo[1]; y < hi[1]; y++)
        for (let x = lo[0]; x < hi[0]; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const pz = z + 0.5;
          const d = f(px, py, pz);
          if (d > 0) continue;
          if (d < -1.9) {
            this.set(x, y, z, core);
            continue;
          }
          n[0] = f(px + 0.6, py, pz) - f(px - 0.6, py, pz);
          n[1] = f(px, py + 0.6, pz) - f(px, py - 0.6, pz);
          n[2] = f(px, py, pz + 0.6) - f(px, py, pz - 0.6);
          const nl = Math.hypot(n[0], n[1], n[2]) || 1;
          n[0] /= nl;
          n[1] /= nl;
          n[2] /= nl;
          this.set(x, y, z, paint(px, py, pz, n, d));
        }
  }

  /** The outermost solid voxel on a line, looking in from outside along an axis. */
  surf(axis, sign, a, b) {
    const lo = this.min[axis];
    const hi = this.max[axis] - 1;
    for (let k = sign > 0 ? hi : lo; sign > 0 ? k >= lo : k <= hi; k -= sign) {
      const p = axis === 0 ? [k, a, b] : axis === 1 ? [a, k, b] : [a, b, k];
      if (this.has(p[0], p[1], p[2])) return k;
    }
    return null;
  }

  geometry() {
    return greedyGeometry(this.m, S, -this.min[0], -this.min[1], -this.min[2]);
  }
}

/** A horn or claw along a bent path a -> b -> c, radius r0 to r1. paint(t, x, y, z) colours it root to tip. */
function hornPath(part, a, b, c, r0, r1, paint) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
  const steps = Math.ceil(len * 2.5);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const cx = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0];
    const cy = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
    const cz = u * u * a[2] + 2 * u * t * b[2] + t * t * c[2];
    const r = lerp(r0, r1, t);
    const q = Math.ceil(r);
    for (let z = Math.floor(cz - q); z <= Math.ceil(cz + q); z++)
      for (let y = Math.floor(cy - q); y <= Math.ceil(cy + q); y++)
        for (let x = Math.floor(cx - q); x <= Math.ceil(cx + q); x++) {
          if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz) <= r) part.set(x, y, z, paint(t, x, y, z));
        }
  }
}

/* ------------------------------ paint ------------------------------ */

function painter(P, kind) {
  const giant = kind === 'giant';
  const lava = kind === 'lava';
  const dark = shade(P.scaleLo, 0.62);
  const seam = shade(P.scaleLo, 0.78);
  const MOSS = [0x2f5a22, 0x4a7a2a, 0x6f9c3a, 0x8fb34e];

  /**
   * One scale in an overlapping row: u runs round the limb, v along it. bias < 0 darkens the mix of tones,
   * bias > 0 lightens it. Flat tones on purpose: the mesher merges them.
   */
  const scale = (u, v, seed, bias = 0, size = 4) => {
    // Diamond scales: cells on the two diagonals, so the seams cross the limb instead of ringing it.
    const sz = size * (lava ? 1.5 : 1.8);
    const a = u + v;
    const b = u - v;
    const ca = Math.floor(a / sz);
    const cb = Math.floor(b / sz);
    const fa = a - ca * sz;
    const fb = b - cb * sz;
    // Lava hide is mostly dark crust; the heat shows in the cracks.
    const h = hash3(ca, cb, seed, 91) + bias - (lava ? 0.22 : 0);
    const tone = h > 0.9 ? P.scaleHi : h > 0.22 ? P.scale : P.scaleLo;
    // A dark seam down the two leading sides of each scale, a lit lip at its trailing point.
    if (fa < 1 || fb >= sz - 1) return seam;
    if (fa >= sz - 2 && fb < 2) return mix(tone, P.scaleHi, 0.4);
    return tone;
  };

  /** Glowing cracks between scales (lava) or old veins (giant): thin lines through the hide. */
  const crack = (x, y, z, seed) => {
    if (lava) return ridge(x, y, z, 0.11, seed) < 0.022 ? lit(ridge(x, y, z, 0.3, seed + 3) < 0.2 ? P.ember : P.vein) : null;
    if (giant) return ridge(x, y, z, 0.07, seed) < 0.011 ? lit(P.vein) : null;
    return null;
  };

  /** Moss on what faces the sky (giant only). */
  const moss = (x, y, z, ny, seed) => {
    if (!giant || ny < 0.55) return null;
    const m = vnoise(x * 0.16, y * 0.16, z * 0.16, seed) + (ny - 0.55) * 0.5;
    if (m < 0.62) return null;
    return MOSS[Math.min(3, Math.floor(hash3(x >> 1, y, z >> 1, seed + 1) * 3 + (m > 0.78 ? 1 : 0)))];
  };

  const belly = (x, z, w = 9) => {
    const band = ((Math.floor(z) % 5) + 5) % 5;
    if (band === 0) return lava ? lit(P.ember) : shade(P.bellyDark, 0.72);
    if (band === 4) return mix(P.belly, 0xffffff, 0.18);
    return Math.abs(x) > w * 0.62 ? P.bellyDark : P.belly;
  };

  const hornCol = (t) => {
    if (lava && t > 0.86) return lit(P.ember);
    if (t > 0.88) return P.claw;
    if (!lava) {
      const ring = Math.floor(t * 12);
      if (ring === 2 || ring === 6) return 0xffbe51;
      return mix(P.hornDark, P.horn, Math.min(1, ring / 9));
    }
    return Math.floor(t * 9) % 2 ? P.horn : P.hornDark;
  };

  return { dark, seam, scale, crack, moss, belly, hornCol, MOSS, giant, lava };
}

/* ------------------------------ parts ------------------------------ */

function buildParts(P, kind) {
  const K = painter(P, kind);
  const { giant, lava } = K;

  /* ---- body and neck: pivot at the bottom centre of the trunk ---- */
  const trunk = blend(
    [
      ell(0, 17, 0, 15, 13.5, 23),
      limb([0, 19, 12], [0, 25.5, 21], 11, 8.6),
      limb([0, 25.5, 21], [0, 31, 29], 8.6, 7.2),
      limb([0, 16, -14], [0, 15, -23], 10, 7.5),
      ell(12.4, 16, 12, 6, 9.2, 8.8),
      ell(-12.4, 16, 12, 6, 9.2, 8.8),
      ell(11.6, 14, -18, 7.2, 10.4, 10.8),
      ell(-11.6, 14, -18, 7.2, 10.4, 10.8),
    ],
    3,
  );
  const bb = trunk.bb;
  const B = new Part(bb[0] - 1, bb[1] - 1, bb[2] - 1, bb[3] + 1, bb[5] > 0 ? bb[4] + 12 : bb[4], bb[5] + 1);
  B.fill(trunk, (x, y, z, n) => {
    // The underside, and the front of the neck, are belly plate.
    const under = -n[1] + (z > 15 ? 0.95 * n[2] : 0);
    if (under > 0.62 && Math.abs(x) < 10) return K.belly(x, z > 15 ? z + y : z);
    const c = K.crack(x, y, z, 11);
    if (c) return c;
    const m = K.moss(x, y, z, n[1], 21);
    if (m) return m;
    // Darker along the back with a saddle every few scales, paler low on the flank.
    const saddle = n[1] > 0.35 && Math.sin(z * 0.42) > 0.45 ? -0.3 : 0;
    const u = Math.atan2(n[0], n[1]) * 12;
    if (under > 0.45) return mix(K.scale(u, z, 7, 0.3), P.scaleHi, 0.25);
    return K.scale(u, z, 7, -n[1] * 0.2 + saddle);
  });
  // Back fins from the tail root to the nape: thin swept plates, taller over the shoulders.
  for (let z = -19, i = 0; z <= 27; z += giant ? 6 : 5, i++) {
    const top = B.surf(1, 1, 0, z);
    if (top == null) continue;
    const k = Math.sin(clamp01((z + 22) / 52) * Math.PI);
    let h = Math.round((giant ? 6 : 4) + k * (giant ? 6 : 4));
    // The old dragon has broken a few.
    const broken = giant && hash3(i, 2, 5, 77) > 0.7;
    if (broken) h = Math.max(3, h - 4);
    const base = giant ? 5 : 4;
    for (let dy = 0; dy <= h; dy++) {
      const t = dy / h;
      const w = Math.max(1, Math.round(base * (1 - t)));
      const z0 = z - Math.round(t * (z > 16 ? 1 : 3));
      for (let dz = 0; dz < w; dz++)
        for (const x of [-1, 0]) {
          if (broken && dy === h && dz > 0) continue;
          B.set(x, top + dy, z0 - dz, dy === 0 ? P.hornDark : K.hornCol(broken ? t * 0.7 : t, i));
        }
    }
  }

  /* ---- head: pivot at the neck joint, snout toward +z, mouth line at y = -2 ---- */
  const skull = cut(
    blend(
      [
        ell(0, 6.5, 8, 10.5, 8.5, 11.5),
        limb([0, 2, 14], [0, 1, 31], 7.6, 5.4),
        ell(0, 5.6, 31.5, 4.6, 2.8, 4),
        ell(8.3, 2, 6, 4, 5.5, 6.5),
        ell(-8.3, 2, 6, 4, 5.5, 6.5),
        limb([4.5, 12.2, 20], [8.6, 13.6, 7], 2.4, 3),
        limb([-4.5, 12.2, 20], [-8.6, 13.6, 7], 2.4, 3),
      ],
      2.2,
    ),
    (x, y) => -2 - y,
  );
  const hb = skull.bb;
  const H = new Part(-22, -8, -26, 22, 40, hb[5] + 2);
  H.fill(skull, (x, y, z, n) => {
    if (y < -1 && n[1] < -0.5) return Math.abs(x) < 3 && z > 6 ? shade(P.mouth, 0.8) : P.mouth;
    const ax = Math.abs(x);
    // Brow ridges: dark, heavy plates over the eyes.
    if (y > 11.2 && z > 5 && z < 23 && ax > 2.5) return n[1] > 0.6 && (Math.floor(z) & 3) === 0 ? K.seam : K.dark;
    const m = K.moss(x, y, z, n[1], 31);
    if (m) return m;
    const c = K.crack(x, y, z, 13);
    if (c && z < 26) return c;
    // Lip line: a paler row of small plates along the mouth.
    if (y < 0.2 && z > 12) return (Math.floor(z) % 3 === 0 ? K.seam : mix(P.scale, P.belly, 0.45));
    if (z > 27 && y > 4.4) return K.scale(x + 40, z, 15, -0.25, 3);
    return K.scale(Math.atan2(n[0], n[1]) * 9, z, 12, -n[1] * 0.15, 3);
  });
  for (const s of [-1, 1]) {
    // Eye: a slit-pupilled lamp under the brow, in a dark socket.
    for (let z = 14; z <= 21; z++)
      for (let y = 6; y <= 11; y++) {
        const x = H.surf(0, s, y, z);
        if (x == null || Math.abs(x) < 5) continue;
        const ez = z - 15;
        const ey = y - 7;
        const inEye = ez >= 0 && ez <= 5 && ey >= 0 && ey <= 3 && !((ez === 0 || ez === 5) && (ey === 0 || ey === 3));
        if (!inEye) {
          H.set(x, y, z, K.dark);
          continue;
        }
        const pupil = (ez === 2 || ez === 3) && ey >= 0 && ey <= 3 && !(ez === 3 && ey === 3);
        const glint = ez === 4 && ey === 3;
        H.set(x, y, z, glint ? lit(0xffffff) : pupil ? P.pupil : lit(ey === 0 ? shade(P.eye, 0.78) : P.eye));
      }
    // Nostril.
    for (const z of [31, 32]) {
      const y = H.surf(1, 1, s * 3 + (s < 0 ? -1 : 0), z);
      if (y != null) H.set(s * 3 + (s < 0 ? -1 : 0), y, z, lava ? lit(P.ember) : 0x160a0a);
    }
    // Upper teeth hang outside the lower jaw; two long fangs near the front.
    for (let z = 15; z <= 33; z += 3) {
      const x = H.surf(0, s, -2, z);
      if (x == null) continue;
      const fang = z === 30 || z === 24;
      for (let k = 1; k <= (fang ? 5 : z % 2 ? 3 : 2); k++) H.set(x, -2 - k, z, k > 3 ? mix(P.tooth, 0xffffff, 0.4) : P.tooth);
      if (fang) for (let k = 1; k <= 3; k++) H.set(x, -2 - k, z + 1, P.tooth);
    }
    // Main horns: swept back and up from the brow, ringed, pale at the tip.
    const g = giant ? 1.28 : 1;
    hornPath(H, [s * 6, 12, 5], [s * 10.5, 12 + 12 * g, -2 * g], [s * 13.5, 12 + 15 * g, -16 * g], giant ? 3.6 : 3.1, 0.7, (t) => K.hornCol(t, s + 2));
    if (giant) {
      // The old dragon's second pair, low and wide, and a row of cheek spikes.
      hornPath(H, [s * 9, 8, 1], [s * 16, 11, -5], [s * 18, 17, -19], 2.6, 0.6, (t) => K.hornCol(t, s + 5));
      for (let i = 0; i < 3; i++) hornPath(H, [s * 9.5, 2 - i * 2, 3], [s * 13, 1 - i * 2.5, -1], [s * (15 + i), -1 - i * 3, -7 - i], 1.7, 0.5, (t) => K.hornCol(t, i + 8));
    }
    if (!lava) {
      // Forks grow out of the brow horns only on the elder.
      if (giant) {
        hornPath(H, [s * 9, 21, -2], [s * 12, 30, 1], [s * 10, 37, -4], 2.5, 0.6, K.hornCol);
        hornPath(H, [s * 12, 28, -11], [s * 18, 30, -13], [s * 20, 34, -19], 1.9, 0.6, K.hornCol);
      }
      // Swept cheek guards below the eyes, with a shorter inner spur.
      for (let i = 0; i < 2; i++) {
        hornPath(H, [s * 10, 5 - i * 3, 10], [s * 15, 4 - i * 4, 7],
          [s * (giant ? 20 : 17), 8 - i * 6, -2 + i], 2.1, 0.5, K.hornCol);
      }
    }
    // Ear frill: a fan of four horn rays behind the cheek with membrane between them.
    const O = [s * 10, 6.5, 1];
    const R = giant ? 15 : 12.5;
    for (let a = -0.75; a <= 0.95; a += 0.02) {
      const ray = Math.abs(((a + 0.75) / 0.5666) % 1) < 0.07 || a > 0.93;
      const reach = R * (0.72 + 0.28 * Math.abs(Math.cos(((a + 0.75) / 0.5666) * Math.PI)));
      for (let r = 2; r <= (ray ? R : reach); r += 0.5) {
        // Tattered at the rim on the old dragon.
        if (giant && !ray && r > reach - 3 && hash3(Math.round(a * 20), Math.round(r), s, 61) > 0.55) continue;
        const y = O[1] + Math.sin(a) * r;
        const z = O[2] - Math.cos(a) * r;
        const x = O[0] + s * (1 + r * 0.22);
        if (ray) {
          H.set(x, y, z, K.hornCol(r / R, 3));
          if (r < R * 0.6) H.set(x - s, y, z, P.hornDark);
        } else H.set(x, y, z, r > reach - 1.2 ? P.membraneHi : (Math.round(r) & 3) === 0 ? shade(P.membrane, 0.85) : P.membrane);
      }
    }
  }
  // Crest: small fins down the middle of the skull.
  for (const [z, h] of [[14, 3], [9, 4], [4, 5], [-1, 4]]) {
    const top = H.surf(1, 1, 0, z);
    if (top == null) continue;
    for (let dy = 1; dy <= h; dy++) for (let dz = 0; dz < Math.max(1, 3 - dy + 1); dz++) for (const x of [-1, 0]) H.set(x, top + dy, z - dz - Math.round(dy * 0.5), K.hornCol(dy / h, z));
  }
  // Raised chevrons follow the bridge of the muzzle down from the brow.
  if (!lava) {
    for (let z = 15; z <= 30; z++) for (let x = -5; x < 5; x++) {
      const w = Math.abs(x + 0.5);
      const y = H.surf(1, 1, x, z);
      if (y == null || w > 5 - (z - 15) / 5) continue;
      const lip = (z + Math.floor(w)) % 5 === 0;
      H.set(x, y + 1, lip ? P.hornDark : P.scaleLo);
      if (lip || w < 2) H.set(x, y + 2, lip ? 0xffc758 : P.scaleHi);
    }
  }
  // The egg tooth.
  for (let k = 0; k < 2; k++) for (const x of [-1, 0]) H.set(x, 6 + k, 35 - k, k ? P.claw : P.horn);

  /* ---- lower jaw: hinged under the skull, top face at y = 0 ---- */
  const jawF = cut(blend([limb([0, -1.6, 1], [0, -1.4, 30.5], 7.6, 3.6, 1, 0.7), ell(0, -3, 7, 7, 4.2, 7)], 2), (x, y) => y);
  const JW = new Part(-12, -16, -8, 12, 4, 40);
  JW.fill(jawF, (x, y, z, n) => {
    if (n[1] > 0.6 && y > -1.2) {
      const ax = Math.abs(x);
      if (ax < 2.6 && z > 5 && z < 26) return ax < 0.6 ? shade(P.tongue, 0.8) : P.tongue;
      return hash3(x >> 1, 0, z >> 1, 71) > 0.7 ? shade(P.mouth, 0.82) : P.mouth;
    }
    if (n[1] < -0.45) return K.belly(x, z, 6);
    const c = K.crack(x, y, z, 15);
    if (c) return c;
    if (y > -1.4) return Math.floor(z) % 3 === 0 ? K.seam : mix(P.scale, P.belly, 0.45);
    return K.scale(x * 1.2 + y, z, 16, 0.1, 3);
  });
  for (const s of [-1, 1]) {
    for (let z = 8; z <= 29; z += 3) {
      const x = JW.surf(0, s, -1, z);
      if (x == null) continue;
      const xi = x - s;
      const tall = z === 26 || z === 20;
      for (let k = 0; k < (tall ? 4 : 2); k++) JW.set(xi, k, z, P.tooth);
    }
    if (giant) {
      // Chin beard.
      for (let i = 0; i < 3; i++) hornPath(JW, [s * (2 + i * 1.6), -4.5, 10 + i * 5], [s * (2.5 + i * 1.8), -8, 8 + i * 5], [s * (3 + i * 2), -11 + i, 3 + i * 5], 1.6, 0.4, (t) => K.hornCol(t, i + 12));
    }
  }
  for (const x of [-2, 1]) for (let k = 0; k < 3; k++) JW.set(x, k, 31, P.tooth);

  /* ---- legs: pivot at the hip, sole at y = -20 ---- */
  const makeLeg = (rear, seed) => {
    const knee = rear ? [0, -8, 5] : [0, -9, 3];
    const ankle = rear ? [0, -15.5, -3] : [0, -16, -1];
    const f = cut(
      blend(
        [
          limb([0, 1, 0], knee, rear ? 7.2 : 5.6, rear ? 5 : 4.2, rear ? 0.85 : 0.9),
          limb(knee, ankle, rear ? 4.6 : 4, rear ? 3.3 : 3),
          ell(0, -18, 3, rear ? 6.2 : 5.4, 2.6, rear ? 7.2 : 6.4),
          limb([-3.6, -18.4, 6], [-5, -19, 11], 2, 1.4),
          limb([0, -18.4, 6.5], [0, -19, 12.5], 2, 1.4),
          limb([3.6, -18.4, 6], [5, -19, 11], 2, 1.4),
        ],
        1.6,
      ),
      (x, y) => -20 - y,
    );
    const L = new Part(-10, -20, -9, 10, 9, 18);
    L.fill(f, (x, y, z, n) => {
      const c = K.crack(x + seed * 7, y, z, 17);
      if (c) return c;
      if (y < -17.2) {
        // Foot: small knuckle plates, a pale sole edge.
        if (y < -19) return K.dark;
        return (Math.floor(z) & 1) === 0 && n[1] > 0.3 ? K.seam : K.scale(x, z, seed + 3, -0.2, 3);
      }
      // Paler inside of the leg and behind the shin.
      if (n[2] < -0.75 && y < -9) return mix(P.scale, P.belly, 0.4);
      return K.scale(Math.atan2(n[0], n[2]) * 5.5, y, seed, n[2] * 0.15 - 0.05, 3);
    });
    // Claws, hooked down, and the knee claw.
    for (const [x, z] of [[-5, 11], [0, 12.5], [5, 11]]) hornPath(L, [x, -18.6, z], [x * 1.15, -18.2, z + 2.5], [x * 1.2, -20, z + 4.6], 1.5, 0.55, (t) => (t > 0.5 ? P.claw : P.horn));
    hornPath(L, [0, knee[1] + 0.5, knee[2] + (rear ? 4 : 3.4)], [0, knee[1] + 1.5, knee[2] + (rear ? 7 : 6)], [0, knee[1] + (giant ? 5.5 : 4), knee[2] + (rear ? 8.4 : 7)], 1.7, 0.45, (t) => K.hornCol(t * 0.95, seed));
    if (rear) hornPath(L, [0, -15, -5.5], [0, -14.5, -8], [0, -12.5, -9.5], 1.4, 0.4, (t) => K.hornCol(t, seed + 1));
    return L;
  };

  /* ---- wing, built for the +x side: pivot at the shoulder, lying flat at y = 0, trailing edge toward -z ---- */
  const makeWing = () => {
    const W = new Part(-2, -3, -30, 46, 5, 14);
    const Sh = [0, 0];
    const El = [13, 5];
    const Wr = [25, 3.5];
    const tips = [
      [43, -1],
      [38.5, -17],
      [27, -26],
      [3, -17],
    ];
    const poly = [Sh, El, Wr, ...tips];
    const inside = (x, z) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, zi] = poly[i];
        const [xj, zj] = poly[j];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
      }
      return c;
    };
    // How far inside a scalloped trailing edge the point sits (negative: cut away).
    const scallop = (x, z) => {
      let best = Infinity;
      for (let i = 0; i < tips.length - 1; i++) {
        const [ax, az] = tips[i];
        const [bx, bz] = tips[i + 1];
        const ex = bx - ax;
        const ez = bz - az;
        const len = Math.hypot(ex, ez);
        const t = ((x - ax) * ex + (z - az) * ez) / (len * len);
        if (t < 0 || t > 1) continue;
        // Inward is to the right of a -> b for this winding.
        const d = ((x - ax) * ez - (z - az) * ex) / len;
        const depth = len * (giant ? 0.3 : 0.22) * 4 * t * (1 - t);
        best = Math.min(best, d - depth);
      }
      return best;
    };
    for (let z = -29; z < 13; z++)
      for (let x = 0; x < 45; x++) {
        const px = x + 0.5;
        const pz = z + 0.5;
        if (!inside(px, pz)) continue;
        const e = scallop(px, pz);
        if (e < 0) continue;
        // Holes and notches in the old dragon's wings.
        if (giant && vnoise(px * 0.22, 3, pz * 0.22, 5) > 0.74 && px > 8) continue;
        const ang = Math.atan2(pz - Wr[1], px - Wr[0]);
        const far = clamp01(Math.hypot(px - 6, pz - 2) / 34);
        let c = mix(P.membrane, P.membraneHi, far * 0.7);
        const streak = (((ang * 6.5) % 1) + 1) % 1;
        if (streak < 0.14) c = lava || giant ? (hash3(x, 0, z, 9) > 0.45 ? lit(P.vein) : shade(P.membrane, 0.7)) : shade(P.membrane, 0.74);
        else if ((Math.round(Math.hypot(px - Wr[0], pz - Wr[1])) % 6) === 0) c = shade(c, 0.9);
        if (e < 1.3) c = P.membraneHi;
        if (!lava) {
          // Eye spots between the wing fingers and a band following the scallops.
          const d = Math.min(Math.hypot(px - 33, pz + 6), Math.hypot(px - 29, pz + 14),
            Math.hypot(px - 18, pz + 12) * 0.78);
          if (e < 3) c = e < 1.5 ? 0xffce67 : K.dark;
          if (d < 4) c = d > 3 ? K.dark : d > 2 ? 0xffda73 : d > 1 ? P.scaleLo : lit(P.vein);
        }
        W.set(x, 0, z, c);
      }
    const bone = (a, b, r0, r1, col) => {
      const f = limb([a[0], 0.5, a[1]], [b[0], 0.5, b[1]], r0, r1);
      W.fill(f, (x, y, z) => (typeof col === 'function' ? col(x, y, z) : col), K.dark);
    };
    const arm = (x, y, z) => K.scale(z + y, x, 41, -0.1, 3);
    bone(Sh, El, 2.7, 2.1, arm);
    bone(El, Wr, 2.1, 1.7, arm);
    for (const t of tips.slice(0, 3)) bone(Wr, t, 1.5, 0.8, K.dark);
    bone(Sh, tips[3], 1.3, 0.7, K.dark);
    // Thumb claw at the wrist and a small claw on each finger tip.
    hornPath(W, [Wr[0], 0.5, Wr[1]], [Wr[0] + 1.5, 1, Wr[1] + 3], [Wr[0] + 3.5, 0, Wr[1] + 6], 1.5, 0.5, (t) => (t > 0.45 ? P.claw : P.horn));
    for (const t of tips.slice(0, 3)) W.set(t[0], 0, t[1], P.claw);
    // Shoulder knob where the wing meets the back.
    W.fill(ell(0.5, 0.5, 0.5, 3.2, 2.6, 3.4), (x, y, z) => arm(x, y, z), K.dark);
    return W;
  };

  /* ---- tail: three segments, each reaching toward -z from its joint ---- */
  const makeTail = (r0, r1, len, seed, tip) => {
    const pad = tip ? 14 : 2;
    const T = new Part(-r0 - 4, -r0 - 2, -len - pad, r0 + 4, r0 + 8, 3);
    const f = limb([0, 0, 1.5], [0, 0, -len], r0, r1);
    T.fill(f, (x, y, z, n) => {
      if (n[1] < -0.6 && Math.abs(x) < r0 * 0.7) return K.belly(x, z, r0 * 0.8);
      const c = K.crack(x, y, z + seed * 9, 19);
      if (c) return c;
      const m = K.moss(x, y, z, n[1], seed);
      if (m) return m;
      return K.scale(Math.atan2(n[0], n[1]) * r0 * 0.9, z, seed, -n[1] * 0.2 + (Math.sin((z - seed * 7) * 0.42) > 0.45 && n[1] > 0.35 ? -0.3 : 0), 3);
    });
    for (let z = -2; z >= -len + 2; z -= 5) {
      const top = T.surf(1, 1, 0, z);
      if (top == null) continue;
      const h = Math.max(2, Math.round(r0 * (giant ? 0.75 : 0.55)));
      for (let dy = 1; dy <= h; dy++) for (let dz = 0; dz < Math.max(1, 3 - dy + 1); dz++) for (const x of [-1, 0]) T.set(x, top + dy - 1, z - dz - dy, dy === 1 ? P.hornDark : K.hornCol(dy / h, z));
    }
    if (tip) {
      // The tail fin: a flat leaf with a horn rim and a midrib. The giant's is barbed.
      const L = 15;
      for (let k = 0; k <= L; k++) {
        const t = k / L;
        const w = Math.max(0.6, 6.4 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)), 0.7));
        const z = -len + 3 - k;
        for (let x = -Math.round(w); x < Math.round(w); x++) {
          const edge = x === -Math.round(w) || x === Math.round(w) - 1 || k === L;
          const rib = x === -1 || x === 0;
          for (const y of [-1, 0]) T.set(x, y, z, edge ? K.hornCol(0.3 + t * 0.6, 21) : rib ? K.seam : (k & 3) === 0 ? P.scale : P.scaleHi);
        }
        if (giant && k % 4 === 2 && k < L - 2) for (const s of [-1, 1]) for (let j = 0; j < 3; j++) for (const y of [-1, 0]) T.set(s > 0 ? Math.round(w) + j : -Math.round(w) - 1 - j, y, z + j, j === 2 ? P.claw : P.horn);
      }
    }
    return T;
  };

  return {
    body: B,
    head: H,
    jaw: JW,
    legFront: makeLeg(false, 21),
    legRear: makeLeg(true, 24),
    wing: makeWing(),
    tail: [makeTail(8.6, 6.2, 20, 30, false), makeTail(6.2, 4.2, 18, 31, false), makeTail(4.2, 2, 14, 32, true)],
  };
}

/* ------------------------------ assembly ------------------------------ */

// Keep the dragon finishes local so crafted equipment retains its own palette.
const PALETTES = {
  green: { ...BUDGE, scaleLo: 0x10503e, scale: 0x179762, scaleHi: 0x77dda3, belly: 0xffda84,
    hornDark: 0x935021, membrane: 0x103658, membraneHi: 0x2be2c8, vein: 0x9fffea },
  lava: LAVA_BUDGE,
  giant: { ...GIANT_BUDGE, scaleLo: 0x092e30, scale: 0x116047, scaleHi: 0x71ba55, belly: 0xffbf5d,
    hornDark: 0x763813, membrane: 0x752337, membraneHi: 0xff9327, vein: 0xafff63 },
};
const KINDS = {};

/** Geometry of one kind of Budge Dragon, built on first use. `tris` is the triangle count of one dragon. */
export function budgeKind(kind = 'green') {
  if (KINDS[kind]) return KINDS[kind];
  const parts = buildParts(PALETTES[kind] || BUDGE, kind);
  const geo = (p) => p.geometry();
  const g = {
    body: geo(parts.body),
    head: geo(parts.head),
    jaw: geo(parts.jaw),
    legFront: geo(parts.legFront),
    legRear: geo(parts.legRear),
    wing: geo(parts.wing),
    tail: parts.tail.map(geo),
  };
  const count = (e) => ['solid', 'glow'].reduce((n, k) => n + (e[k] ? e[k].index.count / 3 : 0), 0);
  const tris = count(g.body) + count(g.head) + count(g.jaw) + 2 * count(g.legFront) + 2 * count(g.legRear) + 2 * count(g.wing) + g.tail.reduce((n, e) => n + count(e), 0);
  KINDS[kind] = { geo: g, tris };
  return KINDS[kind];
}

const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

function meshOf(e, mat) {
  const grp = new THREE.Group();
  for (const k of ['solid', 'glow']) {
    if (!e[k]) continue;
    const m = new THREE.Mesh(e[k], k === 'solid' ? mat : glowMat);
    m.castShadow = k === 'solid';
    // Shared between every dragon of the kind: Monster.dispose leaves it alone.
    m.userData.sharedGeo = true;
    grp.add(m);
  }
  return grp;
}

/** A Budge Dragon of the given kind ('green', 'lava' or 'giant'): { root, mat, parts } as monsters.js animates it. */
export function buildBudge(kind = 'green') {
  const { geo } = budgeKind(kind);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const U = S_OLD;

  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  bodyG.position.y = 6 * U;
  root.add(bodyG);
  const body = meshOf(geo.body, mat);
  bodyG.add(body);

  const head = new THREE.Group();
  head.position.set(0, 16 * U, 16 * U);
  head.add(meshOf(geo.head, mat));
  bodyG.add(head);
  const jaw = new THREE.Group();
  jaw.position.set(0, -1 * U, 0);
  jaw.add(meshOf(geo.jaw, mat));
  head.add(jaw);

  const wings = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * 5.4 * U, 13 * U, 4 * U);
    const m = meshOf(geo.wing, mat);
    m.scale.x = side;
    g.add(m);
    g.rotation.z = side * 0.7;
    bodyG.add(g);
    wings.push(g);
  }

  const legs = [];
  for (const [lx, lz, e] of [[-4.6, 6.5, geo.legFront], [4.6, 6.5, geo.legFront], [-5.4, -8.5, geo.legRear], [5.4, -8.5, geo.legRear]]) {
    const g = new THREE.Group();
    g.position.set(lx * U, 10 * U, lz * U);
    g.add(meshOf(e, mat));
    root.add(g);
    legs.push(g);
  }

  const tail = [];
  const lens = [10, 9, 8];
  let parent = bodyG;
  geo.tail.forEach((e, i) => {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? 7.5 * U : 0, i === 0 ? -10 * U : -(lens[i - 1] - 0.5) * U);
    g.add(meshOf(e, mat));
    parent.add(g);
    parent = g;
    tail.push(g);
  });

  return { root, mat, parts: { body, bodyG, head, jaw, legs, tail, wings } };
}
