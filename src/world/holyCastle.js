import { hash3, jitter } from '../engine/voxel.js';

/**
 * Dawnspire's white marble, gold and glass for what is still cut in voxels: its throne hall, the grand arena.
 * The castle itself is in dawnspire.js.
 */

export const MARBLE = [0xeceae4, 0xe1ded6, 0xd5d1c8, 0xf4f2ed, 0xdcd8cf];
export const MARBLE_MORTAR = 0xa7a296;
const GOLD = [0xe6b94a, 0xf3cf63, 0xc8962c, 0xffe08a];
export const GLASS = [0x3f86e8, 0x5aa0f4, 0x7fc0ff, 0xbfe4ff];
export const goldAt = (x, y, z, s = 0) => jitter(GOLD[Math.floor(hash3(x >> 1, y >> 1, z >> 1, 700 + s) * 3)], 0.03, hash3(x, y, z, 701 + s));
export const glassAt = (yy, h) => GLASS[Math.min(3, Math.floor((yy / Math.max(1, h)) * 3.4))];

export function finial(M, cx, y0, cz, size = 1) {
  const s = size;
  M.box(cx - 1, y0, cz - 1, cx + 2, y0 + 3, cz + 2, (x, y, z) => goldAt(x, y, z, 1));
  M.box(cx, y0 + 3, cz, cx + 1, y0 + 3 + Math.round(10 * s), cz + 1, (x, y, z) => goldAt(x, y, z, 2));
  const yy = y0 + 3 + Math.round(6 * s);
  M.box(cx - Math.round(3 * s), yy, cz, cx + Math.round(3 * s) + 1, yy + 1, cz + 1, (x, y, z) => goldAt(x, y, z, 3));
  M.set(cx, y0 + 3 + Math.round(10 * s), cz, 0xfff0b0, true);
}

export function crossRelief(M, cx, cy, z, h, color = 0xffe08a, glow = true) {
  const w = Math.max(3, Math.round(h * 0.55));
  M.box(cx - 1, cy - Math.round(h / 2), z, cx + 1, cy + Math.round(h / 2), z + 1, color, glow);
  M.box(cx - Math.round(w / 2), cy + Math.round(h * 0.12), z, cx + Math.round(w / 2) + 1, cy + Math.round(h * 0.12) + 2, z + 1, color, glow);
}
