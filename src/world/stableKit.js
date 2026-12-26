import { hash3, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, bucket, lantern } from './furnish.js';
import { FONT, Wall, gableRoof, timber } from './houseKit.js';
import { block } from './falenstineKit.js';

/**
 * What a stable is made of: upright boards under battens, bedding, bales, hay heaps, racks, gates and troughs, and the
 * Ranger's open-fronted barn built of them (laid out as src/world/stable.js says). The riding hall uses the same pieces.
 */

const UP = [0, 1, 0];
const BEAM = 0x4a2f1c;
const POST = 0x5a3a22;
const PLANK = 0x94633a;
const SHINGLES = [0x8a4a34, 0x7a3f2c, 0x96543a, 0x6c3828];
const RUBBLE = [0x8a8f96, 0x9aa0a6, 0x7c8288, 0xa6a39a];
export const HAY = [0xe0bf55, 0xd2ab45, 0xe9cb68, 0xc49a3a];
const EARTH = [0x86643f, 0x7a5a38, 0x8f6d47, 0x74543a];
const LETTERS = {
  ...FONT,
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
  F: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
  B: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
  C: ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
};

/** Upright boards from y0 to `top(l)` along a wall, with battens over their joints on the outside. */
export function upright(K, wall, y0, top, color, { wide = 0.3, thick = 0.1, seed = 1, batten = shade(color, 0.78), inner = shade(color, 0.86), l0 = 0, l1 = wall.len } = {}) {
  const n = Math.max(1, Math.round((l1 - l0) / wide));
  const at = (k) => l0 + ((l1 - l0) * k) / n;
  const runs = (a, b, hi) => {
    let from = [[y0, hi]];
    for (const h of wall.holes) if (h[0] < b - 0.01 && h[2] > a + 0.01) from = from.flatMap(([p, q]) => (h[3] <= p || h[1] >= q ? [[p, q]] : [[p, h[1]], [h[3], q]].filter(([s, t]) => t - s > 0.02)));
    return from;
  };
  K.of(SKIN.WOOD, UP);
  for (let k = 0; k < n; k++) {
    const [a, b] = [at(k), at(k + 1)];
    const [ta, tb] = [top(a), top(b)];
    const hi = Math.max(ta, tb);
    for (const [p, q] of runs(a, b, hi)) {
      const [qa, qb] = q === hi ? [ta, tb] : [q, q];
      const d = (hash3(k, 1, seed, 700) - 0.5) * 0.016;
      const c = 0.93 + hash3(k, 2, seed, 700) * 0.14;
      K.next();
      K.face([wall.at(a + 0.004, p, d), wall.at(b - 0.004, p, d), wall.at(b - 0.004, qb, d), wall.at(a + 0.004, qa, d)], wall.n, shade(color, c), { rims: [1, -1, 0, -1] });
      if (inner != null) K.face([wall.at(a, p, -thick), wall.at(b, p, -thick), wall.at(b, qb, -thick), wall.at(a, qa, -thick)], wall.n.map((v) => -v), shade(inner, c), { rims: [1, -1, 0, -1] });
    }
    if (k && batten != null) for (const [p, q] of runs(a - 0.03, a + 0.03, ta)) block(K, wall, a - 0.035, a + 0.035, p, q, 0, 0.035, batten, { stuff: SKIN.WOOD, grain: UP, skip: 'anf' });
  }
  K.of();
}

/** Stalks lying about: `n` of them between [x0, z0] and [x1, z1], never on the `bare` ground. */
export function stalks(K, x0, z0, x1, z1, n, { y = 0.02, seed = 1, long = 0.3, keep = () => true } = {}) {
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 701);
    const [x, z] = [x0 + (x1 - x0) * q(1), z0 + (z1 - z0) * q(2)];
    if (!keep(x, z)) continue;
    const a = q(3) * Math.PI;
    const l = long * (0.5 + q(4) * 0.8) * 0.5;
    const w = 0.012;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    K.next();
    K.of(SKIN.STRAW, [c, 0, s]);
    // A folded blade: lit from above, open below.
    for (const e of [-1, 1]) K.face([[x - c * l, y + 0.022, z - s * l], [x + c * l, y + 0.022, z + s * l], [x + c * l - s * w * e, y + 0.008, z + s * l + c * w * e], [x - c * l - s * w * e, y + 0.008, z - s * l + c * w * e]], [-s * e, 1, c * e], HAY[k % 4], { rims: [0, 0, 0, 0] });
  }
  K.of();
}

/** A heap of loose hay against the ground: a rough mound with stalks sticking out of it. */
export function hayHeap(K, r, h, d, seed = 1, { n = 22, sides = 13 } = {}) {
  const rings = [[1.08, 0], [0.97, 0.2], [0.78, 0.52], [0.5, 0.82], [0.2, 0.98], [0, 1.02]];
  const P = rings.map(([a, b], j) => Array.from({ length: sides }, (_, i) => {
    const t = ((i + (j % 2) * 0.5) / sides) * Math.PI * 2;
    const q = 1 + (hash3(i, j, seed, 702) - 0.5) * (j < 5 ? 0.24 : 0);
    return [Math.cos(t) * r * a * q, Math.max(0, h * (b + (j ? (hash3(i, j, seed, 703) - 0.5) * 0.1 : 0))), Math.sin(t) * d * a * q];
  }));
  for (let j = 0; j < 5; j++) for (let i = 0; i < sides; i++) {
    const m = (i + 1) % sides;
    const [a, b, c, e] = [P[j][i], P[j][m], P[j + 1][m], P[j + 1][i]];
    const out = [a[0] + b[0], h * (0.3 + j * 0.5), a[2] + b[2]];
    K.next();
    K.of(SKIN.STRAW, [Math.sin(i * 2.4) * 0.6, 0.5, Math.cos(i * 2.4) * 0.6]);
    const t = (q) => shade(HAY[Math.floor(hash3(i, j, seed + q, 704) * 3)], 0.86 + j * 0.045);
    K.face(j % 2 ? [a, b, e] : [a, b, c], out, t(1), { rims: [0, 0, 0] });
    if (j < 4) K.face(j % 2 ? [b, c, e] : [a, c, e], out, t(2), { rims: [0, 0, 0] });
  }
  K.of();
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 705);
    const a = q(1) * Math.PI * 2;
    const u = 0.25 + q(2) * 0.7;
    const y = h * Math.sqrt(Math.max(0, 1 - u * u)) * 0.93;
    const p = [Math.cos(a) * r * u, y, Math.sin(a) * d * u];
    const l = 0.1 + q(3) * 0.14;
    K.bar(p, [p[0] + Math.cos(a + q(4) - 0.5) * l * 0.8, y + l * (0.2 + q(5) * 0.7), p[2] + Math.sin(a + q(4) - 0.5) * l * 0.8], 0.014, 0.014, HAY[k % 4], { stuff: SKIN.STRAW, skip: 'nf' });
  }
}

/** A corded bale lying along x, its foot at the origin. */
export function bale(K, { l = 1, h = 0.55, d = 0.62, seed = 1, n = 9 } = {}) {
  const xs = [-0.5, -0.36, -0.2, 0, 0.2, 0.36, 0.5].map((v) => v * l);
  const tight = [0.95, 1.01, 0.955, 1.015, 0.955, 1.01, 0.95];
  const e = 0.045;
  const ring = (k) => {
    const q = (i) => (hash3(k, i, seed, 706) - 0.5) * 0.02;
    const [y, z] = [h * tight[k] + q(1), (d / 2) * tight[k] + q(2)];
    return [[0, -z + 0.015], [y - e, -z], [y, -z + e], [y, z - e], [y - e, z], [0, z - 0.015]].map(([a, b]) => [xs[k], a, b]);
  };
  const R = xs.map((_, k) => ring(k));
  for (let k = 0; k < 6; k++) {
    K.next();
    K.of(SKIN.STRAW, [0, 0, 1]);
    for (let j = 0; j < 5; j++) K.face([R[k][j], R[k + 1][j], R[k + 1][j + 1], R[k][j + 1]], [0, [0, 0.7, 1, 0.7, 0][j], [-1, -0.7, 0, 0.7, 1][j]], shade(HAY[0], 0.94 + hash3(k, j, seed, 707) * 0.1));
  }
  K.of(SKIN.STRAW, UP);
  for (const [k, s] of [[0, -1], [6, 1]]) K.face(R[k], [s, 0, 0], shade(HAY[1], 0.94), { rims: [0, 1, 1, 1, 0, 0] });
  K.of();
  for (const k of [2, 4]) K.line(R[k].map(([x, y, z]) => [x, y * 1.02, z * 1.02]), 0.013, 0x8a6236, { sides: 3, ends: false });
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 708);
    const s = q(1) < 0.5 ? -1 : 1;
    const a = k % 2 ? [(q(2) - 0.5) * l * 0.9, h * 0.97, (q(3) - 0.5) * d * 0.8] : [(q(2) - 0.5) * l, h * (0.1 + q(5) * 0.8), (s * d * 0.96) / 2];
    K.bar(a, [a[0] + (q(6) - 0.5) * 0.22, a[1] + (k % 2 ? 0.05 : -0.04 * q(7)), a[2] + (k % 2 ? (q(8) - 0.5) * 0.2 : s * 0.09)], 0.013, 0.013, HAY[k % 4], { stuff: SKIN.STRAW, skip: 'nf' });
  }
}

/** A plank partition along z from z0 to z1, its foot at y: boards laid flat, a capping rail and a brace. */
export function partition(K, x, z0, z1, y0, y1, { color = PLANK, rail = BEAM, thick = 0.1, rows = Math.round((y1 - y0) / 0.24), brace = true } = {}) {
  const t = thick / 2;
  K.boards([x + t, y0, z1], [0, 0, z0 - z1], [0, y1 - y0, 0], rows, thick, (k) => shade(color, 0.92 + hash3(k, Math.round(x * 4), 3, 709) * 0.16), { warp: 0.003, skip: 'nf' });
  K.box(x - t - 0.05, y1, z0, x + t + 0.05, y1 + 0.11, z1, rail, { stuff: SKIN.WOOD });
  if (brace) for (const s of [-1, 1]) K.bar([x + s * (t + 0.015), y0 + 0.08, z0 + (z1 - z0) * 0.08], [x + s * (t + 0.015), y1 - 0.06, z0 + (z1 - z0) * 0.78], 0.11, 0.035, shade(color, 0.76), { up: [s, 0, 0], stuff: SKIN.WOOD, skip: 'nf' });
}

/** A field gate from its hinge post along +x: five bars, a brace, straps and a latch. */
export function gate(K, len, h, { wood = PLANK, iron = IRON_C, bars = 4, t = 0.07 } = {}) {
  for (const [x, w] of [[0, 0.12], [len - 0.11, 0.11]]) K.box(x, 0, -t / 2 - 0.01, x + w, h + 0.05, t / 2 + 0.01, shade(wood, 0.74), { stuff: SKIN.WOOD, grain: UP });
  for (let k = 0; k < bars; k++) {
    const y = (h * k * (1 + (bars - 1 - k) * -0.04)) / (bars - 1) * 0.92 + 0.02;
    K.box(0.12, y, -t / 2, len - 0.11, y + 0.1, t / 2, shade(wood, 0.95 + (k % 2) * 0.09), { stuff: SKIN.WOOD, skip: 'bd' });
  }
  K.bar([0.14, 0.06, t / 2 + 0.012], [len - 0.13, h * 0.92, t / 2 + 0.012], 0.09, 0.03, shade(wood, 0.84), { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
  for (const y of [0.07, h * 0.92 + 0.07]) {
    K.bar([-0.03, y, 0], [len * 0.34, y, 0], t + 0.05, 0.04, iron, { up: UP, to: [1, 0.5], stuff: SKIN.IRON });
    K.rod([-0.035, y - 0.06, 0], [-0.035, y + 0.07, 0], 0.024, IRON_DARK, { sides: 6, stuff: SKIN.IRON });
  }
  K.bar([len - 0.2, h * 0.6, t / 2 + 0.03], [len + 0.06, h * 0.6, t / 2 + 0.03], 0.035, 0.035, iron, { stuff: SKIN.IRON });
}

/** A water trough along x about the origin: planks between end boards, two iron bands, and the water. */
export function trough(K, { l = 2.2, d = 0.6, h = 0.5, wood = shade(PLANK, 0.82), water = 0x4f8fb4 } = {}) {
  const [x, z] = [l / 2, d / 2];
  for (const s of [-1, 1]) {
    K.boards([-s * x, 0.05, s * z], [s * l, 0, 0], [0, h - 0.05, 0], 2, 0.05, (k) => shade(wood, 0.95 + k * 0.1), { warp: 0.002, skip: 'nf' });
    K.box(s * x, 0, -z - 0.03, s * (x + 0.07), h + 0.03, z + 0.03, shade(wood, 0.76), { stuff: SKIN.WOOD, grain: 'z' });
    K.box(s * (x - 0.02), 0, -z - 0.05, s * (x - 0.2), 0.05, z + 0.05, shade(wood, 0.7), { stuff: SKIN.WOOD });
    for (const e of [-1, 1]) K.box(s * x * 0.62 - 0.03, 0.03, e * z, s * x * 0.62 + 0.03, h + 0.012, e * (z + 0.012), IRON_C, { stuff: SKIN.IRON, skip: 'n' });
  }
  K.next();
  K.of(SKIN.BARE).face([[-x, h - 0.12, -z + 0.05], [x, h - 0.12, -z + 0.05], [x, h - 0.12, z - 0.05], [-x, h - 0.12, z - 0.05]], UP, water, { tones: [0.86, 1.02, 1.1, 0.94] });
  for (const [a, b, c] of [[-0.5, 0.03, 0.3], [0.32, -0.07, 0.42], [0.05, 0.1, 0.2]]) K.face([[a * l - c, h - 0.114, b], [a * l * 0.9, h - 0.114, b - 0.025], [a * l * 0.9 + c, h - 0.114, b], [a * l * 0.9, h - 0.114, b + 0.02]].map(([p, q, r]) => [Math.max(-x + 0.01, Math.min(x - 0.01, p)), q, r]), UP, shade(water, 1.45), { rims: [0, 0, 0, 0] });
  K.of();
}

/** A hay rack on a wall at the origin, leaning out to +z: two rails, slats, and hay pushed in between. */
export function hayRack(K, w, h, d, { wood = BEAM, seed = 1, stuff = SKIN.WOOD } = {}) {
  const x = w / 2;
  K.box(-x, 0, 0, x, 0.09, 0.1, wood, { stuff });
  K.box(-x, h - 0.04, d - 0.07, x, h + 0.04, d + 0.01, wood, { stuff });
  for (const s of [-1, 1]) K.bar([s * (x - 0.04), h, 0], [s * (x - 0.04), h, d - 0.02], 0.07, 0.07, wood, { stuff, skip: 'nf' });
  const n = Math.max(3, Math.round(w / 0.2));
  for (let k = 0; k <= n; k++) K.bar([-x + 0.04 + ((w - 0.08) * k) / n, 0.05, 0.08], [-x + 0.04 + ((w - 0.08) * k) / n, h, d - 0.04], 0.035, 0.035, shade(wood, 1.25), { up: [0, 0, 1], stuff, skip: 'nf' });
  // The hay: a wedge between the slats and the wall, ragged along the top.
  const m = Math.max(4, Math.round(w / 0.26));
  const top = (k) => h * (0.86 + hash3(k, 1, seed, 710) * 0.3);
  const X = (k) => -x + 0.02 + ((w - 0.04) * k) / m;
  for (let k = 0; k < m; k++) {
    K.next();
    K.of(SKIN.STRAW, [0.3, 1, 0]);
    const [a, b] = [X(k), X(k + 1)];
    const out = d - 0.09;
    K.face([[a, 0.08, 0.06], [b, 0.08, 0.06], [b, h * 0.9, out], [a, h * 0.9, out]], [0, -0.3, 1], HAY[k % 3], { rims: [0, 0, 0, 0] });
    K.face([[a, h * 0.9, out], [b, h * 0.9, out], [b, top(k + 1), out * 0.45], [a, top(k), out * 0.45]], [0, 1, 1], shade(HAY[(k + 1) % 3], 1.03), { rims: [0, 0, 0, 0] });
    K.face([[a, top(k), out * 0.45], [b, top(k + 1), out * 0.45], [b, h * 0.9, 0.01], [a, h * 0.9, 0.01]], [0, 1, -0.4], HAY[k % 3], { rims: [0, 0, 0, 0] });
  }
  for (const s of [0, m]) K.face([[X(s), 0.08, 0.02], [X(s), 0.08, 0.06], [X(s), h * 0.9, d - 0.09], [X(s), top(s), (d - 0.09) * 0.45], [X(s), h * 0.9, 0.01]], [s ? 1 : -1, 0, 0], HAY[1], { rims: [0, 0, 0, 0, 0] });
  K.of();
  for (let k = 0; k < w * 11; k++) {
    const q = (i) => hash3(k, i, seed, 711);
    const p = [(q(1) - 0.5) * w * 0.94, h * (0.3 + q(2) * 0.62), 0];
    p[2] = 0.06 + ((d - 0.13) * p[1]) / h;
    K.bar(p, [p[0] + (q(3) - 0.5) * 0.2, p[1] + (q(4) - 0.62) * 0.2, p[2] + 0.05 + q(5) * 0.09], 0.013, 0.013, HAY[k % 4], { stuff: SKIN.STRAW, skip: 'nf' });
  }
}

/** Ground of two sorts between [x0, z0] and [x1, z1], sunk at its open edges (`edge`) and frayed there (`move`) so that it grows out of the land. */
export function bedding(K, x0, z0, x1, z1, y, { nx, nz, straw, seed = 1, edge = () => 0, move = null, stuff = [SKIN.STRAW, SKIN.EARTH], tones = [HAY, EARTH] }) {
  const P = (i, j) => {
    const q = (n) => hash3(i, j, seed + n, 712) - 0.5;
    const inX = i > 0 && i < nx;
    const inZ = j > 0 && j < nz;
    let [x, z] = [x0 + ((x1 - x0) * (i + (inX ? q(1) * 0.5 : 0))) / nx, z0 + ((z1 - z0) * (j + (inZ ? q(2) * 0.5 : 0))) / nz];
    if (move) [x, z] = move(x, z, q(4) + 0.5);
    return [x, y + (inX && inZ ? q(3) * 0.02 : 0) - edge(x, z), z];
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const p = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
    const k = straw((p[0][0] + p[2][0]) / 2, (p[0][2] + p[2][2]) / 2, hash3(i, j, seed, 713)) ? 0 : 1;
    K.next();
    K.of(stuff[k], [Math.cos(i * 1.7 + j), 0, Math.sin(i * 1.7 + j)]);
    const c = tones[k][Math.floor(hash3(i, j, seed, 714) * tones[k].length)];
    for (const t of [[0, 1, 2], [0, 2, 3]]) K.face(t.map((v) => p[v]), UP, c, { rims: [0, 0, 0], tones: t.map((v) => 0.93 + hash3(i + (v === 1 || v === 2 ? 1 : 0), j + (v > 1 ? 1 : 0), seed, 715) * 0.14) });
  }
  K.of();
}

/** A pitchfork from its tines' tips at the origin up along +y. */
export function pitchfork(K, l = 1.7) {
  K.rod([0, 0.42, 0], [0, l, 0], 0.022, 0x8a6236, { sides: 6, stuff: SKIN.WOOD });
  K.rod([0, 0.34, 0], [0, 0.46, 0], 0.03, IRON_C, { sides: 6, stuff: SKIN.IRON });
  for (const s of [-1, 0, 1]) K.line([[0, 0.36, 0], [s * 0.09, 0.33, 0], [s * 0.11, 0.2, 0.02], [s * 0.1, 0, 0]], (t) => 0.013 - t * 0.007, IRON_C, { sides: 4, stuff: SKIN.IRON });
}

/** Stand something built along +y from the origin so that it runs from `foot` toward `top`. */
export function lean(K, foot, top, fn) {
  const [x, y, z] = [top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]];
  K.in(foot, { yaw: Math.atan2(x, z), pitch: Math.atan2(Math.hypot(x, z), y) }, fn);
}

const shaft = (K, y, l, c = 0x9a7148) => K.rod([0, y, 0], [0, l, 0], 0.02, c, { sides: 6, stuff: SKIN.WOOD });

export function shovel(K, l = 1.3) {
  shaft(K, 0.26, l);
  K.box(-0.075, l - 0.02, -0.018, 0.075, l + 0.02, 0.018, 0x8a6236, { stuff: SKIN.WOOD });
  K.next();
  K.of(SKIN.IRON);
  const P = [[-0.1, 0.3], [0.1, 0.3], [0.095, 0.08], [0, 0], [-0.095, 0.08]];
  for (const s of [-1, 1]) K.face(P.map(([x, y]) => [x, y, s * 0.006 + (Math.abs(x) > 0.05 ? 0.02 : 0)]), [0, 0, s], 0x8d929a);
  K.of();
}

export function broom(K, l = 1.45, { straw = 0xc9a24a } = {}) {
  shaft(K, 0.3, l);
  K.turn([0, 0, 0], 'y', [[0.11, 0], [0.1, 0.12, straw, SKIN.STRAW], [0.05, 0.32, shade(straw, 0.9), SKIN.STRAW], [0.022, 0.38, straw, SKIN.STRAW]], { sides: 9, squash: 0.62, staves: true, grain: 'along' });
  for (const y of [0.2, 0.28]) K.turn([0, y, 0], 'y', [[0.085 - (y - 0.2) * 0.4, -0.012], [0.095 - (y - 0.2) * 0.4, 0, 0x8a3a2a], [0.08 - (y - 0.2) * 0.4, 0.012, 0x8a3a2a]], { sides: 9, squash: 0.62, stuff: SKIN.ROPE });
}

export function rake(K, l = 1.55) {
  shaft(K, 0, l);
  K.box(-0.18, 0, -0.02, 0.18, 0.035, 0.02, 0x7a5230, { stuff: SKIN.WOOD });
  for (let k = 0; k < 7; k++) K.bar([-0.16 + k * 0.053, 0.02, 0.015], [-0.16 + k * 0.053, 0.0, 0.1], 0.013, 0.013, IRON_C, { stuff: SKIN.IRON, skip: 'n', to: [0.4, 0.4] });
}

const RIDE = { hide: 0x7a4a2a, pad: 0x8e2a22, trim: 0xd9a843, irons: 0x8d929a };

/** A saddle on a rack's bar that runs along z, its top at the origin: the pad, the dipped seat, flaps, stirrups and girth. */
export function saddle(K, len = 0.8, opt = {}) {
  const { hide, pad, trim, irons } = { ...RIDE, ...opt };
  const L = len / 2 - 0.06;
  const D = [-0.4, -0.34, -0.2, -0.08, 0.08, 0.2, 0.34, 0.4];
  const Z = [-L, -L + 0.06, 0, L - 0.06, L];
  K.cloth(7, 4, (i, j) => [D[i], 0.03 - Math.max(0, Math.abs(D[i]) - 0.08) * 0.98, Z[j]], (i, j) => (i % 6 === 0 || j % 3 === 0 ? trim : pad), { out: UP, thin: 0.018, seams: true });
  // The seat, dipped between a low pommel in front and a cantle that curves round behind.
  const seat = [[-0.35, 0.05, 0.09], [-0.3, 0.19, 0.1], [-0.23, 0.185, 0.11], [-0.12, 0.12, 0.13], [0.04, 0.095, 0.17], [0.17, 0.115, 0.19], [0.27, 0.2, 0.19], [0.33, 0.215, 0.18], [0.36, 0.05, 0.17]];
  const U = [-1, -0.86, -0.5, 0, 0.5, 0.86, 1];
  K.cloth(6, 8, (i, j) => {
    const [z, h, w] = seat[j];
    const foot = 0.036 - Math.max(0, w - 0.08) * 0.98;
    return [U[i] * w, foot + (h - foot) * Math.max(0, 1 - U[i] ** 2) ** 0.5, z - (j > 5 ? U[i] ** 2 * 0.1 : 0)];
  }, (i, j) => shade(hide, j === 0 || j > 5 ? 0.92 : 1.08), { out: UP, thin: 0, stuff: SKIN.LEATHER });
  for (const s of [-1, 1]) {
    const F = [[0.13, 0.07, 0.2], [0.21, -0.05, 0.22], [0.29, -0.2, 0.19], [0.33, -0.29, 0.09]];
    K.cloth(2, 3, (i, j) => [s * F[j][0], F[j][1], (i - 1) * F[j][2] + 0.02], shade(hide, 0.92), { out: [s, 0.6, 0], thin: 0.012, stuff: SKIN.LEATHER });
    const x = s * 0.35;
    K.bar([s * 0.24, -0.04, 0.08], [x, -0.42, 0.08], 0.035, 0.014, shade(hide, 0.76), { up: [s, 0.4, 0], stuff: SKIN.LEATHER, skip: 'nf' });
    K.line([[x, -0.56, 0], [x, -0.5, 0.012], [x, -0.43, 0.05], [x, -0.41, 0.08], [x, -0.43, 0.11], [x, -0.5, 0.148], [x, -0.56, 0.16]], 0.011, irons, { sides: 4, stuff: SKIN.IRON });
    K.box(x - 0.035, -0.575, -0.005, x + 0.035, -0.553, 0.165, irons, { stuff: SKIN.IRON });
  }
  K.bar([-0.34, -0.3, -0.12], [-0.36, -0.56, -0.1], 0.05, 0.012, shade(hide, 0.6), { up: [1, 0, 0], stuff: SKIN.LEATHER });
  K.box(-0.385, -0.6, -0.13, -0.345, -0.54, -0.07, irons, { stuff: SKIN.IRON });
}

const ring = (at, n = 12, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, k) => at((from + ((to - from) * k) / n) * Math.PI * 2));

/** A bridle hung on a peg at the origin, seen from +z: headstall, bands, the bit's rings and the reins looped below. */
export function bridle(K, hide = 0x6b3e22) {
  const o = { sides: 3, stuff: SKIN.LEATHER, ends: false };
  K.line(ring((a) => [Math.sin(a) * 0.075, -0.2 + Math.cos(a) * 0.21, Math.cos(a) * 0.02]), 0.013, hide, o);
  for (const y of [-0.12, -0.31]) K.bar([-0.08, y, 0.012], [0.08, y, 0.012], 0.024, 0.012, shade(hide, 1.14), { up: [0, 0, 1], stuff: SKIN.LEATHER });
  for (const s of [-1, 1]) K.turn([s * 0.085, -0.39, 0.01], 'z', [[0.018, -0.006], [0.03, -0.006, 0xc9ccd2], [0.03, 0.006, 0xc9ccd2], [0.018, 0.006, 0xc9ccd2]], { sides: 7, stuff: SKIN.IRON, smooth: false });
  K.line(ring((a) => [Math.cos(a) * 0.095, -0.41 + Math.sin(a) * 0.36, 0.015], 9, 0.5, 1), 0.01, shade(hide, 0.86), o);
}

/** A rope halter on its hook at the origin, seen from +z, its lead hanging down. */
export function halter(K, color, long = 0.7) {
  K.bar([0, 0, -0.1], [0, 0.02, 0.03], 0.024, 0.024, IRON_C, { stuff: SKIN.IRON });
  K.line(ring((a) => [Math.sin(a) * 0.1, -0.16 + Math.cos(a) * 0.17, 0.005]), 0.016, color, { sides: 4, ends: false });
  K.bar([-0.1, -0.2, 0.012], [0.1, -0.2, 0.012], 0.03, 0.018, shade(color, 1.1), { up: [0, 0, 1], stuff: SKIN.CLOTH });
  K.line([[0, -0.32, 0.01], [0.02, -0.4, 0.02], [0.01, -0.32 - long * 0.6, 0.015], [0.05, -0.32 - long, 0.04]], 0.014, 0xc9b07a, { sides: 4 });
}

/** A rope coiled on a peg at the origin, seen from +z. */
export function hungRope(K, r = 0.19) {
  for (let k = 0; k < 4; k++) K.line(ring((a) => [Math.sin(a + k) * (r - k * 0.022) * 0.72, -r * 0.8 + Math.cos(a + k) * (r - k * 0.022), (k % 2) * 0.024]), 0.014, shade(0xc9b07a, 0.92 + (k % 3) * 0.07), { sides: 4, ends: false });
  K.line([[-0.05, -r * 1.1, 0.03], [0.05, -r * 1.0, 0.05], [0.07, -r * 1.2, 0.02], [0.06, -r * 2.3, 0.02]], 0.014, 0xb89d66, { sides: 4 });
}

/** A hewn stone trough along x about the origin, with water in it. */
export function stoneTrough(K, { l = 2.3, d = 0.8, h = 0.64, stone = 0xb7ae9e, water = 0x4f8fb4, wall = 0.12 } = {}) {
  const [x, z] = [l / 2, d / 2];
  K.of(SKIN.STONE);
  for (const s of [-1, 1]) {
    K.hexa([[-x + 0.03, 0, s * (z - 0.03)], [x - 0.03, 0, s * (z - 0.03)], [x - 0.03, 0, s * (z - wall)], [-x + 0.03, 0, s * (z - wall)], [-x, h, s * z], [x, h, s * z], [x, h, s * (z - wall)], [-x, h, s * (z - wall)]], stone, { skip: 'n' });
    K.next();
    K.hexa([[s * (x - 0.03), 0, -z + wall], [s * (x - 0.03), 0, z - wall], [s * (x - wall), 0, z - wall], [s * (x - wall), 0, -z + wall], [s * x, h, -z + wall], [s * x, h, z - wall], [s * (x - wall), h, z - wall], [s * (x - wall), h, -z + wall]], shade(stone, 0.95), { skip: 'nbd' });
    K.next();
  }
  const [a, b, y] = [x - wall, z - wall, h - 0.13];
  K.of(SKIN.BARE).face([[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]], UP, water, { tones: [0.86, 1, 1.12, 0.95] });
  for (const [p, q, w] of [[-0.3, 0.25, 0.3], [0.25, -0.3, 0.36], [0.1, 0.5, 0.2]]) K.face([[p * a * 1.6 - w, y + 0.006, q * b], [p * a * 1.6, y + 0.006, q * b - 0.022], [p * a * 1.6 + w, y + 0.006, q * b], [p * a * 1.6, y + 0.006, q * b + 0.022]], UP, shade(water, 1.5), { rims: [0, 0, 0, 0] });
  K.of();
}

/** A cast-iron pump `h` high, its spout toward -x and its handle toward `turn` from +x. */
export function pump(K, h = 1.3, turn = 0, { color = 0x35564a } = {}) {
  K.turn([0, 0, 0], 'y', [[0.15, 0], [0.15, 0.05, color], [0.085, 0.1, color], [0.07, 0.16, color], [0.07, h * 0.78, color], [0.095, h * 0.8, shade(color, 1.15)], [0.095, h * 0.84, shade(color, 1.15)], [0.08, h * 0.86, color], [0.08, h * 0.97, color], [0.1, h * 0.99, shade(color, 1.15)], [0.04, h * 1.05, shade(color, 1.15)], [0, h * 1.08, 0xd9a843, SKIN.BRASS]], { sides: 10, stuff: SKIN.IRON });
  K.line([[-0.04, h * 0.76, 0], [-0.2, h * 0.77, 0], [-0.31, h * 0.74, 0], [-0.34, h * 0.66, 0]], (t) => 0.045 - t * 0.012, color, { sides: 7, stuff: SKIN.IRON });
  K.line([[-0.34, h * 0.65, 0], [-0.345, h * 0.55, 0], [-0.34, h * 0.42, 0]], (t) => 0.014 - t * 0.006, 0x9fd0ea, { sides: 5, stuff: SKIN.BARE });
  K.in([0, 0, 0], turn, () => {
    K.bar([0.03, h * 0.93, 0], [0.13, h * 0.96, 0], 0.04, 0.05, IRON_C, { stuff: SKIN.IRON });
    K.line([[-0.02, h * 1.0, 0.0], [0.13, h * 0.98, 0], [0.3, h * 0.9, 0], [0.42, h * 0.76, 0], [0.46, h * 0.64, 0]], 0.017, IRON_C, { sides: 5, stuff: SKIN.IRON });
    K.orb([0.465, h * 0.63, 0], 0.032, 0x8a6236, { rows: 4, sides: 6, stuff: SKIN.WOOD });
  });
}

/* ----------------------------------- the Ranger's stable ----------------------------------- */

const [HW, D, EAVE, RY, HALF] = [6, 6, 3, 4.55, 3.75];
/** The underside of the roof over z. */
const roofY = (z) => RY - 0.11 - (Math.abs(z + D / 2) / HALF) * (RY - 2.72);

function barn(K, seed) {
  // A rubble plinth on three sides, drawn round the corners.
  const plinth = { row: 0.19, long: 0.5, out: 0.025, mortar: 0x5c5852 };
  const base = (x0, z0, x1, z1, sides) => {
    K.masonry(x0, 0, z0, x1, 0.36, z1, RUBBLE, { ...plinth, top: false, sides });
    K.of(SKIN.STONE).box(x0 - 0.04, 0.36, z0 - 0.04, x1 + 0.04, 0.42, z1 + 0.04, 0xa9a69c, { skip: 'n' });
    K.of();
  };
  base(-HW - 0.1, -D - 0.1, HW + 0.1, -D + 0.24);
  for (const s of [-1, 1]) base(s < 0 ? -HW - 0.1 : HW - 0.24, -D + 0.28, s < 0 ? -HW + 0.24 : HW + 0.1, 0.04);
  // Walls of upright boards, the gables cut to the roof.
  const back = new Wall([HW, 0, -D], [-1, 0, 0], HW * 2);
  upright(K, back, 0.42, () => EAVE - 0.02, PLANK, { wide: 0.33, seed });
  for (const s of [-1, 1]) {
    const side = s > 0 ? new Wall([HW, 0, 0], [0, 0, -1], D) : new Wall([-HW, 0, -D], [0, 0, 1], D);
    const z = (l) => (s > 0 ? -l : l - D);
    side.hole(2.3, 1.8, 3.7, 2.45);
    side.hole(2.55, 3.28, 3.45, 3.84);
    upright(K, side, 0.42, (l) => roofY(z(l)) - 0.01, PLANK, { wide: 0.3, seed: seed + 2 + s });
    // The shuttered light, propped open, and the louvre in the gable.
    const frame = (l0, y0, l1, y1, w) => {
      for (const [a, b] of [[[l0, y0 - w], [l0, y1 + w]], [[l1, y0 - w], [l1, y1 + w]], [[l0 - w, y0 - w / 2], [l1 + w, y0 - w / 2]], [[l0 - w, y1 + w / 2], [l1 + w, y1 + w / 2]]]) timber(K, side, a, b, w, 0.075, BEAM);
      block(K, side, l0, l1, y0 - 0.02, y0 + 0.02, -0.12, 0, shade(BEAM, 0.8), { stuff: SKIN.WOOD, skip: 'nbd' });
    };
    frame(2.3, 1.8, 3.7, 2.45, 0.1);
    timber(K, side, [3, 1.8], [3, 2.45], 0.06, 0.02, BEAM);
    for (const q of [-1, 1]) {
      const [a, b] = [3 + q * 0.73, 3 + q * 1.38];
      K.boards(side.at(Math.min(a, b), 1.76, 0.06), side.u.map((v) => v * 0.65), [0, 0.73, 0], 4, 0.04, (k) => shade(0x3f6a5e, 0.94 + (k % 2) * 0.1), { warp: 0 });
      for (const y of [1.85, 2.32]) block(K, side, Math.min(a, b) + 0.05, Math.max(a, b) - 0.05, y, y + 0.08, 0.06, 0.085, 0x2f5047, { stuff: SKIN.WOOD });
    }
    frame(2.55, 3.28, 3.45, 3.84, 0.08);
    for (let k = 0; k < 4; k++) {
      const y = 3.3 + k * 0.135;
      K.next();
      K.of(SKIN.WOOD, side.u);
      K.hexa([side.at(2.55, y + 0.09, -0.09), side.at(3.45, y + 0.09, -0.09), side.at(3.45, y, 0.02), side.at(2.55, y, 0.02), side.at(2.55, y + 0.115, -0.08), side.at(3.45, y + 0.115, -0.08), side.at(3.45, y + 0.025, 0.03), side.at(2.55, y + 0.025, 0.03)], shade(BEAM, 1.2), { skip: 'bd' });
    }
    K.of();
    // Corner posts and the rails let into the wall inside.
    K.of(SKIN.WOOD).box(s * (HW + 0.05), 0.42, -D - 0.05, s * (HW - 0.2), EAVE, -D + 0.2, POST, { grain: 'y', skip: 'nf' });
    for (const y of [0.98, 1.62]) K.box(s * (HW - 0.09), y, -D + 0.2, s * (HW - 0.2), y + 0.13, -0.2, BEAM, { grain: 'z', skip: 'nf' });
  }
  for (const y of [0.98, 2]) K.of(SKIN.WOOD).box(-HW + 0.2, y, -D + 0.09, HW - 0.2, y + 0.13, -D + 0.2, BEAM, { grain: 'x', skip: 'nf' });
  for (const x of [-4, -2, 0, 2, 4]) K.box(x - 0.09, 0.42, -D + 0.09, x + 0.09, EAVE, -D + 0.23, POST, { grain: 'y', skip: 'nf' });
  // Four front posts on stone feet, their braces, the header over them and the plate behind.
  for (const x of [-HW, -2, 2, HW]) {
    const m = Math.abs(x) === HW ? x - Math.sign(x) * 0.06 : x;
    K.of(SKIN.STONE);
    K.hexa([[m - 0.23, 0, -0.26], [m + 0.23, 0, -0.26], [m + 0.23, 0, 0.2], [m - 0.23, 0, 0.2], [m - 0.18, 0.3, -0.21], [m + 0.18, 0.3, -0.21], [m + 0.18, 0.3, 0.15], [m - 0.18, 0.3, 0.15]], RUBBLE[1], { skip: 'n' });
    K.of(SKIN.WOOD).box(m - 0.14, 0.3, -0.17, m + 0.14, 2.62, 0.11, POST, { grain: 'y', skip: 'nf' });
    for (const s of [-1, 1]) if (Math.abs(m + s) < HW) K.bar([m + s * 0.12, 1.96, -0.03], [m + s * 0.72, 2.64, -0.03], 0.13, 0.13, BEAM, { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
    K.bar([m, 1.96, -0.15], [m, 2.64, -0.72], 0.12, 0.12, BEAM, { up: [1, 0, 0], stuff: SKIN.WOOD, skip: 'nf' });
    // The truss over each bay: tie, king post and struts.
    K.of(SKIN.WOOD).box(m - 0.1, 2.66, -D + 0.1, m + 0.1, 2.88, 0.02, BEAM, { grain: 'z', skip: 'nf' });
    K.box(m - 0.09, 2.88, -D / 2 - 0.09, m + 0.09, RY - 0.3, -D / 2 + 0.09, POST, { grain: 'y', skip: 'nf' });
    for (const s of [-1, 1]) K.bar([m, 2.96, -D / 2 + s * 0.08], [m, roofY(-D / 2 + s * 1.5) - 0.12, -D / 2 + s * 1.5], 0.1, 0.1, BEAM, { up: [1, 0, 0], stuff: SKIN.WOOD, skip: 'nf' });
  }
  K.of(SKIN.WOOD).box(-HW - 0.25, 2.62, -0.2, HW + 0.25, 2.9, 0.12, shade(BEAM, 1.1), { grain: 'x' });
  K.box(-HW + 0.1, 2.8, -D + 0.08, HW - 0.1, EAVE - 0.02, -D + 0.26, BEAM, { grain: 'x', skip: 'nf' });
  K.box(-HW + 0.1, RY - 0.38, -D / 2 - 0.08, HW - 0.1, RY - 0.12, -D / 2 + 0.08, BEAM, { grain: 'x', skip: 'nf' });
  for (const s of [-1, 1]) {
    const z = -D / 2 + s * 1.5;
    K.box(-HW + 0.1, roofY(z) - 0.17, z - 0.07, HW - 0.1, roofY(z) - 0.02, z + 0.07, BEAM, { grain: 'x', skip: 'nf' });
    // Rafters the whole way up, their tails showing under the eaves.
    for (let k = 0; k <= 12; k++) {
      const x = -HW - 0.36 + k * 1.06;
      const p = (t) => [x, RY - 0.17 + (2.72 - RY) * t, -D / 2 + s * HALF * t];
      K.bar(p(0.02), p(0.985), 0.09, 0.12, shade(BEAM, 1.12), { up: UP, stuff: SKIN.WOOD, skip: 'n' });
    }
  }
  K.of();
  gableRoof(K, { ew: HALF, ey: 2.72, ry: RY, len: 13, along: 'x', cz: -D / 2, tiles: SHINGLES, tile: { stuff: SKIN.WOOD, row: 0.4, wide: 0.42, thick: 0.05, seed: seed + 9 }, wood: BEAM, rafters: 0 });
  K.of(SKIN.WOOD).box(-6.5, RY - 0.06, -D / 2 - 0.09, 6.5, RY + 0.06, -D / 2 + 0.09, BEAM, { skip: 'nf' });
  K.of();
}

function fittings(K, G, seed) {
  const both = (at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
  // Bedding deep in the stalls, a trodden way before them, thinning out into the grass.
  bedding(K, -HW + 0.2, -D + 0.2, HW - 0.2, 1.15, 0.02, {
    nx: 24, nz: 13, seed, straw: (x, z, q) => z < -0.3 && (z < -1.1 || q > 0.5), tones: [[0xdcb950, 0xd6b24b, 0xe1c05a], [0x86643f, 0x7f5e3b]],
    edge: (x, z) => (z > 0.75 ? 0.11 : z > 0.2 && Math.abs(x) > HW - 0.4 ? 0.1 : 0),
  });
  stalks(K, -HW + 0.4, -D + 0.3, HW - 0.4, 0.6, 120, { y: 0.024, seed, keep: (x, z) => { const s = ((x + 14) % 4 + 4) % 4; return z > -1 || Math.min(Math.abs(s), 4 - s) < 0.8 || z < -4.9; } });
  for (const x of [-2, 2]) {
    partition(K, x, -D + 0.2, -0.17, 0.03, 1.26);
    K.of(SKIN.WOOD).box(x - 0.11, 0, -1.27, x + 0.11, 1.5, -1.02, POST, { grain: 'y' });
    K.hexa([[x - 0.13, 1.5, -1.29], [x + 0.13, 1.5, -1.29], [x + 0.13, 1.5, -1], [x - 0.13, 1.5, -1], [x - 0.05, 1.6, -1.2], [x + 0.05, 1.6, -1.2], [x + 0.05, 1.6, -1.09], [x - 0.05, 1.6, -1.09]], BEAM);
    K.of();
  }
  // The three gates stand open.
  for (const x of [-5.63, -1.75, 2.25]) K.in([x, 0.16, 0.1], -Math.PI / 2, () => gate(K, 1.9, 0.9));
  [-4, 0, 4].forEach((x, k) => K.in([x + 1.1, 0.01, -5.1], 0, () => hayHeap(K, 0.8, 0.72, 0.6, seed + k * 5)));
  K.in([-4.5, 0.02, -5.38], 0, () => trough(K));
  [[-1, -4.1, 0.6], [3, -4.4, 2], [5.3, -0.8, 1.1]].forEach(([x, z, a], k) => K.in([x, 0.02, z], a, () => bucket(K, { r: 0.2, h: 0.38, fill: [0xd6b064, 0xc08d4e, 0xd6b064][k] })));
  K.in([-0.6, 0.78, -5.8], 0, () => hayRack(K, 1.6, 0.76, 0.5, { seed }));
  for (const x of [-2, 2]) {
    K.bar([x, 2.52, 0.06], [x, 2.52, 0.27], 0.05, 0.05, IRON_DARK, { stuff: SKIN.IRON });
    both([x, 1.95, 0.24], 0, () => lantern(K, G, { w: 0.3, h: 0.46 }));
  }
  // The names over the stalls.
  for (const [x, name, c] of [[-4, 'WOLF', 0x5d6670], [0, 'BOAR', 0x7a3f22], [4, 'CHEETAH', 0xa8741c]]) {
    const px = 0.026;
    const w = name.length * 6 * px - px;
    K.of(SKIN.WOOD).box(x - w / 2 - 0.09, 2.645, 0.12, x + w / 2 + 0.09, 2.945, 0.155, 0xe0cda4, { grain: 'x', skip: 'a' });
    for (const s of [-1, 1]) K.orb([x + s * (w / 2 + 0.05), 2.795, 0.16], 0.018, IRON_DARK, { rows: 3, sides: 5, stuff: SKIN.IRON });
    K.letters(name, LETTERS, [x - w / 2, 2.704, 0.155], [1, 0, 0], UP, px, c, { deep: 0.022 });
  }
  sign(K);
  // Bales against the right-hand wall, one thrown on top, and the fork that put it there.
  for (const [x, z, y, a, k] of [[6.88, -1.28, 0, 0.02, 1], [6.88, -0.57, 0, -0.03, 2], [7.95, -1.27, 0, 0.05, 3], [7.25, -1.08, 0.55, 0.12, 4]]) K.in([x, y, z], a, () => bale(K, { l: 1, d: 0.64, seed: seed + k, n: 7 }));
  stalks(K, 6.2, -2, 8.68, 0.3, 46, { y: 0.004, seed: seed + 1, long: 0.36 });
  K.in([8.62, 0.05, -0.28], { yaw: 0.2, pitch: -0.32, roll: 0.12 }, () => K.in([0, 1.62, 0], { roll: Math.PI }, () => pitchfork(K, 1.62)));
}

/** The gallows by the road: a gilded paw on one face of its board, a horseshoe on the other. */
function sign(K) {
  const [x, z] = [-6.78, 0.97];
  K.of(SKIN.STONE).hexa([[x - 0.2, 0, z - 0.2], [x + 0.2, 0, z - 0.2], [x + 0.2, 0, z + 0.2], [x - 0.2, 0, z + 0.2], [x - 0.15, 0.2, z - 0.15], [x + 0.15, 0.2, z - 0.15], [x + 0.15, 0.2, z + 0.15], [x - 0.15, 0.2, z + 0.15]], RUBBLE[2], { skip: 'n' });
  K.of(SKIN.WOOD).box(x - 0.09, 0.2, z - 0.09, x + 0.09, 2.78, z + 0.09, POST, { grain: 'y' });
  K.bar([x - 0.12, 2.56, z], [x + 1.6, 2.56, z], 0.13, 0.14, BEAM, { up: UP, stuff: SKIN.WOOD });
  K.bar([x + 0.06, 1.98, z], [x + 0.62, 2.52, z], 0.1, 0.1, BEAM, { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
  const c = x + 0.94;
  for (const s of [-1, 1]) K.chain([[c + s * 0.46, 2.5, z], [c + s * 0.46, 2.26, z]], 0.075, IRON_C);
  K.boards([c - 0.58, 1.54, z + 0.03], [1.16, 0, 0], [0, 0.68, 0], 3, 0.06, (k) => shade(0x7a4e2c, 0.94 + (k % 2) * 0.1), { warp: 0.002, skip: 'nf' });
  for (const s of [-1, 1]) {
    K.box(c - 0.66, 1.88 + s * 0.38 - 0.045, z - 0.055, c + 0.66, 1.88 + s * 0.38 + 0.045, z + 0.055, BEAM, { stuff: SKIN.WOOD });
    K.box(c + s * 0.6 - 0.045, 1.545, z - 0.05, c + s * 0.6 + 0.045, 2.215, z + 0.05, BEAM, { stuff: SKIN.WOOD, grain: 'y', skip: 'nf' });
  }
  const pad = (dx, dy, rx, ry, turn = 0) => K.in([c + dx, 1.86 + dy, z + 0.03], { roll: turn }, () => K.turn([0, 0, 0], 'z', [[rx, 0], [rx * 0.86, 0.022, 0xe2b443], [rx * 0.5, 0.036, 0xf0c65a], [0, 0.04, 0xf0c65a]], { sides: 10, squash: ry / rx, stuff: SKIN.BRASS }));
  pad(0, -0.12, 0.17, 0.125);
  for (const s of [-1, 1]) {
    pad(s * 0.075, 0.135, 0.052, 0.085, -s * 0.12);
    pad(s * 0.2, 0.055, 0.047, 0.075, -s * 0.45);
  }
  horseshoe(K, [c, 1.9, z - 0.045], 0.26, -1);
}

/** A horseshoe hung open end up, about `o` and facing z's `s` side. */
export function horseshoe(K, o, r, s = 1, color = 0xb7bcc4) {
  const n = 12;
  const at = (k) => Math.PI * (0.72 + (k / n) * 1.56);
  for (let k = 0; k < n; k++) {
    const p = (a, q) => [o[0] + Math.cos(a) * r * q * 0.86, o[1] + Math.sin(a) * r * q, o[2]];
    const [a, b] = [at(k), at(k + 1)];
    const z = (v, d) => [v[0], v[1], v[2] + s * d];
    K.of(SKIN.IRON, [-Math.sin(a), Math.cos(a), 0]);
    if (k % 3 === 0) K.next();
    const [i0, i1, o0, o1] = [p(a, 0.68), p(b, 0.68), p(a, 1), p(b, 1)];
    K.face([z(i0, 0.03), z(i1, 0.03), z(o1, 0.03), z(o0, 0.03)], [0, 0, s], color, { rims: [1, k === n - 1 ? 1 : 0, 1, k ? 0 : 1] });
    K.face([o0, o1, z(o1, 0.03), z(o0, 0.03)], [Math.cos(a), Math.sin(a), 0], shade(color, 0.9));
    K.face([i0, i1, z(i1, 0.03), z(i0, 0.03)], [-Math.cos(a), -Math.sin(a), 0], shade(color, 0.7));
    if (k === 0 || k === n - 1) {
      const [q, v] = k ? [i1, o1] : [i0, o0];
      K.face([q, v, z(v, 0.03), z(q, 0.03)], [0, 1, 0], shade(color, 0.95));
    }
    if (k === 1 || k === 3 || k === 8 || k === 10) {
      const m = p((a + b) / 2, 0.84);
      K.box(m[0] - 0.013, m[1] - 0.013, o[2] + s * 0.03, m[0] + 0.013, m[1] + 0.013, o[2] + s * 0.036, 0x2a2a2e, { stuff: SKIN.IRON, skip: 'a' });
    }
  }
  K.of();
}

/** The Ranger's stable as raw parts [{ geo, kind }]: its frame, floor and roof with every fitting, and the lanterns' glass. */
export function buildRangerStable(seed = 7) {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  K.footHigh = 0.5;
  G.foot = 1;
  G.vary = 0;
  barn(K, seed);
  fittings(K, G, seed);
  return pieces(K, G);
}

export { BEAM, EARTH, PLANK, POST, RUBBLE };
