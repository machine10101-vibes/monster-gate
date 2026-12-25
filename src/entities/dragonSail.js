import * as THREE from 'three';
import { GLOW } from './piratePaint.js';

/**
 * The wings of the great dragons (the Darksycle Dragon and Volcanum). The arm, the forearm and the hand are carved bones on joints; the four long fingers and
 * the skin between them are drawn afresh each frame from where those joints are, so a wing opens like a fan and closes
 * like one: the skin pulls tight on the way down, bellies with the air, and hangs in folds when it is shut.
 *
 * `W` is what one dragon's wing is made of: { arm, fore } the bones' lengths; `long`, `wide`, `shut` and `thick` the
 * fingers' lengths, how far each stands from the arm open and closed, and how stout they are; `flank` where the skin meets
 * the body, in the chest's own units; `web` and `apron` how finely it is divided between two fingers and from the last of
 * them to the body; `torn` how much of the hem is gone; `skin(at)` and `horn(at)` the colours of the skin and the fingers, with
 * GLOW on what burns: that is drawn in the wing's second material.
 *
 * `shape` says how a wing is held (WING_OPEN, WING_SHUT and anything between), in radians for the left wing:
 *   roll, sweep, raise   the shoulder, about its three axes      fold, hand   the elbow and the wrist, in the wing's own plane
 *   bend, tip            the elbow and the wrist out of it: below 0 they hang, above 0 the air pushes them up
 *   spread               the fingers, 0 closed to 1 wide         curl, billow the fingers' own bend, and the skin's belly
 */
export const WING_OPEN = { roll: 0, sweep: 0.12, raise: 0.2, fold: -0.42, hand: 0.36, bend: 0, tip: 0, spread: 1, curl: 0, billow: 0.3 };
export const WING_SHUT = { roll: -1.163, sweep: 0.343, raise: 1.189, fold: -2.125, hand: 2.85, bend: 0, tip: 0, spread: 0, curl: -0.1, billow: 0 };

/** Raised over him and spread, as a hawk stands over what it has caught: how he comes at a hunter. */
export const WING_HIGH = { roll: -0.62, sweep: 0.1, raise: 0.86, fold: -0.55, hand: 0.62, bend: 0.34, tip: -0.5, spread: 0.86, curl: -0.16, billow: 0.45 };

const SHAPE = Object.keys(WING_OPEN);
/** One way of holding a wing part way to another. */
export function wingBetween(a, b, k, out = {}) {
  for (const n of SHAPE) out[n] = a[n] + (b[n] - a[n]) * k;
  return out;
}

const U = 0.05;
const RAYS = 4;
const JOINTS = 10;

export const h1 = (i, s) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The cells of one wing: [which panel, u0, u1, v0, v1]. A few along the hem are torn away. */
const cellsOf = (W) => (W.cells ||= (() => {
  const out = [];
  for (let p = 0; p < RAYS; p++) {
    const [nu, nv] = p < RAYS - 1 ? W.web : W.apron;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const mid = Math.abs((i + 0.5) / nu - 0.5) * 2;
      if (j === nv - 1 && h1(i + p * 31, 41) < W.torn * (1 - mid * mid)) continue;
      out.push([p, i, j, nu, nv]);
    }
  }
  return out;
})());

function sailGeometry(W) {
  const cells = cellsOf(W);
  const QUADS = cells.length + RAYS * (JOINTS - 1) * 4;
  const g = new THREE.BufferGeometry();
  const color = new Float32Array(QUADS * 12);
  const index = [[], []];
  const c = new THREE.Color();
  let q = 0;
  const put = (hex, k = 1) => {
    c.setHex(hex & 0xffffff);
    for (let v = 0; v < 4; v++) color.set([c.r * k, c.g * k, c.b * k], (q * 4 + v) * 3);
    index[hex & GLOW ? 1 : 0].push(...[0, 1, 2, 0, 2, 3].map((n) => q * 4 + n));
    q++;
  };
  for (const [p, i, j, nu, nv] of cells) put(W.skin({ p, i, j, u: (i + 0.5) / nu, v: (j + 0.5) / nv }));
  for (let r = 0; r < RAYS; r++) for (let j = 0; j < JOINTS - 1; j++) for (let f = 0; f < 4; f++) put(W.horn({ r, j, f }), j & 1 ? 0.9 : 1.06);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(QUADS * 12), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(QUADS * 12), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(index.flat()), 1));
  if (index[1].length) index.reduce((at, list, i) => (g.addGroup(at, list.length, i), at + list.length), 0);
  // It moves every frame: one bound that holds it however it is held.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2.3 * W.long[0] * U);
  return g;
}

/** Both wings on the chest at (side * at[0], at[1], at[2]). `bones` hangs a carved arm, forearm or hand. */
export function hangWings(chest, at, bone, sailMat, W, lit) {
  return [-1, 1].map((side) => {
    const shoulder = new THREE.Group();
    const elbow = new THREE.Group();
    const wrist = new THREE.Group();
    shoulder.position.set(side * at[0] * U, at[1] * U, at[2] * U);
    elbow.position.x = side * W.arm * U;
    wrist.position.x = side * W.fore * U;
    for (const [g, id] of [[shoulder, 'wingArm'], [elbow, 'wingFore'], [wrist, 'wingHand']]) {
      const b = bone(id);
      b.scale.x = side;
      g.add(b);
    }
    elbow.add(wrist);
    shoulder.add(elbow);
    const geo = sailGeometry(W);
    const sail = new THREE.Mesh(geo, geo.groups.length ? [sailMat, lit] : sailMat);
    sail.castShadow = true;
    chest.add(shoulder, sail);
    return { side, shoulder, elbow, wrist, sail, W, held: { ...WING_OPEN } };
  });
}

/** Holds a wing as `shape` says. The skin follows when it is draped. */
export function holdWing(w, shape) {
  const s = w.side;
  Object.assign(w.held, shape);
  w.shoulder.rotation.set(shape.roll, s * shape.sweep, s * shape.raise);
  w.elbow.rotation.set(0, s * shape.fold, s * shape.bend);
  w.wrist.rotation.set(0, s * shape.hand, s * shape.tip);
}

/* ------------------------------------------------------------ the skin ------------------------------------------------------------ */

const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const ray = Array.from({ length: RAYS }, () => new Float32Array(JOINTS * 3));
const A = [0, 0, 0];
const B = [0, 0, 0];
const corner = Array.from({ length: 4 }, () => [0, 0, 0]);
const top = [0, 0, 0];
const up = [0, 0, 0];

/** Lifts the point at `o` in `a` until it is `off` clear of the ground. */
function rest({ n, d }, a, o, off) {
  const short = off - (n[0] * a[o] + n[1] * a[o + 1] + n[2] * a[o + 2] + d);
  if (short > 0) for (let i = 0; i < 3; i++) a[o + i] += n[i] * short;
}

function onRay(r, t, out) {
  const f = Math.min(JOINTS - 1.0001, Math.max(0, t) * (JOINTS - 1));
  const k = Math.floor(f);
  const u = f - k;
  const a = ray[r];
  for (let i = 0; i < 3; i++) out[i] = a[k * 3 + i] + (a[k * 3 + 3 + i] - a[k * 3 + i]) * u;
  return out;
}

/**
 * Draws the fingers and the skin of a wing where its joints now are. `ground` is the floor as the chest sees it, a plane
 * { n: [x, y, z], d }: what of the wing would hang below it lies on it.
 */
export function drapeWing(w, ground = null) {
  const { side, shoulder, elbow, wrist, sail, held, W: form } = w;
  shoulder.updateMatrix();
  elbow.updateMatrix();
  wrist.updateMatrix();
  const S = shoulder.position;
  _m.multiplyMatrices(shoulder.matrix, elbow.matrix);
  const E = [_m.elements[12], _m.elements[13], _m.elements[14]];
  _n.multiplyMatrices(_m, wrist.matrix);
  const e = _n.elements;
  const W = [e[12], e[13], e[14]];
  up[0] = e[4];
  up[1] = e[5];
  up[2] = e[6];
  const open = Math.max(0, Math.min(1, held.spread));
  for (let r = 0; r < RAYS; r++) {
    const a = ray[r];
    a.set(W);
    const step = (form.long[r] / (JOINTS - 1)) * U;
    for (let k = 1; k < JOINTS; k++) {
      const t = (k - 0.5) / (JOINTS - 1);
      const way = form.shut[r] + (form.wide[r] - form.shut[r]) * open + (t - 0.3) * (0.24 + 0.1 * r) * (0.35 + 0.65 * open);
      const lift = held.curl * t * 1.6;
      const x = side * Math.cos(way) * Math.cos(lift) * step;
      const y = Math.sin(lift) * step;
      const z = -Math.sin(way) * Math.cos(lift) * step;
      const o = k * 3;
      a[o] = a[o - 3] + e[0] * x + e[4] * y + e[8] * z;
      a[o + 1] = a[o - 2] + e[1] * x + e[5] * y + e[9] * z;
      a[o + 2] = a[o - 1] + e[2] * x + e[6] * y + e[10] * z;
      if (ground) rest(ground, a, o, 0.9 * U);
    }
  }
  const F = [side * form.flank[0] * U, form.flank[1] * U, form.flank[2] * U];
  const pos = sail.geometry.attributes.position.array;
  const nor = sail.geometry.attributes.normal.array;
  const slack = 1 - open;
  const armLen = form.arm / (form.arm + form.fore);
  const spot = (p, u, v, out) => {
    const belly = Math.sin(u * Math.PI);
    if (p < RAYS - 1) {
      const t = 0.03 + v * (0.97 - 0.2 * belly * (0.5 + 0.5 * open));
      onRay(p, t, A);
      onRay(p + 1, t, B);
      const air = belly * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.8) * (held.billow * 3.2 * open) * U;
      const pleat = slack * belly * (0.5 + v) * (p - 1) * 0.55 * U;
      for (let i = 0; i < 3; i++) out[i] = A[i] + (B[i] - A[i]) * u + up[i] * (air + pleat);
      return out;
    }
    // The skin from the arm to the flank: its four sides are the arm, the last finger, the hem and the body.
    for (let i = 0; i < 3; i++) {
      const s = i === 0 ? S.x : i === 1 ? S.y : S.z;
      top[i] = u < armLen ? s + (E[i] - s) * (u / armLen) : E[i] + (W[i] - E[i]) * ((u - armLen) / (1 - armLen));
    }
    onRay(RAYS - 1, v, A);
    onRay(RAYS - 1, 1, B);
    const hem = 1 - 0.2 * belly;
    const vv = v * hem;
    const air = belly * Math.sin(v * Math.PI * 0.85) * (held.billow * 4 * open) * U;
    const drop = slack * belly * v * 3.2 * U;
    const crease = slack * Math.sin(u * 19) * 0.55 * v * U;
    for (let i = 0; i < 3; i++) {
      const bottom = F[i] + (B[i] - F[i]) * u;
      // Straight from the arm to the hem, and out to where the last finger bows.
      const bow = W[i] + (A[i] - W[i]) * hem - (W[i] + (B[i] - W[i]) * vv);
      out[i] = top[i] + (bottom - top[i]) * vv + bow * u + up[i] * (air + crease) - (i === 1 ? drop : 0);
    }
    return out;
  };
  const point = (p, u, v, out) => {
    spot(p, u, v, out);
    if (ground) rest(ground, out, 0, 0.35 * U);
  };
  let o = 0;
  const quad = (a, b, c, d) => {
    const ux = c[0] - a[0];
    const uy = c[1] - a[1];
    const uz = c[2] - a[2];
    const vx = d[0] - b[0];
    const vy = d[1] - b[1];
    const vz = d[2] - b[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const p of [a, b, c, d]) {
      pos[o] = p[0];
      pos[o + 1] = p[1];
      pos[o + 2] = p[2];
      nor[o] = nx;
      nor[o + 1] = ny;
      nor[o + 2] = nz;
      o += 3;
    }
  };
  for (const [p, i, j, nu, nv] of cellsOf(form)) {
    // Wound so that the outside faces up on either wing.
    const [u0, u1] = side > 0 ? [i / nu, (i + 1) / nu] : [(i + 1) / nu, i / nu];
    point(p, u0, j / nv, corner[0]);
    point(p, u0, (j + 1) / nv, corner[1]);
    point(p, u1, (j + 1) / nv, corner[2]);
    point(p, u1, j / nv, corner[3]);
    quad(...corner);
  }
  for (let r = 0; r < RAYS; r++) {
    const a = ray[r];
    for (let k = 0; k < JOINTS - 1; k++) {
      const p = k * 3;
      let dx = a[p + 3] - a[p];
      let dy = a[p + 4] - a[p + 1];
      let dz = a[p + 5] - a[p + 2];
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      dx /= l;
      dy /= l;
      dz /= l;
      // Square to the finger: across the wing, and through it.
      const sx = dy * up[2] - dz * up[1];
      const sy = dz * up[0] - dx * up[2];
      const sz = dx * up[1] - dy * up[0];
      const h0 = form.thick(k / (JOINTS - 1)) * U;
      const h1b = (k === JOINTS - 2 ? 0.08 : form.thick((k + 0.75) / (JOINTS - 1))) * U;
      const lap = 0.25 * U;
      const at = (end, i, j, out) => {
        const h = end ? h1b : h0;
        const q = p + end * 3;
        const d = end ? lap : -lap;
        out[0] = a[q] + dx * d + (sx * i + up[0] * j) * h;
        out[1] = a[q + 1] + dy * d + (sy * i + up[1] * j) * h;
        out[2] = a[q + 2] + dz * d + (sz * i + up[2] * j) * h;
        return out;
      };
      for (const [i0, j0, i1, j1] of FACES) quad(at(0, i0, j0, corner[0]), at(1, i0, j0, corner[1]), at(1, i1, j1, corner[2]), at(0, i1, j1, corner[3]));
    }
  }
  sail.geometry.attributes.position.needsUpdate = true;
  sail.geometry.attributes.normal.needsUpdate = true;
}
const FACES = [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]];
