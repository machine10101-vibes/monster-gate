import { clamp } from '../engine/voxel.js';
import { TAU, turn, lunge, strike, packmates } from './beastMove.js';
import { falling } from './beastMoves.js';
import { fallRaptor, poseRaptor } from './raptor.js';

/**
 * Battle Raptor: a fast pack hunter.
 *
 *   Chase      all-out sprint; with packmates nearby it strafes in a ring instead of stacking up
 *   Snap       a short bite (twice when enraged)
 *   Sickle     a coiled, telegraphed leap that lands both foot claws, then hops clear
 * Raptors take turns: while one is mid-attack the others circle and wait.
 */
const COL = [0x56653a, 0x6c1a1c, 0xeee2c4];
const WIND = new Set(['windup', 'bitewind']);
const BUSY = new Set(['bite', 'leap', 'roar']);
const ATTACKING = new Set(['windup', 'bitewind', 'bite', 'leap', 'land']);

export const FX = {
  spark: [0xfff2c0, 0xffb347, 0xffffff],
  burst: [0x56653a, 0x6c1a1c, 0x9a9ca1, 0xffffff],
  death: [0x56653a, 0x927b4c, 0x6c1a1c, 0x9a9ca1],
  tele: 0xc9411f,
  accel: 12,
  accelFn: (m) => (m.state === 'circle' ? 16 : m.state === 'chase' ? 13 : m.state === 'recover' || m.state === 'land' ? 15 : 10),
  knock: 3.2,
  stun: 0.18,
  plateY: 2.35,
  deathDur: 1.6,
  heavy: true,
  rage: true,
  rageText: 'Pack Frenzy!',
  noLift: true,
};

export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

const rageOf = (m) => (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1.3 : 1);
const DUR = { windup: 0.46, bitewind: 0.26, bite: 0.22, land: 0.3, recover: 0.36, roar: 0.85 };
const dur = (m, s) => (WIND.has(s) ? DUR[s] / rageOf(m) : DUR[s]);

function begin(m, kind, dist) {
  const g = m.game;
  m.t = 0;
  m.hitDone = false;
  if (kind === 'kick') {
    m.state = 'windup';
    m.leapL = clamp(dist + 0.6, 3.4, 7.2);
    m.warn('line', 1.55, m.leapL, dur(m, 'windup'));
    g.audio.tone(320, 0.36, 'sawtooth', 0.06, 260);
  } else {
    m.state = 'bitewind';
    m.warn('line', 1.5, 2.6, dur(m, 'bitewind'));
    g.audio.tone(240, 0.2, 'sawtooth', 0.06, 120);
  }
}

export function think(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const rage = rageOf(m);
  const def = m.def;
  let mvx = 0;
  let mvz = 0;
  const homeD = Math.hypot(m.x - m.home.x, m.z - m.home.z);
  const leashed = homeD > 38;
  if (m.circleT === undefined) {
    m.circleT = 0;
    m.ringR = 3.4 + Math.random() * 1.8;
    m.orbit = m.orbitDir || (Math.random() < 0.5 ? -1 : 1);
  }
  const st = m.state;
  const done = (to = 'recover') => {
    m.state = to;
    m.t = 0;
  };

  if (m.enraged && !m.roared && !WIND.has(st) && !BUSY.has(st)) {
    m.roared = true;
    m.clearWarn();
    done('roar');
    m.cd = 0.4;
    g.audio.tone(260, 0.7, 'sawtooth', 0.14, -160);
    g.shake(0.2);
    return [0, 0];
  }

  if (st === 'idle' || st === 'wander') {
    if (sees && !leashed) {
      done('chase');
      m.cd = 0.25 + Math.random() * 0.3;
      g.audio.tone(380, 0.18, 'sawtooth', 0.05, -120);
    } else {
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 1.2 + Math.random() * 2.4;
        if (Math.random() < 0.35) m.target = { x: m.x, z: m.z };
        else {
          const a = Math.random() * TAU;
          const rr = Math.random() * 7;
          m.target = { x: m.home.x + Math.cos(a) * rr, z: m.home.z + Math.sin(a) * rr };
        }
      }
      const tx = m.target.x - m.x;
      const tz = m.target.z - m.z;
      const td = Math.hypot(tx, tz);
      if (td > 0.7) {
        const sp = leashed ? 3.2 : 1.7;
        mvx = (tx / td) * sp;
        mvz = (tz / td) * sp;
        turn(m, Math.atan2(tx, tz), 3.4, dt);
      }
    }
  } else if (st === 'chase' || st === 'circle') {
    if ((!sees && dist > def.aggro * 1.5) || leashed) {
      m.state = 'idle';
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 3;
      return [0, 0];
    }
    const spd = def.speed * rage;
    const mates = packmates(m, 16);
    const striking = mates.some((o) => ATTACKING.has(o.state) && o.t < 1.2);
    const fx = dx / Math.max(dist, 0.01);
    const fz = dz / Math.max(dist, 0.01);
    let sx = 0;
    let sz = 0;
    for (const o of mates) {
      const ox = m.x - o.x;
      const oz = m.z - o.z;
      const od = Math.hypot(ox, oz);
      if (od < 3.4 && od > 0.01) {
        const w = (3.4 - od) / 3.4;
        sx += (ox / od) * w;
        sz += (oz / od) * w;
      }
    }
    const circling = mates.length > 0 && dist < 13 && dist > 1.8 && (striking || m.circleT > 0);
    if (circling) {
      if (m.state !== 'circle') {
        m.state = 'circle';
        m.t = 0;
      }
      m.circleT = Math.max(0, m.circleT - dt);
      turn(m, toP, 9, dt);
      const radial = clamp((dist - m.ringR) * 0.7, -1, 1);
      mvx = (fx * radial - fz * m.orbit * 0.95) * spd * 0.85 + sx * spd * 0.9;
      mvz = (fz * radial + fx * m.orbit * 0.95) * spd * 0.85 + sz * spd * 0.9;
    } else {
      if (m.state !== 'chase') {
        m.state = 'chase';
        m.t = 0;
      }
      turn(m, toP, 9 * rage, dt);
      const wv = Math.sin(m.t * 3.1 + m.phase) * 0.12;
      if (dist > 1.7) {
        mvx = (fx - fz * wv) * spd + sx * spd * 0.6;
        mvz = (fz + fx * wv) * spd + sz * spd * 0.6;
      } else if (dist < 0.9) {
        mvx = -fx * spd * 0.45;
        mvz = -fz * spd * 0.45;
      }
    }
    const mayStrike = sees && m.cd <= 0 && !(mates.length > 0 && striking && dist > 1.9);
    if (mayStrike) {
      if (dist < 2.5) begin(m, 'bite', dist);
      else if (dist < 7 && dist > 3 && (m.kickNext ?? Math.random() < 0.5)) begin(m, 'kick', dist);
      else m.cd = 0.18;
    }
  } else if (st === 'bitewind') {
    turn(m, toP, 10 * rage, dt);
    if (m.t > dur(m, st)) {
      m.clearWarn();
      done('bite');
      lunge(m, 7.5, dist - m.radius * 0.8);
      m.kick = 1;
      g.audio.tone(200, 0.12, 'square', 0.1, -80);
    }
  } else if (st === 'bite') {
    if (!m.hitDone && m.t > 0.06) {
      m.hitDone = true;
      if (strike(m, P, { dmg: def.dmg, reach: m.radius + 1.7, arc: 0.95, knock: 5, col: COL })) g.audio.hit?.();
    }
    if (m.t > dur(m, st)) {
      if (rage > 1 && !m.second && dist < 3) {
        m.second = true;
        begin(m, 'bite', dist);
        m.t = 0.1;
      } else {
        m.second = false;
        done();
      }
    }
  } else if (st === 'windup') {
    const d = dur(m, st);
    if (m.t < d - 0.12) turn(m, toP, 8 * rage, dt);
    if (m.t > d) {
      const L = m.leapL || 5;
      m.state = 'leap';
      m.t = 0;
      m.leapT = clamp(L / 14, 0.3, 0.5);
      m.leapFrom = { x: m.x, z: m.z };
      m.leapDir = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
      m.vy = 11 * m.leapT;
      m.air = true;
      g.fx.dust(m.x, m.y, m.z, 6, 1.3, 0xb59a6a);
      g.audio.tone(180, 0.3, 'sawtooth', 0.1, 220);
    }
  } else if (st === 'leap') {
    const L = m.leapL || 5;
    const u = clamp(m.t / m.leapT, 0, 1);
    m.moveBy(m.leapFrom.x + m.leapDir.x * L * u - m.x, m.leapFrom.z + m.leapDir.z * L * u - m.z);
    if (!m.hitDone && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < m.radius + 0.85) {
      if (strike(m, P, { dmg: def.dmg + 1, reach: 9, arc: Math.PI, knock: 8, col: COL, maxDy: 1.1 })) {
        m.hitDone = true;
        g.audio.hit?.();
      }
    }
    if ((m.t > 0.14 && !m.air) || m.t > m.leapT + 0.2) {
      m.air = false;
      m.vy = 0;
      m.state = 'land';
      m.t = 0;
      g.fx.dust(m.x, m.y, m.z, 6, 1.4, 0xb59a6a);
      if (!m.hitDone && strike(m, P, { dmg: def.dmg, reach: m.radius + 1.2, arc: Math.PI, knock: 6, col: COL })) m.hitDone = true;
      m.vx -= m.leapDir.x * 5.5;
      m.vz -= m.leapDir.z * 5.5;
    }
  } else if (st === 'land') {
    if (m.t > dur(m, st)) done();
  } else if (st === 'roar') {
    turn(m, toP, 3, dt);
    if (m.t > dur(m, st)) {
      m.state = 'chase';
      m.cd = 0.15;
      m.t = 0;
    }
  } else if (st === 'recover') {
    if (m.t > dur(m, st)) {
      m.state = 'chase';
      m.t = 0;
      m.cd = (0.45 + Math.random() * 0.5) / rage;
      m.kickNext = Math.random() < 0.5;
      if (packmates(m, 16).length) {
        m.circleT = 1.1 + Math.random() * 1.4;
        m.orbit = Math.random() < 0.5 ? -1 : 1;
      }
    }
  } else {
    done('chase');
  }
  return [mvx, mvz];
}

/* ------------------------------ animation ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  if (m.stun > 0 && WIND.has(m.state) && !m.puppet) {
    m.clearWarn?.();
    m.state = 'recover';
    m.t = 0;
    m.cd = 0.5;
  }
  const rootY = poseRaptor(m, dt, { t, hk, look: lookSm });
  if (m.state === 'windup') m.model.mat.emissive.setRGB(0.22 + Math.sin(t * 28) * 0.08, 0.03, 0.01);
  return { rootY };
}

/* -------------------------------- death -------------------------------- */
export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, side * Math.min(1.03, falling(u, 0.55).over) * 1.5);
  o.position.set(m.x, m.y + fallRaptor(m, dt, u, side) * bs, m.z);
  const k = dissolve(1.05, 0.5, [0x56653a, 0x927b4c, 0x6c1a1c, 0x9a9ca1], 4);
  o.scale.setScalar(bs * (1 - k * k));
}
