import { hash3 } from '../engine/voxel.js';
import { SKIN } from '../engine/skins.js';
import { fine, framed, inlay, links, oblong, sawn, stroke } from './castleKit.js';
import { cross, go, len3, lerp3, sub, unit } from './cutKit.js';
import { loft, ngon, rect, roundPath, trio } from './dwarfKit.js';
import { mix, pieces, shade } from './joinery.js';

/**
 * The parts the Starfall Orrery is put together from (orreryProps.js): its colours, cast wheels, engraved rings, lamps,
 * dials, mouldings, the signs of the nine Houses and star glass. Drawn with a Joiner in the frame in hand, in metres; `G`
 * is the Joiner of what glows. A wheel or a ring lies flat with `axis` 'y' and stands facing +z with 'z'.
 */
export const TAU = Math.PI * 2;
export const UP = [0, 1, 0];
export const Z = [0, 0, 1];
export const mod = (v, n) => ((v % n) + n) % n;
export const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
/** A Joiner for what is solid and one for what glows. `hung` for what does not stand on the ground, and is no darker at its foot. */
export const bench = (seed = 1, hung = false) => {
  const [K, G] = trio(seed);
  if (hung) K.foot = 1;
  K.vary = 0.05;
  return [K, G];
};

/** Draws in one frame with what is solid and what glows. */
export const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const T = {
  night: [0x161f45, 0x202c5e, 0x2c3c7a, 0x3e5298, 0x6a88cc],
  slate: [0x1c2230, 0x2a3244, 0x3a455c, 0x515e7a, 0x8696b4],
  brass: [0x583810, 0x8c6420, 0xba8832, 0xdcae54, 0xfbe4a6],
  gold: [0x7a4e10, 0xb07a1c, 0xdca22e, 0xf6c84e, 0xfff0b0],
  copper: [0x4e2010, 0x803e1c, 0xb06030, 0xd68a50, 0xf6c090],
  iron: [0x1e222c, 0x323948, 0x4c5568, 0x6e798e, 0xa8b4c8],
  steel: [0x38425a, 0x5a6684, 0x8490ac, 0xb0bcd2, 0xeaf0fa],
  blued: [0x182a5c, 0x274488, 0x3c64b4, 0x6a94e0, 0xb8d4ff],
  green: [0x1c403a, 0x30665a, 0x4c8c7a, 0x78b49e, 0xbce4d2],
  ivory: [0x8e7e60, 0xbcad8a, 0xdfd3b4, 0xf4ebd6, 0xfffcf4],
  wood: [0x30201a, 0x4a2e1e, 0x6a462a, 0x8e6840, 0xbc9664],
  ink: [0x0a0e20, 0x10172e, 0x182142, 0x22305c, 0x384c88],
  violet: [0x1c1234, 0x301e56, 0x4a2e84, 0x7048ba, 0xb08cf4],
  sea: [0x0e3440, 0x18505e, 0x267484, 0x44a0a8, 0x98dcd8],
  red: [0x3c1012, 0x641c1c, 0x8e2c28, 0xb84a3c, 0xe88a70],
  soot: [0x100e10, 0x1a171a, 0x282428, 0x3a3438, 0x5a5258],
};
/** The same for what shines of itself. */
export const L = {
  lamp: [0xe88a24, 0xffb84a, 0xffd886, 0xfff4d4],
  star: [0x3a6cc8, 0x74aef6, 0xb4d8ff, 0xf2f9ff],
  sun: [0xe07810, 0xffa828, 0xffd464, 0xfff8d8],
  venom: [0x6a2cc8, 0x9a58f4, 0xc898ff, 0xf2e4ff],
  ember: [0xb01c06, 0xf04a10, 0xff8a2a, 0xffd484],
  tide: [0x0c6a72, 0x2ab0ac, 0x7ae8d8, 0xdcfff6],
};
/** A tone of a ramp, `l` 0 to 1, between its steps too. */
export const tone = (ramp, l) => {
  const q = Math.max(0, Math.min(ramp.length - 1, l * (ramp.length - 1)));
  const k = Math.min(ramp.length - 2, Math.floor(q));
  return mix(ramp[k], ramp[k + 1], q - k);
};
const MADE = new Map(Object.entries({
  night: 'STONE', slate: 'STONE', sea: 'STONE', soot: 'STONE', ivory: 'MARBLE', wood: 'WOOD',
  brass: 'BRASS', gold: 'BRASS', copper: 'BRASS', green: 'BRASS', blued: 'BRASS', steel: 'BRASS', iron: 'IRON',
}).map(([k, s]) => [T[k][2], SKIN[s]]));
/** What a ramp's things are made of; enamel for those that name no stuff. */
export const madeOf = (ramp) => MADE.get(ramp[2]) ?? SKIN.BARE;
/** The same where a wall or a base is built in it: enamel blue and violet are then stone. */
export const builtOf = (ramp) => (ramp[2] === T.wood[2] ? SKIN.WOOD : ramp[2] === T.ivory[2] ? SKIN.MARBLE : SKIN.STONE);

/** The colours of each House, in the order they are met: what its stone, its brass, its enamel and its light are. */
export const HOUSE_LOOK = [
  { stone: T.night, trim: T.brass, enamel: T.ink, glow: L.lamp },
  { stone: T.soot, trim: T.copper, enamel: T.iron, glow: L.ember },
  { stone: T.slate, trim: T.steel, enamel: T.blued, glow: L.star },
  { stone: T.ivory, trim: T.gold, enamel: T.night, glow: L.sun },
  { stone: T.sea, trim: T.green, enamel: T.sea, glow: L.tide },
  { stone: T.blued, trim: T.gold, enamel: T.ivory, glow: L.lamp },
  { stone: T.violet, trim: T.iron, enamel: T.ink, glow: L.venom },
  { stone: T.wood, trim: T.gold, enamel: T.red, glow: L.sun },
  { stone: T.slate, trim: T.brass, enamel: T.violet, glow: L.lamp },
];
/** The nine Houses, then the machine's own halls, its works and the Sun Engine. */
export const LOOKS = [
  ...HOUSE_LOOK,
  { stone: T.night, trim: T.brass, enamel: T.blued, glow: L.lamp },
  { stone: T.slate, trim: T.copper, enamel: T.green, glow: L.lamp },
  { stone: T.night, trim: T.gold, enamel: T.violet, glow: L.sun },
];
/** A look, or the look of that number. */
export const lookOf = (P) => (typeof P === 'number' ? LOOKS[P] : P);

/* ------------------------------------------------------------ on the flat ------------------------------------------------------------ */

/** Places (angle, how far out, how high) about `o`, for a wheel that lies ('y') or stands ('z'). */
export const round = (o, axis = 'y') => (axis === 'y'
  ? (a, r, h = 0) => [o[0] + Math.cos(a) * r, o[1] + h, o[2] + Math.sin(a) * r]
  : (a, r, h = 0) => [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r, o[2] + h]);
const facing = (axis) => (axis === 'y' ? UP : Z);

/** Marks cut round a face at height `h`: `n` of them from `r0` out to `r1`, `w` wide, every `every`th longer by `more` inward. */
export function ticks(K, o, axis, h, r0, r1, n, color, { w = 0.03, every = 0, more = 0, from = 0, to = 1, stuff = SKIN.BARE } = {}) {
  const at = round(o, axis);
  K.of(stuff);
  for (let k = 0; k < n; k++) {
    const a = (from + ((to - from) * k) / n) * TAU;
    const long = every && k % every === 0;
    const [i, e] = [r0 - (long ? more : 0), long ? w * 0.9 : w * 0.5];
    K.face([at(a - e / i, i, h), at(a + e / i, i, h), at(a + e / r1, r1, h), at(a - e / r1, r1, h)], facing(axis), color);
  }
  K.of();
}
/** Straight strokes [x0, y0, x1, y1] laid on a face, `w` wide; `at(x, y)` puts a point and `n` is the way the face looks. */
export function strokes(K, list, at, n, w, color, { stuff = SKIN.BARE } = {}) {
  K.of(stuff);
  for (const [x0, y0, x1, y1] of list) {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [fx, fy] = [((x1 - x0) / l) * w * 0.5, ((y1 - y0) / l) * w * 0.5];
    K.face([at(x0 - fx + fy, y0 - fy - fx), at(x1 + fx + fy, y1 + fy - fx), at(x1 + fx - fy, y1 + fy + fx), at(x0 - fx - fy, y0 - fy + fx)], n, color);
  }
  K.of();
}
/** A star on a face: four long points and four short ones, `s` from its middle to a tip. */
export function spark(S, at, n, x, y, s, color, { short = 0.34, stuff = SKIN.BARE } = {}) {
  S.of(stuff);
  const p = (k) => { const [a, r] = [(k * TAU) / 16, k % 2 ? 0.13 : k % 4 ? short : 1]; return at(x + Math.sin(a) * r * s, y + Math.cos(a) * r * s); };
  if (short) for (let k = 0; k < 16; k += 2) S.face([at(x, y), p(k + 15), p(k), p(k + 1)], n, color);
  else for (const [a, b] of [[1, 0], [0, 1]]) S.face([at(x - a * s, y - b * s), at(x + b * s * 0.16, y - a * s * 0.16), at(x + a * s, y + b * s), at(x - b * s * 0.16, y + a * s * 0.16)], n, color);
  S.of();
}
/** The heads of rivets: `list` of points on a face that looks along `n`, `r` across the half. */
export function rivets(K, list, n, r, color, { sides = 5, stuff = SKIN.BRASS, high = 0.7 } = {}) {
  const u = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : UP));
  const v = cross(n, u);
  K.of(stuff);
  for (const p of list) {
    const tip = go(p, n, r * high);
    const rim = times(sides, (k) => go(go(p, u, Math.cos((k / sides) * TAU) * r), v, Math.sin((k / sides) * TAU) * r));
    rim.forEach((q, k) => K.face([q, rim[(k + 1) % sides], tip], go(go(go([0, 0, 0], q, 0.5), rim[(k + 1) % sides], 0.5), p, -1).map((c, i) => c + n[i] * r), color));
  }
  K.of();
}
/**
 * A moulding along x from x0 to x1: `prof` lists [z, y, color, stuff] from its foot over its face to its top, each colour the
 * band below it. `ends` closes it.
 */
export function moulding(K, x0, x1, prof, { stuff = SKIN.BRASS, ends = true } = {}) {
  K.next();
  for (let k = 1; k < prof.length; k++) {
    const [[z0, y0], [z1, y1, c, s]] = [prof[k - 1], prof[k]];
    K.of(s ?? stuff, 'x').face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], [0, z0 - z1, y1 - y0], c, { rims: [1, 0, 1, 0] });
  }
  K.of();
  if (ends) for (const [x, s] of [[x0, -1], [x1, 1]]) inlay(K, prof.map(([z, y]) => [z, y]), (z, y) => [x, y, z], [s, 0, 0], shade(prof[1][2], 0.8), { stuff });
}
/** Cut stone laid flush over x0..x1, y0..y1 of a face at z: `row` a course's height, `long` a stone's length; `gone(x0, y0, x1, y1)` leaves one out. */
export function courses(K, x0, x1, y0, y1, z, ramp, { row = 0.6, long = 1.1, l = 0.42, seed = 1, gone = null, side = 1 } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / row));
  K.of(builtOf(ramp), 'x');
  for (let r = 0; r < n; r++) {
    const [a, b] = [y0 + ((y1 - y0) * r) / n, y0 + ((y1 - y0) * (r + 1)) / n];
    const from = Math.floor((x0 + seed * 7.3) / long + (r % 2) * 0.5);
    for (let k = from; ; k++) {
      const [s, e] = [Math.max(x0, (k - (r % 2) * 0.5) * long - seed * 7.3), Math.min(x1, (k + 1 - (r % 2) * 0.5) * long - seed * 7.3)];
      if (s >= x1 - 0.02) break;
      if (e <= x0 + 0.02 || gone?.(s, a, e, b)) continue;
      const h = hash3(r, mod(k, 97), seed, 31);
      K.next().face([[s, a, z], [e, a, z], [e, b, z], [s, b, z]], [0, 0, side], tone(ramp, l + (h > 0.7 ? 0.2 : h < 0.26 ? -0.15 : (h - 0.5) * 0.16)), { rims: [-1, e < x1 ? -1 : 0, -1, s > x0 ? -1 : 0] });
    }
  }
  K.of();
}

/* ------------------------------------------------------------ rings and wheels ------------------------------------------------------------ */

/**
 * A ring of squared section about `o`, `R` out to its middle, `w` through it and `t` thick along its axis, `marks` cut in its
 * face (and its back with `back`). `from`/`to` (in turns) for a length of one; `inlay` a colour let into its face.
 */
export function hoop(K, o, axis, R, w, t, ramp, { sides = 28, marks = 0, l = 0.55, back = false, from = 0, to = 1, dark = null, let: strip = null, stuff = madeOf(ramp), smooth = true } = {}) {
  const [a, b] = [R - w / 2, R + w / 2];
  const h = t / 2;
  const [c, up, low] = [tone(ramp, l), tone(ramp, l + 0.14), tone(ramp, l - 0.24)];
  const face = strip == null ? [[a, h, up]] : [[R + w * 0.24, h, up], [R - w * 0.24, h, strip, SKIN.BARE], [a, h, up]];
  K.turn(o, axis, [[b, -h], [b, h, c], ...face, [a, -h, low], [b, -h, low]], { sides, stuff, from, to, smooth });
  if (to - from < 0.999) {
    const at = round(o, axis);
    K.of(stuff);
    for (const [e, s] of [[from, -1], [to, 1]]) K.face([at(e * TAU, a, -h), at(e * TAU, b, -h), at(e * TAU, b, h), at(e * TAU, a, h)], sub(at(e * TAU + s * 0.1, R), at(e * TAU, R)), c, { rims: [1, 1, 1, 1] });
    K.of();
  }
  if (marks) {
    const o2 = { w: Math.min(0.05, w * 0.12), every: 5, more: w * 0.22, from, to };
    ticks(K, o, axis, h + 0.004, a + w * 0.4, b - w * 0.12, marks, dark ?? tone(ramp, 0.06), o2);
  }
}

/** An arm of a wheel from `r0` to `r1`, `w0` to `w1` wide, ridged along its middle and swept round by `bend`; `h0` its foot, `h1` its shoulders, `h2` its ridge. */
function arm(K, at, f, a, r0, r1, w0, w1, [h0, h1, h2], color, { bend = 0, n = bend ? 4 : 1, back = false } = {}) {
  const P = times(n + 1, (k) => {
    const [t, r] = [k / n, r0 + ((r1 - r0) * k) / n];
    const [q, e] = [a - bend * t, (w0 + (w1 - w0) * t) / 2 / r];
    return { l: (h) => at(q - e, r, h), r: (h) => at(q + e, r, h), m: (h) => at(q, r, h) };
  });
  for (let k = 0; k < n; k++) {
    const [p, q] = [P[k], P[k + 1]];
    const side = sub(p.r(0), p.l(0));
    K.face([p.l(h1), q.l(h1), q.m(h2), p.m(h2)], go(go([0, 0, 0], f, 1), side, -0.3), color, { rims: [1, 0, 1, 0] });
    K.face([p.r(h1), q.r(h1), q.m(h2), p.m(h2)], go(go([0, 0, 0], f, 1), side, 0.3), shade(color, 0.92), { rims: [1, 0, 1, 0] });
    K.face([p.l(h0), q.l(h0), q.l(h1), p.l(h1)], go([0, 0, 0], side, -1), shade(color, 0.76));
    K.face([p.r(h0), q.r(h0), q.r(h1), p.r(h1)], side, shade(color, 0.76));
    if (back) K.face([p.l(h0), q.l(h0), q.r(h0), p.r(h0)], go([0, 0, 0], f, -1), shade(color, 0.7));
  }
}

/**
 * A cast wheel about `o`: `n` teeth `deep` out to `R`, a rim with a raised lip at both its edges, `spokes` ridged arms swept
 * by `bend`, a stepped hub. One tooth stands at angle 0. `gone` is a tooth that broke off, `lean` tilts them all one way,
 * `web` a plate between the arms, `back` for one that is seen from behind, `plain` for a small one; `arc` [from, to] in
 * radians for the part of it that shows, `bare` for one whose teeth are cut elsewhere.
 */
export function gear(K, o, n, {
  axis = 'y', R, t = 0.4, deep = 0.3, rim = 0.2, hub = 0.22, spokes = 6, bend = 0, ramp = T.brass, web = null, gone = -1, back = false, lean = 0, plain = false, l = 0.52, bore = null, pin = T.steel, arc = null, turn = 0, wide = 0.1, stuff = madeOf(ramp), slim = 1, bare = false, sides: about = null,
} = {}) {
  const at = (a, r, h) => round(o, axis)(a + turn, r, h);
  const f = facing(axis);
  const h = t / 2;
  const root = R - deep;
  const inn = root * (1 - rim);
  const core = R * hub;
  const [c, up, low] = [tone(ramp, l), tone(ramp, l + 0.16), tone(ramp, l - 0.26)];
  K.next().of(stuff);
  const w = TAU / n;
  for (let k = 0; k < n && !bare; k++) {
    if (k === gone) continue;
    const a = k * w;
    if (arc && (Math.abs(Math.atan2(Math.sin(a - (arc[0] + arc[1]) / 2), Math.cos(a - (arc[0] + arc[1]) / 2))) > (arc[1] - arc[0]) / 2)) continue;
    const [r0, r1, t0, t1] = [a - w * 0.29 * slim, a + w * 0.29 * slim, a + w * (lean - 0.19 * slim), a + w * (lean + 0.19 * slim)];
    const b = root - 0.01;
    K.face([at(r0, b, h), at(r1, b, h), at(t1, R, h), at(t0, R, h)], f, up, { rims: [0, 1, 1, 1] });
    if (back) K.face([at(r0, b, -h), at(r1, b, -h), at(t1, R, -h), at(t0, R, -h)], go([0, 0, 0], f, -1), low);
    K.face([at(t0, R, -h), at(t1, R, -h), at(t1, R, h), at(t0, R, h)], sub(at(a, 2), at(a, 1)), c, { rims: [0, 1, 1, 1] });
    for (const [p, q, s] of [[r0, t0, -1], [r1, t1, 1]]) K.face([at(p, b, -h), at(q, R, -h), at(q, R, h), at(p, b, h)], sub(at(a + s * 0.2, R), at(a, R)), low, { rims: [0, 1, 1, 0] });
  }
  const sides = about ?? Math.max(12, plain ? n : Math.min(72, n * 2));
  const v = root - inn;
  const lip = t * 0.09;
  const part = arc ? { from: arc[0] / TAU, to: arc[1] / TAU, sides: Math.max(4, Math.round((sides * (arc[1] - arc[0])) / TAU)) } : { sides };
  const ring = plain
    ? [[root, -h], [root, h, c], [inn, h, up], [inn, -h, low]]
    : [[root, -h], [root, h, c], [root - v * 0.24, h, up], [root - v * 0.3, h - lip, low], [inn + v * 0.3, h - lip, c], [inn + v * 0.24, h, low], [inn, h, up], [inn, -h, low]];
  if (rim < 1) K.turn(o, axis, back ? [...ring, [root, -h, low]] : ring, { ...part, stuff, spin: turn / TAU });
  if (arc) return void K.of();
  if (web != null) K.turn(o, axis, [[inn, -h * 0.1], [core, -h * 0.1, web]], { sides: Math.min(sides, 32), stuff: SKIN.BARE });
  K.of(stuff);
  for (let k = 0; k < spokes; k++) arm(K, at, f, (k / spokes) * TAU, core * 0.94, inn + 0.01, Math.max(0.05, root * wide * 1.6), Math.max(0.04, root * wide), [back ? -h * 0.7 : -h * 0.6, h * 0.5, h * 0.82], c, { bend, back });
  K.of();
  const hs = Math.min(sides, plain ? 10 : 20);
  const q = bore ?? core * 0.42;
  const seat = [[core, h * 0.96, c], [core * 0.9, h * 1.16, up], [q * 1.25, h * 1.16, up]];
  K.turn(o, axis, [[core, back ? -h * 0.96 : -h * 0.6], ...seat, [q, h * 0.9, low], ...(bore ? [] : [[q * 0.98, h * 1.5, tone(pin, 0.5), madeOf(pin)], [q * 0.6, h * 1.62, tone(pin, 0.8), madeOf(pin)], [0, h * 1.62, tone(pin, 0.6), madeOf(pin)]])], { sides: hs, stuff });
  if (back) K.turn(o, axis, [[0, -h * 1.2], [core * 0.8, -h * 1.2, low], [core, -h * 0.96, low]], { sides: hs, stuff });
}

/* ------------------------------------------------------------ lamps and glass ------------------------------------------------------------ */

/** Six panes in a brass cage on (x, y0, z), `r` across the half, `tall` from sill to eaves, under a hipped hat with a finial. */
export function lampHead(K, G, [x, y0, z], r, tall, P, { glow = P.glow, hat = 1, sides = 6, muntin = true } = {}) {
  const S = madeOf(P.trim);
  const [c, up, low] = [tone(P.trim, 0.52), tone(P.trim, 0.72), tone(P.trim, 0.3)];
  const o = [x, y0, z];
  const flat = { sides, smooth: false, stuff: S };
  K.turn(o, 'y', [[r * 0.5, -0.14], [r * 1.12, -0.08, low], [r * 1.12, 0, c], [r * 0.9, 0.02, up]], flat);
  G.turn(o, 'y', [[r * 0.86, 0.01], [r * 0.92, tall * 0.3, glow[1]], [r * 0.96, tall * 0.68, glow[3]], [r, tall, glow[2]]], flat);
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * TAU;
    const p = (q, y, e = 0) => [x + Math.cos(a + e) * q, y0 + y, z + Math.sin(a + e) * q];
    K.bar(p(r * 0.92, 0), p(r * 1.05, tall), r * 0.15, r * 0.12, c, { up: [Math.cos(a), 0, Math.sin(a)], stuff: S, skip: 'nf' });
    if (muntin) K.bar(p(r * 0.96, tall * 0.68), p(r * 0.96, tall * 0.68, TAU / sides), r * 0.07, r * 0.07, c, { stuff: S, skip: 'nfa' });
  }
  const h = r * 1.15 * hat;
  K.turn([x, y0 + tall, z], 'y', [[r * 0.96, -0.01], [r * 1.36, 0, low], [r * 1.36, r * 0.12, c], [r * 0.74, h * 0.52, up], [r * 0.2, h, c]], flat);
  K.turn([x, y0 + tall + h, z], 'y', [[r * 0.2, 0], [r * 0.3, r * 0.12, up], [r * 0.1, r * 0.26, c], [r * 0.16, r * 0.38, up], [0, r * 0.62, c]], { sides: 5, stuff: S });
}

/** Star glass grown to a point: cut sides, dark at the root and white at the tip. */
export const shard = (G, at, dir, len, r, glow, { sides = 5, seed = 1, bands = 2 } = {}) => G.crystal(at, dir, len, r, (t, k) => shade(tone(glow, 0.05 + t * 0.8), k % 2 ? 1.05 : 0.9), { sides, seed, bands, foot: 1, tip: glow[3], shoulder: 0.5, neck: 0.66 });

/** A star of glass about `c`: `n` directions each with a spike of four sides, `R` long and `r` thick at the root. */
export function burst(G, c, spikes, glow) {
  for (const [dir, R, r] of spikes) {
    const f = unit(dir);
    const u = unit(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : UP));
    const v = cross(f, u);
    const tip = go(c, f, R);
    const q = times(4, (k) => go(go(go(c, f, r * 0.62), u, Math.cos((k * TAU) / 4) * r), v, Math.sin((k * TAU) / 4) * r));
    const m = times(4, (k) => lerp3(q[k], tip, 0.45));
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      const out = go(sub(lerp3(q[k], q[j], 0.5), c), f, -r * 0.4);
      G.face([q[k], q[j], m[j], m[k]], out, tone(glow, 0.5 + (k % 2) * 0.16));
      G.face([m[k], m[j], tip], out, tone(glow, 0.84 + (k % 2) * 0.16));
      G.face([c, q[k], q[j]], out, tone(glow, 0.36));
    }
  }
}

/* ------------------------------------------------------------ figures and clocks ------------------------------------------------------------ */

const ROMAN = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** The strokes of a clock's numeral `n`, in a box about its middle one high: [x0, y0, x1, y1] each. */
export const romanStrokes = (n) => {
  const out = [];
  const wide = { I: 0.26, V: 0.5, X: 0.52 };
  const all = [...ROMAN[n]].reduce((w, c) => w + wide[c], 0);
  let x = -all / 2;
  for (const c of ROMAN[n]) {
    const [l, r] = [x + 0.06, x + wide[c] - 0.06];
    if (c === 'I') out.push([(l + r) / 2, -0.5, (l + r) / 2, 0.5]);
    else if (c === 'V') out.push([l, 0.5, (l + r) / 2, -0.5], [(l + r) / 2, -0.5, r, 0.5]);
    else out.push([l, 0.5, r, -0.5], [l, -0.5, r, 0.5]);
    x += wide[c];
  }
  return out;
};
/** The hours round a face at height `h`, their middles `r` out and `s` high, their feet to its middle; `first` where twelve stands. */
export function hours(K, o, axis, h, r, s, color, { w = 0.05, stuff = SKIN.BARE, first = axis === 'y' ? -TAU / 4 : TAU / 4 } = {}) {
  const way = axis === 'y' ? 1 : -1;
  const at = round(o, axis);
  for (let k = 0; k < 12; k++) {
    const a = first + (way * k * TAU) / 12;
    const put = (x, y) => { const q = r + y * s; return at(a + (way * x * s) / q, Math.hypot(q, x * s * 0.2), h); };
    strokes(K, romanStrokes(k || 12), put, facing(axis), w / s, color, { stuff });
  }
}
/** The hand of a clock from its middle toward angle `a`: a blade `len` long with a ring let into it, and a tail. */
export function hand(K, o, a, len, w, color, { h = 0, t = 0.03, tail = len * 0.24, stuff = SKIN.IRON, axis = 'z' } = {}) {
  const at = round(o, axis);
  const p = (x, y, d) => at(a + Math.atan2(y, x), Math.hypot(x, y), h + d);
  sawn(K, [[-tail, -w * 0.9], [0, -w * 0.5], [len * 0.62, -w * 0.4], [len * 0.72, -w * 1.1], [len, 0], [len * 0.72, w * 1.1], [len * 0.62, w * 0.4], [0, w * 0.5], [-tail, w * 0.9]], (x, y, d) => p(x, y, d), 0, t, color, { stuff, back: false });
}

const arc = (cx, cy, r, a0, a1, n = 10) => times(n, (i) => {
  const [p, q] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
  return [cx + Math.cos(p) * r, cy + Math.sin(p) * r, cx + Math.cos(q) * r, cy + Math.sin(q) * r];
});
/** Each House's sign as strokes in a box from -1 to 1, y up, in the order the Houses are met. */
export const SIGNS = [
  // The Lantern.
  [[-0.5, -0.7, 0.5, -0.7], [-0.42, -0.7, -0.5, 0.3], [0.42, -0.7, 0.5, 0.3], [-0.62, 0.3, 0.62, 0.3], [-0.5, 0.3, 0, 0.62], [0.5, 0.3, 0, 0.62], ...arc(0, 0.76, 0.16, 0, TAU, 8), [0, -0.5, 0, 0.02], [-0.12, -0.34, 0.12, -0.34]],
  // The Bull.
  [...arc(0, -0.32, 0.5, 0, TAU, 16), ...arc(0, 0.86, 0.68, -2.9, -0.24, 10)],
  // The Archer.
  [[-0.7, -0.7, 0.7, 0.7], [0.7, 0.7, 0.12, 0.7], [0.7, 0.7, 0.7, 0.12], [-0.56, 0.02, -0.02, -0.56], ...arc(-0.1, -0.1, 0.86, -0.6, 2.17, 10)],
  // The Twins.
  [[-0.32, -0.56, -0.32, 0.56], [0.32, -0.56, 0.32, 0.56], ...arc(0, 1.36, 1.02, -2.3, -0.84, 8), ...arc(0, -1.36, 1.02, 0.84, 2.3, 8)],
  // The Tide.
  [-0.48, 0, 0.48].flatMap((y) => times(12, (i) => [-0.84 + i * 0.14, y + Math.sin(i * 1.05) * 0.16, -0.7 + i * 0.14, y + Math.sin((i + 1) * 1.05) * 0.16])),
  // The Scales.
  [[0, -0.76, 0, 0.7], [-0.4, -0.76, 0.4, -0.76], [-0.74, 0.5, 0.74, 0.5], [-0.74, 0.5, -0.96, -0.1], [-0.74, 0.5, -0.5, -0.1], [0.74, 0.5, 0.96, -0.1], [0.74, 0.5, 0.5, -0.1], ...arc(-0.73, -0.1, 0.24, Math.PI, TAU, 5), ...arc(0.73, -0.1, 0.24, Math.PI, TAU, 5)],
  // The Sting.
  [[-0.8, -0.5, -0.8, 0.46], ...arc(-0.56, 0.4, 0.24, 0, Math.PI, 5), [-0.32, -0.5, -0.32, 0.46], ...arc(-0.08, 0.4, 0.24, 0, Math.PI, 5), [0.16, 0.4, 0.16, -0.36], ...arc(0.46, -0.36, 0.3, Math.PI, TAU, 6), [0.76, -0.36, 0.76, 0.3], [0.76, 0.42, 0.5, 0.1], [0.76, 0.42, 0.98, 0.1]],
  // The Lion.
  [...arc(0, 0, 0.42, 0, TAU, 14), ...times(12, (i) => [0.56, 0.86].flatMap((r) => [Math.cos((i / 12) * TAU) * r, Math.sin((i / 12) * TAU) * r])), [-0.16, 0.08, -0.12, 0.08], [0.16, 0.08, 0.12, 0.08], [0, -0.04, 0, -0.16]],
  // The Wright.
  [[0, 0.74, -0.52, -0.76], [0, 0.74, 0.52, -0.76], [-0.3, -0.1, 0.3, -0.1], ...arc(0, 0.76, 0.12, 0, TAU, 6), ...arc(0, 0.2, 0.92, -2.3, -0.84, 8)],
];
/** How far (u, v) is from the strokes of House `k`'s sign. */
export const signOff = (k, u, v) => SIGNS[k].reduce((d, s) => Math.min(d, offLine(u, v, ...s)), 9);
export const offLine = (px, py, x0, y0, x1, y1) => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const k = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1e-9)));
  return Math.hypot(px - x0 - dx * k, py - y0 - dy * k);
};
/** A House's sign on a medal `R` across its half and `deep` thick, on the frame's own z 0 and facing +z: a turned rim, enamel, the sign let into it in light. */
export function medal(K, G, k, P, R, deep = 0.16) {
  const [c, up, low] = [tone(P.trim, 0.5), tone(P.trim, 0.74), tone(P.trim, 0.26)];
  const back = tone(P.enamel, 0.34);
  K.turn([0, 0, 0], 'z', [[R, 0], [R, deep * 0.7, c], [R * 0.95, deep, up], [R * 0.86, deep, c], [R * 0.83, deep - 0.05, low], [0, deep - 0.05, back, SKIN.BARE]], { sides: 24, stuff: madeOf(P.trim) });
  const at = (d) => (x, y) => [x * R * 0.76, y * R * 0.76, deep - 0.05 + d];
  strokes(K, SIGNS[k], at(0.008), Z, 0.27, up, { stuff: madeOf(P.trim) });
  strokes(G, SIGNS[k], at(0.016), Z, 0.15, P.glow[3]);
}

export { SKIN, cross, fine, framed, go, hash3, inlay, len3, lerp3, links, loft, mix, ngon, oblong, pieces, rect, roundPath, sawn, shade, stroke, sub, unit };
