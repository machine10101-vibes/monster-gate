import * as THREE from 'three';
import { hash3, jitter, mix, shade, clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { RAPTOR as C } from '../data/beasts.js';
import { instantiate, smooth2 } from './beastKit.js';
import { LeanRig, makeLeanKind } from './leanKit.js';

/**
 * Battle Raptor, after the voxel-mosaic reference: an olive and khaki camouflage hide blotched
 * with tan and brown, grey stone-like armour plates down the crown, neck, back, thighs and
 * shins, upright grey spikes along the head crest and spine, dark red X-shaped scars on the
 * face, flanks and limbs, a pale tan underside, an amber eye in a dark socket, open jaws with
 * a pink tongue and ivory teeth, long three-fingered arms with dark claws, sickle toe claws
 * and a long tail fading to tan.
 *
 * Design unit = RAPTOR_UNIT world units; the rig, its pivots and RAPTOR_LEG are written in
 * design units and have not moved. The body is carved at K voxels per unit and its hide is
 * laid in tiles TILE voxels wide. +z forward, +y up, x > 0 is the raptor's left.
 *
 * K: the first model was carved at 0.75. A pack of seven is alive at once and a raptor is
 * drawn at its design size, so it is carved at 1.125 (half as fine again, about 109k triangles
 * each) rather than doubled: K = 1.5 with TILE = 2 doubles it for about 158k each, K = 1 costs
 * about 89k. Nothing else needs to change with K.
 */
const K = 1.125;
const TILE = 1;
const TK = K / TILE;
const sn = (v) => (Math.floor(v * TK) + 0.5) / TK; // centre of the tile a point falls in
const h = (x, y, z, s = 0) => hash3(Math.floor(x * TK), Math.floor(y * TK), Math.floor(z * TK), s);
const HS = 1.22;
const HC = [0, 52, 34];
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];

/** Shades the shared palette does not carry. */
const D = {
  khaki: 0x7d7a48,
  khakiLo: 0x66663a,
  brownHi: 0x6e5438,
  seam: 0x34363a,
  gum: 0x7a2c3a,
  throat: 0x3a1218,
  eyeRim: 0xb85c0a,
};

const OLIVES = [C.olive, C.olive, C.oliveHi, C.oliveLo, C.olive, C.oliveHi, D.khakiLo];
const KHAKIS = [D.khaki, D.khakiLo, D.khaki, C.tanLo];
const TANS = [C.tan, C.tanHi, C.tan, C.tanLo];
const BROWNS = [C.brown, D.brownHi, C.brown, C.tanLo];
const DARKS = [C.oliveLo, 0x2f3a22, C.oliveLo];
const GREYS = [C.grey, C.greyHi, C.greyLo, C.grey, C.greyHi];
const BELLIES = [C.belly, C.tanHi, C.belly, C.tan];

/** One mosaic tile: a palette pick and a small jitter, constant over the tile. */
const tile = (x, y, z, pal, amt = 0.1, s = 1) => jitter(pick(pal, h(x, y, z, s)), amt, h(x, y, z, s + 40));

/** Camouflage: olive ground broken by blotches of tan, khaki, brown and dark olive. `patch` is how rare tan is. */
function hide(x, y, z, patch = 0.62) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const n = (h(X, Y, Z, 9) - 0.5) * 0.16;
  const p = smooth2(X * 0.17 + Z * 0.1, Y * 0.2 + Z * 0.06, 5) + n;
  if (p > patch) return tile(X, Y, Z, TANS, 0.1, 3);
  if (p > patch - 0.09) return tile(X, Y, Z, KHAKIS, 0.1, 3);
  const q = smooth2(X * 0.13 - Z * 0.08 + 9, Y * 0.16 + Z * 0.11, 15) + n;
  if (q > 0.7) return tile(X, Y, Z, BROWNS, 0.1, 13);
  if (q < 0.22) return tile(X, Y, Z, DARKS, 0.1, 14);
  return tile(X, Y, Z, OLIVES, 0.12, 2);
}

/**
 * Stone armour: grey slabs a few units long laid in staggered courses, each slab one shade of
 * grey with a dark seam round it. `a` runs along the plates, `b` across them.
 */
function plate(x, y, z, a, b, len = 4.6, wid = 3.4) {
  const row = Math.floor(b / wid);
  const u = a / len + (row & 1) * 0.5;
  const cell = Math.floor(u);
  const fu = u - cell;
  const fb = b / wid - row;
  if (fu < 0.5 / (len * K) * TILE || fb < 0.5 / (wid * K) * TILE) return jitter(D.seam, 0.1, h(x, y, z, 27));
  const r = hash3(cell, row, 3, 26);
  return jitter(pick(GREYS, r), 0.05, hash3(cell, row, 5, 28));
}

function torsoCoat(x, y, z) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const v = (Y - 43) / 12.5;
  const edge = (h(X, Y, Z, 11) - 0.5) * 0.3;
  if (v + edge > 0.62) return plate(X, Y, Z, Z, Math.abs(X) + 1.7);
  if (v + edge * 0.6 < -0.58 || (Z > 20 && v < -0.2 && Math.abs(X) < 6.5)) {
    const rib = (((Z + 40) % 4) + 4) % 4 < 1.34 ? 0.88 : 1;
    return shade(tile(X, Y, Z, BELLIES, 0.07, 5), rib);
  }
  // loose plates scattered down the shoulder and flank
  if (v + edge > 0.28 && h(X, Y, Z, 16) < 0.3) return tile(X, Y, Z, GREYS, 0.08, 4);
  return hide(x, y, z, 0.74);
}

function limbCoat(x, y, z, grey = false, tanBias = 0.5) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  if (grey && h(X, Y, Z, 21) < 0.5) return tile(X, Y, Z, GREYS, 0.1, 6);
  return hide(x, y, z, tanBias);
}

function headCoat(x, y, z) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const ax = Math.abs(X);
  if (Y < 52 && Z > 44) return tile(X, Y, Z, BELLIES, 0.08, 7);
  if (Y < 51.5) return h(X, Y, Z, 19) < 0.7 ? tile(X, Y, Z, TANS, 0.1, 8) : hide(x, y, z, 0.6);
  if (Y > 63.2 && Z < 57 && ax < 5.4) return plate(X, Y, Z, Z, ax + 1.3, 3.6, 2.7);
  if (Z > 60 && Y < 55) return hide(x, y, z, 0.72);
  return hide(x, y, z, 0.86);
}

function tailCoat(x, y, z, cy, r, fade = 0) {
  const X = sn(x);
  const Y = sn(y);
  const Z = sn(z);
  const v = (Y - cy) / r;
  if (v > 0.5 + (h(X, Y, Z, 12) - 0.5) * 0.3) return plate(X, Y, Z, Z, Math.abs(X) + 1.2, 4, 2.6);
  if (v < -0.4) return tile(X, Y, Z, BELLIES, 0.08, 5);
  return hide(x, y, z, 0.72 - fade * 0.5);
}

function spike(R, base, dir, len, r0) {
  const tip = [base[0] + dir[0] * len, base[1] + dir[1] * len, base[2] + dir[2] * len];
  R.cap([base[0] - dir[0] * 1.5, base[1] - dir[1] * 1.5, base[2] - dir[2] * 1.5], tip, r0, 0.35, (x, y, z, t) => {
    // weathered stone: dark at the root, a pale chipped edge up the front
    const c = mix(C.greyLo, C.greyHi, clamp(t * 0.85 + (z > base[2] + dir[2] * len * t ? 0.18 : -0.05), 0, 1));
    return jitter(c, 0.07, h(x, y, z, 32));
  });
}

function claw(R, base, dir, len, r0) {
  const pts = [base];
  const steps = [
    [0.4, 0],
    [0.34, -0.5],
    [0.28, -1.1],
  ];
  let cur = base;
  for (const [f, drop] of steps) {
    cur = [cur[0] + dir[0] * len * f, cur[1] + (dir[1] + drop) * len * f, cur[2] + dir[2] * len * f * (drop < -1 ? 0.5 : 1)];
    pts.push(cur);
  }
  const radii = [r0, r0 * 0.82, r0 * 0.58, 0.25];
  for (let i = 0; i < 3; i++) {
    R.cap(pts[i], pts[i + 1], radii[i], radii[i + 1], (x, y, z, t) => {
      const top = y > (pts[i][1] + pts[i + 1][1]) / 2 ? 0.22 : 0;
      return jitter(mix(C.claw, C.clawTip, clamp((i + t) / 3 * 0.8 + top, 0, 1)), 0.07, h(x, y, z, 34));
    });
  }
}

function tooth(R, base, tip, r0) {
  R.cap(base, tip, r0, 0.2, (x, y, z, t) => (t < 0.15 ? mix(D.gum, C.toothLo, t / 0.15) : mix(C.toothLo, C.tooth, clamp(t * 1.5, 0, 1))));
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

/** Raked scars drawn on exposed voxels that face along +-x: [side, [z0, y0], [z1, y1], width]. */
function scars(R, list) {
  const segs = list.map(([side, a, b, w = 0.9]) => {
    const dz = b[0] - a[0];
    const dy = b[1] - a[1];
    return { side, z0: a[0], y0: a[1], dz, dy, L2: dz * dz + dy * dy, w, lo: Math.min(a[0], b[0]) - w, hi: Math.max(a[0], b[0]) + w };
  });
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    const side = x > 0 ? 1 : -1;
    if (R.has(gx + side, gy, gz)) return null;
    let best = 9;
    for (const g of segs) {
      if (g.side !== side || z < g.lo || z > g.hi) continue;
      const t = clamp(((z - g.z0) * g.dz + (y - g.y0) * g.dy) / g.L2, 0, 1);
      const d = Math.hypot(z - (g.z0 + g.dz * t), y - (g.y0 + g.dy * t)) / (g.w * (1 - Math.abs(t - 0.5) * 0.9));
      if (d < best) best = d;
    }
    if (best > 1) return null;
    return best < 0.5 ? jitter(C.scarDeep, 0.1, h(x, y, z, 36)) : jitter(C.scar, 0.12, h(x, y, z, 37));
  });
}

/** An X of two crossed scars centred at (z, y). */
const cross = (side, z, y, r, w = 0.8, tilt = 0) => {
  const a = 0.9 + tilt;
  const b = -0.75 + tilt;
  return [
    [side, [z - Math.cos(a) * r, y - Math.sin(a) * r], [z + Math.cos(a) * r, y + Math.sin(a) * r], w],
    [side, [z - Math.cos(b) * r * 0.9, y - Math.sin(b) * r * 0.9], [z + Math.cos(b) * r * 0.9, y + Math.sin(b) * r * 0.9], w * 0.85],
  ];
};

function sculpt() {
  const R = new LeanRig(-34, 0, -92, 34, 80, 78, K);

  R.own('torso');
  R.ell([0, 43, 12], [12.4, 13.8, 15.5], torsoCoat);
  R.ell([0, 43.5, -5], [12, 13.2, 14], torsoCoat);
  R.ell([0, 43, -19], [12.6, 13.2, 12], torsoCoat);
  for (const s of [-1, 1]) {
    R.ell([s * 8.2, 47.5, 12.5], [4.8, 6.5, 8.5], torsoCoat);
    R.ell([s * 8.6, 41, -14], [5, 8, 9], torsoCoat);
  }

  R.own('neck');
  R.cap([0, 47, 24], [0, 53, 36.5], 10, 8.8, (x, y, z) => {
    const X = sn(x);
    const Y = sn(y);
    const Z = sn(z);
    const up = Y - (47 + (Z - 24) * 0.48);
    if (up < -3.4 + (h(X, Y, Z, 11) - 0.5) * 1.2) return tile(X, Y, Z, BELLIES, 0.08, 5);
    if (up > 6 + (h(X, Y, Z, 11) - 0.5) * 1.4) return plate(X, Y, Z, Z, Math.abs(X) + 1.5, 4, 3);
    return hide(x, y, z, 0.74);
  }, [0.9, 1, 1]);

  R.scaled(HS, HC, () => {
    R.own('head');
    R.ell([0, 57.5, 45], [9.4, 8.4, 11], headCoat);
    R.cap([0, 57.8, 50], [0, 56.4, 68.5], 7.4, 5.6, headCoat, [0.86, 0.82, 1]);
    R.ell([0, 56.2, 69], [4.8, 4.6, 2.8], headCoat);
    for (const s of [-1, 1]) {
      R.ell([s * 6.6, 62.8, 50], [3.4, 2.3, 6.6], (x, y, z) => (h(x, y, z, 13) < 0.45 ? tile(sn(x), sn(y), sn(z), GREYS, 0.1, 9) : hide(x, y, z, 0.45)));
      R.ell([s * 8.4, 53, 43], [2.8, 5.2, 8.6], (x, y, z) => (h(x, y, z, 14) < 0.7 ? hide(x, y, z, 0.62) : tile(sn(x), sn(y), sn(z), TANS, 0.1, 8)));
      R.ell([s * 4.6, 53.2, 58], [2.2, 1.7, 8], (x, y, z) => tile(sn(x), sn(y), sn(z), TANS, 0.1, 8));
    }
    // the roof of the mouth
    R.ell([0, 52.6, 56], [3.9, 1, 12], (x, y, z) => jitter(z < 47 ? D.throat : h(x, y, z, 81) < 0.5 ? C.pink : D.gum, 0.07, h(x, y, z, 82)));

    R.own('jaw');
    R.cap([0, 49.8, 41], [0, 48.4, 66], 5.6, 4.3, (x, y, z, t) => {
      const hw = (5.6 - 1.3 * t) * 0.92;
      if (y > 49.6 && Math.abs(x) < hw - 0.6) return jitter(Math.abs(x) > hw - 1.7 ? D.gum : C.pink, 0.06, h(x, y, z, 83));
      const X = sn(x);
      const Y = sn(y);
      const Z = sn(z);
      return tile(X, Y, Z, Y < 47 ? BELLIES : TANS, 0.08, 7);
    }, [0.92, 0.5, 1]);
    R.ell([0, 48, 67.2], [3.6, 2.5, 2.4], (x, y, z) => tile(sn(x), sn(y), sn(z), BELLIES, 0.08, 7));
    for (const s of [-1, 1]) R.ell([s * 5.2, 49.5, 43], [2.7, 3.8, 5.4], (x, y, z) => hide(x, y, z, 0.5));
    for (let i = 0; i < 7; i++) {
      const z = 51 + i * 2.6;
      for (const s of [-1, 1]) tooth(R, [s * (4.3 - i * 0.12), 49.6, z], [s * (4.2 - i * 0.12), 49.6 + (i === 4 ? 5.6 : 3.6 + (i % 2)), z + 0.5], i === 4 ? 1.1 : 0.85);
    }
    for (let i = 0; i < 3; i++) tooth(R, [-1.6 + i * 1.6, 49.4, 68.2], [-1.6 + i * 1.6, 53, 68.4], 0.9);
    // the tongue: a pink slab with a dark groove
    R.cap([0, 51, 44], [0, 50.5, 62], 0.95, 0.7, (x, y, z, t) => (Math.abs(x) < 0.3 && t < 0.85 ? jitter(C.pink, 0.06, h(x, y, z, 38)) : jitter(mix(C.pinkHi, 0xe58a9c, t * 0.6), 0.06, h(x, y, z, 38))), [2.3, 0.9, 1]);

    R.own('head');
    for (let i = 0; i < 7; i++) {
      const z = 53 + i * 2.6;
      const ww = 5.1 - i * 0.08;
      for (const s of [-1, 1]) {
        const big = i === 0 || i === 3;
        tooth(R, [s * ww, 52.4, z], [s * (ww - 0.25), 52.2 - (big ? 6.6 : 4.4 + (i % 2)), z + 0.7], big ? 1.2 : 0.9);
      }
    }
    for (let i = 0; i < 4; i++) tooth(R, [-2.2 + i * 1.5, 52.4, 69.6], [-2.2 + i * 1.5, 47.6, 70.1], 1);
    for (const s of [-1, 1]) {
      // a dark socket with war-paint streaks raked back from it, an ember rim, the amber eye and its pupil
      const ex = sideX(R, 59.2, 50.2, s);
      R.stamp([ex, 59.2, 50], [4, 3.8, 4.4], (x, y, z) => jitter(C.dark, 0.3, h(x, y, z, 39)), true);
      R.stamp([ex, 60.6, 45.2], [3.4, 0.9, 4], (x, y, z) => jitter(C.dark, 0.3, h(x, y, z, 39)), true);
      R.stamp([ex, 56.8, 46.4], [3.4, 0.8, 3.2], (x, y, z) => jitter(C.dark, 0.3, h(x, y, z, 39)), true);
      R.stamp([ex, 59.2, 50.1], [2.8, 2.7, 2.9], () => D.eyeRim, true, false);
      R.ell([ex - s * 0.5, 59.2, 50.2], [1.2, 2, 2.1], (x, y, z, t, u) => (u > 0.7 ? C.eye : C.eyeHi), true);
      R.stamp([ex + s * 0.3, 59.2, 50.3], [1.3, 1.1, 0.95], () => C.dark, true, false);
      R.stamp([s * 3.2, 60.4, 70.4], [1.3, 1.1, 1.3], () => C.dark, true);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) spike(R, [s * (3.6 + i * 0.4), 66.4 - i * 0.2, 54 - i * 3.4], [s * 0.3, 0.85, -0.45], 4.4 - i * 0.35, 1.7);
    }
  });

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    R.own('aU' + nm);
    R.cap([s * 10.4, 46, 14], [s * 14.6, 36, 8.5], 6.8, 5.6, (x, y, z) => limbCoat(x, y, z, false, 0.72));
    R.own('aF' + nm);
    R.cap([s * 14.6, 36, 8.5], [s * 13.2, 26, 21.5], 5.6, 4.1, (x, y, z) => limbCoat(x, y, z, true, 0.6));
    R.own('aH' + nm);
    R.ell([s * 13.2, 22.5, 24.5], [5, 3.8, 5.8], (x, y, z) => hide(x, y, z, 0.52));
    for (let f = -1; f <= 1; f++) {
      const fx = s * (13.2 + f * 3.6);
      R.cap([fx * 1, 22.6, 25.5], [fx + s * f * 0.8, 18, 33], 2.3, 1.7, (x, y, z) => hide(x, y, z, 0.5));
      R.ell([fx + s * f * 0.4, 20.6, 29.4], [2.2, 1.8, 2], (x, y, z) => hide(x, y, z, 0.5)); // knuckle
      claw(R, [fx + s * f * 0.8, 18, 33], [s * f * 0.12, -0.4, 0.9], 10, 1.25);
    }
  }

  for (const s of [-1, 1]) {
    const nm = s > 0 ? 'L' : 'R';
    R.own('tU' + nm);
    // thigh: slabs of armour bolted over the outside of the haunch
    R.cap([s * 11, 39, -18], [s * 12.6, 29, -4], 11.4, 7, (x, y, z) => {
      const X = sn(x);
      const Y = sn(y);
      const Z = sn(z);
      if (s * X > 15 && Y > 29 && Y < 46 && smooth2(Z * 0.16 + 3, Y * 0.16, 44) > 0.42) return plate(X, Y, Z, Y, Z + 40, 5, 4.2);
      return limbCoat(x, y, z, false, 0.72);
    });
    R.own('tS' + nm);
    R.cap([s * 12.6, 29, -4], [s * 11, 14, -19], 6.6, 3.9, (x, y, z) => limbCoat(x, y, z, false, 0.62));
    R.own('tM' + nm);
    // grey scutes down the front of the shank
    R.cap([s * 11, 14, -19], [s * 10.6, 4.2, -10.5], 3.9, 3.6, (x, y, z, t) => {
      const X = sn(x);
      const Y = sn(y);
      const Z = sn(z);
      if (Z > -19 + t * 8.5 + 1.2) return plate(X, Y, Z, Y, X + 30, 3.2, 3);
      return hide(x, y, z, 0.55);
    });
    R.own('tF' + nm);
    R.ell([s * 10.6, 3.4, -9], [4.8, 3, 4.6], (x, y, z) => hide(x, y, z, 0.5));
    for (let f = -1; f <= 1; f++) {
      const fx = s * 10.6 + f * 4.4;
      const len = f === 0 ? 15 : 12;
      R.cap([s * 10.6 + f * 1.2, 3.8, -8], [fx + f * 1.4, 2.4, -8 + len], 2.6, 1.9, (x, y, z) => {
        const X = sn(x);
        const Y = sn(y);
        const Z = sn(z);
        return Y > 3.2 && (((Z + 40) % 4) + 4) % 4 < 1.34 ? tile(X, Y, Z, GREYS, 0.1, 6) : hide(x, y, z, 0.5);
      });
      claw(R, [fx + f * 1.4, 2.4, -8 + len], [f * 0.08, -0.3, 0.9], f === 0 ? 10 : 8.6, 1.55);
    }
    // the sickle claw, cocked up off the ground on the inner toe
    claw(R, [s * 6.2, 4, -9], [s * 0.05, -0.1, 0.5], 7, 1.5);
    R.cap([s * 12.4, 6, -14], [s * 6.8, 9, -8], 1.4, 1.1, () => C.claw);
  }

  R.own('tail1');
  R.cap([0, 45, -26], [0, 43.5, -46], 9.2, 6.6, (x, y, z, t) => tailCoat(x, y, z, 45 - t * 1.5, (9.2 - t * 2.6) * 0.92, 0), [0.88, 0.92, 1]);
  R.own('tail2');
  R.cap([0, 43.5, -46], [0, 43.5, -63], 6.6, 4.4, (x, y, z, t) => tailCoat(x, y, z, 43.5, (6.6 - t * 2.2) * 0.92, 0.25 + t * 0.35), [0.88, 0.92, 1]);
  R.own('tail3');
  R.cap([0, 43.5, -63], [0, 51, -84], 4.4, 1.4, (x, y, z, t) => tailCoat(x, y, z, 43.5 + t * 7.5, (4.4 - t * 3) * 0.95, 0.6 + t * 0.6), [0.9, 0.95, 1]);

  const spikes = [];
  const dirBack = [0, 0.9, -0.42];
  const backPts = [
    ['n', 30, 59.5, 8.2],
    ['n', 24, 57.5, 9.2],
    ['n', 18, 56.2, 9.6],
    ['t', 11, 56.6, 9],
    ['t', 3, 56.2, 8.2],
    ['t', -5, 56.2, 7.6],
    ['t', -13, 56.4, 7],
    ['t', -21, 56.6, 6.4],
  ];
  backPts.forEach(([par, z, y, len], i) => {
    R.own('sp' + i);
    spike(R, [0, y - 1, z], dirBack, len * 0.82, 3);
    spikes.push({ id: 'sp' + i, parent: par === 'n' ? 'neck' : 'torso', pivot: [0, y - 1.5, z] });
  });
  const tailSp = [
    ['tail1', -32, 52.6, 5.6],
    ['tail1', -39, 51.4, 5],
    ['tail2', -48, 49.6, 4.4],
    ['tail2', -56, 48.4, 3.6],
    ['tail3', -66, 47.6, 3],
  ];
  tailSp.forEach(([par, z, y, len], i) => {
    R.own('ts' + i);
    spike(R, [0, y - 1, z], dirBack, len, 2.1);
    spikes.push({ id: 'ts' + i, parent: par, pivot: [0, y - 1.5, z] });
  });

  scars(R, [
    // flanks and shoulders
    ...cross(1, 8, 43, 6.5, 0.85),
    ...cross(-1, 6, 44, 6.5, 0.85, 0.2),
    ...cross(1, -4, 40, 4.6, 0.7, -0.3),
    ...cross(-1, -6, 46, 4.2, 0.7),
    [1, [16, 36], [22, 46], 0.7],
    [-1, [14, 50], [22, 40], 0.7],
    // haunches
    ...cross(1, -14, 37, 5.6, 0.85, 0.15),
    ...cross(-1, -13, 36, 5.6, 0.85, -0.2),
    [1, [-22, 44], [-15, 49], 0.7],
    [-1, [-8, 28], [-3, 34], 0.7],
    // arms and shanks
    ...cross(1, 11, 37, 3.4, 0.6),
    ...cross(-1, 12, 36, 3.4, 0.6, 0.3),
    [1, [-13, 20], [-7, 27], 0.65],
    [-1, [-12, 26], [-6, 20], 0.65],
    // face: an X on the cheek, slashes on the muzzle and jaw
    ...cross(1, 48, 52, 3.6, 0.7),
    ...cross(-1, 47, 52.5, 3.6, 0.7, 0.3),
    [1, [58, 56], [66, 60], 0.65],
    [-1, [60, 60], [68, 55], 0.65],
    [1, [52, 44.5], [60, 47.5], 0.6],
    // tail
    [1, [-40, 46], [-33, 41], 0.7],
    [-1, [-52, 46], [-45, 42], 0.65],
  ]);

  // where the jaw is sawn from the skull, the cut shows as the dark inside of the mouth
  const jawId = R.ids.indexOf('jaw');
  const ownerAt = (gx, gy, gz) => (R.has(gx, gy, gz) ? R.owner[R.idx(gx, gy, gz)] : -1);
  R.paint((x, y, z, c, id, gx, gy, gz) => {
    if (id !== 'head' || R.exposed(gx, gy, gz)) return null;
    if (ownerAt(gx, gy - 1, gz) !== jawId && ownerAt(gx + 1, gy, gz) !== jawId && ownerAt(gx - 1, gy, gz) !== jawId && ownerAt(gx, gy, gz - 1) !== jawId && ownerAt(gx, gy, gz + 1) !== jawId) return null;
    return jitter(z < 50 ? D.throat : h(x, y, z, 81) < 0.5 ? C.pink : D.gum, 0.07, h(x, y, z, 82));
  });
  R.paint((x, y, z, c, id, gx, gy, gz) => (!R.has(gx, gy + 1, gz) && c !== C.dark && h(x, y, z, 41) < 0.1 ? shade(c, 1.12) : null));
  return { R, spikes };
}

const BASE = [
  { id: 'body', parent: null, pivot: [0, 40, 0] },
  { id: 'torso', parent: 'body', pivot: [0, 43, 0] },
  { id: 'neck', parent: 'torso', pivot: [0, 47, 24] },
  { id: 'head', parent: 'neck', pivot: [0, 53.4, 36.6] },
  { id: 'jaw', parent: 'head', pivot: [0, 50.3, 41.4] },
  { id: 'tail1', parent: 'torso', pivot: [0, 45, -26] },
  { id: 'tail2', parent: 'tail1', pivot: [0, 43.5, -46] },
  { id: 'tail3', parent: 'tail2', pivot: [0, 43.5, -63] },
];
const LIMBS = [];
for (const s of [-1, 1]) {
  const n = s > 0 ? 'L' : 'R';
  LIMBS.push(
    { id: 'aU' + n, parent: 'torso', pivot: [s * 10.4, 46, 14] },
    { id: 'aF' + n, parent: 'aU' + n, pivot: [s * 14.6, 36, 8.5] },
    { id: 'aH' + n, parent: 'aF' + n, pivot: [s * 13.2, 26, 21.5] },
    { id: 'tU' + n, parent: 'torso', pivot: [s * 11, 39, -18] },
    { id: 'tS' + n, parent: 'tU' + n, pivot: [s * 12.6, 29, -4] },
    { id: 'tM' + n, parent: 'tS' + n, pivot: [s * 11, 14, -19] },
    { id: 'tF' + n, parent: 'tM' + n, pivot: [s * 10.6, 4.2, -10.5] }
  );
}

/** Planar (y, z) chain of a leg from the hip to the toe pad. */
export const RAPTOR_LEG = [[39, -18], [29, -4], [14, -19], [4.2, -10.5], [0.6, -1]];
export const RAPTOR_UNIT = C.S;

let kind = null;
export function buildBattleRaptor() {
  if (!kind) {
    const { R, spikes } = sculpt();
    kind = makeLeanKind(R, [...BASE, ...LIMBS, ...spikes], C.S, { keep: ['head', 'jaw'], bare: ['head', 'jaw'], innerDepth: 4, cullDepth: 8, inner: 0x2c3420 });
    kind.spikeIds = spikes.map((s) => s.id);
  }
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
    spikes: kind.spikeIds.map((id) => g[id]),
  };
  return { root, mat, parts, tris: kind.tris };
}
