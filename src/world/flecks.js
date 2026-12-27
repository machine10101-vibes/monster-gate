import * as THREE from 'three';
import { hash2 } from '../engine/dice.js';

/**
 * The shapes small drifting things are drawn with: points are plain squares by themselves. Each is a little picture
 * in white with its cover in alpha, tinted by the points' own colour, and made once. A flake's thin parts are a cold
 * blue, so that it still shows against snow.
 */

const PX = 32;
const SHAPES = {
  /** A six-armed flake with side barbs, soft at its rim so that far ones do not flicker. */
  flake: (x, y) => {
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    const arm = ((((a / (Math.PI / 3)) % 1) + 1.5) % 1) - 0.5;
    const off = Math.abs(Math.sin((arm * Math.PI) / 3)) * r;
    const on = Math.cos((arm * Math.PI) / 3) * r;
    const barb = Math.min(Math.abs(on - 0.36 - off), Math.abs(on - 0.64 - off * 0.9));
    const stem = Math.max(0, 1.5 - off / 0.12) * (on < 0.95 ? 1 : 0);
    const twig = off < 0.3 && barb < 0.12 ? 1 : 0;
    return Math.max(stem, twig, r < 0.3 ? 1 : 0, Math.max(0, 0.62 - r * 0.62));
  },
  /** A curled, ragged scrap. */
  ash: (x, y) => {
    const a = Math.atan2(y, x);
    const r = Math.hypot(x * 1.25, y) / (0.62 + 0.2 * Math.sin(a * 3 + 0.7) + 0.13 * Math.sin(a * 7 + 2));
    return r > 1 ? 0 : 0.72 + 0.28 * (x - y > 0 ? 1 : 0);
  },
  /** A soft puff of spray, a little lumpy. */
  puff: (x, y) => {
    const r = Math.hypot(x, y) + (hash2(Math.floor(x * 5), Math.floor(y * 5), 77) - 0.5) * 0.12;
    const k = Math.max(0, 1 - r / 0.95);
    return k * k * (3 - 2 * k);
  },
};

const made = {};
export function fleckMap(shape) {
  if (made[shape]) return made[shape];
  const data = new Uint8Array(PX * PX * 4).fill(255);
  for (let j = 0; j < PX; j++) {
    for (let i = 0; i < PX; i++) {
      const a = SHAPES[shape](((i + 0.5) / PX) * 2 - 1, ((j + 0.5) / PX) * 2 - 1);
      const k = (j * PX + i) * 4;
      const cover = Math.min(1, Math.max(0, a));
      if (shape === 'flake') data.set([170 + cover * 85, 200 + cover * 55, 238 + cover * 17], k);
      data[k + 3] = Math.round(cover * 255);
    }
  }
  const tex = new THREE.DataTexture(data, PX, PX, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  made[shape] = tex;
  return tex;
}
