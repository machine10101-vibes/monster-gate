import { VoxelModel, hash3, jitter, mix, shade } from '../engine/voxel.js';
import { bundle } from './models.js';
import { METALS } from '../data/metals.js';
import { SPECIAL_ORE_LIST } from '../data/specialOres.js';
import { PRECIOUS_LIST } from '../data/preciousMetals.js';
import { arrowIdFor, headIdFor } from '../data/fletching.js';
import { ESSENCE_GRADES } from '../data/enchanting.js';
import { bottleHeight, paintPotion, potionStyle } from './potionModels.js';

const J = (c, x, y, z, s = 0, a = 0.07) => jitter(c, a, hash3(x, y, z, s));

function blob(m, cx, cy, cz, rx, ry, rz, color, seed, noise = 0.3) {
  for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++)
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d <= 1 + (hash3(x, y, z, seed) - 0.5) * noise) {
          const c = typeof color === 'function' ? color(x, y, z, d) : color;
          if (c !== null && c !== undefined) m.set(x, y, z, c);
        }
      }
}

// A metal's spark is a list of spark colours (for the mining effect); a rock's glint is the first of them.
const oreLook = (look) => ({ ...look, spark: Array.isArray(look.spark) ? look.spark[0] : look.spark });
const ORES = {
  coal: { vein: 0x2a2a32, hi: 0x5a5a66, lo: 0x141418, patina: 0x3a3a44, spark: 0x9a9aaa },
  ...Object.fromEntries(SPECIAL_ORE_LIST.map((ore) => [ore.id, oreLook(ore.look)])),
  ...Object.fromEntries(METALS.filter((m) => m.oreLook).map((m) => [m.id, oreLook(m.oreLook)])),
  ...Object.fromEntries(PRECIOUS_LIST.map((p) => [p.id, oreLook(p.look)])),
};

const NEIGHBORS = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];

/* ------------------------------------------------------------------ */
/* Ore rocks                                                           */
/* ------------------------------------------------------------------ */

const rnd = (a, b, seed) => hash3(a, b, 0, seed);
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/**
 * A crag: a faceted lump cut by random planes, the way real rock breaks. Each plane is [nx, ny, nz, dist];
 * a point is inside when it is behind every one. `face(x, y, z)` says which plane a point lies nearest, so
 * each facet can be lit as one flat face.
 */
function cragPlanes(cx, cy, cz, rx, ry, rz, seed, count = 11) {
  const planes = [];
  for (let k = 0; k < count; k++) {
    const a = rnd(k, 1, seed) * Math.PI * 2;
    // Mostly sides and shoulders, a couple of near-flat tops.
    const up = k < 2 ? 0.75 + rnd(k, 2, seed) * 0.25 : -0.15 + rnd(k, 2, seed) * 0.8;
    const h = Math.sqrt(Math.max(0, 1 - up * up));
    const n = [Math.cos(a) * h, up, Math.sin(a) * h];
    const reach = Math.hypot(n[0] * rx, n[1] * ry, n[2] * rz) * (0.72 + rnd(k, 3, seed) * 0.3);
    planes.push([n[0], n[1], n[2], reach]);
  }
  return { cx, cy, cz, planes };
}

/** How deep (x, y, z) sits inside a crag (negative: outside) and the facet it is nearest. */
function cragAt(crag, x, y, z) {
  let depth = Infinity, face = 0;
  const px = x + 0.5 - crag.cx, py = y + 0.5 - crag.cy, pz = z + 0.5 - crag.cz;
  for (let k = 0; k < crag.planes.length; k++) {
    const [nx, ny, nz, r] = crag.planes[k];
    const d = r - (px * nx + py * ny + pz * nz);
    if (d < depth) { depth = d; face = k; }
  }
  return [depth, face];
}

const STONE = { lo: 0x565a62, mid: 0x777c85, hi: 0x9a9fa8, dust: 0x6a6660 };
const DULL = { lo: 0x4e4c4a, mid: 0x686563, hi: 0x827f7c, dust: 0x5c5a57 };

/** Fills every crag into M with flat-lit facets, bedding lines, cracks along the facet edges and grit. */
function carveCrags(M, crags, pal, seed) {
  for (let ci = 0; ci < crags.length; ci++) {
    const crag = crags[ci];
    const R = Math.ceil(Math.max(...crag.planes.map((p) => p[3]))) + 1;
    const lo = (c) => Math.max(0, Math.floor(c - R)), hi = (c, n) => Math.min(n, Math.ceil(c + R) + 1);
    for (let z = lo(crag.cz); z < hi(crag.cz, M.sz); z++)
      for (let y = lo(crag.cy); y < hi(crag.cy, M.sy); y++)
        for (let x = lo(crag.cx); x < hi(crag.cx, M.sx); x++) {
          const [depth, face] = cragAt(crag, x, y, z);
          if (depth < 0) continue;
          const [nx, ny, nz] = crag.planes[face];
          // Light from above and one side: every facet takes one tone.
          const lit = 0.5 + ny * 0.34 + nx * 0.12 - nz * 0.1 + (rnd(face, ci, seed + 5) - 0.5) * 0.16;
          let c = lit > 0.62 ? mix(pal.mid, pal.hi, Math.min(1, (lit - 0.62) * 2.6)) : mix(pal.lo, pal.mid, Math.max(0, lit / 0.62));
          // Bedding: faint tilted layers through the whole rock.
          const bed = Math.floor((y + x * 0.22 + z * 0.12 + ci * 3) / 3);
          if (bed % 3 === 0) c = shade(c, 0.9);
          // Grit and the odd pale fleck.
          const g = hash3(x, y, z, seed + 9);
          if (g > 0.965) c = shade(c, 1.22);
          else if (g < 0.05) c = shade(c, 0.78);
          // Weathered foot.
          if (y < 4) c = mix(c, pal.dust, 0.45 - y * 0.08);
          M.set(x, y, z, J(c, x >> 1, y >> 1, z >> 1, seed, 0.05));
        }
  }
}

/** Darkens the creases where two facets or two crags meet, so the rock reads as broken, not moulded. */
function creaseCrags(M, crags, seed) {
  for (let z = 1; z < M.sz - 1; z++)
    for (let y = 2; y < M.sy - 1; y++)
      for (let x = 1; x < M.sx - 1; x++) {
        if (!M.has(x, y, z)) continue;
        let open = 0;
        for (const [a, b, c] of NEIGHBORS) if (!M.has(x + a, y + b, z + c)) open++;
        if (!open) continue;
        // A surface voxel boxed in on most sides sits in a crease.
        let around = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (M.has(x + dx, y + dy, z + dz)) around++;
        if (around >= 21) M.set(x, y, z, shade(M.get(x, y, z) & 0xffffff, 0.66));
        else if (around <= 11 && hash3(x, y, z, seed + 12) > 0.4) M.set(x, y, z, shade(M.get(x, y, z) & 0xffffff, 1.14));
      }
}

function surfaceOf(M, minY = 2) {
  const out = [];
  for (let z = 0; z < M.sz; z++)
    for (let y = minY; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        if (!M.has(x, y, z)) continue;
        if (NEIGHBORS.some(([a, b, c]) => !M.has(x + a, y + b, z + c))) out.push([x, y, z]);
      }
  return out;
}

/** Well-spaced surface points, the same for a given seed. */
function scatter(surface, count, gap, seed, ok = () => true, used = []) {
  const out = [];
  for (let k = 0; k < count; k++) {
    for (let tries = 0; tries < 40; tries++) {
      const cand = surface[Math.floor(hash3(k, tries, seed, 77) * surface.length)];
      if (!cand || !ok(cand)) continue;
      if (used.some((u) => Math.hypot(u[0] - cand[0], u[1] - cand[1], u[2] - cand[2]) < gap)) continue;
      used.push(cand);
      out.push(cand);
      break;
    }
  }
  return out;
}

/** A lump of raw metal bedded in the stone: it bulges out of the face, lit on top, dark below. */
function nugget(M, ore, bx, by, bz, r, out, seed, stain = true) {
  const R = Math.ceil(r) + 1;
  const cx = bx + out[0] * r * 0.25, cy = by + out[1] * r * 0.25, cz = bz + out[2] * r * 0.25;
  for (let dz = -R; dz <= R; dz++)
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const x = Math.round(cx + dx), y = Math.round(cy + dy), z = Math.round(cz + dz);
        if (!M.inside(x, y, z) || y < 1) continue;
        // A blocky lump, not a ball: the corners are knocked off unevenly.
        const d = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) * 0.55 + Math.hypot(dx, dy, dz) * 0.45;
        const lim = r * (0.82 + hash3(x >> 1, y >> 1, z >> 1, seed) * 0.36);
        if (d > lim) {
          // Stain the stone around it with the ore's tarnish.
          if (stain && d < lim + 1.6 && M.has(x, y, z) && hash3(x, y, z, seed + 3) > 0.45) M.set(x, y, z, mix(M.get(x, y, z) & 0xffffff, ore.patina, 0.38));
          continue;
        }
        const up = dy / (r || 1);
        let c = up > 0.3 ? ore.hi : up < -0.3 ? ore.lo : ore.vein;
        const h = hash3(x, y, z, seed + 1);
        if (h > 0.9) c = ore.hi; else if (h < 0.12) c = ore.lo;
        M.set(x, y, z, J(c, x, y, z, seed + 2, 0.05));
      }
  M.set(Math.round(cx + out[0] * r * 0.7), Math.round(cy + out[1] * r * 0.7 + 0.4), Math.round(cz + out[2] * r * 0.7), ore.spark, true);
}

/** A shard of metal driven out of the rock along `dir`: a tapering four-sided spike, one side bright, one dark. */
function shard(M, ore, bx, by, bz, dir, len, width, seed) {
  const [ux, uy, uz] = dir;
  // Two axes across the shard.
  const a = norm(-uz, 0, ux + 0.001);
  const b = [uy * a[2] - uz * a[1], uz * a[0] - ux * a[2], ux * a[1] - uy * a[0]];
  for (let t = -2; t <= len; t += 0.5) {
    const k = Math.max(0, t) / len;
    // Widest a little above the root, then a long taper to the point; the tip is cut on a slant.
    const w = width * (k < 0.18 ? 0.8 + k * 1.1 : 1 - Math.pow((k - 0.18) / 0.82, 1.5));
    if (w <= 0.05) continue;
    for (let i = -Math.ceil(w); i <= Math.ceil(w); i++)
      for (let j = -Math.ceil(w); j <= Math.ceil(w); j++) {
        if (Math.abs(i) + Math.abs(j) * 0.8 > w + 0.25) continue;
        const x = Math.round(bx + ux * t + a[0] * i + b[0] * j);
        const y = Math.round(by + uy * t + a[1] * i + b[1] * j);
        const z = Math.round(bz + uz * t + a[2] * i + b[2] * j);
        if (!M.inside(x, y, z) || y < 1) continue;
        const lit = (a[1] * i + b[1] * j) * 0.9 + (a[0] * i + b[0] * j) * 0.5;
        let c = lit > 0.35 ? ore.hi : lit < -0.35 ? ore.lo : ore.vein;
        if (Math.abs(i) + Math.abs(j) < 0.5 && w > 1.2 && hash3(x, y, z, seed) > 0.6) c = ore.hi;
        M.set(x, y, z, J(c, x, y, z, seed + 1, 0.045));
      }
  }
  const tx = Math.round(bx + ux * (len - 1)), ty = Math.round(by + uy * (len - 1)), tz = Math.round(bz + uz * (len - 1));
  if (M.inside(tx, ty, tz)) M.set(tx, ty, tz, ore.spark, true);
}

/** A thin seam of ore wandering across the rock face along a tilted plane. */
function seam(M, ore, surface, c, n, off, seed) {
  for (const [x, y, z] of surface) {
    const d = (x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2] - off + Math.sin(x * 0.5 + z * 0.37 + seed) * 1.3;
    if (Math.abs(d) > 0.75) continue;
    const h = hash3(x, y, z, seed + 50);
    if (h < 0.22) continue; // broken, not a painted line
    M.set(x, y, z, J(h > 0.82 ? ore.hi : h < 0.4 ? ore.lo : ore.vein, x, y, z, seed + 51, 0.05), h > 0.97);
  }
}

const ROCK = 46; // voxels across; at 0.043 m a rock is about two metres wide
const ROCK_SIZE = 0.043;

/**
 * An ore rock: a broken outcrop of faceted stone with lumps of raw metal bedded in its faces, a seam running
 * through it and shards of the metal driven out of the top. `depleted` leaves the worked stump: lower,
 * dull, with empty sockets where the metal was and rubble at its foot.
 */
export function buildOreRock(kind, seed = 1, depleted = false) {
  // Five shapes of each ore, shared by every rock that asks: the world turns each one a different way.
  const shape = 3 + (Math.abs(seed | 0) % ROCK_SHAPES) * 2;
  const key = `${ORES[kind] ? kind : 'iron'}:${shape}:${depleted ? 1 : 0}`;
  if (!rockCache.has(key)) rockCache.set(key, sculptOreRock(kind, shape, depleted));
  return rockCache.get(key);
}

const ROCK_SHAPES = 5;
const rockCache = new Map();

function sculptOreRock(kind, seed, depleted) {
  const ore = ORES[kind] || ORES.iron;
  const M = new VoxelModel(ROCK, 48, ROCK);
  const mid = ROCK / 2;
  const k = depleted ? 0.6 : 1;
  const lean = (rnd(seed, 1, 60) - 0.5) * 3;
  // One main mass, three shoulders leaning on it and a cap. The same crags make the full rock and its stump.
  const crags = [
    cragPlanes(mid, 8 * k, mid, 15.5, 15 * k, 14.5, seed * 7 + 1, 12),
    cragPlanes(mid - 9 + lean, 5 * k, mid - 3, 9, 10 * k, 8.5, seed * 7 + 2, 9),
    cragPlanes(mid + 9, 5.5 * k, mid + 3 - lean, 8.5, 11 * k, 8, seed * 7 + 3, 9),
    cragPlanes(mid - 1, 4.5 * k, mid + 10, 8, 8 * k, 6.5, seed * 7 + 4, 9),
  ];
  if (!depleted) crags.push(cragPlanes(mid - 1 + lean, 19, mid - 1, 8.5, 8.5, 8, seed * 7 + 5, 10));
  carveCrags(M, crags, depleted ? DULL : STONE, seed);
  creaseCrags(M, crags, seed);

  const surface = surfaceOf(M, 3);
  const outward = ([x, y, z]) => norm(x - mid, (y - 6 * k) * 0.9 + 3, z - mid);
  const used = [];
  const lumps = scatter(surface, depleted ? 6 : 7 + (seed % 3), 7, seed + 20, (p) => p[1] >= 5, used);

  if (depleted) {
    // Empty sockets where the lumps were prised out, each with a scrap of ore left in the bottom.
    for (let i = 0; i < lumps.length; i++) {
      const [bx, by, bz] = lumps[i];
      const r = 2.4 + rnd(i, seed, 61) * 1.2;
      for (let dz = -4; dz <= 4; dz++) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.hypot(dx, dy, dz);
        const x = bx + dx, y = by + dy, z = bz + dz;
        if (!M.inside(x, y, z) || y < 2) continue;
        if (d <= r) M.clear(x, y, z);
        else if (d <= r + 1.2 && M.has(x, y, z)) M.set(x, y, z, shade(M.get(x, y, z) & 0xffffff, 0.62));
      }
      const o = outward(lumps[i]);
      const fx = Math.round(bx - o[0] * (r + 0.6)), fy = Math.round(by - o[1] * (r + 0.6)), fz = Math.round(bz - o[2] * (r + 0.6));
      if (i % 2 === 0 && M.has(fx, fy, fz)) M.set(fx, fy, fz, J(ore.lo, fx, fy, fz, seed, 0.06));
    }
    // Pick marks: short dark scores on the faces.
    for (const [x, y, z] of surfaceOf(M, 3)) if (hash3(x >> 2, y, z >> 2, seed + 21) > 0.9 && hash3(x, y, z, seed + 22) > 0.35) M.set(x, y, z, shade(M.get(x, y, z) & 0xffffff, 0.7));
    // Broken stone round the foot.
    for (let i = 0; i < 9; i++) {
      const a = i * 0.74 + seed, r = 17 + rnd(i, seed, 62) * 4.5;
      const rub = cragPlanes(mid + Math.cos(a) * r, 0.8, mid + Math.sin(a) * r, 2 + rnd(i, seed, 63) * 1.8, 1.6 + rnd(i, seed, 64) * 1.4, 2 + rnd(i, seed, 65) * 1.6, seed * 13 + i, 7);
      carveCrags(M, [rub], DULL, seed + i);
    }
    return bundle([[M, ROCK_SIZE, mid, 0, mid]]);
  }

  // A seam or two of ore cutting through the faces.
  const seams = 1 + (seed % 2);
  for (let i = 0; i < seams; i++) {
    const a = rnd(i, seed, 66) * Math.PI;
    seam(M, ore, surface, [mid, 12, mid], norm(Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5), (i ? 6 : -3) + rnd(i, seed, 67) * 4, seed + i * 9);
  }
  // Lumps of raw metal bedded in the faces.
  lumps.forEach((p, i) => nugget(M, ore, p[0], p[1], p[2], 1.6 + rnd(i, seed, 68) * 1.4, outward(p), seed + 30 + i));
  // Shards driven out of the top and shoulders, in clusters: one tall, one or two short beside it.
  const roots = scatter(surface, 3 + (seed % 2), 9, seed + 40, (p) => p[1] >= 13, []);
  roots.forEach((p, i) => {
    const o = outward(p);
    const tilt = (j) => norm(o[0] * 0.75 + (rnd(i, j, seed + 41) - 0.5) * 0.7, Math.max(0.55, o[1]) + 0.55, o[2] * 0.75 + (rnd(i, j, seed + 42) - 0.5) * 0.7);
    const len = 10 + rnd(i, seed, 69) * 8;
    shard(M, ore, p[0], p[1], p[2], tilt(0), len, 1.7 + rnd(i, seed, 70) * 0.7, seed + 50 + i);
    const side = 1 + ((seed + i) % 2);
    for (let j = 1; j <= side; j++) {
      const a = rnd(i, j, seed + 43) * Math.PI * 2;
      shard(M, ore, Math.round(p[0] + Math.cos(a) * 2.6), p[1] - 1, Math.round(p[2] + Math.sin(a) * 2.6), tilt(j), len * (0.38 + rnd(i, j, seed + 44) * 0.25), 1.3, seed + 60 + i * 3 + j);
    }
    // The metal shows where the shard breaks the stone.
    nugget(M, ore, p[0], p[1] - 1, p[2], 1.9, [0, 0.3, 0], seed + 70 + i);
  });
  // Chips of ore and stone that have fallen at the foot.
  for (let i = 0; i < 6; i++) {
    const a = i * 1.07 + seed * 0.7, r = 18.5 + rnd(i, seed, 71) * 3.5;
    const x = mid + Math.cos(a) * r, z = mid + Math.sin(a) * r;
    const chip = cragPlanes(x, 0.8, z, 1.6 + rnd(i, seed, 72) * 1.4, 1.4 + rnd(i, seed, 73), 1.6 + rnd(i, seed, 74) * 1.2, seed * 17 + i, 7);
    carveCrags(M, [chip], STONE, seed + i);
    if (i % 2 === 0) nugget(M, ore, Math.round(x), 2, Math.round(z), 1.3, [0, 1, 0], seed + 80 + i, false);
  }
  return bundle([[M, ROCK_SIZE, mid, 0, mid]]);
}

/** Cart on a short pair of rails, heaped with copper and iron. Long axis on x. */
export function buildMineCart(seed = 5) {
  const M = new VoxelModel(34, 22, 22);
  const wood = (x, y, z) => J(y % 4 === 0 ? 0x7a4c28 : 0x946036, x, y, z, seed, 0.08);
  const iron = (x, y, z) => J(0x3b3e46, x, y, z, seed + 1, 0.06);
  for (const z of [6, 15]) for (let x = 0; x < 34; x++) M.set(x, 1, z, iron(x, 1, z));
  for (let x = 0; x < 34; x += 4) M.box(x, 0, 4, x + 1, 1, 18, J(0x5a3a20, x, 0, 0, seed + 7, 0.1));
  M.box(5, 4, 5, 29, 12, 17, (x, y, z) => {
    const inside = x > 6 && x < 28 && z > 6 && z < 16 && y > 4;
    if (inside) return null;
    if (y === 4 || y === 11 || x === 5 || x === 28) return iron(x, y, z);
    return wood(x, y, z);
  });
  M.box(6, 4, 6, 28, 5, 16, wood);
  for (const [cx, cz] of [[8, 3], [26, 3], [8, 18], [26, 18]]) {
    for (let y = 1; y < 6; y++)
      for (let x = cx - 2; x <= cx + 2; x++) {
        const dx = x - cx;
        const dy = y - 3;
        if (dx * dx + dy * dy > 6) continue;
        M.set(x, y, cz, dx === 0 && dy === 0 ? 0xb8bcc6 : iron(x, y, cz));
        M.set(x, y, cz + (cz < 10 ? 1 : -1), iron(x, y, cz));
      }
  }
  for (let x = 7; x < 28; x++)
    for (let z = 7; z < 16; z++) {
      const dx = (x - 17.5) / 11;
      const dz = (z - 11) / 5;
      const h = Math.round(5 + (1 - dx * dx - dz * dz * 0.8) * 5 + (hash3(x, z, 0, seed) - 0.5) * 2.4);
      for (let y = 5; y < 5 + Math.max(0, h - 4); y++) {
        const roll = hash3(x, y, z, seed + 3);
        const cu = hash3(x >> 1, z >> 1, 0, seed + 4) > 0.5;
        const base = roll > 0.55 ? (cu ? ORES.copper.vein : ORES.iron.vein) : roll > 0.25 ? 0x7d828b : 0x5f646d;
        M.set(x, y + 4, z, J(base, x, y, z, seed + 5, 0.1), roll > 0.97);
      }
    }
  M.box(2, 6, 9, 5, 7, 12, iron(0, 0, 0));
  return bundle([[M, 0.0625, 17, 0, 11]]);
}

/** Timber frame over the head of the ramp. Opening faces along x; spans z. */
export function buildMineFrame(seed = 3) {
  const M = new VoxelModel(10, 34, 46);
  const post = (x, y, z) => J(y % 6 === 0 ? 0x5a381d : 0x754826, x, y, z, seed, 0.08);
  const beam = (x, y, z) => J(0x6a4226, x, y, z, seed + 1, 0.08);
  for (const z0 of [3, 38]) {
    M.box(2, 0, z0, 7, 28, z0 + 5, post);
    M.box(1, 0, z0 - 1, 8, 3, z0 + 6, (x, y, z) => J(0x4a3220, x, y, z, seed + 2, 0.08));
  }
  M.box(1, 27, 1, 8, 31, 45, beam);
  M.box(2, 31, 6, 7, 33, 40, (x, y, z) => J(0x7a4e2c, x, y, z, seed + 3, 0.08));
  for (let k = 0; k < 7; k++) {
    M.set(3, 26 - k, 8 + k, beam(3, 26 - k, 8 + k));
    M.set(4, 26 - k, 8 + k, beam(4, 26 - k, 8 + k));
    M.set(5, 26 - k, 8 + k, beam(5, 26 - k, 8 + k));
    M.set(3, 26 - k, 37 - k, beam(3, 26 - k, 37 - k));
    M.set(4, 26 - k, 37 - k, beam(4, 26 - k, 37 - k));
    M.set(5, 26 - k, 37 - k, beam(5, 26 - k, 37 - k));
  }
  M.box(4, 20, 22, 6, 27, 24, 0x2f3238);
  M.box(3, 15, 21, 7, 20, 25, (x, y, z) => (y === 15 || y === 19 ? 0xffd27a : 0xffb347), 1);
  M.box(4, 20, 22, 6, 21, 24, 0x2f3238);
  return bundle([[M, 0.0625, 5, 0, 23]]);
}

/** Heap of loose ore for the pit rim. */
export function buildOrePile(seed = 7) {
  const M = new VoxelModel(22, 12, 18);
  blob(M, 11, 3, 9, 8, 4.4, 6.2, (x, y, z) => {
    const r = hash3(x, y, z, seed);
    const cu = hash3(x >> 2, z >> 2, 0, seed + 1) > 0.5;
    return J(r > 0.6 ? (cu ? ORES.copper.vein : ORES.iron.vein) : r > 0.3 ? 0x7d828b : 0x5f646d, x, y, z, seed, 0.1);
  }, seed, 0.5);
  return bundle([[M, 0.0625, 11, 0, 9]]);
}

/** A wooden pier. Long axis on x, origin at the centre of the walkway. Deck top sits at `deckY`. */
export function buildDock({ length = 11.1, width = 2.4, baseY = -1.5, deckY = 1, size = 0.125 } = {}) {
  const sx = Math.round(length / size) + 4;
  const sz = Math.round(width / size) + 6;
  const deck = Math.round((deckY - baseY) / size);
  const sy = deck + 22;
  const M = new VoxelModel(sx, sy, sz);
  const x0 = 2;
  const x1 = sx - 2;
  const z0 = 3;
  const z1 = sz - 3;
  const plank = (x, y, z, s) => {
    const row = Math.floor((x - x0) / 4);
    const tone = [0x9a6c3f, 0x8a5e35, 0xa5774a, 0x7f5530][hash3(row, 0, 1, 9) * 4 | 0];
    return J(tone, x, y, z + row * 3, s, 0.07);
  };
  for (const zz of [z0 + 2, Math.floor((z0 + z1) / 2), z1 - 3]) M.box(x0, deck - 5, zz, x1, deck - 2, zz + 2, (x, y, z) => J(0x4f3220, x, y, z, 3, 0.1));
  for (let x = x0; x < x1; x++) {
    if ((x - x0) % 4 === 3) continue;
    for (let z = z0; z < z1; z++) {
      M.set(x, deck - 2, z, plank(x, deck - 2, z, 4));
      M.set(x, deck - 1, z, plank(x, deck - 1, z, 5));
      if (hash3(x, z, 0, 12) > 0.985) M.set(x, deck - 1, z, 0x4a2f1a);
    }
    if ((x - x0) % 4 === 1) {
      M.set(x, deck - 1, z0 + 1, 0x35261a);
      M.set(x, deck - 1, z1 - 2, 0x35261a);
    }
  }
  const postAt = (px, pz, top) => {
    M.box(px, 0, pz, px + 3, top, pz + 3, (x, y, z) => J(y % 7 === 0 ? 0x3e2a18 : 0x5e3d22, x, y, z, 6, 0.09));
    M.box(px - 1, top, pz - 1, px + 4, top + 1, pz + 4, 0x7a4e2c);
    for (let y = 0; y < Math.min(top, deck - 6); y++) if (y % 5 === 0) M.box(px, y, pz, px + 3, y + 1, pz + 3, 0x26301f);
  };
  const post = deck + 9;
  const spots = [];
  for (let x = x0 + 1; x < x1 - 2; x += 22) spots.push(x);
  spots.push(x1 - 5);
  for (const px of spots) {
    postAt(px, z0 - 2, post);
    postAt(px, z1 - 1, post);
  }
  for (const zz of [z0 - 1, z1]) {
    for (let a = 0; a < spots.length - 1; a++) {
      const xa = spots[a] + 3;
      const xb = spots[a + 1];
      for (let x = xa; x < xb; x++) {
        const t = (x - xa) / (xb - xa);
        const sag = Math.round(Math.sin(t * Math.PI) * 3);
        M.set(x, post - 3 - sag, zz, J(0xd6c394, x, 0, 0, 14, 0.06));
        M.set(x, post - 4 - sag, zz, J(0xb59f6e, x, 0, 0, 15, 0.06));
      }
    }
  }
  const endX = spots[0];
  for (const pz of [z0 - 2, z1 - 1]) {
    M.box(endX, post + 1, pz + 1, endX + 1, post + 4, pz + 2, 0x2f3238);
    M.box(endX - 1, post + 4, pz, endX + 2, post + 8, pz + 3, (x, y, z) => (y === post + 4 || y === post + 7 ? 0x2f3238 : 0xffc766), 1);
    M.box(endX - 1, post + 8, pz, endX + 2, post + 9, pz + 3, 0x2f3238);
  }
  const bucketX = x1 - 12;
  const bucketZ = z0 + 3;
  for (let y = 0; y < 7; y++)
    for (let x = -3; x <= 3; x++)
      for (let z = -3; z <= 3; z++) {
        const d = Math.hypot(x, z);
        if (d > 3.2 - y * 0.1) continue;
        if (d < 2.2 - y * 0.1 && y > 0 && y < 6) continue;
        M.set(bucketX + x, deck + y, bucketZ + z, J(y === 2 || y === 5 ? 0x4a4e58 : 0x6b4a2c, x, y, z, 17, 0.07));
      }
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (Math.hypot(x, z) < 2.6) M.set(bucketX + x, deck + 5, bucketZ + z, J(0x4fa8d8, x, 0, z, 18, 0.1));
  for (let k = 0; k < 3; k++) M.box(bucketX + 4 + k * 4, deck, bucketZ - 3, bucketX + 7 + k * 4, deck + 4, bucketZ + 1, (x, y, z) => J(y % 2 ? 0xb88a52 : 0xa87a46, x, y, z, 20 + k, 0.08));
  for (let a = 0; a < 40; a++) {
    const ang = a * 0.4;
    const r = 2.6 + a * 0.05;
    M.set(Math.round(bucketX - 10 + Math.cos(ang) * r), deck + (a >> 4), Math.round(z1 - 6 + Math.sin(ang) * r), J(0xc9b583, a, 0, 0, 22, 0.06));
  }
  return bundle([[M, size, Math.floor(sx / 2), 0, Math.floor(sz / 2)]]);
}

/* ------------------------------------------------------------------ */
/* Goods                                                               */
/* ------------------------------------------------------------------ */

function oreChunk(kind) {
  const ore = ORES[kind] || ORES.iron;
  const M = new VoxelModel(22, 20, 22);
  const seed = { copper: 4, iron: 14, coal: 19, mithril: 24, adamite: 29, titanium: 34, platinum: 39 }[kind] || 9;
  // A fist of broken stone with the metal showing: lumps in the faces, a seam, and two small shards.
  const crags = [
    cragPlanes(11, 5.5, 11, 8, 6.5, 7.4, seed * 5 + 1, 11),
    cragPlanes(6.5, 3.5, 12.5, 5, 4.2, 4.6, seed * 5 + 2, 8),
  ];
  carveCrags(M, crags, STONE, seed);
  creaseCrags(M, crags, seed);
  const surface = surfaceOf(M, 2);
  seam(M, ore, surface, [11, 6, 11], norm(0.4, 0.8, 0.3), 1, seed);
  const out = ([x, y, z]) => norm(x - 11, y - 4, z - 11);
  scatter(surface, 6, 4.5, seed + 20, (p) => p[1] >= 3).forEach((p, i) => nugget(M, ore, p[0], p[1], p[2], 1.5 + rnd(i, seed, 68) * 1.1, out(p), seed + 30 + i));
  scatter(surface, 2, 6, seed + 40, (p) => p[1] >= 8).forEach((p, i) => {
    const o = out(p);
    shard(M, ore, p[0], p[1], p[2], norm(o[0] * 0.8, Math.max(0.5, o[1]) + 0.4, o[2] * 0.8), 5 + i * 2, 1.4, seed + 50 + i);
  });
  return [M, 0.045, 11, 0, 11];
}

/**
 * A potion as a carried or dropped good (and its bag picture): the bottle from src/world/potionModels.js with its
 * glass painted as pale, brew-tinted voxels, since goods are drawn as voxels only.
 */
function potionBottle(kind) {
  const res = 2;
  const half = 5 * res + 1;
  const M = new VoxelModel(half * 2 + 1, Math.ceil(bottleHeight(potionStyle(kind)) * res) + 2, half * 2 + 1);
  paintPotion((a, b, h, c, glow) => M.set(half + a, h, half - 1 - b, c, glow), kind, { res, glass: 'voxel' });
  return [M, 0.035, half, 0, half];
}

function tuskWhistle(band, gem) {
  const M = new VoxelModel(18, 19, 10);
  for (let y = 0; y < 18; y++) {
    const r = Math.min(3.6, 0.6 + y * 0.29);
    const cx = 5 + 7 * (1 - y / 17) ** 3;
    for (let x = 0; x < 18; x++) for (let z = 0; z < 10; z++) {
      if (Math.hypot(x - cx, z - 5) > r) continue;
      const c = [8, 9, 14, 16].includes(y) ? 0xf8b648 : y > 9 ? band : 0xf9ddb1;
      M.set(x, y, z, J(c, x, y, z, 17, 0.08));
    }
  }
  M.set(5, 12, 9, gem);
  return [M, 0.07, 8, 0, 5];
}

/** Two crossed bones: what every monster leaves behind. */
function bonesModel() {
  const M = new VoxelModel(20, 8, 16);
  const bone = (x0, z0, x1, z1, seed) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = Math.round(x0 + (x1 - x0) * t);
      const z = Math.round(z0 + (z1 - z0) * t);
      for (let y = 0; y < 2; y++) M.set(x, y, z, J(y ? 0xeae0c8 : 0xc8b890, x, y, z, seed, 0.05));
    }
    for (const [kx, kz] of [[x0, z0], [x1, z1]]) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > 1 && (dx || dz) && (kx + dx + kz + dz) % 2) continue;
        for (let y = 0; y < 3; y++) M.set(kx + dx, y, kz + dz, J(y === 2 ? 0xf4ecd6 : 0xdacfb0, kx + dx, y, kz + dz, seed + 1, 0.05));
      }
    }
  };
  bone(3, 3, 16, 12, 81);
  bone(3, 12, 16, 3, 83);
  return [M, 0.07, 10, 0, 8];
}

function shrimpModel() {
  const M = new VoxelModel(24, 20, 10);
  const body = 0xffb09a;
  const band = 0xe8806a;
  const belly = 0xffd9c8;
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = -0.35 + t * 3.0;
    const cx = 11 + Math.cos(a) * 6.6;
    const cy = 9 + Math.sin(a) * 6.2;
    const r = 2.9 - t * 1.5;
    for (let z = 0; z < 10; z++)
      for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
        for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
          const dz = z + 0.5 - 5;
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy, dz * 1.15);
          if (d > r) continue;
          const seg = Math.floor(t * 9) % 2 === 0;
          let c = seg ? body : band;
          if (y + 0.5 < cy - r * 0.35 && t > 0.2) c = belly;
          if (t > 0.9) c = 0xff8a5a;
          M.set(x, y, z, J(c, x, y, z, 31, 0.05));
        }
  }
  const hx = 11 + Math.cos(-0.35) * 6.6;
  const hy = 9 + Math.sin(-0.35) * 6.2;
  for (const dz of [-1, 1]) {
    M.set(Math.round(hx + 2), Math.round(hy + 1), 5 + dz * 2, 0x15120f);
    M.set(Math.round(hx + 2), Math.round(hy + 2), 5 + dz * 2, 0xffffff);
    for (let k = 0; k < 9; k++) M.set(Math.round(hx + 3 + k * 0.9), Math.round(hy + 2 + k * 0.45), 5 + dz * 3, J(0xe8806a, k, 0, dz, 33, 0.05));
  }
  const tx = 11 + Math.cos(2.65) * 6.6;
  const ty = 9 + Math.sin(2.65) * 6.2;
  for (const dz of [-3, -2, 2, 3]) for (let k = 0; k < 3; k++) M.set(Math.round(tx - 1 - k * 0.5), Math.round(ty - 1 - k), 5 + dz, 0xff7a4a);
  for (let k = 0; k < 6; k++) M.set(Math.round(12 + Math.cos(0.4 + k * 0.45) * 5.4), Math.round(9 + Math.sin(0.4 + k * 0.45) * 5.2 - 2.4), 3, J(0xf0c0a8, k, 0, 0, 34, 0.05));
  return [M, 0.06, 12, 4, 5];
}

function troutModel() {
  const M = new VoxelModel(40, 16, 10);
  const L = 26;
  for (let x = 0; x < L; x++) {
    const t = x / (L - 1);
    const rh = 5.6 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7) + 0.6;
    const rz = rh * 0.55;
    for (let y = 0; y < 16; y++)
      for (let z = 0; z < 10; z++) {
        const dy = y + 0.5 - 8;
        const dz = z + 0.5 - 5;
        if ((dy / rh) ** 2 + (dz / rz) ** 2 > 1) continue;
        const u = dy / rh;
        let c = u > 0.45 ? 0x6f8244 : u > 0.12 ? 0x93a678 : u > -0.15 ? 0xd9a0a8 : u > -0.5 ? 0xc3d0d2 : 0xeee8d2;
        if (u > 0.12 && hash3(x, y, z, 40) > 0.88) c = 0x2d2a22;
        if (x > L - 4) c = shade(c, 0.88);
        M.set(x + 6, y, z, J(c, x, y, z, 41, 0.04));
      }
  }
  for (let k = 0; k < 8; k++) {
    for (let z = 3; z < 7; z++) {
      M.set(6 + 9 + k, 8 + 5 + Math.round(2 - Math.abs(k - 3.5) * 0.7), z, J(0x7d7a4a, k, 0, z, 42, 0.05));
    }
  }
  for (let k = 0; k < 7; k++) {
    for (let z = 4; z < 6; z++) {
      M.set(6 + 12 + k, 8 - 5 - Math.round(1.5 - Math.abs(k - 3) * 0.4), z, J(0xb5a36a, k, 1, z, 43, 0.05));
    }
  }
  fishTail(M, 6 + L, 8, [4, 5], 6, 6, 6, 0x8c7d44, 44);
  for (const z of [1.2, 8.2]) {
    M.set(6 + 3, 9, z | 0, 0xffffff);
    M.set(6 + 3, 10, z | 0, 0x15120f);
    M.set(6 + 4, 10, z | 0, 0x15120f);
  }
  for (const z of [3, 6]) {
    for (let k = 0; k < 4; k++) M.set(6 + 7 + k, 6 - Math.floor(k * 0.4), z, J(0xc9b87a, k, 2, z, 46, 0.05));
  }
  return [M, 0.06, 18, 8, 5];
}

/**
 * Shared body for the river and ice fish. Head at the low x end, tail at the high x end,
 * the way the trout is built, so the leaping fish all face the same way.
 */
function fishBody(o) {
  const x0 = 6;
  const sy = o.rh * 2 + 8;
  const sz = o.sz || 10;
  const M = new VoxelModel(o.L + (o.tailLen || 8) + 14, sy, sz);
  const cy = Math.floor(sy / 2);
  const cz = sz / 2;
  for (let x = 0; x < o.L; x++) {
    const t = x / (o.L - 1);
    const rh = o.prof(t);
    const rz = Math.max(0.8, rh * o.wide);
    for (let y = 0; y < sy; y++)
      for (let z = 0; z < sz; z++) {
        const dy = y + 0.5 - cy;
        const dz = z + 0.5 - cz;
        if ((dy / rh) ** 2 + (dz / rz) ** 2 > 1) continue;
        const c = o.paint(dy / rh, t, x, y, z, dz / rz);
        M.set(x + x0, y, z, J(c, x, y, z, o.seed, 0.04));
      }
  }
  return { M, x0, cy, cz, sz };
}

function fishEyes(M, x, y, ring = 0x15120f, white = 0xffffff) {
  for (const dir of [-1, 1]) {
    for (let z = dir < 0 ? 0 : M.sz - 1; z >= 0 && z < M.sz; z -= dir) {
      if (!M.has(x, y, z)) continue;
      M.set(x, y, z, white);
      M.set(x + 1, y, z, ring);
      break;
    }
  }
}

function fishFin(M, x, y, len, col, dir, seed, zs, rise = 0.6) {
  for (let k = 0; k < len; k++)
    for (const z of zs) M.set(x + k, y + dir * (1 + Math.round(Math.sin((k / (len - 1)) * Math.PI) * len * rise)), z, J(col, k, y, z, seed, 0.05));
}

/** A filled, forked tail. `up` and `down` are the lobe heights; a taller upper lobe makes it shark-like. */
function fishTail(M, x, cy, zs, len, up, down, col, seed) {
  for (let k = 0; k < len; k++) {
    const f = (k + 1) / len;
    const hu = Math.max(1, Math.round(1 + (up - 1) * f));
    const hd = Math.max(1, Math.round(1 + (down - 1) * f));
    const cut = k > len * 0.45 ? Math.round(((k - len * 0.45) / (len * 0.55)) * Math.min(up, down) * 0.7) : 0;
    for (let d = cut; d < hu; d++) for (const z of zs) M.set(x + k, cy + d, z, J(col, k, d, z, seed, 0.06));
    for (let d = cut; d < hd; d++) for (const z of zs) M.set(x + k, cy - 1 - d, z, J(shade(col, 0.92), k, d, z, seed + 1, 0.06));
  }
}

function pikeMinnowModel() {
  const L = 24;
  const { M, x0, cy, cz } = fishBody({
    L, rh: 4, wide: 0.6, seed: 51,
    prof: (t) => 3.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.62) + 0.7,
    paint: (u, t, x, y, z) => {
      if (u > 0.4) return t > 0.7 && hash3(x, y, z, 52) > 0.8 ? 0x3a3a1e : 0x6b6a32;
      if (u > 0.05) return t > 0.55 && u < 0.28 ? 0x4a4a28 : 0xb4b27a;
      if (u > -0.4) return 0xd8d4a6;
      return 0xf2eed8;
    },
  });
  for (let k = 0; k < 8; k++) for (const z of [4, 5]) M.set(x0 + 14 + k, cy + 3 + Math.round(1.6 - Math.abs(k - 3.5) * 0.5), z, J(0x8a8444, k, 0, z, 53, 0.05));
  fishFin(M, x0 + 14, cy - 2, 6, 0xcdb87a, -1, 54, [4, 5], 0.3);
  for (const dz of [2, 7]) for (let k = 0; k < 3; k++) M.set(x0 + 8 + k, cy - 1 - Math.floor(k * 0.4), dz, 0xd8c88a);
  for (let z = 3; z <= 6; z++) M.set(x0, cy - 1, z, 0x2a2018);
  fishTail(M, x0 + L, cy, [4, 5], 6, 5, 5, 0xb4a460, 55);
  fishEyes(M, x0 + 3, cy + 1);
  return [M, 0.06, 16, cy, cz];
}

function salmonModel() {
  const L = 31;
  const { M, x0, cy, cz } = fishBody({
    L, rh: 6, wide: 0.55, seed: 61,
    prof: (t) => 5.4 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.66) + 0.7,
    paint: (u, t, x, y, z) => {
      if (u > 0.5) return hash3(x, y, z, 62) > 0.86 ? 0x1a2428 : 0x3c5a6a;
      if (u > 0.1) return hash3(x, y, z, 63) > 0.9 && t > 0.2 ? 0x1f2a30 : 0x8aa4b0;
      if (u > -0.12) return t > 0.25 && t < 0.85 ? 0xe49aa0 : 0xcad8dc;
      if (u > -0.5) return 0xd6e2e4;
      return 0xf6f0e4;
    },
  });
  for (let k = 0; k < 8; k++) for (const z of [4, 5]) M.set(x0 + 12 + k, cy + 5 + Math.round(2.2 - Math.abs(k - 3.5) * 0.6), z, J(0x4a6674, k, 0, z, 64, 0.05));
  for (const z of [4, 5]) for (let k = 0; k < 2; k++) M.set(x0 + L - 8 + k, cy + 4, z, 0x364e5a);
  fishFin(M, x0 + 14, cy - 5, 6, 0xd9a0a0, -1, 65, [4, 5], 0.3);
  for (const dz of [2, 7]) for (let k = 0; k < 5; k++) M.set(x0 + 7 + k, cy - 2 - Math.floor(k * 0.5), dz, J(0xe4b0b0, k, 2, dz, 66, 0.05));
  M.set(x0 - 1, cy - 1, 4, 0xcfd9dc);
  M.set(x0 - 1, cy - 1, 5, 0xcfd9dc);
  M.set(x0, cy - 3, 4, 0x2a1a1c);
  M.set(x0, cy - 3, 5, 0x2a1a1c);
  M.set(x0 + 1, cy - 4, 4, 0x2a1a1c);
  M.set(x0 + 1, cy - 4, 5, 0x2a1a1c);
  fishTail(M, x0 + L, cy, [4, 5], 8, 7, 7, 0x445e6c, 67);
  fishEyes(M, x0 + 4, cy + 1);
  return [M, 0.06, 20, cy, cz];
}

function pikeModel() {
  const L = 40;
  const { M, x0, cy, cz } = fishBody({
    L, rh: 6, wide: 0.58, seed: 71,
    prof: (t) => 4.7 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.55) + 0.9,
    paint: (u, t, x, y, z, w) => {
      if (u > 0.42) return 0x4a6a2c;
      if (u > -0.2) {
        const dot = hash3(x >> 1, y, z >> 1, 72) > 0.7 && t > 0.14 && Math.abs(w) > 0.3;
        return dot ? 0xe2dc9c : 0x6a8a3a;
      }
      return u > -0.55 ? 0xb8c490 : 0xeee8cc;
    },
  });
  for (let k = 0; k < 8; k++) for (const z of [4, 5]) M.set(x0 + L - 12 + k, cy + 3 + Math.round(1.8 - Math.abs(k - 3.5) * 0.45), z, J(0xb5662e, k, 0, z, 73, 0.05));
  fishFin(M, x0 + L - 12, cy - 3, 7, 0xb5662e, -1, 74, [4, 5], 0.25);
  for (const dz of [2, 7]) for (let k = 0; k < 4; k++) M.set(x0 + 9 + k, cy - 3 - Math.floor(k * 0.4), dz, J(0xc9783a, k, 3, dz, 75, 0.05));
  for (let k = 1; k <= 4; k++) for (const z of [4, 5]) M.set(x0 - k, cy - 1, z, J(0x5a7a34, k, 0, z, 76, 0.05));
  for (let k = 1; k <= 3; k++) for (const z of [4, 5]) M.set(x0 - k, cy - 2, z, J(0xcfd2a0, k, 1, z, 77, 0.05));
  for (const z of [3, 6]) for (let k = 1; k < 5; k += 2) M.set(x0 + k - 2, cy - 2, z, 0xf4f0e0);
  fishTail(M, x0 + L, cy, [4, 5], 7, 6, 6, 0x8a5a2a, 78);
  fishEyes(M, x0 + 4, cy + 2, 0x15120f, 0xf0d070);
  return [M, 0.055, 22, cy, cz];
}

function sturgeonModel() {
  const L = 46;
  const { M, x0, cy, cz } = fishBody({
    L, rh: 6, wide: 0.78, sz: 12, seed: 81,
    prof: (t) => 5.1 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.6) + 0.8,
    paint: (u, t, x, y, z, w) => {
      if (u > 0.55) return hash3(x, y, z, 82) > 0.8 ? 0x4a4e4a : 0x5d625a;
      if (u > 0.05) return hash3(x, y, z, 83) > 0.85 ? 0x7e8478 : 0x6f7468;
      if (u > -0.4) return 0xa6a490;
      return 0xe2d9b8;
    },
  });
  for (let x = 4; x < L - 6; x += 3) {
    const top = M.sy;
    for (let y = top - 1; y >= 0; y--) if (M.has(x0 + x, y, 6)) { M.set(x0 + x, y + 1, 6, 0xd4cfae); break; }
    for (const side of [-1, 1]) {
      const z = Math.round(cz - 0.5 + side * (Math.max(1, 3.4 * (0.4 + 0.6 * Math.sin(Math.PI * (x / L)))) ));
      for (let y = cy + 1; y >= cy - 3; y--) if (M.has(x0 + x, y, z) && y === cy) M.set(x0 + x, y, z, 0xcfc9a6);
    }
  }
  for (let x = 5; x < L - 8; x += 3) for (const z of [3, 8]) for (let y = cy - 3; y <= cy + 2; y++) if (M.has(x0 + x, y, z) && hash3(x, y, z, 84) > 0.5) M.set(x0 + x, y, z, 0xd4cfae);
  for (let k = 1; k <= 7; k++) for (const z of [5, 6]) M.set(x0 - k, cy - 1 - (k > 4 ? 0 : 0), z, J(0x7c8072, k, 0, z, 85, 0.05));
  for (let k = 1; k <= 6; k++) for (const z of [5, 6]) M.set(x0 - k, cy - 2, z, J(0xcfc8a8, k, 1, z, 86, 0.05));
  for (const z of [4, 7]) for (let k = 0; k < 3; k++) M.set(x0 - 1 + k, cy - 3 - 0, z, 0x8a7a54);
  for (const dz of [3, 8]) M.set(x0 - 1, cy - 3, dz, 0x8a7a54);
  for (let k = 0; k < 9; k++) for (const z of [5, 6]) M.set(x0 + L - 14 + k, cy + 4 + Math.round(2 - Math.abs(k - 4) * 0.5), z, J(0x555a52, k, 0, z, 87, 0.05));
  fishFin(M, x0 + L - 12, cy - 4, 7, 0x8a8a78, -1, 88, [5, 6], 0.3);
  for (const dz of [2, 9]) for (let k = 0; k < 5; k++) M.set(x0 + 11 + k, cy - 3 - Math.floor(k * 0.4), dz, J(0x9a9a84, k, 2, dz, 89, 0.05));
  fishTail(M, x0 + L, cy, [5, 6], 9, 11, 5, 0x555a52, 90);
  fishEyes(M, x0 + 5, cy + 1, 0x15120f, 0xe8e2c8);
  return [M, 0.05, 25, cy, cz];
}


function tunaModel() {
  const L = 36;
  const { M, x0, cy, cz } = fishBody({
    L, rh: 7, wide: 0.6, sz: 12, seed: 91, tailLen: 10,
    prof: (t) => 6.2 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.62) + 0.7,
    paint: (u, t, x, y, z) => {
      if (u > 0.5) return hash3(x, y, z, 92) > 0.84 ? 0x14284a : 0x1f3d66;
      if (u > 0.12) return hash3(x >> 1, y, z, 93) > 0.8 ? 0x4a78a8 : 0x5b8bb8;
      if (u > -0.08 && t > 0.2 && t < 0.88) return 0xe8c43a;
      if (u > -0.5) return 0xc8d6de;
      return hash3(x >> 1, y, z, 94) > 0.82 ? 0xb8c4cc : 0xe8eef0;
    },
  });
  for (let k = 0; k < 6; k++) for (const z of [5, 6]) M.set(x0 + 11 + k, cy + 6 + Math.round(3.2 - Math.abs(k - 1.5) * 1.0), z, J(0xe8c43a, k, 0, z, 95, 0.05));
  for (let k = 0; k < 10; k++) for (const z of [5, 6]) M.set(x0 + L - 14 + k, cy + 6 + Math.round(3 - k * 0.3), z, J(0xf0d24a, k, 1, z, 96, 0.05));
  for (let k = 0; k < 10; k++) for (const z of [5, 6]) M.set(x0 + L - 13 + k, cy - 6 - Math.round(2.4 - k * 0.2), z, J(0xf0d24a, k, 2, z, 97, 0.05));
  for (let k = 0; k < 5; k++) for (const z of [5, 6]) {
    M.set(x0 + L - 4 + k, cy + 5 - Math.floor(k * 0.3), z, 0xf5d83a);
    M.set(x0 + L - 4 + k, cy - 5 + Math.floor(k * 0.3), z, 0xf5d83a);
  }
  fishFin(M, x0 + 12, cy - 6, 7, 0x4a6a8c, -1, 98, [5, 6], 0.3);
  for (const dz of [2, 9]) for (let k = 0; k < 6; k++) M.set(x0 + 9 + k, cy - 3 - Math.floor(k * 0.5), dz, J(0x9fb4c4, k, 3, dz, 99, 0.05));
  for (const z of [4, 5, 6, 7]) M.set(x0, cy - 1, z, 0x1a2230);
  fishTail(M, x0 + L, cy, [5, 6], 9, 9, 9, 0x2a4a6c, 100);
  fishEyes(M, x0 + 4, cy + 1, 0x0a0a0a, 0xe8e8e8);
  return [M, 0.058, 20, cy, cz];
}

/** Blunt-nosed tiger shark: tall dorsal, long upper tail, dark vertical bars. Not the tapered river-fish body. */
function tigerSharkModel() {
  const L = 46;
  const x0 = 8;
  const sy = 40;
  const sz = 16;
  const tailLen = 16;
  const M = new VoxelModel(x0 + L + tailLen + 4, sy, sz);
  const cy = 15;
  const cz = sz / 2;
  const BACK = 0x5c6468;
  const GREY = 0x7d8488;
  const BELLY = 0xf3f6f4;
  const BAR = 0x23272b;
  const FIN = 0x4c565c;
  const FIN_EDGE = 0x1a2024;

  const prof = (t) => {
    if (t < 0.07) return 4.8;
    if (t < 0.2) return 5.4 + (t - 0.07) * 12;
    if (t < 0.5) return 7.2;
    if (t < 0.74) return 7.2 - (t - 0.5) * 16;
    return Math.max(1.4, 3.3 - (t - 0.74) * 7);
  };
  const wideAt = (t) => (t < 0.16 ? 0.95 : t > 0.8 ? 0.4 : 0.56);
  const barred = (x, y) => {
    const bars = [16, 22, 28, 34, 40];
    const shift = Math.round((y - cy) * 0.12);
    return bars.some((b) => Math.abs(x - (b + shift)) <= (hash3(x, y, 3, 141) > 0.88 ? 1 : 0));
  };

  for (let x = 0; x < L; x++) {
    const t = x / (L - 1);
    const rh = prof(t);
    const rz = Math.max(1.2, rh * wideAt(t));
    for (let y = 0; y < sy; y++)
      for (let z = 0; z < sz; z++) {
        const dy = y + 0.5 - cy;
        const dz = z + 0.5 - cz;
        if ((dy / rh) ** 2 + (dz / rz) ** 2 > 1) continue;
        const u = dy / rh;
        const spot = x > 28 && u > -0.1 && u < 0.75 && hash3(x, y, z, 121) > 0.86;
        const bar = (barred(x, y) || spot) && u > -0.22 && u < 0.95;
        let c;
        if (u > 0.38) c = bar ? BAR : hash3(x, y, z, 122) > 0.88 ? 0x8a9094 : BACK;
        else if (u > -0.02) c = bar ? BAR : GREY;
        else if (u > -0.42) c = 0xd5ddda;
        else c = BELLY;
        M.set(x + x0, y, z, J(c, x, y, z, 101, 0.03));
      }
  }

  // Flat snout over an underslung jaw. The nose is a block, not a fish point.
  for (let k = 1; k <= 3; k++) {
    const rh = 3.1 - k * 0.28;
    const rz = 3.6 - k * 0.3;
    for (let y = cy; y <= cy + 4; y++)
      for (let z = 0; z < sz; z++) {
        const dy = y + 0.5 - (cy + 1.4);
        const dz = z + 0.5 - cz;
        if ((dy / rh) ** 2 + (dz / rz) ** 2 > 1) continue;
        M.set(x0 - k, y, z, J(dy > 0 ? BACK : BELLY, k, y, z, 130, 0.03));
      }
  }
  for (let z = 5; z <= 10; z++) {
    M.set(x0 - 1, cy - 1, z, 0x16181a);
    M.set(x0, cy - 2, z, 0x121416);
    if ((z & 1) === 0) {
      M.set(x0 - 1, cy - 2, z, 0xf4f1e4);
      M.set(x0, cy - 3, z, 0xe7e2d0);
    }
  }
  M.set(x0 - 2, cy, 6, 0x1a1e22);
  M.set(x0 - 2, cy, 9, 0x1a1e22);

  for (let i = 0; i < 5; i++) {
    const gx = x0 + 5 + i * 2;
    for (const dir of [-1, 1]) {
      for (let z = dir < 0 ? 0 : sz - 1; z >= 0 && z < sz; z -= dir) {
        let n = 0;
        for (let y = cy - 2; y <= cy + 3; y++) {
          if (!M.has(gx, y, z)) continue;
          M.set(gx, y, z, 0x1c2226);
          n += 1;
        }
        if (n) break;
      }
    }
  }

  // Tall triangular first dorsal, set back on the shoulder, with a dark leading edge.
  for (let k = 0; k < 13; k++) {
    const h = Math.round(12 * (1 - k / 13) ** 1.12);
    const lean = Math.floor(k * 0.4);
    for (let d = 0; d < h; d++) {
      const x = x0 + 16 + k - Math.floor(d * 0.12) - lean;
      const y = cy + 6 + d;
      const edge = k === 0 || d > h - 2;
      for (const z of [7, 8]) M.set(x, y, z, J(edge ? FIN_EDGE : FIN, k, d, z, 104, 0.04));
    }
  }
  for (let k = 0; k < 5; k++) {
    const h = 4 - Math.floor(k * 0.55);
    for (let d = 0; d < h; d++)
      for (const z of [7, 8]) M.set(x0 + L - 12 + k, cy + 2 + d, z, J(d === h - 1 ? FIN_EDGE : FIN, k, d, z, 105, 0.04));
  }
  for (let k = 0; k < 5; k++) {
    const h = 4 - Math.floor(k * 0.5);
    for (let d = 0; d < h; d++)
      for (const z of [7, 8]) M.set(x0 + L - 11 + k, cy - 2 - d, z, J(FIN, k, d, z, 109, 0.04));
  }

  // Long sickle pectorals, one each flank, swept back.
  for (const zEdge of [1, sz - 2]) {
    const inward = zEdge < cz ? 1 : -1;
    for (let k = 0; k < 13; k++) {
      const span = Math.max(1, 4 - Math.floor(k * 0.3));
      for (let w = 0; w < span; w++) {
        const x = x0 + 11 + k;
        const y = cy - 2 - Math.floor(k * 0.28) - w;
        const edge = w === span - 1 || k > 9;
        M.set(x, y, zEdge, J(edge ? FIN_EDGE : 0x667076, k, w, zEdge, 106, 0.04));
        M.set(x, y, zEdge + inward, J(0x8d9598, k, w, zEdge, 111, 0.03));
      }
    }
  }
  for (const z of [3, sz - 4]) {
    for (let k = 0; k < 5; k++) {
      const h = 3 - Math.floor(k * 0.4);
      for (let d = 0; d < h; d++) M.set(x0 + 24 + k, cy - 5 - d, z, J(FIN, k, d, z, 107, 0.04));
    }
  }

  fishTail(M, x0 + L, cy + 1, [7, 8], 14, 15, 6, 0x465056, 108);
  // Subterminal notch on the long upper lobe, the requiem-shark tail rather than a fish fork.
  for (const z of [7, 8]) {
    M.clear(x0 + L + 11, cy + 12, z);
    M.clear(x0 + L + 12, cy + 11, z);
    M.set(x0 + L + 10, cy + 13, z, FIN_EDGE);
  }

  fishEyes(M, x0 + 3, cy + 2, 0x0a0a0a, 0xe4d08a);
  return [M, 0.048, x0 + Math.floor(L / 2), cy, cz];
}

function stingrayModel() {
  const M = new VoxelModel(52, 12, 38);
  const cx = 17;
  const cz = 19;
  for (let z = 0; z < 38; z++)
    for (let x = 0; x < 36; x++) {
      const dx = (x + 0.5 - cx) / (x < cx ? 13 : 17);
      const dz = (z + 0.5 - cz) / 18;
      const d2 = dx * dx + dz * dz;
      const wob = (hash3(x, 0, z, 111) - 0.5) * 0.08;
      if (d2 > 1 + wob) continue;
      const wing = Math.abs(dz);
      const lift = wing > 0.62 ? Math.round((wing - 0.62) * 5) : 0;
      const top = 3 + Math.round(3 * (1 - d2) ** 0.8) + lift - (wing > 0.9 ? 1 : 0);
      for (let y = 1; y <= top; y++) {
        let c;
        if (y === 1) c = hash3(x >> 1, 0, z >> 1, 112) > 0.88 ? 0xd9cfba : 0xf1ecde;
        else if (y < top) c = 0xb8a98c;
        else {
          const spot = hash3(x >> 1, y, z >> 1, 113) > 0.86;
          const ring = d2 > 0.8;
          c = spot ? 0xd8c9a0 : ring ? 0x6a5a44 : hash3(x, y, z, 114) > 0.5 ? 0x8a7656 : 0x7d6a4c;
        }
        M.set(x, y, z, J(c, x, y, z, 115, 0.04));
      }
    }
  for (const side of [-1, 1]) {
    const z = cz + side * 3;
    for (let dy = 0; dy < 2; dy++) {
      M.set(6, 7 + dy, z, 0xf0e8c8);
      M.set(7, 7 + dy, z, 0x0e0e0e);
    }
    M.set(11, 7, cz + side * 5, 0x3a2e22);
    M.set(11, 6, cz + side * 5, 0x3a2e22);
  }
  for (let k = 0; k < 16; k++) {
    const t = k / 15;
    const w = t < 0.5 ? 2 : 1;
    const ring = Math.floor(k / 2) % 2 === 0;
    for (let z = cz - w; z < cz + w; z++) M.set(34 + k, 3 - (k > 12 ? 1 : 0), z, J(ring ? 0x3a2e22 : 0x8a7656, k, 0, z, 116, 0.04));
    if (w === 2) for (let z = cz - w; z < cz + w; z++) M.set(34 + k, 2, z, 0xe8e0cc);
  }
  for (let k = 0; k < 6; k++) M.set(41 + k, 4 + (k > 3 ? 1 : 0), cz, 0x20201a);
  M.set(42, 5, cz, 0x20201a);
  for (let z = cz - 2; z < cz + 2; z++) M.set(2, 1, z, 0x3a2418);
  return [M, 0.058, 17, 3, cz];
}

const WOOD = {
  birch: { bark: 0xf3eee4, barkHi: 0xfffaf0, cut: 0xf6e7c0, heart: 0xe7c98a, ring: 0x2a2622 },
  oak: { bark: 0x6a4529, barkHi: 0x8a5a34, cut: 0xd9b27a, heart: 0xc49555, ring: 0x8a5a30 },
  maple: { bark: 0x6e3824, barkHi: 0x8a4630, cut: 0xe2b070, heart: 0xc48448, ring: 0x5a2818 },
  pine: { bark: 0x5a3a24, barkHi: 0x74502e, cut: 0xe6c890, heart: 0xc89a58, ring: 0x6a4424 },
  willow: { bark: 0x5e5a3a, barkHi: 0x7a7450, cut: 0xe8d8a8, heart: 0xcab47a, ring: 0x6a6040 },
  palm: { bark: 0x8a6a44, barkHi: 0xa8865a, cut: 0xe9d3a0, heart: 0xc8a870, ring: 0x7a5a38 },
  acacia: { bark: 0x7a5232, barkHi: 0x946644, cut: 0xd8a868, heart: 0xb87a40, ring: 0x6a4024 },
  mangrove: { bark: 0x5a4030, barkHi: 0x705240, cut: 0xc89868, heart: 0xa8703e, ring: 0x4a3020 },
  baobab: { bark: 0x9a8068, barkHi: 0xb49a80, cut: 0xe8d0a8, heart: 0xd0b07a, ring: 0x8a6a4a },
  redwood: { bark: 0x8a3a24, barkHi: 0xa44a2e, cut: 0xd88a58, heart: 0xb05a34, ring: 0x6a2414 },
  frostwillow: { bark: 0xc8d8e8, barkHi: 0xeef6ff, cut: 0xeef6ff, heart: 0xa8d0f0, ring: 0x7aa0c8 },
  emberwood: { bark: 0x3a1a12, barkHi: 0x5a2416, cut: 0xff8a3a, heart: 0xffd24a, ring: 0xb83a14 },
  ironbark: { bark: 0x5a6068, barkHi: 0x7a828c, cut: 0xb8a888, heart: 0x8a8070, ring: 0x4a4e54 },
  sporecap: { bark: 0x6a5a7a, barkHi: 0x8a7a9a, cut: 0xd8c8a8, heart: 0xb85aa8, ring: 0x5a4a68 },
  bloodthorn: { bark: 0x6a1418, barkHi: 0x8a2024, cut: 0xc84a4a, heart: 0x8a1018, ring: 0x4a0a0e },
  soulroot: { bark: 0x3a3448, barkHi: 0x524a64, cut: 0xa8c8d8, heart: 0x7ae0d0, ring: 0x2a2438 },
  stormcrown: { bark: 0x4a5468, barkHi: 0x66728a, cut: 0xd8e0f0, heart: 0x8ac8ff, ring: 0x3a4458 },
  crystalheart: { bark: 0x8aa8c8, barkHi: 0xb8d0e8, cut: 0xe8f4ff, heart: 0x9ae8ff, ring: 0x6a88a8 },
  voidshade: { bark: 0x1a1424, barkHi: 0x2a2238, cut: 0x5a4a7a, heart: 0x8a5aff, ring: 0x120e1a },
  worldheart: { bark: 0x7a5a34, barkHi: 0x96723e, cut: 0xf0d890, heart: 0x8ae07a, ring: 0x5a4024 },
};

/** Fresh-cut stump left when a tree is felled. */
export function buildWoodStump(kind, seed = 1) {
  const w = WOOD[kind] || WOOD.oak;
  const M = new VoxelModel(16, 8, 16);
  const c = 8;
  for (let y = 0; y < 5; y++) {
    for (let z = 0; z < 16; z++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
        const r = y < 2 ? 5.4 : 4.4;
        if (d > r) continue;
        if (y === 4) {
          const band = Math.floor(d);
          M.set(x, y, z, d < 1.2 ? w.heart : band % 2 === 0 ? w.cut : shade(w.cut, 0.86));
        } else if (kind === 'birch' && y === 3) M.set(x, y, z, 0x2a2622);
        else M.set(x, y, z, J(shade(w.bark, hash3(x, 0, z, seed) > 0.6 ? 0.86 : 1), x, y, z, seed, 0.08));
      }
  }
  return bundle([[M, 0.11, c, 0, c]]);
}

/** Crossed logs and a bright flame. Logs and flame are separate so the fire can flicker. */
export function buildCampfire(kind = 'birch') {
  const w = WOOD[kind] || WOOD.oak;
  const logs = new VoxelModel(20, 8, 20);
  const lay = (x0, z0, x1, z1, y) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const z = Math.round(z0 + ((z1 - z0) * i) / n);
      for (let dy = 0; dy < 3; dy++)
        for (let t = -1; t <= 1; t++) {
          const across = Math.abs(x1 - x0) > Math.abs(z1 - z0);
          const px = across ? x : x + t;
          const pz = across ? z + t : z;
          const end = i < 2 || i > n - 2;
          logs.set(px, y + dy, pz, end ? (dy === 1 ? w.cut : w.ring) : dy === 2 ? w.barkHi : w.bark);
        }
    }
  };
  lay(3, 7, 16, 12, 0);
  lay(4, 13, 15, 6, 1);
  const flame = new VoxelModel(20, 16, 20);
  const hot = [0xfff6c0, 0xffc24a, 0xff6a18, 0xffe080];
  for (let y = 3; y < 14; y++) {
    const r = y < 6 ? 2.4 : Math.max(0.4, 2.5 - (y - 5) * 0.28);
    for (let z = 6; z <= 13; z++)
      for (let x = 6; x <= 13; x++) {
        if (Math.hypot(x - 9.5, z - 9.5) > r) continue;
        if (hash3(x, y, z, 70) < 0.25 && y > 6) continue;
        flame.set(x, y, z, hot[(x + y + z) % hot.length], true);
      }
  }
  return {
    logs: bundle([[logs, 0.07, 10, 0, 10]]),
    flame: bundle([[flame, 0.07, 10, 0, 10]]),
  };
}

function logStack(kind) {
  const w = WOOD[kind];
  const seed = kind === 'birch' ? 11 : kind === 'maple' ? 13 : kind === 'oak' ? 12 : 14 + Object.keys(WOOD).indexOf(kind);
  const M = new VoxelModel(24, 16, 16);
  const one = (y0, z0) => {
    for (let x = 2; x < 22; x++)
      for (let y = 0; y < 5; y++)
        for (let z = 0; z < 5; z++) {
          const dy = y - 2;
          const dz = z - 2;
          if (dy * dy + dz * dz > 5.3) continue;
          const end = x < 4 || x > 19;
          const ring = Math.hypot(dy, dz);
          let c = end ? (ring < 1.15 ? w.heart : ring < 2 ? w.cut : w.ring) : y === 4 ? w.barkHi : w.bark;
          if (!end && kind === 'birch' && y === 1 && z === 2 && x % 4 === 0) c = 0x2a2622;
          M.set(x, y0 + y, z0 + z, J(c, x, y, z, seed, 0.06));
        }
  };
  one(0, 5);
  one(3, 1);
  one(3, 8);
  return [M, 0.045, 12, 0, 8];
}


/** New coastal and charter catches: each silhouette reads distinctly in the bag and catch view. */
function coastalFishModel(kind) {
  const styles = {
    baitfish: [22, 3, 0.5, 0x669aa3, 0xcddde0, 0x3f7581, 111],
    grouper: [34, 8, 0.82, 0x836a53, 0xc9ad84, 0x5d4938, 112],
    giant_eel: [56, 3, 0.48, 0x344b47, 0xb5b29a, 0x263b35, 113],
  };
  const [L, rh, wide, back, belly, fin, seed] = styles[kind];
  const { M, x0, cy, cz } = fishBody({
    L, rh, wide, sz: kind === 'grouper' ? 16 : 10, seed, tailLen: 10,
    prof: (t) => (rh - 0.6) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), kind === 'giant_eel' ? 0.25 : 0.65) + 0.6,
    paint: (u, t, x, y, z) => u > 0.15
      ? kind === 'grouper' && hash3(x, y, z, seed) > 0.83 ? shade(back, 0.65) : back
      : u > -0.4 ? shade(back, 1.18) : belly,
  });
  const mid = Math.round(cz);
  for (let k = 0; k < (kind === 'giant_eel' ? 37 : 10); k++) {
    const x = x0 + 8 + k;
    const height = kind === 'giant_eel' ? 3 : Math.round(4 * Math.sin(Math.PI * k / 10));
    for (let d = 0; d < height; d++) M.set(x, cy + rh - 1 + d, mid, fin);
  }
  fishTail(M, x0 + L, cy, [mid - 1, mid], 7, kind === 'giant_eel' ? 3 : 7, kind === 'giant_eel' ? 3 : 7, fin, seed + 1);
  fishEyes(M, x0 + 3, cy + 1);
  return [M, kind === 'baitfish' ? 0.08 : 0.05, Math.floor((x0 + L) / 2), cy, cz];
}

function crustaceanModel(crab = false) {
  const M = new VoxelModel(42, 18, 38);
  const shell = crab ? 0xc85a39 : 0x9e533b;
  blob(M, 21, 9, 19, crab ? 9 : 6, 5, crab ? 9 : 11,
    (x, y, z) => J(y > 9 ? shell : shade(shell, 0.7), x, y, z, 121, 0.07), 121, 0.18);
  if (!crab) {
    for (let k = 0; k < 5; k++) blob(M, 21, 7, 27 + k * 2, 4 - k * 0.35, 2, 2, shade(shell, 0.9 - k * 0.08), 122 + k);
  }
  for (const side of [-1, 1]) {
    const sx = 21 + side * 7;
    for (let leg = 0; leg < 4; leg++) {
      const z = 10 + leg * 5;
      for (let d = 0; d < 10; d++) M.set(sx + side * d, 8 - Math.floor(d * 0.5), z + (d > 5 ? 1 : 0), shell);
    }
    for (let d = 0; d < 11; d++) M.set(21 + side * d, 10, 8 - Math.floor(d * 0.4), shell);
    blob(M, 21 + side * 13, 8, 5, crab ? 5 : 4, 3, 4, shell, 133 + side);
    M.set(17 + side * 3, 13, 8, 0x101f25);
  }
  return [M, 0.045, 21, 8, 19];
}

function jellyfishModel() {
  const M = new VoxelModel(34, 36, 34);
  const cx = 17, cz = 17;
  for (let y = 18; y <= 28; y++) {
    const r = 12 * Math.sqrt(Math.max(0, 1 - ((y - 19) / 12) ** 2));
    for (let z = 4; z < 30; z++) for (let x = 4; x < 30; x++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d <= r && (y === 18 || d > r - 2 || hash3(x, y, z, 141) > 0.5))
        M.set(x, y, z, d > r - 2 ? 0xd6a6d9 : 0xa9d1df);
    }
  }
  for (let a = 0; a < 12; a++) {
    const angle = a * Math.PI / 6;
    const x = cx + Math.round(Math.cos(angle) * 9);
    const z = cz + Math.round(Math.sin(angle) * 9);
    for (let y = 2 + (a % 4) * 2; y < 19; y++) M.set(x + Math.round(Math.sin(y * 0.5 + a)), y, z, a % 2 ? 0xd4a3d5 : 0x8dcbd9);
  }
  return [M, 0.055, cx, 15, cz];
}

function seaTurtleModel() {
  const M = new VoxelModel(40, 18, 38);
  blob(M, 20, 10, 19, 12, 6, 10, (x, y, z) => {
    const plate = (Math.floor(x / 5) + Math.floor(z / 5)) & 1;
    return y > 10 ? (plate ? 0x617a4d : 0x8a9d5e) : 0xd0bd83;
  }, 151, 0.12);
  blob(M, 6, 8, 19, 5, 4, 4, 0x92a36e, 152);
  for (const side of [-1, 1]) {
    M.set(4, 10, 19 + side * 3, 0x171b14);
    for (const x of [12, 28]) for (let d = 0; d < 9; d++)
      M.set(x + (x > 20 ? d : -d), 7 - Math.floor(d * 0.3), 19 + side * (9 + d), 0x819661);
  }
  return [M, 0.052, 20, 8, 19];
}

function giantSquidModel() {
  const M = new VoxelModel(70, 25, 34);
  blob(M, 22, 12, 17, 17, 8, 9, (x, y, z) =>
    x > 20 && x % 6 === 0 ? 0xb55368 : 0x8d3857, 161, 0.15);
  blob(M, 42, 11, 17, 6, 6, 6, 0xb76578, 162);
  for (const side of [-1, 1]) {
    M.set(40, 14, 17 + side * 5, 0xf1d98c);
    M.set(41, 14, 17 + side * 5, 0x181b21);
  }
  for (let a = 0; a < 9; a++) {
    const z0 = 7 + a * 2;
    for (let x = 45; x < 69; x++) {
      const z = z0 + Math.round(Math.sin((x - 45) * 0.24 + a) * 2);
      const y = 9 + Math.round(Math.sin((x - 45) * 0.17 + a) * 3);
      M.set(x, y, z, a % 2 ? 0xb76578 : 0x8d3857);
      if (x % 5 === 0) M.set(x, y - 1, z, 0xe4b4a5);
    }
  }
  return [M, 0.045, 34, 10, 17];
}

/** Recolour a fresh fish model: gold-brown for the grill, charcoal when it burns. */
function tintFish(id, mode) {
  const [M, size, ox, oy, oz] = GOODS_MODELS[id]();
  const data = M.data;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (!v) continue;
    const r0 = (v >> 16) & 255;
    const g0 = (v >> 8) & 255;
    const b0 = v & 255;
    const l = r0 * 0.3 + g0 * 0.5 + b0 * 0.2;
    let r;
    let g;
    let b;
    if (mode === 'cooked') {
      r = Math.min(255, Math.round(l * 1.05 + 68));
      g = Math.min(255, Math.round(l * 0.55 + 28));
      b = Math.min(255, Math.round(l * 0.16 + 8));
    } else {
      const z = Math.floor(i / (M.sx * M.sy));
      const rem = i - z * M.sx * M.sy;
      const y = Math.floor(rem / M.sx);
      const x = rem - y * M.sx;
      const crack = hash3(x, y, z, 91);
      if (crack > 0.9) {
        r = 22;
        g = 16;
        b = 12;
      } else if (crack > 0.84 && l > 120) {
        r = 168;
        g = 64;
        b = 22;
      } else {
        const ash = 58 + l * 0.22;
        r = Math.round(ash + 16);
        g = Math.round(ash * 0.72 + 10);
        b = Math.round(ash * 0.48 + 6);
      }
    }
    data[i] = (v & ~0xffffff) | (r << 16) | (g << 8) | b;
  }
  return [M, size, ox, oy, oz];
}

const GOODS_MODELS = {
  ...Object.fromEntries(METALS.filter((m) => m.ore).map((m) => [m.oreId, () => oreChunk(m.id)])),
  ...Object.fromEntries(SPECIAL_ORE_LIST.map((ore) => [ore.ore, () => oreChunk(ore.id)])),
  ...Object.fromEntries(PRECIOUS_LIST.map((p) => [p.ore, () => oreChunk(p.id)])),
  coal: () => oreChunk('coal'),
  beetlewhistle: () => tuskWhistle(0x681c36, 0xff3456),
  raptorwhistle: () => tuskWhistle(0x125253, 0x61ffde),
  bones: bonesModel,
  potion_medium: () => potionBottle('potion_medium'),
  potion_large: () => potionBottle('potion_large'),
  potion_great: () => potionBottle('potion_great'),
  shrimp: shrimpModel,
  trout: troutModel,
  pikeminnow: pikeMinnowModel,
  salmon: salmonModel,
  pike: pikeModel,
  sturgeon: sturgeonModel,
  tuna: tunaModel,
  stingray: stingrayModel,
  tigershark: tigerSharkModel,
  baitfish: () => coastalFishModel('baitfish'),
  grouper: () => coastalFishModel('grouper'),
  giant_eel: () => coastalFishModel('giant_eel'),
  lobster: () => crustaceanModel(false),
  king_crab: () => crustaceanModel(true),
  jellyfish: jellyfishModel,
  sea_turtle: seaTurtleModel,
  giant_squid: giantSquidModel,
  cooked_shrimp: () => tintFish('shrimp', 'cooked'),
  cooked_trout: () => tintFish('trout', 'cooked'),
  cooked_pikeminnow: () => tintFish('pikeminnow', 'cooked'),
  cooked_salmon: () => tintFish('salmon', 'cooked'),
  cooked_pike: () => tintFish('pike', 'cooked'),
  cooked_sturgeon: () => tintFish('sturgeon', 'cooked'),
  cooked_tuna: () => tintFish('tuna', 'cooked'),
  cooked_stingray: () => tintFish('stingray', 'cooked'),
  cooked_tigershark: () => tintFish('tigershark', 'cooked'),
  burnt_shrimp: () => tintFish('shrimp', 'burnt'),
  burnt_trout: () => tintFish('trout', 'burnt'),
  burnt_pikeminnow: () => tintFish('pikeminnow', 'burnt'),
  burnt_salmon: () => tintFish('salmon', 'burnt'),
  burnt_pike: () => tintFish('pike', 'burnt'),
  burnt_sturgeon: () => tintFish('sturgeon', 'burnt'),
  burnt_tuna: () => tintFish('tuna', 'burnt'),
  burnt_stingray: () => tintFish('stingray', 'burnt'),
  burnt_tigershark: () => tintFish('tigershark', 'burnt'),
  ...Object.fromEntries(['baitfish','grouper','giant_eel','lobster','king_crab','jellyfish','sea_turtle','giant_squid'].flatMap((id) => [
    [`cooked_${id}`, () => tintFish(id, 'cooked')],
    [`burnt_${id}`, () => tintFish(id, 'burnt')],
  ])),
  burnt_fish: () => tintFish('trout', 'burnt'),
  birch_logs: () => logStack('birch'),
  oak_logs: () => logStack('oak'),
  maple_logs: () => logStack('maple'),
  ...Object.fromEntries(Object.keys(WOOD).filter((k) => !['birch', 'oak', 'maple'].includes(k)).map((k) => [`${k}_logs`, () => logStack(k)])),
  bloodthorn_sap: () => potionBottle('bloodthorn_sap'),
  ...Object.fromEntries(METALS.map((m) => [m.barId, () => ingot(m)])),
  ...Object.fromEntries(PRECIOUS_LIST.map((p) => [p.bar, () => ingot(p)])),
  ...Object.fromEntries(METALS.flatMap((m) => [
    [headIdFor(m.id), () => arrowHead(m.theme.plateHi, m.theme.plateLo)],
    [arrowIdFor(m.id), () => ironArrow(m.theme.plateHi, m.theme.plateLo)],
  ])),
  feather,
  birch_shaft: () => arrowShaft('birch'),
  oak_shaft: () => arrowShaft('oak'),
  maple_shaft: () => arrowShaft('maple'),
  arrow_shaft: () => arrowShaft('birch'),
  quiver: quiverModel,
  __debug_pouch: trophyPouch,
  ...Object.fromEntries(ESSENCE_GRADES.map((e) => [e.id, () => essenceCrystal(e.hi, e.lo, e.grade)])),
};

/** An essence crystal: a double-pointed shard, taller and brighter with each grade. */
function essenceCrystal(hi, lo, grade = 1) {
  const h = 8 + grade * 2;
  const M = new VoxelModel(12, h + 2, 12);
  const mid = Math.floor(h / 2);
  for (let y = 0; y < h; y++) {
    const r = Math.max(0, Math.round(4 - (Math.abs(y - mid) * 4) / mid));
    M.box(6 - r, y + 1, 6 - r, 7 + r, y + 2, 7 + r, (x, yy, z) => J(x + z > 12 || yy > mid + 1 ? hi : mix(hi, lo, 0.55), x, yy, z, 5, 0.06), true);
  }
  M.box(5, mid, 5, 8, mid + 2, 8, 0xffffff, true);
  return [M, 0.06, 6, 0, 6];
}

function trophyPouch() {
  const M = new VoxelModel(16, 16, 14);
  M.box(3, 1, 3, 13, 10, 11, (x, y, z) => J(y > 8 ? 0xd4a84a : 0x8a4a1c, x, y, z, 9, 0.05));
  M.box(5, 10, 5, 11, 13, 9, 0x5a3010);
  M.box(7, 12, 6, 9, 15, 8, 0xffd23f);
  return [M, 0.055, 8, 0, 7];
}

/**
 * A cast ingot: a tapered block with bevelled edges, a poured top with shrink pits along its spine, sides darkening
 * to the foot, bright rims where the light catches, and the smith's stamp sunk in the top. Rune bars carry glowing
 * runes in the stamp; dragonite smoulders through cracks in its top.
 */
function ingot(metal) {
  const t = metal.theme;
  const hi = t.plateHi;
  const lo = t.plateLo;
  const mid = t.plate ?? mix(hi, lo, 0.5);
  const L = 20;
  const W = 6;
  const H = 8;
  const M = new VoxelModel(L * 2 + 2, H + 1, W * 2 + 2);
  const seed = 40 + metal.id.length * 7;
  const stamp = (x, z) => Math.abs(x + 0.5) <= 5 && Math.abs(z + 0.5) <= 2.2;
  const mark = (x, z) => {
    // The stamp's raised mark: a bar between two dots, the same on every bar of a metal, turned by its rank.
    const k = METALS.indexOf(metal);
    const xx = x + 0.5;
    const zz = z + 0.5;
    if (k % 2 === 0) return (Math.abs(zz) < 0.6 && Math.abs(xx) < 2.6) || (Math.abs(zz) < 0.6 && Math.abs(Math.abs(xx) - 4) < 0.6);
    return (Math.abs(xx) < 0.6 && Math.abs(zz) < 1.6) || (Math.abs(zz) < 0.6 && Math.abs(Math.abs(xx) - 2.5) < 0.6);
  };
  for (let y = 0; y < H; y++) {
    const f = y / (H - 1);
    const hl = L - 0.5 - 3.5 * f;
    const hw = W - 0.3 - 1.6 * f;
    for (let z = -W; z < W; z++) {
      for (let x = -L; x < L; x++) {
        const dx = hl - Math.abs(x + 0.5);
        const dz = hw - Math.abs(z + 0.5);
        if (dx < 0 || dz < 0) continue;
        const rim = y === H - 1 || y === 0;
        if (dx + dz < (rim ? 1.6 : 0.9)) continue;
        const top = y === H - 1;
        if (top && stamp(x, z) && !mark(x, z)) continue;
        let c;
        if (top) {
          // The poured face: bright, with a grain across it, shrink pits down its spine and bright rims.
          const pit = Math.abs(z + 0.5) < 1.2 && hash3(x, y, z, seed) > 0.82;
          c = pit ? shade(mid, 0.78) : mix(hi, mid, 0.18 + 0.18 * hash3(x >> 1, 0, z, seed + 1));
          if (dx < 1.4 || dz < 1.4) c = mix(hi, 0xffffff, 0.22);
          if (stamp(x, z)) c = mix(hi, 0xffffff, 0.35);
        } else if (y === H - 2 && stamp(x, z)) {
          c = shade(lo, 0.62);
        } else {
          // The sides: lit near the top, darkening toward the foot; the ends a shade darker than the long sides.
          c = mix(lo, mid, 0.25 + 0.75 * f);
          // A soft band of reflected light along the long sides.
          if (y >= H - 4 && y <= H - 3 && dx > 3) c = mix(c, hi, 0.3);
          if (dx < 1.1) c = shade(c, 0.86);
          if (y === H - 2 && (dx < 1.2 || dz < 1.2)) c = mix(c, hi, 0.45);
        }
        let glow = false;
        if (metal.id === 'rune' && top && stamp(x, z)) {
          c = 0xd8c8ff;
          glow = true;
        }
        if (metal.id === 'dragonite' && top && !stamp(x, z) && Math.abs(Math.sin(x * 0.7 + z * 1.3)) < 0.12 && hash3(x, 0, z, seed + 3) > 0.35) {
          c = 0xff7a1a;
          glow = true;
        }
        M.set(x + L + 1, y, z + W + 1, glow ? c : J(c, x, y, z, seed + 2, 0.035), glow);
      }
    }
  }
  return [M, 0.025, L + 1, 0, W + 1];
}

/**
 * An arrowhead, socket to point along x, matching the head on a fletched arrow (ironArrow below and the flying arrow
 * in src/systems/arrowMesh.js): a hollow socket collar with a bright binding ring, a short neck, a flat leaf
 * broadhead with honed bright edges and point, a raised spine down the middle, and two barbs swept back from the
 * blade's shoulders past the socket.
 */
function arrowHead(metal = 0xb7c0c8, metalLo = null) {
  const lo = metalLo ?? shade(metal, 0.62);
  const hi = mix(metal, 0xffffff, 0.5);
  const M = new VoxelModel(36, 22, 8);
  const cy = 10;
  const cz = 3;
  // Socket: a square collar of darker metal, hollow at the back where the shaft goes in.
  M.box(2, cy - 2, cz - 1, 11, cy + 4, cz + 3, (x, y, z) => J(y === cy + 3 ? mix(lo, metal, 0.4) : lo, x, y, z, 5, 0.05));
  M.carve(2, cy - 1, cz, 4, cy + 3, cz + 2);
  M.box(3, cy - 1, cz, 4, cy + 3, cz + 2, 0x16171a);
  // A bright binding ring and a rivet through the collar.
  M.box(8, cy - 2, cz - 1, 10, cy + 4, cz + 3, (x, y, z) => J(mix(metal, hi, 0.3), x, y, z, 4, 0.04));
  M.set(5, cy + 3, cz + 1, hi);
  // The neck narrows from the socket into the blade.
  M.box(11, cy - 1, cz, 13, cy + 3, cz + 2, lo);
  // The blade: a leaf, widest a third of the way along, two voxels thick; honed edges and the point catch the light.
  const half = [3, 4, 5, 6, 7, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0];
  const x0 = 13;
  for (let i = 0; i < half.length; i++) {
    const x = x0 + i;
    const w = half[i];
    const tip = i >= half.length - 3;
    for (let y = cy - w; y < cy + 2 + w; y++) {
      const out = Math.min(y - (cy - w), cy + 1 + w - y);
      const c = tip || out === 0 ? hi : out === 1 ? mix(metal, hi, 0.28) : J(metal, x, y, cz, 5, 0.04);
      M.box(x, y, cz, x + 1, y + 1, cz + 2, c);
    }
    // The raised spine: one voxel proud on either face, down the middle of the blade.
    if (i < half.length - 2) for (const z of [cz - 1, cz + 2]) M.box(x, cy, z, x + 1, cy + 2, z + 1, i < 2 ? lo : mix(metal, hi, 0.35));
  }
  // Barbs: from the blade's shoulders, swept back past the socket.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const x = x0 + 1 - k;
      // Two voxels deep, so each step of the sweep shares a face with the last and the barb reads as one spur.
      const y = s < 0 ? cy - 4 - Math.ceil(k * 0.6) : cy + 4 + Math.ceil(k * 0.6);
      M.box(x, y, cz, x + 1, y + 2, cz + 2, (bx, by) => (k === 4 || by === (s < 0 ? y : y + 1) ? mix(lo, hi, 0.45) : lo));
    }
  }
  return [M, 0.034, 18, 0, 4];
}

function arrowShaft(kind = 'birch') {
  const w = WOOD[kind] || WOOD.birch;
  const M = new VoxelModel(22, 6, 6);
  M.box(1, 2, 2, 18, 4, 4, (x, y, z) => J(w.heart, x, y, z, 6, 0.05));
  M.box(16, 1, 2, 20, 5, 4, w.bark);
  return [M, 0.05, 11, 0, 3];
}

function feather() {
  const M = new VoxelModel(18, 10, 6);
  M.box(1, 4, 2, 5, 6, 4, 0xe7d2a4);
  for (let x = 4; x <= 16; x++) {
    const w = Math.max(0, 4 - Math.floor((x - 4) / 3));
    M.box(x, 5 - w, 2, x, 5 + w, 3, x % 2 ? 0xfffaf0 : 0xe4e0d4);
  }
  M.set(17, 5, 2, 0xfffaf0);
  return [M, 0.055, 9, 0, 3];
}

/**
 * A fletched arrow, nock to point along x: a two-voxel shaft with wood grain and painted cresting, three swept
 * feather vanes (a red cock feather standing up, two cream hen feathers either side), a dark split nock, and a
 * socketed leaf broadhead of the arrow's metal with honed edges, a raised spine and two barbs.
 */
function ironArrow(metal = 0xd7dee6, metalLo = null) {
  const lo = metalLo ?? shade(metal, 0.62);
  const hi = mix(metal, 0xffffff, 0.5);
  const M = new VoxelModel(66, 12, 10);
  const cy = 5;
  const cz = 4;
  // Shaft: a long two-voxel dowel with a lighter top face and a darker grain line now and then.
  M.box(5, cy, cz, 52, cy + 2, cz + 2, (x, y, z) => J(x % 9 === 4 ? 0xa97c46 : y === cy + 1 ? 0xd9b37c : 0xc29256, x, y, z, 7, 0.05));
  // Cresting: red, black, red rings just ahead of the feathers.
  M.box(20, cy - 1, cz - 1, 21, cy + 3, cz + 3, 0xc8321e);
  M.box(21, cy - 1, cz - 1, 22, cy + 3, cz + 3, 0x24160c);
  M.box(22, cy - 1, cz - 1, 23, cy + 3, cz + 3, 0xc8321e);
  // Nock: a dark cap with a slot cut for the string.
  M.box(2, cy - 1, cz - 1, 5, cy + 3, cz + 3, 0x2a2a30);
  M.carve(2, cy, cz, 4, cy + 2, cz + 2);
  M.box(4, cy, cz, 5, cy + 2, cz + 2, 0x3a3a42);
  // Three vanes: the red cock feather straight up, two cream hens down either side, low and swept.
  const vaneH = (x) => (x < 6 ? 0 : x <= 7 ? x - 4 : x <= 13 ? 3 : Math.max(0, 17 - x));
  for (let x = 6; x <= 16; x++) {
    const h = vaneH(x);
    if (!h) continue;
    for (let k = 1; k <= h; k++) M.set(x, cy + 1 + k, cz, k === h ? 0xff7656 : J(0xd23c26, x, k, cz, 3, 0.06));
    for (const side of [-1, 1]) {
      for (let k = 1; k <= h; k++) {
        const z = side < 0 ? cz - k : cz + 1 + k;
        const y = cy - Math.ceil(k / 2) + 1;
        M.set(x, y, z, k === h ? 0xfffaf0 : J(0xe9dfc4, x, y, z, 4, 0.05));
      }
    }
  }
  // Socket: a short collar of dark metal where the head is set on the shaft.
  M.box(52, cy - 1, cz - 1, 54, cy + 3, cz + 3, (x, y, z) => J(lo, x, y, z, 5, 0.05));
  M.box(54, cy, cz, 55, cy + 2, cz + 2, lo);
  // The head: a flat leaf standing up, two voxels thick, bright along its honed edges and point.
  const half = [1, 2, 3, 3, 3, 2, 2, 1, 1, 0];
  for (let i = 0; i < half.length; i++) {
    const x = 55 + i;
    const w = half[i];
    for (let y = cy - w; y < cy + 2 + w; y++) {
      const edge = y === cy - w || y === cy + 1 + w || i >= half.length - 2;
      M.box(x, y, cz, x + 1, y + 1, cz + 2, edge && i >= 2 ? hi : y === cy || y === cy + 1 ? mix(metal, hi, 0.25) : J(metal, x, y, cz, 5, 0.04));
    }
  }
  // Barbs swept back from the blade's shoulders, past the socket.
  for (const [y, dy] of [[cy - 3, -1], [cy + 4, 1]]) {
    M.box(54, y, cz, 56, y + 1, cz + 2, lo);
    M.box(53, y + dy, cz, 54, y + dy + 1, cz + 2, lo);
  }
  return [M, 0.025, 33, 0, 5];
}

function quiverModel() {
  const M = new VoxelModel(16, 22, 12);
  M.box(4, 1, 3, 12, 18, 9, (x, y, z) => J(y % 3 === 0 ? 0x8a5a32 : 0x6a4328, x, y, z, 8, 0.05));
  M.box(5, 16, 4, 11, 20, 8, 0xf4efe4);
  for (let i = 0; i < 4; i++) M.box(6 + i, 18, 5, 6 + i, 21, 6, 0xd7dee6);
  M.box(3, 8, 4, 4, 12, 8, 0x9aa3ab);
  M.box(12, 8, 4, 13, 12, 8, 0x9aa3ab);
  return [M, 0.045, 8, 0, 6];
}


/** Animate a catch mesh during its flight from water to hunter; u runs from 0 to 1. */
export function poseFishingCatch(mesh, fishId, u, time = 0) {
  if (!mesh) return;
  const a = Math.sin(u * Math.PI), phase = time * 12;
  switch (fishId) {
    case 'baitfish':
      mesh.rotation.z = Math.sin(phase * 2) * 0.42 * a;
      mesh.rotation.y += Math.sin(phase) * 0.25 * a;
      break;
    case 'sturgeon':
      mesh.rotation.x = Math.sin(phase * 0.7) * 0.3 * a;
      mesh.rotation.z = Math.sin(phase * 1.4) * 0.36 * a;
      mesh.position.y += 0.22 * Math.sin(phase * 0.6) * a;
      break;
    case 'grouper':
      mesh.rotation.z = Math.sin(phase * 0.7) * 0.25 * a;
      mesh.position.y += Math.sin(phase) * 0.12 * a;
      break;
    case 'lobster':
      mesh.rotation.x = Math.sin(phase * 1.4) * 0.2 * a;
      mesh.rotation.z = Math.sin(phase) * 0.3 * a;
      break;
    case 'king_crab':
      mesh.rotation.y += Math.sin(phase * 0.9) * 0.32 * a;
      mesh.rotation.z = Math.sin(phase * 1.5) * 0.18 * a;
      break;
    case 'giant_eel':
      mesh.rotation.z = Math.sin(phase * 1.1) * 0.55 * a;
      mesh.rotation.x = Math.sin(phase * 0.6) * 0.25 * a;
      break;
    case 'jellyfish':
      mesh.userData.catchBaseScale ??= mesh.scale.x;
      mesh.scale.setScalar(mesh.userData.catchBaseScale * (1 + Math.sin(phase) * 0.13 * a));
      mesh.position.y += Math.sin(phase * 0.5) * 0.16 * a;
      break;
    case 'sea_turtle':
      mesh.rotation.z = Math.sin(phase * 0.45) * 0.2 * a;
      mesh.rotation.x = Math.sin(phase * 0.9) * 0.15 * a;
      break;
    case 'giant_squid':
      mesh.rotation.z = Math.sin(phase * 0.8) * 0.4 * a;
      mesh.rotation.x = Math.sin(phase * 1.3) * 0.24 * a;
      break;
    default:
      break;
  }
}

export function hasGoodsModel(id) {
  return !!GOODS_MODELS[id];
}

/** [model, size, ox, oy, oz] for a carried good, so callers pick the mesh builder. */
export function goodsVoxels(id) {
  const fn = GOODS_MODELS[id] || GOODS_MODELS.__debug_pouch;
  const out = fn();
  return Array.isArray(out) ? out : GOODS_MODELS.__debug_pouch();
}
