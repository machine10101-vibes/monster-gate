import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { markGateDressing } from './gateClearing.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { GRIMTHRESH_DEN as V } from '../data/grimthreshDen.js';
import { LOFT_REACH, SHAFTS, laySheafFloor, sheafDeck, sheafLoftDist } from './sheafFloor.js';
import { buildGallery, buildLining, buildLoftFrame, buildOutriggers, buildStrings, lampGlow, lamplitMaterial, sheafWallLines, sheafYard } from './sheafWalls.js';
import {
  buildAltar, buildBaleStack, buildBarnRuin, buildBrokenCart, buildCandles, buildCornClump, buildCrowPerch, buildEffigyPit, buildFallenJoist, buildGourds, buildLanternPost,
  buildPost, buildSacks, buildScarecrow, buildStook, buildStubble, buildTimberArch, buildTitheCart, buildToolRack,
} from './sheafProps.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;

/**
 * The cellars' own light, the same at every hour: they are indoors, lit by lanterns and candles, so the way, the
 * hunter and the Strawlings read as well at midnight as at noon. Warm lamplight from above, the brown of the earth
 * thrown back from below, and a dark warm haze far off. Handed to the sky each frame the cellars are on screen.
 */
const MOOD = { fog: 0x1d130b, bg: 0x0e0906, near: 22, far: 84, sky: 0xffd9a6, ground: 0x6b4c2c, hemi: 0.78, sun: 0xffc98e, sunI: 0.5 };

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The cellars' floor plan: open ground (the way down, its threshing floors, the harvest hall and the entry hall),
 * with the charred posts standing in the hall and the effigy pit before the altar left closed. Pure, so tests can
 * check it.
 */
export function planGrimthreshDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const floor = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const px = V.pit.x - OX;
  const pz = V.pit.z - OZ;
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
      for (const [fx, fz, fr] of V.hollows) {
        const d = Math.hypot(cx - fx, cz - fz);
        if (d < fr + n * 0.9) isOpen = true;
        if (d < fr - 2.2) floor[i] = 1;
      }
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [qx, qz, qr] of V.posts) if (Math.hypot(cx - qx, cz - qz) < qr) isOpen = false;
      if (Math.hypot(cx - px, cz - pz) < V.pit.r) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        hall[i] = 0;
        floor[i] = 0;
      }
    }
  }
  return { open, hall, floor };
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Last Sheaf. A map of its own, far from the overworld: a way down through the cellars and the granary under the
 * burned tithe barn, walled in dead corn and stacked bales under charred granary frames, lit by harvest candles and
 * the ember-glow of burned timber, with Strawlings standing on its threshing floors. It opens into the harvest hall,
 * its roof held up on charred posts and pierced by shafts of dusk light where the barn floor burned through.
 * Grimthresh, the Wicker Harvester, stands there before the harvest altar and the pit where the wicker man burned.
 */
export function buildGrimthreshDen(world) {
  const { open, hall, floor } = planGrimthreshDen();
  const H = new Float32Array(W * D);
  /** The ground as it is drawn: H, but for the pit and the posts' feet (see below). */
  const Hdraw = new Float32Array(W * D);
  const sunk = new Uint8Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 192);
      const patch = vnoise(x * 0.17, z * 0.17, 193) * 0.7 + vnoise(x * 0.5, z * 0.5, 194) * 0.3;
      let h = FLOOR + n * 0.06;
      // Beaten earth under the laid floor (see paintFloor): one dark tile, so nothing patchy shows at its edges.
      let tile = TILE.DIRT;
      let r = 0.5 + patch * 0.08;
      let g = 0.4 + patch * 0.06;
      let b = 0.3;
      // The pit and the feet of the hall's posts are closed ground and stay so (heightAt and walkable say what
      // they always said), but they are drawn at floor level, so the effigy pit is a pit and a post is a post.
      const atPost = V.posts.some(([qx, qz, qr]) => Math.hypot(x + 0.5 - qx, z + 0.5 - qz) < qr);
      const atPit = Math.hypot(x + 0.5 - (V.pit.x - OX), z + 0.5 - (V.pit.z - OZ)) < V.pit.r;
      if (!open[i] && (atPost || atPit)) sunk[i] = 1;
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.09, z * 0.07, 195) * 0.8 + vnoise(x * 0.3, z * 0.3, 196) * 0.2;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 197) * 1.4;
        // Round the hall the cellar walls climb in old stone footings to the barn floor.
        let footing = false;
        if (cd < V.hall.r) {
          h = 12 + n * 1.2;
          footing = true;
        } else if (z < hz + V.hall.r + 6 && beyond < 14) {
          h = (beyond < 2 ? 8 : beyond < 5 ? 11 : 14) + vnoise(x * 0.3, z * 0.3, 198) * 1.2;
          footing = beyond < 5;
        }
        // Smoke-stained earth in broad bands, darker behind the hall's footings: warm and dim, never speckled grey.
        // (Basalt, because its sides are basalt too: bare earth shows grey stone below its top yard.)
        tile = TILE.BASALT;
        const soot = (footing ? 0.8 : 0.9) + strata * 0.25;
        r = 1.0 * soot;
        g = 0.82 * soot;
        b = 0.7 * soot;
      }
      H[i] = h;
      Hdraw[i] = sunk[i] ? FLOOR + n * 0.06 : h;
      if (sunk[i]) {
        tile = TILE.DIRT;
        r = 0.5;
        g = 0.4;
        b = 0.3;
      }
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  // The ground drawn at floor level: the open ground, and the pit and the posts' feet (boarded like the hall).
  const ground = open.map((v, i) => (v || sunk[i] ? 1 : 0));
  /** How far each wall cell is from the open ground: the loft is dressed that far back. */
  const loft = sheafLoftDist(ground);
  const deck = sheafDeck(H, loft);
  // Under the loft the earth is drawn low, so the lining and the decks can follow a line of their own.
  for (let i = 0; i < W * D; i++) if (loft[i] && loft[i] < LOFT_REACH) Hdraw[i] = FLOOR - 0.5;
  const data = { H: Hdraw, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'grimthresh-den';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;

  /** One prop on its own, for the few that are named or switched on and off. */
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
  // Everything else is drawn instanced: one draw for every copy of a prop in a stretch of the den (four stretches
  // from the hall to the gate, so the ones far behind the hunter are culled together).
  const batches = new Map();
  const UP = new THREE.Vector3(0, 1, 0);
  const put = (parts, x, y, z, rot = 0, scale = 1) => {
    const stretch = Math.max(0, Math.min(3, Math.floor((z - OZ) / 45)));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, rot), new THREE.Vector3(scale, scale, scale));
    for (const p of parts) {
      if (!p.geo) continue;
      const key = `${p.geo.uuid}:${stretch}`;
      if (!batches.has(key)) batches.set(key, { part: p, at: [] });
      batches.get(key).at.push(m);
    }
  };

  const lights = [];
  /** Where candlelight falls: painted into the floor as warm pools and hung in the air as soft halos. */
  const pools = [];
  const lamp = (x, y, z, color, r = 6.5, k = 0.8, light = true, halo = true) => {
    pools.push({ x, y, z, color, r, k, floor: !halo });
    if (light) lights.push({ x, y, z, color });
  };
  /** What is built where it stands, merged into one mesh for each stretch of the den. */
  const yard = sheafYard();
  /** Strings of harvest lanterns: from a to b (where each is tied), how deep it sags, a lantern every `step`. */
  const strings = [];

  /* ------------------------------ granary frames ------------------------------ */
  // A charred granary frame spans the way down every dozen strides or so, set square across it (spaced out so the
  // follow camera is seldom behind one; the one over the hunter steps aside, see update). A lantern hangs from each.
  const arches = [buildTimberArch(1), buildTimberArch(2)];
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
      g.name = 'grimthresh-granary-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
      // The posts stand just inside the walls of the way.
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.2, OZ + lz + nz * sd * 5.2, 0.6);
      lamp(OX + lx, FLOOR + 5.5, OZ + lz, 0xffa040, 7, 0.75);
      archN++;
    }
  }

  /* --------------------------- dead corn, bales and candles --------------------------- */
  // Dead corn stands higher than a man along the walls of the way; against them the harvest is stacked (bales, the
  // tithe carts, grain sacks, tool racks), and harvest candles, carved gourds and lantern posts burn among it.
  const corn = [1, 2, 3, 4].map((s) => buildCornClump(s));
  const bales = [buildBaleStack(1), buildBaleStack(2), buildBaleStack(3)];
  const carts = [buildTitheCart(1), buildTitheCart(2)];
  const sacks = [buildSacks(1), buildSacks(2), buildSacks(3)];
  const racks = [buildToolRack(1)];
  const gourds = [buildGourds(1), buildGourds(2), buildGourds(3)];
  const posts1 = [buildLanternPost(1), buildLanternPost(2)];
  const stooks = [buildStook(1), buildStook(2)];
  const candles = [buildCandles(1), buildCandles(2), buildCandles(3)];
  /** Which way is out into the open from a cell by the wall (so a prop there faces the hunter). */
  const outward = (x, z) => {
    let dx = 0;
    let dz = 0;
    for (let b = -2; b <= 2; b++)
      for (let a2 = -2; a2 <= 2; a2++)
        if (x + a2 >= 0 && z + b >= 0 && x + a2 < W && z + b < D && open[(z + b) * W + x + a2]) {
          dx += a2;
          dz += b;
        }
    return Math.atan2(dx, dz);
  };
  // What stands at each stack against the wall, in turn. Every one fills the same ground a bale stack did.
  const STACKS = [bales[0], carts[0], sacks[0], bales[1], racks[0], bales[2], sacks[1], carts[1], bales[0], sacks[2]];
  let cornN = 0;
  let baleN = 0;
  let candleN = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 199);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (entryHall(x, z) && z > D - 8) continue;
      if (n < 0.05 && baleN < 26) {
        const what = STACKS[baleN % STACKS.length];
        // Bales lie as they fell; carts, sacks and racks are set with their backs to the wall.
        put(what, wx, sample(wx, wz), wz, bales.includes(what) ? n * 90 + x : carts.includes(what) ? outward(x, z) + Math.PI / 2 + (n * 40 - 1) * 0.3 : outward(x, z), 1);
        if (carts.includes(what)) lamp(wx, FLOOR + 2.2, wz, 0xffb050, 5, 0.6, false);
        world.circle(wx, wz, 1.3);
        baleN++;
      } else if (n > 0.93 && candleN < 30) {
        // Candles on a crate, a heap of carved gourds or a lantern post, in turn: every one a light.
        const kind = candleN % 3;
        if (kind === 0) put(candles[candleN % 3], wx, sample(wx, wz), wz, n * 60, 1);
        else if (kind === 1) put(gourds[(candleN >> 1) % 3], wx, sample(wx, wz), wz, outward(x, z), 1);
        else put(posts1[(candleN >> 1) % 2], wx, sample(wx, wz), wz, outward(x, z) - Math.PI / 2, 1);
        lamp(wx, FLOOR + (kind === 2 ? 4 : 1.4), wz, kind === 1 ? 0xff8a2a : 0xffb050, kind === 2 ? 7 : 5, kind === 2 ? 0.8 : 0.65, candleN % 2 === 0 || kind === 2);
        candleN++;
      } else if (n < 0.5 && cornN < 170 && (x + z) % 2 === 0 && !(sunk[i - 1] || sunk[i + 1] || sunk[i - W] || sunk[i + W])) {
        // Mostly corn; now and then a stook of sheaves or a few sacks stood among it.
        const pick2 = cornN % 9;
        if (pick2 === 4) put(stooks[cornN % 2], wx, sample(wx, wz), wz, n * 70, 0.9);
        else if (pick2 === 7) put(sacks[cornN % 3], wx, sample(wx, wz), wz, outward(x, z), 0.8);
        else put(corn[cornN % 4], wx, sample(wx, wz) - 0.1, wz, n * 70, 0.95 + (cornN % 3) * 0.12);
        cornN++;
      }
    }
  }
  // The threshing floors: a round of boards in each (painted into the floor), stooks round the edge and a crow perch.
  const perches = [buildCrowPerch(1), buildCrowPerch(2)];
  const perchSight = [];
  V.hollows.forEach(([px, pz, pr], h) => {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + px * 0.2 + 0.6;
      const lx = Math.floor(px + Math.cos(a) * (pr - 1.6));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 1.6));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k === 1) {
        const y = sample(x, z);
        const g = add(perches[h % 2], x, y, z, a, 1);
        perchSight.push({ g, line: [[x, y + 5, z], [x, y + 7.8, z], [x, y + 9.6, z]] });
      } else if (k === 3) {
        put(candles[h % 3], x, sample(x, z), z, a, 1.2);
        lamp(x, FLOOR + 1.6, z, 0xffb050, 5, 0.65, false);
      } else put(stooks[k % 2], x, sample(x, z), z, a, 1);
      world.circle(x, z, 0.7);
    }
    lamp(OX + px, FLOOR + 3, OZ + pz, 0xffc070, 9, 0.5);
  });

  /* ------------------------------ the harvest hall ------------------------------ */
  // Broken joists leaning down out of the rim, where the barn floor burned through and fell in.
  const joists = [buildFallenJoist(1), buildFallenJoist(2)];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.2;
    // Not across the mouth of the way in (south), nor over the altar (north).
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(s - Math.PI / 2) < 0.5 || Math.abs(s + Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    const g = add(joists[k % 2], x, FLOOR + 3, z, 0, 1);
    g.rotation.y = -a + Math.PI;
    g.name = 'grimthresh-joist';
  }
  // The charred posts that hold the floor up, a lantern on each.
  const posts = [buildPost(1), buildPost(2)];
  V.posts.forEach(([lx, lz, pr], k) => {
    const g = add(posts[k % 2], OX + lx, FLOOR - 0.2, OZ + lz, k * 0.4, 1);
    g.name = 'grimthresh-post';
    world.circle(OX + lx, OZ + lz, pr + 0.4);
    put(candles[k % 3], OX + lx + pr + 1, FLOOR, OZ + lz + 1, k, 1.3);
    lamp(OX + lx + Math.sin(k * 0.4) * 1.9, FLOOR + 4.2, OZ + lz + Math.cos(k * 0.4) * 1.9, 0xff9a3a, 9, 0.85);
  });
  // The tithe round the hall's rim, between the joists: carts, bales, sacks, racks of tools and stooks.
  const RIM = [carts[0], bales[1], sacks[0], stooks[0], racks[0], bales[2], sacks[1], carts[1], bales[0], stooks[1], sacks[2], bales[1], racks[0], carts[0]];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.11;
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(s - Math.PI / 2) < 0.4 || Math.abs(s + Math.PI / 2) < 0.5) continue;
    const rr = V.hall.r - 2.6;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    const what = RIM[k];
    // Facing the middle of the hall; a cart stands side on.
    put(what, x, FLOOR, z, bales.includes(what) || stooks.includes(what) ? -a + Math.PI / 2 : carts.includes(what) ? -a + Math.PI : -a - Math.PI / 2, 1);
    if (carts.includes(what)) lamp(x, FLOOR + 2.2, z, 0xffb050, 6, 0.7, false);
    world.circle(x, z, 1.2);
    // Carved gourds grin out of the dark between the stacks.
    const a2 = a + Math.PI / 14;
    const gx = V.hall.x + Math.cos(a2) * (rr + 0.8);
    const gz = V.hall.z + Math.sin(a2) * (rr + 0.8);
    if (k % 2 === 0 && cellOpen(Math.floor(gx - OX), Math.floor(gz - OZ))) {
      put(gourds[k % 3], gx, FLOOR, gz, -a2 - Math.PI / 2, 1.15);
      lamp(gx, FLOOR + 1.2, gz, 0xff8a2a, 4.5, 0.6, false);
    }
  }

  /* ------------------------------- altar and pit ------------------------------- */
  // It stands against the far wall, clear of it: the wall's planks and posts stay behind the wheel.
  const altar = add(buildAltar(), V.altar.x, FLOOR + 0.02, V.altar.z + 0.2, 0, 1);
  altar.name = 'grimthresh-altar';
  for (let dx = -6; dx <= 6; dx += 2) world.circle(V.altar.x + dx, V.altar.z - 0.5, 1.6);
  lamp(V.altar.x, FLOOR + 5, V.altar.z + 3, 0xff8a2a, 11, 0.9);
  lamp(V.altar.x - 6, FLOOR + 3, V.altar.z + 2, 0xffc060, 7, 0.6);
  lamp(V.altar.x + 6, FLOOR + 3, V.altar.z + 2, 0xffc060, 7, 0.6);
  const pit = add(buildEffigyPit(V.pit.r), V.pit.x, FLOOR - 0.05, V.pit.z, 0.3, 1);
  pit.name = 'grimthresh-effigy-pit';
  lamp(V.pit.x, FLOOR + 1.6, V.pit.z, 0xff5a1a, 10, 1);
  // A last warmth in the sun-wheel where Grimthresh stands, so the middle of the hall is never black.
  pools.push({ x: V.nest.x, y: FLOOR + 0.5, z: V.nest.z, color: 0xffa050, r: 13, k: 0.45, floor: true });

  /* ------------------------------ the hall's gallery ------------------------------ */
  // Round the far half of the hall, either side of the wheel, the barn's loft gallery still hangs on the wall: a
  // boarded walk on joists and braces behind a rail, a lantern under every joist, tithe banners and drying sheaves
  // hung from it. The lanterns light the wall and the floor's rim.
  const GALLERY_Y = FLOOR + 6.3;
  const gallery = [];
  {
    const N = 16;
    const a0 = Math.PI + 0.3;
    const a1 = Math.PI * 2 - 0.3;
    const rim = (a, r) => [V.hall.x + Math.cos(a) * r, V.hall.z + (Math.sin(a) * r) / 1.05];
    const R0 = V.hall.r - 0.55;
    for (let k = 0; k < N; k++) {
      const aA = a0 + ((a1 - a0) * k) / N;
      const aB = a0 + ((a1 - a0) * (k + 1)) / N;
      if (Math.abs((aA + aB) / 2 - Math.PI * 1.5) < 0.26) continue;
      gallery.push({ k, A: [rim(aA, R0 + 0.3), rim(aA, R0 - 0.8), rim(aA, R0 - 1.7)], B: [rim(aB, R0 + 0.3), rim(aB, R0 - 0.8), rim(aB, R0 - 1.7)] });
      const [lx, lz] = rim(aA, R0 - 1.9);
      lamp(lx, GALLERY_Y - 1.1, lz, 0xffa848, 7, 0.7, false, false);
    }
  }
  buildGallery(yard, gallery, GALLERY_Y, [V.hall.x, V.hall.z]);

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'grimthresh-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lamp(gateX, FLOOR + 2.5, gateZ - 4, 0xffd8a0, 7, 0.6);

  /* ------------------------------ shafts of light ------------------------------ */
  // Dusk light falls in through the holes the fire burned in the barn floor overhead.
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
        float ray = 0.55 + 0.45 * sin(vUv.x * 30.0 + sin(uTime * 0.3 + vUv.x * 9.0) * 2.0);
        float a = smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y * 0.4) * ray * 0.1;
        gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * a, a);
      }`,
  });
  const shafts = [];
  for (const [dx, dz, r0, r1] of SHAFTS) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 24, 20, 1, true), shaftMat);
    shaft.position.set(V.hall.x + dx, FLOOR + 12, V.hall.z + dz);
    shaft.rotation.z = 0.1;
    shaft.name = 'grimthresh-light-shaft';
    shaft.renderOrder = 5;
    group.add(shaft);
    shafts.push(shaft);
    lights.push({ x: V.hall.x + dx, y: FLOOR + 6, z: V.hall.z + dz, color: 0xffc890 });
    // The dusk it lets in lies on the boards as a pale pool (at night, when the hall is at its darkest, too).
    pools.push({ x: V.hall.x + dx + 1.2, y: FLOOR + 0.5, z: V.hall.z + dz, color: 0xffc890, r: r1 * 2.2, k: 0.5, floor: true });
  }

  /* ------------------------------ the loft over the walls ------------------------------ */
  // The cellar walls end under the barn's loft, and the game's camera looks down on it. What stands on it is here:
  // strings of harvest lanterns slung across the way from wall to wall, tie beams run out over the edge, king-post
  // trusses further back, crows, and the stored harvest (stooks, sacks and bales) along the walls' tops.
  /** The wall top to hang a string from, walking out from (lx, lz) along (nx, nz), or null if the way is too wide. */
  const stringEnd = (lx, lz, nx, nz, reach = 12) => {
    for (let t = 1.5; t < reach; t += 0.25) {
      const qx = Math.floor(lx + nx * t);
      const qz = Math.floor(lz + nz * t);
      if (qx < 0 || qz < 0 || qx >= W || qz >= D) return null;
      if (ground[qz * W + qx]) continue;
      const ex = OX + lx + nx * (t + 0.5);
      const ez = OZ + lz + nz * (t + 0.5);
      const q = Math.floor(ez - OZ) * W + Math.floor(ex - OX);
      return [ex, deck[q] ?? sample(ex, ez), ez];
    }
    return null;
  };
  // One string between every two granary frames down the way.
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 12; s < len - 1; s += 14) {
      const lx = ax + (bx - ax) * (s / len);
      const lz = az + (bz - az) * (s / len);
      if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
      const along = Math.atan2(bx - ax, bz - az);
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      const a = stringEnd(lx, lz, nx, nz);
      const b = stringEnd(lx, lz, -nx, -nz);
      if (!a || !b) continue;
      strings.push({ a, b, sag: 1.0, step: 1.2 });
      lamp(OX + lx, FLOOR + 4.6, OZ + lz, 0xffb458, 8, 0.75, true, false);
    }
  }
  // Two strings crossed over each threshing floor.
  V.hollows.forEach(([px, pz], h) => {
    for (const turn of [0.5, 0.5 + Math.PI / 2]) {
      const ang = turn + h * 0.7;
      const a = stringEnd(px, pz, Math.cos(ang), Math.sin(ang), 16);
      const b = stringEnd(px, pz, -Math.cos(ang), -Math.sin(ang), 16);
      if (a && b) strings.push({ a, b, sag: 1.6, step: 1.5 });
    }
  });
  buildStrings(yard, strings);
  buildLoftFrame(yard, { loft, deck });
  buildOutriggers(yard, { ground, loft, deck });
  // The stored harvest along the walls' tops, one cell back from the edge.
  let storeN = 0;
  for (let z = 3; z < D - 3; z++)
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (loft[i] !== 2 || hash3(x, 6, z, 999) > 0.07 || (x * 3 + z) % 3) continue;
      let lo = Infinity;
      let hi = 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const q = (z + dz) * W + x + dx;
          if (ground[q]) continue;
          lo = Math.min(lo, deck[q]);
          hi = Math.max(hi, deck[q]);
        }
      if (hi - lo > 0.6) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      const pick = storeN % 5;
      if (pick === 0 || pick === 3) put(stooks[storeN % 2], wx, hi - 0.05, wz, storeN * 1.3, 0.8);
      else if (pick === 1) put(sacks[storeN % 3], wx, hi - 0.05, wz, outward(x, z), 0.8);
      else if (pick === 2) put(bales[storeN % 3], wx, hi - 0.05, wz, storeN * 0.9, 0.62);
      else put(gourds[storeN % 3], wx, hi - 0.05, wz, outward(x, z), 0.9);
      storeN++;
    }

  /* ------------------------------ instanced props ------------------------------ */
  const lamplit = lamplitMaterial();
  const spot = new THREE.Vector3();
  for (const { part, at } of batches.values()) {
    let geo = part.geo;
    if (part.kind !== 'glow') {
      // The same buffers, with each copy's share of the lamplight alongside.
      geo = new THREE.BufferGeometry();
      geo.setIndex(part.geo.index);
      for (const name of Object.keys(part.geo.attributes)) geo.setAttribute(name, part.geo.attributes[name]);
      geo.boundingBox = part.geo.boundingBox;
      geo.boundingSphere = part.geo.boundingSphere;
      geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(at.map((m) => {
        spot.setFromMatrixPosition(m);
        return lampGlow(pools, spot.x, spot.y + 1.2, spot.z) * 0.8;
      })), 1));
    }
    const mesh = new THREE.InstancedMesh(geo, part.kind === 'glow' ? world.mats.glow : lamplit, at.length);
    at.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    mesh.name = 'grimthresh-props';
    group.add(mesh);
  }

  /* ------------------------------ walls and floor ------------------------------ */
  const { loops, corner } = sheafWallLines(ground);
  buildLining(yard, {
    loops,
    high: (e) => (e.back < 0 ? FLOOR + WALL + 1.5 : deck[e.back]),
    grand: (e) => hall[e.cell] === 1 || entryHall(e.cell % W, Math.floor(e.cell / W)),
  });
  for (const geo of yard.finish(pools)) {
    const mesh = new THREE.Mesh(geo, lamplit);
    mesh.name = 'grimthresh-walls';
    group.add(mesh);
  }
  const laid = laySheafFloor({ ground, loft, deck, corner, runs: loops.flat(), pools });
  group.add(laid.mesh);

  // Halos: a soft glow in the dusty air round every lantern and candle. One draw; no lights.
  const haloGeo = new THREE.BufferGeometry();
  const glows = pools.filter((q) => !q.floor);
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(glows.flatMap((q) => [q.x, q.y, q.z]), 3));
  haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(glows.flatMap((q) => new THREE.Color(q.color).toArray()), 3));
  haloGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(glows.map((q) => q.r * 0.42), 1));
  haloGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(glows.map((q, k) => hash3(k, 7, 1, 931) * 6.283), 1));
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uScale: { value: 600 }, uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aPhase; uniform float uScale; uniform float uTime;
      varying vec3 vCol; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * uScale / -mv.z, 220.0);
        vCol = color;
        vA = (0.86 + 0.14 * sin(uTime * 6.0 + aPhase) * sin(uTime * 2.3 + aPhase * 2.0)) * smoothstep(70.0, 40.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float a = (1.0 - d) * (1.0 - d) * 0.22 * vA; gl_FragColor = vec4(vCol * a, a); }`,
  });
  const halos = new THREE.Points(haloGeo, haloMat);
  halos.frustumCulled = false;
  halos.renderOrder = 4;
  halos.name = 'grimthresh-halos';
  group.add(halos);

  /* ------------------------------- particles ------------------------------- */
  // Chaff and dust drifting in the air down the way, and embers rising from the pit and floating up the shafts.
  const BITS = 300;
  const openCells = [];
  const hallCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (hall[i] && Math.hypot((i % W) + 0.5 - hx, Math.floor(i / W) + 0.5 - hz) < 16) hallCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e25);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.ember = k % 3 === 0;
    if (s.ember && k % 2 === 0) {
      // From the pit.
      s.x = V.pit.x + (R() - 0.5) * V.pit.r * 1.6;
      s.z = V.pit.z + (R() - 0.5) * V.pit.r * 1.6;
      s.y = FLOOR + 0.3;
    } else {
      const cells = s.ember ? hallCells : openCells;
      const i = cells[Math.floor(R() * cells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = s.ember ? FLOOR + 0.5 + R() * 6 : FLOOR + 0.4 + R() * 4;
    }
    s.vy = s.ember ? 0.6 + R() * 1.1 : (R() - 0.5) * 0.3;
    s.max = s.ember ? 3 + R() * 4 : 4 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 3 === 0 ? [1.0, 0.5, 0.15] : k % 3 === 1 ? [1.0, 0.84, 0.46] : [0.9, 0.74, 0.44], k * 3);
    size[k] = k % 3 === 0 ? 0.07 + F() * 0.07 : 0.08 + F() * 0.1;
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
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);

  const minimap = paintSheafMap(open, hall, floor);

  return {
    kind: 'grimthresh',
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
    area: 'Hollin Fields',
    areaBanner: ['Falenstine Marches', 'Hollin Fields'],
    hint: `The Last Sheaf — the lair of Grimthresh, the Wicker Harvester, under the burned tithe barn. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Strawlings stand on the threshing floors. Grimthresh, the Wicker Harvester, waits in the harvest hall. Mind his scythe: it reaps all the way round.',
    /** What stands where: the Strawlings down the way, then Grimthresh in the harvest hall. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'strawling', x, z, delay: 30 })),
      { type: 'grimthresh', x: V.nest.x, z: V.nest.z, delay: 120 },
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
    /**
     * Drifts the chaff and the embers. Called every frame while the cellars are on screen. `at` is the hunter: the
     * granary frame over them (and the next one back, where the follow camera looks down through it) steps aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (game?.sky) game.sky.denMood = MOOD;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      if (at && game?.camera) {
        for (const { g } of perchSight) g.visible = true;
        stepAside(perchSight, game.camera.position, at, 2.4);
        // And one that stands between the camera and the hunter further off.
        stepAside(archSight, game.camera.position, at, 3.6);
      }
      shaftMat.uniforms.uTime.value += dt;
      const T = worldSeconds();
      // The candlelight wavers on World 1's clock, the same for everyone.
      haloMat.uniforms.uTime.value = T % 3600;
      laid.flicker.value = 0.93 + 0.07 * Math.sin((T % 3600) * 5.3) * Math.sin((T % 3600) * 1.7);
      const move = (s, dt) => {
        s.age += dt;
        const wob = s.ember ? 0.4 : 0.5;
        s.x += Math.sin(s.age * 1.5 + s.phase) * wob * dt;
        s.y += (s.vy + (s.ember ? 0 : Math.sin(s.age * 1.9 + s.phase) * 0.2)) * dt;
        s.z += Math.cos(s.age * 1.2 + s.phase) * wob * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // Embers flicker; chaff just glints as it turns.
        life[k] = s.ember ? fade * (0.5 + 0.5 * Math.max(0, Math.sin(s.age * 9 + s.phase * 3))) : fade * 0.4;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintSheafMap(open, hall, floor) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = floor[i] ? [176, 140, 80] : hall[i] ? [150, 122, 70] : open[i] ? [122, 100, 62] : [36, 28, 20];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#ff6a1a';
  ctx.fillRect(V.altar.x - OX - 4, V.altar.z - OZ - 1, 8, 3);
  ctx.fillStyle = '#ff3a10';
  ctx.fillRect(V.pit.x - OX - 2, V.pit.z - OZ - 2, 4, 4);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------- the gate in Hollin Fields ------------------------------- */

/**
 * The rune gate in Hollin Fields: it stands in the doorway of the old tithe barn north of the Farm Road, between
 * Hollin Farm and Marrow Farm, facing the lane up from the road. The barn's frame and half its thatch still stand,
 * a lantern either side of the door and a light in the loft; the reaped field runs up to it in rows of stubble and
 * cut sheaves either side of the lane. Burned bales lie in the yard, a scarecrow stands at the field's edge with a
 * crow on its hat, and a tithe cart lies tipped on its tail in the burned bay.
 */
export function placeTitheBarn(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'sheaf-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  // The barn, round and behind the gate; the gate is its doorway. It is the gate's own dressing.
  const barn = at(0, 0);
  world.putAt(buildBarnRuin(), barn.x, barn.z, g.yaw, 1);
  markGateDressing(world, barn.x, barn.z);
  // Its walls: the front wall either side of the door, the sides and the back.
  for (let s = 4.6; s <= 7.6; s += 1) for (const sd of [-1, 1]) {
    const p = at(0.4, sd * s);
    world.circle(p.x, p.z, 0.55);
  }
  for (let b = 0.4; b <= 12; b += 1) for (const sd of [-1, 1]) {
    const p = at(b, sd * 7.6);
    world.circle(p.x, p.z, 0.55);
  }
  for (let s = -7.6; s <= 7.6; s += 1) {
    const p = at(12.5, s);
    world.circle(p.x, p.z, 0.55);
  }
  // The cart, inside the walls (nothing walks there) in the bay the fire opened, on the barn's own floor.
  const cart = at(8.4, 4.4);
  world.putAt(buildBrokenCart(), cart.x, cart.z, g.yaw, 1, { y: world.heightAt(barn.x, barn.z) });
  // Out in the yard: an overturned stack of bales by the wall, a stook, and the scarecrow at the field's edge.
  const bale = at(-1.5, 10.5);
  world.putAt(buildBaleStack(4), bale.x, bale.z, g.yaw + 0.3, 1);
  world.circle(bale.x, bale.z, 1.4);
  // Tithe sacks left against the bales, and gourds at the scarecrow's foot (small things, inside what already blocks).
  const sack = at(-1.9, 9.2);
  world.putAt(buildSacks(2), sack.x, sack.z, g.yaw + 2.6, 0.9);
  const stook = at(-4, -10);
  world.putAt(buildStook(3), stook.x, stook.z, g.yaw, 1.1);
  world.circle(stook.x, stook.z, 0.7);
  const crow = at(-7, 11);
  world.putAt(buildScarecrow(), crow.x, crow.z, g.yaw - 0.5, 1.15);
  world.circle(crow.x, crow.z, 0.4);
  const gourd = at(-7.5, 10.2);
  world.putAt(buildGourds(2), gourd.x, gourd.z, g.yaw + 0.4, 0.9);
  // The reaped field: stubble in rows either side of the lane, running up to the barn. Nothing in it blocks: it is
  // shin-high, and it keeps off the gate's clear ground and the lane.
  const stubble = [0, 1, 2, 3, 4, 5].map((k) => buildStubble(k));
  for (let row = 0; row < 4; row++)
    for (const side of [-9.2, -5.6, 5.6, 9.2]) {
      const k = row * 4 + (side > 0 ? 2 : 0) + (Math.abs(side) > 6 ? 1 : 0);
      const p = at(-3.4 - row * 3.6 + (hash3(k, 1, 1, 987) - 0.5) * 0.5, side + (hash3(k, 2, 1, 987) - 0.5) * 0.5);
      world.putAt(stubble[(k * 5 + row) % 6], p.x, p.z, g.yaw + (k % 2) * Math.PI, 1);
    }
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: 0xff8a3a });
  const inside = at(4, 0);
  world.lightSpots.push({ x: inside.x, y: world.heightAt(inside.x, inside.z) + 1.2, z: inside.z, color: 0xff5a1a });
}
