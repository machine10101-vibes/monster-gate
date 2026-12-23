import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { DARK } from '../data/darksycle.js';
import { vnoise } from '../data/denPlans.js';
import { J, blob, bundle, cyl } from './models.js';

/**
 * What stands in the Darksycle Den (src/world/darksycleDen.js), as voxel models: dusk crystal, the scythe blades and
 * horns the dragon has shed, gloamcaps, the bones of an older dragon, the stone that holds the roof. Every model is
 * shaped by its seed alone, so it is the same on every screen.
 */

const ROCK = { deep: 0x15111f, lo: 0x2c2540, mid: 0x443a5e, hi: 0x665a86, pale: 0x8a7eaa };
const DUSK = { deep: 0x2a1052, lo: 0x5a26a8, mid: 0x9a4cf0, hi: 0xd29aff, tip: 0xf8e8ff };
const COLD = { lo: 0x1d3a86, mid: 0x4a86f0, hi: 0xa8d4ff, tip: 0xf0faff };
const BONE = { lo: 0x6d6484, mid: 0xa79cba, hi: 0xd9d1e4, pale: 0xf1ecf7 };
const CAP = { deep: 0x3b1470, lo: 0x5c2aa4, mid: 0x8a4ad6, hi: 0xc18aff, spot: 0xf4e2ff, gill: 0x46e8d8, gillHi: 0xc4fff4, stem: 0xb9aed0, stemLo: 0x75698f };

/** Rock in beds: a darker seam every few courses, paler where it catches the light, and thin glowing veins where asked. */
function rockAt(x, y, z, seed, t = 0.5) {
  const bed = Math.floor((y + vnoise(x * 0.12, z * 0.12, seed) * 4) / 4);
  const band = hash3(bed, 3, 5, seed);
  let c = mix(ROCK.lo, ROCK.hi, clamp(band * 0.55 + t * 0.35, 0, 1));
  if ((y + Math.floor(vnoise(x * 0.12, z * 0.12, seed) * 4)) % 4 === 0) c = shade(c, 0.72);
  return J(c, x, y, z, seed, 0.09);
}
const veined = (x, y, z, seed, wide = 0.035) => Math.abs(vnoise((x + z * 0.7) * 0.16, y * 0.13, seed + 40) - 0.5) < wide;

/**
 * A cluster of dusk crystal: leaning six-sided prisms, each face its own shade, dark at the root and near white at
 * the point. `cold` turns it the blue of the dragon's own horns.
 */
export function buildDuskCluster(seed, { n = 6, tall = 27, cold = false } = {}) {
  const P = cold ? COLD : DUSK;
  const S = 30;
  const M = new VoxelModel(S, tall + 6, S);
  const rng = new RNG(seed * 131 + 7);
  const c0 = S / 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const main = k === 0;
    const out = main ? 0.8 : rng.range(2.8, 6);
    const h = main ? tall : tall * rng.range(0.34, 0.72);
    const r = main ? rng.range(2.8, 3.5) : rng.range(1.5, 2.45);
    const lean = main ? 0.06 : rng.range(0.22, 0.5);
    const spin = rng.range(0, Math.PI);
    const bx = c0 + Math.cos(a) * out;
    const bz = c0 + Math.sin(a) * out;
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const cx = bx + Math.cos(a) * lean * y;
      const cz = bz + Math.sin(a) * lean * y;
      // Straight sides, then a cut point over the last third.
      const rr = t < 0.68 ? r * (1 - t * 0.12) : r * 0.92 * (1 - (t - 0.68) / 0.32);
      for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) {
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
          const dx = x + 0.5 - cx;
          const dz = z + 0.5 - cz;
          const ang = Math.atan2(dz, dx) + spin;
          const face = Math.floor(((ang + Math.PI * 4) / (Math.PI / 3)) % 6);
          const mid = (face + 0.5) * (Math.PI / 3);
          const d = Math.hypot(dx, dz) * Math.cos(((ang + Math.PI * 4) % (Math.PI * 2)) - mid);
          if (d > Math.max(0.55, rr)) continue;
          const lit = [1, 0.62, 0.4, 0.5, 0.78, 0.9][face];
          let col = t < 0.45 ? mix(P.lo, P.mid, t / 0.45) : t < 0.85 ? mix(P.mid, P.hi, (t - 0.45) / 0.4) : mix(P.hi, P.tip, (t - 0.85) / 0.15);
          col = shade(col, lit * (0.86 + hash3(x >> 1, y >> 2, z >> 1, seed + k) * 0.2));
          M.set(x, y + 2, z, col, true);
        }
      }
    }
  }
  // The rock it grew from.
  blob(M, c0, 0, c0, 10, 3.4, 10, (x, y, z) => rockAt(x, y, z, seed, 0.4), seed, 0.35);
  return bundle([[M, 0.109, c0, 1, c0]]);
}

/**
 * A scythe blade shed from the dragon's wing, driven into the ground: a crescent with a dark spine, fluted flats that
 * pale toward the edge, chips where it struck, and dusk still burning in the groove along it.
 */
export function buildShedBlade(seed) {
  const Wd = 46;
  const H = 60;
  const M = new VoxelModel(Wd, H, 13);
  const zc = 6;
  // The crescent lies between two circles: the outer edge and the inner back.
  const O = { x: 6, y: 25, r: 35 };
  const I = { x: -5, y: 22, r: 33.5 };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < Wd; x++) {
      const dO = Math.hypot(x + 0.5 - O.x, y + 0.5 - O.y);
      const dI = Math.hypot(x + 0.5 - I.x, y + 0.5 - I.y);
      if (dO > O.r || dI < I.r) continue;
      const wide = O.r - dO + (dI - I.r);
      const t = clamp((dI - I.r) / Math.max(1, wide), 0, 1); // 0 at the spine, 1 at the edge
      if (t > 0.86 && hash3(x >> 1, y >> 1, 1, seed) > 0.82) continue; // chips
      const thick = t < 0.2 ? 2 : t < 0.62 ? 1.4 : 0.5;
      const groove = t > 0.3 && t < 0.4 && y % 11 > 1;
      for (let z = Math.ceil(zc - thick); z <= zc + thick; z++) {
        let c;
        let glow = false;
        if (t < 0.2) c = J(y % 5 === 0 ? DARK.scaleLo : DARK.scale, x, y, z, seed, 0.08);
        else if (groove && Math.abs(z - zc) >= Math.floor(thick)) {
          c = y % 11 === 6 ? DARK.glowHi : DARK.glow;
          glow = true;
        } else if (t > 0.88) c = DARK.edge;
        else c = J(mix(DARK.bladeDark, DARK.blade, clamp((t - 0.2) / 0.6, 0, 1)), x, y, z, seed + 2, 0.045);
        if (!glow && t > 0.45 && t < 0.52) c = shade(c, 0.8);
        M.set(x, y, z, c, glow);
      }
    }
  }
  // Broken ground where it went in.
  for (let k = 0; k < 7; k++) {
    const a = hash3(k, 1, 1, seed) * 6.3;
    blob(M, 32 + Math.cos(a) * 8, 1, zc + Math.sin(a) * 3.4, 3.4, 2.4 + hash3(k, 2, 1, seed) * 2.4, 2.8, (x, y, z) => rockAt(x, y, z, seed + k, 0.45), seed + k, 0.6);
  }
  return bundle([[M, 0.085, 32, 1, zc]]);
}

/**
 * Two great horns set either side of the way and meeting over it, ringed like a ram's, the gaps between the rings lit
 * from within. Built for a way `2 * half` metres wide.
 */
export function buildHornArch(half, seed = 1) {
  const V = 0.15;
  const L = Math.ceil((half + 1.5) / V);
  const top = Math.round(8.2 / V);
  const M = new VoxelModel(L * 2, top + 8, 17);
  const zc = 8;
  const reach = half / V;
  for (const side of [-1, 1]) {
    // The curve of a horn: up from the foot, over, and in to the point just past the middle.
    const at = (t) => {
      const a = t * Math.PI * 0.56;
      return [L + side * (Math.cos(a) * reach * 1.02 - (t > 0.8 ? (t - 0.8) * 4 : 0)), Math.sin(a) * (top - 3) + (side > 0 ? 1.5 : 0) * t, zc + Math.sin(t * Math.PI) * 1.6 * side];
    };
    // Each voxel belongs to the nearest point of the curve, so the rings of growth stay sharp and the colours can
    // follow the horn round: a pale edge along the outside, dark flanks, a seam of dusk light under it.
    const N = 180;
    const line = Array.from({ length: N + 1 }, (_, k) => at(k / N));
    const Sx = L * 2;
    const Sy = top + 8;
    const near = new Float32Array(Sx * Sy * 17).fill(1e9);
    const owner = new Uint8Array(Sx * Sy * 17);
    for (let k = 0; k <= N; k++) {
      const [x, y, z] = line[k];
      const R = 7.6 * (1 - k / N) ** 0.72 + 1;
      const x1 = Math.min(Sx - 1, Math.ceil(x + R));
      const y1 = Math.min(Sy - 1, Math.ceil(y + R));
      const z1 = Math.min(16, Math.ceil(z + R));
      for (let pz = Math.max(0, Math.floor(z - R)); pz <= z1; pz++) for (let py = Math.max(0, Math.floor(y - R)); py <= y1; py++) for (let px = Math.max(0, Math.floor(x - R)); px <= x1; px++) {
        const d2 = (px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 + (pz + 0.5 - z) ** 2;
        const i = px + Sx * (py + Sy * pz);
        if (d2 >= near[i]) continue;
        near[i] = d2;
        owner[i] = k;
      }
    }
    for (let i = 0; i < near.length; i++) {
      if (near[i] > 90) continue;
      const d = Math.sqrt(near[i]);
      const k = owner[i];
      const px = i % Sx;
      const py = Math.floor(i / Sx) % Sy;
      const pz = Math.floor(i / (Sx * Sy));
      const t = k / N;
      const [x, y, z] = at(t);
      const [x2, y2] = at(Math.min(1, t + 0.01));
      const len = Math.hypot(x2 - x, y2 - y) || 1;
      // How far round to the outside of the curve this voxel sits, -1 to 1, and which ring it is in.
      const outer = ((px + 0.5 - x) * (y2 - y) - (py + 0.5 - y) * (x2 - x)) * side / len;
      const r0 = 6.4 * (1 - t) ** 0.72 + 0.8;
      const u = clamp(outer / r0, -1, 1);
      const inRing = (t * 26 + Math.abs(pz + 0.5 - z) * 0.03) % 1;
      const r = r0 * (0.86 + inRing * 0.2) * (u > 0.55 ? 1.12 : 1);
      if (d > r) continue;
      const seam = u < -0.5 && Math.abs(pz + 0.5 - z) < 1.1 && t < 0.93;
      const lit = seam && hash3(Math.floor(t * 52), side, 7, seed) > 0.3;
      const flank = mix(DARK.scaleLo, DARK.scaleHi, clamp(0.25 + t * 0.7 + u * 0.35, 0, 1));
      const edge = clamp((u - 0.32) * 4, 0, 1);
      const c = lit ? (hash3(px, py, pz, seed) > 0.75 ? DARK.glowHi : DARK.glow) : J(shade(mix(flank, DARK.blade, Math.max(edge, clamp((t - 0.66) / 0.3, 0, 1))), 0.74 + inRing * 0.32), px, py, pz, seed, 0.06);
      M.set(px, py, pz, c, lit);
    }
    // The boulders that hold its foot.
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283;
      blob(M, L + side * reach + Math.cos(a) * 5, 2, zc + Math.sin(a) * 4.6, 4.8, 4 + hash3(k, side, 3, seed) * 5, 4.2, (x, y, z) => rockAt(x, y, z, seed + k, 0.5), seed + k, 0.55);
    }
  }
  return bundle([[M, V, L, 1.5, zc + 0.5]]);
}

/** Gloamcaps: pale stems with a torn skirt, broad violet caps freckled with light, and gills that glow sea-green. */
export function buildGloamcaps(seed, big = true) {
  const S = big ? 36 : 28;
  const H = big ? 37 : 21;
  const M = new VoxelModel(S, H, S);
  const rng = new RNG(seed * 57 + 11);
  const n = big ? rng.int(4, 5) : rng.int(3, 5);
  for (let k = 0; k < n; k++) {
    const main = big && k === 0;
    const a = rng.range(0, 6.283);
    const out = main ? 1.2 : rng.range(4.5, big ? 10 : 7.5);
    const h = main ? 24 : rng.range(5, big ? 14 : 11);
    const cap = main ? 10 : 2.4 + h * 0.24;
    const bend = rng.range(-2.4, 2.4);
    const bx = S / 2 + Math.cos(a) * out;
    const bz = S / 2 + Math.sin(a) * out;
    const stem = main ? 2.1 : 1;
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const cx = bx + Math.sin(t * 2.4) * bend;
      const r = stem * (1.35 - t * 0.55) + (y < 2 ? 0.8 : 0);
      cyl(M, cx, bz, y, y + 1, r, (x, yy, z) => J(mix(CAP.stemLo, CAP.stem, t * 0.8 + ((x + z) % 3 === 0 ? 0 : 0.2)), x, yy, z, seed + k, 0.06));
      // The skirt.
      if (main && y > h * 0.62 && y < h * 0.62 + 3) cyl(M, cx, bz, y, y + 1, r + 2.1 - (y - h * 0.62), (x, yy, z) => (hash3(x, yy, z, seed) > 0.3 ? J(CAP.stem, x, yy, z, seed, 0.05) : null));
    }
    const cx = bx + Math.sin(2.4) * bend;
    const capH = cap * 0.62;
    for (let y = 0; y <= capH; y++) {
      const t = y / capH;
      const r = cap * Math.sqrt(Math.max(0, 1 - t * t)) * (y === 0 ? 0.94 : 1);
      for (let z = Math.floor(bz - r); z <= bz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - bz);
        if (d > r) continue;
        if (y === 0) {
          // The gills, seen from below: spokes of light.
          const spoke = Math.floor(((Math.atan2(z + 0.5 - bz, x + 0.5 - cx) + Math.PI) / 6.2832) * (main ? 22 : 12)) % 2;
          M.set(x, h, z, spoke ? CAP.gillHi : CAP.gill, true);
          continue;
        }
        const freckle = hash3(x >> 1, y >> 1, z >> 1, seed + k * 7) > 0.88 && d > r - 1.8;
        if (freckle) M.set(x, h + y, z, CAP.spot, true);
        else M.set(x, h + y, z, J(mix(CAP.lo, CAP.hi, t * 0.8 + hash3(x >> 1, y, z >> 1, seed) * 0.16), x, y, z, seed + k, 0.06), false);
      }
    }
    // A lit rim round the edge of the cap.
    for (let q = 0; q < 90; q++) if (q % 3) M.set(cx + Math.cos(q * 0.0698) * (cap * 0.97), h + 1, bz + Math.sin(q * 0.0698) * (cap * 0.97), CAP.gill, true);
  }
  blob(M, S / 2, 0, S / 2, S * 0.3, 1.7, S * 0.3, (x, y, z) => J(hash3(x >> 1, y, z >> 1, seed) > 0.7 ? 0x2f6b66 : ROCK.lo, x, y, z, seed, 0.1), seed, 0.5);
  return bundle([[M, 0.108, S / 2, 1, S / 2]]);
}

/** The ribs and spine of an older dragon, half sunk in the cave floor, lying along x with its neck toward +x. */
export function buildDragonRibs(seed = 1) {
  const L = 74;
  const H = 34;
  const T = 50;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const bone = (x, y, z, t = 0.6) => {
    const worn = hash3(x >> 1, y >> 1, z >> 1, seed);
    if (worn > 0.95) return ROCK.mid;
    return J(mix(BONE.lo, BONE.hi, clamp(t * 0.75 + worn * 0.3, 0, 1)), x, y, z, seed, 0.06);
  };
  // The spine, knuckled, rising from the hips to the shoulders.
  for (let x = 2; x < L - 2; x++) {
    const y = 3 + Math.sin((x / L) * 2.6) * 3;
    const knuckle = x % 6 < 3;
    const r = knuckle ? 2.9 : 1.8;
    blobBone(M, x, y, zc, r, bone);
    if (x % 6 === 1) for (let k = 0; k < 5; k++) M.set(x + (k >> 1), y + 2 + k, zc, bone(x, y + k, zc, 0.8));
  }
  // The ribs: long curves out and up, then in again; the short ones at either end, a few snapped off.
  for (let r = 0; r < 8; r++) {
    const x0 = 8 + r * 7.6;
    const size = Math.sin(((r + 1.2) / 9.2) * Math.PI);
    for (const s of [-1, 1]) {
      const snapped = hash3(r, s + 2, 4, seed) > 0.8 ? 0.45 + hash3(r, s, 5, seed) * 0.2 : 1;
      for (let k = 0; k <= 90 * snapped; k++) {
        const t = k / 90;
        const a = t * 2.35;
        const z = zc + s * Math.sin(a) * 20 * (0.55 + size * 0.45);
        const y = 4 + (1 - Math.cos(a)) * 0.5 * 27 * (0.5 + size * 0.55);
        const x = x0 + t * 5;
        const th = 1.55 * (1 - t * 0.6);
        blobBone(M, x, y, z, th, (a1, b1, c1) => bone(a1, b1, c1, 0.35 + t * 0.6));
      }
    }
  }
  // Drifted grit over the lowest bones, and a little dusk crystal grown up through them.
  for (let k = 0; k < 9; k++) blob(M, 8 + k * 7, 0, zc + (hash3(k, 1, 2, seed) - 0.5) * 20, 6, 2.4, 5, (x, y, z) => rockAt(x, y, z, seed + k, 0.3), seed + k, 0.8);
  for (let k = 0; k < 5; k++) {
    const x = 14 + k * 11;
    const z = zc + (hash3(k, 3, 2, seed) - 0.5) * 18;
    const h = 4 + hash3(k, 4, 2, seed) * 7;
    for (let y = 0; y < h; y++) for (let d = 0; d < (y < h * 0.6 ? 2 : 1); d++) M.set(x + d, y + 1, z, mix(DUSK.lo, DUSK.tip, y / h), true);
  }
  return bundle([[M, 0.14, L / 2, 1.5, zc]]);
}

function blobBone(M, cx, cy, cz, r, col) {
  const R = Math.ceil(r);
  for (let dz = -R; dz <= R; dz++) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dy * dy + dz * dz > r * r) continue;
    const x = Math.floor(cx + dx);
    const y = Math.floor(cy + dy);
    const z = Math.floor(cz + dz);
    M.set(x, y, z, col(x, y, z));
  }
}

/**
 * That dragon's skull, fallen with its jaws apart: a long narrow snout rising to a heavy brow, a hollow socket slanted
 * under each with a spark left in it, fangs above and below, spines flared back from the cheeks and two pairs of scythe
 * horns swept up and away from the crown. Nose to +z.
 */
export function buildDragonSkull(seed = 1) {
  const S = 74;
  const M = new VoxelModel(S, 60, 92);
  const c0 = S / 2;
  const z0 = 34; // the back of the skull; the horns run back from it
  const bone = (x, y, z, t = 0.6) => {
    if (Math.abs(vnoise(x * 0.17, z * 0.13 + y * 0.1, seed + 3) - 0.5) < 0.02) return BONE.lo;
    return J(mix(BONE.lo, BONE.pale, clamp(t + (hash3(x >> 1, y >> 1, z >> 1, seed) - 0.5) * 0.24, 0, 1)), x, y, z, seed, 0.05);
  };
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
  const L = 54;
  // Along its length: half the width, the top of the head, and the roof of the mouth, which lifts toward the nose.
  const wide = (q) => (q < 14 ? lerp(8, 13.5, q / 14) : q < 28 ? lerp(13.5, 6.4, ((q - 14) / 14) ** 0.8) : lerp(6.4, 4.4, (q - 28) / 26) + (q > 46 ? Math.sin(((q - 46) / 8) * Math.PI) * 1.3 : 0));
  const high = (q) => (q < 16 ? lerp(24, 30, q / 12) : q < 28 ? lerp(30, 21, (q - 16) / 12) : lerp(21, 17.5, (q - 28) / 18) + (q > 45 ? Math.sin(((q - 45) / 9) * Math.PI) * 2.4 : 0));
  const roof = (q) => (q < 12 ? 6 : lerp(8, 12.5, (q - 12) / 34));
  for (let q = 0; q < L; q++) {
    const w = wide(q) * (q > L - 3 ? 0.72 : 1);
    const h0 = roof(q);
    const h1 = high(q) - (q > L - 3 ? 1.4 : 0);
    for (let y = Math.round(h0); y < h1; y++) {
      const v = (y - h0) / (h1 - h0);
      // A roof in section: broad at the lip, two flat planes meeting in a keel.
      const ww = w * (v < 0.3 ? 0.92 + v * 0.27 : 1 - ((v - 0.3) / 0.7) ** 1.25 * 0.82);
      for (let x = Math.ceil(c0 - ww); x < c0 + ww; x++) M.set(x, y, z0 + q, bone(x, y, z0 + q, 0.2 + v * 0.7));
    }
    if (q > 18 && q < 46 && q % 5 < 3) M.set(c0 - (q % 2), Math.ceil(h1), z0 + q, BONE.pale);
  }
  for (const s of [-1, 1]) {
    const at = (d) => (s > 0 ? Math.floor(c0 + d) : Math.ceil(c0 - d) - 1);
    // Sockets: deep slanted hollows facing forward and out, blackness inside and one spark.
    for (let q = 13; q < 29; q++) for (let y = 10; y < 30; y++) for (let d = 3; d < 16; d++) {
      const u = (q - 21) / 6.6;
      const v = (y - (19.4 - u * 2.6)) / 4.1;
      const e = u * u + v * v;
      if (e >= 1) continue;
      if (d > 5) M.clear(at(d), y, z0 + q);
      else M.set(at(d), y, z0 + q, e < 0.16 && d === 5 ? DARK.glowHi : e < 0.4 && d === 5 ? DARK.glow : 0x0e0a18, e < 0.4 && d === 5);
    }
    // The brow: a ridge from the snout up over the socket, running out into a spike behind it.
    for (let k = 0; k <= 60; k++) {
      const t = k / 60;
      blobBone(M, c0 + s * (3 + Math.sin(t * 1.5) * 13), 21.5 + Math.sin(t * 2.3) * 7.2 + t * 2, z0 + 29 - t * 30, 2 - Math.max(0, t - 0.6) * 3.2, (x, y, z) => bone(x, y, z, 0.92));
    }
    // Three spines flared from the cheek, longest above.
    for (const [y0, len, up] of [[17, 15, 0.34], [11, 12, 0.08], [6, 9, -0.12]]) {
      for (let k = 0; k <= 30; k++) {
        const t = k / 30;
        blobBone(M, c0 + s * (11 + t * len * 0.62), y0 + t * len * up, z0 + 10 - t * len, 2.1 * (1 - t) + 0.4, (x, y, z) => bone(x, y, z, 0.45 + t * 0.4));
      }
    }
    // The nostril, high on the end of the snout.
    for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) M.set(at(3 + (k >> 1)), 16 + j, z0 + 48 - k, 0x120d1c);
    // The lower jaw lies on the ground, its hinge under the cheek.
    for (let q = 4; q < 50; q++) {
      const jw = wide(q) * 0.9;
      const jh = q < 12 ? 8 - Math.abs(q - 7) * 0.4 : 3.6 + (q > 44 ? 1 : 0);
      for (let y = 0; y < jh; y++) for (let d = 0; d < 3; d++) if (jw - d > 0) M.set(at(jw - d - y * 0.12), y, z0 + q, bone(q, y, d, 0.3 + y * 0.06));
    }
    for (let d = 0; d < 5; d++) for (let y = 0; y < 4; y++) for (let q = 47; q < 50; q++) M.set(at(d), y, z0 + q, bone(d, y, q, 0.4));
    // Fangs, long at the front and in the middle of the jaw, hooked back.
    const tooth = (q, w, y, dir, len) => {
      for (let k = 0; k < len; k++) {
        const r = k < len * 0.45 ? 2 : 1;
        for (let a = 0; a < r; a++) for (let b = 0; b < r; b++) M.set(at(w - b), Math.round(y + dir * k), z0 + q - Math.round((k / len) * 1.5) + a, J(mix(BONE.pale, 0xffffff, k / len), q, k, a, seed, 0.03));
      }
    };
    for (let q = 24; q < 52; q += 4) tooth(q, wide(q) * 0.92, roof(q), -1, q === 48 ? 8 : q === 40 || q === 44 ? 6 : 4);
    for (let q = 26; q < 48; q += 4) tooth(q, wide(q) * 0.9 - 1, 4, 1, q === 46 ? 5 : 3);
    // The horns: a great pair up and back, a lesser pair out below them, bone at the root and dusk-blue at the point.
    for (const [ox, oy, r0, back, rise, out] of [[7, 26, 4, 31, 25, 17], [11, 21, 2.8, 22, 6, 15]]) {
      for (let k = 0; k <= 110; k++) {
        const t = k / 110;
        const r = r0 * (1 - t) ** 0.75 + 0.45;
        const ring = Math.floor(t * 20) % 2;
        blobBone(M, c0 + s * (ox + Math.sin(t * 2) * out), oy + t ** 1.35 * rise, z0 + 6 - Math.sin(t * 1.5) * back, r, (x, y, z) => J(shade(mix(BONE.mid, DARK.blade, clamp(t * 1.25, 0, 1)), ring ? 0.82 : 1.04), x, y, z, seed + 5, 0.05));
      }
    }
  }
  return bundle([[M, 0.085, c0, 0, 52]]);
}

/** One of the stone columns that hold up the lair: waisted, ledged, split by glowing cracks, crystal at its foot. */
export function buildLairColumn(seed, radius, height = 17) {
  const V = 0.25;
  const H = Math.round(height / V);
  const R = Math.ceil((radius + 1.5) / V);
  const S = R * 2 + 2;
  const M = new VoxelModel(S, H, S);
  const c0 = S / 2;
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const flare = Math.max(0, 1 - t / 0.13) ** 1.6 * 1.05 + Math.max(0, (t - 0.72) / 0.28) ** 1.7 * 1.3;
    const ledge = hash3(Math.floor(y / 4), 1, 2, seed) * 0.17 - 0.085;
    const base = (radius * 0.8 + flare + ledge) / V;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c0;
      const dz = z + 0.5 - c0;
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      const r = base * (1 + Math.sin(a * 5 + seed + y * 0.03) * 0.07 + (vnoise(a * 2 + 9, y * 0.1, seed) - 0.5) * 0.16);
      if (d > r || d < r - 2.4) continue;
      const crack = d > r - 1.1 && t > 0.03 && t < 0.72 && Math.abs(vnoise(a * 1.7 + 20, y * 0.055, seed + 9) - 0.5) < 0.034 * (1.3 - t);
      M.set(x, y, z, crack ? (hash3(x, y, z, seed) > 0.75 ? DARK.glowHi : DARK.glow) : rockAt(x, y, z, seed, 0.25 + t * 0.4), crack);
    }
  }
  return bundle([[M, V, c0, 0, c0]]);
}

/** A shoulder of bedded rock that stands out of the cave wall, some of it split by a glowing vein. Its back is to -z. */
export function buildOutcrop(seed) {
  const Wd = 26;
  const H = 34;
  const T = 13;
  const M = new VoxelModel(Wd, H, T);
  const tall = 18 + hash3(seed, 1, 2, 3) * 15;
  const vein = seed % 3 !== 1;
  for (let y = 0; y < tall; y++) {
    const t = y / tall;
    const bed = Math.floor((y + (seed % 4)) / (3 + (seed % 3)));
    const wide = (12 - hash3(bed, 2, 2, seed) * 2.2) * (1 - t ** 2.2 * 0.7) * (0.92 + vnoise(y * 0.2, 4, seed) * 0.16);
    const deep = (11 - hash3(bed, 3, 2, seed) * 4) * (1 - t * 0.6);
    const lean = (hash3(bed, 4, 2, seed) - 0.5) * 3;
    for (let z = 0; z < T; z++) for (let x = 0; x < Wd; x++) {
      const dx = (x + 0.5 - Wd / 2 - lean) / wide;
      const dz = (z + 0.5) / deep;
      const d = Math.abs(dx) ** 2.6 + dz ** 2.2;
      if (d > 1 + (hash3(x >> 1, y, z >> 1, seed) - 0.5) * 0.22) continue;
      if (d < 0.42 && y < tall - 5) continue;
      const lit = vein && d > 0.7 && t < 0.8 && veined(x, y, z, seed);
      if (lit) {
        M.set(x, y, z, hash3(x, y, z, seed) > 0.7 ? DARK.glowHi : DARK.glow, true);
        continue;
      }
      const top = y > tall - 2 || (y % 4 === 3 && d > 0.8);
      const moss = top && hash3(x >> 1, z >> 1, y, seed + 5) > 0.55;
      M.set(x, y, z, moss ? J(0x3c5f74, x, y, z, seed, 0.12) : rockAt(x, y, z, seed, 0.3 + t * 0.4));
    }
  }
  return bundle([[M, 0.17, Wd / 2, 0.5, 3]]);
}

/** Roots come down through the cave roof and trail over the wall's edge, a few buds alight on them. Hangs from y 0, back to -z. */
export function buildRootFall(seed) {
  const Wd = 22;
  const H = 46;
  const M = new VoxelModel(Wd, H, 7);
  const rng = new RNG(seed * 29 + 3);
  for (let k = 0; k < 8; k++) {
    let x = rng.range(2, Wd - 2);
    let z = 1;
    const len = rng.range(14, H - 4);
    const thick = rng.chance(0.3);
    for (let y = 0; y < len; y++) {
      if (rng.chance(0.3)) x += rng.chance(0.5) ? 1 : -1;
      if (rng.chance(0.08)) z = clamp(z + (rng.chance(0.5) ? 1 : -1), 0, 4);
      const t = y / len;
      const c = J(mix(0x4a3b5e, 0x2c2340, t), Math.floor(x), y, k, seed, 0.1);
      M.set(x, H - 1 - y, z, c);
      if (thick && t < 0.7) {
        M.set(x + 1, H - 1 - y, z, shade(c, 0.85));
        M.set(x, H - 1 - y, z + 1, shade(c, 1.1));
      }
      if (y > 6 && rng.chance(0.045)) {
        M.set(x, H - 1 - y, z + 1, CAP.gill, true);
        M.set(x, H - 2 - y, z + 1, CAP.gillHi, true);
      }
    }
    M.set(x, Math.max(0, H - 1 - Math.floor(len)), z, DUSK.hi, true);
  }
  return bundle([[M, 0.085, Wd / 2, H - 1, 1]]);
}

/** The dragon's clutch: scaled eggs bedded in a ring of splinters and shed plate, warm light in the seams of one. */
export function buildDuskEggs(seed = 1) {
  const S = 40;
  const M = new VoxelModel(S, 22, S);
  const c0 = S / 2;
  const rng = new RNG(seed * 17 + 5);
  for (let k = 0; k < 46; k++) {
    const a = (k / 46) * 6.283 + rng.range(-0.1, 0.1);
    const r = rng.range(11.5, 16);
    const len = rng.range(5, 10);
    const x0 = c0 + Math.cos(a) * r;
    const z0 = c0 + Math.sin(a) * r;
    const b = a + 1.4 + rng.range(-0.5, 0.5);
    const c = rng.pick([BONE.lo, BONE.mid, DARK.scaleHi, DARK.bladeDark, ROCK.hi]);
    M.line(x0, 0, z0, x0 + Math.cos(b) * len, rng.int(1, 5), z0 + Math.sin(b) * len, (x, y, z) => J(c, x, y, z, seed + k, 0.08), rng.chance(0.4) ? 2 : 1);
  }
  const eggs = [[c0 - 4.5, c0 - 2.5, 5.4, 0], [c0 + 4.8, c0 - 1.5, 5, 1], [c0 + 0.4, c0 + 5.2, 4.7, 2]];
  for (const [cx, cz, r, k] of eggs) {
    const h = r * 1.45;
    for (let y = 0; y < h * 2; y++) {
      const v = (y + 0.5 - h) / h;
      const rr = r * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - v * 0.14);
      for (let z = Math.floor(cz - rr); z <= cz + rr; z++) for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d > rr) continue;
        const col = Math.floor(((Math.atan2(z + 0.5 - cz, x + 0.5 - cx) + Math.PI) / 6.283) * 12 + (y >> 1) * 0.5);
        const scale = (col + (y >> 1)) % 2;
        const seam = k === 0 && d > rr - 1.3 && Math.abs(vnoise(col * 0.5 + 4, y * 0.22, seed + 6) - 0.5) < 0.05;
        const c = seam ? DARK.glowHi : J(mix(DARK.scale, k === 1 ? 0x4a86f0 : DARK.trim, (y / (h * 2)) * 0.8 + scale * 0.16), x, y, z, seed + k, 0.05);
        M.set(x, y, z, c, seam);
      }
    }
  }
  return bundle([[M, 0.085, c0, 0, c0]]);
}

/** What is left of a hunter who came before: bones sat against a stone, a notched sword, a split shield, a lantern still lit. */
export function buildFallenHunter(seed = 1) {
  const M = new VoxelModel(40, 30, 30);
  const bone = (x, y, z) => J(mix(BONE.mid, BONE.pale, hash3(x, y, z, seed)), x, y, z, seed, 0.05);
  // The stone at their back.
  blob(M, 16, 5, 6, 10, 12, 5.5, (x, y, z) => rockAt(x, y, z, seed, 0.45), seed, 0.4);
  // Hips, spine and ribs, the skull fallen to one side.
  blob(M, 16, 2, 13, 3.4, 2, 2.4, bone, seed, 0.2);
  for (let y = 3; y < 14; y++) M.set(16, y, 12 - (y >> 3), bone(16, y, 12));
  for (let r = 0; r < 4; r++) for (let a = 0; a < 18; a++) {
    const g = (a / 18) * Math.PI * 1.7 - 0.6;
    M.set(16 + Math.cos(g) * 3.4, 6 + r * 2, 13.5 + Math.sin(g) * 2.4, bone(a, r, 1));
  }
  blob(M, 19, 16, 13, 2.9, 2.9, 2.9, bone, seed + 1, 0.1);
  for (const x of [18, 20]) M.set(x, 16, 15, 0x120d1c);
  // Legs along the ground, an arm across the lap.
  M.line(14, 1, 14, 8, 1, 24, bone, 2);
  M.line(18, 1, 14, 22, 3, 20, bone, 2);
  M.line(22, 3, 20, 23, 0, 27, bone, 2);
  M.line(13, 12, 12, 9, 3, 16, bone, 1);
  // The sword, driven in at a lean, and the shield.
  M.line(30, 1, 16, 27, 21, 12, (x, y, z) => (y > 16 ? 0x5a3b26 : J(0xaeb6c6, x, y, z, seed, 0.08)), 1);
  M.line(24, 16, 12, 32, 16, 13, 0xb08a3a, 1);
  for (let y = 0; y < 13; y++) for (let x = 0; x < 11; x++) {
    const d = Math.hypot(x - 5, y - 6.5);
    if (d > 6.2 || (Math.abs(x - 5 - (y - 6) * 0.35) < 0.7 && y > 3)) continue;
    M.set(x, y, 14 + (y >> 2), d > 5 ? 0x8a90a0 : d < 1.6 ? 0xb08a3a : J(0x4a3570, x, y, 1, seed, 0.09));
  }
  // The lantern.
  M.box(31, 0, 22, 35, 1, 26, 0x3a3444);
  M.box(32, 1, 23, 34, 4, 25, 0xffc46a, true);
  M.box(31, 4, 22, 35, 5, 26, 0x3a3444);
  return bundle([[M, 0.07, 17, 0, 14]]);
}

/** Four gouges raked through stone by one claw, tapering out at both ends, dusk caught in the deepest of them. Lies flat, facing up. */
export function buildClawMarks(seed) {
  const M = new VoxelModel(60, 1, 30);
  for (let k = 0; k < 4; k++) {
    const len = 30 + hash3(k, 1, 1, seed) * 24 - Math.abs(k - 1.4) * 4;
    const x0 = 3 + Math.abs(k - 1.5) * 3;
    for (let q = 0; q < len; q++) {
      const t = q / len;
      const z = 4 + k * 6.4 + Math.sin(t * 1.9 + seed) * 3.4;
      const w = Math.sin(t ** 0.7 * Math.PI) * 1.25;
      for (let d = -1; d <= 1; d++) {
        if (Math.abs(d) > w) continue;
        const lit = d === 0 && t > 0.2 && t < 0.74 && hash3(q >> 1, k, 2, seed) > 0.42;
        M.set(x0 + q, 0, z + d, lit ? (hash3(q, k, 3, seed) > 0.8 ? DARK.glow : 0x6a30b4) : 0x0f0b18, lit);
      }
    }
  }
  return bundle([[M, 0.062, 30, 0.6, 15]]);
}

/** The cleft high in the lair's back wall, a ragged round mouth of rock; the night sky is hung behind it. Faces +z. */
export function buildMoonCleft(radius = 4.6) {
  const V = 0.24;
  const R = radius / V;
  const S = Math.ceil(R * 2 + 26);
  const M = new VoxelModel(S, S, 8);
  const c0 = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c0;
    const dy = y + 0.5 - c0;
    const a = Math.atan2(dy, dx);
    const d = Math.hypot(dx, dy) * (1 + (vnoise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, 93) - 0.5) * 0.22);
    if (d < R || d > R + 11 * (0.6 + vnoise(Math.cos(a) * 4 + 30, Math.sin(a) * 4 + 30, 94) * 0.8)) continue;
    const lip = d < R + 1.6;
    const deep = Math.max(1, Math.round(7 - (d - R) * 0.42));
    for (let z = 0; z < deep; z++) {
      const crack = !lip && z === deep - 1 && Math.abs(vnoise(a * 4 + 11, d * 0.12, 95) - 0.5) < 0.03;
      M.set(x, y, z, lip ? J(mix(ROCK.pale, 0xcfd6ff, 0.45), x, y, z, 96, 0.06) : crack ? DARK.glow : rockAt(x, y, z, 97, 0.35), crack);
    }
  }
  return bundle([[M, V, c0, c0, 0]]);
}
