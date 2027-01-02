import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS, STAR_BOLT } from '../../data/grandBosses.js';
import { FEL_BOLT, felBoltMs } from '../../data/orcWarband.js';
import { carriage, clamp, glance, lerp, ramp, smooth, soon, spring, under } from '../beastMoves.js';
import { keysAt } from '../blow.js';
import { clock } from '../elfRig.js';
import { bodyOf } from './carve.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { makeGrand } from '../grand/brain.js';
import { makeCritter } from '../grand/critter.js';
import { carvedBody } from '../grand/fighterBody.js';
import { carriedOn } from '../grand/leap.js';
import { tone } from '../grand/looks.js';

/**
 * One performer for every body in Gidra's raids (src/data/gidraBosses.js), whatever it goes about on: two legs, four or eight, a belly, or nothing. A
 * body says what its joints are and what hangs from them, and writes what it does as rows of poses; how its feet keep the floor, how its weight goes on
 * going, how its loose parts come after and how it breathes and looks about it are here.
 *
 * `spec`:
 *   U            metres to a unit of its carving, made the first time one is met: `pieces`, `paint`, `bounds` and `K` as bodyOf takes them (src/entities/gidra/carve.js)
 *   joints       { name: [parent, [x, y, z], piece] }, each where it is carved, +z the way it faces and +x its left. The first is its body and hangs from
 *                nothing. `name*` is a pair, `nameL` at x and `nameR` at -x, each on its own side's parent where that is a pair too. It wears the piece of
 *                its name, or the one named here (null: none); `{ hide: true }` after it: not seen until a pose shows it (`name~`)
 *   legs         [{ hip, knee, foot, toes, bend, sole, toe, heel, wide }], front before back, each by a pair's name: bend 1 a man's knee, -1 a dog's hock;
 *                sole, toe and heel in units (giveFeet, src/entities/footfall.js). Left out: it has none, and drifts. For one that stands splayed, as a crab or a
 *                spider does: `swivel` the joint its hip hangs from, which turns to face the foot, and `splay` how far round that is as it stands (0 ahead, PI / 2 straight
 *                out); the leg itself is carved going out straight ahead (+z) of that joint
 *   feet         what else giveFeet should know (lift, stride, stay...)
 *   ropes        [{ joints, from: [joint, [x, y, z]], len, high, bend, wave, rate, lie }]: a long body that goes where what it follows has gone: see `rope` below
 *   chains       [{ joints, sway, lift, stiff, damp, lag, curl }]: a tail, an ear, a train: each joint comes a little after the one before it
 *   hands        [{ arm, fore, hand, pole, swing }] (or pairs, `arm*`): arms that are written by where the hand is (`hand>` in a pose) and not by how each joint is turned. `pole` is
 *                which way its elbow goes ([0.6, -1, -0.5], of the left one), `swing` how many units it swings as it walks
 *   grips        [{ arm, fore, hand, on, at, pole, when }]: a hand kept on what the other holds: `on` the joint it takes hold of, `at` where on it, in units,
 *                `pole` which way the elbow goes. A pose lets go of it with `let` 1
 *   head         which joint its eyes and mouth are on ('head')
 *   neck         [[joint, share], ...]: how it looks about, and how much of that each of them does
 *   arms         [[joint, swing], ...]: what swings as it walks, against the leg of its side
 *   gait         { sway, bob, lean, roll } times the ordinary; `hover` metres off the floor, `drift` how far up and down it goes there, `pace` strides a metre (without legs)
 *   stand        the pose it stands in (added to how it is carved); `hunt` the same with a hunter before it
 *   going        and the same again for as long as it goes along at its ease: a staff taken up off the floor
 *   moves        { attack: { wind, rows, stage(put, s, info), free } }, rows as in src/entities/blow.js: [seconds from the blow, pose, ease], null for how it stands
 *   habits       [[name, rows], ...] what it does left alone, one every `every` seconds (11)
 *   special      the rows of its signature attack (src/data/bossSpecials.js), for one that has one: seconds from the start of the strike, in which its marks land one by one
 *   dies         { rows, gone, balls, then(m, u, tools) }: its end, seconds from its death; `balls` [[joint, x, y, z, r]] in units keep it out of the floor
 *   light        { calm, hunt, rage }: how bright what glows on it is
 *   steer(m, now, k)  the last word on its pose before its body is put where it goes: `now` is the numbers of it (`now.fwd`, `now.spin`), for what rows cannot know
 *   tick(m, dt, k)  whatever else it has: k { p the joints, t, s, atk, move, wind, pace, a, calm, rage, hk, v(channel), C }
 *   strikers     [[joint, kind], ...]: what of it strikes, 'claw' or 'blade'
 *
 * A pose is { joint: [x, y, z] } in radians from how it stands (a pair's `name*` is its left one; the right is its mirror image), and
 *   'hand*>': [x, y, z]  where that hand is, in units, as it would be carved there; it goes with what the arm hangs from. Left out: where its stance has it, or where it was carved
 *   'hand*@': [x, y, z, roll]  which way what it holds points (its +z as carved), whatever the arm is doing: [0, 0, 1] straight ahead, [0, 1, 0] up, and rolled about that line.
 *                        Its edge, if it was carved facing down, leads in an overhead stroke; roll it a quarter turn for one from the side. Any joint may be pointed so. In the
 *                        rows of a move these two are what they say, and everything else is over and above how it stands
 *   'name+': [x, y, z]   moved, in units           'name~': n   grown by so much (-1 to nothing)
 *   'foot0': [x, y, z, tip], 'feet*'               the legs' own feet, in metres of the model, off the floor as soon as y is (feet*: the front pair, hind*: the back)
 *   up, fwd, side        metres of the model       pitch (nose down), turn (to its left), roll, spin (all the way round: whole turns are not unwound)
 *   sq                   squashed (1: a third flatter)      shake    a shiver, metres      glow   brighter by so much
 *   whole                its feet turn and tip with its body (1), and do not keep to the way it faces: for a run side-on, a spin, a roll, a fall on its back
 *   gone                 how much of a leap is behind it     free   its feet are not on the floor      let  the other hand lets go
 *   coil                 how far a rope has drawn itself into a ring       flow   how much it waves       rear   how much of its front is up
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sign, asin, sqrt, acos } = Math;
const TAU = PI * 2;
const AT_IT = /wind|recover|^(?!idle|wander|chase).*$/;
const NEVER = { test: () => false };
const EVERY = 11;
/** What a pose says outright, and does not add to how it stands. */
const SAID = /[>@]\.[xyztw]$/;
const WHOLE = new Set(['up', 'fwd', 'side', 'pitch', 'turn', 'roll', 'spin', 'sq', 'shake', 'glow', 'gone', 'free', 'whole', 'let', 'coil', 'flow', 'rear']);

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Vector3();
const _h = new THREE.Vector3();
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _p = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _f = new THREE.Vector3();

/* ------------------------------------------------------------ poses ------------------------------------------------------------ */

const flats = new WeakMap();
/** A pose as plain numbers, `joint.x` and so on, its pairs told apart. Worked out once. */
function flat(pose) {
  if (!pose) return NONE;
  let out = flats.get(pose);
  if (out) return out;
  out = {};
  const put = (name, v) => {
    const list = typeof v === 'number' ? [v] : v;
    if (/[>@]$/.test(name)) out[`${name}.w`] = 1;
    if (name.endsWith('~')) { out[name] = list[0]; return; }
    ['x', 'y', 'z', 't'].forEach((k, i) => { if (list[i] !== undefined) out[`${name}.${k}`] = list[i]; });
  };
  for (const [name, v] of Object.entries(pose)) {
    if (WHOLE.has(name)) { out[name] = v; continue; }
    const star = name.indexOf('*');
    if (star < 0) { put(name, v); continue; }
    const [stem, kind] = [name.slice(0, star), name.slice(star + 1)];
    const list = typeof v === 'number' ? [v] : v;
    if (stem === 'feet' || stem === 'hind') {
      const k = stem === 'feet' ? 0 : 2;
      put(`foot${k}`, list);
      put(`foot${k + 1}`, [-list[0], ...list.slice(1)]);
      continue;
    }
    put(`${stem}L${kind}`, list);
    // Turned the other way about y and z, and moved the other way along x.
    put(`${stem}R${kind}`, kind === '~' ? list : kind === '+' || kind === '>' ? [-list[0], list[1] || 0, list[2] || 0] : kind === '@' ? [-list[0], list[1] || 0, list[2] || 0, -(list[3] || 0)] : [list[0], -(list[1] || 0), -(list[2] || 0)]);
  }
  flats.set(pose, out);
  return out;
}
const NONE = {};
/** What `rows` come to `s` seconds from the blow, over the way it stands. */
function read(rows, s, wind, wrote, out) {
  const [a, b, k] = keysAt(rows, s, wind, wrote);
  const [A, B] = [flat(a), flat(b)];
  for (const n in A) out[n] = (out[n] || 0) + A[n] * (1 - k);
  for (const n in B) {
    // A body that has gone right round is as it was: it does not unwind.
    if (n === 'spin' && !(B[n] === A[n])) { out[n] = (out[n] || 0) + B[n] * k; continue; }
    out[n] = (out[n] || 0) + B[n] * k;
  }
  if (A.spin && B.spin === undefined) out.spin = A.spin + (Math.round(A.spin / TAU) * TAU - A.spin) * k;
  return out;
}

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

const sides = (name) => (name.includes('*') ? [[name.replace('*', 'L'), 1], [name.replace('*', 'R'), -1]] : [[name, 0]]);

function build(spec) {
  const U = spec.U;
  const form = (spec.carved ||= spec.form ? spec.form() : bodyOf(spec));
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const root = new THREE.Group();
  const p = {};
  const where = {};
  const rest = {};
  let first = null;
  for (const [name, [parent, at, piece, more = {}]] of Object.entries(spec.joints)) {
    for (const [id, side] of sides(name)) {
      const pos = [at[0] * (side || 1), at[1], at[2]];
      const on = parent && (side ? parent.replace('*', side > 0 ? 'L' : 'R') : parent);
      const base = on ? where[on] : [0, 0, 0];
      const made = piece === undefined ? name : piece;
      const geo = made && (side ? made.replace('*', side > 0 ? 'L' : 'R') : made);
      const g = joint(on ? p[on] : root, [pos[0] - base[0], pos[1] - base[1], pos[2] - base[2]], geo && form.geos[geo] ? geo : null);
      g.name = id;
      p[id] = g;
      where[id] = pos;
      rest[id] = g.position.clone();
      if (more.hide) { g.scale.setScalar(0.001); g.visible = false; }
      g.userData.hide = !!more.hide;
      first ||= id;
    }
  }
  const legs = (spec.legs || []).flatMap((l) => [['L', 1], ['R', -1]].map(([k]) => {
    const at = (n) => (n ? p[n.replace('*', k)] : null);
    return { hip: at(l.hip), knee: at(l.knee), foot: at(l.foot), toes: at(l.toes), bend: l.bend ?? 1, sole: l.sole * U, toe: l.toe * U, heel: l.heel * U, wide: l.wide ?? 1, swivel: at(l.swivel) };
  }));
  (spec.legs || []).forEach((l, i) => { for (const n of [0, 1]) if (legs[i * 2 + n].swivel) legs[i * 2 + n].swivel.rotation.y = (n ? -1 : 1) * (l.splay ?? PI / 2); });
  const model = { root, body: p[first], mat, tris: form.tris, rest, where, fire, parts: { ...p, body: p[first], head: p[spec.head || 'head'] || p[first], fire, legs: legs.map((l) => l.hip) } };
  model.parts.strikers = (spec.strikers || []).flatMap(([n, kind]) => sides(n).map(([id]) => ({ node: p[id], kind })));
  if (legs.length) {
    giveFeet(model, { legs, lift: 0.26, soft: 0.04, heels: false, busy: AT_IT, air: NEVER, give: 0.6, ...spec.feet });
    model.walk.legs.forEach((_, i) => poseFoot(model, i));
    model.settle = (m, dt) => settleFeet(m, dt);
  } else model.settle = () => {};
  return model;
}

/* ------------------------------------------------------------ two bones to a place ------------------------------------------------------------ */

/** Turns `o` by `q`, which is the world's, where it is. */
function turnBy(o, q) {
  o.parent.getWorldQuaternion(_r);
  o.quaternion.premultiply(_p.copy(_r).invert().multiply(q).multiply(_r));
  o.updateMatrixWorld(true);
}
/** Brings the end of a limb (`arm`, `fore`, `hand`) to `to`, a place in the world, its elbow towards `pole`. */
export function reachFor(arm, fore, hand, to, pole, k = 1) {
  if (!(k > 0.002)) return;
  arm.getWorldPosition(_s);
  fore.getWorldPosition(_e);
  hand.getWorldPosition(_h);
  const [a, b] = [_s.distanceTo(_e), _e.distanceTo(_h)];
  _t.lerpVectors(_h, to, k).sub(_s);
  const far = clamp(_t.length(), abs(a - b) * 1.02, (a + b) * 0.998);
  _t.normalize();
  const c = clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1);
  _w.copy(pole).addScaledVector(_t, -pole.dot(_t));
  if (_w.lengthSq() < 1e-6) _w.set(0, -1, 0).addScaledVector(_t, _t.y);
  _w.normalize();
  // Where its elbow goes; then each bone is turned to point there.
  _v.copy(_t).multiplyScalar(a * c).addScaledVector(_w, a * sqrt(1 - c * c));
  const end = _t.clone().multiplyScalar(far);
  const elbow = _v.clone();
  turnBy(arm, _q.setFromUnitVectors(_e.sub(_s).normalize(), elbow.clone().normalize()));
  fore.getWorldPosition(_e);
  hand.getWorldPosition(_h);
  turnBy(fore, _q.setFromUnitVectors(_h.sub(_e).normalize(), end.add(_s).sub(_e).normalize()));
}
function grip(m, spec, g) {
  const p = m.model.parts;
  const k = (1 - clamp(m.pup?.now.let || 0, 0, 1)) * (g.when ? g.when(m) : 1);
  if (!(k > 0.002) || p[g.on].visible === false) return;
  const to = p[g.on].localToWorld(new THREE.Vector3(g.at[0], g.at[1], g.at[2]).multiplyScalar(spec.U));
  const pole = new THREE.Vector3(...(g.pole || [0.5, -1, -0.4])).transformDirection(m.model.root.matrixWorld);
  reachFor(p[g.arm], p[g.fore], p[g.hand], to, pole, k);
  if (g.turn !== false) {
    // The hand lies along what it holds.
    p[g.on].getWorldQuaternion(_q);
    if (g.set) _q.multiply(_p.setFromEuler(new THREE.Euler(...g.set)));
    p[g.hand].parent.getWorldQuaternion(_r).invert();
    p[g.hand].quaternion.slerp(_r.multiply(_q), k);
  }
}

/** The joint a splayed leg hangs from turned to where its foot is going to be, `at` in the model's space. */
function face(leg, at) {
  _m.identity();
  for (const g of leg.chain) { if (g === leg.swivel) break; g.updateMatrix(); _m.multiply(g.matrix); }
  _v.copy(at).applyMatrix4(_m.invert()).sub(leg.swivel.position);
  leg.swivel.rotation.y = atan2(_v.x, _v.z);
}

const AHEAD = new THREE.Vector3(0, 0, 1);
/** Its hands go where the pose has them, and what is pointed points there. `mixed(name, sign)` is what the pose and the stance come to: [x, y, z, t, how much of it there is]. */
function limbs(m, spec, mixed, k) {
  const { model } = m;
  const p = model.parts;
  const U = spec.U;
  const P = m.pup;
  model.root.updateMatrixWorld(true);
  for (const h of spec.hands || []) for (const [id, side] of sides(h.hand)) {
    const on = (n) => n.replace('*', side > 0 ? 'L' : 'R');
    const [arm, fore, hand] = [p[on(h.arm)], p[on(h.fore)], p[id]];
    const base = model.where[arm.parent.name];
    const home = model.where[id];
    const q = mixed(`${id}>`);
    const to = home.map((at, i) => q[i] + at * (1 - q[4]));
    // (It begins where its stance has it, as what it holds begins pointed: a sword that was carved level is not stood in the floor for a frame.)
    const S = ((P.reach ||= {})[id] ||= to.slice());
    for (const i of [0, 1, 2]) S[i] += (to[i] - S[i]) * k.fast;
    const sway = (h.swing ?? 0) * k.walk * sin(k.a) * (side || 1);
    _h.set((S[0] - base[0]) * U, (S[1] - base[1] + abs(sway) * 0.2) * U, (S[2] - base[2] - sway) * U).applyMatrix4(arm.parent.matrixWorld);
    const o = h.pole || [0.6, -1, -0.5];
    reachFor(arm, fore, hand, _h.clone(), new THREE.Vector3(o[0] * (side || 1), o[1], o[2]).transformDirection(model.root.matrixWorld), 1);
  }
  for (const id of (P.aimed ||= Object.keys(p).filter((n) => p[n]?.isObject3D && P.aims?.has(n)))) {
    const q = mixed(`${id}@`);
    const S = ((P.point ||= {})[id] ||= [q[0], q[1], q[2] || 0.01, q[3], q[4]]);
    for (const i of [0, 1, 2, 3, 4]) S[i] += (q[i] - S[i]) * k.fast;
    if (!(S[4] > 0.01)) continue;
    _v.set(S[0], S[1], S[2]);
    if (_v.lengthSq() < 1e-6) _v.copy(AHEAD);
    _q.setFromUnitVectors(AHEAD, _v.normalize()).multiply(_p.setFromAxisAngle(AHEAD, S[3]));
    _q.premultiply(_p.setFromAxisAngle(UP, k.yaw)).premultiply(model.root.getWorldQuaternion(_r));
    const o = p[id];
    o.parent.getWorldQuaternion(_r).invert();
    o.quaternion.slerp(_r.multiply(_q), min(1, S[4]));
    o.updateMatrixWorld(true);
  }
  for (const g of spec.grips || []) grip(m, spec, g);
}
const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------ long bodies ------------------------------------------------------------ */

/**
 * A rope of joints, every one of them hung from the root, that follows what is before it as a snake's body follows its head.
 *   from   the joint it begins at, and where on that, in units           len    how long each piece is, in units (its piece is carved from 0 back to -len)
 *   high   how high each piece is over the floor, in units: a number, or a list     wave   how far it throws itself from side to side, in units, `n` waves to its length
 *   rate   how fast that goes, a second at rest; it hurries with the body            bend   the most one piece turns from the last, radians
 *   ring   how wide across it lies when it coils (`coil`), in units                 rise   how far it goes up and down as well (for what swims in the air)
 */
function rope(m, spec, R, n, P, k) {
  const U = spec.U;
  const { model, obj } = m;
  const S = (P.ropes[n] ||= { at: [], phase: 0, was: null });
  const size = obj.scale.y;
  const long = R.len * U * size;
  model.root.updateMatrixWorld(true);
  const from = model.parts[R.from[0]].localToWorld(_v.set(...R.from[1]).multiplyScalar(U)).clone();
  const count = R.joints.length;
  const [sy, cy] = [sin(m.yaw), cos(m.yaw)];
  // Somewhere else all at once (met for the first time, or carried off): it lies out straight behind.
  if (!S.at.length || S.at[0].distanceTo(from) > long * 3) S.at = Array.from({ length: count + 1 }, (_, i) => new THREE.Vector3(from.x - sy * long * i, from.y, from.z - cy * long * i));
  S.phase += k.dt * (R.rate ?? 1.4) * (1 + 2.4 * k.pace + 1.6 * abs(k.v('flow')));
  S.at[0].copy(from);
  const coil = clamp(k.v('coil'), 0, 1);
  const give = R.bend ?? 0.5;
  let [px, pz] = [sy, cy];
  for (let i = 1; i <= count; i++) {
    const [a, b] = [S.at[i - 1], S.at[i]];
    let dx = a.x - b.x;
    let dz = a.z - b.z;
    if (coil > 0.001) {
      // Round the middle of it, from wherever it begins, a turn and then some.
      const r = (R.ring ?? 30) * U * size * (1 - 0.25 * (i / count));
      const t = m.yaw + PI + (i * long) / r;
      const c = [m.x + sin(t) * r, m.z + cos(t) * r];
      dx = lerp(dx, a.x - c[0], coil * soon(k.dt, 9));
      dz = lerp(dz, a.z - c[1], coil * soon(k.dt, 9));
    }
    const l = hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    // No sharper a turn than it has a back for.
    const off = atan2(px * dz - pz * dx, px * dx + pz * dz);
    if (abs(off) > give) {
      const t = sign(off) * give;
      [dx, dz] = [px * cos(t) - pz * sin(t), px * sin(t) + pz * cos(t)];
    }
    const high = (Array.isArray(R.high) ? R.high[min(i, R.high.length - 1)] : R.high) * U * size;
    const ground = m.game?.world?.heightAt?.(b.x, b.z);
    const floor_ = Number.isFinite(ground) ? clamp(ground, m.y - 1, m.y + 1) : m.y;
    const lift = (R.rise || 0) * U * size * sin(S.phase * 0.8 - (i / count) * TAU * (R.n ?? 1.2)) + (k.v(`lift${i}`) || 0);
    const y = floor_ + high + lift + k.v('up') * size * (R.up ?? 0) * (1 - i / count) + k.hover * size;
    const dy = clamp(a.y - lerp(b.y, y, soon(k.dt, R.heavy ?? 12)), -long * 0.85, long * 0.85);
    const flat_ = sqrt(max(0.04, 1 - (dy / long) ** 2)) * long;
    b.set(a.x - dx * flat_, a.y - dy, a.z - dz * flat_);
    [px, pz] = [dx, dz];
  }
  // It is drawn a little to one side and the other of where it lies, more of it towards the end.
  const wave = (R.wave || 0) * U * (0.35 + 0.65 * min(1, k.pace + k.v('flow')));
  const pts = S.at.map((q, i) => {
    const o = model.root.worldToLocal(q.clone());
    const w = wave * ramp(0, 0.35, i / count) * sin(S.phase * 2 - (i / count) * TAU * (R.n ?? 1.2));
    const t = atan2(S.at[max(0, i - 1)].x - S.at[min(count, i + 1)].x, S.at[max(0, i - 1)].z - S.at[min(count, i + 1)].z) - m.yaw;
    o.x += cos(t) * w;
    o.z -= sin(t) * w;
    return o;
  });
  R.joints.forEach((id, i) => {
    const o = model.parts[id];
    const [a, b] = [pts[i], pts[i + 1]];
    o.position.copy(a);
    const d = _w.subVectors(a, b);
    const l = d.length() || 1e-3;
    o.rotation.order = 'YXZ';
    o.rotation.set(-asin(clamp(d.y / l, -1, 1)), atan2(d.x, d.z), (R.roll?.(i / count, k) || 0) + (k.now[`${id}.z`] || 0));
    o.scale.set(1, 1, l / (R.len * U));
  });
  S.pts = pts;
}

/* ------------------------------------------------------------ a frame of it ------------------------------------------------------------ */

/** `k`: { t, s, wind (how long the windup is), move, atk, hk, look, rage, dead } */
export function perform(m, dt, spec, k) {
  const { model } = m;
  const { parts: p, rest, walk: W } = model;
  const U = spec.U;
  const P = (m.pup ||= { now: {}, calm: 1, sway: { x: 0, v: 0 }, sink: { x: 0, v: 0 }, jolt: 0, ropes: {}, loose: {}, a: 0, pace: 0, seen: null });
  const { move = null, s = 0, wind = 1, hk = 0, atk = null, dead = false } = k;
  const t = clock(m);
  const calm = !move && !dead && /^(idle|wander)$/.test(m.state || 'idle');

  /* How it goes along. */
  let C;
  if (W) C = carriage(m, dt, { t, look: k.look || 0, breaths: spec.gait?.breaths ?? 1.7, every: 4.5 });
  else {
    const v = hypot(m.avx || 0, m.avz || 0);
    P.pace += ((dead ? 0 : min(1, v / 1.6)) - P.pace) * soon(dt, 6);
    P.a += dt * TAU * (0.16 + ((spec.gait?.pace ?? 0.5) * v) / (m.baseScale || 1));
    const G = glance(m, t, 4.5);
    C = (m.carriage ||= { yaw: 0, high: 0, tilt: 0 });
    const hunting = !calm;
    const r = soon(dt, 5);
    C.yaw += ((hunting ? clamp(k.look || 0, -0.9, 0.9) : G.yaw * 0.6) - C.yaw) * r;
    C.high += ((hunting ? 0 : G.high) - C.high) * r;
    C.tilt += ((hunting ? 0 : G.tilt * 0.14) - C.tilt) * r;
    Object.assign(C, { pace: P.pace, run: P.pace, gallop: 0, a: P.a, breath: sin(t * 1.7), still: 1 - P.pace, rise: 0, pitch: 0, roll: 0, yaw0: 0, nod: 0, spine: 0 });
  }
  const { pace, a } = C;
  P.calm += ((calm ? 1 : 0) - P.calm) * soon(dt, 4);
  P.jolt = max(hk, P.jolt - dt * 2.6);

  /* What it is at: how it stands, and over that the blow or the habit. */
  const now = (P.now = {});
  const add = (pose, by) => { const f = flat(pose); if (by > 0.001) for (const n in f) if (!SAID.test(n)) now[n] = (now[n] || 0) + f[n] * by; };
  const every = spec.every ?? EVERY;
  const G = glance(m, t, every);
  const T = G.into * every;
  const habits = spec.habits || [];
  if (calm) { if (T < 0.3) P.habit = habits[floor(G.what * 0.999 * (habits.length + 1))] || null; } else P.habit = null;
  const held = move?.holds ? 1 - clamp(move.holds(s), 0, 1) : 1;
  add(spec.stand, dead ? 0 : held);
  add(spec.going, dead ? 0 : pace * P.calm * held);
  add(spec.hunt, dead ? 0 : (1 - P.calm) * held);
  if (k.rows) read(k.rows, s, 1, 1, now);
  else if (move) read(move.rows, s, wind, move.wind, now);
  else if (P.habit) { const own = ramp(0.55, 1, C.still); const o = read(P.habit[1], T, 1, 1, {}); for (const n in o) now[n] = (now[n] || 0) + o[n] * own; }
  m.habit = P.habit && T > 0.3 && T < P.habit[1].at(-1)[0] ? P.habit[0] : null;
  const v = (n) => now[n] || 0;
  const g = spec.gait || {};
  const hover = (dead ? 0 : 1) * (g.hover || 0);
  const info = { p, t, s, atk, move, wind, pace, a, calm, rage: !!k.rage, hk, v, C, now, dt, hover: 0, dead, u: k.u };

  spec.steer?.(m, now, info);

  /* Its weight. */
  const first = model.body;
  const home = rest[first.name];
  const rate = soon(dt, move || k.rows ? 60 : 13);
  const heave = W ? C.rise * (g.bob ?? 1) : (g.drift ?? 0) * sin(t * 1.3 + 0.6 * sin(t * 0.5)) * (dead ? 0 : 1);
  const shake = v('shake') * sin(t * 47);
  const ahead = move && atk && v('gone') > 0 && P.leaps?.[atk] ? carriedOn(m, P.leaps[atk], v('gone'), s) / (m.baseScale || 1) : 0;
  P.ahead = ahead;
  const sunk = spring(P.sink, 0.5 * P.jolt, 90, 7, dt);
  const sq = clamp(v('sq') + sunk * 0.25, -0.5, 1.5);
  const body = { x: home.x + v('side') + shake, y: home.y + v('up') + heave + hover, z: home.z + v('fwd') - hk * 0.06 };
  first.position.x += (body.x - first.position.x) * rate;
  first.position.y += (body.y - first.position.y) * rate;
  const back = (P.back = (P.back ?? 0) + (body.z - home.z - (P.back ?? 0)) * rate);
  first.position.z = home.z + back + ahead;
  const walk = pace * (move ? 0.3 : 1);
  const tx = v(`${first.name}.x`) + v('pitch') + (C.pitch + 0.1 * pace * (g.lean ?? 0.5)) - hk * 0.06 + 0.012 * C.breath;
  const ty = v(`${first.name}.y`) + v('turn') + C.yaw0 * (g.sway ?? 1);
  const tz = v(`${first.name}.z`) + v('roll') + C.roll * (g.roll ?? 1) + 0.03 * P.jolt * sin(t * 40) + shake * 0.3;
  const turned = (P.turned ||= { x: 0, y: 0, z: 0 });
  turned.x += (tx - turned.x) * rate;
  turned.y += (ty - turned.y) * rate;
  turned.z += (tz - turned.z) * rate;
  first.rotation.set(turned.x, turned.y + v('spin'), turned.z, 'YXZ');
  first.scale.set(1 + 0.1 * sq, 1 - 0.28 * sq + 0.012 * C.breath, 1 + 0.1 * sq);

  /* Every joint of it: as it stands, and what the pose adds. */
  const fast = soon(dt, move || k.rows ? 55 : 11);
  const own = (P.own ||= {});
  const looks = dead ? 0 : (move ? 0.25 : 1);
  const shares = (P.shares ||= Object.fromEntries((spec.neck || []).map(([n, by]) => [n, by])));
  const swings = (P.swings ||= Object.fromEntries((spec.arms || []).flatMap(([n, by]) => sides(n).map(([id, side]) => [id, by * (side || 1)]))));
  for (const id in rest) {
    const o = p[id];
    if (o === first || P.bound?.has(id)) continue;
    const r = (own[id] ||= { x: 0, y: 0, z: 0, s: 0, px: 0, py: 0, pz: 0 });
    let [x, y, z] = [v(`${id}.x`), v(`${id}.y`), v(`${id}.z`)];
    if (shares[id]) {
      const by = shares[id];
      x += by * (C.nod - turned.x * 0.55 * (dead ? 0 : 1) - 0.1 * C.high * P.calm - hk * 0.25);
      y += by * C.yaw * 0.8 * looks;
      z += by * (C.tilt * 0.5 * looks - turned.z * 0.5 * (dead ? 0 : 1));
    }
    if (swings[id]) x += swings[id] * walk * sin(a) * 0.5 + 0.02 * C.breath;
    r.x += (x - r.x) * fast;
    r.y += (y - r.y) * fast;
    r.z += (z - r.z) * fast;
    r.px += (v(`${id}+.x`) - r.px) * fast;
    r.py += (v(`${id}+.y`) - r.py) * fast;
    r.pz += (v(`${id}+.z`) - r.pz) * fast;
    o.rotation.set(r.x, r.y, r.z);
    o.position.set(rest[id].x + r.px * U, rest[id].y + r.py * U, rest[id].z + r.pz * U);
    const grown = now[`${id}~`];
    if (o.userData.hide || grown !== undefined || r.s) {
      r.s += ((o.userData.hide ? (grown || 0) - 1 : grown || 0) - r.s) * fast;
      o.scale.setScalar(max(0.001, 1 + r.s));
      o.visible = 1 + r.s > 0.02;
    }
  }

  /* What hangs loose comes after. */
  for (const [n, c] of (spec.chains || []).entries()) {
    const L = (P.loose[n] ||= c.joints.map(() => [{ x: 0, v: 0 }, { x: 0, v: 0 }]));
    const swing = clamp((m.yawRate || 0) * 0.16, -0.5, 0.5);
    c.joints.forEach((id, i) => {
      const o = p[id];
      const late = (i + 1) * (c.lag ?? 0.5);
      const side = (c.sway ?? 0.1) * (0.5 + 0.9 * pace) * sin((W ? a : t * (c.rate ?? 1.6)) - late) - swing * (c.turn ?? 1);
      const lift = (c.lift ?? 0) * (0.5 + 0.5 * sin(t * (c.rate ?? 1.6) * 0.6 - late)) - 0.3 * P.jolt * (c.jolt ?? 0.3) - (c.trail ?? 0) * pace + (c.curl ?? 0) * C.breath * 0.1;
      const q = own[id];
      o.rotation.x = q.x + spring(L[i][0], lift - (c.weight ?? 0) * turned.x, c.stiff ?? 60, c.damp ?? 7, dt);
      const w = spring(L[i][1], side, c.stiff ?? 60, c.damp ?? 7, dt);
      if (c.axis === 'z') o.rotation.z = q.z + w; else o.rotation.y = q.y + w;
    });
  }

  /* Its hands, and what they hold. */
  if (!P.aims) {
    const all = [spec.stand, spec.going, spec.hunt, ...Object.values(spec.moves || {}).flatMap((q) => q.rows.map((w) => w[1])), ...habits.flatMap((q) => q[1].map((w) => w[1])), ...(spec.dies.rows.map((w) => w[1]))];
    P.aims = new Set(all.flatMap((q) => Object.keys(flat(q)).filter((n) => n.endsWith('@.w')).map((n) => n.slice(0, -3))));
  }
  if (P.aims.size || spec.hands || spec.grips) {
    // What the pose says, and for as much as it leaves out, what the stance does: the hunting one over the other.
    const layers = [[spec.stand, 1], [spec.going, pace * P.calm], [spec.hunt, 1 - P.calm]].map(([q, by]) => [flat(q), by]);
    const stance = (n, c) => layers.reduce((o, [F, by]) => lerp(o, F[`${n}.${c}`] || 0, (F[`${n}.w`] || 0) * by), 0);
    const whole = (n) => layers.reduce((o, [F, by]) => lerp(o, 1, (F[`${n}.w`] || 0) * by), 0);
    const mixed = (n) => { const w = now[`${n}.w`] || 0; const left = dead ? 0 : 1 - w; return [...'xyzt'].map((c) => (now[`${n}.${c}`] || 0) + stance(n, c) * left).concat(w + whole(n) * left); };
    limbs(m, spec, mixed, { fast, walk, a, yaw: turned.y + v('spin') });
  }

  /* What glows on it. */
  const L = spec.light || {};
  const shine = dead ? (L.dead ?? 0.25) + v('glow') : (k.rage ? L.rage ?? 1.35 : calm ? L.calm ?? 0.85 : L.hunt ?? 1.05) + v('glow') + 0.05 * sin(t * 2.3);
  P.shine = (P.shine ?? shine) + (shine - (P.shine ?? shine)) * soon(dt, 14);
  model.fire.color.setScalar(max(0, P.shine));

  /* Its feet. */
  if (W) {
    W.lies = v('free') > 0.02;
    const whole = clamp(v('whole'), 0, 1);
    first.updateMatrix();
    W.legs.forEach((leg, i) => {
      let [x, y, z, tip] = [v(`foot${i}.x`), v(`foot${i}.y`), v(`foot${i}.z`) + ahead, v(`foot${i}.t`)];
      leg.held = W.lies || ahead > 0.02 ? 1 : ramp(0.03, 0.12, y);
      if (whole > 0.001) {
        // Where it would be if it were all one piece with the body: never lower than it stands.
        _f.copy(leg.rest).sub(home).add(_v.set(x, y, z - ahead)).applyMatrix4(first.matrix).sub(leg.rest);
        [x, y, z] = [lerp(x, _f.x, whole), lerp(y, max(0, _f.y), whole), lerp(z, _f.z, whole)];
      }
      if (leg.swivel) face(leg, _f.set(leg.rest.x + x, leg.rest.y + y, leg.rest.z + z));
      poseFoot(model, i, x, y, z, tip);
    });
    const handy = m.habit && W.legs.some((_, i) => v(`foot${i}.y`) > 0.02 || abs(v(`foot${i}.z`)) > 0.02);
    W.busy = handy ? { test: () => true } : AT_IT;
  }
  (spec.ropes || []).forEach((r, i) => rope(m, spec, r, i, P, { ...info, hover }));
  spec.tick?.(m, dt, info);
  return info;
}

/** Its end: rows of poses by the seconds since it was struck down, kept out of the floor, and then whatever it goes to. */
function dies(spec, m, dt, u, tools) {
  const D = spec.dies;
  // Gone to nothing: there is no placing a hand in a body of no size.
  if (!(m.obj.scale.x > 1e-4)) return;
  perform(m, dt, spec, { rows: D.rows, s: u, dead: true, u });
  if (D.balls) {
    const U = spec.U;
    const list = (D.list ||= D.balls);
    const deep = under(m.model.root, list.map(([id, x, y, z, r]) => [m.model.parts[id], x * U, y * U, z * U, r * U]));
    if (deep > 0) m.model.body.position.y += deep;
  }
  D.then?.(m, u, tools);
}

/* ------------------------------------------------------------ a boss, and a guard ------------------------------------------------------------ */

const bind = (m, spec) => {
  if (m.pup?.bound) return;
  m.pup ||= { now: {}, calm: 1, sway: { x: 0, v: 0 }, sink: { x: 0, v: 0 }, jolt: 0, ropes: {}, loose: {}, a: 0, pace: 0, seen: null };
  m.pup.bound = new Set((spec.ropes || []).flatMap((r) => r.joints));
};

/** A boss of the raids: `own` as makeGrand's (src/entities/grand/brain.js), `spec` as above. Its `kind` is for the tests. */
export function puppetBoss(type, spec, own) {
  const B = GRAND_BOSSES[type];
  const kit = GRAND_KITS[type].kit;
  const leaps = Object.fromEntries(Object.entries(B.skills).filter(([, s]) => s.lunge > 0).map(([k, skill]) => [k, { boss: B, kit, skill }]));
  const { dies: end } = spec;
  return { spec, ...makeGrand(type, {
    ...own,
    build: () => build(spec),
    body: carvedBody({
      moves: spec.moves,
      goes: (m, dt, { ctx, s, windS, enraged, atk }, move) => {
        bind(m, spec);
        m.pup.leaps = leaps;
        const own_ = spec.special && m.special && !m.special.broken ? m.special : null;
        if (own_) {
          perform(m, dt, spec, { s: own_.s, wind: own_.wind, move: { rows: spec.special, wind: own_.sp.wind }, hk: ctx.hk || 0, look: 0, rage: enraged });
          return {};
        }
        perform(m, dt, spec, { s, wind: windS, move, atk, hk: ctx.hk || 0, look: ctx.lookSm || 0, rage: enraged });
        return {};
      },
      dies: (m, dt, u, tools) => { bind(m, spec); dies(spec, m, dt, u, tools); },
      gone: end.gone,
    }),
  }) };
}

/**
 * A guard of their halls: `own` as makeCritter's (src/entities/grand/critter.js). Its moves are `bite` and `pounce` (and `leap`), or `cast` for one who throws: that one says
 * what it throws as well, `throws` { kind (src/systems/skillfx.js), from [joint, [x, y, z]] where it leaves it, in units }.
 */
export function puppetMob(type, spec, own) {
  // What its blow does is told where it lands (`at`, `reach` metres ahead of it, 1.9) and how to be heard.
  const lands = (f) => f && ((m, b) => f(m, { ...b, at: b.point((own.reach ?? 1.9), 0, 0), sfx: (...a) => tone(b.g, ...a) }));
  const land = Object.fromEntries(Object.entries(own.land || {}).map(([k, f]) => [k === 'cast' ? 'strikeP' : k, lands(f)]));
  const tones = { ...own.tones, strikeP: own.tones?.cast };
  return { spec, ...(own.throws && { serverState: (m, next) => hurls(m, next, spec, own.throws) }), ...makeCritter(type, {
    ...own, land, tones,
    build: () => build(spec),
    pose(_, i, m) {
      bind(m, spec);
      const name = i.atk === 'strikeP' ? 'cast' : i.atk;
      const move = name ? spec.moves[name] || spec.moves.bite : null;
      perform(m, i.dt, spec, { s: i.at ?? 0, wind: i.wind, move, atk: name, hk: i.hk || 0, look: i.look || 0 });
      return {};
    },
    dead: own.dead || ((m, dt, c) => {
      bind(m, spec);
      const D = spec.dies;
      m.obj.position.set(m.x, m.y, m.z);
      m.obj.rotation.set(0, m.yaw, 0);
      dies(spec, m, dt, c.u, c);
      if (!c.fl.fell && c.u > (D.falls ?? 0.5)) { c.fl.fell = true; m.game.fx.dust?.(m.x, m.y, m.z, 7, 1.8, own.look.dust); }
      const k = c.dissolve(D.gone ?? 1.2, 0.8, [own.look.hue, ...own.look.chips], 3);
      m.obj.scale.setScalar(c.bs * (1 - k * k));
    }),
  }) };
}

/** World 1 says when it aims and when it lets go, and at what: the line is marked while it aims, and what it throws goes to where World 1 says. It is World 1 that hurts. */
function hurls(m, next, spec, { kind, from: [id, at] }) {
  const g = m.game;
  if (!g || (next !== 'windP' && next !== 'strikeP')) return;
  try {
    if (next === 'windP') {
      m.warn('line', STAR_BOLT.markWidth, STAR_BOLT.markLength, max(0.1, FEL_BOLT.windMs / 1000 - (m.t || 0)));
      return;
    }
    m.clearWarn?.();
    const [ax, ay, az] = m.serverAim || [m.x + sin(m.yaw) * FEL_BOLT.reach, m.y + 1, m.z + cos(m.yaw) * FEL_BOLT.reach];
    m.serverAim = null;
    const o = m.model.parts[id];
    o.updateWorldMatrix(true, false);
    const p = o.localToWorld(new THREE.Vector3(...at).multiplyScalar(spec.U));
    const life = max(0.12, felBoltMs(hypot(ax - m.x, az - m.z)) / 1000 - (m.t || 0));
    m.shotAt = [ax, ay, az];
    g.spawnProjectile?.({ owner: 'enemy', kind, x: p.x, y: p.y, z: p.z, vx: (ax - p.x) / life, vy: (ay - p.y) / life, vz: (az - p.z) / life, dmg: 0, life, r: 0.3, cosmetic: true, pierce: true });
  } catch { /* a screen with no effects yet */ }
}

/** What of a body a test may want: its moves and habits, as tests/support/bossBody.js takes them. */
export const kindOf = (spec) => ({ habits: spec.habits || [], beat: { every: spec.every ?? EVERY } });
/** A pose with some of it changed. */
export const but = (...poses) => Object.assign({}, ...poses);
export { clamp, lerp, ramp, smooth, TAU };
