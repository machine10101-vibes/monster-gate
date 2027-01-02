import * as THREE from 'three';
import { lerp, soon, spring } from './beastMoves.js';
import { drape } from './drape.js';
import { dropHeld, fallFighter, hangCloth, makeFighter, poseFighter, stance, strokePose } from './fighterMoves.js';
import { hangForm } from './formRig.js';
import { BONES, MAN_U } from './manForm.js';

/**
 * The rig for whatever is made like a man (its pieces carved over src/entities/manForm.js, its feet, blows and fall the
 * fighter's of src/entities/fighterMoves.js).
 *
 * `buildMan(form, look)`: `form` has the pieces hips, chest, head, armL/R, foreL/R, handL/R, thighL/R, shinL/R, footL/R, and
 * maybe a jaw; `look`: { held: the piece in his fist, shield: the piece on his other arm, second: that is another weapon, skirts: the piece that bends with
 * his legs, bones: any that differ, unit: how many metres one of the form's units is, cloths: { part: how it drapes } for other cloth on him, extra(parts, joint): whatever else
 * hangs on him, toes: where on his foot they are jointed, for one that goes on them (then `bones.sole` is how high his heel stands), burns: his glowing parts are lit on their own (`model.fire`), kind: how he goes about it (below) }.
 *
 * A kind: { calm, up, run: his stance about his business, hunting, and at a run; habits; blows: { name: [coil, end, how] };
 * stagger; beat; fall; time(s, wind, blow): when in the blow he is, for one who does not go evenly through it; after(stand, m, dt, s): what he does once a blow is over, laid on his stance; each(m, dt, C, s, wind, blow): anything of his own }.
 */
const { sin, max, min } = Math;

export function buildMan(form, look) {
  const B = { ...BONES, ...look.bones };
  const U = look.unit || MAN_U;
  const fire = look.burns ? new THREE.MeshBasicMaterial({ vertexColors: true }) : undefined;
  const { mat, joint } = hangForm(form, 1, undefined, fire);
  // Joints are given in units; the carved pieces are in metres already.
  const hang = (parent, [x, y, z], id) => joint(parent, [x * U, y * U, z * U], id);
  const root = new THREE.Group();
  const hip = hang(root, [0, B.hip, 0], 'hips');
  const body = hang(hip, [0, B.waist, 0], 'chest');
  const head = hang(body, B.neck, 'head');
  const parts = { hip, body, head, jaw: null };
  if (form.geos.jaw) parts.jaw = hang(head, look.jaw || [0, 2, 0], 'jaw');
  const at = ([x, y, z], s) => [x * s, y, z];
  for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
    const arm = hang(body, at(B.shoulder, s), `arm${k}`);
    const elbow = hang(arm, [0, -B.arm, 0], `fore${k}`);
    const hand = hang(elbow, [0, -(s > 0 || look.fists ? B.grip : B.wrist), 0], `hand${k}`);
    const leg = hang(hip, at(B.leg, s), `thigh${k}`);
    const knee = hang(leg, [0, -B.thigh, 0], `shin${k}`);
    const foot = hang(knee, [0, -B.shin, 0], `foot${k}`);
    if (look.toes) parts[`toes${k}`] = hang(foot, look.toes, `toes${k}`);
    Object.assign(parts, { [`arm${k}`]: arm, [`elbow${k}`]: elbow, [`hand${k}`]: hand, [`leg${k}`]: leg, [`knee${k}`]: knee, [`foot${k}`]: foot });
  }
  // What he holds goes through the middle of his fist, its point up along y.
  parts.hand = hang(parts.elbowR, [0, -B.grip, 0], look.held || null);
  parts.hand.name = 'hand';
  parts.sword = parts.hand;
  if (look.shield) parts.shield = hang(parts.elbowL, [0, -B.grip, 0], look.shield);
  if (look.skirts) parts.skirts = hang(hip, look.skirtsAt || [0, 0, 0], look.skirts);
  look.extra?.(parts, hang);
  const model = { root, mat, parts, body, fire };
  model.joints = { legs: [{ foot: parts.footL }, { foot: parts.footR }], hands: [{ g: parts.handL, grip: false }, { g: parts.handR, grip: true }] };
  const cloth = [];
  parts.skirts?.traverse((o) => { if (o.isMesh) cloth.push(drape(o, { top: (look.skirtTop ?? -1.5) * U, legs: [-B.leg[0] * U, B.leg[0] * U], stiff: 74, damp: 7, ...look.hem, long: look.hem?.long ? { thigh: B.thigh * U, shin: B.shin * U, ...look.hem.long } : null })); });
  for (const [k, o] of Object.entries(look.cloths || {})) parts[k].traverse((n) => { if (n.isMesh) cloth.push(drape(n, { legs: [-B.leg[0] * U, B.leg[0] * U], ...o, top: o.top * U })); });
  makeFighter(model, {
    weapon: look.held ? { node: parts.hand, off: Math.PI / 2, roll: 'y', way: 1, grip: 0.4, wrist: true, ...look.weapon } : null,
    shield: parts.shield, second: !!look.second, jaw: parts.jaw, ears: [parts.earL, parts.earR].filter(Boolean), hip, drapes: cloth, wide: 0.03, lift: 0.17, stride: 1, sole: look.toes ? B.sole * U : undefined, ...look.gait,
  });
  model.kind = look.kind;
  const still = { model, obj: root, t: 0, phase: 0, state: 'stand', baseScale: 1, avx: 0, avz: 0, yaw: 0 };
  poseFighter(still, 1, look.kind.calm, { t: 0, rate: 60 });
  // A picture of one is taken as it is built: the cloth lies over the knees from the first.
  for (let i = 0; i < 3; i++) hangCloth(still, 0.1);
  return model;
}

/**
 * His pose this frame. `s`: seconds from the landing of the blow he is in (below zero while he winds up), or null; `wind`:
 * how long its windup is; `blow`: which of his it is. `track(stand)`: the whole pose, from how he would be standing, for one with
 * more to it than a coil and a stroke (a boss's signature attack); null when he is in none.
 */
export function poseMan(m, dt, { t, hk = 0, look = 0, s = null, wind = 0.55, blow = null, track = null }) {
  const O = m.model.kind;
  // One that has no feet to go on goes its own way.
  if (O.goes) return O.goes(m, dt, { t, hk, look, s, wind, blow });
  const st = m.state || 'idle';
  const B = (m.man ||= { up: 0 });
  const calmly = /^(idle|wander)$/.test(st);
  B.up += ((calmly ? 0 : 1) - B.up) * soon(dt, 5);
  const stand = {};
  for (const k in O.calm) stand[k] = lerp(O.calm[k], O.up[k], B.up);
  O.after?.(stand, m, dt, s);
  const how = s != null && O.blows[blow];
  const hot = !!how && s < (how[2].hold ?? 0.24) + (how[2].back ?? 0.5);
  const reeling = st === 'stagger';
  const tracked = reeling ? null : track?.(stand);
  const T = tracked || (reeling ? O.stagger : hot ? strokePose(stand, how, O.time ? O.time(s, wind, blow) : s, wind) : stand);
  const C = poseFighter(m, dt, T, {
    t, hk, look, calm: hot || reeling || tracked ? 0 : 1, rate: reeling ? 16 : tracked ? 45 : hot ? 16 + 60 * min(1, max(0, (s + wind) / 0.14)) : 10, habits: O.habits, run: O.run, slouch: 0.08, ...O.beat,
  });
  C.hk = hk;
  O.each?.(m, dt, C, hot ? s : null, wind, blow);
  return C;
}

/** Things that hang from him and swing after him, each on a spring: { x, z } and how they were left. */
export function swing(m, key, o, dt, { x = 0, z = 0, stiff = 70, damp = 6, rest = [0, 0, 0] } = {}) {
  const S = ((m.swings ||= {})[key] ||= { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } });
  o.rotation.set(rest[0] + spring(S.x, x, stiff, damp, dt), rest[1], rest[2] + spring(S.z, z, stiff, damp, dt));
}

/** What the air and his own steps do to something hanging from him: [back and forth, side to side], for `swing`. */
export function drift(m, C, t, by = 1) {
  const v = min(5, Math.hypot(m.avx || 0, m.avz || 0));
  return [0.13 * v * by + sin(C.a * 2) * 0.1 * C.pace * by + (m.fighting?.sag.x || 0) * 0.8, sin(C.a) * 0.14 * C.pace * by + sin(t * 1.9) * 0.03 - (m.yawRate || 0) * 0.08 * by];
}

/** Struck down. */
export function fallMan(m, dt, u, side) {
  const { kind: O, parts: p, fighter: F } = m.model;
  const how = O.fall || {};
  // One who has something to see to first falls `first` seconds after he was struck: until then `sees` has him.
  const { first = 0 } = how;
  const D = u < first ? O.sees(m, dt, u, side) : fallFighter(m, dt, u - first, side, first ? { ...how, down: how.down - first } : how);
  if (F.weapon && how.drop !== null) dropHeld(m, p.hand, dt, u, how.drop);
  O.fallen?.(m, dt, u, D);
  return D;
}
export { stance };
