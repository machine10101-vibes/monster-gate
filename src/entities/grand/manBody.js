import { clamp } from '../../engine/voxel.js';
import { kneeLift } from '../limbJoints.js';
import { K, poseRig } from '../pirateAI.js';
import { attackClock } from '../strokes.js';
import { blowTime, worldBlow } from '../blow.js';
import { rigPose } from '../bossSpecials.js';
import { EASED, P, sample } from './track.js';
import { finishSuit, plantFeet } from './suitRig.js';
import { onStage } from './stage.js';

/**
 * The body language of a boss that goes on two legs: how it stands, how it walks, its attacks' key tracks (track.js)
 * and how it falls. The brain is the one every area boss shares (src/entities/areaBossAI.js), which hands each frame to
 * `pose` with where in an attack the boss is.
 *
 * `cfg`: { type, kit, rage,
 *          stand   the pose it goes back to
 *          walk    { stride, knee, arm, twist, roll, lean, bob, pace } its gait; a robe takes short steps and glides
 *          idle(T, t, i)     what it does while it waits, added to the way it stands
 *          moves   { attack: { rows, body(p, s, i), stage(put, s, i) } }
 *          fall    rows from the moment it dies
 *          extra(p, i)       what no other body has: a bell on a chain, a halo; i.T and i.sp are the pose, as asked and as it is }
 */
const WALK = { stride: 0.46, knee: 0.75, arm: 0.34, twist: 0.1, roll: 0.05, lean: 0.06, bob: 0, pace: 2.3 };
/** On its knees, then down on its face. */
const FALL = [
  [0, null],
  [0.45, P({ lean: 0.3, rx: -0.3, rz: 0.5, re: -0.4, rb: 0.9, lx: -0.3, lz: 0.4, le: -0.6, ll: 0.1, lr: 0.0, kl: 1.5, kr: 1.4, hx: 0.5 }), 'in'],
  [0.95, P({ lean: 0.42, roll: 0.06, rx: 0.1, rz: 0.4, re: -0.2, rb: 1.2, lx: -0.5, lz: 0.35, le: -0.9, ll: 0.1, lr: 0.0, kl: 1.62, kr: 1.55, hx: 0.6 })],
  [1.5, P({ lean: 0.1, roll: 0.05, rx: -0.6, rz: 1.0, re: -0.3, rb: -0.2, lx: -1.5, lz: 0.7, le: -0.5, ll: 0.16, lr: 0.1, kl: 0.5, kr: 0.3, hx: -0.2, tip: 1.42, up: 0.16 }), 'in'],
];

export function manBody(cfg) {
  const { kit, moves } = cfg;
  const SK = kit.skills;
  const STAND = P(cfg.stand);
  const G = { ...WALK, ...cfg.walk };
  const suit = (p) => !!p.suit;

  /** Where the attack is, in seconds from its blow, and how long this one's windup is. */
  function clock(m, i) {
    const { wind, hit, st, bt, enraged } = i;
    const atk = wind || hit || (st === 'recover' && SK[m.atk] ? m.atk : null);
    if (!atk) return [null, 0, 1];
    const s = SK[atk];
    return [atk, ...attackClock(worldBlow(m), blowTime(m), { state: wind ? 'wind' : hit ? 'hit' : 'rest', bt, wind: s.wind / (enraged ? cfg.rage : 1), strike: s.strike })];
  }

  function pose(p, i, m) {
    const { dt, t, st, ctx, gait, c, hit } = i;
    const [atk, at, windS] = clock(m, i);
    const run = moves[atk];
    const special = rigPose(m, STAND);
    let T;
    if (special) T = { ...STAND, grip: 0, draw: 0, ...special };
    else if (run) T = sample(run.rows, STAND, at, windS, SK[atk].wind);
    else {
      T = { ...STAND };
      T.lean += Math.sin(t * 1.3) * 0.012;
      T.rx += Math.sin(t * 1.3 + 0.4) * 0.014;
      T.lx += Math.sin(t * 1.3 + 0.8) * 0.018;
      cfg.idle?.(T, t, i);
    }
    // It walks between blows, and runs through one that carries it.
    const running = !!hit && (SK[hit].lunge || 0) > 0 && !run?.rows.some((r) => r[1]?.up > 0.25);
    const g = run || special ? (running ? 1 : 0) : gait;
    if (g > 0.001) {
      const sa = Math.sin(c);
      const sb = -sa;
      const w = running ? 0.75 : 1;
      T.lean += g * G.lean;
      T.twist += sa * G.twist * g;
      T.roll += sa * G.roll * g;
      T.rx += sb * G.arm * 0.4 * g * w;
      T.lx -= sa * G.arm * g * w;
      T.ll = sa * G.stride * g * (running ? 1.5 : 1);
      T.lr = sb * G.stride * g * (running ? 1.5 : 1);
      T.kl = kneeLift(c) * G.knee * g * (running ? 1.5 : 1);
      T.kr = kneeLift(c + Math.PI) * G.knee * g * (running ? 1.5 : 1);
      T.up += Math.abs(Math.cos(c)) * G.bob * g;
    }
    const rate = special ? 45 : run ? 14 + 60 * clamp((at + windS) / 0.16, 0, 1) : 9;
    const sp = poseRig(m, T, dt, ctx, { gait: g, c, idle: st === 'idle', rate });
    const more = m.more || (m.more = Object.fromEntries(EASED.map((k) => [k, STAND[k] || 0])));
    for (const k of EASED) more[k] += ((T[k] || 0) - more[k]) * Math.min(1, dt * rate);
    p.hip.rotation.y = 0;
    p.hip.position.x = T.side || 0;
    p.hip.position.z = T.fwd || 0;
    const laid = { ...T, ...sp, ...more };
    if (suit(p)) finishSuit(p, laid, dt);
    const info = { ...i, atk, at, windS, T: laid, sp, running, p };
    run?.body?.(p, at, info, m);
    if (p.cape) {
      const back = clamp(0.06 - sp.lean * 0.85 + g * (running ? 0.85 : 0.22) + laid.open * 0.9 + Math.sin(t * 1.5) * 0.02, -0.12, 1.35);
      p.cape.rotation.x += (back - p.cape.rotation.x) * Math.min(1, dt * 8);
      p.cape.rotation.z = Math.sin(c) * 0.05 * g + Math.sin(t * 1.1) * 0.012;
    }
    cfg.extra?.(p, info, m);
    onStage(m, run?.stage ? (put) => run.stage(put, at, { ...info, m, windS }) : null);
    const air = clamp((T.up || 0) / 0.16, 0, 1);
    const feet = suit(p) ? plantFeet(p, dt, { tip: T.tip || 0, air }) : 0;
    m.feet = (m.feet ?? feet) + (feet - (m.feet ?? feet)) * Math.min(1, dt * 30);
    return { rootY: m.feet * (1 - air) + (T.up || 0), rootX: T.tip || 0, spin: T.spin || 0 };
  }

  const LAST = cfg.fall || FALL;
  function dead(m, dt, c, { safe, sfx, bodyPoint, fl }) {
    const p = m.model.parts;
    const g = m.game;
    const T = sample(LAST, STAND, c.u, 1, 1);
    m.obj.position.set(m.x, m.y, m.z);
    m.obj.rotation.set(0, m.yaw, 0);
    const sp = poseRig(m, T, dt, { hk: 0, t: 0, lookSm: 0 }, { gait: 0, c: 0, rate: 24 });
    p.hip.position.x = T.side || 0;
    p.hip.position.z = T.fwd || 0;
    // Not once it has all but dissolved: a body of no size has no reach.
    if (suit(p) && m.obj.scale.x > 0.02) finishSuit(p, { ...T, ...sp }, dt);
    if (p.cape) p.cape.rotation.x += (clamp(0.05 - sp.lean * 0.7, -0.1, 0.6) - p.cape.rotation.x) * Math.min(1, dt * 6);
    onStage(m, null);
    const down = clamp((T.tip || 0) / 1.2, 0, 1);
    const feet = suit(p) ? plantFeet(p, dt, { air: down }) : 0;
    m.model.root.rotation.set(T.tip || 0, T.spin || 0, 0);
    m.model.root.position.y = feet * (1 - down) + (T.up || 0);
    cfg.extra?.(p, { dead: true, dt, t: c.u, gait: 0, c: 0, T: { ...T, ...sp }, sp, u: c.u }, m);
    m.model.mat.emissive.setRGB(0, 0, 0);
    const beat = (key, at, fn) => {
      if (fl[key] || c.u < at) return;
      fl[key] = true;
      safe(fn);
    };
    const knees = LAST[1][0] + 0.05;
    beat('grandKnees', knees, () => {
      g.fx.dust(m.x, m.y, m.z, 8, 2.2, cfg.dust);
      sfx(g, 70, 0.35, 'square', 0.14, -30);
      g.shake(0.22);
    });
    beat('grandFell', LAST[LAST.length - 1][0], () => {
      const at = bodyPoint(m, 0.6 * cfg.scale, 0);
      for (let k = 0; k < 5; k++) g.fx.dust(at.x + Math.sin(k * 1.3) * 1.4, m.y, at.z + Math.cos(k * 1.3) * 1.4, 3, 1.8, cfg.dust);
      sfx(g, 44, 0.8, 'square', 0.18, -14);
      g.shake(0.5);
      cfg.last?.(m, at);
    });
  }

  return { pose, dead, STAND };
}

export { K };
