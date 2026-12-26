import { hash3, jitter } from '../engine/voxel.js';

/** Voxel sculpting helpers shared by the weapons the knights and their lords leave behind. */
export const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
export const pick = (pal, x, y, z, s = 0) => pal[Math.floor(hash3(x, y, z, s) * pal.length) % pal.length];

/** Tapered cone from (x,y,z) along a direction. fn(x,y,z,t) gives the colour. */
export function spike(M, x, y, z, dx, dy, dz, len, r0, fn, r1 = 0.45, glow = false) {
  const n = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / n;
  const uy = dy / n;
  const uz = dz / n;
  const steps = Math.ceil(len * 2);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const r = r0 + (r1 - r0) * t;
    const px = x + ux * len * t;
    const py = y + uy * len * t;
    const pz = z + uz * len * t;
    const R = Math.ceil(r) + 1;
    for (let iz = Math.floor(pz) - R; iz <= Math.floor(pz) + R; iz++)
      for (let iy = Math.floor(py) - R; iy <= Math.floor(py) + R; iy++)
        for (let ix = Math.floor(px) - R; ix <= Math.floor(px) + R; ix++) {
          const d = Math.hypot(ix + 0.5 - px, iy + 0.5 - py, iz + 0.5 - pz);
          if (d <= Math.max(r, 0.55)) M.set(ix, iy, iz, typeof fn === 'function' ? fn(ix, iy, iz, t) : fn, glow);
        }
  }
}
