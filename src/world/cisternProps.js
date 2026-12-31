import { along, blobby, hash3, limb, mix, pick, polar, shade, shell, stonesRound, SKIN, TAU, UP } from './formKit.js';
import { archRing, block, lash, loft, ngon, pieces, pole, rect, roundPath, rubble, trio } from './dwarfKit.js';
import { bucket, crate, flame, pot, ropeCoil, sack, wheel } from './furnish.js';
import { cross, go, lerp3, sub, unit } from './cutKit.js';

/**
 * What stands in the Dry Cistern and round its gate: the well-builders' brick piers, sluices and winding gear, their water jars,
 * and what the Dustvipers have brought in since: copper serpents, venom lamps, clutches of eggs and the skins they grew out
 * of. Metres, y up, each facing +z about its own foot. Where they stand is in dryCistern.js.
 */

const BRICK = [0x86492f, 0x964f34, 0x7a4130, 0xa05e3e];
const PALE = [0x9e8662, 0x8f7958, 0xac9470, 0x867052];
const MORTAR = 0x67503c;
const COPPER = 0x8e5228;
const COPPER_HI = 0xb87440;
const VERDI = [0x3c7468, 0x478576, 0x336459];
const GILT = 0xb0843a;
const WOOD = [0x6a4a30, 0x5c4029, 0x775537];
const IRON = 0x4c484a;
const ROPE = 0x94764c;
const CLAY = [0x9a5634, 0x8a4a2e, 0xab663e, 0x7a4430];
const GLAZE = [0x24687a, 0x1e466e];
const SAND = [0xa8804e, 0x9a7446, 0xb68e5a, 0x8e6a40];
const SHELL = [0xb8a682, 0xa8966f, 0xc6b694];
const VENOM = [0x4c8f14, 0x9ad43a, 0xe0ff9a];
const FIRE = [0xff7a1e, 0xffa83e, 0xffe08a];

const r1 = (seed, a, b = 0) => hash3(a, b, seed, 973);
const brick = (k, seed = 1) => shade(BRICK[Math.floor(hash3(k, seed, 7, 974) * 4)], 0.9 + hash3(k, seed, 8, 974) * 0.2);
const wood = (k, seed = 1, dim = 1) => shade(WOOD[Math.floor(hash3(k, seed, 9, 974) * 3)], dim * (0.92 + hash3(k, seed, 10, 974) * 0.16));

/** Sand banked at a foot `r` out. */
function bank(K, r, seed, { h = 0.3, at = [0, 0, 0], squash = 1, n = 14 } = {}) {
  shell(K, n, 3, (i, j) => {
    const a = ((i % n) / n) * TAU;
    const w = 1 + (r1(seed, i % n, 11) - 0.5) * 0.3;
    return [at[0] + Math.cos(a) * r * [1.4, 1.05, 0.6, 0][j] * w, at[1] + [-0.05, 0.36, 0.8, 1][j] * h, at[2] + Math.sin(a) * r * [1.4, 1.05, 0.6, 0][j] * w * squash];
  }, (i, j) => pick(SAND, i, j, seed), { wrap: true, stuff: SKIN.PLASTER, smooth: 0.85 });
}
/** A wall of laid brick `w` wide from y0 to y1 on the face at z, `deep` back from it. */
function laid(K, x0, x1, y0, y1, z, deep, seed, { row = 0.17, long = 0.44, tones = null } = {}) {
  K.box(x0 + 0.01, y0, z - deep, x1 - 0.01, y1, z - 0.02, MORTAR, { stuff: SKIN.PLASTER, skip: 'n' });
  K.stones([x0, y0, z - 0.02], [x1 - x0, 0, 0], [0, y1 - y0, 0], (a, b) => (tones ?? BRICK)[Math.floor(hash3(a ?? 0, b ?? 0, seed, 975) * 4)], { row, long, out: 0.035, seed, stuff: SKIN.CLAY });
}

/* ------------------------------------------------------------ copper serpents ------------------------------------------------------------ */

/** A serpent's coat, by its rings and the way round them. */
const coat = (seed) => (t, q, n, k, j) => {
  const belly = n[1] < -0.35;
  // Diamonds down the back, set in bare copper; the belly rubbed bright, a green line in every hollow.
  const mark = (k + Math.min(j % 4, 4 - (j % 4)) * 2) % 6 === 0;
  return shade(belly ? COPPER_HI : mark ? VERDI[k % 3] : COPPER, (belly ? 0.8 : 0.94) + r1(seed, k, j) * 0.12);
};
/** A hooded head at the end of a neck, `s` its size, looking to +z at `at`. */
function cobra(K, G, at, s, { pitch = 0, yaw = 0, hood = 1, eyes = VENOM[1], open = true } = {}) {
  const turn = { yaw, pitch, size: s };
  K.in(at, turn, () => {
    // The hood: a leaf of copper spread behind the head, ribbed, a pair of rings on its back.
    if (hood) shell(K, 10, 8, (i, j) => {
      const u = (i / 10) * 2 - 1;
      const v = j / 8;
      const w = Math.sin(Math.min(1, v * 1.08) * Math.PI) ** 0.7 * 0.92 * hood + 0.16;
      return [u * w, 0.34 - v * 2, -0.12 - (1 - u * u) * 0.16 + (i % 2 ? 0.03 : 0) - v * 0.1];
    }, (i, j) => (i === 0 || i === 9 || j === 7 ? GILT : j === 2 && (i === 2 || i === 7) ? GLAZE[1] : shade(i % 2 ? COPPER_HI : COPPER, 0.9)), { side: 1, stuff: SKIN.BRASS, smooth: 0.5 });
    if (hood) shell(K, 10, 8, (i, j) => {
      const u = (i / 10) * 2 - 1;
      const v = j / 8;
      const w = Math.sin(Math.min(1, v * 1.08) * Math.PI) ** 0.7 * 0.92 * hood + 0.16;
      return [u * w, 0.34 - v * 2, -0.18 - (1 - u * u) * 0.16 + (i % 2 ? 0.03 : 0) - v * 0.1];
    }, (i, j) => shade(VERDI[(i + j) % 3], 0.8), { side: -1, stuff: SKIN.BRASS, smooth: 0.5 });
    // Ladder scales down the throat.
    for (let k = 0; k < 7; k++) K.of(SKIN.BRASS).bar([-0.17 + k * 0.006, -0.12 - k * 0.24, 0.02 - k * 0.012], [0.17 - k * 0.006, -0.12 - k * 0.24, 0.02 - k * 0.012], 0.17, 0.1, k % 2 ? GILT : COPPER_HI);
    limb(K, along((t) => [0, 0.1 + Math.sin(t * 2.4) * 0.14 - t * 0.06, -0.28 + t * 0.92], 8), (t, q) => (0.27 - t * 0.12) * (1 + Math.abs(Math.cos(q)) * 0.3), coat(3), { sides: 9, stuff: SKIN.BRASS, capA: COPPER, capB: COPPER_HI });
    limb(K, along((t) => [0, -0.05 - t * (open ? 0.2 : 0.06), -0.1 + t * 0.62], 5), (t) => 0.17 - t * 0.09, () => GILT, { sides: 7, stuff: SKIN.BRASS, capB: COPPER });
    for (const x of [-1, 1]) {
      if (open) K.of(SKIN.BONE).crystal([x * 0.12, 0.04, 0.5], [0, -1, 0.14], 0.24, 0.034, SHELL[2], { sides: 5, bands: 1, seed: 2 });
      K.of(SKIN.BRASS).bar([x * 0.22, 0.32, 0.04], [x * 0.16, 0.24, 0.5], 0.07, 0.07, GILT);
    }
  });
  G.in(at, turn, () => { for (const x of [-1, 1]) G.orb([x * 0.21, 0.22, 0.3], 0.062, eyes, { rows: 4, sides: 7 }); });
}

/** A copper serpent reared on its coils, twice a hunter's height, a venom lamp in the ring of its body. */
export function buildSerpent(seed, tall = 3.8) {
  const [K, G] = trio(seed + 600);
  K.of(SKIN.STONE).turn([0, 0, 0], 'y', [[1.05, 0], [1.05, 0.24, PALE[0]], [0.98, 0.32, PALE[2]], [0.86, 0.32, PALE[1]], [0.86, 0.5, PALE[0]], [0, 0.52, PALE[1]]], { sides: 8, smooth: false, spin: 1 / 16 });
  // Two turns of the body, then up and forward.
  const line = [];
  for (let k = 0; k <= 26; k++) line.push(polar((k / 26) * TAU * 2 + 1.4, 0.68 - k * 0.012, 0.62 + k * 0.026));
  const last = line.at(-1);
  for (let k = 1; k <= 10; k++) {
    const t = k / 10;
    line.push([last[0] * (1 - t) + Math.sin(t * 5 + seed) * 0.12, last[1] + t * (tall - 1.4), last[2] * (1 - t) - Math.sin(t * 3.1) * 0.34 + t * 0.1]);
  }
  limb(K, line, (t) => (t < 0.06 ? 0.07 + t * 2.4 : 0.23 - Math.max(0, t - 0.7) * 0.1), coat(seed), { sides: 8, stuff: SKIN.BRASS, capA: COPPER });
  cobra(K, G, go(line.at(-1), [0, 0.2, 0.1], 1), 0.88, { pitch: 0.12 });
  for (let k = 0; k < 8; k++) K.of(SKIN.CLAY).box(...go(polar((k / 8) * TAU + 0.39, 0.93), [-0.07, 0.35, -0.07], 1), ...go(polar((k / 8) * TAU + 0.39, 0.93), [0.07, 0.47, 0.07], 1), GLAZE[k % 2]);
  bank(K, 1, seed, { h: 0.24 });
  return pieces(K, G);
}
/** A dish of venom that burns, held up on the necks of three snakes: the light of the halls. */
export function buildVenomLamp(seed, h = 1.5) {
  const [K, G] = trio(seed + 620);
  K.of(SKIN.BRASS).turn([0, 0, 0], 'y', [[0.5, 0], [0.5, 0.08, COPPER], [0.42, 0.15, COPPER_HI], [0.16, 0.2, COPPER], [0.12, h * 0.5, VERDI[0]], [0.16, h * 0.56, GILT], [0.12, h * 0.62, COPPER], [0.14, h - 0.1, COPPER]], { sides: 12 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const pts = along((t) => polar(a + t * 2.4, 0.42 * (1 - t) ** 0.6 + 0.2 + Math.max(0, t - 0.6) * 0.8, 0.16 + t * (h - 0.05)), 14);
    limb(K, pts, (t) => 0.07 + Math.sin(t * 3) * 0.025, coat(seed + k), { sides: 6, stuff: SKIN.BRASS, capA: COPPER });
    const b = a + 2.4;
    cobra(K, G, go(pts.at(-1), polar(b, 0.05, 0.05), 1), 0.3, { yaw: Math.PI / 2 - b, hood: 0.7 });
  }
  K.of(SKIN.BRASS).turn([0, h, 0], 'y', [[0.1, -0.1], [0.34, -0.04, VERDI[1]], [0.5, 0.12, COPPER], [0.55, 0.24, COPPER_HI], [0.58, 0.26, GILT], [0.58, 0.3, GILT], [0.5, 0.3, COPPER], [0.46, 0.2, COPPER]], { sides: 18 });
  G.disc([0, h + 0.22, 0], UP, 0.46, VENOM[0], { sides: 16 });
  flame(G, [0, h + 0.2, 0], 0.72, 0.24, VENOM, { seed, tongues: 4 });
  return pieces(K, G);
}
/** A clay fire-bowl on a brick stand: what the first builders lit their work by. */
export function buildFireBowl(seed) {
  const [K, G] = trio(seed + 640);
  K.of(SKIN.CLAY);
  for (let y = 0; y < 5; y++) loft(K, [rect(0.84 - y * 0.05, 0.84 - y * 0.05, y * 0.18, 0.03), rect(0.84 - y * 0.05, 0.84 - y * 0.05, y * 0.18 + 0.165, 0.03)], brick(y, seed), { stuff: SKIN.CLAY });
  K.turn([0, 0.9, 0], 'y', [[0.2, 0], [0.4, 0.06, CLAY[1]], [0.58, 0.24, CLAY[0]], [0.64, 0.38, CLAY[2]], [0.68, 0.4, CLAY[2]], [0.68, 0.45, CLAY[2]], [0.58, 0.44, CLAY[1]], [0.5, 0.34, 0x2a1c18]], { sides: 16, stuff: SKIN.CLAY });
  G.disc([0, 1.24, 0], UP, 0.5, 0xc85a14, { sides: 14 });
  flame(G, [0, 1.22, 0], 0.85, 0.28, FIRE, { seed, tongues: 4 });
  bank(K, 0.6, seed, { h: 0.14 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the builders' work ------------------------------------------------------------ */

/** A square pier of brick on a stone foot, `tall` high, the springing of the vault it carried broken off at its head. */
export function buildPier(seed, tall = 5.4, { w = 1.2 } = {}) {
  const [K] = trio(seed + 660);
  block(K, -w * 0.72, -0.1, -w * 0.72, w * 0.72, 0.42, w * 0.72, PALE[seed % 4], { b: 0.06 });
  const rows = Math.round((tall - 1.1) / 0.19);
  const y0 = 0.42;
  const cut = (k) => (k > rows - 5 ? r1(seed, k, 20) * 0.2 : 0);
  for (let k = 0; k < rows; k++) {
    const y = y0 + k * 0.19;
    const s = w / 2 + (k % 9 === 8 ? 0.06 : (r1(seed, k, 21) - 0.5) * 0.02) - cut(k);
    for (const [a, b] of [[-s, 0], [0, s]]) for (const [c, d] of [[-s, 0], [0, s]]) {
      const j = k % 2 ? 0.12 : -0.12;
      K.of(SKIN.CLAY).box(a + (a ? 0 : j) + 0.008, y + 0.012, c + (c ? 0 : -j) + 0.008, b + (b ? 0 : j) - 0.008, y + 0.19, d + (d ? 0 : -j) - 0.008, brick(k * 4 + (a ? 1 : 0) + (c ? 2 : 0), seed), { skip: k ? 'n' : '' });
    }
  }
  const top = y0 + rows * 0.19;
  block(K, -w * 0.64, top, -w * 0.64, w * 0.64, top + 0.26, w * 0.64, PALE[(seed + 1) % 4], { b: 0.05 });
  // What is left of its arches: a few bricks on end, stepping out either side.
  for (const s of [-1, 1]) for (let k = 0; k < 2 + Math.floor(r1(seed, s + 2, 22) * 3); k++) K.in([s * (w * 0.36 + k * 0.14), top + 0.26 + k * 0.27, 0], { roll: s * -0.16 * (k + 1) }, () => { for (const z of [-0.36, 0.02]) K.of(SKIN.CLAY).box(-0.2, 0, z, 0.2, 0.26, z + 0.34, brick(k * 3 + s + z * 7, seed + 3)); });
  // The course of blue glaze, a copper ring to tie a boat to.
  for (let f = 0; f < 4; f++) K.in([0, 2.9, 0], (f * TAU) / 4, () => { for (let k = 0; k < 4; k++) if (r1(seed, f, k + 23) > 0.2) K.of(SKIN.CLAY).box((k - 2) * w * 0.25 + 0.01, 0, w / 2, (k - 1) * w * 0.25 - 0.01, 0.24, w / 2 + 0.03, GLAZE[k % 2]); });
  K.in([0, 2.2, w / 2 + 0.05], {}, () => { K.of(SKIN.BRASS).orb([0, 0, 0], 0.08, VERDI[1], { rows: 4, sides: 8 }); K.turn([0, -0.2, 0.05], 'z', [[0.17, -0.03], [0.22, 0, COPPER], [0.17, 0.03, COPPER], [0.13, 0, COPPER], [0.17, -0.03, COPPER]], { sides: 12, stuff: SKIN.BRASS }); });
  rubble(K, [0, 0, 0], w * 1.05, 6, 0.2, BRICK, seed, { stuff: SKIN.CLAY });
  bank(K, w * 0.85, seed, { h: 0.34 });
  return pieces(K, null);
}

/** An arch of brick against a wall, `half` wide either side, a stone basin under it and a serpent's mouth over that. Back to -z. */
export function buildSpout(seed, half = 1.35) {
  const [K, G] = trio(seed + 680);
  const spring_ = 2.1;
  const path = roundPath(half, spring_, { jamb: 8, n: 12 });
  laid(K, -half - 0.7, half + 0.7, 0, spring_ + half + 0.7, -0.24, 0.4, seed);
  archRing(K, path, 0.36, -0.3, 0.12, BRICK, { stuff: SKIN.CLAY, proud: 0.02 });
  K.of(SKIN.STONE);
  block(K, -half - 0.75, spring_ + half + 0.55, -0.6, half + 0.75, spring_ + half + 0.85, 0.2, PALE[1], { b: 0.05 });
  for (let k = 0; k < 9; k++) if (r1(seed, k, 30) > 0.16) K.of(SKIN.CLAY).box(-half - 0.66 + k * ((half * 2 + 1.32) / 9) + 0.012, spring_ + half + 0.6, 0.18, -half - 0.66 + (k + 1) * ((half * 2 + 1.32) / 9) - 0.012, spring_ + half + 0.8, 0.23, GLAZE[k % 2]);
  // The basin, dry but for a stain and a hand of water.
  K.of(SKIN.STONE).turn([0, 0, 0.42], 'y', [[1.02, 0], [1.08, 0.12, PALE[0]], [0.96, 0.2, PALE[1]], [1.02, 0.62, PALE[0]], [1.12, 0.68, PALE[2]], [1.12, 0.78, PALE[2]], [0.92, 0.78, PALE[1]], [0.84, 0.34, PALE[3]], [0, 0.32, PALE[3]]], { sides: 12, smooth: false });
  G.disc([0, 0.44, 0.42], UP, 0.84, 0x176a70, { sides: 12 });
  cobra(K, G, [0, 1.96, 0.06], 0.82, { hood: 0.85, pitch: 0.24, eyes: 0x6fd8d0 });
  rubble(K, [0, 0, 0.6], [1.7, 1.1], 5, 0.18, BRICK, seed, { stuff: SKIN.CLAY, from: 0.02, to: 0.48 });
  return pieces(K, G);
}

const jar = (K, seed, h, r, { glaze = false, fallen = false } = {}) => {
  const c = CLAY[Math.floor(r1(seed, 1, 40) * 4)];
  const body = [[r * 0.44, 0], [r * 0.52, h * 0.05, c], [r * 0.9, h * 0.32, c], [r, h * 0.54, c], [r * 0.86, h * 0.72, glaze ? GLAZE[seed % 2] : shade(c, 1.1)], [r * 0.48, h * 0.86, shade(c, 1.06)], [r * 0.44, h * 0.92, c], [r * 0.6, h * 0.97, shade(c, 1.2)], [r * 0.6, h, shade(c, 1.2)], [r * 0.4, h, c], [r * 0.34, h * 0.86, 0x2a1a14]];
  K.of(SKIN.CLAY).turn([0, 0, 0], 'y', body, { sides: 14, stuff: SKIN.CLAY });
  for (const y of [0.42, 0.62]) K.turn([0, h * y, 0], 'y', [[r * 0.97, -0.02], [r * 1.03, 0, shade(c, 0.7)], [r * 0.97, 0.025, shade(c, 0.7)]], { sides: 14, stuff: SKIN.CLAY });
  if (!fallen) for (const s of [-1, 1]) K.line([[s * r * 0.44, h * 0.9, 0], [s * r * 0.92, h * 0.92, 0], [s * r * 0.92, h * 0.72, 0]], r * 0.09, shade(c, 0.92), { stuff: SKIN.CLAY, sides: 6 });
};
/** Water jars stood together, one of them down and broken. */
export function buildJars(seed) {
  const [K] = trio(seed + 700);
  const at = [[0, -0.35, 1.5, 0.52], [-0.95, 0.1, 1.15, 0.42], [0.9, -0.05, 1.3, 0.46], [-0.3, 0.72, 0.85, 0.34]];
  at.forEach(([x, z, h, r], k) => K.in([x, 0, z], { yaw: k * 1.3 + seed, roll: k === 1 ? 0.08 : 0 }, () => jar(K, seed * 4 + k, h * (0.9 + r1(seed, k, 41) * 0.2), r, { glaze: k % 2 === 0 })));
  if (seed % 2) K.in([0.78, 0.33, 0.84], { yaw: 0.5, roll: Math.PI / 2 - 0.1 }, () => jar(K, seed + 9, 1, 0.36, { fallen: true }));
  for (let k = 0; k < 7; k++) K.of(SKIN.CLAY).lump([0.4 + Math.cos(k * 2.4) * 0.7, 0.04, 1.1 + Math.sin(k * 2.4) * 0.4], [0.12, 0.035, 0.1], CLAY[k % 4], { n: 6, seed: k + seed });
  bank(K, 1.1, seed, { h: 0.22, at: [0, 0, -0.1], squash: 0.8 });
  return pieces(K, null);
}

/** The winding gear over a dry shaft: a kerb of stone, two posts and a drum, a bucket on its rope. */
export function buildWindlass(seed) {
  const [K, G] = trio(seed + 720);
  K.drum([0, 0, 0], 1.25, 0, 0.8, (a, b) => PALE[Math.floor(hash3(a ?? 0, b ?? 0, seed, 976) * 4)], { inner: 0.95, row: 0.26, long: 0.5, seed });
  K.disc([0, 0.12, 0], UP, 0.95, 0x120c0a, { sides: 16, stuff: SKIN.BARE });
  for (const s of [-1, 1]) {
    K.bar([s * 1.36, 0, 0], [s * 1.3, 2.8, 0], 0.24, 0.24, wood(s + 2, seed));
    K.bar([s * 1.36, 0.1, 0.8], [s * 1.33, 1.5, 0.08], 0.14, 0.14, wood(s + 4, seed));
    K.bar([s * 1.36, 0.1, -0.8], [s * 1.33, 1.5, -0.08], 0.14, 0.14, wood(s + 6, seed));
    lash(K, [s * 1.32, 2.0, 0], UP, 0.17, 3, { color: ROPE, thick: 0.035 });
  }
  pole(K, [-1.65, 2.1, 0], [1.75, 2.1, 0], 0.1, wood(3, seed, 1.1), { r1: 0.1, sides: 9 });
  K.of(SKIN.ROPE).turn([-0.55, 2.1, 0], 'x', [[0.2, 0], ...Array.from({ length: 11 }, (_, k) => [0.24 + (k % 2) * 0.03, 0.05 + k * 0.1, ROPE]), [0.2, 1.1, ROPE]], { sides: 12, stuff: SKIN.ROPE });
  K.in([1.86, 2.1, 0], { yaw: Math.PI / 2 }, () => wheel(K, { r: 0.72, wide: 0.12, spokes: 6, wood: WOOD[2], tyre: IRON }));
  K.line([[0.1, 1.9, 0.18], [0.1, 1.24, 0.16]], 0.03, ROPE);
  K.in([0.1, 0.88, 0.16], { roll: 0.1 }, () => bucket(K, { r: 0.2, h: 0.32, wood: WOOD[1] }));
  K.bar([-1.6, 2.86, 0], [1.6, 2.86, 0], 0.26, 0.18, wood(8, seed, 1.1));
  rubble(K, [0, 0, 0], 1.7, 6, 0.2, PALE, seed);
  bank(K, 1.4, seed, { h: 0.3, at: [-0.5, 0, 0.3] });
  return pieces(K, G);
}

/** Props and planks holding up a face of earth, the tools that dug it leant there. Back to -z. */
export function buildShoring(seed) {
  const [K] = trio(seed + 740);
  for (const x of [-1.5, 0, 1.5]) {
    K.bar([x, 0, 0], [x + 0.06, 3.3 + r1(seed, x + 3, 50) * 0.5, -0.12], 0.24, 0.22, wood(x + 5, seed));
    K.bar([x + 0.04, 0, 1.4], [x + 0.05, 2.3, 0.08], 0.16, 0.16, wood(x + 9, seed, 0.95));
  }
  for (let k = 0; k < 9; k++) if (r1(seed, k, 51) > 0.14) K.in([0, 0.2 + k * 0.36, -0.2], { roll: (r1(seed, k, 52) - 0.5) * 0.06 }, () => K.box(-1.9 - r1(seed, k, 53) * 0.2, 0, -0.06, 1.9 + r1(seed, k, 54) * 0.2, 0.31, 0, wood(k + 12, seed, 1.05), { stuff: SKIN.WOOD }));
  K.bar([-1.8, 3.34, 0.02], [1.8, 3.42, 0.02], 0.26, 0.24, wood(30, seed, 1.12));
  // A pick, a spade, a coil of line.
  pole(K, [0.6, 0.02, 0.9], [0.86, 1.6, 0.16], 0.035, wood(31, seed, 1.3), { sides: 6 });
  K.in([0.86, 1.6, 0.16], { roll: -0.16 }, () => limb(K, [[-0.42, -0.1, 0], [-0.2, 0.02, 0], [0, 0.05, 0], [0.2, 0.02, 0], [0.42, -0.1, 0]], (t) => 0.05 - Math.abs(t - 0.5) * 0.07, 0x77716c, { sides: 5, stuff: SKIN.IRON }));
  pole(K, [-0.7, 0.4, 0.8], [-0.86, 1.8, 0.16], 0.035, wood(32, seed, 1.3), { sides: 6 });
  K.in([-0.7, 0.4, 0.8], { pitch: -0.42 }, () => K.of(SKIN.IRON).box(-0.16, -0.42, -0.02, 0.16, 0.02, 0.02, 0x77716c));
  K.in([1.1, 0.02, 1.1], 0, () => ropeCoil(K, { r: 0.34, thick: 0.045, color: ROPE }));
  rubble(K, [0, 0, 0.3], [1.9, 0.9], 9, 0.26, [...BRICK, ...SAND], seed, { stuff: SKIN.STONE, from: 0, to: 0.5 });
  bank(K, 1.2, seed, { h: 0.5, at: [-0.9, 0, 0.1], squash: 0.6 });
  return pieces(K, null);
}
/** A spill of broken brick and earth, a baulk of timber out of it. */
export function buildRubbleHeap(seed, r = 1.6) {
  const [K] = trio(seed + 760);
  bank(K, r * 0.75, seed, { h: r * 0.5 });
  for (let k = 0; k < 20; k++) {
    const a = k * 2.4;
    const o = Math.sqrt((k + 0.5) / 20);
    const y = (1 - o * o * 0.92) * r * 0.5;
    const at = [Math.cos(a) * o * r, y, Math.sin(a) * o * r];
    if (k % 3) K.in(at, { yaw: r1(seed, k, 60) * 6, pitch: (r1(seed, k, 61) - 0.5) * 1.4, roll: (r1(seed, k, 62) - 0.5) }, () => K.of(SKIN.CLAY).box(-0.23, -0.08, -0.11, 0.23, 0.08, 0.11, brick(k, seed), { skip: '' }));
    else K.of(SKIN.STONE).lump(at, [0.24 + r1(seed, k, 63) * 0.2, 0.2, 0.22], pick([...PALE, ...BRICK], k, 1, seed), { n: 8, seed: seed * 20 + k });
  }
  if (seed % 2) K.bar([-r * 0.5, r * 0.2, r * 0.3], [r * 0.6, r * 0.95, -r * 0.4], 0.2, 0.18, wood(1, seed));
  return pieces(K, null);
}
/** A hod-carrier's corner: brick stacked to be laid, sacks of lime, a trough. */
export function buildBrickStack(seed) {
  const [K] = trio(seed + 780);
  for (let y = 0; y < 5; y++) for (let k = 0; k < 4 - (y > 3 ? 2 : 0); k++) for (const z of [-0.26, 0.02]) K.of(SKIN.CLAY).box(y % 2 ? -0.6 + k * 0.3 : -0.6 + k * 0.3, y * 0.17, z, -0.6 + k * 0.3 + 0.28, y * 0.17 + 0.155, z + 0.27, brick(y * 9 + k + z * 5, seed), { skip: y ? '' : 'n' });
  K.in([1.0, 0, 0.05], 0.4, () => sack(K, { r: 0.32, h: 0.62, cloth: 0xa08a64, seed }));
  K.in([0.86, 0, 0.62], 1.4, () => sack(K, { r: 0.28, h: 0.5, cloth: 0x94805c, open: 0xc0b498, seed: seed + 1 }));
  K.in([-1.05, 0, 0.3], 0.3, () => crate(K, { w: 0.62, h: 0.5, wood: WOOD[2] }));
  bank(K, 0.9, seed, { h: 0.16 });
  return pieces(K, null);
}

/* ------------------------------------------------------------ the vipers' own ------------------------------------------------------------ */

/** A clutch of eggs in a nest of warm sand, some opened, light in the ones that are near. */
export function buildClutch(seed) {
  const [K, G] = trio(seed + 800);
  shell(K, 16, 4, (i, j) => { const a = ((i % 16) / 16) * TAU; const w = 1 + (r1(seed, i % 16, 70) - 0.5) * 0.18; return polar(a, [1.35, 1.08, 0.86, 0.5, 0][j] * w, [-0.04, 0.3, 0.36, 0.16, 0.1][j]); }, (i, j) => pick(SAND, i, j, seed), { wrap: true, stuff: SKIN.PLASTER, smooth: 0.8 });
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + seed;
    const o = Math.sqrt(k / 9) * 0.72;
    const s = 0.24 + r1(seed, k, 71) * 0.09;
    const p = [Math.cos(a) * o, 0.24 + s * 0.6, Math.sin(a) * o];
    const near = k % 4 === 1;
    if (k % 5 === 3) {
      // Hatched: the shell stands open, torn, damp inside.
      K.of(SKIN.BONE).turn([p[0], p[1] - s, p[2]], 'y', [[s * 0.3, 0], [s * 0.85, s * 0.4, SHELL[0]], [s, s * 0.95, SHELL[1]], [s * 0.9, s * 1.2, SHELL[2]], [s * 0.8, s * 0.9, 0x6a5a40], [0, s * 0.3, 0x4a3c2c]], { sides: 9 });
    } else blobby(near ? G : K, p, [s * 0.82, s * 1.16, s * 0.82], (n, i, j) => (near ? mix(0x6f8a2c, VENOM[1], 0.25 + 0.5 * r1(seed, i, j)) : shade(SHELL[(i + j) % 3], 0.92 + (n[1] > 0 ? 0.1 : 0))), { sides: 9, rows: 6, stuff: near ? SKIN.BARE : SKIN.BONE });
  }
  return pieces(K, G);
}
/** A shed skin, three metres of it, thrown over the ground in loops. */
export function buildShedSkin(seed) {
  const [K] = trio(seed + 820);
  const pts = along((t) => [Math.sin(t * 6.2 + seed) * 0.9 * (1 - t * 0.3), 0.13 + Math.abs(Math.sin(t * 9)) * 0.1, (t - 0.5) * 3.4], 26);
  limb(K, pts, (t, q) => (0.05 + Math.sin(Math.min(1, t * 1.4) * 1.57) * 0.2) * (Math.abs(Math.sin(q)) * 0.5 + 0.55), (t, q, n, k, j) => shade([0x9c9470, 0x8a8262, 0xaca480][(k + j) % 3], n[1] > 0.3 ? 1.1 : 0.8), { sides: 8, stuff: SKIN.LEAF, smooth: 0.5 });
  return pieces(K, null);
}
/** Roots of the Oasis palms come down through the roof, feeling for the water: they hang from y 0, back to -z. */
export function buildRoots(seed) {
  const [K] = trio(seed + 840);
  K.foot = 1;
  for (let k = 0; k < 7; k++) {
    const x = (k - 3) * 0.3 + (r1(seed, k, 80) - 0.5) * 0.2;
    const len = 1.2 + r1(seed, k, 81) * 2.6;
    limb(K, along((t) => [x + Math.sin(t * 5 + k) * 0.16 * t, 0.06 - t * len, 0.06 + Math.sin(t * 3 + k * 2) * 0.1 - (t < 0.05 ? 0.9 : 0)], 9), (t) => (0.07 + r1(seed, k, 82) * 0.05) * (1 - t * 0.85) + 0.006, (t, q, n, i, j) => shade([0x5c4632, 0x6c543c, 0x4c3a2a][(i + j + k) % 3], 1 - t * 0.2), { sides: 5, stuff: SKIN.ROUGH });
  }
  return pieces(K, null);
}
/** Sand that has come down against a wall: a long cone of it, back to -z. */
export function buildSandSlope(seed) {
  const [K] = trio(seed + 860);
  const H = 1.7 + r1(seed, 1, 90) * 0.9;
  shell(K, 12, 7, (i, j) => {
    const a = (i / 12) * Math.PI;
    const t = j / 7;
    const w = (1 - t) ** 1.15 * 2.2 * (1 + (r1(seed, i, 91) - 0.5) * 0.16) + 0.12;
    return [Math.cos(a) * w * 1.15, H * t - 0.05, Math.sin(a) * w - 0.35];
  }, (i, j) => pick(SAND, i, j, seed), { stuff: SKIN.PLASTER, smooth: 0.9 });
  for (let k = 0; k < 5; k++) K.in([(k - 2) * 0.6, 0.16, 1 + r1(seed, k, 92) * 0.6], { yaw: k * 1.7, pitch: 0.4 }, () => K.of(SKIN.CLAY).box(-0.22, -0.07, -0.1, 0.22, 0.07, 0.1, brick(k, seed)));
  return pieces(K, null);
}
/** Shards, a brick or two, a copper scale: what lies about a floor. */
export function buildCisternLitter(seed) {
  const [K] = trio(seed + 880);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const o = r1(seed, k, 95) * 0.75;
    const at = [Math.cos(a) * o, 0.05, Math.sin(a) * o];
    if (k % 3 === 0) K.in(at, { yaw: a, pitch: 0.2 }, () => K.of(SKIN.CLAY).box(-0.2, -0.06, -0.1, 0.2, 0.06, 0.1, brick(k, seed)));
    else K.of(k % 3 === 1 ? SKIN.CLAY : SKIN.STONE).lump(at, [0.1 + r1(seed, k, 96) * 0.08, 0.05, 0.09], k % 3 === 1 ? CLAY[k % 4] : SAND[k % 4], { n: 6, seed: seed * 9 + k });
  }
  return pieces(K, null);
}
/** A length of the stone kerb round a pool, 1.6 long, its water toward +z. */
export function buildKerb(seed) {
  const [K] = trio(seed + 900);
  block(K, -0.79, -0.4, -0.42, 0.79, 0.34, 0.2, PALE[seed % 4], { b: 0.06 });
  for (let k = 0; k < 4; k++) if (r1(seed, k, 97) > 0.12) K.of(SKIN.CLAY).box(-0.76 + k * 0.38 + 0.012, 0.02, -0.46, -0.76 + (k + 1) * 0.38 - 0.012, 0.26, -0.42, GLAZE[k % 2]);
  return pieces(K, null);
}

/**
 * The Queen's seat: a copper serpent wound on itself three times for a dais and a couch, its neck reared behind her and its hood
 * spread over all of it, venom burning in its eyes; jars of the last water either hand. Faces +z, about 9 wide and 8.5 high.
 */
export function buildViperSeat() {
  const [K, G] = trio(1000);
  const seed = 5;
  // Two steps of pale stone, edged in glaze.
  for (const [w, d, y0, y1, z] of [[9, 6.4, -0.2, 0.36, 0.5], [7, 5, 0.36, 0.74, 0.2]]) {
    loft(K, [rect(w, d, y0, 0.7, 0, z), rect(w, d, y1 - 0.07, 0.7, 0, z), rect(w - 0.12, d - 0.12, y1, 0.66, 0, z)], (b, j) => PALE[(b + j) % 4], { stuff: SKIN.STONE, end: PALE[0] });
    const n = Math.round((w - 1.4) / 0.42);
    for (let k = 0; k < n; k++) K.of(SKIN.CLAY).box(-w / 2 + 0.7 + k * ((w - 1.4) / n) + 0.012, y1 - 0.31, z + d / 2, -w / 2 + 0.7 + (k + 1) * ((w - 1.4) / n) - 0.012, y1 - 0.1, z + d / 2 + 0.03, GLAZE[k % 2]);
  }
  const line = [];
  const turns = 3;
  const N = 66;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const r = 2.75 - t * 1.1;
    const a = t * TAU * turns - Math.PI * 0.5;
    line.push([Math.cos(a) * r * 1.12, 1.02 + t * 1.35 + (Math.sin(a) > 0.3 ? -0.3 * t : 0), Math.sin(a) * r * 0.8 - 0.35]);
  }
  const last = line.at(-1);
  for (let k = 1; k <= 14; k++) {
    const t = k / 14;
    line.push([last[0] * (1 - t) ** 2, last[1] + 0.2 * t + t * 4.4, last[2] * (1 - t) + -2.3 * Math.sin(Math.min(1, t * 1.6) * 1.57) + Math.max(0, t - 0.55) ** 2 * 5.4]);
  }
  limb(K, line, (t) => (t < 0.1 ? 0.12 + t * 3.8 : 0.5 - Math.max(0, t - 0.8) * 0.5), (t, q, n, k, j) => ((k % 9 === 0) ? GILT : coat(seed)(t, q, n, k, j)), { sides: 12, stuff: SKIN.BRASS, capA: GILT });
  cobra(K, G, go(line.at(-1), [0, 0.5, 0.1], 1), 2.1, { pitch: 0.34 });
  // The couch: silks and cushions laid in the topmost turn of it.
  const silk = [0x5c2446, 0x6e2c54, 0x4c1e3c];
  shell(K, 10, 10, (i, j) => { const u = i / 10 - 0.5; const v = j / 10; const y = v < 0.6 ? 2.35 - Math.sin((v / 0.6) * Math.PI) * 0.16 : 2.35 - ((v - 0.6) / 0.4) * 1.5; const z = v < 0.6 ? -1.6 + (v / 0.6) * 2.7 : 1.1 + Math.sin(((v - 0.6) / 0.4) * 1.57) * 0.45; return [u * (2.2 + v * 0.3), y + (i % 2) * 0.03, z]; }, (i, j) => (i === 0 || i === 9 || j === 9 ? GILT : silk[(i + j) % 3]), { side: 1, stuff: SKIN.CLOTH, smooth: 0.6 });
  for (const [x, z, c] of [[-0.66, -1.2, 0x8a6a2c], [0.62, -1.24, 0x24606a], [0, -1.4, 0x7a3a2c]]) blobby(K, [x, 2.62, z], [0.46, 0.3, 0.26], (n) => shade(c, 0.9 + n[1] * 0.15), { stuff: SKIN.CLOTH });
  for (const x of [-1, 1]) {
    K.in([x * 3.7, 0.36, 1.5], x, () => jar(K, 3 + x, 1.5, 0.52, { glaze: true }));
    K.in([x * 3.0, 0.74, 2.2], x * 2, () => jar(K, 7 + x, 1, 0.36, { glaze: true }));
    K.in([x * 3.9, 0, -1.9], 0, () => { for (let k = 0; k < 3; k++) loft(K, [ngon(8, 0.62 - k * 0.04, k * 1.5), ngon(8, 0.58 - k * 0.04, k * 1.5 + 1.44)], (b, j) => PALE[(j + k) % 4], { stuff: SKIN.STONE }); });
    limb(K, along((t) => [x * 3.9 + Math.cos(t * 15) * 0.68, 0.2 + t * 4.3, -1.9 + Math.sin(t * 15) * 0.68], 40), (t) => 0.06 + Math.sin(t * 3.1) * 0.12, coat(9 + x), { sides: 7, stuff: SKIN.BRASS, capA: COPPER });
    cobra(K, G, [x * 3.9 + Math.cos(15) * 0.6, 4.7, -1.75 + Math.sin(15) * 0.4], 0.8, { pitch: 0.2, yaw: x * -0.3 });
  }
  bank(K, 1.8, 6, { h: 0.5, at: [-4.2, 0, 0.8], squash: 0.7 });
  bank(K, 1.5, 7, { h: 0.4, at: [4.4, 0, 0.4], squash: 0.8 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the sluice ------------------------------------------------------------ */

/** The gate-leaf of a sluice, `w` wide: baulks bound in copper, a coiled serpent in its middle. Its foot is at y 0; it faces -z. */
export function buildSluiceLeaf(w = 8.4, H = 4.2) {
  const [K, G] = trio(920);
  const n = 11;
  for (let k = 0; k < n; k++) K.of(SKIN.WOOD).box(-w / 2 + (k * w) / n + 0.012, 0, -0.17, -w / 2 + ((k + 1) * w) / n - 0.012, H - (k % 2) * 0.05, 0.17, wood(k, 3, 0.95), { grain: 'y', skip: '' });
  for (const y of [0.35, 1.75, 3.15]) {
    for (const s of [-1, 1]) K.of(SKIN.BRASS).box(-w / 2, y, s * 0.17, w / 2, y + 0.36, s * 0.235, y === 1.75 ? VERDI[1] : COPPER);
    for (let k = 0; k < 12; k++) for (const s of [-1, 1]) K.of(SKIN.BRASS).orb([-w / 2 + ((k + 0.5) * w) / 12, y + 0.18, s * 0.24], 0.075, GILT, { rows: 3, sides: 7 });
  }
  // The serpent, coiled flat on its hunters' side, its eye the lamp that tells whether the sluice is shut.
  limb(K, along((t) => { const a = t * TAU * 2.6; const r = 1.5 - t * 1.05; return [Math.cos(a) * r, 2.1 + Math.sin(a) * r, -0.32]; }, 44), (t) => 0.1 + Math.sin(Math.min(1, t * 3) * 1.57) * 0.09, coat(4), { sides: 7, stuff: SKIN.BRASS, capA: GILT, capB: GILT });
  G.orb([0.02, 2.08, -0.36], 0.26, VENOM[1], { rows: 6, sides: 12 });
  K.of(SKIN.BRASS).turn([0.02, 2.08, -0.24], [0, 0, -1], [[0.4, 0], [0.42, 0.08, GILT], [0.28, 0.12, GILT]], { sides: 16 });
  for (const s of [-1, 1]) K.of(SKIN.IRON).turn([s * w * 0.32, H, 0], 'z', [[0.2, -0.06], [0.3, 0, IRON], [0.2, 0.06, IRON], [0.12, 0, IRON], [0.2, -0.06, IRON]], { sides: 12 });
  // Chains go up from it to the wheel.
  for (const s of [-1, 1]) K.chain([[s * w * 0.32, H + 0.26, 0], [s * w * 0.32, H + 4.4, 0]], 0.3, 0x5c5658);
  return pieces(K, G);
}
/** The gate over the sluice: brick piers either side of the way, a flat arch of cut brick and the winding wheel on it. */
export function buildSluiceGate(half = 5.3) {
  const [K, G] = trio(940);
  for (const s of [-1, 1]) {
    K.in([s * (half + 0.1), 0, 0], 0, () => {
      block(K, -1, -0.1, -0.95, 1, 0.5, 0.95, PALE[1 + (s > 0 ? 1 : 0)], { b: 0.07 });
      for (let k = 0; k < 28; k++) {
        const o = k % 9 === 8 ? 0.06 : 0;
        const j = k % 2 ? 0.16 : -0.16;
        for (const [a, b] of [[-0.8 - o, j], [j, 0.8 + o]]) for (const [c, d] of [[-0.74 - o, -j], [-j, 0.74 + o]]) K.of(SKIN.CLAY).box(a + 0.01, 0.5 + k * 0.19 + 0.012, c + 0.01, b - 0.01, 0.5 + k * 0.19 + 0.19, d - 0.01, brick(k * 5 + a * 3 + c, s + 5), { skip: 'n' });
      }
      block(K, -1, 5.82, -0.92, 1, 6.16, 0.92, PALE[2], { b: 0.06 });
      for (let k = 0; k < 4; k++) K.of(SKIN.CLAY).box(-0.8 + k * 0.4 + 0.012, 3.9, -0.8, -0.4 + k * 0.4 - 0.012, 4.24, -0.74, GLAZE[k % 2]);
    });
    cobra(K, G, [s * (half + 0.1), 3.1, -0.9], 0.95, { yaw: Math.PI, pitch: 0.16, hood: 0.9 });
    rubble(K, [s * (half + 0.1), 0, 0], 1.45, 6, 0.24, BRICK, 5 + s, { stuff: SKIN.CLAY });
    bank(K, 1, 3 + s, { h: 0.4, at: [s * (half + 0.5), 0, 0.3] });
  }
  // The beam and the drum the chains wind on.
  K.bar([-half - 0.6, 6.42, 0], [half + 0.6, 6.42, 0], 0.62, 0.5, wood(3, 2, 1.05), { stuff: SKIN.WOOD });
  for (let k = -2; k <= 2; k++) K.of(SKIN.BRASS).box(k * 2 - 0.12, 6.14, -0.34, k * 2 + 0.12, 6.7, 0.34, COPPER);
  pole(K, [-half * 0.72, 7.3, 0], [half * 0.72, 7.3, 0], 0.22, wood(5, 2, 1.1), { r1: 0.22, sides: 10 });
  for (const s of [-1, 1]) {
    K.bar([s * half * 0.66, 6.6, -0.5], [s * half * 0.62, 7.6, 0], 0.18, 0.18, wood(6, 2));
    K.bar([s * half * 0.66, 6.6, 0.5], [s * half * 0.62, 7.6, 0], 0.18, 0.18, wood(7, 2));
    K.of(SKIN.IRON).turn([s * 2.7 - 0.3, 7.3, 0], 'x', [[0.22, 0], ...Array.from({ length: 7 }, (_, k) => [0.27 + (k % 2) * 0.05, 0.04 + k * 0.08, 0x5c5658]), [0.22, 0.6, IRON]], { sides: 12 });
  }
  K.in([0, 7.3, 0], { yaw: Math.PI / 2 }, () => wheel(K, { r: 1.05, wide: 0.2, spokes: 8, wood: WOOD[2], tyre: COPPER }));
  return pieces(K, G);
}

/* ------------------------------------------------------------ on the land ------------------------------------------------------------ */

/**
 * What is left of the wellhead over the vaults: a round of brick seven metres across the inside, open to the front, its wall
 * broken down by steps from the back, a course of blue glaze and the coping where it is whole. The rune gate stands in it.
 */
export function buildWellhead(seed = 1, r = 6.6) {
  const [K] = trio(seed + 1100);
  const N = 34;
  const open = 0.98; // half the angle left out in front
  const at = (a, d) => [Math.sin(a) * d, -Math.cos(a) * d];
  const row = 0.24;
  const top = (k) => {
    const t = Math.abs((k + 0.5) / N - 0.5) * 2;
    return 6.4 - t ** 1.5 * 5.1 - (r1(seed, k, 120) > 0.72 ? 0.9 : 0) - r1(seed, Math.floor(k / 2), 121) * 0.7;
  };
  const span = (TAU - open * 2) / N;
  for (let k = 0; k < N; k++) {
    const a0 = -Math.PI + open + k * span;
    const H = Math.max(0.6, top(k));
    const rows = Math.round(H / row);
    for (let j = 0; j < rows; j++) {
      const off = j % 2 ? span * 0.5 : 0;
      const am = a0 + span / 2 + off;
      const [x, z] = at(am, r);
      const wide = r * span * 0.5 - 0.012;
      const glazed = j === 12 && r1(seed, k, 122) > 0.2;
      const bump = (r1(seed, k * 40 + j, 123) - 0.5) * 0.05 + (j < 2 ? 0.12 : 0);
      K.in([x, j * row - 0.12, z], { yaw: Math.atan2(-x, -z) }, () => K.of(SKIN.CLAY).box(-wide, 0.012, -0.42 - bump, wide, row, 0.42 + bump, glazed ? GLAZE[k % 2] : brick(k * 31 + j, seed), { skip: j ? 'n' : '' }));
    }
    // Coping stones where the wall still has its height.
    if (H > 5) { const [x, z] = at(a0 + span / 2, r); K.in([x, rows * row - 0.12, z], { yaw: Math.atan2(-x, -z) }, () => block(K, -r * span * 0.55, 0, -0.6, r * span * 0.55, 0.32, 0.6, PALE[k % 4], { b: 0.05 })); }
  }
  // Two copper serpents wound up the stumps either side of the way in.
  for (const s of [-1, 1]) {
    const [x, z] = at(s * (Math.PI - open + 0.06), r);
    K.in([x, 0, z], 0, () => {
      block(K, -0.95, -0.2, -0.95, 0.95, 0.5, 0.95, PALE[1], { b: 0.07 });
      for (let k = 0; k < 13; k++) for (const [a, b] of [[-0.72, k % 2 ? 0.12 : -0.12], [k % 2 ? 0.12 : -0.12, 0.72]]) K.of(SKIN.CLAY).box(a + 0.01, 0.5 + k * 0.22, -0.72, b - 0.01, 0.5 + k * 0.22 + 0.21, 0.72, k === 11 ? GLAZE[a < 0 ? 0 : 1] : brick(k * 5 + a * 3, s + 7));
      block(K, -0.86, 3.36, -0.86, 0.86, 3.62, 0.86, PALE[2], { b: 0.05 });
      limb(K, along((t) => [Math.cos(t * 14 * s) * (1.06 - t * 0.2), 0.3 + t * 3.6, Math.sin(t * 14 * s) * (1.06 - t * 0.2)], 36), (t) => 0.05 + Math.sin(Math.min(1, t * 1.6) * 1.57) * 0.12, coat(5 + s), { sides: 7, stuff: SKIN.BRASS, capA: COPPER });
    });
  }
  bank(K, 2.4, seed, { h: 1.1, at: [-r * 0.72, 0, -r * 0.62], squash: 0.9 });
  bank(K, 2.1, seed + 1, { h: 0.8, at: [r * 0.8, 0, -r * 0.42] });
  for (const s of [-1, 1]) rubble(K, [s * (r + 1), 0, -0.6], [1.6, 3.4], 9, 0.3, BRICK, seed + s, { stuff: SKIN.CLAY });
  return pieces(K, null);
}
