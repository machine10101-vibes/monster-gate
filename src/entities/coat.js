import { hash3 } from '../engine/voxel.js';
import { clamp01, shine, toneAt } from './giantForm.js';

/**
 * What a carved beast is covered in: feathers lapped like tiles, and fur in lapped, pointed clumps. A painter
 * (src/entities/giantForm.js) asks which one a point is on, and lets it stand a little prouder toward its tip, so a coat
 * has an edge to catch the light and a shadow under every lock.
 */
const { floor, abs, sqrt, max } = Math;

/** Where on it the point asked about lies: `at` 0 at its root to 1 at its tip, `mid` 0 at its edge to 1 down its middle, `id` its own number, 0 to 1. */
const F = { at: 0, mid: 0, id: 0 };

function lapped(s, l, seed, half) {
  for (let up = 0; up < 2; up++) {
    // The one lying on top first; past its tip, the one it covers.
    const row = floor(s) - 1 + up;
    const at = (s - row) / 2;
    const x = l + (row & 1 ? 0.5 : 0);
    const id = hash3(row, floor(x), 3, seed);
    const w = half(at, id);
    const off = x - floor(x) - 0.5;
    if (abs(off) < w || up) {
      F.at = clamp01(at);
      F.mid = 1 - abs(off) / max(0.05, w);
      F.id = id;
      return F;
    }
  }
  return F;
}
const ROUND = (at) => 0.56 * sqrt(max(0, 1 - clamp01((at - 0.5) / 0.5) ** 2));
const POINT = (at, id) => 0.62 * (1 - clamp01(at / (0.74 + id * 0.26)) ** 2.2);

/** A feather: `s` counts the rows of them back from the front, `l` the feathers round a row. */
export const feather = (s, l, seed = 1) => lapped(s, l, seed, ROUND);
/** A clump of hair, coming to a point; no two quite as long. */
export const tuft = (s, l, seed = 1) => lapped(s, l, seed, POINT);

/**
 * A furred skin: the colour of a point on it, or 0 outside. `run` is how far back along the lie of the hair it is and
 * `round` how far across it, in units; `size` how long a clump is and `wide` how broad; `lip` how proud its tip stands.
 */
export function fur(q, run, round, { ramp, size = 2, wide = 1.1, lip = 0.42, more = 0, tip = 0.12, seed = 1, light = OPTS } = OPTS) {
  const f = tuft(run / size, round / wide, seed);
  if (q.d > 0.04 + lip * f.at * (0.4 + 0.6 * f.mid)) return 0;
  const edge = f.at < 0.22 ? -0.16 : f.at > 0.3 && f.mid < 0.22 ? -0.13 : f.at > 0.72 ? tip : 0;
  return toneAt(ramp, clamp01(shine(q, { base: 0.5, top: 0.26, fold: 0.26, mottle: 0.16, size: 3, seed: 9, ...light }) + more + edge + (f.id - 0.5) * 0.18));
}
const OPTS = {};
