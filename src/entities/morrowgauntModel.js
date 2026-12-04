import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from './beastKit.js';
import { MORROW as C } from '../data/morrowgaunt.js';

/**
 * Morrowgaunt, the Barrow Stag, and the Gloamhounds that run before it. Both are sculpted with the beast kit: one
 * voxel body cut at its joints. +z is forward, +y is up, x > 0 is the creature's left. Design unit = one voxel of
 * S; the game scales the whole model up (MORROW_SCALE, GLOAMHOUND_SCALE).
 *
 * Morrowgaunt is a stag as tall as a house that has been a long time in the ground: peat-black hide stretched over
 * a frame of bone, worn through on the flanks so the ribs stand bare and the grave-green spirit fire inside them
 * shows between; a skull for a face with green flame in the hollow sockets; cracked bronze hooves, a burial chain
 * round its neck; and a vast crown of antlers, mossed at the base, hung with grave lanterns on chains and tattered
 * funeral shrouds. The lanterns and the shrouds are rig parts of their own, so they swing and stream as it moves;
 * the fire that runs out along its tines when it is enraged is a part that is shown only then.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const MORROW_SCALE = 2;
export const GLOAMHOUND_SCALE = 1.15;

const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const frac = (v) => v - Math.floor(v);

const HIDES = [C.hide, C.hideLo, C.hide, C.hideMid, C.hide, C.hideLo];
/** Peat-black hide: long streaks of darker and greyer hair, worn grey where it is stretched tight. */
function hide(x, y, z, worn = 0) {
  const s = hash3(Math.floor(x * 0.9), Math.floor(y * 0.33), Math.floor(z * 0.6), 11);
  let c = pick(HIDES, s);
  if (s > 0.93) c = C.hideHi;
  if (worn > 0) c = mix(c, C.hideHi, worn * 0.5);
  return jitter(c, 0.06, h(x, y, z, 12));
}
/** Old bone: ivory, browner in the grooves, a little moss in the hollows. */
function bone(x, y, z, hi = 0) {
  const n = h(x / 2, y / 2, z / 2, 21);
  let c = n > 0.8 ? C.boneHi : n < 0.25 ? C.boneLo : C.bone;
  if (hi > 0) c = mix(c, C.boneHi, hi);
  return jitter(c, 0.05, h(x, y, z, 22));
}
/** Cracked bronze: dull metal, verdigris in patches, and the cracks lit from inside (returned as { c, glow }). */
function bronze(x, y, z) {
  const n = h(x / 1.5, y / 1.5, z / 1.5, 31);
  return jitter(n > 0.78 ? C.verdigris : n > 0.5 ? C.bronzeHi : n < 0.18 ? C.bronzeLo : C.bronze, 0.06, h(x, y, z, 32));
}
const iron = (x, y, z) => jitter(h(x, y, z, 41) > 0.5 ? C.ironHi : C.iron, 0.08, h(x, y, z, 42));
const moss = (x, y, z) => jitter(h(x / 1.5, y, z / 1.5, 51) > 0.5 ? C.mossHi : C.moss, 0.08, h(x, y, z, 52));
const shroud = (x, y, z) => jitter(pick([C.shroud, C.shroudHi, C.shroud, C.shroudLo], h(x / 2, y / 3, z / 2, 61)), 0.05, h(x, y, z, 62));
/** Grave-fire by depth: white-hot at the core, green out to a deep green at the edge. */
const fire = (k) => (k < 0.35 ? C.fireHi : k < 0.7 ? C.fire : k < 0.9 ? C.fireLo : C.fireDeep);

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash, glow = false) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash, glow);
}

/** A line of chain links from a to b, sagging by `sag`: alternate links turned, iron with the odd rusted one. */
function links(R, a, b, sag = 0, r = 0.9) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 1.4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
    R.ell(p, i % 2 ? [r, r * 1.3, r * 0.6] : [r * 0.6, r * 1.3, r], (x, y, z, tt, u) => (u < 0.45 ? null : i % 5 === 3 ? jitter(C.bronzeLo, 0.08, h(x, y, z, 43)) : iron(x, y, z)));
  }
}

/** A grave lantern: a bronze cage with a pierced cap and a green flame inside. `p` is the top of its cage. */
function lantern(R, p, size = 1) {
  const [x, y, z] = p;
  const w = 2.4 * size;
  const ht = 4.4 * size;
  R.box(x - w, y - ht, z - w, x + w, y, z + w, (xx, yy, zz) => {
    const ex = Math.abs(xx - x) > w - 0.8;
    const ez = Math.abs(zz - z) > w - 0.8;
    const top = yy > y - 0.8 * size || yy < y - ht + 0.8 * size;
    if (top) return bronze(xx, yy, zz);
    if (ex && ez) return bronze(xx, yy, zz);
    return null;
  });
  // The flame, and the panes of old horn round it, glowing.
  R.ell([x, y - ht * 0.5, z], [w - 0.7, ht * 0.38, w - 0.7], (xx, yy, zz, t, u) => fire(u), true);
  // A pointed cap and a ring to hang it by.
  R.cap([x, y, z], [x, y + 2 * size, z], 1.6 * size, 0.4, bronze);
}

/** A tattered strip of shroud hanging from `p`, `len` long and `wd` wide, with holes and a ragged hem. */
function shroudStrip(R, p, len, wd, face, seed) {
  const [x0, y0, z0] = p;
  for (let k = 0; k < len; k++) {
    const hem = len - 2 - Math.floor(h(seed, k, 1, 63) * 4);
    for (let a = -wd / 2; a <= wd / 2; a += 0.5) {
      const ragged = k > hem + Math.sin(a * 2.1 + seed) * 2;
      if (ragged) continue;
      if (h(Math.floor(a * 2), k, seed, 64) > 0.92) continue;
      const fold = Math.sin(a * 1.3 + k * 0.2) * 0.6;
      const x = x0 + a * face[0] + fold * face[1];
      const z = z0 + a * face[1] - fold * face[0];
      R.set(x, y0 - k, z, k > hem - 2 ? jitter(C.shroudLo, 0.06, h(x, k, z, 65)) : shroud(x, y0 - k, z));
    }
  }
}

// ------------------------------------------------------------------------------------------- Morrowgaunt

const BODY = { c: [0, 58, -2], r: [12.5, 13, 30] };
const LEGS = [
  { id: 'FL', s: 1, front: true, hip: [8, 58, 19], knee: [8.6, 34, 22] },
  { id: 'FR', s: -1, front: true, hip: [-8, 58, 19], knee: [-8.6, 34, 22] },
  { id: 'BL', s: 1, front: false, hip: [8.5, 60, -22], knee: [9, 25, -27] },
  { id: 'BR', s: -1, front: false, hip: [-8.5, 60, -22], knee: [-9, 25, -27] },
];
const NECK = [0, 66, 22];
const HEAD = [0, 82, 41];
const JAW = [0, 78.5, 46];

/** The crown of antlers: one beam a side (left given; mirror x) and its tines, all as point chains. */
const BEAM = [[4.5, 90, 41], [12, 97, 38], [20, 106, 33], [28, 116, 29], [35, 126, 29], [40, 134, 33], [43, 140, 39]];
const BEAM_R = [3.4, 3, 2.7, 2.4, 2, 1.5, 0.6];
const TINES = [
  // Brow tine, out over the face.
  { pts: [[8, 94, 40], [10, 95, 49], [11, 98, 56], [10.5, 102, 59]], r: [2.2, 1.8, 1.2, 0.4] },
  // Bez tine.
  { pts: [[14, 99, 37], [19, 102, 45], [23, 107, 51], [24, 113, 53]], r: [2, 1.6, 1.1, 0.4] },
  // Trez tine, straight up.
  { pts: [[22, 108, 32], [24, 116, 36], [25, 124, 38]], r: [1.8, 1.2, 0.4] },
  // Back tines, sweeping behind.
  { pts: [[27, 115, 29], [32, 117, 20], [36, 121, 12], [37, 127, 7]], r: [1.8, 1.4, 1, 0.4] },
  { pts: [[34, 125, 29], [41, 125, 22], [47, 129, 17]], r: [1.5, 1.1, 0.4] },
  // The crown: a spread of points at the top.
  { pts: [[37, 129, 30], [38, 138, 26], [37, 146, 25]], r: [1.5, 1, 0.4] },
  { pts: [[39, 131, 32], [46, 136, 30], [51, 140, 31]], r: [1.4, 1, 0.4] },
  { pts: [[41, 136, 36], [45, 145, 38]], r: [1.1, 0.4] },
  { pts: [[30, 120, 30], [31, 128, 38], [29, 134, 44]], r: [1.4, 1, 0.4] },
];
/** The tine tips, where the antlers ignite when it is enraged. */
const TIPS = [BEAM[BEAM.length - 1], ...TINES.map((t) => t.pts[t.pts.length - 1])];
/** Lanterns hanging from the crown: [anchor on the antler, chain length, size]. Left side; mirrored. */
const LANTERNS = [
  { at: [23, 110, 51], len: 9, size: 1.05 },
  { at: [36, 120, 13], len: 12, size: 1.2 },
];
/** Shroud strips hanging off the beams: [anchor, length, width]. Left side; mirrored. */
const SHROUDS = [
  { at: [16, 101, 36], len: 22, wd: 6 },
  { at: [31, 122, 28], len: 18, wd: 5 },
];

const antlerPaint = (x, y, z, t) => {
  if (t < 0.18 && h(x / 2, y / 2, z / 2, 81) > 0.45) return moss(x, y, z);
  if (t > 0.9) return bone(x, y, z, 0.6);
  // Burr and pearling: rough dark nubs along the beam.
  if (h(x, y, z, 82) > 0.9) return jitter(C.boneLo, 0.06, h(x, y, z, 83));
  return bone(x, y, z, t * 0.3);
};

function sculptMorrowgaunt() {
  const R = new Rig(-56, -1, -48, 56, 156, 72, 1);

  // ---------------------------------------------------------------- body
  R.own('body');
  // The spirit fire in the ribcage, laid first so the hide closes over it except where the hide has rotted away.
  R.ell([0, 57, 6], [9.8, 10.5, 15], (x, y, z, t, u) => jitter(fire(u * 0.95), 0.04, h(x, y, z, 91)), true);
  const window = (x, y, z) => {
    if (Math.abs(x) < 5) return false;
    const edge = (h(y / 2, z / 2, 3, 92) - 0.5) * 3;
    return z > -5 + edge && z < 19 + edge && y > 47 + edge * 0.6 && y < 66 + edge * 0.5;
  };
  R.ell(BODY.c, BODY.r, (x, y, z, t, u) => {
    if (window(x, y, z)) {
      if (u < 0.8) return null;
      // Bare ribs, curving down the flank, and nothing between them but fire.
      const rib = frac((z + 4.2 + (y - 56) * 0.12) / 4.6);
      return rib < 0.42 ? bone(x, y, z, 0.2) : null;
    }
    // Hide worn grey over the spine, the hips and the shoulder blades.
    const worn = Math.max(0, (y - 66) / 6) * 0.6;
    return hide(x, y, z, worn);
  });
  R.ell([0, 61, 20], [11, 11.5, 11], (x, y, z) => (window(x, y, z) ? null : hide(x, y, z, Math.max(0, (y - 66) / 6) * 0.5)));
  R.ell([0, 62, -22], [11.5, 11, 10], (x, y, z) => (window(x, y, z) ? null : hide(x, y, z, 0.15)));
  // Hip bones and shoulder blades standing through the hide.
  for (const s of [1, -1]) {
    R.ell([s * 8.5, 68, -21], [3.2, 2.6, 4.6], (x, y, z) => bone(x, y, z, 0.1));
    R.ell([s * 9.4, 66, 17], [2.6, 5.6, 5], (x, y, z, t, u) => (u > 0.75 ? hide(x, y, z, 0.6) : bone(x, y, z)));
  }
  // The spine: a row of vertebrae knuckling up through the hide, tallest over the withers.
  for (let z = -30; z <= 26; z += 3.6) {
    const top = BODY.c[1] + BODY.r[1] * Math.sqrt(Math.max(0, 1 - ((z - BODY.c[2]) / BODY.r[2]) ** 2)) - 1;
    const tall = z > 8 ? 2.6 : 1.6;
    R.ell([0, top + tall * 0.5, z], [1.4, tall, 1.3], (x, y, zz) => bone(x, y, zz, 0.15));
  }
  // The sternum keel under the ribs.
  R.cap([0, 46, 18], [0, 45.5, -2], 2.2, 1.6, (x, y, z) => bone(x, y, z));
  // Rotting hide hanging in tatters from the belly and the edges of the rib window.
  for (let z = -24; z <= 18; z += 3.2) {
    for (const s of [1, -1, 0]) {
      const r = h(z * 3, s + 5, 4, 93);
      if (r < 0.35) continue;
      const x = s * (6 + r * 3);
      R.cap([x, 47 - Math.abs(s) * 2, z], [x + s * 0.8, 40 - r * 6, z - 1.5], 1.6, 0.4, (xx, yy, zz) => hide(xx, yy, zz, 0.2));
    }
  }
  // The burial chain, wrapped round the base of the neck and trailing a broken end down the chest.
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    R.ell([Math.cos(a) * 10.8, 63 + Math.sin(a) * 1.2, 23 + Math.sin(a) * 10.8], k % 2 ? [1, 1.3, 0.6] : [0.6, 1.3, 1], (x, y, z, t, u) => (u < 0.45 ? null : iron(x, y, z)));
  }
  links(R, [3, 57, 33], [5, 42, 34], 0, 0.95);
  // A short ragged tail.
  R.own('tail');
  chain(R, [[0, 66, -31], [0, 62, -36], [0, 56, -38]], [2.6, 2, 1.2], (x, y, z, t) => hide(x, y, z, t * 0.3));
  for (const d of [-1, 0, 1]) R.cap([d * 0.8, 57, -38], [d * 1.6, 50, -39], 1, 0.3, (x, y, z) => hide(x, y, z, 0.4));

  // ---------------------------------------------------------------- neck
  R.own('neck');
  chain(R, [[0, 62, 20], [0, 68, 28], [0, 75, 35], [0, 80, 40]], [9.5, 8.4, 7, 6.2], (x, y, z, t) => hide(x, y, z, Math.max(0, x * 0) + (y > 74 ? 0.15 : 0)));
  // A ragged mane: long strips of black hair and grave-cloth hanging off the underside of the neck.
  for (let z = 22; z <= 38; z += 2.4) {
    for (const s of [-1, 0, 1]) {
      const r = h(z * 7, s + 9, 2, 94);
      const y0 = 60 + (z - 20) * 0.8 - 7;
      const len = 7 + r * 9;
      R.cap([s * 4, y0, z], [s * 5, y0 - len, z - 2 - r * 2], 2, 0.4, (x, y, zz) => (r > 0.78 ? shroud(x, y, zz) : hide(x, y, zz, 0.25)));
    }
  }
  // Bone shows at the throat where the hide has split.
  R.ell([0, 66, 31], [3.4, 3, 4], (x, y, z, t, u) => (u > 0.7 ? bone(x, y, z, 0.1) : null));

  // ---------------------------------------------------------------- head
  R.own('head');
  // The skull: a long bone face, the hide peeled back to behind the eyes.
  const skull = (x, y, z) => (z > 44 + Math.abs(x) * 0.25 || y < 79 ? bone(x, y, z, Math.max(0, (y - 82) / 8)) : hide(x, y, z, 0.2));
  R.ell([0, 85, 43], [6.8, 6.8, 8], skull);
  chain(R, [[0, 84, 48], [0, 82, 55], [0, 79.5, 61]], [5.4, 4.4, 3.4], skull);
  // Nasal cavity, dark, and the cheekbones.
  R.ell([0, 81.5, 61.5], [1.8, 1.6, 2], () => 0x0e0c0a);
  for (const s of [1, -1]) {
    R.ell([s * 5.4, 82, 50], [1.8, 2.4, 4], (x, y, z) => bone(x, y, z, 0.25));
    // The eye socket: hollow and dark, a coal of grave-fire at the bottom of it.
    R.ell([s * 5.6, 85.5, 49.5], [2.4, 2.4, 2.6], (x, y, z, t, u) => (u > 0.85 ? jitter(C.boneLo, 0.05, h(x, y, z, 95)) : 0x0c0a08));
    R.ell([s * 6.4, 85.4, 50.4], [1.3, 1.3, 1.3], (x, y, z, t, u) => fire(u * 0.6), true);
    // Flame streaming up and back out of each socket.
    chain(R, [[s * 6.6, 86.6, 50.6], [s * 7.4, 89, 48.4], [s * 8, 91.5, 45]], [1.1, 0.8, 0.3], (x, y, z, t) => fire(0.2 + t * 0.7), undefined, true);
    // Ragged ears, swept back.
    chain(R, [[s * 5.6, 89, 40], [s * 9, 91, 36], [s * 12, 91.5, 33]], [2, 1.6, 0.5], (x, y, z, t) => (t > 0.55 && h(x, y, z, 96) > 0.6 ? null : hide(x, y, z, 0.3)), [1, 1, 0.5]);
    // The pedicles the antlers grow from.
    R.cap([s * 3.4, 89, 42], [s * 5, 91, 41], 2.6, 3.4, (x, y, z) => moss(x, y, z));
  }
  // Teeth along the upper jaw.
  for (let z = 50; z <= 59; z += 1.5) for (const s of [1, -1]) R.set(s * 3, 78.2, z, C.boneHi);

  // The crown of antlers.
  for (const s of [1, -1]) {
    const m = (p) => [p[0] * s, p[1], p[2]];
    chain(R, BEAM.map(m), BEAM_R, antlerPaint);
    for (const tine of TINES) chain(R, tine.pts.map(m), tine.r, (x, y, z, t) => antlerPaint(x, y, z, 0.3 + t * 0.7));
    // Moss hanging in beards from the lower beam.
    for (let k = 0; k < 5; k++) {
      const p = m(BEAM[1 + (k % 3)]);
      const len = 3 + h(k, s, 7, 97) * 5;
      R.cap([p[0] + (k - 2) * 0.7, p[1] - 1.5, p[2] + (k % 2)], [p[0] + (k - 2) * 0.9, p[1] - 1.5 - len, p[2] + (k % 2) - 1], 1, 0.3, moss);
    }
    // Burial chain slung between the beam and the back tine, sagging under its own weight.
    links(R, m([13, 98, 38]), m([33, 118, 17]), 7, 0.85);
    links(R, m([21, 106, 33]), m([34, 125, 30]), 4, 0.75);
    // The chains the lanterns hang from (the lanterns themselves swing, below).
    for (const L of LANTERNS) links(R, m(L.at), m([L.at[0], L.at[1] - 3, L.at[2]]), 0, 0.7);
  }

  // The jaw.
  R.own('jaw');
  chain(R, [[0, 78, 46], [0, 76.6, 53], [0, 76, 59.5]], [3.6, 3, 2.4], (x, y, z) => bone(x, y, z, 0.05), [1.15, 0.8, 1]);
  for (let z = 50; z <= 59; z += 1.5) for (const s of [1, -1]) R.set(s * 2.6, 78, z, C.boneHi);
  // A strand of grave-fire drool.
  chain(R, [[0, 75.6, 58], [0.3, 72, 58.4], [0, 69, 57.6]], [0.7, 0.5, 0.2], (x, y, z, t) => fire(0.3 + t * 0.6), undefined, true);

  // The lanterns, each its own part so it swings.
  let li = 0;
  for (const s of [1, -1]) {
    for (const L of LANTERNS) {
      R.own(`L${li++}`);
      const top = [L.at[0] * s, L.at[1] - 3, L.at[2]];
      links(R, top, [top[0], top[1] - L.len + 4.4 * L.size + 2, top[2]], 0, 0.7);
      lantern(R, [top[0], top[1] - L.len + 4.4 * L.size, top[2]], L.size);
    }
  }
  // The shrouds, each its own part so it streams behind.
  let si = 0;
  for (const s of [1, -1]) {
    for (const [k, Sd] of SHROUDS.entries()) {
      R.own(`S${si++}`);
      shroudStrip(R, [Sd.at[0] * s, Sd.at[1] - 1, Sd.at[2]], Sd.len, Sd.wd, [0.4 * s, 0.9], 70 + k * 3 + (s > 0 ? 0 : 1));
    }
  }
  // The fire that runs out along the tines when it is enraged.
  R.own('blaze');
  for (const s of [1, -1]) {
    for (const p of TIPS) {
      const q = [p[0] * s, p[1], p[2]];
      R.ell(q, [1.9, 2.6, 1.9], (x, y, z, t, u) => (h(x, y, z, 98) > 0.75 && u > 0.6 ? null : fire(u * 0.85)), true);
      chain(R, [q, [q[0] + s * 0.4, q[1] + 3.6, q[2] - 1], [q[0], q[1] + 6, q[2] - 2.2]], [1.5, 0.9, 0.3], (x, y, z, t) => fire(0.15 + t * 0.7), undefined, true);
    }
  }

  // ---------------------------------------------------------------- legs
  for (const L of LEGS) {
    const { s, front, hip, knee } = L;
    R.own(`${L.id}u`);
    if (front) {
      chain(R, [[hip[0], hip[1] + 2, hip[2] - 1], [hip[0] + s * 0.6, 46, hip[2] + 1.5], knee], [6.4, 4.6, 2.9], (x, y, z, t) => (t > 0.75 ? bone(x, y, z) : hide(x, y, z, t * 0.4)));
    } else {
      // Thigh forward to the stifle, then the gaskin back down to the hock.
      chain(R, [[hip[0], hip[1] + 1, hip[2]], [hip[0] + s * 0.6, 43, -16], [knee[0], knee[1] + 2, knee[2] + 1], knee], [7.6, 5.2, 3.2, 2.6], (x, y, z, t) => (t > 0.8 ? bone(x, y, z) : hide(x, y, z, t * 0.35)));
    }
    R.ell(knee, 2.9, (x, y, z) => bone(x, y, z, 0.25));
    R.own(`${L.id}l`);
    const fx = knee[0];
    const fz = front ? knee[2] - 0.5 : knee[2] + 3;
    // Cannon bone: bare bone where the hide has worn off, bound round with strips of shroud.
    R.cap([fx, knee[1] - 1, knee[2]], [fx, 9, fz], 2.5, 2, (x, y, z, t) => {
      if (frac(y / 7) < 0.18 && t > 0.2) return shroud(x, y, z);
      return h(x / 1.5, y / 3, z / 1.5, 99) > 0.55 ? bone(x, y, z) : hide(x, y, z, 0.3);
    });
    // Fetlock and pastern, angled forward to the hoof.
    R.ell([fx, 8.5, fz], [2.6, 2.4, 2.8], (x, y, z) => bone(x, y, z, 0.1));
    R.cap([fx, 8, fz + 0.5], [fx, 4.2, fz + 2.6], 2.3, 2.2, (x, y, z) => hide(x, y, z, 0.2));
    // Cloven hooves of cracked bronze, green fire in the cracks.
    for (const d of [-1, 1]) {
      R.ell([fx + d * 1.3, 2.4, fz + 3.6], [1.55, 2.5, 3], (x, y, z) => {
        const crack = Math.abs(Math.sin(x * 2.3 + z * 1.7) + Math.sin(y * 1.9 - z)) < 0.12;
        return crack ? C.fire : bronze(x, y, z);
      });
    }
    R.cap([fx, 6.5, fz - 1.8], [fx, 4.5, fz - 3], 0.9, 0.4, bronze);
  }

  // Grave-fire in the bronze cracks glows.
  R.paint((x, y, z, col, owner, gx, gy, gz) => {
    if (col === C.fire) R.tintG(gx, gy, gz, C.fire, true);
    return null;
  });
  return R;
}

const MORROW_SPEC = [
  { id: 'body', parent: null, pivot: [0, 58, 0] },
  { id: 'neck', parent: 'body', pivot: NECK },
  { id: 'head', parent: 'neck', pivot: HEAD },
  { id: 'jaw', parent: 'head', pivot: JAW },
  ...[1, -1].flatMap((s, si) => LANTERNS.map((L, k) => ({ id: `L${si * LANTERNS.length + k}`, parent: 'head', pivot: [L.at[0] * s, L.at[1] - 3, L.at[2]] }))),
  ...[1, -1].flatMap((s, si) => SHROUDS.map((Sd, k) => ({ id: `S${si * SHROUDS.length + k}`, parent: 'head', pivot: [Sd.at[0] * s, Sd.at[1] - 1, Sd.at[2]] }))),
  { id: 'blaze', parent: 'head', pivot: HEAD },
  { id: 'tail', parent: 'body', pivot: [0, 66, -31] },
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee },
  ]),
];

let morrowKind = null;
export function buildMorrowgaunt() {
  if (!morrowKind) morrowKind = makeKind(sculptMorrowgaunt(), MORROW_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(morrowKind, mat);
  g.blaze.visible = false;
  const parts = {
    body: g.body,
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    tail: g.tail,
    blaze: g.blaze,
    lanterns: [0, 1, 2, 3].map((i) => g[`L${i}`]),
    shrouds: [0, 1, 2, 3].map((i) => g[`S${i}`]),
    // side: +1 left, -1 right.
    legs: LEGS.map((L) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, front: L.front })),
    bodyZ: g.body.position.z,
    bodyY: g.body.position.y,
  };
  return { root, mat, parts, tris: morrowKind.tris };
}

// ------------------------------------------------------------------------------------------- Gloamhound

const HLEGS = [
  { id: 'FL', s: 1, front: true, hip: [4.2, 20, 12], knee: [4.6, 10, 13.5] },
  { id: 'FR', s: -1, front: true, hip: [-4.2, 20, 12], knee: [-4.6, 10, 13.5] },
  { id: 'BL', s: 1, front: false, hip: [4.4, 21, -12], knee: [4.8, 9, -15] },
  { id: 'BR', s: -1, front: false, hip: [-4.4, 21, -12], knee: [-4.8, 9, -15] },
];

/**
 * A Gloamhound: a gaunt spectral moor hound, black as peat, its ribs standing through the hide with grave-fire
 * between them, a bone muzzle, lantern-lit eyes, a burial-chain collar with a little lantern hung under the
 * throat, and a long thin tail that burns out in green flame.
 */
function sculptGloamhound() {
  const R = new Rig(-14, -1, -34, 14, 38, 34, 1);
  R.own('body');
  R.ell([0, 20, 2], [4.6, 5, 7], (x, y, z, t, u) => jitter(fire(u * 0.9), 0.04, h(x, y, z, 101)), true);
  R.ell([0, 21, 0], [6, 6.4, 15], (x, y, z, t, u) => {
    const ribs = Math.abs(x) > 2.4 && z > -4 && z < 10 && y > 15.5 && y < 24.5;
    if (ribs) {
      if (u < 0.78) return null;
      return frac((z + 3) / 2.6) < 0.45 ? bone(x, y, z, 0.2) : null;
    }
    return hide(x, y, z, Math.max(0, (y - 25) / 3) * 0.5);
  });
  R.ell([0, 22, 11], [5.6, 6, 5.6], (x, y, z) => hide(x, y, z, 0.15));
  R.ell([0, 22, -11], [5.4, 5.4, 5], (x, y, z) => hide(x, y, z, 0.1));
  // Spine knuckles and hips through the hide.
  for (let z = -13; z <= 12; z += 2.4) R.ell([0, 27 - Math.abs(z) * 0.04, z], [0.9, 1.1, 0.8], (x, y, zz) => bone(x, y, zz, 0.2));
  for (const s of [1, -1]) R.ell([s * 4.2, 25, -11], [1.6, 1.3, 2.2], (x, y, z) => bone(x, y, z));
  // Ragged belly and hackles.
  for (let z = -10; z <= 10; z += 2.2) {
    const r = h(z * 3, 2, 5, 102);
    if (r > 0.4) R.cap([(r - 0.5) * 4, 15.5, z], [(r - 0.5) * 5, 12 - r * 3, z - 1], 1, 0.3, (x, y, zz) => hide(x, y, zz, 0.2));
  }
  for (let z = 6; z <= 16; z += 1.8) R.cap([0, 26.5, z], [0, 29.5, z - 2.2], 1, 0.3, (x, y, zz) => hide(x, y, zz, 0.35));
  // The chain collar and the little lantern under the throat.
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    R.ell([Math.cos(a) * 4.4, 24 + Math.sin(a) * 4.2, 15.5 + Math.sin(a) * 0.6], k % 2 ? [0.6, 0.8, 0.4] : [0.4, 0.8, 0.6], (x, y, z, t, u) => (u < 0.4 ? null : iron(x, y, z)));
  }
  links(R, [0, 20, 16.5], [0, 17.5, 17], 0, 0.5);
  lantern(R, [0, 17, 17], 0.42);
  // A thin, whip-like tail that burns away to green flame.
  R.own('tail');
  chain(R, [[0, 24, -14], [0, 23, -19], [0, 20, -24], [0, 18, -29]], [1.6, 1.2, 0.9, 0.3], (x, y, z, t) => (t > 0.6 ? fire(0.2 + (t - 0.6) * 1.8) : hide(x, y, z, 0.2)));
  R.ell([0, 18.5, -28], [1.4, 1.8, 2.4], (x, y, z, t, u) => (h(x, y, z, 103) > 0.7 ? null : fire(0.3 + u * 0.6)), true);

  // Head: long and narrow, a bone muzzle, lantern eyes.
  R.own('head');
  const head = (x, y, z) => (z > 24 || y < 24.5 ? bone(x, y, z, 0.1) : hide(x, y, z, 0.2));
  R.ell([0, 26, 20], [3.6, 3.6, 4.2], head);
  chain(R, [[0, 25.6, 22], [0, 24.6, 26], [0, 23.8, 30]], [2.8, 2.2, 1.7], head);
  R.ell([0, 24.4, 30.6], [1, 0.9, 0.8], () => 0x0c0a08);
  for (const s of [1, -1]) {
    R.ell([s * 2.5, 26.6, 23.4], [1.2, 1.1, 1.3], () => 0x0c0a08);
    R.ell([s * 2.8, 26.6, 23.9], [0.85, 0.85, 0.85], (x, y, z, t, u) => (u < 0.5 ? 0xf0ffb0 : C.fire), true);
    chain(R, [[s * 2.4, 28.6, 18.6], [s * 3.6, 32, 16.6], [s * 4, 33.6, 14.4]], [1.4, 1, 0.3], (x, y, z, t) => (t > 0.5 && h(x, y, z, 104) > 0.6 ? null : hide(x, y, z, 0.25)), [1, 1, 0.5]);
  }
  for (let z = 25; z <= 30; z += 1) for (const s of [1, -1]) R.set(s * 1.4, 22.9, z, C.boneHi);
  R.own('jaw');
  chain(R, [[0, 23.4, 20.5], [0, 22.4, 25], [0, 22, 29.5]], [2, 1.6, 1.2], (x, y, z) => bone(x, y, z), [1.1, 0.8, 1]);
  for (let z = 25; z <= 29; z += 1) for (const s of [1, -1]) R.set(s * 1.2, 23, z, C.boneHi);
  chain(R, [[0, 21.6, 28], [0.2, 19.4, 28.3], [0, 17.8, 28]], [0.4, 0.3, 0.15], (x, y, z, t) => fire(0.3 + t * 0.6), undefined, true);

  // Legs: long and thin, bare bone below the knee, bronze-shod claws.
  for (const L of HLEGS) {
    const { s, front, hip, knee } = L;
    R.own(`${L.id}u`);
    chain(R, [hip, [hip[0] + s * 0.3, (hip[1] + knee[1]) / 2 + 1, front ? hip[2] - 0.5 : hip[2] + 2.5], knee], [front ? 3 : 3.8, 2, 1.3], (x, y, z, t) => (t > 0.8 ? bone(x, y, z) : hide(x, y, z, t * 0.3)));
    R.own(`${L.id}l`);
    const fz = front ? knee[2] + 0.4 : knee[2] + 2.4;
    R.cap(knee, [knee[0], 2.6, fz], 1.2, 1, (x, y, z) => (h(x, y, z, 105) > 0.4 ? bone(x, y, z) : hide(x, y, z, 0.3)));
    R.ell([knee[0], 1.6, fz + 1.2], [1.5, 1.4, 2], (x, y, z) => hide(x, y, z, 0.1));
    for (const d of [-1, 0, 1]) R.cap([knee[0] + d * 0.8, 1.4, fz + 2.4], [knee[0] + d * 0.9, 0.3, fz + 3.8], 0.55, 0.2, bronze);
  }
  return R;
}

const HOUND_SPEC = [
  { id: 'body', parent: null, pivot: [0, 20, 0] },
  { id: 'head', parent: 'body', pivot: [0, 25, 16] },
  { id: 'jaw', parent: 'head', pivot: [0, 23.2, 20.5] },
  { id: 'tail', parent: 'body', pivot: [0, 24, -14] },
  ...HLEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee },
  ]),
];

let houndKind = null;
export function buildGloamhound() {
  if (!houndKind) houndKind = makeKind(sculptGloamhound(), HOUND_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(houndKind, mat);
  const parts = {
    body: g.body,
    head: g.head,
    jaw: g.jaw,
    tail: g.tail,
    legs: HLEGS.map((L) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, front: L.front })),
  };
  return { root, mat, parts, tris: houndKind.tris };
}
