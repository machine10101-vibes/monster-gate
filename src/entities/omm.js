import * as THREE from 'three';
import { EGG, OMM, ommForm, shardAt } from './ommForm.js';
import { hangForm } from './formRig.js';
import { after, bendy, ripple, rippling } from './adrift.js';
import { clamp, ease, glance, lerp, poseAt, ramp, smooth, soon } from './beastMoves.js';
import { monsterDice, monsterEvents } from './monsterDice.js';

/**
 * Omm, the Unhatched: how its pieces (src/entities/ommForm.js) hang together, and how it goes. It has no bones. It is a line, out of the egg
 * and along the floor and up to its head, and the rolls of it are strung on that: longer, they are thinner; and whatever goes down it, or
 * comes up, is seen going. It gets along as grubs do: the front of it goes, and then the egg is hauled after. Its blows are the shared
 * area boss's (src/entities/areaBossAI.js), told here as poses in time:
 *
 *   bellyflop   up on end, as high as it will go; and down
 *   acidbelch   something comes up the whole length of it, and out, three ways
 *   rollover    in, and the lid on; and the egg comes round broadside, back a little, and over whoever is there
 *   spitpools   six times it swallows; and six pools, all round
 *   quiver      it holds its breath, and draws itself together; and shakes until the floor does
 *
 * Badly enough hurt, it begins to hatch: what is loose of the shell lifts, there is light under it, and two wet wings. Left alone it chews its
 * bucket, or blows a bubble, or goes in and rocks itself, or has heard something and holds up its head, though it cannot see. Struck down it
 * cries once and goes back in, and the lid goes on; the light in there beats twice more. The bucket is left outside.
 */
const U = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, max, min, PI, abs, floor, hypot, atan2, sqrt, asin } = Math;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const X = new THREE.Vector3(1, 0, 0);

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

export const DROPS = 72;
const N = OMM.rolls.length;
const many = (root, geo, mat, n) => {
  const o = new THREE.InstancedMesh(geo, mat, n);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.frustumCulled = false;
  o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
  // (They are no part of how big it is.)
  o.boundingBox = new THREE.Box3(new THREE.Vector3(-0.2, 0.6, -0.2), new THREE.Vector3(0.2, 0.8, 0.2));
  o.userData.sharedGeo = true;
  root.add(o);
  return o;
};

/** How far down the end of the ribbon a point is, 0 at the bow to 1; and the ways it gives: pressed to the egg, and in a ripple. */
const down = (x, y) => clamp((abs(x) * 0.4 - y) / 40, 0, 1);
const pressed = (x, y, z, out) => { const [a, b] = [x, y + OMM.bow[1]]; const r = hypot(a, b) || 1; const k = min(0, EGG.r + 0.7 - r) / r; out[0] = a * k; out[1] = b * k; };
const RIBBON = [
  pressed,
  ...rippling((x, y, z, out) => { const t = down(x, y); out[2] = t * t * 3.4; out[0] = Math.sign(x) * t * t * 1.4; return t * 8; }),
];
/** How its mouth gives: 1 as wide as it goes, and under 0 drawn in to nothing. */
const [, MY] = OMM.mouth;
const LIPS = [(x, y, z, out) => {
  const r = hypot(x, y - MY) || 1e-3;
  const f = (r < 5.6 ? (r / 5.6) * 0.5 + 0.5 : Math.exp(-(((r - 5.6) / 3.2) ** 2))) * ramp(2, 8, z);
  out[0] = (x / r) * 2.9 * f;
  out[1] = ((y - MY) / r) * 2.9 * f;
  out[2] = (r > 3.6 ? 1.1 : 0) * f;
}];

export function buildOmm() {
  const form = ommForm();
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const film = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.5, depthWrite: false });
  const { mat, joint } = hangForm(form, U, undefined, fire);
  /** A light of its own, for what is under `g`. */
  const lit = (g, own = fire.clone()) => { g.traverse((o) => { if (o.isMesh && o.material === fire) o.material = own; }); return own; };
  const root = new THREE.Group();
  const order = (g) => { g.rotation.order = 'YXZ'; return g; };
  const egg = order(joint(root, OMM.egg, 'egg'));
  const yolk = lit(egg);
  // The shell has a light of its own behind it, at the end.
  const shell = mat.clone();
  const shelled = (g) => { g.traverse((o) => { if (o.isMesh && o.material === mat) o.material = shell; }); return g; };
  shelled(egg);
  const shards = OMM.shards.map((_, i) => { const at = shardAt(i); const g = shelled(joint(egg, at, `shard${i}`)); g.userData = { at, out: new THREE.Vector3(at[0], at[1], 0).normalize() }; return g; });
  const bow = joint(egg, OMM.bow, 'bow');
  const tied = bendy(bow.children[0], U, [pressed]);
  const tails = [1, -1].map((side) => {
    const g = joint(egg, OMM.bow, side > 0 ? 'tailL' : 'tailR');
    let cloth = null;
    g.traverse((o) => { if (o.isMesh) cloth = bendy(o, U, RIBBON); });
    return { g, side, cloth };
  });
  const buds = [1, -1].map((side) => order(joint(egg, [OMM.buds[0] * side, OMM.buds[1], OMM.buds[2]], side > 0 ? 'budL' : 'budR')));
  const cap = shelled(joint(root, [0, 17, 0], 'cap'));
  const rolls = OMM.rolls.map((r, i) => {
    const thin = r < 11.5 ? 1 : 0;
    const g = joint(root, [0, r, -14 + i * 5.4], `roll${thin}`);
    return { g, r, fit: r / OMM.cut[thin], spot: lit(g), at: new THREE.Vector3(), big: 1 };
  });
  const head = order(joint(root, OMM.head, 'head'));
  const maw = lit(head);
  let lips = null;
  head.traverse((o) => { if (o.isMesh && o.material === mat) lips = bendy(o, U, LIPS); });
  const arms = [6, 5, 4].flatMap((on, n) => [1, -1].map((side) => ({ g: order(joint(root, [side * 7, 6, 20 - n * 6], side > 0 ? 'armL' : 'armR')), on, n, side })));
  const bucket = order(joint(root, [0, 0, 30], 'bucket'));
  const drool = joint(head, [0.8, MY - 6.4, 10.6], 'drool');
  const bubble = joint(root, [0, 8, 34], 'bubble');
  lit(bubble, film);
  const drops = many(root, form.geos.drop.glow, fire, DROPS);
  const slicks = many(root, form.geos.slick.glow, fire, 3);
  const pools = many(root, form.geos.pool.glow, fire, 6);
  const wave = joint(root, [0, 1, 0], 'wave');
  for (const o of [bubble, drops, slicks, pools, wave, ...buds]) o.visible = false;
  const model = {
    root, body: egg, head, mat, fire, tris: form.tris,
    parts: {
      body: egg, egg, yolk, shell, shards, bow, tied, tails, buds, cap, rolls, head, maw, lips, arms, bucket, drool, bubble, film, drops, slicks, pools, wave,
      strikers: [{ node: head, kind: 'jaw' }],
      bust: head,
    },
  };
  // As it rests, for whoever only wants to see what it looks like.
  strung(model, { ...REST }, {});
  bucket.updateMatrix();
  arms.forEach((a) => a.n === 0 && grips(a, bucket, 1));
  dribbles(model.parts, REST, 0, true, false, 0);
  return model;
}

/* ------------------------------------------------------------ the line that it is ------------------------------------------------------------ */

/** The middle of its head as it rests, and how high the neck is; and nothing being the matter with the rest of it. */
const REST = {
  all: 0, hop: 0, bend: 0, broad: 0, over: 0, tip: 0, up: 0, fwd: 0, side: 0, nod: 0, turn: 0, lean: 0, shut: 0, puff: 0, flat: 0, hump: 0,
  open: 0, jell: 0, wob: 0, gulp: 0, sick: 0, lift: 0, cap: 0,
};
const LINE = 28;
const pts = Array.from({ length: LINE + 1 }, () => new THREE.Vector3());
const far = new Float32Array(LINE + 1);
const ctrl = Array.from({ length: 5 }, () => new THREE.Vector3());
/** How high the middle of the egg is, resting on the floor with its narrow end tipped `p` down. */
const eggUp = (p, lid) => (p < 0 ? hypot(EGG.r * cos(p), EGG.back * sin(p)) : max(hypot(EGG.r * cos(p), (lid ? EGG.fore : 0) * sin(p)), hypot(EGG.r * cos(p), 0), lid ? 0 : 14.6 * cos(p) + EGG.broken * sin(p)));

/** (The ribbon goes under it.) */
const CLEAR = 0.5;

/** Puts the whole of it as `S` says (see REST), in the units it is carved in. `on.low` is where the floor is. */
function strung(model, S, on) {
  const { parts: p } = model;
  const low = on.low || 0;
  const shut = clamp(S.shut, 0, 1);
  const lid = ramp(0.66, 1, shut);
  /* The egg. It is behind him, whichever way he has just turned. */
  const z = OMM.egg[2] + S.all;
  const e = p.egg;
  e.position.set((sin(S.bend) * z) * U, (low + CLEAR + 0.6 * v01(S.broad) + eggUp(S.tip, lid > 0.9) + S.hop) * U, cos(S.bend) * z * U);
  e.rotation.set(S.tip, S.bend + S.broad, S.over);
  e.updateMatrix();
  const inEgg = (x, y, zz, out) => out.set(x, y, zz).multiplyScalar(U).applyMatrix4(e.matrix).divideScalar(U);

  /* The line: out of the egg, down to the floor, along it, and up to his neck. */
  const [a, b, c, d, h] = ctrl;
  inEgg(0, -1.6, 7, a);
  inEgg(0, -1.8, 13, b);
  h.set(OMM.head[0] + S.side, low + OMM.head[1] + S.up, OMM.head[2] + S.fwd);
  const up = max(0, h.y - low - 12.4);
  const lie = low + 12;
  c.set(lerp(b.x, h.x, 0.3), lerp(lie, max(lie, b.y), 0.25) + up * 0.16 + S.hump, lerp(b.z, h.z, 0.36) + up * 0.06);
  d.set(lerp(b.x, h.x, 0.7), lie - 0.4 + up * 0.52 + S.hump * 0.8, lerp(b.z, h.z, 0.72) + up * 0.1);
  const row = [a, b, c, d, h];
  for (let i = 0; i <= LINE; i++) {
    const f = (i / LINE) * 4;
    const k = min(3, floor(f));
    const t = f - k;
    const [q0, q1, q2, q3] = [row[max(0, k - 1)], row[k], row[k + 1], row[min(4, k + 2)]];
    for (const ax of ['x', 'y', 'z']) pts[i][ax] = 0.5 * (2 * q1[ax] + (q2[ax] - q0[ax]) * t + (2 * q0[ax] - 5 * q1[ax] + 4 * q2[ax] - q3[ax]) * t * t + (3 * q1[ax] - q0[ax] - 3 * q2[ax] + q3[ax]) * t * t * t);
    far[i] = i ? far[i - 1] + pts[i].distanceTo(pts[i - 1]) : 0;
  }
  const whole = far[LINE];
  /** The point `s` along it, and which way it goes there; behind its beginning it goes straight on, into the egg. */
  const along = (s, out, way) => {
    let i = 0;
    while (i < LINE - 1 && far[i + 1] < s) i++;
    const t = (s - far[i]) / (far[i + 1] - far[i] || 1);
    out.lerpVectors(pts[i], pts[i + 1], t);
    way.subVectors(pts[i + 1], pts[i]).normalize();
  };

  /* The rolls of it. */
  const gap = whole / (N + 0.5);
  const long = clamp(gap / 5.6, 0.7, 2.1);
  const thin = clamp(1 / sqrt(long), 0.76, 1.12);
  p.rolls.forEach((o, i) => {
    // (Drawn in, they are close together, and all of them in the egg.)
    along(lerp((i + 0.35) * gap, -14 + i * 2.7, shut), o.at, _w);
    o.g.visible = shut < 0.995;
    const t = i / (N - 1);
    const fat = Math.exp(-(((t - S.gulp) / 0.16) ** 2)) * (S.gulp > 0 ? 1 : 0);
    const wob = S.jell * sin(S.wob - i * 1.15);
    const r = o.fit * thin * (1 - 0.1 * shut) * (1 + S.puff + 0.2 * fat * S.sick + 0.1 * wob);
    o.big = r;
    o.fat = fat;
    const [sx, sy, sz] = [r * (1 + 0.16 * S.flat - 0.05 * wob), r * (1 - 0.24 * S.flat + 0.07 * wob), clamp(long, 0.8, 1.9)];
    const pitch = -asin(clamp(_w.y, -1, 1));
    // It lies on the floor and not in it.
    const cut = o.r / o.fit;
    o.at.y = max(o.at.y, low + 0.2 + hypot(cut * 0.96 * sy * cos(pitch), OMM.long * 0.9 * sz * sin(pitch)));
    o.at.x += S.jell * 0.7 * sin(S.wob * 1.3 - i * 1.6);
    o.g.position.copy(o.at).multiplyScalar(U);
    o.g.rotation.set(pitch, atan2(_w.x, _w.z), S.lean * t + 0.06 * S.jell * sin(S.wob * 0.9 - i), 'YXZ');
    o.g.scale.set(sx, sy, sz);
  });

  /* Its head; and on that, as long as it is out, the end of the shell. */
  along(lerp(whole, 2.4, shut), _p, _w);
  const nod = S.nod - asin(clamp(_w.y, -1, 1)) * 0.62;
  // The chin of it is over the floor.
  _p.y = max(_p.y, low + 0.6 * S.jell + max(11.4, 11 * cos(nod) + 11.6 * sin(nod) + 2.8 * max(0, S.open)));
  const hd = p.head;
  hd.position.copy(_p).multiplyScalar(U);
  hd.rotation.set(lerp(nod, S.tip, lid), lerp(S.turn + atan2(_w.x, _w.z) * 0.6, S.bend + S.broad, lid), S.lean, 'YXZ');
  const puffed = (1 + S.puff * 0.6 + 0.05 * S.jell * sin(S.wob + 1)) * (1 - 0.06 * shut);
  hd.scale.set(puffed * (1 + 0.1 * S.flat), puffed * (1 - 0.1 * S.flat), puffed);
  hd.visible = shut < 0.97;
  hd.updateMatrix();
  p.lips.morphTargetInfluences[0] = clamp(S.open, -1, 1.5);
  const worn = p.cap;
  _q.setFromAxisAngle(X, -1.86 + S.cap).premultiply(hd.quaternion);
  _v.set(0, 5.4, -3.4).multiplyScalar(U).applyMatrix4(hd.matrix);
  inEgg(0, 0, EGG.broken, _p).multiplyScalar(U);
  // On its way from the one to the other it goes round before him.
  _w.set(0, 1.5, 9).multiplyScalar(U * sin(lid * PI)).applyQuaternion(e.quaternion);
  worn.position.lerpVectors(_v, _p, smooth(lid)).add(_w);
  worn.quaternion.slerpQuaternions(_q, e.quaternion, smooth(lid));

  /* Its arms: each where it grows. */
  for (const m of p.arms) {
    const o = p.rolls[m.on];
    const w = o.g.scale;
    // (They go in before the lid does.)
    m.out = 1 - ramp(0.5, 0.78, shut);
    m.g.visible = m.out > 0.05;
    m.g.scale.setScalar(max(1e-3, m.out));
    // The two that have the bucket are out at the sides of him, and come round his cheeks to it.
    _v.set((m.side * o.r * (m.n ? 0.52 : 0.76)) / o.fit, (-o.r * (m.n ? 0.5 : 0.6)) / o.fit, 1.6).multiply(_s.set(w.x, w.y, w.z)).applyQuaternion(o.g.quaternion).add(o.at);
    m.g.position.copy(_v).multiplyScalar(U);
    const own = m.now || (m.now = [-0.1, 0, 0]);
    // (One that would be in the floor is held up.)
    _e.set(own[0], own[1], own[2], 'YXZ');
    m.g.quaternion.copy(o.g.quaternion).multiply(_q.setFromEuler(_e));
    _w.set(m.side * OMM.arm.claw[0], OMM.arm.claw[1] - 1.4, OMM.arm.claw[2]).applyQuaternion(m.g.quaternion);
    const under = low + 0.3 - (_v.y + _w.y);
    if (under > 0) m.g.quaternion.multiply(_q.setFromAxisAngle(X, -clamp(under / 9, 0, 1)));
    m.g.updateMatrix();
  }
}
/** The point (x, y, z) of `g`, which hangs on the root, in the units it is carved in. */
const of = (g, x, y, z, out) => out.set(x, y, z).multiplyScalar(U).applyMatrix4(g.matrix).divideScalar(U);

/* ------------------------------------------------------------ how it carries itself ------------------------------------------------------------ */

/** How far it gets with one haul, in units, and how much of the time the egg stands. */
export const STRIDE = 22;
export const STANDS = 0.58;

/* What it does with itself (see REST; and `sick` how much is coming up, `gulp` how far up it is, `arms` held up, `glow` lit from inside). */
const ACTS = {
  bellyflop: [
    [-0.55, {}],
    [-0.36, { all: 6, up: -6, fwd: -8, nod: 0.24, puff: 0.06, flat: 0.3, open: -0.4, arms: 0.2 }, 'out'],
    [-0.09, { all: 12, up: 32, fwd: -6, nod: -0.34, open: 1, tip: 0.1, arms: 1, puff: 0.03 }, 'out'],
    [-0.04, { all: 13, up: 33, fwd: -4, nod: -0.4, open: 1.1, tip: 0.12, arms: 1.1, puff: 0.03 }],
    [0, { all: 24, up: -9, fwd: 42, nod: 0.24, open: 0.5, flat: 1, tip: 0.24, hop: 3, arms: 0.8, jell: 1 }, 'in'],
    [0.12, { all: 24, up: -5, fwd: 40, nod: 0, open: 0.8, flat: 0.5, arms: 0.7, jell: 1 }],
    [0.5, { all: 20, up: -6, fwd: 27, nod: 0.12, open: 0.2, flat: 0.3, arms: 0.3, jell: 0.5 }],
    [1.15, {}],
  ],
  acidbelch: [
    [-0.55, {}],
    [-0.4, { up: 0, fwd: -4, nod: 0.2, open: -0.6, puff: 0.05, gulp: 0.05, sick: 0.5, glow: 0.2, jell: 0.2 }, 'out'],
    [-0.16, { all: 4, up: 6, fwd: -8, nod: 0.1, open: -0.8, puff: 0.03, gulp: 0.72, sick: 1.2, glow: 0.7, jell: 0.4, arms: 0.4 }],
    [-0.05, { all: 6, up: 11, fwd: -8, nod: -0.3, open: -0.7, gulp: 1.05, sick: 1.5, glow: 1, jell: 0.5, arms: 0.8 }],
    [0, { all: 5, up: -2, fwd: 12, nod: 0.06, open: 1.4, gulp: 1.1, sick: 0.8, glow: 1.4, jell: 0.6, arms: 0.9 }, 'in'],
    [0.5, { all: 4, up: -3, fwd: 11, nod: 0.02, open: 1.2, gulp: 0.8, sick: 0.8, glow: 1.2, jell: 0.8, arms: 0.8 }],
    [0.85, { up: -4, fwd: 4, nod: 0.26, open: 0.3, glow: 0.3, jell: 0.3 }],
    [1.3, {}],
  ],
  rollover: [
    [-0.55, {}],
    [-0.5, { up: 3, fwd: -3, nod: -0.3, open: 0.8, arms: 0.8 }, 'out'],
    [-0.28, { shut: 1, up: 0, fwd: 0, open: -0.6 }],
    [-0.2, { shut: 1, broad: 0.7, open: -0.6 }],
    [-0.12, { shut: 1, broad: 1, open: -0.6 }],
    [0.66, { shut: 1, broad: 1, open: -0.6 }],
    [0.92, { shut: 1, broad: 0, open: -0.6 }],
    [1.35, {}],
  ],
  spitpools: [
    [-0.55, {}],
    [-0.42, { up: -4, fwd: -5, nod: 0.3, open: -0.5, gulp: 0.3, sick: 0.8, glow: 0.5, puff: 0.04, jell: 0.3 }, 'out'],
    [-0.3, { up: 8, fwd: -8, nod: -0.7, open: -0.8, gulp: 1, sick: 1.4, glow: 1, jell: 0.4, arms: 0.6 }],
    [-0.24, { up: 12, fwd: -7, nod: -1.1, open: 1.3, gulp: 1.1, sick: 0.6, glow: 1.4, jell: 0.6, arms: 1 }, 'in'],
    [0, { up: 9, fwd: -6, nod: -0.8, open: 0.6, glow: 0.8, jell: 0.4, arms: 0.7 }],
    [0.36, { up: 0, fwd: -1, nod: 0.1, open: -0.3, glow: 0.2, jell: 0.2, arms: 0.2 }],
    [0.9, {}],
  ],
  quiver: [
    [-0.55, {}],
    [-0.34, { fwd: -8, up: -3, nod: 0.3, open: -0.9, puff: 0.06, shut: 0.12, arms: 0.6 }, 'out'],
    [-0.07, { fwd: -11, up: 0, nod: 0.44, open: -1, puff: 0.15, shut: 0.2, flat: -0.2, tip: -0.1, arms: 1, glow: 0.6 }],
    [0, { fwd: 3, up: -8, nod: -0.1, open: 1.2, puff: 0.02, flat: 0.6, tip: 0.06, hop: 2, jell: 2, glow: 1, arms: 1 }, 'in'],
    [0.5, { fwd: 1, up: -5, nod: -0.06, open: 0.9, flat: 0.3, jell: 1.8, glow: 0.7, arms: 0.8 }],
    [0.85, { nod: 0.1, open: 0, jell: 0.6, flat: 0.1 }],
    [1.25, {}],
  ],
};

/* ------------------------------------------------------------ left alone ------------------------------------------------------------ */

const EVERY = 12;
const CHEWS = 1;
const BLOWS = 2;
const ROCKS = 3;
const HEARS = 4;
/** When there is a bubble, by how far through it he is: it begins, it is as big as it gets, and it is gone. */
export const FROTH = [0.2, 0.6, 0.72];

const floorAt = (m, x, z) => {
  const y = m.game?.world?.heightAt?.(x, z);
  return Number.isFinite(y) ? clamp(y, m.y - 2, m.y + 2) : m.y || 0;
};
/** A place in the world, for something that hangs on its root: into `out`. `high` metres of the world over the floor there. */
function fromWorld(m, x, z, high, out) {
  const o = m.obj;
  const { root } = m.model;
  const k = o.scale.x || 1;
  const yaw = o.rotation.y + root.rotation.y;
  const [dx, dz] = [(x - o.position.x) / k, (z - o.position.z) / k];
  return out.set(dx * cos(yaw) - dz * sin(yaw) - root.position.x, (floorAt(m, x, z) - o.position.y + high) / k - root.position.y, dx * sin(yaw) + dz * cos(yaw) - root.position.z);
}

/* ------------------------------------------------------------ every frame ------------------------------------------------------------ */

/** How far back the egg is rolled before it comes, round. */
const RUNUP = 0.9;

/** Its pose this frame. `act` the blow it is about, `s` seconds from its landing, `wind` how long it winds up; `rage` whether it is hatching. */
export function poseOmm(m, dt, { t, hk = 0, look = 0, act = null, s = null, wind = 0.55, rage = false, skills = null }) {
  const { root, parts: p } = m.model;
  const B = (m.omm ||= { does: 0, calm: 1, P: {}, S: { ...REST }, on: {}, rage: rage ? 1 : 0, whole: true, seen: 0, now: 0, gone: 0, v: 0, wob: 0, held: 1, at: [0, 0, 30], chew: 0 });
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const big = m.obj?.scale.x || 1;
  // World 1's clock, if that is what drives it (src/entities/monsterDice.js clockPhase): it sways alike for whoever looks.
  B.now = m.lookPhase == null ? B.now + dt : t + (m.phase || 0);
  const { now, S } = B;
  root.rotation.y = 0;

  /* How fast it goes, and how far it has gone. */
  const [x, z] = [m.x || 0, m.z || 0];
  const moved = B.x == null ? 0 : hypot(x - B.x, z - B.z);
  Object.assign(B, { x, z });
  B.v += (min(8, moved / max(dt, 1e-3)) - B.v) * soon(dt, 9);
  const rolls = act === 'rollover';
  const pace = rolls ? 0 : ramp(0.12, 0.8, B.v);
  if (!rolls) B.gone += min(moved, 0.5) / (big * U * STRIDE);
  const f = B.gone % 1;

  const keys = act && s != null ? ACTS[act] : null;
  const P = keys ? poseAt(keys, s, wind, B.P) : B.P;
  if (!keys) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (keys && (B.s == null || s < B.s - 0.3)) Object.assign(B, { whole: s < -0.3 * wind, seen: 0, from: null });
  let whole = 1;
  if (keys && !B.whole) {
    B.seen += dt;
    whole = ramp(0, 0.4, B.seen);
    for (const k in P) P[k] *= whole;
  }
  B.s = keys ? s : null;
  const v = (k) => P[k] || 0;

  /* What it does while it waits. */
  const G = glance(m, t + 5, EVERY);
  const still = (1 - pace) * (1 - ramp(0.2, 0.8, abs(m.yawRate || 0)));
  let habit = 0;
  if (calm) {
    const way = floor(G.what * 0.999 * 5);
    if (way !== B.habit && B.does < 0.02) B.habit = way;
    habit = way && way === B.habit ? ramp(0.02, 0.1, G.into) * (1 - ramp(0.86, 0.95, G.into)) * ramp(0.7, 1, still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, calm ? 5 : 14);
  const own = (n) => (B.habit === n && !keys ? B.does : 0);
  const [chews, blows, rocks, hears] = [CHEWS, BLOWS, ROCKS, HEARS].map(own);
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, calm ? 1.6 : 6);
  B.rage += ((rage ? 1 : 0) - B.rage) * soon(dt, 2.6);
  const wake = 1 - B.calm;
  const breath = sin(now * (1.1 + 1.1 * wake));

  /* It gets along: the front of it, with the egg where it was; and then the egg. */
  const hauls = f < STANDS ? 0 : (f - STANDS) / (1 - STANDS);
  const back = STRIDE * STANDS * 0.5;
  const fore = STRIDE * (1 - STANDS) * 0.5;
  const eggs = f < STANDS ? lerp(back, -back, f / STANDS) : lerp(-back, back, hauls * hauls * (3 - 2 * hauls));
  const fronts = f < STANDS ? lerp(-fore, fore, smooth(f / STANDS)) : lerp(fore, -fore, hauls);
  const heave = sin(hauls * PI);
  const reach = f < STANDS ? sin((f / STANDS) * PI) : 0;

  /* What it is worth, this frame. */
  const yawing = clamp(m.yawRate || 0, -3, 3);
  const swung = after(B.on, 'bend', clamp(-yawing * 0.3, -0.7, 0.7), 22, 6, dt);
  const swaying = sin(now * 0.7) * 0.6 + sin(now * 1.9 + 1) * 0.25;
  const chew = chews * max(0, sin(now * 5.2)) ** 0.7;
  const heard = hears * (G.into < 0.5 ? -1 : 1) * ramp(0, 0.05, abs(G.into - 0.5));
  const T = B.T || (B.T = {});
  T.all = v('all');
  T.hop = v('hop');
  T.bend = swung + 0.03 * swaying * (1 - pace);
  T.tip = v('tip');
  // (With the bucket up there too, he has to be higher.)
  T.up = v('up') + 0.4 * breath + 10 * hears + 4.5 * chews + 1.6 * blows + 2 * wake * (keys ? 0 : 1);
  T.fwd = v('fwd') - 1.6 * hears + (keys ? 0 : 0.8 * swaying);
  T.side = 2.2 * swaying * (1 - pace) * (keys ? 0.3 : 1) - 8 * swung + 5 * heard;
  T.nod = v('nod') + 0.05 * breath + 0.1 * B.calm * (1 - hears) - 0.24 * hears + 0.2 * chews + 0.16 * chew - 0.05 * rocks;
  T.turn = (calm ? (G.yaw || 0) * 0.3 * (1 - max(chews, blows)) : clamp(look, -0.7, 0.7)) * (keys ? 0.4 : 1) + 0.7 * heard;
  T.lean = 0.12 * swaying * 0.3 + 0.2 * hears * sin(now * 0.8) - 0.1 * yawing * 0.3;
  T.puff = v('puff') + 0.014 * breath + 0.05 * blows * (G.into < FROTH[1] ? 1 : 0);
  T.flat = v('flat');
  T.open = v('open') + 0.5 * chew - 0.24 * hears - 0.7 * blows + 0.8 * hk + (keys ? 0 : 0.16 * wake + 0.12 * wake * breath);
  T.shut = v('shut') + rocks;
  T.gulp = v('gulp');
  T.sick = v('sick');
  T.cap = 0;
  const quick = soon(dt, keys ? 40 : 9);
  for (const k in T) S[k] += (T[k] - S[k]) * (k === 'shut' && !keys ? soon(dt, 5) : quick);
  // (What is halfway up it does not go down again to start: it is new every time.)
  if (keys) S.gulp = T.gulp;
  S.shut = clamp(S.shut, 0, 1);
  if (S.shut > 0.985 && T.shut > 0.985) S.shut = 1;

  /* It shakes, when it comes down, or is struck, or means to; and is a time in stopping. */
  const hit = max(v('jell'), 0.8 * hk, 0.24 * heave * pace);
  S.jell = max(hit, S.jell * Math.exp(-dt * 3.4));
  B.wob += dt * (17 + 14 * min(1, v('jell') * 0.5));
  S.wob = B.wob;

  /* The egg: rolled over, or rocked. */
  S.broad = v('broad') * (PI / 2);
  if (rolls && keys) over(m, B, S, s, wind, whole, big, skills?.rollover.lunge || 10);
  else {
    const cradle = rocks * ramp(0.8, 1, S.shut) * sin(now * 1.9) * 0.3;
    S.over += (cradle + 0.04 * swaying * pace - S.over) * soon(dt, 8);
  }
  B.low = 0;
  S.cap = after(B.on, 'cap', clamp(-0.1 * hk - 0.05 * S.jell - 0.03 * (T.up - S.up), -0.3, 0.3), 60, 6, dt);
  B.on.low = B.low;

  /* Its arms go as if they were of use: all but the two that have the bucket. */
  const upTo = v('arms') + 0.7 * hears + 0.6 * hk;
  p.arms.forEach((a, i) => {
    const wave = sin(now * (2.1 + 5 * pace) + i * 1.9);
    const to = [-0.1 - 0.7 * upTo + 0.16 * wave * (0.5 + pace), a.side * (0.24 + 0.25 * upTo + 0.1 * wave), a.side * 0.2 * upTo];
    a.now ||= [...to];
    to.forEach((n, k) => { a.now[k] += (n - a.now[k]) * soon(dt, keys ? 24 : 9); });
  });
  // Its going, and a knock, are on it at once: those it does not come to by degrees.
  const D = Object.assign(B.D ||= {}, S);
  D.all += eggs * pace;
  D.hop += 0.8 * heave * pace;
  D.tip += (0.12 * heave - 0.05 * reach) * pace - 0.05 * hk;
  D.up += (2.4 * reach - 6 * heave) * pace + 4 * hk;
  D.fwd += fronts * pace - 9 * hk;
  D.hump += 14 * heave * pace;
  D.nod -= 0.34 * hk + 0.12 * reach * pace;
  D.flat += 0.14 * reach * pace;
  strung(m.model, D, B.on);

  toy(m, B, dt, { chew, chews, act, high: act === 'bellyflop' ? clamp(v('arms') * 1.5, 0, 1) : 0 });
  hatches(m, B, dt, S, now, whole);
  ribbon(p, S, now, dt, pace);

  /* What is lit in it. */
  p.shell.emissive.copy(m.model.mat.emissive);
  const glow = v('glow');
  const beat = 0.5 + 0.5 * sin(now * 2.2);
  p.rolls.forEach((o) => {
    const n = 0.34 + 0.08 * beat + 0.3 * wake + 0.3 * B.rage + 0.5 * glow + 0.9 * (o.fat || 0) * min(1, S.sick);
    o.lit = (o.lit ?? n) + (n - (o.lit ?? n)) * soon(dt, 16);
    o.spot.color.setScalar(o.lit);
  });
  p.maw.color.setScalar(max(0.07, 0.1 + 0.06 * beat + 0.12 * wake + 0.9 * glow + 0.2 * blows));
  p.yolk.color.setScalar(0.1 + B.rage * (0.62 + 0.24 * sin(now * 4.4) + 0.3 * glow));
  dribbles(p, S, now, calm, keys, blows);
  p.drops.visible = false;
  froths(m, B, dt, blows, G.into);

  /* And what comes out of it. */
  spews(m, act, s, whole, skills?.acidbelch);
  spits(m, act, s, wind, whole, skills?.spitpools);
  shakes(m, act, s, whole, skills?.quiver);
}

/** The egg on its side: back, and then over the ground that he covers, once round; and up again when he has got there. */
function over(m, B, S, s, wind, whole, big, lunge) {
  const R = EGG.r * U * big;
  const k = wind / 0.55;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw ?? 0;
  const went = clamp((m.x - at.x) * sin(yaw) + (m.z - at.z) * cos(yaw), 0, 30);
  // Metres, along the line: where the egg is from where he began. (From the middle of it, which was behind him.)
  const rest = -OMM.egg[2] * U * big;
  const winds = ramp(-0.24 * k, -0.06 * k, s);
  const goes = ramp(0, 0.62, s);
  const settles = ramp(0.52, 0.72, s);
  const ahead = -RUNUP * winds * (1 - goes);
  // Broadside he is where he stands, and not that far behind it.
  const forth = v01(S.broad / (PI / 2)) * rest * 0.62;
  S.all = ((ahead * R + forth) * whole) / (U * big);
  // (It goes round quicker than that takes it, by as much as brings the top of it up again where he stops: it bounces.)
  const turn = went * (TAU / lunge) + ahead;
  // Stopped short, by a wall or whatever there was, it rolls on, or back, till the bow is up.
  S.over = lerp(turn, Math.round(turn / TAU) * TAU, settles);
  if (s > 0.74) S.over = 0;
  S.hop = 4 * abs(sin(went * (TAU / lunge) * 1.5)) * goes * (1 - settles);
}
const v01 = (n) => clamp(n, 0, 1);

/** Its bucket: before it on the floor, with its hands on it; or up at its mouth; or left where it is, for as long as it has something else to do. */
const BUSY = new Set(['acidbelch', 'spitpools', 'quiver']);
function toy(m, B, dt, { chew, chews, act, high }) {
  const p = m.model.parts;
  const { low, S } = B;
  const held = max(chews, high);
  const gone = act === 'rollover' ? ramp(0.55, 0.75, S.shut) : 0;
  const left = act === 'rollover' ? 0 : max(BUSY.has(act) ? 1 : 0, ramp(0.15, 0.4, S.shut));
  B.left = (B.left || 0) + (left - (B.left || 0)) * soon(dt, left ? 30 : 4);
  const h = p.head.position;
  of(p.head, 0, MY - 9.4 + 0.6 * chews, 14.6 + 0.4 * chews, _v);
  const to = [lerp(h.x / U, _v.x, held), lerp(low, max(low, _v.y), held), lerp(h.z / U + 13, _v.z, held)];
  if (B.left < 0.01) B.kept = null;
  else if (left) B.kept ||= [...B.at];
  if (B.kept) [B.kept[0], low, B.kept[2]].forEach((n, i) => { to[i] = lerp(to[i], n, B.left); });
  to.forEach((n, i) => { B.at[i] = B.toyed ? B.at[i] + (n - B.at[i]) * soon(dt, 26 + 60 * held) : n; });
  B.toyed = true;
  const g = p.bucket;
  g.visible = gone < 0.98;
  g.scale.setScalar(max(1e-3, 1 - gone));
  const free = ramp(0, 3, B.at[1] - low);
  ease(g, (-0.62 * chews - 0.3 * high) * free + 0.16 * chew * free, 0.12 * sin(B.now * 0.9) * free, 0.1 * sin(B.now * 1.3) * free, soon(dt, 26));
  set(g, B.at, low);
  p.arms.forEach((a) => { if (a.n === 0) grips(a, g, (1 - B.left) * (1 - gone)); });
}
/** It stands at `at`; tipped, on the edge of its foot. */
function set(g, at, low) {
  g.position.set(at[0] * U, (at[1] + 4.2 * abs(sin(g.rotation.x)) + 5.4 * abs(sin(g.rotation.z)) + 0.05) * U, at[2] * U);
  g.position.y = max(g.position.y, low * U);
  g.updateMatrix();
}
/** The arm `a` to the side of the bucket that is nearest it, `k` of the way from where it was. */
function grips(a, bucket, k) {
  const { claw } = OMM.arm;
  of(bucket, a.side * OMM.bucket.grip, 5, -0.6, _v);
  _w.copy(a.g.position).divideScalar(U);
  _v.sub(_w);
  const far1 = _v.length();
  const own = hypot(...claw);
  // (It has short arms. What is out of its reach it reaches for.)
  k *= 1 - ramp(own * 1.9, own * 2.5, far1);
  if (k < 0.01) return;
  _q.setFromUnitVectors(_s.set(a.side * claw[0], claw[1], claw[2]).normalize(), _v.normalize());
  a.g.quaternion.slerp(_q, k);
  a.g.scale.setScalar(max(1e-3, a.out * lerp(1, clamp(far1 / own, 0.8, 1.6), k)));
  a.g.updateMatrix();
}

/** What is loose of the shell, and what is under it. */
function hatches(m, B, dt, S, now, whole) {
  const p = m.model.parts;
  const rolling = S.broad > 0.05 ? 1 - v01(S.broad / 0.6) : 1;
  const free = B.rage * rolling;
  p.shards.forEach((g, i) => {
    const { at, out } = g.userData;
    const kick = max(0, sin(now * (3.1 + i * 0.37) + i * 2.1)) ** 3;
    const high = free * (1.5 + 0.5 * (i % 3) + 1.5 * kick) + 0.5 * S.jell * abs(sin(S.wob + i)) * rolling;
    g.position.set((at[0] + out.x * high) * U, (at[1] + out.y * high) * U, (at[2] + 0.1 * high * (i > 1 ? 1 : -1)) * U);
    g.rotation.set(free * 0.1 * (i % 2 ? 1 : -1) * (0.6 + kick), 0, -free * out.x * (0.14 + 0.1 * kick));
  });
  const come = ramp(0.3, 1, B.rage) * rolling;
  p.buds.forEach((g, i) => {
    g.visible = come > 0.02;
    const side = i ? -1 : 1;
    const tries = max(0, sin(now * 0.9)) ** 4;
    g.scale.setScalar(max(1e-3, come));
    g.rotation.set(0.1 + 0.05 * sin(now * 27 + i) * tries, side * 0.7, side * (0.75 + 0.14 * sin(now * 1.7 + i) + 0.34 * tries * abs(sin(now * 11))), 'YXZ');
  });
}

/** The bow, and the ends of the ribbon: pressed flat while the egg is on them. */
function ribbon(p, S, now, dt, pace) {
  // How high the bow is over the floor, on an egg that has gone `over` this far round.
  const top = cos(S.over);
  const flat = S.broad > 0.3 || abs(S.over) > 0.5 ? clamp((1 - top) * 1.6, 0, 1) : 0;
  p.tied.morphTargetInfluences[0] = flat;
  p.tails.forEach(({ side, cloth }) => {
    const leans = S.over * side;
    const hug = max(ramp(0.04, 0.34, abs(S.over)) * (leans < 0 || abs(S.over) > 0.5 ? 1 : 0.6), v01(S.broad * 1.4), ramp(0.02, 0.2, abs(S.tip)) * 0.5);
    cloth.morphTargetInfluences[0] = hug;
    ripple(cloth, 1, (0.35 + 0.6 * pace) * (1 - hug), -now * (1.6 + 3 * pace) + side);
  });
}

/** What hangs from its lip: longer, and longer, and gone. */
function dribbles(p, S, now, calm, keys, blows) {
  const f = (now * 0.24) % 1;
  const long = calm && !keys ? ramp(0, 0.7, f) * (1 - ramp(0.86, 0.9, f)) * (1 - blows) : 0.3 * v01(S.open);
  const g = p.drool;
  // It hangs down, whichever way his chin is.
  g.quaternion.copy(p.head.quaternion).invert().multiply(_q.setFromAxisAngle(X, 0.06 * sin(now * 3)));
  g.position.set(0.8 * U, (MY - 6.4 - 1.4 * S.open) * U, 10.6 * U);
  // (As far as the floor, and no further.)
  const drops = min(long * 0.62, (of(p.head, 0.8, MY - 6.4 - 1.4 * S.open, 10.6, _v).y - 0.4) / 8.6);
  g.visible = drops > 0.02 && S.shut < 0.2;
  g.scale.set(0.7 + 0.3 * long, max(1e-3, drops), 0.7 + 0.3 * long);
}

/** A bubble of it, at its mouth; which bursts. */
function froths(m, B, dt, blows, into) {
  const p = m.model.parts;
  const grown = ramp(FROTH[0], FROTH[1], into) * (into < FROTH[2] ? 1 : 0);
  const on = blows > 0.5 && grown > 0.01;
  p.bubble.visible = on;
  if (on) {
    const r = (0.2 + 1.15 * grown) * (1 + 0.03 * sin(B.now * 5));
    of(p.head, 0, MY, 12.4 + 4.6 * r, _v);
    _v.y = max(_v.y, 5.6 * r + 0.3);
    p.bubble.position.copy(_v).multiplyScalar(U);
    p.bubble.scale.set(r * (1 + 0.04 * sin(B.now * 6.1)), r * (1 - 0.04 * sin(B.now * 6.1)), r);
    p.film.opacity = 0.62 - 0.2 * grown;
    B.burst = { x: _v.x, y: _v.y, z: _v.z, r: 5 * r, u: 0 };
    B.pops = false;
  } else if (B.burst && !B.pops && blows > 0.3 && into >= FROTH[2]) B.pops = true;
  if (!B.pops) return;
  const b = B.burst;
  b.u += dt;
  const o = p.drops;
  if (b.u > 0.5 || blows < 0.1) { B.pops = false; B.burst = null; o.visible = false; return; }
  o.visible = true;
  const R = monsterDice(m, 'froth');
  for (let i = 0; i < DROPS; i++) {
    const [r1, r2, r3] = [R(), R(), R()];
    const a = r1 * TAU;
    const up = r2 * 2 - 1;
    const wide = sqrt(1 - up * up);
    const far1 = b.r * (1 + 2.2 * b.u);
    _v.set(b.x + cos(a) * wide * far1, max(0.8, b.y + up * far1 - 60 * b.u * b.u), b.z + sin(a) * wide * far1).multiplyScalar(U);
    o.setMatrixAt(i, _m.compose(_v, _q.identity(), _s.setScalar(max(1e-4, i < 24 ? (0.24 + 0.2 * r3) * (1 - b.u * 1.9) : 0))));
  }
  o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ what comes up ------------------------------------------------------------ */

const NOTHING = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
/** One gout of it, from `_p` (its mouth) to `_w`, `f` of the way, `high` over the straight line; its long way the way that it goes. */
function gout(o, i, f, high, size) {
  if (!(f > 0 && f < 1) || size < 1e-3) { o.setMatrixAt(i, NOTHING); return; }
  _v.lerpVectors(_p, _w, f);
  _v.y += high * 4 * f * (1 - f);
  _s.subVectors(_w, _p);
  _s.y += high * 4 * (1 - 2 * f);
  // It is flat where it lands, and does not go in.
  size *= 1 - 0.6 * ramp(0.8, 1, f);
  _v.y = max(_v.y, min(_p.y, _w.y) + 2 * U * size);
  _q.setFromUnitVectors(UP, _s.normalize());
  o.setMatrixAt(i, _m.compose(_v, _q, _s.setScalar(size)));
}
const UP = new THREE.Vector3(0, 1, 0);

/** Three streams of it, and the floor under them. */
export const SPEW = { from: -0.03, stops: 0.56, dries: [0.9, 1.35], over: 0.24 };
function spews(m, act, s, whole, skill) {
  const { slicks: o, drops } = m.model.parts;
  const on = act === 'acidbelch' && !!m.obj && whole > 0.5 && !!skill && s > SPEW.from && s < SPEW.dries[1];
  o.visible = on;
  if (!on) return;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const big = m.obj.scale.x || 1;
  const { arms: n, spread, w, l } = skill;
  drops.visible = true;
  of(m.model.parts.head, 0, MY, 10, _p).multiplyScalar(U);
  const mouth = _p.clone();
  // How far off his mouth is, down there: the floor is wet from there on.
  const reach = hypot(mouth.x, mouth.z) * big * 0.8;
  const wet = ramp(0, SPEW.over, s);
  const dry = 1 - ramp(...SPEW.dries, s);
  const R = monsterDice(m, 'spew');
  for (let k = 0; k < n; k++) {
    const a = yaw + (k - (n - 1) / 2) * spread;
    const from = reach * 0.6;
    fromWorld(m, at.x + sin(a) * from, at.z + cos(a) * from, 0.03 + 0.012 * k, _v);
    _q.setFromEuler(_e.set(0, a - (m.obj.rotation.y || 0), 0));
    const long = ((l - from) / (OMM.slick[1] * U * big)) * max(0.02, wet);
    o.setMatrixAt(k, _m.compose(_v, _q, _s.set(((w / 2) / (OMM.slick[0] * U * big)) * dry + 1e-4, max(1e-4, dry * 0.9), long * (0.7 + 0.3 * dry))));
    const each = DROPS / n;
    for (let i = 0; i < each; i++) {
      const [r1, r2, r3, r4] = [R(), R(), R(), R()];
      // One after another, for as long as it lasts.
      const start = SPEW.from + (i / each) * (SPEW.stops - SPEW.from);
      const over1 = 0.2 + 0.14 * r1;
      const d = l * (0.5 + 0.48 * r1);
      const off = (r2 - 0.5) * w * 0.7;
      _p.copy(mouth);
      fromWorld(m, at.x + sin(a) * d + cos(a) * off, at.z + cos(a) * d - sin(a) * off, 0.3, _w);
      gout(drops, k * each + i, (s - start) / over1, 0.3 + 0.24 * r3, 0.9 + 1.1 * r4);
    }
  }
  o.instanceMatrix.needsUpdate = true;
  drops.instanceMatrix.needsUpdate = true;
}

/** Six gouts of it, up, and down on the six places; and each is a pool. */
export const SPIT = { from: -0.24, dries: [0.9, 1.35] };
function spits(m, act, s, wind, whole, skill) {
  const { pools: o, drops } = m.model.parts;
  const from = SPIT.from * (wind / 0.55);
  const on = act === 'spitpools' && !!m.obj && whole > 0.5 && !!skill && s > from && s < SPIT.dries[1];
  o.visible = on && s > -0.02;
  if (!on) return;
  drops.visible = true;
  const at = m.windAt || m;
  const yaw = at.yaw ?? m.yaw;
  const big = m.obj.scale.x || 1;
  of(m.model.parts.head, 0, MY, 11, _p).multiplyScalar(U);
  const mouth = _p.clone();
  const R = monsterDice(m, 'spit');
  const each = DROPS / skill.n;
  for (let k = 0; k < skill.n; k++) {
    const a = yaw + (k * TAU) / skill.n;
    const [px, pz] = [at.x + sin(a) * skill.out, at.z + cos(a) * skill.out];
    const turn = R() * TAU;
    fromWorld(m, px, pz, 0.03 + 0.01 * k, _v);
    const r = (skill.r / (20 * U * big)) * (1 - (1 - ramp(-0.02, 0.2, s)) ** 2) * (1 - ramp(...SPIT.dries, s));
    o.setMatrixAt(k, _m.compose(_v, _q.setFromEuler(_e.set(0, turn, 0)), _s.set(max(1e-4, r), max(1e-4, min(1, r * 3)), max(1e-4, r))));
    for (let i = 0; i < each; i++) {
      const [r1, r2, r3, r4] = [R(), R(), R(), R()];
      if (i < 4) {
        // The gout itself, and what comes after it.
        _p.copy(mouth);
        fromWorld(m, px, pz, 0.2, _w);
        gout(drops, k * each + i, (s - from - i * 0.03) / (-from), 2.2, i ? 1.5 - 0.24 * i : 2.8);
      } else {
        // What it throws up as it lands.
        const u = s + 0.02;
        const out = skill.r * (0.3 + 0.7 * r1);
        const b = r2 * TAU;
        fromWorld(m, px, pz, 0.3, _p);
        fromWorld(m, px + cos(b) * out, pz + sin(b) * out, 0.24, _w);
        gout(drops, k * each + i, u / (0.4 + 0.2 * r3), 0.5 + 0.5 * r3, 0.7 + 0.8 * r4);
      }
    }
  }
  o.instanceMatrix.needsUpdate = true;
  drops.instanceMatrix.needsUpdate = true;
}

/** All that was on it, off it, all round; and it runs out along the floor from where that begins to where it stops. */
export const SHAKE = { over: 0.5, dims: [0.3, 0.66] };
function shakes(m, act, s, whole, skill) {
  const { wave: g, drops } = m.model.parts;
  g.visible = act === 'quiver' && !!m.obj && whole > 0.5 && !!skill && s >= 0 && s < SHAKE.dims[1];
  if (!g.visible) return;
  drops.visible = true;
  const at = m.windAt || m;
  const big = m.obj.scale.x || 1;
  const k = 1 - (1 - clamp(s / SHAKE.over, 0, 1)) ** 1.8;
  const r = lerp(skill.r0, skill.r - 0.4, k) / (20.4 * U * big);
  fromWorld(m, at.x, at.z, 0.04, g.position);
  g.scale.set(r, 1.5 * (1 - ramp(...SHAKE.dims, s)) + 1e-4, r);
  g.rotation.y = s * 0.5;
  const R = monsterDice(m, 'shake');
  for (let i = 0; i < DROPS; i++) {
    const [r1, r2, r3, r4] = [R(), R(), R(), R()];
    const a = ((i + r1) / DROPS) * TAU;
    const d = lerp(skill.r0 + 0.4, skill.r - 0.3, r2);
    fromWorld(m, at.x + sin(a) * 2, at.z + cos(a) * 2, 2 + 1.6 * r3, _p);
    fromWorld(m, at.x + sin(a) * d, at.z + cos(a) * d, 0.24, _w);
    gout(drops, i, (s - 0.12 * r4) / (0.34 + 0.2 * r2), 0.5 + 0.4 * r3, 0.8 + 1 * r4);
  }
  drops.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ its end ------------------------------------------------------------ */

/** Seconds after it is struck down: it cries; it goes in; the lid is on; the light in there beats, and beats, and is out; and it goes. */
export const DONE = { cries: 0.75, in: [1.05, 2.5], lid: 2.5, beats: [2.9, 3.7], out: 4.2, gone: 5 };
export function settles(m, dt, u, side) {
  const { root, parts: p } = m.model;
  const B = (m.omm ||= { S: { ...REST }, on: {}, P: {}, rage: 0, now: 0, at: [0, 0, 30], wob: 0 });
  const { S } = B;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  B.now += dt;
  const { now } = B;
  const cry = ramp(0, 0.16, u) * (1 - ramp(DONE.cries - 0.2, DONE.cries + 0.2, u));
  const slump = ramp(DONE.cries - 0.1, DONE.cries + 0.25, u);
  const goes = ramp(...DONE.in, u);
  const k = soon(dt, 12);
  const T = {
    all: 0, hop: 0, bend: side * 0.1 * (1 - goes), tip: 0, up: 13 * cry - 7 * slump * (1 - goes), fwd: -6 * cry + 5 * slump * (1 - goes), side: side * (5 * cry + 3 * slump) * (1 - goes), hump: 0,
    nod: -0.7 * cry + 0.3 * slump * (1 - goes), turn: side * (0.3 * cry - 0.2 * slump) * (1 - goes), lean: side * 0.24 * slump * (1 - goes), puff: -0.02 * slump, flat: 0.5 * slump * (1 - goes), open: 1.3 * cry - 0.5 * slump, gulp: 0, sick: 0, broad: 0,
  };
  for (const n in T) S[n] += (T[n] - S[n]) * k;
  // It goes in by pulls, and rests between them.
  const pulls = goes >= 1 ? 1 : goes - sin(goes * TAU * 3) * 0.045;
  S.shut += (clamp(pulls, 0, 1) - S.shut) * (u > DONE.lid ? 1 : soon(dt, 20));
  S.jell = max(cry, S.jell * Math.exp(-dt * 3));
  B.wob = (B.wob || 0) + dt * (22 - 8 * slump);
  S.wob = B.wob;
  // The egg rocks when the lid goes on; and once more, by itself.
  const shutAt = max(0, u - DONE.lid);
  S.over += ((shutAt > 0 ? side * 0.16 * sin(shutAt * 4.4) * Math.exp(-shutAt * 1.5) : 0) - S.over) * soon(dt, 14);
  S.cap = after(B.on, 'cap', -0.14 * cry, 60, 6, dt);
  B.on.low = 0;
  B.low = 0;
  B.rage += (0 - B.rage) * soon(dt, u > 1 ? 1.6 : 0.2);
  p.arms.forEach((a, i) => {
    const to = [-0.8 * cry + 0.1 * slump + 0.3 * sin(now * 14 + i * 2) * cry, a.side * (0.1 + 0.4 * cry), 0];
    a.now ||= [...to];
    to.forEach((n, j) => { a.now[j] += (n - a.now[j]) * soon(dt, 12); });
  });
  strung(m.model, S, B.on);

  /* The bucket: it drops it, and it rolls a little, and is upright. */
  const falls = clamp((u - 0.2) / 0.34, 0, 1);
  B.kept ||= [...B.at];
  const spun = max(0, u - 0.54);
  B.at = [B.kept[0] + side * 3 * smooth(falls), lerp(B.kept[1], 0, falls * falls), max(B.kept[2], 32) + 3 * smooth(falls)];
  const tilt = falls < 1 ? 0.5 * falls : 0.5 * Math.exp(-spun * 2.4) * abs(cos(spun * 9));
  p.bucket.visible = true;
  p.bucket.scale.setScalar(1);
  p.bucket.rotation.set(-tilt * abs(cos(spun * 6)), 0.5 + 0.3 * spun * Math.exp(-spun), tilt * sin(spun * 6));
set(p.bucket, B.at, 0);

  hatches(m, B, dt, S, now, 1);
  ribbon(p, S, now, dt, 0);
  dribbles(p, S, now, false, true, 0);
  for (const o of [p.bubble, p.drops, p.slicks, p.pools, p.wave]) o.visible = false;

  /* The light: out of him, as he goes in; and then in there, through the cracks and round the lid of it. */
  const beat = (at) => max(0, 1 - abs(u - at) / 0.34) ** 1.5;
  const inside = u < DONE.lid ? 0.5 * goes : 0.2 * (1 - ramp(3.8, DONE.out, u)) + 1.1 * beat(DONE.beats[0]) + 0.8 * beat(DONE.beats[1]);
  p.rolls.forEach((o) => o.spot.color.setScalar(max(0.05, (0.7 * cry + 0.4) * (1 - 0.8 * slump))));
  p.maw.color.setScalar(max(0.05, 0.9 * cry + 0.05));
  p.yolk.color.setScalar(max(0.03, inside));
  // The shell is thin, and what is lit in there is seen through it.
  const through = u < DONE.lid ? 0 : beat(DONE.beats[0]) + 0.7 * beat(DONE.beats[1]) + 0.12 * (1 - ramp(3.8, DONE.out, u));
  m.model.mat.emissive.setRGB(0, 0, 0);
  p.shell.emissive.setRGB(0.34 * through, 0.2 * through, 0.04 * through);
  const lift = beat(DONE.beats[0]) + 0.7 * beat(DONE.beats[1]);
  if (lift > 0) p.shards.forEach((g) => { const { at, out } = g.userData; g.position.x = (at[0] + out.x * lift) * U; g.position.y = (at[1] + out.y * lift) * U; });
  return { cried: cry > 0.5, going: goes > 0.02, lidded: u >= DONE.lid, beats: DONE.beats.filter((b) => u >= b).length, out: u >= DONE.out };
}

/* ------------------------------------------------------------ what the game calls (src/entities/greatBossAI.js) ------------------------------------------------------------ */

export const ommPose = (skills) => (p, { dt, t, ctx, atk, s, windS, enraged }, m) => {
  poseOmm(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, act: atk, s: atk ? s : null, wind: windS, rage: !!enraged, skills });
  return { level: true };
};

export function dead(m, dt, c, { safe, sfx, fl }, scale, pal) {
  const o = m.obj;
  const g = m.game;
  o.position.set(m.x, m.y, m.z);
  o.rotation.set(0, m.yaw, 0);
  const { cried, going, lidded, beats, out } = settles(m, dt, c.u, c.side || 1);
  const once = (name, when, act) => {
    if (!when || fl[name]) return;
    fl[name] = true;
    safe(act);
  };
  once('cried', cried, () => { sfx(g, 520, 0.7, 'sawtooth', 0.07, -260); sfx(g, 780, 0.6, 'sine', 0.08, -300); g.shake(0.2); });
  once('goesIn', going, () => sfx(g, 190, 1.2, 'sine', 0.08, -60));
  once('lid', lidded, () => { g.fx.dust(m.x, m.y, m.z, 10, 3, pal.dust); g.shake(0.16); sfx(g, 240, 0.18, 'square', 0.07, -120); sfx(g, 90, 0.5, 'sine', 0.13, -30); });
  for (let i = 1; i <= 2; i++) once(`beat${i}`, beats >= i, () => { sfx(g, 74, 0.3, 'sine', 0.16, -14); sfx(g, 60, 0.4, 'sine', 0.1, -10); });
  once('bossFell', out, () => { g.vfx.ring(m.x, m.y + 0.2, m.z, { r0: 1, r1: 6, life: 1, color: 0xbcc8de, thick: 0.12 }); });
  if (c.u < DONE.cries) {
    safe(() => {
      for (const { R } of monsterEvents(m, 'cry', 24)) g.fx.emit(m.x + (R() - 0.5) * scale * 1.4 + sin(m.yaw) * 1.4 * scale, m.y + (0.6 + R() * 0.8) * scale, m.z + (R() - 0.5) * scale * 1.4 + cos(m.yaw) * 1.4 * scale, (R() - 0.5) * 4, 1 + 3 * R(), (R() - 0.5) * 4, pal.glow[floor(R() * 3)], 0.14, 0.9, -7);
    });
  }
}
