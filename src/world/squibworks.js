import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { SQUIBWORKS } from '../data/grandBosses.js';
import { SQUIBWORKS_DEN } from '../data/lowCasDens.js';
import { archLine } from './denSight.js';
import { buildSquibworksLand } from './squibworksLand.js';
import { buildWardedDen } from './wardedDen.js';
import {
  buildBales, buildBlastDoor, buildBlastGate, buildBoarBed, buildEdgeRunner, buildGantry, buildHandcart, buildKegStack, buildKegs, buildKettles, buildLaunchTower, buildMarksWall,
  buildMixer, buildMoonRocket, buildMortars, buildPaintedField, buildPostcard, buildRail, buildRocketBench, buildRocketRack, buildSafetyLamp, buildSandbags, buildSparkPot,
  buildSquibLitter, buildTarget, buildTrough, buildTurnipHeap,
} from './squibworksProps.js';

/**
 * The Squibworks, behind the Powder Door south of Copperhold's road, where a hundred kegs of blasting powder were ordered
 * (src/data/lowCasDens.js):
 *
 *   the yard      kegs on racks, kegs on carts, a cart track through the middle of them
 *   the sty       a bed of straw, a hill of turnips, a field painted on boards at the height of a boar's eye
 *   the mill      a copper pan as wide as a cart, kettles and pipes, benches, powder of every colour trodden about
 *   the range     paces painted on the sand, people made of straw, the wall of dates with the hole at the top
 *   the floor     the count painted round it, rockets on their towers, the desk with the red handle
 *   the silo      the one for the moon, with everybody's hands on it and two seats
 *   the wards     blast doors, wound up on chains when that hall's shift is down
 */
const V = SQUIBWORKS_DEN;
const WARM = 0xffb850;
const PINK = 0xff6aa8;
const BLUE = 0x5ac8ff;
const SPARK = [0xff6aa8, 0x5ac8ff, 0xb8f05a, 0xffd85a];
/** The silo's middle, where the big one stands, with its own hands all over it. */
const SILO = V.rooms.at(-1);

/** The halls: lamplight on sandstone, smoke in it. The launching floor is wider and the smoke is violet. */
const MOOD = { fog: 0x342820, bg: 0x120d0a, near: 24, far: 92, sky: 0xffe8c8, ground: 0x80684c, hemi: 1.54, sun: 0xffe6bc, sunI: 1.1 };
const MOOD_LAUNCH = { fog: 0x2c2434, bg: 0x0e0b14, near: 30, far: 112, sky: 0xf6e4d8, ground: 0x6e5c70, hemi: 1.56, sun: 0xffeccc, sunI: 1.12 };

/** Every model of the Squibworks, made once, the first time a hunter goes in. */
const makeModels = () => ({
  lamps: [buildSafetyLamp(1), buildSafetyLamp(2, 2.8)],
  sparks: [0, 1, 2, 3].map((c) => buildSparkPot(c + 1, [0, 1, 2, 3][c])),
  racks: [buildKegStack(1), buildKegStack(2, 5), buildKegStack(3)],
  kegs: [1, 2, 3].map((s) => buildKegs(s)),
  cart: [buildHandcart(1), buildHandcart(2)],
  rockets: [1, 2, 3, 4].map((s) => buildRocketRack(s)),
  mixer: [buildMixer(1), buildMixer(2)],
  runner: [buildEdgeRunner()],
  kettles: [buildKettles(1), buildKettles(2)],
  benches: [1, 2, 3].map((s) => buildRocketBench(s)),
  cards: [1, 2, 3, 4].map((s) => buildPostcard(s)),
  turnips: [buildTurnipHeap(1), buildTurnipHeap(2, 1)],
  bed: [buildBoarBed()],
  field: [buildPaintedField()],
  trough: [buildTrough(1)],
  bales: [1, 2].map((s) => buildBales(s)),
  targets: [1, 2, 3, 4].map((s) => buildTarget(s)),
  bags: [buildSandbags(1), buildSandbags(2)],
  marks: [buildMarksWall()],
  rail: [buildRail(1)],
  towers: [buildLaunchTower(1), buildLaunchTower(2, 4.6), buildLaunchTower(3, 5.8)],
  mortars: [buildMortars(1), buildMortars(2)],
  litter: [1, 2, 3].map((s) => buildSquibLitter(s)),
  gate: [buildBlastGate()],
  door: [buildBlastDoor()],
});
let models = null;
const M = () => (models ||= makeModels());

function dress(h) {
  const R = h.room;
  const m = M();
  let q = 0;
  /** One of `list`, a different one each time. */
  const next = (list) => list[q++ % list.length];
  const plain = (list, scale = 1, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - 0.04, lz, yaw + turn, scale);
  const lamp = (s = 1) => (lx, y, lz, yaw) => {
    const high = q % 2 ? 2.5 : 2.2;
    h.put(next(m.lamps), lx, y - 0.03, lz, yaw, s);
    h.lamp(lx + Math.sin(yaw) * 0.3, 2.1 * s, lz + Math.cos(yaw) * 0.3, WARM, 11, 1.3);
    h.halo(lx, y + high * s, lz, 2, WARM, 0.3, 0.06);
  };
  const spark = (s = 1) => (lx, y, lz, yaw) => {
    const color = SPARK[q % 4];
    h.put(m.sparks[q++ % 4], lx, y - 0.03, lz, yaw, s);
    h.lamp(lx, 1.5 * s, lz, color, 8, 1.1);
    h.halo(lx, y + 1.3 * s, lz, 1.7 * s, color, 0.34, 0.35);
    h.motes(lx, y + 1.2 * s, lz, { r: 0.35, rise: 1.9, n: 14, color, size: 0.07, speed: 0.9, sway: 0.5 });
  };
  const set = (room, dx, dz, yaw, r, fn, more) => {
    const [lx, lz] = [room.x + dx, room.z + dz];
    if (h.claim(lx, lz, r, { gap: 0.9, ...more })) fn(lx, h.sample(lx, lz), lz, yaw);
  };
  /** Something with its back to a wall of a square hall: `side` 'n', 'e', 'w' or 's', `along` it from the middle, `inset` metres out from it. */
  const wall = (room, side, along, inset, r, fn, more) => {
    const [ux, uz, yaw] = { n: [0, -1, 0], s: [0, 1, Math.PI], e: [1, 0, -Math.PI / 2], w: [-1, 0, Math.PI / 2] }[side];
    const [ax, az] = ux ? [0, along] : [along, 0];
    const [hw, hd] = room.box || [room.r, room.r];
    let far = 2;
    while (far < (ux ? hw : hd) + 4 && h.isOpen(Math.floor(room.x + ax + ux * far), Math.floor(room.z + az + uz * far))) far += 0.25;
    set(room, ax + ux * (far - inset), az + uz * (far - inset), yaw, r, fn, more);
  };
  /** A wide thing: `r` its half depth, kept clear over `half` either side. */
  const long = (room, side, along, inset, half, r, fn) => wall(room, side, along, inset, r, (lx, y, lz, yaw) => {
    fn(lx, y, lz, yaw);
    for (let u = -half + r * 0.6; u <= half - r * 0.5; u += r * 1.2) {
      h.solid(lx + Math.cos(yaw) * u, lz - Math.sin(yaw) * u, r * 0.9);
      h.hold(lx + Math.cos(yaw) * u, lz - Math.sin(yaw) * u, r, 0);
    }
  }, { solid: r * 0.9 });

  /** A picture nailed to a wall. */
  const card = (room, side, along) => {
    const [ux, uz, yaw] = { n: [0, -1, 0], s: [0, 1, Math.PI], e: [1, 0, -Math.PI / 2], w: [-1, 0, Math.PI / 2] }[side];
    let far = 2;
    while (far < 26 && h.isOpen(Math.floor(room.x + (ux ? 0 : along) + ux * far), Math.floor(room.z + (ux ? along : 0) + uz * far))) far += 0.05;
    const [lx, lz] = [room.x + (ux ? 0 : along) + ux * (far - 0.12), room.z + (ux ? along : 0) + uz * (far - 0.12)];
    h.put(next(m.cards), lx, h.sample(room.x, room.z), lz, yaw);
  };

  /* the way in */
  for (const s of [-1, 1]) lamp(1)(V.gate.x + s * 4, h.sample(V.gate.x + s * 4, V.gate.z - 3), V.gate.z - 3, 0);
  wall(R.door, 'w', 1, 1.3, 1.1, plain(m.kegs, 0.8), { solid: 0.8 });

  /* the Keg Yard */
  long(R.yard, 'w', -6.6, 1.1, 2, 1, plain(m.racks));
  long(R.yard, 'w', 1.4, 1.1, 2, 1, plain(m.racks));
  long(R.yard, 'w', 8.6, 1.1, 2, 1, plain(m.racks));
  long(R.yard, 'e', 8.6, 1.1, 1.9, 1, plain(m.racks));
  long(R.yard, 'n', -9.4, 1.1, 1.9, 1, plain(m.racks));
  wall(R.yard, 's', -8.6, 1.5, 1.2, plain(m.kegs), { solid: 1 });
  wall(R.yard, 's', 9.4, 1.5, 1.2, plain(m.kegs), { solid: 1 });
  set(R.yard, 8.6, 1.2, 2.3, 1.7, plain(m.cart), { solid: 1.1 });
  set(R.yard, -7.4, -1.8, 0.5, 1.7, plain(m.cart), { solid: 1.1 });
  for (const [side, a] of [['w', -2.6], ['w', 5], ['n', -6], ['s', -5.2], ['s', 5.6], ['e', 4.6], ['e', 12]]) wall(R.yard, side, a, 1.1, 0.7, lamp(1), { solid: 0.4 });
  wall(R.yard, 'e', -11.4, 1.5, 1, spark(1), { solid: 0.5 });
  for (const [side, a] of [['s', 7.4], ['w', -10.6]]) card(R.yard, side, a);

  /* the sty: the field across the end of it, his bed before the field */
  {
    const r = R.sty;
    for (const a of [-7, 0, 7]) wall(r, 'e', a, 0.5, 0.5, (lx, y, lz, yaw) => { h.put(m.field[0], lx, y - 0.04, lz, yaw, [1.14, 1.14, 1]); for (const u of [-2.4, -0.8, 0.8, 2.4]) h.solid(lx, lz + u, 0.5); }, { solid: 0.5, gap: 0 });
    wall(r, 'e', 0.2, 4, 2.6, plain(m.bed), { solid: 0, gap: 0.3 });
    wall(r, 'n', 5.6, 2.1, 1.9, plain(m.turnips.slice(0, 1)), { solid: 1.4 });
    wall(r, 's', 7.2, 1.8, 1.5, plain(m.turnips.slice(1)), { solid: 0.9 });
    wall(r, 'n', -3.4, 1.7, 1.7, plain(m.trough), { solid: 1.2 });
    wall(r, 's', -7.6, 1.5, 1.2, plain(m.kegs), { solid: 1 });
    wall(r, 'n', -12, 1.5, 1.4, plain(m.bales), { solid: 1.1, gap: 0.5 });
    wall(r, 's', 3, 1.5, 1.4, plain(m.bales), { solid: 1.1 });
    wall(r, 'n', 11.6, 1.5, 1.4, plain(m.bales), { solid: 1.1, gap: 0.4 });
    for (const [side, a] of [['n', 0.8], ['n', -7.6], ['n', 9.2], ['s', 0], ['s', 11], ['s', -11]]) wall(r, side, a, 1.1, 0.7, lamp(1), { solid: 0.4 });
  }

  /* the Mixing Floor */
  set(R.mill, -13.2, -7.2, 0.4, 2.6, plain(m.mixer), { solid: 2 });
  set(R.mill, 8.4, 4.6, -0.5, 2.6, plain(m.mixer), { solid: 2 });
  set(R.mill, 12.2, -8.8, 2.5, 2.6, plain(m.runner), { solid: 2 });
  for (const a of [-3, 11.6]) long(R.mill, 'e', a, 1, 2.1, 1, plain(m.kettles));
  for (const [side, a] of [['s', 1.6], ['s', 9.6], ['w', 10.6], ['n', 9.6]]) long(R.mill, side, a, 1.1, 1.6, 0.8, plain(m.benches));
  for (const [side, a] of [['n', -14], ['n', 14.2], ['s', -14]]) wall(R.mill, side, a, 1.5, 1.3, plain(m.kegs), { solid: 1 });
  for (const [side, a] of [['e', 4.6], ['e', -7], ['w', -5.8], ['w', 5.4], ['s', -10], ['s', 5.8], ['s', 14], ['w', 14.6]]) wall(R.mill, side, a, 1.1, 0.7, lamp(1.05), { solid: 0.4 });
  for (const [side, a] of [['n', 6.9], ['e', 8]]) wall(R.mill, side, a, 1.4, 0.8, spark(1), { solid: 0.5 });
  for (const [side, a] of [['s', 7.6], ['w', 7.7], ['n', 15.4], ['e', -14.6]]) card(R.mill, side, a);

  /* the Test Range: shot down, from the south end to the wall of marks */
  {
    const r = R.range;
    wall(r, 'n', 0, 0.7, 0.5, (lx, y, lz, yaw) => { h.put(m.marks[0], lx, y - 0.04, lz, yaw, 1.05); for (let u = -2.6; u <= 2.7; u += 0.9) { h.solid(lx + u, lz, 0.6); h.hold(lx + u, lz + 0.4, 0.8, 0); } h.lamp(lx, 3, lz + 3, WARM, 9, 1); }, { solid: 0.6 });
    for (const [dx, dz] of [[-8.6, -13.6], [-5, -16.2], [5.4, -15.4], [9, -12.6], [-10, -7], [10, -4.6]]) set(r, dx, dz, 0, 1.2, plain(m.targets), { solid: 0.6 });
    for (const dx of [-8.4, 8.2]) set(r, dx, 11.4, 0, 1.3, (lx, y, lz, yaw) => { h.put(next(m.bags), lx, y - 0.04, lz, yaw, 1); for (const u of [-1.2, 0, 1.2]) h.solid(lx + u, lz, 0.5); }, { solid: 0.5 });
    wall(r, 's', -3.4, 3, 2, plain(m.rail, 1, Math.PI), { solid: 1 });
    long(r, 'w', 8, 0.9, 1.7, 0.8, plain(m.rockets));
    long(r, 'w', 0, 0.9, 1.7, 0.8, plain(m.rockets));
    long(r, 's', 6.6, 0.9, 1.7, 0.8, plain(m.rockets));
    wall(r, 'e', 12.6, 1.5, 1.2, plain(m.kegs), { solid: 1 });
    for (const [side, a] of [['w', 4], ['w', -4.4], ['w', -12], ['e', 7], ['e', -8], ['e', -15], ['s', 2.6], ['s', -8.4], ['n', -6], ['n', 6]]) wall(r, side, a, 1.1, 0.7, lamp(1), { solid: 0.4 });
    for (const [side, a] of [['e', 9.6], ['w', 12.4]]) card(r, side, a);
  }

  /* the Launching Floor: a tower to each slanting wall, mortars and racks between them */
  buildSeat(h);
  for (const [a, k] of [[Math.PI / 4, 0], [Math.PI * 0.75, 1], [-Math.PI / 4, 2], [-Math.PI * 0.75, 0], [0.12, 1], [Math.PI - 0.12, 2]]) h.stand(R.launch, a, 2.6, 2.1, (lx, y, lz, yaw) => {
    h.put(m.towers[k], lx, y - 0.04, lz, yaw, 1.15);
    h.lamp(lx + Math.sin(yaw) * 1.6, 2, lz + Math.cos(yaw) * 1.6, [PINK, BLUE, WARM][k], 9, 0.9);
  }, { solid: 1.5, gap: 1 });
  for (const a of [0.42, Math.PI - 0.42, -0.36, Math.PI + 0.36]) h.stand(R.launch, a, 1.7, 1.5, plain(m.mortars), { solid: 1.1, gap: 1 });
  for (const a of [1.12, Math.PI - 1.12]) h.stand(R.launch, a, 2, 1.5, plain(m.rockets), { solid: 1, gap: 1 });
  for (const a of [0.6, Math.PI - 0.6, 0.98, Math.PI - 0.98, 1.26, Math.PI - 1.26, -0.2, Math.PI + 0.2, 0.28, Math.PI - 0.28, -0.58, Math.PI + 0.58]) h.stand(R.launch, a, 1.5, 0.7, lamp(1.15), { solid: 0.4, gap: 0.8 });
  for (const a of [-0.1, Math.PI + 0.1, 0.92, Math.PI - 0.92, -0.98, Math.PI + 0.98]) h.stand(R.launch, a, 3.1, 0.8, spark(1.25), { solid: 0.5, gap: 1 });

  for (const [room, k, color] of [[R.yard, 0.5, WARM], [R.sty, 0.5, WARM], [R.mill, 0.5, WARM], [R.mill, 0.2, PINK], [R.range, 0.5, WARM], [R.launch, 0.5, WARM], [R.launch, 0.2, PINK], [R.silo, 0.45, WARM], [R.silo, 0.3, BLUE]]) h.shed(room.x, room.z, color, room.r * 1.25, k);
  for (const [room, n] of [[R.yard, 9], [R.sty, 4], [R.mill, 9], [R.range, 14], [R.launch, 16]]) for (let k = 0; k < n; k++) {
    const a = hash3(k, room.x, room.z, 9) * 6.283;
    const d = room.r * (0.25 + hash3(k, room.z, 3, 9) * 0.6);
    h.stand({ ...room, r: d, square: false, box: null, sides: 0 }, a, 0, 0.6, (lx, y, lz, yaw) => h.put(next(m.litter), lx, y + 0.01, lz, yaw + k, 1 + (k % 3) * 0.25), { solid: 0, gap: 0 });
  }
  // Smoke hangs under the roof of the launching floor.
  h.motes(R.launch.x, h.sample(R.launch.x, R.launch.z) + 3, R.launch.z, { r: 18, rise: 5, n: 60, color: 0xd8c0d8, size: 0.06, speed: 0.05, sway: 1.4 });
}

/** His place: the gantry over the way to the silo, and in the silo the one for the moon. Nobody walks through either. */
function buildSeat(h) {
  const { x, z } = SILO;
  const y = h.sample(x, z + 20);
  const gz = 41.4;
  const gantry = h.model(buildGantry(7));
  gantry.name = 'squibworks-gantry';
  gantry.position.set(h.OX + x, y - 0.04, h.OZ + gz);
  h.group.add(gantry);
  // It is over the heads of whoever goes under it, so it steps out of the camera's way.
  h.sights.push({ g: gantry, line: archLine(gantry, 6.4, 8.4) });
  for (const s of [-1, 1]) {
    for (const dz of [-0.8, 0.8]) h.solid(x + s * 7, gz + dz, 0.9);
    h.hold(x + s * 7, gz, 1.8, 0);
    for (const u of [-0.8, 0, 0.8]) h.solid(x + s * 5.5 + u, gz + 1.9 - u * s * 0.5, 0.6);
    h.hold(x + s * 5.5, gz + 1.9, 1.6, 0);
    h.lamp(x + s * 7, 4.4, gz + 2, WARM, 10, 1.1);
    h.halo(x + s * 7, y + 8.2, gz, 2.6, 0xff7a3a, 0.4, 0.5);
  }
  h.one('squibworks-moonrocket', buildMoonRocket(), x, y - 0.04, z);
  for (let k = 0; k < 8; k++) h.solid(x + Math.cos(k * 0.785) * 2, z + Math.sin(k * 0.785) * 2, 1.3);
  h.solid(x, z, 2);
  h.hold(x, z, 4.6, 0);
  h.lamp(x, 4, z + 4.6, WARM, 12, 1.3);
  h.halo(x, y + 5, z + 0.9, 1.6, WARM, 0.3, 0.05);
  h.motes(x, y + 0.4, z, { r: 4.5, rise: 9, n: 30, color: 0xffe0a8, size: 0.06, speed: 0.07, sway: 0.9 });
  const m = M();
  for (const sx of [-1, 1]) for (const dz of [-9.4, 8.6]) {
    const [lx, lz] = [x + sx * 9.6, z + dz];
    if (h.claim(lx, lz, 0.7, { solid: 0.4, gap: 0.4 })) { h.put(m.lamps[1], lx, y - 0.03, lz, 0, 1.2); h.lamp(lx, 2.6, lz, WARM, 10, 1.1); h.halo(lx, y + 3, lz, 2.2, WARM, 0.3, 0.06); }
  }
  for (const sx of [-1, 1]) if (h.claim(x + sx * 9.6, z - 1, 1.6, { solid: 1.2, gap: 0.4 })) h.put(m.racks[sx > 0 ? 0 : 2], x + sx * 10.2, y - 0.04, z - 1, -sx * Math.PI / 2, 1);
}

/** What stands out of the walls: now and then a postcard nailed up between the posts. */
function walls(h, s) {
  if (s.n < 0.055 && s.room(s.x, s.z, 3.2)) h.put(M().cards[Math.floor(s.v * 4)], s.x + s.nx * 0.16, s.base + 0.25, s.z + s.nz * 0.16, s.yaw, 0.9);
}

/** One blast door: two towers and a beam with the pulleys, and the door let down across the way under it. */
function ward(h, w, y) {
  const yaw = Math.atan2(w.nx, w.nz);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
  const m = M();
  const frame = new THREE.Group();
  frame.name = `squibworks-gate-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  // The towers stand apart from the door, so that they can step out of the camera's way.
  const arch = new THREE.Group();
  arch.name = 'squibworks-gateway';
  const [ax, az] = at(0, -w.mouth);
  arch.position.set(h.OX + ax, y, h.OZ + az);
  arch.rotation.y = yaw;
  arch.add(h.model(m.gate[0]));
  for (const side of [-1, 1]) {
    h.hold(...at(side * 5.4, -w.mouth), 1.6, 1.25);
    const [bx, bz] = at(side * 5.1, -w.mouth - 1.4);
    h.lamp(bx, 3, bz, WARM, 9, 1.1);
    h.halo(bx, y + 3.4, bz, 1.6, WARM, 0.3, 0.06);
  }
  const door = h.model(m.door[0]);
  door.scale.x = (w.half * 2 + 0.5) / 8.4;
  frame.add(door);
  h.group.add(frame, arch);
  h.halo(w.x - h.OX, y + 2.2, w.z - h.OZ, 2.4, 0xff5a30, 0.14, 0.4);
  return {
    frame,
    arch,
    top: 8.6,
    /** `shut` 1 the door down on its sill, 0 wound up out of the way. */
    set(shut) {
      door.position.y = shut >= 0.999 ? -0.05 : (1 - shut) * 5.2;
      door.visible = shut > 0.02;
    },
  };
}

/** The Squibworks as one of the game's dens. `buildCasDen` is passed in (it imports this file). */
export function buildSquibworks(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: SQUIBWORKS,
    mood: MOOD,
    moodBoss: MOOD_LAUNCH,
    dress,
    walls,
    land: buildSquibworksLand,
    ward,
    seat: { x: SILO.x, z: SILO.z, hw: 6, hd: 6 },
    words: {
      opens: 'The blast door lifts',
      again: (name) => `${name}: its shift is back on, and the blast door is down.`,
      held: (name, left) => `The blast door is down. ${left} of the shift of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: WARM,
    dust: 0xb09468,
    light: WARM,
  });
}
