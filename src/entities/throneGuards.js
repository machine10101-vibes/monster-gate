/**
 * The knights who keep the throne of Hellspire (src/data/throneLords.js), sculpted from the armour of the keeps' own watch
 * (src/entities/knights.js) and dressed for the hall they stand in. (Dawnspire's have bodies of their own:
 * throneguard.js, lightbearer.js and dawnMarshal.js. So have Hellspire's Throneguard and Hellcaster: hellguard.js, hellcaster.js.)
 *
 *   Hellspire   Malgrath, ram-horned, his plate cracked with fire and a skull on either shoulder
 *
 * Only the pieces that differ are carved here. The rest are the old knights' own, baked once and shared.
 */
import * as THREE from 'three';
import { hash3, shade } from '../engine/voxel.js';
import { DEMON, HOLY } from '../data/knights.js';
import { gripRoll } from './weaponModels.js';
import { vnoise } from './monsterKit.js';
import { J } from './knightKit.js';
import { GORE, malgrathFangVoxels } from './weaponsThrone.js';
import {
  DECO, DEMON_RIG, K, N, S,
  aimHammer, assemble, bakeKit, band, demonArm, demonHead, demonKnightKit, demonSkirt, demonTorso, gold, goldLo,
  holyCape, piece, qspike, reachArm, spikeC, tub, CAPE_H, D_OY,
} from './knights.js';

const _v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ marks sewn, set and burnt into the armour */

/** A gold sun on a cape: a disc, sixteen rays and a white heart. (cx 0, cy) in units, r its disc. */
export const sunBadge = (cy, r = 7) => (dx, y, t, vx, vy) => {
  const dy = y - cy;
  const d = Math.hypot(dx, dy);
  if (d > r * 2.3) return undefined;
  if (d < r * 0.42) return 0xfff6d6;
  if (d < r * 0.56) return goldLo(vx, vy, 0, 90);
  if (d < r) return gold(vx, vy, 0, 91);
  if (d < r * 1.14) return undefined;
  const a = (Math.atan2(dy, dx) / TAU + 1) * 16;
  const off = Math.abs(a - Math.round(a)) * 2;
  const long = Math.round(a) % 2 ? r * 1.75 : r * 2.25;
  return d < long && off < 0.72 * (1 - (d - r) / (long - r)) + 0.08 ? gold(vx, vy, 0, 92) : undefined;
};
/** A horned skull burnt into a red cape in black. */
const skullBadge = (cy) => (dx, y, t, vx, vy) => {
  const ax = Math.abs(dx);
  const dy = y - cy;
  const skull = Math.hypot(ax / 6.4, dy / 6) < 1 || (ax < 3.8 && dy < -3 && dy > -9.4);
  const horn = Math.abs(Math.hypot(ax - 4, dy - 9) - 6.4) < 1.5 - Math.max(0, dy - 7) * 0.09 && dy > 3 && ax > 5;
  if (!skull && !horn) return undefined;
  const eye = Math.hypot(ax - 2.7, dy + 0.4) < 1.8;
  const tooth = dy < -6.4 && Math.floor(ax * 1.4) % 2 === 1;
  if (skull && (eye || tooth || (ax < 0.8 && dy < -2 && dy > -4.4))) return undefined;
  return J(0x140707, vx, vy, 0, 95, 0.12);
};
/** Fire showing through cracked plate: hairline cracks over the surface of every plate that is not trim. */
export function crackle(M, seed, { width = 0.02, scale = 0.075, cols = [DEMON.glow, DEMON.glowHi, DEMON.glowCore], where = null } = {}) {
  const { sx, sy, sz } = M;
  const hits = [];
  for (let z = 1; z < sz - 1; z++)
    for (let y = 1; y < sy - 1; y++)
      for (let x = 1; x < sx - 1; x++) {
        const i = M.idx(x, y, z);
        if (!M.data[i] || M.tag[i] >= DECO || (where && !where(x / K, y / K, z / K))) continue;
        if (M.has(x + 1, y, z) && M.has(x - 1, y, z) && M.has(x, y + 1, z) && M.has(x, y - 1, z) && M.has(x, y, z + 1) && M.has(x, y, z - 1)) continue;
        const n = Math.abs(vnoise(x * scale, y * scale, z * scale, seed) - 0.5);
        if (n < width) hits.push([x, y, z, n / width]);
      }
  for (const [x, y, z, q] of hits) M.set(x, y, z, q < 0.3 ? cols[2] : q < 0.65 ? cols[1] : cols[0], true);
}
/** A skull of old bone, r units across, its face to +z. */
function boneSkull(M, cx, cy, cz, r, seed = 0) {
  const R = Math.ceil(r * 1.5 * K);
  for (let iz = -R; iz <= R; iz++)
    for (let iy = -R; iy <= R; iy++)
      for (let ix = -R; ix <= R; ix++) {
        const dx = (ix + 0.5) / K / r, dy = (iy + 0.5) / K / r, dz = (iz + 0.5) / K / r;
        const ax = Math.abs(dx);
        const dome = Math.hypot(dx, dy * 0.98, dz * 0.92) < 1;
        const jaw = ax < 0.6 && dy > -1.45 && dy < -0.4 && dz > -0.3 && dz < 0.86;
        if (!dome && !jaw) continue;
        const X = Math.round(cx * K) + ix, Y = Math.round(cy * K) + iy, Z = Math.round(cz * K) + iz;
        const eye = dz > 0.3 && Math.hypot(ax - 0.4, dy + 0.02) < 0.27;
        const nose = dz > 0.62 && ax < 0.14 && dy < -0.26 && dy > -0.56;
        const gap = jaw && dz > 0.62 && dy < -0.84 && (Math.abs(dy + 1.08) < 0.09 || Math.floor(ax * 9) % 2 === 1);
        if (eye) { if (dz < 0.62) M.set(X, Y, Z, Math.hypot(ax - 0.4, dy + 0.02) < 0.15 ? DEMON.glowHi : 0x100606, Math.hypot(ax - 0.4, dy + 0.02) < 0.15); continue; }
        M.set(X, Y, Z, nose || gap ? 0x1a1010 : shade(J(hash3(X >> 1, Y >> 1, Z >> 1, 97 + seed) < 0.3 ? 0xa89878 : 0xc6b694, X, Y, Z, 98 + seed, 0.06), dy < -0.4 ? 0.84 : 1));
      }
}

/* ------------------------------------------------------------------ heads */

/** A halo stood up behind the helm: a ring of light in a gold rim, with rays. (units; r its radius) */
export function halo(H, CX, cy, z, r, { rays = 16, long = 6, th = 2 } = {}) {
  const R = Math.ceil((r + long + 1) * K);
  const Z = N(z);
  for (let iy = -R; iy <= R; iy++)
    for (let ix = -R; ix <= R; ix++) {
      const dx = (ix + 0.5) / K, dy = (iy + 0.5) / K;
      const d = Math.hypot(dx, dy);
      const x = CX * K + ix, y = Math.round(cy * K) + iy;
      if (Math.abs(d - r) < 2.1) {
        const lit = Math.abs(d - r) < 0.9;
        for (let q = 0; q < th; q++) H.set(x, y, Z + q, lit ? (Math.abs(d - r) < 0.5 ? 0xfffbe8 : 0xffe9a0) : gold(x, y, q, 72), lit);
        continue;
      }
      if (d < r + 1.5) continue;
      const a = (Math.atan2(dy, dx) / TAU + 1) * rays;
      const off = Math.abs(a - Math.round(a)) * 2;
      const len = Math.round(a) % 2 ? long * 0.6 : long;
      if (d < r + 1.5 + len && off < 0.6 * (1 - (d - r - 1.5) / len) + 0.1) for (let q = 0; q < th; q++) H.set(x, y, Z + q, d > r + len ? HOLY.goldHi : gold(x, y, q, 73));
    }
}
/** A curved round horn from the side of a helm: pts in units, ringed, pale at its point. */
function bullHorn(H, pts, r0, dark = 0x1a181c, light = 0x3a363e, seed = 0) {
  tub(H, pts, r0, 0.5, (x, y, z, t) => (t > 0.86 ? 0xa8a0a8 : J(Math.floor(t * 30) % 3 === 0 ? dark : light, x, y, z, 930 + seed, 0.1)));
}

/* ------------------------------------------------------------------ kits */

const demonCape = (o = {}) => holyCape({
  cloth: GORE.cloth, rag: 1.9,
  edgeC: (x, y, z) => J(GORE.edge, x, y, z, 940, 0.2),
  pinC: (x, y, z) => J(0x3a0c0a, x, y, z, 941, 0.12),
  ...o,
});

let kits = {};
const kitOf = (id, make) => (kits[id] = kits[id] || make());

/** Standing fire: yellow-white where it is fed, orange up its height, red where a tongue parts from it. */
const flameAt = (t, x, y, z) => {
  const n = t * 1.15 + (vnoise(x * 0.28, y * 0.12, z * 0.28, 981) - 0.5) * 0.7;
  return n < 0.16 ? 0xffe9b0 : n < 0.36 ? 0xffb544 : n < 0.62 ? 0xff7a24 : n < 0.86 ? 0xf0421a : 0xb82410;
};
const ram = (H, CX, CZ) => {
  for (const s of [-1, 1]) {
    // Ram's horns: back from the brow, down round the ear and forward again.
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const a = 1.5 + (k / 16) * 5.4;
      const r = 12 - k * 0.42;
      pts.push([CX + s * (9.5 + k * 0.95), 19 + Math.sin(a) * r, CZ - 1 + Math.cos(a) * r]);
    }
    bullHorn(H, pts, 4.8, 0x4a382e, 0x8a705a, 3);
  }
  // A crown of iron, and hellfire standing in it.
  band(H, 23, 25.6, (x, y, z) => J(0x55555f, x, y, z, 967, 0.12));
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    qspike(H, CX + Math.sin(a) * 8.6, 25, CZ - 1 + Math.cos(a) * 9.6, Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35, k % 3 ? 8 : 12, 1.4, spikeC(970 + k));
  }
  for (let y = N(28); y < N(47); y++) {
    const t = (y / K - 28) / 19;
    for (let z = N(CZ - 9); z < N(CZ + 7); z++)
      for (let x = N(CX - 8); x < N(CX + 8); x++) {
        const dx = (x + 0.5) / K - CX, dz = (z + 0.5) / K - CZ + 1;
        const lick = 7.4 * (1 - t) ** 0.8 * (0.62 + 0.62 * vnoise(x * 0.13, y * 0.05, z * 0.13, 980));
        const d = Math.hypot(dx, dz) / Math.max(0.4, lick);
        if (d < 1) H.set(x, y, z, flameAt(t, x, y, z), true);
      }
  }
};
const hellMarshalKit = () => kitOf('hellmarshal', () => bakeKit((add, limb, gear) => {
  const cracked = (M, seed) => { crackle(M, seed, { width: 0.017 }); return M; };
  const arm = (s) => {
    const A = demonArm(s);
    A.as(DECO);
    boneSkull(A, 26 + s * 4, 47.5, 24 + 11.5, 6.2, s + 1);
    return cracked(A, 990 + s);
  };
  return {
    torso: add(cracked(demonTorso(), 985), 38, D_OY, 24),
    head: add(demonHead({ crown: false, dress: ram }), 28, 5, 24),
    armL: limb(arm(-1), 26, 42, 24, 24),
    armR: limb(arm(1), 26, 42, 24, 24),
    cloth: add(demonSkirt({ cloth: GORE.cloth, trimC: GORE.edge, tipC: 0xc8582a }), 32, 43, 8),
    cape: add(demonCape({ cloth: [0x1c1416, 0x161012, 0x241a1c, 0x100b0c, 0x2c1e20], pinC: (x, y, z) => J(0x8a2414, x, y, z, 968, 0.14), badge: (dx, y, t, vx, vy) => (skullBadge(43)(dx, y, t, vx, vy) ? J(0x9a2a18, vx, vy, 0, 969, 0.14) : undefined) }), 46, CAPE_H + 3, 9),
    fang: gear(malgrathFangVoxels()),
  };
}));

/* ------------------------------------------------------------------ rigs */

const DIMS = { upperArm: 18 * S, foreArm: 20 * S };

const HELL_HOLD = { pos: [-0.66, 0.2, 0.74], dir: [-0.12, 1, 0.12] };
export function buildHellMarshal() {
  const kit = hellMarshalKit();
  const base = demonKnightKit();
  const rig = assemble(DEMON_RIG, kit, base);
  rig.dims = DIMS;
  const sw = new THREE.Group();
  const scale = 0.92;
  // The base knight's sword and shield are drawn from its own atlas.
  const oldGear = rig.gearMat.clone();
  oldGear.map = base.tex;
  const blade = piece(base.sword, oldGear, rig.glowMat);
  blade.scale.setScalar(scale);
  sw.add(blade);
  rig.parts.body.add(sw);
  rig.parts.weapon = sw;
  const sh = new THREE.Group();
  const face = piece(base.shield, oldGear, rig.glowMat);
  face.rotation.x = Math.PI / 2;
  face.scale.setScalar(2.05);
  sh.add(face);
  sh.position.set(1.0, 0.02, 0.5);
  sh.rotation.y = 0.22;
  rig.parts.body.add(sh);
  rig.parts.shield = sh;
  // Malgrath's Fang rides at his belt.
  const fang = piece(kit.fang, rig.gearMat, rig.glowMat);
  fang.scale.setScalar(1.25);
  fang.position.set(-0.46, 0.06, 0.36);
  fang.rotation.set(1.95, 0.35, -0.5);
  rig.parts.hip.add(fang);
  const roll = new THREE.Quaternion().setFromAxisAngle(_v(0, 0, 1), gripRoll('demonsword'));
  rig.poses = { guard: HELL_HOLD };
  rig.headAt = 1.6 * (scale / 0.78);
  rig.holdGear = (p = HELL_HOLD) => {
    sw.position.set(...p.pos);
    sw.quaternion.copy(aimHammer(p.dir, p.face || [0, 0, 1])).multiply(roll);
    const grip = _v(0, 0, 8 * 0.015 * scale).applyQuaternion(sw.quaternion).add(sw.position);
    reachArm(rig, 'L', grip, _v(-0.8, -0.5, -0.3));
    reachArm(rig, 'R', _v(0.78, 0.18, 0.28), _v(0.9, -0.6, -0.2));
  };
  rig.holdGear();
  return rig;
}
