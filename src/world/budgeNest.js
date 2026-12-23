import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { bundle } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { BUDGE_NEST as V, budgeNestFloor } from '../data/budgeNest.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
/** The cloud sea the mountain rises out of, well below the path. */
const CLOUD_Y = -5;
/** How deep the cliffs drop beside the path before the cloud hides them. */
const VOID_H = -14;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

const NEST = { bark: 0x5a3b22, barkHi: 0x7a5432, barkLo: 0x3e2715, twig: 0x8c6a3e, mud: 0x4a3a26, leaf: 0x4f9a3a, leafHi: 0x7cc25a, feather: 0xe8f2dc, down: 0xbfe39a };
const EGG = { shell: 0xf6e9bf, shellHi: 0xfff9dc, spot: 0x269677, spotLo: 0x125345 };

/** The nest's floor plan: open ground (the path, its ledges, the summit and the entry ledge). Pure, so tests can check it. */
export function planBudgeNest() {
  const open = new Uint8Array(W * D);
  const summit = new Uint8Array(W * D);
  const sx = V.summit.x - OX;
  const sz = V.summit.z - OZ;
  const entry = (x, z) => x >= 26 && x < 38 && z >= 117 && z < D;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 41);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.8;
      for (const [px, pz, pr] of V.ledges) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.8) isOpen = true;
      if (entry(x, z)) isOpen = true;
      if (Math.hypot(cx - sx, cz - sz) < V.summit.r + (n - 0.5) * 1.4) {
        isOpen = true;
        summit[i] = 1;
      }
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entry(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) summit[i] = 0;
    }
  }
  return { open, summit };
}

/** True when a point is on the nest's own ring of branches (not walkable), leaving the opening toward the path. */
export function onNestRing(x, z) {
  const R = V.ring;
  const d = Math.hypot(x - R.x, z - R.z);
  if (Math.abs(d - R.r) > 1.6) return false;
  const a = Math.atan2(z - R.z, x - R.x);
  let off = Math.abs(a - Math.PI / 2);
  if (off > Math.PI) off = Math.PI * 2 - off;
  return off > R.gap;
}

/* ------------------------------- voxel props ------------------------------- */

/** A length of the nest wall: a ridge of packed mud and woven branches with sticks jutting out, leaves and feathers caught in it. */
function buildNestWall(seed) {
  const L = 64;
  const T = 30;
  const H = 30;
  const M = new VoxelModel(L, H, T);
  const ridge = (x, z) => {
    const u = (z + 0.5 - T / 2) / (T / 2);
    const end = Math.min(1, Math.min(x + 6, L + 6 - x) / 14);
    return (H - 6) * (1 - u * u) * (0.75 + end * 0.25) + (vnoise(x * 0.2, z * 0.2, seed) - 0.5) * 4;
  };
  for (let x = 0; x < L; x++) {
    for (let z = 0; z < T; z++) {
      const top = ridge(x, z);
      const moss = vnoise(x * 0.11, z * 0.13, seed + 30);
      for (let y = 0; y < top; y++) {
        // Bands of branches woven at three slants, a block at a time.
        const slant = Math.floor(hash3(x >> 3, y >> 2, z >> 3, seed) * 3);
        const along = slant === 0 ? x + y : slant === 1 ? x - y : x + z;
        const stick = Math.floor(along / 2) % 3;
        const skin = y > top - 2;
        let c = stick === 0 ? NEST.bark : stick === 1 ? NEST.barkHi : NEST.twig;
        if (!skin && hash3(x, y, z, seed + 1) > 0.6) c = NEST.mud;
        if (y > top - 5 && moss > 0.54) {
          c = !skin ? 0x375728 : moss > 0.71 ? 0x89ad3e : 0x60842b;
        } else if (skin && (z + Math.round(3 * Math.sin(x * 0.19 + seed))) % 5 === 0) {
          c = 0xd39a47;
        }
        if (skin && hash3(x, y, z, seed + 4) > 0.985) c = NEST.feather;
        M.set(x, y, z, J(c, x, y, z, seed, 0.07));
      }
    }
  }
  // Sticks jutting out of the wall at all angles.
  for (let k = 0; k < 34; k++) {
    const x0 = 4 + hash3(k, 1, seed, 5) * (L - 8);
    const z0 = 4 + hash3(k, 2, seed, 5) * (T - 8);
    const y0 = ridge(Math.floor(x0), Math.floor(z0)) * (0.4 + hash3(k, 3, seed, 5) * 0.5);
    const a = hash3(k, 4, seed, 5) * Math.PI * 2;
    const tilt = 0.15 + hash3(k, 5, seed, 5) * 0.8;
    const len = 8 + hash3(k, 6, seed, 5) * 14;
    const col = hash3(k, 7, seed, 5) > 0.5 ? NEST.barkLo : NEST.twig;
    for (let s = 0; s < len; s++) {
      const x = x0 + Math.cos(a) * Math.cos(tilt) * s;
      const y = y0 + Math.sin(tilt) * s;
      const z = z0 + Math.sin(a) * Math.cos(tilt) * s;
      if (x < 0 || z < 0 || x >= L || z >= T || y >= H) break;
      M.set(x, y, z, J(col, x | 0, y | 0, z | 0, seed + 6, 0.05));
      if (s < len * 0.5) M.set(x, y + 1, z, J(col, x | 0, y | 0, z | 0, seed + 7, 0.05));
      if (s > len - 3 && hash3(k, s, seed, 8) > 0.5) M.set(x, y + 1, z, NEST.leafHi);
    }
  }
  return bundle([[M, 0.14, L / 2, 0, T / 2]]);
}

/** A clutch egg on a shallow cup of curled straw. Keep its original height and footprint. */
function buildEgg(seed) {
  const M = new VoxelModel(52, 44, 52);
  for (let z = 0; z < 52; z++) for (let x = 0; x < 52; x++) {
    const d = Math.hypot(x - 25.5, z - 25.5);
    if (d > 25) continue;
    const a = Math.atan2(z - 25.5, x - 25.5);
    const weave = Math.sin(4 * a + d * 1.6 + seed);
    const h = 5 - Math.abs(d - 15) * 0.78 + weave * 1.6 + hash3(x, 0, z, seed);
    for (let y = 0; y < h; y++) {
      M.set(x, y, z, y < h - 2 ? NEST.bark : weave > 0.5 ? 0xffdc82 : weave > 0 ? 0xd39943 : NEST.twig);
    }
    if (d > 15) continue;
    for (let y = 0; y < 44; y++) {
      const t = (y + 0.5) / 44;
      const r = 14.8 * Math.sqrt(4 * t * (1 - t)) * (1.13 - t * 0.29);
      if (d > r) continue;
      // Wrap a jagged gold seam around the shell, with jade pooling near the base.
      const seam = 20 + 4 * Math.sin(5 * a + seed) + 2 * Math.sin(11 * a) + Math.sin(19 * a);
      const n = vnoise((x + y * 0.45) * 0.24, (z - y * 0.6) * 0.24, seed + 11);
      const jade = y < seam || n > 0.74;
      const c = jade ? (n > 0.45 ? EGG.spot : EGG.spotLo) : n > 0.6 ? EGG.shellHi : EGG.shell;
      const gap = Math.abs(y - seam);
      M.set(x, y, z, gap < 0.8 ? 0xfff793 : gap < 2 ? 0xd58429 : c, gap < 0.8);
    }
  }
  return bundle([[M, 0.05, 26, 0, 26]]);
}

/** Arching leaves and stems of alpine firebells. One mesh shared along the climb. */
function buildFirebells() {
  const M = new VoxelModel(24, 20, 24);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    for (let j = 0; j <= 10; j++) {
      const w = Math.min(j, 10 - j, 2);
      const y = 1 + j * (1.6 + (i % 3) * 0.22) - j * j * 0.15;
      for (let k = -w; k <= w; k++) {
        M.set(12 + Math.cos(a) * j - Math.sin(a) * k, y, 12 + Math.sin(a) * j + Math.cos(a) * k,
          k === 0 ? 0xbada50 : k < 0 ? 0x216544 : 0x459547);
      }
    }
  }
  for (const [x, z, h] of [[7, 12, 14], [13, 8, 17], [16, 15, 11]]) {
    for (let y = 0; y < h; y++) M.set(x, y, z, 0x38622b);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      M.set(x + dx, h, z + dz, 0xffac31);
      M.set(x + dx * 2, h + 1, z + dz * 2, 0xfa5725);
      M.set(x + dx * 2, h, z + dz * 2, 0xd33b16);
    }
    M.set(x, h + 1, z, 0xffef7b);
  }
  return bundle([[M, 0.065, 12, 0, 12]]);
}

/** A great crag rising out of the cloud sea far off: grey rock, snow on its crown. */
function buildCrag(seed) {
  const M = new VoxelModel(24, 60, 24);
  for (let y = 0; y < 60; y++) {
    const t = y / 59;
    const r = 11 * (1 - t) + 1 + (vnoise(y * 0.15, seed, seed) - 0.5) * 2.5;
    for (let z = 0; z < 24; z++) {
      for (let x = 0; x < 24; x++) {
        const dx = x + 0.5 - 12 + Math.sin(t * 3 + seed) * 2 * t;
        const dz = z + 0.5 - 12;
        if (Math.hypot(dx, dz) > r + (hash3(x >> 1, y >> 2, z >> 1, seed) - 0.5) * 1.6) continue;
        const snow = t > 0.72 - hash3(x, 0, z, seed) * 0.12;
        const c = snow ? 0xeef4fa : hash3(x >> 1, y >> 2, z >> 1, seed + 1) > 0.5 ? 0x6e737a : 0x585d64;
        M.set(x, y, z, J(c, x, y, z, seed + 2, 0.05));
      }
    }
  }
  return bundle([[M, 1, 12, 0, 12]]);
}

/**
 * The Budge Nest. A map of its own, far from the overworld: a narrow mountain path above a sea of cloud,
 * guarded by Green Budge Dragons on three ledges, climbs to the summit, where the Giant Budge Dragon sits in
 * a nest of whole trees with its eggs. Outdoors, under the open sky.
 */
export function buildBudgeNest(world) {
  const { open, summit } = planBudgeNest();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  // Distance to open ground: a rocky rim beside the path, then the cliffs fall away into the cloud.
  const depth = new Float32Array(W * D).fill(99);
  for (let i = 0; i < W * D; i++) if (open[i]) depth[i] = 0;
  for (let pass = 0; pass < 10; pass++) {
    for (let z = 1; z < D - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        const i = z * W + x;
        depth[i] = Math.min(depth[i], depth[i - 1] + 1, depth[i + 1] + 1, depth[i - W] + 1, depth[i + W] + 1);
      }
    }
  }
  let dPathAt = (cx, cz) => {
    let d = Infinity;
    for (let k = 0; k < V.path.length - 1; k++) {
      const [ax, az] = V.path[k];
      const [bx, bz] = V.path[k + 1];
      d = Math.min(d, segDist(cx, cz, ax, az, bx, bz));
    }
    return d;
  };
  for (let z = 0; z < D; z++) {
    const base = budgeNestFloor(OX, OZ + z);
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 6);
      const patch = vnoise(x * 0.16, z * 0.16, 31) * 0.7 + vnoise(x * 0.5, z * 0.5, 32) * 0.3;
      let h = base + n * 0.06;
      let tile = TILE.GRASS;
      let r = 0.92;
      let g = 1.04;
      let b = 0.86;
      if (open[i]) {
        // A worn dirt track up the middle of the path; mountain grass and mossy stone either side.
        const worn = dPathAt(x + 0.5, z + 0.5) < 1.4 + n * 0.6 && !summit[i];
        const radius = Math.hypot(OX + x + 0.5 - V.ring.x, OZ + z + 0.5 - V.ring.z);
        if (summit[i] && radius < V.ring.r && radius + patch * 4 + n * 2 > V.ring.r - 1.6) {
          tile = TILE.DIRT;
          r = 1.26;
          g = 1.14;
          b = 0.78;
        } else if (summit[i] && radius < V.ring.r && radius + patch * 4 > V.ring.r - 5) {
          r = 1.22 + patch * 0.2;
          g = 0.85 + n * 0.12;
          b = 0.57;
        } else if (worn) {
          tile = TILE.DIRT;
          pathMask[i] = 1;
          r = 1.04 + patch * 0.24;
          g = 0.94 + patch * 0.22;
          b = 0.8 + patch * 0.14;
        } else if (patch > 0.68) {
          tile = TILE.MOSS_STONE;
          r = 0.9;
          g = 0.95;
          b = 0.9;
        } else if (patch < 0.18) {
          tile = TILE.GRAVEL;
        }
      } else {
        const d = depth[i];
        const strata = vnoise(x * 0.25, z * 0.6, 34);
        tile = d <= 2 && hash3(x >> 1, 0, z >> 1, 35) > 0.55 ? TILE.MOSS_STONE : TILE.STONE;
        r = 0.78 + strata * 0.2;
        g = 0.8 + strata * 0.18;
        b = 0.84 + strata * 0.16;
        if (d <= 2) {
          // A low rim of rock: enough to stop a hunter, low enough for the camera to see over.
          h = base + 1.1 + d * 0.45 + n * 0.8 + vnoise(x * 0.4, z * 0.4, 36) * 0.8;
        } else {
          // Then the cliff, falling into the cloud.
          h = Math.max(VOID_H, base + 1.5 - (d - 2) * 4.2 - n * 1.2);
        }
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  dPathAt = null;
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'budge-nest';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return VOID_H;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, mat));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };

  const lights = [];
  const m = world.models;
  const A = m.arctic;
  const flowers = buildFirebells();

  // Torches at the bends of the path, so the way up reads from far off.
  for (const [lx, lz] of [[28, 118], [36, 118], [40, 106], [49, 94], [41, 82], [27, 73], [14, 64], [22, 52], [26, 46], [38, 46]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(m.torch, x, sample(x, z), z, noise(lx, lz) * 6, 1.2);
    add(flowers, x, sample(x, z), z, lx, 1.1);
    world.circle(x, z, 0.2);
    lights.push({ x, y: sample(x, z) + 2, z, color: 0xffa040 });
  }

  /* ------------------------------ mountain dressing ------------------------------ */
  // Wind-bent pines, rocks and grass along the edges of the path and the summit, never in the walking line.
  let pines = 0;
  let rocks = 0;
  let tufts = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (onNestRing(wx, wz) || Math.hypot(wx - V.ring.x, wz - V.ring.z) < V.ring.r + 2.5) continue;
      const n = noise(x, z, 19);
      if (edge && n > 0.86 && pines < 34) {
        add(m.pines[pines % 4], wx, sample(wx, wz), wz, n * 40, 1 + (pines % 3) * 0.2);
        world.circle(wx, wz, 0.5);
        pines++;
      } else if (edge && n < 0.1 && rocks < 44) {
        add(rocks % 3 === 0 ? m.boulders[rocks % 2] : m.rocks[rocks % 4], wx, sample(wx, wz), wz, n * 60, 0.8 + (rocks % 3) * 0.25);
        world.circle(wx, wz, 0.5);
        rocks++;
      } else if (n > 0.5 && n < 0.56 && tufts < 160) {
        const blooms = !pathMask[i] && (edge || noise(x, z, 27) > 0.48);
        add(blooms ? flowers : m.tufts[tufts % 5], wx, sample(wx, wz), wz, n * 100, blooms ? 0.65 + (tufts % 4) * 0.12 : 1);
        tufts++;
      }
    }
  }
  // Pines clinging to the rim outside the path too, so the mountain reads as wooded below the summit.
  for (let z = 4; z < D - 4; z += 3) {
    for (let x = 4; x < W - 4; x += 3) {
      const i = z * W + x;
      if (open[i] || depth[i] < 1 || depth[i] > 2) continue;
      if (noise(x, z, 23) < 0.7) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      add(m.pines[(x + z) % 4], wx, H[i], wz, noise(x, z, 24) * 6, 1.1);
    }
  }

  // Bones of what the Budge Dragons have carried up here.
  for (const [lx, lz, k] of [[47, 103, 0], [37, 81, 1], [16, 65, 0], [21, 58, 1]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(A.ribCage[k], x, sample(x, z), z, lx, 0.5);
    world.circle(x, z, 0.8);
  }

  /* ---------------------------------- the nest ---------------------------------- */
  // A ring of woven branches on the summit, open toward the path, with whole trees laid into it.
  const walls = [buildNestWall(1), buildNestWall(2), buildNestWall(3)];
  const R = V.ring;
  const span = Math.PI * 2 - R.gap * 2;
  const pieces = 12;
  for (let k = 0; k < pieces; k++) {
    const a = Math.PI / 2 + R.gap + 0.22 + (k / (pieces - 1)) * (span - 0.44);
    const x = R.x + Math.cos(a) * R.r;
    const z = R.z + Math.sin(a) * R.r;
    add(walls[k % 3], x, sample(x, z) - 0.3, z, -a - Math.PI / 2, 1.15).name = 'budge-nest-wall';
  }
  for (let a = Math.PI / 2 + R.gap; a < Math.PI / 2 + Math.PI * 2 - R.gap; a += 0.16) {
    world.circle(R.x + Math.cos(a) * R.r, R.z + Math.sin(a) * R.r, 1.9);
  }
  // Whole trees laid along the top of the wall.
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 2 + R.gap + 0.4 + k * ((span - 0.8) / 5);
    const x = R.x + Math.cos(a) * (R.r + 0.3);
    const z = R.z + Math.sin(a) * (R.r + 0.3);
    add(m.logs[k % 2], x, sample(x, z) + 2.2, z, -a, 2.4);
  }
  // Eggs at the back of the nest, a nest of down under them, and the Giant's leavings.
  const eggs = [buildEgg(1), buildEgg(2), buildEgg(3)];
  for (const [dx, dz, k, s] of [[-2.6, -7.2, 0, 1.25], [0.4, -8.2, 1, 1.4], [3.2, -7, 2, 1.2], [-5.4, -5.6, 1, 1.05]]) {
    const x = R.x + dx;
    const z = R.z + dz;
    add(eggs[k], x, sample(x, z), z, dx, s).name = 'budge-nest-egg';
    world.circle(x, z, 0.75 * s);
  }
  for (const [dx, dz, kind, s] of [[5.8, -2, 'ribCage', 0.6], [-6.4, 1.5, 'tusks', 0.7], [6.6, 3.8, 'tusks', 0.6], [-3.8, 5.5, 'ribCage', 0.45]]) {
    const x = R.x + dx;
    const z = R.z + dz;
    add(A[kind][0], x, sample(x, z), z, dx * 2, s);
  }
  lights.push({ x: R.x, y: sample(R.x, R.z) + 3, z: R.z - 6, color: 0xc8ff9a });

  // The way out is a rune gate across the entry ledge. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'budge-nest-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  /* ------------------------------ shared clock ------------------------------ */
  const uTime = { value: 0 };

  /* -------------------------------- cloud sea -------------------------------- */
  // The mountain rises out of a sea of cloud that rolls slowly past, bright where the sun catches it.
  const cloudMat = new THREE.ShaderMaterial({
    fog: false,
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0; float a = 0.5; for (int k = 0; k < 5; k++) { s += vn(p) * a; p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main(){
        vec2 p = vW.xz * 0.025 + vec2(uTime * 0.012, uTime * 0.004);
        float c = fbm(p);
        float billow = fbm(p * 2.2 - vec2(uTime * 0.02, 0.0));
        float lit = smoothstep(0.35, 0.8, c * 0.7 + billow * 0.45);
        vec3 shade = vec3(0.62, 0.7, 0.84);
        vec3 bright = vec3(0.98, 0.99, 1.0);
        vec3 col = mix(shade, bright, lit);
        col += vec3(1.0, 0.92, 0.78) * pow(max(lit, 0.0), 6.0) * 0.12;
        // Fade toward the sky colour far away so the sea meets the horizon.
        float far = smoothstep(120.0, 320.0, length(vW.xz - vec2(${(OX + W / 2).toFixed(1)}, ${(OZ + D / 2).toFixed(1)})));
        col = mix(col, vec3(0.78, 0.86, 0.96), far);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(760, 760, 1, 1), cloudMat);
  cloud.rotation.x = -Math.PI / 2;
  cloud.position.set(OX + W / 2, CLOUD_Y, OZ + D / 2);
  cloud.name = 'budge-nest-clouds';
  group.add(cloud);

  // Crags of other mountains standing out of the cloud, far off on every side.
  const crags = [buildCrag(1), buildCrag(2), buildCrag(3)];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + noise(k, 3, 50) * 0.4;
    const dist = 95 + noise(k, 5, 51) * 90;
    const x = OX + W / 2 + Math.cos(a) * dist;
    const z = OZ + D / 2 + Math.sin(a) * dist * 1.15;
    add(crags[k % 3], x, CLOUD_Y - 8, z, a, 0.55 + noise(k, 7, 52) * 0.5);
  }

  /* ------------------------------- particles ------------------------------- */
  // Leaves, down and the odd feather blown across the mountain by the wind.
  const BITS = 220;
  const openCells = [];
  for (let i = 0; i < W * D; i++) if (open[i]) openCells.push(i);
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  const palette = [[0.45, 0.75, 0.32], [0.62, 0.85, 0.4], [0.95, 0.97, 0.9], [0.78, 0.9, 0.6]];
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e26);
  const rnd = clock.r;
  const respawn = (k) => {
    const s = state[k];
    const i = openCells[Math.floor(rnd() * openCells.length)];
    s.x = OX + (i % W) + rnd() - 6;
    s.z = OZ + Math.floor(i / W) + rnd();
    s.y = H[i] + 0.5 + rnd() * 5;
    s.vx = 1.6 + rnd() * 1.8;
    s.vz = (rnd() - 0.5) * 0.8;
    s.vy = (rnd() - 0.6) * 0.4;
    s.max = 4 + rnd() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(palette[k % palette.length], k * 3);
    size[k] = 0.1 + F() * 0.12;
    state[k].phase = F() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const bitMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
      varying vec3 vCol; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; if (abs(c.x) + abs(c.y) > 0.5) discard; gl_FragColor = vec4(vCol, vA); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);

  const walk = new Uint8Array(W * D);
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    const x = OX + (i % W) + 0.5;
    const z = OZ + Math.floor(i / W) + 0.5;
    walk[i] = onNestRing(x, z) ? 0 : 1;
  }

  const minimap = paintNestMap(open, depth);

  return {
    kind: 'budge',
    name: V.name,
    banner: V.banner,
    /** Under the open sky: the daylight stays on. */
    outdoor: true,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    minimap,
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Oakhollow',
    areaBanner: ['The Monster Gate', 'Oakhollow'],
    hint: `The Budge Nest — the Giant Budge Dragon's lair. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Green Budge Dragons guard the mountain path. The Giant Budge Dragon waits in its nest on the summit.',
    /** What stands where: the Green Budge Dragons along the path, then the Giant Budge Dragon in its nest. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'budgedragon', x, z, delay: 30 })),
      { type: 'giantbudgedragon', x: V.nest.x, z: V.nest.z, delay: 90 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return walk[lz * W + lx] === 1;
    },
    /** Rolls the clouds and blows the leaves. Called every frame while the nest is on screen. */
    update(dt) {
      if (!group.visible) return;
      uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        s.x += (s.vx + Math.sin(s.age * 2 + s.phase) * 0.6) * dt;
        s.y += (s.vy + Math.sin(s.age * 3.1 + s.phase) * 0.35) * dt;
        s.z += (s.vz + Math.cos(s.age * 1.7 + s.phase) * 0.4) * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        life[k] = Math.sin(Math.min(1, s.age / s.max) * Math.PI) * 0.95;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintNestMap(open, depth) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    let rgb = [214, 226, 240];
    if (open[i]) rgb = [118, 168, 92];
    else if (depth[i] <= 2) rgb = [108, 112, 120];
    else if (depth[i] <= 4) rgb = [150, 158, 170];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = '#7a5432';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(V.ring.x - OX, V.ring.z - OZ, V.ring.r, Math.PI / 2 + V.ring.gap, Math.PI / 2 + Math.PI * 2 - V.ring.gap);
  ctx.stroke();
  ctx.fillStyle = '#8be05a';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
