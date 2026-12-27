import * as THREE from 'three';
import { GRIM } from '../data/grimthresh.js';
import { STRAW_AT, STRAW_BONES, STRAW_U, strawlingForm } from './strawlingForm.js';
import { comeApart } from './boneMan.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { clamp, glance, lerp, poseAt, ramp, smooth, soon, spring } from './beastMoves.js';
import { leap } from './elfRig.js';
import { offFloor, placeOf } from './fighterMoves.js';
import { buildMan, drift, poseMan, stance } from './man.js';
import { monsterEvents, ownPhase } from './monsterDice.js';
import { scatter } from './impactFx.js';
import { DUR, FX } from './strawlingAI.js';

/**
 * How the Strawling goes about it (its body is src/entities/strawlingForm.js, hung on the man's rig of src/entities/man.js).
 * Left alone it stands as it was made to, arms out along the bar on its back and its head on its shoulder, and a crow on the
 * bar; now and then its head turns, all the way round, or an arm slips and creaks up again, or something runs about inside it.
 * Woken, the crow goes up, its arms drop, and it comes on like a puppet: elbows high, its forearms and its sickles swinging
 * from them, its head rolling after the rest of it. Struck down, whatever held it up lets go of all of it at once.
 */
const { sin, cos, min, max, abs, PI, floor, exp } = Math;
const U = STRAW_U;
/** How much bigger than its model it is drawn. */
export const STRAWLING_SCALE = 0.95;
/** How far its hat is pushed back: its face is to be seen from above. */
const PUSHED = -0.3;
/** How its head lies when there is nothing for it to look at. */
const LOLL = [0.3, 0.25, 0.42];

const CALM = stance({ lean: 0.03, crouch: 0.005, rx: 1.2, rz: 1.4, re: -0.42, rb: 0, lx: 1.2, lz: 1.4, le: -0.42, sp: 0, x0: 0.03, x1: -0.03, hx: 0.1 });
const UP = stance({ lean: 0.34, crouch: 0.13, twist: 0.14, turn: 0.08, rx: -0.5, rz: 1.05, re: -1.35, rb: -0.35, ra: -0.35, lx: -0.62, lz: 1.05, le: -1.3, sp: 1.15, sy: 0.4, x0: -0.05, z0: 0.16, x1: 0.07, z1: -0.16, hx: -0.02 }, CALM);

/* ------------------------------------------------------------ its blows ------------------------------------------------------------ */

const BLOWS = {
  // Both sickles from wide open to crossed before it, like shears.
  scissor: [
    stance({ lean: -0.12, tip: -0.06, twist: 0, turn: 0, crouch: 0.06, rx: -0.75, rz: 1.45, re: -0.7, rb: -0.35, ra: 1.05, rr: -1.4, lx: -0.75, lz: 1.45, le: -0.7, sp: 1.15, sy: -1.1, sr: 1.4, z0: 0.18, z1: -0.18, hx: -0.1, hz: 0.3, jaw: 0.35 }, UP),
    stance({ lean: 0.66, tip: 0.16, twist: 0, turn: 0, crouch: 0.22, fwd: 0.08, rx: -1.3, rz: -0.4, re: -0.3, rb: 0.1, ra: -0.7, rr: -1.4, lx: -1.1, ly: 0.2, lz: -0.6, le: -0.35, sp: 1.65, sy: 1.1, sr: 1.4, z0: 0.46, z1: -0.34, hx: -0.12, jaw: 0.5 }, UP), { swing: 0.16, late: 0.02, past: 0.16, hold: 0.2, back: 0.5 },
  ],
  // Round and round with its arms straight out, a weathercock in a gale.
  reap: [
    stance({ lean: 0.04, twist: 0.7, turn: 0.4, crouch: 0.05, rx: -0.3, rz: 1.5, re: -0.12, rb: -1.95, ra: 1.94, rr: 0, lx: -0.3, lz: 1.5, le: -0.12, sp: PI, sy: 0, sr: PI / 2, z0: 0.06, z1: -0.06, hx: 0, hz: 0.5, jaw: 0.4 }, UP),
    stance({ lean: 0.3, twist: -0.55, turn: -0.3, crouch: 0.2, rx: -1.1, rz: 0.75, re: -0.15, rb: 0.05, ra: 0.1, rr: -1.4, lx: -0.2, lz: 1.5, le: -0.1, sp: PI, sy: 0, sr: PI / 2, z0: 0.26, z1: -0.3, hx: -0.1, hz: -0.4, jaw: 0.4 }, UP), { swing: 0.22, late: 0.05, past: 0.24, hold: 0.26, back: 0.55 },
  ],
  // The whole top half of it thrown back, and then over at whoever is there, the arms coming after.
  flop: [
    stance({ lean: -0.75, tip: -0.22, twist: 0, turn: 0, crouch: 0.12, fwd: -0.06, rx: -2.5, rz: 0.5, re: -0.7, rb: -2.1, ra: 0.2, lx: -2.5, lz: 0.5, le: -0.7, sp: -0.7, sy: 0, sr: 0, z0: 0.2, z1: -0.26, hx: -0.5, hz: -0.25, jaw: 0.5 }, UP),
    stance({ lean: 1.2, tip: 0.42, twist: 0, turn: 0, crouch: 0.2, fwd: -0.1, rx: -1.5, rz: 0.16, re: -0.12, rb: 0.5, ra: -0.05, lx: -1.5, lz: 0.16, le: -0.12, sp: 1.6, sy: 0.05, sr: 0, z0: 0.36, z1: -0.3, hx: -0.35, hz: 0.2, jaw: 0.45 }, UP), { swing: 0.19, past: 0.2, hold: 0.3, back: 0.6 },
  ],
};
/* A handful torn out of its own chest, alight, and dashed over: what it does with each arm, `s` from the landing. */
const TEAR = { lean: 0.42, twist: -0.3, turn: -0.1, crouch: 0.12, rx: -0.35, rz: 0.1, re: -2.05, rb: -1.5, ra: -1.1, rr: 1.2, lx: -0.2, lz: 1.35, le: -0.8, sp: 1.2, sy: -0.5, z0: 0.12, z1: -0.12, hx: 0.5, hz: 0.1, jaw: 0.25 };
const COCK = { lean: -0.3, tip: -0.1, twist: 0.75, turn: 0.35, crouch: 0.08, rx: -2.3, rz: 0.75, re: -1.05, rb: -1.9, ra: 0.3, rr: 0, lx: -1.1, lz: 0.7, le: -0.5, sp: 1.4, sy: 0.2, z0: 0.26, z1: -0.24, hx: -0.15, hz: -0.25, jaw: 0.5 };
const DASH = { lean: 0.72, tip: 0.2, twist: -0.6, turn: -0.28, crouch: 0.2, fwd: 0.08, rx: -1.35, rz: 0.05, re: -0.12, rb: 0.35, ra: -0.2, rr: 0, lx: 0.5, lz: 1.2, le: -0.9, sp: 2, sy: -0.4, z0: 0.48, z1: -0.36, hx: -0.25, hz: 0.2, jaw: 0.4 };
const WISP = [
  [-0.55, stance({}, UP)], [-0.36, stance(TEAR, UP), 'out'], [-0.3, stance({ ...TEAR, lean: 0.5, re: -2.15 }, UP)], [-0.14, stance(COCK, UP)], [-0.1, stance({ ...COCK, lean: -0.36, twist: 0.84 }, UP)],
  [0, stance(DASH, UP), 'in'], [0.14, stance({ ...DASH, lean: 0.84, twist: -0.78, rx: -1.0, rb: 0.6 }, UP), 'out'], [0.26, stance({ ...DASH, lean: 0.78, twist: -0.72, rx: -1.05 }, UP)], [0.75, stance({}, UP)],
];
/** From when to when it has a burning handful on its sickle, by a windup of 0.55 s. */
const HELD = -0.34;
const WAYS = ['scissor', 'reap', 'flop', 'wisp'];

/** Which blow this is and how far into it: { way, s, wind }, or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 4)], s: blowTime(m), wind: m.blow.wind };
  // On the landing tour it runs its own times (src/entities/strawlingAI.js), and throws at one who stands off.
  const st = m.state;
  if (st === 'slashwind') m.threw = false;
  if (st === 'throwwind') m.threw = true;
  const near = () => WAYS[strokeOf(m, 3)];
  const t = m.t || 0;
  const [way, s] = st === 'slashwind' ? [near(), t - DUR.slashwind] : st === 'slash' ? [near(), t] : st === 'throwwind' ? ['wisp', t - DUR.throwwind] : st === 'throw' ? ['wisp', t] : st === 'recover' ? (m.threw ? ['wisp', DUR.throw + t] : [near(), DUR.slash + t]) : [null, 0];
  return way && { way, s, wind: way === 'wisp' ? DUR.throwwind : DUR.slashwind };
}

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const jerk = (u, at) => ramp(at, at + 0.035, u);
/** What it gets up to, `u` 0 to 1 through the time between one thing and the next. */
const HABITS = [
  // Its head comes slowly round, a notch at a time, as far as it will go and farther, and flies back.
  () => ({}),
  // The arm slips off the bar, swings, and is hauled up again in two pulls.
  (C) => { const drop = ramp(0.16, 0.2, C.into) * (1 - 0.5 * jerk(C.into, 0.56) - 0.5 * jerk(C.into, 0.66)); return { lz: lerp(1.4, 0.12, drop), lx: lerp(1.2, 0.1, drop), le: -0.42 + 0.3 * drop, roll: -0.12 * drop, side: 0.03 * drop }; },
  // It sags in its ropes until it hangs from its arms, and straightens with a jolt.
  (C) => { const k = ramp(0.1, 0.5, C.into) * (1 - jerk(C.into, 0.64)); return { lean: 0.03 + 0.72 * k, tip: 0.16 * k, crouch: 0.005 + 0.12 * k, rx: 1.2 + 0.75 * k, lx: 1.2 + 0.75 * k, rz: 1.4 + 0.1 * k, lz: 1.4 + 0.1 * k, x0: 0.03 - 0.1 * k, x1: -0.03 + 0.1 * k }; },
  // Something is running about inside it.
  (C) => { const k = 1 - ramp(0.6, 0.7, C.into); const at = C.into * 46; return { roll: 0.24 * k * sin(at * 1.7), side: 0.05 * k * sin(at), twist: 0.32 * k * sin(at * 1.3), rz: 1.4 + 0.22 * k * sin(at * 2.1), lz: 1.4 - 0.22 * k * sin(at * 2.1) }; },
];

const STRAW_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.42, twist: 0, turn: 0, rx: 0.5, rz: 1.5, re: -1.05, rb: 0.5, ra: 0.1, lx: 0.5, lz: 1.5, le: -1.05, sp: 1.9, sy: -0.1, crouch: 0.03 },
  habits: [HABITS[0], null, HABITS[1], HABITS[2], null, HABITS[3]],
  blows: BLOWS,
  stagger: stance({ lean: -0.5, twist: 0.45, turn: 0.15, crouch: 0.1, rx: -0.9, rz: 1.3, re: -0.5, rb: 0, lx: -0.9, lz: 1.3, le: -0.5, sp: 1.4, z0: 0.24, z1: -0.34, hx: 0.5, hz: 0.5, jaw: 0.4 }, UP),
  beat: { breaths: 0.9, every: 5 },
};

/* ------------------------------------------------------------ how it hangs together ------------------------------------------------------------ */

const LOOK = {
  kind: STRAW_KIND, unit: U, bones: STRAW_BONES, burns: true, jaw: STRAW_AT.jaw, held: 'sickle', shield: 'sickle', second: true, fists: true,
  skirts: 'skirts', skirtTop: -1.5, hem: { stiff: 44, damp: 4.5 }, weapon: { grip: 0 }, gait: { stride: 0.95, lift: 0.22, swing: 1.1 },
  extra(p, hang) {
    p.hat = hang(p.head, STRAW_AT.hat, 'hat');
    p.hat.rotation.x = PUSHED;
    p.stake = hang(p.body, STRAW_AT.stake, 'stake');
    p.wisp = hang(p.hand, [0, 10.6, 1.6], 'wisp');
    p.wisp.visible = false;
  },
};

export function buildStrawling() {
  const form = strawlingForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.edge = STRAW_AT.edge.map((v) => v * U);
  // Its coals are to be the colour they are dyed: not paled by the light of the day.
  model.fire.toneMapped = false;
  const piece = (parent, id, at = [0, 0, 0]) => {
    const g = new THREE.Group();
    g.position.set(...at.map((v) => v * U));
    for (const k of ['solid', 'glow']) {
      if (!form.geos[id][k]) continue;
      const o = new THREE.Mesh(form.geos[id][k], k === 'glow' ? model.fire : model.mat);
      o.castShadow = k === 'solid';
      o.userData.sharedGeo = true;
      g.add(o);
    }
    g.name = id;
    parent.add(g);
    return g;
  };
  p.crow = piece(root, 'crow');
  p.wings = [1, -1].map((s) => Object.assign(piece(p.crow, s > 0 ? 'wingL' : 'wingR', [STRAW_AT.wing[0] * s, ...STRAW_AT.wing.slice(1)]), { side: s }));
  p.heap = piece(root, 'heap');
  p.heap.position.y = 0.5 * U;
  p.heap.visible = false;
  p.strikers = [p.hand, p.shield].map((node) => ({ node, kind: 'blade' }));
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n += o.geometry.index.count / 3; });
  model.tris = n;
  // A picture of one is taken as it is built.
  p.head.rotation.set(...LOLL);
  for (const o of [p.hand, p.shield]) hangLimp(o, 1, root);
  perch(model, 1);
  return model;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
/** Lets a sickle hang from its wrist, `k` of the way, however the arm is held: point down, swung by `x` and `z`. */
function hangLimp(node, k, root, x = 0, z = 0) {
  if (!(k > 0.002)) return;
  placeOf(node.parent, root, _m);
  _q.setFromRotationMatrix(_m.extractRotation(_m.clone())).invert().multiply(_r.setFromEuler(_e.set(PI + x, 0, z, 'YXZ')));
  node.quaternion.slerp(_q, k);
}
/** A point of one of its parts, in its own units, where it is in the world: left in `_v`. */
function worldAt(m, node, [x, y, z]) {
  node.updateWorldMatrix(true, false);
  return node.localToWorld(_v.set(x * U, y * U, z * U));
}

/* ------------------------------------------------------------ the crow ------------------------------------------------------------ */

/** Puts the crow on the end of the bar, wherever that is just now; `shut`: how far its wings are folded. */
function perch({ parts: p, root }, shut) {
  placeOf(p.stake, root, _m);
  p.crow.position.set(STRAW_AT.perch[0], STRAW_AT.bar + STRAW_AT.perch[1], 0.9).multiplyScalar(U).applyMatrix4(_m);
  p.crow.rotation.set(0, 0, 0);
  fold(p, shut);
}
/** Its wings: folded down its back, or spread and `beat` (-1 to 1) up or down. */
function fold(p, shut, beat = 0) {
  const open = 1 - shut;
  for (const w of p.wings) w.rotation.set(0.25 * shut, w.side * 1.42 * shut, w.side * (0.2 * open + 0.85 * beat * open - 1.35 * shut), 'YXZ');
}
const AWAY = 2.1;
/**
 * It sits there as long as nothing happens, looks about, has a peck at the sleeve; goes up when what it sits on moves, and
 * comes back when it has been still for a time.
 */
function crowDoes(m, dt, t, B, calm) {
  const { parts: p } = m.model;
  const S = (B.crow ||= { gone: calm ? 0 : AWAY, still: calm ? 9 : 0, yaw: 0, nod: 0, from: null });
  // (Back before anyone who comes by later could tell that it had been gone.)
  const moving = !calm || m.dead || (m.hurtFor || 0) > 0;
  S.still = moving ? 0 : S.still + dt;
  const up = moving || (S.still < 1.5 && S.gone > 0);
  S.gone = clamp(S.gone + dt * (up ? 1 : -0.8), 0, AWAY);
  p.crow.visible = S.gone < AWAY;
  if (!p.crow.visible) {
    p.crow.position.set(0, 1, 0);
    return;
  }
  if (S.gone <= 0) {
    const G = glance(m, t + 3.7, 1.7);
    // A bird's head and body turn in jerks; now and then it leans down and has a peck.
    S.yaw += (G.yaw * 1.3 - S.yaw) * soon(dt, 22);
    const peck = G.what > 0.72 ? max(0, sin(ramp(0.2, 0.8, G.into) * PI * 5)) : 0;
    S.nod += (peck * 0.75 - S.nod) * soon(dt, 26);
    const ruffle = G.what < 0.14 ? sin(ramp(0.2, 0.6, G.into) * PI) : 0;
    perch(m.model, 1 - 0.35 * ruffle * abs(sin(t * 19)));
    p.crow.rotation.set(S.nod - 0.05, S.yaw, 0, 'YXZ');
    S.from = null;
    return;
  }
  // Off it, and away over its shoulder: its own way, whichever way the straw man goes or turns.
  const by = m.baseScale || 1;
  const facing = m.yaw + (m.spun || 0);
  if (!S.from || !up) {
    perch(m.model, 0);
    const at = p.crow.position;
    S.from = { x: m.x + (at.x * cos(facing) + at.z * sin(facing)) * by, y: m.y + at.y * by, z: m.z + (at.z * cos(facing) - at.x * sin(facing)) * by, way: S.from?.way ?? m.yaw + PI + (((ownPhase(m) * 7) % 1) - 0.5) * 2.2 };
  }
  const u = S.gone;
  const far = 1.1 * u + 1.5 * u * u;
  const { way } = S.from;
  const [dx, dy, dz] = [S.from.x + sin(way) * far - m.x, S.from.y + 0.9 * u + 0.95 * u * u - m.y, S.from.z + cos(way) * far - m.z];
  p.crow.position.set((dx * cos(facing) - dz * sin(facing)) / by, dy / by, (dz * cos(facing) + dx * sin(facing)) / by);
  const a = way - facing;
  const back = !up;
  p.crow.rotation.set(-0.35 + 0.2 * u, a + (back ? PI : 0), 0.2 * sin(u * 5), 'YXZ');
  fold(p, 1 - ramp(0, 0.12, u), sin(t * (back ? 21 : 34)));
  p.crow.scale.setScalar(1 - ramp(AWAY - 0.5, AWAY, u));
}

/* ------------------------------------------------------------ its pose this frame ------------------------------------------------------------ */

const fresh = () => ({ loose: 1, calm: 1, neck: [0, 1, 2].map(() => ({ x: 0, v: 0 })), fore: [0, 1].map(() => ({ x: 0, v: 0 })), side: [0, 1].map(() => ({ x: 0, v: 0 })), limp: [0, 1].map(() => ({ x: 0, v: 0 })), hot: 0, P: {}, off: 0 });

export function poseStrawling(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, root } = m.model;
  const B = (m.straw ||= fresh());
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const reeling = m.state === 'stagger';
  const hit = reeling ? null : blowOf(m);
  const wisp = hit?.way === 'wisp' && hit.s < 0.75;
  // One first seen in the middle of its throw comes into it by degrees.
  B.off = wisp ? min(1, B.off + dt * 7) : 0;
  const track = wisp ? (stand) => { const P = poseAt(WISP, hit.s, hit.wind, B.P); for (const k in P) P[k] = lerp(stand[k] ?? P[k], P[k], B.off); return P; } : null;
  const C = poseMan(m, dt, { t, hk, look, s: hit ? hit.s : null, wind: hit?.wind, blow: hit?.way, track });
  const striking = !!hit && hit.s < 0.45;
  const { pace, a } = C;
  // It has no weight to shift: it stands.
  m.fighting.weight *= 1 - soon(dt, 30);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 3 : 9);
  B.loose += ((striking ? 0 : 1) - B.loose) * soon(dt, striking ? 24 : 6);

  /* Its head: loose on its neck. It comes after everything else, and too far. */
  const n = p.head.rotation;
  const does = m.fighting.one;
  const owl = calm && does === HABITS[0] ? m.fighting.habit : 0;
  const notch = floor(ramp(0.1, 0.52, C.into) * 9) / 9;
  const round = owl * notch * (1 - ramp(0.68, 0.71, C.into)) * (C.what * 97 % 1 < 0.5 ? -2.7 : 2.7);
  const still = B.calm * (1 - 0.5 * pace);
  const to = [lerp(n.x + 0.07 * pace * sin(2 * a), LOLL[0] * (1 - 0.6 * owl), still), lerp(n.y, LOLL[1] * (1 - owl) + round, still), lerp(n.z + 0.3 * sin(a) * pace + 0.12, LOLL[2] * (1 - owl), still)];
  const [ks, kd] = [lerp(420, 190, B.loose), lerp(34, 9, B.loose)];
  const shook = hk * 0.5;
  n.set(...B.neck.map((s, i) => { const at = spring(s, to[i] + (i === 2 ? shook * sin(t * 31) : 0), i === 1 && owl > 0.2 ? 420 : ks, i === 1 && owl > 0.2 ? 22 : kd, dt); return at; }));

  /* Its forearms: tied on at the elbow, and they swing. So do its sickles while it does nothing with them. */
  const [fb, lr] = drift(m, C, t, 1.4);
  [[p.elbowR, p.hand, 1], [p.elbowL, p.shield, -1]].forEach(([elbow, blade, side], i) => {
    const want = elbow.rotation.x;
    const jog = pace * 0.55 * sin(2 * a + i * PI + 0.7);
    const s = B.fore[i];
    if (B.loose < 0.04) Object.assign(s, { x: want, v: 0 });
    else spring(s, want + jog + fb * 0.6, 105, 6.5, dt);
    elbow.rotation.x = clamp(lerp(want, s.x, B.loose), -2.4, 0.35);
    elbow.rotation.z = spring(B.side[i], (lr * 1.4 + 0.18 * pace * sin(a + i * 2)) * B.loose, 90, 6, dt) + elbow.rotation.z;
    const w = spring(B.limp[i], fb * 1.5 + elbow.rotation.x * 0.12 + 0.05 * sin(t * 1.3 + i * 2.4), 46, 2.6, dt);
    hangLimp(blade, B.calm * B.loose, root, w, lr * side * 0.8);
  });

  /* Its hat lifts as it bounces; what is on its back goes with its back. */
  p.hat.rotation.set(PUSHED - 0.05 * pace * sin(2 * a + 1.1) - 0.12 * hk, 0, 0.05 * sin(a) * pace);

  /* Off the ground, and right round. */
  const from = min(hit?.wind ?? 0.5, 0.46);
  const u = !hit || hit.way === 'wisp' || hit.way === 'scissor' ? 0 : clamp((hit.s + from) / (from + 0.04), 0, 1);
  leap(m, (hit?.way === 'reap' ? 0.2 : 0.12) * 4 * u * (1 - u), { tuck: 0.1, spin: hit?.way === 'reap' && u < 1 ? -PI * 4 * smooth(u) ** 0.9 : 0 });

  /* The fire in it. */
  const wind = hit && hit.s < 0 ? ramp(-hit.wind, -hit.wind * 0.3, hit.s) : hit ? 1 - ramp(0.05, 0.5, hit.s) : 0;
  B.hot += ((calm ? 0 : 0.35) + wind * 0.9 + hk * 0.5 - B.hot) * soon(dt, 12);
  glow(m, 0.72 + 0.4 * B.hot + (0.1 + 0.1 * B.hot) * sin(t * 7.3) * sin(t * 3.1 + 1));
  const held = wisp && hit.s > (HELD * hit.wind) / 0.55 && hit.s < 0;
  p.wisp.visible = held;
  if (held) {
    p.wisp.rotation.set(t * 3, t * 5, 0);
    p.wisp.scale.setScalar(0.7 + 0.45 * ramp((HELD * hit.wind) / 0.55, -0.1, hit.s) + 0.08 * sin(t * 40));
  }
  crowDoes(m, dt, t, B, calm && !hk);
  spill(m, B, { hit, held, wisp, pace, hk, shaken: calm && does === HABITS[3] ? m.fighting.habit : 0 });
  return C;
}
const glow = (m, k) => m.model.fire.color.setScalar(max(0.03, k));

/** What comes off it: embers out of its chest and its hand, straw whenever it is shaken. */
function spill(m, B, { hit, held, wisp, pace, hk, shaken }) {
  const g = m.game;
  if (!g?.fx) return;
  try {
    const { parts: p } = m.model;
    for (const { R } of monsterEvents(m, 'cinders', 9, B.hot > 0.25)) {
      if (R() > B.hot) continue;
      const v = worldAt(m, p.body, STRAW_AT.cavity);
      g.fx.emit(v.x + (R() - 0.5) * 0.12, v.y + (R() - 0.5) * 0.15, v.z + (R() - 0.5) * 0.12, (R() - 0.5) * 0.4, 0.7 + R() * 0.7, (R() - 0.5) * 0.4, R() < 0.5 ? GRIM.flame : GRIM.ember, 0.045 + R() * 0.03, 0.5 + R() * 0.4, -1);
    }
    for (const { R } of monsterEvents(m, 'burning', 42, held)) {
      const v = worldAt(m, p.hand, [0, 10.6, 1.6]);
      g.fx.emit(v.x + (R() - 0.5) * 0.16, v.y + (R() - 0.5) * 0.16, v.z + (R() - 0.5) * 0.16, (R() - 0.5) * 0.3, 1 + R() * 0.9, (R() - 0.5) * 0.3, R() < 0.35 ? GRIM.flameHi : R() < 0.6 ? GRIM.flame : GRIM.ember, 0.06 + R() * 0.06, 0.35 + R() * 0.25, -1.5);
    }
    for (const { R } of monsterEvents(m, 'straws', 14, pace > 0.3 || shaken > 0.3 || hk > 0.4)) {
      if (R() > 0.25 + shaken + hk) continue;
      const v = worldAt(m, p.body, [(R() - 0.5) * 12, R() * 9, (R() - 0.5) * 6]);
      g.fx.emit(v.x, v.y, v.z, (R() - 0.5) * 0.8, 0.2 + R() * 0.5, (R() - 0.5) * 0.8, R() < 0.5 ? GRIM.straw : GRIM.strawLo, 0.03 + R() * 0.025, 0.8, 3);
    }
    // Dashed in whoever's face it is: on World 1 that is the blow itself. On the landing tour it flies (src/entities/strawlingAI.js).
    const landed = !!hit && wisp && hit.s >= 0;
    if (landed && !B.landed && worldBlow(m) && hit.s < 0.2) {
      const v = worldAt(m, p.hand, [0, 10.6, 1.6]);
      scatter(g, v.x, v.y, v.z, [GRIM.flameHi, GRIM.ember, GRIM.strawHi], 16, 3.2, 0.09, 0.5);
    }
    B.landed = landed;
  } catch { /* node tests stub fx */ }
}

export function animate(m, dt, { t, hk, lookSm }) {
  poseStrawling(m, dt, { t: t || 0, hk: hk || 0, look: lookSm || 0 });
  return { rootY: 0, level: true, spin: m.spun || 0 };
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

const piecesOf = (m, side) => {
  const p = m.model.parts;
  return (piece, r) => [
    piece(p.hat, 0.12, [1.5 * side + r() * 0.5, 2.2, 0.5 + r()], [3 + r() * 2, r() * 2, 2 * side], 'top', { bounce: 0.05 }),
    piece(p.hand, 0.3, [0.7 + r() * 0.4, 0.5, 0.5], [1, 1.2, -0.8], 'side', { bounce: 0.35 }),
    piece(p.shield, 0.22, [-0.8 + r() * 0.4, 0.4, 0.4], [1.2, -0.8, 0.9], 'side', { bounce: 0.35 }),
    piece(p.head, 0.4, [0.55 * side, 0.5, 1.1 + r() * 0.4], [5, 0, -2 * side], 'roll', { r: 0.19, bounce: 0.35 }),
    piece(p.stake, 0.46, [0.2 * side, 0.3, -0.9], [-1.4, 0, 0.5 * side], 'flat', { bounce: 0.22 }),
    piece(p.armR, 0.5, [0.8, 0.2, 0.1 + r()], [0.5, 1, 1.6], 'long', { bounce: 0.1 }), piece(p.armL, 0.44, [-0.8, 0.2, 0.2 + r()], [0.5, -1, -1.6], 'long', { bounce: 0.1 }),
    piece(p.kneeR, 0.52, [0.5, 0.2, 0.7 + r() * 0.4], [-1.2, 0.6, 0.4], 'long', { bounce: 0.08 }), piece(p.kneeL, 0.48, [-0.5, 0.2, 0.3 + r() * 0.4], [1.2, -0.6, -0.4], 'long', { bounce: 0.08 }),
    piece(p.legR, 0.56, [0.5, 0, 0.3], [-1.6, 0.4, 0.5], 'long', { bounce: 0.05 }), piece(p.legL, 0.52, [-0.5, 0, -0.3], [1.4, -0.4, -0.5], 'long', { bounce: 0.05 }),
    piece(p.skirts, 0.56, [-0.3 * side, 0.2, -0.5], [-1.2, 0, 0.5 * side], 'flat', { big: true, bounce: 0.03 }),
    piece(p.body, 0.54, [0.15 * side, 0, 0.35], [1.3, 0, -0.4 * side], 'flat', { big: true, bounce: 0.08 }), piece(p.hip, 0.58, [0, 0, 0.1], [0.9, 0, 0.3 * side], 'flat', { bounce: 0.05 }),
  ];
};

/** Cloth with nothing left in it: `o`, lying on its front or its back, sinks to `s` of its height, and `more` metres. */
function settleFlat(o, s, k, more = 0) {
  if (!(k > 0)) return;
  o.updateWorldMatrix(true, false);
  const up = _v.set(0, 0, 1).transformDirection(o.matrixWorld).y > 0 ? 1 : -1;
  for (const c of o.children) {
    if (!c.isMesh) continue;
    if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
    const { min: a, max: b } = c.geometry.boundingBox;
    c.scale.z = 1 - (1 - s) * k;
    c.position.z = (up > 0 ? a.z : b.z) * (1 - c.scale.z) - up * more * k;
  }
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  const { parts: p, fighter: F } = m.model;
  const B = (m.straw ||= fresh());
  p.wisp.visible = false;
  // Its strings are cut: every joint of it is loose at once.
  const k = soon(dt, 14);
  for (const [e, to] of [[p.elbowL, -0.1], [p.elbowR, -0.1]]) e.rotation.x += (to - e.rotation.x) * k;
  if (u < 0.5) {
    for (const [arm, s] of [[p.armL, -1], [p.armR, 1]]) arm.rotation.z += (s * 0.25 - arm.rotation.z) * soon(dt, 9);
    for (const g of [p.hand, p.shield]) if (g.parent !== o) {
      hangLimp(g, soon(dt, 12), m.model.root);
      offFloor(m, g === p.hand ? F.weapon : F.second);
    }
  }
  comeApart(m, dt, u, piecesOf(m, side), (piece, hard) => {
    try {
      if (hard > 1.4) m.game?.fx?.dust?.(piece.o.position.x + m.x, m.y, piece.o.position.z + m.z, 2, 0.6, GRIM.straw);
    } catch { /* node tests stub fx */ }
  });
  // What was in it runs out under it, and its coat goes flat.
  settleFlat(p.body, 0.68, ramp(0.8, 1.35, u));
  settleFlat(p.skirts, 0.42, ramp(0.75, 1.25, u), 0.1);
  const heap = ramp(0.36, 0.95, u);
  p.heap.visible = heap > 0.01;
  p.heap.scale.set(0.3 + 0.7 * heap, max(0.02, heap * (1 - 0.12 * ramp(0.95, 1.3, u))), 0.3 + 0.7 * heap);
  // It flares, and is out.
  glow(m, (1.5 * exp(-((u - 0.12) ** 2) * 40) + 0.75 * (1 - ramp(0.5, 1.5, u))) * (0.85 + 0.15 * sin(u * 37)) + 0.06);
  crowDoes(m, dt, u, B, false);
  if (u > 0.42 && !B.fell) {
    B.fell = true;
    try {
      m.game?.fx?.dust?.(m.x, m.y, m.z, 7, 1.3, GRIM.straw);
      scatter(m.game, m.x, m.y + 0.7, m.z, [GRIM.straw, GRIM.strawLo, GRIM.strawMid], 16, 2.2, 0.06, 0.9, 4, 1.2);
      scatter(m.game, m.x, m.y + 0.8, m.z, [GRIM.flameHi, GRIM.ember], 7, 1.6, 0.06, 0.8, 2, 1.4);
    } catch { /* node tests stub fx */ }
  }
  const gone = dissolve(1.55, 0.6, FX.death, 4);
  o.scale.setScalar(bs * (1 - min(1, gone * gone)));
}
