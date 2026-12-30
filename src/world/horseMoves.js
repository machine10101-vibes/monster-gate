import * as THREE from 'three';
import { after, ripple, rippling } from '../entities/adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../entities/beastMoves.js';
import { hash3 } from '../engine/voxel.js';
import { GIVE, SPEC, SPINE } from './horseForm.js';

/**
 * How the riding horses go. A hoof stays exactly where it came down, on the ground that is there, until its turn comes to
 * leave it, whatever the pace; the stride is as long and as quick as a horse's is at that speed, and the hooves fall as they do
 * in life: one after another at a walk, two and two at a trot, in three beats at a canter and in four and a leap at a gallop.
 *
 * The legs bend as a horse's do. A foreleg that carries weight is one straight prop from the elbow to the fetlock, which sinks
 * toward the ground as the weight comes over it; picked up, it folds at the knee. In a hind leg the stifle and the hock can only
 * bend together. Over them the shoulders slide, the loins gather and stretch, and the neck, the mane and the tail come after.
 *
 * Standing, it has habits, a few seconds of each. They go by World 1's clock and by who is riding, so that everybody sees the same.
 */
const { sin, cos, max, min, abs, PI, atan2, sqrt, hypot, floor, acos, sign } = Math;
const TAU = PI * 2;
const S = 0.01;
/** The hips from the middle of the trunk, (y, z) in metres: what it rears about. */
const HIPS = [0.04, -0.5];
/** ... and how far it goes up. */
const UP = 0.7;
const frac = (v) => v - floor(v);

/* ------------------------------------------------------------------ */
/* What bends                                                         */
/* ------------------------------------------------------------------ */

const at = Object.fromEntries(SPEC.map((p) => [p.id, p.pivot]));
const near = (d) => smooth(clamp(d, 0, 1));
/** Points of the trunk from its own pivot, in centimetres, and where they go. */
const [by, bz] = [at.body[1], at.body[2]];
const loose = (z) => near((-8 - z) / 28);
const slide = (y, z, r) => (px, py, pz) => (abs(px) < 4 ? 0 : sign(px) * near(1 - hypot((py + by - y) / 1.3, pz + bz - z) / r) * near((abs(px) - 4) / 8));
const [foreSlide, hindSlide] = [slide(112, 45, 26), slide(112, -62, 27)];
const TRUNK = [
  // The croup tucked under it (nose-down is the same way round), and swung to the side.
  (x, y, z, out) => { const w = loose(z); out[1] = -(z + bz - GIVE[2]) * w; out[2] = (y + by - GIVE[1]) * w; },
  (x, y, z, out) => { const w = loose(z); out[0] = (z + bz - GIVE[2]) * w; out[2] = -x * w; },
  // A breath: the ribs out to either side.
  (x, y, z, out) => { out[0] = sign(x) * near(abs(x) / 14) * near(1 - abs(z + bz + 6) / 40) * near(1 - abs(y + by - 108) / 34); },
  // One shoulder forward and the other back, and the same with the haunches.
  (x, y, z, out) => { out[2] = foreSlide(x, y, z); },
  (x, y, z, out) => { out[2] = hindSlide(x, y, z); },
];
/** How much of a point near the root of the neck stays with the shoulders when the neck goes up or down. */
const rooted = (y, z) => 1 - near((y * SPINE.y + z * SPINE.z + 10) / 44);
/** The neck, bent all along it: nose down and to the side. The head is carried to where that puts it (`headOn`). */
const along = (y, z) => clamp(y * SPINE.y + z * SPINE.z, 0, SPINE.long);
const NECK = [
  (x, y, z, out) => { const s = along(y, z); out[1] = (-z * s + (s * s * SPINE.z) / 2) / SPINE.long; out[2] = (y * s - (s * s * SPINE.y) / 2) / SPINE.long; },
  (x, y, z, out) => { const s = along(y, z); out[0] = (z * s - (s * s * SPINE.z) / 2) / SPINE.long; out[2] = (-x * s) / SPINE.long; },
  // Its root, turned back by as much as the joint has turned (together the two undo a turn wholly; see `carry`).
  (x, y, z, out) => { const w = rooted(y, z); out[1] = y * w; out[2] = z * w; },
  (x, y, z, out) => { const w = rooted(y, z); out[1] = -z * w; out[2] = y * w; },
  // Put out to its full length.
  (x, y, z, out) => { const s = along(y, z) / SPINE.long; out[1] = s * SPINE.y; out[2] = s * SPINE.z; },
];
/** How loosely a hair of the mane hangs: not at all along the crest, wholly at its end. */
const free = (x, y, z) => near((17 - (y * SPINE.z - z * SPINE.y)) / 24 + abs(x) / 34 - 0.1);
const MANE = [
  ...NECK,
  (x, y, z, out) => { out[0] = 10 * free(x, y, z); },
  (x, y, z, out) => { const k = 12 * free(x, y, z); out[0] = sign(x) * k * 0.35; out[1] = k * (SPINE.z * 0.7 - SPINE.y * 0.5); out[2] = k * (-SPINE.y * 0.7 - SPINE.z * 0.5); },
  ...rippling((x, y, z, out) => { const k = free(x, y, z); out[0] = 2.6 * k; out[1] = 1.1 * k; return along(y, z) * 0.13 + k * 1.6; }),
];
/** The forelock, or the plume: lifted off, and blown to the side. */
const LOCK = [
  (x, y, z, out) => { const k = near((hypot(y, z) - 5) / 24); out[1] = 8 * k; out[2] = 3 * k; },
  (x, y, z, out) => { out[0] = 8 * near((hypot(y, z) - 5) / 24); },
];
/** How freely a point of a warhorse's cloth hangs, from where it is sewn on to its hem. */
const hung = (y) => near((-3 - y) / 30);
/** The cloth over a haunch (`s` 1 on the left): forward, out from the leg, streaming behind, and a ripple along it. */
const capeOf = (s) => [
  (x, y, z, out) => { out[2] = 10 * hung(y); },
  (x, y, z, out) => { const k = hung(y); out[0] = s * 10 * k; out[1] = 2.4 * k * k; },
  (x, y, z, out) => { const k = hung(y); out[2] = -13 * k; out[1] = 8 * k * k; out[0] = s * 3 * k; },
  ...rippling((x, y, z, out) => { out[0] = s * 2.2 * hung(y); return z * 0.2 - y * 0.12; }),
];
/** ... and under the breast: pushed forward by the left leg and by the right one, to a side, back, and its ripple. */
const pushed = (s) => (x, y, z, out) => { const k = hung(y) * near(0.5 + (s * x) / 14) * near((z - 6) / 20); out[2] = 13 * k; out[1] = 7 * k * k; };
const BIB = [
  pushed(1), pushed(-1),
  (x, y, z, out) => { out[0] = 8 * hung(y); },
  (x, y, z, out) => { const k = hung(y); out[2] = -6 * k; out[1] = 2 * k; },
  ...rippling((x, y, z, out) => { const k = 1.5 * hung(y); out[2] = k * near(z / 20); out[0] = k * near(abs(x) / 24) * sign(x) * 0.6; return x * 0.2 - y * 0.12; }),
];
/** The blades over the quarters: spread, as a hand's fingers are. */
const WING = [
  (x, y, z, out) => { out[1] = (y + z * 0.16) * 0.8 * near(-z / 46); },
];
export const BENDS = { body: TRUNK, neck: NECK, mane: MANE, lock: LOCK, capeL: capeOf(1), capeR: capeOf(-1), bib: BIB, wingL: WING, wingR: WING };

/* ------------------------------------------------------------------ */
/* Gaits                                                              */
/* ------------------------------------------------------------------ */

/**
 * When in a stride each hoof comes down (left fore, right fore, left hind, right hind), the share of it that it stays there, how
 * high the fetlocks are picked up in front and behind (metres), how high the body is thrown, how it rocks (radians) and how the
 * loins gather.
 */
const GAITS = {
  walk: { fall: [0.25, 0.75, 0, 0.5], duty: 0.62, lift: [0.1, 0.075], rise: 0.008, pitch: 0.012, gather: 0.01 },
  trot: { fall: [0.5, 0, 0, 0.5], duty: 0.42, lift: [0.21, 0.14], rise: 0.034, pitch: 0.01, gather: 0.012 },
  canter: { fall: [0.58, 0.3, 0.3, 0], duty: 0.36, lift: [0.3, 0.2], rise: 0.055, pitch: 0.09, gather: 0.12 },
  gallop: { fall: [0.5, 0.38, 0.1, 0], duty: 0.26, lift: [0.42, 0.28], rise: 0.05, pitch: 0.07, gather: 0.2 },
};
const PACES = Object.keys(GAITS);
for (const g of Object.values(GAITS)) g.off = g.fall.map((f) => (1 - f) % 1);
/** With the right fore leading instead, left and right change over. */
const led = (g, i, right) => g.off[right ? i ^ 1 : i];

/** Strides a second at a pace (m/s): stride length grows with speed, so the beat quickens slowly. */
export function horseStrideRate(speed) {
  const v = max(0, speed);
  if (v < 0.05) return 0;
  return 0.5 + min(v, 2) * 0.26 + max(0, min(v, 6) - 2) * 0.15 + max(0, v - 6) * 0.085;
}

/** The blend of gaits at a pace, each weight 0..1 summing to 1 (all 0 at a standstill). */
export function gaitWeights(speed) {
  const v = max(0, speed);
  const w = { walk: 0, trot: 0, canter: 0, gallop: 0 };
  if (v < 0.15) return w;
  const band = (a, b) => clamp((v - a) / (b - a), 0, 1);
  const t1 = band(2.2, 3.2);
  const t2 = band(5, 6.2);
  const t3 = band(10, 12);
  w.walk = 1 - t1;
  w.trot = t1 * (1 - t2);
  w.canter = t2 * (1 - t3);
  w.gallop = t3;
  return w;
}

/** The gait it is mostly in, or null at a standstill. */
const mostly = (gw) => {
  let gait = null;
  let most = 0.25;
  for (const name of PACES) if (gw[name] > most) [most, gait] = [gw[name], name];
  return gait;
};

/**
 * How many hooves came down as the stride ran on from phase `from` to phase `to` (a frame apart), in the gait the
 * horse is mostly in: the beat for hoof sounds and the dust a running horse throws. A horse that has set its hooves down
 * itself says how many of them there were.
 */
export function hoofFalls(model, from, to) {
  if (model.gone) {
    const n = model.gone.fell;
    model.gone.fell = 0;
    return n;
  }
  const gait = mostly(model.gait);
  if (!gait) return 0;
  const span = (((to - from) % 1) + 1) % 1;
  if (span <= 0 || span > 0.5) return 0;
  let n = 0;
  for (const off of GAITS[gait].off) {
    // A hoof lands as its stance begins: where the stride's phase plus the hoof's offset comes round to 0.
    const into = (((1 - off - from) % 1) + 1) % 1;
    if (into > 0 && into <= span) n++;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/* Habits                                                             */
/* ------------------------------------------------------------------ */

/** How far into something that lasts from `a` to `b`, with `i` seconds to come into it and `o` to leave it. */
const hold = (s, a, b, i = 0.5, o = i) => ramp(a, a + i, s) * (1 - ramp(b - o, b, s));
const wave = (s, a, b, hz) => (s > a && s < b ? sin((s - a) * hz * TAU) * hold(s, a, b, min(0.2, (b - a) / 3)) : 0);
/** Seconds of one habit before the next. */
const SPELL = 6.5;
/**
 * What it does with itself as it stands, `s` seconds into it; `side` 1 or -1. `h` takes: neck (down), curl (the neck's own bend,
 * nose down), turn (looking to its left), nod, tilt, jaw, ears (0 pricked, 1 flat), flap (the mane), whisk (the tail), low and
 * lean (the croup sinking and going to a side), and hoof: [which, how far picked up, forward, out, how far it hangs] (or hooves,
 * one of those for each of several); rear (0..1, up on its hind legs) and strike (its fore hooves in the air), bob and back (the
 * trunk higher and further forward over its hooves, metres), wing (what it has over its quarters opened, 0..1) and float (its hair
 * lifted as by a wind of its own, 0..1).
 */
export const HABITS = {
  stand() {},
  look(h, s, side) {
    const k = hold(s, 0.4, 5.4, 0.7);
    h.neck = -0.16 * k;
    h.curl = -0.1 * k;
    h.turn = side * k * (s < 3 ? 0.6 : lerp(0.6, -0.5, ramp(3, 3.5, s)));
    h.prick = k;
  },
  graze(h, s, side) {
    const k = hold(s, 0.2, 6.2, 1.1, 0.9);
    h.neck = 1.7 * k;
    h.curl = 0.2 * k;
    h.reach = 0.09 * k;
    h.bow = 0.07 * k;
    h.nod = -0.3 * k + 0.09 * wave(s, 1.4, 5.2, 1.1);
    h.turn = side * k * 0.16 * sin(s * 1.1);
    h.jaw = max(0, wave(s, 1.3, 5.6, 2.2)) * 0.1;
    h.hoof = [side > 0 ? 0 : 1, 0, 0.16 * k, 0.03 * k, 0];
    h.eyes = 0.35 * k;
  },
  shake(h, s) {
    const k = hold(s, 0.9, 2.3, 0.25, 0.5);
    const w = sin((s - 0.9) * TAU * 4.2) * k;
    h.neck = 0.2 * hold(s, 0.5, 2.6, 0.5);
    h.turn = w * 0.22;
    h.tilt = sin((s - 0.9) * TAU * 4.2 - 0.9) * k * 0.42;
    h.flap = w * 1.5;
    h.ears = k * 0.5;
    h.eyes = k;
  },
  paw(h, s, side) {
    const k = hold(s, 0.7, 4.3, 0.4);
    const u = frac((s - 0.7) / 0.9);
    // Up and out in front, and dragged back over the ground.
    const up = u < 0.45 ? sin((u / 0.45) * PI) : 0;
    h.hoof = [side > 0 ? 0 : 1, k * (0.03 + up * 0.17), k * (u < 0.45 ? lerp(-0.1, 0.26, smooth(u / 0.45)) : lerp(0.26, -0.1, smooth((u - 0.45) / 0.55))), 0, k * (0.25 + up * 0.5)];
    h.neck = 0.24 * k;
    h.nod = 0.12 * k + 0.05 * k * sin(u * TAU);
    h.curl = 0.12 * k;
  },
  rest(h, s, side) {
    const k = hold(s, 0.2, 6.4, 0.7);
    h.hoof = [side > 0 ? 2 : 3, 0, k * 0.07, 0, k * 0.8];
    h.lean = side * k;
    h.neck = 0.2 * k;
    h.eyes = 0.45 * k;
    h.ears = 0.3 * k;
  },
  stamp(h, s, side) {
    const k = hold(s, 1, 1.75, 0.3, 0.1) + hold(s, 2.3, 2.9, 0.25, 0.1);
    h.hoof = [side > 0 ? 2 : 3, k * 0.16, k * 0.1, 0, k * 0.7];
    h.whisk = side * 1.6 * hold(s, 0.7, 3.4, 0.2);
    h.turn = side * 0.34 * hold(s, 0.6, 3.6, 0.5);
    h.ears = 0.4 * hold(s, 0.7, 3.2, 0.3);
  },
  toss(h, s) {
    const k = hold(s, 0.6, 2.7, 0.3);
    h.nod = -0.36 * k * max(0, sin((s - 0.6) * TAU * 1.45)) + 0.12 * k;
    h.neck = -0.17 * k * max(0, sin((s - 0.6) * TAU * 1.45 + 0.5));
    h.flap = 0.8 * wave(s, 0.6, 2.9, 1.45);
    h.jaw = 0.07 * k;
  },
  snort(h, s) {
    const k = hold(s, 1, 1.9, 0.18, 0.4);
    h.neck = 0.14 * hold(s, 0.6, 2.8, 0.4);
    h.nod = 0.1 * k + 0.05 * wave(s, 1, 2, 9);
    h.jaw = 0.04 * k;
    h.blow = k;
  },
  round(h, s, side) {
    const k = hold(s, 0.5, 4.6, 0.8);
    h.turn = side * 1.25 * k;
    h.neck = 0.14 * k;
    h.curl = 0.06 * k;
    h.nod = 0.1 * k + 0.14 * k * max(0, wave(s, 2, 3.6, 1.6));
    h.prick = k * 0.6;
  },
  /** Up on its haunches, striking out in front, and down again. */
  rear(h, s) {
    const k = ramp(1, 1.85, s) * (1 - ramp(2.95, 3.65, s));
    const sink = hold(s, 0.5, 1.4, 0.4);
    h.rear = k;
    h.strike = s * TAU * 1.7;
    h.bow = 0.05 * sink;
    h.curl = 0.12 * sink + 0.3 * k;
    h.neck = -0.12 * k + 0.1 * sink;
    h.jaw = 0.13 * hold(s, 1.5, 3, 0.25);
    h.ears = 0.5 * k;
    h.flap = 0.6 * wave(s, 1.2, 3.8, 1.3);
    h.whisk = 0.6 * k;
    h.blow = hold(s, 3.6, 4.5, 0.15, 0.4);
    h.nod = 0.1 * hold(s, 3.5, 4.6, 0.2, 0.5);
  },
  /** It will not stand: a trot that goes nowhere. */
  dance(h, s) {
    const k = hold(s, 0.6, 5.2, 0.8);
    const u = s * TAU * 1.05;
    const [a, b] = [max(0, sin(u)) ** 0.8 * k, max(0, -sin(u)) ** 0.8 * k];
    const on = (i, n) => [i, n * (i < 2 ? 0.2 : 0.1), n * (i < 2 ? 0.1 : 0.05), 0, n * 0.75];
    h.hooves = [on(0, a), on(3, a), on(1, b), on(2, b)];
    h.bob = 0.03 * k * abs(sin(u));
    h.neck = -0.12 * k;
    h.curl = 0.2 * k + 0.03 * k * sin(u * 2);
    h.nod = 0.1 * k;
    h.flap = 0.35 * k * sin(u);
    h.whisk = 0.25 * k;
    h.jaw = 0.03 * k;
  },
  /** At the line: sunk back on its haunches and rocking there, and up as if the gate had opened. */
  ready(h, s) {
    const k = hold(s, 0.5, 4.4, 0.7, 0.28);
    const rock = wave(s, 1.3, 4.1, 0.8);
    const off = hold(s, 4.12, 5.4, 0.36, 0.66);
    h.back = -0.2 * k + 0.04 * rock + 0.07 * off;
    h.bob = -0.085 * k - 0.014 * rock;
    h.bow = -0.03 * k + 0.02 * rock;
    h.neck = 0.36 * k - 0.16 * off;
    h.curl = 0.14 * k + 0.05 * rock;
    h.rear = 0.42 * off;
    h.strike = 4.2;
    h.prick = k;
    h.whisk = 0.35 * k;
    h.jaw = 0.05 * off;
    h.blow = off;
    h.wing = max(0.55 * k + 0.12 * rock, off);
  },
  /** Its head up and a hoof held, its hair rising round it. */
  shine(h, s, side) {
    const k = hold(s, 0.5, 6, 1, 0.9);
    const up = hold(s, 1.1, 4.3, 0.6, 0.45);
    h.neck = -0.22 * k;
    h.curl = 0.12 * k + 0.03 * wave(s, 1.4, 5.4, 0.4);
    h.turn = side * k * 0.42 * sin((s - 0.5) * 1.15);
    h.hoof = [side > 0 ? 0 : 1, 0.2 * up, 0.12 * up, 0, 0.8 * up];
    h.prick = k;
    h.float = k;
  },
  /** Hot: a hind hoof lashed out behind, and then its quarters thrown up and both of them. */
  kick(h, s, side) {
    const k = hold(s, 0.4, 4.6, 0.5, 0.8);
    // Gathered under it, thrown back, and set down again.
    const lash = (a, long) => [hold(s, a, a + long, 0.3, 0.34), ramp(a + 0.3, a + 0.52, s) * (1 - ramp(a + long - 0.62, a + long - 0.2, s))];
    const [up1, out1] = lash(0.8, 1.3);
    const [up2, out2] = lash(2.35, 1.5);
    const hind = (i, up, out) => [i, 0.16 * up + (0.42 + 0.22 * out2) * out, 0.12 * up - 0.95 * out, 0, 0.7 * up + 0.9 * out];
    const near = side > 0 ? 2 : 3;
    h.hooves = [hind(near, max(up1, up2), max(out1, out2)), hind(5 - near, up2, out2)];
    h.bow = 0.05 * k + 0.05 * out1 + 0.06 * up2 + 0.3 * out2;
    h.bob = -0.03 * up2 + 0.13 * out2;
    h.lean = side * out1;
    h.neck = 0.3 * k - 0.1 * out2;
    h.turn = side * 0.42 * k * (1 - out2);
    h.ears = k;
    h.jaw = 0.09 * out2;
    h.whisk = 0.8 * k * (1 - out2);
    h.wing = 0.4 * k + 0.6 * max(out1, out2);
    h.blow = hold(s, 4.1, 5, 0.15, 0.4);
  },
  /** A courtier's bow: one foreleg put out before it, the other drawn back under it, its nose to its chest. */
  bow(h, s, side) {
    const k = hold(s, 0.4, 5.8, 1.4, 1.3);
    const near = side > 0 ? 0 : 1;
    h.hooves = [[near, 0.05 * hold(s, 0.5, 1.6, 0.4), 0.42 * k, 0.02 * k, 0], [1 - near, 0.05 * k, -0.42 * k, 0, 1.5 * k]];
    h.bow = 0.46 * k;
    h.bob = -0.3 * k;
    h.back = -0.2 * k;
    h.neck = 0.1 * k;
    h.curl = 0.42 * k + 0.06 * wave(s, 1.9, 4.2, 0.5);
    h.nod = 0.3 * k;
    h.prick = k * 0.5;
    h.eyes = 0.5 * hold(s, 1.6, 4.4, 0.4);
    h.wing = 0.8 * k;
  },
  /** The levade: up on its haunches, no higher than that, its fore hooves folded, and held. */
  levade(h, s) {
    const k = ramp(0.9, 2, s) * (1 - ramp(4.2, 5, s));
    const sink = hold(s, 0.4, 1.4, 0.45);
    h.rear = 0.68 * k;
    h.strike = 4.2;
    h.bow = 0.05 * sink;
    h.curl = 0.12 * sink + 0.36 * k;
    h.nod = 0.12 * k;
    h.prick = k;
    h.wing = k;
    h.blow = hold(s, 4.9, 5.7, 0.15, 0.4);
  },
  whinny(h, s) {
    const k = hold(s, 0.6, 2.8, 0.35, 0.5);
    h.neck = -0.28 * k;
    h.curl = -0.2 * k;
    h.nod = -0.2 * k + 0.035 * wave(s, 0.9, 2.7, 9);
    h.jaw = k * (0.15 + 0.04 * sin(s * TAU * 9));
    h.prick = k;
    h.blow = k;
    h.whisk = 0.5 * k;
  },
};
/** How often it does each. */
const OFTEN = { stand: 3, look: 3, rest: 3, shake: 1.4, stamp: 1.6, toss: 1.3, snort: 1.3, round: 1.3, paw: 1, graze: 1.6, whinny: 0.6 };
const pick = (of, r) => {
  const list = Object.entries(of);
  let left = r * list.reduce((n, [, w]) => n + w, 0);
  for (const [name, w] of list) if ((left -= w) < 0) return name;
  return list[0][0];
};
/** The habit a horse is in at a time of World 1's, and how far into it. `who` is a number of its own. */
export function habitAt(t, who = 0, of = OFTEN) {
  const n = floor(t / SPELL + frac(who * 0.6180339));
  const s = frac(t / SPELL + frac(who * 0.6180339)) * SPELL;
  const r = (k) => hash3(n % 100003, who % 9973, k, 77);
  return { name: pick(of, r(1)), s, side: r(2) < 0.5 ? 1 : -1 };
}
/** A number out of a rider's name. */
export const whose = (name) => {
  let n = 7;
  for (const c of String(name || '')) n = (n * 31 + c.charCodeAt(0)) % 99991;
  return n;
};

/* ------------------------------------------------------------------ */
/* Legs                                                               */
/* ------------------------------------------------------------------ */

/** A vector down a leg as [how long, which way]: 0 straight down, more of it forward. */
const bone = (y, z) => [hypot(y, z), atan2(z, -y)];
/** What a leg is made of, from the joints as they are placed. */
function legOf(model, i, joints) {
  const [top, ...rest] = joints;
  const o = rest.map((g) => g.position.clone());
  const front = i < 2;
  const L = {
    front, side: i % 2 ? -1 : 1, top, joints, hang: top.parent, over: front ? model.parts.body : model.parts.croup,
    // How far to the side the hoof is from the joint the leg hangs from: turning about x never changes it.
    out: o.reduce((n, v) => n + v.x, 0),
    pastern: bone(o[o.length - 1].y, o[o.length - 1].z), own: top.position.clone(),
    down: true, u: 1, off: 0, x: 0, y: 0, z: 0, yaw: 0, tip: 0, load: 1, slid: 0, from: new THREE.Vector3(), fet: new THREE.Vector3(),
  };
  if (front) Object.assign(L, { up: bone(o[0].y, o[0].z), low: bone(o[1].y, o[1].z) });
  // The thigh and the cannon bone stay alongside each other however the leg is bent: together they are one bone, and the gaskin the other.
  else Object.assign(L, { up: bone(o[0].y + o[2].y, o[0].z + o[2].z), low: bone(o[1].y, o[1].z) });
  L.reach = L.up[0] + L.low[0];
  model.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.root.matrixWorld).invert();
  const c = joints[joints.length - 1].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  L.home = { x: c.x, y: c.y, z: c.z };
  // From the coffin joint to the toe, along the ground.
  L.toe = 0.075;
  for (const g of joints) g.rotation.order = 'ZXY';
  return L;
}

const _p = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _hip = new THREE.Vector3();
const _f = new THREE.Vector3();
const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _t = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Where the coffin joint is over a place on the ground, with the hoof tipped by `tip` (more: the heel up). Left in `v`. */
function coffin(L, x, y, z, yaw, tip, v) {
  const h = L.home.y;
  const t = tip > 0 ? L.toe : -L.toe * 0.8;
  const fwd = t - t * cos(tip) + h * sin(tip);
  return v.set(x + sin(yaw) * fwd, y + h * cos(tip) + t * sin(tip), z + cos(yaw) * fwd);
}

/** Bends a leg to put its fetlock at `f` (in the space of what it hangs from, from its top joint). */
function bend(L, f) {
  const h = sqrt(max(1e-6, f.x * f.x + f.y * f.y - L.out * L.out));
  const out = clamp(atan2(f.x, -f.y) - atan2(L.out, h), -0.6, 0.6);
  const d = clamp(hypot(h, f.z), abs(L.up[0] - L.low[0]) + 0.02, L.reach * 0.9998);
  const way = atan2(f.z, h);
  const a = way + acos(clamp((L.up[0] ** 2 + d * d - L.low[0] ** 2) / (2 * L.up[0] * d), -1, 1));
  const b = atan2(d * sin(way) - L.up[0] * sin(a), d * cos(way) - L.up[0] * cos(a));
  // (Turning about x by a plus takes a leg back.)
  const [one, two] = [L.up[1] - a, L.low[1] - b];
  L.joints[0].rotation.set(one, 0, out);
  L.joints[1].rotation.set(two - one, 0, 0);
  if (!L.front) L.joints[2].rotation.set(one - two, 0, 0);
  // How the cannon bone lies now, from how it stands at rest.
  return L.front ? two : one;
}

/* ------------------------------------------------------------------ */
/* The horse                                                          */
/* ------------------------------------------------------------------ */

/** Ties a built horse's joints together for `animateHorse`; `g` its joints by name. */
export function rigHorse(model, g, manner = {}) {
  const legs = ['FL', 'FR', 'BL', 'BR'].map((n) => ({
    blade: g[`blade${n}`], up: g[`leg${n}`], gas: g[`gas${n}`], low: g[`low${n}`], foot: g[`foot${n}`], hoof: g[`hoof${n}`], front: n[0] === 'F', side: n[1] === 'L' ? 1 : -1,
  }));
  model.parts = {
    body: g.body, croup: g.croup, neck: g.neck, mane: g.mane, head: g.head, jaw: g.jaw, lock: g.lock, lids: [g.lidL, g.lidR], earL: g.earL, earR: g.earR,
    wings: [g.wingL, g.wingR],
    tails: [g.tail, g.tail2, g.tail3, g.tail4, g.tail5], irons: [g.stirR, g.stirL], legs,
  };
  const meshes = (o) => o.children.filter((c) => c.isMesh);
  model.bent = { body: meshes(g.body), neck: meshes(g.neck), mane: meshes(g.mane), lock: meshes(g.lock), capes: [meshes(g.capeL), meshes(g.capeR)], bib: meshes(g.bib), wings: [meshes(g.wingL), meshes(g.wingR)] };
  model.legs = legs.map((l, i) => legOf(model, i, [l.up, ...(l.gas ? [l.gas] : []), l.low, l.foot, l.hoof]));
  model.manner = { habits: OFTEN, proud: 0, stretch: 0, drift: 0, hair: 1, ...manner };
  model.gait = { walk: 0, trot: 0, canter: 0, gallop: 0 };
  model.phase = 0;
  model.sway = {};
  model.gone = { fell: 0, at: new THREE.Vector3(), v: 0, acc: 0, right: false, thud: 0, snort: false, drop: 0, slope: 0, high: 0, stood: 0, breath: 0, lid: 0 };
  model.head0 = g.head.position.clone();
  for (const lid of model.parts.lids) lid.visible = false;
  return model;
}

/** A warhorse's cloth: it hangs behind whatever the horse does, is pushed out by the legs under it, and flies at speed. */
function drape(model, { dt, move, acc, fast, turn, still0, h, t, rear }) {
  const { legs, sway: Y, bent, gone: G } = model;
  const wind = still0 ? 0 : 0.12 + 0.5 * move + 0.5 * fast;
  bent.capes.forEach((list, i) => {
    const s = i ? -1 : 1;
    const L = legs[i ? 3 : 2];
    // (A thigh that comes forward takes the front edge with it.)
    const thigh = -L.joints[0].rotation.x;
    const swing = after(Y, `cape${i}`, clamp(thigh * 1.3 - acc * 0.5, -0.9, 0.9) * (1 - fast * 0.4) * (1 - rear) + h.whisk * 0.15 * sin(t * 6.4) - rear * 1.7, 90, 8, dt);
    const out = after(Y, `out${i}`, 0.12 * move + clamp(turn * 0.12 * s, -0.1, 0.5) * move + abs(thigh) * 0.5 + fast * 0.2, 70, 7, dt);
    const fly = after(Y, `fly${i}`, clamp(fast * 0.95 + max(0, acc) * 0.3 + (L.down ? 0 : 0.12 * move), 0, 1.1), 55, 7, dt);
    set(list, 0, swing);
    set(list, 1, max(-0.05, out));
    set(list, 2, fly);
    for (const o of list) ripple(o, 3, wind, -(G.wind || 0) * 0.8 + i * 2);
  });
  const lead = [0, 1].map((i) => {
    // How far forward the knee is, and how high: that is what lifts the cloth.
    const L = legs[i];
    return after(Y, `knee${i}`, clamp(-L.joints[0].rotation.x * 1.9 - 0.3, 0, 1.7), 300, 24, dt);
  });
  set(bent.bib, 0, lead[0]);
  set(bent.bib, 1, lead[1]);
  set(bent.bib, 2, after(Y, 'bib', clamp(turn * -0.18, -0.6, 0.6) * move + (lead[0] - lead[1]) * 0.15, 60, 7, dt));
  set(bent.bib, 3, after(Y, 'bibBack', clamp(fast * 0.6 + acc * 0.3, -0.4, 0.8) + rear * 1.6, 60, 8, dt) * (1 - min(1, max(lead[0], lead[1]))));
  for (const o of bent.bib) ripple(o, 4, wind, -(G.wind || 0) * 0.7);
}

/**
 * The blades over the quarters of a horse made for speed: folded along it as it stands, laid back and trembling in the wind of a
 * run, a flick open as it sets off, and up and out against the air as it pulls up, the one on the inside of a turn more.
 */
export function blades(model, { dt, t, move, still, acc, fast, turn, h, beat, still0 }) {
  const { sway: Y, bent, gone: G } = model;
  const brake = max(0, -acc) * clamp(G.v / 3 + 0.3, 0, 1);
  model.parts.wings.forEach((o, i) => {
    const s = i ? -1 : 1;
    const open = after(Y, `wing${i}`, clamp(h.wing + brake * 1.1 + max(0, acc) * 0.8 + clamp(turn * s * 0.16, 0, 0.4) * move + abs(h.whisk) * 0.1, 0, 1.15), 120, 13, dt);
    const idle = still0 ? 0 : 0.04 * still * sin(t * 1.3 + i * 0.5);
    const shiver = still0 ? 0 : fast * 0.028 * sin(G.wind * 5 + i * 2) + move * 0.02 * beat(2, 0.3 + i * 0.1);
    o.rotation.set(-0.16 + open * 0.42 + idle + shiver, -s * (0.02 + open * 0.42 + fast * 0.03), -s * open * 0.12);
    set(bent.wings[i], 0, -0.12 - fast * 0.18 + open * 0.75 + idle);
  });
}

/** The crystals over the quarters of the Klever horse: they lie down as it runs, and bristle when it is roused. */
export function bristles(model, { dt, t, fast, acc, h, still, still0 }) {
  model.parts.wings.forEach((o, i) => {
    const s = i ? -1 : 1;
    const up = after(model.sway, `wing${i}`, clamp(h.wing + max(0, -acc) * 0.6 - fast * 0.7, -0.8, 1.1), 210, 13, dt);
    o.rotation.set(up * 0.24 + (still0 ? 0 : 0.012 * still * sin(t * 1.7 + i)), 0, -s * up * 0.1);
  });
}

/** The shields over the quarters of the Cronos horse: they ride up and settle with its stride. */
export function shields(model, { dt, t, move, still, still0, h, beat, acc }) {
  model.parts.wings.forEach((o, i) => {
    const s = i ? -1 : 1;
    const up = after(model.sway, `wing${i}`, clamp(h.wing + move * 0.35 * max(0, beat(2, 0.4 + i * 0.12)) + max(0, -acc) * 0.4, 0, 1.1), 160, 12, dt);
    o.rotation.set(0, -s * up * 0.05, s * (up * 0.2 + (still0 ? 0 : 0.008 * still * sin(t * 1.2 + i))));
  });
}

/** Sets every mesh of a piece to a bend. */
const set = (list, i, v) => {
  for (const o of list) if (o.morphTargetInfluences) o.morphTargetInfluences[i] = v;
};

/**
 * Poses a horse at time t. speed is the pace in metres a second (the rider's own speed); dt moves its stride on.
 * opts: { turn (rad/s), at { x, y, z, yaw } where it stands in the world and ground(x, z) how high that is there (without them it
 * goes over a floor), who (a number of its own, for its habits; `habits` how often each), clock (the time to go by, World 1's), ridden,
 * graze 0..1 (its head at the ground), still (no fidgets) }.
 * Returns the seat for the rider: { y, z, pitch, roll } in root space before the root's scale.
 */
export function moveHorse(model, t, dt, speed, opts = {}) {
  const { parts: p, legs, gone: G, manner, sway: Y, scale } = model;
  model.who = opts.who || 0;
  const v = max(0, speed);
  const turn = clamp(opts.turn || 0, -6, 6);
  const fresh = !G.met;
  G.met = true;

  /* The stride. */
  const w = gaitWeights(v);
  const gw = model.gait;
  const kk = fresh ? 1 : soon(dt, 7);
  let sum = 0;
  let duty = 0;
  let rise = 0;
  for (const name of PACES) {
    gw[name] += (w[name] - gw[name]) * kk;
    if (gw[name] < 1e-4) gw[name] = 0;
    sum += gw[name];
    duty += gw[name] * GAITS[name].duty;
    rise += gw[name] * GAITS[name].rise;
  }
  const move = clamp(sum, 0, 1);
  const still = 1 - move;
  const go = v > 0.2;
  const rate = horseStrideRate(v) / sqrt(scale);
  // No hoof stays down while the body goes further over it than a leg reaches.
  const travel = 1.04 * scale;
  duty = go ? clamp(min(duty / max(sum, 0.01), (travel * rate) / max(v, 0.01)), 0.13, 0.7) : 0.6;
  model.phase = frac(model.phase + (go ? rate * dt : 0));
  const ph = model.phase;
  if (dt > 0) G.acc += ((v - G.v) / dt - G.acc) * soon(dt, 6);
  G.v = v;
  const acc = clamp(G.acc / 14, -1, 1);
  const fast = clamp(v / 15, 0, 1);
  const gallop = gw.gallop;
  const leap = gw.canter + gallop;
  // It leads with the leg on the inside of a turn, and changes legs when the turn does.
  if (abs(turn) > 0.7 && leap > 0.5) G.lean = (G.lean || 0) + (turn > 0 ? 1 : -1) * dt * 3;
  else G.lean = (G.lean || 0) * (1 - soon(dt, 2));
  if (abs(G.lean) > 1) { G.right = G.lean < 0; G.lean = 0; }
  const gait = mostly(gw);

  /* Its place in the world. */
  const at = opts.at || (model.spot ??= { x: 0, y: 0, z: 0, yaw: 0 });
  if (!opts.at) {
    // Nobody says where it is: it goes over a floor of its own.
    at.yaw += turn * dt;
    at.x += sin(at.yaw) * v * dt;
    at.z += cos(at.yaw) * v * dt;
  }
  const [sy, cy] = [sin(at.yaw), cos(at.yaw)];
  const groundAt = model.groundAt = (x, z) => {
    const y = opts.ground?.(x, z);
    return Number.isFinite(y) ? clamp(y, at.y - 0.5, at.y + 0.5) : at.y;
  };
  const toWorld = (x, z) => [at.x + (x * cy + z * sy) * scale, at.z + (-x * sy + z * cy) * scale];
  const toRoot = (L, o) => {
    const [dx, dz] = [L.x - at.x, L.z - at.z];
    o.set((dx * cy - dz * sy) / scale, (L.y - at.y) / scale, (dx * sy + dz * cy) / scale);
    return o;
  };

  /* What it is doing as it stands. */
  const h = { neck: 0, curl: 0, reach: 0, bow: 0, turn: 0, nod: 0, tilt: 0, jaw: 0, ears: 0, prick: 0, flap: 0, whisk: 0, lean: 0, eyes: 0, blow: 0, rear: 0, strike: 0, bob: 0, back: 0, wing: 0, float: 0, hoof: null, hooves: null };
  G.stood = go || abs(turn) > 0.6 ? 0 : G.stood + dt;
  const settled = opts.still ? 0 : ramp(0.5, 1.4, G.stood);
  if (opts.graze) HABITS.graze(h, 3.4 + sin(t * 0.7) * 1.4, 1);
  let doing = null;
  if (settled > 0 && opts.who != null && !opts.graze) {
    doing = habitAt(t, opts.who, opts.habits || manner.habits);
    (manner.ways?.[doing.name] || HABITS[doing.name])(h, doing.s, doing.side, model);
  }
  const k0 = opts.graze ? clamp(opts.graze, 0, 1) : settled;
  for (const n in h) if (n !== 'hoof' && n !== 'hooves' && n !== 'strike') h[n] *= k0;
  const inHand = h.hooves || (h.hoof ? [h.hoof] : []);
  model.doing = doing?.name || null;

  /* The body: thrown up from one hoof to the next, rocking, gathered and stretched. */
  const beat = (n, to) => cos(TAU * (n * ph - to));
  const swing = (n, to) => sin(TAU * (n * ph - to));
  let lift = gw.walk * GAITS.walk.rise * beat(2, 0.45) + gw.trot * GAITS.trot.rise * (1 + (manner.spring || 0)) * beat(2, 0.46) + gw.canter * GAITS.canter.rise * beat(1, 0.86) + gallop * GAITS.gallop.rise * beat(1, 0.84);
  const pitch0 = gw.walk * GAITS.walk.pitch * beat(2, 0.2) + gw.trot * GAITS.trot.pitch * beat(2, 0.3) + gw.canter * GAITS.canter.pitch * beat(1, 0.6) + gallop * GAITS.gallop.pitch * beat(1, 0.55);
  const gather = gw.walk * GAITS.walk.gather * beat(2, 0.1) + gw.trot * GAITS.trot.gather * beat(2, 0.4) + gw.canter * GAITS.canter.gather * beat(1, 0.88) + gallop * GAITS.gallop.gather * beat(1, 0.84);
  G.breath += dt * (1.5 + 5 * (G.puff || 0));
  G.puff = (G.puff || 0) + ((fast > 0.3 ? 1 : 0) - (G.puff || 0)) * soon(dt, fast > 0.3 ? 0.3 : 0.12);
  const breath = sin(G.breath);
  const shift = sin(t * 0.33 + (opts.who || 0)) * still * (opts.still ? 0 : 1);
  // Under the fore hooves and under the hind ones: it goes up a slope nose first.
  let [gf, gh] = [at.y, at.y];
  if (opts.ground) {
    gf = groundAt(at.x + sy * 0.5 * scale, at.z + cy * 0.5 * scale);
    gh = groundAt(at.x - sy * 0.75 * scale, at.z - cy * 0.75 * scale);
  }
  const ks = fresh ? 1 : soon(dt, 7);
  G.slope += (clamp(atan2(gh - gf, 1.25 * scale), -0.45, 0.45) - G.slope) * ks;
  G.high += (clamp(lerp(gh, gf, 0.55) - at.y, -0.4, 0.4) - G.high) * ks;
  // Pulling up, it sits down on its hocks; setting off, it drives out of them.
  const sit = max(0, -acc) * clamp(v / 3, 0, 1);
  const push = max(0, acc) * (1 - fast * 0.5);
  const lean = clamp(turn * -0.05 * clamp(v / 6, 0, 1.4), -0.22, 0.22);
  const rear = G.rear = smooth(clamp(h.rear, 0, 1));
  const pitch = pitch0 - sit * 0.1 - push * 0.03 + h.bow - rear * UP;
  p.body.rotation.set(pitch + G.slope * 0.9, swing(1, gw.walk > gw.trot ? 0.1 : 0) * 0.016 * (gw.walk + gw.trot), after(Y, 'roll', lean, 60, 12, dt) + swing(1, 0.05) * (gw.walk * 0.03 + gw.trot * 0.012) + shift * 0.012 + h.lean * 0.012);
  const low = move * 0.012 + gallop * (0.035 + manner.stretch * 0.025) + gw.canter * 0.018 + sit * 0.05;
  p.body.position.set(model.rest.x + shift * 0.012, model.rest.y + lift - low + G.high / scale + breath * 0.002 * still + h.bob, model.rest.z + h.back);
  if (rear > 0) {
    // It goes up about its hips, which sink and come back over the hocks.
    const [dy, dz, a] = [HIPS[0], HIPS[1], -rear * UP];
    p.body.position.y += dy - (dy * cos(a) - dz * sin(a)) - 0.17 * rear;
    p.body.position.z += dz - (dy * sin(a) + dz * cos(a)) - 0.13 * rear;
  }
  const arch = after(Y, 'arch', gather + sit * 0.12 - push * 0.06 + rear * 0.24, 260, 26, dt);
  const side = after(Y, 'side', clamp(turn * -0.05, -0.16, 0.16) * (0.4 + 0.6 * move) - swing(1, 0.3) * gw.walk * 0.03, 90, 16, dt);
  p.croup.rotation.set(arch, side, h.lean * 0.05);
  set(model.bent.body, 0, arch);
  set(model.bent.body, 1, side);
  set(model.bent.body, 2, 0.5 + breath * (0.6 + 0.6 * (G.puff || 0)));

  /* The hooves: which are down, and where. */
  const [stance, air] = [duty / max(rate, 0.3), (1 - duty) / max(rate, 0.3)];
  const narrow = 1 - 0.3 * clamp(leap, 0, 1);
  const place = (L, lead) => {
    // Set down as far ahead of its place as the body goes over it in half the time it stays there, and round with a turn.
    const a = clamp(turn * lead, -0.6, 0.6);
    const [x, z] = [L.home.x * narrow, L.home.z];
    return [x * cos(a) + z * sin(a) + (sin(a * 0.5) * v * lead) / scale, z * cos(a) - x * sin(a) + (v * lead) / scale, a];
  };
  const settle = (L, x, z, yaw) => {
    [L.x, L.z] = toWorld(x, z);
    L.y = groundAt(L.x, L.z);
    L.yaw = yaw;
  };
  let up = 0;
  // New here, or carried off somewhere else: it stands there.
  const moved = fresh || hypot(at.x - G.x, at.z - G.z) > 1.5 + v * dt * 3 || abs(at.y - G.y) > 3;
  [G.x, G.y, G.z] = [at.x, at.y, at.z];
  for (const L of legs) {
    if (moved) {
      settle(L, L.home.x, L.home.z, at.yaw);
      Object.assign(L, { down: true, u: 1, tip: 0, load: 1, r0: null });
    }
    L.bad = 0;
    if (L.down) {
      toRoot(L, _c);
      L.bad = hypot(_c.x - L.home.x, _c.z - L.home.z);
    } else up++;
  }
  legs.forEach((L, i) => {
    const goal = gait ? led(GAITS[gait], i, G.right && leap > 0.4) : L.off;
    const gap = goal - L.off - Math.round(goal - L.off);
    // Into another gait a hoof hurries or waits a little at a time; it never goes back.
    L.off = frac(L.off + (fresh || !go ? gap : clamp(gap, -0.5 * rate * dt, 0.8 * rate * dt)));
    const c = frac(ph + L.off);
    let lifted = false;
    if (go) {
      if (L.down) {
        toRoot(L, _c);
        const late = _c.z < L.home.z - (0.5 * v * stance) / scale - 0.07;
        if ((c >= duty && !L.done) || (late && L.load > 0.5)) lifted = true;
        if (c < duty) L.done = false;
      } else {
        // One that was picked up late hurries, but no hoof is ever flung there.
        const to = c >= duty ? (c - duty) / (1 - duty) : 1;
        const step = (dt * rate) / (1 - duty);
        L.u = min(1, L.u + clamp(to - L.u, step, step * 1.9));
      }
    } else if (L.down) {
      // Standing, it moves a hoof only when that has been left behind or twisted, and the one across from it with it.
      const twist = abs(at.yaw - L.yaw - Math.round((at.yaw - L.yaw) / TAU) * TAU);
      const wants = L.bad > 0.13 || twist > 0.42;
      if (wants && (!up || (up === 1 && !legs[3 - i].down))) { lifted = true; up++; }
    } else L.u = min(1, L.u + dt / 0.3);
    if (lifted) {
      Object.assign(L, { down: false, u: 0, done: true, load: 0 });
      L.from.copy(L.fet);
    }
    if (!L.down && L.u >= 1) {
      const [x, z, a] = place(L, go ? stance * 0.5 : 0);
      settle(L, x, z, at.yaw + a);
      Object.assign(L, { down: true, load: 0, tip: 0 });
      G.fell++;
      G.at.set(L.x, L.y, L.z);
      if (go && c >= duty) L.done = true;
    }
    if (L.down) L.load = fresh ? 1 : min(1, L.load + dt / max(0.05, stance * 0.5));
  });

  /* A hoof it has in hand: pawing, stamping, at rest on its toe. */
  legs.forEach((L, i) => {
    const mine = inHand.find((o) => o[0] === i);
    for (const [n, j] of [['liftY', 1], ['liftZ', 2], ['liftX', 3], ['tips', 4]]) L[n] = after(L, `_${n}`, mine ? mine[j] * k0 : 0, 420, 34, dt);
    // One that has been up comes down with a knock (`thud`, how hard; `at`, where), for whoever makes the sounds.
    const high = L.front && rear > 0.3 ? 1 : L.liftY;
    if (high > 0.05) L.aloft = max(L.aloft || 0, high);
    else if (high < 0.012 && L.aloft) {
      G.thud = max(G.thud, L.aloft > 0.5 ? 1 : 0.3);
      G.at.set(L.x, L.y, L.z);
      L.aloft = 0;
    }
  });
  // It blows out through its nose once for each time it does.
  if (h.blow > 0.5 && !G.blew) G.snort = true;
  G.blew = h.blow > 0.5;
  const now = { h, t, dt, v, move, still, turn, acc, fast, leap, gallop, ph, pitch, breath, stance, duty, go, place, toRoot, at, sit, push, swing, beat, still0: !!opts.still, ridden: !!opts.ridden, rear };
  standOn(model, now);
  carry(model, now);

  /* The seat, where the body's motion has put it: on a slope the rider sits up straighter than the saddle. */
  const sl = model.seatLocal;
  const seat = (model.seatOut ??= { y: 0, z: 0, pitch: 0, roll: 0 });
  _c.copy(sl).applyQuaternion(p.body.quaternion).add(p.body.position);
  seat.y = _c.y;
  seat.z = _c.z;
  seat.pitch = pitch + G.slope * 0.35;
  seat.roll = p.body.rotation.z;
  return seat;
}

/** Puts the legs under it. */
function standOn(model, { dt, v, turn, duty, stance, go, place, toRoot, at, ph, h, rear }) {
  const { parts: p, legs, gone: G, gait: gw, manner } = model;
  p.body.updateMatrix();
  p.croup.updateMatrix();
  for (const L of legs) {
    // Where its coffin joint is to be, and how far the hoof is tipped, from the root.
    const c = frac(ph + L.off);
    L.c = c;
    if (!L.down) continue;
    toRoot(L, _c);
    const back = L.home.z - _c.z;
    const tip = go ? ramp(0.3, 0.62, back) * 0.7 : 0;
    L.tip += (tip - L.tip) * soon(dt, 34);
    L.lifted = ramp(0.004, 0.03, abs(L.liftY) + abs(L.tips) * 0.06);
    L.base ??= new THREE.Vector3();
    L.base.set(_c.x + L.liftX * L.side, _c.y + max(0, L.liftY), _c.z + L.liftZ);
    L.turned = clamp(L.yaw - at.yaw - Math.round((L.yaw - at.yaw) / TAU) * TAU, -0.7, 0.7);
    L.tipped = L.tip + L.tips * L.lifted;
    if (rear > 0 && L.front) {
      // Off the ground: folded under its breast, and struck out from there, one and then the other.
      const k = smooth(clamp(rear / 0.85, 0, 1));
      const hit = max(0, sin(h.strike + L.side * 1.6)) ** 1.5 * rear * rear;
      const [a, b] = [1.15 + hit * 0.3, -0.75 + hit * 1.15];
      _f.copy(L.own).add(L.hang.userData.own);
      _f.y -= L.up[0] * cos(a) + (L.low[0] + L.pastern[0] * 0.8) * cos(b);
      _f.z += L.up[0] * sin(a) + (L.low[0] + L.pastern[0] * 0.8) * sin(b);
      L.base.lerp(_f.setX(_f.x + L.out).applyMatrix4(p.body.matrix), k);
      L.lifted = max(L.lifted, smooth(min(1, rear / 0.16)));
      L.tipped = lerp(L.tipped, 1.1 - hit * 0.8, k);
    }
  }

  /* How far the body has to come down for all of them to be reached. */
  let need = 0;
  for (const L of legs) {
    if (!L.down || (L.front && rear > 0)) continue;
    coffin(L, L.base.x, L.base.y, L.base.z, L.turned, L.tipped, _c);
    _hip.copy(L.own);
    if (L.front) _hip.add(L.hang.userData.own).setZ(_hip.z + clamp((_c.z - L.home.z) * 0.26, -0.13, 0.13));
    else _hip.applyMatrix4(p.croup.matrix);
    _hip.applyMatrix4(p.body.matrix);
    const long = (L.reach + L.pastern[0]) * 0.996 - (L.front ? 0 : 0.012);
    const flat = min(long * 0.94, hypot(_c.x - _hip.x, _c.z - _hip.z));
    need = max(need, _hip.y - _c.y - sqrt(long * long - flat * flat));
  }
  G.drop += (min(need, 0.17) - G.drop) * (G.sat ? soon(dt, need > G.drop ? 38 : 12) : 1);
  G.sat = true;
  p.body.position.y -= G.drop;
  p.body.updateMatrix();

  const lifts = (i) => {
    let n = 0;
    for (const name of PACES) n += gw[name] * GAITS[name].lift[i] * (1 + (manner.high?.[name] || 0));
    return max(n, 0.07);
  };
  legs.forEach((L) => {
    const P = L.pastern[0];
    const rest = L.pastern[1];
    if (L.front) {
      // The shoulder goes with the leg, over the ribs.
      const to = L.down ? L.base.z - L.home.z : L.fet.z - (L.home.z - P * sin(rest));
      L.slid += (clamp(to * 0.26, -0.13, 0.13) - L.slid) * (L.met ? soon(dt, 60) : 1);
      L.hang.position.copy(L.hang.userData.own).setZ(L.hang.userData.own.z + L.slid);
    } else L.slid = clamp((L.down ? L.base.z : L.fet.z) - L.home.z, -0.5, 0.5) * 0.14;
    L.met = true;
    L.hang.updateMatrix();
    _p.copy(p.body.matrix).multiply(L.hang.matrix);
    _inv.copy(_p).invert();
    _q.setFromRotationMatrix(_p);
    const pitch = _e.setFromQuaternion(_q, 'YXZ').x;
    let tip = L.tipped || 0;
    let turned = L.turned || 0;
    if (L.down) {
      /* It carries the horse. */
      let h = 0;
      let d = 0;
      const S0 = L.reach * (L.front ? 0.9996 : 0.992);
      for (let n = 0; n < 6; n++) {
        coffin(L, L.base.x, L.base.y, L.base.z, turned, tip, _c).applyMatrix4(_inv).sub(L.own);
        h = sqrt(max(1e-6, _c.x * _c.x + _c.y * _c.y - L.out * L.out));
        d = hypot(h, _c.z);
        // Too far behind for the leg, the heel comes up.
        if (d < S0 + P - 0.002 || L.base.z > L.home.z || tip > 1.05) break;
        tip += 0.14;
      }
      const way = atan2(_c.z, h);
      // How the pastern lies if the prop above it is straight...
      let lie = way;
      if (d < S0 + P - 1e-4) {
        const over = clamp((S0 * S0 + d * d - P * P) / (2 * S0 * d), -1, 1);
        const f = way - acos(over);
        lie = over >= 1 || d < S0 - P ? 9 : atan2(_c.z - S0 * sin(f), h - S0 * cos(f));
        // (It bends forward from there, past half a turn too.)
        if (lie < way) lie += TAU;
      }
      // ... at most nearly level, and in a hind leg, which is never straight, by how much weight is on it.
      lie = min(lie, 1.12 + pitch);
      const load = smooth(L.load);
      if (!L.front) lie = min(lie, rest + pitch + sin(clamp(L.c / max(duty, 0.05), 0, 1) * PI) * (go ? 0.12 + 0.4 * clamp(v / 12, 0, 1) : 0));
      lie = min(lie, lerp(rest + pitch, lie, load));
      if (L.lifted > 0) lie = lerp(lie, rest + pitch - L.tipped, L.lifted);
      const [fh, fz] = [h - P * cos(lie), _c.z - P * sin(lie)];
      // Back out of the plane the leg bends in.
      const out = atan2(_c.x, -_c.y) - atan2(L.out, h);
      _f.set(L.out * cos(out) + fh * sin(out), L.out * sin(out) - fh * cos(out), fz);
      const cannon = bend(L, _f);
      L.joints[L.joints.length - 2].rotation.set(L.pastern[1] - lie - cannon, 0, 0);
      L.fet.copy(_f).add(L.own).applyMatrix4(_p);
      L.lay = pitch + rest - lie;
      L.hooked = tip;
      L.tip = tip - L.tips * L.lifted;
    } else {
      /* It is carried forward. */
      const { u } = L;
      if (u === 0 || L.r0 == null) [L.r0, L.t0, L.w0] = [L.lay || 0, L.hooked || 0, turned];
      const [x, z, a] = place(L, go ? stance * 0.5 : 0);
      const [tx, ty, tz] = [x, L.home.y + P * cos(rest), z - P * sin(rest)];
      const span = tz - L.from.z;
      // It leaves going back, and comes down going back: the ground is met, not run into.
      const [m0, m1] = [min(abs(span) * 0.5, v * 0.12), min(abs(span) * 1.7, v * 0.3)];
      const u2 = u * u;
      const u3 = u2 * u;
      const high = lifts(L.front ? 0 : 1) * (go ? 1 : min(1, 0.45 + hypot(span, tx - L.from.x)));
      const land = (ground(model, x, z, at) - at.y) / model.scale;
      _f.set(
        lerp(L.from.x, tx, smooth(u)),
        lerp(L.from.y, ty + land, smooth(u)) + high * sin(PI * u ** 0.86) * smooth(min(1, u / 0.14)),
        (2 * u3 - 3 * u2 + 1) * L.from.z - (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * tz - (u3 - u2) * m1,
      );
      L.fet.copy(_f);
      _f.applyMatrix4(_inv).sub(L.own);
      const cannon = bend(L, _f);
      const fold = clamp(high / 0.3, 0.2, 1.3);
      // It hangs from the fetlock and flicks back, and is held out level to come down.
      const flick = fold * (L.front ? 1 : 0.8) * sin(PI * min(1, u / 0.7)) ** 1.2;
      const landing = ramp(0.6, 0.96, u);
      let lay = lerp(pitch + cannon + flick, -0.1 * fold * (1 - ramp(0.92, 1, u)), landing);
      lay = lerp(L.r0, lay, ramp(0, 0.22, u));
      L.joints[L.joints.length - 2].rotation.set(lay - pitch - cannon, 0, 0);
      tip = lerp(L.t0, lerp(lay + 0.35 * flick, -0.12 * fold * (1 - ramp(0.92, 1, u)), landing), ramp(0, 0.2, u));
      turned = lerp(L.w0, a, smooth(u));
      L.lay = lay;
      L.hooked = tip;
      L.tipped = tip;
      L.turned = turned;
    }
    // The hoof itself, as it is to lie in the world.
    for (let n = 0; n < L.joints.length - 1; n++) _q.multiply(_t.setFromEuler(L.joints[n].rotation));
    _r.setFromEuler(_e.set(tip, turned, 0, 'YXZ'));
    L.joints[L.joints.length - 1].quaternion.copy(_q.invert().multiply(_r));
  });
  // The coat goes with the shoulders and the haunches.
  set(model.bent.body, 3, (legs[0].slid - legs[1].slid) * 0.5 * 100 * 0.8);
  set(model.bent.body, 4, (legs[2].slid - legs[3].slid) * 0.5 * 100 * 0.8);
}
/** How high the ground is at a place under it. */
const ground = (model, x, z, at) => {
  const [s, c] = [sin(at.yaw), cos(at.yaw)];
  return model.groundAt(at.x + (x * c + z * s) * model.scale, at.z + (-x * s + z * c) * model.scale);
};

const blink = (t, who) => {
  const n = t * 0.31 + frac(who * 0.37);
  const s = frac(n) / 0.31;
  const late = hash3(floor(n) % 100003, who % 9973, 3, 71) * 2.4;
  const one = (a) => max(0, 1 - abs(s - a - 0.09) / 0.09);
  return max(one(late), late > 1.6 ? one(late + 0.3) : 0);
};

/** Its head and neck, its ears and eyes, and its hair, after whatever the rest of it does. */
function carry(model, { h, t, dt, move, still, turn, acc, fast, leap, gallop, ph, pitch, breath, sit, push, swing, beat, still0, ridden, rear }) {
  const { parts: p, gone: G, gait: gw, sway: Y, bent, manner } = model;
  const who = model.who || 0;
  const proudly = manner.proud * (1 - gallop);

  /* The neck: high as it stands, arched at a trot, stretched out ahead at a gallop, and nodding with its stride. */
  const nodding = gw.walk * 0.045 * beat(2, 0.62) + gw.trot * 0.012 * beat(2, 0.2);
  const reachOut = gallop * (0.3 + manner.stretch * 0.14) + gw.canter * 0.1;
  const glance = still0 ? 0 : (sin(t * 0.21 + who) * 0.6 + sin(t * 0.53 + who * 2) * 0.4) * still * (1 - min(1, abs(h.neck) * 2 + abs(h.turn) * 2));
  const want = -0.07 * still - 0.05 * gw.trot + reachOut + h.neck - proudly * 0.1 + sit * -0.16 + push * 0.1;
  const neck = after(Y, 'neck', want + G.slope * -0.35, 70, 15, dt) + nodding - pitch * 0.75 + leap * 0.035 * swing(1, 0.7) + breath * 0.006 * still;
  const curl = after(Y, 'curl', 0.03 + 0.1 * gw.trot + 0.07 * gw.canter - 0.1 * gallop + h.curl + proudly * 0.2 + sit * 0.12, 80, 16, dt) - leap * 0.03 * swing(1, 0.8);
  const look = after(Y, 'look', glance * 0.4 + h.turn + clamp(turn * 0.13, -0.4, 0.4) * (0.3 + 0.7 * move), 60, 13, dt);
  const shake = h.tilt;
  const long = after(Y, 'long', h.reach + gallop * (0.05 + manner.stretch * 0.03) + gw.canter * 0.02, 60, 15, dt);
  p.neck.rotation.set(neck, look * 0.22, -p.body.rotation.z * 0.5 + shake * 0.2, 'YXZ');
  const side = look * 0.45;
  for (const list of [bent.neck, bent.mane]) {
    set(list, 0, curl);
    set(list, 1, side);
    set(list, 2, cos(neck) - 1);
    set(list, 3, -sin(neck));
    set(list, 4, long * 100);
  }
  // Where the end of the neck has gone with that, the head goes.
  const half = (SPINE.long * S) / 2;
  p.head.position.set(model.head0.x + half * SPINE.z * side, model.head0.y - half * SPINE.z * curl + long * SPINE.y, model.head0.z + half * SPINE.y * curl + long * SPINE.z);
  const face = after(Y, 'face', -want * 0.5 + 0.03 + 0.1 * gw.trot - gallop * 0.12 + h.nod + proudly * 0.12 + sit * 0.1, 90, 17, dt) - nodding * 0.5 - pitch * 0.3;
  p.head.rotation.set(curl + face, side + look * 0.33, shake - p.body.rotation.z * 0.4 + glance * 0.05, 'YXZ');

  /* Ears, eyes and mouth. */
  const flat = clamp(h.ears + sit * 0.4 + gallop * 0.3, 0, 1);
  [p.earL, p.earR].forEach((ear, i) => {
    const s = i ? -1 : 1;
    const f = frac(t * 0.21 + i * 0.37 + frac(who * 0.11));
    const flick = still0 ? 0 : f < 0.05 ? sin((f / 0.05) * PI * 3) * (1 - f / 0.05) : 0;
    const listen = still0 ? 0 : sin(t * 0.4 + i * 1.9 + who) * still * (1 - h.prick) * (1 - flat);
    ear.rotation.set(-0.12 * h.prick - 0.08 * move * (1 - flat) + flat * 0.62 + flick * 0.35, s * (listen * 0.55 + flat * 0.7) + flick * 0.5, s * (-flat * 0.2 - 0.05 * h.prick) - s * flick * 0.25);
  });
  G.lid += (clamp(max(h.eyes, still0 ? 0 : blink(t, who)), 0, 1) - G.lid) * soon(dt, 40);
  for (const lid of p.lids) {
    lid.visible = G.lid > 0.04;
    lid.scale.y = max(0.02, G.lid);
  }
  const champ = still0 ? 0 : max(0, sin(t * 5.2)) * ramp(0.5, 0.8, sin(t * 0.5 + who)) * 0.035;
  p.jaw.rotation.x = clamp(h.jaw + champ + gallop * 0.03 + (G.puff || 0) * 0.03 * (0.5 + 0.5 * breath), 0, 0.22);

  /* The hair. */
  // (Hair that is not quite hair hangs in the air a little as it is, and more when it likes.)
  const drift = manner.drift * (0.45 + 0.55 * h.float) * (1 - fast);
  G.wind = (G.wind || 0) + dt * (1.3 + 12 * fast + 3 * gw.trot + 1.4 * drift);
  const jolt = gw.trot * 0.16 * max(0, beat(2, 0.62)) + gw.canter * 0.22 * beat(1, 0.02) + gallop * 0.2 * beat(1, 0);
  const lift = after(Y, 'lift', gw.canter * 0.4 + gallop * 0.82 + gw.trot * 0.1 + jolt + push * 0.1 + drift * (0.42 + (still0 ? 0 : 0.16 * sin(t * 0.8))), 85, 9, dt);
  const blown = after(Y, 'blown', clamp(turn * -0.22, -0.8, 0.8) * (0.3 + 0.7 * move) + h.flap - shake * 0.5 + (still0 ? 0 : sin(t * 0.9) * 0.05 + sin(t * 0.37 + 2) * 0.05), 75, 8, dt);
  set(bent.mane, 5, blown * manner.hair);
  set(bent.mane, 6, lift * manner.hair);
  for (const o of bent.mane) ripple(o, 7, still0 ? 0 : 0.1 + 0.95 * fast + 0.3 * gw.trot + abs(h.flap) * 0.5 + drift * 0.9, -G.wind);
  set(bent.lock, 0, max(-0.1, lift * 0.9 + max(0, -neck) * 0.1 + abs(shake) * 0.6) + (still0 ? 0 : fast * 0.25 * sin(G.wind * 1.4)));
  set(bent.lock, 1, blown * 0.8 + (still0 ? 0 : fast * 0.3 * sin(G.wind * 0.9 + 1)));

  /* The tail: hanging, swished at flies, and carried and streaming at speed. */
  const flies = still0 ? 0 : sin(t * 2.6) * max(0, sin(t * 0.29 + who)) ** 5 * still;
  const whisk = after(Y, 'whisk', (flies * 0.7 + h.whisk * sin(t * 6.4)) * 0.8 + clamp(turn * -0.12, -0.45, 0.45), 60, 7, dt);
  const held = after(Y, 'held', gw.walk * 0.1 + gw.trot * 0.34 + gw.canter * 0.7 + gallop * 1.08 + proudly * 0.24 + abs(h.whisk) * 0.1 - p.croup.rotation.x * 0.5 - sit * 0.3 + drift * 0.45, 50, 9, dt);
  const SHARE = [0.42, 0.28, 0.14, 0.08, 0.04];
  p.tails.forEach((o, i) => {
    const roll = still0 ? 0 : (0.02 * still + 0.035 * gw.walk + 0.05 * gw.trot + 0.075 * gw.canter + 0.1 * gallop + 0.07 * drift) * (0.4 + i * 0.3);
    const beatOf = leap > 0.5 ? TAU * ph : 2 * TAU * ph;
    const x = held * SHARE[i] + roll * (move > 0.1 ? sin(beatOf - i * 0.95) : sin(t * 1.1 - i * 0.7)) - (i > 1 ? held * 0.05 * (i - 1) : 0);
    // Each joint a little later than the one above it.
    const z = after(Y, `t${i}`, whisk * (0.24 + i * 0.05), 90 - i * 13, 11 - i, dt) + roll * 0.7 * (still0 ? 0 : sin(G.wind * 0.7 - i));
    o.rotation.set(x, 0, z);
  });

  if (bent.wings[0].length) manner.wing(model, { dt, t, move, still, acc, fast, turn, h, beat, still0 });
  if (bent.bib.length) drape(model, { dt, move, acc, fast, turn, still0, h, t, rear });

  /* The stirrups swing when nobody has a foot in them. */
  p.irons.forEach((o, i) => {
    const k = ridden ? 0 : 1;
    o.rotation.x = k * after(Y, 'iron', clamp(acc * 0.4 - pitch, -0.4, 0.8), 40, 3, i ? 0 : dt);
    o.rotation.z = k * (i ? 1 : -1) * 0.02 * (still0 ? 0 : sin(t * 1.3));
  });
}
