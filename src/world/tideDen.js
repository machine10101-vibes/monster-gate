import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { buildTorch } from './models.js';
import { noise, vnoise } from './volcanoDen.js';
import { TIDE_DEN as V, onTideGround, trailDistance, tideGuardPosts } from '../data/tideDen.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
/** The cave wall: how far in from the map's edge it starts, and how high it climbs. */
const WALL_IN = 5;
const WALL_H = 11;

/** Ground plan: 1 where a hunter can stand (trail, landings, platform). Pure, so tests can check it. */
export function planTideDen() {
  const open = new Uint8Array(W * D);
  for (let lz = 0; lz < D; lz++) {
    for (let lx = 0; lx < W; lx++) if (onTideGround(OX + lx + 0.5, OZ + lz + 0.5)) open[lz * W + lx] = 1;
  }
  return open;
}

/**
 * The Drowned Grotto. A long sea cave under Mirrormere: a stone trail winds over dark water, lit by blue torches
 * and glowing coral, to a round platform at the far end. Grandiose lives in the pool beyond it.
 */
export function buildTideDen(world) {
  const open = planTideDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  // Distance to the trail, for the shelving bed and the shore foam.
  const depth = new Float32Array(W * D).fill(99);
  for (let i = 0; i < W * D; i++) if (open[i]) depth[i] = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
      const i = z * W + x;
      depth[i] = Math.min(depth[i], depth[i - 1] + 1, depth[i - W] + 1);
    }
    for (let z = D - 2; z > 0; z--) for (let x = W - 2; x > 0; x--) {
      const i = z * W + x;
      depth[i] = Math.min(depth[i], depth[i + 1] + 1, depth[i + W] + 1);
    }
  }
  const edgeIn = (x, z) => Math.min(x, z, W - 1 - x, D - 1 - z);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 41);
      const strata = vnoise(x * 0.22, z * 0.5, 42);
      let h;
      let tile;
      let r = 0.82 + strata * 0.16;
      let g = 0.88 + strata * 0.14;
      let b = 0.92 + strata * 0.12;
      const e = edgeIn(x, z) + vnoise(x * 0.18, z * 0.18, 43) * 3 - 1.5;
      if (open[i]) {
        const worn = trailDistance(OX + x + 0.5, OZ + z + 0.5) < 1.1 + n * 0.4;
        h = V.floor + n * 0.04;
        tile = worn ? TILE.FLAGSTONE : vnoise(x * 0.4, z * 0.4, 44) > 0.6 ? TILE.MOSS_STONE : TILE.STONE;
        if (worn) pathMask[i] = 1;
      } else if (e < WALL_IN) {
        // The grotto's wall: wet dark rock rising out of the water.
        const t = Math.max(0, (WALL_IN - e) / WALL_IN);
        h = V.water + 0.4 + t * WALL_H + n * 1.6;
        tile = t > 0.3 ? TILE.DARK_STONE : TILE.MOSS_STONE;
        r *= 0.78;
        g *= 0.86;
        b *= 0.94;
      } else {
        // Under the water: the bed shelves away from the trail.
        h = Math.max(V.bed, V.floor - 1.4 - depth[i] * 0.9) + n * 0.2;
        tile = depth[i] <= 1 ? TILE.MOSS_STONE : TILE.GRAVEL;
        zone[i] = 4;
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const land = buildTerrainMeshes({ H, zone, top, tint, pathMask, slope, forest }, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'tide-den';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return V.bed;
    return H[lz * W + lx];
  };

  /* ------------------------------ the water ------------------------------ */
  {
    const pos = [];
    const dep = [];
    const shore = [];
    const idx = [];
    const wet = (x, z) => x >= 0 && z >= 0 && x < W && z < D && H[z * W + x] < V.water;
    const shoreAt = (x, z) => {
      let best = 6;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const xx = x + dx;
        const zz = z + dz;
        if (xx < 0 || zz < 0 || xx >= W || zz >= D || H[zz * W + xx] < V.water) continue;
        best = Math.min(best, Math.hypot(dx, dz));
      }
      return best;
    };
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (!wet(x, z)) continue;
        const base = pos.length / 3;
        for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(OX + cx, V.water, OZ + cz);
          dep.push(Math.max(0, V.water - sample(OX + Math.min(cx, W - 1), OZ + Math.min(cz, D - 1))));
          shore.push(shoreAt(cx, cz));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
    geo.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
    geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    // The grotto's water is darker than the open sea: its own copy of the water material.
    const mat = world.waterMat.clone();
    mat.uniforms = world.waterMat.uniforms;
    const water = new THREE.Mesh(geo, mat);
    water.name = 'tide-water';
    water.renderOrder = 2;
    group.add(water);
  }

  const lights = [];
  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, p.kind === 'glow' ? world.mats.glow : world.mats.solid));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };

  // Blue torches on the landings and at the bends of the trail.
  const torch = buildTorch(7, [0x2fb8e8, 0xbff4ff]);
  const torchSpots = [[36, 160], [44, 160], [24, 124], [30, 119], [48, 98], [54, 94], [35, 70], [41, 66], [36, 47], [44, 47]];
  for (const [lx, lz] of torchSpots) {
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    if (!onTideGround(x, z)) continue;
    add(torch, x, V.floor, z, noise(lx, lz) * 6, 1.2);
    world.circle(x, z, 0.2);
    lights.push({ x, y: V.floor + 2, z, color: 0x4ac8ff });
  }
  // Light over the platform and from the pool, where he waits.
  lights.push({ x: V.platform.x, y: 7, z: V.platform.z, color: 0x9fe8ff });
  lights.push({ x: V.lair.x, y: 3, z: V.lair.z, color: 0x2a9ad8 });
  lights.push({ x: V.lair.x - 18, y: 3, z: V.lair.z + 6, color: 0x2a9ad8 });
  lights.push({ x: V.lair.x + 18, y: 3, z: V.lair.z + 6, color: 0x2a9ad8 });

  // Glowing coral and crystal clusters at the foot of the walls and on rocks in the water.
  const coralMat = new THREE.MeshStandardMaterial({ color: 0x2ad8c0, emissive: 0x1aa898, emissiveIntensity: 0.9, roughness: 0.4 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe86aa8, emissive: 0x8a2a60, emissiveIntensity: 0.6, roughness: 0.5 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c3a44, roughness: 0.95 });
  const crystal = new THREE.OctahedronGeometry(0.5, 0);
  const rock = new THREE.DodecahedronGeometry(1, 0);
  let placed = 0;
  for (let k = 0; k < 900 && placed < 90; k++) {
    const lx = 3 + Math.floor(hash3(k, 1, 2, 51) * (W - 6));
    const lz = 3 + Math.floor(hash3(k, 3, 4, 52) * (D - 6));
    const i = lz * W + lx;
    if (open[i] || depth[i] < 2) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    const h = H[i];
    const c = new THREE.Group();
    const big = hash3(k, 5, 6, 53);
    if (h < V.water) {
      // A rock breaking the surface, with coral on it.
      const r = new THREE.Mesh(rock, rockMat);
      r.scale.set(0.8 + big, 0.7 + big * 0.8, 0.8 + big * 0.6);
      r.position.y = V.water - 0.2;
      c.add(r);
    }
    const count = 2 + Math.floor(big * 4);
    for (let q = 0; q < count; q++) {
      const m = new THREE.Mesh(crystal, hash3(k, q, 7, 54) > 0.75 ? pinkMat : coralMat);
      const a = q * 2.4;
      m.position.set(Math.cos(a) * 0.5, Math.max(h, V.water) + 0.3 + q * 0.05, Math.sin(a) * 0.5);
      m.scale.set(0.45, 1 + hash3(k, q, 8, 55) * 1.4, 0.45);
      m.rotation.z = (hash3(k, q, 9, 56) - 0.5) * 0.6;
      c.add(m);
    }
    c.position.set(x, 0, z);
    group.add(c);
    if (placed % 12 === 0) lights.push({ x, y: Math.max(h, V.water) + 1.2, z, color: 0x2ad8c0 });
    placed++;
  }

  // Dripping stalactites hang over the water.
  const stalMat = new THREE.MeshStandardMaterial({ color: 0x3a4650, roughness: 0.9 });
  const stal = new THREE.ConeGeometry(0.6, 1, 6);
  for (let k = 0; k < 60; k++) {
    const lx = 6 + hash3(k, 11, 2, 61) * (W - 12);
    const lz = 6 + hash3(k, 12, 4, 62) * (D - 12);
    const len = 2 + hash3(k, 13, 6, 63) * 4;
    const m = new THREE.Mesh(stal, stalMat);
    m.rotation.x = Math.PI;
    m.scale.set(1, len, 1);
    m.position.set(OX + lx, 12 - len / 2, OZ + lz);
    group.add(m);
  }

  // The way out is a rune gate across the entry landing. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'tide-den-gate', parent: group, x: gateX, z: gateZ, y: V.floor, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  // Ripples rising from the pool, so it reads as alive even before he surfaces.
  const BITS = 60;
  const bp = new Float32Array(BITS * 3);
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const bubbles = new THREE.Points(bgeo, new THREE.PointsMaterial({ color: 0xbff4ff, size: 0.3, transparent: true, opacity: 0.7, depthWrite: false }));
  bubbles.frustumCulled = false;
  group.add(bubbles);
  const P = V.pool;
  const seeds = Array.from({ length: BITS }, (_, k) => ({ x: P.x0 + hash3(k, 1, 1, 71) * (P.x1 - P.x0), z: P.z0 + hash3(k, 2, 2, 72) * (P.z1 - P.z0), ph: hash3(k, 3, 3, 73), sp: 0.3 + hash3(k, 4, 4, 74) * 0.5 }));
  let clock = 0;

  const walk = open;
  const minimap = paintTideMap(open, H);

  return {
    kind: 'tide',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    minimap,
    lights,
    spawn: { x: V.spawn.x, z: V.spawn.z },
    /** The platform where Grandiose is fought: the boss floor the den's decor keeps clear of (instanceLife.js). */
    lairFloor: { x: V.platform.x, z: V.platform.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    area: 'Mirrormere Falls',
    areaBanner: ['The Monster Gate', 'Mirrormere Falls'],
    hint: `The Drowned Grotto — Grandiose's lair. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Water on every side. Grandiose waits in the pool at the end of the trail.',
    posts: [
      ...tideGuardPosts().map(([x, z]) => ({ type: 'shellscuttler', x, z, delay: 30 })),
      { type: 'grandiose', x: V.lair.x, z: V.lair.z, delay: 120 },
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
    update(dt) {
      if (!group.visible) return;
      clock += dt;
      for (let k = 0; k < BITS; k++) {
        const s = seeds[k];
        const life = (clock * s.sp + s.ph) % 1;
        bp[k * 3] = s.x + Math.sin(clock + k) * 0.2;
        bp[k * 3 + 1] = V.water + life * 1.2;
        bp[k * 3 + 2] = s.z;
      }
      bgeo.attributes.position.needsUpdate = true;
    },
  };
}

function paintTideMap(open, H) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    let rgb = [28, 74, 118];
    if (open[i]) rgb = [150, 160, 150];
    else if (H[i] > V.water + 1) rgb = [46, 54, 62];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#5ad8e6';
  ctx.fillRect(V.lair.x - OX - 2, V.lair.z - OZ - 2, 4, 4);
  return c;
}

