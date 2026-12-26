import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { cross, go, lerp3, sub, unit } from './cutKit.js';
import { TAU, UP, along, between, limb, polar, ribbon, shell } from './formKit.js';

/**
 * What the pieces of the Loomdeep share (loomProps.js): its colours, silk wound, strung and hung, and the bands the first
 * weavers put in everything. Drawn with a Joiner (joinery.js), `G` being the Joiner of what glows. Metres, y up; `seed`
 * settles every choice.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const SILK = [0x6c6a86, 0x9490b0, 0xb8b4d0, 0xd6d3e6, 0xebe9f4, 0xfdfcff];
export const STONE = [0x393f4b, 0x505868, 0x6c7586, 0x8d96a6, 0xb2bac6];
export const JADE = [0x1c4c40, 0x2c6c5a, 0x429078, 0x66b498, 0x9ad8be];
export const GOLD = [0x5f461c, 0x886629, 0xb28a3a, 0xd8b459, 0xf4dc90];
export const WOOD = [0x432a1b, 0x5d3a26, 0x7a5034, 0x976a46];
export const PALE = [0x584a3c, 0x786650, 0x988468, 0xb8a486, 0xd6c6a8];
export const VELVET = [0x430913, 0x670f1e, 0x8e172a, 0xb4263a, 0xd6505e];
export const PURPLE = [0x2a1540, 0x40225e, 0x5a347e, 0x7a4ea2, 0xa078c4];
export const LINEN = [0x8c8272, 0xaca290, 0xc8bfae, 0xe0d9ca, 0xf4efe4];
export const BONE = { lo: 0x9e8c6c, mid: 0xdccdaa, hi: 0xf0e6cc, pit: 0x2a2018 };
export const AMBER = [0x4a2006, 0x7c3a0a, 0xb05c10, 0xdc8620, 0xf4b444, 0xffdf92];
export const HONEY = [0x5c3206, 0x8e540c, 0xbe7e18, 0xe2a832, 0xf6cc5e, 0xffeca4];
export const PAPER = [0x4c4238, 0x6c5e50, 0x8e7e6c, 0xaea08c, 0xccc0ae, 0xe6dece];
export const CHITIN = [0x251b30, 0x3a2b48, 0x544066, 0x745c88, 0x9c84b0];
export const LEAF = [0x1e3a1e, 0x2e562a, 0x44763a, 0x649a50, 0x90be70];
export const MOSS = [0x324630, 0x486240, 0x648254, 0x86a46c];
export const STRAW = [0x8a6a2c, 0xa8843c, 0xc8a452, 0xe4c878];
/** The bark of the great roots: in its cracks, and on its ridges. */
export const BARK = [0x35271e, 0x5e4836, 0x8c7054];
export const IRON = [0x3a3d47, 0x5c606c, 0x8a90a0, 0xb4bac8];
/** The weavers' own four: ground, lozenge, its ring, the hem. */
export const DYE = [0x3c1c5a, 0xf0c860, 0xd8d0ec, 0x7a3a9a];
export const VINE = [0x1c4c40, 0xd8b459, 0x9ad8be, 0x10302a];
export const CUT = [0x393f4b, 0x8ac8ae, 0xa4acba, 0x2a2f39];
/** The light on a wet thread. */
export const GLEAM = 0xd8c8ff;

/** A tone of a ramp, 0 its darkest to 1 its lightest. */
export const tone = (P, t) => {
  const v = clamp(t, 0, 1) * (P.length - 1);
  const i = Math.min(P.length - 2, Math.floor(v));
  return mix(P[i], P[i + 1], v - i);
};
/** The pieces' own dice: `dice(seed, salt)(k, i)`, 0 to 1. */
export const dice = (seed, salt) => (k, i = 0) => hash3(k, i, seed, 1300 + salt);
/** One Joiner for what is solid, one for what gives light, and the parts of both. */
export const bench = (seed) => {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  G.foot = 1;
  G.vary = 0;
  return [K, G, () => pieces(K, G)];
};
/** Work on both in the same frame. */
export const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
export const times = (n, fn) => Array.from({ length: n }, (_, k) => fn(k));
/** A line through a list of numbers spaced evenly over 0 to 1, eased from each to the next. */
export const through = (list) => (t) => {
  const v = clamp(t, 0, 1) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(v));
  const f = v - i;
  return list[i] + (list[i + 1] - list[i]) * f * f * (3 - 2 * f);
};

/* ------------------------------------------------------------ silk ------------------------------------------------------------ */

/** A thread through points. */
export const thread = (K, P, w = 0.02, color = SILK[4], sides = 3) => K.line(P, w, color, { sides, stuff: SKIN.ROPE, ends: false });
/** A flat thread seen from both its sides: for webs. */
export function tape(S, P, w, out, color, { stuff = SKIN.ROPE, back = 0.8 } = {}) {
  S.next();
  const n = P.length - 1;
  const row = P.map((p, k) => {
    const s = unit(cross(sub(P[Math.min(n, k + 1)], P[Math.max(0, k - 1)]), out));
    const h = (typeof w === 'function' ? w(k / n) : w) / 2;
    return [go(p, s, -h), go(p, s, h)];
  });
  for (let k = 0; k < n; k++) for (const d of [1, -1]) S.face([row[k][0], row[k][1], row[k + 1][1], row[k + 1][0]], go([0, 0, 0], out, d), d > 0 ? color : shade(color, back), { stuff });
}
/** A cord of silk made fast between a and b, `r` thick, hanging by `sag`; it spreads where it takes hold at b. */
export const stay = (K, a, b, r, { sag = 0.12, foot = 1, color = null, sides = 4, n = 5 } = {}) => limb(K, along((t) => go(lerp3(a, b, t), UP, -Math.sin(t * Math.PI) * sag), n), (t) => r * (t < 0.1 ? 1.4 : 1 - t * 0.4 + (t > 0.9 ? foot * 0.6 : 0)), (t, q, m, k) => color ?? tone(SILK, 0.64 + (k % 2) * 0.14), { sides, stuff: SKIN.ROPE });

/**
 * Silk wound round a thing, turn over turn on a slant, each lapping the one under it. `at(q, t, out)` is the thing: q once
 * round it, t up it (both 0 to 1), `out` off its skin. `bare(q, t)` tells where it has slipped away; its last turn is drawn
 * in by `tuck`. `laps` broader bands cross the turns.
 */
export function wound(K, nu, nv, at, seed, { bare = null, lift = 0.022, light = 0, smooth = 0.8, tuck = 0, laps = 2, slant = 3 } = {}) {
  const q = dice(seed, 1);
  // One turn climbs `slant` rows, so that the end of each meets the start of another.
  const row = (i, j) => clamp((j - slant + (slant * i) / nu) / nv, 0, 1);
  const spot = (i, j) => {
    const turn = i === nu ? j + slant : j;
    const t = row(i, j);
    return at(i / nu, t, tuck && t > 0.995 ? -tuck : lift * (q(7, turn) * 1.6 - 0.7 + (q(i % nu, turn) - 0.5) * 0.5));
  };
  const band = times(nv + slant * 2 + 2, (j) => (q(9, j) - 0.5) * 0.42);
  shell(K, nu, nv + slant, spot, (i, j) => (bare?.((i + 0.5) / nu, row(i + 0.5, j + 0.5)) ? null : tone(SILK, 0.56 + light + band[j] + (q(i, j + 50) - 0.5) * 0.08)), { stuff: SKIN.CLOTH, smooth });
  for (let k = 0; k < laps; k++) {
    const [t0, dir, len] = [0.1 + ((k + q(k, 91)) / laps) * 0.56, k % 2 ? 1 : -1, 0.5 + q(k, 92) * 0.4];
    const rise = (0.12 + q(k, 93) * 0.16) * (k % 3 ? 1 : -1);
    const way = (t, o) => at(((q(k, 94) + dir * t * len) % 1 + 1) % 1, clamp(t0 + t * rise, 0.02, 0.96), o);
    const n = Math.max(6, Math.round(nu * len * 1.2));
    if (bare && along((t) => t, 6).some((t) => bare(((q(k, 94) + dir * t * len) % 1 + 1) % 1, clamp(t0 + t * rise, 0, 1)))) continue;
    const P = along((t) => way(t, lift * 1.15), n);
    ribbon(K, P, P.map((p, i) => unit(sub(way(i / n, 1), p))), (t) => lift * 3.4 * Math.sin(clamp(t * 0.94 + 0.03, 0, 1) * Math.PI) ** 0.4, tone(SILK, 0.78 + light), { stuff: SKIN.CLOTH, lift: 0.004 });
  }
}
/** The skin of something that stands upright: `mid(y)` its middle [x, z], `r(q, y)` how thick; from y0 to y1, either of which may change with q. */
export const upright = (mid, r, y0, y1) => (q, t, out = 0) => {
  const [a, b] = [y0, y1].map((y) => (typeof y === 'function' ? y(q) : y));
  const y = a + (b - a) * t;
  const [x, z] = mid(y);
  const o = r(q, y) + out;
  return [x + Math.cos(q * TAU) * o, y, z + Math.sin(q * TAU) * o];
};
/** Something wound up in silk, its foot at `at`, `tall` high; `prof` its half breadth from foot to head. A few threads run across the turns. */
export function bundle(K, at, tall, prof, seed, { nu = 10, nv = 12, deep = 0.9, light = 0, cross: over = 2, laps = 3 } = {}) {
  const r = through(prof);
  const h = dice(seed, 2);
  const lump = (q, t) => 1 + Math.sin(q * TAU * 2 + seed + t * 5) * 0.05;
  const skin = (q, t, out = 0) => {
    const a = q * TAU;
    const o = Math.max(0, r(t) * lump(q, t) + (t > 0.02 && t < 0.98 ? out : 0));
    return [at[0] + Math.cos(a) * o, at[1] + t * tall, at[2] + Math.sin(a) * o * deep];
  };
  wound(K, nu, nv, skin, seed, { light, laps });
  for (let k = 0; k < over; k++) {
    const a = h(k, 1);
    const t0 = 0.18 + h(k, 2) * 0.3;
    thread(K, along((t) => skin(a + t * (k % 2 ? 0.9 : -0.9), t0 + t * 0.42, 0.034), 8), 0.018, SILK[5]);
  }
  return skin;
}
/**
 * A spider's web strung over a field: `on(u, v, lift)` puts its points, `out` is the way it faces, `r` its reach (or, by angle,
 * how far that ray goes), `n` rays, rounds `gap` apart. Some threads have broken and trail along `down`; `G` gets the drops of light on them.
 */
export function web(K, G, on, out, r, seed, { n = 13, gap = 0.3, w = 0.032, drops = 0.12, color = (k) => SILK[k % 3 ? 3 : 4], down = [0, -1], round: S = K, inner = 0.3, frame = true } = {}) {
  const h = dice(seed, 3);
  const way = (k) => ((k + (h(((k % n) + n) % n, 1) - 0.5) * 0.44) / n) * TAU + seed * 0.7;
  const far = (a) => (typeof r === 'function' ? r(a) : r);
  const at = (k, o, lift = 0) => on(Math.cos(way(k)) * o, Math.sin(way(k)) * o, lift);
  const N = typeof out === 'function' ? out : () => out;
  for (let k = 0; k < n; k++) tape(K, along((t) => at(k, 0.08 + t * (far(way(k)) - 0.08)), 4), (t) => w * (1.25 - t * 0.3), N(way(k)), color(k));
  const most = Math.max(...times(n, (k) => far(way(k))));
  for (let q = 0, o = inner; o < most * 0.96; q++, o += gap) for (let k = 0; k < n; k++) {
    const [a, b] = [way(k), way(k + 1)];
    if (o > far(a) * 0.97 || o > far(b) * 0.97) continue;
    const [p, e] = [at(k, o + (h(q, k) - 0.5) * gap * 0.3, 0.004), at(k + 1, o + (h(q, (k + 1) % n) - 0.5) * gap * 0.3, 0.004)];
    const c = color(q * n + k + 7);
    if (h(q * 40 + k, 2) > 0.86 && q > 1) {
      const l = gap * (0.7 + h(q, k + 60) * 0.8);
      tape(S, [p, go(go(p, sub(on(down[0], down[1], 0), on(0, 0, 0)), l * 0.5), sub(e, p), 0.12), go(go(p, sub(on(down[0], down[1], 0), on(0, 0, 0)), l), sub(e, p), 0.1)], w * 0.7, N(a), c);
      continue;
    }
    // Each hangs in toward the middle between its two rays.
    const m = (a + b) / 2;
    tape(S, [p, on(Math.cos(m) * o * 0.88, Math.sin(m) * o * 0.88, 0.004), e], w * 0.8, N(m), c);
    if (G && h(q * 40 + k, 4) < drops) {
      const d = on(Math.cos(m) * o * 0.88, Math.sin(m) * o * 0.88, 0.02);
      G.crystal(go(d, UP, 0.035), [0, -1, 0], 0.075, 0.024, GLEAM, { sides: 4, bands: 1, seed: q + k, shoulder: 0.5 });
    }
  }
  if (frame) for (let k = 0; k < n; k++) {
    // The threads it was begun from.
    const [a, b] = [way(k), way(k + 1)];
    const m = (a + b) / 2;
    const o = Math.min(far(a), far(b)) * 0.93;
    tape(K, [at(k, far(a)), on(Math.cos(m) * o, Math.sin(m) * o, 0), at(k + 1, far(b))], w * 1.4, N(m), SILK[4]);
  }
  // Spun close in its middle.
  const hub = times(n, (k) => at(k, inner * 0.62, 0.01));
  for (const d of [1, -1]) K.next().face(hub, go([0, 0, 0], N(0), d), SILK[4], { stuff: SKIN.CLOTH });
}

/* ------------------------------------------------------------ the weavers' own ------------------------------------------------------------ */

/**
 * A band of the weavers' pattern: hems, lozenges in their rings, teeth between them. `at(u, v, lift)` is where it lies, u in
 * repeats along it (0 to n), v across it (0 to 1); `out(u)` the way it faces; `P` its four colours. It bends with what it is on.
 */
export function weave(S, n, at, out, P = DYE, { stuff = SKIN.CLOTH, hem = true, lift = 0.006, worn = null, ground = true } = {}) {
  S.next();
  const N = typeof out === 'function' ? out : () => out;
  const [lo, hi] = hem ? [0.1, 0.9] : [0, 1];
  const put = (pts, l, u, c) => S.face(pts.map(([a, v]) => at(a, v, l)), N(u), c, { stuff });
  for (let k = 0; k < n; k++) {
    if (worn?.(k)) continue;
    const m = k + 0.5;
    for (const [a, b] of [[k, m], [m, k + 1]]) {
      const u = (a + b) / 2;
      if (ground) put([[a, lo], [b, lo], [b, hi], [a, hi]], lift, u, P[0]);
      if (hem) for (const [v0, v1] of [[0, lo], [hi, 1]]) put([[a, v0], [b, v0], [b, v1], [a, v1]], lift, u, P[3]);
    }
    put([[m, 0.86], [m - 0.44, 0.5], [m, 0.14], [m + 0.44, 0.5]], lift * 2, m, P[2]);
    put([[m, 0.72], [m - 0.27, 0.5], [m, 0.28], [m + 0.27, 0.5]], lift * 3, m, P[1]);
    if (!worn?.(k + 1) && k < n - 1) for (const [v0, v1] of [[lo, 0.3], [hi, 0.7]]) put([[k + 0.86, v0], [k + 1.14, v0], [k + 1, v1]], lift * 2, k + 1, P[1]);
  }
}
/** The same round an upright thing about (x, z): `r(v)` its radius there, from y0 to y1, `n` repeats once round (or part of the way, `from` and `turn` in radians). */
export const weaveRound = (S, [x, z], r, y0, y1, n, P, { from = 0, turn = TAU, ...o } = {}) => {
  const a = (u) => from + (u / n) * turn;
  weave(S, n, (u, v, l) => {
    const d = (typeof r === 'function' ? r(v) : r) + l;
    return [x + Math.cos(a(u)) * d, y0 + (y1 - y0) * v, z + Math.sin(a(u)) * d];
  }, (u) => [Math.cos(a(u)), 0, Math.sin(a(u))], P, o);
};
/** The same on a flat field: from corner `o`, `u` the whole way along it and `v` across. */
export const weaveFlat = (S, o, u, v, n, P, more) => {
  const out = unit(cross(u, v));
  weave(S, n, (a, b, l) => go(go(go(o, u, a / n), v, b), out, l), out, P, more);
};

/* ------------------------------------------------------------ what else is found ------------------------------------------------------------ */

/** A ball of thread: wound one way, then across it. */
export function ball(K, c, r, tones, seed, { sides = 9, rows = 6, laps = 3 } = {}) {
  const h = dice(seed, 4);
  const [u, v] = [unit([h(1) - 0.5, 1, h(2) - 0.5]), 0];
  K.turn(c, u, times(rows * 2 + 1, (j) => {
    const a = (j / (rows * 2)) * Math.PI;
    return [Math.sin(a) * r * (j % 2 ? 1.035 : 0.97) + (j && j < rows * 2 ? 0 : -Math.sin(a) * r), -Math.cos(a) * r, tones[(j >> 1) % tones.length], SKIN.ROPE];
  }), { sides, smooth: true, spin: v });
  // The last turns go the other way.
  const w = unit(cross(u, [0.3, 0.2, 1]));
  const s = cross(u, w);
  for (let k = 0; k < laps; k++) thread(K, along((t) => {
    const a = t * TAU;
    return go(go(go(c, u, Math.cos(a) * r * 1.02), w, Math.sin(a) * r * 1.02 * Math.cos(k * 0.24)), s, Math.sin(a) * r * 0.98 * Math.sin(k * 0.24 + 0.1));
  }, 10), r * 0.09, tones[k % 2 ? 0 : tones.length - 1]);
}
/** An egg of the brood standing on y: pale, or alight from inside (`G`) with something curled up in it. `look` is the way its shadow lies. */
export function egg(K, G, [x, y, z], r, seed, { lit = false, look = 0.5, torn = false, sides = 9, rows = 6 } = {}) {
  const h = dice(seed, 5);
  const tall = r * 1.28;
  const lean = [(h(1) - 0.5) * 0.3, (h(2) - 0.5) * 0.3];
  const at = (off = 0, top = 1) => (i, j) => {
    const a = (i / sides) * TAU + h(3) * 6;
    const v = clamp(j / rows, 0, 1) * (top === 1 ? 1 : top + (hash3(((i % sides) + sides) % sides, 7, seed, 1306) - 0.5) * 0.16);
    const s = Math.sin(v * Math.PI);
    const o = r * s * (1.06 - v * 0.16) + (s > 0.05 ? off : 0);
    const up = -Math.cos(v * Math.PI) * tall;
    return [x + Math.cos(a) * o + lean[0] * (up + tall), y + tall + up, z + Math.sin(a) * o + lean[1] * (up + tall)];
  };
  if (torn) {
    // Hatched: a cup with a torn lip, wet inside.
    shell(K, sides, rows, at(0, 0.56), (i, j) => tone(SILK, 0.34 + j * 0.07), { stuff: SKIN.BONE, wrap: true });
    shell(K, sides, rows, at(-0.02, 0.56), (i, j) => mix(0x3a2c48, 0x9a86a8, j / rows), { stuff: SKIN.BONE, wrap: true, side: -1 });
    return;
  }
  if (!lit) {
    shell(K, sides, rows, at(), null, { stuff: SKIN.BONE, wrap: true, paint: (i, j) => tone(SILK, 0.42 + (j / rows) * 0.36 + (hash3(i, j, seed, 1307) - 0.5) * 0.16) });
    return;
  }
  shell(G, sides, rows, at(), null, { wrap: true, smooth: 0, paint: (i, j) => mix(0x7a44ac, 0xe2c4fa, clamp(j / rows + (hash3(i, j, seed, 1308) - 0.5) * 0.14, 0, 1)) });
  const spot = between(at(0.012), rows);
  const o = (((look - h(3) * 6) / TAU) * sides + sides * 4) % sides;
  const curl = along((t) => [o + Math.cos(0.7 + t * 4.4) * (1.25 - t * 0.5), rows * 0.47 + Math.sin(0.7 + t * 4.4) * (1.15 - t * 0.5)], 9).map(([i, j]) => spot(i, j));
  ribbon(K, curl, curl.map((p) => sub(p, [x, y + tall, z])), (t) => r * 0.13 * (1 - t * 0.75), 0x3a1c4a, { lift: 0.006 });
}
/** Broken rock pushed up or lying about, its bottom under y 0. */
export const rubble = (K, list, tones, seed) => list.forEach(([x, z, r, h], k) => K.chunk([x, h * 0.3, z], [r, h, r * (0.75 + hash3(k, 1, seed, 1309) * 0.4)], tones[k % tones.length], { stuff: SKIN.STONE, seed: seed * 17 + k, n: 8, turn: k, under: 0.4 }));

export { SKIN, TAU, UP, along, clamp, cross, go, hash3, lerp3, limb, mix, polar, ribbon, shade, shell, sub, unit };
