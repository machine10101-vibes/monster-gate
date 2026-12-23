import { hash3, shade } from '../engine/voxel.js';

/**
 * Fine detail for weapons and armour, painted on a model after its resolution
 * has been doubled (humanoid.js `refine`). At that size a single voxel is a
 * hairline, so this pass can draw what the sculpt could not: polished edges,
 * dark creases, panel lines where two materials meet, brushed streaks and
 * nicks on metal, grain on wood and leather.
 */

const GLOW = 1 << 25;
/** Marks a body voxel as armour, so only the armour on a hunter gets this pass. */
export const GEAR_BIT = 1 << 27;

/** 0 other, 1 metal (grey, bright enough to shine), 2 wood or leather (warm and dull). */
function material(c) {
  const r = (c >> 16) & 255;
  const g = (c >> 8) & 255;
  const b = c & 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const sat = mx ? (mx - mn) / mx : 0;
  if (sat < 0.24 && mx > 84) return 1;
  if (sat >= 0.24 && r >= g && g >= b && mx < 178) return 2;
  return 0;
}

const far = (a, b) => Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255)) > 96;

/**
 * @param R a refined VoxelModel, edited in place
 * @param opts.masked only touch voxels carrying GEAR_BIT (armour on a body)
 * @param opts.seed varies the streaks and nicks between items
 * @param opts.fitted armour laid on a rounded body (armorFit.js): its edges and hollows are already drawn from its
 *   shape, and the one-voxel steps of a round plate are not creases
 */
export function gearDetail(R, { masked = false, seed = 0, fitted = false } = {}) {
  const { sx, sy, sz, data } = R;
  const src = data.slice();
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? 0 : src[x + sx * (y + sy * z)]);
  // The long axis: streaks and grain run along it (a blade's length, a limb's height).
  const axis = sz >= sx && sz >= sy ? 2 : sy >= sx ? 1 : 0;
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        const v = src[i];
        if (!v || v & GLOW) continue;
        if (masked && !(v & GEAR_BIT)) continue;
        const n = [at(x + 1, y, z), at(x - 1, y, z), at(x, y + 1, z), at(x, y - 1, z), at(x, y, z + 1), at(x, y, z - 1)];
        let open = 0;
        for (const q of n) if (!q) open++;
        if (!open) continue;
        const c = v & 0xffffff;
        const kind = material(c);
        let f = 1;
        // Convex edges catch the light; metal catches more of it.
        if (fitted) f = 1;
        else if (open >= 2) f *= kind === 1 ? 1.16 : 1.07;
        // A crease: this face sits at the foot of a step.
        if (open === 1 && !fitted) {
          const dx = !n[0] ? 1 : !n[1] ? -1 : 0;
          const dy = !n[2] ? 1 : !n[3] ? -1 : 0;
          const dz = !n[4] ? 1 : !n[5] ? -1 : 0;
          let walls = 0;
          if (dx) walls = !!at(x + dx, y + 1, z) + !!at(x + dx, y - 1, z) + !!at(x + dx, y, z + 1) + !!at(x + dx, y, z - 1);
          else if (dy) walls = !!at(x + 1, y + dy, z) + !!at(x - 1, y + dy, z) + !!at(x, y + dy, z + 1) + !!at(x, y + dy, z - 1);
          else walls = !!at(x + 1, y, z + dz) + !!at(x - 1, y, z + dz) + !!at(x, y + 1, z + dz) + !!at(x, y - 1, z + dz);
          if (walls) f *= walls > 1 ? 0.8 : 0.88;
        }
        // A panel line where a clearly different material begins (drawn on the darker side only).
        let seam = false;
        for (const q of n) if (q && !(q & GLOW) && far(c, q & 0xffffff) && (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255) <= (q & 255) + ((q >> 8) & 255) + ((q >> 16) & 255)) seam = true;
        if (seam) f *= 0.84;
        const a = axis === 2 ? z : axis === 1 ? y : x;
        const u = axis === 2 ? x : axis === 1 ? x : y;
        const w = axis === 2 ? y : axis === 1 ? z : z;
        if (kind === 1) {
          // Brushed along the length, with a soft sheen band and the odd nick.
          f *= 1 + (hash3(u, w, a >> 3, seed + 71) - 0.5) * (fitted ? 0.05 : 0.09);
          if ((a + u * 2 + w) % 23 < 2) f *= 1.09;
          if (hash3(x, y, z, seed + 73) > 0.992) f *= 0.8;
        } else if (kind === 2) {
          // Grain: long fibres, darker every few rows.
          f *= 1 + (hash3(u, w, a >> 4, seed + 75) - 0.5) * 0.14;
          if (hash3(u, w, 0, seed + 77) > 0.86) f *= 0.9;
        } else {
          f *= 1 + (hash3(x >> 1, y >> 1, z >> 1, seed + 79) - 0.5) * 0.06;
        }
        if (f !== 1) data[i] = (v & ~0xffffff) | shade(c, f);
      }
  if (masked) for (let i = 0; i < data.length; i++) data[i] &= ~GEAR_BIT;
  return R;
}

/** Flags every voxel of `M` that differs from `before` (what an armour painter added) with GEAR_BIT. */
export function markGear(M, before) {
  const d = M.data;
  for (let i = 0; i < d.length; i++) if (d[i] && d[i] !== before[i]) d[i] |= GEAR_BIT;
}
