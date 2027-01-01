import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { UNDERCAP } from '../data/grandBosses.js';
import { UNDERCAP_DEN } from '../data/lowCasDens.js';
import { SPORE } from '../data/lowCasBosses.js';
import { buildUndercapLand } from './undercapLand.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildCakeTable, buildCrookLamp, buildGuests, buildHedge, buildHedgeGate, buildMarketGoods, buildMootBench, buildReeveSeat, buildRoot, buildRootFringe, buildRotlights,
  buildShelves, buildSleepers, buildSmithy, buildStall, buildToadHouse, buildToadstool, buildUndercapLitter, buildVillageWell, buildWallowWeed, buildWeddingArch,
} from './undercapProps.js';

/**
 * The Undercap, under the Hollow Stump east of Thalindel, where the village of Mossbury lay down (src/data/lowCasDens.js):
 *
 *   the green     mown in bands round the well, the stalls set out on it for market day, which is every day
 *   the wallow    mud, and the smithy at the back of it with a place by the hearth the size of a toad
 *   the row       a street of cottages that grew where the cottages were, a lamp before every door
 *   the ring      sixty chairs with a hat on each, an arch, a cake that is chalk
 *   the moot      the cut face of a root as wide as a barn, the Reeve's stool in the heart of the bole, the bell over it
 *   the roots     a blue pool, and round it everybody who lived in Mossbury
 *   the wards     hedges of toadstools, shoulder to shoulder across the way, that draw down when that hall's folk are down
 */
const V = UNDERCAP_DEN;
const BLUE = 0x5aa8ff;
const WARM = 0xffb25a;
const SEAT = { x: 88, z: 41.4 };

/** The halls: lamplight on loam, blue in the dark of it. The Moot's is older and bluer. */
const MOOD = { fog: 0x1e222c, bg: 0x0a0c12, near: 24, far: 92, sky: 0xe6dcc8, ground: 0x4c5468, hemi: 1.5, sun: 0xffe4bc, sunI: 1.05 };
const MOOD_MOOT = { fog: 0x1a2436, bg: 0x080c16, near: 30, far: 112, sky: 0xd6dcec, ground: 0x42587c, hemi: 1.52, sun: 0xffe8cc, sunI: 1.1 };

/** Every model of the Undercap, made once, the first time a hunter goes in. */
const makeModels = () => ({
  tall: [buildToadstool(1, 3.4, 'red'), buildToadstool(2, 2.8, 'brown'), buildToadstool(3, 4.2, 'red'), buildToadstool(4, 3, 'ochre')],
  small: [buildToadstool(5, 1.3, 'red'), buildToadstool(6, 1.1, 'brown'), buildToadstool(7, 1.5, 'cream')],
  rot: [buildRotlights(1, 1), buildRotlights(2, 1.3), buildRotlights(3, 0.8)],
  shelves: [1, 2, 3].map((s) => buildShelves(s)),
  roots: [buildRoot(1), buildRoot(2, 4.8), buildRoot(3, 3.4), buildRoot(4, 4.2)],
  fringe: [1, 2, 3].map((s) => buildRootFringe(s)),
  litter: [1, 2, 3].map((s) => buildUndercapLitter(s)),
  houses: [buildToadHouse(3), buildToadHouse(1), buildToadHouse(2)],
  lamps: [buildCrookLamp(1), buildCrookLamp(2, 3.2)],
  stalls: [0, 1, 2, 3].map((s) => buildStall(s + 4)),
  well: [buildVillageWell()],
  goods: [1, 2, 3, 4].map((s) => buildMarketGoods(s)),
  weed: [1, 2, 3].map((s) => buildWallowWeed(s)),
  smithy: [buildSmithy()],
  guests: [1, 2, 3, 4].map((s) => buildGuests(s)),
  arch: [buildWeddingArch()],
  cake: [buildCakeTable()],
  benches: [1, 2, 3].map((s) => buildMootBench(s)),
  sleepers: [1, 2, 3, 4, 5].map((s) => buildSleepers(s)),
  hedge: [1, 2, 3].map((s) => buildHedge(s)),
  gate: [buildHedgeGate()],
});
let models = null;
const M = () => (models ||= makeModels());

function dress(h) {
  const R = h.room;
  const m = M();
  let q = 0;
  /** One of `list`, a different one each time. */
  const next = (list) => list[q++ % list.length];
  const plain = (list, scale = 1, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - 0.05, lz, yaw + turn, scale);
  /** A lamp on its crook: the light hangs out to one side of it. */
  const lamp = (s = 1) => (lx, y, lz, yaw) => {
    const k = q % 2;
    h.put(next(m.lamps), lx, y - 0.05, lz, yaw - Math.PI / 2, s);
    const [gx, gz] = [lx + Math.sin(yaw) * 0.62 * s, lz + Math.cos(yaw) * 0.62 * s];
    h.lamp(gx, 2.2 * s, gz, WARM, 11, 1.25);
    h.halo(gx, y + (k ? 2.6 : 2.3) * s, gz, 2.1, WARM, 0.3, 0.12);
    h.motes(gx, y + 1.9, gz, { r: 0.7, rise: 1, n: 5, color: 0xffe0a0, size: 0.05, speed: 0.1, sway: 0.7 });
  };
  const rot = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.rot), lx, y - 0.05, lz, yaw + q, s);
    h.lamp(lx, 0.9, lz, BLUE, 6, 0.75);
    h.halo(lx, y + 0.7 * s, lz, 1.9 * s, BLUE, 0.2, 0.1);
    h.motes(lx, y + 0.5, lz, { r: 0.8, rise: 2.4, n: 6, color: 0xa8d8ff, size: 0.055, speed: 0.1, sway: 0.5 });
  };
  const house = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.houses), lx, y - 0.08, lz, yaw, s);
    const [gx, gz] = [lx + Math.sin(yaw) * 2.9 * s, lz + Math.cos(yaw) * 2.9 * s];
    h.lamp(gx, 1.4, gz, WARM, 7, 0.8);
    for (const a of [-0.86, 0.86]) h.halo(lx + Math.sin(yaw + a) * 1.9 * s, y + 1.24 * s, lz + Math.cos(yaw + a) * 1.9 * s, 0.9, WARM, 0.24, 0.1);
  };
  const stall = (lx, y, lz, yaw) => {
    h.put(next(m.stalls), lx, y - 0.04, lz, yaw);
    h.lamp(lx + Math.sin(yaw) * 1.3, 1.7, lz + Math.cos(yaw) * 1.3, WARM, 7, 0.7);
  };

  /* the way in */
  for (const s of [-1, 1]) lamp(0.95)(V.gate.x + s * 4, h.sample(V.gate.x + s * 4, V.gate.z - 3), V.gate.z - 3, s * -1.2);
  h.stand(R.door, 2.7, 1.3, 1, plain(m.small));
  h.stand(R.door, 0.4, 1.2, 1, rot(0.8));

  /* the green, on market day */
  h.set(R.green.x + 4.6, R.green.z + 4.4, 1.5, 0, plain(m.well), { solid: 1.15, gap: 0.6 });
  for (const a of [Math.PI + 0.22, 2.62, 2.12, 0.28, 0.82]) h.stand(R.green, a, 2.7, 1.9, stall, { solid: 1.5, gap: 1.2 });
  for (const a of [2.9, 0.54, 1.15]) h.stand(R.green, a, 2, 1.1, plain(m.goods), { solid: 0.8, gap: 1 });
  for (const a of [2.38, 0.02, 1.9, -0.66, -2.44]) h.stand(R.green, a, 2.4, 0.7, lamp(1), { solid: 0.35, gap: 1 });
  for (const a of [-0.42, -2.72, -1.02]) h.stand(R.green, a, 2, 1.7, plain(m.tall, 0.94), { solid: 0.8, gap: 1 });
  for (const a of [-0.9, -2.2, 1.35]) h.stand(R.green, a, 1.2, 0.9, rot(1), { gap: 0.8 });

  /* the wallow: the smithy at the back, out of the mud */
  h.stand(R.wallow, -Math.PI / 2 - 0.05, 2.6, 3.2, (lx, y, lz, yaw) => {
    h.put(m.smithy[0], lx, y - 0.06, lz, yaw);
    h.lamp(lx + Math.sin(yaw) * 2, 2, lz + Math.cos(yaw) * 2, BLUE, 7, 0.7);
  }, { solid: 2.7, gap: 1 });
  for (const a of [-2.3, -0.84, 1.95, 1.3, 2.6]) h.stand(R.wallow, a, 1.5, 1.1, plain(m.weed), { solid: 0.5, gap: 0.8 });
  for (const a of [-0.55, 1.6, 2.28, -2.02]) h.stand(R.wallow, a, 1.9, 0.8, lamp(0.95), { solid: 0.35, gap: 0.8 });
  for (const a of [0.66, 0.98, -1.06]) h.stand(R.wallow, a, 1.9, 1.6, plain(m.tall.slice(1, 2).concat(m.tall.slice(3)), 0.9), { solid: 0.8, gap: 0.8 });
  for (const a of [2.9, -2.72]) h.stand(R.wallow, a, 1.2, 0.9, rot(1.1), { gap: 0.6 });
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7;
    const [lx, lz] = [R.mire.x + Math.cos(a) * 6.9, R.mire.z + Math.sin(a) * 6.9];
    if (h.isOpen(Math.floor(lx), Math.floor(lz)) && h.claim(lx, lz, 0.6, { solid: 0, gap: 0.6 })) plain(m.weed, 0.8 + (k % 3) * 0.12)(lx, h.sample(lx, lz), lz, a * 2);
  }

  /* Toadstool Row */
  for (const a of [Math.PI, 2.62, 2.1, -2.66, -0.34, 1.58, 0.74]) h.stand(R.row, a, 3.1, 2.7, house(1), { solid: 2.3, gap: 1.2 });
  for (const a of [2.88, 2.36, 1.86, -2.9, -0.6, 1.1, 0.46]) h.stand(R.row, a, 3, 0.6, lamp(1.05), { solid: 0.35, gap: 1 });
  for (const a of [1.34, -2.34, 1.0]) h.stand(R.row, a, 1.9, 1.1, plain(m.goods), { solid: 0.8, gap: 0.8 });
  for (const a of [-0.92, -2.1, 2.24]) h.stand(R.row, a, 1.3, 0.9, rot(1.1), { gap: 0.8 });
  for (const a of [-0.78, -2.26]) h.stand(R.row, a, 1.7, 1, plain(m.small), { solid: 0.4, gap: 0.8 });

  /* the Fairy Ring: the arch at the far side, the chairs either hand in rows, looking at it */
  const ring = R.ring;
  const toArch = -0.16;
  const at = (along, across) => [ring.x + Math.cos(toArch) * along - Math.sin(toArch) * across, ring.z + Math.sin(toArch) * along + Math.cos(toArch) * across];
  {
    const [lx, lz] = at(10.6, 0);
    const yaw = Math.atan2(ring.x - lx, ring.z - lz);
    const y = h.sample(lx, lz);
    h.put(m.arch[0], lx, y - 0.04, lz, yaw, 1.05);
    for (const s of [-1, 1]) h.solid(lx + Math.cos(yaw) * 1.85 * s, lz - Math.sin(yaw) * 1.85 * s, 0.5);
    h.hold(lx, lz, 2.6);
    h.lamp(lx - 0.8, 2.8, lz, BLUE, 9, 1);
    h.halo(lx, y + 3.6, lz, 2.2, BLUE, 0.3, 0.1);
    h.motes(lx, y + 1, lz, { r: 1.8, rise: 3.4, n: 18, color: 0xc8e4ff, size: 0.06, speed: 0.12, sway: 0.7 });
  }
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) for (const out of [9, 10.7]) {
    const [lx, lz] = at(-4.6 + k * 2.5, s * out * (1 - Math.abs(k - 2) * 0.03));
    if (h.isOpen(Math.floor(lx), Math.floor(lz + s)) && h.claim(lx, lz, 0.7, { solid: 0.7, gap: 0.6 })) plain(m.guests)(lx, h.sample(lx, lz), lz, Math.atan2(at(10, 0)[0] - lx, at(10, 0)[1] - lz));
  }
  // The ring itself: small ones, shoulder to shoulder. They step aside for nobody, and are stepped over.
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * Math.PI * 2 + hash3(k, 2, 0, 9) * 0.08;
    const r = 8.4 + (hash3(k, 3, 0, 9) - 0.5) * 0.6;
    const [lx, lz] = [ring.x + Math.cos(a) * r, ring.z + Math.sin(a) * r];
    h.put(m.small[k % 3], lx, h.sample(lx, lz) - 0.03, lz, k, 0.28 + hash3(k, 4, 0, 9) * 0.3);
  }
  h.stand(ring, 0.62, 2.4, 1.4, plain(m.cake), { solid: 1.1, gap: 0.8 });
  for (const a of [-0.72, 1.1, -1.66, 2.3, -2.3]) h.stand(ring, a, 1.3, 0.6, lamp(0.95), { solid: 0.3, gap: 0.6 });
  for (const a of [1.72, -1.14, 2.6]) h.stand(ring, a, 1.2, 0.9, rot(1), { gap: 0.6 });

  /* the Moot */
  buildSeat(h);
  for (const a of [0.1, 3.04, 0.5, 2.64, 0.86, 2.28, -0.3, -2.84]) h.stand(R.moot, a, 2.6, 2.5, (lx, y, lz, yaw) => h.put(next(m.roots), lx - Math.sin(yaw) * 1.5, y, lz - Math.cos(yaw) * 1.5, yaw, 1.15), { solid: 1.5, gap: 1.2 });
  for (const a of [0.3, 2.84, 0.68, 2.46, 1.14, 2.0, -0.1, -3.04]) h.stand(R.moot, a, 4.6, 0.8, lamp(1.25), { solid: 0.45, gap: 1.2 });
  for (const a of [0.3, 2.84, 0.68, 2.46, 1.06, 2.08]) h.stand(R.moot, a, 2, 1.3, plain(m.benches, 1.05), { solid: 0.9, gap: 1.2 });
  for (const a of [0.4, 2.74, -0.5, -2.64]) h.stand(R.moot, a, 2.2, 1.8, plain(m.tall, 1.15), { solid: 0.9, gap: 1 });
  for (const a of [0.0, 3.14, 0.78, 2.36, 1.3, 1.84, -0.62, -2.52]) h.stand(R.moot, a, 1.4, 1, rot(1.4), { gap: 0.8 });

  /* the Sleeping Roots: sixty-one of them, in twos, their feet to the water */
  const heart = R.heart;
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * Math.PI * 2 + 0.1;
    const [lx, lz] = [heart.x + Math.cos(a) * 11.1, heart.z + Math.sin(a) * 11.1];
    if (Math.sin(a) > 0.62 || !h.isOpen(Math.floor(lx), Math.floor(lz)) || !h.claim(lx, lz, 1, { solid: 1.05, gap: 0 })) continue;
    plain(m.sleepers)(lx, h.sample(lx, lz), lz, Math.atan2(heart.x - lx, heart.z - lz));
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.3;
    const [lx, lz] = [heart.x + Math.cos(a) * 12.9, heart.z + Math.sin(a) * 12.9];
    if (Math.sin(a) < 0.5 && h.isOpen(Math.floor(lx), Math.floor(lz)) && h.claim(lx, lz, 0.4, { solid: 0, gap: 0 })) rot(0.9)(lx, h.sample(lx, lz), lz, a);
  }
  h.lamp(heart.x, 0.8, heart.z, BLUE, 16, 1.4);
  h.halo(heart.x, h.sample(R.moot.x, R.moot.z) + 0.8, heart.z, 7.5, BLUE, 0.16);
  h.motes(heart.x, h.sample(R.moot.x, R.moot.z) - 0.2, heart.z, { r: 8, rise: 5, n: 50, color: 0xb0dcff, size: 0.07, speed: 0.07, sway: 1.1 });

  // Foxfire at the foot of the walls down the ways between, so that there is something to see by.
  V.tunnels.forEach(([a, b, hw], t) => {
    const [A, B] = [R[a], R[b]];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const [ux, uz] = [(B.x - A.x) / L, (B.z - A.z) / L];
    for (let s = A.r + 4.5, k = 0; s < L - B.r - 3; s += 6, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const [lx, lz] = [A.x + ux * s - uz * side * (hw - 0.2), A.z + uz * s + ux * side * (hw - 0.2)];
      if (h.claim(lx, lz, 0.6, { solid: 0.4, gap: 1.3 })) rot(0.7)(lx, h.sample(lx, lz), lz, 0);
    }
  });
  for (const [room, k, color] of [[R.green, 0.5, WARM], [R.wallow, 0.5, WARM], [R.row, 0.55, WARM], [ring, 0.45, WARM], [ring, 0.4, BLUE], [R.moot, 0.35, WARM], [R.moot, 0.4, BLUE]]) h.shed(room.x, room.z, color, room.r * 1.15, k);
  for (const [room, n] of [[R.green, 6], [R.wallow, 5], [R.row, 8], [ring, 4], [R.moot, 9]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 9) * 6.283;
    const d = room.r * (0.3 + hash3(k, room.z, 3, 9) * 0.6);
    h.stand({ ...room, r: d }, a, 0, 0.6, (lx, y, lz, yaw) => h.put(next(m.litter), lx, y + 0.01, lz, yaw + k, 1 + (k % 3) * 0.25), { solid: 0, gap: 0 });
  }
}

/** The Reeve's place, the pool behind it. Nobody walks through it. */
function buildSeat(h) {
  const { x, z } = SEAT;
  const y = h.sample(x, z + 7);
  h.one('undercap-seat', buildReeveSeat(), x, y - 0.06, z);
  for (let dx = -4.2; dx <= 4.21; dx += 1.05) for (let dz = -2.6; dz <= 1.8; dz += 1.1) h.solid(x + dx, z + dz, 0.9);
  for (const s of [-1, 1]) h.solid(x + s * 2.5, z + 2.1, 0.7);
  h.hold(x, z, 6);
  h.lamp(x, 4, z + 4, WARM, 12, 1.2);
  for (const s of [-1, 1]) h.halo(x + s * 1.9, y + 4.3, z + 1.5, 1.8, WARM, 0.32, 0.1);
  h.motes(x, y + 0.6, z + 2.4, { r: 4.5, rise: 6, n: 30, color: 0xffe6b0, size: 0.06, speed: 0.08, sway: 0.9 });
}

/** What stands out of the walls: brackets of fungus, roots over the brow, toadstools at the foot. */
function walls(h, s) {
  const m = M();
  if (s.n < 0.09 && s.kind !== 'row' && s.room(s.x, s.z, 3.6)) h.put(m.shelves[Math.floor(s.v * 3)], s.x + s.nx * 0.35, s.base - 0.1, s.z + s.nz * 0.35, s.yaw, 0.8 + ((s.n * 53) % 1) * 0.5);
  else if (s.n > 0.66 && s.h - s.base > 2.4 && s.room(s.x, s.z, 2)) h.put(m.fringe[Math.floor(s.v * 3)], s.x + s.nx * 0.6, s.h - 0.02, s.z + s.nz * 0.6, s.yaw, 0.75 + s.v * 0.4);
  else if (s.n > 0.4 && s.n < 0.52 && s.room(s.x, s.z, 2.8)) h.put(m.small[Math.floor(s.v * 3)], s.x + s.nx * 0.35, s.base - 0.05, s.z + s.nz * 0.35, s.v * 6, 0.5 + s.v * 0.5);
}

/** One hedge: a gateway of two roots over the way, and the toadstools shut across it under them. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const m = M();
  const frame = new THREE.Group();
  frame.name = `undercap-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from the hedge, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'undercap-gateway';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  arch.add(h.model(m.gate[0]));
  for (const side of [-1, 1]) {
    h.hold(...at(side * 5.5, -w.mouth), 1.6, 1.2);
    const [bx, bz] = at(side * 4.1, -w.mouth - 0.4);
    h.lamp(bx, 3.4, bz, WARM, 9, 1);
    h.halo(bx, y + 3.8, bz, 1.7, WARM, 0.3, 0.1);
  }
  const n = 5;
  const wide = (w.half * 2 + 0.4) / n;
  const parts = Array.from({ length: n }, (_, k) => {
    const part = h.model(m.hedge[k % 3]);
    part.position.set((k - (n - 1) / 2) * wide, 0, k % 2 ? 0.25 : -0.15);
    part.scale.setScalar(wide / 1.9);
    frame.add(part);
    return part;
  });
  h.group.add(frame, arch);
  h.halo(w.x - h.OX, y + 1, w.z - h.OZ, w.half, BLUE, 0.12);
  return {
    frame,
    arch,
    top: 7.4,
    /** `shut` 1 the hedge up across the way, 0 drawn down into the loam, the middle of it first. */
    set(shut) {
      parts.forEach((part, k) => {
        const late = Math.abs(k - (n - 1) / 2) * 0.16;
        const up = Math.max(0, Math.min(1, shut * 1.35 - 0.35 + late));
        part.position.y = shut >= 0.999 ? 0 : -4.2 * (1 - up);
        part.visible = part.position.y > -4.1;
      });
    },
  };
}

/** The Undercap as one of the game's dens. `buildCasDen` is passed in (it imports this file). */
export function buildUndercap(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: UNDERCAP,
    mood: MOOD,
    moodBoss: MOOD_MOOT,
    dress,
    walls,
    land: buildUndercapLand,
    ward,
    seat: { x: SEAT.x, z: SEAT.z, hw: 7.6, hd: 6 },
    words: {
      opens: 'The hedge draws back',
      again: (name) => `${name}: its folk are up again, and the hedge has closed.`,
      held: (name, left) => `The toadstools stand as thick as a hedge. ${left} of the folk of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: SPORE.glow,
    dust: SPORE.dust,
    light: WARM,
  });
}
