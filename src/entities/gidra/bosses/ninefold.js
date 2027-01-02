import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop as band, loft, path, slab, web } from '../../giantForm.js';
import { boom, edge, gather, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { blade } from '../carve.js';
import { curl, curled, hollow, laced, placeOf, prop, spot } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BRONZE, CLAY, GOLD, INK_R, JADE_L, JADE_R, LACQUER, SILK, clamp01, cloth, glowing, lit, metal, over, plain, toneAt, veins, vnoise, worn } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * General Ninefold. Eight thousand were fired for the tomb, and the ninth thousand was all him: whatever clay was left over, and whoever's arms. He has never lost
 * a battle, or fought one. He has a glaive in the hands he was given first, a sword and the order of the day in the others, and the whole of his army on his back.
 */
const KIT = GRAND_KITS.ninefold.kit;
const { abs, atan2, cos, max, min, PI, sin } = Math;
const [L, FLOOR, JADE] = [GIDRA_LOOKS.lacquer, GIDRA_LOOKS.tile, GIDRA_LOOKS.jade];
const STEEL = [0x101418, 0x20282c, 0x38444a, 0x586a70, 0x869aa0, 0xc4d4d6];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const sides = (f) => [1, -1].flatMap(f);
const HAND = [13.2, 19, 3];
const LOW = [12, 13.6, 4.4];
const joints = {
  hips: [null, [0, 20, 0]],
  chest: ['hips', [0, 24, 0]],
  head: ['chest', [0, 40, 0.4]],
  'arm*': ['chest', [7.8, 36.4, -0.8]], 'fore*': ['arm*', [12.4, 27.8, -0.6]], 'hand*': ['fore*', HAND],
  'brm*': ['chest', [7.4, 29.4, 0.6]], 'bfore*': ['brm*', [11.4, 21.8, 0.8]], 'bhand*': ['bfore*', LOW],
  glaive: ['handR', [-HAND[0], HAND[1], HAND[2]]], sword: ['bhandR', [-LOW[0], LOW[1], LOW[2]]], flag: ['bhandL', LOW],
  'thigh*': ['hips', [4.4, 19, 0]], 'shin*': ['thigh*', [5.2, 10.8, 1]], 'foot*': ['shin*', [5.6, 2.4, 0]],
  tabF: ['hips', [0, 19, 5.4]], tabB: ['hips', [0, 19, -5]], 'tab*': ['hips', [6, 19, 0]],
  'pole1*': ['chest', [1.6, 30, -6.6]], 'pole2*': ['chest', [3.4, 30, -6.4]],
  plume1: ['head', [0, 53, -1]], plume2: ['plume1', [0, 55, -7]], 'quill1*': ['head', [3, 51, -1]], 'quill2*': ['quill1*', [7.4, 61.4, -5]], 'quill3*': ['quill2*', [12, 62, -14]],
  beard: ['head', [0, 42, 4.6]],
};
/** A skirt of plates, open where the next one of it begins: `a` is the middle of it, `half` how far round it goes. */
const panel = (a, half, y0, y1) => hollow('lamel', 'y', [[y0, 0, 0, 10.4, 8.8, 8.8], [y0 + 5, 0, 0, 9.4, 7.8, 7.8], [y1, 0, 0, 7.4, 5.8, 5.8], [y1 + 2, 0, 0, 6.6, 5.2, 5.2]], 1, (x, y, z) => max((abs(((atan2(x, z) - a + PI * 3) % TAU) - PI) - half) * 7, y0 + 0.7 - y, y - y1));
const arms = (s, e, h, r, up) => ({
  arm: [path('clay', [s, e], r * 1.15, r * 0.95), ...(up ? [] : [path('cuff', [[s[0] + 0.3, s[1] - 0.6, s[2]], [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, (s[2] + e[2]) / 2]], r * 1.5, r * 1.36)])],
  fore: [path('clay', [e, h], r * 0.95, r * 0.8), loft('lamel', 'y', [[h[1] + 1.4, h[0] - 0.2, h[2] - 0.5, 1.9, 1.9, 1.9], [h[1] + 3, h[0] - 0.3, h[2] - 1, 2.1, 2.1, 2.1], [(h[1] + e[1]) / 2 + 1.4, (h[0] + e[0]) / 2, (h[2] + e[2]) / 2, 2.2, 2.2, 2.2], [(h[1] + e[1]) / 2 + 2.4, (h[0] + e[0]) / 2, (h[2] + e[2]) / 2 - 0.2, 1.6, 1.6, 1.6]]), band('gold', [h[0] - 0.1, h[1] + 1.7, h[2] - 0.5], 2.1, 0.4, 'y')],
  hand: [slab('clay', [h[0] + 0.2, h[1] - 0.6, h[2]], [1.2, 1.5, 1.8], 0.8), ...[-1.2, -0.4, 0.4, 1.2].map((d) => path('clay', [[h[0] + 0.9, h[1] - 1.3, h[2] + d], [h[0] + 0.5, h[1] - 2.3, h[2] + d], [h[0] - 0.7, h[1] - 1.9, h[2] + d]], 0.56, 0.5)), path('clay', [[h[0] - 0.7, h[1] - 0.2, h[2] + 1.6], [h[0] - 1, h[1] - 1.3, h[2] + 1]], 0.6, 0.5)],
});
const [A, B] = [arms([7.8, 36.4, -0.8], [12.4, 27.8, -0.6], HAND, 2.2, true), arms([7.4, 29.4, 0.6], [11.4, 21.8, 0.8], LOW, 1.9, false)];
/** One of his army: a pole, and three corners of red on it. */
const pennant = (x, lean, len) => {
  const [px, py] = [(t) => x + sin(lean) * len * t, (t) => 30 + cos(lean) * len * t];
  const pz = (t) => -6.6 - 3.6 * t;
  const tip = [px(0.72) + cos(lean) * 11.4, py(0.72) - sin(lean) * 11 - 1.6, pz(0.72) - 2.4];
  return [path('pole', [[px(-0.1), py(-0.1), pz(-0.1)], [px(1), py(1), pz(1)]], 0.56, 0.44, { hard: true }), blade('steel', [px(0.98), py(0.98), pz(0.98)], [px(1.16), py(1.16), pz(1.16)], 0.9, 0.44, [0, 0, 1], { at: 0.3 }), ell('tassel', [px(0.99), py(0.99), pz(0.99)], [0.9, 0.7, 0.9], { hard: true }), web('pennon', [px(0.97), py(0.97), pz(0.97)], tip, [px(0.44), py(0.44), pz(0.44)], [tip[0] - 1, tip[1] - 1.4, tip[2]], 0.46, { dip: 0 })];
};
const [gx, gy, gz] = [-HAND[0], HAND[1] - 1.4, HAND[2]];
const [sx, sy, sz] = [-LOW[0], LOW[1] - 1.4, LOW[2]];
const [fx, fy, fz] = [LOW[0], LOW[1] - 1.4, LOW[2]];
const pieces = {
  hips: [loft('clay', 'y', [[15, 0, 0, 4, 4, 4], [17, 0, 0, 6.4, 5, 5], [22, 0, 0, 6.6, 5, 5], [25, 0, 0, 5.4, 4, 4]]), band('belt', [0, 19.8, 0.2], 6.9, 1.1, 'y', { h: 1.7, sq: 0.8 }), slab('gold', [0, 19.8, 6.4], [2.1, 1.7, 0.7], 0.4), ell('gem', [0, 19.8, 7.1], [1, 0.9, 0.5], { hard: true }), ...sides((s) => slab('gold', [3.9 * s, 19.8, 5.7], [0.9, 1.1, 0.6], 0.3, { rot: [0, 0.5 * s, 0] }))],
  chest: [
    loft('lamel', 'y', [[21.6, 0, 0, 5.6, 4.6, 4.4], [24, 0, 0.2, 6.6, 5.4, 5], [29, 0, 0.3, 7.6, 6.4, 5.8], [34, 0, 0, 8, 6, 6], [37, 0, -0.4, 6.4, 4.4, 5], [39, 0, -0.4, 3.6, 3.2, 3.4]]),
    ...sides((s) => [ell('mirror', [3.1 * s, 31.6, 5.8], [2.4, 2.4, 0.9], { hard: true }), band('gold', [3.1 * s, 31.6, 6.1], 2.5, 0.42, 'z'), path('strap', [[3.4 * s, 38, 2.6], [3.3 * s, 34.4, 5.8]], 0.8, 0.7, { hard: true }), path('strap', [[3, 29.4, 6], [0.5, 25, 5.4]].map(([x, y, z]) => [x * s, y, z]), 0.55, 0.5, { hard: true })]),
    path('scarf', [[-3.9, 38.6, 0], [-2.6, 37.9, 3], [0, 37.2, 4.2], [2.6, 37.9, 3], [3.9, 38.6, 0]], 1.5, 1.5), path('scarf', [[3.9, 38.6, 0], [0, 39, -3.8], [-3.9, 38.6, 0]], 1.5, 1.5), ell('scarf', [0.6, 36.4, 5.2], [1.4, 1.2, 1]), path('clay', [[0, 37, 0], [0, 41, 0.4]], 2.5, 2.2),
    band('belt', [0, 24.6, 0.2], 6.5, 0.8, 'y', { sq: 0.82 }), slab('wood', [0, 31, -6.6], [5, 2.2, 0.8], 0.4),
  ],
  head: { K: 2.2, shapes: [
    loft('face', 'y', [[38.6, 0, 1.6, 1.8, 2.4, 1.6], [40, 0, 1.2, 2.9, 3.4, 2.8], [43, 0, 0.8, 3.6, 3.7, 3.6], [47, 0, 0.6, 3.8, 3.5, 3.8], [50, 0, 0.4, 3, 2.8, 3.2]]), ell('face', [0, 43.2, 4.7], [0.8, 1.5, 1]), ...sides((s) => [ell('face', [2.2 * s, 42.8, 3.2], [1.3, 1, 1.1]), ell('eye', [1.5 * s, 44.9, 4.1], [0.85, 0.44, 0.5], { hard: true, rot: [0, 0.2 * s, -0.16 * s] }), path('ink', [[0.5 * s, 45.5, 4.5], [1.8 * s, 46.2, 4.2], [3.1 * s, 47, 3]], 0.52, 0.34, { hard: true }), path('ink', [[0.4 * s, 41.7, 4.7], [1.8 * s, 41.4, 4.5], [3 * s, 39.4, 4.1], [3.3 * s, 37.4, 4.1]], 0.46, 0.24, { hard: true }), ell('face', [3.9 * s, 43.6, 0.4], [0.6, 1.3, 0.9])]), slab('dark', [0, 40.9, 4.2], [1.2, 0.24, 0.5], 0.1),
    // The helmet: nine ridges, and a brim that has seen nothing.
    loft('helm', 'y', [[46.2, 0, 0.2, 4.7, 4.7, 4.9], [48, 0, 0, 4.8, 4.7, 5], [50.6, 0, -0.2, 3.8, 3.7, 4.1], [52.6, 0, -0.4, 1.9, 1.9, 2], [53.4, 0, -0.4, 0.7, 0.7, 0.7]]), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; return path('gold', [[sin(a) * 4.9, 47.4, cos(a) * 4.9], [sin(a) * 3.9, 50.8, cos(a) * 3.9 - 0.2], [sin(a) * 1.4, 53.2, cos(a) * 1.4 - 0.4]], 0.42, 0.3, { hard: true }); }),
    band('gold', [0, 46.8, 0.1], 5, 0.6, 'y', { h: 0.9 }), blade('gold', [0, 46.6, 5], [0, 51.4, 5], 1.7, 0.6, [0, 0, 1], { at: 0.4 }), ell('gem', [0, 48.4, 5.5], [0.8, 1, 0.5], { hard: true }), ell('gold', [0, 53.8, -0.4], [1.1, 1.3, 1.1], { hard: true }),
    hollow('lamel', 'y', [[39.4, 0, -0.6, 7, 6, 6.8], [42, 0, -0.4, 6, 5.4, 5.8], [46, 0, 0, 4.9, 4.6, 5]], 0.7, (x, y, z) => max(z - 1 - (46 - y) * 0.1, 39.9 - y, y - 46.6)), ...sides((s) => curl('boss', [5.1 * s, 47.6, 0.6], 1.7, [s, 0, 0.2], { turns: 1.4, hand: s })),
  ] },
  beard: [path('ink', [[0, 40.2, 4.6], [0, 36.4, 5.6], [0.3, 32.4, 5.8]], 1.3, 0.3, { hard: true }), ...sides((s) => path('ink', [[1 * s, 40, 4.2], [1.3 * s, 36.6, 5]], 0.7, 0.26, { hard: true }))],
  armL: { shapes: [...A.arm, ...[0, 1, 2].map((i) => ell('guard', [9.4 + i * 1.1, 36.6 - i * 2.2, -0.8], [4.2 - i * 0.3, 2.4, 4.6 - i * 0.3], { rot: [0, 0, -0.5], hard: true })), curl('boss', [10.2, 38.6, 0.8], 2.2, [0.5, 0.5, 0.8], { turns: 1.5 })] },
  'fore*': A.fore, 'hand*': { K: 2.2, shapes: A.hand }, 'brm*': B.arm, 'bfore*': B.fore, 'bhand*': { K: 2.2, shapes: B.hand },
  glaive: { bounds: [gx - 6, gx + 6, gy - 9, gy + 8, gz - 23, gz + 38], shapes: [
    path('wood', [[gx, gy, gz - 20], [gx, gy, gz + 20]], 0.78, 0.78, { hard: true }), ...[-19, -6, 6, 18].map((d) => band('gold', [gx, gy, gz + d], 0.9, 0.42, 'z')), blade('steel', [gx, gy, gz - 19.6], [gx, gy, gz - 23], 1, 0.8, [0, 1, 0]), ell('gold', [gx, gy + 0.2, gz + 20.4], [1.6, 1.9, 2], { hard: true }), ell('tassel', [gx, gy - 2.4, gz + 18.8], [1, 2, 1], { hard: true }),
    // Broad, and hooked at the back: a thing for taking the legs off horses.
    { tag: 'steel', hard: true, along: () => 1, d: (x, y, z) => { const k = clamp01((z - gz - 21) / 16); const c = gy + 5 * k * k - 0.4; const w = 1.4 + 2.9 * sin(min(1, k * 1.25) * PI) ** 0.7 * (1 - k * 0.3); return max((abs(y - c) - w) * 0.8, abs(x - gx) - 0.75 * max(0.2, 1 - max(0, c - y + w * 0.3) / (w * 1.4)), gz + 21 - z, z - gz - 37); } },
    blade('steel', [gx, gy + 2, gz + 25], [gx, gy + 7.4, gz + 23], 1.1, 0.5, [1, 0, 0]),
  ] },
  sword: { bounds: [sx - 4, sx + 4, sy - 4, sy + 4, sz - 7, sz + 27], shapes: [path('grip', [[sx, sy, sz - 3], [sx, sy, sz + 2.4]], 0.72, 0.72, { hard: true }), ell('gold', [sx, sy, sz - 3.8], [1, 1, 0.9], { hard: true }), slab('gold', [sx, sy, sz + 3], [0.8, 2.6, 0.7], 0.3), blade('steel', [sx, sy, sz + 3], [sx, sy, sz + 25], 1.5, 0.6, [1, 0, 0], { at: 0.72, root: 0.86 }), path('tassel', [[sx, sy, sz - 4.4], [sx, sy - 2.6, sz - 5.4]], 0.6, 0.4, { hard: true })] },
  flag: { bounds: [fx - 3, fx + 3, fy - 13, fy + 4, fz - 7, fz + 23], shapes: [path('pole', [[fx, fy, fz - 6], [fx, fy, fz + 20]], 0.6, 0.5, { hard: true }), blade('gold', [fx, fy, fz + 19.6], [fx, fy, fz + 23], 1, 0.5, [1, 0, 0]), ell('gold', [fx, fy, fz - 6.2], 0.9, { hard: true }), web('order', [fx, fy, fz + 19], [fx, fy - 11.6, fz + 12.4], [fx, fy, fz + 5], [fx, fy - 10.6, fz + 11], 0.5, { dip: 0 })] },
  'thigh*': [path('cuff', [[4.4, 19, 0], [5.2, 10.8, 1]], 3.5, 2.9), loft('lamel', 'y', [[10.8, 5.2, 1, 3, 3.2, 2.4], [14, 5, 0.9, 3.9, 4, 3.4], [18, 4.6, 0.3, 4.1, 4, 3.8], [20, 4.4, 0, 3, 3, 3]])],
  'shin*': [path('clay', [[5.2, 10.8, 1], [5.6, 2.8, 0]], 2.4, 1.8), loft('guard', 'y', [[3.6, 5.6, 0.2, 2, 2.3, 1.6], [7, 5.4, 0.6, 2.6, 2.9, 2], [10, 5.3, 1, 2.7, 3, 2], [12, 5.2, 1.3, 1.6, 2.4, 1]]), ell('boss2', [5.2, 11, 3.5], [1.5, 1.6, 0.9], { hard: true })],
  'foot*': [loft('boot', 'z', [[-2.8, 5.6, 1.9, 1.5, 1.5, 1.6], [-0.6, 5.6, 2.2, 2.3, 2, 1.9], [3, 5.8, 1.7, 2.4, 1.4, 1.5], [5.4, 5.9, 1.7, 2.1, 1.4, 1.5], [6.2, 5.9, 2, 1.7, 1, 1]]), slab('dark', [5.8, 0.4, 1.6], [2.4, 0.4, 4.6], 0.3)],
  tabF: [hollow('cape', 'y', [[7.6, 0, 0, 9, 9.4, 8], [14, 0, 0, 7.6, 7.6, 6.6], [20, 0, 0, 6.4, 5.8, 5]], 0.7, (x, y, z) => max(-z, abs(x) - 2.6 - (20 - y) * 0.1, 7.8 + 0.3 * abs(x) - y, y - 19.6))],
  tabB: [panel(PI, 0.72, 8, 19)], 'tab*': [panel(PI / 2, 0.76, 8.6, 19)],
  'pole1*': pennant(1.6, 0.26, 26), 'pole2*': pennant(3.4, 0.86, 24),
  plume1: [path('tassel', [[0, 54.4, -0.4], [0, 57.6, -2.6], [0, 56.6, -6]], 1, 1.5, { hard: true }), ell('gold', [0, 54.6, -0.4], 0.9, { hard: true })], plume2: [path('tassel', [[0, 56.8, -5.6], [0, 53, -8.6], [0, 47, -9]], 1.5, 0.4, { hard: true })],
  'quill1*': [path('quill', [[3, 50.6, -1], [4.6, 56.4, -1.8], [7.4, 61.4, -5]], 0.62, 0.66, { hard: true })], 'quill2*': [path('quill', [[7.4, 61.4, -5], [10, 63.2, -9.4], [12, 62, -14]], 0.66, 0.6, { hard: true })], 'quill3*': [path('quill', [[12, 62, -14], [13, 58.6, -18], [13.2, 53, -19.6]], 0.6, 0.24, { hard: true })],
};
pieces.armR = { at: [-7.8, 36.4, -0.8], shapes: pieces.armL.shapes.map((s) => ({ ...s, d: (x, y, z) => s.d(-x, y, z), ...(s.coil && { coil: (x, y, z) => s.coil(-x, y, z) }) })) };
pieces.armL.at = [7.8, 36.4, -0.8];

const clay = worn(CLAY, 0.02, 0.18, 1.6);
/** There is something green behind the clay, and it has found the cracks. */
const fired = veins(JADE_L, over((q) => vnoise(q.x / 3, q.y / 4, q.z / 3, 5) > 0.66, plain([0x3a2a20, 0x6a5a48, 0x94826a, 0xb6a68c, 0xcebfa6], 0), clay), { size: 4.4, wide: 0.05, seed: 77 });
const PLATE = [0x0e0808, 0x1e1010, 0x341616, 0x521c18, 0x74281e, 0x9a4430];
const ringed = (q) => toneAt(floor2(q) ? [0x2a1a0a, 0x5a3a16, 0x8a6228, 0xb48c44, 0xd8b670] : INK_R, lit(q, 0.1));
function floor2(q) { return Math.sin((q.y + q.z * 0.8 + q.x * 0.5) * 2.6) > -0.2; }
const pennon = (q) => { const { s, t } = q.shape.at(q.x, q.y, q.z); if (s < 0.1 || s > 0.9 || t > 0.86) return toneAt(GOLD, lit(q, 0.02)); return Math.hypot((s - 0.48) * 1.5, t - 0.3) < 0.17 ? toneAt(SILK, lit(q, 0)) : cloth(LACQUER, 0.06)(q); };
const paint = {
  clay: fired, face: clay, lamel: laced(PLATE, [0x5a3a10, 0x8a6020, 0xb8883a], { tall: 2, wide: 1.7, more: 0.06 }), guard: metal(PLATE, 0.1), gold: metal(GOLD, 0.02), boss: curled(GOLD, { inlay: BRONZE, more: -0.04 }), boss2: metal(GOLD, 0), mirror: metal(STEEL, 0.1), strap: plain(LACQUER, 0.06), scarf: cloth(JADE_R, 0.1), belt: plain(INK_R, 0.12), cuff: cloth(JADE_R, -0.02), cape: over((q) => abs(q.x) > 2.1 + (20 - q.y) * 0.1 || q.y < 9.6, plain(GOLD, -0.04), cloth(JADE_R, 0.06)),
  eye: glowing(JADE_L, 0.2), gem: glowing(JADE_L, -0.1), ink: plain(INK_R, 0.02), dark: plain(INK_R, -0.1), helm: metal(PLATE, 0.12), wood: plain(LACQUER, -0.02), pole: plain(INK_R, 0.16), steel: metal(STEEL, 0.1), grip: plain(JADE_R, 0), tassel: plain(LACQUER, 0.16, { mottle: 0.3, size: 0.7 }), boot: plain(INK_R, 0.1), pennon, order: (q) => { const { s, t } = q.shape.at(q.x, q.y, q.z); return s < 0.1 || s > 0.9 ? toneAt(LACQUER, lit(q, 0.1)) : Math.hypot((s - 0.5) * 1.4, t - 0.34) < 0.2 ? 0x8a1c14 : toneAt(GOLD, lit(q, 0.12)); }, quill: ringed,
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const UPRIGHT = { 'glaive@': [0, 1, 0.06, 0] };
const SPREAD = { foot0: [0.12, 0, 0.14, 0], foot1: [-0.12, 0, -0.14, 0] };
/** One foot before the other, `d` model metres. */
const stride = (d, w = 0.08) => ({ foot0: [w, 0, d, 0], foot1: [-w, 0, -d, 0.16] });
const moves = {
  // All the way round from behind his own shoulder, and it takes the other three hands just to keep the rest of him from going too.
  glaivecrescent: {
    wind: 0.9,
    rows: [
      [-0.9, null], [-0.46, { ...stride(-0.2), up: -0.1, chest: [0, -0.7, 0], turn: -0.3, head: [0, 0.8, 0], 'handR>': [-13, 33, -5], 'glaive@': [-0.7, 0.3, -0.5, 1.5], 'bhandL>': [5, 27, 14], 'flag@': [0, 1, 0.3], 'bhandR>': [-10, 17, 8] }, 'io'], [-0.16, { ...stride(-0.24), up: -0.2, chest: [0.04, -0.9, 0], turn: -0.4, head: [0, 1, 0], 'handR>': [-12, 34, -7], 'glaive@': [-0.5, 0.34, -0.8, 1.5], 'bhandL>': [3, 28, 14], 'flag@': [-0.2, 1, 0.3], 'bhandR>': [-10, 17, 8] }, 'out'],
      [0.02, { ...stride(0.34), up: -0.2, fwd: 0.24, chest: [0.12, 0.3, 0], turn: 0.2, head: [0, -0.3, 0], 'handR>': [-8, 26, 14], 'glaive@': [0.24, -0.26, 1, 1.5], 'bhandL>': [18, 22, 0], 'flag@': [1, 0.5, 0], 'bhandR>': [-15, 20, -4], 'sword@': [-0.5, 0.1, -1] }, 'in'],
      [0.14, { ...stride(0.36), up: -0.22, fwd: 0.26, chest: [0.1, 0.8, 0], turn: 0.4, head: [0, -0.7, 0], 'handR>': [-2, 26, 14], 'glaive@': [1, 0, 0.2, 1.5], 'bhandL>': [18, 24, -4], 'flag@': [1, 0.6, -0.3], 'bhandR>': [-15, 20, -3], 'sword@': [-0.6, 0.1, -1] }, 'out'], [0.4, { ...stride(0.3), up: -0.12, chest: [0.04, 0.5, 0], turn: 0.2, 'handR>': [-6, 27, 13], 'glaive@': [0.9, 0.2, 0.4, 1] }, 'io'], [0.95, null, 'io'],
    ],
  },
  // To the four corners at once. It is the one thing he has been able to practise.
  fourarms: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.5, { let: 1, ...SPREAD, up: -0.14, chest: [0.24, 0, 0], head: [0.2, 0, 0], 'handR>': [-7, 32, 10], 'glaive@': [0.5, 0.9, 0.1], 'handL>': [5, 33, 11], 'bhandL>': [-5, 25, 12], 'flag@': [-0.9, 0.4, 0.1], 'bhandR>': [5, 21, 12], 'sword@': [1, 0.3, 0.1] }, 'io'], [-0.16, { let: 1, ...SPREAD, up: -0.28, chest: [0.34, 0, 0], head: [0.24, 0, 0], 'handR>': [-6, 32, 9], 'glaive@': [0.5, 0.9, -0.1], 'handL>': [3, 33, 11], 'bhandL>': [-6, 25, 12], 'flag@': [-1, 0.4, 0], 'bhandR>': [6, 21, 12], 'sword@': [1, 0.3, 0], shake: 0.012, glow: 0.5 }, 'out'],
      [0.02, { let: 1, ...SPREAD, up: -0.14, chest: [-0.1, 0, 0], head: [-0.16, 0, 0], jaw: [0.4, 0, 0], 'handR>': [-10, 29, 18], 'glaive@': [0.1, -0.12, 1], 'handL>': [14, 40, -12], 'bhandL>': [22, 27, 2], 'flag@': [1, 0.05, 0], 'bhandR>': [-22, 24, 2], 'sword@': [-1, -0.1, 0], glow: 1 }, 'snap'],
      [0.24, { let: 1, ...SPREAD, up: -0.16, chest: [-0.06, 0, 0], 'handR>': [-10, 29, 18], 'glaive@': [0.1, -0.1, 1], 'handL>': [14, 40, -12], 'bhandL>': [22, 26, 2], 'flag@': [1, 0, 0], 'bhandR>': [-22, 23, 2], 'sword@': [-1, -0.14, 0], glow: 0.6, shake: 0.01 }], [0.5, { let: 1, ...SPREAD, 'handR>': [-13, 28, 12], 'glaive@': [0.1, 0.6, 1], 'bhandL>': [16, 20, 7], 'bhandR>': [-16, 20, 7] }, 'io'], [1, null, 'io'],
    ],
  },
  // The order is given, and as there is only him, he carries it out.
  bannercharge: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.6, { ...stride(-0.2), up: 0, chest: [-0.14, 0, 0], head: [-0.1, 0, 0], 'handR>': [-12, 30, 5], ...UPRIGHT, 'bhandL>': [12, 37, 10], 'flag@': [0, 1, 0] }, 'io'], [-0.2, { ...stride(0.36), up: -0.3, fwd: -0.2, chest: [0.34, -0.2, 0], head: [-0.34, 0.2, 0], 'handR>': [-9, 24, 1], 'glaive@': [0.16, 0.02, 1], 'bhandL>': [15, 27, 11], 'flag@': [0, 0.3, 1], 'bhandR>': [-13, 16, -5], 'sword@': [-0.3, 0, -1] }, 'out'],
      [0.03, { free: 1, gone: 0.5, up: -0.2, fwd: 0.3, pitch: 0.24, chest: [0.24, 0, 0], head: [-0.34, 0, 0], 'handR>': [-8, 25, 10], 'glaive@': [0.1, -0.06, 1], 'bhandL>': [15, 27, 11], 'flag@': [0, 0.3, 1], 'bhandR>': [-14, 18, -6], 'sword@': [-0.3, 0, -1], foot0: [0, 0.1, 0.5, -0.2], foot1: [0, 0.2, -0.5, 0.9], 'pole1*': [-0.4, 0, 0], 'pole2*': [-0.4, 0, 0], glow: 0.6 }, 'in'],
      [0.13, { free: 1, gone: 0.8, up: -0.12, fwd: 0.3, pitch: 0.24, chest: [0.24, 0, 0], head: [-0.34, 0, 0], 'handR>': [-8, 25, 10], 'glaive@': [0.1, -0.06, 1], 'bhandL>': [15, 27, 11], 'flag@': [0, 0.3, 1], 'bhandR>': [-14, 18, -6], 'sword@': [-0.3, 0, -1], foot0: [0, 0.2, -0.5, 0.9], foot1: [0, 0.1, 0.5, -0.2], 'pole1*': [-0.4, 0, 0], 'pole2*': [-0.4, 0, 0], glow: 0.6 }, 'lin'],
      [0.24, { free: 1, gone: 1, up: -0.24, fwd: 0.34, pitch: 0.16, chest: [0.24, 0.3, 0], head: [-0.3, -0.3, 0], 'handR>': [-7, 26, 17], 'glaive@': [0.05, -0.1, 1], 'bhandL>': [16, 25, 0], 'bhandR>': [-14, 18, -6], 'sword@': [-0.3, 0, -1], foot0: [0, 0, 0.44, 0], foot1: [0, 0, -0.5, 0.5] }, 'out'], [0.5, { gone: 1, free: 1, ...stride(0.3), up: -0.16, chest: [0.14, 0.2, 0], 'handR>': [-8, 26, 14], 'glaive@': [0.1, 0.1, 1] }, 'io'], [1.05, null, 'io'],
    ],
  },
  // Up goes the flag. Somewhere there is always somebody waiting for it to come down.
  volleyorder: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.8, { let: 1, up: 0.03, chest: [-0.14, 0.2, 0], head: [-0.2, 0, 0], 'handL>': [6, 24, 9], 'bhandL>': [11, 41, 8], 'flag@': [0, 1, 0, 0], 'handR>': [-16, 30, 7], ...UPRIGHT, 'bhandR>': [-10, 18, 8] }, 'io'], [-0.5, { let: 1, up: 0.04, chest: [-0.16, 0.2, 0], head: [-0.3, 0, 0], 'bhandL>': [11, 42, 8], 'flag@': [0.3, 1, 0, 0.3], 'handL>': [6, 24, 9], ...UPRIGHT }, 'io'], [-0.34, { let: 1, up: 0.04, chest: [-0.2, 0.24, 0], head: [-0.34, 0, 0], 'bhandL>': [11, 42, 5], 'flag@': [-0.2, 1, -0.5], 'handL>': [6, 24, 9], ...UPRIGHT }, 'io'],
      [-0.16, { let: 1, ...stride(0.3), up: -0.14, chest: [0.24, -0.1, 0], head: [-0.06, 0, 0], 'bhandL>': [9, 26, 17], 'flag@': [0, -0.1, 1, 0], 'handL>': [14, 30, -6], 'handR>': [-16, 30, 7], ...UPRIGHT }, 'in'], [0.4, { let: 1, ...stride(0.3), up: -0.14, chest: [0.2, -0.1, 0], head: [-0.1, 0, 0], 'bhandL>': [9, 26, 17], 'flag@': [0, -0.14, 1, 0], 'handL>': [14, 30, -6], 'handR>': [-16, 30, 7], ...UPRIGHT }], [1.1, null, 'io'],
    ],
    stage(put, s, { m }) {
      const w = m.windAt || m;
      KIT.spots('volleyorder', w.x, w.z, w.yaw).forEach((q, n) => {
        for (let j = 0; j < 4; j++) {
          const t = (s + 0.34 - n * 0.014 - j * 0.03) / 0.3;
          if (t < 0 || s > 0.62) continue;
          const k = min(1, t);
          const [dx, dz] = [sin(n * 2.4 + j * 1.7) * (0.5 + 0.4 * j), cos(n * 2.4 + j * 1.7) * (0.5 + 0.4 * j)];
          put(`a${n}${j}`, ARROW, q.x + dx - sin(w.yaw) * 5 * (1 - k), m.y + 0.5 + (1 - k) * 12, q.z + dz - cos(w.yaw) * 5 * (1 - k), { ry: w.yaw + sin(n * 3 + j) * 0.2, rx: 1.16 + sin(n + j * 2) * 0.1, s: s > 0.48 ? max(0.01, 1 - (s - 0.48) * 7) : 1 });
        }
      });
    },
  },
  // One foot up to his belt, and the whole of his weight, and the butt of the glaive, and the drum is the floor.
  drumstep: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { let: 1, up: 0.03, side: -0.14, roll: 0.1, foot0: [0, 0.5, 0.24, -0.1], chest: [-0.1, 0, 0], 'handR>': [-15, 36, 8], ...UPRIGHT, 'handL>': [16, 36, 2], 'bhandL>': [15, 25, 8], 'bhandR>': [-15, 23, 6], 'sword@': [-0.6, 0.8, 0.3] }, 'io'], [-0.16, { let: 1, up: 0.06, side: -0.18, roll: 0.16, foot0: [0, 0.68, 0.3, -0.2], chest: [-0.2, 0, 0], head: [0.1, 0, 0], 'handR>': [-15, 40, 8], ...UPRIGHT, 'handL>': [17, 40, 0], 'bhandL>': [17, 28, 7], 'bhandR>': [-17, 27, 5], 'sword@': [-0.6, 0.8, 0.3] }, 'out'],
      [0, { let: 1, up: -0.24, side: 0.06, foot0: [0.16, 0, 0.16, 0], foot1: [-0.14, 0, -0.1, 0], chest: [0.24, 0, 0], head: [-0.2, 0, 0], 'handR>': [-15, 30.4, 9], ...UPRIGHT, 'handL>': [16, 24, 7], 'bhandL>': [15, 16, 8], 'bhandR>': [-14, 16, 8], 'sword@': [-0.4, -0.3, 1], shake: 0.02, glow: 0.7 }, 'in'], [0.12, { let: 1, up: -0.28, side: 0.06, foot0: [0.16, 0, 0.16, 0], foot1: [-0.14, 0, -0.1, 0], chest: [0.28, 0, 0], head: [-0.2, 0, 0], 'handR>': [-15, 30.4, 9], ...UPRIGHT, 'handL>': [16, 22, 7], shake: 0.012, glow: 0.6 }, 'out'], [0.5, { let: 1, ...SPREAD, up: -0.1, chest: [0.1, 0, 0], 'handR>': [-15, 26, 9], ...UPRIGHT }, 'io'], [1.05, null, 'io'],
    ],
  },
};
const habits = [
  ['reviews the troops', [[0.3, null], [0.9, { chest: [0, 0.5, 0], head: [0, 0.4, 0], 'bhandL>': [14, 27, 12], 'flag@': [0.4, 0.8, 0.5] }, 'io'], [1.6, { chest: [0, 0.5, 0], head: [0, 0.4, 0], 'bhandL>': [14, 27, 12], 'flag@': [0.4, 0.8, 0.5] }], [2.4, { chest: [0, -0.5, 0], head: [0, -0.4, 0], 'bhandL>': [5, 27, 15], 'flag@': [-0.4, 0.8, 0.6] }, 'io'], [3, { chest: [0, -0.5, 0], head: [0.1, -0.4, 0], 'bhandL>': [5, 27, 15], 'flag@': [-0.4, 0.8, 0.6] }], [3.7, null, 'io']]],
  // A bit has come off. He would rather it had not been seen.
  ['finds a crack', [[0.3, null], [1, { 'handL>': [6, 33, 13], head: [0.3, 0.2, 0], chest: [0.06, 0, 0] }, 'io'], [1.7, { 'handL>': [6, 34, 13], head: [0.34, 0.26, 0.1], chest: [0.06, 0, 0] }, 'io'], [2, { 'handL>': [12, 24, -5], head: [0, -0.5, 0] }, 'snap'], [2.6, { 'handL>': [12, 24, -5], head: [0, 0.5, 0] }, 'io'], [3.2, null, 'io']]],
  ['salutes', [[0.3, null], [0.8, { up: 0.02, chest: [-0.1, 0, 0], head: [-0.14, 0, 0], 'bhandR>': [-4, 25, 14], 'sword@': [0, 1, 0.1], 'handL>': [3, 31, 11] }, 'io'], [2, { up: 0.02, chest: [-0.1, 0, 0], head: [-0.14, 0, 0], 'bhandR>': [-4, 25, 14], 'sword@': [0, 1, 0.1], 'handL>': [3, 31, 11] }], [2.3, { 'bhandR>': [-15, 20, 9], 'sword@': [-0.6, -0.5, 0.8] }, 'in'], [3, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.8, joints, pieces, paint, bounds: [-34, 34, -1, 66, -24, 44],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.4, toe: 5.6, heel: 2.8 }],
  feet: { lift: 0.2 },
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 1, pole: [1, -0.5, -0.5] }, { arm: 'brm*', fore: 'bfore*', hand: 'bhand*', swing: 1.6, pole: [0.9, -1, -0.5] }],
  grips: [{ arm: 'armL', fore: 'foreL', hand: 'handL', on: 'glaive', at: [0, 0, 10], pole: [1, -0.5, 0.2], turn: false }],
  chains: [
    { joints: ['tabF'], sway: 0.05, trail: 0.16, weight: 0.5 }, { joints: ['tabB'], sway: 0.03, trail: -0.16, weight: 0.5 }, { joints: ['tabL'], axis: 'z', sway: 0.04, stiff: 90 }, { joints: ['tabR'], axis: 'z', sway: 0.04, stiff: 90 },
    { joints: ['pole1L'], axis: 'z', sway: 0.05, trail: 0.1, stiff: 50, damp: 4 }, { joints: ['pole1R'], axis: 'z', sway: 0.05, trail: 0.1, stiff: 50, damp: 4 }, { joints: ['pole2L'], axis: 'z', sway: 0.06, trail: 0.1, stiff: 44, damp: 4 }, { joints: ['pole2R'], axis: 'z', sway: 0.06, trail: 0.1, stiff: 44, damp: 4 },
    { joints: ['plume1', 'plume2'], sway: 0.08, trail: -0.16, stiff: 40, damp: 4 }, { joints: ['quill1L', 'quill2L', 'quill3L'], sway: 0.07, lift: 0.07, lag: 0.7, trail: -0.1, stiff: 30, damp: 3 }, { joints: ['quill1R', 'quill2R', 'quill3R'], sway: 0.07, lift: 0.07, lag: 0.7, trail: -0.1, stiff: 30, damp: 3 }, { joints: ['beard'], sway: 0.04, trail: 0.06, weight: 0.6 },
  ],
  gait: { sway: 0.8, bob: 1, roll: 0.7, lean: 0.3 },
  neck: [['chest', 0.3], ['head', 0.7]],
  stand: { let: 1, 'handR>': [-16, 27, 7], ...UPRIGHT, 'handL>': [9, 23, 6.4], 'bhandL>': [12.6, 20, 9], 'flag@': [0.2, 1, 0.24], 'bhandR>': [-11, 15, 6], 'sword@': [-0.24, -0.34, 1], foot0: [0.05, 0, 0.06, 0], foot1: [-0.05, 0, -0.04, 0] },
  hunt: { let: -1, ...stride(0.16), up: -0.08, chest: [0.1, -0.14, 0], head: [-0.04, 0.1, 0], 'handR>': [-9, 28, 6], 'glaive@': [0.5, 0.16, 1, 0], 'bhandL>': [15, 21, 7], 'flag@': [0.5, 1, 0.4], 'bhandR>': [-14, 17, 8], 'sword@': [-0.1, 0.24, 1] },
  moves, habits,
  dies: {
    gone: 3, falls: 1.6,
    rows: [
      [0, { let: 1 }], [0.24, { let: 1, chest: [-0.24, 0.2, 0], head: [-0.2, 0, 0], up: -0.04, fwd: -0.1, 'handR>': [-17, 28, 5], ...UPRIGHT, 'handL>': [16, 34, 3], 'bhandL>': [17, 22, 6], 'flag@': [0.8, 0.5, 0.2], 'bhandR>': [-16, 18, 4], 'sword@': [-0.8, -0.2, 0.4], glow: 1 }, 'out'],
      // On one knee, with the glaive to hold him; and he sets, as clay will.
      [0.8, { let: 1, up: -0.46, chest: [0.3, 0, 0], head: [0.3, 0, 0], 'handR>': [-13, 36, 12], ...UPRIGHT, 'handL>': [6, 27, 13], 'bhandL>': [13, 20, 9], 'flag@': [0.4, 0.2, 1], 'bhandR>': [-11, 18, 8], 'sword@': [-0.5, -0.1, 1], foot0: [0.06, 0, 0.4, 0], foot1: [-0.06, 0.02, -0.46, 1], glow: 1.4, shake: 0.02 }, 'io'], [1.3, { let: 1, up: -0.46, chest: [0.3, 0, 0], head: [0.34, 0, 0], 'handR>': [-13, 36, 12], ...UPRIGHT, 'handL>': [6, 27, 13], 'bhandL>': [13, 20, 9], 'flag@': [0.4, 0.2, 1], 'bhandR>': [-11, 18, 8], 'sword@': [-0.5, -0.1, 1], foot0: [0.06, 0, 0.4, 0], foot1: [-0.06, 0.02, -0.46, 1], glow: 0.2, shake: 0.004 }, 'io'],
      // And then goes over all in one piece. Nearly.
      [1.66, { let: 1, up: -0.56, side: 0.3, roll: -1.36, free: 1, chest: [0.3, 0, 0], head: [0.34, 0, 0], 'handR>': [-13, 36, 12], 'glaive@': [0.9, 0.24, 0.3], 'handL>': [6, 27, 13], 'bhandL>': [11, 18, 12], 'flag@': [0, 0.2, 1], 'bhandR>': [-11, 18, 8], 'sword@': [0.5, -0.1, 1], foot0: [0.06, 0.3, 0.4, 0], foot1: [-0.06, 0.5, -0.46, 1], glow: 0, shake: 0.03 }, 'in'], [1.9, { let: 1, up: -0.56, side: 0.3, roll: -1.4, free: 1, chest: [0.3, 0, 0], 'head+': [1, 5, 2], head: [0.4, 0.3, 0.5], 'handR>': [-13, 36, 12], 'glaive@': [0.9, 0.2, 0.3], 'handL>': [6, 27, 13], 'bhandL>': [11, 18, 12], 'flag@': [0, 0.1, 1], 'bhandR>': [-11, 18, 8], 'sword@': [0.5, -0.1, 1], foot0: [0.06, 0.3, 0.4, 0], foot1: [-0.06, 0.5, -0.46, 1] }, 'out'], [2.5, { let: 1, up: -0.56, side: 0.3, roll: -1.4, free: 1, chest: [0.3, 0, 0], 'head+': [1, 8, 4], head: [0.5, 1.2, 0.7], 'handR>': [-13, 36, 12], 'glaive@': [0.9, 0.2, 0.3], 'handL>': [6, 27, 13], 'bhandL>': [11, 18, 12], 'flag@': [0, 0.1, 1], 'bhandR>': [-11, 18, 8], 'sword@': [0.5, -0.1, 1], foot0: [0.06, 0.3, 0.4, 0], foot1: [-0.06, 0.5, -0.46, 1], glow: -0.1 }, 'io'],
    ],
    balls: [['chest', 0, 6, 0, 8], ['hips', 0, 0, 0, 7], ['head', 0, 7, 0, 4.8], ['bhandL', 0, 0, 0, 3], ['handL', 0, 0, 0, 2]],
    then(m, u) { if (u > 0.3 && u < 2.1) for (const { R } of monsterEvents(m, 'flakes', u > 1.6 ? 40 : 12)) { const p = placeOf(m, SPEC, 'chest', [(R() - 0.5) * 16, R() * 12, (R() - 0.5) * 10]); scatter(m.game, p.x, p.y, p.z, [0x825c46, 0xa67e62, 0x521c18], 1, 1.6, 0.15, 1, 11, 1); } },
  },
  strikers: [['glaive', 'blade'], ['sword', 'blade']],
};

/** What the army sends: its point at +z, and its feathers a long way behind. */
const ARROW = prop(0.07, 2.4, [-3, 3, -3, 3, -14, 3], () => [path('shaft', [[0, 0, -12], [0, 0, 0]], 0.5, 0.5, { hard: true }), blade('steel', [0, 0, -0.6], [0, 0, 2.6], 1, 0.6, [0, 1, 0], { at: 0.3 }), ...[0, 1, 2].map((i) => { const a = (i / 3) * TAU; return blade('fletch', [0, 0, -12.6], [0, 0, -8], 1.9, 0.34, [cos(a), sin(a), 0], { at: 0.4 }); })], { shaft: plain(LACQUER, 0), steel: metal(STEEL, 0.1), fletch: plain(SILK, 0) });

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('ninefold', SPEC, {
  look: L, rageText: 'The army is called up!', height: 2.9, flare: [0.5, 0.24, 0.14], head: { up: 1.4, fwd: 0.6 },
  tones: { glaivecrescent: [150, 0.6, 'sawtooth'], fourarms: [210, 0.7, 'square'], bannercharge: [110, 0.8, 'sawtooth'], volleyorder: [440, 0.9, 'triangle'], drumstep: [70, 0.8, 'triangle'] },
  live(m, i) {
    const g = m.game;
    for (const { R } of monsterEvents(m, 'crumbs', i.wind || i.hit ? 5 : 0.7)) { const p = placeOf(m, SPEC, 'chest', [(R() - 0.5) * 12, R() * 8, 2]); scatter(g, p.x, p.y, p.z, [0x825c46, 0xa67e62], 1, 0.6, 0.09, 0.9, 10, 0.3); }
    if (i.wind === 'fourarms' && i.at > -0.6) gather(m, JADE, placeOf(m, SPEC, 'chest', [0, 5, 5]), { rate: 26, r: 2 });
    if (i.hit === 'bannercharge' && i.at < 0.3) for (const { R } of monsterEvents(m, 'streams', 40)) { const p = placeOf(m, SPEC, R() < 0.5 ? 'pole1L' : 'pole1R', [0, 20, -4]); scatter(g, p.x, p.y, p.z, [L.hue, L.hi], 1, 1, 0.1, 0.6, 2, 0); }
  },
  strikes: {
    glaivecrescent(m, { g, s, x, y, z, yaw, marks: [q], sfx, shake }) {
      for (const [h, k, c] of [[1, 1, L], [1.5, 0.86, JADE]]) edge(g, c, x, y + h, z, yaw, (s.off + s.r) * k, { sweep: 2.5, thick: 2.6 * k, life: 0.32 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7 });
      for (let n = 0; n < 7; n++) later(g, 0.02 * n, () => { const [px, pz] = spot(x, z, yaw - 1 + n * 0.34, s.off + s.r * 0.5); boom(g, FLOOR, px, y, pz, 1.7, { k: 0.45, crack: n % 2 === 0, light: 0 }); });
      sfx(900, 0.3, 'sawtooth', 0.1, -700);
      thud(g, 58, 260, 0.24);
      shake(0.6);
    },
    fourarms(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => {
        lane(g, n % 2 ? JADE : L, x, y, z, a, 1, s.l, s.w, { secs: 0.14, k: 0.75, streak: false });
        const [p0, p1] = [spot(x, z, a, 1.6), spot(x, z, a, s.l)];
        g.vfx.streak({ x: p0[0], y: y + 2.2, z: p0[1] }, { x: p1[0], y: y + 0.4, z: p1[1] }, { color: n % 2 ? JADE.hue : L.hi, width: 0.6, life: 0.28 });
        sfx(620 + n * 130, 0.2, 'sawtooth', 0.06, -420);
      });
      g.vfx.ring(x, y + 1.6, z, { color: JADE.hi, r0: 0.6, r1: 4.4, life: 0.34, thick: 0.3 });
      thud(g, 54, 220, 0.28);
      shake(0.65);
    },
    bannercharge(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, FLOOR, x, y, z, yaw, 1, s.l, s.w, { secs: 0.24, k: 0.9 });
      for (const d of [-1, 0, 1]) { const [p0, p1] = [spot(x, z, yaw, 1, d * s.w * 0.4), spot(x, z, yaw, s.l, d * s.w * 0.2)]; g.vfx.streak({ x: p0[0], y: y + 2, z: p0[1] }, { x: p1[0], y: y + 1.5, z: p1[1] }, { color: d ? L.hue : L.hi, width: d ? 0.4 : 0.7, life: 0.34 }); }
      for (let n = 0; n < 9; n++) later(g, 0.026 * n, () => { const [px, pz] = spot(x, z, yaw, 2 + n * 2.4, n % 2 ? 1.2 : -1.2); boom(g, n % 3 ? FLOOR : L, px, y, pz, 1.8, { k: 0.5, light: 0 }); if (n % 2) thud(g, 52, 200, 0.14); });
      sfx(240, 0.7, 'sawtooth', 0.1, 260);
      shake(0.8);
    },
    volleyorder(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('volleyorder', x, z, yaw).forEach((q, n) => later(g, 0.014 * n, () => { boom(g, n % 2 ? L : FLOOR, q.x, y, q.z, s.r ?? 2.6, { k: 0.65, light: n % 3 ? 0 : 2 }); sfx(1500 - n * 70, 0.1, 'square', 0.04, -900); thud(g, 90, 500, 0.09); }));
      shake(0.6);
    },
    drumstep(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const [fxx, fzz] = spot(x, z, yaw, 0.4, 0.7);
      boom(g, FLOOR, fxx, y, fzz, 2.6, { k: 0.8, light: 0 });
      hoop(g, FLOOR, x, y, z, s.r0, s.r, { secs: 0.24, n: 15, k: 0.95 });
      later(g, 0.08, () => hoop(g, JADE, x, y, z, s.r0, s.r, { secs: 0.24, n: 8, k: 0.4, heave: false }));
      thud(g, 34, 90, 0.42);
      sfx(65, 0.9, 'sine', 0.3, -30);
      shake(1);
    },
  },
});
