import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { CARNIVAL_KIT } from '../data/grandBosses.js';
import { CARNIVAL_DEN } from '../data/midCasDens.js';
import { archLine } from './denSight.js';
import { buildCarnivalLand } from './carnivalLand.js';
import { buildWardedDen } from './wardedDen.js';
import {
  CROWN, WHEEL, WIRE_Y, buildActGoods, buildBandmaster, buildBentMirror, buildBigCanopy, buildClockHands, buildContract, buildCrown, buildCurtain, buildFairLamp, buildFairLitter, buildFairOrgan,
  buildFestoon, buildFlyersGoods, buildGallopPole, buildGalloper, buildHeartMouth, buildHighStriker, buildKingPole, buildLanding, buildLimelight, buildPennies, buildPennyMachine, buildPlaybill,
  buildProscenium, buildPuck, buildRopeLine, buildShowCannon, buildShowWagon, buildSideTent, buildStall, buildStands, buildStoppedClock, buildSwanBoat, buildTicketBooth, buildTrapeze,
  buildTurnstile, buildWeights, buildWheelCar, buildWheelFoot, buildWheelFrame, buildWheelRim, buildWire, buildWireMast, buildWireRider,
} from './carnivalProps.js';

/**
 * The Midnight Carnival, behind the Torn Tent on the Highland Road: a fair that bought one night and cannot get to the end of it
 * (src/data/midCasDens.js):
 *
 *   the midway       stalls down the middle of it, tents at its corners, festoons overhead
 *   the striker      nine metres of somebody's opinion of you, and a puck that goes up it by itself
 *   the wheel        over the hall, with its cars: it has not stopped once
 *   the roundabout   gallopers going up and down on their poles round the ring, the crown going round over them, one pole bare
 *   the lagoon       swans, to music
 *   the mirrors      standing at every angle; there is somebody in them
 *   the arcade       penny machines along both walls
 *   the wire         two masts, a wire over the place where the boards are up, and a tin rider on it
 *   the big top      king poles, a house full of people painted on boards, a clock a minute short of twelve
 *   the wagon        what was signed, and what it was signed by
 *   the wards        a proscenium over each way, its curtain down and a red rope across it
 *
 * Everything that turns, swings or sails goes by World 1's clock, so that every hunter in it sees it in the same place.
 */
const V = CARNIVAL_DEN;
const TAU = Math.PI * 2;
const WARM = 0xffc060;
const ROSE = 0xff5aa0;
const MINT = 0x4ae0cc;
const VIOLET = 0x9a6ae0;
const MOON = 0xa8c8ff;

/** Plum night with lamps in it. Each tent has a light of its own; the big top's is warmer and goes farther. */
const MOOD = { fog: 0x2a1c34, bg: 0x0e0814, near: 24, far: 92, sky: 0xf0d8f0, ground: 0x6e5458, hemi: 1.5, sun: 0xffe2b8, sunI: 1.05 };
const MOOD_TOP = { fog: 0x301a28, bg: 0x10080e, near: 32, far: 118, sky: 0xffe6cc, ground: 0x7a5a58, hemi: 1.56, sun: 0xffe8c0, sunI: 1.16 };
const MOODS = {
  love: { ...MOOD, fog: 0x361a30, sky: 0xffcce0, sun: 0xffd0dc },
  mirrors: { ...MOOD, fog: 0x241c38, sky: 0xdcd4ff, sun: 0xf0e4ff, ground: 0x645a78 },
  arcade: { ...MOOD, fog: 0x2c1a38, sky: 0xe8d4ff, sun: 0xffe0c0 },
  wire: { ...MOOD, fog: 0x1a1c38, bg: 0x080a16, sky: 0xccdcff, sun: 0xe4ecff, ground: 0x565a7c, far: 100 },
  wagon: MOOD_TOP,
};

const R = Object.fromEntries(V.rooms.map((r) => [r.id, r]));
const WARD_NAMES = ['FIRST ACT', 'NEXT ACT', 'NO EXIT', 'THE FINALE'];

/** Every model of the Carnival, made once, the first time a hunter goes in. */
const makeModels = (time) => ({
  lamps: [1, 2, 3].map((s) => buildFairLamp(s)),
  stalls: [0, 1, 2].map((k) => buildStall(k, k + 1)),
  tents: [1, 2, 3].map((s) => buildSideTent(s)),
  booth: [buildTicketBooth(1)],
  stile: [buildTurnstile()],
  bills: [0, 1, 2, 3, 4, 5].map((k) => buildPlaybill(k)),
  goods: [1, 2, 3].map((s) => buildActGoods(s)),
  litter: [1, 2, 3].map((s) => buildFairLitter(s)),
  striker: [buildHighStriker()],
  weights: [buildWeights(1), buildWeights(2)],
  feet: [buildWheelFoot(true), buildWheelFoot(false)],
  poles: [buildGallopPole(false), buildGallopPole(true)],
  organ: [buildFairOrgan()],
  heart: [buildHeartMouth()],
  landing: [buildLanding()],
  mirrors: [1, 2, 3, 4, 5].map((s) => buildBentMirror([3, 3.2, 2.8, 3.1, 2.5][s - 1], s, time, { broken: s === 5 })),
  machines: [0, 1, 2, 3].map((k) => buildPennyMachine(k)),
  pennies: [1, 2].map((s) => buildPennies(s)),
  mast: [buildWireMast(1), buildWireMast(2)],
  flyers: [buildFlyersGoods(1), buildFlyersGoods(2)],
  kings: [1, 2, 3].map((s) => buildKingPole(s)),
  stands: [1, 2, 3].map((s) => buildStands(s)),
  cannon: [buildShowCannon()],
  limes: [buildLimelight()],
  arches: WARD_NAMES.map((t) => buildProscenium(t)),
  curtains: [buildCurtain(-1), buildCurtain(1)],
  rope: [buildRopeLine()],
});
let models = null;

function makeCarnival() {
  /** What moves: each is told the time. */
  const moving = [];
  const M = (h) => (models ||= makeModels(h.time));

  function dress(h) {
    const m = M(h);
    let q = 0;
    /** One of `list`, a different one each time. */
    const next = (list) => list[q++ % list.length];
    const plain = (list, scale = 1, turn = 0) => (lx, y, lz, yaw) => h.put(next(list), lx, y - 0.03, lz, yaw + turn, scale);
    const lamp = (color = WARM, s = 1) => (lx, y, lz, yaw) => {
      h.put(next(m.lamps), lx, y - 0.03, lz, yaw, s);
      h.lamp(lx, 2.8 * s, lz, color, 11, 1.25);
      h.halo(lx, y + 3 * s, lz, 2, color, 0.3, 0.05);
    };
    const set = (room, dx, dz, yaw, r, fn, more) => {
      const [lx, lz] = [room.x + dx, room.z + dz];
      if (h.claim(lx, lz, r, { gap: 0.9, ...more })) fn(lx, h.sample(lx, lz), lz, yaw);
    };
    const SIDES = { n: [0, -1, 0], s: [0, 1, Math.PI], e: [1, 0, -Math.PI / 2], w: [-1, 0, Math.PI / 2] };
    const reachOf = (room, side, along) => { const [ux, uz] = SIDES[side]; let far = 2; while (far < 40 && h.isOpen(Math.floor(room.x + (ux ? 0 : along) + ux * far), Math.floor(room.z + (ux ? along : 0) + uz * far))) far += 0.1; return far; };
    /** Something with its back to a wall of a square hall: `side` 'n', 'e', 'w' or 's', `along` it from the middle, `inset` metres out from it. */
    const wall = (room, side, along, inset, r, fn, more) => {
      const [ux, uz, yaw] = SIDES[side];
      const far = reachOf(room, side, along) - inset;
      set(room, (ux ? 0 : along) + ux * far, (ux ? along : 0) + uz * far, yaw, r, fn, more);
    };
    /** A bill pasted on a wall. */
    const bill = (room, side, along, k) => {
      const [ux, uz, yaw] = SIDES[side];
      const far = reachOf(room, side, along) - 0.22;
      const [lx, lz] = [room.x + (ux ? 0 : along) + ux * far, room.z + (ux ? along : 0) + uz * far];
      h.put(m.bills[k], lx, h.sample(room.x, room.z), lz, yaw, 1.05);
    };
    /** Keeps hunters out of a long thing: circles `r` along it, from its middle, `half` to either side, turned to `yaw`. */
    const keep = (lx, lz, half, yaw, r) => { const n = Math.max(1, Math.round((half * 2) / (r * 1.3))); for (let k = 0; k <= n; k++) { const u = -half + (k * 2 * half) / n; const [x, z] = [lx + Math.cos(yaw) * u, lz - Math.sin(yaw) * u]; h.solid(x, z, r); h.hold(x, z, r, 0); } };
    /** A festoon from one place to another, `up` over the floor. It steps out of the camera's way. */
    const festoon = (ax, az, bx, bz, up, seed) => {
      const len = Math.hypot(bx - ax, bz - az);
      const g = h.one('carnival-festoon', buildFestoon(len, up, 1 + len * 0.045, seed), (ax + bx) / 2, h.sample((ax + bx) / 2, (az + bz) / 2), (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
      h.sights.push({ g, line: Array.from({ length: 9 }, (_, k) => [h.OX + ax + ((bx - ax) * k) / 8, g.position.y + up - Math.sin((k / 8) * Math.PI) * (1 + len * 0.045), h.OZ + az + ((bz - az) * k) / 8]) });
    };

    /* the way in */
    for (const s of [-1, 1]) lamp(WARM, 1.05)(V.gate.x + s * 4.4, h.sample(V.gate.x + s * 4.4, V.gate.z - 2.6), V.gate.z - 2.6, 0);
    wall(R.gate, 'w', -2, 1.9, 1.5, plain(m.booth, 1, Math.PI / 2), { solid: 1.3, gap: 0 });
    wall(R.gate, 'e', -2, 1.4, 0.8, plain(m.stile), { solid: 0.7, gap: 0 });
    wall(R.gate, 'e', 1.4, 1.4, 1, plain(m.goods.slice(0, 1), 0.9), { solid: 0.8, gap: 0 });

    /* the Midway: a stall on each of its islands, tents in the corners, lamps between */
    h.blocks('booth').forEach((b, k) => { h.put(m.stalls[k], b.x, h.sample(b.x + 4, b.z) - 0.03, b.z, 0, 1); h.hold(b.x, b.z, 3, 0); h.halo(b.x, h.sample(b.x + 4, b.z) + 2.4, b.z, 3.6, [WARM, MINT, ROSE][k], 0.24, 0.05); h.lamp(b.x, 2.4, b.z + 2.8, [WARM, MINT, ROSE][k], 10, 1); h.lamp(b.x, 2.4, b.z - 2.8, WARM, 9, 0.8); });
    {
      const r = R.midway;
      for (const [sx, sz, k] of [[-1, -1, 0], [1, -1, 1], [-1, 1, 2], [1, 1, 0]]) set(r, sx * 13.6, sz * 17.4, sz > 0 ? sx * -2.2 : sx * -0.8, 2.6, (lx, y, lz, yaw) => { h.put(m.tents[k], lx, y - 0.03, lz, yaw, 1.05); h.lamp(lx - sx * 2, 1.9, lz - sz * 2, WARM, 7, 0.7); }, { solid: 2.2, gap: 0.3 });
      for (const [side, a] of [['w', -9], ['w', 9.5], ['e', -9], ['e', -1], ['e', 9.5], ['n', -9], ['n', 9], ['s', -8.6], ['s', 8.6]]) wall(r, side, a, 1.1, 0.7, lamp(), { solid: 0.4 });
      wall(r, 'e', 4, 1.5, 1.2, plain(m.goods), { solid: 1 });
      wall(r, 'w', -5.6, 1.5, 1.2, plain(m.goods), { solid: 1 });
      for (const [side, a, k] of [['e', -5, 0], ['e', 2, 2], ['w', 6, 1], ['n', -11.2, 3], ['n', 11.2, 4], ['w', -11.4, 5]]) bill(r, side, a, k);
      for (const [dz, k] of [[-14, 1], [-5, 2], [5, 3], [14.5, 4]]) festoon(r.x - 16, r.z + dz, r.x + 16, r.z + dz + (k % 2 ? 2 : -2), 6.6, k);
    }

    /* the High Striker, against the wall across from the way in */
    {
      const r = R.striker;
      const [lx, lz] = [r.x - 2, r.z - 13];
      const y = h.sample(lx, lz + 2);
      h.put(m.striker[0], lx, y - 0.03, lz, 0.1, 1);
      keep(lx, lz, 1, 0, 0.9);
      const puck = h.one('carnival-puck', buildPuck(), lx, y, lz + 0.02, 0.1);
      moving.push((t) => { const c = (t % 5.2) / 5.2; const top = [3.4, 5.2, 2.2, 6.6][Math.floor(t / 5.2) % 4]; const s = c < 0.16 ? Math.sin((c / 0.16) * 1.571) : Math.max(0, 1 - ((c - 0.16) / 0.3) ** 2); puck.position.y = y + 0.95 + s * top; });
      h.lamp(lx, 3, lz + 3, WARM, 13, 1.4);
      h.halo(lx, y + 9.3, lz + 0.4, 3, WARM, 0.34, 0.08);
      h.halo(lx, y + 4, lz + 0.4, 3.4, WARM, 0.16, 0.04);
      h.blocks('pole').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < 17).forEach((b) => lamp(q % 2 ? WARM : ROSE, 1.15)(b.x, h.sample(b.x + (r.x - b.x) * 0.1, b.z + (r.z - b.z) * 0.1), b.z, 0));
      for (const [a, k] of [[2.4, 0], [3.5, 1], [1.2, 0]]) h.stand(r, a, 1.9, 1.5, (x, yy, z, yaw) => h.put(m.weights[k], x, yy - 0.03, z, yaw, 1.1), { solid: 1, gap: 0.8 });
      h.stand(r, 2, 1.5, 1.2, plain(m.goods), { solid: 1, gap: 0.8 });
    }

    /* the Big Wheel */
    {
      const r = R.wheel;
      const y = h.sample(r.x, r.z + 8);
      h.blocks('hub').forEach((b, k) => { h.put(m.feet[k], b.x, y - 0.03, b.z, 0, 1); h.hold(b.x, b.z, 3.2, 0); for (const s of [-1, 1]) { h.lamp(b.x, 1.8, b.z + s * 3.9, WARM, 8, 0.9); } });
      const g = new THREE.Group();
      g.name = 'carnival-wheel';
      g.position.set(h.OX + r.x, y, h.OZ + r.z);
      const frame = h.model(buildWheelFrame());
      const rim = h.model(buildWheelRim());
      rim.position.y = WHEEL.y;
      const cars = Array.from({ length: WHEEL.cars }, (_, k) => h.model(buildWheelCar(k)));
      g.add(frame, rim, ...cars);
      h.group.add(g);
      const line = Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * TAU; return [g.position.x + Math.cos(a) * WHEEL.r, y + WHEEL.y + Math.sin(a) * WHEEL.r, g.position.z]; });
      for (const s of [-1, 1]) for (const t of [0.2, 0.45, 0.7]) line.push([g.position.x + s * WHEEL.foot * (1 - t), y + 1.5 + t * (WHEEL.y - 1.5), g.position.z]);
      for (const a of [-0.35, 0.35, 0]) line.push([g.position.x + Math.sin(a) * WHEEL.r, y + WHEEL.y - Math.cos(a) * WHEEL.r - 1.6, g.position.z]);
      h.sights.push({ g, line });
      moving.push((t) => {
        const turn = -t * (TAU / 64);
        rim.rotation.z = turn;
        cars.forEach((c, k) => { const a = (k / cars.length) * TAU + turn; c.position.set(Math.cos(a) * WHEEL.r, WHEEL.y + Math.sin(a) * WHEEL.r, 0); c.rotation.z = Math.sin(t * 0.9 + k * 1.7) * 0.05; });
      });
      h.halo(r.x, y + WHEEL.y, r.z + 1.4, 9, WARM, 0.14, 0.03);
      h.shed(r.x, r.z, WARM, 20, 0.55);
      for (const a of [0.5, 1.1, 2.1, 2.65, 3.6, 4.1, 5.3, 5.75]) h.stand(r, a, 1.6, 0.8, lamp(q % 3 ? WARM : MINT, 1.1), { solid: 0.45, gap: 0.8 });
      for (const [a, k] of [[0.8, 0], [2.4, 1], [3.9, 2], [5.55, 0]]) h.stand(r, a, 2.8, 2.5, (x, yy, z, yaw) => { h.put(m.tents[k], x, yy - 0.03, z, yaw, 1.1); h.lamp(x + Math.sin(yaw) * 3, 1.9, z + Math.cos(yaw) * 3, WARM, 7, 0.7); }, { solid: 2.3, gap: 0.8 });
      for (const a of [1.35, 1.85]) h.stand(r, a, 1.6, 1.3, plain(m.goods), { solid: 1, gap: 0.8 });
    }

    /* the Gilded Roundabout: every pole has its horse but one */
    {
      const r = R.carousel;
      const y = h.sample(r.x, r.z);
      const poles = h.blocks('pole').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < 17);
      const bare = 4;
      poles.forEach((b, k) => {
        h.put(m.poles[k === bare ? 1 : 0], b.x, y - 0.03, b.z, k === bare ? 0.4 : 0);
        h.hold(b.x, b.z, 1.4, 0);
        h.lamp(b.x - (b.x - r.x) * 0.1, 2.6, b.z - (b.z - r.z) * 0.1, k % 3 ? WARM : ROSE, 7, 0.7);
        if (k === bare) return;
        const a = Math.atan2(b.z - r.z, b.x - r.x);
        // They all go the same way round.
        const g = h.one('carnival-galloper', buildGalloper(k), b.x, y, b.z, -a - Math.PI / 2, 1.06);
        moving.push((t) => { const s = t * 1.5 + k * 2.1; g.position.y = y + 0.1 + Math.sin(s) * 0.42; g.rotation.z = Math.cos(s) * 0.07; });
      });
      const crown = h.one('carnival-crown', buildCrown(), r.x, y + CROWN.y, r.z);
      moving.push((t) => { crown.rotation.y = t * 0.16; });
      h.sights.push({ g: crown, line: Array.from({ length: 28 }, (_, k) => [crown.position.x + Math.cos((k / 28) * TAU) * (CROWN.r - 0.6), crown.position.y + 0.8, crown.position.z + Math.sin((k / 28) * TAU) * (CROWN.r - 0.6)]) });
      h.shed(r.x, r.z, WARM, 19, 0.75);
      // The organ it goes round to.
      const [ox, oz] = [r.x + 1, r.z - 15.6];
      if (h.isOpen(Math.floor(ox), Math.floor(oz))) {
        h.put(m.organ[0], ox, y - 0.03, oz, 0, 1);
        keep(ox, oz, 1.9, 0, 0.9);
        const man = h.one('carnival-bandmaster', buildBandmaster(), ox, y + 1.5, oz + 0.4, 0, 1.1);
        moving.push((t) => { man.rotation.y = Math.sin(t * 2.2) * 0.5; man.rotation.z = Math.sin(t * 4.4) * 0.06; });
        h.lamp(ox, 2.4, oz + 2.4, ROSE, 9, 1);
        h.motes(ox, y + 3.6, oz, { r: 1.6, rise: 2.6, n: 14, color: 0xf0e4d8, size: 0.09, speed: 0.3, sway: 0.7 });
      }
    }

    /* the Tunnel of Love: two swans on the water, and the heart they come out of */
    {
      const r = R.love;
      const y = h.sample(r.x, r.z + 11.5) - 0.34;
      const [hx, hz] = [r.x, r.z - 11.6];
      h.put(m.heart[0], hx, y + 0.3, hz, 0, 1);
      keep(hx, hz, 2.6, 0, 0.8);
      h.lamp(hx, 3, hz + 3, ROSE, 13, 1.5);
      h.halo(hx, y + 3.6, hz + 0.6, 5, ROSE, 0.26, 0.08);
      h.lamp(r.x, 2, r.z, ROSE, 12, 0.8);
      [1, 2].forEach((s, k) => {
        const g = h.one('carnival-swan', buildSwanBoat(s), r.x, y, r.z, 0, 1.05);
        moving.push((t) => { const a = t * 0.13 + k * Math.PI; const q0 = 5.2 + Math.sin(a * 3) * 0.5; g.position.set(h.OX + r.x + Math.cos(a) * q0, y + Math.sin(t * 0.9 + k) * 0.05, h.OZ + r.z + Math.sin(a) * q0); g.rotation.y = -a; g.rotation.z = Math.sin(t * 0.7 + k * 2) * 0.03; });
      });
      h.stand(r, 0.9, 2.6, 1.7, plain(m.landing), { solid: 0, gap: 0.3 });
      for (const a of [1.7, 2.5, 3.3, 4.05, 5.35]) h.stand(r, a, 1.2, 0.7, lamp(ROSE, 1), { solid: 0.4, gap: 0.5 });
      h.motes(r.x, y + 0.4, r.z, { r: 7, rise: 3, n: 30, color: 0xff9ac0, size: 0.07, speed: 0.1, sway: 0.9 });
    }

    /* the Hall of Mirrors */
    {
      const r = R.mirrors;
      h.blocks('mirror').forEach((b, k) => {
        const y = h.sample(r.x, r.z);
        h.put(m.mirrors[k === 11 ? 4 : k % 4], b.x, y - 0.02, b.z, b.yaw, [b.hw / [3, 3.2, 2.8, 3.1][k % 4], 1, 1]);
        h.hold(b.x, b.z, b.hw * 0.8, 0);
        if (k % 2) h.lamp(b.x + Math.sin(b.yaw) * 1.6, 2.4, b.z + Math.cos(b.yaw) * 1.6, k % 4 === 1 ? VIOLET : MOON, 8, 0.9);
      });
      for (const [side, a] of [['n', -17], ['n', -9], ['n', 9], ['n', 17], ['s', -17], ['s', -8], ['s', 8], ['s', 17], ['w', 8], ['e', 8]]) wall(r, side, a, 1.1, 0.7, lamp(q % 2 ? WARM : VIOLET, 1.1), { solid: 0.4 });
      for (const [side, a, k] of [['n', -13, 4], ['n', 13, 2], ['n', 5.6, 5]]) bill(r, side, a, k);
      for (const [room, c] of [[{ ...r, x: r.x - 11 }, VIOLET], [{ ...r, x: r.x + 11 }, MOON]]) h.shed(room.x, room.z, c, 15, 0.5);
    }

    /* the Penny Arcade: machines down both long walls */
    {
      const r = R.arcade;
      const y = h.sample(r.x, r.z);
      h.blocks('chest').forEach((b, k) => { const north = b.z < r.z; h.put(m.machines[((k >> 1) + (north ? 0 : 2)) % 4], b.x, y - 0.03, b.z, north ? 0 : Math.PI, 1); h.hold(b.x, b.z, 1.6, 0); h.lamp(b.x, 2.4, b.z + (north ? 2.2 : -2.2), [VIOLET, MINT, ROSE, WARM][k % 4], 7, 0.95); h.halo(b.x, y + 2, b.z + (north ? 1 : -1), 1.9, [VIOLET, MINT, ROSE, WARM][k % 4], 0.2, 0.1); });
      for (const [side, a] of [['w', -8], ['w', 0], ['w', 8], ['e', -8], ['e', 9]]) wall(r, side, a, 1.1, 0.7, lamp(WARM, 1.1), { solid: 0.4 });
      for (const [side, a] of [['w', -4], ['e', 12.4], ['w', 12]]) wall(r, side, a, 1.4, 1, plain(m.pennies, 1.15), { solid: 0.6 });
      for (const [side, a, k] of [['w', 4, 2], ['n', 0, 0], ['n', 6.3, 1], ['n', -6.3, 3]]) bill(r, side, a, k);
      h.shed(r.x, r.z, VIOLET, 17, 0.5);
    }

    /* the High Wire */
    {
      const r = R.wire;
      const masts = h.blocks('pole').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < 17);
      const y = h.sample(r.x - 4, r.z);
      const [a, b] = masts;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const lineOf = (p) => [2, 4, 6, 8, 10, 12].map((up) => [h.OX + p.x, y + up, h.OZ + p.z]);
      [[a, yaw], [b, yaw + Math.PI]].forEach(([p, turn], k) => { const g = h.one('carnival-mast', m.mast[k], p.x, y - 0.03, p.z, turn); h.sights.push({ g, line: lineOf(p) }); h.hold(p.x, p.z, 1.8, 0); h.halo(p.x, y + WIRE_Y + 0.4, p.z, 2.6, MOON, 0.3, 0.05); h.lamp(p.x, 4, p.z, MOON, 10, 0.9); });
      const wire = h.one('carnival-wire', buildWire(len), a.x, y + WIRE_Y, a.z, yaw);
      const rider = h.model(buildWireRider());
      rider.scale.setScalar(1.15);
      wire.add(rider);
      h.sights.push({ g: wire, line: Array.from({ length: 7 }, (_, k) => [h.OX + a.x + ((b.x - a.x) * k) / 6, y + WIRE_Y, h.OZ + a.z + ((b.z - a.z) * k) / 6]) });
      moving.push((t) => {
        // Out and back, with a wobble in the middle, and about turn on the platform.
        const c = (t * 0.045) % 1;
        const out = c < 0.5;
        const s = out ? c * 2 : 2 - c * 2;
        const e = s * s * (3 - 2 * s);
        rider.position.set(0, -Math.sin(e * Math.PI) * 0.24, 1 + e * (len - 2));
        rider.rotation.y = out ? 0 : Math.PI;
        rider.rotation.z = Math.sin(t * 2.3) * 0.09 * Math.sin(e * Math.PI) + Math.sin(t * 5.1) * 0.02;
      });
      // Two trapezes, out of time with one another.
      [[-7, -8, 0.5, 0], [-9, 5, 2.4, 1.7]].forEach(([dx, dz, turn, at]) => { const g = h.one('carnival-trapeze', buildTrapeze(6.4), r.x + dx, y + 11, r.z + dz, turn); g.rotation.order = 'YXZ'; h.sights.push({ g, line: [[g.position.x, y + 5.6, g.position.z], [g.position.x, y + 8, g.position.z]] }); moving.push((t) => { g.rotation.x = Math.sin(t * 1.15 + at) * 0.5; }); });
      for (const t of [2.2, 2.9, 3.6, 4.4, 5.5, 0.55, 1.25]) h.stand(r, t, 1.5, 0.8, lamp(q % 2 ? MOON : WARM, 1.15), { solid: 0.45, gap: 0.8 });
      for (const t of [2.55, 3.25, 4.75]) h.stand(r, t, 2.1, 1.5, plain(m.flyers), { solid: 1.2, gap: 0.8 });
      h.shed(r.x - 3, r.z, MOON, 18, 0.6);
      h.motes(r.x + 13.6, y - 1, r.z, { r: 2.6, rise: 6, n: 26, color: 0xbcd4ff, size: 0.07, speed: 0.16, sway: 0.4 });
    }

    /* the Big Top */
    {
      const r = R.bigtop;
      const y = h.sample(r.x, r.z);
      const kings = h.blocks('pole').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) > 24 && Math.hypot(b.x - r.x, b.z - r.z) < 29);
      kings.forEach((b, k) => { const g = h.one('carnival-kingpole', m.kings[k % 3], b.x, y - 0.03, b.z, k); h.sights.push({ g, line: [3, 5, 7, 9, 11, 13].map((up) => [h.OX + b.x, y + up, h.OZ + b.z]) }); h.hold(b.x, b.z, 1.6, 0); h.lamp(b.x - (b.x - r.x) * 0.06, 4.4, b.z - (b.z - r.z) * 0.06, WARM, 12, 1.1); h.halo(b.x, y + 4.6, b.z, 2.6, WARM, 0.28, 0.06); });
      const top = h.one('carnival-canopy', buildBigCanopy(), r.x, y + 16, r.z);
      h.sights.push({ g: top, line: Array.from({ length: 24 }, (_, k) => { const a = (k / 8) * TAU + TAU / 16; const d = [5, 13, 21][Math.floor(k / 8)]; return [top.position.x + Math.cos(a) * d, top.position.y - 2, top.position.z + Math.sin(a) * d]; }) });
      // The house, full as ever.
      let n = 0;
      for (const a of [0.06, 0.36, 0.72, 1.14, 1.57, 2.0, 2.42, 2.78, 3.08, 3.42, 3.86, 4.2, 5.16]) h.stand(r, a, 1.9, 1.5, (lx, yy, lz, yaw) => { h.put(m.stands[n++ % 3], lx, yy - 0.03, lz, yaw, 0.92); keep(lx, lz, 2.2, yaw, 0.9); h.lamp(lx + Math.sin(yaw) * 2, 2, lz + Math.cos(yaw) * 2, WARM, 7, 0.55); }, { solid: 1, gap: 2.4 });
      for (const a of [-1.95, -1.2]) h.stand(r, a, 2.2, 1.4, (lx, yy, lz, yaw) => { h.put(m.limes[0], lx, yy - 0.03, lz, yaw, 1.5); h.halo(lx + Math.sin(yaw) * 0.6, yy + 2.7, lz + Math.cos(yaw) * 0.6, 3, 0xfff0c8, 0.5, 0.04); h.lamp(lx + Math.sin(yaw) * 3, 2.4, lz + Math.cos(yaw) * 3, 0xfff0c8, 12, 1.2); }, { solid: 0.8, gap: 1 });
      h.stand(r, 2.22, 3.4, 1.9, plain(m.cannon, 1.15), { solid: 1.5, gap: 1 });
      for (const a of [0.54, 0.94, 2.6, 3.64]) h.stand(r, a, 2.6, 1.3, plain(m.goods, 1.1), { solid: 1, gap: 1 });
      h.shed(r.x, r.z, WARM, 30, 0.7);
      h.shed(r.x, r.z, ROSE, 20, 0.16);
      h.motes(r.x, y + 1, r.z, { r: 22, rise: 9, n: 90, color: 0xffe0a0, size: 0.07, speed: 0.05, sway: 1.2 });
    }

    /* his wagon */
    seat(h, lamp);

    for (const [room, k, color] of [[R.midway, 0.5, WARM], [R.striker, 0.5, WARM], [R.love, 0.5, ROSE], [R.wagon, 0.5, WARM]]) h.shed(room.x, room.z, color, room.r * 1.25, k);
    for (const [room, n] of [[R.midway, 14], [R.striker, 7], [R.wheel, 14], [R.carousel, 7], [R.mirrors, 8], [R.arcade, 6], [R.wire, 8], [R.bigtop, 18]]) for (let k = 0; k < n; k++) {
      const a = hash3(k, room.x, room.z, 9) * TAU;
      const d = room.r * (0.25 + hash3(k, room.z, 3, 9) * 0.6);
      const [lx, lz] = [room.x + Math.cos(a) * d, room.z + Math.sin(a) * d];
      if (h.isOpen(Math.floor(lx), Math.floor(lz))) h.put(next(m.litter), lx, h.sample(lx, lz) + 0.01, lz, k * 1.7, 0.9 + (k % 3) * 0.2);
    }
  }

  /** The wagon with its side down, the contract on its easel, and the clock that is a minute short. */
  function seat(h, lamp) {
    const r = R.wagon;
    const y = h.sample(r.x, r.z + 8);
    const [wx, wz] = [r.x, r.z - 5.4];
    h.one('carnival-wagon', buildShowWagon(), wx, y - 0.03, wz);
    for (let u = -3.8; u <= 3.9; u += 0.95) for (const d of [-1.2, 0, 1.2, 2.4]) h.solid(wx + u, wz + d, 0.8);
    h.solid(wx, wz + 3.2, 0.9);
    h.hold(wx, wz, 5.4, 0);
    h.lamp(wx, 3, wz + 3.4, WARM, 13, 1.5);
    h.halo(wx, y + 2.6, wz, 2.6, WARM, 0.34, 0.06);
    const [cx, cz] = [r.x - 7.4, r.z + 2.6];
    h.one('carnival-contract', buildContract(), cx, y - 0.03, cz, 0.9);
    for (const u of [-0.9, 0, 0.9]) h.solid(cx + Math.cos(0.9) * u, cz - Math.sin(0.9) * u, 0.7);
    h.hold(cx, cz, 2, 0);
    h.lamp(cx + 1.6, 2.4, cz + 1.4, 0xff5a4a, 8, 1);
    const [kx, kz] = [r.x + 7.4, r.z + 2.4];
    const clock = h.one('carnival-clock', buildStoppedClock(), kx, y - 0.03, kz, -0.8);
    h.solid(kx, kz, 1.1);
    h.hold(kx, kz, 1.6, 0);
    h.lamp(kx - 1.6, 3.4, kz + 1.6, WARM, 9, 1.2);
    h.halo(kx - 0.3, y + 4.1, kz + 0.4, 2.4, WARM, 0.3, 0.02);
    const [long, short] = [h.model(buildClockHands(true)), h.model(buildClockHands(false))];
    long.position.set(0, 4.1, 0.42);
    short.position.set(0, 4.1, 0.4);
    short.rotation.z = (TAU / 720) * 1;
    clock.add(long, short);
    // It gets as far as the stroke, and thinks better of it.
    moving.push((t) => { const c = t % 4; const go = c < 0.18 ? c / 0.18 : c < 0.5 ? 1 - (c - 0.18) / 0.32 : 0; long.rotation.z = (TAU / 60) * (1 - go * 0.85); });
    const m = M(h);
    for (const [dx, dz] of [[-9, 8.6], [9, 8.6], [-9.2, -2], [9.2, -2.4]]) if (h.claim(r.x + dx, r.z + dz, 0.7, { solid: 0.4, gap: 0.4 })) lamp(WARM, 1.15)(r.x + dx, h.sample(r.x + dx, r.z + dz), r.z + dz, 0);
    for (const [dx, dz, k] of [[-8.8, -6, 1], [8.8, -6.4, 2]]) if (h.claim(r.x + dx, r.z + dz, 1.2, { solid: 1, gap: 0.4 })) h.put(m.goods[k], r.x + dx, y - 0.03, r.z + dz, dx > 0 ? -1 : 1);
  }

  /** What is on the canvas itself: a playbill now and then. */
  function walls(h, s) {
    if (s.nz > 0.5 && s.n < 0.07 && s.room(s.x, s.z, 5)) h.put(M(h).bills[Math.floor(s.v * 6)], s.x + s.nx * 0.2, s.base, s.z + s.nz * 0.2, s.yaw, 1);
  }

  /** One rope: a proscenium over the way, its curtain drawn to, and the red rope before it. */
  function ward(h, w, y) {
    const yaw = Math.atan2(w.nx, w.nz);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const at = (x, z) => [w.x - h.OX + c * x + s * z, w.z - h.OZ - s * x + c * z];
    const m = M(h);
    const frame = new THREE.Group();
    frame.name = `carnival-gate-${w.crew}`;
    frame.position.set(w.x, y, w.z);
    // Its front is to those who come up to it.
    frame.rotation.y = yaw + Math.PI;
    const arch = new THREE.Group();
    arch.name = 'carnival-proscenium';
    const [ax, az] = at(0, -w.mouth);
    arch.position.set(h.OX + ax, y, h.OZ + az);
    arch.rotation.y = yaw + Math.PI;
    arch.add(h.model(m.arches[w.crew - 1]));
    for (const side of [-1, 1]) {
      h.hold(...at(side * 5.1, -w.mouth), 1.5, 1.05);
      const [bx, bz] = at(side * 5.1, -w.mouth - 1.8);
      h.lamp(bx, 3, bz, WARM, 9, 1.1);
      h.halo(bx, y + 3.2, bz, 2, WARM, 0.22, 0.05);
    }
    const halves = m.curtains.map((p) => h.model(p));
    const wide = (w.half + 0.4) / 4.7;
    const rope = h.model(m.rope[0]);
    rope.scale.x = (w.half * 2) / 7.9;
    rope.position.z = 1.5;
    frame.add(...halves, rope);
    h.group.add(frame, arch);
    h.halo(w.x - h.OX, y + 2.4, w.z - h.OZ, 2.6, ROSE, 0.1, 0.2);
    return {
      frame,
      arch,
      top: 8.8,
      /** `shut` 1 the curtain drawn to and the rope up, 0 the curtain bunched at the sides and the rope let down. */
      set(shut, seconds) {
        halves.forEach((g, k) => {
          const side = k ? 1 : -1;
          g.scale.x = wide * (0.1 + 0.9 * shut);
          g.position.x = side * (1 - shut) * (w.half + 0.4) * 0.9;
          g.position.z = Math.sin(seconds * 0.8 + k * 2) * 0.05 * shut;
        });
        rope.position.y = (shut - 1) * 1.5;
        rope.visible = shut > 0.05;
      },
    };
  }

  return { dress, walls, ward, tick(t) { for (const fn of moving) fn(t); } };
}

/** The Midnight Carnival as one of the game's dens. `buildCasDen` is passed in (it imports this file). */
export function buildCarnival(world, buildCasDen) {
  return buildWardedDen(world, buildCasDen, {
    def: V,
    kit: CARNIVAL_KIT,
    mood: MOOD,
    moodBoss: MOOD_TOP,
    moods: MOODS,
    land: buildCarnivalLand,
    ...makeCarnival(),
    seat: { x: R.wagon.x, z: R.wagon.z, hw: 6, hd: 6 },
    words: {
      opens: 'The curtain goes up',
      again: (name) => `${name} is back on, and the red rope with it.`,
      held: (name, left) => `The red rope is across the way. ${left} of the company of ${name} ${left === 1 ? 'is' : 'are'} still on.`,
    },
    color: ROSE,
    dust: 0xd8a868,
    light: WARM,
  });
}
