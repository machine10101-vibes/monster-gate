import { clamp } from '../engine/voxel.js';
import { monsterVoice } from '../net/hunterSound.js';
import { BEAR, BEAR_CHAINS, BEAR_UNIT, BEAR_JAW_OPEN, BEAR_REST } from './bearModel.js';
import { TAU, turn, tween, stateClock, chainEnd, strike, ease3, angDiff } from './beastMove.js';
import { momentOf } from './monsterDice.js';
import { shock } from './impactFx.js';

/**
 * Grizzly Bear: a lone man-eater of the deep woods.
 *
 *   Roar    the moment it sees a hunter it bellows, jaws wide, and comes on at a gallop
 *   Maul    in reach it rears up on its hind legs, taller than a man, then drops its whole weight behind one paw:
 *           the paw that is raised is the one that comes down
 * It ambles on all fours with its head low and swinging, and breaks into a bounding run to charge.
 *
 * On World 1 the server runs it with the shared chase / windup / attack / recover states, which serverAnim.js maps
 * onto `maulwind` and `maul`; everything a hunter sees here (which paw, the roar, the dust of the landing) is worked
 * out from what World 1 tells every screen alike, so two hunters fighting one bear see the same fight. `think` runs
 * the bears that only this browser owns (the debug spawns and the landing tour's).
 */
const COL = [BEAR.coat, BEAR.dark, BEAR.tip];
const DUST = 0x8a7a5c;
export const DUR = { roar: 1.25, maulwind: 0.55, maul: 0.35, recover: 0.55 };
/** How far the body tips back on the hind legs at the top of the rear (radians). */
export const REAR = 1.1;
/** How far through the blow the paw meets the ground. */
const SLAM_AT = 0.42;
/** How long the charging roar plays over the run when World 1 sends the bear after a hunter. */
const BELLOW = 0.95;

export const FX = {
  spark: [0xfff2c0, 0xffb347, 0xffffff],
  burst: [BEAR.coat, BEAR.dark, BEAR.tip],
  death: [BEAR.coat, BEAR.lo, BEAR.dark, BEAR.tip],
  tele: 0xff7a3a,
  accel: 7,
  knock: 1.2,
  stun: 0.1,
  plateY: 3.0,
  deathDur: 2.1,
  heavy: true,
  noLift: true,
};

const WIND = new Set(['maulwind']);
const BUSY = new Set(['maulwind', 'maul', 'roar']);
export const busy = (m) => BUSY.has(m.state);
export const holdsWarn = (m) => WIND.has(m.state);

/**
 * Which forepaw strikes: 1 the left, -1 the right. It alternates, and every screen agrees. World 1 numbers each
 * change of state, and one attack is four of them (chase, windup, blow, recover), so the windup's number counted
 * in fours is the count of attacks. The blow is the state after its windup and uses the same paw.
 */
export function maulSide(m) {
  if (!m.serverAuthoritative) return (m.pawN || 0) & 1 ? 1 : -1;
  const n = momentOf(m) - (m.state === 'maul' ? 1 : 0);
  return (n >> 2) & 1 ? 1 : -1;
}

function voice(m) {
  return monsterVoice(m.game, m);
}

/** The roar: a deep falling bellow with a rasp over it. */
function roarSound(m) {
  try {
    const v = voice(m);
    v.tone(92, 0.95, 'sawtooth', 0.11, -34);
    v.tone(61, 1.05, 'square', 0.06, -18);
    v.tone(180, 0.5, 'sawtooth', 0.035, -90);
  } catch { /* node tests stub audio */ }
}

function growlSound(m) {
  try {
    voice(m).tone(74, 0.5, 'sawtooth', 0.08, 26);
  } catch { /* node tests stub audio */ }
}

/** The forepaws come down: a thud, a ring of dust and torn turf under the striking paw. */
function slam(m) {
  const g = m.game;
  const bs = m.baseScale || 1;
  const fx = m.x + Math.sin(m.yaw) * 1.5 * bs;
  const fz = m.z + Math.cos(m.yaw) * 1.5 * bs;
  try {
    shock(g, fx, m.y, fz, DUST, 1.5 * bs);
    g.fx.dust(fx, m.y, fz, 9, 2.2, DUST);
    const v = voice(m);
    v.tone(52, 0.24, 'square', 0.12, -22);
    v.tone(120, 0.12, 'sawtooth', 0.05, -60);
    if (Math.hypot(g.player.pos.x - m.x, g.player.pos.z - m.z) < 9) g.shake?.(0.22);
  } catch { /* node tests stub fx */ }
}

export function think(m, dt, c) {
  const { P, dist, sees } = c;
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
      m.yaw = toP;
      go('roar');
      roarSound(m);
      return [0, 0];
    }
    m.wanderT = (m.wanderT ?? 0) - dt;
    if (m.wanderT <= 0 || !m.target) {
      m.wanderT = 3 + Math.random() * 5;
      const a = Math.random() * TAU;
      const r = 2 + Math.random() * 6;
      m.target = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
      m.state = Math.random() < 0.6 ? 'wander' : 'idle';
    }
    if (m.state !== 'wander') return [0, 0];
    const tx = m.target.x - m.x;
    const tz = m.target.z - m.z;
    if (Math.hypot(tx, tz) < 0.8) {
      m.state = 'idle';
      return [0, 0];
    }
    turn(m, Math.atan2(tx, tz), 1.6, dt);
    return [Math.sin(m.yaw) * sp * 0.34, Math.cos(m.yaw) * sp * 0.34];
  }

  if (st === 'roar') {
    turn(m, toP, 1.6, dt);
    if (m.t >= DUR.roar) go('chase');
    return [0, 0];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.6) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 8;
      return [0, 0];
    }
    turn(m, toP, 2.6, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    if (m.cd <= 0 && off < 0.55 && dist < 2.9) {
      go('maulwind');
      m.pawN = (m.pawN || 0) + 1;
      m.warn('line', 3, 3.6, DUR.maulwind);
      growlSound(m);
      return [0, 0];
    }
    const k = (dist > 2.3 ? 1 : 0.05) * clamp(1 - off / 1.5, 0.2, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === 'maulwind') {
    turn(m, toP, 1.6, dt);
    if (m.t >= DUR.maulwind) {
      m.clearWarn();
      go('maul');
    }
    return [0, 0];
  }

  if (st === 'maul') {
    // The paw lands as the body comes down, not as it starts to fall.
    if (!m.hitDone && m.t >= DUR.maul * SLAM_AT && strike(m, P, { dmg: m.def.dmg, reach: 3.3, arc: 0.95, knock: 7, col: COL })) {
      m.hitDone = true;
      m.game.audio.hit?.();
    }
    if (m.t >= DUR.maul) {
      go('recover');
      m.cd = 0.9 + Math.random() * 0.6;
    }
    return [0, 0];
  }

  if (st === 'recover') {
    if (m.t >= DUR.recover) go('chase');
    return [0, 0];
  }
  go('chase');
  return [0, 0];
}

/* ------------------------------ animation ------------------------------ */
// Leg angles are [shoulder or hip, elbow or knee, wrist or ankle]; a positive angle swings the limb back.
const FRONT_CROUCH = [0.5, -0.95, 0.5];
const HIND_CROUCH = [-0.5, 0.9, -0.45];
// Standing tall, the hind legs straighten under the hips.
const HIND_STAND = [0.42, -0.75, 0.33];
// The raised paw, cocked back over the shoulder, and the other held bent in front of the chest.
const PAW_HIGH = [-1.5, -0.75, -0.5];
const PAW_HELD = [0.2, -1.15, 0.75];
// The blow: the striking arm driven down and through, the other braced to land on.
const PAW_STRUCK = [0.5, -0.2, 0.3];
// Order: left fore, right fore, left hind, right hind. A lateral-sequence walk, then a bounding gallop.
const WALK_OFF = [0.25, 0.75, 0, 0.5];
const GALLOP_OFF = [0.02, 0.14, 0.52, 0.64];

const mixA = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const st = m.state;
  const was = m._bst;
  const sc = stateClock(m, dt);
  const t = ctx.t || 0;
  const bs = m.baseScale || 1;
  const spd = (ctx.spd || 0) / bs;
  const kf = 1 - Math.exp(-13 * dt);
  const ka = 1 - Math.exp(-26 * dt);
  const ph = (m.phase || 0) + t;

  // What World 1's states sound like here: the bellow as it starts after a hunter, the growl as it rears.
  if (was !== undefined && was !== st && m.serverAuthoritative) {
    if (st === 'chase' && (was === 'idle' || was === 'wander')) {
      m._bellow = BELLOW;
      roarSound(m);
    } else if (st === 'maulwind') growlSound(m);
  }
  if (was !== st) m._slammed = false;
  m._bellow = Math.max(0, (m._bellow || 0) - dt);
  const bellow = m._bellow > 0 ? Math.sin(clamp(1 - m._bellow / BELLOW, 0, 1) * Math.PI) : 0;

  let rear = 0;
  let crouch = 0;
  let neckX = BEAR_REST.neck;
  let headX = BEAR_REST.head;
  let jaw = BEAR_REST.jaw;
  let ears = 0;
  let gaitAmp = 0.42;
  let stride = 2.3;
  let headSway = 1;
  let strikeK = 0; // 0 the paw still cocked, 1 driven through
  const side = maulSide(m);

  if (st === 'roar') {
    const u = clamp(sc / DUR.roar, 0, 1);
    // Up onto the hind legs, a long bellow, and down again.
    rear = ease3(clamp(u / 0.3, 0, 1)) * (1 - ease3(clamp((u - 0.78) / 0.22, 0, 1)));
    const env = Math.sin(clamp((u - 0.12) / 0.7, 0, 1) * Math.PI);
    neckX = 0.1 - 0.25 * env;
    headX = -0.3 * env;
    jaw = 0.2 + 0.75 * env * (0.9 + Math.sin(sc * 34) * 0.1);
    ears = 1;
    gaitAmp = 0;
  } else if (st === 'maulwind') {
    const w = clamp(sc / DUR.maulwind, 0, 1);
    rear = ease3(clamp(w / 0.8, 0, 1));
    neckX = 0.45 * rear;
    headX = 0.4 * rear;
    jaw = 0.3 + 0.5 * w;
    ears = 1;
    gaitAmp = 0;
  } else if (st === 'maul') {
    const u = clamp(sc / DUR.maul, 0, 1);
    // The whole weight comes down at once: World 1 counts the wound as this state begins, so the paw lands early in it.
    const fall = clamp((u - 0.04) / 0.38, 0, 1);
    rear = 1 - fall * fall;
    strikeK = ease3(clamp(u / 0.4, 0, 1));
    crouch = 0.5 * clamp((u - SLAM_AT) / 0.25, 0, 1);
    neckX = 0.45 * rear + 0.2 * (1 - rear);
    headX = 0.4 * rear + 0.1;
    jaw = 0.85 - 0.6 * clamp((u - 0.4) / 0.35, 0, 1);
    ears = 1;
    gaitAmp = 0;
    if (u >= SLAM_AT && !m._slammed) {
      m._slammed = true;
      slam(m);
    }
  } else if (st === 'recover') {
    const u = clamp(sc / DUR.recover, 0, 1);
    crouch = 0.5 * (1 - ease3(u));
    neckX = 0.24;
    jaw = 0.34 + Math.sin(sc * 9) * 0.06; // blowing
    ears = 0.6;
    gaitAmp = 0.3;
  } else if (st === 'chase') {
    neckX = 0.1;
    headX = 0;
    jaw = 0.3 + Math.max(0, Math.sin(ph * 5.2)) * 0.14;
    ears = 0.7;
    gaitAmp = 0.46;
    stride = 3.3;
    headSway = 0.4;
  } else {
    // Ambling or standing: nose low, the head swinging; now and then it lifts its muzzle to test the wind.
    const sniff = ease3(clamp((Math.sin(ph * 0.42) - 0.9) / 0.08, 0, 1)) * (1 - clamp((ctx.spd || 0) / 0.6, 0, 1));
    neckX = BEAR_REST.neck + 0.12 - sniff * 0.42;
    headX = BEAR_REST.head - sniff * 0.34 + Math.sin(ph * 7) * 0.025 * sniff;
    jaw = 0.08 + sniff * 0.05;
    ears = 0;
  }
  if (bellow > 0) {
    neckX -= 0.12 * bellow;
    headX -= 0.2 * bellow;
    jaw = Math.max(jaw, 0.25 + 0.7 * bellow * (0.9 + Math.sin(t * 34) * 0.1));
    ears = 1;
  }
  if (ctx.hk > 0) {
    jaw += ctx.hk * 0.3;
    ears = 1;
  }

  /* ----- the body tips back about the hips; the hind legs stay planted ----- */
  tween(p.body, 'x', -rear * REAR, Math.min(1, kf * (st === 'maul' ? 2.2 : 1)));
  const pitch = -p.body.rotation.x; // how far it is reared just now

  /* ----- gait ----- */
  const gaitK = clamp(spd / 1.0, 0, 1);
  const gallop = clamp((spd - 2.7) / 0.9, 0, 1);
  m.gaitC = (m.gaitC || 0) + dt * TAU * (spd / (stride * (1 + gallop * 0.25)));
  const cyc = m.gaitC;
  const A = gaitAmp * gaitK * (1 + gallop * 0.15);
  const up = clamp(pitch / REAR, 0, 1);

  const dys = [0, 0, 0, 0];
  p.legs.forEach((leg, i) => {
    const front = leg.front;
    const off = (WALK_OFF[i] * (1 - gallop) + GALLOP_OFF[i] * gallop) * TAU;
    const a0 = cyc + off;
    const th1 = A * Math.sin(a0);
    const lift = Math.max(0, -Math.sin(a0 + 0.6));
    const th2 = (front ? 1 : 0.9) * (0.9 + gallop * 0.2) * lift * A * 1.6;
    const th3 = front ? -th2 * 0.4 - th1 * 0.25 : -th2 * 0.5 + th1 * 0.2;
    const base = front ? FRONT_CROUCH : HIND_CROUCH;
    let a = [base[0] * crouch + th1, base[1] * crouch + th2, base[2] * crouch + th3];
    if (front) {
      if (rear > 0.01 || up > 0.02) {
        // Off the ground: the striking paw cocked high and then driven down, the other held in front.
        const mine = leg.side === side && st !== 'roar';
        const held = st === 'roar' ? [PAW_HELD[0] + (leg.side > 0 ? 0.1 : -0.1), PAW_HELD[1], PAW_HELD[2]] : PAW_HELD;
        const pose = mine ? mixA(PAW_HIGH, PAW_STRUCK, strikeK) : held;
        a = mixA(a, pose, Math.max(up, ease3(clamp(rear * 1.4, 0, 1))));
      }
    } else {
      a = mixA(a, HIND_STAND, up);
      // The thigh keeps its line to the ground while the body turns over it.
      a[0] += pitch;
    }
    tween(leg.up, 'x', a[0], kf);
    tween(leg.mid, 'x', a[1], kf);
    tween(leg.paw, 'x', a[2], kf);
    // The striking arm swings in across the body as it comes down.
    tween(leg.up, 'z', front && leg.side === side ? -leg.side * (0.3 * up * (1 - strikeK) - 0.38 * strikeK * up) : 0, kf);
    const chain = front ? BEAR_CHAINS.front : BEAR_CHAINS.hind;
    const rest = chain[chain.length - 1][0];
    dys[i] = chainEnd(chain, [leg.up.rotation.x - (front ? 0 : pitch), leg.mid.rotation.x, leg.paw.rotation.x])[0] - rest;
  });

  // Stand the bear on whichever feet are down: all four, or the hind pair alone when it is up.
  const dyF = Math.min(dys[0], dys[1]);
  const dyH = Math.min(dys[2], dys[3]);
  const wantD = dyH + (dyF - dyH) * 0.5 * (1 - up);
  const wantA = ((dyF - dyH) / 44) * (1 - up);
  m._gD = (m._gD ?? wantD) + (wantD - (m._gD ?? wantD)) * kf;
  m._gA = (m._gA ?? wantA) + (wantA - (m._gA ?? wantA)) * kf;
  // At the gallop it is thrown clear of the ground between bounds, so the body does not sink onto folded legs.
  let rootY = -clamp(m._gD, -6, 5 + crouch * 14) * BEAR_UNIT * bs;
  rootY += Math.abs(Math.sin(cyc)) * 0.03 * gaitK * (0.4 + gallop) * bs;

  /* ----- trunk, head and the small things ----- */
  // The rolling, pigeon-toed waddle of a walking bear; the spine bunches and stretches at the gallop.
  tween(p.chest, 'x', -gallop * Math.sin(cyc) * 0.1, kf);
  tween(p.chest, 'z', Math.sin(cyc) * 0.055 * gaitK * (1 - gallop * 0.6), kf);
  tween(p.chest, 'y', Math.sin(cyc) * 0.05 * gaitK, kf);
  tween(p.hips, 'x', gallop * Math.sin(cyc + 1.2) * 0.12, kf);
  tween(p.hips, 'z', -Math.sin(cyc) * 0.05 * gaitK * (1 - gallop * 0.6), kf);
  tween(p.hips, 'y', -Math.sin(cyc) * 0.05 * gaitK, kf);
  const hot = st === 'chase' || st === 'recover' || rear > 0;
  const breath = Math.sin(ph * (hot ? 6.5 : 2.1)) * (hot ? 0.022 : 0.012);
  p.chest.scale.y += (1 + breath - p.chest.scale.y) * kf;
  p.chest.scale.x += (1 + breath * 0.7 - p.chest.scale.x) * kf;
  const look = (ctx.lookSm || 0) * (rear > 0.2 ? 0.2 : 0.5);
  const sway = Math.sin(cyc * 0.5) * 0.14 * gaitK * headSway * (1 - gallop);
  tween(p.neck, 'x', neckX, kf);
  tween(p.neck, 'y', look + sway, kf);
  tween(p.head, 'x', headX + gallop * Math.sin(cyc) * 0.05, kf);
  tween(p.head, 'y', look * 0.8 + sway * 0.5, kf);
  tween(p.head, 'z', bellow > 0 || st === 'roar' ? Math.sin(t * 23) * 0.05 * Math.max(bellow, rear) : 0, kf);
  tween(p.jaw, 'x', clamp(jaw, 0, 1.05) - BEAR_JAW_OPEN, ka);
  p.ears.forEach((e, i) => {
    const sgn = i === 0 ? 1 : -1;
    const tw = Math.max(0, Math.sin(ph * 5 + i * 2.3)) > 0.992 ? 0.35 : 0;
    // Ears flatten back against the skull when it means to kill.
    tween(e, 'x', -0.5 * ears + tw, kf);
    tween(e, 'z', -sgn * 0.3 * ears, kf);
  });
  p.tail.forEach((seg) => tween(seg, 'x', 0.1 + gallop * -0.3, kf));

  // The warning: its coat flushes as it rears, and the blow follows.
  if (WIND.has(st)) m.model.mat.emissive.setRGB(0.2 + Math.sin(t * 28) * 0.07, 0.07, 0.0);

  return { rootY, rootX: clamp(m._gA, -0.3, 0.3) };
}

/* -------------------------------- death -------------------------------- */
export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // Its forelegs buckle, the great head drops, and it rolls slowly onto its side.
  const k1 = ease(clamp(u / 0.3, 0, 1));
  const k = ease(clamp((u - 0.18) / 0.42, 0, 1));
  o.rotation.set(0, m.yaw, side * 1.42 * k);
  o.position.set(m.x, m.y + 0.5 * k * bs, m.z);
  p.body.rotation.x = 0.1 * k1 * (1 - k);
  const tw = Math.exp(-clamp(u - 0.6, 0, 3) * 4) * Math.sin(u * 24) * 0.05 * k;
  p.legs.forEach((leg, i) => {
    leg.up.rotation.x = (leg.front ? 0.55 * k1 * (1 - k) - 0.5 * k : 0.4 * k) + tw * (i % 2 ? 1 : -1);
    leg.mid.rotation.x = leg.front ? -1.0 * k1 * (1 - k) - 0.3 * k : 0.3 * k;
    leg.paw.rotation.x = leg.front ? 0.5 * k1 * (1 - k) + 0.3 * k : 0.2 * k;
    leg.up.rotation.z = 0;
  });
  p.neck.rotation.x = 0.3 * k1;
  p.head.rotation.x = 0.25 * k1;
  p.jaw.rotation.x = 0.5 * k1 - BEAR_JAW_OPEN + Math.exp(-u * 3) * 0.3;
  p.ears.forEach((e) => {
    e.rotation.x = -0.4 * k;
  });
  const k2 = dissolve(1.35, 0.7, FX.death, 5);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
