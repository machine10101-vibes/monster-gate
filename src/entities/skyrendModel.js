import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from './beastKit.js';
import { SKY as C } from '../data/skyrend.js';

/**
 * Skyrend, the Tempest Gryphon, and the Stormfledglings that roost in its aerie. Both are sculpted with the beast
 * kit: one voxel body cut at its joints. +z is forward, +y is up, x > 0 is the creature's left. Design unit = one
 * voxel of S; the game scales the whole model up (SKYREND_SCALE, STORMFLEDGLING_SCALE).
 *
 * Skyrend is a colossal storm gryphon: the forequarters of an eagle (a deep white breast scalloped in slate, scaly
 * gold legs with hooked talons, a white-faced eagle's head with a great hooked gold beak and storm-gold eyes) and
 * the hindquarters of a lion (silver-grey fur dappled in slate, heavy haunches, padded paws, a long tail ending in a
 * tuft of storm cloud). A mane of storm-cloud feathers flecked with static hangs from its neck, and a crest of
 * copper lightning-rod quills rises from its crown, their tips crackling. Its wings, slate-blue above and barred
 * in white, carry lightning along their pinions. The wings are sculpted spread in rigs of their own, so they can
 * fold along its flanks or open to their full span.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const SKYREND_SCALE = 2;
export const STORMFLEDGLING_SCALE = 1.4;

const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const frac = (v) => v - Math.floor(v);

/** Slate-blue contour feathers laid like scales: each one pale at its rounded tip, darker at its root. */
function plume(x, y, z, dir = 1, hi = 0) {
  const row = Math.floor((z * dir + 200) / 2.6);
  const off = (row % 2) * 1.3;
  const f = frac((x + off + 100) / 2.6);
  const v = frac((z * dir + 200) / 2.6);
  let c = v > 0.72 && Math.abs(f - 0.5) < 0.38 ? C.slateHi : v < 0.2 ? C.slateLo : pick([C.slate, C.slateMid, C.slate], h(x / 2, y / 2, z / 2, 11));
  if (hi > 0) c = mix(c, C.slateHi, hi * 0.4);
  return jitter(c, 0.05, h(x, y, z, 12));
}
/** White breast feathers scalloped with slate. */
function breast(x, y, z) {
  const row = Math.floor((y + 200) / 2.4);
  const f = frac((x + (row % 2) * 1.2 + 100) / 2.4);
  const v = frac((y + 200) / 2.4);
  if (v < 0.18 && Math.abs(f - 0.5) < 0.3) return jitter(C.whiteLo, 0.05, h(x, y, z, 13));
  if (h(x / 3, y / 3, z / 3, 14) > 0.9) return C.slateHi;
  return jitter(v > 0.6 ? C.whiteHi : C.white, 0.04, h(x, y, z, 15));
}
/** Silver-grey lion fur with slate dapples, paler underneath. */
function fur(x, y, z, under = false) {
  if (under) return jitter(C.furHi, 0.05, h(x, y, z, 16));
  const dap = h(x / 4, y / 4, z / 4, 17) > 0.78;
  const streak = frac(y / 1.6 + Math.sin(z * 0.3) * 0.4) < 0.18;
  return jitter(dap ? C.slateMid : streak ? C.furLo : pick([C.fur, C.fur, C.furHi], h(x / 2, y / 2, z / 2, 18)), 0.05, h(x, y, z, 19));
}
/** Storm cloud: bruised grey-violet, darker underneath, flecked with sparks of static. */
function cloud(x, y, z) {
  const n = h(x / 2.5, y / 2.5, z / 2.5, 21);
  return jitter(n > 0.7 ? C.cloudHi : n > 0.35 ? C.cloudMid : n > 0.1 ? C.cloud : C.cloudLo, 0.05, h(x, y, z, 22));
}
/** Scaly gold legs: plates outlined in a darker gold. */
function scales(x, y, z) {
  const row = Math.floor((y + 100) / 1.6);
  const f = frac((x + z + (row % 2) * 0.8 + 100) / 1.6);
  const v = frac((y + 100) / 1.6);
  if (v < 0.2 || f < 0.15) return C.goldLo;
  return jitter(h(x, y, z, 23) > 0.75 ? C.goldHi : C.gold, 0.05, h(x, y, z, 24));
}
/** Copper, verdigris toward the root. */
const copper = (x, y, z, t) => jitter(t < 0.25 && h(x, y, z, 25) > 0.4 ? C.verdigris : t > 0.6 ? C.copperHi : C.copper, 0.05, h(x, y, z, 26));

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash);
}

/**
 * A flight feather from `root` to `tip`, flat in the wing's plane: a white shaft, slate vanes barred in white, a dark
 * tip. `storm` lights the shafts of the outer primaries with crawling lightning.
 */
function feather(R, root, tip, w, seed, { storm = 0, bars = 4.5, dark = 0 } = {}) {
  R.cap(root, tip, w, w * 0.45, (x, y, z, t, u) => {
    if (u < 0.2 && t > 0.05) {
      if (storm && h(x, y, z, seed) < storm && t > 0.3) return null;
      return C.whiteHi;
    }
    if (t > 0.9) return C.slateLo;
    const bar = frac(t * bars + seed * 0.37) < 0.36;
    const base = dark ? (bar ? C.whiteLo : C.slate) : bar ? C.slateMid : C.white;
    return jitter(u > 0.85 ? mix(base, C.slateLo, 0.35) : base, 0.04, h(x, y, z, seed + 1));
  }, [1, 0.32, 1]);
  if (storm) {
    // Lightning crawls along the shaft: a zigzag of glowing voxels from root to tip.
    const n = Math.ceil(Math.hypot(tip[0] - root[0], tip[2] - root[2]) * 1.2);
    for (let i = Math.floor(n * 0.3); i < n; i++) {
      if (h(i, seed, 3, 31) < 0.35) continue;
      const t = i / n;
      const zig = (frac(i * 0.25) < 0.5 ? 1 : -1) * w * 0.35;
      R.set(root[0] + (tip[0] - root[0]) * t + zig * 0.3, root[1] + (tip[1] - root[1]) * t + 0.4, root[2] + (tip[2] - root[2]) * t + zig, i % 3 ? C.bolt : C.boltHi, true);
    }
  }
}

// ---------------------------------------------------------------------------------------------- Skyrend

/** The wing's joints, left side (the right is the mirror): shoulder, elbow, wrist, the tip of the longest primary. */
export const WING = { shoulder: [13, 55, 14], elbow: [42, 58, 6], wrist: [68, 59, 12], tip: [100, 57, 0] };
const FORE = [
  { id: 'FL', s: 1 },
  { id: 'FR', s: -1 },
];
const HIND = [
  { id: 'HL', s: 1 },
  { id: 'HR', s: -1 },
];
const SX = (p, s) => [p[0] * s, p[1], p[2]];
const FLEG = { shoulder: [12, 36, 18], elbow: [13, 18, 22], foot: [13, 3, 25] };
const HLEG = { hip: [12, 42, -26], stifle: [14, 25, -18], hock: [14, 13, -32], paw: [14, 3, -27] };
const TAIL = [[0, 45, -34], [0, 40, -50], [0, 32, -63], [0, 26, -76]];

function sculptSkyrend() {
  const R = new Rig(-34, -1, -92, 34, 100, 66, 1);

  // The body: an eagle's deep breast and shoulders before, a lion's loins and haunches behind.
  R.own('body');
  R.ell([0, 43, 10], [16.5, 17, 20], (x, y, z, t, u) => (y > 44 ? plume(x, y, z, 1, (y - 44) / 16) : breast(x, y, z)));
  R.cap([0, 43, -2], [0, 44, -26], 15.5, 14, (x, y, z) => fur(x, y, z, y < 34));
  for (const s of [1, -1]) R.ell([s * 8.5, 43, -27], [9, 12, 11], (x, y, z) => fur(x, y, z, y < 34));
  // Where feather gives way to fur: a ragged edge of long slate feathers over the loins.
  for (let k = 0; k < 16; k++) {
    const a = (k / 15) * Math.PI;
    const x = Math.cos(a) * 14.5;
    const y = 43 + Math.sin(a) * 15;
    const len = 5 + h(k, 1, 1, 41) * 4;
    R.cap([x, y, -6], [x * 1.04, y - 1.5, -6 - len], 2.6, 0.8, (xx, yy, zz) => plume(xx, yy, zz, 1, 0.3), [1, 0.6, 1]);
  }
  // The breast: a great white shield of feathers, its lowest ones hanging in a fringe between the forelegs.
  R.ell([0, 40, 22], [13.5, 15, 11], breast);
  for (let k = 0; k < 9; k++) {
    const x = -8 + k * 2;
    R.cap([x, 30, 24], [x * 1.1, 24 - (k % 2) * 2, 22], 1.8, 0.6, breast);
  }

  // The tail: a lion's tail in three swaying segments, ending in a tuft of storm cloud that sparks.
  for (let i = 0; i < 3; i++) {
    R.own(`t${i + 1}`);
    R.cap(TAIL[i], TAIL[i + 1], 3.6 - i * 0.5, 3.1 - i * 0.5, (x, y, z) => fur(x, y, z, y < TAIL[i][1] - 2));
  }
  R.ell([0, 25, -80], [4.5, 4.5, 6.5], cloud);
  for (let k = 0; k < 10; k++) {
    const a = k * 0.63;
    R.cap([0, 25, -78], [Math.cos(a) * 4.5, 25 + Math.sin(a) * 4.5, -86 - (k % 3) * 1.5], 1.6, 0.4, cloud);
  }
  for (let k = 0; k < 8; k++) R.set(Math.cos(k) * 4, 25 + Math.sin(k * 1.7) * 4, -82 - (k % 3) * 2, k % 2 ? C.bolt : C.boltHi, true);

  // The neck, feathered white in front and slate behind, carrying the head high.
  R.own('neck');
  chain(R, [[0, 49, 22], [0, 58, 28], [0, 67, 34]], [11.5, 9.5, 8], (x, y, z) => (z > 30 - (y - 50) * 0.1 && Math.abs(x) < 7 ? breast(x, y, z) : plume(x, y, z, -1, 0.2)));
  // The mane of storm-cloud feathers hangs from it: its own part, so it can stream in the wind.
  R.own('mane');
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    const y0 = 52 + (k % 5) * 3.4;
    const z0 = 27 + (y0 - 52) * 0.45;
    const rx = Math.cos(a);
    if (Math.sin(a) > 0.55) continue;
    const r0 = 9.5 - (y0 - 52) * 0.16;
    const base = [rx * r0, y0, z0 + Math.sin(a) * r0];
    const len = 9 + h(k, 2, 2, 42) * 6;
    const tip = [rx * (r0 + len * 0.55), y0 - len * 0.55, z0 - len * 0.75 + Math.sin(a) * r0];
    R.cap(base, tip, 2.6, 0.6, (x, y, z, t) => (t > 0.85 && h(x, y, z, 43) > 0.55 ? C.cloudLo : cloud(x, y, z)));
    if (k % 3 === 0) R.set(tip[0], tip[1] + 0.5, tip[2], C.boltHi, true);
  }

  // The head: an eagle's, white-faced, with a slate crown and a heavy brow over storm-gold eyes.
  R.own('head');
  R.ell([0, 72, 40], [8.5, 8, 10], (x, y, z) => (y > 74 || z < 36 ? plume(x, y, z, -1, 0.3) : breast(x, y, z)));
  R.ell([0, 70, 44], [7, 5.5, 6], breast);
  for (const s of [1, -1]) {
    R.cap([s * 3.5, 77, 41], [s * 5.5, 76.5, 48], 2.6, 2, (x, y, z) => plume(x, y, z, 1, 0.5));
    R.ell([s * 6.4, 74.5, 46.5], [1.7, 1.9, 2], (x, y, z, t, u) => (u < 0.5 ? C.eyeHi : C.eye), true);
    // A slate streak back from the eye, as a falcon has.
    R.cap([s * 7, 73, 44], [s * 7.5, 70, 36], 1.4, 1, C.slateLo);
  }
  // The upper beak: a deep hooked bill of gold, its ridge bright.
  R.cap([0, 72.5, 48], [0, 70.5, 56], 4.6, 2.8, (x, y, z, t, u) => (y > 72.5 + t ? C.goldHi : u > 0.85 ? C.goldLo : jitter(C.gold, 0.04, h(x, y, z, 44))), [0.85, 1, 1]);
  chain(R, [[0, 70.5, 56], [0, 68.5, 60], [0, 64.5, 60.5]], [2.8, 1.8, 0.6], (x, y, z, t) => (t > 0.7 ? C.goldLo : C.goldHi), [0.8, 1, 1]);
  R.ell([0, 72, 48.5], [3.6, 2.6, 1.6], C.goldLo);
  for (const s of [1, -1]) R.set(s * 1.6, 72.5, 51, C.pad);
  // The lower beak: its own part, so it can open to scream.
  R.own('jaw');
  R.cap([0, 68.5, 47], [0, 66.5, 56], 3, 1.2, (x, y, z, t) => (t > 0.8 ? C.goldLo : C.gold), [0.8, 1, 1]);
  R.ell([0, 67.5, 45], [4.5, 2.4, 3.5], breast);

  // The crest: copper lightning-rod quills raked back from the crown, verdigris at the roots, their tips crackling.
  R.own('crest');
  R.ell([0, 79, 37], [4, 2.2, 6], (x, y, z) => plume(x, y, z, -1, 0.4));
  for (let k = 0; k < 7; k++) {
    const a = -0.9 + (k / 6) * 1.8;
    const base = [Math.sin(a) * 4, 79.5, 39 - Math.abs(a) * 3];
    const len = 14 - Math.abs(a) * 4;
    const tip = [Math.sin(a) * (5 + len * 0.55), 80 + len * 0.62, base[2] - len * 0.8];
    R.cap(base, tip, 1.3, 0.6, copper);
    // A coil of brighter copper halfway, and three glowing points at the tip.
    const mid = [0, 1, 2].map((j) => base[j] + (tip[j] - base[j]) * 0.55);
    R.ell(mid, 1.4, C.copperHi);
    R.set(tip[0], tip[1], tip[2], C.boltHi, true);
    R.set(tip[0], tip[1] + 1, tip[2] - 0.5, C.bolt, true);
    R.set(tip[0], tip[1] - 0.6, tip[2] - 1, C.bolt, true);
  }

  // The forelegs: an eagle's, feathered trousers over gold scaled shanks and great hooked talons.
  for (const L of FORE) {
    const { s } = L;
    const sh = SX(FLEG.shoulder, s);
    const el = SX(FLEG.elbow, s);
    const ft = SX(FLEG.foot, s);
    R.own(`${L.id}u`);
    R.cap(sh, el, 6.5, 4.6, (x, y, z) => (y > 30 ? plume(x, y, z, 1) : breast(x, y, z)));
    // The trouser feathers flare out over the knee.
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      R.cap([el[0] + Math.cos(a) * 3, el[1] + 3, el[2] + Math.sin(a) * 3], [el[0] + Math.cos(a) * 5.2, el[1] - 2.5, el[2] + Math.sin(a) * 5.2], 1.8, 0.6, breast);
    }
    R.own(`${L.id}l`);
    R.cap(el, ft, 3.2, 2.6, scales);
    R.ell([ft[0], 3, ft[2]], [3.6, 2.6, 3.6], scales);
    // Three toes forward, one back, each ending in a hooked talon.
    const toes = [[s * 3.5, 1.6, 9], [0, 1.6, 10.5], [-s * 3.5, 1.6, 9], [0, 2.2, -7]];
    toes.forEach(([dx, dy, dz], i) => {
      const end = [ft[0] + dx, dy, ft[2] + dz];
      R.cap([ft[0], 2.4, ft[2]], end, 1.7, 1.3, scales);
      const back = i === 3 ? -1 : 1;
      chain(R, [end, [end[0], end[1] + 0.6, end[2] + back * 2.2], [end[0], end[1] - 1.2, end[2] + back * 3.4]], [1.2, 0.9, 0.3], (x, y, z, t) => (t > 0.75 ? C.goldLo : C.goldHi));
    });
  }

  // The hind legs: a lion's, heavy-thighed, the hocks high, the paws padded and clawed in gold.
  for (const L of HIND) {
    const { s } = L;
    const hp = SX(HLEG.hip, s);
    const st = SX(HLEG.stifle, s);
    const hk = SX(HLEG.hock, s);
    const pw = SX(HLEG.paw, s);
    R.own(`${L.id}u`);
    R.cap(hp, st, 9, 6, (x, y, z) => fur(x, y, z, Math.abs(x) < 11));
    R.own(`${L.id}l`);
    R.cap(st, hk, 5, 3.6, (x, y, z) => fur(x, y, z));
    R.cap(hk, pw, 3.6, 3.4, (x, y, z) => fur(x, y, z, z > -30));
    R.ell([pw[0], 2.8, pw[2] + 2], [4.6, 3, 5.6], (x, y, z) => fur(x, y, z, y < 1.4));
    for (let k = 0; k < 4; k++) {
      const dx = (k - 1.5) * 2.2;
      R.ell([pw[0] + dx, 1.8, pw[2] + 6.4], [1.3, 1.5, 1.6], (x, y, z) => (y < 1 ? C.pad : fur(x, y, z)));
      R.cap([pw[0] + dx, 2.2, pw[2] + 7.4], [pw[0] + dx, 0.6, pw[2] + 8.8], 0.6, 0.25, C.goldHi);
    }
  }
  return R;
}

/**
 * One wing, sculpted fully spread in the plane of the back, side 1 (left) or -1 (right): a leading edge of coverts
 * over three bones (arm, forearm, hand), long tertials and secondaries behind them, and nine primaries fanning out
 * from the hand, their shafts alive with lightning.
 */
function sculptWing(s) {
  const R = new Rig(s > 0 ? 4 : -114, 40, -56, s > 0 ? 114 : -4, 74, 26, 1);
  const P = Object.fromEntries(Object.entries(WING).map(([k, v]) => [k, SX(v, s)]));
  const along = (a, b, t) => [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t);
  // The arm: thick coverts over the bone, and long tertials behind.
  R.own('w1');
  R.cap(P.shoulder, P.elbow, 5.5, 4, (x, y, z) => plume(x, y, z, 1, 0.2), [1, 0.75, 1]);
  for (let k = 0; k < 7; k++) {
    const t = 0.12 + k * 0.13;
    const root = along(P.shoulder, P.elbow, t);
    feather(R, [root[0], root[1] - 0.6, root[2] - 2], [root[0] + s * 3, root[1] - 2, root[2] - 26 - k * 0.8], 3.6, 100 + k, { dark: 1, bars: 3.5 });
    // Coverts: a row of short slate feathers over the roots.
    R.cap([root[0], root[1] + 0.6, root[2] - 1], [root[0] + s * 1.5, root[1] + 0.2, root[2] - 10], 3.2, 1.6, (x, y, z) => plume(x, y, z, 1, 0.1), [1, 0.4, 1]);
  }
  // The forearm: secondaries, long and barred.
  R.own('w2');
  R.cap(P.elbow, P.wrist, 4, 3.2, (x, y, z) => plume(x, y, z, 1, 0.3), [1, 0.75, 1]);
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    const root = along(P.elbow, P.wrist, t);
    feather(R, [root[0], root[1] - 0.6, root[2] - 1.5], [root[0] + s * (2 + t * 4), root[1] - 2.4, root[2] - 31 - Math.sin(t * Math.PI) * 3], 3.4, 120 + k);
    R.cap([root[0], root[1] + 0.6, root[2] - 1], [root[0] + s * 1.5, root[1] + 0.3, root[2] - 11], 3, 1.4, (x, y, z) => plume(x, y, z, 1, 0.15), [1, 0.4, 1]);
  }
  // The hand: nine primaries fanning from back-and-out to straight out, the longest at the tip.
  R.own('w3');
  R.cap(P.wrist, P.tip, 3.2, 1.4, (x, y, z) => plume(x, y, z, 1, 0.4), [1, 0.75, 1]);
  R.ell(P.wrist, [4, 3, 4], (x, y, z) => plume(x, y, z, 1, 0.3));
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    const root = along(P.wrist, [P.tip[0] - s * 10, P.tip[1], P.tip[2] + 4], t);
    // From back (-z) toward straight out (+x for the left wing), measured from out.
    const phi = 1.25 - t * 1.13;
    const len = 32 + t * 14;
    const tip = [root[0] + s * Math.cos(phi) * len, root[1] - 3 + t * 1.5, root[2] - Math.sin(phi) * len];
    feather(R, [root[0], root[1] - 0.5, root[2] - 1], tip, 3.1, 140 + k, { storm: 0.18 + t * 0.2, bars: 5, dark: k % 2 });
    R.cap([root[0], root[1] + 0.5, root[2]], [root[0] + s * 4, root[1] + 0.2, root[2] - 8], 2.6, 1.2, (x, y, z) => plume(x, y, z, 1, 0.2), [1, 0.4, 1]);
  }
  return R;
}

const SKYREND_SPEC = [
  { id: 'body', parent: null, pivot: [0, 42, 0] },
  { id: 't1', parent: 'body', pivot: TAIL[0] },
  { id: 't2', parent: 't1', pivot: TAIL[1] },
  { id: 't3', parent: 't2', pivot: TAIL[2] },
  { id: 'neck', parent: 'body', pivot: [0, 49, 22] },
  { id: 'mane', parent: 'neck', pivot: [0, 58, 30] },
  { id: 'head', parent: 'neck', pivot: [0, 67, 35] },
  { id: 'jaw', parent: 'head', pivot: [0, 68.5, 46] },
  { id: 'crest', parent: 'head', pivot: [0, 79, 38] },
  ...FORE.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: SX(FLEG.shoulder, L.s) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: SX(FLEG.elbow, L.s) },
  ]),
  ...HIND.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: SX(HLEG.hip, L.s) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: SX(HLEG.stifle, L.s) },
  ]),
];
const wingSpec = (s) => [
  { id: 'w1', parent: null, pivot: SX(WING.shoulder, s) },
  { id: 'w2', parent: 'w1', pivot: SX(WING.elbow, s) },
  { id: 'w3', parent: 'w2', pivot: SX(WING.wrist, s) },
];

/** Gives a part's solid meshes their own material (the crest), so it can be lit alone. */
function ownMat(group, mat) {
  group.children.forEach((c) => {
    if (c.isMesh && c.castShadow) c.material = mat;
  });
}

let skyrendKind = null;
let wingKinds = null;
export function buildSkyrend() {
  if (!skyrendKind) {
    skyrendKind = makeKind(sculptSkyrend(), SKYREND_SPEC, S, { cullGlow: true });
    wingKinds = [1, -1].map((s) => makeKind(sculptWing(s), wingSpec(s), S, { cullGlow: true }));
  }
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(skyrendKind, mat);
  // The crest of copper quills glows on its own before every strike.
  const crestMat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  ownMat(g.crest, crestMat);
  const body = SKYREND_SPEC[0].pivot;
  const wings = [1, -1].map((side, i) => {
    const w = instantiate(wingKinds[i], mat);
    // The wing rig is in creature space: hang it from the body so it rides every bob and turn.
    w.root.position.set(-body[0] * S, -body[1] * S, -body[2] * S);
    g.body.add(w.root);
    const a = w.groups.w1;
    a.rotation.order = 'ZYX';
    // Points on the wing for the lightning that crackles along it: the wrist, and the tip of the longest primary.
    const wrist = new THREE.Object3D();
    w.groups.w3.add(wrist);
    const tip = new THREE.Object3D();
    tip.position.set((WING.tip[0] - WING.wrist[0]) * side * S, (WING.tip[1] - WING.wrist[1]) * S, (WING.tip[2] - 14 - WING.wrist[2]) * S);
    w.groups.w3.add(tip);
    return { a, b: w.groups.w2, c: w.groups.w3, side, wrist, tip };
  });
  const tipOf = new THREE.Object3D();
  g.crest.add(tipOf);
  tipOf.position.set(0, 10 * S, -8 * S);
  const parts = {
    body: g.body,
    neck: g.neck,
    mane: g.mane,
    head: g.head,
    jaw: g.jaw,
    crest: g.crest,
    crestTip: tipOf,
    tail: [g.t1, g.t2, g.t3],
    wings,
    // side: +1 left, -1 right; fore: the eagle's legs, hind: the lion's.
    fore: FORE.map((L) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s })),
    hind: HIND.map((L) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s })),
    crestMat,
  };
  const tris = skyrendKind.tris + wingKinds[0].tris + wingKinds[1].tris;
  return { root, mat, parts, tris };
}

// ----------------------------------------------------------------------------------------- Stormfledgling

const FLEGS = [
  { id: 'FL', s: 1, fore: true },
  { id: 'FR', s: -1, fore: true },
  { id: 'HL', s: 1, fore: false },
  { id: 'HR', s: -1, fore: false },
];
/** Scruffy grey down sticking out in tufts, with pin feathers coming through. */
function down(x, y, z) {
  const n = h(x / 1.5, y / 1.5, z / 1.5, 61);
  return jitter(n > 0.75 ? C.whiteLo : n > 0.4 ? C.cloudHi : n > 0.15 ? C.furHi : C.cloudMid, 0.06, h(x, y, z, 62));
}

function sculptFledgling() {
  const R = new Rig(-17, -1, -22, 17, 32, 26, 1);
  R.own('body');
  // A round, scruffy body of down, a white bib, lion haunches behind.
  R.ell([0, 13, 0], [8, 7.5, 10], down);
  R.ell([0, 12, 6], [6.5, 7, 5], (x, y, z) => (h(x, y, z, 63) > 0.8 ? C.whiteLo : C.white));
  for (const s of [1, -1]) R.ell([s * 4.5, 11, -7], [4.2, 5.5, 5], (x, y, z) => fur(x, y, z, y < 8));
  // Tufts of down sticking out every which way.
  for (let k = 0; k < 40; k++) {
    const a = h(k, 1, 1, 64) * Math.PI * 2;
    const e = (h(k, 2, 2, 65) - 0.3) * 1.6;
    const p = [Math.cos(a) * Math.cos(e) * 7.5, 13 + Math.sin(e) * 7, Math.sin(a) * Math.cos(e) * 9.5];
    R.cap(p, [p[0] * 1.22, p[1] + (p[1] - 13) * 0.22 + 0.6, p[2] * 1.18], 1.2, 0.4, down);
  }
  // Pin feathers coming through on the back: slate sheaths, each with a spark of static at its tip.
  for (let k = 0; k < 11; k++) {
    const x = ((k % 4) - 1.5) * 2.6;
    const z = 3 - Math.floor(k / 4) * 4.2;
    const base = [x, 19, z];
    const tip = [x * 1.3, 23 + (k % 3), z - 3];
    R.cap(base, tip, 0.8, 0.4, (xx, yy, zz, t) => (t < 0.3 ? C.copper : C.slate));
    R.set(tip[0], tip[1] + 0.5, tip[2], k % 2 ? C.bolt : C.boltHi, true);
  }
  // A short lion's tail with a wisp of cloud.
  R.own('tail');
  R.cap([0, 12, -9], [0, 10, -15], 1.6, 1.2, (x, y, z) => fur(x, y, z));
  R.cap([0, 10, -15], [0, 12, -20], 1.2, 0.9, (x, y, z) => fur(x, y, z));
  R.ell([0, 12.5, -21], [2.2, 2.2, 2.6], cloud);
  R.set(0, 14.5, -21, C.boltHi, true);

  // The head: too big for it, white-faced, a fuzzy slate crown and an oversized gold beak.
  R.own('head');
  R.ell([0, 21, 11], [5.6, 5.4, 6], (x, y, z) => (y > 22.5 || z < 8 ? down(x, y, z) : C.white));
  for (const s of [1, -1]) {
    R.ell([s * 3.4, 22, 15], [1.3, 1.5, 1.2], (x, y, z, t, u) => (u < 0.5 ? C.eyeHi : C.eye), true);
    R.cap([s * 2, 25, 11], [s * 3, 27.5, 8], 0.9, 0.4, down);
  }
  R.cap([0, 21, 16], [0, 19.5, 21], 2.6, 1.2, (x, y, z) => (y > 21 ? C.goldHi : C.gold), [0.85, 1, 1]);
  R.cap([0, 19.5, 21], [0, 17.5, 21.5], 1.2, 0.4, C.goldLo);
  R.ell([0, 21, 16.2], [2.2, 1.6, 1], C.goldLo);
  // Three copper pin quills sprouting on the crown, each with a spark.
  for (const [dx, len] of [[-1.6, 3.5], [0, 5], [1.6, 3.5]]) {
    R.cap([dx, 26, 10], [dx * 1.5, 26 + len, 10 - len * 0.6], 0.7, 0.35, copper);
    R.set(dx * 1.5, 26.6 + len, 10 - len * 0.6, C.boltHi, true);
  }
  R.own('jaw');
  R.cap([0, 18.4, 15.6], [0, 17.6, 19.5], 1.6, 0.6, C.gold, [0.8, 1, 1]);

  // Stubby wings, half grown: down over the arm, a few slate flight feathers coming in.
  for (const s of [1, -1]) {
    R.own(s > 0 ? 'WL' : 'WR');
    R.cap([s * 7, 17, 3], [s * 10, 15, -4], 2.6, 2, down);
    for (let k = 0; k < 5; k++) {
      const z = 2 - k * 1.8;
      R.cap([s * (7.5 + k * 0.5), 16, z], [s * (11 + k * 0.4), 11 - k * 0.3, z - 3 - k * 0.6], 1.3, 0.6, (x, y, zz, t) => (t > 0.7 ? C.slateLo : k % 2 ? C.slate : C.slateMid), [1, 1, 0.6]);
    }
    R.set(s * 12, 11, -6, C.bolt, true);
  }

  // Legs: gold eagle's legs before, grey lion's legs behind.
  for (const L of FLEGS) {
    const { s } = L;
    R.own(L.id);
    if (L.fore) {
      R.cap([s * 4, 9, 6], [s * 4.5, 1.5, 7], 1.4, 1.1, scales);
      for (const [dx, dz] of [[s * 1.6, 3], [0, 3.5], [-s * 1.6, 3], [0, -2]]) {
        R.cap([s * 4.5, 1, 7], [s * 4.5 + dx, 0.6, 7 + dz], 0.8, 0.6, scales);
        R.set(s * 4.5 + dx, 0.2, 7 + dz + Math.sign(dz) * 0.8, C.goldLo);
      }
    } else {
      R.cap([s * 4.5, 9, -7], [s * 5, 1.5, -7.5], 2.2, 1.6, (x, y, z) => fur(x, y, z));
      R.ell([s * 5, 1.2, -6.5], [1.8, 1.2, 2.2], (x, y, z) => (y < 0.6 ? C.pad : fur(x, y, z)));
    }
  }
  return R;
}

const FLEDGLING_SPEC = [
  { id: 'body', parent: null, pivot: [0, 12, 0] },
  { id: 'tail', parent: 'body', pivot: [0, 12, -9] },
  { id: 'head', parent: 'body', pivot: [0, 17, 8] },
  { id: 'jaw', parent: 'head', pivot: [0, 18.6, 15] },
  { id: 'WL', parent: 'body', pivot: [7, 17, 3] },
  { id: 'WR', parent: 'body', pivot: [-7, 17, 3] },
  ...FLEGS.map((L) => ({ id: L.id, parent: 'body', pivot: L.fore ? [L.s * 4, 9, 6] : [L.s * 4.5, 9, -7] })),
];

let fledgeKind = null;
export function buildStormfledgling() {
  if (!fledgeKind) fledgeKind = makeKind(sculptFledgling(), FLEDGLING_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(fledgeKind, mat);
  const parts = {
    body: g.body,
    tail: g.tail,
    head: g.head,
    jaw: g.jaw,
    wings: [{ g: g.WL, side: 1 }, { g: g.WR, side: -1 }],
    legs: FLEGS.map((L) => ({ g: g[L.id], side: L.s, fore: L.fore })),
  };
  return { root, mat, parts, tris: fledgeKind.tris };
}
