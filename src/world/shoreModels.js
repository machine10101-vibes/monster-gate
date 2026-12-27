import { hash3, mix, shade } from '../engine/voxel.js';
import { Cutter, arc, go, lerp3, partsOf } from './cutKit.js';

/**
 * What a tide leaves: rounded pebbles, bleached driftwood, shells, starfish and crabs. Shared by every shore, so a beach
 * on one coast has the same shells as a beach on another. Sizes are in metres.
 */

const DRY = [0xc4baa4, 0xb0a58e, 0xd2c9b6, 0x9c917c];
const SANDS = [0xf0dca8, 0xe6d09a, 0xf6e6ba, 0xdcc48c];
const h = (seed) => (a, b = 0) => hash3(a, b, seed, 601);

/** A scatter of worn stones, the biggest in the middle: grey ones may carry moss, dark ones a pale band. */
export function buildShorePebbles(seed, tone = 'grey') {
  const S = new Cutter();
  const R = h(seed);
  const base = { sand: [0xc4ae88, 0xad946c, 0xd4c29e, 0x9c8a6e], dark: [0x4e4e58, 0x62616a, 0x3e3d46, 0x585560], grey: [0x959aa0, 0x7c8187, 0xaeb0b1, 0x8d8576] }[tone] || [0x959aa0, 0x7c8187, 0xaeb0b1, 0x8d8576];
  const n = 6 + (seed % 4);
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + seed;
    const r = i === 0 ? 0 : 0.27 + R(i, 1) * 0.36;
    const w = i === 0 ? 0.25 + R(0, 2) * 0.06 : 0.07 + R(i, 2) * 0.13;
    const d = w * (0.72 + R(i, 3) * 0.4);
    const t = w * (0.5 + R(i, 4) * 0.2);
    const c = base[i % 4];
    const p = [Math.cos(a) * r, t * 0.45, Math.sin(a) * r];
    S.ball(p, [w, t, d], (v) => shade(c, 0.86 + v * 0.24), { rows: i < 3 ? 5 : 4, sides: i < 3 ? 8 : 6, seed: seed + i, rough: 0.14, foot: 0.66 });
    // A pale vein round one or two of them, moss on the back of a grey one.
    if (i % 4 === 1) S.tube([go(p, [0.12 * w, 0.99, 0], -t * 0.1), go(p, [0.12 * w, 0.99, 0], t * 0.16)], w * 0.95, mix(c, 0xf2eee2, 0.55), { sides: 8, squash: d / w, seed: seed + i, rough: 0.04 });
    if (tone === 'grey' && i % 3 === 0 && R(i, 5) > 0.4) S.mound(p[0], p[2], [w * 0.72, d * 0.72], t * 0.34, [0x4f8a3c, 0x5c9a44, 0x6aa84c], { seed: seed + i, rings: 2, sides: 7, y: p[1] + t * 0.7, hem: 0 });
  }
  return partsOf(S);
}

/** One bleached limb along `pts`: grain in long strips, a cup worn in its thick end, the thin end splintered. */
function limb(S, pts, r0, r1, seed, sides = 7) {
  const r = (t) => (r0 + (r1 - r0) * t) * (1 + Math.sin(t * 9 + seed) * 0.07);
  S.tube(pts, r, (t, up, k, j) => shade(DRY[Math.floor(hash3(k >> 1, j, seed, 602) * 4)], up > 0.5 ? 1.08 : up < -0.4 ? 0.74 : 0.96), { sides, seed, rough: 0.16, capB: 0xe0d8c6 });
  // Checks in the grain: thin dark lines along its back.
  for (let k = 1; k < pts.length - 1; k += 2) {
    const [a, b] = [pts[k], pts[k + 1]];
    const w = r(k / (pts.length - 1));
    const s = (hash3(k, seed, 1, 603) - 0.5) * w;
    const y = Math.sqrt(Math.max(0, w * w - s * s)) * 1.02;
    S.flat([[a[0], a[1] + y, a[2] + s - 0.008], [b[0], b[1] + y, b[2] + s], [a[0], a[1] + y, a[2] + s + 0.008]], [0, 1, 0], 0x74694f);
  }
}

const path = (a, b, c, n, seed, wob = 0.05) => arc(a, b, c, n).map((p, k) => [p[0], p[1] + (hash3(k, seed, 1, 604) - 0.5) * wob, p[2] + (hash3(k, seed, 2, 604) - 0.5) * wob]);

/** A driftwood limb: a slow bend along x with a forked arm and broken stubs, sand banked against it. */
export function buildDriftwood(seed) {
  const S = new Cutter();
  const R = h(seed + 20);
  const bend = (R(1) - 0.5) * 0.7;
  const rise = 0.1 + R(2) * 0.18;
  const main = path([-1.55, 0.19, -bend * 0.3], [0, 0.2 + rise * 0.3, bend], [1.55, 0.12 + rise, -bend * 0.4], 10, seed);
  limb(S, main, 0.23, 0.07, seed);
  S.rings(main[0], [-1, 0.1, 0], 0.215, { wood: 0xc9bda4, bark: 0x8f8468, seed, sides: 7, count: 2 });
  const f = main[4 + (seed % 2)];
  limb(S, path(f, go(f, [0.5, 0.28, 0.42], 1), go(f, [0.95, 0.52, 0.66], 1), 5, seed + 1), 0.1, 0.03, seed + 1, 6);
  const q = main[7];
  limb(S, path(q, go(q, [0.2, 0.24, -0.26], 1), go(q, [0.34, 0.44, -0.42], 1), 3, seed + 2, 0.02), 0.055, 0.018, seed + 2, 5);
  for (const k of [2, 3, 6]) {
    const p = main[k];
    S.prism([p[0], p[1] + 0.12, p[2]], [0.3, 1, (R(k, 5) - 0.5) * 1.6], 0.17, 0.04, 0x9c917c, { sides: 5, shoulder: 0.8, tip: 0xe0d8c6 });
  }
  // A knot-hole, and a strand of weed over it.
  const w = main[5];
  for (let k = 0; k < 4; k++) S.leaf({ at: [w[0] + k * 0.05, w[1] + 0.15, w[2]], yaw: 1.5708 + (k - 1.5) * 0.2, up: 0.2, down: -1.5, len: 0.34 + R(k, 6) * 0.1, w: [0.04, 0.05, 0.02], color: k % 2 ? 0x3e6b34 : 0x587f3a });
  for (let k = 0; k < 3; k++) S.mound(-1.1 + k * 1.05, (k % 2 ? -0.24 : 0.24) + bend * 0.2, [0.46, 0.24], 0.1, SANDS, { seed: seed + k, rings: 2, sides: 8, hem: 0.03 });
  return partsOf(S);
}

/** Larger wrack for the southern shores: a long bole with arms (1), a root plate still on its trunk (2), a snapped double bend (3). */
export function buildDriftBole(seed) {
  const S = new Cutter();
  const R = h(seed + 40);
  if (seed === 2) {
    const c = [-1, 0.52, 0];
    S.lump(c, [0.42, 0.44, 0.46], (up, k) => DRY[k % 4], { n: 12, seed, under: 1 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + R(i) * 0.5;
      const l = 0.55 + R(i, 1) * 0.45;
      const e = [c[0] - 0.12 - R(i, 2) * 0.3, Math.max(0.04, c[1] + Math.sin(a) * l), Math.cos(a) * l];
      limb(S, path(c, [c[0] - 0.05, c[1] + Math.sin(a) * l * 0.6 + 0.08, Math.cos(a) * l * 0.55], e, 4, seed + i), 0.14, 0.03, seed + i, 5);
    }
    const bole = path([-0.9, 0.56, 0], [0.2, 0.66, 0.1], [1.75, 0.26, 0], 9, seed);
    limb(S, bole, 0.28, 0.16, seed, 8);
    S.rings(bole[9], [1, -0.2, 0], 0.15, { wood: 0xcdc2aa, bark: 0x8f8468, seed, sides: 8, count: 2 });
    S.prism(go(bole[6], [0, 0.2, 0], 1), [0.4, 1, 0.5], 0.3, 0.06, 0xb0a58e, { sides: 5, shoulder: 0.8, tip: 0xe0d8c6 });
  } else {
    const bole = seed === 1 ? path([-1.6, 0.3, -0.24], [-0.2, 0.42, 0.06], [1.5, 0.22, -0.24], 11, seed) : [...path([-1.7, 0.24, -0.5], [-0.6, 0.46, -0.12], [0.26, 0.3, 0], 6, seed), ...path([0.26, 0.3, 0], [0.7, 0.24, 0.3], [1.3, 0.42, 0.5], 4, seed + 1).slice(1)];
    limb(S, bole, 0.27, 0.12, seed, 8);
    S.rings(bole[0], [-1, 0, 0], 0.25, { wood: 0xcdc2aa, bark: 0x8f8468, seed, sides: 8, count: 3 });
    const arms = seed === 1 ? [[4, [0.22, 0.5, -0.1], [0.56, 0.74, -0.34]], [7, [0.16, 0.34, 0.26], [0.4, 0.56, 0.52]], [2, [-0.1, 0.24, 0.2], [-0.14, 0.42, 0.4]]] : [[3, [0.26, 0.5, -0.16], [0.62, 0.92, -0.4]], [5, [0.24, 0.32, 0.26], [0.5, 0.62, 0.46]]];
    for (const [k, m, e] of arms) limb(S, path(bole[k], go(bole[k], m, 1), go(bole[k], e, 1), 4, seed + k), 0.1, 0.03, seed + k, 6);
  }
  for (let k = 0; k < 5; k++) S.mound(-1.35 + k * 0.68, (k % 2 ? -0.26 : 0.3) * (0.7 + R(k, 7) * 0.5), [0.52, 0.32], 0.13, SANDS, { seed: seed + k, rings: 2, sides: 8, hem: 0.03 });
  for (let k = 0; k < 4; k++) S.lump([-1 + k * 0.7, 0.03, k % 2 ? 0.5 : -0.48], [0.05, 0.035, 0.05], k % 2 ? 0xf4ead8 : 0xe0b09c, { n: 6, seed: k });
  return partsOf(S);
}

/** A scallop half lying hollow side down: ribs fanning from a hinge with two ears. `at` is its hinge, `yaw` the way it opens. */
function scallop(S, at, yaw, size, [rib, web, lip]) {
  const n = 9;
  const P = (k, t) => {
    const a = yaw + (k / n - 0.5) * 2.5;
    const up = Math.sin(t * 2.7) * 0.42 * size * Math.cos((k / n - 0.5) * 2.2);
    const l = size * t * (1 - Math.abs(k / n - 0.5) * 0.3) * (k % 2 ? 0.96 : 1);
    return [at[0] + Math.cos(a) * l, at[1] + Math.max(0.006, up + (k % 2 ? 0 : size * 0.035 * t)), at[2] + Math.sin(a) * l];
  };
  for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) {
    const [t0, t1] = [0.06 + j * 0.235, 0.06 + (j + 1) * 0.235];
    S.flat([P(k, t0), P(k, t1), P(k + 1, t1), P(k + 1, t0)], [0, 1, 0], mix(k % 2 ? web : rib, lip, j === 3 ? 0.55 : j === 1 ? 0.18 : 0));
  }
  for (const s of [-1, 1]) {
    const a = yaw + s * 1.35;
    S.flat([go(at, [0, 0.02, 0], 1), [at[0] + Math.cos(a) * size * 0.28, at[1] + 0.012, at[2] + Math.sin(a) * size * 0.28], [at[0] + Math.cos(yaw + s * 0.7) * size * 0.3, at[1] + 0.03, at[2] + Math.sin(yaw + s * 0.7) * size * 0.3]], [0, 1, 0], web);
  }
  S.lump(go(at, [0, size * 0.07, 0], 1), size * 0.09, shade(lip, 0.86), { n: 6, seed: 3, under: 1 });
}

/** A whelk on its side: whorls drawing in to a point, spines along the shoulder, a pink mouth. */
function whelk(S, at, yaw, size, [pale, dark, mouth], seed) {
  const f = [Math.cos(yaw), 0, Math.sin(yaw)];
  const s = [-f[2], 0, f[0]];
  const pts = [];
  const prof = [0.16, 0.7, 1, 0.92, 0.72, 0.58, 0.4, 0.3, 0.16, 0.03];
  for (let k = 0; k <= 9; k++) pts.push([at[0] + f[0] * size * (k / 9 - 0.42), at[1] + size * 0.24 * (0.9 - k * 0.055), at[2] + f[2] * size * (k / 9 - 0.42)]);
  S.tube(pts, (t) => size * 0.27 * prof[Math.round(t * 9)], (t, up, k) => (k % 2 ? dark : pale), { sides: 8, seed, rough: 0.06, foot: 0.8 });
  for (let k = 0; k < 5; k++) {
    const p = pts[2 + (k >> 1)];
    const a = 0.5 + k * 0.55;
    S.prism([p[0] + s[0] * Math.cos(a) * size * 0.24, p[1] + Math.sin(a) * size * 0.22, p[2] + s[2] * Math.cos(a) * size * 0.24], [s[0] * Math.cos(a), Math.sin(a), s[2] * Math.cos(a)], size * 0.12, size * 0.045, pale, { sides: 4, shoulder: 0.2, tip: 0xffffff });
  }
  const m = pts[1];
  const o = [s[0], 0.35, s[2]];
  const lip = (r, d) => Array.from({ length: 7 }, (_, k) => {
    const a = (k / 7) * 6.283;
    return go([m[0] + f[0] * (Math.cos(a) * size * 0.26 * r + size * 0.09), Math.max(at[1] + 0.004, m[1] + Math.sin(a) * size * 0.17 * r), m[2] + f[2] * (Math.cos(a) * size * 0.26 * r + size * 0.09)], o, size * 0.2 + d);
  });
  S.flat(lip(1, 0), o, 0xfff0e4);
  S.flat(lip(0.72, 0.004), o, mouth);
}

/** A cockle: two ridged halves, a little open. */
function cockle(S, at, yaw, size, tone, seed) {
  S.ball([at[0], at[1] + size * 0.24, at[2]], [size * 0.5, size * 0.3, size * 0.42], (v, j) => (j % 2 ? tone : shade(tone, 0.84)), { rows: 5, sides: 12, seed, rough: 0.04, foot: 0.78 });
  const f = [Math.cos(yaw), 0, Math.sin(yaw)];
  for (let k = -2; k <= 2; k++) S.flat([[at[0] + f[0] * size * 0.5 - f[2] * k * size * 0.1, at[1] + size * 0.27, at[2] + f[2] * size * 0.5 + f[0] * k * size * 0.1], [at[0] + f[0] * size * 0.52 - f[2] * (k + 0.9) * size * 0.1, at[1] + size * 0.27, at[2] + f[2] * size * 0.52 + f[0] * (k + 0.9) * size * 0.1], [at[0] + f[0] * size * 0.52 - f[2] * (k + 0.45) * size * 0.1, at[1] + size * 0.18, at[2] + f[2] * size * 0.52 + f[0] * (k + 0.45) * size * 0.1]], f, 0xffb0a0);
}

/** A starfish: five plump arms drawn to points, a ridge along each, rows of pale knobs. One arm lifts off the sand. */
function star(S, at, size, [base, ridge, knob], turn, seed) {
  for (let i = 0; i < 5; i++) {
    const a = turn + i * 1.2566;
    const curl = (hash3(i, seed, 1, 605) - 0.5) * 0.5;
    const lift = i === seed % 5 ? 0.12 : 0;
    const row = (t) => {
      const b = a + curl * t * t;
      const l = size * t;
      const w = size * (0.23 - t * 0.17) * (t < 0.12 ? 0.8 : 1);
      const y = at[1] + lift * t * t * size * 2;
      const c = [at[0] + Math.cos(b) * l, y, at[2] + Math.sin(b) * l];
      const s = [-Math.sin(b) * w, Math.cos(b) * w];
      return [[c[0] - s[0], y, c[2] - s[1]], [c[0] - s[0] * 0.45, y + size * 0.13 * (1.15 - t), c[2] - s[1] * 0.45], [c[0] + s[0] * 0.45, y + size * 0.13 * (1.15 - t), c[2] + s[1] * 0.45], [c[0] + s[0], y, c[2] + s[1]]];
    };
    const T = [0.05, 0.3, 0.55, 0.8, 1].map(row);
    for (let k = 0; k < 4; k++) {
      const [p, q] = [T[k], T[k + 1]];
      const o = [-Math.sin(a), 0.7, Math.cos(a)];
      S.flat([p[1], p[2], q[2], q[1]], [0, 1, 0], mix(base, ridge, 0.35 + (k % 2) * 0.3));
      S.flat([p[2], p[3], q[3], q[2]], o, shade(base, 0.94 + (k % 2) * 0.08), [1, 0.7, 0.7, 1]);
      S.flat([p[0], p[1], q[1], q[0]], [-o[0], 0.7, -o[2]], shade(base, 0.9 + (k % 2) * 0.08), [0.7, 1, 1, 0.7]);
      const m = lerp3(lerp3(p[1], p[2], 0.5), lerp3(q[1], q[2], 0.5), 0.5);
      S.lump([m[0], m[1] + size * 0.012, m[2]], size * (0.05 - k * 0.008), knob, { n: 5, seed: k, under: 1, foot: 0.9 });
    }
  }
  S.lump([at[0], at[1] + size * 0.09, at[2]], [size * 0.2, size * 0.1, size * 0.2], ridge, { n: 9, seed, under: 0.8 });
  for (let k = 0; k < 5; k++) S.lump([at[0] + Math.cos(turn + 0.63 + k * 1.2566) * size * 0.13, at[1] + size * 0.17, at[2] + Math.sin(turn + 0.63 + k * 1.2566) * size * 0.13], size * 0.03, knob, { n: 5, seed: k, under: 1 });
}

const sandPad = (S, r, seed) => S.mound(0, 0, r, 0.035, SANDS, { seed, rings: 2, sides: 9, hem: 0.02 });
const PINK = [0xffc4d0, 0xe0688c, 0xffe4e0];
const CREAM = [0xfff0dc, 0xe0a058, 0xffffff];
const ROSE = [0xf8d8c6, 0xe48e72, 0xff8aa0];

/** What a stroller finds at the tide line: a scallop, a starfish, a whelk, or a strewing of small shells. */
export function buildBeachFind(seed) {
  const S = new Cutter();
  const kind = seed % 4;
  if (kind === 0) scallop(S, [0, 0.01, -0.24], 1.5708, 0.5, [0xf8e4cc, 0xd88c74, 0xc8605c]);
  else if (kind === 1) star(S, [0, 0.01, 0], 0.4, [0xe88434, 0xf4b050, 0xfbe0a8], 0.3 + seed, seed);
  else if (kind === 2) whelk(S, [0, 0, 0], 0.2 + seed, 0.62, [0xf2e2c6, 0x9a6844, 0xd98a72], seed);
  else {
    const R = h(seed + 60);
    for (let i = 0; i < 6; i++) {
      const p = [Math.cos(i * 2.399) * (0.1 + i * 0.055), 0.004, Math.sin(i * 2.399) * (0.1 + i * 0.055)];
      const c = [0xf6e7d2, 0xe9b9a6, 0xcfd6dc, 0xf2d9a0][i % 4];
      if (i % 3 === 0) scallop(S, p, R(i) * 6.28, 0.15, [c, shade(c, 0.86), 0xffffff]);
      else if (i % 3 === 1) cockle(S, p, R(i) * 6.28, 0.13, c, seed + i);
      else whelk(S, p, R(i) * 6.28, 0.2, [c, shade(c, 0.74), 0xe8a090], seed + i);
    }
  }
  return partsOf(S);
}

/** Shells lying together on a pad of sand: a whelk, scallops and cockles in three arrangements. */
export function buildShellCluster(seed) {
  const S = new Cutter();
  sandPad(S, 0.4, seed);
  const y = 0.022;
  if (seed === 1) {
    whelk(S, [-0.06, y, 0.05], 0.4, 0.36, ROSE, seed);
    scallop(S, [0.1, y, -0.2], 0.4, 0.2, PINK);
    cockle(S, [-0.2, y, -0.17], 0.6, 0.17, 0xeadcc0, seed);
  } else if (seed === 2) {
    scallop(S, [-0.15, y, 0], 0.3, 0.25, CREAM);
    scallop(S, [0.2, y, 0.1], 2.4, 0.17, PINK);
    whelk(S, [0.06, y, -0.2], 2, 0.27, ROSE, seed);
  } else {
    cockle(S, [0, y, 0], 0.5, 0.26, 0xf2e6d0, seed);
    cockle(S, [0.2, y, 0.13], 1.4, 0.16, 0xe4c8a4, seed + 1);
    scallop(S, [-0.12, y, 0.14], 2.6, 0.2, PINK);
    whelk(S, [-0.13, y, -0.18], 1, 0.24, ROSE, seed);
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 2.399 + seed;
    S.lump([Math.cos(a) * 0.31, y + 0.004, Math.sin(a) * 0.31], [0.022, 0.014, 0.018], [0xfff0e0, 0xf8b8c0, 0xc8b090][k % 3], { n: 6, seed: k });
  }
  return partsOf(S);
}

/** A starfish on a pad of sand, orange (1) or red (2). */
export function buildStarfish(seed) {
  const S = new Cutter();
  sandPad(S, 0.42, seed);
  star(S, [0, 0.028, 0], 0.37, seed === 1 ? [0xf08030, 0xf8a848, 0xffe0a0] : [0xcc3428, 0xe85a3c, 0xffc890], seed * 0.8, seed);
  for (let k = 0; k < 4; k++) S.lump([Math.cos(k * 1.9 + seed) * 0.34, 0.025, Math.sin(k * 1.9 + seed) * 0.34], [0.024, 0.016, 0.02], k % 2 ? 0xf4ead8 : 0xc8b090, { n: 6, seed: k });
  return partsOf(S);
}

/** A shore crab: a broad notched shell with pale spots, eight jointed legs, eyes on stalks. The first holds its claws up, the second has them down before it. */
export function buildCrab(seed) {
  const S = new Cutter();
  const [dark, red, warm, pale] = [0xa8241a, 0xd83a26, 0xf0603a, 0xffe6d2];
  // Shell: domed, wider than long, its front to +x.
  const rim = Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * 6.283;
    const w = k % 2 ? 1 : 0.92;
    return [0.02 + Math.cos(a) * 0.145 * w, Math.sin(a) * 0.185 * w * (1 + Math.cos(a) * 0.12)];
  });
  const ring = (q, y) => rim.map(([x, z]) => [0.02 + (x - 0.02) * q, y, z * q]);
  const R = [ring(0.7, 0.06), ring(1, 0.112), ring(0.8, 0.158), ring(0.42, 0.184)];
  for (let j = 0; j < 3; j++) for (let k = 0; k < 14; k++) {
    const e = (k + 1) % 14;
    const m = lerp3(R[j][k], R[j + 1][e], 0.5);
    S.flat([R[j][k], R[j][e], R[j + 1][e], R[j + 1][k]], [m[0] - 0.02, j ? 0.14 : -0.06, m[2]], j === 0 ? pale : j === 1 ? shade(red, 0.94 + (k % 3) * 0.06) : mix(red, warm, 0.4 + (k % 2) * 0.3));
  }
  S.flat(R[3], [0, 1, 0], warm);
  for (const [x, z] of [[-0.05, 0.06], [-0.05, -0.06], [0.05, 0.085], [0.05, -0.085], [-0.09, 0]]) S.lump([x, 0.176 - Math.hypot(x, z) * 0.12, z], [0.016, 0.01, 0.016], 0xffc89c, { n: 6, seed: 3, under: 1 });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const x = -0.09 + k * 0.055;
      const fwd = (k - 1.4) * 0.05 + (seed === 2 ? 0.02 : 0);
      const knee = [x + fwd, 0.17 - Math.abs(k - 1.5) * 0.012, s * 0.27];
      const foot = [x + fwd * 2.4, 0.004, s * (0.375 - Math.abs(k - 1.5) * 0.02)];
      S.tube([[x, 0.09, s * 0.13], knee], (t) => 0.02 - t * 0.004, red, { sides: 5, seed: k });
      S.tube([knee, lerp3(knee, foot, 0.55), foot], (t) => 0.016 - t * 0.012, (t) => (t < 0.5 ? dark : 0x5c1812), { sides: 5, seed: k });
    }
    // Claw: an arm in two joints, a fat palm and two fingers.
    const up = seed === 1;
    const elbow = up ? [0.2, 0.17, s * 0.2] : [0.21, 0.11, s * 0.2];
    const wrist = up ? [0.22, 0.27, s * 0.15] : [0.29, 0.08, s * 0.12];
    S.tube([[0.1, 0.1, s * 0.13], elbow], 0.024, red, { sides: 5, seed });
    S.tube([elbow, wrist], 0.027, warm, { sides: 5, seed: seed + 1 });
    const f = up ? [0.12, 1, -s * 0.18] : [0.9, 0.1, -s * 0.45];
    const palm = go(wrist, f, 0.045);
    S.lump(palm, up ? [0.036, 0.062, 0.05] : [0.062, 0.036, 0.05], (q) => (q > 0.4 ? warm : red), { n: 9, seed: seed + s, under: 1 });
    for (const d of [-1, 1]) {
      const o = up ? [0, 0.045, d * 0.026] : [0.045, 0.006, d * 0.026];
      const g = up ? [0.1, 1, d * 0.25] : [1, 0.1, d * 0.25];
      S.prism(go(palm, o, 1), g, d > 0 ? 0.075 : 0.062, 0.018, pale, { sides: 4, shoulder: 0.35, tip: 0x3a1410 });
    }
    S.tube([[0.145, 0.13, s * 0.05], [0.165, 0.2, s * 0.055]], 0.009, warm, { sides: 4 });
    S.lump([0.167, 0.21, s * 0.055], 0.02, 0x16161a, { n: 7, seed: 2, under: 1 });
    S.lump([0.178, 0.219, s * 0.052], 0.007, 0xffffff, { n: 5, seed: 2, under: 1 });
  }
  S.flat([[0.165, 0.105, -0.05], [0.165, 0.105, 0.05], [0.16, 0.085, 0.035], [0.16, 0.085, -0.035]], [1, 0, 0], 0x6a1610);
  return partsOf(S);
}

/** A little stand of crystal, alight all through: leaning points of several heights out of a dark root of broken rock. */
export function buildCrystal(seed, color = 0xb86bff) {
  const S = new Cutter();
  const G = new Cutter();
  const R = h(seed + 80);
  const tone = (t, k) => mix(shade(color, 0.46 + (k % 3) * 0.12), mix(color, 0xffffff, 0.18), t * (0.55 + (k % 2) * 0.35));
  for (let i = 0; i < 6; i++) {
    const a = i * 2.399 + seed;
    const r = i === 0 ? 0 : 0.1 + R(i) * 0.16;
    const lean = i === 0 ? 0.1 : 0.3 + R(i, 1) * 0.35;
    const len = i === 0 ? 0.82 + R(0, 2) * 0.18 : 0.26 + R(i, 2) * 0.42;
    G.crystal([Math.cos(a) * r, -0.02, Math.sin(a) * r], [Math.cos(a) * lean, 1, Math.sin(a) * lean], len, 0.055 + len * 0.055, tone, { sides: 5, bands: 3, seed: seed * 5 + i, shoulder: 0.66, neck: 0.86, tip: mix(color, 0xffffff, 0.5), foot: 0.8 });
  }
  const rock = mix(shade(color, 0.3), 0x3c3c46, 0.72);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.8 + seed;
    const s = 0.07 + R(i, 3) * 0.06;
    S.lump([Math.cos(a) * 0.27, s * 0.3, Math.sin(a) * 0.27], [s, s * 0.8, s * 0.9], shade(rock, 0.86 + R(i, 4) * 0.36), { n: 7, seed: seed + i });
  }
  return partsOf(S, G);
}

