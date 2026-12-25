/**
 * What a leatherworker carries (src/data/leather.js): a side of tanned leather, rolled up with its loose end lying
 * out in front and buckled with two straps, the grain on the outside and the pale suede showing at the ends and the edge. Each in its beast's own colours: plain cowhide, bristled
 * boar, wolf with the ruff left on, scaled crocodile, striped rex, painted giant's hide and hellhide with its embers.
 * [model, size, ox, oy, oz], like every carried good (gatherModels.js goodsVoxels).
 */
import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { HIDE_LIST, leatherId } from '../data/leather.js';
import { leatherGrain } from '../entities/armorLeather.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** The roll's length, its middle (y, z) and its radius, in voxels. */
const LEN = 25;
const CY = 8;
const CZ = 14;
const R = 7.4;

function rolled(h) {
  const L = h.look;
  const M = new VoxelModel(LEN + 6, 20, 24);
  const x0 = 3;
  const x1 = x0 + LEN;
  const strap = h.id === 'cow' || h.id === 'boar' ? 0x5a3420 : L.lo;
  // The roll. At its ends the hide winds inward, suede between the turns.
  for (let y = 0; y < 18; y++) for (let z = 4; z < 24; z++) {
    const dy = y + 0.5 - CY;
    const dz = z + 0.5 - CZ;
    const d = Math.hypot(dy, dz);
    if (d > R) continue;
    const turn = Math.atan2(dy, dz);
    const around = Math.round((turn + Math.PI) * R);
    const wind = (d + (turn / (Math.PI * 2)) * 2.6 + 9) % 2.6;
    for (let x = x0; x < x1; x++) {
      // A hide has no straight edge: the ends of the roll go in and out a little.
      const ragged = d > R - 2.6 ? Math.round(1.2 * Math.sin(around * 0.45 + 1)) : 1;
      const left = x0 + Math.max(0, ragged);
      const right = x1 - 1 - Math.max(0, -ragged);
      if (x < left || x > right) continue;
      if (x === left || x === right) M.set(x, y, z, J(wind < 1.15 ? L.accent : shade(L.lo, 0.9), x, y, z, 5, 0.04));
      else {
        const g = leatherGrain(h, x, around, 1);
        M.set(x, y, z, J(g.c, x, y, z, 6, 0.04), !!g.glow);
      }
    }
  }
  // The loose end runs out in front and lifts at its edge, showing the suede.
  for (let z = 1; z < CZ; z++) for (let x = x0; x < x1; x++) {
    const side = Math.min(x - x0, x1 - 1 - x);
    if (side < Math.round((z < 5 ? 2.4 : 1) * hash3(x < 14 ? 1 : 2, z >> 1, 3, 4))) continue;
    if (z < 3 && side < 4 - z) continue;
    const y = z < 3 ? 1 : 0;
    const g = leatherGrain(h, x, z + 20, 2);
    M.set(x, y, z, J(L.accent, x, y, z, 7, 0.04));
    M.set(x, y + 1, z, J(z === 1 ? L.accent : g.c, x, y + 1, z, 8, 0.04), z > 1 && !!g.glow);
  }
  const ON = (x, up, c, s, glow = false) => {
    // One voxel proud of the roll, at angle `up` (0 at the front, half a turn over the top to the back).
    const y = Math.floor(CY + Math.sin(up) * (R + 0.6));
    const z = Math.floor(CZ - Math.cos(up) * (R + 0.6));
    M.set(x, y, z, J(c, x, y, z, s, 0.05), glow);
  };
  // What the beast left on it.
  if (h.id === 'wolf') for (let a = 0.5; a < 2.6; a += 0.1) for (const x of [x0 + 1, x0 + 2, x1 - 3, x1 - 2]) if (hash3(x, a * 10, 1, 8) > 0.25) ON(x, a, hash3(x, a * 10, 2, 8) > 0.5 ? L.trim : L.accent, 9);
  if (h.id === 'boar') for (let x = x0 + 2; x < x1 - 2; x++) if (x % 2) for (const a of [1.45, 1.6]) ON(x, a, L.trim, 9);
  if (h.id === 'giant') for (let x = 11; x < 21; x++) for (let a = 0.5; a < 2; a += 0.1) {
    const d = Math.hypot(x - 15.5, (a - 1.2) * 7.5);
    if ((d > 2.9 && d < 4.1) || d < 1.2) ON(x, a, L.trim, 9);
  }
  // Two straps right round it, buckled on top.
  for (const x of [x0 + 5, x1 - 7]) {
    for (let a = -1.4; a < Math.PI + 1.4; a += 0.08) for (const k of [0, 1]) ON(x + k, a, k ? shade(strap, 1.15) : strap, 10);
    for (const k of [-1, 0, 1, 2]) for (const a of [0.92, 1.05, 1.32, 1.45]) if (k === -1 || k === 2 || a === 0.92 || a === 1.45) ON(x + k, a, L.metal, 11);
  }
  return [M, 0.05, 15.5, 0, 12];
}

export const LEATHER_MODELS = Object.fromEntries(HIDE_LIST.map((h) => [leatherId(h.id), () => rolled(h)]));
