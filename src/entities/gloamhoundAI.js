import { clamp } from '../engine/voxel.js';
import { MORROW } from '../data/morrowgaunt.js';
import { TAU, turn, strike, angDiff, stateClock, ease3, packmates } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';

/**
 * Gloamhound: the gaunt spectral hounds that run the passage grave of the Antlered Barrow ahead of
 * Morrowgaunt. Their ribs burn with the same grave-fire, their eyes are little lanterns and they drag the
 * broken chains of their collars. The first to see a hunter throws its head back and howls, and every hound
 * near it comes running. Close in they snap (bite); a few lengths off they crouch and pounce down a line.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `pouncewind` and `pounce` so the crouch and the leap still play.
 */
const COL = [MORROW.fireHi, MORROW.fire, 0xffffff];
export const DUR = { pouncewind: 0.6, pounce: 0.45, bitewind: 0.22, bite: 0.2, howl: 1.1, recover: 0.55 };
/** The pounce's line (width, length) and how fast the leap starts. */
export const POUNCE_LINE = { w: 2, l: 8, v: 18 };

export const FX = {
  spark: [MORROW.fireHi, MORROW.boneHi, 0xffffff],
  burst: [MORROW.hide, MORROW.bone, MORROW.fire],
  death: [MORROW.hide, MORROW.hideLo, MORROW.bone, MORROW.fire, MORROW.mist],
  tele: MORROW.fire,
  accel: 12,
  accelFn: (m) => (m.state === 'pounce' ? 40 : 12),
  knock: 2,
  stun: 0.12,
  plateY: 2.6,
  deathDur: 1.5,
  heavy: true,
};

const BUSY = new Set(['pouncewind', 'pounce', 'bitewind', 'bite', 'howl']);
export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => m.state === 'pouncewind';

/** The howl: a pale ring of mist and a long falling note, and the pack within earshot is roused. */
function howl(m, g) {
  try {
    g.vfx.ring(m.x, m.y + 2.4, m.z, { color: MORROW.mist, r0: 0.6, r1: 7, life: 0.9, thick: 0.18, gain: 0.6 });
    g.vfx.ring(m.x, m.y + 2.4, m.z, { color: MORROW.fire, r0: 0.4, r1: 5, life: 0.8, thick: 0.12, gain: 0.5, delay: 0.2 });
    g.audio.tone(620, 1.0, 'sine', 0.06, -320);
    g.audio.tone(410, 1.1, 'triangle', 0.04, -200);
  } catch { /* node tests stub fx */ }
  for (const o of packmates(m, 18)) {
    if (o.state === 'idle' || o.state === 'wander') {
      o.state = 'chase';
      o.t = 0;
      o.howled = true;
    }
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

  if (st === 'idle' || st === 'wander') {
    if (sees) {
      // The first to see the hunter howls; the rest just come.
      if (!m.howled && packmates(m, 18).every((o) => !o.howled || o.dead)) {
        m.howled = true;
        m.yaw = toP;
        go('howl');
        howl(m, g);
      } else go('chase');
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 2.5 + Math.random() * 4;
      const a = Math.random() * TAU;
      const r = Math.random() * 3;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.55 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.6) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 3, dt);
    return [Math.sin(m.yaw) * sp * 0.3, Math.cos(m.yaw) * sp * 0.3];
  }

  if (st === 'howl') {
    turn(m, toP, 2, dt);
    if (m.t >= DUR.howl) go('chase');
    return [0, 0];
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
    if (m.cd <= 0 && off < 0.5 && dist < 2.6) {
      go('bitewind');
      g.audio.tone(260, 0.12, 'square', 0.04, -80);
      return [0, 0];
    }
    if (m.cd <= 0 && dist > 3.8 && dist < POUNCE_LINE.l - 1 && off < 0.35) {
      go('pouncewind');
      m.warn('line', POUNCE_LINE.w, POUNCE_LINE.l, DUR.pouncewind);
      g.audio.tone(130, 0.35, 'sawtooth', 0.05, -30);
      return [0, 0];
    }
    const k = (dist > 2 ? 1 : 0.1) * clamp(1 - off / 1.4, 0.15, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === 'bitewind') {
    turn(m, toP, 5, dt);
    if (m.t >= DUR.bitewind) go('bite');
    return [0, 0];
  }

  if (st === 'bite') {
    if (!m.hitDone && strike(m, P, { dmg: m.def.dmg, reach: 2.6, arc: 0.8, knock: 4, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.bite) {
      go('recover');
      m.cd = 1.0 + Math.random() * 0.6;
      return [0, 0];
    }
    return [Math.sin(m.yaw) * 3, Math.cos(m.yaw) * 3];
  }

  if (st === 'pouncewind') {
    if (m.t < DUR.pouncewind * 0.5) turn(m, toP, 2.6, dt);
    if (m.t >= DUR.pouncewind) {
      m.clearWarn();
      go('pounce');
      g.fx.dust?.(m.x, m.y, m.z, 4, 1.2, 0x3a3228);
      return [0, 0];
    }
    return [-Math.sin(m.yaw) * 0.6, -Math.cos(m.yaw) * 0.6];
  }

  if (st === 'pounce') {
    if (!m.hitDone && strike(m, P, { dmg: Math.round(m.def.dmg * 1.3), reach: 2.8, arc: 0.8, knock: 8, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.pounce) {
      go('recover');
      m.cd = 1.6 + Math.random() * 0.8;
      return [0, 0];
    }
    const v = POUNCE_LINE.v * (1 - 0.6 * clamp(m.t / DUR.pounce, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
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
  const leap = st === 'pounce' ? clamp(bt / DUR.pounce, 0, 1) : -1;
  const crouch = st === 'pouncewind' ? ease3(clamp(bt / DUR.pouncewind, 0, 1)) : 0;
  const howling = st === 'howl' ? clamp(bt / DUR.howl, 0, 1) : -1;
  const biting = st === 'bitewind' || st === 'bite';
  const walk = leap >= 0 ? 0 : clamp(spd / 1.5, 0, 1);
  const run = spd > 3;
  m.step = (m.step || 0) + dt * (run ? 4 + spd * 1.6 : 2 + spd * 3);
  const k = Math.min(1, dt * 14);
  const ap = (o, key, v) => {
    o[key] += (v - o[key]) * k;
  };

  // Legs: a loping trot, a bounding run, gathered under for the crouch and flung out in the leap.
  p.legs.forEach((L) => {
    const off = run ? (L.front ? (L.side > 0 ? 0.1 : 0) : L.side > 0 ? 0.6 : 0.5) : L.front ? (L.side > 0 ? 0 : 0.5) : L.side > 0 ? 0.5 : 0;
    const ph = m.step + off * TAU;
    let ux = Math.sin(ph) * (run ? 0.7 : 0.45) * walk * (L.front ? -1 : 1);
    let lx = Math.max(0, Math.cos(ph)) * (L.front ? 0.8 : -0.7) * walk;
    ux += crouch * (L.front ? -0.4 : 0.6);
    lx += crouch * (L.front ? 0.7 : -0.8);
    if (leap >= 0) {
      const s = Math.sin(leap * Math.PI);
      ux = (L.front ? -1.1 : 0.9) * s;
      lx = (L.front ? 0.2 : -0.2) * s;
    }
    ap(L.u.rotation, 'x', ux);
    ap(L.l.rotation, 'x', lx);
  });

  // Head and jaw: low and forward on the hunt, thrown back for the howl, snapping for the bite.
  let headX = 0.15 + Math.sin(t * 2) * 0.04;
  let jaw = 0.08 + Math.max(0, Math.sin(t * 3.1)) * 0.06;
  if (crouch) {
    headX = 0.3 * crouch;
    jaw = 0.3 * crouch;
  }
  if (leap >= 0) {
    headX = -0.2;
    jaw = 0.6 * (1 - leap);
  }
  if (biting) {
    const b = st === 'bitewind' ? clamp(bt / DUR.bitewind, 0, 1) : 1 - clamp(bt / DUR.bite, 0, 1);
    headX = -0.15 * b + 0.25 * (1 - b);
    jaw = 0.7 * b;
  }
  if (howling >= 0) {
    const h = Math.sin(clamp(howling * 1.2, 0, 1) * Math.PI * 0.5) * (howling > 0.85 ? (1 - howling) / 0.15 : 1);
    headX = -0.9 * h;
    jaw = 0.45 * h;
  }
  ap(p.head.rotation, 'x', headX);
  ap(p.jaw.rotation, 'x', jaw);
  p.head.rotation.y = (ctx.lookSm || 0) * 0.3 * (crouch || leap >= 0 ? 0 : 1);
  ap(p.body.rotation, 'x', crouch * 0.12 - (leap >= 0 ? Math.sin(leap * Math.PI) * 0.25 : 0) - (howling >= 0 ? 0.12 : 0));
  p.body.rotation.z = Math.sin(m.step) * 0.03 * walk;
  p.tail.rotation.y = Math.sin(t * 5 + m.step) * 0.3;
  p.tail.rotation.x = run || leap >= 0 ? 0.4 : -0.1;

  try {
    // A thin trail of mist off its flanks.
    for (const { R } of monsterEvents(m, 'mist', 6)) if (R() < (2 + walk * 4) / 6) m.game.fx.burst(m.x, m.y + 1.2, m.z, [MORROW.mist, 0x7aa898], 1, 0.3, 0.2, 0.9, -0.3, 0.2);
  } catch { /* node tests stub fx */ }
  if (crouch) {
    const pulse = 0.04 + Math.sin(bt * 30) * 0.03;
    m.model.mat.emissive.setRGB(pulse * 0.2, pulse, pulse * 0.5);
  }
  const bob = Math.abs(Math.sin(m.step)) * 0.04 * walk;
  const arc = leap >= 0 ? Math.sin(leap * Math.PI) * 0.9 : 0;
  return { rootY: bob + arc - crouch * 0.08, rootX: 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // It yelps, its legs buckle, and it drops onto its side; the fire in its ribs gutters out.
  const k = ease(clamp(u / 0.45, 0, 1));
  o.rotation.set(0, m.yaw, side * Math.PI * 0.48 * k);
  o.position.set(m.x, m.y + k * 0.25 * bs, m.z);
  p.legs.forEach((L, i) => {
    L.u.rotation.x = (L.front ? -0.4 : 0.4) * k + Math.exp(-Math.max(0, u - 0.45) * 4) * Math.sin(u * 26 + i) * 0.15;
    L.l.rotation.x = (L.front ? 0.5 : -0.5) * k;
  });
  p.head.rotation.x = -0.2 * k;
  p.jaw.rotation.x = 0.35 * k;
  const k2 = dissolve(0.9, 0.55, FX.death, 4);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
