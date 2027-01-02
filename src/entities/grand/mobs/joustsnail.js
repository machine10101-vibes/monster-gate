import * as THREE from 'three';
import { clamp, glance, lerp, ramp, soon, spring } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents, ownPhase } from '../../monsterDice.js';
import { along } from '../fighterBody.js';
import { GLINTS, SNAIL, SNAIL_U as U, joustsnailForm } from '../joustsnailForm.js';
import { letFall } from '../letFall.js';

/**
 * How a Jousting Snail goes about it (its body is src/entities/grand/joustsnailForm.js). It has no feet to put down, so it goes by itself
 * and not as a man does: it pours along, with waves that run up the edge of it, and its shell comes after, and what it has gone over shines. Its horns look
 * where they like, the one and the other, and go in when it is hurt.
 *
 *   overhead  it gets up on the back of itself, all armour; and all of it comes down, and the lance goes before
 *   side      its neck as far round as that goes; and the lance across
 *   lunge     it makes itself short; and then it is a good deal longer
 *
 * Left alone it looks about, each horn for itself; gives somebody the salute, with its lance up and its head down; goes in, and has a look whether they are
 * gone, with the one horn first; and eats a page. Struck down it goes in for good: the shell tips over, the lance and the plate for its
 * face lie where they fall, and after a while a small white flag comes out.
 */
const { abs, cos, exp, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const V = SNAIL;
const EVERY = 7;
const ONE = new THREE.Vector3(1, 1, 1);
const CREEP = ['hind', 'tail', 'fore'];

/** A wave that goes up the edge of its foot from the back to the front: two bends of it, a quarter of the wave apart. */
const RUNS = new WeakSet();
function ripples(o, [, y0, z0]) {
  const mesh = o.children.find((c) => c.isMesh);
  const g = mesh.geometry;
  if (!RUNS.has(g)) {
    RUNS.add(g);
    const p = g.getAttribute('position');
    g.morphAttributes.position = [sin, cos].map((f) => {
      const a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i) / U, p.getY(i) / U + y0, p.getZ(i) / U + z0];
        const out = ramp(3.4, 7.6, abs(x)) * ramp(3.4, 1.6, y) * ramp(0.1, 0.7, y);
        const w = f((z / 7.5) * TAU) * out * U;
        a[i * 3] = Math.sign(x) * w * 0.55;
        a[i * 3 + 1] = w * 0.62;
      }
      return new THREE.Float32BufferAttribute(a, 3);
    });
    g.morphTargetsRelative = true;
  }
  mesh.updateMorphTargets();
  return mesh;
}

export function buildJoustsnail() {
  const form = joustsnailForm();
  const { mat, joint } = hangForm(form, U);
  const from = (a, b = [0, 0, 0]) => a.map((v, i) => v - b[i]);
  const root = new THREE.Group();
  const frame = joint(root, [0, 0, 0]);
  const hind = joint(frame, V.hind, 'hind');
  const tail = joint(hind, from(V.tail, V.hind), 'tail');
  const fore = joint(frame, V.fore, 'fore');
  const neck = joint(fore, from(V.neck, V.fore), 'neck');
  const head = joint(neck, from(V.head, V.neck), 'head');
  const plate = joint(head, [0, 0, 0], 'chanfron');
  const plume = joint(plate, from(V.plume, V.head), 'plume');
  const horns = [1, -1].map((side) => { const k = side > 0 ? 'L' : 'R'; const [x, y, z] = from(V.horn, V.head); const a = joint(head, [x * side, y, z], `hornA${k}`); return { side, a, b: joint(a, V.tip, `hornB${k}`) }; });
  const lance = joint(head, from(V.lance, V.head), 'lance');
  const shell = joint(frame, V.shell, 'shell');
  const leaf = joint(root, [0, 1, 0], 'leaf');
  const flag = joint(root, [0, 1, 0], 'flag');
  leaf.visible = flag.visible = false;
  const parts = { body: frame, hip: frame, hind, tail, fore, neck, head, plate, plume, horns, lance, hand: lance, sword: lance, shell, leaf, flag, bust: plate, bustYaw: 0.55, bustRoom: 1.15, strikers: [{ node: lance, kind: 'blade' }] };
  const model = { root, body: frame, mat, parts, tris: form.tris, kind: JOUSTSNAIL_KIND, edge: [7 * U, V.point * U] };
  model.runs = CREEP.map((k) => ripples(parts[k], { hind: V.hind, tail: V.tail, fore: V.fore }[k]));
  lay(model, REST, {});
  return model;
}

/* ------------------------------------------------------------ what it does with itself ------------------------------------------------------------ */

/*
 * slide (ahead), rear (the front of it up, about its middle), bend (its neck forward and down), nod, yaw (all the front of it to its left), look (its head), roll;
 * long: how much longer or shorter it is; tuck: how far it has gone in, 0 to 1; horn: how far its horns are out, hl and hr more of the one or the other; prick (ahead) and wide for both of
 * them; tip and sway and drop of the shell (ahead, to its left, down); lx (the point up), ly (the point to its left) and lz (out ahead) of the lance; tail (to its left).
 */
const REST = Object.fromEntries(['slide', 'rear', 'bend', 'nod', 'yaw', 'look', 'roll', 'long', 'tuck', 'horn', 'hl', 'hr', 'prick', 'wide', 'tip', 'sway', 'drop', 'lx', 'ly', 'lz', 'tail', 'bite', 'leaf'].map((k) => [k, 0]));
REST.horn = 1;
const UP = { bend: 0.1, nod: -0.06, prick: 0.16, lx: -0.06 };
const IN = { tuck: 1, horn: 0, drop: 1, tip: -0.3 };

const OVERHEAD = [
  [-0.55, {}],
  [-0.36, { long: -0.14, slide: -0.06, bend: 0.3, nod: 0.1, horn: 0.8, tip: 0.1, lx: 0.1 }, 'out'],
  [-0.1, { rear: 0.95, long: 0.04, slide: -0.06, bend: 0.3, nod: 0.02, horn: 1.15, prick: -0.1, wide: 0.3, tip: -0.5, lx: 0.5 }, 'out'],
  [-0.05, { rear: 1, long: 0.05, slide: -0.06, bend: 0.28, nod: 0, horn: 1.15, prick: -0.1, wide: 0.34, tip: -0.54, lx: 0.56 }],
  [0, { rear: 0, long: 0.16, slide: 0.16, bend: 0.56, nod: 0.02, horn: 0.5, prick: 0.5, tip: 0.24, lx: -0.1, lz: 0.1 }, 'in'],
  [0.12, { rear: 0, long: 0.1, slide: 0.16, bend: 0.62, nod: 0.04, horn: 0.55, prick: 0.3, tip: 0.3, lx: -0.12, lz: 0.1 }, 'out'],
  [0.34, { long: 0.04, slide: 0.1, bend: 0.44, nod: 0, horn: 0.8, tip: 0.04 }],
  [0.8, {}],
];
const SIDE = [
  [-0.55, {}],
  [-0.12, { yaw: 0.72, look: 0.5, roll: -0.12, bend: 0.16, long: -0.06, horn: 1, prick: 0.1, sway: -0.16, tail: 0.5, lx: -0.04 }, 'out'],
  [-0.05, { yaw: 0.78, look: 0.55, roll: -0.14, bend: 0.18, long: -0.06, horn: 1, sway: -0.18, tail: 0.5 }],
  [0, { yaw: -0.05, look: 0.02, roll: 0.02, bend: 0.3, long: 0.12, horn: 0.9, sway: 0.06, tail: -0.1, lz: 0.06 }, 'in'],
  [0.1, { yaw: -0.76, look: -0.42, roll: 0.14, bend: 0.24, long: 0.08, horn: 0.9, sway: 0.24, tail: -0.5, lz: 0.06 }, 'out'],
  [0.3, { yaw: -0.66, look: -0.3, roll: 0.1, bend: 0.2, long: 0.02, sway: 0.1, tail: -0.3 }],
  [0.8, {}],
];
const LUNGE = [
  [-0.55, {}],
  [-0.14, { long: -0.3, slide: -0.16, bend: -0.2, nod: 0.18, horn: 0.5, prick: -0.3, tip: 0.14, lz: -0.22, lx: 0.02 }, 'out'],
  [-0.06, { long: -0.34, slide: -0.18, bend: -0.24, nod: 0.2, horn: 0.45, prick: -0.3, tip: 0.18, lz: -0.24, lx: 0.02 }],
  [0, { long: 0.22, slide: 0.1, bend: 0.46, nod: -0.3, horn: 0.7, prick: 0.7, tip: -0.2, lz: 0.06 }, 'in'],
  [0.14, { long: 0.21, slide: 0.1, bend: 0.44, nod: -0.28, horn: 0.9, prick: 0.5, tip: -0.12, lz: 0.05 }, 'out'],
  [0.38, { long: 0.1, slide: 0.08, bend: 0.3, nod: -0.16, prick: 0.2, tip: 0.05 }],
  [0.8, {}],
];
const BLOWS = { overhead: OVERHEAD, side: SIDE, lunge: LUNGE };

/* Its habits, by seconds into them. */
const LOOKS = [
  [0, {}], [0.7, { look: 0.3, hl: 0.15, hr: -0.2 }], [1.3, { look: 0.34, yaw: 0.14, hr: -0.5, wide: 0.1 }], [2.2, { look: -0.3, yaw: -0.1, hl: -0.45, hr: 0.16 }], [3.1, { look: -0.34, yaw: -0.16, hl: -0.1, hr: 0.16, wide: 0.5 }],
  // And then the one looks at the other, and that looks back.
  [4, { wide: -0.55, nod: 0.1 }], [4.9, { wide: -0.6, nod: 0.12 }], [5.2, { wide: 0.3, horn: 0.6 }, 'out'], [5.9, {}],
];
const SALUTES = [
  [0, {}], [0.8, { rear: 0.2, bend: -0.24, nod: 0.06, lx: 1.1, lz: -0.1, horn: 1.1, tip: -0.06 }, 'out'], [1.5, { rear: 0.24, bend: -0.28, nod: 0.04, lx: 1.34, lz: -0.14, horn: 1.1, tip: -0.08 }],
  [2.6, { rear: 0.22, bend: -0.28, nod: 0.04, lx: 1.34, lz: -0.14, horn: 1.1, tip: -0.08 }], [3.4, { rear: 0, bend: 0.3, nod: 0.42, lx: 1, lz: -0.14, prick: 0.3, horn: 0.9 }], [4.1, { rear: 0, bend: 0.32, nod: 0.44, lx: 1, lz: -0.14, prick: 0.3, horn: 0.9 }], [5, { lx: 0.3, bend: 0 }], [5.7, {}],
];
const HIDES = [
  [0, {}], [0.3, { horn: 0.2, long: -0.1, bend: 0.2 }, 'out'], [0.9, IN, 'in'], [2.3, IN], [2.8, { ...IN, hl: 0.9, prick: 0.5 }, 'out'], [3.3, { ...IN, hl: 0.9, prick: 0.5, wide: 0.5 }], [3.9, { ...IN, hl: 0.9, hr: 0.8, prick: 0.5, wide: -0.1 }], [4.5, { ...IN, hl: 0.9, hr: 0.9, prick: 0.5, wide: 0.2 }],
  [5.5, { tuck: 0.3, horn: 0.9, drop: 0.2, bend: 0.1 }], [6.2, {}],
];
const nibble = { bend: 0.72, nod: 0.3, long: 0.1, horn: 0.8, prick: -0.5, lx: 0.52, tip: 0.05, leaf: 1 };
const EATS = [
  [0, {}], [0.3, { leaf: 1 }], [0.9, { leaf: 1, look: 0.2, hr: -0.2 }], [1.6, nibble], [2, { ...nibble, bite: 0.1 }], [4.9, { ...nibble, bite: 1 }], [5.4, { bend: 0.1, lx: 0.1, bite: 1, horn: 1.1, leaf: 1 }], [6, { bite: 1 }],
];
const HABITS = [LOOKS, SALUTES, HIDES, EATS];
const STAGGERS = { tuck: 0.34, horn: 0.06, rear: 0.12, bend: -0.34, nod: 0.3, roll: 0.12, tip: -0.2, sway: 0.16, lx: 0.3, ly: 0.2, slide: -0.14, drop: 0.14 };

/** Its joints, for the pose `P`. What is `soft` comes after of its own accord: horns, plume and shell. */
function lay({ parts: p }, P, { hx = 0, hz = 0, px = 0, pz = 0, sx = 0, sz = 0, turn = 0, breath = 0 }) {
  const t = clamp(P.tuck, 0, 1);
  const k = lerp(1, 0.3, t);
  const long = 1 + P.long;
  p.hind.position.set(0, 0, V.hind[2] * U);
  p.hind.scale.set(lerp(1, 0.9, t), lerp(1, 0.34, t), lerp(1 + P.long * 0.3, 0.62, t));
  p.hind.rotation.set(0, -0.05 * P.yaw, 0);
  p.tail.rotation.set(0, P.tail * 0.5 - turn * 0.5, 0);
  p.tail.scale.set(1, 1, lerp(1 + P.long * 0.6, 0.3, t));
  const [fx, fy, fz] = V.fore;
  p.fore.position.set(fx, (lerp(fy, 3.4, t) + 2.8 * max(0, P.rear)) * U, (lerp(fz, -5.4, t) + P.long * 4) * U);
  p.fore.rotation.set(-P.rear * 0.95, P.yaw * 0.55 + turn * 0.4, P.roll * 0.4, 'YXZ');
  p.fore.scale.set(k, k, k * lerp(long, 1, t));
  p.neck.rotation.set(P.bend * 0.9 - t * 0.5, P.yaw * 0.45 + turn * 0.3, P.roll * 0.6, 'YXZ');
  p.neck.position.y = (V.neck[1] - V.fore[1]) * U * (1 + 0.012 * breath);
  p.neck.scale.set(1, 1 + P.long * 0.5 * (1 - t), 1);
  // Its head is as big as it ever was, however much of the rest of it there is.
  p.head.scale.set(1 / k, 1 / k / (1 + P.long * 0.5 * (1 - t)), 1 / (k * lerp(long, 1, t)));
  p.head.rotation.set(P.nod - P.bend * 0.55 + P.rear * 0.5 * 0.95 + t * 0.5, P.look, P.roll * 0.3, 'YXZ');
  for (const { side, a, b } of p.horns) {
    const out = clamp(P.horn + (side > 0 ? P.hl : P.hr), 0.02, 1.2);
    a.scale.set(lerp(0.8, 1, min(1, out)), max(0.04, out), lerp(0.8, 1, min(1, out)));
    b.scale.set(1, lerp(0.5, 1, min(1, out)) / max(0.04, out) * min(1, out * 2 + 0.1), 1);
    a.rotation.set(0.2 + P.prick + hx, 0, -side * (0.26 + P.wide * 0.5) + hz);
    b.rotation.set(-0.1 + P.prick * 0.2 + hx * 1.3, side * P.wide * 1.1, side * 0.1 - side * P.wide * 0.3 + hz * 1.3);
  }
  // It shuts the door after it, and its feathers lie down.
  p.plate.position.set(0, 0, 2.6 * t * U);
  p.plume.scale.set(lerp(1, 0.6, t), lerp(1, 0.06, t), lerp(1, 0.6, t));
  p.plume.rotation.set(-0.06 + px, 0, pz);
  const [lx, ly, lz] = V.lance.map((v, i) => v - V.head[i]);
  p.lance.position.set(lx * U, ly * U, (lz + P.lz * 20) * U);
  p.lance.rotation.set(PI / 2 - 0.03 - P.lx, P.ly - 0.05, 0, 'YXZ');
  p.shell.position.set(V.shell[0], lerp(V.shell[1], 1.3, clamp(P.drop, 0, 1)) * U * (1 + 0.006 * breath), (V.shell[2] + P.long * 1.5 - 2.6 * max(0, P.rear)) * U);
  p.shell.rotation.set(P.tip * 0.6 + sx, P.yaw * 0.12, -P.sway + sz, 'YXZ');
  // (Nothing is seen of what has gone all the way in.)
  p.fore.children[0].visible = p.neck.children[0].visible = p.head.children[0].visible = p.hind.children[0].visible = t < 0.94;
  p.tail.visible = t < 0.86;
}

/** How the ground lies under it: it is laid along that from the front of it to the back. */
function ground(m, dt) {
  const w = m.game?.world;
  const s = m.baseScale || 1;
  const [f, b] = [12, -18].map((z) => { const d = z * U * s; const y = Number(w?.heightAt?.(m.x + sin(m.yaw) * d, m.z + cos(m.yaw) * d)); return Number.isFinite(y) && abs(y - m.y) < 1.4 ? y - m.y : 0; });
  const G = (m.lies ||= { x: 0, y: 0 });
  const k = soon(dt, 9);
  G.x += (clamp(-Math.atan2(f - b, 30 * U * s), -0.5, 0.5) - G.x) * k;
  G.y += (((f * 18 + b * 12) / 30) / s - G.y) * k;
  return G;
}

/** All of it, this frame: what `poseMan` (src/entities/man.js) gives one that stands on two feet. */
function goes(m, dt, { t, hk = 0, look = 0, s = null, wind = 0.55, blow = null }) {
  const { parts: p, runs } = m.model;
  const st = m.state || 'idle';
  const M = (m.creeps ||= { pace: 0, up: 0, at: 0, P: { ...REST }, turn: 0, springs: [0, 1, 2, 3, 4, 5].map(() => ({ x: 0, v: 0 })), was: { yaw: 0, rear: 0, bend: 0 } });
  const calmly = /^(idle|wander)$/.test(st);
  const speed = min(6, Math.hypot(m.avx || 0, m.avz || 0));
  M.pace += (ramp(0.1, 1.6, speed) - M.pace) * soon(dt, 6);
  M.up += ((calmly ? 0 : 1) - M.up) * soon(dt, 4);
  M.at += dt * (0.34 + speed * 0.55);
  const rate = m.yawRate || 0;
  M.turn += (clamp(rate * 0.34, -0.6, 0.6) - M.turn) * soon(dt, 6);
  const still = (1 - M.pace) * (1 - ramp(0.2, 0.8, abs(rate)));
  const keys = s != null && BLOWS[blow];
  const hot = !!keys && s < 0.8;
  const G = glance(m, t, EVERY);
  const n = calmly && !hot ? floor(G.what * 0.999 * (HABITS.length + 1)) : -1;
  const own = HABITS[n] ? ramp(0.6, 1, still) : 0;
  const P = st === 'stagger' ? { ...REST, ...STAGGERS, sway: 0.16 * cos(t * 11), look: 0.2 * sin(t * 9) } : hot ? along(keys, REST, s, wind, 0.55) : own ? along(HABITS[n], REST, G.into * EVERY, 1, 1) : REST;
  m.habit = own > 0.5 ? n : null;
  const on = hot || st === 'stagger' ? 0 : 1;
  // It goes in waves, the whole of it, and its shell is a little behind them.
  const a = M.at * 4.2;
  const [go, turnIn] = [M.pace * on, on * (1 - own)];
  const T = { ...P };
  for (const k in UP) T[k] += UP[k] * M.up * on;
  T.long += 0.07 * go * sin(a);
  T.bend += 0.06 * go * sin(a + 0.8) + 0.02 * sin(t * 0.9);
  T.nod -= 0.05 * go * sin(a + 0.8) + 0.015 * sin(t * 0.9);
  T.tip += 0.1 * go * sin(a - 0.9);
  T.sway += 0.09 * go * sin(a * 0.5);
  T.tail += 0.2 * go * sin(a * 0.5 - 0.6) + 0.1 * (1 - go) * on * sin(t * 0.7);
  T.look += turnIn * (calmly ? 0.16 * sin(t * 0.43 + ownPhase(m) * 6) + look * 0.4 : clamp(look, -0.5, 0.5) * 0.8);
  T.hl += turnIn * 0.12 * sin(t * 1.3);
  T.hr += turnIn * 0.12 * sin(t * 1.7 + 1);
  T.wide += turnIn * 0.16 * sin(t * 0.8 + 2);
  // Touched, it has them in before it has thought about it.
  T.horn = T.horn * (1 - 0.85 * hk);
  T.hl *= 1 - hk;
  T.hr *= 1 - hk;
  T.long -= 0.12 * hk;
  T.tip -= 0.14 * hk;
  const Q = M.P;
  const k = soon(dt, hot ? 52 : st === 'stagger' ? 16 : 11);
  const fast = soon(dt, hk > 0.05 ? 34 : hot ? 52 : 9);
  for (const c in REST) Q[c] += (T[c] - Q[c]) * (/^h(orn|l|r)$/.test(c) ? fast : k);
  Q.bite = T.bite;
  Q.leaf = T.leaf;
  // What hangs, and comes after.
  const d = max(dt, 1e-3);
  const vy = clamp((Q.yaw - M.was.yaw) / d + rate * 0.5, -6, 6);
  const vx = clamp((Q.rear * 0.9 - Q.bend * 0.5 - M.was.rear) / d, -8, 8);
  Object.assign(M.was, { yaw: Q.yaw, rear: Q.rear * 0.9 - Q.bend * 0.5 });
  const [A, B, C, D, E, F] = M.springs;
  lay(m.model, Q, {
    hx: clamp(spring(A, vx * 0.06, 90, 7, dt), -0.5, 0.5), hz: clamp(spring(B, vy * 0.06, 90, 7, dt), -0.5, 0.5), px: clamp(spring(C, vx * 0.05 - 0.1 * go, 60, 6, dt), -0.5, 0.4) + 0.03 * sin(t * 2.1), pz: clamp(spring(D, vy * 0.06, 60, 6, dt), -0.5, 0.5),
    sx: clamp(spring(E, vx * 0.018, 70, 9, dt), -0.16, 0.16), sz: clamp(spring(F, vy * 0.03, 70, 9, dt), -0.24, 0.24), turn: M.turn, breath: sin(t * 1.9),
  });
  const L = ground(m, dt);
  p.body.position.set(0, L.y, Q.slide);
  p.body.rotation.set(L.x, 0, 0);
  waves(runs, -M.at * 1.05 + t * 0.08, lerp(0.55, 1, M.pace) * (1 - Q.tuck));
  // The page that it is having.
  const has = Q.leaf * (1 - ramp(0.1, 1, Q.bite));
  p.leaf.visible = has > 0.03;
  if (p.leaf.visible) { p.leaf.position.set(0.02, 0.01, (26.5 - 3.4 * (1 - has)) * U); p.leaf.rotation.y = 0.3; p.leaf.scale.set(ramp(0, 0.3, Q.leaf), 1, max(0.05, has)); if (Q.bite > 0.1 && Q.bite < 0.98) p.head.rotation.x += 0.05 * sin(t * 15); }
  shines(m, t);
  return m.creeps;
}
function waves(runs, turns, amp) {
  const a = turns * TAU;
  for (const r of runs) { r.morphTargetInfluences[0] = cos(a) * amp; r.morphTargetInfluences[1] = sin(a) * amp; }
}
/** What it has gone over is wet, and the light is on it. */
function shines(m, t) {
  const on = (m.creeps?.pace || 0) > 0.3;
  const s = m.baseScale || 1;
  for (const { R } of monsterEvents(m, 'shine', 9, on, t)) {
    const [x, z] = [(R() - 0.5) * 9 * U * s, (-16 - R() * 10) * U * s];
    m.game?.fx?.emit?.(m.x + cos(m.yaw) * x + sin(m.yaw) * z, m.y + 0.05, m.z - sin(m.yaw) * x + cos(m.yaw) * z, 0, 0.02, 0, GLINTS[(R() * 3) | 0], 0.07 + R() * 0.05, 1.1 + R() * 0.8, 0);
  }
}

/* ------------------------------------------------------------ how it ends ------------------------------------------------------------ */

/** `u` seconds after it was struck down, to `side`. */
export function goesIn(m, dt, u, side) {
  const { parts: p, runs } = m.model;
  const M = (m.ends ||= { from: { ...(m.creeps?.P || REST) }, lies: { ...(m.lies || { x: 0, y: 0 }) } });
  const P = {};
  // It gets up once more, as if it would; and then it has thought better of it.
  const [up, inn] = [ramp(0, 0.2, u) * (1 - ramp(0.24, 0.5, u)), ramp(0.24, 0.62, u)];
  for (const k in REST) P[k] = lerp(lerp(M.from[k], REST[k], ramp(0, 0.16, u)), IN[k] ?? REST[k], inn);
  P.rear += 0.4 * up;
  P.bend += 0.1 * up;
  P.look += 0.3 * side * up;
  P.horn *= 1 - ramp(0.05, 0.2, u);
  P.tip = lerp(P.tip, 0, ramp(0.6, 0.9, u));
  lay(m.model, P, {});
  waves(runs, 0, 0.4 * (1 - inn));
  p.leaf.visible = false;
  p.body.position.set(0, M.lies.y, lerp(m.creeps?.P.slide || 0, 0, inn));
  p.body.rotation.set(M.lies.x, 0, 0);
  for (const o of [p.hind, p.fore]) o.visible = u < 0.66;
  // The shell goes over on its side, its arms up, and rocks there.
  const T = max(0, u - 0.6);
  const over = T < 0.5 ? (T / 0.5) ** 2 : 1 + 0.07 * exp(-(T - 0.5) * 3.4) * sin((T - 0.5) * 13);
  const tips = 1.24 * over;
  p.shell.rotation.z += tips;
  p.shell.position.y = lerp(p.shell.position.y, (Math.hypot(8 * sin(tips), 11 * cos(tips)) - 11 * cos(tips) + 0.3) * U, ramp(0.6, 0.7, u));
  p.shell.position.x -= 5 * U * min(1, over);
  p.plume.scale.lerp(ONE, ramp(0.5, 0.9, u));
  letFall(m, 'lance', p.lance, u, { from: 0.4, long: 0.44, to: [0.62, 0.17, 0.7], turn: [PI / 2, 0.5 + 0.2 * side, 0], over: 0.24, rock: 0.05 });
  letFall(m, 'plate', p.plate, u, { from: 0.46, long: 0.5, to: [-0.1, 0.1, 1.05], turn: [-0.5, side * 0.4, 0], over: 0.3, rock: 0.2 });
  // And a while after that.
  const f = ramp(1.5, 1.86, u);
  p.flag.visible = f > 0.01;
  p.flag.position.set((-6 + 9 * f) * U, 8 * U + M.lies.y, 3.4 * U);
  p.flag.scale.setScalar(lerp(0.3, 1, f));
  p.flag.rotation.set(0.24, 0, -0.24 + 0.26 * sin((u - 1.8) * 9) * ramp(1.8, 2, u) * (1 - ramp(2.9, 3.2, u)));
  return { all: [{ free: true, o: p.lance }, { free: true, o: p.plate }, { free: true, o: p.shell }, { free: f > 0.01, o: p.flag }] };
}

export const JOUSTSNAIL_KIND = {
  plain: ['overhead', 'side', 'lunge'], blows: BLOWS, habits: HABITS, beat: { every: EVERY }, goes,
  apart: goesIn, souls: GLINTS, glow: 0xdce8f0, bits: [0xa6743c, 0xb4a47c, 0xa23020, 0x707688], dust: 0xb8a888, falls: [2, 2, 1.1], gone: 3.2,
};
