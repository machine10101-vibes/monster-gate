import * as THREE from 'three';
import { specialKeys } from '../bossSpecials.js';
import { carriage, clamp, glance, lerp, ramp, smooth, soon, spring, under } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { giveFeet, poseFoot, settleFeet } from '../footfall.js';
import { hangForm } from '../formRig.js';
import { hangQuills } from '../quills.js';
import { AURONAX, AURONAX_U as U, LINK, SLIGHT, WINDOW, auronaxForm } from './auronaxForm.js';
import { along } from './fighterBody.js';

/**
 * Auronax, the Sunwound Wyrm: how his pieces (src/entities/grand/auronaxForm.js) hang together, and how he goes. His shoulders and his hips stand
 * each on two legs, and between them the length of him is wound twice round the sun. It is a spring, and it keeps its length: when the two ends
 * are drawn together it stands out a little wider, when they part it closes on what is in it, and every step, blow and breath goes through it. His neck and
 * his tail are a line that bends as three angles say. Along all of that his links are strung anew in every frame.
 *
 *   wyrmbite      his neck goes back in an S over his shoulders, and is let go; what he has got, he shakes
 *   sunbreath     the light goes round him, link by link, up his neck, and out between his teeth
 *   tailwheel     he sits down on the sun with his feet drawn up, and goes round on it like a top
 *   wingbeat      up on his hind legs, both fans wide; and down, and they come together in front of him
 *   fallingworks  he tries to unwind: he is drawn out as long as he will go and calls the roof down; and springs back
 *   the Twelve Strokes (src/data/bossSpecials.js): he is the hand of the clock, neck, spring and tail in one line
 *
 * Left alone he looks round into his own coils and breathes on what is there, and lays his cheek to it; tries to unwind, and cannot; opens his fans
 * and cools himself; and nods off, until it ticks. At the end the spring goes. The coils fall open, the sun comes up out of them, and he watches it
 * go, and puts his head down: unwound at last.
 */
const { sin, cos, abs, max, min, floor, exp, PI, atan2, sqrt } = Math;
const TAU = PI * 2;
const V = AURONAX;
const ALWAYS = { test: () => true };
/** When his legs are at something other than going somewhere; and when he is off the ground. */
const AT_IT = /wind|wyrmbite|sunbreath|tailwheel|wingbeat|fallingworks|twelvestrokes|recover/;
const ALOFT = { test: (st) => st === 'twelvestrokes' };
const SIDES = [1, -1];
const wrap = (a) => atan2(sin(a), cos(a));

/** How many links there are to his neck, his coil and his tail; the last of the tail are of the slighter kind. */
const COUNT = { neck: 10, coil: 35, stout: 6, slight: 15 };
const TURNS = 2;
/** How far out the coil stands from the line through it, as he is at rest. */
const WIDE = 19;
/** The blades of a fan, from the first of them: how long. */
const FAN = [1, 1, 0.97, 0.92, 0.86, 0.79, 0.71, 0.62];
const RAYS = 13;

/** What of him comes to the floor when he lies down: his breast, and the under side of his hips. */
const KEEL = (p) => [[p.chest, 0, -11 * U, 6 * U, U], [p.chest, 0, -11 * U, -4 * U, U], [p.hips, 0, -10 * U, 0, U]];

export function buildAuronax() {
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const heart = fire.clone();
  const form = auronaxForm();
  const { mat, joint } = hangForm(form, U, undefined, fire);
  const bright = hangForm(form, U, mat, heart).joint;
  const root = new THREE.Group();
  const from = (at, base, side = 1) => [at[0] * side - base[0], at[1] - base[1], at[2] - base[2]];
  const flip = ([x, y, z], side) => [x * side, y, z];
  const pairOf = (parent, id, at, base) => SIDES.map((side, i) => Object.assign(joint([parent].flat()[i] || parent, from(at, Array.isArray(parent) ? flip(base, side) : base, side), `${id}${side > 0 ? 'L' : 'R'}`), { side }));
  const chest = joint(root, V.chest, 'chest');
  const hips = joint(root, V.hips, 'hips');
  const middle = joint(root, V.sun);
  const sun = bright(middle, [0, 0, 0], 'sun');
  const shell = joint(middle, [0, 0, 0], 'shell');
  const belt = joint(middle, [0, 0, 0], 'belt');
  const head = joint(root, [0, 90, 60], 'head');
  const jaw = joint(head, V.jaw, 'jaw');
  const lids = joint(head, V.lid, 'lids');
  // They turn to the side first, and then up or down.
  for (const g of [chest, hips, head]) g.rotation.order = 'YXZ';
  const sting = joint(root, [0, 6, -150], 'sting');
  const arms = pairOf(chest, 'arm', V.arm, V.chest);
  const fores = pairOf(arms, 'fore', V.fore, V.arm);
  const paws = pairOf(fores, 'paw', V.paw, V.fore);
  const thighs = pairOf(hips, 'thigh', V.thigh, V.hips);
  const shanks = pairOf(thighs, 'shank', V.shank, V.thigh);
  const hocks = pairOf(shanks, 'hock', V.hock, V.shank);
  const toes = pairOf(hocks, 'toes', V.toes, V.hock);
  const wings = SIDES.map((side) => {
    const base = joint(chest, flip(V.wing, side));
    const arm = joint(base, [0, 0, 0], side > 0 ? 'wingL' : 'wingR');
    const wrist = joint(arm, [0, 0, -V.long], side > 0 ? 'wristL' : 'wristR');
    return { side, base, arm, wrist };
  });
  const strung = (id, n) => ['solid', 'glow'].map((k) => {
    const mesh = new THREE.InstancedMesh(form.geos[id][k], k === 'solid' ? mat : fire, n);
    mesh.name = id;
    mesh.castShadow = k === 'solid';
    mesh.frustumCulled = false;
    mesh.userData.sharedGeo = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40 * U, 0), 170 * U);
    if (k === 'glow') for (let i = 0; i < n; i++) mesh.setColorAt(i, WHITE);
    root.add(mesh);
    return mesh;
  });
  const links = strung('link', COUNT.neck + COUNT.coil + COUNT.stout);
  const slights = strung('slight', COUNT.slight);
  // What is lit of a blade, or of a ray, goes where the blade goes.
  const fans = (id, list, reach) => {
    const quills = hangQuills(root, form.geos[id].solid, mat, list, reach);
    const light = new THREE.InstancedMesh(form.geos[id].glow, fire, list.length);
    light.name = quills.mesh.name = id;
    light.userData.sharedGeo = true;
    light.instanceMatrix = quills.mesh.instanceMatrix;
    light.boundingSphere = quills.mesh.boundingSphere;
    root.add(light);
    return quills;
  };
  const blades = fans('blade', wings.flatMap((w) => FAN.map((size, i) => ({ joint: w.wrist, at: [(i - 3.5) * 0.9 * U * w.side, 0, -V.wrist * U], size, i, side: w.side }))), 190 * U);
  const crown = fans('ray', Array.from({ length: RAYS }, (_, i) => {
    const w = (i / (RAYS - 1) - 0.5) * 3.9;
    const lie = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -w, 'ZXY'));
    return { joint: head, at: [sin(w) * 6.6 * U, (V.crown[1] + cos(w) * 5.4 - 2) * U, V.crown[2] * U], lie, size: i & 1 ? 0.78 : 1.12, w, i };
  }), 190 * U);
  const cogs = hangQuills(root, form.geos.cog.solid, mat, [...SIDES.map((side) => ({ joint: chest, at: from([WINDOW.fore[0] * side - side * 1.2, WINDOW.fore[1], WINDOW.fore[2]], V.chest).map((v) => v * U), side })),
    ...SIDES.map((side) => ({ joint: hips, at: from([WINDOW.hind[0] * side - side * 1.2, WINDOW.hind[1], WINDOW.hind[2]], V.hips).map((v) => v * U), side }))], 190 * U);

  const legs = [
    ...arms.map((hip, i) => ({ hip, knee: fores[i], foot: paws[i], bend: -1, sole: V.sole * U, toe: 9 * U, heel: 5 * U, wide: 1 })),
    ...thighs.map((hip, i) => ({ hip, knee: shanks[i], foot: hocks[i], toes: toes[i], bend: 1, sole: V.hock[1] * U, toe: (V.toes[2] - V.hock[2]) * U, heel: 0, wide: 0.9 })),
  ];
  const parts = {
    chest, hips, middle, sun, shell, belt, head, jaw, lids, sting, wings, links, slights, blades, crown, cogs, fire, heart, eyes: head, bust: head, bustYaw: 0.46, bustRoom: 0.68,
    legs: legs.map((l) => l.hip), strikers: [{ node: jaw, kind: 'blade' }, { node: sting, kind: 'tail' }, ...wings.map((w) => ({ node: w.wrist, kind: 'blade' })), ...paws.map((node) => ({ node, kind: 'claw' }))],
  };
  parts.keel = KEEL(parts);
  const model = { root, body: chest, mat, tris: form.tris, parts };
  giveFeet(model, { legs, lift: 0.17, soft: 0.02, stride: 0.72, heels: false, roll: 0.8, hang: 0.25, busy: AT_IT, air: ALOFT });
  model.settle = settleFeet;
  // As he stands for his picture, and until he is first moved.
  const still = { model, auronax: { ...fresh(), works: 0, wag: 0 } };
  stand(still, 0, REST);
  model.walk.legs.forEach((L, i) => poseFoot(model, i));
  return model;
}
const WHITE = new THREE.Color(1, 1, 1);

/* ------------------------------------------------------------ how he may stand ------------------------------------------------------------ */

const FEET = ['lf', 'rf', 'lh', 'rh'];
/**
 * What moves of him, and how he stands at rest. Angles in radians, up being more; the rest in units.
 *   c, h      his chest and his hips: x y z from where they stand, p(itch) w (to his left) r(oll)
 *   n t       three angles each, at the root, the middle and the end of his neck and his tail; y and w the same to his left
 *   k         his head: p w r; jw jaw, li lids, ray how far the rays behind it stand up
 *   op        his fans, from shut to wide; al how much higher he holds them, up how far over his back, sw how far forward, tw turned to the air
 *   glow run  how bright the furnace is, and how far along him the light has got (0 his hips, 1 his teeth); size the sun's
 */
const REST = {
  cx: 0, cy: 0, cz: 0, cp: 0, cw: 0, cr: 0, hx: 0, hy: 0, hz: 0, hp: 0, hw: 0, hr: 0,
  n0: 0.5, n1: 1.2, n2: 0.4, y0: 0, y1: 0, y2: 0, kp: -0.08, kw: 0, kr: 0, jw: 0, li: 0.1, ray: 0.12,
  t0: -0.95, t1: -0.16, t2: 0.1, w0: 0, w1: 0, w2: 0,
  op: 0, al: 0, up: 0, sw: 0, tw: 0, glow: 0, run: -1, size: 0, shiver: 0, spin: 0, held: 0,
  ...Object.fromEntries(FEET.flatMap((f) => ['x', 'y', 'z', 't'].map((k) => [f + k, 0]))),
};

/* ------------------------------------------------------------ the line of him ------------------------------------------------------------ */

const fresh = () => ({ now: null, calm: 1, jolt: 0, spin: 0, turn: 0, lag: null, sag: still(), bounce: still(), wings: still(), heat: 0, far: V.chest[2] - V.hips[2] });
const still = () => ({ x: 0, v: 0 });
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _u = new THREE.Vector3();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
/** A point of a joint of his, in units of the model, and which way the joint has turned (0, 0, 1). */
const inRoot = (node, [x, y, z], to) => to.set(x * U, y * U, z * U).applyMatrix4(node.matrix).divideScalar(U);
const ahead = (node, to) => to.set(0, 0, 1).applyQuaternion(node.quaternion);
/** A curve through three angles: at the root, the middle and the end. */
const bend = (a, b, c, s) => a * (1 - 2 * s) * (1 - s) + 4 * b * s * (1 - s) + c * s * (2 * s - 1);

/** One link of his, from `a` to `b` (its head end), its back along `up`: `r` how thick. */
function put(meshes, i, a, b, up, r, long, heat) {
  _d.subVectors(b, a);
  const len = _d.length() || 1e-6;
  _d.divideScalar(len);
  _u.copy(up).addScaledVector(_d, -up.dot(_d)).normalize();
  _s.crossVectors(_u, _d);
  _s.multiplyScalar(r);
  _u.multiplyScalar(r);
  _d.multiplyScalar(len / long);
  _m.makeBasis(_s, _u, _d).setPosition((a.x + b.x) * 0.5 * U, (a.y + b.y) * 0.5 * U, (a.z + b.z) * 0.5 * U);
  meshes[0].setMatrixAt(i, _m);
  meshes[1].setMatrixAt(i, _m);
  meshes[1].setColorAt(i, _c.setRGB(heat, heat * min(1, 0.82 + 0.18 * heat), heat * min(1, 0.6 + 0.4 * heat)));
}

const MANY = 120;
const line = Array.from({ length: MANY + 1 }, () => ({ at: new THREE.Vector3(), up: new THREE.Vector3(), s: 0 }));
const [n0, n1] = [{ at: new THREE.Vector3(), up: new THREE.Vector3() }, { at: new THREE.Vector3(), up: new THREE.Vector3() }];
/** How wide the coil stands at `u` of the way through it, and how far round it has gone. */
const swell = (u) => ramp(0, 0.24, u) * (1 - ramp(0.76, 1, u));
const wound = (u) => TAU * TURNS * lerp(u, smooth(u), 0.6);

/** Winds the coil between `a` and `b`, `wide` across. `fall` is how far its rings have come down flat, 0 to 1. */
function coil(a, b, toA, toB, wide, twist, sag, fall) {
  _d.subVectors(b, a);
  const D = _d.length();
  _d.divideScalar(D);
  _u.copy(UP).addScaledVector(_d, -_d.y).normalize();
  _s.crossVectors(_u, _d);
  const [cf, sf] = [cos(fall * 1.45), sin(fall * 1.45)];
  let run = 0;
  for (let i = 0; i <= MANY; i++) {
    const u = i / MANY;
    const [q, w] = [1 - u, D * 0.9];
    const [h0, h1, h2, h3] = [(1 + 2 * u) * q * q, u * q * q * w, u * u * (3 - 2 * u), -u * u * q * w];
    const o = line[i];
    const th = wound(u) + lerp(twist[0], twist[1], u);
    const R = wide * swell(u);
    const [c, s] = [cos(th), sin(th)];
    const soft = sin(PI * u);
    o.up.copy(_u).multiplyScalar(c).addScaledVector(_s, s);
    o.at.copy(a).multiplyScalar(h0).addScaledVector(toA, h1).addScaledVector(b, h2).addScaledVector(toB, h3)
      .addScaledVector(_s, R * s + sag * soft).addScaledVector(_u, R * c * cf).addScaledVector(_d, -R * c * sf);
    if (fall) {
      o.at.y = lerp(o.at.y, 5.4 + 9.6 * sin(PI * clamp(u * 1.1 - 0.05, 0, 1)), fall);
      o.up.lerp(UP, fall * 0.8);
    }
    // What is under him there is his back, with the points on it.
    o.at.y = max(o.at.y, 5.4 + 5.4 * max(0, -o.up.y));
    if (i) run += o.at.distanceTo(line[i - 1].at);
    o.s = run;
  }
  return run;
}
/** Where on that line it is `s` along. */
let near = 0;
function lineAt(s, to) {
  while (near < MANY - 1 && line[near + 1].s < s) near++;
  const [a, b] = [line[near], line[near + 1]];
  const k = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
  to.at.lerpVectors(a.at, b.at, k);
  to.up.lerpVectors(a.up, b.up, k);
}
/** The spring keeps its length: how wide it stands with its ends `D` apart. */
const REACH = (() => {
  const at = (v, w) => new THREE.Vector3(v[0] + w[0], v[1] + w[1], v[2] + w[2]);
  const fwd = new THREE.Vector3(0, 0, 1);
  const [a, b] = [at(V.hips, V.fromHips), at(V.chest, V.fromChest)];
  return { long: coil(a, b, fwd, fwd, WIDE, [0, 0], 0, 0), D: a.distanceTo(b) };
})();
const across = (D) => WIDE * sqrt(max(0.05, (REACH.long ** 2 - D * D) / (REACH.long ** 2 - REACH.D ** 2)));

/** Strings his links along him as he stands, and puts his head and the end of his tail where they come to. `v` is his pose. */
function string({ root, parts: p }, v, B, { fall = 0, heat = () => 1, sway = 0 } = {}) {
  for (const g of [p.chest, p.hips]) g.updateMatrix();
  const [toA, toB] = [ahead(p.hips, new THREE.Vector3()), ahead(p.chest, new THREE.Vector3())];
  inRoot(p.hips, V.fromHips, _a);
  inRoot(p.chest, V.fromChest, _b);
  const D = _a.distanceTo(_b);
  const wide = across(D) * lerp(1, 1.12, fall);
  B.wide = wide;
  const long = coil(_a, _b, toA, toB, wide, [-v.hr, -v.cr], B.sag.x, fall);
  near = 0;
  lineAt(0, n0);
  for (let i = 0; i < COUNT.coil; i++) {
    lineAt(((i + 1) / COUNT.coil) * long, n1);
    put(p.links, i, n0.at, n1.at, n1.up, 1, LINK.long, heat(((i + 0.5) / COUNT.coil) * 0.7));
    n0.at.copy(n1.at);
  }
  // The sun hangs in the middle of it.
  _d.subVectors(_b, _a).normalize();
  (B.mid ||= new THREE.Vector3()).copy(_a).add(_b).multiplyScalar(0.5).addScaledVector(_s.crossVectors(UP, _d), B.sag.x);
  p.middle.position.copy(B.mid).multiplyScalar(U);

  inRoot(p.chest, V.neck, n0.at);
  const step = 5.1;
  for (let i = 0; i < COUNT.neck; i++) {
    const s = (i + 0.5) / COUNT.neck;
    const [pitch, yaw] = [bend(v.n0, v.n1, v.n2, s), bend(v.y0, v.y1, v.y2, s)];
    const c = cos(pitch);
    n1.at.set(n0.at.x + sin(yaw) * c * step, max(5, n0.at.y + sin(pitch) * step), n0.at.z + cos(yaw) * c * step);
    n1.up.set(-sin(yaw) * sin(pitch), c, -cos(yaw) * sin(pitch));
    put(p.links, COUNT.coil + i, n0.at, n1.at, n1.up, lerp(1.04, 0.82, s), LINK.long, heat(0.72 + 0.28 * s));
    n0.at.copy(n1.at);
  }
  p.head.position.copy(n0.at).multiplyScalar(U);
  p.head.rotation.set(-v.kp, v.kw, v.kr);

  inRoot(p.hips, V.tail, n0.at);
  const all = COUNT.stout + COUNT.slight;
  const lag = B.lag || [0, 0, 0];
  for (let i = 0; i < all; i++) {
    const s = (i + 0.5) / all;
    const pitch = bend(v.t0, v.t1, v.t2, s);
    const yaw = -(bend(v.w0, v.w1, v.w2, s) + bend(lag[0] * 0.4, lag[1] * 0.8, lag[2], s)) + sway * sin(s * 5 - (B.wag || 0)) * (0.2 + s);
    const c = cos(pitch);
    const l = i < COUNT.stout ? 5.6 : lerp(5, 3.7, (i - COUNT.stout) / COUNT.slight);
    const r = i < COUNT.stout ? lerp(0.96, 0.68, i / COUNT.stout) : lerp(1.06, 0.44, (i - COUNT.stout) / COUNT.slight);
    const thick = i < COUNT.stout ? LINK.r * r : SLIGHT.r * r;
    n1.at.set(n0.at.x + sin(yaw) * c * l, max(thick + 0.3, n0.at.y + sin(pitch) * l), n0.at.z - cos(yaw) * c * l);
    n1.up.set(-sin(yaw) * sin(pitch), c, cos(yaw) * sin(pitch));
    if (i < COUNT.stout) put(p.links, COUNT.coil + COUNT.neck + i, n1.at, n0.at, n1.up, r, LINK.long, heat(-0.3 * s));
    else put(p.slights, i - COUNT.stout, n1.at, n0.at, n1.up, r, SLIGHT.long, heat(-0.3 * s));
    if (i === all - 1) {
      _d.subVectors(n0.at, n1.at).normalize();
      _u.copy(UP).addScaledVector(_d, -_d.y).normalize();
      p.sting.quaternion.setFromRotationMatrix(_m.makeBasis(_s.crossVectors(_u, _d), _u, _d));
      p.sting.position.copy(n1.at).setY(max(n1.at.y, 3.2)).multiplyScalar(U);
    }
    n0.at.copy(n1.at);
  }
  for (const mesh of [...p.links, ...p.slights]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.boundingBox = null;
  }
  return root;
}

/* ------------------------------------------------------------ his attacks ------------------------------------------------------------ */

const DRAWN = { cz: -10, cy: -6, cp: 0.12, hz: 4, hy: -7, n0: 0.95, n1: 2.35, n2: -0.1, kp: -0.3, jw: 0.5, ray: 0.7, op: 0.24, al: 0.2, glow: 0.3, t0: -0.7, li: 0.25 };
const STRUCK = { cz: -8, cy: -17, cp: -0.14, hz: -8, hy: -5, hp: -0.06, n0: 0.72, n1: 0.06, n2: -1.35, kp: -1.08, jw: 1, ray: 0.5, op: 0.4, al: 0.1, sw: 0.2, t0: -0.45, t1: 0.02, lfz: 9, rfz: 7, li: 0 };
/** What he has got, he shakes. */
const SHAKES = { ...STRUCK, n0: 0.8, n1: 0.3, n2: -0.85, kp: -0.72, jw: 0.02 };
const WYRMBITE = [
  [-0.85, null], [-0.42, DRAWN], [-0.14, { ...DRAWN, cz: -13, cy: -8, n1: 2.5, n2: -0.2, jw: 0.95, li: 0.05 }], [-0.03, STRUCK, 'in'],
  [0.03, { ...STRUCK, cy: -18, n2: -1.45, kp: -1.18, jw: -0.05 }, 'in'],
  [0.17, { ...SHAKES, y1: 0.12, y2: 0.4, kw: 0.56, kr: 0.5 }], [0.31, { ...SHAKES, y1: -0.12, y2: -0.4, kw: -0.56, kr: -0.5 }],
  [0.44, { ...SHAKES, cy: -11, y2: 0.2, kw: 0.28, kr: 0.24 }], [0.95, null],
];
const FILLS = { cz: -4, cy: 3, cp: 0.24, hz: 3, hy: -6, n0: 1.05, n1: 1.75, n2: 1, kp: 0.2, jw: 0.05, ray: 0.7, op: 0.3, al: 0.24, up: 0.1, glow: 0.5, size: 0.06, run: 0.1, li: 0.4 };
const BREATH = { cz: 8, cy: -15, cp: -0.1, hz: 4, hy: -4, n0: 0.16, n1: 0, n2: -0.5, kp: -0.34, jw: 1, ray: 1, op: 0.5, al: 0.16, up: 0.1, sw: 0.25, glow: 1.1, run: 1.3, size: 0.1, lfz: 6, rfz: 5, t0: -0.6, t1: -0.02, li: 0 };
const SUNBREATH = [
  [-1.35, null], [-0.92, FILLS], [-0.3, { ...FILLS, cp: 0.3, cy: 5, n0: 1.2, n1: 1.95, n2: 1.2, kp: 0.42, ray: 1, op: 0.42, glow: 0.9, size: 0.14, run: 0.9, li: 0.6 }, 'io'],
  [-0.14, { ...FILLS, cp: 0.32, cy: 5, n0: 1.25, n1: 2.05, n2: 1.2, kp: 0.44, jw: 0.12, ray: 1, op: 0.42, glow: 1, size: 0.16, run: 1.05, li: 0.7 }],
  [0, BREATH, 'in'], [0.22, { ...BREATH, y1: 0.12, y2: 0.24, kw: 0.3 }], [0.55, { ...BREATH, y1: -0.12, y2: -0.24, kw: -0.3 }], [0.8, { ...BREATH, glow: 0.7, jw: 0.85 }], [1.3, null],
];
/** Down on the sun, his feet off the floor and his head tucked in at his own side. */
const SAT = { cx: 0, cy: -16, cz: -8, cp: 0.05, hy: -13, hz: 8, hp: -0.03, n0: 0.95, n1: 0.55, n2: -0.35, y0: 0.7, y1: 1.5, y2: 2.1, kp: -0.2, kw: 2.3, jw: 0, ray: 0, li: 0.55, held: 1, glow: 0.4, size: 0.1, up: -0.12,
  lfy: 13, rfy: 13, lhy: 11, rhy: 11, lfz: -7, rfz: -7, lhz: 6, rhz: 6, lft: 0.5, rft: 0.5, t0: -0.3, t1: 0, t2: 0.04 };
const TAILWHEEL = [
  [-1.2, null], [-0.78, { ...SAT, held: 0, lfy: 0, rfy: 0, lhy: 0, rhy: 0, lft: 0, rft: 0, cy: -13, hy: -10, w0: 0.4, w1: 1, w2: 1.5, spin: -0.3 }], [-0.5, { ...SAT, w0: 0.6, w1: 1.4, w2: 2.1, spin: -0.8 }], [-0.2, { ...SAT, w0: 0.65, w1: 1.5, w2: 2.3, spin: -1.15 }],
  // His tail goes over behind him on its way to the other side, and is never let out straight: the wheel is no wider than what it strikes.
  [-0.07, { ...SAT, w0: 0.45, w1: 0.5, w2: 0.2, t0: 0.3, t1: 0.5, t2: 0.4, spin: 0 }, 'in'], [0, { ...SAT, w0: 0.25, w1: -0.8, w2: -1.7, spin: 0.9 }, 'lin'], [0.3, { ...SAT, w0: 0.2, w1: -0.9, w2: -1.9, spin: TAU - 0.8 }, 'lin'], [0.55, { ...SAT, w0: 0.2, w1: -0.9, w2: -1.9, spin: TAU }, 'out'],
  [0.72, { ...SAT, held: 0, cy: -11, hy: -9, lfy: 0, rfy: 0, lhy: 0, rhy: 0, lft: 0, rft: 0, w0: 0.2, w1: -0.9, w2: -1.8, spin: TAU, li: 0.3 }], [1.25, { spin: TAU }],
];
const REARED = { cy: 30, cz: -19, cp: 0.86, hy: -9, hz: 3, hp: 0.4, n0: 1.75, n1: 1.35, n2: 0.35, kp: -0.12, jw: 0.45, ray: 1, op: 1, up: 0.55, sw: 0.35, al: 0.1, glow: 0.3, lfy: 33, rfy: 28, lfz: -9, rfz: -5, lft: 0.9, rft: 0.9, t0: -0.4, t1: 0, t2: 0.1 };
const CLAPPED = { cy: -9, cz: 7, cp: -0.12, hy: 1, hz: 2, n0: 0.35, n1: 0.7, n2: 0.1, kp: -0.12, jw: 0.8, ray: 0.8, op: 1, up: 0.28, sw: 2.3, al: -1.25, glow: 0.2, lfz: 5, rfz: 4, t0: -0.7, t1: -0.05 };
const WINGBEAT = [
  [-1.1, null], [-0.78, { cy: -9, cz: -5, cp: 0.05, hy: -9, n0: 0.3, n1: 0.9, n2: 0, op: 0.5, al: 0.1, sw: 0.2, ray: 0.5 }], [-0.36, REARED], [-0.14, { ...REARED, cy: 32, up: 0.72, sw: 0.2 }],
  [0, CLAPPED, 'in'], [0.16, { ...CLAPPED, up: 0.45, sw: 2.6, al: -1.4, cy: -11 }], [0.45, { ...CLAPPED, op: 0.7, up: 0.2, sw: 1.5, al: -0.6, cy: -5, jw: 0.2 }], [1, null],
];
const TIGHT = { cz: -11, cy: -9, cr: 0.3, hz: 10, hy: -9, hr: -0.3, n0: 0.25, n1: 1, n2: -0.3, kp: -0.4, jw: 0, ray: 0, op: 0, al: -0.05, li: 0.8, glow: 0.2 };
const LONG = { cz: 17, cy: 5, cp: 0.34, hz: -10, hy: -3, hp: -0.1, n0: 1.15, n1: 1.6, n2: 1.45, kp: 1, jw: 1, ray: 1, op: 0.85, up: 0.3, sw: 0.15, al: 0.05, li: 0, glow: 0.9, size: 0.1, shiver: 1, t0: -0.25, t1: 0.05, t2: 0.2, lfz: 7, rfz: 5, lhz: -5, rhz: -4 };
const FALLINGWORKS = [
  [-1.4, null], [-0.9, TIGHT], [-0.74, { ...TIGHT, cr: 0.36, hr: -0.36 }], [-0.5, LONG, 'out'], [-0.08, { ...LONG, cz: 19, kp: 1.06 }],
  [0.06, { ...TIGHT, cr: 0, hr: 0, cz: -6, hz: 7, cy: -11, hy: -8, kp: -0.2, n1: 1.2, li: 0.7, op: 0.3, jw: 0.2 }, 'in'], [0.5, { cy: -5, hy: -4, li: 0.4, op: 0.1, kp: -0.2 }], [1.3, null],
];
/** The hand of the clock: all of him in one line across the dial, his wings flat out and his feet laid back. */
const HAND = { cz: 17, cy: -2, hz: -15, hy: 2, n0: 0.16, n1: 0.04, n2: -0.14, kp: -0.16, jw: 0.9, ray: 1, t0: 0.12, t1: 0.02, t2: 0, op: 1, up: -0.12, sw: 0.05, glow: 1, run: 1.3, size: 0.12, li: 0, held: 1,
  lfy: 16, rfy: 16, lhy: 13, rhy: 13, lfz: -17, rfz: -17, lhz: -18, rhz: -18, lft: 1, rft: 1, lht: 0.9, rht: 0.9 };
const COILED = { cy: -15, cz: -9, hy: -13, hz: 8, n0: 0.5, n1: 1.15, n2: 0, kp: -0.2, jw: 0.1, ray: 0.8, op: 0.9, up: 0.5, sw: 0.3, glow: 0.7, size: 0.12, li: 0.3 };
const LANDED = { cy: -18, cz: 2, hy: -15, hz: 0, n0: 0.2, n1: 0.4, n2: -0.1, kp: -0.25, jw: 0.8, ray: 0.9, op: 1, up: -0.35, sw: 1, al: -0.3, glow: 0.4, lfx: 5, rfx: -5, lfz: 6, rfz: 6, lhx: 4, rhx: -4, t0: -0.4 };
const STROKES = [
  [-1.3, null], [-0.7, COILED], [-0.16, { ...COILED, cy: -17, hy: -15, up: 0.66, glow: 0.9 }], [0.04, HAND, 'out'], [1.3, HAND],
  [1.48, { ...HAND, cz: 4, hz: -3, cp: 0.3, n0: 0.9, n1: 0.7, n2: -0.4, kp: -0.5, up: 0.7, sw: 0.4, lfy: 6, rfy: 6, lhy: 4, rhy: 4, lfz: 2, rfz: 2, lhz: 0, rhz: 0, lft: 0, rft: 0, lht: 0, rht: 0 }],
  [1.65, LANDED, 'in'], [2, { ...LANDED, cy: -13, hy: -11, jw: 0.3, glow: 0 }], [3, null],
];
export const MOVES = { wyrmbite: { wind: 0.85, rows: WYRMBITE }, sunbreath: { wind: 1.35, rows: SUNBREATH }, tailwheel: { wind: 1.2, rows: TAILWHEEL }, wingbeat: { wind: 1.1, rows: WINGBEAT }, fallingworks: { wind: 1.4, rows: FALLINGWORKS } };

/* ------------------------------------------------------------ what he does with himself ------------------------------------------------------------ */

/** When he lets go of it again, trying to unwind; and when it ticks, and wakes him. */
export const BOING = 4.2;
export const TICK = 6.2;
/** Round to look into his own coils, from his left. */
const INTO = { cw: 0.14, n0: 0.8, n1: 0.95, n2: -0.6, y0: 0.7, y1: 1.7, y2: 2.9, kw: 3.85, kp: -0.6, ray: 0.05, li: 0.3 };
const DROWSY = { cy: -14, hy: -11, cz: -2, hz: 2, n0: 0, n1: 0.32, n2: -0.45, y0: 0.35, y1: 0.75, y2: 0.95, kw: 0.85, kp: -0.16, li: 1, ray: 0, t0: -0.55, t1: -0.05, t2: 0, w0: 0.3, w1: 0.9, w2: 1.5, op: 0, al: -0.1, glow: -0.35, lfz: 3, rfz: 3, lfx: 3, rfx: -3 };
const DRAWS = { cz: 20, cy: -3, cp: 0.05, hz: -13, hy: -4, n0: 0.7, n1: 0.95, n2: 0.45, kp: 0.12, jw: 0.12, li: 0.55, ray: 0.3, lfz: 9, rfz: 9, lhz: -8, rhz: -8, t0: -0.5, op: 0.1 };
const HABITS = [
  // He looks in at it, and breathes on it, and lays his cheek there.
  ['breathes', [[0, null], [1.2, INTO, 'io'], [1.9, { ...INTO, jw: 0.1, kp: -0.66 }], [2.3, { ...INTO, jw: 0.5, glow: 0.5, run: 1.2, kp: -0.7 }], [3.2, { ...INTO, jw: 0.45, glow: 0.4, run: 1.2, kp: -0.66 }], [3.7, { ...INTO, n2: -1.05, li: 0.9, kr: -0.5, kp: -0.42 }], [4.4, { ...INTO, n2: -1.05, li: 1, kr: -0.62, kw: 3.65, kp: -0.42 }], [5.2, { ...INTO, n2: -1.05, li: 1, kr: -0.45, kw: 4.05, kp: -0.42 }], [6, { ...INTO, li: 0.5 }], [7.4, null]]],
  // Feet out in front, feet out behind: and as far as it will go it goes, and no farther.
  ['unwinds', [[0, null], [0.8, { cz: -6, hz: 5, cy: -4, hy: -4, li: 0.5 }], [1.5, { ...DRAWS, cz: 10, hz: -6 }], [3, DRAWS, 'out'], [3.3, { ...DRAWS, shiver: 0.6 }], [BOING - 0.02, { ...DRAWS, cz: 22, hz: -15, shiver: 1, jw: 0.3, li: 0.9 }], [BOING + 0.1, { cz: -9, hz: 8, cy: -7, hy: -6, li: 0, ray: 0.9, n0: 0.6, n1: 1.5, lfz: 0, jw: 0.35 }, 'in'], [BOING + 0.5, { cy: -3, hy: -2, li: 0.05, ray: 0.6 }], [5.6, { y1: 0.3, y2: 0.5, kw: 0.8, kp: -0.3, li: 0.5 }], [6.4, { n1: 0.8, n2: 0, kp: -0.5, li: 0.7 }], [7.4, null]]],
  // It is hot work, sleeping round the sun.
  ['fans', [[0, null], [0.9, { op: 0.5, al: 0.1, sw: 0.4, kp: 0.05, li: 0.3 }], [1.6, { op: 1, up: 0.42, sw: 1.7, al: -0.35, n1: 1.35, n2: 0.6, kp: 0.16, jw: 0.2, li: 0.6, ray: 0.5 }], [4.6, { op: 1, up: 0.42, sw: 1.7, al: -0.35, n1: 1.35, n2: 0.6, kp: 0.16, jw: 0.24, li: 0.8, ray: 0.5 }], [5.6, { op: 0.1, al: 0.1, li: 0.4 }], [6.4, null]]],
  // He nods off, until it ticks.
  ['nods', [[0, null], [1.6, { ...DROWSY, cy: -8, hy: -6, li: 0.7 }, 'io'], [2.6, DROWSY, 'io'], [TICK, { ...DROWSY, n2: -0.5 }], [TICK + 0.12, { cy: -2, hy: -5, cp: 0.12, n0: 0.8, n1: 1.6, n2: 0.7, li: 0, ray: 1, jw: 0.2, op: 0.22, al: 0.2, kp: 0.1 }, 'snap'], [TICK + 1.1, { n0: 0.7, n1: 1.4, n2: 0.4, y2: 0.3, kw: 0.6, li: 0, ray: 0.7, op: 0.06 }], [TICK + 1.8, { n1: 1.3, y2: -0.3, kw: -0.6, li: 0.1, ray: 0.3 }], [TICK + 2.8, null]]],
];
export const AURONAX_KIND = { habits: HABITS, beat: { every: 14 } };
const { every: EVERY } = AURONAX_KIND.beat;

/* ------------------------------------------------------------ his pose ------------------------------------------------------------ */

/** Where each blade of a fan lies, from the bone back: shut, and open. */
const SHUT = (i) => -0.16 + 0.025 * i;
const WIDEOPEN = (i) => 1.98 - i * 0.27;
/** His wings as `v` has them; `flap` lifts them, `lag` holds the ends of them back. */
function spread(p, v, flap, lag) {
  p.wings.forEach((w, k) => {
    const s = w.side;
    const op = clamp(v.op * (k ? 0.97 : 1), 0, 1);
    const roll = lerp(0.42, 1.12, op) - v.up * lerp(0.4, 1, op) - flap;
    _q.setFromAxisAngle(UP, -v.sw * s);
    w.base.quaternion.copy(_q).multiply(_q.setFromAxisAngle(_u.set(0, 0, 1), -roll * s)).multiply(_q.setFromAxisAngle(UP, v.tw * s));
    const arm = lerp(0.2, 1.95, op) + v.al;
    const fore = lerp(2.72, 1.5, op) + v.al * 0.6;
    w.arm.rotation.x = arm;
    w.wrist.rotation.x = fore - arm;
    w.fore = fore;
  });
  for (const q of p.blades.quills) {
    // They open one after another, from the first, and shut from the last.
    const op = smooth(clamp(v.op * 1.36 - q.i * 0.05, 0, 1));
    q.turn.x = lerp(SHUT(q.i) + v.al * 0.6, WIDEOPEN(q.i) + v.al * 0.5, op) - p.wings[q.side > 0 ? 0 : 1].fore;
    q.turn.y = -lag * q.side * (0.4 + 0.1 * q.i) * op;
  }
}

/** Puts him as `v` says; `add` is what goes on in him besides. */
function stand(m, dt, v, { t = 0, surge = 0, sway = 0, bobA = 0, bobB = 0, rollA = 0, rollB = 0, flap = 0, lag = 0, trail = 0, lift = 0, sun = 1, away = null, fall = 0, heat, spin = 0.4 } = {}) {
  const { parts: p, root } = m.model;
  const B = m.auronax;
  const jerk = v.shiver * sin(t * 53) + B.jolt * 0.5 * sin(t * 47);
  p.chest.position.set(V.chest[0] + v.cx - sway + jerk * 0.4, V.chest[1] + v.cy + bobA + lift, V.chest[2] + v.cz + surge).multiplyScalar(U);
  p.hips.position.set(V.hips[0] + v.hx + sway * 0.8 - jerk * 0.3, V.hips[1] + v.hy + bobB + lift, V.hips[2] + v.hz - surge * 0.8).multiplyScalar(U);
  p.chest.rotation.set(-v.cp, v.cw, v.cr + rollA + jerk * 0.012);
  p.hips.rotation.set(-v.hp, v.hw, v.hr + rollB - jerk * 0.01);
  const sunk = under(root, p.keel, 0.03);
  if (sunk > 0) for (const g of [p.chest, p.hips]) g.position.y += sunk;

  string(m.model, v, B, { fall, heat, sway: trail });
  p.jaw.rotation.x = 0.72 * v.jw - 0.02;
  p.lids.rotation.x = lerp(-1.15, 0.5, clamp(v.li, 0, 1));
  p.head.updateMatrix();
  for (const q of p.crown.quills) {
    // Laid back along his neck, or stood up behind his head like a sunrise; the outer ones follow the ones in the middle.
    q.turn.x = lerp(0.1, 1.38, clamp(v.ray * 1.2 - abs(q.w) * 0.06, 0, 1.06));
    q.turn.y = 0.03 * sin(t * 1.7 + q.i);
  }
  spread(p, v, flap, lag);
  for (const q of p.cogs.quills) q.turn.x = B.works * q.side * (q.joint === p.chest ? 1 : -1.2);

  // The sun: held in the coil, or away out of it.
  p.middle.position.copy(away || B.mid).multiplyScalar(U);
  const room = min(1, (B.wide - 6) / 12.6);
  const big = clamp(sun * (1 + v.size), 0.02, 1.25) * (away ? 1 : room);
  p.sun.scale.setScalar(big);
  p.sun.rotation.set(t * 0.31, t * 0.5, 0);
  p.shell.scale.setScalar(max(0.02, room));
  p.belt.scale.setScalar(max(0.02, room));
  p.shell.rotation.set(0.42, B.works * spin, 0, 'ZXY');
  p.belt.rotation.set(0.5, -B.works * 0.7, 0.34, 'ZXY');
  p.blades.draw();
  p.crown.draw();
  p.cogs.draw();
}

/** His pose this frame. */
export function goes(m, dt, info, move) {
  const { parts: p, walk: W } = m.model;
  const { ctx, atk, s, enraged, windS } = info;
  const { hk = 0, lookSm: look = 0 } = ctx;
  const t = clock(m);
  const B = (m.auronax ||= { ...fresh(), works: 0, wag: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1.05, every: 4.4 });
  const { pace, run, a } = C;
  const keys = !m.special?.broken ? specialKeys(m, STROKES) : null;
  const calm = !atk && !keys && /^(idle|wander)$/.test(m.state || 'idle');
  B.calm += ((calm ? 1 : 0) - B.calm) * soon(dt, 3);
  B.jolt = max(hk, B.jolt - dt * 2.4);

  /* An attack, his great one, or one of his habits: all of them are runs of poses. */
  const G = glance(m, t, EVERY);
  const T = G.into * EVERY;
  if (calm) {
    if (T < 0.3) B.habit = HABITS[floor(G.what * 0.999 * (HABITS.length + 1))] || null;
  } else B.habit = null;
  let P;
  if (keys) {
    const [from, to, k] = keys;
    P = { ...REST, ...from };
    const next = { ...REST, ...to };
    for (const q in P) P[q] += (next[q] - P[q]) * k;
  } else P = move ? along(move.rows, REST, s, windS, move.wind) : B.habit ? along(B.habit[1], REST, T, 1, 1) : { ...REST };
  const own = move || keys ? 1 : ramp(0.6, 1, C.still);
  if (own < 1) for (const q in P) P[q] = REST[q] + (P[q] - REST[q]) * own;
  m.habit = !move && !keys && own > 0.5 && B.habit && T > 0.3 && T < B.habit[1].at(-1)[0] ? B.habit[0] : null;
  B.T = m.habit ? T : null;

  // After a hunter he goes low, with his head down and the rays of it up.
  const hunt = move || keys ? 0 : 1 - B.calm;
  P.cy -= 4 * hunt;
  P.hy -= 2.5 * hunt;
  P.n0 -= 0.12 * hunt;
  P.n1 -= 0.3 * hunt;
  P.n2 -= 0.18 * hunt;
  P.kp -= 0.06 * hunt;
  P.ray += 0.42 * hunt + 0.2 * enraged * (move ? 0.4 : 1);
  P.li += 0.12 * hunt;
  // (And his fans are up and half open over his back, for as long as he is not in a hurry.)
  P.op += lerp(0.44, 0.2, run) * hunt;
  P.up += lerp(0.34, 0.1, run) * hunt;
  P.sw += 0.12 * hunt;
  P.al += 0.1 * hunt;
  P.glow += 0.35 * enraged;

  const N = (B.now ||= { ...P });
  const k = soon(dt, move || keys ? 56 : 7);
  for (const q in P) if (q !== 'spin') N[q] += (P[q] - N[q]) * k;
  const v = { ...N };

  /* What goes on whatever he is at: his breath, his step, his looking about, and a blow that has landed on him. */
  const quiet = move || keys ? 0.25 : 1;
  const breath = C.breath * quiet;
  v.cz += 0.9 * breath;
  v.hz -= 0.6 * breath;
  v.cy += 0.5 * breath;
  const free = move || keys ? 0 : m.habit ? 0.12 : 1;
  v.y1 += (C.yaw * 0.5) * free;
  v.y2 += (C.yaw * 0.9) * free;
  v.kw += (C.yaw * 1.5) * free;
  v.n1 += 0.12 * C.high * free * B.calm;
  v.kp += 0.14 * C.high * free * B.calm - C.nod * 0.5;
  v.kr += C.tilt * 0.5 * free;
  v.n1 += 0.05 * breath + 0.06 * pace * sin(2 * a - 0.5);
  v.n2 -= 0.09 * pace * sin(2 * a - 0.5);
  v.jw += C.tired * 0.16 * (1 + C.breath) + 0.03 * (1 + C.breath) + B.jolt * 0.4;
  v.n1 += 0.5 * B.jolt;
  v.n2 += 0.35 * B.jolt;
  v.kp += 0.3 * B.jolt;
  v.kr += 0.4 * B.jolt * (m.hitSide || 1);
  v.cz -= 5 * B.jolt;
  v.ray += 0.6 * B.jolt;
  v.li = max(v.li, B.jolt * 0.8);
  // He blinks: one lid at a time would take too long.
  const wink = (t * 0.19 + 0.1 * sin(t * 0.37)) % 1;
  if (wink < 0.05) v.li = max(v.li, sin((wink / 0.05) * PI));

  /* The spring of him: let go, it goes on shaking for a while, along him and from side to side. */
  const stretch = N.cz - N.hz;
  B.was ??= stretch;
  B.bounce.v += clamp((stretch - B.was) / max(dt, 1e-3), -260, 260) * -0.2 * min(1, dt * 14);
  B.was = stretch;
  const ring = spring(B.bounce, 0, 230, 5.5, dt);
  v.cz += ring * 0.5;
  v.hz -= ring * 0.4;
  spring(B.sag, clamp((m.yawRate || 0) * 3 + 2.2 * pace * sin(a - 0.7), -6, 6), 70, 6, dt);

  /* His tail goes where he went, the end of it last. */
  const face = m.vyaw ?? m.yaw ?? 0;
  B.head ||= [face, face, face];
  B.lag = B.head.map((h, i) => {
    const off = clamp(wrap(h - face), -1.5, 1.5);
    B.head[i] = face + off * exp(-dt * [6, 3.2, 1.9][i]);
    return clamp(off, -1.1, 1.1);
  });
  B.wag = t * 1.1 + 2 * a;
  if (!move && !keys && !m.habit) v.w2 += 0.35 * sin(t * 0.5) * B.calm;

  /* The works turn, faster for an attack, and stick when he is struck. */
  B.works += dt * (0.5 + 1.1 * pace + 0.9 * enraged + 2.2 * max(0, v.glow)) * (1 - 0.9 * B.jolt);
  if (calm) B.works += wrap(t * 0.5 - B.works) * soon(dt, 1.2) * C.still;

  /* The furnace: a glow that breathes, a pulse that goes along him with his heart, and the light he sends up his neck. */
  const glow = 0.86 + 0.5 * v.glow + 0.06 * sin(t * 2.1) + 0.03 * sin(t * 19) * (1 + v.glow) - 0.3 * B.jolt;
  const beat = (t * 0.32) % 1.6;
  const heat = (at) => {
    const lit = v.run > -0.5 ? (at < v.run ? 0.5 + 0.7 * exp(-(((at - v.run) / 0.16) ** 2)) : -0.35) : 0;
    return max(0.25, glow + lit * clamp((v.run + 0.5) * 2, 0, 1) + 0.28 * exp(-(((at + 0.3 - beat) / 0.07) ** 2)));
  };
  p.fire.color.setRGB(glow, glow * 0.97, glow * 0.92);
  const hot = 0.94 + 0.22 * v.glow + 0.05 * sin(t * 2.1);
  p.heart.color.setRGB(hot, hot, hot);

  /* His wings beat when he is in the air, and fan when he is warm. */
  const flying = keys ? ramp(0, 0.05, m.special.s) * (1 - ramp(1.5, 1.65, m.special.s)) : 0;
  const cooling = m.habit === 'fans' ? ramp(1.5, 1.9, T) * (1 - ramp(4.2, 4.7, T)) : 0;
  const beatOf = flying * 0.34 * sin(t * 9) + cooling * 0.3 * sin((T - 1.5) * 5.2) + 0.02 * breath + 0.03 * pace * sin(2 * a) + (move === MOVES.wingbeat ? 0 : v.shiver * 0.03 * sin(t * 44));
  const lag = flying * 0.5 * cos(t * 9) + cooling * 0.42 * cos((T - 1.5) * 5.2);

  stand(m, dt, v, {
    t, surge: 2.4 * pace * sin(2 * a - 0.4), sway: C.roll * 14, bobA: 1.1 * pace * sin(2 * a), bobB: 1 * pace * sin(2 * a + 1.3), rollA: C.roll * 0.7, rollB: -C.roll * 0.7,
    flap: beatOf, lag, trail: 0.1 * pace + 0.035 * B.calm, heat,
  });

  /* His legs. */
  W.busy = m.habit ? ALWAYS : AT_IT;
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    L.held = v.held;
    L.lean = i < 2 ? 0 : 0.04 * hunt;
    L.tilt = i < 2 ? 0.9 * ramp(12, 24, v[`${f}y`]) : 0;
    poseFoot(m.model, i, v[`${f}x`] * U, v[`${f}y`] * U, v[`${f}z`] * U, v[`${f}t`]);
  });

  // The turn of him, going round on the sun, is as the attack has it at that moment: it has no weight to be late with.
  B.spin = P.spin;
  return { spin: P.spin };
}

/** Points of him in the model's own metres turned into the hall's: between his teeth, `out` units ahead of them; and the sun in him. */
function place(node, x, y, z, to) {
  node.updateWorldMatrix(true, false);
  return to.set(x * U, y * U, z * U).applyMatrix4(node.matrixWorld);
}
export const mouthIn = (m, out = 0, to = new THREE.Vector3()) => place(m.model.parts.head, V.mouth[0], V.mouth[1], V.mouth[2] + out, to);
export const sunIn = (m, to = new THREE.Vector3()) => place(m.model.parts.middle, 0, 0, 0, to);
export const tipIn = (m, to = new THREE.Vector3()) => place(m.model.parts.sting, 0, 0, -20, to);

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: the spring has gone, he is down, the coils have fallen open, the sun is out of them, it is away, his chin is on the floor, his eyes are shut; and the whole of it. */
export const DONE = { goes: 0.42, down: 1, open: 1.7, out: 1.5, away: 3.9, chin: 4.3, shut: 4.9, gone: 5.4 };
const CRIES = { ...REST, cy: 14, cz: -10, cp: 0.5, hy: -5, hz: 2, hp: 0.2, n0: 1.5, n1: 1.7, n2: 1.2, kp: 0.8, jw: 1, ray: 1, op: 0.8, up: 0.4, sw: 0.2, glow: 0.9, lfy: 14, rfy: 9, shiver: 0.5, li: 0, t0: -0.4 };
const FELL = { ...REST, cy: -27, cz: 13, cp: -0.02, hy: -24, hz: -9, n0: 0.35, n1: 0.7, n2: 0.2, kp: 0, jw: 0.3, ray: 0.3, op: 0.7, up: -0.6, sw: 0.1, al: -0.3, li: 0.4, t0: -0.3, t1: 0, t2: 0, lfx: 7, rfx: -7, lfz: 9, rfz: 4, lhx: 6, rhx: -6, lhz: 4, rhz: -2, w1: 0.3, w2: 0.7 };
/** He turns his head up after it. */
const WATCHES = { ...FELL, n0: 0.8, n1: 1.3, n2: 0.9, y0: 0.25, y1: 0.6, y2: 0.9, kw: 1.1, kp: 0.7, jw: 0.05, li: 0.1, ray: 0.5, op: 0.6, up: -0.8 };
const LAID = { ...FELL, n0: -0.2, n1: -0.24, n2: 0.02, y0: 0.2, y1: 0.45, y2: 0.55, kw: 0.62, kp: -0.02, kr: 0.05, jw: 0.02, li: 0.55, ray: 0, op: 0.62, up: -1.05, al: -0.4 };
const ENDS = [[0, REST], [0.34, CRIES, 'out'], [DONE.goes + 0.06, CRIES], [DONE.down, FELL, 'in'], [1.5, { ...FELL, li: 0.3 }], [2.3, WATCHES, 'io'], [3.2, { ...WATCHES, kp: 1, n2: 1.1 }], [DONE.chin, LAID, 'io'], [DONE.shut, { ...LAID, li: 1 }], [9, { ...LAID, li: 1 }]];
export function goesDown(m, dt, u, { sfx, safe }) {
  const { root, parts: p, walk: W } = m.model;
  const B = (m.auronax ||= { ...fresh(), works: 0, wag: 0 });
  const t = clock(m);
  root.rotation.set(0, 0, 0);
  root.position.set(0, 0, 0);
  const P = along(ENDS, REST, u, 1, 1);
  const N = (B.now ||= { ...REST });
  const k = soon(dt, 16);
  for (const q in P) N[q] += (P[q] - N[q]) * k;
  const v = { ...N };
  const side = m.deadSide || 1;
  for (const q of ['y0', 'y1', 'y2', 'kw', 'kr', 'w0', 'w1', 'w2']) v[q] *= side;
  B.jolt *= exp(-dt * 4);
  spring(B.sag, 0, 60, 5, dt);
  B.lag = (B.lag || [0, 0, 0]).map((q) => q * exp(-dt * 2));

  /* It rings, when it goes, and every coil of him with it; and they come down. */
  const twang = u > DONE.goes ? exp(-(u - DONE.goes) * 3.2) * sin((u - DONE.goes) * 34) : 0;
  v.cz += 7 * twang;
  v.hz -= 6 * twang;
  v.cy += 3 * twang * (u < DONE.down ? 1 : 0.3);
  const fall = smooth(clamp((u - DONE.goes - 0.1) / (DONE.open - DONE.goes - 0.1), 0, 1));
  B.works += dt * 9 * (1 - ramp(0.2, DONE.open, u)) ** 2;

  /* The sun is let go of. It comes up slowly, as if it had not expected to, and goes, and is a star. */
  const out = smooth(clamp((u - DONE.out) / (DONE.away - DONE.out), 0, 1));
  const mid = _p.copy(B.mid || _p.set(0, 40, 0));
  mid.y = max(mid.y, 12);
  mid.y += out ** 1.4 * 118 + (1 - fall) * 0;
  mid.x += side * 10 * sin(out * 2.4);
  const small = lerp(1, 0.1, out ** 1.2) * (1 - ramp(DONE.away - 0.1, DONE.away + 0.15, u));
  // Without it the furnace in him goes down, from the tail to the head.
  const heat = (at) => max(0.05, (1 + 0.6 * exp(-(((u - DONE.goes) / 0.3) ** 2))) * (1 - 0.95 * ramp(1.7 + 1.9 * (at + 0.3), 2.5 + 1.9 * (at + 0.3), u)));
  const dim = heat(0.6);
  p.fire.color.setRGB(dim, dim * 0.93, dim * 0.84);
  p.heart.color.setRGB(1, 1, 1);
  stand(m, dt, v, { t, fall, heat, sun: small, away: u > DONE.goes + 0.2 ? mid : null, trail: 0.03 * (1 - ramp(1, 3, u)), flap: 0.05 * twang });
  // What was round it stays where it was.
  if (u > DONE.goes + 0.2) {
    const left = 1 - ramp(DONE.out, DONE.out + 0.5, u);
    p.shell.scale.setScalar(max(0.01, left));
    p.belt.scale.setScalar(max(0.01, left));
  }
  W.legs.forEach((L, i) => {
    const f = FEET[i];
    L.held = 1;
    L.lean = 0;
    L.tilt = 0;
    poseFoot(m.model, i, v[`${f}x`] * U * (side < 0 && i < 2 ? 1 : 1), v[`${f}y`] * U, v[`${f}z`] * U, v[`${f}t`]);
  });

  const beat = (id, at, f) => {
    if (B[id] || u < at) return;
    B[id] = true;
    safe(f);
  };
  const g = m.game;
  beat('cried', 0.05, () => sfx(g, 130, 0.7, 'sawtooth', 0.16, -50));
  beat('went', DONE.goes, () => { sfx(g, 620, 0.9, 'triangle', 0.2, -520); sfx(g, 90, 0.5, 'square', 0.16, -30); g.shake(0.5); });
  beat('fell', DONE.down, () => {
    for (let i = 0; i < 9; i++) g.fx.dust(m.x + sin(i * 0.7) * 4, m.y, m.z + cos(i * 0.7) * 4, 4, 2.2, 0xb8a070);
    sfx(g, 44, 0.9, 'square', 0.22, -14);
    g.shake(0.7);
  });
  beat('left', DONE.out, () => sfx(g, 392, 1.6, 'triangle', 0.1, 392));
  beat('star', DONE.away, () => { sfx(g, 1568, 1.2, 'sine', 0.08, 0); });
  beat('sighed', DONE.chin, () => { g.fx.dust(m.x + sin(m.yaw) * 14, m.y, m.z + cos(m.yaw) * 14, 5, 1.4, 0xb8a070); sfx(g, 70, 1, 'triangle', 0.08, -30); });
  return t;
}
