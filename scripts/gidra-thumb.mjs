import { GID_COLS, GID_ROWS, GID_TILE as T } from '../src/data/gidra.js';

/** Side of one dot of the thumb, in cells: eight by eight dots to a tile. */
const DOT = T / 8;

/** Gidra's map boiled down to one colour for each DOT cells square. `at(x, z)` is where a cell's four bytes start in `px`. */
export function thumb(at, px) {
  const w = (GID_COLS * T) / DOT;
  const h = (GID_ROWS * T) / DOT;
  const out = new Uint8Array(w * h * 3);
  for (let z = 0; z < h; z++)
    for (let x = 0; x < w; x++) {
      const sum = [0, 0, 0];
      for (let b = 0; b < DOT; b++)
        for (let a = 0; a < DOT; a++) {
          const i = at(x * DOT + a, z * DOT + b);
          for (let k = 0; k < 3; k++) sum[k] += px[i + k];
        }
      for (let k = 0; k < 3; k++) out[(z * w + x) * 3 + k] = Math.round(sum[k] / (DOT * DOT));
    }
  return out;
}
