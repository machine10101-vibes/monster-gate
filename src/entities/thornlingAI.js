import { clamp } from '../engine/voxel.js';
import { VEL } from '../data/velthra.js';
import { TAU, turn, strike, angDiff, packmates } from './beastMove.js';
import { scatter } from './impactFx.js';

/**
 * Thornling: knee-high crawlers of living bramble that nest in packs along the root tunnel of the Briarheart
 * Hollow, each one a tangle of briar canes round a glowing seed. When one sees a hunter the whole pack wakes.
 * Close in they scuttle up and snap with their thorn mandibles (bite); a few lengths off they rear and spit a
 * fan of thorns (volley). Both are marked on the ground while they wind up.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `bitewind` and `bite`. How it moves is in src/entities/thornling.js.
 */
const COL = [VEL.roseHi, VEL.thornHi, VEL.sapHi];
export const DUR = { bitewind: 0.45, bite: 0.3, spitwind: 0.7, spit: 0.35, recover: 0.55 };
/** The bite's reach and arc, and the volley's range band, fan and thorns. */
export const BITE = { reach: 2.4, arc: 0.8, knock: 5 };
export const VOLLEY = { min: 4.5, max: 11, n: 3, fan: 0.22, speed: 15 };

export const FX = {
  spark: [VEL.roseHi, VEL.sapHi, 0xffffff],
  burst: [VEL.thorn, VEL.leaf, VEL.barkMid],
  death: [VEL.thorn, VEL.leaf, VEL.sap, VEL.barkMid],
  tele: 0xff3a5a,
  accel: 12,
  accelFn: (m) => (m.state === 'bite' ? 36 : 12),
  knock: 2,
  stun: 0.12,
  plateY: 2.2,
  deathDur: 1.4,
  heavy: true,
};

export const busy = (m) => m.state === 'bite' || m.state === 'bitewind' || m.state === 'spit' || m.state === 'spitwind';
export const holdsWarn = (m) => m.state === 'bitewind' || m.state === 'spitwind';

/** A fan of thorns spat at the hunter. */
function volley(m, P) {
  const g = m.game;
  const a0 = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);
  for (let i = 0; i < VOLLEY.n; i++) {
    const a = a0 + (i - (VOLLEY.n - 1) / 2) * VOLLEY.fan;
    g.spawnProjectile({ owner: 'enemy', kind: 'arrow', skill: 'poisonvolley', x: m.x + Math.sin(a) * 0.8, y: m.y + 0.8, z: m.z + Math.cos(a) * 0.8, vx: Math.sin(a) * VOLLEY.speed, vz: Math.cos(a) * VOLLEY.speed, vy: 0.4, gravity: 1.2, dmg: Math.max(2, m.def.dmg - 2), life: 1.1, r: 0.3 });
  }
  scatter(g, m.x + Math.sin(a0) * 0.8, m.y + 0.9, m.z + Math.cos(a0) * 0.8, [VEL.sapHi, VEL.leafHi, VEL.rose], 8, 3, 0.08, 0.35);
  g.audio.tone(380, 0.12, 'square', 0.05, -200);
}

export function think(m, dt, c) {
  const { g, P, dist, sees } = c;
  const st = m.state;
  const sp = m.def.speed;
  const go = (to) => {
    m.state = to;
    m.t = 0;
    m.hitDone = false;
  };
  const toP = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);

  if (st === 'idle' || st === 'wander') {
    if (sees) {
      go('chase');
      // The whole pack wakes.
      for (const o of packmates(m, 10)) if (o.state === 'idle' || o.state === 'wander') o.state = 'chase';
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 2 + Math.random() * 4;
      const a = Math.random() * TAU;
      const r = Math.random() * 2.5;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.6 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.5) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 4, dt);
    return [Math.sin(m.yaw) * sp * 0.3, Math.cos(m.yaw) * sp * 0.3];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.5) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 6;
      return [0, 0];
    }
    turn(m, toP, 5, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    if (m.cd <= 0 && off < 0.45) {
      if (dist < BITE.reach + 0.3) {
        go('bitewind');
        m.warn('line', 1.8, BITE.reach + 0.6, DUR.bitewind);
        g.audio.tone(300, 0.15, 'square', 0.04, -80);
        return [0, 0];
      }
      if (dist > VOLLEY.min && dist < VOLLEY.max && Math.random() < dt * 1.6) {
        go('spitwind');
        m.warn('line', 2.6, VOLLEY.max, DUR.spitwind);
        g.audio.tone(200, 0.3, 'triangle', 0.05, 80);
        return [0, 0];
      }
    }
    const k = (dist > 1.9 ? 1 : 0.1) * clamp(1 - off / 1.4, 0.15, 1);
    // They scuttle in a jittery zig-zag.
    const zig = Math.sin(m.t * 9 + m.x) * 0.35;
    return [Math.sin(m.yaw + zig) * sp * k, Math.cos(m.yaw + zig) * sp * k];
  }

  if (st === 'bitewind' || st === 'spitwind') {
    turn(m, toP, st === 'spitwind' ? 3 : 2.4, dt);
    if (m.t >= DUR[st]) {
      m.clearWarn();
      if (st === 'spitwind') {
        go('spit');
        volley(m, P);
      } else go('bite');
    }
    return [0, 0];
  }

  if (st === 'bite') {
    if (!m.hitDone && strike(m, P, { dmg: m.def.dmg, reach: BITE.reach + 0.4, arc: BITE.arc, knock: BITE.knock, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.bite) {
      go('recover');
      m.cd = 1.1 + Math.random() * 0.8;
      return [0, 0];
    }
    const v = 8 * (1 - clamp(m.t / DUR.bite, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
  }

  if (st === 'spit') {
    if (m.t >= DUR.spit) {
      go('recover');
      m.cd = 1.6 + Math.random() * 1.2;
    }
    return [0, 0];
  }

  if (st === 'recover') {
    if (m.t >= DUR.recover) go('chase');
    return [0, 0];
  }
  go('chase');
  return [0, 0];
}
