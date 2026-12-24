import * as THREE from 'three';
import { buildBlackrockDelve } from './blackrockDelve.js';
import { buildCastleSangrave } from './castleSangrave.js';
import { buildEmberdeep } from './emberdeep.js';
import { buildHellmaw } from './hellmaw.js';
import { buildHollowmere } from './hollowmere.js';
import { buildLoomdeep } from './loomdeep.js';
import { buildRiddleTomb } from './riddleTomb.js';
import { buildStarfallOrrery } from './starfallOrrery.js';
import { buildTitanFold } from './titanFold.js';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { buildTorch } from './models.js';
import { buildOreRock } from './gatherModels.js';
import { casindoraModels } from './casindoraModels.js';
import { casindoraTownModels } from './casindoraTownModels.js';
import { CAS_DENS, planDen, denNoise, denPosts, deepMineOres } from '../data/casindoraDens.js';
import { poolSheet } from './denCraft.js';
import { worldSeconds } from './worldClock.js';

/**
 * The client side of Casindora's three underground instances (src/data/casindoraDens.js): the Durnhal Deeps, the
 * Falenstine Sewers and the Copperhold Deep Mine. Each is a den like the others (see src/world/cave.js for how a
 * hunter walks in and out): its own small map far off the open world. The ground plan is worked out the first
 * time something asks about the den's ground; the meshes, props and lights are built the first time a hunter goes
 * in, so the dens cost nothing at load. The Deep Mine's ore rocks are real gathering nodes, the same ids as the
 * World 1 server's.
 */

const WATER = { 1: 'lake', 2: 'lava', 3: 'channel', 4: 'pool' };
/** How far under the floor what fills a hole in it lies, its bed and its face, where that is not lava. */
const DEPTHS = { stars: [3.4, 2.4], blood: [1.8, 0.6] };
/** ... and its colour on the map. */
const ON_MAP = { stars: [24, 30, 84], blood: [132, 14, 30], tide: [44, 150, 156], gore: [170, 24, 36], ichor: [226, 158, 40] };
/** How far down the rock goes where a floor has none: past the light, so that its bottom is never seen. */
const DROP = 20;

/** Build the den object for one of CAS_DENS. */
/**
 * `extra` lets a den dress itself beyond the kinds of cavern known here (src/world/blackrockDelve.js):
 *   tile({ kind, open, wet, n, fine, x, z })  its own floor and wall stone: { tile, rgb } or nothing
 *   room(room, tools)                          dresses a cavern whose `dressed` is not one of the kinds below
 *   tunnel({ cx, cz, ux, uz, hw, s, rot }, tools)  dresses one station along a tunnel
 *   hewn                                       true where the caverns are cut halls: no stalagmites at the walls
 *
 * or builds all of it itself, water and way out aside (src/world/wardedDen.js):
 *   rise({ x, z, base, cavern })               how high the rock stands at a wall cell, `base` the floor nearest it
 *   stood(kind, x, z)                          how far something built on the floor (`def.blocks`) raises the ground there
 *   build(ground)                              the land and everything on it
 */
export function buildCasDen(world, def, extra = null) {
  const W = def.w;
  const D = def.d;
  const OX = def.ox;
  const OZ = def.oz;
  const group = new THREE.Group();
  group.name = `cas-den-${def.kind}`;
  group.visible = false;
  const lights = [];
  let H = null;
  let P = null;
  let near = null;
  let minimap = null;

  /** Heights of every cell: floors, sunk water and lava beds, and the cave walls rising round them. */
  function ensureGround() {
    if (H) return;
    P = planDen(def);
    H = new Float32Array(W * D);
    // Nearest floor level and distance to it, for every wall cell (two-pass chamfer).
    near = new Float32Array(W * D).fill(-1);
    const dist = new Float32Array(W * D).fill(1e9);
    for (let i = 0; i < W * D; i++) {
      if (P.floor[i] >= 0) {
        near[i] = P.floor[i];
        dist[i] = 0;
      }
    }
    const relax = (i, j, step) => {
      if (dist[j] + step < dist[i]) {
        dist[i] = dist[j] + step;
        near[i] = near[j];
      }
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        const i = z * W + x;
        if (x > 0) relax(i, i - 1, 1);
        if (z > 0) relax(i, i - W, 1);
        if (x > 0 && z > 0) relax(i, i - W - 1, 1.41);
        if (x < W - 1 && z > 0) relax(i, i - W + 1, 1.41);
      }
      for (let z = D - 1; z >= 0; z--) for (let x = W - 1; x >= 0; x--) {
        const i = z * W + x;
        if (x < W - 1) relax(i, i + 1, 1);
        if (z < D - 1) relax(i, i + W, 1);
        if (x < W - 1 && z < D - 1) relax(i, i + W + 1, 1.41);
        if (x > 0 && z < D - 1) relax(i, i + W - 1, 1.41);
      }
    }
    const sewer = def.theme === 'sewer';
    const cavern = (x, z) => x >= 0 && z >= 0 && x < W && z < D && P.floor[z * W + x] >= 0;
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const f = P.floor[i];
        const n = denNoise(x * 0.3, z * 0.3, 21);
        const wet = P.wet[i];
        if (f >= 0 && P.open[i]) H[i] = wet === 3 ? f - 0.4 : f + (sewer ? 0 : (n - 0.5) * 0.08);
        else if (f >= 0 && wet === 1) H[i] = f - 1.4 - n * 0.6;
        else if (f >= 0 && wet === 2) H[i] = f - (DEPTHS[def.fluid]?.[0] ?? 0.9);
        else if (f >= 0 && wet === 4) H[i] = f - 1.6;
        else if (f >= 0 && wet === 5) H[i] = f - DROP;
        // Something built stands here, on the floor.
        else if (P.block?.[i]) H[i] = f + (extra?.stood?.(def.blockKinds[P.block[i] - 1], x, z) ?? 0);
        else {
          const base = near[i] < 0 ? 2 : near[i];
          if (extra?.rise) {
            H[i] = extra.rise({ x, z, base, cavern });
            continue;
          }
          const d = dist[i];
          const rise = sewer ? def.wall : Math.min(def.wall + n * 1.4, 1.1 + d * 1.5 + n * 0.8);
          H[i] = base + rise;
        }
      }
    }
  }

  function sample(x, z) {
    ensureGround();
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return 2 + def.wall;
    return H[lz * W + lx];
  }

  /* ------------------------------------------------------------ the meshes, built on first entry ------------------------------------------------------------ */

  let built = false;
  function build() {
    if (built) return;
    built = true;
    ensureGround();
    if (extra?.build) {
      buildFluids();
      extra.build({ group, lights, sample, P, H, near });
      wayOut();
      return;
    }
    const zone = new Uint8Array(W * D);
    const top = new Uint8Array(W * D);
    const tint = new Float32Array(W * D * 3);
    const pathMask = new Float32Array(W * D);
    const slope = new Float32Array(W * D);
    const forest = new Float32Array(W * D);
    const theme = def.theme;
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const n = denNoise(x * 0.17, z * 0.17, 31);
        const fine = hash3(x, 0, z, 33);
        const open = P.open[i];
        const wet = P.wet[i];
        const roomK = P.room[i];
        const room = roomK ? def.rooms[roomK - 1] : null;
        let tile;
        let rgb;
        if (theme === 'sewer') {
          if (wet === 3) {
            tile = TILE.MOSS_STONE;
            rgb = [0.55, 0.62, 0.42];
          } else if (open) {
            tile = (x + z) % 7 === 0 ? TILE.FLAGSTONE : TILE.COBBLE;
            rgb = [0.78 + n * 0.1, 0.76 + n * 0.08, 0.72 + n * 0.06];
          } else if (wet) {
            tile = TILE.MOSS_STONE;
            rgb = [0.5, 0.58, 0.48];
            zone[i] = 4;
          } else {
            tile = TILE.BRICK ?? TILE.STONE;
            rgb = [0.62 + n * 0.08, 0.52 + n * 0.06, 0.46 + n * 0.05];
          }
        } else if (theme === 'mine') {
          if (open) {
            tile = fine > 0.7 ? TILE.GRAVEL : TILE.DIRT;
            rgb = [0.74 + n * 0.1, 0.62 + n * 0.08, 0.5 + n * 0.06];
            if (room?.dressed === 'shaft') tile = TILE.GRAVEL;
          } else {
            tile = n > 0.55 ? TILE.DARK_STONE : TILE.STONE;
            rgb = [0.66 + n * 0.1, 0.56 + n * 0.08, 0.48 + n * 0.06];
          }
        } else {
          // The Deeps: each kind of cavern has its own stone.
          const kind = room?.dressed;
          if (wet === 2) {
            tile = TILE.LAVA;
            rgb = [1, 0.8, 0.6];
            zone[i] = 4;
          } else if (wet === 1) {
            tile = TILE.GRAVEL;
            rgb = [0.5, 0.56, 0.62];
            zone[i] = 4;
          } else if (open) {
            if (kind === 'dwarf') tile = (x + z) % 9 === 0 ? TILE.FLAGSTONE : TILE.COBBLE;
            else if (kind === 'magma') tile = fine > 0.5 ? TILE.BASALT : TILE.CINDER ?? TILE.ASH;
            else if (kind === 'fungus') tile = fine > 0.4 ? TILE.MOSS_STONE : TILE.DARK_STONE;
            else if (kind === 'bones') tile = fine > 0.6 ? TILE.GRAVEL : TILE.DIRT;
            else tile = fine > 0.65 ? TILE.GRAVEL : TILE.STONE;
            rgb = kind === 'fungus' ? [0.62, 0.8 + n * 0.1, 0.72] : kind === 'crystal' ? [0.7 + n * 0.1, 0.74, 0.9] : [0.7 + n * 0.12, 0.68 + n * 0.1, 0.66 + n * 0.08];
          } else {
            tile = n > 0.5 ? TILE.DARK_STONE : TILE.STONE;
            rgb = kind === 'magma' ? [0.52, 0.42, 0.4] : [0.56 + n * 0.1, 0.56 + n * 0.1, 0.62 + n * 0.1];
          }
          const own = wet ? null : extra?.tile?.({ kind, open, wet, n, fine, x, z });
          if (own) {
            tile = own.tile;
            rgb = own.rgb;
          }
        }
        top[i] = tile;
        tint[i * 3] = rgb[0];
        tint[i * 3 + 1] = rgb[1];
        tint[i * 3 + 2] = rgb[2];
      }
    }
    const land = buildTerrainMeshes({ H, zone, top, tint, pathMask, slope, forest }, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
    group.add(land);
    buildFluids();
    dress();
    wayOut();
  }

  /** The way out is a rune gate across the end of the first tunnel. Walk into its opening to leave. */
  function wayOut() {
    const g = def.gate;
    placeRuneGate(world, { name: `${def.kind}-den-gate`, parent: group, x: OX + g.x, z: OZ + g.z, y: sample(OX + g.x, OZ + g.z - 2), yaw: Math.PI, collide: false });
    for (const lx of [-3.3, 3.3]) world.circle(OX + g.x + lx, OZ + g.z, 0.9);
  }

  /** Lake and cistern water, lava, and the sewer's sludge: a sheet over each kind of wet cell, moving on World 1's clock. */
  function buildFluids() {
    const cells = {};
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const wet = P.wet[i];
        if (!wet || wet === 5) continue;
        const f = P.floor[i];
        (cells[WATER[wet]] ||= []).push({ x: OX + x, y: wet === 2 ? f - (DEPTHS[def.fluid]?.[1] ?? 0.45) : wet === 3 ? f - 0.12 : f - 0.35, z: OZ + z });
      }
    }
    for (const [k, list] of Object.entries(cells)) {
      if (k !== 'channel') {
        const time = { value: 0 };
        const hub = def.hub ? [OX + def.hub.x, OZ + def.hub.z] : undefined;
        const sheet = poolSheet(list, k === 'lava' ? def.fluid ?? 'lava' : k === 'pool' ? def.pool ?? 'water' : 'water', time, `${def.kind}-${k}`, hub);
        sheet.onBeforeRender = () => {
          time.value = worldSeconds() % 4096;
        };
        group.add(sheet);
        continue;
      }
      const pos = [];
      const idx = [];
      for (const { x, y, z } of list) {
        const b = pos.length / 3;
        pos.push(x, y, z, x, y, z + 1, x + 1, y, z + 1, x + 1, y, z);
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x4e5a30, emissive: 0x141a08, transparent: true, opacity: 0.82, depthWrite: false }));
      mesh.name = `${def.kind}-${k}`;
      mesh.renderOrder = 2;
      group.add(mesh);
    }
  }

  /* ------------------------------------------------------------ props ------------------------------------------------------------ */

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    if (!parts) return null;
    const g = new THREE.Group();
    for (const p of parts) {
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };
  /** Is this local cell (and a ring round it) open floor, not a channel? */
  const clear = (lx, lz, r = 1) => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const x = Math.floor(lx + dx);
      const z = Math.floor(lz + dz);
      if (x < 0 || z < 0 || x >= W || z >= D) return false;
      const i = z * W + x;
      if (!P.open[i] || P.wet[i] === 3) return false;
    }
    return true;
  };
  const taken = [];
  const free = (lx, lz, r) => clear(lx, lz, Math.ceil(r)) && taken.every((t) => Math.hypot(t.x - lx, t.z - lz) > t.r + r);
  const prop = (parts, lx, lz, rot, scale, r, collide = r * 0.8) => {
    if (!free(lx, lz, r)) return false;
    add(parts, OX + lx, sample(OX + lx, OZ + lz), OZ + lz, rot, scale);
    if (collide > 0) world.circle(OX + lx, OZ + lz, collide);
    taken.push({ x: lx, z: lz, r });
    return true;
  };
  const light = (lx, lz, y, color) => lights.push({ x: OX + lx, y: sample(OX + lx, OZ + lz) + y, z: OZ + lz, color });

  // Shared bits of geometry.
  const glowMat = (c, e = 0.9) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.4 });
  const capGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const stemGeo = new THREE.CylinderGeometry(0.18, 0.26, 1, 6);
  const coneGeo = new THREE.ConeGeometry(0.7, 1, 6);
  const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const pipeGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const stemMat = new THREE.MeshLambertMaterial({ color: 0xd8d0c0 });
  const capMats = [glowMat(0x3ad8b0, 0.8), glowMat(0x6a9aff, 0.8), glowMat(0xb06aff, 0.7)];
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x5a5a62 });
  const darkRock = new THREE.MeshLambertMaterial({ color: 0x2a2226 });
  const crystalMats = [glowMat(0x7fe8ff, 0.8), glowMat(0xb08aff, 0.7), glowMat(0x9affc8, 0.7)];
  const brickMat = new THREE.MeshLambertMaterial({ color: 0x7a6a5e });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x3a3c42 });
  const timberMat = new THREE.MeshLambertMaterial({ color: 0x6a4628 });
  const slimeMat = glowMat(0x7ad83a, 0.5);
  const mesh = (geo, mat, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };

  function mushroom(lx, lz, s, k) {
    if (!free(lx, lz, 0.6 * s)) return;
    const x = OX + lx;
    const z = OZ + lz;
    const y = sample(x, z);
    mesh(stemGeo, stemMat, x, y + s * 0.6, z, s, s * 1.2, s);
    mesh(capGeo, capMats[k % 3], x, y + s * 1.15, z, s * 0.9, s * 0.55, s * 0.9);
    world.circle(x, z, 0.3 * s);
    taken.push({ x: lx, z: lz, r: 0.6 * s });
  }
  function crystalCluster(lx, lz, s, k) {
    if (!free(lx, lz, 0.7 * s)) return;
    const x = OX + lx;
    const z = OZ + lz;
    const y = sample(x, z);
    const n = 3 + (k % 3);
    for (let q = 0; q < n; q++) {
      const a = q * 2.4 + k;
      const tall = 1.2 + hash3(k, q, 1, 9) * 2.2;
      mesh(crystalGeo, crystalMats[k % 3], x + Math.cos(a) * 0.45 * s, y + tall * 0.5 * s, z + Math.sin(a) * 0.45 * s, 0.5 * s, tall * s, 0.5 * s, 0, (hash3(k, q, 2, 9) - 0.5) * 0.5, (hash3(k, q, 3, 9) - 0.5) * 0.5);
    }
    world.circle(x, z, 0.5 * s);
    taken.push({ x: lx, z: lz, r: 0.7 * s });
  }
  function stalagmite(lx, lz, s, mat = rockMat) {
    if (!free(lx, lz, 0.5 * s)) return;
    const x = OX + lx;
    const z = OZ + lz;
    mesh(coneGeo, mat, x, sample(x, z) + s * 1.1, z, s, s * 2.2, s);
    world.circle(x, z, 0.45 * s);
    taken.push({ x: lx, z: lz, r: 0.5 * s });
  }
  /** A spot near a room's wall: angle a, out from the middle until just short of the wall. */
  const nearWall = (room, a, inset = 2.5) => {
    let best = null;
    for (let r = 2; r < room.r + 4; r += 0.5) {
      const lx = room.x + Math.cos(a) * r;
      const lz = room.z + Math.sin(a) * r;
      if (!clear(lx, lz, 0)) break;
      best = { lx, lz, r };
    }
    if (!best) return null;
    const r = Math.max(1, best.r - inset);
    return { lx: room.x + Math.cos(a) * r, lz: room.z + Math.sin(a) * r };
  };

  function dress() {
    const C = casindoraModels();
    const TM = casindoraTownModels();
    const M = world.models;
    const torch = buildTorch(5, [0xff8a2a, 0xffd060]);
    const blueTorch = buildTorch(7, [0x2fb8e8, 0xbff4ff]);
    const greenTorch = buildTorch(9, [0x5ad84a, 0xd8ffb0]);
    // Keep the way out clear.
    taken.push({ x: def.gate.x, z: def.gate.z, r: 4 }, { x: def.spawn.x, z: def.spawn.z, r: 2 });
    /** What a den that dresses itself is handed (`extra`). */
    const kit = {
      world, group, OX, OZ, C, TM, M, torch, taken, prop, light, mesh, add, stalagmite, nearWall, free, clear, sample, glowMat,
      geo: { box: boxGeo, cone: coneGeo, pipe: pipeGeo },
      mat: { rock: rockMat, dark: darkRock, iron: ironMat, timber: timberMat, brick: brickMat },
    };
    def.rooms.forEach((room, k) => {
      const seed = k * 17 + def.w;
      const ring = (n, inset, fn, a0 = 0) => {
        for (let q = 0; q < n; q++) {
          const a = a0 + (q / n) * Math.PI * 2 + hash3(q, k, 1, seed) * 0.3;
          const at = nearWall(room, a, inset);
          if (at) fn(at.lx, at.lz, a, q);
        }
      };
      const scatter = (n, fn) => {
        for (let q = 0; q < n; q++) {
          const a = hash3(q, k, 2, seed) * Math.PI * 2;
          const r = Math.sqrt(hash3(q, k, 3, seed)) * room.r * 0.85;
          fn(room.x + Math.cos(a) * r, room.z + Math.sin(a) * r, a, q);
        }
      };
      const torchRing = (n, parts, color, inset = 1.6) => ring(n, inset, (lx, lz, a) => {
        if (prop(parts, lx, lz, a, 1.1, 0.5, 0.2)) light(lx, lz, 2.2, color);
      }, 0.4);
      if (def.theme === 'cave') {
        switch (room.dressed) {
          case 'dwarf':
            ring(8, 2.2, (lx, lz, a, q) => (q % 2 ? prop(C.pillar, lx, lz, 0, 0.62, 1.2, 0.9) : prop(C.brazier, lx, lz, 0, 1, 0.6, 0.4) && light(lx, lz, 4, 0xffa040)));
            if (room.id === 'gatehall') {
              prop(C.runeStones[0], room.x - 6, room.z - 4, 0, 1, 0.9);
              prop(C.runeStones[1], room.x + 6, room.z - 4, 0, 1, 0.9);
              prop(C.dwarfKing, room.x, room.z - 8, 0, 0.5, 1.6);
            }
            if (room.id === 'delvings') {
              scatter(6, (lx, lz, a, q) => prop([C.carts[2], C.blocks, C.orePiles[0], C.timber, C.scaffold, C.mineEntrance][q], lx, lz, a, 1, 1.4));
              ring(5, 1.2, (lx, lz, a) => stalagmite(lx, lz, 0.9));
            }
            break;
          case 'fungus':
            scatter(26, (lx, lz, a, q) => mushroom(lx, lz, 0.8 + hash3(q, k, 4, seed) * 1.8, q));
            ring(10, 1.2, (lx, lz, a, q) => mushroom(lx, lz, 1.6 + (q % 3) * 0.6, q + 1));
            for (let q = 0; q < 4; q++) {
              const a = (q / 4) * Math.PI * 2;
              light(room.x + Math.cos(a) * room.r * 0.5, room.z + Math.sin(a) * room.r * 0.5, 2, q % 2 ? 0x3ad8b0 : 0x6a9aff);
            }
            break;
          case 'crystal':
            ring(14, 1.4, (lx, lz, a, q) => crystalCluster(lx, lz, 1.2 + (q % 3) * 0.5, q));
            scatter(8, (lx, lz, a, q) => crystalCluster(lx, lz, 0.9 + (q % 2) * 0.6, q + 5));
            if (M.crystals) scatter(5, (lx, lz, a, q) => prop(M.crystals[q % 3], lx, lz, a, 1.6 + (q % 2) * 0.6, 0.9));
            for (let q = 0; q < 5; q++) {
              const a = (q / 5) * Math.PI * 2;
              light(room.x + Math.cos(a) * room.r * 0.55, room.z + Math.sin(a) * room.r * 0.55, 2.4, q % 2 ? 0x7fe8ff : 0xb08aff);
            }
            light(room.x, room.z, 3, 0x9ab8ff);
            break;
          case 'lake':
            ring(16, 1.2, (lx, lz, a, q) => stalagmite(lx, lz, 0.8 + (q % 3) * 0.5));
            ring(8, 0.5, (lx, lz, a, q) => crystalCluster(lx, lz, 1, q));
            light(room.x, room.z, 2, 0x4ac8ff);
            torchRing(4, blueTorch, 0x4ac8ff, 4);
            break;
          case 'magma': {
            ring(14, 1.2, (lx, lz, a, q) => stalagmite(lx, lz, 1 + (q % 3) * 0.5, darkRock));
            if (C.oreVeins?.obsidian) ring(6, 2.4, (lx, lz, a) => prop(C.oreVeins.obsidian, lx, lz, a, 1.2, 1));
            for (let q = 0; q < 6; q++) {
              const a = (q / 6) * Math.PI * 2;
              light(room.x + Math.cos(a) * (room.lava || 6), room.z + Math.sin(a) * (room.lava || 6), 1.5, 0xff6a1a);
            }
            break;
          }
          case 'bones':
            prop(TM.boneArch, room.x, room.z, 0.4, 1, 3, 0);
            if (M.orcBones) scatter(8, (lx, lz, a, q) => prop(M.orcBones[q % 2], lx, lz, a, 1.3, 1));
            torchRing(4, greenTorch, 0x5ad84a);
            break;
          default:
            extra?.room?.(room, { ...kit, ring, scatter, torchRing, k });
            break;
        }
        // Every cavern: stalagmites at the foot of its walls (not where the walls are cut stone).
        if (!extra?.hewn) ring(10, 0.6, (lx, lz, a, q) => stalagmite(lx, lz, 0.7 + (q % 4) * 0.3), 0.2);
      } else if (def.theme === 'sewer') {
        torchRing(room.r > 12 ? 8 : 4, torch, 0xffb060, 1.2);
        // Drain pipes out of the walls, slime pooled under them, crates and barrels in the dry corners.
        ring(room.r > 12 ? 8 : 4, 0.4, (lx, lz, a, q) => {
          if (!free(lx, lz, 0.8)) return;
          const x = OX + lx;
          const z = OZ + lz;
          const y = sample(x, z);
          mesh(pipeGeo, ironMat, x - Math.cos(a) * 0.4, y + 2.6, z - Math.sin(a) * 0.4, 1, 1.6, 1, 0, Math.PI / 2, 0).rotation.set(Math.PI / 2, 0, -a + Math.PI / 2, 'YXZ');
          mesh(capGeo, slimeMat, x, y + 0.02, z, 0.9, 0.08, 0.9);
          taken.push({ x: lx, z: lz, r: 0.8 });
        }, 0.9);
        if (M.barrel && M.crate) scatter(room.r > 12 ? 8 : 3, (lx, lz, a, q) => prop([M.barrel[0], M.crate[0], M.barrel[1], M.crate[1]][q % 4], lx, lz, a, 1, 0.7));
        if (room.pool) {
          // Square pillars round the cistern's pool, holding up the city.
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const t of [0.45, 0.85]) {
            const lx = room.x + sx * room.r * t;
            const lz = room.z + sz * room.r * t;
            if (!clear(lx, lz, 1)) continue;
            mesh(boxGeo, brickMat, OX + lx, sample(OX + lx, OZ + lz) + 2.6, OZ + lz, 1.6, 5.2, 1.6);
            world.circle(OX + lx, OZ + lz, 1.1);
            taken.push({ x: lx, z: lz, r: 1.4 });
          }
          light(room.x, room.z, 2, 0x6ad8b0);
        }
      } else if (def.theme === 'mine') {
        torchRing(room.r > 12 ? 6 : 4, torch, 0xffb060, 1.4);
        if (room.dressed === 'shaft') {
          prop(C.crane, room.x + room.r * 0.5, room.z - 1, 0.4, 1, 1.4);
          scatter(5, (lx, lz, a, q) => prop([C.carts[0], C.timber, C.blocks, C.orePiles[3], C.carts[2]][q], lx, lz, a, 1, 1.2));
        } else {
          ring(4, 0.8, (lx, lz, a) => prop(C.scaffold, lx, lz, a + Math.PI / 2, 0.8, 1.6, 0), 1.2);
          scatter(3, (lx, lz, a, q) => prop([C.carts[q % 4], C.orePiles[q % 4], C.timber][q], lx, lz, a, 1, 1.2));
        }
        if (room.id === 'motherlode') {
          ring(10, 0.6, (lx, lz, a, q) => crystalCluster(lx, lz, 1.1 + (q % 3) * 0.4, q));
          light(room.x, room.z, 3, 0xd84aff);
        }
      }
    });
    // Along the tunnels: timber supports in the mine, lanterns in the sewers, crystals and stalagmites in the Deeps.
    for (const [a, b, hw] of def.tunnels) {
      const A = def.rooms.find((r) => r.id === a);
      const B = def.rooms.find((r) => r.id === b);
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const L = Math.hypot(dx, dz);
      const ux = dx / L;
      const uz = dz / L;
      for (let s = A.r + 4; s < L - B.r - 3; s += def.theme === 'mine' ? 9 : 14) {
        const cx = A.x + ux * s;
        const cz = A.z + uz * s;
        const rot = Math.atan2(ux, uz);
        if (def.theme === 'mine') {
          // A support frame: two posts and a cap across the tunnel, and rails down the middle.
          const y = sample(OX + cx, OZ + cz);
          for (const side of [-1, 1]) {
            const px = cx - uz * side * (hw - 0.6);
            const pz = cz + ux * side * (hw - 0.6);
            if (!clear(px, pz, 0)) continue;
            mesh(boxGeo, timberMat, OX + px, y + 1.9, OZ + pz, 0.4, 3.8, 0.4, rot);
            world.circle(OX + px, OZ + pz, 0.3);
          }
          mesh(boxGeo, timberMat, OX + cx, y + 3.9, OZ + cz, hw * 2, 0.4, 0.5, rot);
          add(C.rails, OX + cx, y + 0.02, OZ + cz, rot, 1);
          if (Math.floor(s) % 27 < 9) light(cx, cz, 3, 0xffb060);
        } else if (def.theme === 'sewer') {
          for (const side of [-1, 1]) {
            const px = cx - uz * side * (hw - 0.4);
            const pz = cz + ux * side * (hw - 0.4);
            if (side > 0 && prop(torch, px, pz, rot, 1, 0.4, 0.2)) light(px, pz, 2, 0xffb060);
          }
        } else if (extra?.tunnel) extra.tunnel({ cx, cz, ux, uz, hw, s, rot }, kit);
        else {
          const side = Math.floor(s) % 2 ? 1 : -1;
          const px = cx - uz * side * (hw - 0.8);
          const pz = cz + ux * side * (hw - 0.8);
          if (Math.floor(s) % 3) stalagmite(px, pz, 0.7);
          else {
            crystalCluster(px, pz, 0.8, Math.floor(s));
            light(px, pz, 1.6, 0x7fe8ff);
          }
        }
      }
    }
    // The way in: torches either side of the gate.
    for (const s of [-1, 1]) if (prop(torch, def.gate.x + s * 5, def.gate.z - 3, 0, 1.2, 0.4, 0.2)) light(def.gate.x + s * 5, def.gate.z - 3, 2.4, 0xffb060);
  }

  /* ------------------------------------------------------------ the Deep Mine's ore ------------------------------------------------------------ */

  const nodes = [];
  function buildOres() {
    if (def.kind !== CAS_DENS.mine.kind || nodes.length) return;
    const solidMat = (p) => (p.kind === 'solid' ? world.mats.solid : p.kind === 'glow' ? world.mats.glow : world.mats.window);
    const toGroup = (parts) => {
      const g = new THREE.Group();
      for (const p of parts) g.add(new THREE.Mesh(p.geo, solidMat(p)));
      return g;
    };
    for (const o of deepMineOres()) {
      const gy = sample(o.x, o.z);
      const full = toGroup(buildOreRock(o.type, 3 + o.i * 2, false));
      const dead = toGroup(buildOreRock(o.type, 3 + o.i * 2, true));
      const root = new THREE.Group();
      root.position.set(o.x, gy, o.z);
      root.rotation.y = hash3(o.i, 1, 2, 77) * Math.PI * 2;
      dead.visible = false;
      root.add(full, dead);
      group.add(root);
      const inward = Math.atan2(o.cz - o.z, o.cx - o.x);
      nodes.push({
        id: `${o.type}${o.i}`,
        serverId: `ore_${o.type}_${o.i}`,
        type: o.type,
        home: o.type,
        seed: 3 + o.i * 2,
        shadow: false,
        x: o.x,
        z: o.z,
        y: gy,
        standX: o.x + Math.cos(inward) * 1.45,
        standZ: o.z + Math.sin(inward) * 1.45,
        root,
        full,
        dead,
        ready: true,
        respawnT: 0,
        pop: 0,
        den: def.kind,
      });
      world.circle(o.x, o.z, 0.78);
      taken.push({ x: o.x - OX, z: o.z - OZ, r: 1.6 });
    }
    world.rockNodes = [...(world.rockNodes || []), ...nodes];
  }

  function paintMap() {
    if (typeof document === 'undefined') return null;
    ensureGround();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = D;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, D);
    for (let i = 0; i < W * D; i++) {
      const wet = P.wet[i];
      let rgb = [34, 32, 40];
      if (wet === 1 || wet === 4) rgb = ON_MAP[def.pool] ?? [40, 90, 130];
      else if (wet === 2) rgb = ON_MAP[def.fluid] ?? [230, 100, 30];
      else if (wet === 5) rgb = [8, 6, 12];
      else if (wet === 3) rgb = [90, 110, 60];
      else if (P.block?.[i]) rgb = [74, 72, 82];
      else if (P.deck?.[i]) rgb = [158, 146, 124];
      else if (P.open[i]) rgb = def.theme === 'mine' ? [150, 126, 100] : def.theme === 'sewer' ? [140, 136, 128] : [120, 124, 136];
      img.data[i * 4] = rgb[0];
      img.data[i * 4 + 1] = rgb[1];
      img.data[i * 4 + 2] = rgb[2];
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (def.kind === CAS_DENS.mine.kind) {
      ctx.fillStyle = '#ffd04a';
      for (const o of deepMineOres()) ctx.fillRect(o.x - OX - 1, o.z - OZ - 1, 2, 2);
    }
    return c;
  }

  const outer = def.outer;
  return {
    kind: def.kind,
    name: def.name,
    banner: def.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    get minimap() {
      return (minimap ||= paintMap());
    },
    lights,
    spawn: { x: OX + def.spawn.x, z: OZ + def.spawn.z },
    exitZ: OZ + def.gate.z,
    gateX: OX + def.gate.x,
    outside: { x: outer.landing.x, y: 0, z: outer.landing.z },
    outerGate: outer.gate,
    area: def.area,
    areaBanner: def.areaBanner,
    hint: def.hint,
    enterNote: def.enterNote,
    posts: denPosts(def),
    rooms: def.rooms.map((r) => ({ name: r.name, x: OX + r.x, z: OZ + r.z, r: r.r })),
    oreNodes: nodes,
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    /** Build the meshes and props: the first time a hunter goes in. */
    prepare() {
      build();
    },
    /** The mine's ore nodes are registered at once, so World 1's node states reach them before anyone goes down. */
    registerNodes() {
      buildOres();
    },
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      ensureGround();
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return P.open[lz * W + lx] === 1;
    },
    /** The cavern a position is in, for the HUD. */
    roomAt(x, z) {
      ensureGround();
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return null;
      const k = P.room[lz * W + lx];
      return k ? def.rooms[k - 1].name : null;
    },
  };
}

/** All of them, in the order the world lists them. */
export function buildCasindoraDens(world) {
  return {
    deeps: buildCasDen(world, CAS_DENS.deeps),
    sewers: buildCasDen(world, CAS_DENS.sewers),
    mine: buildCasDen(world, CAS_DENS.mine),
    blackrock: buildBlackrockDelve(world, buildCasDen),
    titanfold: buildTitanFold(world, buildCasDen),
    emberdeep: buildEmberdeep(world, buildCasDen),
    hellmaw: buildHellmaw(world, buildCasDen),
    riddletomb: buildRiddleTomb(world, buildCasDen),
    orrery: buildStarfallOrrery(world, buildCasDen),
    sangrave: buildCastleSangrave(world, buildCasDen),
    hollowmere: buildHollowmere(world, buildCasDen),
    loomdeep: buildLoomdeep(world, buildCasDen),
  };
}
