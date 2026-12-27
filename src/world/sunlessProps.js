import { SKIN, TAU, cross, go, hash3, leaves, lerp3, mix, pieces, shade, stroke, trio, unit } from './castleKit.js';
import { flame } from './furnish.js';
import { crust, roundAt, tuft } from './drownedKit.js';
import { pointed } from './dwarfKit.js';
import { dais, drawn } from './throneKit.js';

/**
 * What the dark elves built: the ward pylons that hold the sea off the Drowned Stair, and the columns, cold braziers,
 * black well, veil arches, banners and throne of the Sunless Court. Night-glass ground to an edge, worked silver, moons in
 * every state but full, and a violet light that warms nothing. Placed by src/world/sunlessCourt.js.
 */

const O = [0, 0, 0];
const UP = [0, 1, 0];
const X = [1, 0, 0];
const Z = [0, 0, 1];
const [ST, MB, AG, CL] = [SKIN.STONE, SKIN.MARBLE, SKIN.BRASS, SKIN.CLOTH];
/** Night-glass: the dark elves' black stone, with a violet cast. */
const GLASS = [0x1c1829, 0x231d34, 0x2a2340, 0x322a4b];
const DEEP = 0x100c18;
const EDGE = 0x51477a;
const SILVER = [0x8c92a8, 0xa4aac0, 0xbcc2d6, 0xd6daea];
const VIOLET = 0xb06aff;
const VIOLET_HI = 0xe2c4ff;
const VIOLET_DEEP = 0x6a2ad8;
const CLOTH = [0x2f1152, 0x381560, 0x431b70];
/** Cold fire is palest at its foot. */
const COLD = [0xf0e2ff, 0xc890ff, VIOLET, 0x8644ec, VIOLET_DEEP];
const glass = (k, s) => GLASS[Math.floor(hash3(k, s, 3, 911) * 4)];
const polar = (a, r = 1, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
/** A smooth curve through points: `n` pieces to each stretch. */
const bend = (a, b, c, n) => Array.from({ length: n + 1 }, (_, k) => {
  const t = k / n;
  return go(go(go(O, a, (1 - t) ** 2), b, 2 * t * (1 - t)), c, t * t);
});

/** The letters of the wards, each a few strokes in a box 1 high: stems, and bows like a moon's edge. */
const bow = (x, y, r, a0, a1) => Array.from({ length: 5 }, (_, k) => [x + Math.cos(a0 + ((a1 - a0) * k) / 4) * r, y + Math.sin(a0 + ((a1 - a0) * k) / 4) * r]);
const RUNES = [
  [[[0, -0.5], [0, 0.5]], bow(0, 0.18, 0.26, -1.4, 1.4)],
  [bow(0, 0, 0.42, 0.9, 5.4), [[0, -0.1], [0, 0.5]]],
  [[[-0.2, -0.5], [0.12, 0], [-0.2, 0.5]], [[0.22, -0.3], [0.22, 0.3]]],
  [[[0, -0.5], [0, 0.5]], [[-0.26, 0.1], [0, 0.36], [0.26, 0.1]], [[-0.18, -0.3], [0.18, -0.3]]],
  [bow(0, 0.14, 0.3, 0, 3.14), [[0, -0.5], [0, 0.44]]],
];
/** One of them alight on a face: `at(a, b)` puts it, `n` is the way it looks. */
const rune = (G, k, h, at, n) => {
  for (const s of RUNES[((k % 5) + 5) % 5]) stroke(G, s, h * 0.17, (a, b) => at(a * h, b * h), n, VIOLET, { stuff: SKIN.BARE });
};

/** A silver moon with its horns along `v`, about c on a face looking along u × v: thin at the horns, a ridge along its back. */
function moon(K, c, u, v, r, deep = 0.05, { n = 8, open = 0.62, color = SILVER[2] } = {}) {
  const f = unit(cross(u, v));
  const at = (t, q, h) => {
    const a = Math.PI / 2 + open + (TAU - open * 2) * t;
    return go(go(go(c, u, Math.cos(a) * q), v, Math.sin(a) * q), f, h);
  };
  const wide = (t) => r * 0.36 * Math.sin(t * Math.PI) ** 0.8;
  K.next();
  K.of(AG, f);
  for (let k = 0; k < n; k++) {
    const [s, t] = [k / n, (k + 1) / n];
    const m = go(at((s + t) / 2, r, 0), c, -1);
    for (const [q, w, c2] of [[0, 1, color], [1, -1, shade(color, 0.78)]]) {
      const e = (x) => (q ? r - wide(x) : r);
      const pts = [at(s, e(s), 0), at(t, e(t), 0), at(t, r - wide(t) * 0.45, t < 1 ? deep : 0), at(s, r - wide(s) * 0.45, k ? deep : 0)];
      K.face(k ? (k < n - 1 ? pts : pts.slice(0, 2).concat([pts[3]])) : [pts[1], pts[2], pts[0]], go(go(O, f, 1), m, w * 0.8), c2);
    }
  }
  K.of();
}

/** Rings of points one over another, skinned: `rings` lists [points, colour of the faces above it]. */
function skin(K, rings, stuff, tone = (c) => c) {
  K.next();
  K.of(stuff, UP);
  for (let k = 0; k < rings.length - 1; k++) {
    const [[A, c], [B]] = [rings[k], rings[k + 1]];
    if (c == null) continue;
    const mid = A.concat(B).reduce((s, p) => go(s, p, 1 / (A.length * 2)), O);
    for (let j = 0; j < A.length; j++) {
      const i = (j + 1) % A.length;
      const m = lerp3(lerp3(A[j], A[i], 0.5), lerp3(B[j], B[i], 0.5), 0.5);
      const P = [A[j], A[i], B[i], B[j]];
      const n = cross(go(A[i], A[j], -1), go(lerp3(B[j], B[i], 0.5), lerp3(A[j], A[i], 0.5), -1));
      const o = go(m, mid, -1);
      K.face(P, n[0] * o[0] + n[1] * o[1] + n[2] * o[2] > 0 ? n : go(O, n, -1), tone(c, j, k), { rims: [0, 1, 0, 1] });
    }
  }
  K.of();
}
/** A square of half width `r` with its corners cut by `e` of that. */
const cutSquare = (r, y, e = 0.3) => [[1, -1 + e], [1, 1 - e], [1 - e, 1], [-1 + e, 1], [-1, 1 - e], [-1, -1 + e], [-1 + e, -1], [1 - e, -1]].map(([x, z]) => [x * r, y, z * r]);

/**
 * A ward pylon: a four-sided needle of night-glass `h` strides tall, clasped in silver, with runes that glow up two of its
 * faces and a shard of violet crystal held over its point by three silver thorns.
 */
export function buildWardPylon(h = 9, seed = 0) {
  const [K, G] = trio(seed + 300);
  const r = (y) => Math.max(0.075, 0.625 * Math.max(0, 1 - y / h) ** 0.8 + 0.075);
  // Two steps of plinth, their edges ground back.
  skin(K, [[cutSquare(0.875, 0, 0.18), GLASS[1]], [cutSquare(0.875, 0.5, 0.18), EDGE], [cutSquare(0.8, 0.6, 0.2), GLASS[2]], [cutSquare(0.76, 0.62, 0.2), GLASS[0]], [cutSquare(0.76, 0.92, 0.2), EDGE], [cutSquare(0.66, 1.02, 0.22), null]], ST);
  const clasps = [];
  for (let y = 1.5; y < h - 0.8; y += 2.75) clasps.push(y);
  // The needle itself, in as many lengths as its curve needs.
  const cuts = [1.0];
  for (const y of clasps) cuts.push(y + 0.1, y + 1.45);
  const ys = [...new Set(cuts.filter((y) => y < h - 0.3))].concat([h - 0.3, h]);
  skin(K, ys.map((y, k) => [cutSquare(y < h ? r(y) : 0.02, y), k < ys.length - 1 ? glass(k, seed) : null]), ST, (c, j, k) => (j % 2 ? mix(c, EDGE, 0.55) : shade(c, 0.92 + hash3(j, k, seed, 912) * 0.24)));
  for (const y of clasps) {
    const e = (yy, o) => cutSquare(r(yy) + o, yy, 0.3);
    skin(K, [[e(y - 0.02, 0.0), SILVER[0]], [e(y, 0.05), SILVER[2]], [e(y + 0.2, 0.045), SILVER[3]], [e(y + 0.23, 0), null]], AG);
    // A thorn stands up from the clasp along each cut corner.
    for (let k = 0; k < 4; k++) {
      const a = ((k + 0.5) / 4) * TAU;
      const at = (yy, o) => polar(a, r(yy) * 1.2 + o, yy);
      K.line([at(y + 0.12, 0.03), at(y + 0.36, 0.045), at(y + 0.66, 0.02)], (t) => 0.045 * (1 - t) + 0.006, SILVER[1], { sides: 4, stuff: AG });
    }
  }
  for (const s of [-1, 1]) {
    let k = 0;
    for (let y = 1.42; y < h - 0.9; y += 0.62, k++) {
      if (clasps.some((c) => Math.abs(c + 0.1 - y) < 0.36) || hash3(k, s + 1, seed, 913) < 0.12) continue;
      const size = Math.min(0.54, r(y) * 1.5);
      rune(G, k * 2 + seed + s, size, (a, b) => [a * s, y + b, s * (r(y + b) + 0.012)], [0, 0.1, s]);
    }
  }
  // The shard, and what holds it.
  const y0 = h + 0.375;
  const facet = (rr, y, turn) => Array.from({ length: 6 }, (_, k) => polar(((k + turn) / 6) * TAU, rr * (k % 2 ? 0.86 : 1.08), y));
  const S = [[facet(0.008, y0, 0), VIOLET_DEEP], [facet(0.2, y0 + 0.44, 0), VIOLET], [facet(0.22, y0 + 0.64, 0.2), VIOLET_HI], [facet(0.008, h + 1.5, 0.2), null]];
  skin(G, S, SKIN.BARE, (c, j) => (j % 2 ? c : mix(c, VIOLET_HI, 0.3)));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    K.line(bend(polar(a, 0.05, h - 0.35), polar(a, 0.5, h + 0.2), polar(a, 0.2, h + 0.74), 6), (t) => 0.042 * (1 - t * 0.85), SILVER[2], { sides: 5, stuff: AG });
  }
  // The sea was here before the ward: barnacles and a little weed at its foot.
  crust(K, roundAt([0, 0, 0], 0.86, 0.06, 0.4), 5, 0.06, seed + 4);
  for (let k = 0; k < 3; k++) tuft(K, polar(hash3(k, seed, 1, 915) * TAU, 0.92, 0), { n: 3, len: 0.32, w: 0.06, seed: seed + k });
  return pieces(K, G);
}

/** A column of the court: eight slim shafts of night-glass grown round one, `h` strides tall, silver-shod, its head opening like a flower at night. */
export function buildCourtColumn(h = 11, r = 1.3, seed = 0) {
  const [K, G] = trio(seed + 320);
  const f = r + 0.6;
  const sides = 24;
  K.turn(O, 'y', [[f, 0], [f, 0.5, GLASS[1]], [f + 0.02, 0.52, SILVER[1], AG], [f + 0.02, 0.68, SILVER[2], AG], [f - 0.1, 0.74, SILVER[3], AG], [f - 0.12, 0.8, GLASS[2]], [f - 0.2, 1.0, GLASS[0]], [r + 0.06, 1.24, EDGE], [r + 0.1, 1.3, SILVER[2], AG], [r + 0.1, 1.4, SILVER[1], AG], [r - 0.1, 1.44, SILVER[0], AG]], { sides, stuff: ST });
  const lights = [Math.round((h / 0.2) * 0.34) * 0.2, h - 2.4];
  const spans = [[1.42, lights[0] - 0.16], [lights[0] + 0.36, lights[1] - 0.16], [lights[1] + 0.36, h - 1.7]];
  // Its shaft in section: eight half rounds with a sharp hollow between them.
  const N = 8;
  const ring = (y, q) => Array.from({ length: N * 4 }, (_, j) => polar(((j + 0.5 * (j % 4 ? 0 : 0)) / (N * 4)) * TAU + seed, q * [0.84, 0.965, 1, 0.965][j % 4], y));
  spans.forEach(([a, b], s) => {
    const rows = Math.max(1, Math.round((b - a) / 3.4));
    skin(K, Array.from({ length: rows + 1 }, (_, k) => [ring(a + ((b - a) * k) / rows, r * (1 - (0.05 * (a + ((b - a) * k) / rows)) / h)), k < rows ? glass(k + s * 7, seed) : null]), ST, (c, j, k) => shade(j % 4 === 0 || j % 4 === 3 ? shade(c, 0.72) : mix(c, EDGE, 0.24), 0.95 + hash3(j >> 2, k + s * 9, seed, 916) * 0.16));
  });
  // A ring of violet light between two of silver, a third of the way up and again under the head.
  for (const y of lights) {
    for (const e of [-0.2, 0.2]) K.turn([0, y + 0.1 + e, 0], 'y', [[r - 0.14, -0.1], [r + 0.06, -0.07, SILVER[1]], [r + 0.1, 0, SILVER[3]], [r + 0.06, 0.07, SILVER[2]], [r - 0.14, 0.1, SILVER[0]]], { sides, stuff: AG });
    G.turn([0, y + 0.1, 0], 'y', [[r - 0.02, -0.12], [r + 0.03, 0, VIOLET], [r - 0.02, 0.12, VIOLET_HI]], { sides });
    for (let k = 0; k < 4; k++) {
      const n = polar((k / 4) * TAU + seed + 0.4);
      moon(K, go([0, y + 0.1, 0], n, r + 0.1), cross(UP, n), UP, 0.3, 0.06, { n: 6 });
    }
  }
  K.turn(O, 'y', [[r * 0.8, h - 1.72], [r * 0.86, h - 1.5, GLASS[0]], [r + 0.02, h - 0.8, GLASS[1]], [f - 0.06, h - 0.36, GLASS[2]], [f, h - 0.34, SILVER[2], AG], [f, h - 0.2, SILVER[1], AG], [f - 0.06, h - 0.18, SILVER[0], AG], [f, h, GLASS[1]], [0, h, GLASS[0]]], { sides, stuff: ST });
  leaves(K, [0, h - 1.74, 0], 8, r * 0.88, 1.36, 0.62, SILVER[1], { spin: 0.5, wide: 0.62, stuff: AG });
  leaves(K, [0, h - 1.74, 0], 8, r * 0.86, 1.1, 0.46, GLASS[3], { stuff: ST, wide: 0.9 });
  return pieces(K, G);
}

/** A cold brazier: a silver bowl held by three horns on a night-glass stem, with a pale violet flame that gives no heat. */
export function buildColdBrazier(seed = 0) {
  const [K, G] = trio(seed + 340);
  const sides = 14;
  K.turn(O, 'y', [[0.75, 0], [0.75, 0.1, GLASS[1]], [0.68, 0.17, EDGE], [0.5, 0.2, GLASS[2]], [0.44, 0.26, SILVER[1], AG], [0.24, 0.32, SILVER[2], AG], [0.15, 0.55, GLASS[1]], [0.13, 0.84, GLASS[2]], [0.2, 0.88, SILVER[2], AG], [0.26, 0.98, SILVER[3], AG], [0.2, 1.08, SILVER[1], AG], [0.13, 1.12, SILVER[0], AG], [0.16, 1.5, GLASS[1]], [0.3, 1.72, GLASS[0]]], { sides: 10, stuff: ST });
  K.turn(O, 'y', [[0.12, 1.66], [0.5, 1.74, SILVER[0]], [0.84, 1.96, SILVER[1]], [0.98, 2.2, SILVER[2]], [1.0, 2.32, SILVER[3]], [0.9, 2.36, SILVER[3]], [0.8, 2.2, SILVER[1]]], { sides, stuff: AG });
  G.disc([0, 2.24, 0], 'y', 0.84, VIOLET_DEEP, { sides });
  // Three horns come up out of the foot, under the bowl and in over its lip.
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const pts = [...bend(polar(a, 0.42, 0.24), polar(a, 0.02, 1.2), polar(a, 0.56, 1.68), 5), ...bend(polar(a, 0.86, 1.92), polar(a, 1.12, 2.3), polar(a, 0.72, 2.66), 4)];
    K.line(pts, (t) => 0.055 * (1 - t * t * 0.8), t => (t > 0.7 ? SILVER[3] : SILVER[1]), { sides: 5, stuff: AG });
    const n = polar(a + Math.PI / 3);
    moon(K, go([0, 2.04, 0], n, 0.91), cross(UP, n), unit(go(UP, n, 0.5)), 0.17, 0.035, { n: 6 });
  }
  // Coals that were never lit: shards of the same crystal.
  for (let k = 0; k < 6; k++) {
    const p = polar((k / 6) * TAU + seed, 0.5 + hash3(k, seed, 2, 917) * 0.14, 2.2);
    K.crystal(p, go(UP, p, 0.5), 0.34 + hash3(k, seed, 1, 917) * 0.16, 0.09, () => mix(GLASS[3], VIOLET_DEEP, 0.4), { sides: 5, seed: k + seed * 7, bands: 1 });
  }
  flame(G, [0, 2.26, 0], 1.84, 0.56, COLD, { seed: seed * 3 + 2, tongues: 4 });
  return pieces(K, G);
}

/** The black well of the cloister: a low round kerb of night-glass and silver about water that holds no reflection, with a slow violet glow deep in it. */
export function buildBlackWell(r = 3.6, seed = 0) {
  const [K, G] = trio(seed + 360);
  const n = 24;
  const inn = r - 0.6;
  // The kerb, in stones; a silver coping with its joints between them.
  K.next();
  for (let k = 0; k < n; k++) {
    const [a, b] = [((k + 0.03) / n) * TAU, ((k + 0.97) / n) * TAU];
    const c = glass(k, seed);
    const P = (q, y) => [polar(a, q, y), polar(b, q, y)];
    const wall = (A, B, out, tone, stuff) => K.of(stuff).face([A[0], A[1], B[1], B[0]], out, tone, { rims: [1, 1, 1, 1] });
    const o = polar((a + b) / 2);
    K.next();
    wall(P(r, 0), P(r, 0.3), o, c, ST);
    wall(P(r, 0.3), P(r - 0.1, 0.38), go(o, UP, 1), EDGE, ST);
    wall(P(r - 0.1, 0.38), P(r - 0.1, 0.94), o, shade(c, 1.15), ST);
    wall(P(inn, 0.4), P(inn, 0.98), go(O, o, -1), shade(c, 0.8), ST);
  }
  K.of();
  K.turn(O, 'y', [[r - 0.14, 0.9], [r, 0.98, SILVER[1]], [r, 1.12, SILVER[2]], [r - 0.06, 1.2, SILVER[3]], [inn + 0.02, 1.2, SILVER[2]], [inn - 0.04, 1.14, SILVER[3]], [inn - 0.04, 0.96, SILVER[1]]], { sides: n * 2, stuff: AG });
  K.of(SKIN.BARE);
  K.disc([0, 0.78, 0], 'y', inn, 0x06040c, { sides: n });
  K.of();
  K.turn(O, 'y', [[r - 0.14, 0.02], [r - 0.14, 0.92, DEEP]], { sides: n });
  for (let k = 0; k < n; k++) K.face([polar((k / n) * TAU, inn + 0.03, 0.7), polar(((k + 1) / n) * TAU, inn + 0.03, 0.7), polar(((k + 1) / n) * TAU, inn + 0.03, 1), polar((k / n) * TAU, inn + 0.03, 1)], polar(((k + 0.5) / n) * TAU + Math.PI), DEEP);
  // Light drawn round and down into it, in arms that thin toward the middle.
  for (let arm = 0; arm < 5; arm++) {
    const m = 11;
    const at = (t, e) => {
      const a = (arm / 5) * TAU + t * 3.4 + seed;
      const q = (inn - 0.12) * (1 - t * 0.9);
      return polar(a + (e * (0.05 + 0.22 * Math.sin(t * Math.PI))) / (0.4 + q * 0.5), q, 0.8);
    };
    for (let k = 0; k < m; k++) {
      const [s, t] = [k / m, (k + 1) / m];
      if (hash3(k, arm, seed, 918) < 0.16) continue;
      G.next();
      G.face([at(s, -1), at(s, 1), at(t, 1), at(t, -1)], UP, mix(0x2a0f5c, VIOLET_DEEP, 0.25 + 0.75 * t * hash3(k, arm, seed, 919)));
    }
  }
  // Eight rune-stones stand on the coping, one for each house of the court.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const o = polar(a);
    const u = cross(UP, o);
    const P = (x, y, d) => go(go([0, 1.18 + y, 0], o, r - 0.3 + d), u, x);
    const shape = [[-0.15, 0], [0.15, 0], [0.13, 0.27], [0, 0.42], [-0.13, 0.27]];
    K.next();
    K.of(ST);
    for (const s of [-1, 1]) K.face(shape.map(([x, y]) => P(x, y, s * 0.07 * (1 - y * 0.7))), go(O, o, s), GLASS[2]);
    for (let i = 1; i < 5; i++) {
      const [[x0, y0], [x1, y1]] = [shape[i], shape[(i + 1) % 5]];
      const e = (y) => 0.07 * (1 - y * 0.7);
      K.face([P(x0, y0, -e(y0)), P(x0, y0, e(y0)), P(x1, y1, e(y1)), P(x1, y1, -e(y1))], go(go(O, UP, x0 - x1), u, y1 - y0), EDGE);
    }
    K.of();
    for (const s of [-1, 1]) rune(G, k, 0.3, (x, y) => P(x * s, y + 0.18, s * (0.068 - y * 0.05)), go(O, o, s));
  }
  return pieces(K, G);
}

/**
 * The frame a veil hangs in: two ribs of night-glass, `span` strides apart at the floor, that lean in and meet in a point over
 * the way, clasped and beaded with silver, thorned along their backs, with a silver moon at the point.
 */
export function buildVeilArch(span, seed = 0) {
  const [K, G] = trio(seed + 380);
  const [half, spring, tip] = [span / 2, 4.4, 8.3];
  const inner = (y) => pointed(half, y - spring, tip - spring);
  const ys = [0.5, 1.8, 3.1, 4.4, 5.1, 5.8, 6.4, 7.0, 7.5, 7.95, 8.3];
  for (const s of [-1, 1]) {
    const line = ys.map((y) => [s * inner(y), y]);
    const out = line.map((p, k) => {
      const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(ys.length - 1, k + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return k < ys.length - 1 ? [(s * (b[1] - a[1])) / l, (-s * (b[0] - a[0])) / l] : [0, 1];
    });
    // A blade in section: a bead on its inner edge, a sharp back, thinner as it climbs.
    const sect = (k) => {
      const w = 0.8 - 0.34 * Math.max(0, (ys[k] - spring) / (tip - spring));
      const P = (e, z) => [line[k][0] + out[k][0] * e * w, line[k][1] + out[k][1] * e * w, z];
      return [P(0, -0.16), P(0.18, -0.36), P(0.62, -0.26), P(1, 0), P(0.62, 0.26), P(0.18, 0.36), P(0, 0.16)];
    };
    skin(K, ys.map((_, k) => [sect(k), k < ys.length - 1 ? glass(k, seed + s) : null]), ST, (c, j) => (j === 6 ? SILVER[1] : j === 0 || j === 5 ? mix(c, EDGE, 0.6) : c));
    // Its foot, and silver clasps where a length of it ends.
    K.in([s * (half + 0.4), 0, 0], 0, () => {
      skin(K, [[cutSquare(0.5, 0, 0.2), GLASS[1]], [cutSquare(0.5, 0.36, 0.2), EDGE], [cutSquare(0.42, 0.46, 0.2), SILVER[1]], [cutSquare(0.43, 0.6, 0.24), SILVER[3]], [cutSquare(0.3, 0.64, 0.24), null]], ST);
    });
    for (const k of [2, 4, 6]) {
      const [A, n] = [sect(k), [-out[k][1] * s, out[k][0] * s]];
      const mid = A.reduce((m, p) => go(m, p, 1 / 7), O);
      const grow = (e, d) => A.map((p) => go(go(mid, go(p, mid, -1), 1 + e), [n[0], n[1], 0], d));
      skin(K, [[grow(0.02, -0.12), SILVER[0]], [grow(0.16, -0.08), SILVER[2]], [grow(0.16, 0.08), SILVER[3]], [grow(0.02, 0.12), null]], AG);
    }
    for (let k = 1; k < ys.length - 2; k++) {
      const b = sect(k)[3];
      const d = [out[k][0], out[k][1], 0];
      K.line([go(b, d, -0.08), go(go(b, d, 0.1), UP, 0.16), go(go(b, d, 0.12), UP, 0.42)], (t) => 0.05 * (1 - t) + 0.006, SILVER[k % 2 ? 1 : 2], { sides: 4, stuff: AG });
    }
    // Drops of violet light down the front of each rib.
    for (let y = 0.9; y < 4.4; y += 0.6) {
      const c = [s * (half + 0.17), y, -0.37];
      for (const q of [-1, 1]) for (const [dy, w] of [[0.18, 1], [-0.12, -1]]) G.face([go(c, UP, dy), go(c, X, q * 0.075), go(c, Z, -0.075)], [q, w * 0.4, -1], w > 0 ? VIOLET : VIOLET_DEEP);
    }
  }
  moon(K, [0, 9.3, 0.02], X, UP, 0.76, 0.1, { n: 10, open: 1.1, color: SILVER[3] });
  moon(K, [0, 9.3, -0.02], [-1, 0, 0], UP, 0.76, 0.1, { n: 10, open: 1.1, color: SILVER[3] });
  K.line([[0, 8.1, 0], [0, 8.64, 0]], (t) => 0.2 - t * 0.12, SILVER[1], { sides: 6, stuff: AG });
  return pieces(K, G);
}

/** A banner of the Dark Prince on a silver pole: violet cloth, a silver crescent with a black sun in its horns. */
export function buildCourtBanner(seed = 0) {
  const [K] = trio(seed + 400);
  K.turn(O, 'y', [[0.26, 0], [0.24, 0.1, GLASS[2], ST], [0.1, 0.16, SILVER[0]], [0.08, 0.5, SILVER[1]], [0.066, 6.86, SILVER[1]], [0.1, 6.9, SILVER[3]], [0.1, 6.96, SILVER[2]], [0.02, 7.0, SILVER[1]]], { sides: 7, stuff: AG });
  moon(K, [0, 7.1, 0], X, UP, 0.15, 0.03, { n: 5 });
  moon(K, [0, 7.1, 0], [-1, 0, 0], UP, 0.15, 0.03, { n: 5 });
  K.line([[0, 6.68, 0], [1.1, 6.72, 0], [2.12, 6.62, 0]], (t) => 0.036 - t * 0.012, SILVER[2], { sides: 5, stuff: AG });
  const [x0, wide, top, tall] = [0.24, 1.86, 6.62, 3.86];
  const hang = (a, b) => Math.sin(a * 5.2 + b * 2.2 + seed * 1.7) * 0.075 * (0.3 + b) + Math.sin(b * 4 + seed) * 0.05 * b;
  const P = (a, b, d = 0) => [x0 + wide * a, top - tall * b, hang(a, b) + d];
  const [nu, nv] = [6, 7];
  // The tail is cut in two points.
  const end = (i) => 0.84 + Math.abs(i / nu - 0.5) * 0.32;
  K.of(CL);
  K.cloth(nu, nv, (i, j) => P([0, 0.07, 0.3, 0.5, 0.7, 0.93, 1][i], (j / nv) * end(i)), (i) => (i === 0 || i === nu - 1 ? SILVER[0] : CLOTH[(i + seed) % 3]), { out: Z, thin: 0.02 });
  K.of();
  for (const s of [-1, 1]) {
    const lay = (x, y) => P(0.5 + x / wide, 0.4 - y / tall, s * 0.034);
    const n = [0, 0, s];
    stroke(K, Array.from({ length: 11 }, (_, k) => {
      const a = Math.PI / 2 + 0.62 + (TAU - 1.24) * (k / 10);
      return [Math.cos(a) * 0.56, Math.sin(a) * 0.56 - 0.05];
    }), (t) => 0.02 + 0.17 * Math.sin(t * Math.PI), lay, n, SILVER[2]);
    K.of(CL).face(Array.from({ length: 10 }, (_, k) => lay(Math.cos((k / 10) * TAU) * 0.27, 0.22 + Math.sin((k / 10) * TAU) * 0.27)), n, 0x0a0712);
    K.of();
  }
  return pieces(K);
}

/**
 * The Sunless Throne on its dais: three broad steps of night-glass edged in silver, `w` strides wide and `d` deep, and on top
 * a high seat whose back rises in three blades, the middle one holding a black sun ringed in violet fire. The seat faces +z
 * (down the hall).
 */
export function buildSunlessThrone(w = 16, d = 10, seed = 0) {
  const [K, G] = trio(seed + 420);
  dais(K, w, d, GLASS, { c: SILVER[1], stuff: AG, floor: MB }, CLOTH.slice(1), SILVER[0], seed + 1, { steps: 3, rise: 0.5, run: 1.2, back: 4 });
  K.in([0, 1.5, 0], 0, () => G.in([0, 1.5, 0], 0, () => {
    // The seat: a block with a hollowed front, a silver frame, a cushion.
    K.box(-2.0, 0, 0.72, 2.0, 0.28, 4.18, GLASS[1], { stuff: ST, skip: 'n', keep: true });
    drawn(K, [-2.0, 0.28, 4.18], [4.0, 0, 0], UP, Z, [[0, 0], [0.01, 0.05, SILVER[2]], [0.08, 0.05, SILVER[2]], [0.1, -0.24, SILVER[3]]], AG);
    K.box(-1.46, 0.28, 1.4, 1.46, 1.05, 3.9, GLASS[2], { stuff: ST, skip: 'n' });
    for (let k = -1; k <= 1; k++) moon(K, [k * 0.9, 0.68, 3.9], X, UP, 0.24, 0.05, { n: 6 });
    drawn(K, [-1.5, 1.0, 3.9], [3.0, 0, 0], UP, Z, [[0, 0], [0.02, 0.1, SILVER[1]], [0.12, 0.1, SILVER[2]], [0.14, -0.3, SILVER[3]]], AG);
    K.of(CL);
    K.cloth(7, 6, (i, j) => {
      const [a, b] = [i / 3.5 - 1, j / 3 - 1];
      return [a * 1.4, 1.1 + Math.max(0, (1 - a ** 4) * (1 - b ** 4)) ** 0.5 * 0.26, 2.62 + b * 1.24];
    }, () => CLOTH[2], { out: UP, thin: 0 });
    K.of();
    for (const s of [-1, 1]) {
      // Arms: a blade of glass swept up to the front, a moon on its end.
      const side = [[0, 1.4], [0, 3.7], [1.3, 3.95], [1.95, 4.1], [2.3, 3.95], [2.06, 3.4], [1.86, 2.4], [1.9, 1.4]];
      K.next();
      K.of(ST);
      for (const q of [-1, 1]) for (const f of [[0, 1, 6, 7], [1, 2, 5, 6], [2, 3, 4, 5]]) K.face(f.map((i) => [s * (1.76 + q * 0.26), side[i][0], side[i][1]]), [s * q, 0, 0], shade(GLASS[1], q > 0 ? 1.1 : 0.9));
      for (let i = 1; i < 7; i++) {
        const [a, b] = [side[i], side[i + 1]];
        K.of(i > 3 ? AG : ST).face([-1, 1].flatMap((q) => (q < 0 ? [a, b] : [b, a]).map(([y, z]) => [s * (1.76 + q * 0.26), y, z])), [0, b[1] - a[1] < 0 ? 1 : -0.3, b[0] - a[0] > 0 ? 1 : -0.2], i > 3 ? SILVER[1] : GLASS[2]);
      }
      K.of();
      moon(K, [s * 1.76, 1.62, 4.06], X, unit([0, 1, 0.12]), 0.24, 0.05, { n: 6 });
    }
    // The back: three blades with silver edges, the middle one half as tall again.
    const blade = (cx, wide, top, z0, z1, lean) => {
      const m = 7;
      const at = (t, e, z) => {
        const y = top * t;
        const half = wide * (t < 0.62 ? 1 - 0.1 * Math.sin((t / 0.62) * Math.PI) : Math.max(0.02, 1 - ((t - 0.62) / 0.38) ** 1.5));
        return [cx + lean * t * t + e * half, y, z];
      };
      K.next();
      for (let k = 0; k < m; k++) {
        const [a, b] = [k / m, (k + 1) / m];
        for (const e of [-1, 1]) {
          K.of(ST, UP);
          K.face([at(a, 0, z1), at(a, e * 0.8, z1 - 0.14), at(b, e * 0.8, z1 - 0.14), at(b, 0, z1)], [e * 0.25, 0, 1], shade(glass(k, seed + 5), e > 0 ? 1.3 : 1), { rims: [0, 0, 0, 0] });
          K.of(AG, UP).face([at(a, e * 0.8, z1 - 0.14), at(a, e, z1 - 0.2), at(b, e, z1 - 0.2), at(b, e * 0.8, z1 - 0.14)], [e * 0.4, 0, 1], SILVER[e > 0 ? 2 : 1], { rims: [0, 1, 0, 1] });
          K.face([at(a, e, z1 - 0.2), at(a, e, z0), at(b, e, z0), at(b, e, z1 - 0.2)], [e, 0.2, 0], SILVER[0]);
        }
        K.of(ST, UP).face([at(a, -1, z0), at(a, 1, z0), at(b, 1, z0), at(b, -1, z0)], [0, 0, -1], GLASS[0]);
      }
      K.of();
    };
    for (const s of [-1, 1]) blade(s * 1.42, 0.86, 7.0, 0.76, 1.24, s * 0.42);
    blade(0, 1.12, 9.3, 0.76, 1.5, 0);
    // Violet cloth buttoned down the middle of it, to over a prince's head.
    K.of(CL);
    K.cloth(6, 8, (i, j) => [((i / 3 - 1) * 0.84), 1.2 + j * 0.44, 1.5 + 0.06 - Math.abs(i / 3 - 1) * 0.1 + (i % 2 && j % 2 ? 0.05 : 0)], () => CLOTH[1], { out: Z, thin: 0 });
    K.of();
    for (let j = 1; j < 8; j += 2) for (const i of [-1, 0, 1]) K.turn([i * 0.56, 1.2 + j * 0.44, 1.6 - Math.abs(i) * 0.07], 'z', [[0.05, 0], [0, 0.04, SILVER[3]]], { sides: 5, stuff: AG });
    // The black sun, its ring of fire, and the moon that carries it.
    const sun = [0, 6.75, 1.56];
    const at = (a, q, z) => [Math.cos(a) * q, 6.75 + Math.sin(a) * q, z];
    const m = 20;
    for (let k = 0; k < m; k++) {
      const [a, b] = [(k / m) * TAU, ((k + 1) / m) * TAU];
      K.of(SKIN.BARE).face([at(a, 0.66, 1.62), at(b, 0.66, 1.62), [0, 6.75, 1.76]], Z, 0x07050c);
      K.of(AG).face([at(a, 1.0, 1.42), at(b, 1.0, 1.42), at(b, 0.94, 1.56), at(a, 0.94, 1.56)], at((a + b) / 2, 1, 0).map((v, i) => (i === 1 ? v - 6.75 : v)), SILVER[1]);
      G.face([at(a, 0.66, 1.6), at(b, 0.66, 1.6), at(b, 0.95, 1.57), at(a, 0.95, 1.57)], Z, k % 2 ? VIOLET : VIOLET_DEEP);
      const long = 1.12 + hash3(k, seed, 4, 921) * 0.34;
      G.face([at(a, 0.93, 1.55), at(b, 0.93, 1.55), at((a + b) / 2 + 0.09, long, 1.5)], Z, k % 2 ? VIOLET_HI : VIOLET);
    }
    K.of();
    moon(K, sun, X, UP, 1.62, 0.16, { n: 12, open: 0.9, color: SILVER[3] });
    // A cold flame in a silver cup at each front corner of the top step.
    for (const s of [-1, 1]) {
      const c = [s * (w / 2 - 2.625), 0, d - 3.1];
      K.turn(c, 'y', [[0.32, 0], [0.28, 0.1, GLASS[2], ST], [0.1, 0.2, SILVER[1]], [0.08, 0.8, GLASS[1], ST], [0.14, 0.86, SILVER[3]], [0.08, 0.94, SILVER[2]], [0.1, 1.16, SILVER[1]], [0.42, 1.38, SILVER[1]], [0.52, 1.62, SILVER[2]], [0.46, 1.66, SILVER[3]], [0.4, 1.56, SILVER[0]]], { sides: 10, stuff: AG });
      for (let k = 0; k < 3; k++) K.line(bend(go(c, polar((k / 3) * TAU + 0.5, 0.3, 1.24), 1), go(c, polar((k / 3) * TAU + 0.5, 0.72, 1.6), 1), go(c, polar((k / 3) * TAU + 0.5, 0.42, 1.98), 1), 4), (t) => 0.034 * (1 - t * 0.85), SILVER[2], { sides: 4, stuff: AG });
      G.disc(go(c, UP, 1.58), 'y', 0.42, VIOLET_DEEP, { sides: 10 });
      flame(G, go(c, UP, 1.58), 1.5, 0.34, COLD, { seed: seed + s + 5, tongues: 3 });
    }
  }));
  return pieces(K, G);
}
