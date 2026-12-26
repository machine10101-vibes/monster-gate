import { SKIN, pieces, trio } from './dwarfKit.js';
import { TAU, UP, along, bedded, between, clamp, cross, go, hash3, lerp3, limb, mix, noise3, polar, shade, shell, shoulder, stonesRound, sub, unit, vnoise } from './formKit.js';
import { WEED, crust, curve, moss, roundAt, starfish, strand, tuft, weed } from './drownedKit.js';

/**
 * What grows and lies in the sea caves: the Drowned Grotto (src/world/tideDen.js) and the Sunken Belfry
 * (src/world/bellwardenDen.js) are both dressed with these. Wet rock with its tide line, corals, sponges, anemones,
 * clams, kelp and weed. Metres, y up; every piece is shaped by its seed alone.
 */

/** Wet black rock from its joints to where the tide has worn it, and its broken stones. */
const ROCK = { lo: 0x24343c, mid: 0x44585f, hi: 0x72898d };
const STONES = [0x3c4f57, 0x4d626a, 0x2f4048, 0x5e757b];
const SHELL = [0x8a7e6e, 0xb6a992, 0xd8ccb4, 0xf2e8d6];
const lerp = (a, b, t) => a + (b - a) * t;
const luck = (seed, salt) => (a, b = 0) => hash3(a, b, seed, salt);
/** A tone of wet rock from its joints (0) to its worn edges (1). */
const wet = (t) => (t < 0.5 ? mix(ROCK.lo, ROCK.mid, t * 2) : mix(ROCK.mid, ROCK.hi, t * 2 - 1));

/** The stone a thing has taken hold of: a low hump of wet rock `r` [x, z] across, weed and a few barnacles at its hem. */
function foothold(K, r, h, seed, { weeds = 2, shells = 3, at = [0, 0] } = {}) {
  const [rx, rz] = typeof r === 'number' ? [r, r] : r;
  K.of(SKIN.STONE).next().mound(at[0], at[1], [rx, rz], h, [wet(0.36), wet(0.5), wet(0.62)], { seed, rings: 3, sides: 11, rough: 0.3, y: -0.03, shape: (t) => 1 - t ** 3 });
  stonesRound(K, rx * 0.94, 5, Math.min(rx, rz) * 0.22, STONES, seed, { at: [at[0], 0, at[1]], squash: rz / rx, spread: 0.12, tall: 0.7 });
  for (let k = 0; k < weeds; k++) {
    const a = (k / weeds) * TAU + seed * 1.7;
    tuft(K, [at[0] + Math.cos(a) * rx * 0.74, h * 0.35, at[1] + Math.sin(a) * rz * 0.74], { n: 4, len: 0.3 + r0(seed, k) * 0.14, w: 0.06, seed: seed * 5 + k, from: a - 1.1, to: a + 1.1 });
  }
  if (shells) crust(K, (a, b) => [[at[0] + Math.cos(a * TAU) * rx * (0.55 + b * 0.2), h * (0.74 - b * 0.16), at[1] + Math.sin(a * TAU) * rz * (0.55 + b * 0.2)], [Math.cos(a * TAU) * 0.4, 1, Math.sin(a * TAU) * 0.4]], shells, 0.045, seed);
}
const r0 = (seed, k) => hash3(k, seed, 3, 700);

/* ------------------------------------------------------------ rock ------------------------------------------------------------ */

/** Tones for beds of wet rock, `line` metres up the height the tide reaches: weed-stained below it, crusted at it, bare above. */
const bedTone = (y, v, line) => (y < line - 0.35 ? mix(wet(0.2 + v * 0.35), 0x2c4c34, 0.4 + v * 0.3) : y < line + 0.25 ? mix(wet(0.6), 0xa9a48e, 0.35 + v * 0.3) : wet(0.3 + v * 0.55));

/** A stack of rock standing out of the water, undercut by it, barnacled at the tide line, weed on its ledges. */
export function buildSeaStack(seed, tall = 26) {
  const [K] = trio(seed);
  const h = tall * 0.16 - 0.2;
  const s = luck(seed, 701);
  const line = 1.75;
  const beds = [];
  for (let k = 0, y = 0; y < h + 1; k++) {
    const t = 0.32 + s(k, 1) * 0.4;
    beds.push([t, (k % 2 ? 0.1 : -0.08) + (s(k, 2) - 0.5) * 0.2, bedTone(y, s(k, 3), line)]);
    y += t;
  }
  const [lx, lz] = [seed % 2 ? 0.5 : -0.4, (s(9) - 0.5) * 0.4];
  const R = (q, y) => {
    const t = y / h;
    const waist = 1 - Math.exp(-(((y - 1.35) / 0.55) ** 2)) * 0.2;
    // (It leans: farther out on one side the higher it goes.)
    return 1.72 * (1 - t ** 1.7 * 0.68) * waist * (0.84 + 0.3 * vnoise(Math.cos(q) * 1.6 + 5, Math.sin(q) * 1.6 + 5 + y * 0.3, seed)) + (Math.cos(q) * lx + Math.sin(q) * lz) * t * t;
  };
  K.of(SKIN.STONE);
  const { spot, nu, rows } = bedded(K, seed, { h, R, beds, nu: 15, top: mix(ROCK.mid, WEED[0], 0.55), tops: wet(0.78), rough: 0.26, lap: 0.09, crown: 0.16, smooth: 0.2 });
  // Weed over its lips, moss on its ledges and its crown, barnacles where the water stands.
  rows.forEach((w, j) => {
    if (!rows[j + 1]?.foot) return;
    for (let i = 0; i < nu; i++) {
      const v = hash3(i, j, seed, 702);
      if (v < 0.66) continue;
      const p = spot(i + 0.5, j);
      const q = ((i + 0.5) / nu) * TAU;
      const out = [Math.cos(q), 0, Math.sin(q)];
      if (v > 0.88) weed(K, go(p, UP, 0.03), { n: 4, len: 0.42 + v * 0.3, w: 0.1, wide: 0.42, side: [-out[2], 0, out[0]], out, seed: seed * 31 + i + j * 17 });
      else moss(K, go(p, out, -0.1), 0.2 + (v - 0.66) * 0.9, seed * 7 + i + j * 13, 0.08);
    }
  });
  moss(K, [lx, h + 0.12, lz], 0.52, seed, 0.12);
  crust(K, (a, b) => {
    const i = a * nu;
    const j = rows.findIndex((w) => w.y > line - 0.4 + b * 0.8);
    const p = spot(i, j + 0.4);
    const q = (i / nu) * TAU;
    return [p, [Math.cos(q), 0.1, Math.sin(q)]];
  }, 22, 0.06, seed);
  stonesRound(K, 1.75, 6, 0.3, STONES, seed, { spread: 0.16 });
  return pieces(K);
}

/** A shoulder of wet rock standing out of the cave's wall. `veins`: some have a seam of light in them. */
export function buildSeaOutcrop(seed, veins = true) {
  const [K, G] = trio(seed);
  shoulder(K, G, seed, {
    bed: (k, v) => bedTone(k * 0.55, v, 1.2), top: wet(0.62), ledge: wet(0.82), stones: STONES, lip: 0x0c2024,
    light: veins && seed % 3 !== 1 ? (t) => mix(0x1f8c88, 0xa8fff0, Math.sin(t * Math.PI)) : null,
  });
  const s = luck(seed, 703);
  const h = (17.5 + hash3(seed, 1, 2, 3) * 15) * 0.17;
  for (let k = 0; k < 6; k++) moss(K, [(s(k, 4) - 0.5) * 1.5, h + 0.04 + s(k, 5) * 0.08, -0.36 + s(k, 6) * 0.5], 0.2 + s(k, 7) * 0.2, seed * 5 + k, 0.1);
  // Weed trailing from its brow and about its foot.
  for (let k = 0; k < 5; k++) {
    const q = 0.4 + (k / 4) * 2.3 + (s(k, 1) - 0.5) * 0.3;
    const y = 1.1 + s(k, 2) * 1.2;
    const r = 1.5 - y * 0.22;
    const out = [Math.cos(q), 0, Math.sin(q)];
    weed(K, [Math.cos(q) * r, y, -0.5 + Math.sin(q) * r * 0.95], { n: 4, len: 0.6 + s(k, 3) * 0.4, w: 0.11, wide: 0.5, side: [-out[2], 0, out[0]], out, seed: seed * 9 + k, off: 0.1 });
  }
  for (let k = 0; k < 4; k++) tuft(K, polar(0.5 + k * 0.7, 1.52, 0.02).map((v, i) => (i === 2 ? v - 0.5 : v)), { n: 5, len: 0.42, w: 0.08, seed: seed * 4 + k, from: k * 0.7, to: 1 + k * 0.7 });
  return pieces(K, G);
}

/** Clear blue-green crystal, as the sea caves grow it: `n` large ones, the highest `tall` (in tenths of a metre). */
export function buildSeaCrystal(seed, { n = 6, tall = 26 } = {}) {
  const [K, G] = trio(seed);
  const s = luck(seed, 704);
  foothold(K, 0.92, 0.2, seed, { weeds: 1, shells: 4 });
  const tone = (t) => (t < 0.5 ? mix(0x0b4a5c, 0x1fa8b8, t * 2) : mix(0x1fa8b8, 0xa8fff4, t * 2 - 1));
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + s(k, 1) * 0.6;
    const o = k ? 0.2 + s(k, 2) * 0.38 : 0;
    const len = (k ? 0.36 + s(k, 3) * 0.42 : 1) * tall * 0.112;
    const lean = k ? 0.3 + s(k, 4) * 0.42 : 0.05;
    const d = unit([Math.cos(a) * lean, 1, Math.sin(a) * lean]);
    const r = 0.13 + len * 0.075;
    const p = polar(a, o, 0.04);
    K.of(SKIN.ICE).next().crystal(p, d, len, r, tone, { sides: 6, bands: 2, seed: seed * 7 + k, shoulder: 0.76, neck: 0.92, foot: 0.8 });
    // A light far down in it that shows along two of its edges.
    const u = unit(cross(d, [0, 0, 1]));
    for (const q of [0.6, 3.4]) {
      const e = go(go([0, 0, 0], u, Math.cos(q + k)), cross(d, u), Math.sin(q + k));
      G.line([go(go(p, d, len * 0.14), e, r * 0.86), go(go(p, d, len * 0.66), e, r * 0.94)], (t) => 0.018 * (1 - t * 0.6), (t) => mix(0x2fd8d8, 0xdcfffa, t), { sides: 3, ends: false });
    }
  }
  for (let k = 0; k < 7; k++) {
    const a = s(k, 5) * TAU;
    K.of(SKIN.ICE).next().crystal(polar(a, 0.55 + s(k, 6) * 0.3, 0.05), [Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7], 0.22 + s(k, 7) * 0.24, 0.055, tone, { sides: 5, bands: 1, seed: seed * 17 + k, shoulder: 0.6, neck: 0.8, foot: 0.7 });
  }
  return pieces(K, G);
}

/** Weed trailing over the edge of a ledge: long ribbons with floats on them, thick at the lip and thinning as they fall. */
export function buildWeedFall(seed) {
  const [K] = trio(seed);
  const s = luck(seed, 705);
  K.foot = 1;
  for (let k = 0; k < 13; k++) {
    const x = ((k + s(k, 1)) / 13 - 0.5) * 1.5;
    const len = (1.1 + s(k, 2) * 2.0) * (1 - Math.abs(x) * 0.35);
    const w = 0.09 + s(k, 3) * 0.07;
    const n = 7;
    const z = 0.1 + (k % 3) * 0.07;
    const pts = [[x, 0.03, -0.12], [x, 0.07, 0.02], ...Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      return [x + Math.sin(t * 5 + k * 1.9) * 0.09 * t + (s(k, 4) - 0.5) * 0.3 * t, -0.04 - t * len, z + Math.sin(t * 4 + k) * 0.05];
    })];
    const tone = mix(WEED[Math.floor(s(k, 5) * 4)], 0x2a4a30, 0.25);
    strand(K, pts, w, tone, [0, 0.12, 1], { side: [1, 0, 0], back: false });
    // Blades to either side of it, and a float where each joins.
    if (k % 2) continue;
    for (let i = 3; i < n + 1; i++) {
      const p = pts[i];
      const e = i % 2 ? 1 : -1;
      K.leaf({ at: go(p, [0, 0, 1], 0.02), yaw: e > 0 ? 0.5 : Math.PI - 0.5, up: -0.5, down: -1.25, len: 0.3 + s(k, i + 6) * 0.16, w: [0.05, 0.1, 0.06], color: shade(WEED[(k + i) % 4], 1.05), point: true });
      if (i % 2) K.of(SKIN.LEAF).orb(go(p, [0, 0, 1], 0.05), 0.042, 0xa8b45c, { rows: 3, sides: 5 });
    }
  }
  for (let k = 0; k < 4; k++) moss(K, [-0.6 + k * 0.4, 0.02, -0.06], 0.22, seed * 3 + k, 0.06);
  return pieces(K);
}

/** Dripstone built up from the floor: a tall one and its young, ringed as they grew, wet and pale at the tip. */
export function buildDripstone(seed) {
  const [K] = trio(seed);
  const s = luck(seed, 706);
  foothold(K, 1.18, 0.24, seed, { weeds: 1, shells: 4 });
  for (let k = 0; k < 6; k++) {
    const a = k * 2.2 + s(k, 1) * 0.7 + seed;
    const o = k ? 0.52 + s(k, 2) * 0.36 : 0.08;
    const h = k ? 0.7 + s(k, 3) * 1.4 : 2.9;
    const r = k ? 0.17 + h * 0.07 : 0.44;
    const n = Math.max(5, Math.round(h / 0.24));
    const c = polar(a, o, 0);
    const lean = [(s(k, 4) - 0.5) * 0.12, (s(k, 5) - 0.5) * 0.12];
    const ph = s(k, 6) * 6;
    // Each ring a skirt of stone that ran a little over the last, fluted where the water keeps to one way down.
    const at = (i, j) => {
      const b = j >> 1;
      const y = (b + (j % 2 ? 0.45 + s(b, k + 12) * 0.45 : 0)) / n;
      const t = Math.min(1, y);
      const q = ((((i % 9) + 9) % 9) / 9) * TAU;
      const skirt = j % 2 ? 1.02 + s(b, k + 20) * 0.2 : 0.9;
      const w = (r * (1 - t) ** 0.8 * (1 + 0.8 * Math.exp(-t * h * 3.4)) + 0.035) * skirt * (1 + 0.12 * Math.sin(q * 3 + ph) + 0.07 * Math.sin(q * 2 - ph + b)) * (0.9 + hash3(i % 9, b, seed + k, 707) * 0.2);
      return [c[0] + lean[0] * t * h + Math.sin(b * 1.7 + ph) * 0.02 + Math.cos(q) * w, t * h - (j % 2 ? 0.05 * s(b, k + 30) : 0), c[2] + lean[1] * t * h + Math.sin(q) * w];
    };
    K.of(SKIN.MARBLE);
    shell(K, 9, n * 2, at, null, { wrap: true, smooth: 0.6, paint: (i, j) => shade(mix(0x3b5057, 0xc6d6cc, clamp((j / (n * 2)) * 0.85 + (hash3(i % 9, 3, seed + k, 708) - 0.4) * 0.3, 0, 1)), j % 2 ? 1.06 : 0.76) });
    K.of(SKIN.MARBLE).orb([c[0] + lean[0] * h, h - 0.01, c[2] + lean[1] * h], [0.05, 0.07, 0.05], 0xe6f0e6, { rows: 3, sides: 6 });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ corals and sponges ------------------------------------------------------------ */

/** The colours corals come in, from the root to the living tip: [root, mid, hi, tip]. */
const CORALS = [
  [0x0e4a50, 0x18908c, 0x32c8b4, 0x6ae8d4],
  [0x5a1838, 0xa83062, 0xe0628e, 0xf49ab8],
  [0x4a2a10, 0xb05a1a, 0xe08a30, 0xf4bc6a],
  [0x2a1c5c, 0x5640ac, 0x8468dc, 0xb0a0f4],
  [0x5c5238, 0xa89c70, 0xd0c8a0, 0xe8e2c4],
];
/** A coral's tone at `t` from root (0) to tip (1). */
const living = (C, t) => (t < 0.45 ? mix(C[0], C[1], t / 0.45) : mix(C[1], C[2], (t - 0.45) / 0.55));

/** Staghorn coral: a thicket of forking branches, alight at their tips. */
export function buildStaghorn(seed, hue = 0, tall = 24) {
  const [K, G] = trio(seed);
  const s = luck(seed, 709);
  const C = CORALS[hue];
  const H = tall * 0.085;
  foothold(K, 0.62, 0.16, seed, { weeds: 1, shells: 3 });
  let n = 0;
  const grow = (p, d, len, r, deep) => {
    const k = n++;
    const bow = unit(cross(d, [s(k, 1) - 0.5, 0.2, s(k, 2) - 0.5]));
    const at = (t) => go(go(p, d, len * t), bow, Math.sin(t * Math.PI) * len * 0.09);
    const end = at(1);
    limb(K, along(at, deep ? 2 : 3), (t) => r * (1 - t * (deep ? 0.2 : 0.45)) * (1 + 0.07 * Math.sin(t * 9 + k)), null, { sides: deep > 1 ? 6 : 5, stuff: SKIN.CLAY, smooth: 0.8, paint: (t, q, m, j) => shade(living(C, clamp(at(t)[1] / H, 0, 1)), 0.86 + hash3(j, m, seed + k, 710) * 0.28) });
    if (!deep) {
      const e = r * 0.5;
      G.of(SKIN.BARE);
      limb(G, [go(end, d, -0.03), go(end, d, 0.035), go(end, d, 0.075)], (t) => [e * 1.18, e * 1.05, e * 0.4][Math.round(t * 2)], (t) => (t > 0.5 ? mix(C[3], 0xffffff, 0.45) : C[3]), { sides: 5, G, smooth: 0, stuff: SKIN.BARE, capB: mix(C[3], 0xffffff, 0.6) });
      return;
    }
    const kids = s(k, 30) > 0.35 ? 3 : 2;
    const a0 = s(k, 3) * TAU;
    for (let q = 0; q < kids; q++) {
      const a = a0 + (q / kids) * TAU + (s(k, 4 + q) - 0.5) * 0.7;
      const lean = 0.4 + s(k, 8 + q) * 0.36;
      grow(end, unit([d[0] * 0.35 + Math.cos(a) * lean, Math.sqrt(1 - lean * lean), d[2] * 0.35 + Math.sin(a) * lean]), len * (0.66 + s(k, 12 + q) * 0.3), r * 0.78, deep - 1);
    }
  };
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + s(k, 20) * 0.8;
    const o = k ? 1 : 0.2;
    grow(polar(a, 0.24 * o, 0.05), unit([Math.cos(a) * 0.52 * o, 0.9, Math.sin(a) * 0.52 * o]), H * (0.26 + s(k, 21) * 0.12), 0.1, 2);
  }
  return pieces(K, G);
}

/** A sea fan: one flat sheet of lace, its ribs branching from a stalk, the net between them see-through. */
export function buildSeaFan(seed, hue = 1) {
  const [K, G] = trio(seed);
  const s = luck(seed, 711);
  const C = CORALS[hue];
  foothold(K, [0.56, 0.36], 0.18, seed, { weeds: 1, shells: 3 });
  const [H, W] = [2.58, 1.46];
  const y0 = 0.42;
  const edge = (a) => 0.9 + Math.sin(a * 5 + seed) * 0.05 + Math.sin(a * 11 + seed * 2) * 0.03;
  /** A place on the sheet: `a` from its middle line, `r` 0 at the stalk's head to 1 at its rim. It is dished, and ruffled at the rim. */
  const at = (a, r) => {
    const o = r * edge(a);
    return [Math.sin(a) * o * W, y0 + (Math.cos(a) * 0.86 + 0.14) * o * H, Math.sin(a * 1.7 + seed) * 0.16 * r + Math.sin(a * 7 + seed) * 0.05 * r * r + r * r * 0.1];
  };
  const tone = (r, v) => shade(living(C, clamp(0.25 + r * 0.8, 0, 1)), 0.86 + v * 0.28);
  // Its stalk and the great ribs: round, thinning; then ribs that split as they go out.
  K.of(SKIN.CLAY);
  K.line([[0, 0.02, 0], [0.02, 0.22, 0.01], [0, y0 + 0.06, 0]], (t) => 0.1 - t * 0.035, C[0], { sides: 7, stuff: SKIN.CLAY });
  const flat = (p, q, w0, w1, c) => {
    const d = unit(sub(q, p));
    const e = unit(cross(d, [0, 0, 1]));
    const P = [go(p, e, -w0), go(p, e, w0), go(q, e, w1), go(q, e, -w1)];
    K.face(P, [0, 0, 1], c, { stuff: SKIN.CLAY });
    K.face(P, [0, 0, -1], shade(c, 0.74), { stuff: SKIN.CLAY });
  };
  const wide = 1.38;
  const rings = [0.02, 0.2, 0.36, 0.5, 0.62, 0.73, 0.83, 0.92, 1];
  const ribs = [5, 5, 10, 10, 20, 20, 30, 30, 30];
  const ang = (j, i) => ((i + 0.5 + (hash3(i, j >> 1, seed, 712) - 0.5) * 0.4) / ribs[j]) * 2 * wide - wide;
  for (let j = 0; j < rings.length - 1; j++) {
    const split = ribs[j + 1] / ribs[j];
    K.next();
    for (let i = 0; i < ribs[j + 1]; i++) {
      const from = Math.min(ribs[j] - 1, Math.floor(i / split));
      const [p, q] = [at(ang(j, from), rings[j]), at(ang(j + 1, i), rings[j + 1])];
      if (j < 3) K.line([p, q], (t) => 0.052 - j * 0.011 - t * 0.008, tone(rings[j], s(i, j)), { sides: 5, stuff: SKIN.CLAY, ends: false });
      else flat(p, q, 0.022 - j * 0.0012, 0.02 - j * 0.0012, tone(rings[j], s(i, j)));
      // The net: threads that zigzag from rib to rib, here and there a hole torn in it.
      if (j && i && hash3(i, j, seed, 713) > 0.07) {
        const o = at(ang(j + 1, i - 1), rings[j + 1]);
        const m = lerp3(p, q, 0.5);
        flat(o, m, 0.012, 0.012, tone(rings[j] * 0.8, 0.3));
        if (j > 1) flat(lerp3(at(ang(j, Math.max(0, Math.floor((i - 1) / split))), rings[j]), o, 0.4), p, 0.01, 0.01, tone(rings[j] * 0.8, 0.1));
      }
      // Its living rim.
      if (j === rings.length - 2) G.orb(at(ang(j + 1, i), 1.012), [0.034, 0.045, 0.026], C[3], { rows: 3, sides: 5, smooth: false });
    }
  }
  return pieces(K, G);
}

/** Tube sponges: open pipes standing in a clump, light down in their throats. */
export function buildTubeSponge(seed, hue = 3) {
  const [K, G] = trio(seed);
  const s = luck(seed, 714);
  const C = CORALS[hue];
  foothold(K, 0.82, 0.16, seed, { weeds: 1, shells: 3 });
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + (s(k, 1) - 0.5) * 0.6;
    const o = k ? 0.3 + k * 0.07 : 0.02;
    const h = (1.0 + s(k, 2) * 0.86) * (1 - k * 0.07);
    const R = 0.18 + s(k, 3) * 0.07;
    const lean = 0.16 + s(k, 4) * 0.16;
    const d = [Math.cos(a), 0, Math.sin(a)];
    const at = (t) => go(go([0, 0.03 + t * h, 0], d, o), d, t * t * lean);
    const r = (t) => R * (0.74 + t * 0.32 + 0.12 * clamp((t - 0.82) * 5.5, 0, 1) + 0.05 * Math.sin(t * 9 + k));
    // One skin from its foot, over its lip and down its throat to the light in it.
    const rows = [...[0, 0.16, 0.33, 0.5, 0.67, 0.82, 0.93, 1].map((t) => [t, 1, 0]), [1, 0.9, 0.035], [1, 0.74, 0.01], [1 - 0.1 / h, 0.66, 0], [1 - 0.24 / h, 0.6, 0]];
    const skin = (i, j) => {
      const m = ((i % 12) + 12) % 12;
      const q = (m / 12) * TAU;
      const [t, w, y] = rows[j];
      const c = at(t);
      const o = r(t) * w * (1 + (0.085 * Math.cos(m * Math.PI) + (hash3(m, j, seed + k, 716) - 0.5) * 0.08) * (j > 8 ? 0.3 : 1));
      return [c[0] + Math.cos(q) * o, c[1] + y, c[2] + Math.sin(q) * o];
    };
    shell(K, 12, rows.length - 1, skin, null, {
      wrap: true, smooth: 0.65, stuff: SKIN.CLAY,
      paint: (i, j) => (j > 7 ? [mix(C[2], C[3], 0.6), mix(C[2], C[3], 0.3), C[1], shade(C[0], 0.8)][j - 8] : shade(living(C, clamp(rows[j][0] * 0.95 + (j > 6 ? 0.15 : 0), 0, 1)), (i % 2 ? 0.8 : 1.1) * (0.94 + hash3(i % 12, j, seed + k, 715) * 0.12))),
    });
    G.disc(at(1 - 0.22 / h), 'y', r(1 - 0.22 / h) * 0.6, C[3], { sides: 8 });
  }
  return pieces(K, G);
}

/** Brain coral: a boulder of it, folded all over like its name. */
export function buildBrainCoral(seed, hue = 4) {
  const [K] = trio(seed);
  const C = CORALS[hue];
  const [rx, ry, rz] = [1.26, 1.46, 1.16];
  /** The dome by a square of ways about its crown, out to the disc's edge: a place and how it faces. */
  const dome = (u, v) => {
    const o = Math.min(1, Math.hypot(u, v));
    const a = o * 1.72;
    const [c, w] = [Math.cos(a), o > 1e-5 ? Math.sin(a) / o : 1.72];
    const n = [u * w, c, v * w];
    const b = 1 + (noise3(n[0] * 1.4 + 3, n[1] * 1.4, n[2] * 1.4, seed + 5) - 0.5) * 0.16;
    return [[n[0] * rx * b, 0.02 + (n[1] + 0.06) * ry * b * 0.98, n[2] * rz * b], unit([n[0] / rx, n[1] / ry, n[2] / rz])];
  };
  K.of(SKIN.CLAY);
  shell(K, 18, 9, (i, j) => dome(Math.cos((i / 18) * TAU) * (1 - j / 9), Math.sin((i / 18) * TAU) * (1 - j / 9))[0], null, { wrap: true, smooth: 0.9, stuff: SKIN.CLAY, paint: () => shade(C[0], 0.72) });
  // Its ridges: waves of one length that cross from every side are nought along a maze of even width. Found cell by cell over a fine square.
  const N = 46;
  const waves = Array.from({ length: 9 }, (_, k) => {
    const q = (k / 9) * TAU + hash3(k, 1, seed, 717);
    const y = ((k + 0.5) / 9) * 2 - 1;
    const w = Math.sqrt(1 - y * y);
    return [Math.cos(q * 2.4) * w * 21, y * 21, Math.sin(q * 2.4) * w * 21, hash3(k, 2, seed, 717) * TAU];
  });
  const field = (u, v) => {
    const o = Math.hypot(u, v);
    const w = o > 1e-5 ? Math.sin(o * 1.72) / o : 1.72;
    const c = Math.cos(o * 1.72);
    return waves.reduce((n, [x, y, z, f]) => n + Math.cos(x * u * w + y * c + z * v * w + f), 0);
  };
  const F = Array.from({ length: (N + 1) ** 2 }, (_, k) => field(((k % (N + 1)) / N) * 2 - 1, (Math.floor(k / (N + 1)) / N) * 2 - 1));
  const uv = (i, j) => [(i / N) * 2 - 1, (j / N) * 2 - 1];
  const ends = new Map();
  /** Where a ridge crosses the side of a cell: its crest and the foot of its two flanks. */
  const ridge = (a, b) => {
    const key = a * 1e4 + b;
    if (ends.has(key)) return ends.get(key);
    const [A, B] = [[a % (N + 1), Math.floor(a / (N + 1))], [b % (N + 1), Math.floor(b / (N + 1))]];
    const t = clamp(F[a] / (F[a] - F[b]), 0.04, 0.96);
    const [u, v] = uv(lerp(A[0], B[0], t), lerp(A[1], B[1], t));
    const e = 0.012;
    const g = [field(u + e, v) - field(u - e, v), field(u, v + e) - field(u, v - e)];
    const l = Math.hypot(...g) || 1;
    const w = 0.031;
    const [p, n] = dome(u, v);
    const o = { mid: go(p, n, 0.06), n, hi: go(dome(u + (g[0] / l) * w, v + (g[1] / l) * w)[0], n, -0.004), lo: go(dome(u - (g[0] / l) * w, v - (g[1] / l) * w)[0], n, -0.004), y: p[1] };
    ends.set(key, o);
    return o;
  };
  K.next();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = [j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i];
    if (Math.hypot(...uv(i + 0.5, j + 0.5)) > 0.96) continue;
    const hit = [];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [Math.min(q[k], q[(k + 1) % 4]), Math.max(q[k], q[(k + 1) % 4])];
      if (F[a] * F[b] < 0) hit.push(ridge(a, b));
    }
    for (let k = 0; k + 1 < hit.length; k += 2) {
      const [a, b] = [hit[k], hit[k + 1]];
      const n = unit(go(a.n, b.n, 1));
      const c = shade(mix(C[1], C[2], clamp(a.y / 1.3, 0, 1)), 0.92 + hash3(i, j, seed, 716) * 0.16);
      for (const e of ['hi', 'lo']) K.face([a.mid, b.mid, b[e], a[e]], go(n, unit(sub(a[e], a.mid)), 0.6), c, { stuff: SKIN.CLAY, tones: [1.16, 1.16, 0.74, 0.74] });
    }
  }
  return pieces(K);
}

/** A bed of anemones on a hump of rock: fringed discs, open, each arm a bead of light at its end. */
export function buildAnemoneBed(seed, hue = 0) {
  const [K, G] = trio(seed);
  const s = luck(seed, 717);
  const top = (o) => 0.34 * (1 - (o / 1.0) ** 3);
  foothold(K, 0.98, 0.36, seed, { weeds: 3, shells: 9 });
  const [A, B] = [CORALS[hue], CORALS[(hue + 1 + (seed % 3)) % CORALS.length]];
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + (s(k, 1) - 0.5) * 0.5;
    const o = k ? 0.25 + k * 0.088 : 0;
    const P = k % 3 === 1 ? B : A;
    const h = 0.2 + s(k, 2) * 0.24;
    const c = polar(a, o, top(o) - 0.05);
    const R = 0.14 + s(k, 3) * 0.04;
    const d = unit([Math.cos(a) * o * 0.5, 1, Math.sin(a) * o * 0.5]);
    K.of(SKIN.CLAY).next();
    // The foot it stands on, ribbed, and the disc at its head.
    K.turn(c, d, [[R * 1.25, 0, shade(P[0], 0.9)], [R * 0.86, h * 0.3, P[0]], [R * 0.9, h * 0.75, P[1]], [R * 1.3, h, P[2]], [R * 0.9, h + 0.02, P[1]], [0, h - 0.02, shade(P[0], 1.2)]], { sides: 10 });
    const m = go(c, d, h);
    G.orb(go(m, d, 0.0), [R * 0.32, R * 0.2, R * 0.32], P[3], { rows: 3, sides: 6 });
    const u = unit(cross(d, [0, 0, 1]));
    const v = cross(d, u);
    for (let q = 0; q < 14; q++) {
      const b = (q / 14) * TAU + k;
      const e = go(go([0, 0, 0], u, Math.cos(b)), v, Math.sin(b));
      const l = (0.24 + (q % 2) * 0.09) * (0.86 + s(q, k + 4) * 0.3);
      const side = cross(d, e);
      const w = (s(q, k + 9) - 0.5) * 0.16;
      const pts = [go(m, e, R * 0.9), go(go(go(m, e, R + l * 0.5), d, l * 0.5), side, w * 0.4), go(go(go(m, e, R + l), d, l * (0.36 + s(q, k + 11) * 0.4)), side, w)];
      K.line(pts, (t) => 0.03 - t * 0.012, (t) => mix(P[1], P[2], t + 0.2), { sides: 4, stuff: SKIN.CLAY, ends: false });
      G.orb(pts[2], 0.028, mix(P[3], 0xffffff, 0.3), { rows: 3, sides: 5, smooth: false });
    }
  }
  return pieces(K, G);
}

/** Kelp: long ribbons from the bed, ruffled at the edge, on stalks with a float at each leaf. Rooted at y 0. */
export function buildKelp(seed, tall = 52) {
  const [K] = trio(seed);
  const s = luck(seed, 718);
  K.foot = 1;
  foothold(K, 0.42, 0.14, seed, { weeds: 0, shells: 2 });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + s(k, 1) * 0.6;
    const h = tall * 0.092 * (0.6 + s(k, 2) * 0.4);
    const ph = s(k, 3) * TAU;
    const at = (t) => {
      const y = t * h;
      return [Math.cos(a) * 0.2 * (1 - t * 0.5) + Math.sin(y * 1.3 + ph) * 0.17 * t, y, Math.sin(a) * 0.2 * (1 - t * 0.5) + Math.cos(y + ph) * 0.15 * t];
    };
    K.line(along(at, 10), (t) => 0.034 - t * 0.02, (t) => mix(0x2b4c2a, 0x5f8436, t), { sides: 5, stuff: SKIN.LEAF, ends: false });
    const n = Math.round(h / 0.44);
    for (let q = 1; q <= n; q++) {
      const t = q / (n + 0.4);
      const p = at(t);
      const b = ph + q * 2.55;
      const l = (0.72 + s(k * 20 + q, 4) * 0.3) * (0.7 + Math.sin(t * Math.PI) * 0.4);
      const d = [Math.cos(b), 0, Math.sin(b)];
      const e = [-d[2], 0, d[0]];
      // A float, then the blade: a broad ribbon with a wave down both its edges.
      K.of(SKIN.LEAF).orb(go(p, d, 0.06), [0.05, 0.07, 0.05], mix(0x8c9c44, 0xb8c468, t), { rows: 3, sides: 6 });
      const m = 4;
      const c = shade(mix(WEED[0], WEED[3], clamp(t * 0.7 + s(q, k + 5) * 0.3, 0, 1)), 1);
      // It streams up and away from the stalk, its tip falling over.
      const row = Array.from({ length: m + 1 }, (_, i) => {
        const u = i / m;
        const o = go(go(p, d, 0.08 + l * (0.52 * Math.sin(u * 1.5) + 0.12 * u * u)), UP, 0.05 + l * 0.72 * Math.sin(u * 2.1));
        const w = i === m ? 0 : [0.05, 0.13, 0.15, 0.1][i];
        const f = Math.sin(i * 2.6 + q) * 0.05;
        return [go(go(o, e, -w), d, f), o, go(go(o, e, w), d, -f)];
      });
      K.next();
      for (let i = 0; i < m; i++) for (const x of [0, 1]) {
        const P = [row[i][x], row[i][x + 1], row[i + 1][x + 1], row[i + 1][x]].filter((v, z, all) => z === 0 || Math.hypot(...sub(v, all[z - 1])) > 1e-4);
        if (P.length < 3) continue;
        const out = go(sub([0, 0, 0], d), UP, 0.9 + i * 0.3);
        K.face(P, out, shade(c, x ? 1.06 : 0.92), { stuff: SKIN.LEAF });
        K.face(P, sub([0, 0, 0], out), shade(c, 0.74), { stuff: SKIN.LEAF });
      }
    }
  }
  return pieces(K);
}

/** A tuft of weed and grass-wrack, to break the line where rock meets floor. */
export function buildWrack(seed) {
  const [K] = trio(seed);
  const s = luck(seed, 719);
  for (let k = 0; k < 5; k++) tuft(K, polar(k * 1.35 + seed, 0.1 + s(k, 1) * 0.24, 0), { n: 5, len: 0.42 + s(k, 2) * 0.34, w: 0.075, seed: seed * 6 + k });
  // Ribbons cast down flat, with floats, and a bit of shell among them.
  for (let k = 0; k < 6; k++) {
    const a = s(k, 3) * TAU;
    const p = polar(a, 0.12, 0.02);
    const d = [Math.cos(a), 0, Math.sin(a)];
    const pts = [0, 1, 2, 3, 4].map((i) => go(go(go(p, d, i * 0.13), [-d[2], 0, d[0]], Math.sin(i * 1.7 + k) * 0.07), UP, 0.012 + (i % 2) * 0.02));
    strand(K, pts, 0.085, shade(WEED[k % 4], 0.9), UP, { back: false });
    if (k % 2) K.of(SKIN.LEAF).orb(go(pts[3], UP, 0.025), 0.034, 0xa8b45c, { rows: 3, sides: 5 });
  }
  K.of(SKIN.BONE).turn(polar(seed * 2, 0.42, 0), 'y', [[0.07, 0, SHELL[1]], [0.05, 0.03, SHELL[2]], [0, 0.045, SHELL[3]]], { sides: 7 });
  return pieces(K);
}

/* ------------------------------------------------------------ shells ------------------------------------------------------------ */

/** A giant clam, gaping: two fluted shells with a rippled edge, a blue mantle between them and a pearl alight in it. */
export function buildGiantClam(seed) {
  const [K, G] = trio(seed);
  const gape = 0.66 + (seed % 3) * 0.07;
  const [nu, nv] = [40, 6];
  const folds = 5;
  /** How the folds of a shell lift it at `a` across it (-1 to 1): round on their backs, sharper between. */
  const fold = (a) => 1 - 2 * Math.abs(Math.sin((a * folds * Math.PI) / 2)) ** 1.35;
  const half = (up, off) => (i, j) => {
    const a = (i / nu) * 2 - 1;
    const r = 0.06 + (j / nv) * 0.94;
    const q = a * 1.36;
    const f = fold(a);
    const reach = r * (1 + f * 0.055 * r);
    const x = Math.sin(q) * reach * 1.26;
    const z = (0.18 + Math.cos(q) * 0.82) * reach * 1.86;
    // A bowl: deepest near its hinge, thin at the rim, ribs standing out along each fold.
    const y = -(Math.sin(Math.min(1, r * 1.05) * Math.PI * 0.82) * 0.5 + 0.05) * (1 - a * a * 0.35) - f * (0.03 + r * r * 0.09) + off;
    const open = up ? gape : -0.06;
    const yy = up ? -y : y;
    return [x, 0.56 + (up ? 0.06 : 0) + yy * Math.cos(open) + z * Math.sin(open), -0.92 + z * Math.cos(open) - yy * Math.sin(open)];
  };
  const skin = (inner) => (i, j) => {
    const f = fold((i / nu) * 2 - 1);
    if (inner) return mix(0xc9c4c8, 0xfaf4ee, clamp(j / nv + f * 0.2, 0, 1));
    const ring = j % 2 ? 0.92 : 1.06;
    return shade(mix(SHELL[0], SHELL[3], clamp(0.3 + f * 0.32 + (j / nv) * 0.3 + (hash3(i, j, seed, 720) - 0.5) * 0.24, 0, 1)), ring);
  };
  K.of(SKIN.BONE);
  for (const up of [false, true]) {
    const e = up ? 1 : -1;
    shell(K, nu, nv, half(up, 0), null, { stuff: SKIN.BONE, smooth: 0.7, side: e, paint: skin(false) });
    shell(K, nu, nv, half(up, 0.055), null, { stuff: SKIN.BONE, smooth: 0.8, side: -e, paint: skin(true) });
    // The thickness of its rim.
    const [a, b] = [half(up, 0), half(up, 0.055)];
    for (let i = 0; i < nu; i++) K.face([a(i, nv), a(i + 1, nv), b(i + 1, nv), b(i, nv)], [Math.sin((i / nu - 0.5) * 2.7), up ? 0.4 : 0.1, 1], SHELL[3], { stuff: SKIN.BONE });
  }
  // The mantle: two lips of it that lie along the rims and ruffle over them, spotted with light.
  const MANTLE = [0x0f2f5e, 0x1c5aa0, 0x2a8ccc, 0x46c8e4];
  const m = (i, j) => {
    const a = (i / 26) * 2 - 1;
    const q = a * 1.3;
    const r = [0.16, 0.4, 0.62, 0.8, 0.93, 0.98][j];
    const f = fold(a);
    const y = [0.12, 0.24, 0.24, 0.2, 0.13, 0.02][j] - f * 0.09 * r * r + Math.sin(a * 23 + j * 1.3 + seed) * 0.03 * r;
    return [Math.sin(q) * r * 1.2, 0.56 + y, -0.9 + (0.18 + Math.cos(q) * 0.82) * r * 1.8];
  };
  shell(K, 26, 5, m, null, { stuff: SKIN.LEATHER, smooth: 0.8, side: 1, paint: (i, j) => {
    const v = clamp(j / 5 + (hash3(i, j, seed, 721) - 0.5) * 0.5, 0, 1);
    return v < 0.5 ? mix(MANTLE[0], MANTLE[1], v * 2) : mix(MANTLE[1], MANTLE[3], v * 2 - 1);
  } });
  const on = between(m, 5);
  for (let k = 0; k < 26; k++) {
    const [i, j] = [1 + hash3(k, 1, seed, 722) * 24, 2 + hash3(k, 2, seed, 722) * 2.6];
    G.orb(go(on(i, j), UP, 0.012), 0.022 + hash3(k, 3, seed, 722) * 0.018, k % 3 ? 0x5ff0ff : 0xc8ffff, { rows: 3, sides: 5, smooth: false });
  }
  G.orb([0, 0.96, -0.2], 0.27, 0xd8f4ff, { rows: 7, sides: 12 });
  G.orb([-0.08, 1.08, -0.06], 0.13, 0xffffff, { rows: 5, sides: 8 });
  // Weed and barnacles on its back.
  crust(K, (a, b) => {
    const i = a * nu;
    const at = half(true, 0);
    const p = at(Math.round(i), 1 + Math.round(b * 3));
    return [p, [(a - 0.5) * 1.4, 0.7, -0.6]];
  }, 9, 0.05, seed);
  for (const x of [-0.5, 0.45]) tuft(K, [x, 0.02, 0.72], { n: 5, len: 0.36, w: 0.07, seed: seed * 3 + x * 10, from: 0.4, to: 2.7 });
  for (const x of [-0.7, 0.1, 0.8]) tuft(K, [x, 0.02, -0.72], { n: 4, len: 0.34, w: 0.07, seed: seed * 5 + x * 10, from: 3.5, to: 5.9 });
  return pieces(K, G);
}

/** A nautilus of the old sea, turned to stone: a coil a hunter's height across, ribbed, standing in the rock it was found in. */
export function buildNautilus(seed) {
  const [K] = trio(seed);
  const s = luck(seed, 723);
  const c = [0, 2.16, 0];
  const turns = 13.4;
  const run = (t) => {
    const a = t * turns + 0.5;
    const r = 0.1 + t ** 1.55 * 1.46;
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 0];
  };
  const rows = 76;
  const fat = (t) => 0.07 + t ** 1.35 * 0.56;
  const at = (i, k) => {
    // (Set close where the coil is wide.)
    const t = 1 - (1 - k / rows) ** 1.25;
    const a = t * turns + 0.5;
    const q = ((((i % 9) + 9) % 9) / 9) * TAU;
    const rib = 1 + (k % 2 ? 0.055 : -0.045);
    const r = fat(t) * rib;
    const p = run(t);
    const e = [Math.cos(a), Math.sin(a), 0];
    return go(go(p, e, Math.cos(q) * r * 0.98), [0, 0, 1], Math.sin(q) * r * 1.16);
  };
  K.of(SKIN.STONE);
  shell(K, 9, rows, at, null, { wrap: true, smooth: 0.6, stuff: SKIN.STONE, side: 1, paint: (i, k) => {
    const q = (((i % 9) + 9) % 9) / 9;
    const back = Math.cos(q * TAU);
    const v = clamp(0.5 + back * 0.2 + (k % 2 ? 0.24 : -0.3) + (hash3(i % 9, k >> 1, seed, 724) - 0.5) * 0.3, 0, 1);
    return mix(mix(0x515d58, 0xd0cab0, v), WEED[0], clamp((0.95 - at(i, k)[1]) * 0.9, 0, 0.7));
  } });
  // Its mouth: a rolled lip and the dark behind it.
  const lip = Array.from({ length: 9 }, (_, i) => at(i, rows));
  const f = unit(sub(run(1), run(0.985)));
  const m = run(1);
  const inn = lip.map((p) => go(lerp3(m, p, 0.72), f, -0.06));
  for (let i = 0; i < 9; i++) K.face([lip[i], lip[(i + 1) % 9], inn[(i + 1) % 9], inn[i]], f, 0xd8d2ba, { stuff: SKIN.STONE });
  K.face(inn, f, 0x141c22, { stuff: SKIN.STONE });
  // The rock that still holds it.
  K.of(SKIN.STONE);
  bedded(K, seed, { h: 0.95, R: (q, y) => (1.5 - y * 0.42) * (0.86 + vnoise(Math.cos(q) * 1.8 + 5, Math.sin(q) * 1.8 + 5, seed) * 0.3), beds: [[0.3, 0.12, wet(0.34)], [0.24, -0.06, wet(0.5)], [0.36, 0.08, wet(0.44)]], nu: 15, squash: 0.52, top: mix(wet(0.6), WEED[0], 0.4), tops: wet(0.8), rough: 0.22, lap: 0.08, crown: 0.14, smooth: 0.2 });
  crust(K, roundAt([0, 0, 0], 1.06, 0.3, 0.8, 1.0, 2.2), 6, 0.05, seed);
  for (let k = 0; k < 5; k++) moss(K, [(k - 2) * 0.5, 0.94 + s(k, 1) * 0.06, 0.42 * (k % 2 ? 1 : -1)], 0.24, seed * 3 + k, 0.09);
  for (let k = 0; k < 4; k++) weed(K, [(k - 1.5) * 0.62, 0.92, 0.58], { n: 4, len: 0.5, w: 0.1, wide: 0.5, seed: seed * 9 + k, off: 0.08 });
  return pieces(K);
}

/** A cockle's shell lying on p, its hinge toward `yaw`: ribs that fan out from it, a ring or two across them. */
function cockle(K, p, r, yaw, tones, seed) {
  const n = 8;
  const at = (i, j) => {
    const a = yaw + ((i / n) * 2 - 1) * 1.5;
    const t = j / 3;
    const o = t * r * (i % 2 ? 1 : 0.94);
    return [p[0] + Math.cos(a) * o - Math.cos(yaw) * r * 0.45, p[1] + Math.sin(Math.min(1, t * 1.02) * Math.PI * 0.86 + 0.3) * r * 0.4 * (i % 2 ? 1.12 : 0.9), p[2] + Math.sin(a) * o - Math.sin(yaw) * r * 0.45];
  };
  shell(K, n, 3, at, null, { stuff: SKIN.BONE, smooth: 0.4, side: -1, paint: (i, j) => shade(mix(tones[0], tones[1], j / 3), (i % 2 ? 1.08 : 0.84) * (0.96 + hash3(i, j, seed, 725) * 0.08)) });
}
/** A whelk lying on its side: a coil drawn out to a point. */
function whelk(K, p, l, yaw, tones) {
  const d = [Math.cos(yaw), 0.12, Math.sin(yaw)];
  const prof = Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    return [l * 0.3 * (1 - t) ** 0.85 * (k % 2 ? 1.12 : 0.9) + 0.004, l * t, mix(tones[0], tones[1], k % 2)];
  });
  K.of(SKIN.BONE).turn(go(p, UP, l * 0.24), d, [[0, -l * 0.03, 0x5a4a44], ...prof], { sides: 8 });
}

/** Shells and a starfish on wet sand, flat enough to walk over. */
export function buildShellLitter(seed) {
  const [K] = trio(seed);
  const s = luck(seed, 726);
  for (let k = 0; k < 2; k++) {
    const p = [(s(k, 1) - 0.5) * 0.9, 0.004, (k ? 0.3 : -0.32) + (s(k, 2) - 0.5) * 0.4];
    const c = [0xd8562e, 0xb8406e, 0xe0953a, 0x8450a4][(seed + k) % 4];
    starfish(K, p, UP, 0.24 + s(k, 3) * 0.08, c, s(k, 4) * 6);
    // A pale stud on each of its arms.
    K.next();
    for (let a = 0; a < 5; a++) K.of(SKIN.LEATHER).orb([p[0] + Math.cos((a / 5) * TAU + s(k, 4) * 6) * 0.11, 0.037, p[2] + Math.sin((a / 5) * TAU + s(k, 4) * 6) * 0.11], 0.015, mix(c, 0xffe8c0, 0.7), { rows: 2, sides: 4 });
  }
  const tones = [[0xb89a80, 0xf4e8d6], [0xc88a7a, 0xf6dccc], [0x9a8c98, 0xe4dce4], [0xb8a070, 0xf0e4bc]];
  for (let k = 0; k < 6; k++) {
    const p = [(s(k, 5) - 0.5) * 1.3, 0.002, (s(k, 6) - 0.5) * 1.3];
    if (k % 3) cockle(K, p, 0.085 + s(k, 7) * 0.05, s(k, 8) * TAU, tones[k % 4], seed * 3 + k);
    else whelk(K, p, 0.2 + s(k, 7) * 0.08, s(k, 8) * TAU, tones[(k + 1) % 4]);
  }
  for (let k = 0; k < 3; k++) strand(K, curve([0, 1, 2].map((i) => [(s(k, 9) - 0.5) + i * 0.13, 0.008, (s(k, 10) - 0.5) + Math.sin(i * 2 + k) * 0.08]), 2), 0.05, WEED[k], UP, { back: false });
  return pieces(K);
}
