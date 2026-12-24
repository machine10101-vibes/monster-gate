import { hash3 } from '../engine/voxel.js';
import { BROOD } from '../data/grandMobs.js';
import { both, carveForm, ell, hoop, horn, links, path, slab, toneAt, vnoise, web } from './giantForm.js';
import { greedyGeometry } from './greedyMesh.js';
import { GLOW } from './piratePaint.js';

/**
 * What the attacks of the two great instances bring up out of the floor or send across it (src/entities/grandFx.js,
 * drawn by src/engine/risers.js). Each stands on y = 0 and is about two metres tall at size 1, facing +z.
 */
const U = 0.1;
const carve = (K, box, shapes, paint, core = 0x181418) => () => {
  const m = carveForm({ K, box, shapes, paint: (q) => (q.d > 0 ? 0 : paint(q)), core, blend: 1 });
  return greedyGeometry(m.M, U / K, m.ox, m.oy, m.oz, 1, true);
};
const flat = (ramp, q, more = 0) => toneAt(ramp, 0.46 + q.ny * 0.26 + q.nz * 0.1 - q.crease * 0.3 + more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 771) - 0.5) * 0.3);
const lamp = (c) => c | GLOW;

const STONE = [0x2c2e36, 0x44464f, 0x5e606c, 0x7c7e8c, 0x9c9eac, 0xbcbecc];
const BONE = [0x6a5c44, 0x8e7e60, 0xb4a482, 0xd4c8a8, 0xece4cc];
const EARTH = [0x241a10, 0x3a2c1c, 0x524028, 0x6c5638, 0x86704c];
const WOOD = [0x241610, 0x3c2618, 0x583a24, 0x745034, 0x906a48];
const IRON = [0x121116, 0x222028, 0x363440, 0x4e4c5a, 0x6e6c7c, 0x9a98aa];
const GORE = [0x2c0208, 0x54060f, 0x840c1a, 0xb01428, 0xd8303e];
const MOUND = [ell('soil', [0, 0, 0], [8, 3, 8])];
const drowned = [0x24485a, 0x3a6a7c, 0x5a90a0, 0x86b8c2, 0xb6dce0];

/** A hand on a wrist, reaching up: five fingers, crooked. */
const hand = (ramp, nail) => carve(1.6, [-8, 8, -1, 24, -7, 7], [
  path('arm', [[0, -1, 0], [0.6, 6, 0.4], [0, 12, 0]], 1.7, 1.4), ell('palm', [0, 13.6, 0], [3.2, 3, 1.6]),
  ...[-3, -1, 1, 3].map((x, i) => path('finger', [[x * 0.8, 15.4, 0], [x * 1.1, 18.4 + (i % 2), 0.4], [x * 1.24, 20.4 + (i === 1 || i === 2 ? 1.4 : 0), 2.4]], 0.9, 0.5)),
  path('finger', [[3, 13, 0.4], [5.2, 15, 1], [5.6, 17, 2.6]], 0.95, 0.5),
], (q) => (q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.86 ? nail : flat(ramp, q, q.tag === 'arm' && Math.abs((q.y % 3) - 1.5) < 0.3 ? -0.2 : 0)));

const spike = (ramp, tip, { n = 5, h = 22, r = 2.6, w = 4 } = {}) => carve(1.4, [-w - 7, w + 7, -1, h + 4, -w - 7, w + 7], Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + 0.4;
  const k = i ? 1 : 0;
  return horn('spike', [Math.sin(a) * w * k * 0.7, 0, Math.cos(a) * w * k * 0.7], [Math.sin(a) * 0.4 * k, 1, Math.cos(a) * 0.4 * k], i ? h * (0.46 + hash3(i, 0, 0, 772) * 0.3) : h, i ? r * 0.7 : r);
}), (q) => { const t = q.shape.along(q.x, q.y, q.z); return t > 0.72 ? toneAt(tip, 0.4 + q.ny * 0.3 + (t - 0.72) * 1.4) : flat(ramp, q, t * 0.3); });

const hexes = carve(1.5, [-11, 11, -1, 18, -5, 5], [
  ...[[-4.4, 4, 0], [4.4, 4.4, 0.6], [0, 10.6, 0], [-8.6, 9.6, 0.4], [8.6, 10.4, -0.4], [0.6, 0, 0.4]].map(([x, y, z]) => slab('cell', [x, y, z], [4, 3.8, 2.8], 1.8)),
], (q) => {
  const cells = [[-4.4, 4], [4.4, 4.4], [0, 10.6], [-8.6, 9.6], [8.6, 10.4], [0.6, 0]];
  const near = Math.min(...cells.map(([x, y]) => Math.max(Math.abs(q.x - x) * 0.9 + Math.abs(q.y - y) * 0.5, Math.abs(q.y - y))));
  return Math.abs(q.nz) > 0.5 && near < 2.6 ? (near < 2 ? lamp(BROOD.amber) : BROOD.amberDeep) : flat([0x6a4a18, 0x94692a, 0xbc8c40, 0xdcb060, 0xf2d28c], q);
});

export const PROPS = {
  headstone: carve(1.5, [-9, 9, -1, 24, -9, 9], [...MOUND, slab('stone', [0, 9, 0], [5.4, 9.6, 1.6], 1), ell('stone', [0, 17.6, 0], [5.4, 4.4, 1.6], { hard: true })], (q) => {
    if (q.tag === 'soil') return flat(EARTH, q);
    // A cross cut in it, and a crack through the cross.
    if (Math.abs(q.nz) > 0.5 && ((Math.abs(q.x) < 0.9 && q.y > 7 && q.y < 18) || (Math.abs(q.y - 14) < 0.9 && Math.abs(q.x) < 3.2))) return STONE[0];
    if (Math.abs(q.x - 2 + Math.sin(q.y * 0.7) * 1.4) < 0.4 && q.y < 13) return STONE[0];
    return q.y < 4 && hash3(Math.floor(q.x), Math.floor(q.y), 0, 773) > 0.4 ? 0x3c4a2c : flat(STONE, q);
  }),
  coffin: carve(1.4, [-9, 9, -1, 27, -7, 8], [...MOUND, slab('box', [0, 12, 0], [5.4, 13, 3], 0.6), slab('lid', [1.6, 13, 4.4], [5.6, 12, 0.8], 0.5, { rot: [0, 0, -0.2] })], (q) => (q.tag === 'soil' ? flat(EARTH, q) : Math.abs(q.x) < 0.8 || Math.abs(q.y - 18) < 0.8 ? IRON[4] : flat(WOOD, q, Math.abs(((q.x + 40) % 2.6) - 1.3) < 0.2 ? -0.3 : 0))),
  bonehand: hand(BONE, 0x3a2c1c),
  drownedhand: hand(drowned, 0xe6fbff),
  bloodspike: spike(GORE, [lamp(0x9a0c20), lamp(0xe0203a), lamp(0xff7a84)]),
  ironspike: carve(1.6, [-7, 7, -1, 36, -7, 7], [path('haft', [[0, -1, 0], [0, 27, 0]], 1.1, 0.9, { hard: true }), horn('head', [0, 25, 0], [0, 1, 0], 10, 1.9), hoop('collar', [0, 24.6, 0], 1.6, 0.8), ...both((s) => horn('barb', [s * 1, 25.6, 0], [s, -0.6, 0], 4.4, 0.9)), ell('pool', [0, 0, 0], [6.4, 1, 6.4])], (q) => (q.tag === 'pool' ? GORE[2] : q.tag === 'head' && q.y > 30 ? lamp(0xe0203a) : q.tag === 'haft' && Math.abs(Math.sin(q.y * 0.8 + q.x * 2)) < 0.24 ? GORE[3] : flat(IRON, q, 0.1))),
  chain: carve(1.5, [-7, 7, -1, 27, -5, 5], [...links('link', [0, -1, 0], [0, 17, 0], 0, 1.7), path('hook', [[0, 17, 0], [0, 22, 0], [3, 25, 0], [5.4, 22, 0], [4.8, 18.6, 0]], 1.3, 0.4, { hard: true })], (q) => (q.tag === 'hook' && q.shape.along(q.x, q.y, q.z) > 0.8 ? lamp(0xd8142e) : flat(IRON, q, 0.14))),
  slab: carve(1.3, [-11, 11, -1, 17, -9, 9], [slab('rock', [0, 5, 0], [6, 9, 4.6], 1.2, { rot: [0.3, 0.2, 0.24] }), slab('rock', [-5, 3, 3], [3.6, 5.6, 3], 1, { rot: [-0.2, 0.5, 0.5] }), slab('rock', [6, 2, -2], [3.4, 5, 3.4], 1, { rot: [0.2, 0.1, -0.6] })], (q) => (Math.abs(vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 774) - 0.5) < 0.03 ? STONE[0] : flat(STONE, q))),
  amber: spike([0x6a3408, 0x9a5410, 0xc87a1a, 0xeaa030, 0xffd060], [lamp(0xffa82a), lamp(0xffd060), lamp(0xfff0b8)], { n: 6, h: 21, r: 3 }),
  thorn: spike([0x1a141e, 0x2c2234, 0x443650, 0x604e70, 0x86709a], [0x9a86b0, 0xc0b0d4, 0xe8def4], { n: 4, h: 20, r: 2, w: 5 }),
  petal: carve(1.5, [-7, 7, -1, 22, -5, 5], [web('leaf', [0, 0, 0], [-4, 20, 2], [0.4, 0, 0], [4, 20, 2], 0.7, { dip: -0.2 }), web('leaf', [0, 0, 0], [-6, 13, -2], [0, 0, 0], [-1, 15, -3], 0.6), web('leaf', [0, 0, 0], [1, 15, -3], [0, 0, 0], [6, 13, -2], 0.6)], (q) => { const p = q.shape.at(q.x, q.y, q.z); return p.edge < 1 ? 0xb05a80 : Math.abs(p.s - 0.5) < 0.06 ? 0xe08cac : toneAt([0xd890ac, 0xf0b8cc, 0xfad8e2, 0xffffff], 0.2 + p.t * 0.7); }),
  toadstool: carve(1.5, [-9, 9, -1, 18, -9, 9], [path('stem', [[0, -1, 0], [0.6, 6, 0], [0, 11, 0]], 2, 1.3), ell('cap', [0, 12, 0], [6.4, 3.8, 6.4], { hard: true }), path('stem', [[4, -1, 3], [5, 4, 4]], 1.1, 0.8), ell('cap', [5, 5.6, 4], [3.2, 2.2, 3.2], { hard: true })], (q) => (q.tag === 'stem' ? flat(BONE, q) : q.ny < -0.3 ? 0x6a3a7a : hash3(Math.floor(q.x / 1.6), Math.floor(q.y / 1.6), Math.floor(q.z / 1.6), 775) > 0.76 ? lamp(0xf0b8ff) : flat([0x4a1c58, 0x702c84, 0x9a48ae, 0xc06ad0, 0xe49af0], q))),
  tendril: carve(1.5, [-8, 8, -1, 26, -8, 8], [path('vine', [[0, -1, 0], [3, 7, 1], [-2, 14, 2], [2, 20, 0], [5, 22, 1], [4, 18.6, 2]], 2.2, 0.6), ...[[2.6, 6, 1, 1], [-1.4, 13, 2, -1], [0.6, 17, 1, 1], [0.4, 3, 0, -1]].map(([x, y, z, s]) => horn('thorn', [x, y, z], [s, 0.4, 0.3], 4, 0.8))], (q) => (q.tag === 'thorn' ? 0xd8c890 : flat([0x1c3016, 0x2e4c22, 0x466c32, 0x628e46, 0x88b264], q, q.shape.along(q.x, q.y, q.z) * 0.2))),
  comb: hexes,
  silkspire: carve(1.4, [-11, 11, -1, 24, -11, 11], [...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return path('silk', [[Math.sin(a) * 9, 0, Math.cos(a) * 9], [Math.sin(a) * 3.4, 6, Math.cos(a) * 3.4], [0, 22, 0]], 0.7, 0.5, { hard: true }); }), hoop('silk', [0, 5, 0], 4, 0.45), hoop('silk', [0, 10, 0], 2.6, 0.45), path('silk', [[0, 0, 0], [0, 22, 0]], 1.8, 0.7)], (q) => (hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 776) > 0.86 ? lamp(0xffffff) : toneAt([0xa8a4c0, 0xcac6de, 0xe8e4f4, 0xffffff], 0.5 + q.ny * 0.3)), 0xa8a4c0),
  eggsac: carve(1.4, [-9, 9, -1, 13, -9, 9], [ell('sac', [0, 4, 0], [5.6, 5.4, 5.6]), ell('sac', [5, 2.6, 2.4], [3.2, 3.2, 3.2]), ell('sac', [-4.6, 2.4, 3], [3, 3, 3]), ...[0, 1, 2, 3, 4].map((i) => path('leg', [[0, 7, 0], [Math.sin(i * 1.26) * 4.6, 11.4, Math.cos(i * 1.26) * 4.6], [Math.sin(i * 1.26) * 7, 8, Math.cos(i * 1.26) * 7]], 0.6, 0.35, { hard: true }))], (q) => (q.tag === 'leg' ? 0x2a2434 : vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 777) > 0.62 ? lamp(0xb878ff) : flat([0x9a92ae, 0xbab2cc, 0xd8d2e6, 0xf4f0fc], q))),
  needle: carve(2, [-2, 2, -2, 2, -9, 9], [path('pin', [[0, 0, -8], [0, 0, 8]], 0.9, 0.2, { hard: true })], (q) => (q.z > 4 ? lamp(0xffffff) : q.z < -6 && Math.abs(q.x) < 0.3 ? 0x4a4e60 : toneAt([0x8088a0, 0xaab2c8, 0xdce2f0], 0.5 + q.ny * 0.4))),
  bat: carve(1.6, [-11, 11, -3, 5, -4, 5], [ell('body', [0, 0.6, 0], [1.5, 1.6, 2.8]), ...both((s) => [web('wing', [s * 1, 0.6, 1], [s * 10, 2.6, 0], [s * 1, 0.4, -2], [s * 7, 1.4, -3.4], 0.5, { dip: 0.3 }), horn('ear', [s * 0.8, 1.6, 2], [s * 0.4, 1, 0], 2.2, 0.6)])], (q) => (q.tag === 'body' && q.z > 2.2 && Math.abs(Math.abs(q.x) - 0.7) < 0.4 ? lamp(0xff3048) : q.tag === 'wing' ? toneAt([0x1a0a14, 0x34101e, 0x541828], q.shape.at(q.x, q.y, q.z).t * 0.9) : 0x1c1218)),
  bee: carve(2, [-3, 3, -2, 3, -3, 3], [ell('body', [0, 0, 0], [1.2, 1.1, 2]), ...both((s) => web('wing', [s * 0.4, 0.9, 0.4], [s * 2.6, 2.2, 0.6], [s * 0.4, 0.9, -0.4], [s * 2.2, 2, -1.2], 0.3))], (q) => (q.tag === 'wing' ? 0xf4ecd0 : Math.abs(((q.z + 9) % 1.4) - 0.7) < 0.35 ? 0x201408 : lamp(0xffb020))),
  blade: carve(1.8, [-7, 7, -1, 2, -4, 6], [path('arc', [[-6, 0, -2], [-3, 0, 2.6], [0, 0, 4], [3, 0, 2.6], [6, 0, -2]], 0.8, 0.8, { hard: true })], () => lamp(0xffffff)),
  // What the bosses' own weapons call up (src/systems/grandProcs.js).
  hound: carve(1.5, [-5, 5, 0, 14, -10, 11], [ell('body', [0, 7.6, 1], [2.3, 2.5, 5.4]), ell('body', [0, 8.4, 4.4], [2.7, 2.9, 2.7]), path('neck', [[0, 9, 5], [0, 10.6, 7]], 2, 1.7), ell('head', [0, 10.8, 8], [1.9, 1.7, 2]), slab('jaw', [0, 10, 9.8], [1.1, 0.7, 1.4], 0.4), ...both((k) => [horn('ear', [k * 1.2, 12, 7.2], [k * 0.4, 1, -0.5], 2.4, 0.8), path('leg', [[k * 1.6, 6.6, 5], [k * 1.8, 3.4, 7], [k * 1.8, 0.6, 9]], 1, 0.6), path('leg', [[k * 1.5, 6.8, -3], [k * 1.8, 4, -6.6], [k * 1.8, 1, -8.4]], 1.2, 0.6)]), path('tail', [[0, 8.6, -4], [0, 10, -7], [0, 12.6, -8.6]], 0.8, 0.3)], (q) => (q.tag === 'head' && q.z > 8.8 && q.y > 10.8 && Math.abs(Math.abs(q.x) - 0.9) < 0.5 ? lamp(0xffb43a) : q.tag === 'jaw' && q.y < 9.8 ? 0xe8dcc0 : flat([0x0e0b0a, 0x1c1614, 0x2c2320, 0x40342e], q))),
  axefall: carve(1.6, [-15, 15, -1, 34, -3, 3], [path('haft', [[0, 8, 0], [0, 33, 0]], 0.9, 0.9, { hard: true }), ...both((k) => web('edge', [k * 1, 13, 0], [k * 13, 18, 0], [k * 1, 6, 0], [k * 12, 0, 0], 0.7, { dip: 0 })), slab('eye', [0, 9.6, 0], [2.2, 4.6, 1.6], 0.5), hoop('eye', [0, 32, 0], 1.6, 0.6, 'z')], (q) => (q.tag === 'edge' ? (Math.abs(q.x) > 11.2 ? lamp(0xff4a58) : Math.abs(q.x) > 9.4 ? 0xe4e8f4 : flat([0x4a4c58, 0x6a6e7c, 0x8c92a4, 0xb0b6c4], q, 0.1)) : q.tag === 'haft' ? (Math.abs(Math.sin(q.y * 1.1 + q.x)) < 0.24 ? 0x8a1420 : flat(WOOD, q)) : flat(IRON, q, 0.2))),
  rider: carve(1.4, [-8, 8, 0, 34, -16, 17], [ell('horse', [0, 14, -1], [3.4, 3.6, 8]), path('horse', [[0, 15, 5], [0, 20, 9], [0, 22, 11]], 2.8, 1.6), ell('horse', [0, 21, 13], [1.5, 1.7, 3]), ...both((k) => [path('horse', [[k * 2, 12, 5], [k * 2.2, 8, 9], [k * 2.2, 3, 12]], 1.3, 0.7), path('horse', [[k * 2, 12, -7], [k * 2.4, 7, -11], [k * 2.4, 2, -14]], 1.5, 0.7), path('man', [[k * 2, 18, 0], [k * 4, 13, 2]], 1.4, 1)]), web('mane', [0, 24, 10], [0, 17, 2], [0, 21, 11], [0, 15, 4], 0.7), web('tail', [0, 16, -8], [0, 13, -15], [0, 12, -8], [0, 7, -14], 0.7), slab('man', [0, 23, -0.6], [3.2, 4.4, 2], 1), ...both((k) => ell('man', [k * 3.6, 26, -0.6], [1.8, 1.7, 1.8])), hoop('neck', [0, 27.8, -0.6], 1.2, 0.6), path('lance', [[4.4, 21, -6], [4, 22, 16]], 0.7, 0.2, { hard: true })], (q) => (q.tag === 'neck' || q.tag === 'mane' || q.tag === 'tail' || (q.tag === 'lance' && q.z > 9) ? lamp(q.y > 26 ? 0xd8fff0 : 0x3cd8b8) : q.tag === 'horse' && q.z > 13 && q.y > 21.4 && Math.abs(q.x) > 0.8 ? lamp(0x7af4dc) : flat(q.tag === 'horse' ? [0x0c0f16, 0x161c28, 0x242e40, 0x384660] : [0x1c2536, 0x33415c, 0x5a6c8c, 0x96a8c6], q, 0.06))),
  rod: carve(1.7, [-6, 6, -1, 34, -6, 6], [slab('rock', [0, 0.6, 0], [4.6, 1.8, 4.2], 0.8), path('rod', [[0, 0, 0], [0, 30, 0]], 0.9, 0.7, { hard: true }), ...[5, 8.6, 12.2].map((y) => hoop('cup', [0, y, 0], 1.6, 1.3)), ell('ball', [0, 31, 0], [2, 2, 2], { hard: true })], (q) => (q.tag === 'cup' ? toneAt([0xb8c0c8, 0xdce2e6, 0xffffff], 0.5 + q.ny * 0.4) : q.tag === 'rock' ? flat(STONE, q) : q.tag === 'ball' ? lamp(q.ny > 0.2 ? 0xffffff : 0x8ac8ff) : flat([0x6a3a14, 0x9a5a24, 0xc07c40, 0xe0a868], q, 0.1))),
  moon: carve(1.4, [-8, 8, 0, 16, -8, 8], [ell('moon', [0, 8, 0], [7.4, 7.4, 7.4], { hard: true })], (q) => { const n = vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 791); return n > 0.62 ? lamp(0x9ab8f4) : n > 0.56 ? lamp(0x7a9cec) : lamp(n < 0.3 ? 0xffffff : 0xdce8ff); }),
  flask: carve(1.8, [-5, 5, 0, 15, -5, 5], [ell('glass', [0, 4.6, 0], [4.2, 4.2, 4.2], { hard: true }), path('neck', [[0, 8, 0], [0, 12, 0]], 1.4, 1.3, { hard: true }), slab('cork', [0, 13, 0], [1.1, 1.2, 1.1], 0.3), hoop('band', [0, 11, 0], 1.7, 0.5)], (q) => (q.tag === 'cork' ? 0x8a6a40 : q.tag === 'band' ? 0xd8a848 : q.tag === 'neck' ? 0xc8dcc0 : q.y > 6 ? 0xc8dcc0 : vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 792) > 0.6 ? lamp(0xe8ff9a) : lamp(0x9ad81e))),
  milkfang: carve(1.6, [-5, 5, -1, 21, -4, 4], [ell('gum', [0, 0, 0], [4.6, 2.6, 3.8]), path('fang', [[0, 0, 0], [0.4, 9, 0.6], [-0.4, 19, 3]], 3, 0.3)], (q) => (q.tag === 'gum' ? flat([0x7a2a34, 0xa84a52, 0xcc7a78], q, 0.1) : toneAt([0xc8b896, 0xe2d6b6, 0xf6efd4, 0xffffff], 0.16 + q.y / 24))),
  coil: carve(1.5, [-9, 9, -1, 15, -4, 4], [path('body', [[-7.4, -1, 0], [-5.4, 8, 0], [0, 11.4, 0], [5.4, 8, 0], [7.4, -1, 0]], 2.7, 2.7, { hard: true }), ...[-60, -30, 0, 30, 60].flatMap((d) => { const a = (d * Math.PI) / 180, x = Math.sin(a) * 6.6, y = Math.cos(a) * 9 + 2; return both((k) => path('leg', [[x, y, k * 2], [x + Math.sin(a) * 1.4, y + 1, k * 3.2], [x + Math.sin(a) * 2.4, y - 0.6, k * 3.6]], 0.6, 0.25, { hard: true })); })], (q) => (q.tag === 'leg' ? 0xe0ae38 : Math.abs(q.z) < 0.7 && q.ny > 0.2 ? lamp(0xa8dc1c) : Math.sin(q.shape.along(q.x, q.y, q.z) * 44) > 0.72 ? 0x3a1208 : flat([0x5a1e0c, 0x8a3412, 0xb8501c, 0xdc7a34], q, 0.1))),
  silverleg: carve(1.4, [-3, 14, -1, 31, -3, 3], [path('leg', [[0, -1, 0], [2.4, 14, 0], [4, 27, 0]], 0.4, 1.4, { hard: true }), path('leg', [[4, 27, 0], [8, 30, 0], [13, 22, 0]], 1.5, 1.9), hoop('ring', [2.2, 13, 0], 1.4, 0.5), hoop('ring', [3.8, 26, 0], 2, 0.6)], (q) => (q.tag === 'ring' || q.y < 5 ? lamp(0xf0f4ff) : Math.abs(q.z) < 0.4 && q.nx < -0.2 ? lamp(0x9a8cff) : flat([0x100c16, 0x1c1628, 0x342a4a, 0x5a4e78], q, 0.12))),
  nightsun: carve(1.4, [-13, 13, 0, 26, -3, 3], [ell('disc', [0, 13, 0], [8.2, 8.2, 1.7], { hard: true }), hoop('corona', [0, 13, 0], 8.4, 1.1, 'z'), ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return horn('ray', [Math.sin(a) * 8.6, 13 + Math.cos(a) * 8.6, 0], [Math.sin(a), Math.cos(a), 0], i % 2 ? 2.6 : 4, 1.1); })], (q) => (q.tag === 'disc' ? 0x09070d : q.tag === 'corona' ? lamp(0xff6a30) : lamp(Math.hypot(q.x, q.y - 13) > 10.6 ? 0xffe6a0 : 0xe0202c))),
};
