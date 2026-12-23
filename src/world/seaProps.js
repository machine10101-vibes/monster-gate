import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { GLOW } from '../entities/piratePaint.js';
import { carveForm, ell, toneAt, vnoise as grain } from '../entities/giantForm.js';
import { ball, beddedRock, cast, curveSolid, outcrop, prismCluster, rootFall } from './denStone.js';
import { J, blob, bundle } from './models.js';

/**
 * What grows and lies in the sea caves, as voxel models: the Drowned Grotto (src/world/tideDen.js) and the Sunken
 * Belfry (src/world/bellwardenDen.js) are both dressed with these. Wet rock with its tide line, corals, sponges,
 * anemones, clams, kelp and weed. Every model is shaped by its seed alone.
 */

const lit = (c) => c | GLOW;

/** Wet black rock, in beds. */
export const wetRock = beddedRock({ lo: 0x18242b, hi: 0x5f7d86, seam: 0.66 });
const BARNACLE = [0xb9b49c, 0xd9d4bd, 0x8f8b78];
const WEED = [0x1c3a26, 0x2c5a34, 0x4a8040, 0x7aa84c];

/** Wet rock as the tide leaves it: weed at its foot, a crust of barnacles where the water stands, bare above. */
export const tideRock = (line) => (x, y, z, seed, t = 0.5) => {
  const at = y - line + (vnoise(x * 0.35, z * 0.35, seed + 3) - 0.5) * 6;
  const n = hash3(x, y, z, seed + 5);
  if (at < 0 && hash3(x >> 1, y >> 2, z >> 1, seed + 6) > 0.62) return J(WEED[n > 0.6 ? 2 : 1], x, y, z, seed, 0.12);
  if (at > -3 && at < 5 && n > 0.62 + Math.abs(at - 1) * 0.05) return BARNACLE[Math.floor(n * 97) % 3];
  return wetRock(x, y, z, seed, t);
};

/* ------------------------------------------------------------ rock ------------------------------------------------------------ */

/** A stack of rock standing out of the water, undercut by it, barnacled at the tide line, weed on its ledges. */
export function buildSeaStack(seed, tall = 26) {
  const S = 30;
  const M = new VoxelModel(S, tall + 2, S);
  const rock = tideRock(11);
  const c0 = S / 2;
  for (let y = 0; y < tall; y++) {
    const t = y / tall;
    const bed = Math.floor((y + seed) / 4);
    const waist = 1 - Math.exp(-((y - 9) ** 2) / 14) * 0.24;
    const r = (12.4 * (1 - t ** 1.7 * 0.72) - hash3(bed, 2, 1, seed) * 1.8) * waist;
    const lx = (hash3(bed, 3, 1, seed) - 0.5) * 2 + t * t * (seed % 2 ? 4 : -3);
    const lz = (hash3(bed, 4, 1, seed) - 0.5) * 2;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c0 - lx;
      const dz = z + 0.5 - c0 - lz;
      const a = Math.atan2(dz, dx);
      const d = Math.hypot(dx, dz) / (r * (0.86 + 0.28 * vnoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, seed + bed)));
      if (d > 1 || (d < 0.5 && y < tall - 5)) continue;
      const ledge = d > 0.72 && (y + seed) % 4 === 3;
      const green = (ledge || y > tall - 3) && hash3(x >> 1, y, z >> 1, seed + 8) > 0.45;
      M.set(x, y, z, green ? J(WEED[hash3(x, y, z, seed) > 0.6 ? 3 : 2], x, y, z, seed, 0.1) : rock(x, y, z, seed, 0.25 + t * 0.5));
    }
  }
  return bundle([[M, 0.16, c0, 0, c0]]);
}

/** A shoulder of wet rock standing out of the cave's wall. `veins`: some have a seam of light in them. */
export const buildSeaOutcrop = (seed, veins = true) => outcrop(seed, { rock: tideRock(7), glow: 0x3fe0d0, glowHi: 0xc8fff6, cover: WEED[2], veins });
/** Clear blue-green crystal, as the sea caves grow it. */
export const buildSeaCrystal = (seed, shape = {}) => prismCluster(seed, { lo: 0x0b4a5c, mid: 0x1fa8b8, hi: 0x7af0e8, tip: 0xeafffc }, wetRock, shape);
/** Weed trailing over the edge of a ledge. */
export const buildWeedFall = (seed) => rootFall(seed, { from: 0x4a7a3a, to: 0x1c3a26, bud: 0x8ab04c, budHi: 0xa8c860, tip: 0x5a8a40, dull: true });

/** Dripstone built up from the floor: a tall one and its young, ringed as they grew, wet and pale at the tip. */
export function buildDripstone(seed) {
  const S = 26;
  const M = new VoxelModel(S, 34, S);
  const rng = new RNG(seed * 53 + 9);
  for (let k = 0; k < 5; k++) {
    const a = rng.range(0, 6.283);
    const out = k ? rng.range(5, 9) : 1;
    const h = k ? rng.range(7, 19) : rng.range(24, 32);
    const r0 = k ? rng.range(1.8, 3) : 4.4;
    const cx = 13 + Math.cos(a) * out;
    const cz = 13 + Math.sin(a) * out;
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const r = r0 * (1 - t) ** 0.7 + 0.5 + (y % 5 === 0 ? 0.45 : 0);
      for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > r) continue;
        M.set(x, y, z, J(mix(0x30464e, 0xa8c4c0, clamp(t * 0.8 + (y % 5 === 0 ? 0.18 : 0), 0, 1)), x, y, z, seed, 0.06));
      }
    }
  }
  blob(M, 13, 0, 13, 11, 2.6, 11, (x, y, z) => wetRock(x, y, z, seed, 0.3), seed, 0.6);
  return bundle([[M, 0.12, 13, 0.5, 13]]);
}

/* ------------------------------------------------------------ corals and sponges ------------------------------------------------------------ */

/** The colours corals come in, from the root to the living tip: [root, mid, hi, tip]. */
export const CORALS = [
  [0x0e4a50, 0x18908c, 0x32c8b4, 0x6ae8d4],
  [0x5a1838, 0xa83062, 0xe0628e, 0xf49ab8],
  [0x4a2a10, 0xb05a1a, 0xe08a30, 0xf4bc6a],
  [0x2a1c5c, 0x5640ac, 0x8468dc, 0xb0a0f4],
  [0x5c5238, 0xa89c70, 0xd0c8a0, 0xe8e2c4],
];

/** Staghorn coral: a thicket of forking branches, alight at their tips. */
export function buildStaghorn(seed, hue = 0, tall = 24) {
  const S = 34;
  const M = new VoxelModel(S, tall + 8, S);
  const rng = new RNG(seed * 71 + 5);
  const C = CORALS[hue];
  const grow = (x, y, z, dx, dy, dz, len, r, deep) => {
    const n = Math.ceil(len);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const h = clamp((y + dy * k) / tall, 0, 1);
      const end = deep === 0 && t > 0.8;
      const c = end ? (t > 0.9 ? C[3] : C[2]) : h < 0.4 ? mix(C[0], C[1], h / 0.4) : mix(C[1], C[2], (h - 0.4) / 0.6);
      ball(M, x + dx * k, y + dy * k, z + dz * k, Math.max(0.75, r * (1 - t * 0.3)), end ? c : (a, b, e) => shade(c, 0.86 + hash3(a, b, e, seed) * 0.28), end);
    }
    if (deep === 0) return;
    const kids = deep > 1 ? 3 : 2;
    const a0 = rng.range(0, 6.283);
    for (let k = 0; k < kids; k++) {
      const a = a0 + (k / kids) * 6.283 + rng.range(-0.4, 0.4);
      const lean = rng.range(0.4, 0.78);
      grow(x + dx * n, y + dy * n, z + dz * n, Math.cos(a) * lean, Math.sqrt(1 - lean * lean), Math.sin(a) * lean, len * rng.range(0.62, 0.86), r * 0.74, deep - 1);
    }
  };
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * 6.283 + rng.range(-0.5, 0.5);
    grow(17 + Math.cos(a) * 2.6, 0, 17 + Math.sin(a) * 2.6, Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4, tall * rng.range(0.28, 0.38), 1.9, 2);
  }
  blob(M, 17, 0, 17, 7, 2.4, 7, (x, y, z) => wetRock(x, y, z, seed, 0.4), seed, 0.6);
  return bundle([[M, 0.085, 17, 0.5, 17]]);
}

/** A sea fan: one flat sheet of lace, its ribs branching from a stalk, the net between them see-through. */
export function buildSeaFan(seed, hue = 1) {
  const Wd = 38;
  const H = 34;
  const M = new VoxelModel(Wd, H, 7);
  const C = CORALS[hue];
  const c0 = Wd / 2;
  for (let y = 4; y < H; y++) for (let x = 0; x < Wd; x++) {
    const dx = (x + 0.5 - c0) / 18;
    const dy = (y - 4) / 29;
    const r = Math.hypot(dx, dy - 0.02);
    const a = Math.atan2(dx, dy);
    const edge = 0.94 + Math.sin(a * 7 + seed) * 0.05;
    if (r > edge || Math.abs(a) > 1.45) continue;
    // Ribs that split in two as they go out, and rings of thread between them.
    const split = r < 0.3 ? 5 : r < 0.6 ? 10 : 20;
    const u = Math.abs(((a * split) / 1.6 + 100 + Math.sin(r * 9 + seed) * 0.3) % 1 - 0.5) * 2;
    const rib = u > 0.74 - (r < 0.3 ? 0.2 : 0);
    const ring = (r * 15 + Math.sin(a * 6) * 0.4) % 1 < 0.3;
    if (!rib && !ring) continue;
    const z = 3 + Math.round(Math.sin(a * 2.2 + seed) * 1.4 + Math.sin(r * 4) * 0.8);
    const tip = r > edge - 0.07;
    const c = tip ? C[3] : mix(rib ? C[1] : C[0], C[2], clamp(r + (rib ? 0.12 : 0), 0, 1));
    M.set(x, y, z, c, tip);
    if (rib && r < 0.7) M.set(x, y, z - 1, shade(c, 0.75));
  }
  for (let y = 0; y < 8; y++) ball(M, c0, y, 3, 1.6 - y * 0.08, shade(C[0], 1.2));
  blob(M, c0, 0, 3, 6, 2, 3.4, (x, y, z) => wetRock(x, y, z, seed, 0.4), seed, 0.5);
  return bundle([[M, 0.09, c0, 0.5, 3.5]]);
}

/** Tube sponges: open pipes standing in a clump, light down in their throats. */
export function buildTubeSponge(seed, hue = 3) {
  const S = 28;
  const M = new VoxelModel(S, 32, S);
  const rng = new RNG(seed * 37 + 11);
  const C = CORALS[hue];
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + rng.range(-0.3, 0.3);
    const out = k ? 3.4 + k * 0.85 : 0;
    const h = Math.floor(rng.range(11, 29) * (1 - k * 0.05));
    const R = rng.range(2.1, 3.1);
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const cx = 14 + Math.cos(a) * out * (0.6 + t * 0.6);
      const cz = 14 + Math.sin(a) * out * (0.6 + t * 0.6);
      const r = R * (0.74 + t * 0.3 + (y > h - 3 ? 0.12 : 0));
      for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d > r) continue;
        const bore = d < r - 1.15 && y > h - 6;
        if (bore && y > h - 5) {
          M.clear(x, y, z);
          continue;
        }
        const groove = Math.floor(Math.atan2(z - cz, x - cx) * 3.2 + 40) % 2;
        if (bore) M.set(x, y, z, C[3], true);
        else M.set(x, y, z, shade(mix(C[0], C[2], clamp(t * 0.95 + (y > h - 2 ? 0.2 : 0), 0, 1)), groove ? 0.86 : 1.06));
      }
    }
  }
  blob(M, 14, 0, 14, 9, 2.2, 9, (x, y, z) => wetRock(x, y, z, seed, 0.4), seed, 0.6);
  return bundle([[M, 0.095, 14, 0.5, 14]]);
}

/** Brain coral: a boulder of it, folded all over like its name. */
export function buildBrainCoral(seed, hue = 4) {
  const S = 26;
  const M = new VoxelModel(S, 17, S);
  const C = CORALS[hue];
  for (let z = 0; z < S; z++) for (let y = 0; y < 17; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot((x + 0.5 - 13) / 11.6, (y + 0.5 - 2) / 13, (z + 0.5 - 13) / 10.8);
    const a = vnoise(x * 0.34 + y * 0.2, z * 0.34 - y * 0.16, seed) * 9 + vnoise(x * 0.8, z * 0.8 + y * 0.5, seed + 4) * 1.6;
    const fold = Math.abs((a % 1) - 0.5) * 2;
    if (d > (fold > 0.42 ? 1 : 0.92) || d < 0.72) continue;
    M.set(x, y, z, fold > 0.42 ? mix(C[1], C[2], clamp(y / 15 + (fold - 0.4) * 0.5, 0, 1)) : shade(C[0], 0.6));
  }
  return bundle([[M, 0.11, 13, 1, 13]]);
}

/** A bed of anemones on a hump of rock: fringed discs, open, each arm a bead of light at its end. */
export function buildAnemoneBed(seed, hue = 0) {
  const S = 28;
  const M = new VoxelModel(S, 17, S);
  const rng = new RNG(seed * 19 + 3);
  blob(M, 14, 0, 14, 11, 4, 11, (x, y, z) => tideRock(3)(x, y, z, seed, 0.4), seed, 0.5);
  const C = CORALS[hue];
  const B = CORALS[(hue + 1 + (seed % 3)) % CORALS.length];
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + rng.range(-0.3, 0.3);
    const out = k ? 3 + k * 1.05 : 0;
    const cx = 14 + Math.cos(a) * out;
    const cz = 14 + Math.sin(a) * out;
    const y0 = Math.max(1, Math.round(4 - out * 0.36));
    const h = Math.round(rng.range(3, 6));
    const P = k % 3 === 1 ? B : C;
    for (let y = 0; y < h; y++) ball(M, cx, y0 + y, cz, 1.7 + (y === h - 1 ? 0.7 : 0), shade(mix(P[0], P[1], y / h), 1));
    const n = 11;
    for (let q = 0; q < n; q++) {
      const b = (q / n) * 6.283 + k;
      const rr = 2.2 + (q % 2) * 1.1;
      for (let j = 0; j < 4; j++) M.set(cx + Math.cos(b) * (1 + (rr * j) / 3), y0 + h + Math.round(Math.sin((j / 3) * 2) * 2), cz + Math.sin(b) * (1 + (rr * j) / 3), j === 3 ? P[3] : j === 2 ? P[2] : P[1], j >= 2);
    }
    M.set(cx, y0 + h, cz, P[3], true);
  }
  return bundle([[M, 0.085, 14, 0.5, 14]]);
}

/** Kelp: long ribbons from the bed, ruffled at the edge, on stalks with a float at each leaf. Rooted at y 0. */
export function buildKelp(seed, tall = 52) {
  const S = 22;
  const M = new VoxelModel(S, tall + 3, S);
  const rng = new RNG(seed * 97 + 13);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + rng.range(-0.3, 0.3);
    const h = tall * rng.range(0.6, 1);
    const ph = rng.range(0, 6.283);
    const face = rng.range(0, 3.14);
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const cx = 11 + Math.cos(a) * 3 * (1 - t * 0.4) + Math.sin(y * 0.13 + ph) * 2 * t;
      const cz = 11 + Math.sin(a) * 3 * (1 - t * 0.4) + Math.cos(y * 0.1 + ph) * 1.6 * t;
      M.set(cx, y, cz, shade(WEED[0], 1.2));
      if (y < 5) continue;
      const leaf = (y + k * 3) % 9;
      const s = Math.floor((y + k * 3) / 9) % 2 ? 1 : -1;
      const wide = Math.sin((leaf / 9) * Math.PI) * 4 + 0.8;
      for (let q = 0; q <= wide; q++) {
        const c = mix(WEED[1], WEED[3], clamp(t * 0.7 + (q / wide) * 0.4 - 0.1, 0, 1));
        M.set(cx + Math.cos(face) * q * s, y + (q > wide - 1 ? (y % 2) : 0), cz + Math.sin(face) * q * s, q === 0 ? shade(WEED[1], 0.8) : shade(c, 0.92 + (y % 3) * 0.06));
      }
      if (leaf === 0) ball(M, cx - Math.cos(face) * s, y, cz - Math.sin(face) * s, 1.1, 0xa8b45c);
    }
  }
  blob(M, 11, 0, 11, 5, 1.8, 5, (x, y, z) => wetRock(x, y, z, seed, 0.35), seed, 0.6);
  return bundle([[M, 0.1, 11, 0.5, 11]]);
}

/** A tuft of weed and grass-wrack, to break the line where rock meets floor. */
export function buildWrack(seed) {
  const M = new VoxelModel(24, 12, 24);
  for (let k = 0; k < 26; k++) {
    const a = hash3(k, 1, 1, seed) * 6.283;
    const r = 2 + hash3(k, 2, 1, seed) * 5;
    const h = 4 + hash3(k, 3, 1, seed) * 7;
    const lean = 0.2 + hash3(k, 4, 1, seed) * 0.5;
    for (let y = 0; y < h; y++) M.set(12 + Math.cos(a) * (r + y * lean), y - (y / h > 0.8 ? 1 : 0), 12 + Math.sin(a) * (r + y * lean), mix(WEED[1], WEED[3], clamp(y / h + (hash3(k, 5, 1, seed) - 0.5) * 0.5, 0, 1)));
  }
  return bundle([[M, 0.075, 12, 0, 12]]);
}

/* ------------------------------------------------------------ shells ------------------------------------------------------------ */

const SHELL = [0x6a6258, 0x94897a, 0xbcb09c, 0xdcd2bc, 0xf4ecda];
const PEARL = [0xb8d4e0, 0xdff2f8, 0xffffff];

/** A giant clam, gaping: two fluted shells with a rippled edge, a blue mantle between them and a pearl alight in it. */
export function buildGiantClam(seed) {
  const turn = 0.62 + (seed % 3) * 0.06;
  /** One shell: a shallow bowl hinged at the back, its rim thrown into five deep folds. */
  const half = (tag, up) => {
    const open = up ? turn : -0.12;
    const [c, s] = [Math.cos(open), Math.sin(open)];
    return {
      tag,
      hard: true,
      d(x, y, z) {
        // Into the shell's own frame: hinge at z -9, mouth to +z.
        const zz = z + 9;
        const yy = y - 7;
        const b = zz * c + yy * s;
        const a = (yy * c - zz * s) * (up ? 1 : -1);
        const r = Math.hypot(x / 12.4, (b - 8.6) / 10);
        const ang = Math.atan2(x, b + 3);
        const flute = Math.cos(ang * 9.5) * (0.5 + r * 1.1);
        const h = (1 - r * r) * 5.6 + flute * 0.62;
        const rim = 1 + Math.cos(ang * 9.5) * 0.07;
        return Math.max(Math.abs(a - h + 0.9) - 0.95, (r - rim) * 9);
      },
    };
  };
  const form = carveForm({
    K: 1, box: [-15, 15, -1, 24, -13, 15], blend: 0.8, core: 0x3a5a6a,
    shapes: [half('shell', false), half('shell', true), ell('mantle', [0, 7.4, 0.5], [10.4, 2.6, 8.2]), ell('pearl', [0, 10.4, 1.6], 2.7, { hard: true })],
    paint(q) {
      if (q.tag === 'pearl') return lit(toneAt(PEARL, 0.5 + q.ny * 0.5));
      if (q.tag === 'mantle') {
        const v = grain(q.x * 0.5, 1, q.z * 0.5, seed);
        if (v > 0.64) return lit(0x5ff0ff);
        return toneAt([0x123a6a, 0x1c5aa0, 0x2a86c8, 0x3cb8d8], 0.3 + v * 0.8 + q.ny * 0.1);
      }
      const ang = Math.atan2(q.x, q.z + 12);
      const groove = Math.cos(ang * 9.5);
      return toneAt(SHELL, 0.52 + groove * 0.24 + q.ny * 0.16 - (Math.abs(q.z * 1.1 + q.y * 0.3) % 3 < 0.7 ? 0.14 : 0));
    },
  });
  return cast(form, 0.1);
}

/** A nautilus of the old sea, turned to stone: a coil a hunter's height across, ribbed, standing in the rock it was found in. */
export function buildNautilus(seed) {
  const S = 44;
  const M = new VoxelModel(S, 44, 18);
  const cx = 21;
  const cy = 22;
  const at = (t) => {
    const a = t * 13.2 + 0.6;
    const r = 2 + t ** 1.5 * 15;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 9];
  };
  curveSolid(M, at, (t) => 1.2 + t ** 1.3 * 5.4, ({ x, y, z, t, d, r }) => {
    if (d > r) return null;
    if (t > 0.97 && d < r * 0.66) return 0x141c22;
    const rib = (t * 86) % 2 < 0.8;
    const face = d > r - 1.2;
    return J(face ? mix(0x5c6660, 0xc8c4ac, rib ? 0.75 : 0.35) : 0x707468, x, y, z, seed, 0.06);
  }, 260);
  blob(M, cx, 2, 9, 19, 9, 8, (x, y, z) => tideRock(4)(x, y, z, seed, 0.35), seed, 0.5);
  return bundle([[M, 0.1, cx, 1, 9]]);
}

/** Shells and a starfish on wet sand, flat enough to walk over. */
export function buildShellLitter(seed) {
  const M = new VoxelModel(28, 4, 28);
  const rng = new RNG(seed * 61 + 1);
  for (let k = 0; k < 2; k++) {
    const cx = rng.range(6, 22);
    const cz = rng.range(6, 22);
    const c = [0xe0562c, 0xb83a6a, 0xe89a30, 0x8a4ab0][(seed + k) % 4];
    const spin = rng.range(0, 6);
    for (let a = 0; a < 5; a++) for (let r = 0; r < 5; r += 0.5) {
      const b = spin + a * 1.2566;
      for (let w = -1; w <= 1; w++) if (Math.abs(w) < 1.6 - r * 0.28) M.set(cx + Math.cos(b) * r - Math.sin(b) * w, r < 3 && w === 0 ? 1 : 0, cz + Math.sin(b) * r + Math.cos(b) * w, w === 0 ? mix(c, 0xffe0b0, 0.45) : c);
    }
  }
  for (let k = 0; k < 9; k++) {
    const x = rng.range(3, 25);
    const z = rng.range(3, 25);
    const c = SHELL[2 + (k % 3)];
    if (k % 2) for (let q = 0; q < 3; q++) M.set(x + q, 0, z, shade(c, 1 - q * 0.12));
    else for (let q = 0; q < 6; q++) M.set(x + (q % 3), q === 4 ? 1 : 0, z + (q > 2 ? 1 : 0), q % 2 ? shade(c, 0.8) : c);
  }
  return bundle([[M, 0.07, 14, 0, 14]]);
}
