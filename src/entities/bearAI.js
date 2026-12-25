import { clamp } from '../engine/voxel.js';
import { monsterVoice } from '../net/hunterSound.js';
import { BEAR } from './materialsForest.js';
import { TAU, turn, strike, angDiff } from './beastMove.js';
import { shock } from './impactFx.js';

/**
 * Grizzly Bear: a lone man-eater of the deep woods. Its body is src/entities/grizzlyForm.js, and how it moves
 * src/entities/grizzly.js; here are its voice, the weight of its landing, and `think`, which runs the bears that only this
 * browser owns (the landing tour's): it stands and bellows the moment it sees a hunter, comes on at a gallop, and in reach
 * rears up and drops its whole weight on both paws. World 1 runs the rest with its shared chase, windup, attack and recover.
 */
const COL = [BEAR.coat, BEAR.dark, BEAR.tip];
const DUST = 0x8a7a5c;
export const DUR = { roar: 1.25, maulwind: 0.55, maul: 0.35, recover: 0.55 };
/** How far through the blow the paws meet the ground, and how long that is. */
const SLAM_AT = 0.42;
export const SLAM_IN = DUR.maul * SLAM_AT;
/** How long the charging roar plays over the run when World 1 sends the bear after a hunter. */
export const BELLOW = 0.95;

export const FX = {
  spark: [0xfff2c0, 0xffb347, 0xffffff],
  burst: [BEAR.coat, BEAR.dark, BEAR.tip],
  death: [BEAR.coat, BEAR.lo, BEAR.dark, BEAR.tip],
  tele: 0xff7a3a,
  accel: 7,
  knock: 1.2,
  stun: 0.1,
  plateY: 3.0,
  deathDur: 2.1,
  heavy: true,
  noLift: true,
};

const WIND = new Set(['maulwind']);
const BUSY = new Set(['maulwind', 'maul', 'roar']);
export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

function voice(m) {
  return monsterVoice(m.game, m);
}

/** The roar: a deep falling bellow with a rasp over it. */
export function roarSound(m) {
  try {
    const v = voice(m);
    v.tone(92, 0.95, 'sawtooth', 0.11, -34);
    v.tone(61, 1.05, 'square', 0.06, -18);
    v.tone(180, 0.5, 'sawtooth', 0.035, -90);
  } catch { /* node tests stub audio */ }
}

export function growlSound(m) {
  try {
    voice(m).tone(74, 0.5, 'sawtooth', 0.08, 26);
  } catch { /* node tests stub audio */ }
}

/** Its blow lands: a thud, and as much of a ring of dust and torn turf as there was weight behind it (`hard`, 0 to 1). */
export function slam(m, hard = 1) {
  if (!hard) return;
  const g = m.game;
  const bs = m.baseScale || 1;
  const fx = m.x + Math.sin(m.yaw) * 1.5 * bs;
  const fz = m.z + Math.cos(m.yaw) * 1.5 * bs;
  try {
    if (hard > 0.5) shock(g, fx, m.y, fz, DUST, 1.7 * bs);
    g.fx.dust(fx, m.y, fz, Math.round(12 * hard), 2.2, DUST);
    const v = voice(m);
    v.tone(52, 0.24, 'square', 0.12 * hard, -22);
    v.tone(120, 0.12, 'sawtooth', 0.05, -60);
    if (Math.hypot(g.player.pos.x - m.x, g.player.pos.z - m.z) < 9) g.shake?.(0.24 * hard);
  } catch { /* node tests stub fx */ }
}

export function think(m, dt, c) {
  const { P, dist, sees } = c;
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
      m.yaw = toP;
      go('roar');
      roarSound(m);
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 3 + Math.random() * 5;
      const a = Math.random() * TAU;
      const r = 2 + Math.random() * 6;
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
    turn(m, Math.atan2(tx, tz), 1.6, dt);
    return [Math.sin(m.yaw) * sp * 0.34, Math.cos(m.yaw) * sp * 0.34];
  }

  if (st === 'roar') {
    turn(m, toP, 1.6, dt);
    if (m.t >= DUR.roar) go('chase');
    return [0, 0];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.6) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 8;
      return [0, 0];
    }
    turn(m, toP, 2.6, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    if (m.cd <= 0 && off < 0.55 && dist < 2.9) {
      go('maulwind');
      m.pawN = (m.pawN || 0) + 1;
      m.warn('line', 3, 3.6, DUR.maulwind);
      growlSound(m);
      return [0, 0];
    }
    const k = (dist > 2.3 ? 1 : 0.05) * clamp(1 - off / 1.5, 0.2, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === 'maulwind') {
    turn(m, toP, 1.6, dt);
    if (m.t >= DUR.maulwind) {
      m.clearWarn();
      go('maul');
    }
    return [0, 0];
  }

  if (st === 'maul') {
    // The paw lands as the body comes down, not as it starts to fall.
    if (!m.hitDone && m.t >= DUR.maul * SLAM_AT && strike(m, P, { dmg: m.def.dmg, reach: 3.3, arc: 0.95, knock: 7, col: COL })) {
      m.hitDone = true;
      m.game.audio.hit?.();
    }
    if (m.t >= DUR.maul) {
      go('recover');
      m.cd = 0.9 + Math.random() * 0.6;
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
