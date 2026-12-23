import * as THREE from 'three';
import { hash3, jitter, mix, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate, smooth2 } from '../entities/beastKit.js';

/**
 * The Ranger's pets: a silver wolf, a bristly boar and a cheetah.
 *
 * Each pet is sculpted and painted on one master voxel grid (beastKit's Rig, the same toolkit the
 * tiger and timber wolf use), then cut at its joints, so the coat runs continuously across the
 * body and every joint swings about its own pivot. Geometry is built once per kind and shared by
 * every pet of that kind; meshes use vertex colours and the toon material like the monsters.
 *
 * Design units: +z forward, +y up, x > 0 is the pet's left, paws rest on y = 0.
 * A design unit is SPEC.S world units and the grid is K voxels per design unit.
 */
export const PET_KINDS = ['wolf', 'boar', 'cheetah'];

const fl = Math.floor;
/** Hash at voxel resolution and at a coarser fur-clump resolution. */
const hv = (x, y, z, s = 0) => hash3(fl(x * 1.1), fl(y * 1.1), fl(z * 1.1), s);
const hc = (x, y, z, s = 0) => hash3(fl(x * 0.45), fl(y * 0.45), fl(z * 0.45), s);
/** Guard hairs: thin streaks running down the body and back toward the tail. */
const streak = (x, y, z, s = 0) => hash3(fl(x * 1.1), fl(y * 0.33), fl(z * 0.5), s);
/** Leaves a ragged outer shell so ruffs, britches and brushes read as fur, not felt. */
const rough = (fn, thr, cut, seed) => (x, y, z, t, u) => (u > cut && hv(x, y, z, seed) < thr ? null : fn(x, y, z, t, u));

/** Planar ring of points round the segment a-b: used for tufts that stick out of a surface. */
function tuft(R, base, dir, len, r, fn) {
  R.cap(base, [base[0] + dir[0] * len, base[1] + dir[1] * len, base[2] + dir[2] * len], r, 0.25, fn);
}

/** Marches from p along dir and returns the last filled design point before leaving the surface. */
function surf(R, p, dir) {
  const n = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const d = dir.map((v) => (v / n) * 0.2);
  const q = [...p];
  let last = null;
  for (let i = 0; i < 200; i++) {
    const has = R.has(fl(q[0] * R.k), fl(q[1] * R.k), fl(q[2] * R.k));
    if (has) last = [...q];
    else if (last) break;
    q[0] += d[0];
    q[1] += d[1];
    q[2] += d[2];
  }
  return last || p;
}

/**
 * Paints a pair of eyes where the ray from the skull centre `from` along `dir` (left side; mirrored
 * for the right) leaves the head: dark rim, iris with a lighter centre, pupil and a glint.
 */
function eyesAt(R, from, dir, size, cols) {
  const out = [];
  for (const s of [-1, 1]) {
    const c = surf(R, [s * from[0], from[1], from[2]], [s * dir[0], dir[1], dir[2]]);
    out.push(c);
    const rs = cols.rimScale || 1.5;
    R.stamp(c, [size[0] * rs, size[1] * rs, size[2] * rs], () => cols.rim, true);
    R.stamp(c, size, (x, y, z, u) => (u > 0.55 ? cols.iris : cols.irisHi), true);
    R.stamp([c[0], c[1], c[2] + size[2] * 0.25], [size[0] * (cols.pupilW || 0.45), size[1] * cols.pupilH, size[2] * 0.4], () => cols.pupil, true);
    R.stamp([c[0], c[1] + size[1] * 0.5, c[2] + size[2] * 0.45], [0.5, 0.45, 0.5], () => 0xfdfbf2, true);
  }
  return out;
}

/** Paints a pair of eyes: dark rim, iris with a lighter centre, vertical pupil and a glint. */
function eyes(R, p, size, cols) {
  for (const s of [-1, 1]) {
    const c = [s * p[0], p[1], p[2]];
    R.stamp(c, [size[0] * 1.35, size[1] * 1.4, size[2] * 1.3], () => cols.rim, true);
    R.stamp([c[0] + s * 0.1, c[1], c[2] + 0.25], size, (x, y, z, u) => (u > 0.55 ? cols.iris : cols.irisHi), true);
    R.stamp([c[0] + s * 0.3, c[1], c[2] + 0.7], [size[0] * 0.34, size[1] * cols.pupilH, size[2] * 0.5], () => cols.pupil, true);
    R.stamp([c[0] + s * 0.35, c[1] + size[1] * 0.45, c[2] + 0.9], [0.45, 0.45, 0.5], () => 0xfdfbf2, true);
  }
}

/* ================================================================== */
/* Wolf                                                               */
/* ================================================================== */

// Fit the band to the neck cross-section. Bake the piping, rivets and two inset stones
// into the neck grid so they follow its pivot without extra meshes or draw calls.
function rangerCollar(R, y, z, rx, ry, slope, width, leather, metal, stone) {
  const point = (a, dz = 0) => [rx * Math.cos(a), y + ry * Math.sin(a), z + dz - slope * Math.sin(a)];
  const step = Math.PI / 20;
  for (let i = 0; i < 40; i++) {
    const a = i * step;
    R.cap(point(a), point(a + step), 1.45, 1.45, (x, h) => shade(leather, h > y ? 1.24 : 0.9), [1, 1, width]);
    for (const edge of [-1, 1]) {
      const dz = edge * (width * 1.45 - 0.25);
      R.cap(point(a, dz), point(a + step, dz), 0.86, 0.86, () => shade(metal, Math.sin(a) > 0 ? 1.18 : 0.82));
    }
    if (i % 4 === 0) {
      const [x, h, d] = point(a);
      R.ell([x * 1.13, h + Math.sin(a), d], [1, 1, 1], () => metal);
    }
  }
  for (const side of [-1, 1]) {
    const r = 1.7 * width;
    R.ell([side * (rx + 1), y, z], [1.65, r + 0.6, r], (x, h) => shade(metal, h >= y ? 1.25 : 0.76));
    R.ell([side * (rx + 2.2), y, z], [1.1, r - 0.5, r - 1], (x, h, d) => shade(stone, h > y && d >= z ? 1.65 : h < y ? 0.7 : 1));
  }
}

const WOLF = {
  S: 0.0146,
  K: 1.05,
  grey: 0x909eaf,
  greyHi: 0xc9cacd,
  greyLo: 0x5c6b81,
  silver: 0xdcdde0,
  saddle: 0x29354a,
  saddleHi: 0x46556a,
  white: 0xf3f1ea,
  whiteLo: 0xd6d2c9,
  ear: 0xdc8f96,
  earLo: 0xb56872,
  eye: 0xd98a16,
  eyeHi: 0xffc84a,
  black: 0x141414,
  nose: 0x151515,
  noseHi: 0x3a3a3c,
  lip: 0x232224,
  tooth: 0xf4eedc,
  mouth: 0x9a3a48,
  tongue: 0xd0606e,
  claw: 0x2a2724,
  pad: 0x2f2b2a,
};

function wolfSculpt() {
  const C = WOLF;
  const white = (x, y, z, lo = 0) => jitter(lo ? C.whiteLo : C.white, 0.035, hv(x, y, z, 5));
  const ink = (x, y, z) => jitter(C.black, 0.25, hv(x, y, z, 6));
  /** Layered silver fur: lighter tips over darker roots, banded in streaks. */
  const silver = (x, y, z, tone = 0.5) => {
    const s = streak(x, y, z, 3);
    const clump = hc(x, y, z, 9);
    let c = mix(C.greyLo, C.greyHi, clamp(tone * 0.6 + s * 0.35 + clump * 0.2, 0, 1));
    if (s > 0.88) c = shade(c, 0.74);
    else if (s < 0.08) c = C.silver;
    return jitter(c, 0.045, hv(x, y, z, 4));
  };
  const saddle = (x, y, z) => {
    const s = streak(x, y, z, 7);
    return jitter(s > 0.72 ? C.saddleHi : s < 0.1 ? C.greyLo : C.saddle, 0.06, hv(x, y, z, 8));
  };
  const backY = (z) => 45.5 - clamp((16 - z) * 0.05, 0, 2.2) + (z < -10 ? (z + 10) * 0.08 : 0);

  function coat(x, y, z) {
    const ax = Math.abs(x);
    const tone = smooth2(x * 0.13 + z * 0.09, y * 0.15, 7);
    // White chest, throat and belly.
    const belly = 31 + clamp((z - 6) * 0.32, -1.5, 5) + (smooth2(z * 0.2, 3, 9) - 0.5) * 2.4;
    if (y < belly) return white(x, y, z, y < belly - 3 ? 1 : 0);
    if (y < belly + 1.6 && hv(x, y, z, 10) < 0.5) return white(x, y, z, 0);
    // Dark saddle over the back, ragged edge.
    const top = backY(z);
    const to = top - 6 - ax * 0.4 + (smooth2(z * 0.22, x * 0.2, 11) - 0.5) * 3.6;
    if (z < 20 && z > -24 && y > to) return saddle(x, y, z);
    if (z < 20 && z > -24 && y > to - 1.5 && hv(x, y, z, 12) < 0.45) return saddle(x, y, z);
    return silver(x, y, z, tone);
  }

  function legCoat(x, y, z, s, cx) {
    const inner = s * x < cx - 2;
    if (inner || y < 8) return white(x, y, z, y < 4 ? 0 : 1);
    if (y < 11 && hv(x, y, z, 15) < 0.5) return white(x, y, z, 1);
    return silver(x, y, z, 0.4 + smooth2(y * 0.2, z * 0.2, 16) * 0.3);
  }

  function headCoat(x, y, z) {
    const ax = Math.abs(x);
    // White muzzle, cheeks and brow spots: the classic mask.
    if (z > 43 && y < 44) return white(x, y, z, 0);
    if (ax > 4.2 && y < 44.6 && z > 33) return white(x, y, z, ax > 6 ? 1 : 0);
    if (z > 38.5 && z < 41.5 && ax > 1.6 && ax < 4.2 && y > 47.4 && y < 48.8) return white(x, y, z, 0);
    // Darker stripe down the bridge of the nose and the crown.
    if (z > 40 && ax < 1.8 && y > 44.4) return jitter(mix(C.saddleHi, C.grey, clamp((z - 40) / 12, 0, 1)), 0.05, hv(x, y, z, 19));
    if (y > 49 && ax < 3.4) return saddle(x, y, z);
    return silver(x, y, z, 0.55 + smooth2(x * 0.2, z * 0.2, 20) * 0.35);
  }

  function tailCoat(x, y, z, tipBelow) {
    if (y < tipBelow + (hv(x, y, z, 21) - 0.5) * 1.6) return ink(x, y, z);
    if (Math.abs(x) < 2 && y > 30 && hv(x, y, z, 22) < 0.75 && z > -34) return saddle(x, y, z);
    return silver(x, y, z, 0.5);
  }

  const R = new Rig(-16, 0, -50, 16, 62, 58, C.K);

  R.own('body');
  R.ell([0, 36.5, 12], [8.4, 11.2, 12.5], coat);
  R.ell([0, 40, 15.5], [10.2, 10.4, 9.4], rough(coat, 0.45, 0.82, 22)); // shoulder ruff
  R.ell([0, 38.4, -3], [7.2, 8.2, 12.5], coat);
  R.cap([0, 44, 18], [0, 42.6, -20], 4.6, 4.4, coat, [1.2, 0.9, 1]);
  R.ell([0, 38.4, -16], [8.2, 9.2, 9.6], coat);
  for (const s of [-1, 1]) R.ell([s * 6.4, 34.5, -18], [4.4, 9.2, 8.2], rough(coat, 0.4, 0.84, 23)); // britches
  // Chest fluff: a white bib of long hairs hanging between the forelegs.
  for (let k = 0; k < 14; k++) {
    const a = (k / 13 - 0.5) * 1.6;
    tuft(R, [Math.sin(a) * 6, 30 + Math.cos(a * 2) * 1.2, 21 - Math.abs(a) * 3], [Math.sin(a) * 0.3, -0.85, 0.35], 4 + hv(k, 1, 2, 3) * 2, 1.4, (x, y, z) => white(x, y, z, k % 3 === 0 ? 1 : 0));
  }

  R.own('neck');
  R.cap([0, 40, 19], [0, 44, 29], 9.2, 7, rough(coat, 0.42, 0.78, 24));
  for (const s of [-1, 1]) R.ell([s * 4.4, 38.5, 24], [5, 7.2, 6], rough((x, y, z) => (y < 37.5 ? white(x, y, z, 0) : silver(x, y, z, 0.65)), 0.4, 0.75, 25));

  // Swept silver guard hairs over the shoulder mantle.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const base = [side * (6.5 + Math.sin(k * 0.55) * 2.3), 46 - k * 2, 22 + k * 0.6];
      tuft(R, base, [side * 0.55, -0.6, -0.85], 5.5, 1.8, (x, y, z, t) => t > 0.55 ? C.white : silver(x, y, z, 0.7));
    }
  }
  rangerCollar(R, 42, 26.5, 8.8, 8.9, 2.8, 1.85, 0x213854, 0xb4d1e3, 0x329bdd);

  R.own('head');
  R.ell([0, 45.5, 35.5], [6.6, 6, 6.8], headCoat);
  for (const s of [-1, 1]) {
    R.ell([s * 5.2, 42.8, 34.5], [3.3, 4.1, 5], rough(headCoat, 0.45, 0.78, 26)); // cheek fluff
    R.ell([s * 2.8, 47.8, 39.2], [2.5, 1.5, 2.7], headCoat); // brow
    for (let k = 0; k < 4; k++) tuft(R, [s * 6.6, 42 - k * 0.9, 33 + k * 0.6], [s * 0.85, -0.45, -0.25], 2.2, 0.9, (x, y, z) => white(x, y, z, 1));
  }
  R.cap([0, 45.2, 39.5], [0, 43.4, 51], 3.6, 2.4, headCoat, [1, 0.86, 1]);
  // Black nose with nostrils and a wet highlight.
  R.ell([0, 43.7, 51.8], [1.9, 1.5, 1.5], (x, y, z, t, u) => (u > 0.6 ? C.nose : C.noseHi));
  R.ell([0, 44.8, 52.3], [0.8, 0.35, 0.45], () => 0x5a5a5e);
  for (const s of [-1, 1]) R.stamp([s * 0.9, 43.4, 53.2], [0.55, 0.5, 0.6], () => 0x050505, true);
  for (const s of [-1, 1]) {
    R.cap([s * 2.5, 41.7, 41], [s * 1.7, 41.3, 51], 0.5, 0.4, () => C.lip);
    R.cap([s * 2, 41.6, 49], [s * 2.1, 39.4, 49.4], 0.85, 0.25, () => C.tooth);
    for (let k = 0; k < 3; k++) R.cap([s * (0.5 + k * 0.5), 41.4, 51], [s * (0.5 + k * 0.5), 40.5, 51], 0.42, 0.25, () => C.tooth);
    // Whisker dots on the muzzle.
    for (let k = 0; k < 3; k++) R.stamp([s * 2.6, 42.6 + k * 0.6, 47 + k * 1.3], [0.4, 0.4, 0.4], () => C.saddle, true);
    // Dark tear line under the eye.
    R.stamp([s * 4.3, 44.8, 42.2], [0.7, 1.3, 1.2], () => C.lip, true);
  }
  // Where the eyes sit (design units), kept for the night eyeshine in petFx.js.
  R.eyeAt = [[-4.25, 46.4, 42.3], [4.25, 46.4, 42.3]];
  eyes(R, [3.9, 46.4, 41.4], [1.6, 1.05, 1.4], { rim: C.black, iris: C.eye, irisHi: C.eyeHi, pupil: C.black, pupilH: 0.75 });

  for (const s of [-1, 1]) {
    R.own(s > 0 ? 'earL' : 'earR');
    // Tall pointed ears: silver backs, a darker rim, pink cupped inside with white guard hairs.
    R.cap([s * 4.4, 49, 33.4], [s * 5.6, 57.5, 32.6], 3.6, 0.45, (x, y, z, t, u) => {
      if (t > 0.86) return C.saddle;
      if (z > 33.4 && u < 0.66) {
        if (u > 0.48 && hv(x, y, z, 30) < 0.5) return white(x, y, z, 0);
        return jitter(t > 0.55 ? C.earLo : C.ear, 0.06, hv(x, y, z, 31));
      }
      return u > 0.8 ? saddle(x, y, z) : silver(x, y, z, 0.3);
    }, [1, 1, 0.5]);
    for (let k = 0; k < 3; k++) tuft(R, [s * (4.2 + k * 0.4), 49.6 + k * 1.2, 34.2], [-s * 0.3, 0.6, 0.6], 1.8, 0.6, (x, y, z) => white(x, y, z, 0));
  }

  R.own('jaw');
  R.cap([0, 41, 37.5], [0, 40.6, 50], 3, 2, (x, y, z) => white(x, y, z, 0), [1, 0.62, 1]);
  R.ell([0, 39.4, 38], [3.2, 2, 3.4], rough((x, y, z) => white(x, y, z, 1), 0.4, 0.7, 32)); // chin fluff
  for (const s of [-1, 1]) {
    R.cap([s * 1.8, 41.2, 48.2], [s * 1.9, 43, 48.4], 0.75, 0.22, () => C.tooth);
    for (let k = 0; k < 3; k++) R.cap([s * (1.1 + k * 0.4), 41.2, 45.8 - k * 2.4], [s * (1.1 + k * 0.4), 42.1, 45.8 - k * 2.4], 0.4, 0.2, () => C.tooth);
  }
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (id !== 'jaw' || c === C.tooth || R.has(gx, gy + 1, gz)) return null;
    if (Math.abs(x) < 1.2) return C.tongue;
    return Math.abs(x) < 2 ? C.mouth : C.lip;
  });
  R.paint((x, y, z, c, id, gx, gy, gz) => (id === 'head' && c !== C.tooth && z > 38 && z < 51.5 && Math.abs(x) < 3 && y < 43 && !R.has(gx, gy - 1, gz) ? (Math.abs(x) < 1.5 ? 0x5a2228 : C.lip) : null));

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    const lx = s * 6.2;
    R.own('legF' + nm);
    R.cap([lx, 34, 15], [lx, 21.5, 14], 5.2, 3.6, (x, y, z) => legCoat(x, y, z, s, 6.2));
    R.own('lowF' + nm);
    R.cap([lx, 21.5, 14], [lx, 9, 15.4], 3.4, 2.5, (x, y, z) => legCoat(x, y, z, s, 6.2));
    R.cap([lx, 9, 15.4], [lx, 3.4, 16.8], 2.5, 2.4, (x, y, z) => legCoat(x, y, z, s, 6.2));
    wolfPaw(R, lx, 18.4, white, C);
    // Dewclaw and a feathered tuft behind the wrist.
    R.cap([lx - s * 1.6, 8, 14], [lx - s * 1.8, 7, 13], 0.6, 0.3, () => C.claw);
    tuft(R, [lx, 11, 13.6], [0, -0.4, -0.9], 2.4, 1, (x, y, z) => white(x, y, z, 1));

    R.own('legB' + nm);
    R.cap([s * 6.4, 36, -17], [s * 6.9, 24, -10], 6.8, 4.1, (x, y, z) => legCoat(x, y, z, s, 6.6), [0.9, 1, 1]);
    R.own('lowB' + nm);
    R.cap([s * 6.9, 24, -10], [s * 6.4, 12, -20.6], 3.5, 2.4, (x, y, z) => legCoat(x, y, z, s, 6.6));
    R.cap([s * 6.4, 12, -20.6], [s * 6.2, 4, -19.2], 2.4, 2.3, (x, y, z) => legCoat(x, y, z, s, 6.6));
    wolfPaw(R, s * 6.2, -17, white, C);
  }

  // A thick brush of a tail with a dark tip.
  R.own('tail');
  R.cap([0, 41.5, -23], [0, 36.5, -31.5], 3.3, 4.4, rough((x, y, z) => tailCoat(x, y, z, -99), 0.4, 0.8, 28));
  R.own('tail2');
  R.cap([0, 36.5, -31.5], [0, 30, -37.5], 4.4, 4.8, rough((x, y, z) => tailCoat(x, y, z, -99), 0.42, 0.78, 29));
  R.own('tail3');
  R.cap([0, 30, -37.5], [0, 22.5, -41.5], 4.8, 1.3, rough((x, y, z) => tailCoat(x, y, z, 26), 0.42, 0.78, 30));

  // Sheen on the top of the back and shadowed fur partings.
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (id === 'body' || id === 'neck') {
      if (!R.has(gx, gy + 1, gz) && hv(x, y, z, 33) < 0.12) return shade(c, 1.14);
      if (hc(x, y, z, 34) < 0.06) return shade(c, 0.86);
    }
    return null;
  });
  return R;
}

function wolfPaw(R, lx, pz, white, C) {
  R.ell([lx, 2.2, pz], [2.9, 2.2, 3.6], (x, y, z, t, u) => white(x, y, z, u > 0.8 ? 1 : 0));
  // Four toes split by dark creases, each with a black claw.
  for (let k = 0; k < 4; k++) {
    const tx = lx + (k - 1.5) * 1.35;
    const tz = pz + 2.6 - Math.abs(k - 1.5) * 0.6;
    R.ell([tx, 1.5, tz], [0.75, 1.3, 1.2], (x, y, z) => white(x, y, z, 0));
    R.cap([tx, 1.2, tz + 1], [tx, 0.5, tz + 2.2], 0.55, 0.25, () => C.claw);
  }
  for (let k = 0; k < 3; k++) R.line([lx + (k - 1) * 1.35, 0.2, pz + 1.6], [lx + (k - 1) * 1.35, 2.4, pz + 2.6], 0xb9b4aa);
  R.box(lx - 2, 0, pz - 2, lx + 2, 0.6, pz + 2, () => C.pad);
}

const WOLF_SPEC = [
  { id: 'body', parent: null, pivot: [0, 36, 0] },
  { id: 'neck', parent: 'body', pivot: [0, 40, 19] },
  { id: 'head', parent: 'neck', pivot: [0, 44, 30] },
  { id: 'jaw', parent: 'head', pivot: [0, 41.2, 37] },
  { id: 'earL', parent: 'head', pivot: [4.3, 49.4, 33.4] },
  { id: 'earR', parent: 'head', pivot: [-4.3, 49.4, 33.4] },
  { id: 'legFL', parent: 'body', pivot: [6.2, 34, 15] },
  { id: 'lowFL', parent: 'legFL', pivot: [6.2, 21.5, 14] },
  { id: 'legFR', parent: 'body', pivot: [-6.2, 34, 15] },
  { id: 'lowFR', parent: 'legFR', pivot: [-6.2, 21.5, 14] },
  { id: 'legBL', parent: 'body', pivot: [6.4, 36, -17] },
  { id: 'lowBL', parent: 'legBL', pivot: [6.9, 24, -10] },
  { id: 'legBR', parent: 'body', pivot: [-6.4, 36, -17] },
  { id: 'lowBR', parent: 'legBR', pivot: [-6.9, 24, -10] },
  { id: 'tail', parent: 'body', pivot: [0, 41.5, -23] },
  { id: 'tail2', parent: 'tail', pivot: [0, 36.5, -31.5] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 30, -37.5] },
];

/* ================================================================== */
/* Boar                                                               */
/* ================================================================== */

const BOAR = {
  S: 0.0158,
  K: 1.0,
  hide: 0x4b3323,
  hideHi: 0x845037,
  hideLo: 0x30221a,
  rust: 0x97522a,
  bristle: 0x1f1611,
  bristleTip: 0xc38b53,
  grizzle: 0x857260,
  snout: 0x9c6c64,
  snoutHi: 0xc48e84,
  wet: 0xd8aaa0,
  nostril: 0x2a1212,
  tusk: 0xf0e7cc,
  tuskLo: 0xcdbf98,
  tuskRoot: 0x9c8c6c,
  hoof: 0x1d1714,
  hoofHi: 0x3c322a,
  eye: 0x2a160a,
  iris: 0x7a4a22,
  mouth: 0x7a3438,
  lip: 0x2a1c18,
};

function boarSculpt() {
  const C = BOAR;
  /** Coarse bristly hide: dark roots, clumped tone, the odd rusty or grizzled guard hair. */
  const hide = (x, y, z, tone = 0.5) => {
    const s = streak(x, y, z, 40);
    const clump = hc(x, y, z, 41);
    let c = mix(C.hideLo, C.hideHi, clamp(tone * 0.75 + (clump - 0.5) * 0.35, 0, 1));
    if (s > 0.93) c = shade(c, 0.7);
    else if (s < 0.015) c = C.grizzle;
    else if (s < 0.09) c = mix(c, C.rust, 0.6);
    return jitter(c, 0.05, hv(x, y, z, 42));
  };
  const dark = (x, y, z) => jitter(streak(x, y, z, 43) < 0.05 ? C.bristleTip : C.bristle, 0.12, hv(x, y, z, 44));

  function coat(x, y, z) {
    const tone = smooth2(x * 0.1 + z * 0.08, y * 0.12, 45);
    if (y < 21) return hide(x, y, z, 0.12);
    if (Math.abs(x) < 3.2 && y > 44 - Math.max(0, -z) * 0.25) return hide(x, y, z, 0.05);
    return hide(x, y, z, 0.3 + tone * 0.55 + clamp((y - 30) * 0.02, -0.15, 0.15));
  }

  const R = new Rig(-18, 0, -42, 18, 66, 56, C.K);

  R.own('body');
  // A massive wedge: high humped shoulders, deep chest, a shorter sloping rump.
  R.ell([0, 33, 8], [12, 15, 15], rough(coat, 0.35, 0.92, 50));
  R.ell([0, 38, 12], [10.5, 11.5, 11], coat);
  R.ell([0, 31.5, -6], [11, 13, 13], coat);
  R.ell([0, 31, -18], [10, 12, 11], rough(coat, 0.35, 0.92, 51));
  R.cap([0, 42, 16], [0, 38, -24], 6, 5, coat, [1.3, 1, 1]);
  // Bristle tufts over the flanks and the belly fringe.
  for (let k = 0; k < 48; k++) {
    const s = k % 2 ? 1 : -1;
    const z = -22 + hv(k, 2, 0, 55) * 40;
    const y = 20 + hv(k, 3, 0, 56) * 20;
    const p = surf(R, [0, y, z], [s, -0.1, 0]);
    tuft(R, p, [s * 0.4, -0.75, -0.5], 1.8 + hv(k, 4, 0, 57) * 1.4, 0.7, (x, yy, zz) => dark(x, yy, zz));
  }
  // Spiky mane ridge along the spine, tallest over the shoulders, raked back.
  for (let z = 23; z > -27; z -= 1.15) {
    const k = clamp((23 - z) / 50, 0, 1);
    const top = surf(R, [0, 20, z], [0, 1, 0]);
    const len = (8.5 - k * 5.5) * (0.75 + hv(fl(z * 3), 1, 2, 52) * 0.5);
    for (const dx of [-1.3, 0, 1.3]) {
      if (dx !== 0 && hv(fl(z * 3), dx * 3, 3, 53) < 0.35) continue;
      const lean = -0.45 - k * 0.35;
      const l = len * (dx === 0 ? 1 : 0.7);
      tuft(R, [dx, top[1] - 1, z], [dx * 0.3, 0.9, lean], l, dx === 0 ? 1.25 : 0.95, (x, y, zz, t) => (t > 0.72 ? C.bristleTip : t > 0.5 && hv(x, y, zz, 54) < 0.4 ? C.rust : dark(x, y, zz)));
    }
  }

  R.own('neck');
  R.cap([0, 35, 18], [0, 32, 25], 11, 9.4, rough(coat, 0.35, 0.88, 57));
  for (const s of [-1, 1]) R.ell([s * 6.6, 28.5, 22.5], [5, 7, 6], rough((x, y, z) => hide(x, y, z, 0.55), 0.4, 0.8, 58)); // jowls
  rangerCollar(R, 33, 22, 11.1, 11.4, -2, 2.35, 0x542119, 0xcd8539, 0xff691c);

  R.own('head');
  // Long wedge head: broad brow tapering into a straight snout that ends in a flat disc.
  const headCoat = (x, y, z) => {
    if (y > 33 && Math.abs(x) < 2.6 && z < 34) return hide(x, y, z, 0.05);
    if (z > 37) return hide(x, y, z, 0.18 + smooth2(x * 0.3, y * 0.3, 59) * 0.25);
    return hide(x, y, z, 0.45 + smooth2(x * 0.2, z * 0.2, 59) * 0.4);
  };
  R.cap([0, 33, 24], [0, 28.4, 38], 8.8, 4.6, headCoat, [0.92, 1, 1]);
  R.ell([0, 32.5, 29.5], [8.2, 6.6, 6.4], headCoat);
  R.cap([0, 28.6, 36], [0, 28, 40], 4.4, 4.1, headCoat);
  // Wet snout disc with two deep nostrils.
  R.ell([0, 27.8, 43.6], [4.3, 3.8, 1.5], (x, y, z, t, u) => (u < 0.5 ? C.snoutHi : u < 0.82 ? C.snout : shade(C.snout, 0.78)));
  R.stamp([-1, 29.2, 45], [1.4, 0.6, 1], () => C.wet, true);
  for (const s of [-1, 1]) {
    R.stamp([s * 1.5, 27.4, 45.2], [0.9, 1.3, 1.1], () => C.nostril, true);
    R.stamp([s * 1.5, 28.4, 45.2], [0.6, 0.45, 1.1], () => 0x5a2626, true);
  }
  // Lip line and warts.
  for (const s of [-1, 1]) {
    R.cap([s * 3.8, 25.8, 31], [s * 3.4, 25.6, 41], 0.6, 0.5, () => C.lip);
    R.ell([s * 6.9, 28.6, 32.5], [1.4, 1.2, 1.4], (x, y, z) => hide(x, y, z, 0.05));
    R.ell([s * 4.6, 29.2, 37], [1, 1, 1], (x, y, z) => hide(x, y, z, 0.7));
  }
  // Curved ivory tusks sweeping out and up from the lower lip, darker at the root.
  for (const s of [-1, 1]) {
    const pts = [
      [s * 3.4, 25.2, 39.2],
      [s * 5, 26.6, 40.8],
      [s * 6.8, 28.8, 41.8],
      [s * 8.2, 32, 41.3],
      [s * 7.5, 35.6, 38.5],
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const r0 = 1.56 - i * 0.29;
      const r1 = Math.max(0.35, 1.56 - (i + 1) * 0.29);
      R.cap(pts[i], pts[i + 1], r0, r1, (x, y, z, t, u) => (i === 0 && t < 0.5 ? C.tuskRoot : u > 0.65 ? C.tuskLo : C.tusk));
    }
    // Small upper tusk (whetter) curling out over the big one.
    R.cap([s * 3.8, 27.6, 38.4], [s * 5, 27.2, 40], 0.8, 0.4, () => C.tuskLo);
  }
  R.eyeAt = eyesAt(R, [0, 33.4, 30], [0.85, 0.32, 0.45], [1.1, 0.9, 1.1], { rim: C.lip, iris: C.iris, irisHi: 0xb07a3c, pupil: C.eye, pupilH: 0.7 });
  for (const s of [-1, 1]) {
    // Heavy brow ridge over the eye with a few long lashes of bristle.
    const b = surf(R, [0, 35.6, 30], [s * 0.85, 0.25, 0.35]);
    R.stamp(b, [1.8, 0.7, 1.8], () => C.bristle, true);
    for (let k = 0; k < 3; k++) tuft(R, [b[0], b[1] + 0.2, b[2] - k * 0.8], [s * 0.6, 0.6, -0.4], 2, 0.4, () => C.bristleTip);
  }

  for (const s of [-1, 1]) {
    R.own(s > 0 ? 'earL' : 'earR');
    // Small leaf ears with a hairy tuft at the tip.
    R.cap([s * 5.4, 37.5, 27], [s * 8.4, 43.8, 24.4], 2.7, 0.9, (x, y, z, t, u) => (z > 26.2 - t * 2.6 && u < 0.6 ? jitter(0x6a4842, 0.07, hv(x, y, z, 60)) : hide(x, y, z, 0.3)), [1, 1, 0.55]);
    for (let k = 0; k < 5; k++) tuft(R, [s * 8.2, 43.4, 24.6], [s * (0.2 + k * 0.15), 0.9, -0.3 + k * 0.1], 2.6, 0.5, (x, y, z) => dark(x, y, z));
  }

  R.own('jaw');
  R.cap([0, 25.8, 29], [0, 24.4, 40.4], 4.3, 3, (x, y, z) => hide(x, y, z, 0.25), [1, 0.7, 1]);
  // Beard of bristles under the chin.
  for (let k = 0; k < 9; k++) tuft(R, [(k - 4) * 0.8, 22.6, 31 + (k % 3)], [0, -0.9, -0.3], 2 + hv(k, 0, 0, 61) * 1.6, 0.6, (x, y, z) => dark(x, y, z));
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) R.cap([s * (1 + k * 0.5), 26.2, 38.6 - k * 2.4], [s * (1 + k * 0.5), 27, 38.6 - k * 2.4], 0.45, 0.25, () => C.tuskLo);
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (id !== 'jaw' || c === C.tuskLo || R.has(gx, gy + 1, gz)) return null;
    return Math.abs(x) < 2 ? C.mouth : C.lip;
  });

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    const lx = s * 8;
    R.own('legF' + nm);
    R.cap([lx, 31, 12], [lx, 16, 13], 5.8, 3.7, (x, y, z) => hide(x, y, z, 0.22));
    R.own('lowF' + nm);
    R.cap([lx, 16, 13], [lx, 5, 14], 3.3, 2.4, (x, y, z) => hide(x, y, z, 0.08));
    boarHoof(R, lx, 14.6, C);
    R.own('legB' + nm);
    R.cap([s * 8, 32, -18], [s * 8.4, 17, -13], 7.2, 3.9, (x, y, z) => hide(x, y, z, 0.28), [0.85, 1, 1]);
    R.own('lowB' + nm);
    R.cap([s * 8.4, 17, -13], [s * 8, 9, -19], 3.4, 2.5, (x, y, z) => hide(x, y, z, 0.1));
    R.cap([s * 8, 9, -19], [s * 8, 5, -18.4], 2.5, 2.4, (x, y, z) => hide(x, y, z, 0.08));
    boarHoof(R, s * 8, -17.6, C);
  }

  // Thin tail hanging straight with a dark tuft.
  R.own('tail');
  R.cap([0, 39, -27.5], [0, 35, -31], 1.4, 1.1, (x, y, z) => hide(x, y, z, 0.3));
  R.own('tail2');
  R.cap([0, 35, -31], [0, 30, -32.6], 1.1, 0.9, (x, y, z) => hide(x, y, z, 0.2));
  R.own('tail3');
  R.cap([0, 30, -32.6], [0, 26.5, -33], 0.9, 0.7, (x, y, z) => hide(x, y, z, 0.1));
  for (let k = 0; k < 7; k++) tuft(R, [0, 26.8, -33], [(k - 3) * 0.18, -0.9, -0.15 + (k % 2) * 0.2], 3.4, 0.7, (x, y, z) => dark(x, y, z));

  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (id === 'body' || id === 'neck' || id === 'head') {
      if (!R.has(gx, gy + 1, gz) && hv(x, y, z, 62) < 0.08) return shade(c, 1.15);
      if (hc(x, y, z, 63) < 0.05) return shade(c, 0.85);
    }
    return null;
  });
  return R;
}

function boarHoof(R, lx, pz, C) {
  // Cloven hoof: two dark toes split down the middle, with dewclaws behind.
  for (const t of [-1, 1]) {
    R.cap([lx + t * 1.2, 5, pz - 0.6], [lx + t * 1.3, 0.6, pz + 1], 1.5, 1.35, (x, y, z, tt) => (tt < 0.25 ? C.hideLo : y > 3.2 ? C.hoofHi : C.hoof));
    R.box(lx + t * 1.3 - 1.2, 0, pz - 0.8, lx + t * 1.3 + 1.2, 0.8, pz + 2.6, () => C.hoof);
  }
  R.box(lx - 0.35, 0, pz - 1, lx + 0.35, 3.6, pz + 3, () => 0x0c0a08);
  for (const t of [-1, 1]) R.cap([lx + t * 1.6, 4.2, pz - 2.2], [lx + t * 1.8, 2.4, pz - 2.8], 0.6, 0.4, () => C.hoof);
}

const BOAR_SPEC = [
  { id: 'body', parent: null, pivot: [0, 32, 0] },
  { id: 'neck', parent: 'body', pivot: [0, 35, 18] },
  { id: 'head', parent: 'neck', pivot: [0, 32, 25] },
  { id: 'jaw', parent: 'head', pivot: [0, 25.6, 29] },
  { id: 'earL', parent: 'head', pivot: [5.2, 37.5, 27] },
  { id: 'earR', parent: 'head', pivot: [-5.2, 37.5, 27] },
  { id: 'legFL', parent: 'body', pivot: [8, 31, 12] },
  { id: 'lowFL', parent: 'legFL', pivot: [8, 16, 13] },
  { id: 'legFR', parent: 'body', pivot: [-8, 31, 12] },
  { id: 'lowFR', parent: 'legFR', pivot: [-8, 16, 13] },
  { id: 'legBL', parent: 'body', pivot: [8, 32, -18] },
  { id: 'lowBL', parent: 'legBL', pivot: [8.4, 17, -13] },
  { id: 'legBR', parent: 'body', pivot: [-8, 32, -18] },
  { id: 'lowBR', parent: 'legBR', pivot: [-8.4, 17, -13] },
  { id: 'tail', parent: 'body', pivot: [0, 39, -27.5] },
  { id: 'tail2', parent: 'tail', pivot: [0, 35, -31] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 30, -32.6] },
];

/* ================================================================== */
/* Cheetah                                                            */
/* ================================================================== */

const CHEETAH = {
  S: 0.0132,
  K: 1.1,
  tawny: 0xe69d32,
  tawnyHi: 0xf6c566,
  tawnyLo: 0xb46921,
  cream: 0xf1e4c4,
  white: 0xfbf7ee,
  black: 0x17120e,
  blackHi: 0x2e241c,
  nose: 0x2c201c,
  eye: 0xc89224,
  eyeHi: 0xf2d276,
  tooth: 0xf3ecd8,
  mouth: 0x9a3a44,
  tongue: 0xcc6672,
  claw: 0x332c26,
  pad: 0x2e2622,
  ear: 0xe8c8a4,
};

/** Solid round spots: jittered cellular points, a few skipped so the pattern stays irregular. */
function spotAt(x, y, z, cell, r, seed) {
  const cx = fl(x / cell);
  const cy = fl(y / cell);
  const cz = fl(z / cell);
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const i = cx + a;
        const j = cy + b;
        const k = cz + c;
        if (hash3(i, j, k, seed) < 0.12) continue;
        const px = (i + 0.2 + hash3(i, j, k, seed + 1) * 0.6) * cell;
        const py = (j + 0.2 + hash3(i, j, k, seed + 2) * 0.6) * cell;
        const pz = (k + 0.2 + hash3(i, j, k, seed + 3) * 0.6) * cell;
        const rr = r * (0.7 + hash3(i, j, k, seed + 4) * 0.55);
        const dx = x - px;
        const dy = y - py;
        const dz = z - pz;
        if (dx * dx + dy * dy + dz * dz < rr * rr) return true;
      }
  return false;
}

function cheetahSculpt() {
  const C = CHEETAH;
  const tawny = (x, y, z, tone = 0.5) => {
    const s = streak(x, y, z, 70);
    let c = mix(C.tawnyLo, C.tawnyHi, clamp(tone * 0.7 + hc(x, y, z, 71) * 0.3, 0, 1));
    if (s > 0.9) c = shade(c, 0.9);
    else if (s < 0.05) c = mix(c, C.cream, 0.4);
    return jitter(c, 0.035, hv(x, y, z, 72));
  };
  const cream = (x, y, z, w = 0) => jitter(w ? C.white : C.cream, 0.03, hv(x, y, z, 73));
  const ink = (x, y, z) => jitter(hv(x, y, z, 74) < 0.15 ? C.blackHi : C.black, 0.2, hv(x, y, z, 75));

  function coat(x, y, z) {
    const tone = smooth2(x * 0.12 + z * 0.1, y * 0.14, 76);
    const belly = 34 + clamp((-z - 2) * 0.35, 0, 7) + (smooth2(z * 0.2, 1, 77) - 0.5) * 2;
    if (y < belly) return cream(x, y, z, y < belly - 3 ? 1 : 0);
    if (y < belly + 1.4 && hv(x, y, z, 78) < 0.5) return cream(x, y, z, 0);
    if (spotAt(x, y, z, 2.9, 0.95, 79)) return ink(x, y, z);
    // Warmer, darker along the spine; paler low on the flanks.
    return tawny(x, y, z, clamp(0.25 + tone * 0.5 + (y - belly) * 0.02 - (Math.abs(x) < 2.5 && y > 47 ? 0.25 : 0), 0, 1));
  }

  function legCoat(x, y, z, s, cx) {
    const inner = s * x < cx - 2;
    if (inner && y < 32) return cream(x, y, z, 0);
    if (y > 5 && spotAt(x, y, z, 2.3, 0.72, 80)) return ink(x, y, z);
    return tawny(x, y, z, 0.45 + smooth2(y * 0.2, z * 0.2, 81) * 0.3);
  }

  function headCoat(x, y, z) {
    const ax = Math.abs(x);
    if (z > 39 && y < 49.4) return cream(x, y, z, 1);
    if (y < 49 && ax > 3 && z > 31) return cream(x, y, z, 0);
    if (y > 53 && spotAt(x, y, z, 1.6, 0.48, 82)) return ink(x, y, z);
    return tawny(x, y, z, 0.5 + smooth2(x * 0.3, z * 0.3, 83) * 0.3);
  }

  function tailCoat(x, y, z) {
    // Spots near the root, then solid black rings and a white tip.
    if (z > -41) return spotAt(x, y, z, 2.6, 0.85, 84) ? ink(x, y, z) : y < 33 && hv(x, y, z, 85) < 0.4 ? cream(x, y, z, 0) : tawny(x, y, z, 0.5);
    if (z < -54.6) return cream(x, y, z, 1);
    const ring = (-z + 0.6) % 3.4;
    return ring < 1.4 ? ink(x, y, z) : y < 26 && hv(x, y, z, 86) < 0.6 ? cream(x, y, z, 1) : tawny(x, y, z, 0.6);
  }

  const R = new Rig(-14, 0, -62, 14, 64, 48, C.K);

  R.own('body');
  // Deep keel chest, very narrow waist, small high hips: built for the sprint.
  R.ell([0, 41, 12], [8, 11.4, 11.5], coat);
  R.ell([0, 45, 15], [8.8, 7.8, 8], coat);
  R.cap([0, 43.5, 4], [0, 44.5, -12], 7, 6.2, coat, [1, 1.05, 1]);
  R.ell([0, 44.5, -18], [7.2, 7.8, 8.6], coat);
  R.cap([0, 49.2, 15], [0, 48.8, -20], 3.6, 3.4, coat, [1.4, 1, 1]);
  for (const s of [-1, 1]) R.ell([s * 4.4, 41.5, -20], [3.8, 7.8, 7.2], coat); // thighs

  R.own('neck');
  R.cap([0, 46, 19], [0, 50.5, 28], 6.4, 5.2, coat);
  R.ell([0, 46, 23], [5, 5, 5], rough(coat, 0.4, 0.8, 87));
  rangerCollar(R, 48, 24, 6.1, 6.75, 2.65, 1.52, 0x124139, 0xe6b452, 0x25d8aa);
  // Short wiry mane down the nape.
  for (let k = 0; k < 10; k++) tuft(R, [0, 54.6 - k * 0.35, 26 - k * 1.1], [0, 0.85, -0.5], 1.5 + hv(k, 0, 0, 88) * 1.2, 0.7, (x, y, z) => tawny(x, y, z, 0.15));

  R.own('head');
  // Small round skull, flat face, short broad muzzle.
  R.ell([0, 51.6, 32.8], [5.6, 5, 5.4], headCoat);
  for (const s of [-1, 1]) R.ell([s * 3.6, 49.6, 35], [2.8, 2.8, 3.4], headCoat); // cheeks
  R.ell([0, 54, 34.6], [4.2, 2.2, 3.6], headCoat); // brow
  R.cap([0, 51.4, 36], [0, 49.8, 40.6], 3.4, 2.7, headCoat, [1, 0.9, 1]);
  R.ell([0, 48.8, 39.6], [2.9, 1.9, 2.6], headCoat);
  R.ell([0, 50.8, 41.6], [1.5, 1.05, 0.9], (x, y, z, t, u) => (u > 0.6 ? C.nose : shade(C.nose, 1.5)));
  for (const s of [-1, 1]) {
    R.stamp([s * 0.7, 50.5, 42.4], [0.45, 0.45, 0.6], () => 0x0a0706, true);
    R.cap([s * 1.5, 48, 40.4], [s * 1.6, 46.9, 40.6], 0.55, 0.22, () => C.tooth);
    // Whisker pads: rows of dark dots.
    for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) R.stamp([s * 2.4, 48.6 + k * 0.6, 39.6 + j * 0.9], [0.35, 0.3, 0.35], () => C.blackHi, true);
  }
  const eyeP = (R.eyeAt = eyesAt(R, [0, 52.6, 34], [0.5, 0.15, 0.85], [1.8, 1.3, 1.6], { rim: C.black, rimScale: 1.12, iris: C.eye, irisHi: C.eyeHi, pupil: C.black, pupilH: 0.45, pupilW: 0.22 }));
  // Black tear marks from the inner eye corner down the muzzle to the mouth corner,
  // and a white line under each eye.
  // Both are drawn as a chain of dabs projected onto the face surface, so they stay unbroken
  // over the cheek bulge.
  for (const p of eyeP) {
    const s = p[0] > 0 ? 1 : -1;
    const ax = Math.abs(p[0]);
    const line = (a, b, r, fn) => {
      for (let t = 0; t <= 1.001; t += 0.06) {
        const y = a[1] + (b[1] - a[1]) * t;
        const z = a[2] + (b[2] - a[2]) * t;
        const x = a[0] + (b[0] - a[0]) * t;
        const q = surf(R, [0, y, z - 2], [s * x, 0, 2]);
        R.stamp(q, [r, r, r], fn, true);
      }
    };
    line([ax - 0.6, p[1] - 0.9, p[2] + 0.4], [2.5, 47.6, 40.4], 0.75, ink);
    line([ax + 1.2, p[1] - 1.5, p[2] - 0.8], [ax - 0.2, p[1] - 1.6, p[2] + 0.1], 0.45, () => C.white);
  }

  for (const s of [-1, 1]) {
    R.own(s > 0 ? 'earL' : 'earR');
    // Small round ears set wide: black backs with a tawny centre, pale fur inside.
    R.ell([s * 3.9, 56, 31], [2, 2, 0.85], (x, y, z, t, u) => {
      if (z > 31.1 && u < 0.72) return cream(x, y, z, u < 0.4 ? 0 : 1);
      if (z <= 31.1 && u < 0.45) return tawny(x, y, z, 0.3);
      return ink(x, y, z);
    });
  }

  R.own('jaw');
  R.cap([0, 48, 34.2], [0, 47.2, 40], 2.6, 1.8, (x, y, z) => cream(x, y, z, 1), [1, 0.65, 1]);
  for (const s of [-1, 1]) R.cap([s * 1.25, 48, 39], [s * 1.3, 49, 39.2], 0.45, 0.2, () => C.tooth);
  R.paint((x, y, z, c, id, gx, gy, gz) => (id === 'jaw' && c !== C.tooth && !R.has(gx, gy + 1, gz) ? (Math.abs(x) < 0.9 ? C.tongue : C.mouth) : null));

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    const lx = s * 5.4;
    R.own('legF' + nm);
    R.cap([lx, 41, 15.5], [lx, 25, 13], 4.6, 3.1, (x, y, z) => legCoat(x, y, z, s, 5.4));
    R.own('lowF' + nm);
    R.cap([lx, 25, 13], [lx, 4, 14.6], 2.8, 2.1, (x, y, z) => legCoat(x, y, z, s, 5.4));
    catPaw(R, lx, 16, cream, C);
    R.own('legB' + nm);
    R.cap([s * 5.4, 43, -20], [s * 5.8, 27, -13], 5.8, 3.2, (x, y, z) => legCoat(x, y, z, s, 5.6), [0.85, 1, 1]);
    R.own('lowB' + nm);
    R.cap([s * 5.8, 27, -13], [s * 5.4, 12, -23.6], 3, 2.2, (x, y, z) => legCoat(x, y, z, s, 5.6));
    R.cap([s * 5.4, 12, -23.6], [s * 5.4, 3.6, -21.6], 2.2, 2.1, (x, y, z) => legCoat(x, y, z, s, 5.6));
    catPaw(R, s * 5.4, -19.8, cream, C);
  }

  // Long tail: low, then curling up at the white tip.
  R.own('tail');
  R.cap([0, 45, -25], [0, 37.5, -35], 2.6, 2.4, tailCoat);
  R.own('tail2');
  R.cap([0, 37.5, -35], [0, 28.5, -43], 2.4, 2.3, tailCoat);
  R.own('tail3');
  R.cap([0, 28.5, -43], [0, 24.4, -50.4], 2.3, 2.2, tailCoat);
  R.cap([0, 24.4, -50.4], [0, 25.8, -56.4], 2.2, 1.6, tailCoat);
  R.ell([0, 26, -57], [1.8, 1.8, 1.6], rough((x, y, z) => cream(x, y, z, 1), 0.4, 0.8, 90));

  R.paint((x, y, z, c, id, gx, gy, gz) => (id === 'body' && !R.has(gx, gy + 1, gz) && hv(x, y, z, 91) < 0.1 ? shade(c, 1.1) : null));
  return R;
}

function catPaw(R, lx, pz, cream, C) {
  R.ell([lx, 1.8, pz], [2.3, 1.8, 2.9], (x, y, z, t, u) => cream(x, y, z, u > 0.8 ? 0 : 1));
  for (let k = 0; k < 4; k++) {
    const tx = lx + (k - 1.5) * 1.05;
    const tz = pz + 2.1 - Math.abs(k - 1.5) * 0.5;
    R.ell([tx, 1.2, tz], [0.6, 1.05, 0.95], (x, y, z) => cream(x, y, z, 1));
    // Cheetah claws never fully retract: show the tips.
    R.cap([tx, 0.9, tz + 0.8], [tx, 0.4, tz + 1.6], 0.4, 0.2, () => C.claw);
  }
  R.box(lx - 1.6, 0, pz - 1.6, lx + 1.6, 0.5, pz + 1.8, () => C.pad);
}

const CHEETAH_SPEC = [
  { id: 'body', parent: null, pivot: [0, 43, 0] },
  { id: 'neck', parent: 'body', pivot: [0, 46, 19] },
  { id: 'head', parent: 'neck', pivot: [0, 50.5, 29] },
  { id: 'jaw', parent: 'head', pivot: [0, 48, 34.2] },
  { id: 'earL', parent: 'head', pivot: [3.8, 54.4, 31] },
  { id: 'earR', parent: 'head', pivot: [-3.8, 54.4, 31] },
  { id: 'legFL', parent: 'body', pivot: [5.4, 41, 15.5] },
  { id: 'lowFL', parent: 'legFL', pivot: [5.4, 25, 13] },
  { id: 'legFR', parent: 'body', pivot: [-5.4, 41, 15.5] },
  { id: 'lowFR', parent: 'legFR', pivot: [-5.4, 25, 13] },
  { id: 'legBL', parent: 'body', pivot: [5.4, 43, -20] },
  { id: 'lowBL', parent: 'legBL', pivot: [5.8, 27, -13] },
  { id: 'legBR', parent: 'body', pivot: [-5.4, 43, -20] },
  { id: 'lowBR', parent: 'legBR', pivot: [-5.8, 27, -13] },
  { id: 'tail', parent: 'body', pivot: [0, 45, -25] },
  { id: 'tail2', parent: 'tail', pivot: [0, 37.5, -35] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 28.5, -43] },
];

/* ================================================================== */
/* Build + animate                                                    */
/* ================================================================== */

const DEFS = {
  wolf: { sculpt: wolfSculpt, spec: WOLF_SPEC, S: WOLF.S, gait: 1, tailRest: 0.15 },
  boar: { sculpt: boarSculpt, spec: BOAR_SPEC, S: BOAR.S, gait: 1.25, tailRest: 0 },
  cheetah: { sculpt: cheetahSculpt, spec: CHEETAH_SPEC, S: CHEETAH.S, gait: 0.85, tailRest: 0 },
};

const kinds = {};
let sharedMat = null;

function kindOf(name) {
  const def = DEFS[name];
  if (!def) throw new Error(`unknown pet kind: ${name}`);
  if (!kinds[name]) {
    const rig = def.sculpt();
    kinds[name] = makeKind(rig, def.spec, def.S);
    kinds[name].eyeAt = rig.eyeAt || [];
  }
  return kinds[name];
}

/**
 * Builds a pet. Returns { root, parts, kind, tris, rest } where root is a THREE.Group standing on
 * y = 0 facing +z, and parts holds the joints: body, neck, head, jaw, earL, earR, ears, tail,
 * tail2, tail3, tailSegs, legFL, legFR, legBL, legBR (hip / shoulder pivots), lowFL..lowBR
 * (elbow / knee pivots) and legs (the four { up, low } pairs, front first).
 * opts: { scale = 1, material } — material defaults to one shared vertex-coloured toon material.
 */
export function buildPetModel(kind, opts = {}) {
  const k = kindOf(kind);
  if (!sharedMat) sharedMat = toonMaterial({ vertexColors: true });
  const { root, groups: g } = instantiate(k, opts.material || sharedMat);
  root.name = `pet-${kind}`;
  if (opts.scale) root.scale.setScalar(opts.scale);
  const parts = {
    body: g.body,
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    earL: g.earL,
    earR: g.earR,
    ears: [g.earL, g.earR],
    tail: g.tail,
    tail2: g.tail2,
    tail3: g.tail3,
    tailSegs: [g.tail, g.tail2, g.tail3],
    legFL: g.legFL,
    legFR: g.legFR,
    legBL: g.legBL,
    legBR: g.legBR,
    lowFL: g.lowFL,
    lowFR: g.lowFR,
    lowBL: g.lowBL,
    lowBR: g.lowBR,
    legs: [
      { up: g.legFL, low: g.lowFL, front: true, phase: 0 },
      { up: g.legFR, low: g.lowFR, front: true, phase: Math.PI },
      { up: g.legBL, low: g.lowBL, front: false, phase: Math.PI },
      { up: g.legBR, low: g.lowBR, front: false, phase: 0 },
    ],
  };
  const rest = { bodyY: g.body.position.y, bodyZ: g.body.position.z, neckX: 0 };
  // Eye centres in the head joint's own space, for effects that ride on the eyes.
  const hp = k.spec.find((p) => p.id === 'head').pivot;
  const eyes = k.eyeAt.map((e) => new THREE.Vector3((e[0] - hp[0]) * k.size, (e[1] - hp[1]) * k.size, (e[2] - hp[2]) * k.size));
  return { root, parts, kind, tris: k.tris, rest, eyes };
}

/** How fast a pet's legs cycle (radians a second) at a pace (0 idle .. 1 trot .. 1.6 run). */
export function petStrideRate(kind, speed) {
  const def = DEFS[kind] || DEFS.wolf;
  return (5.5 + Math.max(0, speed) * 6) / def.gait;
}

/** The stride run so far, moved on by dt at a pace, kept within one turn. */
export function petStride(phase, kind, speed, dt) {
  const TAU = Math.PI * 2;
  const next = (Number(phase) || 0) + petStrideRate(kind, speed) * Math.max(0, dt);
  return ((next % TAU) + TAU) % TAU;
}

// At a sprint, stagger the two leading legs into a gathered / extended gallop.
// Prints and joint poses must use the same offset even on a remote player's pet.
export function petLegPhase(kind, speed, leg) {
  const lead = kind === 'cheetah' ? 2.55 : kind === 'boar' ? 1.25 : 2.1;
  const run = clamp((speed - 1) / 0.55, 0, 1);
  return leg.phase + (leg.front ? -1 : 1) * (leg.phase === Math.PI ? 1 : -1) * run * lead * 0.5;
}

/**
 * Poses a pet at time t (seconds).
 *  speed  0 idle .. 1 trot .. 1.5+ run: scales leg swing, stride rate and body bob.
 *  attack 0..1: lunges the body and head forward and opens the jaw.
 *  lift is height above terrain in metres. Turn is signed, landing fades from 1 to 0.
 * Idle motion (breathing, tail sway, head look, ear flicks) always runs, damped while moving.
 */
export function animatePet(model, t, { speed = 0, attack = 0, phase = null, pouncing = false, lift: elevation = 1, turn = 0, landing = 0 } = {}) {
  const p = model.parts;
  const def = DEFS[model.kind] || DEFS.wolf;
  const rest = model.rest;
  const sp = Math.max(0, speed);
  const move = clamp(sp, 0, 1);
  const still = 1 - move;
  const atk = clamp(attack, 0, 1);
  const cat = model.kind === 'cheetah';
  const boar = model.kind === 'boar';
  const air = pouncing && !boar ? clamp(elevation / (cat ? 0.36 : 0.66), 0, 1) : 0;
  const charge = pouncing && boar ? 1 : 0;
  const land = clamp(landing, 0, 1);
  const bank = clamp(turn, -1, 1) * move;
  const run = clamp((sp - 1) / 0.55, 0, 1);
  const reach = (cat ? 1.08 : 0.82) * air;
  const seed = model.kind.length * 1.7;

  // Stride: quicker and longer as speed rises; diagonal pairs move together (trot). `phase`, when given, is the stride
  // already run (petStride): a pet out in the world steps by it, so its owner's screen and every other step alike.
  const ph = Number.isFinite(phase) ? phase : t * petStrideRate(model.kind, sp);
  const amp = clamp(sp, 0, 1.6) * 0.55;
  for (const leg of p.legs) {
    const a = ph + petLegPhase(model.kind, sp, leg);
    const swing = Math.sin(a) * amp;
    // Lift the lower leg while the foot travels forward.
    const flex = Math.max(0, Math.cos(a)) * amp * 1.1;
    const step = swing * (leg.front ? 0.9 : 1) * (boar ? 0.84 : 1);
    const brace = leg.front ? -0.27 : 0.32;
    const hip = -step + brace * (atk + land * 0.45);
    const knee = flex * (leg.front ? 0.9 : 0.7) + (leg.front ? 0.36 : -0.34) * land;
    leg.up.rotation.x = hip * (1 - air) + (leg.front ? -reach : reach) + air * 0.12 * Math.sin(a);
    leg.low.rotation.x = knee * (1 - air) + air * (leg.front ? 0.16 : -0.4);
  }

  // Body: breathing and bob.
  const breath = Math.sin(t * 2.1 + seed);
  const cycle = Math.sin(ph * 2 + 0.3);
  const bound = -Math.cos(ph) * run * (cat ? 0.05 : 0.026);
  const bob = (cycle * 0.019 * (1 - run) + bound) * move * (1 - air);
  p.body.position.y = rest.bodyY + breath * 0.004 * still + bob - land * 0.055 - charge * 0.032;
  p.body.position.z = rest.bodyZ + atk * (cat ? 0.2 : boar ? 0.13 : 0.17) - land * 0.035;
  const stretch = cat ? 0.075 * air + 0.04 * Math.sin(ph) * run * (1 - air) : 0;
  p.body.scale.set(1 + breath * 0.012 * still, 1 + breath * 0.008 * still - stretch * 0.4, 1 + stretch);
  p.body.rotation.x = bob * 1.6 - atk * (boar ? 0.16 : 0.07) + land * 0.08 + charge * 0.075;
  p.body.rotation.z = Math.sin(ph) * 0.025 * move * (1 - air) - bank * (cat ? 0.23 : 0.14);

  // Head: slow look-around at rest, steady while running, lunges on attack.
  const look = (Math.sin(t * 0.37 + seed) * 0.6 + Math.sin(t * 0.83 + seed * 2) * 0.4) * 0.45 * still * (1 - atk);
  p.neck.rotation.y = look * 0.4 + bank * 0.18;
  p.neck.rotation.x = -bob * 1.2 + charge * 0.23 + air * 0.13 - (boar ? 0.23 : 0.04) * atk;
  p.head.rotation.y = look * 0.6 + bank * 0.13;
  p.head.rotation.x = Math.sin(t * 0.5 + seed) * 0.06 * still + move * 0.08 - charge * 0.14 - atk * (boar ? 0.16 : 0.1) + land * 0.16;
  p.head.rotation.z = Math.sin(t * 0.29 + seed) * 0.06 * still;
  p.jaw.rotation.x = atk * (boar ? 0.54 : cat ? 0.68 : 0.69) + (sp > 1.1 ? 0.12 * (1 - atk) : 0) + Math.max(0, Math.sin(t * 0.9)) * 0.02 * still;

  // Ears: occasional quick flicks; laid back when running or attacking.
  const flick = (o) => Math.pow(Math.max(0, Math.sin(t * 1.3 + o)), 24);
  const back = move * 0.25 + atk * 0.5 + air * 0.25 + charge * 0.35;
  p.earL.rotation.x = -back - flick(seed) * 0.35;
  p.earR.rotation.x = -back - flick(seed + 2.1) * 0.35;
  p.earL.rotation.z = -flick(seed) * 0.25;
  p.earR.rotation.z = flick(seed + 2.1) * 0.25;

  // Tail: lazy sway at rest, streaming behind and counter-swinging when moving.
  const sway = Math.sin(t * 1.6 + seed) * 0.35 * still + Math.sin(ph - 0.6) * 0.15 * move;
  const lift = def.tailRest + move * 0.35 + atk * 0.3;
  p.tail.rotation.y = sway - bank * (cat ? 0.45 : 0.23);
  p.tail.rotation.x = lift;
  p.tail2.rotation.y = sway * 0.8 - bank * 0.23 + Math.sin(ph - 1.2) * 0.085 * move;
  p.tail2.rotation.x = lift * 0.4;
  p.tail3.rotation.y = sway * 0.6 + Math.sin(t * 3.1) * 0.05;
  p.tail3.rotation.x = lift * 0.2 + Math.sin(ph - 1.8) * 0.13 * move;
}
