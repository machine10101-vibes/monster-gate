import { clamp } from '../engine/voxel.js';
import { VARK } from '../data/varkarn.js';
import { TAU, turn, strike, angDiff } from './beastMove.js';

/**
 * How a Tusk Beetle thinks (how it looks and moves is src/entities/tuskBeetle.js): the armoured guards of the Ironhide Hollow,
 * kin to Varkarn and in its maroon and gold. They scuttle at a hunter and, a few lengths off, brace and rush: a short,
 * telegraphed tusk charge down a line. Step out of the line and the beetle skids past and needs a moment to turn.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `tuskwind` and `tusk` so the brace and the rush still play.
 */
const COL = [VARK.tuskHi, VARK.gold, 0xffffff];
export const DUR = { tuskwind: 0.55, tusk: 0.42, recover: 0.6 };
/** The charge's line (width, length) and how fast it starts. */
export const TUSK_LINE = { w: 2.2, l: 7.5, v: 17 };

export const FX = {
  spark: [VARK.goldHi, VARK.tuskHi, 0xffffff],
  burst: [VARK.plate, VARK.gold, VARK.plateMid],
  death: [VARK.plate, VARK.plateLo, VARK.gold, VARK.tusk],
  tele: 0xffa030,
  accel: 10,
  accelFn: (m) => (m.state === 'tusk' ? 40 : 10),
  knock: 2,
  stun: 0.12,
  plateY: 2.5,
  deathDur: 1.6,
  heavy: true,
};

export const busy = (m) => m.state === 'tusk' || m.state === 'tuskwind';
export const holdsWarn = (m) => m.state === 'tuskwind';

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
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 2.5 + Math.random() * 4;
      const a = Math.random() * TAU;
      const r = Math.random() * 3;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.6 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.6) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 3, dt);
    return [Math.sin(m.yaw) * sp * 0.35, Math.cos(m.yaw) * sp * 0.35];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.5) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 6;
      return [0, 0];
    }
    turn(m, toP, 4.2, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    if (m.cd <= 0 && dist < TUSK_LINE.l - 1 && off < 0.4) {
      go('tuskwind');
      m.warn('line', TUSK_LINE.w, TUSK_LINE.l, DUR.tuskwind);
      g.audio.tone(150, 0.3, 'square', 0.05, -40);
      return [0, 0];
    }
    const k = (dist > 2.4 ? 1 : 0.1) * clamp(1 - off / 1.4, 0.15, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === 'tuskwind') {
    // It tracks for the first half of the brace, then commits to its line.
    if (m.t < DUR.tuskwind * 0.5) turn(m, toP, 2.4, dt);
    if (m.t >= DUR.tuskwind) {
      m.clearWarn();
      go('tusk');
      g.fx.dust?.(m.x, m.y, m.z, 4, 1.2, 0xc9a86a);
      return [0, 0];
    }
    return [-Math.sin(m.yaw) * 0.8, -Math.cos(m.yaw) * 0.8];
  }

  if (st === 'tusk') {
    if (!m.hitDone && strike(m, P, { dmg: m.def.dmg, reach: 2.9, arc: 0.75, knock: 7, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.tusk) {
      go('recover');
      m.cd = 1.5 + Math.random() * 0.8;
      return [0, 0];
    }
    const v = TUSK_LINE.v * (1 - 0.55 * clamp(m.t / DUR.tusk, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
  }

  if (st === 'recover') {
    if (m.t >= DUR.recover) go('chase');
    return [0, 0];
  }
  go('chase');
  return [0, 0];
}
