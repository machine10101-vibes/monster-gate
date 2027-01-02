/**
 * The cows of the farm country: where every herd grazes and how a cow behaves. World 1 runs every one of them
 * (server/content.js, server/world.js tickCow), so all hunters see the same herd; the browser's own Spawner fills the
 * same herds only on a dev-server hunt without World 1.
 *
 * A cow never fights. It grazes, ambles about its pasture and, when it is struck, bolts from the hunter who struck it,
 * and the cows beside it bolt too. It never leaves its pasture: the open ones were sampled from the built world (level,
 * dry, clear of props, trees and roads), the others are the farms' own fenced pens.
 */
import { LONGACRE_ORIGIN, penBounds, penSpots } from './chickens.js';
import { FALENSTINE } from './falenstine.js';
import { FARMS } from './falenstineCountry.js';

export const COW_LEVEL = 5;
/** Seconds before a slain cow's place in the herd is filled. */
export const COW_RESPAWN = 25;
export const COW_WALK = 0.75;
export const COW_RUN = 4.2;
/** How fast a cow turns (rad/s), walking and running, and how fast it gathers speed. */
export const COW_TURN = 1.7;
export const COW_TURN_RUN = 4.2;
export const COW_ACCEL = 5;
/** How long a struck cow runs (ms), and how near a cow must be to take fright with it. */
export const COW_BOLT_MS = 3600;
export const COW_FRIGHT = 6;

const pasture = (cx, cz, hx, hz) => ({ cx, cz, hx, hz });
/** Wend Farm's pen, local to Longacre (the same numbers as LONGACRE_FARMS in src/world/ring.js). */
export const WEND_PEN = { x0: 104, z0: 112, x1: 128, z1: 122 };
const penOf = (o, p) => penBounds({ x0: o.x + p.x0, z0: o.z + p.z0, x1: o.x + p.x1, z1: o.z + p.z1 });
const falPen = (id) => {
  const [x0, z0, x1, z1] = FARMS.find((f) => f.id === id).pen;
  return penOf({ x: FALENSTINE.ox, z: FALENSTINE.oz }, { x0, z0, x1, z1 });
};

/** Every herd: where it is, the ground it keeps to, how many head, in how many to the row. */
export const HERDS = [
  { id: 'wend', place: 'Wend Farm on Longacre', pen: penOf(LONGACRE_ORIGIN, WEND_PEN), head: 6, cols: 3, fenced: true },
  { id: 'longacre', place: 'the Longacre pasture', pen: pasture(-120, 182, 12, 6), head: 8, cols: 4 },
  { id: 'eastleas', place: 'the Eastleas pasture', pen: pasture(187, 78, 8.5, 5), head: 5, cols: 3 },
  { id: 'hayfield', place: 'the Hayfield meadow', pen: pasture(213, 220, 7.5, 5), head: 5, cols: 3 },
  { id: 'hollin', place: 'Hollin Farm by Falenstine', pen: falPen('hollin'), head: 5, cols: 5, fenced: true },
  { id: 'marrow', place: 'Marrow Farm by Falenstine', pen: falPen('marrow'), head: 3, cols: 3, fenced: true },
  { id: 'silkreed', place: 'the meadow by Silkreed on Gidra', pen: pasture(1774, -1102, 9, 5), head: 6, cols: 3 },
  { id: 'maplehearth', place: 'the clearing east of Maplehearth on Gidra', pen: pasture(1677, -1625, 8, 5), head: 5, cols: 3 },
  { id: 'windtents', place: 'the grass by the Windtents on Gidra', pen: pasture(2574, -1534, 9, 5), head: 7, cols: 4 },
  { id: 'torwick', place: 'the heather below Torwick on Gidra', pen: pasture(2680, -1300, 9, 5), head: 6, cols: 3 },
];

/** Every cow's post: { id, herd, x, z, pen }. The id is its World 1 monster id. */
export function cowPosts() {
  return HERDS.flatMap((h) => penSpots(h.pen, h.head, h.cols).map((s, i) => ({ id: `cow_${h.id}_${i}`, herd: h.id, x: s.x, z: s.z, pen: h.pen })));
}

const TAU = Math.PI * 2;
const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Send a cow running from (x, z) until `until` (ms). */
export function spookCow(c, x, z, t, ms = COW_BOLT_MS) {
  c.fearX = x;
  c.fearZ = z;
  c.boltUntil = Math.max(c.boltUntil || 0, t + ms);
  c.goal = null;
}

/**
 * One step of a cow `c` ({ x, z, yaw, state, pen }) at time `t` (ms): it decides what it is doing, turns, gathers or
 * loses speed and moves, all inside its pasture. States: 'graze', 'idle', 'wander' and 'flee'. Returns true if it moved
 * or turned. World 1 and the browser's own hunt both run this one.
 */
export function stepCow(c, t, dt, random = Math.random) {
  const pen = c.pen || pasture(c.homeX ?? c.x, c.homeZ ?? c.z, 3, 3);
  const bolting = t < (c.boltUntil || 0);
  let wantYaw = c.yaw || 0;
  let want = 0;
  if (bolting) {
    c.state = 'flee';
    // Away from what frightened it, bent along the rail when there is no more field that way.
    let ax = c.x - (c.fearX ?? c.x);
    let az = c.z - (c.fearZ ?? c.z - 1);
    const d = Math.hypot(ax, az) || 1;
    ax /= d;
    az /= d;
    const ex = (c.x - pen.cx) / pen.hx;
    const ez = (c.z - pen.cz) / pen.hz;
    if (Math.abs(ex) > 0.72 && ax * ex > 0) ax = -Math.sign(ex) * 0.25;
    if (Math.abs(ez) > 0.72 && az * ez > 0) az = -Math.sign(ez) * 0.25;
    if (Math.hypot(ax, az) < 0.4) {
      // Cornered: it breaks past, along whichever way the field is longer.
      ax = -Math.sign(ex || 1);
      az = -Math.sign(ez || 1) * 0.4;
    }
    wantYaw = Math.atan2(ax, az);
    want = COW_RUN;
  } else {
    if (c.state === 'flee' || !c.state) {
      c.state = 'idle';
      c.nextAt = t + 900 + random() * 1200;
    }
    if (t >= (c.nextAt || 0)) {
      const r = random();
      if (r < 0.55) {
        c.state = 'graze';
        c.goal = null;
        c.nextAt = t + 4000 + random() * 6500;
      } else if (r < 0.68) {
        c.state = 'idle';
        c.goal = null;
        c.nextAt = t + 2200 + random() * 2600;
      } else {
        c.state = 'wander';
        c.goal = { x: pen.cx + (random() * 2 - 1) * pen.hx * 0.9, z: pen.cz + (random() * 2 - 1) * pen.hz * 0.9 };
        c.nextAt = t + 14000;
      }
    }
    if (c.state === 'wander' && c.goal) {
      const gx = c.goal.x - c.x;
      const gz = c.goal.z - c.z;
      if (Math.hypot(gx, gz) < 0.7) {
        c.state = 'graze';
        c.goal = null;
        c.nextAt = t + 4000 + random() * 6500;
      } else {
        wantYaw = Math.atan2(gx, gz);
        want = COW_WALK;
      }
    }
  }
  const off = angDiff(c.yaw || 0, wantYaw);
  const turn = (bolting ? COW_TURN_RUN : COW_TURN) * dt;
  const turned = clamp(off, -turn, turn);
  c.yaw = angDiff(0, (c.yaw || 0) + turned);
  // It slows for a sharp turn, so its path curves instead of sliding sideways.
  const goal = want * clamp(1 - (Math.abs(off) - 0.5) / 1.6, bolting ? 0.35 : 0.1, 1);
  const v = c.mv || 0;
  c.mv = goal > v ? Math.min(goal, v + COW_ACCEL * dt) : Math.max(goal, v - COW_ACCEL * 1.6 * dt);
  if (c.mv < 0.02) {
    c.mv = 0;
    return Math.abs(turned) > 1e-4;
  }
  c.x = clamp(c.x + Math.sin(c.yaw) * c.mv * dt, pen.cx - pen.hx, pen.cx + pen.hx);
  c.z = clamp(c.z + Math.cos(c.yaw) * c.mv * dt, pen.cz - pen.hz, pen.cz + pen.hz);
  return true;
}

/** The coats a cow may wear. */
export const COW_COATS = ['pied', 'russet', 'fawn'];
/** The coat of a cow, from its id, so that every hunter sees the same beast. */
export function cowCoat(id) {
  const m = /^cow_([a-z]+)_(\d+)$/.exec(String(id || ''));
  if (!m) return COW_COATS[0];
  const herd = Math.max(0, HERDS.findIndex((h) => h.id === m[1]));
  // Mostly pied, with a russet and a fawn in every herd.
  return ['pied', 'russet', 'pied', 'fawn'][(Number(m[2]) + herd) % 4];
}
