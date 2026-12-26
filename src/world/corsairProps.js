import { hash3, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { cross, go, lerp3, unit } from './cutKit.js';
import { crate, flame, lantern, sack, skull, wheel, BRASS_C, IRON_C, IRON_DARK } from './furnish.js';
import { cane, feather, fish, footing, lash, pole, CANE, CORD, POLE } from './tribeKit.js';

/**
 * The corsairs' gear, for their beaches, camps and landings: guns on ship's trucks and on field wheels, shot in a garland,
 * coils of rope, anchors, a net hung to dry, torches, lamp posts, tall flags, cargo under a tarpaulin, sawn planks, an open
 * chest and the skulls they set up as a warning. Built with the Joiner and furnish.js.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const WOOD = [0x9a6c3f, 0x8a5e35, 0xa5774a, 0x7f5530];
const TAR = [0x5e3d22, 0x4f3220, 0x6b4627];
const GUN = 0x34383f;
const RUST = [0x5a3f34, 0x6a4430, 0x4a3a34];
const LIGHT = 0xffc860;
const BONES = 0xe6e0cc;

const ring = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
const glowing = (seed) => {
  const G = new Joiner(seed + 500);
  G.foot = 1;
  G.vary = 0;
  return G;
};
/** A flat board of outline `P` ([x, y] pairs, convex) standing between z0 and z1. */
function cheek(K, P, z0, z1, color) {
  const c = P.reduce((v, p) => [v[0] + p[0] / P.length, v[1] + p[1] / P.length], [0, 0]);
  K.next();
  K.of(SKIN.WOOD, [1, 0, 0]);
  for (const [z, o] of [[z1, 1], [z0, -1]]) K.face(P.map(([x, y]) => [x, y, z]), [0, 0, o], color, { rims: P.map(() => 1) });
  P.forEach((p, k) => {
    const q = P[(k + 1) % P.length];
    K.face([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], [(p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1], 0], shade(color, 1.1));
  });
  K.of();
}

/** A gun's barrel along `dir` from its knob at `o`: `len` long, `r` through at the breech. */
function gunBarrel(K, o, dir, len, r, bands = null) {
  const L = (t) => len * t;
  const b = bands ?? shade(GUN, 1.2);
  const st = bands ? SKIN.BRASS : SKIN.IRON;
  K.turn(o, dir, [[0, 0], [r * 0.34, L(0.012), GUN], [r * 0.4, L(0.035), GUN], [r * 0.2, L(0.06), GUN], [r * 0.86, L(0.085), GUN], [r * 1.08, L(0.1), b, st], [r * 1.08, L(0.135), b, st], [r, L(0.15), GUN], [r * 0.95, L(0.38), GUN], [r * 1.03, L(0.39), b, st], [r * 1.03, L(0.425), b, st], [r * 0.86, L(0.44), GUN], [r * 0.7, L(0.9), GUN], [r * 0.92, L(0.96), b, st], [r * 0.86, L(1), b, st], [r * 0.46, L(1), shade(GUN, 0.8)], [r * 0.42, L(0.93), 0x0c0d10, SKIN.DARK], [0, L(0.93), 0x08090b, SKIN.DARK]], { sides: 10, stuff: SKIN.IRON });
}

/** A ship's gun on its truck carriage, tackle and all. */
function shipGun() {
  const K = new Joiner(401);
  const y = 0.6;
  gunBarrel(K, [-1.25, y - 0.02, 0], [1, 0.03, 0], 2.5, 0.235);
  K.rod([0.02, y + 0.01, -0.36], [0.02, y + 0.01, 0.36], 0.065, GUN, { sides: 6, stuff: SKIN.IRON });
  // Stepped cheeks, iron over the trunnions.
  const P = [[-0.98, 0.2], [0.42, 0.2], [0.42, 0.56], [0.26, 0.62], [-0.18, 0.62], [-0.98, 0.34]];
  for (const s of [-1, 1]) {
    cheek(K, P, s > 0 ? 0.24 : -0.36, s > 0 ? 0.36 : -0.24, WOOD[s > 0 ? 0 : 1]);
    K.box(-0.12, 0.615, s * 0.23, 0.18, 0.67, s * 0.37, IRON_C, { stuff: SKIN.IRON });
    K.turn([-0.45, 0.4, s * 0.36], [0, 0, s], [[0.05, 0], [0.05, 0.03, IRON_C], [0, 0.03, IRON_C]], { sides: 6, stuff: SKIN.IRON });
  }
  K.box(-0.96, 0.22, -0.24, -0.78, 0.33, 0.24, TAR[0], { stuff: SKIN.WOOD });
  K.box(0.22, 0.22, -0.24, 0.4, 0.42, 0.24, TAR[0], { stuff: SKIN.WOOD });
  // The quoin under the breech.
  K.next();
  K.of(SKIN.WOOD).hexa([[-1.0, 0.33, -0.12], [-0.5, 0.33, -0.12], [-0.5, 0.33, 0.12], [-1.0, 0.33, 0.12], [-1.0, 0.42, -0.12], [-0.5, 0.36, -0.12], [-0.5, 0.36, 0.12], [-1.0, 0.42, 0.12]], WOOD[2]);
  K.of();
  // Four wooden trucks.
  for (const x of [-0.72, 0.24]) {
    K.rod([x, 0.2, -0.5], [x, 0.2, 0.5], 0.05, TAR[1], { sides: 6, stuff: SKIN.WOOD });
    for (const s of [-1, 1]) K.turn([x, 0.2, s * 0.36], [0, 0, s], [[0.2, 0.01], [0.205, 0.11, (j) => shade(WOOD[1], 0.9 + (j % 2) * 0.08), SKIN.WOOD], [0.075, 0.115, WOOD[0], SKIN.END], [0.06, 0.13, IRON_C, SKIN.IRON], [0.05, 0.13, IRON_C, SKIN.IRON]], { sides: 10, smooth: false });
  }
  // The breeching rope, round the knob and through the rings.
  K.line([[0.1, 0.05, 0.62], [-0.2, 0.08, 0.55], [-0.45, 0.4, 0.4], [-0.95, 0.5, 0.3], [-1.19, 0.575, 0.08], [-1.19, 0.575, -0.08], [-0.95, 0.5, -0.3], [-0.45, 0.4, -0.4], [-0.2, 0.07, -0.47]], 0.03, CORD, { sides: 4 });
  return pieces(K);
}

/** A field gun: tall spoked wheels, brass bands, its trail resting on the ground. */
function fieldGun() {
  const K = new Joiner(402);
  gunBarrel(K, [-1.14, 0.62, 0], [1, 0.085, 0], 2.38, 0.215, BRASS_C);
  const [x, y] = [-0.44, 0.5];
  K.rod([x, y, -0.6], [x, y, 0.6], 0.05, IRON_DARK, { sides: 6, stuff: SKIN.IRON });
  for (const s of [-1, 1]) {
    K.in([x, y, s * 0.5], 0, () => wheel(K, { r: 0.5, wide: 0.1, spokes: 7, wood: WOOD[0], hub: 0.1 }));
    cheek(K, [[-0.86, 0.42], [-0.5, 0.36], [0.12, 0.5], [0.12, 0.66], [-0.1, 0.74], [-0.34, 0.74]], s > 0 ? 0.2 : -0.31, s > 0 ? 0.31 : -0.2, WOOD[s > 0 ? 1 : 0]);
    K.box(-0.16, 0.73, s * 0.19, 0.04, 0.785, s * 0.32, IRON_C, { stuff: SKIN.IRON });
  }
  K.rod([-0.06, 0.715, -0.33], [-0.06, 0.715, 0.33], 0.055, GUN, { sides: 7, stuff: SKIN.IRON });
  // The trail, its shoe and lifting rings.
  K.bar([-0.2, 0.5, 0], [-1.3, 0.09, 0], 0.26, 0.17, WOOD[2], { up: UP, stuff: SKIN.WOOD, to: [0.8, 0.9] });
  K.bar([-1.12, 0.16, 0], [-1.38, 0.05, 0], 0.27, 0.2, IRON_C, { up: UP, stuff: SKIN.IRON, to: [0.8, 0.5] });
  for (const s of [-1, 1]) K.turn([-1.1, 0.2, s * 0.13], [0, 0, 1], [[0.05, -0.012], [0.075, -0.012, IRON_DARK], [0.075, 0.012, IRON_DARK], [0.05, 0.012, IRON_DARK]], { sides: 7, stuff: SKIN.IRON, smooth: false });
  // Rammer and bucket hung along it.
  K.rod([-1.0, 0.36, 0.24], [0.3, 0.62, 0.36], 0.018, WOOD[2], { sides: 5, stuff: SKIN.WOOD });
  K.rod([0.3, 0.62, 0.36], [0.44, 0.648, 0.373], 0.055, 0xd8cdb0, { sides: 7, stuff: SKIN.CLOTH });
  return pieces(K);
}

export function buildCannons() {
  return [shipGun(), fieldGun()];
}

/** Shot stacked in a wooden garland. */
export function buildCannonPile() {
  const K = new Joiner(403);
  K.boards([-0.56, 0.1, 0.5], [1.12, 0, 0], [0, 0, -1.0], 4, 0.05, (k) => WOOD[k % 4]);
  for (const s of [-1, 1]) {
    K.box(-0.6, 0, s * 0.48, 0.6, 0.18, s * 0.6, TAR[0], { stuff: SKIN.WOOD });
    K.box(s * 0.48, 0.001, -0.48, s * 0.59, 0.17, 0.48, TAR[2], { stuff: SKIN.WOOD, skip: 'nf' });
    for (const x of [-0.5, 0.5]) K.box(x - 0.04, 0.02, s * 0.6, x + 0.04, 0.16, s * 0.612, IRON_C, { stuff: SKIN.IRON });
  }
  const r = 0.165;
  for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) for (let j = 0; j < 3 - l; j++) {
    if (l === 0 && i === 1 && j === 1) continue;
    const o = (l - 2) * r;
    K.orb([o + i * r * 2, 0.105 + r + l * r * 1.42, o + j * r * 2], r, shade([0x3a3e46, 0x343840, 0x443f40][(i + j * 2 + l) % 3], 1), { rows: 5, sides: 9, stuff: SKIN.IRON });
  }
  return [pieces(K)];
}

/** Rope laid down in fakes, one turn over another: `layers` high, its end thrown out to +x. */
function coil(seed, layers, tones) {
  const K = new Joiner(403 + seed);
  const t = 0.05;
  const per = 12;
  for (const [r, up] of [[0.4, layers], [0.3, layers - 1]]) {
    const n = per * up;
    K.line(Array.from({ length: n + 1 }, (_, k) => {
      const a = (k / per) * TAU + seed;
      const y = t * 0.95 + Math.max(0, k / per - 0.4) * t * 1.75;
      return ring(a, r + (hash3(k, up, seed, 790) - 0.5) * 0.03 - (k / n) * 0.02, y);
    }), t, (u) => tones[Math.floor(u * up * 2) % 2], { sides: 4, ends: true });
  }
  K.line([[0.36, t, 0.16], [0.45, t, -0.02], [0.52, t, -0.18], [0.46, t, -0.3], [0.5, t, -0.42]], t, tones[0], { sides: 5 });
  lash(K, [0.49, t, -0.38], [0.2, 0, -1], t, 2, tones[1], { sides: 6, thick: 0.018 });
  return pieces(K);
}

export function buildRopeCoil() {
  return [coil(1, 4, [0xd6c394, 0xc0aa76]), coil(2, 3, [0x6a5a40, 0x57482f])];
}

/** An anchor in the plane z = 0, its crown at y = 0 and its ring at the top, `h` tall. */
function anchorAt(K, h) {
  const u = h / 3;
  const c = RUST[0];
  // Shank, stock with its iron bands, ring.
  K.bar([0, 0.12 * u, 0], [0, 2.62 * u, 0], 0.2 * u, 0.2 * u, RUST[1], { up: [0, 0, 1], to: [0.72, 0.72], stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.bar([0, 2.3 * u, 0], [s * 0.62 * u, 2.34 * u, 0], 0.2 * u, 0.2 * u, TAR[2], { up: UP, to: [0.6, 0.6], stuff: SKIN.WOOD });
  for (const x of [-0.36, -0.13, 0.13, 0.36]) K.box((x - 0.025) * u, (2.3 - 0.11) * u, -0.108 * u, (x + 0.025) * u, (2.3 + 0.115) * u, 0.108 * u, IRON_DARK, { stuff: SKIN.IRON });
  K.line(Array.from({ length: 11 }, (_, k) => [Math.sin((k / 10) * TAU) * 0.2 * u, (2.76 + Math.cos((k / 10) * TAU) * 0.2) * u, 0]), 0.042 * u, c, { sides: 5, stuff: SKIN.IRON, ends: false });
  // Arms sweeping up to the palms.
  for (const s of [-1, 1]) {
    const A = Array.from({ length: 7 }, (_, k) => { const a = (k / 6) * 1.36; return [s * Math.sin(a) * 0.95 * u, (0.98 - Math.cos(a) * 0.86) * u, 0]; });
    K.line(A, (t) => (0.13 - t * 0.055) * u, (t) => RUST[t > 0.5 ? 2 : 0], { sides: 5, stuff: SKIN.IRON, ends: false });
    const [p, q] = [A[4], A[6]];
    const f = unit([q[0] - p[0], q[1] - p[1], 0]);
    const n = [-s * f[1], s * f[0], 0];
    const bill = go(q, f, 0.2 * u);
    const m = lerp3(p, q, 0.35);
    // The palm: a shield of iron across the arm, folded on its middle.
    K.next();
    K.of(SKIN.IRON, f);
    for (const z of [-1, 1]) {
      const P = [go(m, n, 0.06 * u), [m[0] + n[0] * 0.09 * u, m[1] + n[1] * 0.09 * u, z * 0.22 * u], [q[0] + n[0] * 0.08 * u, q[1] + n[1] * 0.08 * u, z * 0.15 * u], bill];
      K.face(P, [n[0], n[1], z * 0.2], RUST[1], { rims: [1, 1, 1, 0] });
      K.face(P, [-n[0], -n[1], -z * 0.2], shade(RUST[1], 0.7));
    }
    K.of();
  }
  K.turn([0, 0.02 * u, 0], 'y', [[0.05 * u, 0], [0.17 * u, 0.1 * u, c], [0.12 * u, 0.26 * u, RUST[1]]], { sides: 7, stuff: SKIN.IRON });
}

export function buildAnchors() {
  // One stands against a mooring post, made fast to it.
  const A = new Joiner(406);
  anchorAt(A, 3.06);
  const [px, h] = [0.75, 3.3];
  A.turn([px, 0, 0], 'y', [[0.15, 0], [0.135, 1.6, TAR[0], SKIN.ROUGH], [0.13, h - 0.1, TAR[2], SKIN.ROUGH], [0.17, h - 0.08, IRON_C, SKIN.IRON], [0.17, h, IRON_C, SKIN.IRON], [0, h + 0.08, IRON_C, SKIN.IRON]], { sides: 8, grain: 'along' });
  lash(A, [px, 2.42, 0], UP, 0.13, 4, CORD, { sides: 8, thick: 0.032 });
  A.line([[px - 0.1, 2.44, 0.11], [0.4, 2.66, 0.1], [0.14, 2.84, 0.06], [0.1, 2.98, -0.06], [0.34, 2.72, -0.1], [px - 0.1, 2.4, -0.11]], 0.032, CORD, { sides: 4 });
  A.line([[px + 0.1, 2.38, 0.1], [px + 0.2, 1.7, 0.12], [px + 0.14, 1.1, 0.16], [px + 0.22, 0.75, 0.14]], 0.03, shade(CORD, 0.92), { sides: 4 });
  for (const [x, z, r] of [[0.02, 0.17, 0.12], [-0.12, -0.16, 0.1], [0.95, 0.12, 0.1]]) A.chunk([x, r * 0.4, z], [r * 1.2, r, r], 0x8a8478, { n: 7, seed: x * 40 + 9, stuff: SKIN.STONE });
  // The other lies half sunk, its cable trailing.
  const B = new Joiner(407);
  B.in([-0.56, 0.13, 0.4], { yaw: 2.12 }, () => B.in([0, 0, 0], { pitch: Math.PI / 2 - 0.06 }, () => anchorAt(B, 1.86)));
  B.line(Array.from({ length: 14 }, (_, k) => { const t = k / 13; return [0.98 - t * 0.5 + Math.sin(t * 11) * 0.13, k ? 0.04 : 0.16, -0.36 + t * 1.24]; }), 0.034, CORD, { sides: 5 });
  return [pieces(A), pieces(B)];
}

/** Net between corners A, B, C, D (A to B along the foot rope, D to C along the head), bellied by `sag`; `gone` leaves holes. */
function net(K, at, nu, nv, color, w = 0.017, gone = 0.03, seed = 1) {
  K.next();
  K.of(SKIN.ROPE);
  const strip = (p, q) => {
    const f = unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
    const s = unit(cross(f, [0, 0, 1]));
    const P = [go(p, s, -w), go(q, s, -w), go(q, s, w), go(p, s, w)];
    K.grain = f;
    K.face(P, [0, 0, 1], color);
    K.face(P, [0, 0, -1], shade(color, 0.78));
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (hash3(i, j, seed, 791) < gone) continue;
    const odd = (i + j) % 2;
    strip(at(i / nu, (j + odd) / nv), at((i + 1) / nu, (j + 1 - odd) / nv));
  }
  K.of();
}

export function buildNetRack() {
  const K = new Joiner(408);
  for (const [k, x] of [-2.03, 2.03].entries()) {
    pole(K, [x, 0, 0], [x, 3.24, 0], 0.095, k + 1, { r1: 0.08, sides: 7 });
    for (const s of [-1, 1]) pole(K, [x, 0, s * 0.36], [x, 1.02, s * 0.06], 0.05, k + s + 3, { sides: 5 });
    lash(K, [x, 0.98, 0], UP, 0.1, 3, CORD, { sides: 8, thick: 0.026 });
    lash(K, [x, 2.96, 0.03], UP, 0.12, 2, CORD, { sides: 8, thick: 0.03 });
    footing(K, x, 0, 0.2, 3, k + 4, [0x8a8478, 0xa09a8c]);
  }
  pole(K, [-2.24, 2.96, 0.13], [2.24, 2.97, 0.13], 0.065, 2, { sides: 6 });
  pole(K, [-2.2, 1.82, 0.12], [2.2, 1.8, 0.12], 0.045, 3, { sides: 6 });
  // Three nets thrown over the rail in different colours, bights hanging.
  const hang = (x0, x1, y1, deep, z, k) => (u, v) => {
    const s = Math.sin(u * Math.PI);
    const drop = deep * (0.72 + 0.28 * s + 0.08 * Math.sin(u * 17 + k));
    return [x0 + (x1 - x0) * (u + (1 - v) * 0.06 * Math.sin(u * 9 + k)), y1 - (1 - v) * drop - Math.sin(u * 12 + k) * 0.02, z + Math.sin(u * 11 + k) * 0.05 * (1.2 - v) + s * 0.03];
  };
  const N = [[-1.86, -0.1, 2.93, 1.28, 0.24, 0, 0xc9b27c], [0.05, 1.88, 2.93, 1.16, 0.23, 2, 0xb8a068], [-1.3, 1.36, 1.78, 0.95, 0.19, 4, 0x9a8a5a]];
  for (const [x0, x1, y1, deep, z, k, c] of N) {
    const at = hang(x0, x1, y1, deep, z, k);
    net(K, at, Math.round((x1 - x0) / 0.15), Math.round(deep / 0.15), c, 0.012, 0.035, k + 1);
    for (const v of [0, 1]) K.line(Array.from({ length: 11 }, (_, i) => at(i / 10, v)), 0.02, shade(c, v ? 1.08 : 0.86), { sides: 4 });
    // Corks along the head, leads along the foot.
    for (let i = 0; i < 5; i++) {
      const p = at((i + 0.5) / 5, 1);
      K.orb([p[0], p[1] - 0.03, p[2] + 0.03], [0.062, 0.062, 0.062], (i + k) % 2 ? 0xd8302a : 0xf0e8d0, { rows: 4, sides: 7, stuff: SKIN.WOOD });
    }
  }
  for (const [k, x] of [-1.62, -0.62, 0.5, 1.6].entries()) fish(K, x, 1.8, 0.24, 0.52, k);
  return [pieces(K)];
}

/** A torch of thick cane with a grinning face cut in it, a basket of pitch burning at its head. */
export function buildTikiTorch() {
  const K = new Joiner(409);
  const G = glowing(409);
  cane(K, [0, 0, 0], [0, 1.2, 0], 0.125, 1, { node: 0.4, sides: 8, ends: '' });
  // The face, on a thicker length.
  const c = 0xb8924a;
  K.turn([0, 0, 0], 'y', [[0.13, 1.16], [0.175, 1.2, shade(c, 0.8), SKIN.WOOD], [0.18, 1.46, c, SKIN.WOOD], [0.165, 1.72, c, SKIN.WOOD], [0.13, 1.76, shade(c, 0.8), SKIN.WOOD]], { sides: 8, spin: 1 / 16, grain: 'along' });
  for (let k = 0; k < 2; k++) K.in([0, 0, 0], k * Math.PI, () => {
    const z = 0.165;
    for (const s of [-1, 1]) {
      K.bar([s * 0.01, 1.61, z + 0.012], [s * 0.12, 1.66, z - 0.03], 0.045, 0.04, 0x7a3a1e, { up: UP, stuff: SKIN.WOOD });
      K.disc([s * 0.058, 1.555, z + 0.004], [s * 0.2, 0, 1], 0.03, 0xf0e4c4, { sides: 6, stuff: SKIN.BONE });
      K.disc([s * 0.058, 1.555, z + 0.008], [s * 0.2, 0, 1], 0.013, 0x1c1812, { sides: 5, stuff: SKIN.DARK });
    }
    K.bar([0, 1.6, z + 0.01], [0, 1.45, z + 0.03], 0.04, 0.035, shade(c, 1.2), { up: [0, 0, 1], stuff: SKIN.WOOD, to: [1.7, 1.2] });
    K.box(-0.08, 1.3, z - 0.01, 0.08, 1.4, z + 0.008, 0x1c1812, { stuff: SKIN.DARK, skip: 'n' });
    K.of(SKIN.BONE);
    for (let j = 0; j < 4; j++) K.face([[-0.072 + j * 0.037, 1.395, z + 0.011], [-0.04 + j * 0.037, 1.395, z + 0.011], [-0.056 + j * 0.037, 1.335, z + 0.011]], [0, 0, 1], 0xf0e4c4);
    K.of();
  });
  lash(K, [0, 0.36, 0], UP, 0.13, 2, CORD, { sides: 8, thick: 0.034 });
  lash(K, [0, 1.82, 0], UP, 0.12, 1, CORD, { sides: 8, thick: 0.05 });
  // The basket: splints bound to the pole's head, spreading round a bowl of pitch.
  K.turn([0, 0, 0], 'y', [[0.1, 1.76], [0.125, 1.92, 0x8a6a3a, SKIN.STRAW], [0.27, 2.16, (j) => (j % 2 ? 0x9a7844 : 0x7a5a30), SKIN.STRAW], [0.285, 2.2, 0x6a4a2a, SKIN.STRAW], [0.23, 2.2, 0x6a4a2a, SKIN.STRAW], [0.2, 2.13, 0x2a2018, SKIN.DARK], [0, 2.16, 0x2a2018, SKIN.DARK]], { sides: 8, smooth: false, grain: 'along' });
  for (let k = 0; k < 5; k++) K.bar(ring(k * 1.257, 0.1, 1.86), ring(k * 1.257 + 0.1, 0.3, 2.3), 0.045, 0.03, CANE[k % 4], { up: ring(k * 1.257, 1, 0), stuff: SKIN.WOOD });
  footing(K, 0, 0, 0.2, 3, 3, [0x8a8478, 0x9a9486], 5);
  for (const s of [-1, 1]) feather(K, [s * 0.12, 1.8, 0.06], [s * 0.5, -1, 0.3], 0.34, 0.1, s > 0 ? 0xd8302c : 0x2aa85a, { tip: 0xf2f2ea });
  flame(G, [0, 2.14, 0], 0.56, 0.17, [0xff6a14, 0xffa022, 0xffd44a], { seed: 2, tongues: 2 });
  return [pieces(K, G)];
}

/** A tarred post with a lantern hung out on an arm along +x. */
export function buildLanternPost() {
  return [0, 1].map((v) => {
    const K = new Joiner(410 + v);
    const G = glowing(410 + v);
    K.box(-0.2, 0, -0.2, 0.2, 0.13, 0.2, TAR[1], { stuff: SKIN.WOOD });
    K.turn([0, 0, 0], 'y', [[0.15, 0.13], [0.135, 1.5, TAR[v ? 2 : 0]], [0.125, 2.94, TAR[v ? 2 : 0]]], { sides: 8, spin: 1 / 16, stuff: SKIN.ROUGH, grain: 'along', smooth: false });
    K.turn([0, 0, 0], 'y', [[0.125, 2.9], [0.18, 2.92, IRON_C], [0.18, 3.0, IRON_C], [0, 3.1, IRON_C]], { sides: 8, spin: 1 / 16, stuff: SKIN.IRON, smooth: false });
    lash(K, [0, 0.62, 0], UP, 0.143, 2, CORD, { sides: 8, thick: 0.034 });
    const lx = v ? 0.94 : 0.86;
    if (!v) {
      K.bar([-0.24, 2.76, 0], [1.02, 2.8, 0], 0.11, 0.13, WOOD[3], { up: UP, stuff: SKIN.WOOD });
      K.bar([0.08, 2.26, 0], [0.62, 2.74, 0], 0.09, 0.09, TAR[2], { up: UP, stuff: SKIN.WOOD });
      for (const [p, f] of [[[0, 2.77, 0], [1, 0, 0]]]) lash(K, p, f, 0.11, 2, CORD, { sides: 6, thick: 0.03 });
      K.chain([[lx, 2.74, 0], [lx, 2.6, 0]], 0.07, IRON_DARK);
    } else {
      // A bent iron bracket.
      K.line([[0, 2.72, 0], [0.34, 2.98, 0], [0.7, 3.1, 0], [0.95, 3.02, 0], [1.05, 2.84, 0], [0.96, 2.72, 0], [0.9, 2.78, 0]], (t) => 0.042 - t * 0.02, IRON_C, { sides: 5, stuff: SKIN.IRON });
      K.line([[0.06, 2.34, 0], [0.36, 2.5, 0], [0.5, 2.8, 0], [0.62, 3.05, 0]], 0.022, IRON_C, { sides: 4, stuff: SKIN.IRON });
      K.chain([[lx, 2.72, 0], [lx, 2.52, 0]], 0.07, IRON_DARK);
      // A notice nailed up, a skull inked on it.
      K.cloth(1, 2, (i, j) => [-0.13 + i * 0.27, 1.74 - j * 0.18, 0.146 + (j === 2 ? 0.035 : 0)], 0xe0d2a8, { out: [0, 0, 1] });
      K.disc([0.005, 1.6, 0.16], [0, 0.08, 1], 0.055, 0x2a241c, { sides: 7, stuff: SKIN.DARK });
      K.of(SKIN.DARK).face([[-0.025, 1.56, 0.165], [0.035, 1.56, 0.165], [0.03, 1.51, 0.168], [-0.02, 1.51, 0.168]], [0, 0, 1], 0x2a241c);
      K.of();
    }
    const y = v ? 2.02 : 2.1;
    K.in([lx, y, 0], 0, () => G.in([lx, y, 0], 0, () => lantern(K, G, { w: 0.3, h: 0.5, metal: v ? IRON_C : BRASS_C, glass: LIGHT, bars: false })));
    footing(K, 0, 0, 0.27, 3, 6 + v, [0x8a8478, 0x9a9486], 5);
    return pieces(K, G);
  });
}

/* ------------------------------- the flags ------------------------------- */

const FLAG = { x0: 0.13, w: 3.0, top: 6.74, h: 1.84 };
/** Where the cloth hangs `x` along the flag and `y` up from its foot (both in metres), `d` off its face. */
const flown = (x, y, d = 0) => {
  const p = x * 4.48;
  const amp = 0.05 + x * 0.075;
  const z = Math.sin(p + 0.4) * amp - Math.sin(0.4) * 0.05;
  const s = Math.cos(p + 0.4) * amp * 4.48 + Math.sin(p + 0.4) * 0.075;
  const l = Math.hypot(1, s);
  return [FLAG.x0 + x * 0.985 - (s / l) * d, FLAG.top - FLAG.h + y + Math.sin(p + 1.6) * 0.06 - x * 0.055, z + d / l];
};
const lie = (x) => { const a = flown(x - 0.01, 0); const b = flown(x + 0.01, 0); return unit([a[2] - b[2], 0, b[0] - a[0]]); };
const STEP = FLAG.w / 18;
/** Sew the convex patch `P` ([x, y] on the flag) to both faces, cut where the cloth folds. */
function sew(K, P, color, d = 0.012, both = true) {
  const xs = P.map((p) => p[0]);
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  const cut = (Q, x, keep) => {
    const out = [];
    Q.forEach((p, i) => {
      const q = Q[(i + 1) % Q.length];
      const [a, b] = [(p[0] - x) * keep >= 0, (q[0] - x) * keep >= 0];
      if (a) out.push(p);
      if (a !== b) { const t = (x - p[0]) / (q[0] - p[0]); out.push([x, p[1] + (q[1] - p[1]) * t]); }
    });
    return out;
  };
  for (let k = Math.floor(lo / STEP); k * STEP < hi - 1e-6; k++) {
    let Q = cut(P, k * STEP, 1);
    Q = Q.length > 2 ? cut(Q, (k + 1) * STEP, -1) : Q;
    if (Q.length < 3) continue;
    const out = lie((k + 0.5) * STEP);
    const norms = Q.map(([x]) => lie(x));
    K.of(SKIN.CLOTH, UP);
    K.face(Q.map(([x, y]) => flown(x, y, d)), out, color, { norms });
    if (both) K.face(Q.map(([x, y]) => flown(x, y, -d)), go([0, 0, 0], out, -1), shade(color, 0.86), { norms: norms.map((n) => go([0, 0, 0], n, -1)) });
  }
  K.of();
}
const oval = (cx, cy, rx, ry, n, spin = 0) => Array.from({ length: n }, (_, k) => [cx + Math.cos(((k + spin) / n) * TAU) * rx, cy + Math.sin(((k + spin) / n) * TAU) * ry]);
const strap = (x0, y0, x1, y1, w0, w1 = w0) => { const l = Math.hypot(x1 - x0, y1 - y0); const [a, b] = [-(y1 - y0) / l, (x1 - x0) / l]; return [[x0 - a * w0, y0 - b * w0], [x1 - a * w1, y1 - b * w1], [x1 + a * w1, y1 + b * w1], [x0 + a * w0, y0 + b * w0]]; };

function flagPole(seed) {
  const K = new Joiner(412 + seed);
  const black = seed === 1;
  // A stepped foot of stone, wedges driven in round the pole.
  K.masonry(-0.34, 0, -0.34, 0.34, 0.2, 0.34, [0x8a8478, 0x9a9486, 0x7c776c], { row: 0.2, long: 0.34, mortar: 0x4c483f, top: 0x8a8478, seed });
  K.box(-0.24, 0.2, -0.24, 0.24, 0.34, 0.24, 0x9a9486, { stuff: SKIN.STONE });
  for (let k = 0; k < 4; k++) K.bar(ring(k * 1.571 + 0.78, 0.2, 0.5), ring(k * 1.571 + 0.78, 0.15, 0.32), 0.1, 0.07, WOOD[k], { up: ring(k * 1.571 + 0.78, 1, 0), stuff: SKIN.WOOD });
  K.turn([0, 0, 0], 'y', [[0.165, 0.3], [0.15, 2.0, TAR[2]], [0.14, 3.72, shade(TAR[2], 1.08)], [0.125, 3.74, TAR[2]], [0.1, 7.08, shade(WOOD[1], 0.92)]], { sides: 9, stuff: SKIN.WOOD, grain: 'along' });
  lash(K, [0, 1.0, 0], UP, 0.155, 5, CORD, { sides: 9, thick: 0.032 });
  lash(K, [0, 3.8, 0], UP, 0.135, 3, shade(CORD, 0.86), { sides: 9, thick: 0.032 });
  K.turn([0, 0, 0], 'y', [[0.1, 7.02], [0.17, 7.05, BRASS_C], [0.17, 7.1, BRASS_C], [0.08, 7.13, BRASS_C]], { sides: 9, stuff: SKIN.BRASS, smooth: false });
  K.orb([0, 7.24, 0], 0.145, BRASS_C, { rows: 6, sides: 9, stuff: SKIN.BRASS });
  // Cleat and halyard.
  K.bar([0.02, 1.36, 0.17], [0.02, 1.64, 0.17], 0.05, 0.05, IRON_C, { up: [0, 0, 1], stuff: SKIN.IRON });
  K.line([[0.03, 1.5, 0.19], [0.13, 2.4, 0.13], [0.14, 5, 0.06], [0.12, 6.98, 0.02]], 0.014, CORD, { sides: 4, ends: false });
  for (const y of [0, 0.62, 1.24, 1.84]) { const p = flown(0, y); K.line([[p[0] + 0.02, p[1], p[2]], [0, p[1] + 0.03, 0.13], [-0.13, p[1] + 0.02, 0], [0, p[1], -0.13], [p[0] + 0.02, p[1], p[2]]], 0.016, CORD, { sides: 4, ends: false }); }
  // The cloth, whole at the hoist and in tatters at the fly.
  const [cloth, dark] = black ? [0x1c1c24, 0x15151b] : [0xc4242a, 0xa81c24];
  const foot = (x) => (x > 2.1 ? ((x - 2.1) / 0.9) * 0.36 : 0);
  for (let k = 0; k < 18; k++) {
    const [a, b] = [k * STEP, (k + 1) * STEP];
    if (k < 16) sew(K, [[a, foot(a)], [b, foot(b) + (k > 12 && k % 2 ? 0.12 : 0)], [b, FLAG.h], [a, FLAG.h]], k % 5 === 2 ? dark : cloth, 0.002);
  }
  const e = 16 * STEP;
  const cuts = [[foot(e) + 0.02, 0.34, 0.1], [0.62, 0.24, 0.3], [0.9, 0.3, 0.16], [1.24, 0.24, 0.33], [1.52, 0.32, 0.2]];
  cuts.forEach(([y, h, l], k) => sew(K, [[e, y], [e + l * 0.7, y + h * 0.18], [e + l, y + h * 0.5], [e + l * 0.6, y + h * 0.9], [e, y + h]], k % 2 ? cloth : dark, 0.002));
  sew(K, [[0, 0], [0.09, 0], [0.09, FLAG.h], [0, FLAG.h]], black ? 0x3a3a42 : 0x7a1418, 0.008);
  const [cx, cy] = [1.42, 0.94];
  if (black) {
    const B = 0xf0ece0;
    const S = 0x121217;
    for (const s of [-1, 1]) {
      sew(K, strap(cx - s * 0.72, cy - 0.66, cx + s * 0.72, cy + 0.42, 0.075), B, 0.014);
      for (const [x, y] of [[-s * 0.72, -0.66], [s * 0.72, 0.42]]) for (const q of [-1, 1]) sew(K, oval(cx + x + q * s * 0.05, cy + y - q * 0.075, 0.1, 0.1, 6), B, 0.016);
    }
    sew(K, oval(cx, cy + 0.2, 0.46, 0.42, 10, 0.5), S, 0.019);
    sew(K, oval(cx, cy + 0.2, 0.41, 0.37, 10, 0.5), B, 0.024);
    sew(K, [[cx - 0.27, cy - 0.32], [cx + 0.27, cy - 0.32], [cx + 0.31, cy], [cx - 0.31, cy]], B, 0.023);
    for (const s of [-1, 1]) sew(K, oval(cx + s * 0.17, cy + 0.14, 0.115, 0.125, 7, s > 0 ? 0 : 0.5), S, 0.031);
    sew(K, [[cx - 0.055, cy - 0.06], [cx + 0.055, cy - 0.06], [cx, cy + 0.06]], S, 0.031);
    for (const x of [-0.14, 0, 0.14]) sew(K, strap(cx + x, cy - 0.32, cx + x, cy - 0.16, 0.014), S, 0.031);
  } else {
    const Y = 0xf0cc58;
    sew(K, [[0.09, cy + 0.02], [16 * STEP, cy + 0.02], [16 * STEP, cy + 0.27], [0.09, cy + 0.27]], 0x17171d, 0.008);
    const c = [cx, cy + 0.145];
    sew(K, oval(...c, 0.6, 0.6, 14), 0x17171d, 0.014);
    for (let k = 0; k < 14; k++) { const [a, b] = [(k / 14) * TAU, ((k + 1) / 14) * TAU]; const q = (t, r) => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]; sew(K, [q(a, 0.44), q(b, 0.44), q(b, 0.55), q(a, 0.55)], Y, 0.02); }
    // Two cutlasses crossed in the ring.
    for (const s of [-1, 1]) {
      const p = (x, y) => [c[0] + s * x, c[1] + y];
      sew(K, strap(...p(-0.2, -0.24), ...p(0.1, 0.1), 0.032, 0.04), 0xe8e4d4, 0.026);
      sew(K, [p(0.07, 0.13), p(0.13, 0.07), p(0.27, 0.3)], 0xe8e4d4, 0.026);
      sew(K, strap(...p(-0.27, -0.17), ...p(-0.13, -0.31), 0.026), Y, 0.028);
      sew(K, strap(...p(-0.3, -0.35), ...p(-0.2, -0.24), 0.03), Y, 0.027);
    }
  }
  return pieces(K);
}

export function buildPirateFlags() {
  return [flagPole(1), flagPole(2)];
}

/* -------------------------------- cargo -------------------------------- */

/** A cask drawn with few faces, for things heaped together. */
function cask(K, r, h, wood = 0x8a5a30, sides = 9) {
  const b = r * 0.84;
  const at = (t) => b + (r - b) * Math.sin(t * Math.PI) ** 0.8;
  K.turn([0, 0, 0], 'y', [0, 0.25, 0.5, 0.75, 1].map((t) => [at(t), t * h, wood, SKIN.WOOD]), { sides, staves: true, grain: 'along' });
  K.turn([0, 0, 0], 'y', [[b, h], [b - 0.035, h, shade(wood, 1.1), SKIN.END], [b - 0.035, h * 0.94, shade(wood, 0.6), SKIN.WOOD]], { sides });
  K.disc([0, h * 0.94, 0], 'y', b - 0.03, shade(wood, 1.16), { sides, boards: 4, stuff: SKIN.WOOD, turn: K.luck(8) * 3 });
  for (const c of [0.1, 0.33, 0.67, 0.9]) K.turn([0, 0, 0], 'y', [[at(c - 0.04) + 0.011, (c - 0.04) * h], [at(c + 0.04) + 0.011, (c + 0.04) * h, 0x474a52, SKIN.IRON]], { sides });
}

/** Crates, casks and sacks stacked as they came off the boat; the second lot is lashed down under a tarpaulin. */
function cargoStack(seed) {
  const K = new Joiner(414 + seed);
  const box = (x, y, z, w, h, d, yaw, k, brace = false) => K.in([x, y, z], yaw, () => crate(K, { w, h, d, wood: [0xa9774a, 0x9a6b3d, 0xb58452][k % 3], nails: false, brace }));
  const keg = (x, y, z, r, h, k) => K.in([x, y, z], k * 1.3, () => cask(K, r, h, [0x8a5a30, 0x764a28, 0x94643a][k % 3]));
  const bag = (x, y, z, r, k) => K.in([x, y, z], k * 1.7, () => sack(K, { r, h: r * 1.75, seed: k, cloth: [0xd0b27a, 0xc4a468, 0xdcc48e][k % 3] }));
  if (seed === 1) {
    box(-0.88, 0, -0.8, 1.12, 1.0, 1.0, 0.03, 0, true);
    box(0.32, 0, -0.68, 0.98, 0.86, 0.98, -0.05, 1);
    box(-0.8, 1.0, -0.78, 0.84, 0.72, 0.84, 0.2, 2);
    box(1.3, 0, 0.42, 0.5, 0.48, 0.5, 0.3, 1);
    keg(0.55, 0, 0.55, 0.34, 1.12, 1);
    keg(-0.84, 0, 0.66, 0.33, 1.0, 2);
    // A keg on its side, chocked on the topmost crate.
    K.in([-1.08, 1.94, -0.76], { roll: -Math.PI / 2, yaw: 0.2 }, () => cask(K, 0.21, 0.56, 0x94643a, 8));
    bag(0.03, 0, 0.08, 0.3, 1);
    bag(1.12, 0, -0.32, 0.29, 2);
    bag(0.98, 0, 1.12, 0.31, 3);
    bag(-0.3, 0, 1.18, 0.28, 4);
    bag(0.42, 0.86, -0.62, 0.27, 5);
    return pieces(K);
  }
  box(-0.88, 0, -0.8, 1.06, 1.0, 1.0, 0.03, 0);
  box(0.32, 0, -0.68, 0.98, 0.86, 0.98, -0.05, 1);
  keg(1.1, 0, 0.5, 0.34, 1.02, 2);
  bag(1.28, 0, -0.42, 0.28, 3);
  // The tarpaulin: canvas thrown over crates and casks, its hem short of the ground, falling in folds between them.
  const L = [[-0.88, -0.8, 0.53, 0.5, 1.02], [0.32, -0.68, 0.49, 0.49, 0.9], [-0.72, -0.74, 0.42, 0.42, 1.72], [0.42, 0.46, 0.3, 0.3, 1.14], [-0.8, 0.62, 0.3, 0.3, 1.02]];
  const n = 13;
  const H = (x, z) => {
    let y = 0;
    for (const [cx, cz, w, d, h] of L) {
      const o = Math.hypot(Math.max(0, Math.abs(x - cx) - w), Math.max(0, Math.abs(z - cz) - d));
      y = Math.max(y, h + 0.03 - o * (o < 0.12 ? 1.6 : 2.3) + (o > 0.12 ? 0.084 : 0));
    }
    return Math.max(0.1 + Math.abs(Math.sin(x * 7 + z * 5)) * 0.12, y);
  };
  const at = (i, j) => {
    const [u, v] = [(i / n) * 2 - 1, (j / n) * 2 - 1];
    const [x, z] = [-0.25 + u * 1.24 + Math.sin(v * 9) * 0.03 * Math.abs(u), -0.16 + v * 1.2 + Math.sin(u * 8 + 1) * 0.03 * Math.abs(v)];
    // The outermost row hangs down the sides.
    const rim = i === 0 || j === 0 || i === n || j === n;
    const hem = rim ? 0.42 + Math.sin(x * 5 + z * 7) * 0.1 : 0;
    return [x + (i === 0 ? -0.06 : i === n ? 0.06 : 0), Math.max(0.12, H(x, z) - hem) + Math.sin(x * 9 + z * 6) * 0.018, z + (j === 0 ? -0.06 : j === n ? 0.06 : 0)];
  };
  K.cloth(n, n, at, (i, j) => (i === 0 || j === 0 || i === n - 1 || j === n - 1 ? 0xb8ac86 : shade(0xd8cfae, 0.95 + hash3(i >> 2, j >> 2, seed, 792) * 0.08)), { out: UP, thin: 0.012, back: 0.6 });
  // Rope over it both ways, drawn down to pegs.
  const over = (p, q) => {
    const m = 16;
    const P = Array.from({ length: m + 1 }, (_, k) => { const [x, z] = [p[0] + ((q[0] - p[0]) * k) / m, p[1] + ((q[1] - p[1]) * k) / m]; return [x, k === 0 || k === m ? 0.05 : H(x, z) + 0.045, z]; });
    K.line(P, 0.026, CORD, { sides: 4 });
    for (const e of [P[0], P[m]]) K.rod([e[0], -0.02, e[2]], [e[0] + (e[0] < 0 ? -0.05 : 0.05), 0.2, e[2]], [0.035, 0.03], WOOD[1], { sides: 5, stuff: SKIN.WOOD });
  };
  over([-1.48, -0.72], [1.02, -0.6]);
  over([-0.78, -1.36], [-0.7, 1.2]);
  over([0.36, -1.34], [0.44, 1.1]);
  return pieces(K);
}

export function buildCargoStack() {
  return [cargoStack(1), cargoStack(2)];
}

/** Sawn planks in stick, one course over another with laths between, a saw left on top. */
export function buildPlankPile() {
  const K = new Joiner(417);
  for (const x of [-1.05, 0, 1.05]) K.box(x - 0.07, 0, -0.5, x + 0.07, 0.13, 0.52, TAR[1], { stuff: SKIN.WOOD });
  let y = 0.13;
  for (let l = 0; l < 6; l++) {
    for (let k = 0; k < 3; k++) {
      const q = (i) => hash3(l, k, i, 793) - 0.5;
      if (l === 5 && k === 2) continue;
      const len = 2.62 + q(1) * 0.3;
      K.in([q(2) * 0.16, y, -0.33 + k * 0.335 + q(3) * 0.03], q(4) * 0.05, () => K.box(-len / 2, 0, -0.15, len / 2, 0.115, 0.15, shade(WOOD[(l * 3 + k) % 4], 1.08), { stuff: SKIN.WOOD }));
    }
    y += 0.115;
    if (l < 5) { for (const x of [-1.0, 0, 1.0]) K.box(x - 0.035, y, -0.48, x + 0.035, y + 0.035, 0.5, 0x6a4a2c, { stuff: SKIN.WOOD, skip: 'b' }); y += 0.035; }
  }
  // One lies crooked where it was let fall.
  K.bar([-0.1, y + 0.03, 0.12], [1.4, y + 0.03, -0.24], 0.24, 0.06, 0xc89a62, { up: UP, stuff: SKIN.WOOD });
  // A frame saw and a scatter of dust and offcuts.
  K.in([-0.42, y + 0.015, -0.1], 0.32, () => {
    K.box(-0.36, 0, -0.01, 0.36, 0.004, 0.05, 0xb8bec8, { stuff: SKIN.IRON });
    for (const s of [-1, 1]) K.bar([s * 0.36, 0.02, 0.05], [s * 0.36, 0.02, -0.24], 0.04, 0.04, WOOD[2], { stuff: SKIN.WOOD });
    K.bar([-0.36, 0.02, -0.12], [0.36, 0.02, -0.12], 0.035, 0.035, WOOD[0], { stuff: SKIN.WOOD });
    K.line([[-0.36, 0.02, -0.23], [0.36, 0.02, -0.23]], 0.01, CORD, { sides: 4 });
  });
  for (let k = 0; k < 6; k++) K.in([-1.2 + k * 0.42, 0, k % 2 ? 0.54 : -0.5], k * 1.3, () => K.box(-0.07, 0, -0.04, 0.07, 0.03, 0.04, 0xd8b27a, { stuff: SKIN.WOOD, skip: 'b' }));
  return [pieces(K)];
}

/** A sea chest standing open, gold heaped in it and run out over the sand, a goblet, pearls and stones among the coin. */
export function buildTreasureChest() {
  const K = new Joiner(418);
  const G = glowing(418);
  const [X, Z, H] = [0.75, 0.5, 0.6];
  const wood = (n) => (k) => shade([0x7a4a28, 0x8a5a32, 0x6f4326][(k + n) % 3], 1.08);
  const o = { both: false, skip: 'nf' };
  const t = 0.02;
  K.of(SKIN.WOOD);
  K.boards([-X + t, 0.03, Z - t], [X * 2 - t * 2, 0, 0], [0, H - 0.03, 0], 3, 0.02, wood(0), o);
  K.boards([X - t, 0.03, -Z + t], [-X * 2 + t * 2, 0, 0], [0, H - 0.03, 0], 3, 0.02, wood(1), o);
  K.boards([X - t, 0.03, Z - t], [0, 0, -Z * 2 + t * 2], [0, H - 0.03, 0], 3, 0.02, wood(2), o);
  K.boards([-X + t, 0.03, -Z + t], [0, 0, Z * 2 - t * 2], [0, H - 0.03, 0], 3, 0.02, wood(3), o);
  K.of();
  // Inside: dark boards down to the gold.
  const [ix, iz] = [X - 0.07, Z - 0.07];
  K.next();
  K.of(SKIN.WOOD, [1, 0, 0]);
  for (const [a, b, n] of [[[-ix, iz], [ix, iz], [0, 0, -1]], [[-ix, -iz], [ix, -iz], [0, 0, 1]], [[-ix, -iz], [-ix, iz], [1, 0, 0]], [[ix, -iz], [ix, iz], [-1, 0, 0]]]) K.face([[a[0], 0.3, a[1]], [b[0], 0.3, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]], n, 0x4a2c18, { tones: [0.6, 0.6, 1, 1] });
  K.of();
  // Iron: rim, corners, straps, feet.
  for (const s of [-1, 1]) {
    K.box(-X, H - 0.05, s * (Z - 0.075), X, H + 0.012, s * (Z + 0.008), IRON_C, { stuff: SKIN.IRON });
    K.box(s * (X - 0.075), H - 0.05, -Z + 0.07, s * (X + 0.008), H + 0.01, Z - 0.07, IRON_C, { stuff: SKIN.IRON });
    for (const x of [-0.45, 0.45]) K.box(x - 0.05, 0.02, s * (Z - 0.025), x + 0.05, H - 0.05, s * (Z + 0.006), IRON_C, { stuff: SKIN.IRON, skip: '' });
    for (const z of [-1, 1]) K.box(s * (X - 0.09), 0, z * (Z - 0.09), s * (X + 0.012), H - 0.04, z * (Z + 0.012), shade(IRON_C, 0.92), { stuff: SKIN.IRON });
    K.line([[s * (X + 0.01), 0.42, -0.13], [s * (X + 0.07), 0.37, -0.11], [s * (X + 0.09), 0.33, 0], [s * (X + 0.07), 0.37, 0.11], [s * (X + 0.01), 0.42, 0.13]], 0.022, CORD, { sides: 5, ends: false });
  }
  K.box(-0.1, 0.33, Z, 0.1, 0.55, Z + 0.03, BRASS_C, { stuff: SKIN.BRASS });
  K.box(-0.02, 0.38, Z + 0.03, 0.02, 0.47, Z + 0.036, 0x1c1610, { stuff: SKIN.DARK });
  // The lid, thrown back on its hinges, coffered, lined in red.
  K.in([0, H + 0.02, -Z + 0.02], { pitch: -1.76 }, () => {
    const n = 6;
    const A = (e) => Array.from({ length: n + 1 }, (_, k) => { const a = Math.PI * (1 - k / n); return [Z + Math.cos(a) * (Z - e), Math.sin(a) * (0.36 - e) + 0.01]; });
    const [O, I] = [A(0.01), A(0.05)];
    for (let k = 0; k < n; k++) {
      const [p, q, r, s] = [O[k], O[k + 1], I[k], I[k + 1]];
      const f = [0, (p[1] + q[1]) / 2 + 0.02, (p[0] + q[0]) / 2 - Z];
      K.next();
      K.of(SKIN.WOOD, [1, 0, 0]).face([[-X + 0.02, p[1], p[0]], [X - 0.02, p[1], p[0]], [X - 0.02, q[1], q[0]], [-X + 0.02, q[1], q[0]]], f, wood(4)(k), { rims: [1, 1, 1, 1] });
      K.of(SKIN.LEATHER, [1, 0, 0]).face([[-X + 0.06, r[1], r[0]], [X - 0.06, r[1], r[0]], [X - 0.06, s[1], s[0]], [-X + 0.06, s[1], s[0]]], go([0, 0, 0], f, -1), 0x8a2228, { rims: [1, 0, 1, 0] });
      for (const x of [-0.45, 0.45]) {
        const g = (v) => [Z + (v[0] - Z) * 1.025, v[1] * 1.035];
        const [P, Q] = [g(p), g(q)];
        K.of(SKIN.IRON).face([[x - 0.05, P[1], P[0]], [x + 0.05, P[1], P[0]], [x + 0.05, Q[1], Q[0]], [x - 0.05, Q[1], Q[0]]], f, IRON_C, { rims: [0, 1, 0, 1] });
      }
    }
    for (const s of [-1, 1]) {
      K.of(SKIN.WOOD, [0, 0, 1]).face(O.map(([z, y]) => [s * (X - 0.02), y, z]), [s, 0, 0], 0x6f4326);
      K.of(SKIN.LEATHER).face(I.map(([z, y]) => [s * (X - 0.06), y, z]), [-s, 0, 0], 0x74181e);
      K.of(SKIN.IRON);
      K.box(s * (X - 0.08), -0.012, 0.02, s * (X + 0.006), 0.05, Z * 2 - 0.02, IRON_C, { stuff: SKIN.IRON });
    }
    K.box(-X, -0.012, Z * 2 - 0.08, X, 0.05, Z * 2 + 0.006, IRON_C, { stuff: SKIN.IRON });
    K.box(-X, -0.012, -0.006, X, 0.05, 0.07, IRON_C, { stuff: SKIN.IRON });
    K.box(-0.07, -0.1, Z * 2, 0.07, 0.06, Z * 2 + 0.03, BRASS_C, { stuff: SKIN.BRASS });
    K.of();
  });
  // The gold: a mound in the chest, another run out in front, coins lying every way on both.
  const gold = [0xf0c030, 0xffd84a, 0xd8a420];
  const mound = (c, r, n, m, seed) => {
    const h = (u, v) => Math.max(0, 1 - Math.hypot(u, v) ** 2) ** 0.7;
    K.cloth(n, m, (i, j) => { const [u, v] = [(i / n) * 2 - 1, (j / m) * 2 - 1]; return [c[0] + u * r[0], c[1] + h(u * 0.92, v * 0.92) * r[1] + (hash3(i, j, seed, 794) - 0.5) * 0.05, c[2] + v * r[2]]; }, (i, j) => gold[Math.floor(hash3(i, j, seed, 795) * 3)], { out: UP, thin: 0, stuff: SKIN.BRASS });
    return (x, z) => c[1] + h(((x - c[0]) / r[0]) * 0.92, ((z - c[2]) / r[2]) * 0.92) * r[1];
  };
  const inside = mound([0, 0.36, 0], [ix, 0.36, iz], 8, 6, 1);
  const spill = mound([-0.12, -0.02, 0.5], [0.62, 0.18, 0.2], 8, 3, 2);
  const coin = (p, k, flat = 0.5) => {
    const a = k * 2.4;
    const f = unit([Math.cos(a) * flat, 1, Math.sin(a) * flat]);
    K.turn(p, f, [[0.052, 0], [0.052, 0.014, shade(gold[k % 3], 0.86)], [0, 0.014, gold[(k + 1) % 3]]], { sides: 7, stuff: SKIN.BRASS, smooth: false });
  };
  for (let k = 0; k < 26; k++) { const [x, z] = [(hash3(k, 1, 1, 796) - 0.5) * 1.24, (hash3(k, 2, 1, 796) - 0.5) * 0.76]; coin([x, inside(x, z) + 0.004, z], k, 0.7); }
  for (let k = 0; k < 13; k++) { const [x, z] = [-0.12 + (hash3(k, 3, 1, 796) - 0.5) * 1.1, 0.5 + hash3(k, 4, 1, 796) * 0.16]; coin([x, spill(x, z) + 0.004, z], k, 0.5); }
  for (const [k, [x, z]] of [[0.5, 0.6], [0.62, 0.66], [-0.74, 0.62], [0.36, 0.67], [-0.55, 0.675]].entries()) coin([x, 0.002, z], k, 0.04);
  // Cut stones, a crown half buried, pearls over the rim, the goblet.
  const gem = (p, r, c, k) => K.turn(p, unit([Math.cos(k * 2) * 0.4, 1, Math.sin(k * 2) * 0.4]), [[0, -r], [r, r * 0.1, shade(c, 0.86)], [r * 0.62, r * 0.6, c], [0, r * 0.62, shade(c, 1.2)]], { sides: 6, stuff: SKIN.ICE, smooth: false });
  for (const [k, [x, z, r, c]] of [[-0.42, 0.2, 0.07, 0xe83a3a], [0.34, 0.24, 0.065, 0x3a7ae8], [0.06, 0.32, 0.055, 0x3ad87a], [-0.1, -0.18, 0.06, 0xb04ae8], [0.5, -0.1, 0.055, 0xe83a3a]].entries()) gem([x, inside(x, z) + r * 0.5, z], r, c, k);
  gem([-0.3, spill(-0.3, 0.6) + 0.04, 0.6], 0.055, 0x3ad87a, 6);
  gem([0.3, 0.05, 0.64], 0.05, 0xe83a3a, 7);
  K.in([0.02, 0.68, 0.02], { yaw: 0.3, roll: 0.34, pitch: 0.12 }, () => {
    K.turn([0, 0, 0], 'y', [[0.17, 0], [0.175, 0.06, 0xf0c030], [0.155, 0.06, 0xf0c030], [0.15, 0, 0xb88a20]], { sides: 10, stuff: SKIN.BRASS, smooth: false });
    for (let k = 0; k < 5; k++) {
      const [a, w] = [(k / 5) * TAU, 0.34];
      K.next();
      K.of(SKIN.BRASS);
      const P = [ring(a - w, 0.172, 0.055), ring(a + w, 0.172, 0.055), ring(a, 0.19, 0.17)];
      K.face(P, ring(a, 1, 0), 0xffd84a);
      K.face(P, ring(a, -1, 0), 0xb88a20);
      K.orb(ring(a, 0.19, 0.18), 0.02, [0xe83a3a, 0x3a7ae8][k % 2], { rows: 2, sides: 4, stuff: SKIN.ICE });
    }
    K.of();
  });
  for (let k = 0; k < 9; k++) { const u = k / 8; K.orb([0.22 + u * 0.34, k < 3 ? 0.66 - k * 0.012 : 0.62 - (k - 2) * 0.085, 0.4 + Math.min(k, 3) * 0.055], 0.027, 0xf4eee2, { rows: 3, sides: 5, stuff: SKIN.BONE }); }
  K.turn([0.86, 0, 0.5], 'y', [[0.13, 0], [0.13, 0.03, 0xe8c050], [0.035, 0.09, 0xe8c050], [0.05, 0.17, 0xffd84a], [0.03, 0.24, 0xe8c050], [0.1, 0.32, 0xe8c050], [0.145, 0.44, 0xe8c050], [0.155, 0.57, 0xffd84a], [0.13, 0.57, 0xffd84a], [0.11, 0.47, 0xb88a20], [0, 0.46, 0x7a1c22]], { sides: 9, stuff: SKIN.BRASS });
  for (let k = 0; k < 4; k++) K.orb(ring(k * 1.571 + 0.6, 0.128, 0.39).map((v, i) => v + [0.86, 0, 0.5][i]), 0.026, [0xff4a4a, 0x3a7ae8][k % 2], { rows: 2, sides: 5, stuff: SKIN.ICE });
  // Sparks where the light catches it.
  for (const [x, y, z, r] of [[-0.42, 0.86, 0.12, 0.034], [0.3, 0.84, 0.22, 0.03], [0.12, 0.94, 0.06, 0.036], [-0.12, 0.8, 0.34, 0.026], [0.52, 0.7, 0.1, 0.028], [-0.34, 0.24, 0.6, 0.028], [0.1, 0.2, 0.62, 0.024], [0.99, 0.56, 0.52, 0.028]]) G.orb([x, y, z], [r * 0.55, r, r * 0.55], 0xfff6b0, { rows: 2, sides: 4, smooth: false });
  return [pieces(K, G)];
}

/** A skull `s` high drawn with few faces: chin at y = 0, looking along +z, its jaw gone. */
function oldSkull(K, s, bone) {
  K.turn([0, s * 0.58, -s * 0.04], 'y', [-1, -0.7, 0, 0.7, 1].map((t) => [s * 0.36 * Math.sqrt(1 - t * t), s * 0.38 * t, bone]), { sides: 8, squash: 1.22, stuff: SKIN.BONE });
  K.box(-s * 0.21, s * 0.1, 0, s * 0.21, s * 0.46, s * 0.37, shade(bone, 0.94), { stuff: SKIN.BONE, skip: 'n' });
  K.bar([-s * 0.27, s * 0.68, s * 0.33], [s * 0.27, s * 0.68, s * 0.33], s * 0.12, s * 0.1, shade(bone, 1.04), { stuff: SKIN.BONE });
  for (const x of [-1, 1]) K.box(x * s * 0.06, s * 0.45, s * 0.35, x * s * 0.25, s * 0.63, s * 0.395, 0x1c1714, { stuff: SKIN.DARK, skip: 'n' });
}

/** A skull on a stake over a crossbar hung with long bones and red rags, all of it looking along +z. */
function skullTotem(seed) {
  const K = new Joiner(419 + seed);
  K.turn([0, 0, 0], 'y', [[0.13, 0], [0.105, 1.2, POLE[seed]], [0.075, 2.36, POLE[2]]], { sides: 6, stuff: SKIN.ROUGH, grain: 'along' });
  K.box(-0.18, 0, -0.17, 0.17, 0.13, 0.16, 0x6e6a60, { stuff: SKIN.STONE, skip: 'b' });
  footing(K, 0, 0, 0.2, 2, seed, [0x7a756a, 0x8a8478], 5);
  K.in([0, 2.24, 0], 0, () => skull(K, { s: 0.52, bone: BONES }));
  const [y, w] = [1.68, 0.5];
  K.rod([-w, y, 0.1], [w, y + 0.03, 0.1], [0.045, 0.04], 0x7a6a52, { sides: 5, stuff: SKIN.WOOD });
  lash(K, [0, y + 0.01, 0.02], [0, 1, 0.2], 0.13, 1, CORD, { sides: 7, thick: 0.05 });
  const bone = (p, q, r) => {
    K.rod(p, q, r, BONES, { sides: 5, stuff: SKIN.BONE, ends: '' });
    for (const e of [p, q]) for (const s of [-1, 1]) K.orb([e[0] + s * r * 0.95, e[1], e[2]], r * 1.35, shade(BONES, 0.96), { rows: 2, sides: 4, stuff: SKIN.BONE });
  };
  for (const s of [-1, 1]) {
    K.line([[s * 0.4, y + 0.02, 0.1], [s * 0.4, y - 0.24, 0.1]], 0.012, CORD, { sides: 3, ends: false });
    bone([s * 0.4, y - 0.24, 0.1], [s * 0.39, y - 0.62, 0.1], 0.034);
    for (const [x, l, c] of [[0.2, 0.62, 0xb01c20], [0.27, 0.4, 0x8a1418]]) K.cloth(1, 3, (i, j) => [s * x + (i - 0.5) * (0.085 - j * 0.014) + j * 0.012 * s, y - (j / 3) * l, 0.145 + Math.sin(j * 1.9 + x * 9) * 0.035], (i, j) => shade(c, 1.08 - j * 0.08), { out: [0, 0, 1], thin: 0.006 });
  }
  if (seed === 2) {
    // A second, smaller, on the end of the bar, and a rib standing by it.
    K.in([0.44, y + 0.02, 0.1], { yaw: 0.3 }, () => oldSkull(K, 0.32, shade(BONES, 0.94)));
    K.line([[-0.4, y - 0.02, 0.08], [-0.5, y + 0.24, 0.06], [-0.42, y + 0.48, 0.06], [-0.28, y + 0.6, 0.08]], (t) => 0.034 - t * 0.02, BONES, { sides: 4, stuff: SKIN.BONE });
  }
  return pieces(K);
}

export function buildSkullTotems() {
  return [skullTotem(1), skullTotem(2)];
}
