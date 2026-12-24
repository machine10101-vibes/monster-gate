import { clamp } from '../engine/voxel.js';
import { SOBEK } from '../data/sobekar.js';
import { TAU, turn, strike, angDiff, stateClock, ease3, packmates } from './beastMove.js';
import { monsterEvents } from './monsterDice.js';
import { scatter } from './impactFx.js';

/**
 * Sickleclaw Raptor: man-high feathered hunters, russet barred in black with a teal crest, that nest in packs along
 * the gorge of the Primeval Basin. They hold still and watch with one eye, heads cocked, until a hunter comes near;
 * then one screams, the whole pack answers, and they come in low and fast. In reach they drop into a crouch, the
 * great hooked claw on each foot cocked up off the ground (pouncewind), and spring, both feet first (pounce). The
 * spring is marked on the ground while they crouch.
 *
 * Solo, `think` runs them. On World 1 the server does, with its generic windup / attack states, which
 * serverAnim.js maps onto `pouncewind` and `pounce`.
 */
const COL = [SOBEK.sickleHi, SOBEK.quillHi, 0xffffff];
export const DUR = { pouncewind: 0.5, pounce: 0.36, recover: 0.5, call: 0.7 };
/** The spring's reach and arc. */
export const POUNCE = { reach: 2.7, arc: 0.8, knock: 7, leap: 9 };
const SCALE = 1.3;

export const FX = {
  spark: [SOBEK.quillTip, SOBEK.quillHi, 0xffffff],
  burst: [SOBEK.quill, SOBEK.quillHi, SOBEK.quillBar],
  death: [SOBEK.quill, SOBEK.quillHi, SOBEK.quillTip, SOBEK.crest, SOBEK.quillBar],
  tele: 0xe8842a,
  accel: 14,
  accelFn: (m) => (m.state === 'pounce' ? 40 : 14),
  knock: 2.5,
  stun: 0.12,
  plateY: 2.9,
  deathDur: 1.5,
  heavy: true,
};

export const busy = (m) => m.state === 'pounce' || m.state === 'pouncewind' || m.state === 'call';
export const holdsWarn = (m) => m.state === 'pouncewind';

const sfx = (g, ...a) => {
  try {
    g.audio.tone(...a);
  } catch { /* node tests stub audio */ }
};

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
      // One screams and the whole pack answers.
      go('call');
      for (const o of packmates(m, 12)) if (o.state === 'idle' || o.state === 'wander') o.state = 'chase';
      sfx(g, 980, 0.22, 'sawtooth', 0.06, -420);
      sfx(g, 1240, 0.16, 'square', 0.03, -300);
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
    if (Math.hypot(tx, tz) < 0.5) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 4, dt);
    return [Math.sin(m.yaw) * sp * 0.28, Math.cos(m.yaw) * sp * 0.28];
  }

  if (st === 'call') {
    turn(m, toP, 5, dt);
    if (m.t >= DUR.call) go('chase');
    return [0, 0];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.5) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 6;
      return [0, 0];
    }
    // They come in on a curve, each from its own side, so a pack closes round the hunter.
    const flank = ((m.phase || 0) % 2 < 1 ? 1 : -1) * clamp((dist - 3) / 8, 0, 1) * 0.6;
    turn(m, toP + flank, 6, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    if (m.cd <= 0 && off < 0.5 && dist < POUNCE.reach + 0.6) {
      go('pouncewind');
      m.warn('line', 2.2, POUNCE.reach + 1.2, DUR.pouncewind);
      sfx(g, 620, 0.2, 'sawtooth', 0.04, 260);
      return [0, 0];
    }
    const k = (dist > 2 ? 1 : 0.1) * clamp(1 - off / 1.6, 0.2, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === 'pouncewind') {
    turn(m, toP, 3, dt);
    if (m.t >= DUR.pouncewind) {
      m.clearWarn();
      go('pounce');
      sfx(g, 880, 0.14, 'square', 0.05, -500);
    }
    return [0, 0];
  }

  if (st === 'pounce') {
    if (!m.hitDone && m.t > DUR.pounce * 0.35 && strike(m, P, { dmg: m.def.dmg, reach: POUNCE.reach + 0.5, arc: POUNCE.arc, knock: POUNCE.knock, col: COL })) {
      m.hitDone = true;
      g.audio.hit?.();
    }
    if (m.t >= DUR.pounce) {
      go('recover');
      m.cd = 0.9 + Math.random() * 0.8;
      return [0, 0];
    }
    const v = POUNCE.leap * (1 - clamp(m.t / DUR.pounce, 0, 1));
    return [Math.sin(m.yaw) * v, Math.cos(m.yaw) * v];
  }

  if (st === 'recover') {
    if (m.t >= DUR.recover) go('chase');
    return [0, 0];
  }
  go('chase');
  return [0, 0];
}

const bump = (u) => Math.sin(clamp(u, 0, 1) * Math.PI);

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const bt = stateClock(m, dt);
  const t = (ctx.t || 0) + (m.phase || 0) * 3.1;
  const g = m.game;
  const spd = (ctx.spd || 0) / SCALE;
  const wind = st === 'pouncewind' ? ease3(clamp(bt / DUR.pouncewind, 0, 1)) : 0;
  const pk = st === 'pounce' ? clamp(bt / DUR.pounce, 0, 1) : 0;
  const call = st === 'call' ? bump(bt / DUR.call) : 0;
  const walk = wind || pk ? 0 : clamp(spd / 1.6, 0, 1);
  const run = clamp((spd - 1.4) / 2, 0, 1);
  m.step = (m.step || 0) + dt * (2.2 + clamp(spd, 0, 5) * 2.9);
  const ph = m.step;

  // Never quite still: the head ticks from side to side like a bird's, the tail tip switches, the crest lifts.
  const tick = Math.floor(t * 0.9);
  const cock = ((tick * 2654435761) >>> 0) % 5;
  const tk = clamp((t * 0.9 - tick) * 9, 0, 1);
  const headY0 = [0, 0.5, -0.4, 0.2, -0.6][cock] * (walk > 0.3 || wind || pk ? 0 : 1);
  m.cockY = (m.cockY ?? 0) + (headY0 - (m.cockY ?? 0)) * tk * Math.min(1, dt * 30);
  const headZ0 = [0, 0.3, -0.35, 0, 0.25][cock] * (walk > 0.3 || wind || pk ? 0 : 1);
  m.cockZ = (m.cockZ ?? 0) + (headZ0 - (m.cockZ ?? 0)) * tk * Math.min(1, dt * 30);
  const breath = Math.sin(t * 2.3);

  let y = breath * 0.012;
  let pitch = 0;
  let roll = 0;
  let n0 = -0.05 + breath * 0.02;
  let n1 = 0.05;
  let hx = 0.02;
  let hy = m.cockY + (ctx.lookSm || 0) * 0.4;
  let hz = m.cockZ;
  let jaw = 0.03;
  const th = [0, 0];
  const sh = [0, 0];
  const mt = [0, 0];
  const ft = [0, 0];
  const kl = [0, 0];
  const au = [0, 0];
  const az = [0, 0];
  const af = [0, 0];
  const tx = [0, 0, 0, 0];
  const ty = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    ty[i] = Math.sin(t * 1.9 - i * 0.9) * (0.04 + i * 0.03);
    tx[i] = Math.sin(t * 1.3 - i * 0.6) * 0.02;
  }
  for (let i = 0; i < 2; i++) {
    au[i] = Math.sin(t * 1.6 + i * 2) * 0.06;
    // The sickle claw is carried cocked up off the ground, always.
    kl[i] = -0.25 + Math.sin(t * 2.2 + i * 1.7) * 0.06;
  }

  if (walk > 0.02) {
    // A springing bird's run: the body level, the head held dead still against it, the tail stiff as a rod.
    for (let i = 0; i < 2; i++) {
      const a = ph + i * Math.PI;
      const s = Math.sin(a);
      const lift = Math.max(0, Math.cos(a));
      th[i] = -s * (0.5 + run * 0.25) * walk - lift * 0.2 * walk;
      sh[i] = lift * (0.75 + run * 0.3) * walk;
      mt[i] = -lift * 0.9 * walk + Math.max(0, -s) * 0.3 * walk;
      ft[i] = lift * 0.7 * walk - Math.max(0, -s) * 0.3 * walk;
      kl[i] -= lift * 0.3 * walk;
      au[i] += 0.25 * run + Math.sin(a) * 0.12 * walk;
      af[i] = -0.25 * run;
    }
    y += -Math.abs(Math.cos(ph)) * 0.06 * walk + run * -0.05;
    pitch = 0.1 * run + Math.cos(ph * 2) * 0.03 * walk;
    roll = Math.sin(ph) * 0.05 * walk;
    n0 += 0.22 * run - Math.cos(ph * 2) * 0.05 * walk;
    n1 += -0.1 * run;
    hx += -0.2 * run + Math.cos(ph * 2 + 0.4) * 0.05 * walk;
    jaw += 0.18 * run;
    for (let i = 0; i < 4; i++) {
      ty[i] = Math.sin(ph - 0.5 - i * 0.5) * (0.05 + i * 0.03) * walk;
      tx[i] = -0.03 * run;
    }
    const foot = Math.sin(ph) > 0 ? 1 : -1;
    if (!ctx.mounted && foot !== m.lastFoot) {
      m.lastFoot = foot;
      try {
        const den = g.world?.sobekarDen;
        if (den?.wet?.(m.x, m.z)) scatter(g, m.x, den.waterY + 0.1, m.z, [SOBEK.waterHi, SOBEK.foam, SOBEK.water], 4, 2.4, 0.08, 0.4, 9, 2);
        else if (run > 0.3) g.fx.dust(m.x, m.y, m.z, 1, 0.5);
      } catch { /* node tests and the model viewer stub fx */ }
    }
  }

  if (call) {
    // Head thrown up, jaws wide, the crest and arm quills fanned: it screams for the pack.
    pitch = -0.22 * call;
    n0 = -0.5 * call;
    n1 = -0.25 * call;
    hx = -0.45 * call + Math.sin(t * 50) * 0.03 * call;
    hy = 0;
    hz = 0;
    jaw = 0.85 * call;
    for (let i = 0; i < 2; i++) {
      au[i] = -0.5 * call;
      az[i] = 0.9 * call;
    }
    for (let i = 0; i < 4; i++) tx[i] = -0.1 * call;
  } else if (wind) {
    // It sinks onto its haunches, tail up for balance, head low and level, arms spread, the sickle claws cocked high.
    y += -0.34 * wind;
    pitch = 0.16 * wind;
    n0 = 0.3 * wind;
    n1 = -0.2 * wind;
    hx = -0.24 * wind + Math.sin(t * 44) * 0.015 * wind;
    hy = 0;
    hz = 0;
    jaw = 0.1 + 0.5 * wind;
    for (let i = 0; i < 2; i++) {
      th[i] = -0.6 * wind;
      sh[i] = 0.95 * wind;
      mt[i] = -0.65 * wind;
      ft[i] = 0.15 * wind;
      kl[i] = -0.25 - 0.75 * wind;
      au[i] = -0.55 * wind;
      az[i] = 0.75 * wind;
      af[i] = -0.4 * wind;
    }
    for (let i = 0; i < 4; i++) {
      tx[i] = 0.09 * wind;
      ty[i] = Math.sin(t * 16 - i) * 0.06 * wind;
    }
  } else if (st === 'pounce') {
    // It springs: body flung back in the air, both feet thrown forward with the claws out, then the kick down.
    const up = bump(clamp(pk / 0.75, 0, 1));
    const kick = ease3(clamp((pk - 0.25) / 0.3, 0, 1));
    const land = ease3(clamp((pk - 0.7) / 0.3, 0, 1));
    y += up * 0.75;
    pitch = (-0.6 * up + 0.12 * kick) * (1 - land);
    n0 = 0.35 * (1 - land);
    n1 = 0.15 * (1 - land);
    hx = 0.2 * up;
    hy = 0;
    hz = 0;
    jaw = 0.9 * (1 - land);
    for (let i = 0; i < 2; i++) {
      const lead = i ? 0.08 : 0;
      th[i] = (-1.25 * up + 0.55 * kick - lead) * (1 - land);
      sh[i] = (0.9 * (1 - kick) + 0.1) * up;
      mt[i] = (-0.8 + 0.9 * kick) * up;
      ft[i] = (-0.6 + 0.9 * kick) * up;
      kl[i] = -1.0 * up * (1 - kick) + 0.5 * kick * (1 - land) - 0.25 * land;
      au[i] = -1.0 * up;
      az[i] = 1.05 * up;
      af[i] = -0.5 * up;
    }
    for (let i = 0; i < 4; i++) tx[i] = (0.14 - 0.3 * kick) * up;
    try {
      for (const { R } of monsterEvents(m, 'quills', 30, pk > 0.3 && pk < 0.6)) {
        g.fx.emit(m.x + Math.sin(m.yaw) * 1.6 + (R() - 0.5), m.y + 0.9 + R() * 0.8, m.z + Math.cos(m.yaw) * 1.6 + (R() - 0.5), (R() - 0.5) * 3, 1 + R() * 2, (R() - 0.5) * 3, [SOBEK.quillHi, SOBEK.quillTip, SOBEK.crest][Math.floor(R() * 3)], 0.07, 0.6, 3);
      }
    } catch { /* node tests and the model viewer stub fx */ }
  } else if (st === 'recover') {
    const k = 1 - clamp(bt / DUR.recover, 0, 1);
    y += -0.1 * k;
    jaw += 0.3 * k;
    n0 += 0.15 * k;
  }

  const k = Math.min(1, dt * (st === 'pounce' ? 28 : wind ? 14 : 10));
  const tw = (o, key, v, kk = k) => {
    o.rotation[key] += (v - o.rotation[key]) * kk;
  };
  tw(p.body, 'x', pitch);
  tw(p.body, 'z', roll);
  tw(p.neck[0], 'x', n0);
  tw(p.neck[1], 'x', n1 - pitch * 0.6);
  tw(p.neck[0], 'y', hy * 0.35);
  tw(p.head, 'x', hx);
  tw(p.head, 'y', hy * 0.65, Math.min(1, dt * 22));
  tw(p.head, 'z', hz, Math.min(1, dt * 22));
  tw(p.jaw, 'x', jaw, Math.min(1, dt * 30));
  p.tail.forEach((sgm, i) => {
    tw(sgm, 'x', tx[i] - (i === 0 ? pitch * 0.7 : 0));
    tw(sgm, 'y', ty[i]);
  });
  p.arms.forEach((A, i) => {
    tw(A.up, 'x', au[i]);
    tw(A.up, 'z', A.side * az[i]);
    tw(A.fore, 'x', af[i]);
  });
  p.legs.forEach((L, i) => {
    tw(L.up, 'x', th[i] - pitch);
    tw(L.shin, 'x', sh[i]);
    tw(L.meta, 'x', mt[i]);
    tw(L.foot, 'x', ft[i]);
    tw(L.claw, 'x', kl[i]);
  });
  m.rootY = (m.rootY || 0) + (y - (m.rootY || 0)) * k;
  return { rootY: m.rootY, rootX: 0 };
}

export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // It is thrown onto its side, legs kicking, the tail lashing once, and lies still in a drift of feathers.
  const k = ease(clamp(u / 0.45, 0, 1));
  const still = clamp((u - 0.5) / 0.5, 0, 1);
  o.rotation.set(0, m.yaw, side * 1.45 * k);
  o.position.set(m.x, m.y + Math.sin(k * Math.PI) * 0.3 + 0.16 * bs * k, m.z);
  const kick = Math.sin(u * 24) * 0.4 * (1 - still);
  p.body.rotation.x = 0;
  p.legs.forEach((L, i) => {
    L.up.rotation.x = -0.5 * k + kick * (i ? 1 : -1);
    L.shin.rotation.x = 0.9 * k;
    L.meta.rotation.x = -0.5 * k;
    L.claw.rotation.x = -0.6 * k;
  });
  p.arms.forEach((A) => {
    A.up.rotation.x = 0.3 * k;
    A.up.rotation.z = A.side * 0.5 * k;
  });
  p.neck[0].rotation.x = 0.4 * k;
  p.head.rotation.x = 0.3 * k;
  p.head.rotation.z = side * 0.3 * k;
  p.jaw.rotation.x = 0.5 * k;
  p.tail.forEach((sgm, i) => {
    sgm.rotation.y = side * 0.2 * (i + 1) * k * (1 - still) * Math.sin(u * 9) + side * 0.12 * k;
  });
  const fl = c.fl || m;
  if (!fl.quillFell && u > 0.4) {
    fl.quillFell = true;
    try {
      m.game.fx.burst(m.x, m.y + 0.8, m.z, [SOBEK.quillHi, SOBEK.quill, SOBEK.quillTip, SOBEK.crest], 16, 2.6, 0.08, 1.2, 2, 2);
    } catch { /* node tests stub fx */ }
  }
  const k2 = dissolve(1.0, 0.5, FX.death, 4);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
