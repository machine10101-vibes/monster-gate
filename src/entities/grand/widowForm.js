import * as THREE from 'three';
import { toonMaterial } from '../../engine/materials.js';
import { hash3 } from '../../engine/voxel.js';
import { instantiate } from '../beastKit.js';
import { GLOW } from '../piratePaint.js';
import { carveForm, ell, formKind, hoop, horn, lathe, path, shine, toneAt, vnoise } from '../giantForm.js';
import { legRows, legsOf, shareLegs } from './manyLegs.js';

/**
 * Veshkara, the Chandelier Widow: a spider as wide as a room, black lacquer banded in silver, on eight legs that end in
 * needles. She wears a chandelier for a crown, eight arms of it with a candle on each, and the wax of a great many
 * evenings has run down over her back in sheets. White web is drawn over the rest of her and there is a red hourglass
 * under it. Eight eyes, in two rows, red as coals behind black lids. x above 0 is her left.
 */
const S = 0.05;
const K = 2;
const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, hypot, atan2, floor } = Math;
const frac = (v) => v - floor(v);

const LACQUER = [0x0b0a0e, 0x16131b, 0x231f2a, 0x37313f, 0x585064, 0x8f879c, 0xccc5d8];
const SILVER = [0x2c3042, 0x4a4f64, 0x6e748a, 0x949ab2, 0xc2c8dc, 0xf2f5fd];
const WAX = [0x9c8658, 0xbfa878, 0xdcc99e, 0xf0e2c2, 0xfcf5e2];
const RED = [0x5a0a14, 0xa01424, 0xe02838, 0xff5a50, 0xffc0a8];
const FLAME = [0xff8a24, 0xffb84a, 0xffe08a, 0xfff8dc];
const IRON = [0x141218, 0x232029, 0x383440, 0x55505f, 0x807a8c, 0xb0aabc];

const lit = (q, lift = 0, o) => min(0.99, max(0, shine(q, { base: 0.3 + lift, top: 0.3, front: 0.1, fold: 0.24, mottle: 0.08, size: 7, seed: 9, ...o })));
/** Black, but polished: it takes the light along its top. */
const lacquer = (q, lift = 0) => toneAt(LACQUER, min(0.99, lit(q, lift) + (q.ny > 0.86 ? 0.14 : 0)));
const silver = (q, lift = 0) => toneAt(SILVER, lit(q, lift, { base: 0.5 + lift, top: 0.34 }));
const wax = (q, lift = 0) => toneAt(WAX, lit(q, lift, { base: 0.56 + lift, top: 0.26, front: 0.06, mottle: 0.12, size: 4 }));

function stuff(q) {
  switch (q.tag) {
    case 'silver': return silver(q);
    case 'wax': return wax(q);
    case 'iron': return toneAt(IRON, lit(q, 0.1));
    case 'wick': return 0x1a1410;
    case 'lid': return LACQUER[0];
    case 'eye': return (q.ny > 0.35 && q.nz > 0.5 ? RED[4] : q.nz > 0.72 ? RED[3] : RED[1]) | GLOW;
    case 'gem': return (q.ny > 0.3 ? RED[4] : RED[2]) | GLOW;
    case 'crystal': return q.ny > 0.2 ? 0xffffff : q.ny < -0.5 ? 0x8fa8d8 : 0xd4e2fa;
    default: return lacquer(q);
  }
}
const plain = (q) => (q.d > 0 ? 0 : stuff(q));

/* ------------------------------------------------------------ her front ------------------------------------------------------------ */

const EYES = [[3.1, 15.5, 12.7, 1.6], [6.6, 16.3, 9.6, 1.2], [2.2, 19.6, 11.8, 1.05], [5.2, 19.8, 9.3, 0.95]];
const CROWN = [0, 20, 0.6];
function body() {
  const shapes = [
    ell('lac', [0, 14, -0.4], [8.8, 6.4, 10.4]), ell('lac', [0, 16.4, 7.4], [7.6, 6.4, 6]), ell('lac', [0, 11.2, 1], [7.4, 4, 9]), path('lac', [[0, 14.6, -8], [0, 15, -12]], 3.2, 2.8),
    hoop('silver', [0, 19.6, 0.6], 5, 0.95, 'y'), ell('wax', [0, 20, 0.6], [5.4, 1.6, 5.4], { hard: true }),
    // The bridge between her eyes.
    path('lid', [[0, 20, 11.4], [0, 17.4, 13.8], [0, 14, 14]], 0.8, 1, { hard: true }),
  ];
  for (const s of [1, -1]) for (const [x, y, z, r] of EYES) shapes.push(ell('eye', [s * x, y, z], r, { hard: true }), path('lid', [[s * x - r * 1.1, y + r * 0.5, z + r * 0.3], [s * x, y + r * 1.1, z + r * 0.55], [s * x + r * 1.1, y + r * 0.5, z + r * 0.3]], 0.62, 0.62, { hard: true }));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    shapes.push(horn('silver', [sin(a) * 5, 19.8, 0.6 + cos(a) * 5], [sin(a) * 0.6, 1, cos(a) * 0.6], 4, 0.95));
  }
  // What has run down off the crown: not over her eyes.
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.3;
    const front = max(0, cos(a));
    const len = (3.4 + hash3(i, 1, 0, 61) * 5) * (1 - front * 0.72);
    const at = (r, y) => [sin(a) * r, y, 0.6 + cos(a) * r];
    shapes.push(path('wax', [at(4.6, 20), at(6.6, 19), at(7.9, 17 - len * 0.35), at(8.5, 16.4 - len)], 1.25, 0.95, { hard: true }));
  }
  return carveForm({ K, pivot: [0, 14, 0], box: [-12, 12, 5, 26, -16, 16], shapes, blend: 3, core: LACQUER[1], paint: plain });
}
/** One half of her jaw, and the fang that folds out of it. */
const jaw = (s) => carveForm({
  K, pivot: [s * 2.5, 12.6, 11], box: [min(s * -0.4, s * 6), max(s * -0.4, s * 6), 3.6, 15, 8, 17], core: LACQUER[1], paint: plain,
  shapes: [ell('lac', [s * 2.7, 9.4, 12.6], [2.3, 4.3, 2.6]), hoop('silver', [s * 2.7, 6.2, 12.9], 1.75, 0.6, 'y'), horn('silver', [s * 4.4, 9.6, 13.6], [s, -0.1, 0.5], 1.6, 0.5)],
});
const fang = (s) => carveForm({
  K, pivot: [s * 2.7, 5.9, 13], box: [min(-s * 1.6, s * 5), max(-s * 1.6, s * 5), -2.4, 7.4, 9, 15], core: SILVER[1],
  shapes: [horn('fang', [s * 2.7, 6, 13], [-s * 0.12, -1, 0.16], 7.4, 1.3, [-s * 0.7, 0, -1.8])],
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.4 ? RED[3] | GLOW : q.y < 1.6 ? RED[2] : silver(q, 0.1)),
});
/** A little arm at either side of her mouth, held like a lady's, with a silver nail. */
const palp = (s) => carveForm({
  K, pivot: [s * 4.8, 12, 9.4], box: [min(s * 2.2, s * 10), max(s * 2.2, s * 10), 2.6, 16.4, 7.4, 23], core: LACQUER[1], paint: plain,
  shapes: [path('lac', [[s * 4.8, 12, 9.4], [s * 6.8, 13.8, 13.4], [s * 6.6, 12, 17.4]], 1.5, 1.2), ell('lac', [s * 6.4, 10.2, 18.6], [1.5, 2.5, 1.5]), hoop('silver', [s * 6.7, 12.4, 16.8], 1.25, 0.45, 'z'), horn('silver', [s * 6.2, 8.4, 19.2], [-s * 0.1, -1, 0.35], 4.6, 0.75)],
});

/* ------------------------------------------------------------ her back ------------------------------------------------------------ */

const HUB = [0, 19.4, -23.6];
const ROUND = [13.4, 12.6, 15.8];
/** How far round from the top of her the wax has got, by how far back it is: a sheet of it with a ragged hem. */
function hem(z, side) {
  const c = (z - HUB[2]) / 2.7;
  const i = floor(c);
  const len = 0.72 + hash3(i, 3, side, 62) * 1.05 - max(0, abs(z - HUB[2] - 1) - 9) * 0.07;
  // Each run of it ends in a round drop.
  return len - (2 * abs(frac(c) - 0.5)) ** 2.4 * 0.34;
}
function backPaint(q) {
  if (q.tag !== 'back') return q.d > 0 ? 0 : stuff(q);
  const [x, y, z] = [q.x, q.y - HUB[1], q.z - HUB[2]];
  const round = abs(atan2(x / ROUND[0], y / ROUND[1]));
  const edge = hem(q.z, x > 0 ? 1 : 2);
  const waxy = round < edge && z > -13.4 && z < 14.4;
  if (q.d > 0) return waxy && q.d < 1.1 ? wax(q, round > edge - 0.16 ? 0.14 : (vnoise(q.x * 0.2, 0, q.z * 0.5, 4) - 0.5) * 0.3) : 0;
  if (waxy) return WAX[1];
  // The hourglass, from under her round to behind.
  const t = atan2(-z / ROUND[2], -y / ROUND[1]);
  if (y < 2 && t > -0.9 && t < 1.7) {
    const a = abs((t - 0.38) * 14);
    if (a < 8 && abs(x) < 0.8 + a * 0.62) return (a > 7.1 || abs(x) > a * 0.62 - 0.1 ? RED[2] : RED[3]) | GLOW;
    if (a < 8.8 && abs(x) < 1.7 + a * 0.62) return LACQUER[0];
  }
  // White web over black: twelve lines drawn in to the middle of her back, and rings hung from each to the next.
  const far = hypot(x, y);
  const turn = (atan2(x, y) / TAU) * 12;
  const spoke = abs(turn - Math.round(turn)) * (TAU / 12) * far;
  const sag = z - 2.1 * (1 - (2 * abs(turn - Math.round(turn))) ** 2) * min(1, far / 9);
  if (q.y > 9.4 && ((spoke < 0.5 && (far > 5.4 || Math.round(turn) % 3 === 0)) || (far > 3 && abs(frac(sag / 5.4) - 0.5) * 5.4 < 0.5))) return SILVER[q.ny > 0.2 ? 5 : 4];
  return lacquer(q);
}
const back = () => carveForm({
  K, pivot: [0, 15, -8.4], box: [-16, 16, 4, 36, -45, -6], blend: 5, shell: 1.1, core: LACQUER[1], paint: backPaint,
  shapes: [
    ell('back', HUB, ROUND), ell('back', [0, 17.6, -34], [8.2, 7.6, 7]), path('back', [[0, 15, -8.4], [0, 15.8, -13]], 3, 5),
    ...[[0, 15.4], [1.9, 13.8], [-1.9, 13.8]].map(([x, y]) => horn('silver', [x, y, -39.4], [x * 0.1, -0.24, -1], 4.2, 1)), hoop('silver', [0, 14.9, -39], 3.1, 0.7, 'z'),
  ],
});

/* ------------------------------------------------------------ her crown ------------------------------------------------------------ */

const RING = 16.4;
const LIT = 47.1;
const armAt = (i) => ((i + 0.5) / 8) * TAU;
function crown() {
  const shapes = [
    lathe('silver', [0, 46, 0.6], [[0, 0.3], [1.8, 1.4], [2.8, 0.8], [4.4, 1.2], [7, 1.2]], 'y'), lathe('silver', [0, 37, 0.6], [[0, 1.2], [1, 2.7], [2.2, 1.5], [6, 1.5], [7.6, 3.2], [9, 1.8], [12, 1.5], [14, 2.8], [17, 4.6]], 'y'),
    ell('gem', [0, 38.6, 0.6], [2.2, 2.9, 2.2], { hard: true }),
  ];
  for (let i = 0; i < 8; i++) {
    const a = armAt(i);
    const at = (r, y, t = a) => [sin(t) * r, y, 0.6 + cos(t) * r];
    shapes.push(
      path('silver', [at(1.8, 32.6), at(5.4, 29.6), at(10.4, 29.2), at(14.8, 32.6), at(RING, 38)], 1.05, 0.8, { hard: true }), path('silver', [at(5.8, 29.4), at(4.4, 26.8), at(6.6, 25.8), at(7.8, 27.2)], 0.6, 0.42, { hard: true }),
      lathe('silver', at(RING, 39.6), [[0, 3], [0.7, 2.8], [1.4, 1.2], [2.6, 0.9]], 'y'), lathe('wax', at(RING, 46.4), [[0, 1], [0.5, 1.35], [7, 1.5]], 'y'), path('wick', [at(RING, 46.2), at(RING, 47.6)], 0.36, 0.3, { hard: true }),
      ell('crystal', at(RING, 34.6), [0.9, 2.1, 0.9], { hard: true }),
    );
    for (let k = 0; k < 2; k++) {
      const t = a + 2 + k * 2.4 + hash3(i, k, 0, 63);
      const c = at(RING, 0);
      const drop = (r, y) => [c[0] + sin(t) * r, y, c[2] + cos(t) * r];
      shapes.push(path('wax', [drop(1.1, 46.2), drop(1.6, 44.4), drop(1.8, 41.8 - hash3(i, k, 1, 63) * 2.4)], 0.58, 0.62, { hard: true }));
    }
    // A string of glass from each arm to the next.
    const b = armAt(i + 1);
    const mid = (a + b) / 2;
    shapes.push(path('silver', [at(12.6, 30.8), at(12, 27.6, (a + mid) / 2), at(11.8, 26.6, mid), at(12, 27.6, (b + mid) / 2), at(12.6, 30.8, b)], 0.36, 0.36, { hard: true }), ell('crystal', at(11.8, 24.6, mid), [0.8, 1.9, 0.8], { hard: true }));
  }
  return carveForm({ K, pivot: CROWN, box: [-20.4, 20.4, 18.6, 48, -19.8, 21], shapes, core: SILVER[1], paint: plain });
}
/** A candle's flame, on its wick. */
const flame = () => carveForm({
  K: 2.4, pivot: [0, 0, 0], box: [-2.4, 2.4, -1, 8.4, -2.4, 2.4], core: FLAME[2], shapes: [path('flame', [[0, 0.9, 0], [0, 2.2, 0], [0, 7, 0]], 1.5, 0.24, { hard: true, pow: 0.8 })],
  paint: (q) => (q.d > 0 ? 0 : FLAME[q.y < 0.6 ? 0 : q.y < 1.9 ? 1 : q.y < 4 ? 3 : 2] | GLOW),
});

/* ------------------------------------------------------------ her legs ------------------------------------------------------------ */

const BONES = [19, 21, 14.5];
const LEGS = [[6, 13.4, 6.6, 22, 33], [7, 13.4, 2.2, 36, 15.4], [7, 13.4, -2.4, 36, -8], [6, 13.4, -6.8, 25, -30]].flatMap(([x, y, z, fx, fz], i) => [1, -1].map((s) => ({ id: `${s > 0 ? 'L' : 'R'}${i}_`, hip: [s * x, y, z], foot: [s * fx, 0, fz] })));
const limb = (q) => (q.d > 0 ? 0 : q.tag === 'needle' ? silver(q, q.x > 11 ? 0.26 : 0.06) : q.tag === 'lac' && q.ny < -0.6 ? LACQUER[0] : stuff(q));
const femur = () => carveForm({
  K, pivot: [0, 0, 0], box: [-3.4, 21.6, -3.6, 6, -3.8, 3.8], core: LACQUER[1], paint: limb,
  shapes: [ell('lac', [0, 0, 0], 2.7), path('lac', [[0.6, 0, 0], [8, 1.2, 0], [18.4, 0, 0]], 2.6, 2), hoop('silver', [4.4, 0.6, 0], 2.55, 0.6, 'x'), hoop('silver', [16.4, 0.2, 0], 2.15, 0.75, 'x'), horn('silver', [15, 1.6, 0], [0.3, 1, 0], 3, 0.75)],
});
const tibia = () => carveForm({
  K, pivot: [0, 0, 0], box: [-2.8, 23, -3, 4.6, -3, 3], core: LACQUER[1], paint: limb,
  shapes: [ell('lac', [0, 0, 0], 2.05), path('lac', [[0.6, 0, 0], [8, 0.8, 0], [20.4, 0, 0]], 2, 1.4), hoop('silver', [2.8, 0.2, 0], 2, 0.6, 'x'), hoop('silver', [19, 0, 0], 1.5, 0.62, 'x')],
});
const needle = () => carveForm({
  K, pivot: [0, 0, 0], box: [-2, 16, -2.4, 2.8, -2.4, 2.4], core: SILVER[1], paint: limb,
  shapes: [ell('lac', [0, 0, 0], 1.5, { hard: true }), path('lac', [[0.4, 0, 0], [5.4, 0.2, 0]], 1.4, 1.25), hoop('silver', [5.4, 0.2, 0], 1.35, 0.66, 'x'), path('needle', [[5.4, 0.2, 0], [10, 0.2, 0], [14.5, 0, 0]], 1.2, 0.24, { hard: true, pow: 1.3 })],
});

/* ------------------------------------------------------------ all of her ------------------------------------------------------------ */

const SPEC = [
  { id: 'body', parent: null, pivot: [0, 14, 0], make: body },
  { id: 'back', parent: 'body', pivot: [0, 15, -8.4], make: back },
  { id: 'crown', parent: 'body', pivot: CROWN, make: crown },
  ...Array.from({ length: 8 }, (_, i) => ({ id: `flame${i}`, parent: 'crown', pivot: [sin(armAt(i)) * RING, LIT, 0.6 + cos(armAt(i)) * RING], make: i ? null : flame })),
  ...[['L', 1], ['R', -1]].flatMap(([id, s]) => [
    { id: `jaw${id}`, parent: 'body', pivot: [s * 2.5, 12.6, 11], make: () => jaw(s) },
    { id: `fang${id}`, parent: `jaw${id}`, pivot: [s * 2.7, 5.9, 13], make: () => fang(s) },
    { id: `palp${id}`, parent: 'body', pivot: [s * 4.8, 12, 9.4], make: () => palp(s) },
  ]),
  ...legRows(LEGS, BONES, [femur, tibia, needle]),
];

const trisOf = (geo) => ['solid', 'glow'].reduce((n, k) => n + (geo?.[k] ? geo[k].index.count / 3 : 0), 0);
let kind = null;
/** Veshkara, standing: { root, mat, parts, tris }. */
export function buildChandelierWidow() {
  if (!kind) {
    kind = shareLegs(formKind(SPEC, S), LEGS, BONES);
    for (let i = 1; i < 8; i++) {
      kind.geos[`flame${i}`] = kind.geos.flame0;
      kind.tris += trisOf(kind.geos.flame0);
    }
  }
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { root, groups } = instantiate(kind, mat, glow);
  for (const g of Object.values(groups)) g.rotation.order = 'YXZ';
  const parts = {
    body: groups.body, rest: groups.body.position.clone(), joint: groups, legs: legsOf(groups, LEGS, BONES, S, { splay: 1.38, lag: 0.4 }),
    flames: Array.from({ length: 8 }, (_, i) => groups[`flame${i}`]), crownAt: groups.crown.position.clone(),
    head: groups.jawL,
    strikers: [{ node: groups.L0_2, kind: 'blade' }, { node: groups.R0_2, kind: 'blade' }, { node: groups.fangL, kind: 'claw' }],
  };
  return { root, mat, glow, parts, tris: kind.tris };
}
/** Where her thread comes from, seen from the joint of her back, in metres. */
export const SPINNER = [0, -0.2 * S, -35 * S];

/* ------------------------------------------------------------ what comes down from the ceiling ------------------------------------------------------------ */

const kinds = new Map();
function prop(name, make) {
  if (!kinds.has(name)) kinds.set(name, formKind([{ id: name, parent: null, pivot: [0, 0, 0], make }], S));
  return instantiate(kinds.get(name), toonMaterial({ vertexColors: true }), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })).root;
}
const candle = (x, y, z, h, r) => [
  lathe('wax', [x, y + h, z], [[0, r * 0.8], [0.5, r], [h, r * 1.05]], 'y'), path('flame', [[x, y + h + 1.2, z], [x, y + h + 2.4, z], [x, y + h + 6.4, z]], r * 0.95, 0.3, { hard: true, pow: 0.8 }), lathe('iron', [x, y + 0.6, z], [[0, r * 1.9], [0.7, r * 1.9], [1.3, r]], 'y'),
];
const propPaint = (q) => {
  if (q.d > 0) return 0;
  if (q.tag !== 'flame') return stuff(q);
  const v = q.shape.along(q.x, q.y, q.z);
  return FLAME[v < 0.06 ? 1 : v < 0.55 ? 3 : 2] | GLOW;
};
/** One of the hall's own: two rings of iron and eighteen candles, on chains. It stands on the spike under it. */
export const hallLight = () => prop('hallLight', () => {
  const at = (a, r, y) => [sin(a) * r, y, cos(a) * r];
  const shapes = [
    hoop('iron', [0, 11, 0], 22, 1.25, 'y', { h: 1.5 }), hoop('iron', [0, 19, 0], 12, 1, 'y', { h: 1.3 }), lathe('iron', [0, 40, 0], [[0, 1.2], [6, 1.4], [8, 3], [10, 1.6], [20, 1.8], [24, 4.4], [28, 5], [32, 2.6], [40, 0.3]], 'y'),
    ell('gem', [0, 26, 0], [2.6, 3, 2.6], { hard: true }),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    shapes.push(...candle(...at(a, 22, 12.4), 7, 1.5));
    if (i % 2) continue;
    shapes.push(path('iron', [at(a, 3, 9), at(a, 12, 7.4), at(a, 22, 11)], 0.95, 0.9, { hard: true }), path('iron', [at(a, 22, 12), at(a, 11, 25), at(a, 1, 38)], 0.5, 0.5, { hard: true }), ell('crystal', at(a, 17, 5.6), [0.9, 2.2, 0.9], { hard: true }));
    shapes.push(...candle(...at(a + TAU / 24, 12, 20.2), 5.4, 1.3));
  }
  return carveForm({ K: 1.5, pivot: [0, 0, 0], box: [-26, 26, 0, 41, -26, 26], shapes, core: IRON[1], paint: propPaint });
});
/** One of her brood: no bigger than a dog, with its candle lit. */
export const broodling = () => prop('broodling', () => {
  const shapes = [ell('lac', [0, 5.4, 1.6], [2.7, 2.2, 3]), ell('lac', [0, 6.8, -4.4], [3.9, 3.5, 4.4]), ell('gem', [1.1, 6.2, 4.4], 0.75, { hard: true }), ell('gem', [-1.1, 6.2, 4.4], 0.75, { hard: true }), ell('wax', [0, 9.8, -4.4], [2.9, 1.1, 3.1], { hard: true }), ...candle(0, 9.6, -4.4, 5, 1.35)];
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
    const z = 3 - i * 1.7;
    const fz = [8.6, 3.4, -3, -9][i];
    shapes.push(path('lac', [[s * 1.8, 5.6, z], [s * 6, 10, z + (fz - z) * 0.45], [s * (i % 3 ? 10.4 : 8.6), 0.4, fz]], 0.72, 0.36, { hard: true }));
  }
  return carveForm({ K: 1.6, pivot: [0, 0, 0], box: [-12, 12, 0, 23, -11, 11], shapes, blend: 1.6, core: LACQUER[1], paint: propPaint });
});
let line = null;
/** A metre of thread, hung from its top. */
export function thread() {
  line ||= new THREE.Mesh(new THREE.BoxGeometry(0.035, 1, 0.035).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xf0e8dc, transparent: true, opacity: 0.75 }));
  return line.clone();
}
