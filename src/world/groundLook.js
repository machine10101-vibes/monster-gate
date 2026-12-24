import { hash2, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, ZONE } from './terrain.js';
import { lookOf } from './landBlend.js';
import { CX, CZ } from './gilantre.js';

/** Desert rock is the desert's own colour, and the wind lays sand across its flats. */
export function weatherRock(lands) {
  for (const land of lands) {
    if (!land.desert) continue;
    const { top, zone, slope, pathMask } = land.data;
    const sand = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < top.length; i++) {
      if (top[i] !== TILE.SAND || zone[i] === ZONE.WATER) continue;
      for (let k = 0; k < 3; k++) sand[k] += land.data.tint[i * 3 + k];
      n++;
    }
    if (n < 200) continue;
    for (let k = 0; k < 3; k++) sand[k] /= n;
    const look = lookOf(land);
    for (let i = 0; i < top.length; i++) {
      const mossy = top[i] === TILE.MOSS_STONE;
      const rock = top[i] === TILE.STONE || top[i] === TILE.GRAVEL || mossy;
      if (!rock || pathMask[i] || zone[i] === ZONE.MINE || zone[i] === ZONE.WATER) continue;
      // No moss grows on desert rock: a mossed ledge is drawn as the bare stone beside it.
      if (mossy) look.top[i] = TILE.STONE;
      const x = land.x0 + (i % W);
      const z = land.z0 + ((i / W) | 0);
      const drift = valueNoise(x * 0.075, z * 0.05, 5721) * 0.62 + valueNoise(x * 0.21, z * 0.16, 5723) * 0.38;
      if (top[i] !== TILE.GRAVEL && slope[i] < 0.75 && drift > 0.47) {
        look.top[i] = TILE.SAND;
        for (let k = 0; k < 3; k++) look.tint[i * 3 + k] = sand[k];
      } else {
        look.tint[i * 3] *= 1.24;
        look.tint[i * 3 + 1] *= 1.03;
        look.tint[i * 3 + 2] *= 0.76;
      }
    }
  }
}

/**
 * Gilantre's farmland, drawn as fields.
 *
 * The plan marks the prairie east of the city with ploughed cells, two in three of every other seven-by-five box,
 * which drew as brown scraps strewn over the grass. Here the same prairie is drawn as a patchwork: plots of
 * ploughed earth, standing wheat and hay with a grass balk between them. It is the drawn ground only (`land.look`);
 * the plan keeps its marks, and what may be walked, built or gathered there does not change.
 */

const PLOT_W = 18;
const PLOT_D = 13;
/** Grass left between plots, in cells. */
const BALK = 2;

/** The plots of the prairie: `{ x0, z0, x1, z1, crop }` in world cells. The caller plants the crops. */
export function layFields(lands) {
  const farms = lands.filter((l) => l.kind === 'gilantreNe' || l.kind === 'gilantreSe');
  if (!farms.length) return [];
  const cell = (x, z) => {
    const land = farms.find((l) => x >= l.x0 && z >= l.z0 && x < l.x0 + W && z < l.z0 + W);
    return land ? [land, (z - land.z0) * W + (x - land.x0)] : null;
  };
  // Turf where the plan's ploughed scraps were, in the colour of the grass round them.
  for (const land of farms) {
    const { top, tint } = land.data;
    const look = lookOf(land);
    for (let i = 0; i < top.length; i++) {
      if (top[i] !== TILE.FARMLAND) continue;
      look.top[i] = TILE.GRASS;
      const x = i % W;
      const z = (i / W) | 0;
      let n = 0;
      const sum = [0, 0, 0];
      for (let r = 1; r <= 6 && n < 3; r++)
        for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]]) {
          const xx = x + dx;
          const zz = z + dz;
          if (xx < 0 || zz < 0 || xx >= W || zz >= W) continue;
          const j = zz * W + xx;
          if (top[j] !== TILE.GRASS) continue;
          for (let k = 0; k < 3; k++) sum[k] += tint[j * 3 + k];
          n++;
        }
      for (let k = 0; k < 3; k++) look.tint[i * 3 + k] = n ? sum[k] / n : [0.9, 1, 0.75][k];
    }
  }
  const plots = [];
  for (let pz = -8; pz < 8; pz++) {
    for (let px = 0; px < 6; px++) {
      // Alternate rows of plots stand half a plot along, as strips laid out by hand do.
      const x0 = Math.round(CX + 14 + px * PLOT_W + (pz & 1 ? PLOT_W / 2 : 0));
      const z0 = Math.round(CZ + pz * PLOT_D);
      const plot = { x0, z0, x1: x0 + PLOT_W - BALK, z1: z0 + PLOT_D - BALK };
      const roll = hash2(px, pz, 5701);
      plot.crop = roll < 0.42 ? 'wheat' : roll < 0.68 ? 'plough' : roll < 0.86 ? 'hay' : null;
      if (!plot.crop) continue;
      let ground = 0;
      let marked = 0;
      let open = true;
      const cells = [];
      const base = cell(x0 + (PLOT_W >> 1), z0 + (PLOT_D >> 1));
      if (!base) continue;
      const level = base[0].data.H[base[1]];
      for (let z = plot.z0; z < plot.z1 && open; z++)
        for (let x = plot.x0; x < plot.x1; x++) {
          const c = cell(x, z);
          if (!c) {
            open = false;
            break;
          }
          const [land, i] = c;
          const d = land.data;
          if (d.pathMask[i] || d.zone[i] !== ZONE.FIELD || d.H[i] < 1.15 || Math.abs(d.H[i] - level) > 2.6) {
            open = false;
            break;
          }
          ground++;
          if (d.top[i] === TILE.FARMLAND) marked++;
          cells.push([land, i, x, z]);
        }
      // Only on whole, open, fairly level ground that the plan farms.
      if (!open || marked < ground * 0.2) continue;
      for (const [land, i, x, z] of cells) {
        // The headland wanders a little, so a plot is not a ruled box.
        const edge = Math.min(x - plot.x0, plot.x1 - 1 - x, z - plot.z0, plot.z1 - 1 - z);
        const corner = (x === plot.x0 || x === plot.x1 - 1) && (z === plot.z0 || z === plot.z1 - 1);
        if (corner || (edge < 1 && valueNoise(x * 0.31, z * 0.31, 5703) > 0.55)) continue;
        const look = lookOf(land);
        const drift = (valueNoise(x * 0.09, z * 0.09, 5705) - 0.5) * 0.14;
        if (plot.crop === 'hay') {
          look.top[i] = TILE.GRASS;
          look.tint[i * 3] = 1.28 + drift;
          look.tint[i * 3 + 1] = 1.1 + drift;
          look.tint[i * 3 + 2] = 0.62;
        } else {
          look.top[i] = TILE.FARMLAND;
          const dark = plot.crop === 'plough' ? 0 : 0.08;
          look.tint[i * 3] = 1.02 - dark + drift;
          look.tint[i * 3 + 1] = 0.96 - dark + drift;
          look.tint[i * 3 + 2] = 0.88 - dark + drift;
        }
      }
      plots.push(plot);
    }
  }
  return plots;
}

/** Wheat in rows on the standing plots, and stooks on the mown ones. All of it is cover: nothing here blocks a step. */
export function plantFields(world, plots) {
  const m = world.models;
  const dens = world.quality?.scatter ?? world.quality?.density ?? 1;
  let n = 0;
  for (const p of plots) {
    if (p.crop === 'wheat') {
      const gap = dens > 0.8 ? 1.35 : dens > 0.6 ? 1.8 : 2.6;
      for (let z = p.z0 + 1.5; z < p.z1 - 0.8; z += 1.5) {
        for (let x = p.x0 + 1.2; x < p.x1 - 0.8; x += gap) {
          const k = hash2(Math.floor(x * 4), Math.floor(z * 4), 5711);
          const at = x + (k - 0.5) * 0.5;
          if (!world.free(at, z, 0.3)) continue;
          world.putAt(m.wheat[Math.floor(k * 97) % m.wheat.length], at, z, k * 6.28, 0.95 + k * 0.2, { cover: true, detail: true });
          n++;
        }
      }
    } else if (p.crop === 'hay' && m.tuftsGold) {
      for (let z = p.z0 + 2; z < p.z1 - 1; z += 3.2) {
        for (let x = p.x0 + 2; x < p.x1 - 1; x += 3.2) {
          const k = hash2(Math.floor(x * 4), Math.floor(z * 4), 5713);
          if (k > 0.62 || !world.free(x, z, 0.4)) continue;
          world.putAt(m.tuftsGold[Math.floor(k * 97) % m.tuftsGold.length], x + k, z + k, k * 9, 1.1, { cover: true, detail: true });
          n++;
        }
      }
    }
  }
  return n;
}
