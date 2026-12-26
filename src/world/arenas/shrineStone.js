import { hash3, mix, shade } from '../../engine/voxel.js';
import { SKIN } from '../joinery.js';
import { MARBLE } from '../holyCastle.js';
import { bent, creeper, cushion, GILT, icicle, pieces, polar, TAU, trio } from './pieceKit.js';
import { STYLE } from './stands.js';

/** The stone of a power shrine and the four signs that rise out of it, for shrine.js. Metres. */

const UP = [0, 1, 0];
/** How high the round stands, and how wide it is. */
const HIGH = 0.1;
const ROUND = 1.7;
const pick = (list, a, b = 0) => list[Math.floor(hash3(a, b, 5, 971) * list.length)];

/** What each ground's round is edged with and what its claws are. */
const EDGE = {
  grand: [[GILT, 0xd09a2e, 0xf0c45a], SKIN.BRASS], crucible: [[0x5b5964, 0x4f4d57, 0x6a6873], SKIN.IRON], frostfang: [[0xe4eef9, 0xd4e4f3, 0xf0f6fc], SKIN.SNOW],
  verdant: [[0x3fae94, 0x358f7c, 0x56c8ac], SKIN.MARBLE], gravehollow: [[0xd8d0b8, 0xc4bca4, 0xe6dfca], SKIN.BONE],
};

/** One flag of a ring: from r0 to r1 and a0 to a1, its joints left open, its outer side shown when it has one. */
function flag(K, r0, r1, a0, a1, y, color, { side = 0, gap = 0.012 } = {}) {
  const n = Math.max(1, Math.round(((a1 - a0) * r1) / 0.22));
  const at = (r, k) => polar(a0 + gap / r + ((a1 - a0 - (gap * 2) / r) * k) / n, r, y);
  const outer = Array.from({ length: n + 1 }, (_, k) => at(r1 - gap, k));
  const inner = Array.from({ length: n + 1 }, (_, k) => at(r0 + gap, n - k));
  K.next();
  for (let k = 0; k < n; k++) K.face([inner[n - k], outer[k], outer[k + 1], inner[n - k - 1]], UP, color, { rims: [k ? 0 : 1, 1, k === n - 1 ? 1 : 0, 1] });
  if (side) for (let k = 0; k < n; k++) K.face([outer[k], outer[k + 1], [outer[k + 1][0], y - side, outer[k + 1][2]], [outer[k][0], y - side, outer[k][2]]], [outer[k][0], 0, outer[k][2]], shade(color, 0.86), { rims: [1, 0, 0, 0] });
}

/** The round itself: flags in rings with a channel cut between them, a kerb, and four claws that mark it when it is dark. */
export function shrineRound(id) {
  const J = trio(41);
  const [K] = J;
  const S = STYLE[id];
  const [edge, edgeStuff] = EDGE[id];
  const stuff = S.stuff ?? SKIN.STONE;
  const tones = id === 'grand' ? MARBLE : S.tones;
  // The bed of it, dark, which is what shows in the channels.
  K.of(SKIN.DARK).disc([0, HIGH - 0.035, 0], 'y', ROUND - 0.02, shade(S.mortar, 0.6), { sides: 40 });
  K.of(stuff);
  K.disc([0, HIGH, 0], 'y', 0.43, shade(tones[0], 1.04), { sides: 24, stuff });
  for (let k = 0; k < 8; k++) flag(K, 0.57, 1.26, ((k + 0.03) / 8) * TAU, ((k + 0.97) / 8) * TAU, HIGH, shade(pick(tones, k, 1), 1.02));
  K.of(edgeStuff);
  for (let k = 0; k < 16; k++) flag(K, 1.45, ROUND, (k / 16) * TAU, ((k + 1) / 16) * TAU, HIGH + 0.012, edge[k % 3], { side: 0.12, gap: 0.006 });
  // A sign cut in every flag of the middle ring, filled with the edging.
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const P = (r, o) => polar(a + o / r, r, HIGH + 0.006);
    K.next();
    if (k % 2) K.face([P(0.74, 0), P(0.92, 0.1), P(1.1, 0), P(0.92, -0.1)], UP, edge[1]);
    else for (const s of [-1, 1]) K.face([P(0.76, s * 0.02), P(1.08, s * 0.16), P(1.12, s * 0.1), P(0.84, s * 0.01)], UP, edge[0]);
  }
  for (let q = 0; q < 4; q++) {
    const a = (q + 0.5) * (TAU / 4);
    const [foot, bend, tip] = [polar(a, 1.6, 0.06), polar(a, 1.94, 0.42), polar(a, 1.36, 0.78)];
    if (id === 'frostfang') {
      icicle(K, polar(a, 1.6, 0), [-Math.cos(a) * 0.22, 1, -Math.sin(a) * 0.22], 0.86, 0.15, { deep: 0x5eacd8, pale: 0xe6f8ff, turn: q });
      for (const s of [-1, 1]) icicle(K, polar(a + s * 0.1, 1.62, 0), [s * -Math.sin(a) * 0.3, 1, s * Math.cos(a) * 0.3], 0.4, 0.09, { deep: 0x7cc4e8, pale: 0xe6f8ff, turn: q + s });
      continue;
    }
    if (id === 'crucible') {
      K.turn(polar(a, 1.6, 0.04), 'y', [[0.17, 0], [0.18, 0.1, 0x6a6873], [0.12, 0.16, 0x5b5964]], { sides: 8, stuff: SKIN.IRON, color: 0x5b5964 });
      K.line(bent(foot, bend, tip, 8), (t) => 0.095 * (1 - t ** 2 * 0.94), (t) => mix(0x4a4852, 0xb4b2be, t * t), { sides: 7, stuff: SKIN.IRON });
      continue;
    }
    if (id === 'gravehollow') { K.line(bent(foot, bend, tip, 8), (t) => 0.1 * (1 - t ** 1.6 * 0.94) * (1 + Math.sin(t * 22) * 0.05), (t) => mix(0xb0a78e, 0xf0e9d6, t), { sides: 7, stuff: SKIN.BONE }); continue; }
    // A foot of stone with a claw of gold or jade in it.
    K.turn(polar(a, 1.6, 0.04), 'y', [[0.19, 0], [0.19, 0.08, shade(tones[1], 1.05)], [0.13, 0.13, tones[2]], [0.12, 0.2, edge[0], edgeStuff]], { sides: 10, stuff, color: tones[1] });
    K.line(bent(polar(a, 1.6, 0.16), bend, tip, 8), (t) => 0.095 * (1 - t ** 2 * 0.92), (t) => mix(edge[1], edge[2], t), { sides: 8, stuff: edgeStuff });
    if (id === 'verdant') {
      cushion(K, polar(a + 0.12, 1.56, HIGH), [0.2, 0.17], 0.07, q + 3);
      creeper(K, polar(a, 1.72, 0.44), [Math.cos(a), 0, Math.sin(a)], 0.36, { seed: q, size: 0.09, flower: q % 2 ? 0xff7ab0 : null });
    } else K.orb(polar(a, 1.74, 0.2), [0.06, 0.06, 0.06], 0xf0cc60, { rows: 4, sides: 8, stuff: SKIN.BRASS });
  }
  return pieces(...J);
}

/* ---------------------------------------------------- the signs ---------------------------------------------------- */

const LIT = [-0.42, 0.78, 0.46];
/** A cut face of a sign: it burns in the power's colour, brighter where it looks up and to the left, as a jewel does. */
function facet(G, P, color, k = 1) {
  const [a, b, c] = P;
  const [u, v] = [b.map((e, i) => e - a[i]), c.map((e, i) => e - a[i])];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  const m = P.reduce((s, p) => s.map((e, i) => e + p[i] / P.length), [0, 0, 0]);
  const way = Math.sign(n[2] * m[2] || n[0] * m[0] + n[1] * m[1]) || 1;
  n = n.map((e) => (e / l) * way);
  // Both sides are lit alike, so it reads the same whichever way it has turned.
  const t = n[0] * LIT[0] * Math.sign(n[2] || 1) + n[1] * LIT[1] + Math.abs(n[2]) * LIT[2];
  G.next();
  G.of(SKIN.BARE).face(P, n, t > 0.36 ? mix(color, 0xffffff, Math.min(0.72, (t - 0.36) * 1.3) * k) : shade(color, 0.42 + Math.max(0, t + 0.4) * 0.76));
}
/** Both sides of a shape: `outer` at its waist, `inner` drawn in and lifted by `d`; `flats` are the inner faces, by corner. */
function cut(G, outer, inner, d, color, flats) {
  const n = outer.length;
  for (const s of [-1, 1]) {
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; facet(G, [[...outer[k], 0], [...outer[j], 0], [...inner[j], s * d], [...inner[k], s * d]], color); }
    for (const f of flats) facet(G, f.map((k) => [...inner[k], s * d]), color, 0.8);
  }
}
const drawn = (P, k, [cx, cy] = [0, 0]) => P.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
/** A closed outline moved in by `w`, its corners mitred. */
const inset = (P, w) => P.map((p, k) => {
  const [a, b] = [P[(k + P.length - 1) % P.length], P[(k + 1) % P.length]];
  const side = (u, v) => { const [x, y] = [v[0] - u[0], v[1] - u[1]]; const l = Math.hypot(x, y); return [y / l, -x / l]; };
  const [m, n] = [side(a, p), side(p, b)];
  const c = [m[0] + n[0], m[1] + n[1]];
  const q = w / Math.max(0.35, (c[0] * m[0] + c[1] * m[1]));
  return [p[0] + c[0] * q, p[1] + c[1] * q];
});

export const SIGN = {
  /** A sword, point up. */
  might(G, color) {
    const blade = [[-0.115, -0.3], [-0.1, 0.62], [0, 0.94], [0.1, 0.62], [0.115, -0.3]];
    for (const s of [-1, 1]) {
      const ridge = [[0, -0.3, s * 0.05], [0, 0.62, s * 0.045]];
      for (const q of [0, 1]) {
        const [a, b, t] = q ? [blade[4], blade[3], blade[2]] : [blade[0], blade[1], blade[2]];
        facet(G, [[...a, 0], [...b, 0], ridge[1], ridge[0]], q ? shade(color, 0.92) : mix(color, 0xffffff, 0.34));
        facet(G, [[...b, 0], [...t, 0], ridge[1]], q ? color : mix(color, 0xffffff, 0.45));
      }
    }
    const guard = [[-0.5, -0.24], [-0.42, -0.36], [-0.12, -0.42], [0.12, -0.42], [0.42, -0.36], [0.5, -0.24], [0.3, -0.27], [-0.3, -0.27]];
    cut(G, guard, guard.map(([x, y]) => [x * 0.86, -0.33 + (y + 0.33) * 0.5]), 0.09, color, [[0, 1, 2, 7], [2, 3, 6, 7], [3, 4, 5, 6]]);
    for (let k = 0; k < 4; k++) G.turn([0, -0.72 + k * 0.08, 0], 'y', [[0.05, 0], [0.066, 0.04], [0.05, 0.08]], { sides: 8, stuff: SKIN.BARE, color: shade(color, k % 2 ? 0.66 : 0.8) });
    G.orb([0, -0.79, 0], [0.105, 0.105, 0.08], color, { rows: 6, sides: 10, stuff: SKIN.BARE });
    G.orb([0, -0.79, 0], [0.05, 0.05, 0.1], mix(color, 0xffffff, 0.7), { rows: 4, sides: 8, stuff: SKIN.BARE });
  },
  /** A shield with a boss, a band down it and one across. */
  ward(G, color) {
    const half = [[0, 0.8], [0.34, 0.72], [0.66, 0.74], [0.68, 0.3], [0.6, -0.12], [0.38, -0.54], [0, -0.86]];
    const all = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].reverse();
    const n = all.length;
    const rim = drawn(all, 0.86);
    const field = drawn(all, 0.8);
    cut(G, all, rim, 0.09, color, []);
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      facet(G, [[...rim[k], s * 0.09], [...rim[j], s * 0.09], [...field[j], s * 0.055], [...field[k], s * 0.055]], shade(color, 0.6));
      facet(G, [[...field[k], s * 0.055], [...field[j], s * 0.055], [0, 0.06, s * 0.17]], shade(color, 0.84));
    }
    for (const s of [-1, 1]) {
      const bar = (x0, y0, x1, y1) => { const z = (x, y) => s * (0.075 + 0.115 * (1 - Math.min(1, Math.hypot(x, (y - 0.06) * 0.9) / 0.7))); for (const [a, b, c, d] of x1 - x0 < 0.3 ? [[x0, y0, x1, 0.06], [x0, 0.06, x1, y1]] : [[x0, y0, 0, y1], [0, y0, x1, y1]]) facet(G, [[a, b, z(a, b)], [c, b, z(c, b)], [c, d, z(c, d)], [a, d, z(a, d)]], mix(color, 0xffffff, 0.5)); };
      bar(-0.07, -0.6, 0.07, 0.6);
      bar(-0.5, 0.12, 0.5, 0.26);
    }
    G.orb([0, 0.18, 0], [0.17, 0.17, 0.25], mix(color, 0xffffff, 0.62), { rows: 6, sides: 12, stuff: SKIN.BARE });
  },
  /** A stroke of lightning. */
  haste(G, color) {
    const bolt = [[0.1, 0.9], [0.56, 0.9], [0.2, 0.22], [0.52, 0.22], [-0.32, -0.92], [-0.04, -0.12], [-0.42, -0.12]];
    cut(G, bolt, inset(bolt, 0.075), 0.12, color, [[0, 1, 2, 6], [2, 5, 6], [2, 3, 5], [3, 4, 5]]);
  },
  /** A heart. */
  mend(G, color) {
    const n = 26;
    const P = Array.from({ length: n }, (_, k) => { const t = (k / n) * TAU; return [-0.044 * 16 * Math.sin(t) ** 3, 0.046 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) + 0.08]; });
    const c = [0, 0.1];
    const rows = [[1, 0], [0.93, 0.09], [0.76, 0.17], [0.5, 0.225], [0.22, 0.25]].map(([k, z]) => [drawn(P, k, c), z]);
    for (const s of [-1, 1]) {
      for (let q = 0; q < 4; q++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; const [[A, a], [B, b]] = [rows[q], rows[q + 1]]; facet(G, [[...A[k], s * a], [...A[j], s * a], [...B[j], s * b], [...B[k], s * b]], color, 0.8); }
      const [A, a] = rows[4];
      for (let k = 0; k < n; k++) facet(G, [[...A[k], s * a], [...A[(k + 1) % n], s * a], [0, 0.1, s * 0.255]], color, 0.8);
    }
  },
};

export function shrineSign(power, color) {
  const J = trio(43);
  SIGN[power](J[1], color);
  return pieces(...J);
}
