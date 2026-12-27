import * as THREE from 'three';
import { ClockBits, seedHash, seededRng } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { hash3 } from '../engine/voxel.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import {
  buildBannerPole, buildBrazier, buildCairn, buildChalkArch, buildFallenBlock, buildFeather, buildGalleryRod, buildGreatNest, buildNestLedge,
  buildPerchNest, buildScorch, buildSeaArch, buildSpire, buildSplitOak, buildStack, buildStrike, buildThrift, buildWindFeather,
} from './skyrendProps.js';
import { aerieMaterials, bedAt, buildAerieSkin, cliffDip, inTurn, layOf, marksOf } from './skyrendLand.js';
import { SKYREND_DEN as V } from '../data/skyrendDen.js';
import { SKY } from '../data/skyrend.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;

/**
 * The aerie's own light, the same at every hour: a cold blue-grey storm light from the whole sky, a pale hard key
 * for form and shadow, and weather instead of darkness in the distance. Handed to the sky each frame the aerie is on
 * screen (the warm notes come from the braziers).
 */
const MOOD = { fog: 0x3a4458, bg: 0x3a4458, near: 26, far: 128, sky: 0xa8bee4, ground: 0x4a4c5a, hemi: 0.9, sun: 0xf4ecdc, sunI: 0.7 };

/** How far below the floor the ground lies where the cliff has fallen away. */
const DROP = -14;
/**
 * The two places where the arena's cliff wall has fallen away, east and west: 0 where the wall stands, rising to 1
 * in the middle of each gap. dx, dz are measured from the middle of the arena.
 */
function cliffGap(dx, dz) {
  const a = Math.atan2(dz, Math.abs(dx));
  return Math.max(0, Math.min(1, (0.42 - Math.abs(a + 0.08)) / 0.14));
}

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The aerie's floor plan: open ground (the chalk galleries, their roosts, the nest arena and the entry hall), with
 * the chalk spires standing in the arena, and the shallow rain pools. Pure, so tests can check it.
 */
export function planSkyrendDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const pool = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 191);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) hall[i] = 0;
      for (const [px, pz, pr] of V.pools) if (isOpen && Math.hypot(cx - px, cz - pz) < pr) pool[i] = 1;
    }
  }
  return { open, hall, pool };
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Thunderhold Aerie. A map of its own, far from the overworld: wind-carved chalk galleries under arches of
 * chalk, scorched by lightning and lit by crackling copper rods, where Stormfledglings roost on ledges of bones,
 * climb north onto the cliff eyrie: an open-roofed arena under a churning storm. Skyrend waits before its nest.
 */
export function buildSkyrendDen(world) {
  const { open, hall, pool } = planSkyrendDen();
  const H = new Float32Array(W * D);
  /** How high the rock stands to a shot or the camera, by cell, where the drawn ground is lower than that. */
  const coverH = new Map();
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const isOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  // The rock that stands right against open ground: here and there it is a bench a fledgling can perch on.
  const ring1 = new Uint8Array(W * D);
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) if (!open[z * W + x] && (isOpen(x - 1, z) || isOpen(x + 1, z) || isOpen(x, z - 1) || isOpen(x, z + 1))) ring1[z * W + x] = 1;
  // Niches cut low into the wall where old hunters set their braziers: round the arena, and along the way up to it.
  const niches = [];
  const nicheAt = new Uint8Array(W * D);
  const niche = (x0, z0, dx, dz) => {
    for (let r = 0; r < 10; r += 0.25) {
      const lx = Math.floor(x0 + dx * r);
      const lz = Math.floor(z0 + dz * r);
      if (lx < 3 || lz < 3 || lx >= W - 3 || lz >= D - 3) return;
      const i = lz * W + lx;
      if (open[i]) continue;
      if (!ring1[i] || nicheAt[i] || niches.some((q) => Math.hypot(q.lx - lx, q.lz - lz) < 5)) return;
      nicheAt[i] = 1;
      niches.push({ lx, lz, x: OX + lx + 0.5, z: OZ + lz + 0.5 });
      return;
    }
  };
  for (const a of [-0.78, -1.14, -2.0, -2.36, 0.8, 1.2, 1.94, 2.34]) niche(hx + Math.cos(a) * (V.hall.r - 5), hz + Math.sin(a) * (V.hall.r - 5), Math.cos(a), Math.sin(a));
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const side = k % 2 ? 1 : -1;
    niche((ax + bx) / 2, (az + bz) / 2, ((bz - az) / len) * side, (-(bx - ax) / len) * side);
  }
  for (const sd of [-1, 1]) niche(45.5, 170.5, sd, 0);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 192);
      let h = FLOOR + n * 0.06;
      if (pool[i]) h = FLOOR - 0.12;
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        h = WALL + n * 0.4 + vnoise(x * 0.3, z * 0.3, 198) * 1.6;
        // Round the arena the cliffs climb in great steps, the first of them broken into shelves. (The spires are
        // sculpted whole: the ground under them is only their footing.)
        const arenaCliff = cd >= V.hall.r - 4 && z < hz + V.hall.r + 6 && beyond < 16;
        if (cd < V.hall.r - 4) h = FLOOR + 0.2 + n * 0.25;
        else if (arenaCliff) h = (beyond < 2 ? 5.8 + Math.round(vnoise(x * 0.15, z * 0.15, 513) * 2) * 1.6 : beyond < 6 ? 14 : 19) + vnoise(x * 0.3, z * 0.3, 199) * (beyond < 2 ? 0.6 : 1.4);
        else if (ring1[i] && vnoise(x * 0.17, z * 0.17, 511) > 0.56) h = FLOOR + 2.3 + Math.round(vnoise(x * 0.11 + 3, z * 0.11, 512) * 2) * 0.9 + n * 0.3;
        if (nicheAt[i]) h = FLOOR + 1.5;
        // East and west the cliff has fallen away: a broken lip of chalk, the stumps of the wall stepping down at
        // either side, and beyond it the long drop into the storm.
        const gap = cliffGap(x + 0.5 - hx, z + 0.5 - hz);
        // What a shot meets is not the drawn shelf, niche or footing but the full rock that stands there: a spire is
        // cover, and nothing flies over a bench into the next gallery. (Past the broken lip there is only air.)
        if (!(gap > 0 && beyond >= 2.2)) {
          let solid = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 198) * 1.6;
          if (cd < V.hall.r) solid = 14 + n * 1.5;
          else if (z < hz + V.hall.r + 6 && beyond < 16) solid = (beyond < 2 ? 9 : beyond < 6 ? 14 : 19) + vnoise(x * 0.3, z * 0.3, 199) * 1.4;
          coverH.set(i, solid);
        }
        if (gap > 0 && cd >= V.hall.r - 4) {
          if (beyond < 2.2) h = Math.min(h, FLOOR + 0.5 + (1 - gap) * 5 + n * 0.25 + vnoise(x * 0.32, z * 0.32, 200) * 2.1);
          else if (gap > 0.3) h = DROP;
          else h = Math.min(h, FLOOR - 1 + Math.round((1 - gap / 0.3) * 4) * 3.2 + n * 0.5);
        }
      }
      H[i] = h;
    }
  }
  const group = new THREE.Group();
  group.name = 'skyrend-den';
  group.visible = false;
  // What the storm does to the light: one flash, where it came from (in the camera's frame), and World 1's time.
  const storm = { flash: { value: 0 }, dir: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 } };
  // (Also where the picture harness in agent-logs/aerie-art reaches it, to hold a flash for a photograph.)
  group.userData.storm = storm;
  // The skins of the chalk; the sheets that say what lies on it come when everything has its place.
  const sheets = { lay: { value: null }, marks: { value: null } };
  const { floor: floorMat, cliff: cliffMat } = aerieMaterials(storm, sheets);
  const matOf = (kind) => (kind === 'glow' ? world.mats.glow : kind === 'window' ? world.mats.window : kind === 'chalk' ? cliffMat : world.mats.solid);
  // How near the ground is to where a hunter walks: 2 on open ground, 1 within sight of it, 0 beyond.
  const seen = new Uint8Array(W * D);
  // The tops within a stride or two of it.
  const brow = new Uint8Array(W * D);
  {
    let front = [];
    for (let i = 0; i < W * D; i++) if (open[i]) front.push(i);
    for (const i of front) seen[i] = 2;
    for (let step = 0; step < 12; step++) {
      const next = [];
      for (const i of front) {
        const x = i % W;
        const z = (i - x) / W;
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const ax = x + dx;
            const az = z + dz;
            if (ax < 0 || az < 0 || ax >= W || az >= D || seen[az * W + ax]) continue;
            seen[az * W + ax] = 1;
            if (step < 3) brow[az * W + ax] = 1;
            next.push(az * W + ax);
          }
      }
      front = next;
    }
  }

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
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, matOf(p.kind)));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };

  /** Many of one prop in a single draw for each of its parts: list of [x, y, z, rot, scale]. */
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const addMany = (parts, list, name) => {
    if (!list.length) return;
    for (const p of parts) {
      if (!p.geo) continue;
      const mesh = new THREE.InstancedMesh(p.geo, matOf(p.kind), list.length);
      list.forEach(([x, y, z, rot, scale], k) => {
        q4.setFromAxisAngle(UP, rot);
        m4.compose(new THREE.Vector3(x, y, z), q4, new THREE.Vector3(scale, scale, scale));
        mesh.setMatrixAt(k, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      mesh.name = name;
      group.add(mesh);
    }
  };
  const many = new Map();
  const queue = (parts, x, y, z, rot, scale) => {
    if (!many.has(parts)) many.set(parts, []);
    many.get(parts).push([x, y, z, rot, scale]);
  };

  const lights = [];
  const m = world.models;
  const STORM = 0x8ac8ff;
  const EMBER = 0xffa050;

  /* ------------------------------ the chalk itself ------------------------------ */
  // Roosts on the cliff: here and there, more thickly round the three roost galleries, a ledge is wide enough for a
  // fledgling's nest, and the rock under it is streaked white.
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // (By the corner of the grid: how white the rock is there, and up to where; and the ledge itself.)
  const perches = new Map();
  const roosts = new Set();
  const perchNests = [];
  const sites = [];
  for (let z = 3; z < D - 3; z++)
    for (let x = 3; x < W - 3; x++) {
      if (!open[z * W + x]) continue;
      for (let d = 0; d < 4; d++) {
        const [dx, dz] = DIRS[d];
        const ai = (z + dz) * W + x + dx;
        if (open[ai] || nicheAt[ai] || H[ai] - H[z * W + x] < 4.4 || perchNests.length >= 24) continue;
        const roost = V.hollows.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + 1.5);
        if (hash3(x, d, z, 941) < (roost ? 0.8 : hall[z * W + x] ? 0.9 : 0.95)) continue;
        const ex = dx ? 0 : 1;
        const ez = dx ? 1 : 0;
        if (roosts.has(((z - ez) * W + x - ex) * 4 + d) || roosts.has(((z - 2 * ez) * W + x - 2 * ex) * 4 + d)) continue;
        // On the first hard band a few strides up, where there is one.
        const dip = cliffDip(x + dx, z + dz);
        let y = H[z * W + x] + Math.min(3.6, (H[ai] - H[z * W + x]) * 0.62);
        for (let yy = H[z * W + x] + 2.4; yy < H[ai] - 1.1; yy += 0.0625) {
          const bed = bedAt(yy - dip);
          if (!bed.hard) continue;
          y = yy + bed.y1 - inTurn(yy - dip);
          break;
        }
        roosts.add((z * W + x) * 4 + d);
        const fx = x + 0.5 + dx * 0.5;
        const fz = z + 0.5 + dz * 0.5;
        for (const k of [-0.5, 0.5, -1.5, 1.5]) {
          const key = (fz + ez * k) * (W + 1) + fx + ex * k;
          const inner = Math.abs(k) < 1;
          if (inner || !perches.has(key)) perches.set(key, { y, guano: inner ? 1 : 0.45, ledge: k === 0.5 ? [fx, fz, dx, dz] : null });
        }
        const bx = dx > 0 ? x + 1 : x;
        const bz = dz > 0 ? z + 1 : z;
        perchNests.push([OX + bx - dx * 0.34 + ex * 0.5, y, OZ + bz - dz * 0.34 + ez * 0.5, hash3(x, 9, z, 942) * 6, 0.9 + hash3(x, 8, z, 943) * 0.35]);
        sites.push({ kind: 'guano', x: x + 0.5 + dx * 0.25, z: z + 0.5 + dz * 0.25, r: 0.5 + hash3(x, 7, z, 944) * 0.3, seed: x + z });
      }
    }

  // Rain stands in the hollows of the floor: the four pools of the arena, and smaller puddles all the way up.
  const puddles = V.pools.map(([lx, lz, pr], k) => [lx + 0.5, lz + 0.5, pr, k]);
  const dry = (x, z, r) => {
    for (let a = 0; a < 8; a++) if (!isOpen(Math.floor(x + Math.cos(a * 0.785) * (r + 0.6)), Math.floor(z + Math.sin(a * 0.785) * (r + 0.6)))) return false;
    return isOpen(Math.floor(x), Math.floor(z)) && !puddles.some(([qx, qz, qr]) => Math.hypot(qx - x, qz - z) < qr + r + 1.5);
  };
  for (let k = 0; k < 60; k++) {
    let x;
    let z;
    const r = 0.55 + seedHash(0x9dd1, k, 2) * 0.85;
    if (k < 24) {
      const a = seedHash(0x9dd1, k) * Math.PI * 2;
      const q = 4 + Math.sqrt(seedHash(0x9dd1, k, 1)) * 25;
      x = hx + Math.cos(a) * q;
      z = hz + Math.sin(a) * q;
      if (Math.hypot(x - (V.eyrie.x - OX), z - (V.eyrie.z - OZ)) < 10) continue;
    } else {
      const seg = Math.floor(seedHash(0x9dd1, k) * (V.path.length - 1));
      const t = seedHash(0x9dd1, k, 1);
      const [ax, az] = V.path[seg];
      const [bx, bz] = V.path[seg + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const off = (seedHash(0x9dd1, k, 3) > 0.5 ? 1 : -1) * (1.6 + seedHash(0x9dd1, k, 4) * 5);
      x = ax + (bx - ax) * t + ((bz - az) / len) * off;
      z = az + (bz - az) * t - ((bx - ax) / len) * off;
    }
    if (dry(x, z, r)) puddles.push([x, z, r, k]);
  }
  // What lies about on the ground: shed feathers, old bones, the soot of old strikes, the gouges
  // of Skyrend's talons in its ring, droppings under the roosts; and on the cliff tops scrapes, bones and burns.
  const rxl = V.ring.x - OX;
  const rzl = V.ring.z - OZ;
  const exl = V.eyrie.x - OX;
  const ezl = V.eyrie.z - OZ;
  const dice = (k, n) => seedHash(0x9dd7, k, n);
  for (let k = 0; k < 150; k++) {
    let x;
    let z;
    if (k < 44) {
      const a = dice(k, 0) * Math.PI * 2;
      const q = 24.2 + dice(k, 1) * 2.8;
      x = rxl + Math.cos(a) * q;
      z = rzl + Math.sin(a) * q;
    } else if (k < 68) {
      const a = dice(k, 0) * Math.PI * 2;
      const q = 7.6 + dice(k, 1) * 4.5;
      x = exl + Math.cos(a) * q;
      z = ezl + Math.sin(a) * q;
    } else if (k < 84) {
      const a = dice(k, 0) * Math.PI * 2;
      const q = Math.sqrt(dice(k, 1)) * 28;
      x = hx + Math.cos(a) * q;
      z = hz + Math.sin(a) * q;
    } else if (k < 120) {
      const hol = V.hollows[k % V.hollows.length];
      const a = dice(k, 0) * Math.PI * 2;
      const q = Math.sqrt(dice(k, 1)) * (hol[2] - 0.5);
      x = hol[0] + Math.cos(a) * q;
      z = hol[1] + Math.sin(a) * q;
    } else {
      const seg = Math.floor(dice(k, 0) * (V.path.length - 1));
      const t = dice(k, 1);
      x = V.path[seg][0] + (V.path[seg + 1][0] - V.path[seg][0]) * t + (dice(k, 5) - 0.5) * 7;
      z = V.path[seg][1] + (V.path[seg + 1][1] - V.path[seg][1]) * t + (dice(k, 6) - 0.5) * 7;
    }
    const what = dice(k, 2);
    if (what < 0.62) sites.push({ kind: 'feather', x, z, a: dice(k, 3) * Math.PI * 2, len: 6 + Math.floor(dice(k, 4) * 5), seed: k });
    else if (what < 0.9) sites.push({ kind: 'bone', x, z, a: dice(k, 3) * Math.PI * 2, len: 5 + Math.floor(dice(k, 4) * 5), ribs: dice(k, 7) > 0.72, stain: dice(k, 8) > 0.55, seed: k });
    else sites.push({ kind: 'guano', x, z, r: 0.35 + dice(k, 4) * 0.45, seed: k });
  }
  for (let k = 0; k < 16; k++) {
    const arena = k < 10;
    const a = dice(k, 10) * Math.PI * 2;
    const q = arena ? 5 + dice(k, 11) * 24 : dice(k, 11) * 7;
    const hol = V.hollows[k % V.hollows.length];
    sites.push({ kind: 'scorch', x: (arena ? hx : hol[0]) + Math.cos(a) * q, z: (arena ? hz : hol[1]) + Math.sin(a) * q, r: 0.9 + dice(k, 12) * 0.9, strength: 0.38 + dice(k, 13) * 0.2, seed: k });
  }
  for (let k = 0; k < 26; k++) {
    const a = dice(k, 20) * Math.PI * 2;
    const q = 3 + dice(k, 21) * 17;
    sites.push({ kind: 'rake', x: rxl + Math.cos(a) * q, z: rzl + Math.sin(a) * q, a: a + Math.PI / 2 + (dice(k, 22) - 0.5) * 1.4, len: 9 + Math.floor(dice(k, 23) * 7), seed: k });
  }
  for (let z = 3; z < D - 3; z++)
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (open[i] || H[i] < FLOOR + 1 || nicheAt[i]) continue;
      const n = hash3(x, 3, z, 945);
      if (ring1[i] && n > 0.93) {
        sites.push({ kind: 'guano', on: 0, x: x + 0.5, z: z + 0.5, r: 0.6, seed: x * 3 + z });
        perchNests.push([OX + x + 0.5, H[i], OZ + z + 0.5, x * 5 + z, 1]);
      } else if (n < 0.022) sites.push({ kind: 'burn', on: 0, x: x + 0.5, z: z + 0.5, r: 0.8 + hash3(x, 4, z, 946) * 0.7, seed: x + z * 3 });
      else if (n < 0.05) sites.push({ kind: 'bone', on: 0, x: x + 0.3, z: z + 0.4, a: n * 300, len: 6, ribs: n < 0.03, stain: false, seed: x });
      else if (n < 0.09) sites.push({ kind: 'feather', on: 0, x: x + 0.3, z: z + 0.4, a: n * 200, len: 7, seed: x });
    }

  /* ------------------------------ chalk arches ------------------------------ */
  // A wind-carved arch spans the gallery every dozen strides or so, set square across the way (spaced out so the
  // follow camera is seldom behind one; the one over the hunter steps aside).
  const arches = [buildChalkArch(1), buildChalkArch(2)];
  let archN = 0;
  const archGroups = [];
  const archSight = [];
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 5; s < len - 2; s += 14) {
      const t = s / len;
      const lx = ax + (bx - ax) * t;
      const lz = az + (bz - az) * t;
      if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
      const along = Math.atan2(bx - ax, bz - az);
      const g = add(arches[archN % 2], OX + lx, FLOOR - 0.3, OZ + lz, along, 1);
      g.name = 'skyrend-chalk-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.9);
      lights.push({ x: OX + lx, y: FLOOR + 6, z: OZ + lz, color: archN % 2 ? STORM : SKY.copperHi });
      archN++;
    }
  }

  /* --------------------------- rubble, rods and bones --------------------------- */
  // Chalk boulders fallen from the walls, copper rods driven in along the galleries, bones and feathers.
  const rod = buildGalleryRod();
  const banner = [buildBannerPole(1), buildBannerPole(2)];
  const fallen = buildFallenBlock();
  let rocks = 0;
  let rods = 0;
  let bits = 0;
  let blocks = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || pool[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 199);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (n < 0.05 && rocks < 30) {
        add(m.boulders[rocks % m.boulders.length], wx, sample(wx, wz), wz, n * 80, 0.9 + (rocks % 3) * 0.3);
        world.circle(wx, wz, 0.8);
        rocks++;
      } else if (n > 0.965 && rods < 16) {
        add(rod, wx, FLOOR, wz, 0, 1);
        world.circle(wx, wz, 0.4);
        if (rods % 2 === 0) lights.push({ x: wx, y: FLOOR + 7, z: wz, color: STORM });
        rods++;
      } else if (n < 0.16 && bits < 90) {
        const list = bits % 4 === 0 ? m.orcBones : bits % 4 === 1 ? m.rocks : bits % 4 === 2 ? m.tuftsForest : m.rocks;
        queue(list[bits % list.length], wx, sample(wx, wz), wz, n * 40, 0.9 + (bits % 3) * 0.2);
        bits++;
      } else if (n > 0.5 && n < 0.56 && blocks < 46) {
        // A block fallen from the cliff above, lying hard against its foot.
        const toward = !open[i - 1] ? [-1, 0] : !open[i + 1] ? [1, 0] : !open[i - W] ? [0, -1] : [0, 1];
        queue(fallen, wx + toward[0] * 0.3, FLOOR, wz + toward[1] * 0.3, n * 400, 0.55 + (blocks % 4) * 0.12);
        blocks++;
      }
    }
  }
  // Nest ledges and banners in each roost, and a light in the middle of it.
  const ledges = [buildNestLedge(1), buildNestLedge(2)];
  V.hollows.forEach(([px, pz, pr], h) => {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + px * 0.2;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.6));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.6));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k < 2) {
        add(ledges[(k + h) % 2], x, FLOOR, z, a + Math.PI / 2, 1);
        world.circle(x, z, 1.8);
      } else {
        add(banner[(k + h) % 2], x, FLOOR, z, a, 1);
        world.circle(x, z, 0.4);
      }
    }
    lights.push({ x: OX + px, y: FLOOR + 3, z: OZ + pz, color: h % 2 ? STORM : 0xcfe0ff });
  });

  /* ------------------------------ the nest arena ------------------------------ */
  // Chalk spires crowned with copper rods stand round the arena; the lightning seeks them out.
  const spireTips = [];
  V.pillars.forEach(([lx, lz, pr], k) => {
    const s = buildSpire(k % 2, pr);
    add(s.parts, OX + lx, FLOOR - 0.3, OZ + lz, k * 1.3, 1);
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    spireTips.push(new THREE.Vector3(OX + lx, FLOOR - 0.3 + s.tip, OZ + lz));
    lights.push({ x: OX + lx, y: FLOOR + 3, z: OZ + lz + pr + 1, color: STORM });
  });
  // Banners round the arena's rim, torn by the wind, and bones scattered where Skyrend has fed.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.5) continue;
    const r = V.hall.r - 3;
    const lx = Math.floor(V.hall.x - OX + Math.cos(a) * r);
    const lz = Math.floor(V.hall.z - OZ + Math.sin(a) * r);
    if (!cellOpen(lx, lz)) continue;
    add(banner[k % 2], OX + lx + 0.5, FLOOR, OZ + lz + 0.5, -a, 1.2);
    world.circle(OX + lx + 0.5, OZ + lz + 0.5, 0.4);
  }
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4;
    const r = 8 + (k % 4) * 4;
    const x = V.nest.x + Math.cos(a) * r;
    const z = V.nest.z + Math.sin(a) * r;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    queue(m.orcBones[k % m.orcBones.length], x, FLOOR, z, a, 1.1);
  }
  // Where the lightning has struck the cliff top, and the great feathers Skyrend has shed across it.
  const strike = buildStrike(3);
  const STRIKES = [[45, 48, 1.3], [31, 37, 1], [58, 33, 1.1], [38, 59, 0.9], [54, 62, 1], [66, 45, 0.9], [36, 27, 0.8], [29, 143, 0.9], [60, 107, 1], [53, 80, 0.8]];
  STRIKES.forEach(([lx, lz, k], i) => {
    if (!cellOpen(lx, lz) || pool[lz * W + lx]) return;
    queue(strike, OX + lx + 0.5, FLOOR + 0.05, OZ + lz + 0.5, i * 1.7, k);
    sites.push({ kind: 'scorch', x: lx + 0.5, z: lz + 0.5, r: 2.7 * k, strength: 0.5, seed: i + 40 });
  });
  const feather = buildFeather();
  for (let k = 0; k < 34; k++) {
    const inArena = k < 22;
    const hol = V.hollows[k % V.hollows.length];
    const a = seedHash(0x5f1, k) * Math.PI * 2;
    const r = inArena ? 5 + seedHash(0x5f1, k, 1) * 22 : seedHash(0x5f1, k, 1) * (hol[2] - 2);
    const x = (inArena ? V.nest.x : OX + hol[0]) + Math.cos(a) * r;
    const z = (inArena ? V.nest.z + 4 : OZ + hol[1]) + Math.sin(a) * r;
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (!cellOpen(lx, lz) || pool[lz * W + lx]) continue;
    queue(feather, x, FLOOR + 0.07, z, a * 3, 0.55 + (k % 4) * 0.15);
  }
  // Braziers the old hunters left burning in their niches, and the roosts on the ledges.
  const brazier = buildBrazier();
  for (const q of niches) {
    queue(brazier, q.x, FLOOR + 1.5, q.z, q.lx * 1.3, 1.25);
    lights.push({ x: q.x, y: FLOOR + 3.2, z: q.z, color: EMBER });
  }
  const perchNest = buildPerchNest();
  for (const [x, y, z, rot, scale] of perchNests) queue(perchNest, x, y, z, rot, scale);
  // Tufts of grass and thrift along the brows of the cliffs.
  const thrift = buildThrift();
  let tufts = 0;
  for (let z = 3; z < D - 3 && tufts < 84; z++)
    for (let x = 3; x < W - 3 && tufts < 84; x++) {
      const i = z * W + x;
      if (!ring1[i] || nicheAt[i] || H[i] < FLOOR + 2 || hash3(x, 11, z, 947) < 0.82) continue;
      queue(thrift, OX + x + 0.2 + hash3(x, 12, z, 948) * 0.6, H[i], OZ + z + 0.2 + hash3(x, 13, z, 949) * 0.6, x * 1.7, 1 + hash3(x, 14, z, 950) * 0.7);
      tufts++;
    }
  // Off the fallen edges, east and west: stacks and an arch of chalk still standing out of the cloud.
  const stackA = buildStack(1, 62, 8);
  const stackB = buildStack(2, 54, 7);
  const seaArch = buildSeaArch(1);
  const SEA = FLOOR - 14;
  for (const [parts, lx, lz, rot, scale] of [
    [stackA, 6.5, 31, 0.4, 1], [stackB, 9.5, 41.5, 2.1, 0.9], [seaArch, 4.5, 49, 1.25, 1],
    [stackA, 84, 44.5, 3.4, 0.92], [stackB, 80.5, 34, 5, 1], [seaArch, 86, 27, 1.9, 0.9],
  ]) queue(parts, OX + lx, SEA, OZ + lz, rot, scale);
  // The small things: feathers and bones on the floor and along the brows.
  for (const s of sites) {
    if (s.kind !== 'feather' && s.kind !== 'bone') continue;
    const [lx, lz] = [Math.floor(s.x), Math.floor(s.z)];
    const i = lz * W + lx;
    if (s.on === 0 ? !brow[i] : !cellOpen(lx, lz) || pool[i]) continue;
    if (s.kind === 'feather') queue(feather, OX + s.x, H[i] + 0.04, OZ + s.z, s.a, s.len * 0.052);
    else queue(m.orcBones[s.seed % m.orcBones.length], OX + s.x, H[i], OZ + s.z, s.a, s.len * 0.085);
  }
  for (const [parts, list] of many) addMany(parts, list, 'skyrend-scatter');
  // The floor, the cliffs and their tops, one skin over the grid of heights.
  sheets.lay.value = layOf(open, hall, H, puddles);
  sheets.marks.value = marksOf(open, H, sites);
  const skin = buildAerieSkin(H, seen, perches, floorMat, cliffMat);
  for (const mesh of [...skin.floor, ...skin.cliffs]) group.add(mesh);

  /* ------------------------------- the great nest ------------------------------- */
  const nest = add(buildGreatNest(), V.eyrie.x, FLOOR - 0.4, V.eyrie.z, 0, 1);
  nest.name = 'skyrend-great-nest';
  // Its woven wall is solid; the side toward the arena is low enough to see into.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    if (Math.sin(a) > 0.55) continue;
    world.circle(V.eyrie.x + Math.cos(a) * 7, V.eyrie.z + Math.sin(a) * 7, 1.3);
  }
  lights.push({ x: V.eyrie.x, y: FLOOR + 5, z: V.eyrie.z + 3, color: STORM });
  lights.push({ x: V.eyrie.x - 8, y: FLOOR + 3, z: V.eyrie.z + 6, color: SKY.copperHi });
  lights.push({ x: V.eyrie.x + 8, y: FLOOR + 3, z: V.eyrie.z + 6, color: SKY.copperHi });
  lights.push({ x: V.hall.x, y: FLOOR + 8, z: V.hall.z, color: 0xb8d8ff });
  // Storm light comes in where the cliff has fallen away.
  for (const sd of [-1, 1]) lights.push({ x: V.hall.x + sd * (V.hall.r - 3), y: FLOOR + 5, z: V.hall.z - 2, color: 0xc4dcff });

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'skyrend-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xd8ecff });

  /* ------------------------------ the storm overhead ------------------------------ */
  // A churning dome of storm cloud over the open arena, lit from within by lightning.
  const skyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 }, uFar: { value: 0 }, uFarDir: { value: new THREE.Vector2(1, 0) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform float uFlash; uniform float uFar; uniform vec2 uFarDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.0; float w = 0.5; for (int i = 0; i < 5; i++){ a += n(p) * w; p *= 2.03; w *= 0.5; } return a; }
      void main(){
        float up = vDir.y;
        vec2 uv = vDir.xz / (0.35 + max(up, 0.0)) * 1.6;
        float t = uTime * 0.05;
        float c = fbm(uv + vec2(t, t * 0.6) + fbm(uv * 0.7 - t) * 1.4);
        vec3 lo = vec3(0.11, 0.13, 0.20);
        vec3 hi = vec3(0.40, 0.45, 0.58);
        vec3 col = mix(lo, hi, smoothstep(0.35, 0.8, c));
        // Light leaks through the thin places in the cloud when the lightning goes.
        col += vec3(0.55, 0.7, 1.0) * uFlash * smoothstep(0.45, 0.85, c) * 1.6;
        col += vec3(0.05, 0.08, 0.14) * (1.0 - max(up, 0.0));
        // Under the cloud deck a pale band of far weather lies along the horizon, torn by curtains of rain.
        float bandAt = (up - 0.03) / 0.11; float band = exp(-bandAt * bandAt);
        float curtain = 0.55 + 0.45 * n(vec2(atan(vDir.z, vDir.x) * 9.0 + t * 0.6, up * 3.0));
        col = mix(col, vec3(0.56, 0.63, 0.74) * curtain, band * 0.7);
        col += vec3(0.55, 0.7, 1.0) * uFlash * band * 0.5;
        // Far lightning, away in the weather on one side: it lights the cloud from inside, low over the horizon.
        float side = max(dot(normalize(vDir.xz + vec2(0.0001)), uFarDir), 0.0);
        side *= side; side *= side;
        col += vec3(0.5, 0.66, 1.0) * uFar * side * (0.3 + 0.9 * smoothstep(0.35, 0.8, c)) * (1.0 - smoothstep(0.05, 0.75, up));
        // Below it, the sea of cloud the cliff stands in.
        if (up < 0.0) {
          float sea = fbm(vDir.xz / (0.25 - up) * 2.2 + vec2(t * 0.7, -t));
          vec3 deep = vec3(0.40, 0.45, 0.57) * (0.72 + 0.5 * sea) + vec3(0.5, 0.66, 1.0) * uFar * side * 0.4;
          col = mix(col, deep, smoothstep(0.0, 0.1, -up));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), skyMat);
  skyDome.position.set(V.hall.x, FLOOR - 4, V.hall.z);
  skyDome.name = 'skyrend-storm-sky';
  skyDome.renderOrder = -1;
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // The sea of cloud itself, a long way under the floor: it rolls past under the fallen edges and round the stacks.
  const seaMat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: { value: 0 }, uFlash: storm.flash, uFar: skyMat.uniforms.uFar, uFarDir: skyMat.uniforms.uFarDir, uMid: { value: new THREE.Vector2(V.hall.x, V.hall.z) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime; uniform float uFlash; uniform float uFar; uniform vec2 uFarDir; uniform vec2 uMid;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.0; float w = 0.5; for (int i = 0; i < 4; i++){ a += n(p) * w; p *= 2.03; w *= 0.5; } return a; }
      void main(){
        vec2 p = vW.xz;
        float t = uTime * 0.035;
        float c = fbm(p * 0.085 + vec2(t, t * 0.45) + fbm(p * 0.04 - vec2(t * 0.6, 0.0)) * 1.3);
        // The light comes from one side: the far flank of each billow is in its own shade.
        float c2 = fbm((p + vec2(1.6, 2.2)) * 0.085 + vec2(t, t * 0.45) + fbm((p + vec2(1.6, 2.2)) * 0.04 - vec2(t * 0.6, 0.0)) * 1.3);
        float wisp = n(p * 0.55 + vec2(t * 3.0, c * 6.0));
        vec3 col = mix(vec3(0.33, 0.38, 0.50), vec3(0.74, 0.79, 0.88), smoothstep(0.25, 0.8, c + (wisp - 0.5) * 0.12 + (c - c2) * 1.6));
        float side = max(dot(normalize(vW.xz - uMid + vec2(0.0001)), uFarDir), 0.0);
        col += vec3(0.5, 0.66, 1.0) * (uFlash * 0.25 + uFar * side * side * 0.6) * smoothstep(0.4, 0.8, c);
        col = mix(col, vec3(0.40, 0.45, 0.57), smoothstep(45.0, 120.0, length(vW.xz - cameraPosition.xz)));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), seaMat);
  cloudSea.position.set(V.hall.x, FLOOR - 12.5, V.hall.z);
  cloudSea.name = 'skyrend-cloud-sea';
  cloudSea.frustumCulled = false;
  group.add(cloudSea);

  // Feathers on the wind: a few loose ones tumbling across the arena and the roosts, all on World 1's clock.
  const WIND = 22;
  const windMesh = new THREE.InstancedMesh(buildWindFeather()[0].geo, world.mats.solid, WIND);
  windMesh.name = 'skyrend-wind-feathers';
  windMesh.frustumCulled = false;
  group.add(windMesh);
  const windLen = Array.from({ length: WIND }, (_, k) => 5.5 + seedHash(0x77a1, k) * 5);
  const windOff = Array.from({ length: WIND }, (_, k) => seedHash(0x77a1, k, 1) * 11);
  const windEuler = new THREE.Euler();
  const windPos = new THREE.Vector3();
  const windScale = new THREE.Vector3();
  const blowFeathers = (T) => {
    for (let k = 0; k < WIND; k++) {
      const u = T + windOff[k];
      const c = Math.floor(u / windLen[k]);
      const t = u / windLen[k] - c;
      const r0 = seededRng(0x77a1 ^ Math.imul(k + 1, 0x9e3779b1), c | 0);
      // Two in three cross the arena; the rest blow through the roosts.
      const hol = V.hollows[k % V.hollows.length];
      const wide = k % 3 ? 26 : hol[2];
      const mx = k % 3 ? V.hall.x : OX + hol[0];
      const mz = k % 3 ? V.hall.z : OZ + hol[1];
      const z0 = mz + (r0() - 0.5) * wide * 1.6;
      const lift = 0.5 + r0() * 1.8;
      const ph = r0() * 6.28;
      windPos.set(mx - wide + t * wide * 2, FLOOR + 0.25 + Math.sin(t * Math.PI) * lift + Math.sin(t * 19 + ph) * 0.12, z0 + Math.sin(t * 5 + ph) * 2.2);
      windEuler.set(t * 11 + ph, t * 7 + k, Math.sin(t * 9 + ph) * 1.2);
      q4.setFromEuler(windEuler);
      const sc = 0.34 * Math.min(1, t * 8, (1 - t) * 8);
      m4.compose(windPos, q4, windScale.set(sc, sc, sc));
      windMesh.setMatrixAt(k, m4);
    }
    windMesh.instanceMatrix.needsUpdate = true;
  };
  blowFeathers(0);

  // Lightning that strikes the copper rods on the spires: a few jagged bolts kept ready, flashed now and then.
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xdcefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const bolts = spireTips.map((tip, k) => {
    const path = new THREE.CurvePath();
    let prev = new THREE.Vector3(tip.x + (k % 2 ? 6 : -6), FLOOR + 44, tip.z - 4);
    const segs = 9;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const next = s === segs ? tip.clone() : new THREE.Vector3(
        prev.x + (tip.x - prev.x) / (segs - s + 1) + (hash3(k, s, 1, 881) - 0.5) * 3,
        prev.y + (tip.y - prev.y) / (segs - s + 1),
        prev.z + (tip.z - prev.z) / (segs - s + 1) + (hash3(k, s, 2, 882) - 0.5) * 3,
      );
      path.add(new THREE.LineCurve3(prev, next));
      prev = next;
      void t;
    }
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, segs * 2, 0.14, 4, false), boltMat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.name = 'skyrend-sky-bolt';
    group.add(mesh);
    return mesh;
  });
  let boltLife = 0;
  let boltOn = null;

  /* ------------------------------- rain and dust ------------------------------- */
  // Wind-driven rain over the arena, and chalk dust and static sparks drifting down the galleries.
  const RAIN = 520;
  const rainPos = new Float32Array(RAIN * 6);
  const rainState = Array.from({ length: RAIN }, () => ({ x: 0, y: 0, z: 0, v: 0 }));
  // Each drop falls from 24 up on World 1's clock, and starts each fall where fixed dice for that fall say: the same
  // rain on every screen.
  const RAIN_H = 24;
  const rainSpeed = Array.from({ length: RAIN }, (_, k) => 16 + seedHash(0x5a1, k) * 6);
  const rainOff = Array.from({ length: RAIN }, (_, k) => seedHash(0x5a1, k, 1) * 10);
  const placeRain = (k, T) => {
    const s = rainState[k];
    const C = RAIN_H / rainSpeed[k];
    const u = T + rainOff[k];
    const c = Math.floor(u / C);
    const t = u - c * C;
    const r0 = seededRng(0x5a1 ^ Math.imul(k + 1, 0x9e3779b1), c | 0);
    const a = r0() * Math.PI * 2;
    const r = Math.sqrt(r0()) * (V.hall.r + 4);
    s.x = V.hall.x + Math.cos(a) * r + 3 * t;
    s.z = V.hall.z + Math.sin(a) * r;
    s.y = FLOOR + RAIN_H - rainSpeed[k] * t;
  };
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0x9ab8d8, transparent: true, opacity: 0.45, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.renderOrder = 6;
  rain.name = 'skyrend-rain';
  group.add(rain);

  const BITS = 220;
  const openCells = [];
  for (let i = 0; i < W * D; i++) if (open[i] && !hall[i]) openCells.push(i);
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e24);
  const R = clock.r;
  // One bit in five is an ember off a brazier; of the rest, one in four a static spark, the others chalk dust.
  const isEmber = (k) => k % 5 === 2 && niches.length > 0;
  const isSpark = (k) => !isEmber(k) && k % 4 === 0;
  const respawn = (k) => {
    const s = state[k];
    s.spark = isSpark(k);
    s.ember = isEmber(k);
    if (s.ember) {
      const q = niches[Math.floor(k / 5) % niches.length];
      s.x = q.x + (R() - 0.5) * 0.5;
      s.z = q.z + (R() - 0.5) * 0.5;
      s.y = FLOOR + 3.1 + R() * 0.4;
      s.vx = 0.5 + R() * 0.9;
      s.vy = 0.8 + R() * 0.9;
      s.max = 1 + R() * 1.4;
      return;
    }
    const i = openCells[Math.floor(R() * openCells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = FLOOR + 0.4 + R() * (s.spark ? 2.5 : 5);
    s.vx = s.spark ? 0 : 0.6 + R() * 0.8;
    s.vy = s.spark ? (R() - 0.5) * 0.6 : -0.15;
    s.max = s.spark ? 0.8 + R() * 1.6 : 4 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(isEmber(k) ? [1.0, 0.62, 0.22] : isSpark(k) ? [0.6, 0.85, 1.0] : [0.85, 0.85, 0.8], k * 3);
    size[k] = isEmber(k) ? 0.06 + F() * 0.05 : isSpark(k) ? 0.07 + F() * 0.06 : 0.05 + F() * 0.05;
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
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = vA * (1.0 - d * 1.6); gl_FragColor = vec4(vCol * a, a); }`,
  });
  const dust = new THREE.Points(geo, bitMat);
  dust.frustumCulled = false;
  dust.renderOrder = 6;
  group.add(dust);

  const minimap = paintAerieMap(open, hall, pool);
  const nearArena = (at) => !at || at.z < V.hall.z + V.hall.r + 30;

  return {
    kind: 'skyrend',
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
    area: 'Highreach Downs',
    areaBanner: ['Falenstine Marches', 'Highreach Downs'],
    hint: `The Thunderhold Aerie — the lair of Skyrend, the Tempest Gryphon. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Stormfledglings roost in the chalk. Skyrend, the Tempest Gryphon, waits on the cliff top. When its crest glows, watch the ground: the lightning lands where it is marked.',
    /** What stands where: the Stormfledglings along the chalk galleries, then Skyrend in the nest arena. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'stormfledgling', x, z, delay: 30 })),
      { type: 'skyrend', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    // What is drawn, except in the rock: there the game is told the height of the wall or the spire (see `coverH`).
    heightAt: (x, z) => {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
      return coverH.get(lz * W + lx) ?? H[lz * W + lx];
    },
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return open[lz * W + lx] === 1;
    },
    /**
     * Drives the storm: the rain, the dust and sparks, the clouds and the lightning on the spires. Called every frame
     * while the aerie is on screen. `at` is the hunter: the chalk arch over them (and the next one back, where the
     * follow camera looks down through it) steps aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      // The aerie's own light: a cold storm light, the same at every hour.
      if (game?.sky) game.sky.denMood = MOOD;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      if (at && game?.camera) {
        // And one that stands between the camera and the hunter further off.
        stepAside(archSight, game.camera.position, at, 3.6);
      }
      const arena = nearArena(at);
      skyDome.visible = arena;
      rain.visible = arena;
      const Tw = worldSeconds();
      skyMat.uniforms.uTime.value = Tw % 4096;
      seaMat.uniforms.uTime.value = Tw % 4096;
      storm.time.value = Tw % 4096;
      blowFeathers(Tw);
      // Far lightning, off in the weather: most 3.7 s slots hold one stuttering flash, from a side and of a strength
      // fixed by World 1's clock. It only glows in the cloud and washes over the cliffs: nothing on the floor.
      const farSlot = Math.floor(Tw / 3.7);
      let far = 0;
      if (seedHash(0x5b21, farSlot) < 0.74) {
        const t = Tw - (farSlot * 3.7 + seedHash(0x5b21, farSlot, 1) * 2.5);
        if (t >= 0 && t < 1) {
          const beat = (t0, a) => (t >= t0 ? a * Math.exp(-(t - t0) * 10) : 0);
          far = (0.4 + seedHash(0x5b21, farSlot, 2) * 0.6) * Math.max(beat(0, 1), beat(0.17, 0.5), beat(0.36, 0.8));
          const a = seedHash(0x5b21, farSlot, 3) * Math.PI * 2;
          skyMat.uniforms.uFarDir.value.set(Math.cos(a), Math.sin(a));
        }
      }
      skyMat.uniforms.uFar.value = far;
      // Lightning: every few seconds a bolt hits one of the spires' rods, and the clouds light up. When and where come
      // from World 1's clock and fixed dice: one strike every 6 s slot, at a fixed moment in it, on every screen.
      const slot = Math.floor(Tw / 6);
      const strike = slot * 6 + seedHash(0x5b17, slot) * 3;
      const since = Tw - strike;
      if (since >= 0 && since < 0.32 && bolts.length) {
        const rod = bolts[Math.floor(seedHash(0x5b17, slot, 1) * bolts.length)];
        if (boltOn && boltOn !== rod) boltOn.visible = false;
        boltOn = rod;
        boltOn.visible = true;
        boltLife = 0.32 - since + dt;
      }
      if (boltLife > 0) {
        boltLife -= dt;
        const f = Math.max(0, boltLife / 0.32);
        // A double flicker, the way real lightning goes.
        const flick = f > 0.6 || (f > 0.2 && f < 0.42) ? 1 : 0.25;
        boltMat.opacity = f * flick;
        skyMat.uniforms.uFlash.value = f * flick;
        if (boltLife <= 0 && boltOn) {
          boltOn.visible = false;
          boltOn = null;
        }
      } else skyMat.uniforms.uFlash.value *= Math.max(0, 1 - dt * 6);
      // What the cliffs and the puddles see of it: the nearer flash from above, the far one from its own side.
      const near = skyMat.uniforms.uFlash.value;
      storm.flash.value = Math.max(far * 0.5, near * 0.8);
      const fd = skyMat.uniforms.uFarDir.value;
      if (near * 0.8 > far * 0.5) storm.dir.value.set(0.2, 0.96, -0.2);
      else storm.dir.value.set(fd.x * 0.8, 0.6, fd.y * 0.8);
      if (game?.camera) storm.dir.value.transformDirection(game.camera.matrixWorldInverse);
      if (arena) {
        for (let k = 0; k < RAIN; k++) {
          const s = rainState[k];
          placeRain(k, Tw);
          const o = k * 6;
          rainPos[o] = s.x;
          rainPos[o + 1] = s.y;
          rainPos[o + 2] = s.z;
          rainPos[o + 3] = s.x - 0.26;
          rainPos[o + 4] = s.y + 0.7;
          rainPos[o + 5] = s.z;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        s.x += (s.vx + Math.sin(s.age * 1.7 + s.phase) * 0.3) * dt;
        s.y += s.vy * dt;
        s.z += Math.cos(s.age * 1.3 + s.phase) * 0.4 * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // Static sparks snap on and off; dust just drifts.
        life[k] = s.ember ? fade * 0.95 : s.spark ? fade * (Math.sin(s.age * 31 + s.phase * 5) > 0.2 ? 1 : 0.1) : fade * 0.35;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintAerieMap(open, hall, pool) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = pool[i] ? [70, 100, 150] : hall[i] ? [150, 170, 140] : open[i] ? [200, 196, 182] : [60, 66, 82];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#8a6e4a';
  ctx.beginPath();
  ctx.arc(V.eyrie.x - OX, V.eyrie.z - OZ, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8ac8ff';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------- the gate on the down ------------------------------- */

/**
 * The rune gate on the open down of Highreach Downs, the way into the Thunderhold Aerie. Behind it stands an oak
 * split by lightning, beside it a chalk cairn with a copper rod, and the turf round it is scorched and strewn with
 * great feathers.
 */
export function placeAerieGate(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'aerie-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  const oak = V.outer.oak;
  world.putAt(buildSplitOak(3), oak.x, oak.z, 0.4, 1.1);
  world.circle(oak.x, oak.z, 1.8);
  const cairn = at(5.5, -6.5);
  world.putAt(buildCairn(2), cairn.x, cairn.z, 0.7, 1);
  world.circle(cairn.x, cairn.z, 1.4);
  const scorch = buildScorch(4);
  for (const [b, s, k] of [[8, 3, 1.1], [-6, -7, 0.8], [2, 9, 0.9]]) {
    const p = at(b, s);
    world.putAt(scorch, p.x, p.z, b, k, { y: world.heightAt(p.x, p.z) + 0.02 });
  }
  // Chalk that has tumbled off the cairn, and tufts of thrift in its lee.
  const block = buildFallenBlock();
  const tuft = buildThrift();
  for (const [b, sd, rot, k] of [[3.2, -8.2, 0.6, 0.9], [7.6, -4.6, 2.2, 0.7], [6.8, -9.4, 4, 0.6]]) {
    const p = at(b, sd);
    world.putAt(block, p.x, p.z, rot, k);
  }
  for (const [b, sd, k] of [[4, -4.4, 1.1], [8.2, -6.4, 0.9], [5.2, -9.6, 1], [2.6, -6, 0.9], [7.4, -8.6, 1.2]]) {
    const p = at(b, sd);
    world.putAt(tuft, p.x, p.z, b * 2, k);
  }
  const feather = buildFeather();
  for (let i = 0; i < 9; i++) {
    const p = at(-4 + (i % 3) * 5 + Math.sin(i * 2.1) * 2, -8 + i * 2);
    world.putAt(feather, p.x, p.z, i * 1.9, 1 + (i % 3) * 0.25, { y: world.heightAt(p.x, p.z) + 0.03 });
  }
  const m = world.models;
  for (const [b, s, k] of [[10, 7, 1.2], [12, -3, 0.9], [-7, 10, 1]]) {
    const p = at(b, s);
    world.putAt(m.boulders[k > 1 ? 0 : 1], p.x, p.z, b + s, k);
    world.circle(p.x, p.z, 0.9 * k);
  }
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: 0x8ac8ff });
  world.lightSpots.push({ x: cairn.x, y: world.heightAt(cairn.x, cairn.z) + 4, z: cairn.z, color: 0xb8e0ff });
}
