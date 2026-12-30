import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { QUAGMAW_RAGE, QUAGMAW_SKILLS } from '../data/quagmaw.js';
import { QUAGMAW, QUAGMAW_VENTS, quagmawForm } from './quagmawForm.js';
import { hangForm } from './formRig.js';
import { giveFeet } from './footfall.js';
import { ends, stoodAt } from './crabLegs.js';
import { layTail, put } from './lowBody.js';
import { PLAIN, blowTime, worldBlow } from './blow.js';
import { carriage, clamp, ease, falling, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, ownPhase } from './monsterDice.js';

/**
 * Quagmaw, the Mire Hydra: how her pieces (src/entities/quagmawForm.js) hang together, and how she goes. Her body is a
 * crocodile's: she walks a forefoot and the hind foot across from it together, swinging from side to side, her tail swinging
 * after. Her three heads are three beasts. Each is put where it wants to be, and the neck is bent to reach it, so that a head
 * keeps its place and its eye on the hunter while the body heaves about under it; each looks about on its own account, and in a
 * blow each has its own part. Left alone the gator drinks, or basks with its jaws open, or snaps at the toad; the toad sings;
 * the eel fishes with the light in its jaw; and when they sleep one of them keeps watch. Struck down, her legs give, and her
 * necks come down one after another, the gator's last.
 */
const U = 0.05;
/** How much bigger than her model she is drawn. */
export const QUAGMAW_SCALE = 2;
const { sin, cos, max, min, abs, PI, atan2, floor, hypot } = Math;
const TAU = PI * 2;
const NEVER = { test: () => false };
const ALWAYS = { test: () => true };
const AT_IT = /wind|bite|spit|sweep|submerge|gas|ignite|attack|recover/;
const S = QUAGMAW;
const KINDS = ['gator', 'toad', 'eel'];
/** Where the gas comes out of her, in metres from her feet as she is drawn. */
export const QUAGMAW_VENTS_M = QUAGMAW_VENTS.map((v) => v.map((c) => c * U * QUAGMAW_SCALE));

/* ------------------------------------------------------------ how she hangs together ------------------------------------------------------------ */

const from = (a, b, side = 1) => a.map((v, i) => (v - b[i]) * (i ? 1 : side));
/** Where each head is held when nothing is the matter (units, over the ground), and which way its neck leaves the body. */
const STAND = { gator: [0, 82, 39], toad: [25, 63, 43], eel: [-26, 77, 38] };
const LEAVES = { gator: [0, 0.8, 0.6], toad: [0.36, 0.78, 0.52], eel: [-0.32, 0.84, 0.44] };
/** Her lids: turned back into the head, and down over the eye. */
const LID = { open: -1.25, shut: 0.98 };

export function buildQuagmaw() {
  const glow = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const ventMat = glow();
  const own = { eyes: glow(), wisp: glow(), lamp: glow() };
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const form = quagmawForm();
  const { joint } = hangForm(form, U, mat, ventMat);
  const lit = (g, with_) => {
    g.children.forEach((o) => { if (o.material === ventMat) o.material = with_; });
    return g;
  };
  const root = new THREE.Group();
  const body = joint(root, S.body, 'body');
  const rump = joint(body, from(S.rump, S.body), 'rump');
  const reeds = joint(body, from(S.reeds, S.body), 'reeds');
  const rushes = joint(rump, from(S.rushes, S.rump), 'rushes');
  const lamps = [lit(joint(body, from(S.lamps[0], S.body), 'lampA'), own.lamp), lit(joint(rump, from(S.lamps[1], S.rump), 'lampB'), own.lamp)];
  const both = (make) => [1, -1].map((side) => make(side, side > 0 ? 'L' : 'R'));
  const lids = [];
  // What each part of her rests on when it is down.
  const at = (id, node, ...how) => ends([form.geos[id].solid], ...how).map((p) => [node, ...p, 0]);
  const necks = KINDS.map((kind) => {
    const N = S.necks[kind];
    const segs = [];
    N.links.forEach((_, i) => segs.push(lit(joint(segs[i - 1] || body, i ? [0, N.links[i - 1], 0] : from(N.on, S.body), `${kind}${i}`), own.wisp)));
    const light = kind === 'eel' ? own.wisp : own.eyes;
    const head = lit(joint(segs[3], [0, N.links[3], 0], `${kind}Head`), light);
    const jaw = lit(joint(head, N.jaw, `${kind}Jaw`), light);
    if (kind !== 'eel') {
      const on = kind === 'gator' ? S.lidGator : S.lidToad;
      lids.push(...both((side, s) => {
        const g = joint(head, [on[0] * side, on[1], on[2]], `lid${kind === 'gator' ? 'Gator' : 'Toad'}${s}`);
        g.rotation.order = 'YXZ';
        g.rotation.y = side * 0.9;
        return Object.assign(g, { kind });
      }));
    }
    return {
      kind, segs, head, jaw, long: N.links.reduce((a, b) => a + b, 0) * U, links: N.links.map((l) => l * U), thick: N.r.map((r) => (r + 0.9) * U),
      leaves: new THREE.Vector3(...LEAVES[kind]).normalize(), ends: [['Head', head], ['Jaw', jaw], ['3', segs[3]]].flatMap(([id, node]) => at(kind + id, node)),
    };
  });
  const pouch = joint(necks[1].jaw, from(S.pouch, S.necks.toad.jaw), 'pouch');
  const tail = [];
  S.links.forEach((_, i) => tail.push(joint(tail[i - 1] || rump, i ? [0, 0, -S.links[i - 1]] : from(S.tail, S.rump), `tail${i}`)));
  const legs = [['arm', 'fore', 'hand', body, S.body], ['leg', 'shank', 'foot', rump, S.rump]].flatMap(([a, b, c, on, at]) => both((side, s) => {
    const L = S[a];
    const coxa = joint(on, from(L.hip, at, side));
    const hip = joint(coxa, [0, 0, 0], `${a === 'arm' ? 'arm' : 'thigh'}${s}`);
    const knee = joint(hip, [0, -L.upper, 0], `${b}${s}`);
    const foot = joint(knee, [0, -L.lower, 0], `${c}${s}`);
    return { hip, knee, foot, swivel: coxa, bend: 1, wide: 0.5, sole: L.sole * U, toe: 15.6 * U, heel: 4 * U, side, rest: [side * L.rest[0], L.rest[1]] };
  }));
  necks[1].ends.push(...at('pouch', pouch));
  // (And the light it fishes with, that hangs under its chin.)
  necks[2].ends.push(...ends([form.geos.eelJaw.glow]).map((p) => [necks[2].jaw, ...p, 0]));
  const model = {
    root, body, mat, tris: form.tris,
    parts: {
      body, rump, reeds, rushes, lamps, necks, lids, pouch, tail, ventMat, ...own, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.swivel), feet: legs.map((l) => l.foot),
      ends: [...at('body', body, 48, -0.5), ...at('rump', rump, 48, -0.5)],
      strikers: necks.map((n) => ({ node: n.jaw, kind: 'jaw' })),
    },
  };
  giveFeet(model, { legs, heels: false, ball: 0.94, lift: 0.26, soft: 0.02, stride: 0.95, stay: [0.66, 0.46], roll: 0.7, busy: AT_IT, air: NEVER, round: 0.9, beats: [[0.55, 0.05, 0, 0.5], [0.5, 0, 0, 0.5], [0.5, 0, 0, 0.5]] });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, L.sole, legs[i].rest[1] * U);
    put(model, i);
  });
  for (const g of lids) g.rotation.x = LID.open;
  for (const n of necks) {
    const [x, y, z] = STAND[n.kind];
    bend(model, n, { x, y, z, yaw: 0, pitch: 0.08, roll: 0, push: 0, sag: 0 });
    n.jaw.rotation.x = 0.12;
  }
  layTail(model, S, U);
  return model;
}

/* ------------------------------------------------------------ her necks ------------------------------------------------------------ */

const P = Array.from({ length: 5 }, () => new THREE.Vector3());
const [_a, _b, _c, _x, _y, _z] = Array.from({ length: 6 }, () => new THREE.Vector3());
const [_q, _r, _was, _held] = Array.from({ length: 4 }, () => new THREE.Quaternion());
const _in = new THREE.Matrix4();
const _e = new THREE.Euler();
const curve = (t, from_, c1, c2, to, out) => {
  const u = 1 - t;
  return out.set(0, 0, 0).addScaledVector(from_, u * u * u).addScaledVector(c1, 3 * u * u * t).addScaledVector(c2, 3 * u * t * t).addScaledVector(to, t * t * t);
};
/** The nearest its head comes to the root of a neck, as a share of its length. */
const NEAR = 0.66;
/**
 * Bends a neck so that its head is where `h` says: at x, y, z (units, over the ground she stands on), turned by yaw, pitch (nose
 * down) and roll, in a sweep as long as the neck is that leaves her shoulders one way and comes into the back of the skull another.
 * `push` straightens it out behind the head, `sag` lets it down as a thing that is lying does. None of it goes under `floor`.
 */
export function bend(model, n, h, floor = 0) {
  const { body } = model.parts;
  body.updateMatrix();
  _in.copy(body.matrix).invert();
  P[0].copy(n.segs[0].position);
  P[4].set(h.x * U, h.y * U, h.z * U).applyMatrix4(_in);
  _held.setFromEuler(_e.set(h.pitch, h.yaw, h.roll, 'YXZ')).premultiply(_r.copy(body.quaternion).invert());
  // No further off than the neck is long; nor so near that it would have to fold over on itself: on its way past, it goes round.
  _a.subVectors(P[4], P[0]);
  const far = _a.length() / n.long;
  const reach = min(0.985, far > NEAR ? far : lerp(NEAR - 0.1, NEAR, far / NEAR));
  P[4].copy(P[0]).addScaledVector(_a, reach / max(0.01, far));
  // How it leaves her, and how it comes to the head.
  const { push = 0, sag = 0 } = h;
  _b.copy(n.leaves).lerp(_x.set(n.leaves.x * 0.8, 0.12, 0.95), sag).normalize();
  _c.set(0, lerp(lerp(0.84, 0.3, push), 0.04, sag), lerp(lerp(0.54, 0.95, push), 1, sag)).applyQuaternion(_held).normalize();
  // As big a sweep as takes up the slack.
  let [lo, hi] = [0, n.long];
  for (let k = 0; k < 10; k++) {
    const s = (lo + hi) / 2;
    _x.copy(P[0]).addScaledVector(_b, s);
    _y.copy(P[4]).addScaledVector(_c, -s);
    let l = 0;
    for (let i = 1; i < 4; i++) {
      curve(i / 4, P[0], _x, _y, P[4], P[i]);
      l += P[i].distanceTo(P[i - 1]);
    }
    if (l + P[4].distanceTo(P[3]) < n.long) lo = s;
    else hi = s;
  }
  // And each link of it as long as it is.
  const e = body.matrix.elements;
  for (let k = 0; k < 7; k++) {
    for (let i = 3; i > 0; i--) P[i].sub(P[i + 1]).setLength(n.links[i]).add(P[i + 1]);
    for (let i = 1; i < 4; i++) {
      const low = floor + n.thick[i] - (e[1] * P[i].x + e[5] * P[i].y + e[9] * P[i].z + e[13]);
      if (low > 0) P[i].y += low / e[5];
      P[i].sub(P[i - 1]).setLength(n.links[i - 1]).add(P[i - 1]);
    }
  }
  // Each turned as little as may be from the one before it, and a share of the way round to where the head faces.
  const yaw = h.yaw - body.rotation.y;
  _q.identity();
  _was.identity();
  _y.set(0, 1, 0);
  for (let i = 0; i < 4; i++) {
    _a.subVectors(P[i + 1], P[i]).normalize();
    _q.premultiply(_r.setFromUnitVectors(_y, _a));
    const a = (yaw * (i + 1)) / 5;
    _z.set(cos(a), 0, -sin(a)).addScaledVector(_a, -(cos(a) * _a.x - sin(a) * _a.z));
    const l = _z.length();
    if (l > 0.05) {
      _x.set(1, 0, 0).applyQuaternion(_q);
      const turn = atan2(_b.crossVectors(_x, _z).dot(_a), _x.dot(_z));
      _q.premultiply(_r.setFromAxisAngle(_a, turn * min(1, l * l * 1.5)));
    }
    n.segs[i].quaternion.copy(_was.invert()).multiply(_q);
    _was.copy(_q);
    _y.copy(_a);
  }
  n.head.quaternion.copy(_was.invert()).multiply(_held);
}
/** The same, and then up off the ground as far as whatever of the head is lowest is under it. */
function lay(model, n, h, floor = 0) {
  bend(model, n, h, floor);
  if (h.y > 46) return;
  // (More than once: what is moved may come round the end of its neck.)
  let y = h.y;
  for (let k = 0; k < 3; k++) {
    const low = under(model.root, n.ends, floor);
    if (low < 0.002) return;
    y += low / U;
    bend(model, n, { ...h, y }, floor);
  }
}

/* ------------------------------------------------------------ her blows ------------------------------------------------------------ */

/* What she does in a blow, in seconds from when it lands. Of her body: low (0 standing, 1 on her belly), fwd (units), rear (up on her hind legs, in radians),
   twist, roll, tail (up), lash (the tail swung round), sink (under the mire), vent. Of a head: where it is (`at`: x, y, z, yaw, pitch, jaw), or how far from where it would
   be; or, for the sweep, how far round her on the end of its neck. */
const at = (x, y, z, yaw = 0, pitch = 0, jaw = 0, more = {}) => ({ w: 1, x, y, z, yaw, pitch, jaw, ...more });
/** Written for a windup of `wind` seconds. */
const timed = (wind, act) => Object.fromEntries(Object.entries(act).map(([k, keys]) => [k, keys.map(([s, p, how]) => [s < 0 ? (s * PLAIN.wind) / wind : s, p, how])]));
/** A head drawn back, thrown out, shut on whatever is there at `when`, and shaken. */
const bites = (when, back, hit) => {
  const [x, y, z, yaw, pitch] = back;
  const [a, b, c, d, e] = hit;
  return [
    [-0.7, {}], [min(-0.3, when - 0.36), at(x, y, z, yaw, pitch, 0.6)], [when - 0.13, at(x * 1.04, y + 3, z - 4, yaw, pitch - 0.12, 0.95)], [when - 0.015, at(a, b + 3, c, d, e, 1.05, { push: 0.5 }), 'in'],
    [when + 0.03, at(a, b, c + 2, d, e + 0.06, 0, { push: 0.5 }), 'lin'], [when + 0.24, at(a, b + 3, c - 3, d, e, 0.04, { worry: 1 })], [when + 0.44, at(lerp(x, a, 0.5), (y + b) / 2, (z + c) / 2, d, e * 0.5, 0.1)], [when + 0.95, {}],
  ];
};
const [G0, G1] = [[0, 71, 13, 0, -0.1], [0, 18, 53, 0, 0.6]];
const [T0, T1] = [[23, 55, 12, -0.12, -0.12], [16, 13, 49, -0.14, 0.5]];
const [E0, E1] = [[-24, 68, 9, 0.12, -0.1], [-17, 16, 52, 0.12, 0.5]];
const lunging = [[-0.7, {}], [-0.3, { low: 0.3, fwd: -5, rear: 0.08, tail: 3 }], [-0.1, { low: 0.36, fwd: -7, rear: 0.1, tail: 4 }], [0, { low: 0.5, fwd: 1, rear: -0.05, tail: 2 }, 'in']];
const SWEEP = (lag, r, h) => {
  const round = (arc, more) => ({ sw: 1, arc: arc - lag, r, h, jaw: 0.5, ...more });
  return [[-0.85, {}], [-0.4, round(-1.7, { jaw: 0.3 })], [-0.13, round(-1.95)], [0, round(-0.5, { jaw: 0.9 }), 'in'], [0.2, round(1.75, { jaw: 0.9 }), 'lin'], [0.36, round(2.0), 'out'], [0.62, round(1.2, { h: h + 22, jaw: 0.2 })], [1.2, {}]];
};
const ACTS = {
  bite: timed(0.7, { body: [...lunging, [0.12, { low: 0.44, fwd: -2 }], [0.21, { low: 0.5, fwd: 2, roll: 0.03 }, 'in'], [0.33, { low: 0.44, fwd: -1 }], [0.42, { low: 0.5, fwd: 2, roll: -0.03 }, 'in'], [0.9, { low: 0.1, fwd: 0 }], [1.4, {}]], gator: bites(0, G0, G1), toad: bites(0.21, T0, T1), eel: bites(0.42, E0, E1) }),
  fury: timed(0.7, { body: [...lunging, [0.3, { low: 0.5, fwd: 0 }], [0.9, { low: 0.1, fwd: 0 }], [1.3, {}]], gator: bites(0, G0, G1), toad: bites(0, T0, T1), eel: bites(0, E0, E1) }),
  spit: timed(1, {
    body: [[-1, {}], [-0.68, { low: 0.2, fwd: -5, rear: 0.12, roll: 0.04 }], [-0.6, { low: 0.24, fwd: -6, rear: 0.14, roll: 0.05 }], [-0.52, { low: 0.16, fwd: 5, rear: -0.02 }, 'in'], [-0.2, { low: 0.1, fwd: 3 }], [0.6, {}]],
    toad: [[-1, {}], [-0.72, at(23, 58, 14, 0, -0.42, 0.08, { pouch: 1.3 })], [-0.6, at(24, 60, 10, 0, -0.62, 0.2, { pouch: 1.7 })], [-0.535, at(17, 54, 50, -0.06, -0.22, 1.1, { pouch: 0.5, push: 0.6 }), 'in'], [-0.4, at(16, 47, 54, -0.06, 0.08, 1.1, { pouch: -0.2, push: 0.6 }), 'out'], [-0.1, at(18, 45, 50, 0, 0.16, 0.7)], [0.7, {}]],
    gator: [[-1, {}], [-0.6, { x: -6, y: -8, z: -3, yaw: -0.3, roll: -0.1 }], [-0.2, { x: -7, y: -10, yaw: -0.2 }], [0.6, {}]], eel: [[-1, {}], [-0.6, { x: -6, y: -5, z: -5, yaw: -0.4 }], [-0.1, { x: -5, y: -4 }], [0.6, {}]],
  }),
  sweep: timed(0.85, {
    body: [[-0.85, {}], [-0.4, { low: 0.4, twist: -0.24, roll: -0.05, lash: 0.4 }], [-0.13, { low: 0.46, twist: -0.3, roll: -0.06, lash: 0.5 }], [0.2, { low: 0.4, twist: 0.3, roll: 0.06, lash: -0.75, tail: 3 }, 'io'], [0.4, { low: 0.3, twist: 0.32, lash: -0.6, tail: 2 }], [1.1, {}]],
    toad: SWEEP(-0.34, 47, 22), gator: SWEEP(0, 57, 13), eel: SWEEP(0.34, 58, 30),
  }),
  submerge: timed(1.3, {
    body: [[-1.3, {}], [-0.95, { low: 0.8, rear: -0.05 }], [-0.4, { low: 0.9, sink: 0.92 }], [0, { low: 0.9, sink: 1.14, rear: -0.08 }], [0.1, { low: 0.9, sink: 1.1, rear: 0.1 }], [0.3, { sink: -0.1, rear: 0.5, tail: 6, roll: 0.05 }, 'out'], [0.44, { rear: 0.46, tail: 6 }], [0.62, { low: 0.75, rear: -0.03 }, 'in'], [1.1, { low: 0.2 }], [1.5, {}]],
    gator: [[-1.3, {}], [-0.9, at(0, 24, 56, 0, 0, 0.02, { sag: 0.7 })], [-0.4, at(0, 50, 58, 0, 0, 0.02, { sag: 1 })], [0, at(0, 44, 54, 0, -0.1, 0, { sag: 1 })], [0.12, at(0, 50, 46, 0, -0.6, 0.6, { sag: 0.4 })], [0.32, at(0, 92, 30, 0, -0.85, 1.1), 'out'], [0.46, at(0, 90, 32, 0, -0.6, 1)], [0.66, at(0, 38, 46, 0, 0.3, 0.7), 'in'], [1.1, at(0, 60, 46, 0, 0.1, 0.3)], [1.6, {}]],
    toad: [[-1.3, {}], [-0.86, at(23, 24, 46, 0.1, 0, 0.02, { sag: 0.7 })], [-0.4, at(25, 49, 47, 0.1, 0, 0.02, { sag: 1, pouch: 0.6 })], [0, at(23, 40, 45, 0, 0, 0, { sag: 1 })], [0.12, at(24, 46, 36, 0.2, -0.5, 0.6)], [0.34, at(31, 80, 26, 0.5, -0.75, 1.1, { pouch: 0.8 }), 'out'], [0.48, at(31, 78, 28, 0.5, -0.5, 1)], [0.68, at(28, 34, 44, 0.2, 0.2, 0.6), 'in'], [1.6, {}]],
    eel: [[-1.3, {}], [-0.8, at(-24, 25, 52, -0.1, 0, 0.1, { sag: 0.7 })], [-0.4, at(-27, 51, 54, -0.1, 0, 0.1, { sag: 1 })], [0, at(-25, 42, 50, 0, 0, 0, { sag: 1 })], [0.12, at(-26, 50, 40, -0.2, -0.5, 0.6)], [0.36, at(-35, 88, 26, -0.5, -0.8, 1), 'out'], [0.5, at(-35, 86, 28, -0.5, -0.5, 0.9)], [0.7, at(-30, 40, 48, -0.2, 0.2, 0.6), 'in'], [1.6, {}]],
  }),
  gas: timed(1, {
    body: [[-1, {}], [-0.3, { low: 0.2, fwd: -5, rear: 0.1, roll: -0.05 }], [-0.08, { low: 0.26, fwd: -6, rear: 0.12, roll: -0.06 }], [0.05, { low: 0.3, fwd: 6, rear: -0.04 }, 'in'], [0.95, { low: 0.3, fwd: 6, rear: -0.03 }], [1.5, {}]],
    eel: [[-1, {}], [-0.4, at(-21, 74, 16, 0.08, -0.46, 0.8, { hot: 0.7 })], [-0.09, at(-21, 77, 11, 0.08, -0.62, 1.1, { hot: 1 })], [0.05, at(-9, 41, 58, 0, 0.34, 1.15, { push: 0.5, hot: 1.4 }), 'in'], [0.2, at(-9, 38, 60, 0, 0.36, 1.15, { push: 0.5, sway: 1, hot: 1.4 })], [0.92, at(-9, 38, 60, 0, 0.36, 1.1, { push: 0.5, sway: 1, hot: 1.2 })], [1.05, at(-14, 44, 54, 0, 0.3, 0.5)], [1.6, {}]],
    gator: [[-1, {}], [-0.3, { x: 5, y: 2, z: -8, yaw: 0.3, pitch: -0.1 }], [0.1, { x: 9, y: 3, z: -8, yaw: -0.2, jaw: 0.3 }], [0.95, { x: 9, y: 3, z: -8, yaw: -0.2, jaw: 0.1 }], [1.5, {}]], toad: [[-1, {}], [-0.3, { x: 5, y: -8, yaw: 0.3 }], [0.95, { x: 6, y: -8, yaw: -0.2 }], [1.5, {}]],
  }),
  ignite: timed(1.4, {
    body: [[-1.4, {}], [-0.5, { low: 0.3, fwd: -4, rear: 0.16, vent: 0.7 }], [-0.12, { low: 0.36, fwd: -6, rear: 0.24, vent: 1, quake: 1 }], [0, { low: 0.85, fwd: 5, rear: -0.04, vent: 1.4, tail: 5 }, 'in'], [0.5, { low: 0.6, fwd: 4, vent: 0.8, quake: 0.5 }], [1.2, {}]],
    gator: [[-1.4, {}], [-0.5, at(0, 80, 18, 0, -0.5, 0.6)], [-0.12, at(0, 82, 10, 0, -0.8, 1, { quake: 1 })], [0, at(0, 44, 56, 0, 0.1, 1.15, { push: 0.4 }), 'in'], [0.5, at(0, 46, 54, 0, 0, 1.1, { push: 0.4, quake: 1 })], [1.3, {}]],
    toad: [[-1.4, {}], [-0.5, at(27, 68, 14, 0.4, -0.5, 0.5, { pouch: 1 })], [-0.12, at(29, 70, 8, 0.5, -0.8, 0.9, { quake: 1, pouch: 1.4 })], [0, at(38, 38, 38, 0.85, 0.05, 1.15, { push: 0.4 }), 'in'], [0.5, at(38, 40, 37, 0.85, 0, 1.1, { push: 0.4, quake: 1 })], [1.3, {}]],
    eel: [[-1.4, {}], [-0.5, at(-29, 76, 12, -0.4, -0.5, 0.6, { hot: 0.6 })], [-0.12, at(-31, 78, 6, -0.5, -0.8, 1, { quake: 1, hot: 1 })], [0, at(-42, 42, 40, -0.85, 0.05, 1.15, { push: 0.4, hot: 1.4 }), 'in'], [0.5, at(-42, 44, 39, -0.85, 0, 1.1, { push: 0.4, quake: 1, hot: 1 })], [1.3, {}]],
  }),
  // Each fills its throat, and in its turn lets go down its own line: the eel, the toad, and the gator straight ahead.
  triplebreath: timed(1.15, (() => {
    const breath = (when, back, out, more = {}) => [[-1.15, {}], [-0.5, at(...back, 0.35, more)], [when - 0.12, at(back[0], back[1] + 3, back[2] - 5, back[3], back[4] - 0.16, 0.7, more)], [when + 0.03, at(...out, 1.15, { push: 0.5, hot: 1.4 }), 'in'], [when + 0.44, at(out[0], out[1] - 2, out[2] + 1, out[3], out[4], 1.1, { push: 0.5, quake: 1, hot: 1.2 })], [when + 0.62, at(out[0], out[1] + 6, out[2] - 6, out[3], out[4], 0.4)], [when + 1.2, {}]];
    return {
      body: [[-1.15, {}], [-0.4, { low: 0.26, fwd: -6, rear: 0.13 }], [-0.1, { low: 0.3, fwd: -7, rear: 0.15 }], [0.03, { low: 0.3, fwd: 5, roll: -0.05, twist: -0.1 }, 'in'], [0.36, { low: 0.26, fwd: -1 }], [0.48, { low: 0.3, fwd: 5, roll: 0.05, twist: 0.1 }, 'in'], [0.8, { low: 0.26, fwd: -3, rear: 0.06 }], [0.93, { low: 0.36, fwd: 9, rear: -0.05 }, 'in'], [1.35, { low: 0.3, fwd: 8 }], [2.1, {}]],
      eel: breath(0, [-25, 73, 14, -0.3, -0.4], [-33, 38, 50, -0.62, 0.34]), toad: breath(0.45, [24, 62, 16, 0.3, -0.36], [31, 34, 44, 0.62, 0.34], { pouch: 1.4 }), gator: breath(0.9, [0, 78, 16, 0, -0.4], [0, 40, 57, 0, 0.36]),
    };
  })()),
};
/** When each head's jaws meet in the bite, from when it lands. */
export const SNAPS = { calm: [0.02, 0.23, 0.44], enraged: [0.02, 0.02, 0.02] };

/** Which blow this is and how far into it: { name, s, wind, whole } or null. */
export function blowOf(m) {
  const c = m.special;
  if (c) return { name: 'triplebreath', s: c.s, wind: c.wind, whole: c.broken ? max(0, 1 - c.gone / 0.35) : 1 };
  const b = worldBlow(m);
  if (b) {
    const name = b.name === 'attack' ? 'bite' : b.name;
    return QUAGMAW_SKILLS[name] ? { name, s: blowTime(m), wind: b.wind, whole: 1 } : null;
  }
  // On the landing tour she keeps her own times (src/entities/quagmawAI.js).
  const { state: st = '', t = 0 } = m;
  const name = st === 'recover' ? m.atk : st.replace(/wind$/, '');
  const K = QUAGMAW_SKILLS[name];
  if (!K) return null;
  const wind = K.wind / (m.enraged ? QUAGMAW_RAGE : 1);
  return { name, s: st === 'recover' ? K.strike + t : st.endsWith('wind') ? min(-1e-4, t - wind) : t, wind, whole: 1 };
}

/** What she does with herself when there is nobody about: so far of the time between one thought and the next. */
const HABITS = [['drinks', 0.18, 0.62], ['quarrels', 0.36, 0.52], ['sings', 0.52, 0.6], ['fishes', 0.68, 0.8], ['sleeps', 0.84, 0.92], ['basks', 1.01, 0.8]];
const EVERY = 15;
const hung = () => ({ x: 0, v: 0 });
const fresh = () => ({
  calm: 1, does: 0, P: {}, H: KINDS.map(() => ({})), heads: null, low: 0, pouch: 0, hot: 0, jolt: 0, rage: 0, shut: [0, 0], jaws: [0.1, 0.1, 0.1], looks: KINDS.map(() => ({ yaw: 0, high: 0 })),
  lamps: [0, 1].map(() => [hung(), hung()]), reeds: [hung(), hung()], sway: hung(),
});
const raging = (m) => !!m.enraged || m.hp < m.maxHp / 2;
/** Moves what a head wants `k` of the way to `o`. */
const toward = (h, k, o) => { if (k > 0) for (const n in o) h[n] += (o[n] - h[n]) * k; };

/* ------------------------------------------------------------ her pose this frame ------------------------------------------------------------ */

/** Her pose this frame. Gives back { rootY (metres she is under the mire), hit (the blow she is in) }. */
export function poseQuagmaw(m, dt, { t, hk = 0, look = 0, dist = 12 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.hydra ||= fresh());
  const C = carriage(m, dt, { t, look, breaths: 0.8, every: 5 });
  const { pace, run, a } = C;
  const calm = /^(idle|wander)$/.test(m.state || 'idle') && !m.special;
  const rage = raging(m);
  const hit = blowOf(m);
  const act = hit && ACTS[hit.name === 'bite' && rage ? 'fury' : hit.name];
  // One first seen in the middle of a blow has not gathered herself for it: she comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { full: hit.s < -0.4, seen: 0 });
  let whole = 0;
  if (hit) {
    B.seen += dt;
    whole = hit.whole * (B.full ? 1 : ramp(0, 0.4, B.seen));
  }
  B.s = hit ? hit.s : null;
  const pose = (keys, out) => {
    if (hit) poseAt(keys, hit.s, hit.wind, out);
    for (const k in out) out[k] *= whole;
    return out;
  };
  const Q = pose(act?.body, B.P);
  const v = (k) => Q[k] || 0;

  /* Her habits. */
  const G = glance(m, t + 31, EVERY);
  let habit = 0;
  if (calm) {
    const way = HABITS.find(([, upTo]) => G.what < upTo);
    if (way[0] !== B.habit && B.does < 0.05) B.habit = way[0];
    if (way[0] === B.habit) habit = ramp(0.02, 0.1, G.into) * (1 - ramp(way[2], way[2] + 0.08, G.into)) * ramp(0.7, 1, C.still);
  }
  B.does += (habit - B.does) * soon(dt, calm ? 3 : 12);
  const own = (name) => (B.habit === name && !hit ? B.does : 0);
  const [drinks, quarrels, sings, fishes, sleeps, basks] = ['drinks', 'quarrels', 'sings', 'fishes', 'sleeps', 'basks'].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 4);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2);
  B.jolt = max(hk, B.jolt - dt * 1.8);
  const angry = 1 - B.calm;
  const phase = ownPhase(m) * 6;

  /* Her body: swung from side to side by her walk, and otherwise borne on all four. */
  const b = p.body;
  const lead = a - TAU * (0.5 + 1 - lerp(W.stay[0], W.stay[1], run));
  const snake = -pace * lerp(0.1, 0.13, run) * cos(lead);
  const wants = hit ? v('low') : max(0.12 * angry * (1 - pace), 0.9 * sleeps, 0.3 * drinks, 0.6 * basks, 0.2 * fishes);
  B.low += (max(wants, hk * 0.24) - B.low) * soon(dt, hit ? 40 : calm ? 2.4 : 10);
  const rear = v('rear');
  const back = S.body[2] - S.leg.hip[2];
  const pitch = C.pitch * 0.6 - rear - hk * 0.03;
  // (Stretching for the ends of a lunge her legs have her down some of the way already.)
  const stretched = W.drop / (m.obj?.scale.y || 1);
  const quake = v('quake') * sin(t * 47) * 0.012;
  const up = back * sin(rear) * U - max(0, B.low * 11 * U - stretched) + C.rise * 0.7 + C.breath * 0.014 * (1 - B.low * 0.6);
  b.position.y += (S.body[1] * U + up - b.position.y) * soon(dt, hit ? 40 : 20);
  b.position.z += ((S.body[2] + v('fwd') - back * (1 - cos(rear)) - hk * 3) * U - b.position.z) * soon(dt, hit ? 40 : 9);
  b.position.x += (quake - b.position.x) * soon(dt, 40);
  const twist = v('twist') + snake;
  const waddle = C.roll * 1.1 * (1 - 0.5 * run);
  ease(b, pitch, twist, waddle + v('roll') + quake * 1.5, soon(dt, hit ? 36 : 16));
  const sigh = 1 + C.breath * (0.012 + 0.012 * C.tired + 0.01 * sleeps);
  b.scale.set(sigh, 1 + (sigh - 1) * 0.7, 1);
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.12, -0.35, 0.35), 30, 7, dt);
  ease(p.rump, rear * 0.12 + 0.03 * v('low'), -snake * 1.9 + sway * 0.4 - v('twist') * 0.7, -waddle * 1.3 - quake, soon(dt, 18));

  /* Her heads. */
  const sink = v('sink') * 2.5;
  const rootY = -sink;
  const near = dist / (U * (m.obj?.scale.y || QUAGMAW_SCALE));
  const grown = m.regrow ? ramp(1.1, 2.3, m.regrow.t) : 1;
  const secs = G.into * EVERY;
  p.necks.forEach((n, i) => {
    const { kind } = n;
    const side = [0, 1, -1][i];
    const [sx, sy, sz] = STAND[kind];
    const beat = [0.62, 0.83, 1.07][i];
    const ph = phase + i * 2.1;
    const L = B.looks[i];
    // What it is looking at, on its own account; all at once, and then for a while.
    const g = glance(m, t + i * 17.3, 2.4 + 0.8 * i);
    const free = B.calm * (1 - B.does * 0.8);
    L.yaw += ((g.yaw * 0.8 * free + look * angry) - L.yaw) * soon(dt, calm ? 3.4 : 7);
    L.high += (g.high * free - L.high) * soon(dt, 3);
    const h = { x: sx, y: sy, z: sz, yaw: 0, pitch: 0.06, roll: 0, push: 0, sag: 0 };
    // Never still: it drifts, dips and rises on the end of its neck, and goes a little the way it is looking.
    const stir = 1 + 0.5 * angry + 0.6 * B.rage;
    h.x += (sin(t * beat + ph) * 2.6 + sin(t * beat * 2.3 + ph * 2) * 0.9) * stir + 9 * L.yaw - snake * 34;
    h.y += (sin(t * beat * 1.4 + ph * 1.7) * 2.2 + C.breath * 0.6) * (1 + 0.3 * angry) + 5 * L.high;
    h.z += sin(t * beat * 0.8 + ph * 1.3) * 2 - 3 * abs(L.yaw);
    h.yaw = L.yaw * (calm ? 1 : 0.85);
    h.pitch += -0.24 * L.high + 0.05 * sin(t * beat * 1.4 + ph * 1.7 - 0.8);
    h.roll = 0.1 * g.tilt * free + 0.06 * sin(t * beat + ph) * stir;
    // Hunting, they lean out over whoever it is, and spread to come at them from three sides; each darts and draws back.
    if (angry > 0.01) {
      const dart = (1 - pace * 0.6) * ramp(0.86, 0.99, sin(t * 0.9 + ph * 2.7)) * angry;
      const close = ramp(75, 40, near) * angry;
      h.x += side * (4 + 5 * close) * angry + 12 * sin(look) * angry;
      h.y += (-5 + 5 * close) * angry - 9 * dart;
      h.z += 3 * angry - 12 * close + 9 * dart;
      const [hx, hz] = [sin(look) * near, cos(look) * near];
      toward(h, angry * 0.9, { yaw: clamp(look + clamp(-h.x / max(45, near), -0.45, 0.45), -1.1, 1.1), pitch: clamp(atan2(h.y - 14, max(24, hypot(hx - h.x, hz - h.z))), 0, 0.85) });
      B.dart = dart;
    }
    // Going, the necks lie forward, and give back what the body does under them.
    h.y -= pace * (2 + 7 * run) - C.rise * 8;
    h.z += pace * (1 + 5 * run);
    h.pitch += 0.03 * pace * sin(2 * a + 1.2 + i);
    h.push = 0.4 * run * pace;
    let jaw = max(0.1 + 0.03 * C.breath + 0.1 * B.rage, angry * 0.4 * ramp(0.7, 0.95, sin(t * 0.9 + ph * 2.7)), C.tired * 0.2);
    let pouch = kind === 'toad' ? 0.12 * (0.5 + 0.5 * sin(t * 8)) : 0;
    let hot = 0.3 * angry;
    let shut = (t * [0.17, 0.21, 0.1][i] + ownPhase(m) + i * 0.4) % 1 < 0.028 ? 1 : 0;

    /* What it does when it is left alone. */
    if (kind === 'gator') {
      // It drinks: laps, and then puts its head back to swallow.
      const back_ = ramp(5.4, 6.2, secs) * (1 - ramp(7.6, 8.4, secs));
      toward(h, drinks, { x: 4, y: 15, z: 54, yaw: 0.06, pitch: 0.34, roll: 0 });
      toward(h, drinks * back_, { y: 70, z: 34, pitch: -0.55 });
      jaw = lerp(jaw, back_ > 0.5 ? 0.12 + 0.1 * max(0, sin(t * 9)) : 0.16 + 0.1 * sin(t * 6), drinks);
      // It turns on the toad, and snaps at it, twice.
      const snaps = max(0, 1 - abs(secs - 2.6) / 0.16) + max(0, 1 - abs(secs - 4.3) / 0.16);
      const shies = ramp(5.5, 5.62, secs) * (1 - ramp(6, 6.8, secs));
      toward(h, quarrels, { x: -7 + 9 * snaps - 9 * shies, y: 66 - 3 * snaps + 2 * shies, z: 32 - 6 * shies, yaw: 0.95 - 0.5 * shies, pitch: 0.24, roll: 0.1 - 0.2 * shies });
      jaw = lerp(jaw, clamp(0.25 + 1.1 * ramp(0.4, 0, min(abs(secs - 2.45), abs(secs - 4.15))) - 1.4 * ramp(0.3, 1, snaps), 0, 1), quarrels);
      shut = max(shut, shies);
      // It lies with its jaws open, as a crocodile does, and does not move at all.
      toward(h, basks, { x: 2, y: 30, z: 54, yaw: 0.12, pitch: -0.08, roll: 0 });
      jaw = lerp(jaw, 0.72, basks);
      toward(h, sleeps, { x: -6, y: 7, z: 58, yaw: -0.2, pitch: 0, roll: 0.04, sag: 0.9 });
      jaw = lerp(jaw, 0, sleeps);
      shut = max(shut, ramp(0.6, 1, sleeps), 0.55 * basks);
      toward(h, sings, { yaw: 0.5, pitch: 0.16 });
      toward(h, fishes * 0.8, { yaw: -0.5, pitch: 0.3 });
    } else if (kind === 'toad') {
      const flinch = max(0, 1 - abs(secs - 2.72) / 0.5) + max(0, 1 - abs(secs - 4.42) / 0.5);
      const spits = ramp(5.0, 5.4, secs) * (1 - ramp(5.5, 5.58, secs));
      toward(h, quarrels, { x: 36 + 7 * flinch, y: 56 - 7 * flinch + 3 * spits, z: 32 - 3 * spits, yaw: -0.95 + 0.3 * flinch, pitch: 0.02 + 0.1 * flinch - 0.2 * spits, roll: -0.12 * flinch });
      jaw = lerp(jaw, max(0.16 + 0.3 * flinch, ramp(5.46, 5.56, secs) * (1 - ramp(6, 6.4, secs))), quarrels);
      pouch = lerp(pouch, 1.3 * spits, quarrels);
      shut = max(shut, quarrels * ramp(0.3, 0.7, flinch));
      // A song: its throat fills, and is let go in a run of short ones.
      const song = (t * 0.42 + ownPhase(m)) % 1;
      const fill = song < 0.3 ? ramp(0, 0.3, song) : max(0, 1 - ramp(0.3, 0.92, song) * 0.95 + 0.1 * sin(song * 90));
      toward(h, sings, { x: 24, y: 60 + 4 * fill, z: 40, yaw: 0.1, pitch: -0.24 - 0.16 * fill, roll: 0 });
      pouch = lerp(pouch, 1.5 * fill, sings);
      jaw = lerp(jaw, song > 0.3 && song < 0.9 ? 0.08 + 0.05 * sin(song * 90) : 0, sings);
      toward(h, sleeps, { x: 25, y: 9, z: 44, yaw: 0.4, pitch: 0, roll: -0.05, sag: 0.9 });
      jaw = lerp(jaw, 0, max(sleeps, basks));
      pouch = lerp(pouch, -0.3, sleeps);
      shut = max(shut, ramp(0.6, 1, sleeps), 0.4 * basks);
      toward(h, basks, { y: 34, z: 46, x: 27, yaw: 0.3, pitch: 0.04, sag: 0.3 });
    } else {
      // It fishes: lets its jaw down to the water with the light in it, holds it there, and shuts it.
      const snap = max(0, 1 - abs(secs - 9.2) / 0.12);
      toward(h, fishes, { x: -24 + 5 * sin(t * 0.5 + ph), y: 23 - 4 * snap, z: 54, yaw: 0.14 * sin(t * 0.5 + ph), pitch: 0.12, roll: 0 });
      jaw = lerp(jaw, secs > 9.2 && secs < 10 ? 0 : 0.86, fishes);
      hot = lerp(hot, 0.7 + 0.4 * sin(t * 2.2), fishes);
      // Of the three it is the one that keeps watch.
      toward(h, sleeps, { x: -14, y: 50, z: 40, pitch: 0.12 });
      toward(h, quarrels * 0.8, { x: -26, z: 34, yaw: 0.8, pitch: 0.1 });
      toward(h, basks, { y: 46, pitch: 0.1 });
      toward(h, sings, { yaw: 0.6 });
    }
    // Struck: thrown back, one of them further than the others, with a cry.
    const mine = i === floor(monsterDice(m, 'flinch', floor(m.hits || 0))() * 3) ? 1.5 : 0.7;
    h.z -= 9 * hk * mine;
    h.y += 3 * hk * mine;
    h.x += side * 4 * hk;
    h.pitch -= 0.3 * hk * mine;
    h.roll += 0.2 * hk * (i - 1 || 1);
    jaw = max(jaw, 0.8 * hk * mine);
    shut = max(shut, hk > 0.25 ? 1 : 0);
    // The stump of a head that is off thrashes about.
    if (kind === 'gator' && grown < 1) {
      const wild = 1 - grown;
      toward(h, wild, { x: 9 * sin(t * 9) + 4 * sin(t * 15), y: 62 + 5 * sin(t * 11), z: 34 + 6 * sin(t * 7), pitch: -0.4, roll: 0.3 * sin(t * 13) });
      jaw = lerp(jaw, 0.9, wild);
    }

    /* Its part in the blow. */
    const H = pose(act?.[kind], B.H[i]);
    const o = (k) => H[k] || 0;
    if (hit) {
      const held = 1 - o('w') - o('sw');
      for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'push', 'sag']) h[k] = h[k] * (o('w') ? held : 1 - o('sw')) + (o('sw') > 0.001 && 'xyz'.includes(k) ? 0 : o(k));
      const s = o('sw');
      if (s > 0.001) {
        // Round her on the end of its neck, facing the way it goes.
        const [arc, r, high] = [o('arc') / s, o('r') / s, o('h') / s];
        h.x += s * sin(arc) * r;
        h.y += s * high;
        h.z += s * (14 + cos(arc) * r);
        h.yaw += s * arc * 0.92;
        h.pitch += s * 0.1;
        h.push += s * 0.7;
      }
      jaw = jaw * (1 - whole) + o('jaw');
      pouch = pouch * (1 - whole) + o('pouch');
      hot = hot * (1 - whole) + o('hot');
      h.yaw += o('sway') * 0.3 * sin(hit.s * 8.5);
      h.x += o('sway') * 9 * sin(hit.s * 8.5);
      const worry = o('worry') * sin(t * 25);
      h.roll += worry * 0.2 + o('quake') * sin(t * 41 + i) * 0.03;
      h.x += worry * 2;
      h.y += o('quake') * sin(t * 53 + i * 2) * 0.7;
    }
    if (kind === 'toad') B.fill = pouch;
    if (kind === 'eel') B.glow = hot;
    // There: quickly in a blow, and otherwise with some weight to it.
    const now = ((B.heads ||= [])[i] ||= { ...h });
    const k = soon(dt, hit ? 60 : lerp(6, 13, angry));
    for (const key in h) now[key] += (h[key] - now[key]) * k;
    B.jaws[i] += (clamp(jaw, 0, 1.2) - B.jaws[i]) * soon(dt, hit ? 90 : quarrels > 0.5 ? 60 : 14);
    n.jaw.rotation.x = B.jaws[i] * [0.72, 0.62, 0.66][i];
    lay(m.model, n, now, sink > 0.02 ? -99 : 0);
    if (i < 2) B.shut[i] += (shut - B.shut[i]) * soon(dt, 26);
  });
  for (const g of p.lids) g.rotation.x = lerp(LID.open + 0.3 * angry, LID.shut, B.shut[g.kind === 'gator' ? 0 : 1]);
  B.pouch += (B.fill - B.pouch) * soon(dt, hit ? 40 : 20);
  const shake = 1 + sings * 0.05 * sin(t * 60);
  p.pouch.scale.set(1 + 0.3 * B.pouch * shake, 1 + 1.05 * B.pouch * shake, 1 + 0.26 * B.pouch * shake);

  /* What grows on her and hangs on her comes after. */
  p.lamps.forEach((g, i) => {
    const [x, z] = B.lamps[i];
    const bump = pace * 0.1 * sin(2 * a + i * 2);
    spring(x, -b.rotation.x - (i ? p.rump.rotation.x : 0) + 0.05 * sin(t * 1.3 + i * 2) + bump + (hit ? clamp(v('fwd') * -0.03, -0.3, 0.3) : 0) - hk * 0.5, 26, 2.2, dt);
    spring(z, -b.rotation.z - (i ? p.rump.rotation.z : 0) + 0.05 * sin(t * 1.1 + i) + clamp((m.yawRate || 0) * 0.2, -0.4, 0.4) + v('twist') * 0.6, 26, 2.2, dt);
    g.rotation.set(clamp(x.x, -0.9, 0.9), 0, clamp(z.x, -0.9, 0.9));
  });
  spring(B.reeds[0], 0.04 * sin(t * 0.9 + phase) - pitch * 0.5 - (hit ? v('fwd') * 0.012 : 0) - 0.08 * pace - hk * 0.2, 50, 5, dt);
  spring(B.reeds[1], 0.04 * sin(t * 0.7 + phase) - b.rotation.z * 1.2 + v('twist') * 0.3, 50, 5, dt);
  p.reeds.rotation.set(clamp(B.reeds[0].x, -0.5, 0.5), 0, clamp(B.reeds[1].x, -0.5, 0.5));
  p.rushes.rotation.set(clamp(B.reeds[0].x * 1.1, -0.5, 0.5), 0, clamp(B.reeds[1].x * 1.1, -0.5, 0.5));

  /* Her tail, swung after her. */
  const flick = sleeps > 0.3 ? 0 : ramp(0.8, 0.97, sin(t * 0.43 + phase)) * sin(t * 3.4);
  layTail(m.model, S, U, {
    up: v('tail') + 2 * run * pace + 5 * B.jolt + 1.5 * angry * (1 - pace), free: max(0.5 * run * pace, sink > 0.02 ? 1 : 0), down: stretched, k: soon(dt, hit ? 50 : 14),
    wave: (i) => pace * lerp(0.15, 0.2, run) * cos(lead - 0.7 - i * 0.75) * (0.8 + 0.2 * i) + sway * 0.5 + 0.045 * sin(t * 0.8 - i * 0.7) + 0.2 * sleeps + flick * 0.07 * i + v('lash') * (0.5 + 0.22 * i),
  });

  /* Her feet: planted, but for when she is swimming. */
  const face = m.obj?.rotation.y || 0;
  const swims = ramp(0.03, 0.5, sink);
  W.busy = sleeps > 0.05 || basks > 0.05 ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    L.held = swims;
    const far = i < 2 ? 1 : -1;
    const paddle = swims * sin(t * 7 + (i % 3 ? PI : 0));
    // Down on her belly, her feet are pushed out to the sides of her.
    put(m.model, i, mine * 4 * B.low * U, swims * (6 + 4 * paddle) * U, (2.4 * B.low * far - 5 * swims + 5 * paddle) * U, 0.5 * swims, swims ? null : stoodAt(m, L, face));
  });

  /* Her lights. */
  const flick2 = 0.9 + 0.08 * sin(t * 13 + phase) + 0.05 * sin(t * 29);
  B.hot += (B.glow - B.hot) * soon(dt, 20);
  p.wisp.color.setScalar(max(0.2, (0.78 + 0.1 * sin(t * 1.9)) * flick2 + 0.45 * B.hot - 0.24 * sleeps));
  p.lamp.color.setScalar(0.86 + 0.1 * sin(t * 7.3 + phase) + 0.05 * sin(t * 17));
  p.eyes.color.setScalar(lerp(0.8, 1.1, angry));
  m.model.mat.color.setScalar(1);
  return { rootY, hit, rage, vent: v('vent') };
}

/* ------------------------------------------------------------ struck down ------------------------------------------------------------ */

/** When the last of her comes down, in seconds. */
export const FELL = 1.72;
/** Where each head comes to lie, and when it sets off and when it is there. */
const LIES = {
  toad: { t: [0.35, 0.95], x: 37, y: 7, z: 42, yaw: 0.75, roll: 0.3 },
  eel: { t: [0.72, 1.32], x: -43, y: 6, z: 44, yaw: -0.8, roll: -0.75 },
  gator: { t: [1.2, FELL], x: 5, y: 7, z: 62, yaw: 0.16, roll: 0.42 },
};
/** Her legs give and she goes down on her belly; and her necks come down one after another, the gator's, that has gone up to roar, last. */
export function fallQuagmaw(m, dt, u, side) {
  const { root, parts: p, walk: W, mat } = m.model;
  const B = (m.hydra ||= fresh());
  const D = falling(u, 1.1);
  const k = soon(dt, 12);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  // First her forelegs, then the rest of her.
  const down = ramp(0.2, 1.05, u);
  const front = ramp(0.1, 0.55, u) * (1 - ramp(0.7, 1.1, u));
  const tremor = sin(u * 31) * 0.012 * (1 - ramp(1.6, 2.4, u)) * min(1, u * 3);
  const thud = u > FELL ? Math.exp(-(u - FELL) * 7) * sin((u - FELL) * 26) * 0.03 : 0;
  b.scale.set(1 + 0.04 * down, 1 - 0.05 * down, 1);
  ease(b, 0.13 * front, 0, side * 0.09 * down + tremor, k);
  ease(p.rump, -0.1 * front, side * -0.1 * down, side * -0.05 * down, k);
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((S.body[2] + 5 * down) * U - b.position.z) * k;
  const from_ = (B.stood ??= b.position.y);
  b.position.y = 0;
  const lying = under(root, p.ends);
  b.position.y = max(lying, lerp(from_, lying, down * down)) + thud;
  // Her feet stay where they are, and go out from under her.
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const far = i < 2 ? 1 : -1;
    put(m.model, i, mine * 10 * down * U, 0, far * (far > 0 ? 7 : 12) * down * U);
  });
  for (const [i, n] of p.necks.entries()) {
    const L = LIES[n.kind];
    const [x0, y0, z0] = STAND[n.kind];
    const start = ((B.fell ||= [])[i] ||= { ...(B.heads?.[i] || { x: x0, y: y0, z: z0, yaw: 0, pitch: 0.06, roll: 0, push: 0, sag: 0 }) });
    const f = clamp((u - L.t[0]) / (L.t[1] - L.t[0]), 0, 1);
    // Thrown up with a cry as the blow goes home; and the gator's again, for the last of them.
    const cry = ramp(0, 0.14, u) * (1 - ramp(L.t[0], L.t[0] + 0.2, u));
    const last = n.kind === 'gator' ? ramp(0.75, 1.1, u) : 0;
    const wild = (1 - f) * (1 - ramp(1.4, 1.7, u));
    const h = {
      x: start.x + (3 * sin(u * 17 + i * 2)) * wild * min(1, u * 5), y: start.y + 6 * cry + 5 * last - 12 * down * (1 - last), z: start.z - 9 * cry - 4 * last,
      yaw: start.yaw * (1 - down), pitch: lerp(start.pitch, -0.55, max(cry, last)), roll: start.roll + 0.14 * sin(u * 21 + i) * wild, push: 0, sag: 0,
    };
    // Down, faster and faster; and up again a little off the ground.
    const g = f * f;
    const bounce = u > L.t[1] ? Math.exp(-(u - L.t[1]) * 9) * abs(sin((u - L.t[1]) * 15)) * 7 : 0;
    const s = ramp(0, 1, f);
    Object.assign(h, { x: lerp(h.x, L.x, s), z: lerp(h.z, L.z, s), y: lerp(h.y, L.y, g) + bounce, yaw: lerp(h.yaw, L.yaw, s), pitch: lerp(h.pitch, 0, s) + 0.5 * sin(PI * f), roll: lerp(h.roll, L.roll, s), sag: s });
    if (B.heads?.[i]) Object.assign(B.heads[i], h);
    const jaw = lerp(max(0.95 * cry, last, 0.24), 0.34, f) + 0.2 * (bounce / 7);
    B.jaws[i] += (jaw - B.jaws[i]) * soon(dt, 24);
    n.jaw.rotation.x = B.jaws[i] * 0.7;
    n.head.scale.setScalar(1);
    lay(m.model, n, h);
    if (i < 2) B.shut[i] += (ramp(L.t[1], L.t[1] + 0.5, u) * 0.85 - B.shut[i]) * soon(dt, 14);
  }
  for (const g of p.lids) g.rotation.x = lerp(LID.open, LID.shut, B.shut[g.kind === 'gator' ? 0 : 1]);
  B.pouch += (0.8 * D.kick * (u < 0.4 ? 1 : 0) - 0.25 * ramp(0.9, 1.4, u) - B.pouch) * k;
  p.pouch.scale.set(1 + 0.3 * max(0, B.pouch), 1 + B.pouch, 1);
  p.lamps.forEach((g, i) => {
    const [x, z] = B.lamps[i];
    spring(x, -b.rotation.x + 0.9 * front - thud * 8, 26, 2.2, dt);
    spring(z, -b.rotation.z + side * 0.3 * front, 26, 2.2, dt);
    g.rotation.set(clamp(x.x, -0.9, 0.9), 0, clamp(z.x, -0.9, 0.9));
  });
  spring(B.reeds[0], 0.4 * front - thud * 3, 50, 5, dt);
  spring(B.reeds[1], side * -0.12 * down, 50, 5, dt);
  for (const g of [p.reeds, p.rushes]) g.rotation.set(clamp(B.reeds[0].x, -0.5, 0.5), 0, clamp(B.reeds[1].x, -0.5, 0.5));
  layTail(m.model, S, U, { up: 6 * D.kick * abs(sin(u * 9)), k, wave: (i) => side * (0.12 - 0.05 * i) * down + 0.22 * D.kick * sin(u * 10 - i) });
  // Her lights go out: the vents, the eel's, and the lanterns last of all.
  const dies = (from_2, to) => 1 - ramp(from_2, to, u);
  const gutter = monsterDice(m, 'gutter', floor(u * 18))() > 0.35 ? 1.2 : 0.45;
  p.wisp.color.setScalar(max(0.1, dies(1.1, 1.9) * (u > 0.8 ? gutter : 1)));
  p.eyes.color.setScalar(max(0.12, dies(1.7, 2.3)));
  p.lamp.color.setScalar(max(0.1, dies(2.1, 2.8) * (u > 1.7 ? gutter : 0.9)));
  mat.color.setScalar(1);
}
