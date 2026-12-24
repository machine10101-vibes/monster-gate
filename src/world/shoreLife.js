import { hash2, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_Y, WATER_SURFACE, ZONE } from './terrain.js';
import { GRID } from './tiles.js';

/**
 * Life at the water's edge, across Noreldin.
 *
 * Oakhollow's ponds had reeds and lily pads; everywhere else a pond or a brook was a blue shape cut into bare
 * grass, and a beach was a strip of clean sand from one end of the continent to the other. Here every shore gets
 * what belongs on it: stands of cattail and reed along fresh water, stones at the waterline, lily pads on the
 * still shallows; and on the sea's beaches a tide line of wrack, shells and starfish above it, and now and then
 * a bleached limb of driftwood.
 *
 * All of it is cover (nothing here stops a step) and all of it hangs on the place alone, so every hunter sees the
 * same shore.
 */

const N = GRID * W;
/** Noreldin's grid begins four tiles west and five north of Oakhollow. */
const OX = -4 * W;
const OZ = -5 * W;
/** A stretch of water counts as open sea when it is wider than this everywhere between it and the ocean. */
const OPEN = 7;
/** How far up a beach the tide's leavings lie. */
const STRAND = 5;

const NO_SHORE = new Set([ZONE.TOWN, ZONE.FARM, ZONE.GATE, ZONE.MINE]);
const SANDY = new Set([TILE.SAND, TILE.GRAVEL]);
const FROZEN = new Set([TILE.SNOW, TILE.ICE, TILE.FROST_GRASS]);
const BURNT = new Set([TILE.ASH, TILE.BASALT, TILE.CINDER, TILE.LAVA, TILE.OBSIDIAN]);
const GREEN = new Set([TILE.GRASS, TILE.FLOWER_GRASS, TILE.DIRT]);

/**
 * Noreldin's water, read off the lands' plans: which cells are wet, which of the wet ones are the sea, and how far
 * each cell is from the nearest shore.
 *   wet[i]   1 fresh water, 2 the sea, 0 dry ground
 *   far[i]   for a dry cell, steps to the nearest water; for a wet one, steps to the nearest dry ground (capped)
 *   sea[i]   for a dry cell, 1 when that nearest water is the sea
 */
export function readShores(lands) {
  const wet = new Uint8Array(N * N).fill(2);
  const landAt = new Int16Array(N * N).fill(-1);
  const list = [];
  for (const land of lands) {
    const d = land.data;
    if (!d?.H || !d.top || d.H.length !== W * W) continue;
    const gx0 = land.x0 - OX;
    const gz0 = land.z0 - OZ;
    if (gx0 < 0 || gz0 < 0 || gx0 + W > N || gz0 + W > N) continue;
    const n = list.push(land) - 1;
    for (let z = 0; z < W; z++)
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const g = (gz0 + z) * N + gx0 + x;
        landAt[g] = n;
        // Lava lies low too, and is no water; nor is the bed of a pit or a den held dry.
        wet[g] = d.H[i] < WATER_Y && d.top[i] !== TILE.LAVA && d.zone[i] !== ZONE.MINE && !d.dry?.[i] ? 1 : 0;
      }
  }
  // Steps from every cell to the nearest cell of the other kind (wet to dry, dry to wet), out to a cap.
  const CAP = OPEN + 2;
  const far = new Uint8Array(N * N).fill(CAP);
  const sea = new Uint8Array(N * N);
  let ring = [];
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const g = z * N + x;
      const w = wet[g] > 0;
      if ((x > 0 && wet[g - 1] > 0 !== w) || (x < N - 1 && wet[g + 1] > 0 !== w) || (z > 0 && wet[g - N] > 0 !== w) || (z < N - 1 && wet[g + N] > 0 !== w)) {
        far[g] = 1;
        ring.push(g);
      }
    }
  for (let step = 2; step < CAP && ring.length; step++) {
    const next = [];
    for (const g of ring) {
      const x = g % N;
      const w = wet[g] > 0;
      for (const o of [x > 0 ? -1 : 0, x < N - 1 ? 1 : 0, -N, N]) {
        const j = g + o;
        if (!o || j < 0 || j >= N * N || far[j] <= step || wet[j] > 0 !== w) continue;
        far[j] = step;
        next.push(j);
      }
    }
    ring = next;
  }
  // The sea: water joined to the open ocean by water that is wide all the way. A brook that reaches the coast,
  // or a river a few steps across, is not the sea however far inland the flood could follow it.
  const open = new Uint8Array(N * N);
  let todo = [];
  for (let g = 0; g < N * N; g++) {
    if (!wet[g]) continue;
    wet[g] = 1;
    const x = g % N;
    const z = (g - x) / N;
    if (landAt[g] < 0 && (x === 0 || z === 0 || x === N - 1 || z === N - 1)) {
      open[g] = 1;
      todo.push(g);
    }
  }
  while (todo.length) {
    const g = todo.pop();
    const x = g % N;
    for (const o of [x > 0 ? -1 : 0, x < N - 1 ? 1 : 0, -N, N]) {
      const j = g + o;
      if (!o || j < 0 || j >= N * N || open[j] || !wet[j] || far[j] < OPEN) continue;
      open[j] = 1;
      todo.push(j);
    }
  }
  // Open water is the sea, and so is the water between it and its own shore.
  ring = [];
  for (let g = 0; g < N * N; g++) if (open[g]) {
    wet[g] = 2;
    ring.push(g);
  }
  for (let step = 0; step < OPEN && ring.length; step++) {
    const next = [];
    for (const g of ring) {
      const x = g % N;
      for (const o of [x > 0 ? -1 : 0, x < N - 1 ? 1 : 0, -N, N]) {
        const j = g + o;
        if (!o || j < 0 || j >= N * N || wet[j] !== 1) continue;
        wet[j] = 2;
        next.push(j);
      }
    }
    ring = next;
  }
  // Each dry cell near water learns which water it is near.
  ring = [];
  for (let g = 0; g < N * N; g++) if (wet[g] === 2 && far[g] === 1) ring.push(g);
  for (let step = 1; step <= STRAND + 1 && ring.length; step++) {
    const next = [];
    for (const g of ring) {
      const x = g % N;
      for (const o of [x > 0 ? -1 : 0, x < N - 1 ? 1 : 0, -N, N]) {
        const j = g + o;
        if (!o || j < 0 || j >= N * N || wet[j] || sea[j] || far[j] !== step) continue;
        sea[j] = 1;
        next.push(j);
      }
    }
    ring = next;
  }
  return { wet, far, sea, landAt, lands: list };
}

/** Dress every shore of Noreldin. Returns how many of each thing were put down. */
export function dressShores(world) {
  const done = { stands: 0, lilies: 0, stones: 0, wrack: 0, finds: 0, driftwood: 0 };
  const m = world.models;
  if (!m?.cattails || !world.lands?.length) return done;
  const S = readShores(world.lands);
  const cover = { cover: true, detail: true };
  const fish = (world.fishSpots || []).filter((s) => Number.isFinite(s?.x) && Number.isFinite(s?.z));
  const nearFish = (x, z) => fish.some((f) => (f.x - x) ** 2 + (f.z - z) ** 2 < 4);
  const pick = (list, k) => list[Math.floor(k * list.length) % list.length];
  for (let gz = 1; gz < N - 1; gz++)
    for (let gx = 1; gx < N - 1; gx++) {
      const g = gz * N + gx;
      const far = S.far[g];
      if (far > STRAND || S.landAt[g] < 0) continue;
      const land = S.lands[S.landAt[g]];
      const D = land.data;
      const i = (gz - (land.z0 - OZ)) * W + gx - (land.x0 - OX);
      const wx = gx + OX;
      const wz = gz + OZ;
      const k = hash2(wx, wz, 2903);
      const k2 = hash2(wx, wz, 2909);
      const x = wx + 0.5 + (hash2(wx, wz, 2917) - 0.5) * 0.8;
      const z = wz + 0.5 + (hash2(wx, wz, 2927) - 0.5) * 0.8;
      const rot = k2 * Math.PI * 2;
      const top = (land.look?.top || D.top)[i];
      if (S.wet[g]) {
        // Lily pads: in patches, on still fresh shallows a step or two off the bank. Oakhollow has its own.
        if (S.wet[g] !== 1 || far < 2 || far > 4 || land.kind === 'oakhollow') continue;
        if (valueNoise(wx * 0.09, wz * 0.09, 631) < 0.6 || k > 0.3) continue;
        // Still water only: round a spot in a pond most of what lies within six steps is water; a brook, however
        // broad, is a strip of it between two banks.
        let around = 0;
        for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) if (S.wet[g + dz * N + dx]) around++;
        if (around < 169 * 0.5) continue;
        if (world.onDock(x, z, 1.6) || nearFish(x, z) || world.waterDepthAt(x, z) <= 0) continue;
        world.putAt(k2 < 0.18 ? m.lily[2] : pick(m.lily.slice(0, 2), k2 * 5), x, z, rot, 0.9 + k2 * 0.35, { y: WATER_SURFACE + 0.02, cover: true, detail: true });
        done.lilies++;
        continue;
      }
      if (NO_SHORE.has(D.zone[i]) || D.pathMask?.[i] > 0.05 || D.H[i] > 2.6) continue;
      if (S.sea[g]) {
        const sandy = SANDY.has(top);
        if (sandy && far <= 2 && k < (valueNoise(wx * 0.1, wz * 0.1, 641) > 0.55 ? 0.085 : 0.02)) {
          if (!clear(world, x, z, 0.5)) continue;
          world.putAt(pick(m.seaweed, k2 * 3), x, z, rot, 0.8 + k2 * 0.5, cover);
          done.wrack++;
        } else if (sandy && far >= 2 && k > 0.972) {
          if (!clear(world, x, z, 0.4)) continue;
          world.putAt(pick(m.beachFinds, k2 * 9), x, z, rot, 0.85 + k2 * 0.4, cover);
          done.finds++;
        } else if (far >= 3 && !BURNT.has(top) && k > 0.4 && k < 0.4055) {
          if (!clear(world, x, z, 1.4)) continue;
          world.putAt(pick(m.driftwood, k2 * 7), x, z, rot, 0.85 + k2 * 0.4, cover);
          done.driftwood++;
        } else if (far === 1 && k > 0.6 && k < (sandy ? 0.625 : 0.66)) {
          if (!clear(world, x, z, 0.6)) continue;
          world.putAt(pick(BURNT.has(top) ? m.pebblesDark : sandy ? m.pebblesSand : m.pebbles, k2 * 5), x, z, rot, 0.8 + k2 * 0.5, cover);
          done.stones++;
        }
        continue;
      }
      // Fresh water: a pond, a brook, a river.
      if (far > 2 || BURNT.has(top)) continue;
      const frozen = FROZEN.has(top);
      const stand = !frozen && land.kind !== 'oakhollow' && valueNoise(wx * 0.13, wz * 0.13, 613) > 0.5;
      if (stand && k < (far === 1 ? 0.5 : 0.2)) {
        if (!clear(world, x, z, 0.45) || nearFish(x, z)) continue;
        const tall = k2 < 0.6;
        world.putAt(tall ? pick(m.cattails, k2 * 11) : pick(m.reeds, k2 * 7), x, z, rot, tall ? 0.85 + k2 * 0.5 : 1, cover);
        done.stands++;
      } else if (far === 1 && k > 0.9) {
        if (!clear(world, x, z, 0.6)) continue;
        world.putAt(pick(SANDY.has(top) && !GREEN.has(D.top[i]) ? m.pebblesSand : m.pebbles, k2 * 5), x, z, rot, 0.75 + k2 * 0.5, cover);
        done.stones++;
      }
    }
  return done;
}

function clear(world, x, z, r) {
  return world.free(x, z, r) && !world.onDock(x, z, 1.2);
}
