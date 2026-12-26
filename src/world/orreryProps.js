import { vnoise } from '../data/denPlans.js';
import { blobby, clamp, limb, shell } from './formKit.js';
import {
  HOUSE_LOOK, L, SIGNS, SKIN, T, TAU, UP, Z, bench, both, builtOf, burst, courses, cross, framed, gear, go, hand, hash3, hoop, hours, inlay, lampHead, len3,
  lerp3, links, loft, lookOf, madeOf, medal, mix, mod, moulding, ngon, oblong, pieces, rect, rivets, romanStrokes, round, roundPath, sawn, shade, shard,
  spark, stroke, strokes, sub, ticks, times, tone, unit,
} from './orreryKit.js';

export { HOUSE_LOOK, L, LOOKS, SIGNS, T, romanStrokes, signOff } from './orreryKit.js';

/**
 * What the Starfall Orrery (src/world/starfallOrrery.js) is built out of: midnight stone and worked brass, enamel, glass
 * and lamplight. Sizes in metres; a model stands on y 0 and faces +z unless it says otherwise. `P` is a hall's look, its
 * { stone, trim, enamel, glow } ramps, or the number of one of the LOOKS. orreryKit.js has the parts.
 */

/** The pitch of every gear that meshes with another: a tooth every `PITCH` metres round its pitch circle. */
export const PITCH = 0.82;
/** How far from its middle a gear of `n` teeth meets the next. */
export const gearRadius = (n) => (n * PITCH) / TAU;
/** A gear as a model of its own, for what turns. */
export function buildGear(n, more = {}) {
  const [K, G] = bench(n, true);
  gear(K, [0, 0, 0], n, { R: gearRadius(n) + 0.15, t: 0.4, deep: 0.36, ...more });
  return pieces(K, G);
}
/** A turned thing standing at `o`: `prof` lists [r, y, level] on one metal. */
const turned = (K, o, ramp, prof, sides = 14, more = {}) => K.turn(o, 'y', prof.map(([r, y, l]) => [r, y, tone(ramp, l ?? 0.5)]), { sides, stuff: madeOf(ramp), ...more });
/** The same in stone. */
const hewn = (K, o, ramp, prof, sides = 14, more = {}) => K.turn(o, 'y', prof.map(([r, y, l]) => [r, y, tone(ramp, l ?? 0.5)]), { sides, stuff: builtOf(ramp), ...more });

/* ------------------------------------------------------------ the walls ------------------------------------------------------------ */

/** How wide a bay of wall is, and how high the walls stand that a hunter looks at, at the sides, and on the camera's side. */
export const BAY = 1.8;
export const WALL = { tall: 7.8, mid: 6.55, low: 2.8 };

/** What is drawn in gilt on the enamel panel low in a bay, four of them: a moon among stars, worlds on their ways, a great star, a comet. */
const PANEL = [
  (put, star) => { put(times(9, (k) => { const a = 0.9 + (k / 8) * 4.5; return [Math.cos(a) * 0.3 - 0.06, Math.sin(a) * 0.3]; }), (t) => 0.02 + 0.14 * Math.sin(t * Math.PI)); star(0.26, 0.2, 0.13); star(0.3, -0.24, 0.09); star(-0.4, 0.36, 0.08); },
  (put, star) => { for (const [r, a] of [[0.2, 0.4], [0.34, 2.4], [0.46, 5]]) { put(times(15, (k) => [Math.cos((k / 14) * TAU) * r, Math.sin((k / 14) * TAU) * r]), 0.02); put([[Math.cos(a) * r - 0.045, Math.sin(a) * r], [Math.cos(a) * r + 0.045, Math.sin(a) * r]], 0.09); } star(0, 0, 0.12); },
  (put, star) => { star(0, 0, 0.44); put(times(17, (k) => [Math.cos((k / 16) * TAU) * 0.5, Math.sin((k / 16) * TAU) * 0.5]), 0.022); },
  (put, star) => { for (const [y, l] of [[0.06, 0.1], [0, 0], [-0.06, 0.16]]) put(times(6, (k) => { const t = k / 5; return [0.22 - t * (0.72 - l), 0.2 + y - t * 0.34 - t * t * 0.12 + y * t]; }), (t) => 0.05 * (1 - t) + 0.008); star(0.28, 0.22, 0.17); star(0.36, -0.3, 0.08); star(-0.36, 0.38, 0.08); },
];
/** Night behind leaded glass, deep above and lighter low down, with stars in it. */
const NIGHT = [0x2a5cc4, 0x2450b0, 0x1d4298, 0x183682, 0x132b6c, 0x0f2258];

/**
 * One bay of a hall's wall, BAY wide, its face at z 0 and its back in the rock. `kind` is what is set into it: 'plain',
 * 'window' (a tall window of night glass), 'dial' (a gauge), 'pipes', 'cog' (a wheel behind a slot) or 'grille' (lamplight
 * behind bars). `seed` turns the blocks and picks what is drawn on the enamel below.
 */
export function buildBay(kind, tall, P, seed = 1) {
  P = lookOf(P);
  const [K, G] = bench(seed * 7 + 1);
  const H = tall;
  const w = BAY / 2;
  const S = madeOf(P.trim);
  const B = builtOf(P.stone);
  const [c, up, low] = [tone(P.trim, 0.5), tone(P.trim, 0.72), tone(P.trim, 0.28)];
  const top = H - 1.1;
  const slot = kind === 'cog' && H > 3 ? [-0.68, 3.4, 0.68, 5.6] : null;
  const field = (x0, x1, y0, y1) => courses(K, x0, x1, y0, y1, 0, P.stone, { seed, row: 0.62 });
  // The stone itself, left out where something is set before it.
  if (H > 3) {
    if (slot) { field(-w, slot[0], 2.76, top); field(slot[2], w, 2.76, top); field(slot[0], slot[2], 2.76, slot[1]); field(slot[0], slot[2], slot[3], top); } else courses(K, -w, w, 2.76, top, 0, P.stone, { seed, row: 0.62, gone: (a, b, x, y) => kind !== 'pipes' && a > -0.5 && x < 0.5 && b > 3.4 && y < top - 0.6 });
    courses(K, -w, w, 0.6, 2.42, 0, P.stone, { seed: seed + 3 });
  } else {
    courses(K, -w, w, 0.6, top + 0.02, 0, P.stone, { seed });
    courses(K, -w, w, 0, H - 0.3, -0.7, P.stone, { seed: seed + 5, side: -1, l: 0.3 });
  }
  for (const s of [-1, 1]) K.of(B).face([[s * w, 0, -0.7], [s * w, 0, 0], [s * w, H - 0.3, 0], [s * w, H - 0.3, -0.7]], [s, 0, 0], tone(P.stone, 0.3));
  if (H > 3) K.face([[-w, 0, -0.7], [w, 0, -0.7], [w, H - 0.3, -0.7], [-w, H - 0.3, -0.7]], [0, 0, -1], tone(P.stone, 0.2));
  K.of();
  // The skirting, its ledge, and the brass let in over it.
  moulding(K, -w, w, [[0.2, 0], [0.2, 0.36, tone(P.stone, 0.26), B], [0.12, 0.46, tone(P.stone, 0.42), B], [0.14, 0.48, c], [0.14, 0.57, up], [0, 0.6, c]]);
  // Low down a panel of enamel in every bay.
  const y0 = H > 3 ? 1.52 : 1.15;
  const hh = H > 3 ? 0.68 : 0.42;
  framed(K, oblong(0.7, hh + 0.02, y0), [[0, 0, c], [0, 0.07, c], [0.05, 0.1, up], [0.1, 0.05, c], [0.14, 0.05, up], [0.16, 0.012, low]], { stuff: S });
  K.next().of(SKIN.BARE).face([[-0.55, y0 - hh + 0.13, 0.012], [0.55, y0 - hh + 0.13, 0.012], [0.55, y0 + hh - 0.13, 0.012], [-0.55, y0 + hh - 0.13, 0.012]], Z, tone(P.enamel, 0.46), { tones: [1.12, 1.12, 0.86, 0.86] });
  K.of();
  const k = H > 3 ? 1 : 0.6;
  const on = (d) => (x, y) => [x * k, y0 + y * k, d];
  PANEL[(seed - 1) % 4]((pts, wide) => stroke(K, pts, wide, on(0.018), Z, up, { stuff: SKIN.BARE }), (x, y, s) => spark(G, on(0.024), Z, x, y, s, P.glow[2], { short: s > 0.3 ? 0.4 : 0 }));
  if (H > 3) {
    // A belt with rivets, and what the bay is for over it.
    moulding(K, -w, w, [[0, 2.4], [0.13, 2.44, low], [0.13, 2.7, c], [0.17, 2.72, up], [0.17, 2.77, c], [0, 2.82, up]], { stuff: S });
    rivets(K, times(5, (i) => [-w + 0.18 + i * 0.36, 2.57, 0.13]), Z, 0.05, up, { stuff: S });
    FITTED[kind](K, G, P, { top, seed, c, up, low, S });
  }
  // The cornice: a course of brass, teeth under the coping, and the coping.
  moulding(K, -w, w, [[0, top - 0.04], [0.16, top, low], [0.18, top + 0.2, c], [0.12, top + 0.25, up], [0.08, top + 0.27, c], [0.08, H - 0.42, tone(P.stone, 0.52), B], [0.26, H - 0.38, low], [0.3, H - 0.34, c], [0.3, H - 0.07, c], [0.25, H, up], [0.17, H, up], [0.17, H - 0.01, tone(P.stone, 0.6), B], [-0.7, H - 0.01, tone(P.stone, 0.6), B], [-0.7, H - 0.3, tone(P.stone, 0.4), B]], { stuff: S });
  for (let i = 0; i < 4; i++) { const x = -w + 0.225 + i * 0.45; K.box(x - 0.11, top + 0.32, 0.07, x + 0.11, H - 0.44, 0.21, tone(P.trim, 0.56), { stuff: S, skip: 'af', grain: 'x' }); }
  return pieces(K, G);
}
/** What is set into a tall bay, by its kind, between the belt and the cornice. */
const FITTED = {
  /** Leaded panes under a round head: the night, or something behind the wall that looks like it. */
  window(K, G, P, { top, seed, c, up, low, S }) {
    const [a, spring] = [3.02, top - 0.78];
    const path = (e) => { const p = roundPath(0.72 - e, spring, { jamb: 1, n: 8, y0: a + e }); return p; };
    framed(K, path, [[0, 0, c], [0, 0.12, c], [0.04, 0.15, up], [0.09, 0.1, c], [0.1, 0.012, low]], { stuff: S });
    K.next().of(SKIN.IRON);
    const sill = path(0.1);
    K.face(sill.map(([x, y]) => [x, y, 0.012]), Z, 0x1a1c26);
    K.of();
    const g = spring + Math.sqrt(0.6 ** 2 - 0.02 ** 2);
    const rows = 5;
    const edge = (y) => (y <= spring ? 0.6 : Math.sqrt(Math.max(0, 0.6 ** 2 - (y - spring) ** 2)));
    const lay = (y) => a + 0.13 + ((spring - a - 0.13) * y) / 4;
    for (let r = 0; r < rows; r++) for (const s of [-1, 1]) {
      const [b0, b1] = [lay(r) + 0.018, r < 4 ? lay(r + 1) - 0.018 : g];
      const n = r < 4 ? 1 : 4;
      const side = r < 4 ? [[s * edge(b0), b0], [s * edge(b0), b1]] : times(n + 1, (i) => { const q = (i / n) * 1.52; return [s * Math.cos(q) * 0.6, Math.max(b0, spring + Math.sin(q) * 0.6)]; });
      const pts = [[s * 0.022, b0], ...side, ...(r < 4 ? [[s * 0.022, b1]] : [])];
      const lo = NIGHT[Math.min(5, r + (hash3(r, s, seed, 9) > 0.6 ? 1 : 0))];
      G.face(pts.map(([x, y]) => [x, y, 0.024]), Z, lo, { tones: pts.map(([, y]) => 1.1 - ((y - b0) / (b1 - b0 || 1)) * 0.24) });
    }
    // Stars, and a line or two between them.
    const star = times(6, (i) => [(hash3(i, 1, seed, 25) - 0.5) * 0.86, a + 0.4 + ((i + hash3(i, 2, seed, 25) * 0.7) / 6) * (top - a - 0.9)]);
    stroke(G, star.slice(1, 5), 0.012, (x, y) => [x, y, 0.028], Z, mix(NIGHT[2], P.glow[2], 0.4), { stuff: SKIN.BARE });
    star.forEach(([x, y], i) => spark(G, (p, q) => [p, q, 0.034], Z, x, y, i % 3 ? 0.075 : 0.14, i % 3 ? P.glow[2] : P.glow[3], { short: 0 }));
  },
  /** A gauge on its pipe, its hand somewhere it should not be. */
  dial(K, G, P, { top, seed, c, up, low, S }) {
    const cy = 4.3;
    for (const [y0, y1] of [[2.8, cy - 0.7], [cy + 0.7, top]]) K.turn([0, 0, 0.06], 'y', [[0.17, y0], [0.17, y0 + 0.12, up], [0.1, y0 + 0.16, c], [0.1, y1 - 0.12, c], [0.16, y1 - 0.08, up], [0.16, y1, c]], { sides: 5, stuff: S, from: 0, to: 0.5 });
    K.turn([0, cy, 0], 'z', [[0.76, 0], [0.76, 0.14, c], [0.72, 0.19, up], [0.66, 0.19, up], [0.61, 0.1, low], [0, 0.1, tone(T.ivory, 0.62), SKIN.BARE]], { sides: 24, stuff: S });
    ticks(K, [0, cy, 0], 'z', 0.106, 0.48, 0.57, 28, T.ink[1], { w: 0.035, every: 4, more: 0.07, from: -0.18, to: 0.68 });
    stroke(K, times(5, (i) => { const a = -0.9 + (i / 4) * 0.7; return [Math.cos(a) * 0.53, cy + Math.sin(a) * 0.53]; }), 0.07, (x, y) => [x, y, 0.103], Z, T.red[3], { stuff: SKIN.BARE });
    hand(K, [0, cy, 0.115], 2.4 - hash3(seed, 2, 3, 4) * 1.9, 0.5, 0.045, T.red[2]);
    K.turn([0, cy, 0.1], 'z', [[0.07, 0], [0.07, 0.06, up], [0, 0.08, up]], { sides: 7, stuff: S });
    rivets(K, times(6, (i) => { const a = ((i + 0.5) / 6) * TAU; return [Math.cos(a) * 0.69, cy + Math.sin(a) * 0.69, 0.19]; }), Z, 0.03, up, { stuff: S, sides: 4 });
  },
  /** Three pipes with their flanges, and a red wheel to shut one off. */
  pipes(K, G, P, { top }) {
    for (const [x, r, ramp] of [[-0.5, 0.18, T.copper], [0, 0.13, P.trim], [0.44, 0.22, T.green]]) {
      const [c, up] = [tone(ramp, 0.48), tone(ramp, 0.7)];
      const joint = (y) => [[r, y, c], [r + 0.07, y + 0.02, up], [r + 0.07, y + 0.08, c], [r + 0.02, y + 0.085, T.iron[1]], [r + 0.07, y + 0.09, c], [r + 0.07, y + 0.15, c], [r, y + 0.17, up]];
      K.turn([x, 0, 0.08], 'y', [[r + 0.06, 2.78], [r + 0.06, 2.86, up], ...[3.35 + r, 5.2 - r].filter((y) => y < top - 0.4).flatMap(joint), [r, top - 0.12, c], [r + 0.06, top - 0.08, up], [r + 0.06, top + 0.02, c]], { sides: 5, stuff: madeOf(ramp), from: 0, to: 0.5 });
    }
    const o = [0.44, 4.4, 0.4];
    K.rod([0.44, 4.4, 0.26], [0.44, 4.4, 0.46], 0.05, T.steel[2], { sides: 6, stuff: SKIN.BRASS, ends: 'b' });
    K.turn(o, 'z', [[0.29, -0.03], [0.32, 0, T.red[3]], [0.29, 0.03, T.red[4]], [0.25, 0, T.red[2]], [0.29, -0.03, T.red[1]]], { sides: 12, stuff: SKIN.IRON });
    for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + 0.4; K.bar(o, [o[0] + Math.cos(a) * 0.27, o[1] + Math.sin(a) * 0.27, o[2]], 0.045, 0.03, T.red[3], { up: Z, stuff: SKIN.IRON, skip: 'nfa' }); }
  },
  /** A slot in the wall, and a wheel turning somewhere behind it that is not turning now. */
  cog(K, G, P, { seed, c, up, low, S }) {
    const cy = 4.5;
    framed(K, oblong(0.8, 1.22, cy), [[0, 0, c], [0, 0.09, c], [0.05, 0.13, up], [0.12, 0.09, c], [0.12, -0.5, tone(T.soot, 0.6)]], { stuff: S });
    K.next().of(SKIN.DARK).face([[-0.68, 3.4, -0.5], [0.68, 3.4, -0.5], [0.68, 5.6, -0.5], [-0.68, 5.6, -0.5]], Z, T.soot[1]);
    K.of();
    gear(K, [-0.92, cy, -0.2], 14, { axis: 'z', R: 1.5, t: 0.22, deep: 0.24, rim: 0.22, ramp: P.trim, arc: [-0.78, 0.78], turn: 0.1 + seed * 0.1 });
    for (const a of [-0.55, 0.1, 0.75]) K.bar([-0.7, cy + Math.tan(a) * 0.22, -0.2], [-0.92 + Math.cos(a) * 1.02, cy + Math.sin(a) * 1.02, -0.2], 0.17, 0.14, c, { up: Z, stuff: S, skip: 'nfa' });
    gear(K, [0.3, cy - 0.72, -0.38], 9, { axis: 'z', R: 0.6, t: 0.14, deep: 0.13, plain: true, spokes: 4, ramp: T.steel });
    rivets(K, [[-0.74, cy - 1.16, 0.12], [0.74, cy - 1.16, 0.12], [-0.74, cy + 1.16, 0.12], [0.74, cy + 1.16, 0.12]], Z, 0.05, low, { stuff: SKIN.IRON });
  },
  /** Lamplight behind bars, hottest in the middle. */
  grille(K, G, P, { top, c, up, S }) {
    const [y0, y1] = [3.14, top - 0.42];
    const m = (y0 + y1) / 2;
    framed(K, oblong(0.66, (y1 - y0) / 2, m), [[0, 0, c], [0, 0.1, c], [0.04, 0.14, up], [0.1, 0.1, c], [0.12, 0.012, tone(P.trim, 0.2)]], { stuff: S });
    const L4 = [L.lamp[0], L.lamp[1], L.lamp[2], L.lamp[3], L.lamp[2], L.lamp[1], L.lamp[0]];
    L4.forEach((q, i) => { const [a, b] = [i, i + 1].map((j) => y0 + 0.12 + ((y1 - y0 - 0.24) * j) / 7); G.face([[-0.54, a, 0.014], [0.54, a, 0.014], [0.54, b, 0.014], [-0.54, b, 0.014]], Z, q); });
    for (let i = 0; i < 5; i++) { const x = -0.4 + i * 0.2; K.turn([x, 0, 0.05], 'y', [[0.032, y0 + 0.1], [0.032, m - 0.08, T.iron[2]], [0.06, m, T.iron[3]], [0.032, m + 0.08, T.iron[2]], [0.032, y1 - 0.1, T.iron[2]]], { sides: 3, stuff: SKIN.IRON, from: 0, to: 0.5 }); }
    for (const y of [y0 + 0.5, y1 - 0.5]) K.bar([-0.56, y, 0.07], [0.56, y, 0.07], 0.05, 0.07, T.iron[2], { up: UP, stuff: SKIN.IRON, skip: 'nf' });
  },
  /** An astrolabe in low relief, in a frame. */
  plain(K, G, P, { top, seed, c, up, low, S }) {
    const [y0, y1] = [3.08, top - 0.26];
    const m = (y0 + y1) / 2;
    framed(K, oblong(0.68, (y1 - y0) / 2, m), [[0, 0, c], [0, 0.06, c], [0.06, 0.08, up], [0.1, 0.004, low]], { stuff: S });
    hoop(K, [0, m, 0.05], 'z', 0.4, 0.09, 0.1, P.trim, { sides: 20 });
    hoop(K, [0, m + 0.12, 0.04], 'z', 0.24, 0.045, 0.06, P.trim, { sides: 14 });
    spark(K, (x, y) => [x, y, 0.09], Z, 0, m, 0.3, up, { short: 0.5, stuff: S });
    const a = 0.5 + seed * 0.7;
    K.bar([-Math.cos(a) * 0.52, m - Math.sin(a) * 0.52, 0.11], [Math.cos(a) * 0.52, m + Math.sin(a) * 0.52, 0.11], 0.05, 0.03, up, { up: Z, stuff: S, skip: 'a' });
    for (const s of [-1, 1]) K.bar([0, m + s * 0.46, 0.03], [0, m + s * ((y1 - y0) / 2 - 0.16), 0.03], 0.05, 0.05, c, { up: Z, stuff: S, skip: 'nfa' });
  },
};

/** What stands between two bays: a pilaster, a little prouder than the wall. */
export function buildRib(tall, P) {
  P = lookOf(P);
  const [K, G] = bench(11);
  const S = madeOf(P.trim);
  const [c, up, low] = [tone(P.trim, 0.5), tone(P.trim, 0.72), tone(P.trim, 0.28)];
  const all = { stuff: builtOf(P.stone) };
  // Its shaft in long stones, a reed of brass up the face.
  const cut = tall > 4 ? [0.72, 2.6, 4.7, tall - 0.8] : [0.72, tall - 0.8];
  for (let i = 1; i < cut.length; i++) K.box(-0.26, cut[i - 1], -0.02, 0.26, cut[i], 0.24, tone(P.stone, 0.56 + (i % 2) * 0.06), { ...all, skip: 'anf', rims: [-1, 1, -1, 1] });
  if (tall < 4) K.box(-0.26, 0, -0.72, 0.26, tall - 0.3, -0.6, tone(P.stone, 0.4), { ...all, skip: 'ncf' });
  K.turn([0, 0, 0.23], 'y', [[0.07, 0.7], [0.07, tall - 0.8, up]], { sides: 4, stuff: S, from: 0, to: 0.5 });
  K.box(-0.32, 0, -0.02, 0.32, 0.56, 0.38, low, { stuff: S });
  K.box(-0.29, 0.56, -0.02, 0.29, 0.72, 0.33, c, { stuff: S, skip: 'n' });
  for (let y = 1.5; y < tall - 1.2; y += 1.5) { K.box(-0.3, y, -0.02, 0.3, y + 0.15, 0.32, c, { stuff: S }); rivets(K, [[-0.2, y + 0.075, 0.32], [0.2, y + 0.075, 0.32]], Z, 0.035, up, { stuff: S, sides: 4 }); }
  // A capital like the end of an axle, and a stud of light in it.
  K.box(-0.28, tall - 0.8, -0.6, 0.28, tall - 0.68, 0.34, up, { stuff: S, skip: 'a' });
  K.box(-0.3, tall - 0.68, -0.6, 0.3, tall + 0.1, 0.4, c, { stuff: S });
  K.box(-0.32, tall + 0.1, -0.62, 0.32, tall + 0.2, 0.44, up, { stuff: S });
  const o = [0, tall - 0.3, 0.4];
  K.turn(o, 'z', [[0.25, 0], [0.25, 0.05, up], [0.2, 0.08, c], [0.14, 0.08, up], [0.12, 0.05, low]], { sides: 12, stuff: S });
  G.turn(o, 'z', [[0.13, 0.05], [0, 0.09, P.glow[2]]], { sides: 8 });
  return pieces(K, G);
}

/** The column in a corner of a hall, where two walls meet. */
export function buildColumn(tall, P) {
  P = lookOf(P);
  const [K, G] = bench(12);
  const S = madeOf(P.trim);
  hewn(K, [0, 0, 0], P.stone, [[0.72, 0], [0.72, 0.24, 0.3], [0.64, 0.34, 0.44], [0.6, 0.36, 0.5]], 16);
  turned(K, [0, 0, 0], P.trim, [[0.62, 0.34], [0.66, 0.42, 0.4], [0.62, 0.52, 0.6], [0.54, 0.56, 0.4], [0.58, 0.62, 0.66], [0.5, 0.68, 0.5]], 16);
  // Eight flutes, with a brass wire down every other one.
  const ring = (y) => ngon(32, 0.5, y).map(([x, h, z], j) => { const q = [1, 1, 0.84, 0.84][j % 4]; return [x * q, h, z * q]; });
  const bands = tall > 4 ? [2.2, tall - 2] : [tall - 1.4];
  const ys = [0.66, ...bands.flatMap((y) => [y + 0.02, y + 0.4]), tall - 0.6];
  for (let i = 0; i < ys.length; i += 2) loft(K, [ring(ys[i]), ring(ys[i + 1])], (r, j) => tone(P.stone, j % 4 === 0 ? 0.66 : j % 4 === 2 ? 0.36 : 0.5), { stuff: builtOf(P.stone), ends: '', sharp: 0.99 });
  for (let j = 0; j < 4; j++) for (let i = 0; i < ys.length; i += 2) { const a = ((j * 8 + 2.5) / 32) * TAU; K.bar([Math.cos(a) * 0.42, ys[i], Math.sin(a) * 0.42], [Math.cos(a) * 0.42, ys[i + 1], Math.sin(a) * 0.42], 0.05, 0.05, tone(P.trim, 0.66), { up: [Math.cos(a), 0, Math.sin(a)], stuff: S, skip: 'nfa' }); }
  for (const y of bands) turned(K, [0, y, 0], P.trim, [[0.5, 0], [0.58, 0.03, 0.36], [0.6, 0.1, 0.6], [0.54, 0.14, 0.4], [0.54, 0.28, 0.5], [0.6, 0.32, 0.6], [0.58, 0.39, 0.6], [0.48, 0.42, 0.66]], 16);
  // Its head is a gear, and a ball of brass on that.
  turned(K, [0, tall - 0.6, 0], P.trim, [[0.5, 0], [0.54, 0.05, 0.4], [0.5, 0.12, 0.5], [0.7, 0.48, 0.44]], 16);
  gear(K, [0, tall + 0.04, 0], 10, { R: 0.74, t: 0.28, deep: 0.13, rim: 0.4, spokes: 0, hub: 0.5, plain: true, ramp: P.trim, l: 0.56, web: tone(P.trim, 0.2) });
  turned(K, [0, tall + 0.14, 0], P.trim, [[0.3, 0], [0.16, 0.06, 0.4], [0.2, 0.1, 0.5], [0.3, 0.22, 0.44], [0.3, 0.34, 0.6], [0.2, 0.46, 0.74], [0.06, 0.5, 0.8], [0, 0.56, 0.8]], 12);
  return pieces(K, G);
}

/** The post at each side of a way out of a hall, a lamp's glass let into every face of it. */
export function buildJamb(tall, P) {
  P = lookOf(P);
  const [K, G] = bench(13);
  const S = madeOf(P.trim);
  const [c, up, low] = [tone(P.trim, 0.5), tone(P.trim, 0.72), tone(P.trim, 0.28)];
  const box = (r) => ngon(4, r * Math.SQRT2, 0, { spin: 0.5 });
  const at = (r, y) => box(r).map(([x, , z]) => [x, y, z]);
  loft(K, [at(0.7, 0), at(0.7, 0.44), at(0.62, 0.58)], tone(P.stone, 0.3), { stuff: builtOf(P.stone) });
  loft(K, [at(0.58, 0.58), at(0.65, 0.62), at(0.65, 0.72), at(0.56, 0.8)], (r) => [low, c, up][r], { stuff: S });
  for (let k = 0; k < 4; k++) {
    K.in([0, 0, 0], (k * TAU) / 4, () => {
      courses(K, -0.52, 0.52, 0.78, tall, 0.52, P.stone, { row: 0.72, long: 0.9, l: 0.5, seed: k + 3, gone: tall > 4 ? (a, b, x, y) => a > -0.3 && x < 0.3 && b > 1.9 && y < 4.5 : null });
      // An angle of brass up every corner, bolted.
      for (const [a, b] of [[-0.64, -0.42], [0.42, 0.64]]) K.next().of(S, 'y').face([[a, 0.78, 0.63], [b, 0.78, 0.63], [b, tall, 0.63], [a, tall, 0.63]], Z, c, { rims: [0, 1, 0, 1] });
      for (const x of [-0.42, 0.42]) K.face([[x, 0.78, 0.5], [x, 0.78, 0.63], [x, tall, 0.63], [x, tall, 0.5]], [-Math.sign(x), 0, 0], low);
      K.of();
      rivets(K, times(tall > 4 ? 4 : 2, (i) => [-0.53, 1.1 + (i * (tall - 1.6)) / (tall > 4 ? 3 : 1), 0.63]), Z, 0.04, up, { stuff: S, sides: 4 });
      if (tall < 4) return;
      framed(K, oblong(0.33, 1.24, 3.2), [[0, 0.5, c], [0, 0.6, c], [0.03, 0.63, up], [0.09, 0.6, c], [0.1, 0.53, low]], { stuff: S });
      for (const y of [2.8, 3.6]) K.bar([-0.24, y, 0.56], [0.24, y, 0.56], 0.06, 0.05, c, { up: Z, stuff: S, skip: 'nfa' });
    });
    if (tall > 4) G.in([0, 0, 0], (k * TAU) / 4, () => [[2.05, 1], [2.8, 2], [3.6, 1]].forEach(([y, l], i, A) => G.face([[-0.24, y, 0.53], [0.24, y, 0.53], [0.24, A[i + 1]?.[0] ?? 4.35, 0.53], [-0.24, A[i + 1]?.[0] ?? 4.35, 0.53]], Z, P.glow[l], { tones: i === 1 ? [1, 1, 1, 1] : i ? [1, 1, 0.8, 0.8] : [0.8, 0.8, 1, 1] })));
  }
  loft(K, [at(0.6, tall - 0.12), at(0.72, tall - 0.04), at(0.72, tall + 0.16), at(0.6, tall + 0.26)], (r) => [low, c, up][r], { stuff: S });
  turned(K, [0, tall + 0.26, 0], P.trim, [[0.5, 0], [0.54, 0.05, 0.6], [0.46, 0.16, 0.5], [0.24, 0.34, 0.56], [0.1, 0.42, 0.5], [0.17, 0.52, 0.66], [0.1, 0.62, 0.6], [0, 0.74, 0.7]], 12);
  return pieces(K, G);
}

/* ------------------------------------------------------------ the great wheels ------------------------------------------------------------ */

/** How high the stone is that every great wheel stands on. */
export const PLINTH = 0.8;
/** That stone, 3.5 m from its middle to its edge: two steps, brass let into their lips, and stars in the top. */
export function buildPlinth(P) {
  P = lookOf(P);
  const [K, G] = bench(14);
  const S = madeOf(P.trim);
  const o = [0, 0, 0];
  const stones = (l, n) => (j) => tone(P.stone, l + (hash3(Math.floor(j / 2), n, 1, 4) - 0.5) * 0.16);
  const B = builtOf(P.stone);
  K.turn(o, 'y', [[3.5, 0], [3.5, 0.3, stones(0.4, 1)]], { sides: 36, stuff: B });
  turned(K, o, P.trim, [[3.5, 0.3], [3.53, 0.33, 0.4], [3.52, 0.4, 0.6], [3.44, 0.43, 0.74], [3.36, 0.42, 0.5]], 36);
  K.turn(o, 'y', [[3.37, 0.42], [3.14, 0.42, stones(0.5, 2)], [3.14, 0.68, stones(0.32, 3)]], { sides: 36, stuff: B });
  turned(K, o, P.trim, [[3.14, 0.68], [3.18, 0.71, 0.4], [3.17, 0.77, 0.6], [3.09, 0.8, 0.74], [3.02, 0.79, 0.5]], 36);
  K.turn(o, 'y', [[3.03, 0.79], [2.8, 0.79, tone(P.enamel, 0.42), SKIN.BARE]], { sides: 36 });
  turned(K, o, P.trim, [[2.81, 0.79], [2.78, 0.81, 0.66], [2.68, 0.81, 0.66], [2.65, 0.78, 0.3]], 36);
  K.turn(o, 'y', [[2.66, 0.78], [1.5, 0.78, stones(0.26, 5)], [0, 0.78, tone(P.stone, 0.18)]], { sides: 24, stuff: B });
  // Joints between the stones, bolts in the riser, and a star at each hour.
  const at = round(o, 'y');
  for (let k = 0; k < 18; k++) { const a = ((k + 0.5) / 18) * TAU; K.next().of(SKIN.DARK).face([at(a - 0.004, 3.503, 0), at(a + 0.004, 3.503, 0), at(a + 0.004, 3.503, 0.3), at(a - 0.004, 3.503, 0.3)], at(a, 1), tone(P.stone, 0.06)); }
  K.of();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; rivets(K, [at(a, 3.13, 0.55)], at(a, 1), 0.07, tone(P.trim, 0.7), { stuff: S }); }
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; spark(k % 2 ? K : G, (x, y) => at(a + x / 2.91, 2.91 + y, 0.8), UP, 0, 0, k % 2 ? 0.07 : 0.11, k % 2 ? tone(P.trim, 0.8) : P.glow[2], { short: 0 }); }
  return pieces(K, G);
}

/**
 * The nine wheels that turn in the galleries, one to each, 3.3 m out at the most and standing on the plinth. Each is
 * { still, moving }: what stands and what goes round, `moving` as [parts, x, y, z, (seconds) -> how far it has turned].
 */
const beat = (t, from = 0.72) => Math.floor(t) + Math.max(0, Math.min(1, ((t % 1) - from) / (1 - from))) ** 2;
/** A figure's strokes, 0 to 9, in a box about its middle one high and six tenths wide. */
const FIGURE = [
  [[-0.24, -0.4, -0.24, 0.4], [0.24, -0.4, 0.24, 0.4], [-0.16, 0.5, 0.16, 0.5], [-0.16, -0.5, 0.16, -0.5]],
  [[0.04, -0.5, 0.04, 0.5], [-0.16, 0.32, 0.04, 0.5], [-0.14, -0.5, 0.22, -0.5]],
  [[-0.24, 0.5, 0.14, 0.5], [0.24, 0.4, 0.24, 0.12], [0.24, 0.12, -0.24, -0.5], [-0.24, -0.5, 0.26, -0.5]],
  [[-0.24, 0.5, 0.24, 0.5], [0.24, 0.5, -0.02, 0.08], [-0.02, 0.08, 0.22, -0.1], [0.22, -0.1, 0.14, -0.46], [0.14, -0.46, -0.24, -0.46]],
  [[0.12, -0.5, 0.12, 0.5], [0.12, 0.5, -0.26, -0.2], [-0.26, -0.2, 0.28, -0.2]],
  [[0.22, 0.5, -0.2, 0.5], [-0.2, 0.5, -0.24, 0.06], [-0.24, 0.06, 0.18, 0.06], [0.24, -0.04, 0.24, -0.36], [0.16, -0.48, -0.24, -0.48]],
  [[0.18, 0.5, -0.2, 0.1], [-0.24, 0.04, -0.24, -0.4], [-0.16, -0.5, 0.16, -0.5], [0.24, -0.4, 0.24, -0.08], [0.18, 0, -0.2, 0]],
  [[-0.24, 0.5, 0.26, 0.5], [0.26, 0.5, -0.06, -0.5]],
  [[-0.18, 0.5, 0.18, 0.5], [0.2, 0.44, 0.2, 0.1], [-0.2, 0.44, -0.2, 0.1], [-0.18, 0.04, 0.18, 0.04], [0.24, -0.06, 0.24, -0.42], [-0.24, -0.06, -0.24, -0.42], [-0.18, -0.5, 0.18, -0.5]],
  [[0.24, -0.04, 0.24, 0.4], [0.16, 0.5, -0.16, 0.5], [-0.24, 0.4, -0.24, 0.08], [-0.18, 0, 0.2, 0], [0.22, -0.08, -0.12, -0.5]],
];
/**
 * A coil of ribbon standing on its edge: `R(s)` how far out its outer face is after `s` turns, `turns` of them, `w` thick. It
 * shows from `y0` to `y1`, its outermost turn from `out`. `hue(s, a)` tones it, one tone running into the next.
 */
function coil(K, o, R, turns, w, y0, y1, hue, { n = 26, out = y0 } = {}) {
  const at = round(o, 'y');
  const dim = (c, y) => shade(c, y > y1 - 0.01 ? 1 : 0.36);
  const strip = (from, to, foot) => {
    const m = Math.round((to - from) * n);
    const s = (i) => from + i / n;
    const paint = (l) => (i, j) => { const c = shade(hue(s(i), s(i) * TAU), l); return j ? c : foot < y0 ? shade(c, 0.8) : dim(c, foot); };
    shell(K, m, 1, (i, j) => at(s(i) * TAU, R(s(i)), j ? y1 : foot), null, { stuff: SKIN.BRASS, paint: paint(1) });
    shell(K, m, 1, (i, j) => at(s(i) * TAU, R(s(i)) - w, j ? y1 : foot), null, { stuff: SKIN.BRASS, side: -1, paint: (i, j) => (j ? paint(0.8)(i, 1) : dim(paint(0.8)(i, 1), foot)) });
    shell(K, m, 1, (i, j) => at(s(i) * TAU, R(s(i)) - (j ? w : 0), y1), null, { stuff: SKIN.BRASS, paint: (i) => paint(1.36)(i, 1) });
  };
  strip(0, turns - 1.25, y0);
  strip(turns - 1.25, turns, out);
  const [a, r] = [turns * TAU, R(turns)];
  K.next().of(SKIN.BRASS).face([at(a, r - w, out), at(a, r, out), at(a, r, y1), at(a, r - w, y1)], sub(at(a + 0.1, r), at(a, r)), shade(hue(turns, a), 1.2), { rims: [0, 1, 1, 1] });
  K.of();
}
/** Blue steel, gone violet and then straw where it has been worked hardest. */
const heat = (s, a) => {
  const h = 0.5 + 0.5 * Math.sin(a * 2 + s * 1.1);
  const c = mix(tone(T.blued, 0.34 + h * 0.2), T.violet[3], Math.max(0, Math.min(1, (h - 0.7) * 5)));
  return mix(c, T.gold[2], Math.max(0, Math.min(1, (h - 0.93) * 18)));
};

export const WHEELS = [
  // The winding drum: a cable on it, bars to turn it by, and a ratchet to hold it.
  () => {
    const [K, G] = bench(20, true);
    const o = [0, 0, 0];
    gear(K, [0, 0.35, 0], 22, { R: 3.1, t: 0.5, spokes: 8, web: T.night[1], deep: 0.34, hub: 0.5 });
    // Cable, turn over turn, and the flange that keeps it on.
    turned(K, o, T.brass, [[1.86, 0.6], [1.9, 0.64, 0.4], [1.9, 0.72, 0.66], [1.6, 0.74, 0.3]], 26);
    const ply = 9;
    K.turn(o, 'y', [[1.62, 0.74], ...times(ply, (i) => { const y = 0.76 + i * 0.145; const c = shade(0xc0a068, 0.9 + (i % 3) * 0.07); return [[1.74, y + 0.036, shade(c, 0.84)], [1.74, y + 0.108, c], [1.63, y + 0.145, shade(c, 0.7)]]; }).flat()], { sides: 28, stuff: SKIN.ROPE });
    K.line(times(9, (k) => { const a = 0.4 + k * 0.1; return [Math.cos(a) * (1.76 + k * 0.012), 0.95 + k * 0.05, Math.sin(a) * (1.76 + k * 0.012)]; }), 0.07, 0xd0b078, { sides: 5 });
    // The ratchet: twenty teeth that all lean one way.
    const at = round(o, 'y');
    K.next().of(SKIN.IRON);
    for (let k = 0; k < 20; k++) {
      const [a, b] = [(k / 20) * TAU, ((k + 1) / 20) * TAU];
      K.face([at(a, 1.3, 2.4), at(a, 2.1, 2.4), at(b, 1.78, 2.4), at(b, 1.3, 2.4)], UP, T.steel[3], { rims: [0, 1, 0, 1] });
      K.face([at(a, 2.1, 2.12), at(b, 1.78, 2.12), at(b, 1.78, 2.4), at(a, 2.1, 2.4)], at((a + b) / 2, 1), T.steel[2], { rims: [0, 1, 1, 1] });
      K.face([at(a, 1.78, 2.12), at(a, 2.1, 2.12), at(a, 2.1, 2.4), at(a, 1.78, 2.4)], at(a - TAU / 4, 1), T.steel[1]);
    }
    K.of();
    turned(K, o, T.brass, [[1.5, 2.38], [1.5, 2.46, 0.5], [1.42, 2.52, 0.7], [0.8, 2.5, 0.44], [0.78, 2.6, 0.5], [0.7, 2.86, 0.6], [0.5, 2.92, 0.7], [0.36, 3.06, 0.5], [0.16, 3.1, 0.7], [0, 3.12, 0.7]], 20);
    // Four bars through its head, wood in the hand and a brass knob to each.
    for (let k = 0; k < 4; k++) K.in([0, 2.7, 0], -((k * TAU) / 4 + 0.4), () => {
      K.of(SKIN.BRASS).rod([0.6, 0, 0], [2.24, 0, 0], [0.13, 0.1], T.steel[3], { sides: 7, ends: '' });
      K.turn([2.1, 0, 0], 'x', [[0.12, 0], [0.17, 0.05, tone(T.brass, 0.7), SKIN.BRASS], [0.14, 0.14, tone(T.brass, 0.5), SKIN.BRASS], [0.2, 0.34, T.wood[4], SKIN.WOOD], [0.17, 0.6, T.wood[3], SKIN.WOOD], [0.15, 0.8, T.wood[4], SKIN.WOOD], [0.2, 0.86, tone(T.brass, 0.6), SKIN.BRASS], [0.2, 1, tone(T.brass, 0.7), SKIN.BRASS], [0, 1.1, tone(T.brass, 0.6), SKIN.BRASS]], { sides: 8, grain: 'along' });
      rivets(K, [[1.2, 0.1, 0]], UP, 0.05, T.steel[4], { stuff: SKIN.BRASS });
    });
    // The pawl that clicks along its teeth, on a post of its own.
    const [Q, J] = bench(21);
    Q.in([2.55, 0, 2.3], 0.74, () => {
      loft(Q, [0, 0.16, 0.26].map((y, i) => ngon(4, [0.5, 0.5, 0.4][i], y, { spin: 0.5 })), T.iron[2], { stuff: SKIN.IRON });
      loft(Q, [[0.34, 0.26], [0.26, 0.5], [0.24, 2.1], [0.34, 2.26]].map(([r, y]) => ngon(4, r, y, { spin: 0.5 })), T.iron[2], { stuff: SKIN.IRON });
      turned(Q, [0, 0, 0], T.brass, [[0.36, 2.24], [0.42, 2.3, 0.4], [0.42, 2.42, 0.6], [0.2, 2.48, 0.7], [0.16, 2.66, 0.5], [0, 2.72, 0.7]], 10);
    });
    sawn(Q, [[2.5, 2.55], [2.2, 2.42], [1.5, 1.32], [1.36, 1.5], [1.5, 1.66], [2.14, 2.42]], (x, z, d) => [x, d, z], 2.42, 2.56, T.steel[3], { stuff: SKIN.BRASS });
    return { still: pieces(Q, J), moving: [[pieces(K, G), 0, 0, 0, (t) => beat(t * 0.8) * 0.0785]] };
  },
  // The idle gear: nothing drives it and it drives nothing, but it turns.
  () => {
    const [K, G] = bench(22, true);
    gear(K, [0, 0.55, 0], 24, { R: 3.3, t: 0.7, spokes: 6, bend: 0.9, deep: 0.4, hub: 0.3 });
    gear(K, [0, 1.2, 0], 12, { R: 1.7, t: 0.44, spokes: 0, web: null, ramp: T.copper, hub: 0.5, rim: 0.42, deep: 0.3 });
    K.turn([0, 0, 0], 'y', [[0.9, 1.42], [0.8, 1.43, T.blued[2], SKIN.BARE]], { sides: 20 });
    turned(K, [0, 0, 0], T.brass, [[0.62, 1.4], [0.56, 1.5, 0.6], [0.3, 1.62, 0.44], [0.24, 1.74, 0.6], [0.32, 1.8, 0.7], [0.24, 1.88, 0.5], [0.16, 2.2, 0.6], [0.3, 2.3, 0.7], [0.1, 2.36, 0.5]], 12);
    ticks(K, [0, 0, 0], 'y', 0.905, 2.42, 2.52, 60, T.brass[0], { w: 0.06, every: 5, more: 0.05 });
    // A star on the end of its axle.
    const c = [0, 2.62, 0];
    const d = 0.577;
    burst(G, c, [[[0, 1, 0], 0.72, 0.17], [[0, -1, 0], 0.34, 0.15], [[1, 0, 0], 0.72, 0.17], [[-1, 0, 0], 0.72, 0.17], [[0, 0, 1], 0.72, 0.17], [[0, 0, -1], 0.72, 0.17], ...[[d, d, d], [-d, d, d], [d, d, -d], [-d, d, -d], [d, -d, d], [-d, -d, d], [d, -d, -d], [-d, -d, -d]].map((v) => [v, 0.36, 0.11])], L.star);
    return { still: [], moving: [[pieces(K, G), 0, 0, 0, (t) => t * 0.16]] };
  },
  // The long winding: the cone a chain is wound on, that pulls as hard at the end of the week as at the start.
  () => {
    const [K, G] = bench(23, true);
    const o = [0, 0, 0];
    gear(K, [0, 0.25, 0], 26, { R: 3.3, t: 0.4, spokes: 0, web: T.night[1], hub: 0.8, rim: 0.12, deep: 0.3 });
    const R = (h) => 2.7 - (h - 0.4) * 0.56;
    // A groove that climbs it, and the chain lying in the groove, link by link.
    const n = 30;
    const at = round(o, 'y');
    const rise = 0.5;
    const up = 5;
    K.next().of(SKIN.BRASS);
    for (let k = 0; k < n * up; k++) {
      const [s, e] = [k / n, (k + 1) / n];
      const [a, b] = [s * TAU, e * TAU];
      const [y, z] = [0.42 + s * rise, 0.42 + e * rise];
      const lip = 0.17;
      const P = (q, yy, r) => at(q, r, yy);
      const out = at((a + b) / 2, 1);
      K.face([P(a, y, R(y)), P(b, z, R(z)), P(b, z + lip, R(z)), P(a, y + lip, R(y))], out, tone(T.brass, 0.5), { rims: [1, 0, 1, 0], norms: [a, b, b, a].map((x) => [Math.cos(x), 0.3, Math.sin(x)]) });
      K.face([P(a, y + lip, R(y)), P(b, z + lip, R(z)), P(b, z + lip, R(z) - 0.26), P(a, y + lip, R(y) - 0.26)], UP, tone(T.brass, 0.72), { rims: [1, 0, 0, 0] });
      K.face([P(a, y + lip, R(y) - 0.26), P(b, z + lip, R(z) - 0.26), P(b, z + rise, R(z) - 0.28), P(a, y + rise, R(y) - 0.28)], out, tone(T.brass, 0.16));
    }
    K.of(SKIN.IRON);
    for (let k = 0; k < n * up; k++) {
      const [a, w] = [((k + 0.5) / n) * TAU, (TAU / n) * (k % 2 ? 0.74 : 0.62)];
      const y = 0.42 + ((k + 0.5) / n) * rise + 0.17;
      const r = R(y) - 0.02;
      const [h, d] = k % 2 ? [0.3, 0.06] : [0.2, 0.14];
      const c = k % 2 ? T.steel[3] : T.iron[3];
      const [y0, y1] = [y + (0.31 - h) / 2, y + (0.31 + h) / 2];
      K.next();
      K.face([at(a - w / 2, r + d, y0), at(a + w / 2, r + d, y0), at(a + w / 2, r + d, y1), at(a - w / 2, r + d, y1)], at(a, 1), c, { rims: [1, 1, 1, 1] });
      K.face([at(a - w / 2, r + d, y1), at(a + w / 2, r + d, y1), at(a + w / 2, r - 0.12, y1), at(a - w / 2, r - 0.12, y1)], UP, shade(c, 1.1));
    }
    K.of();
    turned(K, o, T.brass, [[1.36, 2.88], [1.46, 2.98, 0.4], [1.46, 3.1, 0.6], [1.36, 3.16, 0.76], [0.62, 3.16, 0.44], [0.6, 3.24, 0.5], [0.5, 3.3, 0.7]], 24);
    K.turn(o, 'y', [[0.44, 3.24], [0.44, 3.42, T.steel[2]], [0.36, 3.5, T.steel[4]], [0, 3.5, T.steel[3]]], { sides: 4, smooth: false, stuff: SKIN.BRASS });
    rivets(K, times(8, (k) => at((k / 8) * TAU, 1.02, 3.16)), UP, 0.09, tone(T.brass, 0.8));
    return { still: [], moving: [[pieces(K, G), 0, 0, 0, (t) => -t * 0.22]] };
  },
  // The broken tooth: it goes until the gap comes round, stops, and thinks better of it.
  () => {
    const [K, G] = bench(24, true);
    const at0 = (6 * TAU) / 18;
    const crack = (r) => at0 + 0.2 * Math.sin(r * 3.1) - (3.2 - r) * 0.07;
    gear(K, [0, 0.7, 0], 18, { R: 3.3, t: 0.7, spokes: 4, deep: 0.46, hub: 0.34, rim: 0.3, gone: 6, ramp: T.copper });
    const at = round([0, 0, 0], 'y');
    // Where the tooth was: raw metal, and the crack that runs in from it.
    const jag = times(7, (i) => [at0 - 0.09 + i * 0.03, 2.85 + (i % 2 ? 0.1 : 0.02) + (i % 3) * 0.03]);
    K.next().of(SKIN.BRASS);
    for (let i = 0; i < 6; i++) {
      const [p, q] = [jag[i], jag[i + 1]];
      K.face([at(p[0], 2.82, 1.051), at(q[0], 2.82, 1.051), at(q[0], q[1], 1.03), at(p[0], p[1], 1.03)], UP, T.copper[4], { rims: [0, 0, 1, 0] });
      K.face([at(p[0], p[1], 0.36), at(q[0], q[1], 0.36), at(q[0], q[1], 1.03), at(p[0], p[1], 1.03)], at(at0, 1), T.copper[4]);
    }
    K.of(SKIN.DARK);
    const run = times(10, (i) => 2.84 - i * 0.145);
    for (let i = 0; i < 9; i++) {
      const [r, s] = [run[i], run[i + 1]];
      const [w, v] = [0.05 * (1 - i / 10), 0.05 * (1 - (i + 1) / 10)];
      const y = r > 2.62 || r < 2.24 ? 1.058 : 1.032;
      K.face([at(crack(r) - w / r, r, y), at(crack(r) + w / r, r, y), at(crack(s) + v / s, s, y), at(crack(s) - v / s, s, y)], UP, 0x1a0c06);
    }
    K.of();
    // Two straps bolted over the crack.
    for (const r of [2.06, 2.68]) {
      const a = crack(r);
      const [tx, tz] = [-Math.sin(at0), Math.cos(at0)];
      const [x, , z] = at(a, r);
      const p = (k, y) => [x + tx * k, y, z + tz * k];
      K.bar(p(-0.62, 1.11), p(0.62, 1.11), 0.3, 0.1, T.iron[3], { up: UP, stuff: SKIN.IRON });
      for (const k of [-0.46, 0.46]) K.turn(p(k, 1.16), 'y', [[0.12, 0], [0.12, 0.08, T.steel[3]], [0.05, 0.11, T.steel[4]], [0, 0.11, T.steel[4]]], { sides: 6, smooth: false, stuff: SKIN.BRASS });
    }
    turned(K, [0, 0, 0], T.iron, [[0.72, 1.06], [0.68, 1.2, 0.5], [0.5, 1.26, 0.7], [0.48, 1.6, 0.44], [0.56, 1.66, 0.6], [0.56, 1.8, 0.5], [0.4, 1.9, 0.7], [0, 1.92, 0.6]], 12);
    const [Q, J] = bench(25);
    // The tooth, where it fell.
    Q.in([2.25, 0, 2.25], 0.6, () => sawn(Q, [[-0.36, -0.3], [-0.1, -0.34], [0.12, -0.28], [0.36, -0.3], [0.24, 0.26], [-0.24, 0.26]], (x, z, y) => [x, y, z], 0, 0.36, T.copper[2], { stuff: SKIN.BRASS, back: false, edge: T.copper[3] }));
    for (const [x, z, s] of [[1.8, 2.5, 0.1], [2.6, 1.9, 0.07], [2, 2.75, 0.06]]) Q.of(SKIN.BRASS).chunk([x, s * 0.5, z], s, T.copper[3], { n: 6, seed: x * 9 });
    turned(Q, [0, 0, 0], T.iron, [[1.2, 0], [1.2, 0.16, 0.4], [1.06, 0.3, 0.56], [0.6, 0.34, 0.4]], 16);
    return { still: pieces(Q, J), moving: [[pieces(K, G), 0, 0, 0, (t) => { const u = (t % 14) / 14; return (Math.floor(t / 14) + (u < 0.72 ? u * 1.32 : u < 0.8 ? 0.95 - Math.sin((u - 0.72) * 39) * 0.012 : 0.95 + (u - 0.8) * 0.25)) * TAU; }]] };
  },
  // The slow wheel: a map of the stars as thick as a millstone. Once round in the time it takes a mountain to notice.
  () => {
    const [K, G] = bench(26, true);
    const o = [0, 0, 0];
    const at = round(o, 'y');
    turned(K, o, T.brass, [[3.2, 0.1], [3.25, 0.16, 0.4], [3.25, 0.44, 0.5], [3.18, 0.5, 0.72], [3.05, 0.52, 0.3]], 48);
    K.turn(o, 'y', [[3.05, 0.5], [3.05, 1, (j) => (Math.floor(j / 2) % 2 ? T.blued[2] : T.brass[1])]], { sides: 48, stuff: SKIN.BRASS });
    turned(K, o, T.brass, [[3.05, 0.98], [3.18, 1, 0.3], [3.25, 1.06, 0.4], [3.25, 1.32, 0.5], [3.17, 1.4, 0.74], [2.98, 1.4, 0.66], [2.96, 1.375, 0.3]], 48);
    K.turn(o, 'y', [[2.97, 1.375], [2.48, 1.375, T.ivory[2], SKIN.BARE]], { sides: 48 });
    turned(K, o, T.brass, [[2.5, 1.375], [2.48, 1.4, 0.7], [2.4, 1.4, 0.7], [2.38, 1.36, 0.3]], 40);
    K.turn(o, 'y', [[2.39, 1.36], [1.3, 1.36, (j) => tone(T.night, 0.2 + (j % 7 === 0 ? 0.05 : 0))], [0, 1.36, T.night[1]]], { sides: 24, stuff: SKIN.BARE });
    ticks(K, o, 'y', 1.38, 2.8, 2.93, 60, T.brass[1], { w: 0.05, every: 5, more: 0.28 });
    // The months' signs go round the ivory; the stars, joined into their figures, in the middle.
    for (let k = 0; k < 9; k++) { const a = ((k + 0.5) / 9) * TAU; strokes(K, SIGNS[k], (x, y) => at(a - x * 0.05, 2.63 + y * 0.12, 1.382), UP, 0.26, T.night[1]); }
    const stars = times(38, (i) => [Math.sqrt(hash3(i, 1, 7, 3)) * 2.3, hash3(i, 2, 7, 3) * TAU, hash3(i, 3, 7, 3)]).map(([r, a, n]) => [Math.cos(a) * r, Math.sin(a) * r, n]).filter(([x, z]) => Math.hypot(x, z) > 0.56);
    const put = (d) => (x, z) => [x, 1.36 + d, z];
    stars.forEach(([x, z, n], i) => {
      const q = stars[i + 1];
      if (q && i % 4 !== 3 && Math.hypot(x - q[0], z - q[1]) < 2) strokes(K, [[x, z, q[0], q[1]]], put(0.006), UP, 0.035, T.gold[2], { stuff: SKIN.BRASS });
      spark(G, put(0.014), UP, x, z, n > 0.7 ? 0.2 : 0.11, L.star[n > 0.7 ? 3 : 2], { short: n > 0.7 ? 0.36 : 0 });
    });
    for (const r of [0.9, 1.7]) hoop(K, [0, 1.36, 0], 'y', r, 0.03, 0.02, T.brass, { sides: 32 });
    turned(K, o, T.gold, [[0.52, 1.36], [0.5, 1.46, 0.5], [0.36, 1.52, 0.7], [0.3, 1.66, 0.5], [0.34, 1.72, 0.66], [0.2, 1.84, 0.6], [0, 1.9, 0.8]], 12);
    return { still: [], moving: [[pieces(K, G), 0, 0, 0, (t) => t * 0.03]] };
  },
  // The quiet train: three arbors, each wheel turning the next one's pinion.
  () => {
    const wheel = (big, small, y0, y1, ramp, top, s) => {
      const [K, G] = bench(s, true);
      turned(K, [0, 0, 0], T.steel, [[0.2, 0], [0.2, 0.05, 0.4], [0.15, 0.1, 0.5], [0.15, top - 0.12, 0.5], [0.1, top - 0.1, 0.6], [0.1, top, 0.7], [0, top + 0.02, 0.8]], 8);
      if (small) gear(K, [0, y0, 0], small, { R: gearRadius(small) + 0.15, t: 0.5, spokes: 0, hub: 0.4, rim: 0.46, plain: true, ramp: T.steel, deep: 0.3, bore: 0.12 });
      if (big) gear(K, [0, y1, 0], big, { R: gearRadius(big) + 0.15, t: 0.34, spokes: 5, ramp, deep: 0.34, bore: 0.14, rim: 0.16, back: y1 > 1 });
      return [K, G];
    };
    const A = wheel(16, 0, 0, 0.6, T.brass, 1.3, 27);
    const B = wheel(14, 6, 0.6, 1.3, T.copper, 2, 28);
    const C = wheel(0, 6, 1.3, 0, T.brass, 2.8, 29);
    // A fan on the last of them, to keep it quiet: four blades set aslant.
    for (let k = 0; k < 4; k++) C[0].in([0, 2.3, 0], (k * TAU) / 4, () => {
      C[0].bar([0.1, 0, 0], [0.5, 0, 0], 0.07, 0.05, T.steel[3], { stuff: SKIN.BRASS });
      C[0].in([0.44, 0, 0], { pitch: 0.5 }, () => sawn(C[0], [[0, -0.12], [0.56, -0.26], [0.66, 0], [0.56, 0.26], [0, 0.12]], (x, y, d) => [x, y, d], -0.02, 0.02, T.blued[2], { stuff: SKIN.IRON, edge: T.blued[4] }));
    });
    turned(C[0], [0, 2.18, 0], T.brass, [[0.12, 0], [0.24, 0.03, 0.4], [0.24, 0.2, 0.56], [0.12, 0.24, 0.7]], 10);
    const [Q, J] = bench(30);
    turned(Q, [0, 0, 0], T.iron, [[3, 0], [3, 0.09, 0.4], [2.94, 0.14, 0.6], [2.7, 0.14, 0.4], [2.66, 0.11, 0.2], [0, 0.11, 0.3]], 40);
    for (const [x, z] of [[-1.25, 0.3], [1.55, -0.35], [-0.87, -1.3]]) turned(Q, [x, 0.1, z], T.brass, [[0.44, 0], [0.42, 0.06, 0.5], [0.3, 0.08, 0.7], [0.22, 0.02, 0.2]], 12);
    rivets(Q, times(12, (k) => round([0, 0, 0], 'y')((k / 12) * TAU, 2.82, 0.14)), UP, 0.06, T.steel[3], { stuff: SKIN.BRASS });
    return {
      still: pieces(Q, J),
      moving: [
        [pieces(...A), -1.25, 0.14, 0.3, (t) => t * 0.2],
        [pieces(...B), 1.55, 0.14, -0.35, (t) => -t * 0.2 * (16 / 6) + 0.1],
        [pieces(...C), -0.87, 0.14, -1.3, (t) => t * 0.2 * (16 / 6) * (14 / 6) + 0.3],
      ],
    };
  },
  // The second hand: a clock's face laid on its back, and the only one of its hands that is right.
  () => {
    const [K, G] = bench(31);
    const o = [0, 0, 0];
    turned(K, o, T.brass, [[3.22, 0], [3.3, 0.06, 0.3], [3.3, 0.5, 0.42], [3.24, 0.62, 0.6], [3.26, 0.7, 0.7], [3.12, 0.72, 0.7], [3.06, 0.66, 0.3]], 48);
    K.turn(o, 'y', [[3.08, 0.66], [1.9, 0.66, T.ivory[3], SKIN.BARE]], { sides: 48 });
    turned(K, o, T.brass, [[1.92, 0.66], [1.9, 0.69, 0.66], [1.8, 0.69, 0.66], [1.78, 0.65, 0.3]], 36);
    K.turn(o, 'y', [[1.79, 0.65], [0, 0.65, T.blued[1], SKIN.BARE]], { sides: 36 });
    ticks(K, o, 'y', 0.666, 2.92, 3.04, 60, T.ink[1], { w: 0.06, every: 5, more: 0.06 });
    hours(K, o, 'y', 0.667, 2.42, 0.66, T.ink[1], { w: 0.1 });
    for (let i = 0; i < 16; i++) { const [a, r] = [i * 2.4, 0.5 + i * 0.07]; spark(i % 4 ? K : G, (x, z) => [x, 0.66, z], UP, Math.cos(a) * r, Math.sin(a) * r, i % 4 ? 0.09 : 0.16, i % 4 ? T.blued[3] : L.star[2], { short: 0 }); }
    const hand1 = (len, w, ramp, y, tail, s) => {
      const [H, I] = bench(s, true);
      hand(H, [0, 0, 0], 0, len, w, tone(ramp, 0.6), { axis: 'y', h: y, t: 0.1, tail, stuff: madeOf(ramp) });
      turned(H, [0, y, 0], ramp, [[0.36, 0], [0.36, 0.14, 0.5], [0.28, 0.2, 0.7], [0.12, 0.2, 0.5], [0.1, 0.26, 0.7], [0, 0.28, 0.7]], 14);
      if (tail > 0.6) { hoop(H, [-tail, y + 0.05, 0], 'y', 0.3, 0.12, 0.1, ramp, { sides: 16 }); }
      return pieces(H, I);
    };
    return { still: pieces(K, G), moving: [[hand1(1.7, 0.2, T.steel, 0.74, 0.4, 32), 0, 0, 0, () => 2.2], [hand1(2.6, 0.16, T.steel, 0.92, 0.5, 33), 0, 0, 0, () => -0.9], [hand1(2.9, 0.09, T.red, 1.1, 0.8, 34), 0, 0, 0, (t) => -(beat(t, 0.86) % 60) * (TAU / 60) + TAU / 4]] };
  },
  // The counting wheel: four drums of figures. Nobody has found out what it counts.
  () => ({
    still: [],
    moving: times(4, (k) => {
      const [K, G] = bench(35 + k, true);
      const R = 3.24 - k * 0.66;
      const y = 0.05 + k * 0.6;
      const ramp = [T.night, T.brass, T.night, T.gold][k];
      const o = [0, y, 0];
      const at = round(o, 'y');
      const inn = k < 3 ? R - 0.64 : 0.5;
      turned(K, o, T.brass, [[R - 0.04, 0], [R, 0.03, 0.4], [R, 0.08, 0.6], [R - 0.05, 0.1, 0.5]], 40);
      const skin = { sides: 40, stuff: k % 2 ? SKIN.BRASS : SKIN.BARE };
      K.turn(o, 'y', [[R - 0.05, 0.1], [R - 0.05, 0.5, tone(ramp, 0.4)]], skin);
      turned(K, o, T.brass, [[R - 0.05, 0.5], [R, 0.52, 0.5], [R, 0.57, 0.66], [R - 0.05, 0.6, 0.76], [R - 0.09, 0.6, 0.7], [R - 0.1, 0.58, 0.3]], 40);
      K.turn(o, 'y', [[R - 0.1, 0.58], [inn, 0.58, tone(ramp, 0.5)]], skin);
      // Read from outside, looking in over the edge: every figure stands on the rim.
      for (let n = 0; n < 10; n++) {
        const a = ((n + 0.5) / 10) * TAU;
        const [S, c] = k % 2 ? [K, T.ink[0]] : [G, L.lamp[2]];
        const s = 0.4;
        strokes(S, FIGURE[n], (x, v) => at(a - (x * s) / (R - 0.34), R - 0.34 - v * s, 0.59), UP, 0.15, c);
        strokes(S, FIGURE[n], (x, v) => at(a - (x * 0.3) / R, R - 0.044, 0.3 + v * 0.3), at(a, 1).map((p, i) => (i === 1 ? 0 : p)), 0.15, c);
        const b = (n / 10) * TAU;
        K.next().of(SKIN.BRASS);
        K.face([at(b - 0.05 / R, R - 0.1, 0.585), at(b + 0.05 / R, R - 0.1, 0.585), at(b + 0.05 / inn, inn, 0.585), at(b - 0.05 / inn, inn, 0.585)], UP, tone(T.brass, 0.74));
        K.face([at(b - 0.05 / R, R - 0.042, 0.1), at(b + 0.05 / R, R - 0.042, 0.1), at(b + 0.05 / R, R - 0.042, 0.5), at(b - 0.05 / R, R - 0.042, 0.5)], at(b, 1), tone(T.brass, 0.74));
        K.of();
      }
      if (k === 3) turned(K, o, T.brass, [[0.62, 0.58], [0.6, 0.68, 0.5], [0.44, 0.74, 0.7], [0.3, 0.9, 0.44], [0.36, 0.98, 0.66], [0.24, 1.14, 0.5], [0.1, 1.24, 0.6], [0, 1.3, 0.8]], 14);
      return [pieces(K, G), 0, 0, 0, (t) => beat((t * 0.5) / 10 ** k, k ? 0.96 : 0.6) * (TAU / 10)];
    }),
  }),
  // The last winding: a barrel with the lid off and its spring still blue, and the key left in it.
  () => {
    const [K, G] = bench(40);
    const o = [0, 0, 0];
    const at = round(o, 'y');
    turned(K, o, T.brass, [[3.3, 0], [3.3, 0.14, 0.4], [3.24, 0.28, 0.6], [3.16, 0.3, 0.44], [3.14, 0.4, 0.5]], 44);
    K.turn(o, 'y', [[3.12, 0.4], [3.12, 1.24, tone(T.brass, 0.4)]], { sides: 44, stuff: SKIN.BRASS });
    turned(K, o, T.brass, [[3.12, 1.24], [3.24, 1.28, 0.44], [3.28, 1.36, 0.6], [3.26, 1.46, 0.6], [3.18, 1.5, 0.76], [3.02, 1.5, 0.7], [2.98, 1.46, 0.5], [2.98, 0.7, 0.2]], 44);
    // Ribs round its wall, enamel between them, and bolts in the lip.
    for (let k = 0; k < 14; k++) {
      const [a, b] = [(k / 14) * TAU, ((k + 0.5) / 14) * TAU];
      K.in(o, -a, () => K.box(3.1, 0.38, -0.1, 3.23, 1.27, 0.1, tone(T.brass, 0.56), { stuff: SKIN.BRASS, skip: 'nfd' }));
      const w = 0.14;
      K.next().of(SKIN.BARE);
      K.face([at(b - w, 3.13, 0.54), at(b, 3.15, 0.54), at(b, 3.15, 1.1), at(b - w, 3.13, 1.1)], at(b, 1), T.night[2]);
      K.face([at(b, 3.15, 0.54), at(b + w, 3.13, 0.54), at(b + w, 3.13, 1.1), at(b, 3.15, 1.1)], at(b, 1), T.night[2]);
      K.of();
      rivets(K, [at(b, 3.1, 1.5)], UP, 0.06, tone(T.brass, 0.8));
    }
    K.turn(o, 'y', [[2.99, 0.7], [0, 0.7, T.ink[0], SKIN.DARK]], { sides: 24 });
    coil(K, o, (s) => 0.72 + s * 0.42, 5.25, 0.17, 0.72, 1.3, (s, a) => heat(s + 3, a + 0.5), { n: 24 });
    const [Q, J] = bench(41, true);
    turned(Q, o, T.steel, [[0.5, 0.7], [0.5, 1.3, 0.4], [0.44, 1.34, 0.7], [0.4, 1.5, 0.5]], 12);
    turned(Q, o, T.brass, [[0.44, 1.46], [0.52, 1.52, 0.44], [0.52, 1.66, 0.6], [0.4, 1.72, 0.74], [0.26, 1.78, 0.4], [0.22, 2.02, 0.5], [0.3, 2.08, 0.66], [0.3, 2.18, 0.5], [0.2, 2.24, 0.7]], 12);
    // The key's two loops, each with a ring let into it.
    Q.box(-0.17, 2.18, -0.16, 0.17, 3.1, 0.16, tone(T.brass, 0.54), { stuff: SKIN.BRASS });
    turned(Q, o, T.brass, [[0.22, 3.08], [0.24, 3.14, 0.6], [0.1, 3.24, 0.5], [0.13, 3.34, 0.7], [0, 3.46, 0.7]], 8);
    for (const s of [-1, 1]) {
      hoop(Q, [s * 0.9, 2.82, 0], 'z', 0.7, 0.36, 0.3, T.brass, { sides: 20, back: true, let: T.brass[1] });
      Q.turn([s * 0.9, 2.82, 0], 'z', [[0.4, -0.17], [0.44, 0, tone(T.gold, 0.7), SKIN.BRASS], [0.4, 0.17, tone(T.gold, 0.7), SKIN.BRASS]], { sides: 16, inside: true });
    }
    return { still: pieces(K, G), moving: [[pieces(Q, J), 0, 0, 0, (t) => -beat(t * 0.5, 0.4) * (TAU / 8)]] };
  },
];
/** Wheel `k` of the nine at rest, all its parts in their places. */
export const buildWheel = (k) => {
  const { still, moving } = WHEELS[k]();
  return [...still, ...moving.flatMap(([parts, x, y, z]) => parts.map(({ geo, kind }) => ({ geo: geo.translate(x, y, z), kind })))];
};

/* ------------------------------------------------------------ the water clock ------------------------------------------------------------ */

/**
 * The water clock in the Vestibule of Hours, 3 m from its middle to its edge: three basins, one over the other, and a glass
 * on top that the water rises in. `lips` are where it runs over: [angle, how far out, y it leaves, y it lands].
 */
export const WATER_CLOCK = {
  glass: [4.5, 6.3],
  lips: [...times(4, (k) => [k * (TAU / 4) + TAU / 8, 1.16, 4.12, 2.86]), ...times(6, (k) => [k * (TAU / 6) + 0.26, 2.06, 2.7, 0.7])],
};
/** Water in a basin at height y, from `r0` to `r1`: darker in the middle, `n` ripples running out over it. */
const pool = (G, y, r0, r1, n, sides) => {
  const step = (r1 - r0) / n;
  G.turn([0, 0, 0], 'y', [[r1, y], ...times(n, (k) => { const [r, l] = [r1 - (k + 1) * step, 0.3 - (k / n) * 0.2]; return [[r + step * 0.62, y, tone(L.tide, l)], [r + step * 0.54, y, tone(L.tide, l + 0.3)], [r, y, tone(L.tide, l - 0.03)]]; }).flat()], { sides });
};

export function buildWaterClock(P) {
  P = lookOf(P);
  const [K, G] = bench(50);
  const o = [0, 0, 0];
  const at = round(o, 'y');
  const B = builtOf(P.stone);
  // The foot: a stone basin with the hours cut round it, brass lips, water in it.
  hewn(K, o, P.stone, [[3, 0], [3, 0.17, 0.26], [2.94, 0.24, 0.4]], 48);
  K.turn(o, 'y', [[2.88, 0.24], [2.86, 0.34, tone(P.stone, 0.34)], [2.86, 0.8, tone(P.enamel, 0.4), SKIN.BARE]], { sides: 48, stuff: B });
  turned(K, o, P.trim, [[2.86, 0.76], [2.95, 0.79, 0.34], [2.97, 0.85, 0.56], [2.9, 0.92, 0.74], [2.56, 0.92, 0.6], [2.5, 0.86, 0.4], [2.5, 0.62, 0.2]], 48);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    K.in(o, -a, () => K.box(2.84, 0.24, -0.07, 2.95, 0.78, 0.07, tone(P.trim, 0.54), { stuff: madeOf(P.trim), skip: 'nfd' }));
    // The hours in light between the ribs, twice round; a star where it is not yet one.
    const b = a + TAU / 48;
    strokes(G, romanStrokes((k % 12) + 1), (x, y) => at(b - (x * 0.32) / 2.87, 2.872, 0.555 + y * 0.32), at(b, 1), 0.13, P.glow[2]);
  }
  pool(G, 0.64, 0.8, 2.52, 5, 40);
  // Four fish standing on their heads, tails crossed under the basin they hold up.
  hewn(K, o, P.stone, [[0.9, 0.6], [0.86, 0.72, 0.4], [0.5, 0.8, 0.5]], 16);
  turned(K, o, P.trim, [[0.4, 0.78], [0.3, 1.1, 0.4], [0.24, 1.6, 0.5], [0.34, 2.1, 0.5], [0.6, 2.26, 0.6]], 12);
  for (let q = 0; q < 4; q++) K.in(o, (q * TAU) / 4 + 0.3, () => {
    const line = [[0.98, 0.78], [0.84, 0.9], [0.66, 1.08], [0.56, 1.34], [0.52, 1.62], [0.6, 1.88], [0.74, 2.1]].map(([x, y]) => [x, y, 0]);
    const fat = [0.09, 0.2, 0.26, 0.24, 0.17, 0.1, 0.06];
    limb(K, line, (t, a) => { const k = Math.round(t * 6); return fat[k] * (Math.abs(Math.cos(a)) > 0.8 ? 1.12 : 0.86); }, null, { sides: 8, up: [1, 0, 0], stuff: SKIN.BRASS, capA: tone(T.green, 0.2), paint: (t, a, k) => tone(T.green, 0.4 + (Math.cos(a) > 0.3 ? 0.26 : 0) - (k % 2 ? 0.1 : 0) + t * 0.1) });
    K.of(SKIN.BRASS);
    // Its tail spread under the bowl, a fin on its back and one to each side, an eye.
    for (const s of [-1, 1]) {
      K.face([[0.7, 2.02, 0], [0.9, 2.2, s * 0.34], [0.78, 2.32, s * 0.2], [0.74, 2.24, 0]], [1, -0.4, 0], tone(T.green, 0.66));
      K.face([[0.8, 1.16, s * 0.2], [0.94, 1.5, s * 0.46], [0.7, 1.4, s * 0.22]], [0.4, 0, s], tone(T.green, 0.74));
      K.turn([0.9, 0.98, s * 0.13], 'z', s > 0 ? [[0.05, 0], [0.03, 0.05, T.gold[3]], [0, 0.06, T.ink[0]]] : [[0, -0.06], [0.03, -0.05, T.ink[0]], [0.05, 0, T.gold[3]]], { sides: 6 });
    }
    K.face([[0.92, 1.12, 0], [1.02, 1.3, 0], [0.98, 1.56, 0], [0.72, 1.6, 0], [0.8, 1.34, 0]], [0.1, 0, 1], tone(T.green, 0.7));
    K.face([[0.92, 1.12, 0], [1.02, 1.3, 0], [0.98, 1.56, 0], [0.72, 1.6, 0], [0.8, 1.34, 0]], [0.1, 0, -1], tone(T.green, 0.56));
    K.of();
  });
  // Two basins, gadrooned underneath, with their water.
  const bowl = (y0, y1, R, stem, n) => {
    const h = y1 - y0;
    turned(K, o, P.trim, [[stem, y0], [stem + 0.06, y0 + 0.05, 0.3], [stem + (R - stem) * 0.6, y0 + h * 0.3, 0.38], [R * 0.95, y0 + h * 0.66, 0.5], [R * 0.96, y0 + h * 0.74, 0.34], [R, y0 + h * 0.8, 0.56], [R, y1 - 0.03, 0.62], [R - 0.05, y1, 0.78], [R - 0.17, y1, 0.7], [R - 0.21, y1 - 0.05, 0.4], [R - 0.21, y1 - 0.14, 0.24]], n);
    pool(G, y1 - 0.13, stem * 0.5, R - 0.19, 3, n);
    for (let k = 0; k < n; k += 2) {
      const a = ((k + 0.5) / n) * TAU;
      K.next().of(madeOf(P.trim));
      const [w, r0, r1] = [0.3 / n, stem + (R - stem) * 0.62, R * 0.955];
      K.face([at(a - w * 3, r0 + 0.02, y0 + h * 0.3), at(a + w * 3, r0 + 0.02, y0 + h * 0.3), at(a + w * 4, r1 + 0.02, y0 + h * 0.65), at(a - w * 4, r1 + 0.02, y0 + h * 0.65)], go(at(a, 1), UP, -0.6), tone(P.trim, 0.68));
      K.of();
    }
  };
  bowl(2.2, 2.9, 2, 0.6, 32);
  turned(K, o, P.trim, [[0.6, 2.76], [0.42, 2.84, 0.4], [0.32, 3, 0.5], [0.26, 3.14, 0.5], [0.4, 3.2, 0.4], [0.4, 3.28, 0.66], [0.26, 3.34, 0.7], [0.3, 3.5, 0.44], [0.44, 3.64, 0.4]], 14);
  bowl(3.6, 4.3, 1.1, 0.4, 24);
  for (const [a, r, y] of WATER_CLOCK.lips) K.in(o, -a, () => {
    // A spout: a brass leaf rolled up at both sides.
    for (const s of [-1, 1]) {
      K.next().of(madeOf(P.trim));
      K.face([[r - 0.16, y + 0.13, 0], [r + 0.1, y - 0.02, 0], [r + 0.07, y + 0.1, s * 0.17], [r - 0.16, y + 0.2, s * 0.17]], [0.2, 1, -s * 0.6], tone(P.trim, 0.72));
      K.face([[r - 0.1, y - 0.08, 0], [r + 0.1, y - 0.02, 0], [r + 0.07, y + 0.1, s * 0.17], [r - 0.12, y + 0.14, s * 0.17]], [0.3, -0.6, s], tone(P.trim, 0.46));
      K.of();
    }
  });
  // The glass, in a cage of four bars, marked off in hours it is the only one to keep.
  const [g0, g1] = WATER_CLOCK.glass;
  turned(K, o, P.trim, [[0.36, 4.12], [0.44, 4.2, 0.4], [0.44, 4.28, 0.5], [0.62, 4.36, 0.44], [0.64, 4.46, 0.6], [0.6, g0, 0.76], [0.1, g0, 0.4]], 20);
  for (let k = 0; k < 4; k++) turned(K, at((k * TAU) / 4, 0.56), P.trim, [[0.09, g0], [0.09, g0 + 0.06, 0.6], [0.05, g0 + 0.12, 0.5], [0.05, (g0 + g1) / 2 - 0.05, 0.54], [0.09, (g0 + g1) / 2, 0.66], [0.05, (g0 + g1) / 2 + 0.05, 0.54], [0.05, g1 - 0.1, 0.54], [0.09, g1, 0.6]], 6);
  for (let k = 1; k < 9; k++) {
    const y = g0 + k * 0.2;
    const [r, h] = k % 3 ? [0.47, 0.022] : [0.42, 0.05];
    K.turn(o, 'y', [[0.52, y - h / 2], [0.53, y + h / 2, tone(P.trim, 0.6)], [r, y + h / 2, tone(P.trim, 0.76)]], { sides: 20, stuff: madeOf(P.trim) });
  }
  turned(K, o, P.trim, [[0.46, g1], [0.62, g1 + 0.01, 0.3], [0.67, g1 + 0.08, 0.5], [0.64, g1 + 0.18, 0.7], [0.5, g1 + 0.24, 0.6], [0.48, g1 + 0.4, 0.5], [0.36, g1 + 0.62, 0.6], [0.14, g1 + 0.74, 0.7], [0.1, g1 + 0.78, 0.4], [0.14, g1 + 0.84, 0.7], [0, g1 + 0.94, 0.7]], 20);
  return pieces(K, G);
}
/** What rises in the glass: water a metre high, a brass float on it at y 0, and the pointer that stands out over the marks. */
export function buildFloat() {
  const [K, G] = bench(51, true);
  shell(G, 14, 3, (i, j) => [Math.cos((i / 14) * TAU) * 0.38, [-1.8, -0.7, -0.08, 0][j], Math.sin((i / 14) * TAU) * 0.38], null, { stuff: SKIN.BARE, wrap: true, paint: (i, j) => tone(L.tide, [0.2, 0.42, 0.54, 0.74][j]) });
  G.turn([0, 0, 0], 'y', [[0.38, 0], [0.26, 0, L.tide[2]]], { sides: 14 });
  turned(K, [0, 0, 0], T.gold, [[0.3, 0], [0.36, 0.05, 0.4], [0.36, 0.12, 0.6], [0.2, 0.19, 0.74], [0.08, 0.22, 0.6], [0, 0.26, 0.8]], 12);
  K.bar([0.3, 0.1, 0], [0.98, 0.1, 0], 0.06, 0.05, T.gold[3], { stuff: SKIN.BRASS, skip: 'n' });
  sawn(K, [[0.92, 0.1], [1.36, -0.16], [1.28, 0.1], [1.36, 0.36]], (x, y, d) => [x, y, d], -0.05, 0.05, T.red[3], { stuff: SKIN.BARE });
  return pieces(K, G);
}
/** The wheel that the water turns on its way down, 0.85 m across its half, on an axle along z. */
export function buildBucketWheel() {
  const [K, G] = bench(52, true);
  const at = round([0, 0, 0], 'z');
  for (const s of [-1, 1]) {
    K.turn([0, 0, s * 0.25], 'z', [[0.8, -0.05], [0.8, 0.05, T.brass[2]], [0.62, 0.05, T.brass[3]], [0.62, -0.05, T.brass[1]], [0.8, -0.05, T.brass[2]]], { sides: 20, stuff: SKIN.BRASS });
    for (let k = 0; k < 6; k++) K.bar(at((k / 6) * TAU, 0.13, s * 0.25), at((k / 6) * TAU, 0.64, s * 0.25), 0.08, 0.07, T.brass[2], { up: Z, stuff: SKIN.BRASS, skip: 'nf' });
  }
  // Nine buckets of three boards: a foot, a back and a lip, an iron strap to each.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    const P = [at(a - 0.02, 0.6), at(a + 0.16, 0.62), at(a + 0.24, 0.92), at(a - 0.06, 0.8)];
    for (const [p, q] of [[0, 1], [1, 2], [0, 3]]) {
      const mid = lerp3(P[p], P[q], 0.5);
      K.bar(go(mid, Z, -0.21), go(mid, Z, 0.21), 0.045, len3(sub(P[p], P[q])) + 0.02, T.wood[2 + (q & 1)], { up: unit(sub(P[q], P[p])), stuff: SKIN.WOOD, skip: 'nf' });
    }
  }
  K.turn([0, 0, 0], 'z', [[0.09, -0.35], [0.09, -0.33, T.steel[2]], [0.09, 0.33, T.steel[3]], [0, 0.35, T.steel[4]]], { sides: 8, stuff: SKIN.BRASS });
  K.turn([0, 0, 0], 'z', [[0, -0.32], [0.17, -0.31, T.brass[1]], [0.19, 0, T.brass[2]], [0.17, 0.31, T.brass[3]], [0.09, 0.32, T.brass[3]]], { sides: 10, stuff: SKIN.BRASS });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Escapement ------------------------------------------------------------ */

/** Where the Escapement's parts hang, over the top of its plinth: the wheel's axle, and the pin of the anchor and pendulum. */
export const ESCAPE = { axle: 3.4, pin: 7.4, teeth: 15, R: 3.05 };
/** The wheel, standing on its edge: its axle runs along z, and its teeth all lean one way. */
export function buildEscapeWheel() {
  const { R, teeth: n } = ESCAPE;
  const [K, G] = bench(53, true);
  const o = [0, 0, 0];
  const at = round(o, 'z');
  gear(K, o, n, { axis: 'z', R: 2.42, t: 0.48, deep: 0, bare: true, rim: 0.215, spokes: 5, hub: 0.27, back: true, wide: 0.12, bore: 0.3, sides: 60 });
  // The teeth: upright in front, long and hollow behind.
  const w = TAU / n;
  for (let k = 0; k < n; k++) {
    const a = k * w;
    const curve = [[0, R], [0.03, R], [0.14, 2.86], [0.34, 2.64], [0.62, 2.48], [0.9, 2.41]].map(([t, r]) => [a + t * w, r]);
    const foot = [[a + 0.9 * w, 2.4], [a, 2.4]];
    K.next().of(SKIN.BRASS);
    const c = tone(T.brass, 0.62);
    for (const [h, s] of [[0.2, 1], [-0.2, -1]]) for (let i = 0; i < 5; i++) K.face([at(...foot[1], h), at(...curve[i], h), at(...curve[i + 1], h)], [0, 0, s], s > 0 ? c : shade(c, 0.6), { rims: [0, 1, 0] });
    K.face([at(a, 2.4, -0.2), at(a, R, -0.2), at(a, R, 0.2), at(a, 2.4, 0.2)], at(a - TAU / 4, 1), tone(T.steel, 0.66), { stuff: SKIN.BRASS, rims: [1, 1, 1, 0] });
    for (let i = 0; i < 5; i++) { const [p, q] = [curve[i], curve[i + 1]]; K.face([at(...p, -0.2), at(...q, -0.2), at(...q, 0.2), at(...p, 0.2)], at((p[0] + q[0]) / 2 + (i ? 0.4 : 0), 1), tone(T.brass, 0.42), { rims: [0, 1, 0, 1] }); }
    K.of();
  }
  ticks(K, o, 'z', 0.232, 2.05, 2.2, 60, T.brass[0], { w: 0.05, every: 4, more: 0.06 });
  // Signs of all nine Houses on the hub, and the axle.
  K.turn(o, 'z', [[0.32, 0.2], [0.32, 0.46, T.steel[2]], [0.24, 0.5, T.steel[4]], [0, 0.5, T.steel[3]]], { sides: 16, stuff: SKIN.BRASS });
  K.turn(o, 'z', [[0, -0.5], [0.24, -0.5, T.steel[2]], [0.32, -0.46, T.steel[2]], [0.32, -0.2, T.steel[1]]], { sides: 16, stuff: SKIN.BRASS });
  rivets(K, times(5, (k) => at(((k + 0.5) / 5) * TAU, 0.5, 0.27)), Z, 0.07, T.steel[4], { stuff: SKIN.BRASS });
  return pieces(K, G);
}
/** The anchor that lets it go a tooth at a time, hung from its pin: rubies in its two pallets. */
export function buildAnchor() {
  const [K, G] = bench(54, true);
  for (const s of [-1, 1]) {
    // Two arms bowed like a ship's anchor, a ridge down the face of each.
    const ring = (t) => {
      const a = Math.PI / 2 - t * (Math.PI / 2 - 0.17);
      const h = 0.36 - t * 0.17;
      const [dx, dy] = [Math.cos(a) * s, Math.sin(a)];
      const p = (r, z) => [dx * r, -2.5 + dy * r, z];
      return [p(2.62 + h, 0.12), p(2.62 + h * 0.5, 0.24), p(2.62 - h * 0.5, 0.24), p(2.62 - h, 0.12), p(2.62 - h, -0.2), p(2.62 + h, -0.2)];
    };
    loft(K, times(10, (k) => ring(k / 9)), (r, j) => tone(T.steel, [0.6, 0.76, 0.5, 0.28, 0.3, 0.66][j]), { stuff: SKIN.BRASS, ends: 'b' });
    // A ruby in a claw of brass at the end of it.
    const x = s * 2.45;
    G.turn([x, -2.13, 0], 'y', [[0, -0.32], [0.24, -0.16, L.ember[0]], [0.31, 0.04, L.ember[1]], [0.24, 0.16, L.ember[2]]], { sides: 8, smooth: false });
    K.turn([x, -2.13, 0], 'y', [[0.31, 0.06], [0.34, 0.12, T.brass[2]], [0.3, 0.26, T.brass[3]], [0.14, 0.34, T.brass[3]]], { sides: 10, stuff: SKIN.BRASS });
    for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4 + TAU / 8; K.bar([x + Math.cos(a) * 0.31, -2.02, Math.sin(a) * 0.31], [x + Math.cos(a) * 0.25, -2.32, Math.sin(a) * 0.25], 0.07, 0.05, T.brass[3], { stuff: SKIN.BRASS, up: [Math.cos(a), 0, Math.sin(a)] }); }
  }
  const o = [0, 0.1, 0];
  K.turn(o, 'z', [[0.6, -0.3], [0.62, 0, T.brass[2]], [0.6, 0.28, T.brass[2]], [0.54, 0.34, T.brass[4]], [0.42, 0.34, T.brass[3]], [0.38, 0.3, T.brass[1]], [0.27, 0.3, T.brass[2]], [0.27, 0.38, T.steel[2], SKIN.BRASS], [0.2, 0.42, T.steel[4], SKIN.BRASS], [0, 0.42, T.steel[3], SKIN.BRASS]], { sides: 20, stuff: SKIN.BRASS });
  K.turn(o, 'z', [[0, -0.4], [0.26, -0.4, T.steel[1], SKIN.BRASS], [0.27, -0.3, T.steel[1], SKIN.BRASS], [0.6, -0.3, T.brass[1]]], { sides: 16, stuff: SKIN.BRASS });
  rivets(K, times(8, (k) => round(o, 'z')((k / 8) * TAU, 0.48, 0.34)), Z, 0.045, T.steel[4], { stuff: SKIN.BRASS, sides: 4 });
  return pieces(K, G);
}
/** The pendulum, hung from the same pin: its bob has the moon on it, asleep. */
export function buildPendulum() {
  const [K, G] = bench(55, true);
  // Its rod: three wires of steel and brass that keep it one length, and two bridges to hold them together.
  for (const [x, r, c, s] of [[-0.14, 0.045, T.steel[3], SKIN.BRASS], [0.14, 0.045, T.steel[3], SKIN.BRASS], [0, 0.06, T.brass[3], SKIN.BRASS]]) K.rod([x, -4, 0], [x, -0.2, 0], r, c, { sides: 6, stuff: s, ends: '' });
  K.box(-0.12, -0.3, -0.09, 0.12, 0.26, 0.09, T.steel[3], { stuff: SKIN.BRASS });
  for (const y of [-0.34, -1.45, -3.15, -3.96]) { loft(K, [ngon(8, 0.3, y - 0.12, { rz: 0.14, spin: 0.5 }), ngon(8, 0.34, y, { rz: 0.17, spin: 0.5 }), ngon(8, 0.3, y + 0.12, { rz: 0.14, spin: 0.5 })], T.brass[2], { stuff: SKIN.BRASS, ends: 'ab' }); rivets(K, [[0, y, 0.16]], Z, 0.05, T.brass[4], { sides: 4 }); }
  const o = [0, -5.1, 0];
  K.turn(o, 'z', [[0, -0.24], [0.8, -0.2, T.brass[1]], [1.14, -0.06, T.brass[1]], [1.2, 0.04, T.brass[2]], [1.14, 0.2, T.brass[3]], [1.06, 0.26, T.brass[4]], [1, 0.26, T.brass[3]], [0.97, 0.2, T.brass[0]], [0, 0.2, T.night[2], SKIN.BARE]], { sides: 40, stuff: SKIN.BRASS });
  // The face looks out of the left of a full disc; the dark of the moon is enamel.
  const rim = times(17, (k) => { const a = 0.95 + (k / 16) * (TAU - 1.9); return [Math.cos(a) * 0.93, Math.sin(a) * 0.93]; });
  const face = [[0.36, -0.62], [0.16, -0.56], [0.02, -0.5], [-0.02, -0.42], [0.06, -0.36], [0.08, -0.31], [0.02, -0.27], [0.1, -0.21], [0.09, -0.15], [0.02, -0.11], [0.18, -0.02], [0.17, 0.06], [0.04, 0.12], [-0.03, 0.22], [-0.02, 0.36], [0.06, 0.5], [0.24, 0.62]];
  const put = (x, y, d) => [x, -5.1 + y, 0.2 + d];
  sawn(K, [...rim, ...face], put, 0, 0.12, tone(T.ivory, 0.72), { stuff: SKIN.MARBLE, back: false, edge: tone(T.ivory, 0.4) });
  const on = (d) => (x, y) => put(x, y, 0.12 + d);
  const ink = { stuff: SKIN.BARE };
  stroke(K, [[-0.36, 0.13], [-0.27, 0.07], [-0.17, 0.06], [-0.08, 0.1]], (t) => 0.02 + 0.03 * Math.sin(t * 3.14), on(0.01), Z, T.ink[1], ink);
  for (const [x, y] of [[-0.33, 0.02], [-0.24, -0.02], [-0.14, -0.02]]) stroke(K, [[x + 0.02, y + 0.06], [x, y]], 0.018, on(0.01), Z, T.ink[1], ink);
  stroke(K, [[-0.4, 0.3], [-0.24, 0.35], [-0.08, 0.3]], (t) => 0.02 + 0.03 * Math.sin(t * 3.14), on(0.01), Z, tone(T.ivory, 0.2), ink);
  stroke(K, [[0.04, -0.29], [-0.08, -0.27], [-0.2, -0.3]], (t) => 0.05 * (1 - t) + 0.015, on(0.01), Z, T.red[2], ink);
  stroke(K, times(7, (k) => { const a = 1.9 + k * 0.42; return [Math.cos(a) * 0.8, Math.sin(a) * 0.8]; }), 0.018, on(0.008), Z, tone(T.ivory, 0.4), ink);
  for (const [x, y, s] of [[0.52, 0.2, 0.17], [0.66, -0.24, 0.1], [0.36, -0.06, 0.07], [0.44, -0.42, 0.12], [0.3, 0.36, 0.09], [0.74, 0.04, 0.06]]) spark(G, (p, q) => put(p, q, 0.012), Z, x, y, s, L.star[s > 0.11 ? 3 : 2], { short: s > 0.15 ? 0.36 : 0 });
  turned(K, [0, -6.4, 0], T.gold, [[0, 0], [0.1, 0.06, 0.4], [0.16, 0.12, 0.5], [0.26, 0.18, 0.5], [0.16, 0.26, 0.7]], 10);
  return pieces(K, G);
}
/** What it all hangs in: two columns behind the wheel, a beam across them, and the bearing in front. */
export function buildEscapeFrame(P) {
  P = lookOf(P);
  const [K, G] = bench(56);
  const S = madeOf(P.trim);
  const sq = (r, y) => ngon(4, r * Math.SQRT2, y, { spin: 0.5 });
  const c = (l) => tone(P.trim, l);
  for (const s of [-1, 1]) {
    K.in([s * 2.4, 0, -1.25], 0, () => {
      loft(K, [sq(0.42, 0), sq(0.42, 0.34), sq(0.32, 0.5)], (r) => c([0.3, 0.6][r]), { stuff: S, ends: '' });
      for (let k = 0; k < 5; k++) {
        const [a, b] = [k ? k * 1.5 + 0.16 : 0.5, Math.min(7.5, (k + 1) * 1.5)];
        loft(K, [rect(0.54, 0.54, a, 0.07), rect(0.54, 0.54, b, 0.07)], (r, j) => tone(P.stone, j % 2 ? 0.7 : 0.5), { stuff: builtOf(P.stone), ends: '' });
        if (k) { loft(K, [sq(0.27, a - 0.18), sq(0.32, a - 0.14), sq(0.32, a - 0.02), sq(0.27, a + 0.02)], (r) => c([0.4, 0.56, 0.7][r]), { stuff: S, ends: '' }); rivets(K, [[-0.18, a - 0.08, 0.32], [0.18, a - 0.08, 0.32]], Z, 0.045, c(0.8), { stuff: S, sides: 4 }); }
      }
      turned(K, [0, 8.2, 0], P.trim, [[0.4, 0], [0.42, 0.08, 0.6], [0.3, 0.14, 0.7], [0.16, 0.2, 0.4], [0.3, 0.34, 0.5], [0.32, 0.46, 0.6], [0.2, 0.6, 0.72], [0.06, 0.66, 0.6], [0, 0.78, 0.8]], 12);
    });
    // Struts, crossed, and a boss where they cross.
    K.bar([s * 2.2, 1, -1.3 + s * 0.03], [-s * 2.2, 6.6, -1.3 + s * 0.03], 0.2, 0.14, c(0.46), { up: Z, stuff: S, skip: 'nf' });
  }
  K.turn([0, 3.8, -1.3], 'z', [[0.42, 0], [0.42, 0.12, c(0.5)], [0.34, 0.18, c(0.74)], [0, 0.18, c(0.5)]], { sides: 14, stuff: S });
  // The beam: a cast girder with round holes let through it, a moulding over and under.
  for (const [y0, y1, d, l] of [[7.5, 7.62, 0.5, 0.6], [8.08, 8.2, 0.5, 0.7]]) K.box(-3, y0, -1.25 - d, 3, y1, -1.25 + d, c(l), { stuff: S });
  K.box(-2.92, 7.62, -1.62, 2.92, 8.08, -0.88, c(0.4), { stuff: S, skip: 'nf' });
  for (let k = 0; k < 9; k++) { const x = -2.4 + k * 0.6; if (Math.abs(x) > 0.4) K.turn([x, 7.85, -0.88], 'z', [[0.17, 0], [0.17, 0.05, c(0.6)], [0.12, 0.05, c(0.76)], [0.12, 0.006, c(0.2)], [0, 0.006, T.ink[0], SKIN.DARK]], { sides: 12, stuff: S }); }
  // Bearings: one on an arm out of the beam for the pin, one behind the wheel for its axle.
  K.box(-0.24, 7.5, -0.88, 0.24, 7.8, 0.66, c(0.5), { stuff: S, skip: 'a' });
  loft(K, [[[-0.3, 6.95, -1.1], [0.3, 6.95, -1.1], [0.3, 6.95, -0.5], [-0.3, 6.95, -0.5]], [[-0.34, 7.5, -1.2], [0.34, 7.5, -1.2], [0.34, 7.5, -0.42], [-0.34, 7.5, -0.42]]], c(0.44), { stuff: S, ends: 'a' });
  K.turn([0, 7.4, 0.62], 'z', [[0, 0], [0.34, 0, c(0.3)], [0.34, 0.12, c(0.5)], [0.28, 0.17, c(0.74)], [0.14, 0.17, c(0.6)], [0.1, 0.24, T.steel[4], SKIN.BRASS], [0, 0.26, T.steel[3], SKIN.BRASS]], { sides: 14, stuff: S });
  K.turn([0, 3.4, -1.3], 'z', [[0.5, 0.05], [0.5, 0.34, c(0.4)], [0.42, 0.42, c(0.7)], [0.32, 0.42, c(0.6)], [0.3, 0.8, T.steel[2], SKIN.BRASS]], { sides: 16, stuff: S });
  K.bar([-2.2, 3.4, -1.25], [2.2, 3.4, -1.25], 0.26, 0.2, c(0.42), { up: UP, stuff: S, skip: 'nf' });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Mainspring ------------------------------------------------------------ */

/** How the great spring lies: its coils `R` out from the arbor, `up` high, `gap` from one to the next. */
export const SPRING = { R: 5.2, up: 3, gap: 0.62, r0: 1.1 };
/** How far out its ribbon's outer face is after `s` turns; where the crack is, a quarter past the fifth, it is at R - 0.1. */
const wound = (s) => { const { R, gap, r0 } = SPRING; return s > 5.25 ? R - 0.1 + (s - 5.25) * 0.56 : r0 + 0.3 + gap * s + (R - 0.4 - r0 - gap * 5.25) * (Math.max(0, s - 3) / 2.25) ** 1.5; };
/**
 * The mainspring of the heavens, standing on its edge in the hub: a ribbon of blue steel as wide as a road is, wound
 * until one loses count, gone straw and violet where it has been worked hardest. Its outer end runs off to +x.
 */
export function buildMainspring() {
  const { R, up, r0 } = SPRING;
  const [K, G] = bench(57);
  const o = [0, 0, 0];
  const at = round(o, 'y');
  turned(K, o, T.iron, [[R + 0.16, 0], [R + 0.16, 0.1, 0.4], [R + 0.08, 0.16, 0.6], [r0 - 0.2, 0.16, 0.1]], 56);
  coil(K, o, wound, 6, 0.24, 1.3, up, heat, { n: 56, out: 0.14 });
  // Two lines ruled down its outer face, a stamp of the maker's, and where it has been hottest a bloom of colour.
  for (const y of [0.42, up - 0.26]) for (let k = 0; k < 56; k++) {
    const [s, e] = [5 + k / 56, 5 + (k + 1) / 56];
    K.of(SKIN.BRASS).face([at(s * TAU, wound(s) + 0.006, y), at(e * TAU, wound(e) + 0.006, y), at(e * TAU, wound(e) + 0.006, y + 0.05), at(s * TAU, wound(s) + 0.006, y + 0.05)], at(((s + e) / 2) * TAU, 1), T.gold[2]);
  }
  K.of();
  // The arbor it was wound on, and the hook that holds its inner end.
  turned(K, o, T.brass, [[r0 - 0.08, 0.16], [r0 - 0.08, 2.5, 0.3], [r0, 2.54, 0.5], [r0, 2.7, 0.6], [r0 - 0.1, 2.74, 0.7], [r0 - 0.1, up + 0.4, 0.5], [r0, up + 0.46, 0.6]], 24);
  K.box(r0 - 0.16, 1.4, -0.16, r0 + 0.28, up - 0.4, 0.2, T.steel[2], { stuff: SKIN.BRASS });
  gear(K, [0, up + 0.62, 0], 14, { R: 1.32, t: 0.32, deep: 0.24, spokes: 0, rim: 0.4, hub: 0.6, bore: 0.36, ramp: T.brass, l: 0.56 });
  rivets(K, times(7, (k) => at((k / 7) * TAU, 0.56, up + 0.8)), UP, 0.07, T.steel[4], { stuff: SKIN.BRASS });
  K.turn(o, 'y', [[0.46, up + 0.7], [0.46, up + 0.92, T.steel[2]], [0.38, up + 1, T.steel[4]], [0, up + 1, T.steel[3]]], { sides: 4, smooth: false, stuff: SKIN.BRASS });
  return pieces(K, G);
}
/**
 * The crack in it, as long as a hand, and the piece of string that somebody tied round it. Stands against the outermost
 * coil, whose face is at z 0 and whose top edge is at y SPRING.up: the string goes over the edge and down the back.
 */
export function buildCrack() {
  const { up, R } = SPRING;
  const [K, G] = bench(58, true);
  // It lies along the bow of the coil.
  const bow = (x) => Math.sqrt((R - 0.1) ** 2 - (x + 0.4) ** 2) - (R - 0.1) + 0.02;
  const on = (d) => (x, y) => [x, y, bow(x) + d];
  const jag = (y) => 0.05 * Math.sin(y * 17) + 0.05 * Math.sin(y * 41);
  const ys = times(10, (k) => up - k * 0.075);
  const lane = (w, tail, d, tones, S, stuff) => { S.next().of(stuff); ys.slice(1).forEach((y, k) => { const [a, b] = [w * (1 - (k / 9) ** tail), w * (1 - ((k + 1) / 9) ** tail)]; const j = [jag(ys[k]), jag(y)]; S.face([on(d)(j[0] - a, ys[k]), on(d)(j[0] + a, ys[k]), on(d)(j[1] + b, y), on(d)(j[1] - b, y)], Z, tones(k / 9)); }); S.of(); };
  // The steel round the break, violet and then straw, and the light that comes through it.
  lane(0.4, 2, 0.004, () => mix(T.blued[2], T.violet[3], 0.5), K, SKIN.BRASS);
  lane(0.29, 2, 0.01, () => T.violet[3], K, SKIN.BRASS);
  lane(0.17, 2.4, 0.016, () => T.gold[3], K, SKIN.BRASS);
  lane(0.05, 1.4, 0.022, (t) => (t > 0.6 ? L.sun[1] : t > 0.25 ? L.sun[2] : L.sun[3]), G, null);
  // Twice round, over the edge and down the back, and a bow.
  const c = (t, j) => (j % 3 ? 0xead9b4 : 0xc4a67c);
  const tie = (pts, r = 0.045) => K.line(pts, r, c, { sides: 6 });
  for (const [y, tilt] of [[up - 0.3, 0.07], [up - 0.43, -0.06]]) tie(times(7, (k) => { const x = -0.62 + (k / 6) * 1.24; return [x, y + tilt * (x / 0.62), bow(x) + 0.05]; }));
  tie([[0.1, up - 0.4, bow(0.1) + 0.09], [0.11, up - 0.08, bow(0.1) + 0.07], [0.1, up + 0.05, bow(0.1) + 0.01], [0.1, up + 0.06, -0.2], [0.1, up + 0.02, -0.33], [0.11, up - 0.4, -0.34], [0.08, up - 1, -0.33]]);
  const k0 = [0.1, up - 0.35, bow(0.1) + 0.12];
  for (const s of [-1, 1]) {
    tie([k0, [0.1 + s * 0.14, up - 0.24, 0.13], [0.1 + s * 0.34, up - 0.16, 0.12], [0.1 + s * 0.44, up - 0.24, 0.11], [0.1 + s * 0.36, up - 0.36, 0.11], [0.1 + s * 0.16, up - 0.38, 0.12], k0], 0.036);
    tie([k0, [0.1 + s * 0.08, up - 0.56, 0.1], [0.1 + s * 0.2, up - 0.74, 0.07], [0.1 + s * 0.16, up - 0.9 - s * 0.05, 0.05]], (t) => 0.036 + (t > 0.9 ? 0.02 : 0));
  }
  K.of(SKIN.ROPE).orb(k0, [0.085, 0.075, 0.06], 0xead9b4, { rows: 4, sides: 7 });
  return pieces(K, G);
}
/** The outer end of the spring where it runs off round the hall: 2 m of the ribbon on its edge, bowed, an eye in it for a hook that broke. */
export function buildRibbon() {
  const { up } = SPRING;
  const [K, G] = bench(59);
  const z = (x) => -(x * x) * 0.09;
  const n = 4;
  K.of(SKIN.BRASS, 'y');
  for (let k = 0; k < n; k++) {
    const [a, b] = [-1.05 + (2.1 * k) / n, -1.05 + (2.1 * (k + 1)) / n];
    const c = tone(T.blued, 0.4 + (k % 2) * 0.05);
    K.face([[a, 0, z(a) + 0.12], [b, 0, z(b) + 0.12], [b, up, z(b) + 0.12], [a, up, z(a) + 0.12]], Z, k === 1 ? mix(c, T.violet[3], 0.5) : k === 2 ? mix(c, T.gold[2], 0.5) : c, { rims: [0, 0, 1, 0], tones: [0.7, 0.7, 1, 1] });
    K.face([[a, 0, z(a) - 0.12], [b, 0, z(b) - 0.12], [b, up, z(b) - 0.12], [a, up, z(a) - 0.12]], [0, 0, -1], shade(c, 0.8), { rims: [0, 0, 1, 0] });
    K.face([[a, up, z(a) + 0.12], [b, up, z(b) + 0.12], [b, up, z(b) - 0.12], [a, up, z(a) - 0.12]], UP, T.blued[4], { rims: [1, 0, 1, 0] });
  }
  for (const s of [-1, 1]) K.face([[s * 1.05, 0, z(1.05) - 0.12], [s * 1.05, 0, z(1.05) + 0.12], [s * 1.05, up, z(1.05) + 0.12], [s * 1.05, up, z(1.05) - 0.12]], [s, 0, 0], T.blued[3], { rims: [0, 1, 1, 1] });
  // The eye at the end of it.
  K.disc([-0.7, up * 0.6, z(0.7) + 0.128], 'z', 0.17, T.ink[0], { sides: 10, stuff: SKIN.DARK });
  K.of();
  return pieces(K, G);
}

/* ------------------------------------------------------------ lamps, rails and bridges ------------------------------------------------------------ */

/** A lamp on a post, 3.4 m: six panes of glass under a brass hat. */
export function buildLamp(P, glow = lookOf(P).glow) {
  P = lookOf(P);
  const [K, G] = bench(60);
  turned(K, [0, 0, 0], P.trim, [[0.5, 0], [0.5, 0.08, 0.3], [0.44, 0.15, 0.5], [0.3, 0.18, 0.6], [0.22, 0.3, 0.44], [0.24, 0.38, 0.6], [0.14, 0.52, 0.5], [0.095, 0.62, 0.44], [0.08, 1.2, 0.5], [0.16, 1.26, 0.4], [0.18, 1.32, 0.66], [0.1, 1.4, 0.6], [0.07, 2.1, 0.5], [0.13, 2.16, 0.6], [0.13, 2.22, 0.7]], 10);
  // Three brackets curled out from the post to carry the head.
  for (let k = 0; k < 3; k++) K.in([0, 0, 0], (k * TAU) / 3, () => K.line([[0.08, 1.96, 0], [0.24, 1.98, 0], [0.31, 2.1, 0], [0.24, 2.27, 0]], 0.026, tone(P.trim, 0.62), { sides: 4, stuff: madeOf(P.trim), ends: false }));
  lampHead(K, G, [0, 2.4, 0], 0.3, 0.64, P, { glow, hat: 0.95 });
  return pieces(K, G);
}
/** The same lamp's head on a bracket: its back is against a wall at z 0, y 0 is the glass's middle. */
export function buildSconce(P, glow = lookOf(P).glow) {
  P = lookOf(P);
  const [K, G] = bench(61, true);
  const S = madeOf(P.trim);
  const c = (l) => tone(P.trim, l);
  sawn(K, [[0, -0.8], [0.2, -0.64], [0.2, -0.32], [0.26, -0.2], [0.26, 0.2], [0.14, 0.32], [0, 0.44], [-0.14, 0.32], [-0.26, 0.2], [-0.26, -0.2], [-0.2, -0.32], [-0.2, -0.64]], (x, y, d) => [x, y, d], 0, 0.08, c(0.5), { stuff: S, back: false, edge: c(0.7) });
  rivets(K, [[0, 0.3, 0.08], [0, -0.66, 0.08]], Z, 0.045, c(0.8), { stuff: S });
  // The bracket: a scroll under the lamp.
  K.line([[0, -0.1, 0.06], [0, -0.22, 0.26], [0, -0.46, 0.3], [0, -0.6, 0.42], [0, -0.58, 0.58], [0, -0.42, 0.62]], (t) => 0.055 - t * 0.012, c(0.6), { sides: 5, stuff: S, ends: false });
  K.line([[0, -0.58, 0.06], [0, -0.6, 0.24], [0, -0.7, 0.32], [0, -0.68, 0.42]], 0.035, c(0.56), { sides: 4, stuff: S, ends: false });
  lampHead(K, G, [0, -0.28, 0.62], 0.28, 0.58, P, { glow, hat: 0.82 });
  return pieces(K, G);
}

/** How far apart the posts of a chain stand. */
export const SPAN = 1.9;
/** A post beside a drop, with an eye for the chain at each side. */
export function buildBollard(P) {
  P = lookOf(P);
  const [K, G] = bench(62);
  turned(K, [0, 0, 0], P.trim, [[0.25, 0], [0.25, 0.09, 0.3], [0.19, 0.16, 0.56], [0.12, 0.24, 0.5], [0.12, 0.8, 0.5], [0.17, 0.85, 0.4], [0.18, 0.95, 0.66], [0.1, 1.02, 0.5], [0.17, 1.12, 0.5], [0.17, 1.22, 0.64], [0, 1.36, 0.8]], 9);
  for (const s of [-1, 1]) K.turn([s * 0.21, 0.93, 0], 'z', [[0.07, -0.02], [0.07, 0.02, tone(P.trim, 0.6)], [0.035, 0.02, tone(P.trim, 0.8)], [0.035, -0.02, tone(P.trim, 0.3)], [0.07, -0.02, tone(P.trim, 0.5)]], { sides: 6, stuff: madeOf(P.trim) });
  return pieces(K, G);
}
/** The chain between two of them, along x. */
export function buildChain(ramp = T.brass) {
  const [K, G] = bench(63, true);
  const w = SPAN / 2;
  const n = 11;
  const y = (x) => 0.96 - Math.cos((x / w) * (Math.PI / 2)) * 0.4;
  const S = madeOf(ramp);
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => { const x = -w + (k * SPAN) / n; return [x, y(x), 0]; });
    const f = unit(sub(b, a));
    const [p, u] = [lerp3(a, b, 0.5), i % 2 ? [0, 0, 1] : unit(cross(f, Z))];
    const v = cross(f, u);
    // A link: four sides of a flat ring, faces and edge.
    const at = (q, e, d) => go(go(go(p, f, q), u, e), v, d);
    const out = [[-0.14, 0], [-0.07, 0.08], [0.07, 0.08], [0.14, 0], [0.07, -0.08], [-0.07, -0.08]];
    K.next().of(S);
    for (let k = 0; k < 6; k++) {
      const [A, B] = [out[k], out[(k + 1) % 6]];
      const side = (d) => K.face([at(...A, d), at(...B, d), at(B[0] * 0.5, B[1] * 0.46, d), at(A[0] * 0.5, A[1] * 0.46, d)], go([0, 0, 0], v, d), tone(ramp, d > 0 ? 0.62 : 0.42));
      side(0.024);
      side(-0.024);
      if (k % 3 !== 2) K.face([at(...A, -0.024), at(...B, -0.024), at(...B, 0.024), at(...A, 0.024)], sub(at((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0), p), tone(ramp, 0.74));
    }
    K.of();
  }
  return pieces(K, G);
}

/**
 * What a floor is laid on, where it has broken off: 1 m of it, seen from the drop (+z). Flags hang over, a lath of brass is
 * torn out, and under them are the joists. y 0 is the floor.
 */
export function buildBrink(seed, P) {
  P = lookOf(P);
  const [K, G] = bench(64 + seed, true);
  const r = (i, k) => hash3(i, seed, k, 12);
  const [B, S] = [builtOf(P.stone), madeOf(P.trim)];
  // Three flags, each broken off where it would.
  const cut = [-0.56, -0.2 + (r(1, 1) - 0.5) * 0.2, 0.2 + (r(2, 1) - 0.5) * 0.2, 0.56];
  for (let i = 0; i < 3; i++) {
    const [a, b] = [cut[i] + 0.008, cut[i + 1] - 0.008];
    const z = times(4, (k) => 0.14 + r(i, 2) * 0.3 + (r(i * 4 + k, 3) - 0.5) * 0.16);
    const lip = times(4, (k) => [b + ((a - b) * k) / 3, z[k]]);
    sawn(K, [[a, -0.4], [b, -0.4], ...lip], (x, q, d) => [x, d, q], -0.22, 0.045, tone(P.stone, 0.56 + r(i, 4) * 0.12), { stuff: B, back: false, edge: tone(P.stone, 0.36), skip: (k) => k === 0 });
  }
  // The lath that ran along the edge, bent up at the end where it tore.
  K.line([[-0.56, 0.06, 0.12], [-0.1, 0.06, 0.1], [0.24, 0.075, 0.13], [0.5, 0.15 + (seed % 2) * 0.06, 0.24]], 0.032, tone(P.trim, 0.64), { sides: 4, stuff: S, ends: false });
  // Bed stones underneath, fewer the lower down.
  for (let i = 0; i < 4; i++) {
    const [x, h] = [-0.42 + i * 0.28, 0.5 + r(i, 5) * 0.96];
    const j = (k) => (r(i * 5 + k, 6) - 0.5) * 0.12;
    K.hexa([[x - 0.12, -0.22 - h, -0.4], [x + 0.12, -0.22 - h, -0.4], [x + 0.11 + j(0), -0.3 - h + j(1), -0.1], [x - 0.11 + j(2), -0.22 - h, -0.06], [x - 0.135, -0.2, -0.4], [x + 0.135, -0.2, -0.4], [x + 0.135, -0.2, 0.08 + j(3)], [x - 0.135, -0.2, 0.08 + j(4)]], tone(P.stone, 0.26 + r(i, 7) * 0.14), { stuff: B, skip: 'fa' });
  }
  K.bar([-0.56, -0.27, 0.1], [0.56, -0.27, 0.1], 0.1, 0.1, tone(P.trim, 0.46), { up: UP, stuff: S, skip: 'nf' });
  // A joist's end sticks out, and now and then a pipe that led somewhere.
  const x = -0.28 + (seed % 3) * 0.3;
  K.bar([x, -0.5, -0.2], [x, -0.48, 0.34 + (seed % 2) * 0.2], 0.22, 0.24, tone(P.trim, 0.5), { up: UP, stuff: S, skip: 'n' });
  if (seed % 2) K.turn([0.3, -0.92, 0], 'z', [[0.12, -0.1], [0.12, 0.34, T.copper[2]], [0.15, 0.36, T.copper[3]], [0.15, 0.42, T.copper[2]], [0.09, 0.42, T.copper[3]], [0.09, 0.1, T.copper[0]]], { sides: 7, stuff: SKIN.BRASS });
  return pieces(K, G);
}

/** Two metres of the bridge into a House, its way along z, 2.6 m of floor to either side and a railing past that. */
export function buildBridge(P) {
  P = lookOf(P);
  const [K, G] = bench(70, true);
  const [S, B] = [madeOf(P.trim), builtOf(P.stone)];
  const c = (l) => tone(P.trim, l);
  const w = 3.1;
  K.of(S);
  const flat = (x0, z0, x1, z1, y, col, stuff = S, rims = [1, 1, 1, 1]) => K.next().face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], UP, col, { stuff, rims });
  // An enamel way down the middle with a star to every metre, brass to both sides of it.
  flat(-0.38, -1, 0.38, 1, 0.034, tone(P.enamel, 0.4), SKIN.BARE, [0, 0, 0, 0]);
  for (const z of [-0.5, 0.5]) spark(G, (x, q) => [x, 0.042, z + q], UP, 0, 0, 0.3, P.glow[2], { short: 0.42 });
  for (const s of [-1, 1]) {
    K.bar([s * 0.44, 0.03, -1], [s * 0.44, 0.03, 1], 0.12, 0.06, c(0.68), { up: UP, stuff: S, skip: 'nfa' });
    // Plates of cast brass, a lozenge raised in each, a lath over the joint.
    for (const z of [-0.5, 0.5]) for (const x of [0.9, 1.7]) {
      flat(s > 0 ? x - 0.4 : -x - 0.4, z - 0.5, s > 0 ? x + 0.4 : -x + 0.4, z + 0.5, 0.03, c(0.4 + (hash3(x * 10, z * 2 + s, 1, 70) - 0.5) * 0.08));
      const at = (a, b, h) => [s * x + a, h, z + b];
      const q = [[0.3, 0], [0, 0.38], [-0.3, 0], [0, -0.38]];
      q.forEach((p, k) => { const n = q[(k + 1) % 4]; K.face([at(...p, 0.03), at(...n, 0.03), at(n[0] * 0.8, n[1] * 0.8, 0.055), at(p[0] * 0.8, p[1] * 0.8, 0.055)], [p[0] + n[0], 0.3, p[1] + n[1]], c(0.62)); });
      K.face(q.map(([a, b]) => at(a * 0.8, b * 0.8, 0.055)), UP, c(0.5));
    }
    K.bar([s * 0.5, 0.045, 0], [s * 2.1, 0.045, 0], 0.03, 0.12, c(0.66), { up: Z, stuff: S, skip: 'nf' });
    // A rack of teeth down the side.
    flat(Math.min(s * 2.1, s * 2.5), -1, Math.max(s * 2.1, s * 2.5), 1, 0.01, T.ink[1], S, [0, 0, 0, 0]);
    K.bar([s * 2.16, 0.045, -1], [s * 2.16, 0.045, 1], 0.1, 0.05, c(0.7), { up: UP, stuff: S, skip: 'nfa' });
    for (let k = 0; k < 4; k++) { const z = -0.87 + k * 0.5; K.hexa([[s * 2.18, 0.01, z - 0.15], [s * 2.5, 0.01, z - 0.15], [s * 2.5, 0.01, z + 0.15], [s * 2.18, 0.01, z + 0.15], [s * 2.18, 0.07, z - 0.1], [s * 2.5, 0.07, z - 0.1], [s * 2.5, 0.07, z + 0.1], [s * 2.18, 0.07, z + 0.1]], c(0.7), { stuff: S, skip: 'nbd' }); }
    // The girder under it: two flanges, a web, and braces crossed over that.
    K.bar([s * 2.8, 0.17, -1], [s * 2.8, 0.17, 1], 0.6, 0.14, c(0.6), { up: UP, stuff: S, skip: 'nfa' });
    K.bar([s * 2.8, -0.82, -1], [s * 2.8, -0.82, 1], 0.6, 0.16, c(0.5), { up: UP, stuff: S, skip: 'nf' });
    K.next().face([[s * 3, -0.75, -1], [s * 3, -0.75, 1], [s * 3, 0.1, 1], [s * 3, 0.1, -1]], [s, 0, 0], tone(P.stone, 0.24), { stuff: B });
    for (const z of [-1, 0]) for (const q of [0, 1]) K.bar([s * 3.02, q ? 0.1 : -0.74, z], [s * 3.02, q ? -0.74 : 0.1, z + 1], 0.1, 0.07, c(0.56), { up: [s, 0, 0], stuff: S, skip: 'nfa' });
    // The railing on it.
    for (const z of [-0.5, 0.5]) turned(K, [s * 2.8, 0, z], P.trim, [[0.16, 0.24], [0.12, 0.3, 0.5], [0.07, 0.36, 0.6], [0.07, 0.6, 0.5], [0.14, 0.66, 0.44], [0.14, 0.74, 0.68], [0.07, 0.8, 0.6], [0.07, 1.1, 0.5]], 6);
    K.bar([s * 2.8, 1.17, -1], [s * 2.8, 1.17, 1], 0.2, 0.12, c(0.64), { up: UP, stuff: S, skip: 'nf' });
    K.bar([s * 2.8, 0.7, -1], [s * 2.8, 0.7, 1], 0.07, 0.07, c(0.5), { up: UP, stuff: S, skip: 'nf' });
  }
  return pieces(K, G);
}
/** The narrower one over the Tide's moat, its way along z: `w` metres of floor to either side. */
export function buildFootbridge(P, w) {
  P = lookOf(P);
  const [K, G] = bench(71, true);
  const S = madeOf(P.trim);
  // Planks across, bowed a little by the damp, a copper nail at each end.
  for (let k = 0; k < 6; k++) {
    const [z, h] = [-1 + (k + 0.5) / 3, hash3(k, 1, 3, 5)];
    K.box(-w, -0.1, z - 0.158, w, 0.035 + h * 0.02, z + 0.158, tone(T.wood, 0.56 + h * 0.3), { stuff: SKIN.WOOD, grain: 'x', skip: 'nbd' });
  }
  rivets(K, times(6, (k) => [-1, 1].map((s) => [s * (w - 0.34), 0.055, -1 + (k + 0.5) / 3])).flat(), UP, 0.035, T.copper[3], { sides: 4 });
  for (const s of [-1, 1]) {
    K.bar([s * (w - 0.12), 0.05, -1], [s * (w - 0.12), 0.05, 1], 0.24, 0.05, tone(P.trim, 0.62), { up: UP, stuff: S, skip: 'nfa' });
    // The beam under each side, a post through it, and a rail.
    K.bar([s * (w + 0.2), -0.2, -1], [s * (w + 0.2), -0.2, 1], 0.4, 0.78, tone(P.trim, 0.44), { up: UP, stuff: S, skip: 'nf' });
    rivets(K, [-0.75, -0.25, 0.25, 0.75].map((z) => [s * (w + 0.4), -0.2, z]), [s, 0, 0], 0.05, tone(P.trim, 0.76), { stuff: S, sides: 4 });
    turned(K, [s * (w + 0.2), 0, 0], P.trim, [[0.13, -1.2], [0.13, -0.6, 0.3]], 6);
    turned(K, [s * (w + 0.2), 0, 0], P.trim, [[0.18, 0.19], [0.16, 0.26, 0.6], [0.09, 0.32, 0.5], [0.08, 0.56, 0.5], [0.14, 0.62, 0.6], [0.08, 0.68, 0.66], [0.08, 0.98, 0.5]], 8);
    K.bar([s * (w + 0.2), 1.04, -1], [s * (w + 0.2), 1.04, 1], 0.17, 0.14, tone(P.trim, 0.64), { up: UP, stuff: S, skip: 'nf' });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the wards ------------------------------------------------------------ */

/** The rings that shut a way: how far out each lies, and how thick it is. The way is 3.5 m from its middle to its wall. */
export const WARD_RINGS = [[3.42, 0.17], [2.44, 0.14], [1.48, 0.12]];
/**
 * Half of ring `k` of a ward and the arms that carry it, hinged on the y axis at the wall of the way and reaching to +x,
 * its middle 3.5 m off at x 3.5, y 0. The one from the other wall is the same thing turned round.
 */
export function buildWardLeaf(k, P) {
  P = lookOf(P);
  const [R, r] = WARD_RINGS[k];
  const [K, G] = bench(72 + k, true);
  const S = madeOf(P.trim);
  const o = [3.5, 0, 0];
  const c = (l) => tone(P.trim, l);
  // One cast ring, a track sunk in both its faces with lights along it.
  const half = [[R + r, -0.08], [R + r, 0.08, c(0.56)], [R + r * 0.6, 0.19, c(0.74)], [R + r * 0.42, 0.19, c(0.8)], [R + r * 0.36, 0.14, c(0.2)], [R - r * 0.36, 0.14, c(0.28)], [R - r * 0.42, 0.19, c(0.4)], [R - r * 0.6, 0.19, c(0.8)], [R - r, 0.08, c(0.5)], [R - r, -0.08, c(0.34)]];
  const rim = [...half, [R - r * 0.6, -0.19, c(0.6)], [R - r * 0.36, -0.14, c(0.4)], [R + r * 0.36, -0.14, c(0.28)], [R + r * 0.6, -0.19, c(0.4)], [R + r, -0.08, c(0.6)]];
  const n = [22, 18, 10][k];
  K.turn(o, 'z', rim, { sides: n, from: 0.25, to: 0.75, stuff: S });
  for (const s of [-1, 1]) K.next().of(S).face(rim.slice(0, -1).filter((_, i) => ![4, 5, 11, 12].includes(i)).map(([q, z]) => [3.5, s * q, z]), [1, 0, 0], c(0.6));
  K.of();
  const m = Math.round(R * 3.5);
  for (const [h, f] of [[0.145, 1], [-0.145, -1]]) { const at = round(o, 'z'); for (let i = 0; i < m; i++) { const a = TAU / 4 + ((i + 0.5) / m) * Math.PI; const e = 0.1 / R; G.face([at(a - e, R - r * 0.24, h), at(a + e, R - r * 0.24, h), at(a + e, R + r * 0.24, h), at(a - e, R + r * 0.24, h)], [0, 0, f], P.glow[i % 3 ? 2 : 3]); } }
  // Teeth on the inner side, that the next ring's pass between.
  if (k < 2) {
    const [t, at] = [Math.round(R * 3), round(o, 'z')];
    K.next().of(S);
    for (let i = 0; i < t; i++) {
      const a = TAU / 4 + ((i + 0.5) / t) * Math.PI;
      const p = (e, q, h) => at(a + e / R, q, h);
      const [i0, i1] = [R - r + 0.02, R - r - 0.18];
      for (const h of [0.08, -0.08]) K.face([p(-0.12, i0, h), p(0.12, i0, h), p(0.07, i1, h), p(-0.07, i1, h)], [0, 0, h], c(0.58), { rims: [0, 1, 1, 1] });
      for (const s of [-1, 1]) K.face([p(s * 0.12, i0, -0.08), p(s * 0.07, i1, -0.08), p(s * 0.07, i1, 0.08), p(s * 0.12, i0, 0.08)], sub(p(s, i1, 0), p(0, i1, 0)), c(0.4));
      K.face([p(-0.07, i1, -0.08), p(0.07, i1, -0.08), p(0.07, i1, 0.08), p(-0.07, i1, 0.08)], sub(o, at(a, R)), c(0.7));
    }
    K.of();
  }
  // The arms it is carried on, and its hinge.
  for (const y of k === 0 ? [-0.9, 0.9] : [0]) {
    const end = [3.5 - Math.sqrt(R * R - y * y) + 0.02, y, 0];
    if (end[0] > 0.12) K.bar([0, y * 1.6, 0], end, 0.12, 0.2, c(0.5), { up: UP, stuff: S, to: [0.8, 0.7], skip: 'nf' });
  }
  const h = k === 0 ? 1.7 : 0.26 + k * 0.1;
  const q = 0.15 + k * 0.02;
  turned(K, [0, 0, 0], P.trim, [[0, -h], [q, -h + 0.02, 0.3], [q, -h + 0.14, 0.5], [q * 0.8, -h + 0.18, 0.4], [q * 0.8, h - 0.18, 0.5], [q, h - 0.14, 0.4], [q, h - 0.02, 0.6], [0, h, 0.7]], 8);
  return pieces(K, G);
}
/** One of the two posts before a ward: its House's sign, on both sides, and a lamp on top. */
export function buildWardPost(k, P) {
  P = lookOf(P);
  const [K, G] = bench(75 + k);
  const S = madeOf(P.trim);
  const B = builtOf(P.stone);
  const c = (l) => tone(P.trim, l);
  const sq = (a, b, y) => rect(a * 2, b * 2, y);
  loft(K, [rect(1.96, 1.96, 0, 0.36), rect(1.96, 1.96, 0.26, 0.36), rect(1.7, 1.7, 0.4, 0.3)], (r) => tone(P.stone, [0.3, 0.46][r]), { stuff: B, ends: 'b', end: tone(P.stone, 0.4) });
  loft(K, [sq(0.72, 0.72, 0.4), sq(0.75, 0.72, 0.46), sq(0.75, 0.72, 0.56), sq(0.66, 0.6, 0.64)], (r) => c([0.3, 0.52, 0.72][r]), { stuff: S, ends: '' });
  // The shaft in courses, an angle of brass up each corner.
  for (const yaw of [0, Math.PI]) K.in([0, 0, 0], yaw, () => courses(K, -0.56, 0.56, 0.62, 4.4, 0.5, P.stone, { row: 0.63, long: 1, l: 0.46, seed: k + 2, gone: (a, b, x, y) => a > -0.6 && x < 0.6 && Math.max(Math.abs(b - 2.7), Math.abs(y - 2.7)) < 0.6 }));
  for (const s of [-1, 1]) {
    K.box(s > 0 ? 0.54 : -0.72, 0.62, -0.57, s > 0 ? 0.72 : -0.54, 4.4, 0.57, c(0.46), { stuff: S, skip: 'nf' });
    rivets(K, [0.9, 2.1, 3.3, 4.1].map((y) => [s * 0.63, y, 0.57]), Z, 0.045, c(0.8), { stuff: S, sides: 4 });
  }
  for (const s of [1, -1]) both(K, G, [0, 2.7, s * 0.5], s > 0 ? 0 : Math.PI, () => medal(K, G, k, P, 0.92, 0.26));
  loft(K, [sq(0.62, 0.54, 4.36), sq(0.8, 0.7, 4.46), sq(0.8, 0.7, 4.6), sq(0.56, 0.52, 4.72)], (r) => c([0.3, 0.52, 0.72][r]), { stuff: S });
  lampHead(K, G, [0, 4.8, 0], 0.44, 0.74, P, { hat: 0.86 });
  return pieces(K, G);
}
/** The hoop that joins the two posts over the way, `R` across its half: its middle is at y 0. */
export function buildWardHoop(R, P) {
  P = lookOf(P);
  const [K, G] = bench(85, true);
  const S = madeOf(P.trim);
  const c = (l) => tone(P.trim, l);
  const o = [0, 0, 0];
  const at = round(o, 'z');
  const n = 40;
  K.turn(o, 'z', [[R + 0.2, -0.16], [R + 0.2, 0.16, c(0.6)], [R + 0.13, 0.24, c(0.76)], [R + 0.1, 0.24, c(0.8)], [R + 0.08, 0.19, c(0.2)], [R - 0.08, 0.19, c(0.26)], [R - 0.1, 0.24, c(0.4)], [R - 0.14, 0.24, c(0.8)], [R - 0.2, 0.16, c(0.44)], [R - 0.2, -0.16, c(0.36)], [R - 0.14, -0.24, c(0.5)], [R - 0.08, -0.19, c(0.3)], [R + 0.08, -0.19, c(0.26)], [R + 0.13, -0.24, c(0.4)], [R + 0.2, -0.16, c(0.6)]], { sides: n, from: 0, to: 0.5, stuff: S });
  for (const [h, f] of [[0.196, 1], [-0.196, -1]]) for (let i = 0; i < 30; i++) { const a = ((i + 0.5) / 30) * Math.PI; G.face([at(a - 0.021, R - 0.045, h), at(a + 0.021, R - 0.045, h), at(a + 0.021, R + 0.045, h), at(a - 0.021, R + 0.045, h)], [0, 0, f], P.glow[i % 5 ? 1 : 3]); }
  // Teeth over it, like the rim of a wheel that is mostly not there.
  K.next().of(S);
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI;
    if (Math.abs(a - Math.PI / 2) < 0.2) continue;
    const [p, q] = [(e, h) => at(a + e, R + 0.19, h), (e, h) => at(a + e, R + 0.4, h)];
    for (const h of [0.13, -0.13]) K.face([p(-0.033, h), p(0.033, h), q(0.02, h), q(-0.02, h)], [0, 0, h], c(0.6), { rims: [0, 1, 1, 1] });
    K.face([q(-0.02, -0.13), q(0.02, -0.13), q(0.02, 0.13), q(-0.02, 0.13)], at(a, 1), c(0.74));
    for (const s of [-1, 1]) K.face([p(s * 0.033, -0.13), q(s * 0.02, -0.13), q(s * 0.02, 0.13), p(s * 0.033, 0.13)], sub(at(a + s, 1), at(a, 1)), c(0.4));
  }
  K.of();
  // A great eye at the crown, for the star that hangs in it.
  K.turn([0, R, 0], 'z', [[0.86, -0.24], [0.88, 0, c(0.5)], [0.86, 0.24, c(0.62)], [0.8, 0.32, c(0.8)], [0.6, 0.32, c(0.6)], [0.53, 0.24, c(0.4)], [0.52, -0.24, c(0.26)], [0.6, -0.32, c(0.5)], [0.8, -0.32, c(0.5)], [0.86, -0.24, c(0.6)]], { sides: 28, stuff: S });
  for (const [h, f] of [[0.326, 1], [-0.326, -1]]) for (let i = 0; i < 12; i++) spark(K, (x, y) => { const a = (i / 12) * TAU; return [Math.cos(a) * 0.7 + x, R + Math.sin(a) * 0.7 + y, h]; }, [0, 0, f], 0, 0, 0.07, c(0.16), { short: 0 });
  for (const s of [-1, 1]) turned(K, [s * R, 0, 0], P.trim, [[0.34, -0.04], [0.36, 0.06, 0.5], [0.3, 0.16, 0.7]], 12);
  return pieces(K, G);
}

/* ------------------------------------------------------------ what fills the floors of the Houses ------------------------------------------------------------ */

/** The Lantern: a standard as tall as two hunters, a lamp over it and three more held out. Fills 1.1 m about its middle. */
export function buildStandard(P) {
  P = lookOf(P);
  const [K, G] = bench(90);
  const o = [0, 0, 0];
  const S = madeOf(P.trim);
  const c = (l) => tone(P.trim, l);
  hewn(K, o, P.stone, [[1.1, 0], [1.1, 0.26, 0.5], [1.02, 0.36, 0.66], [0.96, 0.37, 0.6]], 8, { smooth: false, spin: 1 / 16 });
  turned(K, o, P.trim, [[0.98, 0.36], [1, 0.42, 0.4], [0.94, 0.5, 0.7], [0.74, 0.52, 0.5]], 24);
  hewn(K, o, P.stone, [[0.74, 0.5], [0.62, 0.62, 0.4], [0.42, 0.9, 0.5], [0.34, 1.2, 0.56], [0.36, 1.24, 0.6]], 16);
  // The shaft: a twist of three rods between two knops.
  turned(K, o, P.trim, [[0.36, 1.22], [0.4, 1.3, 0.4], [0.36, 1.38, 0.66], [0.2, 1.46, 0.5], [0.15, 1.56, 0.44], [0.15, 1.84, 0.5], [0.28, 1.94, 0.5], [0.28, 2.06, 0.7], [0.14, 2.14, 0.6]], 12);
  for (let k = 0; k < 3; k++) K.line(times(11, (i) => { const a = (k / 3) * TAU + i * 0.5; return [Math.cos(a) * 0.09, 2.1 + i * 0.137, Math.sin(a) * 0.09]; }), 0.085, c(0.5 + k * 0.07), { sides: 6, stuff: S, ends: false });
  turned(K, o, P.trim, [[0.14, 3.4], [0.27, 3.46, 0.4], [0.31, 3.6, 0.54], [0.27, 3.74, 0.7], [0.15, 3.82, 0.5], [0.12, 4.3, 0.5], [0.3, 4.42, 0.44], [0.36, 4.48, 0.7]], 12);
  for (let k = 0; k < 3; k++) {
    const a = (k * TAU) / 3 + TAU / 4;
    const p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    // An arm curled up and over, a leaf of brass in the crook of it, and the lamp hung on three links.
    K.line([p(0.1, 2.86), p(0.3, 2.9), p(0.46, 3.08), p(0.5, 3.32), p(0.62, 3.5), p(0.78, 3.47), p(0.8, 3.36)], (t) => 0.075 - t * 0.03, c(0.6), { sides: 6, stuff: S, ends: false });
    K.line([p(0.46, 3.08), p(0.62, 3.12), p(0.66, 3.24), p(0.58, 3.28)], (t) => 0.045 - t * 0.02, c(0.66), { sides: 4, stuff: S, ends: false });
    links(K, p(0.79, 3.42), p(0.79, 3.24), 0.11, c(0.7), { stuff: S });
    lampHead(K, G, [Math.cos(a) * 0.79, 2.5, Math.sin(a) * 0.79], 0.22, 0.46, P, { hat: 0.7 });
  }
  lampHead(K, G, [0, 4.62, 0], 0.42, 0.86, P);
  // Moths, come to the light.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.3 + 0.5;
    const p = [Math.cos(a) * 0.56, 4.86 + k * 0.17, Math.sin(a) * 0.56];
    for (const s of [-1, 1]) K.of(SKIN.CLOTH).face([p, go(p, [Math.cos(a) * 0.12 - Math.sin(a) * s * 0.06, 0.13, Math.sin(a) * 0.12 + Math.cos(a) * s * 0.06], 1), go(p, [Math.cos(a) * 0.1 - Math.sin(a) * s * 0.13, 0.02, Math.sin(a) * 0.1 + Math.cos(a) * s * 0.13], 1), go(p, [0, -0.08, 0], 1)], [Math.cos(a), 0.6, Math.sin(a)], T.ivory[2 + (k % 2)], { rims: [0, 0, 0, 0] });
  }
  K.of();
  return pieces(K, G);
}
/** The Bull: 1.75 m of the rail round his ring, 1.3 m thick: copper plate on stone, still hot inside. */
export function buildRail(P) {
  P = lookOf(P);
  const [K, G] = bench(91);
  const w = 0.9;
  const S = madeOf(P.trim);
  const c = (l) => tone(P.trim, l);
  for (const s of [-1, 1]) {
    // The wall faces both ways: a foot of stone, plates with slots between them, a cornice of iron.
    for (const [y0, y1, z0, z1, col, stuff] of [[0, 0.28, 0.66, 0.66, tone(T.slate, 0.5), SKIN.STONE], [0.28, 0.35, 0.66, 0.52, tone(T.slate, 0.64), SKIN.STONE], [0.35, 0.62, 0.5, 0.5, c(0.5), S], [0.9, 1.26, 0.5, 0.5, c(0.56), S], [1.26, 1.3, 0.5, 0.6, tone(T.iron, 0.3), SKIN.IRON], [1.3, 1.42, 0.6, 0.6, tone(T.iron, 0.6), SKIN.IRON], [1.42, 1.44, 0.6, 0.2, tone(T.iron, 0.7), SKIN.IRON]]) K.next().of(stuff, 'x').face([[-w, y0, z0 * s], [w, y0, z0 * s], [w, y1, z1 * s], [-w, y1, z1 * s]], [0, z0 - z1 || 0, (y1 - y0) * s], col, { rims: [1, 0, 1, 0] });
    for (let k = 0; k < 4; k++) { const x = -0.75 + k * 0.5; K.next().of(S).face([[x - 0.11, 0.62, 0.5 * s], [x + 0.11, 0.62, 0.5 * s], [x + 0.11, 0.9, 0.5 * s], [x - 0.11, 0.9, 0.5 * s]], [0, 0, s], c(0.52), { rims: [0, 1, 0, 1] }); }
    // The fire behind the slots.
    for (let k = 0; k < 3; k++) for (const [y0, y1, l] of [[0.62, 0.76, 2], [0.76, 0.9, 1]]) { const x = -0.5 + k * 0.5; if (k === 1) continue; G.face([[x - 0.15, y0, 0.44 * s], [x + 0.15, y0, 0.44 * s], [x + 0.15, y1, 0.44 * s], [x - 0.15, y1, 0.44 * s]], [0, 0, s], P.glow[l]); }
    for (let k = 0; k < 2; k++) { const x = -0.5 + k; for (const q of [-1, 1]) K.of(S).face([[x + q * 0.14, 0.62, 0.44 * s], [x + q * 0.14, 0.62, 0.5 * s], [x + q * 0.14, 0.9, 0.5 * s], [x + q * 0.14, 0.9, 0.44 * s]], [-q, 0, 0], c(0.2)); }
    rivets(K, times(6, (k) => (Math.abs(-0.75 + k * 0.3) < 0.24 ? null : [-0.75 + k * 0.3, 1.08, 0.5 * s])).filter(Boolean).concat(times(2, (k) => [-0.75 + k * 1.5, 0.46, 0.5 * s])), [0, 0, s], 0.045, c(0.86), { stuff: S });
    // Horns on the post, curled out over both sides.
    limb(K, [[0, 1.96, s * 0.16], [0, 2.02, s * 0.38], [0, 2.02, s * 0.56], [0, 2.1, s * 0.68], [0, 2.22, s * 0.7]], (t) => 0.13 * (1 - t * 0.86), null, { sides: 6, up: [1, 0, 0], stuff: SKIN.BONE, paint: (t) => tone(T.ivory, 0.3 + t * 0.6) });
  }
  // Where a length of it ends.
  for (const s of [-1, 1]) {
    for (const [y0, y1, d, col, stuff] of [[0, 0.3, 0.66, tone(T.slate, 0.4), SKIN.STONE], [0.3, 1.28, 0.5, c(0.4), S], [1.28, 1.43, 0.6, tone(T.iron, 0.5), SKIN.IRON]]) K.next().of(stuff, 'z').face([[s * w, y0, -d], [s * w, y0, d], [s * w, y1, d], [s * w, y1, -d]], [s, 0, 0], col, { rims: [1, 1, 1, 1] });
    K.disc([s * w, 1.6, 0], [s, 0, 0], 0.2, c(0.44), { sides: 10, stuff: S });
  }
  K.of();
  K.turn([0, 1.6, 0], 'x', [[0.2, -w], [0.2, -0.32, c(0.6)], [0.24, -0.28, c(0.8)]], { sides: 10, stuff: S });
  K.turn([0, 1.6, 0], 'x', [[0.24, 0.28], [0.2, 0.32, c(0.8)], [0.2, w, c(0.6)]], { sides: 10, stuff: S });
  // The post.
  loft(K, [rect(0.52, 1.36, 0, 0.06), rect(0.52, 1.36, 0.44, 0.06), rect(0.44, 1.2, 0.5, 0.06), rect(0.44, 1.2, 1.74, 0.06), rect(0.6, 1.36, 1.82, 0.06), rect(0.6, 1.36, 1.92, 0.06), rect(0.4, 0.8, 1.99, 0.06)], (r) => [tone(T.iron, 0.4), tone(T.iron, 0.6), tone(T.iron, 0.44), c(0.4), c(0.6), c(0.74)][r], { stuff: SKIN.IRON });
  return pieces(K, G);
}
/** The Archer: a star that came down through the roof, in the hole it made. Fills 1.5 m about its middle. */
export function buildStar(seed, P) {
  P = lookOf(P);
  const [K, G] = bench(92 + seed);
  // The floor stood up round it in slabs, their brass edges bent.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + hash3(k, seed, 1, 31) * 0.4;
    const tall = 0.42 + hash3(k, seed, 2, 31) * 0.62;
    const j = (q) => (hash3(k, q, seed, 32) - 0.5) * 0.2;
    K.in([0, 0, 0], -a, () => {
      const lean = 0.34 + j(1);
      const out = [[-0.42, 0], [0.42, 0], [0.4 + j(2), tall * 0.7 + j(3)], [0.12 + j(4), tall], [-0.18 + j(5), tall * 0.86], [-0.42 + j(6), tall * 0.9]];
      sawn(K, out, (z, y, d) => [1.02 + y * lean + d, y, z], 0, 0.24, tone(P.stone, 0.44 + hash3(k, seed, 3, 31) * 0.2), { stuff: builtOf(P.stone), skip: (i) => i === 0, edge: tone(P.stone, 0.74) });
      const [p, q] = [out[3], out[2]];
      K.bar([1.12 + p[1] * lean, p[1] + 0.02, p[0]], [1.12 + q[1] * lean, q[1] + 0.02, q[0]], 0.15, 0.05, tone(P.trim, 0.6), { up: UP, stuff: madeOf(P.trim), skip: 'nfa' });
      if (k % 2) K.of(builtOf(P.stone)).chunk([1.42, 0.06, 0.4 + j(7)], 0.1 + j(8) * 0.2, tone(P.stone, 0.5), { n: 6, seed: seed * 9 + k });
    });
  }
  K.of();
  // The hole is black, and the star stands in it with one long spike leaning, eight short ones between.
  K.turn([0, 0, 0], 'y', [[1.16, 0.02], [0, 0.02, T.soot[0], SKIN.DARK]], { sides: 14 });
  const lean = (hash3(seed, 5, 5, 31) - 0.5) * 0.9;
  const y = unit([lean, 1, -lean * 0.5]);
  const x = unit(cross(y, Z));
  const z = cross(x, y);
  const way = (a, b, c) => go(go(go([0, 0, 0], x, a), y, b), z, c);
  burst(G, [0, 1.5, 0], [[way(0, 1, 0), 2, 0.44], [way(0, -1, 0), 1.44, 0.4], ...[[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map((d) => [way(...d), 1.44, 0.4]), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => [way(a, b, c), 0.72 + hash3(a + 2, b + 2, c + seed * 3, 33) * 0.16, 0.24])))], L.star);
  // Splinters of it, thrown about.
  for (let k = 0; k < 5; k++) { const a = hash3(k, seed, 6, 31) * TAU; const r = 0.66 + hash3(k, seed, 7, 31) * 0.4; shard(G, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.3 + hash3(k, seed, 8, 31) * 0.3, 0.06, L.star, { sides: 4, seed: seed * 5 + k, bands: 1 }); }
  return pieces(K, G);
}
/** The Twins: one brother or the other in a robe to the floor, his sword held upright before him. Fills 1.3 m. */
export function buildTwin(sun) {
  const [K, G] = bench(sun ? 97 : 98);
  const [A, M, F] = sun ? [T.ivory, T.gold, T.night] : [T.night, T.steel, T.ivory];
  const glow = sun ? L.sun : L.star;
  const o = [0, 0, 0];
  const m = (l) => tone(M, l);
  const [S, B] = [madeOf(M), sun ? SKIN.MARBLE : SKIN.STONE];
  hewn(K, o, F, [[1.3, 0], [1.3, 0.22, 0.4], [1.22, 0.3, 0.6], [1.06, 0.31, 0.5]], 8, { smooth: false, spin: 1 / 16 });
  turned(K, o, M, [[1.06, 0.3], [1.08, 0.36, 0.4], [1.02, 0.42, 0.66], [0.98, 0.43, 0.6]], 32);
  hewn(K, o, F, [[1, 0.42], [1, 0.84, 0.44]], 32);
  turned(K, o, M, [[1, 0.82], [1.12, 0.9, 0.4], [1.16, 0.96, 0.54], [1.12, 1.04, 0.76], [0.6, 1.05, 0.5]], 32);
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; spark(k % 2 ? K : G, (x, y) => round(o, 'y')(a - x / 1.006, 1.006, 0.62 + y), round(o, 'y')(a, 1), 0, 0, 0.14, k % 2 ? m(0.7) : glow[2], { short: 0.4 }); }
  // The robe in deep folds from sash to floor, open a little over his feet.
  const nu = 36;
  const rob = [[1.04, 0.8], [1.12, 0.79], [1.3, 0.75], [1.9, 0.63], [2.5, 0.52], [2.94, 0.45]];
  const fold = (i, j) => { const a = (i / nu) * TAU; const d = [0.13, 0.13, 0.13, 0.11, 0.07, 0.02][j]; return 1 + d * Math.cos(a * 9 + Math.sin(a * 2 + 1) * 0.8) + d * 0.4 * Math.cos(a * 4 + 2); };
  shell(K, nu, 5, (i, j) => { const a = (i / nu) * TAU; const r = rob[j][1] * fold(i, j); return [Math.cos(a) * r, rob[j][0], Math.sin(a) * r * 0.94]; }, null, { stuff: B, wrap: true, smooth: 0.85, paint: (i, j) => (j < 2 ? m(0.6) : tone(A, 0.36 + (fold(i, 2) - 0.8) * 1.6 + j * 0.02)) });
  // A chest under it, drawn in at the sash, and shoulders with a collar of metal over them.
  const chest = [[2.9, 0.45, 0.42], [3.2, 0.48, 0.4], [3.52, 0.6, 0.4], [3.78, 0.6, 0.36], [3.92, 0.34, 0.26], [4.02, 0.17, 0.18]];
  shell(K, 14, 5, (i, j) => { const a = (i / 14) * TAU; return [Math.cos(a) * chest[j][1], chest[j][0], Math.sin(a) * chest[j][2]]; }, null, { stuff: B, wrap: true, smooth: 0.9, paint: (i, j) => (j > 2 ? tone(A, 0.7) : tone(A, 0.5 + j * 0.05)) });
  K.turn(o, 'y', [[0.47, 2.88], [0.53, 2.93, m(0.5)], [0.53, 3.03, m(0.6)], [0.47, 3.08, m(0.74)]], { sides: 16, stuff: S });
  for (let k = 0; k < 11; k++) {
    // Rays on his collar, or feathers of the night.
    const a = (k / 11) * TAU;
    const p = (q, s, y, e) => [Math.cos(a + e) * s, y, Math.sin(a + e) * s * 0.7];
    K.of(S).face([p(0, 0.3, 4, -0.24), p(0, 0.64, 3.8, -0.2), p(0, sun ? 0.74 : 0.7, 3.58, 0), p(0, 0.64, 3.8, 0.2), p(0, 0.3, 4, 0.24)], [Math.cos(a), 1, Math.sin(a)], m(k % 2 ? 0.56 : 0.72), { rims: [1, 1, 1, 1, 0] });
  }
  K.of();
  // Sleeves down to two hands laid on the pommel.
  for (const s of [-1, 1]) {
    limb(K, [[s * 0.54, 3.7, 0.02], [s * 0.68, 3.42, 0.08], [s * 0.66, 3.12, 0.28], [s * 0.4, 3.04, 0.54], [s * 0.2, 3.08, 0.68]], (t, q) => [0.2, 0.22, 0.21, 0.2, 0.17][Math.round(t * 4)] * (Math.cos(q) < -0.5 && t > 0.4 ? 1.5 : 1), null, { sides: 8, stuff: B, capB: tone(A, 0.1), paint: (t, q) => (t > 0.95 ? m(0.6) : tone(A, 0.46 + Math.cos(q) * 0.2)) });
    blobby(K, [s * 0.09, 3.12, 0.74], [0.12, 0.075, 0.1], tone(sun ? T.ivory : T.steel, 0.76), { sides: 7, rows: 4, stuff: B });
  }
  // His sword, point down on the plinth.
  K.in([0, 0, 0.76], 0, () => {
    const d = 0.055;
    for (const [s, f] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) K.of(SKIN.BRASS).face([[0, 1.06, 0], [s * 0.1, 1.3, 0], [s * 0.1, 2.68, 0], [0, 2.68, f * d]], [s * 0.5, 0, f], f > 0 ? (s > 0 ? T.steel[4] : T.steel[3]) : T.steel[2], { rims: [1, 1, 0, 0] });
    K.of();
    K.line([[-0.38, 2.74, 0], [-0.3, 2.7, 0], [0, 2.73, 0], [0.3, 2.7, 0], [0.38, 2.74, 0]], (t) => 0.055 + 0.03 * Math.sin(t * Math.PI), m(0.66), { sides: 6, stuff: S });
    turned(K, [0, 0, 0], M, [[0.055, 2.76], [0.045, 2.98, 0.4], [0.1, 3.04, 0.5], [0.13, 3.16, 0.7], [0.1, 3.28, 0.8], [0, 3.34, 0.8]], 8);
  });
  // A mask of a face, calm, light behind the eyes; hair drawn back under a crown.
  const skin = (l) => tone(sun ? T.ivory : T.steel, l);
  const N = [16, 9];
  shell(K, ...N, (i, j) => {
    const [a, b] = [(i / N[0]) * TAU, (j / N[1]) * Math.PI];
    const r = Math.sin(b);
    const f = Math.max(0, Math.sin(a));
    // Jaw below, brow and nose in front.
    const nose = i === 4 ? [0, 0, 0, 0.02, 0.075, 0.035, 0.03, 0, 0, 0][j] : 0;
    const eye = (i === 3 || i === 5) && j === 5 ? -0.035 : 0;
    return [Math.cos(a) * r * (j < 4 ? 0.24 : 0.28), 4.4 - Math.cos(b) * 0.38, 0.03 + Math.sin(a) * r * 0.3 + (nose + eye) * f];
  }, null, { stuff: B, wrap: true, smooth: 0.7, paint: (i, j) => (i > 0 && i < 8 && j < 7 ? skin(0.74) : skin(0.42)) });
  for (const s of [-1, 1]) {
    G.face([[s * 0.055, 4.445, 0.335], [s * 0.12, 4.475, 0.315], [s * 0.185, 4.45, 0.27], [s * 0.12, 4.43, 0.322]], [s * 0.3, 0, 1], glow[3]);
    stroke(K, [[s * 0.03, 4.52], [s * 0.11, 4.55], [s * 0.2, 4.51]], 0.022, (x, y) => [x, y, 0.335 - Math.abs(x) * 0.28], Z, skin(0.24), { stuff: SKIN.BARE });
  }
  stroke(K, [[-0.075, 4.225], [0, 4.215], [0.075, 4.225]], (t) => 0.012 + 0.016 * Math.sin(t * Math.PI), (x, y) => [x, y, 0.315 - Math.abs(x) * 0.2], Z, sun ? T.red[3] : T.ink[2], { stuff: SKIN.BARE });
  K.turn([0, 4.58, 0.02], 'y', [[0.33, 0], [0.35, 0.03, m(0.5)], [0.35, 0.1, m(0.66)], [0.31, 0.13, m(0.8)]], { sides: 18, stuff: S });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + TAU / 4; const p = (e, r, y) => [Math.cos(a + e) * r, y, 0.02 + Math.sin(a + e) * r]; K.of(S).face([p(-0.2, 0.33, 4.7), p(0.2, 0.33, 4.7), p(0, 0.38, k ? 4.86 : 4.98)], [Math.cos(a), 0.2, Math.sin(a)], m(0.7), { rims: [0, 1, 1] }); }
  K.of();
  // Behind his head the sun with its rays, or the moon with its horns.
  if (sun) {
    K.turn([0, 4.6, -0.36], 'z', [[0.88, 0], [0.88, 0.1, m(0.6)], [0.82, 0.14, m(0.8)], [0.56, 0.14, m(0.5)], [0.5, 0.1, m(0.7)], [0.5, 0, m(0.4)], [0.88, 0, m(0.4)]], { sides: 32, stuff: S });
    ticks(G, [0, 4.6, -0.36], 'z', 0.146, 0.62, 0.78, 24, glow[2], { w: 0.07 });
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const at = round([0, 4.6, -0.32], 'z');
      const R = k % 2 ? 1.12 : 1.32;
      for (const f of [-1, 1]) for (const s of [-1, 1]) K.of(S).face([at(a + s * 0.12, 0.86), at(a, 0.86, f * 0.05), at(a + (k % 2 ? 0.05 : 0), R)], [0, 0, f], m(s > 0 ? 0.72 : 0.5), { rims: [0, 0, 1] });
    }
    K.of();
  } else {
    const horn = (R, open, h, S2, col, stuff) => { const [a0, a1] = [Math.PI / 2 + open, Math.PI / 2 + TAU - open]; const at = (t, inner, z) => { const a = a0 + (a1 - a0) * t; const r = R * (1 - (inner ? Math.sin(t * Math.PI) ** 0.8 * 0.36 : 0)); return [Math.cos(a) * r, 4.6 + Math.sin(a) * r, z]; }; for (let k = 0; k < 18; k++) { const [s, t] = [k / 18, (k + 1) / 18]; for (const [z, f] of h) S2.face([at(s, 0, z), at(t, 0, z), at(t, 1, z), at(s, 1, z)], [0, 0, f], f > 0 ? col : shade(col, 0.6), { stuff, rims: [1, 0, 1, 0] }); } return at; };
    const at = horn(1.24, 0.42, [[-0.26, 1], [-0.4, -1]], K, m(0.7), S);
    K.next().of(S);
    for (let k = 0; k < 18; k++) for (const inn of [0, 1]) { const [s, t] = [k / 18, (k + 1) / 18]; K.face([at(s, inn, -0.4), at(t, inn, -0.4), at(t, inn, -0.26), at(s, inn, -0.26)], go(sub(at((s + t) / 2, 0, 0), [0, 4.6, 0]), [0, 0, 0], 1).map((v) => (inn ? -v : v)), m(inn ? 0.4 : 0.8)); }
    K.of();
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.44; spark(G, (x, y) => [Math.cos(a) * 1.04 + x, 4.6 + Math.sin(a) * 1.04 + y, -0.25], Z, 0, 0, 0.16 - Math.abs(k - 3) * 0.024, glow[3], { short: 0.36 }); }
  }
  return pieces(K, G);
}
/** The Scales: one of the two pans, hung on its chains. Fills 3 m about its middle. In one the weights, in the other what is weighed. */
export function buildPan(weights) {
  const [K, G] = bench(weights ? 99 : 100);
  const o = [0, 0, 0];
  const at = round(o, 'y');
  hewn(K, o, T.blued, [[1.7, 0], [1.7, 0.16, 0.3], [1.6, 0.24, 0.5], [1.3, 0.24, 0.4]], 32);
  turned(K, o, T.gold, [[1.5, 0.22], [1.94, 0.3, 0.34], [2.34, 0.42, 0.4], [2.68, 0.58, 0.46], [2.86, 0.74, 0.5], [2.93, 0.86, 0.56], [2.98, 0.9, 0.7], [2.98, 0.98, 0.7], [2.92, 1.01, 0.8], [2.84, 0.99, 0.6], [2.76, 0.8, 0.44], [2.5, 0.62, 0.4], [2.2, 0.5, 0.34], [2.08, 0.47, 0.6], [2, 0.47, 0.3]], 48);
  // Its floor, two rings let into it; a band of blue enamel round the outside, cut into thirty.
  turned(K, o, T.brass, [[2.02, 0.46], [1.32, 0.46, 0.36], [1.3, 0.475, 0.7], [1.22, 0.475, 0.7], [1.2, 0.46, 0.3], [0, 0.46, 0.4]], 32);
  K.next().of(SKIN.BARE);
  for (let k = 0; k < 30; k++) { const a = ((k + 0.5) / 30) * TAU; K.face([at(a - 0.05, 2.735, 0.62), at(a + 0.05, 2.735, 0.62), at(a + 0.05, 2.855, 0.725), at(a - 0.05, 2.855, 0.725)], go(at(a, 1), UP, -0.9), T.blued[2]); }
  K.of();
  // Three chains from ears on its rim up to a ring.
  for (let k = 0; k < 3; k++) {
    const a = (k * TAU) / 3 + TAU / 12;
    const p = (r, y) => at(a, r, y);
    turned(K, p(2.8, 0), T.gold, [[0.2, 0.95], [0.2, 1.02, 0.5], [0.14, 1.08, 0.7], [0.1, 1.16, 0.5], [0.15, 1.24, 0.7], [0, 1.3, 0.8]], 8);
    links(K, p(2.8, 1.2), p(0.34, 6.06), 0.34, T.gold[3], { stuff: SKIN.BRASS, thick: 0.15 });
  }
  turned(K, o, T.gold, [[0, 5.9], [0.3, 5.96, 0.3], [0.5, 6.04, 0.4], [0.5, 6.12, 0.6], [0.36, 6.2, 0.74], [0.16, 6.26, 0.6], [0.1, 6.34, 0.6]], 16);
  K.turn([0, 6.64, 0], 'z', [[0.36, -0.06], [0.39, 0, T.gold[3]], [0.36, 0.06, T.gold[3]], [0.26, 0.06, T.gold[4]], [0.23, 0, T.gold[1]], [0.26, -0.06, T.gold[1]], [0.36, -0.06, T.gold[2]]], { sides: 16, stuff: SKIN.BRASS });
  if (weights) {
    // Weights of steel out of one box, each with its figure and a knob to lift it by.
    [[-0.7, -0.6, 0.8, 1.5], [0.9, -0.5, 0.6, 1.1], [0.2, 0.9, 0.5, 0.9], [-1.1, 0.8, 0.38, 0.7], [1.3, 0.7, 0.28, 0.5]].forEach(([x, z, r, tall], i) => {
      const y = 0.46;
      const n = r > 0.45 ? 24 : 16;
      turned(K, [x, y, z], T.steel, [[r * 0.94, 0], [r, tall * 0.04, 0.4], [r, tall * 0.36, 0.5]], n);
      K.turn([x, y, z], 'y', [[r, tall * 0.36], [r * 0.96, tall * 0.38, T.steel[1]], [r * 0.96, tall * 0.64, T.blued[2], SKIN.BARE], [r, tall * 0.66, T.steel[1]]], { sides: n, stuff: SKIN.BRASS });
      turned(K, [x, y, z], T.steel, [[r, tall * 0.66], [r, tall * 0.94, 0.5], [r * 0.92, tall, 0.8], [r * 0.4, tall, 0.56], [r * 0.24, tall + r * 0.06, 0.4], [r * 0.18, tall + r * 0.24, 0.5], [r * 0.34, tall + r * 0.4, 0.5], [r * 0.38, tall + r * 0.56, 0.7], [r * 0.2, tall + r * 0.74, 0.9], [0, tall + r * 0.8, 0.9]], n);
      const a0 = TAU / 4;
      strokes(K, romanStrokes([12, 9, 6, 3, 1][i]), (u, v) => [x + Math.cos(a0 - (u * tall * 0.2) / r) * r * 0.968, y + tall * 0.51 + v * tall * 0.2, z + Math.sin(a0 - (u * tall * 0.2) / r) * r * 0.968], Z, 0.16, T.gold[3], { stuff: SKIN.BRASS });
    });
  } else {
    // A heart, a feather, and a good deal of loose starlight.
    const heap = (r, a) => { const e = 0.92 * (1 - (r * r) / 3.4); return 0.46 + Math.max(0, e) * (0.86 + 0.18 * Math.sin(a * 3 + r * 2)); };
    shell(G, 18, 5, (i, j) => { const [a, r] = [(i / 18) * TAU, 1.88 * (1 - j / 5)]; const n = hash3(i % 18, j, 4, 101); return at(a + (n - 0.5) * 0.12, j === 5 ? 0 : r, heap(r, a) + (j && j < 5 ? (n - 0.5) * 0.12 : 0)); }, null, { stuff: SKIN.BARE, wrap: true, paint: (i, j) => tone(L.star, 0.1 + j * 0.1 + hash3(i, j, 5, 101) * 0.24) });
    for (let k = 0; k < 26; k++) {
      const [a, r] = [hash3(k, 1, 6, 101) * TAU, 0.3 + Math.sqrt(hash3(k, 2, 6, 101)) * 1.5];
      const s = 0.12 + hash3(k, 3, 6, 101) * 0.16;
      const [p, b] = [at(a, r, heap(r, a)), hash3(k, 4, 6, 101) * 2];
      const u = unit([Math.cos(b), 0.5, Math.sin(b)]);
      burst(G, p, [[u, s * 1.5, s * 0.34], [go([0, 0, 0], u, -1), s, s * 0.34], [cross(u, UP), s, s * 0.34], [UP, s * 1.4, s * 0.34]], L.star);
    }
    // The heart is red glass, near enough.
    K.in([-0.5, 1.42, 0.62], { yaw: 0.3, pitch: -0.4 }, () => blobby(K, [0, 0, 0], [0.42, 0.44, 0.26], null, { sides: 14, rows: 9, stuff: SKIN.BARE, bump: (d) => { const top = Math.max(0, d[1]); return (1 - top * 0.42 * Math.exp(-((d[0] * 5) ** 2)) + top * 0.14) * (d[1] < 0 ? 1 + d[1] * d[1] * 0.16 - Math.abs(d[0]) * -d[1] * 0.3 : 1); }, paint: (i, j, p) => tone(T.red, 0.44 + (p[1] > 0.1 ? 0.24 : 0) + (p[0] < -0.12 ? 0.12 : 0)) }));
    // The feather lies across it, lighter than it is.
    const [p0, f] = [[-0.1, 1.24, 0.1], unit([1, 0.95, 0.1])];
    const up = unit(cross(f, Z));
    const n = 14;
    const q = (t) => go(go(p0, f, t * 2), up, -Math.sin(t * Math.PI) * 0.2);
    K.line(times(8, (k) => q(k / 7)), (t) => 0.028 * (1 - t * 0.7), tone(T.ivory, 0.5), { sides: 4, stuff: SKIN.BARE, ends: false });
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
      const [t0, t1] = [0.16 + (k / n) * 0.8, 0.16 + ((k + 0.94) / n) * 0.8];
      const w = (t) => 0.38 * Math.sin(Math.min(1, (t - 0.1) * 1.1) * Math.PI) ** 0.6 * (hash3(k, s + 1, 1, 102) > 0.85 ? 0.8 : 1);
      const e = (t, r) => go(go(q(t), up, r * s), f, r * 0.7);
      const c = tone(T.ivory, 0.66 + (k % 2) * 0.1 + (s > 0 ? 0.12 : 0));
      const put = (d) => [q(t0), q(t1), e(t1, w(t1)), e(t0, w(t0))].map((v, i) => go(v, Z, d * (i > 1 ? 3 : 1)));
      K.of(SKIN.CLOTH).face(put(0.004), Z, c, { rims: [0, 0, 1, 0] });
      K.face(put(-0.004), [0, 0, -1], shade(c, 0.8));
    }
    K.of();
  }
  return pieces(K, G);
}
/** The Sting: a leg run in from the wall and set down on its claw, 5.8 m long and 1.4 wide, a sill under it. Its foot is at +z. */
export function buildLeg(P) {
  P = lookOf(P);
  const [K, G] = bench(101);
  const c = (l) => tone(P.trim, l);
  const S = madeOf(P.trim);
  // The sill it stands over, slots of light down both sides.
  loft(K, [rect(1.24, 5.5, 0, 0.08, 0, -0.15), rect(1.24, 5.5, 0.6, 0.08, 0, -0.15), rect(1.08, 5.34, 0.7, 0.08, 0, -0.15)], (r) => tone(P.stone, [0.4, 0.64][r]), { stuff: builtOf(P.stone), end: tone(P.stone, 0.5) });
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
    const z = -2.6 + k * 0.8;
    G.face([[s * 0.626, 0.32, z - 0.2], [s * 0.626, 0.32, z + 0.2], [s * 0.626, 0.46, z + 0.2], [s * 0.626, 0.46, z - 0.2]], [s, 0, 0], P.glow[1]);
    for (const y of [0.29, 0.49]) K.bar([s * 0.63, y, z - 0.24], [s * 0.63, y, z + 0.24], 0.05, 0.05, c(0.5), { up: UP, stuff: S, skip: s > 0 ? 'nfd' : 'nfb' });
  }
  // Three lengths of shell, each lapped in rings, a keel down its back and light between the plates.
  const joint = [[3.4, -2.9], [4.9, -1.2], [3.3, 0.9], [1.2, 2]].map(([y, z]) => [0, y, z]);
  for (let i = 0; i < 3; i++) {
    const [p, q] = [joint[i], joint[i + 1]];
    const r = 0.52 - i * 0.07;
    const f = unit(sub(q, p));
    const up = unit(cross(f, [1, 0, 0]).map((v) => (cross(f, [1, 0, 0])[1] > 0 ? v : -v)));
    const parts = 4;
    for (let k = 0; k < parts; k++) {
      const [a, b] = [(k + 0.04) / parts, (k + 1.12) / parts];
      const swell = (t) => 0.8 + 0.24 * Math.sin((0.1 + t * 0.8) * Math.PI);
      limb(K, [a, a + 0.03, (a + b) / 2, b - 0.03, Math.min(1, b)].map((t) => lerp3(p, q, t)), (t, w) => r * swell(a + (b - a) * t) * [0.82, 1, 1, 0.97, 0.84][Math.round(t * 4)] * (Math.cos(w) > 0.9 ? 1.2 : Math.abs(Math.cos(w)) > 0.6 ? 1.02 : 0.9), null, { sides: 10, up, stuff: SKIN.BRASS, paint: (t, w) => tone(T.ink, (t > 0.8 ? 0.8 : 0.42) + Math.cos(w) * 0.24) });
      if (k) for (const s of [-1, 1]) { const m = lerp3(p, q, (k + 0.02) / parts); const R = r * swell(k / parts); G.orb(go([s * R * 0.94, m[1], m[2]], up, -0.02), [0.06, 0.1, 0.1], P.glow[2], { rows: 3, sides: 6 }); }
    }
    // A ball of iron at the joint, a spine on it.
    const R = 0.52 - i * 0.07;
    K.turn(q, 'x', [[0, -R * 0.98], [R * 0.56, -R * 0.94, T.iron[2]], [R * 0.66, -R * 0.8, T.iron[1]], [R, -R * 0.4, T.iron[2]], [R, R * 0.4, T.iron[3]], [R * 0.66, R * 0.8, T.iron[2]], [R * 0.56, R * 0.94, T.iron[1]], [0, R * 0.98, T.iron[3]]], { sides: 14, stuff: SKIN.IRON });
    limb(K, [[0, q[1] + R * 0.8, q[2] - 0.04], [0, q[1] + R + 0.26, q[2] - 0.12], [0, q[1] + R + 0.46, q[2] - 0.3]], (t) => 0.15 * (1 - t * 0.94), null, { sides: 6, stuff: S, paint: (t) => c(0.4 + t * 0.4) });
  }
  // Its foot: a claw in two, the long one curved under.
  limb(K, [[0, 1.2, 2], [0, 0.94, 2.36], [0, 0.56, 2.66], [0, 0.2, 2.78], [0, 0, 2.7]], (t, w) => 0.25 * (1 - t * 0.9) * (Math.cos(w) > 0.8 ? 1.2 : 1), null, { sides: 7, stuff: SKIN.IRON, paint: (t, w) => tone(T.iron, 0.8 - t * 0.6 + Math.cos(w) * 0.12) });
  limb(K, [[0, 1.05, 2], [0, 0.6, 2.24], [0, 0.24, 2.3], [0, 0, 2.2]], (t) => 0.18 * (1 - t * 0.88), null, { sides: 6, stuff: SKIN.IRON, paint: (t) => tone(T.iron, 0.5 - t * 0.36) });
  return pieces(K, G);
}
/** The Lion: a pillar of his den, claw marks down it and a mane on top. Fills 1 m. */
export function buildManePillar(seed) {
  const [K, G] = bench(102 + seed);
  const o = [0, 0, 0];
  const at = round(o, 'y');
  hewn(K, o, T.red, [[1, 0], [1, 0.22, 0.4], [0.94, 0.3, 0.6], [0.8, 0.31, 0.5]], 12, { smooth: false });
  turned(K, o, T.gold, [[0.86, 0.3], [0.9, 0.36, 0.4], [0.84, 0.46, 0.7], [0.66, 0.5, 0.6]], 20);
  // The shaft is a trunk, squared and polished: long staves with gilt hoops.
  const n = 14;
  K.turn(o, 'y', [[0.62, 0.48], [0.62, 0.7, T.wood[3]], [0.6, 2, T.wood[3]], [0.6, 3.5, T.wood[3]], [0.62, 4.1, T.wood[3]]], { sides: n, stuff: SKIN.WOOD, grain: 'along', staves: true });
  for (const [y, h] of [[0.7, 0.2], [3.48, 0.24]]) turned(K, o, T.gold, [[0.62, y], [0.67, y + 0.03, 0.4], [0.67, y + h - 0.03, 0.6], [0.62, y + h, 0.76]], n);
  for (let k = 0; k < 8; k++) rivets(K, [at((k / 8) * TAU, 0.66, 3.6)], at((k / 8) * TAU, 1), 0.05, T.gold[4], { sides: 4 });
  // Four strokes of a paw down the side that shows, splinters standing at the foot of each.
  const y0 = 1.2 + seed * 0.3;
  for (let k = 0; k < 4; k++) {
    const a0 = 1.18 + k * 0.24 + hash3(k, seed, 1, 103) * 0.05;
    const long = 1.1 + (k % 3 ? 0.36 : 0) + hash3(k, seed, 2, 103) * 0.2;
    const lane = (w, d, col, S, stuff) => { S.next().of(stuff); for (let i = 0; i < 6; i++) { const [s, t] = [i / 6, (i + 1) / 6]; const e = (q) => (w * Math.sin(Math.min(1, q * 1.2 + 0.08) * Math.PI) ** 0.5) / 0.6; const p = (q, side) => at(a0 - (q - 0.5) * 0.34 + side * (q > 0.98 || q < 0.02 ? 0 : e(q)), 0.613 + d, y0 + long * (1 - q) + (3 - k) * 0.07); S.face([p(s, -1), p(s, 1), p(t, 1), p(t, -1)], at(a0, 1), col); } S.of(); };
    lane(0.05, 0.003, T.wood[4], K, SKIN.WOOD);
    lane(0.028, 0.008, T.wood[0], K, SKIN.DARK);
  }
  // The mane: three rings of curling flame in gilt and brass, the sun in a cage over them.
  for (const [y, R, m, ramp, h] of [[3.98, 1.02, 13, T.brass, 0.62], [4.3, 0.9, 11, T.gold, 0.6], [4.62, 0.72, 9, T.gold, 0.56]]) {
    turned(K, o, ramp, [[0.6, y], [R * 0.8, y + 0.06, 0.34], [R * 0.78, y + 0.3, 0.5], [0.4, y + 0.4, 0.4]], m * 2);
    for (let k = 0; k < m; k++) {
      const a = ((k + (y > 4.2 && y < 4.5 ? 0.5 : 0)) / m) * TAU;
      const w = (TAU / m) * 0.56;
      const curl = 0.16;
      const p = (e, r, q) => at(a + e, r, y + q);
      const rows = [[p(-w, R * 0.72, 0), p(0, R * 0.88, -0.05), p(w, R * 0.72, 0)], [p(-w * 0.9 + curl * 0.3, R * 0.88, h * 0.34), p(curl * 0.3, R * 1.03, h * 0.28), p(w * 0.9 + curl * 0.3, R * 0.88, h * 0.34)], [p(-w * 0.45 + curl, R * 0.9, h * 0.68), p(curl, R * 0.99, h * 0.66), p(w * 0.45 + curl, R * 0.9, h * 0.68)]];
      const tip = p(curl * 2, R * 0.98, h);
      K.next().of(SKIN.BRASS);
      for (let i = 0; i < 2; i++) for (const s of [0, 1]) K.face([rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i + 1][s]], at(a + (s ? 0.5 : -0.5), 1), tone(ramp, (s ? 0.62 : 0.44) + i * 0.1), { rims: [0, s, 0, 1 - s] });
      for (const s of [0, 1]) K.face([rows[2][s], rows[2][s + 1], tip], at(a + (s ? 0.5 : -0.5), 1), tone(ramp, s ? 0.86 : 0.7));
      K.face([rows[1][0], rows[1][2], rows[2][2], tip, rows[2][0]], at(a + Math.PI, 1), tone(ramp, 0.3));
      K.of();
    }
  }
  const s0 = [0, 5.32, 0];
  G.orb(s0, 0.36, L.sun[2], { rows: 6, sides: 12 });
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; const u = [Math.cos(a), 0, Math.sin(a)]; K.line(times(15, (i) => { const q = (i / 14) * TAU; return go(go(s0, u, Math.cos(q) * 0.45), UP, Math.sin(q) * 0.45); }), 0.032, T.gold[3], { sides: 4, stuff: SKIN.BRASS, ends: false }); }
  hoop(K, s0, 'y', 0.46, 0.07, 0.09, T.gold, { sides: 18, back: true });
  turned(K, [0, 0, 0], T.gold, [[0.3, 4.98], [0.2, 5, 0.5]], 8);
  return pieces(K, G);
}
/** An arrow from its nock `a` to where its head is, `b`: three vanes, one of them the other way about in colour. */
function arrow(K, a, b, vane, r = 0.028) {
  const f = unit(sub(b, a));
  const u = unit(cross(f, Math.abs(f[1]) > 0.9 ? Z : UP));
  const v = cross(f, u);
  K.rod(a, b, r, T.wood[4], { sides: 4, stuff: SKIN.WOOD, ends: 'a' });
  for (let k = 0; k < 3; k++) {
    const q = (k / 3) * TAU + 0.5;
    const d = go(go([0, 0, 0], u, Math.cos(q)), v, Math.sin(q));
    const n = cross(f, d);
    const P = [go(a, f, 0.04), go(go(a, f, 0), d, 0.13), go(go(a, f, 0.3), d, 0.13), go(a, f, 0.42)];
    for (const s of [-1, 1]) K.of(SKIN.CLOTH).face(P.map((p) => go(p, n, s * 0.004)), go([0, 0, 0], n, s), k ? vane : T.red[3], { rims: [0, 1, 0, 0] });
  }
  K.of();
}
/** A sheet of paper on a table, `w` by `d`, turned by `yaw`, one corner curled, his writing on it. */
function paper(K, x, y, z, w, d, yaw, seed, color = tone(T.ivory, 0.8)) {
  K.in([x, y, z], yaw, () => {
    const c = 0.24 * Math.min(w, d);
    const [a, b] = [w / 2, d / 2];
    K.next().of(SKIN.CLOTH);
    K.face([[-a, 0.006, -b], [a, 0.006, -b], [a, 0.006, b - c], [a - c, 0.006, b], [-a, 0.006, b]], UP, color, { rims: [0, 0, 0, 0, 0] });
    K.face([[a, 0.006, b - c], [a - c, 0.006, b], [a - c * 0.7, 0.07, b - c * 0.7]], [-1, 1, -1], shade(color, 0.86), { rims: [0, 0, 0] });
    K.of();
    const n = Math.max(2, Math.floor(d / 0.13) - 1);
    for (let k = 0; k < n; k++) { const q = -b + 0.1 + k * 0.13; const e = a - 0.06 - hash3(k, seed, 1, 9) * w * 0.4; if (hash3(k, seed, 2, 9) > 0.14) K.face([[-a + 0.06, 0.011, q], [Math.min(e, k > n - 3 ? a - c : e), 0.011, q], [Math.min(e, k > n - 3 ? a - c : e), 0.011, q + 0.035], [-a + 0.06, 0.011, q + 0.035]], UP, T.blued[1], { stuff: SKIN.BARE }); }
  });
}

/** The Wright: a bench, 5.2 m by 2.2, with one of the five things he has not finished on it. */
export function buildWorkbench(seed) {
  const [K, G] = bench(110 + seed);
  const W = { stuff: SKIN.WOOD };
  // Five planks for a top, pegged into breadboard ends; square legs, a rail between them, a shelf.
  for (let i = 0; i < 5; i++) { const z = -1.1 + i * 0.44; const h = hash3(i, seed, 1, 3); K.box(-2.42, 0.9, z + 0.006, 2.42, 1.04 - h * 0.012, z + 0.434, tone(T.wood, 0.56 + h * 0.2), { ...W, grain: 'x', skip: 'bd' }); }
  for (const s of [-1, 1]) K.box(s * 2.51 - 0.09, 0.88, -1.1, s * 2.51 + 0.09, 1.045, 1.1, tone(T.wood, 0.7), { ...W, grain: 'z', skip: '' });
  for (const [x, z] of [[-2.3, -0.8], [2.3, -0.8], [-2.3, 0.8], [2.3, 0.8]]) loft(K, [rect(0.32, 0.32, 0, 0.04, x, z), rect(0.32, 0.32, 0.9, 0.04, x, z)], tone(T.wood, 0.36), { ...W, ends: '' });
  K.box(-2.14, 0.2, -0.8, 2.14, 0.28, 0.72, tone(T.wood, 0.42), { ...W, grain: 'x' });
  K.box(-2.14, 0.7, 0.72, 2.14, 0.88, 0.8, tone(T.wood, 0.46), { ...W, skip: 'fbd' });
  // A chest of drawers under one end, one of them left out.
  K.box(-2.12, 0.28, -0.7, -0.7, 0.88, 0.82, tone(T.wood, 0.46), { ...W, skip: 'nf' });
  for (const [i, x] of [[0, -1.77], [1, -1.05]]) for (const j of [0, 1]) {
    const [y, z] = [0.32 + j * 0.27, i && j ? 1 : 0.85];
    K.box(x - 0.32, y, 0.78, x + 0.32, y + 0.24, z, tone(T.wood, 0.66), { ...W, grain: 'x', skip: z > 0.9 ? 'a' : 'an' });
    K.turn([x, y + 0.12, z], 'z', [[0.02, 0], [0.045, 0.03, T.brass[3]], [0, 0.06, T.brass[4]]], { sides: 6, stuff: SKIN.BRASS });
  }
  // Paper everywhere, a pot of pens, a plane, and a lamp to see by.
  paper(K, -1.9, 1.045, -0.2, 0.78, 1, 0.12, 1);
  paper(K, -1.02, 1.045, 0.52, 0.58, 0.78, -0.2, 2);
  paper(K, 1.76, 1.045, 0.42, 0.7, 0.8, 0.24, 3);
  K.turn([-2.2, 1.04, 0.82], 'y', [[0.1, 0], [0.11, 0.22, T.blued[3]], [0.08, 0.23, T.blued[4]], [0, 0.12, T.ink[0]]], { sides: 8, stuff: SKIN.CLAY });
  for (let k = 0; k < 3; k++) K.rod([-2.2 + (k - 1) * 0.03, 1.12, 0.82], [-2.2 + (k - 1) * 0.12, 1.48, 0.78 + (k % 2) * 0.1], 0.013, k === 1 ? T.ivory[3] : T.wood[4], { sides: 3, stuff: SKIN.WOOD, ends: 'b' });
  lampHead(K, G, [2.2, 1.2, -0.66], 0.22, 0.48, HOUSE_LOOK[0], { hat: 0.84 });
  UNFINISHED[seed % 5](K, G);
  return pieces(K, G);
}
const UNFINISHED = [
  // A sky no bigger than a cartwheel.
  (K, G) => {
    const c = [0.2, 2.2, -0.1];
    turned(K, [c[0], 1.04, c[2]], T.brass, [[0.42, 0], [0.42, 0.05, 0.4], [0.34, 0.1, 0.6], [0.14, 0.16, 0.5], [0.08, 0.3, 0.5], [0.13, 0.38, 0.7], [0.07, 0.44, 0.5], [0.05, 0.7, 0.6]], 14);
    const way = [['y', 0.94, T.brass, 0], ['x', 0.9, T.gold, 0], ['z', 0.8, T.steel, 0]];
    for (const [axis, R, ramp] of way) K.turn(c, axis, [[R + 0.05, -0.04], [R + 0.05, 0.04, tone(ramp, 0.6)], [R - 0.05, 0.04, tone(ramp, 0.76)], [R - 0.05, -0.04, tone(ramp, 0.36)], [R + 0.05, -0.04, tone(ramp, 0.44)]], { sides: 26, stuff: madeOf(ramp) });
    ticks(K, c, 'y', 0.045, 0.91, 0.975, 36, T.brass[0], { w: 0.03, every: 3 });
    G.orb(c, 0.27, L.sun[2], { rows: 6, sides: 12 });
    for (const [a, r, q, col] of [[0.7, 0.5, 0.075, T.red[3]], [2.6, 0.62, 0.1, T.blued[3]], [4.4, 0.44, 0.055, T.ivory[3]]]) { const p = [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r]; K.of(SKIN.BARE).orb(p, q, col, { rows: 5, sides: 8 }); K.rod(c, p, 0.012, T.brass[2], { sides: 3, stuff: SKIN.BRASS, ends: '' }); }
    K.of();
  },
  // A train of wheels laid out to see if they agree.
  (K) => {
    const D = 1.04;
    for (const [x, z, R, y, ramp, n, m] of [[-0.1, -0.3, 0.7, 0.1, T.brass, 18, 5], [0.9, 0.2, 0.46, 0.1, T.copper, 12, 4], [0, -0.2, 0.42, 0.31, T.gold, 14, 4], [0.86, 0.24, 0.28, 0.31, T.steel, 10, 3]]) gear(K, [x, D + y, z], n, { R, t: 0.15, deep: 0.1, spokes: m, plain: true, ramp, rim: 0.24, hub: 0.24 });
    K.rod([0.3, D + 0.03, 0.72], [0.9, D + 0.03, 0.86], 0.03, T.steel[3], { sides: 5, stuff: SKIN.BRASS });
    rivets(K, times(6, (k) => [-0.76 + hash3(k, 1, 1, 111) * 0.4, D, 0.5 + hash3(k, 2, 1, 111) * 0.4]), UP, 0.035, T.brass[3], { sides: 5 });
  },
  // A world, half of it painted.
  (K) => {
    const c = [0.2, 1.9, -0.1];
    const land = (p) => vnoise(p[0] * 3.4 + 4, p[1] * 3.2 + p[2] * 2, 4);
    const at = (i, j) => { const [a, b] = [(i / 24) * TAU, (j / 14) * Math.PI]; return [c[0] + Math.cos(a) * Math.sin(b) * 0.74, c[1] - Math.cos(b) * 0.74, c[2] + Math.sin(a) * Math.sin(b) * 0.74]; };
    shell(K, 24, 14, at, null, { stuff: SKIN.BARE, wrap: true, smooth: 1, paint: (i, j, p) => (p[0] < c[0] + Math.sin(p[1] * 9) * 0.06 ? tone(T.ivory, 0.7) : land(p) > 0.6 ? tone(T.green, 0.6) : tone(T.blued, 0.5)) });
    K.turn(c, 'z', [[0.86, -0.04], [0.9, 0, T.brass[2]], [0.86, 0.04, T.brass[3]], [0.8, 0.04, T.brass[4]], [0.8, -0.04, T.brass[1]], [0.86, -0.04, T.brass[2]]], { sides: 26, stuff: SKIN.BRASS });
    turned(K, [c[0], 1.04, c[2]], T.brass, [[0.34, 0], [0.32, 0.03, 0.5], [0.08, 0.06, 0.6]], 12);
    for (const [x, z, col] of [[1.2, 0.3, T.green], [1.5, 0.3, T.blued], [1.36, -0.1, T.red]]) { K.turn([x, 1.04, z], 'y', [[0.12, 0], [0.12, 0.2, T.ivory[2]], [0.13, 0.24, T.ivory[4]], [0.1, 0.24, T.ivory[3]], [0.1, 0.2, col[2]], [0, 0.2, col[2]]], { sides: 9, stuff: SKIN.CLAY }); K.line([[x + 0.12, 1.1, z], [x + 0.14, 1.16, z + 0.02], [x + 0.12, 1.22, z]], 0.012, col[3], { sides: 3, stuff: SKIN.BARE, ends: false }); }
    K.rod([1.02, 1.07, 0.62], [1.36, 1.07, 0.72], [0.018, 0.012], T.wood[4], { sides: 4, stuff: SKIN.WOOD });
    K.rod([1.36, 1.07, 0.72], [1.45, 1.07, 0.745], [0.024, 0.008], T.blued[2], { sides: 4, stuff: SKIN.BARE });
  },
  // One wing.
  (K) => {
    const o = [-1.05, 1.16, -0.12];
    const spine = times(8, (k) => { const t = k / 7; return [o[0] + t * 1.5, o[1] + 0.5 + t * 1.42 - Math.sin(t * Math.PI) * 0.1, o[2] - t * 0.1]; });
    K.line(spine, (t) => 0.075 - t * 0.04, T.steel[3], { sides: 6, stuff: SKIN.BRASS });
    for (let k = 0; k < 11; k++) {
      // Feathers of beaten brass, the longest at the tip, riveted along the arm.
      const t = k / 10;
      const p = [o[0] + 0.06 + t * 1.42, o[1] + 0.5 + t * 1.36 - Math.sin(t * Math.PI) * 0.1, o[2] + 0.05 - t * 0.1 + (k % 2) * 0.02];
      const a = -1.35 + t * 1.5;
      const len = 0.7 + t * 0.66;
      const f = [Math.cos(a), Math.sin(a), -0.06];
      const s = [-Math.sin(a), Math.cos(a), 0];
      const q = (l, w) => go(go(p, f, l * len), s, w);
      const col = k % 2 ? T.brass : T.gold;
      K.next().of(SKIN.BRASS);
      for (const side of [-1, 1]) K.face([q(0, 0), q(0.1, side * 0.09), q(0.8, side * 0.12), q(1, side * 0.03), q(1.02, 0)].map((v, i) => (i % 4 ? go(v, Z, -0.03) : v)), [s[0] * side * 0.4, s[1] * side * 0.4, 1], tone(col, side > 0 ? 0.66 : 0.46), { rims: [0, 1, 1, 0, 0] });
      K.face([q(0, 0), q(0.1, 0.09), q(0.8, 0.12), q(1.02, 0), q(0.8, -0.12), q(0.1, -0.09)].map((v) => go(v, Z, -0.035)), [0, 0, -1], tone(col, 0.3));
      K.of();
    }
    rivets(K, spine.slice(0, 7).map((p) => go(p, Z, 0.06)), Z, 0.035, T.steel[4], { stuff: SKIN.BRASS, sides: 4 });
    // It stands in a clamp.
    K.box(-1.24, 1.04, -0.34, -0.84, 1.3, 0.14, T.iron[2], { stuff: SKIN.IRON });
    turned(K, [-1.04, 1.3, -0.1], T.iron, [[0.12, 0], [0.12, 0.4, 0.6], [0.05, 0.44, 0.8]], 7);
  },
  // A lathe, and the pegs that came off it.
  (K) => {
    K.box(-0.5, 1.04, -0.66, 1.06, 1.22, -0.14, T.iron[2], { stuff: SKIN.IRON });
    for (const z of [-0.56, -0.24]) K.box(-0.46, 1.22, z - 0.04, 1.02, 1.27, z + 0.04, T.steel[3], { stuff: SKIN.BRASS, skip: 'n' });
    loft(K, [rect(0.36, 0.46, 1.22, 0.04, -0.3, -0.4), rect(0.36, 0.46, 1.62, 0.04, -0.3, -0.4), rect(0.24, 0.3, 1.8, 0.04, -0.3, -0.4)], T.iron[3], { stuff: SKIN.IRON });
    loft(K, [rect(0.24, 0.36, 1.22, 0.04, 0.86, -0.4), rect(0.24, 0.36, 1.5, 0.04, 0.86, -0.4), rect(0.18, 0.2, 1.72, 0.04, 0.86, -0.4)], T.iron[3], { stuff: SKIN.IRON });
    K.turn([0, 1.58, -0.4], 'x', [[0.08, -0.12], [0.2, -0.1, T.brass[2]], [0.2, 0, T.brass[3]], [0.09, 0.02, T.brass[3]]], { sides: 14, stuff: SKIN.BRASS });
    K.turn([0, 1.58, -0.4], 'x', [[0.075, 0.02], [0.075, 0.16, T.ivory[2]], [0.13, 0.2, T.ivory[3]], [0.06, 0.28, T.ivory[2]], [0.06, 0.46, T.ivory[3]], [0.12, 0.52, T.ivory[3]], [0.05, 0.6, T.ivory[2]], [0.02, 0.76, T.ivory[2]]], { sides: 9, stuff: SKIN.WOOD });
    // Its driving wheel, and the crank for it.
    K.turn([-0.56, 1.58, -0.4], 'x', [[0, -0.06], [0.4, -0.05, T.brass[1]], [0.44, -0.04, T.brass[2]], [0.44, 0.04, T.brass[3]], [0.36, 0.04, T.brass[2]], [0.34, 0.01, T.brass[1]], [0, 0.01, T.brass[2]]], { sides: 18, stuff: SKIN.BRASS });
    K.rod([-0.62, 1.58, -0.4], [-0.68, 1.84, -0.4], 0.03, T.steel[3], { sides: 5, stuff: SKIN.BRASS });
    K.rod([-0.68, 1.84, -0.4], [-0.9, 1.84, -0.4], [0.035, 0.05], T.wood[3], { sides: 7, stuff: SKIN.WOOD });
    for (let i = 0; i < 4; i++) K.in([-0.1 + i * 0.32, 1.1, 0.34 + (i % 2) * 0.1], 0.2 - i * 0.16, () => K.turn([0, 0, 0], 'z', [[0, -0.02], [0.05, 0, T.ivory[3]], [0.05, 0.1, T.ivory[2]], [0.08, 0.14, T.ivory[3]], [0.045, 0.2, T.ivory[2]], [0.06, 0.44, T.ivory[3]], [0.03, 0.56, T.ivory[2]], [0, 0.58, T.ivory[3]]], { sides: 7, stuff: SKIN.WOOD }));
    for (let i = 0; i < 4; i++) { const [x, z] = [hash3(i, 1, 2, 112) * 1.3 - 0.4, -0.06 + hash3(i, 2, 2, 112) * 0.3]; K.of(SKIN.WOOD).face([[x, 1.05, z], [x + 0.08, 1.07, z + 0.02], [x + 0.06, 1.09, z + 0.07], [x + 0.01, 1.06, z + 0.06]], UP, T.ivory[3]); }
    K.of();
  },
];

/** The Sun Engine: a pylon for House `k`, its sign on it and a burning glass on top. Fills 1.6 m. */
export function buildSunPylon(k, P) {
  P = lookOf(P);
  const [K, G] = bench(120 + k);
  const o = [0, 0, 0];
  const g = (l) => tone(T.gold, l);
  hewn(K, o, T.night, [[1.6, 0], [1.6, 0.28, 0.4], [1.5, 0.4, 0.6], [1.4, 0.41, 0.5]], 24);
  turned(K, o, T.gold, [[1.46, 0.4], [1.5, 0.46, 0.4], [1.46, 0.56, 0.7], [1.3, 0.6, 0.6], [0.9, 0.6, 0.4]], 24);
  // The shaft: a foot, four faces of the House's stone leaning in, an angle of gilt up each edge.
  const face = (h) => 1.16 - h * 0.075;
  const sq = (y, w) => ngon(4, w * Math.SQRT2, y, { spin: 0.5 });
  loft(K, [sq(0.58, 1.14), sq(0.72, 1.14), sq(0.8, 1.08)], (r) => g([0.44, 0.7][r]), { stuff: SKIN.BRASS, ends: '' });
  for (let q = 0; q < 4; q++) K.in(o, (q * TAU) / 4, () => {
    const at = (x, y, d = 0) => [x, y, face(y) - 0.05 + d];
    const n = [0, 0.075, 1];
    K.of(builtOf(P.stone), 'x');
    for (let r = 0; r < 5; r++) {
      const [y0, y1] = [0.8 + r * 0.96, 0.8 + (r + 1) * 0.96];
      if (q % 2 === 0 && (r === 1 || r === 2)) { for (const s of [-1, 1]) K.next().face([at(s * 0.76, y0), at(s * face(y0) * 0.98, y0), at(s * face(y1) * 0.98, y1), at(s * 0.76, y1)], n, tone(P.stone, 0.46), { rims: [-1, 0, -1, 0] }); continue; }
      const cut = (r % 2 ? 0.24 : -0.3) * (q % 2 ? 1 : -1);
      for (const [a, b, c, d] of [[-face(y0), cut, cut, -face(y1)], [cut, face(y0), face(y1), cut]]) K.next().face([at(a, y0), at(b, y0), at(c, y1), at(d, y1)], n, tone(P.stone, 0.4 + hash3(r, q, k + (a < cut ? 1 : 2), 120) * 0.2), { rims: [-1, -1, -1, -1] });
    }
    K.of(SKIN.BRASS, 'y');
    for (const s of [-1, 1]) {
      const [y0, y1] = [0.78, 5.62];
      K.next().face([at(s * (face(y0) - 0.24), y0, 0.05), at(s * face(y0), y0, 0.05), at(s * face(y1), y1, 0.05), at(s * (face(y1) - 0.2), y1, 0.05)], n, g(0.56), { rims: s > 0 ? [0, 0, 0, 1] : [0, 0, 0, 1] });
      K.face([at(s * (face(y0) - 0.24), y0, 0.05), at(s * (face(y1) - 0.2), y1, 0.05), at(s * (face(y1) - 0.2), y1), at(s * (face(y0) - 0.24), y0)], [-s, 0, 0], g(0.3));
      rivets(K, [1.3, 2.6, 3.9, 5.2].map((y) => at(s * (face(y) - 0.11), y, 0.05)), n, 0.045, g(0.86), { sides: 4 });
    }
    K.of();
    // A slot of its light near the top.
    framed(K, oblong(0.52, 0.26, 4.72), [[0, face(4.72) - 0.06, g(0.5)], [0, face(4.72) + 0.02, g(0.5)], [0.05, face(4.72) + 0.04, g(0.8)], [0.09, face(4.72) - 0.03, g(0.3)]]);
    G.in(o, (q * TAU) / 4, () => [[-0.43, -0.16, 2], [-0.16, 0.16, 3], [0.16, 0.43, 2]].forEach(([a, b, l]) => G.face([[a, 4.55, face(4.72) - 0.03], [b, 4.55, face(4.72) - 0.03], [b, 4.89, face(4.72) - 0.03], [a, 4.89, face(4.72) - 0.03]], Z, P.glow[l])));
  });
  for (const s of [1, -1]) both(K, G, [0, 2.6, s * 0.9], { yaw: s > 0 ? 0 : Math.PI, pitch: 0 }, () => medal(K, G, k, { ...P, trim: T.gold }, 1.06, 0.3));
  loft(K, [sq(5.58, 0.76), sq(5.66, 1), sq(5.8, 1), sq(5.88, 0.92)], (r) => g([0.34, 0.6, 0.76][r]), { stuff: SKIN.BRASS, end: g(0.5) });
  // The burning glass, in four horns of gilt.
  for (let q = 0; q < 4; q++) { const a = ((q + 0.5) / 4) * TAU; const p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; limb(K, [p(0.96, 5.84), p(1, 6.2), p(0.86, 6.66), p(0.6, 7.06), p(0.3, 7.36)], (t) => 0.14 * (1 - t * 0.8), null, { sides: 6, stuff: SKIN.BRASS, paint: (t) => g(0.44 + t * 0.4) }); }
  turned(K, o, T.gold, [[0.5, 5.86], [0.5, 5.94, 0.5], [0.34, 6.02, 0.7], [0.3, 6.04, 0.4]], 12);
  shell(G, 14, 8, (i, j) => { const [a, b] = [(i / 14) * TAU, (j / 8) * Math.PI]; return [Math.cos(a) * Math.sin(b) * 0.6, 6.5 - Math.cos(b) * 0.56, Math.sin(a) * Math.sin(b) * 0.6]; }, null, { stuff: SKIN.BARE, wrap: true, paint: (i, j) => tone(L.sun, 0.34 + (j / 8) * 0.5 + (hash3(i % 14, j, k, 121) - 0.5) * 0.24) });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the great piece of each House ------------------------------------------------------------ */

/** A step of stone or metal with its upper edge struck off: from x0 to x1, y0 to y1, z0 to z1. */
const step = (K, [x0, x1], [y0, y1], [z0, z1], ramp, l, stuff = builtOf(ramp), by = 0.05) => {
  const at = (e, y) => [[x0 + e, y, z0], [x1 - e, y, z0], [x1 - e, y, z1 - e], [x0 + e, y, z1 - e]];
  loft(K, [at(0, y0), at(0, y1 - by), at(by, y1)], (r) => tone(ramp, l + r * 0.2), { stuff, end: tone(ramp, l + 0.06) });
};
const lie = (z) => (x, y, d = 0) => [x, y, z + d];

/** What stands against the north wall of House `k`, up to 5 m wide and 6 high, its back at z -1. */
export const GREAT = [
  // The Lantern: the one she lights the others from, between a moth's wings.
  (P) => {
    const [K, G] = bench(130);
    const S = madeOf(P.trim);
    step(K, [-2.2, 2.2], [0, 0.4], [-1, 1.1], P.stone, 0.36);
    step(K, [-1.6, 1.6], [0.4, 0.8], [-1, 0.9], P.stone, 0.5);
    step(K, [-1.7, 1.7], [0.8, 0.94], [-1, 1], P.trim, 0.5, S, 0.04);
    // Two wings to a side, dusted, an eye on each, their edges ivory and torn a little.
    const wing = (c, rx, ry, turn, n, s) => times(n, (k) => { const a = (k / n) * TAU; const r = 1 - 0.1 * Math.abs(Math.sin(a * 5)) - (hash3(k, n, 1, 131) > 0.8 ? 0.06 : 0); const [x, y] = [Math.cos(a) * rx * r, Math.sin(a) * ry * r]; return [s * (c[0] + x * Math.cos(turn) - y * Math.sin(turn)), c[1] + x * Math.sin(turn) + y * Math.cos(turn)]; });
    for (const s of [-1, 1]) for (const [c, rx, ry, turn, z, eye] of [[[1.55, 4.55], 1.56, 1.12, 0.62, -0.62, [1.95, 4.8]], [[1.25, 2.55], 1.2, 0.86, -0.5, -0.78, [1.5, 2.42]]]) {
      const put = lie(z);
      const cut = (f) => wing(c, rx * f, ry * f, turn, 28, s);
      sawn(K, cut(1), put, 0, 0.09, tone(T.ivory, 0.62), { stuff: SKIN.CLOTH, back: false, edge: tone(T.ivory, 0.4) });
      inlay(K, cut(0.88), (x, y) => put(x, y, 0.1), Z, tone(T.night, 0.6), { stuff: SKIN.CLOTH });
      inlay(K, cut(0.68), (x, y) => put(x, y, 0.108), Z, tone(T.blued, 0.24), { stuff: SKIN.CLOTH });
      const root = [s * 0.42, 3.5];
      for (let v = 0; v < 6; v++) { const e = cut(0.84)[(v * 2 + (s > 0 ? 0 : 0) + (c[1] > 3.4 ? 1 : 20)) % 28]; stroke(K, [root, [(root[0] + e[0]) / 2 + s * 0.06, (root[1] + e[1]) / 2 + 0.06], e], (t) => 0.05 - t * 0.03, (x, y) => put(x, y, 0.116), Z, tone(T.ivory, 0.42), { stuff: SKIN.CLOTH }); }
      const ring = (r, d, S2, col) => S2.turn([s * eye[0], eye[1], z + d], 'z', [[r, 0], [0, 0.002, col]], { sides: 16, stuff: SKIN.BARE });
      ring(0.44, 0.12, K, tone(T.ivory, 0.7)); ring(0.37, 0.126, K, T.ink[1]); ring(0.24, 0.132, G, P.glow[2]); ring(0.1, 0.138, G, P.glow[3]);
    }
    turned(K, [0, 0.92, 0], P.trim, [[1.16, 0], [1.2, 0.06, 0.4], [1.14, 0.16, 0.66], [1, 0.2, 0.6]], 18);
    lampHead(K, G, [0, 1.3, 0], 0.94, 2.4, P, { hat: 0.86 });
    // Smaller panes behind the great ones, a wick you could stand beside.
    K.turn([0, 5.36, 0], 'z', [[0.45, -0.07], [0.49, 0, tone(P.trim, 0.6)], [0.45, 0.07, tone(P.trim, 0.7)], [0.33, 0.07, tone(P.trim, 0.8)], [0.3, 0, tone(P.trim, 0.3)], [0.33, -0.07, tone(P.trim, 0.3)], [0.45, -0.07, tone(P.trim, 0.4)]], { sides: 18, stuff: S });
    for (const s of [-1, 1]) K.line([[s * 0.3, 4.86, 0.1], [s * 0.5, 5.3, 0.1], [s * 0.92, 5.66, 0.05], [s * 1.2, 5.6, 0]], (t) => 0.05 - t * 0.02, tone(P.trim, 0.6), { sides: 5, stuff: S });
    // The lamps that were lit from it last.
    for (const [x, z] of [[-1.3, 0.66], [1.34, 0.6]]) { turned(K, [x, 0.94, z], P.trim, [[0.14, 0], [0.13, 0.05, 0.5], [0.05, 0.08, 0.6]], 8); K.of(SKIN.BARE).rod([x, 1, z], [x, 1.3, z], 0.05, T.ivory[3], { sides: 7 }); shard(G, [x, 1.3, z], UP, 0.2, 0.045, P.glow, { sides: 4, bands: 1 }); }
    return pieces(K, G);
  },
  // The Bull: the furnace he is stoked at.
  (P) => {
    const [K, G] = bench(131);
    const S = madeOf(P.trim);
    const c = (l) => tone(P.trim, l);
    step(K, [-2.4, 2.4], [0, 0.5], [-1, 1.2], T.slate, 0.4);
    // Its front: riveted plates cut to an arch, the mouth in the middle of them.
    const top = (x) => 3 + Math.sqrt(Math.max(0, 4.84 - x * x)) * 0.7;
    const cols = [-2.2, -1.42, -0.7, 0, 0.7, 1.42, 2.2];
    const lip = roundPath(1.3, 1.9, { jamb: 1, n: 10, y0: 0.72 });
    K.of(S);
    for (let i = 0; i < 6; i++) {
      const [a, b] = [cols[i], cols[i + 1]];
      const mid = Math.abs(a + b) / 2 < 1.1;
      for (const [y0, y1] of mid ? [[2.5, 3.4], [3.4, 9]] : [[0.5, 1.5], [1.5, 2.6], [2.6, 9]]) {
        const [ya, yb] = [Math.min(y1, top(a)), Math.min(y1, top(b))];
        if (Math.max(ya, yb) <= y0 + 0.02) continue;
        const pts = [[a + 0.012, y0], [b - 0.012, y0], [b - 0.012, Math.max(y0 + 0.02, yb)], ...(y1 > 5 ? [[(a + b) / 2, top((a + b) / 2)]] : []), [a + 0.012, Math.max(y0 + 0.02, ya)]];
        K.next().face(pts.map(([x, y]) => [x, y, 0.62]), Z, c(0.42 + hash3(i, y0 * 10, 1, 132) * 0.2), { rims: pts.map(() => 1) });
        rivets(K, [[a + 0.12, y0 + 0.12], [b - 0.12, y0 + 0.12]].map(([x, y]) => [x, y, 0.62]), Z, 0.05, c(0.84), { stuff: S, sides: 4 });
      }
    }
    // Its back over the arch, and its sides.
    const N = 12;
    const rim = times(N + 1, (k) => { const x = 2.2 - (k / N) * 4.4; return [x, top(x)]; });
    K.next();
    for (let k = 0; k < N; k++) K.face([[...rim[k], 0.66], [...rim[k + 1], 0.66], [...rim[k + 1], -1], [...rim[k], -1]], [rim[k][0] + rim[k + 1][0], 4, 0], c(0.5), { rims: [1, 0, 0, 0] });
    for (const s of [-1, 1]) K.next().face([[s * 2.2, 0.5, -1], [s * 2.2, 0.5, 0.62], [s * 2.2, 3, 0.62], [s * 2.2, 3, -1]], [s, 0, 0], c(0.4), { rims: [0, 1, 0, 0] });
    K.of();
    framed(K, (e) => roundPath(1.44 - e, 1.9, { jamb: 1, n: 10, y0: 0.7 + e * 0.6 }), [[0, 0.6, T.iron[2]], [0, 0.78, T.iron[3]], [0.06, 0.84, T.iron[4]], [0.22, 0.8, T.iron[3]], [0.26, 0.5, T.iron[1]], [0.26, -0.2, T.iron[0]]], { stuff: SKIN.IRON });
    // The fire, whitest at the grate, and the bars before it.
    const heat = [P.glow[3], P.glow[2], P.glow[1], P.glow[0]];
    [[0.86, 1.25], [1.25, 1.65], [1.65, 2.2], [2.2, 3.09]].forEach(([y0, y1], i) => { const w = (y) => (y < 1.9 ? 1.2 : Math.sqrt(Math.max(0, 1.44 - (y - 1.9) ** 2))); const ys = i < 3 ? [y0, y1] : [2.2, 2.6, 2.9, 3.08]; G.face([...ys.map((y) => [w(y), y, -0.2]), ...ys.slice().reverse().map((y) => [-w(y), y, -0.2])], Z, heat[i]); });
    for (let k = 0; k < 9; k++) { const x = -1 + k * 0.25; shard(G, [x, 0.8, -0.02 + (k % 3) * 0.12], [(hash3(k, 1, 1, 133) - 0.5) * 0.3, 1, 0], 0.5 + hash3(k, 2, 1, 133) * 0.7, 0.13, P.glow, { sides: 4, bands: 1, seed: k }); }
    for (const x of [-0.72, -0.24, 0.24, 0.72]) K.rod([x, 0.86, 0.5], [x, 1.9 + Math.sqrt(1.44 - x * x) * 0.98, 0.5], 0.06, T.iron[2], { sides: 5, stuff: SKIN.IRON, ends: '' });
    // A brass bull's head over the door: brow, muzzle, ears, horns, and embers for eyes.
    limb(K, [[0, 4.05, 0.5], [0, 3.94, 0.86], [0, 3.6, 1], [0, 3.24, 1.1], [0, 2.96, 1.14]], (t, q) => [0.3, 0.5, 0.42, 0.29, 0.3][Math.round(t * 4)] * (Math.abs(Math.sin(q)) > 0.8 ? 1.1 : 0.9), null, { sides: 10, up: Z, stuff: SKIN.BRASS, capB: T.brass[2], paint: (t, q) => tone(T.brass, 0.46 + Math.cos(q) * 0.2) });
    K.turn([0, 2.86, 1.2], 'z', [[0.17, -0.03], [0.17, 0.03, T.gold[3]], [0.12, 0.03, T.gold[4]], [0.12, -0.03, T.gold[1]]], { sides: 12, stuff: SKIN.BRASS });
    for (const s of [-1, 1]) {
      limb(K, [[s * 0.36, 3.92, 0.76], [s * 0.86, 3.98, 0.82], [s * 1.4, 3.98, 0.88], [s * 1.86, 4.3, 0.94], [s * 2, 4.86, 0.92]], (t) => 0.22 * (1 - t * 0.92), null, { sides: 7, stuff: SKIN.BONE, paint: (t) => tone(T.ivory, 0.3 + t * 0.6) });
      limb(K, [[s * 0.42, 3.7, 0.84], [s * 0.72, 3.62, 0.86], [s * 0.96, 3.46, 0.84]], (t) => [0.08, 0.13, 0.02][Math.round(t * 2)], T.brass[2], { sides: 5, stuff: SKIN.BRASS });
      G.orb([s * 0.29, 3.62, 1.24], [0.08, 0.06, 0.05], P.glow[2], { rows: 3, sides: 6 });
      K.of(SKIN.DARK).orb([s * 0.1, 3, 1.4], [0.045, 0.06, 0.03], T.soot[0], { rows: 3, sides: 5 });
      // The stacks behind his ears.
      K.turn([s * 1.5, 0, -0.42], 'y', [[0.38, 3.5], [0.38, 4.3, T.iron[2]], [0.43, 4.34, T.brass[2]], [0.43, 4.5, T.brass[3]], [0.38, 4.54, T.iron[2]], [0.38, 5.2, T.iron[2]], [0.43, 5.24, T.brass[2]], [0.43, 5.38, T.brass[3]], [0.38, 5.42, T.iron[2]], [0.38, 5.94, T.iron[2]], [0.54, 6.14, T.iron[3]], [0.54, 6.34, T.iron[3]], [0.46, 6.36, T.iron[4]], [0.38, 6.1, T.soot[0], SKIN.DARK], [0, 6.1, T.soot[0], SKIN.DARK]], { sides: 12, stuff: SKIN.IRON });
    }
    K.of();
    return pieces(K, G);
  },
  // The Archer: what she shoots at when the sky is still.
  (P) => {
    const [K, G] = bench(132);
    for (const s of [-1, 1]) K.bar([s * 1.9, 0, 0.2], [s * 0.4, 5.7, -0.62], 0.24, 0.2, tone(T.wood, 0.6), { up: Z, stuff: SKIN.WOOD });
    K.bar([0, 0, -0.9], [0, 4.6, -0.62], 0.24, 0.2, tone(T.wood, 0.44), { up: Z, stuff: SKIN.WOOD });
    K.bar([-1.62, 0.9, 0.14], [1.62, 0.9, 0.14], 0.16, 0.18, tone(T.wood, 0.5), { up: UP, stuff: SKIN.WOOD });
    // The butt of straw rope, coiled, and the sky painted on its face: five rings of it.
    K.turn([0, 3.2, 0], 'z', [[2.1, -0.4], ...times(5, (i) => [[2.24, -0.36 + i * 0.09, 0xa08a58], [2.26, -0.32 + i * 0.09, 0xc4ac72]]).flat(), [2.18, 0.12, 0x8a744a]], { sides: 36, stuff: SKIN.STRAW });
    const rings = [[2.2, tone(T.steel, 0.76)], [1.76, tone(T.night, 0.44)], [1.32, tone(T.steel, 0.76)], [0.88, tone(T.night, 0.44)], [0.44, tone(T.steel, 0.8)]];
    rings.forEach(([r, col], i) => { const r1 = rings[i + 1]?.[0] ?? 0; K.turn([0, 3.2, 0], 'z', [[r, 0.115], [r - 0.03, 0.125, tone(P.trim, 0.3)], [r1, 0.125, col]], { sides: 36, stuff: SKIN.BARE }); });
    const on = (x, y) => [x, 3.2 + y, 0.133];
    spark(G, on, Z, 0, 0, 0.7, P.glow[3], { short: 0.5 });
    for (let k = 0; k < 24; k++) { const [a, r] = [k * 2.4 + hash3(k, 1, 1, 134), k % 2 ? 1.54 : 0.68 + (k % 4 ? 0 : 0.86)]; if (r > 0.6) spark(k % 3 ? K : G, on, Z, Math.cos(a) * r, Math.sin(a) * r, 0.07 + hash3(k, 2, 1, 134) * 0.07, k % 3 ? tone(P.trim, 0.9) : P.glow[2], { short: 0 }); }
    for (const [x, y, k] of [[0.1, 3.3, 0], [-0.2, 3, 1], [0.24, 2.9, 2], [1.7, 4.4, 3], [-1.2, 2, 4]]) {
      const [dx, dy] = [(hash3(k, 1, 2, 7) - 0.5) * 0.4, (hash3(k, 3, 2, 7) - 0.2) * 0.5];
      arrow(K, [x + dx, y + dy, 1.24], [x, y, 0.1], k % 2 ? T.blued[3] : T.ivory[3], 0.034);
    }
    return pieces(K, G);
  },
  // The Twins: a glass each, joined at the frame.
  () => {
    const [K, G] = bench(133);
    step(K, [-2.6, 2.6], [0, 0.5], [-1, 0.8], T.night, 0.44);
    step(K, [-2.7, 2.7], [0.5, 0.66], [-1, 0.86], T.gold, 0.5, SKIN.BRASS, 0.04);
    for (const s of [-1, 1]) {
      const [M, glow, deep] = s < 0 ? [T.gold, L.sun, T.ivory] : [T.steel, L.star, T.night];
      const m = (l) => tone(M, l);
      const c = s * 1.32;
      const oval = (r, n = 40) => times(n, (k) => { const a = (k / n) * TAU; return [c + Math.cos(a) * r, 3 + (Math.sin(a) * r) / 0.54]; });
      framed(K, (e) => oval(1.24 - e), [[0, -0.7, m(0.4)], [0, -0.16, m(0.5)], [0.05, -0.1, m(0.8)], [0.2, -0.1, m(0.5)], [0.24, -0.16, m(0.8)], [0.27, -0.3, m(0.24)]], { stuff: madeOf(M) });
      // Beads round it, and what stands in the glass: light falling across it one way, and not from here.
      for (let k = 0; k < 20; k++) { const [x, y] = oval(1.115, 20)[k]; K.of(madeOf(M)).orb([x, y, -0.1], k % 5 ? 0.055 : 0.085, m(0.8), { rows: 3, sides: 6, from: 0 }); }
      K.of();
      const rows = 9;
      const glass = (y) => 0.97 * Math.sqrt(Math.max(0, 1 - ((y - 3) * 0.54 / 0.97) ** 2));
      for (let r = 0; r < rows; r++) { const [y0, y1] = [r, r + 1].map((k) => 3 - 1.796 * Math.cos((k / rows) * Math.PI)); G.face([[c - glass(y0), y0, -0.3], [c + glass(y0), y0, -0.3], [c + glass(y1), y1, -0.3], [c - glass(y1), y1, -0.3]].filter((p, i, A) => Math.abs(p[0] - A[(i + 1) % 4][0]) + Math.abs(p[1] - A[(i + 1) % 4][1]) > 1e-4), Z, tone(deep, (s < 0 ? 0.42 : 0.12) + (r / rows) * 0.36)); }
      for (const [o, w, col] of [[-0.62, 0.2, 0.8], [-0.22, 0.09, 0.6], [0.5, 0.26, 0.7]]) {
        // A bar of light, cut to the oval.
        const line = (d) => { const f = (t) => [c + d * 0.86 + t * 0.5, 3 - d * 0.4 + t * 0.86 * 1.6]; let [a, b] = [0, 0]; const inn = ([x, y]) => ((x - c) / 0.95) ** 2 + (((y - 3) * 0.54) / 0.95) ** 2 < 1; while (inn(f(b + 0.02)) && b < 3) b += 0.02; while (inn(f(a - 0.02)) && a > -3) a -= 0.02; return [f(a), f(b)]; };
        const [[a0, a1], [b0, b1]] = [line(o), line(o + w)];
        G.face([a0, b0, b1, a1].map(([x, y]) => [x, y, -0.29]), Z, tone(glow, col));
      }
      if (s < 0) { K.turn([c, 5.42, -0.3], 'z', [[0.34, 0], [0.34, 0.14, m(0.6)], [0.26, 0.2, m(0.8)]], { sides: 16, stuff: madeOf(M) }); G.turn([c, 5.42, -0.3], 'z', [[0.27, 0.19], [0, 0.26, glow[2]]], { sides: 12 }); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; const at = round([c, 5.42, -0.22], 'z'); for (const e of [-1, 1]) K.of(madeOf(M)).face([at(a + e * 0.24, 0.33), at(a, 0.33, 0.06), at(a, 0.62)], Z, m(e > 0 ? 0.8 : 0.5), { rims: [0, 0, 1] }); } K.of(); } else {
        const horn = (r, d, S2, col, stuff) => { const at = (t, inn) => { const a = Math.PI / 2 + 0.6 + (TAU - 1.2) * t; const q = r * (1 - (inn ? Math.sin(t * Math.PI) ** 0.8 * 0.44 : 0)); return [c + Math.cos(a) * q, 5.44 + Math.sin(a) * q, d]; }; for (let k = 0; k < 14; k++) S2.next().face([at(k / 14, 0), at((k + 1) / 14, 0), at((k + 1) / 14, 1), at(k / 14, 1)], Z, col, { stuff }); return at; };
        const at = horn(0.52, -0.12, K, m(0.7), madeOf(M));
        for (let k = 0; k < 14; k++) for (const inn of [0, 1]) { const [p, q] = [at(k / 14, inn), at((k + 1) / 14, inn)]; const out = [(p[0] + q[0]) / 2 - c, (p[1] + q[1]) / 2 - 5.44, 0]; K.of(madeOf(M)).face([p, q, go(q, Z, -0.14), go(p, Z, -0.14)], inn ? go([0, 0, 0], out, -1) : out, m(inn ? 0.4 : 0.84)); }
        K.of();
        spark(G, (x, y) => [c + x, 5.52 + y, -0.16], Z, 0, 0, 0.22, glow[3], { short: 0.4 });
      }
      loft(K, [rect(0.9, 0.9, 0.66, 0.1, c, -0.36), rect(0.62, 0.74, 0.78, 0.1, c, -0.36), rect(0.4, 0.6, 1.1, 0.06, c, -0.36)], (r) => m([0.44, 0.6][r]), { stuff: madeOf(M), ends: '' });
    }
    for (const [x, M] of [[-0.07, T.gold], [0.07, T.steel]]) K.box(x - 0.07, 0.66, -0.6, x + 0.07, 5, -0.06, tone(M, 0.56), { stuff: madeOf(M), skip: `n${x < 0 ? 'b' : 'd'}` });
    turned(K, [0, 5, -0.33], T.gold, [[0.2, 0], [0.2, 0.08, 0.6], [0.1, 0.14, 0.5], [0.15, 0.24, 0.7], [0, 0.4, 0.8]], 10);
    return pieces(K, G);
  },
  // The Tide: the pump, and a glass that says how high the sea is.
  (P) => {
    const [K, G] = bench(134);
    const S = madeOf(P.trim);
    step(K, [-2.8, 2.8], [0, 0.6], [-1, 1], P.stone, 0.36);
    step(K, [-2.9, 2.9], [0.6, 0.76], [-1, 1.1], P.trim, 0.5, S, 0.04);
    // The cylinder, three straps round it, bolted, and a domed head.
    const o = [-1.7, 0.76, 0];
    turned(K, o, P.trim, [[1, 0], [1, 0.1, 0.4], [0.86, 0.18, 0.66], [0.82, 0.24, 0.5], [0.82, 3.1, 0.5], [0.94, 3.16, 0.4], [0.94, 3.28, 0.6], [0.8, 3.34, 0.74], [0.74, 3.6, 0.56], [0.52, 3.86, 0.66], [0.2, 3.98, 0.74], [0.16, 4.12, 0.5], [0.22, 4.2, 0.7], [0, 4.3, 0.8]], 24);
    for (const y of [0.9, 1.72, 2.54]) K.turn(o, 'y', [[0.82, y], [0.88, y + 0.02, T.brass[1]], [0.88, y + 0.16, T.brass[2]], [0.82, y + 0.18, T.brass[4]]], { sides: 24, stuff: SKIN.BRASS });
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; K.turn([o[0] + Math.cos(a) * 0.87, 4.04, Math.sin(a) * 0.87], 'y', [[0.055, 0], [0.055, 0.06, T.brass[3]], [0, 0.07, T.brass[4]]], { sides: 6, smooth: false, stuff: SKIN.BRASS }); }
    // The hand wheel that opens it.
    const w = [-1.7, 2.35, 1.08];
    K.turn(w, 'z', [[0.76, -0.07], [0.82, 0, T.red[3]], [0.76, 0.07, T.red[3]], [0.66, 0.06, T.red[4]], [0.62, 0, T.red[1]], [0.66, -0.06, T.red[1]], [0.76, -0.07, T.red[2]]], { sides: 26, stuff: SKIN.BRASS });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3; K.bar([w[0] + Math.cos(a) * 0.12, w[1] + Math.sin(a) * 0.12, w[2]], [w[0] + Math.cos(a) * 0.66, w[1] + Math.sin(a) * 0.66, w[2]], 0.14, 0.09, T.red[3], { up: Z, to: [0.7, 0.8], stuff: SKIN.BRASS, skip: 'nf' }); }
    K.turn([-1.7, 2.35, 0], 'z', [[0.24, 0.78], [0.24, 0.86, T.brass[2]], [0.1, 0.92, T.brass[3]], [0.1, 1, T.brass[2]], [0.18, 1.02, T.brass[1]], [0.18, 1.16, T.brass[3]], [0.08, 1.2, T.brass[4]], [0, 1.22, T.brass[3]]], { sides: 12, stuff: SKIN.BRASS });
    // A pipe from it to the glass.
    K.turn([0, 3.4, 0], 'x', [[0.36, -0.95], [0.36, -0.85, T.brass[2]], [0.24, -0.8, T.brass[3]], [0.24, -0.1, T.brass[2]], [0.34, -0.06, T.brass[1]], [0.34, 0.1, T.brass[3]], [0.24, 0.14, T.brass[3]], [0.24, 1.28, T.brass[2]]], { sides: 14, stuff: SKIN.BRASS });
    const q = [1.8, 0.76, 0];
    turned(K, q, T.brass, [[0.72, 0], [0.72, 0.1, 0.36], [0.62, 0.2, 0.6], [0.58, 0.42, 0.5], [0.64, 0.5, 0.7], [0.5, 0.54, 0.4]], 18);
    // The sea in it, how high it stands today, and four bars marked off in fathoms.
    shell(G, 14, 6, (i, j) => { const a = (i / 14) * TAU; const y = [1.28, 1.8, 2.4, 3, 3.5, 3.72, 3.78][j] + (j > 4 ? Math.sin(a * 2) * 0.03 : 0); return [q[0] + Math.cos(a) * 0.47, y, Math.sin(a) * 0.47]; }, null, { stuff: SKIN.BARE, wrap: true, paint: (i, j) => tone(L.tide, [0.06, 0.16, 0.26, 0.34, 0.44, 0.8, 0.95][j] + (hash3(i % 14, j, 1, 135) - 0.5) * 0.08) });
    G.turn(q, 'y', [[0.47, 3.02], [0, 3.02, P.glow[2]]], { sides: 14 });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + TAU / 8; K.rod([q[0] + Math.cos(a) * 0.52, 1.24, Math.sin(a) * 0.52], [q[0] + Math.cos(a) * 0.52, 4.68, Math.sin(a) * 0.52], 0.055, T.brass[3], { sides: 5, stuff: SKIN.BRASS, ends: '' }); }
    for (let k = 1; k < 8; k++) K.turn(q, 'y', [[0.5, 0.6 + k * 0.4], [0.56, 0.62 + k * 0.4, T.brass[2]], [0.5, 0.65 + k * 0.4, T.brass[4]]], { sides: 12, stuff: SKIN.BRASS });
    turned(K, q, T.brass, [[0.5, 3.86], [0.66, 3.9, 0.4], [0.66, 4.02, 0.6], [0.56, 4.08, 0.76], [0.5, 4.3, 0.5], [0.26, 4.5, 0.64], [0.12, 4.56, 0.6], [0.18, 4.68, 0.7], [0, 4.84, 0.8]], 18);
    // The lip that it spills from: a fish's mouth in a slab of the House's stone.
    loft(K, [rect(1.4, 0.8, 0.76, 0.06, 0.1, 0.36), rect(1.4, 0.8, 2.1, 0.06, 0.1, 0.36), rect(1.24, 0.66, 2.24, 0.06, 0.1, 0.36)], (r) => tone(P.stone, [0.5, 0.7][r]), { stuff: builtOf(P.stone) });
    K.turn([0.1, 1.42, 0.74], 'z', [[0.62, 0], [0.62, 0.1, T.green[2]], [0.54, 0.2, T.green[3]], [0.46, 0.18, T.green[4]], [0.42, 0.02, T.green[0]]], { sides: 18, stuff: SKIN.BRASS, squash: 0.5 });
    G.turn([0.1, 1.42, 0.74], 'z', [[0.43, 0.03], [0, 0.03, P.glow[1]]], { sides: 12, squash: 0.5 });
    for (const s of [-1, 1]) { K.turn([0.1 + s * 0.4, 1.86, 0.74], 'z', [[0.11, 0], [0.11, 0.06, T.gold[3]], [0.05, 0.08, T.ink[0]], [0, 0.09, T.ink[0]]], { sides: 8, stuff: SKIN.BRASS }); }
    shell(G, 4, 6, (i, j) => { const t = j / 6; const x = (i / 4 - 0.5) * (0.5 - t * 0.1); return [0.1 + x, 1.3 - t * t * 0.5 + Math.cos(x * 6) * 0.04, 0.78 + t * 0.34 + Math.cos(x * 6) * 0.05]; }, null, { stuff: SKIN.BARE, side: -1, paint: (i, j) => tone(L.tide, 0.4 + (i % 2) * 0.2 + j * 0.05) });
    return pieces(K, G);
  },
  // The Scales: the bench he sits at, three steps too high for anybody.
  (P) => {
    const [K, G] = bench(135);
    const S = madeOf(P.trim);
    const B = builtOf(P.stone);
    const c = (l) => tone(P.trim, l);
    step(K, [-2.9, 2.9], [0, 0.4], [-1, 1.4], P.stone, 0.4);
    step(K, [-2.5, 2.5], [0.4, 0.8], [-1, 1], P.stone, 0.54);
    K.box(-2.2, 0.8, -0.4, 2.2, 2.7, 0.6, tone(P.stone, 0.42), { stuff: B, skip: 'nfa' });
    // Four panels of ivory in gilt frames, a sword let into the two inner ones.
    for (let i = 0; i < 4; i++) K.in([-1.65 + i * 1.1, 1.75, 0], 0, () => {
      framed(K, oblong(0.42, 0.68), [[0, 0.6, c(0.5)], [0, 0.67, c(0.5)], [0.05, 0.69, c(0.8)], [0.1, 0.61, c(0.3)]], { stuff: S });
      K.next().face([[-0.32, -0.58, 0.61], [0.32, -0.58, 0.61], [0.32, 0.58, 0.61], [-0.32, 0.58, 0.61]], Z, tone(T.ivory, 0.66), { stuff: SKIN.MARBLE });
      strokes(K, i === 1 || i === 2 ? [[0, -0.42, 0, 0.42], [-0.14, 0.22, 0.14, 0.22]] : [[0, -0.36, 0, 0.36], [-0.2, 0.26, 0.2, 0.26], [-0.28, 0, -0.12, 0], [0.12, 0, 0.28, 0], [-0.12, -0.36, 0.12, -0.36]], (x, y) => [x, y, 0.618], Z, 0.045, c(0.5), { stuff: S });
    });
    step(K, [-2.4, 2.4], [2.7, 2.94], [-0.6, 0.8], P.trim, 0.5, S, 0.06);
    // His chair's back: red cloth in a tall frame, a sun over it.
    K.in([0, 2.95, -0.98], 0, () => framed(K, oblong(0.9, 2.1), [[0, 0, c(0.4)], [0, 0.26, c(0.5)], [0.06, 0.3, c(0.76)], [0.17, 0.28, c(0.5)], [0.2, 0.22, c(0.3)]], { stuff: S }));
    K.next().face([[-0.7, 2.94, -0.74], [0.7, 2.94, -0.74], [0.7, 4.86, -0.74], [-0.7, 4.86, -0.74]], Z, tone(T.red, 0.5), { stuff: SKIN.CLOTH });
    rivets(K, [-0.42, 0, 0.42].flatMap((x) => [3.5, 4.1].map((y) => [x + (y > 4 ? 0.21 : 0), y, -0.74])).filter(([x]) => x < 0.6), Z, 0.05, T.gold[3], { sides: 4 });
    // The balance on it, not quite level.
    turned(K, [0, 2.94, 0], P.trim, [[0.5, 0], [0.48, 0.08, 0.5], [0.3, 0.16, 0.7], [0.1, 0.24, 0.5], [0.08, 2.5, 0.56], [0.18, 2.6, 0.5], [0.2, 2.72, 0.66], [0.08, 2.84, 0.7], [0.14, 2.96, 0.7], [0, 3.14, 0.8]], 10);
    K.line([[-1.7, 5.3, 0], [-0.9, 5.52, 0], [0, 5.5, 0], [0.9, 5.7, 0], [1.7, 5.6, 0]], (t) => 0.05 + 0.05 * Math.sin(t * Math.PI), c(0.64), { sides: 6, stuff: S });
    for (const [s, y] of [[-1, 5.3], [1, 5.6]]) {
      const p = [s * 1.7, y, 0];
      for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; K.rod(p, [p[0] + Math.cos(a) * 0.6, y - 1.48, Math.sin(a) * 0.6], 0.016, c(0.7), { sides: 3, stuff: S, ends: '' }); }
      turned(K, [p[0], y - 1.7, 0], P.trim, [[0, 0], [0.36, 0.04, 0.36], [0.62, 0.2, 0.5], [0.64, 0.24, 0.8], [0.58, 0.22, 0.7], [0.3, 0.09, 0.44], [0, 0.07, 0.5]], 16);
    }
    // A book of judgements, and the gavel lying where he dropped it.
    K.box(1.06, 2.94, -0.02, 1.56, 3.14, 0.52, tone(T.red, 0.44), { stuff: SKIN.LEATHER, skip: 'n' });
    K.box(1.09, 2.97, 0.02, 1.59, 3.11, 0.49, T.ivory[2], { stuff: SKIN.STRAW, skip: 'nfd' });
    K.turn([-1.4, 3.1, 0.3], 'x', [[0, -0.27], [0.15, -0.26, T.wood[2]], [0.17, -0.12, T.wood[3]], [0.12, -0.08, T.brass[3], SKIN.BRASS], [0.12, 0.08, T.wood[3]], [0.17, 0.12, T.brass[3], SKIN.BRASS], [0.15, 0.26, T.wood[3]], [0, 0.27, T.wood[2]]], { sides: 8, stuff: SKIN.WOOD });
    K.rod([-1.4, 3.08, 0.36], [-0.98, 3, 0.72], [0.04, 0.05], T.wood[3], { sides: 5, stuff: SKIN.WOOD });
    return pieces(K, G);
  },
  // The Sting: the case it was kept in. The glass is broken from inside.
  (P) => {
    const [K, G] = bench(136);
    const S = madeOf(P.trim);
    const c = (l) => tone(P.trim, l);
    step(K, [-2.7, 2.7], [0, 0.8], [-1, 1.1], P.stone, 0.36);
    for (let k = 0; k < 7; k++) { const x = -2.25 + k * 0.75; framed(K, (e) => [[x - 0.26 + e, 0.3 + e], [x + 0.26 - e, 0.3 + e], [x + 0.26 - e, 0.54 - e], [x - 0.26 + e, 0.54 - e]], [[0, 1.1, c(0.5)], [0, 1.14, c(0.6)], [0.05, 1.105, c(0.3)]], { stuff: S }); G.face([[x - 0.21, 0.35, 1.106], [x + 0.21, 0.35, 1.106], [x + 0.21, 0.49, 1.106], [x - 0.21, 0.49, 1.106]], Z, P.glow[1]); }
    step(K, [-2.8, 2.8], [0.8, 0.96], [-1, 1.2], P.trim, 0.5, S, 0.04);
    // The sky behind it, with its own shape pricked out.
    K.next().face([[-2.44, 0.96, -0.7], [2.44, 0.96, -0.7], [2.44, 5.2, -0.7], [-2.44, 5.2, -0.7]], Z, tone(T.ink, 0.5), { stuff: SKIN.BARE, tones: [1.6, 1.6, 0.8, 0.8] });
    const tail = [[-1.9, 2.1], [-1.2, 1.8], [-0.4, 1.8], [0.4, 2.1], [1.1, 2.6], [1.5, 3.4], [1.2, 4.2], [0.6, 4.5], [0.2, 4.1]];
    const on = (d) => (x, y) => [x, y, -0.7 + d];
    strokes(G, tail.slice(1).map((q, i) => [...tail[i], ...q]), on(0.01), Z, 0.04, P.glow[0]);
    strokes(G, [[-1.9, 2.1, -2.2, 2.7], [-1.9, 2.1, -2.3, 1.7], [-1.2, 1.8, -1.3, 1.3], [-0.4, 1.8, -0.4, 1.3]], on(0.01), Z, 0.028, P.glow[0]);
    tail.forEach(([x, y], i) => spark(G, on(0.016), Z, x, y, i === 8 ? 0.34 : 0.22, P.glow[3], { short: 0.4 }));
    for (let k = 0; k < 22; k++) { const [x, y] = [(hash3(k, 1, 1, 137) - 0.5) * 4.6, 1.2 + hash3(k, 2, 1, 137) * 3.8]; spark(G, on(0.012), Z, x, y, 0.05 + hash3(k, 3, 1, 137) * 0.05, P.glow[2], { short: 0 }); }
    // The case: corner posts, a frame along the top with bars across, and a crest.
    for (const x of [-2.6, 2.6]) { K.box(x - 0.1, 0.96, -1, x + 0.1, 5.2, -0.62, c(0.46), { stuff: S, skip: 'nfa' }); turned(K, [x, 0, 0.9], P.trim, [[0.16, 0.96], [0.16, 1.1, 0.4], [0.09, 1.18, 0.6], [0.09, 3, 0.5], [0.14, 3.06, 0.4], [0.14, 3.16, 0.66], [0.09, 3.22, 0.6], [0.09, 5.06, 0.5], [0.15, 5.2, 0.6]], 8); }
    for (const [x0, x1, z0, z1] of [[-2.7, 2.7, 0.84, 1.1], [-2.7, 2.7, -1, -0.7], [-2.7, -2.46, -0.7, 0.84], [2.46, 2.7, -0.7, 0.84]]) K.box(x0, 5.2, z0, x1, 5.4, z1, c(0.56), { stuff: S, skip: '' });
    for (const x of [-1.65, -0.55, 0.55, 1.65]) K.box(x - 0.06, 5.24, -0.7, x + 0.06, 5.36, 0.84, c(0.5), { stuff: S, skip: 'ac' });
    // What is left of the pane: teeth of it standing in the frame, all bent outward.
    const edge = (x) => 1.1 + Math.abs(Math.sin(x * 2.7) + Math.sin(x * 6.1) * 0.5) * (0.3 + Math.abs(x) * 0.36);
    for (let k = 0; k < 14; k++) { const [a, b] = [-2.5 + (k * 5) / 14, -2.5 + ((k + 1) * 5) / 14]; const m = (a + b) / 2 + (hash3(k, 1, 2, 137) - 0.5) * 0.2; const t = edge(m) + 0.14; const lean = 0.05 + hash3(k, 2, 2, 137) * 0.2; for (const s of [-1, 1]) G.face([[a, 0.96, 0.9], [b, 0.96, 0.9], [b, 0.96 + (t - 0.96) * 0.3, 0.92], [m, t, 0.9 + lean], [a, 0.96 + (t - 0.96) * 0.44, 0.92]], [0, 0, s], tone(P.glow, k % 2 ? 0.02 : 0.12), { tones: [0.7, 0.7, 1, 1.4, 1] }); }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const y = 1.6 + k * 0.9; const w = 0.3 + hash3(k, s + 2, 3, 137) * 0.5; G.face([[s * 2.5, y - 0.4, 0.9], [s * 2.5, y + 0.4, 0.9], [s * (2.5 - w), y + (hash3(k, s + 2, 4, 137) - 0.5) * 0.5, 0.98]], Z, tone(P.glow, 0.08)); }
    // What it grew in there before it left.
    for (const [x, z, t] of [[-1.7, 0, 1.4], [-1.1, 0.3, 0.8], [1.6, 0.1, 1.7], [0.9, -0.2, 0.9], [2, 0.4, 0.7]]) shard(G, [x, 0.94, z], [(hash3(x * 10, 1, 1, 138) - 0.5) * 0.4, 1, 0.1], t, 0.24, P.glow, { sides: 5, bands: 2, seed: Math.round(x * 10) + 40 });
    return pieces(K, G);
  },
  // The Lion: his clock. It has said nine for nine hundred years.
  () => {
    const [K, G] = bench(137);
    const g = (l) => tone(T.gold, l);
    step(K, [-2.2, 2.2], [0, 0.5], [-1, 1.1], T.red, 0.4);
    step(K, [-2.3, 2.3], [0.5, 0.66], [-1, 1.16], T.gold, 0.5, SKIN.BRASS, 0.04);
    K.box(-1.2, 0.66, -1, 1.2, 1.7, 0.3, tone(T.wood, 0.5), { stuff: SKIN.WOOD, skip: 'na' });
    for (const s of [-1, 1]) K.turn([s * 1.05, 0.66, 0.36], 'y', [[0.17, 0], [0.17, 0.1, g(0.5)], [0.1, 0.16, g(0.7)], [0.1, 0.8, g(0.54)], [0.18, 0.9, g(0.7)]], { sides: 8, stuff: SKIN.BRASS });
    const y = 3.6;
    const o = [0, y, 0];
    const at = round(o, 'z');
    // The mane: three rings of flames, one behind another, each lock ridged and swept round.
    for (const [z, R, r0, n, ramp, off] of [[-0.8, 2.96, 1.9, 22, T.brass, 0], [-0.5, 2.6, 1.6, 18, T.gold, 0.5], [-0.2, 2.2, 1.5, 14, T.brass, 0]]) for (let k = 0; k < n; k++) {
      const a = ((k + off) / n) * TAU;
      const w = (TAU / n) * 0.62;
      const long = R * (k % 2 ? 0.9 : 1);
      const p = (e, r, d) => at(a + e, r, z + d);
      const m = r0 + (long - r0) * 0.55;
      K.next().of(SKIN.BRASS);
      for (const s of [-1, 1]) {
        const c = tone(ramp, s > 0 ? 0.7 : 0.44);
        K.face([p(s * w, r0, 0), p(0.02, r0, 0.22), p(0.05, m, 0.26), p(s * w * 0.62 + 0.05, m, 0.06)], [0, 0, 1], c, { rims: [0, 0, 0, 1] });
        K.face([p(s * w * 0.62 + 0.05, m, 0.06), p(0.05, m, 0.26), p(0.16, long, 0.1)], [0, 0, 1], shade(c, 1.12), { rims: [0, 0, 1] });
        K.face([p(s * w * 0.62 + 0.05, m, 0.06), p(0.16, long, 0.1), p(0.04, m, -0.08)], [0, 0, -1], tone(ramp, 0.2));
        K.face([p(s * w, r0, 0), p(s * w * 0.62 + 0.05, m, 0.06), p(0.04, m, -0.08), p(0, r0, -0.08)], [0, 0, -1], tone(ramp, 0.2));
      }
      K.of();
    }
    // The dial: a gilt ring, ivory, hours, and the hands at nine.
    K.turn(o, 'z', [[1.66, -0.1], [1.68, 0.16, g(0.5)], [1.6, 0.3, g(0.8)], [1.5, 0.3, g(0.6)], [1.46, 0.24, g(0.3)], [1.16, 0.24, tone(T.ivory, 0.84), SKIN.BARE], [1.13, 0.25, g(0.5)], [1.08, 0.25, g(0.7)], [0, 0.22, tone(T.ivory, 0.62), SKIN.BARE]], { sides: 48, stuff: SKIN.BRASS });
    hours(K, o, 'z', 0.246, 1.3, 0.24, T.ink[0], { w: 0.035 });
    ticks(K, o, 'z', 0.246, 1.42, 1.45, 60, T.ink[1], { w: 0.03 });
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; K.next().of(SKIN.BRASS).face([at(a - 0.09, 0.4, 0.236), at(a, 0.24, 0.24), at(a + 0.09, 0.4, 0.236), at(a, 0.86, 0.236)], Z, g(k % 2 ? 0.6 : 0.8)); }
    K.of();
    hand(K, [0, y, 0.27], TAU / 4, 1.12, 0.05, T.red[2], { t: 0.03 });
    hand(K, [0, y, 0.31], TAU / 2, 0.78, 0.07, T.red[2], { t: 0.03 });
    K.turn([0, y, 0.24], 'z', [[0.13, 0], [0.13, 0.12, g(0.6)], [0, 0.17, g(0.8)]], { sides: 12, stuff: SKIN.BRASS });
    // His ears, brow and eyes over the dial, his muzzle and whiskers under it.
    for (const s of [-1, 1]) {
      limb(K, [[s * 0.98, y + 1.4, 0.1], [s * 1.12, y + 1.72, 0.16], [s * 1.18, y + 2.06, 0.12]], (t) => [0.36, 0.34, 0.08][Math.round(t * 2)], g(0.62), { sides: 8, up: Z, stuff: SKIN.BRASS, capB: g(0.6) });
      limb(K, [[s * 0.08, y + 1.4, 0.4], [s * 0.42, y + 1.52, 0.44], [s * 0.86, y + 1.44, 0.34]], (t) => 0.16 - Math.abs(t - 0.4) * 0.16, null, { sides: 7, stuff: SKIN.BRASS, paint: () => g(0.7) });
      G.orb([s * 0.46, y + 1.27, 0.38], [0.22, 0.11, 0.1], L.sun[2], { rows: 4, sides: 10 });
      K.of(SKIN.DARK).orb([s * 0.46, y + 1.27, 0.47], [0.05, 0.1, 0.03], T.ink[0], { rows: 3, sides: 5 });
      blobby(K, [s * 0.34, y - 1.36, 0.42], [0.46, 0.32, 0.36], null, { sides: 12, rows: 7, stuff: SKIN.BRASS, paint: (i, j) => tone(T.ivory, 0.4 + j * 0.06) });
      for (let k = 0; k < 4; k++) K.line([[s * 0.62, y - 1.28 - k * 0.07, 0.66], [s * (1.1 + k * 0.03), y - 1.2 - k * 0.13, 0.76], [s * 1.62, y - 1.24 - k * 0.22, 0.62]], (t) => 0.02 * (1 - t * 0.7), T.steel[4], { sides: 3, stuff: SKIN.BRASS, ends: false });
    }
    K.of();
    K.of(SKIN.BARE).orb([0, y - 1.08, 0.66], [0.26, 0.17, 0.2], tone(T.red, 0.5), { rows: 5, sides: 10 });
    K.turn([0, y - 0.98, 0.3], 'y', [[0.2, 0], [0.12, 0.5, g(0.6)]], { sides: 8, stuff: SKIN.BRASS, squash: 0.8 });
    // The box under his jaw that says the day: it has not said another.
    K.box(-0.62, y - 2.24, -0.2, 0.62, y - 1.64, 0.62, g(0.44), { stuff: SKIN.BRASS, skip: 'fa' });
    framed(K, oblong(0.56, 0.23, y - 1.94), [[0, 0.62, g(0.5)], [0, 0.7, g(0.6)], [0.05, 0.72, g(0.8)], [0.09, 0.63, g(0.3)]], { stuff: SKIN.BRASS });
    G.face([[-0.47, y - 2.08, 0.63], [0.47, y - 2.08, 0.63], [0.47, y - 1.8, 0.63], [-0.47, y - 1.8, 0.63]], Z, L.sun[0]);
    for (let k = 0; k < 4; k++) { const x = -0.33 + k * 0.22; K.next().of(SKIN.BONE).face([[x - 0.07, y - 1.8, 0.64], [x + 0.07, y - 1.8, 0.64], [x, y - 2.02, 0.66]], Z, T.ivory[4]); }
    K.of();
    return pieces(K, G);
  },
  // The Wright: it is all on the board, if you know where to start.
  () => {
    const [K, G] = bench(138);
    const W = { stuff: SKIN.WOOD };
    for (const x of [-2.4, 2.4]) { K.bar([x, 0, 0.5], [x, 5.2, -0.6], 0.2, 0.18, tone(T.wood, 0.5), { up: Z, ...W }); K.bar([x, 0, -0.8], [x, 2.4, -0.16], 0.16, 0.14, tone(T.wood, 0.4), { up: Z, ...W, skip: 'nf' }); }
    // The board leans back on its easel.
    const at = (x, y, d = 0) => [x, y, -0.06 - (y - 1.5) * 0.12 + d];
    const n = [0, 0.12, 1];
    K.in([0, 1.5, -0.06], { pitch: -Math.atan(0.12) }, () => framed(K, (e) => [[-2.7 + e, e], [2.7 - e, e], [2.7 - e, 3.42 - e], [-2.7 + e, 3.42 - e]], [[0, -0.12, tone(T.wood, 0.4)], [0, 0.1, tone(T.wood, 0.6)], [0.03, 0.13, tone(T.wood, 0.8)], [0.15, 0.13, tone(T.wood, 0.64)], [0.17, 0.02, tone(T.wood, 0.3)]], W));
    K.next().of(SKIN.DARK);
    for (let i = 0; i < 3; i++) { const [a, b] = [-2.54 + i * 1.6933, -2.54 + (i + 1) * 1.6933]; K.face([at(a, 1.66, 0.02), at(b, 1.66, 0.02), at(b, 4.74, 0.02), at(a, 4.74, 0.02)], n, [0x223a3e, 0x263f43, 0x203639][i], { tones: [1.1, 0.96, 1.04, 0.92] }); }
    K.next().face([at(-2.6, 1.56, -0.12), at(2.6, 1.56, -0.12), at(2.6, 4.8, -0.12), at(-2.6, 4.8, -0.12)], [0, -0.12, -1], tone(T.wood, 0.3), W);
    // Three worlds on their ways round a sun, and what he makes of it, in chalk.
    const on = (d) => (x, y) => at(x, y, 0.028 + d);
    const chalk = (pts, w, c, j = 0) => stroke(K, pts, (t) => w * (0.8 + hash3(Math.round(t * 20), j, 1, 139) * 0.4), on(0.002), n, c, { stuff: SKIN.BARE });
    const way = (R, a0 = 0, a1 = TAU, m = 22) => times(m + 1, (k) => { const a = a0 + ((a1 - a0) * k) / m; return [-0.9 + Math.cos(a) * R, 3.2 + (Math.sin(a) * R) / 1.1]; });
    const dot = (x, y, r, c, S2 = K) => S2.of(SKIN.BARE).face(times(9, (k) => { const a = (k / 9) * TAU; return on(0.006)(x + Math.cos(a) * r, y + Math.sin(a) * r); }), n, c);
    for (const [k, R, a, r, c] of [[0, 0.5, 0.4, 0.09, 0xf0c880], [1, 0.86, 2.2, 0.12, 0x90c8f0], [2, 1.24, 4.1, 0.15, 0xf09080]]) { chalk(way(R, 0, TAU, 14 + k * 5), 0.032, 0xc8d4e8, k); dot(-0.9 + Math.cos(a) * R, 3.2 + (Math.sin(a) * R) / 1.1, r, c); }
    dot(-0.9, 3.2, 0.17, L.sun[2], G);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; strokes(G, [[-0.9 + Math.cos(a) * 0.22, 3.2 + Math.sin(a) * 0.22, -0.9 + Math.cos(a) * 0.32, 3.2 + Math.sin(a) * 0.32]], on(0.006), n, 0.025, L.sun[1]); }
    chalk([[-0.9, 3.2], [-0.9 + Math.cos(4.1) * 1.24, 3.2 + (Math.sin(4.1) * 1.24) / 1.1]], 0.02, 0xf6d070, 5);
    // Lines of it: letters no wider than a finger from here.
    for (let r = 0; r < 8; r++) { const y = 4.32 - r * 0.28; let x = 0.74 + (r % 3 === 1 ? 0.2 : 0); const list = []; while (x < 1.7 + hash3(r, 1, 2, 139) * 0.6) { const h = hash3(Math.round(x * 30), r, 3, 139); if (h > 0.2) list.push(h > 0.75 ? [x, y, x + 0.09, y] : h > 0.5 ? [x, y - 0.06, x + 0.05, y + 0.06] : [x + 0.03, y - 0.07, x + 0.03, y + 0.07], ...(h > 0.6 ? [[x + 0.09, y - 0.05, x + 0.02, y + 0.05]] : [])); x += 0.15; } strokes(K, list, on(0.002), n, 0.022, 0xd8e0ee); }
    // He has struck one line out, and underlined another twice.
    chalk([[0.68, 3], [1.2, 3.06], [2.24, 3.12]], 0.045, 0xf08070, 6);
    for (const y of [2.34, 2.27]) chalk([[0.7, y], [1.3, y + 0.02], [1.86, y - 0.01]], 0.03, 0xf6d070, y * 10);
    chalk([[-2.2, 2.1], [-1.9, 1.95], [-1.6, 2.05], [-1.3, 1.92]], 0.025, 0x90c8f0, 8);
    K.box(-2.6, 1.34, -0.1, 2.6, 1.44, 0.3, tone(T.wood, 0.6), { ...W, skip: 'a' });
    K.box(-2.6, 1.44, 0.26, 2.6, 1.5, 0.3, tone(T.wood, 0.7), { ...W, skip: 'n' });
    for (const [x, c] of [[-1.6, 0xf0f0e8], [-1.2, 0xf0c060], [0.4, 0x90c8f0]]) K.rod([x, 1.475, 0.12], [x + 0.24, 1.475, 0.16], 0.035, c, { sides: 5, stuff: SKIN.PLASTER });
    K.box(1.5, 1.44, 0.02, 1.86, 1.54, 0.2, tone(T.wood, 0.4), { stuff: SKIN.CLOTH, skip: 'n' });
    // A steps to reach the top with, and the paper that has come down off it.
    for (const x of [1.24, 2.16]) sawn(K, [[0.72, 0], [-0.22, 0], [-0.22, 1.08], [0.08, 1.08], [0.08, 0.74], [0.38, 0.74], [0.38, 0.38], [0.72, 0.38]], (z, y, d) => [x - 0.03 + d, y, z], 0, 0.06, tone(T.wood, 0.46), { stuff: SKIN.WOOD, skip: (k) => k === 0 });
    for (let i = 0; i < 3; i++) K.box(1.18, 0.36 * (i + 1) - 0.03, 0.4 - i * 0.3, 2.22, 0.36 * (i + 1) + 0.03, 0.74 - i * 0.3, tone(T.wood, 0.66), W);
    paper(K, -1.5, 0, 0.42, 0.5, 0.64, 0.5, 5);
    paper(K, -0.6, 0, 0.3, 0.46, 0.6, -0.8, 6, tone(T.ivory, 0.7));
    return pieces(K, G);
  },
];
/** The great piece of House `k`. */
export const buildGreat = (k, P) => GREAT[k](lookOf(P));

/* ------------------------------------------------------------ what lies about in each House ------------------------------------------------------------ */

/** An ingot: a bar cast with its sides drawn in, a stamp in its top. */
const ingot = (K, x, y, z, ramp, l) => {
  loft(K, [rect(0.5, 1, y, 0.04, x, z), rect(0.4, 0.88, y + 0.26, 0.03, x, z)], tone(ramp, l), { stuff: SKIN.BRASS, end: tone(ramp, l + 0.18) });
  K.face([[x - 0.1, y + 0.266, z - 0.2], [x + 0.1, y + 0.266, z - 0.2], [x + 0.1, y + 0.266, z + 0.2], [x - 0.1, y + 0.266, z + 0.2]], UP, tone(ramp, l - 0.2), { stuff: SKIN.BRASS, rims: [1, 1, 1, 1] });
};
/** A small cog lying at height y, seven or more teeth cut square. */
const cog = (K, x, y, z, R, n, t, ramp, spin = 0) => {
  const pts = times(n * 4, (k) => { const a = ((k + 0.5) / (n * 4)) * TAU + spin; const r = k % 4 < 2 ? R : R * 0.78; return [Math.cos(a) * r, Math.sin(a) * r]; });
  sawn(K, pts, (a, b, d) => [x + a, y + d, z + b], 0, t, tone(ramp, 0.6), { stuff: madeOf(ramp), back: false, edge: tone(ramp, 0.4) });
  K.disc([x, y + t + 0.004, z], UP, R * 0.24, tone(ramp, 0.16), { sides: 6, stuff: SKIN.BARE });
};
/** What a House leaves about: `n` 0 and 2 are the plain ones, 1 the odd one out. */
const THINGS = [
  // Lamps waiting to be lit, or a tray of candles.
  (K, G, n, P) => {
    if (n === 1) { for (const [x, z, r] of [[-0.4, 0, 0.23], [0.36, 0.3, 0.19], [0.2, -0.5, 0.26]]) lampHead(K, G, [x, 0.14, z], r, r * 2, P, { hat: 0.9 }); return; }
    turned(K, [0, 0, 0], P.trim, [[0.8, 0], [0.8, 0.12, 0.4], [0.84, 0.2, 0.7], [0.76, 0.2, 0.6], [0.72, 0.15, 0.3], [0, 0.15, 0.44]], 16);
    for (let i = 0; i < 9; i++) {
      const [a, r, t] = [i * 2.4, 0.16 + i * 0.066, 0.3 + hash3(i, n, 1, 5) * 0.8];
      const [x, z, q] = [Math.cos(a) * r, Math.sin(a) * r, 0.085 + (i % 3) * 0.012];
      // The wax has run at the foot, and is glassy round the wick.
      K.turn([x, 0.15, z], 'y', [[q * 1.5, 0], [q * 1.1, 0.05, tone(T.ivory, 0.5)], [q, 0.12, tone(T.ivory, 0.6)], [q * 0.94, t, tone(T.ivory, 0.8)], [q * 0.6, t + 0.012, tone(T.ivory, 1)], [0, t - 0.01, 0xffe6b0, SKIN.BARE]], { sides: 6, stuff: SKIN.BONE });
      shard(G, [x, 0.15 + t, z], UP, 0.24, 0.05, P.glow, { sides: 4, bands: 1, seed: i });
    }
  },
  // Ingots stacked for the furnace, or an anvil with one on it.
  (K, G, n) => {
    if (n !== 1) { for (let y = 0; y < 3; y++) for (let i = 0; i < 3 - y; i++) ingot(K, -0.55 + i * 0.52 + y * 0.26, y * 0.27, 0, n ? T.copper : T.brass, 0.46 + hash3(i, y, n, 141) * 0.14); return; }
    K.turn([0, 0, 0], 'y', [[0.42, 0], [0.38, 0.52, T.wood[2]], [0.36, 0.56, T.wood[4]], [0, 0.56, T.wood[4], SKIN.END]], { sides: 9, stuff: SKIN.WOOD });
    loft(K, [rect(0.7, 0.44, 0.56, 0.05), rect(0.4, 0.26, 0.68, 0.05), rect(0.42, 0.28, 0.76, 0.05), rect(0.86, 0.4, 0.86, 0.03), rect(0.86, 0.4, 1, 0.03)], (r) => T.iron[[2, 2, 3, 3][r]], { stuff: SKIN.IRON, end: T.iron[4] });
    K.rod([0.43, 0.93, 0], [0.94, 0.97, 0], [0.12, 0.02], T.iron[3], { sides: 7, stuff: SKIN.IRON, ends: '' });
    G.box(-0.2, 1, -0.08, 0.3, 1.09, 0.08, L.ember[2], { skip: 'n' });
  },
  // Arrows that missed, in the floor, or a barrel of them.
  (K, G, n, P) => {
    if (n === 1) {
      K.turn([0, 0, 0], 'y', [[0.42, 0], [0.47, 0.18, T.wood[2]], [0.48, 0.19, T.steel[1], SKIN.BRASS], [0.5, 0.3, T.steel[3], SKIN.BRASS], [0.49, 0.31, T.wood[2]], [0.53, 0.5, T.wood[3]], [0.5, 0.74, T.wood[3]], [0.51, 0.75, T.steel[1], SKIN.BRASS], [0.49, 0.86, T.steel[3], SKIN.BRASS], [0.46, 1, T.wood[3]], [0.4, 1, T.wood[4]], [0.4, 0.8, T.wood[1]], [0, 0.8, T.soot[1], SKIN.DARK]], { sides: 12, stuff: SKIN.WOOD });
      for (let i = 0; i < 8; i++) { const [x, z] = [Math.cos(i * 0.8) * 0.26, Math.sin(i * 0.8) * 0.26]; const q = 1.4 + (i % 3) * 0.08; arrow(K, [x * q, 1.86 + (i % 2) * 0.14, z * q], [x, 0.8, z], i % 2 ? T.blued[3] : T.ivory[3], 0.03); }
      return;
    }
    for (const [x, z, a, c] of [[-0.4, 0.2, 0.4, 1], [0.3, -0.3, -0.3, 2], [0.5, 0.4, 0.2, 1]]) {
      arrow(K, [x + a, 1.6, z - 0.4], [x, 0, z], c > 1 ? T.blued[3] : T.ivory[3], 0.034);
      for (let k = 0; k < 2; k++) { const q = k * 2.8 + x * 9 + n; K.chunk([x + Math.cos(q) * 0.16, 0.02, z + Math.sin(q) * 0.16], [0.12, 0.09, 0.1], tone(P.stone, 0.3 + k * 0.1), { stuff: builtOf(P.stone), seed: k + n * 5 + Math.round(x * 10) + 20, n: 5, turn: q }); }
    }
  },
  // A sun on a gilt stand, or a moon on a silver one.
  (K, G, n) => {
    const [ramp, glow, foot] = n === 1 ? [T.gold, L.sun, T.ivory] : [T.steel, L.star, T.night];
    hewn(K, [0, 0, 0], foot, [[0.52, 0], [0.52, 0.12, 0.5], [0.4, 0.2, 0.7], [0.3, 0.42, 0.5], [0.3, 0.52, 0.56], [0.38, 0.72, 0.66], [0.5, 0.82, 0.7], [0.5, 0.9, 0.6]], 14);
    turned(K, [0, 0.9, 0], ramp, [[0.52, 0], [0.52, 0.06, 0.6], [0.42, 0.1, 0.76], [0.24, 0.14, 0.5], [0.24, 0.2, 0.4]], 14);
    const c = [0, 1.44, 0];
    shell(G, 14, 8, (i, j) => { const [a, b] = [(i / 14) * TAU, (j / 8) * Math.PI]; return [Math.cos(a) * Math.sin(b) * 0.37, c[1] - Math.cos(b) * 0.37, Math.sin(a) * Math.sin(b) * 0.37]; }, null, { stuff: SKIN.BARE, wrap: true, paint: (i, j, p) => tone(glow, 0.24 + vnoise(p[0] * 7 + 9, p[1] * 7 + p[2] * 5, 142) * 0.7) });
    // Flames about the one, a crescent round the other.
    if (n === 1) for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; const at = round(c, 'z'); const long = k % 2 ? 0.56 : 0.66; for (const s of [-1, 1]) for (const f of [-1, 1]) K.of(SKIN.BRASS).face([at(a + s * 0.14, 0.38), at(a, 0.38, f * 0.06), at(a + 0.05, long)], [0, 0, f], tone(ramp, s > 0 ? 0.8 : 0.5)); } else limb(K, times(13, (k) => { const a = -2.5 + (k / 12) * 3.4; return [Math.cos(a) * 0.46, c[1] + Math.sin(a) * 0.46, 0]; }), (t) => 0.012 + Math.sin(t * Math.PI) * 0.075, null, { sides: 6, up: Z, stuff: SKIN.BRASS, paint: (t, q) => tone(ramp, 0.6 + Math.sin(q) * 0.2) });
    K.of();
  },
  // A scallop with a pearl in it, or coral.
  (K, G, n, P) => {
    if (n === 1) {
      // Two valves, ribbed, the hollow side of each and its back, hinged behind.
      const valve = (tilt, lo, side) => {
        const at = (i, j) => { const a = Math.PI * (i / 14); const t = j / 3; const r = 0.92 * t * (1 + (i % 2 ? 0.05 : -0.02) * t); const h = side * Math.sin(t * Math.PI * 0.62) * 0.3 * (i % 2 ? 1 : 0.86); const z = r * Math.sin(a); return [Math.cos(a) * r * 0.98, lo + h * Math.cos(tilt) + z * Math.sin(tilt), -0.42 + z * Math.cos(tilt) - h * Math.sin(tilt)]; };
        const paint = (i, j) => (i % 2 ? tone(T.ivory, 0.5 + j * 0.13) : tone(T.copper, 0.8 - j * 0.1));
        for (const s of [1, -1]) shell(K, 14, 3, at, null, { stuff: SKIN.BONE, side: s, paint: s === side ? paint : (i, j) => mix(paint(i, j), T.ivory[4], 0.5) });
      };
      valve(0.06, 0.3, -1);
      valve(0.48, 0.3, 1);
      G.orb([0, 0.28, 0.1], 0.17, P.glow[2], { rows: 4, sides: 7 });
      K.rod([-0.3, 0.32, -0.42], [0.3, 0.32, -0.42], 0.09, T.copper[2], { sides: 6, stuff: SKIN.BONE });
      return;
    }
    const ramp = n ? T.red : T.violet;
    const branch = (o, a, up, len, r, d) => {
      const pts = times(4, (k) => { const t = k / 3; return [o[0] + Math.cos(a) * len * t * (1 - t * 0.3) * 0.7, o[1] + len * t * up, o[2] + Math.sin(a) * len * t * (1 - t * 0.3) * 0.7]; });
      limb(K, pts, (t) => r * (1 - t * 0.4), null, { sides: 5, up: [0.3, 0.2, 1], stuff: SKIN.BONE, capB: tone(ramp, 0.9), paint: (t) => tone(ramp, 0.34 + t * 0.5 + (2 - d) * 0.06) });
      if (d) for (const s of [-1, 1]) branch(pts[1 + (s > 0)], a + s * 0.8, 1, len * 0.52, r * 0.62, 0);
    };
    for (let i = 0; i < 6; i++) branch([Math.cos(i * 1.05) * 0.06, 0, Math.sin(i * 1.05) * 0.06], i * 1.05 + n * 0.3, 0.98, 0.76 + (i % 3) * 0.22, 0.13 - (i % 2) * 0.02, 1);
  },
  // Weights for the great scales, or the book the reckoning is kept in.
  (K, G, n, P) => {
    if (n === 1) {
      turned(K, [0, 0, 0], P.trim, [[0.56, 0], [0.56, 0.08, 0.4], [0.4, 0.16, 0.66], [0.14, 0.24, 0.5], [0.1, 0.4, 0.6], [0.17, 0.5, 0.7], [0.1, 0.6, 0.5], [0.1, 1, 0.6], [0.2, 1.1, 0.6]], 12);
      K.in([0, 1.2, 0], { pitch: 0.3 }, () => {
        K.box(-0.6, -0.06, -0.44, 0.6, 0, 0.44, tone(T.red, 0.4), { stuff: SKIN.LEATHER });
        // Two leaves of it falling open from the gutter, ruled, a ribbon down the middle.
        for (const s of [-1, 1]) {
          const top = [[0, 0.05], [0.16, 0.14], [0.38, 0.12], [0.55, 0.04]];
          for (let k = 0; k < 3; k++) K.next().of(SKIN.STRAW, 'z').face([[s * top[k][0], top[k][1], -0.4], [s * top[k + 1][0], top[k + 1][1], -0.4], [s * top[k + 1][0], top[k + 1][1], 0.4], [s * top[k][0], top[k][1], 0.4]], UP, tone(T.ivory, 0.8 - k * 0.04), { stuff: SKIN.CLOTH });
          for (const z of [-0.4, 0.4]) K.face([[0, 0, z], ...top.map(([x, y]) => [s * x, y, z]), [s * 0.55, 0, z]], [0, 0, z], tone(T.ivory, 0.5), { stuff: SKIN.STRAW });
          K.face([[s * 0.55, 0, -0.4], [s * 0.55, 0.04, -0.4], [s * 0.55, 0.04, 0.4], [s * 0.55, 0, 0.4]], [s, 0, 0], tone(T.ivory, 0.5), { stuff: SKIN.STRAW });
          for (let r = 0; r < 5; r++) K.of(SKIN.BARE).face([[s * 0.18, 0.146, -0.3 + r * 0.13], [s * 0.37, 0.126, -0.3 + r * 0.13], [s * 0.37, 0.126, -0.27 + r * 0.13], [s * 0.18, 0.146, -0.27 + r * 0.13]], UP, r ? T.ink[1] : T.red[2]);
          K.of();
        }
        K.face([[-0.03, 0.07, -0.4], [0.03, 0.07, -0.4], [0.03, 0.07, 0.42], [-0.03, 0.07, 0.42]], UP, T.red[2], { stuff: SKIN.CLOTH });
      });
      return;
    }
    for (const [x, z, r, sides] of [[-0.3, -0.2, 0.5, 12], [0.5, 0.1, 0.34, 10], [0, 0.6, 0.24, 8]]) {
      turned(K, [x, 0, z], T.brass, [[r * 0.94, 0], [r, r * 0.1, 0.4], [r, r * 1.5, 0.54], [r * 0.86, r * 1.7, 0.76], [r * 0.24, r * 1.84, 0.5], [r * 0.38, r * 2.16, 0.6], [r * 0.3, r * 2.42, 0.74], [0, r * 2.54, 0.8]], sides);
      strokes(K, romanStrokes(r > 0.4 ? 10 : r > 0.3 ? 5 : 1), (a, b) => [x + a * r * 0.8, r * 0.8 + b * r * 0.8, z + r * 1.004], Z, r * 0.1, T.ink[0]);
      if (r > 0.3) K.turn([x, 0, z], 'y', [[r, r * 1.3], [r * 1.02, r * 1.32, T.brass[4]], [r, r * 1.36, T.brass[1]]], { sides, stuff: SKIN.BRASS });
    }
  },
  // Venom glass, growing.
  (K, G, n, P) => {
    K.mound(0, 0, 0.84, 0.24, [tone(P.stone, 0.4), tone(P.stone, 0.54), tone(P.stone, 0.3)], { seed: n + 3, rings: 2, sides: 11 });
    for (let i = 0; i < 9; i++) {
      const [a, q] = [i * 1.4 + n, i > 4 ? 0.62 : 0.4];
      const o = i ? [Math.cos(a) * q, 0.04, Math.sin(a) * q] : [0, 0.1, 0];
      const t = i ? (i > 4 ? 0.3 + hash3(i, n, 2, 5) * 0.3 : 0.7 + hash3(i, n, 1, 5) * 0.7) : 1.64;
      shard(G, o, [Math.cos(a) * (i ? 0.3 : 0.04), 1, Math.sin(a) * (i ? 0.3 : 0.05)], t, i ? (i > 4 ? 0.12 : 0.18) : 0.27, P.glow, { sides: 6, bands: 2, seed: i + n * 9 });
    }
  },
  // Cushions, thrown down, or a dish that somebody has eaten from.
  (K, G, n) => {
    if (n === 1) {
      turned(K, [0, 0, 0], T.gold, [[0.36, 0], [0.38, 0.06, 0.4], [0.2, 0.14, 0.6], [0.4, 0.2, 0.36], [0.7, 0.36, 0.5], [0.84, 0.56, 0.6], [0.88, 0.62, 0.8], [0.8, 0.62, 0.7], [0.66, 0.44, 0.4], [0.4, 0.36, 0.3]], 22);
      K.turn([0, 0, 0], 'y', [[0.68, 0.45], [0.3, 0.46, tone(T.red, 0.3)], [0, 0.42, tone(T.red, 0.2)]], { sides: 14, stuff: SKIN.BARE });
      // Bones, picked clean, a knuckle to each end.
      for (let i = 0; i < 4; i++) {
        const [p, q] = [[-0.42 + i * 0.2, 0.5 + (i % 2) * 0.06, -0.2 - (i % 3) * 0.08], [-0.2 + i * 0.2, 0.7 - (i % 2) * 0.08, 0.36]];
        K.rod(p, q, [0.05, 0.04, 0.05][i % 3], T.ivory[3], { sides: 6, stuff: SKIN.BONE, ends: '' });
        for (const e of [p, q]) for (const s of [-1, 1]) K.of(SKIN.BONE).orb([e[0] + s * 0.05, e[1], e[2] + s * 0.012], 0.065, T.ivory[4], { rows: 4, sides: 5 });
      }
      K.of();
      return;
    }
    // Two by two: sewn square, a cord round the seam, a button pulled into the middle and a tassel at each corner.
    for (const [x, z, ramp, y, yaw] of [[-0.26, -0.04, T.red, 0.02, 0.2], [0.32, 0.26, T.violet, 0.02, -0.5], [0.05, -0.04, T.gold, 0.28, 0.7 + n * 0.2]]) K.in([x, y, z], { yaw, size: 0.86 }, () => {
      const r = (i) => { const q = (i / 16) * TAU; const c = Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q))); return 0.44 / c * (1 - 0.07 * Math.sin(q * 4 - TAU / 4)) * (c < 0.75 ? 0.98 : 0.92); };
      shell(K, 16, 4, (i, j) => { const q = (i / 16) * TAU; const f = [0.94, 1, 0.84, 0.44, 0][j]; return [Math.cos(q) * r(i) * f, [0, 0.13, 0.26, 0.32, 0.26][j], Math.sin(q) * r(i) * f]; }, null, { stuff: SKIN.CLOTH, wrap: true, paint: (i, j) => (j === 1 ? tone(ramp, 0.86) : tone(ramp, 0.4 + (j === 2 ? 0.2 : 0) + (i % 4 === 2 ? 0.1 : 0) - (j === 4 ? 0.2 : 0))) });
      K.turn([0, 0.25, 0], 'y', [[0.05, 0], [0.04, 0.03, T.gold[3]], [0, 0.04, T.gold[4]]], { sides: 6, stuff: SKIN.CLOTH });
      for (let k = 0; k < 4; k++) { const q = (k / 4 + 0.125) * TAU; const c = [Math.cos(q), Math.sin(q)]; K.rod([c[0] * 0.58, 0.13, c[1] * 0.58], [c[0] * 0.76, 0.03, c[1] * 0.76], [0.025, 0.055], T.gold[3], { sides: 4, stuff: SKIN.ROPE, ends: 'b' }); }
    });
  },
  // Drawings in a heap, or a crate of wheels.
  (K, G, n) => {
    if (n === 1) {
      const w = (l) => tone(T.wood, l);
      K.box(-0.54, 0, -0.54, 0.54, 0.74, 0.54, w(0.36), { stuff: SKIN.WOOD, grain: 'x', skip: 'nf' });
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.box(x * 0.54 - 0.06, 0, z * 0.54 - 0.06, x * 0.54 + 0.06, 0.8, z * 0.54 + 0.06, w(0.6), { stuff: SKIN.WOOD, skip: 'n' });
      K.face([[-0.5, 0.7, -0.5], [0.5, 0.7, -0.5], [0.5, 0.7, 0.5], [-0.5, 0.7, 0.5]], UP, 0xb09858, { stuff: SKIN.STRAW });
      cog(K, -0.14, 0.71, 0.12, 0.4, 8, 0.12, T.brass);
      cog(K, 0.2, 0.84, -0.14, 0.3, 7, 0.11, T.copper, 0.3);
      cog(K, 0.3, 0.71, 0.36, 0.17, 6, 0.1, T.steel, 0.2);
      return;
    }
    for (let i = 0; i < 14; i++) {
      const [x, z, y, a] = [(hash3(i, n, 1, 5) * 1.1 - 0.55) * (1 - i * 0.05), (hash3(i, n, 2, 5) * 1.1 - 0.55) * (1 - i * 0.05), 0.01 + i * 0.036, (hash3(i, n, 3, 5) - 0.5) * 2.4];
      const col = i % 5 ? tone(T.ivory, 0.6 + (i % 3) * 0.14) : T.blued[1];
      const tip = (k) => (hash3(i, n, k, 5) - 0.5) * i * 0.05;
      K.in([x, y, z], { yaw: a, pitch: tip(4), roll: tip(5) }, () => {
        K.next().of(SKIN.CLOTH).face([[-0.24, 0, -0.18], [0.24, 0, -0.18], [0.24, 0.02, 0.08], [0.14, 0.01, 0.18], [-0.24, 0, 0.18]], UP, col);
        K.face([[0.24, 0.02, 0.08], [0.14, 0.01, 0.18], [0.16, 0.08, 0.1]], [-1, 1, -1], shade(col, 0.84));
        for (let r = 0; r < 3; r++) K.of(SKIN.BARE).face([[-0.19, 0.006, -0.12 + r * 0.09], [0.1 - r * 0.05, 0.012, -0.12 + r * 0.09], [0.1 - r * 0.05, 0.012, -0.1 + r * 0.09], [-0.19, 0.006, -0.1 + r * 0.09]], UP, i % 5 ? T.blued[1] : T.ivory[3]);
        K.of();
      });
    }
  },
];
/** Three small things for each House, `k`; `n` which of them. All under 1 m from the middle to the edge. */
export function buildThing(k, n, P) {
  const [K, G] = bench(140 + k * 3 + n);
  THINGS[k](K, G, n, lookOf(P));
  return pieces(K, G);
}

/* ------------------------------------------------------------ the works, the Vestibule and the shaft ------------------------------------------------------------ */

/** The Oilery: a riveted copper tank with a glass to read it by and a tap to draw from. */
export function buildTank(P) {
  P = lookOf(P);
  const [K, G] = bench(170);
  const S = madeOf(P.trim);
  const o = [0, 0, 0];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) loft(K, [rect(0.5, 0.5, 0, 0.05, x, z), rect(0.44, 0.44, 0.1, 0.05, x, z), rect(0.26, 0.26, 0.2, 0.04, x, z), rect(0.26, 0.26, 0.86, 0.04, x, z)], (r) => T.iron[[2, 3, 2][r]], { stuff: SKIN.IRON, ends: '' });
  // Three courses of plate, a strap over each joint, and a domed lid.
  const c = (l) => tone(T.copper, l);
  const strap = (y) => [[1.5, y - 0.12, c(0.3)], [1.55, y - 0.11, tone(P.trim, 0.36)], [1.55, y + 0.11, tone(P.trim, 0.56)], [1.5, y + 0.12, tone(P.trim, 0.76)]].map(([r, h, col], i) => [r, h, col, i ? S : SKIN.BRASS]);
  K.turn(o, 'y', [[1.3, 0.66], [1.5, 0.74, c(0.3)], ...strap(0.92), [1.5, 2.1, c(0.5)], ...strap(2.24).slice(1), [1.5, 3.46, c(0.56)], ...strap(3.6).slice(1), [1.44, 3.86, c(0.6)], [1.2, 4.14, c(0.66)], [0.8, 4.34, c(0.72)], [0.36, 4.42, c(0.6)]], { sides: 30, stuff: SKIN.BRASS });
  turned(K, o, P.trim, [[0.4, 4.38], [0.4, 4.5, 0.5], [0.3, 4.54, 0.74], [0.12, 4.56, 0.5], [0.1, 4.64, 0.6], [0.22, 4.68, 0.6], [0.22, 4.76, 0.7], [0, 4.78, 0.8]], 12);
  for (const y of [0.92, 2.24, 3.6]) for (let k = 0; k < 20; k++) { const a = ((k + 0.5) / 20) * TAU; if (Math.abs(a - TAU / 4) > 0.16) rivets(K, [[Math.cos(a) * 1.55, y, Math.sin(a) * 1.55]], [Math.cos(a), 0, Math.sin(a)], 0.05, tone(P.trim, 0.84), { sides: 4, stuff: S }); }
  for (let k = 0; k < 9; k++) { const a = 0.4 + (k % 3) * 2.09 + (Math.floor(k / 3) % 2) * 1.05; const y = 1.04 + Math.floor(k / 3) * 1.33; if (k < 6) K.in(o, -a, () => K.box(1.48, y, -0.07, 1.525, y + 1.08, 0.07, c(0.4), { stuff: SKIN.BRASS, skip: 'nfd' })); }
  // The glass, marked, and how much there is.
  framed(K, oblong(0.17, 0.98, 2.24), [[0, 1.4, tone(P.trim, 0.4)], [0, 1.64, tone(P.trim, 0.5)], [0.03, 1.68, tone(P.trim, 0.8)], [0.07, 1.6, tone(P.trim, 0.3)]], { stuff: S });
  G.face([[-0.11, 1.32, 1.61], [0.11, 1.32, 1.61], [0.11, 2.5, 1.61], [-0.11, 2.5, 1.61]], Z, L.lamp[1], { tones: [0.6, 0.6, 1.1, 1.1] });
  K.face([[-0.11, 2.5, 1.61], [0.11, 2.5, 1.61], [0.11, 3.16, 1.61], [-0.11, 3.16, 1.61]], Z, T.ink[2], { stuff: SKIN.BARE });
  for (let k = 0; k < 8; k++) K.face([[-0.1, 1.44 + k * 0.22, 1.62], [k % 2 ? -0.02 : 0.05, 1.44 + k * 0.22, 1.62], [k % 2 ? -0.02 : 0.05, 1.47 + k * 0.22, 1.62], [-0.1, 1.47 + k * 0.22, 1.62]], Z, T.ivory[3], { stuff: SKIN.BARE });
  // The tap, with a red wheel to it, and a pan under.
  K.turn([0.7, 1.06, 0], 'z', [[0.2, 1.3], [0.2, 1.42, tone(P.trim, 0.5)], [0.1, 1.46, tone(P.trim, 0.7)], [0.1, 1.86, tone(P.trim, 0.56)], [0.13, 1.88, tone(P.trim, 0.5)], [0.13, 1.96, tone(P.trim, 0.7)], [0, 1.98, tone(P.trim, 0.6)]], { sides: 10, stuff: S });
  K.rod([0.7, 1.02, 1.8], [0.7, 0.8, 1.84], [0.08, 0.1], tone(P.trim, 0.5), { sides: 8, stuff: S });
  K.rod([0.7, 1.1, 1.68], [0.7, 1.3, 1.68], 0.035, tone(P.trim, 0.7), { sides: 5, stuff: S, ends: '' });
  K.turn([0.7, 1.3, 1.68], 'y', [[0.2, -0.03], [0.23, 0, T.red[3]], [0.2, 0.03, T.red[4]], [0.06, 0.03, T.red[3]], [0, 0.07, tone(P.trim, 0.8), S]], { sides: 12, stuff: SKIN.BRASS });
  return pieces(K, G);
}
/** Three casks, and what has dripped. */
export function buildCasks() {
  const [K] = bench(171);
  const cask = (x, y, n) => {
    const w = (l) => tone(T.wood, l + hash3(n, l * 10, 1, 171) * 0.06);
    const I = (l) => tone(T.iron, l);
    K.turn([x, y, 0], 'z', [[0.42, -0.7], [0.485, -0.54, w(0.44)], [0.5, -0.54, I(0.3), SKIN.IRON], [0.52, -0.42, I(0.6), SKIN.IRON], [0.51, -0.42, I(0.5), SKIN.IRON], [0.56, -0.2, w(0.5)], [0.575, -0.2, I(0.3), SKIN.IRON], [0.58, -0.09, I(0.6), SKIN.IRON], [0.57, -0.09, I(0.5), SKIN.IRON], [0.57, 0.09, w(0.56)], [0.58, 0.09, I(0.3), SKIN.IRON], [0.575, 0.2, I(0.6), SKIN.IRON], [0.56, 0.2, I(0.5), SKIN.IRON], [0.51, 0.42, w(0.5)], [0.52, 0.42, I(0.3), SKIN.IRON], [0.5, 0.54, I(0.6), SKIN.IRON], [0.485, 0.54, I(0.5), SKIN.IRON], [0.44, 0.7, w(0.5)], [0.4, 0.7, w(0.76)], [0.4, 0.64, w(0.3)]], { sides: 15, stuff: SKIN.WOOD, grain: 'along', staves: 15, spin: n * 0.02 });
    K.disc([x, y, 0.64], 'z', 0.41, w(0.5), { sides: 14, boards: 5, stuff: SKIN.WOOD, turn: 0.3 + n });
    K.disc([x, y, -0.7], [0, 0, -1], 0.42, w(0.34), { sides: 10, stuff: SKIN.WOOD });
  };
  cask(-0.6, 0.58, 0); cask(0.6, 0.58, 1); cask(0, 1.54, 2);
  // The spigot in the upper one, a drop at its lip, and the pool under it.
  K.turn([0, 1.38, 0.64], 'z', [[0.06, 0], [0.06, 0.05, T.brass[2]], [0.04, 0.06, T.brass[3]], [0.04, 0.22, T.brass[2]], [0, 0.23, T.brass[3]]], { sides: 7, stuff: SKIN.BRASS });
  K.rod([0, 1.38, 0.8], [0, 1.27, 0.81], [0.035, 0.045], T.brass[2], { sides: 6, stuff: SKIN.BRASS });
  K.rod([0, 1.4, 0.76], [0, 1.5, 0.76], 0.018, T.brass[3], { sides: 4, stuff: SKIN.BRASS, ends: '' });
  K.box(-0.07, 1.49, 0.745, 0.07, 1.525, 0.775, T.wood[4], { stuff: SKIN.WOOD });
  K.of(SKIN.BARE).orb([0, 1.22, 0.81], [0.022, 0.04, 0.022], 0x6a4a18, { rows: 3, sides: 5 });
  K.next().face(times(14, (k) => { const a = (k / 14) * TAU; const r = 0.26 + 0.08 * Math.sin(a * 3 + 1); return [0.04 + Math.cos(a) * r * 1.2, 0.012, 0.74 + Math.sin(a) * r * 0.6]; }), UP, 0x2a1c0c);
  K.of();
  // Wedges, so that they stay where they are.
  for (const [x, s] of [[-0.98, -1], [0.98, 1]]) sawn(K, [[0, 0], [0.24, 0], [0, 0.2]], (a, b, d) => [x + s * a, b, 0.2 + d], 0, 0.16, T.wood[3], { stuff: SKIN.WOOD, skip: (k) => k === 0 });
  return [K.part('solid')];
}
/** A ribbon of steel wound on itself, face on to +z: `n` turns out to R, `w` deep. */
function winding(K, R, n, w, ramp, { step: q = 14, spin = 0, r0 = 0.12 } = {}) {
  const at = round([0, 0, 0], 'z');
  const m = Math.round(n * q);
  const r = (i) => r0 + (R - r0) * Math.max(0, i / m);
  const t = ((R - r0) / n) * 0.56;
  const p = (i, inn, z) => at((i / q) * TAU + spin, Math.max(0.02, r(i) - inn), z);
  const c = (i, l) => { const h = 0.5 + 0.5 * Math.sin((i / q) * TAU * 2 + spin); return tone(ramp, l + h * 0.3); };
  K.next();
  shell(K, m, 1, (i, j) => p(i, j ? t : 0, w), null, { stuff: SKIN.BRASS, paint: (i) => c(i, 0.6) });
  shell(K, m, 1, (i, j) => p(i, t, j ? w : 0), null, { stuff: SKIN.BRASS, side: -1, paint: (i, j) => shade(c(i, 0.3), j ? 1 : 0.4) });
  shell(K, q, 1, (i, j) => p(m - q + i, 0, j ? w : 0), null, { stuff: SKIN.BRASS, paint: (i, j) => shade(c(i, 0.4), j ? 1 : 0.6) });
}
/** The Spring Store: a rack of them, 3.4 m wide, wound and waiting. */
export function buildSpringRack(seed) {
  const [K] = bench(180 + seed);
  const w = (l) => tone(T.wood, l);
  const W = { stuff: SKIN.WOOD };
  for (let i = 0; i < 6; i++) { const h = hash3(i, seed, 1, 181); K.box(-1.6 + i * 0.5333, 0.02, -0.5, -1.6 + (i + 1) * 0.5333, 4, -0.44, w(0.2 + h * 0.12), { ...W, skip: 'nfabd' }); }
  for (const x of [-1.6, 0, 1.6]) K.box(x - 0.1, 0, -0.5, x + 0.1, 4, 0.5, w(0.5), { ...W, skip: x ? 'nfa' : 'nfa' });
  K.box(-1.74, 4, -0.5, 1.74, 4.16, 0.54, w(0.66), { ...W, grain: 'x', skip: 'a' });
  for (let j = 0; j < 3; j++) {
    const y = 0.24 + j * 1.3;
    for (const s of [-1, 1]) {
      const [x0, x1] = s < 0 ? [-1.5, -0.1] : [0.1, 1.5];
      K.box(x0, y - 0.14, -0.44, x1, y, 0.46, w(0.56), { ...W, grain: 'x', skip: j ? 'abd' : 'nabd' });
      // A brass lip with a number on it, and what stands behind.
      K.box(x0, y - 0.12, 0.46, x1, y + 0.05, 0.49, T.brass[2], { stuff: SKIN.BRASS, skip: 'nabd' });
      K.face([[s * 0.8 - 0.14, y - 0.09, 0.494], [s * 0.8 + 0.14, y - 0.09, 0.494], [s * 0.8 + 0.14, y + 0.02, 0.494], [s * 0.8 - 0.14, y + 0.02, 0.494]], Z, T.ivory[3], { stuff: SKIN.CLOTH });
      strokes(K, romanStrokes(1 + ((j * 2 + (s > 0) + seed) % 9)), (a, b) => [s * 0.8 + a * 0.09, y - 0.035 + b * 0.09, 0.498], Z, 0.014, T.ink[1]);
      const n = hash3(j, s, seed, 6);
      const R = 0.34 + n * 0.2;
      K.in([s * 0.8 + (hash3(j, s, seed, 7) - 0.5) * 0.16, y + R, -0.24], 0, () => {
        winding(K, R, 3, 0.52, n > 0.6 ? T.violet : n > 0.3 ? T.blued : T.steel, { spin: n * 6 });
        K.turn([0, 0, 0], 'z', [[0.09, 0.1], [0.09, 0.54, T.brass[2]], [0.05, 0.57, T.brass[4]], [0, 0.57, T.brass[1]]], { sides: 7, stuff: SKIN.BRASS });
      });
    }
  }
  return [K.part('solid')];
}
/** A coil as tall as a hunter, stood on its end where it was let go: a flat bar wound five times, on an iron foot. */
export function buildCoil(seed) {
  const [K] = bench(190 + seed);
  const ramp = [T.blued, T.steel, T.violet][seed % 3];
  const at = round([0, 0, 0], 'y');
  hewn(K, [0, 0, 0], T.iron, [[0.9, 0], [0.9, 0.1, 0.4], [0.84, 0.16, 0.6], [0.6, 0.16, 0.5], [0.58, 0.02, 0.2]], 24, { stuff: SKIN.IRON });
  const [n, q, h] = [5.2, 22, 0.24];
  const m = Math.round(n * q);
  const rise = 2.42 - h;
  const p = (i, r, up) => { const t = i / m; const a = (i / q) * TAU; return at(a, r * (1 - Math.max(0, t * n - n + 0.5) * 0.12), 0.14 + rise * Math.max(0, (t * n - 0.3) / (n - 0.3)) + up * h * Math.min(1, 0.3 + i / 8)); };
  const c = (i, l) => { const g = 0.5 + 0.5 * Math.sin((i / q) * TAU + 1); return tone(ramp, l + g * 0.24); };
  // Its outer face a little hollow, its upper edge bright, and what is seen of the inside.
  shell(K, m, 2, (i, j) => p(i, [0.89, 0.86, 0.89][j], j / 2), null, { stuff: SKIN.BRASS, paint: (i, j) => c(i, [0.24, 0.4, 0.62][j]) });
  shell(K, m, 1, (i, j) => p(i, j ? 0.66 : 0.89, 1), null, { stuff: SKIN.BRASS, paint: (i, j) => c(i, j ? 0.5 : 0.7) });
  shell(K, m, 1, (i, j) => p(i, 0.66, j), null, { stuff: SKIN.BRASS, side: -1, paint: (i, j) => c(i, j ? 0.3 : 0.06) });
  shell(K, m, 1, (i, j) => p(i, j ? 0.89 : 0.66, 0), null, { stuff: SKIN.BRASS, paint: (i) => c(i, 0.04) });
  for (const [i, s] of [[m, 1]]) K.face([p(i, 0.66, 0), p(i, 0.89, 0), p(i, 0.89, 1), p(i, 0.66, 1)], sub(p(i, 0.8, 0.5), p(i - s, 0.8, 0.5)), c(i, 0.6), { stuff: SKIN.BRASS, rims: [1, 1, 1, 1] });
  return [K.part('solid')];
}
/** The Pattern Loft: wheels in pear wood, hung on their pegs in the order they were cut. */
export function buildPatternRack(seed) {
  const [K] = bench(200 + seed);
  const w = (l) => tone(T.wood, l);
  const W = { stuff: SKIN.WOOD };
  for (const x of [-1.7, 1.7]) K.box(x - 0.1, 0, -0.3, x + 0.1, 4.7, 0, w(0.42), { ...W, skip: 'na' });
  for (const [y0, y1] of [[4.5, 4.7], [2.3, 2.44], [0.2, 0.34]]) K.box(-1.8, y0, -0.28, 1.8, y1, 0.03, w(0.56), { ...W, grain: 'x', skip: 'a' });
  const pear = [0x6a3c20, 0x8a5530, 0xab7244, 0xc48e5c, 0xdcae7c];
  for (const [i, [x, y, R, n]] of [[-0.8, 3.4, 0.86, 16], [0.84, 3.5, 0.7, 12], [1.24, 1.4, 0.5, 9], [-1, 1.3, 0.72, 14], [0.2, 1.4, 0.58, 10]].entries()) {
    gear(K, [x, y, 0.15], n + (seed % 2), { axis: 'z', R, t: 0.18, deep: 0.13, rim: 0.2, hub: 0.24, spokes: 4 + ((i + seed) % 2), ramp: pear, l: 0.56, plain: true, stuff: SKIN.WOOD, turn: hash3(i, seed, 1, 201), bore: 0.05, pin: T.iron });
    // The batten its peg is in, the peg, and its number on a tag.
    K.box(x - 0.16, y - 0.09, -0.24, x + 0.16, y + 0.09, 0.03, w(0.36), { ...W, skip: 'a' });
    K.rod([x, y, 0.2], [x, y + 0.02, 0.34], [0.045, 0.05], T.iron[3], { sides: 5, stuff: SKIN.IRON });
    K.line([[x, y + 0.02, 0.31], [x + 0.03, y - 0.14, 0.3], [x + 0.03, y - 0.24, 0.29]], 0.008, T.ivory[2], { sides: 3, stuff: SKIN.ROPE, ends: false });
    K.face([[x - 0.06, y - 0.42, 0.28], [x + 0.12, y - 0.42, 0.28], [x + 0.12, y - 0.24, 0.29], [x - 0.06, y - 0.24, 0.29]], Z, T.ivory[3], { stuff: SKIN.CLOTH });
    strokes(K, romanStrokes(i + 1 + (seed % 3)), (a, b) => [x + 0.03 + a * 0.12, y - 0.33 + b * 0.11, 0.295], Z, 0.02, T.ink[1]);
  }
  return [K.part('solid')];
}
/** A drawing table, sloped, the drawing half inked. */
export function buildDraft() {
  const [K, G] = bench(210);
  const W = { stuff: SKIN.WOOD };
  const w = (l) => tone(T.wood, l);
  for (const x of [-0.9, 0.9]) {
    K.bar([x, 0, -0.62], [x, 1.62, -0.42], 0.13, 0.13, w(0.42), { up: Z, ...W, skip: 'nf' });
    K.bar([x, 0, 0.62], [x, 1.06, 0.5], 0.13, 0.13, w(0.42), { up: Z, ...W, skip: 'nf' });
    K.bar([x, 0.34, -0.56], [x, 0.34, 0.56], 0.1, 0.08, w(0.5), { up: UP, ...W, skip: 'nf' });
  }
  K.bar([-0.9, 0.34, 0], [0.9, 0.34, 0], 0.1, 0.1, w(0.5), { up: UP, ...W, skip: 'nf' });
  K.in([0, 1.4, 0], { pitch: Math.atan(0.55) }, () => {
    for (let i = 0; i < 4; i++) K.box(-1.2, -0.1, -1 + i * 0.5 + 0.005, 1.2, 0, -1 + (i + 1) * 0.5 - 0.005, w(0.52 + (i % 2) * 0.08), { ...W, grain: 'x', skip: '' });
    K.box(-1.2, 0, 0.94, 1.2, 0.06, 1, w(0.7), { ...W, skip: 'n' });
    // The sheet, pinned at its corners: a wheel in plan, its spokes, the sizes down the side.
    K.next().of(SKIN.CLOTH).face([[-1, 0.012, -0.84], [1, 0.012, -0.84], [1, 0.012, 0.86], [-1, 0.012, 0.86]], UP, tone(T.ivory, 0.8));
    const on = (x, y) => [x, 0.018, y];
    const ring = (r, wide, n = 24, to = 1) => stroke(K, times(n + 1, (k) => [-0.2 + Math.cos((k / n) * TAU * to) * r, Math.sin((k / n) * TAU * to) * r]), wide, on, UP, T.blued[1], { stuff: SKIN.BARE });
    ring(0.66, 0.03); ring(0.52, 0.02, 20, 0.7); ring(0.18, 0.026, 12);
    strokes(K, [...times(6, (k) => { const a = (k / 6) * TAU; return [-0.2 + Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.2 + Math.cos(a) * 0.62, Math.sin(a) * 0.62]; }), [-0.96, 0, 0.56, 0], [-0.2, -0.78, -0.2, 0.78]], on, UP, 0.014, T.blued[2]);
    strokes(K, times(7, (k) => [0.62, -0.6 + k * 0.13, 0.76 + hash3(k, 1, 1, 211) * 0.16, -0.6 + k * 0.13]), on, UP, 0.03, T.ink[1]);
    strokes(K, times(8, (k) => { const a = (k / 8) * TAU * 0.6; return [-0.2 + Math.cos(a) * 0.66, Math.sin(a) * 0.66, -0.2 + Math.cos(a) * 0.76, Math.sin(a) * 0.76]; }), on, UP, 0.05, T.blued[1]);
    rivets(K, [[-0.95, 0.01, -0.79], [0.95, 0.01, -0.79], [0.95, 0.01, 0.8], [-0.95, 0.01, 0.8]], UP, 0.035, T.brass[3], { sides: 5 });
    // A square laid across it, and a pair of dividers.
    K.box(-0.98, 0.012, 0.56, 0.98, 0.036, 0.64, T.wood[4], { ...W, grain: 'x', skip: 'n' });
    K.box(-1.1, 0.012, 0.42, -0.98, 0.05, 0.78, T.wood[3], { ...W, skip: 'n' });
    for (const s of [-1, 1]) K.rod([0.34, 0.06, 0.1], [0.34 + s * 0.09, 0.03, 0.44], [0.022, 0.006], T.brass[3], { sides: 4, stuff: SKIN.BRASS, ends: '' });
  });
  lampHead(K, G, [0.9, 2.05, -0.72], 0.13, 0.26, { ...HOUSE_LOOK[0], trim: T.brass }, { muntin: false, sides: 5 });
  return pieces(K, G);
}

/** A ball R across its half about `c`, each corner painted by where on it that is: `ink(unit direction)`. */
const world = (S, c, R, nu, nv, ink) => shell(S, nu, nv, (i, j) => { const [a, b] = [(i / nu) * TAU, (j / nv) * Math.PI]; const s = j % nv ? Math.sin(b) : 0; return [c[0] + Math.cos(a) * s * R, c[1] - Math.cos(b) * R, c[2] + Math.sin(a) * s * R]; }, null, { stuff: SKIN.BARE, wrap: true, smooth: 1, paint: (i, j, p) => ink(sub(p, c).map((v) => v / R)) });
/** A tone as linear light. */
const linear = (hex) => [16, 8, 0].map((b) => { const v = ((hex >> b) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** A face with a colour of its own for each corner. */
const painted = (K, pts, out, colors, o = {}) => {
  let n = [0, 0, 0];
  for (let k = 1; k < pts.length - 1; k++) n = go(n, cross(sub(pts[k], pts[0]), sub(pts[k + 1], pts[0])), 1);
  if (len3(n) < 1e-9) return;
  const turn = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
  const by = (a) => (turn ? a.slice().reverse() : a);
  const from = K.c.length;
  K.cutFace(by(pts), unit(go([0, 0, 0], n, turn ? -1 : 1)), 0xffffff, { ...o, norms: o.norms && by(o.norms) });
  by(colors).forEach((c, m) => linear(c).forEach((v, q) => { K.c[from + m * 3 + q] *= v; }));
};
/** What is left of a face where `f` is over 0, its corners [a, b]; `edge` is where it was cut. */
const cut = (pts, f) => {
  const v = pts.map(f);
  const out = [];
  const edge = [];
  pts.forEach((p, k) => {
    const m = (k + 1) % pts.length;
    if (v[k] > 0) out.push(p);
    if (v[k] > 0 !== v[m] > 0) { const t = v[k] / (v[k] - v[m]); const q = p.map((c, i) => c + (pts[m][i] - c) * t); out.push(q); edge.push(q); }
  });
  return { pts: out.length > 2 ? out : [], edge: edge.length === 2 ? edge : null };
};
/**
 * A skin of enamel sea with land standing out of it, laid over `cells` (faces in two numbers of their own). `at(q, h)` puts
 * such a point h out of the skin, `out(q)` is which way out is there, `land` is over 0 where it is land and `ink(q, land)`
 * paints it. Where `f` is under 0 there is no skin, and the break shows how `thick` it was; `back` paints its inside.
 */
function skinned(K, cells, { at, out, land, ink, coast, lift, f = null, thick = 0, broken = T.brass[3], back = null, stuff = SKIN.BRASS }) {
  const mid = (pts) => pts[0].map((_, i) => pts.reduce((s, p) => s + p[i], 0) / pts.length);
  const wall = ([p, q], from, h0, h1, c, S) => K.of(S).face([at(p, h0), at(q, h0), at(q, h1), at(p, h1)], sub(at(mid([p, q]), h0), at(from, h0)), c);
  for (const cell of cells) {
    for (const s of [1, -1]) {
      const part = cut(cell, (q) => s * land(q));
      const top = s > 0 ? lift : 0;
      const left = f && part.pts.length ? cut(part.pts, f) : part;
      if (left.pts.length) {
        const m = mid(left.pts);
        K.of(s > 0 ? stuff : SKIN.BARE);
        painted(K, left.pts.map((q) => at(q, top)), out(m), left.pts.map((q) => ink(q, s > 0 ? Math.max(0.001, land(q)) : Math.min(-0.001, land(q)))), { norms: left.pts.map(out) });
        if (f && left.edge) wall(left.edge, m, top, -thick, broken, SKIN.BRASS);
      }
      if (s > 0 && part.edge && part.pts.length && (!f || f(mid(part.edge)) > 0)) wall(part.edge, mid(part.pts), lift, -0.01, coast, SKIN.BRASS);
    }
    const whole = back && f ? cut(cell, f).pts : [];
    if (whole.length) { const m = mid(whole); K.of(SKIN.BRASS).face(whole.map((q) => at(q, -thick)), go([0, 0, 0], out(m), -1), back(m)); }
  }
  K.of();
}
/** The cells of a ball, by [round, up], `nu` by `rows` (the heights between them, -PI/2 to PI/2). */
const belts = (nu, rows) => rows.slice(1).flatMap((b1, j) => times(nu, (i) => {
  const [a0, a1, b0] = [((i / nu) * 2 - 1) * Math.PI, (((i + 1) / nu) * 2 - 1) * Math.PI, rows[j]];
  if (b0 < -1.57) return [[(a0 + a1) / 2, b0], [a1, b1], [a0, b1]];
  if (b1 > 1.57) return [[a0, b0], [a1, b0], [(a0 + a1) / 2, b1]];
  return [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
}));
const ballAt = ([a, b]) => [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
/** Six worlds, and how big each is. */
const WORLDS = [
  // Land and sea.
  { R: 0.9, land: (d) => vnoise(d[0] * 1.8 + 9, d[1] * 1.8 + d[2] * 1.3, 3) * 0.7 + vnoise(d[0] * 5 + 3, d[1] * 5 + d[2] * 3, 4) * 0.3 - 0.5, ink: (d, n) => (n > 0 ? mix(tone(T.green, 0.3 + n * 2.4), T.ivory[4], clamp((Math.abs(d[1]) - 0.84) * 12, 0, 1)) : tone(T.blued, 0.5 + n * 0.7)) },
  // Belts of cloud, and the storm that never leaves it.
  { R: 1.1, ink: (d) => { const spot = Math.hypot((Math.atan2(d[2], d[0]) - 1.2) * 1.2, (d[1] + 0.3) * 2.6); if (spot < 0.36) return tone(T.red, 0.8); const m = Math.sin(d[1] * 11 + (vnoise(d[0] * 2 + 7, d[1] * 5 + d[2] * 2, 5) - 0.5) * 2.4); return mix(T.copper[2], T.ivory[4], Math.max(0, Math.min(1, 0.5 + m * 0.9))); } },
  // A moon, all pits.
  { R: 0.74, ink: (d) => tone(T.slate, 0.66 + vnoise(d[0] * 3 + 4, d[1] * 3 + d[2] * 2, 7) * 0.5) },
  // Gold, with a hoop round it.
  { R: 1, ink: (d) => mix(T.gold[2], T.gold[4], Math.max(0, Math.min(1, 0.5 + Math.sin(d[1] * 13) * 0.8 + (vnoise(d[0] * 2 + 3, d[2] * 2 + 3, 8) - 0.5) * 0.6))) },
  // One that has not cooled.
  { R: 0.84, ink: (d) => tone(T.red, 0.06 + vnoise(d[0] * 3 + 6, d[1] * 3 + d[2] * 2, 11) * 0.4) },
  // Violet and sea green, one turning into the other.
  { R: 1.2, ink: (d) => { const a = Math.atan2(d[2], d[0]); return mix(T.violet[2], T.sea[3], Math.max(0, Math.min(1, 0.5 + 1.4 * Math.sin(a * 2 + d[1] * 5 + (vnoise(d[0] * 2 + 5, d[1] * 3 + d[2], 13) - 0.5) * 5)))); } },
];
/** The Sphere Store: a world on its stand. There are six, and none of them is this one. */
export function buildGlobe(k, stand = true) {
  k %= 6;
  const [K, G] = bench(220 + k, !stand);
  const { R, ink, land } = WORLDS[k];
  const close = stand && k !== 2;
  const c = [0, stand ? R + 0.9 : 0, 0];
  if (land) skinned(K.next(), belts(stand ? 26 : 20, times((stand ? 14 : 10) + 1, (j) => (j / (stand ? 14 : 10) - 0.5) * Math.PI)), { at: (q, h) => go(c, ballAt(q), R * (1 + h)), out: ballAt, land: (q) => land(ballAt(q)), ink: (q, n) => ink(ballAt(q), n), coast: T.gold[3], lift: 0.02, stuff: SKIN.BARE });
  else world(K, c, R, close ? 32 : 26, close ? 18 : 13, ink);
  const spot = (a, y) => { const q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; };
  const about = (d) => { const u = unit(cross(UP, d)); const v = cross(d, u); return (x, y, h = 0) => go(go(c, unit(go(go(d, u, x), v, y)), R * (1 + h)), d, 0); };
  if (k === 2) for (let i = 0; i < 9; i++) {
    // A pit: a floor in shadow with its rim thrown up round it.
    const d = spot(i * 2.4, 0.9 - i * 0.19);
    const [at, r] = [about(d), 0.12 + hash3(i, 1, 1, 221) * 0.16];
    const ring = (q, h) => times(9, (j) => at(Math.cos((j / 9) * TAU) * q, Math.sin((j / 9) * TAU) * q, h));
    const [a, b, e] = [ring(r * 1.3, 0.002), ring(r, 0.03), ring(r * 0.8, 0.006)];
    K.of(SKIN.BARE);
    for (let j = 0; j < 9; j++) { const m = (j + 1) % 9; K.face([a[j], a[m], b[m], b[j]], go(d, sub(b[j], go(c, d, R)), 1), T.slate[4]); K.face([b[j], b[m], e[m], e[j]], d, T.slate[2]); }
    K.face(e, d, tone(T.slate, 0.42));
    K.of();
  }
  if (k === 4) for (let i = 0; i < 22; i++) {
    // Cracks, and the light in them.
    const d = spot(i * 2.4, 0.94 - i * 0.088);
    const at = about(d);
    const q = hash3(i, 1, 2, 221) * TAU;
    stroke(G, times(5, (j) => { const t = (j / 4 - 0.5) * 0.9; const s = (hash3(i, j, 3, 221) - 0.5) * 0.26; return [Math.cos(q) * t - Math.sin(q) * s, Math.sin(q) * t + Math.cos(q) * s]; }), (t) => 0.02 + 0.07 * Math.sin(t * Math.PI), (x, y) => at(x, y, 0.006), d, L.ember[1 + (i % 3)], { stuff: SKIN.BARE });
  }
  if (k === 3) {
    // The hoop: three bands of ivory with gaps between, tilted, seen from both sides.
    const at = round(c, 'y');
    const p = (a, r) => { const q = at(a, r); return [q[0], q[1] + (q[0] - c[0]) * 0.3, q[2]]; };
    K.of(SKIN.BARE);
    for (const [r0, r1, l] of [[1.24, 1.36, 0.5], [1.39, 1.56, 0.86], [1.6, 1.7, 0.6]]) for (let i = 0; i < 36; i++) for (const s of [1, -1]) K.face([p((i / 36) * TAU, r0), p(((i + 1) / 36) * TAU, r0), p(((i + 1) / 36) * TAU, r1), p((i / 36) * TAU, r1)].map((q) => [q[0], q[1] + s * 0.012, q[2]]), [0, s, 0], tone(T.ivory, s > 0 ? l : l - 0.3));
    K.of();
  }
  if (!stand) return pieces(K, G);
  hewn(K, [0, 0, 0], T.wood, [[0.7, 0], [0.7, 0.08, 0.4], [0.62, 0.14, 0.66], [0.56, 0.2, 0.5], [0.24, 0.22, 0.6]], 16);
  // It hangs in a hoop of brass marked in degrees, and a wider one lies round it on two arms.
  const j = R + 0.1;
  turned(K, [0, 0, 0], T.brass, [[0.26, 0.2], [0.24, 0.26, 0.5], [0.12, 0.34, 0.7], [0.1, 0.52, 0.5], [0.17, 0.58, 0.6], [0.17, 0.64, 0.7], [0.1, 0.7, 0.5], [0.1, c[1] - j - 0.02, 0.5]], 10);
  const bands = (axis, r, w, t, n) => K.turn(c, axis, [[r + w, -t], [r + w, t, T.brass[3]], [r, t, T.brass[4]], [r, -t, T.brass[1]], [r + w, -t, T.brass[1]]], { sides: n, stuff: SKIN.BRASS });
  bands('z', j - 0.04, 0.1, 0.045, 36);
  bands('y', R + 0.12, 0.14, 0.035, 36);
  ticks(K, c, 'y', 0.036, R + 0.15, R + 0.23, 48, T.brass[0], { w: 0.022, every: 4 });
  for (const s of [-1, 1]) limb(K, [[s * 0.1, 0.62, 0], [s * (R * 0.7), 0.74, 0], [s * (R + 0.16), c[1] * 0.62 + 0.1, 0], [s * (R + 0.19), c[1] - 0.03, 0]], (t) => 0.06 - t * 0.02, T.brass[2], { sides: 6, up: Z, stuff: SKIN.BRASS });
  K.turn([0, c[1] + j, 0], 'y', [[0.07, 0], [0.09, 0.05, T.brass[3]], [0, 0.13, T.brass[4]]], { sides: 7, stuff: SKIN.BRASS });
  return pieces(K, G);
}
/** An arm that carries a world round: it reaches from the axis out to +x, `R` long, the world on its end. */
export function buildArm(R) {
  const [K] = bench(230, true);
  turned(K, [0, 0, 0], T.brass, [[0.2, -0.2], [0.28, -0.14, 0.36], [0.28, 0.14, 0.56], [0.2, 0.2, 0.76], [0.1, 0.2, 0.6]], 10);
  K.rod([-1, 0, 0], [R + 0.04, 0, 0], [0.09, 0.06], tone(T.brass, 0.6), { sides: 6, stuff: SKIN.BRASS, ends: '' });
  K.turn([-1, 0, 0], 'x', [[0, -0.2], [0.14, -0.15, T.brass[2]], [0.2, 0, T.brass[3]], [0.14, 0.15, T.brass[3]], [0.09, 0.17, T.brass[2]]], { sides: 8, stuff: SKIN.BRASS });
  K.rod([R, -0.06, 0], [R, 1, 0], [0.09, 0.05], T.steel[3], { sides: 6, stuff: SKIN.BRASS });
  return [K.part('solid')];
}
/** The post that the arms go round, and the sun on it. */
export function buildAxis() {
  const [K, G] = bench(231);
  const o = [0, 0, 0];
  hewn(K, o, T.night, [[1, 0], [1, 0.2, 0.4], [0.94, 0.3, 0.6], [0.8, 0.3, 0.5]], 24);
  turned(K, o, T.brass, [[0.9, 0.28], [0.9, 0.38, 0.4], [0.8, 0.46, 0.7], [0.4, 0.5, 0.5], [0.26, 0.66, 0.4], [0.2, 0.9, 0.6], ...[1, 2, 3].flatMap((y) => [[0.15, y + 0.02, 0.5], [0.24, y + 0.08, 0.4], [0.24, y + 0.16, 0.64], [0.15, y + 0.22, 0.74]]), [0.14, 3.98, 0.5], [0.3, 4.08, 0.4], [0.32, 4.16, 0.66], [0.2, 4.24, 0.7]], 14);
  ticks(K, o, 'y', 0.462, 0.56, 0.74, 24, T.brass[0], { w: 0.03, every: 2 });
  const c = [0, 4.8, 0];
  world(G, c, 0.6, 20, 11, (d) => tone(L.sun, 0.3 + vnoise(d[0] * 3 + 5, d[1] * 3 + d[2] * 2, 17) * 0.8));
  for (const axis of ['x', 'z']) hoop(K, c, axis, 0.72, 0.09, 0.07, T.gold, { sides: 30, back: true });
  K.turn([0, 5.52, 0], 'y', [[0.05, -0.05], [0.09, 0, T.gold[3]], [0, 0.08, T.gold[4]]], { sides: 7, stuff: SKIN.BRASS });
  return pieces(K, G);
}
/** The Vestibule of Hours: a clock in its case, 5 m. No two of them agree. */
export function buildClockCase(seed, P) {
  P = lookOf(P);
  const [K, G] = bench(240 + seed);
  const S = madeOf(P.trim);
  const w = (l) => tone(T.wood, l);
  const g = (l) => tone(P.trim, l);
  const W = { stuff: SKIN.WOOD };
  loft(K, [rect(1.7, 1.18, 0, 0, 0, -0.02), rect(1.7, 1.18, 0.42, 0, 0, -0.02), rect(1.24, 0.9, 0.56, 0, 0, -0.06)], (r) => w([0.36, 0.6][r]), { ...W, ends: '' });
  // The trunk: two sides, two posts, and the dark between them where the pendulum hangs.
  for (const s of [-1, 1]) { K.box(s * 0.53 - 0.09, 0.5, -0.5, s * 0.53 + 0.09, 2.9, 0.38, w(0.5), { ...W, skip: 'nfa' }); }
  K.box(-0.44, 0.52, -0.3, 0.44, 0.7, 0.36, w(0.4), { ...W, skip: 'nabd' });
  // Its back boards, up into the bonnet: some of the cases stand beside a way in, and are seen from behind.
  K.face([[-0.62, 0.5, -0.5], [0.62, 0.5, -0.5], [0.62, 3.04, -0.5], [-0.62, 3.04, -0.5]], [0, 0, -1], w(0.36), W);
  K.face([[-0.44, 0.7, -0.26], [0.44, 0.7, -0.26], [0.44, 2.9, -0.26], [-0.44, 2.9, -0.26]], Z, tone(T.ink, 0.5), { stuff: SKIN.BARE });
  for (const [y, t] of [[0.66, 0.08], [2.76, 0.08]]) K.box(-0.46, y, 0.3, 0.46, y + t, 0.42, g(0.6), { stuff: S, skip: 'abd' });
  for (const s of [-1, 1]) {
    const y = 1.1 + hash3(seed, s, 1, 8);
    K.line([[s * 0.26, y, 0.06], [s * 0.26, 2.84, 0.06]], 0.014, g(0.8), { sides: 3, stuff: S, ends: false });
    K.turn([s * 0.26, y - 0.5, 0.06], 'y', [[0, -0.05], [0.1, 0, g(0.4)], [0.11, 0.04, g(0.6)], [0.11, 0.44, g(0.56)], [0.08, 0.48, g(0.8)], [0, 0.52, g(0.7)]], { sides: 5, stuff: S });
  }
  K.bar([0, 1.2, 0.18], [0, 2.84, 0.18], 0.045, 0.03, T.steel[3], { up: Z, stuff: SKIN.BRASS, skip: 'nfa' });
  K.turn([0, 1.1, 0.14], 'z', [[0.2, 0], [0.24, 0.05, g(0.5)], [0.2, 0.1, g(0.8)], [0, 0.12, g(0.6)]], { sides: 14, stuff: S });
  // The hood, its cornices, and a bonnet with a gilt ball on it.
  K.box(-0.78, 3.04, -0.56, 0.78, 4.34, 0.48, w(0.44), { ...W, skip: 'nf' });
  const lip = (y0, y1, x, z, l) => loft(K, [rect(x * 2 - 0.12, z - 0.06 + 0.56, y0, 0, 0, (z - 0.06 - 0.56) / 2), rect(x * 2, z + 0.56, y0 + (y1 - y0) * 0.5, 0, 0, (z - 0.56) / 2), rect(x * 2, z + 0.56, y1, 0, 0, (z - 0.56) / 2)], (r) => g(l + r * 0.14), { stuff: S, end: g(l + 0.2) });
  lip(2.9, 3.06, 0.88, 0.56, 0.4);
  lip(4.3, 4.44, 0.88, 0.56, 0.4);
  const arch = times(11, (k) => { const x = 0.82 - (k / 10) * 1.64; return [x, 4.42 + 0.46 * Math.cos(x * 1.7)]; });
  sawn(K, [[-0.82, 4.42], [0.82, 4.42], ...arch], (x, y, d) => [x, y, d], -0.5, 0.46, w(0.6), { ...W, skip: (k) => k === 0, edge: w(0.5) });
  strokes(K, arch.slice(0, -1).map((p, k) => [p[0] * 0.86, p[1] - 0.09, arch[k + 1][0] * 0.86, arch[k + 1][1] - 0.09]), (x, y) => [x, y, 0.466], Z, 0.03, g(0.7), { stuff: S });
  K.turn([0, 4.86, 0.2], 'y', [[0.1, 0], [0.05, 0.05, g(0.5)], [0.11, 0.12, g(0.7)], [0, 0.22, g(0.8)]], { sides: 6, stuff: S });
  for (const s of [-1, 1]) K.turn([s * 0.7, 3.06, 0.5], 'y', [[0.07, 0], [0.05, 0.08, g(0.6)], [0.05, 1.12, g(0.5)], [0.07, 1.24, g(0.7)]], { sides: 5, stuff: S });
  // The face: ivory lit from behind, the hours, the hands at an hour of its own.
  const o = [0, 3.7, 0.44];
  K.turn(o, 'z', [[0.62, 0.03], [0.62, 0.12, g(0.5)], [0.57, 0.16, g(0.8)], [0.52, 0.12, g(0.3)]], { sides: 24, stuff: S });
  G.disc([0, 3.7, 0.565], 'z', 0.53, tone(T.ivory, 0.85), { sides: 24 });
  hours(K, o, 'z', 0.13, 0.42, 0.12, T.ink[1], { w: 0.018 });
  hand(K, [0, 3.7, 0.58], hash3(seed, 2, 3, 4) * TAU, 0.28, 0.05, T.ink[0], { t: 0.012 });
  hand(K, [0, 3.7, 0.592], hash3(seed, 3, 3, 4) * TAU, 0.42, 0.035, T.ink[0], { t: 0.012 });
  return pieces(K, G);
}
/**
 * The engraved world, by metres over its skin: over 0 where it is land. Seas are blue enamel, the land worked brass with a
 * bright coast.
 */
const landAt = (u, v) => vnoise(u * 0.32 + 3, v * 0.42 + 5, 21) * 0.7 + vnoise(u * 0.9, v * 0.9, 22) * 0.3 - 0.49;
const worldInk = (u, v, n) => (n > 0 ? tone(T.brass, 0.42 + vnoise(u * 1.3 + 2, v * 1.3 + 4, 23) * 0.36) : tone(T.blued, 0.16 + clamp(1 + n * 5, 0, 1) * 0.16 + vnoise(u * 0.7 + 8, v * 0.7 + 8, 24) * 0.1));
/** A mountain beaten out of the plate: `put(e, n, h)` is a point about its foot. Slate, lit on one side, white on top. */
const mountain = (K, put, r, h, seed) => {
  const top = put((hash3(seed, 1, 1, 250) - 0.5) * r * 0.4, (hash3(seed, 2, 1, 250) - 0.5) * r * 0.4, h);
  const m = 7;
  const ring = (q, l) => times(m, (k) => { const a = ((k + (hash3(k, seed, 2, 250) - 0.5) * 0.5) / m) * TAU; const w = r * q * (k % 2 ? 0.8 : 1.12); const p = put(Math.cos(a) * w, Math.sin(a) * w, h * l); return l ? lerp3(p, top, 0.12) : p; });
  const [a, b] = [ring(1, 0), ring(0.42, 0.62)];
  K.next();
  for (let k = 0; k < m; k++) {
    const j = (k + 1) % m;
    const out = sub(lerp3(a[k], a[j], 0.5), lerp3(top, a[k], 0));
    const c = tone(T.slate, 0.4 + (k % 2) * 0.3 + hash3(k, seed, 3, 250) * 0.2);
    const n = go(out, sub(put(0, 0, 1), put(0, 0, 0)), r * 1.4);
    K.of(SKIN.STONE).face([a[k], a[j], b[j], b[k]], n, c, { rims: [0, 1, 0, 1] });
    K.face([b[k], b[j], top], n, tone(T.ivory, 0.7 + (k % 2) * 0.3), { rims: [0, 1, 1] });
  }
  K.of();
};
/** A piece of the sphere's own shell, bent and standing where it came down: seas and coast on it, brass at the break. */
export function buildShell(seed, size = 3) {
  const [K] = bench(250 + seed);
  const R = size * 1.7;
  const back = ([x, y]) => Math.sqrt(Math.max(0.01, R * R - x * x - (y - size * 0.4) ** 2));
  const out = (q) => [q[0] / R, (q[1] - size * 0.4) / R, back(q) / R];
  const at = (q, h) => go([q[0], q[1], 0.4 - R + back(q)], out(q), h + 0.13);
  const f = ([x, y]) => Math.min(size / 2 - 0.2 * Math.abs(Math.sin(y * 5 + seed)) - Math.abs(x), size - 0.3 + 0.3 * Math.sin(x * 4 + seed) + 0.2 * Math.sin(x * 9 + seed * 2) - Math.abs(x) * 0.5 - y);
  const n = Math.round(size * 3);
  const g = (size + 0.4) / n;
  const cells = times(n * n, (k) => { const [i, j] = [k % n, Math.floor(k / n)]; const [x, y] = [-size / 2 - 0.2 + i * g, j * g]; return [[x, y], [x + g, y], [x + g, y + g], [x, y + g]]; });
  const land = (q) => landAt(q[0] + seed * 7, q[1]);
  skinned(K.next(), cells, { at, out, land, ink: (q, l) => worldInk(q[0] + seed * 7, q[1], l), coast: T.gold[4], lift: 0.06, f, thick: 0.26, back: ([x, y]) => tone(T.brass, Math.abs(mod(x * 1.2, 1) - 0.5) < 0.16 ? 0.4 : 0.2 + hash3(Math.floor(x * 2), Math.floor(y * 2), seed, 251) * 0.1) });
  const free = (q, r) => f(q) > r;
  // Waves cut in the sea, mountains on the land, ribs behind.
  for (let j = 1; j < size * 3; j++) for (let i = 0; i < size * 1.6; i++) {
    const [x, y] = [-size / 2 + (i + (j % 2) * 0.5) * 0.62, j * 0.33];
    const pts = times(4, (k) => [x + k * 0.13, y + (k % 2 ? 0.045 : -0.02)]);
    if (pts.every((q) => land(q) < -0.03 && free(q, 0.08))) stroke(K, pts, 0.035, (a, b) => at([a, b], 0.008), out([x, y]), tone(T.blued, 0.66), { stuff: SKIN.BARE });
  }
  for (let k = 0; k < size * 5; k++) { const q = [(hash3(k, seed, 1, 252) - 0.5) * size, hash3(k, seed, 2, 252) * size]; if (land(q) > 0.09 && free(q, 0.26)) mountain(K, (e, m, h) => at([q[0] + e, q[1] + m], 0.06 + h), 0.24, 0.26, seed * 40 + k); }
  for (let i = -3; i < 4; i++) for (let j = 0; j < n; j++) {
    const [x, y0, y1] = [i * 0.8333 + 0.4, j * g, (j + 1) * g];
    if (free([x, (y0 + y1) / 2], 0.1)) K.of(SKIN.BRASS).face([[x - 0.07, y0], [x + 0.07, y0], [x + 0.07, y1], [x - 0.07, y1]].map((q) => at(q, -0.32)), [0, 0, -1], tone(T.brass, 0.6));
  }
  K.of();
  return [K.part('solid')];
}

/* ------------------------------------------------------------ the Sun Engine ------------------------------------------------------------ */

/** The wheel that all the others drive: it lies under the floor and shows wherever the floor has gone. 33 m across its half. */
export function buildGreatRing() {
  const [K] = bench(260, true);
  const o = [0, 0, 0];
  const at = round(o, 'y');
  const n = 120;
  gear(K, o, n, { R: 33.4, t: 1, deep: 1.1, rim: 1, spokes: 0, bare: false, plain: true, ramp: T.gold, l: 0.5, hub: 0 });
  // Two rims and thirty-six bars between them, with the light coming up through the windows.
  const rim = (r0, r1, ramp, l) => K.turn(o, 'y', [[r1, -0.5], [r1, 0.42, tone(ramp, l - 0.2)], [r1 - 0.12, 0.5, tone(ramp, l + 0.2)], [r0 + 0.12, 0.5, tone(ramp, l)], [r0, 0.42, tone(ramp, l + 0.16)], [r0, -0.5, tone(ramp, l - 0.3)]], { sides: 144, stuff: SKIN.BRASS });
  rim(31, 32.31, T.gold, 0.5);
  rim(27.6, 28.4, T.brass, 0.5);
  K.of(SKIN.BRASS);
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * TAU;
    const p = (r, s, y) => at(a + (s * (0.42 + Math.abs(r - 29.7) * 0.34)) / r, r, y);
    const rs = [28.3, 29, 29.7, 30.4, 31.1];
    K.next();
    for (let i = 0; i < 4; i++) {
      K.face([p(rs[i], -1, 0.36), p(rs[i], 1, 0.36), p(rs[i + 1], 1, 0.36), p(rs[i + 1], -1, 0.36)], UP, tone(T.brass, 0.5), { rims: [0, 1, 0, 1] });
      for (const s of [-1, 1]) K.face([p(rs[i], s, -0.5), p(rs[i + 1], s, -0.5), p(rs[i + 1], s, 0.36), p(rs[i], s, 0.36)], at(a + (s * TAU) / 4, 1), tone(T.brass, 0.26));
    }
    // A star let into the outer rim over each bar, and a stud either side of it.
    spark(K, (x, y) => at(a + x / 31.65, 31.65 + y, 0.506), UP, 0, 0, 0.44, T.night[2], { short: 0.4 });
    rivets(K, [-1, 1].flatMap((s) => [at(a + (s * 0.9) / 31.65, 31.65, 0.5), at(a + (s * 1.8) / 31.65, 31.65, 0.5)]), UP, 0.11, tone(T.gold, 0.9), { sides: 5 });
    K.of(SKIN.BRASS);
  }
  K.of();
  ticks(K, o, 'y', 0.505, 27.8, 28.2, 360, T.brass[0], { w: 0.08, every: 5 });
  return [K.part('solid')];
}
/** The caged sun, about (0, 0, 0): 2.2 m of light and the bars round it. */
export function buildSun() {
  const [K, G] = bench(261, true);
  const o = [0, 0, 0];
  // Its face boils: brighter cells with darker lanes between, and two spots.
  world(G, o, 2.2, 44, 24, (d) => { const n = vnoise(d[0] * 3.1 + 5, d[1] * 3.1 + d[2] * 2.4, 17) * 0.6 + vnoise(d[0] * 8 + 5, d[1] * 8 + d[2] * 6, 18) * 0.4; return tone(L.sun, 0.12 + n * 1.05); });
  for (const [k, axis] of ['x', 'z', 'y'].entries()) {
    const r = 2.62 + k * 0.05;
    K.turn(o, axis, [[r + 0.12, -0.15], [r + 0.12, 0.15, tone(T.gold, 0.6)], [r + 0.05, 0.19, tone(T.gold, 0.9)], [r - 0.05, 0.19, tone(T.gold, 0.7)], [r - 0.1, 0.13, tone(T.gold, 0.4)], [r - 0.1, -0.13, tone(T.gold, 0.3)], [r - 0.05, -0.19, tone(T.gold, 0.4)], [r + 0.05, -0.19, tone(T.gold, 0.5)], [r + 0.12, -0.15, tone(T.gold, 0.6)]], { sides: 48, stuff: SKIN.BRASS });
    const at = round(o, axis);
    for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; rivets(K, [at(a, r + 0.12)], at(a, 1), 0.06, tone(T.gold, 0.96), { sides: 5 }); }
  }
  for (const s of [-1, 1]) K.turn([0, s > 0 ? 2.7 : -2.7, 0], 'y', s > 0 ? [[0.3, 0], [0.3, 0.08, tone(T.gold, 0.6)], [0.16, 0.16, tone(T.gold, 0.8)], [0.22, 0.26, tone(T.gold, 0.6)], [0, 0.44, tone(T.gold, 0.9)]] : [[0, -0.44], [0.22, -0.26, tone(T.gold, 0.4)], [0.16, -0.16, tone(T.gold, 0.4)], [0.3, -0.08, tone(T.gold, 0.3)], [0.3, 0, tone(T.gold, 0.5)]], { sides: 12, stuff: SKIN.BRASS });
  return pieces(K, G);
}
/** A ring of the great armillary, `R` out, lying flat, one world on it. It hangs overhead, so its marks are on the underside. */
export function buildOrbit(R, k) {
  const [K] = bench(262 + k, true);
  const o = [0, 0, 0];
  const ramp = k % 2 ? T.gold : T.brass;
  const n = Math.round(R * 4 + 28);
  const c = (l) => tone(ramp, l);
  // A band with a rim to each side under it; night enamel lies in the hollow, marked off in days, a star for every month.
  K.turn(o, 'y', [[R, -0.2], [R, 0.2, c(0.6)], [R - 0.5, 0.2, c(0.8)], [R - 0.5, -0.2, c(0.4)], [R - 0.41, -0.2, c(0.9)], [R - 0.38, -0.13, c(0.4)], [R - 0.12, -0.13, tone(T.night, 0.5), SKIN.BARE], [R - 0.09, -0.2, c(0.3)], [R, -0.2, c(0.9)]], { sides: n, stuff: SKIN.BRASS });
  const under = round(o, 'y');
  const down = [0, -1, 0];
  for (let i = 0; i < 96; i++) { const a = (i / 96) * TAU; const w = 0.02 / R; const r0 = R - (i % 4 ? 0.3 : 0.37); K.face([under(a - w, r0, -0.137), under(a + w, r0, -0.137), under(a + w, R - 0.13, -0.137), under(a - w, R - 0.13, -0.137)], down, c(1), { stuff: SKIN.BRASS }); }
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; spark(K, (x, y) => under(a + x / R, R - 0.25 + y, -0.142), down, 0, 0, 0.14, T.ivory[4], { short: 0.4 }); }
  // The world on it, in a clasp.
  const p = [R - 0.25, 0, 0];
  const ink = [(d) => mix(T.blued[1], T.blued[4], clamp(vnoise(d[0] * 2 + 5, d[1] * 4 + d[2] * 2, 27) * 2 - 0.5, 0, 1)), (d) => mix(T.red[1], T.red[4], clamp(0.5 + Math.sin(d[1] * 9 + d[0] * 2) * 0.6, 0, 1)), (d) => (vnoise(d[0] * 2 + 3, d[1] * 2 + d[2] * 2, 28) > 0.5 ? T.green[3] : T.green[1])][k % 3];
  world(K, p, 0.7, 20, 12, ink);
  K.turn(p, 'x', [[0.8, -0.06], [0.8, 0.06, c(0.7)], [0.7, 0.06, c(0.9)], [0.7, -0.06, c(0.4)], [0.8, -0.06, c(0.4)]], { sides: 24, stuff: SKIN.BRASS });
  return [K.part('solid')];
}

/* ------------------------------------------------------------ the sphere that fell ------------------------------------------------------------ */

/** The Fallen Sphere: how far across its half is, how high its middle stands over the grass, and where in it the gate is. */
export const SPHERE = { R: 8.6, up: 5.2, gate: 6.4 };
/**
 * The world as somebody made it, in brass and blue enamel, as big as a house: seas, a coast, mountains that stand out from
 * it, one small town with its lamps lit, and the writing round its middle. It is broken open on its south side, and what
 * is left of the works shows in the break. y 0 is the grass, its middle at x 0, z 0.
 */
export function buildFallenSphere() {
  const { R, up } = SPHERE;
  const [K, G] = bench(270);
  // It lies a little over on its side.
  const [ct, st, cp, sp] = [Math.cos(0.3), Math.sin(0.3), Math.cos(0.34), Math.sin(0.34)];
  const out = (q) => { const [x1, y2, z2] = ballAt(q); const y1 = y2 * cp - z2 * sp; return [x1 * ct - y1 * st, x1 * st + y1 * ct, y2 * sp + z2 * cp]; };
  const at = (q, h) => go([0, up, 0], out(q), R + h);
  // The break: wide at the grass, closing over the gate, its edge in teeth where the plates let go. Two plates are gone from the top as well.
  const f = (q) => {
    const [x, y, z] = at(q, 0);
    const jag = Math.abs(mod(y * 0.7 + x * 0.2, 1) - 0.5) * 1.3 + Math.sin(y * 2.1 + x) * 0.3;
    const gate = Math.abs(x + (y - 4) * 0.12) - (6.1 - Math.max(0, y - 3.4) * 0.72 - jag);
    const hole = y > up + 4 ? Math.hypot(x + 4.2, z + 1.4) - (1.7 + Math.sin(Math.atan2(z + 1.4, x + 4.2) * 5) * 0.4) : 1;
    return Math.min(z > 1 ? gate : Math.max(gate, 0.6), hole, y + 0.4);
  };
  const long = ([a, b]) => a * R * Math.max(0.3, Math.cos(b));
  const town = [6.6, 4.6];
  const near = (q) => Math.hypot(long(q) - town[0], (q[1] * R - town[1]) * 1.1);
  const land = (q) => Math.max(landAt(long(q) * 0.72 + 4, q[1] * R * 0.72), (2.95 - near(q)) * 0.2);
  const ink = (q, n) => worldInk(long(q) * 0.72 + 4, q[1] * R * 0.72, n);
  const back = (q) => tone(T.brass, 0.1 + vnoise(q[0] * 5 + 9, q[1] * 6 + 9, 271) * 0.24);
  // Its plates: a belt of them round the middle for the writing, and the world over and under it. Cut finer along the break.
  const M = 1.62 / R;
  const nu = 84;
  const cap = times(16, (j) => M + (j / 15) * (Math.PI / 2 - M));
  const split = (cell) => { if (cell.length < 4 || cell.every((q) => f(q) > 0.75) || cell.every((q) => f(q) < -0.75)) return [cell]; const w = (i, j) => { const [s, t] = [i / 3, j / 3]; return [0, 1].map((c) => (cell[0][c] * (1 - s) + cell[1][c] * s) * (1 - t) + (cell[3][c] * (1 - s) + cell[2][c] * s) * t); }; return times(9, (k) => { const [i, j] = [k % 3, Math.floor(k / 3)]; return [w(i, j), w(i + 1, j), w(i + 1, j + 1), w(i, j + 1)]; }); };
  const cut2 = { at, out, f, thick: 0.5, back, lift: 0.2, coast: T.gold[4] };
  skinned(K.next(), [cap, cap.map((b) => -b).reverse()].flatMap((rows) => belts(nu, rows)).flatMap(split), { ...cut2, land, ink });
  const belt = [-1.62, -1.4, -0.12, 0.12, 1.4, 1.62].map((v) => v / R);
  for (const [k, l] of [[0, 1], [1, -1], [2, 1], [3, -1], [4, 1]]) skinned(K.next(), belts(nu, [belt[k], belt[k + 1]]).flatMap(split), { ...cut2, lift: 0.07, land: () => l, ink: () => (l > 0 ? tone(T.gold, 0.7) : tone(T.night, 0.3)) });
  const whole = (q, r = 0.1) => f(q) > r;
  const pin = (q) => { const d = out(q); const [e, n] = [unit(sub(at([q[0] + 0.01, q[1]], 0), at([q[0] - 0.01, q[1]], 0))), unit(sub(at([q[0], q[1] + 0.01], 0), at([q[0], q[1] - 0.01], 0)))]; return (x, y, h = 0) => go(go(at(q, h), e, x), n, y); };
  // The two lines written round its middle: dwarf letters above, cut square, and elf letters under them that never lift the pen.
  for (let k = 0; k < 45; k++) {
    const q = [((k + 0.5) / 45) * TAU - Math.PI, 0.76 / R];
    if (!whole(q, 0.5)) continue;
    const p = pin(q);
    const h = (i) => hash3(k, i, 7, 3);
    strokes(G, [[-0.28, -0.4, -0.28, 0.4], ...(h(1) > 0.3 ? [[-0.2, 0.4, 0.28, h(5) > 0.5 ? 0.4 : 0.1]] : []), ...(h(2) > 0.5 ? [[-0.2, 0, 0.2, 0]] : []), ...(h(3) > 0.4 ? [[0.28, h(4) > 0.5 ? -0.4 : 0, 0.28, 0.32]] : []), ...(h(4) > 0.6 ? [[-0.2, -0.4, 0.2, -0.4]] : [])], (x, y) => p(x, y, 0.02), out(q), 0.13, L.lamp[1]);
  }
  const pen = (pts, w) => pts.slice(1).forEach((b, i) => { const a = pts[i]; const q = [(a[0] + b[0]) / 2 / R, (a[1] + b[1]) / 2 / R]; if (whole(q, 0.3)) stroke(G, [a, b], w, (x, y) => at([x / R, y / R], 0.02), out(q), L.star[1], { stuff: SKIN.BARE }); });
  const C = Math.PI * R;
  pen(times(241, (i) => { const u = (i / 240) * 2 * C - C; return [u, -0.76 + Math.sin(u * 3.1) * 0.24 + Math.sin(u * 1.3) * 0.1]; }), 0.1);
  for (let k = 0; k < 25; k++) { const u = (k + 0.5) * 2.16 - C; pen(times(10, (i) => { const a = (i / 9) * TAU; return [u + Math.cos(a) * 0.3, -0.54 + Math.sin(a) * 0.26]; }), 0.08); const q = [(u + 1.08) / R, -1.2 / R]; if (whole(q, 0.3)) spark(G, (x, y) => pin(q)(x, y, 0.02), out(q), 0, 0, 0.17, L.star[2], { short: 0.5 }); }
  // Waves cut in the seas.
  for (let j = -26; j < 27; j++) {
    const b = (j * 0.46) / R;
    if (Math.abs(b) < M + 0.03 || Math.abs(b) > 1.4) continue;
    const m = Math.round((TAU * R * Math.cos(b)) / 1.5);
    for (let i = 0; i < m; i++) {
      const a = ((i + (j & 1) * 0.5) / m) * TAU - Math.PI;
      const pts = times(5, (k) => [a + (k * 0.27) / (R * Math.cos(b)), b + (k % 2 ? 0.1 : 0) / R]);
      if (pts.every((q) => land(q) < -0.02 && whole(q, 0.2))) stroke(K, pts, (t) => (0.03 + 0.06 * Math.sin(t * Math.PI)) / R, (x, y) => at([x, y], 0.015), out(pts[2]), tone(T.blued, 0.66), { stuff: SKIN.BARE });
    }
  }
  // Twelve seams from pole to pole, riveted down both sides.
  for (let k = 0; k < 12; k++) for (let j = 0; j < 30; j++) {
    const [a, rows] = [(k / 12) * TAU - Math.PI, j < 15 ? cap : cap.map((b) => -b)];
    const [b0, b1] = [rows[j % 15], rows[(j % 15) + 1]];
    const q = [a, (b0 + b1) / 2];
    if (Math.abs(q[1]) > 1.35 || ![b0, q[1], b1].every((b) => whole([a, b], 0.15)) || near(q) < 3) continue;
    const top = [b0, b1].map((b) => (land([a, b]) > 0 ? 0.2 : 0) + 0.02);
    const w = (b) => 0.11 / (R * Math.cos(b));
    K.of(SKIN.BRASS).face([at([a - w(b0), b0], top[0]), at([a + w(b0), b0], top[0]), at([a + w(b1), b1], top[1]), at([a - w(b1), b1], top[1])], out(q), tone(T.brass, 0.3));
    for (const s of [-1, 1]) rivets(K, [at([a + s * w(q[1]) * 2, q[1]], top[0] - 0.02)], out(q), 0.06, tone(T.gold, 0.8), { sides: 4 });
  }
  // Mountains, wherever the land is far enough from the sea.
  for (let i = -18; i < 18; i++) for (let j = -8; j < 9; j++) {
    const [u, v] = [(i + 0.5 + (hash3(i, j, 1, 272) - 0.5) * 0.5) * 1.5, (j + 0.5 + (hash3(i, j, 2, 272) - 0.5) * 0.5) * 1.5];
    const b = v / R;
    const q = [u / (R * Math.max(0.3, Math.cos(b))), b];
    if (Math.abs(v) < 2.6 || Math.abs(b) > 1.4 || Math.abs(q[0]) > 3.05 || near(q) < 3.7 || land(q) < 0.07 || !whole(q, 0.9)) continue;
    const size = 0.6 + hash3(i, j, 3, 272) * 0.45;
    const p = pin(q);
    mountain(K, (e, n, h) => p(e, n, 0.16 + h), size, size * 1.1, i * 31 + j + 700);
  }
  // The town: a wall, streets, houses with their roofs on and their lamps lit, and in the middle the tower.
  const c = [town[0] / (R * Math.cos(town[1] / R)), town[1] / R];
  const p = pin(c);
  const d = out(c);
  const flat = (x, y, h) => go(p(x, y, 0.1), d, h - (x * x + y * y) / (2 * R));
  const block = (x, y, w, l, h0, h1, S, col, o = {}) => { const P = [h0, h1].flatMap((h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => flat(x + i * w, y + j * l, h))); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) S.next().face([P[a], P[b], P[b + 4], P[a + 4]], sub(lerp3(P[a], P[b], 0.5), flat(x, y, h0)), col, o); return P.slice(4); };
  for (let k = 0; k < 20; k++) {
    if (k === 15) continue;
    const [a0, a1] = [(k / 20) * TAU, ((k + 1) / 20) * TAU];
    const w = (a, r, h) => flat(Math.cos(a) * r, Math.sin(a) * r * 0.92, h);
    K.next().of(SKIN.STONE);
    for (const [r, s] of [[2.72, 1], [2.5, -1]]) K.face([w(a0, r, 0.06), w(a1, r, 0.06), w(a1, r, 0.42), w(a0, r, 0.42)], sub(w((a0 + a1) / 2, 3 * s, 0), w((a0 + a1) / 2, 0, 0)), tone(T.ivory, s > 0 ? 0.7 : 0.4), { rims: [0, 0, 1, 0] });
    K.face([w(a0, 2.5, 0.42), w(a1, 2.5, 0.42), w(a1, 2.72, 0.42), w(a0, 2.72, 0.42)], d, tone(T.ivory, 0.9));
  }
  for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) {
    const [x, y] = [i * 0.86, j * 0.84];
    if (Math.hypot(x, y) > 2.1 || !(i || j)) continue;
    const h = 0.42 + hash3(i, j, 1, 8) * 0.34;
    const [w, l] = [0.27 + hash3(i, j, 3, 8) * 0.05, 0.27];
    K.of(SKIN.PLASTER);
    const e = block(x, y, w, l, 0.06, h, K, tone(T.ivory, 0.66));
    const roof = tone([T.red, T.blued, T.gold][Math.floor(hash3(i, j, 2, 8) * 3)], 0.6);
    const eave = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => flat(x + s * (w + 0.05), y + t * (l + 0.05), h - 0.02));
    const [r0, r1] = [flat(x - w * 0.5, y, h + 0.3), flat(x + w * 0.5, y, h + 0.3)];
    K.of(SKIN.CLAY);
    for (const [q, n] of [[[eave[0], eave[1], r1, r0], [0, -1]], [[eave[3], eave[2], r1, r0], [0, 1]], [[eave[0], eave[3], r0], [-1, 0]], [[eave[1], eave[2], r1], [1, 0]]]) K.next().face(q, go(sub(flat(x + n[0], y + n[1], h), flat(x, y, h)), d, 1), n[1] > 0 ? shade(roof, 1.14) : roof, { rims: q.map(() => 1) });
    const s = e.length && hash3(i, j, 4, 8) > 0.5 ? 1 : -1;
    for (const [a, q] of [[0, -1], [s, 0]]) G.face([-1, 1].flatMap((t, k2) => [0, 1].map((m) => { const hh = (k2 ? 1 - m : m) ? h - 0.08 : h - 0.24; const [xx, yy] = a ? [x + a * (w + 0.008), y + t * 0.08] : [x + t * 0.08, y + q * (l + 0.008)]; return flat(xx, yy, hh); })), sub(flat(x + a, y + q, h), flat(x, y, h)), L.lamp[2]);
  }
  K.of(SKIN.STONE);
  block(0, 0, 0.3, 0.3, 0.06, 1, K, tone(T.ivory, 0.8), { rims: [0, 1, 0, 1] });
  block(0, 0, 0.24, 0.24, 1, 1.22, G, L.lamp[2]);
  const e = block(0, 0, 0.36, 0.36, 1.22, 1.28, K, tone(T.gold, 0.7));
  K.of(SKIN.CLAY);
  for (let k = 0; k < 4; k++) K.next().face([e[k], e[(k + 1) % 4], flat(0, 0, 1.95)], go(sub(lerp3(e[k], e[(k + 1) % 4], 0.5), flat(0, 0, 1.28)), d, 0.3), T.red[2 + (k % 2)], { rims: [1, 1, 1] });
  // Ribs inside, up from the grass and round.
  K.of(SKIN.BRASS);
  const inn = (qs, c2) => { const m = [(qs[0][0] + qs[2][0]) / 2, (qs[0][1] + qs[2][1]) / 2]; if (out(m)[2] < 0.5 && whole(m, 0.3)) K.face(qs.map((q) => at(q, -0.62)), go([0, 0, 0], out(m), -1), c2); };
  for (let k = 0; k < 12; k++) for (let j = -9; j < 9; j++) { const [a, b0, b1] = [(k / 12) * TAU - Math.PI + 0.26, j * 0.16, (j + 1) * 0.16]; const w = 0.17 / R; inn([[a - w / Math.cos(b0), b0], [a + w / Math.cos(b0), b0], [a + w / Math.cos(b1), b1], [a - w / Math.cos(b1), b1]], tone(T.brass, 0.5)); }
  for (const b of [-0.5, -0.24, 0.02, 0.28, 0.54, 0.8, 1.06]) for (let i = 0; i < 48; i++) { const [a0, a1] = [(i / 48) * TAU - Math.PI, ((i + 1) / 48) * TAU - Math.PI]; inn([[a0, b - 0.018], [a1, b - 0.018], [a1, b + 0.018], [a0, b + 0.018]], tone(T.brass, 0.4)); }
  // What is left of the works, in the dark behind the gate.
  K.next().of(SKIN.STONE).face(times(28, (k) => [Math.cos((k / 28) * TAU) * 6.6, 0.1, Math.sin((k / 28) * TAU) * 6.6]), UP, tone(T.night, 0.2));
  K.of();
  for (const [o, r, n, ramp, spokes] of [[[-3.4, 5.6, -4.6], 2.7, 18, T.brass, 6], [[2.6, 6.8, -4.4], 2, 14, T.copper, 5], [[3.4, 2.8, -5], 2.3, 16, T.gold, 5]]) gear(K, o, n, { axis: 'z', R: r, t: 0.6, deep: 0.4, ramp, spokes, rim: 0.24, turn: r });
  K.rod([0, 0.1, -3], [0, 8, -2.5], [0.34, 0.26], tone(T.brass, 0.5), { sides: 10, stuff: SKIN.BRASS, ends: '' });
  for (const y of [2, 4.4, 6.6]) K.turn([0, y, -3 + y * 0.055], 'y', [[0.3, -0.16], [0.46, -0.1, T.brass[2]], [0.46, 0.1, T.brass[3]], [0.3, 0.16, T.brass[4]]], { sides: 12, stuff: SKIN.BRASS });
  world(G, [0, 9, -2.4], 1.1, 20, 12, (q) => tone(L.sun, 0.2 + vnoise(q[0] * 3 + 5, q[1] * 3 + q[2] * 2, 17) * 0.9));
  for (const axis of ['x', 'z']) hoop(K, [0, 9, -2.4], axis, 1.34, 0.12, 0.14, T.gold, { sides: 28, back: true });
  return pieces(K, G);
}
/** Turf that it threw up when it came down: a bank `w` metres long, earth on the side that is to the crater (+z), grass over the back. */
export function buildTurf(seed, w = 4) {
  const [K] = bench(280 + seed);
  const green = [0x3f6428, 0x4f7a32, 0x64923e];
  const earth = [0x3e2a1c, 0x543a26, 0x6c4c32];
  const n = Math.round(w * 3);
  const h = (i, k) => hash3(i, seed, k, 281);
  const top = (i) => { const x = (i / n) * 2 - 1; return (0.9 + vnoise(i * 0.42 + seed * 5, 3, 14) * 0.84) * Math.sqrt(Math.max(0, 1 - x * x)); };
  const X = (i) => (i / n - 0.5) * w;
  // The back of it, grassed over, down to the ground behind.
  const lip = (i) => 0.34 + h(i, 1) * 0.24;
  shell(K, n, 4, (i, j) => { const t = top(i); const z = [lip(i), 0.02, -0.5, -1.1, -1.55][j]; return [X(i) + (h(i, 4 + j) - 0.5) * 0.12, Math.max(-0.12, j < 2 ? t - [0.12, 0][j] : t * [0, 0, 0.8, 0.4, -0.1][j]), z * (0.4 + 0.6 * Math.min(1, t * 1.2))]; }, null, { stuff: SKIN.LEAF, side: -1, paint: (i, j) => tone(green, 0.24 + h(i, 10 + j) * 0.6 - (j === 0 ? 0.1 : 0)) });
  // The face it was torn along: dark under the turf, stones in it, roots hanging out.
  const face = (i, j) => { const t = top(i); const q = j / 3; return [X(i) + (h(i, 20 + j) - 0.5) * 0.14, Math.max(-0.12, (t - 0.12) * (1 - q)) - (q === 1 ? 0.1 : 0), (lip(i) - 0.1 + q * (0.6 + t * 0.34) + (h(i, 24 + j) - 0.5) * 0.16) * (0.4 + 0.6 * Math.min(1, t * 1.2))]; };
  shell(K, n, 3, face, null, { stuff: SKIN.EARTH, smooth: 0.3, paint: (i, j) => tone(earth, 0.08 + j * 0.24 + h(i, 30 + j) * 0.24) });
  for (let k = 0; k < w * 2; k++) { const i = 2 + Math.floor(h(k, 40) * (n - 3)); const p = face(i, 1 + (k % 2)); const r = 0.1 + h(k, 41) * 0.14; K.chunk([p[0], p[1], p[2]], [r * 1.2, r, r], tone(T.slate, 0.5 + h(k, 42) * 0.3), { stuff: SKIN.STONE, seed: seed * 20 + k, n: 6 }); }
  for (let k = 0; k < w * 2.4; k++) { const i = 1 + Math.floor(h(k, 50) * (n - 2)); const p = face(i, 0); const l = 0.2 + h(k, 51) * 0.34; if (p[1] > 0.4) K.line([[p[0], p[1], p[2] - 0.04], [p[0] + 0.03, p[1] - l * 0.5, p[2] + 0.14], [p[0] + (h(k, 52) - 0.5) * 0.24, p[1] - l, p[2] + 0.17]], (t) => 0.022 * (1 - t * 0.8), 0x8a6a48, { sides: 3, stuff: SKIN.ROPE, ends: false }); }
  // Grass standing along the top, most of it leaning out over the edge.
  K.of(SKIN.LEAF);
  for (let k = 0; k < w * 26; k++) {
    const u = 0.4 + h(k, 60) * (n - 0.8);
    const t = top(u);
    if (t < 0.3) continue;
    const z = 0.4 - h(k, 61) ** 1.6 * 1.3;
    const y = z > 0 ? t - z * 0.3 : t * (1 + z * 0.42);
    const [a, l] = [h(k, 62) * TAU, 0.16 + h(k, 63) * 0.18];
    const s = [Math.cos(a) * 0.028, 0, Math.sin(a) * 0.028];
    const lean = [(h(k, 64) - 0.5) * 0.2, l, 0.06 + (h(k, 65) - 0.3) * 0.2];
    const o = [X(u), y - 0.03, z * (0.4 + 0.6 * Math.min(1, t * 1.2))];
    const c = tone(green, 0.4 + h(k, 66) * 0.6);
    for (const q of [1, -1]) K.face([go(o, s, -1), go(o, s, 1), go(o, lean, 1)], go([0, 0.4, 0], cross(s, UP), q * 30), c, { tones: [0.7, 0.7, 1.2] });
  }
  K.of();
  return [K.part('solid')];
}
/** The ground where it lies: earth, scorched towards the middle, `r` metres to the ragged edge of it, y 0 its face. Under the sphere there is none. */
export function buildCrater(r) {
  const [K] = bench(290);
  const n = 64;
  const rag = (a) => r * (0.84 + 0.1 * Math.sin(a * 5 + 1) + 0.06 * Math.sin(a * 11));
  const rows = [0, 0.2, 0.42, 0.62, 0.8, 0.92, 1];
  const inn = 4.6;
  const at = (i, j) => { const a = ((i % n) / n) * TAU; const q = inn + (rag(a) - inn) * rows[j] + (j && j < 6 ? (hash3(i % n, j, 1, 291) - 0.5) * 0.4 : 0); return [Math.cos(a) * q, j === 6 ? -0.2 : -0.02 - 0.05 * hash3(i % n, j, 2, 291) * (j > 0), Math.sin(a) * q]; };
  shell(K, n, 6, at, null, { stuff: SKIN.EARTH, wrap: true, side: -1, paint: (i, j, p) => { const q = Math.hypot(p[0], p[2]); const m = vnoise(p[0] * 0.5 + 40, p[2] * 0.5 + 90, 6); return mix(tone([0x241b17, 0x342720, 0x463426], m), tone([0x4c3a26, 0x604a30, 0x745a3c], m), clamp((q / r - 0.5) * 4 + (m - 0.5) * 1.6, 0, 1)); } });
  // Furrows thrown outward, black at the near end, and stones that came up with them.
  for (let k = 0; k < 26; k++) {
    const a = ((k + hash3(k, 1, 3, 291) * 0.8) / 26) * TAU;
    const [q0, l] = [6.4 + hash3(k, 2, 3, 291) * 2.4, 1.6 + hash3(k, 3, 3, 291) * 2.4];
    const m = times(5, (i) => { const t = i / 4; const q = q0 + l * t; const b = a + (hash3(k, i, 4, 291) - 0.5) * 0.06; return [Math.cos(b) * q, Math.sin(b) * q]; });
    if (q0 + l < rag(a) * 0.9) stroke(K, m, (t) => 0.1 + 0.34 * Math.sin(t * Math.PI), (x, y) => [x, 0.004, y], UP, k % 3 ? 0x2a1f19 : 0x1e1714, { stuff: SKIN.EARTH });
    if (k % 2) continue;
    const q = 7.6 + hash3(k, 5, 3, 291) * 4;
    const s = 0.12 + hash3(k, 6, 3, 291) * 0.16;
    if (q < rag(a) * 0.9) K.chunk([Math.cos(a + 0.1) * q, 0, Math.sin(a + 0.1) * q], [s * 1.3, s * 0.7, s], tone(T.slate, 0.3 + hash3(k, 7, 3, 291) * 0.4), { stuff: SKIN.STONE, seed: k, n: 6 });
  }
  return [K.part('solid')];
}
/** A length of one of its rings, `R` out from its middle, bent, standing with both ends in the ground. */
export function buildBentRing(R, seed = 1) {
  const [K, G] = bench(300 + seed);
  const at = (a, q, z) => { const r = R + Math.sin(a * 3 + seed) * 0.3 + q; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 2 + seed) * 0.7 + (a > 2 ? (a - 2) * 0.9 : 0) + z]; };
  const g = (l) => tone(T.brass, l);
  // Two lengths of it, with a gap by the top where it parted. Its section: two rims, and between them enamel with stars let in.
  for (const [a0, a1, ends] of [[-0.1, 1.5, 'b'], [1.78, Math.PI + 0.1, 'a']]) {
    const m = Math.round((a1 - a0) * (R * 0.5 + 6));
    const a = (i) => a0 + ((a1 - a0) * i) / m;
    const strip = (from, to, c, S = SKIN.BRASS) => (side) => shell(K, m, 1, (i, j) => at(a(i), ...(j ? to : from)), () => c, { stuff: S, side });
    const O = [0.36, 0.17, -0.17, -0.36];
    strip([O[0], -0.26], [O[0], 0.26], g(0.84))(-1);
    strip([O[3], -0.26], [O[3], 0.26], g(0.3))(1);
    for (const s of [-1, 1]) {
      strip([O[0], s * 0.26], [O[1], s * 0.26], g(0.6))(-s);
      strip([O[2], s * 0.26], [O[3], s * 0.26], g(0.5))(-s);
      strip([O[1], s * 0.2], [O[2], s * 0.2], tone(T.night, 0.4), SKIN.BARE)(-s);
      strip([O[1], s * 0.26], [O[1], s * 0.2], g(0.24))(-s);
      strip([O[2], s * 0.2], [O[2], s * 0.26], g(0.7))(-s);
      for (let k = 0; k < (a1 - a0) * R / 0.6 - 1; k++) { const b = a0 + (0.4 + k * 0.6) / R; const c = at(b, 0, s * 0.206); if (c[1] > 0.1 && b < a1 - 0.05) spark(k % 2 ? K : G, (x, y) => at(b + x / R, y, s * 0.208), [0, 0, s], 0, 0, k % 2 ? 0.1 : 0.17, k % 2 ? g(0.9) : L.star[2], { short: k % 2 ? 0 : 0.4 }); }
    }
    // Where it tore: bright metal drawn out in teeth.
    const e = ends === 'b' ? a1 : a0;
    const s = ends === 'b' ? 1 : -1;
    const out = [-Math.sin(e) * s, Math.cos(e) * s, 0];
    K.next().of(SKIN.BRASS).face([at(e, 0.36, -0.26), at(e, 0.36, 0.26), at(e, -0.36, 0.26), at(e, -0.36, -0.26)], out, g(0.7));
    for (let k = 0; k < 5; k++) { const q = 0.36 - k * 0.144; const [p0, p1, p2, p3] = [at(e, q, -0.2), at(e, q, 0.2), at(e, q - 0.144, 0.2), at(e, q - 0.144, -0.2)]; const tip = at(e + (s * (0.1 + hash3(k, seed, 1, 301) * 0.24)) / R, q - 0.07, (hash3(k, seed, 2, 301) - 0.5) * 0.2); const o = at(e, q - 0.07, 0); for (const [x, y] of [[p0, p1], [p1, p2], [p2, p3], [p3, p0]]) K.face([x, y, tip], go(sub(lerp3(x, y, 0.5), o), out, 0.1), g(0.6 + k * 0.07)); }
    K.of();
  }
  return pieces(K, G);
}
/** Star glass out of the works, where it stuck in the ground. */
export function buildStarGlass(seed) {
  const [, G] = bench(310 + seed);
  for (let i = 0; i < 9; i++) {
    const h = (k) => hash3(i, seed, k, 311);
    const big = i < 4;
    const r = i ? (big ? 0.5 : 0.36 + h(4) * 0.5) : 0;
    const a = i * 2.1 + seed;
    shard(G, [Math.cos(a) * r, 0, Math.sin(a) * r], [(h(2) - 0.5) * 0.7 + Math.cos(a) * r * 0.4, 1, (h(3) - 0.5) * 0.7 + Math.sin(a) * r * 0.4], i ? (big ? 0.56 + h(1) * 0.7 : 0.16 + h(1) * 0.2) : 1.95, i ? (big ? 0.2 : 0.09) : 0.3, [L.star[1], L.star[2], L.star[2], L.star[3]], { sides: big ? 6 : 4, bands: big ? 2 : 1, seed: seed * 10 + i });
  }
  return [G.part('glow')];
}
