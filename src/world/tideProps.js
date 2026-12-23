import { VoxelModel, clamp, hash3 } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { GLOW } from '../entities/piratePaint.js';
import { both, carveForm, ell, hoop, path, slab, toneAt, vnoise as grain } from '../entities/giantForm.js';
import { cast, castVoxels } from './denStone.js';

/**
 * What the people of the lagoon built under Mirrormere for the dragon they feared, as voxel models: the drowned temple
 * that the Drowned Grotto (src/world/tideDen.js) is dressed with. Sea-dragons of pale stone, columns, lamps, stones cut
 * with the tide's own sign, a fallen king, and what Grandiose has been paid over the years. Shaped by seed alone.
 */

const lit = (c) => c | GLOW;
const frac = (v) => v - Math.floor(v);

/** Pale stone the sea has had for a thousand years, dark to light; bronze gone green; the gold that never does. */
const STONE = [0x24363c, 0x3a5258, 0x567076, 0x779094, 0x9fb4b2, 0xc8d4cb, 0xe6ebdf];
const BRONZE = [0x173630, 0x245248, 0x3a7a6a, 0x5aa48e, 0x90ceb4];
const GOLD = [0x5a3c10, 0x8a6218, 0xba8a26, 0xe2b440, 0xffe08a];
const WEED = [0x1a3826, 0x2a5634, 0x44783e];
const BARNACLE = [0x9a967f, 0xc4bfa8, 0xdedac4];
const LAMP = [0x22a6d8, 0x6fe2ff, 0xdcfbff].map(lit);
const EYE = lit(0x7ffcff);

/** Carved stone: lit from above, dark in the cuts, blotched, with the tide's crust on whatever stands under `line`. */
function worn(q, seed, more = 0, line = -1e9) {
  const n = grain(q.x * 0.24, q.y * 0.24, q.z * 0.24, seed);
  const low = q.y - line + (grain(q.x * 0.3, 3, q.z * 0.3, seed + 1) - 0.5) * 7;
  if (low < 0) {
    const c = hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), seed + 2);
    if (c > 0.66) return WEED[Math.floor(c * 50) % 3];
    if (low > -4 && c < 0.24) return BARNACLE[Math.floor(c * 90) % 3];
  }
  return toneAt(STONE, 0.44 + q.ny * 0.22 + q.nz * 0.05 - q.crease * 0.26 + (n - 0.5) * 0.34 + more);
}
const bronze = (q, more = 0) => toneAt(BRONZE, 0.42 + q.ny * 0.3 + more - q.crease * 0.2 + (grain(q.x * 0.5, q.y * 0.5, q.z * 0.5, 31) - 0.5) * 0.5);

/** Scales cut into a serpent's hide: rows down its length (`t`), each scale lit at its lip and cut deep at its root. */
function scaleCut(q, t, rows, round) {
  const a = Math.atan2(q.nz, q.nx) * round;
  const r = t * rows;
  const f = frac(r + (Math.floor(a) & 1) * 0.5);
  const u = Math.abs(frac(a) - 0.5) * 2;
  return f < 0.16 + u * u * 0.26 ? -0.28 : f > 0.8 ? 0.14 : 0;
}

/* ------------------------------------------------------------ the sea-dragons ------------------------------------------------------------ */

/** A sea-dragon's head in stone, its throat at `p`, its muzzle toward `f` (a unit vector in x and y; the head is upright to z). */
function dragonHead(p, f, k, gape) {
  const at = (along, up, side = 0) => [p[0] + (f[0] * along - f[1] * up * Math.sign(f[0] || 1)) * k, p[1] + (f[1] * along + Math.abs(f[0]) * up) * k, p[2] + side * k];
  const out = [
    ell('skull', at(5, 1.6), 5.2 * k),
    path('snout', [at(7, 1.8), at(13, 1), at(18, 0.2)], 3.7 * k, 2.3 * k),
    path('jaw', [at(4, -2.6), at(10, -4.4 - gape * 0.5), at(15.4, -4.4 - gape)], 2.7 * k, 1.5 * k),
    ell('snout', at(18.4, 1.6), 1.7 * k),
  ];
  for (const s of [-1, 1]) {
    out.push(path('brow', [at(5.6, 5.6, s * 2.4), at(11, 3.8, s * 2.8)], 1.3 * k, 0.7 * k, { hard: true }));
    out.push(ell('eye', at(8.6, 3.3, s * 3.3), 1.25 * k, { hard: true }));
    out.push(path('horn', [at(3.6, 4.6, s * 2.6), at(-3, 9, s * 4), at(-11, 10.6, s * 5)], 1.5 * k, 0.45 * k, { hard: true }));
    // The frill behind the jaw: spines with the web cut between them.
    for (const [a, len] of [[2.2, 13], [0.7, 12], [-0.9, 10]]) out.push(path('fin', [at(2, a, s * 3.8), at(2 - len * 0.62, a * 2.6 + 1, s * (4 + len * 0.62))], 1.05 * k, 0.5 * k, { hard: true, flat: 0.8 }));
    for (let i = 0; i < 4; i++) out.push(path('tooth', [at(8.4 + i * 2.9, -1.1, s * (3 - i * 0.42)), at(8.6 + i * 2.9, -3.7 + i * 0.3, s * (2.8 - i * 0.42))], 0.7 * k, 0.24 * k, { hard: true }));
  }
  return out;
}
const HEAD_TAGS = { eye: () => EYE, tooth: () => STONE[6], horn: (q, s) => toneAt(STONE, 0.42 + q.ny * 0.2 + (frac(q.shape.along(q.x, q.y, q.z) * 9) < 0.3 ? -0.2 : 0.14) + s * 0), fin: (q) => toneAt(BRONZE, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.6 + q.ny * 0.16) };

/**
 * Two stone sea-dragons rising from the water on either side of the way, their necks meeting over it, one great pearl
 * held alight between their jaws. `half` is how far each stands from the middle, in metres. It spans along x.
 */
export function buildDragonArch(half, seed = 1) {
  const u = 0.125;
  const U = half / u;
  const line = 11;
  const spine = (s) => [[s * U, -14, 0], [s * (U + 3.4), 14, 0], [s * (U * 0.98), 42, 0], [s * (U * 0.72), 62, 0], [s * (U * 0.42), 71, 0], [s * 21, 68, 0]];
  const shapes = both((s) => {
    const neck = path('neck', spine(s), 6.6, 4);
    neck.s = s;
    const fins = [];
    for (let k = 0; k < 9; k++) {
      // A crest of blades up the outside of the neck.
      const t = 0.24 + k * 0.078;
      const P = pointOn(spine(s), t);
      const Q = pointOn(spine(s), t + 0.03);
      const d = [Q[0] - P[0], Q[1] - P[1]];
      const l = Math.hypot(...d) || 1;
      const n = [(d[1] / l) * s, (-d[0] / l) * s];
      const r = 6.6 - 2.6 * t;
      fins.push(path('crest', [[P[0] + n[0] * (r - 1.6), P[1] + n[1] * (r - 1.6), 0], [P[0] + n[0] * (r + 6 - k * 0.28) - (d[0] / l) * 4, P[1] + n[1] * (r + 6 - k * 0.28) - (d[1] / l) * 4, 0]], 1.5, 0.5, { hard: true }));
    }
    return [neck, ...fins, ...dragonHead([s * 21, 68, 0], [-s * 0.94, -0.34], 0.98, 2.2)];
  });
  const pearl = [0, 56.5, 0];
  shapes.push(ell('pearl', pearl, 4.5, { hard: true }));
  const form = carveForm({
    K: 0.9, box: [-(U + 18), U + 18, -9, 88, -17, 17], shapes, blend: 2.2, core: STONE[1],
    paint(q) {
      if (q.tag === 'pearl') return LAMP[q.ny > 0.3 ? 2 : q.ny > -0.4 ? 1 : 0];
      const own = HEAD_TAGS[q.tag];
      if (own) return own(q, seed);
      if (q.tag === 'crest') return toneAt(BRONZE, 0.24 + q.shape.along(q.x, q.y, q.z) * 0.7);
      if (q.tag === 'neck') {
        const t = q.shape.along(q.x, q.y, q.z);
        const inside = -q.nx * q.shape.s;
        // Banded plates down the throat, scales everywhere else.
        if (inside > 0.72) return worn(q, seed, frac(t * 34) < 0.24 ? -0.24 : 0.12, line);
        return worn(q, seed, scaleCut(q, t, 30, 1.6), line);
      }
      return worn(q, seed, frac((q.x + q.y) * 0.3) < 0.12 ? -0.14 : 0);
    },
  });
  return cast(form, u);
}

/** The point a part `t` of the way along a line of points, by length. */
function pointOn(pts, t) {
  const len = [];
  let all = 0;
  for (let i = 1; i < pts.length; i++) {
    len.push(Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
    all += len[i - 1];
  }
  let left = clamp(t, 0, 1) * all;
  for (let i = 1; i < pts.length; i++) {
    if (left <= len[i - 1] || i === pts.length - 1) return pts[i].map((v, k) => pts[i - 1][k] + (v - pts[i - 1][k]) * (left / len[i - 1]));
    left -= len[i - 1];
  }
  return pts[0];
}

/** Where the water leaves the mouth of the spout below: metres up from its foot and out from the wall. */
export const SPOUT = { y: 4.05, z: 3.2 };
/** A great stone dragon's head set in the cave's wall, jaws wide, for the lake above to pour through. Its back is to -z. */
export function buildDragonSpout(seed = 1) {
  const u = 0.15;
  const shapes = [
    path('neck', [[0, 30, -8], [0, 34, 2], [0, 34, 8]], 12.5, 9),
    ell('skull', [0, 36, 9], [8.6, 7.6, 9]),
    path('snout', [[0, 36, 13], [0, 34.4, 22], [0, 33, 28]], 6.6, 4),
    ell('snout', [0, 35, 28], [3.4, 2.7, 2.8]),
    path('jaw', [[0, 28.5, 8], [0, 23.4, 16], [0, 21.6, 23]], 5.2, 3),
    ell('throat', [0, 28.4, 16], [4.4, 3.4, 9]),
  ];
  // The ring of stone it is set in, cut with waves.
  shapes.push(hoop('ring', [0, 31, -3], 19, 3.4, 'z'));
  for (const s of [-1, 1]) {
    shapes.push(path('brow', [[s * 4.4, 43, 9], [s * 5.2, 40, 18]], 2.3, 1.2, { hard: true }));
    shapes.push(ell('eye', [s * 6.4, 38.6, 14.6], [1.7, 1.8, 2.2], { hard: true }));
    shapes.push(path('horn', [[s * 5, 42, 5], [s * 10, 51, -1], [s * 13, 58, -4]], 2.7, 0.7, { hard: true }));
    shapes.push(path('horn', [[s * 7, 39, 4], [s * 14, 42, -1], [s * 20, 47, -4]], 1.9, 0.6, { hard: true }));
    for (const [y0, dx, dy] of [[36, 17, 5], [32, 19, -1], [27, 17, -8], [23, 12, -13]]) shapes.push(path('fin', [[s * 7, y0, 5], [s * (7 + dx), y0 + dy, -2]], 1.9, 0.8, { hard: true, flat: 0.8 }));
    for (let i = 0; i < 5; i++) {
      shapes.push(path('tooth', [[s * (5.2 - i * 0.55), 31.4 - i * 0.2, 14 + i * 3.1], [s * (4.9 - i * 0.55), 27.4 + (i % 2), 14.4 + i * 3.1]], 1.05, 0.34, { hard: true }));
      if (i < 4) shapes.push(path('tooth', [[s * (4 - i * 0.4), 24.6 - i * 0.7, 13 + i * 2.8], [s * (3.9 - i * 0.4), 28 - i * 0.7, 13.4 + i * 2.8]], 0.85, 0.3, { hard: true }));
    }
  }
  for (let i = 0; i < 4; i++) shapes.push(path('fin', [[0, 43 - i * 1.6, 5 + i * 4.4], [0, 50 - i * 3, i * 4.2 - 1]], 1.6, 0.6, { hard: true }));
  const form = carveForm({
    K: 0.95, box: [-28, 28, 6, 62, -8, 33], shapes, blend: 2.4, core: STONE[1],
    paint(q) {
      if (q.tag === 'ring') {
        const a = Math.atan2(q.y - 31, q.x) * 6.5;
        const wave = Math.sin(a * 2) * 1.5;
        return worn(q, seed, Math.abs(Math.hypot(q.x, q.y - 31) - 19 - wave) < 0.7 && q.nz > 0.4 ? -0.34 : 0.05, 20);
      }
      if (q.tag === 'throat') return 0x0c1a20;
      const own = HEAD_TAGS[q.tag];
      if (own) return own(q, seed);
      const cut = frac(q.z * 0.36 + (Math.floor(Math.atan2(q.y - 34, q.x) * 3.4) & 1) * 0.5);
      return worn(q, seed, q.tag === 'jaw' || q.tag === 'snout' ? (cut < 0.16 ? -0.14 : 0.02) : cut < 0.2 ? -0.28 : cut > 0.8 ? 0.12 : 0, 25);
    },
  });
  return cast(form, u);
}

/* ------------------------------------------------------------ what stands along the way ------------------------------------------------------------ */

/** A lamp for the trail: a bronze sea-serpent wound up a post, a blue light caged in its jaws. */
export function buildSerpentLamp(seed = 1) {
  const coil = [];
  for (let k = 0; k <= 26; k++) {
    const a = k * 0.52 + seed;
    const r = 3.1 - k * 0.03;
    coil.push([Math.cos(a) * r, 2 + k * 1.02, Math.sin(a) * r]);
  }
  const top = coil.at(-1);
  const form = carveForm({
    K: 1.25, box: [-7, 7, -1, 43, -7, 7], blend: 0.5, core: BRONZE[0],
    shapes: [
      slab('foot', [0, 1, 0], [4.6, 1.6, 4.6], 0.8), slab('foot', [0, 3, 0], [3.4, 1, 3.4], 0.6),
      path('post', [[0, 3, 0], [0, 30, 0]], 1.5, 1.2, { hard: true }),
      path('snake', [...coil, [top[0] * 0.6, 30.6, top[2] * 0.6]], 1.25, 0.8, { hard: true }),
      slab('foot', [0, 30.6, 0], [3.2, 0.7, 3.2], 0.4), slab('foot', [0, 39.6, 0], [3, 0.7, 3], 0.4),
      ell('flame', [0, 35, 0], [2.3, 3.4, 2.3], { hard: true }),
      ...[0, 1, 2, 3].map((k) => path('rib', [[Math.cos(k * 1.571 + 0.785) * 3.3, 31, Math.sin(k * 1.571 + 0.785) * 3.3], [Math.cos(k * 1.571 + 0.785) * 3.3, 39.4, Math.sin(k * 1.571 + 0.785) * 3.3]], 0.62, 0.62, { hard: true })),
      path('rib', [[0, 40, 0], [0, 42.4, 0]], 1.5, 0.3, { hard: true }),
    ],
    paint(q) {
      if (q.tag === 'flame') return LAMP[q.ny > 0.2 ? 2 : 1];
      if (q.tag === 'snake') return bronze(q, frac(q.shape.along(q.x, q.y, q.z) * 40) < 0.3 ? -0.2 : 0.26);
      if (q.tag === 'post') return toneAt(STONE, 0.4 + q.nz * 0.2);
      if (q.tag === 'foot' && q.y < 6) return worn(q, 5, 0, 2);
      return bronze(q);
    },
  });
  return cast(form, 0.098);
}

/** One stone of the trail's kerb, a metre long, a running wave cut in its outer face (+z). `seed` 3 and 4 have lost a piece. */
export function buildKerb(seed) {
  const L = 11;
  const M = new VoxelModel(L, 7, 5);
  for (let x = 0; x < L; x++) for (let y = 0; y < 7; y++) for (let z = 0; z < 5; z++) {
    if (seed > 2 && hash3(x >> 2, y >> 2, z >> 1, seed) > 0.62 && y > 2) continue;
    if (y === 6 && (z === 4 || z === 0)) continue;
    if ((x === 0 || x === L - 1) && y > 1) continue;
    const wave = z === 4 && Math.abs(y - 3 - Math.sin((x / L) * 6.283 + (y > 3 ? 0.7 : 0)) * 1.4) < 0.7;
    const n = vnoise(x * 0.4 + seed * 7, y * 0.5 + z * 0.4, seed);
    M.set(x, y, z, wave ? STONE[1] : n > 0.74 && y > 4 ? WEED[2] : toneAt(STONE, 0.36 + n * 0.3 + (y > 4 ? 0.14 : 0)));
  }
  return castVoxels(M, 0.095, L / 2, 0, 2.5);
}

/** A fluted column of the drowned temple. Whole ones carry a capital of shells; `broken` ones end where they snapped. */
export function buildTideColumn(seed, tall = 52, broken = false) {
  const S = 26;
  const M = new VoxelModel(S, tall + 14, S);
  const c0 = S / 2;
  const disc = (y, r, tone, flute = false) => {
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c0;
      const dz = z + 0.5 - c0;
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      const groove = flute && Math.cos(a * 12) < -0.25;
      if (d > r - (groove ? 0.9 : 0) || d < r - 3.4) continue;
      const n = grain(x * 0.22, y * 0.16, z * 0.22, seed);
      const low = 21 + n * 10 - y;
      const c = hash3(x, y, z, seed);
      if (low > 0 && c > 0.72) M.set(x, y, z, WEED[Math.floor(c * 70) % 3]);
      else if (low > -5 && low < 7 && c < 0.2) M.set(x, y, z, BARNACLE[Math.floor(c * 90) % 3]);
      else M.set(x, y, z, toneAt(STONE, tone + (n - 0.5) * 0.3 - (groove ? 0.2 : 0) + (dz / r) * 0.06));
    }
  };
  for (let y = 0; y < 4; y++) disc(y, 11.6, 0.42);
  for (let y = 4; y < 7; y++) disc(y, 10 + (y === 5 ? 0.8 : 0), 0.5);
  for (let y = 7; y < tall; y++) {
    if (broken) {
      const cut = tall - 7 + vnoise(y * 0.1, 2, seed) * 3;
      if (y > cut) {
        for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) if (Math.hypot(x + 0.5 - c0, z + 0.5 - c0) < 7.8 && vnoise(x * 0.24, z * 0.24, seed + 9) * 9 > y - cut) M.set(x, y, z, toneAt(STONE, 0.6 + vnoise(x * 0.5, z * 0.5, seed) * 0.2));
        continue;
      }
    }
    disc(y, 8.7 - ((y - 7) / tall) * 0.9, (y - 7) % 15 === 0 ? 0.18 : 0.52, true);
  }
  if (!broken) {
    for (let y = 0; y < 10; y++) {
      // Shells opening out under the slab.
      for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
        const dx = x + 0.5 - c0;
        const dz = z + 0.5 - c0;
        const a = Math.atan2(dz, dx);
        const lobe = Math.abs(Math.cos(a * 4));
        const r = 7.8 + (y / 10) ** 1.6 * 4.2 * (0.72 + lobe * 0.4);
        const d = Math.hypot(dx, dz);
        if (d > r || d < r - 3) continue;
        M.set(x, tall + y, z, toneAt(STONE, 0.44 + (Math.cos(a * 32) > 0 ? 0.16 : -0.1) + y * 0.02));
      }
    }
    for (let y = 10; y < 14; y++) for (let z = 1; z < S - 1; z++) for (let x = 1; x < S - 1; x++) {
      if (y === 10 && (x < 2 || z < 2 || x > S - 3 || z > S - 3)) continue;
      M.set(x, tall + y, z, toneAt(STONE, y === 12 ? 0.3 : 0.62 + vnoise(x * 0.3, z * 0.3, seed) * 0.16));
    }
  }
  return castVoxels(M, 0.125, c0, 1, c0);
}

/** Drums of a column that fell, lying in a row where they rolled, the last with its shells to the sky. */
export function buildFallenColumn(seed) {
  const L = 62;
  const M = new VoxelModel(L, 22, 26);
  for (let k = 0; k < 3; k++) {
    const x0 = 2 + k * 20;
    const cy = 7.6;
    const cz = 13 + (hash3(k, 1, 1, seed) - 0.5) * 6;
    const spin = hash3(k, 2, 1, seed) * 3;
    for (let x = x0; x < x0 + 17; x++) for (let y = 0; y < 22; y++) for (let z = 0; z < 26; z++) {
      const dy = y + 0.5 - cy;
      const dz = z + 0.5 - cz;
      const a = Math.atan2(dy, dz) + spin;
      const flare = k === 2 ? Math.max(0, x - x0 - 8) * 0.42 : 0;
      const groove = Math.cos(a * (k === 2 && flare > 0 ? 9 : 12)) < -0.25 ? 0.9 : 0;
      const d = Math.hypot(dy, dz);
      if (d > 7.8 + flare - groove) continue;
      if ((x === x0 || x === x0 + 16) && hash3(y >> 1, z >> 1, k, seed) > 0.6) continue;
      const n = grain(x * 0.2, y * 0.24, z * 0.24, seed);
      const top = dy > 4.6 && n > 0.56;
      M.set(x, y, z, top ? WEED[1 + (hash3(x, y, z, seed) > 0.5 ? 1 : 0)] : toneAt(STONE, 0.42 + (dy / 9) * 0.16 + (n - 0.5) * 0.3 - (groove ? 0.18 : 0)));
    }
  }
  return castVoxels(M, 0.125, L / 2, 2, 13);
}

/** A tide-stone: a tall slab cut with the sign of the lagoon, a wave that turns in on itself, alight in its grooves. */
export function buildTideStone(seed) {
  const Wd = 22;
  const H = 40;
  const T = 9;
  const M = new VoxelModel(Wd, H, T);
  const c0 = Wd / 2;
  const sign = (x, y) => {
    const dx = x + 0.5 - c0;
    const dy = y - 24;
    const r = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx) * (seed % 2 ? 1 : -1);
    if (r < 7.6) return Math.abs(frac(r / 3.2 - a / 6.283 + 10) - 0.5) < 0.16;
    if (y > 5 && y < 13) return Math.abs(((y - 5) % 4) - 1.4 - Math.sin(x * 0.72 + seed) * 1.1) < 0.6 && Math.abs(dx) < 8;
    return false;
  };
  for (let y = 0; y < H; y++) for (let z = 0; z < T; z++) for (let x = 0; x < Wd; x++) {
    const t = y / H;
    const hw = 10.4 - t * 2 - Math.max(0, t - 0.8) ** 1.4 * 40 + (hash3(y >> 2, 1, 1, seed) - 0.5);
    if (Math.abs(x + 0.5 - c0) > hw) continue;
    const front = z >= T - 2;
    if (z === T - 1 && (Math.abs(x + 0.5 - c0) > hw - 1.4 || y > H - 4)) continue;
    if (front && sign(x, y)) {
      if (z === T - 2) M.set(x, y, z, (LAMP[hash3(x, y, 1, seed) > 0.7 ? 1 : 0]) & 0xffffff, true);
      continue;
    }
    const n = grain(x * 0.24, y * 0.2, z * 0.3, seed);
    const c = hash3(x, y, z, seed);
    if (y < 9 + n * 8 && c > 0.7) M.set(x, y, z, WEED[Math.floor(c * 50) % 3]);
    else M.set(x, y, z, toneAt(STONE, 0.34 + n * 0.34 + t * 0.12 + (z === T - 1 ? 0.06 : 0)));
  }
  return castVoxels(M, 0.13, c0, 1, T / 2);
}

/* ------------------------------------------------------------ the fallen king ------------------------------------------------------------ */

/** The head of a colossus, crowned and bearded, lying where it came down, the water to its cheek. It looks to +z. */
export function buildFallenKing(seed = 1) {
  const shapes = [
    ell('face', [0, 17, 0], [10, 13, 10.4]),
    path('nose', [[0, 21, 9], [0, 15.6, 12.6]], 1.5, 2.3),
    path('brow', [[-7, 22.4, 7.4], [0, 21.6, 10.2], [7, 22.4, 7.4]], 1.9, 1.9),
    path('lip', [[-3.4, 11.4, 9.6], [0, 12, 11], [3.4, 11.4, 9.6]], 1, 1),
    hoop('crown', [0, 27.6, -0.4], 9.4, 2, 'y', { h: 1.3 }),
  ];
  for (const s of [-1, 1]) {
    shapes.push(ell('cheek', [s * 5, 15.4, 7], [3.6, 3.4, 3.6]), ell('eye', [s * 4, 19, 8.8], [2.4, 1.7, 1.6], { hard: true }), ell('ear', [s * 10, 17.4, 0], [1.6, 3.4, 2.4]));
  }
  // The beard: locks like running water, each its own curl.
  for (let k = -4; k <= 4; k++) {
    const x = k * 2.2;
    const b = path('beard', [[x, 12 - Math.abs(k) * -0.7, 8.6 - Math.abs(k) * 0.9], [x * 1.16, 4, 10 - Math.abs(k) * 0.9], [x * 1.1 + 1.4, -5 + Math.abs(k) * 0.8, 8.4 - Math.abs(k)]], 2.1, 0.9, { hard: true });
    b.k = k;
    shapes.push(b);
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * 6.283;
    shapes.push(path('point', [[Math.sin(a) * 9.4, 28, Math.cos(a) * 9.4 - 0.4], [Math.sin(a) * 10.6, k % 2 ? 33 : 36.5, Math.cos(a) * 10.6 - 0.4]], 1.5, 0.5, { hard: true }));
  }
  const form = carveForm({
    K: 1, box: [-15, 15, -7, 38, -13, 17], shapes, blend: 1.6, core: STONE[1],
    paint(q) {
      // A crack from crown to jaw, and the weed the water has hung on him.
      const crack = Math.abs(q.x - 3 - Math.sin(q.y * 0.5) * 1.6 - Math.sin(q.y * 1.7) * 0.6) < 0.55 && q.z > 0 && q.y > 6;
      if (crack) return STONE[0];
      if (q.tag === 'eye') return q.crease > 0.3 ? STONE[0] : worn(q, seed, 0.1);
      if (q.tag === 'beard') return worn(q, seed, frac(q.shape.along(q.x, q.y, q.z) * 3 + q.x * 0.4) < 0.2 ? -0.2 : 0.02, 6);
      if (q.tag === 'crown' || q.tag === 'point') return grain(q.x * 0.3, q.y * 0.3, q.z * 0.3, 77) > 0.6 ? toneAt(GOLD, 0.4 + q.ny * 0.4) : bronze(q, 0.1);
      return worn(q, seed, 0, 6);
    },
  });
  return cast(form, 0.15);
}

/** His hand, still up out of the water, still holding the trident. */
export function buildKingsTrident(seed = 1) {
  const shaft = (y) => [Math.sin(y * 0.01) * 2, y, 0];
  const shapes = [
    path('arm', [[0, -8, -1], [0.6, 8, 0.4], [0, 17, 2]], 6, 4.2),
    hoop('cuff', [0.2, 13.6, 1.4], 4.8, 1.3, 'y', { h: 1.4 }),
    ell('fist', [0, 22, 1.6], [5, 4.8, 4.4]),
    path('shaft', [shaft(-10), shaft(30), shaft(61)], 1.3, 1.2, { hard: true }),
    path('bar', [[-8.4, 60, 0], [0, 57, 0], [8.4, 60, 0]], 1.5, 1.5, { hard: true }),
  ];
  for (let k = 0; k < 4; k++) shapes.push(path('finger', [[-4.4, 25 - k * 2.4, 2.4], [-1, 25.2 - k * 2.4, 6.6], [4.2, 24.8 - k * 2.4, 4.4]], 1.6, 1.35, { hard: true }));
  shapes.push(path('finger', [[4.4, 21, 1], [3.8, 26, 4], [0, 27.4, 5.2]], 1.7, 1.4, { hard: true }));
  for (const [x, top] of [[-8.4, 74], [0, 80], [8.4, 74]]) {
    shapes.push(path('prong', [[x, 59, 0], [x, top - 5, 0]], 1.3, 1.15, { hard: true }), path('prong', [[x, top - 7, 0], [x, top, 0]], 2.4, 0.3, { hard: true }));
  }
  const form = carveForm({
    K: 1, box: [-13, 13, -8, 82, -8, 10], shapes, blend: 1.6, core: STONE[1],
    paint(q) {
      if (q.tag === 'prong' || q.tag === 'bar') return q.y > 72 && q.d > -0.6 && q.ny > 0.2 ? GOLD[4] : toneAt(GOLD, 0.44 + q.ny * 0.3 + (grain(q.x * 0.5, q.y * 0.5, q.z, 9) - 0.5) * 0.4);
      if (q.tag === 'shaft') return bronze(q, frac(q.y * 0.16) < 0.14 ? 0.4 : 0);
      if (q.tag === 'cuff') return bronze(q, 0.12);
      return worn(q, seed, 0, 5);
    },
  });
  return cast(form, 0.115);
}

/* ------------------------------------------------------------ what he keeps ------------------------------------------------------------ */

/** The Tide's Heart: a scallop as wide as a ship's sail standing at the back of the pool, and in it the great pearl the lagoon rises and falls by. Its back is to -z. */
export function buildTideHeart() {
  const Wd = 92;
  const H = 66;
  const T = 24;
  const M = new VoxelModel(Wd, H, T);
  const c0 = Wd / 2;
  const NACRE = [0x5a6a88, 0x8c9cc0, 0xb8c4dc, 0xdcd8ec, 0xf6eef4];
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    const dx = x + 0.5 - c0;
    const dy = y - 2;
    const r = Math.hypot(dx, dy) / 60;
    const a = Math.atan2(dx, dy + 3);
    const flute = Math.cos(a * 13);
    const rim = (0.9 + flute * 0.045) * (1 - Math.max(0, Math.abs(a) - 1.05) * 0.5);
    if (r > rim || Math.abs(a) > 1.42) continue;
    const bowl = 3 + (r / rim) ** 1.6 * 11 + flute * (0.6 + r * 1.3);
    const ring = frac(r * 11 + flute * 0.1) < 0.14;
    for (let k = 0; k < 3; k++) {
      const face = k === 2;
      const edge = r > rim - 0.045;
      const sheen = 0.42 + flute * 0.24 + r * 0.22 + (vnoise(x * 0.1, y * 0.1, 7) - 0.5) * 0.3 - (ring ? 0.2 : 0);
      M.set(x, y, bowl + k, !face ? toneAt(STONE, 0.4 + flute * 0.2) : edge ? GOLD[flute > 0 ? 4 : 3] : toneAt(NACRE, sheen));
    }
  }
  // The rock it is rooted in, and the coral that has climbed it.
  for (let x = 0; x < Wd; x++) for (let z = 0; z < T; z++) {
    const top = 5 + vnoise(x * 0.14, z * 0.16, 5) * 6 - (Math.abs(x - c0) / c0) ** 3 * 7 - Math.max(0, z - 14) * 0.7;
    for (let y = 0; y < top; y++) M.set(x, y, z, y > top - 1.4 && vnoise(x * 0.3, z * 0.3, 6) > 0.6 ? WEED[2] : toneAt(STONE, 0.16 + vnoise(x * 0.2 + y * 0.3, z * 0.2, 8) * 0.34));
  }
  const shell = castVoxels(M, 0.135, c0, 0, 4);
  const pearl = carveForm({
    K: 1.1, box: [-13, 13, -13, 13, -13, 13], blend: 0.5, core: 0x6fe2ff | GLOW,
    shapes: [ell('pearl', [0, 0, 0], 11, { hard: true })],
    paint: (q) => {
      const v = q.ny * 0.5 + 0.5 + (grain(q.x * 0.16, q.y * 0.16, q.z * 0.16, 3) - 0.5) * 0.7;
      return lit(v > 0.86 ? 0xffffff : v > 0.6 ? 0xd6f6ff : v > 0.34 ? 0x9fe6ff : 0x5cc4f0);
    },
  });
  for (const p of cast({ ...pearl, oy: pearl.oy - 15 * pearl.res, oz: pearl.oz - 12 * pearl.res }, 0.15)) shell.push(p);
  return shell;
}

/** A heap of what the lagoon's people sank here to be left alone: coin, cups, crowns, chests burst open, pearls. */
export function buildSunkenHoard(seed) {
  const S = 44;
  const M = new VoxelModel(S, 24, S);
  const top = (x, z) => (1 - (Math.hypot(x - 22, z - 22) / 21) ** 1.5) * (9 + (seed % 2) * 2) + (vnoise(x * 0.3, z * 0.3, seed) - 0.5) * 3;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const h = top(x, z);
    for (let y = Math.max(0, Math.floor(h) - 3); y < h; y++) {
      const n = hash3(x >> 1, y, z >> 1, seed);
      M.set(x, y, z, n > 0.97 ? 0x3ad0b0 : n > 0.94 ? 0xc8324a : toneAt(GOLD, 0.3 + n * 0.62));
    }
  }
  const put = (a, r) => [22 + Math.cos(a) * r, 22 + Math.sin(a) * r];
  // Two chests, one burst.
  for (const [a, r] of [[0.7, 9], [3.5, 11]]) {
    const [cx, cz] = put(a + seed, r);
    const y0 = Math.max(0, Math.floor(top(cx, cz)) - 1);
    M.box(Math.floor(cx) - 5, y0, Math.floor(cz) - 3, Math.floor(cx) + 6, y0 + 6, Math.floor(cz) + 4, (x, y, z) => ((x - Math.floor(cx) + 5) % 5 === 0 || y === y0 + 5 ? BRONZE[2 + ((x + z) & 1)] : toneAt([0x3a2718, 0x5a3c22, 0x7a5432], 0.2 + hash3(x >> 1, y, 1, seed) * 0.8)));
    M.box(Math.floor(cx) - 4, y0 + 5, Math.floor(cz) - 2, Math.floor(cx) + 5, y0 + 7, Math.floor(cz) + 3, (x, y, z) => toneAt(GOLD, 0.4 + hash3(x, y, z, seed) * 0.6));
  }
  // A crown, a cup, a string of pearls run out over the coin.
  const [kx, kz] = put(2.1 + seed, 5);
  const ky = Math.floor(top(kx, kz));
  for (let q = 0; q < 20; q++) {
    const b = (q / 20) * 6.283;
    M.set(kx + Math.cos(b) * 3.4, ky + 1, kz + Math.sin(b) * 3.4, GOLD[3]);
    M.set(kx + Math.cos(b) * 3.4, ky + 2, kz + Math.sin(b) * 3.4, q % 5 === 0 ? 0xc8324a : GOLD[4]);
    if (q % 4 === 0) for (let y = 3; y < 5; y++) M.set(kx + Math.cos(b) * 3.6, ky + y, kz + Math.sin(b) * 3.6, GOLD[4]);
  }
  for (let q = 0; q < 16; q++) {
    const [px, pz] = put(4.6 + seed + q * 0.1, 4 + q * 0.95);
    M.set(px, top(px, pz) + 1, pz, 0xe8f8ff, true);
  }
  for (let q = 0; q < 7; q++) {
    const [px, pz] = put(q * 0.9 + seed * 2, 12 + (q % 3) * 3);
    const y = Math.max(0, Math.floor(top(px, pz)));
    M.box(Math.floor(px), y, Math.floor(pz), Math.floor(px) + 2, y + 2, Math.floor(pz) + 2, 0xcaf2ff, true);
  }
  return castVoxels(M, 0.1, 22, 1, 22);
}
