import { SURFACE_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { ClockBits, seedHash, spotSeed } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { bundle } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { BELLWARDEN_DEN as V } from '../data/bellwardenDen.js';
import { BELL } from '../data/bellwarden.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

const ROCK = { wet: 0x262c30, dark: 0x1c2226, mid: 0x3a4448, hi: 0x56646a, sand: 0x8a8670, sandLo: 0x5e5c4c };
const WOOD = { lo: 0x3a2a1c, mid: 0x5a4430, hi: 0x7a6044, rot: 0x2e3a26 };
const ANEMONE = [[0x46f0c0, 0xc8fff0], [0xff6aa8, 0xffd0e4], [0xa070ff, 0xe0d0ff], [0xffb050, 0xfff0c0]];

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 166 && z < D;
const hx = V.hall.x - OX;
const hz = V.hall.z - OZ;
/** The drowned church: a squared-off ellipse round the nave, its long axis running north to the sea-arch. */
const churchShape = (x, z) => (Math.abs(x - hx) / 31) ** 3.2 + (Math.abs(z - hz) / 34) ** 3.2;

/**
 * The belfry's floor plan: open ground (the tunnel, its grottos, the drowned church and the entry hall), the
 * church itself, and the shallow water (the church floor and the tide pools). The broken pillars of the nave
 * are closed. Pure, so tests can check it.
 */
export function planBellwardenDen() {
  const open = new Uint8Array(W * D);
  const church = new Uint8Array(W * D);
  const wet = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 91);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 1.1;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 1.1) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (churchShape(cx, cz) < 1 + (n - 0.5) * 0.12) {
        isOpen = true;
        church[i] = 1;
        wet[i] = 1;
      }
      for (const [px, pz, pr] of V.pools) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.6) wet[i] = 1;
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        church[i] = 0;
        wet[i] = 0;
      }
    }
  }
  return { open, church, wet };
}

/* ------------------------------- voxel props ------------------------------- */

/** Barnacles, weed and salt crust over a surface voxel, by how high it sits on the prop (`t` 0 at the waterline). */
function seaWorn(c, x, y, z, t, seed) {
  const h = hash3(x, y, z, seed);
  if (t < 0.18 && h < 0.5) return J(h < 0.2 ? BELL.mossLo : BELL.moss, x, y, z, seed + 1, 0.08);
  if (h > 0.93 - (1 - t) * 0.08) return J(h > 0.975 ? BELL.barnacleHi : BELL.barnacle, x, y, z, seed + 2, 0.05);
  return c;
}

/** A fishing boat run aground on its side: clinker planks, broken ribs standing proud, a snapped mast and its net. */
export function buildWreck(seed) {
  const L = 44;
  const H = 18;
  const T = 22;
  const M = new VoxelModel(L, H, T);
  for (let x = 0; x < L; x++) {
    const u = (x + 0.5) / L;
    // The hull narrows to a bow at one end and a square transom at the other.
    const beam = Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5 + 0.12) * 8.5 * (u > 0.9 ? 1 - (u - 0.9) * 4 : 1);
    for (let a = 0; a < 40; a++) {
      const ang = (a / 40) * Math.PI;
      const y = Math.round(1 + Math.sin(ang) * (beam * 0.75 + 2));
      const z = Math.round(T / 2 + Math.cos(ang) * beam);
      // Torn open along the top strakes in the middle.
      const torn = ang > 1.7 && ang < 2.8 && u > 0.28 && u < 0.66 && hash3(x >> 2, a >> 2, seed, 3) > 0.35;
      if (torn) continue;
      const strake = Math.floor(a / 4);
      const lap = a % 4 === 3;
      let col = lap ? WOOD.lo : J(strake % 3 === 0 ? WOOD.hi : WOOD.mid, x, y, z, seed + strake, 0.07);
      if (a < 6 && hash3(x, y, z, seed + 9) > 0.4) col = J(0x2a4a5a, x, y, z, seed + 10, 0.05);
      M.set(x, y, z, seaWorn(col, x, y, z, y / H, seed + 20));
    }
    // Ribs, every few planks, standing up where the side is gone.
    if (x % 5 === 2 && u > 0.1 && u < 0.9) {
      for (let a = 0; a < 40; a++) {
        const ang = (a / 40) * Math.PI;
        const r = beam - 0.8;
        M.set(x, Math.round(1 + Math.sin(ang) * (r * 0.75 + 2)), Math.round(T / 2 + Math.cos(ang) * r), J(WOOD.lo, x, a, seed, seed + 30));
      }
    }
  }
  // The keel and the broken mast lying across the hull, a net still knotted to it.
  for (let x = 0; x < L; x++) M.set(x, 0, T / 2, J(WOOD.lo, x, 0, 0, seed + 31));
  for (let k = 0; k < 30; k++) {
    const x = 14 + k * 0.9;
    const y = 4 + k * 0.42;
    for (const dz of [0, 1]) M.set(x, y, 4 + dz + (k >> 3), J(WOOD.hi, k, dz, 0, seed + 32));
  }
  for (let x = 16; x < 34; x++) for (let y = 2; y < 10; y++) if ((x + y) % 3 === 0 || (x - y) % 3 === 0) M.set(x, y, 3, J(BELL.rope, x, y, 3, seed + 33));
  return bundle([[M, 0.15, L / 2, 0, T / 2]]);
}

/** A church pew, its back broken, sunk at one end and crusted with barnacles. */
function buildPew(seed) {
  const L = 40;
  const M = new VoxelModel(L, 16, 8);
  const dip = (x) => Math.round(((x + 0.5) / L) * 3 * (hash3(seed, 1, 2, 3) > 0.5 ? 1 : -1) + 1.5);
  for (let x = 0; x < L; x++) {
    const d = dip(x);
    const y0 = Math.max(0, 5 - d);
    // The seat.
    for (let z = 1; z < 7; z++) M.set(x, y0, z, seaWorn(J(z === 1 ? WOOD.hi : WOOD.mid, x, y0, z, seed, 0.07), x, y0, z, 0.1, seed + 40));
    // Legs at the ends and the middle.
    if (x % 18 < 2) for (let y = 0; y < y0; y++) for (const z of [1, 6]) M.set(x, y, z, J(WOOD.lo, x, y, z, seed + 1));
    // The back, missing a chunk where something heavy went through it.
    const broke = x > 14 && x < 23 && hash3(seed, 5, 6, 7) > 0.3;
    const top = broke ? y0 + 2 + (x % 3) : y0 + 10;
    for (let y = y0 + 1; y < Math.min(16, top); y++) {
      const carve = y === y0 + 8 && x % 4 === 1;
      M.set(x, y, 6, seaWorn(J(carve ? WOOD.lo : WOOD.mid, x, y, 6, seed + 2, 0.07), x, y, 6, (y - y0) / 10, seed + 41));
      if (y === top - 1) M.set(x, y, 7, J(WOOD.hi, x, y, 7, seed + 3));
    }
    if (x === 0 || x === L - 1) for (let y = y0; y < y0 + 11; y++) for (let z = 1; z < 8; z++) if (z > 4 || y < y0 + 4) M.set(x, y, z, J(WOOD.lo, x, y, z, seed + 4));
  }
  return bundle([[M, 0.12, L / 2, 0, 4]]);
}

/** A broken pillar of the nave's arcade: a sea-worn column on a square base, its capital and a stub of arch. */
function buildPillar(seed, height) {
  const R = 9;
  const S = 2 * R + 4;
  const H = height + 18;
  const M = new VoxelModel(S + 24, H, S);
  const c0 = S / 2;
  const stone = (x, y, z, t) => {
    const course = Math.floor(y / 6);
    let col = J(course % 2 ? BELL.stone : BELL.stoneMid, x, y, z, seed + course, 0.07);
    if (y % 6 === 0) col = BELL.mortar;
    return seaWorn(col, x, y, z, t, seed + 50);
  };
  for (let y = 0; y < height; y++) {
    const t = y / height;
    const base = y < 6;
    // The break: the top of the shaft is jagged where it snapped.
    const jag = y > height - 7 && hash3(seed, y, 1, 2) > 0.2;
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) {
        const dx = x + 0.5 - c0;
        const dz = z + 0.5 - c0;
        const r = base ? R + 2 : R - (y < 9 ? (y - 6) * 0.5 : 1.5);
        const inside = base ? Math.max(Math.abs(dx), Math.abs(dz)) < r : Math.hypot(dx, dz) < r;
        if (!inside) continue;
        if (jag && hash3(x >> 1, y, z >> 1, seed + 3) > 0.6 - (height - y) * 0.06) continue;
        // Fluting down the shaft.
        const flute = !base && Math.abs(Math.sin(Math.atan2(dz, dx) * 8)) > 0.9 && Math.hypot(dx, dz) > r - 1.2;
        M.set(x, y, z, flute ? shade(stone(x, y, z, t), 0.78) : stone(x, y, z, t));
      }
  }
  // A stub of the arch that sprang from it, reaching toward its neighbour.
  if (hash3(seed, 9, 9, 9) > 0.35) {
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * 1.2;
      const ax = c0 + Math.sin(a) * 20;
      const ay = height - 6 + (1 - Math.cos(a)) * -8 + Math.sin(a) * 10;
      for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) M.set(ax, ay + dy, c0 + dz, stone(Math.round(ax), Math.round(ay + dy), c0 + dz, 0.8));
    }
  }
  // Kelp trailing from the break.
  for (let s = 0; s < 6; s++) {
    const a = s * 1.1 + seed;
    const x0 = c0 + Math.cos(a) * (R - 1);
    const z0 = c0 + Math.sin(a) * (R - 1);
    const len = 8 + Math.floor(hash3(seed, s, 3, 4) * 14);
    for (let k = 0; k < len; k++) M.set(x0 + Math.cos(a) * (k * 0.15), height - 4 - k, z0 + Math.sin(a) * (k * 0.15), J(k > len - 3 ? BELL.kelpHi : BELL.kelp, s, k, 0, seed + 60, 0.08));
  }
  return bundle([[M, 0.2, c0, 0, c0]]);
}

/** A tall lancet window frame set into the cavern wall, its glass long gone and the sea-light glowing through. */
function buildLancet(seed) {
  const M = new VoxelModel(20, 52, 6);
  for (let y = 0; y < 52; y++)
    for (let x = 0; x < 20; x++) {
      const dx = Math.abs(x + 0.5 - 10);
      const arch = y > 34 ? Math.sqrt(Math.max(0, 1 - ((y - 34) / 17) ** 2)) * 10 : 10;
      if (dx > arch) continue;
      const frame = dx > arch - 2.2 || y < 3;
      const mullion = Math.abs(x + 0.5 - 10) < 0.8 && y < 40;
      const tracery = y > 34 && Math.abs(Math.hypot(dx, y - 40) - 4) < 0.7;
      if (frame || mullion || tracery) {
        for (let z = 0; z < 6; z++) M.set(x, y, z, seaWorn(J(y % 7 === 0 ? BELL.stoneLo : BELL.stoneMid, x, y, z, seed, 0.06), x, y, z, y / 52, seed + 70));
      } else M.set(x, y, 0, J(hash3(x, y, seed, 71) > 0.85 ? BELL.glowHi : BELL.glow, x, y, 0, seed + 72, 0.06), true);
    }
  return bundle([[M, 0.2, 10, 0, 3]]);
}

/** A cluster of glowing anemones on a knuckle of rock: soft columns crowned with waving tentacles. */
function buildAnemones(seed) {
  const M = new VoxelModel(16, 12, 16);
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
    const d = Math.hypot(x - 8, z - 8);
    if (d < 6.5 + hash3(x, 0, z, seed) * 1.5) for (let y = 0; y < 2 + (d < 4 ? 1 : 0); y++) M.set(x, y, z, J(ROCK.mid, x, y, z, seed + 1, 0.08));
  }
  for (let k = 0; k < 6; k++) {
    const [lo, hi] = ANEMONE[(seed + k) % ANEMONE.length];
    const cx = 3 + hash3(k, 1, seed, 2) * 10;
    const cz = 3 + hash3(k, 2, seed, 2) * 10;
    const h = 3 + Math.floor(hash3(k, 3, seed, 2) * 4);
    for (let y = 2; y < 2 + h; y++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) M.set(cx + dx, y, cz + dz, shade(lo, 0.55 + (y / (h + 2)) * 0.2));
    for (let t = 0; t < 10; t++) {
      const a = (t / 10) * Math.PI * 2;
      for (let s = 0; s < 3; s++) M.set(cx + Math.cos(a) * (1 + s * 0.8), 2 + h + (s === 2 ? 0 : 1), cz + Math.sin(a) * (1 + s * 0.8), s === 2 ? hi : lo, true);
    }
    M.set(cx, 2 + h, cz, hi, true);
  }
  return bundle([[M, 0.1, 8, 0, 8]]);
}

/** A strand bed of kelp: long ribbons standing up out of the water, swaying. Each strand is its own group. */
function buildKelp(seed) {
  const M = new VoxelModel(6, 60, 6);
  const len = 34 + Math.floor(hash3(seed, 1, 2, 3) * 24);
  for (let y = 0; y < len; y++) {
    const w = Math.sin(y * 0.32 + seed) * 1.2;
    const t = y / len;
    const c = t > 0.85 ? BELL.kelpHi : y % 9 === 4 ? BELL.kelpHi : BELL.kelp;
    M.set(2.5 + w, y, 2.5, J(c, 0, y, 0, seed, 0.08));
    if (y % 3 !== 0) M.set(3.5 + w, y, 2.5, J(shade(c, 0.85), 0, y, 1, seed + 1, 0.08));
    // A float bladder every so often.
    if (y % 9 === 6) M.set(4.5 + w, y, 2.5, J(0x8a8a2a, y, 0, 0, seed + 2));
  }
  return bundle([[M, 0.12, 3, 0, 3]]);
}

/** The sea-arch: a vast ragged mouth in the far wall of rock, the open sea and the sky beyond it. */
function buildSeaArch() {
  const Wd = 120;
  const H = 110;
  const M = new VoxelModel(Wd, H, 16);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < Wd; x++) {
      const dx = (x + 0.5 - Wd / 2) / 40;
      const dy = y / 78;
      const ragged = vnoise(x * 0.12, y * 0.12, 93) * 0.14;
      const opening = dx * dx + dy * dy < 1 - ragged;
      if (opening) continue;
      for (let z = 0; z < 16; z++) {
        const edge = dx * dx + dy * dy < 1.12 - ragged;
        const strata = vnoise(x * 0.06, y * 0.2, 94);
        let c = J(strata > 0.6 ? ROCK.hi : strata < 0.35 ? ROCK.dark : ROCK.mid, x, y, z, 95, 0.06);
        if (edge && z < 6) c = seaWorn(c, x, y, z, y / H, 96);
        if (y < 6 && hash3(x, y, z, 97) > 0.5) c = J(BELL.moss, x, y, z, 98);
        M.set(x, y, z, c);
      }
    }
  return bundle([[M, 0.3, Wd / 2, 0, 8]]);
}

/** A ruined altar: a stone table on a stepped dais, a toppled cross of iron, a small bell lying cracked beside it. */
function buildAltar() {
  const M = new VoxelModel(60, 30, 36);
  for (let s = 0; s < 3; s++) M.box(4 + s * 3, s * 3, 2 + s * 3, 56 - s * 3, s * 3 + 3, 34 - s * 3, (x, y, z) => seaWorn(J(s % 2 ? BELL.stoneMid : BELL.stone, x, y, z, 100, 0.06), x, y, z, 0.1, 101));
  M.box(16, 9, 12, 44, 19, 24, (x, y, z) => seaWorn(J(y === 18 ? BELL.stoneHi : BELL.stoneMid, x, y, z, 102, 0.06), x, y, z, (y - 9) / 10, 103));
  // The fallen iron cross.
  for (let k = 0; k < 26; k++) M.set(18 + k, 19, 18, J(k % 6 === 0 ? BELL.rust : BELL.iron, k, 0, 0, 104));
  for (let k = 0; k < 10; k++) M.set(24, 19, 13 + k, J(BELL.iron, k, 1, 0, 105));
  // A small bell, cracked, rolled against the dais.
  for (let y = 0; y < 12; y++) {
    const r = 3 + y * 0.45;
    for (let a = 0; a < 40; a++) {
      const ang = (a / 40) * Math.PI * 2;
      const x = 50 + Math.cos(ang) * r;
      const z = 6 + Math.sin(ang) * r;
      if (a > 30 && a < 33 && y > 4) continue;
      M.set(x, 9 + Math.sin(ang) * 0.5 - y * 0.15 + 0.5, z + y * 0, J(y > 9 ? BELL.bronze : hash3(a, y, 0, 106) > 0.35 ? BELL.verdi : BELL.verdiLo, a, y, 0, 107));
    }
  }
  return bundle([[M, 0.16, 30, 0, 18]]);
}

/** An anchor half buried in the silt, its chain running off across the floor. */
function buildAnchor(seed) {
  const M = new VoxelModel(40, 30, 14);
  const iron = (k) => J(hash3(k, seed, 1, 2) > 0.7 ? BELL.rust : BELL.iron, k, seed, 0, 108, 0.08);
  for (let y = 2; y < 28; y++) for (const dx of [0, 1]) for (const dz of [0, 1]) M.set(10 + dx, y, 6 + dz, iron(y));
  for (let x = 6; x < 16; x++) M.set(x, 24, 6, iron(x));
  for (let a = 0; a <= 24; a++) {
    const ang = Math.PI * (a / 24);
    for (const dz of [0, 1]) M.set(10.5 + Math.cos(ang) * 9, 6 - Math.sin(ang) * 5, 6 + dz, iron(a + 40));
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) M.set(10.5 + s * (9 - k), 6 + k, 6, iron(k + 60));
  M.set(10, 28, 6, iron(70));
  // The chain: links alternating flat and edge-on.
  for (let k = 0; k < 14; k++) {
    const x = 12 + k * 2;
    if (k % 2) for (let d = 0; d < 3; d++) M.set(x + d, 1, 7, iron(k * 3 + d));
    else for (let d = 0; d < 3; d++) for (const z of [6, 8]) M.set(x + d, 1, z, iron(k * 3 + d));
  }
  return bundle([[M, 0.13, 10, 0, 7]]);
}

/** A shallow-water surface: sea-green, clear enough to see the floor, with moving glints and caustics. */
function waterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float aEdge; varying vec2 vP; varying float vEdge;
      void main(){ vP = position.xz; vEdge = aEdge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      ${SURFACE_GLSL}
      varying vec2 vP; varying float vEdge; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vP * 0.55;
        float a = n(p + vec2(uTime * 0.25, uTime * 0.12));
        float b = n(p * 1.7 - vec2(uTime * 0.18, -uTime * 0.21));
        float c = abs(a - b);
        float caustic = 1.0 - smoothstep(0.0, 0.12, c);
        vec3 col = mix(vec3(0.05, 0.28, 0.27), vec3(0.18, 0.58, 0.5), a * 0.6 + b * 0.4);
        col += vec3(0.55, 1.0, 0.9) * caustic * 0.5;
        col = poolDetail(col, vP, uTime*.75, vec3(.43,.86,.87), .85);
        float foam = smoothstep(0.55, 0.0, vEdge) * (0.6 + 0.4 * sin(uTime * 1.7 + vP.x * 1.3 + vP.y));
        col = mix(col, vec3(0.85, 0.98, 0.96), foam * 0.6);
        float alpha = 0.42 + caustic * 0.22 + foam * 0.3;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

/**
 * The Sunken Belfry. A map of its own, far from the overworld: a tide-washed sea cave under Greywatch Strand,
 * lit by glowing anemones and the sea-green light of drowned windows, winds north past grottos full of
 * Shellscuttlers into a vast flooded cavern where a church drowned long ago. Bellwarden waits in the nave.
 */
export function buildBellwardenDen(world) {
  const { open, church, wet } = planBellwardenDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const pillarAt = (x, z) => V.pillars.some(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr + 0.6);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 92);
      const patch = vnoise(x * 0.18, z * 0.18, 93) * 0.7 + vnoise(x * 0.5, z * 0.5, 94) * 0.3;
      let h = FLOOR + n * 0.06;
      let tile = patch < 0.32 ? TILE.SAND : patch > 0.7 ? TILE.DARK_STONE : TILE.GRAVEL;
      // Wet everywhere: cool and dark, a sheen of green where the weed grows.
      let r = 0.62 + patch * 0.1;
      let g = 0.74 + patch * 0.12;
      let b = 0.78 + patch * 0.08;
      if (church[i]) {
        // The church's flagstones, green with weed toward the walls.
        const cd = churchShape(x + 0.5, z + 0.5);
        tile = (x + z * 3) % 11 === 0 ? TILE.COBBLE : TILE.FLAGSTONE;
        r = 0.66 - cd * 0.12;
        g = 0.82 + cd * 0.04;
        b = 0.8 - cd * 0.04;
        if (Math.abs(x + 0.5 - hx) < 4.5 && z > 8) {
          // The aisle runner, long rotted to a dark stripe.
          r *= 0.82;
          g *= 0.78;
          b *= 0.76;
        }
      } else if (wet[i]) {
        h = FLOOR - 0.12 + n * 0.04;
        tile = TILE.SAND;
        r = 0.7;
        g = 0.86;
        b = 0.84;
      }
      if (!open[i]) {
        const beyond = Math.max(0, churchShape(x + 0.5, z + 0.5) - 1);
        const strata = vnoise(x * 0.12, z * 0.14, 95) * 0.65 + vnoise(x * 0.4, z * 0.4, 96) * 0.35;
        h = WALL + n * 1.1 + vnoise(x * 0.3, z * 0.3, 97) * 1.4;
        // Round the church the cavern wall climbs high in shelves of black rock.
        if (z < hz + 38 && beyond < 0.9) h = (beyond < 0.12 ? 10 : beyond < 0.35 ? 14 : 18) + vnoise(x * 0.3, z * 0.3, 98) * 1.6;
        if (pillarAt(x, z)) h = FLOOR + 0.1;
        tile = strata > 0.62 ? TILE.MOSS_STONE : strata < 0.38 ? TILE.DARK_STONE : TILE.BASALT;
        r = (tile === TILE.MOSS_STONE ? 0.6 : 0.56) + strata * 0.08;
        g = (tile === TILE.MOSS_STONE ? 0.78 : 0.64) + strata * 0.08;
        b = (tile === TILE.MOSS_STONE ? 0.66 : 0.7) + strata * 0.06;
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
  group.name = 'bellwarden-den';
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

  /* ------------------------------ the shallow water ------------------------------ */
  // One sheet over every wet cell: the church floor and the tide pools. Foam gathers along its edges.
  const waterMat = waterMaterial();
  {
    const pos = [];
    const edge = [];
    const idx = [];
    const wetAt = (x, z) => x >= 0 && z >= 0 && x < W && z < D && wet[z * W + x] === 1;
    const edgeAt = (x, z) => {
      let best = 4;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (!wetAt(x + dx, z + dz)) best = Math.min(best, Math.hypot(dx, dz));
      return best / 4;
    };
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (!wetAt(x, z)) continue;
        const base = pos.length / 3;
        for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(OX + cx, V.water, OZ + cz);
          edge.push(edgeAt(cx, cz));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const water = new THREE.Mesh(geo, waterMat);
    water.name = 'bellwarden-water';
    water.renderOrder = 3;
    group.add(water);
  }

  /* ------------------------------ anemones and kelp ------------------------------ */
  // Glowing anemones cling to the foot of the walls wherever the tide reaches, and light the tunnel.
  const anemones = [1, 2, 3, 4].map((s) => buildAnemones(s));
  let grown = 0;
  let lit = 0;
  for (let z = 2; z < D - 2; z++) {
    for (let x = 2; x < W - 2; x++) {
      const i = z * W + x;
      if (open[i] || church[i]) continue;
      const beside = open[i - 1] || open[i + 1] || open[i - W] || open[i + W];
      if (!beside || pillarAt(x, z)) continue;
      const n = noise(x, z, 99);
      if (n < 0.7 || grown >= 120) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      const ox = open[i - 1] ? -0.6 : open[i + 1] ? 0.6 : 0;
      const oz = open[i - W] ? -0.6 : open[i + W] ? 0.6 : 0;
      add(anemones[grown % 4], wx + ox, FLOOR - 0.05, wz + oz, n * 40, 1.4 + (grown % 3) * 0.4);
      if (grown % 4 === 0 && lit < 30) {
        lights.push({ x: wx + ox, y: FLOOR + 1.4, z: wz + oz, color: grown % 8 === 0 ? 0x46f0c0 : 0x5ab0ff });
        lit++;
      }
      grown++;
    }
  }
  // Kelp stands in the tide pools and along the church walls; it sways in update().
  const kelps = [1, 2, 3].map((s) => buildKelp(s));
  const swaying = [];
  const plantKelp = (x, z, k) => {
    const g = add(kelps[k % 3], x, FLOOR - 0.1, z, k * 1.3, 0.9 + (k % 4) * 0.2);
    g.userData.phase = k * 0.7;
    swaying.push(g);
  };
  let kn = 0;
  for (const [px, pz, pr] of V.pools) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.25 + px;
      const lx = px + Math.cos(a) * pr * 0.8;
      const lz = pz + Math.sin(a) * pr * 0.8;
      // Never in the walking line of the tunnel.
      if (!cellOpen(Math.floor(lx), Math.floor(lz))) continue;
      plantKelp(OX + lx, OZ + lz, kn++);
    }
  }
  for (let z = 6; z < hz + 30; z += 3) {
    for (const s of [-1, 1]) {
      // Hug the church's side walls.
      let x = hx + s * 33;
      while (x > 2 && x < W - 2 && !cellOpen(Math.floor(x), z)) x -= s;
      if (hash3(z, s + 3, 1, 110) > 0.55) plantKelp(OX + x + 0.5 + s * 0.4, OZ + z + 0.5, kn++);
    }
  }

  /* ------------------------------ the drowned church ------------------------------ */
  // The arcade: broken pillars standing in the water.
  V.pillars.forEach(([lx, lz, pr], k) => {
    const g = add(buildPillar(k + 1, 30 + ((k * 13) % 3) * 9), OX + lx, FLOOR - 0.2, OZ + lz, k % 2 ? Math.PI : 0, pr / 1.8);
    g.name = 'bellwarden-pillar';
    lights.push({ x: OX + lx, y: FLOOR + 1.2, z: OZ + lz + pr + 1, color: 0x2ad8b0 });
  });
  // Pews half sunk in the side aisles.
  const pews = [buildPew(1), buildPew(2), buildPew(3)];
  V.pews.forEach(([lx, lz, yaw], k) => {
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    const g = add(pews[k % 3], x, FLOOR - 0.35, z, yaw, 1);
    g.name = 'bellwarden-pew';
    for (let s = -2; s <= 2; s++) world.circle(x + Math.cos(yaw) * s * 1.1, z - Math.sin(yaw) * s * 1.1, 0.6);
  });
  // Lancet windows in the cavern walls, glowing sea-green like the windows of its tower.
  const lancets = [buildLancet(1), buildLancet(2)];
  for (const [lz, s] of [[20, -1], [20, 1], [36, -1], [36, 1], [52, -1], [52, 1]]) {
    let x = hx + s * 26;
    while (x > 2 && x < W - 2 && cellOpen(Math.floor(x), lz)) x += s;
    const g = add(lancets[(lz + s) & 1], OX + x + 0.5 - s * 0.6, FLOOR + 1.2, OZ + lz + 0.5, s < 0 ? Math.PI / 2 : -Math.PI / 2, 1);
    g.name = 'bellwarden-lancet';
    lights.push({ x: OX + x - s * 2, y: FLOOR + 4, z: OZ + lz + 0.5, color: BELL.glow });
  }
  // The sea-arch at the far end: the open sea beyond it, shafts of daylight slanting in over the water.
  const arch = add(buildSeaArch(), V.arch.x, FLOOR - 0.6, V.arch.z - 1, 0, 1);
  arch.name = 'bellwarden-sea-arch';
  {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 24),
      new THREE.ShaderMaterial({
        depthWrite: true,
        uniforms: { uTime: waterMat.uniforms.uTime },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec2 vUv; uniform float uTime;
          void main(){
            float horizon = 0.3;
            vec3 sky = mix(vec3(0.75, 0.9, 0.95), vec3(0.38, 0.62, 0.82), smoothstep(horizon, 1.0, vUv.y));
            float wave = sin(vUv.x * 60.0 + uTime * 1.2) * 0.5 + 0.5;
            vec3 sea = mix(vec3(0.1, 0.42, 0.46), vec3(0.4, 0.75, 0.72), wave * smoothstep(0.0, horizon, vUv.y));
            vec3 col = vUv.y > horizon ? sky : sea;
            col += vec3(1.0, 0.95, 0.8) * smoothstep(0.06, 0.0, abs(vUv.y - horizon)) * 0.4;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    );
    sea.position.set(V.arch.x, FLOOR + 9, V.arch.z - 4);
    sea.name = 'bellwarden-open-sea';
    group.add(sea);
  }
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: waterMat.uniforms.uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float ray = 0.5 + 0.5 * sin(vUv.x * 34.0 + sin(uTime * 0.4 + vUv.x * 7.0) * 2.0);
        float a = smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y * 0.3) * ray * 0.11;
        gl_FragColor = vec4(vec3(0.82, 1.0, 0.94) * a, a);
      }`,
  });
  for (const [dx, dz, r0, r1, tilt] of [[0, 10, 3.5, 6, 0.42], [-9, 14, 2.4, 4.2, 0.36], [9, 16, 2.2, 4, 0.38], [0, 30, 2, 5, 0.3]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 26, 20, 1, true), shaftMat);
    shaft.position.set(V.arch.x + dx, FLOOR + 11, V.arch.z + dz);
    shaft.rotation.x = tilt;
    shaft.name = 'bellwarden-light-shaft';
    shaft.renderOrder = 5;
    group.add(shaft);
  }
  lights.push({ x: V.arch.x, y: FLOOR + 6, z: V.arch.z + 8, color: 0xd8fff4 });
  lights.push({ x: V.hall.x, y: FLOOR + 5, z: V.hall.z, color: 0x9ff0e0 });
  lights.push({ x: V.hall.x - 14, y: FLOOR + 3, z: V.hall.z + 18, color: 0x46f0c0 });
  lights.push({ x: V.hall.x + 14, y: FLOOR + 3, z: V.hall.z + 18, color: 0x46f0c0 });
  // The altar before the sea-arch, and an anchor and chain someone dragged in.
  const altar = add(buildAltar(), V.arch.x, FLOOR - 0.3, V.arch.z + 10, Math.PI, 1);
  altar.name = 'bellwarden-altar';
  for (let dx = -4; dx <= 4; dx += 2) world.circle(V.arch.x + dx, V.arch.z + 10, 1.6);
  for (const [lx, lz, yaw, k] of [[30, 66, 0.6, 1], [62, 14, 2.4, 2], [70, 110, -0.6, 3]]) {
    if (!cellOpen(lx, lz)) continue;
    add(buildAnchor(k), OX + lx + 0.5, FLOOR - 0.6, OZ + lz + 0.5, yaw, 1);
    world.circle(OX + lx + 0.5, OZ + lz + 0.5, 0.7);
  }

  /* ------------------------------ wrecks and the tunnel ------------------------------ */
  const wrecks = [buildWreck(1), buildWreck(2)];
  V.wrecks.forEach(([lx, lz, yaw, s], k) => {
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    const g = add(wrecks[k % 2], x, FLOOR - 0.3, z, yaw, s);
    g.rotation.order = 'YXZ';
    g.rotation.z = 0.22 * (k % 2 ? 1 : -1);
    g.name = 'bellwarden-wreck';
    for (let d = -2; d <= 2; d++) world.circle(x + Math.cos(yaw) * d * 1.3 * s, z - Math.sin(yaw) * d * 1.3 * s, 1.1 * s);
  });
  // Drowned lanterns on poles at the bends of the tunnel, burning sea-green.
  for (const [lx, lz] of [[40, 164], [50, 164], [57, 146], [56, 125], [33, 108], [31, 92], [40, 78], [50, 72]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(m.lamp?.[0] ? m.lamp : m.torch, x, FLOOR, z, lx, 1);
    world.circle(x, z, 0.25);
    lights.push({ x, y: FLOOR + 2.2, z, color: 0x7affd8 });
  }
  // Wet rock and boulders along the walls, never in the walking line.
  let rocks = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || rocks >= 54 || church[i]) continue;
      const edgeCell = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edgeCell || noise(x, z, 100) > 0.08) continue;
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
  placeRuneGate(world, { name: 'bellwarden-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0x9ff0e0 });

  /* ------------------------------- particles ------------------------------- */
  // Water dripping from the roof in every part of the cave, motes of sea-light drifting in the church, and
  // spray where the drips land.
  const BITS = 300;
  const openCells = [];
  const churchCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (church[i]) churchCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e27);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.drip = k % 2 === 0;
    const cells = s.drip ? openCells : churchCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = s.drip ? FLOOR + 8 + R() * 6 : FLOOR + 0.4 + R() * 4;
    s.vy = s.drip ? -(5 + R() * 4) : 0.15 + R() * 0.3;
    s.max = s.drip ? 2.5 : 5 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 2 === 0 ? [0.75, 0.95, 1.0] : k % 4 === 1 ? [0.35, 1.0, 0.8] : [0.8, 1.0, 0.95], k * 3);
    size[k] = k % 2 === 0 ? 0.05 + F() * 0.03 : 0.08 + F() * 0.08;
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
  // Ripple rings where drips land on the water.
  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.8, 1, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  for (let k = 0; k < 16; k++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xc8fff0, transparent: true, opacity: 0, depthWrite: false });
    const r = new THREE.Mesh(rippleGeo, mat);
    r.visible = false;
    r.renderOrder = 4;
    group.add(r);
    ripples.push({ mesh: r, t: 1 });
  }
  let nextRipple = 0;
  const splash = (x, z) => {
    const r = ripples[nextRipple++ % ripples.length];
    r.mesh.position.set(x, V.water + 0.02, z);
    r.t = 0;
    r.mesh.visible = true;
  };
  const wetCell = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    return lx >= 0 && lz >= 0 && lx < W && lz < D && wet[lz * W + lx] === 1;
  };

  const minimap = paintBelfryMap(open, church, wet);
  let time = 0;

  return {
    kind: 'bellwarden',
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
    area: 'Greywatch Strand',
    areaBanner: ['The Monster Gate', 'Greywatch Strand'],
    hint: `The Sunken Belfry — the lair of Bellwarden, the Drowned Belfry. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Shellscuttlers scuttle in the tide pools along the tunnel. Bellwarden waits in the drowned church at its end. When the bell rings, get clear.',
    /** What stands where: the Shellscuttlers along the tunnel, then Bellwarden in the nave. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'shellscuttler', x, z, delay: 30 })),
      { type: 'bellwarden', x: V.nest.x, z: V.nest.z, delay: 120 },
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
    /** True over the shallow water (for splashes). */
    wet: wetCell,
    /** Drips, motes, ripples, the water and the kelp. Called every frame while the belfry is on screen. */
    update(dt) {
      if (!group.visible) return;
      time += dt;
      waterMat.uniforms.uTime.value = time;
      const T = worldSeconds();
      // A drip that reaches the water ends there (half of them ring it: fixed by where it fell, so on every screen).
      // `live` is false while a bit is run on to where the clock has it, so no ripple is drawn for that.
      const move = (s, dt, live) => {
        s.age += dt;
        if (s.gone) return;
        if (s.drip && s.y < V.water) {
          if (live && wetCell(s.x, s.z) && seedHash(spotSeed(s.x, s.z, 0xb11)) < 0.5) splash(s.x, s.z);
          s.gone = true;
          return;
        }
        if (!s.drip) {
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.2 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase) * 0.2 * dt;
        }
        s.y += s.vy * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR - 0.5) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        life[k] = s.gone ? 0 : s.drip ? 0.8 : Math.sin(Math.min(1, s.age / s.max) * Math.PI) * 0.8;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      for (const r of ripples) {
        if (r.t >= 1) continue;
        r.t = Math.min(1, r.t + dt * 1.4);
        r.mesh.scale.setScalar(0.15 + r.t * 0.9);
        r.mesh.material.opacity = (1 - r.t) * 0.55;
        if (r.t >= 1) r.mesh.visible = false;
      }
      for (const g of swaying) {
        const p = g.userData.phase;
        g.rotation.z = Math.sin(time * 0.8 + p) * 0.08;
        g.rotation.x = Math.cos(time * 0.6 + p * 1.3) * 0.06;
      }
    },
  };
}

function paintBelfryMap(open, church, wet) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = church[i] ? [96, 150, 140] : wet[i] ? [82, 140, 136] : open[i] ? [92, 104, 104] : [28, 34, 38];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#c8fff0';
  ctx.fillRect(V.arch.x - OX - 6, V.arch.z - OZ - 1, 12, 3);
  ctx.fillStyle = '#3fa58c';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}
