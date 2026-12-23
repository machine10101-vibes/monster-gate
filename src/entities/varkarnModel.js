import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from './beastKit.js';
import { greedyGeometry } from './greedyMesh.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, ell, hoop, path, toneAt, vnoise } from './giantForm.js';
import { VARK as C } from '../data/varkarn.js';

/**
 * Varkarn the Unbreakable and the Tusk Beetles that guard its hollow, carved with src/entities/giantForm.js. +z is
 * forward, +y is up, x > 0 is the creature's left. A design unit is S metres; the game scales the whole model up
 * (VARKARN_SCALE, TUSKBEETLE_SCALE).
 *
 * Varkarn is a mammoth fused with a beetle lord: a domed carapace of overlapping maroon plates edged in old
 * gold, rows of ivory horn spikes down its back, an armoured elephant skull with ruby compound eyes ringed in
 * gold, a banded trunk, two pairs of ivory tusks, shaggy tan fur under the plates and six armoured, clawed
 * legs. The living crystal vein it was born in glows in the seams between its plates and grows out through them.
 */
const S = 0.05;
/** How much bigger than their models they are drawn. */
export const VARKARN_SCALE = 2;
export const TUSKBEETLE_SCALE = 1.3;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const PLATE = [0x1c0a0c, C.plateLo, 0x431719, C.plate, 0x6a2426, C.plateMid, C.plateHi];
const GOLD = [0x3e2c10, 0x604818, C.goldLo, 0x9a7a30, C.gold, C.goldHi];
const IVORY = [0x8c7446, C.tuskLo, C.tusk, 0xe6d2a0, C.tuskHi];
const FUR = [0x4c3f26, C.furLo, 0x968056, C.fur, C.furHi];
const HIDE = [0x18100c, C.hideLo, C.hide, 0x4e3a30];
const RUBY = [0x2c040c, 0x5a0814, C.eye, 0xb41c30];
const AMBER = [C.crystalLo, C.crystal, C.crystalHi].map((c) => c | GLOW);
const VELVET = [0x3c0c1a, 0x5a1226, 0x731833, 0x8e2744];

const frac = (v) => v - Math.floor(v);
const h1 = (a, s = 0) => hash3(Math.floor(a), 0, 0, s);

/* ------------------------------------------------------------ what they are made of ------------------------------------------------------------ */

/** Chitin: one deep polish over the whole plate, brighter where it turns to the sky, with fine lines where it grew. */
const chitin = (q, grow, more = 0) => toneAt(PLATE, 0.34 + Math.max(-0.2, q.ny) * 0.34 + q.nz * 0.05 - q.crease * 0.16 + (vnoise(q.x * 0.16, q.y * 0.16, q.z * 0.16, 401) - 0.5) * 0.3 + more - (frac(grow) < 0.2 ? 0.13 : 0));
const gold = (q, more = 0) => toneAt(GOLD, 0.5 + q.ny * 0.26 + more - q.crease * 0.16 + (vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 402) - 0.5) * 0.3);
/** Fur in long locks, each its own shade, darker at the root. */
const locks = (q, t) => toneAt(FUR, 0.2 + t * 0.42 + q.ny * 0.1 - q.crease * 0.34 + h1((q.shape.k ?? 0) * 7.7, 403) * 0.3);
const hide = (q) => toneAt(HIDE, 0.45 + q.ny * 0.2 - (frac(q.y * 0.42 + Math.sin(q.x * 0.6) * 0.3) < 0.28 ? 0.24 : 0) + (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 404) - 0.5) * 0.4);
/** Ivory, ringed as it grew, paler toward the tip, a gold cuff round the root; `rings` grooves down its length. */
function ivory(q, rings, cuff = 0.13) {
  const t = q.shape.along(q.x, q.y, q.z);
  if (t < cuff) return t > cuff * 0.72 ? GOLD[5] : gold(q);
  return toneAt(IVORY, 0.3 + t * 0.5 + q.ny * 0.16 - (frac(t * rings) < 0.24 ? 0.3 : 0));
}
/** A compound eye: rows of ruby facets, each with a dark rim, a few of them lit from inside. */
function facets(q, cx, cy, cz, size) {
  const a = (Math.atan2(q.z - cz, q.x - cx) * Math.hypot(q.z - cz, q.x - cx)) / size;
  const b = (q.y - cy) / size;
  const row = Math.floor(b);
  const u = frac(a + (row % 2) * 0.5) - 0.5;
  const v = frac(b) - 0.5;
  const lit = hash3(Math.floor(a + (row % 2) * 0.5), row, 0, 405);
  if (Math.max(Math.abs(u), Math.abs(v)) > 0.36) return RUBY[0];
  return lit > 0.86 ? C.eyeHi | GLOW : toneAt(RUBY, 0.4 + lit * 0.5 + q.ny * 0.2);
}
/** Crystal: hard faces, hot at the heart. */
const amber = (q) => AMBER[Math.min(2, Math.floor((0.24 + q.shape.along(q.x, q.y, q.z) * 0.5 + Math.max(0, q.ny) * 0.3 + (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 406) - 0.5) * 0.5) * 3))] ?? AMBER[0];

/** A horn standing at `p` along `d`, `len` long, bent back at the tip by `bend`. */
function horn(tag, p, d, len, r, bend = [0, 0, 0]) {
  const l = Math.hypot(...d) || 1;
  const at = (t) => p.map((v, i) => v + (d[i] / l) * len * t + bend[i] * t * t);
  return path(tag, [at(-0.12), at(0.36), at(0.72), at(1)], r, 0.3, { hard: true });
}
/** A cluster of crystal: a tall point and smaller ones leaning off it. */
function cluster(p, d, len, s) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    const lean = i ? 0.75 : 0;
    const a = i * 2.1 + h1(s, 407) * 6;
    out.push(horn('amber', [p[0] + Math.cos(a) * lean * 2, p[1], p[2] + Math.sin(a) * lean * 2], [d[0] + Math.cos(a) * lean, d[1], d[2] + Math.sin(a) * lean], len * (i ? 0.62 - i * 0.07 : 1), i ? 1.15 : 1.7));
  }
  return out;
}
/** A hanging lock of fur from `p`, `len` long, leaning (`lx`, `lz`) at its tip. */
function lock(p, len, r, lx = 0, lz = 0, k = 0) {
  const s = path('lock', [p, [p[0] + lx * 0.3, p[1] - len * 0.5, p[2] + lz * 0.3], [p[0] + lx, p[1] - len, p[2] + lz]], r, 0.35, { hard: true });
  s.k = k;
  return s;
}

/** A limb in lapped sleeves: `n` of them down its length, each flaring `lip` at its lower edge over the one below. */
function sleeves(tag, pts, r0, r1, n, lip) {
  const base = path(tag, pts, r0, r1);
  const s = { tag, hard: true, along: base.along, n };
  s.d = (x, y, z) => {
    const t = base.along(x, y, z);
    // The round end of the limb goes on inside the next one: no lip there.
    return base.d(x, y, z) - (t > 0.9995 ? 0 : lip * frac(t * n) ** 1.6);
  };
  return s;
}
/** Paints those: a gold rim on every lip, a dark or glowing seam under it, chitin between. */
function sleevePaint(q, vein = 0) {
  const down = q.shape.along(q.x, q.y, q.z);
  if (down > 0.9995) return PLATE[1];
  const t = down * q.shape.n;
  const f = frac(t);
  if (f > 0.84) return f > 0.94 ? GOLD[4] : gold(q);
  if (f < 0.1) return vein && vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 408) > 0.5 ? AMBER[1] : PLATE[0];
  return chitin(q, t * 4);
}

/** Living crystal is drawn in its own colour: the screen's tone curve would bleach the amber out of it. */
const veinMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** Carves every joint of a creature: `make(joint)` returns the part that hangs from it. */
function kindOf(spec, make) {
  const geos = {};
  let tris = 0;
  for (const p of spec) {
    const m = make(p);
    const g = greedyGeometry(m.M, S / m.res, m.ox, m.oy, m.oz, 1, true);
    geos[p.id] = { ...g, window: null };
    for (const k of ['solid', 'glow']) if (g[k]) tris += g[k].index.count / 3;
  }
  return { spec, geos, size: S, tris };
}

/* ------------------------------------------------------------ Varkarn ------------------------------------------------------------ */

const HIP_Y = 36;
const KNEE_Y = 20;
const K = 1.12;

/** The carapace: a dome of overlapping bands, each band's rear lip standing proud of the next. */
const DOME = { c: [0, 39, -6], r: [28, 31, 40], band: 12, z0: -47 };
const RIBS = [0, 0.56, 1.08];
const bandOf = (z) => (z - DOME.z0) / DOME.band;
/** How low the dome's edge hangs at `z`, scalloped plate by plate. */
const skirtAt = (z) => 33.2 + Math.max(0, z - 12) * 0.55 + Math.abs(Math.sin((z - DOME.z0) * Math.PI / DOME.band)) * 2.4;
const sideOf = (x, y) => Math.atan2(Math.abs(x) / DOME.r[0], (y - DOME.c[1]) / DOME.r[1]);

function carapace() {
  const base = ell('shell', DOME.c, DOME.r);
  return {
    tag: 'shell',
    hard: true,
    d(x, y, z) {
      const f = frac(bandOf(z));
      let lift = 2.7 * (1 - f) ** 1.3 - 0.6;
      const a = sideOf(x, y);
      // Ribs run front to back over the plates, and a rolled rim along the bottom edge.
      for (const r of RIBS) lift += 0.9 * Math.max(0, 1 - Math.abs(a - r) * 15);
      const low = skirtAt(z) - y;
      if (low > -3) lift += 0.8;
      return Math.max(base.d(x, y, z) - lift, low);
    },
  };
}

function shellPaint(q) {
  const { x, y, z } = q;
  const b = bandOf(z);
  const f = frac(b);
  const n = Math.floor(b);
  const a = sideOf(x, y);
  if (y < skirtAt(z) + 2.6) return Math.abs(y - skirtAt(z) - 1.4) < 0.5 && frac(z / 2.4) < 0.5 ? GOLD[5] : gold(q);
  if (f < 0.13) return f < 0.035 ? GOLD[5] : gold(q);
  // The vein it was born in still burns under each plate's edge.
  if (f > 0.93) return vnoise(x * 0.16, y * 0.16, n * 3.1, 411) > 0.42 ? (vnoise(x * 0.5, y * 0.5, z, 412) > 0.62 ? AMBER[2] : AMBER[1]) : PLATE[0];
  for (const r of RIBS) if (Math.abs(a - r) < (r ? 0.036 : 0.045)) return gold(q, 0.08);
  // Chased gold on every plate: a pair of curling lines and a boss between the ribs.
  const cell = a < RIBS[1] ? (a - 0.02) / 0.52 : (a - RIBS[1]) / 0.52;
  if (a < RIBS[2]) {
    const curl = 0.5 + Math.sin((cell - 0.5) * Math.PI * 2) * 0.2 * (n % 2 ? 1 : -1);
    if (Math.abs(f - curl) < 0.032 && cell > 0.12 && cell < 0.88) return GOLD[3];
    const boss = Math.hypot((cell - 0.5) * 7, (f - 0.52) * 6.4);
    if (boss < 0.95) return boss < 0.45 ? AMBER[1] : GOLD[4];
  }
  // Old claw marks, scored through the polish.
  if (n === 2 && x > 0 && a > 0.62 && a < 1 && Math.abs(frac((a * 9 + f * 1.4)) - 0.5) < 0.07) return PLATE[0];
  return chitin(q, b * 6, (0.5 - f) * 0.2);
}

/** A point on the dome at the angle `a` from the spine (signed) and depth `z`, and the way out from it. */
function domeAt(a, z) {
  const [cx, cy, cz] = DOME.c;
  const [rx, ry, rz] = DOME.r;
  const s = Math.sqrt(Math.max(0.02, 1 - ((z - cz) / rz) ** 2));
  const p = [cx + rx * s * Math.sin(a), cy + ry * s * Math.cos(a), z];
  const n = [(p[0] - cx) / (rx * rx), (p[1] - cy) / (ry * ry), (z - cz) / (rz * rz)];
  const l = Math.hypot(...n) || 1;
  return { p, n: n.map((v) => v / l) };
}
function spike(a, z, len, r, back = 0.55) {
  const { p, n } = domeAt(a, z);
  return horn('horn', p, [n[0], n[1] + 0.15, n[2] - back * 0.5], len, r, [0, 0, -len * back * 0.55]);
}

function vBody() {
  const shapes = [
    ell('fur', [0, 38, -5], [20.5, 15, 36.5]),
    ell('fur', [0, 37, 21], [17.5, 14, 12]),
    carapace(),
    ell('collar', [0, 46.6, 27], [17, 15, 8.4], { hard: true }),
  ];
  // Horn spikes: a tall row down the spine and two shorter rows down each flank, staggered.
  for (let i = 0; i < 6; i++) {
    const z = -41 + i * DOME.band + 4;
    const k = Math.sin(((i + 0.7) / 6.4) * Math.PI);
    shapes.push(spike(0, z, 10 + 7 * k, 3.4 + 0.8 * k));
    for (const s of [1, -1]) {
      if (i < 5) shapes.push(spike(s * 0.56, z + 6, 8 + 5 * k, 3 + 0.5 * k));
      if (i % 2 === 1) shapes.push(spike(s * 1.08, z, 6.5 + 3 * k, 2.6 + 0.3 * k, 0.4));
    }
  }
  // Crystal has grown out through the seams of the shell.
  [[0.3, -35], [-0.34, -23], [0.84, -23], [-0.82, 1], [0.3, 13], [-0.3, -11], [0.86, 13]].forEach(([a, z], i) => {
    const { p, n } = domeAt(a, z);
    shapes.push(...cluster(p, n, 6.6 + h1(i, 413) * 3, i));
  });
  // A shaggy belly, a fringe under the shell's rim and a ruff on the chest, lock by lock.
  let n = 0;
  for (let z = -35; z <= 28; z += 6.4) for (let x = -13; x <= 13.1; x += 6.5) {
    const q = 1 - (x / 20.5) ** 2 - ((z + 5) / 36.5) ** 2;
    if (q > 0.08) shapes.push(lock([x + (h1(n, 414) - 0.5) * 2, 39 - 15 * Math.sqrt(q), z], 6 + h1(n, 415) * 6, 3.1, (h1(n, 416) - 0.5) * 3, -2, n++));
  }
  for (let z = -40; z <= 30; z += 4.7) {
    const s = Math.sqrt(Math.max(0.05, 1 - ((z + 6) / 43) ** 2));
    for (const sd of [1, -1]) shapes.push(lock([sd * (26 * s - 2.4), 36, z], 7 + h1(n, 417) * 6, 2.8, sd * 0.8, -1.4, n++));
  }
  for (let x = -12; x <= 12; x += 4.8) for (let y = 32; y <= 41; y += 8.4) shapes.push(lock([x, y, 32 - Math.abs(x) * 0.25], 8 + h1(n, 418) * 5, 2.7, 0, 1.6, n++));
  return carveForm({
    K, pivot: [0, HIP_Y, 0], box: [-40, 40, 14, 92, -62, 40], shapes, shell: 0, blend: 2, core: PLATE[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { tag, x, y, z } = q;
      if (tag === 'shell') return shellPaint(q);
      if (tag === 'horn') return ivory(q, 9);
      if (tag === 'amber') return amber(q);
      if (tag === 'lock') return locks(q, q.shape.along(x, y, z));
      if (tag === 'collar') {
        if (y < 37) return locks(q, 0.2);
        const r = Math.hypot(x / 17, (y - 46.6) / 15);
        return r > 0.86 ? (z > 27 ? gold(q, 0.1) : gold(q)) : Math.abs(r - 0.66) < 0.035 ? GOLD[3] : chitin(q, r * 9);
      }
      return locks(q, 0.1 + vnoise(x * 0.3, y * 0.12, z * 0.3, 419) * 0.5);
    },
  });
}

function vHead() {
  const eye = [13, 46.6, 45.4];
  const shapes = [
    ell('face', [0, 44, 38], [14.5, 15, 13.5]),
    ell('face', [0, 53.5, 35], [12, 9.5, 10.5]),
    ell('face', [0, 39, 46.5], [9.5, 10.5, 8]),
    // A crest of gold down the middle of the skull, and a sun set in the brow.
    path('crest', [[0, 62, 28], [0, 62.6, 36], [0, 55, 45], [0, 45, 52.6], [0, 37, 54]], 1.9, 1.5, { hard: true }),
    ell('sun', [0, 53.6, 46], [3.9, 3.9, 2.2], { hard: true, rot: [-0.6, 0, 0] }),
    horn('horn', [0, 61, 33], [0, 0.9, 0.1], 12, 3, [0, 0, -6]),
  ];
  let n = 100;
  for (const s of [1, -1]) {
    // Cheek frill, ribbed like a fan.
    shapes.push(ell('frill', [s * 14, 42.5, 32.4], [4.8, 12.4, 9.6], { hard: true }));
    shapes.push(ell('socket', [s * 11.6, 46.6, 44], [4.4, 6, 5.6], { hard: true }), ell('eye', [s * eye[0], eye[1], eye[2]], [4.1, 4.9, 4.8], { hard: true }));
    shapes.push(path('brow', [[s * 3.6, 51.4, 49], [s * 9.6, 53.6, 46.4], [s * 15.4, 51.6, 40.6]], 2.3, 1.7, { hard: true }));
    // Horns: brow, crown, cheek and jaw.
    shapes.push(path('horn', [[s * 8.5, 55, 38], [s * 13.4, 63, 35], [s * 15.4, 71, 29], [s * 14, 77, 23.6]], 3.4, 0.35, { hard: true }));
    shapes.push(path('horn', [[s * 4.4, 59, 31], [s * 5.8, 66.4, 27.6], [s * 5.6, 73, 22]], 2.6, 0.35, { hard: true }));
    shapes.push(path('horn', [[s * 14.4, 40, 36], [s * 21, 39, 34], [s * 27, 42.6, 30]], 2.9, 0.35, { hard: true }));
    shapes.push(path('horn', [[s * 12.6, 33.6, 40], [s * 18.6, 29.6, 40], [s * 23, 29.6, 36.6]], 2.4, 0.35, { hard: true }));
    // The great tusks: out, down and forward, then sweeping up; the smaller pair beneath them.
    shapes.push(path('tusk', [[s * 8.4, 35, 44], [s * 14.5, 25.5, 54], [s * 19.5, 20, 63.5], [s * 20.5, 20.5, 72.5], [s * 17.5, 26.6, 80.4]], 4.9, 0.6, { hard: true, pow: 1.3 }));
    shapes.push(path('tusklet', [[s * 5.5, 30.6, 48], [s * 9.5, 22.5, 54], [s * 11.5, 18.5, 60.5], [s * 11.4, 18.8, 65]], 2.7, 0.35, { hard: true }));
    shapes.push(hoop('root', [s * 9.4, 33.4, 46], 4.4, 1.5, 'z', { h: 1.5 }));
  }
  for (let x = -9; x <= 9; x += 4.5) for (let z = 36; z <= 45; z += 4.5) shapes.push(lock([x, 32, z], 8 + h1(n, 421) * 6, 2.5, (h1(n, 422) - 0.5) * 2, 1.4, n++));
  return carveForm({
    K: 1.32, pivot: [0, 44, 27], box: [-31, 31, 14, 82, 20, 84], shapes, shell: 0, blend: 2.4, core: PLATE[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const ax = Math.abs(x);
      if (tag === 'horn' || tag === 'tusklet') return ivory(q, tag === 'horn' ? 10 : 8);
      if (tag === 'tusk') {
        // Two gold bands on each great tusk, and marks cut between them.
        const t = q.shape.along(x, y, z);
        for (const b of [0.34, 0.56]) if (Math.abs(t - b) < 0.022) return Math.abs(t - b) < 0.008 ? GOLD[5] : gold(q);
        if (t > 0.38 && t < 0.52 && q.nx * Math.sign(x) > 0.3 && frac(t * 38) < 0.4 && frac(q.y * 0.4 + t * 9) < 0.6) return IVORY[0];
        return ivory(q, 20, 0.11);
      }
      if (tag === 'eye') return facets(q, Math.sign(x) * (eye[0] - 5), eye[1], eye[2] - 4, 1.35);
      if (tag === 'socket' || tag === 'root') return frac(Math.atan2(y - eye[1], z - eye[2]) * 2.6) < 0.2 ? GOLD[1] : gold(q);
      if (tag === 'brow') return gold(q, 0.06);
      if (tag === 'crest') return frac(q.shape.along(x, y, z) * 15) < 0.24 ? GOLD[1] : gold(q, 0.1);
      if (tag === 'sun') {
        const r = Math.hypot(x, y - 53.6);
        return r < 1.7 ? (r < 0.9 ? AMBER[2] : AMBER[1]) : r < 2.4 ? GOLD[1] : gold(q, 0.16);
      }
      if (tag === 'lock') return locks(q, q.shape.along(x, y, z));
      if (tag === 'frill') {
        const a = Math.atan2(y - 40, 40 - z);
        const r = Math.hypot((y - 42.5) / 12.4, (z - 32.4) / 9.6);
        if (r > 0.88) return gold(q, 0.1);
        return frac(a * 2.4) < 0.17 ? GOLD[2] : chitin(q, r * 6, frac(a * 2.4) * 0.16);
      }
      // The skull's plates: cut across by seams, gold on the edge of each.
      const f = frac((y + ax * 0.24 - 1) / 7.4);
      if (z > 36 && f < 0.12) return gold(q);
      if (z > 36 && f > 0.92) return vnoise(x * 0.3, y * 0.3, z * 0.3, 423) > 0.55 ? AMBER[1] : PLATE[0];
      if (z > 40 && Math.abs(ax - 5.4 - (f - 0.5) * 2) < 0.4) return GOLD[2];
      return chitin(q, f * 3, 0.05);
    },
  });
}

const TRUNK = {
  pts: [[0, 37, 50], [0, 29.5, 56], [0, 21, 58.5], [0, 12.8, 59.2], [0, 6, 61], [0, 3.6, 67.5]],
  rs: [7.4, 6.6, 5.8, 5, 4.1, 3.1],
};
function vTrunk(i) {
  const [a, b] = [TRUNK.pts[i], TRUNK.pts[i + 1]];
  const [r0, r1] = [TRUNK.rs[i], TRUNK.rs[i + 1]];
  const shapes = [sleeves('ring', [a, b], r0 - 0.5, r1 - 0.5, 3, 1.3), ell('joint', a, r0 * 0.94)];
  if (i === 4) shapes.push(...both((k) => ell('lip', [k * 1.7, 4 + k * 0, 69.6], [1.5, 1.6, 1.9], { hard: true })), ell('lip', [0, 5.8, 69.8], [1.6, 1.3, 2], { hard: true }));
  // Short spines stand along the front of the upper rings.
  if (i < 4) for (const t of [0.3, 0.63, 0.96]) {
    const p = a.map((v, j) => v + (b[j] - v) * t);
    shapes.push(horn('spine', [p[0], p[1] + r0 * 0.1, p[2] + (r0 + (r1 - r0) * t) * 0.9], [0, 0.3, 1], 3.2 - i * 0.4, 1.2));
  }
  const m = r0 + 2.4;
  return carveForm({
    K: 1.35, pivot: a, shapes, blend: 0.6, core: HIDE[0], box: [-m, m, Math.min(a[1], b[1]) - m, Math.max(a[1], b[1]) + m, Math.min(a[2], b[2]) - m, Math.max(a[2], b[2]) + m + 2],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'lip' || q.tag === 'joint') return hide(q);
      if (q.tag === 'spine') return ivory(q, 4, 0.2);
      // Armoured in front, bare wrinkled hide behind.
      const back = i < 4 ? -q.nz : -q.ny;
      return back > 0.42 ? hide(q) : sleevePaint(q, 1);
    },
  });
}

function vTail() {
  const pts = [[0, 38, -42], [0, 31, -50], [0, 23, -53.4]];
  return carveForm({
    K: 1.25, pivot: [0, 37, -44], box: [-8, 8, 6, 44, -62, -36], core: PLATE[0], blend: 0.8,
    shapes: [sleeves('ring', pts, 4.6, 2.2, 6, 1.1), ...[[0, 0], [1.9, 0.6], [-1.9, 0.6], [0.6, -1.7], [-0.8, 1.8]].map(([x, z], i) => lock([x, 24, -53.4 + z], 11 + h1(i, 431) * 4, 2.1, x, -2, i + 300)), hoop('cuff', [0, 23.6, -53.2], 2.4, 0.9)],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? sleevePaint(q) : q.tag === 'cuff' ? gold(q) : locks(q, q.shape.along(q.x, q.y, q.z))),
  });
}

const LEGS = [
  { id: 'FL', s: 1, z: 22, f: 1 },
  { id: 'FR', s: -1, z: 22, f: 1 },
  { id: 'ML', s: 1, z: -5, f: 0.9 },
  { id: 'MR', s: -1, z: -5, f: 0.9 },
  { id: 'BL', s: 1, z: -31, f: 0.96 },
  { id: 'BR', s: -1, z: -31, f: 0.96 },
];
const platePaint = (q) => {
  if (q.d > 0) return 0;
  if (q.tag === 'horn' || q.tag === 'claw') return ivory(q, q.tag === 'claw' ? 5 : 7, 0.18);
  if (q.tag === 'sleeve') return sleevePaint(q, 1);
  if (q.tag === 'cuff') return frac(Math.atan2(q.x, q.z) * 3) < 0.2 ? GOLD[1] : gold(q);
  if (q.tag === 'sole') return hide(q);
  if (q.tag === 'lock') return locks(q, q.shape.along(q.x, q.y, q.z));
  return chitin(q, q.y * 0.5, 0.06);
};
function vThigh({ s, z, f }) {
  const kx = s * 19.5;
  return carveForm({
    K: 1.15, pivot: [s * 18, HIP_Y, z], box: s > 0 ? [6, 40, 14, 52, z - 14, z + 16] : [-40, -6, 14, 52, z - 14, z + 16], blend: 1, core: PLATE[0],
    shapes: [
      sleeves('sleeve', [[s * 18, HIP_Y + 2, z], [kx, KNEE_Y, z + 1]], 8.2 * f, 7.2 * f, 3, 1.4),
      // A flared plate over the shoulder with a boss and a horn, and a guard on the knee.
      ell('guard', [s * 20.5, HIP_Y - 0.6, z], [9.6 * f, 10 * f, 11 * f], { hard: true }),
      hoop('rim', [s * 20.2, 29, z], 9 * f, 1.1, 'y', { sq: 1.12, h: 1.3 }),
      ell('knee', [kx, KNEE_Y + 0.5, z + 1.6], [8.4 * f, 3.6, 9.2 * f], { hard: true }),
      hoop('cuff', [kx, KNEE_Y + 3.4, z + 1.4], 8 * f, 0.9),
      hoop('cuff', [kx, KNEE_Y - 2, z + 1.4], 8 * f, 0.9),
      path('horn', [[s * 26, HIP_Y + 2, z - 1], [s * 31.6, HIP_Y + 5, z - 3], [s * 35.6, HIP_Y + 11, z - 7]], 3 * f, 0.35, { hard: true }),
      path('horn', [[s * 26, HIP_Y - 3, z + 6], [s * 30, HIP_Y - 1, z + 8], [s * 32.6, HIP_Y + 3, z + 8]], 2 * f, 0.3, { hard: true }),
      path('horn', [[kx, KNEE_Y, z + 8.5 * f], [kx, KNEE_Y + 2, z + 11.6 * f], [kx, KNEE_Y + 5.4, z + 13.6 * f]], 2.4, 0.35, { hard: true }),
    ],
    paint: (q) => {
      if (q.tag === 'rim') return q.d > 0 ? 0 : gold(q, 0.08);
      if (q.tag === 'guard') {
        if (q.d > 0) return 0;
        const r = Math.hypot((q.y - HIP_Y + 1) / 1, q.z - z);
        if (q.y < 29) return hide(q);
        // A scarab's wings chased into the plate.
        return Math.abs(r - 6.6 * f) < 0.5 || (r < 6.4 * f && Math.abs(frac(Math.atan2(q.y - HIP_Y + 1, q.z - z) * 1.6) - 0.5) < 0.05) ? GOLD[3] : r < 1.8 ? AMBER[1] : chitin(q, r * 0.4, 0.08);
      }
      return platePaint(q);
    },
  });
}
function vShin({ s, z, f }, i) {
  const kx = s * 19.5;
  const shapes = [
    sleeves('sleeve', [[kx, KNEE_Y - 1, z + 1], [kx, 6, z + 0.5]], 6.8 * f, 6.6 * f, 3, 1.5),
    hoop('cuff', [kx, 7, z + 0.6], 7.6 * f, 1.4, 'y', { h: 1.3 }),
    ell('foot', [kx, 3.4, z + 2], [8.6 * f, 3.6, 9.6 * f], { hard: true }),
    ell('sole', [kx, 1.4, z + 2], [8.4 * f, 1.5, 9.4 * f], { hard: true }),
  ];
  for (const d of [-1, 0, 1]) {
    const cx = kx + d * 5.2 * f;
    const cz = z + 8.6 * f - Math.abs(d) * 1.6;
    shapes.push(ell('cuff', [cx, 3.5, cz], [2.8, 2.6, 3], { hard: true }), path('claw', [[cx, 3.1, cz + 0.6], [cx + d * 0.6, 3, cz + 4], [cx + d * 1.1, 0.9, cz + 7.4]], 2.4, 0.5, { hard: true }));
  }
  for (let a = 0; a < 7; a++) shapes.push(lock([kx + Math.cos(a * 0.9 + 2.6) * 6.4 * f, 9.4, z + 0.6 + Math.sin(a * 0.9 + 2.6) * 6.4 * f], 6 + h1(a + i * 9, 432) * 2, 1.7, Math.cos(a * 0.9 + 2.6) * 1.6, Math.sin(a * 0.9 + 2.6) * 1.6, a + i * 9 + 400));
  return carveForm({ K: 1.15, pivot: [kx, KNEE_Y, z + 1], box: [kx - 12, kx + 12, 0, 24, z - 12, z + 19], blend: 0.8, core: PLATE[0], shapes, paint: platePaint });
}

const VARKARN_SPEC = [
  { id: 'body', parent: null, pivot: [0, HIP_Y, 0], make: vBody },
  { id: 'head', parent: 'body', pivot: [0, 44, 27], make: vHead },
  ...TRUNK.pts.slice(0, 5).map((p, i) => ({ id: `g${i + 1}`, parent: i ? `g${i}` : 'head', pivot: p, make: () => vTrunk(i) })),
  { id: 'tail', parent: 'body', pivot: [0, 37, -44], make: vTail },
  ...LEGS.flatMap((L, i) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 18, HIP_Y, L.z], make: () => vThigh(L) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 19.5, KNEE_Y, L.z + 1], make: () => vShin(L, i) },
  ]),
];

let varkarnKind = null;
export function buildVarkarn() {
  if (!varkarnKind) varkarnKind = kindOf(VARKARN_SPEC, (p) => p.make());
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(varkarnKind, mat, veinMat);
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

/* ------------------------------------------------------------ Tusk Beetle ------------------------------------------------------------ */

const BK = 1.5;
/** The ridden one is carved finer: its rider sees it up close all day, and there is one to a hunter. */
const MOUNT_K = 1.95;
const BLEGS = [
  { id: 'L1', s: 1, z: 12, dz: 4 },
  { id: 'R1', s: -1, z: 12, dz: 4 },
  { id: 'L2', s: 1, z: 2, dz: 0 },
  { id: 'R2', s: -1, z: 2, dz: 0 },
  { id: 'L3', s: 1, z: -9, dz: -5 },
  { id: 'R3', s: -1, z: -9, dz: -5 },
];
const CASE = { c: [0, 13.5, -6], r: [11.6, 9.6, 16.6] };

/** The wing cases: two ridged shells meeting on a raised seam, in three lapped bands. */
function wingCases() {
  const base = ell('case', CASE.c, CASE.r);
  return {
    tag: 'case',
    hard: true,
    d(x, y, z) {
      const f = frac((z + 24.4) / 7);
      const a = Math.atan2(Math.abs(x) / CASE.r[0], (y - CASE.c[1]) / CASE.r[1]);
      let lift = 0.9 * (1 - f) ** 1.4 - 0.1 + 0.32 * Math.abs(Math.sin(a * 9));
      lift += 0.7 * Math.max(0, 1 - Math.abs(x) * 0.9);
      if (y < 10.9) lift += 0.5;
      return Math.max(base.d(x, y, z) - lift, 9.2 - y);
    },
  };
}

/* The tack of the one hunters ride: an embroidered cloth, a tufted seat, a bridle set with rubies. */
const BLANKET = [0x3a2c1c, 0x5c4629, 0x7c6038, 0x9a7a4a];
const LEATHER = [0x24120e, 0x3a1f17, 0x552f22, 0x744431, 0x94603f];
const gemPaint = (q) => (q.ny > 0.62 && q.nx * 0.6 + q.nz > 0.1 ? 0xff8a90 : toneAt(RUBY, 0.45 + q.ny * 0.5 + q.nz * 0.12));
const tasselPaint = (q) => (q.shape.along(q.x, q.y, q.z) < 0.34 ? gold(q, 0.1) : frac(Math.atan2(q.nx, q.nz) * 2.6) < 0.4 ? VELVET[1] : VELVET[3]);
/** The saddlecloth lies from behind the shoulders to well back on the wing cases; its hem falls in four points a side. */
const CLOTH = { z: -2.8, half: 11.2, sun: -7.6 };
const clothHem = (z) => 13.4 + Math.abs(frac((z - CLOTH.z + CLOTH.half) / 5.6) - 0.5) * 4.4;
function saddleCloth() {
  const shell = ell('case', CASE.c, [CASE.r[0] + 1.7, CASE.r[1] + 1.7, CASE.r[2] + 1.2]);
  const chest = ell('thorax', [0, 13.4, 11], [11.4, 9.7, 8.4]);
  return { tag: 'cloth', hard: true, d: (x, y, z) => Math.max(Math.min(shell.d(x, y, z), chest.d(x, y, z)), Math.abs(z - CLOTH.z) - CLOTH.half, clothHem(z) - y) };
}
function clothPaint(q) {
  const { x, y, z } = q;
  const low = y - clothHem(z);
  const rim = Math.min(low, CLOTH.half - Math.abs(z - CLOTH.z));
  // A fringe, a band of gold braid and a line of cord, then quilted velvet with a sun worked over each flank.
  if (low < 0.9) return frac(z * 1.1) < 0.34 ? GOLD[1] : GOLD[4];
  if (rim < 1.9) return frac((z + y) * 0.62) < 0.3 ? GOLD[2] : gold(q, 0.12);
  if (rim < 2.5) return VELVET[0];
  if (rim < 3) return GOLD[4];
  const r = Math.hypot(z - CLOTH.sun, (y - 18.8) * 1.1);
  const ray = Math.abs(frac((Math.atan2(y - 18.8, z - CLOTH.sun) / Math.PI) * 4 + 0.5) - 0.5);
  if (Math.abs(x) > 6 && (r < 1 || (r > 1.5 && r < 2) || (r > 2 && r < 3.5 - ray * 1.6 && ray < 0.24))) return r < 1 ? AMBER[1] : GOLD[5];
  const seam = frac((z + y * 0.9) / 2.8) < 0.16 || frac((z - y * 0.9) / 2.8) < 0.16;
  return toneAt(VELVET, 0.56 + q.ny * 0.22 - (seam ? 0.32 : 0));
}
/** Dressed leather: stitched along its edges, buttoned where it is padded, worn pale on top. */
function tackPaint(q) {
  const { x, y, z, tag } = q;
  if (tag === 'seat') {
    const [u, v] = [frac((x + z) / 3 + 0.5) - 0.5, frac((x - z) / 3 + 0.5) - 0.5];
    if (Math.hypot(u, v) < 0.17 && q.ny > 0.5) return GOLD[4];
    return toneAt(LEATHER, 0.62 + q.ny * 0.2 - (Math.min(Math.abs(Math.abs(u) - 0.5), Math.abs(Math.abs(v) - 0.5)) < 0.09 ? 0.32 : 0));
  }
  if (tag === 'pack') {
    if (Math.abs(Math.abs(x) - 3.2) < 0.62) return Math.abs(Math.abs(x) - 3.2) < 0.2 && q.nz < -0.3 ? GOLD[4] : LEATHER[1];
    if (Math.abs(x) > 6.1) return frac(Math.hypot(y - 24.6, z + 11) * 0.9) < 0.42 ? BLANKET[0] : BLANKET[3];
    return toneAt(BLANKET, 0.45 + q.ny * 0.34 - (frac(x * 0.5) < 0.16 ? 0.2 : 0));
  }
  if (tag === 'flap') return Math.abs(Math.hypot((y - 19.6) / 4.4, (z - 1.8) / 3.7) - 0.8) < 0.06 && frac((y + z) * 0.8) < 0.6 ? GOLD[3] : toneAt(LEATHER, 0.46 + q.ny * 0.3);
  return toneAt(LEATHER, (tag === 'girth' ? 0.34 : 0.56) + q.ny * 0.3);
}
function saddle() {
  const out = [
    saddleCloth(),
    ell('flap', [0, 21.6, 0.6], [9.2, 3.4, 8.2], { hard: true }), hoop('trim', [0, 23, 0], 6.9, 0.7, 'y', { sq: 1.14, h: 0.8 }), ell('seat', [0, 23.7, 0], [6.4, 1.9, 7.2], { hard: true }),
    // The bedroll strapped behind the cantle.
    path('pack', [[-6.6, 24.6, -11], [6.6, 24.6, -11]], 2.1, 2.1, { flat: true, hard: true }),
  ];
  for (const z of [-6.4, 6.4]) out.push(path('roll', [[-5, 24, z], [0, 25.6, z], [5, 24, z]], 1.55, 1.55, { hard: true }), path('trim', [[-4.6, 25.4, z], [0, 27, z], [4.6, 25.4, z]], 0.6, 0.6, { hard: true }));
  out.push(ell('gem', [0, 26.6, 7.6], [1.3, 1.2, 1], { hard: true }));
  for (const s of [-1, 1]) {
    out.push(ell('flap', [s * 8.5, 19.6, 1.8], [2.2, 4.4, 3.7], { hard: true, rot: [0, 0, s * 0.5] }));
    out.push(path('girth', [[s * 9, 21, 1.6], [s * 12, 17, 3], [s * 12.9, 13, 4]], 0.85, 0.8, { hard: true }), hoop('trim', [s * 12.8, 11.2, 4], 1.8, 0.55, 'x'), hoop('trim', [s * 11.6, 18, 2.4], 1.15, 0.45, 'x'));
    // Rubies in gold on the shoulder and the wing cases, and a tassel at each corner of the cloth.
    out.push(hoop('trim', [s * 5.4, 19.4, -17], 1.7, 0.6, 'y'), ell('gem', [s * 5.4, 19.8, -17], [1.4, 1.3, 1.4], { hard: true }), ell('trim', [s * 6.6, 20.4, 10.4], [2, 1.5, 2], { hard: true }), ell('gem', [s * 6.9, 21.4, 10.5], [1.35, 1.2, 1.35], { hard: true }));
    for (const z of [-13.4, 7.8]) out.push(path('tassel', [[s * 10.4, 16, z], [s * 11.4, 13.4, z], [s * 11.7, 10.6, z]], 0.75, 1.05, { flat: true, hard: true }));
  }
  return out;
}

function bBody(mounted) {
  const shapes = [
    ell('hide', [0, 10, -4], [9, 5.4, 15]), ell('hide', [0, 10, 10], [8, 5.4, 7]), wingCases(),
    ell('thorax', [0, 13.4, 11], [10.4, 8.7, 7.4], { hard: true }), hoop('rim', [0, 12.6, 5.6], 9.2, 0.9, 'z', { sq: 0.88 }), hoop('rim', [0, 12.6, 16], 7.4, 0.85, 'z', { sq: 0.9 }),
    path('keel', [[0, 21.4, 5], [0, 22.6, 11], [0, 18.6, 17.4]], 1.1, 0.8, { hard: true }),
  ];
  for (const [z, len] of mounted ? [[-16, 4.8]] : [[-16, 4.8], [-9, 6.4], [-2, 7], [4.5, 5.4]]) shapes.push(horn('horn', [0, 13.5 + 9.6 * Math.sqrt(Math.max(0, 1 - ((z + 6) / 16.6) ** 2)) - 0.6, z], [0, 1, -0.2], len, 1.8, [0, 0, -len * 0.5]));
  let n = 500;
  for (const s of [1, -1]) {
    shapes.push(horn('horn', [s * 7.5, 18, 11], [s * 0.8, 0.7, -0.1], 7.4, 1.9, [0, 1, -3]), horn('horn', [s * 9.6, 14.6, 12], [s, 0.2, 0.2], 4.4, 1.4, [0, 1, -1]));
    // Points of amber set in the shell.
    for (const [a, z, r] of mounted ? [[1.05, -17.4, 1.5]] : [[0.78, -14.6, 1.5], [0.86, -7.6, 1.8], [0.84, -0.8, 1.6]]) {
      const k = Math.sqrt(1 - ((z + 6) / 16.6) ** 2);
      shapes.push(ell('spot', [s * Math.sin(a) * 11.9 * k, 13.5 + Math.cos(a) * 9.9 * k, z], [r, r, r], { hard: true }));
    }
    for (let z = -17; z <= 13; z += 2.9) shapes.push(lock([s * (8.8 - Math.abs(z + 2) * 0.13), 10.4, z], 4.6 + h1(n, 441) * 2.4, 1.35, s * 0.9, -1, n++));
  }
  if (mounted) shapes.push(...saddle());
  return carveForm({
    K: mounted ? MOUNT_K : BK, pivot: [0, 10, 0], box: [-20, 20, 2, 32, -26, 21], shapes, blend: 1, core: PLATE[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'case') {
        const f = frac((z + 24.4) / 7);
        if (Math.abs(x) < 0.85) return GOLD[4];
        if (y < 10.7) return gold(q, 0.06);
        if (f < 0.15) return f < 0.06 ? GOLD[5] : gold(q);
        if (f > 0.91) return vnoise(x * 0.4, y * 0.4, z * 0.2, 442) > 0.56 ? AMBER[1] : PLATE[0];
        const a = Math.atan2(Math.abs(x) / CASE.r[0], (y - CASE.c[1]) / CASE.r[1]);
        return toneAt(PLATE, 0.36 + q.ny * 0.26 + (Math.abs(Math.sin(a * 9)) < 0.34 ? -0.2 : 0.04) + (0.5 - f) * 0.14);
      }
      if (tag === 'spot') return AMBER[q.ny > 0.75 ? 2 : 1];
      if (tag === 'thorax') {
        if (y < 9.8) return y < 8.6 ? hide(q) : gold(q);
        const r = Math.hypot(Math.abs(x) - 5, (z - 11) * 1.1);
        return Math.abs(r - 2.9) < 0.42 ? GOLD[3] : r < 0.9 ? AMBER[1] : chitin(q, r * 0.6, 0.05);
      }
      if (tag === 'rim' || tag === 'keel' || tag === 'trim') return y < 8 ? hide(q) : gold(q, 0.06);
      if (tag === 'horn') return ivory(q, 5, 0.2);
      if (tag === 'lock') return locks(q, q.shape.along(x, y, z));
      if (tag === 'cloth') return clothPaint(q);
      if (tag === 'seat' || tag === 'flap' || tag === 'roll' || tag === 'girth' || tag === 'pack') return tackPaint(q);
      if (tag === 'gem') return gemPaint(q);
      if (tag === 'tassel') return tasselPaint(q);
      return hide(q);
    },
  });
}

function bHead(mounted) {
  const eye = [6, 12.8, 21.6];
  const shapes = [
    ell('skull', [0, 11.2, 19.5], [6.7, 5.5, 5.8]), ell('skull', [0, 9.6, 23], [4.6, 3.6, 3.6]),
    path('horn', [[0, 14.4, 20.5], [0, 19, 25], [0, 23.4, 26.6], [0, 28, 25]], 2.5, 0.3, { hard: true }),
    path('keel', [[0, 16.8, 16], [0, 16.4, 20.6], [0, 12.8, 25.6], [0, 8.6, 26.9]], 1, 0.8, { hard: true }),
  ];
  for (const s of [1, -1]) {
    shapes.push(ell('ring', [s * 5.2, 12.7, 21.2], [2.7, 3.1, 3.1], { hard: true }), ell('eye', [s * eye[0], eye[1], eye[2]], [2.3, 2.4, 2.5], { hard: true }), ell('ring', [s * 3.9, 9, 23.2], [2.5, 2.5, 2.4], { hard: true }));
    // The two forward tusks its kind is named for, mandibles between them, and feelers that end in a fan.
    shapes.push(path('tusk', [[s * 3.8, 9, 23], [s * 7.8, 6.8, 30.5], [s * 6.8, 8.4, 37], [s * 3.6, 13.2, 42]], 2.4, 0.3, { hard: true, pow: 1.2 }));
    shapes.push(path('jaw', [[s * 2, 7.4, 24.4], [s * 3.2, 6.2, 27.6], [s * 0.9, 5.8, 29.6]], 1.1, 0.35, { hard: true }));
    shapes.push(path('horn', [[s * 5.4, 14.4, 18.4], [s * 8.4, 16.8, 17], [s * 10, 20, 14.8]], 1.5, 0.3, { hard: true }));
    shapes.push(path('feeler', [[s * 3.4, 14.6, 23.4], [s * 6.6, 17.6, 27], [s * 10.4, 18.6, 28.6]], 0.55, 0.5, { hard: true }));
    for (const i of [-1, 0, 1]) shapes.push(path('fan', [[s * 10.2, 18.6, 28.6], [s * 12.6, 19 + i * 1.3, 29.6 + i * 0.9]], 0.55, 0.5, { hard: true }));
  }
  if (mounted) {
    // A bridle: a band over the crown and one across the nose, bit rings, and a gold plate with a ruby on the brow.
    shapes.push(hoop('strap', [0, 11, 17.4], 6.6, 0.7, 'z', { sq: 0.86, h: 0.8 }), path('strap', [[-4.9, 9.4, 22.9], [-3, 12.4, 24.8], [0, 13.2, 25.6], [3, 12.4, 24.8], [4.9, 9.4, 22.9]], 0.75, 0.75, { hard: true }));
    shapes.push(ell('plate', [0, 15.9, 18.8], [2.9, 1.7, 2.3], { hard: true }), ell('gem', [0, 17.2, 18.4], [1.3, 1.1, 1.3], { hard: true }), hoop('plate', [0, 15.2, 20.9], 2.6, 0.7, 'y'));
    for (const s of [1, -1]) shapes.push(path('strap', [[s * 6.5, 12.6, 17.6], [s * 6.9, 9.8, 20], [s * 6.2, 9.5, 22.6]], 0.65, 0.65, { hard: true }), hoop('plate', [s * 6.6, 9.5, 22.7], 1.15, 0.45, 'x'), ell('gem', [s * 6.9, 11.6, 17.6], [0.9, 1, 1], { hard: true }));
  }
  [-3, -1, 1, 3].forEach((x, i) => shapes.push(lock([x, 7.4, 20.6], 4.4 + h1(i, 443) * 1.6, 1.3, 0, 0.8, i + 600)));
  return carveForm({
    K: mounted ? MOUNT_K : BK + 0.15, pivot: [0, 11.5, 15.5], box: [-15, 15, 1, 30, 12.6, 44], shapes, blend: 1, core: PLATE[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'horn') return ivory(q, 7, 0.16);
      if (tag === 'tusk') return Math.abs(q.shape.along(x, y, z) - 0.42) < 0.03 ? gold(q) : ivory(q, 13, 0.12);
      if (tag === 'strap') return frac((x + y + z) * 0.36) < 0.2 ? GOLD[4] : toneAt(LEATHER, 0.5 + q.ny * 0.3);
      if (tag === 'plate') return gold(q, 0.14);
      if (tag === 'gem') return gemPaint(q);
      if (tag === 'jaw') return toneAt(HIDE, 0.6 + q.ny * 0.4);
      if (tag === 'eye') return facets(q, Math.sign(x) * 3, eye[1], eye[2] - 2.4, 0.95);
      if (tag === 'ring' || tag === 'keel') return gold(q, 0.04);
      if (tag === 'feeler') return frac(q.shape.along(x, y, z) * 6) < 0.3 ? GOLD[3] : PLATE[1];
      if (tag === 'fan') return PLATE[4];
      if (tag === 'lock') return locks(q, q.shape.along(x, y, z));
      const f = frac((z - 13) / 3.6);
      return y < 8 ? hide(q) : f < 0.16 && z > 15 ? gold(q) : chitin(q, f * 2, 0.06);
    },
  });
}

function bThigh({ s, z, dz }, mounted) {
  const knee = [s * 16, 13.5, z + dz];
  const mid = [s * 11.6, 12.6, z + dz * 0.45];
  return carveForm({
    K: mounted ? MOUNT_K - 0.15 : BK, pivot: [s * 7.5, 9, z], box: [Math.min(s * 4, s * 20), Math.max(s * 4, s * 20), 5, 19, Math.min(z, z + dz) - 5, Math.max(z, z + dz) + 5], blend: 0.6, core: PLATE[0],
    shapes: [sleeves('sleeve', [[s * 7, 8.8, z], mid, knee], 2.5, 1.9, 3, 0.8), hoop('cuff', knee, 1.9, 0.75, 'x', { h: 1.2 }), ell('plate', knee, 2.3, { hard: true }), horn('horn', [s * 13, 14.4, z + dz * 0.6], [s * 0.2, 1, 0], 2.8, 0.9), horn('horn', knee, [s * 0.5, 1, 0], 4.2, 1.1)],
    paint: platePaint,
  });
}
function bShin({ s, z, dz }, mounted) {
  const knee = [s * 16, 13.5, z + dz];
  const foot = [s * 20, 2, z + dz * 1.9];
  const at = (t) => knee.map((v, i) => v + (foot[i] - v) * t);
  const shapes = [sleeves('sleeve', [at(0.02), at(1)], 1.9, 1.2, 3, 0.7), ell('plate', at(1), [1.7, 1.4, 1.7], { hard: true })];
  for (const t of [0.4, 0.68]) shapes.push(horn('horn', at(t), [s, 0.1, 0], 2.8, 0.75));
  for (const k of [-1, 0, 1]) shapes.push(path('claw', [[foot[0], 2, foot[2]], [foot[0] + s * (k ? 0.7 : 1.4), 1.7, foot[2] + k * 1.7 + 1.1], [foot[0] + s * (k ? 0.9 : 1.9), 0.4, foot[2] + k * 2.6 + 2.2]], 1.05, 0.3, { hard: true }));
  return carveForm({ K: mounted ? MOUNT_K - 0.15 : BK, pivot: knee, box: [Math.min(s * 12, s * 25), Math.max(s * 12, s * 25), 0, 17, Math.min(knee[2], foot[2]) - 4, Math.max(knee[2], foot[2]) + 7], blend: 0.5, core: PLATE[0], shapes, paint: platePaint });
}

const BEETLE_SPEC = [
  { id: 'body', parent: null, pivot: [0, 10, 0], make: bBody },
  { id: 'head', parent: 'body', pivot: [0, 11.5, 15.5], make: bHead },
  ...BLEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 7.5, 9, L.z], make: (mounted) => bThigh(L, mounted) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 16, 13.5, L.z + L.dz], make: (mounted) => bShin(L, mounted) },
  ]),
];

const beetles = new Map();
/** The beetle's geometry, built once: `mounted` is the saddled one a hunter rides (src/world/horseModels.js). */
export function tuskBeetleKind(mounted = false) {
  if (!beetles.has(mounted)) beetles.set(mounted, kindOf(BEETLE_SPEC, (p) => p.make(mounted)));
  return beetles.get(mounted);
}

export function buildTuskBeetle(mounted = false) {
  const beetleKind = tuskBeetleKind(mounted);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(beetleKind, mat, veinMat);
  const parts = {
    body: g.body,
    head: g.head,
    legs: BLEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
  };
  return { root, mat, parts, tris: beetleKind.tris };
}
