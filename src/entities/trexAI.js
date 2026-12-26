import { clamp } from '../engine/voxel.js';
import { TAU, angDiff, turn, lunge, ease3 } from './beastMove.js';
import { falling } from './beastMoves.js';
import { scatter, shock, spray } from './impactFx.js';
import { fallTrex, poseTrex } from './trex.js';

/**
 * Tyrant Rex: a level 200 apex predator.
 *
 * He walks a patrol from the Lagoon, through the Sunken jungle, down to Pirate
 * Shore and back, and anything that crosses his path is prey: the hunter, a
 * raptor, a tiger, a pirate on the docks. His moves:
 *
 *   Roar       on first sight, and when he enrages: the ground shakes
 *   Chomp      head drawn back, jaws flung wide, then a lunging bite that kills
 *              smaller monsters outright
 *   Stomp      rears onto one leg and drives it down: a shockwave ring
 *   Tail Sweep coils his hips, then spins the tail through everything behind
 *              and beside him
 *   Charge     lowers his head and thunders forward, trampling what's in front
 *
 * Kills he makes on other monsters give the hunter nothing (see onMonsterKilled).
 */
const COL = [0x56702e, 0x8a2a24, 0xc8b07e];
const WIND = new Set(['bitewind', 'stompwind', 'tailwind', 'chargewind']);
const BUSY = new Set([...WIND, 'bite', 'stomp', 'tail', 'charge', 'roar']);

export const FX = {
  spark: [0xfff2c0, 0xffb347, 0xffffff],
  burst: [0x56702e, 0x8a2a24, 0xc8b07e, 0xffffff],
  death: [0x56702e, 0x3d5222, 0x8a2a24, 0xc8b07e],
  tele: 0xd8401c,
  accel: 6,
  accelFn: (m) => (m.state === 'charge' ? 14 : m.state === 'roam' ? 4 : 7),
  knock: 9,
  stun: 0.04,
  plateY: 6.2,
  deathDur: 2.6,
  heavy: true,
  rage: true,
  rageText: 'Apex Fury!',
  slowmo: true,
  noLift: true,
};

export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

const rageOf = (m) => (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1.3 : 1);
const DUR = { bitewind: 0.62, bite: 0.42, stompwind: 0.85, stomp: 0.6, tailwind: 0.7, tail: 0.55, chargewind: 0.75, charge: 1.15, roar: 1.6, recover: 0.6 };
const dur = (m, s) => (WIND.has(s) ? DUR[s] / rageOf(m) : DUR[s]);

const BITE_REACH = 7.2;
const STOMP_R = 8.5;
const TAIL_R = 9.5;
const PREY_RANGE = 26;

/* ------------------------------------------------------------------ */
/* patrol route: The Lagoon -> Sunken -> Pirate Shore and back          */
/* ------------------------------------------------------------------ */

const ROUTE_KINDS = ['lagoon', 'sunken', 'pirateshore'];

function landSpot(w, x, z) {
  for (let r = 0; r < 60; r += 4)
    for (let a = 0; a < TAU; a += 0.5) {
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (!w.playable(px, pz) || w.isWater(px, pz)) continue;
      const hh = w.heightAt(px, pz);
      if (hh < 1 || hh > 7) continue;
      return { x: px, z: pz };
    }
  return null;
}

/** Waypoints down the strip of jungle tiles, two per tile, north to south. */
export function trexRoute(world) {
  const lands = world.jungle?.lands || [];
  const pts = [];
  for (const kind of ROUTE_KINDS) {
    const land = lands.find((l) => l.kind === kind);
    if (!land) continue;
    for (const f of [0.3, 0.72]) {
      const p = landSpot(world, land.x0 + 72, land.z0 + 144 * f);
      if (p) pts.push(p);
    }
  }
  return pts;
}

/* ------------------------------------------------------------------ */
/* prey                                                                */
/* ------------------------------------------------------------------ */

/** The closest living thing he can eat: the hunter, or any other monster. */
function choosePrey(m, c) {
  const { g, P, dist, sees } = c;
  let best = !P.dead && sees && dist < m.def.aggro ? { kind: 'player', d: dist } : null;
  for (const o of g.monsters) {
    if (o === m || o.dead || o.puppet || o.serverAuthoritative || o.type === m.type) continue;
    const d = Math.hypot(o.x - m.x, o.z - m.z);
    if (d > PREY_RANGE) continue;
    // He would rather finish the hunter, but anything close is fair game.
    const score = d + (best?.kind === 'player' ? 6 : 0);
    if (!best || score < best.d) best = { kind: 'mob', mob: o, d: score };
  }
  return best;
}

function preyPos(m, P) {
  if (m.prey?.kind === 'mob' && m.prey.mob && !m.prey.mob.dead) return { x: m.prey.mob.x, z: m.prey.mob.z, y: m.prey.mob.y, r: m.prey.mob.radius };
  return { x: P.pos.x, z: P.pos.z, y: P.pos.y, r: 0.4 };
}

/** Damage another monster. Kills credited to the rex give the hunter no loot. */
function maul(m, o, dmg, knock) {
  if (!o || o.dead || o.puppet || o.serverAuthoritative) return;
  const dx = o.x - m.x;
  const dz = o.z - m.z;
  const d = Math.hypot(dx, dz) || 1;
  o.slainBy = m.type;
  o.takeHit(dmg, dx / d, dz / d, knock, false);
  if (!o.dead) delete o.slainBy;
}

/** Hit everything in a circle (or an arc) around a point: hunter and monsters alike. */
function smash(m, c, x, z, r, dmg, knock, arc = Math.PI, yaw = m.yaw) {
  const { g, P } = c;
  let hit = false;
  const inArc = (tx, tz) => {
    const dd = Math.hypot(tx - x, tz - z);
    if (dd > r) return false;
    return arc >= Math.PI || Math.abs(angDiff(yaw, Math.atan2(tx - x, tz - z))) < arc;
  };
  if (!P.dead && inArc(P.pos.x, P.pos.z) && P.pos.y < g.world.heightAt(P.pos.x, P.pos.z) + 1.6) {
    if (P.hurt(dmg, m.x, m.z, knock)) {
      scatter(g, P.pos.x, P.pos.y + 1, P.pos.z, COL, 10, 3.6, 0.1, 0.45);
      hit = true;
    }
  }
  for (const o of g.monsters) {
    if (o === m || o.dead || o.type === m.type) continue;
    if (inArc(o.x, o.z)) maul(m, o, dmg * 4, knock);
  }
  return hit;
}

function roar(m, g) {
  m.state = 'roar';
  m.t = 0;
  g.audio.tone(55, 1.3, 'sawtooth', 0.2, -25);
  g.audio.tone(110, 0.9, 'square', 0.07, -50);
  g.shake(0.5);
  shock(g, m.x, m.y, m.z, 0xd9c9a0, 4.5);
  spray(g, m.x, m.y + 0.5, m.z, 0xd8401c, 22, 7, 0.12, 0.6);
}

function begin(m, atk, tgt) {
  const g = m.game;
  m.t = 0;
  m.hitDone = false;
  m.atk = atk;
  if (atk === 'bite') {
    m.state = 'bitewind';
    m.warn('line', 3.6, BITE_REACH, dur(m, 'bitewind'));
    g.audio.tone(90, 0.5, 'sawtooth', 0.1, 60);
  } else if (atk === 'stomp') {
    m.state = 'stompwind';
    m.warn('circle', STOMP_R, 0, dur(m, 'stompwind'), true);
    g.audio.tone(70, 0.6, 'sawtooth', 0.1, -20);
  } else if (atk === 'tail') {
    m.state = 'tailwind';
    m.warn('circle', TAIL_R, 0, dur(m, 'tailwind'), true);
    g.audio.tone(130, 0.5, 'triangle', 0.08, -60);
  } else {
    m.state = 'chargewind';
    m.chargeL = clamp(Math.hypot(tgt.x - m.x, tgt.z - m.z) + 3, 10, 24);
    m.warn('line', 4.4, m.chargeL, dur(m, 'chargewind'));
    g.audio.tone(60, 0.7, 'sawtooth', 0.12, 40);
  }
}

function pickAttack(m, d, behind) {
  const r = Math.random();
  if (behind && d < TAIL_R) return 'tail';
  if (d < BITE_REACH) return r < 0.55 ? 'bite' : r < 0.85 ? 'stomp' : 'tail';
  if (d < 12) return r < 0.5 ? 'stomp' : 'charge';
  if (d < 26) return r < 0.7 ? 'charge' : null;
  return null;
}

/* ------------------------------------------------------------------ */
/* brain                                                               */
/* ------------------------------------------------------------------ */

export function think(m, dt, c) {
  const { g, P } = c;
  const rage = rageOf(m);
  let mvx = 0;
  let mvz = 0;
  if (!m.route) {
    m.route = trexRoute(g.world);
    m.wp = 0;
    m.wpDir = 1;
    if (!m.state || m.state === 'idle') m.state = 'roam';
  }
  m.preyT = (m.preyT || 0) - dt;
  if (m.preyT <= 0) {
    m.preyT = 0.5;
    const pick = choosePrey(m, c);
    if (pick && !BUSY.has(m.state) && m.state !== 'recover') {
      if (!m.prey && pick.kind === 'player' && !m.roared) {
        m.roared = true;
        m.prey = pick;
        roar(m, g);
        return [0, 0];
      }
      m.prey = pick;
      if (m.state === 'roam' || m.state === 'idle' || m.state === 'wander') m.state = 'chase';
    } else if (!pick && m.state === 'chase') {
      m.prey = null;
      m.state = 'roam';
    }
  }
  if (m.prey?.kind === 'mob' && m.prey.mob?.dead) {
    m.prey = null;
    if (!BUSY.has(m.state)) m.state = 'roam';
  }
  const tgt = preyPos(m, P);
  const tdx = tgt.x - m.x;
  const tdz = tgt.z - m.z;
  const td = Math.hypot(tdx, tdz) || 1;
  const toT = Math.atan2(tdx, tdz);
  const st = m.state;

  if (st === 'roam' || st === 'idle' || st === 'wander') {
    m.state = 'roam';
    const wp = m.route[m.wp];
    if (wp) {
      const wx = wp.x - m.x;
      const wz = wp.z - m.z;
      const wd = Math.hypot(wx, wz);
      m.wpT = (m.wpT || 0) + dt;
      if (wd < 6 || m.wpT > 30) {
        // Reached it, or water and cliffs kept him from it: on to the next one.
        m.wpT = 0;
        if (m.wp + m.wpDir < 0 || m.wp + m.wpDir >= m.route.length) m.wpDir *= -1;
        m.wp += m.wpDir;
      } else {
        turn(m, Math.atan2(wx, wz), 1.1, dt);
        const sp = m.def.speed * 0.5;
        mvx = Math.sin(m.yaw) * sp;
        mvz = Math.cos(m.yaw) * sp;
      }
    }
  } else if (st === 'chase') {
    turn(m, toT, 2.2 * rage, dt);
    const face = Math.abs(angDiff(m.yaw, toT));
    if (td > BITE_REACH * 0.8 && face < 0.9) {
      const sp = m.def.speed * (m.prey?.kind === 'mob' ? 1.05 : 0.9) * rage;
      mvx = Math.sin(m.yaw) * sp;
      mvz = Math.cos(m.yaw) * sp;
    }
    if (m.cd <= 0) {
      const atk = pickAttack(m, td - (tgt.r || 0), face > 2.2);
      if (atk) begin(m, atk, tgt);
      else m.cd = 0.3;
    }
  } else if (st === 'roar') {
    turn(m, toT, 1.4, dt);
    if (m.t > 0.35 && m.t < 1.1 && Math.random() < dt * 10) g.shake(0.12);
    if (m.t > dur(m, 'roar')) {
      m.state = 'chase';
      m.cd = 0.4;
    }
  } else if (st === 'bitewind') {
    turn(m, toT, 3.4 * rage, dt);
    if (m.t > dur(m, st)) {
      m.clearWarn();
      m.state = 'bite';
      m.t = 0;
      lunge(m, 9, td - 2);
      g.audio.tone(160, 0.18, 'square', 0.12, -120);
    }
  } else if (st === 'bite') {
    if (!m.hitDone && m.t > 0.1) {
      m.hitDone = true;
      const jx = m.x + Math.sin(m.yaw) * BITE_REACH * 0.6;
      const jz = m.z + Math.cos(m.yaw) * BITE_REACH * 0.6;
      smash(m, c, m.x, m.z, BITE_REACH, m.def.dmg + 6, 12, 0.6);
      if (m.prey?.kind === 'mob') maul(m, m.prey.mob, m.def.dmg * 12, 6);
      scatter(g, jx, m.y + 3.4, jz, [0xf0e6cc, 0xa04a50, 0xffffff], 14, 4, 0.12, 0.45);
      g.shake(0.3);
      g.punch(0.25);
    }
    if (m.t > dur(m, st)) done(m, 0.55);
  } else if (st === 'stompwind') {
    turn(m, toT, 1.2, dt);
    if (m.t > dur(m, st)) {
      m.clearWarn();
      m.state = 'stomp';
      m.t = 0;
    }
  } else if (st === 'stomp') {
    if (!m.hitDone && m.t > 0.12) {
      m.hitDone = true;
      const fx = m.x + Math.sin(m.yaw) * 2.4;
      const fz = m.z + Math.cos(m.yaw) * 2.4;
      smash(m, c, fx, fz, STOMP_R, m.def.dmg + 2, 16);
      shock(g, fx, m.y, fz, 0xd9c9a0, STOMP_R * 0.6);
      spray(g, fx, m.y + 0.3, fz, 0xb39a68, 26, STOMP_R, 0.14, 0.6);
      g.fx.dust(fx, m.y, fz, 18, 4.5);
      g.vfx.scorch(fx, fz, 3.2, 0x2a1e10, 0.4, 4);
      g.shake(0.6);
      g.punch(0.35);
      g.audio.tone(50, 0.5, 'square', 0.16, -30);
    }
    if (m.t > dur(m, st)) done(m, 0.75);
  } else if (st === 'tailwind') {
    if (m.t > dur(m, st)) {
      m.clearWarn();
      m.state = 'tail';
      m.t = 0;
      m.spinFrom = m.yaw;
    }
  } else if (st === 'tail') {
    // The whole body spins so the tail sweeps a full circle.
    m.yaw = m.spinFrom + ease3(clamp(m.t / dur(m, 'tail'), 0, 1)) * TAU;
    if (!m.hitDone && m.t > 0.18) {
      m.hitDone = true;
      smash(m, c, m.x, m.z, TAIL_R, m.def.dmg + 3, 18);
      g.vfx.slashArc(m.x, m.y + 2.2, m.z, m.yaw, { radius: TAIL_R, thick: 2.6, sweep: TAU - 0.2, color: 0xb39a68, hot: 0xfff2c0, life: 0.4, sweepT: 0.3, tail: 0.9 });
      g.fx.dust(m.x, m.y, m.z, 14, 5);
      g.shake(0.35);
    }
    if (m.t > dur(m, st)) done(m, 0.7);
  } else if (st === 'chargewind') {
    turn(m, toT, 2 * rage, dt);
    if (m.t > dur(m, st)) {
      m.clearWarn();
      m.state = 'charge';
      m.t = 0;
      m.trampled = new Set();
      g.audio.tone(45, 1, 'sawtooth', 0.14, 30);
    }
  } else if (st === 'charge') {
    const sp = m.def.speed * 3.4 * rage;
    mvx = Math.sin(m.yaw) * sp;
    mvz = Math.cos(m.yaw) * sp;
    // Trample: anything under his feet or jaws as he passes.
    const hx = m.x + Math.sin(m.yaw) * 3;
    const hz = m.z + Math.cos(m.yaw) * 3;
    if (!m.trampled.has('P') && !P.dead && Math.hypot(P.pos.x - hx, P.pos.z - hz) < 4.2) {
      m.trampled.add('P');
      if (P.hurt(m.def.dmg + 4, m.x, m.z, 20)) scatter(g, P.pos.x, P.pos.y + 1, P.pos.z, COL, 12, 4, 0.1, 0.5);
    }
    for (const o of g.monsters) {
      if (o === m || o.dead || o.type === m.type || m.trampled.has(o)) continue;
      if (Math.hypot(o.x - hx, o.z - hz) < 4.2 + (o.radius || 0)) {
        m.trampled.add(o);
        maul(m, o, m.def.dmg * 8, 14);
      }
    }
    if (Math.random() < dt * 14) g.fx.dust(m.x, m.y, m.z, 2, 2.6);
    if (m.t > dur(m, st) || !g.world.playable(m.x + Math.sin(m.yaw) * 6, m.z + Math.cos(m.yaw) * 6)) {
      g.shake(0.25);
      done(m, 0.9);
    }
  } else if (st === 'recover') {
    if (m.t > dur(m, 'recover')) m.state = m.prey ? 'chase' : 'roam';
  }
  return [mvx, mvz];
}

function done(m, cd) {
  m.state = 'recover';
  m.t = 0;
  m.cd = cd / rageOf(m);
}

/* ------------------------------------------------------------------ */
/* body                                                                */
/* ------------------------------------------------------------------ */

export function animate(m, dt, { t, hk, lookSm }) {
  const spin = poseTrex(m, dt, { t, hk, look: lookSm });
  // Rage: the amber eye blazes.
  m.model.mat.emissive.setRGB(m.enraged ? 0.08 : 0, 0, 0);
  return { rootY: 0, rootX: 0, spin };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  const over = falling(u, 0.95).over;
  o.rotation.set(0, m.yaw, side * Math.min(1.02, over) * 1.5);
  o.position.set(m.x, m.y + fallTrex(m, dt, u, side) * bs, m.z);
  if (!m.fellFx && u > 0.9) {
    m.fellFx = true;
    m.game.shake(0.6);
    m.game.fx.dust(m.x, m.y, m.z, 24, 6);
  }
  const k = dissolve(1.8, 0.6, [0x56702e, 0xc8b07e, 0x8a2a24], 6);
  o.scale.setScalar(bs * (1 - k * k));
}
