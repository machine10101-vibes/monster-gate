import { Group, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { clamp, ease, lerp, ramp, soon, spring } from '../../beastMoves.js';
import { fallApart } from '../../boneFall.js';
import { poseFoot } from '../../footfall.js';
import { looseChain, swingChain } from '../../looseChain.js';
import { monsterEvents } from '../../monsterDice.js';
import { lowest } from '../../onFloor.js';
import { buildWolf, poseWolf } from '../../wolfRig.js';
import { makeCritter } from '../critter.js';
import { KENNEL, kennelHoundForm } from '../kennelHoundForm.js';
import { LOOKS, drip, edge, scatter, tone } from '../looks.js';

/**
 * The Kennel Hound of Castle Sangrave (src/data/grandBestiary.js): how the wolves' rig (src/entities/wolfRig.js) goes under a starved coursing hound
 * (its pieces are in src/entities/grand/kennelHoundForm.js). Its head is below its shoulders, always, and weaves from side to side with its eyes left
 * where they were: on whoever it is after. It does not bark. It has three ways of going for a hunter:
 *
 *   pounce   flat to the floor, and along it: under the shield, with its head on its side
 *   bite     round and in from the side, at the ankle; and then it goes backwards with it
 *   snap     the empty collar at the far end of its chain comes round over its head, open, and shuts on what it finds; and that is pulled
 *
 * Left alone it sits up, ears forward, because it has heard the horn, and its tail goes, and it was not the horn; it lies down with its nose in the
 * collar where the other one was; it puts its head up to bay, and nothing comes; it scratches at its own, and the thorns are still there; it licks the
 * floor. Struck down it sinks on its belly, and its collar comes off at last. It lifts its head, and then it lays it down.
 */
const { abs, exp, floor, hypot, max, min, PI, sin, cos } = Math;
const U = 0.05;
const L = LOOKS.blood;
const { big, link, R: ROUND } = KENNEL;

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

/*
 * What the numbers mean is in src/entities/wolfRig.js; `cx`, `cy` and `cz` are what drags at the empty collar, to its left, up and forward, and `open`
 * how much wider than it hangs that stands.
 */
const POUNCE = [
  [-0.55, { low: 0.5 }],
  [-0.38, { low: 1.2, fwd: -0.4, arch: 0.34, neck: 0.2, head: -0.2, jaw: 0.1, tail: 0.3 }, 'out'],
  [-0.24, { low: 1.3, fwd: -0.5, arch: 0.42, neck: 0.14, head: -0.16, jaw: 0.3, tail: 0.4 }],
  [-0.12, { low: 0.7, fwd: 0.06, arch: -0.4, rear: 0.05, neck: -0.1, head: 0, jaw: 0.9, tail: 0.6, tilt: 0.3, Lx: 0.06, Ly: 0.24, Lz: 0.5, Lt: -0.4, Rx: -0.06, Ry: 0.18, Rz: 0.44, Rt: -0.4, Hz: -0.7, Hy: 0.12, Ht: 0.9 }, 'out'],
  [-0.02, { low: 0.9, fwd: 0.44, arch: -0.34, neck: 0.04, head: -0.12, tilt: 1, roll: 0.1, jaw: 1, tail: 0.7, Lx: 0.08, Ly: 0.2, Lz: 0.76, Lt: -0.3, Rx: -0.08, Ry: 0.16, Rz: 0.7, Rt: -0.3, Hz: -0.62, Hy: 0.14, Ht: 0.8 }],
  [0.04, { low: 1.1, fwd: 0.6, arch: -0.1, neck: 0.12, head: -0.2, tilt: 1.1, roll: 0.14, tail: 0.5, Lx: 0.1, Lz: 0.74, Lt: -0.2, Rx: -0.1, Rz: 0.7, Rt: -0.2, Hz: 0 }, 'in'],
  [0.12, { low: 1.2, fwd: 0.5, arch: 0.2, neck: 0.16, head: -0.24, tilt: 0.8, worry: 0.4, Lx: 0.1, Lz: 0.66, Lt: -0.16, Rx: -0.1, Rz: 0.62, Rt: -0.16, Hz: 0.16 }, 'out'],
  [0.34, { low: 1, fwd: 0.22, neck: 0.14, head: -0.2, tilt: 0.3, worry: 1, arch: 0.24, Lx: 0.06, Lz: 0.42, Rx: -0.06, Rz: 0.36, Hz: 0.1 }],
  [0.52, { low: 0.6, fwd: 0, neck: -0.06, head: -0.04, jaw: 0.4, arch: 0.1 }, 'out'],
  [0.9, {}],
];
const BITE = [
  [-0.55, {}],
  [-0.28, { low: 0.8, fwd: -0.24, twist: 0.5, neck: 0.1, head: -0.1, tilt: -0.3, jaw: 0.4, arch: 0.24 }, 'out'],
  [-0.12, { low: 0.95, fwd: -0.3, twist: 0.66, neck: 0.06, head: -0.06, tilt: -0.5, jaw: 0.9, arch: 0.3 }],
  [-0.03, { low: 1, fwd: 0.24, twist: -0.1, neck: 0.3, head: -0.3, tilt: 0.7, jaw: 1, arch: -0.16, Rz: 0.26, Ry: 0.08 }, 'in'],
  [0.03, { low: 1, fwd: 0.36, twist: -0.26, neck: 0.36, head: -0.34, tilt: 1.1, arch: -0.2, Rz: 0.4 }, 'lin'],
  // It has it; and it goes backwards with it, by jerks, sitting into every one of them.
  [0.12, { low: 0.9, fwd: 0.2, twist: -0.2, neck: 0.24, head: -0.2, tilt: 0.8, arch: 0.2, Lz: 0.2, Rz: 0.4 }, 'out'],
  [0.18, { low: 1.1, fwd: 0, twist: -0.16, neck: 0.1, head: -0.1, tilt: 0.7, arch: 0.34, worry: 0.5, Lz: 0.24, Rz: 0.4, Hz: 0.1 }, 'out'],
  [0.25, { low: 0.9, fwd: 0.04, twist: -0.1, neck: 0.16, head: -0.1, tilt: 0.6, arch: 0.24, worry: 0.5, Lz: 0.24, Rz: 0.4, Hz: 0.1 }],
  [0.32, { low: 1.1, fwd: -0.24, neck: 0, head: 0, tilt: 0.5, arch: 0.36, worry: 0.5, Lz: 0.2, Rz: 0.32, Hz: 0.12 }, 'out'],
  [0.5, { low: 0.6, fwd: -0.16, neck: 0, jaw: 0.6, tilt: 0.1, Lz: 0.06, Rz: 0.1 }, 'out'],
  [0.9, {}],
];
const SNAP = [
  [-0.55, {}],
  [-0.36, { low: 0.5, fwd: -0.12, twist: 0.5, roll: 0.08, neck: 0.2, head: -0.1, tilt: 0.3, jaw: 0.2, cx: 0.7, cy: 0, cz: -1.2, open: 0.2 }, 'out'],
  [-0.17, { low: 0.5, fwd: -0.2, twist: 0.62, roll: 0.12, neck: -0.3, head: 0.2, tilt: 0.4, jaw: 0.4, arch: 0.2, cx: 0.5, cy: 1.7, cz: -1.3, open: 0.7 }],
  [-0.07, { low: 0.3, fwd: 0.06, twist: 0, neck: -0.1, head: 0.06, jaw: 0.6, cx: 0, cy: 1.7, cz: 2.6, open: 0.9, Lx: 0.06, Lz: 0.14, Rx: -0.06, Rz: 0.1 }, 'in'],
  [0, { low: 0.44, fwd: 0.18, twist: -0.24, neck: 0.3, head: -0.2, jaw: 0.4, cx: 0, cy: 0.1, cz: 3.2, open: 0.9, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.16 }, 'lin'],
  [0.03, { low: 0.46, fwd: 0.18, twist: -0.24, neck: 0.3, head: -0.2, cx: 0, cy: 0, cz: 3.2, open: -1, Lx: 0.08, Lz: 0.2, Rx: -0.08, Rz: 0.16 }],
  // Shut. It sits back on the chain, and shakes it.
  [0.16, { low: 0.9, fwd: -0.24, neck: -0.24, head: 0.1, tilt: -0.3, arch: 0.36, cz: 2.4, open: -1, worry: 0.4, Lx: 0.08, Lz: 0.3, Rx: -0.08, Rz: 0.26, Hz: 0.12 }, 'out'],
  [0.36, { low: 1, fwd: -0.34, neck: -0.3, head: 0.14, tilt: 0.2, arch: 0.4, cz: 2, open: -1, worry: 0.8, Lx: 0.08, Lz: 0.34, Rx: -0.08, Rz: 0.3, Hz: 0.12 }],
  [0.44, { low: 0.7, fwd: -0.2, neck: -0.1, arch: 0.2, cz: 0.3, open: 0.4, Lx: 0.04, Lz: 0.14, Rx: -0.04, Rz: 0.12 }],
  [0.9, {}],
];

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** The horn; and that it was not. */
const HORN = within(0.1, 0.15, 0.5, 0.6);
const HEARS = { sit: 1, neck: (u) => 0.16 - 0.62 * HORN(u) + 0.3 * ramp(0.5, 0.64, u), head: (u) => 0.3 * HORN(u) - 0.1, prick: (u) => HORN(u), thump: within(0.2, 0.24, 0.42, 0.5), dim: (u) => 0.5 * ramp(0.54, 0.66, u) };
/** Down, with its nose in the collar that is empty; twice it gives that a push. */
const nudges = (u) => within(0.36, 0.38, 0.4, 0.44)(u) + within(0.5, 0.52, 0.54, 0.58)(u);
const MOURNS = { lie: 1, neck: (u) => 0.72 - 0.08 * nudges(u), head: (u) => -0.62 + 0.3 * nudges(u), fwd: (u) => 0.05 * nudges(u), cz: (u) => 0.55 * (1 - ramp(0.24, 0.3, u)) + 0.4 * nudges(u), dim: 0.55, still: 1 };
/** Up goes its head, and its jaws, three times; and there is not a sound. */
const bays = (u) => within(0.14, 0.2, 0.28, 0.32)(u) + within(0.34, 0.39, 0.46, 0.5)(u);
const BAYS = { sit: 1, neck: (u) => -0.95 * within(0.08, 0.18, 0.52, 0.6)(u), head: (u) => -0.5 * within(0.08, 0.18, 0.52, 0.6)(u) - 0.1 * bays(u), jaw: (u) => 0.95 * bays(u), gasp: bays };
/** At the iron with its hind foot, and then it finds the thorns again. */
const claws = (u) => (u > 0.1 && u < 0.34 && (u * 11) % 1 < 0.8 ? 1 : 0);
const hurts = within(0.355, 0.37, 0.56, 0.7);
const SCRATCHES = {
  sit: (u) => 1 - ramp(0.35, 0.39, u), tilt: (u) => -0.5 * (1 - ramp(0.34, 0.37, u)), neck: (u) => 0.2 + 0.1 * hurts(u), head: (u) => -0.1 * hurts(u), twist: (u) => 0.3 * (1 - ramp(0.34, 0.38, u)), low: (u) => 1.1 * hurts(u), arch: (u) => 0.3 * hurts(u), tail: (u) => -1 * hurts(u),
  claws, Kx: (u) => 0.24 * (1 - ramp(0.35, 0.39, u)), Ky: (u) => 1.1 * (1 - ramp(0.35, 0.39, u)), Kz: (u) => 0.84 * (1 - ramp(0.35, 0.39, u)), Kt: (u) => -0.7 * (1 - ramp(0.35, 0.39, u)), shivers: hurts,
};
const LICKS = { low: 1.1, neck: 0.66, head: -0.3, laps: within(0.12, 0.16, 0.56, 0.6), jaw: 0.24, scent: 0.5 };
const SHAKES = { low: 0.1, neck: 0.1, shake: 1 };

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

const LINKS = KENNEL.links;
function more(joint, model) {
  const p = model.parts;
  // Its neck reaches and its head turns on joints of their own as it weaves.
  p.reach = p.neck.parent;
  const over = (g) => { const by = new Group(); by.position.copy(g.position); g.position.set(0, 0, 0); g.parent.add(by); by.add(g); return by; };
  p.reach = over(p.neck);
  p.nod = over(p.head);
  p.tongue = joint(p.jaw, [0, 0.1 * big, 2 * big], 'tongue');
  // Its collar hangs from the pin at the top of it; the chain from the one half, and the house's silver from the other.
  const [s, c] = [sin(KENNEL.slope), cos(KENNEL.slope)];
  p.collar = joint(p.neck, [0, KENNEL.ring[1] + (ROUND - 0.9) * c, KENNEL.ring[2] - (ROUND - 0.9) * s], null);
  const halves = (on) => ['halfL', 'halfR'].map((id) => joint(on, [0, 0, 0], id));
  p.irons = halves(p.collar);
  p.tag = joint(p.irons[1], [-1.6, -2 * ROUND - 0.1, 0.9], 'tag');
  p.chain = [];
  for (let i = 0; i < LINKS; i++) p.chain.push(joint(i ? p.chain[i - 1] : p.irons[0], i ? [0, -link, 0] : [0.3, -2 * ROUND - 0.6, 0], 'chain'));
  // And at the end of that the other one.
  p.empty = joint(p.chain[LINKS - 1], [0, -link, 0], null);
  p.traps = halves(p.empty);
  p.far = joint(p.empty, [0, -link, 0], null);
  // As it is made, before it has swung: off the ground.
  p.empty.rotation.x = -0.9;
}
const ironsOf = (m) => (m.irons ||= { now: 0, weave: 0, hangs: 1, lit: 1, pull: null, gape: { x: 0.4, v: 0 }, sway: { x: 0, v: 0 }, tip: { x: 0, v: 0 }, loll: 0, prick: 0, rope: null, out: null });
const [_v, _w, _x, _y, _z] = Array.from({ length: 5 }, () => new Vector3());
const [_q, _m] = [new Quaternion(), new Matrix4()];

/** The chain, and the collar at the end of it: that is one piece, however the links lie. `pull`: what drags at it, across, up and ahead. */
function trails(m, F, dt, pull = null) {
  const { parts: p } = m.model;
  const size = m.obj?.scale.x || 1;
  const at = floorOf(m);
  F.rope ||= looseChain([...p.chain, p.empty, p.far], link * U, { drag: 5.5, thick: 0.09 });
  const [s, c] = [sin(m.obj.rotation.y), cos(m.obj.rotation.y)];
  const drags = pull ? [(c * pull[0] + s * pull[2]) * 100, pull[1] * 100, (-s * pull[0] + c * pull[2]) * 100] : [0, 0, 0];
  // Left to itself it comes to lie straight before it, whichever side it was flung to: the same for whoever comes along later.
  const loose = !pull?.[0];
  if (loose && F.rope.at) {
    const { [LINKS + 2]: end } = F.rope.at;
    const off = clamp(((end.x - m.obj.position.x) * c - (end.z - m.obj.position.z) * s) * -60, -40, 40);
    drags[0] += c * off;
    drags[2] -= s * off;
  }
  swingChain(F.rope, dt, { size, floor: at, pull: drags, body: [p.body, 0, -3 * U, 5 * U, 5.4 * U] });
  const { at: P } = F.rope;
  _v.subVectors(P[LINKS + 2], P[LINKS]);
  if (loose) { const aside = 0.8 * (_v.x * c - _v.z * s); _v.x -= aside * c; _v.z += aside * s; }
  // (One that comes straight down tips over away from it; and so does one that lies in a heap.)
  _v.x += 0.14 * s;
  _v.z += 0.14 * c;
  _v.normalize();
  // The whole of it stays out of the floor.
  const low = (at + 1.5 * U * size - p.empty.getWorldPosition(_w).y) / (2 * ROUND * U * size);
  if (_v.y < low) { const flat = hypot(_v.x, _v.z) || 1; const y = clamp(low, -1, 1); const k = Math.sqrt(max(0, 1 - y * y)) / flat; _v.set(_v.x * k, y, _v.z * k); }
  // Where it lies, it lies flat; where it hangs, it hangs as the chain is turned.
  p.empty.parent.getWorldQuaternion(_q);
  const flat = ramp(0.15, 0.6, hypot(_v.x, _v.z));
  _z.set(0, 0, 1).applyQuaternion(_q).multiplyScalar(1 - flat);
  _z.y += flat;
  _y.copy(_v).negate();
  _x.crossVectors(_y, _z).normalize();
  _z.crossVectors(_x, _y);
  p.empty.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).premultiply(_q.invert());
}
const floorOf = (m) => m.y || 0;
/** Its tail lies along the floor where it comes to it, and does not go in. */
function sweeps(m) {
  const { root, parts: p } = m.model;
  p.tail.forEach((g, i) => {
    for (let n = 0; n < 3; n++) {
      const low = lowest(root, [g]) + root.position.y;
      if (low > 0) return;
      g.rotation.x += Math.asin(min(0.9, (0.01 - low) / (KENNEL.tails[i] * U)));
    }
  });
}
/** How far either half of a collar stands out from the other. */
const opens = ([a, b], by) => { a.rotation.z = by; b.rotation.z = -by; };

const REST = 0.42;
/** What it does besides what a wolf does (src/entities/wolfRig.js calls it once that is done). */
function act(m, { B, C, hit, P, t, dt, run, calm, own, dist }) {
  const { parts: p, flame } = m.model;
  const F = ironsOf(m);
  const v = (k) => P[k] || 0;
  // World 1's clock, if that is what drives it.
  F.now = m.lookPhase == null ? F.now + dt : t + (m.phase || 0);
  const T = F.now;
  const s = hit ? hit.s : null;
  const jolt = m.hitT > 0 ? clamp(m.hitT / 0.34, 0, 1) : 0;

  /* Its head goes from side to side, low, and its eyes stay where they are. */
  F.weave += ((calm || hit ? 0 : 1 - 0.7 * run) - F.weave) * soon(dt, 5);
  const w = sin(T * 2.3) * F.weave;
  // Lower than its shoulders, whatever it is about.
  F.hangs += ((hit || own ? 0 : calm ? 1 : 0.3) - F.hangs) * soon(dt, 4);
  const shivers = own ? v('shivers') : 0;
  p.reach.rotation.set(0.46 * F.hangs + 0.05 * F.weave * cos(T * 4.6), 0.34 * w + 0.03 * shivers * sin(T * 50), 0.1 * w);
  p.nod.rotation.set(-0.24 * F.hangs, -0.4 * w, -0.16 * w);

  /* It is all ribs, and they go. */
  p.body.scale.x *= 1 + 0.035 * C.breath + 0.02 * shivers * sin(T * 44);

  /* Its ears are laid back, or forward, if it thinks it has heard something; its tail on the floor. */
  F.prick += ((own ? v('prick') : 0) - F.prick) * soon(dt, 16);
  p.ears.forEach((e, i) => { e.rotation.x = lerp(e.rotation.x - 0.5, 0.5, F.prick); e.rotation.z = lerp(e.rotation.z, (i ? 1 : -1) * 0.1, F.prick); });
  const thump = own ? v('thump') : 0;
  if (thump > 0.01) p.tail[0].rotation.y = lerp(p.tail[0].rotation.y, 0.6 * sin(T * 17), thump);

  /* Its tongue: out at the side of it as it pants, and on the floor. */
  const laps = own ? v('laps') : 0;
  const beat = (T * 2.6) % 1;
  F.loll += (max(0.8 * laps, C.tired * 0.9, calm && !own ? 0.35 : 0) * (hit ? 0 : 1) - F.loll) * soon(dt, 8);
  p.tongue.rotation.set(0.04 + 0.14 * F.loll + 0.12 * laps * sin(beat * 2 * PI), 0.34 * F.loll * (1 - laps), 0);
  p.tongue.scale.z = 0.8 + 0.7 * F.loll + 0.3 * laps * sin(beat * 2 * PI);
  if (laps > 0.01) p.jaw.rotation.x = lerp(p.jaw.rotation.x, 0.28 + 0.12 * sin(beat * 2 * PI), laps);

  /* Its collar is too big for it, and goes about on its neck; and the empty one hangs half open, for the catch of it is broken. */
  const rattle = own ? v('shake') : 0;
  const sway = spring(F.sway, clamp((m.yawRate || 0) * -0.12, -0.4, 0.4) + 0.3 * rattle * sin(T * 31) - 0.1 * w, 90, 7, dt);
  const tip = spring(F.tip, 0.1 * run * sin(C.a * 2) - 0.36 * p.neck.rotation.x - 0.4 * jolt + (hit ? 0.2 * v('jaw') : 0), 110, 9, dt);
  p.collar.rotation.set(-KENNEL.slope + clamp(tip, -0.35, 0.35), 0, clamp(sway, -0.4, 0.4));
  p.tag.rotation.set(clamp(-2.4 * tip, -0.8, 0.8), 0, clamp(-sway, -0.5, 0.5));
  const gape = spring(F.gape, max(0, REST + v('open') + 0.2 * rattle), v('open') < 0 ? 5200 : 260, v('open') < 0 ? 130 : 13, dt);
  opens(p.traps, clamp(gape, 0, 1.4));
  opens(p.irons, 0);
  F.pull = v('cx') || v('cy') || v('cz') ? [v('cx'), v('cy'), v('cz')] : null;

  /* Its eyes. */
  const rouse = hit ? 0.5 * ramp(-0.5, -0.1, s) * (1 - ramp(0.1, 0.5, s)) : 0;
  F.lit += ((calm ? 0.86 : 1.1) + rouse - (own ? v('dim') : 0) - 0.5 * jolt - F.lit) * soon(dt, 12);
  flame.color.setScalar(max(0.05, F.lit));

  if (hit && s >= 0.02 && F.was < 0.02 && hit.way === SNAP) shuts(m, dist);
  F.was = hit ? s : 0;
  if (own && v('gasp') > 0.4) breath(m, v('gasp'));
}
/** The empty collar shuts. */
function shuts(m, dist) {
  if (m.dead) return;
  m.model.parts.empty.localToWorld(_w.set(0, -ROUND * U, 0));
  try {
    scatter(m.game, _w.x, _w.y, _w.z, [0xffffff, 0xffd0a0, 0xb2b8c8], 12, 3.4, 0.05, 0.4, 7, 1.6);
    m.game.audio?.tone?.(1900, 0.09, 'square', 0.07 * clamp(1.4 - dist / 20, 0, 1), -1200);
  } catch { /* node tests stub fx */ }
}
/** What there is to see of it when it bays. */
function breath(m, much) {
  const fx = m.game?.fx;
  if (!fx?.emit) return;
  m.model.parts.jaw.localToWorld(_w.set(0, 0, 9 * big * U));
  const [s, c] = [sin(m.yaw), cos(m.yaw)];
  for (const { R } of monsterEvents(m, 'bays', 20 * much)) fx.emit(_w.x, _w.y, _w.z, s * 0.5 + (R() - 0.5) * 0.5, 1 + 0.8 * R(), c * 0.5 + (R() - 0.5) * 0.5, R() < 0.5 ? 0x8a8494 : 0x5c5666, 0.05 + 0.05 * R(), 0.8, -0.3);
}

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** When, in seconds: its forelegs go, it is down on its belly, its collar comes off, it looks up, its head is on the floor, its eyes are out; and it goes to dust. */
export const DONE = { knees: 0.14, down: 0.6, free: 0.95, up: 1.35, lays: 2.05, out: 2.5, gone: 2.95, dust: 0.6 };

/** It lies where it was, `u` seconds after it was struck down, its hips over to `side`. */
export function givesUp(m, dt, u, side) {
  const { root, parts: p, flame, mat, walk } = m.model;
  const F = ironsOf(m);
  const k = soon(dt, 20);
  F.now += dt;
  const buckle = ramp(DONE.knees - 0.1, DONE.knees + 0.16, u);
  const sink = ramp(0.26, DONE.down, u);
  const settles = u > DONE.down ? exp(-(u - DONE.down) * 9) * sin((u - DONE.down) * 25) * 0.05 : 0;
  // It looks up, now that it can; and then it does not.
  const looks = ramp(DONE.free + 0.12, DONE.up, u) * (1 - ramp(DONE.up + 0.24, DONE.lays, u));
  const lays = ramp(DONE.up + 0.24, DONE.lays, u);
  const breathes = sin(F.now * 5) * (1 - ramp(DONE.up, DONE.out, u));
  const b = p.body;
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  b.position.x += (0 - b.position.x) * k;
  b.position.y += ((KENNEL.chest[1] - 8 * buckle * (1 - sink) - 13 * sink) * U - b.position.y) * k;
  b.position.z += ((KENNEL.chest[2] + 2 * buckle) * U - b.position.z) * k;
  b.scale.set(1 + 0.05 * breathes, 1, 1);
  ease(b, 0.46 * buckle * (1 - sink) + settles, 0, side * 0.12 * sink, k);
  ease(p.loin, -0.2 * buckle * (1 - sink) - 0.24 * sink, side * 0.24 * sink, side * 0.2 * sink, k);
  ease(p.rump, -0.14 * buckle * (1 - sink) - 0.04 * sink, side * 0.2 * sink, side * 0.24 * sink, k);
  p.blades.forEach((g) => { g.position.y += ((KENNEL.blade[1] + 1.4 * sink) * U - g.position.y) * k; ease(g, -0.3 * sink, 0, 0, k); });
  p.hackles.forEach((g, i) => { g.position.y += (((i ? KENNEL.mane : KENNEL.hackle)[1] - 1.5) * U - g.position.y) * k; g.scale.y += (0.6 - g.scale.y) * k; });
  walk.legs.forEach((leg, i) => {
    const fore = i < 2;
    leg.lean = fore ? 0 : -0.9 * sink;
    const out = (i & 1 ? -1 : 1) * 0.05 + (fore ? 0 : side * -0.12);
    poseFoot(m.model, i, out * sink, 0.12 * (fore ? buckle * (1 - sink) : 0), (fore ? 0.36 * sink - 0.22 * buckle * (1 - sink) : 0.36 * sink), fore ? 0.3 * buckle * (1 - sink) : 0);
    for (const j of [leg.hip, leg.knee, leg.foot]) { const was = (leg.last ||= new Map()).get(j); if (was) j.quaternion.copy(was.slerp(j.quaternion, k)); else leg.last.set(j, j.quaternion.clone()); }
  });
  const soft = soon(dt, 14);
  ease(p.reach, 0, 0, 0, soft);
  ease(p.nod, 0, 0, 0, soft);
  ease(p.neck, 0.5 * buckle * (1 - sink) + 0.42 * sink * (1 - looks) - 0.42 * looks + 0.5 * lays - 0.46 * buckle * (1 - sink), side * -0.16 * lays, 0, soft);
  ease(p.head, -0.3 * sink * (1 - looks) - 0.1 * looks - 0.52 * lays, side * -0.1 * lays, side * 0.3 * lays, soft);
  p.jaw.rotation.x += (0.5 * buckle * (1 - sink) + 0.2 * (1 - lays) + 0.06 * breathes + 0.06 - p.jaw.rotation.x) * soft;
  p.tongue.rotation.x += (0.2 - p.tongue.rotation.x) * soft;
  p.ears.forEach((g, i) => ease(g, lerp(-0.9, 0.3, looks) + 0.2 * lays, 0, (i ? 1 : -1) * 0.2, soft));
  const thump = ramp(DONE.up - 0.1, DONE.up, u) * (1 - ramp(DONE.lays - 0.2, DONE.lays, u));
  p.tail.forEach((g, i) => ease(g, [-0.5, 0.26, 0.16][i] * sink, side * [0.24, 0.2, 0.2][i] * sink + (i ? 0 : 0.5 * thump * sin(u * 17)), 0, soft));

  // On the floor with it, whichever part of it is lowest; and its chin too.
  const low = lowest(root, [p.body, p.loin, p.rump, ...walk.legs.flatMap((g) => [g.hip, g.knee, g.foot, g.toes].filter(Boolean))]);
  root.position.y = -min(low, 0);
  sweeps(m);
  for (let n = 0; n < 3; n++) {
    const chin = lowest(root, [p.jaw, p.head, p.neck]) + root.position.y;
    if (chin > 0.004 && lays < 1) break;
    p.neck.rotation.x += clamp(chin / (20 * U), -0.5, 0.5);
  }

  /* The pin gives, and the two halves of its collar go either way; the chain with the one of them. */
  if (u >= DONE.free || m.boneFall) {
    fallApart(m, u, p.irons.map((o, i) => ({ o, at: DONE.free, v: [(i ? -1 : 1) * 1.1, 1.5, 0.5], spin: [i ? 2 : -3, 0, (i ? -1 : 1) * 7], lie: 'flat', big: true, bounce: 0.34, soft: i ? [] : [p.chain[0]] })), (q, hard) => { try { tone(m.game, 900, 0.1, 'square', min(0.06, 0.012 * hard), -300); } catch { /* node tests stub fx */ } });
  }
  trails(m, F, dt);
  opens(p.traps, clamp(spring(F.gape, REST + 0.7 * ramp(DONE.free, DONE.free + 0.1, u), 260, 13, dt), 0, 1.4));

  flame.color.setScalar(max(0.03, (0.7 + 0.5 * looks) * (1 - ramp(DONE.lays - 0.1, DONE.out, u))));
  mat.emissive.setRGB(0, 0, 0);
}

function dead(m, dt, { u, side, bs, dissolve, fl }) {
  const o = m.obj;
  const g = m.game;
  o.scale.setScalar(bs);
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  givesUp(m, dt, u, side || 1);
  const once = (name, when, does) => {
    if (u < when || fl[name]) return;
    fl[name] = true;
    try { does(); } catch { /* node tests stub fx */ }
  };
  once('houndHit', 0.02, () => scatter(g, m.x, m.y + 1.2, m.z, L.chips, 12, 3.6, 0.07, 0.6, 9, 2));
  once('houndDown', DONE.down - 0.06, () => { g.fx.dust(m.x, m.y, m.z, 7, 1.8, L.dust); tone(g, 110, 0.4, 'sine', 0.1, -60); });
  once('houndFree', DONE.free, () => { tone(g, 1500, 0.2, 'triangle', 0.09, -500); scatter(g, m.x + sin(m.yaw) * 1.2, m.y + 0.8, m.z + cos(m.yaw) * 1.2, [0xffffff, 0xffd0a0, 0xb2b8c8], 10, 2.8, 0.05, 0.5, 8, 2); });
  m.lasts = DONE.gone + DONE.dust + 0.3;
  const gone = dissolve(DONE.gone, DONE.dust, [L.hue, ...L.chips], 4);
  o.scale.setScalar(bs * (1 - min(1, gone * gone)));
}

/* ------------------------------------------------------------ what the game calls ------------------------------------------------------------ */

export const KENNELHOUND = {
  form: kennelHoundForm, frame: KENNEL, gait: { lift: 0.15, soft: 0.02, stride: 1.06, roll: 0.8 },
  ways: [POUNCE, BITE, SNAP], local: [BITE, POUNCE], names: [/bite/, /pounce/], late: 0.3, fly: { way: POUNCE, from: -0.24, to: 0.03, high: 0.12 },
  habits: [[0.2, HEARS, 0.76, 0.08], [0.22, MOURNS, 0.8, 0.14], [0.18, BAYS, 0.62, 0.08], [0.16, SCRATCHES, 0.74, 0.08], [0.1, LICKS, 0.62, 0.08], [0.06], [0.08, SHAKES, 0.2, 0.05]],
  hang: [-1, 0.3, 0.42], low: 7, stalk: 0.9, haste: 0.34, shiver: 30, worry: 32, voice: 1, act, more,
  fire: () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};

export default makeCritter('kennelhound', {
  look: L,
  build() {
    const model = buildWolf(KENNELHOUND);
    Object.assign(model.parts, { bustYaw: 0.62, bustRoom: 1.05 });
    // The chain goes by where its neck has got to: when all the rest is done, its feet too.
    const { settle } = model;
    model.settle = (m, dt) => { settle(m, dt); if (!m.irons) return; trails(m, m.irons, dt, m.irons.pull); sweeps(m); };
    return model;
  },
  height: 1.95,
  flare: [0.3, 0.02, 0.04],
  third: 'snap',
  pose: (p, i, m) => ({ rootY: poseWolf(m, i.dt, { t: i.t, hk: i.hk, look: i.look, spd: i.spd, dist: i.dist }) }),
  dead,
  live(m, i) {
    // Off the thorns.
    drip(m, L, i.point(0.95, 0.95), { rate: i.at !== null && i.at < 0 ? 7 : 1.6, r: 0.14, size: 0.05 });
  },
  land: {
    bite(m, { g, yaw, point }) {
      const q = point(1.6, 0.35);
      for (const s of [-1, 1]) edge(g, L, q.x, q.y + s * 0.12, q.z, yaw, 0.9, { sweep: s * 1.4, thick: 0.3, life: 0.18 });
      scatter(g, q.x, q.y, q.z, L.chips, 7, 3, 0.07, 0.6, 9, 2);
    },
    pounce(m, { g, yaw, point }) {
      const q = point(1.7, 0.4);
      for (const s of [-1, 1]) edge(g, L, q.x + cos(yaw) * s * 0.2, q.y, q.z - sin(yaw) * s * 0.2, yaw + s * 0.25, 1.5, { sweep: s * 1.2, thick: 0.4, life: 0.22 });
      scatter(g, q.x, q.y, q.z, L.chips, 11, 3.6, 0.08, 0.6, 9, 2.4);
      g.fx.dust(q.x, m.y, q.z, 6, 1.6, L.dust);
    },
    snap(m, { g, point }) {
      const q = point(2.2, 0.6);
      scatter(g, q.x, q.y, q.z, L.chips, 9, 3.2, 0.07, 0.6, 9, 2);
    },
  },
  tones: { wind: [92, 0.45, 'sawtooth', 0.06, 26], bite: [210, 0.08, 'sawtooth', 0.08, -110], pounce: [150, 0.16, 'sawtooth', 0.1, -70], snap: [260, 0.2, 'sawtooth', 0.05, 120] },
});
