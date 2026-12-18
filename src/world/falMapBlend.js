import { hash2, smoothstep, valueNoise } from '../engine/voxel.js';
import { W, WATER_Y } from './terrain.js';
import { drawnData } from './landBlend.js';

/**
 * Falenstine on Casindora's world map, drawn as part of the continent rather than a square laid on top of it.
 *
 * The continent is painted from a coarse sample of its plan (casMapRaster). Falenstine is built by hand and is not in
 * that plan, so the map used to paste Falenstine's own picture over it: a square of farmland and harbour with the
 * plan's forest, sand and coast running straight into its edges. In the world, the Casindora tiles round Falenstine
 * take on its ground near the border (landBlend.js blendIntoDrawn); this does the same on the map:
 *
 * - inside Falenstine, the samples are Falenstine's own ground, heights and water, so its sea joins the open sea;
 * - outside it, within FAL_BAND, dry ground takes on the ground just inside Falenstine's edge (mirrored across it),
 *   all the way at the edge and fading out across the band, along a line that wanders so no straight edge shows.
 *
 * Every choice hangs on world position alone, so every player's map is the same.
 */

/** World units outside Falenstine over which the continent shades into it. */
export const FAL_BAND = 64;
/** How far, in world units, the fading line wanders in and out. */
const WANDER = 22;

/** Falenstine's lands as one rectangle, with a lookup of drawn ground by world position. */
export function falenstineArea(lands) {
  const fal = (lands || []).filter((l) => l.kind === 'falenstine' && l.data?.top);
  if (!fal.length) return null;
  const x0 = Math.min(...fal.map((l) => l.x0));
  const z0 = Math.min(...fal.map((l) => l.z0));
  const x1 = Math.max(...fal.map((l) => l.x0)) + W;
  const z1 = Math.max(...fal.map((l) => l.z0)) + W;
  const at = new Map(fal.map((l) => [`${l.x0},${l.z0}`, drawnData(l)]));
  /** The drawn ground at a world point inside the area (clamped to it), or null where no land was built. */
  const cell = (x, z) => {
    const cx = Math.min(x1 - 0.5, Math.max(x0, x));
    const cz = Math.min(z1 - 0.5, Math.max(z0, z));
    const lx = x0 + Math.floor((cx - x0) / W) * W;
    const lz = z0 + Math.floor((cz - z0) / W) * W;
    const d = at.get(`${lx},${lz}`);
    if (!d) return null;
    const i = Math.floor(cz - lz) * W + Math.floor(cx - lx);
    return { top: d.top[i], H: d.H[i], forest: d.forest ? d.forest[i] : 0 };
  };
  return { x0, z0, x1, z1, cell };
}

/** Distance from a point outside the rectangle to it (0 inside), and the point mirrored back inside across the edge. */
function mirror(a, x, z) {
  const dx = x < a.x0 ? a.x0 - x : x >= a.x1 ? x - a.x1 : 0;
  const dz = z < a.z0 ? a.z0 - z : z >= a.z1 ? z - a.z1 : 0;
  const mx = x < a.x0 ? a.x0 + dx : x >= a.x1 ? a.x1 - dx : x;
  const mz = z < a.z0 ? a.z0 + dz : z >= a.z1 ? a.z1 - dz : z;
  return { d: Math.hypot(dx, dz), mx, mz };
}

/** How much of Falenstine's ground shows at an outside point `d` units from its edge: 1 at the edge, 0 past the band. */
export function falShare(x, z, d) {
  const n = valueNoise(x * 0.021, z * 0.021, 7411) * 0.65 + valueNoise(x * 0.07, z * 0.07, 7412) * 0.35 - 0.5;
  return 1 - smoothstep(0, FAL_BAND, d + n * 2 * WANDER);
}

/**
 * Work Falenstine into a casMapRaster result `r` in place. `ox`/`oz` are the world position of the raster's corner
 * (the continent's corner). Returns how many samples changed.
 */
export function blendFalenstineRaster(r, ox, oz, area) {
  if (!area || !r?.top) return 0;
  const { w, h, step } = r;
  let n = 0;
  const reach = FAL_BAND + WANDER;
  const i0 = Math.max(0, Math.floor((area.x0 - reach - ox) / step));
  const i1 = Math.min(w - 1, Math.ceil((area.x1 + reach - ox) / step));
  const j0 = Math.max(0, Math.floor((area.z0 - reach - oz) / step));
  const j1 = Math.min(h - 1, Math.ceil((area.z1 + reach - oz) / step));
  for (let j = j0; j <= j1; j++) {
    const z = oz + j * step + step / 2;
    for (let i = i0; i <= i1; i++) {
      const x = ox + i * step + step / 2;
      const k = j * w + i;
      const { d, mx, mz } = mirror(area, x, z);
      const c = area.cell(mx, mz);
      if (!c) continue;
      const wet = c.H < WATER_Y;
      if (d === 0) {
        // Falenstine itself: its ground, and its water as the map's water (deep sea left clear to the open sea).
        r.top[k] = c.top;
        r.H[k] = c.H;
        r.forest[k] = c.forest;
        r.water[k] = wet ? WATER_Y - c.H : 0;
        r.sea[k] = wet ? 1 : 0;
        n++;
        continue;
      }
      // Round it: only dry ground meets dry ground; the coast keeps its own sea and Falenstine's harbour its own.
      if (wet || r.water[k] > 0) continue;
      const share = falShare(x, z, d);
      if (share <= 0) continue;
      r.forest[k] += (c.forest - r.forest[k]) * share;
      // The kind of ground swaps over in a scatter that thickens towards the edge, as tile borders do in the world.
      if (r.top[k] !== c.top && hash2(Math.floor(x), Math.floor(z), 7413) < share) r.top[k] = c.top;
      n++;
    }
  }
  return n;
}

/**
 * Alpha for Falenstine's detailed picture laid over the blended map: solid inside, fading out towards every edge
 * along a wandering line, and clear over water (the map's own water is drawn under it). `lx`/`lz` are units from
 * the area's corner.
 */
export function falOverlayAlpha(area, lx, lz, wet) {
  if (wet) return 0;
  const d = Math.min(lx, lz, area.x1 - area.x0 - 1 - lx, area.z1 - area.z0 - 1 - lz);
  const x = area.x0 + lx;
  const z = area.z0 + lz;
  const n = valueNoise(x * 0.03, z * 0.03, 7414) - 0.5;
  return smoothstep(2, 34, d + n * 20);
}
