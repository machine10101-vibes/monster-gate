/**
 * The two capes of the throne instances (src/data/throneGear.js), sculpted at twice the density of the other capes
 * (src/entities/capes.js) and hung the same way: the top centre is the origin, x runs across the back, y down
 * (negative), the cloth behind the body (negative z).
 *
 *   dawnspiremantle    heavy blue cloth bordered in gold and white, its hem cut square like a battlement: a white
 *                      cross with a burning heart, a gold sun rising from the hem, and an ermine collar pinned with suns
 *   shadowkingshroud   black cloth that comes apart into smoke toward the hem, split by violet rifts: the King's
 *                      black sun and its nine spikes, under a collar of black iron spines
 */
import { HOLY } from '../data/knights.js';
import { SHADE } from '../data/throneLords.js';
import { J, hash3, shade, vnoise } from './monsterKit.js';
import { AZURE } from './weaponsThrone.js';

const TAU = Math.PI * 2;
const SIZE = 0.0075;
const LEN = 118; // voxels from collar to hem
const TOP = 27; // half width at the shoulders
const BOT = 41; // half width at the hem

const halfAt = (d) => TOP + (BOT - TOP) * Math.pow(Math.max(0, d) / LEN, 0.8);
/** The back of the cloth at (x, d): it wraps round the back and its folds deepen toward the hem. */
function faceZ(x, d, deep = 1) {
  const u = x / halfAt(d);
  return -2 - Math.round((1 - u * u) * 6 + Math.sin(x * 0.36) * (0.8 + (d / LEN) * 2.6) * deep);
}

/** Lays `paint(x, d, half)` over the cloth: null cuts a hole, a number is cloth, { c } burns. */
function cloth(c, deep, lining, hemAt, paint) {
  for (let d = 0; d <= LEN + 6; d++) {
    const half = Math.round(halfAt(Math.min(d, LEN)));
    for (let x = -half; x <= half; x++) {
      if (d > hemAt(x, half)) continue;
      const v = paint(x, d, half);
      if (v === null) continue;
      const z = faceZ(x, Math.min(d, LEN), deep);
      const lit = typeof v === 'object';
      c.set(x, -d, z, lit ? v.c : v, lit);
      c.set(x, -d, z + 1, lining(x, d));
      c.set(x, -d, z + 2, lining(x, d));
    }
  }
}

const gold = (x, y, s = 0) => (((x + y) & 3) === 0 ? J(HOLY.goldHi, x, y, 0, 940 + s, 0.03) : J(HOLY.gold, x, y, 0, 941 + s, 0.04));
const goldLo = (x, y, s = 0) => J(HOLY.goldLo, x, y, 0, 942 + s, 0.05);
const white = (x, y, s = 0) => J(HOLY.plate[(hash3(x >> 1, y >> 1, 0, 943 + s) * 2) | 0], x, y, 0, 944 + s, 0.025);

function mantle(c) {
  // The hem is cut square: merlons eleven across with six between them, as along the castle's wall.
  const merlon = (x) => (((x + 5) % 17) + 17) % 17 < 11;
  const hemAt = (x) => (merlon(x) ? LEN + 5 : LEN - 3);
  const folds = (x, d) => 0.9 + 0.17 * Math.sin(x * 0.36) + 0.06 * (1 - d / LEN);
  cloth(c, 1, (x, d) => J(0x122a52, x, d, 1, 945, 0.05), hemAt, (x, d, half) => {
    const side = half - Math.abs(x);
    // Down each side and along the battlement: a hem of gold, a line of white inside it, then gold cord.
    const notch = merlon(x) ? Math.min((((x + 5) % 17) + 17) % 17, 10 - (((x + 5) % 17) + 17) % 17) : -1;
    const foot = hemAt(x) - d;
    const rim = Math.min(side, foot, d > LEN - 4 && notch >= 0 ? notch : 99);
    if (rim < 2) return gold(x, d, 1);
    if (rim < 3) return goldLo(x, d, 1);
    if (side < 6 || (d > LEN - 13 && d < LEN - 8)) return white(x, d, 1);
    if (side < 7 || d === LEN - 13 || d === LEN - 8) return gold(x, d, 2);
    if (d >= LEN - 8) return J(shade(AZURE.cloth[2], folds(x, d)), x, d, 0, 946, 0.03);
    // The cross between the shoulders, white and edged in gold, its arms flaring to their ends.
    const cy = d - 38;
    const arm = (a, b, len) => (Math.abs(a) <= len ? 3.4 + Math.max(0, Math.abs(a) - 7) * 0.34 - Math.abs(b) : -1);
    const cross = Math.max(arm(x, cy, 15), arm(cy > 4 ? cy * 0.68 : cy, x, 16));
    if (Math.hypot(x, cy) > 4.6 && cross >= 0) return cross < 1.2 ? gold(x, d, 3) : white(x, d, 2);
    // The sun rising from the hem: half a disc, a rim, and rays long and short.
    const sy = LEN - 13 - d;
    const r = Math.hypot(x, sy);
    if (sy >= 0 && r < 13) return r < 11 ? (r < 8.6 || r > 9.6 ? gold(x, d, 4) : goldLo(x, d, 4)) : goldLo(x, d, 5);
    if (sy >= 0) {
      const a = Math.atan2(x, sy) / (Math.PI / 14);
      const k = Math.round(a);
      const long = k % 2 === 0 ? 34 : 24;
      if (r > 14.5 && r < long && Math.abs(a - k) * r * (Math.PI / 14) < 1.9 * (1 - (r - 14.5) / (long - 13)) + 0.35) return r > long - 5 ? J(HOLY.goldHi, x, d, 0, 947, 0.03) : gold(x, d, 5);
    }
    // Small gold crosses are powdered over the field.
    const row = Math.round((d - 12) / 15);
    const px = (((x + (row & 1 ? 8 : 0)) % 16) + 16) % 16 - 8, py = d - 12 - row * 15;
    if (d > 8 && d < 78 && Math.hypot(x * 0.86, cy) > 24 && Math.abs(px) + Math.abs(py) <= 2 && (px === 0 || py === 0)) return goldLo(x, d, 6);
    return J(shade(AZURE.cloth[(vnoise(x * 0.3, d * 0.08, 0, 948) * 3) | 0], folds(x, d)), x, d, 0, 949, 0.03);
  });
  // The heart of the cross burns.
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const r = Math.hypot(dx, dy);
    if (r > 5.2) continue;
    const z = faceZ(0, 38) - 1;
    if (r > 3.8) for (const k of [0, 1]) c.set(dx, -38 + dy, z + k, gold(dx, dy, 7));
    else for (let k = 0; k < 2; k++) c.set(dx, -38 + dy, z - k, r < 1.6 ? 0xffffff : r < 2.9 ? HOLY.glowHi : HOLY.glow, true);
  }
  // Ermine over the shoulders, longer at the sides, with its black tails.
  for (let x = -TOP - 6; x <= TOP + 6; x++) {
    const u = x / (TOP + 6);
    const curve = (1 - u * u) * 6;
    const drop = 11 + Math.abs(u) * 5 + hash3(x, 0, 0, 950) * 3;
    for (let d = -4; d <= drop; d++) {
      const puff = 5.4 * Math.sqrt(Math.max(0, 1 - ((d - 3.5) / (drop - 1.5)) ** 2));
      // The tails hang in two rows, set between one another.
      const odd = d >= 6, col = (((x + (odd ? 45 : 40)) % 11) + 11) % 11;
      const tail = (odd ? d >= 7 && d <= 11 : d >= 0 && d <= 4) && d < drop - 2 && (col === 5 || (col === 4 && d % 6 > 1));
      for (let k = 0; k < 2 + puff; k++) {
        const z = -Math.round(curve) - k;
        const n = hash3(x, d >> 1, k >> 1, 951);
        c.set(x, -d, z, tail && k > puff - 0.5 ? J(0x1a1a20, x, d, k, 952, 0.05) : J(d > drop - 2 ? 0xc4c8d2 : n > 0.7 ? 0xffffff : n > 0.25 ? 0xf0f2f6 : 0xdce0e8, x, d, k, 953, 0.025));
      }
    }
  }
  // Two gold suns pin it, a blue light in each.
  for (const s of [-1, 1]) for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
    const r = Math.hypot(dx, dy), a = Math.atan2(dx, dy) / (TAU / 12);
    const on = r < 4.4 || (r < 7.2 && Math.abs(a - Math.round(a)) < 0.34 * (1 - (r - 4.4) / 3.4));
    if (!on) continue;
    for (let k = 0; k < 2; k++) c.set(s * 21 + dx, -5 + dy, -11 + Math.abs(dx * s + 7) * 0.12 + k, r < 2 ? (r < 1 ? 0xffffff : HOLY.glowHi) : gold(dx, dy, 8), r < 2);
  }
}

function shroud(c) {
  const hemAt = (x) => {
    // Long ragged tongues, no two alike.
    const n = vnoise(x * 0.19 + 40, 0, 0, 960), m = hash3(x, 0, 0, 961);
    return LEN + 5 - Math.round(n * n * 44) - (m < 0.3 ? 3 : m < 0.5 ? 1 : 0);
  };
  const smoke = [0x17111f, 0x120d19, 0x1d1629, 0x0e0a14];
  cloth(c, 1.25, (x, d) => J(0x1c1230, x, d, 1, 962, 0.06), hemAt, (x, d, half) => {
    const t = d / LEN;
    const side = half - Math.abs(x);
    // It comes apart toward the hem: holes with violet embers round their edges.
    const n = vnoise(x * 0.17, d * 0.1, 0, 963);
    const cut = 0.97 - Math.max(0, t - 0.42) * 0.62;
    if (t > 0.42 && n > cut) return null;
    if (t > 0.42 && n > cut - 0.045) return { c: hash3(x, d, 0, 964) < 0.5 ? SHADE.violet : 0x6a2ad8 };
    if (hemAt(x) - d < 2 + t * 2) return hash3(x, d, 0, 965) < 0.45 ? { c: 0x7a3ae0 } : J(0x3c2a62, x, d, 0, 966, 0.1);
    if (side < 2) return J(0x4a3c6c, x, d, 0, 967, 0.1);
    // The black sun: a disc with no thread in it, a ring of cold fire, and nine spikes, the topmost longest.
    const cy = d - 40, r = Math.hypot(x, cy);
    if (r < 8.6) return J(0x050308, x, d, 0, 968, 0.02);
    if (r < 10.4) return { c: r < 9.5 ? SHADE.violetHi : SHADE.violet };
    const a = (Math.atan2(x, -cy) / TAU + 1) * 9, k = Math.round(a);
    const long = k % 9 === 0 ? 17 : 11;
    if (r < 11 + long) {
      const w = 0.7 * (1 - (r - 10.4) / long) - Math.abs(a - k) * 2;
      if (w > 0) return w > 0.16 ? J(0x8a5ae0, x, d, 0, 969, 0.08) : { c: SHADE.violet };
    }
    // Rifts run down from it, bending as they go, light standing in them.
    for (const [x0, bend, seed, from] of [[-19, -0.05, 1, 56], [13, -0.12, 2, 66], [2, 0.1, 3, 62], [-8, 0.06, 4, 72], [24, 0.08, 5, 50], [-26, 0.02, 6, 78]]) {
      if (d < from) continue;
      const at = x0 + (d - from) * bend + (vnoise(d * 0.13, seed * 9, 0, 970) - 0.5) * 11;
      const w = Math.min(1, (d - from) / 14) * (0.5 + 1.5 * vnoise(d * 0.1, seed * 5, 0, 971));
      const off = Math.abs(x - at);
      if (off < w * 0.55) return { c: SHADE.violetHi };
      if (off < w) return { c: SHADE.violet };
      if (off < w + 1.3) return J(0x3a1f66, x, d, 0, 972, 0.08);
    }
    return J(shade(smoke[(vnoise(x * 0.24, d * 0.06, 0, 973) * 4) | 0], 0.95 + 0.5 * Math.max(0, Math.sin(x * 0.36))), x, d, 0, 974, 0.06);
  });
  // Scraps that have come loose hang just under the hem, still burning.
  for (let i = 0; i < 26; i++) {
    const x = Math.round((hash3(i, 1, 0, 975) - 0.5) * 2 * (BOT - 2)), d = hemAt(x) + 2 + Math.round(hash3(i, 2, 0, 975) * 7);
    const z = faceZ(x, LEN, 1.25);
    for (let q = 0; q < 2; q++) for (let h = 0; h < 2 + (i % 2); h++) c.set(x + q, -d - h, z, i % 3 === 0 ? SHADE.violet : J(0x2a1c44, i, q, h, 976, 0.08), i % 3 === 0);
  }
  // The collar: a band of black iron, and a row of spines standing from it, tallest at the shoulders' points.
  const iron = (x, y, z) => J([0x2a2634, 0x1e1a28, 0x383246][(hash3(x >> 1, y >> 1, z >> 1, 977) * 3) | 0], x, y, z, 978, 0.05);
  for (let x = -TOP - 5; x <= TOP + 5; x++) {
    const u = x / (TOP + 5);
    const curve = Math.round((1 - u * u) * 6);
    for (let d = -5; d <= 6; d++) for (let k = 0; k < (d === -5 || d === 6 ? 5 : 4); k++) {
      const seam = d === 0 && k === 3;
      c.set(x, -d, -curve - k + 1, seam ? SHADE.violet : d === -5 || d === 6 ? J(0x5a5270, x, d, k, 979, 0.06) : iron(x, d, k), seam);
    }
  }
  for (let i = -4; i <= 4; i++) {
    const x0 = i * 7, u = x0 / (TOP + 5), z0 = -(1 - u * u) * 6 - 2;
    const H = 13 + Math.abs(i) * 2.2 - (i === 0 ? 0 : 1);
    for (let k = 0; k <= H * 2; k++) {
      const t = k / (H * 2), r = 2.7 * (1 - t) + 0.35;
      const cx = x0 + i * t * 1.5, cy = 4 + t * H, cz = z0 - t * t * 5;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let e = -r; e <= r; e++) if (Math.hypot(a, b, e) <= r + 0.2) c.set(cx + a, cy + b, cz + e, t > 0.8 ? 0xa89cc8 : t > 0.55 ? 0x5a5270 : iron(Math.round(cx + a), Math.round(cy + b), Math.round(cz + e)));
    }
  }
}

/** The sculpt of either cape, on capes.js's voxel context. */
export function throneCapeVoxels(c, id) {
  (id === 'dawnspiremantle' ? mantle : shroud)(c);
  return { ...c.done(), size: SIZE };
}
