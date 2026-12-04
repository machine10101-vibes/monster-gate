import * as THREE from 'three';
import { hash3, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { TIGER as C } from '../data/beasts.js';
import { Rig, makeKind, instantiate, smooth2 } from './beastKit.js';

/**
 * Bengal Tiger, carved to the reference art: a vivid orange coat in three tones, bold forked black stripes that
 * taper down the flanks and wrap the legs, a white bib, belly, cheek ruffs and toes, a snarling face with glowing
 * eyes, black lips, ivory fangs and long whiskers, and a ringed tail with a black tip.
 * A single master grid is sculpted and painted, then cut at the joints. Design units are 0.03 world units (the rig,
 * its pivots and the AI's leg chains are written in them); the grid is K times finer. +z forward, +y up, x > 0 is
 * the tiger's left.
 *
 * The tiger is sculpted twice from the same shapes: the head, jaw and ears are cut from a grid at twice the old
 * resolution (HEAD_K), the body, legs and tail from a coarser one (BODY_K), and both are greedy-meshed. Five tigers
 * hunt at once, so BODY_K is set to keep the whole model at about the triangle count of the one it replaces;
 * raising it to HEAD_K carves the whole animal at double resolution for roughly twice the triangles.
 */
const HEAD_K = 1.76;
const BODY_K = 1.32;
let K = HEAD_K;
const HS = 1.08;
const HC = [0, 35, 33];
/** A hash over cells of c design units, so tone patches and fur tufts stay chunky and match on both grids. */
const hb = (x, y, z, s = 0, c = 1.15) => hash3(Math.floor(x / c), Math.floor(y / c), Math.floor(z / c), s);

/** Flat tones (no per-voxel jitter), so the mesher can join faces of one colour. */
const P = {
  lo: 0xb4551a,
  mid: 0xd46f1e,
  hi: 0xe6862c,
  black: 0x15100e,
  blackHi: 0x231b17,
  white: 0xf3ede1,
  whiteLo: 0xd9d1c1,
  grey: 0xb9b0a2,
  pink: 0x8f2c3a,
  pinkHi: 0xc25a6c,
  mouth: 0x4a141e,
  nose: 0xbd6670,
  noseLo: 0x93434f,
  tooth: 0xf0e2b4,
  toothLo: 0xd3bf8a,
  claw: 0x1b1715,
  whisker: 0xf7f3ea,
};
const TEETH = new Set([P.tooth, P.toothLo]);

const fur = (x, y, z, tone = 0.5) => {
  const n = tone * 0.5 + hb(x, y, z, 3, 2.3) * 0.75 - 0.12;
  return n < 0.3 ? P.lo : n < 0.68 ? P.mid : P.hi;
};
const cream = (x, y, z, k = 0) => (k > 0.5 ? (hb(x, y, z, 5, 2.3) < 0.3 ? P.grey : P.whiteLo) : hb(x, y, z, 5, 2.3) < 0.22 ? P.whiteLo : P.white);
const ink = (x, y, z) => (hb(x, y, z, 6, 2.3) < 0.12 ? P.blackHi : P.black);

/**
 * True where a stripe crosses this voxel. Stripes hang from the spine, lean back as they fall, taper to a point
 * part way down the flank and often fork; shorter ones rise from the belly between them.
 */
function stripe(x, y, z, top, bottom, period = 6.4, seed = 11, wide = 1) {
  const side = x >= 0 ? 1 : 2;
  const span = clamp((y - bottom) / Math.max(1, top - bottom), 0, 1);
  const near = clamp(Math.abs(x) / 5, 0, 1);
  const wob = (smooth2(z * 0.09, y * 0.1, seed) - 0.5) * 3 + (smooth2(z * 0.09 + side * 13, y * 0.11, seed + 1) - 0.5) * 5 * near;
  const zz = z + wob + (top - y) * 0.2;
  const cell = Math.floor(zz / period);
  const ph = zz - (cell + 0.5) * period;
  const r1 = hash3(cell, side, 0, seed);
  const r2 = hash3(cell, side, 1, seed);
  const r3 = hash3(cell, 0, 2, seed);
  const reach = 0.12 + r1 * 0.5;
  if (span > reach) {
    const tt = (span - reach) / (1 - reach);
    const hw = ((1.15 + r3 * 0.8) * Math.pow(tt, 0.55) + 0.2) * wide;
    if (r2 < 0.5 && tt < 0.5) {
      const sp = (0.5 - tt) * 3.4;
      return Math.abs(Math.abs(ph) - sp) < hw * 0.62;
    }
    return Math.abs(ph) < hw;
  }
  const c2 = Math.floor(zz / period + 0.5);
  const ph2 = zz - c2 * period;
  const q = hash3(c2, side, 5, seed);
  if (q < 0.62) {
    const up = 0.22 + q * 0.55;
    if (span > 0.03 && span < up) return Math.abs(ph2) < 0.95 * Math.pow(1 - span / up, 0.6) + 0.12;
  }
  return false;
}

/** Where white underside gives way to coat: the belly line, rising into a bib over the chest and throat. */
const bellyLine = (x, z) => 25 + (smooth2(z * 0.18, 2, 9) - 0.5) * 3.4 + clamp((z - 12) * 0.62, 0, 11) * (1 - clamp((Math.abs(x) - 5) / 7, 0, 1) * 0.55);

function bodyCoat(x, y, z) {
  const tone = smooth2(x * 0.1 + z * 0.14, y * 0.16, 7);
  const lim = bellyLine(x, z);
  if (y < lim) return cream(x, y, z, y < lim - 5 ? 1 : 0);
  if (y < lim + 1.8 && hb(x, y, z, 8) < 0.45) return cream(x, y, z, 0);
  if (stripe(x, y, z, 52, lim)) return ink(x, y, z);
  return fur(x, y, z, tone);
}

/** Legs: the flank stripes run on over shoulder and haunch, then broken bands wrap the outside of the limb. */
function legCoat(x, y, z, s, cx, cz, ringTop, whiteBelow) {
  const out = s * x - cx;
  if (y < whiteBelow) return cream(x, y, z, 0);
  if (out < -3.3 && y < 25.5) return cream(x, y, z, y < 12 ? 0 : 1);
  if (out > -3.3 && y > ringTop && stripe(x, y, z, 50, ringTop - 4, 5.8, 14, 0.62)) return ink(x, y, z);
  if (y <= ringTop + 1.5) {
    const lean = (z - cz) * 0.3;
    const ph = (y + lean + smooth2(z * 0.2, x * 0.2, 5) * 2.4 + 40) / 4.7;
    const cell = Math.floor(ph);
    const dir = hash3(cell, s + 2, 3, 15) < 0.5 ? 1 : -1;
    const run = clamp((out + 2.6 + dir * (z - cz) * 0.35) / 6, 0, 1);
    if (hash3(cell, s + 2, 1, 15) < 0.86 && Math.abs(ph - cell - 0.5) < 0.07 + 0.25 * run) return ink(x, y, z);
  }
  return fur(x, y, z, smooth2(x * 0.2, y * 0.2, 4));
}

function headCoat(x, y, z) {
  const ax = Math.abs(x);
  const tone = smooth2(x * 0.2, z * 0.2, 14);
  // Muzzle pads and chin: white, with rows of dark whisker spots.
  if (z > 46.2 && y < 35.8) {
    if (ax > 1.5 && z < 51.2 && ((y > 33.0 && y < 33.7) || (y > 34.5 && y < 35.2)) && Math.floor(z * 0.62 + (y > 34 ? 0.5 : 0)) % 2 === 0) return P.black;
    return cream(x, y, z, 0);
  }
  if (y < 34.6 && z > 38) return cream(x, y, z, 0);
  // Cheek ruff: white, with black arcs following the outline of the face.
  if (ax > 6.3 && y < 38.4) {
    const r = Math.hypot(ax, (y - 41) * 0.95, (z - 46) * 0.5);
    const cell = Math.floor(r / 3.5);
    const f = r / 3.5 - cell;
    const a = Math.atan2(41 - y, ax);
    if (z < 43.5 && r > 8.6 && r < 16 && f < 0.32 && a > 0.22 && a < 1.25 - (cell % 2) * 0.3) return P.black;
    return cream(x, y, z, r > 13.5 ? 1 : 0);
  }
  // Bridge of the nose, with a dark line down each side from the corner of the eye.
  if (z > 44.2 && y > 35.6 && ax < 4.6) {
    const half = 3.5 - (z - 44) * 0.07;
    if (ax > half && ax < half + 1.0 && y < 41.5) return P.black;
    if (ax >= half + 1.0) return cream(x, y, z, 0);
    if (z > 50 && y > 38.2) return P.lo;
    return fur(x, y, z, 0.75);
  }
  // Pale patches on the side of the snout, under the eyes.
  if (z > 43 && y < 38.8 && ax >= 3.4) return y > 37.4 ? fur(x, y, z, 0.6) : y > 36.5 && ax > 4.4 ? P.black : cream(x, y, z, 0);
  // Brow and forehead: white patches over the eyes, chevrons running back over the skull.
  if (y > 41.6 && z > 40.6 && ax > 3.1 && ax < 8.2) return (z - ax * 0.35) % 3.0 < 0.75 && z < 44.5 ? P.black : cream(x, y, z, 0);
  if (y > 40.6 && z <= 44.8) {
    if (ax < 0.8 && z < 43) return ink(x, y, z);
    const q = z + ax * 0.75 + 40;
    if (q % 3.5 < 1.25 && ax > 1.4 && ax < 8.6 && hash3(Math.floor(q / 3.5), x > 0 ? 1 : 2, 2, 16) < 0.9) return ink(x, y, z);
    return fur(x, y, z, 0.3 + tone * 0.5);
  }
  // Temples: stripes sweeping back from the corner of the eye.
  if (ax > 6 && z < 43) return (y * 1.0 + z * 0.45 + 40) % 3.3 < 1.1 ? ink(x, y, z) : fur(x, y, z, 0.4 + tone * 0.4);
  return fur(x, y, z, 0.35 + tone * 0.5);
}

function tailCoat(x, y, z, tipFrom) {
  if (z < tipFrom) return ink(x, y, z);
  if ((-z + 8 + (y - 30) * 0.25) % 6.2 < 2.5) return ink(x, y, z);
  return fur(x, y, z, 0.5);
}

/** Drops block-sized bites out of a shape's skin so white fur reads as ragged tufts. */
const rough = (fn, thr, cut, seed) => (x, y, z, t, u) => (u > cut && hb(x, y, z, seed) < thr ? null : fn(x, y, z));
const whiteFn = (x, y, z) => cream(x, y, z, 0);

/** A paw: a broad striped pad, four white toes and a black claw on each. */
function paw(R, cx, zc, s) {
  R.ell([cx, 3.2, zc], [6.2, 3.6, 7.4], (x, y, z, t, u) => {
    if (z > zc + 3.4) return cream(x, y, z, u > 0.85 ? 1 : 0);
    if (y > 3.6 && Math.abs((z - zc + 5.5) % 3.6 - 1.2) < 0.55 && s * (x - cx) > -3 && z > zc - 5) return P.black;
    return fur(x, y, z, 0.6);
  });
  for (let k = 0; k < 4; k++) {
    const tx = cx + (k - 1.5) * 2.75;
    const tz = zc + 4.6 - Math.abs(k - 1.5) * 0.5;
    R.ell([tx, 2.3, tz], [1.5, 2.3, 2.5], (x, y, z) => (y > 3.5 && z < tz + 0.4 ? fur(x, y, z, 0.7) : cream(x, y, z, y < 0.9 ? 1 : 0)));
    R.cap([tx, 1.5, tz + 1.9], [tx, 0.55, tz + 3.9], 0.85, 0.4, () => P.claw);
  }
}

function sculpt(k) {
  K = k;
  const R = new Rig(-30, 0, -80, 30, 62, 64, K);

  R.own('chest');
  R.ell([0, 34.5, 12], [11.4, 12.6, 14], rough(bodyCoat, 0.3, 0.9, 21));
  for (const s of [-1, 1]) R.ell([s * 8.4, 42, 11], [7.2, 8.4, 10.5], bodyCoat);
  R.ell([0, 33.5, -3], [9.8, 11.2, 14], rough(bodyCoat, 0.3, 0.92, 22));
  R.cap([0, 44, 17], [0, 43.4, -20], 5.4, 5.6, bodyCoat, [1.2, 0.9, 1]);
  R.ell([0, 35, -17], [10.4, 11.8, 11], bodyCoat);
  for (const s of [-1, 1]) R.ell([s * 8, 32.5, -18], [5.8, 10.5, 10.5], bodyCoat);
  R.reown('chest', 'hips', (x, y, z) => z < 1);
  R.own('chest');
  R.ell([0, 29.5, 21.5], [6.6, 6.4, 5.6], rough(bodyCoat, 0.4, 0.78, 25)); // the bib

  R.own('neck');
  R.cap([0, 36, 19], [0, 38.8, 30.5], 10, 8.4, rough(bodyCoat, 0.3, 0.86, 23));

  R.scaled(HS, HC, () => {
    R.own('head');
    R.ell([0, 38.6, 36.8], [9.3, 7.9, 8.7], headCoat);
    for (const s of [-1, 1]) {
      // Cheek ruff: a ragged white mass with tufts fanning out and down.
      R.ell([s * 8.6, 34, 34.4], [4.8, 6.2, 7], rough(headCoat, 0.4, 0.8, 24));
      R.cap([s * 9, 36, 35], [s * 13.6, 34.2, 32], 3, 1.2, rough(headCoat, 0.3, 0.7, 26));
      R.cap([s * 9, 33, 35], [s * 13, 29.4, 33], 3, 1.1, rough(headCoat, 0.3, 0.7, 27));
      R.cap([s * 7.5, 31, 35.5], [s * 9.6, 26.6, 34.5], 2.6, 1, rough(headCoat, 0.3, 0.7, 28));
      R.ell([s * 4.6, 43, 40.2], [3.8, 1.9, 3.8], headCoat);
    }
    R.cap([0, 40.2, 39.5], [0, 36.6, 49], 4.2, 3.6, headCoat);
    R.ell([0, 35.4, 45.6], [5.8, 4.2, 6.8], headCoat);
    for (const s of [-1, 1]) R.ell([s * 3.3, 33.6, 47.2], [3.2, 2.3, 4.4], headCoat);
    // Nose: a pink wedge with dark nostrils and a dark cleft down to the lip.
    R.ell([0, 37.1, 51.5], [3.0, 1.8, 1.6], (x, y, z, t, u) => (y < 36.4 || u > 0.8 ? P.noseLo : P.nose));
    for (const s of [-1, 1]) R.ell([s * 1.5, 36.6, 52.7], [0.7, 0.55, 0.6], () => P.black);
    R.cap([0, 35.6, 52], [0, 33.4, 51.6], 0.5, 0.5, () => P.black);
    for (const s of [-1, 1]) {
      // Angry brow ridges, low over the nose and climbing outwards, dark underneath.
      R.cap([s * 1.9, 42.0, 45.4], [s * 8.2, 44.2, 41.4], 1.5, 1.3, (x, y, z) => {
        const ax = Math.abs(x);
        if (y < 42.1 + (ax - 1.9) * 0.35) return P.black;
        return ax > 3.2 && ax < 7.6 ? (Math.abs(ax - 5.4) < 0.45 ? P.black : P.white) : fur(x, y, z, 0.3);
      });
      // Upper fangs and the small teeth between them.
      R.cap([s * 3.5, 33, 50.3], [s * 3.5, 25.4, 50.9], 1.05, 0.3, (x, y, z, t) => (t < 0.16 ? P.toothLo : P.tooth));
      for (let k = 0; k < 3; k++) R.cap([s * (0.55 + k * 0.85), 31.8, 52.1], [s * (0.55 + k * 0.85), 30.0, 52.2], 0.5, 0.3, () => P.tooth);
      for (let k = 0; k < 3; k++) R.cap([s * 4.3, 32.6, 47.4 - k * 1.9], [s * 4.3, 31.0 + k * 0.2, 47.4 - k * 1.9], 0.6, 0.3, () => P.tooth);
      // Eyes: a dark almond socket, a glowing iris narrowed under the brow, a slit pupil.
      R.stamp([s * 5.1, 40.4, 43], [3.6, 2.5, 3.0], () => P.black, true);
      R.stamp([s * 5.3, 40.3, 43.5], [2.3, 1.3, 2.0], (x, y, z, u) => (u > 0.55 ? C.eye : C.eyeHi), true, true);
      R.stamp([s * 5.6, 40.3, 44.2], [0.55, 1.5, 1.1], () => P.black, true, false);
      R.stamp([s * 8.2, 39.4, 40.6], [1.5, 0.8, 3.2], () => P.black, true, false);
    }

    for (const s of [-1, 1]) {
      R.own('ear' + (s > 0 ? 'L' : 'R'));
      R.ell([s * 7.4, 45.8, 33.4], [3.3, 3.6, 1.8], (x, y, z, t, u) => {
        const dx = Math.abs(Math.abs(x) - 7.4);
        const rim = Math.hypot(dx / 3.3, (y - 45.8) / 3.6);
        if (z >= 33.4) return rim > 0.7 ? P.black : rim < 0.4 && y < 46.4 ? P.grey : P.white;
        return dx < 1.5 && Math.abs(y - 46.2) < 1.6 ? P.white : P.black;
      });
    }

    R.own('jaw');
    const JA = 0.42;
    const J = (y, z) => [33.5 + (y - 33.5) * Math.cos(JA) - (z - 35) * Math.sin(JA), 35 + (z - 35) * Math.cos(JA) + (y - 33.5) * Math.sin(JA)];
    const jp = (x, y, z) => {
      const [yy, zz] = J(y, z);
      return [x, yy, zz];
    };
    R.cap(jp(0, 32.2, 36), jp(0, 31.4, 49), 4.4, 3.3, whiteFn, [1.05, 0.62, 1]);
    R.ell(jp(0, 30.8, 50.2), [3.1, 1.9, 2.6], whiteFn);
    R.ell(jp(0, 29.6, 46), [2.6, 1.6, 3.4], rough(whiteFn, 0.4, 0.6, 29)); // chin tuft
    R.cap(jp(0, 33.3, 39), jp(0, 33.2, 48.4), 2.3, 1.7, (x, y, z, t, u) => (u > 0.75 ? P.pink : P.pinkHi), [1, 0.5, 1]); // tongue
    for (const s of [-1, 1]) {
      R.cap(jp(s * 2.6, 32.4, 50.2), jp(s * 2.7, 35.8, 50.6), 0.85, 0.3, (x, y, z, t) => (t < 0.2 ? P.toothLo : P.tooth));
      for (let k = 0; k < 2; k++) R.cap(jp(s * (0.6 + k * 0.9), 32, 52), jp(s * (0.6 + k * 0.9), 33.7, 52.1), 0.5, 0.3, () => P.tooth);
      for (let k = 0; k < 3; k++) R.cap(jp(s * (3.0 + k * 0.25), 32.6, 46.6 - k * 2.4), jp(s * (3.0 + k * 0.25), 34.4, 46.6 - k * 2.4), 0.55, 0.25, () => P.tooth);
    }

    // Whiskers: four long white bristles a side, fanned from the muzzle pad.
    R.own('head');
    for (const s of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const a = [s * 5.4, 33.3 + row * 0.75, 49.4 - row * 0.7];
        const b = [s * (17.2 - row * 1.1), 30.6 + row * 2.5, 52.6 - row * 1.3];
        R.cap(a, b, 0.42, 0.3, () => P.whisker);
      }
    }
  });

  // Mouth: black lips round the rim, dark pink inside, on the underside of the muzzle and the top of the jaw.
  const lip = K > 1.3 ? 2 : 1;
  const rim = (gx, gy, gz) => !R.has(gx + lip, gy, gz) || !R.has(gx - lip, gy, gz) || !R.has(gx, gy, gz + lip);
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (TEETH.has(c) || c === P.pinkHi || c === P.pink || c === P.whisker) return null;
    if (id === 'jaw' && !R.has(gx, gy + 1, gz) && Math.abs(x) < 4.6 && z > 37) return rim(gx, gy, gz) ? P.black : P.mouth;
    if (id === 'head' && z > 38 && z < 56 && Math.abs(x) < 6.2 && y > 32.4 && y < 35.6 && !R.has(gx, gy - 1, gz)) return rim(gx, gy, gz) ? P.black : P.mouth;
    return null;
  });

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    R.own('fU' + nm);
    R.cap([s * 9.2, 31.5, 14.5], [s * 9.6, 19, 13], 8.4, 6.2, (x, y, z) => legCoat(x, y, z, s, 9.6, 13.5, 26, 0));
    R.own('fM' + nm);
    R.cap([s * 9.6, 19, 13], [s * 9.6, 8.5, 15.8], 6.2, 4.7, (x, y, z) => legCoat(x, y, z, s, 9.6, 14.5, 26, 0));
    R.own('fP' + nm);
    R.cap([s * 9.6, 8.5, 15.8], [s * 9.6, 3.8, 19.6], 4.7, 4.7, (x, y, z) => legCoat(x, y, z, s, 9.6, 17.5, 26, 0));
    paw(R, s * 9.6, 22, s);

    R.own('hU' + nm);
    R.cap([s * 9.8, 32.5, -20], [s * 10.5, 21, -11.5], 9.8, 6.4, (x, y, z) => legCoat(x, y, z, s, 9.8, -16, 24, 0), [0.95, 1, 1]);
    R.own('hM' + nm);
    R.cap([s * 10.5, 21, -11.5], [s * 9.4, 11, -24.5], 6.4, 4.5, (x, y, z) => legCoat(x, y, z, s, 9.6, -18, 24, 0));
    R.own('hP' + nm);
    R.cap([s * 9.4, 11, -24.5], [s * 9.2, 4.8, -23], 4.5, 4.4, (x, y, z) => legCoat(x, y, z, s, 9.6, -24, 24, 0));
    paw(R, s * 9.4, -19.2, s);
  }

  R.own('tail1');
  R.cap([0, 34.5, -24], [0, 31.5, -38], 5, 4.3, (x, y, z) => tailCoat(x, y, z, -999));
  R.own('tail2');
  R.cap([0, 31.5, -38], [0, 27.5, -50], 4.3, 3.8, (x, y, z) => tailCoat(x, y, z, -999));
  R.own('tail3');
  R.cap([0, 27.5, -50], [0, 29, -64], 3.8, 3.3, (x, y, z) => tailCoat(x, y, z, -58.5));
  R.ell([0, 29.3, -65], [3.2, 3.2, 3.2], () => P.black);
  return R;
}

const SPEC = [
  { id: 'body', parent: null, pivot: [0, 31, 0] },
  { id: 'chest', parent: 'body', pivot: [0, 33, 2] },
  { id: 'neck', parent: 'chest', pivot: [0, 36, 19] },
  { id: 'head', parent: 'neck', pivot: [0, 37, 30] },
  { id: 'jaw', parent: 'head', pivot: [0, 33.5, 35] },
  { id: 'earL', parent: 'head', pivot: [7.6, 44.8, 33.4] },
  { id: 'earR', parent: 'head', pivot: [-7.6, 44.8, 33.4] },
  { id: 'fUL', parent: 'chest', pivot: [9.2, 31.5, 14.5] },
  { id: 'fML', parent: 'fUL', pivot: [9.6, 19, 13] },
  { id: 'fPL', parent: 'fML', pivot: [9.6, 8.5, 15.8] },
  { id: 'fUR', parent: 'chest', pivot: [-9.2, 31.5, 14.5] },
  { id: 'fMR', parent: 'fUR', pivot: [-9.6, 19, 13] },
  { id: 'fPR', parent: 'fMR', pivot: [-9.6, 8.5, 15.8] },
  { id: 'hips', parent: 'body', pivot: [0, 33, 0] },
  { id: 'hUL', parent: 'hips', pivot: [9.8, 32.5, -20] },
  { id: 'hML', parent: 'hUL', pivot: [10.5, 21, -11.5] },
  { id: 'hPL', parent: 'hML', pivot: [9.4, 11, -24.5] },
  { id: 'hUR', parent: 'hips', pivot: [-9.8, 32.5, -20] },
  { id: 'hMR', parent: 'hUR', pivot: [-10.5, 21, -11.5] },
  { id: 'hPR', parent: 'hMR', pivot: [-9.4, 11, -24.5] },
  { id: 'tail1', parent: 'hips', pivot: [0, 34.5, -24] },
  { id: 'tail2', parent: 'tail1', pivot: [0, 31.5, -38] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 27.5, -50] },
];

/** Planar (y, z) joint chains of a front and a hind leg, ending at the pad that touches the ground. */
export const TIGER_CHAINS = {
  front: [[31.5, 14.5], [19, 13], [8.5, 15.8], [0.4, 21.5]],
  hind: [[32.5, -20], [21, -11.5], [11, -24.5], [0.4, -19.2]],
};
export const TIGER_UNIT = C.S;

const MESH = { greedy: true, ao: 0, innerDepth: 3, inner: P.lo };
const FINE = ['head', 'jaw', 'earL', 'earR'];
let kind = null;
export function buildBengalTiger() {
  if (!kind) {
    const fine = (p) => FINE.includes(p.id);
    const body = makeKind(sculpt(BODY_K), SPEC.filter((p) => !fine(p)), C.S, MESH);
    const face = makeKind(sculpt(HEAD_K), SPEC.filter(fine), C.S, MESH);
    kind = { spec: SPEC, geos: { ...body.geos, ...face.geos }, size: C.S, tris: body.tris + face.tris };
  }
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups } = instantiate(kind, mat);
  const g = groups;
  const parts = {
    body: g.body,
    chest: g.chest,
    hips: g.hips,
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    ears: [g.earL, g.earR],
    legs: [
      { up: g.fUL, mid: g.fML, paw: g.fPL, front: true },
      { up: g.fUR, mid: g.fMR, paw: g.fPR, front: true },
      { up: g.hUL, mid: g.hML, paw: g.hPL, front: false },
      { up: g.hUR, mid: g.hMR, paw: g.hPR, front: false },
    ],
    tail: [g.tail1, g.tail2, g.tail3],
  };
  return { root, mat, parts, tris: kind.tris };
}
