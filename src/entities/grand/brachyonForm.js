import { barnacle, flotsam, star, weed } from '../belfryPaint.js';
import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, loft, pair, path, slab, sleeves, toneAt, vnoise } from '../giantForm.js';
import { lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BRASS, COPPER, STEEL, fract } from './clockPaint.js';

/**
 * Brachyon, the Tide Engine, carved in pieces. +z is the way it faces, +y up, x > 0 its left; one unit is 0.05 m at its own size, and the game
 * draws it larger (GRAND_BOSSES). The body is carved where it stands; each claw reaching straight ahead from the shoulder, and each leg hanging
 * straight down from the hip with its outer side towards +z (src/entities/crabLegs.js).
 *
 * It is a crab as wide as a barge, plated like a boiler: green old brass in swollen plates with a riveted strap over every seam, a belt round
 * the rim of it with the twelve numbers of the tide, and fish of copper that spout. On its back is the pump house: a round tower with the sea
 * behind its portholes, a gauge on its face, and a basin about its foot. An iron wheel turns over the roof and carries a silver moon round on
 * an arm, and the water in the basin stands highest wherever that is. Its left claw is a pair of lock gates in black oak, that shut to a point
 * as lock gates do; its right a steam hammer, over an anvil. A cylinder stands on either shoulder, and its eyes are a ship's lamps.
 */
const { abs, atan2, cos, floor, hypot, max, min, round, sin, sqrt, PI } = Math;
const TAU = PI * 2;
export const BRACHYON_U = 0.05;

export const BRACHYON = {
  body: [0, 18, 0], house: [0, 26, -4], roof: [0, 42.6, -11.2], wheel: [0, 49, -4], dial: [0, 37.2, 2.4], needle: 1.4,
  piston: [18, 36, 1], stroke: 2.6,
  eye: [6.6, 20.4, 14.6], lamp: [9, 29.8, 17.2], feeler: [3.4, 19.4, 17.4], lip: [5.4, 13.4, 18], palp: [6.6, 9.6, 16.4], mouth: [0, 13.4, 18.6],
  shoulder: [17, 15, 12], arm: 12, fore: 6.6, leaf: [5, 0, 8.6], hammer: [0, 5, 6.4],
  /** Where the hips of its legs are, which way each points from straight ahead, and how far out its nail is; from the front. */
  legs: [
    { hip: [19, 14.4, 7.4], out: 0.86, stand: 20, upper: 16, lower: 19 },
    { hip: [21, 14.6, 0.6], out: 1.38, stand: 20.6, upper: 16, lower: 19 },
    { hip: [19.6, 14.6, -6.4], out: 1.86, stand: 20, upper: 16, lower: 19 },
    { hip: [15.6, 14.4, -12.4], out: 2.4, stand: 19, upper: 16, lower: 19 },
  ],
  /** How high the ankle is off the ground: a nail's length. */
  sole: 5.4,
  /** Where its six fish spout, round from straight ahead: [angle, how far out their mouths are, how high]. */
  spouts: [1.62, 2.28, 2.9],
};
const V = BRACHYON;

/* ------------------------------------------------------------ what it is made of ------------------------------------------------------------ */

const VERD = [0x07201c, 0x0e3630, 0x185248, 0x287262, 0x44957e, 0x78bfa2];
const IRON = [0x0c0f15, 0x181d27, 0x262d3a, 0x3a4354, 0x566176, 0x7e8a9e];
const LEAD = [0x2c0806, 0x54120a, 0x801f10, 0xa8301a, 0xcc4c2c];
const OAK = [0x120c08, 0x21170f, 0x33251a, 0x493727, 0x64503a];
const CREAM = [0x9a8a64, 0xc8b888, 0xeadcae, 0xfff4d0];
const SEA = [0x083a58, 0x0f6c94, 0x23a6c4, 0x74e2ee, 0xe4ffff].map((c) => c | GLOW);
const LAMP = [0x9a4408, 0xe88414, 0xffbc34, 0xfff0b0].map((c) => c | GLOW);
const MOON = [0x7e8aa6, 0xb4bfd6, 0xe4eaf8, 0xffffff].map((c) => c | GLOW);
const NIGHT = 0x0a1216;
const RED = 0xb42414;

const cast = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.48, top: 0.34, front: 0.1, fold: 0.36, mottle: 0.14, size: 4 }));
const brass = (q, more = 0) => cast(BRASS, q, more);
const iron = (q, more = 0) => cast(IRON, q, more);
/** Brass long under the sea: green, with the yellow showing where it is rubbed. */
const verd = (q, more = 0) => {
  const worn = vnoise(q.x * 0.24, q.y * 0.24, q.z * 0.24, 911);
  return worn > 0.77 ? brass(q, -0.1 + more) : cast(VERD, q, more + (worn < 0.26 ? -0.1 : 0));
};
const copper = (q, more = 0) => (vnoise(q.x * 0.3, q.y * 0.14, q.z * 0.3, 912) + q.crease * 0.2 > 0.64 ? cast(VERD, q, 0.14 + more) : cast(COPPER, q, more));
const solid = (paint) => (q) => (q.d > 0 ? 0 : paint(q));
/** How far (u, v) is from the middle of the nearest rivet of a row, one every `gap` along u: 1 at the edge of its head. */
const rivet = (u, v, gap, r = 0.8) => hypot((fract(u / gap) - 0.5) * gap, v) / r;
/** What any part of it may be made of, by the tag of its shape. */
const stuff = (q) => {
  switch (q.tag) {
    case 'brass': return brass(q, 0.04);
    case 'iron': return iron(q);
    case 'steel': return cast(STEEL, q, 0.06);
    case 'copper': return copper(q);
    case 'lead': return vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 914) > 0.66 ? iron(q, 0.12) : cast(LEAD, q, 0.06);
    case 'dark': return NIGHT;
    case 'bolt': return BRASS[q.ny > 0 ? 5 : 4];
    case 'sea': return SEA[2];
    default: return flotsam(q) ?? verd(q);
  }
};
const plain = solid(stuff);

/* ------------------------------------------------------------ the shell ------------------------------------------------------------ */

const RIM = 18.2;
const BELT = 3.2;
const FRONT = [0, 4, 27, 13.6];
const BACK = [0, -7, 21.6, 14.4];
const oval = (x, z, [cx, cz, a, b]) => {
  const [u, v] = [(x - cx) / a, (z - cz) / b];
  const [k0, k1] = [sqrt(u * u + v * v), sqrt((u / a) ** 2 + (v / b) ** 2)];
  return k1 < 1e-6 ? -min(a, b) : (k0 * (k0 - 1)) / k1;
};
/** How far outside the outline of the shell a place is, looked down on: broad across the front, narrower behind. */
function plan(x, z) {
  const [a, b] = [oval(x, z, FRONT), oval(x, z, BACK)];
  const h = max(0, 5 - abs(a - b)) / 5;
  return min(a, b) - h * h * 1.25;
}
/** The rim, a degree at a time from straight behind round by its left: [x, z, how far along the rim]. */
const ROUND = Array.from({ length: 361 }, (_, i) => {
  const a = (i / 360) * TAU - PI;
  let [lo, hi] = [4, 42];
  for (let k = 0; k < 24; k++) {
    const r = (lo + hi) / 2;
    if (plan(sin(a) * r, cos(a) * r - 1.5) > 0) hi = r;
    else lo = r;
  }
  return [sin(a) * lo, cos(a) * lo - 1.5, 0];
});
ROUND.forEach((p, i) => { if (i) p[2] = ROUND[i - 1][2] + hypot(p[0] - ROUND[i - 1][0], p[1] - ROUND[i - 1][1]); });
const GIRTH = ROUND[360][2];
/** A place on the rim at an angle from straight ahead (its left counts up), `out` from it and `y` up, and the way out from there. */
export const onRim = (a, y, out = 0) => {
  const [x, z] = ROUND[round(fract((a + PI) / TAU) * 360)];
  const [nx, nz] = [plan(x + 0.2, z) - plan(x - 0.2, z), plan(x, z + 0.2) - plan(x, z - 0.2)];
  const l = hypot(nx, nz) || 1;
  return { p: [x + (nx / l) * out, y, z + (nz / l) * out], n: [nx / l, 0, nz / l] };
};

const GLYPH = { I: ['#', '#', '#', '#', '#'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'] };
const NUMERALS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].map((s) => [0, 1, 2, 3, 4].map((r) => [...s].map((c) => GLYPH[c][r]).join('.')));
/** Whether the belt is struck through at `u` along it and `v` up it: a number every twelfth of the way, and a mark between. */
function numbered(u, v) {
  const at = fract(u / GIRTH + 0.5) * 12;
  const k = round(at);
  const off = ((at - k) * GIRTH) / 12;
  const N = NUMERALS[k % 12];
  const col = floor(off + N[0].length / 2);
  const row = floor(2.5 - v);
  if (row >= 0 && row < 5 && N[row][col] === '#') return true;
  return abs(abs(off) - GIRTH / 24) < 0.5 && abs(v) < 1.6;
}

/** The seams of its plates, one side of them, looked down on. */
const SEAMS = [[[6.4, 18], [8.6, 11], [15, 6.6], [22, 5.4], [28, 7]], [[13, 6.8], [12.4, -2], [13.4, -11], [16, -20]], [[13, -4], [20, -6.6], [27, -6]]];
const seam = (x, z) => {
  let [near, at] = [1e9, 0];
  let from = 0;
  for (const line of SEAMS) for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
    const [vx, vz] = [bx - ax, bz - az];
    const l = hypot(vx, vz);
    const k = clamp01(((x - ax) * vx + (z - az) * vz) / (l * l));
    const d = hypot(x - ax - vx * k, z - az - vz * k);
    if (d < near) [near, at] = [d, from + k * l];
    from += l;
  }
  return [near, at];
};
/** The two domes of the shell, over a flatter underside, its plates swollen between their seams. */
const dome = ([cx, cz, a, b], up) => {
  const [over, below] = [ell('shell', [cx, RIM + 0.4, cz], [a, up, b]), ell('shell', [cx, RIM + 0.4, cz], [a, 5.6, b])];
  return { tag: 'shell', d: (x, y, z) => (y > RIM + 0.4 ? over.d(x, y, z) - 0.95 * clamp01(seam(x, z)[0] / 4.4) ** 0.6 * clamp01((y - RIM - 2) / 3) : below.d(x, y, z)) };
};

function shellC(q) {
  const [x, z] = [abs(q.x), q.z];
  if (q.y < 15.4) return q.d > 0 ? 0 : fract(z / 4.4) < 0.24 ? iron(q, 0.12) : iron(q, -0.14);
  const [near, at] = seam(x, z);
  if (near < 1.25) {
    // The strap over a seam, and its rivets.
    const bolt = rivet(at, near, 3.4, 0.86);
    if (q.d > (bolt < 1 ? 1.3 : 0.8)) return 0;
    return bolt < 1 ? BRASS[5] : near > 0.95 ? BRASS[1] : brass(q, 0.06);
  }
  if (q.d > 0) return 0;
  if (near < 1.85) return VERD[0];
  // Streaked where the water runs off it, and barnacled towards the back.
  const run = vnoise(x * 0.5, 3, z * 0.5, 915);
  if (q.ny < 0.8 && run > 0.7 && q.y < 24) return CREAM[0];
  return verd(q, 0.02);
}

const fish = (a) => {
  const { p, n } = onRim(a, 22.4, -2.4);
  const at = (out, up, side = 0) => [p[0] + n[0] * out + n[2] * side, p[1] + up, p[2] + n[2] * out - n[0] * side];
  return [
    path('copper', [at(-1, -2), at(1.2, 1), at(4, 2)], 1.8, 1.9, { hard: true }), ell('copper', at(4, 2.3), [2.5, 2.4, 2.5], { hard: true }), path('brass', [at(5.4, 2.4), at(6.6, 2.6)], 1.9, 2, { hard: true }),
    ell('dark', at(7.8, 2.7), 1.45, { hard: true }), horn('brass', at(2.4, 4), [-n[0] * 0.6, 1, -n[2] * 0.6], 3.4, 1.05), ...[1, -1].map((s) => ell('bolt', at(4.6, 3.6, s * 1.9), 0.8, { hard: true })),
  ];
};
/** Where a fish's mouth is: [ahead, up, to its left], in units. */
export const SPOUT = [1, -1].flatMap((s) => V.spouts.map((a) => { const { p } = onRim(s * a, 25.2, 5.6); return [p[2], p[1], p[0]]; }));

const hull = () => carveEven({
  K: 2, pivot: V.body, box: [-36, 36, 5, 37, -28, 26], blend: 5, shell: 1.4, core: VERD[0],
  shapes: [
    dome(FRONT, 10.4), dome(BACK, 11.6),
    { tag: 'belt', hard: true, d: (x, y, z) => { const p = plan(x, z); return max(p - 1.3, -p - 2, abs(y - RIM) - BELT - 0.6); } },
    // The face: a housing between the eyes, and the great pipe the bilge comes out of.
    slab('iron', [0, 14.2, 13.6], [9.4, 4.6, 3.4], 1.6), lathe('brass', [0, V.mouth[1], 14.6], [[0, 3.6], [2.4, 3.6], [2.5, 4.4], [4.2, 4.4]], 'z'), ell('sea', [0, V.mouth[1], 18], [3, 3, 1.3], { hard: true }),
    pair(hoop('brass', [V.eye[0], V.eye[1] + 0.6, V.eye[2]], 2.4, 0.9, 'y')), pair(ell('iron', V.eye, [2.2, 1.6, 2.2], { hard: true })),
    horn('brass', [0, 21, 16.6], [0, 0.5, 1], 5.4, 1.6, [0, 1, 0]), pair(horn('brass', [3.4, 20.6, 16.4], [0.2, 0.3, 1], 3, 1.1)),
    // The teeth of the shell, down either side of its front.
    ...[0.56, 0.8, 1.04, 1.3].map((a, k) => { const { p, n } = onRim(a, 21.8, -0.8); return pair(horn('tooth', p, [n[0], 0.24, n[2]], 6.6 - k * 0.5, 2.1 - k * 0.1, [0, 0.8, 1.2])); }),
    ...V.spouts.flatMap(fish).map(pair),
    // The cylinder on each shoulder, and the pipe from it to the tower.
    pair(lathe('drum', [V.piston[0], V.piston[1], V.piston[2]], [[0, 2.5], [0.4, 3.7], [1.7, 3.7], [1.9, 3], [8.6, 3], [8.9, 3.9], [13, 3.9]], 'y')), pair(ell('dark', [V.piston[0], V.piston[1] + 0.2, V.piston[2]], [1.6, 0.5, 1.6], { hard: true })),
    pair(path('copper', [[16.4, 28, -1.6], [14.4, 31.4, -3], [10.6, 31, -4], [6, 30.6, -4]], 1.25, 1.25, { hard: true })),
    // What its legs and its arms turn in.
    ...V.legs.map(({ hip: [x, y, z] }) => pair(ell('iron', [x - 1.2, y, z], [3.2, 3, 3], { hard: true }))), pair(ell('iron', [V.shoulder[0] - 1.2, V.shoulder[1], V.shoulder[2]], [3.8, 3.4, 3.6], { hard: true })),
    // The sea has had it a long while.
    ...[[1.9, 24, -3.6, 1.9], [2.02, 23, -2.4, 1.4], [2.62, 24.4, -4, 1.8], [2.7, 23, -2.6, 1.2], [1.18, 25.4, -7, 1.3]].map(([a, y, out, r]) => { const { p, n } = onRim(a, y, out); return pair(barnacle(p, [n[0] * 0.6, 0.8, n[2] * 0.6], r)); }),
    ...[[1.86, 5.2], [2.12, 4], [2.5, 5.6], [2.76, 4.4], [1.42, 3.6]].map(([a, len]) => { const { p, n } = onRim(a, 15.4, 0.9); return pair(weed([p, [p[0] + n[0] * 0.8, p[1] - len * 0.5, p[2] + n[2] * 0.8], [p[0] + n[0] * 0.5, max(5.6, p[1] - len), p[2] + n[2] * 0.5]], 1.1)); }),
  ],
  paint(q) {
    if (q.tag === 'belt') return q.d > 0 ? 0 : abs(q.y - RIM) > BELT ? brass(q, 0.06) : VERD[0];
    if (q.tag === 'shell') return shellC(q);
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') { const t = q.shape.along(abs(q.x), q.y, q.z); return t < 0.4 ? verd(q, 0.06) : t < 0.48 ? VERD[0] : brass(q, 0.1 + (t - 0.4) * 0.3); }
    if (q.tag === 'drum') return q.y > V.piston[1] - 2 || q.y < V.piston[1] - 8.6 ? brass(q, 0.06) : fract(q.y / 2.2) < 0.26 ? iron(q, 0.2) : cast(LEAD, q);
    if (q.tag === 'sea') return SEA[hypot(q.x, q.y - V.mouth[1]) < 1.4 ? 4 : 3];
    return stuff(q);
  },
});
/** The belt with its numbers. The hull is the same on both sides, and numbers are not: so this is laid over it. */
const belt = () => carveForm({
  K: 2, pivot: V.body, box: [-31, 31, 13.6, 23, -24, 21], core: VERD[0],
  shapes: [{ tag: 'belt', hard: true, d: (x, y, z) => { const p = plan(x, z); return max(p - 1.8, 0.8 - p, abs(y - RIM) - BELT); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const v = q.y - RIM;
    const a = fract((atan2(q.x, q.z + 1.5) + PI) / TAU) * 360;
    const i = min(359, floor(a));
    const u = ROUND[i][2] + (ROUND[i + 1][2] - ROUND[i][2]) * (a - i);
    return numbered(u, v) ? CREAM[q.ny > 0.5 ? 3 : 2] : VERD[fract(u / 9.2) < 0.5 ? 0 : 1];
  },
});

/* ------------------------------------------------------------ the pump house ------------------------------------------------------------ */

const [, HY, HZ] = V.house;
/** The tower, the basin about its foot, and the two walls of that. */
const TOWER = 6.6;
const BASIN = [8, 11.6];
const about = (a, r, y) => [sin(a) * r, y, HZ + cos(a) * r];
const PORTS = [0.9, 1.75, 2.6];
const house = () => carveEven({
  K: 2, pivot: V.house, box: [-14, 14, 24, 45, HZ - 14, HZ + 14], shell: 0.7, core: IRON[0],
  shapes: [
    { tag: 'basin', hard: true, d(x, y, z) { const r = hypot(x, z - HZ); const lip = y > 32.2 ? 0.7 : 0; return max(r - BASIN[1] - 1.4 - lip, min(BASIN[1] - lip * 0.5 - r, y - 28), y - 33.6, 24.4 - y); } },
    lathe('wall', [0, 42.6, HZ], [[0, TOWER], [18, TOWER]], 'y'), lathe('brass', [0, 43.4, HZ], [[0, 7], [0.5, 7.9], [1.8, 7.9], [2.3, 6.8]], 'y'), lathe('brass', [0, 29.4, HZ], [[0, 7], [2, 7.6]], 'y'),
    ell('sea', [0, 43, HZ], [5.6, 0.7, 5.6], { hard: true }),
    ...[...PORTS, PI].flatMap((a) => { const [p, o] = [about(a, TOWER - 0.6, 37), about(a, TOWER + 0.3, 37)]; return [ell('port', p, 2.3, { hard: true }), { tag: 'ring', hard: true, d(x, y, z) { const [u, w] = [(x - o[0]) * cos(a) - (z - o[2]) * sin(a), (x - o[0]) * sin(a) + (z - o[2]) * cos(a)]; return hypot(hypot(u, y - 37) - 2.5, w) - 0.75; } }]; }).map(pair),
    // The gauge leans back to be read from below; and a ladder goes up behind.
    lathe('gauge', [0, V.dial[1], V.dial[2] - 2.2], [[0, 4.4], [2.6, 4.4]], 'z'), hoop('brass', [0, V.dial[1], V.dial[2] + 0.6], 4.4, 0.85, 'z'),
    pair(path('iron', [[1.5, 30, HZ - 8.6], [1.5, 45, HZ - 8.6]], 0.45, 0.45, { hard: true })), ...[31.6, 33.8, 36, 38.2, 40.4].map((y) => path('iron', [[-1.5, y, HZ - 8.6], [1.5, y, HZ - 8.6]], 0.42, 0.42, { hard: true })),
    pair(barnacle(about(1.2, 13, 28), [0.9, 0.3, 0.3], 1.5)), pair(barnacle(about(2.2, 13, 29.4), [0.8, 0.3, -0.5], 1.3)), pair(barnacle(about(0.62, 13, 27.4), [0.6, 0.2, 0.7], 1.1)),
    pair(weed([about(1.6, 13, 33.4), about(1.6, 14, 30), about(1.6, 13.4, 26)], 1)), pair(weed([about(2.7, 13, 33.4), about(2.7, 14, 31), about(2.7, 13.5, 27.4)], 0.9)),
  ],
  paint(q) {
    if (q.d > 0) {
      // Hoops round the tower like a barrel's.
      return q.tag === 'wall' && fract((q.y - 30) / 6.2) < 0.17 && q.d < 0.6 ? brass(q) : 0;
    }
    const a = atan2(q.x, q.z - HZ);
    if (q.tag === 'port') return SEA[q.y > 38 ? 3 : vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 4) > 0.6 ? 3 : 2];
    if (q.tag === 'ring') return brass(q, 0.14);
    if (q.tag === 'wall') return fract((a / TAU) * 18 + 0.5) < 0.14 ? VERD[0] : verd(q, 0.02);
    if (q.tag === 'gauge') return q.nz < 0.5 ? brass(q) : dialC(q.x, q.y - V.dial[1]);
    if (q.tag === 'basin') {
      const r = hypot(q.x, q.z - HZ);
      if (q.y > 32.2) return brass(q, 0.1);
      if (r < BASIN[1] + 0.4) return VERD[0];
      return fract((a / TAU) * 14) < 0.1 ? brass(q, 0.04) : fract((q.y - 24.4) / 3.9) < 0.14 ? VERD[0] : copper(q);
    }
    return stuff(q);
  },
});
/** How high the tide stands: a scale round a cream face, red where it should not be. */
function dialC(u, v) {
  const r = hypot(u, v);
  const t = atan2(u, v);
  if (r > 4) return IRON[1];
  if (r > 2.7 && t > 1.3 && t < 2.5) return RED;
  if (r > 2.9 && abs(t) < 2.6 && abs(fract((t / 2.5) * 4 + 0.5) - 0.5) < 0.12) return IRON[0];
  return CREAM[r > 2.6 ? 2 : 3];
}
const needle = () => carveForm({
  K: 3, box: [-1, 1, -1.6, 3.8, -0.7, 0.9], core: IRON[0], shapes: [path('hand', [[0, -1.2, 0], [0, 3.4, 0]], 0.5, 0.3, { hard: true }), ell('hub', [0, 0, 0], [0.85, 0.85, 0.7], { hard: true })],
  paint: solid((q) => (q.tag === 'hub' ? BRASS[4] : IRON[1])),
});
/** The water in the basin: it stands high on one side, and there is foam on the top of it. */
const sea = () => carveForm({
  K: 2, box: [-13, 13, 1, 8.4, -13, 13], core: SEA[0],
  shapes: [{ tag: 'sea', hard: true, d(x, y, z) {
    const r = hypot(x, z);
    const a = atan2(x, z);
    return max(BASIN[0] - 1 - r, r - BASIN[1] + 0.1, 1.6 - y, y - 5.2 - 1.5 * cos(a) - 0.3 * sin(a * 9 + r));
  } }],
  paint: solid((q) => {
    const a = atan2(q.x, q.z);
    const n = vnoise(q.x * 0.5, 2, q.z * 0.5, 917) + 0.24 * cos(a);
    return SEA[n > 0.82 ? 4 : n > 0.62 ? 3 : n > 0.34 ? 2 : 1];
  }),
});
/** The lid of it: a dome of copper, seamed, hinged behind. */
const roof = () => carveEven({
  K: 2, pivot: V.roof, box: [-10, 10, 41, 51, HZ - 10, HZ + 10], shell: 0.6, core: COPPER[0],
  shapes: [
    lathe('roof', [0, 48, HZ], [[0, 1.8], [0.8, 3.6], [2, 5.8], [3.4, 7.4], [4.6, 8.6]], 'y'), hoop('brass', [0, 43.8, HZ], 8.2, 0.8, 'y'), lathe('iron', [0, 50.4, HZ], [[0, 1.5], [1.6, 1.7], [3, 2.6]], 'y'),
    pair(path('iron', [[2, 43.4, HZ - 8.4], [2, 42.6, HZ - 7]], 0.9, 0.9, { hard: true })),
  ],
  paint(q) {
    if (q.tag !== 'roof') return plain(q);
    const r = hypot(q.x, q.z - HZ);
    const w = (0.5 - abs(fract((atan2(q.x, q.z - HZ) / TAU) * 10) - 0.5)) * (TAU / 10) * r;
    if (q.d > 0) return w < 0.6 && q.d < 0.6 ? cast(VERD, q, 0.24) : 0;
    return copper(q, 0.02);
  },
});
/** The wheel over it, red lead worn off where hands have been; and out from it an arm, with the moon on the end. */
const MOONS = [0, 4.4, 13.2];
const wheel = () => {
  const at = (a, d) => [sin(a) * d, 0, cos(a) * d];
  return carveForm({
    K: 2, box: [-10, 10, -2.4, 9, -10.4, 17], core: LEAD[0],
    shapes: [
      hoop('lead', [0, 0, 0], 8.2, 1.05, 'y'), ell('brass', [0, 0, 0], [2.2, 1.5, 2.2], { hard: true }),
      ...[0, 1, 2, 3, 4, 5].map((i) => path('lead', [at((i / 6) * TAU, 1), [sin((i / 6) * TAU + 0.3) * 4.6, 0.5, cos((i / 6) * TAU + 0.3) * 4.6], at((i / 6) * TAU, 8)], 0.9, 0.75, { hard: true })),
      path('brass', [[0, 0.6, 1], [0, 2.4, 5], [0, 2.6, 9.4], [0, 3, 11.6]], 0.85, 0.7, { hard: true }), hoop('brass', [MOONS[0], MOONS[1], MOONS[2]], 3.5, 0.45, 'x'),
      ell('moon', MOONS, 2.9, { hard: true }), path('iron', [[0, 0.4, -8], [0, 0.6, -9.4]], 1.5, 1.7, { hard: true }),
    ],
    paint: solid((q) => {
      if (q.tag !== 'moon') return stuff(q);
      const n = vnoise(q.x * 0.55 + 9, q.y * 0.55, q.z * 0.55, 918);
      return MOON[n < 0.36 ? 0 : n < 0.5 ? 1 : q.ny > 0.2 ? 3 : 2];
    }),
  });
};
/** What goes up and down in the cylinder. */
const piston = () => carveEven({
  K: 2, box: [-4, 4, -5, 9.4, -4, 4], core: IRON[0],
  shapes: [lathe('steel', [0, 5, 0], [[0, 1.2], [9, 1.2]], 'y'), lathe('brass', [0, 7.6, 0], [[0, 1.6], [0.5, 2.7], [2, 2.7], [2.6, 1.6]], 'y'), hoop('lead', [0, 8, 0], 1.3, 0.55, 'x')], paint: plain,
});

/* ------------------------------------------------------------ the face ------------------------------------------------------------ */

const [LX, LY, LZ] = V.lamp;
/** A ship's lamp on a jointed stalk: rings of glass about one bright eye. The left one. */
const eye = () => carveForm({
  K: 2.4, pivot: V.eye, box: [3.6, 13.6, 19, 34.4, 11.4, 23], core: BRASS[0],
  shapes: [
    sleeves('stalk', [V.eye, [7.2, 23.4, 14.6], [8.2, 26, 15.2], [LX - 0.3, LY - 1.6, LZ - 0.8]], 1.7, 1.35, 5, 0.5), ell('brass', [7.4, 23.8, 14.7], 1.9, { hard: true }),
    lathe('case', [LX, LY, LZ - 2.6], [[0, 1.8], [0.8, 3], [3.6, 3.3], [4, 3.9], [5, 3.9]], 'z'), ell('lens', [LX, LY, LZ + 2.2], [3.1, 3.1, 1.7], { hard: true }), pair(ell('bolt', [LX + 3.4, LY, LZ], [0.8, 1, 1], { hard: true })),
  ],
  paint: solid((q) => {
    if (q.tag === 'lens') { const r = hypot(q.x - LX, q.y - LY); return LAMP[r < 1 ? 3 : r < 1.5 ? 1 : r < 2.1 ? 2 : r < 2.5 ? 0 : 1]; }
    if (q.tag === 'case') return q.z > LZ + 1 ? brass(q, 0.1) : verd(q, 0.04);
    if (q.tag === 'stalk') return fract(q.shape.along(q.x, q.y, q.z) * 5) > 0.66 ? brass(q, 0.06) : iron(q, 0.1);
    return stuff(q);
  }),
});
/** The lid over it, half a shell of brass. It turns on the bolts at either side. */
const lid = () => carveEven({
  K: 2.4, box: [-5.4, 5.4, -1.4, 5.4, -4.4, 6.4], core: BRASS[0],
  shapes: [{ tag: 'lid', hard: true, d(x, y, z) { const r = hypot(x, y, z * 0.92); return max(r - 4.7, 3.9 - r, -0.5 - y, abs(x) - 4.3); } }, horn('spike', [0, 4.2, 0.6], [0, 1, -0.8], 3, 0.9), pair(ell('ear', [4.3, 0, 0], [0.8, 1.3, 1.3], { hard: true }))],
  paint: solid((q) => (q.tag === 'lid' ? (q.y < 0.5 || abs(q.x) > 3.7 ? brass(q, 0.1) : verd(q, 0.06)) : brass(q, 0.1))),
});
/** A feeler of copper wire, with a float at the end of it. */
const feeler = () => carveForm({
  K: 2.2, pivot: V.feeler, box: [1.4, 17, 17.6, 31, 15.8, 39], core: COPPER[0],
  shapes: [path('wire', [V.feeler, [5.4, 23, 22], [9, 26, 28], [13, 27.4, 34]], 0.85, 0.42, { hard: true }), ell('float', [13.6, 27.6, 35], [1.9, 1.9, 1.9], { hard: true })],
  paint: solid((q) => (q.tag === 'float' ? (abs(q.y - 27.6) < 0.4 ? CREAM[3] : q.y > 27.6 ? cast(LEAD, q, 0.2) : CREAM[2]) : fract(q.shape.along(q.x, q.y, q.z) * 9) < 0.2 ? BRASS[5] : cast(COPPER, q, 0.1))),
});
/** One of the two sluice doors over the bilge pipe, ribbed as a crab's mouth is. */
const lip = () => carveForm({
  K: 2.2, pivot: V.lip, box: [0, 7.6, 5, 20, 16, 23], core: IRON[1],
  shapes: [
    { tag: 'plate', hard: true, d: (x, y, z) => max(abs(z - 19.6 - 0.09 * (5.4 - x) * (x + 0.6)) - 0.95, 0.15 - x, x - 5.6, abs(y - 13.4) - 5 + 0.07 * (5 - x) ** 2 * 0.5) },
    path('brass', [[5.4, 18.4, 18.4], [5.4, 8.4, 18.4]], 1.15, 1.15, { hard: true }), path('brass', [[0.8, 17.4, 20.4], [0.7, 13.4, 21], [0.8, 9.4, 20.4]], 0.75, 0.75, { hard: true }),
    ...[0, 1, 2].map((i) => horn('tooth', [1 + i * 1.4, 9, 20.4 - i * 0.2], [-0.2, -1, 0.3], 3 - i * 0.4, 0.75)),
  ],
  paint: solid((q) => (q.tag === 'plate' ? (fract((q.y - 8.4) / 2.5) < 0.24 ? VERD[0] : verd(q, 0.06)) : q.tag === 'tooth' ? cast(STEEL, q) : stuff(q))),
});
/** One of the two small legs under its mouth, that never stop working. */
const palp = () => carveForm({
  K: 2.2, pivot: V.palp, box: [0.6, 9.4, 3.4, 12, 14.4, 25], core: BRASS[0],
  shapes: [path('palp', [V.palp, [7.4, 8, 20.6], [5, 6, 22.6]], 1.3, 1, { hard: true }), horn('tip', [5, 6, 22.6], [-1, -0.3, 0.3], 3.4, 0.85), ell('bolt', [7.4, 8, 20.6], 1.4, { hard: true })],
  paint: solid((q) => (q.tag === 'tip' ? cast(STEEL, q) : q.tag === 'palp' ? verd(q, 0.04) : stuff(q))),
});

/* ------------------------------------------------------------ the claws ------------------------------------------------------------ */

const arm = () => carveForm({
  K: 2, box: [-6.6, 7.4, -6, 10, -4.6, 16], blend: 1.2, core: VERD[0],
  shapes: [
    path('plate', [[0, 0, 0], [0.4, 0.8, V.arm * 0.5], [0, 0, V.arm]], 3.4, 4), hoop('brass', [0.1, 0.2, 2.4], 3.2, 0.95, 'z'), hoop('brass', [0.2, 0.3, 9.4], 3.8, 1, 'z'), ell('iron', [0, 0, V.arm], 3.7, { hard: true }),
    horn('brass', [1.4, 3.4, 6], [0.5, 1, 0.2], 4.4, 1.4), horn('brass', [3.4, 1, 6.4], [1, 0.3, 0.2], 3.6, 1.2), path('steel', [[-1, -4.2, 0.6], [-1, -4.4, 11]], 1, 1, { hard: true }), path('copper', [[-1, -4.2, 0.6], [-1, -4.3, 6.4]], 1.6, 1.6, { hard: true }),
  ], paint: plain,
});
const fore = () => carveForm({
  K: 2, box: [-7.4, 9, -6.4, 11, -5, 10.6], blend: 1.4, core: VERD[0],
  shapes: [
    ell('plate', [0.6, 0.4, 2.6], [5, 5, 5.2]), hoop('brass', [0.1, 0, 6], 3.9, 1.05, 'z'), ell('iron', [0, 0, V.fore], 3.2, { hard: true }),
    horn('brass', [1, 4.4, 2.4], [0.1, 1, -0.1], 5, 1.6), horn('brass', [4.6, 2, 2.6], [1, 0.4, 0], 4.2, 1.4), barnacle([3, 4.4, 5], [0.4, 0.9, 0.1], 1.2),
  ], paint: plain,
});
/** A hand wheel about `c`, `R` across, its face to `axis`. */
function hand(c, R, r, axis, spokes) {
  const at = (a, d) => (axis === 'y' ? [c[0] + sin(a) * d, c[1], c[2] + cos(a) * d] : [c[0], c[1] + sin(a) * d, c[2] + cos(a) * d]);
  return [hoop('lead', c, R, r, axis), ell('brass', c, r * 1.7, { hard: true }), ...Array.from({ length: spokes }, (_, i) => path('lead', [c, at((i / spokes) * TAU, R)], r * 0.8, r * 0.7, { hard: true }))];
}
/** The gatehouse the two gates hang in. */
const gatehouse = () => carveEven({
  K: 2, box: [-9.4, 9.4, -12, 15, -4, 14], blend: 1.4, core: VERD[0], shell: 0.6,
  shapes: [
    ell('plate', [0, 0, 1.6], [4.4, 5, 4.4]), { ...ell('plate', [0, 0, 5.4], [7.8, 10, 5]), hard: true }, hoop('brass', [0, 0, 3.4], 5.2, 1, 'z'),
    // Posts, a lintel over and a sill under, and the wheel that works them.
    pair(path('brass', [[V.leaf[0] + 0.6, -10.4, V.leaf[2]], [V.leaf[0] + 0.6, 10.4, V.leaf[2]]], 1.9, 1.9, { hard: true })), slab('iron', [0, 10, V.leaf[2] - 0.6], [6.4, 1.3, 2], 0.8), slab('iron', [0, -10, V.leaf[2] - 0.6], [6.4, 1.3, 2], 0.8),
    path('iron', [[0, 10, 6.6], [0, 13, 6.6]], 1, 1, { hard: true }), ...hand([0, 13, 6.6], 4.4, 0.75, 'y', 6),
    pair(horn('brass', [6.4, 5.4, 4], [1, 0.6, -0.2], 4.4, 1.5)), pair(horn('brass', [7, 0, 4], [1, 0, -0.2], 3.8, 1.4)), pair(barnacle([4.4, 8, 3], [0.4, 0.9, -0.2], 1.3)), pair(barnacle([5.8, -6.6, 3.6], [0.8, -0.5, 0], 1.4)),
  ],
  paint(q) {
    if (q.tag !== 'plate') return plain(q);
    if (abs(q.y) < 0.9 && q.z > 1) return q.d > 0.5 ? 0 : brass(q, 0.06);
    return q.d > 0 ? 0 : verd(q, 0.04);
  },
});
/** One of the gates: black oak in an iron frame, a rail along the top of it and the bottom, that end in beaks. It is carved shut, against the other. The left one. */
const LONG = 18.4;
const LEAN = 0.27;
const leaf = () => {
  // Along it from its post (u), and out of its face (w).
  const [c, s] = [cos(LEAN), sin(LEAN)];
  const uw = (x, z) => [z * c - x * s, x * c + z * s];
  const at = (u, y, w = 0) => { const bow = 1.5 * sin((u / LONG) * PI); return [-u * s + (w + bow) * c, y, u * c + (w + bow) * s]; };
  const bowed = (u) => 1.5 * sin(clamp01(u / LONG) * PI);
  const rail = (y, r, end, tag = 'rail') => path(tag, [at(0, y), at(5, y), at(10, y * 0.99), at(15, y * 0.96), at(LONG, y * 0.9), end], r, 0.4, { hard: true, pow: 5 });
  return carveForm({
    K: 2.2, box: [-8.6, 5.6, -13, 13, -2.4, 25], core: OAK[0],
    shapes: [
      { tag: 'plank', hard: true, d(x, y, z) { const [u, w] = uw(x, z); return max(abs(w - bowed(u)) - 0.85, -u, u - LONG + 0.6, abs(y) - 8.6 + u * 0.05); } },
      path('heel', [[0, -9.8, 0], [0, 9.8, 0]], 1.5, 1.5, { hard: true }), path('iron', [at(LONG, 8), at(LONG + 0.4, 0), at(LONG, -8)], 1.15, 1.15, { hard: true }),
      rail(8.6, 1.5, at(LONG + 5, 5.6, -2.2)), rail(-8.6, 1.5, at(LONG + 5, -5.6, -2.2)), rail(0, 1.25, at(LONG + 1, 0)),
      path('iron', [at(2, 7.6, 1.1), at(15, -6.4, 1.1)], 0.8, 0.8, { hard: true }), path('iron', [at(9, 8, 0.9), at(9, -8, 0.9)], 0.75, 0.75, { hard: true }),
      barnacle(at(6, -4.4, 1), [1, 0, 0.2], 1.4), barnacle(at(7.6, -6, 1), [1, 0, 0.2], 1.1), barnacle(at(12.6, -4, 1), [1, 0, 0.2], 1.2), ...star(at(5.4, 3, 1.1), [0.25, 0, 0.97], [0, 1, 0], 2.8, 0.5),
      weed([at(4, -8.4, 0.6), at(4.2, -10, 1.2), at(4.6, -12.6, 0.8)], 1), weed([at(11.6, -8.4, 0.6), at(11.6, -10, 1.2), at(12, -12, 0.8)], 0.9),
    ],
    paint: solid((q) => {
      const [u, w] = uw(q.x, q.z);
      if (q.tag === 'plank') return fract(u / 2.9) < 0.18 ? OAK[0] : rivet(q.y + 8.6, fract(u / 2.9) * 2.9 - 1.7, 8.6, 0.6) < 1 && w > bowed(u) ? BRASS[4] : q.y < -4 && vnoise(u * 0.5, q.y * 0.4, 1, 919) > 0.5 ? cast(VERD, q, -0.06) : cast(OAK, q, 0.06);
      if (q.tag === 'heel') return abs(q.y) > 7.4 || abs(q.y) < 1.4 ? brass(q, 0.1) : iron(q, 0.1);
      if (q.tag === 'rail') return u > LONG - 1 ? cast(STEEL, q, 0.1) : u > LONG - 5.4 && q.y > 5 ? CREAM[q.ny > 0 ? 3 : 1] : fract(u / 4.4) < 0.24 ? brass(q, 0.1) : cast(OAK, q, 0.16);
      return stuff(q);
    }),
  });
};
/** The other hand: an anvil held out on an iron jaw. */
const anvil = () => carveEven({
  K: 2, box: [-10, 10, -13, 11, -4, 30], blend: 1.6, core: VERD[0], shell: 0.6,
  shapes: [
    ell('plate', [0, 0, 1.6], [4.4, 4.8, 4]), { ...ell('plate', [0, 0.4, 7], [7.6, 7.8, 7]), hard: true }, hoop('brass', [0, 0.2, 3.4], 6, 1, 'z'),
    path('jaw', [[0, -4, 8], [0, -8, 12], [0, -9.4, 17]], 4.4, 3.8), slab('face', [0, -7.9, 19], [6.6, 1.5, 5.6], 0.8), slab('foot', [0, -10.6, 18.6], [5, 1.6, 4.4], 1.2),
    { tag: 'beak', hard: true, d(x, y, z) { const t = clamp01((z - 23) / 6); return max(hypot(x, (y + 8 + t * 0.4) * 1.2) - 4 * sqrt(max(0.004, 1 - t)), 22 - z, z - 29); } },
    pair(horn('brass', [6, 4.4, 6], [1, 0.7, -0.1], 5, 1.7)), pair(horn('brass', [7, 0, 6.6], [1, 0.1, -0.1], 4.2, 1.5)), pair(barnacle([4, 6.6, 3.4], [0.5, 0.9, -0.2], 1.4)), pair(path('steel', [[2.8, -1, 13], [2.4, -7, 16]], 1, 1, { hard: true })),
  ],
  paint(q) {
    if (q.tag === 'plate') return abs(q.x) < 0.9 && q.y > 0 ? (q.d > 0.5 ? 0 : brass(q, 0.06)) : q.d > 0 ? 0 : verd(q, 0.04);
    if (q.d > 0) return 0;
    if (q.tag === 'face') return q.ny > 0.6 ? cast(STEEL, q, 0.16) : iron(q, 0.16);
    if (q.tag === 'beak') return cast(STEEL, q, q.ny * 0.14 - 0.08);
    if (q.tag === 'jaw' || q.tag === 'foot') return iron(q, 0.02);
    return stuff(q);
  },
});
/** The hammer over it, on a beam of its own: a block of iron in brass hoops, as big as a hunter. `y` is counted from its hinge. */
const FACE = -11.2;
const hammer = () => carveEven({
  K: 2, box: [-9.4, 9.4, -12, 13, -3.4, 22], blend: 1, core: IRON[0],
  shapes: [
    path('plate', [[0, 0, 0], [0, 3.4, 4], [0, 3.2, 9]], 3.6, 4), pair(ell('brass', [3.6, 0, 0], [1.4, 2.4, 2.4], { hard: true })), hoop('brass', [0, 3.2, 5.4], 4, 0.9, 'z'),
    lathe('block', [0, 9, 12.6], [[0, 5.2], [1, 7.2], [3, 7.2], [3.3, 6.2], [12.6, 6.2], [12.9, 7.4], [15, 7.4]], 'y'), lathe('face', [0, FACE + 5.4, 12.6], [[0, 6.6], [0.4, 7.8], [4.4, 8], [5.2, 7]], 'y'),
    lathe('brass', [0, 11, 12.6], [[0, 1.6], [0.6, 2.8], [2.4, 2.8]], 'y'), hoop('iron', [0, 11.4, 12.6], 1.5, 0.6, 'x'), horn('brass', [0, 5.4, 4.6], [0, 1, -0.6], 4.6, 1.6),
  ],
  paint: solid((q) => {
    if (q.tag === 'face') return q.ny < -0.6 || q.crease > 0.9 ? cast(STEEL, q, 0.34) : q.y > FACE + 4.4 ? BRASS[3] : cast(STEEL, q, -0.1);
    if (q.tag !== 'block') return stuff(q);
    if (q.y > 5.8 || q.y < -3.8) return rivet(atan2(q.x, q.z - 12.6) * 7.2, q.y - (q.y > 0 ? 6.9 : -4.9), 3.2, 0.7) < 1 ? BRASS[5] : brass(q, 0.04);
    return fract((atan2(q.x, q.z - 12.6) / TAU) * 12) < 0.3 ? VERD[0] : verd(q, 0.08);
  }),
});

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const { upper: UPPER, lower: LOWER } = V.legs[0];
/** From the hip to the knee, plated like a cuisse, with the ram that works the knee along the back of it. */
const thigh = () => carveEven({
  K: 2, box: [-4.4, 4.4, -UPPER - 3.6, 3.4, -5.4, 8.4], blend: 0.8, core: VERD[0],
  shapes: [
    loft('leg', 'y', [[-UPPER, 0, 0, 2, 2.4, 2.2], [-UPPER * 0.8, 0, 0.2, 2.7, 3.5, 2.7], [-UPPER * 0.42, 0, 0.4, 2.8, 3.8, 2.9], [-1.4, 0, 0, 2.2, 2.6, 2.4], [1.4, 0, 0, 1.6, 1.8, 1.8]], { hard: true }),
    hoop('brass', [0, -3, 0.2], 2.6, 0.95, 'y'), hoop('brass', [0, -UPPER + 3, 0.2], 2.9, 0.95, 'y'), ell('iron', [0, -UPPER, 0], [2.7, 2.6, 2.6], { hard: true }), pair(ell('brass', [2.4, -UPPER, 0], [0.9, 1.7, 1.7], { hard: true })),
    horn('brass', [0, -UPPER + 1, 2.2], [0, -0.3, 1], 4.6, 1.5), horn('brass', [0, -UPPER * 0.5, 3.6], [0, -0.7, 1], 3, 1.15),
    path('copper', [[0, -2, -3], [0, -8.4, -3.3]], 1.4, 1.4, { hard: true }), path('steel', [[0, -8, -3.3], [0, -UPPER + 0.6, -2.6]], 0.8, 0.8, { hard: true }),
  ],
  paint: solid((q) => (q.tag === 'leg' ? (q.nz < -0.4 ? iron(q, 0.04) : abs(q.x) < 0.6 && q.nz > 0.5 ? brass(q, 0.04) : verd(q, 0.04)) : stuff(q))),
});
const shin = () => carveEven({
  K: 2, box: [-3.8, 3.8, -LOWER - 2.4, 3, -4.4, 6.4], blend: 0.8, core: VERD[0],
  shapes: [
    loft('leg', 'y', [[-LOWER, 0, 0, 1.3, 1.5, 1.4], [-LOWER * 0.72, 0, 0.4, 1.8, 2.2, 1.7], [-LOWER * 0.3, 0, 0.7, 2.3, 2.9, 2], [-0.6, 0, 0, 1.8, 2, 1.8], [1, 0, 0, 1.4, 1.5, 1.5]], { hard: true }),
    hoop('brass', [0, -LOWER * 0.62, 0.4], 2, 0.85, 'y'), hoop('brass', [0, -LOWER + 0.4, 0], 1.5, 0.8, 'y'), horn('brass', [0, -LOWER * 0.36, 3], [0, -0.8, 1], 3, 1.05), barnacle([0.4, -LOWER * 0.8, 1.8], [0.2, 0, 1], 1),
  ],
  paint: solid((q) => (q.tag === 'leg' ? (q.y < -LOWER * 0.62 ? iron(q, 0.08) : q.nz < -0.4 ? iron(q, 0.04) : verd(q, 0.06)) : stuff(q))),
});
/** The point it stands on, bent out a little and in again. */
const nail = () => carveEven({
  K: 2.4, box: [-2, 2, -V.sole, 2, -2.2, 4], core: STEEL[0], shapes: [path('nail', [[0, 0.4, 0], [0, -2.6, 1.3], [0, -V.sole + 0.4, 0.9]], 1.6, 0.42, { hard: true })],
  paint: solid((q) => toneAt(STEEL, clamp01(0.12 + q.shape.along(abs(q.x), q.y, q.z) * 0.5 + q.nz * 0.16 + q.ny * 0.1))),
});

let made = null;
export const brachyonForm = () => (made ||= joinForms([], BRACHYON_U, [
  ['hull', hull], ['belt', belt], ['house', house], ['needle', needle], ['sea', sea], ['roof', roof], ['wheel', wheel], ['piston', piston],
  ['eyeL', eye, { twin: 'eyeR' }], ['lid', lid], ['feelerL', feeler, { twin: 'feelerR' }], ['lipL', lip, { twin: 'lipR' }], ['palpL', palp, { twin: 'palpR' }],
  ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', gatehouse], ['leafL', leaf, { twin: 'leafR' }], ['handR', anvil], ['hammer', hammer],
  ['thigh', thigh], ['shin', shin], ['nail', nail],
]));
