import { COW_FRIGHT, cowCoat, spookCow, stepCow } from '../data/cows.js';
import { buildCow, dressCow, fallCow, poseCow } from './cow.js';
import { packmates } from './beastMove.js';
import { falling } from './beastMoves.js';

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
  cow: { name: 'Cow', hp: 60, radius: 0.85, speed: 4.2, dmg: 0, gold: [4, 10], aggro: 0, passive: true, build: () => buildCow() },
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
export function animate(m, dt, { t, hk, lookSm }) {
  const id = m.serverId || m.id;
  if (m.coatFor !== id) {
    m.coatFor = id;
    // Every hunter sees the same coat on the same cow.
    dressCow(m.model, cowCoat(m.serverId || `cow_wend_${Math.abs(Math.round(m.home?.x ?? m.x))}`));
  }
  return { rootY: poseCow(m, dt, { t, hk, look: lookSm }) };
}

/* -------------------------------- death -------------------------------- */
export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, side * Math.min(1.03, falling(u, 0.8).over) * 1.5);
  o.position.set(m.x, m.y + fallCow(m, dt, u, side) * bs, m.z);
  const k = dissolve(1.35, 0.55, [0xf1ebdf, 0x2b2624, 0x6b4022], 5);
  o.scale.setScalar(bs * (1 - k * k));
}
