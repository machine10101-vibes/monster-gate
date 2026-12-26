import { clamp } from '../engine/voxel.js';
import { TAU, turn, lunge, strike, packmates, angDiff, ease3 } from './beastMove.js';

/**
 * Timberfang Wolf: a pack hunter of the Northern Forest.
 *
 *   Howl     the first wolf to see a hunter throws its head back and howls; every wolf of the pack
 *            within earshot comes running
 *   Circle   the pack rings the hunter, each wolf working round to its own place on the ring:
 *            behind and beside the hunter first, so a hunter who stops turning gets flanked
 *   Snap     a quick bite up close
 *   Lunge    a coiled dart from a few lengths out that ends in a bite, then the wolf falls back
 *            out to the ring (hit and run)
 * Wolves take turns: while one is darting in, the rest hold the ring (two at once when enraged).
 * A bite from behind or beside the hunter lands harder ("Flanked"). Below half health a wolf
 * howls again and winds up faster.
 */
const COL = [0x8c8780, 0x34322f, 0xe8dfcf];
const WIND = new Set(['snapwind', 'lungewind']);
const BUSY = new Set(['snap', 'lunge', 'howl', 'roar']);
const ATTACKING = new Set(['snapwind', 'lungewind', 'snap', 'lunge']);
const DUR = { howl: 1.05, roar: 0.9, snapwind: 0.3, snap: 0.22, lungewind: 0.44, lunge: 0.36, retreat: 0.6, recover: 0.3 };

/** Model scale of a wolf; a pack's alpha stands a head taller. */
export const WOLF_SCALE = 0.85;
export const ALPHA_SCALE = 1.14;
/** Packs alive in the Northern Forest at once, and wolves per pack. */
export const WOLF_PACKS = 4;
export const WOLF_PACK_SIZE = [3, 4];

/** How far a wolf strays from its den before it gives up and goes home. */
export const WOLF_LEASH = 42;
/** Earshot of a howl: pack-mates this close join the hunt. */
export const HOWL_RANGE = 30;
/** Bite from more than this angle off the hunter's facing counts as a flank. */
export const FLANK_ANGLE = 1.75;

export const FX = {
  spark: [0xfff2d8, 0xd8cfc0, 0xffffff],
  burst: [0x8c8780, 0x34322f, 0xe8dfcf],
  death: [0x8c8780, 0x34322f, 0xe8dfcf, 0xa8875e],
  tele: 0xe9a21a,
  accel: 12,
  accelFn: (m) => (m.state === 'circle' ? 14 : m.state === 'retreat' ? 15 : m.state === 'recover' ? 14 : 10),
  knock: 2.6,
  stun: 0.2,
  plateY: 1.7,
  deathDur: 1.5,
  heavy: true,
  rage: true,
  rageText: 'Pack Fury!',
  noLift: true,
};

export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

const rageOf = (m) => (m.enraged || (m.puppet && m.hp < m.maxHp * 0.5) ? 1.25 : 1);
const dur = (m, s) => (WIND.has(s) ? DUR[s] / rageOf(m) : DUR[s]);

/**
 * The place on the ring a wolf works toward. Wolves are ordered by their fixed phase so each keeps
 * the same place; the places fan out from directly behind the hunter round both flanks.
 * Returns an angle in the same convention as yaw (forward = sin, cos).
 */
export function ringAngle(hunterYaw, index, count) {
  const n = Math.max(1, count);
  if (n === 1) return hunterYaw + Math.PI;
  const spread = Math.min(TAU * 0.7, n * 1.1);
  return hunterYaw + Math.PI + (index - (n - 1) / 2) * (spread / (n - 1));
}

/** True when a bite from (wx, wz) reaches the hunter from beside or behind. */
export function isFlank(hunterYaw, px, pz, wx, wz) {
  if (typeof hunterYaw !== 'number') return false;
  return Math.abs(angDiff(hunterYaw, Math.atan2(wx - px, wz - pz))) > FLANK_ANGLE;
}

/** How many wolves of one pack may be darting in at the same time. */
export const strikersAllowed = (enraged) => (enraged ? 2 : 1);

function begin(m, kind, dist) {
  const g = m.game;
  m.t = 0;
  m.hitDone = false;
  if (kind === 'lunge') {
    m.state = 'lungewind';
    m.leapL = clamp(dist + 0.4, 3.6, 7.4);
    m.warn('line', 1.4, m.leapL, dur(m, 'lungewind'));
    g.audio.tone(170, 0.34, 'sawtooth', 0.06, -60);
  } else {
    m.state = 'snapwind';
    m.warn('line', 1.3, 2.5, dur(m, 'snapwind'));
    g.audio.tone(210, 0.18, 'sawtooth', 0.05, -90);
  }
}

function bite(m, P, extra, reach, arc, knock) {
  const g = m.game;
  const flank = isFlank(P.yaw, P.pos.x, P.pos.z, m.x, m.z);
  const hit = strike(m, P, { dmg: m.def.dmg + extra + (flank ? 1 : 0), reach, arc, knock, col: COL });
  if (hit) {
    g.audio.hit?.();
    if (flank) g.hud.floatText(...g.screenOf(P.pos.x, P.pos.y + 1.6, P.pos.z), 'Flanked', 'gold');
  }
  return hit;
}

function howl(m, g, kind = 'howl') {
  m.clearWarn?.();
  m.state = kind;
  m.t = 0;
  // A rising, wavering howl.
  g.audio.tone(330, 0.55, 'sine', 0.07, 220);
  g.audio.tone(520, 0.5, 'triangle', 0.035, -120);
  for (const o of packmates(m, HOWL_RANGE)) {
    o.alert = Math.max(o.alert || 0, 8);
    if (o.state === 'idle' || o.state === 'wander') {
      o.state = 'circle';
      o.t = 0;
      o.cd = Math.max(o.cd, 0.6 + Math.random() * 0.8);
    }
  }
}

export function think(m, dt, c) {
  const { g, P, dx, dz, dist, sees, toP } = c;
  const rage = rageOf(m);
  const def = m.def;
  let mvx = 0;
  let mvz = 0;
  const homeD = Math.hypot(m.x - m.home.x, m.z - m.home.z);
  const leashed = homeD > WOLF_LEASH;
  m.alert = Math.max(0, (m.alert || 0) - dt);
  if (m.ringR === undefined) {
    // A giant wolf circles wider, so its bulk stays out of the hunter's face between bites.
    m.ringR = 4.6 + Math.random() * 1.6 + Math.max(0, m.radius - 0.75) * 2;
    m.waitT = 0;
  }
  if (m.state === 'chase') {
    m.state = 'circle';
    m.t = 0;
  }
  const st = m.state;
  const done = (to = 'recover') => {
    m.state = to;
    m.t = 0;
  };

  if (m.enraged && !m.roared && !WIND.has(st) && !BUSY.has(st)) {
    m.roared = true;
    howl(m, g, 'roar');
    m.cd = 0.3;
    return [0, 0];
  }

  if (st === 'idle' || st === 'wander') {
    const mates = packmates(m, HOWL_RANGE);
    if (sees && !leashed) {
      // The first to see the hunter howls the pack in; if the pack is already up, just join.
      const packUp = mates.some((o) => o.state === 'howl' || o.alert > 0 || o.state === 'circle' || ATTACKING.has(o.state));
      if (packUp || mates.length === 0) {
        done('circle');
        m.cd = 0.5 + Math.random() * 0.6;
      } else howl(m, g);
      return [0, 0];
    }
    // Packs travel together: the wolf with the lowest phase leads, the others trail it.
    const lead = mates.reduce((a, o) => (o.phase < a.phase ? o : a), m);
    m.wanderT -= dt;
    if (lead === m) {
      if (m.wanderT <= 0 || !m.target) {
        m.wanderT = 3 + Math.random() * 4;
        if (Math.random() < 0.3) m.target = { x: m.x, z: m.z };
        else {
          const a = Math.random() * TAU;
          const rr = 4 + Math.random() * 12;
          m.target = { x: m.home.x + Math.cos(a) * rr, z: m.home.z + Math.sin(a) * rr };
        }
      }
    } else {
      const a = m.phase * 2.4;
      const lt = lead.target || lead;
      m.target = { x: lt.x + Math.cos(a) * 3.2, z: lt.z + Math.sin(a) * 3.2 };
    }
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    const td = Math.hypot(tx, tz);
    if (td > 0.9) {
      const sp = leashed ? 3.4 : lead === m ? 1.5 : clamp(td * 0.6, 1.2, 3.6);
      mvx = (tx / td) * sp;
      mvz = (tz / td) * sp;
      turn(m, Math.atan2(tx, tz), 3.2, dt);
      if (st !== 'wander') done('wander');
    } else if (st !== 'idle') done('idle');
    return [mvx, mvz];
  }

  if (st === 'howl' || st === 'roar') {
    turn(m, toP, 2, dt);
    if (m.t > dur(m, st)) {
      done('circle');
      m.cd = Math.max(m.cd, 0.4);
    }
    return [0, 0];
  }

  if (st === 'circle') {
    if ((!sees && dist > def.aggro * 1.6 && m.alert <= 0) || leashed) {
      m.state = 'wander';
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 4;
      return [0, 0];
    }
    const spd = def.speed * rage;
    const mates = packmates(m, 24);
    const striking = mates.filter((o) => ATTACKING.has(o.state)).length;
    const all = [m, ...mates].sort((a, b) => a.phase - b.phase);
    const hy = typeof P.yaw === 'number' ? P.yaw : toP + Math.PI;
    const ang = ringAngle(hy, all.indexOf(m), all.length);
    const sx = P.pos.x + Math.sin(ang) * m.ringR;
    const sz = P.pos.z + Math.cos(ang) * m.ringR;
    let gx = sx - m.x;
    let gz = sz - m.z;
    const gd = Math.hypot(gx, gz);
    // Do not cut straight through the hunter to reach the far side: bend round at ring distance.
    const fx = dx / Math.max(dist, 0.01);
    const fz = dz / Math.max(dist, 0.01);
    if (dist < m.ringR + 1.5 && gd > 2) {
      const side = gx * -fz + gz * fx >= 0 ? 1 : -1;
      const radial = clamp((dist - m.ringR) * 0.8, -1, 1);
      gx = fx * radial + -fz * side;
      gz = fz * radial + fx * side;
    }
    const gl = Math.hypot(gx, gz) || 1;
    // Keep off pack-mates.
    let px = 0;
    let pz = 0;
    for (const o of mates) {
      const ox = m.x - o.x;
      const oz = m.z - o.z;
      const od = Math.hypot(ox, oz);
      if (od < 2.6 && od > 0.01) {
        px += (ox / od) * (2.6 - od) / 2.6;
        pz += (oz / od) * (2.6 - od) / 2.6;
      }
    }
    const pace = gd > 1.2 ? spd * (gd > 6 ? 0.95 : 0.7) : spd * 0.18;
    mvx = (gx / gl) * pace + px * spd * 0.7;
    mvz = (gz / gl) * pace + pz * spd * 0.7;
    turn(m, toP, 8, dt);
    m.waitT += dt;
    if (Math.random() < dt * 0.25) g.audio.tone(95, 0.25, 'sawtooth', 0.02, -10); // a low growl now and then
    const inPlace = gd < 2.4 || mates.length === 0 || m.waitT > 2.6;
    const mayStrike = sees && m.cd <= 0 && striking < strikersAllowed(m.enraged) && inPlace;
    if (mayStrike) {
      m.waitT = 0;
      if (dist < Math.max(2.6, m.radius + 1.9)) begin(m, 'snap', dist);
      else if (dist < 8 && dist > 3) begin(m, 'lunge', dist);
      else m.cd = 0.2;
    }
    return [mvx, mvz];
  }

  if (st === 'snapwind') {
    turn(m, toP, 9 * rage, dt);
    if (m.t > dur(m, st)) {
      m.clearWarn();
      done('snap');
      lunge(m, 6, dist - m.radius * 0.8);
      m.kick = 1;
      g.audio.tone(180, 0.1, 'square', 0.09, -60);
    }
    return [0, 0];
  }

  if (st === 'snap') {
    if (!m.hitDone && m.t > 0.06) {
      m.hitDone = true;
      bite(m, P, 0, m.radius + 1.7, 0.95, 4);
    }
    if (m.t > dur(m, st)) {
      done('retreat');
      m.retreatSide = Math.random() < 0.5 ? -1 : 1;
    }
    return [0, 0];
  }

  if (st === 'lungewind') {
    const d = dur(m, st);
    if (m.t < d - 0.1) turn(m, toP, 8 * rage, dt);
    if (m.t > d) {
      m.clearWarn();
      done('lunge');
      m.lungeFrom = { x: m.x, z: m.z };
      m.lungeDir = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
      g.fx.dust?.(m.x, m.y, m.z, 5, 1.3, 0x8a7a5a);
      g.audio.tone(150, 0.3, 'sawtooth', 0.08, 120);
    }
    return [0, 0];
  }

  if (st === 'lunge') {
    const L = m.leapL || 5;
    const u = clamp(m.t / DUR.lunge, 0, 1);
    const k = ease3(u);
    m.moveBy(m.lungeFrom.x + m.lungeDir.x * L * k - m.x, m.lungeFrom.z + m.lungeDir.z * L * k - m.z);
    if (!m.hitDone && Math.hypot(P.pos.x - m.x, P.pos.z - m.z) < m.radius + 1.2) {
      m.hitDone = true;
      bite(m, P, 1, m.radius + 1.6, 1.1, 6);
    }
    if (m.t > DUR.lunge) {
      done('retreat');
      m.retreatSide = Math.random() < 0.5 ? -1 : 1;
    }
    return [0, 0];
  }

  if (st === 'retreat') {
    // Hit and run: fall back out past the ring at an angle, still facing the hunter.
    turn(m, toP, 6, dt);
    const fx = dx / Math.max(dist, 0.01);
    const fz = dz / Math.max(dist, 0.01);
    const side = m.retreatSide || 1;
    const sp = def.speed * 1.05;
    if (dist < m.ringR + 2) {
      mvx = (-fx * 0.85 - fz * side * 0.5) * sp;
      mvz = (-fz * 0.85 + fx * side * 0.5) * sp;
    }
    if (m.t > DUR.retreat) {
      done('circle');
      m.cd = (1.3 + Math.random() * 1.1) / rage;
    }
    return [mvx, mvz];
  }

  if (st === 'recover') {
    if (m.t > DUR.recover) {
      done('circle');
      m.cd = Math.max(m.cd, (0.6 + Math.random() * 0.6) / rage);
    }
    return [0, 0];
  }

  done('circle');
  return [0, 0];
}
