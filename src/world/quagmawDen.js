import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { hash3 } from '../engine/voxel.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, nearSight, stepAside } from './denSight.js';
import { markGateDressing } from './gateClearing.js';
import { noise, vnoise, segDist } from '../data/denPlans.js';
import { QUAGMAW_DEN as V } from '../data/quagmawDen.js';
import { QUAG } from '../data/quagmaw.js';
import { buildFenLand } from './fenLand.js';
import {
  buildBankRoot, buildBoardwalk, buildBrackets, buildDrownedTree, buildEelTrap, buildFloatLantern, buildFoxfire, buildHummock, buildLanternPost, buildLilyRaft, buildLipMoss, buildMirePool,
  buildReedClump, buildRootArch, buildRootColumn, buildSedge, buildShrine, buildSnag, buildStump, buildSunken, buildTurfStack, buildTurves, buildVaultRoot, buildWreck,
} from './fenProps.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const WATER = V.water;
/** The boardwalk planks stand this high. */
const DECK = FLOOR + 0.36;
/** The light the fen's foxfire throws. */
const FOXFIRE = 0x6ef0c8;
/**
 * The fen's own dim light: a dark green haze and a pale green glow from above, the same at every hour (the sky
 * above the peat roof never shows). Handed to the sky each frame the fen is on screen.
 */
const MOOD = { fog: 0x0e221b, bg: 0x08140f, near: 22, far: 84, sky: 0xa6dcc0, ground: 0x4c5c34, hemi: 0.8, sun: 0xcfe8d4, sunI: 0.42 };
/** In the great cavern the light lifts a little and the haze stands further off, so the fight reads on the water. */
const MOOD_FEN = { near: MOOD.near, far: MOOD.far, hemi: MOOD.hemi, sunI: MOOD.sunI };
const MOOD_HALL = { near: 30, far: 96, hemi: 1.12, sunI: 0.68 };
/** Props are drawn as instances in bands this deep along the fen, so a band out of sight is skipped whole. */
const BAND = 36;

/** The peat bank the hunter lands on, in front of the exit gate. */
const landing = (x, z) => x >= 38 && x < 53 && z >= 165 && z < D;

/**
 * The fen's floor plan: open ground (the boardwalk, the flooded hollows, the great cavern and the landing), the bog-oak
 * roots standing in the cavern, the deeper pools and the mire, and which cells carry boardwalk. Pure, so tests can check it.
 */
export function planQuagmawDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const pool = new Uint8Array(W * D);
  const mire = new Uint8Array(W * D);
  const walk = new Uint8Array(W * D);
  const dry = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const mx = V.mire.x - OX;
  const mz = V.mire.z - OZ;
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
      if (landing(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !landing(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        hall[i] = 0;
        continue;
      }
      if (landing(x, z) || z >= 163) dry[i] = 1;
      // The boardwalk runs the length of the fen and stops where the cavern opens out.
      if (dPath < 1.35 && !hall[i] && !dry[i]) walk[i] = 1;
      for (const [px, pz, pr] of V.pools) if (Math.hypot(cx - px, cz - pz) < pr) pool[i] = 1;
      if (Math.hypot(cx - mx, cz - mz) < V.mire.r + (n - 0.5) * 1.2) mire[i] = 1;
    }
  }
  return { open, hall, pool, mire, walk, dry };
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Drowned Fen. A map of its own, far from the overworld: a rotting boardwalk winds north over black water,
 * between reed beds, drowned lantern posts and the roots of bog oaks, past flooded hollows where Boglings lie in the
 * reeds, into a vast flooded cavern round the mire where Quagmaw, the Mire Hydra, lies.
 */
export function buildQuagmawDen(world) {
  const { open, hall, pool, mire, walk, dry } = planQuagmawDen();
  const H = new Float32Array(W * D);
  /** The cells the four great roots stand in, with the height the game takes them to be (H holds what is drawn). */
  const coverH = new Map();
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  const wetCell = (lx, lz) => cellOpen(lx, lz) && !walk[lz * W + lx] && !dry[lz * W + lx];
  /** For every cell, how many cells it is from the nearest one that `zero` is true of (0 there). */
  const field = (zero) => {
    const f = new Float32Array(W * D);
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) f[z * W + x] = zero(x, z) ? 0 : 99;
    const relax = (x, z, dx, dz, c) => {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= D) return;
      f[z * W + x] = Math.min(f[z * W + x], f[nz * W + nx] + c);
    };
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (const [dx, dz, c] of [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.41], [1, -1, 1.41]]) relax(x, z, dx, dz, c);
    for (let z = D - 1; z >= 0; z--) for (let x = W - 1; x >= 0; x--) for (const [dx, dz, c] of [[1, 0, 1], [0, 1, 1], [1, 1, 1.41], [-1, 1, 1.41]]) relax(x, z, dx, dz, c);
    return f;
  };
  const pillarAt = (x, z) => V.pillars.some(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr);
  /** The boards that run on from the boardwalk to the gate. */
  const boards = (x, z) => (x === 44 || x === 45) && z >= 163 && z <= 175 && dry[z * W + x] === 1;
  /** How far into the peat a closed cell lies, and how far out from the bank (or the boardwalk) a wet one. */
  const bank = field((x, z) => cellOpen(x, z));
  const shore = field((x, z) => !wetCell(x, z));
  /** 1 and 2 for the two ledges the banks step up in from the water, 3 for the full height behind them. */
  const ledgeOf = (x, z) => {
    const step = bank[z * W + x] + (vnoise(x * 0.4, z * 0.4, 201) - 0.5) * 0.9;
    return step < 1.7 ? 1 : step < 2.8 ? 2 : 3;
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 192);
      let h = FLOOR + n * 0.05;
      if (dry[i]) {
        // The peat bank at the landing: firm mossed peat, the boardwalk running on across it to the gate, and to the east a
        // cutting of bare wet peat where turves were dug (see fenLand.js).
        h = FLOOR + 0.3 + n * 0.08;
      }
      if (walk[i]) {
        // The deck is the floor there; what is drawn under it is a low causeway of peat, awash in places.
        h = DECK;
      }
      if (pool[i]) h = FLOOR - 0.22;
      if (mire[i]) h = FLOOR - 0.12 + n * 0.04;
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 197) * 1.4;
        // Round the cavern the peat climbs in banks to the roof. Where a great bog-oak root comes down to the
        // water there is only the mound of peat it stands in: the root itself is the pillar.
        const root = cd < V.hall.r;
        const mound = pillarAt(x, z);
        if (mound) {
          // (Only to the eye. To everything that asks how high the ground is here (a shot in flight, most of all)
          // the pillar is still the solid column it always was: see `heightAt` below.)
          coverH.set(i, 15 + n * 1.5);
          h = FLOOR + 0.55 + n * 0.5;
        } else if (root) h = 15 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 14) h = (beyond < 2 ? 8.5 : beyond < 5 ? 12.5 : 16.5) + vnoise(x * 0.3, z * 0.3, 198) * 1.2;
        // The banks come up out of the water in two ledges of cut peat, moss and root on them, before the full
        // height behind: lighter and greener low down where the lanterns reach, darker above, so the fen has depth.
        const ledge = root ? 3 : ledgeOf(x, z);
        // (The ledges are to the eye only, like the mounds: a shot stops at the foot of the bank, as it always did.)
        if (ledge === 1 || ledge === 2) coverH.set(i, h);
        if (ledge === 1) h = Math.min(h, FLOOR + 1.7 + n * 0.35);
        else if (ledge === 2) h = Math.min(h, FLOOR + 3.3 + n * 0.5);
      }
      H[i] = h;
    }
  }
  const group = new THREE.Group();
  group.name = 'quagmaw-den';
  group.visible = false;

  const matOf = (p) => (p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid);
  /** One prop of its own (the arches step aside for the camera; the wreck stands alone). */
  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, matOf(p)));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };
  /**
   * Everything that repeats (boards, posts, reeds, lilies, roots, trees) is drawn as instances, a band of the fen at a time.
   * `lit` ([r, g, b]) is the light it stands in, `high` stretches it upward, `name` names its meshes.
   */
  const batches = new Map();
  const put = (parts, x, y, z, rot = 0, scale = 1, batch = null, { lit = null, high = 1, name = '' } = {}) => {
    if (!parts) return;
    const band = batch ?? Math.floor((z - OZ) / BAND);
    let bands = batches.get(parts);
    if (!bands) batches.set(parts, (bands = new Map()));
    let list = bands.get(band);
    if (!list) bands.set(band, (list = []));
    list.push([x, y, z, rot, scale, high, lit]);
    if (name) list.name = name;
  };
  const flush = () => {
    const o = new THREE.Object3D();
    const _lit = new THREE.Color();
    for (const [parts, bands] of batches) {
      for (const [, list] of bands) {
        for (const p of parts) {
          if (!p.geo) continue;
          const mesh = new THREE.InstancedMesh(p.geo, matOf(p), list.length);
          if (list.name) mesh.name = list.name;
          list.forEach(([x, y, z, rot, scale, high, lit], k) => {
            o.position.set(x, y, z);
            o.rotation.set(0, rot, 0);
            o.scale.set(scale, scale * high, scale);
            o.updateMatrix();
            mesh.setMatrixAt(k, o.matrix);
            if (lit && p.kind !== 'glow') mesh.setColorAt(k, _lit.setRGB(...lit));
          });
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
          mesh.computeBoundingBox();
          group.add(mesh);
        }
      }
    }
  };

  const lights = [];
  /** The first `n` of a piece's shapes. */
  const three = (build, n = 3) => Array.from({ length: n }, (_, k) => build(k + 1));

  /* ------------------------------ the boardwalk ------------------------------ */
  // Lengths of rotten boardwalk laid end to end down the middle of the fen, a lantern post every so often beside it.
  const walks = [buildBoardwalk(1), buildBoardwalk(2), buildBoardwalk(3)];
  const posts = [buildLanternPost(1), buildLanternPost(2), buildLanternPost(3)];
  let nWalk = 0;
  let nPost = 0;
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const along = Math.atan2(bx - ax, bz - az);
    for (let s = 1.8; s < len + 1; s += 3.5) {
      const t = Math.min(1, s / len);
      const lx = ax + (bx - ax) * t;
      const lz = az + (bz - az) * t;
      const i = Math.floor(lz) * W + Math.floor(lx);
      if (!walk[i] && !boards(Math.floor(lx), Math.floor(lz))) continue;
      put(walks[nWalk % 3], OX + lx, DECK - 0.9 + (walk[i] ? 0 : 0.04), OZ + lz, along + (hash3(nWalk, 1, 1, 900) - 0.5) * 0.06, 1);
      // The candle-lanterns on the mooring stakes light the way.
      if (nWalk % 3 === 1) lights.push({ x: OX + lx, y: DECK + 1, z: OZ + lz, color: 0xffc860 });
      nWalk++;
    }
    // A drowned lantern post beside the walk, swapping sides as it goes.
    for (let s = 4; s < len - 1; s += 9) {
      const t = s / len;
      const side = nPost % 2 ? 1 : -1;
      const lx = ax + (bx - ax) * t + Math.cos(along) * side * 2.6;
      const lz = az + (bz - az) * t - Math.sin(along) * side * 2.6;
      if (!wetCell(Math.floor(lx), Math.floor(lz))) continue;
      const wx = OX + lx;
      const wz = OZ + lz;
      put(posts[nPost % 3], wx, FLOOR - 0.3, wz, along + (side > 0 ? Math.PI : 0) + Math.PI / 2, 1);
      world.circle(wx, wz, 0.35);
      if (nPost % 2 === 0) lights.push({ x: wx, y: FLOOR + 3, z: wz, color: 0xffc860 });
      nPost++;
    }
  }

  /* ------------------------------ root arches ------------------------------ */
  // Arches of bog-oak root stand over the walk at its bends (spaced out so the follow camera is seldom behind one).
  const arches = [buildRootArch(1), buildRootArch(2)];
  const archGroups = [];
  const archSight = [];
  for (const k of [1, 3, 5, 7]) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const lx = ax + (bx - ax) * 0.5;
    const lz = az + (bz - az) * 0.5;
    if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
    const along = Math.atan2(bx - ax, bz - az);
    const g = add(arches[archGroups.length % 2], OX + lx, FLOOR - 0.4, OZ + lz, along, 1);
    g.name = 'quagmaw-root-arch';
    archGroups.push(g);
    archSight.push({ g, line: archLine(g) });
    const nx = Math.cos(along);
    const nz = -Math.sin(along);
    for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.9);
    lights.push({ x: OX + lx, y: FLOOR + 5, z: OZ + lz, color: 0xffc860 });
  }

  /* ------------------------------ reeds, lilies and roots ------------------------------ */
  // Reed beds crowd the foot of the banks and stand in rafts off them; lilies lie out on the open water in drifts;
  // eel-traps and drowned stumps in the hollows.
  const clumps = [buildReedClump(1), buildReedClump(2, 1.2), buildReedClump(3, 0.8), buildReedClump(4, 1.1)];
  const traps = [buildEelTrap(1), buildEelTrap(2)];
  const stumps = three(buildStump, 2);
  const rafts = three(buildLilyRaft, 6);
  let reeds = 0;
  let lilies = 0;
  let hallLilies = 0;
  /** Lily rafts on the cavern's water: a dozen or so drifts, none over the pools. */
  const raftAt = (x, z) => vnoise(x * 0.17, z * 0.17, 212) > 0.69 && !pool[z * W + x];
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!wetCell(x, z) || mire[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W] || !open[i - 2] || !open[i + 2];
      const n = noise(x, z, 199);
      // Lilies gather in drifts (a slow noise) rather than lying evenly.
      const drift = vnoise(x * 0.14, z * 0.14, 206);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (edge && n < 0.4 && reeds < 230) {
        put(clumps[reeds % 4], wx + (n - 0.2) * 1.2, FLOOR - 0.1, wz + (hash3(x, z, 1, 207) - 0.5) * 0.6, n * 70, 1 + (reeds % 3) * 0.25);
        reeds++;
      } else if (!edge && (hall[i] ? raftAt(x, z) && n > 0.87 && hallLilies < 64 : drift > 0.56 && n > 0.74 && lilies < 66)) {
        // (In the cavern they lie in rafts all over the open water, not only at its far end.)
        put(rafts[(lilies + hallLilies) % 6], wx + (hash3(x, z, 2, 208) - 0.5) * 0.5, WATER + 0.01, wz + (hash3(x, z, 3, 208) - 0.5) * 0.5, n * 30, 1.2 + ((lilies + hallLilies) % 3) * 0.35, hall[i] ? 'hall' : 'fen');
        if (hall[i]) hallLilies++;
        else lilies++;
      } else if (edge && n > 0.9) {
        put(clumps[(x + z) % 4], wx, FLOOR - 0.1, wz, n * 40, 0.62);
      }
    }
  }
  for (const [px, pz, pr] of V.hollows) {
    for (let k = 0; k < 6; k++) {
      const a = k * 1.13 + px * 0.2;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.2));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.2));
      if (!wetCell(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k % 3 === 0) put(traps[k % 2], x, FLOOR - 0.15, z, a, 1);
      else if (k % 3 === 1) {
        put(clumps[k % 4], x, FLOOR - 0.1, z, a, 1.5);
      } else {
        put(stumps[(k + 1) % 2], x, FLOOR - 0.05, z, a, 1.1);
        world.circle(x, z, 0.6);
      }
    }
    lights.push({ x: OX + px, y: FLOOR + 2, z: OZ + pz, color: QUAG.wisp });
  }

  /* ------------------------------ on the banks ------------------------------ */
  // Up on the ledges, out of the hunter's way: drowned trees standing on their stilt roots over the water, reeds
  // and foxfire along the lip of the peat. The foxfire lights the bank it grows on.
  const trees = [buildDrownedTree(1), buildDrownedTree(2), buildDrownedTree(3)];
  const fox = [buildFoxfire(1), buildFoxfire(2), buildFoxfire(3)];
  const stood = [];
  let nFox = 0;
  let bankReeds = 0;
  for (let z = 2; z < 164; z++) {
    for (let x = 2; x < W - 2; x++) {
      const i = z * W + x;
      if (open[i] || bank[i] > 2.5 || Math.hypot(x + 0.5 - hx, z + 0.5 - hz) < V.hall.r) continue;
      const lip = bank[i] < 1.2;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      const n = noise(x, z, 203);
      if (n > 0.93 && stood.length < 30 && stood.every(([tx, tz]) => Math.hypot(tx - x, tz - z) > 5.5)) {
        stood.push([x, z]);
        put(trees[stood.length % 3], wx, H[i] - 0.25, wz, n * 90, 0.95 + (stood.length % 4) * 0.1);
      } else if (lip && noise(x, z, 204) > 0.87 && nFox < 70) {
        put(fox[nFox % 3], wx, H[i], wz, n * 50, 1 + (nFox % 3) * 0.3);
        if (nFox % 3 === 0) lights.push({ x: wx, y: H[i] + 0.7, z: wz, color: FOXFIRE, soft: 0.55 });
        nFox++;
      } else if (lip && noise(x, z, 205) < 0.2 && bankReeds < 110) {
        put(clumps[bankReeds % 4], wx, H[i] - 0.05, wz, n * 60, 0.8 + (bankReeds % 3) * 0.2);
        bankReeds++;
      }
    }
  }

  /* ------------------------------ the great cavern ------------------------------ */
  // Roots vault the cavern from its rim, under the peat roof.
  const ribs = [buildVaultRoot(1), buildVaultRoot(2)];
  const vaultRibs = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    // Not across the mouth of the fen (south).
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const foot = [V.hall.x + Math.cos(a) * rr, FLOOR - 0.5, V.hall.z + Math.sin(a) * rr];
    const rib = add(ribs[k % 2], ...foot, -a + Math.PI, 1);
    // Points along its curve (see `buildVaultRoot`), for `update` to tell when it stands in the camera's way.
    const line = [];
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      const out = 1 * (1 - t) * (1 - t) + 2 * t * (1 - t) * (2 + ((k % 2) + 1) * 0.75) + t * t * 24;
      const up = 2 * t * (1 - t) * 18.8 + t * t * 17.75;
      line.push([foot[0] - Math.cos(a) * out, foot[1] + up, foot[2] - Math.sin(a) * out]);
    }
    vaultRibs.push({ rib, line });
  }
  // The great roots that come down to the water, foxfire round their feet.
  const columns = [buildRootColumn(1), buildRootColumn(2)];
  V.pillars.forEach(([lx, lz, pr], k) => {
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    put(columns[k % 2], OX + lx, FLOOR - 0.4, OZ + lz, k * 1.3, 1);
    lights.push({ x: OX + lx, y: FLOOR + 4.6, z: OZ + lz + pr + 1, color: 0xffc860 });
    for (let j = 0; j < 5; j++) {
      const a = j * 1.26 + k;
      put(fox[(j + k) % 3], OX + lx + Math.cos(a) * (pr + 1.1), WATER + 0.25 + (j % 2) * 0.5, OZ + lz + Math.sin(a) * (pr + 1.1), a, 1.3);
    }
  });
  // Drowned lanterns adrift on the open water in two rings round the mire: wherever the fight goes there is light
  // near it, warm and wisp-green by turns. (Small as lilies; nothing stops at them.)
  const floats = [buildFloatLantern(1), buildFloatLantern(2)];
  let nFloat = 0;
  for (const [rr, count, turn] of [[13.5, 6, 0.4], [23.5, 11, 0.1]]) {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + turn;
      const x = V.mire.x + Math.cos(a) * rr;
      const z = V.mire.z + Math.sin(a) * rr * 0.96 + 3;
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (!wetCell(lx, lz) || bank[lz * W + lx] > 0 || shore[lz * W + lx] < 2.5) continue;
      put(floats[nFloat % 2], x, WATER - 0.04, z, a * 2.7, 1.15);
      lights.push({ x, y: WATER + 1.6, z, color: nFloat % 2 ? QUAG.wisp : 0xffc860, soft: 0.8 });
      nFloat++;
    }
  }
  // Wisp-lit pools.
  for (const [lx, lz] of V.pools) lights.push({ x: OX + lx, y: FLOOR + 1, z: OZ + lz, color: QUAG.wisp });
  // Reed beds round the cavern's edge.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.35) continue;
    const rr = V.hall.r - 2.5 - (k % 3) * 0.8;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    put(clumps[k % 4], x, FLOOR - 0.1, z, a * 3, 1.3 + (k % 2) * 0.4);
  }

  /* ------------------------------- the wreck ------------------------------- */
  const wreck = add(buildWreck(), V.wreck.x, FLOOR - 0.7, V.wreck.z, 0, 1);
  wreck.name = 'quagmaw-wreck';
  for (let dx = -6; dx <= 6; dx += 2) world.circle(V.wreck.x + dx, V.wreck.z + 0.6, 1.8);
  lights.push({ x: V.wreck.x, y: FLOOR + 4, z: V.wreck.z + 5, color: 0xffc860 });
  lights.push({ x: V.wreck.x - 7, y: FLOOR + 2, z: V.wreck.z + 5, color: QUAG.wisp });
  lights.push({ x: V.wreck.x + 7, y: FLOOR + 2, z: V.wreck.z + 5, color: QUAG.wisp });
  lights.push({ x: V.mire.x, y: FLOOR + 2.5, z: V.mire.z, color: QUAG.wisp });

  // The way out is a rune gate across the peat bank. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'quagmaw-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR + 0.3, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xc8ffe8 });
  // A wayside shrine on the lip of the west bank, looking down on the landing.
  for (let z = 171; z > 165; z--) {
    const i = z * W + 37;
    if (open[i] || bank[i] > 1.2) continue;
    put(buildShrine(), OX + 37.45, H[i], OZ + z + 0.5, Math.PI / 2, 1.25);
    lights.push({ x: OX + 38.2, y: H[i] + 1.2, z: OZ + z + 0.5, color: QUAG.wisp, soft: 0.45 });
    break;
  }

  /* ------------------------------ lamplight on the ground ------------------------------ */
  // Every lantern, wisp-pool and patch of foxfire lays its colour on the peat, the silt, the water and what grows round it
  // (worked out once, here), so the fen is lit in pools and falls away into the dark between them.
  const lamps = lights.map((l) => ({ x: l.x, z: l.z, c: new THREE.Color(l.color), k: l.soft || 1, r2: (l.soft ? 6.5 : 9) ** 2 }));
  const lampAt = (wx, wz) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const l of lamps) {
      const d2 = (wx - l.x) ** 2 + (wz - l.z) ** 2;
      if (d2 >= l.r2) continue;
      const w = (1 - d2 / l.r2) ** 2 * l.k;
      r += l.c.r * w;
      g += l.c.g * w;
      b += l.c.b * w;
    }
    return [r, g, b];
  };
  /* ------------------------------ the land and the water ------------------------------ */
  // Pale things lie drowned all round the mire, so the fight is not fought on one dark sheet: the water is clear over them.
  // Nothing here stands higher than a hunter's ankle, and nothing stops anyone.
  const sunk = [];
  for (const [kind, lx, lz, rot] of [
    ['punt', 33, 40, 0.5], ['ribs', 57, 43, 2.4], ['roots', 36, 22, 0], ['punt', 56, 21, -0.7], ['ribs', 38, 53, 0.3], ['roots', 52, 56, 1],
    ['roots', 18, 38, 2], ['ribs', 71, 36, 1.2], ['punt', 45.5, 49, 1.8], ['roots', 60, 33, 3], ['roots', 30, 31, 4], ['ribs', 45, 15, 0.2],
  ]) {
    const cell = Math.floor(lz) * W + Math.floor(lx);
    if (!wetCell(Math.floor(lx), Math.floor(lz)) || pool[cell] || mire[cell] || shore[cell] < 3) continue;
    put(buildSunken(kind, sunk.length + 1), OX + lx, FLOOR - 0.08, OZ + lz, rot, 1, 'hall', { lit: lampAt(OX + lx, OZ + lz).map((v) => 0.95 + v * 0.7) });
    sunk.push([OX + lx, OZ + lz]);
  }
  // (Under the boards the peat is drawn lower than the deck the game is told of.)
  const drawn = H.slice();
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (walk[z * W + x]) drawn[z * W + x] = WATER - 0.12 + vnoise(x * 0.6, z * 0.6, 214) * 0.24;
  const land = buildFenLand({ H: drawn, open, wetCell, dry, walk, pool, mire, bank, shore, sunk, lampAt, fog: MOOD.fog });
  for (const mesh of [...land.meshes, land.water, ...land.mists]) group.add(mesh);

  /* ------------------------------ the banks, root-bound ------------------------------ */
  // The cut peat of the banks is only their bones. On it: cushions of moss and tufts of sedge on every top the camera sees, moss
  // hung over the edges, bog-oak roots that come over the lip and down into the water, bracket fungi, dead snags on the high
  // ground, and on the landing the turves cut and stacked by whoever dug here. All fixed (hashes of the cell), all lit by the lamps.
  const grown = { moss: three(buildHummock, 4), sedge: three(buildSedge), lip: three(buildLipMoss, 4), root: three(buildBankRoot, 4), shelf: three(buildBrackets, 2), snag: three(buildSnag) };
  /** The light a thing on the banks stands in: less on each ledge up, more by a lamp. */
  const litAt = (wx, wz, dim = 1) => ({ lit: lampAt(wx, wz).map((v) => dim * (1 + v * 0.8)), name: 'quagmaw-banks' });
  const snags = [];
  for (let z = 1; z < D - 1; z++) {
    for (let x = 1; x < W - 1; x++) {
      const i = z * W + x;
      if (open[i] || bank[i] > 8) continue;
      const h = H[i];
      const bk = bank[i];
      const wx = OX + x;
      const wz = OZ + z;
      const mound = pillarAt(x, z);
      // (As the peat itself is: bright on the first ledge, darker on each above.)
      const led = mound ? 1 : Math.hypot(x + 0.5 - hx, z + 0.5 - hz) < V.hall.r ? 3 : ledgeOf(x, z);
      const dim = led === 1 ? 1 : led === 2 ? 0.86 : 0.7;
      const R = (k) => hash3(x, z, k, 310);
      // Moss, sedge-peat and bare peat lie in broad patches along the banks.
      const mossy = vnoise(x * 0.21, z * 0.21, 311) * 0.75 + vnoise(x * 0.6, z * 0.6, 312) * 0.25 + (led === 1 ? 0.06 : 0);
      const spot = [wx + 0.25 + R(5) * 0.5, wz + 0.25 + R(6) * 0.5];
      if (R(1) < (bk <= 2.2 ? 0.5 : bk <= 6.5 ? 0.24 : 0.12) * (mossy > 0.44 ? 1.3 : 0.5)) put(grown.moss[Math.floor(R(2) * 4)], spot[0], h - 0.03, spot[1], R(3) * 6.3, 0.75 + R(4) * 0.5, null, litAt(...spot, dim));
      if (bk <= 5.5 && R(40) > 0.88) put(grown.sedge[Math.floor(R(43) * 3)], wx + 0.2 + R(41) * 0.6, h - 0.02, wz + 0.2 + R(42) * 0.6, R(44) * 6.3, 0.8 + R(45) * 0.5, null, litAt(wx, wz, dim));
      // A dead snag on the higher ground, well apart.
      if (!mound && led === 3 && bk > 2.6 && bk < 7.5 && z < 163 && noise(x, z, 321) > 0.955 && snags.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 6)) {
        snags.push([x, z]);
        put(grown.snag[snags.length % 3], wx + 0.5, h, wz + 0.5, R(61) * 6.3, 0.8 + R(60) * 0.45, null, litAt(wx, wz, dim));
      }
      if (mound) continue;
      // The faces that look out over the water or down on to a lower ledge.
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (z + dz) * W + x + dx;
        const wet = open[j] === 1;
        const nh = wet ? (walk[j] || dry[j] ? H[j] : WATER) : H[j];
        const drop = h - nh;
        if (drop < 0.9) continue;
        // A point on the face: u along its edge, y up, `out` from it, and the way it looks. (Its corners are eased: see easedLand.js.)
        const [a, b] = [land.corner(x + (dx > 0 || dz > 0 ? 1 : 0), z + (dz > 0 || dx < 0 ? 1 : 0)), land.corner(x + (dx > 0 || dz < 0 ? 1 : 0), z + (dz > 0 || dx > 0 ? 1 : 0))];
        const P = (u, y, out) => {
          const [nx, nz] = [a.jx + (b.jx - a.jx) * u || dx, a.jz + (b.jz - a.jz) * u || dz];
          return [OX + a.x + (b.x - a.x) * u + nx * out, y, OZ + a.z + (b.z - a.z) * u + nz * out, Math.atan2(nx, nz)];
        };
        const F = (k) => hash3(x * 4 + dx + 1, z * 4 + dz + 1, k, 330);
        const lit = litAt(wx + 0.5 + dx * 0.6, wz + 0.5 + dz * 0.6, dim);
        if (F(1) < (wet ? 0.42 : 0.26)) put(grown.lip[Math.floor(F(2) * 4)], ...P(0.3 + F(3) * 0.4, h, 0.02), 0.8 + F(4) * 0.35, null, { ...lit, high: Math.min(1.1, drop / 1.5) });
        // On a tall face, moss hangs from cracks part of the way up it too.
        if (drop > 4 && F(40) < 0.5) put(grown.lip[Math.floor(F(41) * 4)], ...P(0.2 + F(42) * 0.6, nh + 1.4 + F(43) * Math.min(7, drop - 2.2), -0.1), 0.7 + F(44) * 0.3, null, lit);
        // Bog-oak roots: over the lip of a low bank and down into the water (or on to the ledge below); out of the face of a tall one.
        if (F(16) < (wet ? 0.46 : 0.12)) put(grown.root[Math.floor(F(17) * 4)], ...P(0.25 + F(18) * 0.5, drop > 4.5 ? nh + 1.7 + F(24) * 0.8 : h - 0.02, 0.02), 0.85 + F(22) * 0.4, null, { ...lit, high: Math.min(1.2, (Math.min(drop, 2.4) + 0.15) / 1.7) });
        if (drop > 1.3 && F(36) > 0.83) put(grown.shelf[F(37) > 0.78 ? 1 : 0], ...P(0.25 + F(39) * 0.4, nh + 0.6 + F(60) * Math.min(3, drop - 1), -0.05), 0.8 + F(38) * 0.4, null, lit);
      }
    }
  }
  // The peat cutting on the landing: turves laid out in rows to dry on the bare peat (low enough to walk over), and stacked in
  // beehives up on the bank beside it, a turf-spade left standing in one.
  const rows = three(buildTurves);
  for (let k = 0; k < 10; k++) put(rows[k % 3], OX + 49.4 + (k % 2) * 0.3, FLOOR + 0.35, OZ + 166.6 + k * 0.72, (hash3(k, 1, 1, 350) - 0.5) * 0.05 + (k % 4 === 1 ? Math.PI : 0), 1, null, litAt(OX + 49.4, OZ + 166.6 + k * 0.72));
  const stacks = three(buildTurfStack, 2);
  let nStack = 0;
  for (let z = 166; z < 175 && nStack < 4; z += 2) {
    const x = [53, 54].find((c) => !open[z * W + c] && bank[z * W + c] <= 1.5);
    if (x === undefined) continue;
    put(stacks[nStack === 1 ? 1 : 0], OX + x + 0.55, H[z * W + x], OZ + z + 0.5, nStack * 1.1, 1, null, litAt(OX + x, OZ + z));
    nStack++;
  }
  // Rafts of lily leaves on the cavern's water.
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!hall[i] || !wetCell(x, z) || mire[i] || shore[i] < 2 || !raftAt(x, z)) continue;
      const n = noise(x, z, 199);
      if (n < 0.24 || n > 0.87) continue;
      const R = (k) => hash3(x, z, k, 370);
      put(rafts[Math.floor(R(5) * 6)], OX + x + 0.2 + R(1) * 0.6, WATER + 0.01, OZ + z + 0.2 + R(2) * 0.6, R(4) * 6.3, 0.75 + R(3) * 0.5, 'hall');
    }
  }
  flush();

  /* ------------------------------- particles ------------------------------- */
  // Will-o'-wisps drifting and bobbing through the fen and the cavern (a company of them always over the mire and
  // the water round it), fireflies blinking along the reeds at the foot of the banks, small gas motes rising off
  // the water, and bubbles of marsh gas breaking out of the mire.
  const BITS = 372;
  const WISPS = 36;
  const LAIR_WISPS = 20;
  const FLIES = 52;
  const openCells = [];
  const mireCells = [];
  const lairCells = [];
  const edgeCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i] || walk[i]) continue;
    openCells.push(i);
    if (mire[i]) mireCells.push(i);
    if (hall[i] && Math.hypot((i % W) + 0.5 - (V.nest.x - OX), Math.floor(i / W) + 0.5 - (V.nest.z - OZ)) < 17) lairCells.push(i);
    if (!dry[i] && shore[i] > 0 && shore[i] < 2.5) edgeCells.push(i);
  }
  /** What bit k is, all its lives. */
  const kindOf = (k) => (k < WISPS + LAIR_WISPS ? 'wisp' : k < WISPS + LAIR_WISPS + FLIES ? 'fly' : k % 3 === 0 && mireCells.length ? 'bubble' : 'mote');
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e22);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.kind = kindOf(k);
    const cells = s.kind === 'bubble' ? mireCells : s.kind === 'fly' ? edgeCells : k >= WISPS && k < WISPS + LAIR_WISPS ? lairCells : openCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = s.kind === 'wisp' ? WATER + 0.8 + R() * 2.6 : s.kind === 'fly' ? WATER + 0.4 + R() * 2 : WATER + 0.05;
    s.vy = s.kind === 'wisp' || s.kind === 'fly' ? 0 : s.kind === 'bubble' ? 0.6 + R() * 0.8 : 0.15 + R() * 0.35;
    s.max = s.kind === 'wisp' ? 7 + R() * 6 : s.kind === 'fly' ? 5 + R() * 5 : s.kind === 'bubble' ? 0.8 + R() * 0.6 : 3 + R() * 4;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    const wisp = kindOf(k) === 'wisp';
    const fly = kindOf(k) === 'fly';
    col.set(wisp ? (k % 4 === 0 ? [1.0, 0.82, 0.4] : [0.45, 1.0, 0.8]) : fly ? [0.95, 1.0, 0.4] : k % 3 === 0 ? [0.5, 0.9, 0.4] : [0.55, 0.95, 0.85], k * 3);
    size[k] = wisp ? 0.45 + F() * 0.3 : fly ? 0.14 + F() * 0.06 : 0.06 + F() * 0.08;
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
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float core = smoothstep(0.18, 0.0, d); float a = vA * (pow(max(1.0 - d * 2.0, 0.0), 2.0) * 0.7 + core * 0.6); gl_FragColor = vec4((vCol + core * 0.5) * a, a); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 7;
  group.add(bits);

  const minimap = paintFenMap(open, hall, walk, mire);

  return {
    kind: 'quagmaw',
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
    area: 'Saltmarch Hollow',
    areaBanner: ['Falenstine Marches', 'Saltmarch Hollow'],
    hint: `The Drowned Fen — the lair of Quagmaw, the Mire Hydra. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Boglings lie in the reeds along the boardwalk. Quagmaw, the Mire Hydra, waits in the mire. Watch all three heads, and stay out of her spit.',
    /** What stands where: the Boglings along the fen, then Quagmaw in the mire. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'bogling', x, z, delay: 30 })),
      { type: 'quagmaw', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    // What is drawn, except in the great roots and the ledges of the banks. There the drawn ground is low, and the game
    // is told the height of the column or the wall that stands there, so no shot flies through a root or over a bank.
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
    /** True over the black water (for splashes). */
    wetAt(x, z) {
      return wetCell(Math.floor(x - OX), Math.floor(z - OZ));
    },
    /**
     * Drifts the wisps, the motes and the bubbles, and moves the water and the mist. Called every frame while the fen
     * is on screen. `at` is the hunter: the root arch over them steps aside so the follow camera keeps them in view.
     * `game` is given the fen's own light (MOOD) for this frame.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (game?.sky) {
        // The light lifts as the hunter comes out of the narrow fen into the great cavern.
        const lz = at ? at.z - OZ : D;
        const k = Math.max(0, Math.min(1, (hz + V.hall.r + 8 - lz) / 12));
        const e = k * k * (3 - 2 * k);
        for (const f of ['near', 'far', 'hemi', 'sunI']) MOOD[f] = MOOD_FEN[f] + (MOOD_HALL[f] - MOOD_FEN[f]) * e;
        game.sky.denMood = MOOD;
      }
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      if (at && game?.camera) {
        // So does an arch, or a rib of the vault, that stands between the camera and the hunter.
        stepAside(archSight, game.camera.position, at, 3.6);
        for (const v of vaultRibs) v.rib.visible = !v.line.some((p) => nearSight(p, game.camera.position, at, 3.4));
      }
      const T = worldSeconds();
      // The water and the mist move on World 1's clock, so every hunter sees the same swell and the same drift.
      land.time.value = T % 4096;
      const move = (s, dt) => {
        s.age += dt;
        if (s.kind === 'wisp') {
          // A wisp wanders, bobs, and now and then darts.
          s.x += Math.sin(s.age * 0.7 + s.phase) * 0.6 * dt;
          s.z += Math.cos(s.age * 0.5 + s.phase * 2) * 0.6 * dt;
          s.y += Math.sin(s.age * 1.9 + s.phase) * 0.25 * dt;
        } else if (s.kind === 'fly') {
          // A firefly loops about one spot.
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.45 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase * 3) * 0.45 * dt;
          s.y += Math.sin(s.age * 2.3 + s.phase) * 0.3 * dt;
        } else {
          s.x += Math.sin(s.age * 1.5 + s.phase) * 0.15 * dt;
          s.y += s.vy * dt;
          s.z += Math.cos(s.age * 1.3 + s.phase) * 0.15 * dt;
        }
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // (A firefly blinks: lit for a moment, dark for longer.)
        life[k] = s.kind === 'wisp' ? fade * (0.55 + 0.45 * Math.sin(s.age * 3 + s.phase)) : s.kind === 'fly' ? fade * Math.max(0, Math.sin(s.age * 2.6 + s.phase)) ** 4 : s.kind === 'bubble' ? fade * 0.7 : fade * 0.4;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
    /** Tints the water toward fire while Quagmaw's gas burns (0..1). */
    setRage(k) {
      land.rage.value = k;
    },
  };
}

function paintFenMap(open, hall, walk, mire) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = walk[i] ? [120, 96, 66] : mire[i] ? [26, 40, 30] : hall[i] ? [44, 62, 50] : open[i] ? [40, 56, 44] : [30, 24, 18];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(V.wreck.x - OX - 4, V.wreck.z - OZ - 1, 8, 3);
  ctx.fillStyle = '#4af0c4';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------ the outer gate ------------------------------ */

/**
 * The rune gate in the reedy glade of Saltmarch Hollow, the way down into the Drowned Fen. Behind it a sunken mire of
 * black water stands in the grass, ringed with reeds and cattails, lilies on it; two drowned lantern posts lean over it
 * and a broken eel-trap lies at the water's edge.
 */
export function placeFenGate(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'fen-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  const rafts = [1, 2, 3].map((k) => buildLilyRaft(k));
  const put = (parts, p, rot, scale, opts) => {
    world.putAt(parts, p.x, p.z, rot, scale, opts);
    markGateDressing(world, p.x, p.z);
  };
  // The mire: a broad black pool behind the gate, and two smaller ones beside it.
  for (const [back, side, r, seed] of [[10, 0, 4.6, 1], [7.5, -6.5, 2.4, 2], [8, 6.8, 2, 3]]) {
    const p = at(back, side);
    put(buildMirePool(r, 900 + seed), p, seed, 1, { y: world.heightAt(p.x, p.z) + 0.04 });
    // Lilies on the water.
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + seed;
      const q = { x: p.x + Math.cos(a) * r * 0.5, z: p.z + Math.sin(a) * r * 0.5 };
      put(rafts[(k + seed) % 3], q, a, 1.35, { y: world.heightAt(p.x, p.z) + 0.1 });
    }
  }
  // Reeds and cattails in an arc round the back of the glade.
  const clumps = [buildReedClump(5, 1.2), buildReedClump(6), buildReedClump(7, 1.3)];
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i - 5) * 0.3;
    const reach = 6.2 + (i % 3) * 1.4;
    const p = { x: g.x + Math.sin(g.yaw + a) * reach, z: g.z + Math.cos(g.yaw + a) * reach };
    put(clumps[i % 3], p, a * 2.3, 1.4 + (i % 2) * 0.3);
  }
  // Drowned lantern posts leaning over the mire, one each side of the way in.
  const post = buildLanternPost(4);
  for (const s of [-1, 1]) {
    const p = at(4.6, s * 4.6);
    put(post, p, g.yaw + (s > 0 ? Math.PI : 0), 1.15);
    world.circle(p.x, p.z, 0.35);
    world.lightSpots.push({ x: p.x, y: world.heightAt(p.x, p.z) + 3.2, z: p.z, color: 0xffc860 });
  }
  // A broken eel-trap at the water's edge, and a bog-oak stump.
  put(buildEelTrap(3), at(5.2, -2.6), 0.6, 1.2);
  const s0 = at(12.5, 5);
  put(buildStump(1), s0, 1.1, 1.3);
  world.circle(s0.x, s0.z, 0.7);
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: QUAG.wisp });
  // What the fen looks like inside, shown on the way up to it: two black seeps with lilies either side of the
  // path, clear of the way in, and foxfire glowing among the reeds' feet. Flat or ankle-high: nothing stops anyone.
  for (const [back, side, r, seed] of [[-3.4, -5.8, 1.7, 4], [-2.6, 6, 1.5, 5]]) {
    const p = at(back, side);
    const y = world.heightAt(p.x, p.z);
    put(buildMirePool(r, 900 + seed), p, seed, 1, { y: y + 0.04 });
    for (let k = 0; k < 2; k++) {
      const a = k * 2.6 + seed;
      put(rafts[(k + seed) % 3], { x: p.x + Math.cos(a) * r * 0.45, z: p.z + Math.sin(a) * r * 0.45 }, a, 1.1, { y: y + 0.1 });
    }
  }
  const fox = [buildFoxfire(1), buildFoxfire(2), buildFoxfire(3)];
  [[2.4, -4.2], [3.6, 4.4], [-1.2, -4.6], [-0.6, 4.8], [6.4, -3.2], [7, 3.4], [-4.6, -4.2]].forEach(([back, side], k) => put(fox[k % 3], at(back, side), k * 1.9, 1.1 + (k % 2) * 0.2));
}
