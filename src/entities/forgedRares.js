/**
 * What the older dens' bosses drop whole: Skyrend's glaive, the Mire Hydra's jaw, the scythes of the Barrow Stag, the
 * Briar Queen and the Wicker Harvester, the Demon Knight's sword, Brakk's crook and Ashara's brand. Each is a piece of
 * its owner, so each is sculpted on its own rather than on the shared forms.
 */
import { hash3 } from '../engine/voxel.js';
import { MORROW } from '../data/morrowgaunt.js';
import { VEL } from '../data/velthra.js';
import { SKY } from '../data/skyrend.js';
import { QUAG } from '../data/quagmaw.js';
import { GRIM } from '../data/grimthresh.js';
import { forge, lit, met, tone, blend, lerp, prof, wraps, ring, gem, plume, horn, flame, bell, chain, track } from './forgeKit.js';
import { HELL, HIDES } from './forgedHammers.js';
import { BEASTS, claw, spikes, tuft, rose, lantern, scales, wrapT, wood } from './forgedBeasts.js';

const noise = (x, y, z, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s), seed);
const LEAF = { lo: VEL.leafLo, mid: VEL.leaf, hi: VEL.leafHi, vein: VEL.mossHi };
const verdigris = (c) => (z, ang) => (noise(z, ang * 3, 0, 1.7, 5) > 0.72 ? SKY.verdigris : met(tone(c, 0.92 + noise(z, ang * 4, 0, 0.9, 6) * 0.16)));

export const FORGED_RARES = {
  // Pinionbolt: one of Skyrend's primaries hardened into a glaive, lightning in its shaft, on a verdigrised rod.
  skyrendglaive() {
    const f = forge({ K: 2.1, x: 26, y: 9, z: [-42, 170] });
    f.lathe(-32, 98, 1.9, verdigris(SKY.copper));
    // Lightning wound up the rod.
    f.lathe(34, 94, 2.35, (z, ang) => { const w = wrapT(z / 15 + ang / (Math.PI * 2) + Math.sin(z * 1.7) * 0.04, 1); return w < 0.07 ? lit(0xc8ecff) : w < 0.13 ? lit(0x4a9cff) : null; });
    f.lathe(-7, 30, 2.4, wraps.cross(0x3c5170, 0x1c2638, SKY.goldHi, 5));
    for (const z of [-7.4, 30.4, 56, 59, 80]) ring(f, z, 2.1, SKY.copperHi, { w: 1 });
    f.lathe(-41, -31, (z) => lerp(0.4, 2.8, Math.min(1, (z + 41) / 7)), met(SKY.goldHi)); ring(f, -31, 2.4, SKY.gold, { w: 1.4 });
    // The vane: slate barred with white, split barbs behind, talon gold along the edge.
    const path = [[0, 101], [8, 122], [8, 144], [-3, 165]];
    f.blade({ path, l: prof([0, 3], [0.1, 7], [0.6, 5.6], [0.86, 3.4], [1, 0]), r: prof([0, 3], [0.12, 8.4], [0.6, 8.6], [0.86, 5.4], [1, 0]), h: 1.7, bevel: 3 }, (p) => {
      const b = p.a - Math.abs(p.s) * 1.1, zig = p.s - (Math.abs(wrapT(p.a, 9) - 4.5) - 2.25) * 0.42;
      if (Math.abs(zig) < 0.5 && p.t < 0.88) return lit(0xe4f6ff);
      if (Math.abs(zig) < 1.1 && p.t < 0.9) return lit(0x4a9cff);
      if (Math.abs(p.s) < 1.7) return met(SKY.whiteHi);
      if (p.side > 0 && p.d < 1.5) return met(p.d < 0.6 ? SKY.goldHi : SKY.gold);
      if (p.side < 0 && p.d < 4 && noise(b, 0, 0, 1.3, 7) > 0.8) return null;
      const bar = wrapT(b, 13);
      return tone(bar < 4.6 ? SKY.white : p.t > 0.8 ? SKY.whiteHi : bar < 5.4 ? SKY.slateHi : SKY.slate, wrapT(b * 1.2, 1) < 0.3 ? 0.82 : 1.06);
    });
    // Coverts at the root, copper quills between them, and the talons that hold it.
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) plume(f, k * 2, 98 - i, k * (0.5 + i * 0.46), 19 - i * 2.4, 2.5, { lo: SKY.slateLo, mid: i & 1 ? SKY.white : SKY.slateMid, hi: SKY.whiteHi, vein: SKY.copperHi }, { y: (i & 1 ? 1 : -1) * 0.9, h: 0.55, notch: 3, tip: i & 1 ? SKY.slateMid : SKY.white });
      f.tube([[k * 2, 0, 93], [k * 9, 0, 95], [k * 12, 0, 102], [k * 9.4, 0, 110]], [2.4, 0.4], (t) => met(t > 0.6 ? SKY.goldHi : wrapT(t * 9, 1) < 0.22 ? SKY.goldLo : SKY.gold));
      for (let i = 0; i < 3; i++) plume(f, k * 1.2, 92, Math.PI - k * (0.28 + i * 0.3), 17 - i * 2, 2, { lo: SKY.slateLo, mid: SKY.slate, hi: SKY.whiteHi, vein: SKY.white }, { y: k * 0.8 * (i - 1), h: 0.45, tip: SKY.white });
    }
    f.lathe(90, 101, prof([90, 2.6], [95, 4.6], [101, 3.4]), (z) => met(wrapT(z, 3.4) < 0.7 ? SKY.copperLo : SKY.copperHi));
    gem(f, 0, 96, 2.9, [0xffb010, 0xfff6c0, 0xd06808], { rim: SKY.goldHi });
    return f.done();
  },

  // Jawspear: the gator head's jawbones closed to a point, marsh gas burning between them, on its own neck bones.
  quagmawspear() {
    const f = forge({ K: 2.1, x: 24, y: 10, z: [-42, 176] });
    const bone = (x, y, z) => tone(noise(x, y, z, 3.4, 2) > 0.7 ? QUAG.toothHi : QUAG.bone, 0.88 + noise(x, y, z, 0.9, 3) * 0.16);
    f.lathe(-34, 100, (z) => 1.7 + Math.max(0, Math.sin(z * 0.68)) ** 3 * 1.35, (z, ang, q, x, y) => (Math.sin(z * 0.68) < -0.86 ? QUAG.peatHi : bone(x, y, z)));
    for (let i = 0; i < 6; i++) { const z = 39.3 + i * 9.24; for (const k of [-1, 1]) claw(f, [[k * 1.6, 0, z], [k * 4.4, 0, z + 0.6], [k * 6, 0, z + 3]], 1.1, QUAG.toothLo, QUAG.bone, QUAG.toothHi); }
    f.lathe(-7, 31, 2.6, (z, ang) => (wrapT(z / 7 + ang / (Math.PI * 2), 1) < 0.2 ? QUAG.reedHi : scales(z, ang * 2.4, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2.2)));
    for (const z of [-7.4, 31.4, 88]) ring(f, z, 2.4, QUAG.brass, { w: 1.2 });
    claw(f, [[0, 0, -32], [0.6, 0, -37], [-1.6, 0, -41]], 2.4, QUAG.toothLo, QUAG.tooth, QUAG.toothHi, 4);
    // Marsh gas, seen between the bones.
    f.slab(-9, 104, 9, 160, (x, z) => { const t = (z - 104) / 56; return Math.abs(x + Math.sin(z * 0.33) * 0.9) - Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.16)) * 6.6; }, 1.2, (d, y, x, z) => { const n = noise(x + Math.sin(z * 0.4) * 2, 0, z * 0.5, 1.7, 5); return lit(d < 0.9 ? 0x2a9a18 : n > 0.66 ? 0xe4ffa0 : n > 0.3 ? 0x90e83a : 0x4ec828); });
    for (const k of [-1, 1]) {
      const path = [[k * 4, 100], [k * 11, 118], [k * 9.4, 142], [0, 171]], at = track(path);
      f.blade({ path, l: prof([0, 3.4], [0.3, 3.4], [1, k > 0 ? 0.2 : 1.6]), r: prof([0, 3.4], [0.3, 3.4], [1, k > 0 ? 1.6 : 0.2]), h: (t) => lerp(3.4, 1.4, t), bevel: 2.6 }, (p) => (p.t < 0.3 && p.side === k && p.d < 3 + noise(p.a, 0, 0, 2, 4) * 2 ? scales(p.a, p.s, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2.2) : p.side !== k && p.d < 1.4 ? tone(QUAG.mouth, 1.2) : bone(p.x, p.y, p.z)));
      // Teeth outside to rake, inside to hold.
      for (let i = 0; i < 9; i++) { const t = 0.12 + i * 0.09, q = at(t), l = (i & 1 ? 5.2 : 7) * (1 - t * 0.5); f.tube([[q.x + k * 2.4, 0, q.z], [q.x + k * (2.4 + l * 0.6), 0, q.z + 1], [q.x + k * (2.4 + l), 0, q.z + 4]], [1.5 - t * 0.6, 0.35], (s) => blend(QUAG.tooth, QUAG.toothHi, s)); if (i < 7) f.tube([[q.x - k * 2, 0, q.z + 3], [q.x - k * (2 + l * 0.5), 0, q.z + 4.4]], [1.1, 0.35], QUAG.toothHi); }
      for (const y of [-1, 1]) f.orb(k * 4.6, y * 3.4, 100, 2.1, 2, 2.1, (dx, dy, dz) => (Math.abs(dx) < 0.2 && Math.abs(dy) > 0.5 ? QUAG.pupil : lit(QUAG.gatorEye)));
    }
    f.orb(0, 0, 97, 7.4, 5, 7, (dx, dy, dz, x, y, z) => (noise(x, y, z, 1.8, 6) > 0.8 ? QUAG.mossHi : scales(z, x, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2.4)), 2.3);
    for (const [x, l] of [[-5, 10], [-2.4, 15], [2, 12]]) f.tube([[x, 0, 92], [x * 1.4, 1, 92 - l * 0.6], [x * 1.2, 0, 92 - l]], [1.1, 0.4], (t) => blend(QUAG.moss, QUAG.mossHi, t));
    f.tube([[5, 0, 94], [11, 0, 93.6], [12.4, 0, 89]], 0.9, met(QUAG.ironHi)); chain(f, [[12.4, 0, 89], [12.4, 0, 84]], QUAG.brass, 0.7); lantern(f, 12.4, 0, 77.6, 2.7, QUAG.brass, [0xffa82a, 0xfff2c0]);
    return f.done();
  },

  // Gravelight: the stag's antler beam for a blade, its tines raked back, lanterns hung along them, a shroud below.
  morrowgauntscythe() {
    const f = forge({ K: 2.1, x: [-60, 26], y: 13, z: [-26, 126] });
    f.lathe(-16, 92, 2.05, wood(MORROW.hideHi));
    for (const [a, c] of [[-11, 22], [40, 54]]) { f.lathe(a, c, 2.45, wraps.rag(MORROW.shroud, MORROW.shroudLo, 3)); ring(f, a - 0.4, 2.2, MORROW.bronzeHi, { w: 1 }); ring(f, c + 0.4, 2.2, MORROW.bronzeHi, { w: 1 }); }
    f.tube([[1, 0, 33], [6, 0, 34], [10, 0, 37]], [1.9, 0.6], horn(MORROW.boneLo, MORROW.bone, MORROW.boneHi, 5));
    claw(f, [[0, 0, -14], [0.6, 0, -20], [-2.4, 0, -25]], 2.3, MORROW.boneLo, MORROW.bone, MORROW.boneHi, 5); ring(f, -14.6, 2.2, MORROW.bronze, { w: 1.4 });
    const path = [[4, 94], [-13, 102.6], [-30, 98.6], [-43, 84], [-47, 72]], at = track(path);
    f.blade({ path, l: prof([0, 5], [0.3, 8.4], [0.75, 4.4], [1, 0]), r: prof([0, 4.4], [0.5, 3.2], [1, 0]), h: (t) => lerp(3, 1.3, t), bevel: 4 }, (p) => {
      if (p.side < 0 && p.d < 2.4 && p.t > 0.06) return lit(p.d < 0.8 ? 0xe0ffe8 : p.d < 1.7 ? 0x3cf486 : 0x12a854);
      if (p.side < 0 && p.d < 3.1 && p.t > 0.05) return MORROW.hideLo;
      const c = Math.abs(p.s - 0.6 + Math.sin(p.a * 0.35) * 0.9);
      return c < 0.3 && p.t > 0.1 && p.t < 0.8 ? lit(0x22d068) : tone(noise(p.a, p.s, 0, 5, 3) > 0.66 ? MORROW.boneHi : MORROW.bone, (wrapT(p.a + p.s * 0.4, 11) < 0.7 ? 0.78 : 0.96) + noise(p.a * 0.4, p.s, 0, 0.8, 4) * 0.1);
    });
    const H = horn(MORROW.boneLo, MORROW.bone, MORROW.boneHi, 7);
    for (const [t, l, y] of [[0.14, 25, 1.4], [0.27, 23, -1.4], [0.4, 20, 1.4], [0.53, 16, -1.4], [0.66, 12, 0]]) {
      const q = at(t), nx = q.dz, nz = -q.dx;
      f.tube([[q.x + nx * 2, y, q.z + nz * 2], [q.x + nx * l * 0.55 + 1, y * 2, q.z + nz * l * 0.55], [q.x + nx * l * 0.8 + l * 0.42, y * 2.6, q.z + nz * l * 0.95]], [2.1, 0.35], H);
      if (l > 15) f.tube([[q.x + nx * l * 0.5 + 0.6, y * 1.8, q.z + nz * l * 0.5], [q.x + nx * l * 0.62 - 3, y * 2, q.z + nz * l * 0.76]], [1.2, 0.35], H);
    }
    for (const [t, l] of [[0.3, 7], [0.5, 9], [0.7, 6]]) { const q = at(t), x = q.x - q.dz * 6, z = q.z + q.dx * 6; chain(f, [[x, 0, z + 2], [x, 0, z - l]], MORROW.bronze, 0.7); lantern(f, x, 0, z - l - 6.4, 2.5, MORROW.bronzeHi, [0x20e068, 0xd0ffdc]); }
    // The stag's skull at the socket, alight.
    f.orb(4, 0, 95, 7.4, 6, 7, (dx, dy, dz, x, y, z) => tone(MORROW.bone, 0.95 + noise(x, y, z, 1, 3) * 0.12)); f.tube([[6, 0, 94], [12, 0, 90], [18, 0, 83]], [4.8, 2.6], (t, q, x, y, z) => (t > 0.86 ? MORROW.hideLo : tone(MORROW.bone, 0.94 + noise(x, y, z, 1, 3) * 0.12)), { flat: 0.86 });
    f.face(2, 90, 13, 101, (x, z) => { const d = Math.hypot((x - 7) / 2.6, (z - 96.6) / 2.4); return d < 0.7 ? lit(d < 0.26 ? 0xe0ffe8 : 0x2cf07a) : d < 0.98 ? MORROW.hideLo : null; }, 3);
    flame(f, 3, 0, 100, 13, 3, [0x12a854, 0x3cff8a, 0xe0ffe8], { lean: 5, seed: 3 });
    f.lathe(80, 90, prof([80, 2.6], [85, 4], [90, 3.6]), (z, ang) => (noise(z, ang * 4, 0, 1.4, 5) > 0.7 ? MORROW.verdigris : met(wrapT(z, 3.4) < 0.6 ? MORROW.bronzeLo : MORROW.bronze)));
    // The shroud.
    for (const [x, y, l, s] of [[3, 1, 34, 1], [5.6, -1, 27, 2], [1, -2, 24, 3], [4.6, 2.4, 20, 4]]) f.blade({ path: [[x, 84], [x + 5, 84 - l * 0.4], [x + 2, 84 - l * 0.7], [x + 7, 84 - l]], l: (t, a) => 2.2 + t * 1.2 - (hash3(Math.floor(a / 1.6), s, 0, 4) > 0.7 ? t * 1.6 : 0), r: (t, a) => 2.2 + t * 1.2 - (hash3(Math.floor(a / 1.6), s, 1, 4) > 0.7 ? t * 1.6 : 0), h: 0.6, bevel: 0.4, cy: y }, (p) => tone(blend(MORROW.shroudHi, MORROW.shroudLo, p.t * 1.1), wrapT(p.s * 0.8 + p.a * 0.05, 1) < 0.3 ? 0.84 : 1.04));
    return f.done();
  },

  // The Briar Queen's forearm: blackthorn, red at the root, keen as glass inside the curve; roses on living briar.
  velthrascythe() {
    const f = forge({ K: 2.1, x: [-60, 20], y: 12, z: [-26, 116] });
    const bark = (z, ang) => tone(noise(z, ang * 3, 0, 1.6, 7) > 0.8 ? VEL.barkSilver : VEL.barkMid, 0.86 + Math.sin(ang * 5 + Math.sin(z * 0.24) * 2) * 0.16);
    f.lathe(-16, 86, (z) => 2.1 + Math.sin(z * 0.31) * 0.22, bark);
    f.lathe(-10, 22, 2.55, wraps.cross(VEL.moss, VEL.barkLo, VEL.mossHi, 5.4));
    f.tube([[1, 0, 34], [6, 0, 34.6], [10, 0, 38], [9, 0, 43]], [1.9, 0.6], (t, q, x, y, z) => bark(z, x));
    // Briar winding up it.
    const vine = []; for (let i = 0; i <= 44; i++) { const a = i * 0.62; vine.push([Math.cos(a) * 2.9, Math.sin(a) * 2.9, -14 + i * 2.24]); }
    f.tube(vine, 0.85, (t) => tone(VEL.rose, wrapT(t * 30, 1) < 0.3 ? 0.7 : 0.95));
    for (let i = 2; i < 43; i += 3) { const a = i * 0.62; claw(f, [[Math.cos(a) * 3, Math.sin(a) * 3, -14 + i * 2.24], [Math.cos(a) * 6.4, Math.sin(a) * 6.4, -12.6 + i * 2.24]], 0.8, VEL.rose, VEL.roseHi, 0xffb0b8); }
    for (const [x, z, k] of [[3.4, 62, 1], [-3.4, 50, -1], [3.4, 27, 1], [-3.2, 75, -1]]) { rose(f, x, 0, z, 2.6, [VEL.petalLo, VEL.petal, VEL.petalHi]); plume(f, x + k * 1.6, z - 1, k * 2, 6, 1.9, LEAF, {}); }
    const path = [[3, 88], [-13, 98.6], [-30, 95.6], [-42, 82], [-47, 68]], at = track(path);
    f.blade({ path, l: prof([0, 5], [0.28, 10], [0.74, 5.4], [1, 0]), r: prof([0, 4], [0.4, 3.8], [1, 0]), h: (t) => lerp(3, 1.2, t), bevel: 5 }, (p) => {
      if (p.side < 0 && p.d < 3 && p.t > 0.05) return p.d < 0.8 ? 0xffe4e6 : blend(0xff98a4, VEL.roseHi, p.d / 3);
      if (p.side < 0 && p.d < 3.6 && p.t > 0.04) return VEL.roseLo;
      const v = Math.abs(p.s - 1 + Math.sin(p.a * 0.24) * 1.2);
      if (v < 0.42 && p.t < 0.86) return lit(p.t < 0.4 ? 0xffc850 : 0xf08818);
      const g = Math.sin(p.s * 2.6 + Math.sin(p.a * 0.14) * 2);
      return tone(blend(VEL.rose, VEL.thornHi, 0.24 + p.t * 1.6), 0.9 + g * 0.14);
    });
    spikes(f, at, [0.16, 0.27, 0.38, 0.49, 0.6, 0.7, 0.8], 1, [11, 10.6, 10, 9, 7.6, 6, 4.4], 1.7, horn(VEL.thornHi, VEL.rose, 0xffa0a8), 0.7);
    for (const [t, r] of [[0.1, 4.4], [0.32, 3.4], [0.54, 2.8]]) { const q = at(t); rose(f, q.x + q.dz * 3.4, 0, q.z - q.dx * 3.4, r, [VEL.petalLo, VEL.petal, VEL.petalHi]); }
    // The joint, full of sap.
    f.orb(1, 0, 88, 6.6, 5.6, 6.6, (dx, dy, dz, x, y, z) => { const n = Math.abs(Math.sin(Math.atan2(dz, dx) * 2.5 + dy)); return n < 0.4 ? bark(z, x) : lit(noise(x, y, z, 1.7, 5) > 0.6 ? 0xffe890 : 0xf59a18); });
    for (const k of [-1, 1]) f.tube([[k * 3, 0, 78], [k * 7, 0, 84], [k * 6, 0, 92]], [2, 0.7], (t, q, x, y, z) => bark(z, x + y));
    for (const [a, l] of [[2.2, 12], [1.6, 10], [2.8, 12], [-2.6, 11], [-2, 9]]) plume(f, 2, 80, a, l, 2.8, LEAF, { y: a > 0 ? 1 : -1 });
    claw(f, [[0, 0, -14], [1, 0, -20], [-1.6, 0, -25]], 2.2, VEL.barkMid, VEL.thornHi, VEL.roseHi);
    return f.done();
  },

  // The Wicker Harvester's own scythe: burnt iron honed bright, a coal in the heel, a corn dolly and crow feathers.
  grimthreshscythe() {
    const b = BEASTS.grim, f = forge({ K: 2.1, x: [-62, 20], y: 11, z: [-24, 112] });
    f.lathe(-16, 92, (z) => 2.1 + Math.sin(z * 0.06) * 0.2, (z, ang) => tone(GRIM.woodHi, 0.9 + Math.sin(ang * 3 + Math.sin(z * 0.12) * 1.8) * 0.14 + (noise(z, ang * 2, 0, 4, 3) > 0.9 ? -0.16 : 0)));
    for (const [a, c] of [[-10, 20], [38, 52]]) f.lathe(a, c, 2.55, wraps.wire(GRIM.twine, GRIM.twineHi, 3, 4));
    // Two nibs, lashed on with twine.
    for (const z of [30, 60]) { f.tube([[1, 0, z], [7, 0, z + 0.4], [11.6, 0, z + 2]], [1.6, 1.9], (t) => tone(GRIM.wickerHi, wrapT(t * 5, 1) < 0.14 ? 0.7 : 1)); f.lathe(z - 2.4, z + 2.4, 2.9, wraps.wire(GRIM.twine, GRIM.twineHi, 2, 3)); f.orb(12, 0, z + 2.2, 2.2, 2.1, 2.2, GRIM.woodHi); }
    ring(f, -15.6, 2.3, GRIM.ironMid, { w: 1.6 }); f.lathe(-22, -15, (z) => lerp(0.4, 2.5, (z + 22) / 7), met(GRIM.ironHi));
    const path = [[4, 88], [-13, 97.6], [-30, 94.6], [-43, 81], [-48, 67]];
    const bite = (a) => (hash3(Math.floor(a / 4.6), 3, 0, 8) > 0.45 ? 1.8 * Math.sin(Math.PI * (wrapT(a, 4.6) / 4.6)) : 0);
    f.blade({ path, l: prof([0, 6], [0.26, 11], [0.72, 6], [1, 0]), r: (t, a) => Math.max(0, prof([0, 4.4], [0.4, 4], [1, 0])(t) - bite(a) * (1 - t * 0.6)), h: 1.8, bevel: 5 }, (p) => {
      if (p.side < 0 && p.d < 2.8) return met(p.d < 0.7 ? 0xffffff : blend(0xf2e8dc, 0xb8aca0, p.d / 3));
      if (p.side < 0 && p.d < 3.3) return GRIM.ironLo;
      if (p.side > 0 && bite(p.a) > 0.7 && p.t < 0.9) { if (p.d < 0.8) return lit(0xffd060); if (p.d < 1.7) return lit(0xf04a0a); if (p.d < 2.4) return GRIM.char; }
      const n = noise(p.a, p.s, 0, 2.2, 7) * 0.6 + noise(p.a, p.s, 0, 0.9, 8) * 0.4;
      return n > 0.6 ? GRIM.rustHi : n > 0.4 ? GRIM.rust : met(tone(GRIM.ironMid, 0.82 + n * 0.5));
    });
    // The rib that stiffens the back, and its rivets.
    const at = track(path);
    for (const t of [0.08, 0.17, 0.26]) { const q = at(t); for (const y of [-1, 1]) f.orb(q.x + q.dz * 0.4, y * 1.9, q.z - q.dx * 0.4, 1.3, 1, 1.3, met(GRIM.ironHi)); }
    f.tube([[0, 0, 78], [-7, 0, 86], [-15, 0, 91]], [1.6, 1], met(GRIM.ironMid));
    b.coal(f, 3, 89, 5); f.tube([[3, 0, 94], [6, 0, 99], [4, 0, 104]], [1.6, 0.5], GRIM.wickerHi); f.tube([[6, 0, 92], [12, 0, 95], [13, 0, 100]], [1.4, 0.5], GRIM.wicker);
    f.lathe(74, 84, prof([74, 2.6], [79, 3.6], [84, 3]), wraps.wire(GRIM.twine, GRIM.twineHi, 3, 4)); tuft(f, 77, 3, 11, [GRIM.straw, GRIM.strawHi, GRIM.strawLo], 15);
    // Corn dolly on its string, and the two feathers.
    f.tube([[3, 0, 80], [9, 0, 78], [10, 0, 72]], 0.6, GRIM.twineHi);
    f.orb(10, 0, 69, 2.2, 2, 2.3, GRIM.strawHi); f.lathe(57, 68, (z) => (z > 65 ? 1.4 : lerp(3.6, 1.5, (z - 57) / 8)), (z, ang) => (Math.abs(z - 65) < 0.6 ? GRIM.patch : tone(wrapT(ang * 3, 1) < 0.3 ? GRIM.straw : GRIM.strawHi, 1)), { cx: 10 }); f.tube([[6.4, 0, 65.6], [13.6, 0, 65.6]], 0.9, GRIM.strawHi);
    for (const [a, y, l] of [[2.7, 2, 20], [3.35, -2, 18]]) plume(f, -2, 78, a + 0.3, l, 2.3, { lo: GRIM.crow, mid: GRIM.crowHi, hi: GRIM.crowSheen, vein: 0x8a8ab8 }, { y, h: 0.45, notch: 5 });
    return f.done();
  },

  // Brakk's crook: grey ash, a black iron hook honed inside, giant's hide, a knucklebone and a herd bell.
  brakkscythe() {
    const f = forge({ K: 2.1, x: [-36, 22], y: 9, z: [-44, 140] });
    const IRON = { lo: 0x1e2024, mid: 0x3a3d44, hi: 0x6a707a, edge: 0xdfe6ee }, HIDE = 0x8a6040, HIDELO = 0x4a2f1c, BONE = 0xe4d9ba;
    f.lathe(-34, 96, (z) => 2.2 + Math.sin(z * 0.09) * 0.25, (z, ang) => tone(0xa8a294, 0.88 + Math.sin(ang * 3 + Math.sin(z * 0.1) * 2) * 0.12 + (noise(z, ang * 2, 0, 5, 3) > 0.9 ? -0.2 : 0)));
    f.lathe(-8, 24, 2.7, wraps.cross(HIDE, HIDELO, 0xc89058, 5)); f.lathe(44, 58, 2.6, wraps.rag(HIDE, HIDELO, 2));
    for (const z of [-8.4, 24.4, 43.6, 58.4]) ring(f, z, 2.4, 0xb87840, { w: 1 });
    f.lathe(-43, -32, (z) => lerp(0.5, 2.9, Math.min(1, (z + 43) / 8)), met(IRON.hi)); ring(f, -32, 2.5, IRON.mid, { w: 1.6 });
    const path = [[0, 92], [6, 108], [3, 124], [-12, 131], [-25, 122], [-27, 107], [-20, 100]];
    f.blade({ path, l: prof([0, 3.4], [0.4, 4], [0.8, 3.2], [1, 0]), r: prof([0, 3.4], [0.4, 3.6], [0.8, 2.8], [1, 0]), h: (t) => lerp(3.2, 1.5, t), bevel: (t, side) => (side < 0 ? 4 : 2) }, (p) => {
      if (p.side < 0 && p.d < 2 && p.t > 0.2) return met(p.d < 0.7 ? 0xffffff : blend(IRON.edge, IRON.hi, p.d / 2));
      if (p.side < 0 && p.d < 2.5 && p.t > 0.19) return IRON.lo;
      return met(tone(noise(p.a, p.s, 0, 2.6, 5) > 0.6 ? 0x4c5058 : IRON.mid, (p.d < 0.7 ? 1.5 : 0.95) + noise(p.a, p.s, 0, 0.9, 6) * 0.16));
    });
    for (const [x, z, a] of [[8.4, 112, 0], [6, 124, 0.7], [-2, 131.6, 1.2]]) claw(f, [[x - 1, 0, z], [x + Math.cos(a) * 5, 0, z + Math.sin(a) * 5]], 1.7, IRON.mid, IRON.hi, IRON.edge);
    for (let i = 0; i < 6; i++) ring(f, 86 + i * 2.1, 3, i & 1 ? HIDE : HIDELO, { w: 1.2 });
    f.lathe(84, 99, 3.3, wraps.wind(HIDE, HIDELO, 2.4)); for (const y of [-1, 1]) for (const k of [-1, 1]) f.tube([[-3 * k, y * 3, 85], [0, y * 3.8, 91.4], [3 * k, y * 3, 98]], 0.8, 0xc89058);
    tuft(f, 85, 3, 12, [HIDE, 0xa87a50, HIDELO], 9);
    // Under the hook: a knuckle, and the copper bell the herd knew.
    f.tube([[-3, 0, 90], [-8, 0, 90], [-9, 0, 84]], 0.8, HIDELO); for (const k of [-1, 1]) f.orb(-9 + k * 1.7, 0, 81.4, 2.3, 2.1, 2.2, BONE); f.lathe(75, 81, 1.6, BONE, { cx: -9 }); for (const k of [-1, 1]) f.orb(-9 + k * 1.6, 0, 74.6, 2.1, 2, 2, BONE);
    f.tube([[3, 0, 90], [10, 0, 91], [12, 0, 85]], 0.8, HIDELO); bell(f, 12, 0, 77.6, 4, 0xc07a42, { clap: met(0x5a3418) });
    return f.done();
  },

  // Hellrend, the Demon Knight's own: black iron sawn down both edges, its fuller split open on the fire inside.
  demonsword() {
    const f = forge({ K: 2, x: 28, y: 9, z: [-24, 156] });
    HIDES.demon.pommel(f, -11, 1.7);
    f.lathe(-11, 18, (z) => 2.5 + Math.sin(((z + 11) / 29) * Math.PI) * 0.35, HIDES.demon.wrap);
    for (const z of [-11, 3.4, 17.4]) ring(f, z, 2.6, 0x8a4a3a, { w: 1.2 });
    const saw = (phase) => (t, a) => (t < 0.09 || t > 0.9 ? 0 : (1 - wrapT(a + phase, 11.5) / 11.5) * (1 - wrapT(a + phase, 11.5) / 11.5) * 6.2);
    const wide = prof([0, 7], [0.08, 9.6], [0.5, 9], [0.84, 9.6], [1, 0]), L = saw(0), R = saw(5.7);
    // How far the split runs from the middle line: wide by the guard, a hair at the point.
    const split = (a) => Math.sin(a * 0.31) * 1.1 + Math.sin(a * 0.83) * 0.6;
    f.blade({ path: [[0, 20], [0, 154]], l: (t, a) => wide(t) + L(t, a), r: (t, a) => wide(t) + R(t, a), h: 2.6, bevel: 5 }, (p) => {
      const c = Math.abs(p.s - split(p.a)), w = lerp(2.5, 0.5, p.t) * (0.8 + noise(p.a, 0, 0, 3, 8) * 0.5);
      if (p.t < 0.8) { if (c < w * 0.42) return lit(HELL.core); if (c < w) return lit(HELL.fire); if (c < w + 0.6) return lit(HELL.red); if (c < w + 1.5) return HELL.lo; }
      // Smaller cracks reach out of it to the teeth.
      const k = wrapT(p.a - Math.abs(p.s) * 0.9, 17);
      if (p.t < 0.66 && k < 0.7 && Math.abs(p.s) < 7) return lit(Math.abs(p.s) < 4 ? HELL.fire : HELL.red);
      if (p.d < 0.8) return 0xb8a4a4;
      if (p.d < 1.8) return met(0x7c6a70);
      return met(tone(noise(p.a, p.s, 0, 3, 5) > 0.62 ? 0x4a3c42 : 0x32282e, 0.92 + noise(p.a, p.s, 0, 0.9, 6) * 0.18));
    });
    // Two horns for a guard and two under them, a coal between.
    const H = horn(HELL.lo, 0x5c464c, 0xb09090, 7);
    for (const k of [-1, 1]) {
      f.tube([[0, 0, 20], [k * 12, 0, 21], [k * 20, 0, 18], [k * 23.6, 0, 8]], (t) => lerp(3.8, 0.4, t), H);
      f.tube([[k * 9, 0, 21], [k * 15, 0, 26], [k * 16.4, 0, 34]], [2.4, 0.4], H);
      f.tube([[k * 3, 0, 18], [k * 7, 0, 13.6], [k * 6, 0, 8]], [1.9, 0.4], H);
    }
    f.orb(0, 0, 20.4, 6, 4.6, 5.4, (dx, dy, dz, x, y, z) => tone(HELL.hi, 0.9 + noise(x, y, z, 1.4, 5) * 0.24)); gem(f, 0, 20.4, 3.2, [HELL.fire, 0xffe08a, HELL.red], { rim: 0x8a4a3a });
    return f.done();
  },

  // Ashara's brand: black glass with molten rock alive in it and a tongue of flame at the point.
  asharawand() {
    const f = forge({ x: 14, y: 10, z: [-18, 78] });
    f.lathe(-6, 15, prof([-6, 2.1], [4, 2.6], [15, 2.3]), (z, ang) => (wrapT(z / 3.4 + ang / (Math.PI * 2), 1) < 0.2 ? met(0xffd060) : tone(0x4a3c3a, 0.85 + noise(z, ang * 3, 0, 1.2, 4) * 0.3)));
    for (const z of [-6.4, 15.4]) ring(f, z, 2.3, 0xe0a83c, { w: 1 });
    f.orb(0, 0, -10, 3.2, 3.2, 3.4, (dx, dy, dz, x, y, z) => lit(noise(x, y, z, 1.3, 4) > 0.55 ? 0xffd060 : 0xf05008));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, c = Math.cos(a), s = Math.sin(a); f.tube([[c * 2.4, s * 2.4, -6], [c * 4, s * 4, -10], [c * 1.4, s * 1.4, -14.6]], [1.1, 0.6], met(0xe0a83c)); f.tube([[c * 2, s * 2, 14], [c * 5.2, s * 5.2, 19], [c * 4.4, s * 4.4, 28]], [1.4, 0.35], met(0xf0bc50)); }
    // The shard: facets of glass, lit along the cracks.
    f.lathe(15, 58, prof([15, 2.6], [23, 5.4], [40, 4], [58, 0.5]), (z, ang) => {
      const k = wrapT(ang / (Math.PI / 3), 1), c = Math.abs(Math.cos(ang) + Math.sin(z * 0.4) * 0.24);
      if (c < 0.13) return lit(0xfff0b0); if (c < 0.27) return lit(0xff8a18); if (c < 0.36) return lit(0xc82c04);
      return k < 0.08 || k > 0.92 ? 0x8a8494 : tone(wrapT(z * 0.16 + k, 1) < 0.5 ? 0x1c1820 : 0x34303c, 1.1);
    }, { sides: 6 });
    for (const [x, y, z, a] of [[-4, 0, 20, -3], [4, 1.6, 19, 3], [0.4, -4.4, 20, 0]]) f.tube([[x * 0.7, y * 0.7, z - 3], [x + a * 0.6, y * 1.3, z + 6], [x + a, y * 1.4, z + 14]], [1.9, 0.3], (t) => (t > 0.7 ? 0x9a94a4 : 0x2a2630));
    flame(f, 0, 0, 55, 20, 4.4, [0xd82c04, 0xff8a18, 0xfff0b0], { lean: 2, seed: 4 });
    for (const [x, z, r] of [[-5, 66, 0.9], [5.6, 61, 0.7], [4.6, 71, 0.8], [-3.4, 73, 0.6]]) f.orb(x, 0, z, r, r, r, lit(0xffa030));
    return f.done();
  },
};
