import { carveForm, clamp01, ell, hoop, joinForms, lathe, less, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fist, hide, lit, metal, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { plate, solid } from '../plateForm.js';
import { COPPER, PIT, STEEL, fract, helix, wheel } from './clockPaint.js';

/**
 * The Winder of the Starfall Orrery, carved in pieces over the kit's man: a dwarf who was built into his coat when he got too old for the
 * work, and nothing of him left but the beard. The coat is a boiler, plates of old brass on blue leather with a fire in its belly and a
 * chimney over its left shoulder; what the fire is for is the mainspring in the drum on its back, that is wound at the pin in its breast.
 * It has the bells of an alarm clock on its cap, and its key is for the great wheels. One unit is WIND_U metres; +z is the way it faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
export const WIND_U = 0.04;
export const WIND_BONES = { hip: 17.6, waist: 3.4, neck: [0, 13.2, 7.4], shoulder: [11.2, 10.8, 1.4], arm: 10, grip: 11.4, wrist: 10, leg: [5, 0, 0], thigh: 7.4, shin: 7.4, sole: 2.8 };
const K = 1.5;
const FINE = 1.9;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

/** Brass that has not been polished since the Keepers went, and the leather it is riveted to. */
export const OLD = [0x221003, 0x452405, 0x6d3e08, 0x975e10, 0xc4871f, 0xf2bb4a];
const LEATHER = [0x050817, 0x0a1130, 0x101d4e, 0x1a2f72, 0x2f4c9c];
const GLOVE = [0x160b08, 0x2a1610, 0x44261a, 0x643c28];
const IRON = [0x0b0c11, 0x181a22, 0x2a2e3a, 0x434a5b, 0x6c7690];
const BEARD = [0x4c463e, 0x857d70, 0xb9b1a2, 0xe2dccf, 0xfbf8f0];
const IVORY = [0x6a5c40, 0xa89468, 0xd8c698, 0xf4e8c8];
/** Coals, from the heart of them to the skin; and what lights its eyes. */
const COALS = [0xfff0a8, 0xffb43a, 0xff6a14, 0xc02c08].map((c) => c | GLOW);
const LAMP = [0xfff6c8, 0xffcf58, 0xff9620].map((c) => c | GLOW);
const old = (q, more = 0) => metal(OLD, q, more);
const iron = (q, more = 0) => metal(IRON, q, more);
const steel = (q, more = 0) => metal(STEEL, q, more);
const copper = (q, more = 0) => metal(COPPER, q, more);
const leather = (q, more = 0) => hide(LEATHER, q, more);
const stuff = (q, more = 0) => ({ bright: () => old(q, 0.18 + more), steel: () => steel(q, more), copper: () => copper(q, more), iron: () => iron(q, more), leather: () => leather(q, more), pit: () => PIT }[q.tag] || (() => old(q, more)))();
/** A plate of it: bright along its rim, with a dark line inside that; dark where it has been cut across. */
const riveted = (q, w = 0.6, face = old, more = 0) => {
  if (q.shape.deep?.(q.x, q.y, q.z) > 1) return PIT;
  const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9;
  return e < w ? old(q, 0.2) : face(q, more - (e < w + 0.4 ? 0.3 : 0));
};
/** Quilted: seams that cross, and dark along them. */
const quilt = (q, u, v, step = 3) => { const e = min(abs(fract((u + v) / step) - 0.5), abs(fract((u - v) / step) - 0.5)); return leather(q, e < 0.1 ? -0.24 : 0.05 * e); };
/** Heads of rivets at `at` = [[x, y, z]...]. */
const rivets = (at, r = 0.55) => at.map((c) => ell('bright', c, [r, r, r], { hard: true }));
const round = (n, R, y, z, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + (i / n) * TAU; return [R * sin(a), y + R * cos(a), z]; });

/* ------------------------------------------------------------ the coat ------------------------------------------------------------ */

const COAT = loft('coat', 'y', [[-2, 0, 0.4, 7.4, 7, 6.4], [0.6, 0, 0.4, 9, 8.6, 7.6], [4, 0, 0.4, 10.4, 9.8, 8.8], [8, 0, 0, 10.9, 9.2, 9.8], [11.4, 0, -0.4, 10, 7.6, 10], [14, 0, -1.4, 7.4, 5.6, 8.8], [16, 0, -2.6, 4.4, 3.4, 6]]);
/** The middle of its fire door, and how wide that is; the pin it is wound at, over that; the glass that says how hard it is pressed. */
export const FIRE = [0, 2.5, 10.2];
const MOUTH = 3.7;
export const PIN = [0, 9.5, 9.2];
export const GAUGE = [5.2, 9.7, 8.4];
/** Its mainspring's drum, and what it is hinged and hung by. */
export const DRUM = [0, 8.2, -11.2];
export const STACK_AT = [-7.4, 12, -4.4];
export const HINGE = [-4.6, FIRE[1], 10];
const HOLE = { d: (x, y, z) => max(hypot(x, y - FIRE[1]) - MOUTH, 3.4 - z) };
const around = (x, z) => atan2(x, z);
const chest = () => ({
  K, box: [-12, 12, -4, 17.4, -13, 12.6], blend: 0.5, core: PIT, skin: 1.6,
  shapes: [
    { ...solid('coat', less(COAT, HOLE), 0, (x, y) => max(-1.6 - y, y - 15.6)), face: COAT },
    // Plates before and behind, with the leather let in at its sides; a yoke over its shoulders; a band about its middle.
    { ...solid('plate', less(COAT, HOLE), 0.7, (x, y, z) => max(abs(around(x, z)) * 9 - 9.4, -0.4 - y, y - 8.2)), face: COAT },
    solid('yoke', COAT, 1.1, (x, y, z) => max(7.6 - y - (z > 0 ? 0 : 1.6) + abs(x) * 0.12, y - 14.4)),
    solid('band', COAT, 1.2, (x, y, z) => max(-1.2 - y, y - 0.7 - (z > 0 ? 0.3 : 0))),
    solid('strap', COAT, 0.5, (x, y, z) => max(abs(abs(around(x, z)) - 1.62) * 9 - 1.2, 0.4 - y, y - 9)),
    hoop('iron', [0, FIRE[1], FIRE[2] - 0.6], MOUTH + 0.8, 0.95, 'z', { h: 1.5 }),
    { tag: 'coal', hard: true, d: (x, y, z) => max(HOLE.d(x, y, z), hypot(x * 0.7, (y - 0.2) * 1.1, (z - 5.4) * 0.8) - 2.9 + vnoise(x * 0.8, y * 0.8, z * 0.8, 5) * 1.1) },
    // What it is wound at: a square pin of steel in a boss; and the glass across from that.
    lathe('bright', [PIN[0], PIN[1], PIN[2] - 1.6], [[0, 2.9], [1, 2.6], [1.5, 1.6]], 'z'), slab('steel', [PIN[0], PIN[1], PIN[2] + 0.6], [0.8, 0.8, 1.5], 0.1),
    lathe('gauge', [GAUGE[0], GAUGE[1], GAUGE[2] - 1.6], [[0, 2.9], [1.8, 2.9]], 'z'), hoop('bright', [GAUGE[0], GAUGE[1], GAUGE[2] + 0.2], 2.8, 0.55, 'z'),
    hoop('red', [-5.4, 9.5, 9.4], 2, 0.5, 'z'), slab('red', [-5.4, 9.5, 9.4], [2, 0.36, 0.36], 0.1), slab('red', [-5.4, 9.5, 9.4], [0.36, 2, 0.36], 0.1), path('bright', [[-5.4, 9.5, 6], [-5.4, 9.5, 9.8]], 0.8, 0.8, { hard: true }),
    // A pipe from its fire to its chimney, and the bracket its drum is on.
    path('copper', [[-7.6, 2.4, 7], [-10.6, 4.4, 4.4], [-11, 8, 0], [-8.6, 12.4, -3.6]], 1.05, 1.05, { hard: true }), hoop('bright', [-10.9, 5.4, 3.2], 1.2, 0.5, 'y'),
    path('iron', [[0, DRUM[1], -7], [0, DRUM[1], DRUM[2] + 0.4]], 5.4, 5.8, { hard: true }),
    ...rivets(round(10, MOUTH + 0.8, FIRE[1], FIRE[2] + 0.5, 0.3), 0.6), ...rivets([-9, -6.2, 6.2, 9].map((x) => [x, 11.6 - abs(x) * 0.12, x * x > 60 ? 4.6 : 7]), 0.7),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'coal') return COALS[min(3, floor(vnoise(x * 0.9, y * 0.9, z * 0.9, 8) * 4.6 + (q.ny < 0.2 ? 0.6 : 0)))];
    if (HOLE.d(x, y, z) < 0.5 && z < 8.4 && (q.tag === 'coat' || q.tag === 'plate')) return y < 2.4 ? COALS[3] : 0x3a1006;
    if (q.tag === 'gauge') {
      if (z < GAUGE[2] - 0.1) return old(q);
      const [u, v] = [x - GAUGE[0], y - GAUGE[1]];
      const [r, a] = [hypot(u, v), atan2(u, v)];
      // From the left round over the top: the last of it is red.
      if (r > 1.5 && r < 2.4) return a > 0.9 && a < 2.4 ? 0xb0201a : abs(fract(a / 0.52 + 0.5) - 0.5) < 0.2 && abs(a) < 2.4 ? IRON[0] : IVORY[3];
      return r < 0.7 ? OLD[3] : IVORY[2];
    }
    if (q.tag === 'red') return toneAt([0x3a0808, 0x6e1010, 0xa01c16, 0xcc3a26], lit(q));
    if (q.tag === 'coat') return q.shape.face.d(x, y, z) < -1.4 ? PIT : quilt(q, around(x, z) * 10, y);
    if (q.tag === 'strap') return hide(GLOVE, q, q.shape.edge(x, y, z) < 0.4 ? -0.2 : 0.1);
    if (q.tag === 'plate') return riveted(q, 0.7, old, z < 0 ? -0.1 : abs(fract(y / 2.8) - 0.5) < 0.08 ? -0.3 : -0.04);
    if (q.tag === 'yoke') return riveted(q, 0.7, abs(x) < 3 ? copper : old, -0.04);
    if (q.tag === 'band') return riveted(q, 0.4, old, abs(fract(around(x, z) * 2.4) - 0.5) < 0.12 ? 0.24 : -0.12);
    return stuff(q);
  },
});
/** Its door, hung at its left side: bars of iron in a ring. */
const door = () => ({
  K: FINE, box: [-0.8, 9.6, -5, 5, -1.4, 1.8], blend: 0.2, core: IRON[0],
  shapes: [
    { tag: 'iron', hard: true, d: (x, y, z) => max(abs(hypot(x - 4.6, y) - MOUTH) - 0.7, abs(z) - 0.8) },
    ...[-2, 0, 2].map((u) => slab('iron', [4.6 + u, 0, 0.1], [0.55, 3.7 - abs(u) * 0.3, 0.6], 0.2)), slab('iron', [4.6, 0, 0.5], [3.7, 0.5, 0.5], 0.2),
    slab('bright', [8.7, 0, 0.9], [0.8, 1.2, 0.7], 0.2), ...[-1.6, 1.6].map((y) => ell('bright', [0.3, y, 0.3], [0.8, 0.9, 0.9], { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'iron' && q.nz > 0.4 && hypot(q.x - 4.6, q.y) < 3.4 ? iron(q, 0.05) : stuff(q)),
});
const needle = () => ({ K: 3, box: [-0.8, 0.8, -0.9, 2.5, -0.4, 0.5], blend: 0.1, core: IRON[0], shapes: [{ tag: 'iron', hard: true, d: (x, y, z) => max(abs(z) - 0.32, min(max(abs(x) - 0.36, -0.7 - y, y - 2.2), hypot(x, y) - 0.7)) }], paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y) < 0.5 ? OLD[5] : 0x7a1410) });

/** The drum on its back, that lies open: a toothed ring, with spokes across the mouth of it; and in that its mainspring, wound flat. */
const RIM = 8;
const drum = () => ({
  K, box: [-9.8, 9.8, -9.8, 9.8, -2.6, 2.4], blend: 0.3, core: PIT, skin: 1.4,
  shapes: [
    { tag: 'drum', hard: true, d: (x, y, z) => { const r = hypot(x, y); const u = fract((atan2(y, x) / TAU) * 22); const tooth = clamp01(1.7 - abs(u - 0.5) * 5) * (abs(z + 0.2) < 1 ? 1.3 : 0); return max(r - RIM - tooth, abs(z) - 1.9, min(6.7 - r, -z - 0.9)); } },
    hoop('bright', [0, 0, -1.9], 7.5, 0.6, 'z'),
    ...rivets(round(11, 7.5, 0, -2.3), 0.5),
  ],
  paint: (q) => { if (q.d > 0) return 0; const r = hypot(q.x, q.y); return q.tag !== 'drum' ? stuff(q) : r < 6.8 ? IRON[0] : old(q, r > RIM ? 0.1 : -0.06); },
});
const PITCH = 2.1;
const coil = () => ({
  K: FINE, box: [-7, 7, -7, 7, -1.9, 1], blend: 0.2, core: STEEL[1],
  shapes: [
    { tag: 'steel', hard: true, d: (x, y, z) => { const r = hypot(x, y); const off = (fract((r - (atan2(y, x) / TAU) * PITCH) / PITCH) - 0.5) * PITCH; return max(abs(off) - 0.48, r - 6.4, 1.4 - r, abs(z + 0.4) - 1.1); } },
    lathe('bright', [0, 0, -1.7], [[0, 1.2], [0.5, 1.9], [2.4, 1.9]], 'z'), slab('steel', [0, 0, -1.5], [0.6, 0.6, 0.4], 0.1),
    slab('bright', [5.6, 0, -1.1], [1.1, 0.7, 0.6], 0.2),
  ],
  // Blued, and bright along the edge of the band.
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'steel' ? (q.z < -1 ? STEEL[5] : [0x20407e, 0x3560b0, 0x5a8ad8][q.nx + q.ny > 0.4 ? 2 : q.nx + q.ny > -0.4 ? 1 : 0]) : stuff(q)),
});

/** Its chimney, that leans back as far as it stoops; and the flap on that. */
export const STACK = { top: [-1.4, 14.6, -5.4] };
const stack = () => ({
  K, box: [-5.4, 3.4, -2.4, 17.6, -9.4, 3.4], blend: 0.3, core: PIT, skin: 1.5,
  shapes: [
    path('iron', [[0, -1.6, 0], [-0.1, 2, -0.4], STACK.top], 2.2, 1.9, { hard: true }),
    ...[[0.18, 2.75], [0.5, 2.5], [0.74, 2.35]].map(([k, r]) => ({ tag: 'bright', hard: true, d: (x, y, z) => up(x, y, z, (t, off) => max(off - r, abs(t - k * STACK.top[1]) - 0.6)) })),
    // Its crown: a ring of points, open at the top.
    { tag: 'crown', hard: true, d: (x, y, z) => up(x, y, z, (t, off, a) => { const R = 2 + 0.36 * clamp01((t - 13.4) / 3) * 3.2; return max(off - R - 0.45, R - 0.75 - off, 13 - t, t - 16.4 - 0.9 * abs(fract((a / TAU) * 6) - 0.5) * 2); }) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'crown' ? copper(q, q.y > 15.6 ? 0.1 : -0.04) : q.tag === 'iron' ? (q.y > 13.6 ? PIT : iron(q, q.y > 11 ? -0.2 : 0)) : stuff(q)),
});
/** How far along the way up it a point is, how far out from it, and round it. */
const WAY = (() => { const [x, y, z] = STACK.top; const l = hypot(x, y, z); return [x / l, y / l, z / l]; })();
function up(x, y, z, f) {
  const t = x * WAY[0] + y * WAY[1] + z * WAY[2];
  return f(t, hypot(x - WAY[0] * t, y - WAY[1] * t, z - WAY[2] * t), atan2(x - WAY[0] * t, z - WAY[2] * t));
}
/** Hinged behind: it lies over the mouth of it. */
const flap = () => ({
  K: FINE, box: [-3.4, 3.4, -0.6, 1.8, -0.8, 6.4], blend: 0.2, core: OLD[0],
  shapes: [{ tag: 'copper', hard: true, d: (x, y, z) => { const r = hypot(x, z - 3); return max(r - 3, abs(y - 0.5 + r * 0.14) - 0.36); } }, ell('bright', [0, 0.9, 3], [0.8, 0.8, 0.8], { hard: true }), path('bright', [[-1.2, 0, 0], [1.2, 0, 0]], 0.5, 0.5, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : stuff(q, -0.12)),
});

/* ------------------------------------------------------------ below that ------------------------------------------------------------ */

const HUB = loft('hub', 'y', [[-5, 0, 0.2, 6.4, 5, 5.2], [-2, 0, 0.3, 8, 6.4, 6.4], [1.4, 0, 0.4, 8.6, 7.4, 7], [3.6, 0, 0.4, 8, 6.8, 6.4]]);
const hips = () => ({
  K, box: [-10.4, 10.4, -6, 5, -8.6, 10.4], blend: 0.6, core: PIT, skin: 1.4,
  shapes: [
    solid('seat', HUB, 0, (x, y) => max(-4.8 - y, y - 3.4)),
    solid('belt', HUB, 0.9, (x, y) => max(-1.3 - y, y - 2)),
    lathe('badge', [0, 0.4, 6.6], [[0, 3.6], [1.8, 3.6], [2.2, 3]], 'z'), hoop('bright', [0, 0.4, 8.6], 3.2, 0.55, 'z'),
    // A pouch for small keys, and one to drink out of.
    slab('pouch', [-7.6, -1.6, 4], [1.9, 2.4, 1.5], 0.7, { rot: [0, -0.8, 0] }), slab('bright', [-8.2, -1, 5.2], [0.6, 0.6, 0.4], 0.2, { rot: [0, -0.8, 0] }),
    ...[0, 1, 2].map((i) => path('small', [[7.6 + i * 0.9, -0.6, 4.6 - i * 1.5], [7.8 + i * 0.9, -4.4 + (i % 2) * 0.8, 4.8 - i * 1.5]], 0.45, 0.45, { hard: true })), ...[0, 1, 2].map((i) => hoop('small', [7.8 + i * 0.9, -4.9 + (i % 2) * 0.8, 4.8 - i * 1.5], 0.8, 0.4, 'x')),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'seat') return leather(q, -0.1);
    if (q.tag === 'belt') return q.shape.deep(q.x, q.y, q.z) > 1.4 ? PIT : hide(GLOVE, q, q.shape.edge(q.x, q.y, q.z) < 0.45 ? 0.2 : 0);
    if (q.tag === 'badge') {
      // The mark of the wheel he had the winding of.
      if (q.z < 8.2) return old(q);
      const [u, v] = [q.x, q.y - 0.4];
      const a = (atan2(u, v) / TAU) * 8;
      const r = hypot(u, v);
      return r < 0.9 ? OLD[5] : r < 2.5 && abs(fract(a + 0.5) - 0.5) * r < 0.42 ? OLD[4] : LEATHER[2];
    }
    if (q.tag === 'pouch') return hide(GLOVE, q, 0.06);
    return q.tag === 'small' ? steel(q, 0.04) : stuff(q);
  },
});
/** Leather down its front, scorched at the foot of it; and to either side a plate on that. */
export const APRON_AT = [0, -0.6, 7];
const apron = () => ({
  K, box: [-5.4, 5.4, -10.4, 1, -1.6, 2], blend: 0.2, core: PIT,
  shapes: [{ tag: 'leather', hard: true, d: (x, y, z) => { const t = clamp01(-y / 9.6); return max(abs(x) - lerp(3.8, 4.8, t), y - 0.6, -9.4 - y - abs(x) * 0.12, abs(z - 0.7 * (1 - (x / 5) ** 2) - 0.12 * sin(x * 1.7) * t) - 0.5); }, edge: (x, y) => min(lerp(3.8, 4.8, clamp01(-y / 9.6)) - abs(x), y + 9.4 + abs(x) * 0.12) }, ...rivets([[-3.4, -8, 1.1], [3.4, -8, 1.1], [0, -8.4, 1.5]], 0.6)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'leather') return stuff(q);
    const e = q.shape.edge(q.x, q.y);
    return e < 0.8 ? old(q, 0.06) : q.y < -4 - 2.6 * vnoise(q.x * 0.6, 1, 2, 3) ? hide([0x060608, 0x0c0e18, 0x141a30], q) : leather(q, e < 1.3 ? -0.26 : 0);
  },
});
const tasset = () => {
  const on = loft('tasset', 'y', [[-10, 0, 0.4, 5.4, 5.4, 5.2], [-4, 0, 0, 5, 5.2, 5], [1, 0, 0, 4.4, 4.6, 4.4]]);
  return {
    K, box: [-1, 7.2, -10.4, 2, -6.4, 7], blend: 0.2, core: PIT,
    shapes: [plate('under', on, -0.4, 0.4, (x, y, z) => max(-9.6 - y + abs(z) * 0.1, y - 1, abs(z) - 5, 1.6 - x)), plate('tasset', on, 0.4, 0.5, (x, y, z) => max(-7.2 - y + abs(z) * 0.3, y - 1.2, abs(z) - 3.9, 1.6 - x)), ...rivets([[5.6, -0.4, 0], [5.8, -5.4, 0]], 0.7)],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'under' ? leather(q, q.shape.edge(q.x, q.y, q.z) < 0.5 ? -0.3 : 0) : q.tag === 'tasset' ? riveted(q, 0.7, old, -0.06) : stuff(q)),
  };
};
/** Its tails behind. */
const tails = () => ({
  K, box: [-7.6, 7.6, -11, 1.4, -8.6, -2], blend: 0.2, core: PIT,
  shapes: [plate('leather', loft('tail', 'y', [[-11, 0, -0.8, 8, 7, 7.2], [-4, 0, 0, 7.8, 6.8, 6.8], [1.2, 0, 0.4, 7.4, 6.6, 6.4]]), 0.3, 0.45, (x, y, z) => max(-10 - y + abs(x) * 0.24, y - 1, z + 3, abs(x) - 7, 0.4 - abs(x) + clamp01((y + 3) / 2)))],
  paint: (q) => (q.d > 0 ? 0 : q.shape.edge(q.x, q.y, q.z) < 0.7 && abs(q.x) > 0.9 ? old(q, 0) : leather(q)),
});

const arm = (side) => () => ({
  K, box: [-5.4, 5.4, -12.6, 4, -5.2, 5.2], blend: 0.6, core: PIT, skin: 1.4,
  shapes: [
    ell('leather', [side * 0.2, -0.6, 0], [4.2, 4.2, 4.2]),
    worked(loft('leather', 'y', [[-11, 0, 0, 3.2, 3.2, 3.2], [-7, side * 0.2, 0.1, 3.9, 4, 3.9], [-1, side * 0.2, 0, 4, 4.2, 4.2]]), (x, y, z) => 0.22 * sin((y + x * 0.4) * 2.4)),
    hoop('bright', [side * 0.1, -7.2, 0], 3.9, 0.7, 'y', { h: 1.4 }),
    ell('joint', [0, -10, 0], [2.9, 2.9, 2.9], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leather' ? leather(q, q.y < -9 ? -0.2 : 0) : q.tag === 'joint' ? iron(q) : stuff(q)),
});
/** Its shoulder: a cap of brass like the lid of a boiler, on one of leather. */
const cap = () => {
  const lid = ell('cap', [1.4, 0.6, 0], [6, 5.8, 6.4]);
  return {
    K, box: [-5.4, 8.6, -7.4, 8, -7.6, 7.6], blend: 0.3, core: PIT, skin: 1.3,
    shapes: [
      solid('cap', lid, 0.5, (x, y, z) => max(-0.9 - y, (-3.4 - x) * 0.9)), solid('lame', ell('lame', [1.4, -1.4, 0], [5.8, 5.6, 6.1]), 0.2, (x, y, z) => max(-4 - y + abs(z) * 0.14, y + 0.6, (-0.6 - x) * 0.9)),
      solid('pad', ell('pad', [1, -2.6, 0], [5.6, 5.6, 5.6]), 0, (x, y, z) => max(-6.4 - y + abs(z) * 0.2, y + 2.6, (0.4 - x) * 0.9)),
      lathe('copper', [6.2, 1.8, 0], [[0, 2.8], [0.9, 2.4], [1.6, 1]], 'x'), ell('bright', [7.8, 1.8, 0], [0.7, 0.8, 0.8], { hard: true }),
      ...rivets([-4.4, -1.6, 1.6, 4.4].map((z) => [6.6 - z * z * 0.13, -0.2, z]), 0.6),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'cap' ? riveted(q, 0.8, old, abs(abs(q.z) - 3.2) < 0.4 && q.y > 1 ? -0.4 : abs(abs(q.z) - 3.2) < 0.9 && q.y > 1 ? 0.02 : -0.2) : q.tag === 'lame' ? riveted(q, 0.6, copper, -0.08) : q.tag === 'pad' ? leather(q, q.shape.edge(q.x, q.y, q.z) < 0.5 ? -0.3 : 0) : stuff(q)),
  };
};
/** Its forearms are the cylinders of an engine, with the rods down the outside of them. */
const fore = (side) => () => {
  const on = loft('barrel', 'y', [[-9.4, 0, 0, 3.4, 3.4, 3.4], [-7, 0, 0, 3.8, 3.8, 3.8], [-3, 0, 0, 4.1, 4.1, 4.1], [-0.8, 0, 0, 3.2, 3.3, 3.3]]);
  return {
    K, box: [-6.4, 6.4, -10.6, 3.8, -5.4, 5.4], blend: 0.3, core: PIT, skin: 1.4,
    shapes: [
      ell('iron', [0, 0, 0], [2.7, 2.7, 2.7], { hard: true }), { ...wheel('bright', 2.7, 0.6, 10, 0, { deep: 0.9 }), d: (x, y, z) => wheel('bright', 2.7, 0.6, 10, 0, { deep: 0.9 }).d(x - side * 2.8, y, z) },
      solid('barrel', on, 0, (x, y) => max(-9.2 - y, y + 0.9)), ...[-1.8, -5.2, -8.8].map((y) => hoop('band', [0, y, 0], y < -8 ? 3.5 : 3.9, 0.7, 'y', { h: 1.3 })),
      path('steel', [[side * 4.9, -1.6, 0], [side * 4.6, -9.4, 0]], 0.75, 0.75, { hard: true }), slab('bright', [side * 4.8, -3.4, 0], [1, 1.5, 1.3], 0.3), slab('bright', [side * 4.6, -8.6, 0], [0.9, 0.8, 1.1], 0.3),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'barrel' ? (q.y < -9 ? PIT : abs(q.y + 7) < 1.3 || abs(q.y + 3.5) < 1.2 ? copper(q, -0.04) : old(q, -0.1)) : q.tag === 'band' ? old(q, 0.14) : stuff(q)),
  };
};
/** Its left hand hangs half shut: three fingers as thick as a hunter's arm, and a thumb. */
const mitt = [
  slab('hand', [0.2, -1.6, 0], [1.9, 2.3, 2.7], 0.9),
  ...[-1.9, 0, 1.9].map((z) => path('finger', [[-0.5, -3, z], [-0.4, -5, z * 1.04], [1.1, -6, z], [2.3, -5.2, z * 0.94]], 1.15, 0.85, { hard: true })),
  path('finger', [[0.2, -0.8, 2.4], [1.2, -2.6, 3.5], [2, -4.1, 2.9]], 1.1, 0.85, { hard: true }),
];
const hand = (side) => () => ({
  K: FINE, box: [-4.4, 4.4, -7, 4.6, -4.8, 4.8], blend: 0.5, core: GLOVE[0],
  shapes: [...(side > 0 ? fist(side, 1.86) : mitt), path('hand', [[0, 0.8, 0], [0, 4, 0]], 2.2, 2.6), hoop('bright', [0, 2.9, 0], 2.5, 0.6, 'y', { h: 1.2 }), slab('back', [side * 2.1, -0.4, 0], [0.7, 1.9, 2.4], 0.4)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'back' ? old(q, 0) : q.tag === 'bright' ? stuff(q) : hide(GLOVE, q, q.tag === 'finger' ? 0.14 : 0)),
});
const thigh = (side) => () => ({
  K, box: [-5.2, 5.2, -9.6, 3.6, -5.2, 5.4], blend: 0.6, core: PIT, skin: 1.4,
  shapes: [
    ell('leather', [0, -0.4, 0], [4, 3.6, 4]), worked(loft('leather', 'y', [[-8.4, 0, 0.1, 3.4, 3.6, 3.3], [-4.6, side * 0.2, 0.1, 4.2, 4.3, 4], [0, side * 0.1, 0, 4.1, 4.1, 4]]), (x, y, z) => 0.2 * sin((y - x * 0.3) * 2.2)),
    hoop('strap', [side * 0.2, -4.6, 0.1], 4.2, 0.6, 'y', { h: 1.6 }), slab('bright', [side * 0.6, -4.6, 4.5], [1, 1.1, 0.5], 0.2),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'strap' ? hide(GLOVE, q, 0.1) : q.tag === 'leather' ? leather(q, q.y < -6.4 ? -0.14 : 0) : stuff(q)),
});
/** Springs under it, to take the weight of the coat: a rod of steel with a coil round it, between its knee and its boot. */
const shin = (side) => () => ({
  K, box: [-5, 5, -8.4, 4.6, -5, 6], blend: 0.3, core: PIT,
  shapes: [
    ell('iron', [0, 0, 0], [3, 3, 3], { hard: true }),
    { tag: 'cop', hard: true, d: (x, y, z) => max(ell('cop', [0, 0.2, 0.8], [4, 4, 4.2]).d(x, y, z), -0.4 - z * 0.6), edge: (x, y) => 3.5 - hypot(x, y - 0.2) }, lathe('copper', [0, 0.3, 4.2], [[0, 1.9], [0.8, 1.6], [1.3, 0.7]], 'z'),
    path('iron', [[0, -1, 0], [0, -8, 0]], 1.7, 1.7, { hard: true }), helix('steel', [0, -2.6, 0], [0, -6.6, 0], 3.1, 0.72, 2.6),
    hoop('bright', [0, -2, 0], 3, 0.8, 'y'),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cop' ? (q.shape.edge(q.x, q.y) < 0.6 ? old(q, 0.2) : old(q, -0.06)) : q.tag === 'steel' ? steel(q, 0.06) : stuff(q)),
});
/** Under its boots: leather, a shoe of iron round the edge of that, and nails. */
const shod = (q, side) => {
  const [x, z] = [q.x - side * 0.2, q.z - 1.9];
  if (q.ny > -0.4) return IRON[0];
  const edge = max(abs(x) - 2.9, abs(z) - 5);
  return edge > 0 ? STEEL[4] : hypot(abs(x) - 1.4, ((z + 12) % 2.8) - 1.4) < 0.86 ? OLD[5] : GLOVE[3];
};
const foot = (side) => () => ({
  K, box: [-4.6, 4.8, -2.8, 3.6, -5, 9], blend: 0.5, core: PIT,
  shapes: [
    lathe('band', [0, 2.6, 0], [[0, 3.6], [1.4, 3.9], [2.2, 3.4]]),
    loft('boot', 'z', [[-4.2, 0, -0.4, 2.6, 2, 2.2], [-2, 0, -0.1, 3.5, 2.4, 2.4], [1, side * 0.2, 0, 3.9, 2.4, 2.5], [4, side * 0.3, -0.5, 4, 2, 2], [6.4, side * 0.3, -0.9, 3.6, 1.6, 1.6], [8, side * 0.3, -1.4, 2.4, 0.8, 1]]),
    { tag: 'toe', hard: true, d: (x, y, z) => max(loft('toe', 'z', [[3, side * 0.3, -0.5, 4.4, 2.5, 2.2], [6.4, side * 0.3, -0.9, 4, 2.1, 1.9], [8.4, side * 0.3, -1.3, 2.7, 1.2, 1.4]]).d(x, y, z), 4.2 - z, -2.4 - y) }, ...rivets([[-2.4, 1.2, 4.9], [0.3 * side, 1.7, 4.9], [2.8, 1.2, 4.9]], 0.5),
    slab('sole', [side * 0.2, -2.4, 1.9], [4.1, 0.4, 6.2], 0.3),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? shod(q, side) : q.tag === 'boot' ? hide(GLOVE, q, 0) : q.tag === 'toe' ? old(q, q.z < 5 ? 0.16 : -0.04) : stuff(q)),
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const SKULL = ell('cap', [0, 4.4, 0.4], [5.4, 5.4, 5.8]);
export const EYE = [2.3, 3, 6.8];
export const BELL = [3.3, 11, 0.2];
const head = () => ({
  K: FINE, box: [-7.8, 7.8, -3.6, 14.6, -6.2, 9.8], blend: 0.4, core: PIT, skin: 1.4,
  shapes: [
    solid('cap', SKULL, 0, (x, y, z) => max(-1.4 - y, 0)),
    // Brass over the leather: a brow, a ridge, and a plate down either cheek.
    solid('brow', SKULL, 0.7, (x, y, z) => max(abs(y - 4.9 - max(0, z) * 0.06) - 0.8, -9)), solid('ridge', SKULL, 0.7, (x, y, z) => max(abs(x) - 1, 4.6 - y)),
    solid('cheek', SKULL, 0.5, (x, y, z) => max(y - 4.6, -1.8 - y, -0.6 - z, 1.4 - abs(x))),
    ...[-1, 1].flatMap((s) => [
      lathe('rim', [s * EYE[0], EYE[1], 4.4], [[0, 2.1], [2.6, 2.1]], 'z'), hoop('bright', [s * EYE[0], EYE[1], EYE[2] + 0.2], 1.9, 0.5, 'z'),
      { tag: 'lamp', hard: true, d: (x, y, z) => max(hypot(x - s * EYE[0], y - EYE[1]) - 1.6, z - EYE[2] - 0.5, 4.4 - z) },
      // The bells of an alarm clock, on two posts.
      path('iron', [[s * 1.6, 9.2, 0], [s * BELL[0], BELL[1], BELL[2]]], 0.6, 0.5, { hard: true }),
      { tag: 'bell', hard: true, d: (x, y, z) => { const [u, v] = [(x - s * BELL[0]) * 0.9 * s + (y - BELL[1]) * 0.44, (y - BELL[1]) * 0.9 - (x - s * BELL[0]) * 0.44 * s]; const r = hypot(u, v * 1.15, z - BELL[2]); return max(r - 2.8, -v - 0.2); } }, ell('iron', [s * (BELL[0] + 1.3), BELL[1] + 2.7, BELL[2]], [0.6, 0.6, 0.6], { hard: true }),
      // What is over his lip, to either side.
      path('hair', [[s * 0.5, -0.4, 7], [s * 2.8, -0.9, 6.8], [s * 5.2, -1.7, 5.4], [s * 7, -0.2, 4.4]], 1.4, 0.4, { hard: true }),
      path('hair', [[s * 1, 5.7, 7], [s * 2.6, 6.3, 6.8], [s * 4.8, 6, 5.4], [s * 5.8, 6.9, 4.4]], 0.8, 0.35, { hard: true }),
    ]),
    // It has been rubbed for luck.
    ell('nose', [0, 1.5, 7.4], [1.35, 1.7, 1.7], { hard: true }), ell('nose', [0.9, 0.9, 7], [0.8, 0.8, 0.9], { hard: true }), ell('nose', [-0.9, 0.9, 7], [0.8, 0.8, 0.9], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'lamp') { const r = hypot(abs(x) - EYE[0], y - EYE[1]); return LAMP[r < 0.6 ? 0 : r < 1.1 ? 1 : 2]; }
    if (q.tag === 'hair') return hair(q, x * 2.2 + y);
    if (q.tag === 'nose') return copper(q, 0.04);
    if (q.tag === 'cap') return y < -0.4 ? PIT : quilt(q, x, z, 3.4);
    if (q.tag === 'bell') return old(q, q.ny < -0.3 ? -0.2 : 0);
    if (q.tag === 'brow' || q.tag === 'ridge' || q.tag === 'cheek') return riveted(q, 0.35, old, q.tag === 'cheek' ? -0.06 : 0.06);
    return q.tag === 'rim' ? old(q, 0) : stuff(q);
  },
});
/** Strands of it, `u` across them; sooty toward the ends. */
const hair = (q, u, soot = 0) => toneAt(BEARD, lit(q, (fract(u * 0.6) < 0.34 ? -0.2 : 0.06) - soot, { base: 0.66, top: 0.2, front: 0.1, fold: 0.3, mottle: 0.06 }));
/** The hammer that goes between its bells. */
const striker = () => ({ K: FINE, box: [-1.1, 1.1, -0.6, 3.6, -1.1, 1.1], blend: 0.1, core: IRON[0], shapes: [path('steel', [[0, 0, 0], [0, 2.6, 0]], 0.4, 0.4, { hard: true }), ell('steel', [0, 2.8, 0], [0.9, 0.7, 0.8], { hard: true })], paint: (q) => (q.d > 0 ? 0 : steel(q, 0.1)) });
/** From his chin: it parts, and has a ring of brass on either half of it. It stops short of the fire. */
export const BEARD_AT = [0, -1, 4.8];
const PLAIT = [[2, -1.8, 0.8], [3.8, -4, 0.9], [4.9, -7, 0.6]];
const beard = () => ({
  K: FINE, box: [-7.4, 7.4, -11, 1.6, -3, 3.6], blend: 0.5, core: BEARD[0], skin: 1.6,
  shapes: [
    loft('hair', 'y', [[-4, 0, 0.4, 3, 1, 1], [-2.6, 0, 0.4, 4.6, 1.8, 1.8], [-0.6, 0, 0.2, 5, 2.4, 2.4], [1, 0, 0, 4.6, 1.8, 2]]),
    ...[-1, 1].flatMap((s) => [
      worked(path('plait', PLAIT.map(([x, y, z]) => [x * s, y, z]), 2, 1.4, { hard: true }), (x, y, z) => 0.36 * abs(sin(y * 1.15 + (x * s > 4 ? 1.4 : 0)))),
      hoop('bright', [s * 4.9, -7.2, 0.6], 1.4, 0.65, 'y', { h: 1.4 }), path('plait', [[s * 5, -7.8, 0.5], [s * 5.3, -10, 0.3]], 1.6, 0.7, { hard: true }),
    ]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bright' ? stuff(q) : q.tag === 'plait' ? hair(q, q.y * 1.05 + abs(abs(q.x) - 4.2) * 1.3, 0.3 * clamp01((-q.y - 7) / 3)) : hair(q, q.x * 1.6)),
});

/* ------------------------------------------------------------ the key ------------------------------------------------------------ */

/** Along it from its fist: the square socket that goes over a pin, where its neck begins, the middle of its bow, and the top of that. */
export const KEY = { foot: -15.4, neck: 9.4, bow: 17.6, top: 25.4 };
const LOBE = [5.8, 5.8, 1.9];
const key = () => {
  const lobes = (y, z) => hypot(abs(z) - LOBE[0], y - KEY.bow) - LOBE[1];
  const waist = (y, z) => max(abs(z) - 3 - 1.6 * clamp01((y - 13) / 5), abs(y - KEY.bow + 0.6) - 5.8);
  const eyes = (y, z) => hypot(abs(z) - LOBE[0] - 0.2, y - KEY.bow) - LOBE[2];
  const inside = (y, z) => min(max(-lobes(y, z), -waist(y, z)), eyes(y, z));
  return {
    K: 2, box: [-2.8, 2.8, KEY.foot - 1, KEY.top + 1.4, -12.2, 12.2], blend: 0.2, core: IRON[0], skin: 1.2,
    shapes: [
      // Thick in the rim, and let in between.
      { tag: 'bow', hard: true, d: (x, y, z) => { const e = inside(y, z); return max(-e, abs(x) - (e < 1 ? 1.8 : 1.2)) * 0.94; }, edge: inside },
      ell('bright', [0, KEY.bow, 0], [2.3, 2.2, 2.2], { hard: true }), lathe('bright', [0, KEY.top + 0.8, 0], [[0, 0.5], [1, 1.5], [2, 0.9], [3, 1.6]]),
      lathe('bright', [0, KEY.bow - 5.2, 0], [[0, 2.4], [1.4, 2.4], [1.8, 1.6], [2.8, 1.6], [3, 2.2], [3.8, 2.2]]),
      path('steel', [[0, KEY.neck, 0], [0, KEY.foot + 3, 0]], 1.15, 1.15, { hard: true }),
      ...[[-3.6, 3.6], [-10.4, -5.6]].map(([a, b]) => ({ tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.55 - 0.1 * sin(y * 4.4), a - y, y - b) })), ...[4, -4.4].map((y) => hoop('bright', [0, y, 0], 1.4, 0.6, 'y', { h: 1.1 })),
      less(slab('socket', [0, KEY.foot + 2.2, 0], [2.1, 2.4, 2.1], 0.4), slab('hole', [0, KEY.foot, 0], [1.1, 2.6, 1.1], 0.1)), hoop('bright', [0, KEY.foot + 4.6, 0], 1.9, 0.7, 'y', { h: 1.2 }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'grip') return hide(LEATHER, q, abs(fract((y + atan2(x, z) * 0.36) * 0.6) - 0.5) < 0.14 ? -0.3 : 0.08);
      if (q.tag === 'socket') return max(abs(x), abs(z)) < 1.3 ? PIT : steel(q, 0.08);
      if (q.tag !== 'bow') return stuff(q);
      const e = q.shape.edge(y, z);
      // Bright where it strikes, and leather's blue in the panel of it.
      return lobes(y, z) > -0.7 && eyes(y, z) > 1.2 ? steel(q, abs(x) < 0.7 ? 0.1 : -0.12) : e < 1 ? old(q, 0.06) : e < 1.4 ? old(q, -0.4) : toneAt(LEATHER, lit(q, 0.2, { mottle: 0.05 }));
    },
  };
};

/** A lump of coal out of its pouch; and a tongue of its fire, along z from where it leaves. */
const lump = () => ({ K: 2.6, box: [-1.5, 1.5, -1.4, 1.4, -1.5, 1.5], blend: 0.1, core: IRON[0], shapes: [{ tag: 'iron', hard: true, d: (x, y, z) => hypot(x, y * 1.1, z) - 0.8 - vnoise(x * 1.2, y * 1.2, z * 1.2, 4) * 0.7 }], paint: (q) => (q.d > 0 ? 0 : IRON[q.ny > 0.5 ? 2 : q.nx > 0.3 ? 1 : 0]) });
export const TONGUE = 10;
const tongue = () => ({
  K: 1.2, box: [-2.6, 2.6, -2.6, 2.6, -1, TONGUE + 1], blend: 0.1, core: COALS[0],
  shapes: [{ tag: 'fire', hard: true, d: (x, y, z) => { const t = clamp01(z / TONGUE); return max(hypot(x, y) - 2.2 * sin(PI * min(1, 0.16 + t * 0.86)) ** 0.8, -0.4 - z, z - TONGUE); } }],
  paint: (q) => (q.d > 0 ? 0 : COALS[min(3, floor(q.z / TONGUE * 3.4 + hypot(q.x, q.y) * 0.3))]),
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, door, needle, drum, coil, stack, flap, hips, apron, tails, head, striker, beard, key, lump, tongue };
const TWINS = { cap, tasset };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function winderForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(TWINS)) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], WIND_U, list));
}
