import * as THREE from 'three';
import { VoxelModel, hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { sculptKit } from './sculptKit.js';
import { greedyMesh } from './greedyMesh.js';

/**
 * Orc scout, sculpted to the reference: a hulking olive brute with blocked-out
 * muscle, a bald head with pointed ears, a heavy brow and an underbite full of
 * tusks, a shaggy fur mantle, crossed straps on an iron buckle, fur and
 * leather bracers, a hide loincloth under a fur belt, wrapped fur boots with
 * bare toes, and a crude jagged blade in the right fist.
 *
 * Painted in the old rig's units (0.032) at two voxels per unit, on the same
 * skeleton: a torso, a head, and arms and legs that split at the elbow and
 * knee. Colours are flat tones in small patches so the greedy mesher can fold
 * the doubled detail back into the old triangle budget.
 */
const U = 0.032;
const kit = sculptKit(2, U);
const { K, put, newModel, blob, tube, curve } = kit;
const VS = U / K;

const SKIN = [0x2f3819, 0x3d4821, 0x4c5829, 0x5c6931, 0x6d7a3b, 0x7f8c47];
const FUR = [0x2b2622, 0x3d3530, 0x51463f, 0x675b52, 0x7f7268, 0x978a7e];
const LEATHER = [0x24160f, 0x342117, 0x452d1f, 0x573a28];
const HIDE = [0x3e2a1c, 0x4c3524, 0x5b402c];
const IRON = [0x3c3e42, 0x55585d, 0x70747a, 0x8e9298];
const IVORY = [0xb3a383, 0xd3c5a3, 0xe8ddc0, 0xf5edd9];
const MOUTH = 0x1a0c09;

const clampi = (v, a, b) => (v < a ? a : v > b ? b : v);
/** One flat tone out of a ramp: `lvl` picks it, patches `cs` voxels wide nudge it up or down. */
const tone = (pal, lvl, x, y, z, seed, spread = 1.5, cs = 3) => globalThis.__flat ? pal[2] : pal[clampi(Math.round(lvl + (hash3(Math.floor(x / cs), Math.floor(y / cs), Math.floor(z / cs), seed) - 0.5) * spread), 0, pal.length - 1)];
const skinC = (x, y, z, lvl = 2.6) => tone(SKIN, lvl, x, y, z, 11, 1.5);
const furC = (x, y, z, lvl = 2) => tone(FUR, lvl, x, y, z, 21, 1.6);
const leatherC = (x, y, z, lvl = 1.6) => tone(LEATHER, lvl, x, y, z, 31, 1.3, 2);
const hideC = (x, y, z, lvl = 1) => tone(HIDE, lvl, x, y, z, 33, 1.6);
const ironC = (x, y, z, lvl = 1.6) => tone(IRON, lvl, x, y, z, 41, 1.5, 2);

/**
 * A rounded block (a superellipsoid) in units. The reference is built from
 * chamfered slabs rather than balls, and flat faces are what the greedy mesher
 * folds best. colour(x, y, z, dx, dy, dz) gets voxel coords and the normalised offset.
 */
function slab(M, cx, cy, cz, rx, ry, rz, color, p = 3) {
  cx *= K; cy *= K; cz *= K; rx *= K; ry *= K; rz *= K;
  for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        if (Math.abs(dx) ** p + Math.abs(dy) ** p + Math.abs(dz) ** p <= 1) M.set(x, y, z, color(x, y, z, dx, dy, dz));
      }
}

/** A slab of muscle: lit from above and in front, shadowed underneath. */
const muscle = (M, cx, cy, cz, rx, ry, rz, lvl = 2.6, p = 4) => slab(M, cx, cy, cz, rx, ry, rz, (x, y, z, dx, dy, dz) => skinC(x, y, z, lvl + dy * 0.9 + dz * 0.4), p);
const furBlob = (M, cx, cy, cz, rx, ry, rz, lvl = 1.8) => slab(M, cx, cy, cz, rx, ry, rz, (x, y, z, dx, dy) => furC(x, y, z, lvl + dy * 0.8), 4);

function frontZ(M, x, y) {
  for (let z = M.sz - 1; z >= 0; z--) if (M.has(x, y, z)) return z;
  return -1;
}
function backZ(M, x, y) {
  for (let z = 0; z < M.sz; z++) if (M.has(x, y, z)) return z;
  return -1;
}
function segDist(x, y, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy));
}

/**
 * A fur spike in the blocky style of the reference: a square stick that steps
 * sideways as it grows and thins to a point, dark at the root and pale at the
 * tip. `p` and `len` are in units, `w` is the stick's width in voxels.
 */
function tuft(M, p, d, len, w = 2, v = 0.5, pal = FUR) {
  if (globalThis.__nofur) return;
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const dir = [d[0] / l, d[1] / l, d[2] / l];
  const a = [Math.abs(dir[0]), Math.abs(dir[1]), Math.abs(dir[2])];
  const ax = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2;
  const n = Math.max(2, Math.round(len * K * a[ax]));
  const q = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const s = i / a[ax];
    const ww = t > 0.62 ? Math.max(1, w - 1) : w;
    const k = t + (v - 0.5) * 0.45;
    const c = pal[k < 0.28 ? 1 : k < 0.62 ? 3 : v > 0.72 ? 5 : 4];
    for (let j = 0; j < 3; j++) q[j] = Math.round(p[j] * K + dir[j] * s) - (j === ax ? 0 : ww >> 1);
    const e = [ax === 0 ? 1 : ww, ax === 1 ? 1 : ww, ax === 2 ? 1 : ww];
    for (let z = 0; z < e[2]; z++) for (let y = 0; y < e[1]; y++) for (let x = 0; x < e[0]; x++) M.set(q[0] + x, q[1] + y, q[2] + z, c);
  }
}

/** Tufts spread evenly over an ellipsoid, each growing along `dir(normal, point)`. */
function coat(M, c, r, seed, o) {
  const { n = 40, len = [2.5, 5], dir, keep = null, w = 2 } = o;
  for (let i = 0; i < n; i++) {
    const dy = 1 - (2 * (i + 0.5)) / n;
    const rr = Math.sqrt(1 - dy * dy);
    const a = i * 2.39996 + seed;
    const d = [Math.cos(a) * rr, dy, Math.sin(a) * rr];
    const p = [c[0] + d[0] * r[0] * 0.9, c[1] + d[1] * r[1] * 0.9, c[2] + d[2] * r[2] * 0.9];
    if (keep && !keep(d, p)) continue;
    const h1 = hash3(i, seed, 1, 700);
    const h2 = hash3(i, seed, 2, 701);
    tuft(M, p, dir(d, p), len[0] + (len[1] - len[0]) * h1, w, h2);
  }
}

/** Wraps a band `thick` voxels proud of whatever is already in the rows y0 <= y < y1 (units). */
function wrap(M, y0, y1, thick, color) {
  for (let pass = 0; pass < thick; pass++) {
    const add = [];
    for (let y = Math.round(y0 * K); y < Math.round(y1 * K); y++) {
      for (let z = 0; z < M.sz; z++) {
        let lo = -1;
        let hi = -1;
        for (let x = 0; x < M.sx; x++)
          if (M.has(x, y, z)) {
            if (lo < 0) lo = x;
            hi = x;
          }
        if (lo >= 0) add.push([lo - 1, y, z], [hi + 1, y, z]);
      }
      for (let x = 0; x < M.sx; x++) {
        let lo = -1;
        let hi = -1;
        for (let z = 0; z < M.sz; z++)
          if (M.has(x, y, z)) {
            if (lo < 0) lo = z;
            hi = z;
          }
        if (lo >= 0) add.push([x, y, lo - 1], [x, y, hi + 1]);
      }
    }
    for (const [x, y, z] of add) {
      const c = color(x, y, z, pass);
      if (c != null) M.set(x, y, z, c);
    }
  }
}

function rows(model, y0, y1) {
  const out = new VoxelModel(model.sx, model.sy, model.sz);
  for (let z = 0; z < model.sz; z++)
    for (let y = Math.max(0, y0); y < Math.min(model.sy, y1); y++)
      for (let x = 0; x < model.sx; x++) out.data[out.idx(x, y, z)] = model.data[model.idx(x, y, z)];
  return out;
}

/** Meshes with the pivot at (ox, oy, oz) units. */
const mesh = (M, ox, oy, oz, mat) => greedyMesh(M, ox * K, oy * K, oz * K, mat, VS);
function splitLimb(M, ox, oy, oz, mat, joint) {
  const j = Math.round(joint * K);
  const upper = mesh(rows(M, j, M.sy), ox, oy, oz, mat);
  const lower = mesh(rows(M, 0, j + 1), ox, joint, oz, mat);
  lower.scale.set(0.975, 1, 0.975);
  return { upper, lower };
}

/* ------------------------------- torso ------------------------------- */
const TX = 30;
const TY = 8;
const TZ = 20;

function paintTorso() {
  const T = newModel(60, 48, 40);
  const ty = (y) => y + TY;
  muscle(T, TX, ty(2.5), TZ, 9.6, 5.2, 6, 2.1);
  muscle(T, TX, ty(8.5), TZ + 0.4, 10.2, 6.6, 6.4, 2.4);
  muscle(T, TX, ty(15.5), TZ + 0.6, 11.2, 7.6, 7.4, 2.6);
  for (const s of [-1, 1]) muscle(T, TX + s * 8.4, ty(13.4), TZ - 1.6, 4.6, 6.8, 5.6, 2.4);
  for (const s of [-1, 1]) muscle(T, TX + s * 5.5, ty(13.2), TZ - 4.6, 4.8, 5.6, 3.2, 2.5);
  for (const s of [-1, 1]) muscle(T, TX + s * 5.5, ty(16.8), TZ + 3.6, 5.7, 4.5, 4.3, 3);
  muscle(T, TX, ty(21), TZ - 0.6, 12.4, 3.9, 6.6, 2.6);
  for (const s of [-1, 1]) muscle(T, TX + s * 5.6, ty(22.8), TZ - 1.6, 5.4, 3, 4.6, 2.7);
  muscle(T, TX, ty(24), TZ, 3.7, 3.2, 3.7, 2.2);

  // Muscle blocking on the front: raised abdominal slabs, then the grooves between them and under the pecs.
  for (let y = Math.floor(ty(6) * K); y < ty(21) * K; y++)
    for (let x = 0; x < T.sx; x++) {
      const fz = frontZ(T, x, y);
      if (fz < 0) continue;
      const ux = Math.abs((x + 0.5) / K - TX);
      const uy = (y + 0.5) / K - TY;
      const underPec = Math.abs(uy - (13.3 + 0.035 * (ux - 5) ** 2)) < 0.5 && ux < 10.4;
      const mid = ux < 0.5 && uy < 19;
      const row = Math.abs(uy - 9.7) < 0.5 && ux < 6.4;
      const flank = Math.abs(ux - 6.5) < 0.5 && uy < 12.8;
      if (underPec || mid || row || flank) T.set(x, y, fz, SKIN[hash3(x >> 1, y >> 1, 0, 12) < 0.5 ? 0 : 1]);
      else if (ux < 6 && uy < 12.8) put(T, x, y, fz + 1, skinC(x, y, fz + 1, 3.2));
    }
  // The spine, a groove down the back.
  for (let y = Math.floor(ty(6) * K); y < ty(21) * K; y++)
    for (let x = TX * K - 1; x <= TX * K; x++) {
      const bz = backZ(T, x, y);
      if (bz >= 0) T.set(x, y, bz, SKIN[0]);
    }

  // Crossed leather straps, front and back, dark at the edges.
  const A = [[TX - 9, ty(23)], [TX + 8.4, ty(5.6)]];
  const B = [[TX + 9, ty(23)], [TX - 8.4, ty(5.6)]];
  for (let y = Math.floor(ty(4) * K); y < ty(24) * K; y++)
    for (let x = 0; x < T.sx; x++) {
      const px = (x + 0.5) / K;
      const py = (y + 0.5) / K;
      const d = Math.min(segDist(px, py, A[0], A[1]), segDist(px, py, B[0], B[1]));
      if (d > 1.55) continue;
      const edge = d > 1.05;
      const fz = frontZ(T, x, y);
      if (fz >= 0) {
        put(T, x, y, fz + 1, leatherC(x, y, fz + 1, edge ? 0.3 : 1.6));
        if (!edge) put(T, x, y, fz + 2, leatherC(x, y, fz + 2, 2.1));
      }
      const bz = backZ(T, x, y);
      if (bz >= 0) {
        put(T, x, y, bz - 1, leatherC(x, y, bz - 1, edge ? 0.3 : 1.6));
        if (!edge) put(T, x, y, bz - 2, leatherC(x, y, bz - 2, 2.1));
      }
    }
  // The belt the straps run down to.
  wrap(T, ty(5.2), ty(7), 2, (x, y, z, pass) => {
    const uy = (y + 0.5) / K - TY;
    return leatherC(x, y, z, uy < 5.6 || uy > 6.6 ? 0.4 : pass ? 2.2 : 1.4);
  });
  // An iron buckle where they cross: a square ring with a stud.
  const bx = TX * K;
  const by = Math.round(ty(14.2) * K);
  const bz = frontZ(T, bx, by);
  for (let dy = -5; dy <= 4; dy++)
    for (let dx = -5; dx <= 4; dx++) {
      const m = Math.max(Math.abs(dx + 0.5), Math.abs(dy + 0.5));
      const rim = m > 3;
      const stud = m < 1.2;
      for (let k = 0; k <= (rim ? 2 : stud ? 2 : 1); k++) put(T, bx + dx, by + dy, bz + k, rim ? ironC(dx, dy, k, dy > 2 ? 2.6 : dy < -3 ? 1 : 1.9) : stud ? IRON[3] : IRON[0]);
    }

  // The mantle: a pelt heaped on both shoulders and across the back of the neck.
  for (const s of [-1, 1]) {
    furBlob(T, TX + s * 12.4, ty(22.8), TZ - 0.4, 6.4, 3.6, 7.2);
    furBlob(T, TX + s * 8, ty(24), TZ - 1.4, 4.6, 2.4, 5.4);
    coat(T, [TX + s * 12.4, ty(22.8), TZ - 0.4], [6.4, 3.6, 7.2], 211 + s, {
      n: 54, len: [2.6, 5.2],
      keep: (d) => d[0] * s > -0.55,
      dir: (d) => [d[0] + s * 0.35, d[1] > 0.15 ? 0.7 : -0.8, d[2] * 0.9],
    });
    coat(T, [TX + s * 8, ty(24), TZ - 1.4], [4.6, 2.4, 5.4], 221 + s, { n: 16, len: [2, 3.6], keep: (d) => d[1] > 0, dir: (d) => [d[0] * 0.7 + s * 0.3, 0.9, d[2] * 0.7] });
    // Long points hang down the chest and the shoulder blade.
    for (const [ox, oz, len] of [[7.2, 6, 5], [9.6, 6.6, 6.4], [12, 6.2, 4.6], [8.4, -7, 5.6], [11.4, -7.2, 4.4]]) tuft(T, [TX + s * ox, ty(21.6), TZ + oz], [s * 0.12, -1, oz > 0 ? 0.1 : -0.1], len, 2, hash3(ox * 10, s, 1, 702));
  }
  furBlob(T, TX, ty(23.6), TZ - 4.8, 8.2, 2.6, 3.4);
  coat(T, [TX, ty(23.6), TZ - 4.8], [8.2, 2.6, 3.4], 231, { n: 26, len: [2.2, 4.4], keep: (d) => d[2] < 0.3, dir: (d) => [d[0] * 0.6, d[1] > 0 ? 0.6 : -0.9, -0.5] });
  return T;
}

/* ------------------------------- skirt ------------------------------- */
const KX = 24;
const KY = 18;
const KZ = 20;

function paintSkirt() {
  const M = newModel(48, 23, 40);
  const RX = 11.3;
  const RZ = 7.9;
  // The pelt: solid over the hips, then a ragged hem of fur hanging in uneven points, a strip to each sector.
  const SECT = 30;
  const hemOf = (i) => 7 + hash3(i, 3, 0, 7) * 6 + (i % 4 === 0 ? 2 : 0);
  for (let z = 0; z < M.sz; z++)
    for (let x = 0; x < M.sx; x++) {
      const ox = (x + 0.5) / K - KX;
      const oz = (z + 0.5) / K - KZ;
      const sec = Math.floor(((Math.atan2(oz, ox) / (Math.PI * 2) + 1) % 1) * SECT);
      const hem = hemOf(sec);
      const v = hash3(sec, 5, 0, 9);
      for (let y = 0; y <= KY * K; y++) {
        const hang = KY - (y + 0.5) / K;
        if (hang > hem) continue;
        const rx = RX + hang * 0.16;
        const rz = RZ + hang * 0.12;
        const q = Math.abs(ox / rx) ** 3 + Math.abs(oz / rz) ** 3;
        if (q > 1 || (hang > 5 && Math.abs(ox / (rx - 2)) ** 3 + Math.abs(oz / (rz - 2)) ** 3 < 1)) continue;
        const k = hang / hem;
        M.set(x, y, z, FUR[k > 0.82 ? (v > 0.5 ? 5 : 4) : k > 0.5 ? 3 : v > 0.6 ? 2 : 1]);
      }
    }
  // A hide apron in front, stitched round its edge and torn to a point.
  for (let y = 0; y <= KY * K; y++) {
    const uy = (y + 0.5) / K - KY;
    if (uy < -16.5) continue;
    const half = Math.round((0.5 + 5.4 * ((uy + 16.5) / 16.5) ** 0.85) * K) / K;
    for (let x = 0; x < M.sx; x++) {
      const dx = Math.abs((x + 0.5) / K - KX);
      if (dx > half) continue;
      const edge = dx > half - 1;
      const stitch = Math.abs(dx - (half - 2.25)) < 0.3 && half > 3.2;
      const zv = Math.round((KZ + RZ + 1.4 + -uy * 0.12) * K);
      const c = edge ? LEATHER[0] : stitch ? HIDE[2] : hideC(x, y, zv, uy > -3 ? 0.4 : 1);
      M.set(x, y, zv, c);
      M.set(x, y, zv + 1, c);
    }
  }
  // The fur belt rolled round the hips over it all.
  for (let z = 0; z < M.sz; z++)
    for (let y = Math.round((KY - 3) * K); y < (KY + 2.4) * K; y++)
      for (let x = 0; x < M.sx; x++) {
        const ox = (x + 0.5) / K - KX;
        const oz = (z + 0.5) / K - KZ;
        const q = (Math.abs(ox / (RX + 0.6)) ** 3 + Math.abs(oz / (RZ + 0.6)) ** 3) ** (1 / 3);
        const dy = ((y + 0.5) / K - KY) / 2.3;
        if (Math.abs(((q - 1) * 8.5) / 2.5) ** 3 + Math.abs(dy) ** 3 <= 1) M.set(x, y, z, furC(x, y, z, 2 + dy * 1.2));
      }
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.09;
    const p = [KX + Math.cos(a) * (RX + 2.2), KY - 0.4, KZ + Math.sin(a) * (RZ + 2.2)];
    const h = hash3(i, 1, 1, 251);
    tuft(M, p, [0, -1, 0], 2.6 + h * 3.2, 2 + (i % 3 === 0 ? 1 : 0), hash3(i, 2, 1, 252));
    if (i % 3 === 1) tuft(M, [p[0], KY + 1.4, p[2]], [Math.cos(a), 0.2, Math.sin(a)], 1.4 + h, 2, 0.8);
  }
  return M;
}

/* -------------------------------- head -------------------------------- */
const HX = 17;
const HY = 1;
const HZ = 15;

function paintHead() {
  const H = newModel(34, 30, 34);
  const hy = (y) => y + HY;
  muscle(H, HX, hy(11.4), HZ - 1.2, 7, 6.2, 7, 2.8);
  muscle(H, HX, hy(7.6), HZ + 0.8, 6.7, 4.6, 5.4, 2.5);
  // The underbite: a slab of jaw pushed out past the upper lip.
  muscle(H, HX, hy(3.5), HZ + 2.4, 6.6, 3.3, 5.5, 2.9);
  for (const s of [-1, 1]) muscle(H, HX + s * 5, hy(7.6), HZ + 3.2, 2.4, 2.1, 2.3, 3.1);
  muscle(H, HX, hy(8.3), HZ + 6, 2.2, 2.5, 2, 3);

  // Mouth: a dark gash between the lip and the jaw, upper teeth hanging into it.
  for (let y = Math.round(hy(5.2) * K); y < hy(6.9) * K; y++)
    for (let x = Math.round((HX - 5) * K); x < (HX + 5) * K; x++) {
      const fz = frontZ(H, x, y);
      if (fz < 0) continue;
      H.clear(x, y, fz);
      if (H.has(x, y, fz - 1)) H.set(x, y, fz - 1, MOUTH);
      else H.set(x, y, fz, MOUTH);
    }
  for (let i = -3; i <= 3; i++) {
    const x0 = Math.round((HX + i * 1.3) * K) - 1;
    const y0 = Math.round(hy(6) * K);
    const fz = frontZ(H, x0, y0 + 3);
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) H.set(x0 + dx, y0 + dy, fz, IVORY[dy ? 2 : 3]);
  }
  // Lower teeth, and two great tusks rising from the jaw outside the lip.
  for (const i of [-2, -1, 0, 1, 2]) {
    const x0 = Math.round((HX + i * 1.5) * K) - 1;
    const y0 = Math.round(hy(5.2) * K);
    const fz = frontZ(H, x0, y0 - 2);
    for (let dx = 0; dx < 2; dx++) H.set(x0 + dx, y0, fz - 1, IVORY[2]);
  }
  for (const s of [-1, 1])
    tube(H, curve([HX + s * 4.4, hy(4), HZ + 6.6], [HX + s * 5.7, hy(6.2), HZ + 8.6], [HX + s * 5.3, hy(9.8), HZ + 8], 7), 1.2, 0.4, (t) => IVORY[t < 0.22 ? 0 : t < 0.5 ? 1 : t < 0.8 ? 2 : 3], 0.9);

  // The brow: one heavy ridge dipping to a scowl, with small pale eyes in its shadow.
  tube(H, [[HX - 6.5, hy(12.7), HZ + 3.2], [HX - 3.2, hy(12), HZ + 5.2], [HX, hy(11.1), HZ + 5.8], [HX + 3.2, hy(12), HZ + 5.2], [HX + 6.5, hy(12.7), HZ + 3.2]], 1.45, 1.45, (t, x, y, z) => skinC(x, y, z, 1.5));
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const x = Math.round((HX + s * (1.7 + i * 0.5)) * K) - (s < 0 ? 1 : 0);
      const y = Math.round(hy(9.9) * K) + (i > 3 ? 1 : 0);
      const fz = frontZ(H, x, y);
      if (fz < 0) continue;
      for (let dy = 0; dy < 2; dy++) H.set(x, y + dy, fz, i < 2 ? 0x15100a : i === 5 ? 0xb8ae8e : 0xe9e2c6);
      H.set(x, y - 1, fz, SKIN[0]);
    }
  // Nostrils.
  for (const s of [-1, 1]) {
    const x = Math.round((HX + s * 1.1) * K) - (s < 0 ? 1 : 0);
    const y = Math.round(hy(6.9) * K);
    const fz = frontZ(H, x, y);
    if (fz >= 0) for (let dx = 0; dx < 2; dx++) H.set(x + (s < 0 ? -dx : dx) * 0 + dx * 0, y, fz, 0x1c2610);
  }
  // Pointed ears, swept up and out, raw inside.
  for (const s of [-1, 1])
    for (let i = 0; i <= 15; i++) {
      const t = i / 15;
      const x = Math.round((HX + s * (6.2 + t * 7.4)) * K) - (s < 0 ? 1 : 0);
      const base = hy(8.8 + t * 6.6);
      const h = 4.4 * (1 - t) ** 0.8 + 0.7;
      for (let y = Math.round(base * K); y < (base + h) * K; y++) {
        const rim = y < Math.round(base * K) + 2 || y >= (base + h) * K - 2 || t < 0.12 || t > 0.72;
        for (let z = Math.round((HZ - 2) * K); z < (HZ - 0.5) * K; z++) H.set(x, y, z, skinC(x, y, z, 2.4 + t));
        H.set(x, y, Math.round((HZ - 0.5) * K), rim ? skinC(x, y, 0, 3.2) : t < 0.4 ? 0x7c5140 : 0x95654f);
      }
    }
  return H;
}

/* -------------------------------- arms -------------------------------- */
const ARM = { x: 15, y: 29, z: 15, elbow: 16 };

function paintArm(side, seed) {
  const A = newModel(30, 41, 30);
  const { x: CX, z: CZ } = ARM;
  muscle(A, CX, 26.5, CZ, 6.2, 4.7, 5.8, 3);
  muscle(A, CX, 21, CZ, 5.3, 6, 5.1, 2.6);
  muscle(A, CX, 21.8, CZ + 2.1, 3.9, 3.7, 2.7, 3.1);
  muscle(A, CX, 20.6, CZ - 2.4, 3.6, 4.4, 2.6, 2.6);
  muscle(A, CX, 16.2, CZ, 4.6, 2.8, 4.4, 2.3);
  muscle(A, CX, 10.8, CZ, 5.3, 6.4, 5.1, 2.7);
  muscle(A, CX + side * 1.4, 12, CZ + 1.4, 3.6, 4.2, 3.2, 3.1);
  muscle(A, CX, 5.6, CZ, 4, 2.4, 3.9, 2.4);
  // The fist: a block of knuckles with the thumb folded across the front.
  muscle(A, CX, 2.9, CZ + 0.6, 5, 3.4, 4.8, 2.9);
  for (const ox of [-2.5, 0, 2.5])
    for (let y = 1; y < 3.6 * K; y++) {
      const x = Math.round((CX + ox) * K);
      const fz = frontZ(A, x, y);
      if (fz >= 0) A.set(x, y, fz, SKIN[0]);
    }
  muscle(A, CX - side * 1.2, 4.6, CZ + 4.6, 3.3, 1.5, 1.7, 3.3);

  // Bracer: leather bound round the forearm, a fur cuff above it and a fringe at the wrist.
  wrap(A, 6.4, 11.2, 2, (x, y, z, pass) => {
    const uy = (y + 0.5) / K;
    const strap = Math.abs(uy - 7.6) < 0.5 || Math.abs(uy - 10) < 0.5;
    if (pass && !strap) return null;
    return leatherC(x, y, z, strap ? 2.6 : 1);
  });
  wrap(A, 11.2, 13.6, 2, (x, y, z) => furC(x, y, z, 2));
  const ring = (y, n, len, up, sd) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + sd;
      const h = hash3(i, sd * 10, 1, seed);
      tuft(A, [CX + Math.cos(a) * 5.6, y, CZ + Math.sin(a) * 5.4], [Math.cos(a) * 0.55, up, Math.sin(a) * 0.55], len[0] + (len[1] - len[0]) * h, 2, hash3(i, sd * 10, 2, seed));
    }
  };
  ring(12.8, 13, [1.8, 3.4], 0.8, 0.2);
  ring(11.8, 11, [1.6, 3], -0.9, 0.5);
  ring(6.6, 9, [1.2, 2.2], -1, 0.9);
  // The mantle spills over the shoulder and down the upper arm.
  furBlob(A, CX + side * 0.6, 27.8, CZ, 6.4, 2.7, 6.2);
  coat(A, [CX + side * 0.6, 27.8, CZ], [6.4, 2.7, 6.2], seed + 9, {
    n: 46, len: [2.8, 6],
    keep: (d) => d[0] * side > -0.35,
    dir: (d) => [d[0] * 0.75 + side * 0.25, d[1] > 0.3 ? 0.6 : -1, d[2] * 0.75],
  });
  return A;
}

/* -------------------------------- legs -------------------------------- */
const LEG = { x: 15, y: 28, z: 14, knee: 14 };

function paintLeg(side, seed) {
  const L = newModel(30, 36, 42);
  const { x: CX, z: CZ } = LEG;
  muscle(L, CX, 22, CZ, 6.6, 7.4, 6.3, 2.6);
  muscle(L, CX, 21, CZ + 2.6, 4.6, 5.6, 4, 3);
  muscle(L, CX, 14.6, CZ + 0.6, 5.3, 3, 5.1, 2.5);
  muscle(L, CX, 10, CZ - 0.2, 5, 5.6, 4.9, 2.5);
  muscle(L, CX, 11, CZ - 2.3, 3.5, 3.5, 2.5, 2.7);
  muscle(L, CX, 5.2, CZ, 4.1, 2.2, 3.9, 2.3);
  muscle(L, CX, 2.2, CZ + 3.2, 5.5, 2.4, 6.7, 2.8);
  // Four bare toes, horn-nailed.
  for (let i = 0; i < 4; i++) {
    const tx = CX - 3.6 + i * 2.4;
    muscle(L, tx, 1.5, CZ + 9.6, 1.25, 1.5, 2.4, 3.1);
    for (let dx = -1; dx <= 0; dx++) {
      const x = Math.round(tx * K) + dx;
      const fz = frontZ(L, x, 3);
      if (fz >= 0) for (let y = 2; y <= 4; y++) if (L.has(x, y, fz)) L.set(x, y, fz, y === 4 ? 0x9a8e74 : 0x6e644e);
    }
  }
  // Boot: hide bound with crossed thongs up the shin, a fur top under the knee and fur over the instep.
  wrap(L, 2.8, 8.6, 2, (x, y, z, pass) => {
    if (z > (CZ + 6.4) * K) return null;
    const uy = (y + 0.5) / K;
    const ux = (x + 0.5) / K - CX;
    const strap = Math.abs(uy - 4) < 0.5 || Math.abs(uy - 7.4) < 0.5 || (z > CZ * K && Math.abs(Math.abs(ux) * 0.9 - Math.abs(uy - 5.7)) < 0.45);
    if (pass && !strap) return null;
    return strap ? leatherC(x, y, z, 2.5) : hideC(x, y, z, 0.6);
  });
  wrap(L, 8.6, 11.8, 3, (x, y, z) => furC(x, y, z, 2));
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + 0.2;
    const h = hash3(i, 3, side, seed);
    const p = [CX + Math.cos(a) * 6.1, 10, CZ + Math.sin(a) * 5.9];
    tuft(L, p, [Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5], 2.4 + h * 3, 2, hash3(i, 4, side, seed));
    if (i % 2) tuft(L, [p[0], 11.2, p[2]], [Math.cos(a) * 0.7, 0.8, Math.sin(a) * 0.7], 1.6 + h * 1.6, 2, 0.8);
  }
  furBlob(L, CX, 3.9, CZ + 3.4, 5.2, 1.5, 4.6);
  for (let i = 0; i < 9; i++) {
    const a = -0.5 + (i / 8) * (Math.PI + 1);
    const h = hash3(i, 5, side, seed);
    tuft(L, [CX + Math.cos(a) * 5, 3.6, CZ + 3.4 + Math.sin(a) * 4.4], [Math.cos(a) * 0.9, -0.55, Math.sin(a) * 0.9 + 0.2], 1.6 + h * 1.6, 2, hash3(i, 6, side, seed));
  }
  return L;
}

/* -------------------------------- blade ------------------------------- */
/** A crude cleaver of chipped grey iron, point down: a stone pommel, a leather-bound grip and thongs lashed round the forte. */
function paintBlade() {
  const M = newModel(16, 36, 6);
  const CX = 8;
  const OY = 29;
  const CZ = 3;
  const z0 = Math.round(CZ * K) - 1;
  for (let y = 0; y < (OY - 3.6) * K; y++) {
    const uy = (y + 0.5) / K;
    const u = (OY - 3.6 - uy) / 25;
    if (u > 1) continue;
    const notch = (hash3(Math.floor(uy * 1.1), 1, 0, 61) - 0.5) * 1.3;
    const notch2 = (hash3(Math.floor(uy * 1.1), 2, 0, 62) - 0.5) * 1.3;
    const w = (2.4 + 1.1 * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5)) * (u > 0.62 ? 1 - ((u - 0.62) / 0.38) ** 1.3 : 1);
    const off = u > 0.62 ? ((u - 0.62) / 0.38) * 1.2 : 0;
    const lo = CX + off - w - (u < 0.9 ? Math.round(notch * K) / K * 0.6 : 0);
    const hi = CX + off + w + (u < 0.9 ? Math.round(notch2 * K) / K * 0.6 : 0);
    for (let x = Math.round(lo * K); x < Math.max(Math.round(lo * K) + 1, Math.round(hi * K)); x++) {
      const e = Math.min(x - Math.round(lo * K), Math.round(hi * K) - 1 - x);
      const lash = u < 0.4 && Math.abs(((uy * 1.3 + (x / K) * 0.9) % 3.2) - 1.6) < 0.42;
      const c = e < 2 ? IRON[3 - (hash3(x, y >> 1, 0, 63) < 0.35 ? 1 : 0)] : tone(IRON, Math.abs(x / K - CX - off) < 0.6 ? 0.6 : 1.5, x, y, 0, 64, 1.4, 4);
      for (let k = 0; k < 2; k++) M.set(x, y, z0 + k, c);
      if (lash && e >= 1) {
        M.set(x, y, z0 - 1, leatherC(x, y, 0, 1.8));
        M.set(x, y, z0 + 2, leatherC(x, y, 1, 1.8));
      }
    }
  }
  // Guard, grip and pommel.
  blob(M, CX, OY - 3, CZ, 3.4, 1, 1.4, (x, y, z) => ironC(x, y, z, 0.9), 3, 0);
  for (let y = Math.round((OY - 2.2) * K); y < (OY + 3.8) * K; y++)
    for (let z = z0 - 1; z <= z0 + 2; z++)
      for (let x = CX * K - 2; x < CX * K + 2; x++) {
        if ((x === CX * K - 2 || x === CX * K + 1) && (z === z0 - 1 || z === z0 + 2)) continue;
        M.set(x, y, z, LEATHER[(y + (x >> 1)) % 3 === 0 ? 3 : 1]);
      }
  blob(M, CX, OY + 4.9, CZ, 1.9, 1.6, 1.4, (x, y, z) => ironC(x, y, z, 1.4), 4, 0.5);
  return M;
}
const BLADE = { x: 8, y: 29, z: 3 };

/* --------------------------------- rig -------------------------------- */
let TEMPLATE = null;

/** Everything is carved and meshed once; each orc is a clone that shares the geometry and owns its material. */
function template() {
  if (TEMPLATE) return TEMPLATE;
  const mat = toonMaterial({ vertexColors: true });
  const root = new THREE.Group();

  const hip = new THREE.Group();
  hip.name = 'hip';
  hip.position.y = 28 * U;
  root.add(hip);
  const upper = new THREE.Group();
  upper.name = 'body';
  hip.add(upper);
  upper.add(mesh(paintTorso(), TX, TY, TZ, mat));

  const headG = new THREE.Group();
  headG.name = 'head';
  headG.position.set(0, 23.4 * U, 1.6 * U);
  headG.add(mesh(paintHead(), HX, HY, HZ, mat));
  upper.add(headG);

  const cloth = new THREE.Group();
  cloth.name = 'cloth';
  cloth.position.y = 5 * U;
  cloth.add(mesh(paintSkirt(), KX, KY, KZ, mat));
  hip.add(cloth);

  for (const [side, seed, tag] of [[-1, 301, 'L'], [1, 302, 'R']]) {
    const pieces = splitLimb(paintArm(side, seed), ARM.x, ARM.y, ARM.z, mat, ARM.elbow);
    const shoulder = new THREE.Group();
    shoulder.name = 'arm' + tag;
    shoulder.position.set(side * 14.2 * U, 22.4 * U, 0.4 * U);
    const elbow = new THREE.Group();
    elbow.name = 'elbow' + tag;
    elbow.position.y = -(ARM.y - ARM.elbow) * U;
    elbow.add(pieces.lower);
    shoulder.add(pieces.upper, elbow);
    upper.add(shoulder);
    if (side > 0) {
      // The blade hangs point down from the right fist, where the hunter's dropped copy is gripped.
      const hand = new THREE.Group();
      hand.position.set(0, -(ARM.elbow - 3) * U, 0.3 * U);
      hand.add(mesh(paintBlade(), BLADE.x, BLADE.y, BLADE.z, mat));
      elbow.add(hand);
    }
  }

  for (const [side, seed, tag] of [[-1, 401, 'L'], [1, 402, 'R']]) {
    const pieces = splitLimb(paintLeg(side, seed), LEG.x, LEG.y, LEG.z, mat, LEG.knee);
    const thigh = new THREE.Group();
    thigh.name = 'leg' + tag;
    thigh.position.set(side * 6.2 * U, 0, 0);
    const knee = new THREE.Group();
    knee.name = 'knee' + tag;
    knee.position.y = -(LEG.y - LEG.knee) * U;
    knee.add(pieces.lower);
    thigh.add(pieces.upper, knee);
    hip.add(thigh);
  }

  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = true;
      o.userData.sharedGeo = true;
    }
  });
  TEMPLATE = { root, mat };
  return TEMPLATE;
}

/** Rigged orc scout. The right fist holds a notched blade, point down. */
export function buildOrcScout() {
  const src = template();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const root = src.root.clone(true);
  const named = {};
  root.traverse((o) => {
    if (o.isMesh && o.material === src.mat) o.material = mat;
    if (o.name) named[o.name] = o;
  });
  return {
    root,
    mat,
    parts: {
      body: named.body,
      head: named.head,
      cloth: named.cloth,
      armL: named.armL,
      armR: named.armR,
      elbowL: named.elbowL,
      elbowR: named.elbowR,
      legL: named.legL,
      legR: named.legR,
      kneeL: named.kneeL,
      kneeR: named.kneeR,
    },
  };
}
