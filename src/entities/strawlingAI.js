import { clamp } from '../engine/voxel.js';
import { GRIM } from '../data/grimthresh.js';
import { TAU, turn, strike, angDiff, stateClock, ease3, packmates } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { scatter } from './impactFx.js';

/**
 * Strawling: child-sized scarecrows of straw and sackcloth, button-eyed, sickles for hands, that stand in packs on
 * the threshing floors of the Last Sheaf as still as any scarecrow in a field until a hunter comes near. Then the
 * whole pack jerks awake together. Close in they hop up and slash with both sickles (slash); a few lengths off they
 * pull a fistful of their own straw, set it alight from the ember behind their button eyes and throw it (throw).
 * Both are marked on the ground while they wind up.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `slashwind` and `slash`.
 */
const COL = [GRIM.edge, GRIM.strawHi, GRIM.flameHi];
export const DUR = { slashwind: 0.42, slash: 0.32, throwwind: 0.7, throw: 0.35, recover: 0.5 };
/** The slash's reach and arc, and the throw's range band and speed. */
export const SLASH = { reach: 2.3, arc: 0.85, knock: 5 };
export const THROW = { min: 4.5, max: 12, speed: 13 };

export const FX = {
  spark: [GRIM.flameHi, GRIM.strawHi, 0xffffff],
  burst: [GRIM.straw, GRIM.sack, GRIM.strawHi],
  death: [GRIM.straw, GRIM.strawPale, GRIM.sack, GRIM.ember],
  tele: 0xff6a1a,
  accel: 12,
  accelFn: (m) => (m.state === 'slash' ? 34 : 12),
  knock: 2,
  stun: 0.12,
  plateY: 2.4,
  deathDur: 1.4,
  heavy: true,
};

export const busy = (m) => m.state === 'slash' || m.state === 'slashwind' || m.state === 'throw' || m.state === 'throwwind';
export const holdsWarn = (m) => m.state === 'slashwind' || m.state === 'throwwind';

/** A wad of burning straw lobbed at the hunter. */
function hurl(m, P) {
  const g = m.game;
  const a = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);
  const d = clamp(Math.hypot(P.pos.x - m.x, P.pos.z - m.z), 2, THROW.max);
  const T = d / THROW.speed;
  const G = 9;
  const y0 = m.y + 1.4;
  const vy = (P.pos.y + 0.8 - y0 + 0.5 * G * T * T) / T;
  g.spawnProjectile({ owner: 'enemy', kind: 'ember', x: m.x + Math.sin(a) * 0.7, y: y0, z: m.z + Math.cos(a) * 0.7, vx: Math.sin(a) * THROW.speed, vz: Math.cos(a) * THROW.speed, vy, gravity: G, dmg: Math.max(2, m.def.dmg - 1), life: T + 0.8, r: 0.4 });
  scatter(g, m.x + Math.sin(a) * 0.7, y0, m.z + Math.cos(a) * 0.7, [GRIM.flameHi, GRIM.ember, GRIM.strawHi], 10, 3, 0.09, 0.4);
  g.audio.tone(260, 0.16, 'triangle', 0.05, -160);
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
      // The whole pack jerks awake together.
      for (const o of packmates(m, 11)) if (o.state === 'idle' || o.state === 'wander') o.state = 'chase';
      g.audio.tone(520, 0.12, 'square', 0.04, -300);
      return [0, 0];
    }
    // Scarecrows: they mostly stand stock still, and now and then shuffle a step.
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 3 + Math.random() * 5;
      const a = Math.random() * TAU;
      const r = Math.random() * 1.8;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.35 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.5) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 4, dt);
    return [Math.sin(m.yaw) * sp * 0.25, Math.cos(m.yaw) * sp * 0.25];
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
      if (dist < SLASH.reach + 0.3) {
        go('slashwind');
        m.warn('line', 2, SLASH.reach + 0.6, DUR.slashwind);
        g.audio.tone(340, 0.12, 'square', 0.04, -100);
        return [0, 0];
      }
      if (dist > THROW.min && dist < THROW.max && Math.random() < dt * 1.3) {
        go('throwwind');
        m.warn('line', 1.6, Math.min(THROW.max, dist + 1.5), DUR.throwwind);
        g.audio.tone(180, 0.3, 'triangle', 0.05, 90);
        return [0, 0];
      }
    }
    const k = (dist > 1.8 ? 1 : 0.1) * clamp(1 - off / 1.4, 0.15, 1);
    // A jerky, hopping run, like a puppet on a slack string.
    const hop = Math.max(0, Math.sin(m.t * 10 + m.x)) * 0.6 + 0.55;
    return [Math.sin(m.yaw) * sp * k * hop, Math.cos(m.yaw) * sp * k * hop];
  }

  if (st === 'slashwind' || st === 'throwwind') {
    turn(m, toP, st === 'throwwind' ? 3 : 2.4, dt);
    if (m.t >= DUR[st]) {
      m.clearWarn();
      if (st === 'throwwind') {
        go('throw');
        hurl(m, P);
      } else go('slash');
    }
    return [0, 0];
  }

  if (st === 'slash') {
    if (!m.hitDone && m.t > DUR.slash * 0.3 && strike(m, P, { dmg: m.def.dmg, reach: SLASH.reach + 0.4, arc: SLASH.arc, knock: SLASH.knock, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.slash) {
      go('recover');
      m.cd = 1.1 + Math.random() * 0.8;
      return [0, 0];
    }
    const v = 7 * (1 - clamp(m.t / DUR.slash, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
  }

  if (st === 'throw') {
    if (m.t >= DUR.throw) {
      go('recover');
      m.cd = 1.7 + Math.random() * 1.2;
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

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const bt = stateClock(m, dt);
  const t = ctx.t || 0;
  const g = m.game;
  const spd = (ctx.spd || 0) / (m.baseScale || 1);
  const slash = st === 'slash' ? clamp(bt / DUR.slash, 0, 1) : 0;
  const sw = st === 'slashwind' ? ease3(clamp(bt / DUR.slashwind, 0, 1)) : 0;
  const tw = st === 'throwwind' ? ease3(clamp(bt / DUR.throwwind, 0, 1)) : 0;
  const th = st === 'throw' ? clamp(bt / DUR.throw, 0, 1) : 0;
  const walk = slash ? 1 : clamp(spd / 1.4, 0, 1);
  m.step = (m.step || 0) + dt * (2.5 + clamp(spd, 0, 5) * 3.4);
  const k = Math.min(1, dt * 16);
  const ap = (o, key, v) => {
    o[key] += (v - o[key]) * k;
  };
  const still = st === 'idle';

  // Stiff legs that swing from the hip, like a puppet's.
  p.legs.forEach((L) => {
    const ph = m.step + (L.side > 0 ? 0 : Math.PI);
    ap(L.g.rotation, 'x', Math.sin(ph) * 0.65 * walk - sw * 0.25);
    ap(L.g.rotation, 'z', L.side * (0.05 + sw * 0.15));
  });
  // The sickles: out to the sides as it runs, crossed high for the slash, then scissored down.
  let armX = [Math.sin(m.step) * 0.4 * walk, -Math.sin(m.step) * 0.4 * walk];
  let armZ = [0.25 + walk * 0.2, 0.25 + walk * 0.2];
  if (sw) {
    armX = [-2.2 * sw, -2.2 * sw];
    armZ = [-0.2 * sw, -0.2 * sw];
  } else if (slash) {
    const d = ease3(clamp(slash / 0.35, 0, 1));
    armX = [-2.2 + 2.4 * d, -2.2 + 2.4 * d];
    armZ = [-0.2 + 0.9 * d, -0.2 + 0.9 * d];
  } else if (tw) {
    // One arm cocked back with a burning wad in its sickle.
    armX = [0.2, -2.6 * tw];
    armZ = [0.3, 0.3 * tw];
  } else if (th) {
    const d = ease3(clamp(th / 0.3, 0, 1));
    armX = [0.2, -2.6 + 2.0 * d];
    armZ = [0.3, 0.3];
  }
  if (still) {
    // At rest it stands like a scarecrow on its pole: arms out straight to the sides.
    armX = [0, 0];
    armZ = [1.35, 1.35];
  }
  p.arms.forEach((A, i) => {
    ap(A.g.rotation, 'x', armX[i]);
    ap(A.g.rotation, 'z', A.side * armZ[i]);
  });
  // The head lolls on its tied neck and jerks to look when it wakes.
  ap(p.head.rotation, 'z', still ? 0.35 + Math.sin(t * 0.6 + m.x) * 0.05 : Math.sin(t * 5 + m.z) * 0.12);
  p.head.rotation.y = still ? 0 : (ctx.lookSm || 0) * 0.4 + Math.sin(t * 7 + m.x) * 0.1 * (sw || slash ? 0 : 1);
  ap(p.head.rotation, 'x', -0.2 * tw + (slash ? 0.25 : 0));
  ap(p.body.rotation, 'x', (walk * 0.18 + sw * -0.15 + (slash ? 0.35 : 0) - tw * 0.2 + th * 0.3));
  p.body.rotation.z = Math.sin(m.step) * 0.08 * walk;
  ap(p.body.rotation, 'y', tw * 0.5 - th * 0.6);
  // The ember behind its button eyes flares as it winds up; the wad in its sickle catches.
  if (sw || tw) {
    // Kept low and red: pale straw washes out to a ghostly white under a stronger, whiter glow.
    const pulse = 0.05 + Math.sin(bt * 28) * 0.02 + (sw + tw) * 0.04;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.3, pulse * 0.05);
  }
  for (const { R } of monsterEvents(m, 'cinders', 30, g && tw > 0.3)) {
    try {
      const a = m.yaw;
      const lx = Math.cos(a);
      const lz = -Math.sin(a);
      g.fx.emit(m.x - lx * 0.5, m.y + 2.4, m.z - lz * 0.5, 0, 1.2, 0, R() < 0.5 ? GRIM.flame : GRIM.ember, 0.1, 0.4, -1);
    } catch { /* node tests stub fx */ }
  }
  const hop = Math.abs(Math.sin(m.step)) * 0.09 * Math.min(1, walk);
  return { rootY: hop + sw * 0.05 + (slash ? Math.sin(slash * Math.PI) * 0.2 : 0), rootX: 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // It collapses like a scarecrow cut from its pole: knees out, arms limp, head flopping, and falls in a heap.
  const k = ease(clamp(u / 0.5, 0, 1));
  o.rotation.set(-0.2 * k, m.yaw, side * 1.35 * k);
  o.position.set(m.x, m.y + Math.sin(k * Math.PI) * 0.2, m.z);
  p.legs.forEach((L) => {
    L.g.rotation.x = -0.6 * k;
    L.g.rotation.z = L.side * 0.5 * k;
  });
  p.arms.forEach((A) => {
    A.g.rotation.x = 0.2 * k;
    A.g.rotation.z = A.side * (0.25 - 0.2 * k);
  });
  p.head.rotation.z = side * 0.9 * k;
  p.head.rotation.x = 0.4 * k;
  const k2 = dissolve(0.9, 0.5, FX.death, 4);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
