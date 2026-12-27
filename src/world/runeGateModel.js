import { Joiner, SKIN, pieces } from './joinery.js';
import { ashlar, fourWalls, go, hash3, shade } from './falenstineKit.js';
import { rune } from './villageProps.js';

/**
 * The rune gate the world places, in metres, its foot at y 0 and its way through facing +z: two piers of coursed basalt on
 * a stepped plinth, bound in gold, red runes burning in framed panels, an arch of cut stones under a gold cornice, and
 * over it a shield with a ruby cut in it. The opening (2.4 to a side, springing at 5.8) stays empty for the swirl.
 */

const UP = [0, 1, 0];
const FRONT = [0, 0, 1];
const BASALT = [0x46464f, 0x54545e, 0x3b3b43, 0x5f5f69];
const DARK = 0x222227;
const GOLD = 0xd4a944;
const OLD_GOLD = 0xa67d2e;
const RED = 0xff2a1a;
const EMBER = 0xff5a2c;
const RUBY = 0xff1f2a;
/** Where the arch springs, how wide it opens, and the angles at which its stones and its cornice run in behind the shield. */
const [CY, R0, REACH, OVER] = [5.8, 2.4, 1.27, 1.35];

export function buildGateStone() {
  const [K, G] = [new Joiner(21), new Joiner(21)];
  K.footHigh = 0.8;
  G.foot = 1;
  G.vary = 0;
  plinth(K, G);
  for (const s of [-1, 1]) {
    pier(K, G, s);
    arm(K, G, s);
  }
  crest(K, G);
  const out = { solid: null, glow: null, window: null };
  for (const { geo, kind } of pieces(K, G)) out[kind] = geo;
  return out;
}

/** A course that may lean in as it rises: half width and the depths behind and before, at its foot and at its head. */
function course(K, cx, y0, y1, [w0, a0, b0], [w1, a1, b1], color, { stuff = SKIN.STONE, skip = 'n' } = {}) {
  K.next();
  K.of(stuff, [1, 0, 0]).hexa([[cx - w0, y0, a0], [cx + w0, y0, a0], [cx + w0, y0, b0], [cx - w0, y0, b0], [cx - w1, y1, a1], [cx + w1, y1, a1], [cx + w1, y1, b1], [cx - w1, y1, b1]], color, { skip });
  return K.of();
}

function plinth(K, G) {
  const back = -1;
  for (const [w, y0, y1, long, seed] of [[4.56, 0, 0.4, 1.15, 1], [4.36, 0.4, 0.8, 0.95, 2]]) {
    const walls = fourWalls(w * 2, 2.36, 0, 0, 0.18);
    for (const f of Object.values(walls)) ashlar(K, f, y0, y1 - 0.03, { row: 0.4, long, tones: BASALT.map((c) => shade(c, 0.84)), mortar: 0x1b1b1f, seed, out: 0.035, gap: 0.03 });
    course(K, 0, y1 - 0.04, y1, [w + 0.04, back - 0, 1.4], [w - 0.01, back + 0.04, 1.35], shade(BASALT[1], 0.95));
  }
  // The gold band, hollowed under its lip, then the floor of the way.
  course(K, 0, 0.8, 0.88, [4.06, back + 0.04, 1.42], [4.2, back, 1.6], OLD_GOLD, { stuff: SKIN.BRASS, skip: 'nf' });
  course(K, 0, 0.88, 1.0, [4.2, back, 1.6], [4.14, back + 0.03, 1.53], GOLD, { stuff: SKIN.BRASS });
  course(K, 0, 1.0, 1.18, [4.0, back + 0.04, 1.4], [4.0, back + 0.04, 1.4], BASALT[2]);
  const [nx, nz] = [5, 4];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const at = (a) => -1.85 + (a / nx) * 3.7 + (a > 0 && a < nx ? (hash3(a, j, 1, 740) - 0.5) * 0.2 : 0);
    const [x0, x1, z0, z1] = [at(i) + 0.012, at(i + 1) - 0.012, -0.94 + (j / nz) * 2.08 + 0.012, -0.94 + ((j + 1) / nz) * 2.08 - 0.012];
    const y = 1.196 + hash3(i, j, 2, 740) * 0.012;
    K.next();
    K.of(SKIN.STONE).face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], UP, shade(BASALT[(i * 3 + j) % 4], 0.94), { rims: [1, 1, 1, 1] });
  }
  K.of();
  // The threshold: a line of fire between two rails of gold, and runes down the step before it.
  for (const z of [1.17, 1.33]) K.box(-1.82, 1.18, z, 1.82, 1.225, z + 0.045, GOLD, { stuff: SKIN.BRASS, skip: 'n' });
  G.face([[-1.8, 1.205, 1.33], [1.8, 1.205, 1.33], [1.8, 1.205, 1.215], [-1.8, 1.205, 1.215]], UP, RED);
  for (let k = 0; k < 9; k++) rune(G, (a, b, d) => [(k - 4) * 0.86 + a, 0.47 + b, 1.425 + d], 0.24, k * 2 + 1, k % 2 ? RED : EMBER, { w: 0.2 });
}

function pier(K, G, s) {
  const c = s * 2.9;
  // Its foot, in three leaning courses with a gold roll between.
  course(K, c, 1.2, 1.52, [1.1, -1, 1.4], [1.1, -1, 1.4], shade(BASALT[0], 0.9));
  course(K, c, 1.52, 1.68, [1.1, -1, 1.4], [0.97, -0.9, 1.27], BASALT[1]);
  course(K, c, 1.68, 1.76, [1.0, -0.92, 1.3], [1.06, -0.97, 1.36], OLD_GOLD, { stuff: SKIN.BRASS });
  course(K, c, 1.76, 1.84, [1.06, -0.97, 1.36], [1.0, -0.92, 1.3], GOLD, { stuff: SKIN.BRASS });
  course(K, c, 1.84, 2.0, [0.98, -0.93, 1.28], [0.88, -0.86, 1.2], BASALT[2]);
  // The shaft, coursed, with a round shaft let into each corner.
  const walls = fourWalls(1.76, 2.06, 0, c, 0.16);
  Object.values(walls).forEach((w, k) => ashlar(K, w, 2, 4.74, { row: 0.39, long: 0.66, tones: BASALT, mortar: 0x1d1d21, seed: 5 + k + s, out: 0.03, gap: 0.03 }));
  for (const x of [-0.86, 0.86]) for (const z of [-0.84, 1.16]) {
    const [r, g] = [0.115, 0.15];
    K.turn([c + x, 0, z], 'y', [[r * 1.3, 2], [r * 1.3, 2.1, OLD_GOLD, SKIN.BRASS], [r, 2.16, GOLD, SKIN.BRASS], [r, 3.3, BASALT[3]], [g, 3.34, OLD_GOLD, SKIN.BRASS], [g, 3.42, GOLD, SKIN.BRASS], [r, 3.46, GOLD, SKIN.BRASS], [r, 4.58, BASALT[1]], [r * 1.35, 4.7, GOLD, SKIN.BRASS]], { sides: 8, stuff: SKIN.STONE });
  }
  // Three panels up its face, framed in gold, a rune burning in each; one tall panel at its back.
  const [w, h, z] = [0.52, 0.8, 1.19];
  K.box(c - w - 0.06, 2.1, z, c + w + 0.06, 2.1 + h * 3 + 0.12, z + 0.07, DARK, { stuff: SKIN.STONE, skip: 'a' });
  for (const x of [-1, 1]) K.box(c + x * (w + 0.03) - 0.05, 2.07, z + 0.02, c + x * (w + 0.03) + 0.05, 2.13 + h * 3 + 0.1, z + 0.15, GOLD, { stuff: SKIN.BRASS, grain: UP, skip: 'a' });
  for (let k = 0; k <= 3; k++) {
    const y = 2.13 + k * (h + 0.013);
    K.box(c - w, y - 0.05, z + 0.02, c + w, y + 0.05, z + 0.135, k % 3 ? OLD_GOLD : GOLD, { stuff: SKIN.BRASS, skip: 'abd' });
    for (const x of [-1, 1]) K.orb([c + x * (w + 0.03), y, z + 0.15], 0.062, shade(GOLD, 1.12), { rows: 4, sides: 7, stuff: SKIN.BRASS });
    if (k < 3) rune(G, (a, b, d) => [c + a, y + 0.13 + b, z + 0.075 + d], 0.56, k * 2 + (s > 0 ? 1 : 0), k % 2 ? EMBER : RED, { w: 0.18 });
  }
  K.box(c - 0.5, 2.3, -0.99, c + 0.5, 4.5, -0.9, DARK, { stuff: SKIN.STONE, skip: 'c' });
  for (const [x0, y0, x1, y1] of [[-0.56, 2.24, 0.56, 2.34], [-0.56, 4.46, 0.56, 4.56], [-0.56, 2.34, -0.46, 4.46], [0.46, 2.34, 0.56, 4.46]]) K.box(c + x0, y0, -1, c + x1, y1, -0.9, OLD_GOLD, { stuff: SKIN.BRASS, skip: 'c' });
  // The capital: a gold necking, a bell with leaves of gold laid up it, a slab, a gold abacus.
  course(K, c, 4.7, 4.82, [0.98, -0.94, 1.28], [1.0, -0.95, 1.31], GOLD, { stuff: SKIN.BRASS, skip: '' });
  course(K, c, 4.82, 5.3, [0.92, -0.9, 1.24], [1.16, -0.98, 1.38], BASALT[0], { skip: 'nf' });
  const leaf = (o, u, n, lean) => {
    const P = (a, y, d) => go(go(go(o, u, a), UP, y), n, d + (y / 0.48) * lean);
    K.next();
    K.of(SKIN.BRASS, UP);
    K.face([P(-0.13, 0.03, 0.02), P(0, 0.02, 0.05), P(0, 0.4, 0.07), P(-0.15, 0.26, 0.02)], go(n, u, -0.4), GOLD);
    K.face([P(0, 0.02, 0.05), P(0.13, 0.03, 0.02), P(0.15, 0.26, 0.02), P(0, 0.4, 0.07)], go(n, u, 0.4), OLD_GOLD);
    K.of();
  };
  for (const x of [-0.62, 0, 0.62]) leaf([c + x, 4.82, 1.24], [1, 0, 0], FRONT, 0.14);
  for (const zz of [-0.5, 0.17, 0.84]) for (const t of [-1, 1]) leaf([c + t * 0.92, 4.82, zz], [0, 0, -t], [t, 0, 0], 0.24);
  course(K, c, 5.3, 5.5, [1.26, -1, 1.4], [1.28, -1, 1.4], shade(BASALT[1], 0.95), { skip: '' });
  course(K, c, 5.5, 5.6, [1.2, -0.96, 1.34], [1.3, -1, 1.42], OLD_GOLD, { stuff: SKIN.BRASS, skip: 'nf' });
  course(K, c, 5.6, 5.8, [1.3, -1, 1.42], [1.24, -0.97, 1.36], GOLD, { stuff: SKIN.BRASS });
}

/** One arm of the arch, from its pier up behind the shield. */
function arm(K, G, s) {
  const P = (a, r, z) => [s * Math.cos(a) * r, CY + Math.sin(a) * r, z];
  const out = (a, h, v) => [s * Math.cos(a) * h, Math.sin(a) * h, v];
  // Cut stones, every other one standing proud with a rune in it.
  const n = 7;
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * REACH + (k ? 0.006 : 0), ((k + 1) / n) * REACH - 0.006];
    const p = k % 2 ? 0.05 : 0;
    const [z0, z1] = [-0.9 - p * 0.5, 1.16 + p];
    const c = BASALT[(k * 3 + (s > 0 ? 1 : 0)) % 4];
    K.next();
    K.of(SKIN.STONE);
    K.hexa([P(a, R0 + 0.02, z0), P(b, R0 + 0.02, z0), P(b, R0 + 0.02, z1), P(a, R0 + 0.02, z1), P(a, 3.3, z0), P(b, 3.3, z0), P(b, 3.3, z1), P(a, 3.3, z1)], c, { skip: 'f' });
    if (k % 2) {
      const m = (a + b) / 2;
      rune(G, (x, y, d) => go(P(m, 2.72 + y, z1 + 0.004 + d), [Math.sin(m), -s * Math.cos(m), 0], x), 0.42, k + (s > 0 ? 2 : 0), k % 4 === 1 ? RED : EMBER, { w: 0.18 });
    }
  }
  /** A moulding carried round the arm: `line` of [r, z, tone of the band before it, stuff]; `side` turns it to face out or back. */
  const mould = (line, steps, turn, reach = REACH) => {
    for (let i = 1; i < line.length; i++) {
      const [[r0, z0], [r1, z1, tone, stuff]] = [line[i - 1], line[i]];
      const l = Math.hypot(r1 - r0, z1 - z0);
      const [h, v] = [((z0 - z1) / l) * turn, ((r1 - r0) / l) * turn];
      for (let k = 0; k < steps; k++) {
        const [a, b] = [(k / steps) * reach, ((k + 1) / steps) * reach];
        if (k % 3 === 0) K.next();
        K.of(stuff ?? SKIN.BRASS, [-s * Math.sin((a + b) / 2), Math.cos((a + b) / 2), 0]);
        K.face([P(a, r0, z0), P(b, r0, z0), P(b, r1, z1), P(a, r1, z1)], out((a + b) / 2, h, v), tone, { rims: [0, 0, 0, 0], norms: [out(a, h, v), out(b, h, v), out(b, h, v), out(a, h, v)] });
      }
    }
    K.of();
  };
  // The gold bead round the opening with fire let into it, then the cornice, before and behind.
  mould([[R0, 1.08], [R0, 1.26, OLD_GOLD], [R0 + 0.05, 1.31, GOLD], [R0 + 0.06, 1.27, OLD_GOLD], [R0 + 0.14, 1.27, DARK, SKIN.STONE], [R0 + 0.15, 1.31, OLD_GOLD], [R0 + 0.2, 1.26, GOLD], [R0 + 0.2, 1.16, OLD_GOLD]], 9, 1);
  mould([[R0, -0.86], [R0, -0.98, OLD_GOLD], [R0 + 0.16, -0.98, OLD_GOLD], [R0 + 0.16, -0.92, OLD_GOLD]], 9, -1);
  for (let k = 0; k < 9; k++) {
    const [a, b] = [(k / 9) * REACH, ((k + 1) / 9) * REACH];
    G.face([P(a, R0 + 0.063, 1.285), P(b, R0 + 0.063, 1.285), P(b, R0 + 0.137, 1.285), P(a, R0 + 0.137, 1.285)], FRONT, k % 2 ? RED : EMBER);
  }
  mould([[3.22, 1.14], [3.22, 1.24, 0x33333a, SKIN.STONE], [3.38, 1.26, 0x4a4a53, SKIN.STONE], [3.42, 1.34, OLD_GOLD], [3.5, 1.39, GOLD], [3.6, 1.4, GOLD], [3.7, 1.32, GOLD], [3.7, 0.98, GOLD], [3.64, 0.96, OLD_GOLD]], 9, 1, OVER);
  mould([[3.22, -0.9], [3.22, -0.96, 0x33333a, SKIN.STONE], [3.4, -0.98, 0x4a4a53, SKIN.STONE], [3.44, -1, OLD_GOLD], [3.7, -0.98, GOLD], [3.7, -0.7, GOLD], [3.64, -0.68, OLD_GOLD]], 9, -1, OVER);
  // The arch's back: long slabs, and thorns of basalt tipped with gold.
  for (let k = 0; k < 9; k++) {
    const [a, b] = [(k / 9) * OVER, ((k + 1) / 9) * OVER];
    K.next();
    K.of(SKIN.STONE, FRONT).face([P(a, 3.65, 0.97), P(b, 3.65, 0.97), P(b, 3.65, -0.69), P(a, 3.65, -0.69)], out((a + b) / 2, 1, 0), BASALT[(k * 3) % 4], { rims: [1, 1, 1, 1] });
  }
  K.of();
  for (const [a, h] of [[0.26, 0.42], [0.56, 0.5], [0.86, 0.58]]) {
    const d = out(a, 1, 0);
    const o = P(a, 3.62, 0.14);
    const tip = go(go(o, d, h), UP, 0.1);
    const m = go(go(o, d, h * 0.68), UP, 0.05);
    K.bar(o, m, 0.36, 0.42, BASALT[2], { up: FRONT, to: [0.42, 0.42], stuff: SKIN.STONE, skip: 'nf' });
    K.bar(m, tip, 0.17, 0.19, GOLD, { up: FRONT, to: [0.12, 0.12], stuff: SKIN.BRASS, skip: 'n' });
  }
}

/** The shield over the arch: a gold rim, a sunk field of basalt, the ruby in its bezel. */
function crest(K, G) {
  const E = [[-0.55, 7.42], [0.55, 7.42], [1.06, 7.7], [1.2, 8.15], [1.2, 8.78], [0.66, 9.68], [0, 10], [-0.66, 9.68], [-1.2, 8.78], [-1.2, 8.15], [-1.06, 7.7]];
  const mid = [0, 8.68];
  const at = (k, q, z) => {
    const [x, y] = E[(k + E.length) % E.length];
    return [mid[0] + (x - mid[0]) * q, mid[1] + (y - mid[1]) * q, z];
  };
  const n = E.length;
  for (let k = 0; k < n; k++) {
    const [a, b] = [E[k], E[(k + 1) % n]];
    const o = [b[1] - a[1], a[0] - b[0], 0];
    const l = Math.hypot(o[0], o[1]);
    const N = [o[0] / l, o[1] / l, 0];
    const f = [b[0] - a[0], b[1] - a[1], 0];
    /** A band of the shield between two rings, each [how far out, depth]. */
    const band = ([q0, z0], [q1, z1], normal, tone, stuff = SKIN.BRASS, rims = [1, 1, 1, 1]) => {
      K.next();
      K.of(stuff, f).face([at(k, q0, z0), at(k + 1, q0, z0), at(k + 1, q1, z1), at(k, q1, z1)], normal, tone, { rims });
    };
    band([1, 1.1], [1, 1.36], N, OLD_GOLD);
    band([1, 1.36], [0.96, 1.43], [N[0], N[1], 1], GOLD);
    band([0.96, 1.43], [0.88, 1.43], FRONT, GOLD);
    band([0.88, 1.43], [0.84, 1.36], [-N[0], -N[1], 0.4], OLD_GOLD);
    band([0.97, 1.1], [0.97, -0.8], N, BASALT[(k * 3) % 4], SKIN.STONE);
    band([1, -0.8], [1, -1.05], N, OLD_GOLD);
    band([1, 1.1], [0.97, 1.1], [0, 0, -1], OLD_GOLD);
    band([1, -0.8], [0.97, -0.8], FRONT, OLD_GOLD);
    band([1, -1.05], [0.86, -1.05], [0, 0, -1], GOLD);
    band([0.86, -1.05], [0.86, -1], [-N[0], -N[1], 0], OLD_GOLD);
  }
  for (const [z, d, q] of [[1.36, 1, 0.84], [-1, -1, 0.86]]) for (let k = 0; k < n; k++) {
    K.next();
    K.of(SKIN.STONE).face([at(k, q, z), at(k + 1, q, z), [mid[0], mid[1], z]], [0, 0, d], shade(BASALT[k % 2 ? 2 : 0], 0.9), { rims: [1, 0, 0] });
  }
  K.of();
  gem(K, G, 0, 8.72, 0.6, 0.72, 1.36, 0.24);
  for (const s of [-1, 1]) {
    gem(K, G, s * 0.73, 7.98, 0.12, 0.15, 1.36, 0.12);
    // A rib of gold from the bezel to the rim on each side.
    K.bar([s * 0.36, 9.2, 1.37], [s * 0.72, 9.34, 1.37], 0.05, 0.08, OLD_GOLD, { up: FRONT, stuff: SKIN.BRASS, skip: 'nf' });
    K.bar([s * 0.34, 8.22, 1.37], [s * 0.62, 8.02, 1.37], 0.05, 0.08, OLD_GOLD, { up: FRONT, stuff: SKIN.BRASS, skip: 'nf' });
  }
  rune(G, (a, b, d) => [a, 7.6 + b, 1.362 + d], 0.24, 4, EMBER, { w: 0.2 });
}

/** A lozenge-cut stone `w` by `h` to its corners, standing `deep` off the plane z, in a gold bezel. */
function gem(K, G, x, y, w, h, z, deep) {
  const L = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const P = (k, q, d) => {
    const [a, b] = L[k % 4];
    return [x + a * w * q, y + b * h * q, z + d];
  };
  const m = (k, q, d) => {
    const [a, b] = [P(k, q, d), P(k + 1, q, d)];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + d];
  };
  const TONES = [[0xff5a5a, 0xff3a40], [0xd01020, 0xa00818], [0xa00818, 0xc41222], [0xff7a70, 0xff4a4c]];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [P(k, 1, 0), P(k + 1, 1, 0)];
    const N = [(a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y, 0.5];
    K.next();
    K.of(SKIN.BRASS);
    const t = 1 + Math.min(0.28, 0.1 / w);
    const e = deep * 0.5;
    K.face([P(k, t, e * 0.7), P(k + 1, t, e * 0.7), P(k + 1, 0.98, e), P(k, 0.98, e)], FRONT, k % 2 ? OLD_GOLD : GOLD, { rims: [1, 1, 1, 1] });
    K.face([P(k, t, 0), P(k + 1, t, 0), P(k + 1, t, e * 0.7), P(k, t, e * 0.7)], [N[0], N[1], 0], OLD_GOLD);
    // Two facets a side up to the table.
    const q = 0.46;
    G.next();
    G.of(SKIN.BARE);
    G.face([P(k, 1, e * 0.8), m(k, 1, e * 0.8), m(k, q, deep), P(k, q, deep)], N, TONES[k][0]);
    G.face([m(k, 1, e * 0.8), P(k + 1, 1, e * 0.8), P(k + 1, q, deep), m(k, q, deep)], N, TONES[k][1]);
    G.face([P(k, q, deep), P(k + 1, q, deep), [x, y, z + deep]], FRONT, [0xff8a80, RUBY, 0xff5a5a, 0xffd0c8][k]);
  }
  K.of();
}
