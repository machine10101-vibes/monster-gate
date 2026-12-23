/**
 * The weapons of the two throne instances (src/data/throneHalls.js). The lords and their marshals carry the same
 * models the hunters win from them, so what drops is what was swung.
 *
 *   Dawnbreaker       the Holy Juggernaut's maul: a block of white marble cut like a cathedral, a rose window of blue
 *                     glass in either side, a gold sun on each striking face and battlements along the top
 *   Daystar           Ser Aurelion's staff: a sun of gold rays round a burning star (the Lightbearers carry it too)
 *   Duskreaver        the Shadow King's greatsword: black glass split down its length by a rift of violet light
 *   Malgrath's Fang   the Hell Marshal's dagger, cut from a demon's horn
 *   the Dawn Glaive and the Hellbrand arm the throneguards of Dawnspire and the Hellcasters
 *
 * Conventions match the knights' own weapons (src/entities/knightWeapons.js): the grip at the origin, the weapon
 * along +z, a blade flat in the x-z plane, a maul's striking bar along x. They are carved at half the usual voxel.
 */
import { hash3, shade } from '../engine/voxel.js';
import { DEMON, HOLY } from '../data/knights.js';
import { SHADE } from '../data/throneLords.js';
import { J, pick } from './knightKit.js';
import { ball, blockSpike, dense, rod } from './knightWeapons.js';
import { vnoise } from './monsterKit.js';

/** The usual weapon voxel is 0.015; these are carved at half that. */
const FINE = 0.0075;
const TAU = Math.PI * 2;

/** The blue of Dawnspire's banners and glass. */
export const AZURE = { cloth: [0x2f62be, 0x2a58ae, 0x3a6ec8, 0x244c9a, 0x4478d2], glass: 0x4f9cff, glassHi: 0xbfe2ff, glassLo: 0x1c4ab0 };
/** The dried-blood red of Hellspire's. */
export const GORE = { cloth: [0x6a1410, 0x5a0f0d, 0x7c1c16, 0x480b0a, 0x8a241a], edge: 0x2a0806 };

const gold = (x, y, z, s = 0) => (((x + y + z) & 3) === 0 ? J(HOLY.goldHi, x, y, z, 60 + s, 0.03) : J(HOLY.gold, x, y, z, 61 + s, 0.04));
const goldLo = (x, y, z, s = 0) => J(HOLY.goldLo, x, y, z, 62 + s, 0.05);
const marble = (x, y, z, tone = 1) => {
  const vein = Math.abs(vnoise(x * 0.06, y * 0.06, z * 0.09, 640) - 0.5) < 0.018;
  return shade(J(vein ? HOLY.plateLo : pick(HOLY.plate, x >> 2, y >> 2, z >> 2, 641), x, y, z, 642, 0.035), tone);
};
const azure = (x, y, z, s = 0) => J(pick(AZURE.cloth, x >> 1, y >> 1, z >> 1, 650 + s), x, y, z, 651 + s, 0.05);
const ring4 = (c, z0, z1, r, s = 0) => rod(c, z0, z1, r, (x, y, z) => (z === z0 || z === z1 ? goldLo(x, y, z, s) : gold(x, y, z, s)));
/** A grip bound on the slant in two colours of leather, with a wire between the turns. */
const boundGrip = (c, z0, z1, r, a, b, wire, s = 0) =>
  rod(c, z0, z1, r, (x, y, z) => {
    const ph = z * 0.24 + (Math.atan2(y + 0.5, x + 0.5) / TAU) * 2;
    const f = ph - Math.floor(ph);
    return J(f < 0.14 ? wire : f < 0.56 ? a : b, x, y, z, 660 + s, 0.05);
  });

/** Marks a weapon whose light is its own colour: drawn past the screen's tone curve (src/entities/humanoid.js). */
const hot = (r) => {
  r.M.hot = true;
  return r;
};

/* ------------------------------------------------------------------ Dawnspire */

export function dawnbreakerVoxels() {
  const c = dense(-62, 61, -34, 33, -64, 226);
  boundGrip(c, -46, 126, 5.6, 0xe9e4d6, 0xcfc7b4, HOLY.gold);
  for (const [z0, z1] of [[-50, -45], [18, 22], [76, 81], [122, 134]]) ring4(c, z0, z1, 7.4, z0 & 7);
  rod(c, 50, 58, 6.6, (x, y, z) => azure(x, y, z));
  rod(c, 104, 112, 6.6, (x, y, z) => azure(x, y, z, 1));
  // The pommel: a small gold sun round a bead of blue glass.
  ball(c, 0, 0, -56, 7.4, (x, y, z, d) => (d > 0.7 ? gold(x, y, z, 2) : goldLo(x, y, z)));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    blockSpike(c, Math.cos(a) * 5, 0, -56 + Math.sin(a) * 5, Math.cos(a), 0, Math.sin(a), k % 2 ? 5 : 7, 1.8, (x, y, z) => gold(x, y, z, 3));
  }
  for (const y of [-7, 6]) for (let z = -59; z <= -54; z++) for (let x = -3; x <= 2; x++) if (Math.hypot(x + 0.5, z + 56.5) < 3) c.set(x, y, z, Math.hypot(x + 0.5, z + 56.5) < 1.6 ? HOLY.glowCore : HOLY.glowHi, true);
  // Four gold brackets flare from the haft to carry the head.
  for (let k = 0; k < 16; k++) rod(c, 134 + k, 134 + k, 7.4 + (k / 15) ** 1.6 * 12, (x, y, z) => (Math.abs(x + 0.5) < 3 || Math.abs(y + 0.5) < 3 || k > 13 ? gold(x, y, z, 4) : k < 2 ? goldLo(x, y, z, 4) : null));

  const ZC = 178;
  const HX = 50, HY = 23, HZ = 27;
  const solid = (x, y, z) => {
    const ax = Math.abs(x + 0.5), ay = Math.abs(y + 0.5), az = Math.abs(z + 0.5 - ZC);
    // Buttresses: two gold bands stand proud, and the block steps in to its striking faces.
    const but = ax >= 26 && ax < 33;
    const lap = ax >= 45;
    const hy = but ? HY + 3 : lap ? HY + 2 : HY;
    const hz = but ? HZ + 3 : lap ? HZ + 2 : HZ;
    if (ax > HX || ay > hy || az > hz) return 0;
    if (ay > hy - 3 && az > hz - 3) return 0;
    return but ? 2 : lap ? 3 : 1;
  };
  for (let z = ZC - 31; z < ZC + 31; z++)
    for (let y = -27; y < 27; y++)
      for (let x = -HX - 1; x < HX + 1; x++) {
        const k = solid(x, y, z);
        if (!k) continue;
        const ax = Math.abs(x + 0.5);
        const dz = z + 0.5 - ZC;
        const seam = ((dz + 60) | 0) % 9 === 0 || (((x + 60) | 0) + (((dz + 60) / 9) | 0) * 5) % 13 === 0;
        c.set(x, y, z, k === 2 ? (ax < 27 || ax > 32 ? goldLo(x, y, z, 5) : gold(x, y, z, 5)) : k === 3 ? (ax < 46 ? goldLo(x, y, z, 6) : Math.abs(y + 0.5) < HY - 2 && Math.abs(dz) < HZ - 2 ? azure(x, y, z, 5) : gold(x, y, z, 6)) : marble(x, y, z, seam ? 0.78 : 1));
      }
  // A rose window in each broad side: gold tracery, petals of blue glass and a white heart.
  for (const s of [-1, 1])
    for (let z = ZC - 24; z < ZC + 24; z++)
      for (let x = -24; x < 24; x++) {
        const dx = x + 0.5, dz = z + 0.5 - ZC;
        const r = Math.hypot(dx, dz);
        if (r > 22.5) continue;
        const y = s > 0 ? HY - 1 : -HY;
        const a = (Math.atan2(dz, dx) / TAU + 1) % 1;
        const petal = Math.abs(((a * 8) % 1) - 0.5) * 2;
        if (r > 19.5) { c.set(x, y + s, z, gold(x, y, z, 7)); if (r > 20.6) c.set(x, y + s * 2, z, gold(x, y, z, 8)); continue; }
        if (r < 4) { c.set(x, y, z, r < 2.4 ? 0xffffff : HOLY.glowCore, true); continue; }
        if (r < 5.6 || petal > 0.86 || Math.abs(r - 12.4) < 0.9) { c.set(x, y + s, z, goldLo(x, y, z, 7)); continue; }
        c.set(x, y, z, r > 12.4 ? (petal < 0.3 ? AZURE.glassHi : AZURE.glass) : petal < 0.34 ? HOLY.glowCore : HOLY.glowHi, true);
      }
  // Lancets of blue glass either side of the window, and on the head's top and underside a run of gold.
  for (const s of [-1, 1])
    for (const sx of [-1, 1])
      for (let z = ZC - 15; z < ZC + 17; z++)
        for (let x = 35; x < 43; x++) {
          const u = Math.abs(x + 0.5 - 39);
          const top = ZC + 11 + Math.sqrt(Math.max(0, 16 - u * u)) * 1.2;
          if (z > top) continue;
          const y = s > 0 ? HY - 1 : -HY;
          const X = sx > 0 ? x : -x - 1;
          const rim = u > 2.8 || z < ZC - 13 || z > top - 2;
          c.set(X, y + (rim ? s : 0), z, rim ? gold(X, y, z, 9) : u < 1 ? AZURE.glassHi : AZURE.glass, !rim);
        }
  // The striking faces: a gold sun with sixteen rays, its heart alight.
  for (const s of [-1, 1])
    for (let z = ZC - 26; z < ZC + 26; z++)
      for (let y = -23; y < 23; y++) {
        const dy = y + 0.5, dz = z + 0.5 - ZC;
        const r = Math.hypot(dy, dz);
        const a = (Math.atan2(dz, dy) / TAU + 1) % 1;
        const ray = Math.abs(((a * 16) % 1) - 0.5) * 2;
        const long = Math.floor(a * 16) % 2 ? 17 : 21;
        if (r > long) continue;
        const X = s > 0 ? HX - 1 : -HX;
        if (r < 6) c.set(X + s * 2, y, z, r < 3.4 ? HOLY.glowCore : 0xffe9a0, true);
        if (r < 9 || ray < 1 - (r - 9) / (long - 9)) for (let k = 1; k <= (r < 9 ? (r < 6 ? 1 : 3) : 2); k++) c.set(X + s * k, y, z, r > 7.6 && r < 9 ? goldLo(X, y, z, 9) : gold(X, y, z, 10));
      }
  // Battlements along the crown, and a gold spire with a lit cross between them.
  for (let x = -44; x < 44; x++)
    for (let y = -16; y < 16; y++) {
      const edge = Math.abs(y + 0.5) > 11 || Math.abs(x + 0.5) > 39;
      if (!edge) continue;
      const merlon = (((Math.abs(x + 0.5) > 39 ? y + 16 : x + 48) / 8) | 0) % 2 === 0;
      for (let k = 0; k < (merlon ? 9 : 4); k++) if (!solid(x, y, ZC + HZ + k)) c.set(x, y, ZC + HZ + k, merlon && k > 6 ? gold(x, y, ZC + k, 11) : marble(x, y, ZC + k, k < 1 ? 0.8 : 1.02));
    }
  for (let k = 0; k < 20; k++) {
    const r = 6.6 * (1 - k / 20) + 0.7;
    for (let y = -7; y < 7; y++) for (let x = -7; x < 7; x++) if (Math.max(Math.abs(x + 0.5), Math.abs(y + 0.5)) < r) c.set(x, y, ZC + HZ + k, k % 6 === 0 ? goldLo(x, y, k, 12) : gold(x, y, k, 12));
  }
  return { ...c.done(), size: FINE };
}

/** `small` is the Lightbearers' own: the same staff without the ribbons. */
export function daystarVoxels(small = false) {
  const c = dense(-50, 49, -14, 13, -46, 252);
  boundGrip(c, -14, 62, 4.6, AZURE.cloth[0], AZURE.cloth[3], HOLY.gold, 1);
  rod(c, 62, 160, (4), (x, y, z) => (z % 14 === 0 ? goldLo(x, y, z, 13) : marble(x, y, z)));
  rod(c, -40, -14, 4, (x, y, z) => marble(x, y, z, 0.96));
  for (const [z0, z1] of [[-16, -12], [22, 25], [60, 66], [108, 112], [150, 160]]) ring4(c, z0, z1, 5.8, (z0 >> 2) & 7);
  blockSpike(c, 0, 0, -38, 0, 0, -1, 8, 3.4, (x, y, z) => gold(x, y, z, 14));
  // A lily of gold opens under the sun.
  for (const s of [-1, 1])
    for (let k = 0; k <= 26; k++) {
      const t = k / 26;
      const X = s * (3 + Math.sin(t * Math.PI * 0.75) * 15);
      for (let q = -2; q < 2; q++) for (let y = -2; y < 2; y++) c.set(X + q, y, 158 + k, k > 22 ? HOLY.goldHi : gold(k, y, q, 15));
    }
  const Z = 206;
  const R = 25;
  for (let z = Z - 46; z < Z + 46; z++)
    for (let x = -46; x < 46; x++) {
      const dx = x + 0.5, dz = z + 0.5 - Z;
      const r = Math.hypot(dx, dz);
      const a = (Math.atan2(dx, dz) / TAU + 1) % 1;
      const cell = a * 16;
      const k16 = Math.round(cell) % 16;
      const off = Math.abs(cell - Math.round(cell)) * 2;
      // Sixteen rays: eight long and straight, eight short between them, none where the shaft comes up.
      const long = k16 % 4 === 0 ? 45 : k16 % 2 === 0 ? 39 : 32;
      if (r > R - 1 && r < long && off < 0.62 * (1 - (r - R) / (long - R)) + 0.06 && k16 !== 8) {
        for (let y = -2; y < 2; y++) c.set(x, y, z, r > long - 4 ? HOLY.goldHi : off < 0.12 ? goldLo(x, y, z, 16) : gold(x, y, z, 16));
        continue;
      }
      // The ring itself: gold inside and out, a channel of blue enamel round it.
      const q = Math.abs(r - R);
      if (q < 4.6) {
        const h = q > 3.2 ? 5 : q > 2 ? 4 : 3;
        for (let y = -h; y < h; y++) c.set(x, y, z, q < 2 ? azure(x, y, z, 2) : gold(x, y, z, 17));
        if (q < 0.9 && Math.abs(((a * 24) % 1) - 0.5) < 0.16) for (const y of [-h, h - 1]) c.set(x, y, z, HOLY.glowHi, true);
        continue;
      }
      // Four thin spokes hold the star.
      if (r < R - 3 && r > 8 && (Math.abs(dx) < 1.4 || Math.abs(dz) < 1.4)) for (let y = -1; y < 1; y++) c.set(x, y, z, goldLo(x, y, z, 18));
    }
  // The star: eight points of light round a white heart.
  for (let z = Z - 20; z < Z + 20; z++)
    for (let y = -10; y < 10; y++)
      for (let x = -20; x < 20; x++) {
        const dx = Math.abs(x + 0.5), dy = Math.abs(y + 0.5), dz = Math.abs(z + 0.5 - Z);
        const r = Math.hypot(dx, dy, dz);
        const axis = Math.min(dx, dz) + dy * 0.9;
        const diag = Math.abs(dx - dz) * 0.7 + dy * 0.9;
        const reach = Math.max(dx, dz);
        const on = r < 7.4 || (reach < 19 && axis < 5.2 * (1 - reach / 19)) || (r < 15 && diag < 3.4 * (1 - r / 15));
        if (on) c.set(x, y, z, r < 5 ? 0xffffff : r < 9.5 ? HOLY.glowCore : 0xffe9a0, true);
      }
  if (!small) {
    // Two blue ribbons with gold ends, blown to one side.
    for (const s of [-1, 1])
      for (let k = 0; k < 46; k++) {
        const x = s * (7 + Math.sin(k * 0.12 + s) * 3 + k * 0.12);
        const y = Math.round(Math.sin(k * 0.19) * 3);
        for (let q = 0; q < 6; q++) for (let h = 0; h < 2; h++) c.set(x + q * s, y + h, 152 - k, k > 41 ? gold(q, h, k, 19) : q === 0 || q === 5 ? goldLo(q, h, k, 19) : azure(q, k, h, 3));
      }
  }
  return { ...c.done(), size: FINE };
}

/** The throneguards' glaive: a broad white blade with a gold back, a sun cut through it, and a spear's point above. */
export function dawnGlaiveVoxels() {
  const c = dense(-40, 58, -12, 11, -66, 250);
  boundGrip(c, -46, 134, 4.8, AZURE.cloth[1], AZURE.cloth[3], HOLY.goldLo, 2);
  for (const [z0, z1] of [[-50, -45], [36, 40], [86, 90], [130, 142]]) ring4(c, z0, z1, 6.4, (z0 >> 1) & 7);
  blockSpike(c, 0, 0, -50, 0, 0, -1, 14, 4, (x, y, z) => gold(x, y, z, 20));
  // The blade: a crescent on the +x side, waisted at the haft.
  const ZC = 176;
  for (let z = 134; z < 222; z++) {
    const t = (z - ZC) / 42;
    const out = 46 * Math.sqrt(Math.max(0, 1 - t * t * 0.86)) + (t > 0 ? 6 * t : 0);
    const inn = -7 + Math.max(0, Math.abs(t) - 0.5) * 34;
    if (Math.abs(t) > 1.04) continue;
    for (let x = Math.floor(inn); x < out; x++) {
      const ed = out - x;
      const h = ed < 3 ? 1 : ed < 7 ? 2 : ed < 14 ? 3 : 5;
      const hole = Math.hypot(x - 17, z - ZC) < 8.5;
      if (hole) continue;
      const rim = Math.hypot(x - 17, z - ZC) < 11;
      for (let y = -h; y < h; y++) c.set(x, y, z, ed < 2 ? 0xf6f8fc : ed < 5 ? HOLY.plate[0] : rim || x < inn + 2.5 || (ed > 14 && ed < 16) ? gold(x, y, z, 21) : marble(x, y, z, ed < 10 ? 1.04 : 0.94));
    }
  }
  for (let z = ZC - 5; z < ZC + 5; z++) for (let x = 12; x < 22; x++) if (Math.abs(x + 0.5 - 17) + Math.abs(z + 0.5 - ZC) < 5.4) for (let y = -2; y < 2; y++) c.set(x, y, z, Math.abs(x + 0.5 - 17) + Math.abs(z + 0.5 - ZC) < 3 ? HOLY.glowCore : HOLY.glowHi, true);
  for (let k = 9; k > 5; k--) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = -1; y < 1; y++) for (let q = -1; q < 1; q++) c.set(17 + a * k + (a ? 0 : q), y, ZC + b * k + (b ? 0 : q), goldLo(k, y, q, 22));
  // The back: a hooked fluke of gold.
  for (let k = 0; k <= 30; k++) {
    const t = k / 30;
    const r = 6 * (1 - t) + 0.8;
    for (let z = -r; z < r; z++) for (let y = -Math.max(1, r * 0.5); y < Math.max(1, r * 0.5); y++) c.set(-5 - t * 26, y, ZC + 2 - t * t * 16 + z, t > 0.8 ? HOLY.goldHi : gold(k, y | 0, z | 0, 23));
  }
  // The spear's point.
  for (let z = 140; z < 246; z++) {
    const t = (z - 196) / 50;
    const w = z < 196 ? 6 : 8.5 * (1 - t) ** 0.8 + 0.5;
    for (let x = -Math.ceil(w); x < w; x++) for (let y = -Math.ceil(w * 0.55); y < w * 0.55; y++) if (Math.abs(x + 0.5) / w + Math.abs(y + 0.5) / (w * 0.6) < 1.15) c.set(x, y, z, z < 196 ? gold(x, y, z, 24) : Math.abs(x + 0.5) > w - 1.6 ? 0xf6f8fc : marble(x, y, z));
  }
  return { ...c.done(), size: FINE };
}

/* ------------------------------------------------------------------ Hellspire */

const glassC = [0x15121c, 0x1c1826, 0x120f18, 0x242032, 0x0d0b12];
/** Black glass with a violet sheen: broad flakes, a pale line on an edge. */
const nightGlass = (x, y, z, s = 0) => {
  const f = hash3((x + y) >> 2, z >> 3, y >> 1, 700 + s);
  return J(f > 0.88 ? 0x4a3a6a : f > 0.7 ? 0x2e2642 : pick(glassC, x >> 2, y >> 1, z >> 2, 701 + s), x, y, z, 702 + s, 0.05);
};
const violet = (d) => (d < 0.34 ? 0xffffff : d < 0.6 ? SHADE.violetHi : d < 0.86 ? SHADE.violet : 0x6a2ad8);

export function nightfallVoxels() {
  const c = dense(-52, 51, -14, 13, -62, 262);
  boundGrip(c, -37, 50, 4.6, 0x2a2234, 0x1a1520, 0x6a5a8a, 3);
  for (const [z0, z1] of [[-41, -37], [14, 17], [48, 54]]) rod(c, z0, z1, 6, (x, y, z) => J(z === z0 || z === z1 ? 0x6a6478 : 0x3a3546, x, y, z, 710, 0.06));
  // The pommel: a violet stone in four black claws.
  ball(c, 0, 0, -49, 6, (x, y, z, d) => violet(d), true);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.78;
    blockSpike(c, Math.cos(a) * 5.4, Math.sin(a) * 5.4, -41, Math.cos(a) * 0.15, Math.sin(a) * 0.15, -1, 16, 2.2, (x, y, z, t) => (t > 0.7 ? 0x8a80a4 : nightGlass(x, y, z)));
  }
  // The guard: a crown laid on its side, five black spikes to a hand, sweeping up round the root of the blade.
  for (const s of [-1, 1]) {
    for (let k = 0; k <= 44; k++) {
      const t = k / 44;
      const X = s * (3 + t * 40);
      const Zm = 58 + Math.sin(t * Math.PI * 0.9) * -6 + t * t * 26;
      const r = 6.4 * (1 - t * 0.62);
      for (let z = -r; z < r; z++) for (let y = -r * 0.72; y < r * 0.72; y++) if (Math.hypot(z, y / 0.72) < r) c.set(X, y, Zm + z, Math.abs(y) > r * 0.5 ? 0x5a5270 : nightGlass(Math.round(X), y | 0, (Zm + z) | 0, 1));
    }
    blockSpike(c, s * 42, 0, 80, s * 0.35, 0, 1, 22, 3.2, (x, y, z, t) => (t > 0.7 ? 0xa89cc8 : nightGlass(x, y, z, 2)));
    blockSpike(c, s * 28, 0, 66, s * 0.3, 0, 1, 16, 2.8, (x, y, z, t) => (t > 0.7 ? 0x8a80a4 : nightGlass(x, y, z, 2)));
    blockSpike(c, s * 30, 0, 58, s * 0.7, 0, -1, 14, 2.6, (x, y, z, t) => (t > 0.7 ? 0x8a80a4 : nightGlass(x, y, z, 3)));
  }
  // An eye of violet light where guard and blade meet.
  for (const y of [-7, -6, 5, 6]) for (let z = 50; z < 68; z++) for (let x = -7; x < 7; x++) { const q = Math.abs(x + 0.5) / 3.4 + Math.abs(z + 0.5 - 59) / 8; if (q < 1.25) c.set(x, y, z, q > 1 ? 0x6a6478 : violet(q), q <= 1); }
  // The blade: two edges that never quite match, the rift between them open at the root and closing to the point.
  const Z0 = 62, Z1 = 258;
  for (let z = Z0; z <= Z1; z++) {
    const t = (z - Z0) / (Z1 - Z0);
    const taper = t < 0.8 ? 1 - t * 0.12 : (1 - ((t - 0.8) / 0.2) ** 1.5) * 0.904;
    const wave = Math.sin(z * 0.075) * 1.6;
    const notch = (side) => {
      const k = (z + (side > 0 ? 0 : 21)) % 42;
      return t > 0.08 && t < 0.86 && k < 9 ? (9 - k) * 0.75 : 0;
    };
    const wr = Math.max(1, 17 * taper + wave) + notch(1);
    const wl = Math.max(1, 17 * taper - wave) + notch(-1);
    const rift = (3.8 * (1 - t) ** 0.7 + 0.7) * (0.75 + 0.5 * vnoise(z * 0.09, 0, 0, 720));
    const rc = (vnoise(z * 0.05, 3, 0, 721) - 0.5) * 6;
    for (let x = -Math.ceil(wl); x < wr; x++) {
      const ax = x + 0.5;
      const lim = ax < 0 ? wl : wr;
      if (Math.abs(ax) > lim) continue;
      const ed = lim - Math.abs(ax);
      const d = Math.abs(ax - rc);
      const h = ed < 2 ? 1 : ed < 5 ? 2 : ed < 9 ? 3 : 5;
      for (let y = -h; y < h; y++) {
        if (d < rift) c.set(x, y, z, violet(d / rift), true);
        else if (d < rift + 1.6) c.set(x, y, z, J(0x3a1a6a, x, y, z, 722, 0.08));
        else if (ed < 1.4) c.set(x, y, z, J(0xc4b4ea, x, y, z, 723, 0.05));
        else if (ed < 3.4) c.set(x, y, z, J(0x5a4a80, x, y, z, 723, 0.08));
        else c.set(x, y, z, nightGlass(x, y, z, 4));
      }
      // Hairline cracks run out of the rift toward the edges.
      if (d < lim * 0.8 && d > rift && Math.round(z + d * 1.7) % 31 === 0) for (const y of [-h, h - 1]) c.set(x, y, z, SHADE.violet, true);
    }
  }
  return hot({ ...c.done(), size: FINE });
}

export function malgrathFangVoxels() {
  const c = dense(-26, 25, -10, 9, -34, 118);
  boundGrip(c, -14, 15, 4, DEMON.leather, DEMON.leatherLo, 0x7a7a86, 4);
  const iron = (x, y, z, s = 0) => J(pick(DEMON.steel, x >> 1, y >> 1, z >> 1, 730 + s), x, y, z, 731 + s, 0.08);
  for (const [z0, z1] of [[-18, -14], [14, 19]]) rod(c, z0, z1, 5.6, (x, y, z) => (z === z0 || z === z1 ? J(DEMON.edge, x, y, z, 732, 0.08) : iron(x, y, z)));
  // A little skull for a pommel, its eyes alight.
  for (let z = -34; z < -16; z++) for (let y = -8; y < 8; y++) for (let x = -8; x < 8; x++) {
    const ax = Math.abs(x + 0.5), ay = Math.abs(y + 0.5), dz = z + 0.5 + 23;
    const skull = Math.hypot(ax / 7, ay / 6.6, dz / 6.6) < 1;
    const jaw = ax < 4.2 && ay < 5.2 && dz < -3 && dz > -10;
    if (!skull && !jaw) continue;
    const eye = ay > 3 && Math.hypot(ax - 3, dz + 0.4) < 2;
    if (eye) { if (ay < 5) c.set(x, y, z, Math.hypot(ax - 3, dz + 0.4) < 1.1 ? DEMON.glowHi : 0x120808, Math.hypot(ax - 3, dz + 0.4) < 1.1); continue; }
    const tooth = jaw && dz < -5.4 && ay > 4 && (Math.abs(dz + 7) < 0.6 || Math.floor(ax) % 2 === 1);
    c.set(x, y, z, tooth || (ax < 1 && ay > 5 && dz < -2.4 && dz > -4.6) ? 0x1a1210 : J(dz < -3 ? 0xb9ad94 : 0xd8ccb0, x, y, z, 733, 0.06));
  }
  // Two horns for a guard.
  for (const s of [-1, 1]) for (let k = 0; k <= 22; k++) {
    const t = k / 22;
    const r = 3.4 * (1 - t) + 0.7;
    for (let z = -r; z < r; z++) for (let y = -r; y < r; y++) if (Math.hypot(z, y) < r) c.set(s * (4 + t * 17), y, 20 + z + t * t * 12, t > 0.7 ? DEMON.spikeTip : J(DEMON.plate[(k >> 2) % 3], k, y | 0, z | 0, 734, 0.08));
  }
  // The blade: a demon's horn ground to an edge, curved, ringed at the root and cracked with fire.
  for (let z = 19; z < 116; z++) {
    const t = (z - 19) / 97;
    const cx = Math.sin(t * 2.2) * 10 - 1;
    const w = 9.4 * (1 - t ** 2.1) + 0.7;
    for (let x = Math.floor(cx - w); x < cx + w; x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) > w) continue;
      const ed = dx > 0 ? w - dx : 99;
      const h = Math.max(1, Math.round((1 - Math.abs(dx) / w) ** 0.6 * 4.6 * (1 - t * 0.5)));
      const rib = t < 0.55 && z % 8 < 2;
      const crack = Math.abs(vnoise(x * 0.16, 0, z * 0.09, 735) - 0.5) < 0.034 && t < 0.86;
      for (let y = -h; y < h; y++) {
        const skin = y === -h || y === h - 1;
        if (crack && skin && ed > 2.4) c.set(x, y, z, hash3(x, y, z, 736) > 0.5 ? DEMON.glowHi : DEMON.glow, true);
        else c.set(x, y, z, ed < 1.6 ? J(0xe8dcc8, x, y, z, 737, 0.04) : ed < 3.4 ? J(0x9a8a78, x, y, z, 737, 0.06) : J(rib ? 0x1a1414 : t > 0.8 ? 0x6a5a50 : 0x3a2a28, x, y, z, 738, 0.08));
      }
    }
  }
  return hot({ ...c.done(), size: FINE });
}

/** The Hellcasters' staff: black iron, and at its head a horned skull with hellfire standing in its open crown. */
export function hellbrandVoxels() {
  const c = dense(-40, 39, -20, 19, -48, 250);
  const iron = (x, y, z, s = 0) => J(pick(DEMON.steel, x >> 1, y >> 1, z >> 2, 740 + s), x, y, z, 741 + s, 0.09);
  boundGrip(c, -14, 62, 4.6, DEMON.leather, DEMON.leatherLo, DEMON.edge, 5);
  rod(c, 62, 158, 4.2, (x, y, z) => (((z >> 2) + Math.floor((Math.atan2(y + 0.5, x + 0.5) / TAU) * 4 + 4)) % 5 === 0 ? J(DEMON.edge, x, y, z, 742, 0.08) : iron(x, y, z)));
  rod(c, -40, -14, 4.2, (x, y, z) => iron(x, y, z, 1));
  for (const [z0, z1] of [[-17, -13], [60, 66], [104, 108], [150, 160]]) rod(c, z0, z1, 6, (x, y, z) => (z === z0 || z === z1 ? J(DEMON.edge, x, y, z, 743, 0.08) : iron(x, y, z, 2)));
  blockSpike(c, 0, 0, -38, 0, 0, -1, 9, 3.6, (x, y, z, t) => (t > 0.6 ? DEMON.spikeTip : iron(x, y, z)));
  const Z = 184;
  const bone = (x, y, z, tone = 1) => shade(J(hash3(x >> 1, y >> 1, z >> 1, 744) < 0.3 ? 0xb8a888 : 0xd2c4a4, x, y, z, 745, 0.06), tone);
  for (let z = Z - 26; z < Z + 20; z++)
    for (let y = -18; y < 18; y++)
      for (let x = -18; x < 18; x++) {
        const dx = x + 0.5, dy = y + 0.5, dz = z + 0.5 - Z;
        const skull = Math.hypot(dx / 15, dy / 15.5, dz / 16) < 1 && dz < 11;
        const jaw = Math.abs(dx) < 8.4 && dy > -4 && dy < 14 && dz > -25 && dz < -10;
        if (!skull && !jaw) continue;
        const ax = Math.abs(dx);
        const eye = dy > 8 && Math.hypot(ax - 6, (dz - 0.5) * 1.1) < 4;
        const nose = dy > 11 && ax < 2.2 && dz < -4.6 && dz > -9;
        const tooth = jaw && dy > 11 && (Math.abs(dz + 16) < 1 || (dz > -20 && dz < -12 && Math.floor(ax) % 3 === 2));
        if (eye) { c.set(x, y, z, dy > 11 ? null : Math.hypot(ax - 6, dz - 0.5) < 2.4 ? DEMON.glowHi : 0x0a0606, dy <= 11 && Math.hypot(ax - 6, dz - 0.5) < 2.4); continue; }
        if (nose || tooth) { c.set(x, y - 1, z, 0x1a1210); continue; }
        if (dz > 6 && Math.hypot(dx, dy) < 9) { c.set(x, y, z, 0x2a0a06); continue; }
        c.set(x, y, z, bone(x, y, z, dz < -9 ? 0.86 : dy > 12 ? 1.05 : 0.96));
      }
  for (const s of [-1, 1]) for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    const a = t * 2.3;
    const r = 5 * (1 - t) + 0.9;
    const X = s * (12 + Math.sin(a) * 19);
    const Zz = Z + 5 + (1 - Math.cos(a)) * 14;
    for (let z = -r; z < r; z++) for (let y = -r; y < r; y++) for (let x = -r; x < r; x++) if (Math.hypot(x, y, z) < r) c.set(X + x, y - 1, Zz + z, t > 0.82 ? DEMON.spikeTip : J(k % 5 < 2 ? 0x1c1a1e : 0x34303a, k, y | 0, z | 0, 746, 0.08));
  }
  // Hellfire stands in the open crown.
  for (let k = 0; k < 42; k++) {
    const t = k / 42;
    const r = 9.5 * (1 - t) ** 0.75 * (0.8 + 0.3 * vnoise(k * 0.2, 0, 0, 747)) + 0.6;
    const wx = Math.sin(k * 0.24) * 3 * t;
    for (let y = -10; y < 10; y++) for (let x = -11; x < 11; x++) {
      const d = Math.hypot(x + 0.5 - wx, y + 0.5) / r;
      const n = t * 1.1 + (vnoise(x * 0.24, k * 0.13, y * 0.24, 748) - 0.5) * 0.7;
      if (d < 1) c.set(x, y, Z + 7 + k, n < 0.18 ? 0xffe9b0 : n < 0.38 ? 0xffb544 : n < 0.64 ? 0xff7a24 : n < 0.86 ? 0xf0421a : 0xb82410, true);
    }
  }
  return hot({ ...c.done(), size: FINE });
}

/** The held models of the drops, by id (src/entities/weaponModels.js), each sized to a hunter's reach. */
export function throneWeapons() {
  return {
    juggernautmaul: () => ({ ...dawnbreakerVoxels(), size: FINE * 0.9, greedy: true }),
    aurelionstaff: () => ({ ...daystarVoxels(), size: FINE * 0.92 }),
    shadowkinggreatsword: () => ({ ...nightfallVoxels(), size: FINE * 0.96, greedy: true }),
    malgrathdagger: () => ({ ...malgrathFangVoxels(), size: FINE * 0.94 }),
  };
}
