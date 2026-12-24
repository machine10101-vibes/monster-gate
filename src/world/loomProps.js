import { both, ell, hoop, lathe, links, path, slab, toneAt, vnoise } from '../entities/giantForm.js';
import {
  AMBERLIT, COATS, FLAME, RAMP, SILKLIT, ashlar, boards, candle, cloth, cut, glow, grain, h1, kept, lancet, less, make, mod, post, rod, skull, tone, turned,
} from './propKit.js';

/**
 * What stands in the Loomdeep (src/world/loomdeep.js) and round the Silent Well above it: roots, silk by the acre, wax,
 * paper, amber and what has been put by in them, and the work of the first weavers under all of it. Carved with
 * src/world/propKit.js: a unit is a metre, y 0 the floor, and what stands against a wall has its back to -z.
 */

const TAU = Math.PI * 2;
const around = (n, fn, a0 = 0) => Array.from({ length: n }, (_, k) => fn(Math.cos(a0 + (k / n) * TAU), Math.sin(a0 + (k / n) * TAU), k)).flat();
/** Silk wound round a thing: threads laid across each other, a shine where they turn. */
const wound = (q, more = 0) => { const a = Math.atan2(q.x, q.z); const w = Math.sin(q.y * 9 + a * 3) * 0.5 + Math.sin(q.y * 7 - a * 4 + 1) * 0.5; return toneAt(RAMP.silk, 0.4 + q.ny * 0.2 + more + w * 0.26 + grain(q, 1.4, 1301) * 0.3); };
/** The bands the weavers of Sylvaranth put in everything: lozenge, tooth and thread. `v` up the band, 0 to 1. */
export const weave = (u, v) => (Math.abs(v - 0.5) > 0.42 ? 3 : Math.abs(mod(u, 0.5) - 0.25) * 2 + Math.abs(v - 0.5) * 1.3 < 0.3 ? 1 : Math.abs(mod(u, 0.5) - 0.25) * 2 + Math.abs(v - 0.5) * 1.3 < 0.46 ? 2 : 0);
const DYE = [0x3c1c5a, 0xf0c860, 0xd8d0ec, 0x7a3a9a];
const VINE = [0x1c4c40, 0xd8b459, 0x9ad8be, 0x10302a];
/** A sheet of web on the plane z, strung from the middle: rays and rounds, each thread `w` thick. */
const webAt = (u, v, r, n, w, seed) => { const d = Math.hypot(u, v); const a = (Math.atan2(v, u) / TAU) * n + h1(1, seed); const k = Math.abs(a - Math.round(a)) * ((d * TAU) / n); const sag = d * (1 - 0.13 * Math.cos((a - Math.round(a)) * Math.PI)); return d < r && (k < w || Math.abs(mod(sag, 0.34) - 0.17) < w); };

/* ------------------------------------------------------------ roots, stone and silk ------------------------------------------------------------ */

/** A root as thick as an ox come down through the roof and gone on through the floor, silk to a man's height on it. */
export function buildRootPillar(seed, tall = 9) {
  const bend = (y) => [Math.sin(y * 0.5 + seed) * 0.5, Math.cos(y * 0.43 + seed * 2) * 0.44];
  const line = Array.from({ length: 7 }, (_, k) => { const y = (k / 6) * tall; const [x, z] = bend(y); return [x, y, z]; });
  const shapes = [path('bark', line, 1.15, 0.85)];
  for (let k = 0; k < 4; k++) shapes.push(path('bark', line.map(([x, y, z]) => { const a = y * 0.42 + k * 1.57 + h1(k, seed); const r = 0.86 - y * 0.02; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }), 0.4, 0.26));
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + h1(k, seed, 1); shapes.push(path('bark', [[Math.cos(a) * 0.7, 1.2, Math.sin(a) * 0.7], [Math.cos(a) * 1.3, 0.4, Math.sin(a) * 1.3], [Math.cos(a) * 2.1, -0.1, Math.sin(a) * 2.1]], 0.36, 0.12)); }
  const up = (q) => 2.6 + Math.sin(Math.atan2(q.x, q.z) * 2 + seed) * 0.9 + grain(q, 1.4, seed) * 2;
  return make({ K: 7, box: [-2.3, 2.3, 0, tall, -2.3, 2.3], shapes, blend: 0.4, bark: (q) => (q.y < up(q) && Math.hypot(q.x, q.z) < 1.7 ? wound(q, -0.04) : grain(q, 2, seed) > 0.3 ? tone(q, RAMP.moss) : COATS.bark(q)) });
}
/** A pillar of the old temple, wound to the capital, the weavers' band still to be read where the silk has slipped. */
export function buildWoundPillar(seed, tall = 8) {
  const shapes = [cut('foot', [0, 0.24, 0], [1.05, 0.26, 1.05]), post('shaft', [0, 0.3, 0], tall - 1, 0.74, 0.66), turned('leaf', [0, tall - 1.1, 0], [[0, 0.72], [0.4, 0.8], [0.8, 1.1]]), cut('foot', [0, tall - 0.16, 0], [1.1, 0.18, 1.1]), ...around(5, (c, s, k) => path('silk', [[c * 0.7, 2.4 + h1(k, seed) * 3, s * 0.7], [c * 1.1, 1, s * 1.1], [c * 1.7, 0, s * 1.7]], 0.09, 0.05, { hard: true }), seed)];
  const wrap = (q) => vnoise(q.x * 0.9 + 3, q.y * 0.5, q.z * 0.9, seed) > 0.44;
  return make({ K: 8, box: [-1.8, 1.8, 0, tall + 0.1, -1.8, 1.8], shapes, foot: (q) => (grain(q, 1.6, seed) > 0.1 ? wound(q) : tone(q, RAMP.jade, -0.1)), leaf: (q) => (Math.abs(mod(Math.atan2(q.x, q.z) * 2.546, 2) - 1) > 0.3 ? tone(q, RAMP.jade, 0.1) : RAMP.jade[1]), shaft: (q) => { if (wrap(q)) return wound(q, 0.04); const v = mod(q.y, 2.2); return v < 1 ? VINE[weave(Math.atan2(q.x, q.z) * 0.7, v)] : tone(q, RAMP.stone, 0.06); } });
}
/** A pilaster grown into the rock: root, silk and an old face of the temple by turns. Its back to -z. */
export function buildRootWall(seed, tall = 6) {
  const shapes = [...Array.from({ length: 5 }, (_, k) => path('bark', [[-1 + k * 0.5, tall, 0], [-0.9 + k * 0.45 + h1(k, seed) * 0.4, tall * 0.55, 0.36 + h1(k, seed, 1) * 0.3], [-1.3 + k * 0.65, tall * 0.2, 0.3], [-1.6 + k * 0.8, -0.1, 0.5 + h1(k, seed, 2) * 0.4]], 0.22 + h1(k, seed, 3) * 0.12, 0.3))];
  if (seed % 2) shapes.push(slab('face', [0, tall * 0.48, 0.1], [0.72, 0.9, 0.34], 0.2), ...both((k) => ell('dark', [k * 0.28, tall * 0.5, 0.46], [0.16, 0.08, 0.1], { hard: true })), ell('face', [0, tall * 0.42, 0.44], [0.12, 0.26, 0.16]), rod('dark', [-0.24, tall * 0.36, 0.46], [0.24, tall * 0.36, 0.46], 0.05));
  return make({ K: 9, box: [-2, 2, 0, tall + 0.1, -0.5, 1.1], shapes, blend: 0.24, bark: (q) => (grain(q, 1, seed) > 0.14 ? wound(q) : COATS.bark(q)), face: (q) => (q.y > tall * 0.62 ? VINE[weave(q.x, (q.y - tall * 0.62) * 3)] : tone(q, RAMP.jade, 0.04)) });
}
/** A web as wide as a door between two roots, drops of light along it. It stands in its own frame, looking along z. */
export function buildWeb(seed, r = 2.4) {
  const shapes = [...both((k) => path('bark', [[k * r, 0, 0], [k * (r + 0.24), r, 0.1], [k * (r * 0.7), r * 2 + 0.1, 0]], 0.2, 0.12)), { tag: 'web', hard: true, d: (x, y, z) => Math.max(Math.hypot(x, y - r) - r, Math.abs(z - 0.02) - 0.06, -y) }, ell('silk', [0, r, 0.02], [0.16, 0.16, 0.1], { hard: true })];
  if (seed % 2) shapes.push(ell('bundle', [r * 0.4, r * 1.3, 0.1], [0.24, 0.42, 0.24]));
  return make({ K: 10, box: [-r - 0.5, r + 0.5, 0, r * 2 + 0.4, -0.35, 0.4], shapes, bundle: (q) => wound(q), web: (q) => (webAt(q.x, q.y - r, r, 14, 0.055, seed) && vnoise(q.x * 1.1, q.y * 1.1, 0, seed) < 0.74 ? (h1(Math.floor(q.x * 5), Math.floor(q.y * 5), seed) > 0.9 ? SILKLIT : glow(toneAt([0x6a6488, 0x8a84a8, 0xaaa4c6], 0.5 + grain(q, 2, seed) * 0.8))) : 0) });
}
/** Something the brood put by, wound and stood on end: a hunter by the boots, a knight by the visor, or worse. */
export function buildCocoon(seed, tall = 2.3) {
  const kind = seed % 4;
  const w = 0.5 + h1(1, seed) * 0.12;
  const shapes = [ell('wrap', [0, tall * 0.5, 0], [w, tall * 0.5, w * 0.9]), ell('wrap', [0, tall * 0.8, 0.04], [w * 0.62, tall * 0.2, w * 0.6]), ...around(6, (c, s, k) => path('silk', [[c * w * 0.6, tall * (0.4 + h1(k, seed) * 0.5), s * w * 0.6], [c * w * 1.3, tall * 0.2, s * w * 1.3], [c * w * 2, 0, s * w * 2]], 0.075, 0.05, { hard: true }), seed)];
  if (kind === 0) shapes.push(...both((k) => ell('boot', [k * 0.16, 0.12, 0.42], [0.12, 0.13, 0.24], { hard: true })));
  else if (kind === 1) shapes.push(ell('steel', [0, tall * 0.84, 0.18], [0.22, 0.24, 0.24], { hard: true }), rod('dark', [-0.14, tall * 0.85, 0.42], [0.14, tall * 0.85, 0.42], 0.04), rod('steel', [w * 0.7, tall * 0.7, 0.2], [w * 1.2, tall * 0.1, 0.5], 0.05));
  else if (kind === 2) shapes.push(...skull(0, tall * 0.74, 0.2, 0.44));
  else shapes.push(path('hand', [[0.2, tall * 0.6, 0.3], [0.34, tall * 0.7, 0.6], [0.3, tall * 0.82, 0.66]], 0.075, 0.07, { hard: true }));
  return make({ K: 11, box: [-w * 2.2, w * 2.2, 0, tall + 0.15, -w * 2.2, w * 2.2], shapes, blend: 0.2, wrap: (q) => wound(q), boot: () => 0x4a3020, hand: () => 0xb08a70 });
}
/** Bundles hung in a row from a thread between two posts. */
export function buildHungBundles(seed) {
  const shapes = [...both((k) => path('bark', [[k * 2, 0, 0], [k * 2.1, 1.8, 0.1], [k * 1.7, 3.4, 0]], 0.2, 0.12)), path('silk', [[-1.7, 3.36, 0], [0, 3.1, 0], [1.7, 3.36, 0]], 0.07, 0.07, { hard: true })];
  for (let k = 0; k < 4; k++) { const x = -1.2 + k * 0.8; const l = 0.5 + h1(k, seed) * 0.6; const y = 2.7 - h1(k, seed, 1) * 0.5; shapes.push(rod('silk', [x, 3.2, 0], [x, y, 0], 0.055), ell('wrap', [x, y - l * 0.7, 0], [0.24 + l * 0.12, l, 0.24 + l * 0.1])); if (k % 2) shapes.push(rod('bone', [x + 0.1, y - l * 1.2, 0.2], [x + 0.3, y - l * 1.8, 0.36], 0.06)); }
  return make({ K: 10, box: [-2.4, 2.4, 0, 3.7, -0.7, 0.7], shapes, blend: 0.1, wrap: (q) => wound(q) });
}
/** Eggs in a clutch, some lit from inside with something turning over in them, one or two hatched. */
export function buildEggs(seed, w = 1.1) {
  const shapes = [ell('bed', [0, -0.1, 0], [w * 1.25, 0.34, w * 1.25])];
  for (let k = 0; k < 11; k++) { const a = k * 2.4; const o = w * Math.sqrt(k / 11); const r = 0.2 + h1(k, seed) * 0.2; const e = ell(h1(k, seed, 1) > 0.8 ? 'hatched' : 'egg', [Math.cos(a) * o, 0.2 + r * 0.7 + (k < 3 ? 0.24 : 0), Math.sin(a) * o], [r, r * 1.25, r]); shapes.push(Object.assign(e.tag === 'hatched' ? kept(e, (x, y, z) => y - 0.3 - r * 0.8 - vnoise(x * 6, 0, z * 6, seed) * 0.16) : e, { mid: [Math.cos(a) * o, 0.2 + r * 0.7 + (k < 3 ? 0.24 : 0), Math.sin(a) * o], k })); }
  return make({ K: 12, box: [-w * 1.4, w * 1.4, 0, 1.5, -w * 1.4, w * 1.4], shapes, blend: 0.08, bed: (q) => wound(q, -0.1), hatched: (q) => tone(q, RAMP.silk, -0.24), egg: (q) => { const [x, y, z] = q.shape.mid; const lit = q.shape.k % 3 === seed % 3; const curl = Math.abs(Math.hypot(q.x - x, q.y - y + 0.04) - 0.13) < 0.045 && q.z > z; return lit ? (curl ? 0x3a1c4a : glow(toneAt([0x9a62c8, 0xb888e0, 0xd8b4f4], 0.5 + q.ny * 0.4))) : tone(q, RAMP.silk, 0.1); } });
}
/** Mushrooms out of the damp, their gills alight. */
export function buildShrooms(seed, tall = 1.8) {
  const hue = [[0x1c5a6a, 0x2c8a98, 0x54c4cc, 0xa8f4ec], [0x4a2a72, 0x6e44a4, 0x9a6cd4, 0xd4b4ff], [0x6a4a1a, 0x9a722a, 0xd0a040, 0xffe08a]][seed % 3];
  const shapes = [ell('moss', [0, -0.06, 0], [0.9, 0.2, 0.9])];
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + seed; const o = k ? 0.3 + h1(k, seed) * 0.5 : 0; const h = tall * (k ? 0.24 + h1(k, seed, 1) * 0.5 : 1); const r = h * 0.4 + 0.08; const [x, z] = [Math.cos(a) * o, Math.sin(a) * o]; shapes.push(path('stem', [[x * 0.7, 0, z * 0.7], [x, h * 0.5, z], [x * 1.1, h * 0.86, z * 1.1]], 0.05 + h * 0.06, 0.05 + h * 0.035, { hard: true }), Object.assign(lathe('cap', [x * 1.1, h, z * 1.1], [[0, r * 0.2], [h * 0.08, r * 0.7], [h * 0.2, r], [h * 0.26, r * 0.98]], 'y'), { y: h, r })); }
  return make({ K: 11, box: [-1.6, 1.6, 0, tall + 0.1, -1.6, 1.6], shapes, stem: (q) => tone(q, RAMP.paper, 0.12), cap: (q) => (q.ny < -0.4 ? glow(hue[3]) : h1(Math.floor(q.x * 6), Math.floor(q.z * 6), seed) > 0.84 ? glow(hue[3]) : toneAt(hue, 0.3 + q.ny * 0.3 + (q.shape.y - q.y) * 0.5)) });
}
/** Ferns and a flower that has never seen the sun. */
export function buildFern(seed) {
  const shapes = [ell('moss', [0, 0, 0], [0.4, 0.14, 0.4])];
  for (let k = 0; k < 8; k++) { const a = k * 0.785 + h1(k, seed) * 0.4; const l = 0.9 + h1(k, seed, 1) * 0.6; const at = (t, w = 0) => [Math.cos(a) * l * t - Math.sin(a) * w, Math.sin(t * 2.2) * 0.8, Math.sin(a) * l * t + Math.cos(a) * w]; shapes.push(path('leaf', [at(0), at(0.5), at(1)], 0.055, 0.045, { hard: true })); for (let i = 1; i < 6; i++) shapes.push(rod('leaf', at(i / 6, 0.26 * (1 - i / 7)), at(i / 6, -0.26 * (1 - i / 7)), 0.055)); }
  return make({ K: 12, box: [-1.7, 1.7, 0, 1.3, -1.7, 1.7], shapes: [...shapes, rod('leaf', [0, 0, 0], [0.05, 0.9, 0], 0.05), ell('bloom', [0.05, 1, 0], [0.18, 0.16, 0.18], { hard: true })], bloom: () => [glow(0xffc8f0), glow(0xb4f0ff), glow(0xfff0a0)][seed % 3] });
}
/** Leaves, moults and thread about a floor, flat enough to walk over. */
export function buildLint(seed) {
  const shapes = [];
  for (let k = 0; k < 8; k++) { const a = k * 2.4 + h1(k, seed); const o = 0.2 + h1(k, seed, 1); const [x, z] = [Math.cos(a) * o, Math.sin(a) * o]; const t = h1(k, seed, 2) * 6; if (k % 3) shapes.push(path(k % 2 ? 'silk' : 'thread', [[x, 0.04, z], [x + Math.cos(t) * 0.3, 0.05, z + Math.sin(t) * 0.3], [x + Math.cos(t + 1) * 0.6, 0.04, z + Math.sin(t + 1) * 0.6]], 0.045, 0.04, { hard: true })); else shapes.push(ell('shell', [x, 0.05, z], [0.18, 0.08, 0.1], { hard: true })); }
  return make({ K: 14, box: [-1.7, 1.7, 0, 0.18, -1.7, 1.7], shapes, thread: () => DYE[seed % 4], shell: (q) => tone(q, RAMP.chitin, 0.2) });
}
/** Stones of the old way in, half gone under moss. */
export function buildTempleBlocks(seed) {
  const shapes = [ell('moss', [0, -0.1, 0], [1.7, 0.3, 1.4])];
  for (let k = 0; k < 5; k++) { const a = k * 1.4 + h1(k, seed); const s = 0.36 + h1(k, seed, 1) * 0.3; shapes.push(slab('carved', [Math.cos(a) * 0.85, s * 0.7, Math.sin(a) * 0.7], [s * 1.4, s, s], 0.05, { rot: [h1(k, seed, 2) * 0.4, a, h1(k, seed, 3) * 0.6 - 0.3] })); }
  return make({ K: 10, box: [-2, 2, 0, 1.7, -1.8, 1.8], shapes, carved: (q) => (q.ny > 0.6 && grain(q, 2, seed) > 0 ? tone(q, RAMP.moss) : Math.abs(q.ny) < 0.5 && mod(q.y, 0.6) < 0.34 ? [RAMP.stone[1], RAMP.jade[3], RAMP.stone[4], RAMP.stone[1]][weave(q.x + q.z, mod(q.y, 0.6) / 0.34)] : tone(q, RAMP.stone, 0.06)) });
}
/** The Vine's own idol, a woman with a spindle, and no head on her. Looks along +z. */
export const buildIdol = (seed) => make({
  K: 9, box: [-1.4, 1.4, 0, 4.6, -1.2, 1.4], blend: 0.2,
  shapes: [cut('carved', [0, 0.5, 0], [1.2, 0.52, 1]), turned('jade', [0, 1, 0], [[0, 0.8], [0.8, 0.6], [1.6, 0.44], [2.2, 0.56], [2.5, 0.24]]), ...(seed % 2 ? [ell('jade', [0, 3.8, 0], [0.34, 0.42, 0.36]), path('jade', [[0, 4.1, -0.1], [0, 4.4, -0.3], [0, 3.6, -0.44]], 0.2, 0.12)] : []), ...both((k) => path('jade', [[k * 0.5, 3, 0], [k * 0.8, 2.4, 0.3], [k * 0.3, 2.3, 0.8]], 0.18, 0.14)), rod('gold', [0, 1.5, 0.84], [0, 3.1, 0.84], 0.07), turned('silk', [0, 1.9, 0.84], [[0, 0.07], [0.3, 0.22], [0.6, 0.07]]), path('silk', [[0, 2.4, 0.9], [0.5, 1.4, 1.1], [0.9, 0.9, 1.1]], 0.05, 0.05, { hard: true })],
  carved: (q) => (Math.abs(q.ny) < 0.5 ? [RAMP.stone[2], RAMP.gold[4], RAMP.jade[4], RAMP.stone[0]][weave(q.x + q.z, q.y)] : tone(q, RAMP.stone, 0.1)), jade: (q) => (grain(q, 1.3, seed) > 0.16 ? tone(q, RAMP.moss) : Math.sin(Math.atan2(q.x, q.z) * 11) > 0.5 && q.y < 2.6 ? RAMP.jade[1] : tone(q, RAMP.jade, 0.1)),
});
/** A lamp of the weavers: a paper globe on a bent staff. The light of it is laid apart. */
export const buildSilkLamp = (seed) => make({ K: 12, box: [-0.6, 1.1, 0, 3.4, -0.5, 0.5], shapes: [ell('moss', [0, 0, 0], [0.4, 0.16, 0.4]), path('bark', [[0, 0, 0], [-0.14, 1.4, 0], [0.1, 2.8, 0], [0.7, 3, 0]], 0.09, 0.055, { hard: true }), rod('silk', [0.68, 3, 0], [0.68, 2.6, 0], 0.05), ell('globe', [0.68, 2.26, 0], [0.32, 0.38, 0.32]), ell('gold', [0.68, 2.64, 0], [0.14, 0.05, 0.14], { hard: true }), rod('thread', [0.68, 1.9, 0], [0.68, 1.6, 0], 0.05)], globe: (q) => (Math.abs(mod(q.y, 0.24) - 0.12) < 0.03 ? 0x8a6aa8 : glow(seed % 2 ? 0xffe0a8 : 0xe0ccff)), thread: () => DYE[3] });

/* ------------------------------------------------------------ the Amber Pit and the Reaping Hall ------------------------------------------------------------ */

/** A block of amber as high as a door, and what it has had in it since before there were people. */
export function buildAmber(seed, tall = 3.2) {
  const tilt = (h1(1, seed) - 0.5) * 0.4;
  const kind = seed % 3;
  const lump = { tag: 'amber', hard: true, d: (x, y, z) => { const a = x - y * tilt; const f = Math.max(Math.abs(a) * 0.9 + z * 0.3, Math.abs(z) + a * 0.2, Math.abs(a * 0.7 - z * 0.8)); return Math.max(f - 1.1 + y * 0.12 + vnoise(x * 1.6, y * 1.6, z * 1.6, seed) * 0.2, y - tall + Math.abs(a) * 0.7, -y) * 0.8; } };
  return make({
    K: 9, box: [-1.7, 1.7, 0, tall + 0.1, -1.5, 1.5], shapes: [lump, ell('rock', [0.6, 0, 0.4], [0.9, 0.4, 0.8]), ell('rock', [-0.7, 0, -0.3], [0.8, 0.5, 0.8])], rock: COATS.block,
    amber: (q) => {
      // Seen through the face of it: legs folded round a body, or a hand, or a leaf.
      const [u, v] = [q.x - q.y * tilt, q.y - tall * 0.46];
      if (q.nz > 0.3) {
        const a = Math.atan2(v, u);
        if (kind === 0 && (Math.hypot(u, v * 0.7) < 0.24 || Math.hypot(u, v - 0.36) < 0.16 || (Math.abs(Math.sin(a * 4)) < 0.24 && Math.hypot(u, v) < 0.78 && Math.abs(u) > 0.1))) return 0x3a1406;
        if (kind === 1 && (Math.hypot(u, v + 0.1) < 0.24 || (v > -0.1 && v < 0.6 && Math.abs(mod(u + 0.24, 0.13) - 0.065) < 0.045 && Math.abs(u) < 0.25))) return 0x4a1a0a;
        if (kind === 2 && (Math.abs(u) < 0.04 || Math.hypot(u * 2, v) < 0.6) && Math.abs(mod(v - Math.abs(u) * 0.8, 0.22) - 0.1) > 0.03) return 0x5a2c08;
      }
      return glow(toneAt(RAMP.amber, 0.42 + q.ny * 0.24 + q.y * 0.05 + grain(q, 1.1, seed) * 0.8));
    },
  });
}
/** Stone horn and amber teeth, pushed up through the floor by the thing that lives under it. */
export function buildAmberTeeth(seed) {
  const shapes = [ell('rock', [0, 0, 0], [1.1, 0.4, 1])];
  for (let k = 0; k < 6; k++) { const a = k * 2.4; const o = k ? 0.5 : 0; const h = 2.4 * (k ? 0.34 + h1(k, seed) * 0.4 : 1); shapes.push(path(k % 2 ? 'rock' : 'amber', [[Math.cos(a) * o, -0.2, Math.sin(a) * o], [Math.cos(a) * o * 1.6, h * 0.5, Math.sin(a) * o * 1.6], [Math.cos(a) * o * 2, h, Math.sin(a) * o * 2]], 0.3, 0.05, { hard: true })); }
  return make({ K: 10, box: [-1.6, 1.6, 0, 2.6, -1.6, 1.6], shapes, rock: COATS.block });
}
/** The Great Scorpion's old shell, split down the back and walked out of. */
export function buildShell(seed) {
  const shapes = [...Array.from({ length: 6 }, (_, k) => less(ell('chitin', [0, 0.5 - k * 0.03, -1.6 + k * 0.62], [1 - Math.abs(k - 3) * 0.12, 0.72, 0.42]), ell('x', [0, 1.1, -1.6 + k * 0.62], [0.3, 0.8, 0.5]), ell('x', [0, 0.1, -1.6 + k * 0.62], [0.8, 0.56, 0.5]))), ...both((s) => [0, 1, 2, 3].map((k) => path('chitin', [[s * 0.8, 0.5, -1 + k * 0.6], [s * 1.6, 0.9, -1.1 + k * 0.7], [s * 2.1, 0, -1.2 + k * 0.8]], 0.12, 0.05, { hard: true }))), path('chitin', [[0, 0.5, -2], [0, 1.4, -2.7], [0.1, 2.2, -2.2], [0, 2.3, -1.6]], 0.26, 0.1, { hard: true })];
  return make({ K: 9, box: [-2.3, 2.3, 0, 2.7, -3, 2.4], shapes, chitin: (q) => (grain(q, 1.6, seed) > 0.22 ? RAMP.amber[2] : tone(q, RAMP.amber, -0.24)) });
}
/** Grass taller than a man, every blade of it cut across at one height. */
export function buildReapedGrass(seed) {
  const shapes = [ell('moss', [0, -0.05, 0], [1.1, 0.16, 0.9])];
  for (let k = 0; k < 22; k++) { const a = k * 2.4; const o = 0.95 * Math.sqrt(k / 22); const [x, z] = [Math.cos(a) * o, Math.sin(a) * o * 0.85]; const h = k % 7 === 0 ? 2.3 : 1 + x * 0.2 + h1(k, seed) * 0.1; shapes.push(rod('blade', [x, 0, z], [x + (h1(k, seed, 1) - 0.5) * 0.3, h, z + (h1(k, seed, 2) - 0.5) * 0.3], 0.075, 0.055)); }
  for (let k = 0; k < 6; k++) shapes.push(rod('blade', [-0.8 + k * 0.3, 0.1, 0.9 + (k % 2) * 0.2], [-0.4 + k * 0.3, 0.14, 1.9 - (k % 3) * 0.2], 0.055));
  return make({ K: 11, box: [-1.4, 1.4, 0, 2.4, -1.2, 2], shapes, blade: (q) => toneAt([0x6a5a1c, 0x8c7a28, 0xb09a3a, 0xd8c25c, 0xf0e08a], 0.3 + q.y * 0.24 + grain(q, 4, seed) * 0.4) });
}
/** What Siccara reaps: shields, helms and spears stood in a stook, each in two pieces. */
export function buildStook(seed) {
  const shapes = [];
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; const h = 1.8 + h1(k, seed) * 0.8; shapes.push(rod(k % 3 ? 'pale' : 'steel', [Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8], [Math.cos(a) * -0.12, h, Math.sin(a) * -0.12], 0.06)); if (k % 3 === 1) shapes.push(path('steel', [[Math.cos(a) * -0.1, h - 0.1, Math.sin(a) * -0.1], [Math.cos(a) * -0.2, h + 0.3, Math.sin(a) * -0.2]], 0.1, 0.02, { hard: true })); }
  shapes.push(hoop('silk', [0, 1.2, 0], 0.4, 0.09), Object.assign(kept(ell('shield', [0.3, 0.6, 0.86], [0.56, 0.6, 0.1], { hard: true }), (x, y) => y - x * 0.6 - 0.6), {}), ell('steel', [-0.7, 0.24, 0.86], [0.24, 0.26, 0.26]), rod('dark', [-0.84, 0.28, 1.1], [-0.56, 0.28, 1.1], 0.04));
  return make({ K: 11, box: [-1.2, 1.2, 0, 2.9, -1.1, 1.3], shapes, shield: (q) => (Math.abs(q.x - 0.3) < 0.08 ? RAMP.gold[3] : tone(q, RAMP.velvet)) });
}
/** Two hooked blades of chitin, crossed over a way or stood by a wall: where she whets her own. */
export const buildScythes = (seed) => make({ K: 9, box: [-2.4, 2.4, 0, 5, -0.7, 0.7], shapes: [ell('bark', [0, 0, 0], [0.9, 0.4, 0.5]), ...both((k) => path('blade', [[k * 0.4, 0, k * 0.16], [k * -0.4, 2.2, k * 0.2], [k * -0.3, 3.8, k * 0.1], [k * 1.2, 4.7, 0], [k * 2.2, 4, 0]], 0.26, 0.05, { hard: true, flat: 0.5 }))], blade: (q) => (q.shape.along(q.x, q.y, q.z) > 0.5 && q.ny > 0.2 ? glow(0xd8ffb0) : toneAt([0x24401c, 0x3a6228, 0x5a8a38, 0x8cc058], 0.3 + q.shape.along(q.x, q.y, q.z) * 0.5 + grain(q, 2, seed) * 0.4)) });

/* ------------------------------------------------------------ the Span, the Apiary and the Paper Combs ------------------------------------------------------------ */

/** A post of the silk bridges, the rope made fast to it. Its rope runs along `x`, sagging; `far` how far off the next one is. */
export const buildRopePost = (far = 3) => make({ K: 11, box: [-0.5, far, 0, 1.9, -0.45, 0.45], shapes: [post('bark', [0, 0, 0], 1.5, 0.2, 0.16), hoop('silk', [0, 1.24, 0], 0.2, 0.09), hoop('silk', [0, 1.06, 0], 0.2, 0.08), ell('gold', [0, 1.6, 0], 0.17, { hard: true }), path('silk', [[0, 1.2, 0], [far * 0.5, 0.86, 0], [far, 1.2, 0]], 0.08, 0.08, { hard: true })] });
/** A warp hung over nothing: cords as thick as a wrist going up out of sight from a stone. */
export function buildAnchor(seed, tall = 10) {
  const shapes = [slab('carved', [0, 0.6, 0], [0.9, 0.6, 0.9], 0.06), turned('gold', [0, 1.2, 0], [[0, 0.5], [0.14, 0.5], [0.2, 0.3]])];
  for (let k = 0; k < 5; k++) { const a = k * 1.257 + seed; shapes.push(path('cord', [[Math.cos(a) * 0.24, 1.2, Math.sin(a) * 0.24], [Math.cos(a) * 0.5, tall * 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 1.4, tall, Math.sin(a) * 1.4]], 0.11, 0.09, { hard: true })); }
  return make({ K: 7, box: [-1.6, 1.6, 0, tall, -1.6, 1.6], shapes, carved: (q) => (Math.abs(q.ny) < 0.5 ? [RAMP.stone[1], RAMP.jade[4], RAMP.stone[4], RAMP.stone[0]][weave(q.x + q.z, q.y / 1.2)] : tone(q, RAMP.stone)), cord: (q) => (mod(q.y * 2.4 + Math.atan2(q.x, q.z), 1) < 0.3 ? RAMP.silk[1] : tone(q, RAMP.silk, 0.14)) });
}
/** A skep of the Beekeeper's, coil on coil of straw, and more in it than bees. */
export function buildSkep(seed, s = 1) {
  const shapes = [cut('pale', [0, 0.3, 0], [0.9, 0.08, 0.8]), ...both((k) => cut('beam', [k * 0.66, 0.12, 0], [0.1, 0.16, 0.6])), turned('coil', [0, 0.38, 0], [[0, 0.76 * s], [0.6 * s, 0.74 * s], [1.1 * s, 0.5 * s], [1.4 * s, 0.16 * s]]), ell('dark', [0, 0.56, 0.74 * s], [0.18, 0.15, 0.14], { hard: true }), ell('honey', [0.14, 0.36, 0.82 * s], [0.16, 0.1, 0.14]), path('honey', [[0.18, 0.34, 0.86], [0.2, 0.1, 0.9]], 0.06, 0.055, { hard: true })];
  return make({ K: 12, box: [-1, 1, 0, 0.5 + 1.4 * s, -0.95, 1.05], shapes, coil: (q) => (mod(q.y, 0.17) < 0.05 ? 0x5a4018 : toneAt([0x8a6a2c, 0xa8843c, 0xc8a452, 0xe4c878], 0.4 + q.ny * 0.2 + Math.sin(Math.atan2(q.x, q.z) * 22 + Math.floor(q.y / 0.17)) * 0.16 + grain(q, 2, seed) * 0.3)) });
}
const HEX = (u, v, s) => { const h = s * 1.732; const row = Math.round(v / (s * 1.5)); const x = u - (row & 1 ? h / 2 : 0); const c = Math.round(x / h); const dx = Math.abs(x - c * h); const dy = Math.abs(v - row * s * 1.5); return { edge: Math.max(dx, dx * 0.5 + dy * 0.866) / (h / 2), id: h1(c, row, 77) }; };
/** Wild comb come down the wall in slabs, half its cells still full. Its back to -z. */
export function buildComb(seed, tall = 5) {
  const shapes = [0, 1, 2].map((k) => ({ tag: 'comb', hard: true, d: (x, y, z) => { const u = (x - (k - 1) * 1.1) / 0.9; return Math.max(Math.abs(u) - 1, y - tall + Math.abs(u) * 0.4, tall * (0.14 + h1(k, seed) * 0.4) + u * u * 0.9 - y, Math.abs(z - 0.1 - k * 0.12) - 0.26); } }));
  shapes.push(...[0, 1, 2, 3].map((k) => path('honey', [[-1.2 + k * 0.8, tall * 0.4, 0.4], [-1.2 + k * 0.8, tall * 0.2, 0.44], [-1.2 + k * 0.8, tall * (0.02 + h1(k, seed, 3) * 0.14), 0.44]], 0.13, 0.07, { hard: true })), ell('honey', [0, 0, 0.5], [1.5, 0.16, 0.7]));
  return make({ K: 10, box: [-2.2, 2.2, 0, tall + 0.1, -0.35, 1.2], shapes, comb: (q) => { if (Math.abs(q.nz) < 0.5) return tone(q, RAMP.wax, -0.2); const { edge, id } = HEX(q.x, q.y, 0.2); return edge > 0.72 ? tone(q, RAMP.honey, 0, { rough: 0.2 }) & 0xffffff : id > 0.45 ? glow(toneAt(RAMP.honey, 0.5 + id * 0.3)) : id > 0.36 ? RAMP.wax[4] : 0x4a2a08; } });
}
/** The Beekeeper's own table: smoker, ladle, jars, and a letter begun a great many times. */
export function buildHoneyTable(seed) {
  const jar = (x, z, s) => [turned('honey', [x, 1.02, z], [[0, 0.15 * s], [0.36 * s, 0.16 * s]]), turned('linen', [x, 1.02 + 0.36 * s, z], [[0, 0.17 * s], [0.08, 0.14 * s]])];
  const shapes = [cut('wood', [0, 0.94, 0], [1.4, 0.08, 0.6]), ...both((k) => both((j) => cut('beam', [k * 1.2, 0.44, j * 0.44], [0.08, 0.44, 0.08]))), ...jar(-1.1, -0.2, 1), ...jar(-0.72, -0.3, 0.8), ...jar(-0.9, 0.2, 0.7), turned('brass', [0.9, 1.02, -0.1], [[0, 0.2], [0.34, 0.2], [0.6, 0.05]]), path('smoke', [[0.9, 1.6, -0.1], [1.06, 1.9, -0.1], [0.94, 2.2, -0.1]], 0.07, 0.09, { hard: true }), ...[0, 1, 2, 3].map((k) => cut('page', [0.1 + k * 0.1, 1.04 + k * 0.02, 0.2 - k * 0.09], [0.2, 0.015, 0.14], { rot: [0, k * 0.5, 0] })), ...candle([-0.24, 1.02, -0.3], 0.26), cut('pale', [0.3, 0.3, 0.2], [0.4, 0.3, 0.3])];
  return make({ K: 13, box: [-1.5, 1.5, 0, 2.3, -0.7, 0.7], shapes, wood: (q) => boards(q, RAMP.wood, { axis: 'x', wide: 0.3, more: 0.06 }), smoke: () => 0xb4b0a8, page: (q) => (mod(q.x + q.z * 0.4, 0.09) < 0.03 ? 0x4a3a50 : RAMP.linen[5]) });
}
/** A tower of grey paper as high as a house, a hole at every turn of it and something looking out. */
export function buildPaperNest(seed, tall = 5.4) {
  const shapes = [turned('nest', [0, 0, 0], [[0, 0.8], [tall * 0.14, 1.1], [tall * 0.4, 1.4], [tall * 0.68, 1.16], [tall * 0.9, 0.6], [tall, 0.2]])];
  const holes = Array.from({ length: 6 }, (_, k) => { const a = k * 1.9 + seed; const y = tall * (0.16 + k * 0.12); const r = 1.2 - Math.abs(y / tall - 0.4) * 0.9; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
  return make({ K: 8, box: [-1.6, 1.6, 0, tall + 0.1, -1.6, 1.6], shapes: [...shapes.map((s) => less(s, ...holes.map((h) => ell('x', h, 0.32)))), ...holes.flatMap(([x, y, z], k) => [ell('dark', [x * 0.76, y, z * 0.76], 0.34, { hard: true }), ...(k % 2 ? [ell('ember', [x * 0.98 + z * 0.08, y + 0.04, z * 0.98 - x * 0.08], 0.07, { hard: true }), ell('ember', [x * 0.98 - z * 0.08, y + 0.04, z * 0.98 + x * 0.08], 0.07, { hard: true })] : [])])], nest: (q) => { const w = mod(q.y * 2.2 + Math.sin(Math.atan2(q.x, q.z) * 3 + seed) * 0.6 + grain(q, 1, seed), 1); return w < 0.18 ? RAMP.paper[0] : toneAt(RAMP.paper, 0.36 + w * 0.34 + (Math.floor(q.y * 2.2) % 2 ? 0.1 : -0.04)); } });
}
/** A sheet of paper comb, cells down, on a stalk as thick as a leg: the nursery of the wasps. */
export const buildPaperComb = (seed) => make({ K: 10, box: [-1.6, 1.6, 0, 3.2, -1.6, 1.6], shapes: [post('beam', [0, 0, 0], 2.9, 0.2, 0.14), ...[[0.9, 1.4], [1.7, 1.15], [2.5, 0.8]].map(([y, r]) => ({ tag: 'comb', hard: true, d: (x, a, z) => Math.max(Math.hypot(x, z) - r - vnoise(x * 2, y, z * 2, seed) * 0.2, Math.abs(a - y) - 0.17) }))], beam: (q) => tone(q, RAMP.paper, -0.1), comb: (q) => { const { edge, id } = HEX(q.x, q.z, 0.17); return Math.abs(q.ny) < 0.5 ? (mod(q.x + q.z, 0.2) < 0.06 ? RAMP.paper[1] : RAMP.paper[3]) : edge > 0.7 ? RAMP.paper[4] : id > 0.7 ? 0xf0ead0 : id > 0.6 ? glow(0xffd860) : RAMP.paper[0]; } });

/* ------------------------------------------------------------ the Grotto, the Moults and the Larder ------------------------------------------------------------ */

/** A stone out of the moon's side of the world, moths at it. */
export function buildMoonstone(seed, tall = 3.4) {
  const shapes = [ell('rock', [0, 0, 0], [1, 0.4, 0.9])];
  for (let k = 0; k < 6; k++) { const a = k * 2.4 + seed; const h = tall * (k ? 0.3 + h1(k, seed) * 0.4 : 1); const o = k ? 0.5 : 0; const r = 0.16 + h * 0.08; const [bx, bz, lx, lz] = [Math.cos(a) * o, Math.sin(a) * o, k ? Math.cos(a) * 0.3 : 0.05, k ? Math.sin(a) * 0.3 : 0]; shapes.push({ tag: 'moon', hard: true, d: (x, y, z) => { const u = x - bx - y * lx; const v = z - bz - y * lz; const hex = Math.max(Math.abs(u), Math.abs(u) * 0.5 + Math.abs(v) * 0.866); return Math.max(hex - r, y - h + hex * 1.6, -y - 0.2) * 0.8; } }); }
  for (let k = 0; k < 4; k++) { const [x, y, z] = [Math.cos(k * 1.7) * 0.5, 0.8 + k * 0.6, Math.sin(k * 1.7) * 0.5]; shapes.push(ell('body', [x, y, z], [0.055, 0.16, 0.055], { hard: true }), ...both((s) => ell('wing', [x + s * 0.17, y + 0.05, z], [0.17, 0.12, 0.055], { hard: true, rot: [0, 0, s * 0.4] }))); }
  return make({ K: 12, box: [-1.7, 1.7, 0, tall + 0.1, -1.7, 1.7], shapes, rock: COATS.slate, body: () => 0x3a2c44, wing: (q) => (grain(q, 9, seed) > 0.1 ? 0xf4ecd8 : 0xb09ac8), moon: (q) => { const f = Math.floor(((Math.atan2(q.nx, q.nz) + 9.42) / 1.047) % 6); return glow([0x5a7ac8, 0x86a8f0, 0xb8d4ff, 0x6c8cd8, 0xe4f2ff, 0x9abaf8][f]); } });
}
/** Pupae on a root, each as long as an arm; two are moving. */
export function buildPupae(seed) {
  const shapes = [path('bark', [[-1.6, 0, 0], [-0.8, 1.9, 0.2], [0.6, 2.4, 0], [1.7, 1.6, -0.1]], 0.3, 0.16), path('bark', [[0.6, 2.4, 0], [1, 1, 0.2], [1.1, 0, 0.3]], 0.2, 0.24)];
  for (let k = 0; k < 6; k++) { const x = -1 + k * 0.46; const y = 1.8 + Math.sin((x + 1.2) * 1.3) * 0.5 - 0.2; shapes.push(rod('silk', [x, y + 0.1, 0.16], [x, y - 0.1, 0.2], 0.055), Object.assign(ell('pupa', [x, y - 0.5, 0.2], [0.17, 0.42, 0.17]), { lit: k % 3 === seed % 3 })); }
  return make({ K: 12, box: [-2, 2, 0, 2.8, -0.5, 0.7], shapes, blend: 0.2, pupa: (q) => (mod(q.y, 0.14) < 0.045 ? 0x5a4a34 : q.shape.lit ? glow(toneAt([0x9a8ae0, 0xc4b4ff, 0xf0e8ff], 0.5 + q.nz * 0.4)) : tone(q, RAMP.pale, 0.04)) });
}
/** A pool lily the size of a cartwheel, its flower alight. */
export const buildLily = (seed) => make({ K: 10, box: [-1.6, 1.6, 0, 1, -1.6, 1.6], shapes: [{ tag: 'pad', hard: true, d: (x, y, z) => Math.max(Math.hypot(x, z) - 1.2, Math.abs(y - 0.08 - Math.max(0, Math.hypot(x, z) - 1) * 0.6) - 0.07, 0.24 - Math.abs(Math.atan2(x, z) - 1) * Math.hypot(x, z)) }, ...around(7, (c, s) => path('petal', [[c * 0.08 - 0.3, 0.12, s * 0.08], [c * 0.34 - 0.3, 0.4, s * 0.34], [c * 0.44 - 0.3, 0.72, s * 0.44]], 0.12, 0.05, { hard: true })), ell('flame', [-0.3, 0.34, 0], [0.12, 0.14, 0.12], { hard: true })], pad: (q) => (mod(Math.atan2(q.x, q.z) * 2.6, 1) < 0.1 ? RAMP.leaf[4] : tone(q, RAMP.leaf, 0.06)), petal: () => [glow(0xf0a8e8), glow(0xb8d8ff)][seed % 2] });
/** A spider's old skin, eight legs and no spider, standing where it was stepped out of. `s` its size. */
export function buildMoult(seed, s = 1) {
  const at = (x, y, z) => [x * s, y * s, z * s];
  const shapes = [less(ell('skin', at(0, 1.2, -0.9), [0.86 * s, 0.7 * s, 1 * s]), ell('x', at(0, 1.7, -0.9), [0.36 * s, 0.7 * s, 0.8 * s]), ell('x', at(0, 1.16, -0.9), [0.7 * s, 0.54 * s, 0.84 * s])), less(ell('skin', at(0, 1.1, 0.4), [0.56 * s, 0.42 * s, 0.6 * s]), ell('x', at(0, 1.5, 0.3), [0.3 * s, 0.5 * s, 0.44 * s])), ...both((k) => [...[0, 1, 2, 3].map((i) => { const a = -0.8 + i * 0.52; return path('skin', [at(k * 0.4, 1.1, 0.3 + (i - 1.5) * -0.16), at(k * (1 + Math.cos(a) * 0.4), 2, -Math.sin(a) * 0.9 + 0.2), at(k * (1.7 + Math.cos(a) * 0.4), 0, -Math.sin(a) * 1.7 + 0.2)], 0.12 * s, 0.05 * s, { hard: true }); }), path('skin', [at(k * 0.16, 0.94, 0.84), at(k * 0.2, 0.6, 1.1), at(k * 0.1, 0.36, 1)], 0.1 * s, 0.04 * s, { hard: true }), ell('dark', at(k * 0.18, 1.2, 0.88), 0.09 * s, { hard: true })])];
  return make({ K: 10 / Math.sqrt(s), box: [-2.3 * s, 2.3 * s, 0, 2.3 * s, -2.1 * s, 2.1 * s], shapes, blend: 0.14, skin: (q) => (grain(q, 1.2 / s, seed) > 0.2 ? RAMP.silk[3] : tone(q, RAMP.pale, 0.1, { size: 2 })) });
}
/** What was left of the ones nobody wound: bones, a pack, a boot, a lantern still trying. */
export function buildRemains(seed) {
  const shapes = [ell('bed', [0, 0, 0], [1.1, 0.18, 0.9]), ...skull(0.5, 0.12, 0.3, 0.44, 0.7), ...[0, 1, 2, 3].map((k) => hoop('bone', [-0.1, 0.2, -0.24 + k * 0.16], 0.24, 0.045, 'z')), rod('bone', [-0.6, 0.16, 0.3], [-0.1, 0.2, 0.6], 0.07), rod('bone', [-0.5, 0.16, -0.5], [0.1, 0.2, -0.6], 0.07), slab('pack', [-0.7, 0.34, -0.1], [0.26, 0.3, 0.2], 0.08, { rot: [0, 0.4, 0.3] }), slab('flame', [0.2, 0.3, -0.5], [0.09, 0.13, 0.09], 0.02), hoop('iron', [0.2, 0.5, -0.5], 0.09, 0.03, 'z')];
  return make({ K: 13, box: [-1.2, 1.2, 0, 0.9, -1, 1], shapes, bed: (q) => wound(q, -0.2), pack: (q) => (Math.abs(mod(q.y, 0.3) - 0.15) < 0.04 ? 0x2a1a10 : [0x7a5a34, 0x4a6a44, 0x6a3a2a][seed % 3]) });
}
/** Jars as tall as a child, sealed with wax and web, and a hand's print on the inside of one. */
export function buildLarderJars(seed) {
  const shapes = [];
  for (let k = 0; k < 4; k++) { const [x, z, s] = [-1 + k * 0.7, (k % 2) * 0.5 - 0.2, 0.9 + h1(k, seed) * 0.5]; shapes.push(Object.assign(turned('jar', [x, 0, z], [[0, 0.24 * s], [0.2 * s, 0.36 * s], [0.9 * s, 0.34 * s], [1.2 * s, 0.2 * s]]), { hue: Math.floor(h1(k, seed, 1) * 3) }), ell('silk', [x, 1.22 * s, z], [0.26 * s, 0.1, 0.26 * s], { hard: true })); }
  return make({ K: 12, box: [-1.5, 1.6, 0, 1.9, -0.8, 0.9], shapes, jar: (q) => { const v = mod(q.y, 0.9); return v > 0.4 && v < 0.62 ? DYE[weave(Math.atan2(q.nx, q.nz) * 0.6, (v - 0.4) / 0.22)] : tone(q, [RAMP.earth, RAMP.jade, RAMP.purple][q.shape.hue], 0.1); } });
}

/* ------------------------------------------------------------ the Hundred Ways, the Cloister, the Cells, the Spindles ------------------------------------------------------------ */

/** The knot a hundred threads run out of, on a stake wound as thick as a barrel. `n` threads to the floor round it. */
export function buildTangle(seed, tall = 4.4) {
  const shapes = [post('bark', [0, 0, 0], tall, 0.24, 0.16), ell('knot', [0, tall * 0.8, 0], [0.7, 0.62, 0.7]), ell('knot', [0, tall * 0.42, 0], [0.4, 0.44, 0.4]), ...around(9, (c, s, k) => path(k % 4 === 1 ? 'thread' : 'silk', [[c * 0.5, tall * 0.8 + (h1(k, seed) - 0.5) * 0.6, s * 0.5], [c * 1.4, tall * 0.4, s * 1.4], [c * 2.3, 0, s * 2.3]], 0.075, 0.07, { hard: true }), seed)];
  return make({ K: 9, box: [-2.5, 2.5, 0, tall + 0.2, -2.5, 2.5], shapes, blend: 0.2, knot: (q) => (grain(q, 3, seed) > 0.26 ? DYE[seed % 4] : wound(q)), thread: () => glow([0xf0c860, 0xc090ff, 0x8ae0c8][seed % 3]) });
}
/** An arch of the cloister: two silk-white columns and a pointed head, a band of the old pattern over it. Looks along z. */
export const buildSilkArch = (seed) => make({ K: 8, box: [-2.3, 2.3, 0, 6.2, -0.6, 0.6], shapes: [less(kept(cut('white', [0, 3, 0], [2.1, 3, 0.4]), (x, y) => lancet(x, y, 2.1, 6)), { d: (x, y) => lancet(x, y, 1.35, 4.8) }), ...both((k) => [turned('trim', [k * 1.72, 0, 0], [[0, 0.52], [0.3, 0.5], [0.4, 0.34]]), hoop('gold', [k * 1.72, 2.7, 0], 0.42, 0.08)]), ell('gem', [0, 5.3, 0.4], [0.2, 0.26, 0.12], { hard: true })], trim: (q) => tone(q, RAMP.silk, -0.1), gem: () => glow([0xc890ff, 0x8ae8d0][seed % 2]), white: (q) => { const a = lancet(q.x, q.y, 1.35, 4.8); return a > 0.12 && a < 0.5 && Math.abs(q.nz) > 0.5 ? DYE[weave(q.y + Math.abs(q.x) * 0.4, (a - 0.12) / 0.38)] : wound(q, 0.06); } });
/** A stool, a hand loom, a lamp: one Sister's whole house. Its back to -z. */
export function buildCell(seed) {
  const shapes = [...both((k) => [cut('beam', [k * 0.8, 1.3, 0], [0.07, 1.3, 0.07]), cut('beam', [k * 0.8, 0.06, 0.2], [0.08, 0.07, 0.6])]), ...[0.5, 2.5].map((y) => rod('beam', [-0.86, y, 0], [0.86, y, 0], 0.08)), { tag: 'work', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 0.68, 0.5 - y, y - 2.5, Math.abs(z) - 0.06) }, turned('pale', [0, 0, 0.9], [[0, 0.2], [0.44, 0.2], [0.5, 0.3], [0.56, 0.3]]), ...[0, 1, 2].map((k) => ell('yarn', [1.1, 0.16 + (k === 2 ? 0.26 : 0), 0.3 + (k % 2) * 0.34], 0.19, { hard: true })), ...candle([-1.1, 0, 0.4], 0.5, 0.08)];
  return make({ K: 12, box: [-1.3, 1.4, 0, 2.7, -0.3, 1.4], shapes, yarn: (q) => (mod(q.y * 9 + q.x * 5, 1) < 0.4 ? DYE[(seed + 1) % 4] : DYE[(seed + 3) % 4]), work: (q) => (q.y > 1.2 + h1(1, seed) * 0.8 ? (mod(q.x, 0.17) < 0.09 ? RAMP.silk[4] : 0) : [RAMP.purple, RAMP.jade, RAMP.velvet][seed % 3][weave(q.x, mod(q.y, 0.42) / 0.42) + 1]) });
}
/** A hammock of web with the shape of somebody in it. */
export const buildHammock = (seed) => make({ K: 11, box: [-0.8, 0.8, 0, 2.2, -1.9, 1.9], shapes: [...both((k) => path('bark', [[0, 0, k * 1.6], [0.1, 1, k * 1.76], [0, 2, k * 1.5]], 0.14, 0.09)), { tag: 'silk', hard: true, d: (x, y, z) => { const s = 0.5 + (z / 1.5) ** 2 * 1.1 + (x / 0.7) ** 2 * 0.36; return Math.max(Math.abs(y - s) - 0.07, Math.abs(z) - 1.5, Math.abs(x) - 0.62 + (z / 1.5) ** 2 * 0.5) * 0.7; } }, ...(seed % 2 ? [ell('silk', [0, 0.72, 0], [0.3, 0.22, 0.84])] : [ell('linen', [0, 0.72, -0.7], [0.3, 0.14, 0.2])])], silk: (q) => wound(q, 0.04) });
/** A spinning wheel with nobody at it, turning a little. */
export const buildWheel = () => make({ K: 12, box: [-1.3, 1.4, 0, 2.3, -0.5, 0.5], shapes: [cut('wood', [0.2, 0.6, 0], [0.9, 0.06, 0.22], { rot: [0, 0, -0.1] }), ...both((k) => [rod('beam', [0.9, 0.5, k * 0.14], [1.1, 0, k * 0.36], 0.06), rod('beam', [-0.4, 0.6, k * 0.14], [-0.6, 0, k * 0.36], 0.06), rod('beam', [-0.4, 0.6, k * 0.18], [-0.4, 1.4, k * 0.16], 0.06)]), hoop('beam', [-0.4, 1.36, 0], 0.78, 0.08, 'z'), ...around(8, (c, s) => rod('gold', [-0.4, 1.36, 0], [-0.4 + c * 0.76, 1.36 + s * 0.76, 0], 0.05)), rod('beam', [0.9, 0.6, 0], [0.9, 1.3, 0], 0.06), turned('silk', [0.9, 1.16, 0], [[0, 0.06], [0.16, 0.17], [0.4, 0.05]]), path('thread', [[0.9, 1.4, 0], [0.3, 1.9, 0], [-0.4, 2.16, 0]], 0.045, 0.045, { hard: true })], thread: () => RAMP.gold[5] });
/** Spindles as tall as a man, full of thread, set down like skittles. */
export const buildSpindles = (seed) => make({ K: 10, box: [-1.4, 1.4, 0, 3.2, -1.1, 1.1], shapes: [[-0.8, 0.1, 2.6], [0.1, -0.4, 3], [0.75, 0.4, 2.2]].flatMap(([x, z, h], k) => [rod('beam', [x, 0, z], [x + 0.06, h, z], 0.075, 0.06), ell('beam', [x, 0.16, z], [0.34, 0.1, 0.34], { hard: true }), Object.assign(turned('load', [x + 0.02, h * 0.16, z], [[0, 0.16], [h * 0.2, 0.42], [h * 0.36, 0.38], [h * 0.62, 0.1]]), { k })]), load: (q) => { const ramp = [RAMP.silk, RAMP.purple, RAMP.gold, RAMP.jade][(q.shape.k + seed) % 4]; return toneAt(ramp, 0.5 + (mod(q.y * 7 + Math.atan2(q.nx, q.nz) * 0.4, 1) < 0.4 ? 0.14 : -0.1) + q.ny * 0.16); } });
/** Vats of dye, their colour up the stones round them, a skein on the pole over each. */
export const buildVats = (seed) => make({ K: 9, box: [-2.2, 2.2, 0, 3, -1.2, 1.2], shapes: [...both((k) => [turned('vat', [k * 1.05, 0, 0], [[0, 0.8], [0.8, 0.92], [0.94, 0.98]], { wall: 0.16 }), Object.assign(turned('dye', [k * 1.05, 0, 0], [[0, 0.7], [0.74, 0.8]]), { k }), Object.assign(path('skein', [[k * 1.05 - 0.2, 2.56, 0], [k * 1.05, 1.4, 0.06], [k * 1.05 + 0.2, 2.56, 0]], 0.13, 0.13, { hard: true }), { k }), cut('beam', [k * 2.05, 1.3, 0], [0.09, 1.3, 0.09])]), rod('beam', [-2.1, 2.6, 0], [2.1, 2.6, 0], 0.08)], vat: (q) => ashlar(q, RAMP.stone, { course: 0.3, wide: 0.6, damp: 0 }), dye: (q) => glow([[0x8a3ad0, 0xb870ff], [0xd89a20, 0xffd060], [0x1c8a70, 0x58d8b0]][(seed + (q.shape.k > 0 ? 1 : 0)) % 3][grain(q, 2, seed) > 0 ? 1 : 0]), skein: (q) => [RAMP.purple, RAMP.gold, RAMP.jade][(seed + (q.shape.k > 0 ? 1 : 0)) % 3][mod(q.y * 9 + q.x * 4, 1) < 0.5 ? 3 : 4] });
/** Bales of it, folded, more than anybody could have worn. */
export function buildBales(seed) {
  const shapes = [];
  for (let k = 0; k < 6; k++) shapes.push(Object.assign(slab('bale', [(k % 3) * 0.86 - 0.86 + (k > 2 ? 0.2 : 0), 0.26 + (k > 2 ? 0.5 : 0), (h1(k, seed) - 0.5) * 0.3], [0.4, 0.25, 0.54], 0.09, { rot: [0, (h1(k, seed, 1) - 0.5) * 0.4, 0] }), { k }));
  return make({ K: 11, box: [-1.5, 1.6, 0, 1.2, -0.9, 0.9], shapes: shapes.filter((s) => s.k !== 5), bale: (q) => { const ramp = [RAMP.silk, RAMP.purple, RAMP.jade, RAMP.velvet, RAMP.gold][(q.shape.k + seed) % 5]; return Math.abs(q.ny) < 0.5 && mod(q.y, 0.12) < 0.04 ? ramp[1] : Math.abs(mod(q.z, 0.54)) < 0.06 ? RAMP.gold[3] : cloth(q, ramp, 0.06); } });
}

/* ------------------------------------------------------------ the gates ------------------------------------------------------------ */

/** Half of a gateway: a root that came down, turned, and went across, its fellow to meet it. Hooks toward +x. */
export function buildGateRoot(seed) {
  const line = [[-0.4, -0.3, 0], [-0.9, 3, 0], [-0.3, 6.2, 0], [2, 8.4, 0], [5.8, 9, 0]];
  const shapes = [ell('bark', [-0.3, 0, 0], [1.7, 0.9, 1.5]), path('bark', line, 1.1, 0.5), ...[0, 1, 2].map((k) => path('bark', line.map(([x, y, z], i) => { const a = i * 1.5 + k * 2.1 + seed; const r = 0.86 - i * 0.12; return [x + Math.cos(a) * r, y + (i > 2 ? Math.sin(a) * r : 0), z + Math.sin(a) * r]; }), 0.36, 0.16)), ...[0, 1, 2, 3].map((k) => path('silk', [[1.4 + k, 8 + k * 0.2, 0], [1 + k * 1.1, 6.4 - h1(k, seed) * 1.4, 0.1], [1.2 + k * 1.1, 5 - h1(k, seed) * 1.6, 0]], 0.11, 0.075, { hard: true })), ell('wrap', [-0.6, 3.6, -0.9], [0.42, 0.9, 0.4])];
  return make({ K: 6.5, box: [-2.3, 6, 0, 10, -1.9, 1.9], shapes, blend: 0.4, wrap: (q) => wound(q), bark: (q) => (grain(q, 0.8, seed) > 0.16 || q.y < 1.8 + grain(q, 1.4, seed) * 2 ? wound(q, -0.02) : grain(q, 2, seed) > 0.3 ? tone(q, RAMP.moss) : COATS.bark(q)) });
}
/** What hangs in the middle of the head of a gate: a spider in jade and gold, the weavers' own, older than the brood. Looks to -z. */
export const buildSpiderSign = () => make({ K: 11, box: [-1.7, 1.7, -1.5, 1.6, -0.5, 0.4], blend: 0.1, shapes: [ell('jade', [0, -0.3, 0], [0.5, 0.62, 0.3]), ell('jade', [0, 0.46, 0], [0.34, 0.34, 0.26]), ell('gem', [0, -0.3, -0.26], [0.2, 0.28, 0.14], { hard: true }), ...both((k) => [[0.9, 1.2, 1.4], [0.6, 1.4, 0.5], [0.1, 1.4, -0.5], [-0.2, 1.1, -1.3]].map(([y0, x1, y1]) => path('gold', [[k * 0.24, 0.3 + y0 * 0.2, 0], [k * x1 * 0.75, (y0 + y1) * 0.5 + 0.3, -0.05], [k * x1, y1, 0]], 0.1, 0.06, { hard: true })))], gem: () => glow(0xd8a8ff) });
/** Half of the curtain across a way: `span` the whole of it, gathered at the edge it is drawn to. Hangs over x 0 to span / 2. */
export function buildCurtain(seed, span, tall = 6.4) {
  const half = span / 2 + 0.1;
  const shapes = [{ tag: 'web', hard: true, d: (x, y, z) => Math.max(-x, x - half, -y, y - tall, Math.abs(z - Math.sin(x * 2.6 + y * 0.5) * 0.14) - 0.075) }, ...Array.from({ length: 6 }, (_, k) => path('silk', [[(k + 0.5) * (half / 6), tall, 0.1], [(k + 0.3) * (half / 6), tall * 0.5, 0.2], [(k + 0.6) * (half / 6), 0, 0.14]], 0.085, 0.075, { hard: true }))];
  if (seed % 2) shapes.push(ell('wrap', [half * 0.6, tall * 0.44, 0.16], [0.3, 0.6, 0.24]));
  return make({ K: 9, box: [-0.05, half + 0.05, 0, tall + 0.05, -0.35, 0.5], shapes, wrap: (q) => wound(q), web: (q) => { const lace = Math.abs(mod(q.x + Math.sin(q.y) * 0.1, 0.5) - 0.25) < 0.06 || Math.abs(mod(q.y + (q.x * 0.7) ** 2 * 0.1, 0.5) - 0.25) < 0.06; return lace ? SILKLIT : grain(q, 1.4, seed) > 0.02 ? glow(toneAt([0x4a4070, 0x6c60a0, 0x9488c8], 0.5 + grain(q, 2, seed))) : 0; } });
}

/* ------------------------------------------------------------ the Loom ------------------------------------------------------------ */

/**
 * The Loom: a frame of two living roots three men high, the warp strung to the dark, and on it the cloth she has been
 * at since the priests stopped singing: everything that ever happened, down to a hall, a loom, and whoever is looking.
 * Looks along +z.
 */
export function buildLoom() {
  const [HW, TOP] = [6.6, 12.4];
  const shapes = [
    ...both((k) => [path('bark', [[k * HW, -0.3, 0], [k * (HW + 0.5), 4, 0.2], [k * (HW - 0.1), 8.4, 0], [k * (HW + 0.4), 13.4, -0.2]], 0.95, 0.6), ...[0, 1, 2].map((i) => path('bark', [[k * (HW + Math.cos(i * 2.1) * 0.8), 0, Math.sin(i * 2.1) * 0.8], [k * (HW + 0.5 + Math.cos(i * 2.1 + 2) * 0.7), 5, Math.sin(i * 2.1 + 2) * 0.7], [k * (HW + Math.cos(i * 2.1 + 4) * 0.6), 11, Math.sin(i * 2.1 + 4) * 0.5]], 0.34, 0.22)), ell('bark', [k * HW, 0, 0], [1.6, 0.9, 1.5]), hoop('gold', [k * (HW + 0.4), 3.4, 0.1], 1.02, 0.12), hoop('gold', [k * HW, 8.4, 0], 0.86, 0.12), path('silk', [[k * (HW - 0.2), 9, 0.6], [k * (HW + 1.2), 4, 1.4], [k * (HW + 2.4), 0, 2.2]], 0.12, 0.09, { hard: true })]),
    rod('beam', [-HW - 0.6, TOP, 0], [HW + 0.6, TOP, 0], 0.46), rod('beam', [-HW, 1.5, 0.1], [HW, 1.5, 0.1], 0.5), rod('gold', [-HW, 7.7, 0.5], [HW, 7.7, 0.5], 0.13), ...both((k) => [ell('gold', [k * (HW + 0.8), TOP, 0], [0.24, 0.6, 0.6], { hard: true }), ell('gold', [k * (HW + 0.7), 1.5, 0.1], [0.2, 0.62, 0.62], { hard: true })]),
    { tag: 'tapestry', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - HW + 0.9, 1.5 - y, y - TOP, Math.abs(z - 0.05 - Math.sin(x * 0.9) * 0.06) - 0.1) }, ell('silk', [3.4, 7.7, 0.8], [0.9, 0.2, 0.22], { hard: true }), path('thread', [[3.4, 7.7, 0.9], [1.6, 8.2, 1], [-2.4, 7.4, 0.4]], 0.06, 0.06, { hard: true }), ...[-5, -3.2, 3, 5.2].map((x, k) => ell('ball', [x, 0.4 + (k % 2) * 0.1, 1.7 + (k % 3) * 0.4], 0.44 + (k % 2) * 0.12, { hard: true })),
  ];
  const HUES = [glow(0x6a34a8), glow(0xc89030), glow(0x2c8a70), glow(0xa83048), glow(0x3c5cb0)];
  return make({
    K: 6, box: [-9.4, 9.4, 0, 14, -1.8, 2.8], shapes, blend: 0.4, thread: () => glow(0xffe08a), bark: (q) => (grain(q, 0.7, 5) > 0.2 || q.y < 1.4 ? wound(q) : COATS.bark(q)),
    ball: (q) => [RAMP.purple, RAMP.gold, RAMP.jade, RAMP.velvet][Math.floor(mod(q.x, 4))][mod(q.y * 7 + q.z * 5, 1) < 0.4 ? 2 : 4],
    tapestry: (q) => {
      const { x, y } = q;
      // Over the reed it is bare warp yet, and the light comes through.
      if (y > 7.7) return Math.abs(mod(x, 0.5) - 0.25) < 0.1 ? glow(0xcbbcf4) : 0;
      const row = Math.floor((y - 1.6) / 1.22);
      const v = mod(y - 1.6, 1.22) / 1.22;
      if (v > 0.8) return [glow(0x3c1c5a), glow(0xf0c860), glow(0xd8d0ec), glow(0x7a3a9a)][weave(x, (v - 0.8) * 5)];
      const cell = Math.floor((x + 6) / 1.5);
      const u = mod(x + 6, 1.5) / 1.5 - 0.5;
      const w = v / 0.8 - 0.5;
      const kind = Math.floor(h1(cell, row, 9) * 5);
      const ink = kind === 0 ? Math.hypot(u, w - 0.16) < 0.13 || (w < 0.06 && Math.abs(u) < 0.14 - w * 0.16) : kind === 1 ? Math.abs(u) < 0.06 || (w > 0 && Math.hypot(u, w - 0.2) < 0.26) : kind === 2 ? w < 0.1 - Math.abs(u) * 0.2 && (Math.abs(u) > 0.12 || w > -0.1) : kind === 3 ? Math.hypot(u, w) < 0.14 || (Math.abs(Math.sin(Math.atan2(w, u) * 4)) < 0.3 && Math.hypot(u, w) < 0.36) : Math.abs(Math.hypot(u, w) - 0.26) < 0.07;
      const ground = HUES[(cell * 2 + row * 3) % 5];
      return ink ? glow(0xffe8b0) : grain(q, 4, 5) > 0.2 ? glow(((ground & 0xfefefe) >> 1) & 0xffffff) : ground;
    },
  });
}

/* ------------------------------------------------------------ the Silent Well, above ground ------------------------------------------------------------ */

/** The well-head: a ring of carved stone wide enough to lower an ox, silk come up over the lip of it. */
export const buildWellHead = () => make({ K: 9, box: [-3, 3, 0, 1.7, -3, 3], shapes: [less(turned('ring', [0, 0, 0], [[0, 2.5], [0.9, 2.4], [1.2, 2.6]]), post('x', [0, -1, 0], 4, 1.8)), turned('deep', [0, 0, 0], [[0, 1.82], [0.24, 1.82]]), ...around(7, (c, s, k) => path('silk', [[c * 1.6, 0.4, s * 1.6], [c * 2.2, 1.3, s * 2.2], [c * 2.8, 0, s * 2.8]], 0.1, 0.075, { hard: true }), 0.4)], deep: (q) => (webAt(q.x, q.z, 1.8, 12, 0.06, 3) ? SILKLIT : 0x06050a), ring: (q) => (Math.abs(q.ny) < 0.5 && q.y > 0.3 && q.y < 0.9 ? [RAMP.stone[1], RAMP.jade[4], RAMP.stone[4], RAMP.stone[0]][weave(Math.atan2(q.x, q.z) * 2.4, (q.y - 0.3) / 0.6)] : grain(q, 1.4, 6) > 0.16 ? tone(q, RAMP.moss) : tone(q, RAMP.stone, 0.08)) });
/** A prayer post of the weavers: a strip of cloth for everyone who went down and did not come up. */
export function buildPrayerPost(seed) {
  const shapes = [post('beam', [0, 0, 0], 3.2, 0.12, 0.09), cut('beam', [0, 2.9, 0], [0.8, 0.06, 0.06])];
  for (let k = 0; k < 6; k++) { const x = -0.7 + k * 0.28; const l = 0.8 + h1(k, seed) * 0.9; shapes.push(Object.assign({ tag: 'strip', hard: true, d: (a, b, c) => Math.max(Math.abs(a - x) - 0.1, b - 2.9, 2.9 - l - b, Math.abs(c - 0.05 - Math.sin(b * 3 + k) * 0.08) - 0.05) }, { k })); }
  return make({ K: 13, box: [-0.95, 0.95, 0, 3.3, -0.25, 0.3], shapes, strip: (q) => [RAMP.velvet, RAMP.gold, RAMP.jade, RAMP.purple, RAMP.linen][(q.shape.k + seed) % 5][mod(q.y, 0.4) < 0.08 ? 1 : 4] });
}
/** What the brood hangs over a dead thing to keep it: one long skein, from y 0 down. */
export const buildSilkFall = (seed) => make({ K: 9, box: [-1.4, 1.4, -5, 0.1, 0, 0.7], shapes: Array.from({ length: 7 }, (_, k) => { const x = -1.1 + k * 0.36; const l = 2 + h1(k, seed) * 2.8; return path('silk', [[x, 0, 0.15], [x + (h1(k, seed, 1) - 0.5) * 0.4, -l * 0.5, 0.4], [x + (h1(k, seed, 2) - 0.5) * 0.5, -l, 0.3]], 0.13, 0.07, { hard: true }); }), silk: (q) => wound(q) });
export { AMBERLIT, FLAME, SILKLIT };
