import * as THREE from 'three';
import { gearMaterial } from '../gearMesh.js';
import { meshGear } from '../humanoid.js';
import { forge, lerp, lit, met, prof, tone } from '../forgeKit.js';
import { C } from './castleKit.js';

/**
 * What Lord Sangrave is made of besides a man: the great cloak, which is a pair of wings shut, and the bats.
 *
 * The cloak is eight gores, four from each shoulder. Shut, they hang one over the next as cloth does, down to the floor;
 * as it opens they turn about the shoulder like the fingers of a bat's hand, and their edges meet from the floor to over
 * his head. Every gore is the same piece: black outside and red within, a silver bone down its outer edge with a claw
 * at the end of it, and it bends once on the way down.
 */
const { sin, abs, min, max, hypot, atan2, PI } = Math;
const LONG = 104;
const SPAN = 0.58;
const HINGE = 46;

const IN = [C.velvetMid, C.velvet, C.velvet, C.velvetLo, C.velvet, C.velvetMid, C.velvet];
const OUT = [0x34303c, C.cloth, C.clothLo, C.cloth, 0x34303c, C.cloth, C.clothLo];
/** One gore, its top at the origin, its bone straight down (below 0 in y), its skin away to -x; `part` 0 is above the bend. */
function sculptGore(part) {
  const f = forge({ K: 0.8, x: [-62, 8], y: [-116, 9], z: [-9, 9] });
  const at = (r, q) => -3 * sin(q * PI) * (r / LONG) - 1.4 * sin(r * 0.05);
  const [y0, y1] = part ? [-116, -HINGE + 1.4] : [-HINGE - 1.8, 9];
  f.fill(-61, y0, -8, 3, min(2, y1), 8, (x, y, z) => {
    const r = hypot(x, y), a = atan2(-x, -y);
    if (a < 0 || a > SPAN || r < 3) return null;
    const q = a / SPAN, hem = LONG * (1 - 0.2 * sin(q * PI) ** 0.7 - 0.05 * q), o = z - at(r, q);
    if (r > hem || abs(o) > 1.1) return null;
    if (hem - r < 1.5) return met(C.silverMid);
    // It falls in folds from the shoulder, darker toward the floor.
    const fold = Math.floor(q * 7 + 0.4 * sin(r * 0.07)), low = r > LONG * 0.62 ? 0.84 : 1;
    return o > 0 ? tone(IN[clampFold(fold)], low) : tone(OUT[clampFold(fold)], low * 1.1);
  });
  const bone = prof([0, 2.6], [0.1, 2], [0.6, 1.7], [1, 1.2]);
  const pts = [];
  for (let i = 0; i <= 16; i++) { const y = lerp(0, -LONG, i / 16); if (y >= y0 - 6 && y <= y1 + 6) pts.push([0.4, max(y0, min(y1, y)), at(-y, 0)]); }
  // Black bone, with a line of light down the edge of it.
  f.tube(pts, (t) => bone(-lerp(pts[0][1], pts[pts.length - 1][1], t) / LONG), (t, q, x) => met(x > 1.1 ? C.silverMid : 0x453e55), { curve: false });
  if (part) f.tube([[0.4, -LONG, at(LONG, 0)], [1.8, -LONG - 7, 0.4], [6, -LONG - 12, 2.2]], [1.8, 0.5], (t) => met(t > 0.4 ? 0xf8faff : C.silverMid));
  else {
    f.orb(0, 0, 0, 3.8, 3.8, 3.4, (dx, dy) => met(dy > 0 ? C.silverHi : C.silverMid));
    f.orb(0.4, -HINGE, at(HINGE, 0), 2.8, 2.8, 2.6, (dx, dy) => met(dy > 0 ? C.silverHi : C.silverMid));
  }
  return f.done();
}
const clampFold = (n) => max(0, min(6, n));

const made = new Map();
const cast = (key, sculpt) => {
  if (!made.has(key)) {
    const g = meshGear(sculpt(), gearMaterial());
    g.traverse((q) => { if (q.isMesh) q.userData.sharedGeo = true; });
    made.set(key, g);
  }
  return made.get(key).clone(true);
};

/** The cloak, hung on `H` (the hunter's rig, src/entities/humanoid.js). Returns its two sides for `drapeWings`. */
export function nightCloak(H) {
  const U = 0.015;
  return [-1, 1].map((side) => {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    root.position.set(side * 9 * U, H.capeG.position.y - 1 * U, H.capeG.position.z - 5 * U);
    const flip = new THREE.Group();
    flip.scale.x = side;
    root.add(flip);
    const gores = [0, 1, 2, 3].map((i) => {
      const g = new THREE.Group();
      g.scale.setScalar([0.96, 1, 0.98, 0.86][i]);
      // The outer ones lie over the inner.
      g.position.z = -i * 0.026;
      g.add(cast('gore0', () => sculptGore(0)));
      const low = new THREE.Group();
      low.position.y = -HINGE * U;
      const hem = cast('gore1', () => sculptGore(1));
      hem.position.y = HINGE * U;
      low.add(hem);
      g.add(low);
      flip.add(g);
      return { g, low };
    });
    H.upper.add(root);
    return { side, root, gores };
  });
}

/** Where the gores go when he shuts it: one behind, one at the arm, two across the front of him. x, y, z, turn, slant. */
const SHUT = [[0.06, 0, 0, 0.5, 0.12], [0.24, 0.02, 0.1, 1.4, 0.2], [0.27, 0.06, 0.38, 2.35, 0.34], [0.2, 0.1, 0.62, 2.85, 0.62]];

/**
 * Lays the cloak: `open` 0 hangs, 1 is as wide as it goes, -1 is shut round in front of him. `lean` is his own, which
 * it does not share; `go` how fast he walks (0 to 1), `t` the clock and `c` his stride.
 */
export function drapeWings(wings, { open = 0, lean = 0, go = 0, t = 0, c = 0, spread = 1 }) {
  const wide = max(0, open), shut = max(0, -open);
  for (const { side, root, gores } of wings) {
    root.rotation.x = (0.02 - lean * 0.92 + go * 0.2) * (1 - wide * 0.75) * (1 - shut * 0.4) - wide * 0.12 + shut * 0.1;
    root.rotation.y = side * (0.06 - wide * 0.24);
    gores.forEach(({ g, low }, i) => {
      const hang = 0.03 + i * 0.115, fan = 0.42 + i * 0.56, [x, y, z, turn, round] = SHUT[i];
      const breath = sin(t * 1.4 + i * 0.7 + side * 0.4) * 0.018 + sin(c + i * 0.6) * 0.04 * go;
      g.rotation.z = (lerp(lerp(hang, fan, wide), round, shut) + breath) * spread;
      g.position.set(shut * x, shut * (y + (side < 0 && i > 1 ? 0.12 : 0)), -i * 0.026 + shut * (z + (side < 0 ? 0.03 : 0)));
      g.rotation.y = -shut * turn;
      g.rotation.x = wide * (0.1 - i * 0.07) + sin(t * 1.9 - i * 0.8) * 0.02 * (1 + wide);
      // The hem is always a little behind.
      low.rotation.x = 0.07 + go * 0.2 + sin(t * 1.4 - 0.9 + i * 0.7) * 0.05 + sin(c - 0.9 + i) * 0.07 * go - wide * 0.16 - shut * 0.1 - lean * 0.12;
    });
  }
}

/* ------------------------------ the bats ------------------------------ */

const EYE = lit(0xff4a50);
/** Flying to +z, its wings at the top of the stroke or the bottom of it: a hand of long fingers with skin between. */
function sculptBat(lift) {
  const f = forge({ K: 1, x: 19, y: [-12, 16], z: [-12, 12] });
  const fur = (dx, dy) => (dy > 0.3 ? 0x574a62 : 0x2e2638);
  const rise = (u) => lift * 11 * sin(u * 1.9);
  const lead = (u) => 2.6 + 4.4 * sin(min(1, u / 0.42) * PI / 2) - max(0, u - 0.42) * 9;
  // The skin, scalloped behind between three fingers.
  f.fill(-18, -11, -11, 18, 15, 9, (x, y, z) => {
    const u = abs(x) / 18, o = y - rise(u);
    if (u < 0.07 || u > 1 || abs(o) > 0.75 + 0.8 * abs(lift)) return null;
    const front = lead(u), k = (u * 3) % 1, back = -8.6 * (1 - u ** 2.4) - 1 + 4.4 * sin(k * PI) + u * u * 3;
    if (z > front || z < back) return null;
    if (front - z < 1.1) return 0x5c5070;
    return o > 0 ? 0x3a3146 : 0x9c1a2c;
  });
  f.orb(0, -0.4, -0.6, 3, 3, 5.2, fur, 2.2);
  f.orb(0, 0.8, 5.6, 3, 2.8, 2.7, fur, 2.2);
  for (const k of [-1, 1]) {
    f.tube([[k * 1.8, 2.4, 5], [k * 3.4, 7.4, 4.4]], [1.7, 0.4], 0x7a6c8a, { curve: false });
    f.orb(k * 1.4, 1.4, 8, 1, 0.9, 0.9, () => EYE);
  }
  return f.done({ size: 0.034 });
}
export const batUp = () => cast('batUp', () => sculptBat(0.85));
export const batDown = () => cast('batDown', () => sculptBat(-0.6));

/** Whether a bat is on its up-stroke at `s`, for the one numbered `i`. */
export const beats = (i, s) => sin(s * 34 + i * 1.7) > 0;

/** `n` bats that can be in the hall at once, drawn as one thing of each kind. `fly` sets them. */
export function swarm(n) {
  const root = new THREE.Group();
  [batUp(), batDown()].forEach((model, kind) => {
    model.updateMatrixWorld(true);
    model.traverse((q) => {
      if (!q.isMesh) return;
      const I = new THREE.InstancedMesh(q.geometry, q.material, n);
      I.frustumCulled = false;
      I.count = 0;
      I.userData = { kind, at: q.matrixWorld.toArray(), sharedGeo: true };
      root.add(I);
    });
  });
  return root;
}
const one = new THREE.Object3D();
one.rotation.order = 'YXZ';
const [M, AT] = [new THREE.Matrix4(), new THREE.Matrix4()];
/** Set `n` of a swarm at `s`: place(i, o) puts the object where that bat is, turned as it flies, and says its size. */
export function fly(root, n, place, s) {
  const count = [0, 0];
  for (let i = 0; i < n; i++) {
    const size = place(i, one);
    if (!(size > 0.01)) continue;
    one.scale.setScalar(size);
    one.updateMatrix();
    const kind = beats(i, s) ? 0 : 1;
    for (const I of root.children) if (I.userData.kind === kind) I.setMatrixAt(count[kind], M.multiplyMatrices(one.matrix, AT.fromArray(I.userData.at)));
    count[kind]++;
  }
  for (const I of root.children) {
    I.count = count[I.userData.kind];
    I.instanceMatrix.needsUpdate = true;
  }
}
