import * as THREE from 'three';
import { SILK, silklingForm } from './silklingForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot, settleFeet } from './footfall.js';
import { blowTime, strokeOf } from './blow.js';
import { strokesOf } from './serverAnim.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring, under } from './beastMoves.js';
import { monsterDice, ownPhase } from './monsterDice.js';
import { scatter } from './impactFx.js';

/**
 * The Silkling: how her pieces (src/entities/silklingForm.js) hang together, and how she goes. She runs on two sets of four legs with
 * her great soft body coming after, and wherever she has been there is a thread along the floor. Standing up to a hunter she lifts the
 * first pair of legs and weaves them. She strikes with both of them at once from right up on her hind legs, or with one and then the
 * other, or she takes hold and bites.
 *
 * Left alone she plucks her thread and listens to it, draws a leg through her jaws, or feels about in the air. When she dies the thread
 * goes tight, and she is taken home.
 */
const U = 0.05;
const { sin, cos, max, min, PI, atan2, hypot, abs, exp } = Math;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _own = new THREE.Matrix4();
const AHEAD = new THREE.Vector3(0, 0, 1);
const NEVER = { test: () => false };
const AT_IT = /wind|attack|recover/;

/* ------------------------------------------------------------ her blows ------------------------------------------------------------ */

/* What she does with herself, in units and radians: low, fwd, pitch (nose down), tail (what is behind her up), twist (to the left), roll; jaw (they are lifted and
   parted), fang (they are unfolded), palp (her feelers up), pump, quiver; and where she has her feet, for those she has off the floor:
   S the one of the first pair that strikes, N the other, M both of the second pair: how much of it is hers and not the floor's (w), and
   out to its side, up and ahead (x, y, z), all by that. */
const leg = (who, x, y, z, w = 1) => ({ [`${who}w`]: w, [`${who}x`]: x * w, [`${who}y`]: y * w, [`${who}z`]: z * w });
const pair = (x, y, z) => ({ ...leg('S', x, y, z), ...leg('N', x, y, z) });
const PLUNGE = [
  [-0.55, {}],
  [-0.3, { low: -7, fwd: -7, pitch: -0.86, jaw: 0.8, fang: 0.7, palp: 0.8, ...pair(16, 45, 10), ...leg('M', 25, 22, 19) }, 'out'],
  [-0.12, { low: -8.4, fwd: -8, pitch: -0.98, jaw: 1, fang: 1, palp: 1, quiver: 1, ...pair(17, 50, 6), ...leg('M', 26, 25, 18) }],
  [0, { low: 0.8, fwd: 9, pitch: 0.1, tail: 0.24, jaw: 1, fang: 1, palp: 0.8, ...pair(7, 0.4, 43) }, 'in'],
  [0.07, { low: 1.6, fwd: 10, pitch: 0.14, tail: 0.3, jaw: 1, fang: 1, palp: 0.8, ...pair(6.4, 0.2, 43) }, 'out'],
  [0.34, { low: 1.4, fwd: 8, pitch: 0.12, tail: 0.16, jaw: 0.9, fang: 0.9, palp: 0.7, ...pair(7, 0.2, 40) }],
  [0.56, { low: 0, fwd: 1, pitch: -0.06, jaw: 0.2, ...pair(13, 9, 29) }, 'out'],
  [0.95, {}],
];
const STABS = [
  [-0.55, {}],
  [-0.32, { low: -4, fwd: -4, pitch: -0.42, twist: -0.24, jaw: 0.5, fang: 0.4, palp: 0.6, ...leg('S', 15, 34, 12), ...leg('N', 14, 40, 14) }, 'out'],
  [-0.17, { low: 1, fwd: 5, pitch: 0.02, twist: 0.32, roll: 0.1, jaw: 0.5, fang: 0.5, ...leg('S', 16, 43, 8), ...leg('N', 3, 0.4, 44) }, 'in'],
  [0, { low: 1, fwd: 9, pitch: 0.08, tail: 0.14, twist: -0.36, roll: -0.1, jaw: 0.8, fang: 0.8, palp: 0.6, ...leg('S', 1, 0.4, 47), ...leg('N', 14, 22, 26) }, 'in'],
  [0.08, { low: 1.4, fwd: 10, pitch: 0.1, tail: 0.18, twist: -0.4, roll: -0.12, jaw: 0.8, fang: 0.8, palp: 0.6, ...leg('S', 0, 0.2, 47), ...leg('N', 15, 26, 24) }, 'out'],
  [0.34, { low: 1, fwd: 7, pitch: 0.06, tail: 0.08, twist: -0.3, roll: -0.06, jaw: 0.6, fang: 0.5, palp: 0.4, ...leg('S', 2, 0.2, 43), ...leg('N', 14, 20, 26) }],
  [0.58, { low: 0, fwd: 1, pitch: -0.04, ...leg('S', 12, 10, 30), ...leg('N', 14, 10, 28) }, 'out'],
  [0.95, {}],
];
const BITE = [
  [-0.55, {}],
  [-0.3, { low: -1, fwd: -7, pitch: -0.36, jaw: 0.7, fang: 0.8, palp: 1, ...pair(25, 26, 24) }, 'out'],
  [-0.13, { low: -1.4, fwd: -8.6, pitch: -0.44, jaw: 1, fang: 1, palp: 1, quiver: 1, ...pair(28, 30, 22) }],
  [0, { low: -4, fwd: 16, pitch: -0.16, jaw: 1, fang: 1, palp: 0.7, ...pair(9, 19, 46) }, 'in'],
  [0.05, { low: -3, fwd: 17, pitch: 0.02, jaw: 0.1, fang: 0.3, palp: 0.3, ...pair(6, 16, 46) }, 'lin'],
  [0.38, { low: 0, fwd: 14, pitch: 0.14, tail: 0.08, jaw: 0.1, fang: 0.3, palp: 0.3, pump: 1, ...pair(6, 10, 43) }],
  [0.58, { low: -0.6, fwd: 1, pitch: -0.12, jaw: 0.4, fang: 0.5, ...pair(17, 14, 28) }, 'out'],
  [0.95, {}],
];
export const WAYS = [PLUNGE, STABS, BITE];
/** With which of the first pair she strikes: 1 the left, -1 the right. */
export const armOf = (m) => (monsterDice(m, 'leg', m.blow?.n || 0)() < 0.5 ? 1 : -1);

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

/** The leg that goes back for the thread. */
const PLUCKS = 7;
const PLUCK = { low: 1.6, pitch: 0.05 };
const WASH = { low: 0.4, pitch: -0.05, jaw: 0.5, fang: 0.2, ...leg('S', 2.6, 8, 17) };
const FEEL = { low: -2.4, fwd: 1, pitch: -0.24, palp: 0.6, ...pair(12, 22, 31) };
const HABITS = [PLUCK, WASH, FEEL];
/** Facing somebody and not yet going for them. */
const WARY = { low: 0.6, fwd: -1, pitch: -0.2, jaw: 0.35, fang: 0.35, palp: 0.7, ...pair(16.5, 17, 29) };

/* ------------------------------------------------------------ her thread ------------------------------------------------------------ */

const STRANDS = 26;
const STEP = 0.36;
const THREAD = 0.015;
/** As far along it as this it comes down from her, and at the far end it has worn as thin as nothing. */
const DOWN = 1.5;
let strand = null;
/** Her own lights go out; this does not. */
const SPUN = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const strandShape = () => {
  if (strand) return strand;
  strand = new THREE.BoxGeometry(1, 1, 1);
  strand.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).map((_, i) => [0.93, 0.92, 1][i % 3]), 3));
  return strand;
};
/** Draws it from `from` along `pts`, all in the space of what it hangs on; `size` metres there to one of the world. */
function drawThread(o, from, pts, along, floors, size) {
  let [ax, ay, az] = [from.x, from.y, from.z];
  for (let i = 0; i < STRANDS; i++) {
    const [x, y, z] = pts[i];
    const s = along + i * STEP;
    const up = max(0, 1 - s / DOWN) ** 2;
    const by = max(floors(i, y) + THREAD * 0.7, lerp(y, from.y, up));
    const long = hypot(x - ax, by - ay, z - az);
    const wide = THREAD * size * clamp((STRANDS * STEP - s) / 2.4, 0, 1) * (long > 1e-4 ? 1 : 0);
    _q.setFromUnitVectors(AHEAD, _w.set(x - ax, by - ay, z - az).multiplyScalar(1 / max(1e-4, long)));
    o.setMatrixAt(i, _m.compose(_v.set((x + ax) / 2, (by + ay) / 2, (z + az) / 2), _q, _s.set(max(1e-5, wide), max(1e-5, wide), max(1e-5, long))));
    [ax, ay, az] = [x, by, z];
  }
  o.instanceMatrix.needsUpdate = true;
}
const floorAt = (m, x, z) => {
  const y = m.game?.world?.heightAt?.(x, z);
  return Number.isFinite(y) ? clamp(y, m.y - 1.6, m.y + 1.6) : m.y || 0;
};
/** Where it leaves her, in the world. */
function spinAt(m, out) {
  const { root, parts: p } = m.model;
  out.set(...SILK.spin).multiplyScalar(U);
  for (const g of [p.belly, p.body, root, m.obj]) {
    g.updateMatrix();
    out.applyMatrix4(g.matrix);
  }
  return out;
}
/** Lays it out along where she has come: `taut` as it is drawn tight, `thrum` as it is plucked, `hook` how fast she has a claw round it. */
function trail(m, { taut = 0, thrum = 0, hook = 0, t = 0 } = {}) {
  const o = m.model.thread;
  const size = m.obj.scale.x;
  if (!(size > 0.02)) { o.visible = false; return; }
  o.visible = true;
  const at = spinAt(m, m.model.spun);
  const B = (m.strand ||= { pts: null });
  const [bx, bz] = [-sin(m.yaw), -cos(m.yaw)];
  const lies = (i) => {
    // She has always come from somewhere, and not in a line.
    const a = 0.34 * sin(ownPhase(m) * 3 + i * 0.31) * min(1, i * 0.2);
    const [x, z] = [at.x + (bx + bz * a) * STEP * (i + 0.4), at.z + (bz - bx * a) * STEP * (i + 0.4)];
    return [x, floorAt(m, x, z), z];
  };
  if (!B.pts || hypot(at.x - B.pts[0][0], at.z - B.pts[0][2]) > 4) B.pts = Array.from({ length: STRANDS }, (_, i) => lies(i));
  if (!m.dead) {
    for (let n = 0; n < 8; n++) {
      const [x, , z] = B.pts[0];
      const far = hypot(at.x - x, at.z - z);
      if (far < STEP) break;
      const [nx, nz] = [x + ((at.x - x) / far) * STEP, z + ((at.z - z) / far) * STEP];
      B.pts.pop();
      B.pts.unshift([nx, floorAt(m, nx, nz), nz]);
    }
  }
  const along = min(STEP, hypot(at.x - B.pts[0][0], at.z - B.pts[0][2]));
  m.obj.updateMatrix();
  m.model.root.updateMatrix();
  _inv.multiplyMatrices(m.obj.matrix, m.model.root.matrix).invert();
  const end = B.pts[STRANDS - 1];
  const drawn = (B.drawn ||= B.pts.map(() => [0, 0, 0]));
  const floor = (B.floor ||= B.pts.map(() => 0));
  B.pts.forEach(([x, y, z], i) => {
    const k = (i + 1) / STRANDS;
    const shake = thrum * exp(-i * 0.14) * sin(t * 46 - i * 1.1);
    const lx = lerp(x, lerp(at.x, end[0], k), taut) + shake * bz * 0.05;
    const lz = lerp(z, lerp(at.z, end[2], k), taut) - shake * bx * 0.05;
    const ly = lerp(y, lerp(at.y, end[1], k), taut) + abs(shake) * 0.03;
    floor[i] = _w.set(lx, y, lz).applyMatrix4(_inv).y;
    _w.set(lx, ly, lz).applyMatrix4(_inv).toArray(drawn[i]);
  });
  // Round the claw she has it by, and away down to the floor again behind that.
  if (hook > 0) {
    const { root, walk: W } = m.model;
    const { foot } = W.legs[PLUCKS];
    foot.updateWorldMatrix(true, false);
    const { x, y, z } = _w.setFromMatrixPosition(foot.matrixWorld).applyMatrix4(_own.copy(root.matrixWorld).invert());
    [1, 0.5, 0.16].forEach((by, i) => {
      const d = drawn[i];
      d[0] = lerp(d[0], x, hook * by);
      d[1] = lerp(d[1], y, hook * by);
      d[2] = lerp(d[2], z - STEP * 0.7 * i, hook * by);
    });
  }
  drawThread(o, at.applyMatrix4(_inv), drawn, along, (i) => floor[i], 1 / size);
}

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

export function buildSilkling() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { mat, joint } = hangForm(silklingForm(), U, undefined, fire);
  const root = new THREE.Group();
  const body = joint(root, SILK.body, 'body');
  const belly = joint(body, SILK.belly, 'belly');
  const at = ([x, y, z], side) => [x * side, y, z];
  const jaws = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const g = joint(body, at(SILK.jaw, side), `jaw${s}`);
    return { side, g, fang: joint(g, at(SILK.fang, side), `fang${s}`) };
  });
  const palps = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const a = joint(body, at(SILK.palp, side), `palpA${s}`);
    const b = joint(a, [0, 0, SILK.palpA], `palpB${s}`);
    a.rotation.order = b.rotation.order = 'YXZ';
    return { side, a, b };
  });
  const legs = SILK.legs.flatMap((l, i) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    // The hip turns to face the foot; the leg bends in the one plane beyond it.
    const coxa = joint(body, at(l.hip, side));
    coxa.rotation.y = side * l.out;
    const hip = joint(coxa, [0, 0, 0], `femur${s}${i}`);
    const knee = joint(hip, [0, -l.upper, 0], `shin${s}${i}`);
    const foot = joint(knee, [0, 0.3 - l.lower, 0]);
    return { coxa, hip, knee, foot, bend: 1, wide: 1.5, sole: 0.3 * U, toe: 0.3 * U, heel: 0.3 * U, rest: [side * (l.hip[0] + sin(l.out) * l.stand), l.hip[2] + cos(l.out) * l.stand] };
  }));
  const thread = new THREE.InstancedMesh(strandShape(), SPUN, STRANDS);
  thread.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  thread.frustumCulled = false;
  // It is no part of how big she is: only what hangs from her is counted.
  thread.boundingBox = new THREE.Box3(new THREE.Vector3(-0.05, 0.004, -2.6), new THREE.Vector3(0.05, 0.8, -1.9));
  thread.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2);
  thread.userData.sharedGeo = true;
  root.add(thread);
  const model = {
    root, body, mat, fire, thread, spun: new THREE.Vector3(), tris: silklingForm().tris,
    parts: {
      body, belly, jaws, palps, legs: legs.map((l) => l.hip), hips: legs.map((l) => l.coxa), shins: legs.map((l) => l.knee),
      strikers: legs.slice(0, 2).map((l) => ({ node: l.knee, kind: 'blade' })),
      // Her portrait is of her face, not of all she reaches over.
      bust: body.children.find((o) => o.isMesh),
    },
  };
  giveFeet(model, { legs, lift: 0.3, soft: 0.02, stride: 0.92, stay: [0.68, 0.58], heels: false, roll: 0, busy: AT_IT, air: NEVER });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, 0.3 * U, legs[i].rest[1] * U);
    poseFoot(model, i);
  });
  palps.forEach(({ side, a, b }) => { a.rotation.set(-0.1, side * 0.16, 0); b.rotation.set(1, -side * 0.3, 0); });
  jaws.forEach(({ side, g, fang }) => { g.rotation.set(-0.1, side * 0.06, 0); fang.rotation.set(0.5, 0, 0); });
  model.settle = (m, dt) => {
    settleFeet(m, dt);
    trail(m, { thrum: m.silk?.thrum || 0, hook: m.silk?.hook || 0, t: m.silk?.t || 0 });
  };
  const from = new THREE.Vector3(...SILK.spin).add(_v.set(...SILK.belly)).add(_v.set(...SILK.body)).multiplyScalar(U);
  drawThread(thread, from.clone(), Array.from({ length: STRANDS }, (_, i) => [0.1 * sin(i * 0.31) * min(1, i * 0.2), 0, from.z - STEP * (i + 0.4)]), STEP * 0.4, () => 0, 1);
  return model;
}

/* ------------------------------------------------------------ every frame ------------------------------------------------------------ */

/** Her pose this frame. */
export function poseSilkling(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W, fire } = m.model;
  const B = (m.silk ||= { calm: 1, wary: 0, does: 0, thrum: 0, sway: { x: 0, v: 0 }, drop: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, P: {}, lit: 1 });
  const C = carriage(m, dt, { t, look, breaths: 1.5, every: 3.1 });
  const { pace, run, a } = C;
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const s = blowTime(m);
  const hit = s != null && !calm ? WAYS[strokeOf(m, strokesOf(m.type))] : null;
  const P = hit ? poseAt(hit, s, m.blow?.wind || 0.55, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered herself for it: she comes into it by degrees.
  if (hit && (B.s == null || s < B.s - 0.2)) Object.assign(B, { whole: s < -0.3, seen: 0 });
  B.s = hit ? s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen);
  }
  const side = hit ? armOf(m) : 1;

  /* Left alone: she plucks her thread, washes a leg, or feels about; and in between she does not move at all. */
  const G = glance(m, t, 7);
  let habit = 0;
  if (calm) {
    const way = HABITS[Math.floor(G.what * 0.999 * (HABITS.length + 1))] || null;
    if (way && B.does < 0.02) B.habit = way;
    habit = way && way === B.habit ? ramp(0.03, 0.12, G.into) * (1 - ramp(0.72, 0.82, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 8);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  B.wary += ((!calm && !hit && !m.dead ? 1 - pace : 0) - B.wary) * soon(dt, 7);
  const add = (from, by) => { for (const k in from) P[k] = (P[k] || 0) + from[k] * by; };
  if (own) add(own, B.does);
  if (!hit) add(WARY, B.wary * (1 - (own ? B.does : 0)));
  // Struck, she draws her first legs in before her face.
  if (hk > 0.01) {
    for (const k in P) if (/^[SNM][wxyz]$/.test(k)) P[k] *= 1 - hk;
    add({ low: 1.6, fwd: -3, pitch: -0.12, ...pair(5, 15, 21) }, hk);
  }
  const v = (k) => P[k] || 0;
  const [pluck, wash, feel] = HABITS.map((h) => (own === h ? B.does : 0));

  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 6);
  const shiver = v('quiver') * sin(t * 57) * 0.012;
  const pitch = v('pitch') + C.pitch * 0.5 + 0.03 * run + shiver;
  const up = max(0, -pitch);
  const twist = v('twist') * side + C.yaw0 * 1.1 + (calm ? C.yaw * 0.12 : C.yaw * 0.3);
  const quick = soon(dt, hit ? 50 : 15);

  /* Her body, slung between her knees. */
  const b = p.body;
  const kick = m.flashDir && hk > 0 ? hk * 2 : 0;
  b.position.x += (-C.roll * 0.5 - b.position.x) * soon(dt, 20);
  b.position.y += ((SILK.body[1] - v('low') - 1.2 * run) * U + C.rise * 0.6 + C.breath * 0.004 - b.position.y) * soon(dt, hit ? 46 : 26);
  b.position.z += ((v('fwd') - kick) * U - b.position.z) * soon(dt, hit ? 46 : 14);
  ease(b, pitch, twist, v('roll') * side + C.roll * 0.9 + C.tilt * 0.3 * B.calm, soon(dt, hit ? 46 : 22));

  /* What comes after: it swings wide on a turn, dips as she rears and goes on when she stops. */
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.12, -0.4, 0.4) - twist * 0.7, 70, 8, dt);
  const drop = spring(B.drop, up * 0.84 - max(0, pitch) * 0.9 - v('tail') - 0.05 * run + C.rise * 1.6 - (hit ? 0 : hk * 0.2), 110, 11, dt);
  const roll = spring(B.roll, -C.roll * 1.4 - v('roll') * side * 0.8, 60, 8, dt);
  const beat = v('pump') * max(0, sin(t * 24));
  p.belly.rotation.set(drop - pluck * 0.07, sway + C.yaw0 * -2 - pluck * 0.27, roll);
  const big = 1 + C.breath * 0.012 - beat * 0.035;
  p.belly.scale.set(big, big, 1 + C.breath * 0.006 + beat * 0.03);

  /* Her jaws, and her feelers, which are never quite still. */
  const chew = wash * (0.5 + 0.5 * sin(t * 8)) * 0.4 + (calm ? 0 : 0.1 * max(0, sin(t * 5.3)));
  p.jaws.forEach(({ side: mine, g, fang }, i) => {
    const j = v('jaw') + chew * (i ? 0.7 : 1);
    ease(g, -0.1 - j * 0.62 + v('pump') * 0.2 * sin(t * 24 + i * PI), mine * (0.06 + j * 0.24), 0, quick);
    ease(fang, 0.5 - (v('fang') + chew * 0.4) * 1.05, 0, 0, quick);
  });
  p.palps.forEach(({ side: mine, a: near, b: end }, i) => {
    const turn = i * 2.1;
    const tap = max(0, sin(t * 3.4 + turn)) ** 3 * (calm ? 0.3 + 0.5 * feel : 0.16) * (1 - pluck);
    const lift = v('palp');
    ease(near, -0.1 - lift * 0.7 - tap * 0.5 + 0.03 * sin(t * 1.3 + turn) + 0.06 * pace * sin(2 * a + turn), mine * (0.16 + 0.24 * lift) - wash * mine * 0.12, 0, quick);
    ease(end, 1 - lift * 0.5 + tap * 0.5 - wash * (0.2 + 0.2 * sin(t * 8 + turn)), -mine * 0.3, 0, quick);
  });

  /* Her legs. Those she has off the floor go where she wants them; every hip turns to face its foot. */
  const o = m.obj;
  const k = o ? o.scale.y || 1 : 1;
  const yaw = o ? o.rotation.y : 0;
  b.updateMatrix();
  _inv.copy(b.matrix).invert();
  const [weave, gone] = [B.wary * (1 - hk) + feel, hit ? 0 : 1];
  B.hook = 0;
  W.legs.forEach((L, i) => {
    const row = i >> 1;
    const mine = i & 1 ? -1 : 1;
    const who = row === 0 ? (mine === side ? 'S' : 'N') : row === 1 ? 'M' : null;
    let w = who ? v(`${who}w`) : 0;
    let [x, y, z] = [L.rest.x / U, 0.3, L.rest.z / U];
    if (w > 0.001) {
      const turn = i * 2.6;
      let [ax, ay, az] = [v(`${who}x`), v(`${who}y`), v(`${who}z`)];
      if (row === 0) {
        ax += w * weave * gone * 3 * sin(t * 1.7 + turn);
        ay += w * weave * gone * (4 * sin(t * 2.3 + turn * 1.3) + 1.4 * sin(t * 5.1 + turn));
        az += w * weave * gone * 2.4 * cos(t * 1.7 + turn);
        // Drawn through her jaws, from the knee out to the end of it, and again.
        if (wash) { const run1 = (t * 0.55) % 1; ay += wash * (4 - 9 * run1); az += wash * (6 - 7 * run1); }
        ay += v('quiver') * 0.5 * sin(t * 49 + turn);
      }
      x = x * (1 - w) + ax * mine;
      y = y * (1 - w) + ay;
      z = z * (1 - w) + az;
    }
    // She swings her body out of the way, and a hind foot goes back for the thread, draws it out tight, and lets it go.
    if (i === PLUCKS && pluck > 0.004) {
      const into = clamp((G.into - 0.1) / 0.12, 0, 1);
      const off = ramp(0.29, 0.305, G.into);
      w = pluck * into * (1 - ramp(0.55, 0.65, G.into));
      const pull = ramp(0.22, 0.285, G.into) * (1 - off);
      x = lerp(x, -13 - 3 * pull - 6 * off, w);
      y = lerp(y, 8 + 7 * pull + 5 * off, w);
      z = lerp(z, -35 - pull + 3 * off, w);
      B.hook = w * ramp(0.2, 0.215, G.into) * (1 - off);
    }
    L.held = w > 0.02 ? min(1, w * 1.6) : 0;
    let [px, pz] = [x * U, z * U];
    if (L.set && o && w < 0.98) {
      const [dx, dz] = [(L.x - o.position.x) / k, (L.z - o.position.z) / k];
      px = lerp(dx * cos(yaw) - dz * sin(yaw), px, w);
      pz = lerp(dx * sin(yaw) + dz * cos(yaw), pz, w);
    }
    // On a slope the floor is not where she would have it.
    let lift = 0;
    if (w > 0.3 && o && y < 9) {
      const [wx, wz] = [m.x + (x * cos(yaw) + z * sin(yaw)) * U * k, m.z + (z * cos(yaw) - x * sin(yaw)) * U * k];
      lift = clamp((floorAt(m, wx, wz) - m.y) / k, -0.5, 0.7) * w;
    }
    const hip = p.hips[i];
    _v.set(px, y * U + lift, pz).applyMatrix4(_inv).sub(hip.position);
    hip.rotation.y = atan2(_v.x, _v.z);
    poseFoot(m.model, i, x * U - L.rest.x, y * U + lift - L.rest.y, z * U - L.rest.z);
  });

  /* The thread sounds for a while after it is plucked, and she keeps still to hear it. */
  const rings = pluck * ramp(0.29, 0.3, G.into) * exp(-max(0, G.into - 0.3) * 16);
  B.thrum = max(rings, hk * 0.5);
  B.t = t;
  B.lit += ((hit && s < 0 ? 1.5 : 1) - B.lit) * soon(dt, 9);
  fire.color.setScalar(B.lit);
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** When, in seconds: over she goes, her legs are in, the thread is tight, the two pulls on it, and she is dust. */
export const DONE = { up: 0.3, over: 0.78, curled: 1.55, taut: 1.85, pulls: [[2, 2.24, 0.8], [2.5, 2.8, 1.5]], gone: 2.55, dust: 0.6 };

/** She is thrown up and over on her back, and her legs come in over the mark on her breast; and then something takes up the thread. */
export function fallSilkling(m, dt, u, side) {
  const { root, parts: p, walk: W, fire } = m.model;
  const k = soon(dt, 22);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const up = ramp(0, 0.24, u) * (1 - ramp(0.3, 0.62, u));
  const over = ramp(0.24, DONE.over, u);
  const b = p.body;
  const still = 1 - ramp(0.9, 1.6, u);
  b.position.x += (0 - b.position.x) * k;
  b.position.z += ((-5 * over) * U - b.position.z) * k;
  b.rotation.set(-0.74 * up + 0.3 * over, 0, side * PI * over);
  // As she lands on it her body gives, and comes round again.
  const land = u > DONE.over ? exp(-(u - DONE.over) * 7) * sin((u - DONE.over) * 21) : 0;
  p.belly.scale.set(1 + land * 0.05, 1 - land * 0.1 - 0.05 * ramp(1, 2, u), 1 + land * 0.05);
  p.belly.rotation.x += (0.6 * up - 0.06 * over - p.belly.rotation.x) * k;
  p.belly.rotation.y += (side * 0.08 * over - p.belly.rotation.y) * k;
  p.belly.rotation.z += (0 - p.belly.rotation.z) * k;
  const tug = DONE.pulls.reduce((n, [from]) => n + (u > from ? exp(-(u - from) * 6) * sin(min(1, (u - from) * 9) * PI) : 0), 0);
  p.jaws.forEach(({ side: mine, g, fang }) => {
    ease(g, -0.1 - 0.6 * up, mine * (0.06 + 0.2 * still), 0, k);
    ease(fang, 0.5 - 0.9 * still, 0, 0, k);
  });
  p.palps.forEach(({ side: mine, a, b: end }, i) => {
    ease(a, 0.3 + 0.1 * sin(u * 24 + i) * still, mine * 0.1, 0, k);
    ease(end, 1.5, -mine * 0.3, 0, k);
  });
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const own = SILK.legs[i >> 1];
    L.held = 0;
    // Knees up, and the feet drawn in to the middle, each in its own time.
    const curl = ramp(0.5 + 0.06 * ((i * 5) % 8), 1.06 + 0.07 * ((i * 3) % 8), u);
    const jerk = sin(u * (17 + i) + i * 2.3) * 0.2 * still - tug * 0.16 * (1 + (i % 3) * 0.3);
    ease(p.hips[i], 0, mine * (own.out + jerk * 0.3), 0, k);
    ease(L.hip, lerp(-2.1 - 0.3 * up, -1.02 - 0.1 * ((i * 3) % 4), curl) + jerk, 0, 0, k);
    ease(L.knee, lerp(0.7 + 1.1 * sin(over * PI), 2.36 + 0.08 * ((i * 5) % 4), curl) - jerk * 0.6, 0, 0, k);
  });
  // Laid on the floor by whatever of her is lowest, once she is over; before that she goes up and round.
  b.position.y = -20 * U;
  b.updateMatrix();
  const lies = under(root, balls(m.model), 0.004) - 20 * U;
  const flies = (SILK.body[1] + 4 * up + 8 * sin(over * PI)) * U;
  b.position.y = max(lies, lerp(flies, lies, ramp(0.3, 1, over)));
  fire.color.setScalar(lerp(1.4, 0.06, ramp(0.5, 1.5, u)));
  return tug;
}
/** What of her can touch the floor: [joint, x, y, z, radius] in metres. */
const balls = (model) => (model.balls ||= [
  [model.body, 0, 2.4 * U, 6 * U, 5 * U], [model.body, 0, 0, -1 * U, 5.4 * U], ...[1, -1].map((s) => [model.body, s * 3.6 * U, 5 * U, 8 * U, 2.4 * U]),
  [model.parts.belly, 0, 4.6 * U, -14.6 * U, 10.9 * U], [model.parts.belly, 0, 4.4 * U, -18.4 * U, 9.8 * U], [model.parts.belly, 0, 4.4 * U, -10.8 * U, 9.8 * U], [model.parts.belly, 0, 2 * U, -27 * U, 5 * U],
  ...model.walk.legs.flatMap((L, i) => [[L.knee, 0, 0, 0, 1.7 * U], [L.foot, 0, 0, 0, 0.5 * U], [L.knee, 0, -SILK.legs[i >> 1].lower * 0.5 * U, 0, 1.6 * U]]),
]);

/* ------------------------------------------------------------ what the game calls (src/entities/silklingAI.js) ------------------------------------------------------------ */

export function animate(m, dt, { t, hk, lookSm }) {
  poseSilkling(m, dt, { t, hk, look: lookSm });
  return { rootY: 0, rootX: 0 };
}

export function dead(m, dt, { u, side, bs, dissolve }, { tone, dust, death }) {
  const o = m.obj;
  const g = m.game;
  const fl = m.deadFlags || m;
  o.scale.setScalar(bs);
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  const tug = fallSilkling(m, dt, u, side || 1);
  // The way the thread goes, and home by it. While there is something on her still to be found she is only tugged at.
  const B = m.silk || (m.silk = {});
  const end = m.strand?.pts[STRANDS - 1];
  if (!B.home) {
    const [dx, dz] = end ? [end[0] - m.x, end[2] - m.z] : [0, 0];
    const far = hypot(dx, dz);
    B.home = far > 1.5 ? [dx / far, dz / far] : [-sin(m.yaw), -cos(m.yaw)];
    B.turn = atan2(-B.home[0], -B.home[1]) - m.yaw;
    B.turn = atan2(sin(B.turn), cos(B.turn));
  }
  const goes = m.loot ? tug * 0.12 : DONE.pulls.reduce((n, [from, to, by]) => n + by * ramp(from, to, u), 0);
  const [x, z] = [m.x + B.home[0] * goes, m.z + B.home[1] * goes];
  o.position.set(x, goes ? floorAt(m, x, z) : m.y, z);
  o.rotation.y = m.yaw + B.turn * ramp(DONE.pulls[0][0], DONE.pulls[1][1], m.loot ? 0 : u);
  trail(m, { taut: ramp(DONE.curled, DONE.taut, u), thrum: u > DONE.taut ? exp(-(u - DONE.taut) * 5) * 0.7 : 0, t: u });
  const once = (name, when, act) => {
    if (u < when || fl[name]) return;
    fl[name] = true;
    try { act(); } catch { /* node tests stub fx */ }
  };
  once('silkFell', DONE.over, () => {
    g.fx.dust(m.x, m.y, m.z, 10, 1.8, dust);
    scatter(g, m.x, m.y + 0.4, m.z, death, 14, 3, 0.09, 0.8, 9, 3);
    tone(g, 60, 0.3, 'square', 0.12, -20);
  });
  once('silkTaut', DONE.taut, () => tone(g, 620, 0.5, 'triangle', 0.05, -40));
  DONE.pulls.forEach(([from], i) => once(`silkPull${i}`, from, () => { g.fx.dust(x, o.position.y, z, 5, 1.2, dust); tone(g, 150, 0.16, 'sawtooth', 0.05, 40); }));
  const gone = dissolve(DONE.gone, DONE.dust, death, 5);
  o.scale.setScalar(bs * (1 - min(1, gone * gone)));
}
