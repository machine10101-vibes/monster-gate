import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { HELL, HELLMAW, PIT, PIT_THRONE } from '../data/pitTyrant.js';
import { poolSheet, pourSheet } from './denCraft.js';
import { MASK_EYE } from './hellKit.js';
import { buildHellLand } from './hellLand.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildCell, buildFangRim, buildFangs, buildFirefall, buildGateMask, buildGateTusk, buildGiantRib, buildHellBowl, buildHellCage, buildHellChains,
  buildIronRack, buildJaw, buildLitter, buildPitOutcrop, buildPitPillar, buildPitThrone, buildPyre, buildSkullHeap, buildStandard, buildTrophyHorn,
} from './hellProps.js';

/**
 * The Hellmaw, under the Broken Seal in the ash country, where Malzagoth the Pit Tyrant sits (src/data/pitTyrant.js
 * and CAS_DENS.hellmaw in src/data/casindoraDens.js):
 *
 *   the halls     black rock with the red fire of the Pit running through it like blood, beating; horn grown up out of
 *                 the floor, chain and cages, cells let into the walls, a nave under the ribs of something enormous
 *   the jaws      two rows of fangs shut across the way out of each hall, which go down only when every demon of that
 *                 hall is down
 *   the throne    horn and iron at the head of the last hall, the mark of the Pit burning in the floor before it, a
 *                 lake of the same fire behind
 */
const V = HELLMAW;
const FIRE = HELL.fire;
const GLOW = 0xff4a48;
const CANDLE = 0xffa27a;
const VIOLET = 0xa060ff;

/** The halls, black rock under red light, and the Tyrant's own, the colour of a furnace seen through blood. */
const MOOD = { fog: 0x2c0a14, bg: 0x0c0306, near: 22, far: 88, sky: 0xf0d2cc, ground: 0x9c4450, hemi: 1.62, sun: 0xffd4c4, sunI: 0.95 };
const MOOD_TYRANT = { fog: 0x460c18, bg: 0x180408, near: 32, far: 116, sky: 0xffd8cc, ground: 0xb83c48, hemi: 1.66, sun: 0xffc8b4, sunI: 1.15 };

/* ------------------------------------------------------------ what stands where ------------------------------------------------------------ */

/** Every model of the Hellmaw, made once, the first time a hunter goes in. */
const makeModels = () => ({
  fangs: [buildFangs(1), buildFangs(2, 5.4, 7), buildFangs(3, 3.2, 5)],
  ribs: [buildGiantRib(1, 10), buildGiantRib(2, 11.5), buildGiantRib(3, 13)],
  heaps: [buildSkullHeap(1), buildSkullHeap(2, 1.2), buildSkullHeap(3, 1.8)],
  litter: [1, 2, 3].map((s) => buildLitter(s)),
  bowl: [buildHellBowl(1)],
  pillars: [buildPitPillar(1, 7), buildPitPillar(2, 8.4)],
  cages: [buildHellCage(1), buildHellCage(2)],
  cells: [buildCell(1), buildCell(2)],
  racks: [buildIronRack(1)],
  chains: [1, 2, 3].map((s) => buildHellChains(s)),
  standards: [buildStandard(1), buildStandard(2)],
  horns: [1, 2, 3, 4].map((s) => buildTrophyHorn(s)),
  pyre: [buildPyre(1)],
  falls: [buildFirefall(1)],
  rim: [buildFangRim(1), buildFangRim(2)],
  outcrops: [1, 2, 3, 4, 5].map((s) => buildPitOutcrop(s)),
  tusk: [buildGateTusk(1, -1), buildGateTusk(1)],
  mask: [buildGateMask()],
  jaw: [buildJaw(1, 7), buildJaw(2, 7)],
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
  /** Horn that grew up out of a crack, the fire still in the crack. */
  const fangs = (s) => (lx, y, lz, yaw) => {
    h.put(next(m.fangs), lx, y - 0.1, lz, yaw + q * 1.7, s);
    h.lamp(lx, 1, lz, FIRE, 6, 0.8);
    h.halo(lx, y + 0.7, lz, 2.8 * s, FIRE, 0.18, 0.25);
  };
  const bowl = (s = 1) => (lx, y, lz, yaw) => {
    h.put(m.bowl[0], lx, y - 0.03, lz, yaw, s);
    h.fire(lx, y + 1.62 * s, lz, 1.5 * s, 2 * s);
  };
  const heap = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.heaps), lx, y - 0.05, lz, yaw + (q % 3) * 0.4, s);
    h.halo(lx, y + 1.5 * s, lz, 1.8, CANDLE, 0.24, 0.35);
    h.lamp(lx, 1.6, lz, CANDLE, 5, 0.7);
  };
  const pillar = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.pillars), lx, y - 0.05, lz, yaw, s);
    h.halo(lx + Math.sin(yaw), y + 4.8 * s, lz + Math.cos(yaw), 1.8, FIRE, 0.2, 0.2);
    h.lamp(lx + Math.sin(yaw) * 1.2, 3, lz + Math.cos(yaw) * 1.2, FIRE, 6, 0.6);
  };
  /** A rib rises from the wall's foot and hooks in over the hall; the models curve toward +z. */
  const rib = (s = 1) => (lx, y, lz, yaw) => h.put(next(m.ribs), lx, y - 0.1, lz, yaw, s);
  const cage = (lx, y, lz, yaw) => {
    h.put(next(m.cages), lx, y - 0.05, lz, yaw + 0.7);
    h.halo(lx, y + 2.4, lz, 1.4, FIRE, 0.12, 0.3);
  };
  const cell = (lx, y, lz, yaw) => {
    h.put(next(m.cells), lx, y - 0.08, lz, yaw);
    const [fx, fz] = [lx + Math.sin(yaw) * 1.6, lz + Math.cos(yaw) * 1.6];
    h.lamp(fx, 1.8, fz, FIRE, 7.5, 1);
    h.halo(fx, y + 1.8, fz, 2.6, FIRE, 0.2, 0.3);
  };
  const standard = (s = 1) => (lx, y, lz, yaw) => h.put(next(m.standards), lx, y - 0.05, lz, yaw, s);
  const rack = plain(m.racks, 1, 0.03);
  const horn = (s = 1) => (lx, y, lz, yaw) => {
    const k = q % 2;
    h.put(next(m.horns), lx, y - 0.03, lz, yaw, s);
    h.lamp(lx, 2.2, lz, k ? VIOLET : FIRE, 5.5, 0.9);
    h.halo(lx, y + 2.6, lz, 2.2, k ? VIOLET : FIRE, 0.18);
    if (k) h.motes(lx, y + 1.4, lz, { r: 0.8, rise: 2.6, n: 12, color: 0xb890ff, size: 0.07, speed: 0.16, sway: 0.6 });
  };
  /** The mouth of a horned skull, the hellfire running out of it into its basin. */
  const fall = (lx, y, lz, yaw) => {
    h.put(m.falls[0], lx, y - 0.1, lz, yaw);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    pours.push({ x: h.OX + lx + s * 1.35, y: y + 0.38, z: h.OZ + lz + c * 1.35, yaw, w: 1.35, h: 4.7, out: 0.3 });
    const [fx, fz] = [lx + s * 2.6, lz + c * 2.6];
    h.lamp(fx, 2.4, fz, FIRE, 11, 1.5);
    h.halo(fx, y + 1, fz, 3.8, FIRE, 0.3, 0.2);
    h.halo(lx + s * 1.6, y + 6, lz + c * 1.6, 3.4, FIRE, 0.18, 0.2);
    h.motes(fx, y + 0.7, fz, { r: 1.2, rise: 3.6, n: 32, color: 0xff6a5a, size: 0.09, speed: 0.4, sway: 0.7 });
  };
  /** A pool of hellfire four metres across, fangs round it. It lies on the metre grid, so its place is rounded to it. */
  const pool = (room, turn) => {
    for (const nudge of [0, 0.12, -0.12, 0.26, -0.26, 0.42, -0.42]) for (const inset of [4.2, 5.4]) {
      const lx = Math.round(room.x + Math.cos(turn + nudge) * (room.r - inset));
      const lz = Math.round(room.z + Math.sin(turn + nudge) * (room.r - inset));
      if (!h.claim(lx, lz, 3, { gap: 1.6 })) continue;
      const y = h.sample(lx, lz);
      h.put(next(m.rim), lx, y - 0.05, lz, q * 1.3);
      for (let dz = -2; dz < 2; dz++) for (let dx = -2; dx < 2; dx++) if (Math.hypot(dx + 0.5, dz + 0.5) < 2.5) pools.push({ x: h.OX + lx + dx, y: y + 0.16, z: h.OZ + lz + dz });
      h.lamp(lx, 1.4, lz, FIRE, 9.5, 1.3);
      h.halo(lx, y + 0.9, lz, 3.6, FIRE, 0.24, 0.2);
      h.motes(lx, y + 0.3, lz, { r: 1.5, rise: 3.4, n: 22, color: 0xff5a50, size: 0.08, speed: 0.3, sway: 0.5 });
      return true;
    }
    return false;
  };

  /* the way in */
  for (const s of [-1, 1]) bowl(1.05)(V.gate.x + s * 5, h.sample(V.gate.x + s * 5, V.gate.z - 3), V.gate.z - 3, 0);
  h.stand(R.door, Math.PI - 0.5, 1.4, 1.1, fangs(0.6));
  h.stand(R.door, 0.5, 1.4, 1.1, heap(0.8));

  /* the Hall of Chains: pillars wound in it, irons hung on their racks, the first of the cages */
  for (const a of [0.02, 0.62, 2.52, Math.PI - 0.02, -0.55, -2.6]) h.stand(R.chains, a, 2.3, 1.7, pillar(0.94), { solid: 1.3 });
  for (const a of [0.34, 2.82]) pool(R.chains, a);
  for (const a of [-0.28, -2.86]) h.stand(R.chains, a, 1.4, 1.5, rack, { solid: 1.2 });
  for (const a of [0.98, 2.16, -0.86, -2.28]) h.stand(R.chains, a, 2, 1.6, cage, { solid: 0.8 });
  for (const a of [1.24, 1.9]) h.stand(R.chains, a, 1.8, 1.3, bowl(1));

  /* the Cages */
  for (const a of [-0.1, 0.62, 1.28, -0.74, 2.2, -2.2]) h.stand(R.cages, a, 2, 1.6, cage, { solid: 0.8, gap: 1 });
  h.stand(R.cages, 0.26, 1.1, 2.2, cell, { solid: 1.7, gap: 0.8 });
  h.stand(R.cages, -1.45, 1.1, 2.2, cell, { solid: 1.7, gap: 0.8 });
  for (const a of [-0.42, 1.7, -1.9]) h.stand(R.cages, a, 1.8, 1.4, heap(0.9), { gap: 0.8 });

  /* the Bone Nave: the ribs of something enormous close over the hall */
  for (const a of [0.0, 0.3, 0.62, Math.PI, 2.84, 2.52, -0.3, -0.62, -2.84, -2.52]) h.stand(R.nave, a, 1.4, 1.5, rib(0.95 + (q % 3) * 0.06), { solid: 1.2, gap: 1 });
  for (const a of [0.15, 2.99, -0.94, -2.2]) h.stand(R.nave, a, 2.4, 1.7, heap(1.1));
  for (const a of [0.46, 2.68, -0.46, -2.68]) h.stand(R.nave, a, 1.8, 1.3, bowl(1.05));
  for (const a of [0.96, 2.18]) pool(R.nave, a);
  for (const a of [1.22, 1.92]) h.stand(R.nave, a, 2, 1.7, fangs(0.9));

  /* the Black Pyre */
  h.stand(R.pyre, Math.PI, 5, 3, (lx, y, lz) => {
    h.put(m.pyre[0], lx, y - 0.05, lz, 0.3);
    h.fire(lx - 0.5, y + 1.7, lz + 0.3, 2.6, 4.2, { r: 13, k: 1.8, sparks: 60 });
    h.fire(lx + 0.8, y + 1.2, lz + 0.9, 1.7, 2.8, { r: 0, sparks: 20 });
    h.fire(lx + 0.2, y + 0.4, lz + 1.9, 1.8, 1.8, { r: 0, sparks: 14 });
    h.halo(lx, y + 3, lz, 7, FIRE, 0.24, 0.25);
    h.motes(lx, y + 5.4, lz, { r: 0.9, rise: 5, n: 26, color: 0x5a4448, size: 0.28, speed: 0.13, sway: 0.9 });
  }, { solid: 2.4, gap: 0.6 });
  for (const a of [1.2, 2.1, -1.2, -2.1]) h.stand(R.pyre, a, 1.9, 1.5, heap(1), { gap: 0.8 });
  for (const a of [1.65, -1.65]) h.stand(R.pyre, a, 1.4, 1.2, standard(0.9), { solid: 0.6, gap: 0.6 });
  for (const a of [0.7, -0.75, 2.6, -2.6]) h.stand(R.pyre, a, 2, 1.6, fangs(0.75), { gap: 0.8 });

  /* the Warden's Gaol: cells all round it, and his irons */
  for (const a of [0.02, 0.36, 2.78, 3.12, -0.34, -2.8, 0.72, 2.42, -0.7, -2.44]) h.stand(R.gaol, a, 1.05, 2.4, cell, { solid: 2, gap: 1.2 });
  for (const a of [1.02, 2.12]) h.stand(R.gaol, a, 1.6, 1.6, rack, { solid: 1.2 });
  for (const a of [-1.0, -2.14, 1.26, 1.88]) h.stand(R.gaol, a, 2.6, 1.7, cage, { solid: 0.8 });
  for (const a of [0.19, 2.95, -0.52, -2.62]) h.stand(R.gaol, a, 4.2, 1.4, pillar(0.86), { solid: 1.1 });
  for (const a of [0.54, 2.6, -0.16, -2.98]) h.stand(R.gaol, a, 3.6, 1.3, bowl(1.05));

  /* the Horn Reliquary: what he took off everyone who sat there before him */
  for (const a of [-0.1, 0.34, 0.8, 1.3, -0.56, -1.05, 2.1, -2.0]) h.stand(R.reliquary, a, 1.9, 1.4, horn(0.96 + (q % 3) * 0.1), { solid: 1.1, gap: 0.8 });
  for (const a of [0.12, 1.7, -1.5]) h.stand(R.reliquary, a, 1.3, 1.1, standard(0.9), { solid: 0.6, gap: 0.6 });

  /* the Pit Throne */
  buildSeat(h);
  for (const a of [-0.12, 0.14, 0.42, 0.7, Math.PI + 0.12, 3.0, 2.72, 2.44]) h.stand(R.throne, a, 1.5, 1.8, rib(1.12 + (q % 3) * 0.06), { solid: 1.4, gap: 1.2 });
  for (const a of [0.02, 3.12, 0.56, 2.58]) h.stand(R.throne, a, 1.3, 3, fall, { solid: 2.7 });
  for (const a of [0.28, 2.86, 0.86, 2.28]) h.stand(R.throne, a, 3, 1.5, bowl(1.25));
  for (const a of [-0.34, -2.8]) h.stand(R.throne, a, 2.6, 1.9, pillar(1.1), { solid: 1.4 });
  for (const a of [1.06, 2.08]) h.stand(R.throne, a, 2, 1.4, standard(1.1), { solid: 0.7 });
  for (const a of [1.24, 1.9]) h.stand(R.throne, a, 2.4, 1.8, heap(1.2));
  for (const s of [-1, 1]) {
    const by = (dx, dz, r, fn, more) => {
      const lx = PIT_THRONE.x + s * dx;
      const lz = PIT_THRONE.z + dz;
      if (h.claim(lx, lz, r, more)) fn(lx, h.sample(lx, lz), lz, s * -0.4);
    };
    by(9.6, 1.4, 1.5, standard(1.2), { solid: 0.7 });
    by(12.6, 3.6, 1.9, fangs(1.2));
    by(16.2, 4.4, 1.6, horn(1.2), { solid: 1.3 });
  }

  /* down the ways between: teeth of horn in the foot of each wall in turn, the fire showing under them */
  V.tunnels.forEach(([a, b, hw], t) => {
    const A = R[a];
    const B = R[b];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const ux = (B.x - A.x) / L;
    const uz = (B.z - A.z) / L;
    for (let s = A.r + 5, k = 0; s < L - B.r - 3; s += 6, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const lx = A.x + ux * s - uz * side * (hw - 0.2);
      const lz = A.z + uz * s + ux * side * (hw - 0.2);
      if (h.claim(lx, lz, 0.6, { solid: 0.5, gap: 1.3 })) fangs(0.44)(lx, h.sample(lx, lz), lz, 0);
    }
  });
  for (const [room, k, color] of [[R.chains, 0.6, FIRE], [R.cages, 0.5, GLOW], [R.nave, 0.7, FIRE], [R.pyre, 0.6, GLOW], [R.gaol, 0.7, FIRE], [R.reliquary, 0.4, VIOLET], [R.throne, 0.7, FIRE]]) h.shed(room.x, room.z, color, room.r * 1.15, k);
  // Bone and broken chain about the floors: nothing a hunter trips on.
  for (const [room, n] of [[R.chains, 5], [R.cages, 5], [R.nave, 7], [R.pyre, 4], [R.gaol, 6], [R.reliquary, 3], [R.throne, 9]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 9) * 6.283;
    const d = room.r * (0.25 + hash3(k, room.z, 3, 9) * 0.6);
    h.stand({ ...room, r: d }, a, 0, 0.6, (lx, y, lz, yaw) => h.put(next(m.litter), lx, y + 0.01, lz, yaw + k, 1 + (k % 3) * 0.3), { solid: 0, gap: 0 });
  }
  h.group.add(pourSheet(pours, 'hellfire', h.time, 'hellmaw-falls'), poolSheet(pools, 'hellfire', h.time, 'hellmaw-pools'));
}

/** The Pit Throne, a bowl of fire at each foot of its steps. Nobody walks through it. */
function buildSeat(h) {
  const { x, z } = PIT_THRONE;
  const y = h.sample(x, z + 7);
  h.one('hellmaw-throne', buildPitThrone(), x, y - 0.1, z);
  for (let dx = -6; dx <= 6.01; dx += 1.5) for (let dz = -3; dz <= 3.6; dz += 1.65) h.solid(x + dx, z + dz, 1);
  h.hold(x, z, 9);
  h.halo(x, y + 8, z + 0.6, 10, FIRE, 0.26, 0.2);
  h.lamp(x, 5, z + 6, FIRE, 13, 1.2);
  h.motes(x, y + 1, z + 1, { r: 6, rise: 9, n: 60, color: 0xff5048, size: 0.1, speed: 0.12, sway: 1 });
  const m = M();
  for (const s of [-1, 1]) {
    const [bx, bz] = [x + s * 8.4, z + 5];
    h.put(m.bowl[0], bx, y - 0.03, bz, 0, 1.5);
    h.fire(bx, y + 2.4, bz, 2.2, 3.2, { r: 13 });
    h.solid(bx, bz, 1.3);
  }
}

/** What stands out of the rock: shoulders of it split by the fire, chains hung over its edge, teeth at its foot. */
function walls(h, s) {
  const m = M();
  if (s.n < 0.17 && s.room(s.x, s.z, 3.4)) h.put(m.outcrops[Math.floor(s.v * 5)], s.x + s.nx * 0.1, s.base - 0.2, s.z + s.nz * 0.1, s.yaw + (s.v - 0.5) * 0.5, 0.8 + ((s.n * 53) % 1) * 0.6);
  else if (s.n > 0.76 && s.h - s.base > 4 && s.room(s.x, s.z, 3)) h.put(m.chains[Math.floor(s.v * 3)], s.x + s.nx * 0.5, s.h + 0.04, s.z + s.nz * 0.5, s.yaw, 0.9 + s.v * 0.4);
  else if (s.n > 0.4 && s.n < 0.48 && s.room(s.x, s.z, 3.4)) h.put(m.fangs[2], s.x + s.nx * 0.2, s.base - 0.1, s.z + s.nz * 0.2, s.v * 6, 0.5 + s.v * 0.4);
}

/* ------------------------------------------------------------ the jaws ------------------------------------------------------------ */

/** Flat faces from [x, y, z, k] points, `k` how brightly each is lit. */
function lit(points, idx) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, y, z]) => [x, y, z]), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(points.flatMap(([, , , k]) => [k, k, k]), 3));
  geo.setIndex(idx);
  return geo;
}
/** What burns in the eyes of the mask over a gate, a finger's breadth before them. */
const eyeShape = () => lit(
  [-1, 1].flatMap((s) => [[...MASK_EYE.mid, 1.4], ...MASK_EYE.rim.map((p, k) => [...p, k > 3 ? 1.1 : 0.8])].map(([x, y, z, k]) => [s * (x + (x - MASK_EYE.mid[0]) * 0.05), y + (y - MASK_EYE.mid[1]) * 0.08, z + 0.03, k])),
  [0, 7].flatMap((base) => Array.from({ length: 6 }, (_, k) => (base ? [base, base + 1 + k, base + 1 + ((k + 1) % 6)] : [base, base + 1 + ((k + 1) % 6), base + 1 + k])).flat()),
);
/** The split a jaw comes up by, `w` long and `d` across: torn edges burnt dark, the fire patchy between them. */
function splitShape(w, d) {
  const points = [];
  const idx = [];
  const n = 30;
  for (let k = 0; k <= n; k++) {
    const end = Math.min(1, k / 2.5, (n - k) / 2.5);
    for (const [j, z] of [-0.5, -0.3, 0, 0.3, 0.5].entries()) {
      const r = hash3(k, j, 7, 31);
      const rim = j % 4 === 0;
      points.push([(k / n - 0.5) * w, rim ? 0.02 : 0.03, z * d * (0.3 + 0.7 * end) * (0.82 + r * 0.36), rim ? 0.16 : (j === 2 ? 0.75 : 0.4) + r * 0.5]);
      if (k && j) {
        const b = (k - 1) * 5 + j;
        idx.push(b - 1, b, b + 5, b - 1, b + 5, b + 4);
      }
    }
  }
  return lit(points, idx);
}

/** One jaw: a tusk either side of the way, the Tyrant's own face chained between them, and two rows of fangs shut across it. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const m = M();
  const frame = new THREE.Group();
  frame.name = `hellmaw-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from the jaw, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'hellmaw-tusks';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  for (const side of [-1, 1]) {
    // Both hook in over the way and look to -z, where a hunter comes from.
    const tusk = h.model(m.tusk[side > 0 ? 1 : 0]);
    tusk.position.set(side * 5.4, -0.1, 0);
    if (side > 0) tusk.rotation.y = Math.PI;
    arch.add(tusk);
    h.hold(...at(side * 5.4, -w.mouth), 1.7, 1.4);
    const [bx, bz] = at(side * 7.9, -w.mouth - 1.4);
    if (h.claim(bx, bz, 1, { gap: 0 })) {
      h.put(m.bowl[0], bx, y - 0.03, bz, 0, 0.95);
      h.fire(bx, y + 1.55, bz, 1.4, 1.9);
    }
  }
  const mask = h.model(m.mask[0]);
  mask.position.set(0, 8.4, -0.3);
  mask.rotation.y = Math.PI;
  arch.add(mask);
  const eye = new THREE.Mesh(eyeShape(), new THREE.MeshBasicMaterial({ color: FIRE, vertexColors: true, fog: false, toneMapped: false }));
  eye.position.copy(mask.position);
  eye.rotation.y = Math.PI;
  arch.add(eye);
  // Two rows, a stride apart, hooked over each other. They go down one after the other into the split they came up by.
  const rows = [0, 1].map((k) => {
    const row = h.model(m.jaw[k]);
    row.position.z = k ? 0.55 : -0.55;
    row.rotation.y = k ? Math.PI : 0;
    row.scale.setScalar((w.half * 2 + 0.6) / 7.4);
    frame.add(row);
    return row;
  });
  const split = new THREE.Mesh(splitShape(w.half * 2 - 0.4, 1.9), new THREE.MeshBasicMaterial({ color: HELL.fireDeep, vertexColors: true, fog: false, toneMapped: false }));
  split.position.y = 0.05;
  frame.add(split);
  h.group.add(frame, arch);
  h.halo(w.x - h.OX, y + 1.4, w.z - h.OZ, w.half * 1.2, FIRE, 0.2, 0.25);
  const cold = new THREE.Color(0x24080e);
  const hot = new THREE.Color(HELL.fireDeep);
  return {
    frame,
    eye,
    arch,
    top: 9.6,
    /** `shut` 1 the fangs up across the way, 0 gone down into the floor. */
    set(shut) {
      rows.forEach((row, k) => {
        const up = Math.max(0, Math.min(1, shut * 1.35 - k * 0.35));
        row.position.y = -6.9 * (1 - up);
        row.visible = up > 0.02;
      });
      split.material.color.copy(cold).lerp(hot, shut);
    },
  };
}

/** The Hellmaw as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildHellmaw(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: PIT,
    mood: MOOD,
    moodBoss: MOOD_TYRANT,
    dress,
    walls,
    land: buildHellLand,
    ward,
    fire: { ramp: 'hell', color: GLOW, spark: 0xff5a48 },
    seat: { x: PIT_THRONE.x, z: PIT_THRONE.z, hw: 10, hd: 8 },
    words: {
      opens: 'The jaw comes open',
      again: (name) => `${name}: its demons stand again, and the jaw is shut.`,
      held: (name, left) => `The fangs will not let you through. ${left} of the demons of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: FIRE,
    dust: HELL.ash,
    light: GLOW,
  });
}
