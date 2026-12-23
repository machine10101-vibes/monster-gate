/**
 * The monsters' daggers: one tooth, claw, shard or shear each, sculpted finer than the longer blades because they are
 * small. Grip at the origin, point about 50 units up +z. Every part touches the next (tests/daggers.test.js).
 */
import { hash3 } from '../engine/voxel.js';
import { BUDGE } from '../data/budge.js';
import { DARK } from '../data/darksycle.js';
import { YETI } from '../data/yeti.js';
import { VOLC } from '../data/volcanum.js';
import { VARK } from '../data/varkarn.js';
import { MORROW } from '../data/morrowgaunt.js';
import { BELL } from '../data/bellwarden.js';
import { VEL } from '../data/velthra.js';
import { SKY } from '../data/skyrend.js';
import { QUAG } from '../data/quagmaw.js';
import { GRIM } from '../data/grimthresh.js';
import { TIDE } from './weaponsGrand.js';
import { forge, lit, met, tone, blend, lerp, prof, line, wraps, ring, gem, shard, horn, pelt, steel } from './forgeKit.js';
import { BEASTS, claw, tuft, rose, scales, ivory, facets, taper, teeth, wrapT } from './forgedBeasts.js';
import { WILDS, TIG, RAP, PIR, CUR, REX, ORC, stripes } from './forgedWilds.js';
import { HIDES, SAND, STING, HELL, DAY } from './forgedHammers.js';

const noise = (x, y, z, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s), seed);
/** The grip and its rings, then the rest. `r` how thick it is, `pommel` how large. */
const dagger = (b, blade, { r = 1.85, pommel = 0.72, rings = true, K = 3 } = {}) => () => {
  const f = forge({ K, x: 22, y: 9, z: [-19, 56] });
  blade(f, b);
  if (r) f.lathe(-5, 7.6, (z) => r + Math.sin(((z + 5) / 12.6) * Math.PI) * 0.3, b.wrap);
  if (rings) { ring(f, -4.8, r, b.ring, { w: 0.8 }); ring(f, 7.2, r, b.ring, { w: 0.8 }); }
  if (pommel) b.pommel(f, -5.2, pommel);
  return f.done({ whole: true });
};
const edge = (f, b, o) => f.blade({ h: 1.5, bevel: 2.4, ...o }, o.skin ?? b.skin({ cut: 1, ...o }));

export const FORGED_DAGGERS = {
  // A slab of iron with a hide-wound tang, ground on one side and chipped along it.
  orcdagger: dagger(WILDS.orc, (f) => {
    const chip = (t, a) => 6.4 + t * 1.6 - Math.max(0, hash3(Math.floor(a / 2.6), 5, 0, 9) - 0.55) * 4.6;
    f.blade({ path: [[0, 6], [0.4, 28], [0, 49]], l: line([0, 2.4], [0.1, 3.8], [0.84, 4.4], [1, 3.2]), r: (t, a) => (t < 0.08 ? 2 + t * 50 : t > 0.8 ? chip(t, a) * (1 - (t - 0.8) * 4.4) : chip(t, a)), h: 1.9, bevel: 3.4 }, (p) => {
      const s = steel({ lo: ORC.ironLo, base: ORC.iron, hi: ORC.ironHi, edge: ORC.edge }, { bevel: p.side > 0 ? 2.2 : 0.5, ridge: false })(p), n = noise(p.a, p.s, 0, 2, 6);
      return p.d > 2.6 && n > 0.86 ? 0x6e4628 : p.d > 2.4 ? tone(s, 0.88 + n * 0.24) : s;
    });
    f.fill(-1.6, -4, 40, 1.4, 4, 43.2, (x, y, z) => (Math.hypot(x + 0.1, z - 41.6) < 1.5 ? 0 : null));
    f.block(0.6, 0, 9, 5.4, 2.6, 1.7, (x, y, z, e) => met(e < 0.5 ? ORC.ironHi : ORC.iron), 0.7);
    for (const k of [-1, 1]) f.orb(0.6 + k * 3.6, 0, 9, 1.1, 3.3, 1.1, met(ORC.edge));
  }),
  // The tip of a budge horn in a collar of green scale.
  budgedagger: dagger(BEASTS.budge, (f) => {
    f.tube([[0, 0, 9], [2.6, 0, 26], [-1, 0, 40], [-7, 0, 50]], (t) => lerp(4.6, 0.3, t ** 1.15), horn(BUDGE.hornDark, BUDGE.horn, BUDGE.tooth, 14), { flat: 0.72 });
    f.lathe(7, 15, prof([7, 2.4], [10.4, 4.6], [15, 4.2]), wraps.scale(BUDGE.scale, BUDGE.scaleLo, BUDGE.scaleHi, 2.2), { flat: 0.8 });
    for (const k of [-1, 1]) claw(f, [[k * 3, 0, 10], [k * 8, 0, 11], [k * 9.4, 0, 18]], 1.7, BUDGE.scale, BUDGE.horn, BUDGE.tooth);
    gem(f, 0, 11, 1.7, [BUDGE.vein, 0xe4ffc8, 0x2aa83a], { rim: BUDGE.bellyDark });
  }),
  // Scythe horn, short and hooked, honed inside the curve; the gloom core burns in the guard.
  darkdagger: dagger(BEASTS.dark, (f, b) => {
    edge(f, b, { path: [[0, 9], [-2.4, 24], [4, 38], [18, 45]], l: taper(3.4, 0.8), r: taper(3.4, 0.8) });
    for (const [x, z, a, c] of [[-4.4, 20, -8.4, 23.4], [-3, 28, -7, 32.6]]) claw(f, [[x, 0, z], [a, 0, c]], 1.3, DARK.scaleHi, DARK.blade, DARK.edge);
    b.guard(f, 9.6, 0.62);
  }),
  // One icicle, blue at heart, frozen into a fur collar.
  yetidagger: dagger(BEASTS.yeti, (f) => {
    f.lathe(8, 50, line([8, 4.4], [18, 4.9], [40, 2.6], [50, 0.2]), (z, ang, q, x) => {
      const side = wrapT(ang / (Math.PI / 3), 1);
      return side < 0.08 || side > 0.92 ? YETI.iceHi : Math.abs(x) < 0.7 && z < 40 && wrapT(z, 9) < 7 ? lit(0x2ab4ff) : facets(z, x * 2, [YETI.ice, 0x6ab4e4, 0x9ad4f2, YETI.iceHi], 7);
    }, { sides: 6, flat: 0.74 });
    for (const [x, l, a] of [[-3, 14, -6], [3, 17, 6.4], [-2, 21, -3.4]]) shard(f, [x * 0.8, 0, 8], [x + a * 0.6, 0, 8 + l], 1.9, [0x5aa8dc, YETI.iceHi, YETI.ice], { glow: false });
    f.orb(0, 0, 9.4, 5.2, 4.6, 2.9, pelt(YETI.fur, YETI.furHi, YETI.furWhite));
    f.orb(0, 0, -8, 2.9, 2.9, 3, (dx, dy, dz, x, y, z) => lit(noise(x, y, z, 1.2, 4) > 0.6 ? 0xc8f6ff : 0x18a8f0));
    f.lathe(-6.4, -4.6, 2.6, met(YETI.trim));
  }, { pommel: 0 }),
  // A leaf of knapped cinder scale with a vein of lava down it, a hearth core for a pommel.
  volcdagger: dagger(BEASTS.volc, (f, b) => {
    const nap = (s) => (t, a) => prof([0, 3], [0.36, 6.6], [0.7, 4.8], [1, 0])(t) - Math.abs(Math.sin(a * 0.72 + s)) * 0.9 * (1 - t);
    f.blade({ path: [[0, 8], [0, 50]], l: nap(0), r: nap(1.3), h: 1.8, bevel: 4 }, (p) => {
      const v = Math.abs(p.s - Math.sin(p.a * 0.36) * 1.1);
      if (p.t < 0.86 && v < 0.7) return lit(p.t < 0.4 ? 0xffc040 : 0xff7a14); if (p.t < 0.88 && v < 1.4) return lit(0xd83404);
      if (p.d < 0.7) return 0x9a8a80;
      const n = Math.hypot(wrapT(p.a, 4.4) - 2.2, p.d * 0.8 - 1.4);
      return tone(n > 2.2 ? VOLC.scaleHi : VOLC.scale, 0.8 + n * 0.22);
    });
    b.guard(f, 9.6, 0.6);
    f.orb(0, 0, -8, 3.1, 3.1, 3.1, (dx, dy, dz, x, y, z) => (Math.abs(dx) < 0.18 || Math.abs(dy) < 0.18 || Math.abs(dz) < 0.16 ? VOLC.scaleHi : lit(noise(x, y, z, 1.2, 3) > 0.5 ? 0xffc040 : 0xff5a0a)));
  }, { pommel: 0 }),
  // A short thick tusk through a collar of gold-banded chitin.
  varkdagger: dagger(BEASTS.vark, (f) => {
    f.tube([[0, 0, 10], [2.2, 0, 24], [-1, 0, 38], [-9, 0, 49]], (t) => lerp(5.2, 0.3, t ** 1.3), horn(VARK.tuskLo, VARK.tusk, VARK.tuskHi, 8), { flat: 0.76 });
    f.lathe(6.8, 16, prof([6.8, 2.6], [10.6, 5.4], [16, 5]), (z) => (Math.abs(z - 8.4) < 0.7 || Math.abs(z - 14.8) < 0.8 ? met(VARK.goldHi) : tone(VARK.plateMid, 0.9 + (z - 7) * 0.04)), { flat: 0.82 });
    for (const k of [-1, 1]) claw(f, [[k * 4, 0, 10], [k * 8.4, 0, 9], [k * 9, 0, 3.6]], 1.6, VARK.tuskLo, VARK.tusk, VARK.tuskHi);
    gem(f, 0, 11.6, 1.8, [0xd80c28, 0xff7a90, 0x7a0414], { rim: VARK.goldHi });
    f.lathe(-7, -4.4, 2.8, met(VARK.gold)); shard(f, [0, 0, -5], [0, 0, -13], 2.2, [0xff9a18, 0xffd060, 0xc85800]);
  }, { pommel: 0 }),
  // An antler tine, its brow tine for a guard, grave-fire in the crack.
  morrowdagger: dagger(BEASTS.morrow, (f) => {
    const H = horn(MORROW.boneLo, MORROW.bone, MORROW.boneHi, 0);
    f.tube([[0, 0, 7], [2.4, 0, 22], [-2, 0, 38], [1, 0, 50]], (t) => lerp(3.4, 0.3, t ** 1.2), (t, q, x, y, z, s) => { const rr = lerp(3.4, 0.3, t ** 1.2), c = Math.sign(s) * Math.sqrt(Math.max(0, (q * rr) ** 2 - y * y)) + Math.sin(z * 0.55) * 0.6; return t < 0.72 && t > 0.06 && Math.abs(c) < 0.75 ? lit(Math.abs(c) < 0.34 ? 0xc8ffd8 : 0x22e070) : t < 0.76 && Math.abs(c) < 1.2 ? MORROW.boneLo : H(t, q, x, y, z, s); });
    f.tube([[0, 0, 9], [7, 0, 11], [12.4, 0, 16], [13, 0, 25]], [2.2, 0.3], H); f.tube([[9.6, 0, 13], [14, 0, 12.4], [17, 0, 15]], [1.3, 0.3], H);
    f.tube([[0, 0, 9], [-6.4, 0, 9], [-10, 0, 13.4]], [2, 0.3], H);
    f.lathe(6.6, 11, 3.6, (z, ang) => (Math.abs(z - 8.8) > 1.5 ? met(MORROW.bronzeHi) : noise(z, ang * 4, 0, 1.3, 5) > 0.6 ? MORROW.verdigris : met(MORROW.bronze)));
  }),
  // The last two joints of a crab's leg over a barnacled collar, a small bell hung as a pommel.
  belldagger: dagger(BEASTS.bell, (f) => {
    const shell = (t, q, x, y, z) => (noise(x, y, z, 1.4, 4) > 0.86 ? BELL.coralLo : tone(BELL.coralMid, 0.95 + noise(x, y, z, 0.8, 5) * 0.12));
    f.tube([[0, 0, 9], [0.6, 0, 16], [1, 0, 23]], [4, 3.5], shell, { flat: 0.8 });
    f.orb(1, 0, 23.4, 4.6, 3.8, 3, (dx, dy, dz) => (Math.abs(dz) < 0.2 ? BELL.coralLo : tone(BELL.coralHi, 0.95 + dz * 0.1)));
    f.tube([[1, 0, 24], [2.4, 0, 34], [11, 0, 49]], (t) => lerp(3.7, 0.3, t), (t, q, x, y, z) => (t > 0.56 ? blend(BELL.coralHi, BELL.boneHi, (t - 0.56) * 4) : shell(t, q, x, y, z)), { flat: 0.8 });
    for (const [x, z] of [[5, 27], [5.6, 32], [7.4, 37]]) claw(f, [[x - 1.4, 0, z], [x + 2.6, 0, z + 0.6]], 1.1, BELL.coralHi, BELL.bone, BELL.boneHi);
    f.lathe(6.8, 11.6, prof([6.8, 2.8], [9, 4.6], [11.6, 4.4]), (z, ang) => (Math.abs(z - 9.2) > 1.7 ? met(BELL.bronzeHi) : tone(BELL.verdi, 0.9 + noise(z, ang * 4, 0, 1, 3) * 0.2)));
    for (const [x, y, z] of [[-3.8, 1.8, 10], [3.4, 2.6, 8.8], [-1, 4, 9.4], [2, -4, 10], [-3, -3, 8.8]]) f.orb(x, y, z, 1.3, 1.3, 1.3, (dx, dy, dz) => tone(BELL.barnacleHi, 0.95 + dz * 0.1));
    f.lathe(-6.6, -4.6, 1.5, met(BELL.bronzeHi)); f.lathe(-13, -6.4, line([-13, 4], [-12, 3.7], [-9, 2.5], [-6.4, 1.4]), (z, ang, q) => (z < -11.6 && q < 0.72 ? BELL.verdiLo : z < -12 ? met(BELL.bronzeHi) : tone(BELL.verdi, 0.95 + noise(z, ang * 3, 0, 1, 3) * 0.2)));
  }, { pommel: 0 }),
  // One long blackthorn out of a crimson bloom.
  velthdagger: dagger(BEASTS.velth, (f) => {
    f.lathe(8, 51, (z) => 2.7 * (1 - (z - 8) / 43) ** 0.7 + 0.12, (z, ang) => { const t = (z - 8) / 43; return Math.abs(ang + Math.PI / 2) < 0.4 || Math.abs(ang - Math.PI / 2) < 0.4 ? blend(VEL.roseHi, 0xffd0d4, t) : t < 0.34 ? blend(VEL.rose, VEL.roseLo, t * 2) : tone(blend(VEL.roseLo, VEL.thornHi, t * 1.4), 1 + Math.sin(ang * 5) * 0.1); });
    for (const [z, k, l] of [[18, 1, 5], [24, -1, 4.4], [31, 1, 3.6], [37, -1, 2.8]]) claw(f, [[k * 1.2, 0, z], [k * (1.2 + l * 0.7), 0, z + 1.4], [k * (1.2 + l), 0, z + 4]], 1, VEL.thornHi, VEL.rose, 0xffa0a8);
    rose(f, 0, 0, 9.4, 5, [VEL.petalLo, VEL.petal, VEL.petalHi]);
    for (const k of [-1, 1]) f.blade({ path: [[k * 3, 8], [k * 8, 6], [k * 12, 8.4]], l: (t) => Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * 2.2, r: (t) => Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * 2.2, h: 0.5, bevel: 0.4 }, (p) => (Math.abs(p.s) < 0.3 ? VEL.mossHi : p.d < 0.5 ? VEL.leafHi : VEL.leaf));
  }),
  // A flight feather turned to blade, its own quill for a grip.
  skyrdagger: dagger({ ...BEASTS.skyr, wrap: (z) => met(wrapT(z, 3) < 0.6 ? SKY.copperLo : tone(SKY.copper, 0.95 + wrapT(z, 3) * 0.08)) }, (f) => {
    f.blade({ path: [[0, 8], [3, 26], [1, 40], [-5, 50]], l: prof([0, 1.6], [0.16, 4.6], [0.7, 4], [1, 0]), r: prof([0, 1.6], [0.2, 5.4], [0.7, 4.6], [1, 0]), h: 1.2, bevel: 2 }, (p) => {
      if (Math.abs(p.s) < 0.62) return p.t < 0.8 ? met(SKY.copperHi) : SKY.whiteHi;
      if (p.side > 0 && p.d < 0.9) return met(SKY.goldHi);
      const b = wrapT(p.a - Math.abs(p.s) * 1.2, 7.4);
      if (p.side < 0 && b < 0.5 && p.d < 2.6) return null;
      return tone(b < 3.2 ? SKY.whiteHi : p.t > 0.76 ? SKY.white : SKY.slateMid, wrapT((p.a - Math.abs(p.s) * 1.2) * 1.2, 1) < 0.3 ? 0.84 : 1.05);
    });
    for (const k of [-1, 1]) claw(f, [[k * 1.4, 0, 9], [k * 6.4, 0, 9.4], [k * 7.6, 0, 16]], 1.6, SKY.goldLo, SKY.gold, SKY.goldHi);
    f.orb(0, 0, 9, 2.8, 2.6, 2.4, met(SKY.goldHi));
    f.orb(0, 0, -8, 3, 2.8, 3, met(SKY.copper)); gem(f, 0, -8, 1.9, [0xffb010, 0xfff6c0, 0xc06808], { rim: SKY.goldHi });
  }, { pommel: 0 }),
  // A gator's tooth in a knot of moss-slick hide.
  quagdagger: dagger(BEASTS.quag, (f) => {
    f.tube([[0, 0, 12], [1.6, 0, 26], [-0.6, 0, 40], [-4, 0, 50]], (t) => lerp(5.2, 0.3, t ** 1.2), (t, q, x, y, z, s) => tone(t < 0.3 ? blend(QUAG.toothLo, QUAG.tooth, t * 3.3) : blend(QUAG.tooth, QUAG.toothHi, t), 0.94 + (Math.sin(Math.atan2(y, x) * 9) > 0.5 ? -0.12 : 0.05) * (1 - t)), { flat: 0.82 });
    f.orb(0, 0, 10.6, 6, 5, 4.4, (dx, dy, dz, x, y, z) => (noise(x, y, z, 1.6, 6) > 0.7 ? QUAG.mossHi : scales(z + 40, x, QUAG.hideLo, QUAG.hideMid, QUAG.hideHi, 2)));
    for (const [x, l] of [[-5, 6], [-2, 8], [2.4, 8], [5.2, 6]]) claw(f, [[x * 0.8, 0, 11], [x * 1.3, 0, 13 + l * 0.4], [x * 1.1, 0, 12 + l]], 1.3, QUAG.toothLo, QUAG.tooth, QUAG.toothHi);
    f.tube([[-4, -4, 9], [0, -5, 7.8], [4, -4, 9]], 0.8, QUAG.reedHi); f.tube([[-4, 4, 9], [0, 5, 7.8], [4, 4, 9]], 0.8, QUAG.reedHi);
    gem(f, 0, 11, 2, [0x18e0a8, 0xd0fff2, 0x0a7a5a], { rim: QUAG.brass });
  }),
  // Half a pair of sheep shears, and the spring that joined it to the other half.
  grimdagger: dagger(BEASTS.grim, (f, b) => {
    f.blade({ path: [[-1, 7], [-1, 49]], l: line([0, 1.8], [0.14, 2.6], [1, 1.2]), r: line([0, 1.8], [0.13, 2.4], [0.2, 8.6], [1, 0]), h: 1.5, bevel: 3 }, (p) => { const n = noise(p.a, p.s, 0, 1.5, 7) * 0.6 + noise(p.a, p.s, 0, 0.7, 8) * 0.4; return p.side > 0 && p.d < 1.6 ? met(p.d < 0.6 ? 0xf2e8dc : GRIM.edge) : p.side > 0 && p.d < 2 ? GRIM.ironLo : n > 0.62 ? GRIM.rustHi : n > 0.42 ? GRIM.rust : met(tone(GRIM.ironMid, 0.85 + n * 0.4)); });
    f.tube([[-2, 0, 9], [-8, 0, 7], [-10, 0, -1], [-6.4, 0, -7], [0, 0, -7]], [1.7, 1.2], (t, q, x, y, z) => (noise(x, y, z, 1.3, 5) > 0.5 ? GRIM.rustHi : met(GRIM.ironMid)), { flat: 1.3 });
    f.block(0, 0, 9, 4, 2.8, 1.6, (x, y, z, e) => met(e < 0.5 ? GRIM.ironHi : GRIM.ironMid), 0.6);
    b.coal(f, 0, -8, 2.5);
  }, { pommel: 0 }),
  // A kris that runs like a ripple, over a coral claw.
  granddagger: dagger(BEASTS.grand, (f) => {
    f.blade({ path: [[0, 8], [4, 16], [-3.4, 25], [3, 34], [-2, 42], [0, 51]], l: prof([0, 3.4], [0.7, 2.8], [1, 0]), r: prof([0, 3.4], [0.7, 2.8], [1, 0]), h: 1.7, bevel: 2 }, (p) => (Math.abs(p.s) < 0.5 && p.t < 0.9 ? lit(wrapT(p.a, 6) < 4.4 ? 0x5ae0ff : 0x18a8e0) : Math.abs(p.s) < 1 && p.t < 0.9 ? TIDE.nacreLo : p.d < 0.6 ? 0xffffff : tone(p.a % 5 < 2.5 ? TIDE.nacre : TIDE.nacreHi, 1.02 - p.d * 0.05)));
    for (const k of [-1, 1]) { f.tube([[0, 0, 8.4], [k * 7, 0, 7.4], [k * 11, 0, 11], [k * 9.6, 0, 16.4]], [2, 0.5], (t) => blend(TIDE.coral, TIDE.coralHi, t)); f.tube([[k * 7.4, 0, 7.6], [k * 11.4, 0, 6.4], [k * 14, 0, 8.4]], [1.2, 0.4], TIDE.coralHi); f.tube([[k * 5, 0, 7.4], [k * 6.4, 0, 3.4]], [1.2, 0.5], TIDE.coralLo); }
    f.orb(0, 0, 9, 3, 2.9, 2.8, (dx, dy, dz) => lit(dx < 0 && dz > 0.2 ? 0xf0ffff : Math.hypot(dx, dz) > 0.78 ? 0x18a8e0 : 0x8ae4f8));
  }),
  // Two claws bound side by side.
  tigerdagger: dagger(WILDS.tiger, (f) => {
    f.tube([[-3, 0, 11], [-5.4, 0, 24], [-3, 0, 38], [4, 0, 50]], (t) => lerp(2.9, 0.3, t ** 1.2), horn(TIG.clawLo, TIG.claw, 0xffffff), { flat: 0.8 });
    f.tube([[3, 0, 11], [4.4, 0, 21], [8.4, 0, 32], [16, 0, 41]], (t) => lerp(2.9, 0.3, t ** 1.2), horn(TIG.clawLo, TIG.claw, 0xffffff), { flat: 0.8 });
    f.lathe(7, 17, prof([7, 3], [11, 5.6], [17, 5.2]), stripes(TIG.fur, TIG.black, 4), { flat: 0.72 });
    f.orb(0, 0, 8.4, 5, 4.2, 2.2, pelt(0xd8d0c0, TIG.white, 0xffffff)); tuft(f, 8, 2.8, 5, [TIG.white, 0xffffff, 0xd8d0c0], 10);
    for (const z of [13, 15.4]) ring(f, z, 5, TIG.bronze, { w: 0.6, flat: 0.72 });
  }),
  // The killing claw, a bone ring behind it for the finger.
  raptordagger: dagger(WILDS.raptor, (f) => {
    f.blade({ path: [[0, 8], [-4, 18], [0, 30], [15, 40]], l: prof([0, 4], [0.4, 4.2], [1, 0]), r: prof([0, 4], [0.4, 3.6], [1, 0]), h: (t) => lerp(3.2, 1, t), bevel: 3.4 }, ivory(RAP.clawLo, RAP.claw, RAP.clawHi, { cut: 1, rings: 6 }));
    f.lathe(6.8, 14, prof([6.8, 2.8], [10, 5], [14, 4.6]), (z, ang) => (z > 12.8 || z < 7.8 ? met(RAP.chitinHi) : scales(z, ang * 3, RAP.oliveLo, RAP.olive, RAP.tan, 2)), { flat: 0.8, cx: -0.6 });
    for (let i = 0; i < 3; i++) claw(f, [[-4, 0, 10 + i * 2], [-8.4 + i, 0, 9 + i * 3], [-11 + i * 1.6, 0, 12 + i * 4]], 1.1, RAP.chitin, RAP.chitinHi, 0xffffff);
    const R = []; for (let i = 0; i <= 12; i++) R.push([Math.sin(i * Math.PI / 6) * 4.2, 0, -10.6 + Math.cos(i * Math.PI / 6) * 4.2]);
    f.tube(R, 1.35, (t) => tone(RAP.claw, wrapT(t * 12, 1) < 0.16 ? 0.76 : 1)); f.lathe(-7, -4.6, 2.2, RAP.chitin);
  }, { pommel: 0 }),
  // Straight, narrow, and well kept, under a gold shell.
  piratedagger: dagger(WILDS.pirate, (f, b) => {
    f.blade({ path: [[0, 8], [0, 51]], l: line([0, 3], [0.76, 2.4], [1, 0]), r: line([0, 3], [0.76, 2.4], [1, 0]), h: 1.5, bevel: 2 }, steel(PIR.steel, { bevel: 1.2, fuller: { w: 0.8, from: 0.05, to: 0.6 } }));
    b.guard(f, 9.4, 0.7);
  }),
  // A snapped cutlass jammed into the end of a bone.
  curseddagger: dagger(WILDS.cursed, (f, b) => {
    const snap = (x) => 44 + Math.abs(wrapT(x * 0.46 + 0.4, 2) - 1) * 6.4 - Math.abs(x) * 0.3;
    edge(f, b, { path: [[0, 8], [1.6, 30], [0.6, 52]], l: () => 3.8, r: line([0, 4], [0.5, 5.6], [1, 5.4]), h: 1.6 });
    f.fill(-10, -4, 38, 12, 4, 56, (x, y, z) => { const e = snap(x) - z; return e < 0 ? 0 : null; });
    f.face(-10, 36, 12, 53, (x, z) => { const e = snap(x) - z; return e < 0.8 ? lit(0xb8ffd0) : e < 1.9 ? lit(CUR.fire) : null; }, 4);
    for (const k of [-1, 1]) f.tube([[k * 1.2, 0, 5], [k * 4.6, 0, 9], [k * 6.4, 0, 14]], [2.2, 1.3], CUR.boneHi);
    f.lathe(6, 11, prof([6, 2.4], [9, 4], [11, 3.4]), (z, ang) => tone(CUR.bone, 0.92 + noise(z, ang * 3, 0, 1, 4) * 0.12), { flat: 0.8 });
    for (const z of [7.4, 9]) ring(f, z, 3, CUR.rustHi, { w: 0.7, flat: 0.85 });
  }, { rings: false, pommel: 0.9 }),
  // A tusk from the worm's flank on a length of the worm.
  sandwormdagger: dagger({ ...HIDES.sandworm, wrap: SAND.mid }, (f) => {
    f.tube([[0, 0, 10], [4, 0, 22], [2, 0, 36], [-5, 0, 50]], (t) => lerp(3.9, 0.3, t), (t, q, x, y, z, s) => (t < 0.84 && wrapT(t * 7, 1) < 0.36 ? SAND.hide : tone(blend(SAND.mid, SAND.pale, t * 1.2), s > 0 ? 1.08 : 0.92)), { flat: 0.82 });
    for (let i = 5; i >= 0; i--) f.lathe(-9 + i * 2.9, -9 + i * 2.9 + 3.4, (z) => { const t = (z + 9 - i * 2.9) / 3.4; return (i === 5 ? 3.6 : i === 0 ? 2.8 : 2.3) + 0.55 * (1 - t); }, (z, ang) => { const t = (z + 9 - i * 2.9) / 3.4; return t < 0.16 ? SAND.pale : t > 0.8 ? SAND.lo : tone(SAND.mid, 1.06 - t * 0.2 + Math.sin(ang * 5) * 0.05); });
    f.lathe(8, 13, prof([8, 3], [10.6, 5], [13, 4.6]), (z, ang) => (z > 11.6 ? SAND.gum : tone(SAND.hi, 0.94 + Math.sin(ang * 8) * 0.07)), { flat: 0.84 });
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.4; f.tube([[Math.cos(a) * 4.2, Math.sin(a) * 3.4, 11.4], [Math.cos(a) * 5.8, Math.sin(a) * 4.8, 14], [Math.cos(a) * 5.2, Math.sin(a) * 4.2, 17.4]], [1, 0.3], SAND.tooth); }
    f.orb(0, 0, -9.6, 2.6, 2.6, 2, SAND.gumLo);
  }, { r: 0, rings: false, pommel: 0 }),
  // The sting, gland and all, on a grip of tail.
  scorpiondagger: dagger(HIDES.scorpion, (f) => {
    const shell = (x, y, z, k = 0) => tone(noise(x, y, z, 1.6, 5) > 0.76 ? STING.hi : STING.mid, 0.94 + k + noise(x, y, z, 0.7, 6) * 0.1);
    f.tube([[0, 0, 18], [-1, 0, 28], [4, 0, 38], [14, 0, 46]], (t) => lerp(3.6, 0.3, t), (t, q, x, y, z, s) => (t > 0.7 ? lit(blend(STING.venom, 0xffe0a0, (t - 0.7) * 3)) : s < -4 && t > 0.1 ? STING.mid : tone(STING.dark, 1.2 + t)));
    f.orb(0, 0, 14, 6.6, 5.4, 6.8, (dx, dy, dz, x, y, z) => (wrapT(Math.atan2(dy, dx) * 1.27 + 0.5, 1) < 0.12 ? STING.dark : shell(x, y, z, dz * 0.12)));
    gem(f, 0, 14.4, 2, [STING.venom, 0xffe0a0, 0xa83a08], { rim: STING.pale });
    for (const k of [-1, 1]) { f.tube([[k * 4, 0, 10], [k * 9.4, 0, 10], [k * 12, 0, 14]], [2, 1.6], (t, q, x, y, z) => shell(x, y, z)); f.tube([[k * 12, 0, 13], [k * 14, 0, 18], [k * 11, 0, 22]], [1.9, 0.3], (t) => (t > 0.7 ? STING.dark : STING.hi)); f.tube([[k * 11.6, 0, 14], [k * 9.4, 0, 17], [k * 9.6, 0, 20]], [1.2, 0.3], (t) => (t > 0.7 ? STING.dark : STING.hi)); }
    for (let i = 0; i < 4; i++) f.orb(0, 0, -6 + i * 4, 2.7, 2.7, 2.4, (dx, dy, dz, x, y, z) => (dz < -0.7 ? STING.dark : shell(x, y, z, dz * 0.1)));
  }, { r: 1.8, rings: false, pommel: 0.7 }),
  // A spike of black plate barbed down one edge, a red crack along the flat.
  demondagger: dagger(HIDES.demon, (f) => {
    const barb = teeth(3, 7.4, 0.12, 0.92, 0.9);
    f.blade({ path: [[0, 8], [0.6, 30], [0, 51]], l: (t, a) => line([0, 3.4], [0.7, 2.8], [1, 0])(t) + barb(t, a), r: line([0, 3.6], [0.72, 3], [1, 0]), h: 1.9, bevel: 2.6 }, (p) => {
      const v = Math.abs(p.s - Math.sin(p.a * 0.5) * 0.9 - Math.sin(p.a * 1.3) * 0.4);
      if (p.t < 0.84 && v < 0.5) return lit(HELL.core); if (p.t < 0.86 && v < 1.15) return lit(HELL.fire);
      return p.d < 0.6 ? 0x9a8488 : tone(noise(p.a, p.s, 0, 2.4, 5) > 0.6 ? HELL.hi : HELL.mid, 0.95 + noise(p.a, p.s, 0, 0.8, 6) * 0.2);
    });
    for (const k of [-1, 1]) f.tube([[0, 0, 9], [k * 7, 0, 8.4], [k * 11, 0, 13], [k * 9, 0, 20]], [2.3, 0.3], horn(HELL.lo, HELL.hi, 0xb09090, 6));
    f.orb(0, 0, 9, 3.4, 2.8, 2.6, HELL.hi); gem(f, 0, 9.2, 1.8, [HELL.fire, 0xffe08a, HELL.red], {});
  }),
  // Night down one half, day down the other.
  wardendagger: dagger(HIDES.warden, (f) => {
    f.blade({ path: [[0, 8], [0, 51]], l: line([0, 4], [0.8, 3.4], [1, 0]), r: line([0, 4], [0.8, 3.4], [1, 0]), h: 1.7, bevel: 2.2 }, (p) => {
      if (Math.abs(p.s) < 0.36) return met(DAY.goldHi);
      if (p.s < 0) return p.d < 0.6 ? lit(0xff7a20) : p.d < 1.1 ? lit(0xc02c08) : tone(noise(p.a, p.s, 0, 2, 4) > 0.6 ? DAY.blackHi : DAY.black, 1);
      return p.d < 0.6 ? 0xffffff : Math.abs(p.s - 1.7) < 0.42 && p.t > 0.08 && p.t < 0.74 && wrapT(p.a, 8) < 6 ? lit(DAY.blue) : met(DAY.white);
    });
    f.tube([[0, 0, 9], [-7, 0, 9.6], [-11.4, 0, 15]], [2.1, 1.3], (t) => (t > 0.7 ? DAY.blackHi : met(DAY.gold))); f.orb(-11.6, 0, 15.6, 2, 2, 2, DAY.blackHi);
    f.tube([[0, 0, 9], [7, 0, 8.4], [11.4, 0, 3]], [2.1, 1.3], (t) => (t > 0.7 ? DAY.white : met(DAY.goldHi))); f.orb(11.6, 0, 2.4, 2, 2, 2, DAY.white);
    f.orb(0, 0, 9, 3.2, 2.9, 2.7, (dx) => (dx < 0 ? DAY.black : DAY.white)); gem(f, 0, 9, 1.6, [DAY.blue, DAY.blueHi, 0x1a6ac0], { rim: DAY.goldHi });
  }),
  // A toe claw as thick as a wrist, lashed to its knuckle.
  rexdagger: dagger(WILDS.rex, (f) => {
    f.tube([[0, 0, 10], [4, 0, 22], [2, 0, 36], [-9, 0, 48]], (t) => lerp(5.8, 0.3, t ** 1.1), (t, q, x, y, z, s) => { const k = wrapT(t * 11, 1); return t > 0.8 ? blend(REX.claw, 0xffffff, (t - 0.8) * 4) : tone(blend(REX.clawLo, REX.clawTip, t * 1.1), (k < 0.14 ? 0.8 : 1) * (s > 0 ? 1.08 : 0.92) + (noise(x, y, z, 1, 3) - 0.5) * 0.08); }, { flat: 0.74 });
    for (const k of [-1, 1]) f.orb(k * 4.2, 0, 9, 4, 3.8, 3.9, (dx, dy, dz, x, y, z) => tone(noise(x, y, z, 0.8, 3) > 0.8 ? REX.boneLo : REX.bone, 0.97 + dz * 0.08));
    f.lathe(10, 17, prof([10, 5], [13, 6], [17, 5.6]), stripes(REX.grn, REX.red, 3.4, 0.3), { flat: 0.76, cx: 1 });
    for (const y of [-1, 1]) for (const k of [-1, 1]) f.tube([[1 - k * 4, y * 3.8, 10.6], [1, y * 4.8, 13.6], [1 + k * 4, y * 3.8, 16.6]], 0.7, REX.redLo);
  }),
  // A mercy blade: white, gold and one line of blue.
  holydagger: dagger(HIDES.holy, (f) => {
    f.blade({ path: [[0, 8], [0, 53]], l: line([0, 2.6], [0.1, 3.2], [0.8, 2.4], [1, 0]), r: line([0, 2.6], [0.1, 3.2], [0.8, 2.4], [1, 0]), h: 1.6, bevel: 1.8 }, (p) => { const k = wrapT(p.a - 3, 6), s = Math.abs(p.s); return p.t > 0.06 && p.t < 0.72 && (s < 0.32 || (Math.abs(k - 3) < 0.4 && s < 1.5) || (Math.abs(k - 4.4) < 0.3 && s < 0.9)) ? lit(s < 0.34 ? 0xbce6ff : DAY.blue) : p.d < 0.6 ? 0xffffff : met(tone(0xe2e8f0, p.s < 0 ? 0.92 : 1.04)); });
    f.block(0, 0, 9.4, 10, 1.9, 1.7, (x, y, z, e) => met(e < 0.5 ? DAY.goldHi : DAY.gold), 0.6);
    for (const k of [-1, 1]) f.block(k * 10.4, 0, 9.4, 1.6, 2.3, 2.7, (x, y, z, e) => met(e < 0.5 ? DAY.goldHi : DAY.goldLo), 0.7);
    f.block(0, 0, 9.6, 2.8, 2.6, 3, (x, y, z, e) => met(e < 0.6 ? DAY.goldHi : DAY.gold), 0.7); gem(f, 0, 9.6, 1.6, [DAY.blue, DAY.blueHi, 0x1a6ac0], { sides: 4 });
    f.block(0, 0, -9.4, 1.5, 1.5, 5, (x, y, z, e) => met(e < 0.4 ? DAY.goldHi : DAY.gold), 0.4); f.block(0, 0, -9.6, 4.4, 1.6, 1.5, (x, y, z, e) => met(e < 0.4 ? DAY.goldHi : DAY.gold), 0.4);
  }, { pommel: 0 }),
};
