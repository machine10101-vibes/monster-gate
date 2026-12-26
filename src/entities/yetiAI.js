import { clamp } from '../engine/voxel.js';
import { iceBurst } from '../systems/skillfx.js';
import { scatter, shock, spray } from './impactFx.js';

/**
 * Ravenous Snow Yeti: its brain (how it moves is src/entities/snowYeti.js, and the King src/entities/yetiKing.js).
 *
 * Attacks, in the order a hunter meets them:
 *   Claw Rake     a two-hit slashing combo (three hits, ending in a double-fist smash, when frenzied)
 *   Frost Breath  a cone of icy shards that chills and slows
 *   Glacier Leap  a crouch, a huge jump on top of the hunter, and ice spikes erupting around the landing
 *   Boulder Hurl  rips a boulder of ice from the ground and lobs it (three at once when frenzied)
 * Below half health the yeti roars, speeds up and drops its guard between attacks.
 */
const TAU = Math.PI * 2;
const COL = 0x7fd0ff;
const ICE = [0xbfeaff, 0x7fd0ff, 0xffffff, 0xe6f9ff];

export const YETI_WIND = new Set(['rakewind', 'breathwind', 'slamwind', 'hurlwind']);
export const YETI_BUSY = new Set([...YETI_WIND, 'rake1', 'rake2', 'rake3', 'breath', 'leap', 'land', 'hurl', 'roar', 'recover']);
const HOLD_WARN = new Set([...YETI_WIND, 'leap']);
export const yetiHoldsWarn = (state) => HOLD_WARN.has(state);

const BASE = { rakewind: 0.62, rake1: 0.3, rake2: 0.36, rake3: 0.8, breathwind: 0.85, breath: 1.3, slamwind: 0.72, land: 0.55, hurlwind: 0.95, hurl: 0.5, roar: 1.0, recover: 0.6 };

export function yetiRage(m) {
  return m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1.28 : 1;
}
/** Windups tighten when the yeti is frenzied; the strikes themselves keep their pace. */
export function yetiDur(m, state) {
  const d = BASE[state] || 0.5;
  return YETI_WIND.has(state) ? d / yetiRage(m) : d;
}

function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
const turn = (m, to, rate, dt) => {
  m.yaw += clamp(angDiff(m.yaw, to), -rate * dt, rate * dt);
};
const lunge = (m, v) => {
  m.vx += Math.sin(m.yaw) * v;
  m.vz += Math.cos(m.yaw) * v;
};

function clawHit(m, P, dmg, reach, arc, knock, fromX = m.x, fromZ = m.z) {
  if (P.dead) return false;
  const dx = P.pos.x - fromX;
  const dz = P.pos.z - fromZ;
  const d = Math.hypot(dx, dz);
  if (d > reach || P.pos.y > m.y + 3.2) return false;
  if (arc < Math.PI && Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) > arc) return false;
  const g = m.game;
  if (!P.hurt(dmg, m.x, m.z, knock)) return false;
  scatter(g, P.pos.x, P.pos.y + 1.1, P.pos.z, [0xe6f9ff, 0x9fdcff, 0xffffff], 10, 3.4, 0.09, 0.4);
  P.chill?.(1.4);
  return true;
}

function slash(m, tilt, o = {}) {
  const g = m.game;
  g.vfx.slashArc(m.x + Math.sin(m.yaw) * 1.0, m.y + 4.2, m.z + Math.cos(m.yaw) * 1.0, m.yaw, {
    radius: 6.2,
    thick: 3.0,
    sweep: 2.5,
    color: 0x8fd4ff,
    hot: 0xffffff,
    tilt,
    life: 0.3,
    sweepT: 0.15,
    forward: 0,
    ...o,
  });
}

function begin(m, atk, P, dist) {
  const g = m.game;
  m.atk = atk;
  m.lastAtk = atk;
  m.t = 0;
  m.hitDone = false;
  m.fireAcc = 0;
  if (atk === 'rake') {
    m.state = 'rakewind';
    m.warn('line', 6.8, 4.3, yetiDur(m, 'rakewind'));
    g.audio.tone(80, 0.3, 'sawtooth', 0.09, -30);
  } else if (atk === 'breath') {
    m.state = 'breathwind';
    m.warn('line', 10.8, 9.5, yetiDur(m, 'breathwind'));
    g.audio.tone(200, 0.7, 'sine', 0.09, 160);
  } else if (atk === 'slam') {
    m.state = 'slamwind';
    const d = Math.min(14, dist);
    const a = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);
    const tx = m.x + Math.sin(a) * d;
    const tz = m.z + Math.cos(a) * d;
    m.dive = { x: tx, z: tz };
    const gy = g.world.heightAt(tx, tz);
    m.teleSlot = g.fx.telegraph(tx, gy, tz, 0, 'circle', 8.0, 0, COL, yetiDur(m, 'slamwind') + 0.55);
    m.teleSlot.owner = m;
    m.teleKind = 'dive';
    g.audio.tone(110, 0.6, 'sawtooth', 0.09, -50);
  } else {
    m.state = 'hurlwind';
    g.audio.tone(140, 0.9, 'triangle', 0.1, 120);
  }
}

/** Distance bands are measured from the 2x body, so they scale with the yeti's size. */
const BAND = 2;
function pickAttack(m, dist, rage) {
  const r = Math.random();
  const last = m.lastAtk;
  const d = dist / BAND;
  let pick = null;
  if (d < 4.2) pick = r < 0.55 ? 'rake' : r < 0.78 ? 'slam' : 'breath';
  else if (d < 8) pick = r < 0.34 ? 'slam' : r < 0.68 ? 'breath' : 'hurl';
  else if (d < 17) pick = r < 0.55 ? 'hurl' : r < 0.8 && d < 10.5 ? 'breath' : null;
  if (pick && pick === last && pick !== 'rake' && Math.random() < 0.7) pick = d < 6 ? 'rake' : 'hurl';
  if (pick === 'rake' && d > 4.4) pick = 'slam';
  return pick;
}

function launchBoulders(m, P) {
  const g = m.game;
  const n = yetiRage(m) > 1 ? 3 : 1;
  const a = Math.atan2(P.pos.x - m.x, P.pos.z - m.z);
  const dist = Math.hypot(P.pos.x - m.x, P.pos.z - m.z);
  const T = clamp(dist / 11, 0.85, 1.35);
  const my = m.y + 8.0;
  const mx = m.x + Math.sin(a) * 1.8;
  const mz = m.z + Math.cos(a) * 1.8;
  const lead = 0.45;
  const pvx = P.vel?.x || 0;
  const pvz = P.vel?.z || 0;
  for (let i = 0; i < n; i++) {
    const off = i === 0 ? 0 : (i === 1 ? -1 : 1) * 7.2;
    const tx = P.pos.x + pvx * lead + Math.cos(a) * off;
    const tz = P.pos.z + pvz * lead - Math.sin(a) * off;
    const gy = g.world.heightAt(tx, tz);
    const G = 16;
    const vy = (gy + 0.1 - my + 0.5 * G * T * T) / T;
    g.spawnProjectile({ owner: 'enemy', kind: 'iceboulder', x: mx, y: my, z: mz, vx: (tx - mx) / T, vz: (tz - mz) / T, vy, gravity: G, dmg: m.def.dmg, life: T + 1, r: 0.8 });
    const slot = g.fx.telegraph(tx, gy, tz, 0, 'circle', 5.0, 0, COL, T);
    m.strikes.push({ kind: 'boulder', x: tx, z: tz, gy, t: 0, dur: T, slot, r: 5.0 });
  }
  scatter(g, mx, my, mz, [0xe6f9ff, 0x7fd0ff, 0xffffff], 14, 3.4, 0.1, 0.5);
  g.audio.tone(90, 0.3, 'square', 0.13, -40);
  m.kick = 1;
}

function groundSpikes(m, cx, cz, rings) {
  const g = m.game;
  const a0 = Math.random() * TAU;
  let k = 0;
  for (const [n, rad] of rings) {
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU + k * 0.4;
      const sx = cx + Math.cos(a) * rad;
      const sz = cz + Math.sin(a) * rad;
      if (!g.world.playable(sx, sz)) continue;
      const gy = g.world.heightAt(sx, sz);
      const dur = 0.7 + k * 0.1 + i * 0.03;
      const slot = g.fx.telegraph(sx, gy, sz, 0, 'circle', 3.0, 0, COL, dur);
      m.strikes.push({ kind: 'spike', x: sx, z: sz, gy, t: 0, dur, slot, r: 3.0 });
    }
    k++;
  }
}

export function tickYetiStrikes(m, dt, P) {
  if (!m.strikes.length) return;
  const g = m.game;
  for (let i = m.strikes.length - 1; i >= 0; i--) {
    const s = m.strikes[i];
    s.t += dt;
    if (s.kind === 'boulder') {
      if (Math.random() < dt * 14) g.fx.emit(s.x + (Math.random() - 0.5) * s.r, s.gy + 0.2, s.z + (Math.random() - 0.5) * s.r, 0, 1.2, 0, ICE[Math.floor(Math.random() * 4)], 0.1, 0.5, -0.5);
    } else if (Math.random() < dt * 24) {
      g.fx.emit(s.x + (Math.random() - 0.5) * 1.4, s.gy + 0.1, s.z + (Math.random() - 0.5) * 1.4, 0, 1.6 + Math.random(), 0, ICE[Math.floor(Math.random() * 4)], 0.08, 0.4, 0);
    }
    if (s.t < s.dur) continue;
    m.strikes.splice(i, 1);
    if (s.kind === 'boulder') {
      iceBurst(g, s.x, s.gy + 0.7, s.z, 2.4);
      shock(g, s.x, s.gy, s.z, 0xcdeeff, 2.4);
      spray(g, s.x, s.gy + 0.2, s.z, 0x7fd0ff, 18, 5, 0.1, 0.5);
      scatter(g, s.x, s.gy + 0.5, s.z, ICE, 16, 4.4, 0.12, 0.7);
      g.shake(0.18);
      g.audio.tone(110, 0.25, 'square', 0.1, -50);
    } else {
      shock(g, s.x, s.gy, s.z, 0xcdeeff, 1.6);
      scatter(g, s.x, s.gy + 0.4, s.z, ICE, 14, 3.2, 0.12, 0.7, 5, 6.5);
      for (let k = 0; k < 7; k++) {
        const a = Math.random() * TAU;
        const r = Math.random() * 0.8;
        g.fx.emit(s.x + Math.cos(a) * r, s.gy + 0.3, s.z + Math.sin(a) * r, Math.cos(a) * 0.6, 5 + Math.random() * 4, Math.sin(a) * 0.6, ICE[k % 4], 0.2, 0.5, 14);
      }
      g.vfx.glow(s.x, s.gy + 0.9, s.z, COL, 3, 0.3, { grow: 0.7, gain: 0.8 });
      g.shake(0.1);
      g.audio.tone(320, 0.14, 'triangle', 0.08, -160);
    }
    if (!P.dead && Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < s.r + 0.2 && P.pos.y < s.gy + 1.6) {
      const dmg = s.kind === 'boulder' ? m.def.dmg + 1 : m.def.dmg;
      if (P.hurt(dmg, s.x, s.z, s.kind === 'boulder' ? 8 : 6)) {
        scatter(g, P.pos.x, P.pos.y + 1, P.pos.z, ICE, 8, 3, 0.09, 0.35);
        P.chill?.(s.kind === 'boulder' ? 2.4 : 1.8);
      }
    }
  }
}

function mouth(m) {
  return [m.x + Math.sin(m.yaw) * 3.0, m.y + 6.2, m.z + Math.cos(m.yaw) * 3.0];
}

function breathe(m, dt, P) {
  const g = m.game;
  m.fireAcc = (m.fireAcc || 0) + dt;
  const [mx, my, mz] = mouth(m);
  const dist = Math.hypot(P.pos.x - m.x, P.pos.z - m.z);
  const n = yetiRage(m) > 1 ? 3 : 2;
  while (m.fireAcc >= 0.085) {
    m.fireAcc -= 0.085;
    for (let i = 0; i < n; i++) {
      const sp = (Math.random() - 0.5) * 0.62;
      const sped = 11 + Math.random() * 3;
      const vy = clamp((P.pos.y + 1.0 - my) / Math.max(0.5, dist / sped), -7, 1.5) + (Math.random() - 0.5) * 1.5;
      g.spawnProjectile({ owner: 'enemy', kind: 'icebreath', x: mx, y: my, z: mz, vx: Math.sin(m.yaw + sp) * sped, vz: Math.cos(m.yaw + sp) * sped, vy, dmg: Math.max(2, m.def.dmg - 1), life: 0.62, r: 0.8 });
    }
  }
  for (let i = 0; i < 6; i++) {
    const sp = (Math.random() - 0.5) * 0.7;
    const sped = 5 + Math.random() * 7;
    g.fx.emit(mx, my, mz, Math.sin(m.yaw + sp) * sped, -1.5 + Math.random() * 1.4, Math.cos(m.yaw + sp) * sped, ICE[Math.floor(Math.random() * 4)], 0.12 + Math.random() * 0.1, 0.5, 0.5);
  }
  g.vfx.glowNow(mx, my, mz, 0xaee4ff, 1.2 + Math.random() * 0.4, 0.8);
}

/** Runs the brain for one frame; returns the walking velocity wanted. */
export function yetiThink(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const rage = yetiRage(m);
  const spd = m.def.speed * rage;
  let mvx = 0;
  let mvz = 0;
  const homeD = Math.hypot(m.x - m.home.x, m.z - m.home.z);
  const leashed = homeD > 38;
  tickYetiStrikes(m, dt, P);
  const st = m.state;
  const done = (to = 'recover') => {
    m.state = to;
    m.t = 0;
  };

  if (st === 'idle' || st === 'wander') {
    if (sees && !leashed) {
      m.state = 'roar';
      m.t = 0;
      m.roarBlast = false;
      m.cd = 0.5;
    } else {
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 2.5 + Math.random() * 3;
        const a = Math.random() * TAU;
        const rr = Math.random() * 9;
        m.target = { x: m.home.x + Math.cos(a) * rr, z: m.home.z + Math.sin(a) * rr };
      }
      const tx = m.target.x - m.x;
      const tz = m.target.z - m.z;
      const td = Math.hypot(tx, tz);
      if (td > 0.8) {
        mvx = (tx / td) * (leashed ? 2.2 : 1.1);
        mvz = (tz / td) * (leashed ? 2.2 : 1.1);
        turn(m, Math.atan2(tx, tz), 2.2, dt);
      }
    }
  } else if (st === 'chase') {
    if ((!sees && dist > m.def.aggro * 1.5) || leashed) {
      m.state = 'idle';
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 4;
    }
    turn(m, toP, 5 * rage, dt);
    if (dist > 2.6 * BAND) {
      mvx = (dx / dist) * spd;
      mvz = (dz / dist) * spd;
    }
    if (m.cd <= 0 && sees) {
      const atk = pickAttack(m, dist, rage);
      if (atk) begin(m, atk, P, dist);
      else m.cd = 0.35;
    }
  } else if (st === 'rakewind') {
    turn(m, toP, 6.5 * rage, dt);
    if (m.t > yetiDur(m, st)) {
      m.clearWarn();
      m.state = 'rake1';
      m.t = 0;
      m.hitDone = false;
      lunge(m, 11);
      m.kick = 1;
      g.audio.tone(70, 0.18, 'square', 0.12, -20);
    }
  } else if (st === 'rake1') {
    if (!m.hitDone && m.t > 0.07) {
      m.hitDone = true;
      slash(m, -0.75);
      clawHit(m, P, m.def.dmg, m.radius + 2.5, 1.05, 7);
      g.shake(0.12);
    }
    if (m.t > yetiDur(m, st)) {
      m.state = 'rake2';
      m.t = 0;
      m.hitDone = false;
      turn(m, toP, 2, 1);
      lunge(m, 9);
    }
  } else if (st === 'rake2') {
    turn(m, toP, 4, dt);
    if (!m.hitDone && m.t > 0.15) {
      m.hitDone = true;
      slash(m, 0.75, { sweep: -2.5 });
      clawHit(m, P, m.def.dmg, m.radius + 2.5, 1.05, 8);
      g.shake(0.14);
      g.audio.tone(70, 0.16, 'square', 0.12, -20);
    }
    if (m.t > yetiDur(m, st)) {
      if (rage > 1 && dist < 6.5 * BAND) {
        m.state = 'rake3';
        m.t = 0;
        m.hitDone = false;
        turn(m, toP, 2, 1);
        m.warn('circle', 2.7, 0, 0.5);
        m.teleKind = 'dive';
        g.audio.tone(60, 0.4, 'sawtooth', 0.1, -20);
      } else done();
    }
  } else if (st === 'rake3') {
    if (m.t < 0.4) turn(m, toP, 3, dt);
    if (m.teleSlot && m.teleKind === 'dive') {
      const tx = m.x + Math.sin(m.yaw) * 2.6;
      const tz = m.z + Math.cos(m.yaw) * 2.6;
      m.teleSlot.mesh.position.set(tx, g.world.heightAt(tx, tz) + 0.1, tz);
    }
    if (!m.hitDone && m.t > 0.42) {
      m.hitDone = true;
      m.clearWarn();
      lunge(m, 8);
      const tx = m.x + Math.sin(m.yaw) * 2.6;
      const tz = m.z + Math.cos(m.yaw) * 2.6;
      const gy = g.world.heightAt(tx, tz);
      slash(m, Math.PI / 2, { radius: 3.4, thick: 1.8, sweep: 2.8 });
      shock(g, tx, gy, tz, 0xcdeeff, 3.2);
      spray(g, tx, gy + 0.2, tz, COL, 20, 5.5, 0.11, 0.5);
      scatter(g, tx, gy + 0.5, tz, ICE, 18, 4.6, 0.13, 0.8, 8, 4);
      g.vfx.glow(tx, gy + 0.8, tz, COL, 4, 0.3, { grow: 0.7 });
      g.shake(0.4);
      g.punch(0.2);
      g.audio.tone(55, 0.35, 'square', 0.16, -25);
      clawHit(m, P, m.def.dmg + 2, 2.8, Math.PI, 10, tx, tz);
    }
    if (m.t > yetiDur(m, st)) done();
  } else if (st === 'breathwind') {
    turn(m, toP, 4.5, dt);
    if (m.t > yetiDur(m, st)) {
      m.clearWarn();
      m.state = 'breath';
      m.t = 0;
      m.fireAcc = 0.085;
      g.audio.tone(160, 1.2, 'sawtooth', 0.08, 90);
    }
  } else if (st === 'breath') {
    turn(m, toP, 1.15 * rage, dt);
    breathe(m, dt, P);
    if (dist > 4 * BAND) {
      mvx = (dx / dist) * spd * 0.28;
      mvz = (dz / dist) * spd * 0.28;
    }
    if (m.t > yetiDur(m, st)) done();
  } else if (st === 'slamwind') {
    turn(m, Math.atan2(m.dive.x - m.x, m.dive.z - m.z), 6, dt);
    if (m.t > yetiDur(m, st)) {
      const d = Math.hypot(m.dive.x - m.x, m.dive.z - m.z);
      m.state = 'leap';
      m.t = 0;
      m.leapT = clamp(d / 11, 0.55, 0.9);
      m.leapFrom = { x: m.x, z: m.z };
      m.vy = 11 * m.leapT;
      m.air = true;
      g.fx.dust(m.x, m.y, m.z, 8, 1.8, 0xe8f2fa);
      spray(g, m.x, m.y + 0.2, m.z, COL, 14, 4, 0.1, 0.4);
      g.audio.tone(130, 0.5, 'sawtooth', 0.12, 200);
      g.shake(0.12);
    }
  } else if (st === 'leap') {
    const u = clamp(m.t / m.leapT, 0, 1);
    const tx = m.leapFrom.x + (m.dive.x - m.leapFrom.x) * u;
    const tz = m.leapFrom.z + (m.dive.z - m.leapFrom.z) * u;
    m.moveBy(tx - m.x, tz - m.z);
    turn(m, Math.atan2(m.dive.x - m.x, m.dive.z - m.z), 8, dt);
    if (Math.random() < dt * 40) g.fx.emit(m.x + (Math.random() - 0.5), m.y + 0.6, m.z + (Math.random() - 0.5), 0, -0.4, 0, ICE[Math.floor(Math.random() * 4)], 0.12, 0.5, 0);
    if ((m.t > 0.2 && !m.air) || m.t > m.leapT + 0.2) {
      m.clearWarn();
      m.air = false;
      m.vy = 0;
      m.y = Math.max(g.world.heightAt(m.x, m.z), m.y - 0);
      m.state = 'land';
      m.t = 0;
      shock(g, m.x, m.y, m.z, 0xcdeeff, 4.2);
      spray(g, m.x, m.y + 0.25, m.z, COL, 28, 7, 0.12, 0.6);
      scatter(g, m.x, m.y + 0.5, m.z, ICE, 22, 5.5, 0.14, 0.9, 8, 4);
      g.vfx.glow(m.x, m.y + 0.8, m.z, COL, 5.5, 0.35, { grow: 0.8 });
      g.shake(0.55);
      g.punch(0.35);
      g.audio.tone(50, 0.5, 'square', 0.18, -20);
      clawHit(m, P, m.def.dmg + 2, 4.0, Math.PI, 11);
      groundSpikes(m, m.x, m.z, rage > 1 ? [[6, 4.8], [9, 7.6]] : [[6, 5.2]]);
    }
  } else if (st === 'land') {
    if (m.t > yetiDur(m, st)) {
      if (rage > 1 && dist < 5.5 * BAND) {
        m.cd = 0;
        done('chase');
      } else done();
    }
  } else if (st === 'hurlwind') {
    turn(m, toP, 5, dt);
    const w = clamp(m.t / yetiDur(m, st), 0, 1);
    const hx = m.x + Math.sin(m.yaw) * 0.5;
    const hz = m.z + Math.cos(m.yaw) * 0.5;
    g.vfx.glowNow(hx, m.y + 4.5, hz, 0xaee4ff, 0.6 + w * 1.9, 0.9);
    if (Math.random() < dt * 50 * (0.3 + w)) {
      const a = Math.random() * TAU;
      g.fx.emit(hx + Math.cos(a) * 1.6, m.y + 4.5 + Math.sin(a) * 1.2, hz + Math.sin(a) * 0.6, -Math.cos(a) * 2.6, -Math.sin(a) * 2.2, 0, ICE[Math.floor(Math.random() * 4)], 0.1, 0.5, 0);
    }
    if (m.t > yetiDur(m, st)) {
      m.state = 'hurl';
      m.t = 0;
      launchBoulders(m, P);
    }
  } else if (st === 'hurl') {
    turn(m, toP, 4, dt);
    if (m.t > yetiDur(m, st)) done();
  } else if (st === 'roar') {
    const dur = yetiDur(m, st);
    turn(m, toP, 3, dt);
    if (!m.roarBlast && m.t > 0.25) {
      m.roarBlast = true;
      spray(g, m.x, m.y + 1.4, m.z, COL, 24, 6, 0.12, 0.6);
      shock(g, m.x, m.y, m.z, 0xcdeeff, 3.6);
      g.vfx.glow(m.x, m.y + 3.2, m.z, 0xbfeaff, 4, 0.4, { grow: 0.8 });
      g.shake(0.4);
      g.audio.tone(70, 0.9, 'sawtooth', 0.2, -25);
      if (m.enraged && !P.dead && dist < 6 * BAND) {
        if (P.hurt(Math.max(2, m.def.dmg - 2), m.x, m.z, 10)) P.chill?.(2);
      }
    }
    if (Math.random() < dt * 40) {
      const [mx, my, mz] = mouth(m);
      g.fx.emit(mx, my, mz, Math.sin(m.yaw) * 4 + (Math.random() - 0.5) * 3, Math.random() * 1.5, Math.cos(m.yaw) * 4 + (Math.random() - 0.5) * 3, ICE[Math.floor(Math.random() * 4)], 0.12, 0.6, 0.5);
    }
    if (m.t > dur) {
      m.state = 'chase';
      m.cd = 0.15;
      m.t = 0;
    }
  } else if (st === 'recover') {
    if (m.t > yetiDur(m, st)) {
      m.state = 'chase';
      m.t = 0;
      m.cd = (0.65 + Math.random() * 0.8) / rage;
    }
  }
  return [mvx, mvz];
}
