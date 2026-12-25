import * as THREE from 'three';
import { WORM, sandwormForm } from './sandwormForm.js';
import { hangForm } from './formRig.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { clamp, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterDice, monsterEvents, ownPhase } from './monsterDice.js';
import { BURIED, DUR, rageOf } from './sandwormAI.js';

/**
 * The Sand Spine Worm: how its rings (src/entities/sandwormForm.js) follow one another, and how it goes. It has no
 * joints: every ring sits on a line and faces along it, and the line is one of two. Under way, or lying in wait, it is
 * the way it has come: its head rises out of the sand and goes in again, and every ring after it comes up and goes down
 * through the same place. Fighting, it is a neck that stands out of the ground behind the hunter's feet, drawn from where
 * it comes up to where its head is. It goes from the one to the other as it rears. Sand is heaped wherever it goes in.
 */
const U = 0.05;
/** The poses are in metres of the world at the size it is there. */
const BIG = 2.6;
const { sin, cos, abs, max, min, PI, sqrt, atan2, exp, floor } = Math;
const TAU = PI * 2;
const TONGUE = 3;

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** How far behind the joint of its head each ring is, in metres, and how thick it is there; the last is its tail. */
const LINE = (() => {
  const s = [0];
  const r = [WORM.round * 0.95 * U * BIG];
  let at = WORM.first * WORM.sizes[0];
  for (let i = 0; i < WORM.sizes.length; i++) {
    s.push(at * U * BIG);
    r.push(WORM.sizes[i] * WORM.round * U * BIG);
    at += (WORM.ring * (WORM.sizes[i] + (WORM.sizes[i + 1] ?? WORM.sizes[i] * 0.9))) / 2;
  }
  s.push(at * U * BIG);
  r.push(0.4 * WORM.round * U * BIG);
  // The tail's own point, that it faces away from.
  s.push((at + 14) * U * BIG);
  r.push(0.1);
  return { s, r };
})();
const N = LINE.s.length;

export function buildSandSpineWorm() {
  const { mat, joint } = hangForm(sandwormForm(), U);
  const root = new THREE.Group();
  const head = joint(root, [0, 0, 0], 'head');
  const rings = WORM.sizes.map((size, i) => {
    const g = joint(root, [0, 0, 0], i < 2 ? 'neck' : i % 2 ? 'ringB' : 'ringA');
    g.scale.setScalar(size);
    return g;
  });
  const tail = joint(root, [0, 0, 0], 'tail');
  tail.scale.setScalar(0.44);
  const petals = Array.from({ length: WORM.petals }, (_, i) => {
    const turn = new THREE.Group();
    turn.rotation.z = (-i / WORM.petals) * TAU;
    head.add(turn);
    return joint(turn, [0, WORM.hinge[0], WORM.hinge[1]], i ? 'petal' : 'hood');
  });
  const tongue = [];
  for (let i = 0; i < TONGUE; i++) tongue.push(joint(tongue[i - 1] || head, i ? [0, 0, WORM.tongue[i - 1]] : [0, -4.4, 0.5], `tongue${i}`));
  const heaps = Array.from({ length: 4 }, () => {
    const g = joint(root, [0, 0, 0], 'heap');
    g.visible = false;
    return g;
  });
  const parts = { body: rings[3], head, jaw: petals[2], petals, rings, tail, tongue, heaps, strikers: [{ node: head, kind: 'claw' }] };
  let tris = 0;
  root.traverse((o) => { if (o.isMesh) tris += o.geometry.index.count / 3; });
  const model = { root, mat, parts, tris: Math.round(tris) };
  // As it is shown in the codex: coiled on the ground beside its own neck.
  layCurve(SHOWN, LINE.s, posed);
  posed.yaw = 0;
  place(model, posed, 1 / BIG, null);
  open(model, 0.62, 0);
  return model;
}

/* ------------------------------------------------------------ the line ------------------------------------------------------------ */

const line = () => ({ x: new Float64Array(N), y: new Float64Array(N), z: new Float64Array(N), yaw: 0, roll: 0, swell: new Float64Array(N) });
const posed = line();

const DENSE = 72;
const dx = new Float64Array(DENSE + 1);
const dy = new Float64Array(DENSE + 1);
const dz = new Float64Array(DENSE + 1);
/** Points on the smooth line through `pts` [x, y, z], from its head's joint back, at the lengths `s` along it. */
function layCurve(pts, s, out) {
  const spans = pts.length - 1;
  for (let i = 0; i <= DENSE; i++) {
    const f = min(spans - 1e-6, (i / DENSE) * spans);
    const k = floor(f);
    const u = f - k;
    const [a, b, c, d] = [pts[max(0, k - 1)], pts[k], pts[k + 1], pts[min(spans, k + 2)]];
    for (const [arr, j] of AXES) arr[i] = 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u);
  }
  let k = 0;
  let gone = 0;
  let long = sqrt((dx[1] - dx[0]) ** 2 + (dy[1] - dy[0]) ** 2 + (dz[1] - dz[0]) ** 2);
  for (let i = 0; i < s.length; i++) {
    while (gone + long < s[i] && k < DENSE - 1) {
      gone += long;
      k++;
      long = sqrt((dx[k + 1] - dx[k]) ** 2 + (dy[k + 1] - dy[k]) ** 2 + (dz[k + 1] - dz[k]) ** 2);
    }
    const u = long > 1e-9 ? (s[i] - gone) / long : 0;
    out.x[i] = dx[k] + (dx[k + 1] - dx[k]) * u;
    out.y[i] = dy[k] + (dy[k + 1] - dy[k]) * u;
    out.z[i] = dz[k] + (dz[k + 1] - dz[k]) * u;
  }
  return out;
}
const AXES = [[dx, 0], [dy, 1], [dz, 2]];
/** For the codex: from the joint of its head back to its tail. */
const SHOWN = [[0, 3.6, 2.2], [0, 4, 1.1], [-0.1, 3.1, -0.3], [-0.3, 1.6, -1.3], [-1.3, 1.25, -2.6], [-3.1, 1.2, -3], [-4.7, 1.05, -1.7], [-4.9, 0.9, 0.3], [-4, 0.7, 2.2], [-4.4, 0.5, 4.4], [-5.6, 0.5, 6]];

const _t = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
/**
 * Puts every ring on the line `L` (metres), facing along it and the right way up: its back is carried along from its head,
 * so it never twists. `k` is how many of the model's metres make one of the world's; `sunk(i)` says which are out of sight.
 */
function place(model, L, k, sunk) {
  const { head, rings, tail } = model.parts;
  _r.set(cos(L.yaw), 0, -sin(L.yaw));
  for (let i = 0; i < N - 1; i++) {
    const a = max(0, i - 1);
    _t.set(L.x[a] - L.x[i + 1], L.y[a] - L.y[i + 1], L.z[a] - L.z[i + 1]);
    if (i === 0 && L.face) _t.copy(L.face);
    if (_t.lengthSq() < 1e-9) _t.set(0, 0, 1);
    _t.normalize();
    _r.addScaledVector(_t, -_r.dot(_t));
    if (_r.lengthSq() < 1e-6) _r.set(1, 0, 0).addScaledVector(_t, -_t.x);
    _r.normalize();
    _u.crossVectors(_t, _r);
    const g = i === 0 ? head : i === N - 2 ? tail : rings[i - 1];
    _m.makeBasis(_r, _u, _t);
    g.quaternion.setFromRotationMatrix(_m);
    const roll = L.roll * exp(-LINE.s[i] / 6);
    if (abs(roll) > 1e-4) g.quaternion.multiply(_q.setFromAxisAngle(Z, roll));
    g.position.set(L.x[i] * k, L.y[i] * k, L.z[i] * k);
    if (i > 0 && i < N - 2) {
      const w = WORM.sizes[i - 1] * (1 + L.swell[i]);
      g.scale.set(w, w, WORM.sizes[i - 1] * (1 - L.swell[i] * 0.3));
    }
    g.visible = !sunk || !sunk(i);
  }
}
const Z = new THREE.Vector3(0, 0, 1);

/** Its petals, `o` radians open, each a little after the last, and its tongue `out` 0 to 1. */
function open(model, o, t, out = 0, lick = 0) {
  const { petals, tongue } = model.parts;
  petals.forEach((g, i) => { g.rotation.x = -(o + 0.045 * sin(t * 2.1 + i * 1.3) * min(1, o * 3)); });
  tongue.forEach((g, i) => {
    g.rotation.set(-0.12 + out * (i ? 0.16 : -0.06) + lick * 0.3 * sin(t * 7 - i), lick * 0.4 * sin(t * 5.3 - i * 0.9), 0);
    if (!i) g.position.z = (lerp(-1.5, 4.5, out)) * U;
  });
}

/* ------------------------------------------------------------ its poses ------------------------------------------------------------ */

/**
 * Its neck out of the ground, in metres. The hole is `hole` behind the middle of it; its head is `out` before the hole and
 * `y` over the ground, `arc` round to its left; `p` is how far it looks down and `a` how far aside. `sy` and `so` are the
 * height and reach of the bend of its neck, and `sa` how far round that is. `o` is how far its petals are open, `tg` its
 * tongue, `roll` its head tipped over.
 */
const HOLE = -1.3;
const UP = { out: 2.2, y: 4, p: 0.72, arc: 0, a: 0, so: -0.35, sy: 2.7, sa: 0, o: 0.42, tg: 0.2, roll: 0 };
/** Written as they are, and kept as how far each is from standing reared. */
const from = (rows) => rows.map(([s, p, how]) => [s, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v - UP[k]])), how]);
/** Draws back, and comes down over whoever is under it with its maw wide; shuts it, worries at it, and swallows. */
const BITE = from([
  [-0.55, {}],
  [-0.3, { y: 4.7, out: 1.1, p: 0.6, so: -1.1, sy: 2.7, o: 0.85, tg: 0.1 }, 'out'],
  [-0.13, { y: 4.9, out: 0.9, p: 0.62, so: -1.2, sy: 2.8, o: 1.12, tg: 0 }],
  [0, { y: 3.1, out: 2.6, p: 1.14, so: 0.3, sy: 3.6, o: 1.2, tg: 0 }, 'in'],
  [0.05, { y: 2.9, out: 2.7, p: 1.2, so: 0.35, sy: 3.5, o: 0.02, tg: 0 }, 'lin'],
  [0.3, { y: 3.2, out: 2.6, p: 1.05, so: 0.3, sy: 3.5, o: 0.04, tg: 0 }],
  [0.6, { y: 4.3, out: 2, p: 0.1, so: -0.4, sy: 2.7, o: 0.1, tg: 0 }, 'out'],
  [0.95, {}],
]);
/** Rears to its full height and throws itself down along the ground. */
const SLAM = from([
  [-0.55, {}],
  [-0.26, { y: 6, out: 0.4, p: -0.35, so: -1, sy: 3.4, o: 0.7, tg: 0.3 }, 'out'],
  [-0.15, { y: 6.1, out: 0.3, p: -0.4, so: -1.1, sy: 3.4, o: 0.9, tg: 0.3 }],
  [0, { y: 1.35, out: 7.4, p: 0.16, so: 3.4, sy: 1.3, o: 0.75, tg: 0.1 }, 'in'],
  [0.07, { y: 1.62, out: 7.5, p: 0.05, so: 3.5, sy: 1.5, o: 0.3, tg: 0 }, 'out'],
  [0.15, { y: 1.3, out: 7.5, p: 0.1, so: 3.4, sy: 1.25, o: 0.2, tg: 0 }, 'in'],
  [0.36, { y: 1.35, out: 7.3, p: 0.08, so: 3.2, sy: 1.3, o: 0.26, tg: 0 }],
  [0.95, {}],
]);
/** Bends right down to one side and rakes round to the other, all its spines standing. */
const RAKE = from([
  [-0.55, {}],
  [-0.28, { y: 2, out: 4.4, p: 0.2, arc: -1.35, a: -0.5, so: 1.2, sy: 2.2, sa: -0.7, o: 0.5, roll: -0.3 }, 'out'],
  [-0.16, { y: 1.75, out: 4.5, p: 0.2, arc: -1.5, a: -0.6, so: 1.3, sy: 2.1, sa: -0.8, o: 0.6, roll: -0.35 }],
  [0, { y: 1.35, out: 5.1, p: 0.12, arc: 0.05, a: 0.55, so: 2.2, sy: 1.8, sa: -0.3, o: 0.85, roll: 0.25 }, 'in'],
  [0.15, { y: 1.5, out: 4.9, p: 0.1, arc: 1.3, a: 0.6, so: 2, sy: 1.9, sa: 0.6, o: 0.7, roll: 0.3 }, 'lin'],
  [0.4, { y: 2.6, out: 3.6, p: 0.3, arc: 1.2, a: 0.1, so: 0.8, sy: 2.4, sa: 0.8, o: 0.4, roll: 0.1 }, 'out'],
  [0.95, {}],
]);
const WAYS = [BITE, SLAM, RAKE];

/* On the landing tour only (src/entities/sandwormAI.js runs its own times there). */
/** The brain turns it right round: it lies out low and stiff and goes with it. */
const SPIN = from([[-0.9, {}], [-0.2, { y: 1.9, out: 4.4, p: 0.2, arc: -0.9, a: -0.4, so: 1.2, sy: 2.1, sa: -0.6, o: 0.6 }, 'out'], [0, { y: 1.4, out: 5.4, p: 0.1, arc: 0, a: 0.4, so: 2.3, sy: 1.8, sa: -0.3, o: 0.8 }, 'in'], [0.4, { y: 1.5, out: 5.2, p: 0.1, arc: 0.2, a: 0.3, so: 2.2, sy: 1.8, sa: 0, o: 0.6 }], [0.8, {}]]);
const SPEW = from([[-0.65, {}], [-0.15, { y: 5.2, out: 0.9, p: -0.2, so: -1, sy: 3, o: 0.15 }, 'out'], [0, { y: 4.2, out: 2.4, p: 0.42, so: -0.3, sy: 2.8, o: 1.15, tg: 0.8 }, 'in'], [1.4, { y: 4.1, out: 2.4, p: 0.42, so: -0.3, sy: 2.8, o: 1.1, tg: 0.8 }], [1.7, {}]]);
const BURST = from([[0, { y: -3, out: 1.3, p: -1.5, so: 1, sy: -4.5, o: 1 }], [0.2, { y: 4.6, out: 1.3, p: -1.45, so: 0.9, sy: 1.6, o: 1.25 }, 'out'], [0.34, { y: 5.6, out: 1.3, p: -1.3, so: 0.6, sy: 2.6, o: 1.1 }, 'out'], [0.7, {}]]);
const DIVE = from([[0, {}], [0.2, { y: 4.4, out: 2.2, p: 0.5, so: 0.3, sy: 3.2, o: 0.3 }], [0.52, { y: 0, out: 4.6, p: 1.3, so: 2.6, sy: 2.4, o: 0 }, 'in'], [0.8, { y: -4.4, out: 5, p: 1.4, so: 4, sy: -1.6, o: 0 }, 'lin']]);

/** What it does of its own accord: lifts its head out of the sand to look about, or to gape at the sky. */
const LOOK = { y: 2.3, out: 2.6, p: 0.16, arc: 0, a: 0, so: 0.7, sy: 1.5, sa: 0, o: 0.24, tg: 0.6, roll: 0 };
const YAWN = { y: 3.4, out: 1.9, p: -0.75, arc: 0, a: 0, so: 0.1, sy: 1.9, sa: 0, o: 1.15, tg: 1, roll: 0 };

/** Which side it rakes from: 1 its right to its left, -1 the other way. The same for the windup and the blow, on every screen. */
export const rakeSide = (m) => (monsterDice(m, 'side', m.blow?.n || 0)() < 0.5 ? 1 : -1);
/** Which blow this is, how far into it, and from which side: { way, s, side } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), side: rakeSide(m) };
  const st = m.state;
  const rage = rageOf(m);
  if (st === 'slamwind') return { way: SLAM, s: (m.t - DUR.slamwind / rage) * rage * 0.6 - 0.22, side: 1 };
  if (st === 'slam') return { way: SLAM, s: m.t - 0.22, side: 1 };
  if (st === 'sweepwind') return { way: SPIN, s: (m.t - DUR.sweepwind / rage) * rage - 0.2, side: m.spinDir || 1 };
  if (st === 'sweep') return { way: SPIN, s: m.t - 0.2, side: m.spinDir || 1 };
  if (st === 'spewwind') return { way: SPEW, s: (m.t - DUR.spewwind / rage) * rage, side: 1 };
  if (st === 'spew') return { way: SPEW, s: m.t, side: 1 };
  if (st === 'erupt') return { way: BURST, s: m.t, side: 1 };
  if (st === 'dive') return { way: DIVE, s: m.t, side: 1 };
  return null;
}

/* ------------------------------------------------------------ this frame ------------------------------------------------------------ */

const groundOf = (m, x, z) => {
  const h = m.game?.world?.heightAt?.(x, z);
  return Number.isFinite(h) ? clamp(h - m.y, -3, 3) : 0;
};
/** How far ahead of the middle of it its head is as it swims, in metres. */
const LEAD = 1.6;
/** How high its middle lies as it waits: its head just under, one bend of its back out, and the end of its tail. */
const REST = [[0, -0.95], [2.2, -1.05], [4.6, -0.2], [7, -1.2], [9, -2], [11, -1], [12.6, -0.15], [14.5, 0.9]];
const restAt = (s) => {
  let i = 1;
  while (i < REST.length - 1 && s > REST[i][0]) i++;
  const [[a, b], [c, d]] = [REST[i - 1], REST[i]];
  return lerp(b, d, ramp(a, c, s));
};

const _pts = [0, 0, 0, 0, 0, 0, 0].map(() => [0, 0, 0]);
/** The line of the pose `P` into `out`. */
function neckLine(P, out) {
  const [sa, ca] = [sin(P.arc), cos(P.arc)];
  const yaw = P.arc * 0.55 + P.a;
  const [fx, fy, fz] = [sin(yaw) * cos(P.p), -sin(P.p), cos(yaw) * cos(P.p)];
  const set = (i, x, y, z) => { _pts[i][0] = x; _pts[i][1] = y; _pts[i][2] = z; };
  const [hx, hz] = [sa * P.out, HOLE + ca * P.out];
  set(0, hx, P.y, hz);
  set(1, hx - fx * 1.5, P.y - fy * 1.5, hz - fz * 1.5);
  set(2, sin(P.sa) * P.so, P.sy, HOLE + cos(P.sa) * P.so);
  set(3, 0, min(-0.2, P.sy - 1.6), HOLE - 0.15);
  set(4, 0, min(-3, P.sy - 4), HOLE - 0.6);
  set(5, 0, -6, HOLE - 3.4);
  set(6, 0, -6.4, HOLE - 9);
  layCurve(_pts, LINE.s, out);
  out.yaw = yaw;
  out.roll = P.roll || 0;
  (out.face ||= new THREE.Vector3()).set(fx, fy, fz);
  return out;
}

/** Its pose this frame. */
export function poseWorm(m, dt, { t, hk = 0, look = 0 }) {
  const B = (m.worm ||= begin(m));
  const st = m.state || 'idle';
  const deep = BURIED.has(st) && !m.serverAuthoritative;
  const hit = blowOf(m);
  const calm = /^(idle|wander)$/.test(st);

  /* How fast it goes. */
  const [vx, vz] = [m.x - B.px, m.z - B.pz];
  let went = sqrt(vx * vx + vz * vz);
  if (went > 6) {
    // It has been put somewhere else.
    Object.assign(B, begin(m), { rear: B.rear });
    went = 0;
  }
  B.px = m.x;
  B.pz = m.z;
  B.speed += (min(9, dt > 1e-4 ? went / dt : 0) - B.speed) * soon(dt, 7);
  const pace = ramp(0.2, 4.2, B.speed);

  /* Whether it stands out of the sand or swims through it. */
  const stands = hit || (!calm && !deep && B.speed < (B.up ? 2 : 1.1));
  B.up = !!stands;
  let habit = 0;
  if (calm && !deep && B.speed < 0.5) {
    const G = glance(m, t + 11, 11);
    const way = G.what < 0.34 ? LOOK : G.what > 0.8 ? YAWN : null;
    if (way) B.way = way;
    habit = way ? ramp(0.05, 0.2, G.into) * (1 - ramp(0.62, 0.8, G.into)) : 0;
    B.about += (G.yaw * 0.9 + 0.8 * sin(t * 0.7) - B.about) * soon(dt, 1.8);
  } else B.about += (0 - B.about) * soon(dt, 3);
  B.habit += (habit - B.habit) * soon(dt, stands ? 9 : 2.6);
  const quick = hit && st !== 'erupt' ? 13 : 3.4;
  B.rear = st === 'erupt' ? 1 : B.rear + ((stands ? 1 : 0) - B.rear) * soon(dt, quick);

  /* The line of a neck out of the ground. */
  const P = hit ? poseAt(hit.way, hit.s, m.blow?.wind || 0.55, B.P) : B.P;
  if (!hit) for (const k in P) P[k] += (0 - P[k]) * soon(dt, 7);
  const own = B.way || LOOK;
  const f = B.full;
  for (const k in UP) f[k] = lerp(own[k], UP[k], clamp(B.rear * 1.4, 0, 1)) + (P[k] || 0);
  const free = 1 - (hit ? ramp(-0.5, -0.3, hit.s) * (1 - ramp(0.5, 0.9, hit.s)) : 0);
  if (hit && hit.side < 0) for (const k of ['arc', 'a', 'sa', 'roll']) f[k] = -f[k];
  // It is never still: its neck sways, its head hangs level, and it looks where the hunter goes.
  const turn = spring(B.sway, clamp((m.yawRate || 0) * -0.16, -0.5, 0.5), 26, 6, dt);
  f.arc += (0.1 * sin(t * 0.8) * free + look * 0.35) * B.rear + B.about * 0.5 * B.habit + turn;
  f.a += (0.12 * sin(t * 0.8 + 0.9) * free + look * 0.4) * B.rear + B.about * 0.6 * B.habit + turn * 0.4;
  f.sa += -0.1 * sin(t * 0.8 - 0.5) * free * B.rear - turn;
  f.y += 0.16 * sin(t * 1.35) * free + hk * 0.3;
  f.p += 0.07 * sin(t * 1.35 + 1) * free - hk * 0.35;
  f.out -= hk * 0.9;
  f.so -= hk * 0.5;
  // A mouthful is worried at.
  const worry = hit?.way === BITE ? ramp(0.04, 0.08, hit.s) * (1 - ramp(0.24, 0.4, hit.s)) : 0;
  f.a += worry * 0.22 * sin(t * 24);
  f.roll += worry * 0.3 * sin(t * 24 + 0.7);
  neckLine(f, posed);

  /* The line of the way it has come, in the world, each ring drawn along by the one before. */
  const [sy, cy] = [sin(m.yaw), cos(m.yaw)];
  const go = B.go;
  const [ox, oz] = [go.x[0], go.z[0]];
  go.x[0] = m.x + sy * LEAD;
  go.z[0] = m.z + cy * LEAD;
  B.gone += sqrt((go.x[0] - ox) ** 2 + (go.z[0] - oz) ** 2);
  let [wx, wz] = [sy, cy];
  for (let i = 1; i < N; i++) {
    const long = LINE.s[i] - LINE.s[i - 1];
    let [ax, az] = [go.x[i - 1] - go.x[i], go.z[i - 1] - go.z[i]];
    const l = sqrt(ax * ax + az * az) || 1;
    ax /= l;
    az /= l;
    // It bends only so far from one ring to the next.
    const bend = atan2(ax * wz - az * wx, ax * wx + az * wz);
    if (abs(bend) > 0.42) {
      const b = bend > 0 ? 0.42 : -0.42;
      [ax, az] = [wx * cos(b) + wz * sin(b), wz * cos(b) - wx * sin(b)];
    }
    go.x[i] = go.x[i - 1] - ax * long;
    go.z[i] = go.z[i - 1] - az * long;
    [wx, wz] = [ax, az];
  }
  /* How high each ring is on that way: up and down through the same places, or lying in wait. */
  const swim = ramp(0.25, 1.1, B.speed);
  B.swim += (swim - B.swim) * soon(dt, 2.6);
  const [mid, tall] = deep ? [lerp(-1.75, -1.55, pace), lerp(0.1, 0.35, pace)] : [lerp(-1.35, -0.95, pace), lerp(0.75, 1.6, pace)];
  B.mid += (mid - B.mid) * soon(dt, 2);
  B.tall += (tall - B.tall) * soon(dt, 2);
  B.deep += ((st === 'eruptwind' || st === 'rupture' ? 1 : 0) - B.deep) * soon(dt, 6);
  const k = 1 / (m.baseScale || BIG);
  const yaw = m.vyaw ?? m.yaw;
  const [sv, cv] = [sin(yaw), cos(yaw)];
  const r = max(B.rear, B.habit);
  const g = B.ground;
  const shown = B.shown;
  shown.roll = posed.roll * r;
  shown.yaw = posed.yaw * r + atan2(sin(m.yaw - yaw), cos(m.yaw - yaw)) * (1 - r);
  for (let i = 0; i < N; i++) {
    const s = LINE.s[i];
    const wave = B.mid + B.tall * sin(((B.gone - s) / LONG) * TAU);
    // On its belly the thinner end of it lies as deep as the rest.
    let y = lerp(restAt(s) + 0.05 * sin(t * 1.1 - s * 0.6), wave + (deep ? 0 : 0.5 * (1.35 - LINE.r[i])), B.swim) - B.deep * 2.6;
    if (deep) y = min(y, -1.2);
    const [rx, rz] = [go.x[i] - m.x, go.z[i] - m.z];
    const [lx, lz] = [rx * cv - rz * sv, rx * sv + rz * cv];
    // Its head leaves the sand first, and the rest is drawn after it.
    const u = ramp(0, 1, clamp(r * 1.25 - s * 0.018, 0, 1));
    shown.x[i] = lerp(lx, posed.x[i], u);
    shown.z[i] = lerp(lz, posed.z[i], u);
    y = lerp(y, posed.y[i], u);
    const [gx, gz] = [m.x + shown.x[i] * cv + shown.z[i] * sv, m.z - shown.x[i] * sv + shown.z[i] * cv];
    g[i] += (groundOf(m, gx, gz) - g[i]) * (B.fresh ? 1 : soon(dt, 8));
    shown.y[i] = y + g[i] * (1 - ramp(1.6, 4, y));
    // What it swallows goes down it in a lump; and a ripple runs along it always.
    const lump = B.gulp > 0 ? 0.2 * exp(-(((s - (1.3 - B.gulp) * 8) / 0.9) ** 2)) : 0;
    shown.swell[i] = lump + 0.03 * sin(s * 1.5 - t * lerp(2.2, 7, pace));
  }
  B.fresh = false;
  if (hit?.way === BITE && hit.s > 0.34 && B.gulped !== m.blow?.n) {
    B.gulped = m.blow?.n;
    B.gulp = 1.3;
  }
  B.gulp = max(0, B.gulp - dt);
  // Its head looks the way its neck points, or on ahead as it swims.
  _t.set(shown.x[0] - shown.x[1], shown.y[0] - shown.y[1], shown.z[0] - shown.z[1]).normalize();
  (shown.face ||= new THREE.Vector3()).copy(posed.face).multiplyScalar(ramp(0.3, 1, r)).addScaledVector(_t, 1 - ramp(0.3, 1, r)).normalize();
  place(m.model, shown, k, (i) => shown.y[i] - g[i] < -LINE.r[i] - 1.7);

  /* Its maw. */
  const shut = 0.04 + 0.02 * sin(t * 1.4);
  const gape = lerp(shut, f.o + 0.06 * sin(t * 1.9) * free, ramp(0.2, 0.9, r)) + hk * 0.35;
  B.o += (max(0, gape) - B.o) * (hit ? soon(dt, hit.s > -0.02 ? 80 : 26) : soon(dt, 7));
  B.tg += (f.tg * ramp(0.5, 1, r) - B.tg) * soon(dt, 8);
  open(m.model, B.o, t, B.tg, B.tg * free);

  heapUp(m, B, dt, k, sv, cv);
  sprayUp(m, B, st, hit);
}
/** From one crest of its back to the next as it swims, in metres. */
const LONG = 11;

function begin(m) {
  const go = line();
  // It came by a winding way.
  const [sy, cy] = [sin(m.yaw || 0), cos(m.yaw || 0)];
  const side = floor(ownPhase(m) * 977) % 2 ? 1 : -1;
  for (let i = 0; i < N; i++) {
    const s = LINE.s[i] - LEAD;
    const w = side * 1.5 * sin((LINE.s[i] / 14) * TAU * 0.8) * ramp(0, 5, LINE.s[i]);
    go.x[i] = m.x - sy * s + cy * w;
    go.z[i] = m.z - cy * s - sy * w;
  }
  return { sway: { x: 0, v: 0 }, shown: line(), go, px: m.x, pz: m.z, speed: 0, gone: 0, rear: 0, swim: 0, habit: 0, about: 0, deep: 0, mid: -1.35, tall: 0.7, up: false, gulp: 0, gulped: null, o: 0, tg: 0, P: {}, full: {}, ground: new Float64Array(N), fresh: true, heaps: [0, 1, 2, 3].map(() => ({ x: 0, z: 0, y: 0, r: 0, grow: 0, on: false })), way: null };
}

/** Sand lies heaped round it wherever it goes in or comes out, and falls in again behind it. */
function heapUp(m, B, dt, k, sv, cv) {
  const { heaps: H, shown } = B;
  for (const h of H) h.on = false;
  B.through = [];
  for (let i = 1; i < N - 1; i++) {
    const a = shown.y[i - 1] - B.ground[i - 1];
    const b = shown.y[i] - B.ground[i];
    if (a > 0 === b > 0) continue;
    const u = a / (a - b);
    const lx = lerp(shown.x[i - 1], shown.x[i], u);
    const lz = lerp(shown.z[i - 1], shown.z[i], u);
    const x = m.x + lx * cv + lz * sv;
    const z = m.z - lx * sv + lz * cv;
    const r = LINE.r[i];
    B.through.push([x, z, r]);
    let h = H.find((o) => !o.on && o.grow > 0.02 && (o.x - x) ** 2 + (o.z - z) ** 2 < 2.4);
    if (!h) {
      h = H.find((o) => !o.on && o.grow <= 0.02);
      if (!h) continue;
      Object.assign(h, { x, z, r });
    }
    h.on = true;
    const q = soon(dt, 5);
    h.x += (x - h.x) * q;
    h.z += (z - h.z) * q;
    h.r += (r - h.r) * q;
    h.y = groundOf(m, h.x, h.z);
  }
  m.model.parts.heaps.forEach((g, i) => {
    const h = H[i];
    h.grow += ((h.on ? 1 : 0) - h.grow) * soon(dt, h.on ? 5 : 1.6);
    g.visible = h.grow > 0.02;
    if (!g.visible) return;
    const [rx, rz] = [h.x - m.x, h.z - m.z];
    g.position.set((rx * cv - rz * sv) * k, (h.y - 0.02) * k, (rx * sv + rz * cv) * k);
    const w = (h.r / (WORM.round * U)) * k * lerp(0.86, 1, h.grow);
    g.scale.set(w, w * h.grow, w);
    // It lies where it fell, whichever way the worm turns.
    g.rotation.y = i * 1.7 - atan2(sv, cv);
  });
}

const GRAINS = [0xe6c67c, 0xd9b98a, 0xc29e6e, 0xb8915f];
/** Sand flying: where it goes through the ground, and where it comes down on it. */
function sprayUp(m, B, st, hit) {
  const fx = m.game?.fx;
  if (!fx?.emit) return;
  const fast = max(ramp(0.8, 4, B.speed), hit ? 0.6 * ramp(-0.5, -0.1, hit.s) * (1 - ramp(0.3, 0.6, hit.s)) : 0);
  for (const { R } of monsterEvents(m, 'sand', 26, fast > 0.05 && B.through.length > 0)) {
    if (R() > fast) continue;
    const [x, z, r] = B.through[floor(R() * B.through.length)];
    const a = R() * TAU;
    const o = 1 + R() * 1.6;
    fx.emit(x + sin(a) * r, m.y + 0.2, z + cos(a) * r, sin(a) * o, 1.6 + R() * 2.4, cos(a) * o, GRAINS[floor(R() * 4)], 0.09 + R() * 0.1, 0.6, 8);
  }
  if (!m.serverAuthoritative || !hit || hit.s < 0 || hit.s > 0.3 || B.fell === m.blow?.n) return;
  B.fell = m.blow?.n;
  const R = monsterDice(m, 'fall', m.blow?.n || 0);
  const long = hit.way === SLAM ? 8 : hit.way === BITE ? 1 : 0;
  if (!long) return;
  for (let i = 0; i < (long > 1 ? 46 : 18); i++) {
    const f = long > 1 ? 1 + R() * long : 2.3 + R() * 0.6;
    const s = (R() < 0.5 ? -1 : 1) * (1 + R() * 0.7);
    const [sy, cy] = [sin(m.yaw), cos(m.yaw)];
    fx.emit(m.x + sy * f + cy * s, m.y + 0.2, m.z + cy * f - sy * s, cy * s * 2.4, 2 + R() * 3.4, -sy * s * 2.4, GRAINS[floor(R() * 4)], 0.1 + R() * 0.13, 0.8, 9);
  }
}

/** Struck down: it flings itself up with its maw wide, sways, and comes down its whole length along the sand. */
const FALL = from([
  [0, {}],
  [0.22, { y: 5.7, out: 0.6, p: -0.9, arc: -0.3, a: -0.2, so: -0.9, sy: 3.2, sa: 0, o: 1.2, tg: 1, roll: -0.2 }, 'out'],
  [0.38, { y: 5.6, out: 1, p: -0.6, arc: 0.1, a: 0.3, so: -0.7, sy: 3.2, sa: -0.1, o: 0.9, tg: 1, roll: 0.1 }],
  [0.72, { y: 1.12, out: 6.8, p: 0.1, arc: 0.5, a: 0.35, so: 3.1, sy: 1.1, sa: 0.12, o: 0.85, tg: 1, roll: 0.5 }, 'in'],
  [0.84, { y: 1.35, out: 6.9, p: 0.02, arc: 0.52, a: 0.4, so: 3.1, sy: 1.2, sa: 0.12, o: 0.6, tg: 1, roll: 0.62 }, 'out'],
  [0.96, { y: 1.02, out: 6.9, p: 0.06, arc: 0.52, a: 0.42, so: 3.1, sy: 1, sa: 0.12, o: 0.75, tg: 1, roll: 0.7 }, 'in'],
  [1.6, { y: 1, out: 6.9, p: 0.06, arc: 0.52, a: 0.42, so: 3.1, sy: 0.98, sa: 0.12, o: 0.85, tg: 1, roll: 0.72 }],
]);
export function fallWorm(m, dt, u, side) {
  const B = (m.worm ||= begin(m));
  const { root } = m.model;
  const { shown } = B;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  if (!B.dying) {
    B.dying = line();
    for (const a of ['x', 'y', 'z']) B.dying[a].set(shown[a]);
    B.dyingFace = (shown.face || _t.set(0, 0, 1)).clone();
  }
  const P = poseAt(FALL, u, 1, B.P);
  const f = B.full;
  for (const n in UP) f[n] = UP[n] + (P[n] || 0);
  if (side < 0) for (const n of ['arc', 'a', 'sa', 'roll']) f[n] = -f[n];
  neckLine(f, posed);
  const r = ramp(0, 0.2, u);
  const g = B.ground;
  const yaw = m.yaw;
  const [sv, cv] = [sin(yaw), cos(yaw)];
  for (let i = 0; i < N; i++) {
    const s = LINE.s[i];
    shown.x[i] = lerp(B.dying.x[i], posed.x[i], r);
    shown.z[i] = lerp(B.dying.z[i], posed.z[i], r);
    const y = lerp(B.dying.y[i], posed.y[i], r);
    g[i] += (groundOf(m, m.x + shown.x[i] * cv + shown.z[i] * sv, m.z - shown.x[i] * sv + shown.z[i] * cv) - g[i]) * soon(dt, 8);
    shown.y[i] = y + g[i] * (1 - ramp(1.6, 4, y));
    shown.swell[i] = 0.08 * sin(s * 1.6 - u * 9) * (1 - ramp(0.8, 1.5, u));
  }
  shown.yaw = posed.yaw * r;
  shown.roll = posed.roll * r;
  shown.face.copy(B.dyingFace).lerp(posed.face, r).normalize();
  const k = 1 / (m.baseScale || BIG);
  place(m.model, shown, k, (i) => shown.y[i] - g[i] < -LINE.r[i] - 1.7);
  open(m.model, f.o, u * 2, f.tg, 1 - ramp(0.6, 1.2, u));
  heapUp(m, B, dt, k, sv, cv);
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/desertAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  m.obj.rotation.z = 0;
  poseWorm(m, dt, { t, hk, look: lookSm });
  if (/wind$/.test(m.state)) {
    const hot = 0.12 + sin(t * 24) * 0.05;
    m.model.mat.emissive.setRGB(hot, hot * 0.55, 0.01);
  }
  return { rootY: 0, level: true };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  o.scale.setScalar(bs);
  fallWorm(m, dt, u, side);
  if (u > 0.72 && !m.worm.fell2) {
    m.worm.fell2 = true;
    const [sv, cv] = [sin(m.yaw), cos(m.yaw)];
    for (const f of [1.5, 3.5, 5.5]) m.game?.fx?.dust?.(m.x + sv * f, m.y, m.z + cv * f, 8, 2.2);
    m.game?.shake?.(0.3);
  }
  const k = dissolve(1.25, 0.6, [0xb18d5f, 0xe4cba6, 0x902824, 0x3f2516], 5);
  o.scale.setScalar(bs * (1 - k * k));
}
