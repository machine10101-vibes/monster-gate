import { clamp } from '../engine/voxel.js';
import { QUAG } from '../data/quagmaw.js';
import { TAU, turn, strike, angDiff, packmates } from './beastMove.js';
import { scatter, shock } from './impactFx.js';

/**
 * Bogling: squat newt-things of mud and reed that lie in packs in the reeds along the boardwalk of the Drowned
 * Fen, the lures on their antennae glowing like lanterns over the water. When one sees a hunter the whole pack
 * wakes. Close in they snap with a wide newt mouth (bite) or rear up and belly-flop down in a spray of mud (slam);
 * a few lengths off they spit a gob of bog mud that slows a hunter it hits (spit). All are marked on the ground
 * while they wind up.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `bitewind` and `bite`. How it looks and moves is in src/entities/bogling.js.
 */
const COL = [QUAG.toothHi, QUAG.muckHi, QUAG.wisp];
const MUD = [QUAG.peat, QUAG.peatMid, QUAG.muckHi, QUAG.moss];
export const DUR = { bitewind: 0.45, bite: 0.3, slamwind: 0.7, slam: 0.45, spitwind: 0.65, spit: 0.35, recover: 0.6 };
/** The bite's reach and arc; the slam's ring; the spit's range band, speed and slow. */
export const BITE = { reach: 2.4, arc: 0.85, knock: 5 };
export const SLAM = { r: 2.7, knock: 8, mul: 1.3 };
export const SPIT = { min: 4.5, max: 12, speed: 14, slow: 1.8 };

export const FX = {
  spark: [QUAG.toothHi, QUAG.lanternHi, 0xffffff],
  burst: [QUAG.peat, QUAG.moss, QUAG.hideMid],
  death: [QUAG.peat, QUAG.moss, QUAG.hide, QUAG.lantern],
  tele: 0x9cff3a,
  accel: 12,
  accelFn: (m) => (m.state === 'bite' ? 36 : 12),
  knock: 2,
  stun: 0.12,
  plateY: 2,
  deathDur: 1.4,
  heavy: true,
};

const STATES = new Set(['bitewind', 'bite', 'slamwind', 'slam', 'spitwind', 'spit']);
export const busy = (m) => STATES.has(m.state);
export const holdsWarn = (m) => m.state === 'bitewind' || m.state === 'slamwind' || m.state === 'spitwind';

/** A gob of bog mud spat at the hunter: it slows them if it hits. */
function spit(m, P) {
  const g = m.game;
  const a = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);
  const d = Math.hypot(P.pos.x - m.x, P.pos.z - m.z);
  const life = d / SPIT.speed + 0.25;
  g.spawnProjectile({ owner: 'enemy', kind: 'mudspit', skill: 'mudspit', x: m.x + Math.sin(a) * 1, y: m.y + 0.9, z: m.z + Math.cos(a) * 1, vx: Math.sin(a) * SPIT.speed, vz: Math.cos(a) * SPIT.speed, vy: 2.4, gravity: 4.4, dmg: Math.max(2, m.def.dmg - 1), life, r: 0.35, slow: SPIT.slow });
  scatter(g, m.x + Math.sin(a) * 1, m.y + 0.9, m.z + Math.cos(a) * 1, MUD, 8, 3, 0.1, 0.4);
  g.audio.tone(160, 0.14, 'square', 0.05, -120);
}

/** The belly-flop: a ring of mud and water thrown up round it. */
function slamFx(m) {
  const g = m.game;
  shock(g, m.x, m.y, m.z, 0x3a4a34, SLAM.r * 0.8);
  scatter(g, m.x, m.y + 0.3, m.z, [...MUD, 0x46604a], 16, 4, 0.12, 0.6, 8, 2.5);
  g.audio.tone(80, 0.25, 'sawtooth', 0.08, -30);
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
      // The whole pack wakes, croaking.
      for (const o of packmates(m, 10)) if (o.state === 'idle' || o.state === 'wander') o.state = 'chase';
      g.audio.tone(140, 0.25, 'square', 0.05, 60);
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 2 + Math.random() * 4;
      const a = Math.random() * TAU;
      const r = Math.random() * 2.5;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.5 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.5) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 3, dt);
    return [Math.sin(m.yaw) * sp * 0.25, Math.cos(m.yaw) * sp * 0.25];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.5) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 6;
      return [0, 0];
    }
    turn(m, toP, 4.5, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    if (m.cd <= 0 && off < 0.45) {
      if (dist < BITE.reach + 0.3) {
        if (Math.random() < 0.4) {
          go('slamwind');
          m.warn('circle', SLAM.r, SLAM.r, DUR.slamwind, true);
          g.audio.tone(120, 0.3, 'triangle', 0.05, 60);
        } else {
          go('bitewind');
          m.warn('line', 2, BITE.reach + 0.6, DUR.bitewind);
          g.audio.tone(260, 0.15, 'square', 0.04, -80);
        }
        return [0, 0];
      }
      if (dist > SPIT.min && dist < SPIT.max && Math.random() < dt * 1.4) {
        go('spitwind');
        m.warn('line', 1.6, Math.min(SPIT.max, dist + 1), DUR.spitwind);
        g.audio.tone(180, 0.3, 'triangle', 0.05, 80);
        return [0, 0];
      }
    }
    const k = (dist > 1.9 ? 1 : 0.1) * clamp(1 - off / 1.4, 0.15, 1);
    // They waddle, swinging side to side.
    const sway = Math.sin(m.t * 6 + m.x) * 0.25;
    return [Math.sin(m.yaw + sway) * sp * k, Math.cos(m.yaw + sway) * sp * k];
  }

  if (st === 'bitewind' || st === 'slamwind' || st === 'spitwind') {
    turn(m, toP, st === 'spitwind' ? 3 : 2.2, dt);
    if (m.t >= DUR[st]) {
      m.clearWarn();
      if (st === 'spitwind') {
        go('spit');
        spit(m, P);
      } else if (st === 'slamwind') {
        go('slam');
        slamFx(m);
        if (!P.dead && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) <= SLAM.r + 0.4 && Math.abs(P.pos.y - m.y) < 2) {
          if (P.hurt(Math.round(m.def.dmg * SLAM.mul), m.x, m.z, SLAM.knock)) g.audio.hit?.();
        }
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
    const v = 7 * (1 - clamp(m.t / DUR.bite, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
  }

  if (st === 'slam' || st === 'spit') {
    if (m.t >= DUR[st]) {
      go('recover');
      m.cd = 1.4 + Math.random() * 1.2;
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
