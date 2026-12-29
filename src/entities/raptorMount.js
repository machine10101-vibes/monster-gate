import * as THREE from 'three';
import { SICKLE_FORM, SICKLE_U } from './sickleRaptorForm.js';
import { RAPTOR_IRON, RAPTOR_SEAT, battleRaptorForm } from './battleRaptorForm.js';
import { hangSickle, holdWing, setQuills } from './sickleRaptor.js';
import { REST, buildTheropod, carryTheropod } from './theropod.js';
import { carriage, clamp, ease, lerp, ramp, soon, spring } from './beastMoves.js';
import { during, hostMount } from '../world/wildMount.js';

/**
 * The Battle Raptor a hunter rides: the wild Sickleclaw's body (sickleRaptor.js) in river steel (battleRaptorForm.js), and how it
 * goes under a rider. Its head is held dead level on a neck that gives with every step, and thrown out ahead as it runs, wings
 * and crest shut; pulled up, it throws both wings and its tail wide against the air. It leans into a turn and opens the wing on the inside.
 * Standing, it never settles: it ticks from one thing to the next, combs its feathers, taps a sickle, screams, and shows itself off.
 */
const U = SICKLE_U;
const { sin, abs, max } = Math;
/** How much bigger than its model it is drawn. */
const SCALE = 1.26;



/* What it does as it stands: each lays its own on `v` (the numbers of theropod.js and sickleRaptor.js), `s` seconds into it. */
const WAYS = {
  stand() {},
  look(v, s, side) {
    const k = during(s, 0.5, 5.6, 0.25);
    v.neck -= 0.2 * k;
    v.out -= 0.1 * k;
    v.yaw += side * (0.9 * during(s, 0.6, 2.6, 0.14) - 1 * during(s, 2.7, 4.9, 0.14));
    v.tilt += side * (0.5 * during(s, 1.4, 2.6, 0.1) - 0.5 * during(s, 3.6, 4.9, 0.1));
    v.crest = max(v.crest, 0.55 * k);
  },
  /** A sickle tapped on the stones while it thinks. */
  tap(v, s, side) {
    const k = during(s, 0.5, 4.8, 0.4);
    v.neck += 0.24 * k;
    v.out += 0.2 * k;
    v.head += 0.2 * k;
    v.yaw += side * 0.4 * k;
    v.tilt += side * 0.3 * k;
    v.crest = max(v.crest, 0.4 * k);
    v.tap = k * max(0, sin(s * 9.5)) ** 2;
    v.tapping = side;
  },
  /** Its beak run through the feathers of one wing, held out for it. */
  preen(v, s, side) {
    const k = during(s, 0.4, 5.6, 0.7);
    v.neck -= 0.1 * k;
    v.out -= 0.24 * k;
    v.head += 0.42 * k + sin(s * 17) * 0.09 * k;
    v.yaw += side * 1.45 * k;
    v.tilt += side * 0.5 * k;
    v.one += side * 0.8 * k;
    v.jaw += 0.1 * k;
    v.crest *= 1 - k;
  },
  /** Everything shaken out from its crest to its tail. */
  shake(v, s) {
    const k = during(s, 1, 2.9, 0.4, 0.6);
    v.low += 0.8 * k;
    v.neck += 0.16 * k;
    v.out += 0.24 * k;
    v.open += 0.42 * k;
    v.fan = max(v.fan, 0.7 * k);
    v.crest = max(v.crest, 0.8 * k);
    v.shake = max(v.shake, during(s, 1.2, 2.7, 0.2, 0.5));
  },
  /** Its scream, thrown up with its head. */
  call(v, s, side, r) {
    const k = during(s, 0.7, 3.4, 0.3, 0.6);
    const cry = max(during(s, 0.9, 1.9, 0.12, 0.2), during(s, 2.1, 3.1, 0.12, 0.3));
    v.low -= 0.5 * k;
    v.pitch -= 0.17 * k;
    v.neck -= 0.4 * k;
    v.head -= 0.3 * k;
    v.jaw = max(v.jaw, 0.95 * cry);
    v.open += 0.4 * k;
    v.grab += 0.2 * k;
    v.crest = max(v.crest, k);
    v.fan = max(v.fan, 0.7 * k);
    v.cry = cry;
    if (cry > 0.5 && !r.cried) r.gone.snort = true;
    r.cried = cry > 0.5;
  },
  /** What it does before others of its kind: down before them with its wings spread like a cloak, its fan and its crest wide open, turning from side to side. */
  mantle(v, s, side) {
    const k = during(s, 0.6, 5.7, 0.55, 0.8);
    const sway = sin((s - 0.6) * 2.3) * during(s, 1.2, 5, 0.6);
    v.low += 3.4 * k;
    v.pitch += 0.16 * k;
    v.neck += 0.1 * k;
    v.out += 0.1 * k;
    v.head -= 0.06 * k;
    v.twist += side * 0.14 * sway;
    v.yaw -= side * 0.2 * sway;
    v.shift += side * 0.05 * sway;
    v.tail += 0.34 * k;
    v.open += k;
    v.grab += -0.12 * k + 0.1 * sin(s * 11) * during(s, 1.4, 4.8, 0.5);
    v.crest = max(v.crest, k * 1.05);
    v.fan = max(v.fan, k * 1.1);
    v.jaw = max(v.jaw, 0.34 * k + 0.2 * during(s, 2.2, 3.6, 0.2));
    v.ruffle = max(v.ruffle, 0.4 * k);
  },
};
const HABITS = { stand: 1.6, look: 2.4, tap: 1.6, preen: 1.8, shake: 1, call: 1, mantle: 1.1 };
/** What `WAYS` has besides the numbers of theropod.js. */
const MORE = { crest: 0, fan: 0, one: 0, tap: 0, tapping: 1, shake: 0, cry: 0, ruffle: 0 };

export function buildRaptorMount(size = 1) {
  const form = battleRaptorForm();
  const model = buildTheropod(form, SICKLE_FORM, U, {
    stand: 1.7, wide: 1, arm: holdWing,
    feet: { lift: 0.2, hang: 0.3, soft: 0.03, stride: 0.86, stay: [0.62, 0.27], roll: 0.9, sinks: 11, busy: { test: () => false }, air: { test: () => false } },
  });
  hangSickle(model, form, { wing: 0.82 });
  const { chest } = model.parts;
  const { at: hung, tread } = RAPTOR_IRON;
  model.irons = [1, -1].map((side) => {
    const g = new THREE.Group();
    g.position.set(side * hung[0] * U, hung[1] * U, hung[2] * U);
    const iron = new THREE.Mesh(form.geos.iron.solid, model.mat);
    iron.castShadow = true;
    iron.userData.sharedGeo = true;
    g.add(iron);
    chest.add(g);
    return g;
  });
  model.tris = form.tris;
  // Its bit is on the head, which is drawn bigger than the rest of it.
  model.bit = (s) => new THREE.Vector3(s * 2.05 * U, -0.6 * U, 2.6 * U);
  hostMount(model, {
    pose: poseRidden, ways: WAYS, habits: HABITS, scale: SCALE * size,
    seat: [chest, 0, RAPTOR_SEAT.y * U, RAPTOR_SEAT.z * U], rest: [chest, 0.9 * U, 9.6 * U, 2.6 * U], nose: new THREE.Vector3(0, 0.2 * U, 11.4 * U),
  });
  const { seat } = model;
  model.stirrups = [-1, 1].map((s) => new THREE.Vector3(s * hung[0] * U, seat.y + (hung[1] + tread - RAPTOR_SEAT.y) * U, seat.z + (hung[2] - RAPTOR_SEAT.z) * U));
  return model;
}

/** Its pose this frame, under a rider or waiting for one. */
function poseRidden(m, dt, r) {
  const { parts: p, irons } = m.model;
  const B = (m.sickle ||= { v: { ...REST, ...MORE }, yaw: 0, tilt: 0, out: 0, low: 0, crest: { x: 0.2, v: 0 }, fan: { x: 0, v: 0 }, wings: [{ x: 0, v: 0 }, { x: 0, v: 0 }], brake: { x: 0, v: 0 }, iron: { x: 0, v: 0 }, wing: { open: [0, 0], drag: [0, 0], crest: 0.2, fan: 0, ruffle: 0 } });
  const { t, fast, slope } = r;
  const C = carriage(m, dt, { t: t + 30, breaths: 2.6, every: 1.9 });
  C.t = t;
  const { pace, run, a } = C;
  // At a run its feet skim: picked up high, a leg that quick would snap shut under it.
  m.model.walk.lift = lerp(0.2, 0.11, run);
  // It carries its rider: its back is steadier than a wild one's.
  C.yaw0 *= 0.5;
  C.roll *= 0.6;
  C.pitch *= 0.7;
  const v = B.v;
  Object.assign(v, REST, MORE);

  /* As it goes: upright at a walk, long and low as it runs. Pulled up, it sits back on its hips. */
  const brake = spring(B.brake, max(0, -r.acc) * ramp(1, 4, m.v + 2), 90, 13, dt);
  const push = max(0, r.acc);
  B.low += (0.4 + 0.5 * run + 0.3 * fast - B.low) * soon(dt, 6);
  B.out += (0.14 * pace + 0.4 * run + 0.6 * fast - B.out) * soon(dt, 6);
  v.low = B.low + 1.7 * brake + 1.3 * push;
  v.out = B.out - 0.5 * brake;
  v.pitch = 0.05 * run + 0.06 * fast + 0.06 * push - 0.22 * brake - slope * 0.5;
  v.fwd = -0.1 * brake;
  v.neck = -0.14 * C.high * C.still - 0.12 * brake - 0.04 * (1 - pace);
  v.crest = lerp(0.24, 0.04, run);
  v.tail = 0.05 + 0.1 * run - 0.2 * brake + slope * 0.3;
  v.roll = clamp(-r.turn * 0.04 * (pace + run), -0.16, 0.16);
  v.jaw = 0.1 + 0.14 * fast + C.tired * (0.08 + 0.06 * C.breath);
  // Its head goes from one thing to another all at once, and is held still between, tipped to bring one eye round; into a turn, it looks where it is going.
  B.yaw += (C.yaw * 1.1 + clamp(r.turn * 0.2, -0.5, 0.5) * pace - B.yaw) * soon(dt, 18);
  B.tilt += (C.tilt * 2.6 - B.tilt) * soon(dt, 18);
  const own = r.on * (r.way && r.way !== WAYS.stand ? 1 : 0);
  B.own = (B.own || 0) + (own - (B.own || 0)) * soon(dt, 5);
  v.yaw = B.yaw * (1 - 0.8 * B.own);
  v.tilt = B.tilt * (1 - 0.8 * B.own);
  v.head = 0.08;
  if (r.way && r.on > 0) {
    const w = (B.w ||= {});
    Object.assign(w, REST, MORE);
    const c = (B.c ||= { gone: r.gone, cried: false });
    r.way(w, r.s, r.side, c);
    for (const n in w) {
      if (n === 'tapping') v[n] = w[n];
      else if (n === 'crest' || n === 'fan' || n === 'jaw') v[n] = max(v[n], w[n] * r.on);
      else v[n] += w[n] * r.on;
    }
    if (r.way === WAYS.preen) v.crest *= 1 - during(r.s, 0.4, 5.6, 0.7);
  }
  // As it walks its head is thrown forward and held, step by step, like any bird's.
  v.out += sin(2 * a + 0.9) * 0.2 * pace * (1 - run);
  v.neck += sin(2 * a + 0.5) * 0.05 * pace * (1 - run);
  v.tilt += v.shake * sin(t * 38) * 0.5;
  v.roll += v.shake * sin(t * 38 - 0.9) * 0.035;
  v.twist += v.shake * sin(t * 38 - 0.5) * 0.035;
  v.wag = v.shake * sin(t * 38 - 1.6) * 0.8;
  v.jaw += v.cry * 0.05 * sin(t * 50);

  /* Its wings: shut under its rider's knees until they are wanted. */
  const turning = clamp(r.turn / 4, -1, 1) * pace;
  const base = v.open + 0.95 * brake + 0.3 * push + 0.2 * abs(turning) + 0.04 * fast;
  const lift = v.grab + 0.42 * brake + v.shake * sin(t * 40) * 0.3 + v.cry * sin(t * 9) * 0.12 + brake * sin(t * 21) * 0.14;
  const w = B.wing;
  p.arms.forEach((arm, i) => {
    const side = i ? -1 : 1;
    const at = spring(B.wings[i], clamp(base + side * (v.one + turning * 0.42), 0, 1), 130, 17, dt);
    const up = lift - (side * v.one > 0.05 ? 0.1 : 0);
    arm.to = [at, up];
    // The feathers trail behind the beat.
    const was = arm.was ?? up;
    const speed = dt > 1e-4 ? clamp((up - was) / dt, -14, 14) : 0;
    arm.was = up;
    w.drag[i] += (speed * 0.32 - w.drag[i]) * soon(dt, 24);
    w.open[i] = clamp(at, 0, 1.08);
  });
  const { shake, cry, ruffle, crest, fan, tap, tapping } = v;
  carryTheropod(m, dt, C, v);
  w.crest = spring(B.crest, max(crest, 0.9 * brake, 0.2 + 0.4 * (C.what > 0.6 ? 1 - ramp(0, 0.5, C.into) : 0) - run), 170, 14, dt);
  w.fan = spring(B.fan, max(fan, brake, 0.4 * abs(turning), 0.1 * run), 120, 15, dt);
  w.ruffle = max(shake, cry * 0.3, ruffle * 0.4, brake * 0.4, fast * 0.12);
  setQuills(m.model, w, t % 1000, clamp(r.turn, -3, 3) * 0.1);
  p.sickles.forEach((s, i) => ease(s, -0.12 * brake + 0.72 * (i === (tapping > 0 ? 0 : 1) ? tap : 0), 0, 0, soon(dt, 40)));

  /* The irons swing when nobody has a foot in them. */
  const swing = r.ridden ? 0 : spring(B.iron, clamp(r.acc * 0.5 + pace * sin(2 * a) * 0.16, -0.5, 0.5), 60, 4, dt);
  irons.forEach((g, i) => g.rotation.set(swing - p.chest.rotation.x - p.body.rotation.x, 0, (i ? -1 : 1) * 0.02));
  return 0;
}
