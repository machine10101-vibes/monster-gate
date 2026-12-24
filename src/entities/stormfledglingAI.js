import { clamp } from '../engine/voxel.js';
import { SKY } from '../data/skyrend.js';
import { TAU, turn, strike, angDiff, stateClock, ease3, packmates } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { scatter } from './impactFx.js';

/**
 * Stormfledgling: half-grown gryphon chicks that roost in packs on the nest ledges of the Thunderhold Aerie,
 * scruffy with grey down, their pin feathers sparking with static. When one sees a hunter the whole roost wakes.
 * Close in they hop up and peck and rake (peck); a few lengths off they flap their stubby wings in a short gust that
 * knocks a hunter back (gust); further out they shake loose a crackling spark of static and fling it (spark). All
 * three are marked on the ground while they wind up.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `peckwind` and `peck`.
 */
const COL = [SKY.boltHi, SKY.goldHi, 0xffffff];
export const DUR = { peckwind: 0.4, peck: 0.3, gustwind: 0.6, gust: 0.4, sparkwind: 0.65, spark: 0.3, recover: 0.5 };
/** The peck's reach and arc; the gust's band and shove; the spark's range band and speed. */
export const PECK = { reach: 2.3, arc: 0.8, knock: 5 };
export const GUST = { min: 2.8, max: 6.5, w: 3.2, l: 6.5, knock: 13 };
export const SPARK = { min: 6.5, max: 12, speed: 15 };

export const FX = {
  spark: [SKY.boltHi, SKY.bolt, 0xffffff],
  burst: [SKY.cloudHi, SKY.white, SKY.slate],
  death: [SKY.cloudHi, SKY.white, SKY.slate, SKY.bolt],
  tele: 0x6ab8ff,
  accel: 12,
  accelFn: (m) => (m.state === 'peck' ? 34 : 12),
  knock: 2,
  stun: 0.12,
  plateY: 2.6,
  deathDur: 1.4,
  heavy: true,
};

const ATTACKS = new Set(['peckwind', 'peck', 'gustwind', 'gust', 'sparkwind', 'spark']);
export const busy = (m) => ATTACKS.has(m.state);
export const holdsWarn = (m) => m.state === 'peckwind' || m.state === 'gustwind' || m.state === 'sparkwind';

/** The gust: a band of wind ahead of it that throws the hunter back. */
function gust(m, P) {
  const g = m.game;
  const fx = Math.sin(m.yaw);
  const fz = Math.cos(m.yaw);
  try {
    for (let k = 0; k < 3; k++) g.vfx.ring(m.x + fx * (1.5 + k * 1.6), m.y + 0.9, m.z + fz * (1.5 + k * 1.6), { color: 0xdce8f4, r0: 0.4, r1: 1.4 + k * 0.4, life: 0.4, thick: 0.12, gain: 0.5, delay: k * 0.05, axis: { x: fx, y: 0, z: fz } });
    scatter(g, m.x + fx * 2, m.y + 0.5, m.z + fz * 2, [SKY.whiteLo, SKY.cloudHi, 0xd8d4c6], 10, 6, 0.08, 0.4, 3, 1);
    g.audio.tone(160, 0.25, 'triangle', 0.05, 60);
  } catch { /* node tests stub fx */ }
  if (P.dead) return;
  const dx = P.pos.x - m.x;
  const dz = P.pos.z - m.z;
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  if (along < -0.5 || along > GUST.l + 0.4 || across > GUST.w / 2 + 0.4) return;
  P.hurt(Math.max(2, m.def.dmg - 3), m.x - fx * 2, m.z - fz * 2, GUST.knock);
}

/** A spark of static flung at the hunter. */
function fling(m, P) {
  const g = m.game;
  const a = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);
  g.spawnProjectile({ owner: 'enemy', kind: 'spark', skill: 'spark', x: m.x + Math.sin(a) * 0.8, y: m.y + 1.2, z: m.z + Math.cos(a) * 0.8, vx: Math.sin(a) * SPARK.speed, vz: Math.cos(a) * SPARK.speed, vy: 0, dmg: Math.max(2, m.def.dmg - 1), life: 1.0, r: 0.35 });
  try {
    scatter(g, m.x + Math.sin(a) * 0.8, m.y + 1.3, m.z + Math.cos(a) * 0.8, [SKY.boltHi, SKY.bolt, 0xffffff], 10, 4, 0.07, 0.3);
    g.audio.tone(1100, 0.1, 'square', 0.04, -600);
  } catch { /* node tests stub fx */ }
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
      // The whole roost wakes, screeching.
      for (const o of packmates(m, 10)) if (o.state === 'idle' || o.state === 'wander') o.state = 'chase';
      g.audio.tone(1300, 0.2, 'square', 0.04, -400);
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
      if (dist < PECK.reach + 0.3) {
        go('peckwind');
        m.warn('line', 1.8, PECK.reach + 0.6, DUR.peckwind);
        g.audio.tone(700, 0.12, 'square', 0.04, -200);
        return [0, 0];
      }
      if (dist > GUST.min && dist < GUST.max && Math.random() < dt * 1.4) {
        go('gustwind');
        m.warn('line', GUST.w, GUST.l, DUR.gustwind);
        g.audio.tone(240, 0.3, 'triangle', 0.05, 80);
        return [0, 0];
      }
      if (dist > SPARK.min && dist < SPARK.max && Math.random() < dt * 1.4) {
        go('sparkwind');
        m.warn('line', 1.6, SPARK.max, DUR.sparkwind);
        g.audio.tone(900, 0.3, 'square', 0.03, 300);
        return [0, 0];
      }
    }
    const k = (dist > 1.9 ? 1 : 0.1) * clamp(1 - off / 1.4, 0.15, 1);
    // They come on in little hops.
    const hop = 0.55 + Math.max(0, Math.sin(m.t * 10 + m.x)) * 0.8;
    return [Math.sin(m.yaw) * sp * k * hop, Math.cos(m.yaw) * sp * k * hop];
  }

  if (st === 'peckwind' || st === 'gustwind' || st === 'sparkwind') {
    turn(m, toP, st === 'peckwind' ? 2.4 : 3, dt);
    if (m.t >= DUR[st]) {
      m.clearWarn();
      if (st === 'gustwind') {
        go('gust');
        gust(m, P);
      } else if (st === 'sparkwind') {
        go('spark');
        fling(m, P);
      } else go('peck');
    }
    return [0, 0];
  }

  if (st === 'peck') {
    if (!m.hitDone && strike(m, P, { dmg: m.def.dmg, reach: PECK.reach + 0.4, arc: PECK.arc, knock: PECK.knock, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.peck) {
      go('recover');
      m.cd = 1.1 + Math.random() * 0.8;
      return [0, 0];
    }
    const v = 7 * (1 - clamp(m.t / DUR.peck, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
  }

  if (st === 'gust' || st === 'spark') {
    if (m.t >= DUR[st]) {
      go('recover');
      m.cd = 1.5 + Math.random() * 1.2;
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
  const peck = st === 'peck';
  const pw = st === 'peckwind' ? ease3(clamp(bt / DUR.peckwind, 0, 1)) : 0;
  const gw = st === 'gustwind' ? ease3(clamp(bt / DUR.gustwind, 0, 1)) : 0;
  const gu = st === 'gust' ? clamp(bt / DUR.gust, 0, 1) : 0;
  const sw = st === 'sparkwind' ? ease3(clamp(bt / DUR.sparkwind, 0, 1)) : 0;
  const sp = st === 'spark' ? clamp(bt / DUR.spark, 0, 1) : 0;
  const walk = clamp(spd / 1.1, 0, 1);
  m.step = (m.step || 0) + dt * (4 + clamp(spd, 0, 5) * 3.4);
  const k = Math.min(1, dt * 16);
  const ap = (o, key, v) => {
    o[key] += (v - o[key]) * k;
  };

  // It hops: all four legs tuck and kick together, the body bobbing.
  const hop = Math.max(0, Math.sin(m.step));
  p.legs.forEach((L) => {
    const tuck = hop * 0.5 * walk;
    ap(L.g.rotation, 'x', (L.fore ? -1 : 1) * tuck + (L.fore ? -0.3 : 0.2) * (pw + gw));
  });

  // The stubby wings flutter for balance, flare for the gust, and quiver as it charges a spark.
  let flap = 0.15 + Math.sin(t * 5 + m.x) * 0.08 + walk * hop * 0.5;
  if (gw) flap = 1.1 * gw;
  if (gu) flap = 1.1 - 2 * ease3(clamp(gu / 0.3, 0, 1)) + Math.max(0, gu - 0.3) * 1.4;
  if (sw) flap = 0.4 + Math.sin(bt * 50) * 0.25;
  p.wings.forEach((W) => {
    ap(W.g.rotation, 'z', W.side * flap);
    ap(W.g.rotation, 'y', -W.side * (gw || gu ? 0.5 : 0.1));
  });

  // The head bobs like a bird's, and darts to peck; the beak gapes to screech.
  let headX = Math.sin(t * 4 + m.z) * 0.08;
  if (pw) headX = -0.5 * pw;
  if (peck) headX = -0.5 + 1.1 * ease3(clamp(bt / 0.12, 0, 1));
  if (sw) headX = -0.3 * sw;
  if (sp) headX = 0.4 * (1 - sp);
  ap(p.head.rotation, 'x', headX);
  p.head.rotation.y = (ctx.lookSm || 0) * 0.3 + Math.sin(t * 2.7 + m.z) * 0.18 * (pw || peck || sw ? 0 : 1);
  ap(p.jaw.rotation, 'x', peck || sp || sw ? 0.45 : pw ? 0.25 : 0);
  ap(p.body.rotation, 'x', -0.25 * gw + (gu ? 0.2 : 0) - 0.2 * sw + pw * 0.15);
  p.body.rotation.z = Math.sin(m.step * 0.5) * 0.06 * walk;
  ap(p.tail.rotation, 'y', Math.sin(t * 6 + m.x) * 0.3);

  // The pin feathers crackle as it winds up.
  if (pw || gw || sw) {
    const pulse = 0.05 + Math.sin(bt * 30) * 0.03 + (pw + gw + sw) * 0.05;
    m.model.mat.emissive.setRGB(pulse * 0.35, pulse * 0.6, pulse);
  }
  for (const { R } of monsterEvents(m, 'crackle', 20, g && sw)) {
    try {
      g.fx.emit(m.x + (R() - 0.5) * 1.2, m.y + 1.6 + R() * 0.6, m.z + (R() - 0.5) * 1.2, 0, 1, 0, R() < 0.5 ? SKY.boltHi : SKY.bolt, 0.07, 0.25, 0);
    } catch { /* node tests stub fx */ }
  }
  const bob = hop * 0.18 * walk;
  return { rootY: bob + gw * 0.08, rootX: 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // It tumbles over in a puff of down, wings flopped open, legs in the air.
  const k = ease(clamp(u / 0.45, 0, 1));
  const hop = Math.sin(clamp(u / 0.45, 0, 1) * Math.PI) * 0.4;
  o.rotation.set(0, m.yaw, side * Math.PI * 0.9 * k);
  o.position.set(m.x, m.y + k * 0.8 * bs + hop, m.z);
  const twitch = Math.exp(-Math.max(0, u - 0.45) * 3) * Math.sin(u * 30) * 0.2;
  p.legs.forEach((L, i) => {
    L.g.rotation.x = (L.fore ? -0.8 : 0.8) * k + twitch * (i % 2 ? 1 : -1);
  });
  p.wings.forEach((W) => {
    W.g.rotation.z = W.side * 0.9 * k;
  });
  p.head.rotation.x = 0.4 * k;
  p.jaw.rotation.x = 0.3 * k;
  p.body.rotation.x = 0;
  const k2 = dissolve(0.9, 0.5, FX.death, 4);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
