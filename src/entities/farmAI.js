import { clamp } from '../engine/voxel.js';
import { COW_FRIGHT, cowCoat, spookCow, stepCow } from '../data/cows.js';
import { COW, COW_CHAINS, buildFarmCow, dressCow } from './cowModel.js';
import { TAU, chainEnd, packmates, stateClock, tween } from './beastMove.js';

/**
 * The beasts of the farms: the cows (src/data/cows.js). They never fight. World 1 decides where each one stands and
 * whether it grazes, ambles or bolts; this draws it, and runs the very same step on a hunt without World 1.
 *
 *   graze    head down in the grass, tearing and chewing, the tail switching at flies
 *   idle     head up, chewing the cud, an ear turning
 *   wander   a four-beat walk, the head nodding with it
 *   flee     a heavy rocking gallop, tail up and bell flying
 */
export const TYPES = new Set(['cow']);
/** A cow's back stands about as high as a hunter's chest. */
export const COW_SCALE = 1.14;

export const DEFS = {
  cow: { name: 'Cow', hp: 60, radius: 0.85, speed: 4.2, dmg: 0, gold: [4, 10], aggro: 0, passive: true, build: () => buildFarmCow() },
};

export const FX = {
  cow: {
    spark: [0xfff2d8, 0xf1ebdf, 0xffffff],
    burst: [0xf1ebdf, 0x2b2624, 0x8f4526],
    death: [0xf1ebdf, 0x2b2624, 0xd3cabb, 0x6b4022],
    accel: 30, knock: 6, stun: 0.12, plateY: 2.35, deathDur: 1.9, heavy: true, noLift: true,
  },
};

export const busy = () => false;
export const holdsWarn = () => false;

/** The browser's own cow, on a hunt without World 1: the same step the server takes. */
export function think(m, dt, c) {
  const t = performance.now();
  const b = (m.cow ||= { pen: m.pen, homeX: m.home.x, homeZ: m.home.z, yaw: m.yaw, state: 'idle', hp: m.hp });
  if (m.hp < b.hp) {
    spookCow(b, c.P.pos.x, c.P.pos.z, t);
    for (const o of packmates(m, COW_FRIGHT)) if (o.cow) spookCow(o.cow, c.P.pos.x, c.P.pos.z, t, 2200);
  }
  b.hp = m.hp;
  b.x = m.x;
  b.z = m.z;
  stepCow(b, t, dt);
  m.yaw = b.yaw;
  m.state = b.state;
  return dt > 0 ? [(b.x - m.x) / dt, (b.z - m.z) / dt] : [0, 0];
}

/* ------------------------------ animation ------------------------------ */
/** Four-beat walk: each hind foot is followed by the forefoot of its own side. */
const WALK_OFF = [0.25, 0.75, 0, 0.5];
/** A heavy gallop: the hinds together, then the fronts. */
const GALLOP_OFF = [0.48, 0.6, 0, 0.12];

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const id = m.serverId || m.id;
  if (m.coatFor !== id) {
    m.coatFor = id;
    // Every hunter sees the same coat on the same cow.
    dressCow(m.model, cowCoat(m.serverId || `cow_wend_${Math.abs(Math.round(m.home?.x ?? m.x))}`));
  }
  const st = m.state === 'chase' ? 'flee' : m.state;
  const sc = stateClock(m, dt);
  const { t, spd } = ctx;
  const ph = m.phase || 0;
  const slow = 1 - Math.exp(-3.4 * dt);
  const kf = 1 - Math.exp(-14 * dt);

  const walk = clamp(spd / 0.6, 0, 1);
  const gallop = clamp((spd - 1.6) / 1.4, 0, 1);
  const grazing = st === 'graze' && spd < 0.3;
  const down = m.grazeK = (m.grazeK || 0) + ((grazing ? 1 : 0) - (m.grazeK || 0)) * slow;

  // Where the head is carried, and what it is doing there.
  const tear = Math.max(0, Math.sin(t * 1.9 + ph)) ** 6; // a mouthful pulled free
  const chew = Math.sin(t * (grazing ? 7.5 : 5) + ph);
  const cud = !grazing && walk < 0.3 && Math.sin(t * 0.35 + ph) > -0.3 ? 1 : 0;
  const nod = Math.sin((m.gaitC || 0) * 2 + 0.6) * 0.06 * walk * (1 - gallop);
  const neckX = 0.12 + down * 1.16 - gallop * 0.18 + nod - tear * down * 0.09;
  const headX = 0.12 + down * 0.3 - gallop * 0.12 - nod * 0.6 - tear * down * 0.16;
  const look = (ctx.lookSm || 0) * (1 - down);
  const search = Math.sin(t * 0.45 + ph * 2) * 0.24 * down;
  tween(p.neck, 'x', neckX, slow * 1.4 > 1 ? 1 : slow * 1.4);
  tween(p.neck, 'y', look * 0.4 + search, slow);
  tween(p.head, 'x', headX, kf);
  tween(p.head, 'y', look * 0.4 + search * 0.4, slow);
  tween(p.head, 'z', (1 - down) * Math.sin(t * 0.5 + ph) * 0.04, slow);
  // The jaw of a cow goes round, not up and down.
  tween(p.jaw, 'x', 0.03 + (grazing || cud ? 0.07 + chew * 0.06 : 0) + gallop * 0.12 + (ctx.hk || 0) * 0.35, kf);
  tween(p.jaw, 'y', grazing || cud ? Math.cos(t * (grazing ? 7.5 : 5) + ph) * 0.07 : 0, kf);

  const stride = 1.15 + gallop * 1.35;
  m.gaitC = (m.gaitC || 0) + dt * TAU * (spd / stride);
  const cyc = m.gaitC;
  const amp = (0.36 + gallop * 0.3) * walk;
  const dys = [0, 0, 0, 0];
  p.legs.forEach((leg, i) => {
    const off = (WALK_OFF[i] * (1 - gallop) + GALLOP_OFF[i] * gallop) * TAU;
    const a = cyc + off;
    const swing = amp * Math.sin(a);
    // The foot lifts only while the leg comes forward.
    const lift = Math.max(0, -Math.cos(a)) * walk * (0.55 + gallop * 0.55);
    let up = swing;
    let mid = 0;
    let hoof = 0;
    if (leg.front) {
      up -= lift * 0.35;
      mid = lift * 1.15;
      hoof = lift * 0.55 - swing * 0.3 * (1 - lift);
      // One foreleg set ahead of the other to reach the grass.
      up += down * (i === 0 ? -0.24 : 0.12);
      hoof += down * (i === 0 ? 0.24 : -0.12);
    } else {
      up -= lift * 0.3;
      mid = lift * 0.85;
      hoof = -lift * 0.5 - swing * 0.25 * (1 - lift);
    }
    tween(leg.up, 'x', up, kf);
    tween(leg.mid, 'x', mid, kf);
    tween(leg.hoof, 'x', hoof, kf);
    const chain = leg.front ? COW_CHAINS.front : COW_CHAINS.hind;
    dys[i] = chainEnd(chain, [leg.up.rotation.x, leg.mid.rotation.x, leg.hoof.rotation.x])[0];
  });
  // Stand on whichever feet are lowest, front and hind, so no hoof sinks or floats.
  const f = Math.min(dys[0], dys[1]);
  const r = Math.min(dys[2], dys[3]);
  m._gY = (m._gY ?? 0) + ((f + r) / 2 - (m._gY ?? 0)) * kf;
  m._gA = (m._gA ?? 0) + (clamp((f - r) / 33, -0.2, 0.2) - (m._gA ?? 0)) * kf;
  const bound = gallop * Math.max(0, Math.sin(cyc + 0.4)) * 0.1;
  const rock = gallop * Math.sin(cyc + 1.1) * 0.045;

  const breath = Math.sin(t * (gallop > 0.3 ? 7 : 1.8) + ph) * 0.012;
  p.chest.scale.set(1 + breath, 1 + breath * 0.6, 1);
  tween(p.chest, 'y', Math.sin(cyc) * 0.035 * walk, kf);
  tween(p.hips, 'y', -Math.sin(cyc) * 0.045 * walk, kf);
  tween(p.hips, 'z', Math.sin(cyc) * 0.035 * walk * (1 - gallop), kf);
  tween(p.bell, 'x', -p.neck.rotation.x * 0.8 + Math.sin(cyc * 2) * (0.12 * walk + 0.4 * gallop), kf);
  tween(p.bell, 'z', Math.sin(cyc + 0.5) * (0.12 * walk + 0.35 * gallop) + search * 0.4, kf);

  p.ears.forEach((ear, i) => {
    const s = i ? -1 : 1;
    const flick = Math.sin(t * 0.9 + i * 2.1 + ph) > 0.93 ? Math.sin(t * 26) * 0.4 : 0;
    tween(ear, 'y', s * (0.12 + gallop * 0.55) + flick * s, kf);
    tween(ear, 'z', -s * (0.16 + gallop * 0.2) + flick * 0.5, kf);
  });
  // The tail switches at flies, first one flank and then the other, and stands out behind her when she runs.
  const swish = Math.sin(t * 0.8 + ph) > 0.35 ? Math.sin(t * 3.6 + ph) : Math.sin(t * 1.1 + ph) * 0.15;
  p.tail.forEach((seg, i) => {
    tween(seg, 'z', swish * (0.2 + i * 0.22) * (1 - gallop), kf);
    tween(seg, 'x', gallop * (i === 0 ? 0.95 : 0.3) + Math.sin(cyc + i) * 0.12 * gallop, kf);
  });
  void sc;
  // She drops her forehand a little to graze.
  return { rootY: -m._gY * COW.S + bound, rootX: m._gA + rock + down * 0.035 };
}

/* -------------------------------- death -------------------------------- */
export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // The forelegs fold first, then she rolls onto her side.
  const kneel = ease(clamp(u / 0.35, 0, 1));
  const roll = ease(clamp((u - 0.22) / 0.55, 0, 1));
  o.rotation.set(0, m.yaw, side * 1.5 * roll);
  o.position.set(m.x, m.y + (0.36 * roll - 0.18 * kneel * (1 - roll)) * bs, m.z);
  m.model.root.rotation.x = 0.16 * kneel * (1 - roll);
  const kick = Math.exp(-clamp(u - 0.8, 0, 3) * 4) * Math.sin(u * 24) * 0.05 * roll;
  p.legs.forEach((leg, i) => {
    leg.up.rotation.x = (leg.front ? -0.9 * kneel * (1 - roll) - 0.3 * roll : 0.24 * roll) + kick * (i % 2 ? 1 : -1);
    leg.mid.rotation.x = leg.front ? 1.7 * kneel * (1 - roll) + 0.3 * roll : 0.2 * roll;
    leg.hoof.rotation.x = 0.2 * roll;
  });
  p.neck.rotation.x = 0.5 * kneel;
  p.head.rotation.x = 0.25 * kneel;
  p.neck.rotation.y = 0;
  p.jaw.rotation.x = 0.14 * roll;
  p.tail.forEach((s) => { s.rotation.x = 0.1 * roll; s.rotation.z = 0; });
  const k2 = dissolve(1.35, 0.55, [0xf1ebdf, 0x2b2624, 0x6b4022], 5);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
