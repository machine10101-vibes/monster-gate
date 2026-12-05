import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from './beastKit.js';
import { QUAG as C } from '../data/quagmaw.js';

/**
 * Quagmaw, the Mire Hydra, and the Boglings that lie in the reeds of the Drowned Fen. Both are sculpted with the
 * beast kit: one voxel body cut at its joints. +z is forward, +y is up, x > 0 is the creature's left. Design unit =
 * one voxel of S; the game scales the whole model up (QUAGMAW_SCALE, BOGLING_SCALE).
 *
 * Quagmaw is a hydra grown out of the bog itself: a low, broad mound of a body, peat-crusted along the flanks and
 * moss-slick on top, standing on four short gator legs, a heavy tail dragging behind. Reeds and cattails grow out
 * of her back, drowned lanterns still burn where they hang caught on her, broken eel-traps and barnacles crust her
 * sides, and will-o'-wisp gas glows in the gill slits behind her necks and the vents along her spine. Three long
 * necks rise from her shoulders, each in four segments that sway on their own: the middle one ends in a long,
 * armoured gator-maw; the left in a broad, warty toad-mouth with bulging eyes and glowing venom glands; the right
 * in a sleek eel head with a lantern jaw that juts past its snout, lit inside with marsh-gas light, a drowned
 * lantern hanging from its chin.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const QUAGMAW_SCALE = 2;
export const BOGLING_SCALE = 1.35;

const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const frac = (v) => v - Math.floor(v);

const HIDES = [C.hide, C.hideMid, C.hide, C.hideLo, C.hideMid, C.hide, C.hideHi];
const PEATS = [C.peat, C.peatMid, C.peat, C.peatLo, C.peatMid, C.peatHi];
const MOSSES = [C.moss, C.mossHi, C.moss, C.mossLo, C.weed];
const REEDS = [C.reed, C.reedHi, C.reed, C.reedLo];

/** Moss-slick hide: overlapping scales, dark at their edges, a wet sheen on the crown of some. */
function hide(x, y, z, sheen = 0) {
  const cx = Math.floor(x / 2.4 + z * 0.13);
  const off = (cx & 1) * 0.5;
  const fy = frac(y / 2.1 + off);
  const cy = Math.floor(y / 2.1 + off);
  const cz = Math.floor(z / 2.4);
  if (fy < 0.2) return jitter(C.hideLo, 0.05, h(x, y, z, 12));
  let c = pick(HIDES, h(cx, cy, cz, 11));
  if (fy > 0.7 && h(cx, cy, cz, 13) > 0.8 - sheen * 0.4) c = mix(c, C.slick, 0.55);
  return jitter(c, 0.05, h(x, y, z, 14));
}
/** Packed peat: layers of black-brown with pale root fibres through them. */
function peat(x, y, z) {
  const band = frac(y / 2.6 + Math.sin(x * 0.21 + z * 0.17) * 0.35);
  if (band < 0.12) return jitter(C.peatLo, 0.05, h(x, y, z, 21));
  if (h(x, y / 3, z, 22) > 0.965) return jitter(C.reedLo, 0.08, h(x, y, z, 23));
  return jitter(pick(PEATS, h(x / 2, y / 2.6, z / 2, 24)), 0.05, h(x, y, z, 25));
}
const moss = (x, y, z) => jitter(pick(MOSSES, h(x / 1.6, y / 1.6, z / 1.6, 31)), 0.07, h(x, y, z, 32));
/** The pale belly, banded across like a gator's. */
const belly = (x, y, z) => {
  const b = frac(z / 2.4);
  return jitter(b < 0.2 ? C.bellyLo : h(x / 3, y, z / 2.4, 41) > 0.6 ? C.bellyHi : C.belly, 0.05, h(x, y, z, 42));
};
const tooth = (x, y, z, t) => (t > 0.7 ? C.toothHi : t > 0.25 ? C.tooth : C.toothLo);
const bone = (x, y, z, t) => (t > 0.6 ? C.toothHi : jitter(C.bone, 0.05, h(x, y, z, 51)));

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash);
}

/** A strand of weed hanging from p, swinging a little as it falls. */
function weed(R, p, len, seed) {
  const pts = [];
  for (let k = 0; k <= 3; k++) pts.push([p[0] + Math.sin(seed + k) * 0.8 * k, p[1] - (len * k) / 3, p[2] + Math.cos(seed * 2 + k) * 0.6 * k]);
  chain(R, pts, [0.8, 0.7, 0.55, 0.35], (x, y, z, t) => (t > 0.75 ? C.mossHi : h(x, y, z, seed) > 0.5 ? C.weed : C.moss));
}

/** A drowned lantern hanging at p (its top): a short chain, a rusted iron cage, a candle of marsh-light inside. */
function lantern(R, p, s = 1, seed = 0) {
  const [x, y, z] = p;
  R.cap([x, y + 2.2 * s, z], [x, y, z], 0.35, 0.35, (xx, yy) => (Math.floor(yy) % 2 ? C.iron : C.ironHi));
  R.ell([x, y - 3.4 * s, z], [1.5 * s, 2.1 * s, 1.5 * s], (xx, yy, zz, t, u) => (u > 0.5 ? C.lantern : C.lanternHi), true);
  // The cage: a cap, a base, four bars.
  R.ell([x, y - 0.6 * s, z], [2 * s, 0.7 * s, 2 * s], (xx, yy, zz) => (h(xx, yy, zz, 61 + seed) > 0.6 ? C.rust : C.iron));
  R.ell([x, y - 6 * s, z], [1.9 * s, 0.6 * s, 1.9 * s], (xx, yy, zz) => (h(xx, yy, zz, 62 + seed) > 0.6 ? C.rustHi : C.iron));
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) R.cap([x + dx * 1.6 * s, y - 0.8 * s, z + dz * 1.6 * s], [x + dx * 1.6 * s, y - 5.8 * s, z + dz * 1.6 * s], 0.45, 0.45, (xx, yy, zz) => (h(xx, yy, zz, 63) > 0.7 ? C.rustHi : C.iron));
}

/** A tuft of reeds rooted at p: stems of green-gold, some broken over, some with a cattail head. */
function reeds(R, p, n, tall, seed) {
  for (let k = 0; k < n; k++) {
    const a = h(k, seed, 1, 71) * Math.PI * 2;
    const r = h(k, seed, 2, 72) * 2.4;
    const base = [p[0] + Math.cos(a) * r, p[1] - 1, p[2] + Math.sin(a) * r];
    const len = tall * (0.55 + h(k, seed, 3, 73) * 0.6);
    const lean = [Math.cos(a) * 0.22 + (h(k, seed, 4, 74) - 0.5) * 0.3, 1, Math.sin(a) * 0.22 - 0.2];
    const broken = h(k, seed, 5, 75) > 0.8;
    const top = [base[0] + lean[0] * len, base[1] + len * (broken ? 0.6 : 1), base[2] + lean[2] * len];
    R.cap(base, top, 0.55, 0.35, (x, y, z, t) => jitter(t > 0.75 ? C.reedHi : t < 0.15 ? C.reedLo : pick(REEDS, h(k, seed, 6, 76)), 0.05, h(x, y, z, 77)));
    if (broken) R.cap(top, [top[0] + lean[0] * 6 + 2, top[1] - 3, top[2] - 3], 0.35, 0.25, C.reedLo);
    else if (k % 3 === 0) R.cap([top[0], top[1] - 3.4, top[2]], [top[0], top[1] - 0.6, top[2]], 0.9, 0.85, (x, y, z, t) => (t > 0.8 ? C.cattailHi : C.cattail));
  }
}

/** A broken eel-trap of rotten wicker lying along a→b, its mouth staved in. */
function eelTrap(R, a, b, r, seed) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.hypot(...d);
  const f = d.map((v) => v / L);
  const up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]];
  const ul = Math.hypot(...u);
  const e1 = u.map((v) => v / ul);
  const e2 = [f[1] * e1[2] - f[2] * e1[1], f[2] * e1[0] - f[0] * e1[2], f[0] * e1[1] - f[1] * e1[0]];
  for (let i = 0; i <= L * 2; i++) {
    const t = i / (L * 2);
    const rr = r * (t < 0.2 ? 0.6 + t * 2 : t > 0.85 ? 1 - (t - 0.85) * 3 : 1);
    const ring = i % 4 === 0;
    for (let k = 0; k < 24; k++) {
      const ang = (k / 24) * Math.PI * 2;
      if (!ring && k % 4) continue;
      // The staved-in side.
      if (t > 0.35 && t < 0.7 && ang > 1 + seed && ang < 2.6 + seed) continue;
      const p = [0, 1, 2].map((j) => a[j] + d[j] * t + (e1[j] * Math.cos(ang) + e2[j] * Math.sin(ang)) * rr);
      R.set(p[0], p[1], p[2], ring ? C.wickerHi : h(i, k, seed, 81) > 0.3 ? C.wicker : C.wickerLo);
    }
  }
}

/** A crust of barnacles round p, on a patch of radius r. */
function barnacles(R, p, r, n, seed) {
  for (let k = 0; k < n; k++) {
    const a = h(k, seed, 1, 91) * Math.PI * 2;
    const e = (h(k, seed, 2, 92) - 0.5) * Math.PI;
    const q = [p[0] + Math.cos(a) * Math.cos(e) * r, p[1] + Math.sin(e) * r, p[2] + Math.sin(a) * Math.cos(e) * r];
    R.ell(q, 0.9 + h(k, seed, 3, 93) * 0.6, (x, y, z, t, u) => (u < 0.5 ? C.barnacleHi : h(x, y, z, 94) > 0.5 ? C.barnacle : C.barnacleHi));
  }
}

/** A gator eye: a ridged lid of hide round a glowing gold eye with a black slit pupil. */
function eye(R, c, r, col, slit = 'v', lid = C.hideMid) {
  R.ell(c, r * 1.35, (x, y, z) => hide(x, y, z, 0.4));
  const ec = [c[0] + Math.sign(c[0] || 1) * r * 0.35, c[1] + r * 0.2, c[2] + r * 0.25];
  R.ell(ec, r, col, true);
  const half = r * 1.05;
  if (slit === 'v') R.cap([ec[0] + Math.sign(c[0] || 1) * r * 0.8, ec[1] - half, ec[2] + r * 0.4], [ec[0] + Math.sign(c[0] || 1) * r * 0.8, ec[1] + half, ec[2] + r * 0.4], 0.45, 0.45, C.pupil);
  else R.cap([ec[0] + Math.sign(c[0] || 1) * r * 0.8, ec[1], ec[2] - half], [ec[0] + Math.sign(c[0] || 1) * r * 0.8, ec[1], ec[2] + half], 0.5, 0.5, C.pupil);
  // The heavy brow lid over the top.
  R.cap([c[0], c[1] + r * 0.9, c[2] - r], [c[0], c[1] + r * 1.1, c[2] + r * 1.1], r * 0.7, r * 0.45, lid, [1.2, 0.6, 1]);
}

// ---------------------------------------------------------------------------------------------- Quagmaw

/** The body: a broad mound over the shoulders and hips. */
const BODY = { c: [0, 24, -6], r: [21, 16, 27] };
const HUMP = { c: [0, 30, 8], r: [17, 13, 14] };
const TAIL = [[0, 21, -30], [0, 16, -47], [0, 10, -62], [0, 5, -75], [0, 2, -84]];
const TAIL_R = [12.5, 9, 6, 3.6, 1.2];

/** The three necks: four segments each from the shoulders up to the head. */
const NECKS = [
  { id: 'G', kind: 'gator', pts: [[0, 34, 16], [0, 48, 24], [0, 60, 30], [0, 70, 33], [0, 77, 36]], r: [9, 7.6, 6.8, 6.2, 5.8] },
  { id: 'T', kind: 'toad', pts: [[12, 30, 14], [20, 41, 20], [26, 52, 24], [29, 61, 27], [30, 67, 30]], r: [8, 7, 6.4, 5.8, 5.6] },
  { id: 'E', kind: 'eel', pts: [[-12, 30, 14], [-21, 43, 19], [-27, 56, 22], [-30, 67, 24], [-31, 75, 27]], r: [7.4, 6.2, 5.5, 5, 4.6] },
];
/** Where each head's jaw hinges, relative to the head's pivot (the last neck point). */
const HINGE = { gator: [0, -2.2, 3], toad: [0, -2.2, 1], eel: [0, -2.4, 2] };

const LEGS = [
  { id: 'FL', s: 1, root: [16, 19, 12], knee: [25, 11, 15], foot: [27, 2, 19], row: 0 },
  { id: 'FR', s: -1, root: [16, 19, 12], knee: [25, 11, 15], foot: [27, 2, 19], row: 0 },
  { id: 'HL', s: 1, root: [16, 18, -20], knee: [25, 11, -24], foot: [27, 2, -22], row: 1 },
  { id: 'HR', s: -1, root: [16, 18, -20], knee: [25, 11, -24], foot: [27, 2, -22], row: 1 },
];
const SX = (p, s) => [p[0] * s, p[1], p[2]];
const inEll = (p, E) => ((p[0] - E.c[0]) / E.r[0]) ** 2 + ((p[1] - E.c[1]) / E.r[1]) ** 2 + ((p[2] - E.c[2]) / E.r[2]) ** 2 <= 1;
/** How far out from the middle the body's skin is at height y, depth z (design units). */
function skinX(y, z) {
  for (let x = 32; x > 0; x -= 0.25) if (inEll([x, y, z], BODY) || inEll([x, y, z], HUMP)) return x;
  return 0;
}
/** How high the body's back is at (x, z). */
function skinY(x, z) {
  for (let y = 50; y > 0; y -= 0.25) if (inEll([x, y, z], BODY) || inEll([x, y, z], HUMP)) return y;
  return 0;
}

/** Gill slits behind the necks (four each side) and the vents down her spine: design positions, for the AI. */
export const QUAGMAW_VENTS = [
  ...[1, -1].flatMap((s) => [6, 2.5, -1, -4.5].map((z) => [s * skinX(27, z), 27, z])),
  ...[-2, -10, -18, -26].map((z) => [0, skinY(0, z), z]),
];

/** Body: hide on top, moss on the crown of the back, peat caked on the flanks, the pale belly underneath. */
const bodyCol = (x, y, z, t, u) => {
  if (u < 0.8) return C.peatLo;
  const crust = 17 + Math.sin(z * 0.31 + x * 0.2) * 2 + Math.sin(z * 0.9) * 0.8;
  if (y < 11.5) return belly(x, y, z);
  if (y < crust) return h(x / 2, y / 2, z / 2, 101) > 0.94 ? C.barnacle : peat(x, y, z);
  if (y > 33 && h(x / 3, y / 3, z / 3, 102) > 0.55) return moss(x, y, z);
  return hide(x, y, z, Math.max(0, (y - 28) / 10));
};

/** A neck: scaled hide behind and above, the belly in front and below, ridged along the back. */
function neckCol(a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return (x, y, z, t, u) => {
    if (u < 0.75) return C.peatLo;
    const o = [x - (a[0] + d[0] * t), y - (a[1] + d[1] * t), z - (a[2] + d[2] * t)];
    const ol = Math.hypot(...o) || 1;
    const front = (o[2] * 0.95 - o[1] * 0.3) / ol;
    if (front > 0.5) return belly(x, y * 1.4, y);
    if (front > 0.36) return C.bellyLo;
    return hide(x, y, z, 0.3);
  };
}

function sculptQuagmaw() {
  const R = new Rig(-46, -2, -90, 46, 96, 68, 1);

  // ------------------------------------------------------------------ the body
  R.own('body');
  R.ell(BODY.c, BODY.r, bodyCol);
  R.ell(HUMP.c, HUMP.r, bodyCol);
  // Haunches over the hind legs, shoulders over the front.
  for (const s of [1, -1]) {
    R.ell([s * 15, 22, -20], [8, 9, 10], bodyCol);
    R.ell([s * 15, 23, 11], [7.5, 9, 8], bodyCol);
  }
  // The dorsal ridge: hooked bony plates from the shoulders to the tail.
  for (let k = 0; k < 9; k++) {
    const z = 14 - k * 5;
    const top = skinY(0, z);
    const len = 4 + Math.sin((k / 8) * Math.PI) * 4;
    R.cap([0, top - 1.5, z + 1], [0, top + len, z - 2.5], 2.2, 0.4, (x, y, zz, t) => (t > 0.75 ? C.toothHi : t > 0.4 ? C.bone : C.hideHi), [0.55, 1, 1]);
  }
  // Moss mats on the back.
  for (const [x, z, r] of [[8, 4, 6], [-9, 0, 6.5], [4, -14, 7], [-6, -22, 6], [10, -26, 5]]) {
    const y = skinY(x, z);
    R.ell([x, y - 0.6, z], [r, 1.8, r * 0.9], moss);
  }
  // Reed beds growing out of her back, and grave reeds (bleached and broken) among them.
  for (const [x, z, n, tall, seed] of [[9, 2, 9, 18, 1], [-10, -4, 10, 21, 2], [5, -16, 8, 15, 3], [-6, -24, 7, 14, 4], [12, -24, 6, 12, 5], [-14, 8, 5, 12, 6]]) {
    reeds(R, [x, skinY(x, z), z], n, tall, seed);
  }
  // Drowned lanterns caught on her: hanging from the reeds, the ridge, a fishing hook in her flank.
  for (const [x, z, s, seed] of [[10, -3, 1, 1], [-12, -12, 1.1, 2], [6, -26, 0.9, 3]]) {
    const top = skinY(x, z);
    R.cap([x, top - 1, z], [x + 1, top + 6, z - 1], 0.6, 0.45, (xx, yy, zz) => (h(xx, yy, zz, 111) > 0.5 ? C.peatHi : C.peatMid));
    R.cap([x + 1, top + 6, z - 1], [x + 4.5, top + 6.5, z - 1], 0.45, 0.4, C.iron);
    lantern(R, [x + 4.5, top + 5.6, z - 1], s, seed);
  }
  for (const s of [1, -1]) {
    // Lanterns hanging off her flanks on rusted chain from old fishing hooks.
    lantern(R, [s * (skinX(22, -8) + 1.2), 20, -8], 1.1, 4);
    R.cap([s * (skinX(24, -8) - 0.6), 24, -8], [s * (skinX(22, -8) + 1.2), 22.2, -8], 0.5, 0.45, C.rust);
    // A broken eel-trap lashed to each flank.
    const tx = skinX(20, -22) + 2.6;
    eelTrap(R, [s * tx, 22, -14], [s * (tx - 1), 18, -30], 3.6, s > 0 ? 0.2 : 1.4);
    // Barnacles crusting the flanks and the shoulders.
    barnacles(R, [s * skinX(17, 4), 17, 4], 3.5, 16, s > 0 ? 1 : 2);
    barnacles(R, [s * skinX(15, -32), 15, -32], 3, 12, s > 0 ? 3 : 4);
    // Weed hanging from her belly and flanks.
    for (let k = 0; k < 6; k++) {
      const z = 10 - k * 7;
      const y = 13 + (k % 2) * 3;
      weed(R, [s * (skinX(y, z) - 0.5), y, z], 5 + (k % 3) * 3, k + (s > 0 ? 0 : 7));
    }
  }

  // ------------------------------------------------------------------ the tail
  for (let i = 0; i < 3; i++) {
    R.own(`t${i + 1}`);
    const a = TAIL[i];
    const b = TAIL[i + 1];
    R.cap(a, b, TAIL_R[i], TAIL_R[i + 1], (x, y, z, t, u) => {
      if (u < 0.8) return C.peatLo;
      if (y < a[1] + (b[1] - a[1]) * t - (TAIL_R[i] + (TAIL_R[i + 1] - TAIL_R[i]) * t) * 0.45) return belly(x, y, z);
      return h(x / 3, y / 3, z / 3, 121) > 0.8 ? moss(x, y, z) : hide(x, y, z, 0.2);
    }, [1, 0.8, 1]);
    // The ridge carries on down the tail, smaller and smaller.
    for (let k = 0; k < 3; k++) {
      const t = (k + 0.5) / 3;
      const p = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t);
      const r = (TAIL_R[i] + (TAIL_R[i + 1] - TAIL_R[i]) * t) * 0.8;
      if (r < 2) continue;
      R.cap([0, p[1] + r - 1, p[2] + 1], [0, p[1] + r + 2.6 - i * 0.6, p[2] - 2], 1.6, 0.35, (x, y, z, tt) => (tt > 0.6 ? C.bone : C.hideHi), [0.55, 1, 1]);
    }
  }
  // The tip: a ragged fluke of hide, weed trailing from it.
  R.own('t3');
  R.cap([0, 4, -74], [0, 2.5, -86], 2.5, 0.8, (x, y, z) => hide(x, y, z), [0.4, 1.4, 1]);
  weed(R, [1, 3, -80], 4, 5);
  barnacles(R, [0, 8, -55], 2.6, 8, 9);
  R.own('t2');
  barnacles(R, [0, 14, -48], 3, 10, 8);

  // ------------------------------------------------------------------ the legs
  for (const L of LEGS) {
    const r = SX(L.root, L.s);
    const kn = SX(L.knee, L.s);
    const ft = SX(L.foot, L.s);
    R.own(`${L.id}u`);
    R.cap(r, kn, 6.2, 4.6, (x, y, z, t, u) => (u < 0.8 ? C.peatLo : y < kn[1] + 1.5 ? peat(x, y, z) : hide(x, y, z, 0.2)));
    barnacles(R, [kn[0], kn[1] + 1, kn[2]], 3.6, 5, L.row * 2 + (L.s > 0 ? 0 : 1) + 20);
    R.own(`${L.id}l`);
    R.cap(kn, ft, 4.4, 3.4, (x, y, z, t, u) => (u < 0.8 ? C.peatLo : t > 0.55 ? peat(x, y, z) : hide(x, y, z)));
    // A broad webbed foot, three hooked claws forward, one back.
    R.ell([ft[0], 1.5, ft[2] + 2], [4.6, 1.6, 5], (x, y, z) => (h(x, y, z, 131) > 0.6 ? C.peatMid : C.hideLo));
    for (const [dx, dz] of [[-2.6, 1], [0, 1.6], [2.6, 1]]) {
      const tip = [ft[0] + L.s * dx * 1.2, 0.5, ft[2] + 6.5 + dz];
      R.cap([ft[0] + L.s * dx, 1.6, ft[2] + 4], tip, 1.1, 0.7, (x, y, z) => hide(x, y, z));
      R.cap(tip, [tip[0], 0.2, tip[2] + 2], 0.8, 0.25, tooth);
    }
    R.cap([ft[0], 1.4, ft[2] - 2], [ft[0], 0.4, ft[2] - 4.5], 0.8, 0.25, tooth);
  }

  // ------------------------------------------------------------------ the necks
  for (const N of NECKS) {
    for (let i = 0; i < 4; i++) {
      R.own(`${N.id}${i + 1}`);
      const a = N.pts[i];
      const b = N.pts[i + 1];
      R.cap(a, b, N.r[i], N.r[i + 1], neckCol(a, b));
      // Barnacles and weed on the lower neck; the ridge or the eel's fin along the back.
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      for (let k = 0; k < 2; k++) {
        const t = (k + 0.5) / 2;
        const p = [0, 1, 2].map((j) => a[j] + d[j] * t);
        const r = N.r[i] + (N.r[i + 1] - N.r[i]) * t;
        if (N.kind === 'eel') {
          // A frill of fin down the back of the neck, wisp-veined.
          R.cap([p[0], p[1] + r * 0.4, p[2] - r * 0.85], [p[0], p[1] + r * 0.4 + 3, p[2] - r * 0.85 - 3.4], 0.9, 0.5, (x, y, z, tt) => (tt > 0.6 ? C.wispLo : C.hideMid), [0.35, 1, 1]);
          // A row of glowing photophores down each side.
          for (const s of [1, -1]) R.set(p[0] + s * r * 0.92, p[1], p[2] + r * 0.1, C.wisp, true);
        } else {
          R.cap([p[0], p[1] + r * 0.45, p[2] - r * 0.8], [p[0], p[1] + r * 0.45 + 2.6, p[2] - r * 0.8 - 2.4], 1.5, 0.35, (x, y, z, tt) => (tt > 0.6 ? C.bone : C.hideHi), [0.5, 1, 1]);
        }
      }
      if (i === 0) {
        barnacles(R, [a[0], a[1] + 2, a[2] - N.r[0] * 0.5], N.r[0] * 0.85, 9, N.id.charCodeAt(0));
        weed(R, [a[0] + 2, a[1] + 4, a[2] + N.r[0] * 0.8], 7, N.id.charCodeAt(0));
      }
      if (i === 1 && N.kind !== 'eel') weed(R, [b[0] - 1, b[1], b[2] + N.r[i + 1] * 0.8], 6, i + N.id.charCodeAt(0));
    }
  }
  // A drowned lantern caught on the gator neck's ridge, a rope of weed round the toad's.
  R.own('G2');
  lantern(R, [3.5, 57, 25], 0.9, 7);
  R.cap([0, 61, 25], [3.5, 59.5, 25], 0.5, 0.45, C.rust);
  R.own('T2');
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    R.ell([23 + Math.cos(a) * 6.6, 47 + Math.sin(a) * 1.2, 22 + Math.sin(a) * 6.6], 0.9, k % 3 ? C.weed : C.mossHi);
  }

  // ------------------------------------------------------------------ the gator head
  {
    const [cx, cy, cz] = NECKS[0].pts[4];
    R.own('GH');
    // Skull, low and broad behind the eyes, armoured with rows of bony scutes.
    R.ell([cx, cy + 1, cz + 3], [7, 5.2, 7.5], (x, y, z) => hide(x, y, z, 0.4));
    // The long snout, flat and toothy.
    R.cap([cx, cy + 0.8, cz + 7], [cx, cy - 0.2, cz + 25], 5, 3.2, (x, y, z, t, u) => (y < cy - 1.2 ? C.mouth : hide(x, y, z, 0.5)), [1, 0.55, 1]);
    R.ell([cx, cy + 0.2, cz + 24], [3.8, 2, 2.6], (x, y, z) => hide(x, y, z, 0.4));
    for (const s of [1, -1]) R.ell([cx + s * 1.4, cy + 1.9, cz + 24], 0.8, C.peatLo);
    for (let k = 0; k < 5; k++) for (const s of [1, -1]) R.ell([cx + s * 2.6, cy + 4.6, cz - 2 + k * 2.6], 1.1, (x, y, z) => (h(x, y, z, 141) > 0.5 ? C.hideHi : C.slick));
    for (let k = 0; k < 4; k++) R.ell([cx, cy + 3, cz + 9 + k * 3.4], [1.4, 1, 1.4], C.hideHi);
    eye(R, [cx + 4.4, cy + 4.6, cz + 5.5], 1.7, C.gatorEye, 'v');
    eye(R, [cx - 4.4, cy + 4.6, cz + 5.5], 1.7, C.gatorEye, 'v');
    // Upper teeth: a ragged row down both sides of the snout, some overlapping the lower lip.
    for (let k = 0; k < 9; k++) {
      const z = cz + 8 + k * 1.95;
      const w = 4.6 - k * 0.18;
      for (const s of [1, -1]) {
        const len = 2 + (k % 3 === 1 ? 1.6 : 0) + h(k, s, 1, 142) * 0.8;
        R.cap([cx + s * w, cy - 1, z], [cx + s * (w + 0.3), cy - 1 - len, z + 0.4], 0.75, 0.2, tooth);
      }
    }
    // Moss and weed on the head, a grave reed caught in the teeth.
    R.ell([cx, cy + 5.4, cz], [4, 1.2, 3.5], moss);
    R.cap([cx + 4.6, cy - 2, cz + 15], [cx + 9, cy - 5, cz + 19], 0.45, 0.3, C.reedHi);
    weed(R, [cx - 3, cy - 1.5, cz + 2], 6, 3);
    R.own('GJ');
    // The lower jaw: long, its teeth upward, the mouth red inside.
    R.cap([cx, cy - 3, cz + 4], [cx, cy - 3.6, cz + 23.5], 4.6, 2.8, (x, y, z, t, u) => (y > cy - 2.6 - t * 0.6 && u > 0.5 ? (Math.abs(x - cx) < 1.6 && t < 0.7 ? C.tongue : C.mouth) : y < cy - 4.4 ? belly(x, y, z) : hide(x, y, z, 0.3)), [1, 0.5, 1]);
    for (let k = 0; k < 9; k++) {
      const z = cz + 7 + k * 1.9;
      const w = 4 - k * 0.17;
      for (const s of [1, -1]) R.cap([cx + s * w, cy - 2.6, z], [cx + s * (w - 0.1), cy - 0.6 - (k % 3 === 2 ? 1.2 : 0), z - 0.2], 0.7, 0.2, tooth);
    }
    weed(R, [cx + 2, cy - 5, cz + 12], 5, 9);
  }

  // ------------------------------------------------------------------ the toad head
  {
    const [cx, cy, cz] = NECKS[1].pts[4];
    R.own('TH');
    const warty = (x, y, z, t, u) => {
      if (u > 0.85 && h(x / 1.5, y / 1.5, z / 1.5, 151) > 0.82) return h(x, y, z, 152) > 0.5 ? C.bellyHi : C.hideHi;
      if (Math.abs(y - (cy - 1.6)) < 0.7 && z > cz + 1) return C.mouthLo;
      return h(x / 2, y / 2, z / 2, 153) > 0.7 ? moss(x, y, z) : hide(x, y, z, 0.6);
    };
    R.ell([cx, cy + 1, cz + 5], [9.5, 6.2, 8.5], warty);
    // Warts: lumps all over the crown.
    for (let k = 0; k < 14; k++) {
      const a = h(k, 1, 1, 154) * Math.PI * 2;
      const e = 0.3 + h(k, 2, 1, 155) * 0.9;
      R.ell([cx + Math.cos(a) * 8 * Math.cos(e), cy + 1 + Math.sin(e) * 5.6, cz + 5 + Math.sin(a) * 7.6 * Math.cos(e)], 1 + h(k, 3, 1, 156) * 0.6, (x, y, z) => (h(x, y, z, 157) > 0.5 ? C.bellyHi : C.hideHi));
    }
    // Great bulging eyes on top, and behind them the venom glands, swollen and glowing acid green.
    for (const s of [1, -1]) {
      R.ell([cx + s * 5.6, cy + 6, cz + 6], 3.2, (x, y, z) => hide(x, y, z, 0.5));
      R.ell([cx + s * 6, cy + 6.8, cz + 7.2], 2.6, C.toadEye, true);
      R.cap([cx + s * 6.6, cy + 6.9, cz + 9.2], [cx + s * 8.2, cy + 6.9, cz + 7.4], 0.55, 0.55, C.pupil);
      R.ell([cx + s * 6.6, cy + 4, cz - 1.5], [2.6, 2.2, 3.6], (x, y, z, t, u) => (u > 0.85 && h(x, y, z, 158) > 0.4 ? C.toxicLo : u < 0.7 ? C.toxicHi : C.toxic), true);
    }
    // Slits of nostrils, and toxic slime drooling from the corners of the mouth.
    for (const s of [1, -1]) R.ell([cx + s * 1.6, cy + 3, cz + 12.6], [0.7, 0.5, 0.6], C.peatLo);
    for (const s of [1, -1]) R.cap([cx + s * 8.6, cy - 1.4, cz + 7], [cx + s * 8.8, cy - 5.4, cz + 7.6], 0.7, 0.45, (x, y, z, t) => (t > 0.6 ? C.toxicHi : C.toxic), [1, 1, 1], true);
    R.own('TJ');
    // The lower jaw: wide and flat, the throat sac under it, pale and ready to swell.
    R.ell([cx, cy - 3.6, cz + 6], [9, 2.4, 7.8], (x, y, z, t, u) => (y > cy - 2.6 ? (Math.hypot(x - cx, z - cz - 5) < 4 ? C.tongue : C.mouth) : belly(x, y, z)));
    R.ell([cx, cy - 6.4, cz + 3], [6.2, 4, 5.6], (x, y, z, t, u) => (u > 0.8 && h(x, y, z, 159) > 0.6 ? C.bellyLo : mix(C.bellyHi, C.tongue, 0.18)));
    R.ell([cx, cy - 2.4, cz + 9], [3, 0.8, 2.4], C.toxicHi, true);
  }

  // ------------------------------------------------------------------ the eel head
  {
    const [cx, cy, cz] = NECKS[2].pts[4];
    R.own('EH');
    const eelSkin = (x, y, z, t, u) => {
      if (u > 0.9 && Math.abs(y - cy - 0.4) < 0.5 && frac(z / 2.6) < 0.4) return { c: C.wisp, g: true };
      return y > cy + 1 ? hide(x, y, z, 0.8) : jitter(C.hideLo, 0.05, h(x, y, z, 161));
    };
    R.cap([cx, cy + 0.6, cz], [cx, cy + 0.2, cz + 16], 5, 2.8, (x, y, z, t, u) => {
      const v = eelSkin(x, y, z, t, u);
      return typeof v === 'object' ? v.c : v;
    }, [0.85, 1, 1]);
    // Its photophore line glows (painted again with the glow flag).
    for (let k = 0; k < 6; k++) for (const s of [1, -1]) R.set(cx + s * (4 - k * 0.3), cy + 0.6, cz + 1 + k * 2.4, C.wisp, true);
    // Pale wisp eyes, small and lidless.
    for (const s of [1, -1]) {
      R.ell([cx + s * 2.8, cy + 2.4, cz + 9.5], 1.3, C.eelEye, true);
      R.set(cx + s * 3.6, cy + 2.6, cz + 10, C.pupil);
    }
    // Gill frills behind the head, and a fin crest over the skull.
    for (const s of [1, -1]) R.cap([cx + s * 3.6, cy + 1, cz - 1], [cx + s * 8, cy + 3, cz - 5], 1.6, 0.4, (x, y, z, t) => (t > 0.5 ? C.wispLo : C.hideMid), [1, 1, 0.35]);
    R.cap([cx, cy + 4.6, cz + 6], [cx, cy + 7, cz - 4], 0.8, 0.5, (x, y, z, t) => (t > 0.5 ? C.wispLo : C.hideMid), [0.4, 1, 1]);
    // Needle teeth down from the upper lip.
    for (let k = 0; k < 7; k++) for (const s of [1, -1]) R.cap([cx + s * (3 - k * 0.15), cy - 1.8, cz + 4 + k * 1.8], [cx + s * (3 - k * 0.15), cy - 3.2, cz + 4.4 + k * 1.8], 0.45, 0.15, tooth);
    R.own('EJ');
    // The lantern jaw: it juts out past the snout, its inside lit with marsh-gas light, and a drowned lantern
    // hangs from its chin on a barbel of weed.
    R.cap([cx, cy - 3, cz + 2], [cx, cy - 2.2, cz + 21], 4.2, 2.6, (x, y, z, t, u) => (y > cy - 2.2 - t * 0.2 && u > 0.4 ? null : y < cy - 4.2 ? belly(x, y, z) : hide(x, y, z, 0.6)), [1, 0.72, 1]);
    R.ell([cx, cy - 2.6, cz + 11], [2.6, 0.9, 8], (x, y, z, t, u) => (u < 0.6 ? C.wispHi : C.wisp), true);
    for (let k = 0; k < 8; k++) for (const s of [1, -1]) R.cap([cx + s * (3.3 - k * 0.12), cy - 2, cz + 5 + k * 2], [cx + s * (3.3 - k * 0.12), cy - 0.2 - (k % 2) * 0.8, cz + 5.6 + k * 2], 0.5, 0.15, tooth);
    // A hooked underbite fang at the tip.
    for (const s of [1, -1]) R.cap([cx + s * 1.5, cy - 1.6, cz + 20], [cx + s * 1.2, cy + 1.6, cz + 21.6], 0.7, 0.2, tooth);
    R.cap([cx, cy - 4.4, cz + 17], [cx + 0.6, cy - 7.8, cz + 18], 0.55, 0.4, C.weed);
    lantern(R, [cx + 0.6, cy - 8, cz + 18], 0.85, 9);
  }

  // ------------------------------------------------------------------ the gas vents
  // Their own part, so their light can turn from wisp green to fire when she rages. Painted pale, tinted by the
  // part's material.
  R.own('GV');
  const VENT = [0xffffff, 0xe6fff8, 0xcfeee6, 0xffffff];
  QUAGMAW_VENTS.forEach(([x, y, z], i) => {
    if (x !== 0) {
      // A gill slit: a tall glowing gash with a ragged flap of hide over its front edge.
      const s = Math.sign(x);
      R.cap([x - s * 0.4, y - 4.5, z + 0.4], [x - s * 0.4, y + 4.5, z - 0.6], 0.85, 0.7, (xx, yy, zz) => pick(VENT, h(xx, yy, zz, 171 + i)), [1.2, 1, 0.8], true);
      R.cap([x + s * 0.5, y - 4.8, z + 1.2], [x + s * 0.5, y + 4.8, z + 0.4], 0.6, 0.5, C.hideLo);
    } else {
      // A vent in her back: a glowing pit in a ring of bone.
      R.ell([0, y - 0.2, z], [1.8, 0.9, 1.8], (xx, yy, zz) => pick(VENT, h(xx, yy, zz, 181 + i)), true);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        R.ell([Math.cos(a) * 2.4, y + 0.2, z + Math.sin(a) * 2.4], 0.8, k % 2 ? C.bone : C.hideHi);
      }
    }
  });
  return R;
}

const QUAGMAW_SPEC = [
  { id: 'body', parent: null, pivot: [0, 22, 0] },
  { id: 'GV', parent: 'body', pivot: [0, 26, 0] },
  { id: 't1', parent: 'body', pivot: TAIL[0] },
  { id: 't2', parent: 't1', pivot: TAIL[1] },
  { id: 't3', parent: 't2', pivot: TAIL[2] },
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: SX(L.root, L.s) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: SX(L.knee, L.s) },
  ]),
  ...NECKS.flatMap((N) => {
    const head = N.pts[4];
    const hinge = HINGE[N.kind];
    return [
      { id: `${N.id}1`, parent: 'body', pivot: N.pts[0] },
      { id: `${N.id}2`, parent: `${N.id}1`, pivot: N.pts[1] },
      { id: `${N.id}3`, parent: `${N.id}2`, pivot: N.pts[2] },
      { id: `${N.id}4`, parent: `${N.id}3`, pivot: N.pts[3] },
      { id: `${N.id}H`, parent: `${N.id}4`, pivot: head },
      { id: `${N.id}J`, parent: `${N.id}H`, pivot: [head[0] + hinge[0], head[1] + hinge[1], head[2] + hinge[2]] },
    ];
  }),
];

let quagmawKind = null;
export function buildQuagmaw() {
  if (!quagmawKind) quagmawKind = makeKind(sculptQuagmaw(), QUAGMAW_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(quagmawKind, mat);
  // The gas vents glow through their own material: wisp green, or fire when she rages.
  const ventMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(C.wisp) });
  g.GV.children.forEach((c) => {
    if (c.isMesh) c.material = ventMat;
  });
  const parts = {
    body: g.body,
    vents: g.GV,
    tail: [g.t1, g.t2, g.t3],
    // kind: 'gator' (middle), 'toad' (left), 'eel' (right). Each: four neck segments, the head and its jaw.
    necks: NECKS.map((N, i) => ({ kind: N.kind, i, segs: [1, 2, 3, 4].map((k) => g[`${N.id}${k}`]), head: g[`${N.id}H`], jaw: g[`${N.id}J`] })),
    // row: 0 front, 1 hind.
    legs: LEGS.map((L) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: L.row })),
    ventMat,
  };
  return { root, mat, parts, tris: quagmawKind.tris };
}

/** The design positions of each head's mouth (where spit and breath come out), and of the vents, in metres. */
export const QUAGMAW_MOUTHS = Object.fromEntries(NECKS.map((N) => {
  const [x, y, z] = N.pts[4];
  const reach = N.kind === 'gator' ? 22 : N.kind === 'toad' ? 12 : 18;
  return [N.kind, [x * S * QUAGMAW_SCALE, (y - 2) * S * QUAGMAW_SCALE, (z + reach) * S * QUAGMAW_SCALE]];
}));
export const QUAGMAW_VENTS_M = QUAGMAW_VENTS.map(([x, y, z]) => [x * S * QUAGMAW_SCALE, y * S * QUAGMAW_SCALE, z * S * QUAGMAW_SCALE]);

// ---------------------------------------------------------------------------------------------- Bogling

const BLEGS = [
  { id: 'L1', s: 1, z: 5 },
  { id: 'R1', s: -1, z: 5 },
  { id: 'L2', s: 1, z: -5 },
  { id: 'R2', s: -1, z: -5 },
];

/** Mud and reed: the Bogling's caked back. */
const mud = (x, y, z, t, u) => {
  if (u > 0.85 && h(x / 1.4, y / 1.4, z / 1.4, 201) > 0.78) return h(x, y, z, 202) > 0.5 ? C.mossHi : C.moss;
  if (u > 0.85 && h(x / 2, y / 2, z / 2, 203) > 0.86) return C.reedLo;
  return frac(y / 1.6 + Math.sin(x * 0.7 + z * 0.4) * 0.3) < 0.2 ? C.peatLo : h(x / 2, y / 2, z / 2, 204) > 0.5 ? C.peatMid : C.hideLo;
};

function sculptBogling() {
  const R = new Rig(-16, -1, -26, 16, 26, 24, 1);
  R.own('body');
  // A squat, flat body: mud-caked on top, the pale newt belly under it, a ridge of mud knobs down the back.
  R.ell([0, 6, 0], [6.8, 4.6, 8.8], (x, y, z, t, u) => (y < 4 ? belly(x, y, z) : mud(x, y, z, t, u)));
  for (let k = 0; k < 5; k++) R.ell([0, 10, 5 - k * 2.6], [1.4, 1.2, 1.3], (x, y, z) => (h(x, y, z, 205) > 0.5 ? C.peatHi : C.mossLo));
  // Orange-gold flank spots, like a newt's warning colours.
  for (let k = 0; k < 8; k++) for (const s of [1, -1]) R.ell([s * 6, 5.4 + (k % 2) * 1.4, -6 + k * 1.8], 0.8, k % 3 ? C.cattailHi : C.gatorEye);
  // Reeds and a tuft of weed growing out of its back.
  reeds(R, [0, 10, -2], 5, 9, 31);
  weed(R, [3, 7, -4], 4, 2);
  weed(R, [-3, 7, 2], 3, 4);

  R.own('tail');
  // A flat newt tail with a ragged crest.
  R.cap([0, 5.6, -7], [0, 3.2, -24], 3.4, 0.6, (x, y, z, t, u) => (y < 4 - t * 2 ? belly(x, y, z) : mud(x, y, z, t, u)), [0.55, 1, 1]);
  R.cap([0, 8.6, -9], [0, 5, -22], 1, 0.3, (x, y, z, t) => (t > 0.5 ? C.reedLo : C.hideMid), [0.35, 1, 1]);

  R.own('head');
  // A broad, flat head with small amber eyes on top and a wide mouth.
  R.ell([0, 7, 11], [5.6, 3.2, 5.2], (x, y, z, t, u) => (Math.abs(y - 6) < 0.6 && z > 12 ? C.mouthLo : mud(x, y, z, t, u)));
  for (const s of [1, -1]) {
    R.ell([s * 3.2, 9.6, 12.2], 1.4, (x, y, z) => hide(x, y, z, 0.4));
    R.ell([s * 3.5, 10, 13], 1, C.gatorEye, true);
    R.set(s * 3.9, 10, 13.8, C.pupil);
  }
  // The lure-antennae: two long stalks curving forward from the brow, each ending in a glowing bulb.
  R.own('lure');
  for (const s of [1, -1]) {
    chain(R, [[s * 1.4, 9.6, 9], [s * 2.6, 15, 11.5], [s * 3.8, 17.6, 15.5], [s * 4, 15.8, 19]], [0.8, 0.6, 0.45, 0.35], (x, y, z, t) => (t > 0.7 ? C.peatHi : C.hideMid));
    R.ell([s * 4, 14.6, 19.4], 1.5, (x, y, z, t, u) => (u < 0.55 ? C.lanternHi : s > 0 ? C.lantern : C.wisp), true);
  }
  R.own('jaw');
  R.ell([0, 4.6, 11.4], [5.2, 1.7, 4.8], (x, y, z) => (y > 5.2 ? C.mouth : belly(x, y, z)));
  for (let k = 0; k < 5; k++) for (const s of [1, -1]) R.cap([s * (3.8 - k * 0.5), 5.4, 9 + k * 1.4], [s * (3.8 - k * 0.5), 6.6, 9.2 + k * 1.4], 0.4, 0.15, tooth);
  // Mud drooling from its lip.
  R.cap([1.5, 3.6, 14.5], [1.8, 1.6, 15], 0.5, 0.35, C.muckHi);

  for (const L of BLEGS) {
    const { s, z } = L;
    const knee = [s * 9, 5.6, z + 1];
    R.own(`${L.id}u`);
    R.cap([s * 5, 5.4, z], knee, 1.8, 1.4, (x, y, zz, t, u) => mud(x, y, zz, t, u));
    R.own(`${L.id}l`);
    R.cap(knee, [s * 10, 1, z + 2], 1.3, 1, (x, y, zz) => hide(x, y, zz));
    R.ell([s * 10.2, 0.6, z + 3], [2, 0.7, 2.2], C.hideLo);
    for (const dx of [-1, 0, 1]) R.cap([s * 10.2 + dx, 0.6, z + 4], [s * 10.2 + dx * 1.6, 0.4, z + 5.6], 0.45, 0.3, C.bellyHi);
  }
  return R;
}

const BOGLING_SPEC = [
  { id: 'body', parent: null, pivot: [0, 6, 0] },
  { id: 'tail', parent: 'body', pivot: [0, 5.6, -7] },
  { id: 'head', parent: 'body', pivot: [0, 6.6, 7] },
  { id: 'lure', parent: 'head', pivot: [0, 9.6, 9] },
  { id: 'jaw', parent: 'head', pivot: [0, 5.6, 8] },
  ...BLEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 5, 5.4, L.z] },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 9, 5.6, L.z + 1] },
  ]),
];

let boglingKind = null;
export function buildBogling() {
  if (!boglingKind) boglingKind = makeKind(sculptBogling(), BOGLING_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(boglingKind, mat);
  const parts = {
    body: g.body,
    head: g.head,
    jaw: g.jaw,
    lure: g.lure,
    tail: g.tail,
    legs: BLEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
  };
  return { root, mat, parts, tris: boglingKind.tris };
}
