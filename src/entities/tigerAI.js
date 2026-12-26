import { clamp } from '../engine/voxel.js';
import { TAU, turn, lunge, strike } from './beastMove.js';
import { falling } from './beastMoves.js';
import { fallTiger, poseTiger } from './tiger.js';
import { spray } from './impactFx.js';

/**
 * Bengal Tiger: a stalking ambusher.
 *
 *   Stalk     low creeping approach that quickens as the hunter gets closer
 *   Pounce    a coiled, wiggling wind-up (a line shows where it will land), then one long leap
 *   Swipe     a two-paw raking combo up close (a third overhead smash when enraged)
 * Below half health it roars, moves faster and winds up quicker.
 */
const COL = [0xe07a1e, 0x17110d, 0xf5efe2];
const WIND = new Set(['windup', 'swipewind']);
const BUSY = new Set(['leap', 'swipe1', 'swipe2', 'swipe3', 'roar']);

export const FX = {
  spark: [0xfff2c0, 0xffb347, 0xffffff],
  burst: [0xe07a1e, 0x17110d, 0xf5efe2],
  death: [0xe07a1e, 0x17110d, 0xf5efe2, 0xffd9a0],
  tele: 0xffa040,
  accel: 9,
  accelFn: (m) => (m.state === 'stalk' ? 6.5 : m.state === 'recover' || m.state === 'land' ? 14 : 10),
  knock: 3.4,
  stun: 0.16,
  plateY: 2.0,
  deathDur: 1.7,
  heavy: true,
  rage: true,
  rageText: 'Man-eater!',
  noLift: true,
};

export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

const rageOf = (m) => (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1.3 : 1);
const DUR = { windup: 0.46, swipewind: 0.34, swipe1: 0.26, swipe2: 0.3, swipe3: 0.55, land: 0.5, recover: 0.55, roar: 0.95 };
const dur = (m, s) => (WIND.has(s) ? DUR[s] / rageOf(m) : DUR[s]);

function begin(m, kind, dist) {
  const g = m.game;
  m.t = 0;
  m.hitDone = false;
  if (kind === 'pounce') {
    m.state = 'windup';
    m.leapL = clamp(dist + 0.8, 5.2, 8.6);
    m.warn('line', 1.9, m.leapL, dur(m, 'windup'));
    g.audio.tone(130, 0.42, 'sawtooth', 0.07, 70);
  } else {
    m.state = 'swipewind';
    m.warn('line', 2.7, 3.5, dur(m, 'swipewind'));
    g.audio.tone(100, 0.3, 'sawtooth', 0.08, -20);
  }
}

function claws(m, P, dmg, reach, arc, knock) {
  const hit = strike(m, P, { dmg, reach, arc, knock, col: COL });
  if (hit) m.game.audio.hit?.();
  return hit;
}

export function think(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const rage = rageOf(m);
  const def = m.def;
  let mvx = 0;
  let mvz = 0;
  const homeD = Math.hypot(m.x - m.home.x, m.z - m.home.z);
  const leashed = homeD > 38;
  if (m.state === 'chase') {
    m.state = 'stalk';
    m.t = 0;
  }
  if (m.weave === undefined) m.weave = Math.random() < 0.5 ? -1 : 1;
  const st = m.state;
  const done = (to = 'recover') => {
    m.state = to;
    m.t = 0;
  };

  if (m.enraged && !m.roared && !WIND.has(st) && !BUSY.has(st)) {
    m.roared = true;
    m.clearWarn();
    done('roar');
    m.cd = 0.5;
    g.audio.tone(70, 0.9, 'sawtooth', 0.2, -25);
    g.shake(0.25);
    return [0, 0];
  }

  if (st === 'idle' || st === 'wander') {
    if (sees && !leashed) {
      done('stalk');
      m.cd = Math.max(m.cd, 0.7 + Math.random() * 0.7);
      m.weave = Math.random() < 0.5 ? -1 : 1;
    } else {
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 3 + Math.random() * 4;
        if (Math.random() < 0.4) m.target = { x: m.x, z: m.z };
        else {
          const a = Math.random() * TAU;
          const rr = Math.random() * 8;
          m.target = { x: m.home.x + Math.cos(a) * rr, z: m.home.z + Math.sin(a) * rr };
        }
      }
      const tx = m.target.x - m.x;
      const tz = m.target.z - m.z;
      const td = Math.hypot(tx, tz);
      if (td > 0.8) {
        const sp = leashed ? 2.4 : 1.15;
        mvx = (tx / td) * sp;
        mvz = (tz / td) * sp;
        turn(m, Math.atan2(tx, tz), 2.2, dt);
      }
    }
  } else if (st === 'stalk') {
    if ((!sees && dist > def.aggro * 1.5) || leashed) {
      m.state = 'idle';
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 4;
    }
    turn(m, toP, 4.6 * rage, dt);
    const near = clamp(1 - (dist - 3) / Math.max(1, def.aggro - 3), 0, 1);
    const sp = def.speed * rage * (0.26 + 0.62 * near * near + (m.hp < m.maxHp ? 0.15 : 0));
    if (dist > 2.3) {
      const fx = dx / dist;
      const fz = dz / dist;
      const wv = Math.sin(m.t * 1.25) * 0.32 * m.weave;
      mvx = (fx - fz * wv) * sp;
      mvz = (fz + fx * wv) * sp;
    } else if (dist < 1.1) {
      mvx = (-dx / Math.max(dist, 0.01)) * def.speed * 0.3;
      mvz = (-dz / Math.max(dist, 0.01)) * def.speed * 0.3;
    }
    if (m.cd <= 0 && sees) {
      if (dist < 3.2) begin(m, 'swipe', dist);
      else if (dist < 8.6 && dist > (m.enraged ? 3.4 : 4.2)) begin(m, 'pounce', dist);
      else m.cd = 0.2;
    }
  } else if (st === 'windup') {
    const d = dur(m, st);
    if (m.t < d - 0.13) turn(m, toP, 7 * rage, dt);
    if (m.t > d) {
      const L = m.leapL || 6;
      m.state = 'leap';
      m.t = 0;
      m.leapT = clamp(L / 12, 0.4, 0.65);
      m.leapFrom = { x: m.x, z: m.z };
      m.leapDir = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
      m.vy = 11 * m.leapT;
      m.air = true;
      g.fx.dust(m.x, m.y, m.z, 7, 1.6, 0xb59a6a);
      g.audio.tone(110, 0.4, 'sawtooth', 0.11, 190);
      g.shake(0.08);
    }
  } else if (st === 'leap') {
    const L = m.leapL || 6;
    const u = clamp(m.t / m.leapT, 0, 1);
    m.moveBy(m.leapFrom.x + m.leapDir.x * L * u - m.x, m.leapFrom.z + m.leapDir.z * L * u - m.z);
    if (!m.hitDone && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < m.radius + 0.85 && claws(m, P, def.dmg + 2, 9, Math.PI, 9)) m.hitDone = true;
    if (Math.random() < dt * 40) g.fx.emit(m.x + (Math.random() - 0.5), m.y + 0.5, m.z + (Math.random() - 0.5), 0, -0.4, 0, COL[Math.floor(Math.random() * 3)], 0.08, 0.35, 0);
    if ((m.t > 0.18 && !m.air) || m.t > m.leapT + 0.25) {
      m.air = false;
      m.vy = 0;
      m.state = 'land';
      m.t = 0;
      g.fx.dust(m.x, m.y, m.z, 8, 1.8, 0xb59a6a);
      spray(g, m.x, m.y + 0.2, m.z, 0xffa040, 12, 3.4, 0.1, 0.4);
      g.shake(0.2);
      g.audio.tone(60, 0.3, 'square', 0.14, -20);
      if (!m.hitDone && claws(m, P, def.dmg + 1, m.radius + 1.45, Math.PI, 8)) m.hitDone = true;
    }
  } else if (st === 'land') {
    if (m.t > dur(m, st)) {
      if (dist < 3 && rage > 1) {
        m.cd = 0;
        done('stalk');
      } else done();
    }
  } else if (st === 'swipewind') {
    turn(m, toP, 6.5 * rage, dt);
    if (m.t > dur(m, st)) {
      m.clearWarn();
      done('swipe1');
      lunge(m, 4.5, dist - m.radius * 0.8);
      m.kick = 1;
      g.audio.tone(90, 0.16, 'square', 0.11, -30);
    }
  } else if (st === 'swipe1') {
    if (!m.hitDone && m.t > 0.08) {
      m.hitDone = true;
      claws(m, P, def.dmg, m.radius + 1.55, 1.1, 6);
      g.shake(0.08);
    }
    if (m.t > dur(m, st)) {
      done('swipe2');
      turn(m, toP, 3, 1);
      lunge(m, 4, dist - m.radius * 0.8);
    }
  } else if (st === 'swipe2') {
    turn(m, toP, 4, dt);
    if (!m.hitDone && m.t > 0.1) {
      m.hitDone = true;
      claws(m, P, def.dmg, m.radius + 1.6, 1.15, 7);
      g.shake(0.1);
    }
    if (m.t > dur(m, st)) {
      if (rage > 1 && dist < 3.8) done('swipe3');
      else done();
    }
  } else if (st === 'swipe3') {
    turn(m, toP, 3, dt);
    if (!m.hitDone && m.t > 0.2) {
      m.hitDone = true;
      lunge(m, 5, dist - m.radius * 0.8);
      spray(g, m.x + Math.sin(m.yaw) * 1.3, m.y + 0.2, m.z + Math.cos(m.yaw) * 1.3, 0xffa040, 10, 3, 0.1, 0.4);
      claws(m, P, def.dmg + 1, m.radius + 1.7, 1.3, 9);
      g.shake(0.16);
    }
    if (m.t > dur(m, st)) done();
  } else if (st === 'roar') {
    turn(m, toP, 2.5, dt);
    if (m.t > dur(m, st)) {
      m.state = 'stalk';
      m.cd = 0.2;
      m.t = 0;
    }
  } else if (st === 'recover') {
    if (m.t > dur(m, st)) {
      m.state = 'stalk';
      m.t = 0;
      m.cd = (0.7 + Math.random() * 0.7) / rage;
    }
  } else {
    done('stalk');
  }
  return [mvx, mvz];
}

/* ------------------------------ animation ------------------------------ */
export function animate(m, dt, { t, hk, spd, lookSm }) {
  if (m.stun > 0 && WIND.has(m.state) && !m.puppet) {
    m.clearWarn?.();
    m.state = 'recover';
    m.t = 0;
    m.cd = 0.7;
  }
  const rootY = poseTiger(m, dt, { t, hk, look: lookSm, spd });
  // Its eyes are not the only thing alight as it gathers itself to spring.
  if (m.state === 'windup') m.model.mat.emissive.setRGB(0.12 + Math.sin(t * 28) * 0.05, 0.045, 0);
  return { rootY };
}

/* -------------------------------- death -------------------------------- */
export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, side * Math.min(1.03, falling(u, 0.55).over) * 1.5);
  o.position.set(m.x, m.y + fallTiger(m, dt, u, side) * bs, m.z);
  const k = dissolve(1.05, 0.6, [0xe07a1e, 0x17110d, 0xf5efe2, 0xffd9a0], 4);
  o.scale.setScalar(bs * (1 - k * k));
}
