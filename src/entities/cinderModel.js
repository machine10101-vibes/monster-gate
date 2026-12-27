import { hash3 } from '../engine/voxel.js';
import { path } from './giantForm.js';

/** Fire and splinters for the bodies of src/entities/giantBody.js, in the skeleton's units; +z is the way they face. */

/** A tongue of fire standing at (x, y, z): `h` tall and `r` thick at the foot, leaning (`lx`, `lz`) by its tip. */
export function tongue(x, y, z, h, r, lx = 0, lz = 0, s = 0) {
  const w = (i) => (hash3(i, s, 0, 311) - 0.5) * r * 1.1;
  const pts = [0, 0.3, 0.6, 0.82, 1].map((t, i) => [x + lx * t ** 1.4 + (i ? w(i) : 0), y + h * t, z + lz * t ** 1.4 + (i ? w(i + 9) : 0)]);
  return path('flame', pts, r, 0.22, { hard: true, pow: 1.35 });
}

/** A shard of rock or glass thrust out from `a` along `v`, `L` long and `r` thick. */
export const shard = (tag, a, v, L, r) => path(tag, [a, [a[0] + v[0] * L * 0.55, a[1] + v[1] * L * 0.55, a[2] + v[2] * L * 0.55], [a[0] + v[0] * L, a[1] + v[1] * L * 1.06, a[2] + v[2] * L]], r, 0.2, { hard: true });
