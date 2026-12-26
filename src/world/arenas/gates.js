import { hash3, mix, shade } from '../../engine/voxel.js';
import { SKIN } from '../joinery.js';
import { go } from '../cutKit.js';
import { Wall } from '../houseKit.js';
import { MARBLE } from '../holyCastle.js';
import { ashlar, block } from '../falenstineKit.js';
import { archRing, ashlar as laidRound, offset, pointed, pointedPath, roundPath, wallRound } from '../dwarfKit.js';
import { horn, lavaCrack, pinnacle, spike } from '../castleParts.js';
import { bent, creeper, cushion, fern, GILT, icicle, pieces, TAU, trio } from './pieceKit.js';
import { STYLE } from './stands.js';

/**
 * A team's gate: a gatehouse of laid stone standing out of the podium, a portcullis in its way, and over the way the
 * beast each coliseum is known for, its eyes in the team's own light. All of it is drawn in metres looking along +z and
 * then turned to face the fight, which a bay has at -z. The painted passage behind the bars and the deck on top are set in
 * fittings.js.
 */

const FRONT = 0.5;
const REAR = -2.25;
/** Half the gatehouse's width, and its height to the deck. */
const W = 3.5;
const TOP = 5.76;
/** Half the way's width, where its head springs, and how far the head rises. */
const WAY = 1.75;
const SPRING = 2.0;
const DARK = 0x120d12;
const UP = [0, 1, 0];
const pick = (list, a, b = 0, c = 0) => list[Math.floor(hash3(a, b, c, 951) * list.length)];
const bump = (x, y, cx, cy, rx, ry, h) => h * Math.exp(-(((x - cx) / rx) ** 2) - (((y - cy) / ry) ** 2));

/* ---------------------------------------------------- carving a face ---------------------------------------------------- */

/**
 * A carving in relief about (0, cy) on a plane at z: `edge(a)` is its outline, `rise(x, y)` how far it stands out there,
 * `color(x, y)` its tone. x is always 0 or more for `rise` and `color`: both halves of a face are alike.
 */
function relief(K, cy, z, edge, rise, color, { rings = 13, sides = 34, stuff = SKIN.STONE } = {}) {
  const at = (i, j) => { const a = (i / sides) * TAU; const r = edge(a) * (j / rings) ** 0.9; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const h = (x, y) => rise(Math.abs(x), y);
  const E = 0.012;
  const norm = ([x, y]) => { const n = [h(x - E, y) - h(x + E, y), h(x, y - E) - h(x, y + E), E * 2]; const l = Math.hypot(...n); return n.map((v) => v / l); };
  K.next();
  K.of(stuff, UP);
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const q = j ? [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] : [[0, 0], at(i, 1), at(i + 1, 1)];
    const [mx, my] = [0, 1].map((k) => q.reduce((s, p) => s + p[k] / q.length, 0));
    K.face(q.map(([x, y]) => [x, cy + y, z + h(x, y)]), [0, 0, 1], color(Math.abs(mx), my), { norms: q.map(norm), rims: q.map(() => 0) });
  }
  K.of();
}
/** Locks of a mane or a ruff: rings of [how many, from r, to r, how thick, how far out], each bending the way of the last. */
function locks(K, cy, z, rows, color, stuff, seed) {
  rows.forEach(([n, r0, r1, thick, out], q) => {
    for (let k = 0; k < n; k++) {
      const h = (i) => hash3(k, q, i, 952 + seed);
      const a = ((k + (q % 2) * 0.5) / n) * TAU + (h(1) - 0.5) * 0.12;
      const long = r1 + (h(2) - 0.5) * 0.16;
      const swing = (k % 2 ? 1 : -1) * (0.1 + h(3) * 0.08);
      const P = (t, s) => [Math.cos(a + s) * (r0 + (long - r0) * t), cy + Math.sin(a + s) * (r0 + (long - r0) * t), z + out * Math.sin((0.25 + t * 0.62) * Math.PI)];
      K.line([P(0, 0), P(0.35, swing), P(0.7, swing * 0.5), P(1, -swing * 0.8)], (t) => thick * (0.72 + Math.sin(t * Math.PI) * 0.5) * (1 - t ** 3 * 0.92), (t) => color(q, k, t), { sides: 5, stuff, ends: false });
    }
  });
}
/** A pair of eyes in the team's light, sunk in dark sockets under a brow; `tilt` draws their outer corners up. */
function eyes(K, G, x, y, z, [w, h], light, { tilt = 0.2, slit = false } = {}) {
  for (const s of [-1, 1]) {
    const ring = (k, big, out) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; const [u, v] = [Math.cos(a) * w * big, Math.sin(a) * h * big * (Math.sin(a) > 0 ? 0.8 : 1)]; return [s * (x + u), y + v + u * tilt, z + out - Math.abs(u) * 0.35]; });
    K.next();
    K.of(SKIN.DARK).face(ring(0, 1.42, 0), [0, 0, 1], DARK, { rims: Array(12).fill(0) });
    G.next();
    G.of(SKIN.BARE).face(ring(1, 1, 0.03), [0, 0, 1], light);
    G.face(ring(1, 0.5, 0.05), [0, 0, 1], mix(light, 0xffffff, 0.55));
    if (slit) { K.next(); K.of(SKIN.DARK).face([[s * x, y - h * 0.8, z + 0.07], [s * x + 0.02, y, z + 0.07], [s * x, y + h * 0.66, z + 0.07], [s * x - 0.02, y, z + 0.07]], [0, 0, 1], DARK, { rims: [0, 0, 0, 0] }); }
  }
  K.of();
}
/** Teeth: cones from (x, y) for each of `xs`, `len` long (upward when it is less than nothing). */
const teeth = (K, xs, y, z, len, r, color = 0xf2ead6) => { for (const x of xs) for (const s of x ? [-1, 1] : [1]) K.turn([s * x, y, z], [0, -Math.sign(len), 0.12], [[r, 0], [r * 0.8, Math.abs(len) * 0.45], [0, Math.abs(len)]], { sides: 6, stuff: SKIN.BONE, color }); };

const HEADS = {
  /** A lion in gold, his mane like the sun. */
  grand(K, G, light) {
    const [cy, z] = [4.86, FRONT];
    K.disc([0, cy, z + 0.02], 'z', 1.12, 0x8a5a1a, { sides: 26, stuff: SKIN.BRASS });
    locks(K, cy, z + 0.04, [[24, 0.62, 1.24, 0.1, 0.12], [20, 0.52, 1.02, 0.1, 0.24], [16, 0.44, 0.82, 0.09, 0.34]], (q, k, t) => mix([0xa8701c, 0xbf8426, 0xd49a34][q], 0xf4cc68, t * 0.7 + (k % 2) * 0.12), SKIN.BRASS, 1);
    const open = (x, y) => x < 0.2 && y < -0.33 && y > -0.5 + x * 0.3;
    relief(K, cy, z + 0.12, () => 0.64, (x, y) => {
      const t = Math.hypot(x, y) / 0.64;
      return 0.34 * Math.sqrt(Math.max(0, 1 - t * t)) + bump(x, y, 0, -0.16, 0.2, 0.3, 0.32) + bump(x, y, 0, -0.09, 0.1, 0.07, 0.09) + bump(x, y, 0.14, -0.24, 0.13, 0.1, 0.1) + bump(x, y, 0.25, 0.22, 0.17, 0.07, 0.13) + bump(x, y, 0, 0.36, 0.13, 0.2, 0.07)
        - bump(x, y, 0.25, 0.08, 0.12, 0.07, 0.14) + bump(x, y, 0.36, -0.1, 0.14, 0.12, 0.05) - bump(x, y, 0, -0.41, 0.19, 0.06, 0.26) + bump(x, y, 0, -0.56, 0.17, 0.07, 0.15) - bump(x, y, 0, -0.24, 0.02, 0.08, 0.05);
    }, (x, y) => (open(x, y) ? 0x4a1c10 : x < 0.1 && y < -0.03 && y > -0.13 ? 0x7a4a14 : mix(0xd49a32, 0xf6d27a, Math.max(0, 0.5 + y * 0.9))), { stuff: SKIN.BRASS });
    teeth(K, [0.13], cy - 0.34, z + 0.62, 0.15, 0.032);
    teeth(K, [0.1], cy - 0.51, z + 0.52, -0.09, 0.024);
    for (const s of [-1, 1]) {
      K.turn([s * 0.5, cy + 0.46, z + 0.3], [s * 0.45, 0.6, 0.66], [[0.17, 0], [0.19, 0.05], [0.13, 0.08, 0xb07a22], [0.05, 0.02, 0x7a4a14]], { sides: 10, stuff: SKIN.BRASS, color: GILT });
      for (let k = 0; k < 3; k++) K.line([[s * 0.17, cy - 0.2 - k * 0.04, z + 0.72], [s * 0.42, cy - 0.16 - k * 0.08, z + 0.6]], 0.009, 0xffe9a8, { sides: 4, stuff: SKIN.BRASS });
    }
    // A ring in his jaws, as on a great door.
    const ring = Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * TAU; return [Math.sin(a) * 0.3, cy - 0.68 + Math.cos(a) * 0.27, z + 0.52 - (1 - Math.cos(a)) * 0.05]; });
    K.line(ring, 0.042, 0xf0c860, { sides: 7, stuff: SKIN.BRASS, ends: false });
    eyes(K, G, 0.25, cy + 0.09, z + 0.47, [0.085, 0.058], light);
  },
  /** A horned thing of black iron, its mouth a furnace door. */
  crucible(K, G, light) {
    const [cy, z] = [4.86, FRONT];
    const iron = [0x55535e, 0x4a4852, 0x62606c];
    relief(K, cy, z, (a) => 0.92 - 0.12 * Math.cos(a * 2) - 0.05 * Math.sin(a), (x, y) => {
      const t = Math.min(1, Math.hypot(x / 0.8, y / 1.0));
      return 0.5 * Math.sqrt(Math.max(0, 1 - t * t)) + bump(x, y, 0.32, 0.28, 0.26, 0.09, 0.2) - bump(x, y, 0.31, 0.08, 0.17, 0.09, 0.16) + bump(x, y, 0, 0.02, 0.08, 0.26, 0.2) + bump(x, y, 0.46, -0.18, 0.16, 0.18, 0.14) - bump(x, y, 0.16, -0.5, 0.26, 0.2, 0.14);
    }, (x, y) => (y > 0.18 + x * 0.3 && y < 0.36 + x * 0.3 ? iron[2] : pick(iron, Math.floor(x * 5), Math.floor(y * 4 + 9))), { stuff: SKIN.IRON });
    // The mouth: fire behind bars in a riveted frame.
    const m = cy - 0.5;
    const heat = [0xffe08a, 0xffb03c, 0xf07018, 0xb8360a];
    for (let k = 0; k < 4; k++) { const [a, b] = [m - 0.24 + k * 0.12, m - 0.12 + k * 0.12]; const w = (y) => 0.44 - Math.max(0, y - m) * 0.5; G.next(); G.of(SKIN.BARE).face([[-w(a), a, z + 0.52], [w(a), a, z + 0.52], [w(b), b, z + 0.52], [-w(b), b, z + 0.52]], [0, 0, 1], heat[k]); }
    K.box(-0.54, m - 0.36, z, 0.54, m - 0.22, z + 0.66, iron[2], { stuff: SKIN.IRON });
    K.bar([-0.42, m + 0.27, z + 0.54], [0.42, m + 0.27, z + 0.54], 0.2, 0.12, iron[2], { stuff: SKIN.IRON });
    for (const s of [-1, 1]) K.bar([s * 0.5, m - 0.26, z + 0.52], [s * 0.4, m + 0.3, z + 0.52], 0.12, 0.2, iron[2], { stuff: SKIN.IRON, up: [0, 0, 1] });
    for (let k = -2; k <= 2; k++) K.rod([k * 0.15, m - 0.22, z + 0.6], [k * 0.135, m + 0.24, z + 0.58], 0.026, 0x2c2a32, { sides: 6, stuff: SKIN.IRON });
    for (const s of [-1, 1]) {
      horn(K, G, [[s * 0.5, cy + 0.42, z + 0.24], [s * 1.62, cy + 0.42, z + 0.42], [s * 1.3, cy + 1.5, z + 0.62]], 0.23, [0x3a3640, 0x8a8792], { hot: light, sides: 9, rings: 8, stuff: SKIN.IRON });
      K.turn([s * 0.5, cy + 0.42, z + 0.24], [s, 0.05, 0.14], [[0.3, 0], [0.32, 0.05, 0x7a7884], [0.32, 0.13, 0x7a7884], [0.24, 0.17, 0x5a5864]], { sides: 12, stuff: SKIN.IRON, color: 0x5a5864 });
      K.line(bent([s * 0.62, m + 0.06, z + 0.34], [s * 0.66, m - 0.34, z + 0.74], [s * 0.4, m + 0.12, z + 0.94], 7), (t) => 0.085 * (1 - t * 0.9), (t) => mix(0x6a6874, 0xd0d2da, t), { sides: 6, stuff: SKIN.IRON });
      for (const [x, y, d] of [[0.62, 0.12, 0.34], [0.66, -0.14, 0.34], [0.44, 0.58, 0.32], [0.18, 0.74, 0.28]]) K.orb([s * x, cy + y, z + d], [0.05, 0.05, 0.04], 0x9a98a4, { rows: 3, sides: 7, stuff: SKIN.IRON });
      for (let k = -1; k <= 1; k++) K.orb([s * 0.47, m + k * 0.18, z + 0.63], 0.034, 0xa8a6b2, { rows: 3, sides: 6, stuff: SKIN.IRON });
    }
    eyes(K, G, 0.31, cy + 0.12, z + 0.47, [0.13, 0.055], light, { tilt: 0.42 });
  },
  /** A wolf out of the snow, ears up, breath showing. */
  frostfang(K, G, light) {
    const [cy, z] = [4.78, FRONT];
    locks(K, cy, z + 0.02, [[26, 0.56, 1.16, 0.095, 0.1], [22, 0.46, 0.98, 0.09, 0.24], [16, 0.42, 0.78, 0.08, 0.34]], (q, k, t) => mix([0x7e98b4, 0xa4bcd2, 0xd2e2f0][q], 0xf4f9ff, t * 0.75), SKIN.CLOTH, 2);
    const fur = (y) => mix(0x86a0bc, 0xc6d8e8, Math.max(0, Math.min(1, 0.5 + y)));
    relief(K, cy, z + 0.12, (a) => 0.58 + 0.04 * Math.cos(a * 2), (x, y) => {
      const t = Math.min(1, Math.hypot(x, y) / 0.6);
      return 0.4 * Math.sqrt(Math.max(0, 1 - t * t)) + bump(x, y, 0.22, 0.2, 0.15, 0.06, 0.1) - bump(x, y, 0.25, 0.09, 0.11, 0.06, 0.12) + bump(x, y, 0.34, -0.12, 0.14, 0.14, 0.06) - bump(x, y, 0, 0.36, 0.03, 0.2, 0.04);
    }, (x, y) => (x > 0.26 && y < -0.02 ? 0xf2f7fc : fur(y)), { stuff: SKIN.CLOTH, rings: 10, sides: 28 });
    // The muzzle, drawn out to a black nose, and the jaw under it hanging open.
    const loft = (S, tone, stuff = SKIN.CLOTH) => {
      const n = 12;
      const P = (j, i) => { const [zz, y, rx, ry] = S[j]; const a = (i / n) * TAU; return [Math.cos(a) * rx, cy + y + Math.sin(a) * ry, z + zz]; };
      const N = (i) => { const a = (i / n) * TAU; return [Math.cos(a), Math.sin(a), 0.2]; };
      K.next();
      K.of(stuff, [0, 0, 1]);
      for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n; i++) K.face([P(j, i), P(j, i + 1), P(j + 1, i + 1), P(j + 1, i)], go(N(i), N(i + 1), 1), tone(Math.sin(((i + 0.5) / n) * TAU), j), { norms: [N(i), N(i + 1), N(i + 1), N(i)], rims: [0, 0, 0, 0] });
      const e = S.length - 1;
      K.face(Array.from({ length: n }, (_, i) => P(e, i)), [0, 0, 1], tone(0, e));
    };
    loft([[0.3, -0.02, 0.27, 0.23], [0.56, -0.07, 0.22, 0.17], [0.84, -0.12, 0.165, 0.125], [1.06, -0.13, 0.14, 0.105], [1.12, -0.13, 0.09, 0.07]], (up) => (up > 0.2 ? 0x9ab2ca : 0xf2f7fc));
    loft([[0.26, -0.3, 0.2, 0.1], [0.6, -0.39, 0.14, 0.06], [0.88, -0.42, 0.1, 0.05], [0.93, -0.42, 0.05, 0.03]], (up) => (up > 0.3 ? 0x7a3440 : 0xe2ecf6));
    K.box(-0.15, cy - 0.32, z + 0.3, 0.15, cy - 0.16, z + 0.62, 0x4a1c26, { stuff: SKIN.DARK });
    K.cloth(2, 5, (i, j) => [(i - 1) * 0.07 * (1 - j * 0.06), cy - 0.32 - (j / 5) ** 2 * 0.1, z + 0.5 + j * 0.09], () => 0xc8505c, { stuff: SKIN.LEATHER, thin: 0.02, out: UP });
    K.orb([0, cy - 0.07, z + 1.1], [0.085, 0.06, 0.06], 0x1c2430, { rows: 5, sides: 10, stuff: SKIN.LEATHER });
    teeth(K, [0.1], cy - 0.22, z + 1.0, 0.17, 0.03, 0xfafdff);
    teeth(K, [0.125, 0.14], cy - 0.22, z + 0.8, 0.08, 0.02, 0xfafdff);
    teeth(K, [0.075], cy - 0.38, z + 0.86, -0.12, 0.022, 0xfafdff);
    for (const s of [-1, 1]) {
      const [a, b, tip] = [[s * 0.18, cy + 0.42], [s * 0.54, cy + 0.26], [s * 0.6, cy + 1.02]];
      K.next();
      K.of(SKIN.CLOTH).face([[...a, z + 0.38], [...b, z + 0.3], [...tip, z + 0.2]], [0, 0, 1], 0x8ea8c2).face([[...a, z + 0.38], [...tip, z + 0.2], [s * 0.3, cy + 0.42, z + 0.02]], [-s, 0.3, 0], 0x7a94b0).face([[...b, z + 0.3], [...tip, z + 0.2], [s * 0.3, cy + 0.42, z + 0.02]], [s, 0.2, 0], 0x7a94b0);
      K.face([[s * 0.26, cy + 0.44, z + 0.385], [s * 0.48, cy + 0.34, z + 0.33], [s * 0.565, cy + 0.86, z + 0.25]], [0, 0, 1], 0x4e6078);
    }
    eyes(K, G, 0.24, cy + 0.1, z + 0.44, [0.085, 0.05], light, { tilt: 0.4 });
  },
  /** The jaguar king in jade and old gold, his feathers behind him. */
  verdant(K, G, light) {
    const [cy, z] = [4.74, FRONT];
    for (let q = -5; q <= 5; q++) {
      const a = Math.PI / 2 - q * 0.25;
      const u = [Math.cos(a), Math.sin(a)];
      const at = (r, o, d) => [u[0] * r - u[1] * o, cy + 0.1 + u[1] * r + u[0] * o, z + d];
      const long = 1.62 - Math.abs(q) * 0.045;
      const [eye, vane] = [[0xd8563c, 0xe8b43c, 0x3fb8a4][Math.abs(q) % 3], [0x2f8a4e, 0x277a5a][Math.abs(q) % 2]];
      const w = [0.09, 0.14, 0.17, 0.17, 0.12, 0.0];
      const d = 0.06 + (q % 2 ? 0.05 : 0);
      for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
        const R = (i) => 0.5 + ((long - 0.5) * i) / 5;
        K.next();
        K.of(SKIN.LEAF, [...u, 0]).face([at(R(k), 0, d + 0.05), at(R(k), s * w[k], d), at(R(k + 1), s * w[k + 1], d), at(R(k + 1), 0, d + 0.05)], [s * -u[1] * 0.4, s * u[0] * 0.4, 1], k < 3 ? shade(vane, 1 + k * 0.1) : eye, { rims: [0, 1, 0, 0] });
      }
      K.of(SKIN.BRASS).orb(at(long - 0.26, 0, d + 0.06), [0.06, 0.06, 0.03], GILT, { rows: 3, sides: 8 });
    }
    const spots = (x, y) => { const c = [[0.3, 0.32], [0.5, 0.12], [0.52, -0.14], [0.14, 0.42], [0.38, -0.34], [0.44, 0.34]]; return c.some(([u, v]) => { const d = Math.hypot(x - u, y - v); return d < 0.075 && d > 0.022; }); };
    relief(K, cy, z + 0.1, (a) => 0.68 + 0.04 * Math.cos(a * 2), (x, y) => {
      const t = Math.min(1, Math.hypot(x, y) / 0.7);
      return 0.42 * Math.sqrt(Math.max(0, 1 - t * t)) + bump(x, y, 0, -0.16, 0.24, 0.22, 0.24) + bump(x, y, 0.15, -0.22, 0.14, 0.11, 0.08) + bump(x, y, 0.28, 0.2, 0.18, 0.06, 0.1) - bump(x, y, 0.28, 0.08, 0.13, 0.08, 0.13) + bump(x, y, 0, -0.05, 0.1, 0.06, 0.08) - bump(x, y, 0, -0.43, 0.26, 0.09, 0.24) + bump(x, y, 0, -0.62, 0.2, 0.06, 0.1);
    }, (x, y) => (x < 0.24 && y < -0.34 && y > -0.53 ? 0x16201a : x < 0.1 && y < 0 && y > -0.1 ? 0xb8442e : spots(x, y) ? 0x1c4a40 : mix(0x2f8a78, 0x62d0b4, Math.max(0, Math.min(1, 0.55 + y * 0.8)))), { stuff: SKIN.MARBLE, rings: 15, sides: 38 });
    teeth(K, [0.17], cy - 0.35, z + 0.56, 0.2, 0.04);
    teeth(K, [0, 0.06], cy - 0.35, z + 0.6, 0.07, 0.024);
    teeth(K, [0.14], cy - 0.56, z + 0.5, -0.12, 0.03);
    K.cloth(2, 5, (i, j) => [(i - 1) * 0.09, cy - 0.48 - j * 0.07 - (j / 5) ** 2 * 0.06, z + 0.5 + Math.sin((j / 5) * Math.PI) * 0.14], () => 0xc8503a, { stuff: SKIN.LEATHER, thin: 0.03, out: [0, 0, 1] });
    // The band across his brow, stones set in it, and a spool in each ear.
    for (let k = -4; k <= 4; k++) {
      const x = (i) => i * 0.155;
      const d = (i) => z + 0.5 - (i / 4.5) ** 2 * 0.28;
      K.next();
      K.of(SKIN.BRASS).hexa([[x(k - 0.5), cy + 0.36, d(k - 0.5) - 0.2], [x(k + 0.5), cy + 0.36, d(k + 0.5) - 0.2], [x(k + 0.5), cy + 0.36, d(k + 0.5)], [x(k - 0.5), cy + 0.36, d(k - 0.5)], [x(k - 0.5) * 1.04, cy + 0.58, d(k - 0.5) - 0.2], [x(k + 0.5) * 1.04, cy + 0.58, d(k + 0.5) - 0.2], [x(k + 0.5) * 1.04, cy + 0.58, d(k + 0.5) + 0.03], [x(k - 0.5) * 1.04, cy + 0.58, d(k - 0.5) + 0.03]], GILT);
      K.of(SKIN.MARBLE).orb([x(k), cy + 0.47, d(k) + 0.02], [0.05, 0.065, 0.04], k % 2 ? 0x3fb8a4 : 0xc8503a, { rows: 4, sides: 8 });
    }
    for (const s of [-1, 1]) {
      K.turn([s * 0.74, cy - 0.02, z + 0.14], 'z', [[0.22, 0, GILT], [0.23, 0.12, GILT], [0.17, 0.16, 0xf0cc60], [0.15, 0.13, 0x3fae94, SKIN.MARBLE], [0.05, 0.2, 0x56c8ac, SKIN.MARBLE], [0, 0.22, 0x56c8ac, SKIN.MARBLE]], { sides: 14, stuff: SKIN.BRASS, color: GILT });
      for (let k = 0; k < 3; k++) K.turn([s * (0.66 + k * 0.08), cy - 0.24, z + 0.2], [0, -1, 0], [[0.02, 0], [0.03, 0.2], [0.045, 0.24, 0x3fae94, SKIN.MARBLE], [0, 0.32, 0x3fae94, SKIN.MARBLE]], { sides: 6, stuff: SKIN.BRASS, color: GILT });
    }
    eyes(K, G, 0.28, cy + 0.08, z + 0.45, [0.11, 0.07], light, { tilt: 0.15, slit: true });
  },
  /** A ram's skull as big as a man, its horns curled right round. */
  gravehollow(K, G, light) {
    const [cy, z] = [4.84, FRONT];
    const bone = (x, y) => mix(0xb4aa90, 0xeee6d0, Math.max(0, Math.min(1, 0.62 + y * 0.6 - x * 0.2)));
    // From the crown to the nose: how wide it is at each height, and how far out.
    const wide = (y) => (y > 0.1 ? 0.52 * Math.sqrt(Math.max(0, 1 - ((y - 0.1) / 0.58) ** 2)) : y > -0.28 ? 0.52 - (0.1 - y) * 0.62 : Math.max(0.17, 0.284 - (-0.28 - y) * 0.2));
    relief(K, cy, z, (a) => {
      // Where a ray from the middle leaves the outline.
      let r = 0.1;
      while (r < 1.1 && Math.abs(Math.cos(a) * r) < wide(Math.sin(a) * r) && Math.sin(a) * r > -0.94 && Math.sin(a) * r < 0.67) r += 0.01;
      return r;
    }, (x, y) => {
      const t = Math.min(1, x / Math.max(0.05, wide(y)));
      return (0.44 + (y < -0.2 ? (-0.2 - y) * 0.2 : 0)) * Math.sqrt(Math.max(0, 1 - t * t * 0.86)) * (y > 0.45 ? Math.max(0.1, 1 - ((y - 0.45) / 0.3) ** 2) : 1) + bump(x, y, 0.3, 0.24, 0.2, 0.07, 0.1) - bump(x, y, 0.3, 0.06, 0.13, 0.11, 0.2) - bump(x, y, 0.08, -0.72, 0.045, 0.12, 0.16);
    }, (x, y) => ((x - 0.08) ** 2 / 0.0022 + (y + 0.72) ** 2 / 0.014 < 1 ? 0x241c22 : bone(x, y)), { rings: 16, sides: 40, stuff: SKIN.BONE });
    K.line([[0.05, cy + 0.56, z + 0.4], [-0.03, cy + 0.42, z + 0.47], [0.06, cy + 0.28, z + 0.46], [-0.02, cy + 0.14, z + 0.47]], 0.014, 0x3a3038, { sides: 4, stuff: SKIN.DARK });
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) K.box(s * (0.03 + k * 0.055) - 0.022, cy - 1.0 + k * 0.014, z + 0.42 - k * 0.05, s * (0.03 + k * 0.055) + 0.022, cy - 0.88, z + 0.5 - k * 0.05, 0xe6ddc4, { stuff: SKIN.BONE });
    for (const s of [-1, 1]) {
      const n = 26;
      const P = (t) => { const a = 1.35 - t * 5.5; const r = 0.62 - t * 0.38; return [s * (0.92 + Math.cos(a) * -0.0 + Math.sin(a + 1.75) * -r * 0.92 + 0.08), cy + 0.28 + Math.cos(a + 1.75) * -r, z + 0.22 + t * 0.5]; };
      K.line(Array.from({ length: n + 1 }, (_, k) => P(k / n)), (t) => 0.23 * (1 - t) ** 0.62 * (1 + Math.max(0, Math.sin(t * 15 * TAU)) * 0.13) + 0.012, (t) => (Math.sin(t * 15 * TAU) > 0 ? mix(0x8a7c68, 0xb4a68c, t) : mix(0x5e5446, 0x867a66, t)), { sides: 8, stuff: SKIN.BONE });
    }
    eyes(K, G, 0.3, cy + 0.06, z + 0.36, [0.12, 0.1], light, { tilt: 0.12 });
  },
};

/* ---------------------------------------------------- the gatehouse ---------------------------------------------------- */

/** Each gate's way: a round head or a pointed one, and the orders of dressed stone round it: [how wide, how far out, colour, stuff]. */
const WAYS = {
  grand: { point: false, orders: (S) => [[0.1, 0.1, GILT, SKIN.BRASS], [0.36, 0.2, MARBLE, SKIN.MARBLE], [0.08, 0.14, GILT, SKIN.BRASS]] },
  crucible: { point: true, orders: (S) => [[0.14, 0.12, 0x5b5964, SKIN.IRON], [0.32, 0.22, S.trims, SKIN.IRON]] },
  frostfang: { point: false, orders: (S) => [[0.12, 0.1, 0xd6ecf8, SKIN.ICE], [0.38, 0.22, [0x9ad4f0, 0xb8e2f6, 0x82c6ea], SKIN.ICE]] },
  verdant: { point: false, orders: (S) => [[0.12, 0.1, S.metal, SKIN.MARBLE], [0.4, 0.22, S.trims, SKIN.STONE]] },
  gravehollow: { point: true, orders: (S) => [[0.13, 0.08, S.trims[1], SKIN.STONE], [0.14, 0.16, S.trims[0], SKIN.STONE], [0.2, 0.26, S.trims, SKIN.STONE]] },
};

function gatehouse(K, G, id, S) {
  const { point, orders } = WAYS[id];
  const rise = 1.75;
  const path = point ? pointedPath(WAY, SPRING, rise, { jamb: 5, n: 8 }) : roundPath(WAY, SPRING, { jamb: 5, n: 14 });
  const wide = (y, more = 0) => (y <= SPRING ? WAY + more : point ? pointed(WAY + more, y - SPRING, rise + more) : Math.sqrt(Math.max(0, (WAY + more) ** 2 - (y - SPRING) ** 2)));
  const o = orders(S);
  const band = o.reduce((s, q) => s + q[0], 0);
  // The front, laid round the way.
  K.in([0, 0, FRONT], 0, () => {
    wallRound(K, path, -W, W, 0, TOP - 0.2, 0, S.mortar, { stuff: S.stuff ?? SKIN.STONE });
    const reach = band * 0.6;
    laidRound(K, new Wall([-W, 0, 0], [1, 0, 0], W * 2), 0, TOP - 0.2, S.tones, { row: 0.5, long: 1.05, out: 0.03, seed: 7, stuff: S.stuff ?? SKIN.STONE, arch: (y) => (y > SPRING + rise + reach * 0.85 ? -1 : wide(y, reach)) });
    let r = 0;
    for (const [t, out, color, stuff] of o) { archRing(K, r ? offset(path, r) : path, t, -0.3, out, color, { stuff, proud: Array.isArray(color) ? 0.03 : 0 }); r += t; }
    if (id !== 'gravehollow') K.hexa([[-0.2, SPRING + rise - 0.06, 0], [0.2, SPRING + rise - 0.06, 0], [0.2, SPRING + rise - 0.06, 0.32], [-0.2, SPRING + rise - 0.06, 0.32], [-0.3, SPRING + rise + band + 0.06, 0], [0.3, SPRING + rise + band + 0.06, 0], [0.3, SPRING + rise + band + 0.06, 0.34], [-0.3, SPRING + rise + band + 0.06, 0.34]], S.trim, { stuff: S.trimStuff });
    // Its foot.
    for (const s of [-1, 1]) for (const [a, b] of [[WAY + band + 0.02, 2.86], [2.88, W]]) K.box(s * a, 0, 0, s * b, 0.46, 0.13, shade(S.trims[1], 0.9), { stuff: S.trimStuff, skip: 'n' });
  });
  // The way through it: jambs and vault, back to the painted dark.
  K.of(S.stuff ?? SKIN.STONE, [0, 0, 1]);
  for (let k = 0; k < path.length - 1; k++) {
    const [a, b] = [path[k], path[k + 1]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let q = 0; q < 2; q++) {
      const s = (i) => FRONT + ((-0.97 - FRONT) * (i === 0 ? 0 : i === 2 ? 2 : 1 + (k % 2 ? 0.25 : -0.25))) / 2;
      K.next();
      K.face([[...a, s(q)], [...a, s(q + 1)], [...b, s(q + 1)], [...b, s(q)]], [-m[0], m[1] > SPRING ? 1 - m[1] : 0, 0], shade(pick(S.tones, k, q), 0.72), { rims: [1, 1, 1, 1], tones: q ? [0.7, 0.45, 0.45, 0.7] : [1, 0.7, 0.7, 1] });
    }
  }
  // The portcullis, down: bars and straps, a stud at every crossing, points in the sand.
  const n = 9;
  for (let k = 1; k < n; k++) {
    const x = -WAY + (WAY * 2 * k) / n;
    let top = SPRING;
    while (top < SPRING + rise && wide(top) > Math.abs(x)) top += 0.02;
    K.bar([x, 0.24, 0.04], [x, top, 0.04], 0.09, 0.09, 0x4a4d57, { stuff: SKIN.IRON, skip: 'nf', up: [0, 0, 1] });
    K.bar([x, 0.24, 0.04], [x, 0.0, 0.04], 0.13, 0.13, 0x8d939e, { stuff: SKIN.IRON, skip: 'nf', to: [0.1, 0.1], up: [0, 0, 1] });
    for (let y = 0.5; y < top - 0.1; y += 0.52) K.orb([x, y, 0.14], [0.05, 0.05, 0.035], 0x9a9eaa, { rows: 3, sides: 6, stuff: SKIN.IRON });
  }
  for (let y = 0.5; y < SPRING + rise - 0.2; y += 0.52) K.bar([-wide(y), y, 0.09], [wide(y), y, 0.09], 0.09, 0.09, 0x565a65, { stuff: SKIN.IRON, skip: 'nf' });
  // Its sides and its back, where the stands leave them open, and what the deck does not cover.
  ashlar(K, new Wall([W, 0, FRONT], [0, 0, -1], FRONT - REAR), 0, TOP - 0.2, { tones: S.tones, mortar: S.mortar, seed: 8, row: 0.5, long: 1.05, stuff: S.stuff });
  ashlar(K, new Wall([-W, 0, REAR], [0, 0, 1], FRONT - REAR), 0, TOP - 0.2, { tones: S.tones, mortar: S.mortar, seed: 9, row: 0.5, long: 1.05, stuff: S.stuff });
  ashlar(K, new Wall([W, 0, REAR], [-1, 0, 0], W * 2), 3.4, TOP - 0.2, { tones: S.tones, mortar: S.mortar, seed: 10, row: 0.5, long: 1.05, stuff: S.stuff });
  K.box(-W - 0.1, TOP - 0.24, REAR - 0.1, W + 0.1, TOP, FRONT + 0.12, S.trims[2], { stuff: S.trimStuff });
  const front = new Wall([-W, 0, FRONT], [1, 0, 0], W * 2);
  for (let k = 0; k < 24; k++) block(K, front, k * 0.2917 + 0.05, k * 0.2917 + 0.21, TOP - 0.36, TOP - 0.2, 0, 0.1, id === 'grand' ? GILT : S.metal, { skip: 'an', stuff: id === 'grand' ? SKIN.BRASS : S.metalStuff });
}

/** The battlement, and a turret at either end of the front: each coliseum's own. */
function battlement(K, G, id, S) {
  const tones = S.tones.map((c) => shade(c, 1.06));
  for (const s of [-1, 1]) {
    const [x, z] = [s * 3.7, 0.32];
    const shaft = (r, y0, y1) => K.turn([x, 0, z], 'y', [[r + 0.08, y0], [r + 0.08, y0 + 0.42, S.trims[1], S.trimStuff], [r, y0 + 0.5, S.trims[0], S.trimStuff], ...Array.from({ length: 5 }, (_, k) => [r, y0 + 0.5 + ((y1 - y0 - 0.5) * (k + 1)) / 5, pick(tones, k, 3, s)])], { sides: 8, spin: 0.0625, smooth: false, stuff: S.stuff ?? SKIN.STONE, color: S.trims[1] });
    if (id === 'grand') {
      K.turn([x, 0, z], 'y', [[0.42, 0], [0.42, 0.3], [0.34, 0.4, MARBLE[1]], [0.31, 0.5, MARBLE[0]], [0.28, 4.7, MARBLE[0]], [0.33, 4.76, GILT, SKIN.BRASS], [0.3, 4.84, GILT, SKIN.BRASS], [0.44, 5.24, MARBLE[3]], [0.48, 5.3, MARBLE[3]], [0.48, 5.46, MARBLE[0]], [0.4, 5.5, MARBLE[0]], [0.4, 6.2, MARBLE[1]], [0.5, 6.28, MARBLE[3]], [0.5, 6.4, MARBLE[3]], [0.16, 6.56, GILT, SKIN.BRASS]], { sides: 16, stuff: SKIN.MARBLE, color: MARBLE[2] });
      K.orb([x, 6.78, z], 0.25, GILT, { rows: 8, sides: 12, stuff: SKIN.BRASS });
      spike(K, [x, 6.98, z], 0.34, 0.05, { iron: GILT });
    } else if (id === 'crucible') {
      shaft(0.38, 0, 6.2);
      for (const y of [1.6, 3.3, 5.0]) K.turn([x, y, z], 'y', [[0.38, 0], [0.46, 0.02], [0.46, 0.24, 0x5b5964], [0.38, 0.26]], { sides: 12, stuff: SKIN.IRON, color: 0x6a6873 });
      K.turn([x, 6.2, z], 'y', [[0.42, 0], [0.54, 0.08], [0.54, 0.26, 0x5b5964], [0.4, 0.3]], { sides: 12, stuff: SKIN.IRON, color: 0x5b5964 });
      spike(K, [x, 6.46, z], 1.1, 0.26);
      for (let k = 0; k < 4; k++) spike(K, [x + Math.cos(k * 1.57 + 0.78) * 0.44, 6.34, z + Math.sin(k * 1.57 + 0.78) * 0.44], 0.5, 0.07, { dir: [Math.cos(k * 1.57 + 0.78) * 0.5, 1, Math.sin(k * 1.57 + 0.78) * 0.5] });
    } else if (id === 'frostfang') {
      for (const [dx, dz, h, r] of [[0, 0, 7.5, 0.42], [s * 0.3, 0.24, 5.0, 0.26], [-s * 0.26, 0.3, 3.4, 0.22], [s * 0.1, -0.4, 6.2, 0.26]]) icicle(K, [x + dx, -0.2, z + dz], [dx * 0.05 + 0.006, 1, dz * 0.05], h, r, { deep: 0x5aa6d2, pale: 0xe2f6ff, turn: h });
      K.mound(x, z + 0.1, [0.8, 0.62], 0.34, [0xe4eef9, 0xd2e2f2], { rings: 3, sides: 9, seed: s + 3 });
    } else if (id === 'verdant') {
      for (let q = 0; q < 10; q++) K.box(x - 0.4 + hash3(q, 1, s, 953) * 0.05, q * 0.62 + 0.006, z - 0.4, x + 0.4 - hash3(q, 2, s, 953) * 0.05, (q + 1) * 0.62 - 0.006, z + 0.4 - hash3(q, 3, s, 953) * 0.05, q === 4 || q === 8 ? S.metal : pick(S.tones, q, s, 1), { stuff: q === 4 || q === 8 ? SKIN.MARBLE : SKIN.STONE });
      cushion(K, [x, 6.19, z], [0.44, 0.42], 0.2, 5 + s);
      fern(K, [x, 6.3, z], 0.7, 7, s + 2);
      creeper(K, [x + 0.1, 6.2, z + 0.43], [0, 0, 1], 3.6, { seed: 4 + s, flower: 0xff7ab0, size: 0.17 });
    } else {
      shaft(0.4, 0, 6.0);
      for (const y of [2.0, 4.0]) K.turn([x, y, z], 'y', [[0.4, 0], [0.48, 0.05], [0.48, 0.16, S.trims[0]], [0.4, 0.22]], { sides: 8, spin: 0.0625, smooth: false, stuff: SKIN.STONE, color: S.trims[0] });
      pinnacle(K, [x, 6.0, z], 1.9, 0.3, tones, { trim: S.trims[0], band: SKIN.STONE });
    }
  }
  const mid = FRONT - 0.2;
  for (let q = -3; q <= 3; q++) {
    const x = q * 0.94;
    if (id === 'gravehollow') {
      K.box(x - 0.3, TOP, mid - 0.2, x + 0.3, TOP + 0.36, mid + 0.24, pick(S.tones, q, 4), { stuff: SKIN.STONE, skip: 'n' });
      K.next();
      K.of(SKIN.STONE).hexa([[x - 0.35, TOP + 0.36, mid - 0.26], [x + 0.35, TOP + 0.36, mid - 0.26], [x + 0.35, TOP + 0.36, mid + 0.3], [x - 0.35, TOP + 0.36, mid + 0.3], [x - 0.02, TOP + 0.86, mid - 0.2], [x + 0.02, TOP + 0.86, mid - 0.2], [x + 0.02, TOP + 0.86, mid + 0.24], [x - 0.02, TOP + 0.86, mid + 0.24]], pick(S.trims, q, 5), { skip: 'n' });
    } else if (id === 'frostfang') {
      K.box(x - 0.31, TOP, mid - 0.24, x + 0.31, TOP + 0.5, mid + 0.26, pick(S.tones, q, 4), { stuff: SKIN.ICE, skip: 'n' });
      K.mound(x, mid, [0.42, 0.38], 0.24, [0xecf4fb, 0xdce9f5], { y: TOP + 0.48, rings: 3, sides: 9, seed: q + 9 });
    } else {
      K.box(x - 0.3, TOP, mid - 0.24, x + 0.3, TOP + 0.46, mid + 0.26, pick(S.tones, q, 4), { stuff: SKIN.STONE, skip: 'n' });
      if (id === 'verdant' && q % 3 === 1) continue;
      K.box(x - 0.36, TOP + 0.46, mid - 0.3, x + 0.36, TOP + 0.6, mid + 0.32, pick(S.trims, q, 5), { stuff: S.trimStuff });
      if (id === 'crucible') spike(K, [x, TOP + 0.6, mid], 0.55, 0.09);
      if (id === 'verdant') cushion(K, [x, TOP + 0.59, mid], [0.34, 0.3], 0.13, q + 5);
    }
  }
  if (id === 'frostfang') for (let k = 0; k < 26; k++) {
    // Icicles off the cornice and round the head of the way.
    const h = (i) => hash3(k, i, 3, 954);
    const x = -3.2 + k * 0.256;
    icicle(K, [x, TOP - 0.2, FRONT + 0.1], [0, -1, 0], 0.22 + h(1) * 0.5, 0.05, { deep: 0x9ad4f0, pale: 0xe6f8ff, sides: 4 });
    const a = ((k + 0.5) / 26) * Math.PI;
    if (k % 2) icicle(K, [Math.cos(a) * WAY, SPRING + Math.sin(a) * WAY + 0.03, FRONT + 0.06], [0, -1, 0], 0.16 + h(2) * 0.34, 0.04, { deep: 0x9ad4f0, pale: 0xe6f8ff, sides: 4 });
  }
  if (id === 'frostfang') for (const s of [-1, 1]) K.line(bent([s * 2.42, 0, 0.72], [s * 3.1, 2.6, 1.3], [s * 1.5, 4.0, 1.24], 14), (t) => 0.2 * (1 - t ** 2 * 0.92), (t) => mix(0xb8a888, 0xf4ecd8, t), { sides: 9, stuff: SKIN.BONE });
  if (id === 'crucible') {
    const f = new Wall([-W, 0, FRONT], [1, 0, 0], W * 2);
    lavaCrack(K, G, f, 0.86, 4.2, 1.1, 5, { w: 0.08 });
    lavaCrack(K, G, f, W * 2 - 0.8, 0.6, 1.5, 11, { w: 0.07 });
  }
  if (id === 'verdant') for (let k = 0; k < 9; k++) {
    const x = -3.1 + k * 0.78;
    if (Math.abs(x) < 1.1) continue;
    creeper(K, [x, TOP - 0.05, FRONT + 0.13], [0, 0, 1], 0.7 + hash3(k, 1, 2, 955) * 1.9, { seed: k + 2, flower: k % 3 ? null : 0xffd24a, size: 0.17 });
  }
}

/** The front of a gate of coliseum `id`, its beast's eyes burning in `light`. */
export function gateFront(id, light) {
  const J = trio(31 + id.length);
  const [K, G] = J;
  const S = STYLE[id];
  K.in([0, 0, 0], Math.PI, () => G.in([0, 0, 0], Math.PI, () => {
    gatehouse(K, G, id, S);
    battlement(K, G, id, S);
    HEADS[id](K, G, light);
  }));
  return { parts: () => pieces(...J) };
}

/* ---------------------------------------------------- the lords' awning ---------------------------------------------------- */

/** The awning over the lords' seats: cloth in stripes sagging between gilded ribs, a scalloped hem, a crown on the front. */
export function awning(cloth) {
  const J = trio(17);
  const [K] = J;
  const [hw, hd] = [3.5, 2.4];
  const n = 14;
  const ridge = (x) => 1.5 - (Math.abs(x) / hw) ** 1.7 * 0.92;
  const at = (i, j, m = 8) => { const [x, z] = [-hw + (i / n) * hw * 2, -hd + (j / m) * hd * 2]; return [x, ridge(x) - Math.sin((j / m) * Math.PI) * 0.14 - (i % 2 ? 0.025 : 0), z]; };
  const tone = (i) => (i % 2 ? 0xf2e6c8 : shade(cloth, 1.08));
  K.cloth(n, 8, at, (i, j) => shade(tone(i), 0.96 + hash3(i, j, 1, 956) * 0.07), { stuff: SKIN.CLOTH, thin: 0.03, out: UP, back: 0.6 });
  // The hem: a tongue under every stripe, bound in gold, a tassel between each two.
  const tongue = (p, q, c, out) => {
    const m = go(p, go(q, p, -1), 0.5);
    const foot = (v, d, e) => [v[0] + out[0] * e, v[1] - d, v[2] + out[2] * e];
    const shape = (d, e) => [foot(p, -0.01, e), foot(q, -0.01, e), foot(q, d * 0.62, e), foot(go(m, go(q, m, -1), 0.5), d * 0.9, e), foot(m, d, e), foot(go(m, go(p, m, -1), 0.5), d * 0.9, e), foot(p, d * 0.62, e)];
    K.next();
    K.of(SKIN.CLOTH).face(shape(0.5, 0.01), out, GILT).face(shape(0.44, 0.02), out, c).face(shape(0.5, -0.01), out.map((v) => -v), shade(c, 0.6));
    K.turn(foot(p, 0.3, 0.02), [0, -1, 0], [[0.03, 0], [0.04, 0.03], [0.02, 0.06], [0.045, 0.2]], { sides: 6, stuff: SKIN.CLOTH, color: 0xe8bd52 });
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) tongue(at(i, s < 0 ? 0 : 8), at(i + 1, s < 0 ? 0 : 8), tone(i), [0, 0, s]);
    for (let j = 0; j < 8; j++) tongue(at(s < 0 ? 0 : n, j), at(s < 0 ? 0 : n, j + 1), j % 2 ? 0xf2e6c8 : shade(cloth, 1.08), [s, 0, 0]);
    K.line(Array.from({ length: n + 1 }, (_, i) => go(at(i, s < 0 ? 0 : 8), UP, 0.02)), 0.05, GILT, { sides: 6, stuff: SKIN.BRASS });
    for (const e of [-1, 1]) {
      const p = [s * hw, ridge(hw), e * hd];
      K.turn(p, 'y', [[0.08, -0.12], [0.1, 0.05], [0.06, 0.12], [0.15, 0.26], [0.13, 0.4], [0.03, 0.5], [0, 0.66]], { sides: 10, stuff: SKIN.BRASS, color: GILT });
    }
  }
  // A crown on the front of the ridge, stones in its band.
  const c = [0, ridge(0) + 0.04, -hd + 0.12];
  K.turn(c, 'y', [[0.42, 0], [0.45, 0.04], [0.43, 0.2], [0.46, 0.24]], { sides: 18, stuff: SKIN.BRASS, color: GILT });
  K.turn(c, 'y', [[0.4, 0.2, 0x8a1c26], [0.34, 0.4, 0x8a1c26], [0, 0.52, 0xa02830]], { sides: 14, stuff: SKIN.CLOTH, color: 0x8a1c26 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const [x, z] = [c[0] + Math.cos(a) * 0.45, c[2] + Math.sin(a) * 0.45];
    K.turn([x, c[1] + 0.2, z], [Math.cos(a) * 0.16, 1, Math.sin(a) * 0.16], [[0.1, 0], [0.06, 0.14], [0.09, 0.22], [0, 0.36]], { sides: 6, squash: 0.5, stuff: SKIN.BRASS, color: 0xf0cc60 });
    K.orb([x, c[1] + 0.59, z], 0.045, 0xfdf6e4, { rows: 4, sides: 7, stuff: SKIN.MARBLE });
    K.orb([c[0] + Math.cos(a + 0.4) * 0.45, c[1] + 0.12, c[2] + Math.sin(a + 0.4) * 0.45], 0.05, k % 2 ? 0xd8324a : 0x3a7ae0, { rows: 4, sides: 7, stuff: SKIN.ICE });
  }
  return { parts: () => pieces(...J) };
}
