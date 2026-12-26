import { clamp } from '../engine/voxel.js';
import { DEMON_COLORS, GREATER_DEMON_SCALE } from './demonModel.js';
import { animateGreaterDemon, bellow, buildGreaterDemon, deadGreaterDemon, GREATER_DUR, rattle } from './greaterDemon.js';
import { animateLesserDemon, buildLesserDemon, clawSide, deadLesserDemon, hiss, LESSER_DUR, shriek } from './lesserDemon.js';
import { TAU, angDiff, strike, turn } from './beastMove.js';

/**
 * The demons of the volcanic wastes. Both walk upright, hunched, with their shackled arms hanging and the broken
 * chains dragging on the ground behind them.
 *
 * Lesser Demon
 *   Shriek  the moment it sees a hunter it throws its arms wide and screams, then comes on at a loping run
 *   Rake    in reach it draws one clawed hand back over its shoulder and rakes it down across the hunter; the hands
 *           take turns
 * Greater Demon
 *   Roar    it bellows, and walks the hunter down
 *   Smite   it swings both arms up over its head, chains and all, and brings them down together in front of it:
 *           the ground cracks where the fists and the chains land
 *   Sweep   it swings the chain on one wrist round at the length of its arm
 *   Stamp   it lifts a hoof and brings it down, and the ground breaks round it
 *
 * How they are built and how they move is in src/entities/lesserDemon.js and src/entities/greaterDemon.js.
 *
 * On World 1 the server runs both with the shared chase / windup / attack / recover states, which serverAnim.js maps
 * onto `clawwind` and `claw` (Lesser) or `slamwind` and `slam` (Greater). Everything a hunter sees here (which hand,
 * the scream, the dust) is worked out from what World 1 tells every screen alike, so two hunters fighting one demon
 * see the same fight. `think` runs the demons that only this browser owns (debug spawns and the landing tour's).
 */
export const TYPES = new Set(['lesserdemon', 'greaterdemon']);

export const DEFS = {
  // Level 12: a match for a Demon Knight, quicker on its feet and without the armour.
  lesserdemon: { name: 'Lesser Demon', hp: 340, radius: 0.8, speed: 3.6, dmg: 6, gold: [95, 150], aggro: 14, build: buildLesserDemon },
  // Level 160: it stands with the Lava Budge Dragons of the caldera and hits harder than they do.
  greaterdemon: { name: 'Greater Demon', hp: 900, radius: 1.25, speed: 3.4, dmg: 9, gold: [420, 640], aggro: 16, build: buildGreaterDemon },
};

/** What each demon's attack is called, how long each beat lasts, what it sounds like, and how it is shaped. */
const KIND = {
  lesserdemon: { wind: 'clawwind', hit: 'claw', both: false, dur: LESSER_DUR, cry: shriek, draw: hiss, hitAt: 0.4, reach: 3, arc: 1.0, knock: 5, col: DEMON_COLORS.lesser },
  greaterdemon: { wind: 'slamwind', hit: 'slam', both: true, dur: GREATER_DUR, cry: bellow, draw: rattle, hitAt: 0.45, reach: 3.6, arc: 0.9, knock: 9, col: DEMON_COLORS.greater },
};
export const DEMON_KIND = KIND;
const kindOf = (m) => KIND[m.type] || KIND.lesserdemon;

export const FX = {
  lesserdemon: {
    spark: [0xffe0a0, 0xff5a2a, 0xffffff],
    burst: DEMON_COLORS.lesser,
    death: [...DEMON_COLORS.lesser, 0x1a0808],
    tele: 0xff3a1a,
    accel: 10,
    knock: 2.2,
    stun: 0.12,
    plateY: 2.75,
    deathDur: 2.5,
  },
  greaterdemon: {
    spark: [0xffd27a, 0xff4a12, 0xffffff],
    burst: DEMON_COLORS.greater,
    death: [...DEMON_COLORS.greater, 0x120505],
    tele: 0xff4a10,
    accel: 7,
    knock: 1,
    stun: 0.08,
    plateY: 2.75 * GREATER_DEMON_SCALE,
    deathDur: 2.8,
    heavy: true,
    noLift: true,
  },
};

const isWind = (s) => s === 'clawwind' || s === 'slamwind';
const isHit = (s) => s === 'claw' || s === 'slam';
export const busy = (m) => isWind(m.state) || isHit(m.state) || m.state === 'roar';
export const holdsWarn = (m) => isWind(m.state);

export { clawSide };

export function think(m, dt, c) {
  const { P, dist, sees } = c;
  const K = kindOf(m);
  const D = K.dur;
  const st = m.state;
  const sp = m.def.speed;
  const bs = m.baseScale || 1;
  const go = (to) => {
    m.state = to;
    m.t = 0;
    m.hitDone = false;
  };
  const toP = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);

  if (st === 'idle' || st === 'wander') {
    if (sees) {
      m.yaw = toP;
      go('roar');
      K.cry(m);
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 3 + Math.random() * 5;
      const a = Math.random() * TAU;
      const r = 2 + Math.random() * 5;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.6 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.8) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 1.8, dt);
    return [Math.sin(m.yaw) * sp * 0.34, Math.cos(m.yaw) * sp * 0.34];
  }

  if (st === 'roar') {
    turn(m, toP, 1.8, dt);
    if (m.t >= D.roar) go('chase');
    return [0, 0];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.6) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 8;
      return [0, 0];
    }
    turn(m, toP, K.both ? 2.4 : 3.6, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    const near = K.reach - 0.5 + (bs - 1) * 0.4;
    if (m.cd <= 0 && off < 0.55 && dist < near) {
      go(K.wind);
      m.clawN = (m.clawN || 0) + 1;
      m.warn('line', K.both ? 3.2 : 2.4, K.reach + 0.3, D.wind);
      K.draw(m);
      return [0, 0];
    }
    const k = (dist > near - 0.6 ? 1 : 0.05) * clamp(1 - off / 1.5, 0.2, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === K.wind) {
    turn(m, toP, 1.6, dt);
    if (m.t >= D.wind) {
      m.clearWarn();
      go(K.hit);
    }
    return [0, 0];
  }

  if (st === K.hit) {
    if (!m.hitDone && m.t >= D.hit * K.hitAt && strike(m, P, { dmg: m.def.dmg, reach: K.reach, arc: K.arc, knock: K.knock, col: K.col })) {
      m.hitDone = true;
      m.game.audio.hit?.();
    }
    if (m.t >= D.hit) {
      go('recover');
      m.cd = (K.both ? 1.1 : 0.6) + Math.random() * 0.6;
    }
    return [0, 0];
  }

  if (st === 'recover') {
    if (m.t >= D.recover) go('chase');
    return [0, 0];
  }
  go('chase');
  return [0, 0];
}

export const animate = (m, dt, ctx) => (m.type === 'greaterdemon' ? animateGreaterDemon : animateLesserDemon)(m, dt, ctx);
export const dead = (m, dt, c) => (m.type === 'greaterdemon' ? deadGreaterDemon : deadLesserDemon)(m, dt, c);
