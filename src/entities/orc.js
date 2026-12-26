import * as THREE from 'three';
import { VoxelModel, hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { sculptKit, lit } from './sculptKit.js';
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
const { K, put, newModel, blob, tube, curve, spike } = kit;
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
// The warband. A warrior is darker and heavier, a warlock grey with what it feeds on.
const SKIN_WAR = [0x11211a, 0x1d3926, 0x2e5834, 0x457a3f, 0x669a49, 0x8db45a];
const SKIN_LOCK = [0x1b231f, 0x2b382f, 0x42513f, 0x5b6c51, 0x7b8c66, 0x9fae84];
const ROBE = [0x110a16, 0x1f1228, 0x321c40, 0x4a2a5c, 0x683e7c, 0x8a5a9c];
const WOOD = [0x24160d, 0x3d2614, 0x5a3a20, 0x7a5432, 0x9a7048];
const HORN = [0x1e1712, 0x3a2e22, 0x5c4a36, 0x857052, 0xb09a74];
/** Fel fire: drawn in glowing voxels, so it shines at night and in the dark of a camp. */
const FEL = [0x1f6a16, 0x3cc624, 0x86ff4e, 0xdcffb4];
/** The skin the painters are using: each orc is painted with its own (template). */
let SKIN_NOW = SKIN;

const clampi = (v, a, b) => (v < a ? a : v > b ? b : v);
/** One flat tone out of a ramp: `lvl` picks it, patches `cs` voxels wide nudge it up or down. */
const tone = (pal, lvl, x, y, z, seed, spread = 1.5, cs = 2) => pal[clampi(Math.round(lvl + (hash3(Math.floor(x / cs), Math.floor(y / cs), Math.floor(z / cs), seed) - 0.5) * spread), 0, pal.length - 1)];
const skinC = (x, y, z, lvl = 2.6) => tone(SKIN_NOW, lvl, x, y, z, 11, 1.3, 3);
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
const robeC = (x, y, z, lvl = 2) => tone(ROBE, lvl, x, y, z, 51, 1.2, 3);
const woodC = (x, y, z, lvl = 2) => tone(WOOD, lvl, x, y, z, 53, 1.4);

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

const ty = (y) => y + TY;

/** The bare torso every orc shares: the muscle blocks, the grooves between them and the spine. */
function bareTorso(T) {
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
      if (underPec || mid || row || flank) T.set(x, y, fz, SKIN_NOW[hash3(x >> 1, y >> 1, 0, 12) < 0.5 ? 0 : 1]);
      else if (ux < 6 && uy < 12.6) put(T, x, y, fz + 1, skinC(x, y, fz + 1, 3.3));
    }
  // The spine, a groove down the back.
  for (let y = Math.floor(ty(6) * K); y < ty(21) * K; y++)
    for (let x = cxv - 1; x <= cxv; x++) {
      const bz = backZ(T, x, y);
      if (bz >= 0) T.set(x, y, bz, SKIN_NOW[0]);
    }
  return T;
}

function paintTorso() {
  const T = bareTorso(newModel(64, 48, 40));
  const cxv = Math.round(TX * K);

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

/**
 * The head. The scout's is the default; the warband leaves out what its helm or hood covers.
 * `fel` lights the eyes with fel fire, and `paint` is the war paint across the temple.
 */
function paintHead({ ears = true, hair = true, paint = true, hoop = true, fel = false } = {}) {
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
  if (paint) for (let y = vx(hy(7)); y < vx(hy(16)); y++)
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
        const ez = Math.max(fz, frontZ(H, x, y + dy));
        if (fel) put(H, x, y + dy, ez, lid || (i === 2 && !dy) ? MOUTH : lit(dy ? FEL[3] : FEL[2]));
        else H.set(x, y + dy, ez, lid || (i === 2 && !dy) ? MOUTH : dy ? 0xffef98 : 0xffaa1b);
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
  if (ears) for (let i = 0; i < span; i++) {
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
  const ring = [];
  for (let i = 0; i <= 16; i++) {
    const a = i * Math.PI / 8;
    ring.push([HX + 9 + 1.25 * Math.cos(a), hy(10) + 1.65 * Math.sin(a), HZ - 0.5]);
  }
  if (hoop) tube(H, ring, 0.57, 0.57, (t) => BRASS[t > 0.5 ? 2 : 3]);
  const locks = [0x16141c, 0x27212a, 0x49313a, 0x754032];
  if (hair) for (let i = 0; i < 6; i++) {
    const z = HZ + 3 - i * 2;
    const y = hy(16 - 0.38 * (i - 2) ** 2);
    for (const s of [-1, 0, 1]) {
      const x = HX + s * 1.55;
      tube(H, curve([x, y - 1, z], [x, y + 5, z - 1], [x + s * 0.6, y + 6 - Math.abs(s) * 2, z - 5]),
        1.65, 0.28, (t) => locks[Math.floor(t * 3)]);
    }
  }
  return H;
}

/**
 * A finished head taken apart, so that he can open his mouth and turn his ears: the jaw, with the tusks and the lower teeth
 * that stand in it, and each ear with what hangs from it. Returns [name, piece, pivot in units from the neck] of each.
 */
function openFace(H) {
  const hy = (y) => y + HY;
  const lip = Math.round(hy(5) * K);
  const hinge = HZ - 1;
  const skin = new Set([...SKIN_NOW, 0x7c5140, 0x95654f]);
  const ivory = new Set([...IVORY, ...BRASS]);
  const jaw = like(H);
  const ears = [like(H), like(H)];
  for (let z = 0; z < H.sz; z++)
    for (let y = 0; y < H.sy; y++)
      for (let x = 0; x < H.sx; x++) {
        if (!H.has(x, y, z)) continue;
        const [ox, uy, uz] = [(x + 0.5) / K - HX, (y + 0.5) / K - HY, (z + 0.5) / K];
        const far = Math.abs(ox);
        const c = H.get(x, y, z) & 0xffffff;
        const tusk = far > 4.3 && far < 9.4 && uz > HZ + 5.4 && uy < 11 && ivory.has(c);
        const ear = far > 7.2 && uy > 8.2 && uz > HZ - 2.5 && uz < HZ + 0.5 && (skin.has(c) || (uy < 12 && far > 7.6 && ivory.has(c)));
        const into = tusk || (uz > hinge && (y < lip || (y === lip && far < 4.4 && c === IVORY[1]))) ? jaw : ear ? ears[ox < 0 ? 0 : 1] : null;
        if (!into) continue;
        into.set(x, y, z, H.get(x, y, z));
        H.clear(x, y, z);
      }
  // Behind the lips it is dark, with a tongue lying in it.
  for (let z = 0; z < H.sz; z++)
    for (let x = 0; x < H.sx; x++) {
      const far = Math.abs((x + 0.5) / K - HX);
      const uz = (z + 0.5) / K;
      if (far < 5.4 && uz > hinge && H.has(x, lip, z)) H.set(x, lip, z, MOUTH);
      if (far < 5.2 && jaw.has(x, lip - 1, z) && jaw.has(x, lip - 1, z + 1)) jaw.set(x, lip - 1, z, far < 2.6 && uz > hinge + 1 ? 0x6a2320 : MOUTH);
      if (far < 5.4 && uz > hinge - 1 && uz < hinge + 0.2) for (let y = vx(hy(1)); y < lip; y++) if (H.has(x, y, z)) H.set(x, y, z, MOUTH);
    }
  return [['chin', jaw, [0, 5.4, -1]], ['earL', ears[0], [-7, 10.4, -1.2]], ['earR', ears[1], [7, 10.4, -1.2]]];
}

/* -------------------------------- arms -------------------------------- */
const ARM = { x: 16, y: 29, z: 16, elbow: 16 };

/** The bare arm and fist every orc shares. */
function bareArm(A, side) {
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
      if (fz >= 0) A.set(x, y, fz, SKIN_NOW[0]);
    }
  muscle(A, CX - side * 1.2, 4.7, CZ + 4.7, 3.3, 1.5, 1.7, 3.4, 3);
  return A;
}

function paintArm(side, seed) {
  const A = bareArm(newModel(32, 41, 32), side);
  const { x: CX, z: CZ } = ARM;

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

/** The bare leg and its four horn-nailed toes. */
function bareLeg(L) {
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
  return L;
}

function paintLeg(side, seed) {
  const L = bareLeg(newModel(32, 36, 42));
  const { x: CX, z: CZ } = LEG;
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

/* ----------------------------- the warband ---------------------------- */
// The Orc Warrior and the Orc Warlock are drawn on the scout's skeleton and in its manner: flat tones in small
// patches, gear carved into the part it rides on. Each starts from the same bare body (bareTorso, bareArm, bareLeg,
// paintHead) and dresses it in its own kit.

/**
 * Lays a layer up to `n` voxels deep on the front (or, with `back`, the back) of everything in the rows y0..y1
 * (units above oy). depth(ux, uy) gives the depth in voxels where it covers and 0 where it does not;
 * colour(x, y, z, ux, uy, k) may return null.
 */
function plate(T, ox, oy, y0, y1, back, depth, color) {
  for (let y = Math.floor((oy + y0) * K); y < (oy + y1) * K; y++)
    for (let x = 0; x < T.sx; x++) {
      const ux = (x + 0.5) / K - ox;
      const uy = (y + 0.5) / K - oy;
      const n = depth(ux, uy);
      if (!n) continue;
      const z0 = back ? backZ(T, x, y) : frontZ(T, x, y);
      if (z0 < 0) continue;
      for (let k = 1; k <= n; k++) {
        const z = back ? z0 - k : z0 + k;
        const c = color(x, y, z, ux, uy, k);
        if (c != null) put(T, x, y, z, c);
      }
    }
}

/* ------------------------------ warrior ------------------------------ */

/** Iron over the chest and back, layered spiked pauldrons, a fur collar and a war horn slung behind. */
function paintWarTorso() {
  const T = bareTorso(newModel(64, 48, 40));
  // The breastplate: a shaped shell from the belt to the collarbone with a raised keel, a riveted rim, and three
  // claw marks of red war paint dragged across the right side of it.
  const half = (uy) => 8.4 + (uy - 7.4) * 0.17;
  plate(T, TX, TY, 7.4, 21.2, false, (ux, uy) => (Math.abs(ux) < half(uy) ? (Math.abs(ux) < 0.75 ? 2 : 1) : 0), (x, y, z, ux, uy, k) => {
    const h = half(uy);
    if (Math.abs(ux) > h - 0.9) return Math.abs(((uy - 7.4) % 2.6) - 1.3) < 0.45 ? BRASS[2] : IRON[0];
    if (uy > 21.2 - 0.9) return IRON[3];
    if (uy < 7.4 + 0.8) return IRON[0];
    if (k === 1 && ux > 1 && ux < 7.6 && uy > 10.4 && uy < 18.6 && Math.abs(((ux * 0.7 + uy) % 3.1) - 1.55) < 0.42) return RED[hash3(x >> 1, y >> 1, 0, 77) < 0.3 ? 1 : 2];
    return ironC(x, y, z, 0.8 + ((uy - 7.4) / 13.8) * 1.3 + (Math.abs(ux) < 0.75 ? 0.6 : 0));
  });
  plate(T, TX, TY, 8, 21, true, (ux, uy) => (Math.abs(ux) < half(uy) - 0.6 ? 1 : 0), (x, y, z, ux, uy) =>
    Math.abs(ux) > half(uy) - 1.4 || uy < 8.7 ? IRON[0] : ironC(x, y, z, 0.7 + ((uy - 8) / 13) * 0.9));
  // A strap runs across the back from the right shoulder to the left hip and carries a war horn.
  const S = [[TX + 9, ty(23)], [TX - 8.4, ty(5.6)]];
  for (let y = Math.floor(ty(4) * K); y < ty(24) * K; y++)
    for (let x = 0; x < T.sx; x++) {
      const d = segDist((x + 0.5) / K, (y + 0.5) / K, S[0], S[1]);
      if (d > 1.5) continue;
      const bz = backZ(T, x, y);
      if (bz >= 0) for (let k = 1; k <= vx(0.9); k++) put(T, x, y, bz - k, leatherC(x, y, bz - k, d > 1.5 - 0.9 / K ? 0.2 : 2));
    }
  tube(T, curve([TX - 7.2, ty(18), TZ - 9.8], [TX - 1, ty(12.4), TZ - 11.6], [TX + 6.4, ty(15.6), TZ - 10.4], 10), 1.1, 2.1,
    (t) => (Math.abs(t - 0.3) < 0.04 || Math.abs(t - 0.72) < 0.04 ? BRASS[2] : t > 0.95 ? IVORY[0] : IVORY[t < 0.3 ? 1 : t < 0.7 ? 2 : 3]));
  // The belt, studded with iron, and a riveted boss for a buckle.
  wrap(T, ty(5), ty(7.4), 0.9, (x, y, z) => {
    const uy = (y + 0.5) / K - TY;
    if (uy < 5 + 0.7 / K || uy > 7.4 - 0.7 / K) return LEATHER[0];
    return Math.floor((x + z) / vx(2.2)) % 3 === 0 ? IRON[2] : leatherC(x, y, z, 2);
  });
  const bfz = frontZ(T, Math.round(TX * K), Math.round(ty(6.2) * K));
  slab(T, TX, ty(6.2), (bfz + 1) / K, 2.9, 2.1, 1.1, (x, y, z, dx, dy) =>
    Math.max(Math.abs(dx), Math.abs(dy)) > 0.62 ? BRASS[dy > 0.5 ? 3 : 1] : ironC(x, y, z, 1.2 + dy), 5);
  // Pauldrons: three lames of iron on each shoulder, rimmed in brass and crowned with spikes.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      slab(T, TX + s * (13.6 - i * 0.6), ty(22.2 + i * 1.9), TZ - 0.2, 7.6 - i * 1.2, 2.3, 9 - i * 1.1, (x, y, z, dx, dy) =>
        dy < -0.45 ? IRON[0] : Math.abs(dx) > 0.86 ? BRASS[1] : ironC(x, y, z, 1 + dy * 0.7 + i * 0.25), 3);
    for (const [len, dz] of [[3.4, -3.6], [4.6, 0], [3.4, 3.6]])
      spike(T, TX + s * 13.4, ty(27.4), TZ - 0.2 + dz, s * 0.45, 1, 0, len, 0.95, (t) => (t < 0.25 ? IRON[1] : t < 0.7 ? IRON[2] : IRON[3]));
    for (const dz of [-6, -3, 0, 3, 6]) blob(T, TX + s * 20.4, ty(22.4), TZ - 0.2 + dz, 0.6, 0.6, 0.6, BRASS[2]);
  }
  // A fur collar heaped behind the neck, ragged at its edge.
  const F = like(T);
  furBlob(F, TX, ty(23.8), TZ - 4.6, 8.6, 2.9, 3.8);
  for (const s of [-1, 1]) furBlob(F, TX + s * 6.6, ty(24.2), TZ - 2.4, 3.6, 2.4, 4.6, 2.2);
  fringe(F, [TX, ty(24.4), TZ - 4.6], 8.6, 3.8, 9, [1.4, 3], 231, (ca, sa) => [ca, 0.5, sa], (ca, sa) => sa < 0.3, THIN);
  drape(T, F, [1.4, 4.6], 233);
  return T;
}

/** The scout's face under an iron helm: a riveted brass rim, a raised comb, a nasal bar, cheek guards and two horns. */
function paintWarHead() {
  const H = paintHead({ hair: false });
  const hy = (y) => y + HY;
  const cz = HZ - 1.4;
  const R = [8, 7.1, 8.2];
  const CY = 13.2;
  const P = 2.6;
  // The rim sits on the brow in front and drops to the nape behind.
  const rimY = (uz) => 13.3 - Math.max(0, HZ + 2.2 - uz) * 0.44;
  slab(H, HX, hy(CY), cz, R[0], R[1], R[2], (x, y, z, dx, dy, dz) => {
    const uy = (y + 0.5) / K - HY;
    const r = rimY((z + 0.5) / K);
    if (uy < r) return null;
    if (uy < r + 1.2) return BRASS[uy < r + 0.55 ? 1 : 2];
    return ironC(x, y, z, 0.9 + dy * 1.1 + dz * 0.35);
  }, P);
  tube(H, [[HX, hy(19.5), cz + 6.2], [HX, hy(20.8), cz + 1.5], [HX, hy(20.4), cz - 3.5], [HX, hy(18.6), cz - 7]], 0.8, 0.8, (t) => (t < 0.15 ? IRON[2] : IRON[3]));
  for (let i = 0; i < 15; i++) {
    const a = -Math.PI * 0.92 + i * ((1.84 * Math.PI) / 14);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const g = (Math.abs(sa) ** P + Math.abs(ca) ** P) ** (-1 / P);
    const z = cz + ca * R[2] * g;
    const uy = rimY(z) + 0.6;
    const f = Math.max(0, 1 - Math.abs((uy - CY) / R[1]) ** P) ** (1 / P) * 1.03;
    blob(H, HX + sa * R[0] * g * f, hy(uy), cz + ca * R[2] * g * f, 0.55, 0.55, 0.55, BRASS[3]);
  }
  const cxv = Math.round(HX * K);
  for (let y = vx(hy(10.8)); y < vx(hy(13.8)); y++)
    for (const x of [cxv - 1, cxv]) {
      const fz = frontZ(H, x, y);
      if (fz >= 0) put(H, x, y, fz + 1, y < vx(hy(11.4)) ? BRASS[2] : IRON[2]);
    }
  for (const s of [-1, 1]) {
    slab(H, HX + s * 7.1, hy(10.4), HZ + 2.6, 1.3, 3.2, 2.8, (x, y, z, dx, dy) => (dy < -0.62 ? BRASS[1] : ironC(x, y, z, 1 + dy * 0.5)), 3);
    tube(H, curve([HX + s * 6.4, hy(16.2), cz], [HX + s * 12.8, hy(16.6), cz + 1.2], [HX + s * 12.6, hy(23.8), cz + 4.6], 10), 2, 0.35, (t) =>
      t < 0.1 ? BRASS[2] : Math.abs(t - 0.34) < 0.03 || Math.abs(t - 0.56) < 0.03 ? HORN[2] : IVORY[t < 0.3 ? 0 : t < 0.6 ? 1 : t < 0.85 ? 2 : 3], 0.9);
  }
  return H;
}

/** Iron vambraces with spikes along the outside, an elbow cop, a studded band round the biceps and iron knuckles. */
function paintWarArm(side) {
  const A = bareArm(newModel(32, 41, 32), side);
  const { x: CX, z: CZ } = ARM;
  wrap(A, 5.8, 11.8, 1, (x, y, z) => {
    const uy = (y + 0.5) / K;
    if (uy < 6.5 || uy > 11.1) return BRASS[uy < 6.5 ? 1 : 2];
    return ironC(x, y, z, 1 + (uy - 6) * 0.12);
  });
  for (const y of [7.4, 9.8]) spike(A, CX + side * 5.6, y, CZ, side, 0.2, 0, 2.4, 0.7, (t) => (t < 0.4 ? IRON[1] : IRON[3]));
  slab(A, CX, 15.8, CZ - 3.6, 4, 2.6, 2.4, (x, y, z, dx, dy) => (Math.abs(dy) > 0.7 ? BRASS[1] : ironC(x, y, z, 1.4 + dy * 0.5)), 3);
  wrap(A, 21.4, 23.2, 0.9, (x, y, z) => (Math.floor((x + z) / vx(1.8)) % 3 === 0 ? BRASS[2] : leatherC(x, y, z, 1.8)));
  for (const ox of [-2.5, 0, 2.5]) blob(A, CX + ox, 2.4, CZ + 5.6, 0.75, 0.75, 0.6, IRON[3]);
  return A;
}

/** Iron greaves strapped behind, a spiked knee cop and hide bound over the instep. */
function paintWarLeg(side, seed) {
  const L = bareLeg(newModel(32, 36, 42));
  const { x: CX, z: CZ } = LEG;
  wrap(L, 3.2, 9.6, 1, (x, y, z) => {
    if (z > (CZ + 6.4) * K) return null;
    const uy = (y + 0.5) / K;
    if (z < CZ * K - 2) return Math.abs(uy - 4.6) < 0.6 || Math.abs(uy - 8.2) < 0.6 ? LEATHER[2] : leatherC(x, y, z, 0.6);
    return uy > 9 ? BRASS[1] : ironC(x, y, z, 1 + (uy - 3) * 0.1);
  });
  slab(L, CX, 13.8, CZ + 5.2, 4, 2.8, 2.1, (x, y, z, dx, dy) => (Math.abs(dy) > 0.72 ? BRASS[1] : ironC(x, y, z, 1.3 + dy * 0.6)), 3);
  spike(L, CX, 13.8, CZ + 6.8, 0, 0.25, 1, 2.6, 0.8, (t) => (t < 0.4 ? IRON[1] : IRON[3]));
  const G = like(L);
  slab(G, CX, 4.2, CZ + 3.2, 5.5, 1.3, 4.9, (x, y, z) => (L.has(x, y, z) ? null : furC(x, y, z, 1.6)), 3);
  drape(L, G, [0.8, 2.2], seed + 2);
  return L;
}

/** Leather strips under iron tassets front, back and sides, a red war cloth between them and the scout's fur belt. */
function paintWarSkirt() {
  const M = newModel(48, 23, 40);
  const RX = 11.6;
  const RZ = 8.2;
  const W = vx(2.4, 3);
  for (let z = 0; z < M.sz; z++)
    for (let x = 0; x < M.sx; x++) {
      const ox = (x + 0.5) / K - KX;
      const oz = (z + 0.5) / K - KZ;
      const face = Math.abs(oz / RZ) >= Math.abs(ox / RX);
      const strip = Math.floor((face ? x : z) / W) * 4 + (face ? (oz > 0 ? 0 : 1) : ox > 0 ? 2 : 3);
      const hem = 7 + hash3(strip, 4, 0, 17) * 3.5;
      const v = hash3(strip, 6, 0, 19);
      for (let y = 0; y <= KY * K; y++) {
        const hang = KY - (y + 0.5) / K;
        if (hang > hem) continue;
        if (Math.abs(ox / (RX + hang * 0.16)) ** 4 + Math.abs(oz / (RZ + hang * 0.12)) ** 4 > 1) continue;
        M.set(x, y, z, hang > hem - 0.8 ? LEATHER[0] : v > 0.5 ? leatherC(x, y, z, 1.8) : hideC(x, y, z, 0.9));
      }
    }
  // Two lames of iron at front and back, either side of the war cloth, and one at each hip.
  const lame = (hang) => (hang < 5 ? hang - 0.6 : hang - 5);
  const ironAt = (x, y, z, hang, across) => {
    const l = lame(hang);
    if ((hang > 4.4 && hang < 5) || hang > 8.8) return IRON[0];
    if (l < 0.9 && (Math.abs(across - 3.2) < 0.6 || Math.abs(across - 7.4) < 0.6)) return BRASS[2];
    return ironC(x, y, z, 1.9 - (l / 4.4) * 1.1);
  };
  for (let y = 0; y <= KY * K; y++) {
    const hang = KY - (y + 0.5) / K;
    if (hang < 0.6 || hang > 9.4) continue;
    for (let x = 0; x < M.sx; x++) {
      const ox = Math.abs((x + 0.5) / K - KX);
      if (ox < 1.8 || ox > 9.2) continue;
      const fz = frontZ(M, x, y);
      const bz = backZ(M, x, y);
      if (fz >= 0) put(M, x, y, fz + 1, ironAt(x, y, fz + 1, hang, ox));
      if (bz >= 0) put(M, x, y, bz - 1, ironAt(x, y, bz - 1, hang, ox));
    }
    for (let z = 0; z < M.sz; z++) {
      const oz = Math.abs((z + 0.5) / K - KZ);
      if (oz > 5) continue;
      let lo = -1;
      let hi = -1;
      for (let x = 0; x < M.sx; x++)
        if (M.has(x, y, z)) {
          if (lo < 0) lo = x;
          hi = x;
        }
      if (lo < 0) continue;
      put(M, lo - 1, y, z, ironAt(lo - 1, y, z, hang, oz + 3.2));
      put(M, hi + 1, y, z, ironAt(hi + 1, y, z, hang, oz + 3.2));
    }
  }
  // The war cloth: red, torn to a point, with a white claw painted on it.
  for (let y = 0; y <= KY * K; y++) {
    const hang = KY - (y + 0.5) / K;
    if (hang < 0 || hang > 13) continue;
    const half = 1.7 - Math.max(0, hang - 10) * 0.55;
    for (let x = 0; x < M.sx; x++) {
      const ox = (x + 0.5) / K - KX;
      if (Math.abs(ox) > half) continue;
      const fz = frontZ(M, x, y);
      if (fz < 0) continue;
      const claw = hang > 5.5 && hang < 9.5 && Math.abs(Math.abs(ox) - (hang - 5.5) * 0.18) < 0.42;
      put(M, x, y, fz + 1, Math.abs(ox) > half - 0.6 ? RED[0] : claw || (Math.abs(ox) < 0.4 && hang > 5.5 && hang < 9.8) ? IVORY[3] : RED[1]);
    }
  }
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
  fringe(F, [KX, KY + 0.8, KZ], RX + 2.6, RZ + 2.6, 9, [1.2, 2.2], 263, (ca, sa) => [ca, 0.25, sa], null, THIN);
  drape(M, F, [0.8, 2.6], 261);
  return M;
}

const AXE = { x: 5, y: 40, z: 12 };

/**
 * The warrior's great axe, painted head-down from the end of its haft (GRIP turns it head up in the fist): a bearded crescent bit, notched, a beak behind, a socket ringed
 * in brass, and leather at the grip.
 */
function paintAxe() {
  const M = newModel(10, 47, 32);
  const { x: CX, y: OY, z: CZ } = AXE;
  const HY0 = 8.8;
  const r = 0.95;
  for (let y = vx(1.2); y < (OY + 4) * K; y++)
    for (let z = 0; z < M.sz; z++)
      for (let x = 0; x < M.sx; x++) {
        const dx = (x + 0.5) / K - CX;
        const dz = (z + 0.5) / K - CZ;
        if (dx * dx + dz * dz > r * r) continue;
        const uy = (y + 0.5) / K;
        const grip = Math.abs(uy - OY) < 3.6 || (uy > 19 && uy < 22.2);
        M.set(x, y, z, grip ? LEATHER[Math.floor((y + (x >> 1) + (z >> 1)) / vx(0.6)) % 3 === 0 ? 3 : 1] : woodC(x, y, z, 1.6 + (hash3(x, y >> 3, z, 55) - 0.5)));
      }
  slab(M, CX, OY + 4.6, CZ, 1.5, 1, 1.5, (x, y, z) => ironC(x, y, z, 1.4), 4);
  spike(M, CX, OY + 5.2, CZ, 0, 1, 0, 1.6, 0.6, (t) => (t < 0.5 ? IRON[2] : IRON[3]));
  const cx0 = Math.round(CX * K);
  // The bit, growing taller toward its edge, which bulges forward in the middle and is nicked here and there.
  for (let z = Math.round((CZ + 1.2) * K); z < (CZ + 14) * K; z++)
    for (let y = 0; y < M.sy; y++) {
      const w = (z + 0.5) / K - CZ;
      const uy = (y + 0.5) / K - HY0;
      const reach = 12.6 - (uy / 8) ** 2 * 2.6;
      const h = 2.4 + Math.max(0, (w - 1.4) / 11) ** 1.5 * 6.4;
      if (w > reach || Math.abs(uy) > h) continue;
      if (w > reach - 1 && hash3(y >> 1, 3, 0, 81) < 0.2) continue;
      const edge = w > reach - 1.5;
      const t = w > reach - 4 ? 1 : 2;
      const c = edge ? IRON[3] : Math.abs(w - (reach - 5)) < 0.45 ? IRON[0] : Math.abs(uy) > h - 0.7 ? IRON[1] : tone(IRON, 1.3 + (w / 14) * 0.8, cx0, y, z, 82, 1.2);
      for (let k = -t; k < t; k++) M.set(cx0 + k, y, z, c);
    }
  // The beak behind the haft, drooping to a point.
  for (let z = Math.round((CZ - 9) * K); z < (CZ - 1.2) * K; z++)
    for (let y = 0; y < M.sy; y++) {
      const w = CZ - (z + 0.5) / K;
      const h = 2.6 * Math.max(0, 1 - (w - 1.2) / 7.8) ** 0.9 + 0.35;
      const uy = (y + 0.5) / K - (HY0 - (w - 1.2) * 0.3);
      if (Math.abs(uy) > h) continue;
      const c = w > 7.4 ? IRON[3] : Math.abs(uy) > h - 0.6 ? IRON[1] : ironC(cx0, y, z, 1.3);
      for (let k = -1; k < 1; k++) M.set(cx0 + k, y, z, c);
    }
  slab(M, CX, HY0, CZ, 1.6, 4.8, 1.8, (x, y, z, dx, dy) => (Math.abs(dy) > 0.78 ? BRASS[2] : IRON[1]), 4);
  return M;
}

/* ------------------------------ warlock ------------------------------ */

/** A violet robe open in a deep V, a bone and fang necklace with a skull at its point, and beast skulls on the shoulders. */
function paintLockTorso() {
  const T = bareTorso(newModel(64, 48, 40));
  wrap(T, ty(3.6), ty(22.4), 1.6, (x, y, z, pass) => {
    const ux = (x + 0.5) / K - TX;
    const uy = (y + 0.5) / K - TY;
    if (z > (TZ + 2) * K && uy > 12.4) {
      const e = Math.abs(ux) - (uy - 12.4) * 0.62;
      if (e < 0) return null;
      if (e < 1.1) return BRASS[pass ? 2 : 1];
    }
    const fold = Math.sin(ux * 1.25 + ((z + 0.5) / K) * 0.9) * 0.45;
    return robeC(x, y, z, 1.5 + ((uy - 3.6) / 18.8) * 1.3 + fold);
  });
  const beads = curve([TX - 6.6, ty(21.6), 0], [TX, ty(12.6), 0], [TX + 6.6, ty(21.6), 0], 16);
  beads.forEach(([bx, by], i) => {
    if (i === 0 || i === beads.length - 1) return;
    const fz = frontZ(T, Math.round(bx * K), Math.round(by * K));
    if (fz < 0) return;
    const bz = (fz + 1.1) / K;
    if (i % 2) blob(T, bx, by, bz, 0.7, 0.7, 0.65, i % 4 === 1 ? IRON[0] : RED[1]);
    else tube(T, [[bx, by + 0.5, bz], [bx, by - 1, bz + 0.3]], 0.62, 0.3, (t) => IVORY[t < 0.5 ? 2 : 3]);
  });
  const pfz = frontZ(T, Math.round(TX * K), Math.round(ty(11.4) * K));
  const pz = (pfz + 1.4) / K;
  blob(T, TX, ty(11.4), pz, 1.6, 1.7, 1.2, (x, y, z, dx, dy) => tone(IVORY, 1.8 + dy, x, y, z, 59, 1));
  for (const e of [-1, 1]) blob(T, TX + e * 0.7, ty(11.8), pz + 0.9, 0.45, 0.5, 0.45, MOUTH);
  // A beast's skull on a fur pad on each shoulder, fel light in its sockets and its horns curling back.
  for (const s of [-1, 1]) {
    const shx = TX + s * 13.2;
    const sy = ty(24.2);
    const sz = TZ + 0.6;
    slab(T, shx, sy - 1.6, sz - 0.6, 6.4, 2.1, 7.4, (x, y, z) => furC(x, y, z, 1.4), 3);
    slab(T, shx, sy + 0.8, sz, 4.6, 3.2, 5.6, (x, y, z, dx, dy, dz) => tone(IVORY, 1.6 + dy * 0.9 + dz * 0.3, x, y, z, 57, 1.2), 2.4);
    slab(T, shx, sy, sz + 5.2, 2.6, 2, 2.6, (x, y, z, dx, dy) => tone(IVORY, 1.2 + dy, x, y, z, 58, 1.2), 2.6);
    for (const e of [-1, 1]) {
      blob(T, shx + e * 2.1, sy + 1.6, sz + 4.5, 1, 0.9, 1, MOUTH);
      put(T, Math.round((shx + e * 2.1) * K), Math.round((sy + 1.6) * K), Math.round((sz + 5.2) * K), lit(FEL[2]));
    }
    tube(T, curve([shx + s * 3.6, sy + 2.2, sz + 1.4], [shx + s * 8.4, sy + 4.4, sz - 0.6], [shx + s * 7.2, sy + 7.6, sz - 4.6], 9), 1.35, 0.3,
      (t) => HORN[Math.min(4, 1 + Math.floor(t * 4))]);
  }
  return T;
}

/** The face in fel-lit eyes and skull paint, under a deep hood whose peak drags back into a point. */
function paintLockHead() {
  const H = paintHead({ ears: false, hair: false, paint: false, hoop: false, fel: true });
  const hy = (y) => y + HY;
  const GLOWING = 1 << 25;
  // Soot round the eyes, and white bars down the jaw like the teeth of a skull.
  for (let y = vx(hy(8)); y < vx(hy(12.6)); y++)
    for (let x = 0; x < H.sx; x++) {
      const ox = Math.abs((x + 0.5) / K - HX);
      const uy = (y + 0.5) / K - HY;
      if (ox < 0.6 || ox > 5.4) continue;
      const fz = frontZ(H, x, y);
      if (fz < 0) continue;
      const v = H.get(x, y, fz);
      if (v & GLOWING || (v & 0xffffff) === MOUTH || (ox > 1 && ox < 4.2 && uy > 9 && uy < 11.6)) continue;
      H.set(x, y, fz, hash3(x >> 1, y >> 1, 0, 91) < 0.3 ? 0x1c1a1c : 0x0f0e10);
    }
  for (let y = vx(hy(1.2)); y < vx(hy(4.6)); y++)
    for (let x = 0; x < H.sx; x++) {
      const ox = (x + 0.5) / K - HX;
      if (Math.abs(ox) > 4.8 || Math.floor(Math.abs(ox) / 1.1) % 2) continue;
      const fz = frontZ(H, x, y);
      if (fz >= 0) H.set(x, y, fz, IVORY[3]);
    }
  const hc = [HX, hy(12.4), HZ - 1.8];
  for (let z = 0; z < H.sz; z++)
    for (let y = 0; y < H.sy; y++)
      for (let x = 0; x < H.sx; x++) {
        const ox = (x + 0.5) / K - hc[0];
        const oy = (y + 0.5) / K - hc[1];
        const oz = (z + 0.5) / K - hc[2];
        if (oy < -11.6) continue;
        const flare = oy < 0 ? -oy * 0.06 : 0;
        const rx = 8.6 + flare;
        const rz = 9 + flare;
        if ((ox / rx) ** 2 + (oz / rz) ** 2 + (oy > 0 ? (oy / 9) ** 2 : 0) > 1) continue;
        if ((ox / (rx - 1.5)) ** 2 + (oz / (rz - 1.5)) ** 2 + (oy > 0 ? (oy / 7.5) ** 2 : 0) < 1) continue;
        if (oz > 2.2 && oy < 3.6) continue;
        H.set(x, y, z, oz > 0.6 && oy < 5.2 ? BRASS[oy > 4.4 ? 2 : 1] : robeC(x, y, z, 1.3 + oy * 0.05));
      }
  tube(H, curve([HX, hy(19.6), HZ - 6], [HX, hy(23.4), HZ - 9.6], [HX, hy(22), HZ - 14.2], 9), 2.6, 0.5, (t, x, y, z) => robeC(x, y, z, 1.6 - t * 0.6));
  return H;
}

/** Loose sleeves with flared, gold-edged cuffs, and a bracelet of finger bones on the bare wrist. */
function paintLockArm(side) {
  const A = bareArm(newModel(32, 41, 32), side);
  const { x: CX, z: CZ } = ARM;
  wrap(A, 8.6, 30.6, 1.6, (x, y, z) => robeC(x, y, z, 1.4 + (((y + 0.5) / K - 8.6) / 22) * 1.2));
  slab(A, CX, 9.4, CZ, 6.6, 1.9, 6.4, (x, y, z, dx, dy) => (A.has(x, y, z) ? null : dy < -0.4 ? BRASS[1] : robeC(x, y, z, 1)), 3);
  wrap(A, 6, 7.2, 0.8, (x, y, z) => (Math.floor((x + z) / vx(1.2)) % 2 ? IVORY[2] : IVORY[0]));
  return A;
}

/** Shins bound in strips of cloth and leather, a hide sandal over the instep. */
function paintLockLeg(side, seed) {
  const L = bareLeg(newModel(32, 36, 42));
  const { x: CX, z: CZ } = LEG;
  // Dark breeches under the robe, down to the wraps.
  for (let y = Math.round(11.4 * K); y < L.sy; y++) for (let z = 0; z < L.sz; z++) for (let x = 0; x < L.sx; x++) if (L.has(x, y, z)) L.set(x, y, z, robeC(x, y, z, 0.8));
  wrap(L, 3, 11.4, 0.9, (x, y, z) => {
    if (z > (CZ + 6.4) * K) return null;
    const band = Math.floor(((y + 0.5) / K + ((x + 0.5) / K) * 0.45) / 1.3) % 2;
    return band ? robeC(x, y, z, 1.2) : leatherC(x, y, z, 1.2);
  });
  const G = like(L);
  slab(G, CX, 4.2, CZ + 3.2, 5.5, 1.3, 4.9, (x, y, z) => (L.has(x, y, z) ? null : hideC(x, y, z, 1)), 3);
  drape(L, G, [0.6, 1.4], seed + 2);
  return L;
}

const RKY = 30;
const RKZ = 22;
/** A fel rune, drawn in cells 1.1 units square, that glows on the robe's front panel. */
const RUNE = ['..#.#..', '.#####.', '#..#..#', '..###..', '.#.#.#.', '#..#..#', '...#...', '..#.#..', '.#...#.'];

/** The robe from the waist to above the ankle, ragged at the hem with a gold band above it, a panel bearing a fel rune down the front and a red sash. */
function paintRobe() {
  const M = newModel(48, 36, 44);
  const RX = 11.1;
  const RZ = 7.9;
  for (let z = 0; z < M.sz; z++)
    for (let x = 0; x < M.sx; x++) {
      const ox = (x + 0.5) / K - KX;
      const oz = (z + 0.5) / K - RKZ;
      const a = Math.atan2(ox / RX, oz / RZ);
      const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 22);
      const hem = 22.5 + hash3(seg, 7, 0, 91) * 2.6;
      const fold = Math.sin(a * 7 + hash3(seg, 1, 0, 92) * 0.8);
      for (let y = 0; y < M.sy; y++) {
        const hang = RKY - (y + 0.5) / K;
        if (hang < -1.8 || hang > hem) continue;
        const rx = RX + Math.max(0, hang) * 0.2;
        const rz = RZ + Math.max(0, hang) * 0.17;
        if (Math.abs(ox / rx) ** 4 + Math.abs(oz / rz) ** 4 > 1) continue;
        M.set(x, y, z, hang > hem - 1.1 ? ROBE[0] : hang > hem - 3.2 && hang < hem - 2.2 ? BRASS[1] : robeC(x, y, z, 2 + fold * 0.7 - hang * 0.03));
      }
    }
  for (let y = 0; y < M.sy; y++) {
    const hang = RKY - (y + 0.5) / K;
    if (hang < 0.4 || hang > 20) continue;
    for (let x = 0; x < M.sx; x++) {
      const ox = (x + 0.5) / K - KX;
      if (Math.abs(ox) > 4.4) continue;
      const fz = frontZ(M, x, y);
      if (fz < 0) continue;
      const row = Math.floor((hang - 5.6) / 1.1);
      const col = Math.floor((ox + 3.85) / 1.1);
      const rune = RUNE[row]?.[col] === '#';
      put(M, x, y, fz + 1, Math.abs(ox) > 3.6 || hang > 19.2 ? BRASS[1] : rune ? lit(FEL[2]) : RED[hash3(x >> 1, y >> 2, 0, 93) < 0.3 ? 0 : 1]);
    }
  }
  wrap(M, RKY - 0.6, RKY + 1.6, 0.9, (x, y, z) => RED[(y + 0.5) / K < RKY - 0.1 ? 0 : 2]);
  const sfz = frontZ(M, Math.round((KX - 6) * K), Math.round((RKY + 0.5) * K));
  const sz = (sfz + 1) / K;
  slab(M, KX - 6, RKY + 0.5, sz, 1.8, 1.6, 1.2, () => RED[2], 3);
  for (const off of [-0.8, 0.8]) tube(M, [[KX - 6 + off, RKY - 0.8, sz], [KX - 6.4 + off * 1.8, RKY - 8.5, sz + 1.2]], 0.7, 0.55, (t) => RED[t > 0.85 ? 0 : 1]);
  const kfz = frontZ(M, Math.round((KX + 6) * K), Math.round((RKY - 2.6) * K));
  const kz = (kfz + 1.2) / K;
  slab(M, KX + 6, RKY - 2.2, kz, 2.2, 2.4, 1.6, (x, y, z, dx, dy) => (dy > 0.45 ? LEATHER[0] : leatherC(x, y, z, 1.8)), 4);
  blob(M, KX + 3.2, RKY - 4.4, kz + 0.4, 1.4, 1.5, 1.1, (x, y, z, dx, dy) => tone(IVORY, 1.8 + dy, x, y, z, 94, 1));
  for (const e of [-1, 1]) blob(M, KX + 3.2 + e * 0.6, RKY - 4.1, kz + 1.3, 0.4, 0.45, 0.4, MOUTH);
  return M;
}

const STAFF = { x: 10, y: 24, z: 10 };

/** A gnarled staff of black wood capped with a ram's skull, fel fire between its horns and bone charms on cords. */
function paintStaff() {
  const M = newModel(20, 70, 20);
  const { x: CX, y: OY, z: CZ } = STAFF;
  const pts = [];
  for (let i = 0; i <= 12; i++) pts.push([CX + Math.sin(i * 1.7) * 0.5, 1 + i * 4.5, CZ + Math.cos(i * 1.3) * 0.45]);
  tube(M, pts, 1, 0.85, (t, x, y, z) => {
    const uy = (y + 0.5) / K;
    if (Math.abs(uy - OY) < 3.6) return LEATHER[Math.floor((y + (x >> 1)) / vx(0.6)) % 3 === 0 ? 3 : 1];
    if (uy > 50.2 && uy < 52.4) return BRASS[2];
    return woodC(x, y, z, 0.9 + (hash3(x >> 1, y >> 2, z >> 1, 66) - 0.5) * 1.2);
  });
  for (const [y, s] of [[12, 1], [33, -1], [43, 1]]) blob(M, CX + s * 0.9, y, CZ, 1.1, 1.4, 1.1, (x, yy, z) => woodC(x, yy, z, 0.6), 3, 0.2);
  tube(M, [[CX, 0.2, CZ], [CX, 3, CZ]], 1.15, 1.15, (t) => IRON[t < 0.3 ? 1 : 2]);
  const sy = 56.5;
  blob(M, CX, sy, CZ, 2.6, 2.4, 2.9, (x, y, z, dx, dy) => tone(IVORY, 1.6 + dy * 0.9, x, y, z, 67, 1.1), 5, 0.1);
  blob(M, CX, sy - 1.2, CZ + 2.6, 1.7, 1.5, 2, (x, y, z, dx, dy) => tone(IVORY, 1.1 + dy * 0.8, x, y, z, 68, 1.1), 6, 0.1);
  for (const e of [-1, 1]) {
    const ex = Math.round((CX + e * 1.2) * K);
    const ey = Math.round((sy + 0.4) * K);
    const fz = frontZ(M, ex, ey);
    if (fz >= 0) put(M, ex, ey, fz, lit(FEL[2]));
  }
  for (const s of [-1, 1])
    tube(M, curve([CX + s * 2.2, sy + 1.4, CZ - 0.6], [CX + s * 6.4, sy + 4.2, CZ - 1.6], [CX + s * 4.6, sy + 8.4, CZ + 1.4], 10), 1.25, 0.32,
      (t) => HORN[Math.min(4, 1 + Math.floor(t * 4))]);
  for (let y = vx(sy + 2.2); y < (sy + 11.5) * K; y++) {
    const uy = (y + 0.5) / K - (sy + 2.2);
    const r = 2.4 * Math.max(0, 1 - uy / 9.3) ** 0.7;
    const wob = Math.sin(uy * 1.3) * 0.5;
    for (let z = 0; z < M.sz; z++)
      for (let x = 0; x < M.sx; x++) {
        const d = Math.hypot((x + 0.5) / K - CX - wob, (z + 0.5) / K - CZ);
        if (d > r + (hash3(x >> 1, y, z >> 1, 69) - 0.5) * 0.8) continue;
        put(M, x, y, z, lit(FEL[d < r * 0.4 ? 3 : uy > 6 ? 1 : 2]));
      }
  }
  for (const [ox, oz, n] of [[-1.8, -0.6, 3], [1.6, 0.8, 4], [0.2, -1.8, 2]]) {
    tube(M, [[CX + ox, 52, CZ + oz], [CX + ox * 1.2, 52 - n * 1.6, CZ + oz * 1.2]], 0.3, 0.3, LEATHER[1]);
    for (let i = 1; i <= n; i++) blob(M, CX + ox * (1 + i * 0.05), 52 - i * 1.6, CZ + oz, 0.55, 0.65, 0.55, i === n ? IVORY[3] : IVORY[1]);
  }
  return M;
}

/** The fel fire the warlock gathers in its free hand before it throws a bolt (shown only while it casts). */
function paintOrb(palette = FEL) {
  const M = newModel(8, 8, 8);
  blob(M, 4, 4, 4, 2.2, 2.2, 2.2, (x, y, z, dx, dy, dz) => lit(palette[dx * dx + dy * dy + dz * dz < 0.3 ? 3 : 2]), 70, 0.35);
  return M;
}

/* --------------------------------- rig -------------------------------- */
/**
 * The guard of everyone who fights with a one-handed blade: upper arm, elbow, and the wrist that lays the blade across
 * the fist, so it points up and forward and never runs on from the forearm to the floor. `cut` is the wrist as a
 * stroke lands: laid out toward the target, edge down.
 */
export const BLADE_GUARD = { arm: -0.3, elbow: -0.95, wrist: -1.05, cut: -0.6 };

/**
 * How each weapon sits in the right fist. `turn` sets the weapon in the fist once; `wrist` is the fist's own bend
 * at rest (the warrior's is animated through the chop, see ORC_WRIST in monsters.js).
 * - The scout's cleaver stands out of the thumb side of the fist, across the forearm, in a raised guard before him;
 *   its edge looks forward and down, so the hack lands edge first, not flat.
 * - The warrior's axe stands head up out of the top of the fist, its bit to the front; the haft runs across the
 *   fist, so at rest it is held upright before him, goes back over his shoulder in the windup and comes down bit first.
 * - The warlock's staff stands upright out of the fist, the skull looking forward.
 */
export const GRIP = {
  scout: { turn: [0, Math.PI / 2, 0], wrist: BLADE_GUARD.wrist },
  warrior: { turn: [0, 0, Math.PI], wrist: 1.5 },
  warlock: { turn: [0, 0, 0], wrist: 1.07 },
};

/** What each orc is painted from: its skin, its parts, and what its right fist holds. */
const KINDS = {
  scout: { skin: SKIN, face: true, torso: paintTorso, head: () => paintHead(), skirt: [paintSkirt, KY, KZ], arm: paintArm, leg: paintLeg, hand: ['scoutHand', paintBlade, BLADE, GRIP.scout] },
  warrior: { skin: SKIN_WAR, face: true, torso: paintWarTorso, head: paintWarHead, skirt: [paintWarSkirt, KY, KZ], arm: paintWarArm, leg: paintWarLeg, hand: ['orcHand', paintAxe, AXE, GRIP.warrior] },
  warlock: { skin: SKIN_LOCK, face: true, torso: paintLockTorso, head: paintLockHead, skirt: [paintRobe, RKY, RKZ], arm: paintLockArm, leg: paintLockLeg, hand: ['orcHand', paintStaff, STAFF, GRIP.warlock], orb: true },
};
const TEMPLATES = {};

/** Everything is carved and meshed once per kind; each orc is a clone that shares the geometry and owns its material. */
function template(kind = 'scout') {
  if (TEMPLATES[kind]) return TEMPLATES[kind];
  const o = KINDS[kind];
  SKIN_NOW = o.skin;
  try {
    TEMPLATES[kind] = assemble(o);
  } finally {
    SKIN_NOW = SKIN;
  }
  return TEMPLATES[kind];
}

function assemble(o) {
  const mat = toonMaterial({ vertexColors: true });
  const root = new THREE.Group();

  const hip = new THREE.Group();
  hip.position.y = 28 * U;
  root.add(hip);
  const upper = new THREE.Group();
  upper.name = 'body';
  hip.add(upper);
  upper.add(mesh(o.torso(), TX, TY, TZ, mat));

  const headG = new THREE.Group();
  headG.name = 'head';
  headG.position.set(0, 23.4 * U, 1.6 * U);
  const headM = o.head();
  // The orcs' own mouths and ears move.
  for (const [name, piece, [x, y, z]] of o.face ? openFace(headM) : []) {
    if (!piece.data.some((v) => v)) continue;
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x * U, y * U, z * U);
    g.add(mesh(piece, HX + x, HY + y, HZ + z, mat));
    headG.add(g);
  }
  headG.add(mesh(headM, HX, o.headPivot ?? HY, HZ, mat));
  upper.add(headG);

  const cloth = new THREE.Group();
  cloth.name = 'cloth';
  cloth.position.y = 5 * U;
  const [paintCloth, cy, cz] = o.skirt;
  cloth.add(mesh(paintCloth(), KX, cy, cz, mat));
  hip.add(cloth);

  for (const [side, seed, tag] of [[-1, 301, 'L'], [1, 302, 'R']]) {
    const pieces = splitLimb(o.arm(side, seed), ARM.x, ARM.y, ARM.z, mat, ARM.elbow);
    const shoulder = new THREE.Group();
    shoulder.name = 'arm' + tag;
    shoulder.position.set(side * 14.2 * U, 22.4 * U, 0.4 * U);
    const elbow = new THREE.Group();
    elbow.name = 'elbow' + tag;
    elbow.position.y = -(ARM.y - ARM.elbow) * U;
    elbow.add(pieces.lower);
    shoulder.add(pieces.upper, elbow);
    upper.add(shoulder);
    if (o.equip) {
      o.equip(upper, elbow, side, mat);
    } else if (side > 0) {
      // The scout's blade hangs from the right fist; the warrior's axe and the warlock's staff stand up out of it.
      const [name, paintHeld, at, grip] = o.hand;
      const hand = new THREE.Group();
      hand.name = name;
      hand.position.set(0, -(ARM.elbow - 3) * U, 0.3 * U);
      hand.rotation.x = grip.wrist;
      const held = new THREE.Group();
      held.name = 'held';
      held.rotation.set(...grip.turn);
      held.add(mesh(paintHeld(), at.x, at.y, at.z, mat));
      hand.add(held);
      elbow.add(hand);
    } else if (o.orb) {
      // The fel fire a warlock gathers in its left hand, hidden until it casts.
      const orb = new THREE.Group();
      orb.name = 'castOrb';
      orb.position.set(0, -(ARM.elbow - 2) * U, 4.4 * U);
      orb.add(mesh(paintOrb(o.orbPalette), 4, 4, 4, mat));
      orb.scale.setScalar(0.001);
      orb.visible = false;
      elbow.add(orb);
    }
  }

  for (const [side, seed, tag] of [[-1, 401, 'L'], [1, 402, 'R']]) {
    const pieces = splitLimb(o.leg(side, seed), LEG.x, LEG.y, LEG.z, mat, LEG.knee);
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

  root.traverse((n) => {
    if (n.isMesh) {
      n.frustumCulled = true;
      n.userData.sharedGeo = true;
    }
  });
  return { root, mat };
}

function rigged(kind, src = template(kind)) {
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const root = src.root.clone(true);
  const named = {};
  root.traverse((o) => {
    if (o.isMesh && o.material === src.mat) o.material = mat;
    if (o.name) named[o.name] = o;
  });
  // Standing still (the codex, the landing page, a monster at rest), the warrior holds his axe out before him and
  // the warlock his staff upright; the scout keeps his blade up in guard. The walk eases out of this pose.
  for (const [part, axis, v] of REST[kind] || []) named[part].rotation[axis] = v;
  return {
    root,
    mat,
    kind,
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
      hand: named.scoutHand || named.orcHand,
      // The one-handed blades (the scouts' one, the rogue's two), turned at the wrist as they are swung.
      blades: [named.elbowR, named.elbowL].map((e) => e.getObjectByName('scoutHand') || e.getObjectByName('dagger')).filter(Boolean),
      orb: named.castOrb || null,
      chin: named.chin || null,
      ears: [named.earL, named.earR].filter(Boolean),
      ...(named.gun ? { gun: named.gun, muzzle: named.muzzle } : {}),
    },
  };
}

/** The rest pose of each orc's arms: [part, axis, angle]. */
const REST = {
  scout: [['armR', 'x', BLADE_GUARD.arm], ['armR', 'z', -0.1], ['elbowR', 'x', BLADE_GUARD.elbow], ['elbowL', 'x', -0.28], ['armL', 'z', 0.1]],
  warrior: [['armR', 'x', -0.4], ['armR', 'z', -0.08], ['elbowR', 'x', -1], ['elbowL', 'x', -0.28], ['armL', 'z', 0.1]],
  warlock: [['armR', 'x', -0.12], ['armR', 'z', -0.06], ['elbowR', 'x', -0.95], ['elbowL', 'x', -0.5], ['armL', 'z', 0.1]],
};

/** Rigged orc scout. The right fist holds a notched blade, point up in guard. */
export function buildOrcScout() {
  return rigged('scout');
}

/** Rigged orc warrior, in iron plate and a horned helm. The right fist holds a great axe by the end of its haft. */
export function buildOrcWarrior() {
  return rigged('warrior');
}

/** Rigged orc warlock, robed and hooded. The right fist holds a skull staff upright; the left gathers fel fire. */
export function buildOrcWarlock() {
  return rigged('warlock');
}

// Other camp enemies share the warband's voxel density, equipment painters,
// joint splits, ambient occlusion and per-instance damage material.
export const warband = {
  U, kit, slab, mesh, tone, IRON, BRASS, RED, FUR, LEATHER, WOOD,
  light: KINDS.scout, heavy: KINDS.warrior, caster: KINDS.warlock, FEL,
  create(painters) {
    let source;
    return () => {
      if (!source) {
        SKIN_NOW = painters.skin;
        try {
          source = assemble(painters);
        } finally {
          SKIN_NOW = SKIN;
        }
      }
      return rigged(painters.kind, source);
    };
  },
};
