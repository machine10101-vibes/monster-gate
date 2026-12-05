import { VOLCANO_DEN } from './volcanoDen.js';
import { ICE_DEN } from './iceDen.js';

/**
 * The floor plans of the Volcano Den and the Frozen Throne, and the noise they are drawn with. Pure (no
 * three.js), so both the den builders (src/world/volcanoDen.js, src/world/iceDen.js) and the World 1 server
 * (which aims the ceiling spikes, src/data/ceilingSpikes.js) read the same open ground.
 */

export const noise = (x, z, s = 1) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + s * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/** Smooth value noise (0..1) for floor patches and wall strata, so the ground reads in patches, not a checkerboard. */
export function vnoise(x, z, s = 1) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = noise(x0, z0, s);
  const b = noise(x0 + 1, z0, s);
  const c = noise(x0, z0 + 1, s);
  const d = noise(x0 + 1, z0 + 1, s);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** The den's floor plan: which cells are open ground, lava, or wall. Pure, so tests can check it. */
export function planVolcanoDen() {
  const V = VOLCANO_DEN;
  const W = V.w;
  const D = V.d;
  const OX = V.ox;
  const OZ = V.oz;
  const open = new Uint8Array(W * D);
  const lava = new Uint8Array(W * D);
  const shore = new Uint8Array(W * D);
  const cz0 = V.chamber.z - OZ;
  const cx0 = V.chamber.x - OX;
  const lx0 = V.lake.x - OX;
  const lz0 = V.lake.z - OZ;
  // Small lava pools set into the pockets, off the walking line.
  const pools = [[15.5, 99, 2.2], [47, 74, 2.4], [40.5, 49.5, 2.0], [22, 114, 1.6], ...V.falls.map(([fx, fz]) => [fx, fz, 1.8])];
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 3);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.pockets) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (x >= 26 && x < 38 && z >= 131 && z < 143) isOpen = true;
      const cd = Math.hypot(cx - cx0, cz - cz0);
      if (cd < V.chamber.r + (n - 0.5) * 1.4) isOpen = true;
      // The outer ring of the map is always wall, except the open hall at the entry.
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !(x >= 26 && x < 38 && z >= 131 && z < 143)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      const ld = Math.hypot(cx - lx0, cz - lz0);
      if (isOpen && ld < V.lake.r + (n - 0.5) * 1.2) lava[i] = 1;
      else if (isOpen && ld < V.lake.r + 1.8) shore[i] = 1;
      for (const [px, pz, pr] of pools) if (isOpen && Math.hypot(cx - px, cz - pz) < pr) lava[i] = 1;
    }
  }
  return { open, lava, shore };
}

/** The den's floor plan: open ground, the frozen lake, the crevasses and the throne dais. Pure, so tests can check it. */
export function planIceDen() {
  const V = ICE_DEN;
  const W = V.w;
  const D = V.d;
  const OX = V.ox;
  const OZ = V.oz;
  const open = new Uint8Array(W * D);
  const lake = new Uint8Array(W * D);
  const deep = new Uint8Array(W * D);
  const dais = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const lx0 = V.lake.x - OX;
  const lz0 = V.lake.z - OZ;
  const tx = V.throne.x - OX;
  const tz = V.throne.z - OZ;
  const entry = (x, z) => x >= 26 && x < 38 && z >= 137 && z < D;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 4);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entry(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 0.92) < V.hall.r + (n - 0.5) * 1.4) isOpen = true;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entry(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) continue;
      if (Math.hypot(cx - lx0, cz - lz0) < V.lake.r + (n - 0.5) * 1.3) lake[i] = 1;
      for (const [px, pz, pr] of V.crevasses) if (Math.hypot((cx - px) * 0.8, cz - pz) < pr + (n - 0.5) * 0.6) deep[i] = 1;
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) deep[i] = 0;
      if (Math.hypot(cx - tx, (cz - tz) * 1.3) < 7.5) dais[i] = 1;
    }
  }
  return { open, lake, deep, dais };
}
