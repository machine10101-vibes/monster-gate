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
 * Skyrend is a colossal storm gryphon: the forequarters of an eagle (a deep white breast barred in slate, scaly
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

/** Colours of the sculpt alone (the shared palette in src/data/skyrend.js is also the gear's and the server's). */
const X = {
  // Horn: the hook of the beak and the claws.
  horn: 0x24222c,
  hornHi: 0x565468,
  // The bare yellow skin at the root of the beak, and a chick's gape.
  cere: 0xffe680,
  // The darkest feather tips, the falcon's moustache, the mask of a fledgling.
  ink: 0x172032,
  // Storm-tabby stripes on the lion's fur.
  stripe: 0x4a5262,
  // The bold marks a hunter reads from above: the dark line down the spine and the bars across the loins.
  mark: 0x2c3446,
};

/**
 * Slate-blue contour feathers laid in overlapping rows, pointing back and down: each one shadowed at its root where
 * the row before covers it, and edged pale round its tip.
 */
function plume(x, y, z, dir = 1, hi = 0) {
  const P = 4.2;
  const a = (z * dir + y * 0.5 + 200) / P;
  const row = Math.floor(a);
  const v = a - row;
  const f = frac((x + y * 0.9 + (row % 2) * (P / 2) + 100) / P);
  const side = Math.abs(f - 0.5);
  let c;
  if (v < 0.24) c = side < 0.36 - v * 0.5 ? C.slateHi : C.slateLo;
  else if (v > 0.8 || side > 0.46) c = C.slateLo;
  else c = mix(C.slateMid, C.slate, v);
  if (hi > 0) c = mix(c, C.slateHi, hi * 0.3);
  return jitter(c, 0.04, h(x, y, z, 12));
}
/** Plain white feathers: the face, the throat, the trousers. */
const bib = (x, y, z) => jitter(h(x / 2, y / 2, z / 2, 13) > 0.7 ? C.whiteHi : C.white, 0.03, h(x, y, z, 15));
/** White breast feathers barred with slate chevrons, as a great falcon's are. */
function breast(x, y, z) {
  const a = (y + Math.abs(x) * 0.45 + 200) / 4.6;
  const row = Math.floor(a);
  const v = a - row;
  if (v < 0.26 && h(x / 2.5, row, z / 4, 14) > 0.16) return jitter(v < 0.12 ? C.slate : C.slateMid, 0.04, h(x, y, z, 13));
  return jitter(v > 0.62 ? C.whiteHi : v < 0.36 ? C.whiteLo : C.white, 0.03, h(x, y, z, 15));
}
/** Silver-grey lion fur, storm-striped like a tabby along the flank, paler underneath. */
function fur(x, y, z, under = false) {
  if (under) return jitter(C.furHi, 0.05, h(x, y, z, 16));
  const stripe = frac((z + y * 0.45 + Math.sin(y * 0.35) * 1.2 + 100) / 6.5) < 0.24 && h(x / 3, y / 5, z / 3, 17) > 0.25;
  const streak = frac(y / 1.6 + Math.sin(z * 0.3) * 0.4) < 0.18;
  return jitter(stripe ? X.stripe : streak ? C.furLo : pick([C.fur, C.fur, C.furHi], h(x / 2, y / 2, z / 2, 18)), 0.04, h(x, y, z, 19));
}
/**
 * The top of the lion's back, as the hunter's camera sees it: clean silver fur with a dark line down the spine and
 * broad storm-dark bars swept back from it, like the bars of the flight feathers.
 */
function furBack(x, y, z, top) {
  if (y < top) return fur(x, y, z, false);
  const ax = Math.abs(x);
  if (ax < 1.7) return jitter(X.mark, 0.04, h(x, y, z, 19));
  const bar = frac((z - ax * 0.55 + 200) / 8.5);
  if (bar < 0.3 && ax < 12.5) return jitter(bar < 0.06 || bar > 0.24 ? X.stripe : X.mark, 0.04, h(x, y, z, 19));
  return jitter(h(x / 2, y / 2, z / 2, 18) > 0.6 ? C.furHi : C.fur, 0.035, h(x, y, z, 19));
}
/**
 * The mantle between the wings from above: slate contour feathers crossed by two pale chevrons that point down the
 * spine, each edged dark behind, so the back reads at a glance from the hunter's camera.
 */
function mantle(x, y, z, hi) {
  const v = z + Math.abs(x) * 0.85;
  for (const [at, wide] of [[19, 2.6], [6.5, 2]]) {
    const d = v - at;
    if (d > 0 && d < wide) return jitter(d > wide * 0.5 ? C.whiteHi : C.white, 0.03, h(x, y, z, 15));
    if (d <= 0 && d > -1.3) return jitter(X.ink, 0.03, h(x, y, z, 15));
  }
  return plume(x, y, z, 1, hi);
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
/** Horn: near black, catching the light along its upper edge. */
const horn = (top) => (x, y, z, t) => (t < 0.12 ? C.goldLo : y > top ? X.hornHi : X.horn);

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash);
}

/**
 * A flight feather from `root` to `tip`, flat in the wing's plane. Every feather of the wing is banded at the same
 * places along its length (slate barred darker, one broad white bar, a dark end with a pale fringe), so the bands
 * of neighbours join into clean arcs across the wing instead of a checker. `dark` is a primary: deeper slate, a
 * narrower bar. `storm` runs a thread of lightning along the outer half of its shaft.
 */
function feather(R, root, tip, w, seed, { storm = false, dark = 0 } = {}) {
  R.cap(root, tip, w, w * 0.5, (x, y, z, t, u) => {
    let c;
    if (t > 0.965) c = C.whiteLo;
    else if (t > 0.8) c = X.ink;
    else if (t > (dark ? 0.7 : 0.62)) c = dark ? C.whiteLo : C.white;
    else if (t > (dark ? 0.64 : 0.56)) c = C.slateLo;
    else c = frac(t * 6.5) < 0.26 ? C.slateLo : dark ? C.slate : t < 0.3 ? C.slate : C.slateMid;
    if (u < 0.2 && t > 0.05) c = mix(c, C.whiteHi, 0.28);
    else if (u > 0.8) c = mix(c, X.ink, 0.5);
    return jitter(c, 0.03, h(x, y, z, seed + 1));
  }, [1, 0.32, 1]);
  if (storm) {
    const n = Math.ceil(Math.hypot(tip[0] - root[0], tip[2] - root[2]));
    // (It stops short of the feather's dark end, which is a part of its own and charges by itself.)
    for (let i = Math.floor(n * 0.45); i < n * 0.75; i++) {
      if (i % 5 === 4) continue;
      const t = i / n;
      R.set(root[0] + (tip[0] - root[0]) * t, root[1] + (tip[1] - root[1]) * t + 0.4, root[2] + (tip[2] - root[2]) * t, i % 3 ? C.bolt : C.boltHi, true);
    }
  }
}
/** A covert: a short broad feather lying over the roots of the row behind it, pale-fringed at its tip. */
function covert(R, root, tip, w, seed, lo, hi, bar = false) {
  // `bar`: the greater coverts end in white behind a dark line, which joins into one pale bar across the open wing.
  R.cap(root, tip, w, w * 0.55, (x, y, z, t, u) => jitter(bar && t > 0.8 ? C.white : bar && t > 0.68 ? X.ink : t > 0.84 ? C.slateHi : t > 0.7 || u > 0.84 ? C.slateLo : mix(lo, hi, t), 0.035, h(x, y, z, seed)), [1, 0.4, 1]);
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
  const R = new Rig(-34, -1, -92, 34, 100, 68, 1);

  // The body: an eagle's deep breast and shoulders before, a lion's loins and haunches behind.
  R.own('body');
  R.ell([0, 43, 10], [16.5, 17, 20], (x, y, z) => (y > 47 - Math.abs(x) * 0.35 ? (y > 53 ? mantle(x, y, z, (y - 44) / 16) : plume(x, y, z, 1, (y - 44) / 16)) : breast(x, y, z)));
  R.cap([0, 43, -2], [0, 44, -26], 15.5, 14, (x, y, z) => (y < 34 ? fur(x, y, z, true) : furBack(x, y, z, 51)));
  for (const s of [1, -1]) R.ell([s * 8.5, 43, -27], [9, 12, 11], (x, y, z) => (y < 34 ? fur(x, y, z, true) : furBack(x, y, z, 50)));
  // Where feather gives way to fur: a ragged edge of long slate feathers over the loins, dark at their tips.
  for (let k = 0; k < 16; k++) {
    const a = (k / 15) * Math.PI;
    const x = Math.cos(a) * 14.5;
    const y = 43 + Math.sin(a) * 15;
    const len = 6 + h(k, 1, 1, 41) * 5;
    R.cap([x, y, -6], [x * 1.05, y - 1.5, -6 - len], 2.8, 0.8, (xx, yy, zz, t) => (t > 0.8 ? X.ink : t > 0.52 ? (t > 0.66 ? C.whiteHi : C.white) : t > 0.44 ? C.slateLo : plume(xx, yy, zz, 1, 0.3)), [1, 0.6, 1]);
  }
  // The breast: a great white shield of barred feathers, its lowest ones hanging in a fringe between the forelegs.
  R.ell([0, 40, 22], [13.5, 15, 11], breast);
  for (let k = 0; k < 9; k++) {
    const x = -8 + k * 2;
    R.cap([x, 30, 24], [x * 1.1, 24 - (k % 2) * 2, 22], 1.8, 0.6, (xx, yy, zz, t) => (t > 0.7 ? C.slateMid : bib(xx, yy, zz)));
  }
  // Copper quills stand along its spine between the wings, the last of the crest.
  for (let k = 0; k < 5; k++) {
    const z = 15 - k * 5;
    const len = 6.5 - k * 0.8;
    const tip = [0, 60 + len * 0.75, z - len * 0.85];
    R.cap([0, 58.5, z], tip, 1.3, 0.5, copper, [0.7, 1, 1]);
    R.set(tip[0], tip[1], tip[2], k % 2 ? C.bolt : C.boltHi, true);
  }

  // The tail: a lion's tail in three swaying segments, ending in a heavy tuft of storm cloud that sparks.
  for (let i = 0; i < 3; i++) {
    R.own(`t${i + 1}`);
    // Ringed dark, the rings closer and darker toward the tuft.
    R.cap(TAIL[i], TAIL[i + 1], 3.6 - i * 0.5, 3.1 - i * 0.5, (x, y, z, t) => (frac((i + t) * 2.34 + 0.2) < 0.3 + i * 0.04 ? jitter(i ? X.mark : X.stripe, 0.04, h(x, y, z, 19)) : fur(x, y, z, y < TAIL[i][1] - 2)));
  }
  R.ell([0, 25, -80], [5.6, 5.6, 7.5], cloud);
  for (let k = 0; k < 14; k++) {
    const a = k * 0.63;
    R.cap([0, 25, -78], [Math.cos(a) * 6, 25 + Math.sin(a) * 6, -86 - (k % 3) * 1.8], 1.8, 0.4, (x, y, z, t) => (t > 0.8 ? C.cloudLo : cloud(x, y, z)));
  }
  for (let k = 0; k < 10; k++) R.set(Math.cos(k) * 5, 25 + Math.sin(k * 1.7) * 5, -82 - (k % 3) * 2.4, k % 2 ? C.bolt : C.boltHi, true);

  // The neck, feathered white in front and slate behind, carrying the head high.
  R.own('neck');
  chain(R, [[0, 49, 22], [0, 58, 28], [0, 67, 34]], [11.5, 9.5, 8], (x, y, z) => (z > 30 - (y - 50) * 0.1 && Math.abs(x) < 7 ? (y > 60 ? bib(x, y, z) : breast(x, y, z)) : plume(x, y, z, 1, 0.2)));
  // The mane of storm-cloud feathers hangs from it in two ruffs: its own part, so it can stream in the wind.
  R.own('mane');
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * Math.PI * 2;
    const y0 = 51 + (k % 5) * 3.4;
    const z0 = 27 + (y0 - 52) * 0.45;
    const rx = Math.cos(a);
    if (Math.sin(a) > 0.5) continue;
    const r0 = 10 - (y0 - 52) * 0.16;
    const base = [rx * r0, y0, z0 + Math.sin(a) * r0];
    const len = 11 + h(k, 2, 2, 42) * 7;
    const tip = [rx * (r0 + len * 0.6), y0 - len * 0.55, z0 - len * 0.75 + Math.sin(a) * r0];
    R.cap(base, tip, 3, 0.7, (x, y, z, t) => (t > 0.82 ? C.cloudLo : t < 0.22 ? C.cloudHi : cloud(x, y, z)));
    if (k % 3 === 0) R.set(tip[0], tip[1], tip[2], C.boltHi, true);
  }
  // Copper quills down the nape, standing through the mane.
  for (let k = 0; k < 3; k++) {
    const y0 = 66 - k * 5;
    const z0 = 25.5 - k * 2.6;
    const len = 8 - k;
    const tip = [0, y0 + len * 0.5, z0 - len * 0.95];
    R.cap([0, y0, z0], tip, 1.4, 0.5, copper, [0.7, 1, 1]);
    R.set(tip[0], tip[1], tip[2], k % 2 ? C.boltHi : C.bolt, true);
  }

  // The head: an eagle's, white-faced under a dark slate crown, with a heavy scowling brow over storm-gold eyes.
  R.own('head');
  R.ell([0, 73, 41], [9.2, 8.4, 10.5], (x, y, z) => (y > 76 - Math.max(0, z - 44) * 0.3 || z < 35.5 ? plume(x, y, z, 1, 0.1) : bib(x, y, z)));
  R.ell([0, 70.5, 45], [7.4, 5.8, 6.4], bib);
  for (const s of [1, -1]) {
    // A dark streak back from the eye and a moustache down the cheek, as a falcon has.
    R.cap([s * 7.6, 74.4, 44], [s * 7.8, 73, 34.5], 1.5, 1.1, X.ink);
    R.cap([s * 7.3, 72.6, 46], [s * 7.6, 66.6, 42.5], 1.6, 0.8, X.ink);
    // The brow: a ridge of dark feathers raked down toward the beak.
    R.cap([s * 3.6, 79.2, 39], [s * 6.6, 76.6, 50.5], 3, 2.2, (x, y, z) => (y > 78.4 - (z - 40) * 0.2 ? C.slate : X.ink));
    // The eye: lit from inside, a slit of a pupil.
    R.ell([s * 7.3, 74.2, 47.2], [1.7, 1.8, 2.3], (x, y, z, t, u) => (u < 0.55 ? C.eyeHi : C.eye), true);
    for (const dy of [0, 1]) R.set(s * 8.4 + (s < 0 ? -0.1 : 0), 73.6 + dy, 47.4, X.horn);
    // An ear tuft swept out and back behind the brow.
    R.cap([s * 7, 77, 36.5], [s * 14.5, 83.5, 26.5], 2.6, 0.5, (x, y, z, t) => (t > 0.7 ? X.ink : t > 0.55 ? C.slateHi : plume(x, y, z, 1, 0.2)), [1, 1, 0.7]);
    R.cap([s * 7.5, 76, 36.5], [s * 12, 79, 28.5], 1.6, 0.5, (x, y, z, t) => (t > 0.75 ? C.slateLo : bib(x, y, z)), [1, 1, 0.7]);
  }
  // The upper beak: bare yellow at its root, a deep gold bill with a bright ridge, and a long black hook.
  R.cap([0, 72.6, 49], [0, 70.8, 58.5], 5.2, 3.5, (x, y, z, t, u) => {
    if (t < 0.24) return jitter(X.cere, 0.03, h(x, y, z, 44));
    if (y > 73.4 - (z - 49) * 0.2 && Math.abs(x) < 1.6) return C.goldHi;
    const c = u > 0.86 && y < 70.5 ? C.goldLo : jitter(C.gold, 0.04, h(x, y, z, 44));
    return c;
  }, [0.82, 1, 1]);
  chain(R, [[0, 70.8, 58.5], [0, 69, 62.2], [0, 65.2, 63.2], [0, 62, 62.2]], [3.5, 2.3, 1.1, 0.35], (x, y, z, t) => (t < 0.3 ? (y > 71.5 ? C.goldHi : C.gold) : t < 0.5 ? mix(C.goldLo, X.horn, (t - 0.3) / 0.2) : z > 63.4 ? X.hornHi : X.horn), [0.8, 1, 1]);
  for (const s of [1, -1]) {
    R.set(s * 3.3 + (s < 0 ? -0.5 : 0), 73.6, 51, X.horn);
    R.set(s * 3.3 + (s < 0 ? -0.5 : 0), 73.6, 52, X.horn);
  }
  // The lower beak: its own part, so it can open to scream.
  R.own('jaw');
  R.cap([0, 68.3, 47], [0, 66.6, 58], 3.3, 1.4, (x, y, z, t) => (t > 0.75 ? X.horn : y > 68.6 ? C.goldLo : C.gold), [0.8, 1, 1]);
  R.ell([0, 67.2, 45], [4.8, 2.6, 3.8], bib);

  // The crest: copper lightning-rod quills raked back from the crown, verdigris at the roots, their tips crackling.
  R.own('crest');
  R.ell([0, 80, 37], [4, 2.2, 6], (x, y, z) => plume(x, y, z, 1, 0.3));
  for (let k = 0; k < 7; k++) {
    const a = -0.9 + (k / 6) * 1.8;
    const base = [Math.sin(a) * 4, 80.5, 39 - Math.abs(a) * 3];
    const len = 16 - Math.abs(a) * 5;
    const tip = [Math.sin(a) * (5 + len * 0.5), 81 + len * 0.62, base[2] - len * 0.8];
    R.cap(base, tip, 1.5, 0.6, copper);
    // A coil of brighter copper halfway, and three glowing points at the tip.
    const mid = [0, 1, 2].map((j) => base[j] + (tip[j] - base[j]) * 0.55);
    R.ell(mid, 1.5, C.copperHi);
    R.set(tip[0], tip[1], tip[2], C.boltHi, true);
    R.set(tip[0], tip[1] + 1, tip[2] - 0.5, C.bolt, true);
    R.set(tip[0], tip[1] - 0.6, tip[2] - 1, C.bolt, true);
  }

  // The forelegs: an eagle's, barred feather trousers over gold scaled shanks and great hooked talons.
  for (const L of FORE) {
    const { s } = L;
    const sh = SX(FLEG.shoulder, s);
    const el = SX(FLEG.elbow, s);
    const ft = SX(FLEG.foot, s);
    R.own(`${L.id}u`);
    R.cap(sh, el, 6.5, 4.6, (x, y, z) => (y > 31 ? plume(x, y, z, 1) : breast(x, y, z)));
    // The trouser feathers flare out over the knee, slate at their tips.
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      R.cap([el[0] + Math.cos(a) * 3, el[1] + 3, el[2] + Math.sin(a) * 3], [el[0] + Math.cos(a) * 5.4, el[1] - 3, el[2] + Math.sin(a) * 5.4], 1.9, 0.6, (x, y, z, t) => (t > 0.72 ? C.slateMid : bib(x, y, z)));
    }
    R.own(`${L.id}l`);
    R.cap(el, ft, 3.2, 2.6, scales);
    R.ell([ft[0], 3, ft[2]], [3.6, 2.6, 3.6], scales);
    // Three toes forward, one back, each knuckled and ending in a long hooked claw of black horn.
    const toes = [[s * 4, 1.6, 9], [0, 1.6, 10.5], [-s * 4, 1.6, 9], [0, 2.2, -7]];
    toes.forEach(([dx, dy, dz], i) => {
      const end = [ft[0] + dx, dy, ft[2] + dz];
      R.cap([ft[0], 2.4, ft[2]], end, 1.8, 1.5, scales);
      R.ell([ft[0] + dx * 0.55, dy + 0.9, ft[2] + dz * 0.55], 1.5, scales);
      const back = i === 3 ? -1 : 1;
      // Longer than the toe that carries it, arched high and drawn down to a needle.
      chain(R, [end, [end[0], end[1] + 1.5, end[2] + back * 2.8], [end[0], end[1] + 0.2, end[2] + back * 5.4], [end[0], end[1] - 1.5, end[2] + back * 6.5]], [1.5, 1.15, 0.6, 0.22], horn(end[1] + 1.2));
    });
  }

  // The hind legs: a lion's, heavy-thighed and striped, the hocks high, the paws padded and clawed in horn.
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
    R.cap(hk, pw, 3.6, 3.4, (x, y, z) => (y < 9 ? jitter(mix(C.fur, X.stripe, (9 - y) / 9), 0.04, h(x, y, z, 19)) : fur(x, y, z, z > -30)));
    // A tuft of fur at the hock.
    R.cap([hk[0], hk[1] + 1, hk[2] - 2], [hk[0], hk[1] - 3, hk[2] - 6.5], 2.4, 0.6, (x, y, z, t) => (t > 0.6 ? C.furLo : C.furHi));
    R.ell([pw[0], 2.8, pw[2] + 2], [4.6, 3, 5.6], (x, y, z) => (y < 1.4 ? C.furHi : jitter(X.stripe, 0.05, h(x, y, z, 19))));
    for (let k = 0; k < 4; k++) {
      const dx = (k - 1.5) * 2.2;
      R.ell([pw[0] + dx, 1.8, pw[2] + 6.4], [1.3, 1.5, 1.6], (x, y, z) => (y < 1 ? C.pad : jitter(C.fur, 0.05, h(x, y, z, 19))));
      chain(R, [[pw[0] + dx, 2.4, pw[2] + 7.2], [pw[0] + dx, 2.2, pw[2] + 9], [pw[0] + dx, 0.4, pw[2] + 10.6]], [0.75, 0.6, 0.22], horn(2.2));
    }
  }

  return R;
}

/**
 * One wing, sculpted fully spread in the plane of the back, side 1 (left) or -1 (right): three bones (arm, forearm,
 * hand) under a dark leading edge, and behind them the feathers in stepped rows, each lying over the roots of the
 * next: lesser coverts, greater coverts, then the long tertials and secondaries, and nine primaries fanning out from
 * the hand with lightning threaded along their shafts.
 */
function sculptWing(s) {
  const R = new Rig(s > 0 ? 4 : -114, 40, -56, s > 0 ? 114 : -4, 74, 26, 1);
  const P = Object.fromEntries(Object.entries(WING).map(([k, v]) => [k, SX(v, s)]));
  const along = (a, b, t) => [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t);
  const lead = (x, y, z) => jitter(h(x / 3, y, z / 3, 51) > 0.6 ? C.slate : C.slateLo, 0.04, h(x, y, z, 52));
  // The two rows of coverts over one flight feather's root.
  const coverts = (root, lean, seed) => {
    covert(R, [root[0], root[1] + 1, root[2] - 2], [root[0] + s * lean, root[1] + 0.4, root[2] - 15], 3.4, seed, C.slate, C.slateMid, true);
    covert(R, [root[0], root[1] + 2, root[2]], [root[0] + s * lean * 0.6, root[1] + 1.6, root[2] - 8], 3.2, seed + 7, C.slateLo, C.slate);
  };
  // The arm: long tertials behind it.
  R.own('w1');
  for (let k = 0; k < 7; k++) {
    const t = 0.12 + k * 0.13;
    const root = along(P.shoulder, P.elbow, t);
    feather(R, [root[0], root[1] - 0.6, root[2] - 2], [root[0] + s * 3, root[1] - 2, root[2] - 26 - k * 0.8], 3.6, 100 + k);
    coverts(root, 1.5, 200 + k);
  }
  R.cap(P.shoulder, P.elbow, 5.5, 4, lead, [1, 0.75, 1]);
  // The forearm: secondaries, long and barred.
  R.own('w2');
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    const root = along(P.elbow, P.wrist, t);
    feather(R, [root[0], root[1] - 0.6, root[2] - 1.5], [root[0] + s * (2 + t * 4), root[1] - 2.4, root[2] - 31 - Math.sin(t * Math.PI) * 3], 3.4, 120 + k);
    coverts(root, 1.5 + t * 2, 220 + k);
  }
  R.cap(P.elbow, P.wrist, 4, 3.2, lead, [1, 0.75, 1]);
  // The hand: nine primaries fanning from back-and-out to straight out, the longest at the tip.
  R.own('w3');
  const tips = [];
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    const root = along(P.wrist, [P.tip[0] - s * 10, P.tip[1], P.tip[2] + 4], t);
    // From back (-z) toward straight out (+x for the left wing), measured from out.
    const phi = 1.25 - t * 1.13;
    const len = 32 + t * 14;
    const tip = [root[0] + s * Math.cos(phi) * len, root[1] - 3 + t * 1.5, root[2] - Math.sin(phi) * len];
    feather(R, [root[0], root[1] - 0.5, root[2] - 1], tip, 3.1, 140 + k, { storm: k % 2 === 0, dark: 1 });
    covert(R, [root[0], root[1] + 0.8, root[2]], [root[0] + s * Math.cos(phi) * 11, root[1] + 0.2, root[2] - Math.sin(phi) * 11], 2.8, 240 + k, C.slateLo, C.slate);
    tips.push([[root[0], root[1] - 0.5, root[2] - 1], tip]);
  }
  R.cap(P.wrist, P.tip, 3.2, 1.4, lead, [1, 0.75, 1]);
  R.ell(P.wrist, [4, 3, 4], lead);
  // A thread of lightning along the leading edge, from the elbow out to the hand.
  for (let i = 0; i < 46; i++) {
    if (i % 6 === 5) continue;
    const t = i / 46;
    const p = t < 0.5 ? along(P.elbow, P.wrist, t * 2) : along(P.wrist, P.tip, (t - 0.5) * 1.2);
    R.set(p[0], p[1] + (t < 0.5 ? 2.6 : 1.8) - t, p[2] + (i % 4 < 2 ? 0.5 : -0.5), i % 3 ? C.bolt : C.boltHi, true);
  }
  // The dark ends of the primaries are a part of their own, riding the hand: they wear the crest's material, so
  // they charge with it before every strike and stay lit while it rages.
  R.own('w3t');
  for (const [root, tip] of tips) {
    const from = along(root, tip, 0.8);
    R.cap(from, tip, 3.1 * 0.6, 3.1 * 0.5, (x, y, z, t, u) => jitter(t > 0.82 ? C.whiteLo : u > 0.8 ? X.horn : t < 0.14 ? X.mark : X.ink, 0.03, h(x, y, z, 141)), [1, 0.32, 1]);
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
  { id: 'w3t', parent: 'w3', pivot: SX(WING.wrist, s) },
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
    ownMat(w.groups.w3t, crestMat);
    // (The rig seals every part with a rim of its neighbours' voxels: a spark of the hand's that falls in the tips'
    // rim is already drawn by the hand.)
    for (const c of [...w.groups.w3t.children]) if (c.isMesh && !c.castShadow) w.groups.w3t.remove(c);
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
  // (Less the rim sparks of the primaries' tips, which are not drawn.)
  const rim = (k) => (k.geos.w3t?.glow ? k.geos.w3t.glow.index.count / 3 : 0);
  const tris = skyrendKind.tris + wingKinds[0].tris + wingKinds[1].tris - rim(wingKinds[0]) - rim(wingKinds[1]);
  return { root, mat, parts, tris };
}

// ----------------------------------------------------------------------------------------- Stormfledgling

const FLEGS = [
  { id: 'FL', s: 1, fore: true },
  { id: 'FR', s: -1, fore: true },
  { id: 'HL', s: 1, fore: false },
  { id: 'HR', s: -1, fore: false },
];
/** Scruffy pale down sticking out in tufts. */
function down(x, y, z) {
  const n = h(x / 1.5, y / 1.5, z / 1.5, 61);
  return jitter(n > 0.7 ? C.white : n > 0.3 ? C.whiteLo : C.cloudHi, 0.05, h(x, y, z, 62));
}
/** The slate-blue down of its back and crown, where the grown feathers will come. */
function downBack(x, y, z) {
  const n = h(x / 1.5, y / 1.5, z / 1.5, 66);
  return jitter(n > 0.72 ? C.slateHi : n > 0.3 ? C.slateMid : C.slate, 0.05, h(x, y, z, 67));
}
/** Its back from above: the same down, a dark line down the spine and one pale chevron behind the shoulders. */
function downSaddle(x, y, z) {
  const ax = Math.abs(x);
  const d = z + ax * 0.8 - 1.5;
  if (d > 0 && d < 1.7) return jitter(d > 0.9 ? C.whiteHi : C.white, 0.04, h(x, y, z, 67));
  if (d <= 0 && d > -0.9) return jitter(X.ink, 0.04, h(x, y, z, 67));
  if (ax < 0.9 && z < 1) return jitter(X.mark, 0.04, h(x, y, z, 67));
  return downBack(x, y, z);
}

function sculptFledgling() {
  const R = new Rig(-17, -1, -25, 17, 34, 27, 1);
  R.own('body');
  // A round body of down, slate along the back, a white bib faintly barred, lion haunches behind.
  R.ell([0, 13, 0], [8, 7.5, 10], (x, y, z) => (y > 16.5 - Math.abs(x) * 0.25 ? (y > 18.5 ? downSaddle(x, y, z) : downBack(x, y, z)) : down(x, y, z)));
  R.ell([0, 12, 6], [6.5, 7, 5], (x, y, z) => (frac((y + Math.abs(x) * 0.5) / 3.2) < 0.26 && y < 15 ? C.slateHi : h(x, y, z, 63) > 0.8 ? C.whiteHi : C.white));
  // (The haunches are barred across the top, as the grown beast's back is.)
  for (const s of [1, -1]) R.ell([s * 4.5, 11, -7], [4.4, 5.6, 5.2], (x, y, z) => (y > 14.5 && frac((z - Math.abs(x) * 0.5 + 100) / 3.4) < 0.34 ? jitter(X.mark, 0.04, h(x, y, z, 19)) : fur(x, y, z, y < 8)));
  // Tufts of down sticking out round its flanks and rump.
  for (let k = 0; k < 26; k++) {
    const a = h(k, 1, 1, 64) * Math.PI * 2;
    const e = (h(k, 2, 2, 65) - 0.45) * 1.3;
    const p = [Math.cos(a) * Math.cos(e) * 7.5, 13 + Math.sin(e) * 7, Math.sin(a) * Math.cos(e) * 9.5];
    if (p[2] > 4 && Math.abs(p[0]) < 5) continue;
    R.cap(p, [p[0] * 1.25, p[1] + (p[1] - 13) * 0.2 - 0.4, p[2] * 1.2 - 1], 1.4, 0.4, p[1] > 16 ? downBack : down);
  }
  // Pin feathers coming through along the spine: copper sheaths, a slate vane, a spark of static at each tip.
  for (let k = 0; k < 8; k++) {
    const x = (k % 2 ? 1 : -1) * 2;
    const z = 5 - k * 1.9;
    const len = 4 + (k % 3) * 1.2;
    const tip = [x * 1.6, 20 + len, z - len * 0.7];
    R.cap([x, 19.5, z], tip, 0.7, 0.4, (xx, yy, zz, t) => (t < 0.3 ? C.copper : t < 0.4 ? C.copperHi : t > 0.85 ? C.slateHi : C.slateLo));
    R.set(tip[0], tip[1] + 0.6, tip[2], k % 2 ? C.bolt : C.boltHi, true);
  }
  // A short lion's tail with a puff of storm cloud.
  R.own('tail');
  R.cap([0, 12, -9], [0, 10, -15], 1.6, 1.2, (x, y, z, t) => (frac(t * 2 + 0.3) < 0.34 ? jitter(X.mark, 0.04, h(x, y, z, 19)) : fur(x, y, z)));
  R.cap([0, 10, -15], [0, 12.5, -20], 1.2, 0.9, (x, y, z, t) => (frac(t * 2 + 0.1) < 0.4 ? jitter(X.mark, 0.04, h(x, y, z, 19)) : fur(x, y, z)));
  R.ell([0, 13, -21.5], [2.7, 2.7, 3], cloud);
  R.set(0, 15.6, -21.5, C.boltHi, true);
  R.set(1.6, 13, -24, C.bolt, true);

  // The head: too big for it, white-faced and masked dark through the eyes, a slate crown, an oversized hooked beak.
  R.own('head');
  R.ell([0, 21, 11], [6, 5.6, 6.2], (x, y, z) => (y > 23.2 || z < 8 ? downBack(x, y, z) : h(x, y, z, 63) > 0.8 ? C.whiteHi : C.white));
  for (const s of [1, -1]) {
    // The mask, the eye lit from inside with a dark pupil, and a scowling little brow.
    R.cap([s * 3.6, 21.6, 16], [s * 5.6, 21.2, 10], 1.25, 0.7, X.ink);
    R.ell([s * 4, 21.8, 14.8], [1.4, 1.7, 1.6], (x, y, z, t, u) => (u < 0.5 ? C.eyeHi : C.eye), true);
    R.set(s * 4.9 + (s < 0 ? -0.3 : 0), 21.6, 15.4, X.horn);
    R.cap([s * 1.8, 24.6, 15], [s * 4.8, 24, 11], 1.2, 0.7, C.slateLo);
    // Fluffy ear tufts.
    R.cap([s * 3.4, 24.5, 9], [s * 6.8, 29, 5.5], 1.4, 0.4, (x, y, z, t) => (t > 0.65 ? X.ink : downBack(x, y, z)));
  }
  R.cap([0, 20.8, 16], [0, 19.4, 22], 2.9, 1.5, (x, y, z, t) => (t < 0.28 ? X.cere : y > 21 ? C.goldHi : C.gold), [0.85, 1, 1]);
  R.cap([0, 19.6, 21.6], [0, 17, 22.2], 1.2, 0.35, (x, y, z, t) => (t < 0.35 ? C.goldLo : X.horn), [0.7, 1, 1]);
  for (const s of [1, -1]) R.set(s * 2.4 + (s < 0 ? -0.4 : 0), 19.4, 16.6, X.cere);
  // Three copper pin quills sprouting on the crown, each with a spark.
  for (const [dx, len] of [[-1.6, 3.5], [0, 5], [1.6, 3.5]]) {
    R.cap([dx, 26, 10], [dx * 1.5, 26 + len, 10 - len * 0.6], 0.8, 0.35, copper);
    R.set(dx * 1.5, 26.6 + len, 10 - len * 0.6, C.boltHi, true);
  }
  R.own('jaw');
  R.cap([0, 18.2, 15.6], [0, 17.4, 20], 1.7, 0.7, (x, y, z, t) => (t > 0.7 ? C.goldLo : C.gold), [0.8, 1, 1]);

  // Stubby wings, half grown: down over the arm, a row of coverts, and the first banded flight feathers coming in.
  for (const s of [1, -1]) {
    R.own(s > 0 ? 'WL' : 'WR');
    for (let k = 0; k < 6; k++) {
      const z = 2.5 - k * 1.7;
      R.cap([s * (7.5 + k * 0.5), 16, z], [s * (11.8 + k * 0.4), 10 - k * 0.3, z - 3.6 - k * 0.8], 1.5, 0.6, (x, y, zz, t) => (t > 0.86 ? X.ink : t > 0.62 ? C.white : t > 0.54 ? C.slateLo : k % 2 ? C.slate : C.slateMid), [1, 1, 0.6]);
    }
    for (let k = 0; k < 4; k++) {
      const z = 2 - k * 2.4;
      R.cap([s * (8 + k * 0.4), 17, z], [s * (10.6 + k * 0.4), 13.6, z - 2.6], 1.5, 0.8, (x, y, zz, t) => (t > 0.7 ? C.slateHi : C.slateLo), [1, 1, 0.7]);
    }
    R.cap([s * 7, 17.4, 3], [s * 9.6, 16, -4], 2.4, 1.8, downBack);
    R.set(s * 12.4 + (s < 0 ? -0.4 : 0), 9.6, -6.4, C.bolt, true);
    R.set(s * 13.2 + (s < 0 ? -0.4 : 0), 8.6, -9.4, C.boltHi, true);
  }

  // Legs: gold eagle's legs with black claws before, grey lion's legs behind.
  for (const L of FLEGS) {
    const { s } = L;
    R.own(L.id);
    if (L.fore) {
      R.cap([s * 4, 9, 6], [s * 4.5, 1.5, 7], 1.5, 1.2, scales);
      for (const [dx, dz] of [[s * 1.8, 3], [0, 3.6], [-s * 1.8, 3], [0, -2.2]]) {
        R.cap([s * 4.5, 1, 7], [s * 4.5 + dx, 0.6, 7 + dz], 0.9, 0.7, scales);
        R.cap([s * 4.5 + dx, 1.1, 7 + dz], [s * 4.5 + dx, 0.2, 7 + dz + Math.sign(dz) * 2.3], 0.6, 0.22, X.horn);
      }
    } else {
      R.cap([s * 4.5, 9, -7], [s * 5, 1.5, -7.5], 2.2, 1.6, (x, y, z) => fur(x, y, z));
      R.ell([s * 5, 1.2, -6.5], [1.9, 1.2, 2.4], (x, y, z) => (y < 0.6 ? C.pad : jitter(X.stripe, 0.05, h(x, y, z, 19))));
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
