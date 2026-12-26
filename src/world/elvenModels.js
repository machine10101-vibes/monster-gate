import { hash3, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { go } from './cutKit.js';
import * as E from './elvenKit.js';

/**
 * Silverleaf, the elven village on the western peninsula: eight-sided houses of white marble held in limbs of living wood
 * under swept, leaf-tiled roofs, a great hall with a colonnade and a long upturned roof, a slender watchtower, the glowing
 * moonwell, an arched gate, a low silver-capped wall, lanterns, benches, flower planters and two memorial spires for the
 * founders. Built with elvenKit.js.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const { MARBLE, MARBLE_DK, SILVER, SILVER_DK, GOLD, LEAF, FLOWERS, LAMP, MOON, MOON_HI, GLASS } = E;
const M = SKIN.MARBLE;

const bench2 = (seed) => {
  const [K, G] = [new Joiner(seed), new Joiner(seed + 500)];
  K.vary = 0.035;
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};
const ring = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
/** A turned ring of eight flats whose corners stand over the houses' ribs. */
const EIGHT = { sides: 8, spin: 1 / 16, smooth: false, stuff: M };
const C8 = Math.cos(Math.PI / 8);

/** Round house: stepped plinth, eight marble walls with lancet windows, living ribs, a swept roof. Two storeys when tall. */
function house(seed, tall) {
  const [K, G] = bench2(seed);
  const [r, y0] = [1.8, 0.375];
  const top = tall ? 4.75 : 2.75;
  const half = r * Math.tan(Math.PI / 8);
  const out = r / C8;
  K.turn([0, 0, 0], 'y', [[2.375, 0], [2.375, 0.2, MARBLE_DK[0]], [2.33, 0.25, MARBLE_DK[2]], [2.17, 0.25, MARBLE_DK[2]], [2.17, 0.375, MARBLE[1]], [1.7, 0.375, MARBLE[0]]], { sides: 24, smooth: false, stuff: M });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    E.facing(K, G, a, r, 0, () => {
      const p = { y0, y1: tall ? 2.4 : top, h0: half, stone: MARBLE[k % 3] };
      if (k === 2) E.pierced(K, G, { ...p, w: 0.4, sill: y0, spring: y0 + 0.96, top: y0 + 1.68, door: true, deep: 0.2, trim: 0.09, proud: 0.09, ledge: false });
      else if (k % 2) E.pierced(K, G, { ...p, w: 0.27, sill: 1.0, spring: 1.7, top: 2.3 });
      else E.panel(K, { ...p, inlay: 1.6 });
      if (tall) {
        const q = { y0: 2.4, y1: top, h0: half, stone: MARBLE[(k + 1) % 3] };
        if (k % 2) E.panel(K, q);
        else E.pierced(K, G, { ...q, w: 0.26, sill: 3.0, spring: 3.68, top: 4.3 });
      }
    });
    // A limb of living wood up each corner, spreading its roots on the plinth and its head under the eave.
    const b = a + TAU / 16;
    E.limb(K, [ring(b, out + 0.24, 0.36), ring(b, out + 0.05, 0.62), ring(b, out + 0.02, top - 0.95), ring(b, out + 0.12, top - 0.5), ring(b, out + 0.62, top - 0.02)], 0.095, 0.04, k, { sides: 5 });
    for (const s of [-1, 1]) E.limb(K, [ring(b, out + 0.03, top - 0.8), ring(b + s * 0.16, out + 0.03, top - 0.3), ring(b + s * 0.26, out + 0.42, top)], 0.04, 0.022, k + 1, { sides: 3 });
  }
  const o8 = out + 0.05;
  K.turn([0, 0, 0], 'y', [[out, top - 0.16], [o8, top - 0.12, SILVER_DK], [o8, top - 0.02, SILVER], [out, top, SILVER]], { ...EIGHT, stuff: E.BRIGHT });
  if (tall) K.turn([0, 0, 0], 'y', [[out, 2.34], [o8, 2.38, SILVER_DK], [o8, 2.46, SILVER], [out, 2.5, SILVER]], { ...EIGHT, stuff: E.BRIGHT });
  // Steps up to the door, a leaf of silver over it.
  K.box(-0.62, 0, 2.1, 0.62, 0.25, 2.52, MARBLE[1], { stuff: M, skip: 'n' });
  K.box(-0.74, 0, 2.5, 0.74, 0.125, 2.76, MARBLE[3], { stuff: M, skip: 'n' });
  for (const s of [-1, 0, 1]) E.leaf(K, [s * 0.04, y0 + 1.76, r + 0.08], [s * 0.7, 1, 0.15], s ? 0.24 : 0.34, 0.13, s ? SILVER : GOLD, { stuff: E.BRIGHT });
  // Slim lamps to each side of the door.
  for (const s of [-1, 1]) {
    const p = [s * 0.62, y0 + 1.28, r + 0.02];
    E.limb(K, [p, go(p, [s * 0.05, 0.16, 0.12], 1), go(p, [s * 0.08, 0.1, 0.24], 1)], 0.022, 0.014, 0, { sides: 3, color: SILVER, stuff: E.BRIGHT });
    E.drop(G, go(p, [s * 0.08, -0.12, 0.24], 1), 0.062, 0.24, LAMP, { sides: 5 });
  }
  E.sweptRoof(K, G, { y0: top - 0.125, h: tall ? 5 : 4.25, r0: 2.75, wall: out - 0.06, rows: tall ? 14 : 12, seed, wide: 0.46, thick: 0.07 });
  // Ivy climbing the back of the wall.
  for (const [k, a] of [-2.05, -1.72, -1.3].entries()) {
    const n = tall ? 6 : 4;
    const R = (b) => { const m = ((((b / TAU) * 8) % 1) + 1.5) % 1 - 0.5; return r / Math.cos((m * TAU) / 8) + 0.02; };
    const pts = Array.from({ length: n + 1 }, (_, j) => { const b = a + Math.sin(j * 1.7 + k) * 0.11; return ring(b, R(b), y0 + ((top - 0.9 - k * 0.3) * j) / n); });
    E.ivy(K, pts, (p) => [p[0], 0, p[2]], tall ? 16 : 11, seed + k, { blossom: true, size: 0.2 });
  }
  // Bluebells and ferns at the plinth's foot.
  for (let k = 0; k < 7; k++) {
    const a = 2.1 + k * 0.62;
    const p = ring(a, 2.46, 0);
    for (let j = 0; j < 3; j++) E.leaf(K, p, [Math.cos(a + (j - 1) * 1.1) * 0.6, 1, Math.sin(a + (j - 1) * 1.1) * 0.6], 0.2 + hash3(k, j, seed, 770) * 0.12, 0.09, LEAF[(k + j) % 3], { face: [Math.cos(a), -0.4, Math.sin(a)], curl: -0.2, stuff: SKIN.LEAF });
    if (k % 2) E.flower(K, go(p, [Math.cos(a) * 0.05, 0.26, Math.sin(a) * 0.05], 1), [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6], 0.075, FLOWERS[k % 5]);
  }
  return pieces(K, G);
}

/** The great hall: a long colonnaded hall on a stepped platform, under one long roof that sweeps up at both ends. */
function hall(seed) {
  const [K, G] = bench2(seed);
  const [X, Z, y0, top] = [5.25, 2.25, 0.375, 4.25];
  // The platform: three steps of long slabs.
  for (let s = 0; s < 3; s++) K.masonry(-6.25 + s * 0.25, s * 0.125, -3 + s * 0.25, 6.25 - s * 0.25, (s + 1) * 0.125, 4.5 - s * 0.25, s === 2 ? MARBLE : MARBLE_DK, { row: 0.125, long: 1.25, out: 0.012, mortar: 0xb8b4a8, seed: seed + s, stuff: M, top: s === 2 ? MARBLE[1] : MARBLE_DK[2] });
  for (let k = 0; k < 9; k++) for (let j = 0; j < 2; j++) {
    const [x, z] = [-5.625 + k * 1.25, 2.3 + j * 0.84];
    K.next();
    K.of(M, [j ? 1 : 0, 0, j ? 0 : 1]).face([[x, y0 + 0.012, z], [x + 1.235, y0 + 0.012, z], [x + 1.235, y0 + 0.012, z + 0.82], [x, y0 + 0.012, z + 0.82]], UP, MARBLE[(k * 2 + j * 3) % 4], { rims: [1, 1, 1, 1] });
  }
  K.of();
  // The walls, one bay at a time: a lancet to each, living ribs between them.
  const W = { w: 0.3, sill: 1.25, spring: 2.6, top: 3.72, n: 3 };
  const bay = (a, d, x, h, kind) => {
    const o = [Math.cos(a) * d + Math.sin(a) * x, 0, Math.sin(a) * d - Math.cos(a) * x];
    const yaw = Math.PI / 2 - a;
    K.in(o, yaw, () => G.in(o, yaw, () => {
      const p = { y0, y1: top, h0: h, stone: MARBLE[Math.abs(Math.round(x * 2)) % 3] };
      if (kind === 'door') E.pierced(K, G, { ...p, w: 0.75, sill: y0, spring: y0 + 1.5, top: y0 + 2.75, door: true, deep: 0.3, trim: 0.14, proud: 0.14, n: 5, ledge: false });
      else E.pierced(K, G, { ...p, ...W });
    }));
  };
  const SIDES = [[Math.PI / 2, Z, X], [-Math.PI / 2, Z, X], [0, X, Z], [Math.PI, X, Z]];
  for (const [i, [a, d]] of SIDES.entries()) {
    if (i < 2) for (let k = -3; k <= 3; k++) {
      if (i === 0 && k === 0) bay(a, d, 0, 0.75 + 0.3, 'door');
      else if (i === 0 && Math.abs(k) === 1) bay(a, d, Math.sign(k) * 1.65, 0.6);
      else bay(a, d, k * 1.5, 0.75);
    } else for (const k of [-1, 0, 1]) bay(a, d, k * 1.5, 0.75);
  }
  const rib = (x, z, nx, nz, k) => {
    const p = (o, y) => [x + nx * o, y, z + nz * o];
    E.limb(K, [p(0.14, y0), p(0.03, y0 + 0.35), p(0.02, 3.2), p(0.08, 3.8), p(0.32, top + 0.16)], 0.085, 0.045, k);
    for (const s of [-1, 1]) E.limb(K, [p(0.03, 3.1), [x + nx * 0.05 + nz * s * 0.2, 3.75, z + nz * 0.05 + nx * s * 0.2], [x + nx * 0.22 + nz * s * 0.42, top + 0.12, z + nz * 0.22 + nx * s * 0.42]], 0.04, 0.02, k + 1, { sides: 3 });
  };
  for (const x of [-5.25, -3.75, -2.25, -0.75, 0.75, 2.25, 3.75, 5.25]) rib(x, -Z, 0, -1, Math.round(x));
  for (const x of [-5.25, -3.75, -2.25, 2.25, 3.75, 5.25]) rib(x, Z, 0, 1, Math.round(x));
  for (const s of [-1, 1]) for (const z of [-0.75, 0.75]) rib(s * X, z, s, 0, z > 0 ? 1 : 0);
  // The cornice.
  for (const [o, a, b, c, st] of [[0.1, top - 0.02, top + 0.1, SILVER_DK, E.BRIGHT], [0.17, top + 0.1, top + 0.25, MARBLE[2], M]]) K.box(-X - o, a, -Z - o, X + o, b, Z + o, c, { stuff: st });
  // The great roof.
  const [RX, RZ, yb, rise] = [5.75, 2.72, 4.4, 3.35];
  const lift = (x) => 1.12 * Math.abs(x / RX) ** 4;
  const slope = (x, s, v) => [x * (1 + 0.035 * v * Math.abs(x / RX) ** 6), yb + lift(x) + rise * v ** 1.28 + 0.12 * Math.max(0, 1 - v / 0.12) ** 2, s * RZ * (1 - v)];
  for (const s of [-1, 1]) {
    E.leafTiles(K, (u, v) => slope(-RX + RX * 2 * u, s, v), [0, 1, s], { rows: 9, cols: 23, seed: seed + s, thick: 0.08 });
    // Closed from below.
    for (let k = 0; k < 8; k++) {
      const [a, b] = [-RX + (RX * 2 * k) / 8, -RX + (RX * 2 * (k + 1)) / 8];
      K.next();
      K.of(SKIN.WOOD, UP).face([slope(a, s, 0.02), slope(b, s, 0.02), slope(b, s, 0.24), slope(a, s, 0.24)].map((p) => go(p, UP, -0.02)), [0, -1, 0], 0xb8ac90, { tones: [1, 1, 0.6, 0.6] });
    }
    for (const e of [-1, 1]) for (let k = 0; k < 5; k++) {
      const [v0, v1] = [0.02 + k * 0.196, 0.02 + (k + 1) * 0.196];
      K.next();
      K.of(SKIN.WOOD, UP).face([slope(e * (X - 0.05), s, v0), slope(e * RX, s, v0), slope(e * RX, s, v1), slope(e * (X - 0.05), s, v1)].map((p) => go(p, UP, -0.02)), [0, -1, -s], 0xb8ac90);
    }
    K.of();
  }
  // Silver along the ridge, up the verges and curling past the eaves' corners.
  const crest = Array.from({ length: 13 }, (_, k) => { const x = -RX + (RX * 2 * k) / 12; return go(slope(x, 1, 1), UP, 0.05); });
  K.line([[-6.12, 9.3, 0], [-6.2, 9.06, 0], ...crest, [6.2, 9.06, 0], [6.12, 9.3, 0]], (t) => 0.03 + 0.05 * Math.min(1, Math.min(t, 1 - t) * 12), SILVER, { sides: 6, stuff: E.BRIGHT, ends: false });
  for (let k = 0; k < 23; k++) {
    const x = -5.5 + k * 0.5;
    if (Math.abs(x) < 0.6) continue;
    E.leaf(K, go(slope(x, 1, 1), UP, 0.08), [x * 0.09, 1, 0], k % 2 ? 0.2 : 0.3, 0.13, k % 2 ? SILVER_DK : SILVER, { face: [0, 0, 1], stuff: E.BRIGHT });
  }
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    const pts = Array.from({ length: 8 }, (_, k) => go(slope(e * RX, s, k / 7), [e, 0.6, 0], 0.05));
    K.line([go(pts[0], [e * 0.1, 0.36, s * 0.2], 1), go(pts[0], [e * 0.1, 0.14, s * 0.24], 1), ...pts], (t) => 0.028 + Math.min(1, t * 5) * 0.034, (t) => (t < 0.2 ? GOLD : SILVER), { sides: 5, stuff: E.BRIGHT, ends: false });
  }
  // The gables: marble with a round window of moonlight, leaves of silver climbing to it.
  for (const e of [-1, 1]) {
    const o = [e * (X + 0.02), 0, 0];
    K.in(o, (e * Math.PI) / 2, () => G.in(o, (e * Math.PI) / 2, () => {
      const edge = [0.06, 0.2, 0.4, 0.6, 0.8, 0.97].map((v) => [RZ * (1 - v), slope(X, 1, v)[1] - 0.02]);
      K.next();
      K.of(M, [1, 0, 0]).face([[0, top + 0.2, 0], [RZ * 0.92, top + 0.2, 0], ...edge.map(([x, y]) => [x, y, 0]), ...edge.slice().reverse().map(([x, y]) => [-x, y, 0]), [-RZ * 0.92, top + 0.2, 0]], [0, 0, 1], MARBLE[0]);
      K.of(E.BRIGHT);
      K.turn([0, 5.75, 0], 'z', [[0.58, 0], [0.56, 0.06, SILVER_DK], [0.46, 0.06, SILVER], [0.44, 0.0, SILVER_DK]], { sides: 14, smooth: false });
      G.disc([0, 5.75, 0.012], 'z', 0.45, GLASS, { sides: 14 });
      crescent(G, [0, 5.75, 0.04], 0.3, MOON);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) E.leaf(K, [s * (0.72 + k * 0.28), 5.5 - k * 0.27, 0.02], [s * -0.5, 1, 0], 0.42 - k * 0.05, 0.15, k % 2 ? SILVER_DK : SILVER, { single: true });
      E.leaf(K, [0, 6.42, 0.02], UP, 0.56, 0.2, GOLD, { single: true });
      K.of();
    }));
  }
  // The colonnade: six slender columns, pointed arches springing between them, a beam and a roof of its own.
  const PZ = 3.375;
  const cols = [-4.125, -2.75, -1.375, 1.375, 2.75, 4.125];
  for (const [k, x] of cols.entries()) E.column(K, x, PZ, y0, 3.42, 0.15, { k, leaves: 6 });
  for (let k = 1; k < 6; k++) {
    if (k === 3) continue;
    const [a, b] = [cols[k - 1], cols[k]];
    const c = (a + b) / 2;
    const L = E.lancet((b - a) / 2 - 0.08, 3.02, 3.72, 3);
    for (const s of [-1, 1]) K.line(L.map(([x, y]) => [c + s * x, y, PZ]), 0.042, SILVER, { sides: 4, stuff: E.BRIGHT, ends: false });
  }
  const A = E.lancet(1.26, 3.0, 4.62, 5);
  for (const s of [-1, 1]) K.line(A.map(([x, y]) => [s * x, y, PZ + 0.02]), 0.07, MARBLE[2], { sides: 5, stuff: M, ends: false });
  for (const s of [-1, 1]) {
    K.box(Math.min(s * 1.28, s * 5.4), 3.72, PZ - 0.14, Math.max(s * 1.28, s * 5.4), 3.94, PZ + 0.14, MARBLE[1], { stuff: M, skip: '' });
    K.box(Math.min(s * 1.28, s * 5.42), 3.8, PZ + 0.14, Math.max(s * 1.28, s * 5.42), 3.86, PZ + 0.165, SILVER, { stuff: E.BRIGHT, skip: 'n' });
    const lean = (u, v) => [s * (1.24 + 4.28 * u), 3.94 + 0.42 * v ** 1.2 + 0.05 * Math.max(0, 1 - v * 5) + (u > 0.8 ? ((u - 0.8) / 0.2) ** 2 * 0.14 : 0), 4.2 - 1.92 * v];
    E.leafTiles(K, lean, [0, 1, 0.3], { rows: 4, cols: 9, seed: seed + 7 + s, thick: 0.07 });
    K.next();
    K.of(SKIN.WOOD, [0, 0, 1]).face([lean(0, 0), lean(0.8, 0), lean(0.8, 1), lean(0, 1)].map((p) => go(p, UP, -0.03)), [0, -1, 0], 0xb8ac90);
    K.face([lean(0.8, 0), lean(1, 0), lean(1, 1), lean(0.8, 1)].map((p) => go(p, UP, -0.03)), [0, -1, 0], 0xb8ac90);
    K.of();
    const v = Array.from({ length: 5 }, (_, k) => go(lean(1, k / 4), [s * 0.03, 0.05, 0], 1));
    K.line([go(v[0], [s * 0.1, 0.24, 0.14], 1), go(v[0], [s * 0.05, 0.06, 0.14], 1), ...v], 0.034, (t) => (t < 0.25 ? GOLD : SILVER), { sides: 4, stuff: E.BRIGHT, ends: false });
    // The gablet over the way in.
    const g = (u, v2) => [s * 1.62 * (1 - v2), 3.86 + 1.5 * v2 ** 1.25, 4.38 - 2.5 * u];
    E.leafTiles(K, g, [s, 1, 0], { rows: 5, cols: 6, seed: seed + 11 + s, thick: 0.07 });
    K.next();
    K.of(SKIN.WOOD, [0, 0, 1]).face([g(0, 0.02), g(1, 0.02), g(1, 0.5), g(0, 0.5)].map((p) => go(p, [s * 0.4, -1, 0], 0.03)), [-s * 0.4, -1, 0], 0xb8ac90);
    K.face([g(0, 0.5), g(1, 0.5), g(1, 1), g(0, 1)].map((p) => go(p, [s * 0.4, -1, 0], 0.03)), [-s, -1, 0], 0xb8ac90);
    K.of();
    const e = Array.from({ length: 7 }, (_, k) => go(g(0, k / 6), [s * 0.02, 0.05, 0.04], 1));
    K.line([go(e[0], [s * 0.2, 0.3, 0.04], 1), go(e[0], [s * 0.2, 0.08, 0.04], 1), ...e], (t) => 0.026 + Math.min(1, t * 5) * 0.026, (t) => (t < 0.2 ? GOLD : SILVER), { sides: 5, stuff: E.BRIGHT, ends: false });
    // Its face, cut round the arch.
    const F = [[1.26, 3.9], ...[0.04, 0.25, 0.5, 0.75, 0.98].map((v2) => { const p = g(0, v2); return [Math.abs(p[0]) - 0.03, p[1] - 0.03]; })];
    const H = A.filter(([, y]) => y > 3.9);
    for (let k = 0; k < 5; k++) {
      const q = (k / 5) * (H.length - 1);
      const q2 = ((k + 1) / 5) * (H.length - 1);
      const pt = (t) => { const i = Math.min(H.length - 2, Math.floor(t)); return [H[i][0] + (H[i + 1][0] - H[i][0]) * (t - i), H[i][1] + (H[i + 1][1] - H[i][1]) * (t - i)]; };
      const quad = [pt(q), F[k], F[k + 1], pt(q2)].map(([x, y]) => [s * x, y, 4.2]);
      K.of(M, [1, 0, 0]).face(quad, [0, 0, 1], MARBLE[0]);
      K.face([[...quad[0].slice(0, 2), 4.2], [...quad[3].slice(0, 2), 4.2], [...quad[3].slice(0, 2), 3.4], [...quad[0].slice(0, 2), 3.4]], [-s, -1, 0], MARBLE_DK[0]);
    }
    K.of();
    for (const z of [3.9]) E.leaf(K, [s * 1.3, 3.86, z + 0.34], [s * 0.2, 1, 0], 0.5, 0.2, SILVER, { stuff: E.BRIGHT });
  }
  K.line([[0, 5.86, 4.5], [0, 5.62, 4.5], [0, 5.42, 4.38], [0, 5.42, 1.9]], (t) => 0.03 + t * 0.03, (t) => (t < 0.1 ? GOLD : SILVER), { sides: 5, stuff: E.BRIGHT, ends: false });
  // The crescent hangs in the point of the arch, a lamp below it.
  crescent(G, [0, 4.18, PZ + 0.62], 0.27, MOON_HI, true);
  K.rod([0, 4.62, PZ + 0.62], [0, 4.46, PZ + 0.62], 0.012, SILVER, { sides: 3, stuff: E.BRIGHT });
  // Lamps under each arch.
  for (const x of [-3.4375, -2.0625, 2.0625, 3.4375]) {
    K.rod([x, 3.72, PZ], [x, 3.4, PZ], 0.01, SILVER_DK, { sides: 3, stuff: E.BRIGHT });
    K.turn([x, 3.36, PZ], 'y', [[0.1, 0], [0.02, 0.09, SILVER, E.BRIGHT]], { sides: 6 });
    E.drop(G, [x, 3.08, PZ], 0.085, 0.31, LAMP, { sides: 6 });
  }
  // The spire over the middle of the roof: an open lantern of eight lights under its own swept cap.
  K.in([0, 7.2, 0], 0, () => G.in([0, 7.2, 0], 0, () => {
    K.turn([0, 0, 0], 'y', [[0.62, 0.1], [0.56, 0.62, MARBLE[1]], [0.6, 0.66, SILVER, E.BRIGHT], [0.44, 0.72, SILVER, E.BRIGHT]], EIGHT);
    G.turn([0, 0, 0], 'y', [[0.36, 0.7], [0.36, 1.36, LAMP]], { sides: 8, spin: 1 / 16, smooth: false });
    for (let k = 0; k < 8; k++) E.limb(K, [ring((k + 0.5) * TAU / 8, 0.42, 0.68), ring((k + 0.5) * TAU / 8, 0.4, 1.2), ring((k + 0.5) * TAU / 8, 0.62, 1.42)], 0.036, 0.024, k, { sides: 4, color: MARBLE[2], stuff: M });
    E.sweptRoof(K, G, { y0: 1.34, h: 1.75, r0: 0.86, wall: 0.4, rows: 6, wide: 0.27, seed: seed + 5, thick: 0.035, finial: 0.62, soffit: 12, sleeve: 0.7 });
  }));
  // Young trees in marble bowls at the ends of the steps.
  for (const s of [-1, 1]) K.in([s * 5.3, y0, 3.9], 0, () => bowl(K, seed + s, 0.36, 5));
  return pieces(K, G);
}

/** A crescent moon lying in the plane of z, its horns to the upper right. */
function crescent(G, o, r, color, twoSided = false) {
  const n = 9;
  const P = (k, inner) => {
    const a = 0.9 + (k / n) * (TAU - 1.8) + 0.6;
    const q = [Math.cos(a) * r, Math.sin(a) * r];
    if (!inner) return [o[0] + q[0], o[1] + q[1], o[2]];
    const t = Math.sin((k / n) * Math.PI);
    const w = 1 - t * 0.5;
    return [o[0] + q[0] * w, o[1] + q[1] * w, o[2]];
  };
  G.next();
  for (let k = 0; k < n; k++) for (const z of twoSided ? [1, -1] : [1]) G.face([P(k, false), P(k + 1, false), P(k + 1, true), P(k, true)], [0, 0, z], color);
}

/** A marble bowl on a foot with a little tree of leaves and flowers in it. */
function bowl(K, seed, r, flowers = 7) {
  K.turn([0, 0, 0], 'y', [[r * 0.72, 0], [r * 0.7, r * 0.16, MARBLE_DK[0]], [r * 0.46, r * 0.3, MARBLE[1]], [r * 0.95, r * 0.86, MARBLE[0]], [r * 1.02, r * 1.04, SILVER, E.BRIGHT], [r * 0.86, r * 1.04, SILVER, E.BRIGHT], [r * 0.8, r * 0.9, MARBLE_DK[0]]], { sides: 9, stuff: M, smooth: false });
  K.disc([0, r * 0.93, 0], 'y', r * 0.83, 0x4a3a2a, { sides: 9, stuff: SKIN.EARTH });
  for (let k = 0; k < flowers * 2; k++) {
    const a = k * 2.4 + seed;
    const d = Math.sqrt((k + 0.5) / (flowers * 2)) * r * 0.72;
    const q = hash3(k, 1, seed, 771);
    const p = [Math.cos(a) * d, r * 0.92, Math.sin(a) * d];
    if (k % 2) E.leaf(K, p, [Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8], r * (0.9 + q * 0.5), r * 0.34, LEAF[k % 3], { face: [Math.cos(a), -0.6, Math.sin(a)], curl: -0.25, stuff: SKIN.LEAF });
    else {
      const h = r * (0.62 + q * 0.75);
      const t = [p[0] + Math.cos(a) * h * 0.22, p[1] + h, p[2] + Math.sin(a) * h * 0.22];
      K.rod(p, t, 0.012, LEAF[2], { sides: 3, stuff: SKIN.LEAF, ends: '' });
      E.flower(K, t, [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], r * 0.24, FLOWERS[(k >> 1) % 5]);
    }
  }
}

/** A slender watchtower: a tapering eight-sided shaft with lights winding up it, a balcony, a glass lantern room, a tall roof. */
function tower(seed) {
  const [K, G] = bench2(seed);
  const y0 = 0.375;
  const top = 9.25;
  const R = (y) => 1.19 - (y / top) * 0.25;
  K.turn([0, 0, 0], 'y', [[1.5, 0], [1.5, 0.19, MARBLE_DK[0]], [1.4, 0.19, MARBLE_DK[2]], [1.36, 0.375, MARBLE[1]], [1.0, 0.375, MARBLE[0]]], { ...EIGHT, sides: 16 });
  const L = [y0, 2.5, 4.7, 6.95, top];
  const T8 = Math.tan(Math.PI / 8);
  for (let j = 0; j < 4; j++) for (let k = 0; k < 8; k++) {
    const [a, b] = [L[j], L[j + 1]];
    const tilt = Math.atan2(R(a) - R(b), b - a);
    const o = [Math.cos((k / 8) * TAU) * R(a) * C8, a, Math.sin((k / 8) * TAU) * R(a) * C8];
    const f = { yaw: Math.PI / 2 - (k / 8) * TAU, pitch: -tilt };
    K.in(o, f, () => G.in(o, f, () => {
      const p = { y0: 0, y1: b - a, h0: R(a) * C8 * T8, h1: R(b) * C8 * T8, stone: MARBLE[(j + k) % 4] };
      if (j === 0 && k === 2) E.pierced(K, G, { ...p, w: 0.27, sill: 0, spring: 0.86, top: 1.4, door: true, trim: 0.07, ledge: false });
      else if ((k + 24 - j) % 4 === 1) E.pierced(K, G, { ...p, w: 0.14, sill: 0.62, spring: 1.12, top: 1.56, n: 2, trim: 0.05, tracery: false });
      else E.panel(K, { ...p, inlay: (k + j) % 2 ? 0 : 1.5, sprigs: 4 });
    }));
  }
  for (let j = 1; j < 4; j++) {
    const r = R(L[j]);
    K.turn([0, 0, 0], 'y', [[r - 0.01, L[j] - 0.07], [r + 0.05, L[j] - 0.03, SILVER_DK], [r + 0.05, L[j] + 0.04, SILVER], [r - 0.01, L[j] + 0.08, SILVER]], { ...EIGHT, stuff: E.BRIGHT });
  }
  // Silver down the eight edges, and a living branch wound about the shaft, in leaf and flower.
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; K.rod(ring(a, R(y0), y0), ring(a, R(top), top), 0.03, SILVER_DK, { sides: 4, stuff: E.BRIGHT, ends: '' }); }
  const wind = Array.from({ length: 27 }, (_, k) => { const t = k / 26; return ring(2.1 + t * 9.6, R(t * 8.4) + 0.05 + (k === 0 ? 0.3 : 0), y0 + t * 8.2); });
  E.limb(K, wind, 0.13, 0.035, 1, { sides: 5 });
  E.ivy(K, wind.slice(2), (p) => [p[0], 0, p[2]], 52, seed, { blossom: true, size: 0.32, r: 0.05 });
  for (const a of [1.75, 2.5]) E.limb(K, [ring(a, 1.52, 0.1), ring(a + (2.1 - a) * 0.6, 1.36, 0.42), wind[1]], 0.06, 0.06, 1, { sides: 4 });
  // The balcony, borne on eight leaves.
  K.turn([0, 0, 0], 'y', [[0.95, 8.72], [1.1, 9.0, MARBLE[1]], [1.6, 9.22, MARBLE[2]], [1.72, 9.27, SILVER_DK, E.BRIGHT], [1.72, 9.38, SILVER, E.BRIGHT], [1.62, 9.4, SILVER, E.BRIGHT], [0.8, 9.4, MARBLE[0]]], { ...EIGHT, sides: 16 });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const o = [Math.cos(a), 0, Math.sin(a)];
    E.leaf(K, ring(a, 0.98, 8.36), [o[0] * 0.55, 1, o[2] * 0.55], 1.0, 0.3, k % 2 ? SILVER : SILVER_DK, { face: o, curl: 0.28, stuff: E.BRIGHT });
  }
  for (let k = 0; k < 16; k++) {
    const [a, b] = [((k + 0.5) / 16) * TAU, ((k + 1.5) / 16) * TAU];
    K.rod(ring(a, 1.64, 9.39), ring(a, 1.64, 9.98), [0.026, 0.02], SILVER, { sides: 4, stuff: E.BRIGHT, ends: '' });
    // Pointed arches between the balusters.
    const m = ring((a + b) / 2, 1.62, 9.95);
    for (const e of [a, b]) K.bar(ring(e, 1.64, 9.66), m, 0.022, 0.022, SILVER_DK, { stuff: E.BRIGHT, skip: 'nf' });
  }
  K.line(Array.from({ length: 17 }, (_, k) => ring(((k + 0.5) / 16) * TAU, 1.64, 10.0)), 0.036, SILVER, { sides: 5, stuff: E.BRIGHT, ends: false });
  // The lantern room: glass that shines between slim columns.
  G.turn([0, 0, 0], 'y', [[0.86, 9.5], [0.88, 10.6, shade(LAMP, 0.96)], [0.86, 11.7, LAMP]], { sides: 12, smooth: true });
  K.turn([0, 0, 0], 'y', [[1.02, 9.39], [1.0, 9.52, MARBLE[2]], [0.86, 9.54, MARBLE[2]]], { sides: 12, stuff: M, smooth: false });
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.5) / 6) * TAU;
    E.column(K, Math.cos(a) * 0.94, Math.sin(a) * 0.94, 9.5, 11.78, 0.062, { sides: 6, leaves: 4, k });
    const c = ((k + 1) / 6) * TAU;
    for (const s of [-1, 1]) K.line([ring(c + s * 0.46, 0.92, 10.95), ring(c + s * 0.3, 0.93, 11.35), ring(c, 0.91, 11.66)], 0.022, SILVER, { sides: 4, stuff: E.BRIGHT, ends: false });
  }
  K.turn([0, 0, 0], 'y', [[1.0, 11.72], [1.16, 11.78, SILVER_DK], [1.18, 11.9, SILVER], [1.0, 11.96, SILVER]], { sides: 16, stuff: E.BRIGHT });
  E.sweptRoof(K, G, { y0: 11.86, h: 4.5, r0: 1.66, wall: 1.05, rows: 11, wide: 0.36, seed, thick: 0.055, soffit: 16 });
  return pieces(K, G);
}

/** The moonwell: a round white basin of glowing water with a crystal spire, silver leaves on the rim. */
function moonwell(seed) {
  const [K, G] = bench2(seed);
  K.turn([0, 0, 0], 'y', [[2.62, 0], [2.6, 0.12, MARBLE_DK[0]], [2.45, 0.14, MARBLE_DK[2]], [2.42, 0.25, (j) => MARBLE[j % 4]], [2.1, 0.25, MARBLE[1]]], { sides: 24, smooth: false, stuff: M });
  // The basin: sixteen panels, a moulded lip of silver.
  K.turn([0, 0, 0], 'y', [[2.3, 0.25], [2.22, 0.34, MARBLE_DK[2]], [2.16, 0.7, (j) => MARBLE[(j * 3) % 4]], [2.27, 0.78, SILVER_DK, E.BRIGHT], [2.27, 0.86, SILVER, E.BRIGHT], [1.92, 0.88, SILVER, E.BRIGHT], [1.86, 0.8, SILVER_DK, E.BRIGHT], [1.84, 0.4, MARBLE_DK[0]]], { sides: 16, smooth: false, stuff: M, spin: 1 / 32 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    const o = [Math.cos(a), 0, Math.sin(a)];
    for (const s of k % 2 ? [0] : [-1, 1]) E.leaf(K, [o[0] * 2.215 - o[2] * s * 0.05, 0.38, o[2] * 2.215 + o[0] * s * 0.05], [-o[2] * s * 0.7, 1, o[0] * s * 0.7], s ? 0.3 : 0.32, 0.13, k % 2 ? GOLD : SILVER, { face: o, single: true, stuff: E.BRIGHT });
  }
  // The water: rings of light spreading from the stone in the middle.
  const W = [1.86, 1.55, 1.42, 1.08, 0.96, 0.66, 0.5];
  for (let k = 1; k < W.length; k++) G.turn([0, 0, 0], 'y', [[W[k - 1], 0.56 + (k % 2) * 0.012], [W[k], 0.56 + ((k + 1) % 2) * 0.012, k % 2 ? MOON : MOON_HI]], { sides: 16, smooth: false });
  // Water lilies.
  for (const [a, r, s] of [[0.5, 1.32, 0.2], [1.1, 1.56, 0.15], [3.5, 1.38, 0.21], [5.1, 1.5, 0.17]]) {
    const p = ring(a, r, 0.585);
    K.disc(p, 'y', s, LEAF[Math.round(a) % 3], { sides: 7, stuff: SKIN.LEAF });
    E.flower(K, go(p, UP, 0.02), [0.1, 1, 0.1], s * 0.62, FLOWERS[Math.round(a * 2) % 4], 6);
  }
  // The island: marble roots holding a cluster of crystal.
  K.turn([0, 0, 0], 'y', [[0.6, 0.4], [0.52, 0.62, MARBLE[1]], [0.36, 0.8, MARBLE[0]], [0.2, 0.84, MARBLE[2]]], { sides: 9, stuff: M, smooth: false });
  const blue = [0x9ae6ff, MOON, MOON_HI];
  E.crystal(G, [0, 0.76, 0], UP, 0.25, 3.36, blue, { spin: 0.04 });
  for (let k = 0; k < 6; k++) {
    const a = k * 1.047 + 0.4;
    const q = hash3(k, 1, seed, 772);
    E.crystal(G, ring(a, 0.2, 0.74), [Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42], 0.075 + q * 0.04, 0.62 + ((k * 5) % 7) * 0.13, blue, { sides: 5, spin: q });
    // Silver leaves cup it.
    const b = a + 0.52;
    E.leaf(K, ring(b, 0.36, 0.74), [Math.cos(b) * 0.55, 1, Math.sin(b) * 0.55], 0.6, 0.22, SILVER, { face: [Math.cos(b), -0.5, Math.sin(b)], curl: -0.35, stuff: E.BRIGHT });
  }
  // Eight tall leaves on the rim, bowing outward.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const o = [Math.cos(a), 0, Math.sin(a)];
    for (const s of [-1, 0, 1]) E.leaf(K, ring(a, 2.08, 0.84), [o[0] * 0.5 - o[2] * s * 0.9, 1, o[2] * 0.5 + o[0] * s * 0.9], s ? 0.3 : 0.44, s ? 0.15 : 0.22, s ? SILVER_DK : SILVER, { face: o, curl: -0.3, stuff: E.BRIGHT });
    K.orb(ring(a, 2.08, 0.9), 0.055, GOLD, { rows: 3, sides: 5, stuff: E.BRIGHT });
  }
  return pieces(K, G);
}

/** The gate: two slender columns, each with a living trunk trained round it, their limbs meeting in a point overhead. */
function arch(seed) {
  const [K, G] = bench2(seed);
  const X = 2.875;
  for (const s of [-1, 1]) {
    K.box(s * X - 0.32, 0, -0.36, s * X + 0.32, 0.2, 0.36, MARBLE_DK[0], { stuff: M, skip: 'b' });
    K.turn([s * X, 0, 0], 'y', [[0.29, 0.2], [0.29, 0.34, MARBLE[1]], [0.19, 0.44, SILVER, E.BRIGHT], [0.15, 0.5, MARBLE[0]], [0.125, 4.5, MARBLE[0]], [0.16, 4.54, SILVER, E.BRIGHT], [0.13, 4.62, SILVER, E.BRIGHT], [0.25, 4.95, MARBLE[2]], [0, 5.0, MARBLE[2]]], { sides: 8, stuff: M });
    // The trunk winds once and a half about its column, then leans in to meet its fellow.
    const T = Array.from({ length: 14 }, (_, k) => { const t = k / 13; const a = (s > 0 ? 0 : Math.PI) + s * t * 9.4; return [s * X + Math.cos(a) * (0.27 - t * 0.05), 0.08 + t * 4.6, Math.sin(a) * (0.27 - t * 0.05)]; });
    const L = E.lancet(X - 0.06, 4.95, 7.44, 7).map(([x, y]) => [s * x, y, 0]);
    E.limb(K, [...T, ...L], 0.115, 0.06, s > 0 ? 0 : 2, { sides: 5 });
    // A second rib of silver under it, and leaves along both.
    K.line(E.lancet(X - 0.34, 4.86, 7.05, 6).map(([x, y]) => [s * x, y, 0]), 0.034, SILVER, { sides: 4, stuff: E.BRIGHT, ends: false });
    for (let k = 1; k < 7; k++) {
      const [p, q] = [L[k], L[k - 1]];
      const f = [p[0] - q[0], p[1] - q[1], 0];
      const n = [-f[1] * -s, f[0] * -s, 0];
      E.leaf(K, p, [f[0] + n[0] * 0.9, f[1] + n[1] * 0.9, 0], 0.5, 0.22, k % 2 ? SILVER : LEAF[k % 3], { face: [0, 0.1, 1], stuff: k % 2 ? E.BRIGHT : SKIN.LEAF });
      E.leaf(K, q, [f[0] - n[0] * 0.4, f[1] - n[1] * 0.4, 0.5], 0.3, 0.14, LEAF[(k + 1) % 3], { face: [0, 0.4, 1], stuff: SKIN.LEAF });
      if (k % 2) E.flower(K, go(p, [0, 0, 0.09], 1), [0, 0.2, 1], 0.1, FLOWERS[k % 3]);
    }
    for (let k = 0; k < 6; k++) {
      const p = T[2 + k * 2];
      const o = [p[0] - s * X, 0.2, p[2]];
      E.leaf(K, p, [o[0], 0.24, o[2]], 0.26, 0.13, LEAF[k % 3], { face: UP, stuff: SKIN.LEAF });
    }
    for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.78; E.leaf(K, [s * X + Math.cos(a) * 0.12, 4.6, Math.sin(a) * 0.12], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.42, 0.17, SILVER, { face: [Math.cos(a), 0, Math.sin(a)], curl: 0.2, stuff: E.BRIGHT }); }
  }
  // Three leaves at the point.
  for (const s of [-1, 0, 1]) E.leaf(K, [0, 7.36, 0], [s * 0.8, 1, 0], s ? 0.3 : 0.36, 0.17, s ? SILVER : GOLD, { stuff: E.BRIGHT });
  // The lantern.
  K.rod([0, 7.4, 0], [0, 6.44, 0], 0.016, SILVER_DK, { sides: 4, stuff: E.BRIGHT, ends: '' });
  K.turn([0, 6.3, 0], 'y', [[0.24, 0], [0.13, 0.1, SILVER], [0.02, 0.22, SILVER]], { sides: 6, stuff: E.BRIGHT, smooth: false });
  G.turn([0, 0, 0], 'y', [[0.07, 5.8], [0.2, 5.98, LAMP], [0.2, 6.3, LAMP]], { sides: 6, smooth: false });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; K.line([ring(a, 0.215, 6.31), ring(a, 0.215, 5.97), ring(a, 0.05, 5.74)], 0.014, SILVER, { sides: 3, stuff: E.BRIGHT, ends: false }); }
  K.turn([0, 5.56, 0], 'y', [[0, 0], [0.06, 0.16, GOLD], [0.03, 0.22, GOLD]], { sides: 5, stuff: E.BRIGHT });
  return pieces(K, G);
}

/** A length of low white wall with a silver cap: blind pointed arches along both faces, a leaf in each, leaf finials on top. */
function wall(seed) {
  const [K] = bench2(seed);
  const [x0, x1, z] = [-2.125, 2.125, 0.31];
  K.box(x0, 0, -z - 0.05, x1, 0.16, z + 0.05, MARBLE_DK[0], { stuff: M, skip: 'b' });
  const n = 6;
  const h = (x1 - x0) / n / 2;
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) K.in([x0 + h * (2 * k + 1), 0, s * z], s > 0 ? 0 : Math.PI, () => {
    // Each panel is hollowed under a pointed arch.
    const [w, sill, spring, top] = [h * 0.72, 0.24, 0.5, 0.88];
    const R = E.lancet(w, spring, top, 3);
    const stone = MARBLE[(k + (s > 0 ? 0 : 2)) % 3];
    K.next();
    K.of(M, [1, 0, 0]);
    const P = (x, y, d = 0) => [x, y, d];
    K.face([P(-h, 0.16), P(h, 0.16), P(h, sill), P(-h, sill)], [0, 0, 1], stone);
    K.face([P(h, 1), P(0, 1), ...R.slice().reverse().map(([x, y]) => P(x, y)), P(w, sill), P(h, sill)], [0, 0, 1], stone);
    K.face([P(-h, 1), P(-h, sill), P(-w, sill), ...R.map(([x, y]) => P(-x, y)), P(0, 1)], [0, 0, 1], stone);
    const I = [[-w, sill], ...R.map(([x, y]) => [-x, y]), ...R.slice(0, -1).reverse(), [w, sill]];
    for (let j = 1; j < I.length; j++) K.face([P(...I[j - 1]), P(...I[j]), P(...I[j], -0.07), P(...I[j - 1], -0.07)], [-(I[j - 1][0] + I[j][0]), 0.5 - (I[j - 1][1] + I[j][1]) / 2, 0], MARBLE_DK[1], { tones: [1, 1, 0.7, 0.7] });
    K.face([P(-w, sill), P(w, sill), P(w, sill, -0.07), P(-w, sill, -0.07)], UP, MARBLE_DK[2]);
    K.face(I.map(([x, y]) => P(x, y, -0.07)), [0, 0, 1], MARBLE_DK[0]);
    K.of(E.BRIGHT);
    E.leaf(K, [0, sill + 0.04, -0.05], UP, 0.5, 0.17, k % 2 ? LEAF[1] : SILVER, { single: true, stuff: k % 2 ? SKIN.LEAF : E.BRIGHT });
    for (const e of [-1, 1]) E.leaf(K, [0, sill + 0.05, -0.055], [e * 0.8, 1, 0], 0.27, 0.11, k % 2 ? LEAF[0] : SILVER_DK, { single: true, stuff: k % 2 ? SKIN.LEAF : E.BRIGHT });
    K.of();
  });
  for (const s of [-1, 1]) K.of(M).face([[s * 2.125, 0.16, -z], [s * 2.125, 0.16, z], [s * 2.125, 1, z], [s * 2.125, 1, -z]], [s, 0, 0], MARBLE[1]);
  K.of(E.BRIGHT);
  // The cap, chamfered.
  const cap = [[-z - 0.05, 0.98], [-z - 0.05, 1.05], [-z + 0.08, 1.13], [z - 0.08, 1.13], [z + 0.05, 1.05], [z + 0.05, 0.98]];
  K.next();
  for (let k = 1; k < 6; k++) K.face([[x0, cap[k - 1][1], cap[k - 1][0]], [x1, cap[k - 1][1], cap[k - 1][0]], [x1, cap[k][1], cap[k][0]], [x0, cap[k][1], cap[k][0]]], [0, k === 3 ? 1 : 0.3, k < 3 ? -1 : k > 3 ? 1 : 0], k === 3 ? SILVER : SILVER_DK, { rims: [1, 1, 1, 1] });
  for (const s of [-1, 1]) K.face(cap.map(([d, y]) => [s * 2.125, y, d]), [s, 0, 0], SILVER_DK);
  for (const s of [-1, 1]) K.face([[x0, 0.98, s * z], [x1, 0.98, s * z], [x1, 0.98, s * (z + 0.05)], [x0, 0.98, s * (z + 0.05)]], [0, -1, 0], SILVER_DK);
  for (let k = 0; k < 5; k++) {
    const x = x0 + 0.13 + k;
    K.turn([x, 1.12, 0], 'y', [[0.12, 0], [0.05, 0.06, SILVER_DK], [0.06, 0.1, GOLD]], { sides: 6, stuff: E.BRIGHT });
    for (const s of [-1, 0, 1]) E.leaf(K, [x, 1.2, 0], [s * 0.7, 1, 0], s ? 0.2 : 0.3, 0.12, s ? SILVER_DK : SILVER, { face: [0, 0, 1] });
  }
  K.of();
  return pieces(K);
}

/** A lamp post: a slim silver stem curling over at the top to hold a glass lantern. */
function lantern(seed) {
  const [K, G] = bench2(seed);
  K.turn([0, 0, 0], 'y', [[0.25, 0], [0.2, 0.2, MARBLE[1], M], [0.05, 0.3, SILVER_DK, E.BRIGHT]], { sides: 5, smooth: false });
  const stem = [[0, 0.24, 0], [-0.03, 1.4, 0], [0, 2.4, 0], [0.06, 2.85, 0], [0.17, 3.12, 0], [0.32, 3.26, 0], [0.44, 3.2, 0], [0.49, 3.05, 0], [0.48, 2.92, 0]];
  K.line(stem, (t) => 0.056 - t * 0.032, SILVER, { sides: 4, stuff: E.BRIGHT, ends: false });
  E.leaf(K, [0.04, 2.86, 0], [-0.6, 1, 0.1], 0.36, 0.14, SILVER_DK, { stuff: E.BRIGHT });
  E.leaf(K, [0.16, 3.14, 0], [0.2, 1, -0.1], 0.28, 0.12, GOLD, { stuff: E.BRIGHT });
  E.leaf(K, [-0.02, 1.0, 0], [0.55, 1, 0.3], 0.34, 0.13, SILVER_DK, { stuff: E.BRIGHT });
  K.turn([0.48, 2.58, 0], 'y', [[0.21, 0], [0.09, 0.14, SILVER], [0.015, 0.38, SILVER_DK]], { sides: 5, stuff: E.BRIGHT, smooth: false });
  G.turn([0.48, 2.08, 0], 'y', [[0, 0], [0.15, 0.16, shade(LAMP, 0.9)], [0.17, 0.52, LAMP]], { sides: 5, smooth: false });
  return pieces(K, G);
}

/** A garden seat: a marble slab on leaf-carved ends, its back (+z) a row of pointed arches under a silver rail. */
function bench(seed) {
  const [K] = bench2(seed);
  for (const s of [-1, 1]) {
    const x = s * 0.95;
    // Each end is drawn in at its waist and opens again under the slab.
    const W = [[0.18, 0, -0.34, 0.37], [0.085, 0.24, -0.23, 0.27], [0.15, 0.5, -0.35, 0.36]];
    for (let k = 1; k < 3; k++) {
      const [p, q] = [W[k - 1], W[k]];
      const at = ([w, y, z0, z1]) => [[x - w, y, z0], [x + w, y, z0], [x + w, y, z1], [x - w, y, z1]];
      K.next();
      K.of(M).hexa([...at(p), ...at(q)], k === 1 ? MARBLE_DK[2] : MARBLE[1], { skip: 'nf' });
      K.of();
    }
    for (const [z, o] of [[-0.3, -1], [0.33, 1]]) E.leaf(K, [x, 0.06, z], [0, 1, -o * 0.22], 0.42, 0.18, SILVER, { face: [0, 0.2, o], single: true, stuff: E.BRIGHT });
  }
  K.box(-1.31, 0.5, -0.38, 1.31, 0.66, 0.38, MARBLE[0], { stuff: M });
  K.box(-1.32, 0.55, -0.395, 1.32, 0.6, -0.38, SILVER, { stuff: E.BRIGHT, skip: 'f' });
  // The back.
  const high = (x) => 1.14 + 0.1 * (1 - (x / 1.27) ** 2);
  for (let k = 0; k <= 6; k++) {
    const x = -1.2 + k * 0.4;
    K.rod([x, 0.65, 0.31], [x, high(x), 0.372], [0.034, 0.026], MARBLE[k % 3], { sides: 4, stuff: M, ends: '' });
    if (k < 6) for (const s of [-1, 1]) K.line(E.lancet(0.18, 0.84, high(x + 0.2) - 0.03, 2).map(([d, y]) => [x + 0.2 + s * d, y, 0.31 + (y - 0.65) * 0.13]), 0.02, SILVER_DK, { sides: 3, stuff: E.BRIGHT, ends: false });
  }
  const rail = Array.from({ length: 9 }, (_, k) => { const x = (-1 + k / 4) * 1.27; return [x, high(x), 0.375]; });
  K.line(rail, 0.045, SILVER, { sides: 5, stuff: E.BRIGHT });
  for (const s of [-1, 0, 1]) E.leaf(K, [s * 0.05, 1.24, 0.375], [s * 1.3, 1, 0], s ? 0.24 : 0.16, 0.1, s ? SILVER : GOLD, { stuff: E.BRIGHT });
  for (const s of [-1, 1]) K.line([[s * 1.27, 0.64, -0.3], [s * 1.31, 0.86, -0.26], [s * 1.29, 0.93, 0.06], [s * 1.27, 1.14, 0.36]], 0.034, SILVER_DK, { sides: 4, stuff: E.BRIGHT });
  return pieces(K);
}

function planter(seed) {
  const [K] = bench2(seed);
  bowl(K, seed, 0.6, 7);
  return pieces(K);
}

/**
 * A memorial spire for the founders: a slender four-sided white shaft on a stepped base, banded in
 * silver, crowned with silver leaves cupping a glowing crystal. One crystal is moon blue, one gold.
 */
function spire(seed, gold) {
  const [K, G] = bench2(seed);
  const light = gold ? [0xffe9a0, GOLD, 0xffd870] : [MOON, MOON_HI, 0x9ae6ff];
  for (let s = 0; s < 3; s++) {
    const h = 0.95 - s * 0.2;
    K.box(-h, s * 0.25, -h, h, s * 0.25 + 0.25, h, s ? MARBLE[s] : MARBLE_DK[0], { stuff: M, skip: 'b' });
  }
  K.box(-0.57, 0.62, -0.57, 0.57, 0.69, 0.57, SILVER, { stuff: E.BRIGHT, skip: 'tb' });
  // The shaft: four broad faces and four narrow, drawing in as they rise, a rune of light in each course.
  const [y0, top] = [0.75, 6.95];
  const H = (y) => 0.4 - ((y - y0) / (top - y0)) * 0.17;
  const L = [y0, 2.3, 3.85, 5.4, top];
  for (let j = 0; j < 4; j++) {
    const [a, b] = [L[j], L[j + 1]];
    const [p, q] = [H(a), H(b)];
    const c = 0.3;
    for (let k = 0; k < 4; k++) {
      const n = [[0, 1], [1, 0], [0, -1], [-1, 0]][k];
      const u = [n[1], -n[0]];
      const at = (x, y, d, o = 0) => [n[0] * (d + o) + u[0] * x, y, n[1] * (d + o) + u[1] * x];
      K.next();
      K.of(M, UP).face([at(-p * (1 - c), a, p), at(p * (1 - c), a, p), at(q * (1 - c), b, q), at(-q * (1 - c), b, q)], [n[0], 0, n[1]], MARBLE[(j + k) % 3]);
      const m = [[1, 1], [1, -1], [-1, -1], [-1, 1]][k];
      const e = (h, y, w) => (w ? [m[0] * h, y, m[1] * h * (1 - c)] : [m[0] * h * (1 - c), y, m[1] * h]);
      K.face([e(p, a, 0), e(p, a, 1), e(q, b, 1), e(q, b, 0)], [m[0], 0, m[1]], MARBLE_DK[2]);
      // The rune: a stroke with a leaf to each side, different on every course, in a silver frame.
      const y = (t) => a + (b - a) * t;
      const d = (t) => p + (q - p) * t;
      const R = (x, t, o = 0.012) => at(x, y(t), d(t), o);
      K.of(E.BRIGHT, UP);
      const F = [[0, 0.16], [0.14, 0.34], [0.14, 0.66], [0, 0.84], [-0.14, 0.66], [-0.14, 0.34]];
      for (let i = 0; i < 6; i++) {
        const [f, g] = [F[i], F[(i + 1) % 6]];
        const w = (v) => [v[0] * 0.78, 0.5 + (v[1] - 0.5) * 0.93];
        K.face([R(...f, 0.022), R(...g, 0.022), R(...w(g), 0.022), R(...w(f), 0.022)], [n[0], 0, n[1]], i % 2 ? SILVER : SILVER_DK);
      }
      G.next();
      const s = (x0, t0, x1, t1, w = 0.018) => {
        const l = Math.hypot(x1 - x0, (t1 - t0) * (b - a)) || 1;
        const [ex, et] = [(((t1 - t0) * (b - a)) / l) * w, (-(x1 - x0) / l / (b - a)) * w];
        G.face([R(x0 - ex, t0 - et, 0.016), R(x0 + ex, t0 + et, 0.016), R(x1 + ex, t1 + et, 0.016), R(x1 - ex, t1 - et, 0.016)], [n[0], 0, n[1]], light[(j + k) % 2]);
      };
      s(0, 0.27, 0, 0.73, 0.02);
      const t = 0.36 + ((j + k) % 3) * 0.08;
      s(0, t, 0.075, t + 0.1);
      s(0, t + 0.04, -0.075, t + 0.14);
      if ((j + k) % 2) s(-0.07, 0.62, 0.07, 0.62);
    }
    K.of();
    if (j) K.turn([0, 0, 0], 'y', [[H(a) * 1.1, a - 0.07], [H(a) * 1.24, a - 0.03, SILVER_DK], [H(a) * 1.24, a + 0.04, SILVER], [H(a) * 1.08, a + 0.09, SILVER]], { sides: 8, spin: 1 / 16, stuff: E.BRIGHT, smooth: false });
  }
  // A living stem wound up from the base, in small flower.
  const V = Array.from({ length: 17 }, (_, k) => { const t = k / 16; const a = 0.6 + t * 8.2; const r = H(y0 + t * 4.6) * 1.16 + 0.03; return ring(a, r, y0 - 0.02 + t * 4.4); });
  E.limb(K, V, 0.05, 0.018, 1, { sides: 4 });
  E.ivy(K, V.slice(1), (p) => [p[0], 0, p[2]], 20, seed, { blossom: true, size: 0.2, r: 0.012 });
  // The cup of leaves and the crystal in it.
  K.turn([0, 0, 0], 'y', [[0.24, 6.9], [0.32, 6.98, SILVER], [0.15, 7.06, SILVER], [0.2, 7.16, GOLD], [0.02, 7.2, GOLD]], { sides: 8, spin: 1 / 16, stuff: E.BRIGHT });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const o = [Math.cos(a), 0, Math.sin(a)];
    const big = k % 2 === 0;
    E.leaf(K, ring(a, 0.12, 7.02), [o[0] * 0.62, big ? 1 : 0.5, o[2] * 0.62], big ? 0.98 : 0.62, big ? 0.32 : 0.22, big ? SILVER : SILVER_DK, { face: [o[0], -0.6, o[2]], curl: big ? -0.3 : 0.16, stuff: E.BRIGHT });
  }
  E.crystal(G, [0, 7.12, 0], UP, 0.27, 1.3, light);
  for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.5; E.crystal(G, ring(a, 0.12, 7.12), [Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45], 0.08, 0.5 + (k % 2) * 0.16, light, { sides: 5 }); }
  return pieces(K, G);
}

export function buildElvenModels({ setLod: L }) {
  return {
    elvenHouse: L('elvenHouse', () => [house(151, false), house(152, true)]),
    elvenHall: L('elvenHall', () => [hall(153)]),
    elvenTower: L('elvenTower', () => [tower(154)]),
    elvenMoonwell: L('elvenMoonwell', () => [moonwell(155)]),
    elvenArch: L('elvenArch', () => [arch(156)]),
    elvenWall: L('elvenWall', () => [wall(157)]),
    elvenLantern: L('elvenLantern', () => [lantern(158)]),
    elvenBench: L('elvenBench', () => [bench(159)]),
    elvenPlanter: L('elvenPlanter', () => [planter(160)]),
    elvenStatue: L('elvenStatue', () => [spire(161, false), spire(162, true)]),
  };
}
