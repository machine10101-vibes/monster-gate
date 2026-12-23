import * as THREE from 'three';
import { hash3, jitter, shade } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { sculptKit, lit } from './sculptKit.js';
import { meshGear } from './humanoid.js';
import { buildWeaponVoxels } from './weaponModels.js';

/**
 * The yetis of the peak, sculpted to the frost-giant reference: a hulking ape
 * of layered, icicle-tipped fur, a roaring face with burning blue eyes and
 * tusks, crossed leather straps, a fur belt over a ragged hide loincloth, and
 * claws of pale ice.
 *
 * The Ravenous Snow Yeti is the wild one: thin worn straps knotted on a bone
 * toggle, a short torn loincloth, a shaggy crest and only a few shards of ice
 * breaking through the coat. The King is the same beast grown old in the ice:
 * studded bandolier with a rune-lit buckle, glacier shards down his shoulders,
 * spine and limbs, a crown of ice and his frozen battle axe in his right fist.
 *
 * Both are painted in the yeti rig's units (0.04) on one skeleton, so yetiAI.js
 * poses them alike; only the detail differs.
 */
const U = 0.04;
/** Voxels per rig unit. The King stands 3.2 tall to the Snow Yeti's 2, so he is drawn on the finer grid. */
const DENSITY = { king: 1.35, snow: 1.15 };

// The painters below sculpt whichever yeti `sculpting()` last chose.
let KING = true;
let kit;
let K;
let put;
let newModel;
let blob;
let tube;
let curve;
let spike;
function sculpting(king) {
  KING = king;
  kit = sculptKit(king ? DENSITY.king : DENSITY.snow, U);
  ({ K, put, newModel, blob, tube, curve, spike } = kit);
}

const P = {
  white: 0xf4f9ff,
  hi: 0xd8e7f4,
  fur: 0xb6cee2,
  lo: 0x8aaac8,
  deep: 0x5f83a8,
  ice: 0xa4d8f8,
  iceHi: 0xe2f6ff,
  iceDeep: 0x4c8cc6,
  skin: 0x7389a8,
  skinLo: 0x44597a,
  skinDark: 0x2a3852,
  mouth: 0x141c34,
  tongue: 0x46558a,
  fang: 0xf6f0de,
  fangLo: 0xcfc4a4,
  leather: 0x4b3a2e,
  leatherLo: 0x2c2019,
  leatherHi: 0x6c5441,
  hide: 0x5e4a3a,
  eye: 0x4cc4ff,
  eyeHi: 0xeafcff,
};

const J = (c, x, y, z, s = 0, a = 0.035) => jitter(c, a, hash3(x, y, z, s));

/** The undercoat: soft patches of pale blue-white, a little ice showing through. */
const furC = (x, y, z, tone = 1) => {
  const n = hash3(x >> 2, y >> 2, z >> 2, 21);
  let c = n > 0.8 ? P.white : n > 0.5 ? P.hi : n > 0.2 ? P.fur : P.lo;
  if (hash3(x >> 1, y >> 1, z >> 1, 5) < 0.06) c = P.ice;
  return J(tone === 1 ? c : shade(c, tone), x, y, z, 22);
};
const skinC = (x, y, z, tone = 1) => J(shade(hash3(x >> 1, y >> 1, z >> 1, 31) < 0.5 ? P.skin : P.skinLo, tone), x, y, z, 32, 0.03);

/** One fur tuft: shadowed at the root, white at the tip. `v` shifts how pale the whole tuft runs. */
const tuftC = (v) => (t, x, y, z) => {
  const k = t + (v - 0.5) * 0.34;
  return J(k < 0.1 ? P.lo : k < 0.38 ? P.fur : k < 0.72 ? P.hi : P.white, x, y, z, 23);
};
const iceC = (t, x, y, z) => J(t < 0.22 ? P.iceDeep : t < 0.55 ? P.ice : t < 0.86 ? P.iceHi : 0xffffff, x, y, z, 24, 0.025);
const clawC = (t, x, y, z) => J(t < 0.18 ? P.deep : t < 0.45 ? P.ice : t < 0.8 ? P.iceHi : 0xffffff, x, y, z, 25, 0.025);
const fangC = (t, x, y, z) => J(t < 0.3 ? P.fangLo : P.fang, x, y, z, 26, 0.02);
const leatherC = (x, y, z, k = 0) => J(k === 2 ? P.leatherLo : k === 1 ? P.leatherHi : hash3(x >> 1, y >> 1, z >> 1, 41) < 0.5 ? P.leather : shade(P.leather, 0.86), x, y, z, 42, 0.05);

/** Tufts hang down and out, like wet fur frozen into points. */
const hang = (d) => [d[0] * 0.62, d[1] * 0.2 - 0.9, d[2] * 0.62];
/** Tufts bristle up and back: the mane, the shoulders, the crest of the skull. */
const bristle = (d) => [d[0] * 0.7, d[1] * 0.35 + 0.8, d[2] * 0.7 - 0.35];

/**
 * Cover an ellipsoid in tufts. Points are spread evenly over the surface; each
 * grows from just under it along `dir`, a tenth or so of them as icicles.
 */
function coat(M, c, r, seed, o = {}) {
  const { len = [3, 6], rad = [1.5, 2.3], dir = hang, keep = null, ice = 0.07 } = o;
  // Fewer, thicker tufts read as fur; many thin ones read as noise.
  const n = Math.round((o.n ?? 80) * 0.48);
  for (let i = 0; i < n; i++) {
    const dy = 1 - (2 * (i + 0.5)) / n;
    const rr = Math.sqrt(1 - dy * dy);
    const a = i * 2.39996 + seed;
    const d = [Math.cos(a) * rr, dy, Math.sin(a) * rr];
    const p = [c[0] + d[0] * r[0] * 0.86, c[1] + d[1] * r[1] * 0.86, c[2] + d[2] * r[2] * 0.86];
    if (keep && !keep(d, p)) continue;
    const h1 = hash3(i, seed, 1, 700);
    const h2 = hash3(i, seed, 2, 701);
    const v = dir(d, p);
    const l = (len[0] + (len[1] - len[0]) * h1) / (Math.hypot(v[0], v[1], v[2]) || 1);
    const r0 = Math.max(1.5, rad[0] + (rad[1] - rad[0]) * h2);
    tube(M, [p, [p[0] + v[0] * l, p[1] + v[1] * l, p[2] + v[2] * l]], r0, 0.5, hash3(i, seed, 3, 702) < ice ? iceC : tuftC(h2), 1.2);
  }
}

const furBlob = (M, cx, cy, cz, rx, ry, rz, seed, tone = 1) => blob(M, cx, cy, cz, rx, ry, rz, (x, y, z, dx, dy) => furC(x, y, z, tone * (1 + dy * 0.07)), seed, 0.1);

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
  return [Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy)), t];
}

/* ------------------------------- torso ------------------------------- */
const TX = 36;
const TY = 8;
const TZ = 26;

function paintTorso() {
  const T = newModel(72, 64, 54);
  const ty = (y) => y + TY;
  furBlob(T, TX, ty(1), TZ, 12.5, 7, 9.5, 201, 0.92);
  furBlob(T, TX, ty(10), TZ + 0.6, 15.4, 8.5, 11.4, 202, 0.96);
  furBlob(T, TX, ty(21), TZ + 1, 19.5, 10.5, 13.5, 203, 1);
  for (const s of [-1, 1]) furBlob(T, TX + s * 9, ty(23.5), TZ + 7, 9, 6.2, 6.2, 204, 1.06);
  furBlob(T, TX, ty(31), TZ - 1.2, 22, 6.4, 11, 205, 1);
  furBlob(T, TX, ty(29), TZ - 6.5, 14, 8, 7.5, 206, 0.96);
  furBlob(T, TX, ty(36), TZ + 1, 6.6, 3.8, 6.2, 207, 0.95);

  // The crossed bandolier: two leather straps hugging the chest and the back. The King's are broad and
  // studded down the middle; the wild yeti's are thin and worn.
  const W = KING ? 2.1 : 1.5;
  const A = [[TX - 15, ty(33)], [TX + 12, ty(3)]];
  const B = [[TX + 15, ty(33)], [TX - 12, ty(3)]];
  for (let y = Math.floor(ty(1) * K); y < ty(35) * K; y++)
    for (let x = 0; x < T.sx; x++) {
      let best = 9;
      let along = 0;
      for (const seg of [A, B]) {
        const [d, t] = segDist((x + 0.5) / K, (y + 0.5) / K, seg[0], seg[1]);
        if (d < best) {
          best = d;
          along = t;
        }
      }
      if (best > W) continue;
      const edge = best > W - 0.6;
      const stud = KING && best < 0.5 && Math.floor(along * 22) % 2 === 0;
      const fz = frontZ(T, x, y);
      if (fz >= 0) {
        put(T, x, y, fz + 1, leatherC(x, y, fz + 1, edge ? 2 : 0));
        put(T, x, y, fz + 2, leatherC(x, y, fz + 2, stud ? 2 : edge ? 0 : 1));
      }
      const bz = backZ(T, x, y);
      if (bz >= 0) {
        put(T, x, y, bz - 1, leatherC(x, y, bz - 1, edge ? 2 : 0));
        put(T, x, y, bz - 2, leatherC(x, y, bz - 2, edge ? 0 : 1));
      }
    }
  const by = Math.floor(ty(14.4) * K);
  const bx = Math.floor(TX * K);
  const bz = frontZ(T, bx, by) + 1;
  if (KING) {
    // A raised frostheart in a bronze-edged socket at the crossing.
    for (let dy = -10; dy <= 10; dy++) for (let dx = -8; dx <= 8; dx++) {
      const d = Math.abs(dx) + Math.abs(dy) * 0.78;
      if (d > 8) continue;
      const c = d > 6.5 ? 0xe5b06b : d > 4.5 ? 0x142b50 : d > 3 ? 0x127594 : lit(dx > 0 ? 0x45e6ff : P.eyeHi);
      for (let z = bz - 5; z <= bz + 2 + (8 - d) * 0.55; z++) put(T, bx + dx, by + dy, z, c);
    }
  } else {
    // Knotted over a toggle of old bone.
    tube(T, [[TX - 3.4, ty(15.4), bz / K + 1.2], [TX + 3.4, ty(13.4), bz / K + 1.2]], 1.15, 1.15, (t, x, y, z) => fangC(Math.abs(t - 0.5) > 0.36 ? 0 : 1, x, y, z));
    for (const s of [-1, 1]) blob(T, TX + s * 0.2, ty(14.4), bz / K + 1.3, 1.5, 2.1, 1, (x, y, z) => leatherC(x, y, z, 2), 44, 0);
  }

  // The coat. The chest and belly keep a short pelt so the straps show; the flanks, back and shoulders shag out.
  const onStrap = (p) => p[2] > TZ + 2 && Math.min(segDist(p[0], p[1], A[0], A[1])[0], segDist(p[0], p[1], B[0], B[1])[0]) < W + 1.5;
  const sides = (d, p) => !(d[2] > 0.5 && Math.abs(d[0]) < 0.62) && !(d[2] < -0.75 && onStrapBack(p));
  const onStrapBack = (p) => Math.min(segDist(p[0], p[1], A[0], A[1])[0], segDist(p[0], p[1], B[0], B[1])[0]) < W + 0.5;
  const front = (d, p) => d[2] > 0.5 && Math.abs(d[0]) < 0.62 && !onStrap(p);
  coat(T, [TX, ty(10), TZ + 0.6], [15.4, 8.5, 11.4], 211, { n: 110, len: [3.5, 6.5], keep: sides });
  coat(T, [TX, ty(21), TZ + 1], [19.5, 10.5, 13.5], 212, { n: 150, len: [4, 7.5], rad: [1.7, 2.5], keep: sides });
  coat(T, [TX, ty(10), TZ + 0.6], [15.4, 8.5, 11.4], 213, { n: 110, len: [1.8, 3.2], keep: front, ice: 0.2 });
  coat(T, [TX, ty(21), TZ + 1], [19.5, 10.5, 13.5], 214, { n: 150, len: [1.8, 3.4], keep: front, ice: 0.2 });
  coat(T, [TX, ty(1), TZ], [12.5, 7, 9.5], 215, { n: 60, len: [3, 5], keep: (d) => d[1] > -0.3 });
  // Mantle: the shoulders and the hump of the back bristle upward.
  coat(T, [TX, ty(31), TZ - 1.2], [22, 6.4, 11], 216, { n: 120, len: [4, 8], rad: [1.7, 2.5], dir: bristle, keep: (d, p) => d[1] > -0.1 && !(d[2] > 0.6 && Math.abs(d[0]) < 0.3) && !(d[2] < -0.2 && onStrapBack(p)), ice: 0.2 });
  coat(T, [TX, ty(31), TZ - 1.2], [22, 6.4, 11], 217, { n: 70, len: [3, 6], keep: (d) => d[1] <= -0.1 && Math.abs(d[0]) > 0.45 });
  coat(T, [TX, ty(29), TZ - 6.5], [14, 8, 7.5], 218, { n: 70, len: [4, 7.5], rad: [1.7, 2.5], dir: bristle, keep: (d, p) => d[2] < 0.1 && !onStrapBack(p), ice: 0.22 });
  coat(T, [TX, ty(36), TZ + 1], [6.6, 3.8, 6.2], 219, { n: 40, len: [3, 5.5], keep: (d) => d[2] < 0.4 || Math.abs(d[0]) > 0.6 });

  if (KING) {
    // Glacier shards break through the shoulders and run down the spine.
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) spike(T, TX + s * (12.5 + k * 3.2), ty(34 + (k % 2) * 1.4), TZ - 3 + k * 1.3, s * (0.45 + k * 0.14), 1, -0.3 + k * 0.08, 9 + ((k * 5) % 4) * 1.8, 2.5, iceC);
      spike(T, TX + s * 21, ty(31), TZ - 2, s * 1, 0.45, -0.15, 8, 2.2, iceC);
      spike(T, TX + s * 19, ty(27), TZ - 8, s * 0.8, 0.5, -0.8, 7, 2, iceC);
    }
    for (let k = 0; k < 6; k++) spike(T, TX + (k % 2 ? 1.6 : -1.6), ty(35 - k * 5.4), TZ - 11 - Math.sin((k / 5) * Math.PI) * 3, (k % 2 ? 0.2 : -0.2), 0.75, -1, 8.5 - k * 0.7, 2.3, iceC);
  } else {
    // A younger coat: a pair of short shards on each shoulder and a low ridge between the shoulder blades.
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) spike(T, TX + s * (14 + k * 4.6), ty(34 + k * 0.8), TZ - 2.4 + k * 1.2, s * (0.5 + k * 0.2), 1, -0.3, 6.4 - k * 1.2, 2.1, iceC);
    for (let k = 0; k < 3; k++) spike(T, TX + (k % 2 ? 1.4 : -1.4), ty(34 - k * 5.6), TZ - 11.4 - k * 0.9, (k % 2 ? 0.2 : -0.2), 0.75, -1, 6 - k * 0.8, 2, iceC);
  }
  // Icicles hang where frost has crusted on the straps.
  for (const seg of [A, B])
    for (const t of KING ? [0.14, 0.34, 0.66, 0.86] : [0.3, 0.72]) {
      const x = seg[0][0] + (seg[1][0] - seg[0][0]) * t;
      const y = seg[0][1] + (seg[1][1] - seg[0][1]) * t;
      const fz = frontZ(T, Math.floor(x * K), Math.floor(y * K));
      if (fz >= 0) spike(T, x, y - 1, fz / K + 0.6, 0, -1, 0.25, 3.4 + hash3(x, y, 1, 44) * 2.6, 1.15, iceC);
    }
  return T;
}

/* ------------------------------- skirt ------------------------------- */
function paintSkirt() {
  const M = newModel(60, 36, 54);
  const CX = 30;
  const CZ = 26;
  const RX = 15.4;
  const RZ = 11.6;
  // A belt of thick fur, shagging down over the hips.
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = CX + Math.cos(a) * RX;
    const z = CZ + Math.sin(a) * RZ;
    furBlob(M, x, 27, z, 3.5, 3.3, 3.5, 250 + i, 1.02);
    for (let k = 0; k < 3; k++) {
      const h = hash3(i, k, 1, 251);
      const out = 0.35 + k * 0.2;
      if (k < 2) spike(M, x, 26.5 - k * 0.8, z, Math.cos(a) * out, -1, Math.sin(a) * out, 4 + h * 4.5, 1.7 + h * 0.6, hash3(i, k, 2, 252) < 0.2 ? iceC : tuftC(h), 1.2);
    }
    spike(M, x, 28.5, z, Math.cos(a) * 0.9, 0.5, Math.sin(a) * 0.9, 2.4 + hash3(i, 3, 1, 253) * 2, 1.1, tuftC(0.8), 0.8);
  }
  // The loincloth: a ragged hide apron stitched in chevrons, longer in front than behind.
  const rag = KING ? 2.4 : 5;
  const flap = (z, yTop, yBot, wTop, wBot, sign) => {
    for (let y = Math.floor(yBot * K); y <= yTop * K; y++) {
      const uy = (y + 0.5) / K;
      const half = wBot + (wTop - wBot) * ((uy - yBot) / (yTop - yBot)) ** 0.8;
      for (let x = Math.floor((CX - half - 1) * K); x <= (CX + half + 1) * K; x++) {
        const dx = Math.abs((x + 0.5) / K - CX);
        // Torn hem and frayed sides.
        if (dx > half - hash3(x >> 1, y >> 1, 3, 72) * 0.9) continue;
        if (uy < yBot + rag && hash3(x >> 1, 1, 2, 73) * rag > uy - yBot) continue;
        const edge = dx > half - 1.3;
        const v1 = Math.abs(dx - (uy - yBot - 3) * 0.5);
        const v2 = Math.abs(dx - (uy - yBot - 10) * 0.5);
        const stitch = KING && ((v1 < 0.42 && uy > yBot + 3) || (v2 < 0.42 && uy > yBot + 10));
        const zv = Math.round(z * K);
        const c = stitch ? leatherC(x, y, zv, 2) : edge ? shade(leatherC(x, y, zv), 0.78) : J(hash3(x >> 1, y >> 2, 5, 51) < 0.5 ? P.hide : shade(P.hide, 0.84), x, y, zv, 52, 0.05);
        put(M, x, y, zv, c);
        put(M, x, y, zv + sign, shade(c, 0.86));
      }
    }
  };
  if (KING) {
    flap(CZ + RZ + 2.4, 25, 1, 9.6, 1.4, 1);
    flap(CZ - RZ - 2.4, 25, 9, 8.4, 3, -1);
  } else {
    // Shorter and squarer, the hem torn to ribbons.
    flap(CZ + RZ + 2.4, 25, 6, 8.6, 4.4, 1);
    flap(CZ - RZ - 2.4, 25, 12, 7.6, 4, -1);
  }
  // Icicles frozen to the belt across the front.
  const belt = KING ? [[-8.5, 7], [-5, 5], [-1.6, 6.5], [2.2, 4.5], [5.4, 7.5], [8.8, 5.5]] : [[-7.4, 4.5], [-1.2, 3.6], [6.2, 5]];
  for (const [ox, len] of belt) spike(M, CX + ox, 24.5, CZ + RZ + 3.4, ox * 0.02, -1, 0.12, len, 1.3, iceC);
  return M;
}

/* -------------------------------- head -------------------------------- */
const HX = 26;
const HY = 5;
const HZ = 20;

function paintHead() {
  const H = newModel(52, 52, 58);
  furBlob(H, HX, 20, HZ, 12.4, 11, 11.6, 301, 1);
  furBlob(H, HX, 14, HZ + 3.4, 10, 7, 9, 302, 0.95);
  for (const s of [-1, 1]) furBlob(H, HX + s * 9.4, 14.6, HZ + 2, 4.4, 5.6, 6, 303, 0.98);
  // Muzzle: bare blue-grey skin, flat underneath where the mouth opens.
  blob(H, HX, 14.4, HZ + 9.4, 7.7, 4.8, 6.8, (x, y, z, dx, dy) => skinC(x, y, z, 0.86 + dy * 0.2), 304, 0.06, 11.2);
  // Snarl wrinkles over the lip and a broad, flat nose.
  for (const s of [-1, 1]) tube(H, [[HX + s * 1.6, 17.6, HZ + 14.2], [HX + s * 4.6, 15.8, HZ + 14.6], [HX + s * 6.6, 13.6, HZ + 13]], 0.9, 0.7, (t, x, y, z) => skinC(x, y, z, 1.1));
  blob(H, HX, 16.4, HZ + 15.6, 2.9, 2, 1.9, (x, y, z) => skinC(x, y, z, 0.62), 305, 0);
  for (const s of [-1, 1]) blob(H, HX + s * 1.5, 15.7, HZ + 17, 0.8, 0.7, 0.7, P.mouth, 306, 0);
  // Deep sockets, then eyes that burn blue with a white-hot core.
  for (const s of [-1, 1]) {
    blob(H, HX + s * 4.9, 20.2, HZ + 9.2, 3, 2.1, 1.9, (x, y, z) => J(P.skinDark, x, y, z, 33, 0.03), 307, 0);
    blob(H, HX + s * 4.9, 20.1, HZ + 10.4, 2, 1.15, 1.1, (x, y, z, dx, dy) => lit(Math.hypot(dx, dy) < 0.55 ? P.eyeHi : P.eye), 308, 0);
  }
  // The brow: one heavy ridge, dipping to a scowl between the eyes.
  tube(H, [[HX - 9, 24.4, HZ + 8], [HX - 4.4, 22.9, HZ + 10.6], [HX, 21.4, HZ + 11.2], [HX + 4.4, 22.9, HZ + 10.6], [HX + 9, 24.4, HZ + 8]], 1.9, 1.9, (t, x, y, z) => furC(x, y, z, KING ? 0.62 : 0.74));
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) spike(H, HX + s * (2.4 + k * 2.1), 23 + k * 0.5, HZ + 10.6 - k * 0.5, s * 0.5, 0.8, 0.35, 2.6 + k * 0.5, 1.1, tuftC(0.75));

  // Mouth roof.
  const roof = Math.floor(11.2 * K);
  for (let z = Math.floor((HZ + 2) * K); z <= (HZ + 17) * K; z++)
    for (let x = Math.floor((HX - 8) * K); x <= (HX + 8) * K; x++) if (H.has(x, roof, z) && !H.has(x, roof - 1, z)) put(H, x, roof, z, J(P.mouth, x, roof, z, 34, 0.03));
  // Upper teeth: two long tusks, incisors between, a row down each side.
  for (const s of [-1, 1]) {
    tube(H, curve([HX + s * 5, 11.8, HZ + 13.2], [HX + s * 5.3, 8, HZ + 14.4], [HX + s * 4.9, 4.6, HZ + 13.6], 6), 1.35, 0.2, fangC, 0.9);
    spike(H, HX + s * 1.1, 11.6, HZ + 15.2, 0, -1, 0, 2.3, 0.75, fangC);
    spike(H, HX + s * 3, 11.6, HZ + 14.8, 0, -1, 0, 2.8, 0.8, fangC);
    for (const [z, l] of [[10.4, 2.6], [7.4, 2.2], [4.6, 1.8]]) spike(H, HX + s * 6.5, 11.6, HZ + z, 0, -1, 0, l, 0.75, fangC);
  }

  // Mane: bristling up and back over the skull, hanging in points round the cheeks and jaw line.
  const face = (d) => d[2] > 0.42 && d[1] > -0.5 && d[1] < 0.5 && Math.abs(d[0]) < 0.8;
  // The King's crown sits on a bare scalp; the wild yeti is shaggy to the top of its skull.
  const top = KING ? 0.62 : 2;
  coat(H, [HX, 20, HZ], [12.4, 11, 11.6], 311, { n: 150, len: [3.5, 7], rad: [1.7, 2.5], dir: bristle, keep: (d) => d[1] > 0.05 && d[1] < top && !face(d), ice: 0.16 });
  coat(H, [HX, 20, HZ], [12.4, 11, 11.6], 312, { n: 130, len: [3.5, 7], rad: [1.7, 2.5], dir: (d) => [d[0] * 0.8, d[1] * 0.2 - 0.6, d[2] * 0.8 - 0.25], keep: (d) => d[1] <= 0.05 && !face(d) && d[2] < 0.55 });
  for (const s of [-1, 1]) coat(H, [HX + s * 9.4, 14.6, HZ + 2], [4.4, 5.6, 6], 313 + s, { n: 34, len: [4, 8], dir: (d) => [s * 0.5, -0.9, d[2] * 0.35 + 0.1], keep: (d) => d[0] * s > -0.2, ice: 0.25 });
  if (KING) {
    // The crest behind the crown stands in tall frozen spikes.
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI * 0.5 + (k - 3) * 0.36;
      spike(H, HX + Math.cos(a) * 8.6, 26.5, HZ + Math.sin(a) * 8.2 - 1, Math.cos(a) * 0.5, 0.85, -0.75, 6.5 + (k % 3) * 2, 1.9, k % 2 ? iceC : tuftC(0.9));
    }
  } else {
    // A ragged crest of frozen fur from the brow back over the skull.
    for (let k = 0; k < 6; k++) {
      const z = HZ + 6 - k * 3;
      const y = 20 + 10.6 * Math.sqrt(Math.max(0, 1 - ((z - HZ) / 11.6) ** 2));
      spike(H, HX + (k % 2 ? 1.5 : -1.5), y - 1.4, z, (k % 2 ? 0.25 : -0.25), 1, -0.55 - k * 0.08, 5 + (k % 3) * 1.6, 2, k === 2 || k === 4 ? iceC : tuftC(0.9));
    }
  }
  return H;
}

/** The jaw hinges at its own origin: (JX, JY, JZ) is the pivot. */
const JX = 22;
const JY = 14;
const JZ = 10;

function paintJaw() {
  const M = newModel(44, 30, 34);
  blob(M, JX, JY, JZ + 3.6, 7.8, 3, 6.6, (x, y, z, dx, dy) => skinC(x, y, z, 0.72 + dy * 0.14), 331, 0.06);
  blob(M, JX, JY - 1, JZ + 7, 5.4, 2.9, 3.4, (x, y, z) => skinC(x, y, z, 0.8), 332, 0.06);
  // The floor of the mouth and a dark tongue.
  for (let z = Math.floor((JZ - 2) * K); z <= (JZ + 9) * K; z++)
    for (let x = Math.floor((JX - 6) * K); x <= (JX + 6) * K; x++) {
      let top = -1;
      for (let y = M.sy - 1; y >= 0; y--) if (M.has(x, y, z)) { top = y; break; }
      if (top < (JY + 1.6) * K) continue;
      put(M, x, top, z, J(P.mouth, x, top, z, 35, 0.03));
    }
  blob(M, JX, JY + 2.9, JZ + 3.4, 3.4, 1.1, 4.6, (x, y, z) => J(P.tongue, x, y, z, 36, 0.04), 333, 0);
  // Lower tusks jut up outside the upper ones, with small teeth between.
  for (const s of [-1, 1]) {
    tube(M, curve([JX + s * 5.7, JY + 1.6, JZ + 8], [JX + s * 6.2, JY + 5, JZ + 9.2], [JX + s * 5.6, JY + 8.2, JZ + 8.4], 6), 1.3, 0.2, fangC, 0.9);
    spike(M, JX + s * 1.2, JY + 1.8, JZ + 9.6, 0, 1, 0, 2, 0.72, fangC);
    spike(M, JX + s * 3.2, JY + 1.8, JZ + 9.3, 0, 1, 0, 2.4, 0.75, fangC);
    for (const [z, l] of [[5, 2], [2.2, 1.7]]) spike(M, JX + s * 6.6, JY + 1.6, JZ + z, 0, 1, 0, l, 0.72, fangC);
  }
  // A beard of frozen points under the chin.
  coat(M, [JX, JY - 1, JZ + 5.4], [6.6, 3, 5.4], 334, { n: 46, len: [3.5, 8.5], dir: (d) => [d[0] * 0.4, -1, d[2] * 0.3 + 0.12], keep: (d) => d[1] < -0.1, ice: 0.3 });
  return M;
}

/* -------------------------------- crown ------------------------------- */
/** A band of deep glacier ice with ten jagged shards, tall and short by turns, and a frost gem at the brow. */
function paintCrown() {
  const M = newModel(36, 30, 36);
  const C = 18 * K;
  const points = 10;
  for (let y = 0; y < M.sy; y++)
    for (let z = 0; z < M.sz; z++)
      for (let x = 0; x < M.sx; x++) {
        const dx = (x + 0.5 - C) / K;
        const dz = (z + 0.5 - C) / K;
        const uy = (y + 0.5) / K;
        const d = Math.hypot(dx, dz);
        // Measured from the brow, so a tall shard and the gem sit dead centre in front.
        const turn = (Math.atan2(dx, dz) / (Math.PI * 2) + 1) * points + 0.5;
        const idx = Math.floor(turn) % points;
        const k = Math.abs((turn % 1) - 0.5) * 2;
        const tall = idx % 2 === 0 ? idx === 0 ? 28 : 21 : 13;
        const peak = 4.6 + (tall - 4.6) * Math.max(0, 1 - k * 1.25);
        if (uy > peak) continue;
        // The ring flares as it rises and the shards thin toward their points.
        const r = 11 + uy * 0.1;
        const thick = uy < 4.6 ? 2.7 : 2.4 * (1 - (uy - 4.6) / (tall - 3)) + 0.7;
        if (d > r || d < r - thick) continue;
        const h = (uy - 4.6) / (tall - 4.6);
        let c;
        if (uy < 4.6) c = J(uy < 0.8 || uy > 3.8 ? 0xeab977 : 0x193056, x, y, z, 61);
        else if (k < 0.11 && h < 0.68) c = lit(0x4ffaff);
        else if (h > 0.82) c = lit(0xeafcff);
        else if (k > 0.72 * (1 - h)) c = J(P.iceHi, x, y, z, 64);
        else c = J(h > 0.48 ? 0x4aafda : turn % 1 > 0.5 ? 0x22477d : 0x287eae, x, y, z, 66);
        put(M, x, y, z, c);
      }
  // The gem and a rune-lit stud under each tall shard.
  for (let i = 0; i < points; i += 2) {
    const a = (i / points) * Math.PI * 2;
    const gx = 18 + Math.sin(a) * 11.2;
    const gz = 18 + Math.cos(a) * 11.2;
    blob(M, gx, i === 0 ? 3.4 : 2.4, gz, i === 0 ? 1.9 : 1, i === 0 ? 2.4 : 1, i === 0 ? 1.9 : 1, (x, y, z, dx, dy) => lit(Math.hypot(dx, dy) < 0.5 ? P.eyeHi : P.eye), 67, 0);
  }
  return M;
}

/* -------------------------------- arms -------------------------------- */
const ARM = { x: 23, y: 58, z: 20, elbow: 34 };

function paintArm(side) {
  const A = newModel(46, 72, 52);
  const { x: CX, z: CZ } = ARM;
  furBlob(A, CX, 53, CZ, 9.8, 8.2, 9.6, 401, 1.04);
  furBlob(A, CX, 44, CZ, 8.8, 9.5, 8.6, 402, 1);
  furBlob(A, CX, 45, CZ + 3.6, 5.6, 5.2, 4.2, 403, 1.06);
  furBlob(A, CX, 35, CZ, 7.6, 4.6, 7.4, 404, 0.94);
  furBlob(A, CX, 25, CZ + 0.5, 10.2, 10.5, 9.8, 405, 1);
  furBlob(A, CX, 14.5, CZ + 0.5, 7.4, 3.8, 7, 406, 0.92);
  coat(A, [CX, 53, CZ], [9.8, 8.2, 9.6], 421, { n: 80, len: [3.5, 7], rad: [1.7, 2.5], dir: bristle, keep: (d) => d[1] > 0.1, ice: 0.18 });
  coat(A, [CX, 46, CZ], [9.4, 10.5, 9.2], 422, { n: 110, len: [3.5, 6.5], keep: (d) => d[1] < 0.5 });
  coat(A, [CX, 25, CZ + 0.5], [10.2, 10.5, 9.8], 423, { n: 150, len: [4, 8], rad: [1.7, 2.5], ice: 0.16 });
  // Shards on the shoulder, a fan of them at the elbow, and a ridge down the forearm.
  if (KING) {
    // Scalloped ice pauldrons and bronze-bound cuffs. Leave the elbow clear.
    for (const [mid, radius, height] of [[55, 12, 6], [21, 11.5, 4]]) {
      for (let y = Math.floor((mid - height - 3) * K); y < (mid + height) * K; y++) {
        for (let x = 0; x < A.sx; x++) for (let z = 0; z < A.sz; z++) {
          const dx = x / K - CX, dz = z / K - CZ;
          const angle = Math.atan2(dx, dz) * 8;
          const v = (y / K - mid + 1.4 * Math.cos(angle)) / height;
          const r = radius - (mid > 30 ? 3 : 1.2) * v;
          if (Math.abs(v) > 1 || Math.abs(Math.hypot(dx, dz) - r) > 1.2) continue;
          const c = Math.abs(v) > 0.79 ? 0xe0b176 : Math.abs(v) > 0.6 ? 0x12223e
            : Math.cos(angle) > 0.93 ? lit(0x52eaff) : Math.sin(angle) > 0 ? 0x214276 : 0x3478a0;
          put(A, x, y, z, c);
        }
      }
    }
    for (let k = 0; k < 3; k++) spike(A, CX - 4 + k * 4, 59.5, CZ - 1 + (k % 2) * 2.4, (k - 1) * 0.35 + side * 0.25, 1, -0.25, 6.5 + k * 1.3, 2.2, iceC);
    for (let k = 0; k < 3; k++) spike(A, CX + (k - 1) * 3.6, 35 + (k === 1 ? 1 : 0), CZ - 6.6, (k - 1) * 0.35, 0.15, -1, k === 1 ? 10 : 6.5, 2.1, iceC);
    for (let k = 0; k < 3; k++) spike(A, CX + side * 8.4, 30 - k * 5.4, CZ - 2, side * 1, 0.35, -0.5, 6.4 - k, 1.8, iceC);
  } else {
    // The wild yeti carries only a shard on the shoulder and a spur at the elbow.
    spike(A, CX + side * 2, 59.5, CZ - 0.4, side * 0.4, 1, -0.25, 5.6, 2, iceC);
    spike(A, CX, 35.6, CZ - 6.6, 0, 0.15, -1, 6.4, 2, iceC);
  }
  return A;
}

/** The hand, on its own joint: (x, y, z) is the wrist, `below` how far under the elbow it lies. */
const HAND = { x: 23, y: 30, z: 20, below: 20 };

/**
 * A free hand hangs: a furred back, bare knuckles, four fingers curling loosely down and claws of ice hooked in toward
 * the palm. The King's axe hand (`grip`) is a fist, the fingers wrapped round the haft that runs through it.
 */
function paintHand(side, grip) {
  const H = newModel(46, 42, 46);
  const { x: CX, y: WY, z: CZ } = HAND;
  const td = -side;
  furBlob(H, CX, WY + 0.5, CZ + 0.4, 6.6, 4, 6.2, 431, 0.92);
  if (grip) {
    // The haft lies along z and climbs a little as it goes forward (see the axe in `template`).
    const hy = (z) => WY - 4.5 + (z - (CZ + 2.4)) * 0.36;
    blob(H, CX + side * 1.4, WY - 3.6, CZ + 2, 6.4, 5.2, 7.4, (x, y, z, dx, dy) => (dy > 0.25 ? furC(x, y, z, 1.02) : skinC(x, y, z, 0.88)), 432, 0.06);
    for (let i = 0; i < 4; i++) {
      const z = CZ - 3 + i * 3.7;
      const ring = [];
      for (let k = 0; k <= 7; k++) {
        const a = Math.PI * (0.05 - k * 0.17);
        ring.push([CX + side * Math.cos(a) * 5.4, hy(z) + Math.sin(a) * 5, z]);
      }
      tube(H, ring, 2.1, 1.8, (t, x, y, zz) => skinC(x, y, zz, 0.94), 1);
      const end = ring[ring.length - 1];
      tube(H, curve(end, [end[0] + td * 1.6, end[1] + 3.4, z], [end[0] + side * 1.2, end[1] + 6, z], 5), 1.5, 0.2, clawC, 0.85);
    }
    tube(H, curve([CX + td * 4, WY - 1.4, CZ + 5], [CX + td * 6, WY - 1, CZ + 10], [CX + td * 1, WY + 1.4, CZ + 11.4], 6), 2.2, 1.6, (t, x, y, z) => skinC(x, y, z, 0.95), 1);
  } else {
    blob(H, CX, WY - 5, CZ + 0.6, 8.8, 5.6, 5.4, (x, y, z, dx, dy, dz) => (dz > -0.1 && dy > -0.45 ? furC(x, y, z, 1.02) : skinC(x, y, z, 0.86)), 432, 0.07);
    for (let i = 0; i < 4; i++) {
      const fx = CX - 6 + i * 4;
      const lean = (i - 1.5) * 0.7;
      const drop = i === 0 || i === 3 ? 0.9 : 0;
      blob(H, fx, WY - 8.2, CZ + 2.6, 2.3, 2.5, 2.6, (x, y, z) => skinC(x, y, z, 1), 433 + i, 0.05);
      tube(H, curve([fx, WY - 8, CZ + 2.2], [fx + lean, WY - 11.4 + drop, CZ + 4.6], [fx + lean, WY - 14 + drop, CZ + 2.6], 6), 2.1, 1.75, (t, x, y, z) => skinC(x, y, z, 0.95), 1);
      tube(H, curve([fx + lean, WY - 13.4 + drop, CZ + 3], [fx + lean * 1.5, WY - 18 + drop, CZ + 4.8], [fx + lean * 1.4, WY - 21.6 + drop, CZ - 0.2], 8), 1.75, 0.18, clawC, 0.9);
    }
    // The thumb hangs in front of the palm, toward the body.
    tube(H, curve([CX + td * 7, WY - 4, CZ + 2.6], [CX + td * 10.6, WY - 6.6, CZ + 4.6], [CX + td * 9.6, WY - 10, CZ + 4.6], 6), 2.2, 1.7, (t, x, y, z) => skinC(x, y, z, 0.95), 1);
    tube(H, curve([CX + td * 9.6, WY - 9.6, CZ + 4.8], [CX + td * 10.4, WY - 13, CZ + 6], [CX + td * 7.8, WY - 15.4, CZ + 3], 6), 1.6, 0.18, clawC, 0.9);
  }
  coat(H, [CX, WY - 1, CZ + 0.6], [7.4, 4.4, 6.4], 441, { n: 60, len: [3, 5.5], keep: (d) => d[1] < 0.45 && (grip || d[2] > -0.5) });
  return H;
}

/* -------------------------------- legs -------------------------------- */
const LEG = { x: 22, y: 38, z: 18, knee: 19 };

function paintLeg(side) {
  const L = newModel(44, 52, 58);
  const { x: CX, z: CZ } = LEG;
  furBlob(L, CX, 31, CZ, 10.4, 9.6, 10, 501, 1);
  furBlob(L, CX, 20.5, CZ + 0.8, 8.2, 4.6, 8, 502, 0.94);
  furBlob(L, CX, 13.5, CZ - 0.2, 7.8, 7.8, 7.4, 503, 0.98);
  furBlob(L, CX, 14, CZ - 3.4, 5.4, 5, 3.8, 504, 1);
  furBlob(L, CX, 6.4, CZ, 6.8, 3.6, 6.4, 505, 0.92);
  furBlob(L, CX, 3.7, CZ + 5, 9, 3.8, 9.8, 506, 1);
  for (let i = 0; i < 4; i++) {
    const tx = CX - 6 + i * 4;
    const lean = (i - 1.5) * 0.7;
    blob(L, tx, 2.6, CZ + 13.8, 2.4, 2.5, 3.6, (x, y, z, dx, dy) => (dy > 0.2 ? furC(x, y, z, 1) : skinC(x, y, z, 0.9)), 507 + i, 0.05);
    tube(L, curve([tx, 2.6, CZ + 16], [tx + lean, 3.4, CZ + 20.6], [tx + lean * 1.4, 0.5, CZ + 23.6], 7), 1.9, 0.18, clawC, 0.85);
  }
  coat(L, [CX, 31, CZ], [10.4, 9.6, 10], 521, { n: 140, len: [4, 8], rad: [1.7, 2.5], keep: (d) => d[1] < 0.55 && d[0] * side > -0.75 });
  coat(L, [CX, 14, CZ - 0.4], [7.8, 8.4, 7.6], 522, { n: 110, len: [3.5, 7], rad: [1.7, 2.5] });
  // Fur spills over the foot like a boot.
  coat(L, [CX, 6, CZ + 1.5], [8, 3.6, 8], 523, { n: 60, len: [3, 5.5], dir: (d) => [d[0] * 0.9, -0.55, d[2] * 0.9 + 0.2], keep: (d) => d[1] > -0.3 });
  coat(L, [CX, 3.7, CZ + 5], [9, 3.8, 9.8], 524, { n: 40, len: [2, 3.6], dir: (d) => [d[0] * 0.8, 0.1, d[2] * 0.6 + 0.6], keep: (d) => d[1] > 0.25 });
  // Knee and shin shards.
  if (KING) {
    for (let k = 0; k < 3; k++) spike(L, CX - 3 + k * 3, 21, CZ + 7, (k - 1) * 0.3, 0.3, 1, 5.5 + (k === 1 ? 2.5 : 0), 1.9, iceC);
    spike(L, CX + side * 7, 16, CZ - 1, side * 1, 0.4, -0.3, 5.5, 1.7, iceC);
  } else spike(L, CX, 21, CZ + 7, 0, 0.3, 1, 5, 1.9, iceC);
  return L;
}

/* --------------------------------- rig -------------------------------- */
const TEMPLATES = {};

/**
 * Sculpting a yeti takes a few hundred milliseconds, and the peak spawns them four at a time, so each
 * kind is carved and meshed once. Every yeti after that is a clone sharing the geometry.
 */
function template(king) {
  const key = king ? 'king' : 'snow';
  if (TEMPLATES[key]) return TEMPLATES[key];
  sculpting(king);
  const mat = toonMaterial({ vertexColors: true });
  const root = new THREE.Group();

  const hip = new THREE.Group();
  hip.position.y = LEG.y * U;
  root.add(hip);
  const upper = new THREE.Group();
  hip.add(upper);
  upper.add(kit.meshFrom(paintTorso(), TX, TY, TZ, mat));

  const headG = new THREE.Group();
  headG.position.set(0, 35 * U, 3.2 * U);
  headG.add(kit.meshFrom(paintHead(), HX, HY, HZ, mat));
  const jawG = new THREE.Group();
  jawG.position.set(0, 4.6 * U, 7.2 * U);
  jawG.add(kit.meshFrom(paintJaw(), JX, JY, JZ, mat));
  headG.add(jawG);
  upper.add(headG);

  let crown = null;
  if (king) {
    crown = kit.meshFrom(paintCrown(), 18, 0, 18, mat);
    crown.position.set(0, 19.6 * U, -0.6 * U);
    crown.rotation.x = -0.1;
    headG.add(crown);
  }

  const cloth = new THREE.Group();
  cloth.position.y = 3 * U;
  cloth.add(kit.meshFrom(paintSkirt(), 30, 30, 26, mat));
  hip.add(cloth);

  const arms = [];
  for (const side of [-1, 1]) {
    const pieces = kit.splitLimb(paintArm(side), ARM.x, ARM.y, ARM.z, mat, ARM.elbow);
    pieces.lower.scale.set(0.975, 1, 0.975);
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 21.5 * U, 30.4 * U, 0.8 * U);
    const elbow = new THREE.Group();
    elbow.position.y = -(ARM.y - ARM.elbow) * U;
    elbow.add(pieces.lower);
    const wrist = new THREE.Group();
    wrist.position.y = -HAND.below * U;
    wrist.userData.grip = king && side > 0;
    wrist.add(kit.meshFrom(paintHand(side, king && side > 0), HAND.x, HAND.y, HAND.z, mat));
    elbow.add(wrist);
    shoulder.add(pieces.upper, elbow);
    upper.add(shoulder);
    arms.push({ shoulder, elbow, wrist });
  }
  const [armL, armR] = arms;

  const legs = [];
  for (const side of [-1, 1]) {
    const pieces = kit.splitLimb(paintLeg(side), LEG.x, LEG.y, LEG.z, mat, LEG.knee);
    pieces.lower.scale.set(0.975, 1, 0.975);
    const thigh = new THREE.Group();
    thigh.position.set(side * 8.4 * U, 0, 0);
    const knee = new THREE.Group();
    knee.position.y = -(LEG.y - LEG.knee) * U;
    knee.add(pieces.lower);
    thigh.add(pieces.upper, knee);
    hip.add(thigh);
    legs.push({ thigh, knee });
  }
  const [legL, legR] = legs;

  const parts = {
    body: upper,
    head: headG,
    jaw: jawG,
    cloth,
    armL: armL.shoulder,
    armR: armR.shoulder,
    elbowL: armL.elbow,
    elbowR: armR.elbow,
    wristL: armL.wrist,
    wristR: armR.wrist,
    legL: legL.thigh,
    legR: legR.thigh,
    kneeL: legL.knee,
    kneeR: legR.knee,
  };

  if (crown) parts.crown = crown;

  // The King's battle axe, gripped in the right fist: haft forward and tipped up, rolled a quarter turn so the
  // bits stand in the swing (the model lies flat, like a sword). It is the same axe a hunter can win from him.
  const axe = king ? buildWeaponVoxels('yetikingaxe') : null;
  if (axe) {
    const AXE = 0.026;
    const g = meshGear(axe, mat, AXE);
    const grip = new THREE.Group();
    grip.position.set(0, (HAND.below - 24.5) * U, 2.4 * U);
    grip.rotation.x = -0.35;
    g.rotation.z = Math.PI / 2;
    g.position.z = -12 * AXE;
    grip.add(g);
    parts.wristR.add(grip);
    parts.axe = grip;
  }

  for (const [name, part] of Object.entries(parts)) part.name = name;
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = true;
      o.userData.sharedGeo = true;
    }
  });
  TEMPLATES[key] = { root, mat };
  return TEMPLATES[key];
}

function build(king) {
  const src = template(king);
  // Each yeti owns its material, so one flashing white when struck does not light the rest.
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const root = src.root.clone(true);
  const parts = {};
  root.traverse((o) => {
    if (o.isMesh && o.material === src.mat) o.material = mat;
    if (o.name) parts[o.name] = o;
  });
  parts.wrists = [parts.wristL, parts.wristR];
  return { root, mat, parts };
}

/** The Ravenous Snow Yeti: `{ root, mat, parts }` on the yeti skeleton. */
export const buildSnowYetiModel = () => build(false);
/** The Ravenous Snow Yeti King: the same skeleton, with `parts.crown` and `parts.axe` besides. */
export const buildYetiKingModel = () => build(true);
