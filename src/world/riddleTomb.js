import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { GREAT_SPHINX_RING, RIDDLETOMB, SPHINX_DAIS, SUN, TOMB } from '../data/greatSphinx.js';
import { lightShafts, lin, mistSheet, pourSheet } from './denCraft.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildAmphorae, buildCoffin, buildCouch, buildDais, buildDoorSlab, buildDrift, buildFalseDoor, buildGreatScarab, buildHanging, buildHoard, buildJackalShrine,
  buildJars, buildKing, buildLinenFrame, buildObelisk, buildPaintedPillar, buildPilaster, buildPylon, buildSandSpout, buildScale, buildSherds, buildSunBowl, buildWingedSun,
} from './tombProps.js';

/**
 * The Tomb of Riddles, under the Buried Sphinx in the southern dunes, where Ankharet the Great Sphinx lies
 * (src/data/greatSphinx.js and CAS_DENS.riddletomb in src/data/casindoraDens.js):
 *
 *   the halls    cut square and laid out by rule: painted pillars in rows, the walls painted from end to end, the
 *                dead's own furniture still where it was put, sand coming in wherever it has found a way
 *   the doors    one slab of stone across the way out of each hall, the Sphinx's eye cut in it, that sinks only when
 *                every guard of that hall is down
 *   the sanctum  kings in stone down both walls, the sun's own floor, a dais of gold and lapis, and behind it a pool
 *                with the moon in it that has no business being there
 */
const V = RIDDLETOMB;
const FIRE = 0xff9c3a;
const GOLD = SUN.sun;
const TURQ = 0x4ce0d0;
const MOON = 0xa8dcff;

/** The halls by lamplight, and the Sanctum, gold going up into blue dark. */
const MOOD = { fog: 0x2a1c0e, bg: 0x0d0804, near: 22, far: 88, sky: 0xf4e2c0, ground: 0x8e6c3c, hemi: 1.24, sun: 0xffe4b8, sunI: 0.75 };
const MOOD_SPHINX = { fog: 0x2c2632, bg: 0x0c0a12, near: 32, far: 116, sky: 0xfaeccc, ground: 0xa08048, hemi: 1.34, sun: 0xfff0cc, sunI: 1.0 };

/* ------------------------------------------------------------ what stands where ------------------------------------------------------------ */

/** Every model of the tomb, made once, the first time a hunter goes in. */
const makeModels = () => ({
  pillars: [buildPaintedPillar(1, 8), buildPaintedPillar(2, 8), buildPaintedPillar(3, 8)],
  great: [buildPaintedPillar(4, 11), buildPaintedPillar(5, 11)],
  pilasters: [1, 2, 3].map((s) => buildPilaster(s)),
  doors: [buildFalseDoor(1), buildFalseDoor(2)],
  hangings: [1, 2, 3, 4].map((s) => buildHanging(s)),
  kings: [1, 2, 3, 4].map((s) => buildKing(s)),
  jackals: [buildJackalShrine(1)],
  coffins: [1, 2, 3].map((s) => buildCoffin(s)),
  biers: [buildCoffin(4, false), buildCoffin(5, false)],
  jars: [buildJars(1), buildJars(2)],
  bigJars: [0, 1, 2, 3].map((s) => buildJars(s, 2)),
  couch: [buildCouch(1)],
  linen: [buildLinenFrame(1), buildLinenFrame(2)],
  bowl: [buildSunBowl(1)],
  obelisks: [buildObelisk(1, 7), buildObelisk(2, 10)],
  pots: [buildAmphorae(1), buildAmphorae(2), buildAmphorae(3)],
  hoards: [buildHoard(1, 1.5), buildHoard(2, 1.3), buildHoard(3, 1.8)],
  scale: [buildScale()],
  scarab: [buildGreatScarab(1)],
  drifts: [buildDrift(1), buildDrift(2, 2.6)],
  sherds: [1, 2, 3].map((s) => buildSherds(s)),
  spout: [buildSandSpout(1)],
  pylon: [buildPylon(1), buildPylon(2)],
  lintel: [buildWingedSun()],
});
let models = null;
const M = () => (models ||= makeModels());

function dress(h) {
  const R = h.room;
  const m = M();
  const pours = [];
  let q = 0;
  /** One of `list`, a different one each time. */
  const next = (list) => list[q++ % list.length];
  const plain = (list, scale = 1, sink = 0.04, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - sink, lz, yaw + turn, scale);
  /** Something set out by rule: `dx`, `dz` from the middle of a room, facing `yaw`. */
  const set = (room, dx, dz, yaw, r, fn, more) => {
    const [lx, lz] = [room.x + dx, room.z + dz];
    if (h.claim(lx, lz, r, { gap: 0.9, ...more })) fn(lx, h.sample(lx, lz), lz, yaw);
  };
  const grid = (room, xs, zs, r, fn, more) => { for (const dz of zs) for (const dx of xs) set(room, dx, dz, 0, r, fn, more); };
  /** Something with its back to a wall: `side` 'n', 'e', 'w' or 's', `along` it from the middle, `inset` metres out from it. */
  const wall = (room, side, along, inset, r, fn, more) => {
    const [ux, uz, yaw] = { n: [0, -1, 0], s: [0, 1, Math.PI], e: [1, 0, -Math.PI / 2], w: [-1, 0, Math.PI / 2] }[side];
    const [ax, az] = ux ? [0, along] : [along, 0];
    let far = 2;
    while (far < room.r + 4 && h.isOpen(Math.floor(room.x + ax + ux * far), Math.floor(room.z + az + uz * far))) far += 0.25;
    set(room, ax + ux * (far - inset), az + uz * (far - inset), yaw, r, fn, more);
  };
  const bowl = (s = 1, color = FIRE) => (lx, y, lz, yaw) => {
    h.put(m.bowl[0], lx, y - 0.03, lz, yaw, s);
    h.fire(lx, y + 1.78 * s, lz, 1.3 * s, 1.7 * s, { color });
  };
  const pillar = (list, s = 1) => (lx, y, lz) => h.put(next(list), lx, y - 0.04, lz, (q % 4) * 1.571, s);
  const jackal = (s = 1) => (lx, y, lz, yaw) => {
    h.put(m.jackals[0], lx, y - 0.03, lz, yaw, s);
    h.halo(lx + Math.sin(yaw), y + 4 * s, lz + Math.cos(yaw), 1.2, GOLD, 0.18, 0.1);
    h.lamp(lx + Math.sin(yaw) * 2, 2, lz + Math.cos(yaw) * 2, GOLD, 5, 0.5);
  };
  const jars = (list, s = 1) => (lx, y, lz, yaw) => {
    h.put(next(list), lx, y - 0.03, lz, yaw, s);
    h.halo(lx, y + 1.9 * s, lz, 1.8 * s, TURQ, 0.2, 0.1);
    h.lamp(lx + Math.sin(yaw), 1.8, lz + Math.cos(yaw), TURQ, 5.5, 0.8);
  };
  const obelisk = (k, s = 1) => (lx, y, lz) => {
    h.put(m.obelisks[k], lx, y - 0.04, lz, 0, s);
    h.lamp(lx, 3, lz, GOLD, 7, 0.9);
    h.halo(lx, y + (k ? 9.7 : 6.8) * s, lz, 1.8, GOLD, 0.34);
    h.halo(lx, y + 3 * s, lz, 2.6, FIRE, 0.12);
  };
  const hoard = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.hoards), lx, y - 0.05, lz, yaw + q, s);
    h.lamp(lx, 1.6, lz, GOLD, 6, 1);
    h.halo(lx, y + 1 * s, lz, 2.2 * s, GOLD, 0.2);
    h.motes(lx, y + 0.6, lz, { r: 1.1 * s, rise: 1.2, n: 9, color: 0xffe890, size: 0.08, speed: 0.16, sway: 0.2 });
  };
  const king = (s = 1) => (lx, y, lz, yaw) => {
    h.put(next(m.kings), lx, y - 0.05, lz, yaw, s);
    h.lamp(lx + Math.sin(yaw) * 3.4, 1.6, lz + Math.cos(yaw) * 3.4, FIRE, 6, 0.6);
  };
  /** Sand running out of a lion's mouth on to its own heap. */
  const spout = (s = 1) => (lx, y, lz, yaw) => {
    h.put(m.spout[0], lx, y - 0.05, lz, yaw, s);
    const [fx, fz] = [lx + Math.sin(yaw) * 1.3 * s, lz + Math.cos(yaw) * 1.3 * s];
    pours.push({ x: h.OX + fx, y: y + 0.7 * s, z: h.OZ + fz, yaw, w: 0.7 * s, h: 4.2 * s, out: 0.12 });
    h.motes(fx, y + 0.8, fz, { r: 0.9, rise: 1.5, n: 18, color: 0xe8c88c, size: 0.1, speed: 0.26, sway: 0.7 });
  };
  const scarab = (lx, y, lz, yaw) => {
    h.put(m.scarab[0], lx, y - 0.03, lz, yaw);
    h.halo(lx + Math.sin(yaw) * 1.4, y + 1.8, lz + Math.cos(yaw) * 1.4, 2.4, GOLD, 0.3, 0.1);
    h.lamp(lx + Math.sin(yaw) * 2, 2, lz + Math.cos(yaw) * 2, GOLD, 8, 1);
  };

  /* the Buried Stair */
  for (const s of [-1, 1]) bowl(1.05)(V.gate.x + s * 5, h.sample(V.gate.x + s * 5, V.gate.z - 3), V.gate.z - 3, 0);
  for (const s of [-1, 1]) set(R.door, s * 4.4, -3.6, 0, 1.3, plain(m.drifts, 0.6, 0.1, s), { gap: 0, solid: 0 });

  /* the Court of Jackals: they lie along the way in, one across from another */
  for (const s of [-1, 1]) {
    for (const dz of [9, 4.6, -4.6, -9.6]) set(R.court, s * 5.2, dz, s * -Math.PI / 2, 1.5, jackal(0.86), { gap: 0.4 });
    grid(R.court, [s * 11.4], [-11.4, -4, 4, 11.4], 1.4, pillar(m.pillars, 0.9), { solid: 1 });
    wall(R.court, 'n', s * 7.6, 0.9, 1.7, plain(m.doors), { solid: 1.5, gap: 0.4 });
    set(R.court, s * 8.4, -8, 0, 1, bowl(1));
    set(R.court, s * 8.4, 7.6, 0, 1, bowl(1));
  }
  wall(R.court, 'e', 0, 2.4, 2, scarab, { solid: 1.7 });
  for (const along of [-8, 8]) wall(R.court, 'e', along, 1, 1.1, plain(m.pots), { gap: 0.2 });

  /* the House of Linen, where they were wrapped */
  for (const along of [-6, -1.6, 3]) wall(R.linen, 'n', along, 1.3, 1.5, plain(m.linen), { solid: 1.2, gap: 0.2 });
  for (const [dx, dz] of [[-5.4, 3.6], [-5.4, -2.6], [0.6, 5.2]]) set(R.linen, dx, dz, dx < -1 ? 0.2 : -0.3, 1.8, (lx, y, lz, yaw) => {
    h.put(m.couch[0], lx, y - 0.03, lz, yaw);
    h.halo(lx, y + 1.6, lz, 2, TURQ, 0.14, 0.2);
  }, { solid: 1.5, gap: 0.3 });
  wall(R.linen, 'w', 0.6, 0.9, 1.6, jars(m.jars), { solid: 1.2, gap: 0.2 });
  for (const [dx, dz] of [[-7.4, -7], [-7.4, 7.2], [6.6, 7]]) set(R.linen, dx, dz, 0, 1.1, plain(m.pots), { gap: 0.2 });
  for (const [dx, dz] of [[-2.4, 1.6], [5.8, -6.4], [4.8, 6]]) set(R.linen, dx, dz, 0, 0.9, bowl(0.95), { gap: 0.4 });

  /* the Hall of Pillars */
  grid(R.pillars, [-13.4, -6.6, 6.6, 13.4], [-13.2, -6.6, 6.6, 13.2], 1.5, pillar(m.pillars), { solid: 1.1, gap: 0.6 });
  grid(R.pillars, [-13.4], [0], 1.5, pillar(m.pillars), { solid: 1.1 });
  for (const s of [-1, 1]) {
    for (const dz of [-10, 10]) set(R.pillars, s * 10, dz, 0, 1, bowl(1.1));
    set(R.pillars, s * 10, 3.6, 0, 1, bowl(1));
    wall(R.pillars, 'n', s * 10, 1, 1.8, spout(1), { solid: 1.5, gap: 0.4 });
    wall(R.pillars, s > 0 ? 'e' : 'w', -10, 0.9, 1.6, plain(m.doors), { solid: 1.4, gap: 0.3 });
    wall(R.pillars, s > 0 ? 'e' : 'w', 10, 0.9, 1.6, plain(m.doors), { solid: 1.4, gap: 0.3 });
  }
  for (const along of [-3.4, 3.4]) wall(R.pillars, 'w', along, 0.8, 1, plain(m.coffins), { solid: 0.9, gap: 0.2 });
  for (const [dx, dz] of [[-15.4, 15.4], [15.4, 15.4], [15.4, -15.4], [-15.4, -15.4]]) set(R.pillars, dx, dz, 0, 1.1, plain(m.pots), { gap: 0.2 });

  /* the Chamber of Jars: one of each as tall as a door, the rest on their benches */
  for (const [k, dx, dz] of [[0, 7.4, -6.4], [1, 2.6, -7.4], [2, 7.4, 6.4], [3, 2, 7.2]]) set(R.jars, dx, dz, dz < 0 ? 0 : -1.2, 1, (lx, y, lz, yaw) => {
    h.put(m.bigJars[k], lx, y - 0.03, lz, yaw);
    h.halo(lx + Math.sin(yaw) * 0.6, y + 2.8, lz + Math.cos(yaw) * 0.6, 2.2, TURQ, 0.24, 0.1);
    h.lamp(lx + Math.sin(yaw) * 1.6, 2.2, lz + Math.cos(yaw) * 1.6, TURQ, 7, 1.1);
  }, { solid: 0.9, gap: 0.3 });
  for (const along of [-3.6, 0, 3.6]) wall(R.jars, 'e', along, 0.9, 1.3, jars(m.jars), { solid: 1.1, gap: 0.2 });
  wall(R.jars, 'n', -3, 0.9, 1.3, jars(m.jars), { solid: 1.1, gap: 0.2 });
  for (const [dx, dz] of [[-7.6, -7.6], [-7.6, 7.8]]) set(R.jars, dx, dz, dz < 0 ? 0.5 : 2.4, 1.6, jackal(0.9), { gap: 0.2 });
  set(R.jars, 4.6, -3, 0, 0.9, bowl(0.95), { gap: 0.3 });

  /* the Hall of Scales */
  set(R.scales, 8.6, -9.4, -0.25, 3, (lx, y, lz, yaw) => {
    h.put(m.scale[0], lx, y - 0.04, lz, yaw);
    h.halo(lx + 3, y + 5, lz + 0.7, 2.6, 0xfff0c0, 0.4, 0.05);
    h.lamp(lx, 4, lz + 2.4, GOLD, 11, 1.5);
    h.motes(lx, y + 3, lz, { r: 3, rise: 3, n: 26, color: 0xffeab0, size: 0.07, speed: 0.12, sway: 0.5 });
  }, { solid: 2.2, gap: 0.3 });
  for (const along of [-13, -4.4, 4.6, 12.6]) wall(R.scales, 'e', along, 2.5, 2.2, king(0.72), { solid: 1.9, gap: 0.3 });
  for (const along of [-12.6, 12.6]) wall(R.scales, 'w', along, 2.5, 2.2, king(0.72), { solid: 1.9, gap: 0.3 });
  for (const along of [-7.4, -5.2, 5.2, 7.4]) wall(R.scales, 'w', along, 0.8, 1, plain(m.coffins), { solid: 0.9, gap: 0.1 });
  for (const along of [-13, -10.4, -7.8]) wall(R.scales, 'n', along, 0.8, 1, plain(m.coffins, 1.1), { solid: 0.9, gap: 0.1 });
  for (const s of [-1, 1]) {
    set(R.scales, s * 6.4, 9.4, 0, 1.2, obelisk(0), { solid: 0.9 });
    set(R.scales, s * 5.8, 4.4, 0, 1, bowl(1.1));
    set(R.scales, s * 10.4, 12, 0, 1, bowl(1.1));
  }
  set(R.scales, -6.4, -8.6, 0, 1.2, obelisk(0), { solid: 0.9 });
  set(R.scales, -10.6, -9.8, 0, 1, bowl(1.1));

  /* the Sealed Treasury */
  for (const [dx, dz, s] of [[-6.4, -6.2, 1.3], [-6.8, -1.4, 1], [-6.2, 3.6, 1.2], [-1.6, -6.8, 1.1], [3.4, -6.8, 1.2], [-2.6, 6.6, 1], [6.6, 6.4, 1]]) set(R.treasury, dx, dz, 0, 1.6, hoard(s), { solid: 1.4, gap: 0.2 });
  for (const [dx, dz] of [[-2.8, -2.8], [1.8, 5.6]]) set(R.treasury, dx, dz, 1.2, 1.9, plain(m.biers), { solid: 1.4, gap: 0.2 });
  for (const [dx, dz] of [[6.6, -6.6], [-6.8, 7]]) set(R.treasury, dx, dz, 0, 0.9, bowl(0.95), { gap: 0.2 });
  wall(R.treasury, 'n', 0.9, 0.8, 0.9, plain(m.coffins), { solid: 0.8, gap: 0 });

  /* the Sanctum of the Question */
  buildSeat(h);
  for (const side of ['e', 'w']) {
    for (const along of [-13.6, -4.6, 4.6, 13.6]) wall(R.sanctum, side, along, 2.9, 2.7, king(1), { solid: 2.4, gap: 0.6 });
    for (const along of [-9.1, 0, 9.1, 18]) wall(R.sanctum, side, along, 1.7, 1.6, pillar(m.great), { solid: 1.2, gap: 0.6 });
    for (const along of [-9.1, 0, 9.1]) wall(R.sanctum, side, along, 3.9, 0.9, bowl(1.1), { gap: 0.6 });
  }
  for (const s of [-1, 1]) {
    set(R.sanctum, s * 13.4, -21.6, 0, 1.9, spout(1.25), { solid: 1.7, gap: 0.4 });
    set(R.sanctum, s * 19.4, -20.4, 0, 1.7, obelisk(1), { solid: 1.3 });
    set(R.sanctum, s * 16.4, -17.6, 0, 1.2, bowl(1.4));
    set(R.sanctum, s * 9.6, 20.6, Math.PI, 1.6, jackal(1.1), { gap: 0.6 });
    set(R.sanctum, s * 14.6, 21, 0, 1.2, bowl(1.25));
    set(R.sanctum, s * 21, 21.6, 0, 1.3, plain(m.pots, 1.2), { gap: 0.2 });
  }

  /* down the ways between: a lamp in turn on either hand */
  V.tunnels.forEach(([a, b, hw], t) => {
    const A = R[a];
    const B = R[b];
    const L = Math.hypot(B.x - A.x, B.z - A.z);
    const ux = (B.x - A.x) / L;
    const uz = (B.z - A.z) / L;
    for (let s = A.r + 4.6, k = 0; s < L - B.r - 3; s += 6.4, k++) {
      const side = (k + t) % 2 ? 1 : -1;
      const lx = A.x + ux * s - uz * side * (hw - 0.8);
      const lz = A.z + uz * s + ux * side * (hw - 0.8);
      if (h.claim(lx, lz, 0.6, { solid: 0.5, gap: 1.2 })) bowl(0.62)(lx, h.sample(lx, lz), lz, 0);
    }
  });
  for (const [room, k, color] of [[R.court, 0.7, FIRE], [R.linen, 0.6, 0xffd8a0], [R.pillars, 0.7, FIRE], [R.jars, 0.6, TURQ], [R.scales, 0.8, GOLD], [R.treasury, 0.8, GOLD], [R.sanctum, 0.9, GOLD], [R.mirror, 1, MOON]]) h.shed(room.x, room.z, color, room.r * 1.2, k);
  for (const [room, n] of [[R.court, 5], [R.linen, 4], [R.pillars, 6], [R.jars, 4], [R.scales, 6], [R.treasury, 5], [R.sanctum, 7]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 12) * 6.283;
    const d = room.r * (0.25 + hash3(k, room.z, 3, 12) * 0.6);
    h.stand({ ...room, r: d }, a, 0, 0.6, (lx, y, lz, yaw) => h.put(next(m.sherds), lx, y + 0.01, lz, yaw + k, 1 + (k % 3) * 0.3), { solid: 0, gap: 0 });
  }
  h.group.add(pourSheet(pours, 'sand', h.time, 'riddletomb-sand'));

  // The moon comes down a shaft nobody has found the top of, on to the pool behind the dais.
  const y = h.sample(R.mirror.x, R.mirror.z + 9);
  const at = [h.OX + R.mirror.x, y, h.OZ + R.mirror.z];
  h.group.add(lightShafts([at[0] + 3, y + 26, at[2] - 8], [at[0], y - 0.4, at[2] + 1], [[1.6, 5, 0], [0.8, 2.4, 2.6], [0.6, 1.8, -3.2]], MOON, 0.24, h.time, 'riddletomb-moon'));
  h.group.add(mistSheet({ x: at[0], y: y + 0.2, z: at[2], w: 22, d: 22 }, { from: 0x24405c, to: 0x8cb8d8, k: 0.3 }, h.time, 'riddletomb-mist'));
  h.halo(R.mirror.x, y + 1.4, R.mirror.z, 9, MOON, 0.2, 0.05);
  h.lamp(R.mirror.x, 3, R.mirror.z + 6, MOON, 14, 1.2);
}

/** The dais, a bowl of fire at each foot of it. Nobody walks through it. */
function buildSeat(h) {
  const { x, z } = SPHINX_DAIS;
  const y = h.sample(x, z + 7);
  h.one('riddletomb-dais', buildDais(), x, y - 0.08, z);
  for (let dx = -8; dx <= 8.01; dx += 1.6) for (let dz = -3.2; dz <= 3.8; dz += 1.4) h.solid(x + dx, z + dz, 1);
  h.hold(x, z, 9.6);
  h.halo(x, y + 7.6, z + 1.6, 8, GOLD, 0.26, 0.08);
  h.halo(x, y + 7.6, z + 1.6, 3, 0xfff2c8, 0.2, 0.05);
  h.lamp(x, 6, z + 5, GOLD, 16, 1.5);
  h.motes(x, y + 2, z + 1, { r: 7, rise: 7, n: 50, color: 0xffeaa8, size: 0.08, speed: 0.08, sway: 0.7 });
  const m = M();
  for (const s of [-1, 1]) {
    const [bx, bz] = [x + s * 10.2, z + 4.4];
    h.put(m.bowl[0], bx, y - 0.03, bz, 0, 1.6);
    h.fire(bx, y + 2.84, bz, 2.2, 3, { r: 13, color: FIRE });
    h.solid(bx, bz, 1.2);
  }
}

/** What stands against the walls: pilasters by rule, linen hung over them, sand at their foot. */
function walls(h, s) {
  const m = M();
  const u = Math.abs(s.nz) > 0.5 ? s.x : s.z;
  const by = Math.floor(u) % 6 === 0;
  if (by && s.h - s.base > 3 && s.room(s.x, s.z, 3)) h.put(m.pilasters[Math.floor(s.v * 3)], s.x - s.nx * 0.24, s.base - 0.06, s.z - s.nz * 0.24, s.yaw, Math.min(1, (s.h - s.base) / 6.6));
  else if (s.n > 0.72 && s.h - s.base > 6 && Math.floor(u) % 6 === 3 && s.room(s.x, s.z, 2.4)) h.put(m.hangings[Math.floor(s.v * 4)], s.x + s.nx * 0.5, s.base + 6.2, s.z + s.nz * 0.5, s.yaw, 0.9 + s.v * 0.2);
  else if (s.n < 0.12 && s.room(s.x, s.z, 3)) h.put(m.drifts[Math.floor(s.v * 2)], s.x + s.nx * 0.5, s.base - 0.1, s.z + s.nz * 0.5, s.yaw + (s.v - 0.5) * 0.4, 0.5 + s.v * 0.5);
}

/**
 * How high the stone stands: cut to one height on each hand, low between the camera and a floor and climbing beyond it
 * in courses as straight as the masons left them.
 */
function rise({ x, z, cavern }, foot, shelf) {
  let north = 99;
  let south = 99;
  let side = 99;
  for (let d = 1; d <= 9; d++) {
    if (north === 99 && cavern(x, z - d)) north = d;
    if (south === 99 && cavern(x, z + d)) south = d;
    if (side === 99 && (cavern(x - d, z) || cavern(x + d, z))) side = d;
  }
  const S = V.rooms.find((r) => r.id === 'sanctum');
  const great = z < S.z + S.r - 4 && Math.abs(x - S.x) < S.r + 9;
  let up;
  if (north <= 5) up = 0;
  else if (south <= 7) up = (great ? 7 : 4) + (south > 3 ? 1 : 0);
  else if (side <= 7) up = (great ? 5 : 2) + (side > 3 ? 1 : 0);
  else up = great ? 7 : 4;
  return foot + shelf * up;
}

/* ------------------------------------------------------------ the stone ------------------------------------------------------------ */

const C = Object.fromEntries(Object.entries({
  floor: 0xa88860, pale: 0xc4a678, trod: 0xb89c72, sand: 0xdcb87c, green: 0x7c8c72, dark: 0x6c5a4c, gold: 0xc09848, edge: 0x7a5c3a, wet: 0x3a4450, moon: 0x7c8890,
  a: 0xb08a58, b: 0xbc9866, c: 0xa47e50, d: 0xc4a272,
}).map(([k, v]) => [k, lin(v)]));
const BEDS = [C.a, C.b, C.c, C.d];
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Sandstone laid by rule, the dune come in over it in drifts; the jars' room green with copper, the pool's stone wet. */
function paint({ x, z, open, foot, wet, kind, up, way, n, patch }) {
  if (wet) return { tile: TILE.STONE, rgb: C.wet, gain: 1 };
  if (!open) {
    const k = (0.62 + n * 0.08) * (1 + clamp01((up - 4) / 12) * 0.2);
    return { tile: TILE.SAND, rgb: BEDS[(Math.floor(x / 3) + Math.floor(z / 3) * 3) % 4].map((c) => c * k), gain: 1.2 };
  }
  let tile = TILE.SAND;
  let rgb = mix3(C.floor, C.pale, clamp01(patch * 1.4 - 0.3));
  if (kind === 'jars') rgb = mix3(rgb, C.green, 0.45);
  else if (kind === 'treasury') rgb = mix3(rgb, C.gold, 0.5);
  else if (kind === 'linen') rgb = mix3(rgb, C.pale, 0.5);
  else if (kind === 'mirror') rgb = mix3(rgb, C.moon, 0.7);
  else if (kind === 'sanctum') rgb = mix3(C.dark, C.floor, clamp01(0.35 + patch * 0.8));
  const drift = clamp01((patch + n * 0.16 - (kind === 'sanctum' ? 0.72 : 0.6)) * 6);
  rgb = mix3(rgb, C.sand, drift * 0.8);
  rgb = mix3(rgb, C.trod, 0.4 * Math.max(0, 1 - way / 3));
  if (foot) rgb = mix3(rgb, C.edge, 0.5);
  return { tile, rgb: rgb.map((c) => c * (0.7 + n * 0.07)), gain: 1.25 };
}

/** Over the stone: the courses and the paintings on the walls, the flags underfoot, the painted way, and the sun in the Sanctum's floor. */
const SKIN = `
  float gone = smoothstep(0.6, 0.72, vn(p * 0.5 + 13.0) * 0.6 + vn(p * 1.7) * 0.4);
  float lit = 0.26 + heat * 0.62;
  vec3 GOLDC = vec3(0.74, 0.42, 0.06); vec3 LAPIS = vec3(0.02, 0.055, 0.34); vec3 TURQ = vec3(0.02, 0.4, 0.36); vec3 CARN = vec3(0.5, 0.07, 0.025); vec3 LINEN = vec3(0.72, 0.62, 0.42); vec3 SOOT = vec3(0.012, 0.01, 0.016);
  if (kind > 0.5 && kind < 1.5) {
    // Blocks, each course breaking the joints of the one under it.
    float row = floor(p.y / 0.8); float at = p.x / 1.7 + mod(row, 2.0) * 0.5;
    float tone = h21(vec2(floor(at), row));
    dark = max(0.2 * tone, 0.46 * max(step(fract(p.y / 0.8), 0.12), step(fract(at), 0.06)));
    vec3 ink = vec3(0.0); float a = 0.0;
    if (p.y < 0.5) { ink = SOOT * 2.0; a = 0.8; }
    else if (p.y < 0.7) { ink = GOLDC; a = 1.0; }
    else if (p.y < 0.95) { ink = mod(floor(p.x / 0.4), 3.0) < 1.0 ? LAPIS : mod(floor(p.x / 0.4), 3.0) < 2.0 ? TURQ : CARN; a = step(0.12, fract(p.x / 0.4)); }
    else {
      // Two registers, the upper one larger: people of the river walking to the far end of the hall, letters between them.
      float up = step(3.7, p.y); float s = up > 0.5 ? 1.35 : 1.0; float base = up > 0.5 ? 4.0 : 1.15;
      vec2 g = vec2(mod(p.x, 1.6 * s) - 0.8 * s, p.y - base) / s; float id = h21(vec2(floor(p.x / (1.6 * s)), 3.0 + up * 5.0));
      g = floor(g * 10.0) / 10.0;
      if (g.y >= 0.0 && g.y < 2.3 && id < 0.6) {
        float beast = step(0.34, id);
        float hd = step(length(g - vec2(0.0, 1.7)), 0.18);
        if (beast > 0.5) hd = max(hd, max(step(abs(g.x - 0.22), 0.13) * step(abs(g.y - 1.66), 0.06), step(abs(g.x + 0.1), 0.06) * step(abs(g.y - 1.94), 0.13)));
        float wig = step(abs(g.x + 0.1), 0.1) * step(abs(g.y - 1.62), 0.22);
        float sun = step(length(g - vec2(0.0, 2.1)), 0.17) * step(0.46, id);
        float chest = step(1.0, g.y) * step(g.y, 1.46) * step(abs(g.x), 0.1 + (g.y - 1.0) * 0.44);
        float kilt = step(0.55, g.y) * step(g.y, 1.0) * step(-0.16, g.x) * step(g.x, 0.16 + (1.0 - g.y) * 0.4);
        float legs = step(g.y, 0.55) * max(step(abs(g.x + 0.12), 0.06), step(abs(g.x - 0.14 - (0.55 - g.y) * 0.24), 0.06));
        float arm = step(abs(g.y - 1.3), 0.05) * step(0.1, g.x) * step(g.x, 0.5);
        float staff = step(abs(g.x - 0.5), 0.05) * step(g.y, 1.9);
        vec3 skin = beast > 0.5 ? SOOT : id < 0.17 ? CARN * 0.8 : vec3(0.34, 0.16, 0.05);
        if (staff > 0.5) { ink = GOLDC; a = 1.0; }
        if (max(chest, max(legs, arm)) > 0.5) { ink = id < 0.17 || beast > 0.5 ? CARN * 0.7 : vec3(0.34, 0.16, 0.05); a = 1.0; }
        if (chest > 0.5 && g.y > 1.3) { ink = TURQ; a = 1.0; }
        if (kilt > 0.5) { ink = LINEN; a = 1.0; }
        if (hd > 0.5) { ink = skin; a = 1.0; }
        if (wig > 0.5) { ink = beast > 0.5 ? LAPIS : SOOT; a = 1.0; }
        if (sun > 0.5) { ink = mix(CARN, GOLDC, 0.4) * 1.3; a = 1.0; }
      } else if (g.y >= 0.0 && g.y < 2.2) {
        vec2 c = vec2(p.x / 0.5, (p.y - base) / 0.6); vec2 px = floor(fract(c) * vec2(5.0, 6.0)) - vec2(2.0, 0.0);
        float on = step(0.6, h21(floor(c) * 7.3 + vec2(abs(px.x), px.y) * 1.7)) * step(px.y, 4.5);
        if (abs(px.x) > 1.5) { ink = CARN * 0.6; a = step(1.5, px.x) * 0.6; } else { ink = h21(floor(c)) > 0.7 ? CARN : LAPIS; a = on; }
      }
      // The bands that rule them off.
      float b = up > 0.5 ? p.y - 7.3 : p.y - 3.45;
      if (abs(b) < 0.06 || abs(b - 0.4) < 0.06) { ink = GOLDC; a = 1.0; }
      else if (b > 0.0 && b < 0.36) { float z = abs(fract(p.x / 0.5) - 0.5) * 0.72; ink = b > z ? TURQ : LAPIS; a = 1.0; }
      if (p.y > 7.8) a = 0.0;
    }
    a *= 1.0 - gone;
    // A little of the gold still shines.
    col = ink * lit * a + GOLDC * 0.1 * a * step(0.3, ink.r) * step(0.985, h21(p + floor(uTime * 1.5)));
    dark = max(dark, a);
    dark = max(dark, 0.4 * smoothstep(0.6, 0.0, p.y) * (1.0 - a));
  } else if (kind < 0.5) {
    // Flags, squared.
    vec2 f = vW.xz / 1.5; vec2 e = fract(f); float tone = h21(floor(f));
    dark = max(0.17 * tone, 0.42 * step(min(e.x, e.y), 0.07));
    dark = max(dark, 0.3 * step(abs(vn(p * 1.2 + tone * 9.0) - 0.5), 0.016) * step(0.6, tone));
    float sand = smoothstep(0.5, 0.7, vn(p * 0.21 + 3.0) * 0.7 + vn(p * 0.8) * 0.3);
    vec3 ink = vec3(0.0); float a = 0.0; float glow = 0.0;
    vec2 d = floor((vW.xz - uSun) * 8.0) / 8.0; float r = length(d);
    float near = 1.0 - smoothstep(21.0, 24.0, max(abs(d.x), abs(d.y)));
    // The painted way: gold, then lapis and carnelian by turns, then gold.
    if (near < 0.5) {
      if ((way > 1.9 && way < 2.05) || (way > 2.55 && way < 2.7)) { ink = GOLDC; a = 1.0; }
      else if (way >= 2.05 && way <= 2.55) { float k = mod(floor((vW.x + vW.z) / 0.8), 3.0); ink = k < 1.0 ? CARN : k < 2.0 ? LAPIS : TURQ; a = 1.0; }
      a *= 0.86;
    } else {
      // The sun in the Sanctum's floor, her eye in the middle of it.
      float ang = atan(d.y, d.x); float day = 0.55 + 0.45 * sin(uTime * 0.7 - r * 0.34);
      vec2 y = d / 4.4; float ay = abs(y.y); float lid = abs(ay - 0.46 * (1.0 - y.x * y.x));
      float ey = max(step(length(y), 0.27), max(step(lid, 0.045) * step(abs(y.x), 1.0), step(abs(-y.y - 0.72 + y.x * y.x * 0.22), 0.045) * step(abs(y.x), 0.95)));
      ey = max(ey, step(abs(y.x - 0.16 + (y.y - 0.4) * 0.1), 0.045) * step(0.36, y.y) * step(y.y, 1.0));
      if (r < 5.4) { ink = LAPIS * 0.8; a = 1.0; if (ey > 0.5) { ink = GOLDC; glow = 1.0; } }
      else if (r < 5.9) { ink = GOLDC; a = 1.0; glow = 0.5; }
      else if (r < 9.6) { float k = abs(fract(ang * 2.546) - 0.5) * 2.0; float ray = step((r - 5.9) / 3.7, k); ink = ray > 0.5 ? GOLDC * 0.8 : CARN * 0.7; a = 0.92; }
      else if (r < 10.0) { ink = GOLDC; a = 1.0; glow = 0.5; }
      else if (r < 12.6) { float n = 44.0; float c = floor(ang * n / 6.2832); vec2 px = floor(vec2(fract(ang * n / 6.2832) * 6.0, (r - 10.0) / 2.6 * 7.0)) - vec2(2.0, 0.0);
        float on = step(0.5, h21(vec2(c, 2.0) + vec2(abs(px.x), px.y) * 1.7)) * step(abs(px.x), 1.5) * step(0.5, px.y) * step(px.y, 5.5); ink = on > 0.5 ? GOLDC : LAPIS * 0.55; a = 0.94; glow = on * 0.7; }
      else if (r < 13.0) { ink = GOLDC; a = 1.0; glow = 0.5; }
      else if (r < 13.8) { float k = mod(floor(ang * 11.46), 3.0); ink = k < 1.0 ? CARN : k < 2.0 ? TURQ : LAPIS; a = 0.9; }
      else if (abs(max(abs(d.x), abs(d.y)) - 18.6) < 0.2 || abs(max(abs(d.x), abs(d.y)) - 19.8) < 0.12) { ink = GOLDC; a = 0.9; }
      glow *= day;
    }
    a *= 1.0 - max(gone * 0.9, sand);
    col = ink * lit * a + vec3(1.0, 0.62, 0.16) * glow * a * 0.55;
    dark = max(dark * (1.0 - sand * 0.7), a * 0.94);
  } else dark = 0.34 * max(step(fract(vW.x / 1.7), 0.07), step(fract(vW.z / 1.7), 0.07));
`;

/* ------------------------------------------------------------ the doors ------------------------------------------------------------ */

let slab = null;

/** One door: a pylon on either hand, the winged sun over them, the slab with her eye in it below. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const m = M();
  const span = w.half * 2 + 0.5;
  slab ||= { span, parts: buildDoorSlab(span, 6.6) };
  const frame = new THREE.Group();
  frame.name = `riddletomb-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The gateway stands apart from the door, so that it can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'riddletomb-pylons';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  for (const side of [-1, 1]) {
    const pylon = h.model(m.pylon[side > 0 ? 1 : 0]);
    pylon.position.set(side * 5.7, -0.06, 0);
    arch.add(pylon);
    h.hold(...at(side * 5.7, -w.mouth), 1.9, 1.7);
    const [bx, bz] = at(side * 8.6, -w.mouth - 1.2);
    if (h.claim(bx, bz, 1, { gap: 0 })) {
      h.put(m.bowl[0], bx, y - 0.03, bz, 0, 1);
      h.fire(bx, y + 1.78, bz, 1.4, 1.8, { color: FIRE });
    }
  }
  const lintel = h.model(m.lintel[0]);
  lintel.position.set(0, 7.9, 0);
  arch.add(lintel);
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD, fog: false, toneMapped: false }));
  eye.position.set(0, 7.9, -0.64);
  arch.add(eye);
  const door = h.model(slab.parts);
  door.scale.set(span / slab.span, 1, 1);
  frame.add(door);
  // The slot it goes down into.
  const slot = new THREE.Mesh(new THREE.BoxGeometry(span, 0.06, 1.2), new THREE.MeshBasicMaterial({ color: 0x140c06, fog: false }));
  slot.position.y = 0.03;
  frame.add(slot);
  h.group.add(frame, arch);
  h.halo(w.x - h.OX - w.nx * 0.7, y + 3.6, w.z - h.OZ - w.nz * 0.7, 2.6, GOLD, 0.2, 0.1);
  return {
    frame,
    eye,
    arch,
    top: 9.4,
    /** `shut` 1 the slab standing across the way, 0 gone into the floor. */
    set(shut) {
      door.position.y = -6.9 * (1 - shut);
      door.visible = shut > 0.02;
    },
  };
}

/** The Tomb of Riddles as one of Casindora's dens. `buildCasDen` is passed in (it imports this file). */
export function buildRiddleTomb(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: TOMB,
    mood: MOOD,
    moodBoss: MOOD_SPHINX,
    dress,
    walls,
    paint,
    rise,
    skin: { body: SKIN, uniforms: { uSun: { value: new THREE.Vector2(GREAT_SPHINX_RING.x, GREAT_SPHINX_RING.z) } } },
    ward,
    seat: { x: SPHINX_DAIS.x, z: SPHINX_DAIS.z, hw: 12, hd: 7 },
    words: {
      opens: 'The door goes down into the floor',
      again: (name) => `${name}: its watch stands again, and the door is up.`,
      held: (name, left) => `The door does not move. ${left} of the watch of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: GOLD,
    dust: SUN.sand,
    light: FIRE,
  });
}
