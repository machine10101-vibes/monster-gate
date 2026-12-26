/**
 * The Shadow King, lord of the Ashen Throne (src/data/throneLords.js), sculpted on the knights' rig (src/entities/knights.js)
 * but from his own armour: a tall suit of night-glass with nobody in it, ribs of black iron over a rift of violet light, blades
 * for shoulders, a crown of nine spikes over two lights in an empty helm, and a cloak that frays into shadow. He carries
 * Duskreaver. (The Holy Juggernaut's body is src/entities/juggernautForm.js.)
 *
 * All measures are in the rig's units (S); the game scales him to THRONE_SCALE.
 */
import * as THREE from 'three';
import { hash3, mix, shade } from '../engine/voxel.js';
import { SHADE } from '../data/throneLords.js';
import { vnoise } from './monsterKit.js';
import { J, frontZ, pick } from './knightKit.js';
import { nightfallVoxels } from './weaponsThrone.js';
import {
  CAPE_H, DECO, K, N, S, Sculpt, aimHammer, assemble, bakeKit, band, fringe,
  gripPoint, demonSkirt, holyCape, lineS, piece, qspike, reachArm, sel, shadeAll, shard, tiers, trim, tub,
} from './knights.js';

const TAU = Math.PI * 2;
const _v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** His pauldrons, on the body at each shoulder: they lean a little way with the arm, and never swing right over. */
function shoulders(rig, kit) {
  const out = [];
  for (const side of ['L', 'R']) {
    const cap = new THREE.Group();
    cap.position.copy(rig.parts[`arm${side}`].position);
    cap.add(piece(kit[`cap${side}`], rig.mat, rig.glowMat));
    rig.parts.body.add(cap);
    out.push([cap, rig.parts[`arm${side}`]]);
  }
  return out;
}
const STILL = new THREE.Quaternion();

/** Sets a weapon in both of his hands. `hi` and `lo` are the grips along it in the weapon's own metres. */
function twoHanded(rig, mesh, rest, { hi, lo, poleL = [-0.8, -0.5, -0.4], poleR = [0.9, -0.5, -0.3], caps = [] }) {
  const wp = new THREE.Group();
  wp.add(mesh);
  rig.parts.body.add(wp);
  rig.parts.weapon = wp;
  rig.rest = rest;
  const pl = _v(...poleL), pr = _v(...poleR);
  rig.hold = (p = rest) => {
    wp.position.set(...p.pos);
    wp.quaternion.copy(aimHammer(p.dir, p.face || [0, 0, 1]));
    const at = (m) => gripPoint(mesh, m, 1).applyQuaternion(wp.quaternion).add(wp.position);
    // One hand may leave the haft: `free` is where the left one goes instead.
    reachArm(rig, 'L', p.free ? _v(...p.free) : at(p.hi ?? hi), pl);
    reachArm(rig, 'R', at(p.lo ?? lo), pr);
    for (const [cap, arm] of caps) cap.quaternion.copy(STILL).slerp(arm.quaternion, 0.26);
  };
  rig.hold();
  return rig;
}

/* ================================================================== */
/* THE SHADOW KING                                                     */
/* ================================================================== */

const NIGHT = [0x17131f, 0x1d1828, 0x120f19, 0x252033, 0x0e0b14];
/** Night-glass plate: long flakes of near-black, a violet sheen where one faces the light. */
const night = (tone = 1, s = 5) => (x, y, z) => {
  const a = Math.floor((x + z + Math.floor(hash3(y >> 4, 0, 0, s) * 7)) / 6);
  const row = Math.floor((y + hash3(a, 1, 0, s + 1) * 9) / 13);
  const h = hash3(a, row, 0, s + 2);
  const edge = (((x + z) % 6) + 6) % 6 === 0;
  const c = h > 0.93 ? 0x43366a : h > 0.8 ? 0x30284a : NIGHT[Math.floor(h * 6.2) % 5];
  return shade(J(edge && h > 0.4 ? mix(c, 0x5a4a86, 0.4) : c, x, y, z, s + 3, 0.05), tone);
};
const nightTrim = (x, y, z) => J(hash3(x, y, z, 1100) < 0.4 ? 0x5c4e86 : 0x463a68, x, y, z, 1101, 0.08);
/** Blades and spikes of it: black at the root, violet-grey up the flank, pale at the point. */
const thorn = (s = 0) => (x, y, z, t) => J(t > 0.88 ? 0xc6b6ee : t > 0.7 ? 0x7f70aa : t > 0.45 ? 0x44395f : pick(NIGHT, x >> 1, y >> 1, z >> 1, 1102 + s), x, y, z, 1103 + s, 0.08);
const shredC = (s = 0) => (x, y, z, t, f) => (t > 0.82 ? J(0x6c5c98, x, y, z, 1110 + s, 0.1) : f > 0.74 && f < 0.9 ? J(0x3a3054, x, y, z, 1110 + s, 0.1) : J(pick(NIGHT, x >> 2, y >> 2, z >> 2, 1111 + s), x, y, z, 1112 + s, 0.12));
const rift = (d) => (d < 0.32 ? 0xffffff : d < 0.6 ? SHADE.violetHi : d < 0.85 ? SHADE.violet : 0x6a2ad8);

/** Light in the seams: the surface voxels of a plate that lie along a wandering line. */
function seams(M, seed, { scale = 0.05, width = 0.014, where = null } = {}) {
  const hits = [];
  for (let z = 1; z < M.sz - 1; z++) for (let y = 1; y < M.sy - 1; y++) for (let x = 1; x < M.sx - 1; x++) {
    const i = M.idx(x, y, z);
    if (!M.data[i] || M.tag[i] >= DECO || (where && !where(x / K, y / K, z / K))) continue;
    if (M.has(x + 1, y, z) && M.has(x - 1, y, z) && M.has(x, y + 1, z) && M.has(x, y - 1, z) && M.has(x, y, z + 1) && M.has(x, y, z - 1)) continue;
    const n = Math.abs(vnoise(x * scale, y * scale * 0.6, z * scale, seed) - 0.5);
    if (n < width) hits.push([x, y, z, n / width]);
  }
  for (const [x, y, z, q] of hits) M.set(x, y, z, q < 0.35 ? SHADE.violetHi : SHADE.violet, true);
}

const K_OY = 12;
function kingTorso() {
  const T = new Sculpt(84, 86, 60);
  const CX = 42;
  const CZ = 30;
  const ty = (y) => y + K_OY;
  T.as(0); tiers(T, CX, CZ, [[ty(-6), ty(12), 10.6, 7.8], [ty(37), ty(42), 5.4, 5]], night(0.7));
  // Narrow at the waist, broad across the ribs.
  T.as(2); tiers(T, CX, CZ, [[ty(-6), ty(-1.4), 14.4, 10.2]], night(0.94));
  T.as(3); tiers(T, CX, CZ, [[ty(-1.4), ty(3), 13.2, 9.6]], night(1));
  T.as(4); tiers(T, CX, CZ, [[ty(3), ty(6), 12, 8.8]], night(1.04));
  T.as(3); tiers(T, CX, CZ, [[ty(8), ty(11.6), 11.4, 8.6]], night(0.98));
  T.as(4); tiers(T, CX, CZ, [[ty(11.6), ty(15.4), 12.8, 9.4]], night(1.02));
  T.as(5); tiers(T, CX, CZ, [[ty(15.4), ty(20), 15, 10.6, 0, 0.6], [ty(20), ty(26), 17.4, 12, 0, 1], [ty(26), ty(31), 18.6, 12, 0, 0.8]], night(1.06));
  T.as(6); tiers(T, CX, CZ, [[ty(31), ty(34.6), 19.6, 10.8]], night(1.02));
  T.as(7); tiers(T, CX, CZ, [[ty(34.6), ty(38), 10.4, 8.8]], night(1.06));
  trim(T, nightTrim, 2);
  T.as(DECO);
  // Where a man's heart would be the plate stands open: a rift of violet light from throat to belly, black ribs over it.
  for (let y = N(ty(9)); y < N(ty(34)); y++) {
    const yu = (y + 0.5) / K - K_OY;
    const f = (yu - 9) / 25;
    const half = 1 + Math.sin(Math.min(1, f * 1.05) * Math.PI) * 5.4;
    for (let x = N(CX - half); x < N(CX + half); x++) {
      const dx = (x + 0.5) / K - CX;
      const d = Math.abs(dx) / half;
      const z = frontZ(T, x, y);
      if (z < 0) continue;
      const deep = Math.round((1 - d * d) * 7) + 1;
      for (let q = 0; q < deep; q++) T.clear(x, y, z - q);
      T.set(x, y, z - deep, rift(d * (0.75 + 0.5 * vnoise(x * 0.2, y * 0.14, 0, 1120))), true);
    }
  }
  for (let k = 0; k < 6; k++) {
    const y = ty(12 + k * 3.7);
    const w = 6.6 + Math.sin((k + 0.6) / 6 * Math.PI) * 2.6;
    for (const s of [-1, 1]) tub(T, [[CX + s * w, y + 1.6, CZ + 9.4 + k * 0.5], [CX + s * w * 0.62, y + 0.4, CZ + 12.6 + k * 0.4], [CX + s * 0.9, y - 1.8, CZ + 13.4 + k * 0.3]], 1.15, 0.6, (x, yy, z, t) => (t > 0.86 ? 0xa99ad2 : J(0x2c2540, x, yy, z, 1121, 0.12)));
  }
  // Splintered hems under each tier.
  fringe(T, CX, CZ + 0.6, ty(20), 16, 11.6, 3, (k) => 3 + (k * 5 % 4) * 1.2, shredC(0), { keep: (dx, dz) => dz < 4 || Math.abs(dx) > 8 });
  fringe(T, CX, CZ, ty(11.6), 12.6, 9.8, 2.6, (k) => 2.4 + (k * 3 % 5) * 0.8, shredC(1), { keep: (dx, dz) => dz < 4 || Math.abs(dx) > 4 });
  fringe(T, CX, CZ, ty(-1.4), 14.8, 10.8, 2.8, (k) => 4 + (k * 7 % 5) * 1.1, shredC(2));
  // The belt: a chain of violet stones in black claws.
  tiers(T, CX, CZ, [[ty(6), ty(8), 12.2, 9.2]], (x, y, z) => nightTrim(x, y, z));
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    sel(T, CX + Math.sin(a) * 12.4, ty(7), CZ + Math.cos(a) * 9.4, 1.5, 1.7, 1.5, (x, y, z) => (k ? 0x7a3ae0 : SHADE.violetHi));
  }
  qspike(T, CX, ty(5), CZ + 9.4, 0, -1, 0.2, 9, 1.6, thorn(1));
  // The collar: a fan of blades standing up behind the head.
  for (let k = 0; k < 9; k++) {
    const a = (k / 8 - 0.5) * 2.5;
    const len = 26 - Math.abs(k - 4) * 2.6;
    shard(T, CX + Math.sin(a) * 9.4, ty(33.6), CZ - 5 - Math.cos(a) * 3.4, [Math.sin(a) * 0.72, 1, -0.34], len, 2.5, 3, (x, y, z, t, e) => (e || t > 0.9 ? J(0x8a7ab8, x, y, z, 1122, 0.08) : t < 0.16 ? nightTrim(x, y, z) : J(pick(NIGHT, x >> 2, y >> 2, 0, 1123), x, y, z, 1124, 0.1)), [Math.cos(a), 0, Math.sin(a) * 0.4]);
    for (let q = 0; q < N(len * 0.6); q++) {
      const t = q / N(len);
      const X = CX + Math.sin(a) * 9.4 + Math.sin(a) * 0.72 * len * t * 0.8, Y = ty(33.6) + len * t * 0.8;
      const z = frontZ(T, N(X), N(Y));
      if (k > 0 && k < 8 && t < 0.5 && z > 0 && z < N(CZ - 4)) T.set(N(X), N(Y), z, SHADE.violet, true);
    }
  }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) qspike(T, CX + s * (8 + k * 3.8), ty(34), CZ + 6 - k * 1.5, s * (0.3 + k * 0.2), 0.9, 0.6, 7 - k, 1.2, thorn(2 + k));
  seams(T, 1130, { where: (x, y, z) => z < CZ + 8 || Math.abs(x - CX) > 9 });
  shadeAll(T);
  return T;
}

function kingHead() {
  const H = new Sculpt(56, 78, 48);
  const CX = 28;
  const CZ = 22;
  H.as(0); tiers(H, CX, CZ, [[0, 5, 5, 4.6]], night(0.7));
  H.as(2); tiers(H, CX, CZ - 0.6, [[3.4, 9, 7.8, 7.6]], night(0.9));
  H.as(3); tiers(H, CX, CZ - 1, [[9, 24, 8.8, 9.6]], night(1.02), 2.6);
  // Long cheek plates run down to two points before the chin.
  for (const s of [-1, 1]) { H.as(4); tiers(H, CX + s * 5.2, CZ + 5, [[4.4, 19, 3.6, 5.4]], night(1.1), 2.6); }
  H.as(5); tiers(H, CX, CZ - 1, [[24, 26.4, 9.4, 10.2], [26.4, 28.4, 7.6, 8.4], [28.4, 29.6, 5, 5.8]], night(1.06));
  trim(H, nightTrim, 2);
  H.as(DECO);
  // Nothing behind the visor: a tall black hollow, two slanted lights in it.
  for (let y = N(5); y < N(21.4); y++)
    for (let x = N(CX - 7); x < N(CX + 7); x++) {
      const dx = Math.abs((x + 0.5) / K - CX), yu = (y + 0.5) / K;
      const brow = yu < 21.2 - Math.max(0, 5.4 - dx) * 0.42;
      const slot = (yu > 13.6 + dx * 0.1 && dx < 6.6 && brow) || dx < 1.7 - Math.max(0, 9 - yu) * 0.14;
      if (!slot) continue;
      const z = frontZ(H, x, y);
      if (z < 0) continue;
      const floor = N(CZ + 3.4);
      for (let q = z; q > floor; q--) H.clear(x, y, q);
      H.set(x, y, floor, J(0x05040a, x, y, 0, 1131, 0.3));
      const ey = 16.4 + dx * 0.36;
      if (dx > 1.5 && dx < 5.7 && Math.abs(yu - ey) < 1.25 * Math.sin(((dx - 1.5) / 4.2) * Math.PI) + 0.2) for (let q = 0; q < 2; q++) H.set(x, y, N(CZ + 5) + q, Math.abs(yu - ey) < 0.55 ? 0xffffff : SHADE.violetHi, true);
    }
  for (const s of [-1, 1]) {
    lineS(H, 2, 1, CX + s * 1.6, 21, CX + s * 7.4, 23, nightTrim, 3, 1);
    qspike(H, CX + s * 5.2, 5.6, CZ + 8, s * 0.1, -1, 0.35, 7, 1.7, thorn(5));
    qspike(H, CX + s * 8.6, 14, CZ - 2, s, 0.3, -0.5, 7.5, 1.5, thorn(6));
    qspike(H, CX + s * 8.6, 9.4, CZ - 2, s, 0, -0.6, 5.6, 1.2, thorn(7));
  }
  // The crown: a band of black iron, a violet stone at the brow, nine jagged spikes, the tallest over the brow.
  tiers(H, CX, CZ - 1, [[22.6, 26, 10.4, 11.2]], (x, y, z) => (y < N(23.4) || y > N(25.2) ? nightTrim(x, y, z) : J(0x1c1728, x, y, z, 1132, 0.1)));
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    const X = CX + Math.sin(a) * 9.4, Z = CZ - 1 + Math.cos(a) * 10.2;
    const len = k === 0 ? 27 : k === 1 || k === 8 ? 19 : k % 2 ? 21 : 15;
    shard(H, X, 25, Z, [Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3 - 0.04], len, k === 0 ? 2.9 : 2.4, 5, (x, y, z, t, e) => (t > 0.9 ? 0xd8caf6 : e ? J(0x7566a2, x, y, z, 1133, 0.08) : J(pick(NIGHT, x >> 2, y >> 2, z >> 2, 1134), x, y, z, 1135, 0.1)), [Math.cos(a), 0, -Math.sin(a)]);
    qspike(H, CX + Math.sin(a + 0.35) * 9.6, 25, CZ - 1 + Math.cos(a + 0.35) * 10.4, Math.sin(a + 0.35) * 0.5, 1, Math.cos(a + 0.35) * 0.5, 6, 1.2, thorn(8 + k));
  }
  for (let y = -5; y <= 5; y++) for (let x = -3; x < 3; x++) {
    const q = Math.abs(x + 0.5) / 3 + Math.abs(y) / 5.6;
    if (q > 1.15) continue;
    const z = frontZ(H, N(CX) + x, N(24.4) + y);
    if (z >= 0) for (let e = 1; e < 3; e++) H.set(N(CX) + x, N(24.4) + y, z + e, q > 0.85 ? 0xa99ad2 : rift(q), q <= 0.85);
  }
  seams(H, 1140, { width: 0.01, where: (x, y, z) => z < CZ + 4 });
  shadeAll(H);
  return H;
}

const KA_PIVOT = 46;
const KA_ELBOW = 25;
function kingArm(s) {
  const A = new Sculpt(80, 50, 64);
  const CX = 40;
  const CZ = 32;
  A.as(0);
  tiers(A, CX, CZ, [[26, 45, 6.4, 6.2]], night(0.8));
  tiers(A, CX, CZ + 0.4, [[1.6, 7.6, 6, 6.4]], night(1.1), 3);
  // Clawed fingers folded over the grip.
  for (let i = 0; i < 4; i++) { tiers(A, CX - 4.6 + i * 3, CZ + 6.9, [[1.4, 5.8, 1.35, 1.9]], night(1.4), 4); qspike(A, CX - 4.6 + i * 3, 2, CZ + 8, 0, -1, -0.25, 4, 1, thorn(20 + i)); }
  tiers(A, CX - s * 5.8, CZ + 3.4, [[2, 6.8, 1.5, 2.6]], night(1.3), 4);
  // The vambrace: three lapped lames, blades swept back along the outside.
  for (let k = 0; k < 3; k++) { A.as(2 + k); tiers(A, CX, CZ, [[7.6 + k * 4.8, 13 + k * 4.8, 6.8 + k * 0.6, 6.8 + k * 0.6]], night(0.98 + k * 0.05), 2.6); }
  A.as(6); tiers(A, CX, CZ - 0.6, [[22.4, 24.4, 7.2, 7.2], [24.4, 27.4, 8.2, 8.2], [27.4, 28.8, 6.6, 6.6]], night(1.08));
  trim(A, nightTrim, 2);
  A.as(DECO);
  shard(A, CX + s * 6.6, 12, CZ - 1, [s * 0.8, 1, -0.35], 17, 2.6, 3, wingC, [0, 0, 1]);
  shard(A, CX + s * 7, 8.6, CZ - 1, [s * 1, 0.7, -0.35], 11, 2.2, 3, wingC, [0, 0, 1]);
  qspike(A, CX, 26, CZ - 7, 0, 0.25, -1, 9, 1.6, thorn(26));
  seams(A, 1160 + s, { width: 0.013 });
  shadeAll(A);
  return A;
}
/** The blades of his armour: pale along the edge and at the point. */
const wingC = (x, y, z, t, e) => (e ? J(0x8a7ab8, x, y, z, 1150, 0.08) : t > 0.92 ? 0xd8caf6 : J(pick(NIGHT, x >> 2, y >> 2, z >> 2, 1151), x, y, z, 1152, 0.1));

function kingPauldron(s) {
  const A = new Sculpt(100, 100, 64);
  const CX = 50;
  const CZ = 32;
  const PX = CX + s * 3;
  A.as(3); tiers(A, PX, CZ, [[40, 44, 11, 10.6]], night(0.94));
  A.as(4); tiers(A, PX, CZ, [[44, 49, 12.8, 12.2]], night(1));
  A.as(5); tiers(A, PX, CZ, [[49, 53, 12.4, 11.8], [53, 56, 10.4, 9.8], [56, 58, 7, 6.8]], night(1.07));
  trim(A, nightTrim, 2);
  A.as(DECO);
  fringe(A, PX, CZ, 49, 13.4, 12.8, 3, (k) => 3.4 + (k * 5 % 4) * 1.3, shredC(3));
  fringe(A, PX, CZ, 44, 11.6, 11.2, 3, (k) => 3 + (k * 3 % 5) * 1, shredC(4));
  // Its blades sweep up and out like a black wing, broad side on to whoever stands before him.
  for (const [dx, y, dz, dir, len, hw] of [
    [3, 52, 0, [s * 0.72, 1, -0.06], 38, 4.4], [6.5, 49.6, 1, [s * 1.1, 0.72, 0.04], 31, 4], [8, 46, 0, [s * 1.4, 0.3, 0.08], 22, 3.4],
    [2, 54, -6, [s * 0.45, 1, -0.5], 28, 3.4], [2, 53, 7, [s * 0.5, 0.9, 0.5], 17, 2.8],
  ]) {
    const l = Math.hypot(dir[0], dir[1]);
    shard(A, PX + s * dx, y, CZ + dz, dir, len, hw, 5, wingC, [-dir[1] / l, dir[0] / l, 0]);
  }
  sel(A, PX, 50.6, CZ + 11.6, 2.6, 3, 1.7, (x, y, z) => nightTrim(x, y, z));
  for (let y = N(49); y < N(52.4); y++) for (let x = N(PX - 1.6); x < N(PX + 1.6); x++) { const z = frontZ(A, x, y); if (z >= 0) A.set(x, y, z, rift(Math.hypot((x + 0.5) / K - PX, ((y + 0.5) / K - 50.7)) / 1.9), true); }
  seams(A, 1160 + s, { width: 0.013 });
  shadeAll(A);
  return A;
}

const KL_PIVOT = 44;
const KL_KNEE = 22;
function kingLeg() {
  const L = new Sculpt(48, 54, 56);
  const CX = 24;
  const CZ = 21;
  L.as(0); tiers(L, CX, CZ, [[22, 47, 6.8, 6.6]], night(0.8));
  L.as(3); tiers(L, CX, CZ, [[26, 34, 8.4, 8]], night(0.98), 2.8);
  L.as(4); tiers(L, CX, CZ, [[34, 45, 9.2, 8.8]], night(1.03), 2.8);
  for (let k = 0; k < 3; k++) { L.as(3 + k); tiers(L, CX, CZ + 0.4, [[6 + k * 4.6, 11.4 + k * 4.6, 6 + k * 0.6, 6.6 + k * 0.6]], night(0.96 + k * 0.05), 2.6); }
  L.as(6); tiers(L, CX, CZ + 3.2, [[19.6, 21.4, 6.8, 6], [21.4, 25, 7.8, 7], [25, 26.6, 6, 5.4]], night(1.1));
  L.as(2); tiers(L, CX, CZ - 4, [[0, 6, 5.8, 4.4]], night(0.9), 2.8);
  L.as(3); tiers(L, CX, CZ + 6, [[0, 3.8, 7, 11.6], [3.8, 6.4, 6, 8.4, 0, -1.6]], night(0.98), 2.8);
  trim(L, nightTrim, 2);
  L.as(DECO);
  fringe(L, CX, CZ, 34, 9.8, 9.4, 2.8, (k) => 3 + (k * 5 % 4), shredC(5), { p: 2.8 });
  fringe(L, CX, CZ, 26, 9, 8.6, 2.8, (k) => 2.4 + (k * 3 % 4) * 0.8, shredC(6), { p: 2.8 });
  // A blade over the knee, spurs at the heel, and a sabaton that ends in three claws.
  shard(L, CX, 21.6, CZ + 9.4, [0, 1, 0.34], 15, 2.6, 3, (x, y, z, t, e) => (e ? J(0x8a7ab8, x, y, z, 1170, 0.08) : J(pick(NIGHT, x >> 2, y >> 2, 0, 1171), x, y, z, 1172, 0.1)));
  for (let k = -1; k <= 1; k++) qspike(L, CX + k * 4.2, 2, CZ + 16, k * 0.2, 0, 1, 9 - Math.abs(k) * 2, 1.7, thorn(30 + k));
  for (const sd of [-1, 1]) { qspike(L, CX + sd * 6.6, 14, CZ - 1, sd, 0.6, -0.5, 8, 1.3, thorn(33)); qspike(L, CX + sd * 7.4, 23, CZ, sd, 0.4, -0.2, 6, 1.2, thorn(34)); }
  qspike(L, CX, 5, CZ - 8, 0, 0.6, -1, 8, 1.3, thorn(35));
  seams(L, 1180, { width: 0.012 });
  shadeAll(L);
  return L;
}

const SHROUD = [0x1a1524, 0x15111d, 0x201a2c, 0x110e18, 0x272036];
let kingKit_ = null;
const kingKit = () =>
  (kingKit_ = kingKit_ || bakeKit((add, limb, gear) => ({
    torso: add(kingTorso(), 42, K_OY, 30),
    head: add(kingHead(), 28, 4, 22),
    armL: limb(kingArm(-1), 40, KA_PIVOT, 32, KA_ELBOW),
    armR: limb(kingArm(1), 40, KA_PIVOT, 32, KA_ELBOW),
    capL: add(kingPauldron(-1), 50, KA_PIVOT, 32),
    capR: add(kingPauldron(1), 50, KA_PIVOT, 32),
    leg: limb(kingLeg(), 24, KL_PIVOT, 21, KL_KNEE),
    cloth: add(demonSkirt({ cloth: SHROUD, trimC: 0x4a3c6c, tipC: 0x8a6ad0 }), 32, 43, 8),
    // The cloak frays into shadow: holes open in it toward the hem, and the last threads burn violet.
    cape: add(holyCape({
      cloth: SHROUD, rag: 2.6,
      edgeC: (x, y, z) => (hash3(x >> 1, y >> 2, z, 1190) < 0.34 ? J(SHADE.violet, x, y, z, 1191, 0.1) : J(0x3c3058, x, y, z, 1192, 0.12)),
      pinC: (x, y, z) => J(0x2c2342, x, y, z, 1193, 0.1),
      badge: (dx, y, t, vx, vy) => {
        const n = vnoise(vx * 0.07, vy * 0.045, 0, 1194);
        if (t > 0.42 && n > 0.93 - (t - 0.42) * 0.5) return null;
        if (t > 0.42 && n > 0.88 - (t - 0.42) * 0.5) return J(0x5a3e96, vx, vy, 0, 1195, 0.1);
        // Nine spikes under a black sun: the King's own mark, in violet thread.
        const yy = y - 43;
        const d = Math.hypot(dx, yy);
        if (Math.abs(d - 7) < 0.8) return J(0x8a5ae0, vx, vy, 0, 1196, 0.08);
        const a = (Math.atan2(dx, yy) / TAU + 1) * 9;
        const off = Math.abs(a - Math.round(a)) * 2;
        const long = Math.round(a) % 9 === 0 ? 9 : 6;
        return d > 7 && d < 7.8 + long && off < 0.6 * (1 - (d - 7.8) / long) ? J(0x8a5ae0, vx, vy, 0, 1197, 0.08) : undefined;
      },
    }), 46, CAPE_H + 3, 9),
    weapon: gear(nightfallVoxels()),
  })));

/** How he stands: the greatsword upright before him, its point over his head. */
export const SHADOW_KING_HOLD = { pos: [0.18, -0.04, 0.96], dir: [-0.66, 1, 0.14], face: [0, 0, 1] };

export function buildShadowKing() {
  const kit = kingKit();
  const rig = assemble({
    hipY: 44 * 1.12,
    headPos: [0, 38, 1],
    arm: { pivot: KA_PIVOT, elbow: KA_ELBOW, sx: 21.5, sy: 30, sz: 0, handY: 4 },
    leg: { pivot: KL_PIVOT, knee: KL_KNEE, sx: 8.6, sy: 1.12 },
    clothPos: [0, 7, 10.4],
    capePos: [0, 32, -12.5],
  }, kit);
  rig.dims = { upperArm: 21 * S, foreArm: 21 * S };
  rig.parts.cape.children[0].scale.set(1.12, 1.22, 1.1);
  rig.parts.cloth.children[0].scale.x = 0.68;
  const blade = piece(kit.weapon, rig.gearMat, rig.glowMat);
  blade.scale.setScalar(1.5);
  return twoHanded(rig, blade, SHADOW_KING_HOLD, { hi: 0.22, lo: -0.08, caps: shoulders(rig, kit) });
}
