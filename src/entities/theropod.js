import * as THREE from 'three';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { clamp, ease, falling, lerp, ramp, soon, spring } from './beastMoves.js';
import { ownPhase } from './monsterDice.js';

/**
 * A beast that runs on two legs with its tail out behind it to balance its head: the Battle Raptor (src/entities/raptor.js)
 * and the Tyrant Rex (src/entities/trex.js). They hang together alike and are balanced alike; what each does with
 * itself is its own.
 *
 * `F` says where the pieces hang, as in src/entities/raptorForm.js. It stands on its toes, so the foot leans over them
 * (`toes` in src/entities/footfall.js). Its hips are the root of it: it tips forward and back about them.
 */
const { sin, max, min } = Math;

export function buildTheropod(form, F, U, { stand = 1.6, wide = 1, feet = {}, arm: hold = null } = {}) {
  const { mat, joint } = hangForm(form, U);
  const root = new THREE.Group();
  const at = ([x, y, z], side = 1) => [x * side, y, z];
  const sided = (make) => [1, -1].map((side) => make(side, side > 0 ? 'L' : 'R'));
  const body = joint(root, F.hips, 'hips');
  const chest = joint(body, F.chest, 'chest');
  const neck = joint(chest, F.neck, 'neck');
  const nape = F.nape ? joint(neck, F.nape, 'nape') : null;
  const head = joint(nape || neck, F.head, 'head');
  head.scale.setScalar(F.big);
  const jaw = joint(head, F.jaw, 'jaw');
  const crest = F.crest ? joint(head, F.crest, 'crest') : null;
  const arms = sided((side, s) => {
    const up = joint(chest, at(F.arm, side), `arm${s}`);
    const fore = joint(up, [0, -F.fore, 0], `fore${s}`);
    return { up, fore, hand: joint(fore, [0, -F.hand, 0], `hand${s}`), side };
  });
  const sickles = [];
  const legs = sided((side, s) => {
    const hip = joint(body, at(F.thigh, side), `thigh${s}`);
    const knee = joint(hip, [0, -F.shank, 0], `shank${s}`);
    const foot = joint(knee, [0, -F.hock, 0], `meta${s}`);
    const toes = joint(foot, F.toes, `toes${s}`);
    if (F.sickle) sickles.push(joint(toes, at(F.sickle, side), `sickle${s}`));
    return { hip, knee, foot, toes, bend: 1, sole: (F.pad - F.toes[1]) * U, toe: F.toes[2] * U, heel: 0 };
  });
  const tail = [joint(body, F.tail, 'tailA')];
  for (let i = 0; i < F.tails.length - 1; i++) tail.push(joint(tail[i], [0, 0, -F.tails[i]], `tail${'BCDEF'[i]}`));
  const model = { root, body, mat, U, F, parts: { body, chest, neck, nape, head, jaw, crest, arms, tail, sickles, legs: legs.map((l) => l.hip), strikers: legs.map((l) => ({ node: l.toes, kind: 'claw' })) } };
  giveFeet(model, { legs, heels: false, ...feet });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(L.rest.x * wide, (F.pad - F.toes[1]) * U, (stand - F.toes[2]) * U);
    poseFoot(model, i);
  });
  // One whose arms are wings holds them in its own way.
  if (hold) model.holdArm = hold;
  arms.forEach((a) => (hold || holdArm)(a, 0, 0, 0, 1));
  jaw.rotation.x = 0.16;
  return model;
}

/** An arm: folded against its breast, thrown `open`, or reaching out in front of it to `grab`. */
export function holdArm({ up, fore, hand, side }, open, grab, swing, k) {
  ease(up, 0.62 - 0.9 * open - 1.3 * grab + swing, side * -0.1 * grab, side * (0.12 + 0.62 * open + 0.1 * grab), k);
  ease(fore, -1.72 + 0.75 * open + 1.1 * grab - max(0, swing) * 0.4, 0, side * -0.2 * open, k);
  ease(hand, 0.5 - 0.7 * open - 0.5 * grab, 0, side * -0.25 * open, k);
}

/**
 * Its whole carriage this frame, from a handful of named numbers in `v`. Its body: low (units), pitch (nose down), twist (to
 * its left), roll, fwd and shift (metres forward, and to its left). Its neck: neck (down) and out (0 folded back as it stands, 1 thrown out level), head (nose
 * down), yaw and tilt of its look; jaw. Its arms: open, grab. Its tail: tail (up), wag (to its right). Its feet, in metres
 * from where they stand: Lx Ly Lz and Rx Ry Rz, `t` how far the toes tip down.
 */
export function carryTheropod(m, dt, C, v, { hit = false, stiff = 1 } = {}) {
  const { parts: p, walk: W, U, F } = m.model;
  const S = (m.carried ||= { wag: { x: 0, v: 0 }, lift: { x: 0, v: 0 } });
  const { pace, run, a } = C;
  const k = soon(dt, (hit ? 40 : 22) * stiff);
  const pitch = v.pitch + C.pitch;
  const twist = v.twist + C.yaw0;

  const b = p.body;
  b.position.y += ((F.hips[1] - v.low) * U + C.rise - b.position.y) * soon(dt, 30 * stiff);
  b.position.z += (F.hips[2] * U + v.fwd - b.position.z) * k;
  // A heavy one goes over each foot as its weight comes on it.
  b.position.x += (v.shift - Math.cos(a - 0.36 * Math.PI) * (F.sway || 0) * U * pace - b.position.x) * k;
  ease(b, pitch, twist, v.roll + C.roll, k);
  // Its breast is held back against the swing of its hips.
  const sigh = C.breath * (0.012 + 0.02 * C.tired);
  p.chest.scale.set(1 + sigh, 1 + sigh * 0.7, 1);
  ease(p.chest, v.arch - C.pitch * 0.8, -C.yaw0 * 1.8 + v.twist * 0.25, -C.roll * 1.5 - v.roll * 0.4, k);

  /* Its neck and head: the look shared out along them, its eyes kept level whatever its body does. */
  const lean = pitch + v.arch;
  const yaw = v.yaw - v.twist * 0.9;
  const kn = soon(dt, (hit ? 40 : 15) * stiff);
  const long = p.nape ? 1 : 1.9;
  const n1 = v.neck * 0.6 * (p.nape ? 1 : 1.6) + v.out * 0.52 * long - lean * 0.45;
  const n2 = p.nape ? v.neck * 0.4 + v.out * 0.5 - lean * 0.3 : 0;
  ease(p.neck, n1, yaw * (p.nape ? 0.32 : 0.5), v.tilt * 0.3, kn);
  if (p.nape) ease(p.nape, n2, yaw * 0.34, v.tilt * 0.3, kn);
  ease(p.head, v.head - n1 - n2 - lean + v.neck * 0.8 + C.nod * 0.3, yaw * (p.nape ? 0.4 : 0.5), v.tilt * 0.6 - v.roll * 0.4, kn);
  p.jaw.rotation.x += (v.jaw - p.jaw.rotation.x) * soon(dt, hit ? 60 : 20);

  /* Its tail balances it: up as its head goes down, swung out of every turn, and trailing after its hips as it goes. */
  const lift = spring(S.lift, v.tail - pitch * 0.55, 70 * stiff, 11 * stiff, dt);
  const whip = hit ? 3 : 1;
  const wag = spring(S.wag, v.wag - clamp(m.yawRate || 0, -3, 3) * 0.13 - v.twist * 0.6, 60 * stiff * whip, 9 * stiff * Math.sqrt(whip), dt);
  const share = 4 / p.tail.length;
  p.tail.forEach((s, i) => {
    const far = i / (p.tail.length - 1);
    const wave = sin(a - 0.6 - i * 0.75) * (0.05 + 0.05 * far) * pace * (1 - 0.35 * run) + sin(C.t * 0.8 - i * 0.7 + ownPhase(m)) * 0.05 * (0.4 + far) * (1 - pace);
    ease(s, (F.curl?.[i] ?? 0) + lift * 0.3 * share + sin(2 * a - i * 0.8) * 0.02 * pace, (wag * (0.24 + 0.12 * far) + wave) * share - (i ? 0 : C.yaw0 * 1.4), 0, soon(dt, 26));
  });

  const swing = sin(a) * 0.12 * pace;
  const hold = m.model.holdArm || holdArm;
  p.arms.forEach((arm, i) => hold(arm, v.open, v.grab, (i ? -swing : swing) + C.breath * 0.03, soon(dt, hit ? 34 : 14)));
  W.legs.forEach((L, i) => {
    const s = i ? 'R' : 'L';
    poseFoot(m.model, i, v[`${s}x`] || 0, v[`${s}y`] || 0, v[`${s}z`] || 0, v[`${s}t`] || 0);
  });
}
/** Every number `carryTheropod` reads, at rest. */
export const REST = { low: 0, pitch: 0, twist: 0, roll: 0, fwd: 0, shift: 0, arch: 0, neck: 0, out: 0, head: 0, yaw: 0, tilt: 0, jaw: 0, open: 0, grab: 0, tail: 0, wag: 0 };

/**
 * Struck down: its legs go from under it, it pitches onto its breast and over on its side, kicking, its tail coming down
 * last. `over` seconds to fall, `lie` how high the middle of it lies and `hop` how far it is thrown up on the way, in units; `sag` how
 * far its tail comes down to the ground, and `gather` how far the leg that is under it is drawn in. Returns how far its middle is off the ground.
 */
export function fallTheropod(m, dt, u, side, { over: secs = 0.6, lie = 4.4, out = 11, hop = 5, sag = 1, gather = 0 } = {}) {
  const { root, parts: p, walk: W, U, F } = m.model;
  const f = falling(u, secs);
  const k = soon(dt, 9 / secs);
  const over = min(1, f.over);
  const drop = f.buckle * (1 - over);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  b.position.y += (lerp(F.hips[1] * (1 - 0.34 * f.buckle), out, over) * U - b.position.y) * k;
  b.position.z += (F.hips[2] * U + 2 * U * f.buckle - b.position.z) * k;
  b.position.x -= b.position.x * k;
  ease(b, 0.3 * drop, 0, 0, k);
  p.chest.scale.set(1, 1, 1);
  ease(p.chest, 0.06 * f.limp, side * -0.05 * f.limp, 0, k);
  const back = lerp(-0.5, 0.18, ramp(0, 1, f.limp));
  ease(p.neck, back, side * -0.08 * f.limp, 0, k);
  if (p.nape) ease(p.nape, back * 0.8, side * -0.06 * f.limp, 0, k);
  ease(p.head, lerp(-0.4, 0.12, f.limp), side * 0.04 * f.limp, side * -0.1 * f.limp, k);
  p.jaw.rotation.x += (lerp(0.95, 0.42, f.limp) - p.jaw.rotation.x) * k;
  p.tail.forEach((s, i) => {
    const flick = Math.exp(-max(0, u - secs) * 2.6) * sin(u * 9 - i * 0.9) * 0.12 * over;
    ease(s, lerp(0.16, 0.04 - 0.03 * i, f.limp) + flick * 0.4, side * (0.07 + 0.02 * i) * sag * f.limp + flick, 0, k);
  });
  p.arms.forEach((arm, i) => (m.model.holdArm || holdArm)(arm, 0.5 * (1 - f.limp) + 0.15, (i ? 1 : -1) === side ? 0.1 : 0.34 * f.limp, sin(u * 15 + i * 2) * 0.2 * f.kick, k));
  W.legs.forEach((L, i) => {
    // They fold under it where they stand, until it is over on its side.
    if (over < 0.22) return poseFoot(m.model, i);
    const kick = sin((u * 11) / secs + i * 2.6) * f.kick * 0.5;
    const upper = (i ? -1 : 1) === side ? 1 : 0;
    const tuck = 1 - ramp(0.7, 1, over);
    ease(L.hip, -0.75 + 0.4 * upper + kick * (1 - tuck) - 0.4 * tuck, 0, (1 - upper) * side * gather, k);
    ease(L.knee, 1.15 - 0.3 * upper + max(0, -kick) * 0.8 + 0.8 * tuck, 0, 0, k);
    ease(L.foot, -0.65 - 0.2 * tuck, 0, 0, k);
    ease(L.toes, 0.55, 0, 0, k);
  });
  return (over * lie + hop * Math.sqrt(max(0, sin(over * Math.PI)))) * U;
}
