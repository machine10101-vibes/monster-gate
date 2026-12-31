import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { RIMEWAKE } from '../data/grandBosses.js';
import { RIMEWAKE_DEN } from '../data/lowDens.js';
import { RIME } from '../data/lowBosses.js';
import { buildRimeLand } from './rimeLand.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildFallenShield, buildFloeSlabs, buildHarpoons, buildHoweSeat, buildHullSide, buildIceBlades, buildIceBulge, buildIceFringe, buildMast, buildOars,
  buildOilBasket, buildProw, buildRimeLitter, buildRuneStone, buildShieldWall, buildSitter, buildStemGate, buildStores, buildWhaleRibs,
} from './rimeProps.js';

/**
 * The Rimewake, under the frozen mere of Icewind Reach, where Jarl Hrodvar's crew went down after him (src/data/lowDens.js):
 *
 *   the strand    black shingle frozen fast, the ship's stores hauled up on it, a hole beside it the walrus comes up by
 *   the hall      her sides still standing against the ice, ribs, strakes and shields, her planks laid down the middle
 *   the howe      her stern stood up for a seat at the edge of the black water, a ship of runes in the floor before it
 *   the wards     the crew's own shields locked across the way, which sink into the ice when that crew is down
 */
const V = RIMEWAKE_DEN;
const TEAL = 0x3cc8be;
const OIL = 0xffa24a;
const SEAT = { x: 80, z: 43.4 };

/** The halls, green light come down through ice, and the jarl's own, darker and with more of the fires in it. */
const MOOD = { fog: 0x123640, bg: 0x061418, near: 24, far: 92, sky: 0xcfe8e6, ground: 0x3f7078, hemi: 1.6, sun: 0xe0f0ec, sunI: 1.05 };
const MOOD_JARL = { fog: 0x0e2c3c, bg: 0x04101a, near: 30, far: 112, sky: 0xc8e2ec, ground: 0x3c6880, hemi: 1.6, sun: 0xdcecf4, sunI: 1.15 };

/** Every model of the Rimewake, made once, the first time a hunter goes in. */
const makeModels = () => ({
  hull: [1, 2, 3, 4].map((s) => buildHullSide(s)),
  prow: [buildProw(1, 6.4), buildProw(2, 7.4)],
  blades: [buildIceBlades(1), buildIceBlades(2, 3.2), buildIceBlades(3, 1.7)],
  bulges: [1, 2, 3, 4, 5].map((s) => buildIceBulge(s)),
  fringe: [1, 2, 3].map((s) => buildIceFringe(s)),
  slabs: [1, 2, 3].map((s) => buildFloeSlabs(s)),
  runes: [buildRuneStone(1, 3.2), buildRuneStone(2, 4), buildRuneStone(3, 2.7), buildRuneStone(4, 3.6)],
  basket: [buildOilBasket(1)],
  stores: [1, 2, 3].map((s) => buildStores(s)),
  oars: [buildOars(1), buildOars(2)],
  mast: [buildMast(1), buildMast(2, 8)],
  ribs: [buildWhaleRibs(1), buildWhaleRibs(2, 5)],
  harpoons: [buildHarpoons(1), buildHarpoons(2)],
  sitters: [1, 2, 3].map((s) => buildSitter(s)),
  shields: [1, 2, 3].map((s) => buildFallenShield(s)),
  litter: [1, 2, 3].map((s) => buildRimeLitter(s)),
  wall: [1, 2, 3].map((s) => buildShieldWall(s)),
  gate: [buildStemGate()],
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
  const basket = (s = 1) => (lx, y, lz, yaw) => {
    h.put(m.basket[0], lx, y - 0.02, lz, yaw, s);
    h.fire(lx, y + 1.6 * s, lz, 0.85 * s, 1.25 * s, { r: 11, k: 1.35, sparks: 7 });
  };
  /** Ice with light in it. */
  const blades = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.blades), lx, y - 0.06, lz, yaw + q, s);
    h.lamp(lx, 1.2, lz, TEAL, 6, 0.6);
    h.halo(lx, y + 1, lz, 2.4 * s, TEAL, 0.1);
  };
  const rune = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.runes), lx, y - 0.05, lz, yaw, s);
    h.lamp(lx + Math.sin(yaw) * 1.2, 2, lz + Math.cos(yaw) * 1.2, TEAL, 6.5, 0.85);
    h.halo(lx + Math.sin(yaw) * 0.4, y + 1.9 * s, lz + Math.cos(yaw) * 0.4, 2.2, TEAL, 0.12);
    h.motes(lx, y + 1, lz, { r: 0.9, rise: 2.6, n: 7, color: 0x8ff0e4, size: 0.06, speed: 0.12, sway: 0.5 });
  };
  /** Broken floe round a hole in the ice. */
  const rim = (room, r, n) => {
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * Math.PI * 2;
      const [lx, lz] = [room.x + Math.cos(a) * r, room.z + Math.sin(a) * r];
      if (h.isOpen(Math.floor(lx), Math.floor(lz))) h.put(next(m.slabs), lx, h.sample(lx, lz) - 0.02, lz, Math.atan2(-Math.cos(a), -Math.sin(a)), 0.7 + (k % 3) * 0.12);
    }
  };

  /* the way in */
  for (const s of [-1, 1]) basket(0.95)(V.gate.x + s * 4.4, h.sample(V.gate.x + s * 4.4, V.gate.z - 3), V.gate.z - 3, 0);
  h.stand(R.door, 2.7, 1.2, 1, plain(m.shields));
  h.stand(R.door, 0.4, 1.2, 1, blades(0.7));

  /* the strand: what they saved, hauled up out of the water's reach */
  h.stand(R.strand, -2.5, 2.7, 2.6, plain(m.prow, 0.92), { solid: 1.7, gap: 1.2 });
  h.stand(R.strand, 2.5, 2, 1.6, plain(m.mast), { solid: 0.8 });
  for (const a of [Math.PI, 0.95, 1.9]) h.stand(R.strand, a, 1.7, 1.4, plain(m.stores), { solid: 1.1, gap: 1.2 });
  for (const a of [0.55, 2.86, -0.95, -2.05]) h.stand(R.strand, a, 1.7, 1, basket(1));
  for (const a of [1.3, -2.9, -0.62]) h.stand(R.strand, a, 1.3, 1.2, blades(0.95));
  h.stand(R.strand, 2.15, 1.5, 1.3, plain(m.oars), { solid: 1 });
  for (const a of [0.72, -2.24]) h.stand(R.strand, a, 1.2, 0.9, plain(m.sitters), { solid: 0.7 });

  /* the walrus's floe: bones, and what was thrown at him */
  for (const a of [1.75, -1.9, 2.5]) h.stand(R.floe, a, 2.5, 2, plain(m.ribs, 0.95), { solid: 1.4, gap: 1 });
  for (const a of [1.15, -2.4]) h.stand(R.floe, a, 1.4, 1, plain(m.harpoons), { solid: 0.7 });
  for (const a of [2.1, -1.35, 1.45]) h.stand(R.floe, a, 1.5, 1, basket(1), { gap: 1 });
  for (const a of [-1.62, 2.8, -2.14, 0.9]) h.stand(R.floe, a, 1.3, 1.2, blades(1), { gap: 0.8 });
  rim(R.breach, 6.9, 15);
  h.lamp(R.breach.x, 0.6, R.breach.z, TEAL, 11, 1);
  h.halo(R.breach.x, h.sample(R.floe.x, R.floe.z) + 0.6, R.breach.z, 6, TEAL, 0.12);

  /* the Longship Hall: her sides either hand, the mast by the way out, fires down the middle of each bench */
  for (const a of [0.42, 0.74, 1.06, 2.72, 2.4, 2.08, -0.34, -0.68, -1.02, -2.82, -2.48, -2.14]) h.stand(R.hall, a, 1.2, 2.1, plain(m.hull, 1), { solid: 1.5, gap: 1 });
  for (const a of [0.58, 2.56, -0.5, -2.64]) h.stand(R.hall, a, 3.6, 1, basket(1.05));
  for (const a of [0.08, 1.32, 1.84]) h.stand(R.hall, a, 1.6, 1.2, plain(m.stores), { solid: 1, gap: 1 });
  h.stand(R.hall, -1.98, 3.4, 1.3, plain(m.mast.slice(1)), { solid: 0.8 });
  for (const a of [0.9, -2.3, -0.86]) h.stand(R.hall, a, 3.4, 0.9, plain(m.sitters), { solid: 0.7 });
  for (const a of [2.24, -1.2]) h.stand(R.hall, a, 3.4, 0.9, plain(m.shields), { solid: 0.5 });

  /* the Rune Hollow: stones for those who drowned, more of them than the crew */
  for (const a of [Math.PI, 2.55, 1.95, 1.3, -2.55, -1.95, -1.3, 0.75, -0.78]) h.stand(R.runes, a, 1.4, 1, rune(0.92 + (q % 3) * 0.08), { solid: 0.8, gap: 0.8 });
  for (const a of [2.26, -2.26]) h.stand(R.runes, a, 1.4, 0.9, basket(0.9), { gap: 0.8 });

  /* the Jarl's Howe */
  buildSeat(h);
  for (const a of [0.1, 3.04, 0.42, 2.72]) h.stand(R.howe, a, 2.6, 2.6, plain(m.prow, 1.02), { solid: 1.8, gap: 1.4 });
  for (const a of [0.26, 2.88, 0.66, 2.48, 0.98, 2.16, -0.2, -2.94]) h.stand(R.howe, a, 1.4, 2.1, plain(m.hull, 1.05), { solid: 1.5, gap: 1.2 });
  for (const a of [0.34, 2.8, 0.82, 2.32, -0.08, -3.06]) h.stand(R.howe, a, 4.4, 1.2, basket(1.25), { gap: 1.4 });
  for (const a of [-0.38, -2.76, 1.18, 1.96]) h.stand(R.howe, a, 2, 1.2, rune(1.15), { solid: 0.9 });
  for (const a of [-0.55, -2.6]) h.stand(R.howe, a, 1.8, 1.5, blades(1.35), { solid: 1 });
  for (const a of [0.54, 2.6]) h.stand(R.howe, a, 4, 0.9, plain(m.sitters), { solid: 0.7 });
  rim(R.deep, 10.2, 22);
  h.lamp(R.deep.x, 0.8, R.deep.z, TEAL, 15, 1.1);

  // Ice pushed up at the foot of the walls down the ways between.
  V.tunnels.forEach(([a, b, hw], t) => {
    const [A, B] = [R[a], R[b]];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const [ux, uz] = [(B.x - A.x) / L, (B.z - A.z) / L];
    for (let s = A.r + 4.5, k = 0; s < L - B.r - 3; s += 6.5, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const [lx, lz] = [A.x + ux * s - uz * side * (hw - 0.2), A.z + uz * s + ux * side * (hw - 0.2)];
      if (h.claim(lx, lz, 0.6, { solid: 0.5, gap: 1.3 })) blades(0.5)(lx, h.sample(lx, lz), lz, 0);
    }
  });
  for (const [room, k, color] of [[R.strand, 0.45, TEAL], [R.floe, 0.4, TEAL], [R.hall, 0.6, OIL], [R.runes, 0.6, TEAL], [R.howe, 0.5, TEAL]]) h.shed(room.x, room.z, color, room.r * 1.15, k);
  for (const [room, n] of [[R.strand, 7], [R.floe, 6], [R.hall, 9], [R.runes, 3], [R.howe, 10]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 9) * 6.283;
    const d = room.r * (0.25 + hash3(k, room.z, 3, 9) * 0.6);
    h.stand({ ...room, r: d }, a, 0, 0.6, (lx, y, lz, yaw) => h.put(next(m.litter), lx, y + 0.01, lz, yaw + k, 1 + (k % 3) * 0.25), { solid: 0, gap: 0 });
  }
}

/** The jarl's seat, the black water behind it. Nobody walks through it. */
function buildSeat(h) {
  const { x, z } = SEAT;
  const y = h.sample(x, z + 7);
  h.one('rimewake-seat', buildHoweSeat(), x, y - 0.08, z);
  for (let dx = -4.6; dx <= 4.61; dx += 1.15) for (let dz = -2.4; dz <= 2.7; dz += 1.25) h.solid(x + dx, z + dz, 0.9);
  h.hold(x, z, 6.4);
  h.lamp(x, 4, z + 4.5, OIL, 10, 1);
  h.halo(x, y + 4, z + 0.4, 6, TEAL, 0.12);
  h.motes(x, y + 0.6, z + 1, { r: 4.5, rise: 6, n: 34, color: 0xa8f0ea, size: 0.07, speed: 0.1, sway: 0.9 });
  const m = M();
  for (const s of [-1, 1]) {
    const [bx, bz] = [x + s * 6.6, z + 3.6];
    h.put(m.basket[0], bx, y - 0.03, bz, 0, 1.4);
    h.fire(bx, y + 2.24, bz, 1.2, 1.9, { r: 12, sparks: 10 });
    h.solid(bx, bz, 1);
  }
}

/** What stands out of the walls: shoulders of old meltwater, icicles from the brow, blades at the foot. */
function walls(h, s) {
  const m = M();
  if (s.n < 0.2 && s.room(s.x, s.z, 3.4)) h.put(m.bulges[Math.floor(s.v * 5)], s.x + s.nx * 0.1, s.base - 0.15, s.z + s.nz * 0.1, s.yaw + (s.v - 0.5) * 0.4, 0.75 + ((s.n * 53) % 1) * 0.45);
  else if (s.n > 0.62 && s.h - s.base > 2.4 && s.room(s.x, s.z, 2)) h.put(m.fringe[Math.floor(s.v * 3)], s.x + s.nx * 0.62, s.h - 0.04, s.z + s.nz * 0.62, s.yaw, 0.9 + s.v * 0.4);
  else if (s.n > 0.42 && s.n < 0.5 && s.room(s.x, s.z, 3)) h.put(m.blades[2], s.x + s.nx * 0.2, s.base - 0.1, s.z + s.nz * 0.2, s.v * 6, 0.45 + s.v * 0.35);
}

/** One wall of shields: her stems leant together over the way, and the crew's shields locked across under them. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const m = M();
  const frame = new THREE.Group();
  frame.name = `rimewake-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from the shields, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'rimewake-stems';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  arch.add(h.model(m.gate[0]));
  for (const side of [-1, 1]) {
    h.hold(...at(side * 5.4, -w.mouth), 1.5, 1.1);
    const [bx, bz] = at(side * 7.6, -w.mouth - 1.2);
    if (h.claim(bx, bz, 0.9, { gap: 0 })) {
      h.put(m.basket[0], bx, y - 0.02, bz, 0, 1.05);
      h.fire(bx, y + 1.68, bz, 0.9, 1.3, { r: 10 });
    }
  }
  const n = 5;
  const wide = (w.half * 2 + 0.4) / n;
  const parts = Array.from({ length: n }, (_, k) => {
    const part = h.model(m.wall[k % 3]);
    part.position.set((k - (n - 1) / 2) * wide, 0, k % 2 ? 0.2 : -0.1);
    part.scale.setScalar(wide / 1.9);
    frame.add(part);
    return part;
  });
  h.group.add(frame, arch);
  h.halo(w.x - h.OX, y + 1.2, w.z - h.OZ, w.half, TEAL, 0.12);
  return {
    frame,
    arch,
    top: 8.4,
    /** `shut` 1 the shields up across the way, 0 gone down into the ice, the middle ones first. */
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

/** The Rimewake as one of the game's dens. `buildCasDen` is passed in (it imports this file). */
export function buildRimewake(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: RIMEWAKE,
    mood: MOOD,
    moodBoss: MOOD_JARL,
    dress,
    walls,
    land: buildRimeLand,
    ward,
    seat: { x: SEAT.x, z: SEAT.z, hw: 7.6, hd: 6 },
    words: {
      opens: 'The shield wall breaks',
      again: (name) => `${name}: its crew stands again, and the shields are locked.`,
      held: (name, left) => `The shields hold. ${left} of the crew of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: RIME.light,
    dust: 0xc4d8dc,
    light: TEAL,
  });
}
