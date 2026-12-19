import * as THREE from 'three';
import { VoxelModel, hash3, jitter, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { vnoise } from './monsterKit.js';

/**
 * Volcanum: the dragon of the volcanic wasteland, sculpted to the volcanic
 * dragon reference. Charcoal scale plates stand proud of a net of glowing
 * lava cracks, the chest and belly burn yellow-hot, violet wing sails hang
 * from black, lava-veined finger bones, a crown of ridged horns sweeps back from
 * the skull, ember-tipped rock spines run down the back, and the tail ends in
 * a spiked mace.
 *
 * Every painter below works in "units" (one unit = 0.05 world, the scale the
 * rig and its animation were written for) and is rasterised at K voxels per
 * unit, so the joints stay where volcanumAI.js expects them.
 */
const K = 2;
const S = 0.05 / K;
/** Marks a colour as emissive: put() strips the flag and sets the voxel glowing. */
const G = 0x1000000;
const lit = (c) => (c & 0xffffff) | G;
/** The voxel engine's own glow bit, as stored in a model. */
const STORED_GLOW = 1 << 25;

const C = {
  s0: 0x0e0c15,
  s1: 0x1b1925,
  s2: 0x282739,
  s3: 0x393647,
  b0: 0x140c0a,
  b1: 0x24130c,
  m0: 0x1e0a44,
  m1: 0x321264,
  m2: 0x4a2090,
  m3: 0x6a3ab2,
  mPink: 0x8a3a9c,
  mPale: 0x8a5cd0,
  ember: 0xc23a0a,
  glow: 0xff5a12,
  glowHi: 0xffb040,
  white: 0xffeeb0,
  mouth: 0x2a0a04,
};

const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(x, y, z, s));

function put(M, x, y, z, c) {
  M.set(x, y, z, c & 0xffffff, (c & G) !== 0);
}

function meshFrom(model, ox, oy, oz, mat) {
  const g = model.build(S, ox * K, oy * K, oz * K, 1, { cullGlow: true });
  const grp = new THREE.Group();
  if (g.solid) {
    const m = new THREE.Mesh(g.solid, mat);
    m.castShadow = true;
    grp.add(m);
  }
  if (g.glow) grp.add(new THREE.Mesh(g.glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
  return grp;
}

const newModel = (ux, uy, uz) => new VoxelModel(Math.ceil(ux * K), Math.ceil(uy * K), Math.ceil(uz * K));

/* ------------------------------ palettes ------------------------------ */

/** Obsidian plate: chunky tonal patches with fine flecks. */
const plate = (x, y, z, seed = 3) => {
  const n = hash3(x >> 2, y >> 2, z >> 2, seed);
  const f = hash3(x, y, z, seed + 5);
  let c = n > 0.82 ? C.s3 : n > 0.45 ? C.s2 : n > 0.14 ? C.s1 : C.s0;
  if (f > 0.9) c = shade(c, 1.22);
  else if (f < 0.12) c = shade(c, 0.74);
  return J(c, x, y, z, seed, 0.03);
};

/** Rock spine: charcoal root, dark red shaft, ember tip. */
const spineC = (t, x, y, z) => {
  if (t > 0.9) return lit(C.glowHi);
  if (t > 0.76) return lit(C.glow);
  if (t > 0.58) return J(0x8a2a0c, x, y, z, 7, 0.05);
  if (t > 0.36) return J(0x3c1a12, x, y, z, 7, 0.05);
  return plate(x, y, z, 7);
};

/** The ridges at the base cool to bronze, then give way to ivory tips. */
const hornC = (t, x, y, z) => {
  const base = t < 0.18 ? 0x3d2125 : t < 0.38 ? 0x88402a : t < 0.6 ? 0xce7237 : t < 0.82 ? 0xf4b25b : 0xffe0a0;
  const ring = t < 0.7 && (t * 7) % 1 < 0.23 ? 0.62 : 1;
  return J(shade(base, ring), x, y, z, 8, 0.04);
};

const clawC = (t, x, y, z) => {
  const base = t < 0.25 ? 0x2a1a14 : t < 0.55 ? 0x5e3620 : t < 0.82 ? 0xb06a2c : 0xf0ae5a;
  return J(base, x, y, z, 9, 0.04);
};

const toothC = (t, x, y, z) => J(t < 0.25 ? 0xb47a40 : t < 0.7 ? 0xdcc8a0 : 0xfff2d6, x, y, z, 10, 0.03);

/* ------------------------------- shapes ------------------------------- */

/** Ellipsoid in units; colour(x, y, z, dx, dy, dz) gets voxel coords and the normalised offset. */
function blob(M, cx, cy, cz, rx, ry, rz, color, seed = 1, noise = 0.12, yFlat = -99) {
  cx *= K; cy *= K; cz *= K; rx *= K; ry *= K; rz *= K;
  const yMin = yFlat * K;
  for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++)
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        if (y < yMin) continue;
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d <= 1 + (hash3(x >> 1, y >> 1, z >> 1, seed) - 0.5) * noise) put(M, x, y, z, typeof color === 'function' ? color(x, y, z, dx, dy, dz) : color);
      }
}

/** A round tube through points (units), radius r0 -> r1; colour(t, x, y, z). */
function tube(M, pts, r0, r1, color, pow = 1) {
  const P = pts.map((p) => [p[0] * K, p[1] * K, p[2] * K]);
  const lens = [];
  let total = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]);
    lens.push(l);
    total += l;
  }
  let acc = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const n = Math.max(1, Math.ceil(lens[i] * 1.7));
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const t = total ? (acc + lens[i] * u) / total : 0;
      const r = Math.max(0.72, (r0 + (r1 - r0) * t ** pow) * K);
      const x = P[i][0] + (P[i + 1][0] - P[i][0]) * u;
      const y = P[i][1] + (P[i + 1][1] - P[i][1]) * u;
      const z = P[i][2] + (P[i + 1][2] - P[i][2]) * u;
      const r2 = r * r;
      for (let iz = Math.floor(z - r); iz <= Math.floor(z + r); iz++)
        for (let iy = Math.floor(y - r); iy <= Math.floor(y + r); iy++)
          for (let ix = Math.floor(x - r); ix <= Math.floor(x + r); ix++) {
            const ex = ix + 0.5 - x;
            const ey = iy + 0.5 - y;
            const ez = iz + 0.5 - z;
            if (ex * ex + ey * ey + ez * ez > r2) continue;
            const c = typeof color === 'function' ? color(t, ix, iy, iz) : color;
            if (c != null) put(M, ix, iy, iz, c);
          }
    }
    acc += lens[i];
  }
}

/** Points along a quadratic curve a -> (b) -> c, for swept horns and claws. */
function curve(a, b, c, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]);
  }
  return out;
}

/** A straight spike from a base point along a direction (units). */
function spike(M, x, y, z, dx, dy, dz, len, r, color = spineC) {
  const l = Math.hypot(dx, dy, dz) || 1;
  tube(M, [[x, y, z], [x + (dx / l) * len, y + (dy / l) * len, z + (dz / l) * len]], r, 0.12, color, 0.85);
}

/** Highest filled voxel (in units) of column (x, z), or -1. */
function topY(M, ux, uz) {
  const x = Math.floor(ux * K);
  const z = Math.floor(uz * K);
  for (let y = M.sy - 1; y >= 0; y--) if (M.has(x, y, z)) return (y + 1) / K;
  return -1;
}

/* --------------------------- scales and lava --------------------------- */

const isDark = (c) => {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  return r < 90 && g < 72 && b < 80 && Math.abs(r - b) < 30;
};

/** Distance gap to the nearest scale edge, and that scale's own random number. */
function scaleAt(x, y, z, cs, seed) {
  const cx = Math.floor(x / cs);
  const cy = Math.floor(y / cs);
  const cz = Math.floor(z / cs);
  let d1 = 1e9;
  let d2 = 1e9;
  let id = 0;
  for (let k = -1; k <= 1; k++)
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const ax = cx + i;
        const ay = cy + j;
        const az = cz + k;
        const px = (ax + hash3(ax, ay, az, seed)) * cs;
        const py = (ay + hash3(ay, az, ax, seed + 1)) * cs;
        const pz = (az + hash3(az, ax, ay, seed + 2)) * cs;
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py, z + 0.5 - pz);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = hash3(ax, ay, az, seed + 3);
        } else if (d < d2) d2 = d;
      }
  return { edge: d2 - d1, id };
}

const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Raised basalt scales with beveled rims and recessed, selectively lit fissures. */
function scales(M, seed, { cell = 3.4, heat = () => 0.34, raise = true } = {}) {
  const cs = cell * K;
  const surface = (x, y, z) => NB.some(([a, b, c]) => !M.has(x + a, y + b, z + c));
  if (raise) {
    const add = [];
    for (let z = 0; z < M.sz; z++)
      for (let y = 0; y < M.sy; y++)
        for (let x = 0; x < M.sx; x++) {
          if (M.has(x, y, z)) continue;
          let dark = 0;
          let other = false;
          for (const [a, b, c] of NB) {
            const v = M.get(x + a, y + b, z + c);
            if (!v) continue;
            if (isDark(v & 0xffffff) && !(v & STORED_GLOW)) dark++;
            else other = true;
          }
          if (!dark || other) continue;
          const s = scaleAt(x, y, z, cs, seed);
          if (s.edge > 1.5 && s.id > 0.42) add.push(x, y, z, s.id);
        }
    for (let i = 0; i < add.length; i += 4) {
      const [x, y, z, id] = [add[i], add[i + 1], add[i + 2], add[i + 3]];
      M.set(x, y, z, J(id > 0.8 ? C.s3 : id > 0.6 ? C.s2 : C.s1, x, y, z, seed, 0.035));
    }
  }
  for (let z = 0; z < M.sz; z++)
    for (let y = 0; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        const v = M.get(x, y, z);
        if (!v || !isDark(v & 0xffffff) || !surface(x, y, z)) continue;
        const s = scaleAt(x, y, z, cs, seed);
        const h = clamp(heat(x / K, y / K, z / K) + (vnoise(x * 0.09, y * 0.09, z * 0.09, seed + 9) - 0.5) * 0.34, 0, 1);
        const w = 0.2 + h * 0.48;
        if (s.edge < w) {
          const core = s.edge < w * 0.5;
          let c = 0x0a070e;
          if (h > 0.68) c = lit(core ? C.white : C.glowHi);
          else if (h > 0.44) c = lit(core ? C.glowHi : C.glow);
          else if (h > 0.32) c = lit(core ? C.glow : C.ember);
          else if (h > 0.22) c = 0x78211b;
          put(M, x, y, z, c);
        } else {
          const base = s.id > 0.78 ? C.s3 : s.id > 0.46 ? C.s2 : C.s1;
          const rim = s.edge < w + 0.62 && !M.has(x, y + 1, z);
          put(M, x, y, z, J(rim ? shade(base, 1.44) : base, x, y, z, seed, 0.035));
        }
      }
}

/** Molten underside: yellow-white at the core, cooling through orange to dark crust, with plate bands. */
function molten(h, band, x, y, z) {
  let c;
  if (band) c = h > 0.66 ? lit(C.glow) : h > 0.4 ? 0x4a1a0a : C.b0;
  else if (h > 0.8) c = lit(C.white);
  else if (h > 0.64) c = lit(C.glowHi);
  else if (h > 0.48) c = lit(0xff7a1a);
  else if (h > 0.34) c = lit(C.ember);
  else if (h > 0.22) c = 0x5a1e0c;
  else c = (z >> 2) & 1 ? C.b1 : C.b0;
  return c & G ? lit(J(c & 0xffffff, x, y, z, 5, 0.03)) : J(c, x, y, z, 5, 0.03);
}

/* -------------------------------- body -------------------------------- */
const BO = { x: 14, y: 4, z: 21 };

/** Heat of the body in units: the furnace sits low in the chest. */
const bodyHeat = (x, y, z) => clamp(1.08 - Math.hypot((x - 14) / 10, (y - 8) / 10, (z - 23) / 19), 0.2, 1);

function paintBody() {
  const B = newModel(30, 40, 58);
  const cx = 14;
  const skin = (seed, chest = false) => (x, y, z, dx, dy, dz) => {
    const under = (dy < -0.36 && Math.abs(dx) < 0.72) || (chest && dz > 0.5 && dy < 0.3 && Math.abs(dx) < 0.6);
    if (!under) return plate(x, y, z, seed);
    const h = bodyHeat(x / K, y / K, z / K) + (hash3(x >> 1, y >> 1, z >> 1, 61) - 0.5) * 0.1;
    const band = chest && dz > 0.5 ? y % (3 * K) === 0 : z % (3 * K) === 0;
    return molten(h, band || Math.abs(x + 0.5 - cx * K) < 0.6, x, y, z);
  };
  blob(B, cx, 10, 9.5, 6.7, 5.9, 8.5, skin(7), 7);
  blob(B, cx, 10.5, 17, 7.4, 6.4, 9, skin(8), 8);
  blob(B, cx, 12, 26.5, 8.2, 7.4, 7.8, skin(9, true), 9);
  for (const s of [-1, 1]) {
    // Haunches, shoulders and the heavy pauldrons over the forelimb roots.
    blob(B, cx + s * 6.6, 8.4, 10.5, 3.7, 4.9, 5.6, (x, y, z) => plate(x, y, z, 21), 21);
    blob(B, cx + s * 6.4, 14.2, 25.5, 3.4, 3.8, 4.4, (x, y, z) => plate(x, y, z, 22), 22);
    blob(B, cx + s * 8.6, 17, 25.4, 3, 3.5, 4.6, (x, y, z) => plate(x, y, z, 116), 116, 0.1);
    // Ribs framing the furnace.
    for (let r = 0; r < 4; r++) {
      const z = 12 + r * 4.4;
      tube(B, [[cx + s * 2.6, 5.6 + r * 1.1, z], [cx + s * 6.2, 7.6 + r * 1.2, z + 0.6], [cx + s * 7.4, 11 + r * 1.1, z + 1]], 0.85, 0.5, (t, x, y, zz) => plate(x, y, zz, 117 + r));
    }
    // Shoulder horn and hip spur.
    spike(B, cx + s * 9, 19.4, 25, s * 0.75, 0.8, -0.55, 6.5, 1.25);
    spike(B, cx + s * 10.2, 17.2, 27, s * 1, 0.35, 0.1, 3.4, 0.9);
    spike(B, cx + s * 7.6, 12.4, 8.6, s * 0.9, 0.5, -0.6, 3.6, 0.9);
  }
  // Ember-tipped spines down the back, with a smaller row on each flank.
  for (let z = 4.5; z <= 31; z += 2.5) {
    const top = topY(B, cx, z);
    if (top < 0) continue;
    const h = 4.2 + 3.4 * Math.sin(clamp((z - 3) / 29, 0, 1) * Math.PI) + (hash3(z * 4, 1, 2, 88) - 0.5);
    spike(B, cx, top - 1, z, 0, 1, -0.55, h + 1, 1.5);
    for (const s of [-1, 1]) {
      const st = topY(B, cx + s * 3.2, z + 1.2);
      if (st > 0) spike(B, cx + s * 3.2, st - 0.8, z + 1.2, s * 0.55, 1, -0.5, h * 0.42 + 1, 0.9);
    }
  }
  scales(B, 301, { heat: (x, y, z) => bodyHeat(x, y, z) * 0.8 });
  // The breast plates overlap from the sides, leaving a V of exposed fire.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = 8.2 + i * 2.15;
      const z = 33.2 + i * 0.44;
      const shell = (t, x, y, z) => J(t < 0.32 ? 0x84402b : t < 0.7 ? C.s3 : C.s2, x, y, z, 120 + i);
      tube(B, [[cx + s * (1.25 + i * 0.6), y - 1.4, z - 1], [cx + s * 5, y, z - 1.8], [cx + s * 8, y + 2, 28]], 1.04, 1.52, shell);
    }
  }
  return B;
}

/* ------------------------------- neck -------------------------------- */
function paintNeck() {
  const N = newModel(30, 40, 58);
  const cx = 14;
  // [cy, cz, rx, ry, rz]: a chain of overlapping rings rising to the skull.
  const a = [15.5, 33.2, 4.7, 4.9, 4.3];
  const b = [27, 42.6, 3.4, 3.7, 3.5];
  const rings = [];
  for (let i = 0; i <= 6; i++) rings.push(a.map((v, k) => v + (b[k] - v) * (i / 6)));
  rings.forEach(([cy, cz, rx, ry, rz], i) => {
    blob(N, cx, cy, cz, rx, ry, rz, (x, y, z, dx, dy, dz) => {
      // The throat faces forward and down: glowing bands between dark plates.
      if (dz - dy * 0.55 > 0.42 && Math.abs(dx) < 0.66) {
        const band = ((y * 0.76 + z * 0.65) / K - Math.abs(dx) * 1.8) % 2.6;
        if (band < 0.9) return molten(0.78 - i * 0.034 - Math.abs(dx) * 0.3, false, x, y, z);
        return band < 1.45 ? 0x943321 : 0x3a1a1e;
      }
      return plate(x, y, z, 10 + i);
    }, 10 + i);
    // Side scutes and a spine on the nape of each ring.
    for (const s of [-1, 1]) blob(N, cx + s * (rx - 0.5), cy + 0.4, cz - 0.4, 1.3, 2, 1.9, (x, y, z) => plate(x, y, z, 130 + i), 130 + i, 0.08);
    spike(N, cx, cy + ry * 0.62, cz - rz * 0.62, 0, 0.8, -0.72, 4.4 - i * 0.28, 0.95);
  });
  scales(N, 302, { cell: 3, heat: () => 0.38 });
  return N;
}

/* -------------------------------- head -------------------------------- */
/** The head is painted 8 units forward of its pivot so the horn crown has room behind. */
const HZ = 8;
const HO = { x: 15, y: 8, z: 10 + HZ };

function paintHead() {
  const H = newModel(32, 42, 44 + HZ + 2);
  const cx = 15;
  const Z = (z) => z + HZ;
  const skull = (seed) => (x, y, z, dx, dy) => (dy < -0.55 ? J(C.s0, x, y, z, seed, 0.03) : plate(x, y, z, seed));
  blob(H, cx, 13, Z(15), 7.4, 6.2, 8.2, skull(40), 40);
  blob(H, cx, 11.4, Z(24), 5.6, 4.4, 6.6, skull(41), 41, 0.12, 7);
  blob(H, cx, 10.6, Z(30.5), 4.5, 3.6, 5, skull(42), 42, 0.1, 7);
  blob(H, cx, 10, Z(35.5), 3.6, 3.1, 4, skull(43), 43, 0.1, 7);
  blob(H, cx, 10.4, Z(38.6), 2.9, 2.7, 2.1, skull(44), 44, 0.08, 7);
  blob(H, cx, 10.1, Z(41), 2.1, 2.1, 1.6, skull(44), 144, 0.08, 7.6);
  // Snout ridge.
  tube(H, [[cx, 16.5, Z(22)], [cx, 14.4, Z(30)], [cx, 13.2, Z(38)]], 1.3, 0.8, (t, x, y, z) => plate(x, y, z, 141));

  for (const s of [-1, 1]) {
    blob(H, cx + s * 5.2, 11.2, Z(17), 2.9, 3.4, 4.4, (x, y, z) => plate(x, y, z, 45), 45, 0.1);
    // Broad, outward sweeping crown with hooked tips and a shorter jaw pair.
    tube(H, curve([cx + s * 3, 17.4, Z(14)], [cx + s * 10, 30, Z(10)], [cx + s * 6, 29, Z(-6.8)], 14), 2.7, 0.15, hornC, 1.12);
    tube(H, curve([cx + s * 6.3, 15.6, Z(12)], [cx + s * 13.5, 16.7, Z(5)], [cx + s * 13, 23.8, Z(-4)], 10), 1.95, 0.16, hornC);
    tube(H, curve([cx + s * 6.5, 11, Z(13)], [cx + s * 10.6, 8.2, Z(6)], [cx + s * 12, 12, Z(0)]), 1.5, 0.16, hornC);
  }
  // Crest spines between the horns and a small nose horn.
  for (const [z, h] of [[15, 3.2], [11.5, 4.6], [8, 3.6]]) {
    const top = topY(H, cx, Z(z));
    if (top > 0) spike(H, cx, top - 0.8, Z(z), 0, 0.9, -0.7, h, 0.9);
  }
  tube(H, curve([cx, 11.8, Z(40)], [cx, 15.3, Z(40.5)], [cx, 17.6, Z(37.6)]), 1.34, 0.15, hornC);

  // Mouth roof glows with the fire behind it.
  const roof = Math.floor(7 * K);
  for (let z = Math.floor(Z(16) * K); z <= Math.floor(Z(40) * K); z++)
    for (let x = Math.floor((cx - 3.4) * K); x < Math.ceil((cx + 3.4) * K); x++) {
      if (!H.has(x, roof, z) || H.has(x, roof - 1, z)) continue;
      const side = Math.abs(x + 0.5 - cx * K) / K;
      put(H, x, roof, z, side < 1.1 ? lit(C.glowHi) : side < 2.2 ? lit(C.glow) : J(C.mouth, x, roof, z, 50, 0.03));
    }
  scales(H, 303, { cell: 3.5, heat: (x, y) => 0.16 + clamp((12 - y) / 20, 0, 0.18) });

  // Layer the facial armor over the hide so the cracks cannot cut through the eyes.
  const ridge = (t, x, y, z) => J(t < 0.25 ? 0x342737 : t < 0.72 ? 0x554356 : 0x856055, x, y, z, 145);
  for (const s of [-1, 1]) {
    const at = (x, y, z) => [cx + s * x, y, Z(z)];
    for (let i = 0; i < 3; i++) {
      const y = 13.5 - i * 2.15;
      const z = 19 - i;
      tube(H, [at(5.6, y, z), at(8.2, y, z - 3), at(11.7 - i, y + 2 - i, z - 8)], 1.72, 0.18, ridge);
      tube(H, [at(7.2, y - 0.9, z - 1.4), at(9.3, y - 0.7, z - 4.6)], 0.46, 0.22, lit(i ? C.ember : C.glow));
    }
    // Recessed socket, slanted amber iris and black vertical pupil.
    blob(H, ...at(5.4, 14.6, 20.7), 1.96, 1.88, 3, 0x100915, 48, 0);
    blob(H, ...at(5.95, 14.7, 20.9), 1.72, 1.23, 2.4, (x, y, z, dx, dy, dz) => {
      const u = dz - s * dx * 0.36;
      if (Math.abs(u) < 0.17 && Math.abs(dy) < 0.86) return 0x130715;
      return lit(Math.abs(u) < 0.46 ? C.white : Math.abs(dy) < 0.65 ? C.glowHi : C.glow);
    }, 49, 0);
    tube(H, [at(2.6, 15.6, 25), at(6, 15.95, 22), at(7.35, 17.5, 17), at(8, 20, 13)], 1.36, 0.36, ridge);
    tube(H, [at(3.2, 16.7, 24), at(6, 17.1, 21.7), at(7.45, 18.5, 17)], 0.46, 0.18, lit(C.glow));
    tube(H, [at(4.4, 12.8, 24.2), at(6.75, 13.35, 21), at(8.2, 14.5, 17.2)], 0.81, 0.4, ridge);
    for (let i = 0; i < 4; i++) {
      const y = 13.2 + i * 0.88;
      const z = 36 - i * 3.1;
      tube(H, [at(0, y, z), at(2.6 + i * 0.42, y + 0.1, z - 2.9)], 0.84, 0.35, ridge);
    }
    blob(H, ...at(2, 12, 38.6), 1.1, 1, 1.48, 0x160f1b, 46, 0);
    tube(H, [at(2.6, 12.6, 39.4), at(2.8, 12.4, 38.1)], 0.42, 0.28, lit(C.glow));

    // Sink each root into the upper lip and curve the long canines back.
    for (let z = 22; z <= 41; z += 2.6) {
      const half = z < 27 ? 4.25 : z < 33 ? 3.5 : z < 37.5 ? 2.8 : z < 40 ? 2.1 : 1.35;
      const canine = z > 34 && z < 38;
      const len = canine ? 3.8 : 1.1 + hash3(z * 8, 1, 3, 90) * 0.9;
      tube(H, [at(half, 9.8, z), at(half, 7.4, z + 0.15), at(half - 0.32, 7.2 - len, z - len * 0.26)], canine ? 1.03 : 0.76, 0.14, toothC, 1.35);
    }
  }
  return H;
}

function paintJaw() {
  const Jw = newModel(18, 14, 30);
  const cx = 9;
  const under = (seed) => (x, y, z, dx, dy) => {
    if (dy < -0.3 && Math.abs(dx) < 0.6) return molten(z % (2 * K) < K ? 0.5 : 0.28, false, x, y, z);
    return plate(x, y, z, seed);
  };
  blob(Jw, cx, 4, 8, 5.4, 2.6, 7.4, under(51), 51, 0.1);
  blob(Jw, cx, 3.6, 15.5, 4.3, 2.3, 5.2, under(52), 52, 0.1);
  blob(Jw, cx, 3.2, 21.5, 3.2, 2.1, 4.4, under(53), 53, 0.1);
  blob(Jw, cx, 2.8, 26, 2.3, 1.8, 2.3, under(54), 54, 0.1);
  // The floor of the mouth is a bed of fire.
  for (let z = Math.floor(4 * K); z <= Math.floor(26 * K); z++)
    for (let x = Math.floor((cx - 3.4) * K); x < Math.ceil((cx + 3.4) * K); x++) {
      let y = -1;
      for (let k = Jw.sy - 1; k >= 0; k--) if (Jw.has(x, k, z)) { y = k; break; }
      if (y < 4 * K) continue;
      const side = Math.abs(x + 0.5 - cx * K) / K;
      put(Jw, x, y, z, side < 1.2 ? lit(hash3(x >> 1, 0, z >> 1, 56) > 0.5 ? C.white : C.glowHi) : side < 2.3 ? lit(C.glow) : J(C.mouth, x, y, z, 55, 0.03));
    }
  for (const s of [-1, 1]) {
    for (let z = 8.6; z <= 26; z += 2.6) {
      const half = z < 13 ? 4.4 : z < 19 ? 3.5 : z < 23.5 ? 2.6 : 1.7;
      const len = z > 21 && z < 25 ? 2.2 : 0.9 + hash3(z * 8, s, 4, 91) * 0.8;
      tube(Jw, [[cx + s * half, 3.45, z], [cx + s * (half + 0.1), 5.2 + len, z - 0.25]], 0.75, 0.14, toothC, 1.25);
    }
    // Jaw-hinge and chin spikes.
    spike(Jw, cx + s * 5, 2.6, 5.5, s * 0.8, -0.3, -0.7, 3.6, 0.8);
    spike(Jw, cx + s * 2.2, 1.6, 19, s * 0.3, -0.9, -0.3, 2.2, 0.6);
  }
  spike(Jw, cx, 1.4, 24, 0, -0.9, -0.35, 2.6, 0.7);
  scales(Jw, 304, { cell: 2.8, heat: () => 0.36 });
  return Jw;
}

/* -------------------------------- legs -------------------------------- */
function paintThigh(w, seed) {
  const U = newModel(w, 16, 16);
  const cx = w / 2;
  const P = (x, y, z) => plate(x, y, z, seed);
  blob(U, cx, 9.4, 8, 4.8, 5.6, 5.4, P, seed, 0.12);
  blob(U, cx, 13, 8, 3.6, 2.6, 4.2, P, seed + 1, 0.12);
  blob(U, cx, 3.6, 7, 3.2, 2.8, 3.4, P, seed + 2, 0.1);
  // Knee guard and spur.
  blob(U, cx, 4.2, 9.6, 2.4, 2, 1.6, P, seed + 3, 0.08);
  spike(U, cx, 4.6, 5, 0, 0.15, -1, 4, 0.95);
  scales(U, seed + 300, { cell: 3, heat: (x, y) => 0.31 - y * 0.008 });
  return U;
}

function paintShin(w, seed) {
  const L = newModel(w + 2, 20, 28);
  const cx = (w + 2) / 2;
  const P = (x, y, z) => plate(x, y, z, seed);
  blob(L, cx, 14.6, 7, 3.3, 5.4, 3.6, P, seed, 0.12);
  blob(L, cx, 8.6, 9, 2.9, 3, 3.2, P, seed + 1, 0.1);
  blob(L, cx, 3.8, 11.6, 3.9, 2.5, 4.6, P, seed + 2, 0.1);
  // Three knuckled toes, each ending in a hooked claw.
  for (const tx of [-1, 0, 1]) {
    const x0 = cx + tx * 2.5;
    const x1 = cx + tx * 4;
    tube(L, [[x0, 3.2, 13.4], [(x0 + x1) / 2, 3.6, 16.6], [x1, 2.3, 19.6]], 1.45, 1.15, (t, x, y, z) => plate(x, y, z, seed + 3));
    blob(L, (x0 + x1) / 2, 3.9, 16.6, 1.5, 1.3, 1.5, P, seed + 6, 0.06);
    tube(L, curve([x1, 2.6, 19.8], [x1 + tx * 0.5, 3.6, 23.4], [x1 + tx * 0.7, 0.3, 25.6], 7), 0.95, 0.14, clawC, 0.9);
  }
  // Dewclaw and a heel spur.
  tube(L, curve([cx, 4.4, 7.6], [cx, 4.6, 4.6], [cx, 1.4, 3.2], 6), 0.85, 0.14, clawC, 0.9);
  spike(L, cx, 12.6, 4.2, 0, 0.5, -0.9, 3.4, 0.8);
  scales(L, seed + 310, { cell: 2.8, heat: (x, y) => 0.35 - y * 0.008 });
  // Overlapping scutes above the toes, with a hot seam along the leading edge.
  for (let i = 0; i < 3; i++) {
    const y = 6.4 + i * 2.65;
    const z = 12.2 - i * 1.1;
    for (const s of [-1, 1]) {
      tube(L, [[cx, y - 0.6, z], [cx + s * 2.4, y + 0.5, z - 0.7], [cx + s * 3.1, y + 1.4, z - 3.1]], 1, 0.6, C.s3);
      tube(L, [[cx, y - 1.1, z + 0.85], [cx + s * 2.4, y, z]], 0.38, 0.19, lit(C.ember));
    }
  }
  return L;
}

/* -------------------------------- wings ------------------------------- */
const WZ = 4;
const WRIST_X = 17;
const LEAD0 = 14;
const WRIST_Z = 21;

function paintWings() {
  const inner = newModel(WRIST_X + 2, 8, 40);
  const outer = newModel(36, 8, 40);
  const split = WRIST_X * K;
  /** Voxel write in wing space: x across the span, z fore and aft (offset by WZ). */
  const wput = (x, y, z, c) => {
    const zz = z + WZ * K;
    if (x < split) put(inner, x, y, zz, c);
    else put(outer, x - split, y, zz, c);
  };
  const wing = { sx: 0, sy: 0, sz: 0, set: (x, y, z, c, g) => wput(x, y, z, g ? lit(c) : c) };

  const tips = [
    [0, 4],
    [20, -2],
    [31, 3],
    [41, 12],
    [48, 28],
  ];
  const trailing = (x) => {
    for (let i = 0; i < tips.length - 1; i++) {
      const [x0, z0] = tips[i];
      const [x1, z1] = tips[i + 1];
      if (x >= x0 && x <= x1) {
        const u = (x - x0) / Math.max(1, x1 - x0);
        const len = Math.hypot(x1 - x0, z1 - z0);
        // Each panel scallops in between its finger tips.
        const bow = i === 0 ? Math.sin(u * Math.PI) * 1.6 : Math.sin(u * Math.PI) * len * 0.24;
        return z0 + (z1 - z0) * u + bow * (i === tips.length - 2 ? 0.25 : 1);
      }
    }
    return 28;
  };
  const leading = (x) => {
    if (x <= WRIST_X) return LEAD0 + (x / WRIST_X) * (WRIST_Z - LEAD0) + Math.sin((x / WRIST_X) * Math.PI) * 1.6;
    return WRIST_Z + ((x - WRIST_X) / (48 - WRIST_X)) ** 1.35 * 7.4;
  };
  const fingers = [
    [WRIST_X, WRIST_Z, 48, 28],
    [WRIST_X, WRIST_Z, 41, 12],
    [WRIST_X, WRIST_Z, 31, 3],
    [WRIST_X, WRIST_Z, 20, -2],
    [0, LEAD0 - 2, 2, 5],
  ];
  const nearBone = (x, z) => {
    let best = 99;
    for (const [x0, z0, x1, z1] of fingers) {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, Math.hypot(x - (x0 + t * dx), z - (z0 + t * dz)));
    }
    return best;
  };

  // Billow the membrane between each pair of fingers. Two layers bridge the
  // single-voxel steps in height, returning to the hinge plane at the wrist.
  for (let hx = K; hx <= 47 * K; hx++) {
    const x = (hx + 0.5) / K;
    const zt = Math.ceil(trailing(x) * K);
    const zl = Math.floor(leading(x) * K);
    for (let hz = zt; hz <= zl; hz++) {
      const z = (hz + 0.5) / K;
      const d = Math.min(nearBone(x, z), (zl - hz) / K);
      const hem = (hz - zt) / K;
      const height = Math.min(d, hem * 0.48, Math.abs(x - WRIST_X), 5);
      const y = Math.floor(2.5 * K + height * 0.94);
      // Radial folds pick up the light. A band of fire follows the scallops
      // and tapers to streaks where the membrane pulls taut over each spar.
      const angle = Math.atan2(z - WRIST_Z, x - WRIST_X);
      const fold = Math.cos(angle * 32 + Math.sin(hem * 0.4) * 0.55);
      const edge = hem - Math.max(0, 4 - d) * 1.25 - Math.max(0, fold) ** 6 * 2;
      let c;
      if (hem < 0.5) c = lit(C.glowHi);
      else if (d < 0.86) c = C.m0;
      else if (edge < 0.6) c = lit(edge < -1 ? C.glow : C.ember);
      else if (edge < 1.5) c = 0xae3436;
      else if (edge < 2.5) c = 0x7c2556;
      else {
        const t = clamp(d / 6 + fold * 0.12 + (hash3(hx >> 1, 0, hz >> 1, 70) - 0.5) * 0.13, 0, 1);
        c = t < 0.23 ? C.m0 : t < 0.44 ? C.m1 : t < 0.64 ? C.m2 : t < 0.86 ? C.m3 : C.mPale;
        if (fold > 0.95 && d > 2 && edge < 6) c = C.mPink;
      }
      wput(hx, y, hz, c);
      wput(hx, y + 1, hz, c);
    }
  }

  // Arm and finger bones: black rock with a molten line along each.
  const boneC = (seed) => (t, x, y, z) => plate(x, y, z, seed);
  const bone = (pts, r0, r1, seed) => {
    tube(wing, pts.map(([x, z]) => [x, 3, z]), r0, r1, boneC(seed));
    // Lava runs in a dotted seam along the top of the bone.
    const P = pts.map(([x, z]) => [x * K, z * K]);
    for (let i = 0; i < P.length - 1; i++) {
      const n = Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]));
      for (let j = 0; j <= n; j++) {
        const u = j / n;
        const hx = Math.round(P[i][0] + (P[i + 1][0] - P[i][0]) * u);
        const hz = Math.round(P[i][1] + (P[i + 1][1] - P[i][1]) * u);
        if (hash3(hx >> 1, 5, hz >> 1, seed) < 0.24) continue;
        const r = Math.max(1, Math.round((r0 + (r1 - r0) * ((i + u) / (P.length - 1))) * K));
        const c = lit(hash3(hx, 6, hz, seed) > 0.6 ? C.glowHi : C.glow);
        wput(hx, 3 * K + r - 1, hz, c);
        wput(hx, 3 * K - r, hz, c);
      }
    }
  };
  bone([[0, LEAD0], [8, 18.4], [WRIST_X, WRIST_Z]], 1.7, 1.35, 75);
  bone([[WRIST_X, WRIST_Z], [34, 23.8], [49.5, 29]], 1.3, 0.4, 76);
  bone([[WRIST_X, WRIST_Z], [30, 15.5], [42.6, 10.8]], 1, 0.35, 77);
  bone([[WRIST_X, WRIST_Z], [25, 10.5], [32.2, 1.4]], 1, 0.35, 78);
  bone([[WRIST_X, WRIST_Z], [19.4, 8], [20.4, -3.6]], 0.95, 0.35, 79);
  bone([[0.5, LEAD0 - 2], [2, 5]], 0.9, 0.4, 80);
  // Wrist knuckle, thumb claws and spikes along the leading edge.
  blob(wing, WRIST_X, 3, WRIST_Z, 2.3, 1.9, 2.3, (x, y, z) => plate(x, y, z, 81), 81, 0.08);
  tube(wing, curve([WRIST_X, 3.4, WRIST_Z + 1], [WRIST_X + 2.5, 4, WRIST_Z + 9], [WRIST_X + 7, 2.6, WRIST_Z + 8.6], 9), 1.45, 0.14, hornC, 0.9);
  tube(wing, curve([WRIST_X - 1, 3.4, WRIST_Z + 1], [WRIST_X - 1.5, 4.4, WRIST_Z + 4.6], [WRIST_X - 0.2, 3.4, WRIST_Z + 6.6], 6), 0.8, 0.14, clawC, 0.9);
  for (const x of [5, 10.5, 24, 30, 36, 42]) spike(wing, x, 3.4, leading(x) + 0.4, 0.15, 0.25, 1, x < WRIST_X ? 3.4 : 2.7, 0.88);
  
  return { inner, outer };
}

/* -------------------------------- tail -------------------------------- */
function tailSeg(w, h, len, seed, spikeH, end = 0.62) {
  const T = newModel(w + 4, h + 5 + spikeH, len);
  const cx = (w + 4) / 2;
  const cy = (h + 4) / 2;
  for (let z = 0; z < len * K; z++) {
    const k = end + (1 - end) * (z / (len * K - 1));
    const rw = (w / 2) * k * K;
    const rh = (h / 2) * k * K;
    for (let y = 0; y < (h + 4) * K; y++)
      for (let x = 0; x < (w + 4) * K; x++) {
        const dx = (x + 0.5 - cx * K) / rw;
        const dy = (y + 0.5 - cy * K) / rh;
        if (dx * dx + dy * dy > 1.02) continue;
        // A river of lava runs under the tail, crossed by dark plates.
        if (dy < -0.45 && Math.abs(dx) < 0.5) put(T, x, y, z, molten(Math.abs(dx) < 0.22 ? 0.6 : 0.42, z % (2 * K) === 0, x, y, z));
        else put(T, x, y, z, plate(x, y, z, seed));
      }
  }
  for (let z = 1.4; z < len - 0.5; z += 2.6) {
    const k = end + (1 - end) * (z / len);
    const top = cy + (h / 2) * k - 0.6;
    spike(T, cx, top, z, 0, 1, -0.6, spikeH + 0.6, 1.2);
    for (const s of [-1, 1]) spike(T, cx + s * (w / 2) * k * 0.55, top - 0.6, z + 1.2, s * 0.6, 1, -0.5, spikeH * 0.45 + 0.6, 0.75);
  }
  scales(T, seed + 320, { cell: 3, heat: (x, y) => 0.31 - (y - cy) * 0.025 });
  return { model: T, cx, cy, len };
}

/** The tail's end: a ball of cracked rock bristling with spikes, hot at every root. */
function tailMace() {
  const len = 30;
  const T = newModel(26, 26, len);
  const cx = 13;
  const cy = 13;
  const bz = 11;
  tube(T, [[cx, cy, len], [cx, cy, bz + 3]], 2.3, 1.9, (t, x, y, z) => plate(x, y, z, 80));
  blob(T, cx, cy, bz, 5, 5, 5, (x, y, z) => plate(x, y, z, 81), 81, 0.1);
  const maceC = (t, x, y, z) => {
    if (t < 0.16) return lit(t < 0.08 ? C.glowHi : C.glow);
    const base = t < 0.38 ? 0x291928 : t < 0.62 ? 0x88302a : t < 0.84 ? 0xd57430 : 0xffce75;
    return J(base, x, y, z, 82, 0.05);
  };
  const n = 16;
  for (let i = 0; i < n; i++) {
    // Evenly spread directions, skipping the ones that would run back into the tail.
    const dz = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - dz * dz);
    const a = i * 2.39996;
    if (dz < -0.72) continue;
    const dir = [Math.cos(a) * r, Math.sin(a) * r, -dz];
    const L = 5.4 + hash3(i, 2, 3, 83) * 1.6;
    spike(T, cx + dir[0] * 3.6, cy + dir[1] * 3.6, bz + dir[2] * 3.6, dir[0], dir[1], dir[2], L + 1.4, 1.94, maceC);
  }
  scales(T, 340, { cell: 2.6, heat: () => 0.6 });
  return { model: T, cx, cy, len };
}

/* --------------------------------- rig -------------------------------- */
export function buildVolcanumDragon() {
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const U0 = 0.05;
  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  bodyG.position.y = 7 * U0;
  root.add(bodyG);
  const body = meshFrom(paintBody(), BO.x, BO.y, BO.z, mat);
  bodyG.add(body);

  // Two-stage neck/head rig: the neck tracks the target while the skull can
  // counter-steer, look around, and pitch independently.
  const neck = new THREE.Group();
  neck.position.set(0, (23 - BO.y) * U0, (34 - BO.z) * U0);
  neck.add(meshFrom(paintNeck(), BO.x, 23, 34, mat));
  bodyG.add(neck);
  const head = new THREE.Group();
  head.position.set(0, (27 - 23) * U0, (42.8 - 34) * U0);
  head.scale.setScalar(0.86);
  head.add(meshFrom(paintHead(), HO.x, HO.y, HO.z, mat));
  neck.add(head);
  const jaw = new THREE.Group();
  jaw.position.set(0, -1.4 * U0, 4 * U0);
  jaw.rotation.x = 0.38;
  jaw.add(meshFrom(paintJaw(), 9, 4, 3, mat));
  head.add(jaw);

  const { inner, outer } = paintWings();
  const wings = [];
  const wingsOuter = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * 7.4 * U0, (16.4 - BO.y) * U0, (25 - BO.z) * U0);
    const m = meshFrom(inner, 0, 2.5, LEAD0 + WZ, mat);
    m.scale.x = side;
    g.add(m);
    const og = new THREE.Group();
    og.position.set(side * WRIST_X * U0, 0, (WRIST_Z - LEAD0) * U0);
    const om = meshFrom(outer, 0, 2.5, WRIST_Z + WZ, mat);
    om.scale.x = side;
    og.add(om);
    g.add(og);
    og.rotation.z = side * -0.28;
    g.rotation.z = side * 1.05;
    // Bigger sails, closer to the reference's span.
    g.scale.setScalar(1.22);
    bodyG.add(g);
    wings.push(g);
    wingsOuter.push(og);
  }

  const legs = [];
  const knees = [];
  const thighs = [paintThigh(12, 90), paintThigh(14, 95)];
  const shins = [paintShin(12, 100), paintShin(14, 105)];
  const spots = [
    [-6.8, 25, 0],
    [6.8, 25, 0],
    [-7.2, 10, 1],
    [7.2, 10, 1],
  ];
  spots.forEach(([lx, lz, k]) => {
    const hip = new THREE.Group();
    hip.position.set(lx * U0, (8.6 - BO.y) * U0, (lz - BO.z) * U0);
    hip.scale.setScalar(0.84);
    const w = k ? 14 : 12;
    hip.add(meshFrom(thighs[k], w / 2, 12, 8, mat));
    const knee = new THREE.Group();
    knee.position.y = -9 * U0;
    knee.add(meshFrom(shins[k], (w + 2) / 2, 16, 6, mat));
    hip.add(knee);
    hip.rotation.x = k ? 0.45 : -0.55;
    knee.rotation.x = k ? -0.7 : 0.85;
    bodyG.add(hip);
    legs.push(hip);
    knees.push(knee);
  });

  const tail = [];
  // Each segment narrows to the width of the next, so the tail tapers without steps.
  const segs = [tailSeg(10, 10, 11, 30, 5, 0.8), tailSeg(8, 8, 11, 31, 4.4, 0.875), tailSeg(7, 7, 10, 32, 3.6, 0.72), tailSeg(5, 5, 10, 33, 3, 0.9), tailMace()];
  let parent = bodyG;
  segs.forEach((s, i) => {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? (8 - BO.y) * U0 : 0, i === 0 ? (3 - BO.z) * U0 : -(segs[i - 1].len - 0.5) * U0);
    g.rotation.x = i === 0 ? -0.32 : i === segs.length - 1 ? 0.48 : -0.06 + i * 0.05;
    g.add(meshFrom(s.model, s.cx, s.cy, s.len, mat));
    parent.add(g);
    parent = g;
    tail.push(g);
  });

  // Every emissive (lava) material, so the animation can make the veins pulse.
  const glowMats = [];
  root.traverse((o) => {
    if (o.isMesh && o.material?.isMeshBasicMaterial && !glowMats.includes(o.material)) glowMats.push(o.material);
  });
  return { root, mat, parts: { body, bodyG, neck, head, jaw, legs, knees, tail, wings, wingsOuter, glowMats } };
}
