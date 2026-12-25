import { hash3, shade } from '../../engine/voxel.js';
import { FANG } from '../demonFortress.js';
import { MARBLE } from '../holyCastle.js';
import { Block, grain } from './carve.js';
import { BASALT, BONE, darkIron, gilt, ICE, MOSSROCK, SANDSTONE, SLATE, SNOW, steel } from './stone.js';

/**
 * The front of a team's gate, carved finer than the wall it stands in: the ring of stones round the arch, the
 * portcullis, the battlement, and over it the beast each coliseum is known for, its eyes in the team's own light.
 * Metres from the middle of the gate, y up from the sand, and -z toward the fight.
 */

const FRONT = -0.5;
const SPRING = 2.25;
const WIDE = 1.75;
const bone = grain(BONE, 301, 2, 0.02);

/** A pair of eyes at `x` either side of the middle, `w` by `h`, sunk in the dark and burning. */
function eyes(B, x, y, z, w, h, light, slant = 0.3) {
  for (const s of [-1, 1]) B.fill(s * x - w - 0.1, y - h - 0.1, z - 0.3, s * x + w + 0.1, y + h + 0.1, z + 0.3, (px, py, pz) => {
    const [u, v] = [(px - s * x) * s, py - y - (px - s * x) * s * slant];
    return Math.abs(u) < w + 0.06 && Math.abs(v) < h + 0.06 && Math.abs(pz - z) < 0.2 ? 0x120d12 : null;
  }).fill(s * x - w, y - h - 0.1, z - 0.36, s * x + w, y + h + 0.1, z + 0.1, (px, py, pz) => {
    const [u, v] = [(px - s * x) * s, py - y - (px - s * x) * s * slant];
    return Math.abs(u) < w && Math.abs(v) < h && pz > z - 0.26 ? light : null;
  }, true);
}
const teeth = (B, xs, y, z, len, c = bone) => xs.forEach((x) => B.limb([x, y, z], [x, y - len, z - 0.02], 0.07, 0.03, c));

const HEADS = {
  /** A lion in gold, mane like the sun. */
  grand(B, light) {
    const mane = grain([0xb87a24, 0xa86c1e, 0xc88a30], 302, 2, 0.03);
    B.fill(-1.2, 3.8, -0.8, 1.2, 5.9, FRONT, (x, y, z, i, j, k) => {
      const [u, v] = [x, y - 4.82];
      const a = Math.atan2(v, u);
      const lock = Math.abs(((a * 3.2 + 20) % 1) - 0.5) * 2;
      const r = Math.hypot(u, v);
      return r > 0.82 + lock * 0.28 || z < -0.62 - (1.1 - r) * 0.22 ? null : shade(mane(i, j, k), lock > 0.5 ? 1.15 : 0.76);
    });
    B.ball(0, 4.86, -0.74, 0.58, 0.62, 0.36, gilt);
    B.ball(0, 4.6, -1.02, 0.34, 0.28, 0.3, gilt);
    B.ball(0, 4.74, -1.28, 0.13, 0.09, 0.08, 0x4a2a14);
    for (const s of [-1, 1]) { B.ball(s * 0.17, 4.52, -1.2, 0.16, 0.13, 0.12, gilt); B.ball(s * 0.56, 5.36, -0.62, 0.18, 0.2, 0.14, gilt); B.limb([s * 0.12, 5.12, -1.05], [s * 0.48, 5.2, -0.92], 0.1, 0.07, gilt); }
    B.box(-0.24, 4.2, -1.12, 0.24, 4.42, -0.7, 0x2a1410);
    teeth(B, [-0.18, 0.18], 4.44, -1.14, 0.2);
    B.ball(0, 4.16, -0.92, 0.26, 0.1, 0.2, gilt);
    eyes(B, 0.27, 4.98, -1.0, 0.1, 0.07, light);
  },
  /** A horned thing in black iron, its mouth a furnace door. */
  crucible(B, light) {
    B.ball(0, 4.9, -0.66, 0.74, 0.66, 0.4, darkIron);
    B.box(-0.5, 4.02, -0.98, 0.5, 4.7, -0.5, darkIron);
    for (const s of [-1, 1]) {
      B.bend([s * 0.5, 5.2, -0.7], [s * 1.5, 5.3, -0.8], [s * 1.32, 6.35, -1.0], 0.22, 0.05, (i, j, k, t) => (t > 0.8 ? 0xe8903a : shade(steel(i, j, k), 0.62 - (Math.floor(t * 12) % 2) * 0.12)), false, 12);
      B.limb([s * 0.08, 4.98, -1.02], [s * 0.6, 5.22, -0.86], 0.12, 0.08, (i, j, k) => shade(darkIron(i, j, k), 1.25));
      B.limb([s * 0.56, 4.6, -0.8], [s * 0.4, 4.0, -0.98], 0.12, 0.08, steel);
      for (const y of [4.3, 4.6]) B.ball(s * 0.44, y, -1.0, 0.06, 0.06, 0.05, 0xa8aab4);
    }
    B.box(-0.34, 4.12, -1.04, 0.34, 4.5, -0.8, 0x1a0c0a);
    B.box(-0.32, 4.12, -0.98, 0.32, 4.46, -0.86, (i, j) => [0xffd060, 0xff9a2c, 0xf0640e, 0xb8360a][Math.min(3, Math.max(0, j - 41))], true);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) B.box(x - 0.04, 4.1, -1.08, x + 0.04, 4.52, -0.98, steel);
    B.limb([0, 5.4, -0.96], [0, 4.7, -1.08], 0.08, 0.1, steel);
    eyes(B, 0.29, 4.88, -1.0, 0.13, 0.06, light, 0.5);
  },
  /** A wolf out of the snow, ears up, breath showing. */
  frostfang(B, light) {
    const fur = grain([0x9fb6cc, 0x8aa4be, 0xb4c8da], 303, 2, 0.03);
    const pale = grain(SNOW, 304, 2, 0.02);
    B.fill(-1.2, 3.8, -0.8, 1.2, 5.8, FRONT, (x, y, z, i, j, k) => {
      const r = Math.hypot(x * 0.94, (y - 4.72) * 1.02);
      const lock = hash3(Math.floor(Math.atan2(y - 4.72, x) * 6), 0, 0, 6);
      return r > 0.8 + lock * 0.3 || z < -0.66 ? null : shade(r > 0.72 ? pale(i, j, k) : fur(i, j, k), 0.8 + lock * 0.3);
    });
    B.ball(0, 4.86, -0.78, 0.56, 0.52, 0.34, fur);
    B.limb([0, 4.68, -0.96], [0, 4.56, -1.42], 0.27, 0.17, (i, j, k) => (j > 46 ? fur(i, j, k) : pale(i, j, k)));
    B.ball(0, 4.68, -1.56, 0.12, 0.09, 0.08, 0x1c2430);
    for (const s of [-1, 1]) {
      B.limb([s * 0.4, 5.14, -0.72], [s * 0.62, 5.84, -0.68], 0.22, 0.05, (i, j, k, t) => (t > 0.7 ? 0x6a86a4 : fur(i, j, k)));
      B.limb([s * 0.42, 5.18, -0.92], [s * 0.56, 5.58, -0.82], 0.08, 0.03, 0x4a6078);
      B.limb([s * 0.08, 5.02, -1.08], [s * 0.5, 5.2, -0.94], 0.1, 0.07, pale);
    }
    B.box(-0.17, 4.26, -1.4, 0.17, 4.42, -0.86, 0x3a1a22);
    teeth(B, [-0.15, 0.15], 4.46, -1.44, 0.2, 0xfafdff);
    B.limb([0, 4.24, -0.86], [0, 4.2, -1.3], 0.18, 0.12, pale);
    eyes(B, 0.27, 4.94, -1.04, 0.1, 0.06, light, 0.4);
  },
  /** The jaguar king in jade and old gold, feathers behind him. */
  verdant(B, light) {
    const jade = grain([0x3fae94, 0x358f7c, 0x56c8ac], 305, 2, 0.03);
    const stone = grain(MOSSROCK, 306, 2, 0.03);
    for (let q = -4; q <= 4; q++) {
      const a = q * 0.27;
      const tip = [0xc8503a, 0xe0b040, 0x4fb8a0][Math.abs(q) % 3];
      B.limb([Math.sin(a) * 0.6, 4.9 + Math.cos(a) * 0.4, -0.6], [Math.sin(a) * 1.5, 4.9 + Math.cos(a) * 1.32, -0.66], 0.13, 0.11, (i, j, k, t) => (t > 0.74 ? tip : t > 0.66 ? 0xe8c860 : shade(0x2f7a4a, (i + j) % 3 ? 1.1 : 0.8)));
    }
    B.ball(0, 4.82, -0.7, 0.68, 0.62, 0.38, (i, j, k) => (hash3(i >> 1, j >> 1, k >> 2, 7) > 0.8 ? 0x24302a : jade(i, j, k)));
    B.box(-0.72, 5.24, -0.98, 0.72, 5.46, -0.5, (i, j, k) => (i % 4 === 0 ? 0xc8503a : gilt(i, j, k)));
    B.ball(0, 4.56, -1.0, 0.4, 0.26, 0.26, stone);
    B.ball(0, 4.72, -1.22, 0.16, 0.1, 0.08, 0xc8503a);
    for (const s of [-1, 1]) { B.box(Math.min(s * 0.66, s * 0.92), 4.4, -0.8, Math.max(s * 0.66, s * 0.92), 5.0, -0.5, gilt); B.ball(s * 0.79, 4.24, -0.7, 0.13, 0.15, 0.13, jade); }
    B.box(-0.34, 4.16, -1.14, 0.34, 4.4, -0.8, 0x1c241a);
    teeth(B, [-0.27, -0.12, 0.12, 0.27], 4.42, -1.12, 0.16, 0xf0e8d0);
    B.limb([0, 4.22, -1.1], [0, 3.94, -1.16], 0.13, 0.09, 0xc8503a);
    eyes(B, 0.28, 4.94, -1.02, 0.12, 0.08, light, 0.15);
  },
  /** A ram's skull as big as a man, moss in the seams of it. */
  gravehollow(B, light) {
    B.ball(0, 4.96, -0.72, 0.62, 0.56, 0.36, bone);
    B.limb([0, 4.8, -0.9], [0, 4.14, -1.12], 0.4, 0.2, bone);
    for (const s of [-1, 1]) {
      B.bend([s * 0.44, 5.2, -0.74], [s * 1.6, 5.6, -0.7], [s * 1.36, 4.6, -0.96], 0.21, 0.13, (i, j, k, t) => shade(0x6a6256, Math.floor(t * 16) % 2 ? 1.15 : 0.8), false, 12);
      B.bend([s * 1.36, 4.6, -0.96], [s * 1.2, 4.1, -1.1], [s * 0.84, 4.5, -1.24], 0.13, 0.05, (i, j, k, t) => shade(0x7a7264, Math.floor(t * 9) % 2 ? 1.15 : 0.8), false, 8);
      B.limb([s * 0.1, 5.14, -1.02], [s * 0.5, 5.12, -0.92], 0.1, 0.08, bone);
      B.ball(s * 0.1, 4.3, -1.3, 0.07, 0.11, 0.06, 0x14101a);
    }
    B.limb([0.04, 5.46, -0.92], [-0.08, 5.02, -1.06], 0.03, 0.03, 0x2a2430);
    for (const x of [-0.18, -0.06, 0.06, 0.18]) B.box(x - 0.04, 3.9, -1.26, x + 0.04, 4.06, -1.1, bone);
    eyes(B, 0.27, 4.9, -1.04, 0.13, 0.11, light, 0.1);
  },
};

const STONES = {
  grand: [grain(MARBLE, 311, 3, 0.02), grain(SANDSTONE, 312, 3, 0.02), gilt],
  crucible: [darkIron, grain(BASALT, 313, 3, 0.02), steel],
  frostfang: [grain(SNOW, 314, 3, 0.012), grain(ICE, 315, 3, 0.02), grain(FANG, 316, 2, 0.02)],
  verdant: [grain(MOSSROCK, 317, 3, 0.03), grain([0x5f8f3a, 0x6f7d6a, 0x7f8d78], 318, 3, 0.03), grain([0x3fae94, 0x358f7c], 319, 2, 0.03)],
  gravehollow: [(i, j, k) => shade(SLATE[Math.floor(hash3(i >> 1, j >> 1, k >> 1, 320) * 5)], 1.4), grain(SLATE, 321, 3, 0.02), darkIron],
};

export function gateFront(id, light) {
  const B = new Block(7.8, 6.6, 3.2, 0.1);
  const [trim, body, metal] = STONES[id];
  // Voussoirs: every stone of the ring its own, the keystone standing proud.
  B.fill(-WIDE - 0.6, 0, FRONT - 0.3, WIDE + 0.6, SPRING + WIDE * 0.86 + 0.6, FRONT, (x, y, z, i, j, k) => {
    const u = Math.abs(x);
    const over = y - SPRING;
    const d = over < 0 ? u - WIDE : Math.hypot(u, over * 1.16) - WIDE;
    if (d < 0 || d > 0.46) return null;
    const n = over < 0 ? Math.floor(y / 0.42) + 40 : Math.floor(Math.atan2(over * 1.16, x) / 0.22);
    const f = over < 0 ? (y / 0.42) % 1 : ((Math.atan2(over * 1.16, x) / 0.22) % 1 + 1) % 1;
    const proud = d < 0.12 || d > 0.38 ? 0.2 : n % 2 ? 0.3 : 0.22;
    if (z < FRONT - proud) return null;
    return f < 0.14 && d > 0.12 ? shade(body(i, j, k), 0.55) : d < 0.12 || d > 0.38 ? metal(i, j, k) : n % 2 ? trim(i, j, k) : body(i, j, k);
  });
  // The portcullis, half a hand thick, a rivet at every crossing, points along the foot.
  B.fill(-WIDE, 0, -0.05, WIDE, SPRING + WIDE * 0.86, 0.15, (x, y, z, i, j, k) => {
    const over = y - SPRING;
    if (over > 0 && Math.hypot(x, over * 1.16) > WIDE) return null;
    const [a, b] = [((i % 4) + 4) % 4 === 0, j % 6 === 3];
    if (a && b) return z < 0.05 ? 0x9a9eaa : darkIron(i, j, k);
    return z < 0.05 && !b ? null : a || b ? darkIron(i, j, k) : null;
  });
  // The battlement: merlons with a coping on each.
  for (let q = -3; q <= 3; q++) {
    B.box(q * 0.98 - 0.3, 5.75, FRONT - 0.02, q * 0.98 + 0.3, 6.25, FRONT + 0.5, body);
    B.box(q * 0.98 - 0.36, 6.25, FRONT - 0.1, q * 0.98 + 0.36, 6.38, FRONT + 0.58, trim);
  }
  B.box(-3.5, 5.56, FRONT - 0.12, 3.5, 5.76, FRONT, (i, j, k) => (i % 6 < 3 ? metal(i, j, k) : trim(i, j, k)));
  HEADS[id](B, light);
  return B;
}

/** The awning over the lords' seats: cloth in stripes on gilded poles, a scalloped hem, a crown on the front of it. */
export function awning(cloth) {
  const B = new Block(7.2, 2.2, 5.2, 0.12);
  const drop = (x) => 1.52 - (Math.abs(x) / 3.5) ** 1.6 * 0.95;
  B.fill(-3.5, 0, -2.4, 3.5, 2.2, 2.4, (x, y, z, i, j, k) => {
    const n = Math.floor((x + 3.5) / 0.5);
    const c = n % 2 ? shade(cloth, 0.92 + hash3(i, j, k, 8) * 0.12) : 0xf0e2c0;
    const sag = drop(x) - Math.sin(((z + 2.4) / 4.8) * Math.PI) * 0.16;
    const hem = Math.abs(z) > 2.26 || Math.abs(x) > 3.36;
    if (hem) {
      const u = Math.abs(z) > 2.26 ? (x + 3.5) / 0.5 : (z + 2.4) / 0.5;
      const foot = sag - 0.34 - Math.sin((u % 1) * Math.PI) * 0.2;
      if (y > sag + 0.06 || y < foot) return null;
      return y < foot + 0.12 ? gilt(i, j, k) : c;
    }
    return Math.abs(y - sag) < 0.07 ? c : null;
  });
  for (const s of [-1, 1]) B.ball(s * 3.36, drop(3.36) + 0.2, -2.28, 0.17, 0.2, 0.17, gilt);
  B.box(-0.5, 1.5, -2.45, 0.5, 1.72, -2.2, gilt);
  for (const x of [-0.42, 0, 0.42]) { B.box(x - 0.1, 1.7, -2.45, x + 0.1, x ? 1.95 : 2.08, -2.2, gilt); B.box(x - 0.06, 1.55, -2.5, x + 0.06, 1.67, -2.4, 0xd8324a); }
  return B;
}
