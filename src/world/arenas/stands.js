import { fbm, hash3, mix, shade } from '../../engine/voxel.js';
import { SKIN } from '../joinery.js';
import { go } from '../cutKit.js';
import { MARBLE } from '../holyCastle.js';
import { Wall } from '../houseKit.js';
import { ashlar, block } from '../falenstineKit.js';
import { archRing, pointed, pointedPath, roundPath, wallRound, ashlar as laidRound } from '../dwarfKit.js';
import { buttress, lancet, lavaCrack, pinnacle, spike } from '../castleParts.js';
import { creeper, cushion, DARK_IRON, fern, GILT, icicle, pieces, TAU, trio } from './pieceKit.js';
import { BASALT, ICE, MOSSROCK, SANDSTONE, SLATE, SNOW } from './stone.js';

/**
 * The stands of the five coliseums, built of whole stones: a bay is a podium, five rows of benches with a stair up each
 * side of it, a walk, and the wall behind, which is each coliseum's own. Metres in the bay's own frame: x along the wall,
 * y up from the sand, d out from the wall's face, so the fight is at d < 0. Twelve of them close the ring.
 */

/** Metres from the middle of the ring to the wall's face, and how much wider a bay is for every metre behind it. */
export const FACE = 19.7;
const TAN = Math.tan(Math.PI / 12);
const half = (d) => (FACE + d) * TAN;
/** Row t: where its bench starts, how high it is, how deep. */
const ROWS = 5;
const DEEP = 1.25;
const rowAt = (t) => [0.75 + t * DEEP, 2.75 + t * 0.75];
const WALK = 7;
const BACK = 8.25;
const OUTER = 9.75;
/** The height of the walk, and so the foot of the wall behind it. */
const HIGH = 6;
const UP = [0, 1, 0];
const X = [1, 0, 0];

const cold = (list, k) => list.map((c) => mix(c, 0x8fb2d6, k));
const JADE = [0x3fae94, 0x358f7c, 0x56c8ac];

/** What each is built of: its stones and their mortar, the dressed stone, the metal, the benches and what is left on them. */
export const STYLE = {
  grand: { tones: SANDSTONE, mortar: 0xa98a58, trim: MARBLE[0], trims: MARBLE, trimStuff: SKIN.MARBLE, metal: GILT, metalStuff: SKIN.BRASS, bench: SANDSTONE, edge: MARBLE, edgeStuff: SKIN.MARBLE, pads: [0xb03a2e, 0x2f5fae, 0xc79a3a] },
  crucible: { tones: BASALT.map((c) => shade(c, 1.12)), mortar: 0x131116, trim: 0x5b5964, trims: [0x5b5964, 0x53515c, 0x64626e], trimStuff: SKIN.IRON, metal: DARK_IRON, metalStuff: SKIN.IRON, bench: BASALT.map((c) => shade(c, 1.45)), edge: [0x64626c, 0x595761], edgeStuff: SKIN.IRON, pads: [0x7a2418, 0x5a4636] },
  frostfang: { tones: ICE.map((c) => mix(c, 0xe8f6ff, 0.25)), mortar: 0x4f8fb8, trim: 0xd6e6f4, trims: cold(SNOW, 0.16), trimStuff: SKIN.SNOW, metal: 0x9fc6e2, metalStuff: SKIN.ICE, bench: cold(SNOW, 0.34), benchStuff: SKIN.SNOW, edge: ICE, edgeStuff: SKIN.ICE, stuff: SKIN.ICE, pads: [0x7a5a40, 0x6a4c34, 0x8a6a4c] },
  verdant: { tones: MOSSROCK, mortar: 0x47523d, trim: 0x98a38c, trims: MOSSROCK.map((c) => shade(c, 1.12)), trimStuff: SKIN.STONE, metal: JADE[0], metalStuff: SKIN.MARBLE, bench: MOSSROCK, edge: MOSSROCK.map((c) => shade(c, 1.14)), edgeStuff: SKIN.STONE, pads: [0xb87a30, 0x7a4a9a] },
  gravehollow: { tones: SLATE, mortar: 0x211f2b, trim: 0x767390, trims: SLATE.map((c) => shade(c, 1.34)), trimStuff: SKIN.STONE, metal: DARK_IRON, metalStuff: SKIN.IRON, bench: SLATE.map((c) => shade(c, 1.08)), edge: SLATE.map((c) => shade(c, 1.4)), edgeStuff: SKIN.STONE, pads: [0x3c2a58, 0x2a4440] },
};
const pick = (list, ...k) => list[Math.floor(hash3(k[0], k[1] ?? 0, k[2] ?? 0, 921) * list.length)];
/** A wall that looks at the fight, its face `d` out: `l` runs along it from `w` to -w, so l = w - x. */
const facing = (w, d) => new Wall([w, 0, d], [-1, 0, 0], w * 2);
/** Work laid out looking along +z, turned to look at the fight from `d` out and `x` along. */
const turned = (Js, x, d, fn) => {
  const [J, ...rest] = Js;
  J.in([x, 0, d], Math.PI, () => (rest.length ? turned(rest, x, d, fn) : fn()));
};

/* ---------------------------------------------------- podium, benches, stairs ---------------------------------------------------- */

/** The blocks along the wall's foot and the coping over it, from x0 to x1. */
function podium(K, S, id, x0, x1, seed) {
  const n = Math.max(1, Math.round((x1 - x0) / 1.45));
  const w = facing(0, 0);
  for (let k = 0; k < n; k++) {
    const [a, b] = [x0 + ((x1 - x0) * k) / n, x0 + ((x1 - x0) * (k + 1)) / n];
    block(K, w, -b + 0.006, -a - 0.006, 0, 0.47, 0, 0.25, shade(pick(S.tones, k, 1, seed), 0.86), { skip: 'an', slope: 0.07, stuff: S.stuff });
    // The coping: a band of the house's metal or stone, a slab over it with its edge worn.
    block(K, w, -b + 0.004, -a - 0.004, 3.0, 3.12, -0.1, 0.13, S.metal, { skip: 'afbd', stuff: S.metalStuff });
    block(K, w, -b + 0.008, -a - 0.008, 3.12, 3.5, -0.62, 0.26, pick(S.trims, k, 2, seed), { skip: 'n', slope: 0.05, stuff: S.trimStuff });
  }
  if (id === 'crucible') for (let k = 0; k < n * 3; k++) K.of(SKIN.IRON).orb([x0 + ((x1 - x0) * (k + 0.5)) / (n * 3), 3.3, -0.27], [0.05, 0.05, 0.03], 0x8d8b96, { rows: 3, sides: 6 });
  if (id === 'grand') for (let k = 0; k < n * 5; k++) block(K, w, -(x0 + ((x1 - x0) * (k + 0.72)) / (n * 5)), -(x0 + ((x1 - x0) * (k + 0.28)) / (n * 5)), 2.99, 3.1, 0, 0.21, 0xe8e2d2, { skip: 'af', stuff: SKIN.MARBLE });
  if (id === 'frostfang') {
    // Snow lying over the edge, icicles off it.
    const m = n * 5;
    const hang = (i) => 0.06 + hash3(i, 1, seed, 922) * 0.16;
    K.next();
    K.cloth(m, 3, (i, j) => [x0 + ((x1 - x0) * i) / m, [3.52, 3.56 + hash3(i, 2, seed, 922) * 0.05, 3.5, 3.34 - hang(i)][j], [0.4, 0.05, -0.27, -0.31][j]], (i, j) => mix(0xe6f0fa, 0xb8d2ea, j * 0.24), { stuff: SKIN.SNOW, thin: 0.02, out: [0, 0.6, -1] });
    for (let k = 0; k < n * 6; k++) if (hash3(k, 3, seed, 922) > 0.5) icicle(K, [x0 + ((x1 - x0) * (k + hash3(k, 4, seed, 922))) / (n * 6), 3.2, -0.2 - hash3(k, 5, seed, 922) * 0.07], [0, -1, 0], 0.24 + hash3(k, 6, seed, 922) * 0.42, 0.035, { deep: 0x9ad4f0, pale: 0xe6f8ff, sides: 4 });
  }
  if (id === 'gravehollow') for (let k = 0; k < n; k++) block(K, w, -(x0 + ((x1 - x0) * (k + 0.5)) / n) - 0.09, -(x0 + ((x1 - x0) * (k + 0.5)) / n) + 0.09, 2.78, 3.12, 0, 0.17, pick(S.trims, k, 5, seed), { skip: 'a', taper: 0.13 });
}

/** One row of slabs from (u0 to u1 across it), each with its edge, its shadow under and the riser it stands on. */
function row(K, S, id, t, at, n, seed) {
  const [d0, y] = rowAt(t);
  const lip = d0 - 0.07;
  // The bed they lie on, which is what shows in the joints.
  K.next();
  K.of(SKIN.DARK, X);
  K.face([[at(0, d0), y - 0.11, d0], [at(1, d0), y - 0.11, d0], [at(1, d0 + DEEP), y - 0.11, d0 + DEEP], [at(0, d0 + DEEP), y - 0.11, d0 + DEEP]], UP, S.mortar, { rims: [0, 0, 0, 0] });
  K.face([[at(0, d0), y - 0.77, d0 + 0.06], [at(1, d0), y - 0.77, d0 + 0.06], [at(1, d0), y - 0.1, d0 + 0.06], [at(0, d0), y - 0.1, d0 + 0.06]], [0, 0, -1], S.mortar, { rims: [0, 0, 0, 0] });
  for (let k = 0; k < n; k++) {
    const cut = (q) => (q <= 0 ? 0 : q >= n ? 1 : (q + (hash3(q, t, seed, 923) - 0.5) * 0.3) / n);
    const [a, b] = [cut(k), cut(k + 1)];
    const P = (u, d, h) => [at(u, d), h, d];
    // Old stone has settled: each slab a finger higher or lower than the next.
    const sag = id === 'verdant' ? (hash3(k, t, seed, 924) - 0.7) * 0.05 : (hash3(k, t, seed, 924) - 0.7) * 0.012;
    const Y = y + sag;
    const e = [a + (k ? 0.0007 : 0), b - (k < n - 1 ? 0.0007 : 0)];
    const edge = pick(S.edge, k, t, seed);
    const stone = pick(S.bench, k, t, seed + 1);
    K.next();
    K.of(S.edgeStuff, X);
    K.face([P(e[0], lip, Y), P(e[1], lip, Y), P(e[1], d0 + 0.2, Y), P(e[0], d0 + 0.2, Y)], UP, edge, { rims: [1, 1, -1, 1] });
    K.face([P(e[0], lip, Y - 0.12), P(e[1], lip, Y - 0.12), P(e[1], lip, Y), P(e[0], lip, Y)], [0, 0, -1], edge, { rims: [1, 1, 1, 1] });
    K.face([P(e[0], lip, Y - 0.12), P(e[1], lip, Y - 0.12), P(e[1], d0 + 0.02, Y - 0.12), P(e[0], d0 + 0.02, Y - 0.12)], [0, -1, 0], shade(edge, 0.5), { rims: [0, 0, 0, 0] });
    K.next();
    K.of(S.benchStuff ?? SKIN.STONE, X);
    K.face([P(e[0], d0 + 0.2, Y), P(e[1], d0 + 0.2, Y), P(e[1], d0 + DEEP + 0.03, Y), P(e[0], d0 + DEEP + 0.03, Y)], UP, stone, { rims: [-1, 1, 0, 1], tones: [1, 1, 0.78, 0.78] });
    if (t) K.face([P(e[0], d0 + 0.02, y - 0.77), P(e[1], d0 + 0.02, y - 0.77), P(e[1], d0 + 0.02, Y - 0.1), P(e[0], d0 + 0.02, Y - 0.1)], [0, 0, -1], shade(stone, 0.86), { rims: [0, 1, 0, 1], tones: [0.62, 0.62, 0.8, 0.8] });
    const h = hash3(k, t, seed, 925);
    const m = (a + b) / 2;
    if (id === 'frostfang' ? h > 0.5 : h > 0.76) {
      // A cushion somebody left; on the ice, a hide thrown over the slab.
      const c = pick(S.pads, k, t, seed + 2);
      const x = at(m, d0 + 0.6) + (h - 0.8) * 1.4;
      if (id === 'frostfang') K.cloth(4, 4, (i, j) => {
        const w = (i / 4 - 0.5) * (1.15 + Math.sin(j * 1.9 + h * 9) * 0.16);
        return [x + w, [Y - 0.32 + Math.abs(i - 2) * 0.05, Y + 0.012, Y + 0.03, Y + 0.03, Y + 0.012][j], [lip - 0.02, lip - 0.015, d0 + 0.3, d0 + 0.62, d0 + 0.98 - Math.abs(i - 2) * 0.05][j]];
      }, (i, j) => shade(c, 0.88 + hash3(i, j, k, 926) * 0.22), { stuff: SKIN.LEATHER, thin: 0.015, out: [0, 1, -0.4] });
      else {
        K.box(x - 0.3, Y, d0 + 0.42, x + 0.3, Y + 0.1, d0 + 0.94, c, { stuff: SKIN.CLOTH, skip: 'n' });
        K.box(x - 0.2, Y + 0.1, d0 + 0.5, x + 0.2, Y + 0.13, d0 + 0.86, shade(c, 1.16), { stuff: SKIN.CLOTH, skip: 'n', keep: true });
      }
    }
    if (id === 'verdant') {
      if (h < 0.4) cushion(K, [at(m, d0 + 0.7), Y - 0.01, d0 + 0.8 - h * 0.5], [0.3 + h * 0.9, 0.24 + h * 0.4], 0.07 + h * 0.1, k + t * 9);
      if (h > 0.34 && h < 0.52) fern(K, [at(m, d0 + 1.05), Y, d0 + 1.05], 0.34 + h * 0.3, 5, k + t);
    }
  }
}

/** The stair at a bay's edge, half of it in the bay beside: a quarter of a metre up at every step. */
function stair(K, S, s, seed) {
  for (let q = 0; q < 13; q++) {
    const [d0, d1] = [0.75 + (q * DEEP) / 3, 0.75 + ((q + 1) * DEEP) / 3];
    const y = 2.75 + q * 0.25;
    const to = q === 12 ? WALK : d1;
    const P = (o, d, h) => [s * (half(d) - o), h, d];
    const c = shade(pick(S.bench, q, s, seed), 0.94);
    K.next();
    K.of(S.benchStuff ?? SKIN.STONE, X);
    K.face([P(1, d0 - 0.03, y), P(0, d0 - 0.03, y), P(0, to, y), P(1, to, y)], UP, c, { rims: [1, 0, 0, 1], tones: [1, 1, 0.8, 0.8] });
    K.face([P(1, d0 - 0.03, y - 0.27), P(0, d0 - 0.03, y - 0.27), P(0, d0 - 0.03, y), P(1, d0 - 0.03, y)], [0, 0, -1], shade(c, 0.8), { rims: [0, 0, 1, 1] });
    if (q % 3) K.face([P(1, d0 - 0.03, y - (q % 3) * 0.25), P(1, to, y - (q % 3) * 0.25), P(1, to, y), P(1, d0 - 0.03, y)], [-s, 0, 0], shade(c, 0.74), { rims: [0, 0, 1, 1] });
  }
}

/** The walk behind the last row, and the plain back of the wall over it. */
function walk(K, S, top, seed) {
  for (let k = 0; k < 7; k++) {
    const [a, b] = [k / 7, (k + 1) / 7];
    const at = (u, d) => (u * 2 - 1) * half(d);
    const c = pick(S.bench, k, 7, seed);
    K.next();
    K.of(S.benchStuff ?? SKIN.STONE, X);
    K.face([[at(a, WALK), HIGH, WALK], [at(b, WALK), HIGH, WALK], [at(b, BACK), HIGH, BACK], [at(a, BACK), HIGH, BACK]], UP, c, { rims: [1, 1, 0, 1], tones: [1, 1, 0.66, 0.66] });
    K.face([[at(a, WALK), HIGH - 0.26, WALK], [at(b, WALK), HIGH - 0.26, WALK], [at(b, WALK), HIGH, WALK], [at(a, WALK), HIGH, WALK]], [0, 0, -1], shade(c, 0.86), { rims: [0, 1, 1, 1] });
  }
  if (!top) return;
  K.next();
  K.of(S.stuff ?? SKIN.STONE, X).face([[-half(OUTER), 4, OUTER], [half(OUTER), 4, OUTER], [half(OUTER), top, OUTER], [-half(OUTER), top, OUTER]], [0, 0, 1], shade(S.tones[0], 0.7));
  K.of();
}

/* ---------------------------------------------------- the walls behind ---------------------------------------------------- */

/** Two storeys of arches open to the sky, columns between them, a gilded cornice and a battlement; awnings over the top rows. */
function grandWall([K], S, kind, seed) {
  const w = half(BACK);
  const wide = 2.75;
  for (let q = -1.5; q <= 1.5; q++) {
    const path = roundPath(0.875, 7.375, { jamb: 4, n: 9, y0: 6.5 });
    const arch = (y) => (y < 6.42 ? -1 : y < 7.375 ? 1.1 : y > 8.52 ? -1 : Math.sqrt(Math.max(0, 1.14 ** 2 - (y - 7.375) ** 2)));
    turned([K], q * wide, BACK, () => {
      wallRound(K, path, -wide / 2, wide / 2, 6.5, 8.78, 0, S.mortar);
      K.next();
      K.of(SKIN.STONE).face([[-wide / 2, 6, 0], [wide / 2, 6, 0], [wide / 2, 6.5, 0], [-wide / 2, 6.5, 0]], [0, 0, 1], S.mortar);
      laidRound(K, new Wall([-wide / 2, 0, 0], X, wide), 6, 8.78, S.tones, { row: 0.46, long: 0.95, out: 0.03, seed: seed + q * 3, arch });
      archRing(K, path, 0.24, -1.5, 0.09, S.trims, { stuff: SKIN.MARBLE, proud: 0.03 });
      block(K, new Wall([-1.15, 0, 0], X, 2.3), 0, 2.3, 6.36, 6.5, -1.5, 0.16, S.trims[1], { skip: 'an', stuff: SKIN.MARBLE, slope: 0.03 });
      block(K, new Wall([0, 0, 0], X, 1), -0.13, 0.13, 8.2, 8.66, 0, 0.17, S.trims[3], { skip: 'an', stuff: SKIN.MARBLE, taper: -0.03 });
    });
    turned([K], q * wide, OUTER, () => wallRound(K, path, -wide / 2, wide / 2, 6.5, 8.78, 0, shade(S.tones[0], 0.7)));
    K.in([q * wide, 0, OUTER], 0, () => { wallRound(K, path, -wide / 2, wide / 2, 6.5, 9.5, 0, shade(S.tones[0], 0.74)); K.of(SKIN.STONE).face([[-wide / 2, 4, 0], [wide / 2, 4, 0], [wide / 2, 6.5, 0], [-wide / 2, 6.5, 0]], [0, 0, 1], shade(S.tones[0], 0.7)); });
  }
  for (const s of [-1, 1]) {
    ashlar(K, new Wall([s < 0 ? -5.5 : w, 0, BACK], [-1, 0, 0], w - 5.5), 6, 8.78, { tones: S.tones, mortar: S.mortar, seed, row: 0.46, long: 0.95 });
    K.of(SKIN.STONE).face([[s * 5.5, 4, OUTER], [s * half(OUTER), 4, OUTER], [s * half(OUTER), 9.5, OUTER], [s * 5.5, 9.5, OUTER]], [0, 0, 1], shade(S.tones[0], 0.7));
  }
  for (let q = -2; q <= 2; q++) K.in([q * wide, 6, BACK], Math.PI, () => {
    K.box(-0.24, 0, 0, 0.24, 0.24, 0.3, S.trims[2], { stuff: SKIN.MARBLE, skip: 'an' });
    K.turn([0, 0.24, 0], 'y', [[0.23, 0, S.trims[0], SKIN.MARBLE], [0.25, 0.05, S.trims[0], SKIN.MARBLE], [0.18, 0.12, S.trims[1], SKIN.MARBLE], [0.155, 1.95, S.trims[0], SKIN.MARBLE], [0.19, 1.99, GILT, SKIN.BRASS], [0.17, 2.05, GILT, SKIN.BRASS], [0.25, 2.27, S.trims[3], SKIN.MARBLE]], { sides: 12, from: 0, to: 0.5, stuff: SKIN.MARBLE });
    K.box(-0.28, 2.5, 0, 0.28, 2.62, 0.3, S.trims[3], { stuff: SKIN.MARBLE, skip: 'a' });
  });
  // The cornice: marble, a gilded frieze, dentils, a marble slab.
  const f = facing(w, BACK);
  const run = (y0, y1, out, c, stuff, skip = 'ab') => { for (let k = 0; k < 6; k++) block(K, f, (k * w) / 3 + 0.004, ((k + 1) * w) / 3 - 0.004, y0, y1, 0, out, Array.isArray(c) ? pick(c, k, y0 * 9, seed) : c, { skip, stuff }); };
  run(8.74, 8.9, 0.12, S.trims, SKIN.MARBLE);
  run(8.9, 9.14, 0.07, GILT, SKIN.BRASS, 'abfn');
  for (let k = 0; k < 34; k++) block(K, f, w - 5.75 + k * 0.342, w - 5.75 + k * 0.342 + 0.17, 9.1, 9.24, 0, 0.17, S.trims[0], { skip: 'af', stuff: SKIN.MARBLE });
  run(9.24, 9.5, 0.28, S.trims, SKIN.MARBLE);
  K.of(SKIN.STONE).face([[-w, 9.5, BACK], [w, 9.5, BACK], [half(OUTER), 9.5, OUTER], [-half(OUTER), 9.5, OUTER]], UP, SANDSTONE[2]);
  for (let k = -5; k <= 5; k++) {
    const x = k * 1.03;
    K.box(x - 0.3, 9.5, BACK - 0.02, x + 0.3, 10.24, BACK + 0.4, pick(S.tones, k, 3, seed), { stuff: SKIN.STONE, skip: 'n' });
    K.next();
    K.of(SKIN.MARBLE).hexa([[x - 0.36, 10.24, BACK - 0.09], [x + 0.36, 10.24, BACK - 0.09], [x + 0.36, 10.24, BACK + 0.47], [x - 0.36, 10.24, BACK + 0.47], [x - 0.24, 10.5, BACK + 0.1], [x + 0.24, 10.5, BACK + 0.1], [x + 0.24, 10.5, BACK + 0.28], [x - 0.24, 10.5, BACK + 0.28]], pick(S.trims, k, 4, seed), { skip: 'n' });
  }
  if (kind.startsWith('gate') || kind === 'box') return;
  const dye = kind === 'cloth0' ? 0xb8332a : kind === 'cloth1' ? 0x2b63c4 : 0xc89a34;
  const pole = [-6, -2, 2, 6];
  for (let b = 0; b < 3; b++) {
    const at = (i, j) => {
      const [u, v] = [i / 12, j / 5];
      const dip = Math.sin(u * Math.PI) * (0.12 + v * 0.2) + Math.sin(v * Math.PI) * 0.12;
      return [pole[b] + u * 4, 10.72 - v * 1.72 - dip, BACK - 0.02 - v * 3.05];
    };
    K.cloth(12, 5, at, (i) => (i % 2 ? shade(0xf2e6c6, 0.97 + hash3(i, b, seed, 927) * 0.05) : dye), { stuff: SKIN.CLOTH, thin: 0.02, out: UP, back: 0.62 });
    // The hem, cut in tongues with a gilt edge.
    for (let i = 0; i < 12; i++) {
      const [p, q] = [at(i, 5), at(i + 1, 5)];
      const c = i % 2 ? 0xf2e6c6 : dye;
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, p[2]];
      const tongue = (y, z) => [[p[0], p[1], z], [q[0], q[1], z], [q[0] - 0.02, q[1] - y * 0.62, z], [m[0], m[1] - y, z], [p[0] + 0.02, p[1] - y * 0.62, z]];
      K.next();
      K.of(SKIN.CLOTH);
      K.face(tongue(0.36, p[2] - 0.012), [0, 0, -1], GILT);
      K.face(tongue(0.31, p[2] - 0.018), [0, 0, -1], shade(c, 0.94));
      K.face(tongue(0.36, p[2] + 0.004), [0, 0, 1], shade(c, 0.6));
    }
  }
  K.of();
  for (const x of pole) {
    K.rod([x, 10.78, BACK + 0.12], [x, 8.98, BACK - 3.12], 0.06, 0x7a5130, { sides: 7, stuff: SKIN.WOOD });
    K.orb([x, 8.96, BACK - 3.16], 0.1, GILT, { rows: 5, sides: 8, stuff: SKIN.BRASS });
    K.line([[x, 9.0, BACK - 3.05], [x, 8.2, BACK - 1.4], [x, 7.6, BACK - 0.05]], 0.016, 0xd8c8a0, { sides: 4, stuff: SKIN.ROPE });
  }
}

/** Furnace mouths behind bars, iron bands, and a roofline of gables each with a spike on it. */
function crucibleWall([K, G], S, kind, seed) {
  const w = half(BACK);
  const wide = 3.5;
  const f = facing(w, BACK);
  for (let q = -1; q <= 1; q++) {
    const path = pointedPath(0.94, 7.5, 1.1, { jamb: 5, n: 7, y0: 6.5 });
    const arch = (y) => (y < 6.4 ? -1 : y > 8.78 ? -1 : pointed(1.2, y - 7.5, 1.3));
    turned([K, G], q * wide, BACK, () => {
      wallRound(K, path, -wide / 2, wide / 2, 6.5, 8.8, 0, S.mortar);
      K.of(SKIN.STONE).face([[-wide / 2, 6, 0], [wide / 2, 6, 0], [wide / 2, 6.5, 0], [-wide / 2, 6.5, 0]], [0, 0, 1], S.mortar);
      laidRound(K, new Wall([-wide / 2, 0, 0], X, wide), 6, 8.8, S.tones, { row: 0.47, long: 1.05, out: 0.04, seed: seed + q * 3, arch });
      archRing(K, path, 0.26, -0.7, 0.13, S.trims, { stuff: SKIN.IRON, proud: 0.03 });
      block(K, new Wall([-1.3, 0, 0], X, 2.6), 0, 2.6, 6.28, 6.5, -0.7, 0.22, 0x4f4d57, { skip: 'an', stuff: SKIN.IRON, slope: 0.04 });
      // The fire, white at its foot and red at the crown; bars before it.
      const heat = [0xffe08a, 0xffbe48, 0xff9128, 0xee5f16, 0xc23a0c, 0x8a2408];
      const lines = 6;
      for (let k = 0; k < lines; k++) {
        const [a, b] = [6.5 + (k * 2.1) / lines, 6.5 + ((k + 1) * 2.1) / lines];
        const [p, r] = [pointed(0.94, a - 7.5, 1.1), Math.max(0.02, pointed(0.94, b - 7.5, 1.1))];
        G.next();
        G.of(SKIN.BARE).face([[-p, a, -0.62], [p, a, -0.62], [r, b, -0.62], [-r, b, -0.62]], [0, 0, 1], heat[k]);
      }
      for (let k = -2; k <= 2; k++) K.rod([k * 0.33, 6.5, -0.16], [k * 0.33, 7.5 + pointed(1.05, Math.abs(k) * 0.42, 1.1) * 0.86, -0.16], 0.045, 0x2c2a32, { sides: 6, stuff: SKIN.IRON });
      for (const y of [7.0, 7.62]) K.box(-0.94, y, -0.22, 0.94, y + 0.1, -0.12, 0x3a3842, { stuff: SKIN.IRON });
    });
    // A gable of black stone over each mouth, iron along its slopes.
    const [y0, y1, hw] = [9.36, 11.5, 1.62];
    const gable = new Wall([q * wide + hw, 0, BACK], [-1, 0, 0], hw * 2);
    ashlar(K, gable, y0, y1, { tones: S.tones, mortar: S.mortar, seed: seed + q, row: 0.44, long: 0.9, shape: (y, e) => { const h = hw * Math.max(0, 1 - (y - y0) / (y1 - y0)); return e ? hw + h : hw - h; } });
    K.of(SKIN.STONE).face([[q * wide - hw, y0, BACK + 0.5], [q * wide + hw, y0, BACK + 0.5], [q * wide, y1, BACK + 0.5]], [0, 0, 1], S.tones[1]);
    for (const s of [-1, 1]) K.bar([q * wide + s * (hw + 0.05), y0 - 0.02, BACK + 0.22], [q * wide, y1 + 0.05, BACK + 0.22], 0.62, 0.13, 0x55535e, { stuff: SKIN.IRON, up: [s, 0.76, 0] });
    spike(K, [q * wide, y1 + 0.02, BACK + 0.22], 0.95, 0.13);
    G.of(SKIN.BARE).disc([q * wide, 10.05, BACK - 0.075], 'z', 0.27, 0xff8a24, { sides: 10 });
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; const b = a + TAU / 10; K.bar([q * wide + Math.cos(a) * 0.3, 10.05 + Math.sin(a) * 0.3, BACK - 0.06], [q * wide + Math.cos(b) * 0.3, 10.05 + Math.sin(b) * 0.3, BACK - 0.06], 0.1, 0.1, 0x6a6873, { stuff: SKIN.IRON, skip: 'nf' }); }
    for (const a of [0, 1.05, 2.1]) K.bar([q * wide - Math.cos(a) * 0.28, 10.05 - Math.sin(a) * 0.28, BACK - 0.1], [q * wide + Math.cos(a) * 0.28, 10.05 + Math.sin(a) * 0.28, BACK - 0.1], 0.05, 0.05, 0x2c2a32, { stuff: SKIN.IRON });
  }
  for (const s of [-1, 1]) ashlar(K, new Wall([s < 0 ? -5.25 : w, 0, BACK], [-1, 0, 0], w - 5.25), 6, 8.8, { tones: S.tones, mortar: S.mortar, seed, row: 0.47, long: 1.05 });
  for (let k = 0; k < 6; k++) {
    block(K, f, (k * w) / 3 + 0.005, ((k + 1) * w) / 3 - 0.005, 8.76, 9.36, -0.6, 0.16, pick(S.trims, k, 6, seed), { skip: 'n', stuff: SKIN.IRON });
    for (let i = 0; i < 6; i++) for (const y of [8.86, 9.24]) K.of(SKIN.IRON).orb(f.at(((k + (i + 0.5) / 6) * w) / 3, y, 0.17), [0.045, 0.045, 0.03], 0x8a8894, { rows: 3, sides: 6 });
  }
  K.of(SKIN.STONE).face([[-w, 9.3, BACK + 0.5], [w, 9.3, BACK + 0.5], [half(OUTER), 9.3, OUTER], [-half(OUTER), 9.3, OUTER]], UP, S.tones[1]);
  for (const x of [-1.75, 1.75]) {
    lavaCrack(K, G, f, w - x, 6.1, 2.4, seed + x * 4, { w: 0.09 });
    spike(K, [x, 9.36, BACK + 0.2], 1.15, 0.12);
    K.chain(Array.from({ length: 9 }, (_, k) => [x - 1.5 + (k / 8) * 3, 8.86 - Math.sin((k / 8) * Math.PI) * 0.42, BACK - 0.26]), 0.075, 0x6a6872);
  }
  void kind;
}

/** A palisade of ice, every stake its own height, snow drifted against its foot. */
function frostWall([K], S, kind, seed) {
  for (const [n, d, r, low] of [[4, BACK + 0.55, 0.98, 0], [4.5, BACK + 1.35, 0.9, 1.1]]) for (let q = -n; q <= n; q++) {
    const h = (k) => hash3(q * 2 + 20, k, seed, 928);
    icicle(K, [q * 1.68 + (h(1) - 0.5) * 0.2, 4.6, d + (h(2) - 0.5) * 0.3], [(h(3) - 0.5) * 0.12, 1, (h(4) - 0.5) * 0.1 - 0.03], 4.7 + low + h(5) * 2.5, r * (0.9 + h(6) * 0.24), { deep: 0x5aa6d2, pale: 0xdaf3ff, turn: h(7) * 6 });
  }
  const m = 18;
  K.next();
  K.cloth(m, 3, (i, j) => { const x = (i / m - 0.5) * 15.2; const h = fbm(x * 0.5 + seed, 1, 929, 2); return [x, HIGH - 0.02 + [0, 0.24, 0.6, 1.05][j] * (0.4 + h * 1.1), BACK - 0.75 + [0, 0.3, 0.6, 0.98][j] - h * 0.3]; }, (i, j) => mix(0xb4cee6, 0xe4eef9, j * 0.3), { stuff: SKIN.SNOW, thin: 0.02, out: [0, 1, -1] });
  for (let k = 0; k < 7; k++) icicle(K, [(k - 3) * 2.1 + hash3(k, 1, seed, 930) - 0.5, HIGH, BACK - 0.1], [(hash3(k, 2, seed, 930) - 0.5) * 0.7, 1, -0.35], 0.7 + hash3(k, 3, seed, 930) * 0.8, 0.2, { deep: 0x7cc4e8, pale: 0xe6f8ff, turn: k });
  void kind;
}

/** What is left of a wall of the old people: its head fallen, daylight in its windows, the forest coming over the top. */
function verdantWall([K], S, kind, seed) {
  const w = half(BACK);
  const f = facing(w, BACK);
  const steps = [[1.12, 6.5, 8.1], [0.78, 8.1, 8.55], [0.42, 8.55, 9.0]];
  for (const x of [-3.7, 0, 3.7]) for (const [hw, a, b] of steps) f.hole(w - x - hw, a, w - x + hw, b);
  ashlar(K, f, 6, 9.2, { tones: S.tones, mortar: S.mortar, seed, row: 0.45, long: 1.1, out: 0.04 });
  for (const x of [-3.7, 0, 3.7]) for (const [hw, a, b] of steps) {
    const c = shade(S.tones[2], 0.72);
    K.next();
    K.of(SKIN.STONE);
    for (const s of [-1, 1]) K.face([[x + s * hw, a, BACK], [x + s * hw, a, OUTER], [x + s * hw, b, OUTER], [x + s * hw, b, BACK]], [-s, 0, 0], c, { rims: [1, 0, 1, 1] });
    const next = { 1.12: 0.78, 0.78: 0.42, 0.42: 0 }[hw];
    for (const s of [-1, 1]) K.face([[x + s * hw, b, BACK], [x + s * next, b, BACK], [x + s * next, b, OUTER], [x + s * hw, b, OUTER]], [0, -1, 0], shade(c, 0.7), { rims: [1, 1, 0, 0] });
    if (a === 6.5) K.box(x - hw - 0.16, 6.36, BACK - 0.14, x + hw + 0.16, 6.52, OUTER, S.trim, { stuff: SKIN.STONE });
  }
  // The far side, for daylight to come through: plain stone about the same windows.
  const back = new Wall([-half(OUTER), 0, OUTER], X, half(OUTER) * 2);
  for (const x of [-3.7, 0, 3.7]) for (const [hw, a, b] of steps) back.hole(half(OUTER) + x - hw, a, half(OUTER) + x + hw, b);
  for (const [l0, l1, a, b] of [...back.course(4, 6.5), ...back.course(6.5, 9.2)]) { K.next(); K.of(SKIN.STONE).face([back.at(l0, a), back.at(l1, a), back.at(l1, b), back.at(l0, b)], [0, 0, 1], shade(S.tones[1], 0.7)); }
  // A band of jade with a sign in every other stone, and what still stands over it.
  const high = (x) => 9.7 + fbm((x + 40) * 0.4 + kind.length * 3.7 + seed, 2.5, 137, 3) * 3.4 - 0.7;
  for (let k = 0; k < 14; k++) {
    const l = (k * w) / 7;
    block(K, f, l + 0.01, l + w / 7 - 0.01, 9.2, 9.54, -0.9, 0.1, JADE[k % 3], { skip: 'an', stuff: SKIN.MARBLE });
    if (k % 2) for (const q of [0, 1, 2]) block(K, f, l + 0.25 + q * 0.2, l + 0.37 + q * 0.2, 9.28 + (q === 1 ? 0.06 : 0), 9.46, 0.1, 0.13, 0x9fe8d4, { skip: 'a', stuff: SKIN.MARBLE });
  }
  const tops = [];
  for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) {
    const x0 = -w + (k + (r % 2) * 0.5) * (w / 7);
    const x = x0 + w / 14;
    const y = 9.54 + r * 0.45;
    if (y + 0.3 > high(x) || Math.abs(x) > w) continue;
    const ends = y + 0.75 > high(x);
    K.box(x0 + 0.012, y, BACK - 0.03 - hash3(r, k, seed, 931) * 0.04, x0 + w / 7 - 0.012, y + 0.44, BACK + 0.8, pick(S.tones, r, k, seed), { stuff: SKIN.STONE, skip: 'nc' });
    if (ends) tops.push([x, y + 0.44]);
  }
  tops.forEach(([x, y], k) => {
    if (hash3(k, 1, seed, 932) > 0.3) cushion(K, [x, y - 0.01, BACK + 0.36], [0.52, 0.36], 0.12, k + seed);
    if (hash3(k, 2, seed, 932) > 0.5) creeper(K, [x + 0.2, y + 0.04, BACK - 0.08], [0, 0, -1], 0.9 + hash3(k, 3, seed, 932) * 2.6, { seed: k + seed, flower: hash3(k, 4, seed, 932) > 0.7 ? 0xff7ab0 : null, size: 0.17 });
    if (hash3(k, 5, seed, 932) > 0.66) fern(K, [x - 0.2, y, BACK + 0.3], 0.62, 6, k);
  });
  // The creeper hangs down the face of the podium too, thick in places.
  for (let k = 0; k < 12; k++) {
    const x = -5.1 + (k + hash3(k, 6, seed, 932)) * 0.86;
    if (Math.abs(x) < 3.9 && kind.startsWith('gate')) continue;
    if (Math.abs(x) < 3.2 && kind === 'box') continue;
    const long = fbm(x * 0.5 + kind.length, 1, 139, 2) * 4 - 0.9;
    if (long > 0.5) creeper(K, [x, 3.52, -0.29], [0, 0, -1], Math.min(2.9, long), { seed: k + seed * 3, flower: [0xff7ab0, 0xffd24a, 0xffffff, null][k % 4], size: 0.17 });
  }
}

/** Tall lancets with a cold light behind them, a buttress between each two, iron cresting along the top. */
function graveWall([K, G], S, kind, seed) {
  const w = half(BACK);
  const wide = 3.75;
  const f = facing(w, BACK);
  for (const x of [-wide, 0, wide]) f.hole(w - x - 0.72, 6.62, w - x + 0.72, 9.3);
  ashlar(K, f, 6, 10, { tones: S.tones, mortar: S.mortar, seed, row: 0.48, long: 1.05, out: 0.035 });
  for (const x of [-wide, 0, wide]) {
    lancet(K, G, f, w - x, 6.62, 1.44, 3.0, [0x1f6a52, 0x2f9a74, 0x48c496, 0x7affcf, 0xb4ffe4], { t: 0.24, out: 0.2, color: S.trims[0], mull: 1, trans: 3, iron: true, hood: true });
    // The corners of the opening over the head of the lancet are stone.
    K.next();
    K.of(SKIN.STONE);
    for (const s of [-1, 1]) K.face([f.at(w - x + s * 0.72, 8.4, 0.02), f.at(w - x + s * 0.72, 9.31, 0.02), f.at(w - x, 9.31, 0.02)], f.n, S.tones[1], { rims: [0, 0, 0] });
  }
  const tones = S.tones.map((c) => shade(c, 1.12));
  for (const x of [-wide / 2, wide / 2]) {
    K.in([0, 6, 0], 0, () => buttress(K, f, w - x, [[1.9, 0.62, 0.34], [3.7, 0.4, 0.28]], tones, { trim: S.trims[1], band: SKIN.STONE, slope: 0.4 }));
    pinnacle(K, [x, 10.42, BACK + 0.02], 1.55, 0.2, tones, { trim: S.trims[0], band: SKIN.STONE });
  }
  for (let k = 0; k < 6; k++) block(K, f, (k * w) / 3 + 0.004, ((k + 1) * w) / 3 - 0.004, 10, 10.42, -0.7, 0.18, pick(S.trims, k, 7, seed), { skip: 'n', slope: 0.06 });
  K.of(SKIN.STONE).face([[-w, 10.36, BACK + 0.6], [w, 10.36, BACK + 0.6], [half(OUTER), 10.36, OUTER], [-half(OUTER), 10.36, OUTER]], UP, S.tones[1]);
  // The cresting: spears of iron on a rail, every fourth of them taller.
  K.rod([-5.6, 10.62, BACK + 0.05], [5.6, 10.62, BACK + 0.05], 0.03, 0x3a3c46, { sides: 5, stuff: SKIN.IRON });
  for (let k = -11; k <= 11; k++) {
    const x = k * 0.5;
    if (Math.abs(Math.abs(x) - wide / 2) < 0.22) continue;
    const h = k % 4 === 0 ? 1.3 : 0.86;
    K.turn([x, 10.4, BACK + 0.05], 'y', [[0.032, 0], [0.026, h - 0.3, 0x41444e], [0.075, h - 0.22, 0x4c4f5a], [0.05, h - 0.16, 0x4c4f5a], [0, h, 0x6a6e7a]], { sides: 5, stuff: SKIN.IRON, color: 0x41444e });
  }
  void kind;
}

const WALLS = { grand: [grandWall, 0], crucible: [crucibleWall, 9.3], frostfang: [frostWall, 7], verdant: [verdantWall, 0], gravehollow: [graveWall, 10.4] };

/* ---------------------------------------------------- the lords' seats ---------------------------------------------------- */

/** Where the lords of the city sit: a floor on corbels behind a balustrade, four gilded posts, a high seat. */
function lordsBox([K], S, id, cloth) {
  const w = 3;
  const [front, y] = [-0.5, 3.5];
  const wall = facing(w, front);
  ashlar(K, wall, 0.5, 3.1, { tones: S.tones, mortar: S.mortar, seed: 61, row: 0.52, long: 1.2, stuff: S.stuff });
  block(K, wall, -0.05, w * 2 + 0.05, 0, 0.5, -0.5, 0.12, shade(S.trims[1], 0.9), { skip: 'an', slope: 0.06, stuff: S.trimStuff });
  for (const s of [-1, 1]) {
    ashlar(K, new Wall([s * w, 0, s > 0 ? 3.5 : front], [0, 0, s > 0 ? -1 : 1], 4), 0.5, 3.1, { tones: S.tones, mortar: S.mortar, seed: 62 + s, row: 0.52, long: 1.2, stuff: S.stuff });
    K.box(s * (w - 0.62), 0.5, front - 0.1, s * w + s * 0.06, 3.1, front + 0.4, S.trims[2], { stuff: S.trimStuff, skip: 'n' });
  }
  for (let k = 0; k < 4; k++) K.box(-w - 0.16 + k * 1.58 + 0.005, 3.1, front - 0.2, -w - 0.16 + (k + 1) * 1.58 - 0.005, 3.42, 3.6, S.trims[k % S.trims.length], { stuff: S.trimStuff, skip: k % 2 ? 'n' : 'n' });
  K.box(-w - 0.1, 3.0, front - 0.13, w + 0.1, 3.1, 3.5, S.metal, { stuff: S.metalStuff });
  // A floor of squares, a runner to the seat.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { K.next(); K.of(SKIN.MARBLE).face([[-w + i, y, front + j], [-w + i + 1, y, front + j], [-w + i + 1, y, front + j + 1], [-w + i, y, front + j + 1]].map(([a, b, c]) => [a, b, c]), UP, (i + j) % 2 ? mix(S.trims[0], 0xffffff, 0.1) : shade(S.tones[0], 0.8), { rims: [1, 1, 1, 1] }); }
  K.cloth(2, 6, (i, j) => [(i - 1) * 0.6, y + 0.02 + (j === 6 ? 0.36 : 0), front + 0.5 + Math.min(j, 5) * 0.32 + (j === 6 ? 0.02 : 0)], (i) => shade(cloth, i === 1 ? 1 : 1.04), { stuff: SKIN.CLOTH, thin: 0.01, out: UP });
  // The balustrade.
  for (const s of [-1, 0, 1]) K.box(s * (w - 0.2) - 0.2, y, front - 0.14, s * (w - 0.2) + 0.2, y + 0.84, front + 0.24, S.trims[0], { stuff: S.trimStuff, skip: 'n' });
  K.box(-w - 0.08, y + 0.72, front - 0.18, w + 0.08, y + 0.86, front + 0.28, S.trims[3 % S.trims.length], { stuff: S.trimStuff });
  for (let k = 0; k < 12; k++) {
    const x = -2.44 + k * 0.4 + (k > 5 ? 0.48 : 0);
    K.turn([x, y, front + 0.05], 'y', [[0.09, 0], [0.09, 0.06], [0.045, 0.12], [0.1, 0.32], [0.045, 0.56], [0.085, 0.66], [0.085, 0.72]], { sides: 7, stuff: S.trimStuff, color: S.trims[1] });
  }
  // The posts that carry the awning.
  for (const x of [-w + 0.25, w - 0.25]) for (const d of [front + 0.28, 3.24]) {
    const m = { frostfang: [0xe8f4fc, SKIN.ICE], verdant: [0x7a5130, SKIN.WOOD], crucible: [0x5b5964, SKIN.IRON], gravehollow: [0x605e72, SKIN.STONE] }[id] || [MARBLE[3], SKIN.MARBLE];
    K.turn([x, y, d], 'y', [[0.24, 0, S.metal, S.metalStuff], [0.24, 0.12, S.metal, S.metalStuff], [0.16, 0.2, ...m], [0.13, 2.85, ...m], [0.2, 2.92, S.metal, S.metalStuff], [0.17, 3.0, S.metal, S.metalStuff], [0.28, 3.3, S.metal, S.metalStuff], [0.28, 3.4, S.metal, S.metalStuff]], { sides: 10, stuff: m[1], color: m[0] });
  }
  // The high seat on its step.
  K.box(-1.05, y, 1.95, 1.05, y + 0.18, 3.2, S.trims[0], { stuff: S.trimStuff, skip: 'n' });
  K.box(-0.72, y + 0.18, 2.2, 0.72, y + 0.36, 3.1, S.trims[1], { stuff: S.trimStuff, skip: 'n' });
  const s0 = y + 0.36;
  K.box(-0.5, s0, 2.3, 0.5, s0 + 0.42, 2.95, 0x5a3a22, { stuff: SKIN.WOOD, skip: 'n' });
  K.box(-0.4, s0 + 0.42, 2.28, 0.4, s0 + 0.54, 2.86, cloth, { stuff: SKIN.CLOTH, skip: 'n' });
  for (const s of [-1, 1]) {
    K.box(s * 0.5, s0 + 0.42, 2.34, s * 0.62, s0 + 0.76, 2.95, GILT, { stuff: SKIN.BRASS, skip: 'n' });
    K.orb([s * 0.56, s0 + 0.82, 2.38], 0.1, GILT, { rows: 5, sides: 8, stuff: SKIN.BRASS });
    K.turn([s * 0.56, s0, 2.93], 'y', [[0.07, 0], [0.06, 1.75], [0.1, 1.82], [0.07, 1.9], [0, 2.12]], { sides: 8, stuff: SKIN.BRASS, color: GILT });
  }
  K.box(-0.52, s0 + 0.5, 2.86, 0.52, s0 + 1.72, 2.96, cloth, { stuff: SKIN.CLOTH });
  for (let k = 0; k < 3; k++) K.orb([(k - 1) * 0.26, s0 + 1.76 + (k === 1 ? 0.12 : 0), 2.92], [0.15, 0.15 + (k === 1 ? 0.1 : 0), 0.06], GILT, { rows: 5, sides: 9, stuff: SKIN.BRASS });
  for (let k = 0; k < 6; k++) K.orb([((k % 3) - 1) * 0.28, s0 + 0.86 + Math.floor(k / 3) * 0.44, 2.85], [0.03, 0.03, 0.02], GILT, { rows: 3, sides: 6, stuff: SKIN.BRASS });
}

/* ---------------------------------------------------- a bay ---------------------------------------------------- */

/** One bay of coliseum `id`: `kind` is gate0, gate1, box, cloth0, cloth1 or lamp (see BAYS in shell.js). */
export function buildBay(id, kind, cloth = 0xb03026) {
  const S = STYLE[id];
  const seed = { gate0: 3, gate1: 3, box: 5, cloth0: 7, cloth1: 7, lamp: 11 }[kind] ?? 13;
  const J = trio(seed * 31 + id.length);
  const [K] = J;
  const gate = kind.startsWith('gate');
  const open = gate ? 3.5 : kind === 'box' ? 3 : 0;
  const w = half(0);
  for (const [a, b] of open ? [[-w, -open], [open, w]] : [[-w, w]]) podium(K, S, id, a, b, seed);
  for (let t = 0; t < ROWS; t++) {
    const edge = (d) => half(d) - 1;
    if (open && t < 2) for (const s of [-1, 1]) row(K, S, id, t, (u, d) => s * (open + (edge(d) - open) * (s > 0 ? u : 1 - u)), 1, seed + s);
    else row(K, S, id, t, (u, d) => (u * 2 - 1) * edge(d), Math.round((edge(rowAt(t)[0]) * 2) / 1.9), seed);
  }
  for (const s of [-1, 1]) stair(K, S, s, seed);
  const [wall, top] = WALLS[id];
  walk(K, S, top, seed);
  wall(J, S, kind, seed);
  if (kind === 'box') lordsBox(J, S, id, cloth);
  return pieces(...J);
}
export { facing, half, pick, turned, go };
