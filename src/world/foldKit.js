import { SKIN, TAU, UP, along, between, clamp, cross, dot, go, hash3, lerp3, limb, mix, noise3, ribbon, shade, shell, sub, unit } from './formKit.js';
import { horn } from './dragonBones.js';
import { lash } from './dwarfKit.js';
import { facesOf } from './facetRock.js';
import { HAY } from './stableKit.js';

/**
 * What a giant's household is made of: boulders with moss on their crowns, whole trunks with the bark on, the painted eye,
 * the horned skulls of the herd, fleeces and hides. The pieces of foldProps.js are put together from these.
 * Drawn with a Joiner (joinery.js), `G` the Joiner of what glows. Metres, y up; `seed` settles every choice.
 */

export const ROCK = { lo: 0x51473f, mid: 0x7d6f5f, hi: 0xa4937c };
export const BARK = { lo: 0x3a2718, mid: 0x5f432a, hi: 0x86633e, cut: 0xc9a06a };
export const BONE = { lo: 0xa08e6e, mid: 0xd2c2a0, hi: 0xf0e6cc, pit: 0x2c231a };
export const MOSS = [0x4f5f2c, 0x64743a, 0x82924a];
export const STONES = [0x6d6053, 0x85765f, 0x5e5349, 0x94836d];
export const [OCHRE, CLAY, SOOT] = [0xb04a22, 0xece2c8, 0x241e1b];
export const HORN = [0x5c4630, 0xc8b490];

const three = (P, v) => (v < 0.5 ? mix(P.lo, P.mid, clamp(v * 2, 0, 1)) : mix(P.mid, P.hi, clamp(v * 2 - 1, 0, 1)));

/** Dun rock at p, `up` how far it faces the sky: darker in its hollows, moss on its shoulders by `moss` (0 none, 1 all over). */
export function dun(p, up, seed, moss = 0.4, rock = ROCK) {
  const n = noise3(p[0] * 1.1, p[1] * 1.1, p[2] * 1.1, seed);
  const c = three(rock, 0.22 + n * 0.6 + up * 0.22);
  const m = clamp((up * 0.75 + noise3(p[0] * 1.7 + 9, p[1] * 1.7, p[2] * 1.7, seed + 5) * 0.9 - 1.32 + moss * 0.62) * 5, 0, 1);
  return m > 0 ? mix(c, mix(MOSS[0], MOSS[2], clamp(up * 0.6 + n * 0.5, 0, 1)), m * 0.92) : c;
}

/** The faces of the solid behind `planes` ({ n, d, kind }) with its sharp edges struck off, `wear` metres deep. */
function broken(planes, seed, wear) {
  const faces = facesOf(planes);
  const extra = [];
  for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) {
    const [A, B] = [faces[i], faces[j]];
    const c = dot(A.n, B.n);
    if (A.kind === 9 || B.kind === 9 || c > 0.86 || c < -0.3) continue;
    const edge = A.poly.filter((v) => Math.abs(dot(v, B.n) - B.d) < 1e-3);
    if (edge.length < 2) continue;
    const n = unit(go(A.n, B.n, 1));
    extra.push({ n, d: dot(edge[0], n) - wear * (0.4 + hash3(A.i, B.i, seed, 665) * 0.9), kind: 1 });
  }
  return facesOf([...planes, ...extra]);
}

/** Lays the faces of a stone: paler where they look up and along their worn edges, darker toward the ground at y0. */
function lay(K, faces, seed, { rock = ROCK, y0 = 0, tall = 1, stuff = SKIN.STONE } = {}) {
  K.of(stuff);
  for (const f of faces) {
    if (f.kind === 9 || f.n[1] < -0.8) continue;
    const v = 0.34 + f.n[1] * 0.32 + f.n[0] * 0.08 + (hash3(f.i, 1, seed, 666) - 0.5) * 0.4;
    const c = three(rock, f.kind === 1 ? v * 0.82 + 0.19 : v);
    K.next().face(f.poly, f.n, c, { tones: f.poly.map((p) => 0.72 + 0.28 * clamp((p[1] - y0) / tall, 0, 1)) });
  }
  K.of();
}

/** The convex solid behind `planes` ({ n, d, kind }; kind 9 bounds it but is not drawn) as one stone, its sharp edges worn `wear` metres deep. */
export const hewn = (K, planes, seed, { wear = 0.03, ...o } = {}) => lay(K, broken(planes, seed, wear), seed, o);

/** A cushion of moss draped over what is `top(x, z)` high, about (x, z), `r` across. */
export function mossPad(K, top, x, z, r, seed, { n = 11, thick = 0.05, tones = MOSS } = {}) {
  const [rx, rz] = typeof r === 'number' ? [r, r] : r;
  K.of(SKIN.LEAF);
  // It stops where the stone falls away too steeply to hold it.
  const far = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU;
    let t = 0.66 + hash3(k, 1, seed, 667) * 0.5;
    while (t > 0.3 && top(x, z) - top(x + Math.cos(a) * rx * t, z + Math.sin(a) * rz * t) > Math.max(rx, rz) * 0.55 * t) t -= 0.08;
    return t;
  });
  shell(K, n, 3, (i, j) => {
    const k = ((i % n) + n) % n;
    const a = (k / n) * TAU;
    const t = [1, 0.8, 0.4, 0][j] * far[k];
    const [p, q] = [x + Math.cos(a) * rx * t, z + Math.sin(a) * rz * t];
    return [p, top(p, q) + (j ? thick * (0.7 + hash3(k, j, seed, 668) * 0.6) : -0.015), q];
  }, null, { wrap: true, smooth: 0.7, stuff: SKIN.LEAF, paint: (i, j) => shade(three({ lo: tones[0], mid: tones[1], hi: tones[2] }, (j / 3) * 0.7 + hash3(i % n, j, seed, 669) * 0.4), j ? 1 : 0.7) });
  K.of();
}

/**
 * A boulder about c, `r` its half sizes: broken faces with their edges knocked off, split along its bed by `beds` clefts,
 * moss on its crown. What lies below y `ground` is left out. Returns how high it is at (x, z).
 */
export function boulder(K, c, r, seed, { cuts = 20, beds = 2, moss = 0.4, rock = ROCK, wear = 0.03, ground = -0.1, back = null, flat = 0, G = null, light = null, stuff = SKIN.STONE } = {}) {
  const R = typeof r === 'number' ? [r, r * 0.88, r] : r;
  const h = (i, j) => hash3(i, j, seed, 670);
  const big = Math.max(...R);
  const planes = Array.from({ length: cuts }, (_, k) => {
    const y = 0.93 - ((k + 0.5) / cuts) * 1.62;
    const a = k * 2.399 + (h(k, 1) - 0.5) * 0.9 + seed * 1.7;
    const s = Math.sqrt(1 - y * y);
    const n = [Math.cos(a) * s, y, Math.sin(a) * s];
    return { n, d: Math.hypot(n[0] * R[0], n[1] * R[1], n[2] * R[2]) * (0.83 + h(k, 2) * 0.14) + dot(n, c) };
  });
  // Its bed dips a little; each block along it has slipped or worn back by itself.
  const up = unit([(h(1, 3) - 0.5) * 0.5, 1, (h(2, 3) - 0.5) * 0.5]);
  const levels = Array.from({ length: beds }, (_, k) => dot(up, c) + R[1] * (((k + 0.6 + (h(k, 4) - 0.5) * 0.4) / beds) * 1.1 - 0.5));
  const base = { n: [0, -1, 0], d: -ground, kind: 9 };
  // A crown the weather has worn flat.
  if (flat) {
    const n = unit([(h(6, 3) - 0.5) * 0.24, 1, 0.06 + h(7, 3) * 0.12]);
    planes.push({ n, d: dot(n, c) + R[1] * flat });
  }
  const wall = back == null ? [] : [{ n: [0, 0, -1], d: -back, kind: 9 }];
  for (let b = 0; b <= beds; b++) {
    const slip = b ? [(h(b, 5) - 0.5) * 0.09 * big, 0, (h(b, 6) - 0.5) * 0.09 * big] : [0, 0, 0];
    const part = planes.map((p, k) => ({ n: p.n, d: p.d + dot(p.n, slip) - (b % 2 ? h(k, 7 + b) * 0.07 * big : 0) }));
    if (b < beds) part.push({ n: up, d: levels[b] - 0.014 * big });
    if (b) part.push({ n: up.map((v) => -v), d: -levels[b - 1] - 0.014 * big, kind: 9 });
    lay(K, broken([...part, base, ...wall], seed + b * 7, wear * Math.min(1, big)), seed + b, { rock, y0: Math.max(ground, c[1] - R[1]), tall: R[1] * 1.1, stuff });
    // What burns in the cleft below this block.
    if (light && b) {
      const core = [...planes.map((p) => ({ n: p.n, d: p.d - 0.05 * big, kind: 2 })), { n: up, d: levels[b - 1] + 0.05 * big }, { n: up.map((v) => -v), d: 0.05 * big - levels[b - 1] }, base, ...wall];
      for (const f of facesOf(core)) if (f.kind === 2) G.next().face(f.poly, f.n, light(b, f.i));
    }
  }
  const high = planes.filter((p) => p.n[1] > 0.06);
  const top = (x, z) => Math.min(...high.map((p) => (p.d - p.n[0] * x - p.n[2] * z) / p.n[1]));
  if (h(3, 3) < moss * 1.6) mossPad(K, top, c[0] + (h(4, 3) - 0.5) * R[0] * 0.5, c[2] + (h(5, 3) - 0.5) * R[2] * 0.5, [R[0] * (0.36 + moss * 0.45), R[2] * (0.36 + moss * 0.45)], seed, { thick: 0.045 * Math.min(1.2, big) + 0.01 });
  return top;
}

/** Where a flat outline crosses the height y: its two points there, or null. */
const crossing = (poly, y) => {
  const at = [];
  poly.forEach((p, k) => {
    const q = poly[(k + 1) % poly.length];
    if (p[1] > y !== q[1] > y) at.push(lerp3(p, q, (y - p[1]) / (q[1] - p[1])));
  });
  return at.length === 2 ? at : null;
};

/**
 * A standing stone from y 0 to `tall`, `w` and `d` its half breadths at the foot, its front (+z) dressed flat. Its sides lean
 * in by `taper` metres a metre, `crown` is how far down its broken top reaches, `beds` lists the heights it has split at.
 * `plan` gives its sides instead: [angle, how far out] each, the front first. Returns { front, daub, skirt, top }: the point of its front at (x, y), `lift` metres before it; a band of paint round it;
 * moss that has climbed it from the ground; how high it is at (x, z).
 */
export function menhir(K, seed, { tall, w, d, sides = 9, taper = 0.05, lean = 0.02, crown = 0.9, beds = [], moss = 0.5, rock = ROCK, wear = 0.05, roof = 5, plan = null, stuff = SKIN.STONE }) {
  const h = (i, j) => hash3(i, j, seed, 672);
  const round = plan ? plan.map(([q, r], k) => ({ n: unit([Math.cos(q), k ? taper : lean, Math.sin(q)]), d: r * (k ? 0.96 + h(k, 3) * 0.08 : 1), kind: k ? 0 : 5 })) : [{ n: unit([0, lean, 1]), d: d * 0.86, kind: 5 }];
  for (let k = 0; k < sides && !plan; k++) {
    const q = Math.PI / 2 + ((k + 1 + (h(k, 1) - 0.5) * 0.4) / (sides + 1)) * TAU;
    const [c, s] = [Math.cos(q), Math.sin(q)];
    round.push({ n: unit([c, taper * (0.6 + h(k, 2) * 0.8) - (s < -0.5 ? lean : 0), s]), d: Math.hypot(c * w, s * d) * (0.9 + h(k, 3) * 0.14) });
  }
  const cap = Array.from({ length: roof }, (_, k) => {
    const q = (k / roof) * TAU + h(k, 4);
    const s = k ? 0.55 + h(k, 5) * 0.5 : 0.12;
    const n = unit([Math.cos(q) * s, 1, Math.sin(q) * s]);
    const r = [Math.cos(q) * w * 0.8, 0, Math.sin(q) * d * 0.7];
    return { n, d: k ? dot(n, [r[0], tall - crown * (0.5 + h(k, 6) * 0.6), r[2]]) : n[1] * tall };
  });
  const base = { n: [0, -1, 0], d: 0.08, kind: 9 };
  const cuts = [...beds, null];
  cuts.forEach((y, b) => {
    const slip = b ? (h(b, 7) - 0.5) * 0.12 * w : 0;
    const part = [...round, ...cap].map((p, k) => ({ ...p, d: p.d + p.n[0] * slip - (b && k ? h(k, 8 + b) * 0.05 * w : 0) }));
    const tip = [(h(b, 9) - 0.5) * 0.3, 1, (h(b, 10) - 0.5) * 0.16];
    if (y != null) part.push({ n: unit(tip), d: (y - 0.03) / Math.hypot(...tip) });
    const last = [(h(b - 1, 9) - 0.5) * -0.3, -1, (h(b - 1, 10) - 0.5) * -0.16];
    if (b) part.push({ n: unit(last), d: -(cuts[b - 1] + 0.02) / Math.hypot(...last), kind: 9 });
    lay(K, broken([...part, base], seed + b * 7, wear), seed + b, { rock, tall: Math.min(2, tall * 0.4), stuff });
  });
  const f = round[0];
  const roofs = [...cap, ...round].filter((p) => p.n[1] > 0.004);
  const top = (x, z) => Math.min(...roofs.map((p) => (p.d - p.n[0] * x - p.n[2] * z) / p.n[1]));
  if (moss) mossPad(K, top, (h(1, 11) - 0.5) * w * 0.4, -d * 0.1, [w * 0.95, d * 0.85], seed, { n: 13, thick: 0.07 });
  return {
    top,
    front: (x, y, lift = 0) => [x, y, (f.d - f.n[1] * y) / f.n[2] + lift],
    daub(y0, y1, color, tilt = 0) {
      const ring = facesOf([...round.map((p) => ({ ...p, d: p.d + 0.03 })), { n: unit([tilt, 1, 0]), d: y1, kind: 9 }, { n: unit([-tilt, -1, 0]), d: -y0, kind: 9 }]);
      K.of(SKIN.CLAY).next();
      for (const s of ring) if (s.kind !== 9) K.face(s.poly, s.n, shade(color, 0.92 + h(s.i, 12) * 0.14));
      K.of();
    },
    skirt(high, tones = MOSS) {
      K.of(SKIN.LEAF);
      for (const s of facesOf([...round.map((p) => ({ ...p, d: p.d + 0.035 })), { n: UP, d: high * 1.3, kind: 9 }, base])) {
        if (s.kind === 9) continue;
        const n = 5;
        const P = [];
        for (let k = 0; k <= n; k++) {
          const c = crossing(s.poly, high * (0.15 + hash3(s.i * 7 + k, 1, seed, 673) * hash3(s.i, 2, seed, 673) * 1.1));
          if (c) P.push(lerp3(c[0], c[1], k / n));
        }
        const c = crossing(s.poly, 0);
        if (P.length <= n || !c) continue;
        K.next();
        for (let k = 0; k < n; k++) K.face([lerp3(c[0], c[1], k / n), lerp3(c[0], c[1], (k + 1) / n), P[k + 1], P[k]], s.n, tones[(k + s.i) % tones.length], { tones: [0.7, 0.7, 1, 1] });
      }
      K.of();
    },
  };
}

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

/** A flat patch of paint: `pts` its outline in (x, y), laid from its middle by `at(x, y, lift)` on what faces `out`. */
export function patch(K, at, out, pts, color, lift = 0.02, stuff = SKIN.CLAY) {
  const m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  K.next();
  pts.forEach((p, k) => K.face([at(...m, lift), at(...p, lift), at(...pts[(k + 1) % pts.length], lift)], out, color, { stuff }));
}
/** A stroke of the brush through points, `w(t)` its half width. */
export const stroke = (K, at, out, pts, w, color, lift = 0.02) => ribbon(K, pts.map(([x, y]) => at(x, y, 0)), pts.map(() => out), w, color, { stuff: SKIN.CLAY, lift });

/**
 * The painted eye of the one-eyed giants, `s` its half width, about (0, 0) of `at(x, y, lift)`: rays of ochre and clay, lids
 * of soot, a white of clay, and an iris that glows with a slit in it (`lit` false: only painted).
 */
export function eye(K, G, at, out, s, { rays = 14, seed = 1, tall = 0.62, lit = true, iris = [0xd8741a, 0xffc83a, 0xfff2b0], slit = 0.16 } = {}) {
  const n = 18;
  const A = Array.from({ length: n }, (_, k) => (k / n) * TAU);
  // An almond, `k` times its size; its corners drawn out a little.
  const lid = (a, k) => [Math.cos(a) * s * (k + (k > 1 ? Math.abs(Math.cos(a)) ** 6 * 0.12 : 0)), Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 1.25 * s * tall * (k > 1 ? 2 * k - 1 : k)];
  const ri = s * tall * 0.8;
  const round = (a, k) => [Math.cos(a) * ri * k, Math.sin(a) * ri * k];
  const ring = (S, f, g, color, lift, stuff) => {
    S.next();
    for (let k = 0; k < n; k++) {
      const [a, b] = [A[k], A[(k + 1) % n]];
      const P = [f(a), f(b), ...(g ? [g(b), g(a)] : [[0, 0]])];
      S.face(P.map((p) => at(...p, lift)), out, color, { stuff });
    }
  };
  ring(K, (a) => lid(a, 1.16), (a) => lid(a, 0.98), SOOT, 0.03, SKIN.CLAY);
  ring(K, (a) => lid(a, 1), (a) => round(a, 0.98), CLAY, 0.035, SKIN.CLAY);
  const S = lit ? G : K;
  const stuff = lit ? SKIN.BARE : SKIN.CLAY;
  ring(S, (a) => round(a, 1), (a) => round(a, 0.8), iris[0], 0.04, stuff);
  ring(S, (a) => round(a, 0.8), (a) => round(a, 0.42), iris[1], 0.04, stuff);
  ring(S, (a) => round(a, 0.42), null, iris[2], 0.04, stuff);
  K.next().face(Array.from({ length: 8 }, (_, k) => at(Math.cos((k / 8) * TAU) * s * slit, Math.sin((k / 8) * TAU) * ri * 0.86, 0.055)), out, 0x120c08, { stuff: SKIN.DARK });
  for (let k = 0; k < rays; k++) {
    const a = ((k + 0.5) / rays) * TAU;
    const p = lid(a, 1.3);
    const l = s * (0.34 + hash3(k, seed, 1, 677) * 0.3) * (k % 2 ? 0.75 : 1);
    const d = unit([Math.cos(a), Math.sin(a) * 0.9, 0]);
    stroke(K, at, out, [p, [p[0] + d[0] * l * 0.5, p[1] + d[1] * l * 0.5], [p[0] + d[0] * l, p[1] + d[1] * l]], (t) => s * 0.085 * (1 - t) ** 0.6 + 0.004, k % 2 ? CLAY : OCHRE, 0.03);
  }
}

/* ------------------------------------------------------------ wood ------------------------------------------------------------ */

/** Bark at a corner of a trunk: furrows dark between its ridges, worn pale here and there. */
const bark = (j, k, seed, tones = BARK) => {
  return three(tones, (j % 2 ? 0.66 : 0.1) + (hash3(j, 1, seed, 678) - 0.5) * 0.4 + (hash3(j, k, seed, 678) - 0.5) * 0.3);
};
/** The skin of a tree along points, `r(t, side)` thick, its grain running the way it grew. */
export function bole(K, pts, r, seed, { sides = 10, tones = BARK, paint = null, smooth = 0.5 } = {}) {
  const m = pts.length - 1;
  let u = null;
  const F = pts.map((p, k) => {
    const f = unit(sub(pts[Math.min(m, k + 1)], pts[Math.max(0, k - 1)]));
    let w = go(u || [0, 0, 1], f, -dot(u || [0, 0, 1], f));
    if (len(w) < 0.05) w = cross(f, [1, 0, 0]);
    u = unit(w);
    return [u, cross(f, u)];
  });
  shell(K, m, sides, (k, i) => {
    const j = i % sides;
    const q = (j / sides) * TAU;
    const g = r(k / m, j) * (0.95 + hash3(j, k, seed, 671) * 0.1);
    return go(go(pts[k], F[k][0], Math.cos(q) * g), F[k][1], Math.sin(q) * g);
  }, null, { smooth, stuff: SKIN.ROUGH, paint: (k, j) => (paint ? paint(k / m, j % sides) : bark(j % sides, k, seed, tones)) });
}

/** The end of a trunk as an axe left it: a rim of bark round pale rings. */
export function cutEnd(K, p, out, r, sides = 10) {
  K.turn(p, out, [[r, 0], [r * 0.84, 0.02, BARK.lo, SKIN.ROUGH]], { sides });
  K.disc(go(p, unit(out), 0.02), out, r * 0.86, BARK.cut, { sides, stuff: SKIN.END });
}
/** A whole trunk from a to b in its bark, `r` thick; `knots` stubs of branches, `ropes` the places (0 to 1) it is bound at. */
export function trunk(K, a, b, r, seed, { r1 = r * 0.88, sides = 10, ends = 'ab', knots = 0, bow = 0, ropes = [], turns = 3, tones = BARK, step = 0.75 } = {}) {
  const d = sub(b, a);
  const L = len(d);
  const f = unit(d);
  const s = unit(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : UP));
  const e = cross(s, f);
  const n = Math.max(2, Math.round(L / step));
  const at = (t) => go(go(lerp3(a, b, t), e, Math.sin(t * Math.PI) * bow), s, Math.sin(t * 5 + seed) * r * 0.14 * Math.sin(t * Math.PI));
  const R = (t) => r + (r1 - r) * t;
  bole(K, along(at, n), (t, j) => R(t) * (j % 2 ? 1.05 : 0.93), seed, { sides, tones });
  if (ends.includes('a')) cutEnd(K, a, go([0, 0, 0], f, -1), r, sides);
  if (ends.includes('b')) cutEnd(K, b, f, r1, sides);
  for (let k = 0; k < knots; k++) {
    const t = 0.15 + ((k + hash3(k, 1, seed, 679) * 0.8) / knots) * 0.75;
    const q = hash3(k, 2, seed, 679) * TAU;
    const w = unit(go(go(go([0, 0, 0], s, Math.cos(q)), e, Math.sin(q)), f, 0.5));
    const p = go(at(t), w, R(t) * 0.7);
    const l = R(t) * (0.8 + hash3(k, 3, seed, 679) * 0.7);
    K.rod(p, go(p, w, l), [R(t) * 0.36, R(t) * 0.24], tones.mid, { sides: 6, stuff: SKIN.ROUGH, ends: 'b' });
  }
  for (const t of ropes) lash(K, at(t), f, R(t) * 1.03, turns, { thick: Math.max(0.035, r * 0.17), sides: 9 });
  return at;
}
const len = (v) => Math.hypot(...v);

/* ------------------------------------------------------------ beasts ------------------------------------------------------------ */

/** The sections of a horned beast's skull from its nape to its nose, `s` long: [z, half width, top, underside]. */
const HEAD = [[-0.42, 0.15, 0.68, 0.42], [-0.32, 0.29, 0.82, 0.3], [-0.08, 0.35, 0.88, 0.24], [0.12, 0.33, 0.8, 0.2], [0.26, 0.22, 0.62, 0.12], [0.48, 0.17, 0.46, 0.07], [0.62, 0.18, 0.38, 0.05], [0.7, 0.11, 0.3, 0.09]];
/** The skull of one of the herd, looking along +z, its chin on y 0, `s` from nape to nose. `horns` is how far they reach. */
export function beastSkull(K, s, { seed = 1, horns = 0.8, bone = BONE, teeth = true, sides = 8 } = {}) {
  const at = (i, j) => {
    const [z, w, hi, lo] = HEAD[Math.max(0, Math.min(HEAD.length - 1, j))];
    const q = (((i % sides) + sides) % sides / sides) * TAU + Math.PI / 8;
    const m = (hi + lo) / 2;
    return [Math.cos(q) * w * 1.08 * s, (m + Math.sin(q) * (hi - lo) * 0.54) * s, z * s];
  };
  const tone = (i, j) => {
    const v = clamp((Math.sin((i / sides) * TAU + Math.PI / 8) + 1) * 0.42 + (hash3(i, j, seed, 681) - 0.5) * 0.35, 0, 1);
    return v < 0.5 ? mix(bone.lo, bone.mid, v * 2) : mix(bone.mid, bone.hi, v * 2 - 1);
  };
  shell(K, sides, HEAD.length - 1, at, null, { wrap: true, side: -1, smooth: 0.45, stuff: SKIN.BONE, paint: (i, j) => tone(i, j) });
  const ring = (j) => Array.from({ length: sides }, (_, i) => at(i, j));
  K.next().face(ring(0), [0, 0, -1], bone.lo, { stuff: SKIN.BONE });
  K.face(ring(HEAD.length - 1), [0, 0, 1], mix(bone.lo, bone.pit, 0.45), { stuff: SKIN.BONE });
  for (const e of [-1, 1]) {
    // A deep socket under a ridge of brow, a slit of a nostril.
    const o = [e * 0.72, 0.28, 0.72];
    const c = [e * 0.29 * s, 0.6 * s, 0.17 * s];
    K.disc(go(c, unit(o), 0.035 * s), o, 0.125 * s, bone.pit, { sides: 7, stuff: SKIN.DARK });
    limb(K, [[e * 0.09, 0.74, 0.24], [e * 0.26, 0.78, 0.2], [e * 0.4, 0.68, 0.04]].map((p) => p.map((v) => v * s)), (t) => s * (0.05 + 0.035 * Math.sin(t * Math.PI)), null, { sides: 4, stuff: SKIN.BONE, paint: () => bone.hi });
    K.next().face([[e * 0.03, 0.42, 0.585], [e * 0.1, 0.38, 0.6], [e * 0.11, 0.3, 0.66], [e * 0.04, 0.32, 0.69]].map((p) => [p[0] * s, (p[1] + 0.015) * s, (p[2] + 0.012) * s]), [0, 0.8, 0.6], bone.pit, { stuff: SKIN.DARK });
    if (teeth) for (let k = 0; k < 3; k++) K.box((e * 0.17 - 0.03) * s, 0, (0.28 + k * 0.1) * s, (e * 0.17 + 0.03) * s, 0.12 * s, (0.35 + k * 0.1) * s, k % 2 ? bone.hi : bone.mid, { stuff: SKIN.BONE, skip: 'nc' });
    if (horns) horn(K, (t) => [e * (0.24 + Math.sin(t * 1.9) * horns * 0.72) * s, (0.72 + t * t * horns * 0.75 + t * 0.1) * s, (-0.1 + Math.sin(t * 2.4) * 0.12 * horns) * s], 0.125 * s, HORN, { rings: 7, sides: 6, seed: seed + e });
  }
}

/**
 * Wool over a grid of `nu` by `nv`, `at(i, j)` its corners: a dark felt, and on it locks curled into cushions that stand out
 * by `lift`. `tones` [hollow, curl]; `bald(p)` tells where none grow, as on what lies against the ground.
 */
export function wool(K, nu, nv, at, lift, tones, { seed = 1, side = 1, wrap = true, bald = null, fat = 1.3 } = {}) {
  const to = (i) => (wrap ? ((i % nu) + nu) % nu : i);
  const get = (i, j) => at(to(i), j);
  shell(K, nu, nv, get, null, { wrap, side, smooth: 0.8, stuff: SKIN.PLASTER, paint: (i, j) => shade(mix(tones[0], tones[1], 0.3), 0.8 + hash3(i, j, seed, 682) * 0.2) });
  const spot = between(get, nv);
  const n = 5;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const [a, b] = [i + (j % 2 ? 0.5 : 0) + (wrap ? 0 : 0.25) + (hash3(i, j, seed, 686) - 0.5) * 0.5, clamp(j + 0.5 + (hash3(i, j, seed, 687) - 0.5) * 0.5, 0.3, nv - 0.3)];
    if (!wrap && a > nu - 0.2) continue;
    const c = spot(a, b);
    if (bald && bald(c)) continue;
    const du = go([0, 0, 0], sub(spot(a + 0.45, b), spot(Math.max(wrap ? -9 : 0, a - 0.45), b)), 0.68 * fat);
    const dv = go([0, 0, 0], sub(spot(a, b + 0.45), spot(a, b - 0.45)), 0.68 * fat);
    const m = cross(dv, du);
    if (len(m) < 0.3 * len(du) * len(dv) || len(du) < 0.2 * len(dv)) continue;
    const out = go([0, 0, 0], unit(m), side);
    const h = (k) => hash3(i * 31 + j, k, seed, 683);
    const [spin, big, tone] = [h(1) * TAU, 0.72 + h(2) * 0.5, 0.86 + h(3) * 0.2];
    shell(K, n, 2, (k, r) => {
      if (r === 2) return go(go(c, out, lift * big * 1.1), du, (h(4) - 0.5) * 0.3);
      const q = ((((k % n) + n) % n) / n) * TAU + spin + r * 0.5;
      return go(go(go(c, du, Math.cos(q) * (r ? 0.66 : 1) * big), dv, Math.sin(q) * (r ? 0.66 : 1) * big), out, r ? lift * big * 0.8 : 0);
    }, null, { wrap: true, side, smooth: 0.72, stuff: SKIN.PLASTER, paint: (k, r) => shade(mix(tones[0], tones[1], [0.05, 0.86, 1][r]), tone) });
  }
}

/** Straw thrown down over a grid, `at(i, j)` its corners (they turn as those of `shell` do): each cell lies its own way. */
export function litter(K, nu, nv, at, seed, { wrap = false, dark = 0.62 } = {}) {
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const h = (k) => hash3(i * 17 + j, k, seed, 684);
    const a = h(1) * TAU;
    const c = shade(HAY[Math.floor(h(2) * 4)], dark + h(3) * 0.36);
    const k = wrap ? (i + 1) % nu : i + 1;
    const P = [at(i, j), at(i, j + 1), at(k, j + 1), at(k, j)].filter((p, q, A) => len(sub(p, A[(q + 1) % A.length])) > 1e-4);
    K.next().of(SKIN.STRAW, [Math.cos(a), 0, Math.sin(a)]);
    if (P.length > 2) for (let q = 1; q < P.length - 1; q++) K.face([P[0], P[q], P[q + 1]], UP, c);
  }
  K.of();
}
/** Loose straws: `n` of them, `spot(h)` where one lies by its own chances `h(k)`, `long` how long. */
export function straws(K, n, spot, seed, { long = 0.32, wide = 0.045, up = 0.24 } = {}) {
  K.of(SKIN.STRAW);
  for (let k = 0; k < n; k++) {
    const h = (i) => hash3(k, i, seed, 685);
    const [p, yaw] = spot(h, k);
    K.next().leaf({ at: p, yaw: yaw ?? h(20) * TAU, up: 0.04 + h(21) * up, down: -0.14, len: long * (0.7 + h(22) * 0.7), w: [wide], color: shade(HAY[k % 4], 0.84 + h(23) * 0.3), under: false });
  }
  K.of();
}
