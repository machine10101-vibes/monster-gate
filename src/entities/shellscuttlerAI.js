import { clamp } from '../engine/voxel.js';
import { BELL } from '../data/bellwarden.js';
import { TAU, turn, strike, angDiff, stateClock, ease3 } from './beastMove.js';
import { scatter } from './impactFx.js';

/**
 * Shellscuttler: dog-sized hermit crabs of the Sunken Belfry, each living in something the sea brought down
 * (a ship's lantern, a diving helmet, a clay jar). They stand in packs along the tunnel and come at a hunter
 * sideways. Close in they rear and pinch (a quick telegraphed snap of both claws); from further off they spit a
 * gob of brine down a line, which flies slowly enough to step out of.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `pinchwind` and `pinch` so the snap still plays.
 */
const COL = [BELL.boneHi, BELL.coralHi, 0xffffff];
export const DUR = { pinchwind: 0.45, pinch: 0.3, spitwind: 0.6, spit: 0.35, recover: 0.6 };
/** The pinch's reach and arc, and the spit's line (width, length), speed and damage share. */
export const PINCH = { reach: 2.4, arc: 0.8, knock: 5 };
export const SPIT = { w: 1.6, l: 10, v: 13, r: 0.9, dmgK: 0.8, knock: 4, min: 4.5 };

export const FX = {
  spark: [BELL.boneHi, BELL.brine, 0xffffff],
  burst: [BELL.coral, BELL.bone, BELL.brine],
  death: [BELL.coral, BELL.coralLo, BELL.bone, BELL.bronze, BELL.glow],
  tele: BELL.glow,
  accel: 12,
  knock: 1.6,
  stun: 0.15,
  plateY: 1.9,
  deathDur: 1.4,
};

export const busy = (m) => m.state === 'pinch' || m.state === 'pinchwind' || m.state === 'spitwind' || m.state === 'spit';
export const holdsWarn = (m) => m.state === 'pinchwind' || m.state === 'spitwind';

/** The gob of brine in flight; solo only, hurts the hunter it reaches. */
function flyGob(m, dt, P) {
  const q = m.gob;
  if (!q) return;
  const g = m.game;
  q.t += dt;
  q.x += q.vx * dt;
  q.z += q.vz * dt;
  const y = q.y + Math.sin(clamp(q.t / q.life, 0, 1) * Math.PI) * 0.8;
  try {
    g.vfx.glowNow(q.x, y, q.z, BELL.brine, 0.9, 0.9);
    if (Math.random() < dt * 40) g.fx.emit(q.x, y, q.z, 0, -0.5, 0, Math.random() < 0.5 ? BELL.foam : BELL.brine, 0.08, 0.3, 4);
  } catch { /* node tests stub fx */ }
  const hitP = !P.dead && Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < SPIT.r && P.pos.y < y + 1.6;
  if (hitP || q.t > q.life) {
    m.gob = null;
    try {
      scatter(g, q.x, y, q.z, [BELL.foam, BELL.brine, BELL.barnacle], 12, 3, 0.1, 0.45, 8, 2);
      g.audio.tone(520, 0.12, 'square', 0.03, -300);
    } catch { /* node tests stub fx */ }
    if (hitP) P.hurt(Math.round(m.def.dmg * SPIT.dmgK), q.x - q.vx, q.z - q.vz, SPIT.knock);
  }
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
  flyGob(m, dt, P);

  if (st === 'idle' || st === 'wander') {
    if (sees) {
      go('chase');
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 2.5 + Math.random() * 4;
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
    // Crabs go sideways: it keeps facing roughly where it was and slides.
    const a = Math.atan2(tx, tz);
    turn(m, a + (m.slide || (m.slide = Math.random() < 0.5 ? 1.2 : -1.2)), 2, dt);
    return [Math.sin(a) * sp * 0.35, Math.cos(a) * sp * 0.35];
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
    if (m.cd <= 0 && dist < PINCH.reach + 0.4 && off < 0.5) {
      go('pinchwind');
      m.warn('circle', PINCH.reach, PINCH.reach, DUR.pinchwind);
      g.audio.tone(340, 0.15, 'square', 0.04, -80);
      return [0, 0];
    }
    m.spitCd = (m.spitCd ?? 1 + Math.random() * 2) - dt;
    if (m.spitCd <= 0 && !m.gob && dist > SPIT.min && dist < SPIT.l - 1 && off < 0.35) {
      go('spitwind');
      m.spitCd = 3.5 + Math.random() * 2.5;
      m.warn('line', SPIT.w, SPIT.l, DUR.spitwind);
      g.audio.tone(260, 0.3, 'sawtooth', 0.03, 120);
      return [0, 0];
    }
    // It closes in sideways: the last few lengths with a sidelong scuttle.
    const side = m.crabSide || (m.crabSide = Math.random() < 0.5 ? 1 : -1);
    const a = toP + (dist < 6 ? side * 0.9 : side * 0.3);
    const k = (dist > 1.9 ? 1 : 0.1) * clamp(1 - off / 1.6, 0.2, 1);
    return [Math.sin(a) * sp * k, Math.cos(a) * sp * k];
  }

  if (st === 'pinchwind') {
    turn(m, toP, 3, dt);
    if (m.t >= DUR.pinchwind) {
      m.clearWarn();
      go('pinch');
    }
    return [0, 0];
  }

  if (st === 'pinch') {
    if (!m.hitDone && m.t > DUR.pinch * 0.3) {
      m.hitDone = true;
      if (strike(m, P, { dmg: m.def.dmg, reach: PINCH.reach + 0.3, arc: PINCH.arc, knock: PINCH.knock, col: COL })) g.audio.hit?.();
      else g.audio.tone(700, 0.06, 'square', 0.03, -200);
    }
    if (m.t >= DUR.pinch) {
      go('recover');
      m.cd = 1.1 + Math.random() * 0.8;
    }
    return [Math.sin(m.yaw) * 2, Math.cos(m.yaw) * 2];
  }

  if (st === 'spitwind') {
    if (m.t < DUR.spitwind * 0.6) turn(m, toP, 2.6, dt);
    if (m.t >= DUR.spitwind) {
      m.clearWarn();
      go('spit');
      const s = m.baseScale || 1;
      m.gob = { x: m.x + Math.sin(m.yaw) * 0.8 * s, z: m.z + Math.cos(m.yaw) * 0.8 * s, y: m.y + 0.55 * s, vx: Math.sin(m.yaw) * SPIT.v, vz: Math.cos(m.yaw) * SPIT.v, t: 0, life: SPIT.l / SPIT.v };
      g.audio.tone(300, 0.18, 'sawtooth', 0.04, -150);
      scatter(g, m.gob.x, m.gob.y, m.gob.z, [BELL.foam, BELL.brine], 6, 2, 0.08, 0.3, 4, 1);
    }
    return [0, 0];
  }

  if (st === 'spit') {
    if (m.t >= DUR.spit) {
      go('recover');
      m.cd = Math.max(m.cd, 0.6);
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
  const spd = (ctx.spd || 0) / (m.baseScale || 1);
  const walk = clamp(spd / 1.2, 0, 1);
  m.step = (m.step || 0) + dt * (2 + clamp(spd, 0, 5) * 5.5);
  const k = Math.min(1, dt * 14);
  const ap = (o, key, v) => {
    o[key] += (v - o[key]) * k;
  };
  const rear = st === 'pinchwind' ? ease3(clamp(bt / DUR.pinchwind, 0, 1)) : st === 'pinch' ? 1 - ease3(clamp(bt / DUR.pinch, 0, 1)) : 0;
  const snap = st === 'pinch' ? clamp(bt / (DUR.pinch * 0.3), 0, 1) : 0;
  const swell = st === 'spitwind' ? ease3(clamp(bt / DUR.spitwind, 0, 1)) : 0;
  const spat = st === 'spit' ? 1 - clamp(bt / DUR.spit, 0, 1) : 0;

  // Six legs, the two sides out of step: a quick sidelong patter.
  p.legs.forEach((L) => {
    const ph = m.step + L.row * 2.1 + (L.side > 0 ? 0 : Math.PI);
    const lift = Math.max(0, Math.cos(ph));
    ap(L.u.rotation, 'z', L.side * (lift * 0.4 * walk - rear * 0.2));
    ap(L.u.rotation, 'y', L.side * Math.sin(ph) * 0.3 * walk);
    ap(L.l.rotation, 'z', L.side * (-lift * 0.3 * walk + rear * 0.15));
  });

  // Claws: raised and open in the windup, snapped shut on the strike, idly clicking otherwise.
  p.claws.forEach((c, i) => {
    const idle = Math.max(0, Math.sin(t * 2.3 + i * 2 + (m.crabSide || 0) * 1.7)) ** 10;
    const open = Math.max(rear * (1 - snap), idle * 0.6);
    ap(c.a.rotation, 'x', -0.7 * rear + 0.2 * snap - 0.15 * swell + Math.sin(t * 1.6 + i) * 0.04);
    ap(c.a.rotation, 'y', c.side * (-0.35 * rear + 0.3 * snap));
    ap(c.f.rotation, 'x', -0.7 * open);
  });

  // Body: rears up for the pinch, draws back into its shell and lurches out for the spit.
  ap(p.body.rotation, 'x', -0.3 * rear + 0.12 * swell - 0.2 * spat);
  p.body.rotation.z = Math.sin(m.step) * 0.04 * walk;
  ap(p.shell.rotation, 'x', 0.1 * swell + Math.sin(t * 1.2) * 0.02);
  ap(p.head.rotation, 'x', 0.25 * swell - 0.3 * spat + Math.sin(t * 2.7) * 0.06);
  p.head.rotation.y = (ctx.lookSm || 0) * 0.3;

  if (st === 'pinchwind' || st === 'spitwind') {
    const pulse = 0.05 + Math.sin(bt * 30) * 0.03;
    m.model.mat.emissive.setRGB(pulse * 0.2, pulse, pulse * 0.8);
  }
  const bob = Math.abs(Math.sin(m.step)) * 0.03 * walk;
  return { rootY: bob + rear * 0.06, rootX: 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // It flips over and its legs curl in; the shell rolls off it.
  const k = ease(clamp(u / 0.45, 0, 1));
  const hop = Math.sin(clamp(u / 0.45, 0, 1) * Math.PI) * 0.4;
  o.rotation.set(0, m.yaw, side * Math.PI * 0.9 * k);
  o.position.set(m.x, m.y + k * 0.5 * bs + hop, m.z);
  const twitch = Math.exp(-Math.max(0, u - 0.45) * 3) * Math.sin(u * 30) * 0.2;
  p.legs.forEach((L, i) => {
    L.u.rotation.z = L.side * (-0.4 * k + twitch * (i % 2 ? 1 : -1));
    L.l.rotation.z = L.side * 0.8 * k;
    L.u.rotation.y = 0;
  });
  p.claws.forEach((cl) => {
    cl.a.rotation.x = 0.4 * k;
    cl.f.rotation.x = 0;
  });
  p.shell.rotation.z = -side * 0.5 * k;
  if (m.gob) m.gob = null;
  const k2 = dissolve(0.9, 0.5, FX.death, 4);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
