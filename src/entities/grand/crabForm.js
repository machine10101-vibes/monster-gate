import * as THREE from 'three';
import { toonMaterial } from '../../engine/materials.js';
import { hash3 } from '../../engine/voxel.js';
import { instantiate } from '../beastKit.js';
import { GLOW } from '../piratePaint.js';
import { carveForm, ell, formKind, hoop, horn, lathe, path, shine, slab, toneAt, vnoise } from '../giantForm.js';
import { legRows, legsOf, shareLegs } from './manyLegs.js';

/**
 * Brachyon, the Tide Engine: a crab as big as a cottage, its shell green brass strapped and riveted like a boiler, with a
 * band of numbers round the rim to say how high the tide stands. A pump house rides on its back, a cylinder at either
 * side of it and an iron wheel on its roof. Its left claw is the lock gate that fed it, two barred leaves that shut
 * edge to edge; its right is the head of one of its own pumps, over an anvil. x above 0 is its left.
 */
const S = 0.05;
const K = 2;
const TAU = Math.PI * 2;
const { sin, cos, atan2, abs, max, min, hypot } = Math;
const frac = (v) => v - Math.floor(v);

const VERD = [0x1c3837, 0x2a514c, 0x3e6e65, 0x568a7d, 0x79ac9c, 0xa8d2c0];
const BRASS = [0x4a2e10, 0x74491a, 0x9c6a26, 0xc48e38, 0xe0b25c, 0xf8dc98];
const IRON = [0x141820, 0x222833, 0x323a47, 0x485261, 0x647082, 0x8e9bac];
const COPPER = [0x43201a, 0x6c3422, 0x97522e, 0xbc7042, 0xda9462, 0xf4c08e];
const LEAD = [0x3e1512, 0x64201a, 0x8c3024, 0xb04432, 0xcc6450, 0xe08a74];
const BARN = [0x6e6450, 0x978b70, 0xc2b698, 0xe4dcc2, 0xf8f3e2];
const WEED = [0x142c1c, 0x214630, 0x346640, 0x548850];
const SEA = [0x1c5a78, 0x3a94b8, 0x8fe0f0, 0xe8fbff];
const LAMP = [0xd8842a, 0xffc05a, 0xfff0c0];

const lit = (q, lift = 0, o) => shine(q, { base: 0.48 + lift, top: 0.3, front: 0.07, fold: 0.3, mottle: 0.14, size: 6, seed: 3, ...o });
const verd = (q, lift = 0) => toneAt(VERD, lit(q, lift));
const brass = (q, lift = 0) => toneAt(BRASS, lit(q, lift, { base: 0.5 + lift, top: 0.34, mottle: 0.08 }));
const iron = (q, lift = 0) => toneAt(IRON, lit(q, lift, { base: 0.42 + lift, top: 0.32, mottle: 0.1 }));

/** What every part of it may be made of, by the shape's tag. */
function metal(q) {
  switch (q.tag) {
    case 'brass': return brass(q);
    case 'iron': return iron(q);
    case 'copper': return toneAt(COPPER, lit(q));
    case 'lead': return toneAt(LEAD, lit(q, 0.04));
    case 'barn': return toneAt(BARN, 0.36 + q.ny * 0.22 + (vnoise(q.x * 0.8, q.y * 0.3, q.z * 0.8, 5) - 0.4) * 0.4);
    case 'pit': return 0x2a2620;
    case 'weed': return toneAt(WEED, 0.4 + q.ny * 0.2 + (vnoise(q.x * 0.6, q.y * 0.25, q.z * 0.6, 6) - 0.5) * 0.7);
    case 'dark': return 0x0c1016;
    default: return verd(q);
  }
}

/** A barnacle standing at `p` along `n`. */
const barnacle = (p, n, r) => {
  const l = hypot(...n) || 1;
  const at = (t) => p.map((v, i) => v + (n[i] / l) * t);
  return [path('barn', [at(-r * 0.4), at(r * 1.5)], r, r * 0.62, { hard: true }), ell('pit', at(r * 1.85), r * 0.44, { hard: true })];
};
/** Weed hung from `p`, `len` long. */
const weed = (p, len, [lx, lz], r = 0.9) => path('weed', [p, [p[0] + lx * 0.4, p[1] - len * 0.4, p[2] + lz * 0.4], [p[0] + lx, p[1] - len, p[2] + lz]], r, 0.35, { hard: true });
/** A dome over a flatter underside. */
const dome = (tag, c, [rx, up, rz], down) => {
  const [a, b] = [ell(tag, c, [rx, up, rz]), ell(tag, c, [rx, down, rz])];
  return { tag, hard: false, d: (x, y, z) => (y > c[1] ? a : b).d(x, y, z) };
};

/* ------------------------------------------------------------ the shell ------------------------------------------------------------ */

const RIM_Y = 18.2;
const FRONT = [0, 3.4, 26, 12.8];
const BACK = [0, -6.6, 20.6, 12.6];
/** How far outside the outline of the shell a place is, looked down on: broad across the front, narrower behind. */
function plan(x, z) {
  const off = ([cx, cz, a, b]) => {
    const u = (x - cx) / a;
    const v = (z - cz) / b;
    const k0 = Math.sqrt(u * u + v * v);
    const k1 = Math.sqrt((u / a) ** 2 + (v / b) ** 2);
    return k1 < 1e-6 ? -min(a, b) : (k0 * (k0 - 1)) / k1;
  };
  const [a, b] = [off(FRONT), off(BACK)];
  const h = max(0, 5 - abs(a - b)) / 5;
  return min(a, b) - h * h * 1.25;
}
/** The rim, a degree at a time from straight behind round by its left: [x, z, how far along the rim]. */
const RIM = Array.from({ length: 361 }, (_, i) => {
  const a = (i / 360) * TAU - Math.PI;
  let [lo, hi] = [4, 40];
  for (let k = 0; k < 24; k++) {
    const r = (lo + hi) / 2;
    if (plan(sin(a) * r, cos(a) * r - 1.5) > 0) hi = r;
    else lo = r;
  }
  return [sin(a) * lo, cos(a) * lo - 1.5, 0];
});
RIM.forEach((p, i) => { if (i) p[2] = RIM[i - 1][2] + hypot(p[0] - RIM[i - 1][0], p[1] - RIM[i - 1][1]); });
const ROUND = RIM[360][2];
/** A place on the rim at an angle from straight ahead (its left counts up), `out` from it and `y` up, and the way out from there. */
const onRim = (a, y, out = 0) => {
  const [x, z] = RIM[Math.round((((a + Math.PI) / TAU) % 1) * 360)];
  const [nx, nz] = [plan(x + 0.2, z) - plan(x - 0.2, z), plan(x, z + 0.2) - plan(x, z - 0.2)];
  const l = hypot(nx, nz) || 1;
  return { p: [x + (nx / l) * out, y, z + (nz / l) * out], n: [nx / l, 0, nz / l] };
};

const GLYPH = { I: ['#', '#', '#', '#', '#'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'] };
const NUMERALS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].map((s) => [0, 1, 2, 3, 4].map((r) => [...s].map((c) => GLYPH[c][r]).join('.')));
/** Whether the band is struck through at `u` along it and `v` up it: a number every twelfth, a mark between. */
function numbered(u, v) {
  const at = frac(u / ROUND + 0.5) * 12;
  const k = Math.round(at);
  const off = ((at - k) * ROUND) / 12;
  const N = NUMERALS[k % 12];
  const col = Math.floor(off / 0.72 + N[0].length / 2);
  const row = Math.floor((1.8 - v) / 0.72);
  if (row >= 0 && row < 5 && N[row][col] === '#') return true;
  return abs(abs(off) - ROUND / 24) < 0.34 && v < 0.6 && v > -1.4;
}

const [HX, HZ] = [0, -2];
function shellPaint(q) {
  if (q.tag === 'rim') {
    if (q.d > 0) return 0;
    const v = q.y - RIM_Y;
    if (abs(v) > 2.05 || q.nx * q.nx + q.nz * q.nz < 0.5) return brass(q, 0.06);
    const a = ((atan2(q.x, q.z + 1.5) + Math.PI) / TAU) * 360;
    const i = Math.min(359, Math.floor(a));
    const u = RIM[i][2] + (RIM[i + 1][2] - RIM[i][2]) * (a - i);
    return numbered(u, v) ? BRASS[5] : abs(v) > 1.85 ? IRON[0] : VERD[frac(u / 9.4) < 0.5 ? 0 : 1];
  }
  if (q.tag !== 'shell') return q.d > 0 ? 0 : metal(q);
  // The shell: twelve straps from the pump house to the rim, plates lapped between them.
  const [dx, dz] = [q.x - HX, (q.z - HZ) * 1.34];
  const r = hypot(dx, dz);
  const w = frac((atan2(dx, dz) / TAU) * 12) - 0.5;
  const seam = (0.5 - abs(w)) * (TAU / 12) * r;
  if (q.y < 17) {
    // Under it: iron ribs across a dark belly.
    if (q.d > 0) return 0;
    return frac(q.z / 4.2) < 0.22 ? iron(q, 0.12) : iron(q, -0.12);
  }
  const strap = seam < 1.05 && r > 9;
  if (q.d > 0) {
    if (!strap || q.d > 1.25) return 0;
    const bolt = hypot(frac(r / 3.8 + 0.3) * 3.8 - 1.9, seam - 0.1) < 0.72;
    return q.d < 0.7 ? brass(q, bolt ? 0.2 : 0) : bolt ? BRASS[5] : 0;
  }
  if (strap) return BRASS[1];
  if (seam < 1.75) return VERD[0];
  const lap = frac(r / 6.6 + 0.1);
  if (lap < 0.1) return VERD[0];
  const worn = vnoise(q.x * 0.22, q.y * 0.22, q.z * 0.22, 8);
  if (lap > 0.88) return worn > 0.45 ? BRASS[4] : VERD[5];
  if (worn > 0.74) return brass(q, -0.06);
  return verd(q, 0.02);
}

const SPOUTS = [1.72, 2.42, -1.72, -2.42, 2.98, -2.98];
function body() {
  const shapes = [
    dome('shell', [0, 18.4, FRONT[1]], [FRONT[2], 10.6, FRONT[3]], 5.4), dome('shell', [0, 18.4, BACK[1]], [BACK[2], 12.4, BACK[3]], 5.4),
    { tag: 'rim', hard: true, d: (x, y, z) => { const p = plan(x, z); return max(p - 1.2, -p - 1.8, abs(y - RIM_Y) - 3); } },
    // The face: a housing between the eyes, and the great pipe the bilge comes out of.
    slab('iron', [0, 15.2, 13], [8.6, 3.6, 3], 1.3), lathe('brass', [0, 14.8, 14], [[0, 3], [1.8, 3], [2, 3.8], [3.4, 3.8]], 'z'),
    ell('dark', [0, 14.8, 17.3], [2.5, 2.5, 1], { hard: true }),
  ];
  // The teeth of the shell, down either side of its front.
  for (const s of [1, -1]) for (const [k, a] of [0.44, 0.7, 0.96, 1.22].entries()) {
    const { p, n } = onRim(s * a, 20.4, -0.6);
    shapes.push(horn('brass', p, [n[0], 0.16, n[2]], 4.6 - k * 0.3, 1.5, [0, 0.8, 0.9]));
  }
  // Spouts along the rim behind them.
  for (const a of SPOUTS) {
    const { p, n } = onRim(a, 19, -1.4);
    const at = (o, y) => [p[0] + n[0] * o, y, p[2] + n[2] * o];
    shapes.push(path('copper', [at(0, 18.4), at(2.2, 20.6), at(3.4, 24.4)], 1.35, 1.35, { hard: true }), path('brass', [at(3.3, 24), at(3.65, 25.6)], 1.75, 2.1, { hard: true }), ell('dark', at(3.85, 26.8), 1.35, { hard: true }));
  }
  // The old sea has had it a long while: barnacles in clusters, weed off the back of the rim.
  let n = 0;
  for (const a of [-2.62, -1.96, -1.36, 1.62, 2.24, 2.9, 0.2]) {
    const c = onRim(a, 20.8, -2.2);
    for (let k = 0; k < 3; k++) {
      const [h, j] = [hash3(n, 1, 0, 9), hash3(n, 2, 0, 9)];
      n++;
      shapes.push(...barnacle([c.p[0] + (h - 0.5) * 5, c.p[1] + k * 0.6 - 0.4, c.p[2] + (j - 0.5) * 5], [c.n[0] * 0.8, 1, c.n[2] * 0.8], 1.6 - k * 0.36));
    }
  }
  for (const [a, len] of [[-2.9, 9], [-2.4, 6.5], [-2.1, 8], [2, 7], [2.5, 9.5], [2.74, 6], [3.1, 7.5], [1.5, 6], [-1.6, 7.5]]) {
    const { p, n: o } = onRim(a, 16.8, 0.9);
    shapes.push(weed(p, len, [o[0] * 1.2, o[2] * 1.2]));
  }
  return carveForm({ K, pivot: [0, 18, 0], box: [-33, 33, 5, 33, -25, 24], shapes, blend: 5, shell: 1.3, core: VERD[0], paint: shellPaint });
}

/* ------------------------------------------------------------ the pump house ------------------------------------------------------------ */

function house() {
  const at = (a, r, y) => [HX + sin(a) * r, y, HZ + cos(a) * r];
  const shapes = [
    lathe('iron', [HX, 30.4, HZ], [[0, 9.4], [0.8, 10.6], [3.4, 10.8], [4.6, 10]], 'y'),
    lathe('wall', [HX, 38.6, HZ], [[0, 7.7], [8.6, 8.3]], 'y'),
    lathe('brass', [HX, 40.4, HZ], [[0, 8.4], [0.6, 9.6], [1.7, 9.6], [2.3, 8.4]], 'y'),
    lathe('roof', [HX, 45.6, HZ], [[0, 1.8], [1.2, 2.7], [2.8, 4.9], [4.4, 7.6], [5.4, 8.7]], 'y'),
    lathe('iron', [HX, 47.4, HZ], [[0, 1.5], [1.2, 2.3], [2.4, 2.3]], 'y'),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (TAU / 8);
    shapes.push(path('brass', [at(a, 8.3, 30), at(a, 8, 38.6)], 0.95, 0.95, { hard: true }), ell('bolt', at(a, 10.4, 28.8), 0.85, { hard: true }));
  }
  // A window either side and one behind, with the sea in them; the tide gauge in front.
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) shapes.push(ell('sea', at(a, 7.7, 34.4), a === Math.PI ? [2.5, 2.5, 0.9] : [0.9, 2.5, 2.5], { hard: true }), hoop('brass', at(a, 8.2, 34.4), 2.7, 0.62, a === Math.PI ? 'z' : 'x'));
  shapes.push(lathe('gauge', at(0, 7.4, 34.6), [[0, 3.4], [1.5, 3.4]], 'z'), hoop('brass', at(0, 9, 34.6), 3.4, 0.62, 'z'));
  // The cylinders, and the pipes that join them to the house.
  for (const s of [1, -1]) {
    const [x, z] = [s * 13.4, HZ - 1.6];
    shapes.push(
      lathe('cyl', [x, 36, z], [[0, 2.5], [0.5, 3.3], [1.6, 3.3], [1.8, 2.8], [7.4, 2.8], [7.7, 3.4], [11, 3.4]], 'y'), ell('dark', [x, 36.2, z], [1.4, 0.4, 1.4], { hard: true }),
      path('copper', [[x - s * 1, 28.4, z + 2.6], [x - s * 2.4, 28.2, z + 6.6], [x - s * 6.4, 29.4, z + 7.6]], 1.05, 1.05, { hard: true }), path('copper', [[x, 34.4, z - 2.4], [x - s * 1.6, 35, z - 5.6], [x - s * 7, 35.4, z - 5.2]], 0.95, 0.95, { hard: true }),
    );
  }
  shapes.push(...barnacle([7.4, 41.4, 2.4], [0.7, 0.8, 0.4], 1.1), ...barnacle([-8, 31, 4.6], [-0.7, 0.6, 0.6], 1.3), weed([8.9, 38.8, -4], 6, [1.4, -0.4], 0.8), weed([-8.6, 38.8, -5], 7, [-1.4, -0.6], 0.8), weed([-8.8, 38.8, 0.6], 4.6, [-1.2, 0.4], 0.7));
  return carveForm({
    K, pivot: [HX, 27, HZ], box: [-18, 18, 24, 50, -14, 10], shapes, shell: 0, core: IRON[0],
    paint: (q) => {
      if (q.d > 0) return 0;
      const a = atan2(q.x - HX, q.z - HZ);
      if (q.tag === 'bolt') return BRASS[5];
      if (q.tag === 'sea') return (q.y > 35.4 ? SEA[2] : vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 4) > 0.6 ? SEA[2] : SEA[1]) | GLOW;
      if (q.tag === 'gauge') {
        // How high the tide stands: a needle over a scale, red where it should not be.
        const [u, v] = [q.x, q.y - 34.6];
        const r = hypot(u, v);
        const t = atan2(u, v);
        if (q.nz < 0.5) return brass(q);
        if (r < 0.8) return BRASS[4];
        if (abs(u * cos(0.9) - v * sin(0.9)) < 0.45 && u * sin(0.9) + v * cos(0.9) > -0.8 && r < 2.9) return 0x1a1c22;
        if (r > 2.1 && r < 3) return t > 1.5 && t < 2.5 ? 0xc03428 : abs(frac((t / TAU) * 12 + 0.5) - 0.5) < 0.12 && abs(t) < 2.5 ? 0x2a2c34 : BARN[4];
        return BARN[3];
      }
      if (q.tag === 'roof') {
        const w = abs(frac((a / TAU) * 8) - 0.5);
        const r = hypot(q.x - HX, q.z - HZ);
        return (0.5 - w) * (TAU / 8) * r < 0.6 ? toneAt(COPPER, lit(q, 0.2)) : vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 12) > 0.62 ? verd(q, 0.08) : toneAt(COPPER, lit(q, -0.02));
      }
      if (q.tag === 'cyl') return q.y > 34.2 || q.y < 28.4 ? brass(q) : frac((q.y - 28.4) / 2.9) < 0.18 ? brass(q, 0.1) : verd(q);
      if (q.tag === 'wall') return frac((q.y - 30) / 2.9) < 0.14 ? VERD[0] : verd(q, -0.04);
      return metal(q);
    },
  });
}
/** A piston, up and down in its cylinder as it goes. */
const piston = (s) => carveForm({
  K, pivot: [s * 13.4, 36, HZ - 1.6], box: [s * 13.4 - 3, s * 13.4 + 3, 28, 44, HZ - 4.6, HZ + 1.4], core: IRON[1],
  shapes: [path('rod', [[s * 13.4, 29, HZ - 1.6], [s * 13.4, 41, HZ - 1.6]], 0.95, 0.95, { hard: true }), lathe('brass', [s * 13.4, 42.6, HZ - 1.6], [[0, 1.3], [0.6, 2.1], [1.8, 2.1], [2.4, 1.2]], 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rod' ? toneAt(IRON, 0.7 + q.nx * 0.2 + q.nz * 0.1) : brass(q, 0.06)),
});
/** A hand wheel about `c`, `R` across, its face to `axis`. */
function wheelShapes(tag, c, R, r, axis, spokes, hub = 'brass') {
  const at = (a, d) => (axis === 'y' ? [c[0] + sin(a) * d, c[1], c[2] + cos(a) * d] : axis === 'x' ? [c[0], c[1] + sin(a) * d, c[2] + cos(a) * d] : [c[0] + sin(a) * d, c[1] + cos(a) * d, c[2]]);
  return [
    hoop(tag, c, R, r, axis), ell(hub, c, r * 1.9, { hard: true }),
    ...Array.from({ length: spokes }, (_, i) => path(tag, [at((i / spokes) * TAU, 0), at((i / spokes) * TAU, R)], r * 0.86, r * 0.66, { hard: true })),
  ];
}
const wheel = () => carveForm({
  K, pivot: [HX, 48.4, HZ], box: [-11.4, 11.4, 45.4, 53, HZ - 11.4, HZ + 11.4], core: LEAD[0],
  shapes: [...wheelShapes('lead', [HX, 48.8, HZ], 9, 1.05, 'y', 6), lathe('iron', [HX, 48.8, HZ], [[0, 1.2], [3.2, 1.2]], 'y'), lathe('brass', [HX + 9, 52.6, HZ], [[0, 0.9], [2.4, 0.9], [2.5, 0.5], [3.6, 0.5]], 'y')],
  paint: (q) => {
    if (q.d > 0) return 0;
    if (q.tag !== 'lead') return metal(q);
    // Red lead over iron, worn through where hands have been.
    return vnoise(q.x * 0.4, q.y * 0.6, q.z * 0.4, 14) > 0.6 ? iron(q, 0.16) : toneAt(LEAD, lit(q, 0.06));
  },
});

/* ------------------------------------------------------------ the face ------------------------------------------------------------ */

const EYE = [6.4, 20.6, 13];
/** A lamp on a jointed stalk, hooded, looking ahead. */
const eye = (s) => {
  const [x, y, z] = [s * EYE[0], EYE[1], EYE[2]];
  const c = [x + s * 1.6, y + 8.2, z + 2.4];
  return carveForm({
    K: 1.8, pivot: [x, y, z], box: [min(x, c[0]) - 5, max(x, c[0]) + 5, y - 2, y + 13, z - 3, z + 13], core: BRASS[0],
    shapes: [
      path('stalk', [[x, y - 1, z], [x + s * 0.8, y + 3, z + 0.2], [x + s * 1.5, y + 6, z + 1.4]], 1.45, 1.1, { hard: true }), hoop('brass', [x + s * 0.7, y + 2.8, z + 0.2], 1.5, 0.45, 'y'),
      ell('hood', c, [3, 3, 3], { hard: true }), lathe('hood', c, [[0, 3], [2.4, 3.1], [2.5, 3.5], [3.4, 3.5]], 'z'), ell('lens', [c[0], c[1], c[2] + 3.2], [2.5, 2.5, 1.3], { hard: true }),
      path('feeler', [[x - s * 2.4, y - 2, z + 2], [x - s * 1.6, y + 1.4, z + 6], [x + s * 0.4, y + 2.2, z + 9.6], [x + s * 3, y + 4.4, z + 12]], 0.55, 0.3, { hard: true }),
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'lens') {
        const near = hypot(q.x - c[0], q.y - c[1]) < 1.1;
        return !near && (abs(q.x - c[0]) < 0.34 || abs(q.y - c[1]) < 0.34) ? BRASS[0] : LAMP[near ? 2 : 1] | GLOW;
      }
      if (q.tag === 'hood') return q.z > c[2] + 2.3 ? brass(q, 0.1) : verd(q);
      if (q.tag === 'stalk') return frac(q.y / 1.7) < 0.24 ? IRON[1] : brass(q, -0.06);
      return brass(q);
    },
  });
};
/** One of the two shutters over the bilge pipe, ribbed like a crab's mouth. */
const lip = (s) => carveForm({
  K: 1.8, pivot: [s * 5.8, 14.8, 16.4], box: [min(-0.4 * s, s * 7), max(-0.4 * s, s * 7), 7, 20, 14.6, 21], core: IRON[1], blend: 0.5,
  shapes: [
    slab('plate', [s * 2.9, 14.8, 17.9], [2.75, 4.2, 0.9], 0.7), path('brass', [[s * 5.8, 18.4, 16.6], [s * 5.8, 11.2, 16.6]], 0.9, 0.9, { hard: true }),
    path('brass', [[s * 0.7, 18.6, 18.5], [s * 0.55, 14.8, 19.2], [s * 0.7, 11, 18.5]], 0.62, 0.62, { hard: true }),
    ...[0, 1, 2].map((k) => path('iron', [[s * (1.4 + k * 1.5), 11.2, 18.4], [s * (1.2 + k * 1.4), 9.4, 19], [s * (0.8 + k * 1.2), 8, 18.4]], 0.6, 0.3, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' ? (frac((q.y - 10.6) / 2.1) < 0.2 ? VERD[0] : verd(q, 0.04)) : metal(q)),
});
/** What is behind them: green water, lit. */
const throat = () => carveForm({ K, pivot: [0, 14.8, 17], box: [-3, 3, 12, 18, 15.6, 19.4], core: SEA[1], shapes: [ell('sea', [0, 14.8, 17.2], [2.3, 2.3, 1.1], { hard: true })], paint: (q) => (q.d > 0 ? 0 : (hypot(q.x, q.y - 14.8) < 1.1 ? SEA[3] : SEA[2]) | GLOW) });

/* ------------------------------------------------------------ the claws ------------------------------------------------------------ */

/** Both arms are carved reaching straight ahead from the shoulder: a turn of 0 at every joint is full stretch. */
const ARM = 10;
const FORE = 5.4;
const plain = (q) => (q.d > 0 ? 0 : metal(q));
const arm = (s) => carveForm({
  K, pivot: [0, 0, 0], box: [-5, 5, -5, 8, -4.4, 13], core: VERD[0], paint: plain,
  shapes: [path('plate', [[0, 0, -1], [0, 0.5, ARM * 0.5], [0, 0, ARM]], 2.9, 3.2), hoop('brass', [0, 0, ARM - 1.2], 3.3, 0.8, 'z'), hoop('brass', [0, 0, 1], 2.7, 0.7, 'z'), horn('brass', [s * 1.2, 2.6, 6], [s * 0.4, 1, 0.3], 3.2, 1), horn('brass', [s * 1.2, 2.3, 2.8], [s * 0.4, 1, 0.3], 2.4, 0.9)],
});
const fore = (s) => carveForm({
  K, pivot: [0, 0, 0], box: [-6.6, 6.6, -5.4, 8.6, -4, 9.4], core: VERD[0], paint: plain,
  shapes: [ell('plate', [0, 0.2, 2.6], [4, 4, 4.4]), hoop('brass', [0, 0, 5.4], 3.4, 0.8, 'z'), horn('brass', [s * 2, 3, 2.4], [s * 0.7, 1, 0.1], 4, 1.2), horn('brass', [-s * 2.6, 1.6, 3], [-s, 0.4, 0.4], 3.2, 1)],
});

/** A leaf of the lock gate: five pointed bars in a frame, planked across its root. `x` is how far out it stands, its points bent in to the middle. */
function leafShapes(x, bend) {
  const bar = (y, r, tag = 'iron') => path(tag, [[x, y, 7], [x + bend * 0.4, y, 14], [x - bend * 0.2, y * 0.98, 19.4], [x * 0.18, y * 0.95, 24.6 - y * 0.09]], r, 0.42, { hard: true });
  return [
    ...[-3.7, 0, 3.7].map((y) => bar(y, 0.95)), bar(7.4, 1.45, 'brass'), bar(-7.4, 1.45, 'brass'),
    ...[9.4, 15.4, 19.6].map((z, i) => path(i ? 'iron' : 'brass', [[x + bend * (i === 2 ? -0.2 : 0.4), -7.4, z], [x + bend * (i === 2 ? -0.2 : 0.4), 7.4, z]], i ? 0.85 : 1.35, i ? 0.85 : 1.35, { hard: true })),
    slab('plank', [x + bend * 0.2, 0, 11.6], [0.75, 7, 3.4], 0.3),
  ];
}
const gatePaint = (q) => {
  if (q.d > 0) return 0;
  if (q.tag !== 'plank') return metal(q);
  if (hypot(frac((q.y + 7) / 3.5) * 3.5 - 1.75, q.z - 13.4) < 0.6) return BRASS[4];
  return frac((q.y + 7) / 3.5) < 0.12 ? VERD[0] : verd(q, 0.02);
};
const gate = () => carveForm({
  K, pivot: [0, 0, 0], box: [-6, 10.4, -14, 11, -4, 27], core: IRON[0], blend: 0.6, paint: gatePaint,
  shapes: [
    ell('plate', [0, 0, 1.6], [3.7, 4.2, 3.4]), slab('plate', [1, 0, 6], [3.9, 7.4, 3], 1.4), path('brass', [[4.6, -7.6, 6], [4.6, 7.6, 6]], 1, 1, { hard: true }),
    ...leafShapes(3.8, 1.2), ...wheelShapes('lead', [6.6, 0, 6.4], 4, 0.72, 'x', 5), path('iron', [[4, 0, 6.4], [6.8, 0, 6.4]], 1, 1, { hard: true }),
    ...barnacle([2.6, 7.6, 5], [0.2, 1, 0], 1.3), ...barnacle([4.4, 7.4, 7.6], [0.5, 1, 0], 1), ...barnacle([4.7, -4.6, 10.4], [1, 0, 0], 1.1), weed([4.4, -7.8, 15], 5, [0.4, 0.6], 0.8), weed([3.8, -7.8, 9.4], 4, [0.4, -0.4], 0.7),
  ],
});
/** The leaf that swings: hinged at its root. */
const leaf = () => carveForm({
  K, pivot: [-2.4, 0, 7.6], box: [-7.4, 1.6, -10, 10, 4, 27], core: IRON[0], blend: 0.6, paint: gatePaint,
  shapes: [...leafShapes(-3, -1.2), path('brass', [[-2.6, -7.8, 7.6], [-2.6, 7.8, 7.6]], 1.25, 1.25, { hard: true })],
});
/** The other: a palm like a fist, a thumb of iron for an anvil. */
const palm = () => carveForm({
  K, pivot: [0, 0, 0], box: [-9, 8, -11, 9.6, -4, 25], core: VERD[0], blend: 1.6, paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' && q.y < -2.8 ? iron(q, -0.04) : metal(q)),
  shapes: [
    ell('plate', [0, 0, 1.4], [3.6, 3.8, 3.2]), ell('plate', [0, 0.4, 6.8], [6, 6.4, 6]), hoop('brass', [0, 0.2, 4], 5.7, 0.8, 'z'),
    path('iron', [[0, -3.4, 8], [0, -6.4, 12], [0, -7, 18]], 3.4, 2.8), slab('iron', [0, -6.9, 18.4], [5.4, 1.9, 5.2], 0.9), hoop('brass', [0, 0.4, 10], 4.9, 0.75, 'z'),
    ...[0, 1, 2].map((i) => horn('brass', [-5 + i * 0.5, 3 - i * 2.4, 6.4], [-1, 0.5 - i * 0.3, 0.1], 3, 1.1)), ...barnacle([3.6, 4.6, 5], [0.6, 1, 0], 1.3), ...barnacle([5, 2.6, 7.4], [1, 0.4, 0], 1),
  ],
});
/** The head of a pump, a fluted drum with an iron face under it, on a stout finger. */
const drum = () => carveForm({
  K, pivot: [0, 3.2, 9], box: [-8, 8, -6.4, 20, 5, 26], core: VERD[0], blend: 1,
  shapes: [
    path('plate', [[0, 3.2, 8.6], [0, 6.6, 11.6], [0, 6.4, 17]], 3, 2.9), hoop('brass', [0, 5.6, 11.4], 3, 0.7, 'z'),
    lathe('drum', [0, 14.4, 18.2], [[0, 4.8], [0.8, 6.1], [2.8, 6.1], [3.2, 5.3], [12.4, 5.3], [12.8, 6.5], [18.4, 6.7], [19.2, 5.8]], 'y'),
    ...wheelShapes('lead', [0, 17, 18.2], 4.1, 0.72, 'y', 5), path('iron', [[0, 13, 18.2], [0, 17.2, 18.2]], 1.1, 1.1, { hard: true }),
  ],
  paint: (q) => {
    if (q.d > 0) return 0;
    if (q.tag !== 'drum') return metal(q);
    if (q.y > 11.3) return brass(q, 0.04);
    if (q.y < 1.7) return q.y < -3 || q.ny < -0.6 ? iron(q, 0.24) : abs(q.y - 1) < 0.5 ? brass(q, 0.1) : iron(q, 0.06);
    return frac((atan2(q.x, q.z - 18.2) / TAU) * 12) < 0.36 ? VERD[1] : verd(q, 0.08);
  },
});

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const BONES = [15, 21];
const LEGS = [[19, 14.6, 8.8, 35, 20.5], [20.6, 14.8, 2.6, 40, 6.4], [19, 14.8, -4.4, 38.4, -9], [15.6, 14.8, -10.6, 30.6, -23.4]].flatMap(([x, y, z, fx, fz], i) => [1, -1].map((s) => ({ id: `${s > 0 ? 'L' : 'R'}${i}_`, hip: [s * x, y, z], foot: [s * fx, 0, fz] })));
const thigh = () => carveForm({
  K, pivot: [0, 0, 0], box: [-3.6, 18, -4, 8, -4.4, 4.4], core: VERD[0], blend: 1.4,
  shapes: [ell('iron', [0, 0, 0], 2.6, { hard: true }), path('plate', [[1, 0, 0], [7, 0.9, 0], [14.6, 0, 0]], 2.4, 2.5), hoop('brass', [3, 0.3, 0], 2.5, 0.75, 'x'), hoop('brass', [12.6, 0.2, 0], 2.7, 0.8, 'x'), ell('brass', [15, 0, 0], 1.9, { hard: true }), horn('brass', [10.6, 2.4, 0], [0.35, 1, 0], 3.6, 1.05), horn('brass', [6.4, 2.8, 0], [0.35, 1, 0], 2.6, 0.9)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' ? (q.y < -1 ? iron(q, 0) : verd(q, 0.02)) : metal(q)),
});
const shin = () => carveForm({
  K, pivot: [0, 0, 0], box: [-3, 22.4, -3.6, 6.4, -3.8, 3.8], core: VERD[0], blend: 1.4,
  shapes: [path('plate', [[0, 0, 0], [5, 1, 0], [11, 0.7, 0]], 2.2, 1.9), hoop('brass', [11, 0.6, 0], 1.95, 0.72, 'x'), path('iron', [[10.6, 0.6, 0], [16, 0.9, 0], [21, 0, 0]], 1.65, 0.45, { hard: true }), horn('brass', [4, 2.6, 0], [0.2, 1, 0], 2.6, 0.85), horn('iron', [14, 0, 0], [0.7, -1, 0], 2.6, 0.7), horn('iron', [16.6, 0, 0], [0.8, -1, 0], 2, 0.6)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' ? (q.y < -0.9 ? iron(q, 0) : verd(q, 0.02)) : q.tag === 'iron' ? iron(q, q.x > 18.6 ? 0.26 : 0.04) : metal(q)),
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const SHOULDER = [16, 15.4, 12.4];
const SPEC = [
  { id: 'body', parent: null, pivot: [0, 18, 0], make: body },
  { id: 'house', parent: 'body', pivot: [HX, 27, HZ], make: house },
  { id: 'wheel', parent: 'house', pivot: [HX, 48.4, HZ], make: wheel },
  { id: 'pistonL', parent: 'house', pivot: [13.4, 36, HZ - 1.6], make: () => piston(1) },
  { id: 'pistonR', parent: 'house', pivot: [-13.4, 36, HZ - 1.6], make: () => piston(-1) },
  { id: 'throat', parent: 'body', pivot: [0, 14.8, 17], make: throat },
  ...[['L', 1], ['R', -1]].flatMap(([id, s]) => {
    const [x, y, z] = [s * SHOULDER[0], SHOULDER[1], SHOULDER[2]];
    return [
      { id: `eye${id}`, parent: 'body', pivot: [s * EYE[0], EYE[1], EYE[2]], make: () => eye(s) },
      { id: `lip${id}`, parent: 'body', pivot: [s * 5.8, 14.8, 16.4], make: () => lip(s) },
      { id: `arm${id}`, parent: 'body', pivot: [x, y, z], make: () => arm(s) },
      { id: `fore${id}`, parent: `arm${id}`, pivot: [x, y, z + ARM], make: () => fore(s) },
      { id: `hand${id}`, parent: `fore${id}`, pivot: [x, y, z + ARM + FORE], make: s > 0 ? gate : palm },
      { id: `grip${id}`, parent: `hand${id}`, pivot: s > 0 ? [x - 2.4, y, z + ARM + FORE + 7.6] : [x, y + 3.2, z + ARM + FORE + 9], make: s > 0 ? leaf : drum },
    ];
  }),
  ...legRows(LEGS, BONES, [thigh, shin]),
];

let kind = null;
/** Brachyon, standing: { root, mat, parts, tris }. */
export function buildTideCrab() {
  if (!kind) kind = shareLegs(formKind(SPEC, S), LEGS, BONES);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { root, groups } = instantiate(kind, mat, glow);
  for (const g of Object.values(groups)) g.rotation.order = 'YXZ';
  const parts = {
    body: groups.body, rest: groups.body.position.clone(), joint: groups, legs: legsOf(groups, LEGS, BONES, S),
    head: groups.eyeL,
    strikers: [{ node: groups.gripL, kind: 'claw' }, { node: groups.gripR, kind: 'blade' }],
  };
  return { root, mat, glow, parts, tris: kind.tris };
}
/** Where its bilge pipe opens, and where its spouts do, at its own size: [ahead, up, to its left]. */
export const PIPE = [18.4 * S, 14.8 * S, 0];
export const SPOUT = SPOUTS.map((a) => { const { p } = onRim(a, 0, 2.6); return [p[2] * S, 27 * S, p[0] * S]; });
