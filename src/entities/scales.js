import { hash3 } from '../engine/voxel.js';
import { clamp01, shine, toneAt } from './giantForm.js';

/**
 * Reptile hide for a carved form (src/entities/giantForm.js): scales in rows like roof tiles, no two quite the same tone,
 * each with a shadow where it goes in under the one before; and the broad plates across a belly.
 */
const { floor, min } = Math;
const OPTS = {};
const LIGHT = { base: 0.52, top: 0.26, fold: 0.3, mottle: 0.16, size: 3, seed: 9 };

/** The scale a point is on: `at` 0 where it comes out to 1 at its tip, `side` how far inside its edges, `id` its own number, 0 to 1. */
const S = { at: 0, side: 0, id: 0, row: 0 };
export function scaleAt(run, round, size, wide, seed = 1) {
  const row = floor(run / size);
  const c = round / wide + (row & 1) * 0.5;
  const col = floor(c);
  S.at = run / size - row;
  S.side = min(c - col, 1 - c + col) * wide;
  S.id = hash3(row, col, seed, 61);
  S.row = row;
  return S;
}

/**
 * A scaled skin: the colour of a point on it, or 0 outside. `run` is how far back along it the point is and `round` how
 * far across, in units; `size` how long a scale is and `wide` how broad; `lip` how proud its tip stands.
 */
export function scaled(q, run, round, { ramp, size = 1.7, wide = 1.5, lip = 0.16, more = 0, seed = 1, vary = 0.2, light = OPTS } = OPTS) {
  const s = scaleAt(run, round, size, wide, seed);
  if (q.d > lip * s.at) return 0;
  return toneAt(ramp, clamp01(shine(q, light === OPTS ? LIGHT : { ...LIGHT, ...light }) + more + (s.id - 0.5) * vary - (s.at < 0.3 ? 0.13 : 0)));
}
