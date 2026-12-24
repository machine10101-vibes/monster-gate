import { clamp } from '../engine/voxel.js';
import { WOLF_CHAINS, WOLF_UNIT } from './wolfModel.js';
import { TAU, turn, lunge, tween, stateClock, chainEnd, strike, packmates, angDiff, ease3 } from './beastMove.js';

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

/* ------------------------------ animation ------------------------------ */
const FRONT_CROUCH = [0.7, -1.3, 0.85];
const HIND_CROUCH = [-0.55, 0.95, -0.6];
const FRONT_STRETCH = [-1.1, 0.15, -0.3];
const HIND_STRETCH = [1.0, 0.05, 0.3];
const WALK_OFF = [0.25, 0.75, 0, 0.5];
const TROT_OFF = [0, 0.5, 0.5, 0];
/** Rotary gallop: the two fronts land close together, then the two hinds. */
const GALLOP_OFF = [0.0, 0.12, 0.55, 0.67];

function interrupt(m) {
  m.clearWarn?.();
  m.state = 'recover';
  m.t = 0;
  m.cd = 0.6;
}

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const sc = stateClock(m, dt);
  const t = ctx.t;
  const spd = ctx.spd;
  const kf = 1 - Math.exp(-15 * dt);
  const ka = 1 - Math.exp(-28 * dt);

  if (m.stun > 0 && WIND.has(st) && !m.puppet) interrupt(m);

  let crouch = 0;
  let stretch = 0;
  let neckX = 0;
  let headX = 0;
  let jaw = 0.06;
  let tailLow = 0.55; // a relaxed wolf carries its tail hanging
  let tailSway = 0.12;
  let tailWag = 0;
  let ears = 0;
  let gaitAmp = 0.5;
  let stride = 1.0;
  let rise = 0;
  let sit = 0;

  if (st === 'circle') {
    crouch = 0.32;
    neckX = 0.42;
    headX = -0.2;
    jaw = 0.18 + Math.max(0, Math.sin(t * 3.1 + m.phase)) * 0.12; // snarl
    tailLow = 0.1; // tail out straight: a wolf on the hunt
    tailSway = 0.06;
    ears = 0.45;
    gaitAmp = 0.5;
    stride = 0.85;
  } else if (st === 'howl' || st === 'roar') {
    const u = clamp(sc / DUR[st], 0, 1);
    const env = Math.sin(clamp(u * 1.1, 0, 1) * Math.PI);
    // A standing howl: forelegs braced, haunches dropped a little, muzzle thrown up at the sky.
    sit = 0.25 * env;
    neckX = -0.85 * env;
    headX = -0.6 * env;
    jaw = 0.12 + 0.42 * env * (0.85 + Math.sin(sc * 18) * 0.15);
    tailLow = 0.4;
    ears = 0.1;
    gaitAmp = 0;
  } else if (st === 'snapwind') {
    const w = clamp(sc / dur(m, st), 0, 1);
    crouch = 0.5 + w * 0.42;
    neckX = 0.55 - w * 0.5;
    headX = -0.3 - w * 0.16 + Math.sin(sc * 47) * 0.02;
    jaw = 0.3 + w * 0.7;
    tailLow = 0.05;
    ears = 1;
    gaitAmp = 0;
  } else if (st === 'snap') {
    const u = clamp(sc / DUR.snap, 0, 1);
    const hold = 1 - clamp((sc - 0.24) / 0.2, 0, 1);
    crouch = 0.16;
    stretch = 0.42 * hold;
    // The whole neck goes out after the bite, and it shakes what it has.
    neckX = -0.05 + 0.34 * hold;
    headX = 0.16 * hold + (sc > 0.11 ? Math.sin(sc * 52) * 0.09 * hold : 0);
    jaw = 1.0 * (1 - clamp((u - 0.28) * 4.5, 0, 1)) + 0.05;
    tailLow = 0.05;
    ears = 1;
    rise = 0.2;
    gaitAmp = 0;
  } else if (st === 'lungewind') {
    const w = clamp(sc / dur(m, st), 0, 1);
    crouch = 0.8 + w * 0.2;
    neckX = 0.6;
    headX = -0.35;
    jaw = 0.4;
    tailLow = -0.05;
    tailWag = 0.5;
    ears = 1;
    gaitAmp = 0;
  } else if (st === 'lunge') {
    const u = clamp(sc / DUR.lunge, 0, 1);
    stretch = clamp(Math.sin(u * Math.PI) * 1.1, 0, 1);
    neckX = -0.1;
    headX = 0.05;
    jaw = m.hitDone || (m.serverAuthoritative && sc > 0.23) ? 0.1 : 0.95;
    tailLow = -0.15;
    tailSway = 0.02;
    ears = 1;
    gaitAmp = 0;
  } else if (st === 'retreat') {
    crouch = 0.2;
    neckX = 0.25;
    jaw = 0.2;
    tailLow = 0.3;
    ears = 0.7;
    gaitAmp = 0.62;
    stride = 1.25;
  } else if (st === 'recover') {
    crouch = 0.3;
    neckX = 0.2;
    tailLow = 0.3;
    ears = 0.5;
  } else {
    // Idle or travelling: head carried level with the back, ears up, sniffing now and then.
    const sniff = Math.max(0, Math.sin(t * 0.6 + m.phase)) > 0.94 ? 1 : 0;
    neckX = 0.18 + sniff * 0.5;
    headX = sniff * 0.25;
    jaw = 0.05;
    ears = Math.max(0, Math.sin(t * 0.5 + 1)) > 0.97 ? 0.3 : 0;
    gaitAmp = 0.55;
    stride = 1.1;
  }
  if (ctx.hk > 0) {
    jaw += ctx.hk * 0.35;
    ears = 1;
  }

  const gaitK = clamp(spd / 1.2, 0, 1);
  const run = clamp((spd - 2.2) / 1.4, 0, 1);
  const gallop = clamp((spd - 4.2) / 1.2, 0, 1);
  m.gaitC = (m.gaitC || 0) + dt * TAU * (spd / (stride * (1 + gallop * 0.5)));
  const cyc = m.gaitC;
  const A = gaitAmp * gaitK * (1 + gallop * 0.25);
  const F = 0.95 + run * 0.35;

  const dys = [0, 0, 0, 0];
  p.legs.forEach((leg, i) => {
    const front = leg.front;
    const offW = WALK_OFF[i] * (1 - run) + TROT_OFF[i] * run;
    const off = (offW * (1 - gallop) + GALLOP_OFF[i] * gallop) * TAU;
    const ph = cyc + off;
    const base = front ? FRONT_CROUCH : HIND_CROUCH;
    const str = front ? FRONT_STRETCH : HIND_STRETCH;
    const th1 = A * Math.sin(ph);
    const lf = Math.max(0, -Math.sin(ph + 0.6));
    const th2 = (front ? 1 : 0.85) * F * lf * A * 2.1;
    const th3 = front ? -th2 * 0.35 - th1 * 0.25 : -th2 * 0.55 + th1 * 0.2;
    const a = [0, 0, 0];
    for (let k = 0; k < 3; k++) a[k] = base[k] * crouch * (1 - stretch) + str[k] * stretch;
    a[0] += th1 * (1 - stretch);
    a[1] += th2 * (1 - stretch);
    a[2] += th3 * (1 - stretch);
    // Sitting to howl: haunches fold under, forelegs stay straight.
    if (!front && sit > 0) {
      a[0] += -1.05 * sit;
      a[1] += 1.7 * sit;
      a[2] += -0.7 * sit;
    }
    tween(leg.up, 'x', a[0], kf);
    tween(leg.mid, 'x', a[1], kf);
    tween(leg.paw, 'x', a[2], kf);
    const chain = front ? WOLF_CHAINS.front : WOLF_CHAINS.hind;
    const rest = chain[chain.length - 1][0];
    dys[i] = chainEnd(chain, [leg.up.rotation.x, leg.mid.rotation.x, leg.paw.rotation.x])[0] - rest;
  });

  let rootY = 0;
  let pitch = 0;
  if (st !== 'lunge') {
    const dyF = Math.min(dys[0], dys[1]);
    const dyH = Math.min(dys[2], dys[3]);
    const wantD = (dyF + dyH) / 2;
    const wantA = (dyF - dyH) / 36;
    m._gD = (m._gD ?? wantD) + (wantD - (m._gD ?? wantD)) * kf;
    m._gA = (m._gA ?? wantA) + (wantA - (m._gA ?? wantA)) * kf;
    rootY = -clamp(m._gD, -2, 16) * WOLF_UNIT;
    pitch = clamp(m._gA, -0.35, 0.35);
  } else {
    m._gD = 0;
    m._gA = 0;
    rootY = Math.sin(clamp(sc / DUR.lunge, 0, 1) * Math.PI) * (m.serverAuthoritative ? 0.5 : 0.35);
  }
  rootY += Math.abs(Math.sin(cyc)) * 0.02 * gaitK * (0.4 + gallop);

  tween(p.chest, 'x', -gallop * Math.sin(cyc) * 0.08, kf);
  tween(p.chest, 'y', Math.sin(cyc) * 0.05 * gaitK, kf);
  tween(p.hips, 'x', gallop * Math.sin(cyc + 1.2) * 0.1, kf);
  tween(p.hips, 'y', Math.sin(cyc + Math.PI) * 0.06 * gaitK, kf);
  const breath = Math.sin(t * (st === 'circle' ? 6 : 2.4)) * (st === 'circle' ? 0.025 : 0.012);
  p.chest.scale.y += (1 + breath - p.chest.scale.y) * kf;
  tween(p.neck, 'x', neckX, kf);
  tween(p.head, 'x', headX, kf);
  tween(p.neck, 'y', (ctx.lookSm || 0) * 0.45, kf);
  tween(p.head, 'y', (ctx.lookSm || 0) * 0.45, kf);
  tween(p.jaw, 'x', jaw, ka);
  p.ears.forEach((e, i) => {
    const sgn = i === 0 ? 1 : -1;
    const tw = Math.max(0, Math.sin(t * 6 + i * 2.3 + m.phase)) > 0.995 ? 0.4 : 0;
    // Ears pin flat back when it means business.
    tween(e, 'x', -0.9 * ears + tw, kf);
    tween(e, 'z', -sgn * 0.35 * ears, kf);
  });
  p.tail.forEach((seg, i) => {
    const sway = Math.sin(t * 1.6 - i * 0.7 + m.phase) * tailSway * (1 + i * 0.5);
    const wag = Math.sin(t * 20 - i * 0.8) * tailWag * (0.15 + i * 0.2);
    tween(seg, 'y', sway + wag, kf);
    tween(seg, 'x', tailLow * (i === 0 ? 1 : 0.35) + gallop * -0.2, kf);
  });

  if (WIND.has(st)) m.model.mat.emissive.setRGB(0.28 + Math.sin(t * 28) * 0.1, 0.16, 0.0);

  return { rootY, rootX: pitch - rise * 0.4 + (st === 'lunge' ? 0.06 : 0) };
}

/* -------------------------------- death -------------------------------- */
export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // It drops onto its side, legs out, with a last kick.
  const k = ease(clamp(u / 0.45, 0, 1));
  o.rotation.set(0, m.yaw, side * 1.5 * k);
  o.position.set(m.x, m.y + 0.36 * k * bs, m.z);
  const tw = Math.exp(-clamp(u - 0.45, 0, 3) * 5) * Math.sin(u * 32) * 0.06;
  p.legs.forEach((leg, i) => {
    leg.up.rotation.x = (leg.front ? -0.6 : 0.45) * k + tw * (i % 2 ? 1 : -1);
    leg.mid.rotation.x = (leg.front ? -0.25 : 0.2) * k;
    leg.paw.rotation.x = 0.15 * k;
  });
  p.neck.rotation.x = 0.15 * k;
  p.head.rotation.x = 0.3 * k;
  p.jaw.rotation.x = 0.45 * k;
  p.tail.forEach((s, i) => {
    s.rotation.y = side * 0.3 * k * (i + 1) * 0.5;
    s.rotation.x = 0.1 * k;
  });
  p.ears.forEach((e) => {
    e.rotation.x = -0.5 * k;
  });
  const k2 = dissolve(1.0, 0.6, [0x8c8780, 0x34322f, 0xe8dfcf, 0xa8875e], 4);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
