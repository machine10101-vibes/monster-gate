import { buildTuskBeetle, tuskBeetleKind } from '../entities/varkarnModel.js';
import { animate as animateBeetle } from '../entities/tuskbeetleAI.js';
import { buildSickleRaptor, raptorKind } from '../entities/sobekarModel.js';
import { animate as animateSickle } from '../entities/sickleRaptorAI.js';
import * as THREE from 'three';
import { hash3, jitter, mix, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate, smooth2 } from '../entities/beastKit.js';
import { LeanRig, makeLeanKind } from '../entities/leanKit.js';
import { CREST, CREST_KINDS, CREST_LOOKS, GLOW, crestGeometry } from './horseCrests.js';

/**
 * Riding horses from the Gilantre stable: a bay saddle horse and the alpha, a bigger black stallion in barding.
 * The token warhorses (Dash, Solana, Klever, Cronos: horseCrests.js) are the alpha in a token's colours, with its
 * logo on a medallion at the centre of the chestplate.
 *
 * Each horse is sculpted in centimetres on one master voxel grid (a design unit is 1 cm, carved at K voxels per
 * unit), painted, then cut at its joints like the pets and monsters (beastKit / leanKit): body, neck, head, ears,
 * three bones per leg and a three-piece tail. The coat is shaded from the sculpt itself (hollows darker, swells and
 * the top line lighter), so the muscles read under the saddle at any light.
 *
 * Design space: +z forward, +y up, x > 0 is the horse's left, hooves on y = 0. The saddle's seat sits at z = 0, so a
 * hunter standing at the horse's origin is sitting in the saddle.
 */
export const HORSE_KINDS = ['horse', 'alpha', ...CREST_KINDS, 'battleraptor', 'battlebeetle'];

/** World units per design unit (1 cm), and voxels per design unit. */
const S = 0.01;
const K = 0.7;
/** The alpha is the same horse grown a size larger. */
const ALPHA_SCALE = 1.12;

const fl = Math.floor;
/** Hash per voxel and per two-voxel tile (tiles let the mesher merge faces). */
const hv = (x, y, z, s = 0) => hash3(fl(x * K), fl(y * K), fl(z * K), s);
const ht = (x, y, z, s = 0) => hash3(fl(x * K * 0.5), fl(y * K * 0.5), fl(z * K * 0.5), s);
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* ------------------------------------------------------------------ */
/* Palettes                                                           */
/* ------------------------------------------------------------------ */

/** Bay: red-brown body, black points (mane, tail, lower legs), a blaze and two white hind socks. */
const BAY = {
  coat: 0x7d4628, coatHi: 0xa8673d, coatLo: 0x4a2716, coatDeep: 0x2c160b,
  point: 0x1b1512, pointHi: 0x3d3029, pointLo: 0x0d0a08,
  white: 0xf3eee4, whiteLo: 0xd6cdbd, pink: 0xc69c92, pinkLo: 0x9a7870,
  muzzle: 0x3b2e28, muzzleHi: 0x5c4a41, nostril: 0x140d0a, lip: 0x271d19,
  hoof: 0x2e2723, hoofHi: 0x4b3f37, hoofPale: 0xc2a77f, hoofPaleLo: 0x9b8361, sole: 0x3b332c,
  eye: 0x140b06, iris: 0x4c2a13, irisHi: 0x8a5426, lid: 0x1b130f, glint: 0xfff8ec,
  earIn: 0x8c6c5c, chestnut: 0x2b2119, ergot: 0x2f2720, mane: 0x18130f, maneHi: 0x46372d,
};

/** The alpha: jet black with a blue sheen and a dusky muzzle. */
const BLACK = {
  coat: 0x23222a, coatHi: 0x454856, coatLo: 0x111015, coatDeep: 0x09090b,
  point: 0x121116, pointHi: 0x34343e, pointLo: 0x070709,
  white: 0xe8e4dc, whiteLo: 0xc9c2b6, pink: 0x5c4c4c, pinkLo: 0x3e3234,
  muzzle: 0x1d1a1d, muzzleHi: 0x34303a, nostril: 0x060506, lip: 0x121012,
  hoof: 0x1d1b1c, hoofHi: 0x38353a, hoofPale: 0x3b3739, hoofPaleLo: 0x2a2729, sole: 0x2a2626,
  eye: 0x0a0605, iris: 0x5a2410, irisHi: 0x9a4a1c, lid: 0x0b0a0c, glint: 0xfff4e0,
  earIn: 0x3a3842, chestnut: 0x1a181b, ergot: 0x1c1a1c, mane: 0x0e0d10, maneHi: 0x3a3b46,
};

/** Riding tack: oiled saddle leather, brass and a green wool blanket. */
const TACK = {
  leather: 0x6c3c22, leatherHi: 0x8f5733, leatherLo: 0x472516, leatherDeep: 0x2e170c,
  stitch: 0xdcb67e, brass: 0xc9a045, brassHi: 0xf2d47c, brassLo: 0x8a6a28,
  steel: 0xa9adb5, steelHi: 0xdadde3, steelLo: 0x676b73,
  cloth: 0x2c5a40, clothHi: 0x3e7656, clothLo: 0x1c3e2b, trim: 0xe8d8aa, trim2: 0x9d3027,
  roll: 0x8b6a48, rollHi: 0xab8962, rope: 0xcbb07c, bag: 0x5e3520, bagHi: 0x7d4a2d,
};

/** War tack for the alpha: blued steel plate edged in gold over crimson cloth, black leather. */
const WAR = {
  leather: 0x2a1a13, leatherHi: 0x45291d, leatherLo: 0x180e0a, leatherDeep: 0x0e0806,
  stitch: 0xcfa13a, brass: 0xd1a43c, brassHi: 0xf4d67e, brassLo: 0x8e6624,
  steel: 0x8c919b, steelHi: 0xcbd0d8, steelLo: 0x545860, steelDeep: 0x33353b,
  cloth: 0x7d1622, clothHi: 0xa22a35, clothLo: 0x4d0b14, trim: 0xd9b04a, trim2: 0xf0d27a,
  roll: 0x3a2a2a, rollHi: 0x5a4444, rope: 0xcfa13a, bag: 0x2e1c14, bagHi: 0x4a2e20,
};

/**
 * How each kind is sculpted: `alpha` is the bigger barded stallion's build, C the coat's palette, T the tack's.
 * `crest`: the kind carries a token logo on its chest (and the painters horseCrests.js describes).
 */
const LOOKS = {
  horse: { id: 'horse', alpha: false, C: BAY, T: TACK },
  alpha: { id: 'alpha', alpha: true, C: BLACK, T: WAR },
};
for (const id of CREST_KINDS) LOOKS[id] = { id, alpha: true, crest: true, ...CREST_LOOKS[id] };
/** The look of a kind; anything unknown is the riding horse. */
const lookOf = (kind) => (Object.prototype.hasOwnProperty.call(LOOKS, kind) ? LOOKS[kind] : LOOKS.horse);

/** A rig whose painters may flag a colour GLOW: that voxel is drawn unlit. */
class HorseRig extends LeanRig {
  setG(gx, gy, gz, color, glow = false) {
    super.setG(gx, gy, gz, color, glow || (color & GLOW) !== 0);
  }

  tintG(gx, gy, gz, color, glow) {
    super.tintG(gx, gy, gz, color, color & GLOW ? true : glow);
  }
}

/* ------------------------------------------------------------------ */
/* Anatomy (design units = cm)                                        */
/* ------------------------------------------------------------------ */

/** Body cross-sections along z: [z, top, bottom, half width, squareness]. */
const BODY_KEYS = [
  [-101, 126, 122, 3, 2.0],
  [-98, 136, 109, 13, 2.1],
  [-91, 144, 100, 20, 2.2],
  [-81, 150, 95, 25, 2.25],
  [-69, 153, 93, 27, 2.25],
  [-58, 153, 93, 27, 2.3],
  [-46, 150.5, 92, 26.5, 2.5],
  [-32, 147.5, 85, 27.5, 2.5],
  [-16, 146, 80, 28.5, 2.5],
  [0, 145.5, 78, 28.5, 2.5],
  [16, 146, 78.5, 27.5, 2.4],
  [30, 147, 80, 25.5, 2.3],
  [44, 146.5, 83, 23.5, 2.2],
  [56, 142, 86, 22.5, 2.2],
  [66, 134, 90, 19, 2.1],
  [73, 124, 96, 13, 2.0],
  [76, 113, 105, 5, 2.0],
];

/** The head's frame: the poll, the axis down the face to the muzzle, and the forward-facing normal. */
const POLL = [0, 182, 100];
const HA = norm([0, -46, 41]);
const HN = [0, HA[2], -HA[1]];
/** A point on the head: t cm down the face from the poll, h cm toward the forehead side, x across. */
const hp = (t, h, x = 0) => [x + POLL[0] + HA[0] * t + HN[0] * h, POLL[1] + HA[1] * t + HN[1] * h, POLL[2] + HA[2] * t + HN[2] * h];
/** Head coordinates of a design point: { t, h }. */
const headTH = (x, y, z) => {
  const v = [x - POLL[0], y - POLL[1], z - POLL[2]];
  return { t: dot(v, HA), h: dot(v, HN) };
};

/** Neck axis, base to throat latch. */
const NECK_A = [0, 130, 50];
const NECK_B = [0, 172, 95];

/** Leg joints. Fore: elbow, knee, fetlock; hind: hip, stifle, hock, fetlock. */
const FX = 13;
const BX = 15.5;
const FORE = { elbow: [14.5, 97, 46.5], knee: [13, 53, 48.6], fetlock: [13, 19, 48.4], hoofZ: 52.8 };
const HIND = { hip: [17.5, 118, -63], hock: [15.6, 57, -84.3], fetlock: [15.5, 19, -82.8], hoofZ: -78.6 };

/** The saddle: seat height at z = 0 and where each stirrup's tread hangs (x is the left one; mirrored). */
const SEAT = { y: 152.5, z: 0 };
const STIRRUP = { x: 26.5, y: 87, z: 11 };

/* ------------------------------------------------------------------ */
/* Sculpting helpers                                                  */
/* ------------------------------------------------------------------ */

/** Catmull-Rom between body keys: { top, bot, w, n } at z, or null outside the body. */
function bodyAt(z) {
  const K0 = BODY_KEYS;
  if (z < K0[0][0] || z > K0[K0.length - 1][0]) return null;
  let i = 0;
  while (i < K0.length - 2 && z > K0[i + 1][0]) i++;
  const a = K0[Math.max(0, i - 1)];
  const b = K0[i];
  const c = K0[i + 1];
  const d = K0[Math.min(K0.length - 1, i + 2)];
  const u = (z - b[0]) / (c[0] - b[0] || 1);
  const cr = (j) => {
    const p0 = a[j], p1 = b[j], p2 = c[j], p3 = d[j];
    return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
  };
  return { top: cr(1), bot: cr(2), w: cr(3), n: cr(4) };
}

/** Fills the barrel from its cross-sections: a rounded box at each z, narrower toward the spine. */
function loft(R, fn) {
  const k = R.k;
  const z0 = BODY_KEYS[0][0];
  const z1 = BODY_KEYS[BODY_KEYS.length - 1][0];
  for (let gz = fl(z0 * k); gz <= Math.ceil(z1 * k); gz++) {
    const z = (gz + 0.5) / k;
    const p = bodyAt(z);
    if (!p) continue;
    const yc = (p.top + p.bot) / 2;
    const hh = (p.top - p.bot) / 2;
    for (let gy = fl(p.bot * k); gy <= Math.ceil(p.top * k); gy++) {
      const y = (gy + 0.5) / k;
      const dy = (y - yc) / hh;
      const ady = Math.abs(dy);
      if (ady > 1) continue;
      const taper = dy > 0 ? 1 - 0.3 * dy * dy : 1 - 0.08 * dy * dy;
      // Shape the skin in the section itself. Relief fades to zero at
      // the spine and belly so no muscle ends in a separate cap.
      const shoulder = z > 16;
      const axis = shoulder ? 55 - (y - 117) * .66 : -73 - (y - 120) * .28;
      const along = (y - (shoulder ? 124 : 121)) / (shoulder ? 25 : 26);
      const across = (z - axis) / (shoulder ? 15 : 21);
      const swell = Math.exp(-along * along - across * across);
      const wx = (p.w * taper + (shoulder ? 3.5 : 2.2) * swell)
        * Math.pow(1 - Math.pow(ady, p.n), 1 / p.n);
      for (let gx = fl(-wx * k); gx <= Math.ceil(wx * k); gx++) {
        const x = (gx + 0.5) / k;
        if (Math.abs(x) > wx) continue;
        const depth = Math.min(wx - Math.abs(x), (1 - ady) * hh) * k;
        R.putG(gx, gy, gz, depth > R.skin ? R.core : fn);
      }
    }
  }
}

/** Marches from p along dir and returns the last filled design point before leaving the surface. */
function surf(R, p, dir, step = 0.35) {
  const d = norm(dir).map((v) => v * step);
  const q = [...p];
  let last = null;
  for (let i = 0; i < 400; i++) {
    if (R.has(fl(q[0] * R.k), fl(q[1] * R.k), fl(q[2] * R.k))) last = [...q];
    else if (last) break;
    q[0] += d[0];
    q[1] += d[1];
    q[2] += d[2];
  }
  return last || p;
}

/** Outward direction at a surface voxel, from the empty cells around it. */
function normalAt(R, gx, gy, gz, r = 2) {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let dz = -r; dz <= r; dz++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if ((dx || dy || dz) && !R.has(gx + dx, gy + dy, gz + dz)) {
          nx += dx;
          ny += dy;
          nz += dz;
        }
      }
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

/**
 * Lays a layer over the surface (blanket, saddle flap, strap, armour plate): every exposed voxel of the given owners
 * for which pick(x, y, z, 0) gives a colour grows `thick` voxels outward along its normal, coloured by
 * pick(x, y, z, layer) at the surface point (null leaves that layer out, which bevels an edge).
 */
function shell(R, owners, ownAs, thick, pick) {
  const ok = new Set(owners.map((id) => R.ids.indexOf(id)).filter((i) => i >= 0));
  const { k, sx, sy, sz, x0, y0, z0, data, owner } = R;
  const seeds = [];
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        if (!data[i] || !ok.has(owner[i])) continue;
        const gx = x + x0;
        const gy = y + y0;
        const gz = z + z0;
        if (!R.exposed(gx, gy, gz)) continue;
        const px = (gx + 0.5) / k;
        const py = (gy + 0.5) / k;
        const pz = (gz + 0.5) / k;
        if (pick(px, py, pz, 0) == null) continue;
        seeds.push(gx, gy, gz, px, py, pz);
      }
  R.own(ownAs);
  for (let n = 0; n < seeds.length; n += 6) {
    const [gx, gy, gz, px, py, pz] = seeds.slice(n, n + 6);
    const nv = normalAt(R, gx, gy, gz);
    for (let L = 0; L <= thick; L++) {
      const c = pick(px, py, pz, L);
      if (c == null) continue;
      for (const f of [L - 0.5, L]) {
        if (f < 0) continue;
        R.setG(Math.round(gx + nv[0] * f), Math.round(gy + nv[1] * f), Math.round(gz + nv[2] * f), c);
      }
    }
  }
}

/**
 * Shades the coat from the sculpt: a voxel in a hollow (between two muscles, behind the shoulder) darkens, one on a
 * swell lightens, and the top line catches a sheen. Steps are quantised so neighbouring faces still merge.
 */
function formPass(R, owners, sheen) {
  const ok = new Set(owners.map((id) => R.ids.indexOf(id)).filter((i) => i >= 0));
  const { sx, sy, sz, x0, y0, z0, data, owner } = R;
  const edits = [];
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        if (!data[i] || !ok.has(owner[i])) continue;
        const gx = x + x0;
        const gy = y + y0;
        const gz = z + z0;
        if (!R.exposed(gx, gy, gz)) continue;
        let filled = 0;
        let tot = 0;
        for (let dz = -3; dz <= 3; dz += 2)
          for (let dy = -3; dy <= 3; dy += 2)
            for (let dx = -3; dx <= 3; dx += 2) {
              tot++;
              if (R.has(gx + dx, gy + dy, gz + dz)) filled++;
            }
        const f = filled / tot;
        const up = !R.has(gx, gy + 1, gz) && !R.has(gx, gy + 2, gz) && !R.has(gx, gy + 3, gz);
        let m = 1 + (0.5 - f) * 0.95;
        m = Math.round(clamp(m, 0.72, 1.3) * 20) / 20;
        let c = shade(data[i] & 0xffffff, m);
        if (up) c = mix(c, sheen, 0.16);
        edits.push(gx, gy, gz, c);
      }
  for (let n = 0; n < edits.length; n += 4) R.tintG(edits[n], edits[n + 1], edits[n + 2], edits[n + 3]);
}

/** One strand of hair as a chain of thin capsules, falling under its own weight; each piece owned by owner(p). */
function strand(R, start, dir, { len, seg = 5, r = 1.4, r1 = 1, droop = 0.16, wave = 0.6, seed = 0, owner, color, keepOut }) {
  let p = [...start];
  let d = norm(dir);
  const n = Math.max(1, Math.ceil(len / seg));
  for (let i = 0; i < n; i++) {
    const u = i / n;
    d = norm([d[0] + (hash3(i, seed, 1, 77) - 0.5) * wave * 0.25, d[1] - droop, d[2] + (hash3(i, seed, 2, 78) - 0.5) * wave * 0.25]);
    let q = add(p, d, seg);
    if (keepOut) q = keepOut(q, p);
    if (owner) R.own(owner(p, q));
    const ra = r + (r1 - r) * u;
    const rb = r + (r1 - r) * (u + 1 / n);
    R.cap(p, q, ra, rb, (x, y, z, t) => color(x, y, z, u + t / n));
    p = q;
  }
  return p;
}

/* ------------------------------------------------------------------ */
/* The sculpt                                                         */
/* ------------------------------------------------------------------ */

function sculptHorse(look) {
  const { alpha, C, T } = look;
  const R = new HorseRig(-54, -1, -136, 54, 216, 172, K, { skin: 5, core: C.coatDeep });

  /** The coat's tone 0..1 (dark .. light) as a colour, quantised so neighbouring faces merge. */
  const coatTone = (tone, x, y, z) => {
    const q = Math.round(clamp(tone, 0, 1) * 8) / 8;
    const c = q < 0.5 ? mix(C.coatLo, C.coat, q * 2) : mix(C.coat, C.coatHi, (q - 0.5) * 2);
    return jitter(c, 0.022, ht(x, y, z, 2));
  };
  /** Faint dapples on the quarters and barrel of the bay: rings a shade lighter round darker centres. */
  const dapple = (x, y, z) => {
    if (alpha || z > 12 || y < 104) return 0;
    const cell = 9;
    const cy = Math.floor(y / cell);
    const cz = Math.floor(z / cell);
    let best = 9;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const oy = (cy + a + hash3(cy + a, cz + b, x > 0 ? 1 : 2, 31)) * cell;
        const oz = (cz + b + hash3(cy + a, cz + b, x > 0 ? 3 : 4, 32)) * cell;
        best = Math.min(best, Math.hypot(y - oy, z - oz) / (cell * 0.5));
      }
    const fade = clamp((12 - z) / 30, 0, 1) * clamp((y - 104) / 14, 0, 1);
    return (best < 0.5 ? 0.6 : best < 0.75 ? -0.4 : 0) * fade;
  };
  const coat = (x, y, z) => {
    let tone = 0.46 + clamp((y - 112) / 46, -0.7, 0.7) * 0.42;
    // Curved light along the shoulder and haunch follows the muscle rather than the grid.
    const offset = z > 15 ? z - 55 + (y - 117) * .66 : z + 73 + (y - 120) * .28;
    const light = Math.exp(-((offset / 13) ** 2) - ((y - 120) / 26) ** 2);
    tone += .13 * light;
    tone += dapple(x, y, z) * 0.24;
    tone += (smooth2(x * 0.05 + z * 0.032, y * 0.05, 11) - 0.5) * 0.18;
    return coatTone(tone, x, y, z);
  };
  const black = (x, y, z, tone = 0.35) => {
    const q = Math.round(clamp(tone + (smooth2(y * 0.12, z * 0.1 + x * 0.1, 13) - 0.5) * 0.3, 0, 1) * 6) / 6;
    return jitter(q < 0.5 ? mix(C.pointLo, C.point, q * 2) : mix(C.point, C.pointHi, (q - 0.5) * 2), 0.03, ht(x, y, z, 14));
  };
  const white = (x, y, z, lo = 0) => jitter(lo ? C.whiteLo : C.white, 0.025, ht(x, y, z, 15));

  /** Lower legs: black points below the knees and hocks with a ragged edge; the bay's hind pasterns are white. */
  const legCoat = (hind) => (x, y, z) => {
    const ragged = (smooth2(x * 0.3 + z * 0.2, y * 0.25, hind ? 23 : 21) - 0.5) * 9;
    if (!alpha && hind && y < 21 + ragged * 0.25) return white(x, y, z, y < 12 ? 1 : 0);
    const line = (hind ? 64 : 58) + ragged;
    if (y < line) return black(x, y, z, 0.3);
    if (y < line + 7 && ht(x, y, z, hind ? 24 : 22) < (line + 7 - y) / 7) return black(x, y, z, 0.42);
    return coatTone(0.32 + clamp((y - 80) / 60, -0.2, 0.3), x, y, z);
  };
  /** The head: coat, a white blaze running from a star on the forehead to the nose, a soft dark muzzle. */
  const headCoat = (x, y, z) => {
    const { t, h } = headTH(x, y, z);
    const ax = Math.abs(x);
    if (!alpha && h > 1.5 && t > 9 && t < 50) {
      const w = t < 16 ? 3.4 + (t - 9) * 0.2 : 2.2 + (t - 16) * 0.07;
      const wob = (smooth2(t * 0.3, 1, 27) - 0.5) * 1.6;
      if (ax < w + wob) return white(x, y, z, 0);
      if (ax < w + wob + 0.9 && hv(x, y, z, 28) < 0.5) return white(x, y, z, 1);
    }
    if (t > 44) {
      const soft = clamp((t - 44) / 6, 0, 1);
      // Pink skin shows through under the bay's blaze, where it runs onto the nose.
      if (!alpha && h > -1 && ax < 3.4 && t < 52) return jitter(mix(C.white, C.pink, soft), 0.03, ht(x, y, z, 29));
      return jitter(mix(mix(C.coat, C.muzzleHi, soft), C.muzzle, soft * soft), 0.04, ht(x, y, z, 30));
    }
    // Darker round the eyes and down the face; lighter on the cheeks.
    const tone = 0.4 + (h < -6 ? 0.12 : 0) - (t > 30 ? (t - 30) * 0.012 : 0);
    return coatTone(tone, x, y, z);
  };

  /* ---------------- body ---------------- */
  R.own('body');
  loft(R, coat);

  /* ---------------- neck ---------------- */
  R.own('neck');
  R.cap(NECK_A, NECK_B, alpha ? 24 : 23, 12.5, coat, [alpha ? 0.68 : 0.64, 1, 1]);
  // Windpipe and throat.
  R.cap([0, 122, 66], [0, 156, 98], 7, 7.5, coat, [0.9, 1, 1]);
  for (const s of [-1, 1]) R.cap([s * 6, 124, 60], [s * 5, 152, 92], 3, 2.6, coat); // jugular groove ridge

  /* ---------------- head ---------------- */
  R.own('head');
  R.cap(hp(3, -1), hp(40, 1.5), 10.2, 7.6, headCoat);
  R.ell(hp(11, 3.5), [10.6, 6.5, 6.5], headCoat); // broad flat forehead
  for (const s of [-1, 1]) {
    R.ell(hp(16, -9, s * 6.8), [6.2, 10, 10.5], headCoat); // the round jowls
    R.cap(hp(20, -12, s * 4.5), hp(48, -8, s * 3), 4.6, 3.4, headCoat); // jaw branches
    R.ell(hp(16, 4.5, s * 8.6), [2.8, 2.4, 4.5], headCoat); // bony ridge over the eye
    R.cap(hp(20, 0, s * 9), hp(34, -1, s * 8), 1.8, 1.2, headCoat); // facial crest
    R.ell(hp(53, 1.5, s * 4.6), [2.6, 3.4, 3], headCoat); // nostril flares
  }
  R.ell(hp(50, -2.5), [7.6, 8.4, 8.4], headCoat); // muzzle
  R.ell(hp(56.5, -4), [6.4, 4.6, 5.2], headCoat); // upper lip
  R.ell(hp(53.5, -9), [5, 3.6, 4.8], headCoat); // lower lip
  R.ell(hp(49, -11.5), [4.4, 4.2, 4.6], headCoat); // chin
  if (alpha) R.cap(hp(14, 5.5), hp(36, 6), 5, 4.5, headCoat); // the stallion's convex profile

  // Ears: tall, cupped forward, dark rims and lighter hair inside.
  for (const s of [-1, 1]) {
    R.own(s > 0 ? 'earL' : 'earR');
    const base = hp(-1, 6.5, s * 5.2);
    const tip = add(base, [s * 1.8, 17, -2.5]);
    R.cap(base, tip, 3.8, 0.6, (x, y, z, t, u) => {
      if (t > 0.86 || u > 0.86) return C.pointLo;
      if (z > base[2] + (tip[2] - base[2]) * t - 0.2 && u < 0.72) return jitter(t > 0.5 ? shade(C.earIn, 0.8) : C.earIn, 0.06, hv(x, y, z, 33));
      return headCoat(x, y, z);
    }, [1, 1, 0.6]);
  }

  /* ---------------- legs ---------------- */
  const foreCoat = legCoat(false);
  const hindCoat = legCoat(true);
  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    // Foreleg: elbow and forearm, cannon, then fetlock, pastern and hoof.
    R.own('legF' + nm);
    R.cap([s * 15.5, 112, 50], [s * 14.5, 95, 46], 9, 8.5, coat);
    R.ell([s * 14.5, 92, 40.5], [5.5, 6.5, 5.5], coat); // point of the elbow
    R.cap([s * 14.5, 95, 47], [s * 13.2, 56, 48.6], 8.2, 5.2, foreCoat, [0.86, 1, 1.05]);
    R.ell([s * 13.8, 82, 51.5], [5.8, 11, 4.6], foreCoat); // extensors in front
    R.ell([s * 14.3, 84, 43.5], [5, 10, 4.2], foreCoat); // flexors behind
    R.stamp([s * 9, 72, 47], [1.6, 3, 2.2], () => C.chestnut, true); // chestnut on the inside
    R.own('lowF' + nm);
    R.ell([s * 13, 52, 48.8], [5.8, 6.4, 5.8], foreCoat); // knee
    R.ell([s * 13, 51, 43.6], [3.4, 4.2, 3], foreCoat); // accessory carpal behind
    R.cap([s * 13, 49, 48.6], [s * 13, 21, 48.6], 4.3, 4, foreCoat, [0.8, 1, 1.12]);
    R.cap([s * 13, 47, 45], [s * 13, 22, 45.2], 2.3, 2.2, foreCoat, [0.8, 1, 1]); // tendons
    R.own('footF' + nm);
    R.ell([s * 13, 18, 48.2], [5, 6, 6.6], foreCoat);
    R.ell([s * 13, 14.5, 43], [2.2, 2.2, 2.4], () => C.ergot);
    R.cap([s * 13, 16, 48.8], [s * 13, 9.5, 52], 4.2, 4.7, foreCoat);
    hoof(R, s * FX, FORE.hoofZ, false, C, T);

    // Hind leg: thigh and stifle, gaskin and hamstring, hock and cannon, then the foot.
    R.own('legB' + nm);
    // The thigh fans back into the croup and narrows into the stifle.
    // Keep its top inside the hip through the stride.
    for (let gy = fl(83 * K); gy < 129 * K; gy++) {
      const y = (gy + .5) / K;
      const t = clamp((y - 83) / 46, 0, 1);
      const radius = Math.sqrt(4 * t * (1 - t));
      if (!radius) continue;
      const cx = 18 - 4 * t;
      const cz = -63 - 5 * t + 3 * Math.sin(2 * Math.PI * t);
      // Bury the rotating root under the flank above the stifle.
      const width = (10 - 4 * t) * radius;
      const length = (13 + 9 * t) * radius;
      for (let gz = fl((cz - length) * K); gz < (cz + length) * K; gz++) {
        const dz = ((gz + .5) / K - cz) / length;
        const span = width * Math.sqrt(Math.max(0, 1 - dz * dz));
        for (let gx = Math.ceil((cx - span) * K - .5); gx + .5 <= (cx + span) * K; gx++)
          R.putG(s > 0 ? gx : -gx - 1, gy, gz, coat);
      }
    }
    R.cap([s * 19.5, 98, -58], [s * 15.8, 60, -83], 9.2, 5.2, hindCoat, [0.86, 1, 1.1]);
    R.ell([s * 17, 82, -74], [6.2, 12, 6.8], hindCoat); // gaskin muscle
    R.cap([s * 15.8, 80, -79], [s * 15.6, 61, -89.5], 2.6, 2.4, hindCoat); // hamstring tendon
    R.own('lowB' + nm);
    R.ell([s * 15.6, 56, -84.5], [5.6, 6.4, 6.4], hindCoat); // hock
    R.ell([s * 15.6, 59, -90.5], [3.4, 4.6, 3.6], hindCoat); // point of the hock
    R.cap([s * 15.5, 52, -84], [s * 15.5, 21, -82.8], 4.5, 4.1, hindCoat, [0.8, 1, 1.12]);
    R.cap([s * 15.5, 50, -88], [s * 15.5, 22, -86.8], 2.3, 2.2, hindCoat, [0.8, 1, 1]);
    R.stamp([s * 11, 49, -84], [1.6, 2.6, 2], () => C.chestnut, true);
    R.own('footB' + nm);
    R.ell([s * 15.5, 18, -83], [5, 6, 6.6], hindCoat);
    R.ell([s * 15.5, 14.5, -88.3], [2.2, 2.2, 2.4], () => C.ergot);
    R.cap([s * 15.5, 16, -82.6], [s * 15.5, 9.5, -79.4], 4.2, 4.7, hindCoat);
    hoof(R, s * BX, HIND.hoofZ, !alpha, C, T);
  }

  /* ---------------- tail dock ---------------- */
  R.own('tail');
  R.cap([0, 147, -90], [0, 135, -101], 6.2, 4.6, (x, y, z) => black(x, y, z, 0.4));

  // Shade the coat from its own shape before the hair and the tack go on.
  formPass(R, ['body', 'neck', 'head', 'earL', 'earR', 'legFL', 'legFR', 'legBL', 'legBR', 'lowFL', 'lowFR', 'lowBL', 'lowBR', 'footFL', 'footFR', 'footBL', 'footBR', 'tail'], C.sheen ?? (alpha ? 0x8a93a8 : 0xd99a68));

  eyesAndMouth(R, C);
  if (alpha) warHead(R, C, T);
  bridle(R, C, T, alpha);
  forelock(R, C, alpha);
  tail(R, C, alpha);
  if (alpha) feathers(R, C);
  saddle(R, C, T, alpha);
  if (alpha) barding(R, C, T, look);
  legGuards(R, T, alpha);
  mane(R, C, alpha, look.crest);
  if (look.crest) regalia(R, C, T);
  return R;
}

/** Hoof: coronet band, a horn wall with growth rings flaring to the ground, heel bulbs, the sole and its shoe. */
function hoof(R, cx, cz, pale, C, T) {
  const k = R.k;
  R.ell([cx, 9.6, cz - 0.6], [5.2, 1.7, 5.8], (x, y, z) => jitter(pale ? C.whiteLo : C.pointHi, 0.05, hv(x, y, z, 40)));
  const H = 9;
  for (let gy = 0; gy <= Math.ceil(H * k); gy++) {
    const y = (gy + 0.5) / k;
    if (y > H) continue;
    const t = y / H;
    const rx = 6 - t * 1;
    const rz = 6.7 - t * 1.1;
    const zc = cz + (1 - t) * 1.6;
    for (let gz = fl((zc - rz) * k); gz <= Math.ceil((zc + rz) * k); gz++)
      for (let gx = fl((cx - rx) * k); gx <= Math.ceil((cx + rx) * k); gx++) {
        const x = (gx + 0.5) / k;
        const z = (gz + 0.5) / k;
        const ex = (x - cx) / rx;
        const ez = (z - zc) / rz;
        const d = ex * ex + ez * ez;
        if (d > 1) continue;
        // The heels are lower than the toe.
        if (ez < -0.4 && y > 7 - (-ez - 0.4) * 6) continue;
        let c;
        if (gy === 0) {
          // The bottom: an iron shoe round the rim, the sole and the frog inside it.
          const rim = Math.sqrt(d) > 0.66 && ez > -0.75;
          const frog = Math.abs(x - cx) < (0.5 - ez) * 2.4 && ez < 0.1;
          c = rim ? T.shoe ?? jitter(T.steel, 0.05, hv(x, y, z, 41)) : frog ? shade(C.sole, 0.75) : C.sole;
        } else {
          const ring = Math.sin(y * 3.1 + hv(0, fl(y * 2), 0, 42) * 0.8) > 0.55 ? 0.88 : 1;
          const base = pale ? mix(C.hoofPale, C.hoofPaleLo, t * 0.6) : mix(C.hoofHi, C.hoof, t * 0.8);
          c = jitter(shade(base, ring * (ez > 0.6 ? 1.06 : 1)), 0.03, ht(x, y, z, 43));
          // A pale hoof is streaked with darker horn.
          if (pale && hash3(fl(x * k), 0, fl(z * k), 44) < 0.18) c = shade(c, 0.78);
        }
        R.setG(gx, gy, gz, c);
      }
  }
  // Heel bulbs.
  for (const s of [-1, 1]) R.ell([cx + s * 2.6, 4.4, cz - 5.2], [2.4, 2.8, 2.2], (x, y, z) => jitter(pale ? C.pinkLo : C.pointHi, 0.05, hv(x, y, z, 45)));
}

/** Eyes with lids, iris and a glint; nostrils; the line of the mouth; whiskers. */
function eyesAndMouth(R, C) {
  R.own('head');
  for (const s of [-1, 1]) {
    const c0 = hp(17.5, 1.5, 0);
    const c = surf(R, c0, [s, 0, 0]);
    R.stamp(c, [1.6, 3.2, 3.9], () => C.lid, true);
    // Horizontal pupil, amber lower iris and the reflected sky under the brow.
    R.stamp(c, [1.55, 2.5, 3.25], (x, y, z) => {
      const dy = y - c[1], dz = z - c[2];
      if (Math.abs(dy + 0.12 * dz) < 0.92 && Math.abs(dz) < 2.5) return C.eye;
      return dy < -0.6 ? C.irisHi : C.iris;
    }, true);
    R.stamp([c[0], c[1] + 0.9, c[2] + 1.1], [1.6, 1.05, 1.05], () => C.glint, true);
    // Lashes along the upper lid.
    for (let k = 0; k < 4; k++) R.set(c[0] + s * 0.6, c[1] + 2.9, c[2] - 1.6 + k * 1.2, C.lid);
    // Nostrils: a dark comma in each flare.
    const n0 = hp(53.5, 1.8, 0);
    const n = surf(R, n0, [s * 0.75, 0.15, 0.65]);
    R.stamp(n, [1.6, 2.6, 1.7], () => C.nostril, true);
    R.stamp([n[0], n[1] + 2.2, n[2] - 0.6], [1.4, 1, 1.2], () => C.muzzleHi, true);
    // Whiskers round the muzzle and chin.
    for (let k = 0; k < 6; k++) {
      const p = surf(R, hp(46 + k * 2.2, -6 - (k % 2) * 3, 0), [s, -0.2, 0.3]);
      R.set(p[0] + s * 0.8, p[1] - 0.4, p[2], C.lid);
    }
  }
  // The mouth: a dark line between the lips.
  R.paint((x, y, z, c, id) => {
    if (id !== 'head') return null;
    const { t, h } = headTH(x, y, z);
    return t > 45 && h > -8.1 && h < -6.9 ? C.lip : null;
  });
}

/** A bright strand of hair: the coat's highlight, or a token coat's own colour at that point. */
const bright = (C, x, y, z) => (C.strandAt ? C.strandAt(x, y, z) : C.maneHi);
/** How rare a bright strand is (0..1): each kind of hair has its own, and a token coat's streak shifts them all. */
const streakOf = (C, base) => (C.streak == null ? base : C.streak + base - 0.86);

/** A single narrow mane swept back along the neck's centre plane. */
function mane(R, C, alpha, bladed) {
  const axis = add(NECK_B, NECK_A, -1);
  const along = norm(axis);
  const up = [0, along[2], -along[1]];
  // Sample the whole crest before adding hair so each lock starts on
  // skin or armour, never on the tip of the previous lock.
  const roots = Array.from({ length: 48 }, (_, i) =>
    surf(R, add(NECK_A, axis, .035 + .965 * i / 47), up));
  R.own('neck');
  for (let i = 0; i < roots.length; i++) {
    const t = i / (roots.length - 1);
    const taper = .35 + .65 * Math.sin(Math.PI * t);
    const height = (bladed ? 3 : alpha ? 8 : 7) * taper + hash3(i, 0, 0, 52) * 1.7;
    const tip = add(add(roots[i], up, height), along, -height * .84);
    const color = hash3(i, 1, 0, 53) > streakOf(C, .80) ? bright(C, ...roots[i]) : C.mane;
    R.cap(add(roots[i], up, -.8), tip, 2.8, 1.15, (x, y, z, u) =>
      jitter(shade(color, .78 + .32 * u), .05, hv(x, y, z, 54)));
  }
}

function forelock(R, C, alpha) {
  const hair = (lo) => (x, y, z, u) => {
    const s = hash3(fl(x * 1.6), fl(y * 0.4), fl(z * 1.6), 50);
    const c = s > streakOf(C, 0.86) ? bright(C, x, y, z) : s < 0.12 ? shade(C.mane, 0.7) : C.mane;
    return jitter(lo ? shade(c, 0.85) : c, 0.05, hv(x, y, z, 51 + fl(u * 3)));
  };
  // Forelock: from the poll, between the ears, down over the forehead.
  R.own('head');
  // (A token warhorse wears a plume and a horn there instead.)
  for (let i = 0; i < (C.forelock === false ? 0 : alpha ? 9 : 7); i++) {
    const x = (i - (alpha ? 4 : 3)) * 1.1;
    const root = surf(R, hp(-1, 2, x), HN);
    const keepOut = (q) => {
      const g = [fl(q[0] * R.k), fl(q[1] * R.k), fl(q[2] * R.k)];
      return R.has(g[0], g[1], g[2]) ? add(surf(R, [q[0], q[1] - HN[1] * 10, q[2] - HN[2] * 10], HN), HN, 1.2) : q;
    };
    strand(R, add(root, HN, 0.6), add(HA, HN, 0.25), { len: (alpha ? 22 : 15) + hash3(i, 5, 6, 55) * 5, seg: 3.5, r: 1.4, r1: 0.8, droop: 0.02, wave: 0.5, seed: 90 + i, color: hair(i % 2 === 1), keepOut });
  }
}

/** The tail: hair streaming from the dock, falling to the hocks (to the pasterns on the alpha). */
function tail(R, C, alpha) {
  const N = alpha ? 56 : 46;
  const end = alpha ? 24 : 38;
  const owner = (p) => (p[1] > 130 ? 'tail' : p[1] > 98 ? 'tail2' : 'tail3');
  // A tapered underlayer keeps sky from showing between the long locks.
  // Split it at the same two joints as the individual strands.
  R.own('tail');
  R.cap([0, 140, -98], [0, 130, -111], 4.5, 6, C.mane);
  R.own('tail2');
  R.cap([0, 130, -111], [0, 98, -120], 6, 7, C.mane);
  R.own('tail3');
  R.cap([0, 98, -120], [0, end + 12, -117], 7, 2, C.mane);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const u = hash3(i, 2, 3, 60);
    const root = [Math.cos(a) * 3.2, 142 - u * 9 + Math.sin(a) * 2, -95 - u * 6];
    // Layer long central locks under a shorter, feathered outer fan.
    const spread = Math.cos(a) * (0.055 + hash3(i, 3, 4, 61) * 0.12);
    const tip = end + 13 * Math.abs(Math.cos(a)) + 8 * u;
    const highlight = i % 7 === 0;
    const hair = (x, y, z, t) => {
      const s = hash3(fl(x * 1.6), fl(y * 0.45), fl(z * 1.6), 62 + (i % 5));
      const c = highlight || s > streakOf(C, 0.91) ? bright(C, x, y, z) : s < 0.14 ? shade(C.mane, 0.68) : C.mane;
      return jitter(t > 0.8 ? shade(c, 1.12) : c, 0.05, hv(x, y, z, 63));
    };
    let p = root;
    let d = norm([spread, -0.35, -0.94]);
    for (let s = 0; s < 40 && p[1] > tip; s++) {
      d = norm([d[0] + spread * 0.04, d[1] - 0.11, d[2] + 0.02]);
      const q = add(p, d, 4.5);
      q[2] += 0.52 * Math.sin(s * 0.37 + Math.sin(a));
      // Hair falls behind the hocks, never through the buttocks.
      if (q[2] > -96 - (140 - q[1]) * 0.05) q[2] = -96 - (140 - q[1]) * 0.05;
      R.own(owner(p));
      const r = 2.3 - clamp((tip + 29 - p[1]) / 30, 0, 1) * 1.4;
      R.cap(p, q, Math.max(0.75, r), Math.max(0.7, r - 0.1), (x, y, z) => hair(x, y, z, (140 - y) / (140 - end)));
      p = q;
    }
  }
}

/** The alpha's feathering: long black hair from the back of each cannon falling over the hoof. */
function feathers(R, C) {
  const legs = [
    ['footFL', FX, 48.4, FORE.hoofZ], ['footFR', -FX, 48.4, FORE.hoofZ],
    ['footBL', BX, -82.8, HIND.hoofZ], ['footBR', -BX, -82.8, HIND.hoofZ],
  ];
  const hair = (x, y, z) => {
    const s = hash3(fl(x * 1.6), fl(y * 0.5), fl(z * 1.6), 70);
    return jitter(s > streakOf(C, 0.85) ? bright(C, x, y, z) : C.mane, 0.05, hv(x, y, z, 71));
  };
  for (const [id, x, zf, zh] of legs) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 15 - 0.5) * 2.6;
      const y0 = 26 - hash3(i, 1, x > 0 ? 1 : 2, 72) * 6;
      const root = [x + Math.sin(a) * 4.6, y0, zf - 3.8 + Math.cos(a) * 0.4 - Math.abs(Math.sin(a)) * 1.2];
      R.own(id);
      strand(R, root, [Math.sin(a) * 0.6, -1, -0.25 + (zh - zf) * 0.02], { len: y0 - 1.5, seg: 3.5, r: 1.3, r1: 0.8, droop: 0.05, wave: 0.6, seed: i + (x > 0 ? 100 : 200) + (zf > 0 ? 0 : 50), color: hair });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Tack                                                               */
/* ------------------------------------------------------------------ */

/** Headstall, browband, noseband, throatlatch, bit and rings: leather straps laid over the head. */
function bridle(R, C, T, alpha) {
  const strap = (x, y, z, L) => {
    if (L > 1) return null;
    const stud = alpha && hv(x, fl(y * 0.4), z, 80) < 0.08;
    return stud ? T.brassHi : jitter(L ? T.leather : T.leatherLo, 0.04, ht(x, y, z, 81));
  };
  shell(R, ['head'], 'head', 1, (x, y, z, L) => {
    const { t, h } = headTH(x, y, z);
    const ax = Math.abs(x);
    // Crownpiece and throatlatch, round the poll behind the ears.
    if (t > -1.2 && t < 2.2) return strap(x, y, z, L);
    // Browband across the forehead below the ears.
    if (t > 6.5 && t < 9 && h > 0) return strap(x, y, z, L);
    // Noseband round the face.
    if (t > 36 && t < 41) {
      if (t < 37.3 || t > 39.8) return T.brass;
      return Math.abs(x) < 1.6 && h > 2 ? T.gem ?? T.brassHi : T.leatherDeep;
    }
    // Cheekpieces down each side to the bit.
    if (ax > 5 && t > 1 && t < 53 && Math.abs(h - (-3.5 - t * 0.04)) < 1.5) return strap(x, y, z, L);
    return null;
  });
  // Brass rosettes at the browband ends, and the bit rings at the corners of the mouth.
  for (const s of [-1, 1]) {
    const b = surf(R, hp(7.8, 2, 0), [s, 0, 0]);
    R.own('head');
    R.ell(b, [2.2, 3.5, 3.5], (x, y, z) =>
      Math.hypot(y - b[1], z - b[2]) < 1.7 ? T.gem ?? T.clothHi : y > b[1] ? T.brassHi : T.brass);
    const m = surf(R, hp(53.5, -6.5, 0), [s, 0, 0]);
    const rc = add(m, [s * 1.2, 0, 0]);
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      R.set(rc[0], rc[1] + Math.cos(ang) * 2.4, rc[2] + Math.sin(ang) * 2.4, a % 4 === 0 ? T.steelHi : T.steel);
    }
  }
}

/** Saddle, blanket, girth, breastplate, stirrup leathers and irons, saddlebags and a bedroll. */
function saddle(R, C, T, alpha) {
  const leather = (x, y, z, L, lo) => jitter(lo ? T.leatherLo : L > 1 ? T.leatherHi : T.leather, 0.035, ht(x, y, z, 90));
  const edge = (d) => d < 1.6;
  const hem = alpha ? 110 : 106;
  // Blanket: a shaped wool pad under the saddle with a cream border and a coloured stripe.
  shell(R, ['body'], 'body', 2, (x, y, z, L) => {
    const zz = z + 0;
    if (zz < -25 || zz > 31 || y < hem) return null;
    const corner = Math.max(0, Math.abs(zz - 3) - 22) ** 2 / 8;
    if (y < hem + corner) return null;
    const d = Math.min(zz + 25, 31 - zz, y - hem - corner);
    if (L === 2 && d < 0.8) return null;
    if (d < 2.2) return jitter(T.trim, 0.03, ht(x, y, z, 91));
    if (d < 3.4) return T.trim2;
    // Woven lozenges with a contrasting thread and a dark inner border.
    const repeat = Math.abs(z - 3 - Math.round((z - 3) / 13) * 13);
    const diamond = repeat + Math.abs(y - hem - 8);
    if (diamond < 1.8) return T.trim2;
    if (Math.abs(diamond - 4) < 0.85) return T.trim;
    if (d < 5) return T.clothLo;
    const weave = (fl(y * K) + fl(z * K)) % 2 ? 1 : 0.94;
    return jitter(shade(L > 1 ? T.clothHi : T.cloth, weave), 0.03, ht(x, y, z, 92));
  });
  // Saddle skirts: leather flaps over the blanket, tooled with a stitched border and brass conchos.
  shell(R, ['body'], 'body', 2, (x, y, z, L) => {
    if (z < -19 || z > 23 || y < 123 || Math.abs(x) < 6) return null;
    const corner = Math.max(0, Math.abs(z - 2) - 15) ** 2 / 6;
    if (y < 123 + corner) return null;
    const d = Math.min(z + 19, 23 - z, y - 123 - corner);
    if (L === 2 && d < 0.8) return null;
    if (Math.abs(d - 2.2) < 0.8 && (fl((z + y) / 2) & 1)) return T.stitch;
    const stud = Math.hypot(Math.abs(z - 2) - 13, y - 130);
    if (stud < 3.4) return stud < 1.8 ? T.brassHi : T.brassLo;
    return leather(x, y, z, L, d < 1);
  });
  // Girth: a broad band round the barrel just behind the elbows, buckled on each side.
  shell(R, ['body'], 'body', 1, (x, y, z, L) => {
    if (z < 8 || z > 15.5 || y > 128) return null;
    if (Math.abs(y - 116) < 3 && Math.abs(x) > 18 && Math.abs(z - 11.7) < 3) return L ? T.brassHi : T.brass;
    return leather(x, y, z, L, z < 9 || z > 14.6);
  });
  // Breastplate: straps from the saddle down round the shoulders to a ring on the chest.
  const breast = (x, y, z) => {
    const ax = Math.abs(x);
    // The strap's line: from (20, 134, 22) round the shoulder to (0, 108, 70).
    const u = clamp((z - 22) / 48, 0, 1);
    const wantY = 134 - u * 26 - Math.sin(u * Math.PI) * 6;
    const wantX = 20 * (1 - u * u);
    return Math.abs(y - wantY) < 3.3 && (ax > wantX - 7 || u > 0.85) && z > 22;
  };
  shell(R, ['body'], 'body', 1, (x, y, z, L) => {
    if (!breast(x, y, z)) return null;
    if (!alpha && fl((Math.abs(x) + z) / 3) % 4 === 0) return T.brass;
    return leather(x, y, z, L, false);
  });
  const ring = surf(R, [0, 109, 60], [0, 0, 1]);
  R.own('body');
  R.ell(add(ring, [0, 0, 1.4]), [3, 3, 1.4], (x, y, z, t, u) => (u > 0.55 ? (alpha ? T.brassHi : T.brass) : T.leatherLo));

  if (!alpha) {
    // The bay wears a brass harness ornament and a green leather drop.
    const drop = add(ring, [0, -6, 0]);
    R.cap(ring, drop, 4, 2, T.leatherLo);
    R.ell(ring, [6.4, 6.4, 3.6], (x, y) => {
      const r = Math.hypot(x, y - ring[1]);
      return r < 1.8 ? T.brassHi : r < 4.3 ? T.cloth : T.brass;
    });
  }

  // Seat, pommel and cantle, built up from the top of the back.
  const k = R.k;
  for (let gz = fl(-17 * k); gz <= Math.ceil(19 * k); gz++)
    for (let gx = fl(-14 * k); gx <= Math.ceil(14 * k); gx++) {
      const x = (gx + 0.5) / k;
      const z = (gz + 0.5) / k;
      const half = 13.5 - Math.max(0, z - 6) * 0.35 - Math.max(0, -z - 8) * 0.2;
      if (Math.abs(x) > half) continue;
      const top = SEAT.y + (z / 15) ** 2 * 3.2 + (Math.abs(x) / half) ** 4 * 2.2;
      let gy = fl(200 * k);
      while (gy > 0 && !R.has(gx, gy, gz)) gy--;
      for (let y = gy + 1; y <= Math.ceil(top * k); y++) {
        const piping = Math.abs(x) > half - 1.2 || y >= Math.ceil(top * k);
        const seat = alpha ? (piping ? T.trim : jitter(T.cloth, 0.04, ht(x, y / k, z, 94))) : piping ? T.leatherLo : jitter(T.leatherHi, 0.04, ht(x, y / k, z, 94));
        R.setG(gx, y, gz, seat);
      }
    }
  // Pommel arch at the front, a high cantle behind.
  R.ell([0, SEAT.y + 4.6, 19], [10, 4.6, 4.2], (x, y, z, t, u) => leather(x, y, z, 2, u > 0.85));
  R.ell([0, SEAT.y + 8.5, 20], [3.2, 3, 3], (x, y, z) => (alpha ? T.brassHi : jitter(T.leatherHi, 0.05, hv(x, y, z, 95))));
  for (let a = -1; a <= 1.001; a += 0.125) {
    const cx = a * 11.5;
    const cy = SEAT.y + 5.5 + (1 - a * a) * (alpha ? 6 : 3.5);
    const cz = -17.5 - (1 - a * a) * 1.6;
    R.ell([cx, cy, cz], [2.4, alpha ? 6.5 : 5, 2.6], (x, y, z, t, u) => {
      if (alpha) return u > 0.8 ? T.trim : jitter(T.steel, 0.04, ht(x, y, z, 96));
      return leather(x, y, z, 2, u > 0.8);
    });
  }

  // Stirrup leathers and irons: the irons hang where the rider's feet rest.
  for (const s of [-1, 1]) {
    const bar = surf(R, [s * 10, 141, 9], [s, 0, 0]);
    const eye = [s * STIRRUP.x, STIRRUP.y + 13, STIRRUP.z];
    R.cap(add(bar, [s * 1.2, 0, 0]), eye, 1.2, 1.1, (x, y, z) => leather(x, y, z, 1, false), [0.55, 1, 1.5]);
    R.ell(add(eye, [0, 1.5, 0]), [1.3, 2, 1.6], () => (alpha ? T.trim : T.brass)); // buckle
    const st = alpha ? T.steelHi : T.steel;
    // The arch: inner and outer branches up to the eye, a broad tread under the foot.
    for (let a = 0; a <= 16; a++) {
      const ang = (a / 16) * Math.PI;
      const px = s * STIRRUP.x + Math.cos(ang) * 4.4;
      const py = STIRRUP.y + 1 + Math.sin(ang) * 11;
      R.cap([px, py, STIRRUP.z - 1.4], [px, py, STIRRUP.z + 1.4], 0.8, 0.8, () => (a % 4 === 0 ? T.steelHi : st));
    }
    R.box(s * STIRRUP.x - 4.6, STIRRUP.y - 0.4, STIRRUP.z - 3, s * STIRRUP.x + 4.6, STIRRUP.y + 1.2, STIRRUP.z + 3, (x, y, z) => (hv(x, y, z, 97) < 0.3 ? T.steelLo : st));
  }

  // Saddlebags behind the cantle, and a bedroll strapped across.
  if (!alpha) {
    for (const s of [-1, 1]) {
      const p = surf(R, [s * 10, 132, -26], [s, 0, 0]);
      const c = add(p, [s * 4, 0, 0]);
      R.box(c[0] - 3.5, c[1] - 14, c[2] - 9, c[0] + 3.5, c[1] + 6, c[2] + 9, (x, y, z) => {
        const offset = Math.abs(z - c[2]);
        const flap = y > c[1] - 4 + 0.45 * offset;
        if (offset < 1.9 && y < c[1] + 4) return T.leatherDeep;
        const seam = offset > 7.4 || y < c[1] - 12.3;
        return jitter(seam ? T.leatherLo : flap ? T.bagHi : T.bag, 0.04, ht(x, y, z, 98));
      });
      R.ell(add(c, [s * 3.5, -4, 0]), [1.6, 2.5, 2.5], T.brassHi);
    }
    R.cap([-16, SEAT.y + 4, -25.5], [16, SEAT.y + 4, -25.5], 5, 5, (x, y, z) => {
      const roll = Math.atan2(y - (SEAT.y + 4), z + 25.5);
      const band = Math.sin(roll * 2 + Math.hypot(y - SEAT.y - 4, z + 25.5) * 1.4) > 0 ? T.rollHi : T.roll;
      return Math.abs(Math.abs(x) - 9) < 1.2 ? T.rope : jitter(band, 0.04, ht(x, y, z, 99));
    });
  }
}

/**
 * Lays armour plate over the surface as an even layer: the empty cells next to the given owners' surface fill outward
 * one layer at a time, so neighbouring normals leave no gaps, and each cell takes pick(x, y, z, layer) at its own
 * position (layer 0 recolours the surface itself; null leaves a cell out, which bevels an edge).
 */
function plate(R, owners, ownAs, thick, pick) {
  const ok = new Set(owners.map((id) => R.ids.indexOf(id)).filter((i) => i >= 0));
  const { k, sx, sy, sz, x0, y0, z0, data, owner } = R;
  const P = (g) => (g + 0.5) / k;
  const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const surface = [];
  let front = new Map();
  const grow = (gx, gy, gz, into) => {
    for (const [dx, dy, dz] of N6) {
      const qx = gx + dx;
      const qy = gy + dy;
      const qz = gz + dz;
      if (R.inside(qx, qy, qz) && !R.has(qx, qy, qz)) into.set(R.idx(qx, qy, qz), [qx, qy, qz]);
    }
  };
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        if (!data[i] || !ok.has(owner[i])) continue;
        const gx = x + x0;
        const gy = y + y0;
        const gz = z + z0;
        if (!R.exposed(gx, gy, gz)) continue;
        if (pick(P(gx), P(gy), P(gz), 0) == null) continue;
        surface.push(gx, gy, gz);
        grow(gx, gy, gz, front);
      }
  R.own(ownAs);
  for (let n = 0; n < surface.length; n += 3) {
    const [gx, gy, gz] = [surface[n], surface[n + 1], surface[n + 2]];
    R.setG(gx, gy, gz, pick(P(gx), P(gy), P(gz), 0));
  }
  for (let L = 1; L <= thick; L++) {
    const next = new Map();
    for (const [gx, gy, gz] of front.values()) {
      if (R.has(gx, gy, gz)) continue;
      const c = pick(P(gx), P(gy), P(gz), L);
      if (c == null) continue;
      R.setG(gx, gy, gz, c);
      if (L < thick) grow(gx, gy, gz, next);
    }
    front = next;
  }
}

/**
 * Plate from dark (0) to bright (1), in a few steps so a plate's faces still merge: blued steel, or a token plate's
 * own colour at that point.
 */
const steelTone = (T, tone, x = 0, y = 0, z = 0) => {
  if (T.steelAt) return T.steelAt(tone, x, y, z);
  const q = Math.round(clamp(tone, 0, 1) * 5) / 5;
  return q < 0.5 ? mix(T.steelDeep, T.steel, q * 2) : mix(T.steel, T.steelHi, (q - 0.5) * 2);
};
/** A plate's raised ridge or keel: bright on the outer layer. */
const ridgeOf = (T, top, x, y, z) => (T.steelAt ? T.steelAt(top ? 1 : 0.5, x, y, z) : top ? T.steelHi : T.steel);
/** A plate's border: gold, brighter on the outer layer. A token plate may run its gradient through it. */
const trimOf = (T, hi, x = 0, y = 0, z = 0) => (T.trimAt ? T.trimAt(x, y, z, hi) : hi ? T.trim2 : T.trim);

/**
 * One painter for every plate: a gold border `trim` wide with a row of rivets just inside it, dark seams, and the
 * steel's own tone. d is the distance (cm) to the plate's edge, run the distance along the edge (for rivet spacing),
 * p the point being painted.
 */
const platePaint = (T, L, thick, d, run, tone, seam = false, p = [0, 0, 0]) => {
  if (L === thick && d < 0.9) return null; // bevel the outer edge
  if (d < 2.2) return trimOf(T, L === thick, p[0], p[1], p[2]);
  if (d < 3.9 && ((run / 4.6) % 1 + 1) % 1 < 0.32) return L === thick ? T.brassHi : T.brass;
  if (seam) return L === thick ? null : T.steelDeep;
  return steelTone(T, tone - (L < thick ? 0.2 : 0), p[0], p[1], p[2]);
};

/** The alpha's chanfron: a plate down the face with a ridge, gold edges, rivets, eye flanges, a crest and a short spike. */
function warHead(R, C, T) {
  const eyes = [-1, 1].map((s) => surf(R, hp(17.5, 1.5, 0), [s, 0, 0]));
  plate(R, ['head'], 'head', 2, (x, y, z, L) => {
    const { t, h } = headTH(x, y, z);
    if (t < 4 || t > 46 || h < -2.5) return null;
    // The eyes look out through holes in the plate, each rimmed by a flange.
    let eye = 99;
    for (const e of eyes) eye = Math.min(eye, Math.hypot(x - e[0], y - e[1], z - e[2]) - 5.4);
    if (eye < 0) return null;
    const d = Math.min(t - 4, 46 - t, h + 2.5, eye);
    const ax = Math.abs(x);
    // A gold crest plate on the brow: a diamond round the ridge (a token plate sets a lit stone in it).
    if (L >= 1 && Math.abs(t - 13) + ax * 1.1 < 5.5) return Math.abs(t - 13) + ax * 1.1 < 2.2 ? T.gem ?? T.brassHi : trimOf(T, false, x, y, z);
    if (ax < 1.2 && d > 2.2) return ridgeOf(T, L === 2, x, y, z); // the ridge down the face
    // Interlocking V-shaped nose plates above the leather noseband.
    const cut = t - ax * 0.6;
    if (d > 2.4 && t > 21 && t < 36) {
      if (Math.abs(cut - 24) < 1.1) return trimOf(T, L === 2, x, y, z);
      if (Math.abs(cut - 27) < 1.2) return T.steelDeep;
    }
    const run = t + (x > 0 ? 0 : 50);
    return platePaint(T, L, 2, d, run, 0.82 - ax * 0.045 - Math.max(0, t - 30) * 0.012, false, [x, y, z]);
  });
  const base = surf(R, hp(12, 2, 0), HN);
  R.own('head');
  R.ell(base, [3.2, 2.4, 3.2], (x, y, z) => (y > base[1] + 1 ? T.brassHi : T.trim));
  const dir = norm(add(HN, HA, -0.35));
  // A token warhorse's spike is a longer horn with a lit tip.
  R.cap(base, add(base, dir, T.horn ? 25 : 12), T.horn ? 3 : 2.5, 0.3, (x, y, z, t) => (T.horn ? T.horn(t) : t > 0.8 ? T.steelHi : t > 0.45 ? T.steel : steelTone(T, 0.35, x, y, z)));
}

/**
 * The alpha's barding: crinet down the crest, peytral over the chest, crupper over the quarters, crimson skirts.
 * A token warhorse wears the same harness in its token's colours, with the logo's medallion on the peytral.
 */
function barding(R, C, T, look = {}) {
  // Crinet: seven lames down the top of the neck, each bright at its leading edge, with a dark seam to the next.
  const ax = [NECK_B[0] - NECK_A[0], NECK_B[1] - NECK_A[1], NECK_B[2] - NECK_A[2]];
  const alen = Math.hypot(...ax);
  const an = norm(ax);
  const LAMES = 7;
  plate(R, ['neck'], 'neck', 2, (x, y, z, L) => {
    const v = [x - NECK_A[0], y - NECK_A[1], z - NECK_A[2]];
    const s = dot(v, an) / alen;
    if (s < 0.04 || s > 1.04) return null;
    const off = add(v, an, -dot(v, an));
    const r = Math.hypot(...off) || 1;
    const up = off[1] / r;
    // Only the top of the neck: within about 65 degrees of straight up.
    if (up < 0.42) return null;
    const arc = r * (Math.acos(0.42) - Math.acos(clamp(up, -1, 1)));
    const lameF = (s - 0.04) * LAMES + 0.16 * Math.abs(x) / 10;
    const u = lameF % 1;
    const d = Math.min(arc, (s - 0.04) * alen, (1.04 - s) * alen);
    const around = r * Math.acos(clamp(up, -1, 1)) * Math.sign(x || 1);
    if (d > 2.3 && u < 0.19) return u < 0.08 ? T.steelDeep : trimOf(T, false, x, y, z);
    // Rivets run in a row across each lame's leading edge as well as round the border.
    if (d > 3.9 && u > 0.1 && u < 0.26 && ((around / 4.6) % 1 + 1) % 1 < 0.3 && L >= 1) return L === 2 ? T.brassHi : T.brass;
    return platePaint(T, L, 2, d, s * alen + around, 0.95 - u * 0.55, u < 0.07, [x, y, z]);
  });

  // Peytral: three plates round the chest (a ridged centre and two sides), a gold band, and a boss at each shoulder
  // (a token warhorse carries its medallion between them instead).
  const peytral = (x, y, z) => {
    const a = Math.abs(x);
    const front = 52 - (a / 26) ** 2 * 10;
    if (z < front || y < 94 || y > 140 - a * 0.2) return -1;
    return Math.min(z - front, y - 94, 140 - a * 0.2 - y);
  };
  const bosses = look.crest ? [] : [-1, 1].map((s) => surf(R, [s * 13, 114, 60], [s * 0.55, 0, 1]));
  plate(R, ['body'], 'body', 2, (x, y, z, L) => {
    const d = peytral(x, y, z);
    if (d < 0) return null;
    const a = Math.abs(x);
    for (const b of bosses) {
      const r = Math.hypot(x - b[0], y - b[1], z - b[2]);
      if (r < 6.5) return r < 4.6 ? (L === 2 ? T.steelHi : T.steel) : L === 2 ? T.trim2 : T.trim;
    }
    // Overlapping shoulder lames sweep down toward the centre boss.
    if (d > 3 && a > 12) {
      const fold = (y + (z - 42) * 0.46) % 12;
      if (fold < 1.8) return L === 2 ? null : T.steelDeep;
      if (fold < 3.7) return trimOf(T, false, x, y, z);
      return steelTone(T, 0.86 - (fold - 4) * 0.072, x, y, z);
    }
    if (a < 1.3 && d > 2.2) return ridgeOf(T, L === 2, x, y, z); // the keel
    if (d > 2.2 && Math.abs(y - 118) < 1.1) return L === 2 ? T.band ?? T.trim2 : T.trim; // the etched band
    return platePaint(T, L, 2, d, y + a * 0.6, 0.38 + (y - 94) / 46 * 0.5 - a * 0.008, Math.abs(a - 11) < 0.7, [x, y, z]);
  });
  for (const b of bosses) {
    R.own('body');
    R.ell(b, [2.6, 2.6, 2.6], (x, y, z) => (y > b[1] + 1 ? T.brassHi : T.trim));
  }

  // Crupper: a top plate over the croup with a raised spine ridge, a side plate over each quarter, a rear plate
  // round the tail, and a gold sun on each side (a token warhorse wears its token's mark there).
  const crupper = (x, y, z) => {
    if (z > -26 || y < 106) return -1;
    if (Math.abs(x) < 7.5 && z < -84 && y > 128) return -1; // the tail comes out here
    return Math.min(-26 - z, y - 106);
  };
  plate(R, ['body'], 'body', 2, (x, y, z, L) => {
    const d = crupper(x, y, z);
    if (d < 0) return null;
    const a = Math.abs(x);
    if (a < 1.4 && d > 2.2) return ridgeOf(T, L === 2, x, y, z);
    // Keep the device forward of the moving thigh, on the fixed side plate.
    const along = z + 46, up = y - 125;
    if (a > 18 && L >= 1 && T.motif) {
      const m = T.motif(along, up);
      if (m != null) return m;
    }
    const r = Math.hypot(up, along);
    if (a > 18 && r < 9.5 && L >= 1 && !T.motif) {
      const ang = Math.atan2(up, along);
      const ray = Math.cos(ang * 8) > 0.3 ? 9.5 : 6;
      if (r < ray) return r < 3.2 ? T.brassHi : r < 4.4 ? T.brassLo : T.trim;
    }
    // Frame the original sun or token motif with a raised double border.
    if (a > 17 && d > 2.5) {
      if (r < 12.2) return steelTone(T, 0.18, x, y, z);
      if (r < 14.3) return trimOf(T, L === 2, x, y, z);
      if (r < 16.2) return T.steelDeep;
      const fan = Math.abs(along) + Math.abs(up) * 0.45;
      if (fan > 18 && fan < 31) {
        if (fan % 8 < 1.6) return T.steelDeep;
        if (fan % 8 < 3.2) return ridgeOf(T, true, x, y, z);
      }
    }
    const top = a < 15;
    const rear = z < -88;
    const seam = Math.abs(a - 15) < 0.75 || Math.abs(z + 88) < 0.75;
    const tone = top ? 0.9 - a * 0.012 : rear ? 0.55 : 0.4 + (y - 106) / 40 * 0.45;
    return platePaint(T, L, 2, d, -z + y * 0.7, tone, seam, [x, y, z]);
  });

  // The caparison hanging below the plates (crimson on the alpha), fringed in gold.
  shell(R, ['body'], 'body', 1, (x, y, z, L) => {
    const scallop = Math.abs((Math.abs(z) + 6) % 14 - 7);
    const hem = 88 + scallop;
    const underCrupper = z < -26 && y < 106 && y > hem && !(Math.abs(x) < 7.5 && z < -84 && y > 128);
    const underPeytral = z > 52 - (Math.abs(x) / 26) ** 2 * 10 && y < 94 && y > 86;
    if (!underCrupper && !underPeytral) return null;
    const bottom = underCrupper ? hem : 86;
    if (underCrupper && Math.abs(y - bottom - 4) < 0.95) return T.trim;
    if (underCrupper && scallop < 1.6 && y > 98 && y < 102) return T.gem ?? T.brassHi;
    if (y - bottom < 1.6) return hv(x, y, z, 112) < 0.5 ? T.fringe ?? T.trim : T.fringe2 ?? T.trim2;
    if (T.clothAt) return T.clothAt(x, y, z, Math.sin(z * 0.9 + x * 0.4) > 0.6 ? 2 : L);
    return Math.sin(z * 0.9 + x * 0.4) > 0.6 ? T.clothHi : L ? T.cloth : T.clothLo;
  });
  // A steel guard round the dock of the tail, ringed in gold.
  R.own('tail');
  R.cap([0, 146.5, -91], [0, 138, -99], 7, 5.8, (x, y, z, t) => (Math.abs(t - 0.15) < 0.08 || Math.abs(t - 0.85) < 0.08 ? trimOf(T, false, x, y, z) : steelTone(T, y > 143 - t * 6 ? 0.85 : 0.5, x, y, z)));
  // A token warhorse's medallions go on last, over the finished plates.
  if (look.crest) medallion(R, T);
}

/** Put the bandages or plate on the lower leg, clear of the knee and fetlock. */
function legGuards(R, T, alpha) {
  for (const id of ['lowFL', 'lowFR', 'lowBL', 'lowBR']) {
    const hind = id[3] === 'B';
    const top = hind ? 47 : 46;
    const cz = hind ? -83.4 : 48.5;
    plate(R, [id], id, 1, (x, y, z, L) => {
      if (y < 26 || y > top) return null;
      if (!alpha) {
        if (y < 29 || y > 43) return null;
        if (y < 31 || y > 41) return T.leatherLo;
        return fl((y + z * 0.45) / 3) % 2 ? T.cloth : T.clothHi;
      }
      const d = Math.min(y - 26, top - y);
      const centre = Math.abs(x) - (hind ? BX : FX);
      const badge = Math.abs(z - cz) + Math.abs(y - 36);
      if (centre > 2 && badge < 5) return badge < 2.2 ? T.gem ?? T.clothHi : T.brass;
      if (Math.abs(y - 36 - (z - cz) * 0.45) < 1.1) return T.steelDeep;
      if (d < 2.1) return trimOf(T, L === 1, x, y, z);
      const front = z - cz;
      if (L === 1 && front > 2.6 && Math.abs(Math.abs(x) - (hind ? 15.5 : 13)) < 1) return T.band ?? T.trim2; // the ridge
      return steelTone(T, 0.5 + front * 0.06 + (L === 1 ? 0.12 : 0), x, y, z);
    });
  }
}

/** Token warhorses keep their swept neck blades and dyed plumes. */
function regalia(R, C, T) {
  // A ridge of blades down the crinet, one to a lame: each rises from the neck's top line and sweeps back.
  const axis = [NECK_B[0] - NECK_A[0], NECK_B[1] - NECK_A[1], NECK_B[2] - NECK_A[2]];
  const alen = Math.hypot(...axis);
  const an = norm(axis);
  const up = norm([0, an[2], -an[1]]); // square to the neck, in the horse's middle plane
  const FINS = 6;
  R.own('neck');
  for (let i = 0; i < FINS; i++) {
    const s0 = 0.2 + (i / (FINS - 1)) * 0.7;
    const foot = add(surf(R, add(NECK_A, axis, s0), up), up, -1);
    const tall = 9.5 + Math.sin((i / (FINS - 1)) * Math.PI) * 4.5;
    const long = 10.5;
    for (let a = -1; a <= long; a += 0.45)
      for (let h = 0; h <= tall; h += 0.45) {
        // A swept triangle: the leading edge leans back toward the withers, the trailing edge is cut under.
        const lead = a - h * 0.62;
        if (lead < -1 || lead > long * (1 - h / tall)) continue;
        const edge = Math.min(lead + 1, long * (1 - h / tall) - lead, tall - h);
        const p = add(add(foot, an, -a + long * 0.5), up, h);
        for (const x of [-0.9, 0, 0.9]) {
          if (Math.abs(x) > 0.5 && edge < 1.6) continue; // the blade thins to an edge
          R.set(x, p[1], p[2], edge < 1.3 ? T.fin ?? T.band ?? T.trim2 : steelTone(T, 0.62 + h / tall * 0.3, x, p[1], p[2]));
        }
      }
  }

  // The plume: a socket on the poll between the ears, and strands that rise from it and fall back down the neck.
  const socket = add(surf(R, hp(1.5, 2, 0), HN), HN, 1.2);
  R.own('head');
  R.ell(socket, [3, 3, 3], (x, y, z) => (y > socket[1] + 0.8 ? T.brassHi : trimOf(T, false, x, y, z)));
  const plume = T.plume ?? (() => T.trim2);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const ring = i % 2 ? 1 : 0.45;
    const lean = hash3(i, 4, 9, 131);
    const from = add(socket, [Math.cos(a) * 1.3 * ring, 2, Math.sin(a) * 1.3 * ring]);
    const dir = [Math.cos(a) * 0.16 * ring, 1, -0.75 - lean * 0.4 + Math.sin(a) * 0.12];
    strand(R, from, dir, {
      len: 30 + lean * 14, seg: 4, r: 1.7, r1: 0.9, droop: 0.24, wave: 0.35, seed: 300 + i,
      color: (x, y, z, u) => plume(u, hash3(fl(x * 1.4), fl(y * 0.5), fl(z * 1.4), 132 + (i % 4))),
    });
  }
}

/** The second medallion, on top of the croup where a rider behind sees it: its centre (cm) and its size beside the chest's. */
const CROUP = { z: -57, scale: 0.86 };

/**
 * The seats of a token warhorse's two medallions: a boss on the centre of the peytral that faces forward, and a
 * smaller one on top of the crupper that faces up. Each is a shallow drum with a raised, studded rim whose side
 * slopes out to the plate. The logo itself is finer than the sculpt's voxels, so it is a separate face laid on the
 * drum's floor (horseCrests.js crestGeometry): R.crestZ and R.croupY are the floors, which buildHorseModel reads.
 */
function medallion(R, T) {
  const k = R.k;
  // The chest boss: axes (across, up, out) are (x, y, z).
  const chest = Math.max(surf(R, [5, CREST.y, 40], [0, 0, 1])[2], surf(R, [-5, CREST.y, 40], [0, 0, 1])[2]);
  R.crestZ = boss(R, T, CREST.r, Math.ceil((chest + 1.2) * k), 10, (u, v, w) => [u, v + Math.round(CREST.y * k), w]) / k;
  // The croup boss: axes (across, along the back, up) are (x, z, y).
  const top = Math.max(surf(R, [4, 120, CROUP.z], [0, 1, 0])[1], surf(R, [-4, 120, CROUP.z], [0, 1, 0])[1]);
  R.croupY = boss(R, T, CREST.r * CROUP.scale, Math.ceil((top + 0.9) * k), 7, (u, v, w) => [u, w, v + Math.round(CROUP.z * k)]) / k;
}

/**
 * One boss. `r` is the logo's radius (cm), gFloor the grid layer of its floor along the facing axis, `deep` how far
 * (cm) the drum reaches back toward the plate, and `at(u, v, w)` turns the boss's own grid cell (across, up the
 * logo, out along the facing) into the rig's. Returns gFloor.
 */
function boss(R, T, r, gFloor, deep, at) {
  const k = R.k;
  const rim = r + 2.6;
  const flare = 0.5; // the boss widens toward the plate, so its side slopes instead of standing like a drum
  const reach = Math.ceil((rim + deep * flare) * k);
  R.own('body');
  for (let w = gFloor - Math.round(deep * k); w <= gFloor; w++)
    for (let v = -reach; v <= reach; v++)
      for (let u = -reach; u <= reach; u++) {
        const pu = (u + 0.5) / k;
        const pv = (v + 0.5) / k;
        const d = Math.hypot(pu, pv);
        const depth = (gFloor - w) / k;
        if (d > rim + depth * flare) continue;
        const [gx, gy, gz] = at(u, v, w);
        const x = (gx + 0.5) / k;
        const y = (gy + 0.5) / k;
        const z = (gz + 0.5) / k;
        const ring = d > r - 0.3;
        if (w === gFloor) {
          // The rim stands one voxel above the floor: bright, with a stud every thirty degrees.
          if (!ring) continue;
          const ang = ((Math.atan2(pv, pu) / (Math.PI / 6)) % 1 + 1) % 1;
          const stud = d > r + 0.5 && d < rim - 0.7 && Math.abs(ang - 0.5) < 0.2;
          R.setG(gx, gy, gz, stud ? T.brassHi : trimOf(T, true, x, y, z));
        } else if (!R.has(gx, gy, gz) || w === gFloor - 1) {
          const skirt = d > rim + (depth - 1.5) * flare && depth > 1.5;
          R.setG(gx, gy, gz, !ring ? T.steelDeep : skirt ? steelTone(T, 0.75 - depth * 0.05, x, y, z) : trimOf(T, false, x, y, z));
        }
      }
  return gFloor;
}

/* ------------------------------------------------------------------ */
/* Rig                                                                */
/* ------------------------------------------------------------------ */

const SPEC = [
  { id: 'body', parent: null, pivot: [0, 118, -8] },
  { id: 'neck', parent: 'body', pivot: [0, 136, 50] },
  { id: 'head', parent: 'neck', pivot: [0, 180, 99] },
  { id: 'earL', parent: 'head', pivot: [5.2, 188, 101] },
  { id: 'earR', parent: 'head', pivot: [-5.2, 188, 101] },
  { id: 'legFL', parent: 'body', pivot: [FORE.elbow[0], FORE.elbow[1], FORE.elbow[2]] },
  { id: 'lowFL', parent: 'legFL', pivot: [FORE.knee[0], FORE.knee[1], FORE.knee[2]] },
  { id: 'footFL', parent: 'lowFL', pivot: [FORE.fetlock[0], FORE.fetlock[1], FORE.fetlock[2]] },
  { id: 'legFR', parent: 'body', pivot: [-FORE.elbow[0], FORE.elbow[1], FORE.elbow[2]] },
  { id: 'lowFR', parent: 'legFR', pivot: [-FORE.knee[0], FORE.knee[1], FORE.knee[2]] },
  { id: 'footFR', parent: 'lowFR', pivot: [-FORE.fetlock[0], FORE.fetlock[1], FORE.fetlock[2]] },
  { id: 'legBL', parent: 'body', pivot: [HIND.hip[0], HIND.hip[1], HIND.hip[2]] },
  { id: 'lowBL', parent: 'legBL', pivot: [HIND.hock[0], HIND.hock[1], HIND.hock[2]] },
  { id: 'footBL', parent: 'lowBL', pivot: [HIND.fetlock[0], HIND.fetlock[1], HIND.fetlock[2]] },
  { id: 'legBR', parent: 'body', pivot: [-HIND.hip[0], HIND.hip[1], HIND.hip[2]] },
  { id: 'lowBR', parent: 'legBR', pivot: [-HIND.hock[0], HIND.hock[1], HIND.hock[2]] },
  { id: 'footBR', parent: 'lowBR', pivot: [-HIND.fetlock[0], HIND.fetlock[1], HIND.fetlock[2]] },
  { id: 'tail', parent: 'body', pivot: [0, 146, -90] },
  { id: 'tail2', parent: 'tail', pivot: [0, 130, -102] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 98, -108] },
];

const kinds = {};
let sharedMat = null;
let crestGlowMat = null;
/** Turns the logo's face (+z) up, its top (+y) forward and its right to the horse's right as seen from behind. */
const CROUP_TURN = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));

/** The horse's geometry, built once per kind and shared by every horse of that kind. */
export function horseKind(kind) {
  if (kind === 'battlebeetle') return kinds.battlebeetle ??= tuskBeetleKind(true);
  if (kind === 'battleraptor') return kinds.battleraptor ??= raptorKind(true);
  const look = lookOf(kind);
  if (!kinds[look.id]) {
    const rig = sculptHorse(look);
    const k = makeLeanKind(rig, SPEC, S, { innerDepth: 4, cullDepth: 8, inner: look.C.inner ?? (look.alpha ? 0x0a090b : 0x2a160c), keep: ['earL', 'earR'] });
    // A token warhorse's logo: a finer face laid on the medallion's floor, in the body's own space.
    const crest = look.crest && rig.crestZ != null ? crestGeometry(look.id, S) : null;
    if (crest) {
      const pivot = SPEC[0].pivot;
      k.crest = { ...crest, at: [-pivot[0] * S, (CREST.y - pivot[1]) * S, (rig.crestZ - pivot[2]) * S + crest.cell] };
      k.tris += crest.tris;
      if (rig.croupY != null) {
        k.crest.croup = { at: [-pivot[0] * S, (rig.croupY - pivot[1]) * S + crest.cell * CROUP.scale, (CROUP.z - pivot[2]) * S], scale: CROUP.scale };
        k.tris += crest.tris;
      }
    }
    kinds[look.id] = k;
  }
  return kinds[look.id];
}

/** True once a kind's geometry has been built (so it can be shown without a hitch). */
export const horseReady = (kind) => !!kinds[HORSE_KINDS.includes(kind) ? kind : lookOf(kind).id];

const REIN_SEGS = 5;
const reinGeo = new THREE.BoxGeometry(1, 1, 1);

/**
 * Builds a horse. Returns { root, parts, kind, scale, tris, seat, stirrups, reins } where root stands on y = 0 facing
 * +z with the saddle's seat over the origin. `seat` and `stirrups` are in root space before the root's scale.
 */
export function buildHorseModel(kind = 'horse', opts = {}) {
  const k = horseKind(kind);
  if (kind === 'battleraptor' || kind === 'battlebeetle') {
    const beetle = kind === 'battlebeetle';
    const m = beetle ? buildTuskBeetle(true) : buildSickleRaptor(true);
    m.animateMount = beetle ? animateBeetle : animateSickle;
    m.kind = kind;
    m.root.name = kind;
    m.scale = (beetle ? 1 : 1.19) * (opts.scale || 1);
    m.root.scale.setScalar(m.scale);
    m.seat = beetle ? new THREE.Vector3(0, 1.3, 0) : new THREE.Vector3(0, 1.31, 0.12);
    m.seatLocal = m.seat.clone().sub(m.parts.body.position);
    m.stirrups = [-1, 1].map(s => beetle ? new THREE.Vector3(s * 0.60, 0.65, 0.2) : new THREE.Vector3(s * 0.24, 0.78, 0.24));
    m.phase = 0;
    m.motion = { model: { parts: m.parts }, state: 'idle' };
    return Object.assign(m, makeReins(m.root, 0x502622, s => beetle ? new THREE.Vector3(s * 0.31, -0.1, 0.36) : new THREE.Vector3(s * 0.135, -0.03, 0.09)));
  }
  if (!sharedMat) sharedMat = toonMaterial({ vertexColors: true });
  const { root, groups: g } = instantiate(k, opts.material || sharedMat);
  const look = lookOf(kind);
  const scale = (look.alpha ? ALPHA_SCALE : 1) * (opts.scale || 1);
  root.name = `horse-${look.id}`;
  root.scale.setScalar(scale);
  if (k.crest) {
    if (!crestGlowMat) crestGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const kk of ['solid', 'glow']) {
      if (!k.crest[kk]) continue;
      for (const seat of [k.crest, k.crest.croup]) {
        if (!seat) continue;
        const mesh = new THREE.Mesh(k.crest[kk], kk === 'solid' ? opts.material || sharedMat : crestGlowMat);
        mesh.name = `${seat === k.crest ? 'crest' : 'croup'}-${kk}`;
        mesh.position.set(seat.at[0], seat.at[1], seat.at[2]);
        // The croup's logo lies face up, its top toward the head: upright to a rider (or a camera) behind.
        if (seat.scale) {
          mesh.quaternion.copy(CROUP_TURN);
          mesh.scale.setScalar(seat.scale);
        }
        mesh.userData.sharedGeo = true;
        mesh.castShadow = false;
        g.body.add(mesh);
      }
    }
  }
  const legs = [
    { up: g.legFL, low: g.lowFL, foot: g.footFL, front: true, side: 1 },
    { up: g.legFR, low: g.lowFR, foot: g.footFR, front: true, side: -1 },
    { up: g.legBL, low: g.lowBL, foot: g.footBL, front: false, side: 1 },
    { up: g.legBR, low: g.lowBR, foot: g.footBR, front: false, side: -1 },
  ];
  const parts = { body: g.body, neck: g.neck, head: g.head, earL: g.earL, earR: g.earR, tail: g.tail, tail2: g.tail2, tail3: g.tail3, legs };
  // Reins: two leather straps from the bit rings to the rider's hands (or over the withers), re-laid every frame.
  const { reinMat, reins } = makeReins(root, look.T.leather, (s) => {
    const hp0 = k.spec.find((p) => p.id === 'head').pivot;
    const bit = hp(53.5, -6.5, s * 7.4);
    return new THREE.Vector3((bit[0] - hp0[0]) * S, (bit[1] - hp0[1]) * S, (bit[2] - hp0[2]) * S);
  });
  const bodyPivot = k.spec[0].pivot;
  return {
    root,
    parts,
    kind: look.id,
    scale,
    tris: k.tris,
    reins,
    reinMat,
    seat: new THREE.Vector3(0, SEAT.y * S, SEAT.z * S),
    seatLocal: new THREE.Vector3(0, (SEAT.y - bodyPivot[1]) * S, (SEAT.z - bodyPivot[2]) * S),
    stirrups: [-1, 1].map((s) => new THREE.Vector3(s * STIRRUP.x * S, STIRRUP.y * S, STIRRUP.z * S)),
    rest: { bodyY: g.body.position.y, bodyZ: g.body.position.z },
    phase: 0,
    gait: { walk: 0, trot: 0, canter: 0, gallop: 0 },
  };
}

function makeReins(root, color, bit) {
  const reinMat = new THREE.MeshLambertMaterial({ color });
  const reins = [-1, 1].map((s) => {
    const segs = [];
    for (let i = 0; i < REIN_SEGS; i++) {
      const m = new THREE.Mesh(reinGeo, reinMat);
      m.castShadow = false;
      m.userData.sharedGeo = true;
      root.add(m);
      segs.push(m);
    }
    return { side: s, segs, bit: bit(s) };
  });
  return { reinMat, reins };
}

/** Frees what a horse owns outright (its rein material); geometry is shared and stays. */
export function disposeHorseModel(model) {
  model?.root?.parent?.remove(model.root);
  model?.reinMat?.dispose?.();
  model?.mat?.dispose?.();
}

/* ------------------------------------------------------------------ */
/* Gaits                                                              */
/* ------------------------------------------------------------------ */

/**
 * Footfall offsets in a stride (front left, front right, hind left, hind right), the share of the stride each hoof
 * is on the ground, how far the legs reach and how high they fold.
 */
const GAITS = {
  walk: { off: [0.25, 0.75, 0, 0.5], duty: 0.64, reach: 0.27, foldF: 0.85, foldB: 0.55, bob: 0.012, pitch: 0.012, nod: 0.07 },
  trot: { off: [0, 0.5, 0.5, 0], duty: 0.44, reach: 0.36, foldF: 1.25, foldB: 0.8, bob: 0.03, pitch: 0.01, nod: 0.025 },
  canter: { off: [0.62, 0.3, 0.3, 0], duty: 0.38, reach: 0.48, foldF: 1.45, foldB: 0.9, bob: 0.045, pitch: 0.07, nod: 0.1 },
  gallop: { off: [0.62, 0.5, 0.12, 0], duty: 0.29, reach: 0.6, foldF: 1.65, foldB: 1.0, bob: 0.05, pitch: 0.085, nod: 0.12 },
};

/** Strides a second at a pace (m/s): stride length grows with speed, so the beat quickens slowly. */
export function horseStrideRate(speed) {
  const v = Math.max(0, speed);
  if (v < 0.05) return 0;
  return 0.55 + Math.min(v, 2) * 0.22 + Math.max(0, Math.min(v, 6) - 2) * 0.13 + Math.max(0, v - 6) * 0.075;
}

/** The blend of gaits at a pace, each weight 0..1 summing to 1 (all 0 at a standstill). */
export function gaitWeights(speed) {
  const v = Math.max(0, speed);
  const w = { walk: 0, trot: 0, canter: 0, gallop: 0 };
  if (v < 0.15) return w;
  const band = (a, b) => clamp((v - a) / (b - a), 0, 1);
  const t1 = band(2.2, 3.2);
  const t2 = band(5, 6.2);
  const t3 = band(10, 12);
  w.walk = 1 - t1;
  w.trot = t1 * (1 - t2);
  w.canter = t2 * (1 - t3);
  w.gallop = t3;
  return w;
}

/**
 * How many hooves came down as the stride ran on from phase `from` to phase `to` (a frame apart), in the gait the
 * horse is mostly in: the beat for hoof sounds and the dust a running horse throws.
 */
export function hoofFalls(model, from, to) {
  if (model.animateMount) return Number(to < from || (from < 0.5 && to >= 0.5));
  const gw = model.gait;
  let gait = null;
  let most = 0.25;
  for (const name of Object.keys(GAITS)) {
    if (gw[name] > most) {
      most = gw[name];
      gait = name;
    }
  }
  if (!gait) return 0;
  const span = (((to - from) % 1) + 1) % 1;
  if (span <= 0 || span > 0.5) return 0;
  let n = 0;
  for (const off of GAITS[gait].off) {
    // A hoof lands as its stance begins: where the stride's phase plus the hoof's offset comes round to 0.
    const into = (((1 - off - from) % 1) + 1) % 1;
    if (into > 0 && into <= span) n++;
  }
  return n;
}

const ease = (t) => t * t * (3 - 2 * t);

/** One leg's angles at phase u of its own cycle for a gait: { up, low, foot } (radians, +x turns the hoof back). */
function legPose(u, g, front) {
  const D = g.duty;
  if (u < D) {
    // Stance: the hoof is planted and the body passes over it.
    const s = u / D;
    const up = -g.reach * (1 - 2 * s);
    const sink = Math.sin(s * Math.PI) * (front ? 0.18 : 0.22);
    return { up, low: front ? 0 : sink * 0.4, foot: -sink, planted: 1 };
  }
  // Swing: folded up and carried forward.
  const s = (u - D) / (1 - D);
  const up = g.reach * (1 - 2 * ease(s));
  const fold = Math.pow(Math.sin(s * Math.PI), 0.85);
  return front ? { up, low: fold * g.foldF, foot: fold * g.foldF * 0.55, planted: 0 } : { up, low: -fold * g.foldB, foot: fold * g.foldB * 1.05, planted: 0 };
}

/**
 * Poses a horse at time t. speed is the pace in metres a second (the rider's own speed); dt moves its stride on.
 * opts: { turn (rad/s), graze 0..1 (head to the ground), still (no idle fidgets) }.
 * Returns the seat for the rider: { y, z, pitch, roll } in root space before the root's scale.
 */
export function animateHorse(model, t, dt, speed, opts = {}) {
  if (model.animateMount) {
    const body = model.parts.body;
    const { rootY } = model.animateMount(model.motion, dt, { t, spd: speed, mounted: true });
    body.position.y = model.seat.y - model.seatLocal.y + rootY;
    model.phase = (model.motion.step / (2 * Math.PI)) % 1;
    const seat = (model.seatOut ??= new THREE.Vector3());
    seat.copy(model.seatLocal).applyQuaternion(body.quaternion).add(body.position);
    seat.pitch = body.rotation.x;
    seat.roll = body.rotation.z;
    return seat;
  }
  const p = model.parts;
  const rest = model.rest;
  const v = Math.max(0, speed);
  const w = gaitWeights(v);
  // Blend weights eased over time so a change of gait is a transition, not a cut.
  const gw = model.gait;
  const kk = Math.min(1, dt * 6);
  let sum = 0;
  for (const name of Object.keys(gw)) {
    gw[name] += (w[name] - gw[name]) * kk;
    sum += gw[name];
  }
  const move = clamp(sum, 0, 1);
  const still = 1 - move;
  model.phase = (model.phase + horseStrideRate(v) * dt) % 1;
  const ph = model.phase;

  // Legs: each gait's pose, blended by weight; at rest the legs stand square with an idle shift of weight.
  const shift = Math.sin(t * 0.31 + model.scale * 3) * 0.035 * still;
  const stamp = opts.still ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.23 + 1.3)), 40) * still;
  for (let i = 0; i < 4; i++) {
    const leg = p.legs[i];
    let up = 0;
    let low = 0;
    let foot = 0;
    for (const name of Object.keys(GAITS)) {
      const wt = gw[name];
      if (wt < 0.001) continue;
      const g = GAITS[name];
      const lp = legPose((ph + g.off[i]) % 1, g, leg.front);
      up += lp.up * wt;
      low += lp.low * wt;
      foot += lp.foot * wt;
    }
    if (still > 0.001) {
      // Standing: weight rocks from side to side; now and then a forefoot is lifted and set down (a stamp).
      const rock = leg.front ? shift * leg.side : -shift * leg.side * 0.6;
      up += rock * still;
      if (leg.front && leg.side > 0) {
        up += -stamp * 0.25;
        low += stamp * 1.1;
        foot += stamp * 0.6;
      }
      // A resting hind leg: cocked at the hock, the toe tipped.
      if (!leg.front && leg.side < 0) {
        const cock = clamp(Math.sin(t * 0.07 + 2) * 2, 0, 1) * still * (opts.still ? 0 : 1);
        low += -cock * 0.35;
        foot += cock * 0.55;
        up += cock * 0.06;
      }
    }
    leg.up.rotation.x = up;
    leg.low.rotation.x = low;
    // Keep a planted hoof flat on the ground whatever the leg above it is doing.
    leg.foot.rotation.x = foot - (up + low) * (1 - Math.min(1, Math.abs(low) * 1.2));
  }

  // Body: the beat of the gait lifts and rocks it; at rest it breathes.
  let bob = 0;
  let pitch = 0;
  let nod = 0;
  for (const name of Object.keys(GAITS)) {
    const wt = gw[name];
    if (wt < 0.001) continue;
    const g = GAITS[name];
    const twoBeat = name === 'walk' || name === 'trot';
    const wave = twoBeat ? Math.abs(Math.sin(ph * Math.PI * 2)) : 0.5 + 0.5 * Math.sin(ph * Math.PI * 2 - 0.6);
    bob += (wave - 0.5) * g.bob * wt;
    pitch += Math.sin(ph * Math.PI * 2 + (twoBeat ? 0 : 0.4)) * g.pitch * wt;
    nod += Math.sin(ph * Math.PI * 2 * (twoBeat ? 2 : 1) + 1.2) * g.nod * wt;
  }
  const breath = Math.sin(t * 1.6 + model.scale) * still;
  p.body.position.y = rest.bodyY + bob + breath * 0.004;
  p.body.position.z = rest.bodyZ;
  p.body.rotation.x = pitch;
  const lean = clamp((opts.turn || 0) * -0.035 * clamp(v / 6, 0, 1), -0.12, 0.12);
  p.body.rotation.z = lean + shift * 0.4;
  p.body.scale.set(1 + breath * 0.008, 1, 1);

  // Neck and head: carried higher at a walk, stretched forward at a gallop; at rest it looks about or grazes.
  const graze = clamp(opts.graze || 0, 0, 1);
  const look = opts.still ? 0 : (Math.sin(t * 0.21 + 1) * 0.6 + Math.sin(t * 0.53) * 0.4) * still;
  const reach = gw.gallop * 0.22 + gw.canter * 0.1 - gw.walk * 0.02;
  p.neck.rotation.x = reach + nod * 0.6 - pitch * 0.5 + graze * 1.05 + breath * 0.01;
  p.neck.rotation.y = look * 0.22 * (1 - graze) + (opts.turn || 0) * 0.05 * move;
  p.head.rotation.x = -reach * 0.6 + nod * 0.4 + graze * 0.35 + Math.sin(t * 0.4) * 0.03 * still;
  p.head.rotation.y = look * 0.25 * (1 - graze);
  p.head.rotation.z = look * 0.05;
  // Ears: pricked forward on the move, flicking about at rest.
  const flick = (o) => Math.pow(Math.max(0, Math.sin(t * 0.9 + o)), 30);
  p.earL.rotation.x = -0.1 * move + flick(0.4) * 0.5 - (opts.flat || 0) * 0.8;
  p.earR.rotation.x = -0.1 * move + flick(2.3) * 0.5 - (opts.flat || 0) * 0.8;
  p.earL.rotation.z = -flick(0.4) * 0.4 + still * 0.1 * Math.sin(t * 0.3);
  p.earR.rotation.z = flick(2.3) * 0.4 - still * 0.1 * Math.sin(t * 0.37);

  // Tail: lifted and streaming at speed, swishing at flies when standing.
  const swish = Math.sin(t * 2.4) * Math.pow(Math.max(0, Math.sin(t * 0.27)), 6) * still;
  const lift = gw.gallop * 0.55 + gw.canter * 0.35 + gw.trot * 0.2 + gw.walk * 0.05;
  p.tail.rotation.x = lift + Math.sin(ph * Math.PI * 4) * 0.04 * move;
  p.tail.rotation.y = swish * 0.5 + Math.sin(t * 1.3) * 0.03 * move;
  p.tail2.rotation.x = lift * 0.55 + Math.sin(ph * Math.PI * 4 - 0.8) * 0.08 * move;
  p.tail2.rotation.y = swish * 0.45;
  p.tail3.rotation.x = lift * 0.5 + Math.sin(ph * Math.PI * 4 - 1.6) * 0.1 * move;
  p.tail3.rotation.y = swish * 0.35 + Math.sin(t * 1.9) * 0.05 * move;

  // The seat, where the body's motion has put it.
  const sl = model.seatLocal;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sy = sl.y * cp - sl.z * sp;
  const sz = sl.y * sp + sl.z * cp;
  const out = model.seatOut || (model.seatOut = { y: 0, z: 0, pitch: 0, roll: 0 });
  out.y = p.body.position.y + sy;
  out.z = p.body.position.z + sz;
  out.pitch = pitch;
  out.roll = p.body.rotation.z;
  return out;
}

const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
const V4 = new THREE.Vector3();
const V5 = new THREE.Vector3();
const ZAXIS = new THREE.Vector3(0, 0, 1);

/**
 * Lays the reins from the bit rings to the rider's hands (world positions, [left, right]: the horse's left is +x);
 * a rein with no hand on it drapes over the withers to the pommel. Call after the horse and the rider are posed.
 */
export function layReins(model, hands = null) {
  const root = model.root;
  root.updateMatrixWorld(true);
  for (const rein of model.reins) {
    const a = model.parts.head.localToWorld(V1.copy(rein.bit));
    root.worldToLocal(a);
    // A rein with no hand on it drapes over the withers to the pommel.
    const hand = hands?.[rein.side > 0 ? 0 : 1];
    const b = root.worldToLocal(hand ? V2.copy(hand) : model.parts.body.localToWorld(model.kind === 'battlebeetle' ? V2.set(rein.side * 0.14, 0.81, 0.30) : model.kind === 'battleraptor' ? V2.set(rein.side * 0.08, 0.35, 0.30) : V2.set(rein.side * 0.05, (SEAT.y + 9 - 118) * S, (20 + 8) * S)));
    const span = a.distanceTo(b);
    const sag = Math.max(0.02, 0.62 - span) * 0.35 + 0.03;
    const prev = V5.copy(a);
    for (let i = 1; i <= REIN_SEGS; i++) {
      const u = i / REIN_SEGS;
      const q = V3.copy(a).lerp(b, u);
      q.y -= Math.sin(u * Math.PI) * sag;
      const seg = rein.segs[i - 1];
      const len = prev.distanceTo(q);
      seg.position.copy(prev).lerp(q, 0.5);
      seg.scale.set(0.014 / model.scale, 0.006 / model.scale, len + 0.004);
      // Aimed in the root's own space from this frame's points (lookAt would read last frame's matrices).
      if (len > 1e-6) seg.quaternion.setFromUnitVectors(ZAXIS, V4.copy(q).sub(prev).divideScalar(len));
      prev.copy(q);
    }
  }
}

