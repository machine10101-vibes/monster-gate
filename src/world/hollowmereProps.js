import { blackSun } from '../entities/courtModel.js';
import { both, ell, hoop, links, path, slab, toneAt, vnoise } from '../entities/giantForm.js';
import {
  BLOOD_LIT, CANDLE, COATS, FLAME, RAMP, ashlar, boards, candle, cloth, cut, glow, grain, h1, kept, lancet, less, make, mod, post, rod, skull, tone, turned,
} from './propKit.js';

/**
 * What stands in Castle Hollowmere (src/world/hollowmere.js) and on the Drowned Road above it: a duke's castle that went
 * down into its own lake with the candles lit. Carved with src/world/propKit.js: a unit is a metre, y 0 the floor, and
 * what stands against a wall has its back to -z.
 */

const TAU = Math.PI * 2;
const around = (n, fn, a0 = 0) => Array.from({ length: n }, (_, k) => fn(Math.cos(a0 + (k / n) * TAU), Math.sin(a0 + (k / n) * TAU), k)).flat();
/** The Duke's sign, a sun gone black in a ring of its own rays, in gold on `ground`. */
const sign = (u, v, r, ground) => (blackSun(u, v, r) ? RAMP.gold[4] : ground);

/* ------------------------------------------------------------ the fabric of the castle ------------------------------------------------------------ */

/** A clustered pillar: four shafts round a core, its capital cut in leaves. `broken` > 0 snaps it off at that height. */
export function buildPillar(seed, tall = 9, broken = 0) {
  const top = tall - 1.5;
  const shapes = [
    cut('foot', [0, 0.26, 0], [1.2, 0.28, 1.2]), turned('ring', [0, 0.5, 0], [[0, 1.12], [0.26, 1.12], [0.42, 0.94], [0.6, 0.98]]), post('shaft', [0, 0, 0], top + 0.2, 0.62),
    ...around(4, (c, s) => [post('shaft', [c * 0.62, 0.4, s * 0.62], top - 0.2, 0.3), ...[0.42, 0.72].map((k) => hoop('ring', [c * 0.62, tall * k, s * 0.62], 0.3, 0.09))], Math.PI / 4),
    turned('leaf', [0, top - 0.1, 0], [[0, 0.86], [0.3, 0.98], [0.7, 0.96], [1.1, 1.24]]), cut('foot', [0, tall - 0.24, 0], [1.24, 0.26, 1.24]),
  ];
  const snap = (x, y, z) => y - broken - (vnoise(x * 2.4, 0, z * 2.4, seed) - 0.5) * 2.2;
  return make({
    K: 8, box: [-1.4, 1.4, 0, (broken ? broken + 1.4 : tall) + 0.1, -1.4, 1.4], shapes: broken ? shapes.map((s) => kept(s, snap)) : shapes,
    foot: (q) => ashlar(q, RAMP.stone, { course: 9, wide: 9, more: 0.06 }),
    shaft: (q) => (mod(q.y, 1.5) < 0.07 ? RAMP.stone[0] : q.y < 1.4 + grain(q, 1.4, seed) * 2 ? tone(q, RAMP.moss, -0.04, { size: 3 }) : tone(q, RAMP.stone, 0.08)),
    ring: (q) => tone(q, RAMP.stone, 0.18), leaf: (q) => (Math.abs(mod(Math.atan2(q.x, q.z) * 2.546, 2) - 1) > 0.2 + (q.y - top) * 0.5 ? tone(q, RAMP.stone, 0.2) : RAMP.stone[1]),
  });
}

/** A buttress against a wall, stepped back twice, a niche in it with a candle or a little saint. */
export function buildButtress(seed, tall = 6.4) {
  const shapes = [
    cut('stone', [0, tall * 0.2, 0.1], [0.92, tall * 0.2, 0.66]), cut('stone', [0, tall * 0.36, 0], [0.74, tall * 0.36, 0.52]), cut('stone', [0, tall / 2, -0.12], [0.56, tall / 2, 0.36]),
    slab('cap', [0, tall * 0.4 + 0.06, 0.12], [0.98, 0.1, 0.7], 0.04), slab('cap', [0, tall * 0.72 + 0.05, 0], [0.8, 0.1, 0.56], 0.04), slab('cap', [0, tall, -0.1], [0.66, 0.14, 0.44], 0.04),
  ].map((s) => less(s, { d: (x, y, z) => Math.max(lancet(x, y - tall * 0.45, 0.3, 1.2), tall * 0.45 - y, 0.2 - z) }));
  const y = tall * 0.45;
  shapes.push(...(seed % 2 ? [...candle([-0.12, y, 0.3], 0.3), ...candle([0.12, y, 0.34], 0.18)] : [turned('saint', [0, y, 0.34], [[0, 0.18], [0.5, 0.12], [0.62, 0.14]]), ell('saint', [0, y + 0.76, 0.34], 0.12)]));
  return make({ K: 10, box: [-1.1, 1.1, 0, tall + 0.2, -0.55, 0.9], shapes, cap: (q) => tone(q, RAMP.stone, 0.12), saint: COATS.bone });
}

/** What the panes of a window show, at (u, v) from the middle of it; 0 where it is lead. */
function pane(kind, u, v) {
  if (Math.abs(mod(u + v * 0.6, 0.44) - 0.22) < 0.028 || Math.abs(mod(u - v * 0.6, 0.44) - 0.22) < 0.028) return 0;
  const bit = h1(Math.floor((u + v * 0.6) / 0.44), Math.floor((u - v * 0.6) / 0.44), kind);
  const d = Math.hypot(u, v - 1.1);
  if (d < 0.62) return blackSun(u, v - 1.1, 0.6) ? glow(0xffe0a0) : d < 0.3 ? 0x08070c : glow(0x7a1022);
  if (kind % 3 === 0) return glow([0x2a4a9a, 0x3c68c0, 0x6a9ae0, 0x24386e][Math.floor(bit * 4)]);
  if (kind % 3 === 1) return glow([0x7a1024, 0xa81a30, 0xd8404a, 0x4c0a1c][Math.floor(bit * 4)]);
  return glow([0x5a2a8a, 0x8048b8, 0xb06a30, 0x3a1c60][Math.floor(bit * 4)]);
}
/** A window of leaded glass, whatever is lit behind it still lit: `w` half its width, `tall` to its point. */
export function buildWindow(seed, w = 1.1, tall = 5.4) {
  const arch = (k) => ({ d: (x, y) => lancet(x, y - 0.5, w + k, tall - 0.5 + k) });
  const frame = less(kept(cut('frame', [0, tall / 2 + 0.2, 0], [w + 0.5, tall / 2 + 0.7, 0.32]), (x, y) => arch(0.38).d(x, y)), { d: (x, y, z) => Math.max(arch(0).d(x, y), 0.5 - y, 0.06 - z) });
  const shapes = [
    frame, { tag: 'glass', hard: true, d: (x, y, z) => Math.max(arch(0.02).d(x, y), 0.5 - y, Math.abs(z - 0.06) - 0.08) },
    kept(cut('bar', [0, tall / 2, 0.16], [0.07, tall / 2, 0.1]), (x, y) => Math.max(arch(0).d(x, y), y - tall * 0.5)), cut('sill', [0, 0.36, 0.2], [w + 0.6, 0.18, 0.5]),
    hoop('bar', [0, tall * 0.62, 0.16], w * 0.62, 0.08, 'z'),
  ];
  return make({
    K: 11, box: [-w - 0.7, w + 0.7, 0, tall + 0.6, -0.35, 0.75], shapes, bar: (q) => tone(q, RAMP.stone, 0.12), sill: (q) => (q.nz > 0.4 && grain(q, 3, seed) > 0.2 ? RAMP.moss[2] : tone(q, RAMP.stone, 0.1)),
    frame: (q) => ashlar(q, RAMP.stone, { course: 0.6, wide: 9, more: 0.1, damp: 0 }), glass: (q) => pane(seed, q.x / w, (q.y - tall * 0.42) / w) || 0x0b0c12,
  });
}

/** The Duke's banner, hung from y 0: velvet gone at the hem, a black sun on it in gold. */
export function buildBanner(seed) {
  const long = 3.8 + h1(1, seed) * 1.2;
  const ramp = seed % 2 ? RAMP.velvet : RAMP.purple;
  const hem = (x) => -long + Math.abs(x) * 0.7 + vnoise(x * 3, seed, 0, 1231) * 0.9;
  const shapes = [
    { tag: 'cloth', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 0.94, y, hem(x) - y, Math.abs(z - 0.24 - Math.sin(x * 4 + y * 0.8) * 0.07) - 0.06) },
    rod('gold', [-1.2, 0, 0.24], [1.2, 0, 0.24], 0.07), ...both((k) => ell('gold', [k * 1.24, 0, 0.24], 0.14, { hard: true })),
  ];
  return make({ K: 12, box: [-1.45, 1.45, -long, 0.2, 0, 0.55], shapes, cloth: (q) => (vnoise(q.x * 4, q.y * 3, seed, 1232) > 0.9 ? 0 : Math.abs(Math.abs(q.x) - 0.8) < 0.05 ? RAMP.gold[3] : sign(q.x, q.y + 1.5, 0.6, cloth(q, ramp))) });
}

/** An iron stand of candles as tall as a man, thick with old wax. The light of it is laid apart. */
export function buildCandles(seed, n = 7) {
  const shapes = [...around(3, (c, s) => path('iron', [[0, 0.5, 0], [c * 0.3, 0.2, s * 0.3], [c * 0.56, 0.03, s * 0.56]], 0.06, 0.05, { hard: true }), 0.4), turned('iron', [0, 0.3, 0], [[0, 0.06], [0.7, 0.05], [0.74, 0.13], [0.84, 0.13], [0.9, 0.05], [1.5, 0.05]]), hoop('iron', [0, 1.8, 0], 0.55, 0.055), turned('wax', [0, 1.74, 0], [[0, 0.1], [0.1, 0.22], [0.2, 0.12]]), ...candle([0, 1.86, 0], 0.46, 0.08)];
  for (const [c, s, k] of Array.from({ length: n - 1 }, (_, i) => [Math.cos((i / (n - 1)) * TAU), Math.sin((i / (n - 1)) * TAU), i])) {
    shapes.push(rod('iron', [0, 1.6, 0], [c * 0.55, 1.78, s * 0.55], 0.035), ell('wax', [c * 0.55, 1.8, s * 0.55], [0.12, 0.09, 0.12], { hard: true }), rod('wax', [c * 0.58, 1.78, s * 0.58], [c * 0.6, 1.4 + h1(k, seed) * 0.24, s * 0.6], 0.04, 0.015));
    if (h1(k, seed, 1) > 0.2) shapes.push(...candle([c * 0.55, 1.82, s * 0.55], 0.16 + h1(k, seed, 2) * 0.28));
  }
  return make({ K: 16, box: [-0.72, 0.72, 0, 2.7, -0.72, 0.72], shapes });
}

/** Two candles on an iron arm out of a wall, and the soot over them. Its back to -z at y 0. */
export const buildSconce = () => make({
  K: 16, box: [-0.6, 0.6, -0.4, 1, 0, 0.7], shapes: [slab('iron', [0, 0.1, 0.05], [0.16, 0.34, 0.05], 0.05), hoop('gold', [0, 0.1, 0.1], 0.14, 0.03, 'z'), ...both((k) => [path('iron', [[0, -0.1, 0.1], [k * 0.2, -0.24, 0.36], [k * 0.36, 0.02, 0.4]], 0.06, 0.055, { hard: true }), ell('wax', [k * 0.36, 0.06, 0.4], [0.13, 0.07, 0.13], { hard: true }), ...candle([k * 0.36, 0.08, 0.4], 0.3 + k * 0.06)])],
});

/** A great wheel of candles that came down from the roof and was left where it fell, some of it still lit. */
export function buildFallenWheel(seed) {
  const tilt = (p) => [p[0], p[1] + p[0] * 0.24 + 0.4, p[2]];
  const shapes = [ell('iron', tilt([0, 0, 0]), [0.24, 0.3, 0.24]), ...links('iron', tilt([0.1, 0.2, 0]), [-1.4, 0.08, 1.3], 0.2, 0.09)];
  for (let k = 0; k < 24; k++) {
    const [a, b] = [(k / 24) * TAU, ((k + 1) / 24) * TAU];
    shapes.push(rod('iron', tilt([Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7]), tilt([Math.cos(b) * 1.7, 0, Math.sin(b) * 1.7]), 0.09));
    if (k % 6 === 0) shapes.push(rod('iron', tilt([0, 0, 0]), tilt([Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7]), 0.07));
    if (k % 3 === 1) shapes.push(ell('wax', tilt([Math.cos(a) * 1.7, 0.1, Math.sin(a) * 1.7]), [0.15, 0.1, 0.15]), ...(h1(k, seed) > 0.4 ? candle(tilt([Math.cos(a) * 1.7, 0.12, Math.sin(a) * 1.7]), 0.2) : []));
  }
  return make({ K: 11, box: [-2, 2, 0, 1.6, -2, 2], shapes });
}

/** Blocks and broken mouldings off the roof. */
export function buildRubble(seed, w = 1.5) {
  const shapes = [];
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4 + h1(k, seed);
    const o = w * Math.sqrt(k / 11) * 0.95;
    const s = 0.16 + h1(k, seed, 1) * 0.3 * (1.3 - k / 14);
    shapes.push(slab(k % 4 ? 'block' : 'pale', [Math.cos(a) * o, s * 0.7 + (k < 3 ? 0.3 : 0), Math.sin(a) * o], [s * 1.4, s, s * 1.1], 0.05, { rot: [h1(k, seed, 2) - 0.5, a, h1(k, seed, 3) * 0.8 - 0.4] }));
  }
  return make({ K: 11, box: [-w - 0.7, w + 0.7, 0, 1.5, -w - 0.7, w + 0.7], shapes, pale: (q) => tone(q, RAMP.stone, 0.2), block: (q) => (q.ny > 0.6 && grain(q, 2.4, seed) > 0.1 ? tone(q, RAMP.moss) : tone(q, RAMP.stone)) });
}

/** Candle stubs, broken plate and bones about a floor, flat enough to walk over. */
export function buildScraps(seed) {
  const shapes = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + h1(k, seed);
    const o = 0.2 + h1(k, seed, 1) * 0.9;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const t = h1(k, seed, 2) * 6;
    if (k % 3 === 0) shapes.push(rod('bone', [x, 0.04, z], [x + Math.cos(t) * 0.3, 0.05, z + Math.sin(t) * 0.3], 0.05));
    else if (k % 3 === 1) shapes.push(ell('plate', [x, 0.02, z], [0.16, 0.04, 0.13], { hard: true }));
    else shapes.push(ell('wax', [x, 0.03, z], [0.1, 0.06, 0.09], { hard: true }));
  }
  return make({ K: 16, box: [-1.4, 1.4, 0, 0.14, -1.4, 1.4], shapes, plate: (q) => (q.ny > 0.5 && h1(Math.floor(q.x * 8), Math.floor(q.z * 8), seed) > 0.7 ? 0x3a5a9a : RAMP.linen[4]) });
}

/* ------------------------------------------------------------ the Lychyard and the crypts ------------------------------------------------------------ */

/** A headstone: a slab, a cross, a ringed cross, a needle, or the stump of one. What was cut in it has worn. */
export function buildHeadstone(seed) {
  const kind = seed % 5;
  const body = kind === 0 ? [{ tag: 'slab', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 0.52, y - 1.7, Math.hypot(x, Math.max(0, y - 1.18)) - 0.52, -y, Math.abs(z) - 0.13) }]
    : kind < 3 ? [cut('slab', [0, 0.95, 0], [0.17, 0.95, 0.13]), cut('slab', [0, 1.3, 0], [0.56, 0.16, 0.13]), ...(kind === 2 ? [hoop('slab', [0, 1.3, 0], 0.38, 0.08, 'z')] : [])]
      : kind === 3 ? [{ tag: 'slab', hard: true, d: (x, y, z) => Math.max(Math.max(Math.abs(x), Math.abs(z)) - 0.3 + y * 0.07, y - 2.6 + Math.max(Math.abs(x), Math.abs(z)) * 1.4, -y) }]
        : [{ tag: 'slab', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 0.5, y - 0.8 - x * 0.7 - vnoise(x * 4, 0, z, seed) * 0.3, -y, Math.abs(z) - 0.14) }];
  const lean = (h1(2, seed) - 0.5) * 0.2;
  const shapes = [...body.map((s) => ({ ...s, d: (x, y, z) => s.d(x - y * lean, y, z) })), cut('slab', [0, 0.08, 0], [0.62, 0.12, 0.3]), ell('earth', [0, -0.06, 0.8], [0.62, 0.3, 1])];
  return make({ K: 13, box: [-0.9, 0.9, 0, 2.7, -0.5, 1.8], shapes, blend: 0.05, slab: (q) => (kind === 0 && q.nz > 0.5 && q.y > 0.6 && q.y < 1.3 && Math.abs(q.x) < 0.36 && mod(q.y, 0.17) < 0.06 && h1(Math.floor(q.x * 13), Math.floor(q.y / 0.17), seed) > 0.3 ? RAMP.stone[0] : grain(q, 2.2, seed) > 0.18 ? tone(q, RAMP.moss) : tone(q, RAMP.stone, 0.1)) });
}

/** A house for the dead: a pitched roof on two columns, an iron door ajar, light under it. Its back to -z. */
export function buildMausoleum(seed) {
  const roof = { tag: 'roof', hard: true, d: (x, y, z) => Math.max(y - 5.3 + Math.abs(x) * 0.72, 3.4 - y, Math.abs(z) - 1.7, Math.abs(x) - 2.5) };
  const door = { d: (x, y, z) => Math.max(lancet(x, y, 0.75, 2.7), 0.7 - z) };
  const shapes = [
    less(cut('stone', [0, 1.8, -0.2], [2, 1.8, 1.3]), door), roof, cut('stone', [0, 0.16, 0.3], [2.6, 0.18, 1.8]), cut('trim', [0, 3.42, 0.1], [2.4, 0.18, 1.6]),
    ...both((k) => [post('column', [k * 1.6, 0.3, 1.35], 3, 0.24), cut('trim', [k * 1.6, 0.44, 1.35], [0.34, 0.14, 0.34]), cut('trim', [k * 1.6, 3.2, 1.35], [0.34, 0.12, 0.34])]),
    cut('iron', [-0.36, 1.2, 1.02], [0.4, 1.2, 0.05], { rot: [0, 0.5, 0] }), cut('trim', [0, 5.7, 0.9], [0.09, 0.6, 0.09]), cut('trim', [0, 5.86, 0.9], [0.32, 0.09, 0.09]), { tag: 'deep', hard: true, d: (x, y, z) => Math.max(lancet(x, y, 0.75, 2.7), Math.abs(z - 0.72) - 0.05) },
  ];
  return make({
    K: 8, box: [-2.8, 2.8, 0, 6.4, -1.9, 2.3], shapes, trim: (q) => tone(q, RAMP.stone, 0.16), column: (q) => tone(q, RAMP.stone, 0.12), deep: (q) => (q.y < 1 + grain(q, 2, seed) ? glow(0x2c8a78) : 0x07100f),
    roof: (q) => (q.nz > 0.6 && Math.abs(q.x) < 1.2 && q.y > 3.7 ? sign(q.x, q.y - 4.24, 0.42, tone(q, RAMP.stone, 0.06)) : mod(q.y, 0.34) < 0.08 ? RAMP.slate[0] : grain(q, 1.6, seed) > 0.24 ? tone(q, RAMP.moss) : tone(q, RAMP.slate, 0.08)),
  });
}

/** A tree that never had a spring again, a lamp and a crow or two in it. */
export function buildDeadTree(seed, tall = 6) {
  const shapes = [ell('bark', [0, 0, 0], [0.7, 0.4, 0.7])];
  const tips = [];
  const grow = (p, a, up, len, r, k) => {
    const q = [p[0] + Math.cos(a) * len * (1 - up), p[1] + len * up, p[2] + Math.sin(a) * len * (1 - up)];
    const m = [(p[0] + q[0]) / 2 + (h1(k, seed) - 0.5) * len * 0.3, (p[1] + q[1]) / 2 + len * 0.06, (p[2] + q[2]) / 2 + (h1(k, seed, 1) - 0.5) * len * 0.3];
    shapes.push(path('bark', [p, m, q], r, r * 0.62, { hard: r < 0.2 }));
    if (r < 0.11) {
      tips.push(q);
      return;
    }
    const n = r > 0.3 ? 4 : 2;
    for (let i = 0; i < n; i++) grow(q, a + (i / n) * 6.28 + h1(k, seed, 2 + i) * 1.2 - 0.6, n > 2 ? 0.36 + h1(k, seed, 5 + i) * 0.3 : 0.2 + h1(k, seed, 5 + i) * 0.5, len * (n > 2 ? 0.8 : 0.62), r * 0.6, k * 5 + i + 1);
  };
  grow([0, 0, 0], h1(0, seed) * 6, 0.96, tall * 0.42, 0.42, 1);
  for (let k = 0; k < 5; k++) shapes.push(path('bark', [[0, 0.3, 0], [Math.cos(k * 1.3) * 0.7, 0.2, Math.sin(k * 1.3) * 0.7], [Math.cos(k * 1.3) * 1.4, -0.05, Math.sin(k * 1.3) * 1.4]], 0.24, 0.08));
  const [lx, ly, lz] = tips.reduce((a, b) => (b[1] < a[1] ? b : a));
  shapes.push(rod('iron', [lx, ly + 0.05, lz], [lx, ly - 0.7, lz], 0.06), slab('iron', [lx, ly - 0.74, lz], [0.2, 0.06, 0.2]), slab('lantern', [lx, ly - 0.98, lz], [0.16, 0.2, 0.16], 0.02), slab('iron', [lx, ly - 1.2, lz], [0.18, 0.06, 0.18]));
  const [cx, cy, cz] = tips.reduce((a, b) => (b[1] > a[1] ? b : a));
  shapes.push(ell('crow', [cx, cy + 0.2, cz], [0.15, 0.17, 0.3]), ell('crow', [cx, cy + 0.4, cz + 0.2], [0.12, 0.12, 0.18]));
  return make({ K: 9, box: [-3, 3, 0, tall + 0.8, -3, 3], shapes, blend: 0.3, lantern: () => FLAME, crow: () => 0x0c0c12 });
}

/** Three metres of iron railing, a spear on every bar; one or two are missing. */
export function buildRailing(seed, half = 1.5) {
  const shapes = [cut('stone', [0, 0.14, 0], [half, 0.16, 0.2]), rod('iron', [-half, 0.6, 0], [half, 0.6, 0], 0.045), rod('iron', [-half, 1.6, 0], [half, 1.6, 0], 0.045)];
  for (let x = -half + 0.14; x < half; x += 0.32) if (h1(Math.round(x * 10), seed) > 0.14) shapes.push(rod('iron', [x, 0.2, 0], [x, 1.8, 0], 0.045), path('iron', [[x, 1.76, 0], [x, 1.88, 0], [x, 2.1, 0]], 0.09, 0.02, { hard: true }));
  return make({ K: 14, box: [-half - 0.1, half + 0.1, 0, 2.2, -0.25, 0.25], shapes });
}

/** A grave somebody has come out of: the earth thrown back, the lid split, a spade standing in the heap. */
export function buildOpenGrave(seed) {
  const pit = { d: (x, y, z) => Math.max(Math.abs(x) - 0.5, Math.abs(z) - 1.1) };
  const shapes = [
    less({ tag: 'earth', hard: false, d: (x, y, z) => Math.max(Math.hypot(x / 1.1, z / 1.8, (y + 0.1) / 0.5) - 1 + grain({ x, y, z }, 2, seed) * 0.3, -y) * 0.6 }, pit), ell('earth', [1.5, 0, 0.3], [0.7, 0.8, 1.2]), cut('deep', [0, 0.02, 0], [0.5, 0.04, 1.1]),
    cut('wood', [-0.1, 0.12, 0.1], [0.42, 0.1, 0.9], { rot: [0.1, 0.1, 0.2] }), cut('wood', [-1, 0.5, -0.4], [0.4, 0.05, 0.8], { rot: [0.1, 0.4, 0.9] }), rod('beam', [1.4, 0.6, 0.4], [1.1, 2, 0.2], 0.05), rod('beam', [0.94, 2, 0.2], [1.26, 2.02, 0.2], 0.05), cut('steel', [1.46, 0.6, 0.42], [0.17, 0.24, 0.04]),
    ...skull(1.9, 0.5, 0.9, 0.34, 0.6),
  ];
  return make({ K: 11, box: [-1.7, 2.4, 0, 2.2, -1.9, 1.9], shapes, blend: 0.3, wood: (q) => boards(q, RAMP.wood, { axis: 'z', wide: 0.2 }), deep: () => 0x050507 });
}

/** A chest tomb, whoever is in it lying on the lid in stone, hands on the sword. */
export function buildTomb(seed) {
  const lady = seed % 2 === 0;
  const shapes = [
    cut('foot', [0, 0.12, 0], [1.02, 0.14, 1.72]), cut('side', [0, 0.62, 0], [0.82, 0.42, 1.5]), cut('foot', [0, 1.08, 0], [0.98, 0.1, 1.68]), slab('pillow', [0, 1.26, -1.2], [0.42, 0.12, 0.26], 0.08),
    ell('figure', [0, 1.5, -1.16], [0.2, 0.22, 0.25]), ell('figure', [0, 1.36, -0.5], [0.42, 0.26, 0.46]), ell('figure', [0, 1.32, 0.4], [lady ? 0.42 : 0.32, 0.22, 1]), ...both((k) => [path('figure', [[k * 0.38, 1.44, -0.76], [k * 0.44, 1.46, -0.3], [k * 0.08, 1.6, -0.24]], 0.12, 0.1), ell('figure', [k * 0.14, 1.36, 1.34], [0.11, 0.2, 0.14])]),
    ...(lady ? [ell('rose', [0, 1.66, -0.2], 0.12, { hard: true })] : [rod('steel', [0, 1.62, -0.4], [0, 1.52, 0.9], 0.06, 0.03), rod('steel', [-0.2, 1.62, -0.22], [0.2, 1.62, -0.22], 0.045)]),
  ];
  return make({
    K: 12, box: [-1.1, 1.1, 0, 1.9, -1.8, 1.8], shapes, blend: 0.18, foot: (q) => tone(q, RAMP.stone, 0.12), pillow: (q) => tone(q, RAMP.marble), figure: (q) => tone(q, RAMP.marble, 0.02, { size: 2 }), rose: () => RAMP.velvet[4],
    side: (q) => { const u = Math.abs(q.nx) > 0.5 ? q.z : q.x; const p = mod(u, 0.5) - 0.25; return lancet(p, q.y - 0.3, 0.17, 0.62) < 0 && q.y > 0.3 ? (Math.abs(p) < 0.07 && q.y < 0.74 ? RAMP.stone[4] : RAMP.stone[0]) : tone(q, RAMP.stone); },
  });
}

/** Shelves let into a wall, the poor of the castle put away on them. Its back to -z. */
export function buildBoneShelf(seed) {
  const shapes = [cut('stone', [0, 1.7, -0.2], [1.7, 1.7, 0.3]), ...both((k) => cut('trim', [k * 1.6, 1.7, 0.25], [0.18, 1.8, 0.4])), ...[0.06, 1.12, 2.18, 3.4].map((y) => cut('trim', [0, y, 0.2], [1.7, 0.1, 0.46]))];
  for (let row = 0; row < 3; row++) {
    const y = 0.16 + row * 1.06;
    if (h1(row, seed) > 0.62) {
      shapes.push(ell('shroud', [0, y + 0.26, 0.2], [1.2, 0.26, 0.3]), ell('shroud', [-1.1, y + 0.32, 0.24], [0.24, 0.24, 0.24]), ...[-0.6, 0, 0.6].map((x) => hoop('rag', [x, y + 0.26, 0.2], 0.28, 0.035, 'x')));
      continue;
    }
    for (let k = 0; k < 6; k++) shapes.push(...skull(-1.2 + k * 0.48, y + (k % 2 ? 0.02 : 0), 0.3, 0.42, (h1(k, seed, row) - 0.5) * 0.8), rod('bone', [-1.2 + k * 0.46, y + 0.5, 0.05], [-1.2 + k * 0.46, y + 0.52, 0.6], 0.07));
  }
  return make({ K: 11, box: [-1.9, 1.9, 0, 3.6, -0.5, 0.8], shapes, trim: (q) => tone(q, RAMP.stone, 0.1), shroud: (q) => cloth(q, RAMP.linen, -0.1, 1), stone: () => RAMP.slate[0] });
}

/** The Duke's black coach, the one that carried the sun away, sunk to its axles. `long` along x. */
export function buildCoach() {
  const wheel = (x, z, r) => [hoop('beam', [x, r - 0.25, z], r, 0.08, 'z'), ell('gold', [x, r - 0.25, z], [0.14, 0.14, 0.16], { hard: true }), ...around(8, (c, s) => rod('beam', [x, r - 0.25, z], [x + c * r, r - 0.25 + s * r, z], 0.04))];
  const shapes = [
    { tag: 'body', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 1.35 - (y - 1) * 0.12, Math.abs(z) - 0.86, 0.9 - y, y - 2.7) }, slab('roof', [0, 2.8, 0], [1.7, 0.14, 1.02], 0.06), slab('roof', [0, 3, 0], [1.2, 0.14, 0.7], 0.08), cut('beam', [-0.2, 0.74, 0], [2.4, 0.1, 0.3]), slab('velvet', [-2, 1.34, 0], [0.4, 0.14, 0.7], 0.06), cut('body', [-1.8, 1, 0], [0.56, 0.2, 0.74]),
    ...wheel(1.3, 1.02, 0.86), ...wheel(1.3, -1.02, 0.86), ...wheel(-1.6, 1.02, 0.64), ...wheel(-1.6, -1.02, 0.64), rod('beam', [-2.3, 0.7, 0], [-4.4, 0.24, 0.2], 0.08),
    ...both((k) => [...[-1.3, 1.3].map((x) => post('gold', [x, 2.9, k * 0.8], 0.6, 0.05)), ...[-1.3, 1.3].map((x) => ell('velvet', [x, 3.6, k * 0.8], [0.13, 0.2, 0.13], { hard: true })), slab('lamp', [-1.52, 2.1, k * 0.98], [0.1, 0.2, 0.1], 0.02)]),
  ];
  return make({
    K: 11, box: [-4.6, 2.4, 0, 3.9, -1.3, 1.3], shapes, roof: (q) => tone(q, RAMP.jet, 0.1, { rough: 0.2 }), lamp: () => FLAME,
    body: (q) => (Math.abs(q.nz) > 0.5 && Math.abs(q.x - 0.1) < 1 && q.y > 1.7 && q.y < 2.5 ? (Math.abs(q.x - 0.1) > 0.92 || q.y < 1.78 || q.y > 2.42 ? RAMP.gold[3] : RAMP.velvet[2]) : Math.abs(q.nz) > 0.5 && blackSun(q.x - 0.1, q.y - 1.3, 0.3) ? RAMP.gold[4] : tone(q, RAMP.jet, 0.06, { rough: 0.2 })),
  });
}

/* ------------------------------------------------------------ the maze ------------------------------------------------------------ */

const leafy = (q, seed) => (grain(q, 5, seed) > 0.36 ? (h1(Math.floor(q.x * 5), Math.floor(q.y * 5), Math.floor(q.z * 5)) > 0.6 ? RAMP.velvet[4] : RAMP.velvet[2]) : tone(q, RAMP.moss, -0.08 + (q.crease > 0.9 ? -0.1 : 0), { size: 5, rough: 0.7 }));
/** A bush of black roses, thorns as long as fingers. */
export function buildRoseBush(seed, w = 0.8) {
  const shapes = [];
  for (let k = 0; k < 7; k++) shapes.push(ell('leafy', [Math.cos(k * 2.4) * w * 0.5, 0.3 + (k % 3) * 0.32, Math.sin(k * 2.4) * w * 0.5], w * (0.5 + h1(k, seed) * 0.2)));
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + h1(k, seed, 1); shapes.push(path('thorn', [[Math.cos(a) * w * 0.6, 0.3, Math.sin(a) * w * 0.6], [Math.cos(a) * w * 1.3, 0.9, Math.sin(a) * w * 1.3], [Math.cos(a + 0.6) * w * 1.1, 1.4, Math.sin(a + 0.6) * w * 1.1]], 0.07, 0.03, { hard: true }), ell('rose', [Math.cos(a) * w * 0.95, 0.8 + (k % 2) * 0.4, Math.sin(a) * w * 0.95], 0.17, { hard: true })); }
  return make({ K: 11, box: [-w * 1.6, w * 1.6, 0, 1.7, -w * 1.6, w * 1.6], shapes, blend: 0.2, leafy: (q) => tone(q, RAMP.moss, -0.1, { size: 5, rough: 0.8 }), thorn: (q) => tone(q, RAMP.bark, -0.1), rose: (q) => toneAt(RAMP.velvet, 0.3 + q.ny * 0.3 + (mod(Math.atan2(q.x, q.z) * 4, 1) < 0.4 ? 0.2 : 0)) });
}
/** Hedge cut into the shape of something, and nobody to say who still cuts it: a hound, a knight or a spire. */
export function buildTopiary(seed) {
  const kind = seed % 3;
  const shapes = [cut('stone', [0, 0.3, 0], [0.9, 0.32, 0.9])];
  if (kind === 0) shapes.push(ell('leafy', [0, 1.7, -0.2], [0.5, 0.55, 1]), ell('leafy', [0, 2.2, 0.8], [0.36, 0.4, 0.5]), ell('leafy', [0, 2.1, 1.2], [0.2, 0.18, 0.34]), ...both((k) => [path('leafy', [[k * 0.3, 1.6, 0.5], [k * 0.34, 0.6, 0.6]], 0.2, 0.16), path('leafy', [[k * 0.3, 1.6, -0.8], [k * 0.36, 0.6, -0.7]], 0.24, 0.16), ell('leafy', [k * 0.26, 2.6, 0.7], [0.1, 0.24, 0.1]), ell('ember', [k * 0.18, 2.3, 1.16], 0.07, { hard: true })]), path('leafy', [[0, 1.9, -1.1], [0, 2.6, -1.4]], 0.14, 0.08));
  else if (kind === 1) shapes.push(turned('leafy', [0, 0.6, 0], [[0, 0.62], [1.2, 0.44], [2, 0.6], [2.3, 0.3]]), ell('leafy', [0, 3.2, 0], [0.32, 0.4, 0.34]), ...both((k) => path('leafy', [[k * 0.56, 2.5, 0], [k * 0.8, 1.9, 0.2], [k * 0.24, 1.7, 0.6]], 0.2, 0.15)), rod('bark', [0.1, 0.6, 0.66], [0.1, 3.6, 0.66], 0.07), ...both((k) => ell('ember', [k * 0.13, 3.24, 0.3], 0.06, { hard: true })));
  else shapes.push(...[0, 1, 2, 3].map((k) => ell('leafy', [0, 1.1 + k * 0.8, 0], [0.8 - k * 0.18, 0.46, 0.8 - k * 0.18])), rod('bark', [0, 0.5, 0], [0, 3.6, 0], 0.12), ell('rose', [0, 4, 0], 0.22, { hard: true }));
  return make({ K: 10, box: [-1.2, 1.2, 0, 4.4, -1.6, 1.7], shapes, blend: 0.25, leafy: (q) => leafy(q, seed), rose: () => RAMP.velvet[4] });
}
/** The fountain at the heart of the maze: three basins, a lady over them with her hands to her face. What runs is laid apart. */
export function buildFountain() {
  const shapes = [
    turned('basin', [0, 0, 0], [[0, 3], [0.7, 3.1], [0.86, 3.2]], { wall: 0.4 }), turned('pool', [0, 0, 0], [[0, 2.8], [0.56, 2.8]]), turned('marble', [0, 0, 0], [[0, 0.8], [0.6, 0.5], [1.6, 0.36], [1.9, 0.6]]), turned('basin', [0, 1.8, 0], [[0, 0.6], [0.3, 1.3], [0.5, 1.46]], { wall: 0.2 }), turned('pool', [0, 1.8, 0], [[0, 0.4], [0.34, 1.26]]),
    ...mourner([0, 2.1, 0], 1.15),
    ...around(8, (c, s) => cut('basin', [c * 3.1, 0.4, s * 3.1], [0.2, 0.46, 0.2])),
  ];
  return make({ K: 9, box: [-3.4, 3.4, 0, 5.1, -3.4, 3.4], shapes, blend: 0.16, basin: (q) => (q.y < 0.7 && grain(q, 2, 7) > 0.05 ? tone(q, RAMP.moss) : tone(q, RAMP.stone, 0.14)), pool: (q) => (q.ny > 0.5 ? toneAt(RAMP.velvet, 0.3 + grain(q, 2, 8) * 0.6) : RAMP.stone[1]) });
}
/** A mourner in marble `s` times life, her veil down and her face in her hands. */
function mourner([x, y, z], s) {
  const at = (a, b, c) => [x + a * s, y + b * s, z + c * s];
  return [
    turned('drape', at(0, 0, 0), [[0, 0.56 * s], [0.5 * s, 0.4 * s], [1.1 * s, 0.3 * s], [1.5 * s, 0.36 * s], [1.7 * s, 0.16 * s]]), ell('drape', at(0, 1.92, 0.1), [0.23 * s, 0.28 * s, 0.26 * s]), ell('drape', at(0, 1.7, -0.12), [0.34 * s, 0.5 * s, 0.2 * s]),
    ...both((k) => [path('drape', [at(k * 0.32, 1.5, 0), at(k * 0.4, 1.16, 0.24), at(k * 0.1, 1.76, 0.36)], 0.13 * s, 0.09 * s), ell('marble', at(k * 0.09, 1.86, 0.36), [0.08 * s, 0.14 * s, 0.05 * s], { hard: true })]),
  ];
}
const drape = (q) => (Math.sin(Math.atan2(q.x, q.z) * 13 + q.y * 0.7) > 0.45 ? tone(q, RAMP.marble, -0.2) : tone(q, RAMP.marble, 0.04));
COATS.drape = drape;

/** Somebody of the house in stone on a plinth: the mourner, or a knight with his sword point down. */
export function buildStatue(seed) {
  const plinth = [cut('plinth', [0, 0.5, 0], [0.62, 0.5, 0.62]), cut('trim', [0, 0.1, 0], [0.76, 0.12, 0.76]), cut('trim', [0, 1.02, 0], [0.72, 0.1, 0.72])];
  const knight = [
    ...both((k) => [path('plate', [[k * 0.18, 2.1, 0], [k * 0.2, 1.6, 0.05], [k * 0.22, 1.12, 0]], 0.17, 0.13), ell('plate', [k * 0.22, 1.16, 0.1], [0.12, 0.08, 0.22]), ell('plate', [k * 0.46, 2.84, 0], [0.24, 0.2, 0.24], { hard: true }), path('plate', [[k * 0.46, 2.8, 0], [k * 0.5, 2.4, 0.16], [k * 0.08, 2.3, 0.42]], 0.13, 0.1)]),
    ell('plate', [0, 2.5, 0], [0.36, 0.5, 0.26]), ell('plate', [0, 3.2, 0.02], [0.2, 0.26, 0.23]), rod('dark', [-0.12, 3.22, 0.22], [0.12, 3.22, 0.22], 0.03), rod('steel', [0, 2.5, 0.46], [0, 1.1, 0.46], 0.07, 0.03), rod('steel', [-0.26, 2.2, 0.46], [0.26, 2.2, 0.46], 0.05),
    { tag: 'cape', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 0.42 - (2.8 - y) * 0.08, y - 2.9, 1.1 - y, Math.abs(z + 0.3 + (2.9 - y) * 0.06) - 0.06) },
  ];
  return make({ K: 12, box: [-0.9, 0.9, 0, 3.7, -0.8, 0.8], shapes: [...plinth, ...(seed % 2 ? knight : mourner([0, 1.1, 0], 1.12))], blend: 0.12, plinth: (q) => (q.nz > 0.6 ? sign(q.x, q.y - 0.54, 0.34, tone(q, RAMP.stone, 0.06)) : tone(q, RAMP.stone, 0.06)), trim: (q) => tone(q, RAMP.stone, 0.18), plate: (q) => tone(q, RAMP.stone, 0.12, { size: 2.4 }), cape: (q) => tone(q, RAMP.stone, -0.1) });
}
/** An iron lamp-post, its flame blue as marsh light. */
export const buildLampPost = () => make({ K: 14, box: [-0.5, 0.9, 0, 3.6, -0.5, 0.5], shapes: [turned('iron', [0, 0, 0], [[0, 0.32], [0.2, 0.26], [0.3, 0.1], [2.9, 0.07], [3, 0.14], [3.2, 0.03]]), path('iron', [[0, 2.7, 0], [0.4, 3.1, 0], [0.62, 2.8, 0]], 0.05, 0.04, { hard: true }), cut('iron', [0.62, 2.72, 0], [0.18, 0.05, 0.18]), slab('moon', [0.62, 2.44, 0], [0.13, 0.22, 0.13], 0.03), cut('iron', [0.62, 2.18, 0], [0.16, 0.05, 0.16])] });

/* ------------------------------------------------------------ the Kennels and the Headsman's Yard ------------------------------------------------------------ */

/** A stall for a hound nobody would call a dog: bars bent out from inside, straw, and what it left. Its back to -z. */
export function buildStall(seed) {
  const shapes = [cut('stone', [0, 1.6, -0.9], [1.9, 1.6, 0.2]), ...both((k) => cut('stone', [k * 1.8, 1.3, 0], [0.18, 1.3, 1])), cut('beam', [0, 2.7, 0.9], [2, 0.16, 0.16]), { tag: 'straw', hard: true, d: (x, y, z) => Math.max(y - 0.12 - vnoise(x * 3, 0, z * 3, seed) * 0.26, Math.abs(x) - 1.6, Math.abs(z) - 0.9, -y) }];
  for (let k = 0; k < 9; k++) { const x = -1.5 + k * 0.375; const bend = Math.exp(-((x - 0.3) ** 2) * 2.4) * 0.6; if (k === 5) shapes.push(rod('iron', [x, 0.06, 1], [x + 0.6, 0.2, 1.6], 0.055)); else shapes.push(path('iron', [[x, 0, 0.9], [x + Math.sign(x - 0.3) * bend, 1.3, 0.9 + bend * 0.8], [x, 2.6, 0.9]], 0.055, 0.055, { hard: true })); }
  shapes.push(...skull(-0.9, 0.2, 0.3, 0.44, 0.4), rod('bone', [0.1, 0.24, 0.2], [0.8, 0.26, -0.1], 0.08), rod('bone', [-0.3, 0.24, -0.2], [0.4, 0.3, -0.4], 0.07), hoop('iron', [1.3, 0.3, 0.4], 0.24, 0.045, 'y'), ...links('iron', [1.3, 0.3, 0.2], [1.6, 1.8, -0.6], 0.3, 0.08));
  return make({ K: 10, box: [-2.1, 2.1, 0, 3.3, -1.15, 1.9], shapes, straw: (q) => (h1(Math.floor(q.x * 11), Math.floor(q.z * 4), seed) > 0.8 ? 0x6e1420 : toneAt([0x5a4420, 0x7a5e2c, 0x9a7a3c, 0xb8964e], 0.4 + grain(q, 6, seed) * 1.2)) });
}
/** What the pack was fed: a trough, and a hook-rail over it, some bundles still on it. */
export function buildFeeder(seed) {
  const shapes = [less(cut('pale', [0, 0.5, 0.3], [1.5, 0.42, 0.44]), cut('x', [0, 0.8, 0.3], [1.36, 0.4, 0.3])), cut('blood', [0, 0.6, 0.3], [1.36, 0.06, 0.32]), ...both((k) => [cut('beam', [k * 1.6, 1.4, 0], [0.1, 1.4, 0.1]), cut('beam', [k * 1.1, 0.08, 0.3], [0.1, 0.1, 0.5])]), cut('beam', [0, 2.7, 0], [1.8, 0.1, 0.1])];
  for (let k = 0; k < 4; k++) { const x = -1.1 + k * 0.72; const l = 0.5 + h1(k, seed) * 0.5; shapes.push(rod('iron', [x, 2.7, 0], [x, 2.3, 0], 0.03)); if (k !== 1) shapes.push(ell('bundle', [x, 2.3 - l, 0], [0.24, l, 0.22]), hoop('beam', [x, 2.3 - l * 0.7, 0], 0.22, 0.03), hoop('beam', [x, 2.3 - l * 1.4, 0], 0.2, 0.03)); }
  shapes.push(rod('bone', [-0.8, 0.7, 0.3], [-0.2, 0.86, 0.5], 0.07), rod('bone', [0.3, 0.7, 0.2], [0.8, 0.9, 0.3], 0.06));
  return make({ K: 11, box: [-1.9, 1.9, 0, 2.9, -0.4, 0.95], shapes, bundle: (q) => (grain(q, 2.4, seed) > 0.12 ? RAMP.velvet[1] : cloth(q, RAMP.linen, -0.2)) });
}
/** A gallows for two, its stair and its drop. Looks along +z. */
export function buildGallows() {
  const shapes = [
    cut('deck', [0, 1.5, 0], [2.4, 0.12, 1.5]), ...both((k) => [cut('beam', [k * 2.2, 0.7, 1.3], [0.12, 0.7, 0.12]), cut('beam', [k * 2.2, 0.7, -1.3], [0.12, 0.7, 0.12]), cut('beam', [k * 2, 3.4, -0.2], [0.16, 1.9, 0.16]), rod('beam', [k * 1.96, 4, -0.2], [k * 1.1, 5.1, -0.2], 0.1), rod('rope', [k * 0.8, 5.1, -0.2], [k * 0.8, 3.7, -0.2], 0.045), hoop('rope', [k * 0.8, 3.36, -0.2], 0.24, 0.05, 'z', { h: 1 }), ell('rope', [k * 0.8, 3.74, -0.2], [0.09, 0.2, 0.09], { hard: true })]),
    cut('beam', [0, 5.24, -0.2], [2.3, 0.16, 0.18]), ...[0, 1, 2, 3].map((k) => cut('deck', [2.6 + k * 0.32, 1.3 - k * 0.36, 0], [0.22, 0.07, 0.6])), rod('beam', [2.4, 1.4, 0.56], [3.9, 0, 0.56], 0.08), rod('beam', [2.4, 1.4, -0.56], [3.9, 0, -0.56], 0.08), cut('drop', [0, 1.62, -0.2], [1.2, 0.02, 0.46]), slab('sun', [0, 5.24, 0.02], [0.42, 0.42, 0.06], 0.02),
  ];
  return make({ K: 9, box: [-2.6, 4, 0, 5.8, -1.6, 1.6], shapes, deck: (q) => boards(q, RAMP.wood, { axis: 'z', wide: 0.34, more: 0.06 }), drop: (q) => (Math.abs(Math.abs(q.x) - 1.12) < 0.06 || Math.abs(q.x) < 0.05 ? 0x0a0705 : boards(q, RAMP.wood, { axis: 'x', wide: 0.3, more: -0.1 })), rope: (q) => tone(q, RAMP.pale, 0.1, { size: 7 }), sun: (q) => sign(q.x, q.y - 5.24, 0.42, RAMP.iron[1]) });
}
/** An iron cage on an arm, and the last guest of it. */
export function buildGibbet(seed) {
  const shapes = [cut('beam', [0, 2.6, 0], [0.16, 2.6, 0.16]), cut('beam', [0.8, 5, 0], [1.2, 0.13, 0.13]), rod('beam', [0.1, 3.9, 0], [1, 4.9, 0], 0.1), cut('stone', [0, 0.16, 0], [0.5, 0.18, 0.5]), rod('iron', [1.5, 5, 0], [1.5, 4.3, 0], 0.04), ...[1.9, 2.7, 3.5].map((y) => hoop('iron', [1.5, y, 0], 0.46, 0.05)), ...around(8, (c, s) => path('iron', [[1.5 + c * 0.46, 1.9, s * 0.46], [1.5 + c * 0.48, 3.5, s * 0.48], [1.5, 4.3, 0]], 0.035, 0.035, { hard: true })), ell('iron', [1.5, 1.84, 0], [0.48, 0.06, 0.48], { hard: true })];
  shapes.push(...skull(1.5, 3.2, 0, 0.42, h1(1, seed) - 0.5), rod('bone', [1.5, 3.24, 0], [1.5, 2.4, 0], 0.06), ...[3.06, 2.92, 2.78].map((y) => hoop('bone', [1.5, y, 0.02], 0.2, 0.035)), ...both((k) => rod('bone', [1.5 + k * 0.1, 2.36, 0], [1.5 + k * 0.2, 1.94, 0.1], 0.05)), ell('rag', [1.5, 2.5, 0], [0.2, 0.2, 0.16]));
  return make({ K: 12, box: [-0.6, 2.1, 0, 5.2, -0.6, 0.6], shapes });
}
/** The block, its basket and the axe that is always in it. */
export function buildBlock(seed) {
  const shapes = [less(turned('stump', [0, 0, 0], [[0, 0.6], [0.7, 0.52]]), ell('x', [0, 0.86, 0.3], [0.24, 0.24, 0.3])), turned('basket', [0, 0, 1], [[0, 0.32], [0.5, 0.4]], { wall: 0.07 }), cut('steel', [0.1, 0.92, -0.26], [0.06, 0.24, 0.3], { rot: [0.3, 0, 0] }), rod('beam', [0.1, 0.9, -0.1], [0.5, 2, -0.9], 0.05), ell('blood', [0.2, 0.01, 0.8], [0.9, 0.03, 0.7], { hard: true })];
  return make({ K: 13, box: [-1, 1.2, 0, 2.1, -1.1, 1.6], shapes, stump: (q) => (q.ny > 0.6 ? (grain(q, 3, seed) > 0.05 ? RAMP.velvet[2] : toneAt(RAMP.pale, 0.4 + (mod(Math.hypot(q.x, q.z), 0.12) < 0.04 ? -0.14 : 0.1))) : COATS.bark(q)), basket: (q) => (mod(q.y + Math.atan2(q.x, q.z - 1), 0.16) < 0.06 ? RAMP.pale[1] : RAMP.pale[3]) });
}
/** A pillory with its boards open. */
export const buildPillory = () => make({ K: 12, box: [-1.3, 1.3, 0, 2.6, -0.5, 0.7], shapes: [cut('beam', [0, 1.1, 0], [0.14, 1.1, 0.14]), cut('beam', [0, 0.1, 0], [0.8, 0.1, 0.4]), less(cut('wood', [0, 1.8, 0], [1.2, 0.2, 0.07]), ...[-0.7, 0, 0.7].map((x) => ell('x', [x, 2, 0], [x ? 0.11 : 0.2, x ? 0.11 : 0.18, 0.4]))), cut('wood', [0, 2.3, 0.3], [1.2, 0.2, 0.07], { rot: [0.9, 0, 0] }), ...both((k) => cut('iron', [k * 1.14, 1.9, 0.08], [0.06, 0.2, 0.05]))], wood: (q) => boards(q, RAMP.wood, { axis: 'x', wide: 0.2, more: 0.06 }) });

/* ------------------------------------------------------------ the Great Hall, the Gallery, the Library ------------------------------------------------------------ */

/** Four metres of the table the feast was laid on, three hundred years ago tonight. Runs along z. */
export function buildFeastTable(seed) {
  const shapes = [cut('top', [0, 1.12, 0], [0.86, 0.09, 2]), ...both((k) => [cut('beam', [0, 0.56, k * 1.5], [0.5, 0.5, 0.12]), cut('beam', [0, 0.1, k * 1.5], [0.74, 0.1, 0.2])]), cut('beam', [0, 0.4, 0], [0.1, 0.1, 1.5]), cut('runner', [0, 1.2, 0], [0.34, 0.04, 2])];
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const z = -1.6 + k * 0.8 + (h1(k, seed, s + 2) - 0.5) * 0.2;
    shapes.push(ell('plate', [s * 0.58, 1.24, z], [0.2, 0.05, 0.2], { hard: true }));
    if (h1(k, seed, s + 4) > 0.4) shapes.push(turned('brass', [s * 0.42, 1.2, z + 0.3], [[0, 0.09], [0.04, 0.03], [0.16, 0.03], [0.2, 0.09], [0.38, 0.1]]));
    if (h1(k, seed, s + 6) > 0.6) shapes.push(rod('bone', [s * 0.56, 1.3, z - 0.08], [s * 0.62, 1.32, z + 0.12], 0.05));
  }
  shapes.push(...[-1.2, 0.2, 1.3].flatMap((z, k) => [turned('gold', [0, 1.24, z], [[0, 0.16], [0.06, 0.05], [0.4, 0.05], [0.44, 0.12]]), ...candle([0, 1.66, z], 0.2 + h1(k, seed, 9) * 0.2)]), ell('gold', [0, 1.28, -0.5], [0.3, 0.06, 0.42], { hard: true }), ell('roast', [0, 1.42, -0.5], [0.2, 0.18, 0.3]), ...[0, 1, 2].map((k) => hoop('bone', [0, 1.44, -0.64 + k * 0.14], 0.19, 0.03, 'z')));
  return make({ K: 13, box: [-1, 1, 0, 2.2, -2.05, 2.05], shapes, top: (q) => boards(q, RAMP.wood, { axis: 'z', wide: 0.36, more: 0.08 }), runner: (q) => (Math.abs(Math.abs(q.x) - 0.29) < 0.04 ? RAMP.gold[3] : cloth(q, RAMP.velvet)), plate: (q) => tone(q, RAMP.iron, 0.3), roast: (q) => tone(q, RAMP.earth, 0.1) });
}
/** A chair with a back like a chapel window. Looks along +z. */
export const buildChair = () => make({ K: 13, box: [-0.5, 0.5, 0, 2.4, -0.55, 0.5], shapes: [cut('beam', [0, 0.62, 0], [0.4, 0.07, 0.4]), slab('velvet', [0, 0.74, 0.02], [0.34, 0.08, 0.34], 0.05), ...both((k) => [cut('beam', [k * 0.34, 0.3, 0.34], [0.05, 0.32, 0.05]), cut('beam', [k * 0.34, 0.3, -0.34], [0.05, 0.32, 0.05])]), { tag: 'back', hard: true, d: (x, y, z) => Math.max(lancet(x, y - 0.6, 0.4, 1.7), 0.6 - y, Math.abs(z + 0.38) - 0.07) }], back: (q) => (lancet(q.x, q.y - 0.8, 0.28, 1.3) < 0 && q.y > 0.8 ? sign(q.x, q.y - 1.4, 0.2, RAMP.velvet[2]) : tone(q, RAMP.wood, 0.06)) });

/** The hearth, tall enough to stand in. The fire in it is laid apart, at (0, 0.4, 0.5). Its back to -z. */
export function buildHearth() {
  const mouth = { d: (x, y, z) => Math.max(lancet(x, y, 1.5, 3), 0.1 - z) };
  const shapes = [
    less(cut('stone', [0, 1.9, 0], [2.6, 1.9, 0.9]), mouth), { tag: 'stone', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 2.3 + (y - 3.8) * 0.4, Math.abs(z + 0.1) - 0.8, 3.7 - y, y - 6.8) }, cut('trim', [0, 3.84, 0.1], [2.9, 0.2, 1.1]), cut('trim', [0, 0.1, 0.6], [2.7, 0.12, 0.9]), { tag: 'soot', hard: true, d: (x, y, z) => Math.max(lancet(x, y, 1.5, 3), Math.abs(z + 0.1) - 0.24) },
    ...both((k) => [...skull(k * 2.05, 2.9, 0.9, 0.6), post('trim', [k * 2.05, 0.2, 0.86], 2.7, 0.22), ...candle([k * 2.3, 4.04, 0.8], 0.4, 0.08), ...candle([k * 1.9, 4.04, 0.9], 0.24, 0.08)]), ...[-0.5, 0, 0.5].map((x) => rod('log', [x - 0.3, 0.34, 0.3], [x + 0.4, 0.5, 0.6], 0.16)), slab('crest', [0, 5.2, 0.72], [0.9, 0.9, 0.1], 0.04),
  ];
  return make({ K: 8, box: [-3.1, 3.1, 0, 6.9, -1, 1.7], shapes, trim: (q) => tone(q, RAMP.stone, 0.16), soot: () => 0x0a0808, log: (q) => (grain(q, 3, 5) > 0.05 ? BLOOD_LIT : 0x1a0e0a), crest: (q) => (q.nz > 0.5 ? sign(q.x, q.y - 5.2, 0.86, RAMP.velvet[1]) : RAMP.gold[2]) });
}

/** One of the family in a gold frame. They look out of it at whoever goes by. Back to -z, hung with its foot at y 0. */
export function buildPortrait(seed) {
  const [w, h] = seed % 3 ? [0.9, 1.3] : [1.3, 1];
  const shapes = [cut('frame', [0, h, 0.06], [w + 0.16, h + 0.16, 0.1]), cut('canvas', [0, h, 0.14], [w, h, 0.06])];
  const dress = [RAMP.velvet, RAMP.purple, RAMP.jet, RAMP.slate][seed % 4];
  return make({
    K: 15, box: [-w - 0.25, w + 0.25, -0.2, h * 2 + 0.25, 0, 0.28], shapes, frame: (q) => (mod((q.x + q.y) * 4, 1) < 0.24 ? RAMP.gold[1] : tone(q, RAMP.gold, 0.1)),
    canvas: (q) => {
      const [u, v] = [q.x / w, (q.y - h) / h];
      if (grain(q, 1.4, seed) > 0.4) return 0x0c0a0c;
      const face = Math.hypot(u / 0.27, (v - 0.3) / 0.34);
      if (face < 1) return Math.abs(Math.abs(u) - 0.11) < 0.045 && Math.abs(v - 0.34) < 0.045 ? BLOOD_LIT : Math.abs(u) < 0.08 && Math.abs(v - 0.12) < 0.02 ? 0x6a1a24 : toneAt(RAMP.marble, 0.74 - Math.abs(u) * 0.8);
      if (Math.hypot(u / 0.4, (v - 0.34) / 0.44) < 1 && v > 0.02 - (seed % 2) * 0.4) return seed % 2 ? 0xc8c0bc : 0x1c1420;
      if (v < 0 && Math.abs(u) < 0.3 + (-v) * 0.5) return Math.abs(u) < 0.05 ? RAMP.gold[3] : cloth(q, dress);
      return toneAt(RAMP.earth, 0.2 + v * 0.14 + grain(q, 2, seed) * 0.3);
    },
  });
}
/** A glass as tall as a door that shows the room without whoever is in it. */
export const buildMirror = (seed) => make({ K: 12, box: [-0.95, 0.95, 0, 3.2, -0.2, 0.5], shapes: [{ tag: 'frame', hard: true, d: (x, y, z) => Math.max(lancet(x, y, 0.85, 3.1), Math.abs(z) - 0.2, -y, z > 0 ? -Math.max(lancet(x, y - 0.24, 0.62, 2.6), 0.24 - y) : -9) }, { tag: 'glass', hard: true, d: (x, y, z) => Math.max(lancet(x, y - 0.24, 0.62, 2.6), 0.24 - y, Math.abs(z) - 0.1) }, cut('frame', [0, 0.1, 0.1], [0.9, 0.12, 0.36])], frame: (q) => (mod(q.y * 3 + Math.abs(q.x) * 2, 1) < 0.26 ? RAMP.gold[1] : tone(q, RAMP.gold, 0.06)), glass: (q) => (Math.abs(q.x * 1.3 + q.y * 0.8 - 1.3 - h1(1, seed)) < 0.06 || Math.abs(q.x - q.y * 0.5 + 0.8) < 0.03 ? 0x0a0c14 : glow(toneAt([0x1c2a44, 0x2c4468, 0x44689a, 0x7aa4d4], 0.2 + q.y * 0.2 + grain(q, 1.4, seed) * 0.5))) });

const BINDINGS = [0x5a1620, 0x24304e, 0x2e4430, 0x4a3520, 0x3a2248, 0x6a5228, 0x1c1c26, 0x742a1c];
/** A case of books twice a man's height, no two shelves alike. Its back to -z. */
export function buildBookcase(seed, half = 1.3, tall = 4.4) {
  const shapes = [cut('beam', [0, tall / 2, -0.14], [half, tall / 2, 0.1]), ...both((k) => cut('case', [k * half, tall / 2, 0.14], [0.1, tall / 2, 0.36])), cut('case', [0, tall, 0.16], [half + 0.24, 0.14, 0.46]), cut('case', [0, 0.1, 0.16], [half + 0.14, 0.14, 0.44])];
  const rows = Math.floor((tall - 0.3) / 0.68);
  for (let r = 0; r < rows; r++) {
    const y = 0.26 + r * 0.68;
    shapes.push(cut('case', [0, y - 0.04, 0.12], [half, 0.045, 0.34]));
    for (let x = -half + 0.14, k = 0; x < half - 0.16; k++) {
      const w = 0.05 + h1(k, seed, r) * 0.05;
      const gone = h1(k, seed, r + 9);
      if (gone > 0.13) shapes.push(Object.assign(cut('book', [x + w, y + 0.2 + gone * 0.08, 0.12], [w, 0.2 + gone * 0.08, 0.22 + h1(k, seed, r + 20) * 0.08], gone > 0.93 ? { rot: [0, 0, 0.3] } : undefined), { hue: Math.floor(h1(k, seed, r + 30) * 8) }));
      x += w * 2 + 0.012;
    }
  }
  if (seed % 2) shapes.push(...skull(half * 0.4, tall + 0.12, 0.2, 0.42), ...candle([-half * 0.4, tall + 0.14, 0.24], 0.3));
  return make({ K: 13, box: [-half - 0.3, half + 0.3, 0, tall + 0.7, -0.26, 0.7], shapes, case: (q) => boards(q, RAMP.wood, { axis: 'y', wide: 0.5, more: 0.04 }), book: (q) => (q.nz > 0.4 && [0.1, 0.36].some((k) => Math.abs(mod(q.y - 0.24, 0.68) - k) < 0.025) ? RAMP.gold[3] : BINDINGS[q.shape.hue]) });
}
/** A lectern with the wings of an owl, a book open on it that has gone on being written. */
export const buildLectern = () => make({ K: 14, box: [-0.8, 0.8, 0, 2, -0.6, 0.7], shapes: [turned('gold', [0, 0, 0], [[0, 0.42], [0.12, 0.36], [0.2, 0.12], [0.9, 0.09], [1, 0.16]]), ell('gold', [0, 1.2, -0.05], [0.2, 0.28, 0.18]), ...both((k) => [path('gold', [[k * 0.1, 1.2, 0], [k * 0.44, 1.44, 0], [k * 0.62, 1.2, 0.1]], 0.12, 0.05), cut('page', [k * 0.28, 1.58, 0.12], [0.28, 0.05, 0.24], { rot: [0.5, 0, k * -0.1] })]), cut('velvet', [0, 1.5, 0.12], [0.6, 0.04, 0.3], { rot: [0.5, 0, 0] }), ...candle([-0.68, 1.3, 0.2], 0.3)], page: (q) => (mod(q.z + q.y, 0.07) < 0.025 && Math.abs(Math.abs(q.x) - 0.28) < 0.2 ? RAMP.velvet[2] : RAMP.linen[5]) });
/** Books nobody put back. */
export function buildBookPile(seed) {
  const shapes = [];
  for (let k = 0; k < 13; k++) { const a = k * 2.4; const o = k < 5 ? 0.12 : 0.75; const y = k < 5 ? k * 0.13 : 0; shapes.push(Object.assign(cut('book', [Math.cos(a) * o, y + 0.07, Math.sin(a) * o], [0.24, 0.06, 0.17], { rot: [0, h1(k, seed) * 6, k < 5 ? 0 : (h1(k, seed, 1) - 0.5) * 0.3] }), { hue: k % 8 })); }
  return make({ K: 16, box: [-1.1, 1.1, 0, 0.9, -1.1, 1.1], shapes: [...shapes, ...candle([0, 0.66, 0], 0.12)], book: (q) => (Math.abs(q.ny) < 0.5 && mod(q.y, 0.13) > 0.05 && mod(q.y, 0.13) < 0.1 ? RAMP.linen[4] : BINDINGS[q.shape.hue]) });
}
/** The orrery: every world on its brass arm, and the place in the middle where the sun was, empty. */
export function buildOrrery() {
  const world = (a, r, y, s, hex) => [path('brass', [[0, 1.5 + y, 0], [Math.cos(a) * r * 0.5, 1.5 + y, Math.sin(a) * r * 0.5], [Math.cos(a) * r, 1.5 + y, Math.sin(a) * r]], 0.045, 0.035, { hard: true }), rod('brass', [Math.cos(a) * r, 1.5 + y, Math.sin(a) * r], [Math.cos(a) * r, 1.9 + y, Math.sin(a) * r], 0.03), Object.assign(ell('world', [Math.cos(a) * r, 1.9 + y + s, Math.sin(a) * r], s, { hard: true }), { hex })];
  const shapes = [turned('brass', [0, 0, 0], [[0, 0.9], [0.14, 0.8], [0.24, 0.2], [2.3, 0.1]]), hoop('brass', [0, 2.7, 0], 0.62, 0.05, 'x'), hoop('brass', [0, 2.7, 0], 0.62, 0.05, 'z'), ell('dark', [0, 2.7, 0], 0.4, { hard: true }), hoop('ring', [0, 1.6, 0], 2, 0.05), ...world(0.4, 1.2, 0.1, 0.16, 0x9a5a3a), ...world(2.3, 1.6, -0.1, 0.24, 0x3a6a9a), ...world(4.2, 2, 0.3, 0.32, 0xb0a070), ...world(5.4, 1.4, 0.5, 0.13, 0x8a8a9a)];
  return make({ K: 11, box: [-2.2, 2.2, 0, 3.5, -2.2, 2.2], shapes, world: (q) => toneAt([0x14141c, q.shape.hex, q.shape.hex], 0.5 + q.ny * 0.5), ring: (q) => (mod(Math.atan2(q.x, q.z) * 3.82, 1) < 0.2 ? RAMP.brass[5] : RAMP.brass[2]) });
}

/* ------------------------------------------------------------ the Baths and the Parapet ------------------------------------------------------------ */

/** A marble bath on lion's feet, drawn full. */
export const buildBath = (seed) => make({ K: 12, box: [-0.8, 0.8, 0, 1.3, -1.3, 1.3], shapes: [less(ell('marble', [0, 0.92, 0], [0.7, 0.72, 1.24]), ell('x', [0, 1.06, 0], [0.56, 0.66, 1.08]), cut('x', [0, 1.6, 0], [2, 0.5, 2])), ell('pool', [0, 0.84, 0], [0.6, 0.14, 1.1], { hard: true }), ...both((k) => [-0.8, 0.8].map((z) => path('gold', [[k * 0.4, 0.5, z], [k * 0.56, 0.24, z], [k * 0.52, 0.03, z * 1.06]], 0.1, 0.11, { hard: true }))).flat(), hoop('gold', [0, 1.08, 0], 0.66, 0.05, 'y', { sq: 1.78 }), ...(seed % 2 ? [path('pale', [[0.5, 1.1, 0.4], [0.72, 1.06, 0.44], [0.76, 0.7, 0.46]], 0.08, 0.05, { hard: true })] : [cut('linen', [0.66, 0.9, -0.3], [0.05, 0.36, 0.3])])], pool: (q) => toneAt(RAMP.velvet, 0.42 + grain(q, 3, seed) * 0.6), pale: () => RAMP.marble[4] });
/** The spout over a bath: a lady's face with her mouth open. What pours is laid apart. Its back to -z. */
export const buildSpout = () => make({ K: 10, box: [-1.5, 1.5, 0, 4.6, -0.4, 1], shapes: [{ tag: 'marble', hard: true, d: (x, y, z) => Math.max(lancet(x, y, 1.3, 4.5), Math.abs(z) - 0.3, -y) }, { tag: 'niche', hard: true, d: (x, y, z) => Math.max(lancet(x, y - 0.4, 1, 3.7), 0.4 - y, Math.abs(z - 0.26) - 0.08) }, ell('marble', [0, 2.9, 0.4], [0.4, 0.5, 0.36]), ell('dark', [0, 2.7, 0.72], [0.15, 0.17, 0.14], { hard: true }), ...both((k) => [ell('ember', [k * 0.15, 3.02, 0.68], [0.07, 0.04, 0.08], { hard: true }), path('hair', [[0, 3.4, 0.4], [k * 0.44, 3.1, 0.4], [k * 0.6, 2.3, 0.44]], 0.17, 0.08)]), cut('gold', [0, 4.6, 0], [0.1, 0.2, 0.1])], hair: (q) => tone(q, RAMP.gold, 0.06), niche: (q) => (mod(q.x, 0.26) < 0.05 || mod(q.y, 0.26) < 0.05 ? RAMP.jet[1] : h1(Math.floor(q.x / 0.26), Math.floor(q.y / 0.26)) > 0.7 ? RAMP.gold[3] : RAMP.velvet[2]) });
/** Jars of oil and folded linen on a low shelf. */
export function buildUrns(seed) {
  const shapes = [cut('marble', [0, 0.36, 0], [1.3, 0.08, 0.4]), ...both((k) => cut('marble', [k * 1, 0.16, 0], [0.12, 0.18, 0.34]))];
  for (let k = 0; k < 4; k++) { const x = -0.96 + k * 0.62; const s = 0.7 + h1(k, seed) * 0.5; if (k === 2) shapes.push(...[0, 1, 2].map((i) => slab('linen', [x, 0.52 + i * 0.14, 0], [0.26, 0.07, 0.26], 0.05))); else shapes.push(turned(k % 2 ? 'urn' : 'gold', [x, 0.42, 0], [[0, 0.1 * s], [0.12 * s, 0.22 * s], [0.42 * s, 0.26 * s], [0.62 * s, 0.1 * s], [0.74 * s, 0.15 * s]])); }
  return make({ K: 14, box: [-1.4, 1.4, 0, 1.5, -0.5, 0.5], shapes, urn: (q) => (mod(q.y, 0.24) < 0.06 ? RAMP.gold[4] : tone(q, RAMP.velvet, 0.06, { rough: 0.2 })) });
}
/** A stretch of battlement, two teeth and the gap between them, something long and black sitting on one. */
export function buildBattlement(seed) {
  const shapes = [cut('stone', [0, 0.5, 0], [1.6, 0.5, 0.44]), ...both((k) => [cut('stone', [k * 1.06, 1.4, 0], [0.54, 0.6, 0.44]), slab('trim', [k * 1.06, 2.06, 0], [0.62, 0.1, 0.54], 0.03)])];
  if (seed % 2) shapes.push(ell('gargoyle', [1.06, 2.5, 0], [0.24, 0.32, 0.3]), ell('gargoyle', [1.06, 2.86, 0.26], [0.17, 0.17, 0.24]), ...both((k) => [path('gargoyle', [[1.06 + k * 0.16, 2.6, -0.1], [1.06 + k * 0.5, 3.1, -0.3], [1.06 + k * 0.3, 2.3, -0.4]], 0.09, 0.04), ell('ember', [1.06 + k * 0.08, 2.92, 0.46], 0.04, { hard: true }), rod('gargoyle', [1.06 + k * 0.1, 2.96, 0.2], [1.06 + k * 0.18, 3.24, 0.14], 0.05, 0.015)]));
  return make({ K: 11, box: [-1.75, 1.75, 0, 3.4, -0.6, 0.75], shapes, blend: 0.1, trim: (q) => tone(q, RAMP.stone, 0.14), gargoyle: (q) => tone(q, RAMP.slate, 0.14, { size: 3 }) });
}
/** A great crossbow on a stand, strung and never loosed. Points along +z. */
export const buildBallista = () => make({ K: 11, box: [-1.7, 1.7, 0, 2.4, -1.6, 2], shapes: [...both((k) => [rod('beam', [k * 0.7, 0, -0.7], [0, 1.2, 0], 0.11), rod('beam', [k * 0.7, 0, 0.7], [0, 1.2, 0], 0.11), path('iron', [[0, 1.6, 1], [k * 0.9, 1.6, 0.9], [k * 1.56, 1.6, 0.36]], 0.12, 0.07, { hard: true }), rod('linen', [k * 1.54, 1.6, 0.38], [0, 1.62, -0.7], 0.03)]), cut('wood', [0, 1.5, 0.1], [0.18, 0.12, 1.4]), rod('steel', [0, 1.7, -0.7], [0, 1.7, 1.8], 0.05), ell('steel', [0, 1.7, 1.84], [0.1, 0.1, 0.2], { hard: true }), hoop('beam', [0, 1.4, -1.1], 0.3, 0.05, 'x')], wood: (q) => boards(q, RAMP.wood, { axis: 'z', wide: 0.2 }) });

/* ------------------------------------------------------------ the Ward, the Armory, the Infirmary, the Stitchery ------------------------------------------------------------ */

/** Swords, spears and axes stood in a rack, more rust than edge. Its back to -z. */
export function buildWeaponRack(seed) {
  const shapes = [...[0.7, 1.7].map((y) => cut('beam', [0, y, 0], [1.5, 0.08, 0.14])), ...both((k) => cut('beam', [k * 1.46, 1.1, 0], [0.1, 1.1, 0.16])), cut('beam', [0, 0.08, 0.1], [1.6, 0.1, 0.34])];
  for (let k = 0; k < 7; k++) {
    const x = -1.2 + k * 0.4;
    const kind = Math.floor(h1(k, seed) * 4);
    if (kind === 0) shapes.push(rod('beam', [x, 0.14, 0.16], [x, 2.6, 0.1], 0.045), path('steel', [[x, 2.5, 0.1], [x, 2.76, 0.1], [x, 3.1, 0.1]], 0.1, 0.02, { hard: true }));
    else if (kind === 1) shapes.push(rod('beam', [x, 0.14, 0.18], [x, 2.1, 0.12], 0.05), { tag: 'steel', hard: true, d: (a, b, c) => Math.max(Math.hypot((a - x - 0.06) * 1.1, b - 1.94) - 0.3, Math.abs(c - 0.12) - 0.045, x - 0.02 - a) });
    else if (kind === 2) shapes.push(cut('steel', [x, 1.1, 0.16], [0.07, 0.9, 0.035]), rod('gold', [x - 0.2, 2, 0.16], [x + 0.2, 2, 0.16], 0.045), rod('beam', [x, 2, 0.16], [x, 2.36, 0.16], 0.05), ell('gold', [x, 2.42, 0.16], 0.08, { hard: true }));
  }
  return make({ K: 14, box: [-1.65, 1.65, 0, 3.2, -0.2, 0.5], shapes, steel: (q) => (grain(q, 3, seed) > 0.08 ? 0x6a3c28 : tone(q, RAMP.iron, 0.24)) });
}
/** A suit of the Duke's guard on its stand, and nobody in it, probably. */
export const buildArmorStand = (seed) => make({ K: 13, box: [-0.75, 0.75, 0, 2.7, -0.5, 0.6], shapes: [cut('beam', [0, 0.06, 0], [0.5, 0.07, 0.4]), rod('beam', [0, 0, 0], [0, 2.2, 0], 0.07), ell('plate', [0, 1.6, 0.02], [0.36, 0.42, 0.26]), ell('plate', [0, 2.3, 0.04], [0.2, 0.26, 0.23]), rod('dark', [-0.13, 2.3, 0.23], [0.13, 2.3, 0.23], 0.035), path('velvet', [[0, 2.5, -0.1], [0, 2.66, -0.3], [0, 2.2, -0.4]], 0.09, 0.04, { hard: true }), turned('skirt', [0, 0.8, 0], [[0, 0.42], [0.44, 0.28]]), ...both((k) => [ell('plate', [k * 0.46, 1.86, 0], [0.24, 0.2, 0.24], { hard: true }), path('plate', [[k * 0.5, 1.8, 0], [k * 0.56, 1.3, 0.06], [k * 0.5, 0.9, 0.16]], 0.11, 0.09)]), ...(seed % 2 ? [cut('shield', [0.1, 0.9, 0.44], [0.42, 0.6, 0.05])] : [])], plate: (q) => (q.nz > 0.5 && q.y > 1.3 && q.y < 2 ? sign(q.x, q.y - 1.66, 0.24, tone(q, RAMP.iron, 0.12)) : COATS.iron(q)), skirt: (q) => (mod(q.y * 7 + Math.floor(q.x * 8) * 0.5, 1) < 0.3 ? RAMP.iron[1] : RAMP.iron[3]), shield: (q) => sign(q.x - 0.1, q.y - 0.96, 0.36, tone(q, RAMP.velvet, -0.06)) });
/** An anvil on its stump, a cold forge behind it. Its back to -z. */
export const buildForge = () => make({ K: 9, box: [-2.2, 2.2, 0, 4.4, -1, 2.2], shapes: [less(cut('stone', [0, 0.6, -0.2], [1.8, 0.62, 0.8]), cut('x', [0, 1.3, -0.1], [1.4, 0.4, 0.5])), cut('ash', [0, 0.96, -0.1], [1.4, 0.06, 0.5]), { tag: 'stone', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 1.7 + (y - 2.4) * 0.5, Math.abs(z + 0.3) - 0.7 + (y - 2.4) * 0.12, 2.4 - y, y - 4.3) }, ...both((k) => cut('stone', [k * 1.6, 1.8, -0.7], [0.18, 0.7, 0.2])), turned('stump', [0.2, 0, 1.5], [[0, 0.4], [0.56, 0.36]]), cut('iron', [0.2, 0.72, 1.5], [0.26, 0.18, 0.16]), slab('iron', [0.2, 0.96, 1.5], [0.56, 0.1, 0.2], 0.04), path('iron', [[0.7, 0.96, 1.5], [1.14, 1, 1.5]], 0.1, 0.02, { hard: true }), rod('beam', [-0.1, 1.1, 1.5], [-0.6, 1.14, 1.7], 0.045), cut('steel', [-0.1, 1.14, 1.5], [0.1, 0.09, 0.2])], ash: (q) => (grain(q, 4, 11) > 0.3 ? BLOOD_LIT : tone(q, RAMP.jet, 0.1)), stump: COATS.bark });

/** A sickbed with its straps, the sheet turned back or not. Its head to -z. */
export function buildSickbed(seed) {
  const taken = seed % 2;
  const shapes = [...both((k) => [post('iron', [k * 0.56, 0, -1.1], 1.4, 0.05), post('iron', [k * 0.56, 0, 1.1], 1, 0.05), rod('iron', [k * 0.56, 0.5, -1.1], [k * 0.56, 0.5, 1.1], 0.05)]), ...[0.8, 1.1, 1.36].map((y) => rod('iron', [-0.56, y, -1.1], [0.56, y, -1.1], 0.035)), rod('iron', [-0.56, 0.96, 1.1], [0.56, 0.96, 1.1], 0.035), slab('linen', [0, 0.62, 0], [0.54, 0.13, 1.06], 0.07), slab('linen', [0, 0.8, -0.8], [0.36, 0.1, 0.22], 0.08)];
  if (taken) shapes.push(ell('sheet', [0, 0.8, 0.1], [0.34, 0.22, 0.9]), ell('sheet', [0, 0.92, -0.72], [0.18, 0.2, 0.2]), ell('sheet', [0, 0.88, 0.9], [0.24, 0.24, 0.14]));
  shapes.push(...[-0.3, 0.4].map((z) => cut('strap', [0, taken ? 1 : 0.77, z], [0.58, 0.04, 0.07])), ...(taken ? [] : [cut('strap', [0.62, 0.4, 0.3], [0.03, 0.24, 0.07])]));
  return make({ K: 13, box: [-0.75, 0.75, 0, 1.6, -1.25, 1.25], shapes, sheet: (q) => (grain(q, 1.8, seed) > 0.2 ? RAMP.velvet[2] : cloth(q, RAMP.linen)), strap: () => 0x3a2418, linen: (q) => (grain(q, 1.6, seed) > 0.24 ? 0x7a3430 : cloth(q, RAMP.linen)) });
}
/** A folding screen of stained linen. */
export const buildScreen = (seed) => make({ K: 11, box: [-1.9, 1.9, 0, 2.3, -0.6, 0.6], shapes: [-1, 0, 1].flatMap((k) => { const rot = [0, k * 0.5 + (k ? 0 : -0.3), 0]; return [cut('linen', [k * 1.14, 1.2, k ? 0.1 : -0.1], [0.56, 0.86, 0.04], { rot }), cut('frame', [k * 1.14, 0.3, k ? 0.1 : -0.1], [0.6, 0.05, 0.06], { rot }), cut('frame', [k * 1.14, 2.1, k ? 0.1 : -0.1], [0.6, 0.05, 0.06], { rot })]; }).concat([-1.7, -0.6, 0.6, 1.7].map((x) => cut('frame', [x, 1.1, Math.abs(x) > 1 ? 0.3 : -0.14], [0.05, 1.12, 0.05]))), frame: COATS.beam, linen: (q) => (grain(q, 1.2, seed) > 0.22 ? 0x6a2a2a : cloth(q, RAMP.linen, -0.06, 1.4)) });
/** The Doctor's bench: retorts, a still, jars with something in each. Its back to -z. */
export function buildBench(seed) {
  const jar = (x, z, r, h, hex) => [turned('glass', [x, 1.06, z], [[0, r], [h, r], [h + 0.06, r * 0.6]]), Object.assign(turned('brew', [x, 1.09, z], [[0, r * 1.02], [h * 0.7, r * 1.02]]), { hex }), cut('beam', [x, 1.1 + h + 0.08, z], [r * 0.7, 0.05, r * 0.7])];
  const shapes = [cut('wood', [0, 0.98, 0], [1.7, 0.08, 0.56]), ...both((k) => [cut('beam', [k * 1.5, 0.46, 0.4], [0.08, 0.46, 0.08]), cut('beam', [k * 1.5, 0.46, -0.4], [0.08, 0.46, 0.08])]), cut('beam', [0, 0.3, 0], [1.5, 0.05, 0.44]), ...[1.9, 2.6].map((y) => cut('beam', [0, y, -0.4], [1.6, 0.05, 0.2])), ...both((k) => cut('beam', [k * 1.54, 1.8, -0.4], [0.07, 0.9, 0.2])),
    ell('flask', [-0.9, 1.34, 0.1], 0.26, { hard: true }), path('glass', [[-0.9, 1.5, 0.1], [-0.7, 1.9, 0.1], [-0.2, 1.7, 0.1], [-0.1, 1.3, 0.1]], 0.05, 0.035, { hard: true }), ...jar(-0.1, 0.1, 0.13, 0.3, 0x5ae05a), ...jar(0.5, 0.24, 0.16, 0.4, 0xd83a4a), ...jar(1, 0, 0.18, 0.5, 0x7ac8ff), ...jar(1.36, 0.26, 0.11, 0.24, 0xe8c040)];
  for (const y of [1.95, 2.65]) for (let k = 0; k < 6; k++) if (h1(k, seed, y * 10) > 0.2) shapes.push(Object.assign(turned('brew', [-1.3 + k * 0.5, y, -0.38], [[0, 0.13], [0.3 + h1(k, seed) * 0.14, 0.13], [0.46, 0.07]]), { hex: [0x8a3a9a, 0x3a9a6a, 0xb04030, 0x3a6ab0, 0xb09030][Math.floor(h1(k, seed, 3) * 5)] }));
  return make({ K: 14, box: [-1.75, 1.75, 0, 3.2, -0.65, 0.65], shapes, wood: (q) => boards(q, RAMP.wood, { axis: 'x', wide: 0.28 }), glass: () => 0x9ab8c0, flask: (q) => (q.y < 1.4 ? glow(0x7af070) : 0xa8c8cc), brew: (q) => (h1(Math.floor(q.x * 3), Math.floor(q.y * 2), seed) > 0.4 ? glow(q.shape.hex) : toneAt([0x1a1418, q.shape.hex], 0.8)) });
}
/** The table he makes them on: one half done, under a sheet, the thread still in the needle. */
export const buildStitchTable = (seed) => make({
  K: 12, box: [-0.95, 0.95, 0, 1.9, -1.6, 1.6],
  shapes: [cut('steel', [0, 1, 0], [0.76, 0.08, 1.5]), ...both((k) => [post('iron', [k * 0.5, 0, -1], 0.94, 0.08), post('iron', [k * 0.5, 0, 1], 0.94, 0.08)]), ell('sheet', [0, 1.2, 0.5], [0.44, 0.2, 0.9]), ell('flesh', [0, 1.26, -0.5], [0.42, 0.24, 0.5]), ell('flesh', [0, 1.3, -1.14], [0.2, 0.2, 0.23]), path('flesh', [[0.42, 1.26, -0.7], [0.74, 1.12, -0.3], [0.84, 0.7, -0.1]], 0.14, 0.1), path('flesh', [[-0.42, 1.26, -0.7], [-0.6, 1.14, -0.2], [-0.5, 1.12, 0.3]], 0.14, 0.1), rod('steel', [0.1, 1.5, -0.4], [0.3, 1.84, -0.2], 0.025), ell('blood', [0.4, 1.07, -0.2], [0.4, 0.03, 0.7], { hard: true }), turned('steel', [-0.56, 1.08, 1.2], [[0, 0.12], [0.1, 0.16]])],
  blend: 0.14, sheet: (q) => cloth(q, RAMP.linen, -0.04), flesh: (q) => (Math.abs(q.x + q.z * 0.2) < 0.03 || Math.abs(mod(q.z, 0.4) - 0.2) < 0.02 ? 0x2a1418 : toneAt([0x5a6a5c, 0x7a8674, 0x9a9c86, 0xb0a890], 0.4 + q.ny * 0.3 + (h1(Math.floor(q.z / 0.4), seed) - 0.5) * 0.5)),
});
/** A rail of hooks and what he has ready: arms, legs and coats, sewn up in linen and ticketed. */
export function buildHookRail(seed) {
  const shapes = [...both((k) => [cut('iron', [k * 1.7, 1.5, 0], [0.08, 1.5, 0.08]), cut('iron', [k * 1.7, 0.05, 0], [0.12, 0.06, 0.5])]), cut('iron', [0, 3, 0], [1.8, 0.07, 0.07])];
  for (let k = 0; k < 6; k++) { const x = -1.4 + k * 0.56; const l = 0.8 + h1(k, seed) * 0.8; shapes.push(rod('steel', [x, 3, 0], [x, 2.7, 0], 0.03)); if (h1(k, seed, 1) > 0.16) shapes.push(path('parcel', [[x, 2.7, 0], [x + 0.05, 2.7 - l * 0.5, 0.06], [x - 0.03, 2.7 - l, 0]], 0.17, 0.12), ...[0.3, 0.6].map((t) => hoop('strap', [x, 2.7 - l * t, 0.02], 0.16, 0.03)), cut('ticket', [x + 0.1, 2.5, 0.2], [0.07, 0.1, 0.015])); }
  return make({ K: 13, box: [-1.95, 1.95, 0, 3.15, -0.55, 0.55], shapes, parcel: (q) => (grain(q, 2, seed) > 0.2 ? 0x6a3634 : cloth(q, RAMP.linen, -0.12)), strap: () => 0x3a2a20, ticket: () => 0xd8b070 });
}
/** Thread by the hundredweight: three great reels, and the needle that goes with them. */
export const buildReels = (seed) => make({ K: 12, box: [-1.4, 1.4, 0, 2.9, -0.9, 0.9], shapes: [...[[-0.8, 0.1, RAMP.velvet], [0, -0.3, RAMP.jet], [0.7, 0.2, RAMP.linen]].flatMap(([x, z, ramp], k) => [turned('beam', [x, 0, z], [[0, 0.44], [0.1, 0.44]]), Object.assign(turned('thread', [x, 0.1, z], [[0, 0.34], [0.5 + h1(k, seed) * 0.4, 0.36]]), { ramp }), turned('beam', [x, 0.62 + h1(k, seed) * 0.4, z], [[0, 0.44], [0.1, 0.44]])]), rod('steel', [1.15, 0, 0.6], [0.6, 2.8, -0.1], 0.08, 0.05), path('red', [[0.62, 2.6, -0.06], [0.1, 1.8, 0.4], [-0.6, 0.9, 0.44]], 0.055, 0.055, { hard: true })], thread: (q) => toneAt(q.shape.ramp, 0.4 + (mod(q.y, 0.08) < 0.04 ? 0.16 : -0.08)), red: () => 0xb02838 });

/* ------------------------------------------------------------ the Chapel ------------------------------------------------------------ */

/** A pew, its end cut in a lancet. Looks along -z, `half` its half length along x. */
export const buildPew = (seed, half = 2.2) => make({ K: 11, box: [-half - 0.1, half + 0.1, 0, 1.7, -0.6, 0.6], shapes: [cut('wood', [0, 0.6, 0], [half, 0.06, 0.34]), cut('wood', [0, 1.06, 0.38], [half, 0.42, 0.06], { rot: [-0.12, 0, 0] }), ...both((k) => ({ tag: 'end', hard: true, d: (x, y, z) => Math.max(Math.abs(x - k * half) - 0.08, lancet(z - 0.06, y, 0.46, 1.6), -y) })), ...(seed % 3 === 0 ? [...candle([half * 0.5, 0.66, 0], 0.16), cut('book', [-half * 0.3, 0.7, 0], [0.16, 0.05, 0.12])] : [])], wood: (q) => (grain(q, 1.4, seed) > 0.36 ? tone(q, RAMP.moss) : boards(q, RAMP.wood, { axis: 'x', wide: 0.24, more: 0.04 })), end: (q) => (Math.abs(q.nx) > 0.5 && lancet(q.z - 0.06, q.y - 0.2, 0.28, 1.1) < 0 && q.y > 0.2 ? RAMP.wood[0] : tone(q, RAMP.wood, 0.1)), book: () => 0x5a1620 });
/** The altar she was to be married at, laid for it still. Looks along +z. */
export const buildAltar = () => make({
  K: 9, box: [-3.2, 3.2, 0, 7.4, -1.6, 2.2],
  shapes: [cut('step', [0, 0.16, 0.2], [3.1, 0.18, 1.8]), cut('step', [0, 0.46, 0], [2.6, 0.16, 1.4]), cut('marble', [0, 1.16, 0], [1.8, 0.6, 0.62]), cut('linen', [0, 1.82, 0.02], [2, 0.07, 0.76]), cut('cloth', [0, 1.2, 0.68], [0.62, 0.66, 0.05]), ...both((k) => [...[1.2, 1.6].flatMap((x, i) => [turned('gold', [k * x, 1.88, -0.1], [[0, 0.16], [0.1, 0.05], [0.5 + i * 0.2, 0.05], [0.56 + i * 0.2, 0.12]]), ...candle([k * x, 2.46 + i * 0.2, -0.1], 0.4, 0.07)]), turned('gold', [k * 0.7, 1.88, 0.2], [[0, 0.12], [0.06, 0.04], [0.2, 0.04], [0.28, 0.14], [0.46, 0.15]]), post('marble', [k * 2.3, 0.6, -1], 4.4, 0.2)]), { tag: 'reredos', hard: true, d: (x, y, z) => Math.max(lancet(x, y - 0.6, 2.4, 6.6), 0.6 - y, Math.abs(z + 1.2) - 0.18) }, { tag: 'veil', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 0.5 - (5.4 - y) * 0.16, y - 5.6, 2.2 - y, Math.abs(z + 0.86 - Math.sin(x * 6) * 0.06) - 0.06) }, ell('bloom', [0, 5.7, -0.8], [0.4, 0.3, 0.26]), ...[-0.34, 0, 0.34].map((x) => ell('bloom', [x, 1.98, 0.36], 0.16, { hard: true }))],
  step: (q) => tone(q, RAMP.marble, -0.1), cloth: (q) => sign(q.x, q.y - 1.3, 0.44, cloth(q, RAMP.purple)), veil: (q) => (vnoise(q.x * 4, q.y * 3, 0, 1240) > 0.8 ? 0 : cloth(q, RAMP.linen, 0.1)), bloom: (q) => tone(q, RAMP.velvet, 0.1, { size: 6 }),
  reredos: (q) => { const d = Math.hypot(q.x, q.y - 4.6); return q.nz < 0.4 ? tone(q, RAMP.stone) : d < 1.2 ? (blackSun(q.x, q.y - 4.6, 1.16) ? RAMP.gold[4] : RAMP.jet[1]) : mod(q.x + 0.4, 0.8) < 0.1 || mod(q.y, 1.3) < 0.1 ? RAMP.gold[2] : tone(q, RAMP.stone, 0.1); },
});
/** The organ, its pipes standing like a wood. Its back to -z. */
export function buildOrgan() {
  const shapes = [cut('case', [0, 1.1, 0], [2.4, 1.1, 0.7]), cut('case', [0, 1.4, 0.9], [1.1, 0.12, 0.34]), cut('keys', [0, 1.54, 0.96], [0.94, 0.05, 0.2]), cut('beam', [0, 0.36, 1.6], [0.7, 0.36, 0.2]), cut('case', [0, 2.3, 0], [2.6, 0.14, 0.8])];
  for (let k = -7; k <= 7; k++) { const h = 3.6 - Math.abs(Math.abs(k) - 4) * 0.36 + (k === 0 ? 1.4 : 0); shapes.push(turned('pipe', [k * 0.32, 2.4, 0.2], [[0, 0.07], [0.4, 0.14], [h, 0.14]])); }
  return make({ K: 9, box: [-2.8, 2.8, 0, 7, -0.85, 1.9], shapes: [...shapes, ...both((k) => candle([k * 1, 1.52, 1.1], 0.3))], case: (q) => (q.nz > 0.5 && q.y < 2 && lancet(mod(q.x, 0.8) - 0.4, q.y - 0.2, 0.28, 1.6) < 0 && q.y > 0.2 ? RAMP.wood[0] : tone(q, RAMP.wood, 0.06)), keys: (q) => (mod(q.x, 0.12) < 0.03 ? 0x1a1a20 : 0xe8dcc0), pipe: (q) => (q.y > 2.9 && q.y < 3.1 && q.nz > 0.5 ? 0x0c0c12 : tone(q, RAMP.brass, 0.1, { rough: 0.2 })) });
}

/* ------------------------------------------------------------ the gates ------------------------------------------------------------ */

/** Half of a gate: a round tower's shoulder with a lamp on it, the haunch of the arch springing toward +x. Looks to -z. */
export function buildGateTower(seed) {
  const haunch = { tag: 'stone', hard: true, d: (x, y, z) => Math.max(Math.abs(z) - 0.8, x - 5.5, -x - 0.6, y - 9.3, 5.6 - y, 5.3 - Math.hypot((x - 5.4) * 1.05, y - 3.8)) };
  const shapes = [turned('stone', [0, 0, 0], [[0, 1.7], [0.8, 1.62], [1, 1.4], [8, 1.36], [8.6, 1.7], [9.4, 1.7]]), haunch, ...around(8, (c, s) => cut('stone', [c * 1.45, 9.7, s * 1.45], [0.32, 0.42, 0.32])), hoop('trim', [0, 5.4, 0], 1.4, 0.12), cut('trim', [2.4, 9.34, 0], [3.2, 0.14, 0.92]), { tag: 'slit', hard: true, d: (x, y, z) => Math.max(lancet(x, y - 6.2, 0.2, 1.4), 6.2 - y, Math.abs(z + 1.36) - 0.08) }, ell('gargoyle', [0, 4.6, -1.6], [0.3, 0.34, 0.5]), ell('gargoyle', [0, 4.7, -2.1], [0.24, 0.24, 0.3]), ...both((k) => [ell('ember', [k * 0.11, 4.78, -2.36], 0.05, { hard: true }), rod('gargoyle', [k * 0.14, 4.86, -2.04], [k * 0.3, 5.2, -1.9], 0.07, 0.02), path('gargoyle', [[k * 0.24, 4.7, -1.5], [k * 0.7, 5.1, -1.3], [k * 0.6, 4.3, -1.4]], 0.09, 0.04)])];
  return make({ K: 6.5, box: [-1.9, 5.6, 0, 10.2, -2.5, 1.9], shapes, blend: 0.12, stone: (q) => ashlar(q, RAMP.stone, { course: 0.62, wide: 1.15 }), trim: (q) => tone(q, RAMP.stone, 0.18), slit: () => (seed % 2 ? FLAME : BLOOD_LIT), gargoyle: (q) => tone(q, RAMP.slate, 0.16, { size: 3 }) });
}
/** The stone over the way with the Duke's sun on it. Looks to -z, hung from its middle. */
export const buildKeystone = () => make({ K: 9, box: [-1.4, 1.4, -1.7, 1.6, -0.6, 0.4], shapes: [{ tag: 'boss', hard: true, d: (x, y, z) => Math.max(Math.hypot(x, y) - 1.3, Math.abs(z) - 0.34) }, hoop('gold', [0, 0, -0.34], 1.2, 0.12, 'z'), ell('dark', [0, 0, -0.34], [0.42, 0.42, 0.2], { hard: true })], boss: (q) => (blackSun(q.x, q.y, 1.1) ? RAMP.gold[4] : RAMP.jet[2]) });
/** The bars themselves, `span` across and `tall` high, hung from y 0 down. */
export function buildPortcullis(span, tall = 6) {
  const shapes = [];
  const n = Math.round(span / 0.72);
  for (let k = 0; k <= n; k++) { const x = -span / 2 + (k * span) / n; shapes.push(cut('iron', [x, -tall / 2 + 0.2, 0], [0.12, tall / 2 - 0.2, 0.12]), path('iron', [[x, -tall + 0.5, 0], [x, -tall, 0]], 0.13, 0.02, { hard: true })); }
  for (let y = -0.4; y > -tall + 0.4; y -= 0.95) shapes.push(cut('iron', [0, y, 0], [span / 2, 0.12, 0.09]));
  shapes.push(slab('lock', [0, -tall * 0.55, 0.02], [0.6, 0.6, 0.14], 0.03));
  return make({ K: 9, box: [-span / 2 - 0.2, span / 2 + 0.2, -tall - 0.05, 0.1, -0.25, 0.25], shapes, lock: (q) => sign(q.x, q.y + tall * 0.55, 0.52, RAMP.jet[1]) });
}

/* ------------------------------------------------------------ the Sunless Throne ------------------------------------------------------------ */

/**
 * The throne: five steps of jet, a seat between two mourners, and behind it the sun itself, black, the last of its
 * light leaking round the edge, hung in the ring of iron they took it out of the sky with. Looks along +z.
 */
export function buildThrone() {
  const step = (hw, y0, y1, z1) => ({ tag: 'step', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - hw, y0 - y, y - y1, -3.6 - z, z - z1, Math.abs(x) + z - hw - z1 + 1.1) });
  const SY = 10.4;
  const shapes = [
    step(7.4, 0, 0.42, 5.4), step(6.5, 0.42, 0.84, 4.5), step(5.6, 0.84, 1.26, 3.6), step(4.7, 1.26, 1.68, 2.7), step(3.8, 1.68, 2.1, 1.8), cut('runner', [0, 2.13, -0.4], [0.9, 0.04, 2]),
    slab('seat', [0, 2.9, -1], [1.3, 0.8, 1], 0.08), slab('velvet', [0, 3.76, -0.94], [1.06, 0.14, 0.86], 0.1), { tag: 'back', hard: true, d: (x, y, z) => Math.max(lancet(x, y - 2, 1.5, 5.4), 2 - y, Math.abs(z + 2.1) - 0.24) },
    ...both((s) => [slab('seat', [s * 1.5, 4.1, -0.9], [0.26, 0.24, 1.06], 0.06), ...skull(s * 1.5, 4.1, 0.2, 0.62), cut('seat', [s * 1.5, 3, 0], [0.24, 0.9, 0.24]), ...mourner([s * 3.4, 2.1, -0.6], 1.5), cut('trim', [s * 3.4, 2.2, -0.6], [1, 0.12, 1]), post('jet', [s * 2.5, 2, -2.6], 6.6, 0.3), path('ring', [[s * 2.5, 8.4, -2.6], [s * 3.6, 9.6, -2.7], [s * 3.9, SY, -2.7]], 0.24, 0.2, { hard: true })]),
    { tag: 'sun', hard: true, d: (x, y, z) => Math.max(Math.hypot(x, y - SY) - 3.1, Math.abs(z + 2.7) - 0.34 * Math.sqrt(Math.max(0, 1 - ((Math.hypot(x, y - SY)) / 3.3) ** 2)) - 0.1) }, hoop('ring', [0, SY, -2.7], 3.9, 0.26, 'z'), ...around(9, (c, s) => path('ray', [[c * 3.9, SY + s * 3.9, -2.7], [c * 4.8, SY + s * 4.8, -2.7], [c * 5.6, SY + s * 5.6, -2.7]], 0.34, 0.05, { hard: true }), Math.PI / 2),
  ];
  return make({
    K: 6, box: [-7.6, 7.6, 0, 16.2, -3.6, 5.6], shapes, blend: 0.14,
    step: (q) => (q.ny > 0.6 ? (Math.abs(q.x) < 0.92 ? cloth(q, RAMP.velvet, 0, 0) : Math.abs(mod(q.x + 0.75, 1.5) - 0.75) > 0.7 ? RAMP.gold[1] : tone(q, RAMP.jet, 0.1)) : Math.abs(mod(q.y, 0.42) - 0.34) < 0.07 ? RAMP.gold[2] : tone(q, RAMP.jet)),
    seat: (q) => (mod(q.y, 0.7) < 0.1 ? RAMP.gold[2] : tone(q, RAMP.jet, 0.12)), back: (q) => (q.nz > 0.4 && lancet(q.x, q.y - 2.2, 1.24, 4.8) < 0 ? sign(q.x, q.y - 5.4, 0.86, cloth(q, RAMP.velvet)) : RAMP.gold[2]), runner: (q) => cloth(q, RAMP.velvet), trim: (q) => tone(q, RAMP.jet, 0.2),
    ring: (q) => (mod(Math.atan2(q.x, q.y - SY) * 5.73, 1) < 0.14 ? RAMP.gold[4] : tone(q, RAMP.iron, 0.04)), ray: (q) => tone(q, RAMP.gold, 0.04),
    sun: (q) => { const d = Math.hypot(q.x, q.y - SY) + (vnoise(q.x * 1.6, q.y * 1.6, 0, 1241) - 0.5) * 0.4; return d > 2.95 ? CANDLE : d > 2.72 ? FLAME : d > 2.5 ? BLOOD_LIT : tone(q, RAMP.jet, -0.3, { rough: 0.3 }); },
  });
}
/** What holds the sun down: an iron stake as high as three men, its chain gone slack. */
export const buildStake = (seed) => make({ K: 9, box: [-0.9, 0.9, 0, 5.2, -0.9, 1.6], shapes: [cut('jet', [0, 0.3, 0], [0.7, 0.32, 0.7]), post('iron', [0, 0.4, 0], 4, 0.24, 0.16), path('iron', [[0, 4.2, 0], [0, 4.6, 0], [0, 5.1, 0]], 0.36, 0.03, { hard: true }), hoop('iron', [0, 3.4, 0.24], 0.3, 0.08, 'z'), ...links('iron', [0, 3.2, 0.3], [0.2 + h1(1, seed) * 0.4, 0.1, 1.4], 0.4, 0.2), hoop('gold', [0, 2.4, 0], 0.22, 0.08)] });

/* ------------------------------------------------------------ the Drowned Road, above ground ------------------------------------------------------------ */

/** A pier of the bridge that went out to the castle, `tall` of it left; the stub of an arch reaches for the next. */
export function buildBridgePier(seed, tall = 5) {
  const snap = (x, y, z) => x - 2 - h1(1, seed) - vnoise(y * 1.6, z * 1.6, 0, seed) * 1.2;
  const shapes = [cut('stone', [0, tall / 2, 0], [0.9, tall / 2, 1.5]), { tag: 'stone', hard: true, d: (x, y, z) => Math.max(Math.abs(x) - 1.3 + y * 0.1, Math.abs(z) - 1.9 + y * 0.1, y - 3, -y) }, kept({ tag: 'stone', hard: true, d: (x, y, z) => Math.max(Math.abs(z) - 1.5, y - tall, 3.4 - Math.hypot(x - 4, (y - tall + 3.8) * 1.05), -x) }, snap), cut('trim', [0, tall, 0], [1.1, 0.14, 1.7]), ...both((k) => kept(cut('stone', [0.6, tall + 0.6, k * 1.4], [2.4, 0.5, 0.2]), snap))];
  return make({ K: 7, box: [-1.6, 4.4, 0, tall + 1.3, -2.1, 2.1], shapes, stone: (q) => ashlar(q, RAMP.stone, { course: 0.6, wide: 1.1, damp: 1.6 }), trim: (q) => tone(q, RAMP.stone, 0.14) });
}
/** A rowing boat with its bottom out, drawn up and never gone back for. */
export const buildWreck = (seed) => make({ K: 11, box: [-0.95, 0.95, 0, 1.2, -2.2, 2.2], shapes: [less({ tag: 'pale', hard: true, d: (x, y, z) => Math.max(Math.hypot(x / 0.86, (y - 0.9) / 0.86) - Math.sqrt(Math.max(0.02, 1 - (z / 2.2) ** 2)), y - 0.86) * 0.7 }, { d: (x, y, z) => Math.max(Math.hypot(x / 0.74, (y - 0.94) / 0.76) - Math.sqrt(Math.max(0.01, 1 - (z / 2.06) ** 2)), 0) - 0.001 }, ell('x', [0.4, 0.2, 0.6], [0.5, 0.4, 0.6])), ...[-0.8, 0.3].map((z) => cut('pale', [0, 0.72, z], [0.7, 0.04, 0.14])), rod('pale', [0.5, 0.9, -1.2], [-0.4, 0.96, 1.3], 0.045)], pale: (q) => (grain(q, 2, seed) > 0.24 ? tone(q, RAMP.moss) : boards(q, RAMP.pale, { axis: 'z', wide: 0.2, more: -0.14 })) });
/** Reeds and a lily or two at a waterside. */
export function buildReeds(seed) {
  const shapes = [ell('moss', [0, 0, 0], [0.7, 0.14, 0.6])];
  for (let k = 0; k < 12; k++) { const a = k * 2.4; const o = 0.1 + h1(k, seed) * 0.6; const h = 0.8 + h1(k, seed, 1) * 1.1; const [x, z] = [Math.cos(a) * o, Math.sin(a) * o]; shapes.push(rod('reed', [x, 0, z], [x + Math.cos(a) * 0.24, h, z + Math.sin(a) * 0.24], 0.06, 0.045)); if (k % 3 === 0) shapes.push(path('head', [[x + Math.cos(a) * 0.24, h - 0.05, z + Math.sin(a) * 0.24], [x + Math.cos(a) * 0.27, h + 0.26, z + Math.sin(a) * 0.27]], 0.085, 0.08, { hard: true })); }
  return make({ K: 14, box: [-1.1, 1.1, 0, 2.3, -1.1, 1.1], shapes, reed: (q) => tone(q, RAMP.moss, 0.1), head: () => 0x4a2e1c });
}
