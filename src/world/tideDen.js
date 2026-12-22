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
        // Cool wet stone around the moss and chalk, worn smooth at the centre.
        r *= worn ? 0.56 : 0.46;
        g *= worn ? 0.78 : 0.65;
        b *= worn ? 0.93 : 0.82;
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
          // The sea shader reaches deep blue at 0.72. Compress the
          // visual depth so the narrow shelves read as turquoise shallows.
          dep.push(Math.max(0, V.water - sample(OX + Math.min(cx, W - 1), OZ + Math.min(cz, D - 1))) * 0.22);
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
    mat.uniforms = { ...world.waterMat.uniforms,
      uDeep: { value: new THREE.Color(0x093858) },
      uShallow: { value: new THREE.Color(0x23beb9) },
    };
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

  const animateFalls = dressReef(group, sample, open, depth);
  animateFalls(0);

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
      animateFalls(clock);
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

/** Mirrormere's submerged masonry, sea fans and falls. Dress the existing
 * ground plan without adding obstacles on the path or the combat floor.
 * Each repeated primitive shares a draw call and a per-instance tint. */
function dressReef(group, sample, open, depth) {
  const box = new THREE.BoxGeometry();
  const basalt = new THREE.DodecahedronGeometry(1, 0);
  const stem = new THREE.CylinderGeometry(0.54, 1, 1, 6);
  const prism = new THREE.OctahedronGeometry(1);
  const pearl = new THREE.IcosahedronGeometry(1, 0);
  const stone = new THREE.MeshLambertMaterial();
  const gleam = new THREE.MeshBasicMaterial();
  const batches = new Map();
  const pose = new THREE.Object3D();
  function put(shape, color, x, y, z, w, h, d, yaw = 0, tilt = 0, lit = false) {
    const mat = lit ? gleam : stone;
    const key = shape.id + '/' + mat.id;
    if (!batches.has(key)) batches.set(key, { shape, mat, items: [] });
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(0, yaw, tilt, 'YXZ');
    pose.updateMatrix();
    batches.get(key).items.push([pose.matrix.clone(), color]);
  }
  const aqua = 0x51dad2, frost = 0xb4ffed, brass = 0xa47e4f, jade = 0x235263;
  const rand = (i, j) => hash3(i, j, 42, 177);
  const wet = (x, z) => {
    const i = Math.floor(z - OZ) * W + Math.floor(x - OX);
    return !open[i] && depth[i] >= 2 && sample(x, z) < V.water;
  };

  // Branching fans have a dark root, brightly coloured forks and pearl tips.
  function fan(x, z, size, seed) {
    const y = V.water;
    const yaw = rand(seed, 1) * Math.PI;
    const pink = rand(seed, 2) > 0.48;
    const dx = Math.cos(yaw), dz = -Math.sin(yaw);
    put(basalt, 0x244255, x, y - 0.32, z, size, size * 0.65, size * 0.86, yaw);
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.42;
      const len = size * (1.04 + rand(seed, i + 8) * 0.52);
      const s = Math.sin(ang) * len, h = Math.cos(ang) * len;
      const ax = x + s * dx, ay = y + 0.14 + h, az = z + s * dz;
      put(stem, pink ? 0xaa4168 : 0x12656d, ax - s * dx / 2, ay - h / 2, az - s * dz / 2, size * 0.12, len, size * 0.12, yaw, -ang);
      for (const sign of [-1, 1]) {
        const b = ang * 0.55 + sign * 0.58;
        const l = size * (0.34 + rand(seed + i, sign + 7) * 0.4);
        const u = Math.sin(b) * l, v = Math.cos(b) * l;
        put(stem, pink ? 0xf084a8 : 0x30adac, ax + u * dx / 2, ay + v / 2, az + u * dz / 2, size * 0.084, l, size * 0.084, yaw, -b);
        put(pearl, pink ? 0xffbad0 : frost, ax + dx * u, ay + v, az + dz * u, size * 0.08, size * 0.11, size * 0.08, 0, 0, true);
      }
    }
  }
  // Place the tallest growth outside the pool, away from attacks.
  for (let i = 0; i < 340; i++) {
    const x = OX + 6 + rand(i, 20) * (W - 12), z = OZ + 9 + rand(i, 21) * (D - 16);
    if (!wet(x, z) || (z < V.pool.z1 && Math.abs(x - V.lair.x) < 19)) continue;
    if (depth[Math.floor(z - OZ) * W + Math.floor(x - OX)] < 7 || i % 7 === 0)
      fan(x, z, 0.54 + rand(i, 22) * 0.94, i);
  }

  // A succession of broken, salt-stained pylons marks the channel.
  function pylon(x, z, h, yaw) {
    const y = V.water;
    put(basalt, 0x153147, x, y - 0.1, z, 1.95, 1.25, 1.77, yaw);
    put(box, jade, x, y + h / 2, z, 1.54, h, 1.54, yaw);
    for (const t of [0.19, 0.84, 1]) {
      put(box, t === 0.84 ? brass : 0x396874, x, y + t * h, z, 1.94, 0.38, 1.94, yaw);
    }
    for (const side of [-1, 1]) {
      const u = x + side * 0.81 * Math.sin(yaw), v = z + side * 0.81 * Math.cos(yaw);
      put(box, 0x122d42, u, y + 0.52 * h, v, 0.82, 0.53 * h, 0.12, yaw);
      put(prism, aqua, u, y + 0.55 * h, v, 0.34, 0.74, 0.24, yaw, 0, true);
    }
    put(prism, 0x34b4b8, x, y + h + 0.95, z, 0.58, 1.28, 0.58, yaw, 0, true);
    for (const side of [-1, 1])
      put(stem, brass, x + side * 0.65 * Math.cos(yaw), y + h + 0.76, z - side * 0.65 * Math.sin(yaw), 0.19, 1.53, 0.19, yaw, -side * 0.25);
  }
  for (const side of [-1, 1]) {
    for (const [x, z, h] of [[14, 32, 5.9], [20, 19, 8.2], [11, 53, 4.6]]) {
      pylon(V.lair.x + side * x, OZ + z, h, -side * 0.52);
      fan(V.lair.x + side * (x - 1.9), OZ + z + 1, 1.56, z + side);
    }
    for (const [lx, lz] of V.landings) {
      const x = OX + lx + side * 8, z = OZ + lz - 3;
      if (wet(x, z)) {
        pylon(x, z, 3.8 + rand(lx, lz) * 2.7, -side * 0.95);
        fan(x - side * 1.4, z + 1, 1.33, lx + side);
      }
    }
  }

  // Flush radial inlay, deliberately dimmer than attack telegraphs.
  const { x: px, z: pz } = V.platform;
  for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32;
    for (const r of [6.7, 7.65]) {
      put(box, i % 8 === 0 ? brass : 0x316e77, px + r * Math.sin(a), V.floor + 0.045, pz + r * Math.cos(a),
        r * 0.096, 0.025, 0.14, a);
    }
    if (i % 4 === 0) put(box, 0x5cbab2, px + 7.17 * Math.sin(a), V.floor + 0.05, pz + 7.17 * Math.cos(a), 0.22, 0.024, 0.58, a);
  }

  // Pillowed basalt around the walls and two narrow cascades emptying
  // into the far pool. Keep the middle clear behind the dragon's head.
  const streams = [];
  for (let k = 0; k < 150; k++) {
    const across = k < 36;
    const x = across ? OX + 1 + k * 2.2 : OX + (k % 2 ? 3 : W - 3);
    const z = across ? OZ + 3 : OZ + 3 + (k - 36) * 1.4;
    const h = 5 + rand(k, 9) * 7.5;
    put(basalt, k % 3 ? 0x1c384c : 0x264a5a, x, V.water + h * 0.3, z, 2.9, h * 0.79, 2.78, rand(k, 3));
    put(stem, 0x193541, x, V.water + h * 0.36, z + (across ? 2 : 0), 1.45, h * 0.94, 1.32, rand(k, 6));
  }
  for (const side of [-1, 1]) {
    const x = V.lair.x + side * 12;
    put(basalt, 0x14344a, x, 4.3, OZ + 4.9, 5.5, 6.45, 1.66);
    put(basalt, jade, x, 8.4, OZ + 4.4, 4.15, 1.15, 2.82);
    for (const s of [-1, 1]) {
      put(basalt, 0x204358, x + s * 3.9, 3.1, OZ + 6, 1.78, 4.95, 1.64);
      fan(x + s * 3.55, OZ + 8, 1.28, side * 11 + s);
    }
    for (let j = 0; j < 19; j++) {
      const xx = x + (j - 9) * 0.27, z = OZ + 6.36 + rand(j, 5) * 0.36;
      const h = 8.45 + rand(j, 7) * 0.46;
      put(box, [0x278398, 0x45b6bd, 0x2c98a8][j % 3], xx, V.water + h / 2, z, 0.31, h, 0.42);
      put(pearl, 0xa3e6df, xx, V.water + 0.16, z + 0.27, 0.55, 0.2 + rand(j, 4) * 0.5, 0.83, 0, 0, true);
      streams.push([xx, z + 0.26, rand(j, 16)]);
    }
  }
  for (const { shape, mat, items } of batches.values()) {
    const mesh = new THREE.InstancedMesh(shape, mat, items.length);
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new THREE.Color(color));
    });
    group.add(mesh);
  }
  const spray = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0xb2f7ff }), streams.length);
  spray.frustumCulled = false;
  group.add(spray);
  const m = new THREE.Matrix4();
  return time => {
    streams.forEach(([x, z, seed], i) => {
      const u = (time * (0.68 + seed * 0.28) + seed * 5) % 1;
      m.makeScale(0.085, 0.38 + u * 0.74, 0.075);
      m.setPosition(x, 8.61 - 7.6 * u * u, z);
      spray.setMatrixAt(i, m);
    });
    spray.instanceMatrix.needsUpdate = true;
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

