/**
 * The weapons of the jungle, the pirates, the orc scouts and the rex, and the plain starting bow, blades and wand, on
 * the forms of forgedBeasts.js.
 */
import { hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, prof, line, wraps, ring, gem, horn, pelt, plume, eye, steel, poly, twin } from './forgeKit.js';
import { bow, crossbow, sword, dual, spear, scythe, claw, spikes, tuft, ivory, scales, taper, teeth, wrapT, wood } from './forgedBeasts.js';

const TIG = { fur: 0xe27a1c, furHi: 0xf59a40, furLo: 0xb85a12, black: 0x17110d, white: 0xf2eee4, claw: 0xf6ecd0, clawLo: 0xb8a070, bronze: 0xa8743a, bronzeHi: 0xdca85a, eye: 0xf2d64a };
const RAP = { olive: 0x7d8438, oliveLo: 0x4c5222, tan: 0xbba76a, tanHi: 0xd8c890, claw: 0xe9dfbc, clawLo: 0x8a7a50, clawHi: 0xfffbe6, chitin: 0x676a60, chitinHi: 0xa6aaae, chitinLo: 0x3a3c36, eye: 0xe8962a, red: 0xa83a26 };
const PIR = { leather: 0x7a4a26, leatherLo: 0x40260f, red: 0xa82828, redLo: 0x5a1212, gold: 0xc8962a, goldHi: 0xffd95a, goldLo: 0x7a5614, wood: 0x6a4022, steel: { lo: 0x59626e, base: 0x9aa4b2, hi: 0xbcc6d2, edge: 0xf4f8ff } };
const CUR = { bone: 0xdcd3b4, boneLo: 0x8f8566, boneHi: 0xf3ecd2, rust: 0x7a4a2c, rustHi: 0xa86a3a, iron: 0x5a5450, ironHi: 0x8a827a, blood: 0x7a1414, fire: 0x28e070, fireHi: 0xc0ffd0 };
export const REX = { grn: 0x56702e, grnLo: 0x3d5222, grnHi: 0x6f8a3a, tan: 0xb39a68, red: 0x8a2a24, redLo: 0x5a1612, gum: 0x8e3a3c, fang: 0xf0e6cc, fangLo: 0xb8a478, bone: 0xdccfac, boneLo: 0x98885c, claw: 0x8a8c90, clawLo: 0x4c4e52, clawTip: 0xd8dade, eye: 0xffa818 };
export const ORC = { iron: 0x6a7078, ironLo: 0x33373c, ironHi: 0x9aa2aa, edge: 0xdce2e8, hide: 0x6e4a2c, hideLo: 0x3a2413, hideHi: 0x9a6c40, bone: 0xd8ccaa, boneLo: 0x8a7a58, red: 0x8e2a20 };
export { TIG, RAP, PIR, CUR, skull };

const none = () => [() => 0, () => 0];
/** Striped hide, for wraps and hafts. */
export const stripes = (a, b, n = 5.4, w = 0.3) => (z, ang) => { const k = wrapT(z / n + Math.sin(ang * 1 + 0.6) * 0.32 + Math.sin(z * 0.5 + ang * 2) * 0.05, 1); return k < w ? b : tone(a, 0.94 + hash3(Math.floor(z), Math.floor(ang * 3), 0, 4) * 0.14); };

const tiger = {
  glow: [TIG.eye, 0xfff3a0, 0xb88a10], ring: TIG.bronze, h: 1.8, bevel: 2.8,
  skin: ({ cut = 1 } = {}) => (p) => {
    if (p.side === cut && p.d < 1.9) return p.d < 0.5 ? 0xffffff : blend(TIG.claw, TIG.clawLo, p.d / 4);
    if (p.side === cut && p.d < 2.3) return TIG.black;
    if (p.t > 0.84) return blend(TIG.clawLo, TIG.claw, (p.t - 0.84) * 8);
    const k = wrapT(p.a / 6.6 + p.u * cut * 0.42, 1);
    return k < 0.34 - Math.abs(p.u + cut * 0.3) * 0.16 ? TIG.black : tone(k > 0.7 ? TIG.furHi : TIG.fur, 0.95 + hash3(Math.floor(p.s * 1.4 + 30), Math.floor(p.a / 4), 0, 3) * 0.12);
  },
  teeth: none, wrap: stripes(TIG.fur, TIG.black), haft: stripes(0x3a2616, TIG.black, 9, 0.2),
  guard(f, z, s = 1) {
    // A paw closed round the root of the blade.
    f.orb(0, 0, z, 6 * s, 3.6 * s, 3 * s, (dx, dy, dz, x, y, q) => (wrapT(x * 0.34 / s + dz * 0.4, 1) < 0.24 ? TIG.black : tone(TIG.fur, 1 + dz * 0.1)), 2.4);
    for (const k of [-1.6, -0.55, 0.55, 1.6]) for (const y of [-1, 1]) { f.orb(k * 2.7 * s, y * 2.7 * s, z + 1.6 * s, 1.5 * s, 1.3 * s, 1.7 * s, TIG.furHi); claw(f, [[k * 2.7 * s, y * 3 * s, z + 2.4 * s], [k * 2.8 * s, y * 3.3 * s, z + 5 * s], [k * 2.6 * s, y * 2 * s, z + 7.6 * s]], 1 * s, TIG.clawLo, TIG.claw, 0xffffff); }
  },
  pommel(f, z, s = 1) { ring(f, z, 1.8 * s, TIG.bronzeHi, { w: 0.9 }); f.tube([[0, 0, z], [0.8 * s, 0, z - 4 * s], [3.4 * s, 0, z - 7.4 * s]], [2.2 * s, 1.5 * s], (t) => (t > 0.66 ? TIG.black : wrapT(t * 4, 1) < 0.36 ? TIG.black : TIG.fur)); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 3, 3.4], [z1, 2.5]), stripes(TIG.fur, TIG.black, 4.4)); f.orb(0, 0, z0 + 2, 4.2, 4.2, 2.2, pelt(0xd8d0c0, TIG.white, 0xffffff)); tuft(f, z0 + 2, 3, 7, [TIG.white, 0xffffff, 0xd8d0c0], 12); },
};
const raptor = {
  glow: [RAP.eye, 0xffd27a, 0xa85a08], ring: RAP.chitinHi, h: 1.8, bevel: 3,
  skin: ({ cut = 1 } = {}) => { const c = ivory(RAP.clawLo, RAP.claw, RAP.clawHi, { cut, rings: 8, grain: 0.16 }); return (p) => (p.t < 0.12 ? (p.t > 0.1 ? RAP.chitinLo : scales(p.a, p.s, RAP.oliveLo, RAP.olive, RAP.tan, 2)) : p.u * cut < -0.62 && p.t < 0.8 ? tone(RAP.clawLo, 0.8 + hash3(Math.floor(p.a / 4), 0, 0, 3) * 0.3) : c(p)); },
  teeth: none, wrap: (z, ang) => scales(z, ang * 1.9, RAP.oliveLo, hash3(Math.floor(z / 2.4), Math.floor(ang), 0, 5) > 0.5 ? RAP.tan : RAP.olive, RAP.tanHi, 2.4), haft: (z, ang) => { const h = hash3(Math.floor(z / 2.6), Math.floor((ang + 4) * 1.3), 0, 5); return tone(h > 0.7 ? RAP.tan : h > 0.3 ? RAP.olive : RAP.oliveLo, 0.95); },
  guard(f, z, s = 1) {
    f.lathe(z - 2.2 * s, z + 2.2 * s, 3.4 * s, (q) => (Math.abs(q - z) > 1.4 * s ? met(RAP.chitinHi) : RAP.chitin));
    for (const k of [-1, 1]) {
      claw(f, [[k * 2 * s, 0, z], [k * 8 * s, 0, z - 1 * s], [k * 11.4 * s, 0, z + 5 * s]], 2 * s, RAP.chitinLo, RAP.chitin, RAP.chitinHi, 6);
      for (let i = 0; i < 3; i++) plume(f, k * 1.6 * s, z - 1 * s, k * (2.7 - i * 0.34), (9 - i * 1.4) * s, 1.3 * s, { lo: RAP.oliveLo, mid: i === 1 ? RAP.red : RAP.olive, hi: RAP.tanHi, vein: RAP.tan }, { y: 0.6, h: 0.4 });
    }
    gem(f, 0, z, 1.5 * s, [RAP.eye, 0xffd27a, 0x9a4a08], { rim: RAP.chitinHi });
  },
  pommel(f, z, s = 1) { f.orb(0, 0, z - 1 * s, 2.5 * s, 2.5 * s, 2 * s, RAP.chitin); claw(f, [[0, 0, z - 1.4 * s], [1 * s, 0, z - 5 * s], [4.4 * s, 0, z - 6.8 * s]], 1.8 * s, RAP.clawLo, RAP.claw, RAP.clawHi); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 4, 3.5], [z1, 2.6]), (z) => (wrapT(z - z0, 3.4) < 0.8 ? met(RAP.chitinHi) : RAP.chitin)); for (let i = 0; i < 6; i++) { const y = i & 1 ? 2.4 : -2.4; plume(f, (i - 2.5) * 0.9, z0 + 1, Math.PI - (i - 2.5) * 0.34, 11 - Math.abs(i - 2.5), 1.4, { lo: RAP.oliveLo, mid: i % 3 ? RAP.olive : RAP.red, hi: RAP.tanHi, vein: RAP.tan }, { y, h: 0.4 }); } },
};
const FC = { w: 0.9, from: 0.06, to: 0.62, at: () => -1.4 };
const pirate = {
  glow: [PIR.goldHi, 0xfff0b0, PIR.gold], ring: PIR.gold, h: 1.6, bevel: 2.8,
  skin: ({ cut = 1 } = {}) => { const at = () => -cut * 1.3; const s = steel(PIR.steel, { bevel: 2, fuller: { ...FC, at }, metal: true }); return (p) => (p.t < 0.05 ? met(PIR.gold) : p.side !== cut && p.d < 0.7 ? met(PIR.steel.lo) : s(p)); },
  teeth: none, wrap: wraps.wind(PIR.leather, PIR.leatherLo, 2.2), haft: wood(PIR.wood),
  guard(f, z, s = 1) {
    // A clamshell of gold, ribbed, with a bow down over the knuckles.
    f.lathe(z - 2 * s, z + 2.6 * s, line([z - 2 * s, 7.8 * s], [z - 1.2 * s, 7.6 * s], [z + 1 * s, 5 * s], [z + 2.6 * s, 2.8 * s]), (q, ang, k) => (q < z - 1.1 * s && k < 0.86 ? met(PIR.goldLo) : k > 0.93 && q < z - 0.8 * s ? met(PIR.goldHi) : met(wrapT(ang * 2.86, 1) < 0.3 ? PIR.goldLo : PIR.gold)), { flat: 0.74 });
    if (s > 0.8) f.tube([[7 * s, 0, z - 1], [9 * s, 0, z - 7], [7.4 * s, 0, z - 14], [2 * s, 0, z - 18.6]], [1.3, 1], (t) => met(wrapT(t * 9, 1) < 0.2 ? PIR.goldLo : PIR.goldHi));
    else f.tube([[5 * s, 0, z], [8 * s, 0, z + 1.6 * s], [9.6 * s, 0, z + 5 * s]], [1.4 * s, 0.7 * s], met(PIR.goldHi));
  },
  pommel(f, z, s = 1) { f.orb(0, 0, z - 1.8 * s, 2.8 * s, 2.8 * s, 2.6 * s, (dx, dy, dz) => met(Math.abs(dz) < 0.16 ? PIR.goldLo : dz > 0.3 ? PIR.goldHi : PIR.gold)); gem(f, 0, z - 1.8 * s, 1.2 * s, [0xd01c28, 0xff7a80, 0x7a0a12], { h: 2.5 * s }); },
  collar(f, z0, z1) { f.lathe(z0, z1, 3, met(PIR.gold)); },
};
const skull = (f, x, y, z, s, c, glow, dark = 0x1a1410) => {
  f.orb(x, y, z, 3.6 * s, 3.2 * s, 3.5 * s, (dx, dy, dz) => (Math.hypot(Math.abs(dx) - 0.4, dz + 0.12) < 0.27 && Math.abs(dy) > 0.42 ? (glow ? lit(glow) : dark) : Math.abs(dx) < 0.12 && dz < -0.4 && dz > -0.7 && Math.abs(dy) > 0.4 ? dark : tone(c[1], 1.04 + dz * 0.12 + (hash3(Math.floor(dx * 5), Math.floor(dy * 5), Math.floor(dz * 5), 3) - 0.5) * 0.1)));
  f.block(x, y, z - 3.7 * s, 2 * s, 2 * s, 1.5 * s, (px, py, pz) => (wrapT(px / s + 0.4, 1) < 0.24 || Math.abs(pz - z + 3.6 * s) < 0.26 ? c[0] : c[2]), 0.5);
};
const cursed = {
  glow: [CUR.fire, CUR.fireHi, 0x0a9a40], ring: CUR.boneLo, h: 1.7, bevel: 2.6,
  skin: ({ cut = 1 } = {}) => (p) => {
    const h = hash3(Math.floor(p.a / 2.4), Math.floor(p.s / 1.3), 0, 7) * 0.55 + hash3(Math.floor(p.a), Math.floor(p.s), 0, 8) * 0.45;
    const v = Math.abs(p.s + cut * 1.2 + Math.sin(p.a * 0.3) * 0.25);
    if (p.t > 0.06 && p.t < 0.74 && v < 0.6) return lit(h > 0.3 ? 0x28e070 : 0x0aa848);
    if (p.t > 0.05 && p.t < 0.76 && v < 1.05) return 0x2a1c14;
    // Blood that never came off runs down from the edge.
    if (p.side === cut && p.d < 1.5 + hash3(Math.floor(p.a / 1.6), 0, 0, 4) * 2.4 && p.t > 0.4 && p.t < 0.88 && p.d > 0.5) return CUR.blood;
    if (p.side === cut && p.d < 0.6) return met(0xc8b498);
    return h > 0.56 ? CUR.rustHi : h > 0.42 ? CUR.rust : met(tone(CUR.iron, 0.9 + h));
  },
  teeth: (o) => { const n = (t, a) => (hash3(Math.floor(a / 2.6), 4, 0, 5) > 0.76 && t > 0.1 && t < 0.92 ? -1.3 : 0); return o.cut > 0 ? [() => 0, n] : [n, () => 0]; },
  wrap: (z, ang) => { const k = wrapT(z, 5.2); return k < 0.7 ? CUR.boneLo : tone(CUR.bone, 0.9 + Math.sin(ang * 4) * 0.08 + (k > 4.4 ? 0.1 : 0)); }, haft: wood(CUR.boneLo),
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) { f.tube([[k * 1.4 * s, 0, z + 1], [k * 6 * s, 0, z + 0.4 * s], [k * 10.6 * s, 0, z + 2 * s]], [1.7 * s, 1.3 * s], (t) => tone(CUR.bone, t < 0.3 ? 0.85 : 1)); for (const d of [-1, 1]) f.orb(k * 11.2 * s, 0, z + (2.2 + d * 1.5) * s, 1.8 * s, 1.7 * s, 1.7 * s, CUR.boneHi); }
    skull(f, 0, 0, z + 1 * s, 1.16 * s, [CUR.boneLo, CUR.bone, CUR.boneHi], CUR.fire);
  },
  pommel(f, z, s = 1) { for (const d of [-1, 1]) f.orb(d * 1.6 * s, 0, z - 2.6 * s, 2 * s, 1.9 * s, 2.2 * s, CUR.boneHi); f.lathe(z - 2 * s, z + 1, 1.8 * s, CUR.bone); },
  collar() {},
};
const rexH = stripes(REX.grn, REX.red, 5, 0.26);
const rex = {
  glow: [REX.eye, 0xffe8a0, 0xb86808], ring: REX.boneLo, h: 2, bevel: 3,
  skin: ({ cut = 1 } = {}) => { const c = ivory(REX.fangLo, REX.fang, 0xffffff, { cut, grain: 0.2 }); return (p) => (p.t < 0.13 + Math.sin(p.s * 1.7) * 0.014 ? tone(p.t < 0.1 ? REX.gum : REX.red, 0.9 + hash3(Math.floor(p.s * 1.5 + 30), Math.floor(p.a / 3), 0, 3) * 0.2) : p.t < 0.15 ? REX.redLo : p.d < 0.95 ? REX.boneLo : c(p)); },
  teeth: () => [teeth(1, 2.7, 0.16, 0.94, 0.65), teeth(1, 2.7, 0.16, 0.94, 0.65)],
  wrap: rexH, haft: (z, ang) => { const k = wrapT(z, 17); return k < 1.4 ? REX.boneLo : tone(REX.bone, 0.93 + Math.sin(ang * 4 + z * 0.06) * 0.07); },
  guard(f, z, s = 1) {
    f.orb(0, 0, z - 0.4, 5 * s, 3.8 * s, 3 * s, (dx, dy, dz, x, y, q) => scales(q + 90, x, REX.grnLo, wrapT(x * 0.3 / s, 1) < 0.2 ? REX.red : REX.grn, REX.grnHi, 1.9));
    for (const [k, x, d, r] of [[-1, 11, 7, 2], [1, 11, 7, 2], [-1, 6.4, 8.4, 1.5], [1, 6.4, 8.4, 1.5]]) claw(f, [[k * 2 * s, 0, z], [k * x * 0.82 * s, 0, z + 0.4 * s], [k * x * s, 0, z + d * s]], r * s, REX.clawLo, REX.claw, REX.clawTip);
  },
  pommel(f, z, s = 1) { f.orb(0, 0, z - 1.2 * s, 2.7 * s, 2.7 * s, 2.2 * s, REX.bone); claw(f, [[0, 0, z - 2 * s], [0.6 * s, 0, z - 5 * s], [3 * s, 0, z - 7.4 * s]], 1.8 * s, REX.clawLo, REX.claw, REX.clawTip); },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [z0 + 3, 3.4], [z1, 2.6]), rexH); for (const z of [z0 + 1.4, z0 + 6]) ring(f, z, 2.6, REX.boneLo, { w: 0.9 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; claw(f, [[Math.cos(a) * 2.8, Math.sin(a) * 2.8, z0 + 3], [Math.cos(a) * 5, Math.sin(a) * 5, z0 + 1], [Math.cos(a) * 5.4, Math.sin(a) * 5.4, z0 - 4]], 1.1, REX.clawLo, REX.claw, REX.clawTip); } },
};
const FO = { w: 1.7, from: 0.04, to: 0.62 };
const orc = {
  glow: [0xe06a1a, 0xffc070, 0x8a2a08], ring: ORC.iron, h: 2, bevel: 3,
  skin: () => { const s = steel({ lo: ORC.ironLo, base: ORC.iron, hi: ORC.ironHi, edge: ORC.edge }, { bevel: 2, fuller: FO, coat: (p, c) => { const h = hash3(Math.floor(p.a / 2.2), Math.floor(p.s / 1.8), 0, 6); return p.d > 2.5 && h > 0.84 ? 0x6a4630 : p.d > 2 ? tone(c, 0.88 + h * 0.26) : null; } }); return s; },
  // Chips out of both edges.
  teeth: () => [(t, a) => -Math.max(0, hash3(Math.floor(a / 3.2), 1, 0, 61) - 0.62) * 4.4, (t, a) => -Math.max(0, hash3(Math.floor(a / 3.2), 2, 0, 62) - 0.62) * 4.4],
  wrap: wraps.rag(ORC.hide, ORC.hideLo, 3), haft: wood(ORC.hide),
  guard(f, z, s = 1) {
    f.slab(-15, z - 5, 15, z + 6, twin(poly([[0, z - 2.4], [8, z - 2.8], [13.4, z - 1], [11, z + 1], [13, z + 5], [8, z + 2.4], [0, z + 3]])), (d) => 2 + Math.min(1.2, d) * 0.7, (d, y, x, q) => (d < 0.6 ? met(ORC.ironHi) : hash3(Math.floor(x), Math.floor(q), 0, 3) > 0.8 ? 0x6a4630 : met(tone(ORC.iron, 0.8 + hash3(Math.floor(x / 2), Math.floor(q / 2), 0, 4) * 0.3))));
    for (const k of [-1, 1]) gem(f, k * 6.4 * s, z + 0.2, 1.1, [ORC.ironHi, ORC.edge, ORC.ironLo], { glow: false });
    f.tube([[-2.4, 2.6, z - 2.6], [2.4, 2.6, z + 2.8]], 0.8, ORC.hideHi); f.tube([[2.4, 2.8, z - 2.6], [-2.4, 2.8, z + 2.8]], 0.8, ORC.hideHi);
    f.tube([[-2.4, -2.6, z - 2.6], [2.4, -2.6, z + 2.8]], 0.8, ORC.hideHi); f.tube([[2.4, -2.8, z - 2.6], [-2.4, -2.8, z + 2.8]], 0.8, ORC.hideHi);
  },
  pommel(f, z, s = 1) { f.block(0, 0, z - 2 * s, 2.7 * s, 2.7 * s, 2.4 * s, (x, y, q, e) => met(e < 0.6 ? ORC.ironHi : ORC.iron), 1.6); claw(f, [[0, 0, z - 4 * s], [0, 0, z - 7.4 * s]], 1.4 * s, ORC.ironLo, ORC.iron, ORC.ironHi); },
  collar() {},
};
const ironS = { lo: 0x565e68, base: 0x98a2ac, hi: 0xb8c2cc, edge: 0xeef3f8 };
const plain = {
  glow: [0x8cc8ff, 0xe0f2ff, 0x4a90d8], ring: 0x8a929c, h: 1.6, bevel: 2.8,
  skin: (o) => steel(ironS, { bevel: 1.7, fuller: o.flat ? null : { w: 1.2, from: 0.05, to: 0.66 } }),
  teeth: none, wrap: wraps.cross(0x8a5a30, 0x3c2413, null, 4.6), haft: wood(0x7a4e2c),
  guard(f, z, s = 1) { f.slab(-11 * s, z - 3 * s, 11 * s, z + 4 * s, twin(poly([[0, z - 1.8 * s], [6 * s, z - 1.4 * s], [10 * s, z - 2 * s], [10.4 * s, z + 2.4 * s], [6 * s, z + 1.6 * s], [0, z + 2.2 * s]])), (d) => 1.7 * s + Math.min(1, d) * 0.7, (d) => met(d < 0.6 ? 0xaab2bc : 0x6a727c)); },
  pommel(f, z, s = 1) { f.orb(0, 0, z - 1.8 * s, 2.7 * s, 2.6 * s, 2.4 * s, (dx, dy, dz) => met(dz > 0.2 ? 0xaab2bc : 0x7a828c)); },
  collar() {},
};
const woodLimb = (lo, hi) => (p) => (wrapT(p.a, 19) < 2.4 ? wraps.wind(0x9a7a50, 0x4a3018, 1)(p.a, 0) : p.d < 0.6 ? lo : tone(hi, 0.9 + Math.sin(p.s * 2.2 + Math.sin(p.a * 0.16) * 2) * 0.13));

/** What the hammers of the same peoples are made of (forgedHammers.js). */
export const WILDS = { tiger, raptor, pirate, cursed, rex, orc };

export const FORGED_WILDS = {
  orcblade: sword(orc, { path: [[0, 13], [0, 76]], l: line([0, 6.4], [0.7, 8], [0.84, 7], [1, 0]), r: line([0, 6.4], [0.6, 7.6], [0.8, 7.4], [1, 0]) }),
  raptorsaber: sword(raptor, { x: [-27, 16], cut: -1, path: [[0, 13], [4, 40], [1, 72], [-22, 95]], l: taper(4.8, 0.85), r: taper(5.4, 0.85) }),
  piratecutlass: sword(pirate, { path: [[0, 13], [3.4, 40], [2.4, 66], [-12, 87]], l: prof([0, 3.8], [0.6, 4.2], [0.8, 2.8], [1, 0]), r: prof([0, 3.8], [0.66, 5.6], [0.88, 4.2], [1, 0]) }),
  cursedblade: sword(cursed, { path: [[0, 13], [3, 40], [2, 68], [-10, 92]], l: prof([0, 4.2], [0.6, 4.2], [0.8, 3], [1, 0]), r: prof([0, 4], [0.7, 6], [0.9, 3.8], [1, 0]) }),
  rexblade: sword(rex, { path: [[0, 13], [2, 42], [1, 72], [-6, 96]], l: taper(6, 0.72), r: taper(6, 0.72) }),
  blade: sword(plain, { path: [[0, 13], [0, 83]], l: line([0, 5.6], [0.82, 4.8], [1, 0]) }),
  dual: dual(plain, { x: 14, path: [[0, 10], [0, 59]], l: line([0, 4], [0.8, 3.4], [1, 0]) }),
  tigerclaws: dual(tiger, { cut: -1, x: [-25, 13], path: [[0, 10], [3.4, 30], [0, 52], [-20, 70]], l: taper(4, 0.85), r: taper(4.6, 0.85) }),
  piratedual: dual(pirate, { x: [-20, 14], path: [[0, 10], [3.6, 30], [1, 52], [-16, 70]], l: prof([0, 3], [0.6, 3], [0.8, 2.2], [1, 0]), r: prof([0, 3], [0.62, 5], [0.86, 3.4], [1, 0]) }),
  tigerspear: spear(tiger, { head: (f, b, e) => { e({ cut: -1, path: [[0, 104], [4, 122], [3.4, 142], [-6.7, 157]], l: taper(5, 0.85), r: taper(4.4, 0.85) }); for (const k of [-1, 1]) claw(f, [[k * 2, 0, 104], [k * 8, 0, 106], [k * 9, 0, 115]], 1.7, TIG.clawLo, TIG.claw, 0xffffff); } }),
  rexspear: spear(rex, { head: (f, b, e) => { e({ path: [[0, 104], [1, 128], [0, 151]], l: prof([0, 2.4], [0.24, 5.8], [1, 0]), r: prof([0, 2.4], [0.24, 5.8], [1, 0]) }); } }),
  raptorscythe: scythe(raptor, { tip: [-40, 74], l: prof([0, 5], [0.26, 9], [0.7, 5.4], [1, 0]), r: prof([0, 2.6], [0.4, 2.2], [1, 0]), extra: (f, at) => { spikes(f, at, [0.16, 0.32], 1, [6, 5], 1.5, horn(RAP.chitinLo, RAP.chitin, RAP.chitinHi), 0.3); gem(f, 0, 90, 1.9, [RAP.eye, 0xffd27a, 0x9a4a08], { rim: RAP.chitinHi, h: 3.2 }); claw(f, [[1, 0, 94], [6, 0, 99], [7, 0, 106]], 2, RAP.clawLo, RAP.claw, RAP.clawHi, 5); } }),
  tigershortbow: bow(tiger, { limb: [[1, 4], [6, 15], [-4, 30], [-10, 41]], l: taper(3, 0.95), r: taper(3, 0.95), skin: (p) => (p.t > 0.8 ? blend(TIG.clawLo, TIG.claw, (p.t - 0.8) * 6) : wrapT(p.a / 6 + p.u * 0.3, 1) < 0.34 - Math.abs(p.u) * 0.1 ? TIG.black : p.d < 0.5 ? TIG.furLo : TIG.fur), extra: (f, at, b, k) => { claw(f, [[5, 0, 11 * k], [10, 0, 12 * k], [11, 0, 18 * k]], 1.6, TIG.clawLo, TIG.claw, 0xffffff); f.orb(2.6, 0, 7.8 * k, 3.2, 3.2, 1.7, pelt(0xd8d0c0, TIG.white, 0xffffff)); } }),
  bow: bow(plain, { limb: [[1, 4], [4, 16], [-5, 31], [-10, 42]], l: taper(2.5, 0.95), r: taper(2.5, 0.95), skin: woodLimb(0x4a2c16, 0x9a6a3a) }),
  rexbow: bow(rex, { limb: [[1, 4], [1, 20], [-8, 40], [-13, 54]], l: taper(3, 0.9), r: taper(3, 0.9), teeth: none, skin: (p) => { const k = wrapT(p.a, 8); return p.d < 0.5 ? REX.boneLo : k < 0.6 ? REX.boneLo : tone(REX.bone, 0.93 + Math.min(k, 8 - k) * 0.03); }, extra: (f, at, b, k) => { spikes(f, at, [0.2, 0.32, 0.44, 0.56, 0.68, 0.8], k, [4.4, 4.4, 4, 3.6, 3, 2.4], 1.2, horn(REX.fangLo, REX.fang, 0xffffff), 0.2); claw(f, [[-12, 0, 52 * k], [-8, 0, 55 * k], [-8, 0, 58 * k]], 1.3, REX.clawLo, REX.claw, REX.clawTip); }, riser: (f) => { eye(f, 1, 0, 1.6, REX.eye, { h: 2.4, rim: REX.grnHi }); } }),
  raptorcrossbow: crossbow(raptor, { span: 27, l: taper(3, 0.9), r: taper(3, 0.9), extra: (f, at, b, k) => { claw(f, [[k * 24, 0, 54], [k * 29, 0, 57], [k * 29, 0, 66]], 1.8, RAP.clawLo, RAP.claw, RAP.clawHi, 4); }, prow: (f) => { f.orb(0, 0, 65, 4.4, 3.8, 6, (dx, dy, dz, x, y, z) => scales(z, x, RAP.oliveLo, RAP.olive, RAP.tan, 2)); for (const k of [-1, 1]) { f.orb(k * 2.9, 2.4, 65, 1.1, 1.1, 1.1, lit(RAP.eye)); claw(f, [[k * 2, 0, 69], [k * 4.6, 0, 73], [k * 1.6, 0, 78]], 1.3, RAP.clawLo, RAP.claw, RAP.clawHi); } plume(f, 0, 58, Math.PI, 13, 2, { lo: RAP.oliveLo, mid: RAP.red, hi: RAP.tanHi, vein: RAP.tan }, { y: 4.4, h: 0.4 }); } }),
  rexcrossbow: crossbow(rex, { span: 26, l: taper(3.2, 0.9), r: taper(3.2, 0.9), teeth: none, skin: ivory(REX.boneLo, REX.bone, REX.fang, { rings: 7 }), extra: (f, at, b, k) => { claw(f, [[k * 23, 0, 53], [k * 28, 0, 56], [k * 28, 0, 63]], 1.7, REX.clawLo, REX.claw, REX.clawTip); }, prow: (f) => { for (const y of [-1, 1]) f.orb(0, y * 1.9, 67.4, 5, 2.3, 8, (dx, dy, dz, x, yy, z) => (wrapT(z * 0.2, 1) < 0.2 ? REX.red : scales(z, x, REX.grnLo, REX.grn, REX.grnHi, 2))); for (const k of [-1, 1]) { for (let i = 0; i < 5; i++) f.tube([[k * (4.4 - i * 0.5), 1.6, 64 + i * 2.3], [k * (4.4 - i * 0.5), -1.4, 64 + i * 2.3]], [0.85, 0.3], REX.fang); f.orb(k * 3, 3.6, 63, 1.4, 1.4, 1.4, lit(REX.eye)); } } }),
  buccaneergun: crossbow({ ...pirate, haft: (z, ang) => (z > 6 ? tone(0x8a5a30, 0.92 + Math.sin(ang * 3 + z * 0.1) * 0.1) : PIR.redLo) }, { reach: 118, span: 24, sweep: 54, l: taper(2.4, 0.9), r: taper(2.4, 0.9), prow: (f) => {
    // The bayonet: a short scimitar lashed under the prow.
    f.blade({ path: [[0, 60], [2.6, 82], [2, 100], [-7, 116]], l: prof([0, 2.4], [0.6, 2.8], [1, 0]), r: prof([0, 2.4], [0.65, 4.2], [1, 0]), h: 1.5, bevel: 2 }, pirate.skin({ cut: 1 }));
    f.block(0, 0, 62, 5, 3.8, 3.6, (x, y, z, e) => met(e < 0.5 ? PIR.goldHi : e < 0.9 ? PIR.goldLo : PIR.gold), 1.2); for (const z of [67, 70]) ring(f, z, 2.8, PIR.gold, { w: 0.9, flat: 0.8 });
    skull(f, 0, 3.4, 61, 0.7, [0x8a7a58, 0xe8dcb8, 0xfff4d8], 0);
  } }),
  wand: () => {
    const f = forge({ x: 13, y: 8, z: [-10, 66] });
    f.tube([[0, 0, 12], [0.8, 0, 30], [-0.4, 0, 48]], [1.9, 1.4], (t, q, x, y, z) => tone(0x8a5c34, 0.9 + Math.sin(z * 0.45 + x * 2) * 0.13));
    f.lathe(-5, 14, prof([-5, 1.8], [5, 2.2], [14, 1.9]), plain.wrap); ring(f, -5, 1.9, 0xc9a24a); ring(f, 14.4, 1.9, 0xc9a24a); f.orb(0, 0, -7, 2.1, 2.1, 1.8, met(0xc9a24a));
    for (const [a, b] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) f.tube([[a * 0.8, b * 0.8, 45], [a * 5, b * 5, 50], [a * 4.4, b * 4.4, 57]], [1.3, 0.4], 0x9a6a3e);
    f.orb(0, 0, 55, 3.9, 3.9, 3.9, (dx, dy, dz) => lit(dx < -0.1 && dz > 0.25 ? 0xe8f6ff : Math.hypot(dx, dz) > 0.78 ? 0x2a7ad0 : 0x5ab4ff));
    return f.done();
  },
};
