import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { monsterVoice } from '../net/hunterSound.js';
import { buildLesserDemon, buildGreaterDemon, DEMON_COLORS, DEMON_LEG, DEMON_UNIT, CHAIN_SEG, GREATER_DEMON_SCALE } from './demonModel.js';
import { TAU, turn, tween, stateClock, chainEnd, strike, ease3, angDiff } from './beastMove.js';
import { momentOf } from './monsterDice.js';
import { shock } from './impactFx.js';

/**
 * The demons of the volcanic wastes. Both walk upright, hunched, with their shackled arms hanging and the broken
 * chains dragging on the ground behind them.
 *
 * Lesser Demon
 *   Shriek  the moment it sees a hunter it throws its arms wide and screams, then comes on at a loping run
 *   Rake    in reach it draws one clawed hand back over its shoulder and rakes it down across the hunter; the hands
 *           take turns
 * Greater Demon
 *   Roar    it bellows, and walks the hunter down
 *   Smite   it swings both arms up over its head, chains and all, and brings them down together in front of it:
 *           the ground cracks where the fists and the chains land
 *
 * On World 1 the server runs both with the shared chase / windup / attack / recover states, which serverAnim.js maps
 * onto `clawwind` and `claw` (Lesser) or `slamwind` and `slam` (Greater). Everything a hunter sees here (which hand,
 * the scream, the dust) is worked out from what World 1 tells every screen alike, so two hunters fighting one demon
 * see the same fight. `think` runs the demons that only this browser owns (debug spawns and the landing tour's).
 */
export const TYPES = new Set(['lesserdemon', 'greaterdemon']);

export const DEFS = {
  // Level 12: a match for a Demon Knight, quicker on its feet and without the armour.
  lesserdemon: { name: 'Lesser Demon', hp: 340, radius: 0.8, speed: 3.6, dmg: 6, gold: [95, 150], aggro: 14, build: buildLesserDemon },
  // Level 160: it stands with the Lava Budge Dragons of the caldera and hits harder than they do.
  greaterdemon: { name: 'Greater Demon', hp: 900, radius: 1.25, speed: 3.4, dmg: 9, gold: [420, 640], aggro: 16, build: buildGreaterDemon },
};

/** What each demon's attack is called, how long each beat lasts, and how it is shaped. */
const KIND = {
  lesserdemon: { wind: 'clawwind', hit: 'claw', both: false, dur: { roar: 0.9, wind: 0.45, hit: 0.3, recover: 0.45 }, hitAt: 0.4, reach: 3, arc: 1.0, knock: 5, pitch: 1, col: DEMON_COLORS.lesser, flush: [0.22, 0.04, 0.01] },
  greaterdemon: { wind: 'slamwind', hit: 'slam', both: true, dur: { roar: 1.2, wind: 0.7, hit: 0.4, recover: 0.7 }, hitAt: 0.45, reach: 3.6, arc: 0.9, knock: 9, pitch: 0.62, col: DEMON_COLORS.greater, flush: [0.24, 0.07, 0.0] },
};
export const DEMON_KIND = KIND;
const kindOf = (m) => KIND[m.type] || KIND.lesserdemon;
/** How long the scream plays over the run when World 1 sends a demon after a hunter. */
const SCREAM = 0.8;

export const FX = {
  lesserdemon: {
    spark: [0xffe0a0, 0xff5a2a, 0xffffff],
    burst: DEMON_COLORS.lesser,
    death: [...DEMON_COLORS.lesser, 0x1a0808],
    tele: 0xff3a1a,
    accel: 10,
    knock: 2.2,
    stun: 0.12,
    plateY: 2.9,
    deathDur: 1.9,
  },
  greaterdemon: {
    spark: [0xffd27a, 0xff4a12, 0xffffff],
    burst: DEMON_COLORS.greater,
    death: [...DEMON_COLORS.greater, 0x120505],
    tele: 0xff4a10,
    accel: 7,
    knock: 1,
    stun: 0.08,
    plateY: 2.75 * GREATER_DEMON_SCALE,
    deathDur: 2.4,
    heavy: true,
    noLift: true,
  },
};

const isWind = (s) => s === 'clawwind' || s === 'slamwind';
const isHit = (s) => s === 'claw' || s === 'slam';
export const busy = (m) => isWind(m.state) || isHit(m.state) || m.state === 'roar';
export const holdsWarn = (m) => isWind(m.state);

/**
 * Which hand a Lesser Demon rakes with: 1 the left, -1 the right. The hands take turns, and every screen agrees.
 * World 1 numbers each change of state, and one attack is four of them (chase, windup, blow, recover), so the
 * windup's number counted in fours is the count of attacks. The blow is the state after its windup: the same hand.
 */
export function clawSide(m) {
  if (!m.serverAuthoritative) return (m.clawN || 0) & 1 ? 1 : -1;
  const n = momentOf(m) - (isHit(m.state) ? 1 : 0);
  return (n >> 2) & 1 ? 1 : -1;
}

const voice = (m) => monsterVoice(m.game, m);

/** The scream: a harsh rising shriek for the Lesser, a low tearing roar for the Greater. */
function roarSound(m) {
  const k = kindOf(m).pitch;
  try {
    const v = voice(m);
    v.tone(210 * k, 0.7, 'sawtooth', 0.09, 46);
    v.tone(132 * k, 0.8, 'square', 0.05, -22);
    v.tone(420 * k, 0.4, 'sawtooth', 0.03, 120);
  } catch { /* node tests stub audio */ }
}

function hissSound(m) {
  const k = kindOf(m).pitch;
  try {
    const v = voice(m);
    v.tone(150 * k, 0.32, 'sawtooth', 0.07, 60);
    // The chains, snatched up off the ground.
    v.tone(1900, 0.05, 'square', 0.025, -300);
    v.tone(2400, 0.04, 'square', 0.02, -500);
  } catch { /* node tests stub audio */ }
}

/** The blow lands: torn air and sparks for the claws, cracked ground and a ring of ash for both fists. */
function land(m) {
  const g = m.game;
  const K = kindOf(m);
  const bs = m.baseScale || 1;
  const fx = m.x + Math.sin(m.yaw) * 1.5 * bs;
  const fz = m.z + Math.cos(m.yaw) * 1.5 * bs;
  try {
    const v = voice(m);
    if (K.both) {
      shock(g, fx, m.y, fz, 0xff5a1a, 1.7 * bs);
      g.fx.dust(fx, m.y, fz, 11, 2.4, 0x4a3a36);
      v.tone(48, 0.28, 'square', 0.13, -20);
      v.tone(1500, 0.09, 'square', 0.04, -700);
      if (Math.hypot(g.player.pos.x - m.x, g.player.pos.z - m.z) < 10) g.shake?.(0.26);
    } else {
      g.fx.dust(fx, m.y, fz, 4, 1.4, 0x4a3a36);
      v.tone(520, 0.1, 'sawtooth', 0.06, -380);
      v.tone(1800, 0.05, 'square', 0.025, -400);
    }
  } catch { /* node tests stub fx */ }
}

export function think(m, dt, c) {
  const { P, dist, sees } = c;
  const K = kindOf(m);
  const D = K.dur;
  const st = m.state;
  const sp = m.def.speed;
  const bs = m.baseScale || 1;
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
      const r = 2 + Math.random() * 5;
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
    turn(m, Math.atan2(tx, tz), 1.8, dt);
    return [Math.sin(m.yaw) * sp * 0.34, Math.cos(m.yaw) * sp * 0.34];
  }

  if (st === 'roar') {
    turn(m, toP, 1.8, dt);
    if (m.t >= D.roar) go('chase');
    return [0, 0];
  }

  if (st === 'chase') {
    if (!sees && dist > m.def.aggro * 1.6) {
      go('wander');
      m.target = { x: m.home.x, z: m.home.z };
      m.wanderT = 8;
      return [0, 0];
    }
    turn(m, toP, K.both ? 2.4 : 3.6, dt);
    const off = Math.abs(angDiff(m.yaw, toP));
    const near = K.reach - 0.5 + (bs - 1) * 0.4;
    if (m.cd <= 0 && off < 0.55 && dist < near) {
      go(K.wind);
      m.clawN = (m.clawN || 0) + 1;
      m.warn('line', K.both ? 3.2 : 2.4, K.reach + 0.3, D.wind);
      hissSound(m);
      return [0, 0];
    }
    const k = (dist > near - 0.6 ? 1 : 0.05) * clamp(1 - off / 1.5, 0.2, 1);
    return [Math.sin(m.yaw) * sp * k, Math.cos(m.yaw) * sp * k];
  }

  if (st === K.wind) {
    turn(m, toP, 1.6, dt);
    if (m.t >= D.wind) {
      m.clearWarn();
      go(K.hit);
    }
    return [0, 0];
  }

  if (st === K.hit) {
    if (!m.hitDone && m.t >= D.hit * K.hitAt && strike(m, P, { dmg: m.def.dmg, reach: K.reach, arc: K.arc, knock: K.knock, col: K.col })) {
      m.hitDone = true;
      m.game.audio.hit?.();
    }
    if (m.t >= D.hit) {
      go('recover');
      m.cd = (K.both ? 1.1 : 0.6) + Math.random() * 0.6;
    }
    return [0, 0];
  }

  if (st === 'recover') {
    if (m.t >= D.recover) go('chase');
    return [0, 0];
  }
  go('chase');
  return [0, 0];
}

/* ------------------------------ the chains ------------------------------ */
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const vA = new THREE.Vector3();
const qP = new THREE.Quaternion();
const qY = new THREE.Quaternion();
const qX = new THREE.Quaternion();
const qZ = new THREE.Quaternion();

/**
 * Hangs a chain from its shackle and lays what is left of it on the ground behind the demon. Each length hangs
 * straight down while there is air under it, tips over as it meets the ground, and lies flat after that, so the
 * chain lifts off the ground link by link when the arm goes up and drags when the demon walks. `back` swings the
 * hanging part behind a moving demon; `roll` swings it out sideways; `lift` (0 to 1) streams the whole chain out
 * behind the wrist, for the moment an arm is swung through a blow. The angles are eased, so a chain lags behind the arm and whips.
 * Returns the angles from straight down, wrist to end.
 */
export function hangChain(m, arm, dt, { back = 0, roll = 0, lift = 0 } = {}) {
  const segs = arm.chain;
  const bs = m.baseScale || 1;
  const len = CHAIN_SEG * DEMON_UNIT * bs;
  const fore = segs[0].parent;
  fore.updateWorldMatrix(true, false);
  segs[0].getWorldPosition(vA);
  // The ground is where the demon's own feet are; a link lies a little above it.
  let top = vA.y - (m.y ?? 0) - 0.035 * bs;
  const held = (m._chain ||= {})[arm.side] || (m._chain[arm.side] = segs.map(() => 0));
  const up = 1 - Math.exp(-9 * dt);
  const down = 1 - Math.exp(-26 * dt);
  let prev = 0;
  for (let i = 0; i < segs.length; i++) {
    let want;
    if (top >= len) want = back * (1 - i * 0.12);
    else if (top <= 0) want = Math.PI / 2;
    else want = Math.max(back, Math.acos(clamp(top / len, 0, 1)));
    // Thrown: the chain streams up and back from the wrist instead of hanging.
    want += (Math.PI * 0.82 - i * 0.2 - want) * lift;
    // It falls flat faster than it is picked up.
    const a = held[i] + (want - held[i]) * (want > held[i] ? down : up);
    held[i] = a;
    top -= len * Math.cos(Math.min(a, Math.PI / 2));
    if (i === 0) {
      fore.getWorldQuaternion(qP).invert();
      qY.setFromAxisAngle(Y_AXIS, m.yaw || 0);
      qX.setFromAxisAngle(X_AXIS, a);
      qZ.setFromAxisAngle(Z_AXIS, roll);
      segs[0].quaternion.copy(qP).multiply(qY).multiply(qX).multiply(qZ);
    } else {
      segs[i].rotation.set(a - prev, 0, 0);
    }
    prev = a;
  }
  return held;
}

/* ------------------------------ animation ------------------------------ */
// Arm angles are [shoulder pitch, elbow, wrist, shoulder splay]; a positive pitch swings the arm back, a negative
// one forward and up, and a positive splay lifts it out from the body.
const ARM_HANG = [-0.1, -0.3, 0.12, 0.14];
const ARM_RUN = [0.4, -0.95, 0.2, 0.34];
const ARM_GUARD = [-0.7, -1.25, 0.15, 0.2];
const ARM_COCKED = [-2.5, -1.2, 0.5, 0.5];
const ARM_RAKED = [-0.25, -0.3, -0.5, -0.55];
const ARM_SPREAD = [-0.5, -0.7, 0.4, 1.15];
const ARM_OVERHEAD = [-2.75, -0.55, 0.3, 0.22];
const ARM_SMITTEN = [-0.95, -0.2, -0.3, -0.1];
const mixA = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export function animate(m, dt, ctx) {
  const p = m.model.parts;
  const K = kindOf(m);
  const D = K.dur;
  const st = m.state;
  const was = m._bst;
  const sc = stateClock(m, dt);
  const t = ctx.t || 0;
  const bs = m.baseScale || 1;
  const spd = (ctx.spd || 0) / bs;
  const kf = 1 - Math.exp(-14 * dt);
  const ph = (m.phase || 0) + t;
  const wind = st === K.wind;
  const hit = st === K.hit;

  // What World 1's states sound like here: the scream as it starts after a hunter, the hiss as it draws back.
  if (was !== undefined && was !== st && m.serverAuthoritative) {
    if (st === 'chase' && (was === 'idle' || was === 'wander')) {
      m._scream = SCREAM;
      roarSound(m);
    } else if (wind) hissSound(m);
  }
  if (was !== st) m._landed = false;
  m._scream = Math.max(0, (m._scream || 0) - dt);
  const scream = st === 'roar' ? Math.sin(clamp(sc / D.roar, 0, 1) * Math.PI) : m._scream > 0 ? Math.sin(clamp(1 - m._scream / SCREAM, 0, 1) * Math.PI) : 0;

  const side = clawSide(m);
  let lean = 0.2; // the hunch
  let twist = 0;
  let headX = -0.1;
  let jaw = 0.04;
  let crouch = 0;
  let gaitAmp = 0.5;
  let stride = 1.9;
  let lift = 0;
  const arms = { 1: ARM_HANG, '-1': ARM_HANG };
  const both = (pose) => {
    arms[1] = pose;
    arms[-1] = pose;
  };

  if (st === 'roar') {
    both(mixA(ARM_HANG, ARM_SPREAD, scream));
    lean = 0.2 - 0.42 * scream;
    headX = -0.1 - 0.4 * scream;
    gaitAmp = 0;
  } else if (wind) {
    const w = ease3(clamp(sc / (D.wind * 0.8), 0, 1));
    if (K.both) {
      both(mixA(ARM_HANG, ARM_OVERHEAD, w));
      lean = 0.2 - 0.46 * w;
      headX = -0.1 + 0.2 * w;
    } else {
      arms[side] = mixA(ARM_HANG, ARM_COCKED, w);
      arms[-side] = mixA(ARM_HANG, ARM_GUARD, w);
      // The shoulder of the striking hand is drawn back.
      twist = side * 0.5 * w;
      lean = 0.2 - 0.12 * w;
    }
    jaw = 0.1 + 0.4 * w;
    crouch = 0.25 * w;
    gaitAmp = 0;
  } else if (hit) {
    const u = clamp(sc / D.hit, 0, 1);
    // World 1 counts the wound as this state begins, so the blow lands early in it.
    const k = ease3(clamp(u / K.hitAt, 0, 1));
    if (K.both) {
      both(mixA(ARM_OVERHEAD, ARM_SMITTEN, k));
      lean = -0.26 + 0.96 * k;
      headX = 0.1 - 0.3 * k;
      crouch = 0.25 + 0.5 * k;
    } else {
      arms[side] = mixA(ARM_COCKED, ARM_RAKED, k);
      arms[-side] = mixA(ARM_GUARD, ARM_RUN, k);
      twist = side * (0.5 - 1.15 * k);
      lean = 0.08 + 0.46 * k;
      crouch = 0.25 + 0.2 * k;
    }
    // The chains are snatched through the air behind the blow and fall as it lands.
    lift = Math.sin(clamp(u / 0.75, 0, 1) * Math.PI) * 0.55;
    jaw = 0.5;
    gaitAmp = 0;
    if (u >= K.hitAt && !m._landed) {
      m._landed = true;
      land(m);
    }
  } else if (st === 'recover') {
    const u = ease3(clamp(sc / D.recover, 0, 1));
    if (K.both) {
      both(mixA(ARM_SMITTEN, ARM_HANG, u));
      lean = 0.7 - 0.5 * u;
      crouch = 0.75 * (1 - u);
    } else {
      arms[side] = mixA(ARM_RAKED, ARM_HANG, u);
      arms[-side] = mixA(ARM_RUN, ARM_HANG, u);
      twist = side * -0.65 * (1 - u);
      lean = 0.54 - 0.34 * u;
      crouch = 0.45 * (1 - u);
    }
    jaw = 0.2 + Math.sin(sc * 9) * 0.05;
    gaitAmp = 0.3;
  } else if (st === 'chase') {
    // The Lesser lopes with its claws spread behind it; the Greater only walks faster.
    both(K.both ? mixA(ARM_HANG, ARM_RUN, 0.35) : ARM_RUN);
    lean = K.both ? 0.3 : 0.44;
    headX = K.both ? -0.2 : -0.34;
    jaw = 0.22 + Math.max(0, Math.sin(ph * 5.2)) * 0.1;
    gaitAmp = K.both ? 0.56 : 0.72;
    stride = K.both ? 2.2 : 2.5;
  }
  if (scream > 0 && st !== 'roar') {
    headX -= 0.25 * scream;
    jaw = Math.max(jaw, 0.6 * scream);
  }
  if (st === 'roar' || scream > 0) jaw = Math.max(jaw, 0.62 * scream * (0.9 + Math.sin(t * 36) * 0.1));
  if (ctx.hk > 0) jaw += ctx.hk * 0.3;

  /* ----- legs: a heavy, rolling walk; the knee folds as the leg comes through ----- */
  const gaitK = clamp(spd / 0.9, 0, 1);
  m.gaitC = (m.gaitC || 0) + dt * TAU * (spd / stride);
  const cyc = m.gaitC;
  const A = gaitAmp * gaitK;
  const dys = [0, 0];
  p.legs.forEach((leg, i) => {
    const a0 = cyc + (i ? Math.PI : 0);
    const th = A * Math.sin(a0);
    const fold = Math.max(0, -Math.cos(a0)) * A * 1.5;
    const hipA = -th - crouch * 0.62 - fold * 0.35;
    const kneeA = crouch * 1.2 + fold;
    // The sole stays level under the weight; the heel comes up first behind, and the toes lift as the foot reaches ahead.
    const footA = -(hipA + kneeA) * 0.92 + Math.max(0, -th) * 0.75 + fold * 0.4 - Math.max(0, th) * 0.22;
    tween(leg.up, 'x', hipA, kf);
    tween(leg.shin, 'x', kneeA, kf);
    tween(leg.foot, 'x', footA, kf);
    tween(leg.up, 'z', leg.side * 0.05, kf);
    dys[i] = chainEnd(DEMON_LEG, [leg.up.rotation.x, leg.shin.rotation.x, leg.foot.rotation.x])[0];
  });
  // Stand it on whichever foot is lower.
  const want = Math.min(dys[0], dys[1]);
  m._gD = (m._gD ?? want) + (want - (m._gD ?? want)) * kf;
  let rootY = -clamp(m._gD, -4, 16) * DEMON_UNIT * bs;
  rootY += Math.abs(Math.sin(cyc)) * 0.035 * gaitK * bs;

  /* ----- trunk and head ----- */
  const hot = st === 'chase' || st === 'recover' || wind;
  const breath = Math.sin(ph * (hot ? 6 : 2)) * (hot ? 0.02 : 0.012);
  tween(p.body, 'y', Math.sin(cyc) * 0.1 * gaitK, kf);
  tween(p.body, 'z', Math.sin(cyc) * 0.04 * gaitK, kf);
  tween(p.chest, 'x', lean + breath, Math.min(1, kf * (hit ? 2 : 1)));
  tween(p.chest, 'y', twist - Math.sin(cyc) * 0.16 * gaitK, Math.min(1, kf * (hit ? 2 : 1)));
  tween(p.chest, 'z', -Math.sin(cyc) * 0.04 * gaitK, kf);
  p.chest.scale.x += (1 + breath * 0.8 - p.chest.scale.x) * kf;
  p.chest.scale.z += (1 + breath * 1.2 - p.chest.scale.z) * kf;
  const look = (ctx.lookSm || 0) * 0.6;
  // Now and then, standing, it turns its head to listen.
  const listen = st === 'idle' || st === 'wander' ? ease3(clamp((Math.sin(ph * 0.37) - 0.86) / 0.1, 0, 1)) * Math.sign(Math.sin(ph * 0.11)) * 0.5 : 0;
  // The head stays level while the back bends under it.
  tween(p.head, 'x', headX - (p.chest.rotation.x - 0.2) * 0.5, kf);
  tween(p.head, 'y', look + listen - p.chest.rotation.y * 0.6, kf);
  tween(p.head, 'z', scream > 0 ? Math.sin(t * 27) * 0.05 * scream : 0, kf);
  tween(p.jaw, 'x', clamp(jaw, 0, 0.75), 1 - Math.exp(-24 * dt));
  // The loincloth is pushed out by whichever thigh is foremost, and trails behind the other.
  const thighs = p.legs.map((leg) => leg.up.rotation.x);
  tween(p.cloth[0], 'x', Math.min(-0.05, Math.min(...thighs) * 0.85), kf);
  tween(p.cloth[1], 'x', Math.max(0.05, Math.max(...thighs) * 0.7), kf);

  /* ----- arms, hands and chains ----- */
  const ka = Math.min(1, kf * (hit ? 2.4 : 1));
  for (const arm of p.arms) {
    const s = arm.side;
    const pose = arms[s];
    // The arms swing against the legs: the left arm goes forward with the right leg.
    const swing = Math.sin(cyc + (s > 0 ? 0 : Math.PI)) * 0.4 * A;
    const idle = Math.sin(ph * 1.3 + s) * 0.03;
    tween(arm.up, 'x', pose[0] + swing + idle, ka);
    tween(arm.up, 'z', s * pose[3], ka);
    tween(arm.fore, 'x', pose[1] - Math.max(0, -swing) * 0.5, ka);
    tween(arm.hand, 'x', pose[2] + Math.sin(ph * 2.3 + s * 2) * 0.07, ka);
    // Chains swing back from a moving wrist and out from a turning body, and whip up behind a blow.
    const mine = K.both || s === side;
    hangChain(m, arm, dt, {
      back: clamp(spd * 0.08, 0, 0.5) + Math.sin(ph * 1.7 + s) * 0.03 + Math.max(0, swing) * 0.3,
      roll: s * (0.04 + Math.abs(p.chest.rotation.y) * 0.2),
      lift: mine ? lift : 0,
    });
  }

  // The warning: its skin burns from inside as it draws back, and the blow follows.
  if (wind) m.model.mat.emissive.setRGB(K.flush[0] + Math.sin(t * 28) * 0.08, K.flush[1], K.flush[2]);

  return { rootY, rootX: 0 };
}

/* -------------------------------- death -------------------------------- */
export function dead(m, dt, c) {
  const { u, ease, side, bs, dissolve } = c;
  const o = m.obj;
  const p = m.model.parts;
  // Its knees give, the head drops, and it topples onto its side with the chains slack beside it.
  const k1 = ease(clamp(u / 0.3, 0, 1));
  const k = ease(clamp((u - 0.2) / 0.4, 0, 1));
  o.rotation.set(0, m.yaw, side * 1.45 * k);
  o.position.set(m.x, m.y + 0.32 * k * bs, m.z);
  p.chest.rotation.set(0.5 * k1 * (1 - k * 0.6), 0, 0);
  p.head.rotation.set(0.45 * k1, 0, 0);
  p.jaw.rotation.x = 0.5 * k1;
  p.legs.forEach((leg) => {
    leg.up.rotation.x = -0.8 * k1 * (1 - k * 0.55);
    leg.shin.rotation.x = 1.5 * k1 * (1 - k * 0.6);
    leg.foot.rotation.x = -0.4 * k1;
  });
  for (const arm of p.arms) {
    arm.up.rotation.set(-0.3 * k1 - 0.5 * k, 0, arm.side * (0.2 + 0.3 * k));
    arm.fore.rotation.x = -0.5 * k1;
    arm.chain.forEach((seg, i) => seg.rotation.set(i === 0 ? 0.3 * k : 0.22 * k, 0, 0));
  }
  const k2 = dissolve(1.3, 0.6, FX[m.type]?.death || FX.lesserdemon.death, 5);
  o.scale.setScalar(bs * (1 - k2 * k2));
  void dt;
}
