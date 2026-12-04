import * as THREE from 'three';
import { hash3, jitter, mix, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { TREX as C } from '../data/beasts.js';
import { instantiate, smooth2 } from './beastKit.js';
import { LeanRig, makeLeanKind } from './leanKit.js';

/**
 * Tyrant Rex, after the voxel reference: a massive skull on a short bull neck, a gaping jaw
 * lined with rows of ivory teeth over a pink-red mouth and tongue, a blazing amber eye under
 * a heavy brow, mossy green scaled hide in several greens, jagged crimson slashes raked over
 * the flanks and face, tan cheek and jaw panels, a pale tan throat and belly, dark grey nubs
 * along the spine, tiny two-clawed arms, columns for legs on three-toed feet and a long
 * counterweight tail.
 *
 * Design unit = TREX_UNIT world units; the rig, its pivots and TREX_LEG are written in design
 * units and have not moved. The body is carved at K voxels per unit (twice the first model's
 * resolution) and its hide is laid in tiles two voxels wide. +z forward, +y up, x > 0 is the
 * rex's left. Same rig layout as the Battle Raptor so the beast kit and gait code carry over.
 */
const K = 1.5;
const TK = K / 2;
const sn = (v) => (Math.floor(v * TK) + 0.5) / TK; // centre of the tile a point falls in
const h = (x, y, z, s = 0) => hash3(Math.floor(x * TK), Math.floor(y * TK), Math.floor(z * TK), s);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];

/** Shades the shared palette does not carry. */
const D = {
  moss: 0x63803a,
  mossLo: 0x486028,
  gum: 0x6a2226,
  throat: 0x3c1014,
  tongueHi: 0xc4666a,
  tongueLo: 0x8a363e,
  lip: 0x6c6a34,
  eyeRim: 0xc8660c,
  eyeGlow: 0xffc23a,
};

const GREENS = [C.green, C.greenHi, C.green, C.greenLo, D.moss, C.green, D.mossLo, C.greenLo, D.mossLo];
const DEEP = [C.greenLo, C.greenDeep, C.greenLo, D.mossLo];
const OLIVES = [C.olive, D.lip, C.olive, C.tanLo];
const TANS = [C.tan, C.tanHi, C.tan, C.tanLo];
const BELLIES = [C.belly, C.tanHi, C.belly, C.tan];

/** One mosaic tile: a palette pick and a small jitter, constant over the tile. */
const tile = (x, y, z, pal, amt = 0.1, s = 1) => jitter(pick(pal, h(x, y, z, s)), amt, h(x, y, z, s + 40));

/**
 * Crimson slashes: jagged bands raked diagonally down and back that swell, thin out and die
 * along their length, with a second, sparser family crossing them as forks. Drawn voxel-fine
 * so they stay sharp against the two-voxel tiles of the hide.
 */
function slash(x, y, z, o = {}) {
  const { every = 8, width = 0.72, slope = 0.62 } = o;
  const wob = smooth2(x * 0.08 + z * 0.06, y * 0.09, 17) * 5 + (smooth2(z * 0.45, y * 0.45, 18) - 0.5) * 1.3;
  const ax = Math.abs(x) * 0.12;
  let v = z * 0.42 - y * slope + wob + ax;
  let band = Math.floor(v / every);
  let d = Math.abs(v - band * every - every * 0.5);
  let w = width * clamp((smooth2(y * 0.1 + z * 0.045 + band * 3.7, band * 1.31, 22) - 0.26) * 3, 0, 1.3);
  if (d > w) {
    // forks: steeper, shorter, rarer
    const e2 = every * 1.9;
    v = z * 0.3 + y * 0.52 + wob * 0.7 - ax;
    band = Math.floor(v / e2);
    d = Math.abs(v - band * e2 - e2 * 0.5);
    w = width * 0.85 * clamp((smooth2(y * 0.13 - z * 0.06 + band * 5.1, band * 2.7, 24) - 0.56) * 5, 0, 1);
    if (d > w) return null;
  }
  if (d > w * 0.55) return jitter(C.stripeDeep, 0.08, h(x, y, z, 71));
  return jitter(h(x, y, z, 73) < 0.3 ? C.stripeHi : C.stripe, 0.08, h(x, y, z, 72));
}

/** Mossy scaled hide: greens in patches, deep-green shadows, a few olive scales, raked with red. */
function hide(x, y, z, o = {}) {
  if (o.slashes !== false && Math.abs(x) > 2.4) {
    const s = slash(x, y, z, o);
    if (s) return s;
  }
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const p = smooth2(X * 0.16 + Z * 0.09, Y * 0.19 + Z * 0.05, 5) + (h(X, Y, Z, 9) - 0.5) * 0.22;
  if (p > 0.8) return tile(X, Y, Z, OLIVES, 0.1, 3);
  if (p < 0.37) return tile(X, Y, Z, DEEP, 0.1, 4);
  return tile(X, Y, Z, GREENS, 0.11, 2);
}

/** Pale tan underside: banded like belly scutes and veined with thin red. */
function under(x, y, z, o = {}) {
  const s = slash(x, y, z, { every: o.every || 10, width: 0.36, slope: 0.5 });
  if (s && Math.abs(x) > 1.5) return s;
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const rib = (((Z + 60) % 4) + 4) % 4 < 1.34 ? 0.87 : 1;
  return shade(tile(X, Y, Z, BELLIES, 0.07, 5), rib);
}

/** Dark grey scutes of the spine. */
const ridge = (x, y, z) => jitter(pick([C.ridge, C.ridgeHi, C.ridge, 0x5a5a52], h(x, y, z, 61)), 0.12, h(x, y, z, 62));

function torsoCoat(x, y, z) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const v = (Y - 42) / 14;
  const e = (h(X, Y, Z, 11) - 0.5) * 0.25 + (smooth2(Z * 0.2, X * 0.2, 12) - 0.5) * 0.3;
  if (v > 0.93 && Math.abs(X) < 2.6) return ridge(X, Y, Z);
  if (v + e * 0.6 < -0.4 || (Z > 13 && v + e * 0.5 < 0.02 && Math.abs(X) < 8.5)) return under(x, y, z);
  return hide(x, y, z);
}

function neckCoat(x, y, z) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const e = (h(X, Y, Z, 11) - 0.5) * 1.6 + (smooth2(Z * 0.2, X * 0.2, 12) - 0.5) * 2.4;
  if (Y + e < 46.6 + (Z - 24) * 0.45) return under(x, y, z, { every: 9 });
  return hide(x, y, z, { every: 8 });
}

/** The tan cheek panel under and ahead of the eye, outlined and veined in red. */
function cheek(x, y, z) {
  if (Math.abs(x) < 4.6) return null;
  const wob = (smooth2(z * 0.32, y * 0.32, 23) - 0.5) * 0.2;
  const d = Math.hypot((z - 61.5) / 10.6, (y - 57.7) / 3.7) + wob;
  if (d > 1) return null;
  if (d > 0.86) return jitter(d > 0.95 ? C.stripeDeep : C.stripe, 0.08, h(x, y, z, 74));
  // two thin veins cross the panel
  const f = (((z * 0.5 + y * 0.9 + wob * 6) % 6.5) + 6.5) % 6.5;
  if (f < 0.5 && d > 0.3) return jitter(C.stripe, 0.08, h(x, y, z, 75));
  return tile(sn(x), sn(y), sn(z), TANS, 0.08, 8);
}

function headCoat(x, y, z) {
  const c = cheek(x, y, z);
  if (c !== null) return c;
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  // the lip: an olive rim above the teeth
  if (Y < 54.6 && Z > 47) return h(X, Y, Z, 19) < 0.55 ? tile(X, Y, Z, OLIVES, 0.08, 8) : tile(X, Y, Z, GREENS, 0.1, 2);
  return hide(x, y, z, { every: 6.5, width: 0.45 });
}

function tailCoat(x, y, z, cy, r) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const v = (Y - cy) / r;
  if (v > 0.8 && Math.abs(X) < 2) return ridge(X, Y, Z);
  if (v + (h(X, Y, Z, 11) - 0.5) * 0.3 < -0.42) return under(x, y, z);
  return hide(x, y, z, { every: 10 });
}

function limbCoat(x, y, z) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  if (Y < 17 && h(X, Y, Z, 21) < 0.3 + (17 - Y) * 0.02) return tile(X, Y, Z, OLIVES, 0.1, 6);
  return hide(x, y, z, { every: 8 });
}

/** Toes: olive-tan scutes banded across the top. */
function toeCoat(x, y, z) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const band = (((Z + 40) % 4) + 4) % 4 < 1.34 ? 0.84 : 1;
  return shade(tile(X, Y, Z, h(X, Y, Z, 22) < 0.6 ? OLIVES : TANS, 0.09, 6), band);
}

function claw(R, base, dir, len, r0) {
  const pts = [base];
  let cur = base;
  for (const [f, drop] of [[0.4, 0], [0.34, -0.5], [0.28, -1.1]]) {
    cur = [cur[0] + dir[0] * len * f, cur[1] + (dir[1] + drop) * len * f, cur[2] + dir[2] * len * f * (drop < -1 ? 0.5 : 1)];
    pts.push(cur);
  }
  const radii = [r0, r0 * 0.82, r0 * 0.58, 0.3];
  for (let i = 0; i < 3; i++) {
    R.cap(pts[i], pts[i + 1], radii[i], radii[i + 1], (x, y, z, t, u) => {
      const along = (i + t) / 3;
      // a pale ridge along the top of the claw, a dark underside
      const c = mix(C.clawLo, C.clawTip, along * 0.75 + (y > (pts[i][1] + pts[i + 1][1]) / 2 ? 0.25 : 0));
      return jitter(c, 0.06, h(x, y, z, 34));
    });
  }
}

function tooth(R, base, tip, r0) {
  R.cap(base, tip, r0, 0.22, (x, y, z, t) => (t < 0.16 ? mix(D.gum, C.toothLo, t / 0.16) : mix(C.toothLo, C.tooth, clamp(t * 1.5, 0, 1))));
}

/** Where the skin lies on side s (+1 / -1) at height y and station z, in the units shapes are drawn in. */
function sideX(R, y, z, s) {
  const p = R.T([0, y, z]);
  const gy = Math.floor(p[1] * R.k);
  const gz = Math.floor(p[2] * R.k);
  for (let gx = s > 0 ? R.x0 + R.sx - 1 : R.x0; s > 0 ? gx >= 0 : gx <= 0; gx -= s) {
    if (R.has(gx, gy, gz)) return ((gx + (s > 0 ? 1 : 0)) / R.k - (R.xf ? R.xf.c[0] : 0)) / (R.xf ? R.xf.s : 1) + (R.xf ? R.xf.c[0] : 0);
  }
  return 0;
}

/** Highest filled point of the column at (x, z), in design units. */
function topY(R, x, z) {
  const gx = Math.floor(x * R.k);
  const gz = Math.floor(z * R.k);
  for (let gy = R.y0 + R.sy - 1; gy >= R.y0; gy--) if (R.has(gx, gy, gz)) return (gy + 1) / R.k;
  return null;
}

/** A row of knobs standing on whatever has been sculpted so far. */
function nubs(R, z0, z1, step, xs, r, coat = ridge) {
  let n = 0;
  for (let z = z0; z1 > z0 ? z <= z1 : z >= z1; z += z1 > z0 ? step : -step, n++) {
    for (const x0 of xs) {
      const a = hash3(n, Math.round(x0 * 10), 5, 51);
      const b = hash3(n, Math.round(x0 * 10), 6, 52);
      const x = x0 + (x0 === 0 ? 0 : (a - 0.5) * 1.2);
      const zz = z + (b - 0.5) * step * 0.5 + (x0 === 0 ? 0 : step * 0.5);
      const y = topY(R, x, zz);
      if (y === null) continue;
      const rr = r * (0.8 + a * 0.45);
      R.ell([x, y + rr * 0.15, zz], [rr * 0.95, rr, rr * 1.3], coat);
    }
  }
}

function sculpt() {
  const R = new LeanRig(-30, 0, -104, 30, 84, 86, K);

  /* torso: a deep barrel, belly sagging, hips high */
  R.own('torso');
  R.ell([0, 42, 12], [13, 15.5, 16], torsoCoat);
  R.ell([0, 43, -6], [12.6, 14.6, 14], torsoCoat);
  R.ell([0, 44, -20], [11.4, 12.4, 10], torsoCoat);
  R.ell([0, 34, 6], [10, 7, 14], torsoCoat);
  for (const s of [-1, 1]) R.ell([s * 8.8, 47, 14], [5.2, 7, 9], torsoCoat);
  nubs(R, -21, 21, 3.4, [0], 1.5);
  nubs(R, -20, 20, 4.2, [-3.2, 3.2], 1.05);

  /* neck: short and bull-thick, with heavy folds of throat skin */
  R.own('neck');
  R.cap([0, 49, 24], [0, 56, 38], 11.6, 10.4, neckCoat, [0.92, 1, 1]);
  nubs(R, 26, 37, 3.2, [0], 1.4);
  nubs(R, 27, 36, 4, [-3, 3], 1);

  /* head: a huge skull and upper jaw */
  R.own('head');
  R.ell([0, 61, 46], [10.6, 8.6, 11], headCoat);
  R.cap([0, 61, 50], [0, 58.4, 76], 9.4, 7.2, headCoat, [0.9, 0.86, 1]);
  R.ell([0, 58.6, 77], [6, 5.4, 3], headCoat);
  for (const s of [-1, 1]) {
    // heavy brow over the eye, the cheek muscle behind it, the swell of the muzzle
    R.ell([s * 7.4, 66.2, 52], [3.6, 2.4, 7], (x, y, z) => hide(x, y, z, { every: 7, width: 0.4 }));
    R.ell([s * 8, 67.6, 49.5], [2.2, 1.7, 3.4], (x, y, z) => tile(sn(x), sn(y), sn(z), DEEP, 0.1, 4));
    R.ell([s * 9.4, 56, 44], [3, 6, 8], headCoat);
    R.ell([s * 6.2, 61, 71], [2.6, 3.6, 5], headCoat);
  }
  // knobbly skull: grey scutes over the crown, green bosses down the muzzle
  nubs(R, 42, 55, 3, [0], 1.15);
  nubs(R, 43, 54, 3.6, [-3.6, 3.6], 0.9);
  nubs(R, 59, 74, 3.6, [-2.6, 2.6], 1.15, (x, y, z) => tile(sn(x), sn(y), sn(z), DEEP, 0.1, 4));
  // the roof of the mouth: ridged dark red, falling away into the throat
  R.ell([0, 53.4, 60], [6.8, 1.4, 16], (x, y, z) => {
    if (z < 49) return jitter(D.throat, 0.1, h(x, y, z, 81));
    const rdg = (((z * 0.5) % 1.5) + 1.5) % 1.5 < 0.5;
    return jitter(rdg ? D.gum : h(x, y, z, 81) < 0.5 ? C.mouth : C.mouthHi, 0.07, h(x, y, z, 82));
  });
  // upper teeth: a ragged row of long cones, the biggest a third of the way back
  const UP = [5.6, 7.8, 9.2, 6.6, 8.4, 6.2, 5.4, 4.6];
  UP.forEach((len, i) => {
    const z = 50.6 + i * 3.45;
    const w = 7.6 - i * 0.27;
    for (const s of [-1, 1]) tooth(R, [s * w, 54, z], [s * (w - 0.4), 53.4 - len, z + 1], 0.78 + len * 0.07);
  });
  for (let i = 0; i < 3; i++) tooth(R, [-2.6 + i * 2.6, 54, 77.4], [-2.6 + i * 2.6, 48 + (i === 1 ? 0.8 : 0), 78.5], 1.25);
  // eye: a deep socket, an ember rim and a blazing amber eye with a black slit pupil
  for (const s of [-1, 1]) {
    const ex = sideX(R, 62.4, 52.4, s);
    R.stamp([ex, 62.4, 52.2], [4.2, 3.6, 4.8], (x, y, z) => jitter(C.dark, 0.3, h(x, y, z, 39)), true);
    R.stamp([ex, 62.4, 52.3], [3, 2.7, 3.5], () => D.eyeRim, true, false);
    R.ell([ex - s * 0.5, 62.4, 52.4], [1.3, 1.9, 2.6], (x, y, z, t, u) => (u > 0.8 ? C.eye : u > 0.45 ? D.eyeGlow : C.eyeHi), true);
    R.stamp([ex + s * 0.4, 62.4, 52.4], [1.4, 1.7, 0.42], () => C.dark, true, false);
    R.stamp([s * 3.6, 63, 78], [1.4, 1.2, 1.4], () => C.dark, true);
  }

  /* lower jaw: hangs open, green without and tan beneath, tongue on top, lined with upturned teeth */
  R.own('jaw');
  const jawTop = (z) => {
    const t = clamp((z - 44) / 30, 0, 1);
    return 50 - 3.6 * t + (7.6 - 2.2 * t) * 0.55;
  };
  const jawCoat = (x, y, z) => {
    const t = clamp((z - 44) / 30, 0, 1);
    const cy = 50 - 3.6 * t;
    const th = (7.6 - 2.2 * t) * 0.55;
    const hw = (7.6 - 2.2 * t) * 0.94;
    if (y > cy + th - 1.4 && Math.abs(x) < hw - 0.7) {
      // the floor of the mouth, gums darkening towards the teeth
      return jitter(Math.abs(x) > hw - 2.3 ? D.gum : h(x, y, z, 83) < 0.5 ? C.mouth : C.mouthHi, 0.07, h(x, y, z, 84));
    }
    const X = sn(x);
    const Y = sn(y);
    const Z = sn(z);
    if (Y < cy - th * 0.18 + (h(X, Y, Z, 85) - 0.5) * 0.8) return under(x, y, z, { every: 8 });
    return h(X, Y, Z, 19) < 0.25 ? tile(X, Y, Z, OLIVES, 0.08, 8) : hide(x, y, z, { every: 7, width: 0.4 });
  };
  R.cap([0, 50, 44], [0, 46.4, 74], 7.6, 5.4, jawCoat, [0.94, 0.55, 1]);
  R.ell([0, 46.4, 75], [4.6, 3, 2.6], jawCoat);
  for (const s of [-1, 1]) R.ell([s * 6.6, 48.6, 46], [3.2, 4, 6], (x, y, z) => hide(x, y, z, { every: 7 }));
  const LO = [4.6, 6, 4.8, 7, 5.2, 4.6];
  LO.forEach((len, i) => {
    const z = 54 + i * 3.7;
    const w = 6.2 - i * 0.32;
    const y0 = jawTop(z) - 1.2;
    for (const s of [-1, 1]) tooth(R, [s * w, y0, z], [s * (w - 0.3), y0 + 1.2 + len, z + 0.5], 0.8 + len * 0.07);
  });
  for (let i = 0; i < 2; i++) tooth(R, [-1.4 + i * 2.8, 48.6, 75.2], [-1.4 + i * 2.8, 53.4, 75.8], 1.1);
  // the tongue: a thick pink slab with a dark groove, lolling forward along the jaw
  R.cap([0, jawTop(50) - 0.2, 50], [0, jawTop(70) + 0.1, 70], 1.3, 0.95, (x, y, z, t) => {
    if (Math.abs(x) < 0.34 && t < 0.86) return jitter(D.tongueLo, 0.06, h(x, y, z, 38));
    return jitter(mix(C.tongue, D.tongueHi, clamp(t * 1.1 + (h(x, y, z, 37) - 0.5) * 0.4, 0, 1)), 0.06, h(x, y, z, 38));
  }, [2.9, 0.85, 1]);

  /* tiny arms, two claws each */
  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    R.own('aU' + nm);
    R.cap([s * 9.6, 36, 22], [s * 11, 30, 25], 3.4, 2.6, (x, y, z) => hide(x, y, z, { every: 7 }));
    R.own('aF' + nm);
    R.cap([s * 11, 30, 25], [s * 10.4, 26.6, 30], 2.6, 2, (x, y, z) => hide(x, y, z, { every: 6, width: 0.4 }));
    R.own('aH' + nm);
    R.ell([s * 10.4, 26, 31], [2.2, 1.8, 2.2], (x, y, z) => hide(x, y, z, { slashes: false }));
    for (const f of [-1, 1]) {
      R.cap([s * (10.4 + f * 0.6), 26, 31], [s * (10.4 + f * 1), 25.5, 32.6], 1.15, 0.95, (x, y, z) => tile(sn(x), sn(y), sn(z), OLIVES, 0.1, 6));
      claw(R, [s * (10.4 + f * 1), 25.5, 32.4], [s * f * 0.12, -0.5, 0.8], 4.8, 0.85);
    }
  }

  /* legs: huge drumstick thighs, thick shins, three forward toes with grey claws */
  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    R.own('tU' + nm);
    R.cap([s * 11, 40, -6], [s * 13, 24, 6], 13.4, 8.4, limbCoat);
    R.own('tS' + nm);
    R.cap([s * 13, 24, 6], [s * 12, 10, -6], 7.6, 4.8, limbCoat);
    R.own('tM' + nm);
    R.cap([s * 12, 10, -6], [s * 11.6, 3.6, 2], 4.8, 4.2, limbCoat);
    R.own('tF' + nm);
    R.ell([s * 11.6, 3, 3], [5.6, 3, 5], limbCoat);
    for (let f = -1; f <= 1; f++) {
      const fx = s * 11.6 + f * 4.6;
      const len = f === 0 ? 13 : 10.5;
      R.cap([s * 11.6 + f * 1.4, 3.4, 4], [fx + f * 1.2, 2.4, 4 + len], 2.9, 2.2, toeCoat);
      // knuckles
      R.ell([s * 11.6 + f * 3.4, 4.2, 4 + len * 0.5], [2.3, 1.7, 2], toeCoat);
      R.ell([fx + f * 1.1, 3.3, 3.4 + len], [2.2, 1.7, 1.9], toeCoat);
      claw(R, [fx + f * 1.2, 2.5, 4 + len], [f * 0.08, -0.25, 0.9], f === 0 ? 8.6 : 7.2, 1.75);
    }
    claw(R, [s * 7, 4.4, -1], [s * 0.05, -0.1, -0.6], 5, 1.4);
  }

  /* tail: a long, thick counterweight */
  R.own('tail1');
  R.cap([0, 44, -24], [0, 42, -50], 11.4, 7.8, (x, y, z, t) => tailCoat(x, y, z, 44 - t * 2, (11.4 - t * 3.6) * 0.94), [0.88, 0.94, 1]);
  nubs(R, -27, -48, 3.4, [0], 1.35);
  nubs(R, -28, -46, 4.4, [-2.6, 2.6], 0.95);
  R.own('tail2');
  R.cap([0, 42, -50], [0, 41, -74], 7.8, 4.6, (x, y, z, t) => tailCoat(x, y, z, 42 - t, (7.8 - t * 3.2) * 0.94), [0.88, 0.94, 1]);
  nubs(R, -52, -72, 3.4, [0], 1.1);
  R.own('tail3');
  R.cap([0, 41, -74], [0, 44, -100], 4.6, 1.2, (x, y, z, t) => tailCoat(x, y, z, 41 + t * 3, (4.6 - t * 3.4) * 0.95), [0.9, 0.95, 1]);
  nubs(R, -76, -90, 3.6, [0], 0.8);

  // where the jaw is sawn from the skull, the cut shows as the dark inside of the mouth
  const jawId = R.ids.indexOf('jaw');
  const ownerAt = (gx, gy, gz) => (R.has(gx, gy, gz) ? R.owner[R.idx(gx, gy, gz)] : -1);
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (id !== 'head' || R.exposed(gx, gy, gz)) return null;
    if (ownerAt(gx, gy - 1, gz) !== jawId && ownerAt(gx + 1, gy, gz) !== jawId && ownerAt(gx - 1, gy, gz) !== jawId && ownerAt(gx, gy, gz - 1) !== jawId && ownerAt(gx, gy, gz + 1) !== jawId) return null;
    return jitter(z < 49 ? D.throat : h(x, y, z, 81) < 0.5 ? C.mouth : D.gum, 0.07, h(x, y, z, 82));
  });
  // a few lit tiles so the blocky mosaic catches the light like the reference
  R.paint((x, y, z, c, id, gx, gy, gz) => (!R.has(gx, gy + 1, gz) && c !== C.dark && h(x, y, z, 41) < 0.1 ? shade(c, 1.12) : null));
  return R;
}

const BASE = [
  { id: 'body', parent: null, pivot: [0, 40, 0] },
  { id: 'torso', parent: 'body', pivot: [0, 42, 0] },
  { id: 'neck', parent: 'torso', pivot: [0, 49, 24] },
  { id: 'head', parent: 'neck', pivot: [0, 57, 40] },
  { id: 'jaw', parent: 'head', pivot: [0, 51, 45] },
  { id: 'tail1', parent: 'torso', pivot: [0, 44, -24] },
  { id: 'tail2', parent: 'tail1', pivot: [0, 42, -50] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 41, -74] },
];
const LIMBS = [];
for (const s of [-1, 1]) {
  const n = s > 0 ? 'L' : 'R';
  LIMBS.push(
    { id: 'aU' + n, parent: 'torso', pivot: [s * 9.6, 36, 22] },
    { id: 'aF' + n, parent: 'aU' + n, pivot: [s * 11, 30, 25] },
    { id: 'aH' + n, parent: 'aF' + n, pivot: [s * 10.4, 26.6, 30] },
    { id: 'tU' + n, parent: 'torso', pivot: [s * 11, 40, -6] },
    { id: 'tS' + n, parent: 'tU' + n, pivot: [s * 13, 24, 6] },
    { id: 'tM' + n, parent: 'tS' + n, pivot: [s * 12, 10, -6] },
    { id: 'tF' + n, parent: 'tM' + n, pivot: [s * 11.6, 3.6, 2] }
  );
}

/** Planar (y, z) chain of a leg from the hip to the toe pad. */
export const TREX_LEG = [[40, -6], [24, 6], [10, -6], [3.6, 2], [0.6, 10]];
export const TREX_UNIT = C.S;

let kind = null;
export function buildTyrantRex() {
  if (!kind) kind = makeLeanKind(sculpt(), [...BASE, ...LIMBS], C.S, { keep: ['head', 'jaw'], bare: ['head', 'jaw'], innerDepth: 4, cullDepth: 8, inner: C.greenDeep });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups } = instantiate(kind, mat);
  const g = groups;
  const parts = {
    body: g.body,
    torso: g.torso,
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    arms: ['L', 'R'].map((n) => ({ up: g['aU' + n], fore: g['aF' + n], hand: g['aH' + n] })),
    legs: ['L', 'R'].map((n) => ({ thigh: g['tU' + n], shin: g['tS' + n], meta: g['tM' + n], foot: g['tF' + n] })),
    tail: [g.tail1, g.tail2, g.tail3],
    spikes: [],
  };
  return { root, mat, parts, tris: kind.tris };
}

