import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from './beastKit.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, ell, formKind, hoop, horn, lathe, lerp, lock, path, plates, slab, toneAt, vnoise, web } from './giantForm.js';
import { MORROW as C } from '../data/morrowgaunt.js';

/**
 * Morrowgaunt, the Barrow Stag, and the Gloamhounds that run before it, carved with src/entities/giantForm.js. +z is
 * forward, +y is up, x > 0 is the creature's left. A design unit is S metres; the game scales the whole model up
 * (MORROW_SCALE, GLOAMHOUND_SCALE).
 *
 * Morrowgaunt is a stag as tall as a house that has been a long time in the ground. Peat-black hide hangs on it in long
 * locks, rotted through on the flanks so that the ribs stand bare and the grave-fire inside them shows; its face is a
 * skull with a barrow mark burning on the brow. It wears what it was buried in: a twisted torc and a breast disc of
 * cracked bronze, a pall with a woven hem over the loins, chains. Its crown is a great elk's, broad palms and long
 * tines, hung with grave lanterns, candles, moss and tattered shrouds. The lanterns and the shrouds are joints of their
 * own, so they swing and stream as it moves; the fire that runs out along the tines when it is enraged is shown only then.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const MORROW_SCALE = 2;
export const GLOAMHOUND_SCALE = 1.15;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const HIDE = [C.hideLo, C.hide, 0x342b28, 0x483c36, 0x615147, 0x7d6a5c];
const BONE = [0x5a4f3a, C.boneLo, 0xa49a7c, C.bone, 0xd0c7a9, C.boneHi];
const BRONZE = [0x34230f, C.bronzeLo, C.bronze, C.bronzeHi, 0xe2b474];
const VERDI = [0x2c5847, C.verdigris, 0x79b89c];
const MOSS = [0x26381a, C.moss, C.mossHi, 0x86a44e];
const LINEN = [0x3a3732, C.shroudLo, C.shroud, C.shroudHi, 0xd2cec2];
const IRON = [0x1e1f22, C.iron, 0x54575c, C.ironHi];
const WAX = [0x9a8f6c, 0xcfc49a, 0xf0e8c8];
const PIT = 0x0a0807;
const FIRE = [C.fireLo, C.fire, C.fireHi].map((c) => c | GLOW);

const frac = (v) => v - Math.floor(v);
const h1 = (i, s) => hash3(i, 3, 1, s);
const mirror = (s) => (p) => [p[0] * s, p[1], p[2]];

/* ------------------------------------------------------------ what they are made of ------------------------------------------------------------ */

/** Hide: hair lying in long streaks, worn grey where bone pushes at it. */
const hide = (q, worn = 0) => toneAt(HIDE, 0.36 + q.ny * 0.24 - q.crease * 0.2 + worn + (vnoise(q.x * 0.55, q.y * 0.16, q.z * 0.3, 501) - 0.5) * 0.5);
const hair = (q) => {
  const t = q.shape.along(q.x, q.y, q.z);
  return toneAt(HIDE, 0.16 + t * 0.4 + q.ny * 0.1 - q.crease * 0.2 + h1((q.shape.k ?? 0) * 7.7, 502) * 0.32);
};
const cracks = plates(7, 503, 1.5);
/** Old bone, dark in its cracks. */
function bone(q, more = 0) {
  if (cracks(q.x, q.y, q.z).edge < 0.17) return BONE[1];
  return toneAt(BONE, 0.56 + q.ny * 0.22 + q.nz * 0.06 - q.crease * 0.34 + more + (vnoise(q.x * 0.24, q.y * 0.24, q.z * 0.24, 504) - 0.5) * 0.34);
}
/** Cracked bronze gone green in the hollows. */
function bronze(q, more = 0) {
  const n = vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 505);
  if (n - q.ny * 0.12 > 0.6) return toneAt(VERDI, 0.4 + q.ny * 0.4 + (n - 0.6));
  return toneAt(BRONZE, 0.48 + q.ny * 0.3 - q.crease * 0.2 + more);
}
const moss = (q) => toneAt(MOSS, 0.4 + q.ny * 0.3 + (vnoise(q.x * 0.5, q.y * 0.3, q.z * 0.5, 506) - 0.5) * 0.7);
const iron = (q) => (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 507) > 0.66 ? BRONZE[1] : toneAt(IRON, 0.5 + q.ny * 0.4));
/** Funeral linen, in folds. */
const linen = (q, fold = 0) => toneAt(LINEN, 0.52 + q.ny * 0.16 + fold + (vnoise(q.x * 0.2, q.y * 0.2, q.z * 0.2, 508) - 0.5) * 0.3);
/** Fire: hot at the root, green out to its tip. */
const fire = (q, from = 0) => FIRE[2 - Math.min(2, Math.floor((from + q.shape.along(q.x, q.y, q.z) * 0.95) * 3))];
/** Antler: bark-dark and mossed at the root, grooved along its length, pale at the points. */
function antler(q, from = 0) {
  const t = from + q.shape.along(q.x, q.y, q.z) * (1 - from);
  if (t < 0.5 && q.ny > 0.25 && vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 509) > 0.36 + t) return moss(q);
  return toneAt(BONE, 0.2 + t * 0.56 + q.ny * 0.16 + (vnoise(q.x * 0.7, q.y * 0.14, q.z * 0.7, 510) - 0.5) * 0.46);
}

/** Paint for whatever is not the creature's own: what it was buried with, and what has grown on it. */
function dressing(q) {
  switch (q.tag) {
    case 'hair': return hair(q);
    case 'bone': return bone(q, 0.06);
    case 'bronze': return bronze(q);
    case 'chain': return iron(q);
    case 'moss': return moss(q);
    case 'pit': return PIT;
    case 'wax': return toneAt(WAX, 0.4 + q.ny * 0.4 + (vnoise(q.x, q.y * 0.3, q.z, 511) - 0.5) * 0.5);
    case 'fire': return fire(q);
    case 'coal': return FIRE[1];
    case 'spark': return FIRE[2];
    default: return hide(q);
  }
}

/** A chain hung from `a` to `b`, sagging by `sag`: links turned one way and the other. */
function chain(a, b, sag, r = 1) {
  const n = Math.max(2, Math.round((Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + sag * 1.4) / (1.75 * r)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return ell('chain', [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)], i % 2 ? [r, r * 1.2, r * 0.5] : [r * 0.5, r * 1.2, r], { hard: true });
  });
}
/** A flame standing at `p`, leaning back: one tall tongue and two small. */
const flame = (p, len, r) => [[0, 0, 1], [0.9, 0.2, 0.6], [-0.8, -0.3, 0.7]].map(([x, z, k]) => path('fire', [[p[0] + x * r * 0.6, p[1], p[2] + z * r], [p[0] + x * r, p[1] + len * 0.45 * k, p[2] + z * r - len * 0.06], [p[0] + x * r * 0.5, p[1] + len * k, p[2] + z * r - len * 0.3 * k]], r * (k === 1 ? 1 : 0.62), 0.25, { hard: true }));
/** A stub of grave candle, its wax run down, still burning green. */
const candle = (p, len) => [path('wax', [p, [p[0], p[1] + len, p[2]]], 1, 0.85, { hard: true }), ell('wax', p, [1.5, 0.9, 1.5], { hard: true }), path('fire', [[p[0], p[1] + len + 0.7, p[2]], [p[0], p[1] + len + 2.8, p[2] - 0.4]], 0.72, 0.25, { hard: true })];

/* ------------------------------------------------------------ Morrowgaunt ------------------------------------------------------------ */

const NECK = [0, 66, 22];
const HEAD = [0, 82, 41];
const JAW = [0, 78.5, 46];
const LEGS = [
  { id: 'FL', s: 1, front: true, hip: [8, 58, 19], knee: [8.6, 34, 22] },
  { id: 'FR', s: -1, front: true, hip: [-8, 58, 19], knee: [-8.6, 34, 22] },
  { id: 'BL', s: 1, front: false, hip: [8.5, 60, -22], knee: [9, 25, -27] },
  { id: 'BR', s: -1, front: false, hip: [-8.5, 60, -22], knee: [-9, 25, -27] },
];

/** The barrel, eaten through from flank to flank where the ribs stand bare. */
const HOLE = { y: 57, z: 5, ry: 9.4, rz: 14 };
const holeAt = (y, z) => Math.sqrt(((y - HOLE.y) / HOLE.ry) ** 2 + ((z - HOLE.z) / HOLE.rz) ** 2) - 1 + (vnoise(y * 0.42, z * 0.42, 3, 521) - 0.5) * 0.34;
function barrel() {
  const hulk = ell('hide', [0, 58, -2], [12.4, 13, 29]);
  return { tag: 'hide', hard: false, d: (x, y, z) => Math.max(hulk.d(x, y, z), -holeAt(y, z) * 9) };
}
const HEM = (z) => 53.5 + Math.sin(z * 0.9) * 1.2 + vnoise(z * 0.5, 1, 2, 522) * 4;

function mBody() {
  const ridge = (z) => 58 + 13 * Math.sqrt(Math.max(0.05, 1 - ((z + 2) / 29) ** 2)) + (z > 6 ? Math.min(3, (z - 6) * 0.3) : 0);
  const shapes = [
    barrel(),
    ell('hide', [0, 61.5, 20], [10.4, 11.5, 9.6]),
    ell('hide', [0, 62, -22], [10.8, 10.8, 10.4]),
    ell('fire', [0, 56.6, 5], [4.6, 7.6, 10]),
    path('bone', [[0, 46, 20], [0, 44.6, 10], [0, 45.8, -8]], 1.9, 1.3, { hard: true }),
    // The torc: a rope of bronze about the base of the neck, open at the throat between two heavy ends.
    path('torc', Array.from({ length: 15 }, (_, i) => {
      const a = -1.32 + (i / 14) * (Math.PI + 2.64);
      return [Math.cos(a) * 11.4, 64.6 + Math.sin(a) * 6.4, 25.6 - Math.sin(a) * 9.6];
    }), 1.75, 1.75, { hard: true }),
    ...both((s) => ell('bronze', [s * 3.4, 57.8, 35.4], [2.7, 2.7, 2.5], { hard: true })),
    // The breast disc hangs under it on a chain, a coal of grave-fire in the boss.
    lathe('disc', [0, 50.4, 31.4], [[0, 6], [1.4, 6.2], [2, 5.4], [2.3, 2.6], [3.6, 1.9]], 'z'),
    ell('spark', [0, 50.4, 35], [1.3, 1.3, 0.9], { hard: true }),
    ...both((s) => chain([s * 3.2, 56.4, 35], [s * 2.6, 55.6, 33.6], 0.4, 0.9)),
    ...chain([4.8, 46.4, 32.4], [5.6, 34, 31], 0, 0.95),
  ];
  // The backbone, knuckle by knuckle, tallest over the withers.
  for (let i = 0; i < 16; i++) {
    const z = -31 + i * 3.7;
    const tall = z > 4 ? 6.6 - Math.abs(z - 16) * 0.22 : 3 + (i % 2) * 0.6;
    shapes.push(horn('bone', [0, ridge(z) - 0.8, z], [0, 1, -0.32], tall, 1.7, [0, 0, -1]));
  }
  let n = 0;
  for (const s of [1, -1]) {
    // Ribs over the fire, shoulder blade and hip bone through the hide.
    for (let i = 0; i < 6; i++) {
      const z = -6 + i * 4.3;
      shapes.push(path('rib', [[s * 2, 69, z + 0.8], [s * 9, 66.6, z + 0.3], [s * 12, 59.6, z - 0.6], [s * 10.6, 51.4, z + 0.4], [s * 5.6, 46.6, z + 2.4]], 1.35, 0.95, { hard: true }));
    }
    shapes.push(
      ell('hide', [s * 7.4, 61, 19], [5.4, 11.5, 8]), ell('hide', [s * 7, 60, -21], [6.4, 11.5, 10]),
      ell('blade', [s * 11.6, 65, 17.4], [1.8, 6.6, 3.6], { hard: true, rot: [0.36, 0, s * 0.14] }), path('bone', [[s * 12.6, 70.4, 14.6], [s * 13.3, 65, 17.6], [s * 12.6, 59.4, 20.4]], 0.8, 0.6, { hard: true }),
      ell('bone', [s * 8.4, 69.4, -20.4], [3, 2.2, 5], { hard: true, rot: [0.2, 0, s * -0.5] }),
    );
    // Rags of hide over the ribs, and the shaggy skirt of the belly, brisket and haunch.
    for (let i = 0; i < 7; i++) {
      const z = -8 + i * 4.2;
      if (i % 3 !== 1) shapes.push(lock([s * 11.4, 66.4, z], 5 + h1(n, 523) * 6, 1.5, s * 0.8, -0.6, n));
      n++;
    }
    for (let i = 0; i < 12; i++) {
      const z = -28 + i * 4.2;
      const w = 9.4 * Math.sqrt(Math.max(0.1, 1 - ((z + 2) / 33) ** 2));
      shapes.push(lock([s * w, 49 + (Math.abs(z + 2) > 18 ? 3 : 0), z], 6 + h1(n, 524) * 8, 2, s * 0.5, -1.6, n++));
    }
    for (let i = 0; i < 4; i++) shapes.push(lock([s * (3 + i * 2.6), 58 - i, 28.6 - i * 1.4], 8 + h1(n, 525) * 5, 2.2, s * 0.6, 0.6, n++));
    // The pall's hem hangs clear of the flank in rags.
    for (let i = 0; i < 4; i++) {
      const z = -8.6 - i * 4.8;
      const x = s * (12.9 - Math.max(0, i - 2) * 1.2);
      shapes.push(web('pall', [x * 0.97, 57, z], [x * 1.05, 47.4 - h1(i + s, 526) * 7, z + 0.6], [x * 0.96, 57, z - 4.6], [x * 1.04, 47.4 - h1(i + 9 + s, 526) * 7, z - 4.2], 0.55, { dip: 0.3 }));
    }
  }
  for (let i = 0; i < 9; i++) shapes.push(lock([(h1(i, 527) - 0.5) * 7, 47, -24 + i * 4.6], 7 + h1(i, 528) * 8, 2, 0, -1.6, n++));
  return carveForm({
    K: 1.25, pivot: [0, 58, 0], box: [-18, 18, 30, 82, -39, 40], shapes, shell: 0.95, blend: 2.4, core: HIDE[0], paint: (q) => {
      const { x, y, z, tag } = q;
      if (tag === 'hide' && z < -7.4 && z > -27.6 && q.d < 0.95) {
        // The pall: dark linen lying over the loins, a woven border along its hem.
        const low = HEM(z);
        if (y > low && y < 90) {
          const up = y - low;
          const edge = Math.min(z + 27.6, -7.4 - z);
          if (vnoise(x * 0.4, y * 0.4, z * 0.4, 529) > 0.74) return q.d > 0 ? 0 : hide(q, 0.1);
          if (edge < 1.3) return BRONZE[2];
          if (up > 3 && up < 7.4) return up < 3.8 || up > 6.6 ? BRONZE[1] : Math.abs(frac(z / 4.4) - 0.5) * 4.4 < Math.abs(up - 5.2) + 0.5 ? BRONZE[3] : VERDI[0];
          return linen(q, -0.2 + (Math.abs(x) > 4 && frac(z / 3.4 + y * 0.04) < 0.24 ? -0.2 : 0));
        }
      }
      if (q.d > 0) return 0;
      if (tag === 'hide') return hide(q, holeAt(y, z) < 0.16 && Math.abs(x) > 5 ? 0.3 : y > 68 ? 0.14 : 0);
      if (tag === 'rib') return bone(q, 0.1);
      if (tag === 'blade') return bone(q);
      if (tag === 'fire') return FIRE[vnoise(x * 0.3, y * 0.3 + z * 0.1, z * 0.3, 530) > 0.54 ? 2 : q.ny > -0.3 ? 1 : 0];
      if (tag === 'torc') return frac(q.shape.along(x, y, z) * 26 + (y + x) * 0.12) < 0.36 ? BRONZE[0] : bronze(q, 0.12);
      if (tag === 'disc') {
        // Rings and spokes chased into the bronze.
        const r = Math.hypot(x, y - 50.4);
        const a = Math.atan2(x, y - 50.4);
        return Math.abs(r - 4.9) < 0.42 || (r < 4.3 && r > 2.4 && Math.abs(frac((a / Math.PI) * 4 + r * 0.12) - 0.5) < 0.16) ? BRONZE[0] : bronze(q, 0.1);
      }
      if (tag === 'pall') {
        const { s, t, edge } = q.shape.at(x, y, z);
        if (t > 0.5 && vnoise(y * 0.6, z * 0.6, 7, 531) > 0.68) return 0;
        return edge < 0.7 ? LINEN[0] : linen(q, -0.24 + (Math.abs(s - 0.5) < 0.14 ? 0.2 : 0));
      }
      return dressing(q);
    },
  });
}

function mTail() {
  const shapes = [path('hide', [[0, 66, -30], [0, 63.4, -35], [0, 58, -37.6]], 2.8, 1.6)];
  for (let i = 0; i < 8; i++) shapes.push(lock([Math.cos(i * 2.4) * 1.4, 60 - i * 0.6, -36.6 + Math.sin(i * 2.4)], 9 + h1(i, 535) * 5, 1.5, Math.cos(i * 2.4) * 2, -1.4 + Math.sin(i * 2.4), i + 200));
  return carveForm({ K: 1.3, pivot: [0, 66, -31], box: [-6, 6, 38, 71, -43, -26], shapes, core: HIDE[0], paint: (q) => (q.d > 0 ? 0 : dressing(q)) });
}

function mNeck() {
  const line = [[0, 63, 20], [0, 70, 29], [0, 77, 36.4], [0, 82, 41]];
  const shapes = [path('hide', line, 9.4, 5.8), ell('hide', [0, 62, 25], [8, 7.6, 7])];
  // The bones of the neck stand along its crest.
  for (let i = 0; i < 7; i++) {
    const t = 0.1 + i * 0.13;
    shapes.push(ell('bone', [0, 63 + t * 19 + 6.6 - t * 1.6, 20 + t * 21 - 5.6 + t * 0.6], [1.7, 1.9, 1.7], { hard: true }));
  }
  // The mane: three rows of long locks from jaw to breast, some of them grave-cloth.
  let n = 300;
  for (let row = 0; row < 6; row++) {
    const t = 0.06 + row * 0.165;
    const c = [0, 62 + t * 20, 21 + t * 21];
    const r = lerp(9.2, 5.6, t);
    for (let i = 0; i < 7; i++) {
      const a = -1.5 + i * 0.5;
      const rag = h1(n, 541) > 0.88;
      const at = [Math.sin(a) * r, c[1] - Math.cos(a) * r * 0.66 + 1, c[2] + Math.cos(a) * r * 0.6];
      const L = lock(at, 8 + h1(n, 542) * 6 + (1 - Math.abs(a) / 1.5) * 4, 2, Math.sin(a) * 1.4, -1.4 - h1(n, 543) * 2, n++);
      L.rag = rag;
      shapes.push(L);
    }
  }
  shapes.push(...chain([7.4, 70, 29], [-7.4, 70, 29], 14, 1.05).map((s) => s));
  return carveForm({
    K: 1.25, pivot: NECK, box: [-15, 15, 38, 92, 8, 52], shapes, blend: 2, core: HIDE[0],
    paint: (q) => (q.d > 0 ? 0 : q.shape.rag ? linen(q, -0.14 - q.shape.along(q.x, q.y, q.z) * 0.2) : dressing(q)),
  });
}

/* The crown: a beam a side (the left given, the right its mirror), broad palms of bone between its upper tines, and long points. */
const BEAM = [[4.5, 90, 41], [12, 97, 38], [20, 106, 33], [28, 116, 29], [35, 126, 29], [40, 134, 33], [43, 140, 39]];
const TINES = [
  { pts: [[8, 94, 40], [10, 95, 49], [11, 98, 57], [10, 103.6, 62]], r: 2.3 }, // over the face
  { pts: [[14, 99, 37], [20, 102, 45.6], [24.4, 107.6, 52], [25, 115, 55]], r: 2.1 },
  { pts: [[22, 108, 32], [24.4, 117, 36.4], [25, 126.4, 39]], r: 1.9 },
  { pts: [[27, 115, 29], [33, 117.4, 20], [38, 122, 11.6], [39.6, 130, 5.6]], r: 2 }, // sweeping behind
  { pts: [[34, 125, 29], [42, 126, 22], [49.6, 131.4, 16.6]], r: 1.7 },
  { pts: [[37, 129, 30], [38, 139, 26], [37, 149, 24]], r: 1.7 }, // the points of the crown
  { pts: [[39, 131, 32], [47, 137, 29.6], [53.4, 143.4, 30.4]], r: 1.6 },
  { pts: [[41, 136, 36], [45.6, 147, 38.4]], r: 1.3 },
  { pts: [[30, 120, 30], [31, 129, 39], [28.6, 136.4, 45.6]], r: 1.6 },
];
const TIPS = [BEAM[BEAM.length - 1], ...TINES.map((t) => t.pts[t.pts.length - 1])];
/** The palms: which two tines (or -1, the beam's own end) the bone spreads between, and how far out along them. */
const PALMS = [[3, 4, 0.62], [4, 6, 0.66], [6, 7, 0.6], [5, 6, 0.42], [2, 8, 0.5]];
/** Lanterns hanging from the crown: [anchor on the antler, chain length, size]. Left side; mirrored. */
const LANTERNS = [
  { at: [23, 110, 51], len: 9, size: 1.05 },
  { at: [36, 120, 13], len: 12, size: 1.2 },
];
/** Shrouds hanging off the beams: [anchor, length, width]. Left side; mirrored. */
const SHROUDS = [
  { at: [16, 101, 36], len: 25, wd: 8.5 },
  { at: [31, 122, 28], len: 22, wd: 7.5 },
];
const along3 = (pts, t) => {
  const k = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(k));
  return pts[i].map((v, j) => lerp(v, pts[i + 1][j], k - i));
};

function crown() {
  const shapes = [];
  for (const s of [1, -1]) {
    const m = mirror(s);
    shapes.push(path('beam', BEAM.map(m), 3.5, 0.6, { hard: true, pow: 1.5 }));
    for (const t of TINES) shapes.push(path('tine', t.pts.map(m), t.r, 0.34, { hard: true }));
    for (const [a, b, out] of PALMS) {
      const [A, B] = [TINES[a].pts, TINES[b].pts];
      shapes.push(web('palm', m(A[0]), m(along3(A, out)), m(B[0]), m(along3(B, out)), 0.85, { dip: 0.3 }));
    }
    // The burr it grows from, moss in beards, candles stuck along the beam, chains slung from point to point.
    shapes.push(ell('burr', m([4.6, 90.6, 41]), [4.4, 2.2, 4.4], { hard: true }));
    [[1, 0.5], [2, 0], [2, 0.6], [3, 0.2], [3, 0.8]].forEach(([i, f], k) => {
      const p = BEAM[i].map((v, j) => lerp(v, BEAM[i + 1][j], f));
      shapes.push(Object.assign(lock(m([p[0], p[1] - 1.6, p[2]]), 5 + h1(k + s, 551) * 6, 1.5, 0, -0.8, k), { tag: 'moss' }));
    });
    shapes.push(...candle(m([9.6, 97.4, 39.4]), 2.6), ...candle(m([17.4, 106, 34.4]), 3.4), ...candle(m([31.4, 122.6, 28.6]), 2.4), ...candle(m([21.4, 105.6, 47.4]), 2));
    shapes.push(...chain(m([13, 98, 38]), m([34, 118.6, 17.4]), 8, 0.95), ...chain(m([22, 113, 34.6]), m([37, 128.6, 28]), 6, 0.85));
    for (const L of LANTERNS) shapes.push(...chain(m(L.at), m([L.at[0], L.at[1] - 3, L.at[2]]), 0, 0.8));
  }
  return shapes;
}

function mHead() {
  const shapes = [
    ell('skull', [0, 86, 42.4], [6.2, 6.2, 7.6]),
    path('skull', [[0, 84.4, 47], [0, 82, 55], [0, 80, 62]], 5, 3.1, { flat: 0.94 }),
    path('skull', [[0, 89.4, 47], [0, 86.2, 55], [0, 83, 62.6]], 1.7, 1.1),
    ell('pit', [0, 82.2, 64], [1.9, 1.7, 2.4], { hard: true }),
    // The barrow mark burns between the eyes.
    ell('brow', [0, 89.6, 47.6], [3.7, 1.9, 4.4], { hard: true, rot: [0.42, 0, 0] }),
    ...crown(),
  ];
  for (const s of [1, -1]) {
    shapes.push(
      path('bone', [[s * 6, 85, 41], [s * 7.2, 82.4, 48], [s * 5, 80.4, 54.4]], 1.5, 0.9, { hard: true }),
      hoop('bone', [s * 5.6, 86, 49.4], 2.9, 1, 'x'),
      ell('pit', [s * 5, 86, 49.6], [1.9, 2.5, 2.7], { hard: true }),
      ell('spark', [s * 6, 86, 50], [1.3, 1.4, 1.5], { hard: true }),
      // Fire streams up and back out of the socket.
      path('fire', [[s * 6.8, 87, 50], [s * 8, 90, 47], [s * 8.8, 93.4, 42.4]], 1.25, 0.3, { hard: true }),
      path('fire', [[s * 6.8, 86.6, 49], [s * 8.6, 88.4, 45.4], [s * 9.8, 89.6, 41.4]], 0.9, 0.3, { hard: true }),
      web('ear', [s * 5.6, 89, 41], [s * 13.6, 93, 33.6], [s * 5.8, 85.4, 38.4], [s * 12.4, 88.6, 31], 0.7, { dip: 0.12 }),
      path('hair', [[s * 5.6, 89, 41], [s * 10, 91.8, 37], [s * 14, 93.2, 33]], 1.2, 0.4, { hard: true }),
    );
    for (let i = 0; i < 6; i++) shapes.push(slab('tooth', [s * (3.5 - i * 0.22), 78.4 - i * 0.18, 50.4 + i * 1.75], [0.7, 1.15, 0.68], 0.25));
    for (let i = 0; i < 3; i++) shapes.push(lock([s * (4 + i * 0.6), 82 + i, 38 - i], 8 + i * 2, 1.8, s * 0.6, -1, i + 420));
  }
  return carveForm({
    K: 1.25, pivot: HEAD, box: [-56, 56, 66, 151.5, 2, 68], shapes, blend: 1.8, core: BONE[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'skull') return z < 41 + Math.abs(x) * 0.3 ? hide(q, 0.1) : bone(q, z > 58 ? -0.08 : 0.06);
      if (tag === 'brow') {
        // Three curling arms, cut deep and lit from inside.
        const u = x;
        const v = (z - 47.6) * 0.9;
        const r = Math.hypot(u, v);
        const a = Math.atan2(v, u);
        return r < 3.4 && q.ny > 0.2 && Math.abs(frac((a / (Math.PI * 2)) * 3 + r * 0.2) - 0.5) < 0.17 ? FIRE[r < 1.2 ? 2 : 1] : bone(q, 0.12);
      }
      if (tag === 'beam') return antler(q);
      if (tag === 'tine') return antler(q, 0.34);
      if (tag === 'palm') {
        const { s, t, edge } = q.shape.at(x, y, z);
        return edge < 0.8 ? BONE[4] : toneAt(BONE, 0.3 + t * 0.4 + (Math.abs(frac(s * 4) - 0.5) > 0.4 ? -0.18 : 0) + (vnoise(x * 0.3, y * 0.3, z * 0.3, 552) - 0.5) * 0.3);
      }
      if (tag === 'burr') return vnoise(x * 0.9, y * 0.9, z * 0.9, 553) > 0.5 ? moss(q) : BONE[2];
      if (tag === 'ear') return q.shape.at(x, y, z).edge < 0.8 ? HIDE[4] : HIDE[1];
      if (tag === 'tooth') return BONE[5];
      return dressing(q);
    },
  });
}

function mJaw() {
  const shapes = [
    ...both((s) => [
      path('bone', [[s * 4.6, 80.4, 43.6], [s * 4, 77, 48], [s * 2.6, 76, 55], [s * 1.2, 76.2, 61]], 1.9, 1.35, { hard: true }),
      ...[0, 1, 2, 3, 4, 5].map((i) => slab('tooth', [s * (3.1 - i * 0.24), 78.2 - i * 0.06, 50 + i * 1.75], [0.6, 1, 0.62], 0.25)),
    ]),
    ell('bone', [0, 76.2, 60.8], [2.6, 1.5, 2], { hard: true }),
    // What it breathes runs over in strings of cold fire.
    path('fire', [[0, 75.6, 61], [0.5, 71.6, 61.2], [0.1, 67, 60]], 0.75, 0.3, { hard: true }),
    path('fire', [[1.8, 75.8, 58], [2.1, 73, 58], [1.9, 70.6, 57.4]], 0.55, 0.3, { hard: true }),
    ...[0, 1, 2, 3, 4].map((i) => lock([(i - 2) * 1.3, 76, 50 - Math.abs(i - 2)], 7 + h1(i, 555) * 4, 1.3, 0, -1, i + 440)),
  ];
  return carveForm({ K: 1.5, pivot: JAW, box: [-8, 8, 62, 83, 40, 65], shapes, blend: 1, core: BONE[0], paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? BONE[5] : q.tag === 'bone' ? bone(q, -0.02) : dressing(q)) });
}

/** A grave lantern, `size` big, its ring at `top`: a green flame behind horn panes in a cage of old bronze. */
function lantern([x, y, z], size) {
  const w = 2.7 * size;
  const tall = 6.6 * size;
  const shapes = [
    hoop('bronze', [x, y, z], 1.1 * size, 0.45 * size, 'x'),
    lathe('roof', [x, y - 0.8 * size, z], [[0, 0.5 * size], [1 * size, 1.1 * size], [1.9 * size, w * 1.36], [2.5 * size, w * 1.42]], 'y'),
    lathe('bronze', [x, y - 2.5 * size - tall, z], [[0, w * 1.2], [1.1 * size, w * 1.3], [1.5 * size, w * 0.7], [2.2 * size, 0.4 * size]], 'y'),
    path('flame', [[x, y - 2.5 * size - tall * 0.94, z], [x, y - 2.5 * size - tall * 0.5, z], [x, y - 2.5 * size, z]], w * 0.86, w * 0.5, { hard: true }),
  ];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    shapes.push(path('bronze', [[x + Math.cos(a) * w, y - 2.4 * size, z + Math.sin(a) * w], [x + Math.cos(a) * w * 1.12, y - 2.4 * size - tall * 0.55, z + Math.sin(a) * w * 1.12], [x + Math.cos(a) * w, y - 2.5 * size - tall, z + Math.sin(a) * w]], 0.55 * size, 0.55 * size, { hard: true }));
  }
  shapes.push(hoop('bronze', [x, y - 2.5 * size - tall * 0.55, z], w * 1.08, 0.42 * size, 'y'));
  return shapes;
}
const lampPaint = (q) => {
  if (q.d > 0) return 0;
  if (q.tag === 'flame') return FIRE[q.shape.along(q.x, q.y, q.z) > 0.62 ? 1 : vnoise(q.x * 0.7, q.y * 0.5, q.z * 0.7, 561) > 0.52 ? 2 : 1];
  return q.tag === 'roof' ? (frac((Math.atan2(q.x - q.shape.cx, q.z - q.shape.cz) / Math.PI) * 4) < 0.16 ? BRONZE[0] : bronze(q, 0.08)) : dressing(q);
};
function mLantern(L, s) {
  const at = [L.at[0] * s, L.at[1] - 3, L.at[2]];
  const top = [at[0], at[1] - L.len + 6 * L.size, at[2]];
  const lamp = lantern(top, L.size);
  Object.assign(lamp[1], { cx: at[0], cz: at[2] });
  const r = 5 * L.size;
  return carveForm({ K: 1.9, pivot: at, box: [at[0] - r, at[0] + r, top[1] - 12 * L.size, at[1] + 1.5, at[2] - r, at[2] + r], shapes: [...lamp, ...chain(at, [top[0], top[1] + 1.2, top[2]], 0, 0.85)], blend: 0.5, core: BRONZE[0], paint: lampPaint });
}

/** A shroud: three strips of rotten linen side by side, holed and ragged at the hem. */
function mShroud(Sd, s, k) {
  const at = [Sd.at[0] * s, Sd.at[1] - 1, Sd.at[2]];
  const [fx, fz] = [0.36 * s, 0.93];
  const pt = (a, y, o) => [at[0] + fx * a + fz * o, at[1] - y, at[2] + fz * a - fx * s * o];
  const w = Sd.wd / 3;
  const shapes = [path('knot', [pt(-Sd.wd / 2, 0, 0), pt(0, 1, 0), pt(Sd.wd / 2, 0, 0)], 1.1, 1.1, { hard: true })];
  for (let i = 0; i < 3; i++) {
    const a = -Sd.wd / 2 + i * w;
    const len = Sd.len * (0.72 + h1(i + k * 5, 565) * 0.34);
    shapes.push(web('cloth', pt(a, 0, 0), pt(a - 0.6 + i * 0.5, len, 1.6 - i * 1.4), pt(a + w, 0, 0.3), pt(a + w - 0.2 + i * 0.7, len * 0.9, 0.6 + i * 0.6), 0.5, { dip: -0.12 }));
  }
  return carveForm({
    K: 1.5, pivot: at, box: [at[0] - 7, at[0] + 7, at[1] - Sd.len * 1.2, at[1] + 2, at[2] - 8, at[2] + 8], shapes, core: LINEN[1], paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'knot') return linen(q, -0.1);
      const { s: u, t, edge } = q.shape.at(q.x, q.y, q.z);
      if (vnoise(u * 3 + q.y * 0.1, q.y * 0.5, k + q.z * 0.3, 566) > 0.9 - t * 0.24) return 0;
      return edge < 1 ? LINEN[0] : linen(q, 0.06 - t * 0.26 + (Math.abs(frac(u * 1.5) - 0.5) < 0.12 ? -0.18 : 0));
    },
  });
}

/** The fire that runs out along the tines when it is enraged. */
function mBlaze() {
  const shapes = [];
  for (const s of [1, -1]) for (const [i, p] of TIPS.entries()) shapes.push(...flame([p[0] * s, p[1] - 1.4, p[2]], 7 + h1(i, 571) * 3, 1.9));
  return carveForm({ K: 1.25, pivot: HEAD, box: [-58, 58, 96, 162, -2, 68], shapes, blend: 0.6, core: FIRE[2], paint: (q) => (q.d > 0 ? 0 : fire(q)) });
}

function mThigh({ s, front, hip, knee }, i) {
  const line = front ? [[hip[0], hip[1] + 2, hip[2] - 1], [hip[0] + s * 0.6, 46, hip[2] + 1.5], knee] : [[hip[0], hip[1] + 1, hip[2]], [hip[0] + s * 0.6, 43, -15.6], [knee[0], knee[1] + 3, knee[2] + 1.4], knee];
  const shapes = [path('hide', line, front ? 6.4 : 7.4, front ? 2.5 : 2.4), ell('joint', knee, [3, 3.2, 3.2], { hard: true })];
  if (front) shapes.push(path('hide', [[hip[0] + s, 56, hip[2] - 3], [hip[0] + s * 1.4, 46, hip[2] - 2.6]], 3.4, 1.6), ell('hide', [hip[0] + s * 0.4, 43, hip[2] - 1.4], [2.4, 3, 2.2]));
  else shapes.push(ell('hide', [hip[0] + s, 47, -17], [4.4, 8, 5.4]), path('bone', [[knee[0], knee[1] + 1, knee[2] - 1.4], [knee[0], knee[1] + 6, knee[2] - 3.4]], 1.5, 0.7, { hard: true }));
  for (let k = 0; k < 6; k++) shapes.push(lock([hip[0] + s * (2.4 + (k % 2)), front ? 50 - k * 2 : 48 - k * 2.4, (front ? hip[2] - 4.4 : -20.6) + (k % 3) * 1.4], 6 + h1(k + i * 7, 581) * 4, 1.6, s * 0.4, -1.8, k + i * 7 + 500));
  return carveForm({
    K: 1.25, pivot: hip, box: [Math.min(s * -1, s * 19), Math.max(s * -1, s * 19), knee[1] - 5, 70, Math.min(hip[2], knee[2]) - 12, Math.max(hip[2], knee[2]) + 10], shapes, blend: 2.2, core: HIDE[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'joint' ? bone(q, 0.05) : q.tag === 'hide' ? (q.y < knee[1] + 7 + vnoise(q.x * 0.5, q.z * 0.5, i, 582) * 5 ? bone(q, -0.04) : hide(q)) : dressing(q)),
  });
}
function mShin({ s, front, knee }, i) {
  const fx = knee[0];
  const fz = front ? knee[2] - 0.5 : knee[2] + 3;
  const shapes = [
    path('cannon', [[fx, knee[1] - 1, knee[2] + 0.4], [fx, 9, fz + 0.4]], 2.2, 1.8, { hard: true }),
    path('sinew', [[fx, knee[1] - 2, knee[2] - 2.4], [fx, 10, fz - 1.9]], 0.9, 0.8, { hard: true }),
    ell('joint', [fx, 8.6, fz + 0.3], [2.9, 2.5, 3], { hard: true }),
    path('hide', [[fx, 8, fz + 0.8], [fx, 4.6, fz + 2.8]], 2.4, 2.4),
    // A bronze cuff over the hoof, and what is left of the feathering.
    hoop('bronze', [fx, 5.2, fz + 2.6], 2.9, 0.75, 'y', { sq: 1.1 }),
    ell('bronze', [fx, 6, fz - 2.4], [1, 1.2, 1.1], { hard: true }),
    ...both((d) => ell('hoof', [fx + d * 1.55, 1.8, fz + 4], [1.75, 3.4, 3.8], { hard: true })),
    ...[0, 1, 2, 3, 4, 5].map((k) => lock([fx + Math.cos(k * 0.9 + 2.2) * 2.2, 9.6, fz - Math.abs(Math.sin(k * 0.9 + 2.2)) * 2], 5.4 + h1(k + i * 6, 585) * 2, 1.2, Math.cos(k * 0.9 + 2.2), -1.2, k + i * 6 + 560)),
  ];
  return carveForm({
    K: 1.5, pivot: knee, box: [fx - 6, fx + 6, 0, knee[1] + 3, Math.min(knee[2], fz) - 6, fz + 10], shapes, blend: 1, core: HIDE[0], shell: 0.7, paint: (q) => {
      const { x, y, z, tag } = q;
      if (tag === 'cannon') {
        // Strips of shroud, wound round and round it.
        const wind = frac((y + Math.atan2(x - fx, z - fz) * 0.9) / 5.6);
        const bound = y > 12 && y < knee[1] - (front ? 5 : 3) && wind < 0.52 && vnoise(y * 0.2, i, 1, 586) > 0.32;
        if (bound) return wind > 0.44 || wind < 0.06 ? LINEN[0] : linen(q, -0.06);
        return q.d > 0 ? 0 : bone(q);
      }
      if (q.d > 0) return 0;
      if (tag === 'joint') return bone(q, 0.06);
      if (tag === 'sinew') return HIDE[3];
      if (tag === 'hoof') return cracks(x * 1.7, y * 1.7, z * 1.7).edge < 0.3 && y > 0.8 && y < 4.6 ? FIRE[1] : bronze(q, 0.04);
      return dressing(q);
    },
  });
}

const MORROW_SPEC = [
  { id: 'body', parent: null, pivot: [0, 58, 0], make: mBody },
  { id: 'neck', parent: 'body', pivot: NECK, make: mNeck },
  { id: 'head', parent: 'neck', pivot: HEAD, make: mHead },
  { id: 'jaw', parent: 'head', pivot: JAW, make: mJaw },
  ...[1, -1].flatMap((s, si) => LANTERNS.map((L, k) => ({ id: `L${si * LANTERNS.length + k}`, parent: 'head', pivot: [L.at[0] * s, L.at[1] - 3, L.at[2]], make: () => mLantern(L, s) }))),
  ...[1, -1].flatMap((s, si) => SHROUDS.map((Sd, k) => ({ id: `S${si * SHROUDS.length + k}`, parent: 'head', pivot: [Sd.at[0] * s, Sd.at[1] - 1, Sd.at[2]], make: () => mShroud(Sd, s, si * 2 + k) }))),
  { id: 'blaze', parent: 'head', pivot: HEAD, make: mBlaze },
  { id: 'tail', parent: 'body', pivot: [0, 66, -31], make: mTail },
  ...LEGS.flatMap((L, i) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip, make: () => mThigh(L, i) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee, make: () => mShin(L, i) },
  ]),
];

/** Grave-fire is drawn in its own colour: the screen's tone curve would bleach the green out of it. */
const fireMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

let morrowKind = null;
export function buildMorrowgaunt() {
  if (!morrowKind) morrowKind = formKind(MORROW_SPEC, S);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(morrowKind, mat, fireMat);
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

/* ------------------------------------------------------------ Gloamhound ------------------------------------------------------------ */

const HLEGS = [
  { id: 'FL', s: 1, front: true, hip: [4.2, 20, 12], knee: [4.6, 10, 13.5] },
  { id: 'FR', s: -1, front: true, hip: [-4.2, 20, 12], knee: [-4.6, 10, 13.5] },
  { id: 'BL', s: 1, front: false, hip: [4.4, 21, -12], knee: [4.8, 9, -15] },
  { id: 'BR', s: -1, front: false, hip: [-4.4, 21, -12], knee: [-4.8, 9, -15] },
];
const HK = 2.1;

/**
 * A Gloamhound: a gaunt moor hound, black as peat and longer in the leg than any living dog. The hide is gone from its
 * ribs and grave-fire burns between them; its muzzle is bare bone, its hackles stand like thorns, it wears a chieftain's
 * bronze collar with a lantern under the throat and a rag of pall over the shoulders, and its tail burns away at the end.
 */
function hBody() {
  const gap = (y, z) => Math.sqrt(((y - 20.2) / 4.3) ** 2 + ((z - 3.6) / 6.4) ** 2) - 1 + (vnoise(y * 0.7, z * 0.7, 5, 601) - 0.5) * 0.3;
  const hulk = ell('hide', [0, 21, 1], [5.4, 6.2, 13.4]);
  const shapes = [
    { tag: 'hide', hard: false, d: (x, y, z) => Math.max(hulk.d(x, y, z), -gap(y, z) * 4.4) },
    ell('hide', [0, 21.6, 11.6], [5, 6.2, 5]),
    path('hide', [[0, 22, -5], [0, 22.4, -13]], 4, 4.4),
    path('hide', [[0, 22.4, 12], [0, 25, 17]], 4.6, 3.6),
    ell('fire', [0, 20, 3.6], [2, 3.5, 4.8]),
    path('bone', [[0, 15.4, 11.6], [0, 14.7, 4], [0, 16, -3]], 0.95, 0.7, { hard: true }),
    // The collar, its studs, and the lantern under the throat.
    hoop('collar', [0, 23.8, 14.6], 4.9, 0.8, 'z', { h: 1.5, sq: 1.04 }),
    ...lantern([0, 18.2, 18.4], 0.44).filter((s) => s.tag !== 'roof'),
    lathe('bronze', [0, 17.9, 18.4], [[0, 0.3], [0.7, 1.6], [1.1, 1.7]], 'y'),
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    if (Math.sin(a) > -0.86) shapes.push(horn('bronze', [Math.cos(a) * 5.4, 23.8 + Math.sin(a) * 5.4, 14.7], [Math.cos(a), Math.sin(a), 0], 1.8, 0.75));
  }
  // Backbone and hackles.
  for (let i = 0; i < 11; i++) {
    const z = -14 + i * 2.5;
    shapes.push(horn('bone', [0, 26.4 + (z > 6 ? (z - 6) * 0.16 : 0), z], [0, 1, -0.5], z > 2 ? 2.9 : 1.9, 0.85));
  }
  let n = 700;
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const z = -1.4 + i * 2.5;
      shapes.push(path('bone', [[s * 1, 26, z + 0.4], [s * 4.2, 24.8, z + 0.2], [s * 5.4, 21, z - 0.4], [s * 4.7, 17.4, z + 0.2], [s * 1.8, 15.2, z + 1.2]], 0.68, 0.5, { hard: true }));
    }
    shapes.push(ell('hide', [s * 3.4, 21, 11.4], [2.6, 5.4, 4]), ell('hide', [s * 3.2, 21, -11.6], [2.9, 5, 4.6]), ell('bone', [s * 3.7, 25.6, -10.8], [1.4, 1, 2.3], { hard: true, rot: [0, 0, s * -0.4] }), ell('bone', [s * 5.6, 23.4, 11], [0.8, 3, 1.7], { hard: true, rot: [0.4, 0, 0] }));
    for (let i = 0; i < 7; i++) shapes.push(lock([s * (1.4 + (i % 2)), 27 - Math.abs(i - 4) * 0.1, 3 + i * 1.8], 4.4 + h1(n, 602) * 1.6, 0.85, s * 2.6, -3.4, n++));
    for (let i = 0; i < 9; i++) shapes.push(lock([s * 2.8, 16.6 + (Math.abs(i - 4) > 2 ? 1.2 : 0), -10 + i * 2.7], 3 + h1(n, 603) * 3, 0.95, s * 0.3, -0.8, n++));
    // The rag of pall, tied over the shoulders.
    shapes.push(web('pall', [s * 0.4, 28, 12.6], [s * 6.6, 16.8 + h1(s + 2, 604) * 2, 8.4], [s * 0.4, 27.4, 5.6], [s * 6.4, 18.6, 1.6], 0.42, { dip: 0.24 }));
  }
  return carveForm({
    K: HK, pivot: [0, 20, 0], box: [-9, 9, 8, 32, -20, 21.5], shapes, blend: 1.3, core: HIDE[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'hide') return hide(q, gap(y, z) < 0.14 && Math.abs(x) > 2 ? 0.26 : 0.04);
      if (tag === 'fire') return FIRE[vnoise(x * 0.6, y * 0.6, z * 0.6, 605) > 0.52 ? 2 : 1];
      if (tag === 'flame') return FIRE[2];
      if (tag === 'collar') return frac((Math.atan2(x, y - 23.8) / Math.PI) * 9) < 0.2 ? BRONZE[0] : bronze(q, 0.1);
      if (tag === 'pall') {
        const { t, edge } = q.shape.at(x, y, z);
        if (t > 0.4 && vnoise(y * 0.8, z * 0.8, x > 0 ? 1 : 4, 606) > 0.72) return 0;
        return edge < 0.6 ? LINEN[0] : Math.abs(edge - 1.7) < 0.36 ? BRONZE[2] : linen(q, -0.24);
      }
      return dressing(q);
    },
  });
}

function hTail() {
  return carveForm({
    K: HK, pivot: [0, 24, -14], box: [-4, 4, 11, 28, -37, -11], blend: 0.8, core: HIDE[0],
    shapes: [
      path('hide', [[0, 24, -14], [0, 23.4, -19], [0, 20.6, -24]], 1.9, 1),
      ...[0, 1, 2, 3, 4, 5].map((i) => lock([0, 23.4 - i * 0.5, -16 - i * 1.5], 3.6 + h1(i, 611), 0.9, (i % 2 ? 1 : -1) * 0.8, -2.4, i + 760)),
      ...[[0, 0, 1], [0.9, 0.8, 0.7], [-0.9, 0.5, 0.75], [0, -0.9, 0.66]].map(([x, y, k]) => path('fire', [[x * 0.4, 20.8 + y * 0.4, -23.4], [x, 18.8 + y * 1.4, -23.4 - 5 * k], [x * 1.4, 18.4 + y * 2.2, -23.4 - 11.6 * k]], 1.15 * k + 0.1, 0.25, { hard: true })),
    ],
    paint: (q) => (q.d > 0 ? 0 : dressing(q)),
  });
}

function hHead() {
  const shapes = [
    ell('skull', [0, 26.6, 19.6], [3.4, 3.3, 4]),
    path('skull', [[0, 25.9, 22], [0, 24.9, 26.4], [0, 24.1, 30.8]], 2.7, 1.55, { flat: 0.95 }),
    path('skull', [[0, 28.6, 21.4], [0, 26.8, 26], [0, 25.4, 30.8]], 0.9, 0.6),
    ell('pit', [0, 24.6, 32.1], [1, 0.95, 0.9], { hard: true }),
  ];
  for (const s of [1, -1]) {
    shapes.push(
      path('bone', [[s * 3.2, 26, 18.6], [s * 3.6, 24.9, 22], [s * 2.3, 24, 25.4]], 0.85, 0.5, { hard: true }),
      hoop('bone', [s * 2.5, 27, 23], 1.55, 0.52, 'x'), ell('pit', [s * 2.2, 27, 23.1], [1, 1.3, 1.4], { hard: true }), ell('spark', [s * 2.8, 27, 23.3], [0.72, 0.8, 0.9], { hard: true }),
      path('fire', [[s * 3.1, 27.6, 23], [s * 3.9, 29, 21], [s * 4.4, 30, 18.6]], 0.6, 0.22, { hard: true }),
      // Tall torn ears.
      web('ear', [s * 1.5, 29, 19.2], [s * 3.4, 33.2, 14.2], [s * 3.5, 27.6, 17], [s * 4.8, 31.2, 12.6], 0.42, { dip: 0.16 }),
      path('hair', [[s * 1.6, 29, 19.2], [s * 2.6, 31.6, 16.8], [s * 3.5, 33.6, 13.6]], 0.62, 0.3, { hard: true }),
    );
    for (let i = 0; i < 6; i++) shapes.push(path('tooth', [[s * (1.85 - i * 0.1), 23.4 - i * 0.05, 24.6 + i * 1.15], [s * (1.95 - i * 0.1), i === 4 ? 20.4 : 22.1, 24.8 + i * 1.15]], i === 4 ? 0.62 : 0.45, 0.2, { hard: true }));
    for (let i = 0; i < 4; i++) shapes.push(lock([s * (2.6 + (i % 2) * 0.5), 26.4 - i * 0.7, 17.8 - i * 0.4], 4.4 + h1(i, 621), 0.9, s * 0.7, -1.4, i + 780));
  }
  return carveForm({
    K: 2.4, pivot: [0, 25, 16], box: [-6.5, 6.5, 18, 38, 11, 34], shapes, blend: 1, core: HIDE[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'skull') return z < 20.6 + vnoise(x, y, 1, 622) * 1.6 ? hide(q, 0.08) : bone(q, 0.06);
      if (tag === 'ear') return q.shape.at(x, y, z).edge < 0.5 ? HIDE[4] : HIDE[1];
      if (tag === 'tooth') return BONE[5];
      return dressing(q);
    },
  });
}
function hJaw() {
  return carveForm({
    K: 2.4, pivot: [0, 23.2, 20.5], box: [-3.6, 3.6, 15.5, 25.5, 18, 32], blend: 0.6, core: HIDE[0],
    shapes: [
      ...both((s) => [
        path('bone', [[s * 2.3, 23.8, 20], [s * 1.9, 22.3, 23.4], [s * 0.9, 21.8, 29.6]], 0.95, 0.72, { hard: true }),
        ...[0, 1, 2, 3, 4].map((i) => path('tooth', [[s * (1.6 - i * 0.14), 22.6, 24 + i * 1.3], [s * (1.7 - i * 0.14), i === 4 ? 24.4 : 23.7, 24 + i * 1.3]], 0.42, 0.2, { hard: true })),
      ]),
      ell('bone', [0, 21.7, 29.4], [1.1, 0.8, 1.1], { hard: true }),
      path('tongue', [[0, 22.6, 22], [0, 22.6, 27.4]], 0.75, 0.5, { hard: true, flat: 1.5 }),
      path('fire', [[0.3, 21.2, 29], [0.6, 19, 29.2], [0.3, 16.4, 28.8]], 0.45, 0.22, { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? BONE[5] : q.tag === 'tongue' ? FIRE[0] : q.tag === 'bone' ? bone(q, 0.02) : dressing(q)),
  });
}

function hThigh({ s, front, hip, knee }, i) {
  const line = [[hip[0], hip[1] + 1, hip[2]], [hip[0] + s * 0.4, (hip[1] + knee[1]) / 2 + 1, front ? hip[2] - 0.6 : hip[2] + 2.6], knee];
  const shapes = [path('hide', line, front ? 3 : 3.8, 1.15), ell('bone', knee, [1.5, 1.6, 1.6], { hard: true })];
  for (let k = 0; k < 4; k++) shapes.push(lock([hip[0] + s * 0.8, hip[1] - 3 - k * 1.2, hip[2] - (front ? 1.8 : 0.6) + (k % 2)], 3.4 + h1(k + i * 5, 631), 0.85, s * 0.3, -1.4, k + i * 5 + 800));
  if (!front) shapes.push(path('bone', [[knee[0], knee[1] + 0.6, knee[2] - 0.8], [knee[0], knee[1] + 3, knee[2] - 1.8]], 0.75, 0.4, { hard: true }));
  return carveForm({
    K: HK, pivot: hip, box: [Math.min(0, s * 10), Math.max(0, s * 10), knee[1] - 2.5, hip[1] + 6, Math.min(hip[2], knee[2]) - 6, Math.max(hip[2], knee[2]) + 7], shapes, blend: 1, core: HIDE[0],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hide' ? (q.y < knee[1] + 2.4 + vnoise(q.x, q.z, i, 632) * 1.6 ? bone(q, -0.04) : hide(q, 0.04)) : dressing(q)),
  });
}
function hShin({ s, front, knee }, i) {
  const fx = knee[0];
  const fz = front ? knee[2] + 0.4 : knee[2] + 2.4;
  const shapes = [
    path('cannon', [knee, [fx, 2.8, fz]], 1.1, 0.95, { hard: true }), path('sinew', [[fx, knee[1] - 1, knee[2] - 1.2], [fx, 3.4, fz - 1.1]], 0.42, 0.4, { hard: true }),
    hoop('bronze', [fx, 4.2, fz - 0.1], 1.35, 0.5, 'y', { h: 1.7 }), ell('hide', [fx, 1.6, fz + 1.1], [2, 1.5, 2.3]),
  ];
  for (const d of [-1, 0, 1]) shapes.push(ell('hide', [fx + d * 1.15, 1.2, fz + 2.6 - Math.abs(d) * 0.4], [0.85, 0.95, 1.2]), path('claw', [[fx + d * 1.2, 1.2, fz + 3.4 - Math.abs(d) * 0.4], [fx + d * 1.45, 1, fz + 4.7 - Math.abs(d) * 0.4], [fx + d * 1.5, 0.3, fz + 5.6 - Math.abs(d) * 0.4]], 0.62, 0.22, { hard: true }));
  return carveForm({
    K: HK, pivot: knee, box: [fx - 3.4, fx + 3.4, 0, knee[1] + 2, Math.min(knee[2], fz) - 3, fz + 7], shapes, blend: 0.6, core: HIDE[0], shell: 0.45, paint: (q) => {
      if (q.tag === 'cannon') {
        const wind = frac((q.y + Math.atan2(q.x - fx, q.z - fz) * 0.4) / 2.6);
        if (q.y > 5 && q.y < knee[1] - 1.4 && wind < 0.5 && i % 2 === 0) return wind > 0.4 ? LINEN[0] : linen(q, -0.08);
        return q.d > 0 ? 0 : bone(q);
      }
      if (q.d > 0) return 0;
      if (q.tag === 'sinew') return HIDE[3];
      return q.tag === 'claw' ? bronze(q, 0.1) : dressing(q);
    },
  });
}

const HOUND_SPEC = [
  { id: 'body', parent: null, pivot: [0, 20, 0], make: hBody },
  { id: 'head', parent: 'body', pivot: [0, 25, 16], make: hHead },
  { id: 'jaw', parent: 'head', pivot: [0, 23.2, 20.5], make: hJaw },
  { id: 'tail', parent: 'body', pivot: [0, 24, -14], make: hTail },
  ...HLEGS.flatMap((L, i) => [
    { id: `${L.id}u`, parent: 'body', pivot: L.hip, make: () => hThigh(L, i) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: L.knee, make: () => hShin(L, i) },
  ]),
];

let houndKind = null;
export function buildGloamhound() {
  if (!houndKind) houndKind = formKind(HOUND_SPEC, S);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(houndKind, mat, fireMat);
  const parts = {
    body: g.body,
    head: g.head,
    jaw: g.jaw,
    tail: g.tail,
    legs: HLEGS.map((L) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, front: L.front })),
  };
  return { root, mat, parts, tris: houndKind.tris };
}
