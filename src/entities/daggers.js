/**
 * Daggers: one forged shape for the nine metals, and one for every monster line, each sculpted from its own
 * monster's parts. A dagger's blade is about half a sword's.
 *
 * Coordinates match the other held weapons: the grip sits at the origin and the weapon runs along +z. Flat blades
 * lie in the x-z plane (width on x, thickness on y) with the cutting edge, or the inside of a hook, toward +x.
 */
import { BUDGE } from '../data/budge.js';
import { DARK } from '../data/darksycle.js';
import { VOLC } from '../data/volcanum.js';
import { YETI } from '../data/yeti.js';
import { VARK } from '../data/varkarn.js';
import { MORROW } from '../data/morrowgaunt.js';
import { BELL } from '../data/bellwarden.js';
import { VEL } from '../data/velthra.js';
import { SKY } from '../data/skyrend.js';
import { QUAG } from '../data/quagmaw.js';
import { GRIM } from '../data/grimthresh.js';
import { HOLY, DEMON } from '../data/knights.js';
import { TIDE } from './weaponsGrand.js';
import { J, lerp, shade, mix, hash3, vnoise, sweep, curve, tube, horn, crystal, furRing, eyeGem, pathBlade, scaleCol, spiralGrip, scaleGrip } from './monsterKit.js';
import { prof } from './greatswordKit.js';

/** The butt and the top of the grip, and where a blade starts, in voxels along the weapon. */
const G0 = -5;
const G1 = 8;
const B0 = 12;

// The jungle, desert and knight lines have no shared theme: these are the colours of their other weapons.
const TIGER = { orange: 0xe07a1c, orangeHi: 0xf59a40, black: 0x17110d, blackHi: 0x34261a, claw: 0xf6ecd0, clawLo: 0xb89a6a, fur: [0xc8c2b4, 0xf2eee4, 0xffffff, 0xffffff] };
const RAPTOR = { olive: 0x7d8438, oliveLo: 0x555c26, tan: 0xbba76a, claw: 0xe9dfbc, clawHi: 0xfffbe6, clawLo: 0x9c8e66, scute: 0x676a60, scuteHi: 0xa6aaae, eye: 0xe8962a };
const PIRATE = { wrap: 0x7a4a26, wrapLo: 0x4a2c14, blade: 0xc6ccd6, edge: 0xf4f8ff, dark: 0x7d8693, guard: 0xd2a22c, guardHi: 0xffd95a, glow: 0xffd95a, red: 0xa82424, redHi: 0xd83a3a };
const CURSED = { bone: 0xdcd3b4, boneLo: 0xa89f84, boneHi: 0xf3ecd2, rust: 0x8c6c52, rustLo: 0x3d2c20, edge: 0xb9a78b, blood: 0x5e1410, gold: 0xd2a22c, glow: 0x4cf08a, glowHi: 0xc8ffd8 };
const WORM = { tan: 0xb38a4f, tanHi: 0xe3bf84, brown: 0x5e4024, pale: 0xffe2a4, socket: 0x6c6a66, socketHi: 0x94918a, throat: 0x8e2a2a, fang: 0xf2e6c8 };
const SCORP = { chitin: 0xae782e, chitinHi: 0xe5b462, seam: 0x684528, gland: 0xd5ad54, barb: 0x3a2210, barbTip: 0x1a0e06, venom: 0xc8f04a };
const REX = { grn: 0x56702e, grnLo: 0x3d5222, red: 0x8a2a24, bone: 0xdccfac, boneLo: 0xa8996f, claw: 0x8a8c90, clawLo: 0x5c5e62, clawTip: 0xc8cace };
const WARDEN = { night: 0x333746, nightHi: 0x4a4f62, ember: 0xff5632, day: 0xdce3e1, dayLo: 0xb4bcc0, rune: 0x95d9ff, gold: 0xb99855, goldHi: 0xf6d891, wrap: 0x5c5f6a, wrapLo: 0x3c3f48 };

const HORN = { root: BUDGE.hornDark, body: BUDGE.horn, tip: BUDGE.claw };
const TUSK = { root: VARK.tuskLo, body: VARK.tusk, tip: VARK.tuskHi };
const ANTLER = { root: MORROW.boneLo, body: MORROW.bone, tip: MORROW.boneHi };
const CORAL = { root: TIDE.coralLo, body: TIDE.coral, tip: TIDE.coralHi };
const ICE = { core: YETI.glowHi, mid: YETI.glow, skin: YETI.ice };

/** A glowing line laid on both flats of whatever is already sculpted, along x = xOf(z). */
function seam(c, xOf, z0, z1, col, skip = 0) {
  for (let z = z0; z <= z1; z++) {
    if (skip && z % skip === skip - 1) continue;
    const x = Math.floor(xOf(z));
    for (let y = 8; y >= 0; y--) if (c.has(x, y, z)) { c.set(x, y, z, col, true); break; }
    for (let y = -9; y < 0; y++) if (c.has(x, y, z)) { c.set(x, y, z, col, true); break; }
  }
}

/**
 * The metal dagger: a short double-edged blade, broad at the heel and tapering all the way, over a stub of a crossguard, a cord-bound grip and a wheel pommel.
 * Mithril and better carry a fuller and a longer, turned guard; platinum and better a stone in the pommel; rune
 * and dragonite light the fuller.
 */
export function metalDagger(K, T, rank = 0) {
  const c = K.ctx();
  const fine = rank >= 3;
  K.wrapRod(c, T, G0, G1, 1.9);
  K.ringAt(c, G0, 1.9, T.guard, 1);
  K.ringAt(c, G1, 1.9, T.guard, 2);
  K.ball(c, 0, 0, G0 - 2.5, 3, (x, y, z) => J(T.guardHi, x, y, z, 14, 0.04), false, 0.7);
  if (rank >= 6) K.ball(c, 0, 0, G0 - 5, 1.3, T.glow, rank >= 7);
  const half = fine ? 7 : 6;
  const turn = fine ? 2 : 0;
  for (let x = -half; x < half; x++) {
    const u = Math.abs(x + 0.5) / half;
    const mid = u < 0.34;
    const z = G1 + 1 + Math.round(turn * u * u);
    for (let y = mid ? -2 : -1; y < (mid ? 2 : 1); y++)
      for (let d = 0; d < (mid ? 3 : 2); d++) c.set(x, y, z + d, J(u > 0.8 ? T.guardHi : y >= 0 ? shade(T.guardHi, 0.95) : T.guard, x, y, z + d, 5, 0.04));
  }
  for (const d of [-1, 1]) K.ball(c, d * (half - 0.2), 0, G1 + 2 + turn, 1.7, (x, y, z) => J(T.guardHi, x, y, z, 16, 0.05));
  const w = (t) => 0.5 + 4.1 * (1 - t ** 1.5);
  const grooved = (t, u) => fine && u * w(t) < 1 && t > 0.08 && t < 0.56;
  sweep(c, {
    // The two edges step in at different heights, so the taper narrows a voxel at a time.
    z0: B0, z1: 48, right: w, left: (t) => w(t) - 0.5,
    thick: (t, u) => (grooved(t, u) || t > 0.8 ? 2 : 4),
    paint: (p) => {
      if (grooved(p.t, p.u)) return rank >= 7 && p.z % 4 !== 3 ? { c: T.glow, g: true } : J(shade(T.dark, 0.88), p.x, p.y, p.z, 13, 0.03);
      if (p.ed < 1.1) return J(T.edge, p.x, p.y, p.z, 7, 0.02);
      const base = !fine && p.u * w(p.t) < 1 ? mix(T.blade, T.edge, 0.45) : T.blade;
      return J(shade(base, (p.side < 0 ? 0.88 : 1.05) * (p.y < 0 ? 0.94 : 1)), p.x, p.y, p.z, 9, 0.03);
    },
  });
  return c.done();
}

/** Orc: one slab of iron, a straight back, a deep belly and the point clipped off the spine. No guard at all. */
function orcDagger(K) {
  const T = K.THEMES.orc;
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2.1, T.wrap, T.wrapLo, null);
  K.ringAt(c, G0, 2.1, T.wrapHi, 1);
  K.ringAt(c, G1, 2.1, T.wrapHi, 2);
  K.rod(c, G0 - 2, G0 - 1, 1.5, (x, y, z) => J(T.dark, x, y, z, 301, 0.05));
  const z0 = G1 + 1;
  const z1 = 47;
  const clip = (t) => (t > 0.7 ? ((t - 0.7) / 0.3) ** 1.4 : 0);
  sweep(c, {
    z0, z1,
    bend: (t) => 4.5 * clip(t),
    left: (t) => 2.6 * (1 - clip(t)) + 0.2,
    right: (t) => (t < 0.05 ? 3 : 3.2 + 4.6 * Math.sin(Math.PI * t ** 0.85) ** 0.8) * (1 - clip(t) * 0.9) + 0.3,
    thick: 4,
    paint: (p) => {
      if (p.side > 0 && p.ed < 1.4) return J(T.edge, p.x, p.y, p.z, 302, 0.03);
      if (p.side < 0 && p.ed < 1) return J(T.dark, p.x, p.y, p.z, 303, 0.04);
      if (hash3(p.x, p.y, p.z, 304) < 0.05) return 0x7a4a2c;
      return J(shade(T.blade, 0.86 + vnoise(p.x * 0.4, p.y, p.z * 0.25, 305) * 0.3), p.x, p.y, p.z, 306, 0.03);
    },
  });
  // Notches hacked out of the edge.
  for (let z = z0 + 5; z < z1 - 8; z++) {
    const h = hash3(z, 3, 0, 307);
    if (h > 0.17) continue;
    let x = 14;
    while (x > 0 && !c.has(x, 0, z)) x--;
    for (let y = -3; y <= 2; y++) { c.clear(x, y, z); if (h < 0.07) c.clear(x - 1, y, z); }
  }
  return c.done();
}

/** Budge Dragon: the ridged tip of one horn in a collar of green scale, an ember-green vein winding up it. */
function budgeDagger(K) {
  const T = K.THEMES.budge;
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2, T.wrap, T.wrapLo, T.guard);
  K.ball(c, 0, 0, G0 - 2, 2.8, (x, y, z) => J(T.guardHi, x, y, z, 310, 0.04), false, 0.8);
  tube(c, curve((t) => [0, 0, G0 - 4 - t * 4], 4), (t) => lerp(1.4, 0.4, t), (t, d, x, y, z) => J(BUDGE.claw, x, y, z, 311, 0.03));
  K.rod(c, G1 + 1, B0, 3.6, (x, y, z) => scaleCol(BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, x + 4, y + 4, z, 2, 312));
  K.ringAt(c, G1 + 1, 3.6, T.guard, 3);
  // Two horn nubs sweep up off the collar, like the dragon's own.
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (3 + t * 5), 0, B0 - 1 + t * t * 6], 9), 1.7, 0.5, HORN, { ridges: 2, seed: 313 });
  const path = (t) => -5 * t ** 2;
  horn(c, curve((t) => [path(t), 0, B0 + t * 36], 38), 3.5, 0.5, HORN, { ridges: 7, seed: 314 });
  for (let z = B0 + 3; z <= B0 + 27; z++) {
    const t = (z - B0) / 36;
    const r = lerp(3.5, 0.5, t ** 0.9) - 0.5;
    const a = z * 0.5;
    const x = Math.floor(path(t) + Math.cos(a) * r);
    const y = Math.floor(Math.sin(a) * r);
    if (c.has(x, y, z)) c.set(x, y, z, T.glow, true);
  }
  return c.done();
}

/** Darksycle Dragon: a small sickle of scythe horn honed on the inside, runes down the flat, a gloom core at the guard. */
function duskDagger(K) {
  const c = K.ctx();
  scaleGrip(K, c, G0, G1, 2, [DARK.scaleLo, DARK.scale, DARK.scaleHi], DARK.trim);
  tube(c, curve((t) => [t * t * 4, 0, G0 - 1 - t * 6], 7), (t) => lerp(2.2, 0.5, t), (t, d, x, y, z) => J(t > 0.7 ? DARK.edge : DARK.bladeDark, x, y, z, 320, 0.03));
  // Wing points either side of the core.
  for (const d of [-1, 1]) tube(c, curve((t) => [d * (2 + t * 5.5), 0, G1 + 2.5 - t * t * 2.5], 7), (t) => lerp(1.8, 0.5, t), (t, dd, x, y, z) => J(t > 0.75 ? DARK.edge : DARK.trim, x, y, z, 321, 0.04));
  K.orb(c, 0, 0, G1 + 2.5, 3, DARK.glowHi, DARK.glow, 0x7a2ad8);
  pathBlade(c, {
    x0: -2, z0: B0 - 1, a0: -0.25, len: 44, turn: 1.55, side: 1, thick: 4,
    width: (f) => 1 + 5.4 * Math.sin(Math.PI * Math.min(1, f * 1.2 + 0.12)) ** 0.7 * (1 - f * 0.5),
    paint: (p) => {
      if (p.u > 0.76) return J(DARK.edge, p.x, p.y, p.z, 322, 0.02);
      if (p.u < 0.2) return J(DARK.bladeDark, p.x, p.y, p.z, 323, 0.03);
      if ((p.top || p.bot) && p.u > 0.3 && p.u < 0.46 && p.f > 0.08 && p.f < 0.82 && Math.floor(p.f * 26) % 3 !== 2) return { c: DARK.glow, g: true };
      return J(shade(DARK.blade, p.top ? 1.03 : 0.93), p.x, p.y, p.z, 324, 0.03);
    },
  });
  return c.done();
}

/** Snow Yeti: one long shard of glacier ice, blue at the heart, lesser shards at its root and a ruff of rime fur. */
function frostDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2, YETI.leather, YETI.leatherLo, YETI.trimLo);
  K.orb(c, 0, 0, G0 - 3, 2.7, YETI.glowHi, YETI.glow, YETI.iceDeep);
  for (const [x, ax, len, r] of [[-3.4, -0.55, 8, 2], [3.2, 0.7, 6, 1.7]]) crystal(c, [x, 0, B0 + 3], [ax, 0, 1], len, r, ICE, { seed: 331 });
  sweep(c, {
    z0: B0 - 1, z1: 50,
    right: prof([0, 2.4], [0.22, 4.6], [0.4, 3.8], [1, 0.3]),
    left: prof([0, 2.2], [0.12, 3.6], [0.5, 3.2], [0.62, 2.2], [1, 0.3]),
    thick: (t) => Math.round(lerp(6, 2, t)),
    paint: (p) => {
      if (p.u < 0.2 && p.t > 0.04 && p.t < 0.72) return { c: p.t < 0.3 ? YETI.glowHi : YETI.glow, g: true };
      if (p.ed < 1) return J(YETI.furWhite, p.x, p.y, p.z, 332, 0.02);
      const facet = p.side > 0 ? (p.u > 0.55 ? YETI.iceHi : YETI.ice) : p.u > 0.5 ? YETI.ice : YETI.iceDeep;
      return J(shade(facet, p.top ? 1.04 : 0.95), p.x, p.y, p.z, 333, 0.025);
    },
  });
  furRing(c, G1 + 1, 2.2, 4.5, [YETI.furLo, YETI.fur, YETI.furHi, YETI.furWhite], 334, 1, 0.4);
  return c.done();
}

/** Volcanum: a leaf of knapped cinder scale, every flake a scallop in the edge, lava in a crack down the middle. */
function cinderDagger(K) {
  const c = K.ctx();
  scaleGrip(K, c, G0, G1, 2.1, [VOLC.scaleLo, VOLC.scale, VOLC.scaleHi], VOLC.trim);
  K.orb(c, 0, 0, G0 - 3, 2.8, VOLC.glowHi, VOLC.glow, 0xc83a0a);
  K.rod(c, G1 + 1, G1 + 3, 3, (x, y, z) => J(VOLC.scaleHi, x, y, z, 340, 0.05));
  K.rod(c, G1 + 2, G1 + 2, 3.3, VOLC.glow, true);
  const z0 = B0;
  const z1 = 49;
  const flake = (t, s) => (hash3(Math.round(t * (z1 - z0)) >> 1, s, 0, 341) - 0.5) * 1.6;
  const leaf = (t) => 0.5 + 6 * Math.sin(Math.PI * t ** 0.6) ** 0.85;
  sweep(c, {
    z0, z1,
    right: (t) => leaf(t) + (t < 0.92 ? flake(t, 1) : 0),
    left: (t) => leaf(t) * 0.92 + (t < 0.92 ? flake(t, 2) : 0),
    thick: 4,
    paint: (p) => {
      const dx = p.x + 0.5 - p.xc;
      if (p.t > 0.05 && p.t < 0.84 && Math.abs(dx - 1.1 * Math.sin(p.z * 0.45)) < 0.75) return { c: hash3(p.x, p.y, p.z, 342) < 0.3 ? VOLC.glowHi : VOLC.glow, g: true };
      if (p.ed < 1.2) return J(0x6a6a7a, p.x, p.y, p.z, 343, 0.03);
      const facet = hash3((p.x + (p.z >> 2)) >> 1, 0, p.z >> 2, 344);
      return J(facet < 0.3 ? VOLC.scaleHi : facet < 0.75 ? VOLC.blade : VOLC.scale, p.x, p.y, p.z, 345, 0.03);
    },
  });
  return c.done();
}

/** Varkarn: a short thick tusk through a collar of lapped chitin plate edged in gold, vein crystal in the pommel. */
function tuskDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2.1, VARK.hide, VARK.hideLo, VARK.gold);
  crystal(c, [0, 0, G0 - 4], [0, 0, 1], 5.5, 2.4, { core: 0xfff6d8, mid: VARK.crystalHi, skin: VARK.crystal }, { seed: 350 });
  horn(c, curve((t) => [-10 * t ** 1.7, 0, B0 + 1 + t * 34], 38), 4, 0.6, TUSK, { ridges: 6, seed: 351 });
  K.rod(c, G1 + 1, G1 + 2, 4.7, (x, y, z) => J(hash3(x >> 1, y >> 1, 0, 352) < 0.3 ? VARK.plateMid : VARK.plate, x, y, z, 353, 0.04));
  K.ringAt(c, G1 + 1, 4.7, VARK.gold, 3);
  K.rod(c, G1 + 3, B0 + 1, 3.9, (x, y, z) => J(x + y > 1 ? VARK.plateHi : VARK.plateMid, x, y, z, 354, 0.04));
  K.ringAt(c, G1 + 3, 3.9, VARK.goldHi, 4);
  // A ruby eye in each flat of the collar.
  for (const y of [3, -4]) for (const x of [-1, 0]) for (const z of [G1 + 4, G1 + 5]) c.set(x, y, z, z === G1 + 5 ? VARK.eyeHi : VARK.eye, true);
  furRing(c, G1, 2.4, 3.6, [VARK.furLo, VARK.fur, VARK.furHi, VARK.furHi], 355, 0.8, 0.4);
  return c.done();
}

/** Morrowgaunt: one tine of antler, a brow tine forking off it to catch a blade, grave-fire in a crack down the beam. */
function tineDagger(K) {
  const c = K.ctx();
  const bronze = (x, y, z) => J(hash3(x, y, z, 360) < 0.22 ? MORROW.verdigris : z % 2 ? MORROW.bronze : MORROW.bronzeHi, x, y, z, 361, 0.04);
  spiralGrip(K, c, G0, G1, 2, MORROW.hide, MORROW.hideHi, MORROW.bronze);
  K.ball(c, 0, 0, G0 - 2, 2.8, bronze, false, 0.8);
  K.ball(c, 0, 0, G0 - 4.6, 1.3, MORROW.fire, true);
  K.rod(c, G1 + 1, B0 - 1, 3, bronze);
  K.ringAt(c, B0, 3.2, MORROW.boneLo, 5);
  const beam = (t) => 1.5 * Math.sin(Math.PI * t) - 4.5 * t ** 2;
  horn(c, curve((t) => [beam(t), 0, B0 + t * 37], 40), 3, 0.5, ANTLER, { ridges: 5, seed: 362 });
  horn(c, curve((t) => [1.5 + t * 8.5, 0, B0 + 3 + t * 4 + t * t * 9], 17), 2.1, 0.45, ANTLER, { ridges: 3, seed: 363 });
  // Moss where the antler meets the bronze.
  c.each((x, y, z, col, g) => {
    if (!g && z >= B0 && z <= B0 + 9 && hash3(x, y, z, 364) < 0.2 - (z - B0) * 0.018) c.set(x, y, z, hash3(x, y, z, 365) < 0.4 ? MORROW.mossHi : MORROW.moss);
  });
  seam(c, (z) => beam((z - B0) / 37) + Math.sin(z * 0.7) * 0.7, B0 + 5, B0 + 29, MORROW.fire, 7);
  return c.done();
}

/** Bellwarden: the last two joints of a walking leg, coral red to a bone-white point, a bell for a pommel. */
function legDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2, BELL.rope, BELL.ropeLo, BELL.verdi);
  // The bell, mouth away from the hand, sea-green light inside it.
  for (let k = 0; k <= 6; k++) K.rod(c, G0 - 1 - k, G0 - 1 - k, 1.5 + k * 0.36, (x, y, z) => J(k === 6 ? BELL.bronzeHi : k % 3 === 1 ? BELL.verdiLo : BELL.verdi, x, y, z, 370, 0.04));
  K.ball(c, 0, 0, G0 - 8.4, 1.3, BELL.glow, true);
  K.rod(c, G1 + 1, B0, 3.3, (x, y, z) => (hash3(x, y, z, 371) < 0.2 ? BELL.barnacle : J(z === G1 + 1 || z === B0 ? BELL.verdiHi : BELL.verdi, x, y, z, 372, 0.04)));
  const shell = (x, y, z) => {
    const h = hash3(x >> 1, y >> 1, z >> 1, 373);
    return J(h < 0.12 ? BELL.coralLo : y > 0 ? BELL.coralMid : BELL.coral, x, y, z, 374, 0.04);
  };
  tube(c, curve((t) => [0.5 * t, 0, B0 + 1 + t * 15], 17), (t) => 2.3 + 1.7 * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.8, (t, d, x, y, z) => shell(x, y, z));
  tube(c, curve((t) => [1 + 7 * t ** 1.5, 0, B0 + 18 + t * 21], 24), (t) => lerp(2.9, 0.45, t ** 0.8), (t, d, x, y, z) => (t > 0.62 ? J(BELL.boneHi, x, y, z, 375, 0.02) : t > 0.5 ? J(BELL.bone, x, y, z, 376, 0.03) : shell(x, y, z)));
  K.ball(c, 0.8, 0, B0 + 17.5, 2.7, (x, y, z) => J(BELL.bone, x, y, z, 377, 0.03));
  // Bone spurs along the inside of the last joint.
  for (const t of [0.14, 0.3, 0.45]) {
    const x = 1 + 7 * t ** 1.5 + lerp(2.9, 0.45, t ** 0.8) - 0.5;
    tube(c, curve((s) => [x + s * 3, 0, B0 + 18 + t * 21 + s * 1.5], 4), (s) => lerp(1.1, 0.4, s), (s, d, xx, y, z) => J(BELL.boneHi, xx, y, z, 378, 0.02));
  }
  return c.done();
}

/** Velthra: one blackthorn, needle-straight and red at the root, growing out of a crimson bloom with sap at its heart. */
function thornDagger(K) {
  const c = K.ctx();
  K.rod(c, G0, G1, 2, (x, y, z) => {
    const briar = (((Math.floor(z * 0.6 + Math.atan2(y + 0.5, x + 0.5)) % 4) + 4) % 4) === 0;
    return J(briar ? VEL.leaf : hash3(x, y, z >> 1, 380) < 0.4 ? VEL.barkLo : VEL.bark, x, y, z, 381, 0.05);
  });
  K.ball(c, 0, 0, G0 - 2.5, 2.7, (x, y, z, d) => J(d > 0.7 ? VEL.petal : VEL.petalLo, x, y, z, 382, 0.04));
  K.ball(c, 0, 0, G0 - 5.2, 1.1, VEL.sap, true);
  // Sepals under the bloom.
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2;
    tube(c, curve((t) => [Math.cos(ang) * (2 + t * 4), Math.sin(ang) * (2 + t * 4), G1 + 1 - t * 1.5], 5), (t) => lerp(1.1, 0.45, t), (t, d, x, y, z) => J(t > 0.6 ? VEL.leafHi : VEL.leaf, x, y, z, 383, 0.04));
  }
  // The bloom: five petals round three, pale at the lip.
  const petal = (x, y, z, d) => J(d > 0.78 ? VEL.petalLip : d > 0.5 ? VEL.petalHi : VEL.petal, x, y, z, 384, 0.04);
  for (let a = 0; a < 5; a++) {
    const ang = (a / 5) * Math.PI * 2 + 0.3;
    K.ball(c, Math.cos(ang) * 3.7, Math.sin(ang) * 3.7, G1 + 2.6, 2.8, petal, false, 0.7);
  }
  for (let a = 0; a < 3; a++) {
    const ang = (a / 3) * Math.PI * 2 + 1.1;
    K.ball(c, Math.cos(ang) * 1.9, Math.sin(ang) * 1.9, G1 + 4.3, 2.2, (x, y, z, d) => J(d > 0.7 ? VEL.petalHi : VEL.petalLo, x, y, z, 385, 0.04), false, 0.8);
  }
  K.rod(c, G1 + 5, G1 + 6, 2.2, VEL.sap, true);
  tube(c, curve((t) => [0, 0, G1 + 5 + t * 45], 46), (t) => lerp(2.4, 0.5, t ** 0.85), (t, d, x, y, z) => {
    if (t < 0.13) return J(VEL.rose, x, y, z, 386, 0.03);
    if (t < 0.2) return J(VEL.roseLo, x, y, z, 387, 0.03);
    if (t > 0.92) return J(VEL.roseHi, x, y, z, 388, 0.02);
    return J(x + y >= 0 ? VEL.thornHi : VEL.thorn, x, y, z, 389, 0.03);
  });
  // Two prickles hooking back off the root.
  for (const [d, z] of [[1, G1 + 12], [-1, G1 + 16]]) {
    tube(c, curve((t) => [d * (1 + t * 4.2), 0, z + t * 1.5 - t * t * 3.5], 6), (t) => lerp(1.3, 0.35, t), (t, dd, x, y, zz) => J(t > 0.6 ? VEL.roseHi : VEL.thornHi, x, y, zz, 390, 0.03));
  }
  return c.done();
}

/** Skyrend: a flight feather hardened to a blade, barred slate and white, talon gold on the trailing edge. */
function quillDagger(K) {
  const c = K.ctx();
  // The bare quill for a grip, verdigris at its root, tempest hide bound round the middle.
  K.rod(c, G0, G1, 1.9, (x, y, z) => {
    if (z >= G0 + 3 && z <= G1 - 2) return J(Math.floor(z * 0.5 + Math.atan2(y + 0.5, x + 0.5) * 1.3) & 1 ? SKY.fur : SKY.furLo, x, y, z, 400, 0.05);
    return J(z < G0 + 2 ? SKY.verdigris : SKY.copper, x, y, z, 401, 0.04);
  });
  K.ringAt(c, G0 + 2, 1.9, SKY.copperHi, 1);
  K.ringAt(c, G1 - 1, 1.9, SKY.copperHi, 2);
  eyeGem(c, [0, 0, G0 - 3], 2.8, SKY.eye, SKY.pad, SKY.copper);
  const z0 = G1 + 1;
  const z1 = 50;
  const bend = (t) => -3.5 * t ** 2;
  const splits = [z0 + 17, z0 + 28];
  sweep(c, {
    z0, z1, bend,
    right: prof([0, 0.9], [0.1, 1.2], [0.22, 5.4], [0.5, 7], [0.8, 5.4], [0.94, 2.6], [1, 0.4]),
    left: prof([0, 0.9], [0.1, 1.1], [0.22, 2.2], [0.6, 2.8], [0.9, 1.6], [1, 0.3]),
    thick: (t, u) => (u < 0.22 ? 4 : 2),
    paint: (p) => {
      const dx = Math.abs(p.x + 0.5 - p.xc);
      if (dx < 1) return J(p.t < 0.2 ? SKY.copper : mix(SKY.copper, SKY.gold, Math.min(1, (p.t - 0.2) * 2)), p.x, p.y, p.z, 402, 0.03);
      // Barbs run out from the shaft and up toward the point; the vane has split along two of them.
      const k = p.z - Math.round(dx * 0.9);
      if (p.side > 0 && p.u > 0.34 && splits.includes(k)) return null;
      if (p.side > 0 && p.ed < 1.2) return J(SKY.goldHi, p.x, p.y, p.z, 403, 0.02);
      const bar = (((k % 10) + 10) % 10) < 3;
      return J(bar ? SKY.white : k & 1 ? SKY.slate : SKY.slateMid, p.x, p.y, p.z, 404, 0.03);
    },
  });
  seam(c, (z) => bend((z - z0) / (z1 - z0)), z0 + 8, z1 - 8, SKY.bolt, 3);
  furRing(c, G1 + 1, 1.8, 3, [SKY.cloud, SKY.cloudHi, SKY.white, SKY.whiteHi], 405, 0.7, 0.3);
  return c.done();
}

/** Quagmaw: one great yellowed gator tooth rooted in a gum of moss-slick hide, lesser teeth beside it, marsh gas in the root. */
function fangDagger(K) {
  const c = K.ctx();
  spiralGrip(K, c, G0, G1, 2.1, QUAG.peatMid, QUAG.reed, null);
  K.ball(c, 0, 0, G0 - 2, 2.8, (x, y, z) => J(hash3(x, y, z, 410) < 0.3 ? QUAG.peatHi : QUAG.peat, x, y, z, 411, 0.05), false, 0.85);
  K.ringAt(c, G0, 2.2, QUAG.reedHi, 1);
  const tooth = (t, d, x, y, z) => {
    if (t > 0.86) return J(QUAG.toothHi, x, y, z, 412, 0.02);
    const stain = hash3(x, y, 0, 413) < 0.22;
    return J(t < 0.12 ? QUAG.toothLo : stain ? shade(QUAG.tooth, 0.86) : QUAG.tooth, x, y, z, 414, 0.03);
  };
  tube(c, curve((t) => [-3 * t ** 2, 0, G1 + 5 + t * 37], 39), (t) => lerp(4.3, 0.5, t ** 0.75), tooth);
  for (const d of [-1, 1]) tube(c, curve((t) => [d * (4 + t * 2.4), 0, G1 + 4 + t * (d > 0 ? 9 : 7)], 9), (t) => lerp(1.7, 0.4, t), tooth);
  K.ball(c, 0, 0, G1 + 3.5, 5.2, (x, y, z) => scaleCol(QUAG.hideLo, QUAG.hide, QUAG.slick, x + 8, y + 8, z, 3, 415), false, 0.6);
  K.ringAt(c, G1 + 1, 2.7, QUAG.reedHi, 2);
  for (const s of [-1, 1]) K.ball(c, 0, s * 3.9, G1 + 3.5, 1.9, (x, y, z, d) => (d < 0.5 ? QUAG.wispHi : QUAG.wisp), true);
  return c.done();
}

/** Grimthresh: one blade of a pair of sheep shears, a rusted triangle honed pale, a coal in a wicker knot for a pommel. */
function shearDagger(K) {
  const c = K.ctx();
  K.wrapRod(c, K.THEMES.grim, G0, G1, 2, GRIM.twine, GRIM.twineLo);
  const cz = G0 - 3.5;
  K.orb(c, 0, 0, cz, 2.4, GRIM.flameCore, GRIM.flameHi, GRIM.ember);
  K.ball(c, 0, 0, cz, 3.5, (x, y, z, d) => (d > 0.7 && ((x + z + 40) % 3 === 0 || (x - z + 40) % 3 === 0 || (y + z + 40) % 3 === 0) ? J(GRIM.wicker, x, y, z, 420, 0.06) : null));
  const z0 = G1 + 2;
  const z1 = 49;
  sweep(c, {
    z0, z1,
    left: (t) => (t > 0.9 ? 0.3 + 1.9 * (1 - (t - 0.9) / 0.1) : 2.2),
    right: (t) => (t < 0.05 ? 2.6 : 0.4 + 9.2 * (1 - t) ** 1.15),
    thick: 4,
    paint: (p) => {
      if (p.side > 0 && p.ed < 1.9) return J(p.ed < 1 ? GRIM.edge : GRIM.ironHi, p.x, p.y, p.z, 421, 0.02);
      if (p.side < 0 && p.ed < 1) return J(GRIM.ironLo, p.x, p.y, p.z, 422, 0.04);
      const n = vnoise(p.x * 0.32, p.y * 0.5, p.z * 0.3, 423);
      return J(n > 0.62 ? GRIM.rustHi : n > 0.52 ? GRIM.rust : n < 0.3 ? GRIM.ironMid : GRIM.iron, p.x, p.y, p.z, 424, 0.04);
    },
  });
  // The pivot the other blade swung on.
  for (let x = 1; x <= 4; x++) for (let z = z0 + 5; z <= z0 + 8; z++) {
    const d = Math.hypot(x - 2.5, z - z0 - 6.5);
    if (d > 1.9) continue;
    for (const y of [2, -3]) c.set(x, y, z, d < 0.9 ? GRIM.ironLo : GRIM.ironHi);
  }
  furRing(c, G1 + 1, 2.2, 3.5, [GRIM.strawLo, GRIM.straw, GRIM.strawHi, GRIM.strawPale], 425, 0.7, 0.3);
  K.ringAt(c, G1 + 1, 2.2, GRIM.twineHi, 3);
  return c.done();
}

/** Grandiose: a kris of nacre, the blade a ripple running out to the point, coral claws for a guard and a pearl below. */
function krisDagger(K) {
  const c = K.ctx();
  scaleGrip(K, c, G0, G1, 2, [TIDE.scaleLo, TIDE.scale, TIDE.scaleHi], TIDE.silver);
  K.ball(c, 0, 0, G0 - 1.5, 2.5, (x, y, z) => J(TIDE.silver, x, y, z, 430, 0.04), false, 0.6);
  K.orb(c, 0, 0, G0 - 4, 2.4, 0xffffff, TIDE.pearl, TIDE.glowHi);
  const z0 = G1 + 3;
  const z1 = 50;
  const w = (t) => 0.5 + 3.9 * (1 - t ** 1.5);
  sweep(c, {
    z0, z1,
    bend: (t) => 2.4 * Math.sin(t * Math.PI * 4.5) * (1 - t * 0.7),
    right: (t) => w(t) + (t < 0.12 ? 3 * (1 - t / 0.12) : 0),
    left: w,
    thick: 4,
    paint: (p) => {
      const dx = Math.abs(p.x + 0.5 - p.xc);
      if (p.ed < 1.1) return J(TIDE.silverHi, p.x, p.y, p.z, 431, 0.02);
      if (dx < 0.9 && p.t > 0.1 && p.t < 0.8) return { c: p.z % 4 === 0 ? TIDE.glowHi : TIDE.glow, g: true };
      return J([TIDE.nacre, TIDE.nacreHi, TIDE.nacreLo][((p.z >> 1) + (p.side > 0 ? 1 : 0)) % 3], p.x, p.y, p.z, 432, 0.02);
    },
  });
  // The guard: a long claw and a short one, as a kris has.
  K.rod(c, G1 + 1, G1 + 3, 2.8, (x, y, z) => J(TIDE.coral, x, y, z, 433, 0.04));
  horn(c, curve((t) => [2 + t * 8, 0, G1 + 2 + t * t * 7], 12), 1.9, 0.45, CORAL, { ridges: 3, seed: 434 });
  horn(c, curve((t) => [-2 - t * 4.5, 0, G1 + 2 + t * t * 3.5], 7), 1.7, 0.45, CORAL, { ridges: 2, seed: 435 });
  return c.done();
}

/** Bengal Tiger: two claws bound side by side into one forked blade, striped hide and a tuft of white fur. */
function clawsDagger(K) {
  const c = K.ctx();
  const stripe = (x, y, z) => J((((z + Math.round(Math.atan2(y + 0.5, x + 0.5) * 1.5)) % 4) + 4) % 4 < 2 ? TIGER.orange : TIGER.black, x, y, z, 440, 0.04);
  K.rod(c, G0, G1, 2.1, stripe);
  K.ball(c, 0, 0, G0 - 2, 2.7, (x, y, z) => J(TIGER.black, x, y, z, 441, 0.05), false, 0.8);
  K.ringAt(c, G0, 2.2, TIGER.blackHi, 1);
  const claw = (t, d, x, y, z) => {
    if (t > 0.86) return J(0xffffff, x, y, z, 442, 0.02);
    if (t < 0.1) return J(TIGER.clawLo, x, y, z, 443, 0.04);
    return J(Math.floor(t * 14) % 4 === 0 ? shade(TIGER.claw, 0.9) : TIGER.claw, x, y, z, 444, 0.03);
  };
  for (const [x0, len, hook] of [[-2.7, 36, 8], [2.7, 29, 9]]) tube(c, curve((t) => [x0 + hook * t ** 2, 0, G1 + 4 + t * len], len + 4), (t) => lerp(2.7, 0.7, t ** 0.8), claw, false, 0.7);
  K.ball(c, 0, 0, G1 + 3.5, 5.2, stripe, false, 0.62, 0.62);
  furRing(c, G1 + 1, 2.6, 4, TIGER.fur, 445, 0.9, 0.5);
  return c.done();
}

/** Battle Raptor: the killing claw, ground bright along the inside of the hook, with a bone ring for a finger. */
function killingClaw(K) {
  const c = K.ctx();
  K.rod(c, G0, G1, 2.1, (x, y, z) => {
    const h = hash3(x >> 1, y >> 1, z >> 1, 450);
    return J(h < 0.36 ? RAPTOR.olive : h < 0.7 ? RAPTOR.oliveLo : RAPTOR.tan, x, y, z, 451, 0.03);
  });
  K.ringAt(c, G0, 2.1, RAPTOR.scuteHi, 1);
  K.ringAt(c, G1, 2.1, RAPTOR.scuteHi, 2);
  for (let a = 0; a < 40; a++) {
    const ang = (a / 40) * Math.PI * 2;
    K.ball(c, Math.cos(ang) * 3.7, 0, G0 - 5.4 + Math.sin(ang) * 3.7, 1.3, (x, y, z) => J(RAPTOR.claw, x, y, z, 452, 0.03));
  }
  const R = 25;
  const zc = G1 + 4;
  tube(c, curve((t) => [R * (1 - Math.cos(t * 1.45)) - 0.5, 0, zc + R * Math.sin(t * 1.45)], 40), (t) => lerp(3.8, 0.45, t ** 0.85), (t, d, x, y, z) => {
    if (t > 0.9) return J(RAPTOR.clawHi, x, y, z, 453, 0.02);
    if (t < 0.12) return J(RAPTOR.clawLo, x, y, z, 454, 0.04);
    const inner = Math.hypot(x + 0.5 - (R - 0.5), z + 0.5 - zc) < R - lerp(3.8, 0.45, t ** 0.85) * 0.3;
    return J(inner ? RAPTOR.clawHi : Math.floor(t * 16) % 4 === 0 ? shade(RAPTOR.claw, 0.88) : RAPTOR.claw, x, y, z, 455, 0.03);
  }, false, 0.6);
  K.rod(c, G1 + 1, G1 + 3, 3.1, (x, y, z) => J((x + z) & 1 ? RAPTOR.scute : RAPTOR.scuteHi, x, y, z, 456, 0.04));
  for (const y of [3, -4]) for (const x of [-1, 0]) c.set(x, y, G1 + 2, RAPTOR.eye, true);
  return c.done();
}

/** Pirate: a straight, narrow dirk under a small ribbed shell of gold, a red tassel knotted to the pommel. */
function dirkDagger(K) {
  const c = K.ctx();
  K.wrapRod(c, PIRATE, G0, G1, 1.9);
  K.ringAt(c, G0, 1.9, PIRATE.guard, 1);
  K.ringAt(c, G1, 1.9, PIRATE.guard, 2);
  K.ball(c, 0, 0, G0 - 2.5, 2.6, (x, y, z, d) => J(d > 0.7 ? PIRATE.guardHi : PIRATE.guard, x, y, z, 460, 0.04));
  for (let k = 0; k < 7; k++) {
    const x = 2 + Math.round(k * 0.5);
    c.set(x, 0, G0 - 3 - k, k % 3 === 2 ? PIRATE.redHi : PIRATE.red);
    if (k > 3) c.set(x + 1, 0, G0 - 3 - k, PIRATE.red);
  }
  // The shell, cupped over the hand.
  for (let y = -5; y < 5; y++)
    for (let x = -4; x < 8; x++) {
      const r = Math.hypot((x + 0.5 - 1.5) / 6, (y + 0.5) / 4.6);
      if (r > 1) continue;
      const rib = Math.floor((Math.atan2(y + 0.5, x - 1) + Math.PI) * 2.6) % 2 === 0;
      const z = G1 + 3 - Math.round(2.2 * r ** 1.6);
      for (let k = 0; k < 2; k++) c.set(x, y, z - k, J(r > 0.84 ? PIRATE.guardHi : rib ? PIRATE.guard : shade(PIRATE.guard, 0.8), x, y, z, 461, 0.04));
    }
  // A knuckle bow from the shell to the pommel, as on the crew's cutlasses.
  tube(c, curve((t) => [3 + 3.8 * Math.sin(Math.PI * t) ** 0.8, 0, lerp(G1 + 2, G0 - 2, t)], 22), 0.95, (t, d, x, y, z) => J(Math.floor(t * 22) % 5 === 0 ? PIRATE.guardHi : PIRATE.guard, x, y, z, 462, 0.04));
  K.blade(c, PIRATE, { z0: G1 + 4, z1: 51, w0: 6, tip: 0.6, fuller: 'groove', fz: [0.05, 0.6] });
  return c.done();
}

/** Cursed Pirate: a cutlass snapped off short and jammed into the end of a bone, green fire along the break. */
function shivDagger(K) {
  const c = K.ctx();
  const bone = (x, y, z) => J(hash3(x, y, z >> 2, 470) < 0.2 ? CURSED.boneLo : CURSED.bone, x, y, z, 471, 0.04);
  K.rod(c, G0, G1, 1.9, bone);
  for (const d of [-1, 1]) K.ball(c, d * 2, 0, G0 - 1.5, 2.6, bone);
  K.ball(c, 0, 0, G1 + 1.5, 3.3, bone, false, 0.8);
  K.ringAt(c, G1 - 2, 1.9, CURSED.gold, 1);
  const z0 = G1 + 3;
  // The break runs up toward the edge and leaves a point there.
  const snap = (x) => 36 + (x + 5) * 0.9 + (hash3(x, 0, 0, 472) - 0.5) * 3;
  sweep(c, {
    z0, z1: 48,
    bend: (t) => -2.5 * t * t,
    right: () => 4.8,
    left: () => 3.6,
    thick: 4,
    paint: (p) => {
      const top = snap(p.x);
      if (p.z > top) return null;
      if (p.z > top - 1.3) return { c: CURSED.glow, g: true };
      if (p.side > 0 && p.ed < 1.2) return J(CURSED.edge, p.x, p.y, p.z, 473, 0.03);
      const dx = p.x + 0.5 - p.xc;
      if (Math.abs(dx + 1.2) < 0.8 && p.z % 3 !== 0 && p.z < top - 5) return { c: shade(CURSED.glow, 0.8), g: true };
      const n = vnoise(p.x * 0.4, p.y, p.z * 0.3, 474);
      if (p.side > 0 && n > 0.6) return J(CURSED.blood, p.x, p.y, p.z, 475, 0.05);
      return J(n < 0.34 ? CURSED.rustLo : CURSED.rust, p.x, p.y, p.z, 476, 0.05);
    },
  });
  return c.done();
}

/** Sand Spine Worm: one slim horn-tusk in an iron-grey socket, on a grip ringed like the worm, its maw for a pommel. */
function spineDagger(K) {
  const c = K.ctx();
  for (let z = G0; z <= G1; z++) {
    const k = (z - G0) % 4;
    K.rod(c, z, z, 1.9 + [0.15, 0.75, 0.75, 0.15][k], (x, y, zz) => J(k === 0 ? WORM.brown : hash3(x >> 1, y >> 1, zz, 480) < 0.3 ? WORM.tanHi : WORM.tan, x, y, zz, 481, 0.04));
  }
  K.ball(c, 0, 0, G0 - 2.5, 3.1, (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 482) < 0.3 ? WORM.brown : WORM.tan, x, y, z, 483, 0.04));
  K.rod(c, G0 - 6, G0 - 5, 1.7, WORM.throat);
  for (let a = 0; a < 6; a++) c.set(Math.round(Math.cos(a * 1.047) * 2.1 - 0.5), Math.round(Math.sin(a * 1.047) * 2.1 - 0.5), G0 - 6, WORM.fang);
  tube(c, curve((t) => [2.6 * Math.sin(Math.PI * t) - 5 * t * t, 0, G1 + 5 + t * 38], 40), (t) => lerp(3, 0.55, t ** 0.9), (t, d, x, y, z) => J(t > 0.9 ? WORM.pale : Math.floor(t * 11) & 1 ? WORM.brown : d > 0.75 ? WORM.tanHi : WORM.tan, x, y, z, 484, 0.03));
  K.rod(c, G1 + 1, G1 + 4, 3.3, (x, y, z) => J(z === G1 + 4 ? WORM.socketHi : WORM.socket, x, y, z, 485, 0.05));
  return c.done();
}

/** Desert Scorpion: the sting itself, a curved barb growing out of the swollen gland, on three segments of the tail. */
function stingDagger(K) {
  const c = K.ctx();
  for (let z = G0; z <= G1; z++) {
    const k = (z - G0) % 5;
    K.rod(c, z, z, 1.8 + [0.1, 0.6, 0.85, 0.6, 0.1][k], (x, y, zz) => J(k === 0 ? SCORP.seam : y > 0 ? SCORP.chitinHi : SCORP.chitin, x, y, zz, 490, 0.04));
  }
  K.ball(c, 0, 0, G0 - 2, 2.6, (x, y, z) => J(SCORP.seam, x, y, z, 491, 0.05));
  const barb = (t) => [12 * t ** 1.8, 0, G1 + 10 + 30 * t - 6 * t * t];
  tube(c, curve(barb, 36), (t) => lerp(2.9, 0.6, t ** 0.85), (t, d, x, y, z) => J(t > 0.72 ? SCORP.barbTip : t > 0.4 ? SCORP.barb : SCORP.seam, x, y, z, 492, 0.03));
  K.ball(c, 0, 0, G1 + 6.5, 4.8, (x, y, z, d) => J(d > 0.8 && y > 0 ? SCORP.chitinHi : z > G1 + 8 ? SCORP.gland : SCORP.chitin, x, y, z, 493, 0.04), false, 1.25, 0.85);
  K.ringAt(c, G1 + 1, 2.4, SCORP.seam, 3);
  // A bead of venom at the point.
  const [tx, , tz] = barb(0.985);
  K.ball(c, tx, 0, tz, 1.2, SCORP.venom, true);
  return c.done();
}

/** Demon Knight: a jagged spike of black plate, barbed down one edge, a red crack along the flat, two horns for a guard. */
function hellDagger(K) {
  const c = K.ctx();
  const plate = (x, y, z) => J(DEMON.plate[Math.floor(hash3(x >> 1, y, z >> 1, 500) * 5)], x, y, z, 501, 0.03);
  K.wrapRod(c, K.THEMES.iron, G0, G1, 2, DEMON.leather, DEMON.leatherLo);
  K.ringAt(c, G0, 2, DEMON.steelHi, 1);
  K.ringAt(c, G1, 2, DEMON.steelHi, 2);
  K.ball(c, 0, 0, G0 - 2, 2.7, plate);
  tube(c, curve((t) => [0, 0, G0 - 3 - t * 5], 5), (t) => lerp(1.6, 0.4, t), (t, d, x, y, z) => (t > 0.7 ? DEMON.spikeTip : plate(x, y, z)));
  for (const y of [2, -3]) for (const x of [-1, 0]) c.set(x, y, G0 - 2, DEMON.glow, true);
  K.rod(c, G1 + 1, G1 + 3, 3, plate);
  const SPIKE = { root: DEMON.plate[1], body: DEMON.plateHi, tip: DEMON.spikeTip };
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (2.5 + t * 6), 0, G1 + 2 + t * t * 6], 10), 2, 0.5, SPIKE, { ridges: 2, seed: 502 });
  sweep(c, {
    z0: G1 + 4, z1: 50,
    right: (t) => 0.5 + 4.4 * (1 - t) ** 0.85,
    left: (t) => 0.4 + 3 * (1 - t) ** 0.9,
    thick: 4,
    paint: (p) => {
      const dx = p.x + 0.5 - p.xc;
      if (p.t > 0.04 && p.t < 0.86 && Math.abs(dx - 0.9 * Math.sin(p.z * 0.55)) < 0.7) return { c: hash3(p.x, p.y, p.z, 503) < 0.35 ? DEMON.glowMid : DEMON.glow, g: true };
      if (p.ed < 1) return J(DEMON.edge, p.x, p.y, p.z, 504, 0.03);
      return plate(p.x, p.y, p.z);
    },
  });
  // Barbs raked back toward the hand.
  for (const t of [0.16, 0.36, 0.56]) {
    const ex = 4.4 * (1 - t) ** 0.85;
    const ez = G1 + 4 + t * 38;
    tube(c, curve((s) => [ex + s * 4.6, 0, ez + 1 - s * s * 4.5], 7), (s) => lerp(1.7, 0.6, s), (s, d, x, y, z) => (s > 0.6 ? J(DEMON.spikeTip, x, y, z, 505, 0.03) : plate(x, y, z)), false, 0.8);
  }
  return c.done();
}

/** Keep Warden: one straight blade, half black iron edged in ember and half white steel marked in blue, on a turned guard. */
function wardenDagger(K) {
  const c = K.ctx();
  const gold = (x, y, z) => J(WARDEN.gold, x, y, z, 510, 0.04);
  K.wrapRod(c, K.THEMES.iron, G0, G1, 1.9, WARDEN.wrap, WARDEN.wrapLo);
  K.ringAt(c, G0, 1.9, WARDEN.goldHi, 1);
  K.ringAt(c, G1, 1.9, WARDEN.goldHi, 2);
  K.ball(c, 0, 0, G0 - 2.5, 2.9, (x, y, z) => (x === 0 || x === -1 ? gold(x, y, z) : J(x < 0 ? WARDEN.night : WARDEN.day, x, y, z, 511, 0.03)));
  // One quillon turns to the point and the other to the pommel.
  K.rod(c, G1 + 1, G1 + 3, 2.8, gold);
  for (const d of [-1, 1]) {
    tube(c, curve((t) => [d * (2 + t * 6.5), 0, G1 + 2 - d * t * t * 6], 10), (t) => lerp(1.8, 1, t), (t, dd, x, y, z) => gold(x, y, z));
    K.ball(c, d * 8.5 - 0.5, 0, G1 + 2 - d * 6, 1.8, (x, y, z) => J(d < 0 ? WARDEN.nightHi : WARDEN.day, x, y, z, 512, 0.03));
  }
  const w = (t) => (t < 0.6 ? 3.6 : 0.4 + 3.2 * (1 - (t - 0.6) / 0.4) ** 0.9);
  const z0 = G1 + 4;
  sweep(c, {
    z0, z1: 50, right: w, left: w, thick: 4,
    paint: (p) => {
      const night = p.x + 0.5 < p.xc;
      if (p.ed < 1.1) return night ? { c: WARDEN.ember, g: true } : J(WARDEN.rune, p.x, p.y, p.z, 513, 0.02);
      return J(shade(night ? WARDEN.night : WARDEN.day, p.top ? 1.04 : 0.94), p.x, p.y, p.z, 514, 0.03);
    },
  });
  // A cross on the white half and an ember on the black, on both flats.
  for (const y of [1, -2]) {
    for (let z = z0 + 3; z <= z0 + 8; z++) c.set(1, y, z, WARDEN.rune, true);
    for (const x of [0, 2]) c.set(x, y, z0 + 6, WARDEN.rune, true);
    for (const [x, z] of [[-2, z0 + 4], [-3, z0 + 5], [-2, z0 + 5], [-2, z0 + 6]]) c.set(x, y, z, WARDEN.ember, true);
  }
  return c.done();
}

/** Tyrant Rex: one grey toe claw, thick at the root, lashed with striped hide to a knuckle of bone. */
function toeclawDagger(K) {
  const c = K.ctx();
  const hide = (x, y, z) => {
    const f = (((z + Math.round(Math.atan2(y + 0.5, x + 0.5) * 2)) % 5) + 5) % 5;
    return f === 0 ? J(REX.red, x, y, z, 520, 0.05) : J(hash3(x, y, z >> 1, 521) < 0.6 ? REX.grn : REX.grnLo, x, y, z, 522, 0.05);
  };
  const bone = (x, y, z) => J(hash3(x >> 1, y >> 1, z >> 1, 523) < 0.15 ? REX.boneLo : REX.bone, x, y, z, 524, 0.04);
  K.rod(c, G0, G1, 2.1, hide);
  K.ringAt(c, G0, 2.1, REX.bone, 1);
  K.ringAt(c, G1, 2.1, REX.bone, 2);
  K.ball(c, 0, 0, G0 - 2.5, 2.9, bone);
  tube(c, curve((t) => [8 * t ** 1.9, 0, G1 + 4 + t * 39], 42), (t) => lerp(4.6, 0.6, t ** 0.8), (t, d, x, y, z) => {
    if (t > 0.88) return J(REX.clawTip, x, y, z, 525, 0.02);
    const tone = t < 0.25 ? mix(REX.clawLo, REX.claw, t / 0.25) : REX.claw;
    return J(Math.floor(t * 12) % 4 === 0 ? shade(tone, 0.82) : d > 0.78 ? shade(tone, 1.08) : tone, x, y, z, 526, 0.035);
  }, false, 0.72);
  for (const d of [-1, 1]) K.ball(c, d * 3, 0, G1 + 2.5, 3.3, bone);
  // The lashing round the root of the claw.
  for (const z of [G1 + 6, G1 + 7, G1 + 9, G1 + 10]) K.rod(c, z, z, 4.9, (x, y, zz) => (Math.abs(y + 0.5) < 3.6 ? hide(x, y, zz) : null));
  return c.done();
}

/** Holy Knight: a slim white blade with a rune lit down the flat, a gold cross for a guard and another for a pommel. */
function mercyDagger(K) {
  const c = K.ctx();
  const gold = (x, y, z) => J(HOLY.gold, x, y, z, 530, 0.04);
  K.wrapRod(c, K.THEMES.iron, G0, G1, 1.9, 0xe8e4d8, HOLY.goldLo);
  K.ringAt(c, G0, 1.9, HOLY.goldHi, 1);
  K.ringAt(c, G1, 1.9, HOLY.goldHi, 2);
  // The pommel cross.
  for (let y = -1; y <= 0; y++) {
    for (let z = G0 - 8; z <= G0 - 1; z++) for (const x of [-1, 0]) c.set(x, y, z, gold(x, y, z));
    for (let x = -3; x <= 2; x++) for (const z of [G0 - 5, G0 - 4]) c.set(x, y, z, gold(x, y, z));
    for (const x of [-1, 0]) for (const z of [G0 - 5, G0 - 4]) c.set(x, y, z, HOLY.glowMid, true);
  }
  // The guard: a straight bar flared at each end, a cross lit in the middle of it.
  const gz = G1 + 2;
  for (let x = -9; x < 9; x++) {
    const u = Math.abs(x + 0.5) / 9;
    const hz = u > 0.78 ? 2 : 1;
    const hy = u < 0.3 ? 2 : 1;
    for (let z = gz - hz + 1; z <= gz + hz; z++) for (let y = -hy; y < hy; y++) c.set(x, y, z, J(u > 0.78 ? HOLY.goldHi : HOLY.gold, x, y, z, 531, 0.04));
  }
  for (const y of [2, -3]) {
    for (let z = gz - 1; z <= gz + 2; z++) for (const x of [-1, 0]) c.set(x, y, z, HOLY.glowMid, true);
    for (let x = -2; x <= 1; x++) c.set(x, y, gz + 1, HOLY.glowHi, true);
  }
  const w = (t) => 0.4 + 2.6 * (1 - t ** 2.2);
  sweep(c, {
    z0: G1 + 5, z1: 52, right: w, left: w, thick: 4,
    paint: (p) => {
      const dx = Math.abs(p.x + 0.5 - p.xc);
      if (dx < 0.6 && p.t > 0.06 && p.t < 0.8 && p.z % 6 < 4) return { c: HOLY.glowMid, g: true };
      if (p.ed < 1) return J(0xffffff, p.x, p.y, p.z, 532, 0.01);
      return J(shade(HOLY.plate[0], p.side < 0 ? 0.92 : 1.03), p.x, p.y, p.z, 533, 0.02);
    },
  });
  return c.done();
}

const SCULPTS = {
  orcdagger: orcDagger,
  budgedagger: budgeDagger,
  darkdagger: duskDagger,
  yetidagger: frostDagger,
  volcdagger: cinderDagger,
  varkdagger: tuskDagger,
  morrowdagger: tineDagger,
  belldagger: legDagger,
  velthdagger: thornDagger,
  skyrdagger: quillDagger,
  quagdagger: fangDagger,
  grimdagger: shearDagger,
  granddagger: krisDagger,
  tigerdagger: clawsDagger,
  raptordagger: killingClaw,
  piratedagger: dirkDagger,
  curseddagger: shivDagger,
  sandwormdagger: spineDagger,
  scorpiondagger: stingDagger,
  demondagger: hellDagger,
  wardendagger: wardenDagger,
  rexdagger: toeclawDagger,
  holydagger: mercyDagger,
};

/** Held kinds of the monster daggers. */
export const MONSTER_DAGGERS = Object.keys(SCULPTS);

export function monsterDaggers(kit) {
  return Object.fromEntries(Object.entries(SCULPTS).map(([id, sculpt]) => [id, () => sculpt(kit)]));
}
