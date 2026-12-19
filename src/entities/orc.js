import * as THREE from 'three';
import { VoxelModel, hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { sculptKit } from './sculptKit.js';
import { greedyMesh } from './greedyMesh.js';

/**
 * Orc scout with a swept crest, ochre markings, a fur mantle and a
 * bedroll strapped over a field pack. All gear is carved directly into
 * its parent mesh so it follows the pose without extra draw calls.
 *
 * Painted in the old rig's units (0.032) on the same skeleton: a torso, a
 * head, and arms and legs that split at the elbow and knee. DETAIL is how many
 * voxels are carved per unit; every measurement below is in units, so the rig
 * and the creature's size do not move with it. Colours are flat tones in small
 * patches so the greedy mesher can fold the extra detail into few triangles.
 */
const U = 0.032;
const DETAIL = 1.35;
const kit = sculptKit(DETAIL, U);
const { K, put, newModel, blob, tube, curve } = kit;
const VS = U / K;
/** A length in units as a whole number of voxels, never less than `min`. */
const vx = (u, min = 1) => Math.max(min, Math.round(u * K));

const SKIN = [0x182921, 0x254334, 0x396141, 0x52844c, 0x79a655, 0xa1bc68];
const FUR = [0x221919, 0x3a2721, 0x5e4030, 0x906644, 0xbe965f, 0xe4c18c];
const LEATHER = [0x201417, 0x42221a, 0x74391f, 0xa85c32];
const HIDE = [0x592415, 0x854021, 0xb36532];
const IRON = [0x1d2530, 0x35465b, 0x7592a6, 0xd4edf1];
const BRASS = [0x693714, 0xb77123, 0xe8ab49, 0xffdb84];
const RED = [0x491520, 0x842024, 0xb62b22, 0xe4512d];
const IVORY = [0xb3a383, 0xd3c5a3, 0xe8ddc0, 0xf5edd9];
const MOUTH = 0x1a0c09;

const clampi = (v, a, b) => (v < a ? a : v > b ? b : v);
/** One flat tone out of a ramp: `lvl` picks it, patches `cs` voxels wide nudge it up or down. */
const tone = (pal, lvl, x, y, z, seed, spread = 1.5, cs = 2) => pal[clampi(Math.round(lvl + (hash3(Math.floor(x / cs), Math.floor(y / cs), Math.floor(z / cs), seed) - 0.5) * spread), 0, pal.length - 1)];
const skinC = (x, y, z, lvl = 2.6) => tone(SKIN, lvl, x, y, z, 11, 1.3, 3);
/** Fur is drawn, not modelled: streaks of light and dark that run with the hang of the pelt. */
const furC = (x, y, z, lvl = 2) => {
  const cx = Math.floor(x / 3);
  const cz = Math.floor(z / 3);
  const run = Math.floor((y + hash3(cx, 0, cz, 22) * 9) / 9);
  return FUR[clampi(Math.round(lvl + (hash3(cx, run, cz, 21) - 0.5) * 2.4), 0, 4)];
};
const leatherC = (x, y, z, lvl = 1.6) => tone(LEATHER, lvl, x, y, z, 31, 1.3);
const hideC = (x, y, z, lvl = 1) => tone(HIDE, lvl, x, y, z, 33, 1.6);
const ironC = (x, y, z, lvl = 1.6) => tone(IRON, lvl, x, y, z, 41, 1.5);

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
        if (Math.abs(dx) ** p + Math.abs(dy) ** p + Math.abs(dz) ** p > 1) continue;
        const c = color(x, y, z, dx, dy, dz);
        if (c != null) M.set(x, y, z, c);
      }
}

/** A slab of muscle: lit from above and in front, shadowed underneath. */
const muscle = (M, cx, cy, cz, rx, ry, rz, lvl = 2.6, p = 3.8) => slab(M, cx, cy, cz, rx, ry, rz, (x, y, z, dx, dy, dz) => skinC(x, y, z, lvl + dy * 0.9 + dz * 0.4), p);
const furBlob = (M, cx, cy, cz, rx, ry, rz, lvl = 1.8, p = 2.8) => slab(M, cx, cy, cz, rx, ry, rz, (x, y, z, dx, dy) => furC(x, y, z, lvl + dy * 0.8), p);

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
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const dir = [d[0] / l, d[1] / l, d[2] / l];
  const a = [Math.abs(dir[0]), Math.abs(dir[1]), Math.abs(dir[2])];
  const ax = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2;
  const n = Math.max(2, Math.round(len * K * a[ax]));
  const q = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const s = i / a[ax];
    const ww = Math.max(1, t > 0.85 ? w - 2 : t > 0.5 ? w - 1 : w);
    const k = t + (v - 0.5) * 0.45;
    const c = pal[k < 0.45 ? (v > 0.5 ? 2 : 1) : k < 0.86 ? 3 : 4];
    for (let j = 0; j < 3; j++) q[j] = Math.round(p[j] * K + dir[j] * s) - (j === ax ? 0 : ww >> 1);
    const e = [ax === 0 ? 1 : ww, ax === 1 ? 1 : ww, ax === 2 ? 1 : ww];
    for (let z = 0; z < e[2]; z++) for (let y = 0; y < e[1]; y++) for (let x = 0; x < e[0]; x++) M.set(q[0] + x, q[1] + y, q[2] + z, c);
  }
}
const WIDE = vx(1.5, 2);
const THIN = vx(1, 1);

/**
 * A ragged fringe round an ellipse in the xz plane: `n` spikes, each growing along dir(cos, sin).
 * `keep(cos, sin)` drops the ones that would grow into the body.
 */
function fringe(M, c, rx, rz, n, len, seed, dir, keep = null, w = WIDE) {
  for (let i = 0; i < n; i++) {
    const a = ((i + hash3(i, seed, 3, 703) * 0.5) / n) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    if (keep && !keep(ca, sa)) continue;
    const h = hash3(i, seed, 1, 700);
    tuft(M, [c[0] + ca * rx, c[1], c[2] + sa * rz], dir(ca, sa), len[0] + (len[1] - len[0]) * h, Math.max(1, w - (h < 0.3 ? 1 : 0)), hash3(i, seed, 2, 701));
  }
}

/**
 * Hangs a ragged hem under everything in `F` and lays `F` into `M`: the rim of the pelt drops in
 * square locks of uneven length, each ending in a point, the way the reference draws fur edges.
 * Only empty space is filled, so the hem falls round the body rather than through it.
 */
function drape(M, F, len, seed, lvl = 2) {
  const W = vx(2, 3);
  const ring = vx(1.6, 2);
  const low = new Int16Array(F.sx * F.sz).fill(-1);
  for (let z = 0; z < F.sz; z++)
    for (let x = 0; x < F.sx; x++)
      for (let y = 0; y < F.sy; y++)
        if (F.has(x, y, z)) {
          low[x + F.sx * z] = y;
          break;
        }
  const at = (x, z) => (x < 0 || z < 0 || x >= F.sx || z >= F.sz ? -1 : low[x + F.sx * z]);
  for (let z = 0; z < F.sz; z++)
    for (let x = 0; x < F.sx; x++) {
      const y0 = at(x, z);
      if (y0 < 0) continue;
      let rim = false;
      for (let dz = -ring; dz <= ring && !rim; dz += ring) for (let dx = -ring; dx <= ring; dx += ring) if (at(x + dx, z + dz) < 0) rim = true;
      const cx = Math.floor(x / W);
      const cz = Math.floor(z / W);
      const h = hash3(cx, seed, cz, 710);
      // Under the pelt the hem is one flat floor; only the rim hangs in locks.
      const d = Math.round((rim ? len[0] + (len[1] - len[0]) * h : len[0]) * K);
      const mid = x % W >= 1 && x % W < W - 1 && z % W >= 1 && z % W < W - 1;
      const tip = vx(1);
      for (let k = 1; k <= d; k++) {
        if (rim && k > d - tip && !mid && W > 2) continue;
        const y = y0 - k;
        if (y < 0 || M.has(x, y, z)) continue;
        const t = k / d;
        M.set(x, y, z, FUR[clampi(Math.round(lvl - 0.6 + t * 2.2 + (h - 0.5) * 1.2), 0, 5)]);
      }
    }
  for (let i = 0; i < F.data.length; i++) if (F.data[i]) M.data[i] = F.data[i];
}
const like = (M) => new VoxelModel(M.sx, M.sy, M.sz);

/** Wraps a band `thick` units proud of whatever is already in the rows y0 <= y < y1 (units). color(x, y, z, pass) may return null. */
function wrap(M, y0, y1, thick, color) {
  const passes = vx(thick);
  for (let pass = 0; pass < passes; pass++) {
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
const TX = 32;
const TY = 8;
const TZ = 20;

function paintTorso() {
  const T = newModel(64, 48, 40);
  const ty = (y) => y + TY;
  const cxv = Math.round(TX * K);
  muscle(T, TX, ty(2.5), TZ, 9.6, 5.2, 6, 2.1);
  muscle(T, TX, ty(8.5), TZ + 0.4, 10.2, 6.6, 6.4, 2.4);
  muscle(T, TX, ty(15.5), TZ + 0.6, 11.2, 7.6, 7.4, 2.6);
  for (const s of [-1, 1]) muscle(T, TX + s * 8.4, ty(13.4), TZ - 1.6, 4.6, 6.8, 5.6, 2.4);
  for (const s of [-1, 1]) muscle(T, TX + s * 5.5, ty(13.2), TZ - 4.6, 4.8, 5.6, 3.2, 2.5);
  for (const s of [-1, 1]) muscle(T, TX + s * 5.6, ty(17), TZ + 3.8, 5.8, 4.5, 4.4, 3.1);
  muscle(T, TX, ty(21), TZ - 0.6, 12.4, 3.9, 6.6, 2.6);
  for (const s of [-1, 1]) muscle(T, TX + s * 5.6, ty(22.8), TZ - 1.6, 5.4, 3, 4.6, 2.7);
  muscle(T, TX, ty(24), TZ, 3.7, 3.2, 3.7, 2.2);

  // Muscle blocking on the front: raised abdominal slabs, then the grooves between them and under the pecs.
  const groove = 0.75 / K + 0.12;
  for (let y = Math.floor(ty(6) * K); y < ty(21) * K; y++)
    for (let x = 0; x < T.sx; x++) {
      const fz = frontZ(T, x, y);
      if (fz < 0) continue;
      const ux = Math.abs((x + 0.5) / K - TX);
      const uy = (y + 0.5) / K - TY;
      const underPec = Math.abs(uy - (13.1 + 0.03 * (ux - 5) ** 2)) < groove && ux < 10.6;
      const mid = ux < groove && uy < 19.5;
      const row = Math.abs(uy - 9.9) < groove && ux < 6.4;
      const flank = Math.abs(ux - 6.6) < groove && uy < 12.6;
      if (underPec || mid || row || flank) T.set(x, y, fz, SKIN[hash3(x >> 1, y >> 1, 0, 12) < 0.5 ? 0 : 1]);
      else if (ux < 6 && uy < 12.6) put(T, x, y, fz + 1, skinC(x, y, fz + 1, 3.3));
    }
  // The spine, a groove down the back.
  for (let y = Math.floor(ty(6) * K); y < ty(21) * K; y++)
    for (let x = cxv - 1; x <= cxv; x++) {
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
      if (d > 1.6) continue;
      const edge = d > 1.6 - 0.9 / K;
      const fz = frontZ(T, x, y);
      const bz = backZ(T, x, y);
      for (let k = 1; k <= vx(0.9); k++) {
        if (fz >= 0) put(T, x, y, fz + k, leatherC(x, y, fz + k, edge ? 0.2 : 2));
        if (bz >= 0) put(T, x, y, bz - k, leatherC(x, y, bz - k, edge ? 0.2 : 2));
      }
    }
  // The belt the straps run down to.
  wrap(T, ty(5.2), ty(7.2), 0.9, (x, y, z) => {
    const uy = (y + 0.5) / K - TY;
    return leatherC(x, y, z, uy < 5.2 + 0.8 / K || uy > 7.2 - 0.8 / K ? 0.3 : 2);
  });
  // A brass buckle where they cross: a square ring with a stud.
  const hv = vx(2.5);
  const by = Math.round(ty(14.2) * K);
  const bz = frontZ(T, cxv, by);
  for (let dy = -hv; dy < hv; dy++)
    for (let dx = -hv; dx < hv; dx++) {
      const m = Math.max(Math.abs(dx + 0.5), Math.abs(dy + 0.5));
      const rim = m > hv - vx(0.9);
      const stud = m < vx(0.7);
      const c = rim ? BRASS[dy >= hv - vx(0.9) ? 3 : dy < -hv + vx(0.9) ? 1 : 2] : stud ? IRON[3] : IRON[0];
      for (let k = 0; k <= (rim || stud ? vx(1.4) : vx(0.7)); k++) put(T, cxv + dx, by + dy, bz + k, c);
    }

  // The mantle: a pelt heaped on both shoulders and across the back of the neck, ragged all round its edge.
  const F = like(T);
  for (const s of [-1, 1]) {
    const c = [TX + s * 12.6, ty(22.8), TZ - 0.4];
    furBlob(F, c[0], c[1], c[2], 7, 3.9, 7.8);
    furBlob(F, TX + s * 8, ty(24.4), TZ - 1.4, 5, 2.6, 5.8, 2.4);
    fringe(F, [c[0], c[1] + 0.4, c[2]], 7.2, 8, 10, [1.4, 3], 213 + s, (ca, sa) => [ca, 0.22, sa], (ca) => ca * s > -0.3, THIN);
    fringe(F, [c[0] - s * 1.5, c[1] + 3.2, c[2]], 4.8, 5.6, 8, [1.4, 3], 215 + s, (ca, sa) => [ca * 0.5 + s * 0.3, 1, sa * 0.5], null, THIN);
  }
  furBlob(F, TX, ty(23.6), TZ - 4.8, 8.2, 2.7, 3.5);
  drape(T, F, [1.6, 5.2], 211);
  // A single overlapping shoulder guard, riveted over the pelt.
  for (const layer of [0, 1]) {
    slab(T, TX - 14 + layer, ty(24.4 + layer * 2), TZ, 7.1, 2.75, 8.6,
      (x, y, z, dx, dy) => dy < -0.32 ? LEATHER[0] : dy < -0.06 ? BRASS[1] : ironC(x, y, z, 0.85 + dy));
    for (const off of [-3, 0, 3])
      blob(T, TX - 14 + layer + off, ty(25 + layer * 2), TZ + 8.3, 0.73, 0.73, 0.73, BRASS[2]);
  }

  // Folded neckerchief, with the low fold dipping between the straps.
  for (const fold of [0, 1])
    slab(T, TX, ty(21.4 + fold * 2), TZ + 2, 9.4, 2.1, 7.8 - fold * 0.5,
      (x, y, z, dx, dy) => RED[dy < -0.45 ? 0 : dy < dx * 0.45 ? 1 : dy < 0.55 ? 2 : 3]);

  // Field pack and flap under the bedroll. Bindings continue down the pack.
  slab(T, TX, ty(12), TZ - 9, 8, 6, 4, (x, y, z, dx, dy) =>
    leatherC(x, y, z, Math.abs(dx) > 0.8 || dy < -0.75 ? 0.5 : 2), 5);
  slab(T, TX, ty(14), TZ - 12.4, 7.8, 2.8, 1.3,
    (x, y, z, dx, dy) => dy < -0.65 ? LEATHER[0] : hideC(x, y, z, 1), 4);
  slab(T, TX, ty(20), TZ - 11, 10.6, 3.7, 3.7, (x, y, z, dx, dy, dz) => {
    const r = Math.hypot(dy, dz);
    if (r > 1) return null;
    if (Math.abs(dx) > 0.94) return Math.floor(r * 5) % 2 ? FUR[2] : FUR[5];
    return FUR[dy > 0.5 ? 5 : dy < -0.55 ? 2 : 4];
  }, 6);
  for (const s of [-1, 1]) {
    const x = TX + s * 5.6;
    slab(T, x, ty(20), TZ - 11, 1, 4, 4, () => LEATHER[1], 5);
    slab(T, x, ty(12.4), TZ - 13, 1, 4.9, 1.2, () => LEATHER[1], 5);
    slab(T, x, ty(11.8), TZ - 14, 1.55, 1.4, 0.8,
      (_, y, z, dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)) > 0.5 ? BRASS[2] : LEATHER[0], 6);
  }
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
  // The pelt: solid over the hips, then a ragged hem of fur strips, each hanging to its own point.
  const W = vx(2, 3);
  for (let z = 0; z < M.sz; z++)
    for (let x = 0; x < M.sx; x++) {
      const ox = (x + 0.5) / K - KX;
      const oz = (z + 0.5) / K - KZ;
      const face = Math.abs(oz / RZ) >= Math.abs(ox / RX);
      const along = face ? x : z;
      const strip = Math.floor(along / W) * 4 + (face ? (oz > 0 ? 0 : 1) : ox > 0 ? 2 : 3);
      const inner = Math.abs(ox / (RX - 2.2)) ** 4 + Math.abs(oz / (RZ - 2.2)) ** 4 < 1;
      const hem = inner ? 6 : 7 + hash3(strip, 3, 0, 7) * 6.5;
      const mid = along % W >= 1 && along % W < W - 1;
      const v = hash3(strip, 5, 0, 9);
      for (let y = 0; y <= KY * K; y++) {
        const hang = KY - (y + 0.5) / K;
        if (hang > hem || (!inner && hang > hem - 1.2 && !mid)) continue;
        const rx = RX + Math.floor(hang / 3) * 0.5;
        const rz = RZ + Math.floor(hang / 3) * 0.36;
        const q = Math.abs(ox / rx) ** 4 + Math.abs(oz / rz) ** 4;
        if (q > 1) continue;
        const k = hang / hem;
        M.set(x, y, z, FUR[k > 0.8 ? (v > 0.5 ? 5 : 4) : k > 0.5 ? 3 : k > 0.25 ? (v > 0.6 ? 2 : 1) : v > 0.3 ? 2 : 3]);
      }
    }
  // A red apron in front, stitched round its edge and torn to a point.
  for (let y = 0; y <= KY * K; y++) {
    const uy = (y + 0.5) / K - KY;
    if (uy < -16.5) continue;
    const half = Math.round((0.5 + 5.4 * ((uy + 16.5) / 16.5) ** 0.85) * K) / K;
    for (let x = 0; x < M.sx; x++) {
      const dx = Math.abs((x + 0.5) / K - KX);
      if (dx > half) continue;
      const edge = dx > half - 1;
      const stitch = Math.abs(dx - (half - 2.2)) < 0.5 / K + 0.05 && half > 3.2;
      const zv = Math.round((KZ + RZ + 1.4 + -uy * 0.12) * K);
      const chevron = Math.abs(uy + 10 - dx) < 0.7;
      const c = edge ? RED[0] : chevron ? IVORY[2] : stitch ? BRASS[2] : RED[dx < 1 ? 2 : 1];
      M.set(x, y, zv, c);
      M.set(x, y, zv + 1, c);
    }
  }
  // The fur belt rolled round the hips over it all.
  const F = like(M);
  for (let z = 0; z < M.sz; z++)
    for (let y = Math.round((KY - 3) * K); y < (KY + 2.4) * K; y++)
      for (let x = 0; x < M.sx; x++) {
        const ox = (x + 0.5) / K - KX;
        const oz = (z + 0.5) / K - KZ;
        const q = (Math.abs(ox / (RX + 0.6)) ** 3 + Math.abs(oz / (RZ + 0.6)) ** 3) ** (1 / 3);
        const dy = ((y + 0.5) / K - KY) / 2.3;
        if (Math.abs(((q - 1) * 8.5) / 2.5) ** 3 + Math.abs(dy) ** 3 <= 1) F.set(x, y, z, furC(x, y, z, 2 + dy * 1.2));
      }
  fringe(F, [KX, KY + 0.8, KZ], RX + 2.6, RZ + 2.6, 9, [1.2, 2.2], 253, (ca, sa) => [ca, 0.25, sa], null, THIN);
  drape(M, F, [0.8, 3.6], 251);
  slab(M, KX, KY, KZ + 10, 10, 1.8, 1.6, (x, y, z, dx, dy) =>
    Math.abs(dy) > 0.7 ? LEATHER[0] : leatherC(x, y, z, 2), 4);
  slab(M, KX, KY, KZ + 11.7, 3, 2.2, 1, (x, y, z, dx, dy) =>
    Math.max(Math.abs(dx), Math.abs(dy)) > 0.6 ? BRASS[2] : IRON[0], 5);
  for (const s of [-1, 1]) blob(M, KX + s * 6, KY, KZ + 11.5, 0.86, 0.86, 0.75, BRASS[2]);
  return M;
}

/* -------------------------------- head -------------------------------- */
const HX = 18;
const HY = 1;
const HZ = 16;

function paintHead() {
  const H = newModel(36, 30, 34);
  const hy = (y) => y + HY;
  const cxv = Math.round(HX * K);
  /** Mirrored voxel columns `i` steps out from the centre line: [left, right]. */
  const sym = (i) => [cxv - 1 - i, cxv + i];
  muscle(H, HX, hy(11.4), HZ - 1.2, 7, 6.2, 7, 2.8, 2.7);
  muscle(H, HX, hy(7.6), HZ + 0.8, 6.7, 4.6, 5.4, 2.5, 3);
  // The underbite: a slab of jaw pushed out past the upper lip.
  muscle(H, HX, hy(3.5), HZ + 2.4, 6.7, 3.3, 5.6, 2.9, 3.6);
  for (const s of [-1, 1]) muscle(H, HX + s * 5, hy(7.6), HZ + 3.2, 2.4, 2.1, 2.3, 3.1, 2.6);
  muscle(H, HX, hy(8.4), HZ + 6, 2.2, 2.4, 2, 3.2, 2.6);

  // Mouth: a dark gash between the lip and the jaw, upper teeth hanging into it.
  const m0 = Math.round(hy(5) * K);
  const m1 = m0 + vx(1.9, 3);
  const mw = vx(5);
  for (let y = m0; y < m1; y++)
    for (let i = 0; i < mw; i++)
      for (const x of sym(i)) {
        const fz = frontZ(H, x, y);
        if (fz < 0) continue;
        H.clear(x, y, fz);
        H.set(x, y, H.has(x, y, fz - 1) ? fz - 1 : fz, MOUTH);
      }
  const pitch = vx(1.3, 2);
  for (let i = 0; i < mw - 1; i++) {
    if (i % pitch === pitch - 1) continue;
    for (const x of sym(i)) {
      const fz = frontZ(H, x, m1);
      if (fz < 0) continue;
      for (let dy = 1; dy <= vx(0.9); dy++) H.set(x, m1 - dy, fz, IVORY[dy === 1 ? 2 : 3]);
      // Lower teeth, shorter, between the tusks.
      if (i < mw - pitch - 1 && (i + 1) % pitch !== pitch - 1) H.set(x, m0, frontZ(H, x, m0 - 1) - 1, IVORY[1]);
    }
  }
  // Two great tusks rise from the jaw outside the lip.
  for (const s of [-1, 1])
    tube(H, curve([HX + s * 4.5, hy(4), HZ + 6.8], [HX + s * 7.4, hy(6.3), HZ + 10], [HX + s * 5.2, hy(10), HZ + 8.4], 7), 1.65, 0.34, (t) => t > 0.21 && t < 0.36 ? BRASS[2] : IVORY[t < 0.22 ? 0 : t < 0.5 ? 1 : t < 0.8 ? 2 : 3], 0.9);

  // The brow: one heavy ridge dipping to a scowl, with amber eyes in its shadow.
  tube(H, [[HX - 6.5, hy(12.9), HZ + 3.2], [HX - 3.2, hy(12.1), HZ + 5.2], [HX, hy(11.2), HZ + 5.8], [HX + 3.2, hy(12.1), HZ + 5.2], [HX + 6.5, hy(12.9), HZ + 3.2]], 1.5, 1.5, (t, x, y, z) => skinC(x, y, z, 1.4));
  // Paint across the contours of the temple and brow, leaving the tusk bare.
  for (let y = vx(hy(7)); y < vx(hy(16)); y++)
    for (let x = cxv; x < cxv + vx(7); x++) {
      const z = frontZ(H, x, y);
      const stripe = (x + 0.5) / K - HX + 0.46 * ((y + 0.5) / K - hy(11)) - 3.6;
      if (z < 0 || z > (HZ + 7) * K) continue;
      if (Math.abs(stripe) < 1.3) H.set(x, y, z, stripe > 0.6 ? RED[3] : RED[2]);
      else if (stripe > 1.8 && stripe < 2.6) H.set(x, y, z, IVORY[1]);
    }
  const e0 = vx(1.5);
  const ew = vx(3.7, 5);
  const ey = Math.round(hy(9.7) * K);
  for (let i = 0; i < ew; i++)
    for (const x of sym(e0 + i)) {
      const y = ey + (i >= ew - 1 ? 1 : 0);
      const fz = frontZ(H, x, y);
      if (fz < 0) continue;
      for (let dy = -1; dy <= 2; dy++) {
        const lid = dy < 0 || dy > 1 || (i === 0 && dy === 1);
        H.set(x, y + dy, Math.max(fz, frontZ(H, x, y + dy)), lid || (i === 2 && !dy) ? MOUTH : dy ? 0xffef98 : 0xffaa1b);
      }
    }
  // Nostrils.
  for (const x of sym(vx(0.8))) {
    const y = Math.round(hy(7.6) * K);
    const fz = frontZ(H, x, y);
    if (fz >= 0) H.set(x, y, fz, 0x1c2610);
  }
  // Pointed ears, swept up and out, raw inside.
  const ez0 = Math.round((HZ - 2) * K);
  const ez1 = ez0 + vx(1.4, 2);
  const span = vx(7.6);
  for (let i = 0; i < span; i++) {
    const t = i / (span - 1);
    const base = Math.round(hy(8.8 + t * 6.6) * K);
    const top = base + vx(4.4 * (1 - t) ** 0.8 + 0.7);
    for (const x of sym(vx(6.2) + i))
      for (let y = base; y < top; y++) {
        const rim = y === base || y >= top - 1 || t < 0.14 || t > 0.7;
        for (let z = ez0; z < ez1; z++) H.set(x, y, z, skinC(x, y, z, 2.4 + t));
        H.set(x, y, ez1, rim ? skinC(x, y, 0, 3.4) : t < 0.4 ? 0x7c5140 : 0x95654f);
      }
  }
  // A pierced ear and a broken comb of dark, swept locks.
  const hoop = [];
  for (let i = 0; i <= 16; i++) {
    const a = i * Math.PI / 8;
    hoop.push([HX + 9 + 1.25 * Math.cos(a), hy(10) + 1.65 * Math.sin(a), HZ - 0.5]);
  }
  tube(H, hoop, 0.57, 0.57, (t) => BRASS[t > 0.5 ? 2 : 3]);
  const hair = [0x16141c, 0x27212a, 0x49313a, 0x754032];
  for (let i = 0; i < 6; i++) {
    const z = HZ + 3 - i * 2;
    const y = hy(16 - 0.38 * (i - 2) ** 2);
    for (const s of [-1, 0, 1]) {
      const x = HX + s * 1.55;
      tube(H, curve([x, y - 1, z], [x, y + 5, z - 1], [x + s * 0.6, y + 6 - Math.abs(s) * 2, z - 5]),
        1.65, 0.28, (t) => hair[Math.floor(t * 3)]);
    }
  }
  return H;
}

/* -------------------------------- arms -------------------------------- */
const ARM = { x: 16, y: 29, z: 16, elbow: 16 };

function paintArm(side, seed) {
  const A = newModel(32, 41, 32);
  const { x: CX, z: CZ } = ARM;
  muscle(A, CX, 26.5, CZ, 6.2, 4.7, 5.8, 3);
  muscle(A, CX, 21, CZ, 5.3, 6, 5.1, 2.6);
  muscle(A, CX, 21.8, CZ + 2.1, 3.9, 3.7, 2.7, 3.1);
  muscle(A, CX, 20.6, CZ - 2.4, 3.6, 4.4, 2.6, 2.6);
  muscle(A, CX, 16.2, CZ, 4.6, 2.8, 4.4, 2.3);
  muscle(A, CX, 10.8, CZ, 5.4, 6.4, 5.2, 2.7);
  muscle(A, CX + side * 1.4, 12, CZ + 1.4, 3.6, 4.2, 3.2, 3.1);
  muscle(A, CX, 5.6, CZ, 4, 2.4, 3.9, 2.4);
  // The fist: a block of knuckles with the thumb folded across the front.
  muscle(A, CX, 2.9, CZ + 0.6, 5.1, 3.4, 4.9, 2.9, 4);
  for (const ox of [-2.5, 0, 2.5])
    for (let y = 1; y < 3.6 * K; y++) {
      const x = Math.round((CX + ox) * K);
      const fz = frontZ(A, x, y);
      if (fz >= 0) A.set(x, y, fz, SKIN[0]);
    }
  muscle(A, CX - side * 1.2, 4.7, CZ + 4.7, 3.3, 1.5, 1.7, 3.4, 3);

  // Bracer: leather bound round the forearm, a fur cuff above it and a fringe at the wrist.
  wrap(A, 6.4, 11.2, 0.9, (x, y, z, pass) => {
    const uy = (y + 0.5) / K;
    const strap = Math.abs(uy - 7.6) < 0.55 || Math.abs(uy - 10) < 0.55;
    if (pass && !strap) return null;
    return leatherC(x, y, z, strap ? 2.7 : 0.8);
  });
  const F = like(A);
  slab(F, CX, 12.6, CZ, 6.5, 1.5, 6.3, (x, y, z) => (A.has(x, y, z) ? null : furC(x, y, z, 2)), 3);
  fringe(F, [CX, 13.4, CZ], 5.9, 5.7, 8, [1.2, 2.4], seed, (ca, sa) => [ca * 0.5, 1, sa * 0.5], null, THIN);
  drape(A, F, [1, 3], seed + 1);
  fringe(A, [CX, 6.4, CZ], 4.7, 4.6, 6, [1.2, 2], seed + 2, (ca, sa) => [ca * 0.2, -1, sa * 0.2], null, THIN);
  // The mantle spills over the shoulder and down the upper arm.
  const G = like(A);
  furBlob(G, CX + side * 0.6, 27.8, CZ, 6.6, 2.9, 6.4);
  fringe(G, [CX + side * 0.6, 28.4, CZ], 6.7, 6.5, 7, [1.4, 2.8], seed + 10, (ca, sa) => [ca, 0.2, sa], (ca) => ca * side > -0.2, THIN);
  drape(A, G, [2.4, 6.2], seed + 9);
  slab(A, CX, 9, CZ + 6, 4.3, 2.5, 1.15, (x, y, z, dx, dy) =>
    Math.abs(dy) > 0.68 ? IRON[2] : IRON[1], 4);
  for (const off of [-2.7, 2.7]) blob(A, CX + off, 9, CZ + 7, 0.8, 0.8, 0.65, BRASS[2]);
  return A;
}

/* -------------------------------- legs -------------------------------- */
const LEG = { x: 16, y: 28, z: 14, knee: 14 };

function paintLeg(side, seed) {
  const L = newModel(32, 36, 42);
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
    muscle(L, tx, 1.5, CZ + 9.6, 1.2, 1.5, 2.4, 3.2, 3);
    const x0 = Math.round(tx * K) - vx(0.5);
    const yn = vx(1.6);
    for (let x = x0; x < x0 + vx(1, 1); x++) {
      const fz = frontZ(L, x, yn);
      if (fz >= 0) for (let y = yn - 1; y <= yn + 1; y++) if (L.has(x, y, fz)) L.set(x, y, fz, y > yn ? 0x9a8e74 : 0x6e644e);
    }
  }
  // Boot: hide bound with crossed thongs up the shin, a fur top under the knee and fur over the instep.
  wrap(L, 2.8, 8.6, 0.9, (x, y, z, pass) => {
    if (z > (CZ + 6.4) * K) return null;
    const uy = (y + 0.5) / K;
    const ux = (x + 0.5) / K - CX;
    const strap = Math.abs(uy - 4) < 0.55 || Math.abs(uy - 7.4) < 0.55 || (z > CZ * K && Math.abs(Math.abs(ux) * 0.9 - Math.abs(uy - 5.7)) < 0.5);
    if (pass && !strap) return null;
    return strap ? leatherC(x, y, z, 2.6) : hideC(x, y, z, 0.6);
  });
  const F = like(L);
  slab(F, CX, 10.4, CZ - 0.2, 6.6, 1.7, 6.5, (x, y, z) => (L.has(x, y, z) ? null : furC(x, y, z, 2)), 3);
  fringe(F, [CX, 11.4, CZ], 6.5, 6.3, 7, [1.2, 2.4], seed + 1, (ca, sa) => [ca * 0.6, 1, sa * 0.6], null, THIN);
  drape(L, F, [1.6, 4.4], seed);
  const G = like(L);
  slab(G, CX, 4.2, CZ + 3.2, 5.5, 1.3, 4.9, (x, y, z) => (L.has(x, y, z) ? null : furC(x, y, z, 2)), 3);
  drape(L, G, [0.8, 2.2], seed + 2);
  return L;
}

/* -------------------------------- blade ------------------------------- */
const BLADE = { x: 8, y: 29, z: 3 };

/** A crude cleaver of chipped grey iron, point down: a stone pommel, a leather-bound grip and thongs lashed round the forte. */
function paintBlade() {
  const M = newModel(16, 36, 6);
  const { x: CX, y: OY, z: CZ } = BLADE;
  const th = vx(1, 2);
  const z0 = Math.round(CZ * K) - (th >> 1);
  for (let y = 0; y < (OY - 3.6) * K; y++) {
    const uy = (y + 0.5) / K;
    const u = (OY - 3.6 - uy) / 25;
    if (u > 1) continue;
    const bite = Math.floor(uy * 0.9);
    const n1 = hash3(bite, 1, 0, 61) < 0.3 ? 0.8 : 0;
    const n2 = hash3(bite, 2, 0, 62) < 0.3 ? 0.8 : 0;
    const w = (2.8 + 1 * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5)) * (u > 0.62 ? 1 - ((u - 0.62) / 0.38) ** 1.3 : 1);
    const off = u > 0.62 ? ((u - 0.62) / 0.38) * 1.2 : 0;
    const lo = Math.round((CX + off - w + (u < 0.9 ? n1 : 0)) * K);
    const hi = Math.max(lo + 1, Math.round((CX + off + w - (u < 0.9 ? n2 : 0)) * K));
    for (let x = lo; x < hi; x++) {
      const e = Math.min(x - lo, hi - 1 - x);
      const lash = u < 0.42 && Math.abs(((uy * 1.1 + (x / K) * 0.8) % 3.6) - 1.8) < 0.6;
      const c = e < vx(0.8) ? IRON[3 - (hash3(x >> 1, y >> 2, 0, 63) < 0.35 ? 1 : 0)] : tone(IRON, Math.abs(x / K - CX - off) < 0.6 ? 0.5 : 1.5, x, y, 0, 64, 1.4, 3);
      for (let k = 0; k < th; k++) M.set(x, y, z0 + k, c);
      if (lash && e >= 1) {
        M.set(x, y, z0 - 1, leatherC(x, y, 0, 1.8));
        M.set(x, y, z0 + th, leatherC(x, y, 1, 1.8));
      }
    }
  }
  // Guard, grip and pommel.
  slab(M, CX, OY - 3, CZ, 3.6, 1, 1.4, (x, y, z) => ironC(x, y, z, 0.9), 4);
  const g = vx(0.9);
  for (let y = Math.round((OY - 2.2) * K); y < (OY + 3.8) * K; y++)
    for (let z = z0 - 1; z <= z0 + th; z++) for (let x = Math.round(CX * K) - g; x < Math.round(CX * K) + g; x++) M.set(x, y, z, LEATHER[Math.floor((y + (x >> 1)) / vx(0.6)) % 3 === 0 ? 3 : 1]);
  blob(M, CX, OY + 4.9, CZ, 1.9, 1.6, 1.4, (x, y, z) => ironC(x, y, z, 1.4), 4, 0.5);
  return M;
}

/* --------------------------------- rig -------------------------------- */
let TEMPLATE = null;

/** Everything is carved and meshed once; each orc is a clone that shares the geometry and owns its material. */
function template() {
  if (TEMPLATE) return TEMPLATE;
  const mat = toonMaterial({ vertexColors: true });
  const root = new THREE.Group();

  const hip = new THREE.Group();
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
      // The blade hangs point down from the right fist.
      const hand = new THREE.Group();
      hand.name = 'scoutHand';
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
