import { VoxelModel, hash3, mix } from '../engine/voxel.js';
import { GLOW } from '../entities/piratePaint.js';
import { both, carveForm, ell, hoop, links, path, slab, toneAt, vnoise } from '../entities/giantForm.js';
import { cast, castVoxels, cup } from './denStone.js';

/**
 * What stands in Castle Sangrave (src/world/castleSangrave.js): dark ashlar, black oak, tarnished silver, oxblood
 * velvet, wax, and roses. What is built is laid voxel by voxel in metres (`yard` below); what is alive, or was, or was
 * carved to look it, is carved with src/entities/giantForm.js. A unit is a metre and y 0 the floor. A model made to
 * stand on one of the den's `blocks` fills the cells that block closes and no more.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const ASH = [0x2b2833, 0x403c4a, 0x56515f, 0x6d6776, 0x878090, 0xa7a0ac];
const MARBLE = [0x67626f, 0x8b8692, 0xaeaab2, 0xcfcbce, 0xe8e4e2, 0xfaf6ee];
const JET = [0x121017, 0x1f1b26, 0x2f2a38, 0x443d4e, 0x605869, 0x8a8292];
const OAK = [0x1c1310, 0x2e1e18, 0x432c22, 0x5a3d2f, 0x75523f, 0x946d54];
const SILVER = [0x434760, 0x656a83, 0x878da5, 0xa9afc4, 0xcdd2e1, 0xeef1fa];
const GILT = [0x452e12, 0x72501e, 0xa1772a, 0xcb9d40, 0xe9c569, 0xfbe6a6];
const VELVET = [0x2c080f, 0x4c0c18, 0x701022, 0x96182c, 0xba263a, 0xdc5062];
const LINEN = [0x857c86, 0xaca3a4, 0xcbc2bc, 0xe2dad0, 0xf3ede2, 0xfdfaf3];
const WAX = [0xb89f78, 0xdac69e, 0xf0e2c2, 0xfdf4dc];
const LEAF = [0x101d14, 0x192c1c, 0x244026, 0x325632, 0x466f3e, 0x618b4e];
const ROSE = [0x560812, 0x8a1020, 0xc01c30, 0xe83c4e, 0xff828a];
const BRONZE = [0x21302c, 0x37483c, 0x5a6248, 0x84784c, 0xae9658, 0xd2ba7a];
const COPPER = [0x4a1e12, 0x74301a, 0xa24a28, 0xcc6e40, 0xec9a68];
const BONE = [0x6f6049, 0x938165, 0xb8a687, 0xd6c7a8, 0xebdfc6, 0xf9f2e2];
const FUR = [0x100e14, 0x1a171f, 0x27222d, 0x38313f, 0x4e4657];
const FLAME = 0xffc766 | GLOW;
const HEART = 0xfff0c0 | GLOW;
const EMBER = 0xff7a26 | GLOW;
const RED = 0xff3048 | GLOW;
const MOON = 0x9cc6ff | GLOW;
const DUSK = 0x4c74c4 | GLOW;
/** Leaves a voxel out again. */
const CUT = -1;

const mod = (v, n) => ((v % n) + n) % n;
const h1 = (i, s, k = 0) => hash3(i, k, s, 1901);
/** One of `list`, by dice. */
const pick = (list, i, s, k = 0) => list[Math.floor(h1(i, s, k) * list.length)];
const grain = (q, f, s) => vnoise(q.x * f, q.y * f, q.z * f, s) - 0.5;
/** Shaded by how it is turned: the tone of a carved form. */
const turned = (ramp, q, more = 0, f = 1.6, s = 1911) => toneAt(ramp, 0.52 + q.ny * 0.24 + q.nz * 0.06 - q.crease * 0.24 + more + grain(q, f, s) * 0.3);

/* ------------------------------------------------------------ laying ------------------------------------------------------------ */

/**
 * A yard to lay voxels in: `K` of them to the metre, in the box [x0, x1, y0, y1, z0, z1]. A colour `c` may be a number,
 * a ramp (rounded off by the light) or a painter of (x, y, z) in metres that may return 0 (nothing here) or CUT.
 */
function yard(K, [x0, x1, y0, y1, z0, z1]) {
  const M = new VoxelModel(Math.round((x1 - x0) * K), Math.round((y1 - y0) * K), Math.round((z1 - z0) * K));
  const { sx, sy, sz } = M;
  const cut = (v, o, n) => Math.max(0, Math.min(n, Math.round((v - o) * K)));
  const each = (ax, bx, ay, by, az, bz, fn) => {
    const X = cut(ax, x0, sx);
    const [X1, Y1, Z1] = [cut(bx, x0, sx), cut(by, y0, sy), cut(bz, z0, sz)];
    for (let z = cut(az, z0, sz); z < Z1; z++) for (let y = cut(ay, y0, sy); y < Y1; y++) for (let x = X; x < X1; x++) {
      const c = fn(x0 + (x + 0.5) / K, y0 + (y + 0.5) / K, z0 + (z + 0.5) / K);
      if (c > 0) M.set(x, y, z, c & 0xffffff, (c & GLOW) !== 0);
      else if (c === CUT) M.clear(x, y, z);
    }
  };
  const tone = (c, a, b, x, y, z) => (typeof c === 'number' ? c : typeof c === 'function' ? c(x, y, z) : toneAt(c, 0.56 - a * 0.22 + b * 0.16));
  const Y = {
    M, K,
    box: (ax, bx, ay, by, az, bz, c) => each(ax, bx, ay, by, az, bz, typeof c === 'function' ? c : () => (typeof c === 'number' ? c : c[2])),
    /** Everything in the box for which `f(x, y, z)` is below 0. */
    form: (ax, bx, ay, by, az, bz, f, c) => each(ax, bx, ay, by, az, bz, (x, y, z) => (f(x, y, z) < 0 ? tone(c, 0, 0, x, y, z) : 0)),
    /** An upright round, `r` at its foot and `r1` at its head. */
    rod: (cx, cz, ay, by, r, c, r1 = r) => {
      const R = Math.max(r, r1);
      each(cx - R, cx + R, ay, by, cz - R, cz + R, (x, y, z) => {
        const w = r + (r1 - r) * ((y - ay) / (by - ay || 1));
        const [a, b] = [(x - cx) / w, (z - cz) / w];
        return a * a + b * b <= 1.02 ? tone(c, a, b, x, y, z) : 0;
      });
    },
    ball: (cx, cy, cz, rx, ry, rz, c) => each(cx - rx, cx + rx, cy - ry, cy + ry, cz - rz, cz + rz, (x, y, z) => {
      const [a, b, e] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
      return a * a + b * b + e * e <= 1.02 ? tone(c, a - b, e, x, y, z) : 0;
    }),
    /** A ring lying flat round (cx, cz), `R` across and `r` thick. */
    ring: (cx, cy, cz, R, r, c, tall = r) => each(cx - R - r, cx + R + r, cy - tall, cy + tall, cz - R - r, cz + R + r, (x, y, z) => (Math.abs(Math.hypot(x - cx, z - cz) - R) <= r ? tone(c, (x - cx) / R, (z - cz) / R, x, y, z) : 0)),
    /** A straight bar from `a` to `b`, `r` thick. */
    bar: ([ax, ay, az], [bx, by, bz], r, c) => {
      const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
      const L = dx * dx + dy * dy + dz * dz || 1;
      const e = Math.max(r, 0.5 / K);
      each(Math.min(ax, bx) - e, Math.max(ax, bx) + e, Math.min(ay, by) - e, Math.max(ay, by) + e, Math.min(az, bz) - e, Math.max(az, bz) + e, (x, y, z) => {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / L));
        const [px, py, pz] = [x - ax - dx * t, y - ay - dy * t, z - az - dz * t];
        return px * px + py * py + pz * pz <= e * e * 1.05 ? tone(c, px / e - py / e, pz / e, x, y, z) : 0;
      });
    },
    done: () => castVoxels(M, 1 / K, -x0 * K, -y0 * K, -z0 * K),
  };
  return Y;
}

/** The shade between two stones: a little under the darkest of them. */
const joints = new Map();
const joint = (ramp, lift) => {
  const key = ramp[0] * 8 + lift;
  if (!joints.has(key)) joints.set(key, mix(ramp[Math.max(0, lift)], ramp[Math.min(ramp.length - 1, 1 + lift)], 0.5));
  return joints.get(key);
};
/** Ashlar: cut blocks `w` long in courses `h` high, each its own tone, the joints one voxel wide. */
const ashlar = (seed, { w = 1.1, h = 0.55, ramp = ASH, lift = 0, j = 0.11 } = {}) => (x, y, z) => {
  const row = Math.floor(y / h);
  const u = x + z + (row & 1) * w * 0.5 + 40;
  if (mod(y, h) < j || mod(u, w) < j) return joint(ramp, lift);
  return ramp[Math.min(ramp.length - 1, 1 + lift + Math.floor(h1(row, seed, Math.floor(u / w)) * 2.4))];
};
/** Planks of black oak `w` broad: `u` across them, `v` along. */
const planks = (seed, w, u, v, lift = 0, ramp = OAK) => {
  const k = Math.floor(u / w + 60);
  if (mod(u, w) < 0.075) return ramp[0];
  return ramp[Math.max(0, Math.min(ramp.length - 1, 1 + lift + Math.floor(h1(k, seed) * 1.7) + (h1(Math.floor(v * 2.2 + h1(k, seed, 1) * 9), seed, k) > 0.82 ? 1 : 0)))];
};
/** A candle standing on (x, y, z), `h` tall, alight. */
function candle(Y, x, y, z, h, r = 0.045) {
  Y.rod(x, z, y, y + h, r, (a, b) => (b > y + h - 0.09 ? WAX[3] : b < y + 0.07 ? WAX[1] : WAX[2]));
  const e = Math.max(r * 0.7, 0.5 / Y.K);
  Y.box(x - e, x + e, y + h, y + h + 0.075, z - e, z + e, EMBER);
  Y.box(x - e, x + e, y + h + 0.075, y + h + 0.2, z - e, z + e, HEART);
}
/** A rose on a face, open along `out` ('x', 'y' or 'z', signed): `r` metres across half of it. */
function bloom(Y, x, y, z, r, out, seed = 0) {
  const s = out[0] === '-' ? -1 : 1;
  const ax = out[out.length - 1];
  const g = 1 / Y.K;
  const reach = r + g;
  const deep = (v) => (ax === 'x' ? v[0] : ax === 'y' ? v[1] : v[2]) * s;
  Y.form(x - reach, x + reach, y - reach, y + reach, z - reach, z + reach, (a, b, c) => {
    const d = [a - x, b - y, c - z];
    const n = deep(d);
    const o = Math.sqrt(Math.max(0, d[0] * d[0] + d[1] * d[1] + d[2] * d[2] - n * n));
    return n < -g * 0.6 || n > g * (o < r * 0.5 ? 2.4 : 1.2) ? 1 : o - r;
  }, (a, b, c) => {
    const d = [a - x, b - y, c - z];
    const n = deep(d);
    const o = Math.sqrt(Math.max(0, d[0] * d[0] + d[1] * d[1] + d[2] * d[2] - n * n)) / r;
    return o < 0.34 ? ROSE[1] : o < 0.62 ? ROSE[2 + (seed & 1)] : o < 0.86 ? ROSE[3] : ROSE[2];
  });
}

/* ------------------------------------------------------------ piers and columns ------------------------------------------------------------ */

/**
 * A pier of clustered shafts, `w` by `d` metres on the floor and `tall` to its capital. The ribs of the vault spring
 * from it and are cut off a stride out, so that what one looks down on is the star they make.
 */
export function buildPier(seed, w, d, tall = 7, { ribs = 0.9, lit = true, ramp = ASH } = {}) {
  const top = tall + 1.5;
  const Y = yard(8, [-w / 2 - ribs, w / 2 + ribs, 0, top, -d / 2 - ribs, d / 2 + ribs]);
  const stone = ashlar(seed, { w: 1.25, h: 0.75, ramp, j: 0.13 });
  const [hw, hd] = [w / 2, d / 2];
  const inset = (y) => (y < 0.5 ? 0 : y < 0.75 ? 0.14 : y > tall - 0.25 ? 0 : y > tall - 1 ? 0.42 - ((y - tall + 1) / 0.75) * 0.34 : 0.42);
  Y.form(-hw, hw, 0, tall, -hd, hd, (x, y, z) => {
    const i = inset(y);
    const core = Math.max(Math.abs(x) - hw + i, Math.abs(z) - hd + i);
    if (y < 0.75 || y > tall - 0.25) return core;
    // The shafts: one at each corner, one down the middle of each face.
    const r = y > tall - 1 ? 0.24 + i * 0.1 : 0.27 + (Math.abs(y - tall * 0.52) < 0.14 ? 0.07 : 0);
    const c = Math.hypot(Math.abs(x) - hw + 0.34, Math.abs(z) - hd + 0.34) - r;
    const f = Math.min(Math.hypot(x, Math.abs(z) - hd + 0.3), Math.hypot(z, Math.abs(x) - hw + 0.3)) - r;
    return Math.min(core + 0.12, c, f);
  }, (x, y, z) => {
    if (y > tall - 0.25) return ramp[4];
    if (y > tall - 1) {
      // Leaves, curling out under the slab.
      const u = Math.abs(mod(x + z + (y - tall) * 0.3, 0.5) - 0.25);
      return u < 0.08 ? ramp[1] : y > tall - 0.5 ? ramp[4] : ramp[3];
    }
    if (Math.abs(y - tall * 0.52) < 0.14 || (y > 0.5 && y < 0.75)) return ramp[4];
    return y < 0.5 ? ramp[2 + (Math.floor((x + z + 20) / 1.1) & 1)] : stone(x, y, z);
  });
  const slabs = (x, z) => Math.max(Math.abs(x) - hw * 0.62, Math.abs(z) - hd * 0.62);
  Y.form(-hw - ribs, hw + ribs, tall, top, -hd - ribs, hd + ribs, (x, y, z) => {
    const t = (y - tall) / 1.5;
    const far = slabs(x, z) - ribs * 1.25 * t ** 1.7;
    const a = Math.atan2(z / hd, x / hw);
    const rib = Math.abs(mod(a / (Math.PI / 4) + 0.5, 1) - 0.5) * Math.hypot(x, z) * 0.78 < 0.17;
    return far - (rib ? 0.26 : 0.02);
  }, (x, y, z) => {
    const a = Math.atan2(z / hd, x / hw);
    const rib = Math.abs(mod(a / (Math.PI / 4) + 0.5, 1) - 0.5) * Math.hypot(x, z) * 0.78 < 0.17 || Math.hypot(x, z) < 0.3;
    return rib ? ramp[4] : y > top - 0.2 ? ramp[2] : ramp[1 + (Math.floor(y / 0.38) & 1)];
  });
  if (lit) for (const s of [-1, 1]) {
    // An iron bracket on the face that looks south, and one on either hand.
    for (const [x, z] of [[s * 0.3, hd + 0.04], [s * (hw + 0.04), s * 0.1]]) {
      Y.box(x - 0.16, x + 0.16, 2.5, 2.7, z - 0.16, z + 0.16, JET[2]);
      candle(Y, x, 2.7, z, 0.5, 0.07);
    }
  }
  return Y.done();
}

/** The foot of a pier and nothing over it, `w` by `d` metres. */
export function buildPlinth(w, d) {
  const Y = yard(8, [-w / 2, w / 2, 0, 1, -d / 2, d / 2]);
  Y.box(-w / 2, w / 2, 0, 0.5, -d / 2, d / 2, (x, y, z) => ASH[2 + (Math.floor((x + z + 20) / 1.1) & 1)]);
  Y.box(-w / 2 + 0.15, w / 2 - 0.15, 0.5, 0.72, -d / 2 + 0.15, d / 2 - 0.15, ASH[4]);
  return Y.done();
}

/** One of the ballroom's columns: pale marble with a gilded foot and head, a ring of candles burning on the top of it. */
export function buildColumn(seed, r = 0.74, tall = 5.6) {
  const Y = yard(10, [-1.1, 1.1, 0, tall + 0.9, -1.1, 1.1]);
  const w = r + 0.24;
  Y.box(-w, w, 0, 0.3, -w, w, (x, y, z) => (Math.max(Math.abs(x), Math.abs(z)) > w - 0.12 && y > 0.2 ? GILT[3] : JET[2]));
  Y.rod(0, 0, 0.3, 0.45, r + 0.16, GILT);
  Y.rod(0, 0, 0.45, 0.65, r + 0.06, (x) => MARBLE[x < 0 ? 4 : 3]);
  Y.form(-r, r, 0.65, tall - 0.9, -r, r, (x, y, z) => {
    const a = Math.atan2(z, x);
    return Math.hypot(x, z) - (r - (y / tall) * 0.1) + (Math.abs(mod(a * 1.9099, 1) - 0.5) > 0.34 ? 0.1 : 0);
  }, (x, y, z) => {
    const a = Math.atan2(z, x);
    if (Math.abs(mod(a * 1.9099, 1) - 0.5) > 0.34) return MARBLE[1];
    // A grey vein here and there.
    return Math.abs(vnoise(x * 1.1 + z, y * 0.5, seed, 1912) - 0.5) < 0.025 ? MARBLE[1] : MARBLE[3 + (vnoise(x, y * 0.4, z, seed + 1913) > 0.5 ? 1 : 0)];
  });
  Y.rod(0, 0, tall - 0.9, tall - 0.78, r + 0.04, GILT);
  Y.form(-w, w, tall - 0.78, tall - 0.2, -w, w, (x, y, z) => Math.hypot(x, z) - (r * 0.86 + ((y - tall + 0.78) / 0.58) ** 1.6 * 0.3 + (Math.abs(mod(Math.atan2(z, x) * 1.2732, 1) - 0.5) < 0.22 ? 0.09 : 0)), (x, y, z) => (Math.abs(mod(Math.atan2(z, x) * 1.2732, 1) - 0.5) < 0.22 ? GILT[y > tall - 0.42 ? 4 : 3] : GILT[1]));
  Y.box(-w, w, tall - 0.2, tall, -w, w, (x, y, z) => (Math.max(Math.abs(x), Math.abs(z)) > w - 0.12 ? GILT[4] : MARBLE[4]));
  for (let k = 0; k < 8; k++) candle(Y, Math.cos(k * 0.7854) * 0.62, tall, Math.sin(k * 0.7854) * 0.62, 0.28 + h1(k, seed) * 0.26, 0.06);
  Y.ball(0, tall + 0.2, 0, 0.3, 0.3, 0.3, GILT);
  return Y.done();
}

/* ------------------------------------------------------------ the garden ------------------------------------------------------------ */

/** Clipped box with red roses in it, `w` by `d` metres and `tall`. Set end to end it makes a hedge. */
export function buildHedge(seed, w = 2, d = 2, tall = 2.2, roses = 9) {
  const Y = yard(10, [-w / 2 - 0.1, w / 2 + 0.1, 0, tall + 0.2, -d / 2 - 0.1, d / 2 + 0.1]);
  const [hw, hd] = [w / 2, d / 2];
  // Clumps of leaf, three voxels and more across: some stand out a voxel, some are gaps with the dark behind them.
  const clump = (x, y, z) => hash3(Math.floor((x + 9) / 0.31), Math.floor((y + 0.13) / 0.27), Math.floor((z + 9) / 0.31), seed + 1920);
  Y.form(-hw, hw, 0, tall, -hd, hd, (x, y, z) => {
    const c = clump(x, y, z);
    const edge = Math.max(Math.abs(x) - hw, Math.abs(z) - hd, y - tall);
    // The shears take the top edges off.
    const round = Math.max(Math.abs(x) - hw, Math.abs(z) - hd) + (y - tall) + 0.14;
    return Math.max(edge + (c < 0.3 ? 0.12 : 0), round);
  }, (x, y, z) => {
    const c = clump(x, y, z);
    const k = 0.24 + (y / tall) * 0.34 + (c - 0.5) * 0.5 + (y > tall - 0.2 ? 0.16 : 0);
    return toneAt(LEAF, k);
  });
  for (let k = 0; k < roses; k++) {
    const f = Math.floor(h1(k, seed, 1) * 5);
    const u = (h1(k, seed, 2) - 0.5) * 0.84;
    const y = 0.5 + h1(k, seed, 3) * (tall - 0.9);
    const r = 0.13 + h1(k, seed, 4) * 0.07;
    if (f < 2) bloom(Y, u * w, y, hd, r, 'z', k);
    else if (f === 2) bloom(Y, h1(k, seed, 5) > 0.5 ? hw : -hw, y, u * d, r, h1(k, seed, 5) > 0.5 ? 'x' : '-x', k);
    else bloom(Y, u * w, tall, (h1(k, seed, 6) - 0.5) * 0.7 * d, r + 0.02, 'y', k);
  }
  return Y.done();
}

/** Where a hedge ends: a block of it clipped to a pedestal, a ball on top, and a smaller one on that. */
export function buildTopiary(seed, w = 2, tall = 2.2) {
  const s = w / 2;
  const top = tall + (w > 1.5 ? 2.6 : 1.5);
  const R = w > 1.5 ? 0.84 : 0.46;
  const Y = yard(10, [-s - 0.1, s + 0.1, 0, top + 0.3, -s - 0.1, s + 0.1]);
  const clump = (x, y, z) => hash3(Math.floor((x + 9) / 0.31), Math.floor(y / 0.29), Math.floor((z + 9) / 0.31), seed + 1921);
  const leaf = (x, y, z) => toneAt(LEAF, 0.3 + (y / top) * 0.36 + (clump(x, y, z) - 0.5) * 0.46);
  Y.form(-s, s, 0, tall + 0.2, -s, s, (x, y, z) => {
    const out = Math.max(Math.abs(x), Math.abs(z));
    return out - s + (y > tall - 0.24 ? 0.06 + (y - tall + 0.24) * 0.9 : clump(x, y, z) < 0.28 ? 0.1 : 0);
  }, (x, y, z) => (y > tall - 0.34 && y < tall - 0.2 ? LEAF[4] : leaf(x, y, z)));
  const ball = (cy, r) => Y.form(-r, r, cy - r, cy + r, -r, r, (x, y, z) => Math.hypot(x, y - cy, z) - r + (clump(x, y, z) < 0.3 ? 0.1 : 0), leaf);
  ball(tall + 0.1 + R, R);
  if (w > 1.5) ball(tall + 0.02 + R * 2 + 0.36, 0.42);
  for (let k = 0; k < 6; k++) {
    const a = h1(k, seed, 1) * 6.283;
    const e = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
    if (e) bloom(Y, Math.sign(Math.cos(a)) * R * 0.94, tall + 0.1 + R + (h1(k, seed, 2) - 0.5) * R, Math.sin(a) * R * 0.6, 0.13, Math.cos(a) > 0 ? 'x' : '-x', k);
    else bloom(Y, Math.cos(a) * R * 0.6, tall + 0.1 + R + (h1(k, seed, 2) - 0.5) * R, Math.abs(R * 0.94), 0.14, 'z', k);
  }
  return Y.done();
}

/** An iron arch over a gap in a hedge, `span` metres of it, grown through with roses. */
export function buildRoseArch(seed, span = 4) {
  const half = span / 2 + 0.3;
  const tall = 3.9;
  const Y = yard(10, [-half - 0.5, half + 0.5, 0, tall + 1.2, -0.6, 0.6]);
  const curve = (x) => 2.2 + Math.sqrt(Math.max(0, 1 - (x / half) ** 2)) * 1.6;
  for (const z of [-0.36, 0.36]) {
    Y.form(-half - 0.1, half + 0.1, 2, tall + 0.2, z - 0.06, z + 0.06, (x, y) => (Math.abs(x) > half - 0.1 && y < 2.4 ? 0 : 1) * -1 + 0.5 + Math.min(0.5, Math.max(0, Math.abs(y - curve(x)) - 0.09) * 8), JET[3]);
    for (const s of [-1, 1]) Y.box(s * half - 0.06, s * half + 0.06, 0, 2.4, z - 0.06, z + 0.06, JET[3]);
  }
  for (let k = 0; k <= 9; k++) {
    const x = -half + (k / 9) * half * 2;
    Y.bar([x, curve(x), -0.36], [x, curve(x), 0.36], 0.05, JET[4]);
  }
  // Canes and leaves over it, and the roses.
  Y.form(-half - 0.4, half + 0.4, 0, tall + 0.7, -0.6, 0.6, (x, y, z) => {
    const over = Math.abs(x) > half - 0.12 ? Math.hypot(Math.abs(x) - half, z * 0.8) : Math.hypot((y - curve(x)) * 1.1, z * 0.8);
    const c = hash3(Math.floor((x + 9) / 0.3), Math.floor(y / 0.3), Math.floor((z + 9) / 0.3), seed + 1922);
    return over - (y < 1.6 ? 0.1 + y * 0.05 : 0.18) - c * (y < 1.6 ? 0.22 : 0.4);
  }, (x, y, z) => toneAt(LEAF, 0.42 + (hash3(Math.floor((x + 9) / 0.3), Math.floor(y / 0.3), Math.floor((z + 9) / 0.3), seed + 1922) - 0.5) * 0.6 + (y - 2) * 0.1));
  for (let k = 0; k < 17; k++) {
    const x = (h1(k, seed) - 0.5) * 2 * half;
    if (k % 3 === 0) bloom(Y, x, curve(x) + 0.42, (h1(k, seed, 2) - 0.5) * 0.5, 0.17, 'y', k);
    else bloom(Y, x, curve(x) + (h1(k, seed, 1) - 0.4) * 0.4, 0.42, 0.16, 'z', k);
  }
  return Y.done();
}

/* ------------------------------------------------------------ the tables ------------------------------------------------------------ */

/** A high-backed chair at (x, z), its back to `s` (-1 or 1) along x. */
function chair(Y, x, z, s, seed) {
  const w = 0.25;
  const back = x + s * 0.27;
  Y.box(x - 0.24, x + 0.24, 0.46, 0.54, z - w, z + w, OAK[2]);
  Y.box(x - 0.21, x + 0.21, 0.54, 0.62, z - w + 0.04, z + w - 0.04, VELVET[3]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) Y.box(x + a * 0.2 - 0.035, x + a * 0.2 + 0.035, 0, 0.46, z + b * 0.2 - 0.035, z + b * 0.2 + 0.035, OAK[1]);
  Y.box(back - 0.05, back + 0.05, 0.5, 1.5, z - w, z + w, (a, y, b) => {
    const e = Math.abs(b - z);
    if (e > w - 0.07 || y > 1.4) return OAK[3];
    return y < 0.7 ? OAK[1] : e < 0.05 && Math.abs(y - 1.06) < 0.12 ? SILVER[4] : VELVET[2 + (h1(Math.floor(y * 4), seed, Math.floor(b * 5)) > 0.6 ? 1 : 0)];
  });
  for (const b of [-1, 1]) Y.box(back - 0.05, back + 0.05, 1.5, 1.62, z + b * (w - 0.04) - 0.04, z + b * (w - 0.04) + 0.04, SILVER[4]);
  Y.box(back - 0.05, back + 0.05, 1.5, 1.58, z - 0.1, z + 0.1, OAK[4]);
}
/** A place laid at (x, z) for whoever sits on side `s`. */
function place(Y, x, z, s, seed) {
  const top = 1;
  Y.rod(x, z, top, top + 0.05, 0.17, (a, b, c) => (Math.hypot(a - x, c - z) > 0.12 ? SILVER[4] : SILVER[2]));
  if (h1(1, seed) > 0.24) Y.form(x - 0.08, x + 0.08, top + 0.05, top + 0.24, z - 0.08, z + 0.08, (a, y, b) => Math.hypot(a - x, b - z) - (top + 0.25 - y) * 0.42, VELVET[4]);
  for (const b of [-0.22, 0.22]) Y.box(x - 0.1, x + 0.1, top, top + 0.04, z + b - 0.02, z + b + 0.02, SILVER[3]);
  // The glass, a hand's breadth on, and what is in it.
  const [gx, gz] = [x - s * 0.25, z + 0.13];
  Y.box(gx - 0.05, gx + 0.05, top, top + 0.04, gz - 0.05, gz + 0.05, SILVER[2]);
  Y.box(gx - 0.02, gx + 0.02, top + 0.04, top + 0.14, gz - 0.02, gz + 0.02, SILVER[3]);
  Y.box(gx - 0.065, gx + 0.065, top + 0.14, top + 0.3, gz - 0.065, gz + 0.065, (a, y, b) => (y > top + 0.24 && Math.max(Math.abs(a - gx), Math.abs(b - gz)) < 0.045 ? VELVET[2] : SILVER[4]));
}
/** A branched candlestick standing on (x, y, z), `h` tall to its middle candle. */
function branches(Y, x, y, z, h, arms = 4, reach = 0.3, ramp = SILVER) {
  Y.rod(x, z, y, y + 0.06, 0.15, ramp[2]);
  Y.rod(x, z, y + 0.06, y + 0.12, 0.09, ramp[4]);
  Y.rod(x, z, y + 0.12, y + h - 0.2, 0.035, ramp);
  Y.ball(x, y + h * 0.4, z, 0.075, 0.075, 0.075, ramp);
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * Math.PI * 2 + 0.5;
    const [ax, az] = [x + Math.cos(a) * reach, z + Math.sin(a) * reach];
    Y.bar([x, y + h * 0.46, z], [ax, y + h * 0.42, az], 0.03, ramp[3]);
    Y.bar([ax, y + h * 0.42, az], [ax, y + h * 0.62, az], 0.03, ramp[4]);
    Y.rod(ax, az, y + h * 0.62, y + h * 0.62 + 0.05, 0.075, ramp[4]);
    candle(Y, ax, y + h * 0.62 + 0.05, az, 0.2 + h1(k, Math.round(x * 9 + z * 7)) * 0.08);
  }
  Y.rod(x, z, y + h - 0.2, y + h - 0.15, 0.075, ramp[4]);
  candle(Y, x, y + h - 0.15, z, 0.3);
}

/** Two metres of a table four across with its chairs, laid for six: `kind` 0 candles, 1 the roast, 2 fruit, 3 the pie and the ewers. Runs along z. */
export function buildFeast(kind, seed = kind) {
  const Y = yard(16, [-2, 2, 0, 2.5, -1, 1]);
  const top = 1;
  // The cloth and what it hangs over.
  Y.box(-0.86, 0.86, 0, 0.9, -0.8, -0.66, (x, y) => (Math.abs(Math.abs(x) - 0.5) < 0.1 || y > 0.76 ? OAK[1] : 0));
  Y.box(-0.86, 0.86, 0, 0.9, 0.66, 0.8, (x, y) => (Math.abs(Math.abs(x) - 0.5) < 0.1 || y > 0.76 ? OAK[1] : 0));
  Y.box(-1, 1, 0.9, top, -1, 1, (x, y, z) => {
    const e = Math.abs(x);
    if (e < 0.34) return e > 0.27 ? SILVER[3] : VELVET[2 + (Math.floor((z + 4) / 0.5) & 1)];
    return e > 0.93 ? LINEN[5] : LINEN[4];
  });
  for (const s of [-1, 1]) Y.form(s < 0 ? -1.07 : 0.99, s < 0 ? -0.99 : 1.07, 0.3, 0.98, -1, 1, (x, y, z) => 0.46 + Math.abs(mod(z, 0.5) - 0.25) * 0.36 - y, (x, y, z) => {
    const hem = y - 0.46 - Math.abs(mod(z, 0.5) - 0.25) * 0.36;
    return hem < 0.075 ? SILVER[4] : hem < 0.14 ? VELVET[3] : Math.sin(z * 25) > 0.4 ? LINEN[2] : LINEN[3];
  });
  for (const s of [-1, 1]) for (const z of [-0.667, 0, 0.667]) {
    const k = Math.round(z * 3 + s * 7) + seed * 11;
    // One of them has been pushed back, and left so.
    chair(Y, s * (1.42 + (h1(k, 3) > 0.8 ? 0.2 : 0)), z, s, k);
    place(Y, s * 0.68, z, s, k);
  }
  const plate = (x, z, r, c = SILVER) => { Y.form(x - r, x + r, top, top + 0.08, z - r * 1.3, z + r * 1.3, (a, y, b) => Math.hypot((a - x) / r, (b - z) / (r * 1.3)) - 1, (a, y, b) => (Math.hypot((a - x) / r, (b - z) / (r * 1.3)) > 0.82 ? c[4] : c[2])); };
  const apple = (x, y, z, r, c) => Y.ball(x, y, z, r, r, r, c);
  if (kind === 0) {
    branches(Y, 0, top, 0, 1.24, 6, 0.38);
    for (let k = 0; k < 6; k++) bloom(Y, Math.cos(k * 1.05) * 0.24, top + 0.06, Math.sin(k * 1.05) * 0.24, 0.08, 'y', k);
    for (const z of [-0.72, 0.72]) { plate(0, z, 0.2); for (let k = 0; k < 5; k++) apple(Math.cos(k * 1.3) * 0.1, top + 0.13, z + Math.sin(k * 1.3) * 0.13, 0.065, k % 2 ? VELVET[4] : GILT[3]); }
  } else if (kind === 1) {
    // A boar, whole, an apple in it.
    plate(0, 0.05, 0.4);
    Y.ball(0, top + 0.25, 0.12, 0.23, 0.2, 0.36, (x, y, z) => (mod(z * 3 + x * 2, 0.5) < 0.12 ? COPPER[1] : COPPER[2]));
    Y.ball(0, top + 0.27, -0.28, 0.15, 0.14, 0.17, COPPER[2]);
    Y.box(-0.07, 0.07, top + 0.17, top + 0.29, -0.52, -0.38, COPPER[1]);
    apple(0, top + 0.15, -0.5, 0.065, ROSE[3]);
    for (const s of [-1, 1]) { Y.box(s * 0.12 - 0.035, s * 0.12 + 0.035, top + 0.38, top + 0.5, -0.3, -0.22, COPPER[1]); Y.box(s * 0.09 - 0.02, s * 0.09 + 0.02, top + 0.2, top + 0.32, -0.48, -0.42, BONE[5]); }
    for (let k = 0; k < 7; k++) apple(Math.cos(k * 0.9) * 0.32, top + 0.12, 0.05 + Math.sin(k * 0.9) * 0.42, 0.06, k % 3 ? LEAF[4] : GILT[4]);
    for (const z of [-0.84, 0.84]) branches(Y, 0, top, z, 0.66, 0);
  } else if (kind === 2) {
    // Fruit, piled on a foot of silver.
    Y.rod(0, 0, top, top + 0.3, 0.06, SILVER);
    Y.rod(0, 0, top + 0.28, top + 0.36, 0.36, SILVER[4]);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 9 - r * 2; k++) {
      const a = (k / (9 - r * 2)) * 6.283 + r;
      apple(Math.cos(a) * (0.27 - r * 0.075), top + 0.42 + r * 0.115, Math.sin(a) * (0.27 - r * 0.075), 0.085, pick([VELVET[3], ROSE[3], GILT[3], LEAF[4], 0x4c2a5c, 0x6a3a7a], k + r * 10, seed));
    }
    for (const [x, z] of [[-0.12, -0.7], [0.14, -0.6], [0.02, 0.74]]) {
      Y.rod(x, z, top, top + 0.24, 0.09, (a, y) => (y > top + 0.17 ? SILVER[3] : 0x5a0c1c));
      Y.rod(x, z, top + 0.24, top + 0.46, 0.035, SILVER[3]);
      Y.box(x - 0.04, x + 0.04, top + 0.46, top + 0.53, z - 0.04, z + 0.04, SILVER[5]);
    }
    branches(Y, 0, top, 0.42, 0.66, 0);
  } else {
    plate(0, -0.32, 0.32);
    Y.rod(0, -0.32, top + 0.06, top + 0.27, 0.27, (x, y, z) => (y > top + 0.2 ? (mod(Math.atan2(z + 0.32, x) * 1.9, 1) < 0.16 ? COPPER[1] : GILT[3]) : GILT[2]));
    Y.ball(0, top + 0.3, -0.32, 0.07, 0.07, 0.07, ROSE[3]);
    for (const [x, z, h] of [[-0.12, 0.2, 0.44], [0.15, 0.36, 0.36]]) {
      Y.rod(x, z, top, top + h * 0.6, 0.11, SILVER, 0.08);
      Y.rod(x, z, top + h * 0.6, top + h, 0.05, SILVER[4], 0.08);
      Y.bar([x + 0.08, top + h * 0.9, z], [x + 0.17, top + h * 0.5, z], 0.025, SILVER[5]);
    }
    // A glass that went over, and has not been wiped up.
    Y.form(-0.6, 0, top, top + 0.02 + 1 / 16, 0.4, 0.95, (x, y, z) => Math.hypot((x + 0.32) / 0.26, (z - 0.7) / 0.2) - 0.8 - vnoise(x * 9, z * 9, seed, 1923) * 0.4, VELVET[2]);
    branches(Y, 0, top, 0.76, 0.8, 0);
  }
  return Y.done();
}

/** The end of such a table: a metre of it, the cloth hanging square, and an armchair drawn up. The chair is at -z. */
export function buildTableHead(seed = 1) {
  const Y = yard(16, [-2, 2, 0, 2.5, -0.5, 0.5]);
  Y.box(-1, 1, 0.9, 1, 0, 0.5, (x) => (Math.abs(x) < 0.34 ? (Math.abs(x) > 0.27 ? SILVER[3] : VELVET[2]) : LINEN[4]));
  Y.form(-1.04, 1.04, 0.3, 1, -0.07, 0.02, (x, y) => 0.46 + Math.abs(mod(x, 0.5) - 0.25) * 0.36 - y, (x, y) => (y - 0.46 - Math.abs(mod(x, 0.5) - 0.25) * 0.36 < 0.08 ? SILVER[4] : Math.sin(x * 25) > 0.4 ? LINEN[2] : LINEN[3]));
  for (const s of [-1, 1]) Y.box(s < 0 ? -1.07 : 1, s < 0 ? -1 : 1.07, 0.5, 0.98, 0, 0.5, LINEN[3]);
  // The chair, broader and higher than the rest.
  const z = -0.24;
  Y.box(-0.36, 0.36, 0.46, 0.62, z - 0.22, z + 0.2, (x, y) => (y > 0.54 ? VELVET[3] : OAK[2]));
  for (const a of [-1, 1]) for (const b of [-1, 1]) Y.box(a * 0.32 - 0.045, a * 0.32 + 0.045, 0, 0.46, z + b * 0.17 - 0.045, z + b * 0.17 + 0.045, OAK[1]);
  for (const s of [-1, 1]) Y.box(s * 0.36 - 0.05, s * 0.36 + 0.05, 0.62, 0.86, z - 0.2, z + 0.16, OAK[3]);
  Y.form(-0.42, 0.42, 0.5, 2.2, z - 0.26, z - 0.16, (x, y) => y - 2.1 + Math.abs(x) ** 1.5 * 1.1, (x, y) => (Math.abs(x) > 0.3 || y > 1.8 ? OAK[3] : Math.hypot(x, y - 1.36) < 0.13 ? SILVER[4] : VELVET[2 + (h1(Math.floor(y * 4), seed, Math.floor(x * 5)) > 0.55 ? 1 : 0)]));
  for (const s of [-1, 1]) Y.ball(s * 0.38, 1.9, z - 0.2, 0.08, 0.12, 0.08, SILVER);
  place(Y, 0, 0.2, 1, seed);
  Y.ball(0, 2.16, z - 0.2, 0.09, 0.14, 0.08, SILVER);
  return Y.done();
}

/* ------------------------------------------------------------ candles ------------------------------------------------------------ */

/** Candles stood on the floor in their own wax, `n` of them. */
export function buildCandles(seed, n = 7, w = 0.55) {
  const Y = yard(16, [-w - 0.2, w + 0.2, 0, 1.1, -w - 0.2, w + 0.2]);
  const at = Array.from({ length: n }, (_, k) => {
    const a = k * 2.4 + h1(k, seed) * 0.8;
    const o = k ? w * Math.sqrt(k / n) : 0;
    return [Math.cos(a) * o, Math.sin(a) * o, k ? 0.12 + h1(k, seed, 1) * 0.42 : 0.72, 0.055 + h1(k, seed, 2) * 0.035];
  });
  Y.form(-w - 0.2, w + 0.2, 0, 0.13, -w - 0.2, w + 0.2, (x, y, z) => Math.min(...at.map(([a, b]) => Math.hypot(x - a, z - b))) - 0.17 + y * 0.7, (x, y) => (y > 0.07 ? WAX[2] : WAX[1]));
  for (const [x, z, h, r] of at) {
    candle(Y, x, 0.06, z, h, r);
    // A run of it down one side.
    Y.box(x + r - 0.03, x + r + 0.035, 0.06, 0.06 + h * 0.7, z - 0.03, z + 0.03, WAX[3]);
  }
  return Y.done();
}

/** A silver candlestick as tall as a man, seven branches to it. */
export function buildCandelabrum(seed = 1, ramp = SILVER) {
  const Y = yard(16, [-0.75, 0.75, 0, 2.6, -0.75, 0.75]);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.52;
    Y.bar([0, 0.34, 0], [Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42], 0.055, ramp[2]);
    Y.ball(Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42, 0.08, 0.07, 0.08, ramp);
  }
  Y.rod(0, 0, 0.3, 1.9, 0.05, ramp);
  for (const [y, r] of [[0.36, 0.13], [0.9, 0.1], [1.4, 0.12]]) Y.ball(0, y, 0, r, r * 0.8, r, ramp);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * 6.283;
    const r = k % 2 ? 0.58 : 0.4;
    const y = k % 2 ? 1.62 : 1.8;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    Y.bar([0, 1.4, 0], [x * 0.8, y - 0.22, z * 0.8], 0.035, ramp[3]);
    Y.bar([x * 0.8, y - 0.22, z * 0.8], [x, y, z], 0.035, ramp[4]);
    Y.rod(x, z, y, y + 0.06, 0.09, ramp[4]);
    candle(Y, x, y + 0.06, z, 0.22 + h1(k, seed) * 0.12, 0.05);
  }
  Y.rod(0, 0, 1.9, 1.97, 0.1, ramp[4]);
  candle(Y, 0, 1.97, 0, 0.36, 0.055);
  return Y.done();
}

/** An iron bracket for three candles, against a wall: its back is to -z, at the height it is put. */
export function buildSconce(seed = 1) {
  const Y = yard(16, [-0.5, 0.5, -0.5, 0.75, 0, 0.6]);
  Y.form(-0.2, 0.2, -0.45, 0.45, 0, 0.09, (x, y) => Math.abs(x) - 0.17 + Math.max(0, Math.abs(y) - 0.24) * 0.8, (x, y) => (Math.abs(x) < 0.05 && Math.abs(y) < 0.2 ? ROSE[2] : JET[3]));
  Y.bar([0, -0.05, 0.06], [0, 0, 0.36], 0.04, JET[4]);
  for (const s of [-1, 1]) Y.bar([0, 0, 0.32], [s * 0.36, 0.08, 0.3], 0.035, JET[4]);
  for (const [x, y] of [[-0.36, 0.08], [0, 0.04], [0.36, 0.08]]) {
    Y.rod(x, 0.33, y, y + 0.06, 0.1, JET[4]);
    candle(Y, x, y + 0.06, 0.33, 0.24 + h1(Math.round(x * 9), seed) * 0.12, 0.055);
  }
  return Y.done();
}

/** An iron wheel of candles on its chain, `r` across: it hangs from y 0. A smaller wheel hangs over it, and the thorn of the house round both. */
export function buildWheel(seed = 1, r = 1.5, n = 16) {
  const Y = yard(12, [-r - 0.4, r + 0.4, -3.2, 0, -r - 0.4, r + 0.4]);
  const hang = (R, y, m) => {
    Y.ring(0, y, 0, R, 0.09, (x, b, z) => (Math.abs(mod(Math.atan2(z, x) * m * 0.3183, 1) - 0.5) < 0.12 ? JET[5] : JET[3]), 0.11);
    for (let k = 0; k < m; k++) {
      const a = (k / m) * 6.283;
      const [x, z] = [Math.cos(a) * R, Math.sin(a) * R];
      Y.rod(x, z, y + 0.1, y + 0.18, 0.12, JET[4]);
      candle(Y, x, y + 0.18, z, 0.22 + h1(k, seed) * 0.14, 0.06);
      // Thorns under the rim.
      if (k % 2) Y.bar([x, y - 0.08, z], [x * 1.12, y - 0.28, z * 1.12], 0.04, JET[4]);
    }
  };
  hang(r, -2.7, n);
  hang(r * 0.5, -1.9, Math.round(n / 2));
  for (let k = 0; k < 4; k++) {
    const a = k * 1.571 + 0.785;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    Y.bar([c * r, -2.66, s * r], [c * r * 0.5, -1.92, s * r * 0.5], 0.04, JET[4]);
    Y.bar([c * r * 0.5, -1.88, s * r * 0.5], [0, -0.9, 0], 0.04, JET[4]);
    Y.bar([c * r, -2.7, s * r], [0, -2.76, 0], 0.045, JET[3]);
  }
  Y.ball(0, -2.76, 0, 0.17, 0.2, 0.17, JET);
  Y.ball(0, -0.9, 0, 0.14, 0.14, 0.14, JET);
  for (let y = -0.8; y < 0; y += 0.22) Y.box(-0.045 - (Math.round(y * 9) % 2 ? 0.05 : 0), 0.045 + (Math.round(y * 9) % 2 ? 0.05 : 0), y, y + 0.18, -0.045, 0.045, JET[4]);
  return Y.done();
}

/** The ballroom's own light: silver and glass in four tiers, five metres across, and a hundred candles. Hangs from y 0. */
export function buildCrystal(seed = 1, r = 2.4) {
  const deep = 4.6;
  const Y = yard(10, [-r - 0.3, r + 0.3, -deep, 0, -r - 0.3, r + 0.3]);
  const tiers = [[r, -3.3, 24], [r * 0.72, -2.5, 18], [r * 0.46, -1.8, 12], [r * 0.22, -1.2, 6]];
  tiers.forEach(([R, y, n], t) => {
    Y.ring(0, y, 0, R, 0.075, (x, b, z) => GILT[mod(Math.atan2(z, x) * n * 0.1592, 1) < 0.5 ? 4 : 3], 0.075);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283 + t * 0.2;
      const [x, z] = [Math.cos(a) * R, Math.sin(a) * R];
      candle(Y, x, y + 0.08, z, 0.2, 0.05);
      // Drops of glass under every candle, and strings of them up to the next ring.
      Y.box(x - 0.05, x + 0.05, y - 0.32 - (k % 3) * 0.1, y - 0.08, z - 0.05, z + 0.05, k % 2 ? 0xcfe2ff | GLOW : SILVER[5]);
      const up = tiers[t + 1] || [0.06, -0.5];
      if (k % 2 === 0) for (let i = 1; i < 7; i++) {
        const f = i / 7;
        const g = R + (up[0] - R) * f;
        const b = y + (up[1] - y) * f - Math.sin(f * 3.14) * 0.24;
        Y.box(Math.cos(a) * g - 0.05, Math.cos(a) * g + 0.05, b - 0.05, b + 0.05, Math.sin(a) * g - 0.05, Math.sin(a) * g + 0.05, i % 3 === 0 ? 0xe4eeff | GLOW : SILVER[4]);
      }
    }
    for (let k = 0; k < 6; k++) Y.bar([Math.cos(k * 1.047) * R, y, Math.sin(k * 1.047) * R], [0, y + 0.16, 0], 0.05, GILT[3]);
  });
  Y.rod(0, 0, -3.5, 0, 0.09, GILT);
  // The bowl of drops at the foot of it.
  for (let k = 0; k < 40; k++) {
    const a = k * 2.4;
    const o = Math.sqrt(k / 40) * 1.1;
    const y = -3.4 - Math.sqrt(Math.max(0, 1.21 - o * o)) * 0.95;
    Y.box(Math.cos(a) * o - 0.05, Math.cos(a) * o + 0.05, y - 0.1, y + 0.1, Math.sin(a) * o - 0.05, Math.sin(a) * o + 0.05, k % 3 ? SILVER[5] : 0xd8e6ff | GLOW);
  }
  Y.ball(0, -4.35, 0, 0.16, 0.2, 0.16, GILT);
  return Y.done();
}

/* ------------------------------------------------------------ on the walls: backs to -z ------------------------------------------------------------ */

/** A clustered shaft against a wall, `tall` to its capital, the first of a rib leaning out over the room. */
export function buildShaft(seed, tall = 5.4, ramp = ASH) {
  const Y = yard(9, [-0.95, 0.95, 0, tall + 1.3, -0.35, 1.5]);
  const stone = ashlar(seed, { w: 1.3, h: 0.72, ramp, j: 0.12 });
  Y.box(-0.72, 0.72, 0, 0.5, -0.35, 0.72, (x) => ramp[x < 0 ? 3 : 2]);
  Y.box(-0.62, 0.62, 0.5, 0.68, -0.35, 0.62, ramp[4]);
  Y.form(-0.6, 0.6, 0.68, tall, -0.35, 0.62, (x, y, z) => {
    const band = Math.abs(y - 2.1) < 0.12 ? 0.07 : 0;
    return Math.min(Math.hypot(Math.abs(x) - 0.36, z - 0.06) - 0.2, Math.hypot(x, z - 0.2) - 0.3, z + 0.02) - band;
  }, (x, y, z) => (Math.abs(y - 2.1) < 0.12 ? ramp[4] : stone(x, y, z)));
  Y.form(-0.8, 0.8, tall - 0.7, tall, -0.35, 0.86, (x, y, z) => Math.max(Math.abs(x) - 0.44 - (y - tall + 0.7) * 0.4, z - 0.42 - (y - tall + 0.7) * 0.5), (x, y) => (Math.abs(mod(x + (y - tall) * 0.3, 0.36) - 0.18) < 0.06 ? ramp[1] : y > tall - 0.35 ? ramp[4] : ramp[3]));
  Y.box(-0.86, 0.86, tall, tall + 0.2, -0.35, 0.92, ramp[4]);
  // The rib, cut off a stride out.
  Y.form(-0.3, 0.3, tall + 0.2, tall + 1.3, -0.35, 1.5, (x, y, z) => Math.max(Math.abs(x) - 0.24 + (z > 0.9 ? 0 : 0), z - 0.45 - ((y - tall - 0.2) / 1.1) ** 1.8 * 1, (y - tall - 0.2) * 0.62 - 0.5 - z), (x) => (Math.abs(x) < 0.1 ? ramp[4] : ramp[2]));
  return Y.done();
}

/** What a pane is lit with: the moon behind plain glass, or a colour of the chapel's. */
const PANES = [[0x6f9ade, 0x5a82c8, 0x89b0ea, 0x4c70b4], [0xa8283c, 0x5a3c9c, 0xc8862c, 0x3a64b0], [0x5c86b4, 0xa8283c, 0x4a6ca0, 0x7aa0cc]];
/** A lancet window with the moon behind it, from the sill up. `kind` 0 plain, 1 stained, 2 plain with the house's rose in it. */
export function buildLancet(kind = 0, seed = 1, tall = 4.6) {
  const Y = yard(10, [-1.2, 1.2, 0, tall + 0.3, -0.3, 0.42]);
  const w = 0.82;
  const spring = tall - 1.5;
  // Inside of a pointed arch: two circles, each struck from the other side.
  const inside = (x, y, g) => (y < spring ? Math.abs(x) - w + g : Math.hypot(Math.abs(x) + w * 0.9, y - spring) - w * 1.9 + g);
  Y.form(-1.2, 1.2, 0.5, tall + 0.3, -0.3, 0.28, (x, y) => Math.max(inside(x, y, -0.3), 0.6 - y), (x, y, z) => {
    if (inside(x, y, 0) < 0 && y > 0.8) return CUT;
    const e = inside(x, y, 0);
    return e < 0.1 ? ASH[4] : e < 0.2 ? ASH[2] : ASH[3];
  });
  Y.box(-1.16, 1.16, 0.5, 0.8, -0.3, 0.42, (x, y) => (y > 0.7 ? ASH[5] : ASH[3]));
  const pane = PANES[kind];
  Y.form(-w, w, 0.8, tall, -0.24, -0.04, (x, y, z) => inside(x, y, 0), (x, y, z) => {
    if (z < -0.14) return pane[3] | GLOW;
    const rose = kind ? Math.hypot(x, y - spring + 0.1) : 9;
    if (Math.abs(x) < 0.05 && rose > 0.6) return JET[1];
    if (Math.abs(rose - 0.55) < 0.06) return JET[1];
    if (rose < 0.55) return (rose < 0.18 ? 0xffc0a0 : rose < 0.34 ? 0xd83048 : 0x9c1428) | GLOW;
    // Tall panes, a bar across at every ell.
    const v = Math.floor(y / 0.7);
    if (mod(y, 0.7) < 0.1 || Math.abs(Math.abs(x) - 0.45) < 0.05) return JET[1];
    return pane[Math.floor(h1(v * 2 + (Math.abs(x) > 0.45 ? 1 : 0), kind === 1 ? seed : seed + (x > 0 ? 3 : 0)) * (kind === 1 ? 4 : 3))] | GLOW;
  });
  return Y.done();
}

/** Cloth hung from a rod, its emblem worked in silver: 0 the house's crescent and thorns, 1 a chalice, 2 a rose, 3 a hound. `tall` metres of it, hung from y 0. */
export function buildBanner(kind = 0, seed = 1, w = 1.5, tall = 3.8) {
  const Y = yard(12, [-w / 2 - 0.25, w / 2 + 0.25, -tall - 0.1, 0.25, -0.1, 0.32]);
  const cloth = [VELVET, JET, VELVET, JET][kind];
  Y.bar([-w / 2 - 0.12, 0, 0.1], [w / 2 + 0.12, 0, 0.1], 0.05, SILVER[2]);
  for (const s of [-1, 1]) Y.ball(s * (w / 2 + 0.16), 0, 0.1, 0.08, 0.08, 0.08, SILVER);
  const ground = kind === 1 ? 2 : 2;
  const mark = (x, y) => {
    const v = y + tall * 0.42;
    const r = Math.hypot(x, v);
    if (kind === 0) {
      // A crescent, its horns up, in a ring of eight thorns.
      const t = Math.abs(mod(Math.atan2(v, x) * 1.2732, 1) - 0.5);
      return (r < 0.36 && Math.hypot(x, v - 0.16) > 0.29) || (r > 0.44 && r < 0.6 - t * 0.5) || Math.abs(r - 0.46) < 0.035;
    }
    if (kind === 1) return (v > 0 && v < 0.4 && Math.abs(x) < 0.3 - Math.max(0, 0.24 - v) * 0.8) || (Math.abs(x) < 0.05 && v > -0.3 && v < 0.1) || (v < -0.24 && v > -0.36 && Math.abs(x) < 0.22);
    if (kind === 2) return r < 0.4 && Math.abs(mod(r * 7 + Math.atan2(v, x) * 0.9, 1) - 0.5) > 0.16;
    // A hound, running.
    return (Math.abs(v) < 0.13 && Math.abs(x) < 0.36) || (v > 0 && v < 0.24 && x > 0.24 && x < 0.52) || (v < -0.1 && v > -0.42 && Math.abs(Math.abs(x) - 0.3 - v * 0.2) < 0.055) || (v > 0.02 && v < 0.16 && x < -0.32 && x > -0.56);
  };
  Y.form(-w / 2, w / 2, -tall, 0, -0.05, 0.32, (x, y, z) => {
    const cutAt = -tall + (0.5 - Math.abs(Math.abs(x) - w / 4) / (w / 2)) * 0.9;
    return y < cutAt - 0.34 ? 1 : Math.abs(z - 0.1 - Math.sin(x * 7 + y * 0.7) * 0.045 * Math.min(1, -y)) - 0.05;
  }, (x, y) => {
    const e = w / 2 - Math.abs(x);
    const low = y - (-tall + (0.5 - Math.abs(Math.abs(x) - w / 4) / (w / 2)) * 0.9 - 0.34);
    if (e < 0.075 || low < 0.09) return SILVER[4];
    if (e < 0.16 || low < 0.2) return cloth[1];
    if (mark(x, y)) return kind === 2 ? ROSE[y * 9 % 2 < -1 ? 2 : 3] : SILVER[4];
    return cloth[ground + (Math.sin(x * 7 + y * 0.7) > 0.3 ? 1 : 0)];
  });
  return Y.done();
}

/** A tapestry, three metres and a half across: 0 riders and hounds under a moon after a white stag, 1 the castle on its hill before it sank. Hung from y 0. */
export function buildTapestry(kind = 0) {
  const [w, tall] = [1.8, 2.7];
  const Y = yard(12, [-w - 0.2, w + 0.2, -tall - 0.2, 0.15, -0.05, 0.25]);
  Y.bar([-w - 0.12, 0.02, 0.08], [w + 0.12, 0.02, 0.08], 0.05, GILT[3]);
  const NIGHT = [0x14182a, 0x1c2438, 0x263248];
  const pic = (x, y) => {
    const v = y + tall;
    const hill = 0.75 + Math.sin(x * 1.3) * 0.16;
    if (Math.hypot(x - 0.95, v - 2.05) < 0.27) return LINEN[3];
    if (kind === 0) {
      // Trunks, then the ones that run between them.
      const [sx, sv] = [x + 0.95, v - 0.98];
      if ((Math.abs(sx) < 0.24 && Math.abs(sv) < 0.11) || (Math.abs(sx + 0.24 + sv * 0.2) < 0.07 && sv > 0 && sv < 0.32) || (sv < -0.06 && sv > -0.34 && Math.abs(Math.abs(sx) - 0.18) < 0.045) || (sv > 0.3 && sv < 0.58 && Math.abs(Math.abs(sx + 0.3) - (sv - 0.3) * 0.7 - 0.03) < 0.04)) return LINEN[5];
      const [rx, rv] = [x - 0.75, v - 1.06];
      if (Math.abs(rx) < 0.1 && rv > 0.1 && rv < 0.44) return VELVET[4];
      if (Math.hypot(rx, rv - 0.52) < 0.085) return LINEN[3];
      if ((Math.abs(rx) < 0.3 && Math.abs(rv) < 0.14) || (Math.abs(rx + 0.34 - rv * 0.3) < 0.08 && rv > 0 && rv < 0.36) || (rv < -0.06 && rv > -0.42 && Math.abs(Math.abs(rx) - 0.22) < 0.05)) return JET[0];
      for (const hx of [-0.3, 0.1]) if ((Math.abs(x - hx) < 0.17 && Math.abs(v - 0.74) < 0.055) || (Math.abs(x - hx + 0.17) < 0.06 && Math.abs(v - 0.82) < 0.055) || (v < 0.72 && v > 0.55 && Math.abs(Math.abs(x - hx) - 0.12) < 0.035)) return COPPER[3];
      if (v > hill - 0.1 && Math.abs(mod(x + 0.3, 0.72) - 0.36) < 0.05) return OAK[3];
      if (v > 1.7 && vnoise(x * 3, v * 3, 4, 1931) > 0.5) return LEAF[3];
    } else {
      const t = Math.abs(x + 0.35);
      if (v > hill && ((t < 0.62 && v < 1.4) || (t < 0.2 && v < 2.2) || (Math.abs(t - 0.56) < 0.13 && v < 1.86) || (t < 0.2 - (v - 2.2) * 0.6 && v < 2.5))) return v > 1 && mod(x * 6, 1) < 0.24 && mod(v * 3.4, 1) < 0.4 ? 0xffc860 : JET[t < 0.2 ? 4 : 3];
    }
    if (v < hill) return LEAF[v < hill - 0.14 ? 2 + (Math.floor(x * 3 + v * 5) & 1) : 4];
    return NIGHT[Math.min(2, Math.floor((tall - v) * 0.9 + 0.3))];
  };
  Y.form(-w, w, -tall, 0, -0.05, 0.25, (x, y, z) => Math.abs(z - 0.08 - Math.sin(x * 5) * 0.03) - 0.05, (x, y) => {
    const e = Math.min(w - Math.abs(x), -y, y + tall);
    if (e < 0.08) return GILT[3];
    if (e < 0.24) return mod(x + y, 0.3) < 0.13 ? ROSE[2] : VELVET[1];
    return e < 0.29 ? GILT[4] : pic(x, y);
  });
  for (let k = 0; k <= 12; k++) Y.box(-w + (k / 12) * w * 2 - 0.05, -w + (k / 12) * w * 2 + 0.05, -tall - 0.16, -tall, 0.04, 0.13, GILT[k % 2 ? 4 : 2]);
  return Y.done();
}

/** Someone of the house in a gilded frame, painted against the dark. Its middle is at y 0. */
export function buildPortrait(seed) {
  const [w, tall] = [0.72, 0.95];
  const Y = yard(18, [-w - 0.1, w + 0.1, -tall - 0.1, tall + 0.24, 0, 0.2]);
  const coat = pick([VELVET, JET, [0, 0x1c2a3c, 0x2a4058, 0x3a5878, 0x4c7090], [0, 0x2c1c38, 0x44285a, 0x5c3a78, 0x7c5498]], seed, 5);
  const hair = pick([JET[1], 0xd0c8c0, 0x6a2c18, OAK[2], 0xe8e0d8], seed, 7);
  const lady = h1(seed, 9) > 0.5;
  Y.form(-w, w, -tall, tall, 0, 0.16, () => -1, (x, y, z) => {
    const e = Math.min(w - Math.abs(x), tall - Math.abs(y));
    if (e < 0.17) return z > (e < 0.06 || e > 0.12 ? 0.1 : 0.16) ? 0 : GILT[e < 0.06 ? 2 : e < 0.12 ? (mod(x * 5 + y * 5, 1) < 0.3 ? 3 : 4) : 1];
    if (z > 0.07) return 0;
    const [fx, fy] = [x - 0.02, y - 0.24];
    const face = Math.hypot(fx / 0.15, fy / 0.2);
    if (Math.abs(fy - 0.02) < 0.028 && Math.abs(Math.abs(fx) - 0.062) < 0.03) return seed % 4 === 0 ? 0xc02030 : JET[0];
    if (Math.abs(fy + 0.1) < 0.025 && Math.abs(fx) < 0.05) return VELVET[3];
    if (face < 1 && !(fy > 0.11)) return fx > 0.06 ? 0xb8a49c : 0xe4d6cc;
    if (Math.hypot(fx / 0.21, (fy - 0.04) / (lady ? 0.27 : 0.22)) < 1 || (lady && Math.abs(Math.abs(fx) - 0.17) < 0.055 && fy < 0 && fy > -0.34)) return hair;
    if (Math.abs(fx) < 0.055 && y > -0.12 && y < 0.1) return 0xc8b8ae;
    if (y < 0.02 && Math.abs(fx) < 0.2 + (0.02 - y) * 0.75) {
      if (y > -0.14 && Math.abs(fx) < 0.18) return LINEN[4];
      if (Math.hypot(fx, y + 0.3) < 0.055) return ROSE[3];
      return Math.abs(fx) < 0.05 ? coat[4] : coat[fx > 0.12 ? 2 : 3];
    }
    return y > 0.2 ? 0x4a3a34 : y > -0.3 ? 0x3c3030 : 0x2e2628;
  });
  Y.ball(0, tall + 0.08, 0.08, 0.13, 0.12, 0.08, GILT);
  for (const s of [-1, 1]) Y.box(s * 0.2 - 0.09, s * 0.2 + 0.09, tall, tall + 0.09, 0, 0.14, GILT[3]);
  return Y.done();
}

/** A looking-glass in a gilded frame as tall as a door and half as tall again; what is in it is not this room. */
export function buildGlass(seed = 1, w = 1.05, tall = 4) {
  const Y = yard(10, [-w - 0.3, w + 0.3, 0, tall + 0.5, -0.1, 0.4]);
  const round = (x, y) => (y < tall - w ? Math.abs(x) - w : Math.hypot(x, y - tall + w) - w);
  Y.form(-w - 0.3, w + 0.3, 0.24, tall + 0.3, -0.1, 0.3, (x, y) => round(x, y) - 0.26, (x, y, z) => {
    const e = round(x, y);
    if (e < -0.02 && y > 0.5) return z > 0.02 ? 0 : (() => {
      // Bars of light slanting over it, a dark figure far off.
      const v = (y - 0.5) / (tall - 0.5);
      const s = mod(x * 0.7 + y * 0.42 + seed * 0.31, 1.7);
      if (Math.hypot((x - 0.2) / 0.16, (y - 1.35) / 0.6) < 1 && seed % 2) return 0x1c2438 | GLOW;
      return (s < 0.16 ? 0xc4dcf6 : s < 0.24 ? 0x9ab8de : v > 0.7 ? 0x6a86b4 : v > 0.4 ? 0x4c6690 : 0x384c70) | GLOW;
    })();
    if (z > 0.2 && Math.abs(e - 0.12) > 0.07) return 0;
    return GILT[Math.abs(e - 0.12) < 0.07 ? (mod(y * 2.2 + x * 2.2, 1) < 0.5 ? 4 : 3) : 2];
  });
  Y.box(-w - 0.28, w + 0.28, 0, 0.34, -0.1, 0.36, (x, y) => GILT[y > 0.24 ? 4 : 2]);
  Y.ball(0, tall + 0.26, 0.1, 0.3, 0.2, 0.16, GILT);
  bloom(Y, 0, tall + 0.26, 0.26, 0.16, 'z', seed);
  return Y.done();
}

/** Curtains of oxblood velvet drawn to either side and tied, `w` across; hung from y 0 to the floor `tall` below. */
export function buildDrapes(w = 3, tall = 5) {
  const Y = yard(9, [-w / 2 - 0.3, w / 2 + 0.3, -tall, 0.4, -0.1, 0.6]);
  const h = w / 2;
  Y.form(-h, h, -tall, 0, -0.1, 0.5, (x, y, z) => {
    const v = -y / tall;
    const tie = 0.62;
    // How far out from its own side each hangs: full at the head, caught in at the tie, a skirt under it.
    const reach = v < tie ? h * (1 - (v / tie) ** 1.6 * 0.68) : h * (0.32 + (v - tie) * 0.5);
    const e = h - Math.abs(x);
    return Math.max(e - reach, Math.abs(z - 0.16 - Math.sin(e * 11) * 0.09) - 0.1);
  }, (x, y) => {
    const v = -y / tall;
    const e = h - Math.abs(x);
    if (Math.abs(v - 0.62) < 0.025) return GILT[4];
    return VELVET[Math.sin(e * 11) > 0.35 ? 4 : Math.sin(e * 11) > -0.45 ? 3 : 2];
  });
  // The pelmet, swagged and fringed.
  Y.form(-h - 0.2, h + 0.2, -0.9, 0.3, -0.1, 0.6, (x, y, z) => Math.max(z - 0.5, -0.5 - Math.cos(mod(x, w / 3) / (w / 3) * 6.283) * 0.16 - y), (x, y) => {
    const low = y + 0.5 + Math.cos(mod(x, w / 3) / (w / 3) * 6.283) * 0.16;
    return low < 0.12 ? GILT[4] : y > 0.12 ? GILT[y > 0.2 ? 4 : 2] : VELVET[2 + (mod(x * 3, 1) < 0.5 ? 1 : 0)];
  });
  return Y.done();
}

/** A suit of plate on its stand, a halberd in its hand: it is only a suit. Faces +z. */
export function buildArmour(seed = 1) {
  const Y = yard(14, [-0.8, 0.8, 0, 3.2, -0.55, 0.6]);
  const P = seed % 2 ? SILVER : [JET[1], JET[2], JET[3], JET[4], SILVER[2], SILVER[4]];
  Y.box(-0.55, 0.55, 0, 0.22, -0.5, 0.5, (x, y) => (y > 0.14 ? ASH[4] : ASH[2]));
  const up = 0.22;
  for (const s of [-1, 1]) {
    Y.box(s * 0.17 - 0.09, s * 0.17 + 0.09, up, up + 0.13, -0.12, 0.24, P[3]);
    Y.rod(s * 0.17, 0, up + 0.1, up + 0.55, 0.09, P, 0.11);
    Y.ball(s * 0.17, up + 0.58, 0.03, 0.12, 0.1, 0.13, P[4]);
    Y.rod(s * 0.16, 0, up + 0.6, up + 1, 0.12, P, 0.15);
    // Shoulders and arms.
    Y.ball(s * 0.36, up + 1.62, 0, 0.19, 0.17, 0.2, P);
    Y.ball(s * 0.42, up + 1.48, 0, 0.15, 0.1, 0.17, P[2]);
    Y.bar([s * 0.42, up + 1.5, 0], [s * 0.45, up + 1.2, 0.05], 0.085, P);
    Y.ball(s * 0.45, up + 1.18, 0.05, 0.1, 0.09, 0.1, P[4]);
    Y.bar([s * 0.45, up + 1.16, 0.05], [s * 0.4, up + 1.0, 0.24], 0.075, P);
    Y.ball(s * 0.4, up + 0.98, 0.28, 0.1, 0.1, 0.1, JET);
  }
  Y.form(-0.34, 0.34, up + 0.7, up + 1.05, -0.24, 0.24, (x, y, z) => Math.hypot(x / (0.3 - (y - up - 0.7) * 0.12), z / 0.22) - 1, (x, y) => (Math.abs(x) < 0.1 ? VELVET[3] : mod(y - up, 0.12) < 0.05 ? P[1] : P[3]));
  Y.ball(0, up + 1.36, 0.02, 0.29, 0.38, 0.23, (x, y, z) => (Math.abs(x) < 0.035 && z > 0.1 ? P[4] : z > 0.1 && Math.hypot(x, y - up - 1.5) < 0.1 ? ROSE[2] : toneAt(P, 0.56 - x * 0.7 + (y - up - 1.36) * 0.5)));
  Y.rod(0, 0, up + 1.66, up + 1.78, 0.13, P[2]);
  // The helm, a slit in it, and the plume.
  Y.form(-0.2, 0.2, up + 1.72, up + 2.16, -0.2, 0.26, (x, y, z) => Math.hypot(x / 0.17, (y - up - 1.92) / 0.22, z > 0 ? z / 0.23 : z / 0.19) - 1, (x, y, z) => (z > 0.06 && Math.abs(y - up - 1.96) < 0.04 ? 0x0a080c : Math.abs(x) < 0.04 ? P[4] : z > 0.08 && y < up + 1.88 && mod(x * 9, 1) < 0.4 ? P[1] : P[3]));
  Y.bar([0, up + 2.12, -0.02], [0, up + 2.34, -0.2], 0.07, VELVET);
  Y.bar([0, up + 2.34, -0.2], [0, up + 2.02, -0.4], 0.085, VELVET);
  // What it holds.
  const [hx, hz] = [0.42, 0.32];
  Y.rod(hx, hz, 0.1, 2.75, 0.035, OAK);
  Y.form(hx - 0.3, hx + 0.32, 2.3, 3.2, hz - 0.05, hz + 0.05, (x, y) => {
    const [a, b] = [x - hx, y - 2.55];
    if (Math.abs(a) < 0.055 - Math.max(0, b - 0.3) * 0.12 && b > -0.2 && b < 0.62) return -1;
    if (a > 0 && a < 0.28 && Math.abs(b) < 0.1 + a * 0.55) return -1;
    return a < 0 && a > -0.24 && Math.abs(b - 0.02) < 0.09 + a * 0.32 ? -1 : 1;
  }, (x) => (x - hx > 0.2 ? SILVER[5] : SILVER[3]));
  return Y.done();
}

/** The great hearth of the hall, `w` across: a fire is laid in it, and the hood goes up into the wall with the house's arms on it. The flames are drawn apart, at z 0.6. */
export function buildHearth(w = 7, seed = 1) {
  const Y = yard(9, [-w / 2, w / 2, 0, 5.6, -0.4, 1.9]);
  const h = w / 2;
  const mouth = h - 1.25;
  const stone = ashlar(seed, { w: 1.1, h: 0.6, j: 0.12, lift: 1 });
  const arch = (x, y) => (y < 1.7 ? Math.abs(x) - mouth : Math.hypot(x / mouth, (y - 1.7) / 0.75) - 1);
  Y.box(-h, h, 0, 0.2, -0.4, 1.9, (x, y, z) => (z > 1.75 || Math.abs(x) > h - 0.12 ? ASH[4] : ASH[2]));
  Y.form(-h + 0.2, h - 0.2, 0.2, 2.75, -0.4, 1.2, () => -1, (x, y, z) => {
    if (arch(x, y) < 0) return z > -0.2 ? CUT : 0x0c090c;
    return arch(x, y) < 0.14 ? ASH[4] : stone(x, y, z);
  });
  // Pillars of black marble at either hand, a rose over the middle of the arch.
  for (const s of [-1, 1]) {
    Y.rod(s * (h - 0.62), 1.32, 0.2, 0.5, 0.36, JET[3]);
    Y.rod(s * (h - 0.62), 1.32, 0.5, 2.3, 0.24, JET);
    Y.rod(s * (h - 0.62), 1.32, 2.3, 2.6, 0.26, SILVER, 0.4);
  }
  Y.box(-h, h, 2.75, 3.05, -0.4, 1.75, (x, y, z) => (y > 2.95 ? ASH[5] : mod(x * 2, 1) < 0.5 ? ASH[3] : ASH[2]));
  Y.box(-h + 0.12, h - 0.12, 2.6, 2.75, -0.4, 1.6, ASH[4]);
  bloom(Y, 0, 2.52, 1.24, 0.24, 'z', 1);
  // The hood.
  Y.form(-h, h, 3.05, 5.6, -0.4, 1.4, (x, y, z) => Math.max(Math.abs(x) - (h - 0.5 - (y - 3.05) * 0.5), z - 1.2 + (y - 3.05) * 0.42), (x, y, z) => {
    const v = y - 4.15;
    const shield = Math.abs(x) - 0.66 + Math.max(0, -v) ** 1.6 * 0.5;
    if (Math.abs(v) < 0.72 && shield < 0) return shield > -0.12 || v > 0.6 ? SILVER[4] : Math.hypot(x, v) < 0.34 && Math.hypot(x - 0.13, v - 0.05) > 0.27 ? SILVER[5] : VELVET[x * 9 % 2 > 0 ? 3 : 2];
    return Math.abs(Math.abs(x) - (h - 0.5 - (y - 3.05) * 0.5)) < 0.16 ? ASH[4] : stone(x, y, z);
  });
  // Dogs, logs and what is under them.
  for (const s of [-1, 1]) { Y.rod(s * 0.9, 1, 0.2, 1, 0.07, JET[3]); Y.ball(s * 0.9, 1.06, 1, 0.13, 0.13, 0.13, GILT); }
  Y.form(-1.5, 1.5, 0.2, 0.44, -0.1, 0.9, (x, y, z) => Math.hypot(x / 1.5, (z - 0.4) / 0.6) - 1, (x, y, z) => (vnoise(x * 4, 3, z * 4, 1932) > 0.5 ? EMBER : COPPER[0]));
  for (const [z, y] of [[0.1, 0.52], [0.66, 0.52], [0.4, 0.8]]) Y.bar([-1.3, y, z], [1.3, y, z + 0.06], 0.16, (x) => (vnoise(x * 3, y, z, 1933) > 0.62 ? EMBER : OAK[1]));
  for (let k = 0; k < 7; k++) {
    const x = -h + 0.5 + (k / 6) * (w - 1);
    if (k === 3) continue;
    candle(Y, x, 3.05, 1.4, 0.24 + h1(k, seed) * 0.34, 0.075);
  }
  return Y.done();
}

/* ------------------------------------------------------------ carved ------------------------------------------------------------ */

const marble = (q, ramp = MARBLE, more = 0) => (Math.abs(vnoise(q.x * 0.9 + q.y * 0.4, q.y * 0.7, q.z * 0.9, 1941) - 0.5) < 0.016 ? ramp[1] : turned(ramp, q, more, 1.2, 1942));

/**
 * The house's dead in marble, twice as tall as they were: 0 a veiled woman with a lamp burning in her hands, 1 a knight
 * leaning on a sword, 2 an angel with its face in its hands and its wings folded, 3 a hound sitting. Faces +z.
 */
export function buildStatue(kind = 0, ramp = MARBLE) {
  const plinth = [slab('plinth', [0, 0.2, 0], [0.82, 0.2, 0.82], 0.03), slab('plinth', [0, 0.72, 0], [0.62, 0.36, 0.62], 0.03), slab('plinth', [0, 1.14, 0], [0.74, 0.08, 0.74], 0.03)];
  const u = 1.2;
  let shapes;
  let box = [-0.9, 0.9, 0, 4.4, -0.9, 0.95];
  if (kind === 0) shapes = [
    path('robe', [[0, u, 0], [0, u + 1.2, 0], [0, u + 2.05, 0]], 0.56, 0.3), ell('robe', [0, u + 2.0, 0], [0.42, 0.3, 0.27]), ell('veil', [0, u + 2.6, -0.02], [0.24, 0.31, 0.26]), path('veil', [[0, u + 2.5, -0.14], [0, u + 1.6, -0.3], [0, u + 0.7, -0.4]], 0.27, 0.32),
    ell('face', [0, u + 2.56, 0.17], [0.13, 0.18, 0.11], { hard: true }), ...both((k) => path('robe', [[k * 0.38, u + 1.96, 0], [k * 0.42, u + 1.5, 0.12], [k * 0.14, u + 1.42, 0.46]], 0.14, 0.09)),
    cup('lamp', [0, u + 1.4, 0.5], [[0, 0.08], [0.1, 0.2], [0.2, 0.24]], 0.07), ell('flame', [0, u + 1.66, 0.5], [0.1, 0.2, 0.1], { hard: true }),
  ];
  else if (kind === 1) shapes = [
    ...both((k) => path('mail', [[k * 0.17, u, 0.02], [k * 0.18, u + 0.6, 0.02], [k * 0.15, u + 1.15, 0]], 0.15, 0.2)), path('robe', [[0, u + 0.62, 0], [0, u + 1.24, 0]], 0.42, 0.33), ell('mail', [0, u + 1.7, 0], [0.4, 0.46, 0.28]),
    ...both((k) => [ell('plate', [k * 0.42, u + 1.98, 0], [0.22, 0.19, 0.22]), path('mail', [[k * 0.45, u + 1.92, 0], [k * 0.46, u + 1.5, 0.14], [k * 0.07, u + 1.36, 0.44]], 0.13, 0.11)]),
    ell('plate', [0, u + 2.5, 0], [0.21, 0.27, 0.23]), slab('slit', [0, u + 2.52, 0.2], [0.15, 0.03, 0.06], 0.01), path('robe', [[0, u + 2.05, -0.16], [0, u + 1.1, -0.36], [0, u + 0.1, -0.46]], 0.3, 0.42),
    path('blade', [[0, u + 0.02, 0.5], [0, u + 1.3, 0.5]], 0.06, 0.09, { hard: true, flat: 0.5 }), path('blade', [[-0.3, u + 1.32, 0.5], [0.3, u + 1.32, 0.5]], 0.06, 0.06, { hard: true }), path('blade', [[0, u + 1.3, 0.5], [0, u + 1.62, 0.5]], 0.06, 0.08, { hard: true }),
  ];
  else if (kind === 2) shapes = [
    path('robe', [[0, u, 0.04], [0, u + 1.1, 0], [0, u + 1.9, 0.06]], 0.52, 0.28), ell('robe', [0, u + 1.92, 0.08], [0.38, 0.26, 0.26]), ell('hair', [0, u + 2.36, 0.24], [0.22, 0.25, 0.25]), ...both((k) => path('robe', [[k * 0.34, u + 1.9, 0.1], [k * 0.42, u + 1.56, 0.4], [k * 0.1, u + 2.24, 0.46]], 0.12, 0.08)),
    ...both((k) => [path('wing', [[k * 0.14, u + 1.8, -0.24], [k * 0.52, u + 2.86, -0.4], [k * 0.7, u + 2.4, -0.42]], 0.14, 0.12, { flat: 0.7 }), ...[0, 1, 2, 3].map((i) => path('wing', [[k * (0.3 + i * 0.13), u + 2.4 - i * 0.02, -0.36], [k * (0.26 + i * 0.17), u + 1.2 - i * 0.16 + (i === 3 ? 0.4 : 0), -0.4]], 0.13, 0.07, { flat: 0.6 }))]),
  ];
  else {
    shapes = [
      ell('fur', [0, u + 0.42, -0.24], [0.34, 0.4, 0.44]), ell('fur', [0, u + 0.92, 0.12], [0.3, 0.46, 0.3]), path('fur', [[0, u + 1.2, 0.18], [0, u + 1.62, 0.3]], 0.22, 0.17), ell('fur', [0, u + 1.76, 0.36], [0.19, 0.18, 0.22]), path('fur', [[0, u + 1.72, 0.5], [0, u + 1.66, 0.82]], 0.12, 0.08),
      ...both((k) => [path('ear', [[k * 0.13, u + 1.86, 0.28], [k * 0.19, u + 2.14, 0.2]], 0.08, 0.03, { hard: true }), path('fur', [[k * 0.18, u + 0.86, 0.3], [k * 0.18, u + 0.05, 0.42]], 0.11, 0.1), ell('fur', [k * 0.32, u + 0.22, 0.02], [0.17, 0.2, 0.34])]),
    ];
    box = [-0.9, 0.9, 0, 3.5, -0.9, 1.35];
  }
  return cast(carveForm({
    K: 11, box, shapes: [...plinth, ...shapes], blend: 0.12, core: ramp[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'flame') return q.y > u + 1.72 ? HEART : FLAME;
      if (q.tag === 'plinth') return q.y > 1.06 || q.y < 0.4 ? ASH[4] : Math.abs(q.nz) > 0.6 && Math.abs(q.y - 0.72) < 0.18 && Math.abs(q.x) < 0.4 ? ASH[1] : ASH[3];
      if (q.tag === 'slit') return ramp[0];
      if (q.tag === 'blade') return ramp[5];
      if (q.tag === 'wing') return mod(q.y + Math.abs(q.x) * 0.5, 0.3) < 0.09 ? ramp[1] : marble(q, ramp, 0.1);
      if (q.tag === 'robe' || q.tag === 'veil') return marble(q, ramp, Math.sin(Math.atan2(q.x, q.z) * 9) * 0.13);
      return marble(q, ramp, 0.08);
    },
  }), 1);
}

/** A tree that died standing: black, bare, its crown spread flat as the ones on the hill over the castle were. */
export function buildDeadTree(seed = 1, tall = 5) {
  const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const shapes = [path('bark', [[0, 0, 0], [0.12, tall * 0.3, 0.06], [-0.08, tall * 0.56, 0]], 0.42, 0.24)];
  for (let k = 0; k < 4; k++) shapes.push(path('bark', [[0, 0.3, 0], at(k * 1.571 + seed, 0.8, 0.02)], 0.26, 0.09));
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed * 0.7;
    const y = tall * (0.44 + (k % 3) * 0.06);
    const r = 1.3 + h1(k, seed) * 0.9;
    const e = at(a, r, tall * (0.74 + h1(k, seed, 1) * 0.16));
    shapes.push(path('bark', [[-0.02, y, 0], at(a, r * 0.5, y + tall * 0.17), e], 0.17, 0.08));
    for (const t of [-0.5, 0.5]) shapes.push(path('twig', [e, at(a + t * 0.8, r + 0.7, tall * (0.86 + h1(k, seed, 2) * 0.12)), at(a + t, r + 1.05, tall * (0.82 + h1(k, seed, 3) * 0.18))], 0.1, 0.075, { hard: true }));
  }
  return cast(carveForm({ K: 7, box: [-3.4, 3.4, 0, tall * 1.02, -3.4, 3.4], shapes, blend: 0.16, core: JET[1], paint: (q) => (q.d > 0 ? 0 : q.tag === 'twig' ? JET[3] : turned([JET[0], JET[1], JET[2], JET[3], JET[4]], q, 0.06, 2.2, 1943)) }), 1);
}

/** One of the black pair that drew his coach, in its harness and its plume; it stands as it was left. Faces +z. */
export function buildHorse(seed = 1) {
  const shapes = [
    ell('coat', [0, 1.42, -0.62], [0.37, 0.4, 0.5]), ell('coat', [0, 1.4, 0], [0.34, 0.38, 0.6]), ell('coat', [0, 1.46, 0.56], [0.33, 0.4, 0.4]),
    path('coat', [[0, 1.6, 0.72], [0, 2.02, 1.02], [0, 2.32, 1.16]], 0.27, 0.16), ell('coat', [0, 2.34, 1.26], [0.14, 0.17, 0.21]), path('coat', [[0, 2.3, 1.36], [0, 2.06, 1.62]], 0.13, 0.095),
    ...both((k) => [
      path('coat', [[k * 0.2, 1.24, 0.62], [k * 0.2, 0.72, 0.66], [k * 0.2, 0.12, 0.62]], 0.13, 0.07), path('coat', [[k * 0.22, 1.3, -0.7], [k * 0.23, 0.78, -0.62], [k * 0.23, 0.6, -0.86], [k * 0.23, 0.12, -0.8]], 0.19, 0.07),
      ell('hoof', [k * 0.2, 0.08, 0.66], [0.1, 0.09, 0.12], { hard: true }), ell('hoof', [k * 0.23, 0.08, -0.78], [0.1, 0.09, 0.12], { hard: true }), path('coat', [[k * 0.08, 2.46, 1.2], [k * 0.1, 2.62, 1.18]], 0.05, 0.03, { hard: true }), ell('eye', [k * 0.125, 2.36, 1.34], 0.045, { hard: true }),
    ]),
    path('mane', [[0, 2.5, 1.06], [0, 2.2, 0.82], [0, 1.82, 0.56]], 0.1, 0.12), path('mane', [[0, 1.62, -1.02], [0, 1.3, -1.24], [0, 0.6, -1.2]], 0.1, 0.13),
    path('plume', [[0, 2.5, 1.2], [0, 2.9, 1.2], [0, 3.05, 1.04]], 0.06, 0.13),
  ];
  return cast(carveForm({
    K: 12, box: [-0.5, 0.5, 0, 3.2, -1.5, 1.8], shapes, blend: 0.14, core: FUR[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'eye') return RED;
      if (tag === 'plume') return VELVET[3 + (Math.floor(y * 5) & 1)];
      if (tag === 'mane') return FUR[mod(y * 5 + z * 2, 1) < 0.4 ? 0 : 2];
      if (tag === 'hoof') return SILVER[1];
      // Its harness: collar, girth, back strap and a bridle, silver on oxblood.
      if ((Math.abs(z - 0.34) < 0.05 || Math.abs(z + 0.36) < 0.045) && y > 0.9 && y < 2) return SILVER[3];
      if (y > 1 && y < 2.1 && Math.abs(z - 0.86 + (y - 1.6) * 0.44) < 0.055) return VELVET[4];
      if (y > 1.4 && Math.abs(x) < 0.05 && z < 0.4 && q.ny > 0.6) return VELVET[3];
      if (y > 2 && z > 1.3 && (Math.abs(z - 1.48) < 0.045 || Math.abs(y - 2.42) < 0.035)) return SILVER[4];
      return turned(FUR, q, seed % 2 ? 0 : 0.08, 1.4, 1944);
    },
  }), 1);
}

/** His coach: black lacquer and silver, a lamp at each corner, the blinds drawn. Two metres broad and five and a half long; faces +z. */
export function buildCoach(seed = 1) {
  const Y = yard(11, [-1.1, 1.1, 0, 3.1, -2.4, 3.1]);
  // Wheels: the hind pair the larger.
  for (const s of [-1, 1]) for (const [z, r] of [[-1.35, 0.82], [1.45, 0.62]]) {
    Y.form(s * 0.92 - 0.09, s * 0.92 + 0.09, 0, r * 2, z - r, z + r, (x, y, b) => {
      const o = Math.hypot(y - r, b - z);
      const a = mod(Math.atan2(y - r, b - z) * 1.5915, 1);
      return o > r ? 1 : o > r - 0.13 || o < 0.17 || Math.min(a, 1 - a) * o * 0.63 < 0.05 ? -1 : 1;
    }, (x, y, b) => (Math.hypot(y - r, b - z) > r - 0.07 ? SILVER[2] : Math.hypot(y - r, b - z) < 0.17 ? SILVER[4] : VELVET[2]));
    Y.bar([0, r, z], [s * 0.86, r, z], 0.06, JET[3]);
  }
  Y.box(-0.5, 0.5, 0.62, 0.76, -1.9, 1.9, JET[1]);
  for (const z of [-1.7, 1.2]) for (const s of [-1, 1]) Y.bar([s * 0.5, 0.7, z], [s * 0.55, 1.05, z + 0.24], 0.055, SILVER[3]);
  // The body, swelling out over the wheels, and its roof.
  const wide = (y) => 0.66 + Math.sin(Math.min(1, (y - 0.92) / 1.2) * 1.8) * 0.24;
  const long = (y) => 1.0 + Math.sin(Math.min(1, (y - 0.92) / 1.2) * 1.8) * 0.26;
  Y.form(-1, 1, 0.92, 2.36, -1.6, 1.3, (x, y, z) => Math.max(Math.abs(x) - wide(y), Math.abs(z + 0.12) - long(y)), (x, y, z) => {
    const side = Math.abs(x) > wide(y) - 0.12;
    const u = side ? z + 0.12 : x;
    const pane = y > 1.62 && y < 2.14 && (side ? Math.abs(Math.abs(u) - 0.72) < 0.24 || Math.abs(u) < 0.26 : Math.abs(u) < 0.42);
    if (pane) return y > 2.02 || (side && Math.abs(mod(u * 7, 1) - 0.5) < 0.24) ? VELVET[3] : (seed % 2 ? 0xd88a3c : 0x5a2030) | (seed % 2 ? GLOW : 0);
    if (Math.abs(y - 1.5) < 0.05 || y > 2.26 || Math.abs(y - 0.97) < 0.05) return SILVER[3];
    if (side && Math.abs(Math.abs(u) - 0.38) < 0.04 && y < 2.2) return SILVER[2];
    if (side && Math.hypot(u, y - 1.22) < 0.15) return Math.hypot(u - 0.05, y - 1.25) > 0.11 ? SILVER[4] : VELVET[3];
    return JET[y > 1.5 ? 2 : 1];
  });
  Y.form(-1.05, 1.05, 2.36, 2.8, -1.65, 1.4, (x, y, z) => Math.hypot(Math.max(0, Math.abs(x) - 0.6) / 0.42, Math.max(0, Math.abs(z + 0.12) - 1.05) / 0.42, (y - 2.36) / 0.4) - 1, (x, y, z) => (Math.abs(z + 0.12) < 0.05 || Math.abs(x) < 0.05 ? SILVER[2] : JET[y > 2.6 ? 4 : 3]));
  for (const x of [-0.94, 0.94]) for (const z of [-1.3, 1.06]) {
    Y.box(x - 0.1, x + 0.1, 2.02, 2.38, z - 0.1, z + 0.1, (a, y) => (y > 2.1 && y < 2.3 ? FLAME : SILVER[3]));
    Y.ball(x, 2.44, z, 0.08, 0.1, 0.08, SILVER);
  }
  for (const s of [-1, 1]) for (const z of [-1.24, 0]) Y.ball(s * 0.72, 2.78, z + (z ? 0 : 1), 0.08, 0.16, 0.08, SILVER);
  // The box he was driven from, and the pole.
  Y.box(-0.62, 0.62, 1.32, 1.5, 1.2, 1.86, VELVET[2]);
  Y.box(-0.66, 0.66, 1.14, 1.32, 1.1, 1.9, JET[2]);
  Y.bar([0, 1.12, 1.8], [0, 0.98, 2.24], 0.06, JET[2]);
  Y.bar([0, 0.72, 1.6], [0, 0.78, 3.05], 0.07, OAK[2]);
  return Y.done();
}

/* ------------------------------------------------------------ iron and light ------------------------------------------------------------ */

/** A post of iron with a crook to it and a lantern hung on that, over its own +x. */
export function buildLanternPost(seed = 1, color = FLAME) {
  const Y = yard(13, [-0.35, 1, 0, 3.2, -0.35, 0.35]);
  Y.rod(0, 0, 0, 0.14, 0.26, JET[3]);
  Y.rod(0, 0, 0.14, 0.4, 0.15, JET, 0.09);
  Y.rod(0, 0, 0.4, 2.8, 0.055, JET[3]);
  for (const y of [0.9, 1.9]) Y.ball(0, y, 0, 0.1, 0.07, 0.1, JET);
  Y.form(-0.1, 0.78, 2.5, 3.2, -0.055, 0.055, (x, y) => Math.abs(Math.hypot(x - 0.32, (y - 2.78) * 1.05) - 0.32) - 0.05 + (y < 2.78 && x > 0.4 ? 1 : 0), JET[4]);
  Y.bar([0.64, 2.8, 0], [0.64, 2.6, 0], 0.035, JET[4]);
  const [lx, ly] = [0.64, 2.1];
  Y.form(lx - 0.22, lx + 0.22, ly - 0.06, ly + 0.52, -0.22, 0.22, (x, y, z) => Math.max(Math.abs(x - lx), Math.abs(z)) - (y > ly + 0.36 ? 0.2 - (y - ly - 0.36) * 1.1 : y < ly ? 0.12 : 0.17), (x, y, z) => {
    if (y > ly + 0.34 || y < ly + 0.03) return JET[3];
    return Math.abs(Math.abs(x - lx) - 0.15) < 0.04 && Math.abs(Math.abs(z) - 0.15) < 0.04 ? JET[4] : Math.hypot(x - lx, z) < 0.13 || y < ly + 0.2 ? HEART : color;
  });
  return Y.done();
}

/** A basket of coals on three legs; its fire is drawn apart, from 1.1 m up. */
export function buildBrazier(seed = 1, ramp = JET) {
  const Y = yard(12, [-0.7, 0.7, 0, 1.4, -0.7, 0.7]);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.52;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    Y.bar([c * 0.5, 0.04, s * 0.5], [c * 0.2, 0.5, s * 0.2], 0.055, ramp[3]);
    Y.bar([c * 0.2, 0.5, s * 0.2], [c * 0.42, 0.86, s * 0.42], 0.055, ramp[3]);
    Y.ball(c * 0.52, 0.06, s * 0.52, 0.09, 0.07, 0.09, ramp);
  }
  Y.ring(0, 0.48, 0, 0.2, 0.05, ramp[4]);
  Y.form(-0.6, 0.6, 0.7, 1.25, -0.6, 0.6, (x, y, z) => {
    const r = 0.34 + (y - 0.7) * 0.42;
    const o = Math.hypot(x, z);
    return o > r ? 1 : y < 0.82 || o > r - 0.1 ? (y > 0.86 && y < 1.12 && mod(Math.atan2(z, x) * 2.546, 1) < 0.45 ? 1 : -1) : 1;
  }, (x, y) => ramp[y > 1.12 ? 4 : 3]);
  Y.form(-0.46, 0.46, 0.8, 1.2, -0.46, 0.46, (x, y, z) => Math.hypot(x / 0.44, (y - 0.84) / 0.3, z / 0.44) - 1, (x, y, z) => (vnoise(x * 6, y * 6, z * 6, seed + 1945) > 0.46 ? EMBER : COPPER[1]));
  for (let k = 0; k < 6; k++) Y.bar([Math.cos(k * 1.047) * 0.56, 1.2, Math.sin(k * 1.047) * 0.56], [Math.cos(k * 1.047) * 0.62, 1.38, Math.sin(k * 1.047) * 0.62], 0.04, ramp[4]);
  return Y.done();
}

/** A metre of low parapet along a drop: its outer side is +z. `kind` 1 has a ball on it, 2 has lost its coping. */
export function buildKerb(kind = 0, seed = 1) {
  const Y = yard(10, [-0.5, 0.5, 0, 1.1, -0.2, 0.2]);
  Y.box(-0.5, 0.5, 0, kind === 2 ? 0.2 : 0.3, -0.18, 0.2, (x, y) => (y < 0.1 ? ASH[1] : ASH[2 + (h1(kind, seed) > 0.5 ? 1 : 0)]));
  if (kind !== 2) Y.box(-0.5, 0.5, 0.3, 0.42, -0.2, 0.2, (x) => (x > 0.4 ? ASH[2] : ASH[4]));
  if (kind === 1) {
    Y.box(-0.2, 0.2, 0.42, 0.62, -0.2, 0.2, ASH[3]);
    Y.ball(0, 0.82, 0, 0.2, 0.22, 0.2, ASH);
  }
  return Y.done();
}

/** Blocks come down out of the roof, ivy on them. Low enough to see over. */
export function buildFallen(seed = 1, w = 1.3) {
  const Y = yard(8, [-w - 0.3, w + 0.3, 0, 1.5, -w * 0.8, w * 0.8]);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.1 + seed;
    const o = k ? w * (0.3 + h1(k, seed) * 0.4) : 0;
    const [cx, cz] = [Math.cos(a) * o, Math.sin(a) * o * 0.7];
    const [hx, hy, hz] = [0.3 + h1(k, seed, 1) * 0.28, 0.2 + h1(k, seed, 2) * 0.16, 0.24 + h1(k, seed, 3) * 0.2];
    const t = (h1(k, seed, 4) - 0.5) * 1.6;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const cy = k ? hy : hy + 0.42;
    const tone = 2 + Math.floor(h1(k, seed, 5) * 2.4);
    Y.form(cx - 0.8, cx + 0.8, Math.max(0, cy - hy), cy + hy, cz - 0.8, cz + 0.8, (x, y, z) => Math.max(Math.abs((x - cx) * c + (z - cz) * s) - hx, Math.abs((z - cz) * c - (x - cx) * s) - hz), (x, y, z) => (y > cy + hy - 0.13 ? (vnoise(x * 2.4, 1, z * 2.4, seed + 1946) > 0.56 ? LEAF[3] : ASH[Math.min(5, tone + 1)]) : ASH[tone]));
  }
  Y.form(-w - 0.3, w + 0.3, 0, 0.13, -w * 0.8, w * 0.8, (x, y, z) => Math.hypot(x / (w + 0.2), z / (w * 0.75)) - 0.6 - vnoise(x * 3, z * 3, seed, 1947) * 0.4, (x, y, z) => ASH[vnoise(x * 5, z * 5, seed, 1948) > 0.5 ? 2 : 1]);
  return Y.done();
}

/** Canes as thick as an arm that came in from the wood and grew to their own shape, thorns and red roses on them. */
export function buildBriar(seed = 1, w = 1.6, tall = 1.9) {
  const shapes = [];
  const heads = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + seed * 0.9;
    const o = 0.3 + h1(k, seed) * 0.4;
    const top = tall * (0.6 + h1(k, seed, 1) * 0.4);
    const pts = [[Math.cos(a) * w * o, 0, Math.sin(a) * w * o], [Math.cos(a + 0.6) * w * 0.7, top, Math.sin(a + 0.6) * w * 0.6], [Math.cos(a + 1.5) * w * 0.95, top * 0.5, Math.sin(a + 1.5) * w * 0.8], [Math.cos(a + 2.1) * w * 0.7, 0.02, Math.sin(a + 2.1) * w * 0.7]];
    shapes.push(path('cane', pts, 0.12, 0.07));
    for (const t of [0.3, 0.7]) shapes.push(path('thorn', [[pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[1][1] * t, pts[0][2] + (pts[1][2] - pts[0][2]) * t], [pts[0][0] + (pts[1][0] - pts[0][0]) * t + 0.12, pts[1][1] * t + 0.22, pts[0][2] + (pts[1][2] - pts[0][2]) * t + 0.1]], 0.055, 0.02, { hard: true }));
    heads.push(pts[1], pts[2]);
  }
  heads.forEach(([x, y, z], i) => shapes.push(...(i % 2 ? [ell('rose', [x, y + 0.07, z], [0.17, 0.13, 0.17], { hard: true })] : []), ell('leaf', [x + 0.16, y + 0.02, z + 0.1], [0.2, 0.06, 0.14], { hard: true }), ell('leaf', [x - 0.18, y - 0.1, z - 0.06], [0.18, 0.06, 0.14], { hard: true })));
  return cast(carveForm({
    K: 11, box: [-w * 1.2, w * 1.2, 0, tall * 1.2, -w * 1.1, w * 1.1], shapes, blend: 0.06, core: OAK[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'rose' ? toneAt(ROSE, 0.5 + q.ny * 0.24 + (mod(Math.hypot(q.x * 9, q.z * 9), 1) < 0.4 ? -0.2 : 0.1)) : q.tag === 'leaf' ? LEAF[q.ny > 0.3 ? 4 : 2] : q.tag === 'thorn' ? BONE[2] : turned([JET[1], OAK[1], OAK[2], OAK[3]], q, 0, 3, 1949)),
  }), 1);
}

/* ------------------------------------------------------------ the kennels and the stables ------------------------------------------------------------ */

/** A pen of black iron `w` by `l` metres on an oak sill, straw and a dish in it, a chain with nothing on the end; a lit pair of eyes in some. */
export function buildPen(seed = 1, w = 2, l = 5) {
  const Y = yard(11, [-w / 2, w / 2, 0, 2.3, -l / 2, l / 2]);
  const [hw, hl] = [w / 2, l / 2];
  Y.box(-hw, hw, 0, 0.12, -hl, hl, (x, y, z) => (vnoise(x * 3, z * 3, seed, 1951) > 0.42 ? GILT[vnoise(x * 7, z * 2, seed, 1952) > 0.5 ? 3 : 2] : ASH[1]));
  Y.form(-hw, hw, 0, 0.5, -hl, hl, (x, y, z) => Math.min(hw - Math.abs(x), hl - Math.abs(z)) - 0.16, (x, y, z) => (y > 0.4 ? OAK[4] : planks(seed, 0.5, Math.abs(x) > hw - 0.17 ? z : x, y)));
  const step = 0.29;
  for (const s of [-1, 1]) {
    for (let z = -hl + 0.1; z < hl; z += step) Y.box(s * (hw - 0.1) - 0.04, s * (hw - 0.1) + 0.04, 0.5, 1.9, z - 0.04, z + 0.04, JET[3]);
    for (let x = -hw + 0.1; x < hw; x += step) Y.box(x - 0.04, x + 0.04, 0.5, 1.9, s * (hl - 0.1) - 0.04, s * (hl - 0.1) + 0.04, JET[3]);
    Y.box(s * (hw - 0.1) - 0.08, s * (hw - 0.1) + 0.08, 1.86, 2, -hl, hl, JET[4]);
    Y.box(-hw, hw, 1.86, 2, s * (hl - 0.1) - 0.08, s * (hl - 0.1) + 0.08, JET[4]);
    for (const z of [-1, 1]) { Y.box(s * (hw - 0.1) - 0.1, s * (hw - 0.1) + 0.1, 0, 2.1, z * (hl - 0.1) - 0.1, z * (hl - 0.1) + 0.1, OAK[3]); Y.box(s * (hw - 0.1) - 0.1, s * (hw - 0.1) + 0.1, 2.1, 2.24, z * (hl - 0.1) - 0.1, z * (hl - 0.1) + 0.1, JET[5]); }
  }
  // Slats over half of it for a roof, bars over the rest.
  for (let z = -hl + 0.3; z < 0; z += 0.42) Y.box(-hw, hw, 2, 2.1, z - 0.17, z + 0.17, (x) => planks(seed + Math.round(z * 9), 9, 0, x, 0));
  for (let z = 0.3; z < hl - 0.1; z += 0.5) Y.box(-hw, hw, 1.92, 2, z - 0.045, z + 0.045, JET[4]);
  Y.rod(w > 1.5 ? 0.4 : 0.1, hl - 0.8, 0.1, 0.24, 0.24, (x, y, z) => (Math.hypot(x - (w > 1.5 ? 0.4 : 0.1), z - hl + 0.8) > 0.17 ? SILVER[3] : COPPER[0]));
  for (let k = 0; k < 7; k++) Y.box(-0.3 + k * 0.07, -0.22 + k * 0.07, 0.12, 0.22, hl - 1.7 + (k % 3) * 0.09, hl - 1.56 + (k % 3) * 0.09, JET[k % 2 ? 5 : 4]);
  if (seed % 3 === 1) for (const x of [-0.12, 0.12]) Y.box(x - 0.05, x + 0.05, 0.78, 0.87, -hl + 0.9, -hl + 1, RED);
  return Y.done();
}

/** An arched run through a wall with a grille half up, dark behind it and eyes in the dark. Back to -z. */
export function buildRun(seed = 1) {
  const Y = yard(10, [-1.35, 1.35, 0, 2.9, -0.5, 0.45]);
  const inside = (x, y, g) => (y < 1.3 ? Math.abs(x) - 0.9 + g : Math.hypot(x, y - 1.3) - 0.9 + g);
  Y.form(-1.35, 1.35, 0, 2.7, -0.5, 0.34, (x, y) => inside(x, y, -0.36), (x, y, z) => {
    if (inside(x, y, 0) < 0) return z > -0.4 ? CUT : 0x08070a;
    const a = Math.atan2(y - 1.3, x);
    return y > 1.3 ? (Math.abs(mod(a * 2.8, 1) - 0.5) > 0.4 ? ASH[1] : ASH[3 + (Math.floor(a * 2.8 + 9) & 1)]) : mod(y, 0.44) < 0.1 ? ASH[1] : ASH[3];
  });
  for (let k = -3; k <= 3; k++) {
    Y.box(k * 0.24 - 0.04, k * 0.24 + 0.04, 1.05, 2.05, 0.02, 0.1, (x, y) => (inside(x, y, 0) < 0 ? JET[4] : 0));
    Y.box(k * 0.24 - 0.04, k * 0.24 + 0.04, 0.95, 1.05, 0.02, 0.1, SILVER[2]);
  }
  for (const y of [1.2, 1.6]) Y.box(-0.86, 0.86, y, y + 0.09, 0.02, 0.1, JET[3]);
  const ex = (h1(seed, 3) - 0.5) * 0.7;
  if (seed % 2) for (const s of [-1, 1]) Y.box(ex + s * 0.11 - 0.05, ex + s * 0.11 + 0.05, 0.6, 0.7, -0.4, -0.3, RED);
  return Y.done();
}

/** Straw lying thin on the floor: it is walked over. */
export function buildStraw(seed = 1, w = 1.4) {
  const Y = yard(9, [-w - 0.4, w + 0.4, 0, 0.34, -w - 0.4, w + 0.4]);
  for (let k = 0; k < 34; k++) {
    const a = h1(k, seed) * 6.283;
    const o = Math.sqrt(h1(k, seed, 1)) * w;
    const t = h1(k, seed, 2) * 3.14;
    const l = 0.2 + h1(k, seed, 3) * 0.24;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const y = 0.05 + (o < w * 0.45 ? 0.11 * (k % 3) : 0);
    Y.bar([x - Math.cos(t) * l, y, z - Math.sin(t) * l], [x + Math.cos(t) * l, y + 0.05, z + Math.sin(t) * l], 0.05, [GILT[3], GILT[4], GILT[2], WAX[0]][k & 3]);
  }
  return Y.done();
}

/** Bones a hound has finished with. */
export function buildBones(seed = 1) {
  const Y = yard(15, [-0.9, 0.9, 0, 0.42, -0.7, 0.7]);
  for (let k = 0; k < 7; k++) {
    const [x, z] = [(h1(k, seed) - 0.5) * 1.3, (h1(k, seed, 1) - 0.5) * 0.95];
    const t = h1(k, seed, 2) * 3.14;
    const [c, s] = [Math.cos(t) * 0.2, Math.sin(t) * 0.2];
    Y.bar([x - c, 0.06, z - s], [x + c, 0.06, z + s], 0.045, BONE[3 + (k & 1)]);
    for (const e of [-1, 1]) Y.ball(x + c * e, 0.07, z + s * e, 0.075, 0.07, 0.075, BONE);
  }
  Y.ball(0.1, 0.2, 0.05, 0.2, 0.19, 0.25, (x, y, z) => (z > 0.16 && Math.abs(Math.abs(x - 0.1) - 0.085) < 0.045 && Math.abs(y - 0.21) < 0.05 ? JET[0] : BONE[4]));
  return Y.done();
}

/** Two stalls side by side, 3.4 m of them: half doors, and over one of them a horse looks out (drawn apart). Back to -z. */
export function buildStalls(seed = 1) {
  const Y = yard(9, [-1.8, 1.8, 0, 3.3, -0.4, 1]);
  Y.box(-1.8, 1.8, 0, 2.9, -0.4, -0.2, 0x100c0e);
  for (const x of [-1.68, 0, 1.68]) { Y.box(x - 0.12, x + 0.12, 0, 2.9, -0.4, 0.62, (a, y, z) => (y > 2.7 ? OAK[4] : planks(seed + Math.round(x), 0.3, z, y, 1))); Y.ball(x, 1.62, 0.66, 0.13, 0.13, 0.13, SILVER); }
  for (const x of [-0.84, 0.84]) {
    const z = 0.46;
    Y.box(x - 0.72, x + 0.72, 0.1, 1.34, z - 0.06, z + 0.08, (a, y) => (Math.abs(y - 0.72 - (a - x) * 0.7) < 0.09 || y > 1.2 || y < 0.24 ? OAK[4] : planks(seed, 0.24, a, y)));
    for (const s of [0.4, 1.06]) Y.box(x - 0.72, x - 0.3, s, s + 0.1, z + 0.08, z + 0.16, JET[4]);
    Y.box(x - 0.66, x + 0.66, 0.1, 0.6, -0.2, 0.2, (a, y, b) => (vnoise(a * 4, y * 4, b * 4, seed + 1953) > (y / 0.6) * 0.7 ? GILT[3] : 0));
  }
  Y.box(-1.8, 1.8, 2.9, 3.2, -0.4, 0.8, (x, y, z) => (z > 0.66 ? (Math.abs(mod(x, 1.2) - 0.6) < 0.1 ? SILVER[3] : OAK[3]) : OAK[1]));
  return Y.done();
}

/** The head and neck of one of them, over its half door at 1.34 m. Faces +z. */
export function buildHorseHead(seed = 1) {
  const shapes = [
    path('coat', [[0, 0.96, -0.3], [0, 1.66, 0.2], [0, 2.02, 0.44]], 0.29, 0.17), ell('coat', [0, 2.04, 0.54], [0.145, 0.175, 0.21]), path('coat', [[0, 2, 0.62], [0, 1.72, 0.92]], 0.135, 0.095),
    path('mane', [[0, 2.22, 0.3], [0, 1.9, 0.02], [0, 1.5, -0.28]], 0.09, 0.12), path('mane', [[0, 2.24, 0.42], [0, 2.1, 0.66]], 0.05, 0.07),
    ...both((k) => [path('coat', [[k * 0.085, 2.16, 0.46], [k * 0.11, 2.34, 0.42]], 0.05, 0.03, { hard: true }), ell('eye', [k * 0.13, 2.06, 0.62], 0.045, { hard: true })]),
  ];
  return cast(carveForm({
    K: 13, box: [-0.4, 0.4, 0.9, 2.45, -0.5, 1.1], shapes, blend: 0.1, core: FUR[1],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? RED : q.tag === 'mane' ? FUR[mod(q.y * 5, 1) < 0.4 ? 0 : 1] : (q.z > 0.6 && Math.abs(q.z - 0.78) < 0.045) || (q.z > 0.5 && Math.abs(q.y - 2.13) < 0.035) ? VELVET[4] : q.z > 0.55 && Math.abs(q.x) < 0.04 && seed % 2 ? SILVER[4] : turned(FUR, q, 0.12, 1.4, 1954)),
  }), 1);
}

/** Hay, bound and stacked, some of it pulled about. */
export function buildHay(seed = 1) {
  const Y = yard(8, [-1.4, 1.4, 0, 1.9, -1.1, 1.1]);
  const bale = (x, y, z, t) => {
    const [c, s] = [Math.cos(t), Math.sin(t)];
    Y.form(x - 0.8, x + 0.8, y, y + 0.55, z - 0.8, z + 0.8, (a, b, e) => Math.max(Math.abs((a - x) * c + (e - z) * s) - 0.62, Math.abs((e - z) * c - (a - x) * s) - 0.38), (a, b, e) => {
      const u = (a - x) * c + (e - z) * s;
      return Math.abs(Math.abs(u) - 0.3) < 0.07 ? OAK[2] : GILT[b > y + 0.42 ? 4 : 2 + (Math.floor(b * 8 + u * 2) & 1)];
    });
  };
  bale(-0.62, 0, 0.1, 0.12); bale(0.66, 0, -0.2, -0.2); bale(0.02, 0.55, 0, 0.4 + (seed % 2) * 1.2);
  Y.form(-1.4, 1.4, 0, 0.3, -1.1, 1.1, (x, y, z) => Math.hypot(x / 1.4, z / 1.05) - 0.62 - vnoise(x * 3, z * 3, seed, 1955) * 0.42 + y, (x, y, z) => GILT[vnoise(x * 6, z * 6, seed, 1956) > 0.5 ? 3 : 2]);
  return Y.done();
}

/** Saddles on their rail, bridles hung under: oxblood leather, silver. Along x, back to -z. */
export function buildTack(seed = 1) {
  const Y = yard(12, [-1.3, 1.3, 0, 1.7, -0.5, 0.5]);
  for (const x of [-1.15, 1.15]) { Y.bar([x, 0, -0.34], [x, 1, 0], 0.07, OAK[2]); Y.bar([x, 0, 0.34], [x, 1, 0], 0.07, OAK[2]); }
  Y.bar([-1.25, 1, 0], [1.25, 1, 0], 0.09, OAK[3]);
  for (const x of [-0.62, 0.62]) {
    Y.form(x - 0.36, x + 0.36, 0.45, 1.5, -0.44, 0.44, (a, y, z) => Math.max(Math.abs(Math.hypot(z / 0.36, Math.max(0, y - 0.98) / 0.24) - 1) * 0.3 - (y > 0.98 ? 0.08 : 0.05), Math.abs(a - x) - 0.3 + (y < 0.98 ? Math.abs(0.72 - y) * 0.24 : 0)), (a, y) => VELVET[y > 1.12 ? 4 : 2 + (Math.abs(a - x) > 0.22 ? 1 : 0)]);
    for (const s of [-1, 1]) Y.box(x + s * 0.28 - 0.06, x + s * 0.28 + 0.06, 1.18, 1.4, -0.16, 0.16, SILVER[3]);
    for (const s of [-1, 1]) Y.box(x - 0.05, x + 0.05, 0.3, 0.52, s * 0.4 - 0.05, s * 0.4 + 0.05, SILVER[4]);
  }
  return Y.done();
}

/* ------------------------------------------------------------ the larder and the scullery ------------------------------------------------------------ */

const ham = (Y, x, y, z, s = 1) => {
  Y.ball(x, y, z, 0.19 * s, 0.28 * s, 0.17 * s, (a, b) => (b > y + 0.12 * s ? COPPER[1] : a > x + 0.06 ? COPPER[2] : 0x9c4438));
  Y.box(x - 0.045, x + 0.045, y + 0.22 * s, y + 0.46 * s, z - 0.045, z + 0.045, BONE[4]);
};
const sausages = (Y, x, y, z, n) => { for (let k = 0; k < n; k++) Y.ball(x + (k % 2 ? 0.05 : -0.04), y - k * 0.17, z, 0.065, 0.095, 0.065, k % 2 ? COPPER[2] : 0x8c3a30); };
const crock = (Y, x, y, z, r, h, c = BONE) => { Y.rod(x, z, y, y + h, r * 0.82, c, r); Y.rod(x, z, y + h, y + h + 0.07, r * 1.05, OAK[3]); Y.ball(x, y + h + 0.09, z, 0.045, 0.05, 0.045, OAK[4]); };

/** A butcher's block four metres by two, thick as a tree: 0 hams and cleavers, 1 game birds and a basket, 2 cheeses and the scales. */
export function buildButcher(kind = 0, seed = kind) {
  const Y = yard(13, [-2, 2, 0, 2.1, -1, 1]);
  for (const x of [-1.7, 0, 1.7]) for (const z of [-0.72, 0.72]) Y.box(x - 0.14, x + 0.14, 0, 0.74, z - 0.14, z + 0.14, OAK[2]);
  Y.box(-1.8, 1.8, 0.2, 0.3, -0.8, 0.8, (x, y, z) => planks(seed + 3, 0.3, z, x, 0));
  for (let k = 0; k < 5; k++) crock(Y, -1.35 + k * 0.62, 0.3, 0.5 - (k % 2) * 0.24, 0.17, 0.24, k % 2 ? BONE : COPPER);
  // End grain, hollowed a little where the work is done, and scrubbed pale.
  Y.box(-1.96, 1.96, 0.74, 1.06, -0.96, 0.96, (x, y, z) => {
    if (y > 0.98 && Math.hypot((x - 0.5) / 1.1, z / 0.62) < 0.8) return 0;
    if (Math.abs(x) > 1.86 || Math.abs(Math.abs(x) - 1.2) < 0.05) return JET[4];
    const c = h1(Math.floor(x / 0.42) + Math.floor(z / 0.42) * 9, seed);
    return y > 0.9 ? (mod(x, 0.42) < 0.08 || mod(z, 0.42) < 0.08 ? OAK[3] : mix(OAK[5], BONE[3], 0.3 + c * 0.4)) : OAK[2 + (Math.floor(x / 0.42) & 1)];
  });
  const top = 1.06;
  const cleaver = (x, z) => { Y.box(x - 0.24, x + 0.1, top, top + 0.26, z - 0.03, z + 0.05, SILVER[4]); Y.box(x + 0.1, x + 0.36, top + 0.12, top + 0.22, z - 0.03, z + 0.05, OAK[1]); };
  if (kind === 0) {
    Y.box(-0.4, 0.5, 0.98, 1.02, -0.4, 0.3, LINEN[3]);
    for (const [x, z, t] of [[-1.4, -0.5, 0.1], [-1.05, 0.1, -0.1], [-1.5, 0.45, 0]]) { Y.ball(x, top + 0.16, z, 0.3, 0.17, 0.2, (a) => (a > x + t + 0.04 ? 0xc87468 : COPPER[1])); Y.bar([x - 0.24, top + 0.16, z], [x - 0.46, top + 0.2, z - 0.05], 0.045, BONE[4]); }
    Y.rod(0.1, -0.05, 0.98, 1.2, 0.26, (x, y) => (y > 1.13 ? 0xd88a7c : COPPER[2]));
    cleaver(1.1, 0.4); cleaver(1.4, -0.3);
    for (let k = 0; k < 6; k++) Y.ball(0.7 + k * 0.13, top + 0.06, -0.72 + (k % 2) * 0.08, 0.09, 0.07, 0.07, COPPER[2 + (k & 1)]);
  } else if (kind === 1) {
    for (let k = 0; k < 5; k++) {
      const [x, z] = [-1.5 + k * 0.42, -0.3 + (k % 2) * 0.3];
      Y.ball(x, top + 0.11, z, 0.14, 0.12, 0.23, (a, y, b) => (b > z + 0.06 ? (k % 2 ? 0x2a5a4a : 0x6a3a24) : k % 2 ? OAK[4] : BONE[2]));
      Y.bar([x, top + 0.09, z + 0.2], [x + 0.06, top + 0.05, z + 0.42], 0.05, k % 2 ? 0x2a5a4a : ROSE[1]);
      Y.box(x - 0.09, x + 0.09, top, top + 0.06, z - 0.5, z - 0.2, OAK[3]);
    }
    Y.rod(1.2, 0.1, top, top + 0.3, 0.36, (x, y) => (mod(x * 6 + (Math.floor(y * 9) & 1) * 0.5, 1) < 0.45 ? OAK[4] : OAK[5]), 0.46);
    for (let k = 0; k < 9; k++) Y.ball(1.2 + Math.cos(k * 2.4) * 0.26 * Math.sqrt(k / 9), top + 0.34, 0.1 + Math.sin(k * 2.4) * 0.26 * Math.sqrt(k / 9), 0.09, 0.08, 0.09, k % 3 ? BONE[5] : 0xb8d0c0);
    cleaver(0.5, 0.62);
  } else {
    for (const [x, z, r, h, c] of [[-1.3, -0.2, 0.42, 0.3, GILT[4]], [-1.24, -0.16, 0.3, 0.56, 0xd8803c], [-0.5, 0.42, 0.26, 0.22, WAX[2]], [0.1, -0.56, 0.22, 0.3, 0xe0b058]]) Y.rod(x, z, top, top + h, r, (a, y, b) => (a > x + 0.05 && b > z + 0.05 && h > 0.25 && h < 0.4 && r > 0.3 ? 0 : y > top + h - 0.08 ? c : mix(c, OAK[3], 0.35)));
    // The scales.
    Y.rod(1.2, 0, 0.98, top + 0.1, 0.2, GILT[2]);
    Y.rod(1.2, 0, top, top + 0.72, 0.04, GILT);
    Y.bar([0.76, top + 0.62, 0], [1.64, top + 0.76, 0], 0.04, GILT[4]);
    for (const [x, y] of [[0.76, 0.24], [1.64, 0.38]]) { Y.rod(x, 0, top + y, top + y + 0.05, 0.2, GILT[4]); for (const s of [-1, 1]) Y.bar([x, top + y + 0.4, 0], [x + s * 0.17, top + y + 0.05, 0], 0.02, GILT[2]); }
    Y.box(0.68, 0.84, top + 0.29, top + 0.42, -0.08, 0.08, JET[4]);
  }
  return Y.done();
}

/** A rail of hooks over the floor, `l` metres of it along x at 3 m, hams and strings of sausages on some: it hangs from y 4.4. */
export function buildHookRail(seed = 1, l = 6) {
  const Y = yard(12, [-l / 2 - 0.1, l / 2 + 0.1, 1.6, 4.5, -0.4, 0.4]);
  Y.box(-l / 2, l / 2, 3, 3.12, -0.06, 0.06, JET[4]);
  Y.box(-l / 2, l / 2, 3.12, 3.18, -0.12, 0.12, JET[3]);
  for (const x of [-l / 2 + 0.4, 0, l / 2 - 0.4]) for (let y = 3.2; y < 4.4; y += 0.17) Y.box(x - (Math.round(y * 6) % 2 ? 0.07 : 0.03), x + (Math.round(y * 6) % 2 ? 0.07 : 0.03), y, y + 0.17, -0.04, 0.04, JET[3]);
  const n = Math.round(l / 0.56);
  for (let k = 0; k < n; k++) {
    const x = -l / 2 + 0.3 + (k / (n - 1)) * (l - 0.6);
    Y.box(x - 0.03, x + 0.03, 2.74, 3, -0.03, 0.03, SILVER[3]);
    Y.box(x - 0.03, x + 0.1, 2.68, 2.74, -0.03, 0.03, SILVER[4]);
    const d = h1(k, seed);
    if (d < 0.44) ham(Y, x, 2.2, 0, 1.15 + h1(k, seed, 1) * 0.35);
    else if (d < 0.66) sausages(Y, x, 2.6, 0, 6);
    else if (d < 0.86) { Y.ball(x, 2.3, 0, 0.11, 0.24, 0.1, k % 2 ? BONE[3] : 0x5a3a2a); Y.bar([x, 2.52, 0], [x, 2.7, 0], 0.035, ROSE[1]); Y.box(x - 0.14, x + 0.14, 2.2, 2.4, -0.04, 0.04, k % 2 ? BONE[1] : 0x2a4a40); }
  }
  return Y.done();
}

/** Casks: three on the floor and one on top, or (`kind` 1) two lying in a cradle with a tap in each. */
export function buildCasks(kind = 0, seed = 1) {
  const Y = yard(11, [-1.2, 1.2, 0, 2.2, -0.95, 0.95]);
  const hoops = (v, l) => Math.abs(Math.abs(v) - l * 0.36) < 0.05 || Math.abs(Math.abs(v) - l * 0.14) < 0.04;
  const stave = (a) => (mod(a * 2.4, 1) < 0.13 ? OAK[1] : OAK[2 + (Math.floor(a * 2.4 + 40) & 1)]);
  const cask = (x, y, z, r, h) => Y.form(x - r, x + r, y, y + h, z - r, z + r, (a, b, c) => Math.hypot(a - x, c - z) - r * (0.84 + Math.sin(((b - y) / h) * 3.14) * 0.16), (a, b, c) => {
    const v = b - y - h / 2;
    if (b > y + h - 0.1) return Math.hypot(a - x, c - z) > r * 0.72 ? OAK[4] : planks(seed, 0.2, a, c, 1);
    return hoops(v, h) ? JET[4] : stave(Math.atan2(c - z, a - x));
  });
  if (kind === 0) {
    cask(-0.52, 0, 0.18, 0.46, 0.95); cask(0.46, 0, 0.3, 0.44, 0.9); cask(0.06, 0, -0.44, 0.45, 1); cask(0.05, 0.98, 0.02, 0.4, 0.82);
  } else for (const x of [-0.55, 0.55]) {
    Y.form(x - 0.52, x + 0.52, 0.2, 1.24, -0.8, 0.7, (a, b, c) => Math.hypot(a - x, b - 0.72) - 0.5 * (0.84 + Math.cos(((c + 0.05) / 1.5) * 3.14) * 0.16), (a, b, c) => {
      if (c > 0.6) return Math.hypot(a - x, b - 0.72) > 0.36 ? OAK[4] : planks(seed, 0.2, a, b, 1);
      return hoops(c + 0.05, 1.5) ? JET[4] : stave(Math.atan2(b - 0.72, a - x));
    });
    for (const z of [-0.5, 0.4]) Y.box(x - 0.54, x + 0.54, 0, 0.3, z - 0.1, z + 0.1, OAK[1]);
    Y.bar([x, 0.44, 0.66], [x, 0.4, 0.86], 0.045, GILT[3]);
    Y.box(x - 0.1, x + 0.1, 0.44, 0.52, 0.78, 0.86, GILT[4]);
  }
  return Y.done();
}

/** Blocks of ice under straw and sacking, breathing cold. */
export function buildIce(seed = 1) {
  const Y = yard(9, [-1.2, 1.2, 0, 1.6, -0.9, 0.9]);
  const ice = [0x5a86a8, 0x84b0cc, 0xaed2e4, 0xd4ecf6];
  for (const [x, y, z, w, h, d] of [[-0.6, 0, 0.1, 0.52, 0.6, 0.6], [0.52, 0, 0.02, 0.52, 0.55, 0.64], [-0.1, 0.6, -0.06, 0.56, 0.5, 0.5]]) {
    Y.box(x - w, x + w, y, y + h, z - d, z + d, (a, b, c) => {
      const e = Math.min(w - Math.abs(a - x), h / 2 - Math.abs(b - y - h / 2), d - Math.abs(c - z));
      return e > 0.13 ? 0 : Math.abs(a - x + (b - y) * 0.6 - 0.1) < 0.06 ? ice[3] | GLOW : b > y + h - 0.12 ? ice[3] : ice[1 + (c > z ? 1 : 0)];
    });
  }
  Y.form(-1.2, 1.2, 0, 0.24, -0.9, 0.9, (x, y, z) => Math.hypot(x / 1.2, z / 0.9) - 0.7 - vnoise(x * 3, z * 3, seed, 1957) * 0.4 + y * 0.8, (x, y, z) => GILT[vnoise(x * 6, z * 6, seed, 1962) > 0.5 ? 3 : 2]);
  Y.box(-0.3, 0.16, 0.6, 1.2, -0.6, 0.52, (x, y, z) => (y > 1.1 || z > 0.44 ? BONE[Math.sin(z * 14) > 0.2 ? 2 : 1] : 0));
  return Y.done();
}

/** A hide laced into its frame to dry, leaning back to a wall at -z. */
export function buildHide(seed = 1) {
  const Y = yard(12, [-1.1, 1.1, 0, 2.6, -0.5, 0.4]);
  const lean = (y) => 0.24 - y * 0.2;
  for (const s of [-1, 1]) Y.bar([s * 0.98, 0, lean(0)], [s * 0.94, 2.5, lean(2.5)], 0.07, OAK[2]);
  for (const y of [0.3, 2.3]) Y.bar([-1.05, y, lean(y)], [1.05, y, lean(y)], 0.065, OAK[3]);
  const fur = pick([[COPPER[1], COPPER[2], 0xb07850], [JET[2], JET[3], JET[4]], [BONE[1], BONE[2], BONE[3]]], seed, 3);
  Y.form(-0.9, 0.9, 0.4, 2.25, -0.4, 0.4, (x, y, z) => {
    const v = (y - 1.32) / 0.86;
    // Four corners pulled out to the frame, the flanks drawn in.
    const w = 0.5 + Math.abs(v) ** 2.4 * 0.34 + (vnoise(1, y * 5, seed, 1958) - 0.5) * 0.1;
    return Math.max(Math.abs(x) - w, Math.abs(z - lean(y)) - 0.05, Math.abs(v) - 0.94 + Math.max(0, 0.42 - Math.abs(x)) * 0.36);
  }, (x, y) => (Math.abs(x) < 0.07 ? fur[0] : fur[vnoise(x * 3, y * 3, seed, 1959) > 0.52 ? 2 : 1]));
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const y = 0.5 + k * 0.42; Y.bar([s * 0.94, y, lean(y)], [s * (0.56 + Math.abs((y - 1.32) / 0.86) ** 2.4 * 0.3), y + 0.05, lean(y)], 0.025, LINEN[3]); }
  return Y.done();
}

/** Shelves on a wall, 2.6 m of them: 0 crocks and jars, 1 copper pans, 2 bottles and flasks that are lit a little, 3 loaves and cheeses. Back to -z. */
export function buildShelves(kind = 0, seed = kind) {
  const Y = yard(13, [-1.35, 1.35, 0, 3, -0.1, 0.62]);
  Y.box(-1.3, 1.3, 0, 2.86, -0.1, 0, OAK[1]);
  for (const x of [-1.26, 1.26]) Y.box(x - 0.07, x + 0.07, 0, 2.86, -0.1, 0.5, OAK[3]);
  const rows = [0.1, 0.78, 1.42, 2.04, 2.62];
  rows.forEach((y, r) => {
    Y.box(-1.3, 1.3, y - 0.08, y, -0.1, 0.54, r === 4 ? OAK[4] : OAK[3]);
    for (let x = -1.08, k = 0; x < 1.12; k++) {
      const d = h1(k + r * 13, seed);
      const w = 0.13 + d * 0.07;
      if (r === 0) { if (k < 4) crock(Y, -0.9 + k * 0.6, y, 0.22, 0.22, 0.38, k % 2 ? BONE : COPPER); x += 0.5; continue; }
      if (kind === 0) crock(Y, x, y, 0.22, w, 0.2 + h1(k, seed, r) * 0.16, [BONE, COPPER, MARBLE, BRONZE][Math.floor(d * 4)]);
      else if (kind === 1) { Y.rod(x, 0.22, y, y + 0.2 + d * 0.1, w, COPPER, w * 1.12); Y.rod(x, 0.22, y + 0.2 + d * 0.1, y + 0.25 + d * 0.1, w * 1.2, COPPER[4]); }
      else if (kind === 2) {
        const c = [0x3f9a6a, 0xa83248, 0x5a68c0, 0xc08a30][Math.floor(d * 4)];
        Y.rod(x, 0.22, y, y + 0.22, w * 0.72, c | (d > 0.4 ? GLOW : 0)); Y.rod(x, 0.22, y + 0.22, y + 0.36, 0.045, mix(c, 0xffffff, 0.3)); Y.box(x - 0.045, x + 0.045, y + 0.36, y + 0.42, 0.18, 0.27, OAK[4]);
      } else if (d > 0.5) Y.ball(x, y + 0.1, 0.24, w * 1.1, 0.13, 0.2, (a) => (mod(a * 7, 1) < 0.24 ? GILT[4] : COPPER[3])); else Y.rod(x, 0.22, y, y + 0.17, w * 1.1, (a, b) => (b > y + 0.11 ? GILT[4] : 0xb87a34));
      x += w * 2 + 0.08;
    }
  });
  return Y.done();
}

/** Two metres of the scullery's long table, two across: 0 plates by the hundred, 1 copper and a basin, 2 dough and roots, 3 silver to be cleaned. Runs along x. */
export function buildBench(kind = 0, seed = kind) {
  const Y = yard(14, [-1, 1, 0, 2, -1, 1]);
  for (const z of [-0.78, 0.78]) Y.box(-0.12, 0.12, 0, 0.86, z - 0.1, z + 0.1, OAK[2]);
  Y.box(-1, 1, 0.18, 0.27, -0.8, 0.8, (x, y, z) => planks(seed + 5, 0.34, z, x));
  Y.box(-1, 1, 0.86, 1, -0.96, 0.96, (x, y, z) => (y < 0.93 ? OAK[2] : planks(seed + 6, 0.3, z, x, 3)));
  const plates = (x, z, n, r = 0.2) => { for (let k = 0; k < n; k++) Y.rod(x + (h1(k, seed) - 0.5) * 0.05, z, 1 + k * 0.075, 1.075 + k * 0.075, r - (k % 2) * 0.05, k % 2 ? MARBLE[2] : MARBLE[4]); Y.rod(x, z, 1 + n * 0.075, 1.07 + n * 0.075, r * 0.6, 0x3a5a9c); };
  const pot = (x, y, z, r, h) => { Y.rod(x, z, y, y + h, r, COPPER); Y.rod(x, z, y + h - 0.07, y + h, r + 0.04, COPPER[4]); Y.rod(x, z, y + h - 0.07, y + h, r - 0.05, JET[0]); for (const s of [-1, 1]) Y.box(x + s * (r + 0.05) - 0.05, x + s * (r + 0.05) + 0.05, y + h * 0.5, y + h * 0.7, z - 0.07, z + 0.07, GILT[3]); };
  if (kind === 0) for (const [x, z, n] of [[-0.68, -0.6, 9], [-0.2, -0.64, 13], [0.3, -0.56, 7], [0.76, -0.62, 11], [-0.7, 0.1, 4], [0.72, 0.34, 6]]) plates(x, z, n);
  if (kind === 0) { Y.rod(0, 0.4, 1, 1.24, 0.34, OAK, 0.4); Y.rod(0, 0.4, 1.18, 1.22, 0.36, 0x9cc4d4); for (let k = 0; k < 7; k++) Y.ball(Math.cos(k * 2.4) * 0.22, 1.25, 0.4 + Math.sin(k * 2.4) * 0.22, 0.09, 0.07, 0.09, MARBLE[5]); }
  if (kind === 1) { pot(-0.6, 1, -0.4, 0.32, 0.46); pot(0.2, 1, -0.56, 0.24, 0.34); pot(0.68, 1, 0.1, 0.27, 0.3); Y.rod(-0.3, 0.44, 1, 1.09, 0.34, COPPER[3]); Y.box(-0.02, 0.56, 1.03, 1.1, 0.4, 0.48, COPPER[2]); for (let k = 0; k < 4; k++) Y.box(0.3 + k * 0.13, 0.36 + k * 0.13, 1, 1.05, 0.36, 0.8, k % 2 ? OAK[4] : SILVER[4]); }
  if (kind === 2) {
    Y.form(-0.9, 0.1, 1, 1.035, -0.6, 0.5, (x, y, z) => Math.hypot((x + 0.4) / 0.5, z / 0.52) - 1, LINEN[5]);
    Y.ball(-0.44, 1.08, -0.02, 0.27, 0.13, 0.22, WAX[3]); Y.bar([-0.78, 1.09, 0.4], [-0.1, 1.09, 0.32], 0.07, OAK[5]);
    for (let k = 0; k < 10; k++) { const [x, z] = [0.34 + (k % 4) * 0.17, -0.6 + Math.floor(k / 4) * 0.2]; if (k % 3) Y.ball(x, 1.08, z, 0.08, 0.075, 0.08, pick([COPPER[4], 0xb07a94, LEAF[5]], k, seed)); else Y.bar([x, 1.06, z], [x + 0.1, 1.06, z + 0.24], 0.05, COPPER[3]); }
    Y.ball(0.6, 1.14, 0.5, 0.26, 0.16, 0.2, (x) => (mod(x * 6, 1) < 0.2 ? GILT[4] : COPPER[3]));
  }
  if (kind === 3) {
    for (const [x, z, h] of [[-0.72, -0.5, 0.7], [-0.4, -0.66, 0.5], [0.72, -0.5, 0.62]]) { Y.rod(x, z, 1, 1 + h * 0.55, 0.12, SILVER, 0.09); Y.rod(x, z, 1 + h * 0.55, 1 + h, 0.055, SILVER[4], 0.09); Y.bar([x + 0.09, 1 + h * 0.9, z], [x + 0.2, 1 + h * 0.4, z], 0.03, SILVER[5]); }
    Y.form(-0.2, 0.5, 1, 1.07, -0.4, 0.2, (x, y, z) => Math.hypot((x - 0.15) / 0.34, (z + 0.1) / 0.26) - 1, (x, y, z) => (Math.hypot((x - 0.15) / 0.34, (z + 0.1) / 0.26) > 0.8 ? SILVER[5] : SILVER[3]));
    Y.form(-0.8, -0.2, 1, 1.07, 0.2, 0.8, (x, y, z) => vnoise(x * 5, z * 5, seed, 1960) * 0.3 + Math.hypot((x + 0.5) / 0.3, (z - 0.5) / 0.26) - 1.1, VELVET[3]);
    for (let k = 0; k < 8; k++) Y.box(0.1 + k * 0.095, 0.14 + k * 0.095, 1, 1.05, 0.44, 0.82, SILVER[k % 2 ? 5 : 3]);
  }
  return Y.done();
}

/** The scullery's own hearth: five metres of it, a cauldron on its crane, birds on the spit. The flames are drawn apart, at z 0.5. Back to -z. */
export function buildRange(seed = 1) {
  const Y = yard(10, [-2.6, 2.6, 0, 4.2, -0.4, 1.7]);
  const brick = (x, y) => (mod(y, 0.24) < 0.06 || mod(x + (Math.floor(y / 0.24) & 1) * 0.26 + 9, 0.52) < 0.06 ? 0x3a2220 : [0x6a3428, 0x7c4030, 0x5c2c24][Math.floor(h1(Math.floor(y / 0.24), Math.floor((x + (Math.floor(y / 0.24) & 1) * 0.26 + 9) / 0.52)) * 3)]);
  Y.box(-2.6, 2.6, 0, 0.16, -0.4, 1.7, (x, y, z) => (z > 1.56 ? ASH[4] : ASH[2]));
  Y.form(-2.5, 2.5, 0.16, 2.5, -0.4, 1.1, () => -1, (x, y, z) => {
    const m = y < 1.5 ? Math.abs(x) - 1.8 : Math.hypot(x / 1.8, (y - 1.5) / 0.5) - 1;
    return m < 0 ? (z > -0.2 ? CUT : 0x0c090c) : m < 0.13 ? ASH[3] : brick(x + z, y);
  });
  Y.box(-2.6, 2.6, 2.5, 2.7, -0.4, 1.4, (x, y, z) => (z > 1.3 ? OAK[4] : OAK[2]));
  Y.form(-2.6, 2.6, 2.7, 4.2, -0.4, 1.1, (x, y, z) => Math.max(Math.abs(x) - 2.3 + (y - 2.7) * 0.7, z - 1 + (y - 2.7) * 0.5), (x, y, z) => brick(x + z, y));
  Y.form(-1.5, 1.5, 0.16, 0.36, -0.1, 0.9, (x, y, z) => Math.hypot(x / 1.5, (z - 0.4) / 0.6) - 1, (x, y, z) => (vnoise(x * 4, 3, z * 4, 1961) > 0.45 ? EMBER : COPPER[0]));
  for (const z of [0.16, 0.6]) Y.bar([-1.2, 0.42, z], [1.2, 0.42, z + 0.05], 0.13, OAK[1]);
  // The crane, the cauldron on it and what is in it.
  Y.bar([-1.6, 1.8, 0.4], [0.1, 1.8, 0.5], 0.05, JET[4]);
  Y.bar([-0.5, 1.8, 0.46], [-0.5, 1.5, 0.46], 0.035, JET[4]);
  Y.form(-1.05, 0.05, 0.62, 1.46, -0.1, 1.02, (x, y, z) => { const o = Math.hypot(x + 0.5, z - 0.46); return Math.hypot(o / 0.5, (y - 1.16) / (y < 1.16 ? 0.5 : 0.62)) - 1 + (y > 1.3 ? 0.2 : 0); }, (x, y, z) => (y > 1.36 && Math.hypot(x + 0.5, z - 0.46) < 0.38 ? 0x7aa04a | GLOW : JET[y > 1.32 ? 4 : 2]));
  Y.bar([0.3, 1.1, 0.5], [1.7, 1.1, 0.5], 0.035, SILVER[2]);
  for (const x of [0.66, 1.14]) { Y.ball(x, 1.1, 0.5, 0.2, 0.16, 0.16, COPPER); Y.ball(x + 0.14, 1.02, 0.62, 0.08, 0.06, 0.06, COPPER[3]); }
  // Ladles, a string of onions, plates on the shelf.
  for (let k = 0; k < 6; k++) { const x = -2.2 + k * 0.17; Y.box(x - 0.03, x + 0.03, 1.9, 2.4, 1.1, 1.16, OAK[4]); Y.ball(x, 1.86, 1.15, 0.075, 0.075, 0.07, k % 2 ? COPPER : SILVER); }
  for (let k = 0; k < 6; k++) Y.ball(2.24 + (k % 2 ? 0.06 : -0.06), 2.3 - k * 0.13, 1.18, 0.09, 0.08, 0.09, k % 2 ? GILT[4] : COPPER[3]);
  for (let k = 0; k < 9; k++) if (k !== 4) Y.rod(-2.2 + k * 0.55, 1.12, 2.7, 2.94 + (k % 2) * 0.12, 0.17, k % 3 === 0 ? COPPER : k % 3 === 1 ? MARBLE : JET);
  return Y.done();
}

/** Pans and skimmers hung in a row from a bar on the wall. Hung from y 0; back to -z. */
export function buildPans(seed = 1) {
  const Y = yard(13, [-1.3, 1.3, -1.3, 0.15, 0, 0.4]);
  Y.bar([-1.25, 0, 0.14], [1.25, 0, 0.14], 0.045, JET[4]);
  for (let k = 0; k < 5; k++) {
    const x = -1 + k * 0.5;
    const r = 0.23 - k * 0.022;
    Y.box(x - 0.04, x + 0.04, -0.5, 0, 0.1, 0.18, JET[3]);
    Y.form(x - r, x + r, -0.5 - r * 2, -0.5, 0.06, 0.26, (a, y) => Math.hypot(a - x, y + 0.5 + r) - r, (a, y, z) => (z > 0.18 ? (Math.hypot(a - x, y + 0.5 + r) > r - 0.075 ? COPPER[4] : 0) : COPPER[k % 2 ? 2 : 3]));
  }
  return Y.done();
}

/* ------------------------------------------------------------ the chapel and the ossuary ------------------------------------------------------------ */

/** Three metres of a pew `w` deep on the floor, its back to +x: who sits in it looks to -x. Runs along z. */
export function buildPew(seed = 1, w = 2) {
  const Y = yard(12, [-w / 2, w / 2, 0, 1.75, -1.5, 1.5]);
  const b = w / 2;
  const end = (x, y) => {
    const u = (x + b) / w;
    const top = u > 0.74 ? 1.5 : u > 0.6 ? 1.5 - (0.74 - u) * 4 : u > 0.24 ? 0.94 - (0.6 - u) * 0.3 : 0.84;
    return y - top;
  };
  for (const s of [-1, 1]) Y.form(-b, b, 0, 1.6, s * 1.42 - 0.08, s * 1.42 + 0.08, (x, y) => end(x, y), (x, y, z) => (end(x, y) > -0.12 ? OAK[4] : Math.hypot(x - b * 0.1, y - 0.5) < 0.16 ? OAK[4] : OAK[2]));
  const seat = w > 1.5 ? 0.25 : 0;
  Y.box(seat - 0.35, seat + 0.4, 0.46, 0.56, -1.42, 1.42, (x, y, z) => planks(seed, 0.4, x, z, 1));
  Y.box(seat - 0.3, seat + 0.24, 0.56, 0.64, -1.3, 1.3, (x, y, z) => (Math.abs(mod(z + 1.5, 0.72) - 0.36) < 0.05 ? VELVET[1] : VELVET[3]));
  Y.box(b - 0.24, b - 0.1, 0.1, 1.42, -1.42, 1.42, (x, y, z) => (y > 1.3 || y < 0.24 ? OAK[4] : Math.abs(mod(z, 0.71) - 0.355) > 0.3 ? OAK[4] : OAK[2]));
  if (w > 1.5) {
    // The rail in front with the books on it, the board to kneel on.
    Y.box(-b, -b + 0.12, 0.1, 0.96, -1.42, 1.42, (x, y, z) => (y > 0.84 ? OAK[4] : OAK[2]));
    Y.box(-b, -b + 0.4, 0.96, 1.04, -1.42, 1.42, OAK[4]);
    Y.box(-b + 0.3, -b + 0.62, 0.14, 0.26, -1.36, 1.36, (x, y) => (y > 0.2 ? VELVET[2] : OAK[1]));
    for (let k = 0; k < 4; k++) if (h1(k, seed) > 0.3) Y.box(-b + 0.08, -b + 0.34, 1.04, 1.13, -1.1 + k * 0.7 - 0.13, -1.1 + k * 0.7 + 0.13, k % 2 ? JET[3] : VELVET[2]);
  }
  Y.box(b - 0.24, b - 0.08, 1.42, 1.5, -1.42, 1.42, OAK[5]);
  for (const z of [-1.42, 1.42]) { Y.rod(b - 0.16, z, 1.48, 1.56, 0.09, SILVER[3]); if (z > 0) candle(Y, b - 0.16, 1.54, z - 0.0, 0.14, 0.05); }
  return Y.done();
}

/** The altar: black marble under white linen, the house's crescent over it in silver thorns, candles by the score. Five metres across, back to -z. */
export function buildAltar(seed = 1) {
  const Y = yard(11, [-3.1, 3.1, 0, 4, -0.7, 2.2]);
  for (const [y, w, d] of [[0, 3.1, 2.2], [0.2, 2.75, 1.8]]) Y.box(-w, w, y, y + 0.2, -0.7, d, (x, b, z) => (z > d - 0.12 || Math.abs(x) > w - 0.12 ? MARBLE[3] : JET[2 + (Math.floor((x + 9) / 0.8) + Math.floor((z + 9) / 0.8)) % 2]));
  Y.box(-2.1, 2.1, 0.4, 1.34, 0.1, 1.2, (x, y, z) => (z > 1.1 ? (Math.abs(mod(x + 0.35, 0.7) - 0.35) < 0.24 && y < 1.1 && y > 0.55 ? (Math.hypot(mod(x + 0.35, 0.7) - 0.35, y - 0.84) < 0.13 ? SILVER[4] : VELVET[1]) : JET[3]) : JET[2]));
  Y.box(-2.2, 2.2, 1.34, 1.5, 0, 1.3, (x, y, z) => (Math.abs(x) < 1.5 ? LINEN[y > 1.42 ? 5 : 4] : JET[4]));
  Y.form(-1.5, 1.5, 0.7, 1.45, 1.2, 1.32, (x, y) => 0.86 + Math.abs(mod(x, 0.5) - 0.25) * 0.5 - y, (x, y) => (y < 1 + Math.abs(mod(x, 0.5) - 0.25) * 0.5 ? SILVER[4] : Math.abs(x) < 0.3 ? VELVET[3] : LINEN[4]));
  // Behind it: panels, and the crescent in its ring of thorns.
  Y.form(-2.5, 2.5, 0.4, 2.6, -0.7, -0.1, (x, y) => y - 2.5 + Math.abs(mod(x + 0.5, 1) - 0.5) * 0.7, (x, y, z) => {
    const u = Math.abs(mod(x + 0.5, 1) - 0.5);
    return u > 0.42 ? GILT[3] : y > 2.1 ? GILT[2] : u < 0.13 && y > 1.6 && y < 2 ? LINEN[3] : u < 0.18 && y > 0.9 && y < 1.62 ? [VELVET[3], 0x2c4a7c, JET[3], 0x5a3a78, VELVET[3]][Math.floor(x + 2.5)] || VELVET[3] : JET[1];
  });
  Y.form(-0.95, 0.95, 2.1, 4, -0.5, -0.3, (x, y) => {
    const v = y - 3.05;
    const r = Math.hypot(x, v);
    const t = Math.abs(mod(Math.atan2(v, x) * 1.9099, 1) - 0.5);
    return (r < 0.62 && Math.hypot(x, v - 0.28) > 0.5) || (r > 0.7 && r < 0.93 - t * 0.44) || (Math.abs(x) < 0.07 && v < -0.6) ? -1 : 1;
  }, (x, y) => (Math.hypot(x, y - 3.05) > 0.68 ? SILVER[2] : SILVER[5]));
  for (const [x, h] of [[-1.9, 0.5], [-1.55, 0.34], [-1.2, 0.62], [1.2, 0.62], [1.55, 0.34], [1.9, 0.5]]) { Y.rod(x, 0.36, 1.5, 1.6, 0.1, SILVER[4]); candle(Y, x, 1.6, 0.36, h, 0.065); }
  for (let k = 0; k < 9; k++) candle(Y, -2.6 + (k % 3) * 0.24, 0.2, 1.1 + Math.floor(k / 3) * 0.24, 0.2 + h1(k, seed) * 0.4, 0.06);
  for (let k = 0; k < 9; k++) candle(Y, 2.12 + (k % 3) * 0.24, 0.2, 1.1 + Math.floor(k / 3) * 0.24, 0.2 + h1(k, seed, 1) * 0.4, 0.06);
  // The book, and the cup.
  Y.box(-0.42, 0.1, 1.5, 1.6, 0.5, 0.86, (x) => (Math.abs(x + 0.16) < 0.04 ? VELVET[2] : LINEN[5]));
  Y.rod(0.42, 0.62, 1.5, 1.56, 0.12, GILT); Y.rod(0.42, 0.62, 1.56, 1.76, 0.04, GILT); Y.rod(0.42, 0.62, 1.74, 1.96, 0.09, GILT, 0.14);
  return Y.done();
}

/** The rose window, `r` metres to its rim: twelve petals of coloured glass round a red heart, lit from where there is no sky. Its middle is at y 0; back to -z. */
export function buildRoseWindow(r = 2.7) {
  const Y = yard(11, [-r - 0.4, r + 0.4, -r - 0.4, r + 0.4, -0.3, 0.4]);
  const glass = [0xb02840, 0x5a3cb0, 0x2c5cc0, 0xd08a2c, 0x8c2c80, 0x3a86c8];
  Y.form(-r - 0.4, r + 0.4, -r - 0.4, r + 0.4, -0.3, 0.3, (x, y) => Math.hypot(x, y) - r - 0.36, (x, y, z) => {
    const o = Math.hypot(x, y);
    const a = mod(Math.atan2(y, x) / 6.2832 * 12 + 0.5, 12);
    const u = Math.abs(a - Math.floor(a) - 0.5);
    const side = u * o * 0.5236;
    if (o > r) return z > 0.12 && o > r + 0.18 ? 0 : Math.abs(mod(a, 1) - 0.5) < 0.06 ? ASH[2] : ASH[4];
    // Stone between the panes stands forward of them.
    const lead = o < 0.62 ? Math.abs(o - 0.56) < 0.07 : o < 1.5 ? Math.min((0.5 - u) * o * 0.5236, Math.abs(o - 1.46)) < 0.07 : Math.min(Math.abs(Math.hypot(o - 2.02, side) - 0.42), Math.abs(o - r + 0.05)) < 0.065;
    if (lead) return z > 0.2 ? 0 : ASH[o < 0.62 ? 5 : 3];
    if (z > 0.02) return 0;
    if (o < 0.56) return (o < 0.24 ? 0xffd8b0 : 0xe83c4c) | GLOW;
    const k = Math.floor(a);
    if (o < 1.5) return (o < 0.96 ? glass[(k + 3) % 6] : glass[k % 6]) | GLOW;
    const petal = Math.hypot(o - 2.02, side);
    return (petal < 0.16 ? 0xffc8a0 : petal < 0.42 ? glass[(k + 1) % 2 ? 0 : 2] : 0x34307c) | GLOW;
  });
  return Y.done();
}

/** A censer of silver on three chains, `l` metres under where it hangs (y 0): coals in it. */
export function buildCenser(l = 3.4) {
  const Y = yard(13, [-0.4, 0.4, -l - 0.3, 0, -0.4, 0.4]);
  for (let k = 0; k < 3; k++) { const a = k * 2.094; for (let i = 0; i < l * 6; i++) { const t = i / (l * 6); const r = 0.27 * t; if (i % 2 === 0 || t > 0.8) Y.box(Math.cos(a) * r - 0.035, Math.cos(a) * r + 0.035, -t * (l - 0.2) - 0.12, -t * (l - 0.2), Math.sin(a) * r - 0.035, Math.sin(a) * r + 0.035, SILVER[2 + (i & 1)]); } }
  Y.form(-0.4, 0.4, -l - 0.3, -l + 0.36, -0.4, 0.4, (x, y, z) => Math.hypot(x / 0.34, (y + l) / 0.28, z / 0.34) - 1, (x, y, z) => (Math.abs(y + l) < 0.05 ? SILVER[5] : y > -l && mod(Math.atan2(z, x) * 1.2732, 1) < 0.4 ? EMBER : SILVER[y > -l ? 3 : 2]));
  Y.rod(0, 0, -l + 0.24, -l + 0.44, 0.13, SILVER, 0.04);
  Y.ball(0, -l - 0.26, 0, 0.09, 0.08, 0.09, SILVER);
  return Y.done();
}

/** A rack of votive lights, some burnt down: along x, back to -z. */
export function buildVotives(seed = 1) {
  const Y = yard(13, [-1.2, 1.2, 0, 1.9, -0.6, 0.6]);
  for (const x of [-1.05, 1.05]) Y.box(x - 0.05, x + 0.05, 0, 1.3, -0.5, -0.4, JET[4]);
  for (let r = 0; r < 4; r++) {
    const [y, z] = [0.55 + r * 0.26, 0.42 - r * 0.28];
    Y.box(-1.1, 1.1, y - 0.07, y, z - 0.13, z + 0.13, r % 2 ? JET[4] : JET[3]);
    for (const x of [-1.05, 1.05]) Y.box(x - 0.045, x + 0.045, 0, y, z - 0.045, z + 0.045, JET[3]);
    for (let k = 0; k < 9; k++) if (h1(k + r * 9, seed) > 0.14) candle(Y, -0.96 + k * 0.24, y, z, 0.08 + h1(k, seed, r) * 0.2, 0.055);
  }
  return Y.done();
}

/** Skulls and long bones laid up in a niche as neatly as wine, 2.4 m of it. Back to -z. */
export function buildSkulls(seed = 1, w = 2.4, tall = 2.8) {
  const Y = yard(11, [-w / 2, w / 2, 0, tall, -0.3, 0.5]);
  const h = w / 2;
  Y.box(-h, h, 0, tall, -0.3, -0.05, JET[1]);
  for (const s of [-1, 1]) Y.box(s * (h - 0.1) - 0.1, s * (h - 0.1) + 0.1, 0, tall, -0.3, 0.44, (x, y) => (mod(y, 0.6) < 0.1 ? ASH[2] : ASH[3]));
  Y.box(-h, h, tall - 0.2, tall, -0.3, 0.5, ASH[4]);
  const rows = Math.floor((tall - 0.3) / 0.39);
  for (let r = 0; r < rows; r++) {
    const y = 0.02 + r * 0.39;
    if (r % 3 === 2) {
      // Thigh bones, end on.
      for (let k = 0; k < 9; k++) for (let j = 0; j < 2; j++) Y.ball(-h + 0.3 + k * ((w - 0.6) / 8), y + 0.09 + j * 0.18, 0.12, 0.105, 0.09, 0.2, BONE[2 + ((k + j) % 3)]);
      continue;
    }
    const n = 6;
    for (let k = 0; k < n; k++) {
      const x = -h + 0.38 + (k + (r % 2) * 0.12) * ((w - 0.76) / (n - 1)) * 0.98;
      const c = BONE[3 + Math.floor(h1(k, seed, r) * 2.4)];
      Y.form(x - 0.17, x + 0.17, y, y + 0.37, -0.1, 0.36, (a, b, z) => Math.min(Math.hypot((a - x) / 0.165, (b - y - 0.22) / 0.165, (z - 0.12) / 0.2) - 1, Math.max(Math.abs(a - x) - 0.1, Math.abs(b - y - 0.07) - 0.07, Math.abs(z - 0.16) - 0.14)), (a, b, z) => (z > 0.18 && Math.abs(Math.abs(a - x) - 0.075) < 0.045 && Math.abs(b - y - 0.2) < 0.05 ? JET[0] : b < y + 0.07 && z > 0.2 && mod((a - x) * 11, 1) < 0.4 ? BONE[1] : c));
    }
  }
  candle(Y, -h + 0.1, tall, 0.2, 0.26, 0.07); candle(Y, h - 0.12, tall - 0.02, 0.24, 0.14, 0.07);
  return Y.done();
}

/** A drift of bones against a wall, a few skulls on it. Back to -z. */
export function buildBoneHeap(seed = 1, w = 1.4) {
  const Y = yard(11, [-w - 0.2, w + 0.2, 0, 1, -0.6, 1]);
  const at = (x, z) => 0.62 * Math.max(0, 1 - Math.hypot(x / w, (z + 0.4) / 1.2)) ** 0.7;
  Y.form(-w, w, 0, 0.6, -0.6, 0.9, (x, y, z) => y - at(x, z) + 0.06, BONE[1]);
  for (let k = 0; k < 30; k++) {
    const [x, z] = [(h1(k, seed) - 0.5) * 1.8 * w, -0.5 + h1(k, seed, 1) * 1.1];
    const t = h1(k, seed, 2) * 3.14;
    const y = at(x, z) + 0.03;
    const [c, s] = [Math.cos(t) * 0.24, Math.sin(t) * 0.24];
    Y.bar([x - c, y, z - s], [x + c, y + 0.05, z + s], 0.05, BONE[2 + (k % 3)]);
  }
  for (let k = 0; k < 5; k++) { const [x, z] = [(k - 2) * w * 0.36 + (h1(k, seed, 5) - 0.5) * 0.3, (h1(k, seed, 6) - 0.3) * 0.5]; const y = at(x, z) + 0.1; Y.ball(x, y, z, 0.17, 0.17, 0.2, (a, b, c) => (c > z + 0.08 && Math.abs(Math.abs(a - x) - 0.075) < 0.045 && Math.abs(b - y) < 0.045 ? JET[0] : BONE[4])); }
  return Y.done();
}

/** A light made of what was to hand: skulls and thigh bones in a ring, a candle on each. Hangs from y 0. */
export function buildBoneLamp(seed = 1) {
  const Y = yard(12, [-1.5, 1.5, -2.8, 0, -1.5, 1.5]);
  for (let k = 0; k < 12; k++) {
    const [a, b] = [k * 0.5236, (k + 1) * 0.5236];
    Y.bar([Math.cos(a) * 1.15, -2.36, Math.sin(a) * 1.15], [Math.cos(b) * 1.15, -2.36, Math.sin(b) * 1.15], 0.06, BONE[3 + (k & 1)]);
    if (k % 2) continue;
    const [x, z] = [Math.cos(a) * 1.18, Math.sin(a) * 1.18];
    Y.ball(x, -2.2, z, 0.17, 0.17, 0.17, (p, q, r) => (Math.hypot(p - x * 1.12, q + 2.2, r - z * 1.12) < 0.09 ? JET[0] : BONE[4]));
    candle(Y, x, -2.05, z, 0.2, 0.055);
    Y.bar([x, -2.3, z], [x * 0.2, -1.2, z * 0.2], 0.045, BONE[k % 4 ? 3 : 2]);
  }
  for (let y = -1.3; y < 0; y += 0.2) Y.ball(0, y, 0, 0.1, 0.09, 0.1, BONE[3 + (Math.round(y * 5) & 1)]);
  Y.ball(0, -1.42, 0, 0.21, 0.21, 0.22, BONE);
  return Y.done();
}

/** Whoever built the house, on their own tomb: two metres by six, hands folded, a hound at the feet. Lies along z, the head to -z. */
export function buildTomb(seed = 1) {
  const Y = yard(11, [-1, 1, 0, 1.4, -3, 3]);
  Y.box(-1, 1, 0, 0.24, -3, 3, ASH[3]);
  Y.box(-0.84, 0.84, 0.24, 1.0, -2.84, 2.84, (x, y, z) => {
    const u = Math.abs(x) > 0.72 ? z : x;
    const n = mod(u + 0.35, 0.7) - 0.35;
    if (Math.abs(n) > 0.27 || y > 0.9 || y < 0.32) return MARBLE[2];
    return Math.hypot(n, y - 0.72) < 0.09 || (Math.abs(n) < 0.12 && y < 0.62) ? MARBLE[4] : JET[2];
  });
  Y.box(-0.96, 0.96, 1.0, 1.16, -2.96, 2.96, (x, y, z) => (Math.max(Math.abs(x) - 0.96, Math.abs(z) - 2.96) > -0.13 ? SILVER[3] : JET[3]));
  const lid = 1.16;
  const shapes = [
    slab('pillow', [0, lid + 0.12, -2.2], [0.56, 0.12, 0.34], 0.08), ell('face', [0, lid + 0.42, -2.12], [0.2, 0.2, 0.25]), ell('crown', [0, lid + 0.42, -2.28], [0.23, 0.23, 0.12], { hard: true }),
    ell('robe', [0, lid + 0.28, -1.36], [0.46, 0.26, 0.56]), path('robe', [[0, lid + 0.24, -1.1], [0, lid + 0.24, 0.6], [0, lid + 0.26, 1.7]], 0.4, 0.34), ...both((k) => [path('robe', [[k * 0.44, lid + 0.3, -1.62], [k * 0.46, lid + 0.3, -0.9], [k * 0.08, lid + 0.52, -1.0]], 0.13, 0.09), ell('robe', [k * 0.15, lid + 0.42, 1.78], [0.1, 0.2, 0.12])]),
    path('blade', [[0, lid + 0.56, -0.9], [0, lid + 0.5, 1.2]], 0.05, 0.05, { hard: true, flat: 0.5 }), path('blade', [[-0.24, lid + 0.56, -0.74], [0.24, lid + 0.56, -0.74]], 0.05, 0.05, { hard: true }),
    ell('hound', [0, lid + 0.2, 2.34], [0.5, 0.2, 0.24]), ell('hound', [0.46, lid + 0.28, 2.18], [0.17, 0.15, 0.2]),
  ];
  const lying = cast(carveForm({
    K: 11, box: [-0.75, 0.75, lid, lid + 0.8, -2.65, 2.65], shapes, blend: 0.1, core: MARBLE[1],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'blade' ? SILVER[4] : q.tag === 'crown' ? GILT[3 + (mod(q.x * 6, 1) < 0.5 ? 0 : 1)] : q.tag === 'pillow' ? VELVET[q.ny > 0.5 ? 3 : 2] : marble(q, MARBLE, q.tag === 'robe' ? Math.sin(q.x * 16) * 0.12 : 0.1)),
  }), 1);
  return [...Y.done(), ...lying];
}

/* ------------------------------------------------------------ the dungeon ------------------------------------------------------------ */

/** A round cage of iron, four metres by three on the floor, its door standing open; a chain goes up from the crown of it. */
export function buildCage(seed = 1) {
  const Y = yard(9, [-2, 2, 0, 5.4, -1.5, 1.5]);
  const [a, b] = [1.82, 1.36];
  const e = (x, z) => Math.hypot(x / a, z / b);
  Y.form(-2, 2, 0, 0.22, -1.5, 1.5, (x, y, z) => e(x, z) - 1.04, (x, y, z) => (e(x, z) > 0.9 ? JET[3] : planks(seed, 0.34, x, z, 0)));
  const n = 22;
  for (let k = 0; k < n; k++) {
    const t = (k / n) * 6.283;
    const [x, z] = [Math.cos(t) * a * 0.96, Math.sin(t) * b * 0.96];
    if (k < 4 || k > 6) Y.box(x - 0.055, x + 0.055, 0.2, 2.3, z - 0.055, z + 0.055, JET[k % 2 ? 4 : 3]);
    if (k % 2 === 0) for (let i = 0; i < 8; i++) { const [p, q] = [(i / 8) * 1.571, ((i + 1) / 8) * 1.571]; Y.bar([x * Math.cos(p), 2.3 + Math.sin(p) * 1.1, z * Math.cos(p)], [x * Math.cos(q), 2.3 + Math.sin(q) * 1.1, z * Math.cos(q)], 0.055, JET[4]); }
  }
  for (const y of [1.1, 2.26]) Y.form(-2, 2, y, y + 0.12, -1.5, 1.5, (x, _y, z) => Math.abs(e(x, z) - 0.96) - 0.05 + (y < 2 && z > 0.8 && x > -0.4 && x < 0.9 ? 1 : 0), JET[5]);
  Y.ball(0, 3.42, 0, 0.2, 0.18, 0.2, SILVER);
  for (let y = 3.6; y < 5.4; y += 0.24) Y.box(-(Math.round(y * 4) % 2 ? 0.1 : 0.05), Math.round(y * 4) % 2 ? 0.1 : 0.05, y, y + 0.24, -0.05, 0.05, JET[4]);
  // A blanket, a dish, somebody's boots.
  Y.form(-1.2, 0.2, 0.2, 0.36, -0.7, 0.3, (x, y, z) => Math.hypot((x + 0.5) / 0.7, (z + 0.2) / 0.5) - 0.8 - vnoise(x * 5, z * 5, seed, 1963) * 0.3, (x) => (mod(x, 0.5) < 0.12 ? BONE[1] : seed % 2 ? 0x5a4a5c : 0x4a5444));
  Y.rod(0.8, -0.3, 0.2, 0.34, 0.2, SILVER[1]);
  for (const x of [0.36, 0.62]) { Y.box(x - 0.09, x + 0.09, 0.2, 0.34, 0.3, 0.6, OAK[1]); Y.box(x - 0.09, x + 0.09, 0.3, 0.56, 0.3, 0.48, OAK[2]); }
  return Y.done();
}

/** The mouth of the oubliette: four metres of kerb round a hole with a grille over it, a light a long way down; a winch stands over one side. */
export function buildOubliette() {
  const Y = yard(10, [-2, 2, 0, 3.4, -2, 2]);
  Y.form(-2, 2, 0, 0.6, -2, 2, (x, y, z) => Math.hypot(x, z) - (y < 0.46 ? 1.94 : 2), (x, y, z) => {
    const o = Math.hypot(x, z);
    if (o < 1.46) return y > 0.12 ? CUT : o < 0.5 ? 0x2c8a78 | GLOW : o < 0.86 ? 0x174c46 | GLOW : 0x070a0c;
    const a = mod(Math.atan2(z, x) * 2.5465, 1);
    return y > 0.46 ? (a < 0.08 ? ASH[2] : ASH[4]) : a < 0.08 || mod(y, 0.24) < 0.06 ? ASH[1] : ASH[3];
  });
  for (let k = -4; k <= 4; k++) { const w = Math.sqrt(Math.max(0, 2.2 - (k * 0.32) ** 2)); Y.box(k * 0.32 - 0.05, k * 0.32 + 0.05, 0.44, 0.54, -w, w, JET[4]); if (k % 2 === 0) Y.box(-w, w, 0.44, 0.54, k * 0.32 - 0.05, k * 0.32 + 0.05, JET[3]); }
  Y.ring(0, 0.52, 0, 0.42, 0.07, JET[5]);
  for (const x of [-1.3, 1.3]) { Y.bar([x, 0.6, -1.3], [x * 0.94, 2.9, -0.9], 0.1, OAK[2]); Y.bar([x, 0.6, -0.5], [x * 0.94, 2.9, -0.9], 0.08, OAK[1]); }
  Y.bar([-1.4, 2.9, -0.9], [1.4, 2.9, -0.9], 0.13, OAK[3]);
  Y.form(-0.6, 0.6, 2.6, 3.2, -1.2, -0.6, (x, y, z) => Math.hypot(y - 2.9, z + 0.9) - 0.24, (x) => (mod(x, 0.2) < 0.08 ? JET[2] : JET[4]));
  for (let y = 0.62; y < 2.7; y += 0.2) Y.box(-0.05 - (Math.round(y * 5) % 2 ? 0.04 : 0), 0.05 + (Math.round(y * 5) % 2 ? 0.04 : 0), y, y + 0.2, -0.72, -0.62, JET[4]);
  return Y.done();
}

/** A grille of a cell, run half up into its slot, `w` across; it hangs from y 4.6 to 2.4. */
export function buildGrille(w = 7) {
  const Y = yard(9, [-w / 2, w / 2, 2.2, 4.8, -0.2, 0.2]);
  const h = w / 2;
  for (let k = 0; k <= w * 2; k++) { const x = -h + 0.06 + (k / (w * 2)) * (w - 0.12); Y.box(x - 0.06, x + 0.06, 2.4, 4.6, -0.06, 0.06, JET[4]); Y.box(x - 0.05, x + 0.05, 2.2, 2.4, -0.05, 0.05, SILVER[3]); }
  for (const y of [2.8, 3.6]) Y.box(-h, h, y, y + 0.14, -0.1, 0.1, JET[3]);
  Y.box(-h, h, 4.5, 4.8, -0.2, 0.2, OAK[2]);
  return Y.done();
}

/** The rack: a bed of oak with a roller and a wheel at each end. Along x. */
export function buildRack(seed = 1) {
  const Y = yard(12, [-1.7, 1.7, 0, 1.5, -0.8, 0.8]);
  for (const x of [-1.3, 1.3]) for (const z of [-0.5, 0.5]) Y.box(x - 0.1, x + 0.1, 0, 0.94, z - 0.1, z + 0.1, OAK[2]);
  Y.box(-1.4, 1.4, 0.62, 0.76, -0.56, 0.56, (x, y, z) => planks(seed, 0.24, z, x, 1));
  for (const x of [-1.3, 1.3]) {
    Y.form(x - 0.16, x + 0.16, 0.7, 1.02, -0.62, 0.62, (a, y) => Math.hypot(a - x, y - 0.86) - 0.13, (a, y, z) => (mod(z, 0.22) < 0.08 ? BONE[2] : OAK[4]));
    for (let k = 0; k < 6; k++) Y.bar([x, 0.86, 0.68], [x + Math.cos(k * 1.047) * 0.42, 0.86 + Math.sin(k * 1.047) * 0.42, 0.68], 0.045, JET[4]);
  }
  for (const z of [-0.3, 0.3]) for (const s of [-1, 1]) { Y.bar([s * 1.2, 0.86, z], [s * 0.86, 0.8, z], 0.035, BONE[3]); Y.box(s * 0.8 - 0.07, s * 0.8 + 0.07, 0.76, 0.86, z - 0.1, z + 0.1, JET[4]); }
  return Y.done();
}

/** The headsman's block, an axe stood in it, a basket before it with nothing in it but straw. Faces +z. */
export function buildBlock() {
  const Y = yard(13, [-0.8, 0.9, 0, 2.2, -0.6, 1.2]);
  Y.box(-0.7, 0.7, 0, 0.12, -0.5, 1.1, (x, y, z) => planks(3, 0.24, x, z));
  Y.form(-0.45, 0.45, 0.12, 0.92, -0.28, 0.3, (x, y, z) => Math.max(Math.abs(x) - 0.42 + (y > 0.4 && y < 0.7 ? 0.05 : 0), 0.24 - Math.hypot(x, y - 1.04)), (x, y) => (y > 0.82 ? OAK[5] : Math.abs(y - 0.55) < 0.05 ? JET[4] : OAK[3]));
  Y.rod(0, 0.74, 0.12, 0.42, 0.24, (x, y) => (mod(x * 7 + (Math.floor(y * 11) & 1) * 0.5, 1) < 0.45 ? OAK[4] : OAK[5]), 0.32);
  Y.rod(0, 0.74, 0.38, 0.44, 0.25, GILT[3]);
  Y.bar([0.34, 0.92, 0], [0.62, 2.1, -0.1], 0.045, OAK[3]);
  Y.form(0.1, 0.62, 0.86, 1.36, -0.05, 0.07, (x, y) => Math.max(x - 0.5, 0.2 - x + Math.abs(y - 1.1) * -0.5, Math.abs(y - 1.1) - 0.12 - (0.5 - x) * 0.4), (x) => (x < 0.24 ? SILVER[5] : SILVER[2]));
  return Y.done();
}

/** An iron maiden, one door of it ajar on the dark: 2.6 m. Back to -z. */
export function buildMaiden() {
  const Y = yard(12, [-0.75, 0.9, 0, 2.8, -0.45, 0.9]);
  const w = (y) => (y < 0.2 ? 0.6 : y < 1.8 ? 0.42 + ((y - 0.2) / 1.6) * 0.16 : y < 2.1 ? 0.58 - ((y - 1.8) / 0.3) * 0.3 : Math.sqrt(Math.max(0, 0.09 - (y - 2.36) ** 2 * 0.9)) + 0.02);
  Y.form(-0.7, 0.7, 0, 2.7, -0.45, 0.45, (x, y, z) => Math.hypot(x / Math.max(0.05, w(y)), z / Math.max(0.05, w(y) * 0.72)) - 1, (x, y, z) => {
    if (z > 0.05 && x > 0.06 && y > 0.2 && y < 1.9) return z > 0.14 ? CUT : JET[0];
    if (y > 2.2 && z > 0.16 && Math.abs(y - 2.42) < 0.05 && Math.abs(Math.abs(x) - 0.11) < 0.05) return JET[0];
    return Math.abs(mod(y, 0.62) - 0.3) < 0.055 || Math.abs(x) < 0.04 ? SILVER[1] : JET[3];
  });
  Y.box(0.5, 0.62, 0.2, 1.9, 0.12, 0.72, (x, y, z) => (Math.abs(mod(y, 0.62) - 0.3) < 0.055 || z > 0.64 ? SILVER[1] : JET[3]));
  for (let k = 0; k < 9; k++) Y.box(0.34, 0.5, 0.4 + Math.floor(k / 3) * 0.5, 0.47 + Math.floor(k / 3) * 0.5, 0.2 + (k % 3) * 0.18, 0.26 + (k % 3) * 0.18, SILVER[4]);
  return Y.done();
}

/** Shackles on a wall, and what a long time in them is counted with. Back to -z. */
export function buildShackles(seed = 1) {
  const Y = yard(13, [-1, 1, 0.3, 2.6, 0, 0.35]);
  for (const s of [-1, 1]) {
    const x = s * 0.55;
    Y.box(x - 0.12, x + 0.12, 2.24, 2.46, 0, 0.1, JET[4]);
    const l = 0.7 + h1(s + 2, seed) * 0.5;
    for (let y = 0; y < l; y += 0.13) Y.box(x - (Math.round(y * 8) % 2 ? 0.065 : 0.035), x + (Math.round(y * 8) % 2 ? 0.065 : 0.035), 2.24 - y - 0.13, 2.24 - y, 0.05, 0.13, JET[4]);
    Y.form(x - 0.15, x + 0.15, 1.94 - l, 2.24 - l, 0.04, 0.16, (a, y) => Math.abs(Math.hypot(a - x, y - 2.09 + l) - 0.12) - 0.045, SILVER[2]);
  }
  for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) if (i < 4) Y.box(-0.3 + i * 0.09, -0.26 + i * 0.09 + 0.02, 0.6 + k * 0.32, 0.8 + k * 0.32, 0, 0.05, BONE[2]); else Y.bar([-0.34, 0.62 + k * 0.32, 0.03], [0.04, 0.78 + k * 0.32, 0.03], 0.035, BONE[2]);
  return Y.done();
}

/* ------------------------------------------------------------ walls, stacks and glasses that stand on the floor ------------------------------------------------------------ */

/** Two metres of wall two metres thick, along x, battlements on it. `end` 1 finishes it with a taller block at +x. */
export function buildRampart(seed = 1, end = 0) {
  const Y = yard(9, [-1, 1, 0, 4.2, -1.1, 1.1]);
  const stone = ashlar(seed, { w: 1, h: 0.5, j: 0.12, lift: 1 });
  Y.box(-1, 1, 0, 0.35, -1, 1, (x, y, z) => (Math.abs(z) > 0.9 && y > 0.25 ? ASH[4] : ASH[2]));
  Y.box(-1, 1, 0.35, 2.5, -0.86, 0.86, stone);
  // The walk along the top, and what a man could stand behind.
  Y.box(-1, 1, 2.5, 2.72, -1.1, 1.1, (x, y, z) => (Math.abs(z) > 0.98 ? ASH[5] : mod(x, 0.66) < 0.11 ? ASH[1] : ASH[3]));
  for (const s of [-1, 1]) {
    Y.box(-1, 1, 2.72, 3, s * 0.86 - 0.18, s * 0.86 + 0.18, ASH[3]);
    Y.box(-0.62, 0.38, 3, 3.62, s * 0.86 - 0.18, s * 0.86 + 0.18, stone);
    Y.box(-0.7, 0.46, 3.62, 3.75, s * 0.86 - 0.24, s * 0.86 + 0.24, ASH[5]);
  }
  if (end) {
    Y.box(-0.2, 1, 2.72, 3.9, -1, 1, stone);
    Y.box(-0.3, 1, 3.9, 4.1, -1.1, 1.1, ASH[5]);
  }
  for (let k = 0; k < 3; k++) Y.form(-0.8, 0.8, 0.4, 2.4, 0.84, 1, (x, y) => Math.abs(x - (h1(k, seed) - 0.5) * 1.5 - Math.sin(y * 3 + k) * 0.1) - 0.12 * (1 - Math.abs(y - 1.2) / 1.4), LEAF);
  return Y.done();
}

/** The wall between two cells: two metres by five and as high as a grille, a lamp on the end that looks to +z. */
export function buildCellWall(seed = 1) {
  const Y = yard(9, [-1, 1, 0, 5.1, -2.5, 2.9]);
  const stone = ashlar(seed, { w: 1.05, h: 0.6, j: 0.12 });
  Y.box(-1, 1, 0, 0.4, -2.5, 2.5, ASH[2]);
  Y.box(-0.9, 0.9, 0.4, 4.5, -2.5, 2.4, stone);
  Y.box(-1, 1, 4.5, 4.75, -2.5, 2.5, (x, y, z) => (Math.abs(x) > 0.88 || z > 2.38 ? ASH[5] : ASH[3]));
  for (let z = -2; z < 2.4; z += 0.9) Y.box(-0.62, 0.62, 4.75, 5, z, z + 0.5, ASH[2]);
  Y.box(-0.2, 0.2, 2.1, 2.25, 2.4, 2.8, JET[4]);
  Y.box(-0.06, 0.06, 1.7, 2.1, 2.4, 2.52, JET[4]);
  candle(Y, 0, 2.25, 2.62, 0.42, 0.1);
  return Y.done();
}

const SPINES = [0x4c0c18, 0x701022, 0x2a3350, 0x3e4c74, 0x2c3a2c, 0x46583c, 0x5a3d2f, 0x7a5636, 0x8a6a3a, 0x3a2c48, 0x54406a, 0xa08c68];
/** Books on a shelf face: `u` along it, `y` up, shelves `s` apart. */
const books = (seed, s = 0.52) => (u, y) => {
  const row = Math.floor(y / s);
  const v = mod(y, s);
  if (v < 0.1) return OAK[4];
  const k = Math.floor((u + 20) / 0.17);
  const n = h1(k, seed, row);
  if (n > 0.93) return OAK[0];
  const tall = 0.26 + h1(k, seed + 1, row) * 0.14;
  if (v - 0.1 > tall) return OAK[0];
  return Math.abs(v - 0.1 - tall * 0.72) < 0.045 && n > 0.4 ? GILT[3] : SPINES[Math.floor(h1(k, seed + 2, row) * SPINES.length)];
};

/**
 * A stack of books `w` by `l` metres, read from both long sides: black oak, a cornice, more books lying on the top of it
 * and `silk` over one shoulder of it. Runs along z. `chained` ones have a bar across every shelf.
 */
export function buildStack(seed = 1, w = 2, l = 5, tall = 3.2, { silk = false, chained = false } = {}) {
  const Y = yard(10, [-w / 2 - 0.1, w / 2 + 0.1, 0, tall + 0.9, -l / 2 - 0.1, l / 2 + 0.1]);
  const [hw, hl] = [w / 2, l / 2];
  const spine = books(seed);
  Y.box(-hw, hw, 0, 0.24, -hl, hl, OAK[1]);
  Y.box(-hw, hw, 0.24, tall, -hl, hl, (x, y, z) => {
    const e = hl - Math.abs(z);
    const f = hw - Math.abs(x);
    // Its ends are panelled, its sides open between uprights.
    if (e < 0.14) return Math.abs(Math.abs(x) - hw) < 0.16 || mod(y, 1.4) < 0.16 ? OAK[4] : OAK[2];
    if (mod(z + hl, 1.25) < 0.12) return f < 0.1 ? OAK[4] : OAK[1];
    if (f > 0.24) return OAK[0];
    if (chained && f < 0.1) return Math.abs(mod(y - 0.24, 0.52) - 0.3) < 0.05 ? SILVER[2] : 0;
    return f < 0.1 ? (mod(y - 0.24, 0.52) < 0.1 ? OAK[4] : 0) : spine(z + (x < 0 ? 9 : 0), y - 0.24);
  });
  Y.box(-hw - 0.1, hw + 0.1, tall, tall + 0.16, -hl - 0.1, hl + 0.1, (x, y, z) => (Math.abs(x) > hw - 0.02 || Math.abs(z) > hl - 0.02 ? OAK[5] : OAK[3]));
  // What nobody ever put back.
  for (let k = 0; k < Math.round(l * 1.6); k++) {
    const [cx, cz] = [(h1(k, seed, 5) - 0.5) * (w - 0.6), (h1(k, seed, 6) - 0.5) * (l - 0.7)];
    let y = tall + 0.16;
    for (let i = 0; i < 1 + Math.floor(h1(k, seed, 7) * 3); i++) {
      const c = SPINES[Math.floor(h1(k, seed, 8 + i) * SPINES.length)];
      const [a, b] = h1(k, seed, 12 + i) > 0.5 ? [0.17, 0.24] : [0.23, 0.17];
      Y.box(cx - a, cx + a, y, y + 0.14, cz - b, cz + b, (x, yy, z) => (Math.abs(x - cx) > a - 0.09 || Math.abs(z - cz) > b - 0.09 ? c : mix(c, 0x000000, 0.25)));
      y += 0.14;
    }
    if (k === 1) candle(Y, cx, y, cz, 0.26, 0.06);
  }
  if (silk) Y.form(-hw - 0.1, hw + 0.1, 0.5, tall + 0.32, -hl - 0.1, hl + 0.1, (x, y, z) => {
    // It hangs off the cornice in swags, each to its own length.
    const out = Math.max(Math.abs(x) - hw, Math.abs(z) - hl);
    const u = Math.abs(x) > hw - 0.02 ? z : x;
    const drop = 0.5 + vnoise(u * 0.9, x > 0 ? 3 : 7, seed, 1960) * 2.2;
    if (y > tall + 0.16) return vnoise(x * 1.1, z * 1.1, seed, 1961) - 0.46;
    return out > -0.02 && tall - y < drop && mod(u + (tall - y) * 0.16, 0.3) < 0.14 ? -1 : 1;
  }, (x, y, z) => (vnoise(x * 5, y * 5, z * 5, seed) > 0.5 ? LINEN[4] : LINEN[2]));
  return Y.done();
}

/** Three metres of shelves against a wall, a metre deep and higher than a ladder. Back to -z. */
export function buildWallBooks(seed = 1, chained = false) {
  const tall = 5;
  const Y = yard(10, [-1.5, 1.5, 0, tall + 0.7, 0, 1.1]);
  const spine = books(seed + 40);
  Y.box(-1.5, 1.5, 0, 0.8, 0, 1, (x, y, z) => (z > 0.88 && Math.abs(mod(x + 0.75, 1.5) - 0.75) < 0.56 && y > 0.16 && y < 0.64 ? OAK[1] : OAK[3]));
  Y.box(-1.5, 1.5, 0.8, 0.92, 0, 1.08, OAK[5]);
  Y.box(-1.5, 1.5, 0.92, tall, 0, 0.8, (x, y, z) => {
    if (Math.abs(x) > 1.36 || Math.abs(x) < 0.07) return z > 0.7 ? OAK[4] : OAK[1];
    if (chained && z > 0.7) return Math.abs(mod(y - 0.92, 0.52) - 0.3) < 0.05 ? SILVER[2] : 0;
    return z > 0.7 ? (mod(y - 0.92, 0.52) < 0.1 ? OAK[4] : 0) : z > 0.6 ? spine(x, y - 0.92) : OAK[0];
  });
  Y.box(-1.5, 1.5, tall, tall + 0.2, 0, 1, (x, y, z) => (z > 0.9 ? OAK[5] : OAK[3]));
  for (let k = 0; k < 4; k++) {
    const [cx, c] = [-1.1 + k * 0.7 + h1(k, seed, 60) * 0.3, SPINES[Math.floor(h1(k, seed, 61) * SPINES.length)]];
    Y.box(cx - 0.24, cx + 0.24, tall + 0.2, tall + 0.36, 0.3, 0.7, c);
    if (h1(k, seed, 62) > 0.5) Y.box(cx - 0.18, cx + 0.2, tall + 0.36, tall + 0.5, 0.34, 0.68, SPINES[(k * 5 + seed) % SPINES.length]);
  }
  return Y.done();
}

/** Three metres of looking-glass on both sides of a gilded frame a metre thick. Runs along z. */
export function buildMirrorRun(seed = 1, tall = 4.2) {
  const Y = yard(10, [-0.5, 0.5, 0, tall + 0.7, -1.5, 1.5]);
  Y.box(-0.5, 0.5, 0, 0.36, -1.5, 1.5, (x, y) => (y > 0.26 ? GILT[3] : JET[2]));
  Y.box(-0.36, 0.36, 0.36, tall, -1.5, 1.5, (x, y, z) => {
    const v = 1.5 - Math.abs(z);
    if (v < 0.16 || y > tall - 0.2 || y < 0.5) return GILT[2 + (Math.floor((y + z) * 3 + 40) & 1)];
    if (Math.abs(x) < 0.26) return JET[1];
    // A paler room than this one, a candle a long way down it, and somebody.
    const u = z + (x > 0 ? 0 : 0.4);
    const man = Math.abs(u - 0.3) < 0.24 - Math.abs(y - 1.4) * 0.09 && y < 2.4 && y > 0.6;
    if (Math.hypot(u + 0.6, y - 2.6) < 0.12) return FLAME;
    if (man) return JET[2];
    const bar = mod(z * 0.9 + y * 0.6, 1.5);
    return bar < 0.2 ? MOON : bar < 0.36 ? 0xbcd0f0 : mix(0x3c4c74, 0x8aa0cc, Math.min(1, y / tall));
  });
  Y.box(-0.44, 0.44, tall, tall + 0.18, -1.5, 1.5, GILT[4]);
  for (const z of [-1, 0, 1]) Y.ball(0, tall + 0.36, z, 0.17, 0.26, 0.17, GILT);
  bloom(Y, 0.44, tall + 0.05, 0, 0.18, 'x', seed);
  return Y.done();
}

/** A trough down the middle of the stables, two metres by five, a rack of hay over it and a saddle thrown on that. Along z. */
export function buildManger(seed = 1) {
  const Y = yard(10, [-1, 1, 0, 2.7, -2.5, 2.5]);
  Y.box(-1, 1, 0.2, 0.86, -2.4, 2.4, (x, y, z) => (Math.abs(x) > 0.86 || Math.abs(z) > 2.26 || y < 0.32 ? planks(seed, 0.34, y, z, 1) : 0));
  Y.box(-0.86, 0.86, 0.32, 0.66, -2.26, 2.26, (x, y, z) => (y < 0.56 + vnoise(x * 3, z * 3, seed, 1962) * 0.2 ? GILT[vnoise(x * 6, z * 4, seed, 1963) > 0.5 ? 3 : 2] : 0));
  for (const z of [-2, 0, 2]) {
    Y.box(-0.9, 0.9, 0, 0.2, z - 0.12, z + 0.12, OAK[1]);
    Y.box(-0.09, 0.09, 0.8, 2.3, z - 0.09, z + 0.09, OAK[3]);
  }
  Y.box(-0.12, 0.12, 2.3, 2.44, -2.4, 2.4, OAK[4]);
  for (const s of [-1, 1]) for (let z = -2.2; z <= 2.2; z += 0.4) Y.bar([s * 0.12, 1.1, z], [s * 0.7, 2.2, z], 0.045, OAK[4]);
  for (const s of [-1, 1]) Y.box(s * 0.7 - 0.06, s * 0.7 + 0.06, 2.12, 2.26, -2.4, 2.4, OAK[4]);
  Y.form(-0.75, 0.75, 1.2, 2.5, -2.3, 2.3, (x, y, z) => Math.abs(x) - (y - 1.1) * 0.5 + (y > 2.05 ? vnoise(x * 2.4, z * 2.4, seed, 1964) * 0.9 - 0.2 : 0), (x, y, z) => GILT[vnoise(x * 5, y * 5, z * 5, seed + 1965) > 0.5 ? 4 : 3]);
  const z = 0.9;
  Y.form(-0.5, 0.5, 1.9, 2.66, z - 0.4, z + 0.4, (x, y, c) => Math.abs(Math.hypot(x * 0.9, y - 1.96) - 0.6) - 0.08, (x, y, c) => (Math.abs(c - z) > 0.3 ? SILVER[3] : VELVET[3]));
  return Y.done();
}

/* ------------------------------------------------------------ the library's silk ------------------------------------------------------------ */

/** Something wound up in silk and hung head down from a cornice: a chair, a globe, a librarian. Hangs from y 0. */
export function buildCocoon(seed = 1) {
  const Y = yard(9, [-0.7, 0.7, -4.4, 0, -0.7, 0.7]);
  Y.rod(0, 0, -2, 0, 0.06, LINEN[3]);
  Y.form(-0.7, 0.7, -4.4, -1.8, -0.7, 0.7, (x, y, z) => {
    const t = (y + 4.4) / 2.6;
    const r = Math.sin(Math.min(1, t * 1.06) * Math.PI) ** 0.7 * 0.52 * (1 + (vnoise(y * 1.6, seed, 3, 1966) - 0.5) * 0.4);
    return Math.hypot(x, z) - r;
  }, (x, y, z) => {
    const w = mod(y * 1.6 + Math.atan2(z, x) * 0.28 * (seed % 2 ? 1 : -1) + seed, 0.42);
    return w < 0.1 ? LINEN[1] : w < 0.26 ? LINEN[3] : LINEN[4];
  });
  if (seed % 2) Y.box(0.1, 0.34, -3.3, -3.16, 0.36, 0.56, GILT[4]);
  return Y.done();
}

/** A web a grown man could not break, `r` metres to its ends, slung flat between the stacks. Lies about y 0. */
export function buildWeb(seed = 1, r = 4) {
  const Y = yard(8, [-r, r, -0.9, 0.3, -r, r]);
  const sag = (o) => -0.8 * (1 - (o / r) ** 2);
  const n = 11;
  Y.form(-r, r, -0.9, 0.2, -r, r, (x, y, z) => {
    const o = Math.hypot(x, z);
    if (o > r) return 1;
    const a = mod(Math.atan2(z, x) / 6.2832 * n + seed * 0.3, n);
    const off = Math.abs(a - Math.floor(a) - 0.5);
    const spoke = off * o * 6.2832 / n < 0.075;
    // Each ring sags between two spokes.
    const turn = Math.abs(mod(o + (0.5 - off) * -0.7, 0.62) - 0.31) < 0.065 && o > 0.4 && o < r * 0.86;
    return (spoke || turn) && Math.abs(y - sag(o)) < 0.07 ? -1 : 1;
  }, (x, y, z) => (hash3(Math.floor(x * 5), 1, Math.floor(z * 5), seed) > 0.8 ? 0xffffff : LINEN[4]));
  return Y.done();
}

/* ------------------------------------------------------------ the belfry ------------------------------------------------------------ */

/** How far a bell comes out `t` of the way down it (0 the crown, 1 the lip), of its own radius. */
const bellSide = (t) => (t < 0.1 ? 0.3 + t * 2.4 : t < 0.72 ? 0.54 + (t - 0.1) * 0.24 : 0.69 + ((t - 0.72) / 0.28) ** 1.7 * 0.31);

/** A bell `r` metres at the lip, hung from y 0 by its crown: bands, the house's thorns round it, its tongue under it. */
export function buildBell(seed = 1, r = 2.2) {
  const tall = r * 1.7;
  const K = r > 1.6 ? 8 : 10;
  const Y = yard(K, [-r - 0.1, r + 0.1, -tall - 1.2, 0, -r - 0.1, r + 0.1]);
  for (const a of [0, 1.571]) Y.form(-0.6, 0.6, -0.66, 0, -0.6, 0.6, (x, y, z) => { const [u, v] = a ? [z, x] : [x, z]; return Math.max(Math.abs(Math.hypot(u, y + 0.34) - 0.26) - 0.1, Math.abs(v) - 0.1); }, BRONZE[4]);
  const top = -0.55;
  Y.form(-r, r, top - tall, top, -r, r, (x, y, z) => {
    const t = (top - y) / tall;
    const o = Math.hypot(x, z);
    const R = bellSide(t) * r;
    return Math.max(o - R, t > 0.17 ? R - 0.26 - o : -1);
  }, (x, y, z) => {
    const t = (top - y) / tall;
    const o = Math.hypot(x, z);
    if (t > 0.14 && o < bellSide(t) * r - 0.14) return BRONZE[0];
    const a = Math.atan2(z, x);
    if (Math.abs(t - 0.14) < 0.022 || Math.abs(t - 0.66) < 0.02 || Math.abs(t - 0.74) < 0.02 || t > 0.95) return BRONZE[5];
    if (t > 0.18 && t < 0.3) return Math.abs(mod(a * 1.9099 * 2 + 20, 1) - 0.5) < 0.26 ? BRONZE[4] : BRONZE[2];
    // Green where the wet ran down it.
    if (vnoise(a * 3, t * 1.2, seed, 1970) > 0.6 + t * 0.06) return mix(BRONZE[2], 0x5c8a78, 0.7);
    return toneAt(BRONZE, 0.56 - (x / r) * 0.2 + (z / r) * 0.12);
  });
  Y.rod(0, 0, top - tall - 0.3, top - 0.4, 0.09, JET[3]);
  Y.ball(0, top - tall - 0.3, 0, 0.32, 0.36, 0.32, JET);
  return Y.done();
}

/** The oak that carries the great bell: two beams and a headstock seven metres across, iron at every joint. Its underside is at y 0. */
export function buildBellFrame() {
  const Y = yard(8, [-7, 7, 0, 1.7, -2.4, 2.4]);
  for (const s of [-1, 1]) Y.box(-7, 7, 0.1, 0.7, s * 1.9 - 0.3, s * 1.9 + 0.3, (x, y, z) => (Math.abs(mod(x, 3.5) - 1.75) < 0.14 ? JET[4] : planks(3, 0.3, y + z, x, 1)));
  for (const x of [-5.4, 5.4]) Y.box(x - 0.24, x + 0.24, 0, 0.6, -2.4, 2.4, (a, y, z) => planks(5, 0.24, y + a, z, 1));
  Y.box(-0.44, 0.44, 0.7, 1.4, -2.3, 2.3, (x, y, z) => (Math.abs(Math.abs(z) - 1.9) < 0.18 || Math.abs(z) < 0.14 ? JET[4] : planks(7, 0.3, x, z, 2)));
  // The wheel its rope runs on.
  Y.form(0.5, 0.75, 0, 1.7, -0.95, 0.95, (x, y, z) => (Math.abs(Math.hypot(y - 0.86, z) - 0.76) < 0.1 || (Math.hypot(y - 0.86, z) < 0.78 && (Math.abs(z) < 0.06 || Math.abs(y - 0.86) < 0.06)) ? -1 : 1), OAK[5]);
  return Y.done();
}

/** Rope as thick as a wrist let fall in a coil, its tail lying where it fell. */
export function buildRope(seed = 1) {
  const Y = yard(11, [-1.1, 1.1, 0, 0.6, -1.1, 1.1]);
  for (const [k, R] of [[0, 0.62], [1, 0.56], [2, 0.48]]) Y.ring((h1(k, seed) - 0.5) * 0.14, 0.09 + k * 0.15, (h1(k, seed, 1) - 0.5) * 0.14, R, 0.085, (x, y, z) => (mod(Math.atan2(z, x) * 5 + y * 6, 1) < 0.3 ? BONE[0] : BONE[2]));
  Y.bar([0.6, 0.08, 0], [1, 0.08, -0.8], 0.08, BONE[2]);
  Y.box(-0.1, 0.12, 0, 0.42, -0.1, 0.12, VELVET[3]);
  return Y.done();
}

/* ------------------------------------------------------------ the last hall and what is behind it ------------------------------------------------------------ */

/** The high seat: black oak and tarnished silver, wings of a bat for its back, oxblood where he sits. Three metres broad; faces +z. */
export function buildHighSeat() {
  const Y = yard(12, [-2.5, 2.5, 0, 6.2, -0.9, 1.6]);
  for (const [y, w, z] of [[0, 1.75, 1.55], [0.22, 1.5, 1.25]]) Y.box(-w, w, y, y + 0.22, -0.9, z, (x, b, c) => (c > z - 0.12 || Math.abs(x) > w - 0.12 ? SILVER[3] : JET[2]));
  Y.box(-0.95, 0.95, 0.44, 1.2, -0.7, 0.8, (x, y, z) => (z > 0.7 ? (Math.abs(x) > 0.8 || y > 1.08 ? SILVER[3] : Math.hypot(x, y - 0.8) < 0.2 ? RED : VELVET[1]) : OAK[1]));
  Y.box(-0.78, 0.78, 1.2, 1.42, -0.5, 0.78, (x, y, z) => (Math.abs(x) > 0.68 || z > 0.68 ? VELVET[4] : VELVET[3]));
  for (const s of [-1, 1]) {
    Y.box(s * 0.98 - 0.16, s * 0.98 + 0.16, 0.44, 1.86, -0.6, 0.7, (x, y, z) => (y > 1.74 ? OAK[5] : mod(z, 0.42) < 0.1 ? SILVER[2] : OAK[2]));
    Y.ball(s * 0.98, 1.96, 0.62, 0.2, 0.2, 0.22, SILVER);
    Y.rod(s * 1.12, -0.6, 0.44, 4.5, 0.16, (x, y) => (mod(y, 0.9) < 0.12 ? SILVER[4] : OAK[3]));
    candle(Y, s * 1.12, 4.5, -0.6, 0.4, 0.09);
    // A wing: three fingers and the skin between them.
    Y.form(s < 0 ? -2.5 : 0.8, s < 0 ? -0.8 : 2.5, 2.3, 6.1, -0.86, -0.62, (x, y) => {
      const u = (Math.abs(x) - 0.8) / 1.7;
      const head = 4.1 + u * 1.7 - u ** 3 * 0.5;
      const foot = 2.5 + u * 1.7 + Math.abs(mod(u * 3, 1) - 0.5) * 0.8;
      return Math.max(y - head, foot - y);
    }, (x, y, z) => {
      const u = (Math.abs(x) - 0.8) / 1.7;
      const head = 4.1 + u * 1.7 - u ** 3 * 0.5;
      return head - y < 0.18 || Math.abs(mod(u * 3 + 0.5, 1) - 0.5) < 0.09 ? SILVER[z > -0.74 ? 4 : 2] : VELVET[1 + (Math.floor(y * 2) & 1)];
    });
  }
  Y.form(-1, 1, 1.42, 5.2, -0.86, -0.5, (x, y) => y - 4.9 + Math.abs(x) ** 1.6 * 0.9, (x, y, z) => {
    if (Math.abs(x) > 0.84 || y > 4.7 - Math.abs(x) ** 1.6 * 0.9) return SILVER[3];
    const [u, v] = [mod(x + (Math.floor(y / 0.4) & 1) * 0.2, 0.4) - 0.2, mod(y, 0.4) - 0.2];
    return Math.hypot(u, v) < 0.07 ? SILVER[4] : VELVET[Math.abs(u) + Math.abs(v) > 0.3 ? 1 : 3];
  });
  // The house's crescent over his head.
  Y.form(-0.8, 0.8, 4.6, 6.1, -0.8, -0.56, (x, y) => Math.max(Math.hypot(x, y - 5.3) - 0.72, 0.56 - Math.hypot(x, y - 5.52)), SILVER[5]);
  Y.ball(0, 5.36, -0.66, 0.2, 0.2, 0.16, RED);
  return Y.done();
}

/** A metre of silvered lip along a runnel, let in flush with the floor but for a finger: its outer side is +z. */
export function buildLip(kind = 0) {
  const Y = yard(12, [-0.5, 0.5, 0, 0.34, -0.12, 0.42]);
  Y.box(-0.5, 0.5, 0, 0.17, -0.1, 0.42, (x, y, z) => (z > 0.3 ? SILVER[3] : z < 0 ? JET[3] : SILVER[2]));
  if (kind) { Y.ball(0, 0.18, 0.2, 0.13, 0.15, 0.13, SILVER); }
  return Y.done();
}

/** A bat's face in black stone, its mouth a spout: 1.5 m broad, the lip at 1.9 m. Back to -z. */
export function buildSpout() {
  return cast(carveForm({
    K: 10, box: [-1.1, 1.1, 0.9, 3.9, -0.3, 1.2], blend: 0.12, core: JET[1],
    shapes: [
      slab('back', [0, 2.3, -0.12], [0.95, 1.2, 0.14], 0.08), ell('face', [0, 2.36, 0.2], [0.6, 0.6, 0.5]), ell('face', [0, 2.12, 0.6], [0.34, 0.24, 0.36]), ell('mouth', [0, 1.9, 0.72], [0.24, 0.1, 0.34], { hard: true }),
      ...both((k) => [ell('eye', [k * 0.25, 2.54, 0.6], [0.11, 0.08, 0.1], { hard: true }), path('face', [[k * 0.46, 2.7, 0.12], [k * 0.62, 3.2, 0.06], [k * 0.72, 3.6, 0.02]], 0.22, 0.06), path('fang', [[k * 0.17, 1.98, 0.92], [k * 0.15, 1.7, 0.94]], 0.05, 0.03, { hard: true })]),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? RED : q.tag === 'fang' ? BONE[4] : q.tag === 'mouth' ? VELVET[1] : q.tag === 'back' ? (Math.max(Math.abs(q.x) - 0.75, Math.abs(q.y - 2.3) - 1) > 0 ? ASH[4] : ASH[2]) : turned(JET, q, 0.2)),
  }), 1);
}

/** A little stand of silver with a card on it, a name on the card in silver ink; a candle beside it. Faces +z. */
export function buildCardStand() {
  const Y = yard(16, [-0.5, 0.5, 0, 1.9, -0.4, 0.4]);
  Y.rod(0, 0, 0, 0.1, 0.3, SILVER[2]);
  Y.rod(0, 0, 0.1, 0.22, 0.16, SILVER);
  Y.rod(0, 0, 0.22, 1.1, 0.055, SILVER[3]);
  Y.ball(0, 0.66, 0, 0.1, 0.1, 0.1, SILVER);
  Y.form(-0.44, 0.44, 1, 1.62, -0.3, 0.3, (x, y, z) => Math.abs(y - 1.2 + z * 0.9) - 0.06, SILVER[2]);
  Y.form(-0.34, 0.34, 1, 1.7, -0.24, 0.24, (x, y, z) => Math.abs(y - 1.3 + z * 0.9) - 0.045, (x, y, z) => (Math.abs(x) > 0.29 || Math.abs(z) > 0.2 ? SILVER[4] : Math.abs(z + 0.06) < 0.035 && Math.abs(x) < 0.2 ? JET[2] : Math.hypot(x, z - 0.09) < 0.06 ? ROSE[2] : LINEN[5]));
  Y.box(0.36, 0.5, 1.08, 1.14, -0.07, 0.07, SILVER[4]);
  candle(Y, 0.43, 1.14, 0, 0.26, 0.06);
  return Y.done();
}

/** The false moon: a drum of silvered glass `r` across its half with a lamp in it that nobody trims, in a ring of silver thorns. Its middle is at y 0; faces +z. */
export function buildMoon(r = 2.4) {
  const Y = yard(9, [-r - 0.6, r + 0.6, -r - 0.6, r + 0.6, -0.4, 0.6]);
  Y.form(-r, r, -r, r, -0.2, 0.5, (x, y, z) => Math.hypot(x, y, z * 3.4) - r, (x, y) => {
    const sea = vnoise(x * 0.9 + 4, y * 0.9, 3, 1980) * 0.7 + vnoise(x * 2.4, y * 2.4, 5, 1981) * 0.3;
    return (sea > 0.6 ? 0x9ab4e0 : sea > 0.5 ? 0xc0d4f4 : 0xe8f2ff) | GLOW;
  });
  Y.form(-r - 0.6, r + 0.6, -r - 0.6, r + 0.6, -0.3, 0.2, (x, y) => {
    const o = Math.hypot(x, y);
    const a = Math.abs(mod(Math.atan2(y, x) / 6.2832 * 20, 1) - 0.5);
    return Math.max(r - 0.05 - o, o - r - 0.18 - Math.max(0, 0.42 - a * 1.8));
  }, (x, y) => (x + y > 0 ? SILVER[2] : SILVER[4]));
  return Y.done();
}

/* ------------------------------------------------------------ the doors ------------------------------------------------------------ */

/** One leaf of a door `w` broad and `tall`: black oak in planks, iron strapped over it, a ring to pull. Hinged at x 0 and reaching to +x. */
export function buildDoorLeaf(w = 3.9, tall = 6.4, flip = false) {
  const Y = yard(9, [0, w, 0, tall, -0.3, 0.3]);
  // Two leaves make one pointed head between them.
  const head = (x) => tall - ((w - x) / w) ** 2 * 2.1;
  Y.form(0, w, 0.06, tall, -0.18, 0.18, (x, y) => y - head(x), (x, y) => (x > w - 0.14 || head(x) - y < 0.16 || x < 0.12 ? OAK[4] : planks(flip ? 5 : 3, 0.48, x, y, 0)));
  for (const y of [0.7, 2.6, 4.2]) {
    Y.form(0, w, y - 0.5, y + 0.5, -0.27, 0.27, (x, b) => (b > head(x) - 0.1 ? 1 : Math.abs(b - y) - (x > w - 0.8 ? 0.13 + Math.max(0, 0.24 - Math.abs(x - w + 0.5)) : 0.13)), (x, b) => (Math.abs(mod(x, 0.6) - 0.3) < 0.07 && Math.abs(b - y) < 0.07 ? SILVER[4] : JET[4]));
  }
  for (const s of [-1, 1]) Y.form(w - 0.75, w - 0.1, 1.2, 1.95, s * 0.24 - 0.06, s * 0.24 + 0.06, (x, y) => Math.abs(Math.hypot(x - w + 0.42, y - 1.6) - 0.24) - 0.065, SILVER[3]);
  // Half of the house's crescent on each, thorned.
  Y.form(w - 1.2, w, 3, 4, -0.24, 0.24, (x, y) => Math.abs(Math.hypot(x - w, y - 3.45) - 0.66) - 0.11, SILVER[3]);
  return Y.done();
}

/** What stands round a door in a hall: a clustered pier on either hand and a pointed arch between them, thorns and a socket for its eye at the head. `half` metres to the middle of each pier. */
export function buildGateway(half = 5.6) {
  const top = 9.4;
  const Y = yard(8, [-half - 1.3, half + 1.3, 0, top + 1, -0.9, 0.9]);
  const stone = ashlar(9, { w: 1.1, h: 0.7, j: 0.13 });
  const spring = 3.5;
  const inner = half - 0.9;
  // Struck from the far side of either pier.
  const R = inner * 1.06;
  const arc = (x, y) => Math.hypot(Math.abs(x) + R - inner, y - spring) - R;
  for (const s of [-1, 1]) {
    const cx = s * half;
    Y.box(cx - 1.2, cx + 1.2, 0, 0.6, -0.9, 0.9, ASH[2]);
    Y.box(cx - 1.1, cx + 1.1, 0.6, 0.8, -0.8, 0.8, ASH[4]);
    Y.form(cx - 1.1, cx + 1.1, 0.8, spring - 0.7, -0.9, 0.9, (x, y, z) => Math.min(Math.max(Math.abs(x - cx) - 0.72, Math.abs(z) - 0.52), Math.hypot(Math.abs(x - cx) - 0.6, Math.abs(z) - 0.42) - 0.26, Math.hypot(x - cx, Math.abs(z) - 0.5) - 0.24), stone);
    Y.form(cx - 1.2, cx + 1.2, spring - 0.7, spring, -0.9, 0.9, (x, y, z) => Math.max(Math.abs(x - cx) - 0.86 - (y - spring + 0.7) * 0.4, Math.abs(z) - 0.62 - (y - spring + 0.7) * 0.36), (x, y, z) => (y > spring - 0.16 ? ASH[5] : Math.abs(mod(x + z, 0.44) - 0.22) < 0.07 ? ASH[1] : ASH[3]));
    // A pinnacle over each.
    Y.form(cx - 0.8, cx + 0.8, spring, 8.4, -0.8, 0.8, (x, y, z) => Math.max(Math.abs(x - cx), Math.abs(z)) - (y < 6 ? 0.52 : 0.62 * (1 - (y - 6) / 2.4)), (x, y, z) => (y > 5.8 && mod(y, 0.6) < 0.16 ? ASH[5] : stone(x, y, z)));
    for (const z of [0.72, -0.72]) {
      Y.box(cx - 0.18, cx + 0.18, 2.6, 2.78, Math.min(z, z * 1.2), Math.max(z, z * 1.2), JET[4]);
      candle(Y, cx, 2.78, z * 1.04, 0.5, 0.1);
    }
  }
  Y.form(-half, half, spring, top + 1, -0.62, 0.62, (x, y) => Math.max(-arc(x, y), arc(x, y) - 1.05), (x, y, z) => {
    const d = arc(x, y);
    if (d < 0.2 || d > 0.88) return ASH[4];
    if (Math.abs(z) > 0.5) return ASH[mod(Math.atan2(y - spring, Math.abs(x) + R - inner) * R, 0.9) < 0.13 ? 1 : 3];
    return ASH[2];
  });
  // Thorns of iron up the back of it.
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) {
    const a = 0.12 + k * 0.095;
    const [x, y] = [s * (Math.cos(a) * (R + 1.05) - R + inner), spring + Math.sin(a) * (R + 1.05)];
    if (s * x > 0.8 && y < top + 0.6) Y.bar([x, y - 0.1, 0], [x + s * Math.cos(a) * 0.5, y + Math.sin(a) * 0.5 + 0.16, 0], 0.075, SILVER[2]);
  }
  // The key of it: a ring for the red glass.
  const ky = spring + Math.sqrt(R * R - (R - inner) ** 2) + 0.55;
  Y.form(-1.1, 1.1, ky - 1.1, ky + 1.1, -0.8, 0.8, (x, y, z) => Math.max(Math.hypot(x, y - ky) - 0.98, 0.64 - Math.hypot(x, y - ky) - (Math.abs(z) < 0.5 ? 9 : 0)), (x, y, z) => (Math.abs(z) > 0.68 ? SILVER[3] : JET[2]));
  return { parts: Y.done(), eye: ky, top };
}

/** The door behind the high seat, one leaf of it standing open on the dark: seven metres of black stone with a red thread at its foot. Back to -z. */
export function buildFontDoor(half = 3) {
  const Y = yard(9, [-half - 1.4, half + 1.4, 0, 8, -0.5, 0.6]);
  const stone = ashlar(12, { w: 1.1, h: 0.6, ramp: JET, lift: 1, j: 0.12 });
  const spring = 2.8;
  const R = half * 1.15;
  const arc = (x, y) => (y < spring ? Math.abs(x) - half : Math.hypot(Math.abs(x) + R - half, y - spring) - R);
  Y.form(-half - 1.2, half + 1.2, 0, 8, -0.5, 0.4, (x, y) => Math.max(-arc(x, y), arc(x, y) - 1.1), (x, y, z) => { const d = arc(x, y); return d < 0.24 ? SILVER[3] : d > 0.9 ? JET[4] : stone(x, y, z); });
  for (let k = 0; k < 11; k++) { const a = 0.05 + k * 0.304; bloom(Y, Math.cos(a) * (half + 0.55), spring + Math.sin(a) * (half + 0.95), 0.4, 0.2, 'z', k); }
  return Y.done();
}

/* ------------------------------------------------------------ what still stands out of the wood ------------------------------------------------------------ */

/** A round tower of the gatehouse, gone down to its upper windows and leaning `dx`, `dz` metres over its height: 3.4 m across its half, battlements round its head. `cap` 1 keeps the roof on. */
export function buildSunkTower(seed = 1, dx = 0.8, dz = -0.4, cap = 0) {
  const R = 3.3;
  const wall = 6.4;
  const tall = cap ? 14.6 : 9.4;
  const Y = yard(5, [-5.4, 5.4, -1.4, tall, -5.4, 5.4]);
  const inner = (y) => [dx * (y / 9), dz * (y / 9)];
  const stone = ashlar(seed, { w: 1.3, h: 0.8, ramp: JET, lift: 1, j: 0.2 });
  Y.form(-5.4, 5.4, -1.4, tall, -5.4, 5.4, (x, y, z) => {
    const [ox, oz] = inner(y);
    const [px, pz] = [x - ox, z - oz];
    const o = Math.hypot(px, pz);
    const a = Math.atan2(pz, px);
    if (y < wall) {
      // A plinth, a string half way, and four windows looking out just over the leaves.
      const swell = y < 0.5 ? 0.3 : Math.abs(y - 3.6) < 0.2 ? 0.22 : 0;
      const w = Math.abs(mod(a / 1.5708 + 0.5, 1) - 0.5) * 1.5708 * R;
      if (y > 0.7 && y < 3 && w < 0.52 - Math.max(0, y - 2.3) * 0.7 && o > R - 0.45) return 1;
      return o - R - swell;
    }
    // Corbels, a walk, and the teeth of it.
    if (y < 7.4) return o - R - (y - wall) * 0.75;
    if (cap && y > 8.6) return o - (R + 0.5) * (1 - (y - 8.6) / 5.6);
    const lip = Math.max(o - R - 0.75, y < 7.7 ? -1 : R + 0.05 - o);
    if (y < 8.2) return lip;
    return y < 9.2 && mod(a * 1.9099 + 0.2, 1) < 0.58 && hash3(Math.floor(a * 1.9099 + 0.2 + 9), 2, seed, 44) > 0.14 ? lip : 1;
  }, (x, y, z) => {
    const [ox, oz] = inner(y);
    const [px, pz] = [x - ox, z - oz];
    const o = Math.hypot(px, pz);
    const a = Math.atan2(pz, px);
    const lit = 0.1 * (px / R) + 0.12 * (pz / R);
    if (cap && y > 8.6) return mod(y + (Math.floor(a * 6) & 1) * 0.3, 0.8) < 0.22 ? 0x20222e : lit > 0 ? 0x4a5068 : 0x363a50;
    if (y > 0.7 && y < 3 && o < R - 0.4) return Math.abs(mod(a / 1.5708 + 0.5, 1) - 0.5) < 0.03 || Math.abs(y - 1.7) < 0.12 ? JET[2] : RED;
    if (y > wall) return y < 7.4 && Math.abs(mod(a * 3.8197, 1) - 0.5) < 0.2 ? JET[1] : Math.abs(y - 7.5) < 0.12 || y > 9 ? ASH[4] : mix(JET[4], ASH[2], 0.5);
    if (y < 0.5 || Math.abs(y - 3.6) < 0.2) return ASH[2];
    // The wood has been at it: moss on the weather side, ivy up out of the leaves.
    if (vnoise(a * 1.6, y * 0.7, seed, 1990) > 0.56 + y * 0.04) return LEAF[1 + (hash3(Math.floor(a * 5), Math.floor(y * 3), 4, seed) > 0.5 ? 1 : 0)];
    return stone(a * R, y, 0);
  });
  return Y.done();
}

const RUST = [0x2a2024, 0x3e2a26, 0x5e3a2a, 0x865034];
/** The front between the towers: seven metres of black wall, broken battlements on it, a rusted portcullis down in an arch filled with earth. Faces +z. */
export function buildSunkFront(seed = 1) {
  const Y = yard(6, [-4.6, 4.6, -1, 9.2, -1.8, 2]);
  const stone = ashlar(seed, { w: 1.3, h: 0.7, ramp: JET, lift: 1, j: 0.16 });
  const arch = (x, y) => (y < 1.5 ? Math.abs(x) - 3 : Math.hypot(Math.abs(x) + 1.2, y - 1.5) - 4.2);
  Y.form(-4.6, 4.6, -1, 7, -1.5, 1.2, (x, y, z) => (z > 0 && arch(x, y) < 0 ? 1 : -1), (x, y, z) => {
    const d = arch(x, y);
    if (z > -0.2 && d < 0.5) return Math.abs(mod(Math.atan2(y - 2.6, x) * 4, 1) - 0.5) < 0.1 ? ASH[1] : ASH[4];
    if (z <= 0.2 && d < 0) return JET[1];
    if (Math.abs(y - 6.8) < 0.2) return ASH[4];
    return vnoise(x * 0.8, y * 0.6, seed, 1991) > 0.62 + y * 0.02 ? LEAF[1] : stone(x, y, z);
  });
  // The portcullis, let down when the castle went and never got up again.
  for (let x = -2.7; x <= 2.71; x += 0.9) Y.form(x - 0.12, x + 0.12, -0.2, 6, 0.36, 0.66, (a, y) => arch(a, y) + 0.05, (a, y) => (vnoise(y * 1.4, x, seed, 1992) > 0.55 ? RUST[2] : RUST[1]));
  for (let y = 0.7; y < 5.6; y += 1.05) Y.form(-3, 3, y - 0.12, y + 0.12, 0.4, 0.74, (x, b) => arch(x, b) + 0.05, (x) => (mod(x, 0.9) < 0.2 ? RUST[3] : RUST[vnoise(x * 1.4, 3, seed, 1993) > 0.5 ? 2 : 0]));
  // The walk over it: a parapet with half its teeth gone, and the house's crescent under that.
  Y.box(-4.6, 4.6, 7, 7.3, -1.7, 1.6, ASH[3]);
  Y.box(-4.6, 4.6, 7.3, 7.8, 1.1, 1.6, stone);
  for (let k = 0; k < 6; k++) if (k !== 3) Y.box(-4.4 + k * 1.55, -3.5 + k * 1.55, 7.8, k === 4 ? 8.2 : 8.9, 1.1, 1.6, (x, y) => (y > 8.7 ? ASH[4] : JET[4]));
  Y.form(-0.8, 0.8, 5.6, 7.2, 1.2, 1.6, (x, y) => Math.max(Math.hypot(x, y - 6.36) - 0.68, 0.5 - Math.hypot(x, y - 6.58)), SILVER[4]);
  return Y.done();
}

/** Leaves swept into a heap as high as a hunter's belt, and red roses growing on it. */
export function buildLeafHeap(seed = 1, w = 1.8) {
  const Y = yard(9, [-w - 0.2, w + 0.2, 0, 1.7, -w - 0.2, w + 0.2]);
  const gold = [0x5a3418, 0x7c4a1e, 0x9a6226, 0xb47a30, 0x8a3a22];
  Y.form(-w, w, 0, 1.2, -w, w, (x, y, z) => y - 1.05 * Math.max(0, 1 - (Math.hypot(x, z * 1.15) / w) ** 1.6) - (vnoise(x * 3, z * 3, seed, 1995) - 0.5) * 0.24, (x, y, z) => gold[Math.floor(vnoise(x * 4, y * 4, z * 4, seed + 1996) * 4.99)]);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + seed;
    const r = 0.2 + (k / 7) * w * 0.62;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = 1.05 * Math.max(0, 1 - (r / w) ** 1.6);
    Y.bar([x, y - 0.1, z], [x + Math.cos(a) * 0.16, y + 0.34, z + Math.sin(a) * 0.16], 0.05, LEAF[2]);
    bloom(Y, x + Math.cos(a) * 0.16, y + 0.42, z + Math.sin(a) * 0.16, 0.17, 'y', k + seed);
  }
  return Y.done();
}

/** What a broom leaves: a wind-row of leaves along the edge of a path, two metres of it along z. */
export function buildLeafRow(seed = 1) {
  const Y = yard(9, [-0.5, 0.5, 0, 0.4, -1, 1]);
  const gold = [0x5a3418, 0x7c4a1e, 0x9a6226, 0xb47a30, 0x8a3a22];
  Y.form(-0.5, 0.5, 0, 0.36, -1, 1, (x, y, z) => y - 0.3 * (1 - Math.abs(x + Math.sin(z * 2.4 + seed) * 0.1) * 2.4) - (vnoise(x * 5, z * 5, seed, 1997) - 0.5) * 0.24, (x, y, z) => gold[Math.floor(vnoise(x * 5, y * 5, z * 5, seed + 1998) * 4.99)]);
  return Y.done();
}
