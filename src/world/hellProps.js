import { hash3, mix } from '../engine/voxel.js';
import { GLOW } from '../entities/piratePaint.js';
import { pitMark } from '../entities/hellModel.js';
import { both, carveForm, ell, hoop, links, path, plates, slab, toneAt, vnoise } from '../entities/giantForm.js';
import { cast, cup, outcrop } from './denStone.js';
import { J } from './models.js';

/**
 * What stands in the Hellmaw (src/world/hellmaw.js), carved with src/entities/giantForm.js: black horn that grows out
 * of the floor, black iron, chain, cages, old bone and the red fire of the Pit. A unit is a metre, y 0 the floor.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const HORN = [0x18131a, 0x2a2128, 0x42343a, 0x605050, 0x86746c, 0xb4a294];
const IRON = [0x201f28, 0x32313c, 0x494856, 0x646374, 0x868598, 0xb2b0c2];
const BONE = [0x4e3e2e, 0x7a6448, 0xa28a66, 0xc6ae86, 0xe0cca4, 0xf2e6c8];
const ROCK = [0x2c1a20, 0x44282e, 0x5e3a3e, 0x7c5250, 0x9a6e66];
const RAG = [0x2a060c, 0x4a0c14, 0x741420, 0xa01e2a, 0xc83a3a];
const BRASS = [0x3c240c, 0x644012, 0x92641e, 0xc08c32, 0xe8bc5a];
const WOOD = [0x120c0c, 0x221614, 0x36221c, 0x4e3226];
const DEEP = 0x7a0814 | GLOW;
const FIRE = 0xff2a3c | GLOW;
const HOT = 0xffa08a | GLOW;
const WHITE = 0xffe8d8 | GLOW;

const mod = (v, n) => ((v % n) + n) % n;
const h1 = (i, s, k = 0) => hash3(i, k, s, 801);
const grain = (q, f, s) => vnoise(q.x * f, q.y * f, q.z * f, s) - 0.5;
/** Horn: grown in rings, paler toward the point (`t` 0 at the root to 1). */
const horn = (q, t, pitch = 0.42) => toneAt(HORN, 0.12 + t * 0.62 + (mod(q.shape.along ? q.shape.along(q.x, q.y, q.z) * (q.shape.len || 6) : q.y, pitch) < pitch * 0.3 ? -0.14 : 0.05) + q.ny * 0.08 + grain(q, 2.2, 811) * 0.24);
const iron = (q, more = 0) => (grain(q, 1.7, 812) > 0.3 ? 0x5c3022 : toneAt(IRON, 0.4 + q.ny * 0.2 + q.nz * 0.08 - q.crease * 0.2 + more + grain(q, 3, 813) * 0.24));
const cracks = plates(1.1, 814, 1.6);
const bone = (q, more = 0) => (cracks(q.x, q.y, q.z).edge < 0.035 ? BONE[0] : toneAt(BONE, 0.56 + q.ny * 0.2 - q.crease * 0.3 + more + grain(q, 1.4, 815) * 0.4));
const rock = (q, more = 0) => toneAt(ROCK, 0.42 + q.ny * 0.3 - q.crease * 0.24 + more + grain(q, 1.1, 816) * 0.6);
/** Fire at `k` from its cool edge (0) to its heart (1). */
const heat = (k) => (k > 0.82 ? WHITE : k > 0.56 ? HOT : k > 0.24 ? FIRE : DEEP);
const brass = (q, more = 0) => toneAt(BRASS, 0.5 + q.ny * 0.26 + more + grain(q, 3, 817) * 0.24);
/** A long shape that knows how long it is, for the rings on it. */
const grown = (tag, pts, r0, r1, o) => Object.assign(path(tag, pts, r0, r1, { hard: true, ...o }), { len: pts.slice(1).reduce((l, p, i) => l + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0) });

/** Tongues of fire standing on `at`, `w` across and `tall` high, for a model that carries its own. */
const flames = ([x, y, z], w, tall) => [0, 1, 2, 3, 4].map((k) => { const a = k * 2.5; const o = k ? w * 0.5 : 0; const h = tall * (k ? 0.5 + (k % 2) * 0.2 : 1); return path('flame', [[x + Math.cos(a) * o, y - 0.1, z + Math.sin(a) * o], [x + Math.cos(a) * o * 1.3, y + h * 0.4, z + Math.sin(a) * o * 1.3], [x + Math.cos(a) * o * 0.6, y + h, z + Math.sin(a) * o * 0.6]], w * 0.42, 0.04, { hard: true }); });

/* ------------------------------------------------------------ horn, bone and rock ------------------------------------------------------------ */

/** A shoulder of the Pit's rock standing out of a wall, some of it split by the fire. */
export const buildPitOutcrop = (seed) => outcrop(seed, { rock: (x, y, z, s, t = 0.5) => J(mix(0x382228, 0x8c5e58, Math.min(1, hash3(x >> 1, y >> 1, z >> 1, s) * 0.35 + t * 0.6)), x, y, z, s, 0.09), glow: 0xe01a2c, glowHi: 0xff8a78, cover: 0x3a2c2e });

/** Fangs of black horn come up through the floor, leaning out from one root, the fire showing where the floor split. */
export function buildFangs(seed, tall = 4.2, n = 6) {
  const shapes = [ell('root', [0, 0, 0], [1.25, 0.5, 1.15])];
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + h1(k, seed) * 0.8;
    const h = tall * (k ? 0.34 + h1(k, seed, 1) * 0.42 : 1);
    const o = k ? 0.5 + h1(k, seed, 2) * 0.42 : 0.05;
    const lean = k ? 0.5 + h1(k, seed, 3) * 0.6 : 0.24;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    shapes.push(grown('horn', [[c * o, -0.4, s * o], [c * (o + lean * 0.8), h * 0.42, s * (o + lean * 0.8)], [c * (o + lean * 0.6), h * 0.78, s * (o + lean * 0.6)], [c * (o + lean * 0.1), h, s * (o + lean * 0.1)]], 0.2 + h * 0.055, 0.05));
  }
  return cast(carveForm({
    K: 9, box: [-2.4, 2.4, 0, tall + 0.2, -2.4, 2.4], shapes, blend: 0.4, core: HORN[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'root' ? (vnoise(q.x * 1.8, q.y, q.z * 1.8, seed) > 0.62 ? heat(0.2 + vnoise(q.x * 5, 0, q.z * 5, seed) * 0.6) : rock(q)) : horn(q, q.shape.along(q.x, q.y, q.z))),
  }), 1);
}

/** One rib of something far bigger than the Tyrant, standing out of the wall's foot and curving in over the hall (+z). */
export function buildGiantRib(seed, tall = 11) {
  const f = tall / 11;
  const bow = 0.9 + h1(1, seed) * 0.3;
  const spine = [[0, -0.5, 0.6 * f], [0.1, 3 * f, -0.9 * bow * f], [0, 6.6 * f, -0.7 * f], [-0.1, 9.4 * f, 1.2 * f], [0, 11 * f, 4.4 * f]];
  const shapes = [
    path('bone', spine, 0.72 * f, 0.16 * f, { hard: true, flat: 0.8 }), ell('bone', [0, 0, 0.5 * f], [1.1 * f, 0.9, 1 * f]), ell('knob', [0.05, 0.9, 0.2 * f], [0.9 * f, 0.7, 0.8 * f]),
    ...links('chain', [0.1, 5.2 * f, -0.2 * f], [0.3, 3.1 * f, 0.7 * f], 0.2, 0.17),
  ];
  return cast(carveForm({
    K: 7, box: [-1.5, 1.5, 0, 11.6 * f, -2.2 * f, 5 * f], shapes, blend: 0.5, core: BONE[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'chain') return iron(q);
      // Iron bands where it was broken and mended, and the mark burnt into the front of it.
      for (const y of [2.6, 7.2]) if (Math.abs(q.y - y * f) < 0.2) return iron(q, 0.1);
      if (q.nz > 0.3 && pitMark(q.x, q.y - 4.4 * f, 0.42 * f)) return FIRE;
      return bone(q, -0.14 + q.y / tall * 0.2);
    },
  }), 1);
}

/** The skull of a thing that was: shapes, `s` metres across the brow, looking along +z from (x, y, z). `horns` true for the horned. */
function skull(x, y, z, s, turn = 0, horns = false) {
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  const at = (a, b, d) => [x + (a * c + d * n) * s, y + b * s, z + (-a * n + d * c) * s];
  return [
    ell('skull', at(0, 0.62, -0.1), [0.52 * s, 0.5 * s, 0.56 * s]), ell('skull', at(0, 0.32, 0.26), [0.36 * s, 0.3 * s, 0.3 * s]),
    ...both((k) => [ell('eye', at(k * 0.2, 0.52, 0.42), [0.14 * s, 0.13 * s, 0.16 * s], { hard: true }), ...(horns ? [grown('horn', [at(k * 0.4, 0.8, -0.1), at(k * 0.84, 1.02, -0.2), at(k * 1.06, 1.42, 0), at(k * 0.94, 1.76, 0.2)], 0.16 * s, 0.03 * s)] : [])]),
    slab('teeth', at(0, 0.12, 0.34), [0.22 * s, 0.1 * s, 0.14 * s], 0.05 * s),
  ];
}
const skullPaint = (q, lit) => (q.tag === 'eye' ? (lit ? heat(0.4 + vnoise(q.x * 4, q.y * 4, q.z * 4, 818) * 0.6) : 0x140a0a) : q.tag === 'teeth' ? (mod((q.x + q.z) * 7, 1) < 0.3 ? BONE[0] : BONE[5]) : q.tag === 'horn' ? horn(q, q.shape.along(q.x, q.y, q.z)) : bone(q));

/** A heap of skulls with candles of hellfire standing in it. */
export function buildSkullHeap(seed, w = 1.5) {
  const shapes = [ell('heap', [0, 0, 0], [w, 0.7 * w, w])];
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4 + h1(k, seed) * 0.5;
    const o = w * (k < 1 ? 0 : k < 5 ? 0.42 : 0.92);
    const y = k < 1 ? 0.62 * w : k < 5 ? 0.34 * w : 0;
    shapes.push(...skull(Math.cos(a) * o, y, Math.sin(a) * o, 0.56 + h1(k, seed, 1) * 0.2, -a + Math.PI / 2 + (h1(k, seed, 2) - 0.5), k % 4 === 0));
  }
  for (let k = 0; k < 3; k++) {
    const a = 1 + k * 2.1;
    const p = [Math.cos(a) * w * 0.7, 0.62 * w, Math.sin(a) * w * 0.7];
    shapes.push(path('wax', [p, [p[0], p[1] + 0.42, p[2]]], 0.12, 0.1, { hard: true }), path('fire', [[p[0], p[1] + 0.46, p[2]], [p[0], p[1] + 0.84, p[2]]], 0.1, 0.03, { hard: true }));
  }
  return cast(carveForm({
    K: 10, box: [-w - 0.6, w + 0.6, 0, w + 1.5, -w - 0.6, w + 0.6], shapes, blend: 0.1, core: BONE[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'heap' ? toneAt(BONE, 0.1 + grain(q, 4, 819) * 0.6) : q.tag === 'wax' ? 0x7a1a20 : q.tag === 'fire' ? heat(0.9 - q.shape.along(q.x, q.y, q.z) * 0.6) : skullPaint(q, false)),
  }), 1);
}

/** Bits of bone, broken chain and thorns, flat enough to walk over. */
export function buildLitter(seed) {
  const shapes = [];
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + h1(k, seed) * 2;
    const o = 0.2 + h1(k, seed, 1) * 0.8;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const t = h1(k, seed, 2) * 6;
    const l = 0.16 + h1(k, seed, 3) * 0.24;
    if (k % 3 === 2) shapes.push(...links('chain', [x, 0.04, z], [x + Math.cos(t) * l * 2.4, 0.04, z + Math.sin(t) * l * 2.4], 0, 0.09));
    else shapes.push(path(k % 3 ? 'bone' : 'horn', [[x, 0.05, z], [x + Math.cos(t) * l, 0.07, z + Math.sin(t) * l]], 0.07, 0.05, { hard: true }));
  }
  return cast(carveForm({ K: 14, box: [-1.6, 1.6, 0, 0.3, -1.6, 1.6], shapes, core: BONE[1], paint: (q) => (q.d > 0 ? 0 : q.tag === 'chain' ? iron(q) : q.tag === 'horn' ? HORN[2] : bone(q)) }), 1);
}

/* ------------------------------------------------------------ iron and chain ------------------------------------------------------------ */

/** A black iron bowl on three clawed legs, horns round its rim. The fire in it is drawn apart, at 1.7 m, unless it is to be cut in with it (`lit`). */
export function buildHellBowl(seed, lit = false) {
  const shapes = [
    ...(lit ? flames([0, 1.6, 0], 0.7, 2) : []),
    cup('bowl', [0, 1.15, 0], [[0, 0.3], [0.12, 0.62], [0.34, 0.88], [0.56, 0.98]], 0.14), ell('coal', [0, 1.5, 0], [0.8, 0.22, 0.8], { hard: true }),
    ...[0, 1, 2].flatMap((k) => {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return [path('leg', [[c * 0.62, 1.3, s * 0.62], [c * 0.94, 0.7, s * 0.94], [c * 0.66, 0.24, s * 0.66], [c * 1.02, 0.04, s * 1.02]], 0.13, 0.08, { hard: true })];
    }),
    ...Array.from({ length: 6 }, (_, k) => {
      const a = (k / 6) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return grown('horn', [[c * 0.92, 1.56, s * 0.92], [c * 1.2, 1.76, s * 1.2], [c * 1.12, 2.16, s * 1.12]], 0.11, 0.03);
    }),
    ...[0.4, 2.5, 4.6].flatMap((a) => links('chain', [Math.cos(a) * 0.98, 1.6, Math.sin(a) * 0.98], [Math.cos(a) * 1.06, 0.9, Math.sin(a) * 1.06], 0, 0.1)),
  ];
  return cast(carveForm({ K: 11, box: [-1.4, 1.4, 0, lit ? 3.7 : 2.3, -1.4, 1.4], shapes, core: IRON[0], paint: (q) => (q.d > 0 ? 0 : q.tag === 'flame' ? heat(1.05 - (q.y - 1.6) / 2) : q.tag === 'coal' ? heat(0.3 + vnoise(q.x * 5, q.y * 5, q.z * 5, seed) * 0.7) : q.tag === 'horn' ? horn(q, q.shape.along(q.x, q.y, q.z), 0.16) : q.tag === 'bowl' && Math.abs(q.y - 1.5) < 0.05 ? DEEP : iron(q)) }), 1);
}

/** A pillar of the Pit's stone, four-sided and drawn in to a point of horn: a horned skull on the face of it, chain wound round it. */
export function buildPitPillar(seed, tall = 8) {
  const w = 0.95;
  const wide = (y) => w * (1.12 - 0.42 * Math.min(1, y / tall)) + (y < 0.7 ? 0.24 : 0);
  const body = { tag: 'stone', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - wide(y), Math.abs(z) - wide(y), (Math.abs(x) + Math.abs(z)) * 0.72 - wide(y) * 1.16, -y, y - tall) };
  const shapes = [
    body,
    grown('horn', [[0, tall - 0.3, 0], [0.1, tall + 1, -0.1], [-0.1, tall + 2, 0.1]], 0.5, 0.05),
    ...both((s) => grown('horn', [[s * 0.4, tall - 0.4, 0], [s * 1.1, tall + 0.3, 0], [s * 1.24, tall + 1.4, 0.1]], 0.26, 0.04)),
    ...skull(0, tall * 0.62, 0.68, 1.25, 0, true),
  ];
  const wind = (y, x, z) => { const a = Math.atan2(x, z) / (Math.PI * 2); return mod(y / 0.86 + a, 1); };
  return cast(carveForm({
    K: 8, box: [-1.7, 1.7, 0, tall + 2.2, -1.4, 1.8], shapes, shell: 0.16, blend: 0.1, core: ROCK[0],
    paint: (q) => {
      const { x, y, z, d, tag } = q;
      if (tag === 'stone') {
        // Chain wound up the lower half of it.
        if (y > 1 && y < tall * 0.5 && wind(y, x, z) < 0.24) return mod((Math.atan2(x, z) * 1.1 + y * 0.3) * 6, 1) < 0.62 || d < 0.05 ? toneAt(IRON, 0.5 + q.ny * 0.2 + grain(q, 6, 820) * 0.6) : 0;
        if (d > 0) return 0;
        if (y < 0.7 || Math.abs(y - tall * 0.55) < 0.1) return iron(q);
        if (Math.abs(q.nz) > 0.6 && pitMark(x, y - tall * 0.42, 0.44)) return FIRE;
        if (mod(y, 1.32) < 0.07) return ROCK[0];
        return rock(q, vnoise(x, y * 0.6, z, seed) > 0.72 ? -0.2 : 0);
      }
      if (d > 0) return 0;
      return tag === 'horn' && y > tall - 0.6 ? horn(q, q.shape.along(x, y, z)) : skullPaint(q, true);
    },
  }), 1);
}

/** A cage of iron straps with what is left of somebody in it, hung on a chain from a bent post. */
export function buildHellCage(seed) {
  const at = [1.5, 1.2, 0];
  const bars = Array.from({ length: 10 }, (_, k) => (k / 10) * Math.PI * 2);
  const shapes = [
    path('post', [[-0.2, -0.3, 0], [-0.3, 3, 0], [0, 5.2, 0], [0.8, 6.1, 0], [1.7, 6, 0]], 0.26, 0.15, { hard: true }), ell('foot', [-0.2, 0, 0], [0.7, 0.4, 0.7]),
    grown('horn', [[-0.2, 5, 0], [-0.7, 5.9, 0], [-0.4, 6.7, 0]], 0.2, 0.04),
    ...links('chain', [1.5, 5.9, 0], [1.5, 4.3, 0], 0, 0.16),
    ...[0.1, 1.2, 2.3].map((y) => hoop('bar', [at[0], at[1] + y, 0], 0.86, 0.075, 'y', { h: 1.5 })),
    ...bars.flatMap((a) => [path('bar', [[at[0] + Math.cos(a) * 0.86, at[1] + 0.1, Math.sin(a) * 0.86], [at[0] + Math.cos(a) * 0.9, at[1] + 1.3, Math.sin(a) * 0.9], [at[0] + Math.cos(a) * 0.74, at[1] + 2.4, Math.sin(a) * 0.74], [at[0], at[1] + 3.1, 0]], 0.055, 0.05, { hard: true })]),
    slab('floor', [at[0], at[1] + 0.04, 0], [0.62, 0.05, 0.62], 0.04),
    ...skull(at[0], at[1] + 1.2, 0.1, 0.62, 0.2 + h1(1, seed)), path('bone', [[at[0], at[1] + 0.2, -0.1], [at[0], at[1] + 1.3, 0]], 0.1, 0.07, { hard: true }),
    ...[0.5, 0.72, 0.94].map((y) => hoop('bone', [at[0], at[1] + y, 0.06], 0.26, 0.05, 'y')), ...both((k) => path('bone', [[at[0] + k * 0.28, at[1] + 1, 0.05], [at[0] + k * 0.4, at[1] + 0.5, 0.3], [at[0] + k * 0.2, at[1] + 0.2, 0.5]], 0.06, 0.05, { hard: true })),
  ];
  return cast(carveForm({ K: 11, box: [-1.1, 2.6, 0, 6.9, -1.05, 1.05], shapes, core: IRON[0], paint: (q) => (q.d > 0 ? 0 : q.tag === 'horn' ? horn(q, q.shape.along(q.x, q.y, q.z)) : q.tag === 'bone' ? bone(q) : q.tag === 'foot' ? rock(q) : ['skull', 'eye', 'teeth'].includes(q.tag) ? skullPaint(q, true) : iron(q)) }), 1);
}

/** A cell let into the wall: a brow of horned rock over an iron grille, and a red light behind it. Its back is to -z. */
export function buildCell(seed) {
  const shapes = [
    { tag: 'rock', hard: false, d: (x, y, z) => Math.max(Math.abs(x) - 2.5 + y * 0.12, y - 4.7 + Math.abs(x) * 0.36, Math.abs(z) - 0.9, Math.min(1, 1.5 - Math.abs(x)) + Math.min(0, 3.3 - y - x * x * 0.34) > 0 && z > -0.55 ? Math.min(1.5 - Math.abs(x), 3.3 - y - x * x * 0.34) : -1) },
    ...both((s) => [grown('horn', [[s * 1.8, 4.2, 0.2], [s * 2.5, 5.1, 0.4], [s * 2.2, 6.1, 0.7]], 0.36, 0.05), grown('horn', [[s * 2.1, 0, 0.7], [s * 2.6, 1, 1], [s * 2.2, 2, 1.1]], 0.3, 0.04)]),
    ...[-1.2, -0.72, -0.24, 0.24, 0.72, 1.2].map((x) => path('bar', [[x, 0, 0.55], [x, 3.4, 0.55]], 0.085, 0.085, { hard: true })), ...[0.8, 2].map((y) => slab('bar', [0, y, 0.55], [1.5, 0.1, 0.08], 0.03)),
    slab('lock', [0.5, 1.4, 0.68], [0.28, 0.32, 0.1], 0.05), ...skull(0, 3.7, 0.8, 0.95, 0, true),
    ...links('chain', [-2, 3.8, 0.9], [2, 3.8, 0.9], 0.9, 0.14),
  ];
  return cast(carveForm({
    K: 8, box: [-3, 3, 0, 6.4, -1, 2.1], shapes, blend: 0.2, core: ROCK[0],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'rock') return q.z < -0.3 && Math.abs(q.x) < 1.6 && q.y < 3.4 ? heat(0.1 + (1 - q.y / 3.4) * 0.5 + grain(q, 1.6, seed) * 0.5) : mod(q.y + grain(q, 0.8, 821) * 0.6, 1.1) < 0.08 ? ROCK[0] : rock(q);
      if (q.tag === 'horn' && q.shape.len > 0 && q.d < 0 && (Math.abs(q.x) > 1.6)) return horn(q, q.shape.along(q.x, q.y, q.z));
      if (q.tag === 'lock') return Math.hypot(q.x - 0.5, q.y - 1.44) < 0.09 ? FIRE : brass(q);
      return q.tag === 'bar' || q.tag === 'chain' ? iron(q) : skullPaint(q, true);
    },
  }), 1);
}

/** A rack of irons: hooks, collars, a wheel and a coat of keys, hung on a frame of black timber. */
export function buildIronRack(seed) {
  const shapes = [
    ...both((s) => path('wood', [[s * 1.7, 0, 0.3], [s * 1.5, 3.4, 0]], 0.17, 0.15, { hard: true })), slab('wood', [0, 3.1, 0.05], [1.95, 0.15, 0.13], 0.04), slab('wood', [0, 1.1, 0.2], [1.7, 0.11, 0.1], 0.04),
    hoop('iron', [-0.9, 2, 0.24], 0.62, 0.09, 'z'), hoop('iron', [-0.9, 2, 0.24], 0.14, 0.09, 'z'), ...[0, 1, 2, 3].map((k) => { const a = k * 0.785; return path('iron', [[-0.9 - Math.cos(a) * 0.6, 2 - Math.sin(a) * 0.6, 0.24], [-0.9 + Math.cos(a) * 0.6, 2 + Math.sin(a) * 0.6, 0.24]], 0.05, 0.05, { hard: true }); }),
    ...[0.1, 0.5, 0.9, 1.3].flatMap((x, k) => [...links('chain', [x, 3, 0.24], [x, 2.3 - (k % 2) * 0.4, 0.24], 0, 0.1), k % 2 ? hoop('iron', [x, 1.64, 0.24], 0.2, 0.07, 'z') : path('hook', [[x, 2.24, 0.24], [x, 1.8, 0.24], [x + 0.16, 1.62, 0.24], [x + 0.26, 1.86, 0.24]], 0.07, 0.03, { hard: true })]),
    ...[0, 1, 2, 3, 4].map((k) => path('key', [[-1.4 + k * 0.7, 1.04, 0.34], [-1.4 + k * 0.7, 0.6, 0.34]], 0.05, 0.05, { hard: true })), ...[0, 1, 2, 3, 4].map((k) => hoop('key', [-1.4 + k * 0.7, 0.98, 0.34], 0.1, 0.04, 'z')),
  ];
  return cast(carveForm({ K: 12, box: [-2.1, 2.1, 0, 3.6, -0.3, 0.8], shapes, core: IRON[0], paint: (q) => (q.d > 0 ? 0 : q.tag === 'wood' ? toneAt(WOOD, 0.5 + grain({ x: q.x, y: q.y * 0.3, z: q.z }, 5, seed) * 0.9) : q.tag === 'key' ? brass(q) : iron(q, q.tag === 'hook' ? 0.16 : 0)) }), 1);
}

/** Chains hung from over the wall's edge. Hangs from y 0, its back to -z. */
export function buildHellChains(seed) {
  const shapes = [];
  for (let k = 0; k < 4; k++) {
    const x = -1.2 + k * 0.8 + (h1(k, seed) - 0.5) * 0.4;
    const l = 1.6 + h1(k, seed, 1) * 2.8;
    shapes.push(...links('chain', [x, 0.1, 0.16], [x, -l, 0.2], 0, 0.15));
    if (k % 2) shapes.push(path('hook', [[x, -l, 0.2], [x, -l - 0.4, 0.2], [x + 0.2, -l - 0.62, 0.2], [x + 0.36, -l - 0.34, 0.2]], 0.09, 0.03, { hard: true }));
    else if (seed % 2) shapes.push(...skull(x, -l - 0.62, 0.2, 0.56, 0, k === 0));
  }
  return cast(carveForm({ K: 10, box: [-1.9, 1.9, -5.2, 0.3, -0.1, 0.8], shapes, core: IRON[0], paint: (q) => (q.d > 0 ? 0 : q.tag === 'chain' || q.tag === 'hook' ? iron(q) : skullPaint(q, false)) }), 1);
}

/** A tattered standard on a pole of horn: the mark of the Pit on red cloth. Faces +z. */
export function buildStandard(seed) {
  const hem = (x) => 1.1 + vnoise(x * 2.2, seed, 0, 822) * 1.5 + Math.abs(x) * 0.2;
  const cloth = { tag: 'cloth', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 1.02, y - 5, hem(x) - y, Math.abs(z - 0.12 - Math.sin(x * 4 + y * 0.8) * 0.07) - 0.07) };
  const shapes = [
    grown('horn', [[0, -0.2, -0.1], [0.06, 2.4, -0.1], [0, 5.4, -0.1], [0, 6.4, 0]], 0.17, 0.05), ell('foot', [0, 0, -0.1], [0.7, 0.34, 0.6]), slab('bar', [0, 5.06, 0.1], [1.24, 0.09, 0.09], 0.03), cloth,
    ...both((s) => [grown('horn', [[s * 1.2, 5.06, 0.1], [s * 1.5, 5.3, 0.1], [s * 1.44, 5.8, 0.1]], 0.1, 0.03), ...skull(s * 0.98, 4.5, 0.36, 0.4)]),
  ];
  return cast(carveForm({
    K: 12, box: [-1.7, 1.7, 0, 6.5, -0.6, 0.8], shapes, core: RAG[0], paint: (q) => {
      const { x, y } = q;
      if (q.d > 0) return 0;
      if (q.tag === 'cloth') {
        if (vnoise(x * 3, y * 2, seed, 823) > 0.86) return 0;
        if (pitMark(x, y - 3.4, 0.56)) return FIRE;
        return y < hem(x) + 0.1 ? DEEP : Math.abs(Math.abs(x) - 0.88) < 0.05 ? BRASS[3] : toneAt(RAG, 0.46 + Math.sin(x * 4 + y * 0.8 + 1) * 0.2 + grain(q, 4, 824) * 0.2);
      }
      return q.tag === 'horn' ? horn(q, q.shape.along(q.x, q.y, q.z)) : q.tag === 'bar' ? iron(q) : q.tag === 'foot' ? rock(q) : skullPaint(q, false);
    },
  }), 1);
}

/** A great horn banded in brass, set up on a plinth in the Reliquary: a trophy, and whose it was cut under it. */
export function buildTrophyHorn(seed) {
  const bend = 1.4 + h1(1, seed) * 1.2;
  const tall = 3.6 + h1(2, seed) * 1.8;
  const spin = h1(3, seed) * 0.3;
  const shapes = [
    slab('stone', [0, 0.45, 0], [1, 0.45, 0.8], 0.05), slab('step', [0, 0.14, 0], [1.24, 0.14, 1.04], 0.04), slab('stone', [0, 0.98, 0], [0.84, 0.1, 0.64], 0.03),
    grown('horn', [[-0.3, 0.9, 0], [-0.7, 1 + tall * 0.34, spin], [-0.4 + bend * 0.2, 1 + tall * 0.72, spin], [bend * 0.7, 1 + tall, 0]], 0.5, 0.05),
  ];
  return cast(carveForm({
    K: 10, box: [-1.4, 2.4, 0, 1.4 + tall, -1.1, 1.1], shapes, shell: 0.06, core: ROCK[0], paint: (q) => {
      const { x, y, tag } = q;
      if (tag === 'horn') {
        const t = q.shape.along(x, y, q.z);
        if ([0.12, 0.36, 0.6].some((k) => Math.abs(t - k) < 0.028)) return brass(q, 0.1);
        return q.d > 0 ? 0 : t > 0.93 ? brass(q) : horn(q, t, 0.3);
      }
      if (q.d > 0) return 0;
      if (tag === 'stone' && q.nz > 0.6 && y < 0.9 && y > 0.2 && pitMark(x, y - 0.56, 0.2)) return FIRE;
      return tag === 'stone' && Math.abs(Math.abs(x) - 0.86) < 0.05 && y < 0.9 ? brass(q) : rock(q, 0.1);
    },
  }), 1);
}

/** Black timbers stacked crosswise with the fire already in them; the flames are drawn apart. */
export function buildPyre(seed) {
  const shapes = [ell('ash', [0, 0, 0], [2.6, 0.4, 2.6])];
  for (let c = 0; c < 5; c++) for (let k = -1; k <= 1; k++) {
    const l = 2 - c * 0.24;
    const o = k * (1.1 - c * 0.12);
    const y = 0.35 + c * 0.52;
    const j = (h1(c * 3 + k, seed) - 0.5) * 0.4;
    shapes.push(path('log', c % 2 ? [[-l, y, o + j], [l, y + j * 0.3, o - j]] : [[o + j, y, -l], [o - j, y + j * 0.3, l]], 0.27, 0.23, { hard: true }));
  }
  shapes.push(path('stake', [[0, 0, 0], [0, 4.6, 0]], 0.24, 0.2, { hard: true }), ...links('chain', [0.24, 4.2, 0.1], [0.3, 2.6, 0.5], 0.2, 0.13), ...skull(0, 2.9, 1.2, 0.7, 0, true));
  return cast(carveForm({
    K: 8, box: [-2.8, 2.8, 0, 4.8, -2.8, 2.8], shapes, blend: 0.2, core: DEEP & 0xffffff, paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'ash') return vnoise(q.x * 1.4, 0, q.z * 1.4, seed) > 0.6 ? heat(vnoise(q.x * 4, 1, q.z * 4, seed)) : toneAt([0x2a2426, 0x453c3e, 0x655a5c], 0.5 + grain(q, 3, 825));
      if (q.tag === 'log') return vnoise(q.x * 2.2, q.y * 2.2, q.z * 2.2, seed) > 0.58 ? heat(0.2 + vnoise(q.x * 6, q.y * 6, q.z * 6, 826) * 0.7) : toneAt(WOOD, 0.4 + grain(q, 5, 827));
      return q.tag === 'stake' ? toneAt(WOOD, 0.5 + grain(q, 4, 828)) : q.tag === 'chain' ? iron(q) : skullPaint(q, true);
    },
  }), 1);
}

/** A mouth in the wall the hellfire runs out of: a horned skull as wide as a cart, its jaw a basin. Back to -z. The fire is drawn apart. */
export function buildFirefall(seed) {
  const y = 5.2;
  const shapes = [
    ell('skull', [0, y + 1.5, 0], [1.9, 1.7, 1.5]), ell('skull', [0, y + 0.5, 0.8], [1.3, 0.9, 1.1]), ell('mouth', [0, y - 0.1, 1.2], [0.86, 0.5, 1.1], { hard: true }),
    ...both((s) => [ell('eye', [s * 0.78, y + 1.36, 1.24], [0.42, 0.36, 0.4], { hard: true }), grown('horn', [[s * 1.5, y + 2.2, 0], [s * 2.9, y + 2.7, 0.2], [s * 3.4, y + 4, 0.8], [s * 2.8, y + 5, 1.3]], 0.5, 0.06), ...[0.34, 0.74].map((x) => grown('tooth', [[s * x, y + 0.36, 1.86], [s * x, y - 0.36, 2]], 0.16, 0.03))]),
    // The basin, a ring of teeth round it.
    cup('basin', [0, 0, 1.6], [[0, 1.5], [0.4, 1.7], [0.6, 1.72]], 0.36), ell('fire', [0, 0.34, 1.6], [1.4, 0.16, 1.4], { hard: true }),
    ...Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * Math.PI * 2; return grown('tooth', [[Math.cos(a) * 1.62, 0.3, 1.6 + Math.sin(a) * 1.62], [Math.cos(a) * 1.9, 0.9 + (k % 2) * 0.3, 1.6 + Math.sin(a) * 1.9]], 0.17, 0.04); }),
  ];
  return cast(carveForm({
    K: 7, box: [-3.9, 3.9, 0, y + 5.3, -1.2, 3.7], shapes, blend: 0.6, core: BONE[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'mouth' || q.tag === 'fire' ? heat(0.5 + grain(q, 3, seed)) : q.tag === 'basin' ? iron(q) : q.tag === 'tooth' ? BONE[4] : q.tag === 'eye' ? heat(0.7 + grain(q, 3, 829) * 0.6) : q.tag === 'horn' ? horn(q, q.shape.along(q.x, q.y, q.z)) : bone(q, -0.1)),
  }), 1);
}

/* ------------------------------------------------------------ the jaws ------------------------------------------------------------ */

/** One row of the teeth that shut a way, `span` across, curving toward +z over the way. Its gums sit at the floor. */
export function buildJaw(seed, span) {
  const n = Math.round(span / 1.02);
  const shapes = [{ tag: 'gum', hard: false, d: (x, y, z) => Math.max(Math.abs(x) - span / 2 - 0.2, Math.hypot(y * 0.9, z) - 0.62) }];
  for (let k = 0; k < n; k++) {
    const x = -span / 2 + ((k + 0.5) * span) / n;
    const edge = Math.abs(x) / (span / 2);
    const h = 5.4 - edge * edge * 1.1 + (h1(k, seed) - 0.5) * 0.9 + (k % 2 ? 0 : 0.5);
    shapes.push(grown('fang', [[x, -0.2, 0], [x, h * 0.44, -0.5], [x * 0.97, h * 0.8, 0.1], [x * 0.95, h, 0.9]], 0.46, 0.05));
  }
  return cast(carveForm({
    K: 8, box: [-span / 2 - 0.5, span / 2 + 0.5, -0.2, 6.6, -1.3, 1.3], shapes, blend: 0.3, core: HORN[0],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'gum') return vnoise(q.x * 2.4, q.y * 2, q.z * 2, seed) > 0.6 ? heat(0.15 + vnoise(q.x * 6, q.y * 6, 0, seed) * 0.5) : toneAt(RAG, 0.24 + q.ny * 0.3);
      // The fire of the Pit shines up through the roots of them.
      const t = q.shape.along(q.x, q.y, q.z);
      if (t < 0.3 && vnoise(q.x * 3, q.y * 1.3, q.z * 3, seed + 1) > 0.5 + t) return heat(0.5 - t);
      // Ivory, gone black toward the root.
      return t < 0.34 + (vnoise(q.x * 2, q.y * 2, q.z * 2, seed + 3) - 0.5) * 0.2 ? horn(q, t) : toneAt(BONE, 0.2 + t * 0.62 + (mod(q.y, 0.42) < 0.12 ? -0.12 : 0.04) + q.nz * 0.06 + grain(q, 2.2, 811) * 0.26);
    },
  }), 1);
}

/** Half of the gateway a jaw stands in: a tusk of black horn as thick as a man is tall, ringed in iron. Hooks toward +x, the skull on it looks to +z or (`face` -1) to -z. */
export function buildGateTusk(seed, face = 1) {
  const shapes = [
    ell('root', [0, 0, 0], [1.6, 1.1, 1.6]), grown('horn', [[-0.2, -0.4, 0], [-1.3, 3.6, 0], [-0.6, 7.2, 0], [2.4, 9.6, 0]], 1.02, 0.1),
    ...[0, 1, 2, 3, 4].map((k) => grown('horn', [[-1.1 + k * 0.1, 1.8 + k * 1.3, -0.2], [-2.1 + k * 0.16, 2.6 + k * 1.3, -0.3], [-2 + k * 0.2, 3.3 + k * 1.24, -0.2]], 0.3, 0.05)),
    ...links('chain', [-0.4, 6.4, 0.9 * face], [-0.9, 3, 1.1 * face], 0.3, 0.2), ...skull(-0.1, 1.1, 1.2 * face, 1.1, face > 0 ? 0 : Math.PI, true),
  ];
  return cast(carveForm({
    K: 7, box: [-2.6, 2.7, 0, 10, -2.1, 2.1], shapes, shell: 0.1, blend: 0.6, core: HORN[0],
    paint: (q) => {
      if (q.tag === 'horn' && q.shape.len > 6) {
        const t = q.shape.along(q.x, q.y, q.z);
        if ([0.3, 0.52].some((k) => Math.abs(t - k) < 0.026)) return iron(q, 0.1);
        return q.d > 0 ? 0 : horn(q, t, 0.6);
      }
      if (q.d > 0) return 0;
      if (q.tag === 'root') return vnoise(q.x * 1.6, q.y * 1.6, q.z * 1.6, seed) > 0.64 ? heat(0.4 + grain(q, 4, seed) * 0.8) : rock(q);
      return q.tag === 'chain' ? iron(q) : skullPaint(q, true);
    },
  }), 1);
}

/** The face over a gate, chained between the tusks: the Tyrant's own, in iron, six horns and all. Looks to +z, hangs from its middle. */
export function buildGateMask() {
  const shapes = [
    ell('face', [0, 0.1, 0], [1.24, 1.4, 0.8]), ell('face', [0, -0.8, 0.4], [0.9, 0.7, 0.6]), path('brow', [[-1.3, 0.7, 0.5], [0, 0.2, 0.95], [1.3, 0.7, 0.5]], 0.28, 0.28),
    ell('mouth', [0, -0.86, 0.8], [0.6, 0.34, 0.4], { hard: true }), ell('nose', [0, -0.24, 0.94], [0.24, 0.3, 0.22]),
    ...both((s) => [
      ell('eye', [s * 0.52, 0.2, 0.74], [0.32, 0.17, 0.24], { hard: true, rot: [0, 0, s * 0.3] }), ...[0.24, 0.52].map((x) => grown('tooth', [[s * x, -1.1, 1.08], [s * x, -0.62, 1.2]], 0.12, 0.02)),
      grown('horn', [[s * 0.9, 0.9, 0], [s * 2, 1.2, 0], [s * 2.6, 2.2, 0.2]], 0.36, 0.05), grown('horn', [[s * 0.5, 1.2, 0], [s * 0.9, 2.1, -0.1], [s * 0.7, 3, 0]], 0.28, 0.04), grown('horn', [[s * 1, 0.1, 0], [s * 1.8, -0.2, 0.2], [s * 2, -0.9, 0.5]], 0.24, 0.04),
      ...links('chain', [s * 1.1, 1, 0], [s * 3.2, 1.5, 0], 0.2, 0.17),
    ]),
  ];
  return cast(carveForm({
    K: 10, box: [-3.4, 3.4, -1.8, 3.2, -0.9, 1.5], shapes, blend: 0.3, core: IRON[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' || q.tag === 'mouth' ? heat(0.62 + grain(q, 4, 830) * 0.8) : q.tag === 'tooth' ? BONE[4] : q.tag === 'horn' ? horn(q, q.shape.along(q.x, q.y, q.z)) : q.tag === 'brow' ? iron(q, 0.14) : iron(q)),
  }), 1);
}

/* ------------------------------------------------------------ the Pit Throne ------------------------------------------------------------ */

/**
 * The Pit Throne: three steps of black rock with the fire in their joints, a seat a giant's height off the floor, arms
 * that end in horned skulls, and a back of tusks spread like a hand behind the mark of the Pit. Faces +z.
 */
export function buildPitThrone() {
  const step = (hw, y0, y1, z0, z1) => ({ tag: 'step', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - hw, y0 - y, y - y1, z0 - z, z - z1, Math.abs(x) + z - hw - z1 + 0.9) });
  const shapes = [
    step(6.8, 0, 0.7, -3.4, 4.6), step(5.6, 0.7, 1.4, -3.4, 3.5), step(4.5, 1.4, 2.1, -3.4, 2.4),
    slab('seat', [0, 3.1, -0.6], [2.5, 1, 1.9], 0.16), slab('seat', [0, 4.16, -0.6], [2.7, 0.18, 2.1], 0.06),
    slab('back', [0, 7.2, -2.3], [2.3, 3.4, 0.5], 0.2),
    ...both((s) => [
      slab('arm', [s * 2.9, 4.6, -0.6], [0.5, 0.42, 2], 0.14), path('arm', [[s * 2.9, 2, 1], [s * 2.9, 4.4, 1.1]], 0.42, 0.36, { hard: true }), ...skull(s * 2.9, 4.5, 1.3, 1.2, 0, true),
      grown('horn', [[s * 1.7, 9, -2.4], [s * 2.6, 12, -2.6], [s * 2.2, 14.6, -2]], 0.6, 0.06), grown('horn', [[s * 2.3, 8, -2.5], [s * 4.4, 10.4, -2.8], [s * 4.7, 13, -2.1]], 0.56, 0.06),
      grown('horn', [[s * 2.4, 6.4, -2.5], [s * 5, 7.8, -2.8], [s * 6.3, 10.4, -2]], 0.52, 0.05), grown('horn', [[s * 2.6, 4.6, -2.6], [s * 5.2, 5, -2.8], [s * 7, 7, -2]], 0.46, 0.05),
      grown('horn', [[s * 5.4, 0.4, 2.6], [s * 6.6, 2, 3], [s * 6.2, 3.8, 3.3]], 0.42, 0.05), ...links('chain', [s * 2.2, 9.4, -1.7], [s * 4.6, 5.6, -1.9], 0.8, 0.22),
    ]),
    grown('horn', [[0, 10, -2.4], [0, 13, -2.7], [0, 16, -2]], 0.62, 0.06), ...skull(0, 10, -1.7, 2.3, 0, true),
  ];
  return cast(carveForm({
    K: 5.5, box: [-7.6, 7.6, 0, 16.4, -3.6, 5], shapes, core: ROCK[0], paint: (q) => {
      const { x, y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'step') {
        if (q.ny > 0.6) return Math.abs(mod(x + 0.8, 1.6) - 0.8) > 0.72 || mod(z, 1.5) < 0.12 ? heat(0.24 + vnoise(x, z, 3, 831) * 0.4) : rock(q, 0.06);
        return Math.abs(mod(y, 0.7) - 0.35) < 0.09 && mod(x, 1.2) < 0.8 ? DEEP : rock(q, -0.04);
      }
      if (tag === 'back') {
        if (q.nz > 0.6 && pitMark(x, y - 7.2, 1.3)) return heat(0.5 + grain(q, 1.4, 832) * 0.7);
        return Math.abs(Math.abs(x) - 2) < 0.14 || Math.abs(y - 10.3) < 0.14 ? iron(q, 0.12) : toneAt(RAG, 0.3 + grain(q, 1.2, 833) * 0.6);
      }
      if (tag === 'seat') return y > 4 ? toneAt(RAG, 0.5 + q.ny * 0.2 + grain(q, 1.6, 834) * 0.3) : Math.abs(mod(x, 1.25) - 0.62) < 0.1 ? DEEP : iron(q);
      return tag === 'horn' && !(y < 12 && y > 9 && Math.abs(x) < 2 && z > -1.9) ? horn(q, q.shape.along(x, y, z), 0.6) : tag === 'arm' || tag === 'chain' ? iron(q) : skullPaint(q, true);
    },
  }), 1);
}

/* ------------------------------------------------------------ the Broken Seal, above ground ------------------------------------------------------------ */

/** A piece of the seal that was over the Pit: carved pale stone a metre thick, its letters still alight. Lies tilted. */
export function buildSealShard(seed) {
  const n = 5 + (seed % 3);
  const R = 2.1 + h1(9, seed);
  const cut = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2 + h1(k, seed) * 0.6; return [Math.cos(a), Math.sin(a), R * (0.6 + h1(k, seed, 1) * 0.36)]; });
  const [cx, cz] = [Math.cos(seed) * 5.4, Math.sin(seed) * 5.4];
  const tilt = 0.18 + h1(8, seed) * 0.34;
  const shapes = [{ tag: 'slab', hard: true, d: (x, y, z) => { const yy = y - 0.4 - x * tilt; return Math.max(...cut.map(([c, s, r]) => x * c + z * s - r), Math.abs(yy) - 0.36); } }];
  return cast(carveForm({
    K: 9, box: [-3, 3, 0, 2.2, -3, 3], shapes, core: 0x8a8078, paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const [px, pz] = [x + cx, z + cz];
      const r = Math.hypot(px, pz);
      const a = Math.atan2(pz, px);
      const top = y - 0.4 - x * tilt > 0.24;
      // Rings of letters, as they ran round the whole of it: every one of them the same word.
      if (top && [4.1, 5.4, 6.7].some((k) => Math.abs(r - k) < 0.06)) return 0x6a6058;
      if (top && [4.75, 6.05].some((k) => Math.abs(r - k) < 0.36) && hash3(Math.floor(a * r * 2.6), Math.floor(r * 4.6), 0, 835) > 0.52 && mod(a * r * 2.6, 1) > 0.24) return 0xffd890 | GLOW;
      return toneAt([0x5e554e, 0x7c7268, 0x9a8f82, 0xb8ac9c, 0xd0c5b2], 0.46 + q.ny * 0.24 + grain(q, 1.6, 836) * 0.4 + (top ? 0.1 : -0.12));
    },
  }), 1);
}

/** A ring of small fangs round a pool of hellfire four metres across. The fire is drawn apart. */
export function buildFangRim(seed) {
  const shapes = [{ tag: 'gum', hard: false, d: (x, y, z) => Math.hypot(Math.hypot(x, z) - 2.4 - vnoise(x, z, seed, 840) * 0.3, y * 1.3) - 0.46 }];
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * Math.PI * 2;
    const h = 0.5 + h1(k, seed) * 0.8;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    shapes.push(grown('horn', [[c * 2.5, 0, s * 2.5], [c * 2.8, h * 0.6, s * 2.8], [c * 2.56, h + 0.2, s * 2.56]], 0.22, 0.04));
  }
  return cast(carveForm({
    K: 8, box: [-3.2, 3.2, 0, 1.7, -3.2, 3.2], shapes, blend: 0.3, core: ROCK[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'gum' ? (Math.hypot(q.x, q.z) < 2.3 && vnoise(q.x * 3, 0, q.z * 3, seed) > 0.4 ? heat(0.4) : rock(q)) : horn(q, q.shape.along(q.x, q.y, q.z), 0.2)),
  }), 1);
}

/** Where the ground split when the seal broke: a star of cracks nine metres across, lit from under. Flat enough to walk over. */
export function buildRift(seed) {
  const arms = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * Math.PI * 2 + h1(k, seed) * 0.4;
    const l = 2.6 + h1(k, seed, 1) * 2.2;
    const b = a + (h1(k, seed, 2) - 0.5) * 0.9;
    return path('crack', [[0, 0, 0], [Math.cos(a) * l * 0.5, 0, Math.sin(a) * l * 0.5], [Math.cos(b) * l, 0, Math.sin(b) * l]], 0.42, 0.05, { hard: true });
  });
  const lip = arms.map((s, k) => ({ tag: 'lip', hard: true, d: (x, y, z) => Math.max(s.d(x, 0, z) - 0.24, Math.abs(y) - 0.12 - vnoise(x * 1.6, k, z * 1.6, seed) * 0.12) }));
  return cast(carveForm({
    K: 9, box: [-5, 5, 0, 0.32, -5, 5], shapes: [...arms.map((s) => ({ tag: 'crack', hard: true, d: (x, y, z) => Math.max(s.d(x, 0, z), y - 0.12) - 0.01 })), ...lip], core: ROCK[0],
    paint: (q) => (q.d > 0 ? 0 : arms.some((s) => s.d(q.x, 0, q.z) < 0) ? heat(0.7 - Math.hypot(q.x, q.z) * 0.12 + grain(q, 2, 842) * 0.5) : rock(q, -0.1)),
  }), 1);
}
