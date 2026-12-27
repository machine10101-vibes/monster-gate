import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { CRUCIBLE, DEEP, EMBERDEEP, MAGMA } from '../data/magmaLord.js';
import { NOISE_GLSL, SHAPE_GLSL, lin, poolSheet, pourSheet } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';
import { buildShoreCrust } from './craterProps.js';
import {
  buildAnvil, buildAshHeap, buildBasalt, buildBrazier, buildBrimstone, buildChains, buildCharredRibs, buildCinders, buildCrucible,
  buildEmberOutcrop, buildGibbet, buildGlassTree, buildMonolith, buildObsidian, buildPoolRim, buildSlagChute, buildSmokers, buildVent,
  buildWardHorn, buildWardSkull,
} from './emberProps.js';

/**
 * The Emberdeep, the fire halls under the caldera where the Magma Lord woke (src/data/magmaLord.js and
 * CAS_DENS.emberdeep in src/data/casindoraDens.js):
 *
 *   the halls     basalt cooled in columns with the fire still in its joints, vents, pits of ash and burnt bone,
 *                 falls of slag down the walls, a vault grown with brimstone, a garden of black glass
 *   the curtains  a wall of fire across the way out of each hall, which dies only when every cinderkin of that
 *                 hall is down
 *   the crucible  a basin of basalt at the head of the last hall with the mountain's fire welling in it, standing
 *                 stones round its back, and a sea of fire behind
 */
const V = EMBERDEEP;
const FIRE = MAGMA.fire;
const GLOW = 0xff7a2a;
const BRIM = 0xffc040;
const VIOLET = 0xb06aff;

/** The halls, black and lit from the floor, and the Magma Lord's own, red to the roof. */
const MOOD = { fog: 0x24100c, bg: 0x0c0504, near: 20, far: 84, sky: 0xd8bcb4, ground: 0x8a4a34, hemi: 1.2, sun: 0xffc8a8, sunI: 0.55 };
const MOOD_LORD = { fog: 0x3c140a, bg: 0x150604, near: 30, far: 112, sky: 0xf0c4ac, ground: 0xa4482a, hemi: 1.34, sun: 0xffb890, sunI: 0.85 };

/* ------------------------------------------------------------ what stands where ------------------------------------------------------------ */

/** Every model of the Emberdeep, made once, the first time a hunter goes in. */
const makeModels = () => ({
  columns: [buildBasalt(1, 5.4), buildBasalt(2, 7.4), buildBasalt(3, 9.4)],
  pillars: [buildBasalt(4, 12), buildBasalt(5, 14)],
  vents: [buildVent(1), buildVent(2, 2.3)],
  smokers: [buildSmokers(1), buildSmokers(2)],
  glass: [buildObsidian(1), buildObsidian(2, 5.6), buildObsidian(3, 3.4)],
  trees: [buildGlassTree(1), buildGlassTree(2)],
  brim: [buildBrimstone(1), buildBrimstone(2, 32), buildBrimstone(3, 18)],
  ash: [buildAshHeap(1), buildAshHeap(2), buildAshHeap(3)],
  ribs: [buildCharredRibs(4)],
  gibbets: [buildGibbet(1)],
  chute: [buildSlagChute(1), buildSlagChute(2)],
  rim: [buildPoolRim(1), buildPoolRim(2)],
  stones: [buildMonolith(1, 7), buildMonolith(2, 9), buildMonolith(3, 11), buildMonolith(4, 13)],
  brazier: [buildBrazier(1)],
  anvil: [buildAnvil(1)],
  chains: [1, 2, 3].map((s) => buildChains(s)),
  cinders: [1, 2, 3].map((s) => buildCinders(s)),
  outcrops: [1, 2, 3, 4, 5, 6].map((s) => buildEmberOutcrop(s)),
  crusts: [1, 2, 3].map((s) => buildShoreCrust(s)),
  horn: [buildWardHorn(1)],
  skull: [buildWardSkull(1)],
});
let models = null;
const M = () => (models ||= makeModels());

function dress(h) {
  const R = h.room;
  const m = M();
  const pours = [];
  const pools = [];
  let q = 0;
  /** One of `list`, a different one each time. */
  const next = (list) => list[q++ % list.length];
  const plain = (list, scale = 1, sink = 0.08, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - sink, lz, yaw + turn, scale);
  /** Columns with the glow of their own feet round them. */
  const columns = (list, scale = 1) => (lx, y, lz, yaw) => {
    h.put(next(list), lx, y - 0.1, lz, yaw + q, scale);
    h.lamp(lx, 1.2, lz, FIRE, 6.5, 0.75);
    h.halo(lx, y + 0.8, lz, 3, FIRE, 0.16, 0.2);
  };
  const vent = (s, color = GLOW) => (lx, y, lz, yaw) => {
    const k = q % 2;
    h.put(next(m.vents), lx, y - 0.08, lz, yaw + q, s);
    h.fire(lx, y + (k ? 1.9 : 1.55) * s, lz, 0.85 * s, 1.5 * s, { color, sparks: 14 });
    h.motes(lx, y + 3 * s, lz, { r: 0.4, rise: 4.5, n: 16, color: 0x6a5450, size: 0.24, speed: 0.14, sway: 0.7 });
  };
  const smoker = (s) => (lx, y, lz, yaw) => {
    h.put(next(m.smokers), lx, y - 0.1, lz, yaw + q, s);
    h.motes(lx, y + 4.4 * s, lz, { r: 0.7, rise: 4, n: 26, color: 0x7a6a66, size: 0.26, speed: 0.12, sway: 0.8 });
    h.lamp(lx, 2.4, lz, FIRE, 5.5, 0.6);
  };
  const brazier = (s = 1) => (lx, y, lz, yaw) => {
    h.put(m.brazier[0], lx, y - 0.03, lz, yaw, s);
    h.fire(lx, y + 1.95 * s, lz, 1.5 * s, 1.9 * s, { color: GLOW });
  };
  const brimstone = (s) => (lx, y, lz, yaw) => {
    h.put(next(m.brim), lx, y - 0.1, lz, yaw + q, s);
    h.lamp(lx, 1.4, lz, BRIM, 6, 0.8);
    h.halo(lx, y + 1.1, lz, 2.6 * s, BRIM, 0.18, 0.1);
    if (q % 2) h.motes(lx, y + 1.2, lz, { r: 1.4, rise: 2.6, n: 12, color: 0xd8c040, size: 0.09, speed: 0.12, sway: 0.7 });
  };
  const glass = (s) => (lx, y, lz, yaw) => {
    h.put(next(m.glass), lx, y - 0.1, lz, yaw + q, s);
    h.lamp(lx, 1.4, lz, q % 2 ? VIOLET : FIRE, 5.5, 0.7);
    h.halo(lx, y + 1.4, lz, 2.4 * s, q % 2 ? VIOLET : FIRE, 0.14);
  };
  const ash = (s) => (lx, y, lz, yaw) => h.put(next(m.ash), lx, y - 0.05, lz, yaw + q, s);
  const gibbet = plain(m.gibbets, 1, 0.05);
  const anvil = (lx, y, lz, yaw) => {
    h.put(m.anvil[0], lx, y - 0.05, lz, yaw);
    h.halo(lx, y + 2.4, lz, 2.6, 0xffb860, 0.24, 0.1);
    h.motes(lx, y + 2.3, lz, { r: 0.9, rise: 1.6, n: 16, color: 0xffc060, size: 0.07, speed: 0.5, sway: 0.5 });
    h.lamp(lx, 2.6, lz, 0xffa050, 7, 0.9);
  };
  /** A pool of fire four metres across. It lies on the metre grid, so its place is rounded to it. */
  const pool = (room, turn) => {
    for (const nudge of [0, 0.12, -0.12, 0.26, -0.26, 0.42, -0.42]) for (const inset of [4.2, 5.4]) {
      const lx = Math.round(room.x + Math.cos(turn + nudge) * (room.r - inset));
      const lz = Math.round(room.z + Math.sin(turn + nudge) * (room.r - inset));
      if (!h.claim(lx, lz, 3, { gap: 1.6 })) continue;
      const y = h.sample(lx, lz);
      h.put(next(m.rim), lx, y - 0.05, lz, q * 1.3);
      for (let dz = -2; dz < 2; dz++) for (let dx = -2; dx < 2; dx++) if (Math.hypot(dx + 0.5, dz + 0.5) < 2) pools.push({ x: h.OX + lx + dx, y: y + 0.17, z: h.OZ + lz + dz });
      h.lamp(lx, 1.4, lz, FIRE, 9.5, 1.3);
      h.halo(lx, y + 0.9, lz, 3.6, FIRE, 0.24, 0.2);
      h.motes(lx, y + 0.3, lz, { r: 1.5, rise: 3.4, n: 22, color: 0xff9030, size: 0.08, speed: 0.3, sway: 0.5 });
      return true;
    }
    return false;
  };
  /** Slag coming down the wall into its basin. */
  const slag = (lx, y, lz, yaw) => {
    h.put(next(m.chute), lx, y - 0.1, lz, yaw);
    pours.push({ x: h.OX + lx + Math.sin(yaw) * 1, y: y + 0.4, z: h.OZ + lz + Math.cos(yaw) * 1, yaw, w: 1.55, h: 7.15, out: 0.55 });
    const [fx, fz] = [lx + Math.sin(yaw) * 2, lz + Math.cos(yaw) * 2];
    h.lamp(fx, 2.6, fz, FIRE, 11, 1.5);
    h.halo(fx, y + 1.2, fz, 4, FIRE, 0.3, 0.2);
    h.halo(lx + Math.sin(yaw), y + 5, lz + Math.cos(yaw), 3.4, FIRE, 0.16, 0.2);
    h.motes(fx, y + 0.6, fz, { r: 1.2, rise: 3.6, n: 34, color: 0xffa040, size: 0.09, speed: 0.4, sway: 0.7 });
  };

  /* the way in */
  for (const s of [-1, 1]) brazier(1.05)(V.gate.x + s * 5, h.sample(V.gate.x + s * 5, V.gate.z - 3), V.gate.z - 3, 0);
  h.stand(R.door, Math.PI - 0.5, 1.5, 1.2, plain(m.outcrops, 0.6));

  /* the Gallery: a colonnade that cooled where it stood, pools of fire between */
  for (const a of [0.02, 0.62, 2.52, Math.PI - 0.02, -0.55, -2.6]) h.stand(R.gallery, a, 2.5, 2, columns(m.columns, 0.9), { solid: 1.7 });
  for (const a of [0.34, 2.82]) pool(R.gallery, a);
  for (const a of [-0.3, -2.86, 0.98, 2.16]) h.stand(R.gallery, a, 2, 1.5, vent(0.95));
  for (const a of [-0.86, -2.28]) h.stand(R.gallery, a, 2.2, 1.7, ash(0.95));

  /* the Ash Pits */
  h.stand(R.ashpits, 0.1, 3.2, 2.4, plain(m.ribs, 0.66, 0.2, 0.5), { solid: 1.9, gap: 0.6 });
  for (const a of [-0.62, 0.75, 1.5, 2.3, -1.4, -2.3]) h.stand(R.ashpits, a, 1.9, 1.6, ash(0.9 + (q % 3) * 0.16), { gap: 1 });
  for (const a of [-1.0, 1.1, -2.0]) h.stand(R.ashpits, a, 1.7, 1.2, gibbet, { solid: 0.8, gap: 1 });
  for (const a of [0.42, -0.3, 1.9]) h.stand(R.ashpits, a, 1.8, 1.4, smoker(0.9), { gap: 0.8 });
  h.stand(R.ashpits, -1.7, 1.5, 1.1, brazier(0.9), { gap: 0.6 });

  /* the Slag Falls */
  for (const a of [0.3, 2.84, -0.42, -2.72, 0.95, 2.2]) h.stand(R.falls, a, 0.9, 2.5, slag, { solid: 2.3, gap: 1.6 });
  for (const a of [-0.06, 3.2, 0.62, 2.52, -0.78, -2.36]) h.stand(R.falls, a, 2.6, 2, columns(m.columns), { solid: 1.7 });
  for (const a of [1.22, 1.92]) h.stand(R.falls, a, 2, 1.4, gibbet, { solid: 0.8 });
  for (const a of [-1.02, -2.12]) h.stand(R.falls, a, 2.4, 1.9, anvil, { solid: 1.6 });
  for (const a of [0.12, 3.04]) h.stand(R.falls, a, 4.4, 1.5, vent(0.85));

  /* the burning pool beside it */
  for (const a of [-0.7, 0.7, 2.2, -2.2]) h.stand(R.pool, a, 1.8, 1.6, columns(m.columns, 0.8), { gap: 0.8 });

  /* the Brimstone Vault */
  for (const a of [0.05, 0.42, 0.8, 2.34, 2.72, 3.09, -0.34, -0.7, -2.44, -2.8]) h.stand(R.vault, a, 2.1, 1.7, brimstone(0.95 + (q % 3) * 0.18));
  for (const a of [0.24, 2.9, -0.52, -2.62]) h.stand(R.vault, a, 3, 2.1, columns(m.pillars, 0.8), { solid: 1.8 });
  for (const a of [0.62, 2.52]) pool(R.vault, a);
  for (const a of [-1.0, -2.14, 1.1, 2.04]) h.stand(R.vault, a, 2, 1.5, vent(1.05, BRIM));

  /* the Glass Garden: trees of it, coals for leaves */
  for (const a of [0.3, -0.75, 1.6, -1.75]) h.stand(R.garden, a, 3, 1.6, (lx, y, lz, yaw) => {
    h.put(next(m.trees), lx, y - 0.05, lz, yaw + q, 0.92);
    h.halo(lx, y + 5, lz, 4.4, FIRE, 0.22, 0.1);
    h.lamp(lx, 4.6, lz, FIRE, 8, 1.1);
    h.motes(lx, y + 5, lz, { r: 2.2, rise: -4.2, n: 22, color: 0xff7a28, size: 0.09, speed: 0.12, sway: 0.8 });
  }, { solid: 0.9, gap: 1 });
  for (const a of [-0.2, 0.85, 2.2, -1.25, -2.3, 1.2]) h.stand(R.garden, a, 1.6, 1.4, glass(0.85 + (q % 3) * 0.12), { gap: 1 });

  /* the Heart */
  buildSeat(h, pools);
  for (const [a, k] of [[-0.3, 0], [0.16, 1], [-2.84, 0], [2.98, 1], [0.6, 0], [2.54, 1]]) h.stand(R.heart, a, 3, 2.2, (lx, y, lz, yaw) => {
    h.put(m.pillars[k], lx, y - 0.1, lz, yaw + a);
    h.lamp(lx, 1.6, lz, FIRE, 8, 0.9);
    h.halo(lx, y + 1, lz, 3.6, FIRE, 0.18, 0.2);
  }, { solid: 1.9 });
  for (const a of [-0.08, -3.06, 0.38, 2.76]) h.stand(R.heart, a, 1, 2.5, slag, { solid: 2.3 });
  for (const a of [0.88, 2.26]) h.stand(R.heart, a, 2.2, 1.6, vent(1.2));
  for (const a of [1.12, 2.02]) h.stand(R.heart, a, 1.6, 1.2, brazier(1.1));
  for (const s of [-1, 1]) {
    const by = (dx, dz, r, fn, more) => {
      const lx = CRUCIBLE.x + s * dx;
      const lz = CRUCIBLE.z + dz;
      if (h.claim(lx, lz, r, more)) fn(lx, h.sample(lx, lz), lz, s * -0.5);
    };
    by(12.4, 2.4, 1.7, glass(1.15));
    by(15.6, 6, 2, anvil, { solid: 1.6 });
    by(17.4, 1.6, 1.3, gibbet, { solid: 0.8 });
  }

  /* down the ways between: a cleft in the foot of each wall in turn with the fire standing in it */
  V.tunnels.forEach(([a, b, hw], t) => {
    const A = R[a];
    const B = R[b];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const ux = (B.x - A.x) / L;
    const uz = (B.z - A.z) / L;
    for (let s = A.r + 5, k = 0; s < L - B.r - 3; s += 7, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const lx = A.x + ux * s - uz * side * (hw - 0.3);
      const lz = A.z + uz * s + ux * side * (hw - 0.3);
      if (h.claim(lx, lz, 0.6, { solid: 0.5, gap: 1.4 })) vent(0.5)(lx, h.sample(lx, lz), lz, 0);
    }
  });
  for (const [room, k, color] of [[R.gallery, 0.6, FIRE], [R.falls, 0.8, FIRE], [R.vault, 0.6, BRIM], [R.ashpits, 0.4, GLOW], [R.garden, 0.4, VIOLET], [R.heart, 0.6, FIRE]]) h.shed(room.x, room.z, color, room.r * 1.15, k);
  // Cinders about the floors: nothing a hunter trips on.
  for (const [room, n] of [[R.gallery, 5], [R.ashpits, 4], [R.falls, 6], [R.vault, 5], [R.garden, 3], [R.heart, 9]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 8) * 6.283;
    const d = room.r * (0.25 + hash3(k, room.z, 3, 8) * 0.6);
    h.stand({ ...room, r: d }, a, 0, 0.6, (lx, y, lz, yaw) => h.put(next(m.cinders), lx, y + 0.01, lz, yaw + k, 1 + (k % 3) * 0.3), { solid: 0, gap: 0 });
  }
  shores(h);
  h.group.add(pourSheet(pours, 'lava', h.time, 'emberdeep-slag'), poolSheet(pools, 'lava', h.time, 'emberdeep-pools'));
}

/** Crust heaped along the shores of the burning pool and the sea, where the fire has splashed and set. */
function shores(h) {
  const m = M();
  const at = [];
  for (let z = 1; z < V.d - 1; z++) for (let x = 1; x < V.w - 1; x++) {
    if (!h.isOpen(x, z) || h.wetAt(x, z)) continue;
    // Which way the fire lies, from all of it within three metres.
    let [nx, nz, close] = [0, 0, 9];
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (h.wetAt(x + dx, z + dz)) {
      const d = Math.hypot(dx, dz);
      close = Math.min(close, d);
      nx += dx / d;
      nz += dz / d;
    }
    const n = Math.hypot(nx, nz);
    if (close > 1 || n < 0.5) continue;
    const [lx, lz] = [x + 0.5 + (nx / n) * 0.75, z + 0.5 + (nz / n) * 0.75];
    if (at.some(([ox, oz]) => Math.hypot(ox - lx, oz - lz) < 2)) continue;
    at.push([lx, lz]);
    h.put(m.crusts[at.length % 3], lx, h.sample(x + 0.5, z + 0.5) - 0.16, lz, Math.atan2(-nx, -nz), 0.82 + hash3(x, z, 1, 912) * 0.24);
  }
}

/** The Crucible and the seven split stones round the back of it. Nobody walks through either. */
function buildSeat(h, pools) {
  const { x, z } = CRUCIBLE;
  const y = h.sample(x, z + 4);
  h.one('emberdeep-crucible', buildCrucible(), x, y - 0.1, z);
  for (let dx = -5; dx <= 5.01; dx += 1.25) for (let dz = -4; dz <= 4.01; dz += 1.25) if ((dx / 5.6) ** 2 + (dz / 4.6) ** 2 < 1) h.solid(x + dx, z + dz, 0.9);
  h.hold(x, z, 9);
  for (let dz = -4; dz < 4; dz++) for (let dx = -5; dx < 5; dx++) if (Math.hypot((dx + 0.5) / 4.4, (dz + 0.5) / 3.6) < 1) pools.push({ x: h.OX + Math.floor(x) + dx, y: y + 1.45, z: h.OZ + Math.floor(z) + dz });
  h.fire(x, y + 1.4, z - 0.4, 4.6, 6.4, { r: 24, k: 1.8, sparks: 90, color: FIRE });
  h.fire(x - 2.2, y + 1.4, z + 0.6, 2.4, 3.2, { r: 0, sparks: 20 });
  h.fire(x + 2.3, y + 1.4, z + 0.4, 2.4, 3.6, { r: 0, sparks: 20 });
  h.halo(x, y + 4, z, 13, FIRE, 0.26, 0.2);
  h.lamp(x, 4.5, z + 6, 0xff9a3a, 12, 0.9);
  const m = M();
  for (let k = -3; k <= 3; k++) {
    const a = Math.PI / 2 + k * 0.36;
    const px = x + Math.cos(a) * 7.6;
    const pz = z - Math.sin(a) * 5.4 - 0.4;
    h.put(m.stones[3 - Math.abs(k)], px, y - 0.1, pz, Math.atan2(x - px, z + 6 - pz));
    h.solid(px, pz, 1.2);
  }
  for (const s of [-1, 1]) {
    const [bx, bz] = [x + s * 8.6, z + 6.2];
    h.put(m.brazier[0], bx, y - 0.03, bz, 0, 1.3);
    h.fire(bx, y + 2.5, bz, 1.9, 2.4, { r: 12, color: GLOW });
    h.solid(bx, bz, 1);
  }
}

/** What stands out of the rock: shoulders of it split by the fire, columns, chains hung over its edge. */
function walls(h, s) {
  const m = M();
  if (s.n < 0.2 && s.room(s.x, s.z, 3.4)) h.put(m.outcrops[Math.floor(s.v * 6)], s.x + s.nx * 0.1, s.base - 0.2, s.z + s.nz * 0.1, s.yaw + (s.v - 0.5) * 0.5, 0.8 + ((s.n * 53) % 1) * 0.6);
  else if (s.n > 0.8 && s.h - s.base > 4 && s.room(s.x, s.z, 3)) h.put(m.chains[Math.floor(s.v * 3)], s.x + s.nx * 0.56, s.h + 0.04, s.z + s.nz * 0.56, s.yaw, 0.9 + s.v * 0.5);
  else if (s.n > 0.4 && s.n < 0.46 && s.room(s.x, s.z, 3.6)) h.put(m.glass[2], s.x + s.nx * 0.2, s.base - 0.1, s.z + s.nz * 0.2, s.v * 6, 0.5 + s.v * 0.3);
}

/* ------------------------------------------------------------ the stone ------------------------------------------------------------ */

const C = Object.fromEntries(Object.entries({
  floor: 0x5c4e4c, pale: 0x786864, trod: 0x7e6c66, ash: 0x8a8284, brim: 0x94783a, glass: 0x3e3454, plate: 0x64524e, burnt: 0x3a2624,
  a: 0x4a4042, b: 0x5e5250, c: 0x3e3638, d: 0x6a5a58,
}).map(([k, v]) => [k, lin(v)]));
const BEDS = [C.a, C.b, C.c, C.d];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Plates of cooled lava underfoot, ash in the pits, brimstone dust in the vault, black glass in the garden; the walls basalt. */
function paint({ x, z, open, foot, wet, kind, up, way, n, patch }) {
  if (wet) return { tile: TILE.BASALT, rgb: C.burnt, gain: 1 };
  if (!open) {
    const k = (0.8 + n * 0.12) * (1 + clamp01((up - 4) / 12) * 0.25);
    return { tile: n > 0.55 ? TILE.DARK_STONE : TILE.STONE, rgb: BEDS[Math.floor((x * 0.7 + z * 0.4) % 4)].map((c) => c * k), gain: 1.25 };
  }
  let tile = TILE.DARK_STONE;
  let rgb = mix3(C.floor, C.pale, clamp01(patch * 1.5 - 0.35));
  if (kind === 'ashpits') {
    tile = TILE.ASH;
    rgb = mix3(rgb, C.ash, 0.75);
  } else if (kind === 'brimstone' && patch + n * 0.2 > 0.56) {
    tile = TILE.ASH;
    rgb = mix3(rgb, C.brim, clamp01((patch + n * 0.2 - 0.56) * 5) * 0.85);
  } else if (kind === 'obsidian') {
    tile = TILE.DARK_STONE;
    rgb = mix3(C.glass, C.floor, patch * 0.7);
  } else if (kind === 'heart') {
    const d = Math.hypot(x + 0.5 - CRUCIBLE.x, z + 0.5 - CRUCIBLE.z);
    rgb = mix3(C.plate, C.pale, clamp01(patch * 1.3 - 0.3));
    if (d < 13) rgb = mix3(rgb, C.burnt, clamp01((13 - d) / 5));
  }
  rgb = mix3(rgb, C.trod, 0.5 * Math.max(0, 1 - way / 3));
  if (foot) rgb = mix3(rgb, C.burnt, 0.6);
  return { tile, rgb: rgb.map((c) => c * (0.86 + n * 0.1)), gain: 1.35 };
}

const MARKS_GLSL = `
  ${SHAPE_GLSL}
  float bent(vec2 q, vec2 a, vec2 b, vec2 c){ return min(seg(q, a, b), seg(q, b, c)); }
  /** The cinderkin's marks, the same six as on their standing stones: how far q is from the nearest stroke of one. */
  float mark(vec2 q, float id){
    if (id < 1.0) return min(seg(q, vec2(-1.0, 1.0), vec2(-1.0)), bent(q, vec2(-1.0, 0.9), vec2(1.0, 0.1), vec2(-1.0, -0.2)));
    if (id < 2.0) return min(seg(q, vec2(0.0, 1.1), vec2(0.0, -1.1)), min(bent(q, vec2(-1.0, 0.5), vec2(0.0), vec2(1.0, 0.5)), seg(q, vec2(-0.8, -0.9), vec2(0.8, -0.9))));
    if (id < 3.0) return min(bent(q, vec2(-1.0), vec2(0.0, 1.0), vec2(1.0, -1.0)), seg(q, vec2(-0.5, -0.2), vec2(0.5, -0.2)));
    if (id < 4.0) return min(bent(q, vec2(-1.0, 1.0), vec2(1.0), vec2(-1.0)), seg(q, vec2(-1.0), vec2(1.0, -1.0)));
    if (id < 5.0) return min(min(bent(q, vec2(-1.0, 1.0), vec2(-1.0, -0.4), vec2(0.0, -1.1)), bent(q, vec2(0.0, -1.1), vec2(1.0, -0.4), vec2(1.0))), seg(q, vec2(0.0, 0.8), vec2(0.0)));
    return min(bent(q, vec2(1.0), vec2(-0.8, 0.3), vec2(0.8, -0.3)), seg(q, vec2(0.8, -0.3), vec2(-1.0)));
  }
`;

/** Over the stone: the fire showing between the floor's plates, columns standing in the walls, and the Heart's rings. */
const SKIN = `
  // How hot a place is: breath by breath, further where the lamps are.
  float alive = smoothstep(0.42, 0.72, vn(vW.xz * 0.09 + 21.0) * 0.7 + vn(vW.xz * 0.3) * 0.3 + heat * 0.2);
  float breath = 0.7 + 0.3 * sin(uTime * 0.9 + vn(vW.xz * 0.12) * 12.0);
  if (kind > 0.5 && kind < 1.5) {
    // Six-sided columns side on: each its own shade and its own breaks.
    float w = 0.92; float id = floor(p.x / w); float u = fract(p.x / w);
    float tone = h21(vec2(id, 3.0));
    dark = 0.42 * tone + 0.5 * step(min(u, 1.0 - u), 0.07) + 0.12 * step(0.62, u);
    float y = p.y + tone * 3.0; float gap = 1.3 + h21(vec2(id, 7.0)) * 1.4;
    float joint = step(fract(y / gap), 0.09);
    dark = max(dark, 0.62 * joint);
    float hot = joint * step(0.62, h21(vec2(id, floor(y / gap)))) * smoothstep(5.5, 0.5, p.y);
    float edge = step(min(u, 1.0 - u), 0.05) * step(0.6, h21(vec2(id, 9.0))) * smoothstep(3.4, 0.0, p.y + vn(vec2(p.x, uTime * 0.2)) * 1.2);
    float foot = smoothstep(1.0, 0.0, p.y) * step(0.5, vn(vec2(p.x * 1.1, 2.0)) + vn(p * 3.0) * 0.24 - p.y * 0.4);
    float k = max(max(hot * 0.8, edge), foot) * (0.45 + 0.55 * alive) * breath;
    col = mix(vec3(0.5, 0.045, 0.004), vec3(1.0, 0.36, 0.05), k) * k;
    dark = max(dark, k);
  } else if (kind < 0.5) {
    vec2 q = p + vec2(vn(p * 0.6), vn(p * 0.6 + 7.0)) * 0.8;
    vec2 a = plates(q * 0.46);
    float seam = smoothstep(0.1, 0.0, a.x);
    dark = max(0.5 * step(a.x, 0.07), 0.24 * a.y);
    // Hair cracks across a plate, each soon lost.
    dark = max(dark, 0.34 * step(abs(vn(p * 1.4 + a.y * 9.0) - 0.5), 0.014) * smoothstep(0.5, 0.66, vn(p * 0.8 + a.y * 31.0)));
    float run = 0.55 + 0.45 * vn(q * 0.9 + vec2(uTime * 0.16, -uTime * 0.11));
    float k = seam * alive * run * breath;
    // Round the Crucible the floor is cut in rings and channels, and the fire runs out along them past a ring of marks.
    vec2 e = (vW.xz - uHeart); e.y *= 1.12;
    float r = length(e); float ang = atan(e.y, e.x);
    aa = max(length(dFdx(e)), length(dFdy(e))) * 0.8;
    if (r < 33.0 && e.y > -4.0) {
      float sway = (vn(e * 0.9) - 0.5) * 0.24 + (vn(e * 3.1) - 0.5) * 0.08;
      float cut = min(abs(r - 11.0 + sway * 0.6) - 0.2, min(abs(r - 19.0 + sway * 0.6) - 0.24, abs(r - 20.0) - 0.07));
      float id = floor(ang / 6.2832 * 30.0);
      float room = 1.0;
      for (int i = 0; i < 5; i++) {
        float at = i == 0 ? 0.5 : i == 1 ? 1.1 : i == 2 ? 1.5708 : i == 3 ? 2.0416 : 2.6416;
        cut = min(cut, max(abs((ang - at) * r + sway) - 0.42 + r * 0.008, max(5.0 - r, r - 19.0)));
        room *= step(1.3, abs((id + 0.5) / 30.0 * 6.2832 - at) * 15.0);
      }
      float rune = 9.0;
      if (abs(r - 15.0) < 1.3 && room > 0.5) rune = mark(vec2((id + 0.5 - ang / 6.2832 * 30.0) * 6.2832 * r / 30.0, 15.0 - r) / 0.62, floor(h21(vec2(id, 9.0)) * 6.0)) * 0.62 - 0.085;
      float flow = 0.68 + 0.32 * sin(r * 1.1 - uTime * 2.2 + vn(e * 0.5) * 3.0);
      float lit = smoothstep(33.0, 24.0, r);
      k = max(k, max(within(cut) * (0.8 + 0.2 * smoothstep(0.0, -0.2, cut)), within(rune) * 0.66) * flow * lit);
      // The stone is burnt black along every cut.
      dark = max(dark, 0.8 * max(within(cut - 0.13), within(rune - 0.08)));
      col += vec3(0.3, 0.045, 0.006) * smoothstep(0.9, 0.0, cut) * flow * lit * 0.3;
    }
    vec3 fire = mix(mix(vec3(0.42, 0.035, 0.004), vec3(0.95, 0.17, 0.016), smoothstep(0.24, 0.46, k)), vec3(1.0, 0.52, 0.12), smoothstep(0.54, 0.78, k));
    col += fire * smoothstep(0.06, 0.2, k);
    col += vec3(0.34, 0.05, 0.006) * smoothstep(0.42, 0.0, a.x) * alive * 0.24 * breath;
    dark = max(dark, smoothstep(0.06, 0.3, k));
  } else dark = 0.3 * step(0.58, vn(p * 1.6)) * step(0.4, vn(p * 0.4 + 30.0));
`;

/* ------------------------------------------------------------ the curtains ------------------------------------------------------------ */

/** The curtain itself: two sheets of flame that climb and tear, burnt down to the trench as `uShut` falls to 0. */
function curtain(span, tall, time) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: time, uShut: { value: 1 }, uSize: { value: new THREE.Vector2(span, tall) } },
    vertexShader: 'varying vec2 vUv; varying float vZ; void main(){ vUv = uv; vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; varying float vZ; uniform float uTime; uniform float uShut; uniform vec2 uSize;
      ${NOISE_GLSL}
      void main(){
        vec2 p = (vUv * uSize) + vec2(vZ * 9.0, 0.0);
        float t = uTime * 2.3;
        float y = p.y / uSize.y;
        float tongue = 0.62 + 0.38 * vn(vec2(p.x * 0.9, t * 0.5)) + 0.22 * (vn(vec2(p.x * 2.6, t * 1.1)) - 0.5);
        float top = tongue * uShut;
        float lick = vn(vec2(p.x * 1.6 + vn(vec2(p.y * 0.8 - t, 3.0)), p.y * 0.9 - t * 1.5)) * 0.6 + vn(vec2(p.x * 3.6, p.y * 2.0 - t * 2.4)) * 0.4;
        float f = (top - y) * 2.4 + (lick - 0.5) * 1.5;
        float edge = smoothstep(0.08, 0.2, f) * smoothstep(top + 0.13, top + 0.08, y);
        if (edge < 0.01) discard;
        float heat = clamp(f * 0.52 + (1.0 - y) * 0.34 + (lick - 0.5) * 0.7, 0.0, 1.0);
        vec3 col = mix(vec3(0.5, 0.03, 0.0), vec3(1.0, 0.16, 0.012), smoothstep(0.28, 0.42, heat));
        col = mix(mix(col, vec3(1.0, 0.46, 0.05), smoothstep(0.52, 0.66, heat)), vec3(1.0, 0.86, 0.42), smoothstep(0.74, 0.9, heat));
        gl_FragColor = vec4(col, mix(0.62, 0.96, smoothstep(0.3, 0.64, heat)) * edge);
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.Group();
  g.name = 'emberdeep-curtain';
  for (const z of [-0.28, 0.28]) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(span, tall).translate(0, tall / 2, z), mat);
    sheet.renderOrder = 5;
    g.add(sheet);
  }
  return { g, mat };
}

/** The trench the curtain burns out of, `span` long: a strip with broken edges, `wide` its half width. */
function trenchStrip(span, wide, y) {
  const n = Math.round(span * 2.2);
  const at = [];
  for (let k = 0; k <= n; k++) for (const s of [-1, 1]) at.push((k / n - 0.5) * span, y, s * wide * (0.82 + hash3(k, s + 1, 3, 911) * 0.36) * (k % n ? 1 : 0.4));
  const index = [];
  for (let k = 0; k < n; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setIndex(index);
  return geo;
}

/** The skull's two eyes, gone out: a lid of cold cinder over each socket. It looks toward -z. */
function coldEyes() {
  const socket = [[0.17, -0.02], [0.49, 0.15], [0.88, 0.24], [0.86, -0.05], [0.61, -0.28], [0.31, -0.23]];
  return new THREE.ShapeGeometry([-1, 1].map((s) => new THREE.Shape(socket.map(([x, y]) => new THREE.Vector2(s * x, y))))).rotateY(Math.PI);
}

/** One curtain of fire: a horn of basalt either side of the way, a skull chained between their points, the wall of flame below. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const span = w.half * 2 - 2.2;
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const m = M();
  const frame = new THREE.Group();
  frame.name = `emberdeep-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from the curtain, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'emberdeep-horns';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  for (const side of [-1, 1]) {
    const horn = h.model(m.horn[0]);
    horn.position.set(side * 5.3, -0.1, 0);
    horn.scale.setScalar(0.92);
    // The model hooks toward +x: the far one is the same horn turned about.
    if (side > 0) horn.rotation.y = Math.PI;
    arch.add(horn);
    h.hold(...at(side * 5.3, -w.mouth), 1.7, 1.4);
    const [bx, bz] = at(side * 7.6, -w.mouth - 1.4);
    if (h.claim(bx, bz, 1, { gap: 0 })) {
      h.put(m.brazier[0], bx, y - 0.03, bz, 0, 0.95);
      h.fire(bx, y + 1.85, bz, 1.4, 1.8, { color: GLOW });
    }
  }
  const skull = h.model(m.skull[0]);
  skull.position.set(0, 8.7, -0.2);
  arch.add(skull);
  const eye = new THREE.Mesh(coldEyes(), new THREE.MeshBasicMaterial({ color: FIRE, fog: false, toneMapped: false }));
  eye.position.set(0, 8.7, -1.1);
  arch.add(eye);
  for (const side of [-1, 1]) {
    const chain = h.model(m.chains[1]);
    chain.position.set(side * 2.7, 8.6, 0.4);
    chain.scale.setScalar(0.7);
    arch.add(chain);
  }
  const { g, mat } = curtain(span + 0.6, 6.6, h.time);
  frame.add(g);
  // The trench it burns out of stays, cooling, when the curtain is gone.
  const trench = new THREE.Mesh(trenchStrip(span + 0.4, 0.62, 0.075), new THREE.MeshBasicMaterial({ color: MAGMA.fireDeep, fog: false, toneMapped: false }));
  const lip = new THREE.Mesh(trenchStrip(span + 0.8, 0.88, 0.06), new THREE.MeshBasicMaterial({ color: 0x120a09 }));
  frame.add(lip, trench);
  h.group.add(frame, arch);
  h.halo(w.x - h.OX, y + 3, w.z - h.OZ, span * 0.8, FIRE, 0.16, 0.3);
  const cold = new THREE.Color(0x2a100a);
  const hot = new THREE.Color(MAGMA.fireDeep);
  return {
    frame,
    eye,
    arch,
    top: 9.6,
    /** `shut` 1 burning across the way, 0 died down to the trench. */
    set(shut) {
      g.visible = shut > 0.03;
      mat.uniforms.uShut.value = shut;
      eye.visible = shut < 0.5;
      trench.material.color.copy(cold).lerp(hot, shut);
    },
  };
}

/** The Emberdeep as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildEmberdeep(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: DEEP,
    mood: MOOD,
    moodBoss: MOOD_LORD,
    dress,
    walls,
    paint,
    skin: { head: MARKS_GLSL, body: SKIN, uniforms: { uHeart: { value: new THREE.Vector2(V.ox + CRUCIBLE.x, V.oz + CRUCIBLE.z) } } },
    ward,
    seat: { x: CRUCIBLE.x, z: CRUCIBLE.z, hw: 10, hd: 8 },
    words: {
      opens: 'The curtain of fire dies',
      again: (name) => `${name}: its cinderkin stand again, and the fire is up.`,
      held: (name, left) => `The fire will not let you through. ${left} of the cinderkin of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: FIRE,
    dust: MAGMA.ash,
    light: 0xff7a2a,
  });
}
