import { hash3, shade } from '../../engine/voxel.js';
import { grain } from './carve.js';

/** What the five coliseums are built of, shared by their walls (themes.js), their floors and everything that stands on them. */
export const SANDSTONE = [0xe6cc98, 0xdcc08a, 0xd2b47c, 0xecd6a8, 0xd8ba84];
export const BASALT = [0x35323a, 0x2b2930, 0x403c46, 0x26242b, 0x4a4550];
export const ICE = [0x8fd0f0, 0xa8dcf6, 0x74bfe6, 0xc4ebfc, 0x5eacd8];
export const SNOW = [0xf2f7fc, 0xe4eef8, 0xfafdff, 0xd8e6f4];
export const MOSSROCK = [0x7f8d78, 0x6f7d6a, 0x909c86, 0x647060, 0x88947e];
export const SLATE = [0x4c4a5c, 0x423f50, 0x575568, 0x3a3848, 0x605e72];
export const BONE = [0xd8d0b8, 0xc4bca4, 0xe6dfca];

export const gilt = grain([0xe0ac3c, 0xd09a2e, 0xf0c45a, 0xc48a28], 901, 2, 0.02);
export const steel = grain([0xc4ccd6, 0xb2bbc7, 0xd8dee6], 902, 2, 0.02);
export const darkIron = grain([0x4a4d57, 0x3f424b, 0x565a65], 903, 2, 0.02);
export const oak = grain([0x7a5130, 0x8a5e38, 0x6b4527, 0x946a42], 904, 2, 0.03);

/**
 * Cut stone laid in courses: `w` and `h` a block's size in voxels, each block its own shade, lit along its upper edge
 * and dark in the joint. `u` runs along the wall.
 */
export function ashlar(pal, joint, seed, w = 8, h = 5) {
  const body = grain(pal, seed + 3, 3, 0.02);
  return (u, y, d = 0) => {
    const row = Math.floor(y / h);
    const a = u + (row % 2 ? w >> 1 : 0) + ((hash3(row, 0, d, seed) * 2) | 0);
    const col = Math.floor(a / w);
    const [i, j] = [a - col * w, y - row * h];
    if (i === 0 || j === 0) return joint;
    const k = 0.9 + hash3(col, row, d, seed + 1) * 0.2;
    return shade(body(u, y, d), k * (j === h - 1 ? 1.1 : j === 1 || i === w - 1 ? 0.9 : 1));
  };
}
