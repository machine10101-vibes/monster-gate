/**
 * How World 1's monsters move: the one place their walking, turning and idling is decided, so every hunter sees the
 * same thing (server/world.js runs it; the hunters' screens only draw it, src/entities/serverMotion.js).
 *
 * A monster has a heading and a speed, not just a position. It turns at a rate its size allows, speeds up and slows
 * down instead of starting and stopping dead, slows for a sharp turn, and brakes as it reaches its goal, so its path
 * curves the way an animal's does. It notices a hunter before it charges, faces a hunter before it strikes, and at
 * its post it looks about and ambles between the roam spots sampled around it (server/roam-spots.js), where the
 * ground is known to be clear.
 */

import { THRONE_GUARDS, THRONE_LORDS } from '../src/data/throneLords.js';
import { GREAT_BOSSES, GREAT_TYPES } from '../src/data/greatBosses.js';
import { GREAT_MOBS } from '../src/data/greatMobs.js';
import { GRAND_BODY, GRAND_HEAVY } from '../src/data/grandBosses.js';

export const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Big, heavy monsters: they turn and gather speed slowly. */
const HEAVY = new Set([
  'giantrat', 'trex', 'snowyeti', 'yetiking', 'giantbudgedragon', 'lavabudgedragon', 'budgedragon', 'varkarn', 'morrowgaunt',
  'bellwarden', 'quagmaw', 'grimthresh', 'velthra', 'skyrend', 'sandworm', 'darksycledragon', 'volcanum',
  'demonknight', 'holyknight', 'keepwarden', 'grandiose', 'grizzly', 'greaterdemon', 'sobekar', 'pirateking', 'firstmate',
  'darkprince', 'shadowguard', 'blackrockking', 'slagmaster',
  'cyclopsking', 'herdmaster', 'stoneseer', 'cyclopsbrute', 'cyclopshurler', 'magmalord', 'furnacewarden', 'flamecaller', 'cinderthrall', 'embercaster',
  'pittyrant', 'chainwarden', 'hellbrute', 'hellcaller', 'greatsphinx', 'sunvizier', 'embalmer',
  ...THRONE_GUARDS, ...THRONE_LORDS, ...GREAT_TYPES, ...GRAND_HEAVY, 'courtthrall', 'hiveguard',
]);

/** How far apart two monsters keep (each one's share of it), by kind; 0.7 for the rest. */
const BODY = {
  ...Object.fromEntries([...Object.entries(GREAT_BOSSES), ...Object.entries(GREAT_MOBS)].map(([type, b]) => [type, b.radius])),
  giantrat: 1.25, trex: 2.2, snowyeti: 1.4, yetiking: 3, budgedragon: 1.2, lavabudgedragon: 1.2, giantbudgedragon: 3, sandworm: 1.4,
  varkarn: 2.4, morrowgaunt: 2.2, bellwarden: 2.4, quagmaw: 2.4, grimthresh: 2, velthra: 2, skyrend: 2.2,
  cow: 0.85, tiger: 0.9, oasiscroc: 1, giantsnowwolf: 1, demonknight: 0.9, holyknight: 0.9, keepwarden: 1, grizzly: 1.3, lesserdemon: 0.8, greaterdemon: 1.3, sobekar: 2.6, sickleraptor: 0.9, pirateking: 1.3, firstmate: 1, darkprince: 1.3, shadowguard: 1, blackrockking: 1.5, slagmaster: 1.1,
  cyclopsking: 2.3, herdmaster: 1.6, stoneseer: 1.45, cyclopsbrute: 1.25, cyclopshurler: 1.1, magmalord: 2.3, furnacewarden: 1.55, flamecaller: 1.2, cinderthrall: 1.05, embercaster: 0.95,
  pittyrant: 2.5, chainwarden: 1.6, hellbrute: 1.2, hellcaller: 1, greatsphinx: 2.9, sunvizier: 1.25, tombjackal: 1, embalmer: 0.95,
  holythroneguard: 0.95, holylightbearer: 0.9, dawnmarshal: 1.15, holyjuggernaut: 1.8,
  demonthroneguard: 0.95, demonhellcaster: 0.9, hellmarshal: 1.15, shadowking: 1.8,
  orcwarrior: 0.85, darkdwarfwarrior: 0.85,
  ...GRAND_BODY,
};

/** Share of full speed for an amble round the post, and for the walk home after a hunt. */
export const AMBLE = 0.34;
export const RETURN = 0.6;
/** How fast a monster turns its head and body to look about (rad/s). */
export const LOOK_TURN = 1.5;
/** How long it takes in a hunter it has just noticed before it moves (ms). */
export const NOTICE_MS = [260, 520];
/** A strike starts only once the monster faces its hunter this closely (rad). */
export const FACE_TO_STRIKE = 0.55;

export function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function bodyOf(type) {
  return BODY[type] ?? 0.7;
}

/** Turn rate (rad/s), acceleration and braking (units/s²) for a monster of this kind and speed. */
export function motionProfile(monster) {
  const speed = monster.speed || 2.8;
  const heavy = HEAVY.has(monster.type);
  return {
    speed,
    turn: heavy ? clamp(0.9 + speed * 0.4, 1.4, 2.8) : clamp(1.6 + speed * 0.8, 3, 7),
    accel: speed * (heavy ? 1.4 : 2.6),
    decel: speed * (heavy ? 2.2 : 3.6),
  };
}

/** Turn the monster toward `yaw` at no more than `rate` rad/s. Returns the angle still to turn. */
export function turnToward(monster, yaw, rate, dt) {
  const d = angDiff(monster.yaw || 0, yaw);
  const s = clamp(d, -rate * dt, rate * dt);
  monster.yaw = wrap((monster.yaw || 0) + s);
  return Math.abs(d - s);
}

/** Slow to a stop where it stands. */
export function brake(monster, dt) {
  monster.mv = Math.max(0, (monster.mv || 0) - motionProfile(monster).decel * dt);
}

/**
 * One step toward (gx, gz): turn toward it, gather or shed speed, and move along the heading (bent a little toward
 * the goal so it never circles it). Stops `stop` short of the goal. Returns the next spot, or null for no step.
 * The caller decides whether the spot is allowed; `monster.mv` is its speed (units/s).
 */
export function steer(monster, gx, gz, { maxSpeed, stop = 0, turnMul = 1 }, dt) {
  const p = motionProfile(monster);
  const dx = gx - monster.x;
  const dz = gz - monster.z;
  const d = Math.hypot(dx, dz);
  const want = d > 1e-4 ? Math.atan2(dx, dz) : (monster.yaw || 0);
  const err = turnToward(monster, want, p.turn * turnMul, dt);
  const room = Math.max(0, d - stop);
  // Facing away it shuffles round first; it only runs flat out once it points where it is going.
  const facing = clamp(Math.cos(err), 0, 1);
  let cap = maxSpeed * (0.12 + 0.88 * facing * facing);
  // Brakes in time to stop at the goal.
  cap = Math.min(cap, Math.sqrt(2 * p.decel * room));
  const v = monster.mv || 0;
  monster.mv = v < cap ? Math.min(cap, v + p.accel * dt) : Math.max(cap, v - p.decel * dt);
  const step = Math.min(monster.mv * dt, room);
  if (step <= 1e-4 || d <= 1e-4) return null;
  const hx = Math.sin(monster.yaw);
  const hz = Math.cos(monster.yaw);
  const mx = hx * 0.65 + (dx / d) * 0.35;
  const mz = hz * 0.65 + (dz / d) * 0.35;
  const ml = Math.hypot(mx, mz) || 1;
  return { x: monster.x + (mx / ml) * step, z: monster.z + (mz / ml) * step };
}

/**
 * A hunter the monster has just turned its attention to: a moment to take it in (turning toward it, not moving)
 * before the chase. Returns true while it is still noticing.
 */
export function noticing(monster, target, t, rand = Math.random) {
  const id = target ? target.id ?? 'target' : null;
  if (id !== (monster.focusId ?? null)) {
    monster.focusId = id;
    monster.noticeUntil = id != null ? t + NOTICE_MS[0] + rand() * (NOTICE_MS[1] - NOTICE_MS[0]) : 0;
  }
  return id != null && t < (monster.noticeUntil || 0);
}

/**
 * What a monster with no hunter does. Away from its post it walks home; at its post it rests, looks about, or
 * ambles out to one of its roam spots (`monster.roam`, [[x, z], …]) and back. Returns the next spot, or null.
 */
export function idleStep(monster, t, dt, rand = Math.random) {
  const p = motionProfile(monster);
  const hx = monster.homeX ?? monster.x;
  const hz = monster.homeZ ?? monster.z;
  const away = Math.hypot(monster.x - hx, monster.z - hz);
  const reach = monster.roamR || 0;
  // Out past its roam spots (after a hunt): it walks back to the post itself before it idles again.
  if (!monster.goal && (monster.homing || away > reach + 1.5)) {
    monster.homing = away > 0.35;
    if (monster.homing) {
      monster.lookYaw = null;
      return steer(monster, hx, hz, { maxSpeed: p.speed * RETURN, stop: 0.2 }, dt);
    }
  }
  if (monster.idleAt == null) monster.idleAt = t + 800 + rand() * 4200;
  if (monster.goal) {
    const g = monster.goal;
    const next = steer(monster, g.x, g.z, { maxSpeed: p.speed * AMBLE }, dt);
    if (!next || Math.hypot(g.x - monster.x, g.z - monster.z) < 0.15) {
      monster.goal = null;
      monster.idleAt = t + 2200 + rand() * 5800;
    }
    return next;
  }
  brake(monster, dt);
  if (monster.lookYaw != null) {
    if (turnToward(monster, monster.lookYaw, LOOK_TURN, dt) < 0.02) monster.lookYaw = null;
    return null;
  }
  if (t < monster.idleAt) return null;
  monster.idleAt = t + 2200 + rand() * 5800;
  const r = rand();
  const spots = monster.roam || [];
  if (spots.length && r < 0.5) {
    // Out from the post to a spot, then back: the paths sampled clear all run through the post.
    if (away > 0.6) monster.goal = { x: hx, z: hz };
    else {
      const [x, z] = spots[Math.floor(rand() * spots.length) % spots.length];
      monster.goal = { x, z };
    }
  } else if (r < 0.88) {
    monster.lookYaw = wrap((monster.yaw || 0) + (rand() - 0.5) * 2.6);
  }
  return null;
}

/**
 * Monsters on the move keep a body's width apart instead of piling into one spot. `list` is the monsters to space
 * (moving ones); `allowed(m, x, z)` says whether a pushed spot is still fine for it.
 */
export function spaceApart(list, dt, allowed = () => true) {
  if (list.length < 2) return;
  const cell = 4;
  const grid = new Map();
  for (const m of list) {
    const k = `${Math.floor(m.x / cell)},${Math.floor(m.z / cell)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(m);
  }
  const push = new Map();
  for (const m of list) {
    const cx = Math.floor(m.x / cell);
    const cz = Math.floor(m.z / cell);
    for (let ix = cx - 1; ix <= cx + 1; ix++) {
      for (let iz = cz - 1; iz <= cz + 1; iz++) {
        for (const o of grid.get(`${ix},${iz}`) || []) {
          if (o === m || (o.zone || '') !== (m.zone || '')) continue;
          const min = bodyOf(m.type) + bodyOf(o.type);
          const dx = m.x - o.x;
          const dz = m.z - o.z;
          const d = Math.hypot(dx, dz);
          if (d >= min) continue;
          const nx = d > 1e-4 ? dx / d : Math.cos(m.id?.length || 1);
          const nz = d > 1e-4 ? dz / d : Math.sin(m.id?.length || 1);
          const k = Math.min(1, (min - d) / min) * 2.4 * dt;
          const acc = push.get(m) || { x: 0, z: 0 };
          acc.x += nx * k;
          acc.z += nz * k;
          push.set(m, acc);
        }
      }
    }
  }
  for (const [m, acc] of push) {
    const x = m.x + acc.x;
    const z = m.z + acc.z;
    if (allowed(m, x, z)) {
      m.x = x;
      m.z = z;
    }
  }
}
