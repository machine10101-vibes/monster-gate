import { hash3, jitter } from '../engine/voxel.js';
import { cyl } from './keepKit.js';

/**
 * Hellspire's black stone, iron, bone and lava for what is still cut in voxels: its throne hall, the crucible arena.
 * The fortress itself is in hellspire.js.
 */

export const BLACK_STONE = [0x2a2a31, 0x33333b, 0x23232a, 0x3b3b44, 0x1e1e24];
export const BLACK_MORTAR = 0x111115;
const IRON = [0x45454f, 0x38383f, 0x52525c, 0x2f2f36];
export const FANG = [0xd8d0bc, 0xc8bfa8, 0xe4dcc8];
export const LAVA = [0xff4a14, 0xff6a1a, 0xff8a24, 0xffb236];
const OBS = [0x14141a, 0x1c1c25, 0x101015, 0x242432];
export const lavaAt = (x, y, z, s = 0) => LAVA[Math.floor(hash3(x, y, z, 600 + s) * LAVA.length)];
export const ironAt = (x, y, z, s = 0) => jitter(IRON[Math.floor(hash3(x >> 1, y >> 1, z >> 1, 610 + s) * IRON.length)], 0.03, hash3(x, y, z, 611 + s));
export const obsAt = (x, y, z, s = 0) => jitter(OBS[Math.floor(hash3(x, y, z, 620 + s) * OBS.length)], 0.03, hash3(x, y, z, 621 + s));

export function spike(M, cx, y0, cz, h, r, color) {
  for (let k = 0; k < h; k++) {
    const rr = Math.max(0.5, r * (1 - k / h));
    cyl(M, cx, cz, y0 + k, y0 + k + 1, rr, (x, y, z) => (typeof color === 'function' ? color(x, y, z) : color));
  }
}

export function crack(M, x, y, z, len, seed, axis = 'z') {
  let xx = x;
  for (let k = 0; k < len; k++) {
    const yy = y + k;
    xx += Math.floor(hash3(k, seed, x, 5) * 3) - 1;
    const c = lavaAt(xx, yy, z, seed);
    if (axis === 'z' && M.has(xx, yy, z)) M.set(xx, yy, z, c, true);
    if (axis === 'x' && M.has(z, yy, xx)) M.set(z, yy, xx, c, true);
  }
}

export function skullRelief(M, cx, cy, z, scale = 1) {
  const w = Math.round(6 * scale);
  const h = Math.round(7 * scale);
  for (let y = -h; y <= h; y++)
    for (let x = -w; x <= w; x++) {
      const e = (x * x) / (w * w) + (y * y) / (h * h);
      if (e > 1 + (y > 0 ? 0 : 0)) continue;
      M.set(cx + x, cy + y, z, FANG[Math.floor(hash3(x, y, z, 7) * 3)]);
      M.set(cx + x, cy + y, z + 1, FANG[Math.floor(hash3(x, y, z, 8) * 3)]);
    }
  const ex = Math.round(w * 0.5);
  const ey = Math.round(h * 0.15);
  const er = Math.max(2, Math.round(2.4 * scale));
  for (const s of [-1, 1])
    for (let a = -er; a <= er; a++)
      for (let b = -er; b <= er; b++) if (a * a + b * b <= er * er) M.set(cx + s * ex + a, cy + ey + b, z + 1, 0xff3a10, true);
  for (let k = 0; k < Math.round(3 * scale); k++) {
    M.set(cx - 1, cy - Math.round(h * 0.2) - k, z + 1, 0x16110f);
    M.set(cx + 1 - 1, cy - Math.round(h * 0.2) - k, z + 1, 0x16110f);
  }
  for (let t = -w + 2; t <= w - 2; t += 2) {
    for (let k = 0; k < Math.round(3 * scale); k++) M.set(cx + t, cy - h + 1 - k * 0 + k, z + 1, k === 0 ? FANG[1] : 0x1a1612);
  }
}
