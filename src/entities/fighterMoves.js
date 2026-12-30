import * as THREE from 'three';
import { carriage, clamp, lerp, ramp, smooth, soon, spring } from './beastMoves.js';
import { keysAt } from './blow.js';
import { gatherRobe, stirDrape } from './drape.js';
import { giveFeet, poseFoot, settleFeet } from './footfall.js';
import { strokeAt } from './strokes.js';

/**
 * How a fighter on two legs moves, whatever it is and whatever it carries.
 *
 * Its feet stay where they are set down (src/entities/footfall.js) and everything above them follows: the weight goes over
 * the foot that stands, the hips turn with the leg that swings and the shoulders against them, the arms come after the
 * shoulders and the head stays level through all of it. Standing, it shifts from one foot to the other, breathes and
 * looks about it. A blow starts in the feet and ends in the weapon, and is on its mark the moment World 1 lands it.
 *
 * Each fighter gives its stances and strokes, in the keys of STAND; `poseFighter` lays them on its joints.
 */
const { sin, cos, min, max, abs, PI, floor } = Math;

/**
 * lean, twist, roll: the shoulders, as a whole (twist: the weapon's shoulder goes back). tip, turn: how much of it is in the
 * hips. side, fwd, crouch: where the hips are, by the length of the leg. rx, ry, rz, re: the weapon's arm (rx back, rz out)
 * and its elbow; rb: how the weapon points (0 level before it, up below 0, down above it, however he leans), ra how far out to the side, rr its roll. lx, ly, lz, le, lw:
 * the free arm, its elbow and its wrist. two: how far the free hand has hold of the weapon. hx, hy, hz: the head, from
 * level. sy, sp, sr: which way the shield faces, from straight ahead. f0, f1: the feet, [x, z] from where they rest, by the length of the leg; u0, u1: how high they are held. jaw: open.
 */
export const STAND = {
  lean: 0.05, twist: 0, roll: 0, tip: 0, turn: 0, side: 0, fwd: 0, crouch: 0.035,
  rx: -0.3, ry: 0, rz: 0.1, re: -0.9, rb: -1.2, rr: 0, ra: 0, lx: 0.05, ly: 0, lz: 0.1, le: -0.3, lw: 0, two: 0,
  hx: 0, hy: 0, hz: 0, sy: 0, sp: 0, sr: 0, x0: 0, z0: 0, x1: 0, z1: 0, u0: 0, u1: 0, jaw: 0,
};
const KEYS = Object.keys(STAND);
const PART = { hx: 'head', hy: 'head', hz: 'head', jaw: 'head', re: 'fore', le: 'fore', lw: 'fore', rb: 'blade', rr: 'blade', ra: 'blade', sy: 'fore', sp: 'fore', sr: 'fore' };
for (const k of ['rx', 'ry', 'rz', 'lx', 'ly', 'lz', 'two']) PART[k] = 'arm';
for (const k of ['lean', 'twist', 'roll', 'crouch']) PART[k] = 'body';
/** The feet and the hips go first. */
for (const k of ['tip', 'turn', 'side', 'fwd', 'x0', 'z0', 'x1', 'z1', 'u0', 'u1']) PART[k] = 'root';
export const stance = (o, from = STAND) => ({ ...from, ...o });

/** A stroke this far along: [its stand, the top of its windup, where it ends, how], `s` seconds from its landing. */
export function strokePose(stand, [coil, end, how = {}], s, wind) {
  const share = strokeAt(s, wind, how);
  const early = strokeAt(s < 0 ? min(-1e-4, s + 0.05) : s, wind, how);
  const out = {};
  for (const k of KEYS) {
    const part = PART[k];
    const [a, b, c] = part === 'root' ? early('body') : share(part);
    out[k] = stand[k] * a + coil[k] * b + end[k] * c;
  }
  // The hold on the haft is taken as the weapon goes up and kept until it is down again.
  if (stand.two !== coil.two) out.two = clamp(out.two, 0, 1);
  return out;
}

/** What goes first in a run of poses, and by how many seconds. */
const LEAD = { root: 0.06, body: 0.05, head: 0.03, arm: 0.022, fore: 0.01, blade: 0 };
/**
 * A blow that is more than a coil and a stroke: `rows` of [when, pose, ease], in seconds from its landing, for a windup of `wrote` seconds (what comes before
 * the landing is stretched to the one it has, `wind`). A pose left null is the way he stands.
 */
export function keyedPose(rows, stand, s, wind, wrote) {
  const at = {};
  const out = {};
  for (const k of KEYS) {
    const [a, b, f] = (at[PART[k]] ||= keysAt(rows, s + LEAD[PART[k]], wind, wrote));
    out[k] = lerp((a || stand)[k], (b || stand)[k], f);
  }
  return out;
}

/**
 * Gives a finished two-legged model its feet and its fighter's rig. `weapon`: { node, off (what is added to the wrist so that
 * rb 0 is level), roll ('y' or 'z', the way it lies in the hand), grip (where along it the free hand takes hold, in metres) }.
 * `second`: what is in the shield's place is another weapon, held in a fist (sp 0: straight up, more: over to the front).
 */
export function makeFighter(model, { weapon = null, shield = null, second = false, drapes = [], jaw = null, ears = [], hip = null, handL = null, wide = 0, lift = 0.16, soft = 0.02, stride = 1.02, round, swing = 1, sole, hang = 0.35 } = {}) {
  const p = model.parts;
  const J = model.joints;
  const legs = ['L', 'R'].map((s, i) => {
    const toes = p[`toes${s}`];
    return { hip: p[`leg${s}`], knee: p[`knee${s}`], foot: J.legs[i].foot, bend: 1, ...(toes && { toes, sole, toe: toes.position.z, heel: 0 }) };
  });
  giveFeet(model, { legs, lift, soft, stride, round, ball: 0.9, ...(legs[0].toes && { heels: false, hang }), busy: /wind|bite|cast|attack|strike|recover|dash|shoot|stagger/ });
  const base = hip || p.hip || p.body.parent;
  const { walk: W } = model;
  model.fighter = {
    p, base, at: base.position.clone(), H: W.hipHigh, side0: Math.sign(W.legs[0].rest.x) || 1, weapon, shield, drapes, jaw, ears, swing, wide,
    handL: handL || J.hands.find((h) => !h.grip)?.g || null, handR: J.hands.find((h) => h.grip)?.g || null,
    upper: -p.elbowL.position.y, fore: 0,
  };
  const F = model.fighter;
  if (weapon) {
    weapon.tips = cornersOf(weapon.node);
    weapon.at = weapon.node.position.clone();
  }
  if (second) F.second = { node: shield, tips: cornersOf(shield), at: shield.position.clone() };
  if (F.handL) F.fore = -F.handL.position.y;
  F.limbs = ['L', 'R'].map((q) => {
    const [arm, elbow] = [p[`arm${q}`], p[`elbow${q}`]];
    return { arm, elbow, up: cornersOf(arm, [elbow]), low: cornersOf(elbow, weapon ? [weapon.node] : []) };
  });
  // The feet stand a little apart.
  W.legs.forEach((L) => { L.rest.x += Math.sign(L.rest.x) * wide * W.hipHigh; });
  model.settle = (m, dt) => {
    settleFeet(m, dt);
    hangCloth(m, dt);
  };
  return model;
}

const _g = { a: new THREE.Vector3(), d: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), r: new THREE.Quaternion() };
const ONE = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _f = new THREE.Euler();

/** The free hand on the haft the other one holds, `w` of the way, or as near to its place there as the arm reaches. */
function takeHold(F, w) {
  const { p, weapon, handL, upper } = F;
  if (!(w > 0.002) || !handL) return;
  const fore = F.fore + (weapon.palm ?? 0);
  _g.m.identity();
  for (let o = weapon.node, list = []; ; o = o.parent) {
    if (o === p.body) {
      for (const g of list.reverse()) { g.updateMatrix(); _g.m.multiply(g.matrix); }
      break;
    }
    list.push(o);
  }
  _g.a.setFromMatrixPosition(_g.m).sub(p.armL.position);
  // What it takes hold of may lie beside the haft: a crank, `beside` it in metres across and behind.
  if (weapon.beside) _g.a.addScaledVector(_g.v.setFromMatrixColumn(_g.m, 0), weapon.beside[0]).addScaledVector(_g.v.setFromMatrixColumn(_g.m, 2), weapon.beside[1]);
  _g.d.setFromMatrixColumn(_g.m, weapon.roll === 'z' ? 2 : 1).normalize().multiplyScalar(weapon.way ?? 1);
  const far = (upper + fore) * 0.985;
  const mid = -_g.a.dot(_g.d);
  const half = Math.sqrt(max(0, far * far - (_g.a.lengthSq() - mid * mid)));
  const [lo, hi] = weapon.span || [-9, 9];
  const at = clamp(clamp(weapon.grip, mid - half, mid + half), lo, hi);
  _g.v.copy(_g.a).addScaledVector(_g.d, at);
  const reach = clamp(_g.v.length(), abs(upper - fore) + 0.02, far);
  const bend = -Math.acos(clamp((reach * reach - upper * upper - fore * fore) / (2 * upper * fore), -1, 1));
  _g.v.normalize();
  _g.w.set(0, -upper - fore * cos(bend), -fore * sin(bend)).normalize();
  _g.q.setFromUnitVectors(_g.w, _g.v).premultiply(_g.r.setFromAxisAngle(_g.v, weapon.out ?? 0.5));
  p.armL.quaternion.slerp(_g.q, w);
  p.elbowL.rotation.x += (bend - p.elbowL.rotation.x) * w;
}

/** Puts the free hand (`k` 'R': the other) at `at` (in the space of the chest, metres), `w` of the way: `palm` past its wrist, the elbow turned out by `out`. */
export function reachTo({ parts: p, fighter: F }, at, w, out, palm = 0, k = 'L') {
  if (!(w > 0.002)) return;
  const { upper } = F;
  const fore = F.fore + palm;
  _g.d.copy(at).sub(p[`arm${k}`].position);
  const far = clamp(_g.d.length(), abs(upper - fore) + 0.02, (upper + fore) * 0.985);
  const bend = -Math.acos(clamp((far * far - upper * upper - fore * fore) / (2 * upper * fore), -1, 1));
  _g.d.normalize();
  _g.w.set(0, -upper - fore * cos(bend), -fore * sin(bend)).normalize();
  _g.q.setFromUnitVectors(_g.w, _g.d).premultiply(_g.r.setFromAxisAngle(_g.d, k === 'L' ? out : -out));
  p[`arm${k}`].quaternion.slerp(_g.q, w);
  p[`elbow${k}`].rotation.x += (bend - p[`elbow${k}`].rotation.x) * w;
}

/**
 * For one who is struck down and still has hold of his weapon: `down` how far it has been turned to stand on its head
 * before him, `two` how far his free hand has hold of it.
 */
export function holdOn(m, { down = 0, two = 0 }) {
  const { fighter: F, root } = m.model;
  const { node, way = 1 } = F.weapon;
  if (node.parent === m.obj) return;
  if (down > 0) {
    placeOf(node.parent, root, _g.m);
    _g.q.setFromRotationMatrix(_m.extractRotation(_g.m)).invert().multiply(_g.r.setFromAxisAngle(_g.v.set(1, 0, 0), way > 0 ? PI : 0));
    node.quaternion.slerp(_g.q, down);
    // It stands on the ground, and slides through his fist as he goes down beside it.
    node.position.copy(F.weapon.at);
    node.updateMatrix();
    const e = _g.m.elements;
    let low = Infinity;
    for (const at of F.weapon.tips) {
      _g.v.copy(at).applyMatrix4(node.matrix);
      low = min(low, e[1] * _g.v.x + e[5] * _g.v.y + e[9] * _g.v.z + e[13]);
    }
    // On its way there it swings over the ground, not through it.
    node.position.addScaledVector(_g.v.set(e[1], e[5], e[9]), (0.01 - low) * (low < 0.01 ? 1 : smooth(down) ** 3));
  }
  takeHold(F, two);
}

const _at = new THREE.Vector3();
const _way = new THREE.Matrix4();
/** The way from `o` up to the model itself, as a matrix in `out`. */
export function placeOf(o, root, out) {
  o.updateMatrix();
  out.copy(o.matrix);
  for (let g = o.parent; g && g !== root; g = g.parent) {
    g.updateMatrix();
    out.premultiply(g.matrix);
  }
  return out;
}

/**
 * Keeps what it holds out of the ground: a staff slides up through the fist, anything else is turned up at the wrist, the
 * shorter way round. A thing that lies flat along the floor may be clear at no turn: then it is left at the best of them.
 * `sunk`: how deep in it the thing is driven, in metres of the model.
 */
export function offFloor(m, weapon) {
  const { node, slide = 0, sunk = 0 } = weapon;
  node.position.copy(weapon.at);
  const floor = 0.015 - sunk + (m.model.walk.drop || 0) / (m.baseScale || 1);
  placeOf(node.parent, m.model.root, _g.m);
  const e = _g.m.elements;
  const high = (v) => e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13];
  let [best, turn] = [-Infinity, node.rotation.x];
  for (let i = 0; i < 40; i++) {
    node.updateMatrix();
    let low = Infinity;
    for (const at of weapon.tips) {
      _g.v.copy(at).applyMatrix4(node.matrix);
      const y = high(_g.v);
      if (y < low) { low = y; _at.copy(_g.v); }
    }
    if (low > floor) return;
    if (low > best) [best, turn] = [low, node.rotation.x];
    if (slide && !i) {
      _g.w.set(0, 1, 0).applyQuaternion(node.quaternion);
      const up = e[1] * _g.w.x + e[5] * _g.w.y + e[9] * _g.w.z;
      if (abs(up) > 0.4) {
        node.position.addScaledVector(_g.w, Math.sign(up) * min(slide, (floor - low) / abs(up) + 0.004));
        continue;
      }
    }
    _at.sub(node.position);
    node.rotation.x += (e[5] * -_at.z + e[9] * _at.y >= 0 ? 1 : -1) * 0.04;
  }
  node.rotation.x = turn;
}

/** The far corners of a thing, seen from `node`: what `skip` holds is left out. One in `step` of its points is looked at. */
export function cornersOf(node, skip = [], step = 2) {
  node.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
  const best = CORNERS.map(() => ({ f: -Infinity, at: new THREE.Vector3() }));
  const v = new THREE.Vector3();
  const mat = new THREE.Matrix4();
  const visit = (o) => {
    if (skip.includes(o)) return;
    const pos = o.isMesh && o.geometry.attributes.position;
    if (pos) {
      mat.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mat);
        CORNERS.forEach((c, j) => {
          const f = v.dot(c);
          if (f > best[j].f) { best[j].f = f; best[j].at.copy(v); }
        });
      }
    }
    o.children.forEach(visit);
  };
  visit(node);
  return best.filter((b) => b.f > -Infinity).map((b) => b.at);
}
const CORNERS = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) CORNERS.push(new THREE.Vector3(x, y, z).normalize());

/** Turns `o` about its own x, the way that lifts it, until none of `pts` (in its own space) is lower than `floor`. */
function liftClear(root, o, pts, floor, most = 1.6, from = -Infinity, to = Infinity) {
  const low = () => {
    const e = placeOf(o, root, _g.m).elements;
    let y = Infinity;
    for (const q of pts) y = min(y, e[1] * q.x + e[5] * q.y + e[9] * q.z + e[13]);
    return y;
  };
  const x0 = o.rotation.x;
  let y = low();
  if (y >= floor) return;
  o.rotation.x = clamp(x0 + 0.05, from, to);
  const a = low();
  o.rotation.x = clamp(x0 - 0.05, from, to);
  const b = low();
  const way = a >= b ? 1 : -1;
  let best = [y, x0];
  for (let t = 0.05; t <= most; t += 0.05) {
    o.rotation.x = clamp(x0 + way * t, from, to);
    y = low();
    if (y > best[0]) best = [y, o.rotation.x];
    if (y >= floor) break;
  }
  o.rotation.x = best[1];
}

/** The walk, laid under whatever else it is doing: how far each part goes with the stride, `k` of it. */
function gaitOf(C, F) {
  const { pace, run, a } = C;
  // (A man's hips go up and down by how his feet go, which run sooner than the rest of him: src/entities/footfall.js.)
  const jog = C.W.jog ?? run;
  const f = lerp(0.44, -0.44, run);
  const over = sin(a + f);
  const step = -cos(a + f);
  const s0 = F.side0;
  return {
    // The weight over the standing foot, that hip up and the other one dropping as its leg goes through.
    sway: -s0 * over * pace * lerp(0.05, 0.02, run), roll: -s0 * over * pace * lerp(0.055, 0.04, run),
    turn: -s0 * step * pace * lerp(0.12, 0.2, run), twist: s0 * -cos(a + f - 0.25) * pace * lerp(0.1, 0.2, run),
    rise: pace * lerp(-0.014, C.W.upright ? 0.036 : 0.034, jog) * cos(2 * (a + f)), step, over, late: -cos(a + f - 0.4),
    lean: pace * lerp(0.05, 0.26, run), fwd: pace * lerp(0.015, 0.1, run), nod: pace * 0.03 * cos(2 * (a + f) + 0.8),
  };
}

/** Which foot it stands on, out of the same dice on every screen: it goes over to the other every so often. */
function weightOf(m, C, dt) {
  const B = m.fighting;
  const to = C.still * (C.what > 0.5 ? 1 : -1) * (0.55 + 0.45 * abs(C.what - 0.5) * 2);
  B.weight += (to - B.weight) * soon(dt, 1.7);
  return B.weight * C.still;
}

/**
 * Lays pose `T` on the fighter this frame. `rate`: how fast it goes over to it; `calm`: 0 while it strikes. Returns the
 * carriage and how high the body is off the ground.
 */
export function poseFighter(m, dt, T, { t, hk = 0, look = 0, rate = 11, calm = 1, habits = null, every = 3.4, breaths = 1.9, run: running = null, slouch = 0 }) {
  const { fighter: F, parts: p } = m.model;
  const { H } = F;
  const B = (m.fighting ||= { sp: { ...T }, weight: 0, arm: [{ x: 0, v: 0 }, { x: 0, v: 0 }], sag: { x: 0, v: 0 }, whip: { x: 0, v: 0 }, habit: 0, ear: [{ x: 0, v: 0 }, { x: 0, v: 0 }] });
  const C = carriage(m, dt, { t, look, breaths, every });
  const G = gaitOf(C, F);
  const { pace, run } = C;
  const go = calm;

  /* What it means to do: its stance, how that goes at a run, and what it gets up to while nothing is happening. */
  let want = T;
  if (go > 0) {
    want = { ...T };
    if (running) for (const k in running) want[k] = lerp(T[k], running[k], pace * smooth(run) * go);
    if (habits?.length) {
      const calmly = /^(idle|wander)$/.test(m.state || 'idle') && !hk;
      const one = habits[floor(C.what * 0.999 * (habits.length + 1))];
      const into = calmly && one ? ramp(0.08, 0.3, C.into) * (1 - ramp(0.72, 0.95, C.into)) * C.still : 0;
      B.habit += (into - B.habit) * soon(dt, 7);
      if (one) B.one = one;
      if (B.one && B.habit > 0.002) {
        const h = typeof B.one === 'function' ? B.one(C, t) : B.one;
        for (const k in h) want[k] = lerp(want[k], h[k], B.habit);
      }
    }
  }
  const sp = B.sp;
  const k = soon(dt, rate);
  for (const q of KEYS) sp[q] += (want[q] - sp[q]) * k;

  const w = weightOf(m, C, dt) * go;
  const breath = C.breath * (0.6 + C.tired) * (0.35 + 0.65 * go);
  // Struck, it folds over the blow and its shoulders are thrown round, and the head comes after them.
  const hurt = smooth(clamp(hk, 0, 1));
  const [hf, hs] = m.flashDir ? [m.flashDir.x * sin(m.yaw) + m.flashDir.z * cos(m.yaw), m.flashDir.x * cos(m.yaw) - m.flashDir.z * sin(m.yaw)] : [-1, 0];
  const jolt = hurt * (m.hitWeight ? clamp(m.hitWeight, 0.7, 1.5) : 1);
  const acc = clamp((m.accAlong || 0) * 0.03, -0.35, 0.35);

  /* Hips. */
  const b = F.base;
  // On its way it stands up out of its crouch: no one walks far on bent knees.
  const sink = sp.crouch * (1 - (m.model.walk.upright ? 0.2 : 0) * pace * go) + 0.022 * run * pace + 0.09 * jolt + 0.016 * abs(w);
  b.position.set(F.at.x + (sp.side + G.sway + 0.07 * w) * H, F.at.y + (G.rise + 0.004 * breath - sink) * H, F.at.z + (sp.fwd + G.fwd + 0.05 * jolt * hf) * H);
  const hipRoll = G.roll + 0.07 * w + sp.roll * 0.3;
  const hipTurn = sp.turn + G.turn + 0.07 * w;
  const tip = sp.tip + G.lean * 0.4;
  b.rotation.set(tip, hipTurn, hipRoll);

  /* The back, from the hips to the shoulders. */
  const sag = spring(B.sag, acc + jolt * hf * 0.75, 120, 13, dt);
  const lean = sp.lean + G.lean + slouch * C.tired + 0.022 * breath + sag * 0.55;
  const twist = sp.twist + G.twist + jolt * hs * 0.55 - 0.05 * w;
  const roll = sp.roll - G.roll * 0.5 - 0.06 * w - jolt * hs * 0.16;
  p.body.rotation.set(lean - tip, twist - hipTurn, roll - hipRoll);
  p.body.scale.set(1 + 0.006 * breath, 1 + 0.004 * breath, 1 + 0.012 * breath);

  /* The head stays level and on what it looks at. */
  const eyes = clamp(C.yaw * (0.35 + 0.65 * go) + sp.hy, -1.1, 1.1);
  p.head.rotation.set(
    clamp(sp.hx - lean * 0.78 + G.nod - C.high * 0.12 * go + jolt * hf * -0.45, -0.9, 0.9),
    clamp(eyes - twist * 0.85 + jolt * hs * -0.3, -1.15, 1.15),
    sp.hz - roll * 0.8 + C.tilt * go + jolt * hs * 0.25,
  );
  if (F.jaw) F.jaw.rotation.x += (clamp(sp.jaw + 0.28 * hurt + 0.05 * C.tired * (1 + C.breath), 0, 0.5) - F.jaw.rotation.x) * soon(dt, 26);
  F.ears.forEach((e, i) => {
    const s = Math.sign(e.position.x) || 1;
    const back = spring(B.ear[i], 0.35 * (1 - go) + 0.5 * hurt + 0.18 * run * pace, 160, 14, dt);
    e.rotation.set(C.ears[i] * 0.22, s * (back + C.ears[i] * 0.3), s * (0.12 * back - C.ears[i] * 0.18));
  });

  /* The arms come after the shoulders. */
  const sw = pace * F.swing * go;
  const [gl, gr] = [0, 1].map((i) => {
    const mine = i ? -G.late : G.late;
    return spring(B.arm[i], mine * sw * lerp(0.42, 0.8, run) - sag * 0.8 - jolt * 0.7, 190, 20, dt);
  });
  const held = clamp(sp.two, 0, 1);
  // (`F.offers`: how much of its swing the free arm keeps, for one that holds something out on its palm.)
  const loose = F.offers ?? 1;
  p.armL.rotation.set(sp.lx + gl * (1 - held) * loose, sp.ly, -(sp.lz + 0.035 * breath + 0.05 * run * pace) - jolt * 0.3 - roll * 0.35);
  p.elbowL.rotation.set(min(0, sp.le - (sw * lerp(0.12, 0.7, run) + max(0, -gl) * 0.35 * (1 - held)) * loose), 0, 0);
  const carry = F.carry ?? (F.weapon ? lerp(0.26, 0.34, run) : 1);
  p.armR.rotation.set(sp.rx + gr * carry, sp.ry, sp.rz + 0.035 * breath + jolt * 0.25 - roll * 0.35);
  p.elbowR.rotation.set(min(0, sp.re - max(0, -gr) * 0.2 * carry), 0, 0);
  if (F.weapon) {
    const { node, off, roll: axis } = F.weapon;
    // The weight of it drags behind the hand.
    const drag = spring(B.whip, clamp(gr * 0.12 + sag * 0.3 + G.rise * 1.6, -0.3, 0.3), 90, 9, dt);
    const wrist = sp.rb + off - sp.rx - sp.re - lean + drag * go;
    // An arm held out to the side would lean the weapon in over his head: the hand holds it straight again.
    const out = clamp(sp.rz, -1.2, 1.2);
    if (axis === 'y') node.rotation.set(wrist, sp.rr * (F.weapon.way ?? 1) * -1, -Math.atan(cos(sp.re + wrist) * Math.tan(out)) - (F.weapon.way ?? 1) * sp.ra, 'XZY');
    else node.rotation.set(wrist, -Math.atan(sin(sp.re + wrist) * Math.tan(out)) + sp.ra, sp.rr, 'XYZ');
    offFloor(m, F.weapon);
    // The fist turns with what it holds, as far as a wrist goes.
    if (F.weapon.wrist && F.handR) F.handR.rotation.set(clamp(node.rotation.x - off, -0.75, 0.75), node.rotation.y * 0.5, clamp(node.rotation.z, -0.5, 0.5), 'XZY');
    takeHold(F, smooth(held));
  }
  if (F.shield) {
    // It faces the way he means it to, however the arm behind it is bent, and swings a little with his shoulders.
    placeOf(F.shield.parent, m.model.root, _g.m);
    _g.q.setFromRotationMatrix(_m.extractRotation(_g.m)).invert();
    F.shield.quaternion.copy(_g.q).multiply(_g.r.setFromEuler(_f.set(sp.sp + lean * 0.25 - gl * 0.12, sp.sy + (twist - sp.twist) * 0.6, sp.sr + roll * 0.5, 'YXZ')));
    if (F.second) offFloor(m, F.second);
  }
  if (F.second && F.handL) {
    _f.setFromQuaternion(F.shield.quaternion, 'XZY');
    F.handL.rotation.set(clamp(_f.x - PI / 2, -0.75, 0.75), _f.y * 0.5, clamp(_f.z, -0.5, 0.5), 'XZY');
  } else if (F.handL) {
    const hang = clamp(-(lean + p.armL.rotation.x + p.elbowL.rotation.x) * 0.3, -0.35, 0.5);
    F.handL.quaternion.copy(ONE);
    F.handL.rotation.set(lerp(sp.lw + (1 - (sp.lw ? 1 : 0)) * hang - B.arm[0].v * 0.03, 0, held), 0, 0);
  }

  /* The feet: where the stance has them; at a walk they are the walk's own. */
  const spread = 0.045 * abs(w);
  for (const i of [0, 1]) {
    const s = i ? -F.side0 : F.side0;
    poseFoot(m.model, i, (sp[`x${i}`] + s * spread) * H, sp[`u${i}`] * H, sp[`z${i}`] * H, sp[`u${i}`] > 0.05 ? 0.4 : 0);
  }
  Object.assign(B, { C, G, w });
  return C;
}

/** Skirts, robes and tails, once the legs under them are where they will be drawn. */
export function hangCloth(m, dt) {
  const { fighter: F, walk: W } = m.model;
  if (!F.drapes.length || !(dt > 0)) return;
  const B = m.fighting;
  const C = B?.C;
  if (!C) return;
  const t = m.t + (m.phase || 0);
  const v = clamp((m.avx || 0) * sin(m.yaw) + (m.avz || 0) * cos(m.yaw), -5, 5);
  const across = clamp((m.avx || 0) * cos(m.yaw) - (m.avz || 0) * sin(m.yaw), -4, 4);
  const legs = W.legs.map((L) => {
    const e = _e.setFromQuaternion(L.hip.quaternion, 'ZXY');
    return clamp(Math.tan(clamp(-e.x, -0.9, 0.9)), -0.6, 0.6);
  });
  const limbs = F.side0 < 0 ? W.legs : [W.legs[1], W.legs[0]];
  for (const d of F.drapes) stirDrape(d, dt, {
    limbs, fwd: (-0.045 * v - B.sag.x * 0.5) * (d.long ? 0.3 : 1), side: -0.05 * across - B.G.sway * 1.6 + (B.w || 0) * 0.02, open: min(0.3, abs(m.yawRate || 0) * 0.05) + 0.03 * C.run + (d.long ? 0.7 * gatherRobe(d, placeOf(d.mesh.parent, m.obj, _way)) : 0),
    legs: F.side0 < 0 ? legs : [legs[1], legs[0]],
    wave: [0.012 + 0.03 * C.pace, t * 1.7 + C.a],
  });
}
const _e = new THREE.Euler();

/**
 * Struck down. `way` 1 falls on its face, -1 on its back; `side` which shoulder goes first. Its knees give, it goes over them,
 * and lies as it lands with its arms flung out. `flat` is how thick it is lying down, by the length of its leg.
 * `pose`: what of him lies otherwise, or a function of how far over he is and the side that goes first.
 */
export function fallFighter(m, dt, u, side, { way = 1, flat = 0.3, knees = 0.36, down = 0.78, pose = {}, settle = null } = {}) {
  const { fighter: F, parts: p, root, walk: W } = m.model;
  const { H } = F;
  const D = (m.felled ||= { ...(m.fighting?.sp || STAND), bx: p.body.rotation.x, by: p.body.rotation.y, bz: p.body.rotation.z });
  const give = ramp(0, knees, u);
  const w = clamp((u - knees * 0.55) / (down - knees * 0.55), 0, 1);
  const over = w * w * (2.3 - 1.3 * w) + (u > down ? Math.exp(-(u - down) * 9) * sin((u - down) * 27) * 0.035 : 0);
  const limp = ramp(down * 0.8, down * 1.7, u);
  const k = soon(dt, 16);
  const go = (o, x, y, z, q = k) => {
    o.rotation.x += (x - o.rotation.x) * q;
    o.rotation.y += (y - o.rotation.y) * q;
    o.rotation.z += (z - o.rotation.z) * q;
  };
  // Down on its knees first, then over them; the body slides out from over its feet as it lies down.
  const kneel = 0.42 * give * (1 - over);
  root.rotation.set(way * over * PI * 0.5, 0, side * 0.16 * over);
  root.position.set(0, lerp(0, flat * H, over), (way > 0 ? -0.75 : 0.75) * H * over);
  const b = F.base;
  b.position.x += (F.at.x - b.position.x) * k;
  b.position.y += (F.at.y - kneel * H - b.position.y) * soon(dt, 22);
  b.position.z += (F.at.z - way * 0.1 * H * give * (1 - over) - b.position.z) * k;
  go(b, way * 0.18 * give * (1 - over), side * 0.2 * over, 0);
  const T = way > 0
    ? { bx: 0.35 * give * (1 - over) - 0.06 * over, by: side * 0.24 * over, hx: lerp(-0.42 * (1 - give) + 0.45 * give, -0.22, over), hy: side * 0.95 * over, armR: [lerp(0.35, -2.5, over), 0, lerp(0.35, 0.55, over)], armL: [lerp(0.2, -0.35, over), 0, -lerp(0.4, 0.85, over)], er: -0.5, el: -0.7 }
    : { bx: -0.3 * give * (1 - over), by: side * 0.2 * over, hx: lerp(-0.4 * give, 0.12, over), hy: side * 0.6 * over, armR: [lerp(-0.9, 0.3, over), 0, lerp(0.7, 1.25, over)], armL: [lerp(-1.2, 0.34, over), 0, -lerp(0.7, 1.05, over)], er: lerp(-0.6, -0.08, over), el: lerp(-0.7, -0.14, over) };
  Object.assign(T, typeof pose === 'function' ? pose(over, side) : pose);
  go(p.body, T.bx, T.by, 0);
  p.body.scale.set(1, 1, 1);
  go(p.head, T.hx, T.hy, side * 0.12 * over);
  // Once they have come to rest on the ground nothing pulls at the arms any more, or they would tremble on it.
  const pull = k * (1 - ramp(down * 1.3, down * 1.7, u));
  go(p.armR, ...T.armR, pull);
  go(p.armL, ...T.armL, pull);
  go(p.elbowR, T.er, 0, 0, pull);
  go(p.elbowL, T.el, 0, 0, pull);
  if (F.handL) go(F.handL, 0.25 * limp, 0, 0);
  if (F.jaw) F.jaw.rotation.x += (0.3 * (1 - limp * 0.5) - F.jaw.rotation.x) * k;
  for (const e of F.ears) go(e, 0, (Math.sign(e.position.x) || 1) * 0.3, 0);
  // While it is up its feet hold and its knees fold under it; going over, the legs come away and lie loose.
  if (over < 0.5) for (const i of [0, 1]) poseFoot(m.model, i, 0, W.legs[i].toe * sin(0.5 * give), way * (i ? -0.12 : 0.04) * H * give, 0.5 * give);
  W.legs.forEach((L, i) => {
    if (over < 0.02) return;
    const q = soon(dt, 5 + 14 * over);
    const s = i ? 1 : -1;
    const bent = way > 0 ? [(i ? 0.02 : -0.1) * 1, 0.1 + (i ? 0.35 : 0)] : [(i ? -0.5 : -0.08), i ? 0.85 : 0.12];
    go(L.hip, lerp(L.hip.rotation.x, bent[0], 1), 0, s * -F.side0 * 0.1, q);
    go(L.knee, bent[1], 0, 0, q);
    go(L.foot, way > 0 ? 0.75 : 0.35, 0, 0, q);
  });
  // One with a way of his own of going down on his knees and lying: his legs and how high he is, before his arms find the ground.
  settle?.(m, dt, u, over);
  // Whatever is flung out comes to rest on the ground, not in it.
  if (over > 0.25) {
    root.updateMatrix();
    for (const { arm, elbow, up, low } of F.limbs) {
      liftClear(m.obj, arm, up, 0.01);
      liftClear(m.obj, elbow, low, 0.01, 2.2, -2.3, 0);
      liftClear(m.obj, arm, low.map((v) => v.clone().applyEuler(elbow.rotation).add(elbow.position)), 0.01);
    }
  }
  const limbs = F.side0 < 0 ? W.legs : [W.legs[1], W.legs[0]];
  for (const d of F.drapes) stirDrape(d, dt, { limbs, fwd: way * -0.12 * sin(min(1, over) * PI), open: 0.08 * over + (d.long ? 0.7 * gatherRobe(d, placeOf(d.mesh.parent, m.obj, _way)) : 0) });
  D.over = over;
  return { over, give, limp };
}

const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _pi = new THREE.Matrix4();
/**
 * What it held falls out of its hand: from where it was as it died to lying flat beside it. `to`: [x, z] where, in the
 * model's metres; `turn`: which way it points; `over`: which of its sides it lies on; `tilt`: how far its head is off the ground, if it is a thick one.
 */
export function dropHeld(m, node, dt, u, { from = 0.2, to = [0.9, 0.4], turn = 0, over = 0, tilt = 0, long = 0.42, weapon = m.model.fighter.weapon, as = 'dropped' } = {}) {
  const o = m.obj;
  const D = (m[as] ||= {});
  if (u < from) return;
  node.parent.updateWorldMatrix(true, false);
  o.updateWorldMatrix(true, false);
  if (!D.at) {
    node.updateWorldMatrix(true, false);
    _pi.copy(o.matrixWorld).invert().multiply(node.matrixWorld);
    D.at = new THREE.Vector3();
    D.q = new THREE.Quaternion();
    _pi.decompose(D.at, D.q, _p);
    // A blade held along y is laid down first; then it is rolled about its own length, and turned.
    D.to = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0));
    if ((weapon.roll || 'y') === 'y') D.to.multiply(_q.setFromEuler(new THREE.Euler(PI / 2 - tilt, 0, 0))).multiply(_q.setFromEuler(new THREE.Euler(0, over, 0)));
    else D.to.multiply(_q.setFromEuler(new THREE.Euler(0, 0, over)));
    D.high = 0.01 - Math.min(...weapon.tips.map((v) => _at.copy(v).applyQuaternion(D.to).y));
  }
  const k = clamp((u - from) / long, 0, 1);
  // It falls faster and faster, rings on the ground once, and is still.
  const after = u - from - long;
  const hop = after > 0 && after < 0.16 ? sin((after / 0.16) * PI) * 0.05 : 0;
  _p.set(lerp(D.at.x, to[0], k), lerp(D.at.y, D.high, k * k) + hop, lerp(D.at.z, to[1], k));
  _q.copy(D.q).slerp(D.to, smooth(min(1, k * 1.05)));
  for (const v of weapon.tips) _p.y = max(_p.y, 0.01 - _at.copy(v).applyQuaternion(_q).y);
  const world = _pi.compose(_p, _q, ONE_V).premultiply(o.matrixWorld);
  world.premultiply(new THREE.Matrix4().copy(node.parent.matrixWorld).invert());
  world.decompose(node.position, node.quaternion, node.scale);
  D.down = k >= 1;
}
const ONE_V = new THREE.Vector3(1, 1, 1);
const _hang = new THREE.Quaternion();
/** Whichever way its joint is, this hangs `down` (in the world), `k` of the way there. */
export function hangsBy(o, down, k) {
  o.parent.updateWorldMatrix(true, false);
  _q.setFromRotationMatrix(_pi.extractRotation(o.parent.matrixWorld)).invert();
  o.quaternion.slerp(_hang.setFromUnitVectors(_p.set(0, -1, 0), _at.copy(down).applyQuaternion(_q).normalize()), k);
}
