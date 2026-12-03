import * as THREE from 'three';
import { VoxelModel, hash3 } from '../engine/voxel.js';

/**
 * A sculpting kit for high-detail boss models. Painters work in the rig's own
 * "units" (the voxel size the skeleton and its animation were written for)
 * and the kit rasterises them at K voxels per unit, so a model can be drawn
 * finer without moving a single joint.
 *
 * Colours may carry the kit's `lit` flag to make a voxel emissive.
 */
const LIT = 0x1000000;
export const lit = (c) => (c & 0xffffff) | LIT;

export function sculptKit(K, unit) {
  const S = unit / K;

  const put = (M, x, y, z, c) => M.set(x, y, z, c & 0xffffff, (c & LIT) !== 0);
  const newModel = (ux, uy, uz) => new VoxelModel(Math.ceil(ux * K), Math.ceil(uy * K), Math.ceil(uz * K));

  /** Ellipsoid in units; colour(x, y, z, dx, dy, dz) gets voxel coords and the normalised offset. */
  function blob(M, cx, cy, cz, rx, ry, rz, color, seed = 1, noise = 0.12, yFlat = -99) {
    cx *= K; cy *= K; cz *= K; rx *= K; ry *= K; rz *= K;
    const yMin = yFlat * K;
    for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++)
      for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
          if (y < yMin) continue;
          const dx = (x + 0.5 - cx) / rx;
          const dy = (y + 0.5 - cy) / ry;
          const dz = (z + 0.5 - cz) / rz;
          const d = dx * dx + dy * dy + dz * dz;
          if (d <= 1 + (hash3(x >> 1, y >> 1, z >> 1, seed) - 0.5) * noise) put(M, x, y, z, typeof color === 'function' ? color(x, y, z, dx, dy, dz) : color);
        }
  }

  /** A round tube through points (units), radius r0 -> r1; colour(t, x, y, z). */
  function tube(M, pts, r0, r1, color, pow = 1) {
    const P = pts.map((p) => [p[0] * K, p[1] * K, p[2] * K]);
    const lens = [];
    let total = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]);
      lens.push(l);
      total += l;
    }
    let acc = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const n = Math.max(1, Math.ceil(lens[i] * 1.7));
      for (let j = 0; j <= n; j++) {
        const u = j / n;
        const t = total ? (acc + lens[i] * u) / total : 0;
        const r = Math.max(0.72, (r0 + (r1 - r0) * t ** pow) * K);
        const x = P[i][0] + (P[i + 1][0] - P[i][0]) * u;
        const y = P[i][1] + (P[i + 1][1] - P[i][1]) * u;
        const z = P[i][2] + (P[i + 1][2] - P[i][2]) * u;
        const r2 = r * r;
        for (let iz = Math.floor(z - r); iz <= Math.floor(z + r); iz++)
          for (let iy = Math.floor(y - r); iy <= Math.floor(y + r); iy++)
            for (let ix = Math.floor(x - r); ix <= Math.floor(x + r); ix++) {
              const ex = ix + 0.5 - x;
              const ey = iy + 0.5 - y;
              const ez = iz + 0.5 - z;
              if (ex * ex + ey * ey + ez * ez > r2) continue;
              const c = typeof color === 'function' ? color(t, ix, iy, iz) : color;
              if (c != null) put(M, ix, iy, iz, c);
            }
      }
      acc += lens[i];
    }
  }

  /** Points along a quadratic curve a -> (b) -> c, for swept horns and claws. */
  function curve(a, b, c, n = 8) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]);
    }
    return out;
  }

  /** A straight spike from a base point along a direction (units). */
  function spike(M, x, y, z, dx, dy, dz, len, r, color, pow = 0.85) {
    const l = Math.hypot(dx, dy, dz) || 1;
    tube(M, [[x, y, z], [x + (dx / l) * len, y + (dy / l) * len, z + (dz / l) * len]], r, 0.12, color, pow);
  }

  /** A copy of the rows y0 <= y < y1 (in voxels), for splitting a limb at its joint. */
  function rows(model, y0, y1) {
    const out = new VoxelModel(model.sx, model.sy, model.sz);
    for (let z = 0; z < model.sz; z++)
      for (let y = Math.max(0, y0); y < Math.min(model.sy, y1); y++)
        for (let x = 0; x < model.sx; x++) out.data[out.idx(x, y, z)] = model.data[model.idx(x, y, z)];
    return out;
  }

  /** Mesh a model with its origin at (ox, oy, oz) units. */
  function meshFrom(model, ox, oy, oz, mat) {
    const g = model.build(S, ox * K, oy * K, oz * K, 1, { cullGlow: true });
    const grp = new THREE.Group();
    if (g.solid) {
      const m = new THREE.Mesh(g.solid, mat);
      m.castShadow = true;
      grp.add(m);
    }
    if (g.glow) grp.add(new THREE.Mesh(g.glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
    return grp;
  }

  /** Split a limb at a joint height (units): the upper piece hangs from the root, the lower from the joint. */
  function splitLimb(model, ox, oy, oz, mat, joint) {
    const j = Math.round(joint * K);
    return { upper: meshFrom(rows(model, j, model.sy), ox, oy, oz, mat), lower: meshFrom(rows(model, 0, j + 1), ox, j / K, oz, mat) };
  }

  return { K, S, put, newModel, blob, tube, curve, spike, meshFrom, splitLimb };
}
