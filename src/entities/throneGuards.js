/**
 * The knights who keep the two thrones (src/data/throneLords.js), sculpted from the armour of the keeps' own watch
 * (src/entities/knights.js) and dressed for the hall they stand in.
 *
 *   Dawnspire   the Throneguard in Dawnspire's blue with a horsehair crest and the Dawn Glaive; the Lightbearer,
 *               hooded, a halo behind the helm, with a sun on a staff; Ser Aurelion, gilded and crowned, with the Daystar
 *   Hellspire   the Throneguard under a bull's horns and a blood-red cape; the Hellcaster in a cowl with the
 *               Hellbrand in one hand and a coal of hellfire over the other; Malgrath, ram-horned, his plate cracked
 *               with fire and a skull on either shoulder
 *
 * Only the pieces that differ are carved here. The rest are the old knights' own, baked once and shared.
 */
import * as THREE from 'three';
import { hash3, shade } from '../engine/voxel.js';
import { DEMON, HOLY } from '../data/knights.js';
import { gripRoll } from './weaponModels.js';
import { vnoise } from './monsterKit.js';
import { J, pick, topY } from './knightKit.js';
import { AZURE, GORE, dawnGlaiveVoxels, daystarVoxels, hellbrandVoxels, malgrathFangVoxels } from './weaponsThrone.js';
import {
  DECO, DEMON_RIG, HOLY_RIG, K, N, S,
  aimHammer, assemble, bakeKit, band, demonArm, demonHead, demonKnightKit, demonSkirt, demonTorso, gold, goldLo, goldTip, gripPoint,
  holyArm, holyCape, holyHead, holyKnightKit, holyTabard, holyTorso, piece, qspike, reachArm, spikeC, tub, CAPE_H, D_OY, H_OY,
} from './knights.js';

const _v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const azure = (x, y, z, s = 0) => J(pick(AZURE.cloth, x >> 1, y >> 1, z >> 1, 900 + s), x, y, z, 901 + s, 0.05);
const gore = (x, y, z, s = 0) => J(pick(GORE.cloth, x >> 1, y >> 1, z >> 1, 910 + s), x, y, z, 911 + s, 0.07);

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
/** A gold cross with flared arms, for a throneguard's cape. */
const crossBadge = (cy) => (dx, y, t, vx, vy) => {
  const dy = y - cy;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const long = dy < 0 ? 15 : 10;
  const arm = Math.min(ax < 1.5 + ay * 0.13 && ay < long ? 0 : 1, ay < 1.5 + ax * 0.13 && ax < 10 ? 0 : 1);
  if (arm) return undefined;
  const rim = !(ax < 0.7 + ay * 0.13 && ay < long - 1) && !(ay < 0.7 + ax * 0.13 && ax < 9);
  return rim ? goldLo(vx, vy, 0, 93) : gold(vx, vy, 0, 94);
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
/** Turns the plates that `pick(tag, yu)` names from white to gold, keeping their shading. */
function gild(M, want) {
  for (let i = 0; i < M.data.length; i++) {
    const v = M.data[i];
    if (!v || M.tag[i] >= DECO || !want(M.tag[i])) continue;
    const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
    if (Math.max(r, g, b) - Math.min(r, g, b) > 60) continue;
    const l = (r + g + b) / 3 / 214;
    const x = i % M.sx;
    const y = Math.floor(i / M.sx) % M.sy;
    M.data[i] = (v & ~0xffffff) | (shade(hash3(x >> 1, y >> 1, i >> 9, 96) < 0.3 ? 0xf0c550 : 0xe0ad38, l) & 0xffffff);
  }
  return M;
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

/** Horsehair standing in a gold comb from the brow to the nape. */
function plume(H, CX, CZ) {
  for (let z = N(CZ - 13); z <= N(CZ + 9.5); z++) {
    const zu = z / K;
    // It grows from the dome itself, not from the spike over the brow.
    const top = Math.min(topY(H, CX * K, z), N(30.4 - Math.max(0, Math.abs(zu - (CZ - 0.5)) - 3) * 0.9));
    const base = top > N(20) ? top : N(26 - (CZ - 8 - zu) * 2.2);
    const f = (zu - (CZ - 13)) / 22.5;
    const h = Math.round((8.4 + Math.sin(Math.min(1, f * 1.15) * Math.PI * 0.72) * 9 + ((z >> 1) % 2 ? 0 : 1.2)) * K);
    for (let k = 0; k <= h; k++)
      for (let q = -2; q <= 1; q++) {
        const x = CX * K + q;
        const y = base + 1 + k;
        const strand = hash3(q, z, 0, 920);
        if (k > h - 4 && strand < (k - h + 4) * 0.24) continue;
        const wide = k > 5 && k < h - 5 && (q === -2 || q === 1);
        const c = k < 4 ? (k < 2 ? goldLo(x, y, z, 70) : gold(x, y, z, 71)) : k > h - 5 ? 0x9cc4f4 : shade(azure(x, y, z, 1), 0.8 + 0.34 * strand + (k / h) * 0.22);
        H.set(x, y, z, c);
        if (wide) H.set(x + (q < 0 ? -1 : 1), y, z, shade(c, 0.82));
      }
  }
}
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
/** A hood of cloth over a helm, open to the front: rx, rz its half-widths, from y0 up over the crown at y1 to a peak behind. */
function cowl(H, CX, CZ, { y0, y1, rx, rz, open, paint, edge, peak = 0 }) {
  for (let y = N(y0); y < N(y1); y++) {
    const yu = (y + 0.5) / K;
    const t = (yu - y0) / (y1 - y0);
    const dome = t > 0.62 ? Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2.2)) : 1 + (0.62 - t) * 0.42;
    const ax = rx * dome, az = rz * dome;
    const back = peak * Math.max(0, t - 0.5) * 2;
    for (let z = N(CZ - az - back - 1); z <= N(CZ + az + 1); z++)
      for (let x = N(CX - ax - 1); x <= N(CX + ax + 1); x++) {
        const dx = (x + 0.5) / K - CX, dz = (z + 0.5) / K - CZ;
        const q = Math.hypot(dx / ax, dz < 0 ? dz / (az + back) : dz / az);
        if (q > 1 || q < 1 - 2.2 / Math.min(ax, az)) { if (!(t > 0.8 && q <= 1)) continue; }
        // The mouth of the hood: an arch over the brow, wide at the chest.
        const mouth = dz > 0 && Math.abs(dx) < open * (t > 0.6 ? Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.3) ** 2)) : 1);
        if (mouth) continue;
        const lip = dz > 0 && Math.abs(dx) < open * (t > 0.6 ? Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.36) ** 2)) : 1) + 1.4;
        const fold = 0.88 + 0.16 * Math.sin(Math.atan2(dz, dx) * 9 + t * 2);
        H.set(x, y, z, lip || t < 0.05 ? edge(x, y, z) : shade(paint(x, y, z), fold));
      }
  }
}
/** A curved round horn from the side of a helm: pts in units, ringed, pale at its point. */
function bullHorn(H, pts, r0, dark = 0x1a181c, light = 0x3a363e, seed = 0) {
  tub(H, pts, r0, 0.5, (x, y, z, t) => (t > 0.86 ? 0xa8a0a8 : J(Math.floor(t * 30) % 3 === 0 ? dark : light, x, y, z, 930 + seed, 0.1)));
}

/* ------------------------------------------------------------------ kits */

const cloaked = (o) => holyCape(o);
const demonCape = (o = {}) => holyCape({
  cloth: GORE.cloth, rag: 1.9,
  edgeC: (x, y, z) => J(GORE.edge, x, y, z, 940, 0.2),
  pinC: (x, y, z) => J(0x3a0c0a, x, y, z, 941, 0.12),
  ...o,
});

let kits = {};
const kitOf = (id, make) => (kits[id] = kits[id] || make());

const throneguardKit = () => kitOf('holythroneguard', () => bakeKit((add, limb, gear) => ({
  head: add(holyHead({ comb: false, wings: false, dress: plume }), 24, 5, 21),
  cloth: add(holyTabard({ cloth: AZURE.cloth }), 27, 31, 3),
  cape: add(cloaked({ cloth: AZURE.cloth, badge: crossBadge(44) }), 46, CAPE_H + 3, 9),
  weapon: gear(dawnGlaiveVoxels()),
})));

const lightbearerKit = () => kitOf('holylightbearer', () => bakeKit((add, limb, gear) => ({
  head: add(holyHead({
    comb: false, wings: false,
    dress: (H, CX, CZ) => {
      cowl(H, CX, CZ - 1, { y0: 3, y1: 34, rx: 13, rz: 13, open: 9, peak: 2, paint: (x, y, z) => azure(x, y, z, 3), edge: (x, y, z) => gold(x, y, z, 74) });
      halo(H, CX, 23, 3.4, 15, { long: 7 });
    },
  }), 24, 5, 21),
  cloth: add(holyTabard({ cloth: HOLY.plate }), 27, 31, 3),
  cape: add(cloaked({ badge: sunBadge(44, 6), edgeC: (x, y, z) => azure(x, y, z, 4) }), 46, CAPE_H + 3, 9),
  weapon: gear(daystarVoxels(true)),
})));

const dawnMarshalKit = () => kitOf('dawnmarshal', () => bakeKit((add, limb, gear) => ({
  torso: add(gild(holyTorso(), (t) => t === 6 || t === 8 || t === 3), 32, H_OY, 20),
  head: add(gild(holyHead({
    comb: false,
    dress: (H, CX, CZ) => {
      // A crown let into the helm: tall fleurs of gold with a blue stone at the root of each, and the blue crest within.
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU;
        const x = CX + Math.sin(a) * 9.6, z = CZ - 0.5 + Math.cos(a) * 10.2;
        qspike(H, x, 22.4, z, Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3, k % 2 ? 8 : k ? 11 : 15, k % 2 ? 1.3 : 1.7, goldTip(75));
        for (let q = -1; q < 1; q++) for (let j = 0; j < 3; j++) H.set(N(x + Math.sin(a) * 1.1) + q, N(23) + j, N(z + Math.cos(a) * 1.1), j === 1 ? 0xffffff : HOLY.glowHi, true);
      }
      plume(H, CX, CZ);
    },
  }), (t) => t === 4 || t === 6), 24, 5, 21),
  armL: limb(gild(holyArm(-1), (t) => t === 5 || t === 6), 22, HOLY_RIG.arm.pivot, 22, HOLY_RIG.arm.elbow),
  armR: limb(gild(holyArm(1), (t) => t === 5 || t === 6), 22, HOLY_RIG.arm.pivot, 22, HOLY_RIG.arm.elbow),
  cloth: add(holyTabard({ cloth: AZURE.cloth }), 27, 31, 3),
  cape: add(cloaked({ cloth: AZURE.cloth, badge: sunBadge(42, 8.4) }), 46, CAPE_H + 3, 9),
  weapon: gear(daystarVoxels()),
})));

const bull = (H, CX, CZ) => {
  for (const s of [-1, 1]) {
    bullHorn(H, [[CX + s * 8, 20, CZ - 1], [CX + s * 16, 22, CZ - 1], [CX + s * 22, 29, CZ + 1], [CX + s * 22.5, 39, CZ + 4], [CX + s * 18, 48, CZ + 6]], 3.6, undefined, undefined, 1);
    for (let k = 0; k < 3; k++) qspike(H, CX + s * (3 + k * 2.6), 27 - k, CZ - 3, s * 0.3, 1, -0.5, 8 - k * 1.6, 1.1, spikeC(960 + k));
  }
  qspike(H, CX, 26, CZ + 4, 0, 1, 0.1, 12, 1.5, spikeC(965));
};
const hellguardKit = () => kitOf('demonthroneguard', () => bakeKit((add) => ({
  head: add(demonHead({ crown: false, dress: bull }), 28, 5, 24),
  cloth: add(demonSkirt({ cloth: GORE.cloth, trimC: GORE.edge, tipC: 0x2a0806 }), 32, 43, 8),
  cape: add(demonCape({ badge: skullBadge(45) }), 46, CAPE_H + 3, 9),
})));

/** The coal of hellfire that turns over a Hellcaster's open hand. */
function hellcoal() {
  const g = new THREE.Group();
  const own = (o) => {
    const m = new THREE.MeshBasicMaterial(o);
    // It keeps its own colours when the knight's lights pulse (src/entities/knightAI.js).
    m.userData.own = true;
    return m;
  };
  // A lump of the forge's coal: black crust, split to the fire inside.
  const cells = [];
  const R = 3.3;
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
    const d = Math.hypot(x, y, z) + (hash3(x, y, z, 1201) - 0.5) * 0.9;
    if (d > R || d < R - 1.7) continue;
    const seam = Math.abs(vnoise(x * 0.42 + 9, y * 0.42, z * 0.42, 1202) - 0.5);
    cells.push([x, y, z, seam < 0.07 ? 0xffe9b0 : seam < 0.15 ? 0xff9a2e : seam < 0.24 ? 0xe03a14 : hash3(x, y, z, 1203) < 0.5 ? 0x3a1210 : 0x240c0c]);
  }
  const core = new THREE.InstancedMesh(new THREE.BoxGeometry(0.066, 0.066, 0.066), own({ color: 0xffffff }), cells.length);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  cells.forEach(([x, y, z, c], i) => {
    core.setMatrixAt(i, m4.makeTranslation(x * 0.062, y * 0.062, z * 0.062));
    core.setColorAt(i, col.setHex(c));
  });
  const flame = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), own({ color: 0xff4a12, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }));
  g.add(core, flame);
  g.userData.flame = flame;
  return g;
}
const hellcasterKit = () => kitOf('demonhellcaster', () => bakeKit((add, limb, gear) => ({
  head: add(demonHead({
    crown: false,
    dress: (H, CX, CZ) => {
      cowl(H, CX, CZ - 1, { y0: 2, y1: 34, rx: 14, rz: 14, open: 9.4, peak: 5, paint: (x, y, z) => gore(x, y, z, 1), edge: (x, y, z) => J(0x2a0806, x, y, z, 966, 0.2) });
      // Two thin horns grow up through the cloth.
      for (const s of [-1, 1]) bullHorn(H, [[CX + s * 7, 27, CZ + 1], [CX + s * 11, 36, CZ - 1], [CX + s * 10, 47, CZ - 5], [CX + s * 5, 57, CZ - 6]], 2.3, 0x160f10, 0x33262a, 2);
    },
  }), 28, 5, 24),
  cloth: add(demonSkirt({ cloth: GORE.cloth, trimC: 0x9a3a1c, tipC: 0xc8582a }), 32, 43, 8),
  cape: add(demonCape({ cloth: [0x2a1012, 0x221012, 0x34151a, 0x1a0c0e, 0x3c1a1c] }), 46, CAPE_H + 3, 9),
  weapon: gear(hellbrandVoxels()),
})));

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

/** How a holy guard holds a long weapon: `hi` and `lo` are the grips up the haft, in the weapon's own metres. */
export const DAWN_HOLD = {
  holythroneguard: { pos: [0.42, -0.1, 0.62], dir: [-0.34, 1, 0.16], face: [0, 0, 1], hi: 0.72, lo: 0.06, scale: 1.75, headAt: 2.3 },
  holylightbearer: { pos: [0.1, -0.16, 0.68], dir: [-0.44, 1, 0.14], face: [0, 0, 1], hi: 0.62, lo: 0.02, scale: 1.6, headAt: 2.46, cast: { pos: [0.16, 0.12, 0.98], dir: [-0.16, 0.7, 1] } },
  dawnmarshal: { pos: [0.32, 0.2, 0.64], dir: [-0.72, 0.66, 0.3], face: [0, 0, 1], hi: 0.62, lo: 0.04, scale: 1.85, headAt: 2.85 },
};

/** A holy guard: `rig.holdHammer(pose)` answers as the Holy Knight's does, with this guard's own weapon in hand. */
function dawnGuard(type, kit) {
  const H = DAWN_HOLD[type];
  const rig = assemble(HOLY_RIG, kit, holyKnightKit());
  rig.dims = DIMS;
  const arm = piece(kit.weapon, rig.gearMat, rig.glowMat);
  arm.scale.setScalar(H.scale);
  const wp = new THREE.Group();
  wp.add(arm);
  rig.parts.body.add(wp);
  rig.parts.weapon = wp;
  rig.poses = {
    guard: { pos: H.pos, dir: H.dir },
    raise: { pos: [0.24, 0.66, 0.5], dir: [-0.24, 1, -0.5] },
    slam: { pos: [0.08, 0.24, 0.66], dir: [0.02, -0.1, 1] },
    pillar: { pos: [0.16, 0.5, 0.66], dir: [-0.16, 1, 0.02] },
    ...(H.cast ? { cast: H.cast } : {}),
  };
  rig.headAt = H.headAt;
  rig.holdHammer = (p = H) => {
    wp.position.set(...p.pos);
    wp.quaternion.copy(aimHammer(p.dir, p.face || [0, 0, 1]));
    const at = (m) => gripPoint(arm, m, 1).applyQuaternion(wp.quaternion).add(wp.position);
    reachArm(rig, 'L', at(H.hi / H.scale), _v(-0.7, -0.4, -0.5));
    reachArm(rig, 'R', at(H.lo / H.scale), _v(0.9, -0.4, -0.3));
  };
  rig.holdHammer();
  return rig;
}

const HELL_HOLD = { pos: [-0.66, 0.2, 0.74], dir: [-0.12, 1, 0.12] };
/** The Hellcaster's hold: the staff in its left hand, its right open at its side under the coal. */
export const CASTER_HOLD = { pos: [-0.72, 0.02, 0.72], dir: [-0.1, 1, 0.1] };
const PALM = [0.86, 0.14, 0.78];

function hellGuard(type, kit) {
  const base = demonKnightKit();
  const caster = type === 'demonhellcaster';
  const rig = assemble(DEMON_RIG, kit, base);
  rig.dims = DIMS;
  const sw = new THREE.Group();
  const scale = caster ? 1.6 : type === 'hellmarshal' ? 0.92 : 0.8;
  // The base knight's sword and shield are drawn from its own atlas.
  const oldGear = caster ? null : rig.gearMat.clone();
  if (oldGear) oldGear.map = base.tex;
  const blade = caster ? piece(kit.weapon, rig.gearMat, rig.glowMat) : piece(base.sword, oldGear, rig.glowMat);
  blade.scale.setScalar(scale);
  sw.add(blade);
  rig.parts.body.add(sw);
  rig.parts.weapon = sw;
  const sh = new THREE.Group();
  if (caster) {
    const coal = hellcoal();
    coal.position.y = 0.42;
    sh.add(coal);
    rig.coal = coal;
    sh.position.set(...PALM);
  } else {
    const face = piece(base.shield, oldGear, rig.glowMat);
    face.rotation.x = Math.PI / 2;
    face.scale.setScalar(2.05);
    sh.add(face);
    sh.position.set(1.0, 0.02, 0.5);
    sh.rotation.y = 0.22;
  }
  rig.parts.body.add(sh);
  rig.parts.shield = sh;
  if (kit.fang) {
    // Malgrath's Fang rides at his belt.
    const fang = piece(kit.fang, rig.gearMat, rig.glowMat);
    fang.scale.setScalar(1.25);
    fang.position.set(-0.46, 0.06, 0.36);
    fang.rotation.set(1.95, 0.35, -0.5);
    rig.parts.hip.add(fang);
  }
  const roll = new THREE.Quaternion().setFromAxisAngle(_v(0, 0, 1), caster ? 0 : gripRoll('demonsword'));
  const rest = caster ? CASTER_HOLD : HELL_HOLD;
  rig.poses = { guard: rest };
  rig.headAt = caster ? 0.42 : 1.6 * (scale / 0.78);
  if (caster) {
    rig.focus = sh;
    // The coal turns over the open hand; it swells as the arm goes back, and the arm throws it.
    rig.palm = (st, u, t) => {
      const e = u * u * (3 - 2 * u);
      const thrown = st === 'strike' ? Math.min(1, u * 4) : 0;
      const back = st === 'wind' ? e : 0;
      const home = st === 'recover' ? e : 1;
      const from = (k) => PALM[k] + back * [0.16, 0.62, -0.62][k];
      const out = [0.42, 0.62, 1.34];
      for (let k = 0; k < 3; k++) sh.position.setComponent(k, st === 'strike' ? PALM[k] + [0.16, 0.62, -0.62][k] * (1 - thrown) + (out[k] - PALM[k]) * thrown : st === 'recover' ? out[k] + (PALM[k] - out[k]) * home : from(k));
      const size = st === 'strike' ? 0.001 : st === 'recover' ? Math.max(0.001, u) : 1 + back * 0.9;
      rig.coal.scale.setScalar(size * (1 + Math.sin(t * 9) * 0.04));
      rig.coal.rotation.set(t * 1.7, t * 2.3, 0);
      rig.coal.userData.flame.rotation.set(-t * 2.9, t * 3.7, t);
    };
  }
  rig.holdGear = (p = rest) => {
    sw.position.set(...p.pos);
    sw.quaternion.copy(aimHammer(p.dir, p.face || [0, 0, 1])).multiply(roll);
    const grip = _v(0, 0, caster ? 0.12 : 8 * 0.015 * scale).applyQuaternion(sw.quaternion).add(sw.position);
    reachArm(rig, 'L', grip, _v(-0.8, -0.5, -0.3));
    if (caster) reachArm(rig, 'R', _v(sh.position.x, sh.position.y, sh.position.z), _v(0.9, -0.7, -0.4));
    else reachArm(rig, 'R', _v(0.78, 0.18, 0.28), _v(0.9, -0.6, -0.2));
  };
  rig.holdGear();
  return rig;
}

export const buildHolyThroneguard = () => dawnGuard('holythroneguard', throneguardKit());
export const buildLightbearer = () => dawnGuard('holylightbearer', lightbearerKit());
export const buildDawnMarshal = () => dawnGuard('dawnmarshal', dawnMarshalKit());
export const buildHellThroneguard = () => hellGuard('demonthroneguard', hellguardKit());
export const buildHellcaster = () => hellGuard('demonhellcaster', hellcasterKit());
export const buildHellMarshal = () => hellGuard('hellmarshal', hellMarshalKit());
