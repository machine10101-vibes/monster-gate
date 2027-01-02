import { clamp01, toneAt, vnoise } from '../giantForm.js';
import { lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the folk of Gidra's three raids are made of, for the carving kit. Ramps run dark to light and are painted low: the light of the game does the rest.
 */
const { abs, floor, sin, max, min } = Math;
export const lights = (...list) => list.map((c) => c | GLOW);

/* ---- the Prism Vault */
export const GLASS = [0x140e30, 0x241a52, 0x3a2c7c, 0x5646a4, 0x8272cc, 0xbcb0f0];
export const ROSE = [0x2c0a26, 0x52123e, 0x842460, 0xb43e86, 0xda74ae, 0xf4b6d8];
export const AQUA = [0x062034, 0x0c3a56, 0x165c7c, 0x2886a2, 0x5cb8c6, 0xaee4ea];
export const AMBER = [0x3a2008, 0x683a10, 0x9a5c1c, 0xc8842e, 0xe8b45a, 0xfadc9c];
export const GEODE = [0x15121e, 0x242030, 0x383246, 0x504860, 0x6e6480, 0x928aa4];
export const SILVER = [0x15161e, 0x2a2c38, 0x484a5a, 0x6c7084, 0x9a9eb2, 0xd4d8e8];
export const NIGHT = [0x0a0816, 0x141028, 0x201a3c, 0x302852, 0x463c6e, 0x62568e];
/** The light in them: [deep, low, middle, high, the heart of it]. */
export const VIOLET_L = lights(0x4a2a9a, 0x7a4ae0, 0xa884ff, 0xd0bcff, 0xf6f0ff);
export const ROSE_L = lights(0x8a2068, 0xd840a0, 0xff7ac8, 0xffb4e0, 0xfff0f8);
export const AQUA_L = lights(0x106a88, 0x24a8c8, 0x5ae8f0, 0xa4f6f8, 0xf0ffff);
export const AMBER_L = lights(0x9a5410, 0xe08a20, 0xffc45a, 0xffe09a, 0xfffae0);
/** White light come apart: the order the colours come in. */
export const SPECTRUM = lights(0xff5a8a, 0xff8a5a, 0xffc45a, 0xa6f07a, 0x5ae8d0, 0x5a9cff, 0xa070ff);

/* ---- the Jade Court */
export const JADE_R = [0x081c14, 0x103224, 0x1c5038, 0x2e7452, 0x549c76, 0x98caa8];
export const LACQUER = [0x1a0404, 0x360909, 0x5a100e, 0x841c16, 0xac3222, 0xd25a3c];
export const GOLD = [0x241404, 0x4a2c0a, 0x7a4e14, 0xa87824, 0xd2a440, 0xf4d888];
export const BRONZE = [0x140e06, 0x2a1e0e, 0x483418, 0x6c5026, 0x94743c, 0xc2a262];
export const PATINA = [0x0e1a16, 0x1a302a, 0x2c4c42, 0x446a5c, 0x66907e, 0x98bca8];
export const SILK = [0x4a443a, 0x70685a, 0x968e7c, 0xbab29e, 0xd8d2c0, 0xf0ecdf];
export const CLAY = [0x241610, 0x3e281e, 0x5e4030, 0x825c46, 0xa67e62, 0xc8a284];
export const INK_R = [0x08070a, 0x121016, 0x1e1b24, 0x2e2a36, 0x444050, 0x625e70];
export const FUR = [0x1e120a, 0x382214, 0x573822, 0x7a5436, 0x9e7450, 0xc49c74];
export const SKIN = [0x3e2014, 0x633622, 0x8a5136, 0xae7250, 0xcc946e, 0xe4b692];
export const PEACH = [0x4a1c14, 0x7c3626, 0xb05e44, 0xd88a68, 0xf0b696, 0xfcdcc4];
export const STONE_J = [0x1c201e, 0x303632, 0x4a524c, 0x68726a, 0x8a948a, 0xb0b8ae];
export const JADE_L = lights(0x147a54, 0x30c088, 0x7affc0, 0xb8ffdc, 0xf2fff8);
export const LAMP_L = lights(0x8a3008, 0xe0641a, 0xffa848, 0xffd88a, 0xfff6d8);

/* ---- the Bone Choir */
export const BONE = [0x2c2416, 0x4e422a, 0x766644, 0xa09066, 0xc6b88e, 0xe8deba];
export const CORAL = [0x2c0c0c, 0x521a18, 0x842e28, 0xb24c3e, 0xd67a66, 0xf2b09c];
export const KELP = [0x0a100a, 0x162012, 0x26341c, 0x3c4e28, 0x587038, 0x7e9654];
export const DEEP = [0x060a14, 0x0c1626, 0x14263c, 0x203c56, 0x345a74, 0x588298];
export const RUST = [0x160c08, 0x2c1a10, 0x482c1c, 0x6a442c, 0x8c6242, 0xb0865e];
export const SHELL = [0x2a1812, 0x4a2c20, 0x724a34, 0x9c6e50, 0xc49a76, 0xe8c8a4];
export const PEARL = [0x38323e, 0x5c5466, 0x847c8e, 0xaea6b4, 0xd2ccd4, 0xf2eef0];
export const SHARK = [0x0e1418, 0x1a242a, 0x2a3840, 0x40525a, 0x607680, 0x8ca2a8];
export const PALE = [0x40484a, 0x626e70, 0x869496, 0xaab8b8, 0xccd8d6, 0xe8f0ee];
export const GUM = [0x200c14, 0x3c1622, 0x5e2636, 0x843c4e, 0xa85c6a, 0xcc8a90];
export const SEA_L = lights(0x0e5a66, 0x1ea8a8, 0x4af0d8, 0x9afcec, 0xf0fffc);
export const DEEP_L = lights(0x1c3a8a, 0x3a6ae0, 0x6aa8ff, 0xaad2ff, 0xf0f8ff);

/* ------------------------------------------------------------ how it is laid on ------------------------------------------------------------ */

/** Skin, hide, cloth or stone in one ramp: lit from above, dark in its folds. */
export const plain = (ramp, more = 0, o = {}) => (q) => toneAt(ramp, lit(q, more, { mottle: 0.1, size: 2.4, ...o }));
/** Metal and lacquer: bright along the top, dark beneath. */
export const metal = (ramp, more = 0) => (q) => toneAt(ramp, lit(q, more, { base: 0.44, top: 0.4, front: 0.14, fold: 0.42, mottle: 0.06, size: 1.2 }));
/** Worn down: the same with pits and stains in it. */
export const worn = (ramp, more = 0, by = 0.16, size = 1.6) => (q) => toneAt(ramp, lit(q, more + (vnoise(q.x / size, q.y / size, q.z / size, 41) - 0.5) * by * 2, { base: 0.46, top: 0.3, front: 0.1, fold: 0.42, mottle: 0.12, size: 1.1 }));
/** Cloth: its folds run down it. */
export const cloth = (ramp, more = 0, fine = 0.9) => (q) => toneAt(ramp, lit(q, more + (vnoise(q.x * fine, q.y * 0.16, q.z * fine, 21) - 0.5) * 0.22, { mottle: 0.06, fold: 0.4 }));
/** Fur or hair: streaks down its length. `f` how fine. */
export const fur = (ramp, more = 0, f = 1.6) => (q) => toneAt(ramp, lit(q, more + (vnoise(q.x * f, q.y * 0.35, q.z * f, 61) - 0.5) * 0.4, { fold: 0.36, mottle: 0.1 }));
/** Crystal: every face of it one flat tone, lighter to the tip of it, and lit within along its edges if `heart` is given. */
export const crystal = (ramp, { more = 0, heart = null, from = 0.72 } = {}) => (q) => {
  const k = q.shape.along ? clamp01(q.shape.along(q.x, q.y, q.z)) : 0.5;
  if (heart && k > from) return heart[min(heart.length - 1, floor(((k - from) / (1 - from)) * (heart.length - 1)) + 1)];
  return toneAt(ramp, clamp01(0.26 + q.ny * 0.24 + q.nx * 0.16 + q.nz * 0.1 + k * 0.34 - q.crease * 0.16 + more));
};
/** What is lit from within: the heart of it where it faces one, deeper to the sides. */
export const glowing = (ramp, more = 0) => (q) => ramp[max(0, min(ramp.length - 1, floor((0.34 + 0.3 * abs(q.ny) + 0.34 * abs(q.nz) - 0.3 * q.crease + more) * ramp.length)))];
/** One colour, as it is. */
export const only = (c) => () => c;
/** Scales in rows across `v` (along it) and `u` (round it): `a` each, with the light `b` at their edges. */
export const scaled = (ramp, { u = (q) => q.x, v = (q) => q.z, size = 1.6, more = 0, edge = 0.2 } = {}) => (q) => {
  const r = v(q) / size;
  const n = floor(r);
  const c = (u(q) / size + (n % 2 ? 0.5 : 0)) % 1;
  const k = abs((c < 0 ? c + 1 : c) - 0.5) * 2;
  const down = r - n;
  return toneAt(ramp, lit(q, more + (down > 0.72 - 0.3 * k * k ? -edge : edge * 0.4 * (1 - down)), { mottle: 0.05 }));
};
/** Stripes, or whatever else `f(q)` says, of one painter over another. */
export const over = (f, top, under) => (q) => (f(q) ? top(q) : under(q));
/** Cracks that light shows through: where `f(q)`, a noise of its own, crosses its middle. */
export const veins = (glow, under, { size = 3, wide = 0.05, seed = 71, when = null } = {}) => (q) => {
  if (!when || when(q)) {
    const n = abs(vnoise(q.x / size, q.y / size, q.z / size, seed) - 0.5);
    if (n < wide * 0.5) return glow[3];
    if (n < wide) return glow[1];
  }
  return under(q);
};
export { toneAt, vnoise, clamp01, lit, GLOW, sin };
