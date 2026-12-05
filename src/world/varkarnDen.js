import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { bundle, buildCrystal } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { VARKARN_DEN as V } from '../data/varkarnDen.js';
import { VARK } from '../data/varkarn.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

const ROCK = { sand: 0xd8b878, sandHi: 0xecd096, sandLo: 0xb89858, stone: 0xa87848, stoneLo: 0x7a5432, dark: 0x4e3424 };

const entryHall = (x, z) => x >= 30 && x < 42 && z >= 136 && z < D;

/**
 * The hollow's floor plan: open ground (the burrow, its hollows, the vault and the entry hall), with the
 * pillars standing in the vault. Pure, so tests can check it.
 */
export function planVarkarnDen() {
  const open = new Uint8Array(W * D);
  const vault = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 71);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, cz - hz) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        vault[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) vault[i] = 0;
    }
  }
  return { open, vault };
}

/* ------------------------------- voxel props ------------------------------- */

/** A plate of chitin Varkarn has shed: a curved maroon shell as big as a house, banded in old gold, a row of horn spikes down its spine. */
function buildShedPlate(seed) {
  const L = 44;
  const H = 40;
  const T = 22;
  const M = new VoxelModel(L, H, T);
  for (let x = 0; x < L; x++) {
    const u = (x + 0.5 - L / 2) / (L / 2);
    for (let y = 0; y < H; y++) {
      const v = y / (H - 1);
      // A shell leaning back: an arc across, tapering to a rounded crown.
      const half = Math.sqrt(Math.max(0, 1 - v * v * 0.92));
      if (Math.abs(u) > half) continue;
      const bow = (1 - u * u) * 7 + v * 9;
      const z0 = Math.floor(2 + bow);
      const edge = Math.abs(u) > half - 0.09 || y < 2;
      const band = y % 11 === 9 || y % 11 === 10;
      for (let k = 0; k < 3; k++) {
        const z = z0 + k;
        if (z >= T) continue;
        let c = k === 0 ? VARK.plateLo : hash3(x >> 2, y >> 2, seed, 3) > 0.55 ? VARK.plateMid : VARK.plate;
        if (k === 2 && hash3(x >> 1, y >> 1, seed, 4) > 0.86) c = VARK.plateHi;
        if (edge || band) c = k === 2 ? (hash3(x, y, seed, 5) > 0.6 ? VARK.goldHi : VARK.gold) : VARK.goldLo;
        // Cracks where it split from the hide, the vein's light still in them.
        const crack = k === 2 && !edge && Math.abs(Math.sin(x * 0.37 + seed) * 9 + 14 - y + Math.sin(y * 0.5) * 2) < 0.6;
        M.set(x, y, z, crack ? VARK.crystal : J(c, x, y, z, seed, 0.05), crack);
      }
      // Horn spikes down the spine.
      if (Math.abs(u) < 0.06 && y % 9 === 4 && y > 6) {
        for (let s = 0; s < 6; s++) {
          const z = z0 + 3 + s;
          if (z >= T) break;
          const c = s > 3 ? VARK.tuskHi : s > 1 ? VARK.tusk : VARK.tuskLo;
          M.set(x, y + (s >> 1), z, c);
          if (s < 3) M.set(x + 1, y + (s >> 1), z, c);
        }
      }
    }
  }
  return bundle([[M, 0.16, L / 2, 0, 4]]);
}

/** The heart of the crystal vein: a crown of great amber crystals bursting from the wall, the tallest as high as the vault. */
function buildVeinHeart() {
  const S = 56;
  const H = 76;
  const M = new VoxelModel(S, H, 30);
  const spire = (bx, bz, h, r, lean, seed) => {
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const rr = t > 0.82 ? r * (1 - t) / 0.18 : r * (0.8 + 0.2 * Math.sin(t * 3));
      const cx = bx + lean * y;
      for (let z = Math.floor(bz - rr); z <= bz + rr; z++) {
        for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
          if (Math.abs(x + 0.5 - cx) + Math.abs(z + 0.5 - bz) > rr * 1.25) continue;
          const core = Math.abs(x + 0.5 - cx) + Math.abs(z + 0.5 - bz) < rr * 0.5;
          const facet = hash3(x >> 1, y >> 3, z >> 1, seed) > 0.5;
          const c = core || t > 0.93 ? VARK.crystalHi : facet ? VARK.crystal : t < 0.25 ? VARK.crystalLo : 0xf09428;
          M.set(x, y, z, c, true);
        }
      }
    }
  };
  spire(28, 14, 74, 6.5, 0, 1);
  spire(17, 16, 54, 5, -0.07, 2);
  spire(39, 16, 58, 5.2, 0.07, 3);
  spire(8, 18, 34, 4, -0.16, 4);
  spire(48, 18, 38, 4, 0.14, 5);
  spire(23, 22, 26, 3.2, -0.05, 6);
  spire(34, 23, 22, 3, 0.06, 7);
  // The rock it breaks out of.
  for (let x = 0; x < S; x++) {
    for (let z = 0; z < 30; z++) {
      const top = 7 + vnoise(x * 0.2, z * 0.2, 9) * 7 - Math.abs(x - S / 2) * 0.12 - z * 0.1;
      for (let y = 0; y < top; y++) {
        if (M.get && M.get(x, y, z)) continue;
        const c = hash3(x >> 1, y >> 1, z >> 1, 10) > 0.5 ? ROCK.stone : ROCK.stoneLo;
        M.set(x, y, z, J(c, x, y, z, 11, 0.06));
      }
    }
  }
  return bundle([[M, 0.2, S / 2, 0, 15]]);
}

/** A clutch of Tusk Beetle eggs: amber globes glued to the floor in a crust of sand. */
function buildEggClutch(seed) {
  const M = new VoxelModel(24, 12, 24);
  for (let k = 0; k < 7; k++) {
    const cx = 5 + hash3(k, 1, seed, 2) * 14;
    const cz = 5 + hash3(k, 2, seed, 2) * 14;
    const r = 2.4 + hash3(k, 3, seed, 2) * 1.6;
    for (let y = 0; y < r * 2; y++) {
      for (let z = Math.floor(cz - r); z <= cz + r; z++) {
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - r) * 0.8, z + 0.5 - cz);
          if (d > r) continue;
          // A dark grub curled in the middle of each, seen through the shell.
          if (d < r * 0.4 && y < r) { M.set(x, y + 1, z, VARK.plate); continue; }
          const lit = d > r * 0.8 && y > r;
          M.set(x, y + 1, z, lit ? VARK.crystalHi : y > r * 0.7 ? VARK.crystal : 0xf09428, true);
        }
      }
    }
  }
  for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) {
    if (Math.hypot(x - 12, z - 12) < 10 + hash3(x, 0, z, seed) * 2) M.set(x, 0, z, J(ROCK.sandLo, x, 0, z, seed, 0.06));
  }
  return bundle([[M, 0.1, 12, 0, 12]]);
}

/**
 * The Ironhide Hollow. A map of its own, far from the overworld: a sandstone burrow under the dunes, lit by
 * the living crystal vein in its walls and guarded by Tusk Beetles, winds north into a vault whose roof has
 * fallen in. Varkarn the Unbreakable stands there before the heart of the vein.
 */
export function buildVarkarnDen(world) {
  const { open, vault } = planVarkarnDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  // The vein runs through the walls in a few long seams; ground and rock near one glow amber.
  const vein = (x, z) => {
    const a = Math.abs(Math.sin(x * 0.11 + z * 0.05) * 14 + Math.sin(z * 0.09) * 6 - ((x + z * 0.4) % 23) + 11);
    return Math.max(0, 1 - a / 3.2);
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 72);
      const patch = vnoise(x * 0.16, z * 0.16, 73) * 0.7 + vnoise(x * 0.45, z * 0.45, 74) * 0.3;
      const glow = vein(x, z);
      let h = FLOOR + n * 0.08;
      let tile = patch < 0.3 ? TILE.GRAVEL : TILE.SAND;
      let r = 0.98 + glow * 0.3;
      let g = 0.86 + glow * 0.12;
      let b = 0.66 - glow * 0.1;
      if (vault[i]) {
        // The middle of the vault is bright, drifted sand where the roof fell in.
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const lit = Math.max(0, 1 - cd / 11);
        tile = TILE.SAND;
        r += lit * 0.2;
        g += lit * 0.2;
        b += lit * 0.2;
        h += lit * 0.25 * vnoise(x * 0.3, z * 0.3, 75);
      }
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.12, z * 0.14, 76) * 0.65 + vnoise(x * 0.4, z * 0.4, 81) * 0.35;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 77) * 1.2;
        // Round the vault the wall climbs in broken shelves to the hole in the roof; the pillars stand as tall.
        if (cd < V.hall.r) h = 13.5 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 12) h = (beyond < 2 ? 8.4 : beyond < 5 ? 11.6 : 15) + vnoise(x * 0.3, z * 0.3, 78);
        // Sandstone in broad warm bands, darker toward the deep rock.
        tile = strata > 0.66 ? TILE.DIRT : strata < 0.36 ? TILE.SAND : TILE.GRAVEL;
        r = (tile === TILE.SAND ? 0.86 : tile === TILE.DIRT ? 1.0 : 1.12) + strata * 0.1 + glow * 0.5;
        g = (tile === TILE.SAND ? 0.7 : tile === TILE.DIRT ? 0.74 : 0.82) + strata * 0.06 + glow * 0.2;
        b = (tile === TILE.SAND ? 0.5 : tile === TILE.DIRT ? 0.52 : 0.56) - glow * 0.12;
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'varkarn-den';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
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
  const amber = [1, 2, 3].map((s) => buildCrystal(s + 40, VARK.crystal));

  /* ------------------------------ the crystal vein ------------------------------ */
  // Amber crystals grow out of the foot of the walls wherever a seam of the vein meets open ground,
  // and light the burrow: there are no torches down here.
  let grown = 0;
  let lit = 0;
  for (let z = 2; z < D - 2; z++) {
    for (let x = 2; x < W - 2; x++) {
      const i = z * W + x;
      if (open[i]) continue;
      const beside = open[i - 1] || open[i + 1] || open[i - W] || open[i + W];
      if (!beside) continue;
      const n = noise(x, z, 79);
      if (vein(x, z) < 0.35 && n < 0.93) continue;
      if (n < 0.45 || grown >= 150) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      // Stand it on the floor just inside the wall, leaning on it.
      const ox = open[i - 1] ? -0.55 : open[i + 1] ? 0.55 : 0;
      const oz = open[i - W] ? -0.55 : open[i + W] ? 0.55 : 0;
      add(amber[grown % 3], wx + ox, FLOOR - 0.1, wz + oz, n * 40, 1.6 + (grown % 4) * 0.55);
      if (grown % 5 === 0 && lit < 26) {
        lights.push({ x: wx + ox, y: FLOOR + 1.6, z: wz + oz, color: VARK.crystal });
        lit++;
      }
      grown++;
    }
  }
  // A few high on the vault's shelves and the pillars, so the light climbs the walls.
  for (const [lx, lz, pr] of V.pillars) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + lx;
      const x = OX + lx + Math.cos(a) * (pr + 0.5);
      const z = OZ + lz + Math.sin(a) * (pr + 0.5);
      add(amber[k % 3], x, FLOOR - 0.1 + (k % 2) * 0.2, z, a, 1.8 + (k % 3) * 0.5);
    }
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    lights.push({ x: OX + lx, y: FLOOR + 2.4, z: OZ + lz + pr + 1, color: VARK.crystal });
  }

  /* ------------------------------- the heart ------------------------------- */
  const heart = add(buildVeinHeart(), V.heart.x, FLOOR - 0.4, V.heart.z, 0, 1);
  heart.name = 'varkarn-vein-heart';
  for (let dx = -5; dx <= 5; dx += 2) world.circle(V.heart.x + dx, V.heart.z + 0.6, 1.6);
  lights.push({ x: V.heart.x, y: FLOOR + 5, z: V.heart.z + 4, color: VARK.crystalHi });
  lights.push({ x: V.heart.x - 6, y: FLOOR + 3, z: V.heart.z + 5, color: VARK.crystal });
  lights.push({ x: V.heart.x + 6, y: FLOOR + 3, z: V.heart.z + 5, color: VARK.crystal });

  /* ------------------------------ shed plates ------------------------------ */
  const plates = [buildShedPlate(1), buildShedPlate(2)];
  V.plates.forEach(([lx, lz, yaw], k) => {
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    // Lean each one back against the wall behind it, its outer face to the vault.
    const face = Math.atan2(V.hall.x - x, V.hall.z - z);
    const g = add(plates[k % 2], x, FLOOR - 0.2, z, face + yaw * 0.3, 1 + (k % 2) * 0.12);
    g.rotation.order = 'YXZ';
    g.rotation.x = -0.32;
    g.name = 'varkarn-shed-plate';
    for (let s = -2; s <= 2; s++) world.circle(x + Math.cos(face) * s * 1.5, z - Math.sin(face) * s * 1.5, 1.5);
  });

  /* ------------------------------ beetle hollows ------------------------------ */
  const eggs = [buildEggClutch(1), buildEggClutch(2), buildEggClutch(3)];
  let clutch = 0;
  for (const [px, pz, pr] of V.hollows) {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + px * 0.3;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.2));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.2));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      add(eggs[clutch % 3], x, sample(x, z), z, a, 1 + (clutch % 2) * 0.25);
      world.circle(x, z, 0.9);
      if (k === 0) lights.push({ x, y: FLOOR + 1.2, z, color: VARK.crystalLo });
      clutch++;
    }
  }
  // What the beetles have dragged down here, and what Varkarn has trodden on.
  for (const [lx, lz, kind, s] of [[47, 112, 'ribCage', 0.5], [31, 90, 'tusks', 0.6], [19, 75, 'ribCage', 0.45], [26, 40, 'tusks', 0.8], [47, 38, 'ribCage', 0.7], [22, 22, 'tusks', 0.7], [50, 20, 'ribCage', 0.6]]) {
    if (!cellOpen(lx, lz) || !A?.[kind]) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(A[kind][(lx + lz) % A[kind].length], x, sample(x, z), z, lx, s);
    world.circle(x, z, 0.7);
  }
  // Fallen rock along the walls, never in the walking line.
  let rocks = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || rocks >= 46) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge || noise(x, z, 80) > 0.07) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      add(rocks % 3 === 0 ? m.boulders[rocks % 2] : m.rocks[rocks % 4], wx, sample(wx, wz), wz, x * z, 0.8 + (rocks % 3) * 0.3);
      world.circle(wx, wz, 0.5);
      rocks++;
    }
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'varkarn-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xffc070 });

  /* ------------------------------ the fallen roof ------------------------------ */
  // Desert light falls through the hole in the vault's roof in a broad shaft.
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float ray = 0.55 + 0.45 * sin(vUv.x * 40.0 + sin(uTime * 0.3 + vUv.x * 9.0) * 2.0);
        float a = smoothstep(0.0, 0.25, vUv.y) * (1.0 - vUv.y * 0.35) * ray * 0.1;
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.68) * a, a);
      }`,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 10.5, 26, 24, 1, true), shaftMat);
  shaft.position.set(V.hall.x, FLOOR + 13, V.hall.z);
  shaft.name = 'varkarn-light-shaft';
  shaft.renderOrder = 5;
  group.add(shaft);
  lights.push({ x: V.hall.x, y: FLOOR + 6, z: V.hall.z, color: 0xffe2b0 });

  /* ------------------------------- particles ------------------------------- */
  // Motes of the vein's light drifting up through the burrow, and sand sifting down the shaft.
  const BITS = 240;
  const openCells = [];
  const vaultCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (vault[i] && Math.hypot((i % W) + 0.5 - hx, Math.floor(i / W) + 0.5 - hz) < 9) vaultCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e23);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.sand = k % 3 === 0;
    const cells = s.sand ? vaultCells : openCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = s.sand ? FLOOR + 10 + R() * 12 : FLOOR + 0.2 + R() * 3;
    s.vy = s.sand ? -(1.6 + R() * 1.6) : 0.25 + R() * 0.5;
    s.max = s.sand ? 6 + R() * 3 : 4 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 3 === 0 ? [0.95, 0.84, 0.6] : k % 3 === 1 ? [1.0, 0.72, 0.26] : [1.0, 0.9, 0.62], k * 3);
    size[k] = k % 3 === 0 ? 0.06 + F() * 0.05 : 0.1 + F() * 0.1;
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
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
      varying vec3 vCol; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; if (abs(c.x) + abs(c.y) > 0.5) discard; gl_FragColor = vec4(vCol * vA, vA); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);

  const minimap = paintHollowMap(open, vault);

  return {
    kind: 'varkarn',
    name: V.name,
    banner: V.banner,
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
    area: 'The Oasis',
    areaBanner: ['The Monster Gate', 'The Oasis'],
    hint: `The Ironhide Hollow — the lair of Varkarn the Unbreakable. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Tusk Beetles nest along the burrow. Varkarn the Unbreakable stands in the vault at its end, and its plates regrow if you let it rest.',
    /** What stands where: the Tusk Beetles along the burrow, then Varkarn in the vault. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'tuskbeetle', x, z, delay: 30 })),
      { type: 'varkarn', x: V.nest.x, z: V.nest.z, delay: 120 },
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
      return open[lz * W + lx] === 1;
    },
    /** Drifts the motes and the falling sand. Called every frame while the hollow is on screen. */
    update(dt) {
      if (!group.visible) return;
      shaftMat.uniforms.uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        s.x += Math.sin(s.age * 1.3 + s.phase) * 0.25 * dt;
        s.y += s.vy * dt;
        s.z += Math.cos(s.age * 1.1 + s.phase) * 0.25 * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        life[k] = Math.sin(Math.min(1, s.age / s.max) * Math.PI) * (s.sand ? 0.5 : 0.9);
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintHollowMap(open, vault) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = vault[i] ? [226, 196, 132] : open[i] ? [196, 164, 104] : [74, 48, 34];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#ffb040';
  ctx.fillRect(V.heart.x - OX - 3, V.heart.z - OZ - 1, 6, 3);
  ctx.fillStyle = '#9a3a36';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
