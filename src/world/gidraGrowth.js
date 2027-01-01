import { RNG, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { Cutter, arc, go, partsOf } from './cutKit.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { Sprout } from './plantKit.js';
import { TAU, along, blobby, limb, polar, shell, stonesRound } from './formKit.js';
import { BONES, longBone } from './boneKit.js';
import { DOME, mushroom } from './mushrooms.js';

/**
 * What grows and lies on Gidra besides its trees: crystal, bamboo, reef, basalt, bones, heather, termite hills, warm-spring
 * stone, and the litter under each wood. All of it stands in numbers, so each piece is small and is placed by instance.
 */

/* ------------------------------------------------ crystal ------------------------------------------------ */

const PRISM = { lilac: [0x6a4cc0, 0x9a80e8, 0xd6c8ff], rose: [0xa8489a, 0xd884c8, 0xffd0f2], ice: [0x3a78c0, 0x74b4ec, 0xd2f0ff] };

/** A cluster of crystals up out of cracked ground; `size` is about how high the tallest stands. */
export function buildPrisms(seed, hue = 'lilac', size = 1.6, n = 7) {
  const S = new Cutter();
  const G = new Cutter();
  const rng = new RNG(seed * 71 + 3);
  const P = PRISM[hue];
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    const out = k ? 0.16 + 0.3 * Math.sqrt(k / n) : 0;
    const len = size * (k ? 0.3 + rng.range(0, 0.44) : 1);
    const r = len * (k ? 0.13 : 0.15) + 0.03;
    const at = [Math.cos(a) * out * size, -0.12 * size, Math.sin(a) * out * size];
    const dir = [Math.cos(a) * (k ? 0.5 : 0.12), 1, Math.sin(a) * (k ? 0.5 : 0.12)];
    // One in three is lit from inside.
    (k % 3 === 1 ? G : S).crystal(at, dir, len, r, (t, side) => mix(mix(P[0], P[1], clamp(t * 1.5, 0, 1)), P[2], clamp(t * 1.4 - 0.5, 0, 1) * 0.8 + (side === 2 ? 0.16 : 0)), { seed: seed * 9 + k, bands: size > 4 ? 5 : 3, tip: P[2] });
  }
  for (let k = 0; k < Math.min(9, n + 2); k++) {
    const a = k * 2.1 + seed * 0.7;
    S.lump(polar(a, size * (0.3 + hash3(k, seed, 1, 81) * 0.22), 0.02), size * (0.06 + hash3(k, seed, 2, 81) * 0.06), k % 2 ? 0x8c80a8 : 0xb0a4cc, { n: 7, seed: seed + k });
  }
  return partsOf(S, G);
}

/** Splinters of crystal scattered like grass. */
export function buildShardGrass(seed) {
  const S = new Cutter();
  const G = new Cutter();
  for (let k = 0; k < 9; k++) {
    const a = k * 2.399 + seed;
    const r = Math.sqrt(k / 9) * 0.5;
    const P = [PRISM.lilac, PRISM.ice, PRISM.rose][(k + seed) % 3];
    (k % 4 === 0 ? G : S).prism(polar(a, r, -0.02), [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.14 + hash3(k, seed, 3, 82) * 0.26, 0.03, P[1], { sides: 4, turn: a, tip: P[2] });
  }
  return partsOf(S, G);
}

/* ------------------------------------------------ grasses and flowers ------------------------------------------------ */

/** A tuft of long blades. `tones` from root to tip; `seedHead` a colour for the ears on some. */
export function buildBlades(seed, { tones = [0x4a7a34, 0x86b84c], n = 16, h = [0.4, 0.8], spread = 0.34, w = 0.055, droop = -0.2, seedHead = null, wind = 0 } = {}) {
  const B = new Sprout();
  const rng = new RNG(seed * 37 + 11);
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    const r = Math.sqrt((k + 0.3) / n) * spread;
    const len = rng.range(h[0], h[1]);
    const yaw = wind ? rng.range(-0.5, 0.5) : a + rng.range(-0.5, 0.5);
    const tip = B.leaf({ at: polar(a, r, -0.03), yaw, up: 1.42, down: droop + rng.range(-0.2, 0.3), len, w: [w, w * 0.9, w * 0.45], color: (t) => shade(mix(tones[0], tones[1], t), 0.92 + (k % 3) * 0.08) });
    if (seedHead && k % 3 === 0) B.bud(tip, [Math.cos(yaw) * 0.6, 0.7, Math.sin(yaw) * 0.6], 0.2, 0.034, seedHead, { sides: 4, turn: a });
  }
  return [B.part('cover')];
}

/** Heather or gorse: a cushion of sprigs under a haze of small flowers. */
export function buildHeather(seed, head = [0x9a4aa4, 0xb868ba, 0xd898d4], leaf = [0x3e5232, 0x5a7044]) {
  const B = new Sprout();
  const rng = new RNG(seed * 41 + 2);
  for (let k = 0; k < 24; k++) {
    const a = k * 2.399 + seed;
    const r = Math.sqrt((k + 0.3) / 24) * 0.52;
    const h = 0.42 - r * 0.34 + rng.range(-0.05, 0.08);
    const [x, , z] = polar(a, r);
    const [lx, lz] = [Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36];
    B.add(x, z, -0.03, h * 0.62, 0.045, 0.045, leaf[k % 2], { yaw: a, lx: lx * 0.6, lz: lz * 0.6, cap: false });
    B.bud([x + lx * 0.5, h * 0.44, z + lz * 0.5], [lx, 1, lz], h * 0.6, 0.058, head[k % head.length], { sides: 4, turn: a });
  }
  return [B.part('cover')];
}

/** A scatter on the ground: fallen petals or leaves, each a turned quad lying flat. */
export function buildLitter(seed, tones, { n = 26, r = 1.1, size = 0.075 } = {}) {
  const B = new Sprout();
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    const d = Math.sqrt((k + 0.5) / n) * r;
    const y = 0.02 + hash3(k, seed, 1, 83) * 0.03;
    const q = hash3(k, seed, 2, 83) * TAU;
    const s = size * (0.7 + hash3(k, seed, 3, 83) * 0.7);
    const p = (b, l) => [Math.cos(a) * d + Math.cos(q + b) * s * l, y + Math.sin(b + k) * 0.012, Math.sin(a) * d + Math.sin(q + b) * s * l];
    B.quad(p(0, 1.3), p(4.71, 0.8), p(3.14, 1.3), p(1.57, 0.8), [0, 1, 0], tones[k % tones.length], [1.06, 0.94, 0.9, 1]);
  }
  return [B.part('cover')];
}

/** A low flower that glows, for the dark under the caps and the ground between crystals. */
export function buildGlowBloom(seed, color = 0x7affea, leaf = 0x3a3a7c) {
  const B = new Sprout();
  const G = new Sprout();
  for (let k = 0; k < 6; k++) {
    const a = k * 2.399 + seed;
    const [x, , z] = polar(a, Math.sqrt(k / 6) * 0.4);
    const h = 0.24 + hash3(k, seed, 1, 84) * 0.34;
    B.add(x, z, -0.03, h, 0.03, 0.03, leaf, { yaw: a, lx: Math.cos(a) * 0.09, lz: Math.sin(a) * 0.09, cap: false });
    B.leaf({ at: [x, 0, z], yaw: a + 1, up: 0.9, down: -0.2, len: 0.3, w: [0.08, 0.07, 0.03], color: (t) => shade(leaf, 0.9 + t * 0.6) });
    G.bell([x + Math.cos(a) * 0.09, h + 0.04, z + Math.sin(a) * 0.09], [Math.cos(a) * 0.3, -1, Math.sin(a) * 0.3], 0.13, 0.055, color, { turn: a });
  }
  return [B.part('cover'), G.part('glow')];
}

/** Small lit mushrooms in a ring. */
export function buildGlowCaps(seed, P = [0x1a7c8c, 0x38c8cc, 0xa6fff2]) {
  const [B, G] = [new Joiner(seed * 7), new Joiner(seed * 7 + 1)];
  for (let k = 0; k < 5; k++) {
    const a = k * 2.399 + seed;
    const r = 0.1 + hash3(k, seed, 1, 85) * 0.17;
    const [x, , z] = polar(a, 0.12 + Math.sqrt(k / 5) * 0.46);
    mushroom(B, G, [x, z], { h: 0.16 + hash3(k, seed, 2, 85) * 0.42, r, tall: r * 0.8, stalk: 0.035, line: DOME, P, gill: P[2], seed: seed * 3 + k, sides: 8, warts: 3, freckles: true, lit: k % 2 === 0, ring: false, lean: 0.06 });
  }
  return pieces(B, G);
}

/* ------------------------------------------------ bamboo ------------------------------------------------ */

/** A stand of bamboo, `h` high: jointed canes, a few leaning, leaves at their tops. */
export function buildBamboo(seed, h = 6, n = 9) {
  const S = new Cutter();
  const rng = new RNG(seed * 59 + 7);
  const C = [0x4e8a3a, 0x6aa64a, 0x8cc060, 0xa8a84e];
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    const r = Math.sqrt((k + 0.2) / n) * 0.95;
    const H = h * rng.range(0.66, 1.06);
    const lean = rng.range(0.03, 0.17);
    const c = C[k % 4];
    const foot = polar(a, r, -0.05);
    const at = (t) => [foot[0] + Math.cos(a) * lean * H * t * t, t * H, foot[2] + Math.sin(a) * lean * H * t * t];
    const joints = 6;
    for (let j = 0; j < joints; j++) {
      const [p, q] = [at(j / joints), at((j + 0.96) / joints)];
      const w = 0.085 * (1 - (j / joints) * 0.55);
      S.stem([p, q], w * 1.7, shade(c, 0.84 + (j % 2) * 0.12 + j * 0.02), { w1: w * 1.6, yaw: a, foot: j ? 0.94 : 0.6 });
      S.add(q[0], q[2], q[1] - 0.02, q[1] + 0.05, w * 2.3, w * 2.3, shade(c, 1.24), { yaw: a, foot: 1 });
      if (j < 3) continue;
      for (let b = 0; b < 3; b++) {
        const y = a + b * 2.2 + j;
        for (let m = 0; m < 2; m++) S.leaf({ at: go(q, [Math.cos(y), 0.3, Math.sin(y)], 0.1 + m * 0.22), yaw: y + (m - 0.5) * 0.7, up: 0.35, down: -1.0, len: rng.range(0.55, 0.85), w: [0.07, 0.13, 0.05], color: (t) => shade(C[(k + b) % 3], 0.94 + t * 0.34) });
      }
    }
  }
  const parts = partsOf(S);
  return parts;
}

/* ------------------------------------------------ stone ------------------------------------------------ */

/** A standing rock worn by rain into ribs and waists, moss on its shoulders: the small kin of the jade towers. */
export function buildKarstRock(seed, h = 2.4, { rock = [0x7c857c, 0xa4aca0, 0xc4cabc], moss = [0x3f7a3c, 0x5c9a48] } = {}) {
  const B = new Joiner(seed * 23 + 1);
  const rng = new RNG(seed * 23 + 1);
  const R = h * 0.34;
  const ph = rng.range(0, 6);
  const at = (t) => [Math.sin(t * 2.6 + ph) * h * 0.06, t * h - 0.15, Math.cos(t * 2.1 + ph) * h * 0.06];
  limb(B, along(at, 9), (t, q) => R * (1 - t * 0.35 + Math.sin(t * 9 + ph) * 0.13 - Math.max(0, t - 0.82) * 2.6) * (1 + Math.sin(q * 4 + ph) * 0.15 + Math.sin(q * 9 + t * 3) * 0.06), null, {
    sides: 15, stuff: SKIN.STONE, smooth: 0.5, capB: moss[1],
    paint: (t, q, k, j) => {
      const c = mix(rock[0], rock[2], clamp(0.3 + t * 0.5 + (hash3(j, k, seed, 86) - 0.5) * 0.6, 0, 1));
      return t > 0.84 || (k % 3 === 1 && hash3(j >> 1, k, seed, 87) > 0.42) ? mix(c, moss[(j + k) % 2], 0.82) : c;
    },
  });
  for (let k = 0; k < 10; k++) {
    const a = k * 2.3 + seed;
    B.of(SKIN.LEAF).leaf({ at: go(at(0.97), polar(a, R * 0.3), 1), yaw: a, up: 0.9, down: -0.9, len: h * 0.22, w: [0.07, 0.08, 0.03], color: moss[k % 2] });
  }
  stonesRound(B, R * 1.5, 7, h * 0.09, rock, seed);
  return pieces(B);
}

/** A huddle of six-sided basalt columns, broken off at their own heights. `h` is the tallest. */
export function buildBasalt(seed, h = 2, n = 12, { turf = false } = {}) {
  const S = new Cutter();
  const rad = 0.42;
  const cells = [];
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    const x = rad * 1.74 * (q + r / 2);
    const z = rad * 1.51 * r;
    cells.push([x, z, Math.hypot(x, z) + hash3(q, r, seed, 88) * 0.5]);
  }
  cells.sort((a, b) => a[2] - b[2]);
  cells.slice(0, n).forEach(([x, z, d], k) => {
    const top = Math.max(0.16, h * (1 - (d / 2.6) * 0.7) * (0.66 + hash3(k, seed, 1, 88) * 0.44));
    const hex = Array.from({ length: 6 }, (_, j) => [x + Math.cos((j + 0.5) * (TAU / 6)) * rad * 0.97, z + Math.sin((j + 0.5) * (TAU / 6)) * rad * 0.97]);
    const c = mix(0x474d58, 0x6c737e, hash3(k, seed, 2, 88));
    let y = -0.3;
    // Each stands in drums, with a joint between.
    while (y < top - 0.05) {
      const y1 = Math.min(top, y + 0.55 + hash3(k, Math.round(y * 9), seed, 89) * 0.6);
      S.slab(hex, y, y1, y1 >= top - 0.05 ? (turf && k % 3 ? 0x6c8c44 : shade(c, 1.34)) : shade(c, 0.7), (j) => shade(c, [1.1, 0.84, 0.7, 0.8, 1, 1.18][j % 6]), { bevel: 0.04 });
      y = y1 >= top - 0.05 ? top : y1;
    }
  });
  return partsOf(S);
}

/** Granite in slabs, one on another, none quite square to the next. */
export function buildTor(seed, n = 5, w = 1.8, { rock = [0x8a8688, 0xa8a4a2, 0xc4c0ba], moss = 0x7c8c4c, lean = 0.12 } = {}) {
  const B = new Joiner(seed * 31 + 5);
  const rng = new RNG(seed * 31 + 5);
  let y = -0.25;
  let [x, z] = [0, 0];
  for (let k = 0; k < n; k++) {
    const r = w * (1 - (k / n) * 0.36) * rng.range(0.82, 1.12);
    const t = w * rng.range(0.3, 0.52);
    const turn = rng.range(0, TAU);
    blobby(B, [x, y + t / 2, z], [r, t * 0.62, r * rng.range(0.66, 0.9)], null, {
      sides: 13, rows: 6, spin: turn, smooth: 0.55, stuff: SKIN.STONE,
      bump: (d) => Math.min(1.12, 0.84 / Math.max(0.62, Math.abs(d[1]))) * (1 + Math.sin(d[0] * 6 + k) * 0.05),
      paint: (i, j, p) => {
        const c = mix(rock[0], rock[2], clamp(j / 6 + (hash3(i, j, seed + k, 90) - 0.5) * 0.5, 0, 1));
        return j >= 5 && hash3(i, k, seed, 91) > 0.5 ? mix(c, moss, 0.6) : j < 2 ? shade(c, 0.74) : c;
      },
    });
    y += t * 0.94;
    x += rng.range(-1, 1) * w * lean;
    z += rng.range(-1, 1) * w * lean;
  }
  stonesRound(B, w * 1.2, 8, w * 0.15, rock, seed);
  return pieces(B);
}

/** A boulder balanced on a stalk of rock the sand has worn through. */
export const buildBalanced = (seed) => {
  const B = new Joiner(seed * 43 + 1);
  const R = [0xa86a3c, 0xcc8e54, 0xe8b27a];
  const bed = (y) => Math.sin(y * 9 + seed) * 0.5 + 0.5;
  limb(B, along((t) => [0, t * 1.9 - 0.2, 0], 8), (t, q) => (0.95 - t * 0.55 + Math.sin(t * 8) * 0.05) * (1 + Math.sin(q * 3 + seed) * 0.1), null, { sides: 12, smooth: 0.5, paint: (t, q, k, j) => shade(mix(R[0], R[2], bed(t * 1.9)), 0.9 + hash3(j, k, seed, 92) * 0.2) });
  blobby(B, [0.1, 2.75, 0.05], [1.65, 1.15, 1.35], null, { sides: 15, rows: 9, smooth: 0.5, bump: (d) => 1 + Math.sin(d[0] * 4 + seed) * 0.07 + Math.sin(d[1] * 11) * 0.025, paint: (i, j, p) => shade(mix(R[0], R[2], bed(p[1])), 0.88 + hash3(i, j, seed, 93) * 0.2 + (j > 6 ? 0.06 : 0)) });
  stonesRound(B, 1.25, 7, 0.26, R, seed);
  return pieces(B);
};

/** A termite hill, taller than a hunter. */
export function buildTermites(seed) {
  const B = new Joiner(seed * 47 + 1);
  const C = [0x8e5630, 0xb47444, 0xd09a64];
  for (let k = 0; k < 4; k++) {
    const a = k * 2.2 + seed;
    const h = [2.3, 1.5, 1.1, 0.7][k] * (0.85 + hash3(k, seed, 1, 94) * 0.3);
    const p = polar(a, k ? 0.42 : 0, 0);
    limb(B, along((t) => [p[0] + Math.sin(t * 3 + k) * 0.08, t * h - 0.1, p[2] + Math.cos(t * 2 + k) * 0.08], 7), (t, q) => (k ? 0.34 : 0.52) * (1.15 - t * 0.95) * (1 + Math.sin(q * 5 + k + t * 4) * 0.16), null, { sides: 11, smooth: 0.6, capB: C[1], stuff: SKIN.CLAY, paint: (t, q, i, j) => shade(mix(C[0], C[2], t * 0.6 + Math.sin(q * 5 + k) * 0.2 + 0.2), 0.9 + hash3(i, j, seed, 95) * 0.2) });
  }
  stonesRound(B, 0.8, 6, 0.12, C, seed, { stuff: SKIN.CLAY });
  return pieces(B);
}

/** A warm-spring cone: basins one over another with water the colour of the sky in each. */
export function buildSinter(seed, h = 1.1) {
  const B = new Joiner(seed * 61 + 1);
  const G = new Joiner(seed * 61 + 2);
  const C = [0xd8b48a, 0xf0dcb8, 0xfffaf0];
  const n = 3;
  for (let k = 0; k < n; k++) {
    const r = h * (1.25 - k * 0.36);
    const y = (k / n) * h;
    const o = polar(seed + k * 2, h * 0.12 * k);
    const row = [[1.04, -0.12], [1.0, 0.1], [1.05, 0.26], [1.0, 0.33], [0.9, 0.3], [0.84, 0.22]];
    shell(B, 18, 5, (i, j) => {
      const a = (i / 18) * TAU;
      const w = r * row[j][0] * (1 + Math.sin(a * 5 + seed + k) * 0.06 + Math.sin(a * 9) * 0.03);
      return [o[0] + Math.cos(a) * w, y + row[j][1] * h, o[2] + Math.sin(a) * w];
    }, null, { wrap: true, stuff: SKIN.STONE, smooth: 0.7, paint: (i, j) => shade(mix(C[0], C[2], j / 4), (i % 3 ? 1 : 0.92)) });
    G.face(Array.from({ length: 18 }, (_, i) => go([o[0], y + 0.235 * h, o[2]], polar((i / 18) * TAU, r * 0.87), 1)), [0, 1, 0], k % 2 ? 0x56c4cc : 0x3aa8c4, { stuff: SKIN.BARE });
  }
  return pieces(B, G);
}

/* ------------------------------------------------ bones ------------------------------------------------ */

/** A rib, a vertebra or a tusk standing out of the sand, all too big. */
export function buildGreatBone(seed, kind = 'rib') {
  const B = new Joiner(seed * 73 + 1);
  const rng = new RNG(seed * 73 + 1);
  const old = BONES.old;
  const tone = (t, q, k, j) => mix(mix(old.lo, old.hi, Math.cos(q) * 0.4 + 0.5), 0x8c8a70, Math.max(0, 0.22 - t) * 2.4 + (hash3(j, k, seed, 96) > 0.86 ? 0.3 : 0));
  if (kind === 'rib') {
    const h = rng.range(2.8, 4.6);
    limb(B, arc([-0.4, -0.5, 0], [0.2, h * 1.1, 0.1], [h * 0.52, h * 0.86, 0], 10), (t, q) => 0.27 * (1 - t * 0.72) * (1 + Math.abs(Math.cos(q)) * 0.3), null, { sides: 8, stuff: SKIN.BONE ?? SKIN.STONE, paint: tone, capB: old.hi });
  } else if (kind === 'tusk') {
    const h = rng.range(2.4, 3.6);
    limb(B, arc([0, -0.4, 0], [0.9, h * 0.5, 0.2], [0.5, h, 0.1], 10), (t) => 0.3 * (1 - t) ** 0.7 + 0.02, null, { sides: 9, stuff: SKIN.STONE, paint: tone });
  } else if (kind === 'spine') {
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * 0.82;
      const y = 0.28 - Math.abs(k - 3) * 0.05;
      blobby(B, [x, y, Math.sin(k * 0.7) * 0.2], [0.4, 0.42, 0.44], null, { sides: 9, rows: 5, smooth: 0.6, paint: (i, j) => mix(old.lo, old.hi, j / 5 + (i % 2) * 0.1) });
      limb(B, [[x, y + 0.3, Math.sin(k * 0.7) * 0.2], [x + 0.22, y + 0.95 - Math.abs(k - 3) * 0.07, Math.sin(k * 0.7) * 0.2]], (t) => 0.14 * (1 - t * 0.7), null, { sides: 5, paint: tone });
      for (const s of [-1, 1]) limb(B, [[x, y + 0.1, s * 0.3], [x - 0.1, y, s * 0.95]], (t) => 0.13 * (1 - t * 0.6), null, { sides: 5, paint: tone });
    }
  } else {
    const C = new Cutter();
    for (let k = 0; k < 6; k++) {
      const a = k * 1.9 + seed;
      const p = polar(a, 0.2 + k * 0.14, 0.09);
      longBone(C, p, go(p, polar(a + 1.2, 0.8 + (k % 3) * 0.3, 0.03), 1), 0.07 + (k % 2) * 0.03, { bone: old, seed: seed + k });
    }
    return partsOf(C);
  }
  return pieces(B);
}

/* ------------------------------------------------ reef ------------------------------------------------ */

const REEF = { rose: [0xd8607c, 0xf492a4, 0xffd0d0], flame: [0xd8662c, 0xf89a4c, 0xffd69a], violet: [0x8a4ab0, 0xb87ad8, 0xe6c0fa], white: [0xd8c8bc, 0xf2e8dc, 0xffffff], sea: [0x2a9a90, 0x58c8b4, 0xb6f4e0] };

/** Stone coral left standing by the tide: `branch`, `fan`, `brain` or `pipes`, `h` high. */
export function buildCoral(seed, kind = 'branch', hue = 'rose', h = 1.3) {
  const B = new Joiner(seed * 83 + kind.length);
  const rng = new RNG(seed * 83 + kind.length);
  const P = REEF[hue];
  const tone = (t, q = 0) => mix(mix(P[0], P[1], clamp(t * 1.7, 0, 1)), P[2], clamp(t * 1.6 - 0.66, 0, 1) + Math.cos(q) * 0.06);
  if (kind === 'branch') {
    const grow = (p, dir, len, r, deep, t0) => {
      const e = go(p, dir, len);
      const mid = go(go(p, dir, len * 0.5), [rng.range(-1, 1), 0.2, rng.range(-1, 1)], len * 0.1);
      limb(B, [p, mid, e], (t) => r * (1 - t * 0.34), null, { sides: 6, smooth: 0.8, stuff: SKIN.STONE, capB: deep ? null : P[2], paint: (t, q) => tone(t0 + t * 0.34, q) });
      if (!deep) return;
      const n = deep > 1 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + rng.range(-0.5, 0.5);
        const d = [dir[0] * 0.7 + Math.cos(a) * 0.6, Math.max(0.35, dir[1]), dir[2] * 0.7 + Math.sin(a) * 0.6];
        const l = Math.hypot(...d);
        grow(e, d.map((v) => v / l), len * rng.range(0.6, 0.86), r * 0.66, deep - 1, t0 + 0.3);
      }
    };
    grow([0, -0.1, 0], [0, 1, 0], h * 0.36, h * 0.11, 2, 0);
    grow([0.1, -0.1, 0.1], [0.7, 0.7, 0.14], h * 0.3, h * 0.08, 1, 0.1);
    grow([-0.1, -0.1, 0], [-0.6, 0.76, -0.26], h * 0.3, h * 0.08, 1, 0.1);
  } else if (kind === 'fan') {
    for (let f = 0; f < 2; f++) {
      const turn = f * 1.2 + seed;
      const H = h * (f ? 0.66 : 1);
      const at = (i, j) => {
        const a = (i / 12 - 0.5) * 2.5;
        const r = H * (0.14 + (j / 6) * (0.86 + Math.sin(i * 1.9 + seed) * 0.08));
        const x = Math.sin(a) * r;
        const w = Math.sin(i * 1.1 + j * 0.5) * 0.05 * H;
        return [Math.cos(turn) * x - Math.sin(turn) * w, Math.cos(a) * r - 0.06, Math.sin(turn) * x + Math.cos(turn) * w];
      };
      for (const side of [1, -1]) shell(B, 12, 6, at, (i, j) => (hash3(i, j, seed, 97) < 0.14 && j > 1 ? null : 0xffffff), { side, smooth: 0.5, stuff: SKIN.STONE, paint: (i, j) => shade(tone(j / 6), i % 2 ? 0.84 : 1.04) });
    }
  } else if (kind === 'brain') {
    blobby(B, [0, h * 0.24, 0], [h * 0.72, h * 0.52, h * 0.66], null, { sides: 20, rows: 9, smooth: 0.6, from: 0.24, bump: (d) => 1 + Math.sin(d[0] * 13 + Math.sin(d[2] * 9) * 2 + seed) * 0.055, paint: (i, j, p) => tone(0.2 + clamp(Math.sin((p[0] / h) * 18 + Math.sin((p[2] / h) * 12) * 2 + seed) * 0.4 + 0.4, 0, 1) * 0.66) });
  } else {
    for (let k = 0; k < 9; k++) {
      const a = k * 2.399 + seed;
      const p = polar(a, Math.sqrt(k / 9) * h * 0.4, -0.08);
      const H = h * (1 - (k / 9) * 0.6) * rng.range(0.8, 1.1);
      const r = h * 0.1 * rng.range(0.85, 1.2);
      limb(B, [p, go(p, [Math.cos(a) * 0.1, 1, Math.sin(a) * 0.1], H * 0.6), go(p, [Math.cos(a) * 0.22, 1, Math.sin(a) * 0.22], H)], (t) => r * (0.8 + t * 0.34), null, { sides: 9, smooth: 0.8, stuff: SKIN.STONE, capB: shade(P[0], 0.45), paint: (t, q) => tone(t * 0.9, q) });
    }
  }
  return pieces(B);
}

/** A shell big enough to sit in. */
export function buildConch(seed) {
  const B = new Joiner(seed * 89 + 1);
  const P = [0xe8a07c, 0xf8d2b4, 0xfff4e6];
  const at = (t) => {
    const a = t * TAU * 3 + seed;
    const r = 0.52 * (1 - t) ** 1.2;
    return [Math.cos(a) * r + t * 1.1 - 0.4, 0.46 * (1 - t) + 0.16, Math.sin(a) * r];
  };
  limb(B, along(at, 34), (t) => 0.46 * (1 - t) ** 0.9 + 0.03, null, { sides: 9, smooth: 0.8, stuff: SKIN.CLAY, capA: 0xf08a86, paint: (t, q, k) => shade(mix(P[0], P[2], (Math.cos(q) * 0.5 + 0.5) * 0.7 + (k % 4 ? 0.2 : 0)), 0.94 + (k % 2) * 0.08) });
  return pieces(B);
}
