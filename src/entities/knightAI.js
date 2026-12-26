import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { monsterEvents } from './monsterDice.js';
import { DAWN_GUARDS } from '../data/throneLords.js';
import { FEL_BOLT } from '../data/orcWarband.js';
import { scatter, shock, spray } from './impactFx.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { poseMan } from './man.js';
import { strokesOf } from './serverAnim.js';

/**
 * The Holy Knight and the Demon Knight: brains and body language.
 *
 * Holy Knight (war hammer)
 *   Hammer Smash   raises the hammer and brings it down in front of him, a crushing ring of light
 *   Smite          marks a patch of ground; a pillar of holy light drops on it a beat later
 * Demon Knight (greatsword and shield)
 *   Hell Cleave    a wide sweep of the greatsword
 *   Shield Rush    lowers the shield and charges
 *   Hellfire Wave  drives the blade into the ground and sends a line of fire along it
 * Below half health each one is gripped by the eternal war and fights faster.
 *
 * The knights who guard the thrones (src/entities/throneAI.js) move and strike as these two do.
 */
const HOLY_ORDER = new Set(['holyknight', ...DAWN_GUARDS]);
const TAU = Math.PI * 2;
const HOLY_COL = 0x6fb8ff;
const DEMON_COL = 0xff3a1a;
const GOLD = [0xfff0b0, 0xffd27a, 0xffffff, 0x9fd0ff];
const HELL = [0xff3a1a, 0xff8a2a, 0xffd27a, 0x3a0a08];
const LEAVING = [0xf4fcff, 0x9ad8ff, 0xffe89a];

export const KNIGHT_BUSY = new Set(['wind', 'strike', 'dash', 'recover']);
export const knightHoldsWarn = (state) => state === 'wind' || state === 'dash';

const TIMES = {
  smash: { wind: 0.78, strike: 0.4, recover: 0.75 },
  smite: { wind: 1.0, strike: 0.35, recover: 0.7 },
  cleave: { wind: 0.62, strike: 0.34, recover: 0.6 },
  rush: { wind: 0.55, dash: 0.46, recover: 0.8 },
  hellfire: { wind: 0.9, strike: 0.36, recover: 0.75 },
  // The throne casters' bolt keeps the fel bolt's clock, which is World 1's.
  bolt: { wind: FEL_BOLT.windMs / 1000, strike: FEL_BOLT.releaseMs / 1000, recover: FEL_BOLT.restMs / 1000 },
};
export const knightRage = (m) => (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1.3 : 1);
export const knightDur = (m, state) => {
  const d = (TIMES[m.atk] || TIMES.smash)[state] || 0.5;
  return state === 'wind' && m.atk !== 'bolt' ? d / knightRage(m) : d;
};

function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
const turn = (m, to, rate, dt) => {
  m.yaw += clamp(angDiff(m.yaw, to), -rate * dt, rate * dt);
};

function begin(m, atk, P) {
  const g = m.game;
  m.atk = atk;
  m.state = 'wind';
  m.t = 0;
  m.hitDone = false;
  m.fireAcc = 0;
  if (atk === 'smash') {
    m.warn('circle', 3.5, 0, knightDur(m, 'wind') + 0.05);
    m.teleCenter = true;
    g.audio.tone(140, 0.6, 'triangle', 0.1, 120);
  } else if (atk === 'smite') {
    m.mark = { x: P.pos.x, z: P.pos.z };
    const gy = g.world.heightAt(m.mark.x, m.mark.z);
    m.teleSlot = g.fx.telegraph(m.mark.x, gy, m.mark.z, 0, 'circle', 2.5, 0, HOLY_COL, knightDur(m, 'wind') + 0.05);
    m.teleSlot.owner = m;
    m.teleKind = 'dive';
    g.audio.tone(520, 0.9, 'sine', 0.09, 300);
  } else if (atk === 'cleave') {
    m.warn('line', 3.6, 4.0, knightDur(m, 'wind'));
    g.audio.tone(90, 0.4, 'sawtooth', 0.1, -30);
  } else if (atk === 'rush') {
    m.warn('line', 2.3, 7.5, knightDur(m, 'wind'));
    g.audio.tone(110, 0.5, 'sawtooth', 0.1, 60);
  } else {
    m.warn('line', 2.3, 11.5, knightDur(m, 'wind'));
    g.audio.tone(70, 0.9, 'sawtooth', 0.1, 140);
  }
}

function pick(m, dist) {
  const r = Math.random();
  const holy = HOLY_ORDER.has(m.type);
  const warden = m.type === 'keepwarden';
  let a = null;
  if (warden) {
    if (dist < 4.4) a = r < 0.34 ? 'smash' : r < 0.62 ? 'cleave' : r < 0.82 ? 'rush' : 'hellfire';
    else if (dist < 12) a = r < 0.45 ? 'smite' : r < 0.8 ? 'hellfire' : 'rush';
  } else if (holy) {
    if (dist < 4.4) a = r < 0.62 ? 'smash' : 'smite';
    else if (dist < 12) a = r < 0.7 ? 'smite' : null;
  } else if (dist < 4.1) a = r < 0.55 ? 'cleave' : r < 0.78 ? 'rush' : 'hellfire';
  else if (dist < 11) a = r < 0.45 ? 'rush' : r < 0.9 ? 'hellfire' : null;
  if (a && a === m.lastAtk && Math.random() < 0.6) {
    if (warden) a = a === 'smite' ? 'hellfire' : a === 'hellfire' ? 'smash' : 'smite';
    else a = holy ? (a === 'smash' ? 'smite' : 'smash') : a === 'cleave' ? 'hellfire' : 'cleave';
  }
  return a;
}

const hurtNear = (m, P, x, z, r, dmg, knock, cols) => {
  if (P.dead) return false;
  if (Math.hypot(P.pos.x - x, P.pos.z - z) > r || P.pos.y > m.y + 3.2) return false;
  if (!P.hurt(dmg, m.x, m.z, knock)) return false;
  m.game.fx.burst(P.pos.x, P.pos.y + 1.1, P.pos.z, cols, 10, 3.4, 0.09, 0.4);
  return true;
};

function strikeFx(m, P) {
  const g = m.game;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  const dmg = m.def.dmg;
  if (m.atk === 'smash') {
    const ix = m.x + s * 2.4;
    const iz = m.z + c * 2.4;
    const gy = g.world.heightAt(ix, iz);
    shock(g, ix, gy, iz, 0xfff0d0, 3.6);
    spray(g, ix, gy + 0.25, iz, HOLY_COL, 26, 6.6, 0.12, 0.55);
    spray(g, ix, gy + 0.5, iz, 0xffd27a, 18, 4.4, 0.1, 0.45);
    scatter(g, ix, gy + 0.6, iz, GOLD, 24, 5, 0.14, 0.9, 7, 3);
    g.vfx.glow(ix, gy + 0.8, iz, HOLY_COL, 5.5, 0.4, { grow: 0.8 });
    g.shake(0.4);
    g.punch(0.3);
    g.audio.tone(55, 0.5, 'square', 0.18, -20);
    hurtNear(m, P, ix, iz, 3.5, dmg + 2, 11, GOLD);
  } else if (m.atk === 'smite') {
    const { x, z } = m.mark;
    const gy = g.world.heightAt(x, z);
    spray(g, x, gy + 0.2, z, HOLY_COL, 22, 5, 0.12, 0.5);
    g.vfx.glow(x, gy + 1.2, z, 0xffffff, 6, 0.4, { grow: 0.4 });
    for (let i = 0; i < 26; i++) g.fx.emit(x + (Math.random() - 0.5) * 1.8, gy + Math.random() * 0.8, z + (Math.random() - 0.5) * 1.8, 0, 6 + Math.random() * 6, 0, GOLD[i & 3], 0.16, 0.8, -2);
    shock(g, x, gy, z, 0xfff0d0, 2.6);
    g.shake(0.3);
    g.audio.tone(900, 0.5, 'sine', 0.12, -600);
    hurtNear(m, P, x, z, 2.5, dmg + 3, 7, GOLD);
  } else if (m.atk === 'cleave') {
    g.vfx.slashArc(m.x + s * 0.4, m.y + 1.6, m.z + c * 0.4, m.yaw, { radius: 3.6, thick: 1.7, sweep: 3.0, color: DEMON_COL, hot: 0xffd0a0, tilt: 0.3, life: 0.34, sweepT: 0.16, tail: 0.9 });
    scatter(g, m.x + s * 2.3, m.y + 1.0, m.z + c * 2.3, HELL, 14, 4, 0.1, 0.6, 3, 2);
    g.shake(0.2);
    g.audio.tone(170, 0.2, 'square', 0.12, -120);
    const dx = P.pos.x - m.x;
    const dz = P.pos.z - m.z;
    if (Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) < 1.25) hurtNear(m, P, m.x, m.z, 3.7, dmg + 1, 9, HELL);
  }
}

function fireLine(m, P, dt) {
  const g = m.game;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  m.fireAcc += dt;
  const u = clamp(m.t / 0.3, 0, 1);
  const reach = 1.5 + 10.5 * u;
  for (let i = 0; i < 6; i++) {
    const d = 1.4 + Math.random() * (reach - 1.4);
    const x = m.x + s * d + (Math.random() - 0.5) * 1.6;
    const z = m.z + c * d + (Math.random() - 0.5) * 1.6;
    g.fx.emit(x, g.world.heightAt(x, z) + 0.15, z, 0, 2.5 + Math.random() * 3.5, 0, HELL[(Math.random() * 3) | 0], 0.2, 0.55, -1);
  }
  if (!m.hitDone && u > 0.15) {
    const dx = P.pos.x - m.x;
    const dz = P.pos.z - m.z;
    const along = dx * s + dz * c;
    const perp = Math.abs(dx * c - dz * s);
    if (along > 0.5 && along < 1.5 + 10.5 * u && perp < 1.35 && P.pos.y < m.y + 2.4) {
      m.hitDone = true;
      P.hurt(m.def.dmg + 1, m.x, m.z, 7);
      scatter(g, P.pos.x, P.pos.y + 1, P.pos.z, HELL, 12, 3.6, 0.1, 0.5);
    }
  }
}

export function knightThink(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const holy = HOLY_ORDER.has(m.type);
  const rage = knightRage(m);
  const spd = m.def.speed * (rage > 1 ? 1.2 : 1);
  let mvx = 0;
  let mvz = 0;
  const st = m.state;
  const camp = Math.hypot(m.x - m.home.x, m.z - m.home.z);

  if (st === 'idle' || st === 'wander') {
    if (sees && camp < 46) {
      m.state = 'chase';
      m.cd = Math.min(m.cd, 0.9);
      g.hud.floatText(...g.screenOf(m.x, m.y + 3.6, m.z), holy ? 'For the Light!' : 'Burn it all!', 'crit');
      g.audio.tone(holy ? 330 : 80, 0.5, holy ? 'sine' : 'sawtooth', 0.1, holy ? 220 : -20);
    } else {
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 2.4 + Math.random() * 3;
        const a = Math.random() * TAU;
        const rr = 2 + Math.random() * 8;
        m.target = { x: m.home.x + Math.cos(a) * rr, z: m.home.z + Math.sin(a) * rr };
      }
      const tx = m.target.x - m.x;
      const tz = m.target.z - m.z;
      const td = Math.hypot(tx, tz);
      if (td > 0.8) {
        mvx = (tx / td) * 0.9;
        mvz = (tz / td) * 0.9;
        turn(m, Math.atan2(tx, tz), 2.6, dt);
      }
    }
  } else if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.5) m.state = 'idle';
    else if (camp > 60) {
      m.state = 'idle';
      m.target = { x: m.home.x, z: m.home.z };
    }
    turn(m, toP, 4.4, dt);
    if (dist > 2.3) {
      mvx = (dx / dist) * spd;
      mvz = (dz / dist) * spd;
    }
    if (m.cd <= 0) {
      const a = pick(m, dist);
      if (a) begin(m, a, P);
      else m.cd = 0.4;
    }
  } else if (st === 'wind') {
    const rate = m.atk === 'smite' ? 1.6 : m.atk === 'hellfire' ? 3.4 : 6;
    if (m.atk === 'smite' && m.t < 0.45) {
      m.mark.x += (P.pos.x - m.mark.x) * Math.min(1, dt * 5);
      m.mark.z += (P.pos.z - m.mark.z) * Math.min(1, dt * 5);
      const sl = m.teleSlot;
      if (sl && sl.owner === m && sl.active) sl.mesh.position.set(m.mark.x, g.world.heightAt(m.mark.x, m.mark.z) + 0.1, m.mark.z);
    }
    turn(m, toP, rate, dt);
    if (m.atk === 'smash' || m.atk === 'cleave') {
      if (dist > 2.6) {
        mvx = (dx / dist) * spd * 0.3;
        mvz = (dz / dist) * spd * 0.3;
      }
    }
    if (m.t > knightDur(m, 'wind')) {
      m.clearWarn();
      m.t = 0;
      m.hitDone = false;
      m.fireAcc = 0;
      if (m.atk === 'rush') {
        m.state = 'dash';
        g.audio.tone(70, 0.4, 'square', 0.12, 100);
      } else {
        m.state = 'strike';
        if (m.atk !== 'hellfire') strikeFx(m, P);
        else {
          spray(g, m.x + Math.sin(m.yaw) * 1.2, m.y + 0.3, m.z + Math.cos(m.yaw) * 1.2, DEMON_COL, 14, 3.4, 0.1, 0.4);
          g.shake(0.25);
          g.audio.tone(60, 0.5, 'square', 0.16, -10);
        }
      }
    }
  } else if (st === 'strike') {
    if (m.atk === 'hellfire') fireLine(m, P, dt);
    if (m.t > knightDur(m, 'strike')) {
      m.state = 'recover';
      m.t = 0;
    }
  } else if (st === 'dash') {
    const v = 13.5 * rage;
    mvx = Math.sin(m.yaw) * v;
    mvz = Math.cos(m.yaw) * v;
    if (Math.random() < dt * 40) g.fx.dust(m.x, m.y, m.z, 1, 1.4, 0x6a5a58);
    if (!m.hitDone && dist < m.radius + 1.35) {
      m.hitDone = true;
      if (!P.dead && P.hurt(m.def.dmg + 2, m.x, m.z, 13)) scatter(g, P.pos.x, P.pos.y + 1, P.pos.z, HELL, 12, 3.6, 0.1, 0.5);
      g.shake(0.3);
      spray(g, m.x + Math.sin(m.yaw) * 1.3, m.y + 0.5, m.z + Math.cos(m.yaw) * 1.3, DEMON_COL, 14, 3.4, 0.1, 0.4);
    }
    if (m.t > knightDur(m, 'dash') || m.hitDone) {
      m.state = 'recover';
      m.t = 0;
    }
  } else if (st === 'recover') {
    if (m.t > knightDur(m, 'recover') / (rage > 1 ? 1.25 : 1)) {
      m.state = 'chase';
      m.cd = (holy ? 1.1 : 0.9) + Math.random() * 0.8 - (rage > 1 ? 0.3 : 0);
    }
  }
  return [mvx, mvz];
}

/* ---------------------------------------------------------------- */
/* Poses                                                             */
/* ---------------------------------------------------------------- */
/** Smoke off the shoulders of the dark ones, and motes of light round the bright; the Keep Warden has each on its own side. */
function aura(m, holy) {
  const both = m.type === 'keepwarden';
  for (const { R } of monsterEvents(m, 'smoke', both ? 6 : 9, !holy)) {
    const g = m.game;
    const a = m.yaw + (R() < 0.5 || both ? 1.6 : -1.6);
    g.fx.emit(m.x + Math.sin(a) * 0.75, m.y + 2.4 + R() * 0.6, m.z + Math.cos(a) * 0.75, 0, 0.9 + R() * 0.7, 0, [0x3a3a42, 0x55555e, 0x2a2a30][(R() * 3) | 0], 0.2, 1.6, -0.3);
  }
  for (const { R } of monsterEvents(m, 'motes', both ? 3.5 : 5, holy || both)) {
    const g = m.game;
    const a = both ? m.yaw - R() * Math.PI : R() * TAU;
    g.fx.emit(m.x + Math.cos(a) * 0.9, m.y + 0.6 + R() * 2.2, m.z + Math.sin(a) * 0.9, 0, 0.6, 0, [0xfff0b0, 0x9fd0ff][(R() * 2) | 0], 0.09, 1.1, -0.2);
  }
}

const HEAD_V = new THREE.Vector3();
const IN_BLOW = new Set(['wind', 'strike', 'dash', 'recover']);
/**
 * They go on planted feet, each by the stances and strokes of his own file (src/entities/demonKnight.js and the like). World 1 has one
 * plain attack for them, and dice every screen shares say which of their strokes it is this time.
 */
export function animateKnight(m, dt, { t, hk, lookSm }) {
  const st = m.state === 'dead' ? 'idle' : m.state;
  const K = m.model.kind;
  const told = worldBlow(m);
  const local = st === 'recover' ? knightDur(m, m.atk === 'rush' ? 'dash' : 'strike') + m.t : m.t;
  const wind = told ? told.wind : knightDur(m, 'wind');
  const s = told ? blowTime(m) : st === 'wind' ? Math.min(-1e-4, m.t - wind) : local;
  const blow = told ? K.plain[strokeOf(m, strokesOf(m.type))] : m.atk || K.plain[0];
  poseMan(m, dt, { t, hk, look: lookSm, s: IN_BLOW.has(st) ? s : null, wind, blow });
  aura(m, HOLY_ORDER.has(m.type));
  // Sparks run off the length of the blade as a blow gathers, and stream from it as it falls.
  const up = !IN_BLOW.has(st) ? 0 : s < 0 ? 1 + s / wind : 1 - clamp(s / 0.4, 0, 1);
  const p = m.model.parts;
  if (up > 0 && p.sword) {
    m.obj.updateWorldMatrix(true, true);
    const from = K.gathers?.(m, blow) || [[p.sword, m.model.edge, HOLY_ORDER.has(m.type) ? -1 : 1]];
    for (const { R } of monsterEvents(m, 'gather', 46)) {
      if (R() >= up) continue;
      const [thing, [lo, hi], fire] = from[(R() * from.length) | 0];
      const cols = fire > 0 ? HELL : GOLD;
      const at = thing.localToWorld(HEAD_V.set((R() - 0.5) * 0.1, lo + R() * (hi - lo), (R() - 0.5) * 0.2));
      m.game.fx.emit(at.x, at.y, at.z, (R() - 0.5) * 0.9, 1.1 + R(), (R() - 0.5) * 0.9, cols[(R() * cols.length) | 0], 0.08, 0.5, -1.2);
    }
  }
  return { rootY: 0, rootX: 0, level: true };
}

/**
 * Struck down: the Demon Knight's suit comes apart, and he is gone in ash and embers, as the two halves of the Keep Warden are; the Holy Knight falls whole, and goes
 * in motes of light.
 */
export function deadKnight(m, dt, { u, side, bs, dissolve }) {
  const { game: g, obj: o } = m;
  const fl = (m.deadFlags ||= {});
  const [sy, cy] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  o.scale.setScalar(bs);
  const K = m.model.kind;
  const onHit = ({ o: b }, v) => {
    if (v > 1.4) g.fx.dust(m.x + (b.position.x * cy + b.position.z * sy) * bs, m.y, m.z + (b.position.z * cy - b.position.x * sy) * bs, 2, 0.8, HOLY_ORDER.has(m.type) ? 0xb8b0a0 : 0x4a4040);
  };
  if (!K.apart) {
    K.die(m, dt, u, side, onHit);
    const holy = HOLY_ORDER.has(m.type);
    const cols = holy ? LEAVING : HELL;
    // The light, or the fire, goes up out of him as he kneels.
    for (const { R } of monsterEvents(m, 'leaving', 70, u > 0.2 && u < 1.5)) g.fx.emit(m.x + (R() - 0.5) * 1.1, m.y + 0.6 + R() * 1.6, m.z + (R() - 0.5) * 1.1, (R() - 0.5) * 0.4, 2 + R() * 2.6, (R() - 0.5) * 0.4, cols[(R() * 3) | 0], 0.12, 1.1, -1);
    for (const [at, size] of [[0.4, 0.2], [1.85, 0.3]]) {
      if (u < at || fl[at]) continue;
      fl[at] = true;
      g.fx.shockwave(m.x, m.y, m.z, holy ? 0xb8b0a0 : 0x6a5a58, 2);
      g.shake(size);
    }
    const gone = dissolve(2.7, 0.8, holy ? [0xffffff, 0xffe89a, 0x9ad8ff, 0xf5f6f8] : [0xff3a1a, 0xff8a2a, 0x3a0a08, 0x1a1214], 5);
    if (gone > 0) o.scale.setScalar(bs * Math.max(0.001, 1 - gone * gone));
    return;
  }
  const F = K.apart(m, dt, u, side, onHit);
  const both = m.type === 'keepwarden';
  // It burns out of him upward as he kneels: out of the Keep Warden, fire from the one side and light from the other.
  for (const { R } of monsterEvents(m, 'burning', 90, u > 0.15 && u < 1.15)) {
    const [a, b] = [(R() - 0.5) * 0.9, (R() - 0.5) * 0.9];
    const cols = both && a < 0 ? LEAVING : HELL;
    g.fx.emit(m.x + a * cy + b * sy, m.y + 1 + R() * 1.6, m.z + b * cy - a * sy, (R() - 0.5) * 0.8, 2.2 + R() * 2.4, (R() - 0.5) * 0.8, cols[(R() * 3) | 0], 0.16, 0.7, -1.2);
  }
  if (!fl.land && u > 0.42) {
    fl.land = true;
    g.fx.shockwave(m.x, m.y, m.z, 0x6a5a58, 2);
    g.shake(0.25);
  }
  if (!fl.burst && u > 1) {
    fl.burst = true;
    g.fx.ring(m.x, m.y + 1.4, m.z, DEMON_COL, 22, 5, 0.12, 0.5);
    scatter(g, m.x, m.y + 1.6, m.z, HELL, both ? 12 : 22, 4, 0.13, 0.9, 6, 3);
    if (both) scatter(g, m.x, m.y + 1.6, m.z, LEAVING, 12, 4, 0.13, 0.9, 6, 3);
    g.shake(0.4);
    g.punch(0.3);
  }
  const k2 = dissolve(2.5, 0.8, both ? [0x3a3a42, 0xff5a1a, 0xffffff, 0x9ad8ff] : [0x3a3a42, 0x1a1214, 0xff5a1a, 0xff8a2a], 5);
  for (const b of F.all) if (b.free) b.o.scale.setScalar(Math.max(0.001, 1 - k2 * k2));
}
