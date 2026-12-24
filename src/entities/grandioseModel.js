import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from './beastKit.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, ell, formKind, lerp, path, plates, toneAt, vnoise, web } from './giantForm.js';

/**
 * Grandiose, the water dragon of the Drowned Grotto, carved with src/entities/giantForm.js: a sea serpent in ten
 * jointed segments. Every scale of him laps the next, storm-blue down the back, sea-blue on the flanks and pearl on the
 * banded belly, and lightning runs the length of both sides. A webbed sail stands along his spine, webbed wings beat at
 * his flanks, a crown of webbed spines opens behind branching horns, and long feelers stream back from the snout. +z is forward, +y is up; one design unit is GRAND_S metres.
 */
export const GRAND_S = 0.06;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const STORM = [0x0c1238, 0x141e56, 0x1c2c74, 0x263c92, 0x3452b0, 0x4a70cc];
const SEA = [0x0e2a58, 0x133f78, 0x1a5896, 0x2274b4, 0x3496cc, 0x64bee4];
const PEARL = [0x4c7096, 0x7199b8, 0x9cc4d6, 0xc6e4ea, 0xe8f8f8];
const FIN = [0x16206c, 0x20389e, 0x2a5cce, 0x3a8ce8, 0x62c4f8];
const SKIN = [0x2c1450, 0x45207a, 0x4c3aa4, 0x3a62c4, 0x3496d4, 0x62d2ea];
const HORN = [0x10142e, 0x1c2648, 0x31486e, 0x557c9a, 0x8cbcc8, 0xc6ecec];
const TOOTH = [0x8fb0b4, 0xc8dcd6, 0xf0f8ee];
const MAW = [0x140c34, 0x2a164e, 0x42246a];
const DARK = 0x080a22;
const LIT = [0x1fb4e0, 0x4ff0ff, 0xd8ffff].map((c) => c | GLOW);

const frac = (v) => v - Math.floor(v);
const add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
const norm = (d) => {
  const l = Math.hypot(...d) || 1;
  return d.map((v) => v / l);
};

/* ------------------------------------------------------------ the scaled body ------------------------------------------------------------ */

const CY = 8;
/** Ten body segments, front to back: [z0, z1, radius0, radius1]. Head and neck rise ahead of them. */
export const SEGS = [];
{
  let z = 18;
  const R = [7.4, 8.1, 8, 7.4, 6.6, 5.8, 4.9, 4, 3.2, 2.4, 1.5];
  for (let i = 0; i < 10; i++) {
    const len = 14 - i * 0.3;
    SEGS.push([z, z - len, R[i], R[i + 1]]);
    z -= len;
  }
}

/** Lightning: jagged bolts down both flanks. [angle off the back, wander, breadth]. */
const zig = (h, seed) => {
  const f = h / 4.4 + 100;
  const i = Math.floor(f);
  return lerp(hash3(i, seed, 7, 96), hash3(i + 1, seed, 7, 96), f - i) * 2 - 1;
};
const BOLTS = [[1.16, 0.4, 0.46], [0.62, 0.2, 0.3]];

/**
 * A length of the body from `a` (nearer the head) to `b`, both on the midline, clad in lapping scales: `run` is how far
 * down the serpent it begins, so the rows go on unbroken from one joint to the next.
 */
function trunk(a, b, r0, r1, run, size = 1) {
  const v = norm([0, b[1] - a[1], b[2] - a[2]]);
  const len = Math.hypot(b[1] - a[1], b[2] - a[2]);
  const up = [-v[2], v[1]]; // toward the back's crest, in y and z
  const L = 5.6 * size;
  const cols = Math.max(6, Math.round((((r0 + r1) / 2) * Math.PI * 2) / (5.2 * size)));
  const s = { belly: false, v: 0, u: 0, id: 0, ang: 0, h: 0, r: 0 };
  const read = (x, y, z) => {
    const py = y - a[1];
    const pz = z - a[2];
    const h = py * v[1] + pz * v[2];
    const k = h < 0 ? 0 : h > len ? 1 : h / len;
    const w = py * up[0] + pz * up[1];
    const over = h - k * len;
    s.ang = Math.atan2(x, w);
    s.h = h + run;
    s.r = lerp(r0, r1, k);
    s.d = Math.sqrt(x * x + w * w + over * over) - s.r;
    const side = Math.abs(s.ang);
    s.belly = side > 2.16;
    if (s.belly) {
      // Broad plates under him, each lapping the one behind.
      const f = s.h / (4.4 * size) + (side - Math.PI) ** 2 * 0.5;
      s.id = Math.floor(f);
      s.v = f - s.id;
      s.u = 0.5;
      return s;
    }
    const H = s.h / L;
    let n = Math.floor(H);
    const f = H - n;
    const col = (row) => (s.ang / (Math.PI * 2)) * cols + (row & 1) * 0.5;
    const tip = (u) => 0.5 * (1 - (2 * u - 1) ** 2);
    let c = col(n - 1);
    let u = frac(c);
    if (f < tip(u)) {
      n -= 1;
      s.v = (1 + f) / (1 + tip(u));
    } else {
      c = col(n);
      u = frac(c);
      s.v = f / (1 + tip(u));
    }
    s.u = u;
    s.id = hash3(n, Math.floor(c), cols, 71);
    return s;
  };
  return {
    tag: 'scale',
    read,
    d(x, y, z) {
      read(x, y, z);
      return s.d - (s.belly ? 0.7 * s.v ** 1.5 : 1.25 * size * s.v ** 1.5) * Math.min(1, s.r / 5);
    },
  };
}

function scalePaint(q, light = 0) {
  const s = q.shape.read(q.x, q.y, q.z);
  const side = Math.abs(s.ang);
  if (s.belly) {
    if (s.v < 0.16) return SEA[0];
    return toneAt(PEARL, 0.5 - (side - 2.2) * 0.12 + (s.v > 0.82 ? 0.24 : 0) + q.ny * 0.12 + (vnoise(q.x * 0.2, s.id * 1.7, 3, 72) - 0.5) * 0.24);
  }
  // Lightning: one hot thread wandering down the flank, a lesser one above it.
  if (s.r > 2.2) {
    for (let i = 0; i < BOLTS.length; i++) {
      const [at, wander, w] = BOLTS[i];
      const off = Math.abs(side - at - zig(s.h, i * 3 + (q.x < 0 ? 40 : 0)) * wander) * s.r;
      if (off < w && (i === 0 || vnoise(s.h * 0.09, q.x < 0 ? 5 : 1, 2, 73) > 0.46)) return off < w * 0.5 && i === 0 ? LIT[2] : LIT[1];
      if (off < w + 0.55) return STORM[0];
    }
  }
  // Each scale is one tone, keeled down its middle and pale along its lip; the back runs into the flank scale by scale.
  const ramp = side + (s.id - 0.5) * 0.5 < 1.3 ? STORM : SEA;
  if (s.v < 0.12) return ramp[ramp === SEA ? 1 : 0];
  return toneAt(ramp, 0.36 + s.id * 0.12 + q.ny * 0.12 + (s.v > 0.8 ? 0.24 : 0) + (Math.abs(s.u - 0.5) < 0.1 ? 0.14 : 0) + light);
}

/* ------------------------------------------------------------ fins ------------------------------------------------------------ */

/** A fin: spines [root, way, length] standing in a row, webbed to `reach` of their length; `bare` spines are only the web's edge. */
function fin(list, { reach = 0.72, r = 0.8, thick = 0.42, dip = 0.3, bare = 0 } = {}) {
  const out = [];
  for (let i = 0; i < list.length - 1; i++) {
    const [a, da, la] = list[i];
    const [b, db, lb] = list[i + 1];
    out.push(web('web', a, add(a, da, la * reach), b, add(b, db, lb * reach), thick, { dip }));
  }
  for (const [b, d, l] of list.slice(0, list.length - bare)) out.push(path('spine', [b, add(b, d, l * 0.6), add([b[0], b[1], b[2] - l * 0.05], d, l)], r, 0.32, { hard: true }));
  return out;
}

function finPaint(q) {
  if (q.tag === 'spine') {
    const t = q.shape.along(q.x, q.y, q.z);
    if (t > 0.84) return LIT[t > 0.94 ? 2 : 1];
    return toneAt(FIN, 0.12 + t * 0.86 + q.ny * 0.1);
  }
  const { s, t, edge } = q.shape.at(q.x, q.y, q.z);
  if (edge < 0.62) return LIT[0];
  // Veins run out through the web, and it pales toward its edge.
  const vein = Math.abs(frac(s * 3) - 0.5) > 0.41 && t > 0.12;
  return toneAt(SKIN, 0.06 + t * 0.92 + (vein ? -0.2 : 0) + (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 74) - 0.5) * 0.24);
}

const paint = (q) => (q.d > 0 ? 0 : q.tag === 'scale' ? scalePaint(q) : q.tag === 'claw' ? toneAt(HORN, 0.4 + q.shape.along(q.x, q.y, q.z) * 0.6) : finPaint(q));

/* ------------------------------------------------------------ head ------------------------------------------------------------ */

const HY = CY + 15;
const hide = plates(3, 81, 0.8);
/** The skin of the head: small plates, storm-blue on top, sea-blue down the cheeks, pearl along the lips. */
function hidePaint(q, more = 0) {
  const p = hide(q.x, q.y, q.z);
  if (p.edge < 0.2) return q.ny < -0.3 ? SEA[0] : STORM[0];
  if (q.ny < -0.55) return toneAt(PEARL, 0.46 + p.id * 0.3);
  const top = q.ny + (p.id - 0.5) * 0.4 > 0.12;
  return toneAt(top ? STORM : SEA, 0.5 + p.id * 0.16 + Math.max(0, q.ny) * 0.2 - q.crease * 0.2 + (p.edge > 0.75 ? 0.1 : 0) + more);
}
/** A horn ringed as it grew, dark at the root, pale and then alight at the point. */
function hornPaint(q, rings) {
  const t = q.shape.along(q.x, q.y, q.z);
  if (t > 0.93) return LIT[1];
  return toneAt(HORN, 0.22 + t * 0.72 + q.ny * 0.12 - (frac(t * rings) < 0.26 ? 0.2 : 0));
}

const LIP = (z) => 4.7 - (z - 40) * 0.125;

function headForm() {
  const shapes = [
    ell('hide', [0, HY + 1, 36.6], [6.2, 5, 7]),
    path('hide', [[0, HY + 0.4, 40], [0, HY - 0.6, 49], [0, HY - 1, 55.6]], 4.6, 3, { flat: 1.08 }),
    ell('hide', [0, HY + 0.2, 56.2], [3.2, 2.3, 2.8]),
    path('hide', [[0, HY + 4.4, 38], [0, HY + 3, 47], [0, HY + 1.8, 56]], 1.7, 1.1),
    ell('maw', [0, HY - 3.6, 48.4], [3.7, 1.5, 8.6], { hard: true }),
    // A blade of a crest down the snout.
    ...[[57, 3.4], [53.4, 4.4], [49.6, 5.2], [45.6, 6]].map(([z, l], i) => path('horn', [[0, HY + 1.6 + (57 - z) * 0.17, z], [0, HY + 1.8 + (57 - z) * 0.17 + l * 0.6, z - 1.4], [0, HY + 1.4 + (57 - z) * 0.17 + l * 0.95, z - 3.6 - i * 0.3]], 1.05, 0.3, { hard: true })),
  ];
  for (const s of [1, -1]) {
    shapes.push(
      // Lips, brow, cheek and the ring of the eye.
      path('lip', [[s * 5, HY - 2.4, 37], [s * 4.5, HY - 3.2, 43], [s * 3.6, HY - 3.1, 51], [s * 2.2, HY - 2.7, 57.2]], 1.15, 0.9, { hard: true }),
      path('brow', [[s * 2.2, HY + 2.8, 51], [s * 4.6, HY + 4.6, 45.4], [s * 6.4, HY + 5, 40], [s * 8.2, HY + 6.8, 34.6], [s * 9, HY + 9, 30.6]], 1.5, 0.4, { hard: true }),
      ell('ring', [s * 4.9, HY + 2.1, 43.4], [2.1, 2.4, 3], { hard: true }),
      ell('eye', [s * 5.9, HY + 2.2, 43.8], [1.5, 1.6, 2.1], { hard: true }),
      ell('cheek', [s * 5.6, HY - 1, 37.4], [2.6, 3.8, 4.6], { hard: true }),
      ell('cheek', [s * 6, HY - 1.4, 34], [2.5, 4.2, 4], { hard: true }),
      ell('nose', [s * 1.7, HY + 1.4, 57.6], [0.95, 0.8, 1.1], { hard: true }),
      // Branching horns, sweeping back over the crown.
      path('horn', [[s * 3.6, HY + 4.6, 37], [s * 6.2, HY + 10.4, 32], [s * 8.4, HY + 17, 25.6], [s * 8.2, HY + 23, 17]], 2.2, 0.36, { hard: true }),
      path('horn', [[s * 6.6, HY + 11.6, 31], [s * 11, HY + 15.4, 30.4], [s * 13.6, HY + 20.6, 27.6]], 1.4, 0.32, { hard: true }),
      path('horn', [[s * 8.2, HY + 16.6, 25.8], [s * 6.4, HY + 21, 25.8], [s * 5.4, HY + 25, 23.4]], 1.15, 0.32, { hard: true }),
      path('horn', [[s * 6.4, HY + 1.4, 34], [s * 11, HY + 2.8, 30], [s * 14, HY + 6, 24.6]], 1.4, 0.32, { hard: true }),
      // Long feelers off the snout, streaming back.
      path('feeler', [[s * 2.8, HY - 1.6, 56], [s * 7.4, HY - 3.2, 59], [s * 12, HY - 1.8, 55.6], [s * 14.6, HY + 1.6, 48.6], [s * 15.6, HY + 6.4, 41], [s * 18.4, HY + 9.6, 34]], 0.85, 0.36, { hard: true }),
    );
    // Teeth: two great fangs at the front, long and short behind them.
    for (let i = 0; i < 6; i++) {
      const z = 55.4 - i * 2.4;
      const l = i === 0 ? 4.4 : i % 2 ? 2.3 : 3.4;
      const x = s * (LIP(z) - 0.1);
      shapes.push(path('tooth', [[x, HY - 3.2, z], [x * 1.06, HY - 3.6 - l * 0.6, z - 0.1], [x * 1.02, HY - 3.6 - l, z - 0.7]], i === 0 ? 1.15 : 0.9, 0.25, { hard: true }));
    }
    // The crown: a fan of webbed spines from the brow round to the throat.
    const crown = [];
    for (let i = 0; i < 6; i++) {
      const a = 0.2 + i * 0.44;
      crown.push([[s * Math.sin(a) * 5, HY + 0.6 + Math.cos(a) * 4.2, 33.4], norm([s * Math.sin(a) * 0.86, Math.cos(a) * 0.8 + 0.06, -0.66]), [15.6, 17.4, 17, 15.6, 13, 10][i]]);
    }
    shapes.push(...fin(crown, { reach: 0.74, r: 1, dip: 0.24 }));
  }
  return carveForm({
    K: 2, pivot: [0, HY, 34], box: [-20, 20, HY - 11, HY + 26, 14, 61.5], shapes, blend: 1.6, core: DARK, paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'web' || tag === 'spine') return finPaint(q);
      if (tag === 'horn') return hornPaint(q, 9);
      if (tag === 'feeler') {
        const t = q.shape.along(x, y, z);
        return t > 0.82 ? LIT[1] : toneAt(SKIN, 0.3 + t * 0.5 - (frac(t * 14) < 0.24 ? 0.2 : 0));
      }
      if (tag === 'eye') return Math.abs(z - 44) < 0.34 ? DARK : Math.hypot((y - HY - 2.2) * 1.1, z - 44) < 1.1 ? LIT[2] : LIT[1];
      if (tag === 'ring') return toneAt(HORN, 0.1 + q.ny * 0.2);
      if (tag === 'nose') return DARK;
      if (tag === 'tooth') return toneAt(TOOTH, 0.3 + q.shape.along(x, y, z));
      if (tag === 'maw') return y < HY - 4.4 ? MAW[1] : MAW[0];
      if (tag === 'lip') return frac(q.shape.along(x, y, z) * 13) < 0.2 ? SEA[1] : toneAt(PEARL, 0.44 + q.ny * 0.3);
      if (tag === 'brow') return frac(q.shape.along(x, y, z) * 9) < 0.2 ? STORM[0] : toneAt(STORM, 0.62 + q.ny * 0.3);
      if (tag === 'cheek') {
        const r = Math.hypot((y - HY + 1.2) / 4, (z - (z > 36 ? 37.4 : 34)) / 4.4);
        return r > 0.8 ? toneAt(PEARL, 0.4 + q.ny * 0.3) : r > 0.66 ? SEA[0] : toneAt(SEA, 0.42 + q.ny * 0.3 + (0.6 - r) * 0.3);
      }
      return hidePaint(q);
    },
  });
}

function jawForm() {
  const shapes = [
    path('hide', [[0, HY - 5.6, 38], [0, HY - 6.4, 47], [0, HY - 6.2, 54.4]], 3.7, 2.3, { flat: 1.12 }),
    ell('hide', [0, HY - 5.4, 38.4], [4.9, 2.9, 3.6]),
    ell('maw', [0, HY - 4, 47], [3.1, 1.2, 8], { hard: true }),
    path('tongue', [[0, HY - 3.4, 41], [0, HY - 2.9, 47], [0, HY - 3, 52]], 1.15, 0.6, { hard: true, flat: 1.5 }),
    ...both((s) => [
      path('lip', [[s * 4.6, HY - 4, 38.6], [s * 4, HY - 4.5, 45], [s * 3, HY - 4.7, 51.4], [s * 1.6, HY - 4.6, 55.6]], 1, 0.8, { hard: true }),
      ...[0, 1, 2, 3, 4].map((i) => {
        const z = 53.8 - i * 2.5;
        const x = s * (LIP(z) - 2);
        return path('tooth', [[x, HY - 4.6, z], [x, HY - 2.6 + (i === 0 ? 1 : 0), z - 0.2]], 0.72, 0.24, { hard: true });
      }),
    ]),
    // A beard of webbed spines under the chin.
    ...fin([[53, 3.6], [49.4, 5.6], [45.4, 7.4], [41, 8]].map(([z, l]) => [[0, HY - 7.6, z], norm([0, -0.72, -0.7]), l]), { r: 0.75, dip: 0.26 }),
  ];
  return carveForm({
    K: 2, pivot: [0, HY - 3.4, 38], box: [-6.5, 6.5, HY - 15, HY, 32, 58], shapes, blend: 1.4, core: DARK, paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'web' || tag === 'spine') return finPaint(q);
      if (tag === 'tooth') return toneAt(TOOTH, 0.2 + q.shape.along(x, y, z));
      if (tag === 'tongue') return Math.abs(x) < 0.3 ? LIT[0] : LIT[1];
      if (tag === 'maw') return MAW[1];
      if (tag === 'lip') return frac(q.shape.along(x, y, z) * 12) < 0.2 ? SEA[1] : toneAt(PEARL, 0.44 + q.ny * 0.3);
      return hidePaint(q);
    },
  });
}

/* ------------------------------------------------------------ neck, body, wings, tail ------------------------------------------------------------ */

function neckForm() {
  const [a, b] = [[0, HY - 0.4, 34.6], [0, CY, 18]];
  const long = Math.hypot(a[1] - b[1], a[2] - b[2]);
  const crest = [0.86, 0.64, 0.42, 0.2, 0].map((t, i) => [[0, CY + 5.6 + t * 14, 15.4 + t * 15], norm([0, 0.66, -0.75]), [11, 13, 14.4, 15.2, 15.4][i]]);
  return carveForm({ K: 1.7, pivot: [0, CY, 18], box: [-10, 10, -2, 34, 2, 42], blend: 1, core: DARK, shapes: [trunk(a, b, 5.7, 7.4, -long), ...fin(crest, { r: 0.95, bare: 1 })], paint });
}

function segForm(i) {
  const [z0, z1, r0, r1] = SEGS[i];
  const at = (z) => lerp(r0, r1, (z0 - z) / (z0 - z1));
  const shapes = [trunk([0, CY, z0], [0, CY, z1], r0, r1, 18 - z0)];
  // The sail: three swept spines a segment, tall over the shoulders and dwindling down the tail, one web to the next.
  const tall = (z) => Math.max(5, 15.6 - (18 - z) * 0.078) * (0.92 + 0.16 * hash3(Math.round(z), 3, 1, 95));
  const row = [0.04, 0.37, 0.7, 1.03].map((t) => {
    const z = z0 - t * (z0 - z1);
    return [[0, CY + at(Math.max(z, z1)) * 0.84, z], norm([0, 0.74, -0.67]), tall(z)];
  });
  shapes.push(...fin(row, { r: Math.max(0.62, 0.98 - i * 0.04), bare: 1 }));
  // A lesser one hangs under the tail.
  if (i >= 5) shapes.push(...fin([0.1, 0.55, 1].map((t) => {
    const z = z0 - t * (z0 - z1);
    return [[0, CY - at(z) * 0.8, z], norm([0, -0.62, -0.78]), tall(z) * 0.62];
  }), { r: 0.6, bare: 1 }));
  const m = Math.max(r0, r1) + 2;
  return carveForm({ K: i < 7 ? 1.7 : 1.8, pivot: [0, CY, z0], box: [-m, m, CY - m - (i >= 5 ? 5 : 0), CY + m + 14, z1 - m - 10, z0 + m], blend: 1, core: DARK, shapes, paint });
}

/** Where a wing or a leg joins the body. */
const WING = (i, s) => [s * 5, CY + 2, (SEGS[i][0] + SEGS[i][1]) / 2 + 2];
const REACH = [0, 18, 14.4, 11.4, 8.8];
/** Where a wing bends, partway out along its spines. */
const WRIST = (i, s) => [s * (SEGS[i][2] * 0.78 + REACH[i] * 0.4), CY + 2.4 + REACH[i] * 0.09, WING(i, s)[2] - 1];
/** One wing in two pieces, from the body to the joint (`out` false) and from the joint to the tips; each runs a little past the joint. */
function wingForm(i, s, out) {
  const p = WING(i, s);
  const root = [s * SEGS[i][2] * 0.78, p[1] + 0.4, p[2]];
  const L = REACH[i];
  const w = WRIST(i, s);
  const ribs = [[1, 0.34, 0.34], [1, 0.26, -0.08], [0.9, 0.16, -0.5], [0.66, 0.06, -0.86], [0.36, -0.02, -1]].map((d, j) => [[root[0], root[1] - j * 0.2, root[2] - j * 0.9], norm([s * d[0], d[1], d[2]]), L * [0.92, 1, 0.94, 0.82, 0.66][j]]);
  const [from, to] = out ? [Math.abs(w[0]) - 0.7, 27] : [1, Math.abs(w[0]) + 0.7];
  const x = s > 0 ? [from, to] : [-to, -from];
  return carveForm({
    K: 1.5, pivot: out ? w : p, box: [...x, CY - 6, CY + 14, p[2] - 21, p[2] + 11], blend: 0.8, core: DARK,
    shapes: [...fin(ribs, { reach: 0.8, r: 0.95, dip: 0.2, thick: 0.46 }), ell('knuckle', root, [2.4, 2, 2.8], { hard: true })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'knuckle' ? hidePaint(q) : finPaint(q)),
  });
}

function flukeForm() {
  const z = SEGS[9][1] + 1;
  const ribs = [[0, 0.95, -0.42], [0, 0.72, -0.8], [0, 0.34, -1], [0, 0, -1], [0, -0.34, -1], [0, -0.72, -0.8], [0, -0.95, -0.42]].map((d, j) => [[0, CY - (j - 3) * 0.25, z], norm(d), [15, 18.4, 16, 13.4, 14, 14.4, 11][j]]);
  return carveForm({
    K: 1.6, pivot: [0, CY, z], box: [-3, 3, CY - 16, CY + 19, z - 20, z + 4], blend: 0.8, core: DARK,
    shapes: [...fin(ribs, { reach: 0.84, r: 0.85, dip: 0.2 }), ell('knuckle', [0, CY, z], [1.8, 1.9, 2.4], { hard: true })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'knuckle' ? hidePaint(q) : finPaint(q)),
  });
}

const LIMBS = { FL: [1, 0], FR: [-1, 0], BL: [1, 4], BR: [-1, 4] };
function limbForm([s, seg]) {
  const z = SEGS[seg][1] + 4;
  const palm = [s * 11.4, CY - 7.4, z + 3.4];
  const toes = [[0.95, -0.2, 0.36], [0.6, -0.24, 0.8], [0.12, -0.26, 1], [-0.36, -0.24, 0.86]].map((d) => [palm, norm([s * d[0], d[1], d[2]]), 6.4]);
  const x = s > 0 ? [2, 20] : [-20, -2];
  return carveForm({
    K: 1.6, pivot: [s * 5, CY - 2, z], box: [...x, CY - 12, CY + 2, z - 6, z + 13], blend: 1.4, core: DARK,
    shapes: [
      path('hide', [[s * 5, CY - 2, z], [s * 9, CY - 4.4, z - 1], palm], 3.1, 1.7), ell('hide', palm, [2.3, 1.4, 2.5]),
      path('horn', [[s * 8.6, CY - 3.4, z - 1.6], [s * 11, CY - 1.6, z - 4], [s * 12, CY - 0.4, z - 5.6]], 1, 0.3, { hard: true }),
      ...toes.slice(1).map((t, i) => web('web', palm, add(palm, toes[i][1], 4.6), palm, add(palm, t[1], 4.6), 0.4, { dip: 0.22 })),
      ...toes.map(([p, d]) => path('claw', [add(p, d, 1), add(p, d, 4.4), add([p[0], p[1] - 1, p[2]], d, 6.6)], 0.95, 0.28, { hard: true })),
    ],
    paint: (q) => (q.tag === 'hide' ? (q.d > 0 ? 0 : hidePaint(q)) : q.tag === 'horn' ? (q.d > 0 ? 0 : hornPaint(q, 5)) : paint(q)),
  });
}

const SPEC = [
  { id: 's0', parent: null, pivot: [0, CY, SEGS[0][0]], make: () => segForm(0) },
  { id: 'neck', parent: 's0', pivot: [0, CY, 18], make: neckForm },
  { id: 'head', parent: 'neck', pivot: [0, HY, 34], make: headForm },
  { id: 'jaw', parent: 'head', pivot: [0, HY - 3.4, 38], make: jawForm },
  ...SEGS.slice(1).map(([z0], i) => ({ id: `s${i + 1}`, parent: `s${i}`, pivot: [0, CY, z0], make: () => segForm(i + 1) })),
  ...[1, 2, 3, 4].flatMap((i) => [1, -1].map((s) => ({ id: `w${i}${s > 0 ? 'L' : 'R'}`, parent: `s${i}`, pivot: WING(i, s), make: () => wingForm(i, s, false) }))),
  ...[1, 2, 3, 4].flatMap((i) => [1, -1].map((s) => ({ id: `t${i}${s > 0 ? 'L' : 'R'}`, parent: `w${i}${s > 0 ? 'L' : 'R'}`, pivot: WRIST(i, s), make: () => wingForm(i, s, true) }))),
  { id: 'fluke', parent: 's9', pivot: [0, CY, SEGS[9][1] + 1], make: flukeForm },
  ...Object.entries(LIMBS).map(([id, L]) => ({ id, parent: `s${L[1]}`, pivot: [L[0] * 5, CY - 2, SEGS[L[1]][1] + 4], make: () => limbForm(L) })),
];

/** His lightning is drawn in its own colour: the screen's tone curve would bleach the blue out of it. */
const boltMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

let kind = null;
export function buildGrandiose() {
  if (!kind) kind = formKind(SPEC, GRAND_S);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat, boltMat);
  const parts = {
    neck: g.neck,
    head: g.head,
    jaw: g.jaw,
    body: g.s0,
    segs: SEGS.map((_, i) => g[`s${i}`]),
    wings: [1, 2, 3, 4].map((i) => [g[`w${i}L`], g[`w${i}R`]]),
    wingJoints: [1, 2, 3, 4].map((i) => [[g[`t${i}L`]], [g[`t${i}R`]]]),
    fluke: g.fluke,
    legs: [g.FL, g.FR, g.BL, g.BR],
  };
  return { root, mat, parts, tris: kind.tris };
}
