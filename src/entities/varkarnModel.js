import * as THREE from 'three';
import { hash3, jitter, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { Rig, makeKind, instantiate } from './beastKit.js';
import { VARK as C } from '../data/varkarn.js';

/**
 * Varkarn the Unbreakable and the Tusk Beetles that guard its hollow. Both are sculpted with the beast kit:
 * one voxel body cut at its joints. +z is forward, +y is up, x > 0 is the creature's left. Design unit = one
 * voxel of S; the game scales the whole model up (VARKARN_SCALE, TUSKBEETLE_SCALE).
 *
 * Varkarn is a mammoth fused with a beetle lord: a domed carapace of overlapping maroon plates edged in old
 * gold, rows of ivory horn spikes down its back, an armoured elephant skull with ruby compound eyes ringed in
 * gold, a banded trunk, two pairs of ivory tusks, shaggy tan fur under the plates and six armoured, clawed
 * legs. The living crystal vein it was born in glows in the seams between its plates.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const VARKARN_SCALE = 2;
export const TUSKBEETLE_SCALE = 1.3;

const h = (x, y, z, s = 0) => hash3(Math.floor(x), Math.floor(y), Math.floor(z), s);
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const frac = (v) => v - Math.floor(v);

const PLATES = [C.plate, C.plateMid, C.plate, C.plateLo, C.plate, C.plateMid, C.plateLo, C.plate, C.plateHi, C.plateLo];
const GOLDS = [C.gold, C.goldLo, C.gold, C.goldHi, C.goldLo, C.gold];
const FURS = [C.fur, C.furHi, C.fur, C.furLo, C.fur];
const IVORY = [C.tusk, C.tuskHi, C.tusk, C.tuskLo];
/** A seam between plates: painted flat first, then some of it is lit as crystal vein by veins(). */
const SEAM = 0x2e1417;

/** Chitin: a mosaic of maroon tiles, the odd one worn to gold, brighter toward `hi` (0..1). */
function chitin(x, y, z, hi = 0, tile = 2) {
  const tx = x / tile;
  const ty = y / tile;
  const tz = z / tile;
  let c = pick(PLATES, h(tx, ty, tz, 11));
  if (h(tx, ty, tz, 12) > 0.955) c = C.goldLo;
  if (hi > 0) c = mix(c, C.plateHi, hi * 0.3);
  return jitter(c, 0.06, h(x, y, z, 13));
}
const gold = (x, y, z) => jitter(pick(GOLDS, h(x / 2, y / 2, z / 2, 21)), 0.06, h(x, y, z, 22));
const fur = (x, y, z) => jitter(pick(FURS, h(x / 1.5, y / 3, z / 1.5, 31)), 0.07, h(x, y, z, 32));
const hide = (x, y, z) => jitter(h(x / 2, y / 2, z / 2, 41) > 0.6 ? C.hideLo : C.hide, 0.08, h(x, y, z, 42));
/** Ivory, ringed darker every `every` of its length, paler toward the tip; a gold cuff at the root. */
const ivory = (every = 0.14, cuff = 0.1) => (x, y, z, t) => {
  if (t < cuff) return gold(x, y, z);
  const ring = frac(t / every) < 0.22;
  const base = mix(C.tusk, C.tuskHi, t * 0.8);
  return jitter(ring ? mix(base, C.tuskLo, 0.75) : h(x / 2, y / 2, z / 2, 51) > 0.7 ? mix(base, C.tuskLo, 0.3) : base, 0.05, h(x, y, z, 52));
};
/** A compound eye: dark ruby facets. */
const facet = (x, y, z) => jitter(pick([C.eye, C.eye, 0x5a0814, 0xa81828], h(x, y, z, 61)), 0.1, h(x, y, z, 62));

/** A chain of tapered capsules through `pts` with radii `rs`; fn sees t as 0..1 along the whole chain. */
function chain(R, pts, rs, fn, squash) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) R.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], (x, y, z, t, u) => fn(x, y, z, (i + t) / n, u), squash);
}

/** Lights some of the seam voxels as living crystal, and paints the rest as dark chitin. */
function veins(R, keep = 0.62) {
  R.paint((x, y, z, col, owner, gx, gy, gz) => {
    if (col !== SEAM) return null;
    const r = h(gx / 3, gy / 3, gz / 3, 71);
    if (r > keep && R.exposed(gx, gy, gz)) {
      R.tintG(gx, gy, gz, pick([C.crystal, C.crystalHi, C.crystal, C.crystalLo], h(gx, gy, gz, 72)), true);
      return null;
    }
    return jitter(C.plateLo, 0.08, h(gx, gy, gz, 73));
  });
}

// ---------------------------------------------------------------------------------------------- Varkarn

/** The carapace: an ellipsoid dome of overlapping bands, each band's rear lip standing proud of the next. */
const DOME = { c: [0, 39, -6], r: [29, 32, 41], band: 12, z0: -47 };
const RIBS = [0, 0.56, 1.08];

function carapace(x, y, z, t, u) {
  const b = (z - DOME.z0) / DOME.band;
  const f = frac(b); // 0 at the band's rear lip, 1 at its front edge
  // Each plate is thickest at its rear lip and tucks under the plate behind it.
  const lip = 0.9 + 0.1 * (1 - f) ** 0.7;
  if (u > lip) return null;
  const skirt = 33.5 + Math.max(0, z - 12) * 0.55 + Math.abs(Math.sin((z - DOME.z0) * Math.PI / DOME.band)) * 2.2;
  if (y < skirt) return null;
  if (y < skirt + 2.4) return gold(x, y, z);
  const surf = u > lip - 0.07;
  const a = Math.atan2(Math.abs(x) / DOME.r[0], (y - DOME.c[1]) / DOME.r[1]);
  if (surf) {
    if (f < 0.11) return gold(x, y, z);
    if (f > 0.91) return SEAM;
    for (const rib of RIBS) if (Math.abs(a - rib) < (rib ? 0.03 : 0.04)) return gold(x, y, z);
    // Cross-bracing: a diagonal gold strap across every other plate.
    const odd = Math.floor(b) % 2 === 0;
    const v = a * 9 + (odd ? f : 1 - f) * 4.6;
    if (odd && frac(v / 4.6) < 0.07) return jitter(C.goldLo, 0.08, h(x, y, z, 23));
  }
  return chitin(x, y, z, Math.max(0, (y - 48) / 18) * (0.4 + 0.6 * (1 - f)));
}

/** A point on the dome and its outward normal, at height angle `a` from the spine (signed) and depth z. */
function domeAt(a, z) {
  const [cx, cy, cz] = DOME.c;
  const [rx, ry, rz] = DOME.r;
  const s = Math.sqrt(Math.max(0.02, 1 - ((z - cz) / rz) ** 2));
  const p = [cx + rx * s * Math.sin(a), cy + ry * s * Math.cos(a), z];
  // (the dome is cut off below the skirt, so flank spikes sit above it)
  const n = [(p[0] - cx) / (rx * rx), (p[1] - cy) / (ry * ry), (z - cz) / (rz * rz)];
  const l = Math.hypot(...n) || 1;
  return { p, n: n.map((v) => v / l) };
}

function spike(R, a, z, len, r0, back = 0.55) {
  const { p, n } = domeAt(a, z);
  const d = [n[0], n[1] + 0.15, n[2] - back];
  const l = Math.hypot(...d);
  const tip = p.map((v, i) => v + (d[i] / l) * len);
  const mid = p.map((v, i) => v + (d[i] / l) * len * 0.5 + n[i] * len * 0.08);
  const root = p.map((v, i) => v - n[i] * 2);
  R.ell(p, r0 + 0.4, (x, y, z) => jitter(C.goldLo, 0.1, h(x, y, z, 24)));
  chain(R, [root, mid, tip], [r0, r0 * 0.62, 0.35], ivory(0.2, 0.16));
}

const LEGS = [
  { id: 'FL', s: 1, z: 22, f: 1 },
  { id: 'FR', s: -1, z: 22, f: 1 },
  { id: 'ML', s: 1, z: -5, f: 0.9 },
  { id: 'MR', s: -1, z: -5, f: 0.9 },
  { id: 'BL', s: 1, z: -31, f: 0.96 },
  { id: 'BR', s: -1, z: -31, f: 0.96 },
];
const HIP_Y = 36;
const KNEE_Y = 20;

/** Armoured limb plate: chitin, banded with gold rings every few voxels down its length. */
const limb = (every, off = 0) => (x, y, z) => {
  const f = frac((y + off) / every);
  if (f < 0.13) return gold(x, y, z);
  if (f > 0.9) return SEAM;
  return chitin(x, y, z, 0.1);
};

function leg(R, L) {
  const { s, z, f } = L;
  const hx = s * 18;
  const kx = s * 19.5;
  R.own(`${L.id}u`);
  R.cap([hx, HIP_Y + 2, z], [kx, KNEE_Y, z + 1], 8.8 * f, 7.6 * f, limb(9, 1));
  // Pauldron: a flared plate over the shoulder with a gold rim and a horn.
  R.ell([s * 20.5, HIP_Y - 1, z], [9.4 * f, 9.5 * f, 10.6 * f], (x, y, zz, t, u) => {
    if (y < 27.5) return null;
    if (y < 30) return gold(x, y, zz);
    if (u > 0.9 && Math.abs(zz - z) > 8.6 * f) return gold(x, y, zz);
    return chitin(x, y, zz, 0.35);
  });
  chain(R, [[s * 26, HIP_Y + 2, z - 1], [s * 31, HIP_Y + 5, z - 3], [s * 34.5, HIP_Y + 9.5, z - 6]], [2.6 * f, 1.7 * f, 0.35], ivory(0.22, 0.2));
  // Knee guard.
  R.ell([kx, KNEE_Y + 0.5, z + 1.6], [8.6 * f, 3.6, 9.2 * f], (x, y, zz) => (y < KNEE_Y - 0.6 || y > KNEE_Y + 2.2 ? gold(x, y, zz) : chitin(x, y, zz, 0.3)));
  R.cap([kx, KNEE_Y, z + 8.5 * f], [kx, KNEE_Y + 3, z + 11.5 * f], 2.2, 0.5, ivory(0.3, 0.25));

  R.own(`${L.id}l`);
  R.cap([kx, KNEE_Y - 2.5, z + 1], [kx, 5, z + 0.5], 7.3 * f, 7 * f, limb(8, 3));
  // Ankle cuff and the broad, clawed foot.
  R.ell([kx, 7, z + 0.6], [8.3 * f, 2.2, 8.5 * f], gold);
  R.ell([kx, 3, z + 2], [8.6 * f, 3.7, 9.6 * f], (x, y, zz) => (y < 1.1 ? hide(x, y, zz) : chitin(x, y, zz, 0)));
  for (const d of [-1, 0, 1]) {
    const cx = kx + d * 5.2 * f;
    const cz = z + 8.6 * f - Math.abs(d) * 1.6;
    R.ell([cx, 3.2, cz], [2.7, 2.4, 3], gold);
    R.cap([cx, 2.6, cz + 1], [cx + d * 0.8, 0.9, cz + 6.2], 2.3, 0.75, ivory(0.34, 0.12));
  }
}

const TRUNK = {
  pts: [[0, 37, 50], [0, 29.5, 56], [0, 21, 58.5], [0, 12.8, 59.2], [0, 6, 61], [0, 3.6, 67.5]],
  rs: [7.4, 6.6, 5.8, 5, 4.1, 3.1],
};

function tuft(R, x, y, z, len, r, lean = [0, 0]) {
  R.cap([x, y, z], [x + lean[0], y - len, z + lean[1]], r, 0.45, fur);
}

function sculptVarkarn() {
  const R = new Rig(-40, -1, -64, 40, 84, 84, 1);

  // Torso: the mammoth under the shell.
  R.own('body');
  R.ell([0, 38, -5], [20.5, 15.5, 37], fur);
  R.ell([0, 37, 21], [17.5, 14.5, 12], fur);
  R.ell(DOME.c, DOME.r, carapace);
  // A collar plate where the shell meets the neck.
  R.ell([0, 47, 27], [17, 15, 8], (x, y, z, t, u) => (y < 38 ? null : u > 0.86 && z > 30 ? gold(x, y, z) : chitin(x, y, z, 0.3)));

  // Horn spikes: a tall row down the spine and two shorter rows down each flank, staggered.
  for (let i = 0; i < 6; i++) {
    const z = -41 + i * DOME.band + 4;
    const k = Math.sin(((i + 0.7) / 6.4) * Math.PI);
    spike(R, 0, z, 9 + 7 * k, 3.2 + 0.8 * k);
    for (const s of [1, -1]) {
      if (i < 5) spike(R, s * 0.56, z + 6, 7 + 5 * k, 2.8 + 0.5 * k);
      if (i % 2 === 1) spike(R, s * 1.08, z, 5.5 + 3 * k, 2.4 + 0.3 * k, 0.4);
    }
  }

  // Shaggy belly, a fringe under the shell's rim, and a ruff on the chest.
  for (let z = -36; z <= 30; z += 5.6) {
    for (let x = -15.5; x <= 16; x += 5.2) {
      const q = 1 - (x / 20.5) ** 2 - ((z + 5) / 37) ** 2;
      if (q <= 0.05) continue;
      const r = h(x * 3, 7, z * 3, 81);
      tuft(R, x + (r - 0.5) * 2, 38 - 15.5 * Math.sqrt(q) + 2, z + (h(x * 3, 9, z * 3, 82) - 0.5) * 2, 5 + r * 6.5, 2.8, [(r - 0.5) * 2, -1.5]);
    }
  }
  for (let z = -40; z <= 30; z += 5.4) {
    const s = Math.sqrt(Math.max(0.05, 1 - ((z + 6) / 43) ** 2));
    for (const sd of [1, -1]) {
      const r = h(z * 5, sd + 3, 4, 83);
      tuft(R, sd * (26.5 * s - 2), 35, z, 5 + r * 5, 2.5, [sd * 0.5, -1]);
    }
  }
  for (let x = -12; x <= 12; x += 4.8) for (let y = 31; y <= 39; y += 8) tuft(R, x, y, 31 - Math.abs(x) * 0.25, 6 + h(x * 3, y, 5, 84) * 5, 2.4, [0, 1.5]);

  // A short armoured tail with a tuft.
  R.own('tail');
  chain(R, [[0, 37, -44], [0, 31, -50], [0, 24, -53]], [4.4, 3.2, 2], (x, y, z, t) => (frac(t * 5) < 0.2 ? gold(x, y, z) : chitin(x, y, z)));
  for (const d of [[0, 0], [1.4, 0.6], [-1.4, 0.6], [0, -1.2]]) tuft(R, d[0], 24, -53 + d[1], 7, 1.5, [d[0] * 0.5, -1.5]);

  // Head: an armoured elephant skull, domed crown, heavy brow.
  R.own('head');
  const face = (x, y, z, t, u) => {
    if (Math.abs(x) < 1.3 && z > 34) return gold(x, y, z);
    if (u > 0.82 && z > 40 && frac((y - 1) / 6.5) < 0.17) return gold(x, y, z);
    if (u > 0.82 && frac((y - 1) / 6.5) > 0.9) return SEAM;
    return chitin(x, y, z, Math.max(0, (y - 46) / 16));
  };
  R.ell([0, 44, 38], [14.5, 15, 13.5], face);
  R.ell([0, 53.5, 35], [12, 9.5, 10.5], face);
  R.ell([0, 39, 46.5], [9.5, 10.5, 8], face);
  for (const s of [1, -1]) {
    // Cheek frill.
    R.ell([s * 13.5, 42, 33.5], [4.6, 10, 8.5], (x, y, z, t, u) => (u > 0.9 && z < 31 ? gold(x, y, z) : chitin(x, y, z, 0.2)));
    // Brow ridge, the gold ring and the ruby compound eye.
    R.ell([s * 11.6, 46.5, 44.2], [4.2, 5.6, 5.2], gold);
    R.ell([s * 12.8, 46.5, 45.2], [3.9, 4.7, 4.5], facet);
    R.set(s * 14.6, 48.5, 48, C.eyeHi, true);
    R.set(s * 15.4, 47.5, 47, C.eyeHi, true);
    R.set(s * 13.6, 45.5, 49, C.eyeHi, true);
    R.cap([s * 5, 52.5, 46], [s * 14.5, 51.5, 41], 2.2, 1.8, gold);
    // Horns: brow, crown and cheek.
    chain(R, [[s * 8.5, 56, 38], [s * 12.5, 62.5, 35], [s * 14, 70, 30]], [3, 2, 0.35], ivory(0.2, 0.16));
    chain(R, [[s * 4, 60, 32], [s * 5, 66, 28.5], [s * 5, 71, 24]], [2.4, 1.6, 0.35], ivory(0.22, 0.18));
    chain(R, [[s * 15, 40, 36], [s * 20.5, 39, 34], [s * 25, 41.5, 31]], [2.5, 1.7, 0.35], ivory(0.22, 0.18));
    chain(R, [[s * 13.5, 33.5, 40], [s * 18, 30, 40], [s * 21.5, 29.5, 37.5]], [2.1, 1.4, 0.35], ivory(0.22, 0.18));
    // Great tusks: out, down and forward, then sweeping up.
    R.ell([s * 9, 33.5, 46], [5.2, 5.2, 5.2], gold);
    chain(R, [[s * 9, 34, 45.5], [s * 14.5, 25.5, 54], [s * 19.5, 20, 63.5], [s * 20.5, 20.5, 72.5], [s * 17.5, 26, 79.5]], [4.4, 4.1, 3.4, 2.4, 0.6], ivory(0.075, 0.07));
    // The smaller pair beneath them.
    chain(R, [[s * 5.5, 30, 48.5], [s * 9.5, 22.5, 54], [s * 11.5, 18.5, 60.5]], [2.4, 1.9, 0.45], ivory(0.16, 0.14));
  }
  // Beard under the jaw.
  for (let x = -9; x <= 9; x += 4.5) for (let z = 36; z <= 45; z += 4.5) tuft(R, x, 31, z, 6 + h(x * 3, 2, z * 3, 85) * 5, 2.2, [0, 1]);

  // Trunk: five armoured, gold-banded joints, bare hide down its back, curling forward at the tip.
  for (let i = 0; i < 5; i++) {
    R.own(`g${i + 1}`);
    const a = TRUNK.pts[i];
    const b = TRUNK.pts[i + 1];
    R.cap(a, b, TRUNK.rs[i], TRUNK.rs[i + 1], (x, y, z, t, u) => {
      const axisZ = a[2] + (b[2] - a[2]) * t;
      const axisY = a[1] + (b[1] - a[1]) * t;
      const rr = TRUNK.rs[i] + (TRUNK.rs[i + 1] - TRUNK.rs[i]) * t;
      const behind = i < 4 ? z < axisZ - rr * 0.45 : y < axisY - rr * 0.45;
      if (behind) return hide(x, y, z);
      const f = frac(t * 2.999);
      if (f < 0.2) return gold(x, y, z);
      if (f > 0.88 && u > 0.7) return SEAM;
      return chitin(x, y, z, 0.2);
    });
  }
  R.ell([0, 3.6, 69.5], [2.2, 2.2, 1.6], () => C.hideLo);

  for (const L of LEGS) leg(R, L);
  veins(R);
  return R;
}

const VARKARN_SPEC = [
  { id: 'body', parent: null, pivot: [0, HIP_Y, 0] },
  { id: 'head', parent: 'body', pivot: [0, 44, 27] },
  ...TRUNK.pts.slice(0, 5).map((p, i) => ({ id: `g${i + 1}`, parent: i ? `g${i}` : 'head', pivot: p })),
  { id: 'tail', parent: 'body', pivot: [0, 37, -44] },
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 18, HIP_Y, L.z] },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 19.5, KNEE_Y, L.z + 1] },
  ]),
];

let varkarnKind = null;
export function buildVarkarn() {
  if (!varkarnKind) varkarnKind = makeKind(sculptVarkarn(), VARKARN_SPEC, S, { cullGlow: true });
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(varkarnKind, mat);
  const parts = {
    body: g.body,
    head: g.head,
    trunk: [g.g1, g.g2, g.g3, g.g4, g.g5],
    tail: g.tail,
    // side: +1 left, -1 right. row: 0 front, 1 middle, 2 rear.
    legs: LEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
    bodyZ: g.body.position.z,
    bodyY: g.body.position.y,
  };
  return { root, mat, parts, tris: varkarnKind.tris };
}

// ------------------------------------------------------------------------------------------- Tusk Beetle

const BLEGS = [
  { id: 'L1', s: 1, z: 12, dz: 4 },
  { id: 'R1', s: -1, z: 12, dz: 4 },
  { id: 'L2', s: 1, z: 2, dz: 0 },
  { id: 'R2', s: -1, z: 2, dz: 0 },
  { id: 'L3', s: 1, z: -9, dz: -5 },
  { id: 'R3', s: -1, z: -9, dz: -5 },
];

function sculptTuskBeetle(mounted) {
  const R = new Rig(-25, -1, -26, 25, 32, 46, 1);
  R.own('body');
  // Underside: dark hide with a tan fringe.
  R.ell([0, 10, -4], [9, 5.5, 15], hide);
  R.ell([0, 10, 10], [8, 5.5, 7], hide);
  // Wing cases: two maroon shells meeting on a gold seam, banded like Varkarn's plates.
  R.ell([0, 13.5, -6], [12, 10, 17], (x, y, z, t, u) => {
    const f = frac((z + 23) / 7);
    const lip = 0.9 + 0.1 * (1 - f) ** 0.7;
    if (u > lip || y < 9.2) return null;
    if (y < 10.6) return gold(x, y, z);
    if (u > lip - 0.12) {
      if (Math.abs(x) < 0.9) return gold(x, y, z);
      if (f < 0.16) return gold(x, y, z);
      if (f > 0.86) return SEAM;
      if (Math.abs(Math.abs(x) - 6.2 + (z + 6) * (z + 6) * 0.006) < 0.55) return jitter(C.goldLo, 0.08, h(x, y, z, 23));
    }
    return chitin(x, y, z, Math.max(0, (y - 17) / 7), 1.5);
  });
  // Thorax shield.
  R.ell([0, 13.5, 11], [10.5, 8.8, 7.6], (x, y, z, t, u) => {
    if (y < 8.6) return null;
    if (y < 9.9 || (u > 0.84 && (z < 6.6 || z > 15.6))) return gold(x, y, z);
    if (u > 0.84 && Math.abs(x) < 0.9) return gold(x, y, z);
    return chitin(x, y, z, Math.max(0, (y - 16) / 6), 1.5);
  });
  // Horn spikes down the seam and on the shoulders.
  const horn = ivory(0.25, 0.2);
  for (const [z, len] of mounted ? [[-16, 4.5]] : [[-16, 4.5], [-9, 6], [-2, 6.5], [4.5, 5]]) {
    const top = 13.5 + 10 * Math.sqrt(Math.max(0, 1 - ((z + 6) / 17) ** 2)) - 1;
    R.cap([0, top, z], [0, top + len, z - len * 0.55], 1.7, 0.3, horn);
  }
  for (const s of [1, -1]) {
    R.cap([s * 7.5, 18, 11], [s * 12.5, 23, 8], 1.8, 0.3, horn);
    for (let z = -16; z <= 12; z += 3.5) R.cap([s * (8.5 - Math.abs(z + 2) * 0.12), 9.5, z], [s * (9.5 - Math.abs(z + 2) * 0.12), 5.2 + h(z * 3, s + 2, 1, 86) * 2, z - 0.8], 1.1, 0.4, fur);
  }

  if (mounted) {
    // Replace the dorsal spikes beneath the rider with a padded seat.
    R.ell([0, 22, 0], [9, 2.8, 10], (x, y, z) => Math.hypot(x / 9, z / 10) > 0.82 ? gold(x, y, z) : 0x731833);
    R.ell([0, 24, 0], [6, 1.7, 7], 0x562f29);
    for (const z of [-6, 6]) {
      R.cap([-4, 25, z], [4, 25, z], 1.6, 1.6, 0x351d21);
      R.cap([-4, 26, z], [4, 26, z], 0.8, 0.8, gold);
    }
    for (const s of [-1, 1]) {
      chain(R, [[s*4, 25, 1], [s*10, 21, 2], [s*12, 13, 4]], [1, 1, 0.7], () => 0x391e22);
      R.cap([s*12, 13, 2], [s*12, 13, 6], 0.8, 0.8, gold);
      R.ell([s*10, 20, 2], 2, gold);
      R.ell([s*11, 20, 2], 1.3, facet);
      R.ell([s*7, 20, -12], [2.5, 1.7, 3], gold);
      R.ell([s*7, 21, -12], [1.6, 1.4, 2], facet);
    }
  }

  // Head: horned, with the two forward tusks its kind is named for.
  R.own('head');
  R.ell([0, 11.2, 19.5], [6.8, 5.6, 5.8], (x, y, z, t, u) => (u > 0.8 && Math.abs(x) < 0.9 ? gold(x, y, z) : chitin(x, y, z, 0.2, 1.5)));
  chain(R, [[0, 14.5, 20.5], [0, 20, 25.5], [0, 26, 25]], [2.3, 1.6, 0.3], ivory(0.2, 0.18));
  for (const s of [1, -1]) {
    R.ell([s * 5.2, 12.6, 21.4], [2.6, 2.9, 2.9], gold);
    R.ell([s * 5.9, 12.6, 21.8], [2.2, 2.2, 2.3], facet);
    R.set(s * 7.2, 13.5, 23, C.eyeHi, true);
    R.ell([s * 3.8, 9, 23], [2.6, 2.6, 2.6], gold);
    chain(R, [[s * 3.8, 9, 23], [s * 7.6, 7, 30.5], [s * 6.6, 8.6, 37], [s * 3.6, 13, 41.5]], [2.2, 2, 1.4, 0.3], ivory(0.11, 0.1));
    R.cap([s * 5.5, 14.5, 18.5], [s * 9.5, 18, 16.5], 1.3, 0.3, horn);
  }
  for (const x of [-2.5, 0, 2.5]) R.cap([x, 7.5, 20], [x, 3.2, 21], 1.2, 0.4, fur);

  // Six jointed legs: thigh up and out, shin down to a clawed foot.
  for (const L of BLEGS) {
    const { s, z, dz } = L;
    const knee = [s * 16, 13.5, z + dz];
    R.own(`${L.id}u`);
    R.cap([s * 7.5, 9, z], knee, 2.6, 2.1, (x, y, zz, t) => (frac(t * 3) < 0.22 ? gold(x, y, zz) : chitin(x, y, zz, 0.1, 1.5)));
    R.ell(knee, 2.5, gold);
    R.own(`${L.id}l`);
    R.cap(knee, [s * 20, 2, z + dz * 1.9], 2.1, 1.3, (x, y, zz, t) => (t < 0.12 ? null : frac(t * 3) > 0.82 ? gold(x, y, zz) : chitin(x, y, zz, 0, 1.5)));
    R.cap([s * 20, 2.2, z + dz * 1.9], [s * 21, 0.4, z + dz * 1.9 + 2.8], 1.2, 0.35, horn);
  }
  veins(R, 0.7);
  return R;
}

const BEETLE_SPEC = [
  { id: 'body', parent: null, pivot: [0, 10, 0] },
  { id: 'head', parent: 'body', pivot: [0, 11.5, 15.5] },
  ...BLEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 7.5, 9, L.z] },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 16, 13.5, L.z + L.dz] },
  ]),
];

const beetles = new Map();
export function tuskBeetleKind(mounted = false) {
  if (!beetles.has(mounted)) beetles.set(mounted, makeKind(sculptTuskBeetle(mounted), BEETLE_SPEC, S, { cullGlow: true }));
  return beetles.get(mounted);
}

export function buildTuskBeetle(mounted = false) {
  const beetleKind = tuskBeetleKind(mounted);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(beetleKind, mat);
  const parts = {
    body: g.body,
    head: g.head,
    legs: BLEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
  };
  return { root, mat, parts, tris: beetleKind.tris };
}

