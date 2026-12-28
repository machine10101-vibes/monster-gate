import { hash3 } from '../engine/voxel.js';
import { both, carveForm, clamp01, ell, hoop, horn, joinForms, less, loft, pair, path, slab, toneAt, vnoise, web } from './giantForm.js';
import { cut, lit, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Vorgrath, the Weeping Gargoyle of Castle Hollowmere, carved in pieces. He is what he was made as: a waterspout, off the west tower. The gutter he
 * was cut to carry still comes down between his wings and up his neck, and the rain is in it. The mason did the horns first, and then the wings,
 * pierced like the windows; and the face last, out of a paler stone, and it is not a gargoyle's. One of the wings has gone, and left the irons in
 * him. On that shoulder a robin has built. One unit is VORG_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const VORG_U = 0.036;
/** From his hock down: where his toes begin, and how thick his pads are. */
export const TOES = [0, -7.6, 2.2];
export const PAD = 1.6;
export const VORG_BONES = { hip: 29.2, waist: 1.5, neck: [0, 18.6, 3.6], shoulder: [11.4, 14.8, 0.6], arm: 12.6, grip: 13.6, wrist: 13.6, leg: [5.2, 0, 0], thigh: 10.4, shin: 9.6, sole: PAD - TOES[1] };
/** From his wrist to the points of his claws; and to the pads of his fingers. */
export const CLAW = 10.6;
export const JAW = [0, 4.5, 1.4];
/** Where his mouth is, and his eyes, on his head. */
export const SPOUT = [0, 2.3, 6.2];
export const EYES = [2.2, 6.9, 5];
export const TAIL_AT = [0, 2.6, -4.4];
export const TAIL = [7, 7, 6.6, 6];
/**
 * His wings, each in a plane of its own, x outward and y up: from the shoulder to the wrist; how long its three fingers are, which way each goes
 * when it is open and when it is shut, and how far it is from each to the next (from the last, to the shoulder).
 */
export const WING = { at: [5.4, 14.6, -5.2], wrist: [13, 17, 0], long: [42, 37, 30], open: [0.26, -0.48, -1.22], shut: [-1.62, -1.7, -1.78], gap: [0.74, 0.74, 1] };
/** What is left of the other: where it broke. */
export const BROKE = [9.2, 12.4, 0];
export const NEST = [-10.4, 19.2, -1.6];
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const STONE = [0x1e2128, 0x343842, 0x4c515d, 0x676d7b, 0x868d9b, 0xaab1bd, 0xccd2da];
const LIME = [0x57544e, 0x7d7970, 0xa39e92, 0xc4beb0, 0xddd8ca, 0xf0ece0];
const MOSS = [0x24321c, 0x3a4c2a, 0x546a3a, 0x728c50];
const LEAD = [0x1d222a, 0x333b46, 0x505b69, 0x74818f, 0xa2aeba];
const RUST = [0x2a1a14, 0x482a1e, 0x6a4030, 0x8f5e42, 0xb48460];
const TWIG = [0x2c2016, 0x4a3726, 0x6d533a, 0x927350, 0xb6966c];
const HORN = [0x24262d, 0x3c404a, 0x5a5f6b, 0x7d8390, 0xa6acb6, 0xced2d8];
export const RAIN = [0xf2fbff, 0xa8e2ff, 0x4aa4f4, 0x1c5cb4].map((c) => c | GLOW);

const wrap = (v, n) => ((v % n) + n) % n;
/** How near the joint between two blocks is, laid in courses `high` high and `wide` wide; and which block it is. */
const joint = { d: 0, id: 0 };
function courses(u, v, wide, high) {
  const row = floor(v / high);
  const x = u / wide + (row & 1) * 0.5;
  const a = wrap(v, high);
  const b = wrap(x, 1) * wide;
  joint.d = min(a, high - a, b, wide - b);
  joint.id = hash3(floor(x), row, 3, 91);
  return joint;
}
const crack = (x, y, z) => (vnoise(x * 0.11, y * 0.11, z * 0.11, 1202) > 0.44 ? abs(vnoise(x * 0.15, y * 0.15, z * 0.15, 1201) - 0.5) : 1);
/** Him: dark stone in courses, wet, with the moss on whatever lies uppermost. `u` round him and `v` up him. */
function stone(q, u, v, { wide = 7.4, high = 6.2, more = 0, moss = 1, cracks = 1 } = {}) {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  const j = wide ? courses(u, v, wide, high) : ((joint.d = 9), (joint.id = 0.5), joint);
  if (moss && q.ny > 0.3 && vnoise(x * 0.26, y * 0.26, z * 0.26, 1203) + 0.24 * q.ny > 0.76) return toneAt(MOSS, lit(q, 0.02, { base: 0.4, top: 0.3 }));
  if (j.d < 0.3) return moss && vnoise(x * 0.4, y * 0.4, z * 0.4, 1204) > 0.62 ? MOSS[0] : STONE[0];
  if (cracks && crack(x, y, z) < 0.013) return STONE[0];
  return toneAt(STONE, lit(q, more + (j.id - 0.5) * 0.17, { base: 0.42, top: 0.36, front: 0.08, fold: 0.4, mottle: 0.16, size: 1.2, seed: 12 }));
}
const pale = (q, more = 0) => toneAt(LIME, lit(q, more, { base: 0.6, top: 0.16, front: 0.1, fold: 0.42, mottle: 0.1, size: 1.6 }));
const lead = (q, more = 0) => toneAt(LEAD, lit(q, more, { base: 0.42, top: 0.4, front: 0.12, fold: 0.4 }));
const rust = (q, more = 0) => toneAt(RUST, lit(q, more + (vnoise(q.x, q.y, q.z, 1205) - 0.5) * 0.4, { base: 0.5, top: 0.3 }));
const claw = (q) => { const t = q.shape.along(q.x, q.y, q.z); return q.d > 0 ? 0 : toneAt(HORN, clamp01(0.3 + 0.62 * t ** 1.3 + 0.24 * q.ny)); };
const rain = (q) => (q.d > 0 ? 0 : RAIN[vnoise(q.x * 0.9, q.y * 0.5, q.z * 0.9, 1206) > 0.6 ? 0 : q.ny > 0.2 ? 1 : 2]);
const K = 1.7;
const FINE = 2.1;
/** A leaf of the kind they put on everything, curling over at the tip; `out` is which way from the stalk. */
const crocket = (p, d, l, r) => path('leaf', [p, [p[0] + d[0] * l * 0.6, p[1] + d[1] * l * 0.6 + 0.2 * l, p[2] + d[2] * l * 0.6], [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l], [p[0] + d[0] * l * 0.86, p[1] + d[1] * l - 0.34 * l, p[2] + d[2] * l * 0.86]], r, r * 0.7, H);

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('stone', 'y', [[-3.4, 0, 0, 5, 3.8, 4], [1, 0, 0, 5.6, 4.4, 4.2], [5, 0, 0.2, 7.4, 6.4, 5], [10, 0, 0.6, 9.8, 8.2, 6], [14.6, 0, 0.8, 10, 7.4, 6.2], [18, 0, 1.8, 7, 5.4, 5.2], [20.4, 0, 3.2, 4.6, 4, 4.2]]);
const BRAWN = pair(ell('stone', [8.6, 14.4, 0], [4.6, 5.2, 5.2]));
const BREAST = pair(ell('stone', [4.2, 12.4, 5.6], [4.4, 3.9, 2.9]));
/** Down the back of him, from the nape: what he was cut for. */
const GUTTER = [[0, 21.4, 0.2], [0, 18.4, -3.8], [0, 14, -6.2], [0, 9, -6.2], [0, 4, -5], [0, -2, -4.4]];
const back = (by, r) => path('', GUTTER.map(([x, y, z], i) => [x, y + (i < 2 ? by * 0.6 : 0), z - by]), r, r, H);
const BED = back(1.5, 1.35);
const chest = () => ({
  K, box: [-13.8, 13.8, -4, 23, -10.6, 9.4], blend: 1.5, shell: 0.4, core: STONE[0],
  shapes: [
    ...[TRUNK, BRAWN, BREAST].map((s) => less(s, back(1.4, 1.5))), path('stone', [[0, 15, 1.4], [0, 20.4, 4]], 5.2, 4.2),
    { ...less(back(0.1, 2.7), BED), tag: 'gutter' }, { ...back(1, 1), tag: 'rain' },
    // Three irons over the crack in his breast.
    ...[[-4.6, 15.6, 6.6, 0.5], [-1, 12, 8, 0.4], [3.4, 8.8, 8.1, 0.7]].flatMap(([x, y, z, a]) => { const [c, n] = [cos(a) * 1.9, sin(a) * 1.9]; return [path('iron', [[x - c, y - n, z - 0.4], [x - c, y - n, z + 0.7], [x + c, y + n, z + 0.7], [x + c, y + n, z - 0.4]], 0.62, 0.62, H)]; }),
    ...both((s) => [0, 1, 2, 3].map((i) => crocket([s * (2.6 + (i === 0 ? 0.4 : 0)), 17.4 - i * 4.6, -5 - (i === 1 || i === 2 ? 1.2 : 0)], [s * 0.4, 0.5, -0.8], 3.6, 1))),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'rain') return rain(q);
    if (tag === 'gutter') return q.d > 0 ? 0 : lead(q, 0.02);
    if (tag === 'iron') return q.d > 0 ? 0 : rust(q);
    if (tag === 'leaf') return stone(q, 0, 0, { wide: 0, more: 0.14, moss: 0 });
    if (q.d <= 0 && z > 3 && q.nz > 0.1) {
      // The way it goes: from his left collar to his right ribs.
      if (abs(y - 12.6 + 0.92 * (x + 1.4) - 1.1 * sin(x * 1.3) - 0.6 * sin(x * 3.1)) < 0.34 && abs(x) < 8) return STONE[0];
      // The mason's mark, on the other side: a drop in a ring.
      const [u, v] = [x - 4.2, y - 13.6];
      const r = hypot(u, v);
      if (abs(r - 2.5) < 0.34 || (abs(u) < 0.95 - max(0, v + 0.1) * 0.5 && v > -1.3 && v < 1.7)) return RAIN[2];
    }
    // Under his eyes it never dries.
    return stone(q, atan2(x, z - 0.4) * 9, y, { more: z > 4 && abs(x) < 3.4 ? -0.1 : 0 });
  },
});
/** What shows in the cracks of him when the stone wakes. */
const wakes = () => ({
  K, skin: 99, box: [-13.8, 13.8, -3, 20, -8, 9.4], core: RAIN[1],
  shapes: [{ tag: 'rift', hard: true, d: (x, y, z) => { const s = min(TRUNK.d(x, y, z), BRAWN.d(x, y, z), BREAST.d(x, y, z)); const own = z > 3 && abs(x) < 8 ? abs(y - 12.6 + 0.92 * (x + 1.4) - 1.1 * sin(x * 1.3) - 0.6 * sin(x * 3.1)) - 0.5 : 9; return max(abs(s + 0.1) - 0.55, min(own, crack(x, y, z) * 26 - 0.42)); } }],
  paint: (q) => (q.d > 0 ? 0 : RAIN[vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 1207) > 0.55 ? 0 : 1]),
});

const LOIN = loft('stone', 'y', [[-5, 0, -0.6, 2.8, 2.2, 2.8], [-2, 0, -0.4, 5.4, 4, 4.6], [1.6, 0, -0.2, 6, 4.6, 4.8], [5, 0, 0, 5.2, 4.2, 4.2]]);
/** He grows out of a ring of leaves, as they do. */
const LEAVES = Array.from({ length: 9 }, (_, i) => {
  const a = (i - 4) * 0.58;
  const long = [10.6, 8.4, 9.2, 7.6, 7][abs(i - 4)];
  const [n, c] = [sin(a), cos(a)];
  const at = (r, y) => [n * r * 1.1, y, c * r - 0.4];
  return { a, long, shape: path(`leaf${i}`, [at(5, 2.4), at(6.2, 2.4 - long * 0.4), at(6.8, 2.4 - long * 0.8), at(8, 2.4 - long)], 2, 0.8, H) };
});
const hips = () => ({
  K, box: [-10.6, 10.6, -9.6, 5.6, -9.4, 10], blend: 1.4, shell: 0.4, core: STONE[0],
  shapes: [LOIN, pair(ell('stone', [4, -0.8, -0.6], [3.4, 3.8, 4.2])), path('stone', [[0, 1.6, -2], [0, 2.8, -5.6]], 3, 2.3), hoop('band', [0, 3, -0.1], 5.5, 0.95, 'y', { hard: true, sq: 0.86, h: 1.2 }), ...LEAVES.map((l) => l.shape)],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'band') return q.d > 0 ? 0 : wrap(atan2(x, z) * 5.6, 2) < 0.4 ? STONE[1] : stone(q, 0, 0, { wide: 0, more: 0.2, moss: 0, cracks: 0 });
    if (tag.startsWith('leaf')) {
      if (q.d > 0) return 0;
      const l = LEAVES[+tag.slice(4)];
      const u = atan2(x, z + 0.4) - l.a;
      const across = abs(u - PI * 2 * Math.round(u / (PI * 2))) * 7;
      if (across < 0.24) return STONE[1];
      return wrap(q.shape.along(x, y, z) * l.long + across * 0.9, 2.1) < 0.36 ? STONE[2] : stone(q, 0, 0, { wide: 0, more: 0.12 + 0.12 * q.shape.along(x, y, z), cracks: 0 });
    }
    return stone(q, atan2(x, z) * 6, y);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** A curl of his hair, as they cut them: a snail of stone. */
const CURLS = [];
for (const [ring, n, r, y0, z0, size, from] of [[0, 11, 5.7, 7.6, 1.8, 2, 2.42], [1, 12, 6.9, 7, -1.2, 2.3, 2.62], [2, 11, 6.3, 6.4, -4, 2.4, 2.8]]) {
  for (let i = 0; i < n; i++) {
    const a = from * ((i / (n - 1)) * 2 - 1);
    CURLS.push({ c: [sin(a) * r, y0 + cos(a) * r * 0.98, z0 + 0.3 * (hash3(ring, i, 1, 92) - 0.5)], size, a, turn: i & 1 ? 1 : -1 });
  }
}
for (const [x, y] of [[-3.2, 11], [0, 11.6], [3.2, 11], [-4.6, 7], [0, 7.4], [4.6, 7], [-3.4, 3.2], [0, 3.4], [3.4, 3.2]]) CURLS.push({ c: [x, y, -5.6 + 0.05 * (abs(x) + abs(y - 7)) ** 1.4], size: 2.3, a: 0, turn: x < 0 ? 1 : -1, behind: true });
const head = () => ({
  K: FINE, box: [-17.6, 17.6, -5, 30, -9.6, 9.4], blend: 0.9, shell: 0.3, core: STONE[0],
  shapes: [
    path('nape', [[0, -3.4, -1.6], [0, 1.8, -0.8], [0, 5.4, -0.4]], 4.6, 4.4), 
    { tag: 'skull', hard: false, d: ell('', [0, 7.4, -1.6], [5.6, 6, 5.4]).d },
    ...CURLS.map((c, i) => ell(`curl${i}`, c.c, [c.size, c.size, c.size * 0.8], H)),
    ...both((s) => [
      worked(path('horn', [[s * 4.2, 12.4, -0.8], [s * 9, 16, -2.4], [s * 13, 20.4, -1.6], [s * 14, 25, 1.4], [s * 12.6, 28.4, 4.6]], 2.9, 0.4, H), (x, y) => 0.24 * abs(sin((abs(x) * 0.9 + y) * 1.15))),
      path('ear', [[s * 6, 7.4, -1.6], [s * 10, 8.6, -3], [s * 14, 11, -5]], 1.7, 0.3, { flat: 0.7, hard: true }),
    ]),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'horn') return q.d > 0 ? 0 : (() => { const t = q.shape.along(x, y, z); const r = wrap(t * 17, 1); return r < 0.24 ? HORN[1] : toneAt(HORN, clamp01(0.34 + 0.4 * t + 0.2 * q.ny + 0.1 * q.nz + 0.12 * (r - 0.6))); })();
    if (tag === 'ear') return stone(q, 0, 0, { wide: 0, more: q.nz > 0.3 ? -0.16 : 0.1, moss: 0 });
    if (tag.startsWith('curl')) {
      if (q.d > 0) return 0;
      const { c, size, turn, behind } = CURLS[+tag.slice(4)];
      const [u, v] = [x - c[0], y - c[1]];
      const r = hypot(u, v);
      // Wound in from the edge.
      const w = wrap((r / size) * 2.1 - (turn * atan2(v, u)) / (PI * 2), 1);
      if (abs(z - c[2]) > 0.2 * size || behind) if (w < 0.32 && r > 0.3) return STONE[0];
      return stone(q, 0, 0, { wide: 0, more: 0.2 - 0.1 * (r / size), cracks: 0 });
    }
    return stone(q, atan2(x, z) * 5, y, { wide: 0 });
  },
});
/** The part of him that somebody sat for. Nobody has ever said who. */
const PIPE = 1.05;
const bore = (x, y) => hypot(x, y) - PIPE;
const face = () => ({
  K: 3, box: [-5.4, 5.4, 0.4, 14, 0, 8], blend: 0.8, shell: 0.25, core: LIME[0],
  shapes: [
    ...[ell('pale', [0, 8, -0.4], [4.6, 5.6, 5.4]), ell('pale', [0, 4.6, 2.2], [3.4, 2.7, 3.4]), pair(ell('pale', [2.8, 5.1, 3.3], [1.6, 1.4, 1.5]))].map((s) => less(s, pair(ell('', [EYES[0], EYES[1], 5.5], [1.5, 0.95, 1.4], { rot: [0, 0, -0.26] })), slab('', [0, 2.1, 5], [1.75, 1.1, 3.4], 0.5))),
    // His brows are up in the middle, and have been since he was made.
    pair(path('pale', [[0.8, 9.3, 4.6], [2.6, 8.7, 4.6], [4.2, 7.3, 3.2]], 0.66, 0.42)), pair(path('lid', [[0.9, 7.75, 4.8], [2.2, 7.95, 5.1], [3.6, 6.9, 4.3]], 0.36, 0.3, H)), pair(path('lid', [[1, 6.3, 5], [2.2, 6, 5.1], [3.4, 6.1, 4.5]], 0.3, 0.26, H)),
    path('nose', [[0, 8.4, 4.8], [0, 6.6, 5.8], [0, 5.4, 6.4]], 0.56, 0.86), ell('nose', [0, 5, 5.8], [1.3, 0.6, 0.8]),
    pair(ell('eye', [EYES[0], EYES[1], 4.1], [1.36, 0.95, 0.86], { hard: true, rot: [0, 0, -0.26] })),
    path('lip', [[-2, 3.1, 4.4], [0, 3.6, 5.5], [2, 3.1, 4.4]], 0.4, 0.4, H), { tag: 'pipe', hard: true, d: (x, y, z) => max(abs(bore(x, y - 2.5)) - 0.3, abs(z - 5) - 0.9, 2.4 - y) },
    ...both((s) => [path('rain', [[s * 2.5, 6, 5.2], [s * 2.95, 4.9, 4.9], [s * 3.1, 3.4, 4.2], [s * 2.8, 1.4, 3.4]], 0.44, 0.34, H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const u = abs(x);
    if (tag === 'rain') return RAIN[wrap(y * 0.9 + x, 1.6) < 0.5 ? 0 : wrap(y * 0.9 + x, 1.6) < 1 ? 1 : 2];
    if (tag === 'eye') { const e = hypot(u - EYES[0] + 0.1, y - EYES[1]); return e < 0.34 ? RAIN[0] : e < 0.72 ? RAIN[2] : y < EYES[1] - 0.3 ? RAIN[1] : LIME[5]; }
    if (tag === 'lid') return LIME[y > 6.6 ? 0 : 1];
    if (tag === 'pipe') return lead(q, 0.2);
    if (tag === 'lip') return pale(q, -0.3);
    if (y < 3.3 && u < 1.9 && z > 1 && z < 4.8) return STONE[0];
    // Lines: across his forehead, and from the nose down past the corners of his mouth.
    if (z > 2.5) {
      if (abs(y - 10.5 + 0.18 * u) < 0.16 && u < 2.9) return LIME[1];
      if (abs(y - 11.5 + 0.14 * u) < 0.16 && u < 2) return LIME[2];
      if (abs(u - 1.9 - 0.4 * (4.7 - y)) < 0.18 && y > 2.6 && y < 4.7) return LIME[1];
      if (u < 4.2 && y > 5 && y < 7.8 && u > 0.9) return pale(q, -0.24);
    }
    return pale(q, tag === 'nose' ? 0.06 : 0);
  },
});
const jaw = () => ({
  K: 3, box: [-5, 5, -7, 0.8, -2.4, 6.2], blend: 0.8, shell: 0.2, core: LIME[0],
  shapes: [
    less(path('pale', [[-3.5, -0.8, -0.8], [-2.7, -3, 2], [0, -3.8, 3.4], [2.7, -3, 2], [3.5, -0.8, -0.8]], 1.4, 1.4), slab('', [0, -1.2, 2.4], [1.9, 1.6, 4], 0.4)), ell('pale', [0, -4.1, 3.4], [1.7, 1.2, 1.2]),
    path('lip', [[-1.8, -2.7, 3.3], [0, -3.05, 4.2], [1.8, -2.7, 3.3]], 0.42, 0.42, H), { tag: 'pipe', hard: true, d: (x, y, z) => max(abs(bore(x, y + 2)) - 0.3, abs(z - 3.4) - 0.9, y + 1.9) },
    // And a curl or two of beard.
    ...[-1, 0, 1].map((i) => ell('curl', [i * 1.5, -5 - 0.5 * (i ? 0 : 1), 3.2 - abs(i) * 0.6], [1, 1, 0.9], H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pipe' ? lead(q, 0.2) : q.tag === 'lip' ? pale(q, -0.26) : q.tag === 'curl' ? stone(q, 0, 0, { wide: 0, more: 0.2, moss: 0, cracks: 0 }) : q.y > -2.6 && abs(q.x) < 1.8 ? STONE[0] : pale(q)),
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const limb = (rows, box, { more = [], paint = null, high = 5.4 } = {}) => ({
  K, box, blend: 1.1, shell: 0.4, core: STONE[0], shapes: [loft('stone', 'y', rows), ...more],
  paint: (q) => (q.tag === 'claw' ? claw(q) : paint?.(q) ?? stone(q, atan2(q.x, q.z) * 4.4, -q.y + 40, { wide: 7, high })),
});
const arm = (s) => () => limb([[-13.4, 0, 0, 2.6, 2.7, 2.8], [-9, 0, 0.1, 3.7, 3.9, 3.8], [-3.4, 0, 0, 4.8, 4.8, 4.8], [1, 0, 0, 4, 4, 4.2], [3.8, 0, 0, 1.6, 1.8, 1.9]], [-6.6, 6.6, -15, 6.4, -6.4, 6.2], {
  more: s > 0 ? [crocket([4, 1.4, 0], [0.7, 0.8, 0], 4.4, 1.3), crocket([4.6, -2.4, 0.4], [0.9, 0.5, 0], 3.6, 1.1)] : [],
  paint: (q) => (q.tag === 'leaf' ? stone(q, 0, 0, { wide: 0, more: 0.14, moss: 0 }) : null),
});
const fore = (s) => () => limb([[-13.8, 0, 0, 2.5, 2.5, 2.6], [-10, 0, 0, 3.1, 3.2, 3.3], [-4.4, 0, -0.1, 4.3, 4.2, 4.5], [-0.4, 0, 0, 3.6, 3.4, 3.8], [2, 0, 0, 1.8, 1.8, 1.9]], [-5.6, 5.6, -14.6, 5.4, -10, 5.4], {
  more: [horn('claw', [0, -0.6, -3], [0, 0.7, -0.8], 5.6, 1.5), ...(s > 0 ? [path('iron', [[1.6, -5.4, 3.8], [1.6, -5.4, 4.7], [-1.8, -8, 4.4], [-1.8, -8, 3.2]], 0.55, 0.55, H)] : [])],
  paint: (q) => (q.tag === 'iron' ? (q.d > 0 ? 0 : rust(q)) : null),
});
const FINGERS = [-2.2, 0, 2.2];
const hand = (s) => () => ({
  K: FINE, box: [-4.6, 4.6, -CLAW - 0.6, 2.4, -5, 6.4], blend: 0.7, shell: 0.3, core: STONE[0],
  shapes: [
    ell('stone', [0, -0.4, 0], [2.4, 2.4, 2.4]), ell('stone', [s * 0.2, -3, 0], [2, 2.7, 3.3]),
    ...FINGERS.flatMap((z, i) => {
      const n = i === 1 ? 1 : 0.92;
      return [path('stone', [[s * 0.2, -4, z], [s * 0.7, -6.2 * n, z * 1.24], [-s * 0.5, -7.9 * n, z * 1.34]], 1.35, 1.05), path('claw', [[-s * 0.3, -7.6 * n, z * 1.34], [-s * 0.8, -9.4 * n, z * 1.42], [-s * 2.1, -CLAW * n, z * 1.46]], 0.95, 0.24, H)];
    }),
    path('stone', [[-s * 0.3, -1.6, 2.2], [-s * 0.8, -3.4, 4.2]], 1.2, 1), path('claw', [[-s * 0.8, -3.2, 4.2], [-s * 1.3, -4.6, 5], [-s * 2.5, -5.7, 5.2]], 0.8, 0.22, H),
  ],
  paint: (q) => (q.tag === 'claw' ? claw(q) : stone(q, 0, 0, { wide: 0, more: 0.12, moss: 0 })),
});
const thigh = (s) => () => limb([[-11, 0, 0.3, 2.4, 2.6, 2.4], [-7, 0, 0.5, 3.8, 4.6, 3.6], [-2.6, 0, 0.3, 4.8, 5.6, 4.8], [0.8, 0, 0, 4.4, 5, 4.8], [3.6, 0, 0, 2.2, 2.6, 2.6]], [-6.6, 6.6, -12.6, 5.6, -7, 7.4], { more: [crocket([s * 3.6, -3, 1.6], [s * 0.9, 0.5, 0.3], 3.4, 1.1)], paint: (q) => (q.tag === 'leaf' ? stone(q, 0, 0, { wide: 0, more: 0.14, moss: 0 }) : null) });
const shin = () => () => limb([[-10, 0, -0.2, 1.9, 1.8, 2.1], [-6.6, 0, -0.2, 2.4, 2.4, 2.8], [-2.6, 0, 0, 3.4, 3.4, 3.8], [0.6, 0, 0.3, 2.9, 3.2, 2.8], [2.2, 0, 0.2, 1.7, 1.7, 1.7]], [-4.6, 4.6, -12, 3.6, -7, 5.4], { more: [horn('claw', [0, 0.6, 2.2], [0, 0.7, 1], 3.6, 1.2)] });
const foot = () => () => ({
  K: FINE, box: [-3.4, 3.4, -10, 3, -5.4, 5], blend: 0.8, shell: 0.3, core: STONE[0],
  shapes: [path('stone', [[0, 0, -0.2], [0, -3.4, 0.6], TOES], 2.2, 1.2), path('stone', [[0, 0.9, -1.7], [0, -1, -0.8]], 1.6, 1.4)],
  paint: (q) => stone(q, q.x, -q.y + 40, { wide: 5, high: 4 }),
});
/** Three of them, that have hold of whatever he stands on. */
const toes = () => () => ({
  K: FINE, box: [-5.8, 5.8, -PAD, 3.4, -3.6, 9.6], blend: 0.6, shell: 0.2, core: STONE[0],
  shapes: [
    ell('stone', [0, 0.2, 0.4], [3, 2, 3]),
    ...[-1, 0, 1].flatMap((i) => { const [x, n] = [i * 1.9, i ? 0.9 : 1]; return [path('stone', [[x * 0.8, 0.4, 1.4], [x * 1.4, 0.9, 4 * n], [x * 1.7, -0.3, 5.8 * n]], 1.5, 1.25), path('claw', [[x * 1.7, 0.1, 6.2 * n], [x * 1.86, -0.2, 7.8 * n], [x * 1.95, -1.4, 9.2 * n]], 0.95, 0.24, H)]; }),
  ].map((o) => cut(o, (x, y) => -PAD - y)),
  paint: (q) => (q.tag === 'claw' ? claw(q) : stone(q, q.x + 1.2, q.z + 40, { wide: 0, more: 0.02 })),
});
/** A quarter of his tail; on the end of it, a leaf. */
const tail = (i) => () => {
  const r = [2.4, 2, 1.65, 1.3, 0.9];
  const L = TAIL[i];
  const last = i === 3;
  return {
    K, box: last ? [-5.4, 5.4, -L - 7, 2, -2.6, 3.4] : [-3, 3, -L - 2, 2.6, -3, 4.4], blend: 0.8, shell: 0.3, core: STONE[0],
    shapes: [path('stone', [[0, 0.3, 0], [0, -L, 0]], r[i], r[i + 1]), ...(last ? [path('leaf', [[0, -L + 0.6, 0], [0, -L - 6.4, 0.3]], 1.9, 0.3, { flat: 1.4, hard: true }), ...both((s) => [path('leaf', [[0, -L + 0.4, 0], [s * 3, -L - 1.4, 0.2], [s * 4.6, -L - 0.4, 0.4]], 1.3, 0.3, H), path('leaf', [[0, -L - 1.6, 0], [s * 2.8, -L - 4, 0.3]], 1.2, 0.3, H)])] : [0, 1].map((n) => crocket([0, -1.4 - n * L * 0.5, r[i] - 0.4], [0, 0.3, 1], 2.6 - i * 0.3, 0.8)))],
    paint: (q) => (q.tag === 'leaf' ? stone(q, 0, 0, { wide: 0, more: 0.16, moss: 0, cracks: 0 }) : stone(q, atan2(q.x, q.z) * 2, -q.y + 40, { wide: 5, high: 4.4 })),
  };
};

/* ------------------------------------------------------------ his wings ------------------------------------------------------------ */

/** The good one, from the shoulder to the wrist. */
const wing = () => ({
  K, box: [-3.6, 18, -4, 25, -3.4, 5.4], blend: 1, shell: 0.3, core: STONE[0],
  shapes: [ell('stone', [0.4, 0.2, 0], [3.2, 3.6, 2.9]), path('stone', [[0, 0, 0], [7.4, 7.4, 0.4], WING.wrist], 2.5, 1.9), ell('stone', WING.wrist, [2.5, 2.5, 2.3]), path('claw', [[13.2, 18.4, 0.4], [14.6, 21.4, 1.4], [14.4, 23.8, 3.8]], 1.3, 0.25, H)],
  paint: (q) => (q.tag === 'claw' ? claw(q) : stone(q, atan2(q.z, q.x - q.y) * 3, q.x + q.y + 40, { wide: 0, high: 7, more: 0.06 })),
});
/** One of its three fingers, out along x. */
const quill = (i) => () => {
  const L = WING.long[i];
  return {
    K, box: [-2, L + 3, -3.6, 3.4, -2, 2], blend: 0.6, shell: 0.3, core: STONE[0],
    shapes: [path('stone', [[0, 0, 0], [L * 0.5, 1.2, 0], [L, -1.4, 0]], 1.5, 0.75), path('claw', [[L - 0.4, -1.3, 0], [L + 2.4, -2.8, 0]], 0.75, 0.25, H), ...[0.34, 0.66].map((t) => ell('stone', [L * t, 1.4 - 0.2 * t, 0], [1.6, 1.7, 1.7]))],
    paint: (q) => (q.tag === 'claw' ? claw(q) : stone(q, 0, q.x + 40, { wide: 0, more: 0.12, moss: 0.5, cracks: 0 })),
  };
};
/** What is stretched from it to the next: a sheet of stone no thicker than a slate, and a window cut in it. */
const pane = (i) => () => {
  const [L, M, a] = [WING.long[i], WING.long[i + 1] ?? 21.4, WING.gap[i]];
  const end = [M * cos(a), -M * sin(a), 0];
  const w = web('pane', [0, 0, 0], [L, -1.4, 0], [0, 0, 0], end, 0.62, { dip: 0.24 });
  const at = (r, b) => [r * cos(b), -r * sin(b)];
  const [cx, cy] = at(min(L, M) * 0.6, a * 0.5);
  const R = min(L, M) * (i === 2 ? 0.14 : 0.155);
  /** Four leaves of light, and a ring of stone round them. */
  const eye = (x, y) => min(...[0, 1, 2, 3].map((n) => { const b = n * (PI / 2) - a * 0.5; return hypot(x - cx - cos(b) * R * 0.52, y - cy - sin(b) * R * 0.52) - R * 0.5; }));
  const slit = (x, y) => { const [u, v] = [x * cos(a * 0.5) - y * sin(a * 0.5), x * sin(a * 0.5) + y * cos(a * 0.5)]; const l = min(L, M); return max(abs(v) - 0.05 * u, abs(u - l * 0.31) - l * 0.1); };
  return {
    K, box: [-1, max(L, end[0]) + 1, end[1] - 1.6, 1.6, -1.3, 1.3], blend: 0, core: STONE[1],
    shapes: [
      { ...w, d: (x, y, z) => max(w.d(x, y, z), -eye(x, y), -slit(x, y)) },
      { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x - cx, y - cy) - R * 1.22) - 0.55, abs(z) - 1.05, w.d(x, y, 0) - 0.4) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      if (q.tag === 'ring') return stone(q, 0, 0, { wide: 0, more: 0.18, moss: 0, cracks: 0 });
      const p = w.at(x, y, 0);
      if (p.edge < 1.1) return stone(q, 0, 0, { wide: 0, more: 0.2, moss: 0, cracks: 0 });
      if (vnoise(x * 0.17, y * 0.17, i, 1208) > 0.72 - 0.14 * p.t) return toneAt(MOSS, 0.3 + 0.4 * vnoise(x, y, i, 1209));
      const rib = abs(wrap(p.s * 4, 1) - 0.5) * p.t * 8;
      return rib < 0.3 ? STONE[1] : toneAt(STONE, clamp01(0.4 + 0.14 * p.t + 0.18 * (vnoise(x * 0.24, y * 0.24, i + 4, 1210) - 0.5) + 0.05 * abs(q.nz)));
    },
  };
};
/** What there is of the other: a stump, as rough as a quarry at the end of it, the irons that held the rest, and a rag of its pane. */
const stump = () => {
  const [bx, by] = BROKE;
  const rough = (x, y, z) => (x * 0.6 + y * 0.8) - (bx * 0.6 + by * 0.8) + 1.8 * (vnoise(x * 0.7, y * 0.7, z * 0.7, 1211) - 0.5);
  const flip = (s) => ({ ...s, d: (x, y, z) => s.d(-x, y, z), along: s.along && ((x, y, z) => s.along(-x, y, z)) });
  return {
    K, box: [-17, 3.6, -9, 21, -3.4, 4.4], blend: 1, shell: 0.3, core: LIME[2],
    shapes: [
      ell('stone', [0.4, 0.2, 0], [3.2, 3.6, 2.9]), cut(path('stone', [[0, 0, 0], [7.4, 7.4, 0.4], WING.wrist], 2.6, 2.1), rough),
      cut(web('pane', [0, 0, 0], [bx, by, 0], [1, -5, 0], [9.4, -1.6, 0], 0.6, { dip: 0.1 }), (x, y) => hypot(x - 3, y - 3.4) - 7.6 - 2 * vnoise(x * 0.5, y * 0.5, 2, 1212)),
      path('iron', [[bx - 1.4, by - 1, 0.7], [bx + 1.4, by + 2.8, 0.9], [bx + 4.4, by + 6.4, 0.2]], 0.55, 0.5, H), path('iron', [[bx - 1.4, by - 1.4, -0.8], [bx + 2.6, by + 1.6, -1], [bx + 5.6, by + 1.8, -0.6]], 0.55, 0.5, H),
    ].map(flip),
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'iron') return rust(q);
      // Where it is broken it is pale yet.
      if (q.tag === 'stone' && rough(-q.x, q.y, q.z) > -0.7) return toneAt(LIME, lit(q, -0.1 + 0.2 * (vnoise(q.x, q.y, q.z, 1213) - 0.5)));
      return stone(q, 0, q.y - q.x + 40, { wide: 0, more: q.tag === 'pane' ? 0 : 0.06 });
    },
  };
};

/* ------------------------------------------------------------ who else lives there ------------------------------------------------------------ */

const nest = () => {
  const twigs = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4; const r = 3.1 + 0.4 * hash3(i, 0, 0, 93); const b = a + 0.7; const y = 0.2 + 1.7 * hash3(i, 1, 0, 93); return path('twig', [[sin(a) * r, y, cos(a) * r], [sin(b) * (r + 1.3), y + 0.5 * (hash3(i, 2, 0, 93) - 0.3), cos(b) * (r + 1.3)]], 0.34, 0.26, H); });
  return {
    K: 2.3, box: [-5, 5, -1.6, 3.4, -5, 5], blend: 0.3, core: TWIG[0],
    shapes: [less(ell('nest', [0, 0.4, 0], [4, 2.1, 4]), ell('', [0, 2.3, 0], [2.9, 1.9, 2.9])), ...twigs, ell('egg', [-1, 1, 0.8], [0.75, 0.9, 0.75], H), ell('egg', [0.6, 1, 1.3], [0.75, 0.9, 0.75], H)],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'egg' ? (q.ny > 0 ? 0xbfe6e0 : 0x86bcb8) : toneAt(TWIG, clamp01(0.24 + 0.5 * vnoise(q.x * 1.6 + q.z, q.y * 2.4, q.z * 1.6 - q.x, 1214) + 0.24 * q.ny))),
  };
};
const BROWN = [0x2e2418, 0x4c3c28, 0x6e583c, 0x8f7552];
/** A robin, a size larger than they come. It stands with its feet at the origin. */
const robin = () => ({
  K: 3, box: [-1.9, 1.9, 0, 5, -4.4, 2.9], blend: 0.5, shell: 0.2, core: BROWN[0],
  shapes: [ell('bird', [0, 1.95, 0], [1.45, 1.4, 1.9]), ell('bird', [0, 3.4, 1.1], [1.15, 1.15, 1.2]), path('tail', [[0, 1.9, -1.4], [0, 2.1, -4]], 0.75, 0.55, H), horn('beak', [0, 3.35, 2], [0, -0.1, 1], 0.9, 0.36), ...both((s) => [path('leg', [[s * 0.5, 0.9, 0.2], [s * 0.5, 0.1, 0.3]], 0.24, 0.24, H)])],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'beak' || tag === 'leg') return 0x2c241c;
    if (tag === 'bird' && hypot(abs(x) - 0.85, y - 3.65, z - 1.75) < 0.34) return 0x08080a;
    if (z > 0.5 && y > 1.5 && y < 4.1 && abs(x) < 1.3) return y > 2.6 ? 0xe85a1c : 0xc8421a;
    if (y < 1.7 && z > -0.9) return 0xd8d0c0;
    return toneAt(BROWN, lit(q, 0.1));
  },
});
const flap = (s) => () => ({ K: 3, box: s > 0 ? [-0.3, 3.4, -0.6, 0.6, -2.4, 1.2] : [-3.4, 0.3, -0.6, 0.6, -2.4, 1.2], blend: 0, core: BROWN[0], shapes: [{ tag: 'flap', hard: true, d: (x, y, z) => max(abs(y) - 0.3, hypot((s * x - 0.4) / 2.7, (z + 0.5) / 1.5) * 1.5 - 1.5, -s * x - 0.1) }], paint: (q) => (q.d > 0 ? 0 : s * q.x > 1.9 ? BROWN[0] : BROWN[wrap(q.z, 1) < 0.4 ? 1 : 2]) });
/** Whatever there is a deal of: a drop of the rain, white, to be tinted; and a piece of him. */
const drop = () => ({ K: 1.7, skin: 99, box: [-1.4, 1.4, -1.4, 1.4, -1.4, 1.4], core: RAIN[2], shapes: [ell('rain', [0, 0, 0], [1.2, 1.2, 1.2], H)], paint: (q) => (q.d > 0 ? 0 : 0xffffff | GLOW) });
const chip = () => ({ K: 1.4, box: [-2, 2, -2, 2, -2, 2], blend: 0, core: STONE[1], shapes: [less(slab('chip', [0, 0, 0], [1.7, 1.5, 1.6], 0.3), slab('', [1.8, 1.6, 1.4], [0.9, 0.9, 0.9], 0.2, { rot: [0.4, 0.3, 0.6] }))], paint: (q) => (q.d > 0 ? 0 : toneAt(STONE, clamp01(0.36 + 0.34 * q.ny + 0.3 * (vnoise(q.x, q.y, q.z, 1215) - 0.4)))) });

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, wakes, hips, head, face, jaw, wing, stump, nest, robin, drop, chip };
const SIDES = { arm, fore, hand, thigh, shin, foot, toes, flap };
let form = null;
export function vorgrathForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  TAIL.forEach((_, i) => list.push([`tail${i}`, () => carveForm(tail(i)())]));
  WING.long.forEach((_, i) => list.push([`quill${i}`, () => carveForm(quill(i)())], [`pane${i}`, () => carveForm(pane(i)())]));
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], VORG_U, list));
}
