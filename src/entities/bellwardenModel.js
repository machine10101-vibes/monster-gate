import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from './beastKit.js';
import { BELL as C } from '../data/bellwarden.js';

/**
 * Bellwarden, the Drowned Belfry, and the Shellscuttlers of its sea cave. Both are sculpted with the beast kit:
 * one voxel body cut at its joints. +z is forward, +y is up, x > 0 is the creature's left. Design unit = one
 * voxel of S; the game scales the whole model up (BELLWARDEN_SCALE, SHELLSCUTTLER_SCALE).
 *
 * Bellwarden is a hermit crab that has taken a sunken stone bell tower for its shell. The tower leans back over
 * it: a barnacle-crusted plinth, a shaft of sea-worn ashlar with arched windows glowing sea-green, an open
 * belfry stage where a verdigris bronze bell swings, a cornice and the stump of a broken spire. Kelp and a
 * fishing net hang off it, chains are wound about it and an anchor dangles from one of them. Out of the tower's
 * doorway comes the crab: coral-red and bone-white armoured legs, one huge crusher claw (its left) and one long
 * cutting claw (its right), stalked eyes and long feelers, with starfish and gull feathers stuck on.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const BELLWARDEN_SCALE = 1.8;
export const SHELLSCUTTLER_SCALE = 1.15;

const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const frac = (v) => v - Math.floor(v);

const STONES = [C.stone, C.stoneMid, C.stone, C.stoneLo, C.stone, C.stoneMid, C.stoneHi, C.stone];
const CORALS = [C.coral, C.coralMid, C.coral, C.coralLo, C.coral, C.coralHi];
const BONES = [C.bone, C.boneHi, C.bone, C.boneLo];
const VERDI = [C.verdi, C.verdiLo, C.verdi, C.verdiHi, C.verdi];
const GLOWS = [C.glow, C.glowHi, C.glow, C.glowLo, C.glow];

const coral = (x, y, z, hi = 0) => {
  const c = pick(CORALS, h(x / 2, y / 2, z / 2, 11));
  return jitter(hi > 0 ? mix(c, C.coralHi, hi * 0.4) : c, 0.07, h(x, y, z, 12));
};
const bone = (x, y, z) => jitter(pick(BONES, h(x / 2, y / 2, z / 2, 13)), 0.05, h(x, y, z, 14));
const verdi = (x, y, z) => jitter(pick(VERDI, h(x / 2, y / 2, z / 2, 15)), 0.07, h(x, y, z, 16));
const bronze = (x, y, z) => jitter(h(x, y, z, 17) > 0.5 ? C.bronze : C.bronzeHi, 0.06, h(x, y, z, 18));
const iron = (x, y, z) => jitter(h(x / 2, y / 2, z / 2, 19) > 0.62 ? C.rust : C.iron, 0.08, h(x, y, z, 20));
const kelp = (x, y, z, t) => jitter(mix(C.kelpLo, h(x, y / 3, z, 21) > 0.7 ? C.kelpHi : C.kelp, 0.4 + t * 0.6), 0.08, h(x, y, z, 22));
const glowC = (x, y, z) => jitter(pick(GLOWS, h(x / 2, y / 2, z / 2, 23)), 0.05, h(x, y, z, 24));
/** Banded crab armour: coral plates with a bone-white ring at every joint, `every` long along t. */
const limb = (every, cuff = 0.14) => (x, y, z, t) => (frac(t / every) < cuff ? bone(x, y, z) : coral(x, y, z, t * 0.3));

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, glow = false) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), [1, 1, 1], glow);
}

// --------------------------------------------------------------------------------------------- the tower

/** The tower's frame: its foot at O, leaning back by TILT about x. v runs up its axis, w out of its front. */
const TOWER = { y: 20, z: -12, tilt: 0.3 };
const CT = Math.cos(TOWER.tilt);
const ST = Math.sin(TOWER.tilt);
/** Tower-local (lx, v, w) to design space. */
const tw = (lx, v, w) => [lx, TOWER.y + v * CT + w * ST, TOWER.z - v * ST + w * CT];
const local = (x, y, z) => {
  const dy = y - TOWER.y;
  const dz = z - TOWER.z;
  return [x, dy * CT - dz * ST, dy * ST + dz * CT];
};

/** The tower's sections, foot to spire: [v0, v1, half width]. */
const PLINTH = [-3, 7, 16.5];
const SHAFT = [7, 40, 14.5];
const STRING = [40, 42.5, 16];
const BELFRY = [42.5, 61, 14.5];
const CORNICE = [61, 64.5, 16.5];
const SPIRE = [64.5, 86, 14];
/** The belfry's hollow: the walls are this thick, its floor and ceiling this high. */
const BELFRY_WALL = 3.2;
const BELFRY_IN = [44.5, 59.5];
/** Where the bell hangs: its headstock and the depth of its mouth, tower-local. */
const BELL_TOP = 58.6;
const BELL_LIP = 45.2;

/** Half width of the tower at height v, or 0 above / below it. */
function halfAt(v, lx, w) {
  if (v < PLINTH[0] || v > SPIRE[1]) return 0;
  if (v < PLINTH[1]) return PLINTH[2] - Math.max(0, v - 5) * 0.4;
  if (v < SHAFT[1]) return SHAFT[2] - (v - SHAFT[0]) * 0.015;
  if (v < STRING[1]) return STRING[2];
  if (v < BELFRY[1]) return BELFRY[2];
  if (v < CORNICE[1]) return CORNICE[2] - (v > 63.5 ? 0.6 : 0);
  // Corner pinnacles, then the spire, broken off in a jagged slant.
  const corner = Math.abs(lx) > 11.5 && Math.abs(w) > 11.5;
  if (corner && v < 71 - (h(lx > 0, 3, w > 0, 31) > 0.5 ? 3 : 0)) return 16;
  const s = SPIRE[2] * (1 - (v - SPIRE[0]) / (SPIRE[1] - SPIRE[0] + 3));
  const brk = 75 + Math.sin(lx * 0.55) * 2.5 + Math.cos(w * 0.7) * 1.5 + lx * 0.35 - w * 0.2;
  return v > brk ? 0 : s;
}

/** Which face a point is nearest and where along it: [face 0..3, lateral, depth below the face]. */
function faceOf(lx, w, hs) {
  if (Math.abs(lx) > Math.abs(w)) return [lx > 0 ? 1 : 3, w, hs - Math.abs(lx)];
  return [w > 0 ? 0 : 2, lx, hs - Math.abs(w)];
}

/** The lancet windows of the shaft: per face, [centre, half width, v0, v1]. Face 0 is the front. */
const LANCETS = [
  [[0, 2.6, 25, 35]],
  [[-5.5, 2.1, 15, 28], [5.5, 2.1, 15, 28], [0, 2.1, 30.5, 37]],
  [[-5.5, 2.1, 14, 30], [5.5, 2.1, 14, 30]],
  [[-5.5, 2.1, 15, 28], [5.5, 2.1, 15, 28], [0, 2.1, 30.5, 37]],
];
/** True inside a pointed (lancet) arch of half width hw from v0 up to v1, its point at v1. */
function inArch(lat, v, c, hw, v0, v1) {
  const d = Math.abs(lat - c);
  if (d > hw || v < v0) return false;
  const spring = v1 - hw * 1.3;
  if (v < spring) return true;
  // Two circular arcs meeting at the point.
  const r = hw * 1.6;
  const ox = c + (lat > c ? -1 : 1) * (r - hw);
  return Math.hypot(lat - ox, (v - spring) * 0.85) < r && v < v1;
}
/** 1 in a window opening, 2 on its stone frame, 0 elsewhere. */
function windowAt(face, lat, v) {
  for (const [c, hw, v0, v1] of LANCETS[face]) {
    if (inArch(lat, v, c, hw, v0, v1)) return 1;
    if (inArch(lat, v, c, hw + 1, v0 - 1, v1 + 1.2)) return 2;
  }
  return 0;
}
/** The belfry's open arches: one big pointed arch in each face. */
const belfryArch = (lat, v) => inArch(lat, v, 0, 7.6, BELFRY_IN[0], 57.5);
/** The doorway the crab comes out of, in the front of the plinth and the foot of the shaft. */
const doorway = (lat, v) => inArch(lat, v, 0, 10.5, -4, 22);

/** Sea-worn ashlar: courses of blocks with dark joints, quoins at the corners, weed low down and salt streaks. */
function ashlar(lx, v, w, hs, face, lat, dep) {
  const x = lx;
  const course = Math.floor((v + 40) / 3.4);
  const fv = frac((v + 40) / 3.4);
  const quoin = Math.abs(lat) > hs - (course % 2 ? 3.6 : 2.2);
  const off = course % 2 ? 3 : 0;
  const fl = frac((lat + off + 40) / 6.2);
  const block = h(Math.floor((lat + off + 40) / 6.2), course, face, 32);
  if (dep < 1.2 && (fv < 0.14 || (!quoin && fl < 0.1))) return jitter(C.mortar, 0.08, h(x, v, w, 33));
  let c = quoin ? (block > 0.5 ? C.stoneHi : C.stoneMid) : pick(STONES, block);
  // Weed green near the foot, salt streaks running down under the windows and the cornice.
  const weed = Math.max(0, 1 - (v + 3) / 22) + (h(lat / 3, v / 6, face, 34) > 0.8 ? 0.35 : 0);
  if (weed > 0.25 && h(x, v, w, 35) < weed * 0.8) c = h(x, v, w, 36) > 0.4 ? C.moss : C.mossLo;
  else if (h(Math.floor(lat), 3, face, 37) > 0.82 && h(x, v / 2, w, 38) > 0.45) c = mix(c, C.barnacleHi, 0.35);
  return jitter(c, 0.06, h(x, v, w, 39));
}

/** Calls fn(lx, v, w) for every cell of the design box that holds the tower-local box. */
function towerBox(R, v0, v1, half, fn, glow = false) {
  const cs = [];
  for (const lx of [-half, half]) for (const v of [v0, v1]) for (const w of [-half, half]) cs.push(tw(lx, v, w));
  const lo = [0, 1, 2].map((i) => Math.floor(Math.min(...cs.map((p) => p[i]))) - 1);
  const hi = [0, 1, 2].map((i) => Math.ceil(Math.max(...cs.map((p) => p[i]))) + 1);
  R.box(lo[0], lo[1], lo[2], hi[0], hi[1], hi[2], (x, y, z) => {
    const [lx, v, w] = local(x, y, z);
    if (v < v0 || v > v1 || Math.abs(lx) > half || Math.abs(w) > half) return null;
    return fn(lx, v, w, x, y, z);
  }, glow);
}

function tower(R) {
  // Masonry.
  towerBox(R, PLINTH[0], SPIRE[1], 17, (lx, v, w) => {
    const hs = halfAt(v, lx, w);
    if (!hs || Math.max(Math.abs(lx), Math.abs(w)) > hs) return null;
    const [face, lat, dep] = faceOf(lx, w, hs);
    // The belfry: hollow inside, an open arch through every face.
    if (v > BELFRY_IN[0] && v < BELFRY_IN[1]) {
      if (dep > BELFRY_WALL) return null;
      if (belfryArch(lat, v)) return null;
    }
    if (face === 0 && doorway(lat, v)) return dep < 5.5 ? null : jitter(C.mortar, 0.1, h(lx, v, w, 40));
    if (v < PLINTH[1] && dep < 1.5) {
      // The plinth is crusted in barnacles and old salt.
      const r = h(lx / 1.5, v / 1.5, w / 1.5, 41);
      if (r > 0.55) return jitter(r > 0.85 ? C.barnacleHi : C.barnacle, 0.08, h(lx, v, w, 42));
      if (r > 0.4) return jitter(C.barnacleLo, 0.08, h(lx, v, w, 43));
    }
    if (v >= SHAFT[0] && v < SHAFT[1]) {
      const win = windowAt(face, lat, v);
      if (win === 1 && dep < 2.2) return null;
      if (win === 2 && dep < 1.4) return jitter(C.stoneHi, 0.05, h(lx, v, w, 44));
    }
    if (v >= STRING[0] && v < STRING[1]) return jitter(v > 41.8 ? C.stoneHi : C.stoneMid, 0.05, h(lx, v, w, 45));
    if (v >= CORNICE[0] && v < CORNICE[1]) {
      // A corbel table: teeth along the underside.
      if (v < 62.4 && frac((lat + 40) / 2.4) < 0.45 && dep < 0.9) return null;
      return jitter(v > 63.5 ? C.stoneHi : C.stoneMid, 0.05, h(lx, v, w, 46));
    }
    if (v >= SPIRE[0]) {
      const top = v > 70 && h(lx, v, w, 47) > 0.55;
      return jitter(top ? C.stoneHi : pick(STONES, h(lx / 3, v / 3, w / 3, 48)), 0.07, h(lx, v, w, 49));
    }
    return ashlar(lx, v, w, hs, face, lat, dep);
  });
  // The windows' sea-green light, a cell behind the opening, and the belfry's lit inner walls.
  towerBox(R, SHAFT[0], BELFRY[1], 16, (lx, v, w) => {
    const hs = halfAt(v, lx, w);
    if (!hs) return null;
    const [face, lat, dep] = faceOf(lx, w, hs);
    if (v < SHAFT[1] && dep >= 2.2 && dep < 3.4 && windowAt(face, lat, v) === 1) return glowC(lx, v, w);
    if (v > BELFRY_IN[0] + 0.2 && v < 47 && dep > BELFRY_WALL && dep < BELFRY_WALL + 1.2 && !belfryArch(lat, v + 3)) return glowC(lx, v, w);
    return null;
  }, true);
}

/** Barnacles: little crusted cones with a dark mouth, on the tower's faces and the crab's legs. */
function barnacle(R, p, r, out) {
  R.ell(p, r, (x, y, z, t, u) => {
    const d = (x - p[0]) * out[0] + (y - p[1]) * out[1] + (z - p[2]) * out[2];
    if (d < -r * 0.2) return null;
    if (u < 0.5 && d > r * 0.45) return jitter(C.barnacleLo, 0.1, h(x, y, z, 51));
    return jitter(u > 0.8 ? C.barnacle : C.barnacleHi, 0.06, h(x, y, z, 52));
  });
}
/** A point on a face of the tower (face 0..3), `lat` across it and `out` proud of it, and the face's normal. */
function onFace(face, lat, v, out = 0) {
  const hs = halfAt(v, 0, 0) + out;
  const lw = [[lat, hs], [hs, lat], [lat, -hs], [-hs, lat]][face];
  const n = [[0, ST, CT], [1, 0, 0], [0, -ST, -CT], [-1, 0, 0]][face];
  return { p: tw(lw[0], v, lw[1]), n };
}

/** A hanging strand of kelp: a wavy ribbon down from p, `len` long. */
function kelpStrand(R, p, len, seed, n) {
  const pts = [p];
  const k = 5;
  for (let i = 1; i <= k; i++) {
    const f = i / k;
    const sway = Math.sin(seed * 3.1 + i * 1.3) * 1.6 * f;
    pts.push([p[0] + n[0] * (1.2 + f * 1.5) + sway * (n[2] !== 0 ? 1 : 0), p[1] - len * f, p[2] + n[2] * (1.2 + f * 1.5) + sway * (n[0] !== 0 ? 1 : 0)]);
  }
  chain(R, pts, [1.6, 1.4, 1.3, 1.1, 0.8, 0.45], kelp);
  // A broad blade or two along it.
  if (seed % 2 === 0) R.ell(pts[3], [1.8, 2.8, 1.8], (x, y, z) => kelp(x, y, z, 0.8));
}

/** An iron chain along `pts`: links alternately flat and edge-on. */
function chainLinks(R, pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.round(d / 2.4));
    for (let j = 0; j < n; j++) {
      const t0 = j / n;
      const t1 = (j + 0.8) / n;
      const p0 = a.map((v, k) => v + (b[k] - v) * t0);
      const p1 = a.map((v, k) => v + (b[k] - v) * t1);
      R.cap(p0, p1, (i + j) % 2 ? 0.95 : 1.15, (i + j) % 2 ? 0.95 : 1.15, iron);
    }
  }
}

/** A catenary between a and b, sagging by `sag`, as n + 1 points. */
function swag(a, b, sag, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  return out;
}

/** A ship's anchor hanging with its ring at p. */
function anchor(R, p, s = 1) {
  const [x, y, z] = p;
  R.ell([x, y, z], [1.6 * s, 1.6 * s, 0.9 * s], iron);
  R.cap([x, y - 1.2 * s, z], [x, y - 15 * s, z], 1.3 * s, 1.2 * s, iron);
  // The stock across the top.
  R.cap([x, y - 3 * s, z - 6 * s], [x, y - 3 * s, z + 6 * s], 0.9 * s, 0.9 * s, iron);
  // Arms curving up to the flukes.
  for (const d of [-1, 1]) {
    const pts = [[x, y - 15 * s, z], [x, y - 16 * s, z + d * 4 * s], [x, y - 14 * s, z + d * 7 * s], [x, y - 10.5 * s, z + d * 8 * s]];
    chain(R, pts, [1.3 * s, 1.2 * s, 1.1 * s, 0.6 * s], iron);
    R.ell([x, y - 11.5 * s, z + d * 8.2 * s], [0.9 * s, 2.4 * s, 1.6 * s], iron);
  }
  R.ell([x, y - 15.5 * s, z], 1.6 * s, iron);
  // Weed and barnacles on it.
  barnacle(R, [x + 0.9 * s, y - 8 * s, z + 0.5 * s], 0.9 * s, [1, 0, 0]);
  kelpStrand(R, [x, y - 16 * s, z + 1], 6 * s, 3, [0, 0, 1]);
}

/** A starfish lying on a surface at p with normal n. */
function starfish(R, p, n, r = 3.2, seed = 0) {
  // Two axes in the surface plane.
  const a = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
  const ul = Math.hypot(...u);
  const e1 = u.map((v) => v / ul);
  const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
  const col = (x, y, z) => jitter(h(x, y, z, 53) > 0.75 ? C.coralHi : C.starfish, 0.08, h(x, y, z, 54));
  R.ell(p, 1.2, col);
  for (let i = 0; i < 5; i++) {
    const ang = seed + (i / 5) * Math.PI * 2;
    const d = e1.map((v, k) => v * Math.cos(ang) + e2[k] * Math.sin(ang));
    R.cap(p, p.map((v, k) => v + d[k] * r + n[k] * 0.3), 1.0, 0.4, col);
  }
}

/** A gull feather stuck in at p, pointing along d. */
function feather(R, p, d, len = 5) {
  const tip = p.map((v, i) => v + d[i] * len);
  R.cap(p, tip, 0.9, 0.35, (x, y, z, t) => (t > 0.8 ? 0x5a5a5a : t < 0.12 ? 0xbcbcb0 : jitter(C.feather, 0.04, h(x, y, z, 55))));
}

/** A fishing net hung over a face: a sagging diamond mesh a cell proud of the stone. */
function net(R, face, lat0, lat1, v0, v1, seed) {
  towerBox(R, v0 - 6, v1 + 1, 18.2, (lx, v, w) => {
    const hs = halfAt(v, lx, w);
    if (!hs) return null;
    const [f, lat, dep] = faceOf(lx, w, hs);
    if (f !== face || dep > -0.2 || dep < -1.3) return null;
    if (lat < lat0 || lat > lat1) return null;
    const bottom = v0 + Math.sin((lat - lat0) * 0.45 + seed) * 2.5 - 3 * Math.sin(((lat - lat0) / (lat1 - lat0)) * Math.PI);
    if (v < bottom || v > v1) return null;
    const a = frac((lat + v) / 3.3);
    const b = frac((lat - v) / 3.3);
    if (a > 0.28 && b > 0.28) return null;
    return jitter(h(lat, v, seed, 56) > 0.7 ? C.ropeLo : C.rope, 0.08, h(lx, v, w, 57));
  });
  // Cork floats along its top edge.
  for (let l = lat0 + 1; l < lat1; l += 4.5) {
    const { p } = onFace(face, l, v1, 1.4);
    R.ell(p, [1.3, 1.1, 1.3], (x, y, z) => jitter(0xb07a40, 0.08, h(x, y, z, 58)));
  }
}

function shellDressing(R) {
  // Kelp hanging from the string course and the cornice.
  let seed = 0;
  for (let face = 0; face < 4; face++) {
    for (let l = -13; l <= 13; l += 4.2) {
      seed++;
      if (h(face, l, 7, 59) < 0.35) continue;
      const fromCornice = h(face, l, 8, 60) > 0.45;
      const v = fromCornice ? CORNICE[0] + 0.3 : STRING[0] + 0.2;
      const { p, n } = onFace(face, l + (h(face, l, 9, 61) - 0.5) * 2, v, fromCornice ? 2.1 : 1.2);
      kelpStrand(R, p, 8 + h(face, l, 10, 62) * 14, seed, n);
    }
  }
  // A net over the back and the left side, another over the right.
  net(R, 2, -12, 9, 12, 36, 1);
  net(R, 1, -13, 3, 18, 38, 2);
  net(R, 3, -2, 12, 9, 26, 3);
  // Chains: one belted round the shaft, one hanging from the cornice with an anchor on the end.
  const belt = [];
  for (const [face, l] of [[0, 15.5], [1, -15.5], [2, -15.5], [3, 15.5], [0, -15.5], [0, 15.5]]) belt.push(onFace(face, l, 33 + (face % 2) * 2.5, 1.6).p);
  // Round the four corners, sagging between them.
  for (let i = 0; i < 4; i++) {
    const a = tw([15.8, 15.8, -15.8, -15.8][i], 33 + (i % 2) * 2.5, [15.8, -15.8, -15.8, 15.8][i]);
    const b = tw([15.8, -15.8, -15.8, 15.8][i], 33 + ((i + 1) % 2) * 2.5, [-15.8, -15.8, 15.8, 15.8][i]);
    chainLinks(R, swag(a, b, 4.5, 9));
  }
  const top = tw(17.5, CORNICE[0] - 0.5, 9);
  const end = [26, 34, -2];
  chainLinks(R, swag(top, end, 3, 7));
  anchor(R, end, 1);
  // A shorter chain trailing from the right of the belfry.
  chainLinks(R, swag(tw(-15.5, 44, -10), tw(-19, 22, -15), 1.5, 6));

  // Barnacles scattered thick on the plinth and thinning up the shaft.
  for (let i = 0; i < 150; i++) {
    const face = Math.floor(h(i, 1, 2, 63) * 4);
    const v = -2 + h(i, 3, 4, 64) ** 1.8 * 40;
    const lat = (h(i, 5, 6, 65) - 0.5) * 28;
    if (face === 0 && doorway(lat, v + 1)) continue;
    if (v > SHAFT[0] && windowAt(face, lat, v)) continue;
    const { p, n } = onFace(face, lat, v, 0.3);
    barnacle(R, p, 1 + h(i, 7, 8, 66) * 1.1, n);
  }
  // Starfish on the stone.
  for (const [face, lat, v, r] of [[1, 4, 9, 3.4], [0, 9, 30, 3], [3, -6, 33, 3.2], [2, 3, 5, 3.6], [1, -9, 46, 2.6]]) {
    const { p, n } = onFace(face, lat, v, 0.6);
    starfish(R, p, n, r, face * 1.3);
  }
  // Gull feathers in the cornice and the broken spire.
  for (const [lx, v, w, d] of [[10, 64.5, 15, [0.3, 0.9, 0.4]], [-13, 64, 9, [-0.6, 0.8, 0.1]], [4, 76, -6, [0.2, 1, -0.3]], [-6, 73, 7, [-0.3, 0.9, 0.4]], [15, 41, -8, [0.8, 0.5, -0.2]]]) {
    const l = Math.hypot(...d);
    feather(R, tw(lx, v, w), d.map((q) => q / l), 5 + h(lx, v, w, 67) * 2);
  }
}

/** The great bell, hanging in the belfry from its headstock: verdigris bronze, the old metal showing at the lip. */
function bell(R) {
  towerBox(R, BELL_LIP - 1.5, BELL_TOP + 2, 12, (lx, v, w) => {
    // Headstock: a bronze-bound beam across the belfry, into the walls either side.
    if (v > BELL_TOP - 0.4 && v < BELL_TOP + 1.8 && Math.abs(w) < 1.6 && Math.abs(lx) < 11.4) return Math.abs(lx) > 9 ? bronze(lx, v, w) : jitter(C.ropeLo, 0.08, h(lx, v, w, 68));
    const s = (BELL_TOP - v) / (BELL_TOP - BELL_LIP);
    if (s < -0.02 || s > 1.04) return null;
    const rad = Math.hypot(lx, w);
    let r = 2.8 + 4.6 * Math.max(0, s) ** 1.6;
    if (s > 0.86) r += (s - 0.86) * 7;
    if (rad > r) return null;
    // Hollow: you can see up into its mouth.
    if (s > 0.14 && rad < r - 1.5) return null;
    // Bronze bands at the shoulder and the lip, a band of raised letters at the waist.
    if (s > 0.92 || Math.abs(s - 0.2) < 0.04 || Math.abs(s - 0.8) < 0.035) return bronze(lx, v, w);
    if (Math.abs(s - 0.5) < 0.05 && h(Math.atan2(lx, w) * 6, 1, 2, 69) > 0.5) return jitter(C.verdiHi, 0.05, h(lx, v, w, 70));
    // Verdigris, streaked paler where the water runs off it.
    const streak = h(Math.floor(Math.atan2(lx, w) * 5), 1, 1, 71) > 0.7;
    return streak ? jitter(C.verdiHi, 0.06, h(lx, v, w, 72)) : verdi(lx, v, w);
  });
  // The canons: a loop on its crown, and the clapper on its rope.
  R.cap(tw(0, BELL_TOP - 0.5, 0), tw(0, BELL_TOP + 0.5, 0), 1.6, 1.2, bronze);
  R.cap(tw(0, BELL_TOP - 2, 0), tw(0, BELL_LIP + 2.6, 0), 0.6, 0.6, iron);
  R.ell(tw(0, BELL_LIP + 2, 0), 1.8, iron);
}

// ---------------------------------------------------------------------------------------------- the crab

/** Walking legs, front to back: hip, knee and foot per side. */
const LEGS = [
  { id: 'L1', s: 1, z: 22, kz: 30, fz: 38 },
  { id: 'R1', s: -1, z: 22, kz: 30, fz: 38 },
  { id: 'L2', s: 1, z: 13, kz: 15, fz: 17 },
  { id: 'R2', s: -1, z: 13, kz: 15, fz: 17 },
  { id: 'L3', s: 1, z: 4, kz: 0, fz: -6 },
  { id: 'R3', s: -1, z: 4, kz: 0, fz: -6 },
];
const HIP_Y = 19;
const KNEE = [28, 31];
const FOOT = [40, 0];

function leg(R, L, i) {
  const { s } = L;
  const hip = [s * 12, HIP_Y, L.z];
  const knee = [s * KNEE[0], KNEE[1] - i * 0.6, L.kz];
  const foot = [s * FOOT[0], FOOT[1], L.fz];
  R.own(`${L.id}u`);
  R.cap(hip, knee, 4.2, 3.4, limb(0.34));
  R.ell(knee, 3.9, bone);
  // A few spines on the upper edge, and a barnacle or two.
  for (const f of [0.35, 0.6, 0.85]) {
    const p = hip.map((v, k) => v + (knee[k] - v) * f);
    R.cap([p[0], p[1] + 3, p[2]], [p[0] + s * 0.6, p[1] + 5.2, p[2] - 0.6], 0.8, 0.25, bone);
  }
  if (i % 2 === 0) barnacle(R, hip.map((v, k) => v + (knee[k] - v) * 0.5 + (k === 1 ? 3 : 0)), 1.1, [0, 1, 0]);
  R.own(`${L.id}l`);
  const mid = [s * (KNEE[0] + 7.5), 17, (L.kz + L.fz) / 2];
  chain(R, [knee, mid, foot], [3.4, 2.7, 0.7], (x, y, z, t) => (t > 0.72 ? (t > 0.9 ? C.boneHi : bone(x, y, z)) : frac(t / 0.5) < 0.1 ? bone(x, y, z) : coral(x, y, z, 0.2)));
  // Bristles down the back of the shin.
  for (const f of [0.25, 0.45, 0.65]) {
    const p = knee.map((v, k) => v + (mid[k] - v) * (f * 2 > 1 ? 1 : f * 2));
    R.cap(p, [p[0] - s * 1.6, p[1] - 1, p[2] - 1.5], 0.5, 0.2, () => C.coralLo);
  }
}

/** The crusher (left) and the cutter (right): shoulder, elbow, hand and the hinged finger. */
const CLAWS = {
  L: { s: 1, shoulder: [11, 19, 27], elbow: [21, 16, 37], hand: [20, 17, 49], hr: [9.5, 10.5, 12.5], thumb: [[18, 11, 58], [16, 9.5, 69]], tr: [4.6, 1.6], finger: [18, 22, 58], ftip: [[17, 20, 64], [15.5, 14.5, 70]], fr: [4.4, 3.4, 1.4] },
  R: { s: -1, shoulder: [-11, 19, 27], elbow: [-19, 18, 36], hand: [-18, 18, 45], hr: [5.4, 6.4, 9.5], thumb: [[-17, 14.5, 52], [-13, 13, 72]], tr: [2.8, 0.6], finger: [-17, 21.5, 52], ftip: [[-16, 21, 62], [-13, 16.5, 73]], fr: [2.6, 2, 0.5] },
};

function claw(R, side) {
  const c = CLAWS[side];
  const crusher = side === 'L';
  R.own(`claw${side}a`);
  R.cap(c.shoulder, c.elbow, crusher ? 5.4 : 4.2, crusher ? 4.6 : 3.6, limb(0.5));
  R.ell(c.elbow, crusher ? 5.4 : 4.2, (x, y, z) => (y > c.elbow[1] + 2 ? coral(x, y, z, 0.3) : bone(x, y, z)));
  R.own(`claw${side}h`);
  // The palm: coral above, bone below, studded with knobs.
  R.ell(c.hand, c.hr, (x, y, z, t, u) => {
    if (y < c.hand[1] - c.hr[1] * 0.35) return bone(x, y, z);
    if (u > 0.86 && h(x / 2.2, y / 2.2, z / 2.2, 73) > 0.8) return C.coralHi;
    return coral(x, y, z, Math.max(0, (y - c.hand[1]) / c.hr[1]) * 0.6);
  });
  if (crusher) {
    for (let i = 0; i < 12; i++) {
      const a = h(i, 1, 9, 74) * Math.PI * 2;
      const zz = c.hand[2] + (h(i, 2, 9, 75) - 0.5) * 16;
      const q = Math.sqrt(Math.max(0, 1 - ((zz - c.hand[2]) / c.hr[2]) ** 2));
      R.ell([c.hand[0] + Math.cos(a) * c.hr[0] * q * 0.96, c.hand[1] + Math.abs(Math.sin(a)) * c.hr[1] * q * 0.96, zz], 1.4, bone);
    }
  } else {
    // The cutter's palm is long and ridged, with a serrated keel.
    R.cap([c.hand[0], c.hand[1] + 5.6, c.hand[2] - 7], [c.hand[0], c.hand[1] + 5, c.hand[2] + 8], 1.2, 0.8, () => C.coralHi);
  }
  // The fixed finger, with teeth along its top.
  R.cap(c.hand.map((v, k) => (k === 2 ? v + c.hr[2] * 0.4 : k === 1 ? v - c.hr[1] * 0.25 : v)), c.thumb[0], c.tr[0] * 1.15, c.tr[0], coral);
  R.cap(c.thumb[0], c.thumb[1], c.tr[0], c.tr[1], (x, y, z, t) => (t > 0.65 ? (t > 0.9 ? C.boneHi : bone(x, y, z)) : coral(x, y, z, 0.2)));
  for (let t = 0.1; t < 0.85; t += crusher ? 0.2 : 0.09) {
    const p = c.thumb[0].map((v, k) => v + (c.thumb[1][k] - v) * t);
    R.ell([p[0], p[1] + c.tr[0] * (1 - t * 0.6) * 0.85, p[2]], crusher ? 1.8 : 0.9, bone);
  }
  R.own(`claw${side}f`);
  chain(R, [c.finger, ...c.ftip], c.fr, (x, y, z, t) => (t > 0.65 ? (t > 0.9 ? C.boneHi : bone(x, y, z)) : coral(x, y, z, 0.35)));
  for (let t = 0.2; t < 0.85; t += crusher ? 0.22 : 0.1) {
    const p = c.ftip[0].map((v, k) => v + (c.ftip[1][k] - v) * t);
    R.ell([p[0], p[1] - c.fr[1] * (1 - t * 0.6) * 0.8, p[2]], crusher ? 1.6 : 0.8, bone);
  }
}

function sculptBellwarden() {
  const R = new Rig(-46, -1, -58, 46, 106, 80, 1);

  // The crab's body: a coral cephalothorax coming out of the doorway, bone-white beneath.
  R.own('body');
  R.ell([0, 20, 15], [14, 10.5, 15], (x, y, z, t, u) => {
    if (y < 15) return bone(x, y, z);
    if (u > 0.85 && frac((z + 40) / 6.5) < 0.16) return C.coralLo;
    return coral(x, y, z, Math.max(0, (y - 22) / 8));
  });
  // The carapace's front: a ridged shield with a spiny rostrum between the eyes.
  R.ell([0, 26, 23], [11.5, 6.5, 8.5], (x, y, z, t, u) => (y < 23 ? null : u > 0.8 && h(x / 2, y / 2, z / 2, 76) > 0.78 ? C.boneHi : coral(x, y, z, 0.5)));
  R.cap([0, 28, 29], [0, 28.5, 33.5], 2.4, 0.4, bone);
  for (const s of [1, -1]) R.cap([s * 9, 28, 27], [s * 12, 29.5, 30], 1.4, 0.3, bone);
  // Mouthparts: hairy bone-white palps working below the face.
  for (const s of [1, -1]) for (const d of [0, 1]) R.cap([s * (2 + d * 2.4), 17 - d, 28], [s * (2.6 + d * 2.6), 12.5 - d, 31], 1.3, 0.6, (x, y, z, t) => (t > 0.6 ? C.coralLo : bone(x, y, z)));
  // The soft abdomen curls up into the tower out of sight; a little of it shows in the doorway's dark.
  R.ell([0, 17, 2], [11, 9.5, 9], (x, y, z) => jitter(h(x, y, z, 77) > 0.6 ? 0xc9826a : 0xb06a52, 0.08, h(x, y, z, 78)));
  // Water drips off its underside: a few gull feathers and a starfish stuck on the carapace.
  starfish(R, [-6, 29.5, 18], [0, 1, 0.2], 2.6, 0.4);
  feather(R, [7, 30, 14], [0.3, 0.9, -0.3], 5);

  // The tower shell.
  R.own('shell');
  tower(R);
  shellDressing(R);
  R.own('bell');
  bell(R);

  // Head: the eye stalks and the feelers.
  R.own('head');
  for (const s of [1, -1]) {
    chain(R, [[s * 3.6, 27, 30], [s * 4.8, 33, 32], [s * 6, 39, 33.5]], [1.9, 1.6, 1.5], (x, y, z, t) => (frac(t * 2.5) < 0.18 ? bone(x, y, z) : coral(x, y, z, 0.4)));
    R.ell([s * 6.3, 41.2, 34], [2.7, 3.1, 2.7], (x, y, z) => jitter(h(x, y, z, 79) > 0.7 ? 0x2a3a3a : C.eye, 0.15, h(x, y, z, 80)));
    R.set(s * 6.8, 42.6, 36.2, C.eyeHi, true);
    R.set(s * 7.4, 42.2, 35.6, C.eyeHi, true);
    R.set(s * 5.6, 40.4, 36.4, C.eyeHi, true);
    // Long feelers, sweeping up and out.
    chain(R, [[s * 2, 25.5, 31], [s * 5, 29, 40], [s * 10, 34, 49], [s * 16, 36, 56]], [0.9, 0.7, 0.5, 0.3], (x, y, z, t) => (frac(t * 6) < 0.3 ? C.coralHi : C.coral));
    chain(R, [[s * 1.2, 24, 31], [s * 2.6, 27, 36], [s * 4.4, 29.5, 39]], [0.6, 0.5, 0.3], () => C.coralMid);
  }

  claw(R, 'L');
  claw(R, 'R');
  LEGS.forEach((L, i) => leg(R, L, i >> 1));
  return R;
}

const BELL_PIVOT = tw(0, BELL_TOP + 0.7, 0);
const SPEC = [
  { id: 'body', parent: null, pivot: [0, HIP_Y, 12] },
  { id: 'shell', parent: 'body', pivot: tw(0, 4, 0) },
  { id: 'bell', parent: 'shell', pivot: BELL_PIVOT },
  { id: 'head', parent: 'body', pivot: [0, 26, 29] },
  ...['L', 'R'].flatMap((s) => [
    { id: `claw${s}a`, parent: 'body', pivot: CLAWS[s].shoulder },
    { id: `claw${s}h`, parent: `claw${s}a`, pivot: CLAWS[s].elbow },
    { id: `claw${s}f`, parent: `claw${s}h`, pivot: CLAWS[s].finger },
  ]),
  ...LEGS.flatMap((L, i) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 12, HIP_Y, L.z] },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * KNEE[0], KNEE[1] - (i >> 1) * 0.6, L.kz] },
  ]),
];

/** Model-space points (in the root's units) the brain uses for its effects: the bell's mouth and the windows. */
export const BELLWARDEN_POINTS = {
  bell: tw(0, BELL_LIP, 0).map((v) => v * S),
  belfry: tw(0, 52, 0).map((v) => v * S),
  spire: tw(0, 76, 0).map((v) => v * S),
  crusher: CLAWS.L.thumb[1].map((v) => v * S),
  cutter: CLAWS.R.thumb[1].map((v) => v * S),
  mouth: [0, 15 * S, 31 * S],
};

let bellwardenKind = null;
export function buildBellwarden() {
  if (!bellwardenKind) bellwardenKind = makeKind(sculptBellwarden(), SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(bellwardenKind, mat);
  // Its own glow material, so its windows can blaze when it is enraged without lighting every other monster's.
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1, 1, 1) });
  root.traverse((o) => {
    if (o.isMesh && o.material !== mat) o.material = glow;
  });
  const parts = {
    body: g.body,
    shell: g.shell,
    bell: g.bell,
    head: g.head,
    // side: +1 left (the crusher), -1 right (the cutter).
    claws: ['L', 'R'].map((s) => ({ a: g[`claw${s}a`], h: g[`claw${s}h`], f: g[`claw${s}f`], side: CLAWS[s].s })),
    legs: LEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
    bodyY: g.body.position.y,
    bodyZ: g.body.position.z,
  };
  return { root, mat, glow, parts, tris: bellwardenKind.tris };
}

// ------------------------------------------------------------------------------------------ Shellscuttler

const SLEGS = [
  { id: 'L1', s: 1, z: 7, dz: 4 },
  { id: 'R1', s: -1, z: 7, dz: 4 },
  { id: 'L2', s: 1, z: 3, dz: 0 },
  { id: 'R2', s: -1, z: 3, dz: 0 },
  { id: 'L3', s: 1, z: -1, dz: -4 },
  { id: 'R3', s: -1, z: -1, dz: -5 },
];
/** The three things the sea gave them to live in. */
export const SCUTTLER_SHELLS = ['lantern', 'helmet', 'jar'];

/** A ship's lantern: a brass cage round glowing panes, a cap and a ring to hang it by. */
function lanternShell(R) {
  const c = [0, 12, -3];
  R.box(c[0] - 5, c[1] - 6, c[2] - 5, c[0] + 5, c[1] + 6, c[2] + 5, (x, y, z) => {
    const ex = Math.abs(x - c[0]) > 3.9;
    const ez = Math.abs(z - c[2]) > 3.9;
    const ey = Math.abs(y - c[1]) > 4.9;
    if (ey || (ex && ez)) return bronze(x, y, z);
    if (Math.abs(y - c[1]) < 0.6 && (ex || ez)) return bronze(x, y, z);
    if (ex || ez) return null;
    return null;
  });
  // The panes, set a cell in from the frame, glowing like the Bellwarden's windows.
  R.box(c[0] - 4.5, c[1] - 5, c[2] - 4.5, c[0] + 4.5, c[1] + 5, c[2] + 4.5, (x, y, z) => {
    const ex = Math.abs(x - c[0]) > 3.4;
    const ez = Math.abs(z - c[2]) > 3.4;
    if ((ex || ez) && !(ex && ez) && Math.abs(y - c[1]) > 0.6) return glowC(x, y, z);
    return null;
  }, true);
  R.ell([c[0], c[1] + 7, c[2]], [4.5, 2.6, 4.5], (x, y, z) => (y < c[1] + 6 ? null : bronze(x, y, z)));
  R.cap([c[0], c[1] + 9, c[2]], [c[0], c[1] + 10.5, c[2]], 1, 0.8, bronze);
  // Continuous bail and cage tracery, including the two rear panes.
  const hoop = a => [0, 24.3 + Math.sin(a) * 1.8, -3 + Math.cos(a) * 1.8];
  for (let i = 0; i < 16; i++) R.cap(hoop(i * Math.PI / 8), hoop((i + 1) * Math.PI / 8), 0.49, 0.49, bronze);
  for (const side of [-1, 1]) {
    for (const z of [-7.6, 1.6]) {
      R.cap([side * 4.7, 6, z], [side * 4.7, 18.5, z], 0.76, 0.76, bronze);
      R.ell([side * 4.7, 18.5, z], 0.95, verdi);
    }
    for (const y of [9.5, 14.5]) {
      for (const point of [(u, v) => [side * 4.7, y + v, u - 3], (u, v) => [u, y + v, -3 + side * 4.7]]) {
        for (const d of [-1, 1]) {
          R.cap(point(0, 2.4), point(d * 3.5, 0), 0.44, 0.44, bronze);
          R.cap(point(0, -2.4), point(d * 3.5, 0), 0.44, 0.44, bronze);
        }
      }
    }
  }
  barnacle(R, [c[0] + 4.6, c[1] - 3, c[2] + 1], 1, [1, 0, 0]);
  barnacle(R, [c[0] - 2, c[1] + 7.6, c[2] - 2], 0.9, [0, 1, 0]);
  kelpStrand(R, [c[0] - 4.8, c[1] + 5, c[2] - 2], 5, 2, [-1, 0, 0]);
}

/** An old diving helmet: a brass dome with round portholes and a bolted collar. */
function helmetShell(R) {
  const c = [0, 12, -3];
  R.ell(c, [6.4, 6.6, 6.4], (x, y, z, t, u) => {
    if (u > 0.82) {
      // Portholes: front and both sides, dimly glowing glass.
      for (const d of [[0, 0, 1], [1, 0, 0], [-1, 0, 0]]) {
        const p = [c[0] + d[0] * 6, c[1] + 0.5, c[2] + d[2] * 6];
        const r = Math.hypot(x - p[0], y - p[1], z - p[2]);
        if (r < 2.3) return null;
        if (r < 3.1) return bronze(x, y, z);
      }
    }
    if (h(x / 2, y / 2, z / 2, 81) > 0.72) return verdi(x, y, z);
    return jitter(mix(C.bronze, C.bronzeLo, h(x / 3, y / 3, z / 3, 82) * 0.5), 0.06, h(x, y, z, 83));
  });
  for (const d of [[0, 0, 1], [1, 0, 0], [-1, 0, 0]]) R.ell([c[0] + d[0] * 5.3, c[1] + 0.5, c[2] + d[2] * 5.3], [d[0] ? 0.6 : 2.2, 2.2, d[2] ? 0.6 : 2.2], (x, y, z) => mix(C.glowLo, C.brine, h(x, y, z, 84) * 0.5), true);
  // Riveted port rims, slats and a pressure hose over the dome.
  for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0]]) {
    const port = (u, v, offset) => [6 * dx + u * dz + offset * dx, 12.5 + v, -3 + 6 * dz - u * dx + offset * dz];
    for (let i = 0; i < 20; i++) {
      const ring = a => port(2.65 * Math.cos(a), 2.65 * Math.sin(a), 0);
      const a = i * Math.PI / 10;
      R.cap(ring(a), ring(a + Math.PI / 10), 0.58, 0.58, bronze);
      if (!(i % 4)) R.ell(port(2.7 * Math.cos(a), 2.7 * Math.sin(a), 0.52), 0.44, () => C.boneHi);
    }
    for (const u of [-0.9, 0.9]) R.cap(port(u, -2.4, 0.25), port(u, 2.4, 0.25), 0.32, 0.32, () => C.bronzeLo);
  }
  chain(R, [[0, 19, -4], [0, 21, -5], [4, 21, -6], [7, 18, -7], [7, 10, -6], [4, 7, -4]],
    [1.4, 1, 0.95, 1, 1, 1.4], (x, y, z, t) => frac(t * 15) < 0.31 ? C.bronzeHi : C.verdiLo);
  // The collar and its bolts.
  R.cap([c[0], c[1] - 6, c[2]], [c[0], c[1] - 4.6, c[2]], 6.6, 6.6, (x, y, z) => (h(Math.round(Math.atan2(x, z - c[2]) * 3), 1, 1, 85) > 0.6 ? C.bronzeHi : C.bronzeLo));
  R.cap([c[0], c[1] + 6, c[2] - 1], [c[0], c[1] + 7.5, c[2] - 1.5], 1.6, 1.2, bronze);
  barnacle(R, [c[0] - 3, c[1] + 5, c[2] - 3], 1.1, [0, 1, 0]);
  starfish(R, [c[0] + 3.6, c[1] + 4.6, c[2] - 2.4], [0.55, 0.7, -0.4], 2, 1);
}

/** A clay jar lying on its side, its mouth to the front where the crab comes out. */
function jarShell(R) {
  const c = [0, 11, -4];
  R.ell(c, [6, 6, 8], (x, y, z, t, u) => {
    if (u < 0.82) return null;
    const wave = Math.cos(Math.atan2(y - 11, x) * 9);
    if (Math.abs(z + 4 - wave * 1.3) < 0.62) return C.brine;
    if (Math.abs(z + 4) < 2.35) return 0x174157;
    if (Math.abs(z + 4) < 3) return C.bronzeHi;
    if (frac((z + 20) / 4) < 0.15) return jitter(0x8a4a2a, 0.06, h(x, y, z, 86));
    if (h(x / 2, y / 2, z / 2, 87) > 0.82 && y > c[1]) return jitter(C.barnacle, 0.08, h(x, y, z, 88));
    return jitter(h(x / 3, y / 3, z / 3, 89) > 0.5 ? 0xb8683a : 0xa65a32, 0.07, h(x, y, z, 90));
  });
  // The neck and its lip.
  R.cap([c[0], c[1], c[2] + 7], [c[0], c[1], c[2] + 10.5], 4, 3.4, (x, y, z, t, u) => (u < 0.7 ? null : jitter(0xa65a32, 0.07, h(x, y, z, 91))));
  R.cap([c[0], c[1], c[2] + 10.3], [c[0], c[1], c[2] + 11.3], 4.2, 4.2, (x, y, z, t, u) => (u < 0.72 ? null : jitter(0xc8784a, 0.06, h(x, y, z, 92))));
  // Handles.
  for (const s of [1, -1]) chain(R, [[s * 3, c[1] + 3, c[2] + 7], [s * 6.5, c[1] + 4, c[2] + 6], [s * 5.8, c[1] + 3, c[2] + 2]], [0.9, 0.9, 0.9], () => 0xa65a32);
  R.ell([c[0], c[1] + 6, c[2] - 1], [2.4, 0.8, 2.4], (x, y, z) => kelp(x, y, z, 0.6));
  barnacle(R, [c[0] + 3, c[1] + 4.6, c[2] - 4], 1, [0.4, 0.9, 0]);
}

function sculptShellscuttler(shell) {
  const R = new Rig(-16, -1, -15, 16, 28, 22, 2);
  R.own('body');
  R.ell([0, 6, 4], [5.5, 3.6, 5], (x, y, z, t, u) => (y < 4.6 ? bone(x, y, z) : coral(x, y, z, Math.max(0, (y - 7) / 3))));
  R.cap([0, 7.5, 8.5], [0, 7.8, 10.5], 1.3, 0.3, bone);
  R.ell([0, 6.5, -1], [4.4, 3.8, 4], (x, y, z) => jitter(0xb06a52, 0.08, h(x, y, z, 93)));
  R.own('shell');
  if (shell === 'lantern') lanternShell(R);
  else if (shell === 'helmet') helmetShell(R);
  else jarShell(R);

  R.own('head');
  for (const s of [1, -1]) {
    R.cap([s * 1.6, 8, 8], [s * 2.4, 11.5, 9], 0.8, 0.7, (x, y, z) => coral(x, y, z, 0.3));
    R.ell([s * 2.5, 12.3, 9.2], [1.2, 1.4, 1.2], () => C.eye);
    R.ell([s * 2.55, 12.25, 10.1], [0.88, 0.96, 0.52], () => C.glow, true);
    R.ell([s * 2.55, 12.25, 10.55], [0.45, 0.6, 0.28], () => C.eye);
    R.set(s * 2.86, 12.8, 10.72, C.eyeHi, true);
    chain(R, [[s, 6.6, 8.5], [s * 1.7, 6.1, 10], [s * 0.6, 5.8, 11]], [0.84, 0.7, 0.36], bone);
    chain(R, [[s * 0.8, 7, 9.5], [s * 2.4, 9, 13], [s * 5, 10.5, 16]], [0.45, 0.35, 0.25], () => C.coralMid);
  }

  // Claws: the left one bigger, as with every hermit crab.
  for (const [side, s, big] of [['L', 1, 1.3], ['R', -1, 0.9]]) {
    R.own(`claw${side}`);
    R.cap([s * 4, 5.5, 8], [s * 6, 5, 11], 1.4 * big, 1.2 * big, coral);
    R.ell([s * 6, 5.5, 13], [2.2 * big, 2.4 * big, 3 * big], (x, y, z) => (y < 4.5 ? bone(x, y, z) : coral(x, y, z, 0.4)));
    R.cap([s * 5.8, 4.4, 15], [s * 5.4, 4, 18.5 * (0.85 + big * 0.12)], 1.1 * big, 0.4, (x, y, z, t) => (t > 0.6 ? C.boneHi : coral(x, y, z)));
    for (let i = 0; i < 3; i++) {
      const z = 11 + i * 1.45;
      R.cap([s * (6 + big), 6 + big, z], [s * (6 + big * 2.7), 6.7 + 1.6 * big, z - 0.75], 0.88, 0.32, (x, y, zz, t) => t > 0.55 ? C.boneHi : C.coralHi);
      R.ell([s * 5.65, 4.9, 15 + i * 1.05], 0.47, bone);
    }
    R.own(`claw${side}f`);
    R.cap([s * 6, 6.6, 15], [s * 5.6, 6, 18.5 * (0.85 + big * 0.12)], 1 * big, 0.35, (x, y, z, t) => (t > 0.6 ? C.boneHi : coral(x, y, z, 0.3)));
  }

  for (const L of SLEGS) {
    const { s, z, dz } = L;
    const knee = [s * 9.5, 9, z + dz];
    R.own(`${L.id}u`);
    R.cap([s * 4.2, 5.5, z], knee, 1.3, 1.1, (x, y, zz, t) => (t > 0.85 ? bone(x, y, zz) : coral(x, y, zz, 0.2)));
    R.ell(knee, [1.45, 1.46, 1.54], (x, y, zz) => y > 9.6 ? C.boneHi : C.coralLo);
    R.own(`${L.id}l`);
    R.cap(knee, [s * 13.5, 0.4, z + dz * 1.7], 1.1, 0.4, (x, y, zz, t) => (t > 0.84 ? C.boneHi : t > 0.63 ? C.coralLo : t > 0.49 ? C.bone : coral(x, y, zz, 0.1)));
  }
  return R;
}

const SCUTTLER_SPEC = [
  { id: 'body', parent: null, pivot: [0, 5.5, 3] },
  { id: 'shell', parent: 'body', pivot: [0, 6, -3] },
  { id: 'head', parent: 'body', pivot: [0, 7.5, 8] },
  ...['L', 'R'].flatMap((s) => [
    { id: `claw${s}`, parent: 'body', pivot: [(s === 'L' ? 1 : -1) * 4, 5.5, 8] },
    { id: `claw${s}f`, parent: `claw${s}`, pivot: [(s === 'L' ? 1 : -1) * 6, 6.6, 15] },
  ]),
  ...SLEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 4.2, 5.5, L.z] },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 9.5, 9, L.z + L.dz] },
  ]),
];

const scuttlerKinds = {};
let nextShell = 0;
/** A Shellscuttler; without a shell named, each one takes the next of the three in turn. */
export function buildShellscuttler(shell = SCUTTLER_SHELLS[nextShell++ % SCUTTLER_SHELLS.length]) {
  if (!scuttlerKinds[shell]) scuttlerKinds[shell] = makeKind(sculptShellscuttler(shell), SCUTTLER_SPEC, S, { greedy: true, ao: 0.8 });
  const kind = scuttlerKinds[shell];
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat);
  const parts = {
    body: g.body,
    shell: g.shell,
    head: g.head,
    claws: ['L', 'R'].map((s) => ({ a: g[`claw${s}`], f: g[`claw${s}f`], side: s === 'L' ? 1 : -1 })),
    legs: SLEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
    shellKind: shell,
  };
  return { root, mat, parts, tris: kind.tris };
}
