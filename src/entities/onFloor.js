import { Matrix4 } from 'three';
import { placeOf } from './fighterMoves.js';

/** How low a body that has been thrown over reaches, so that it can be laid on the floor and not in it. */
const { min, sin, cos } = Math;
const _o = new Matrix4();
/** The corners of a carved piece: the furthest of it each way, and between. */
const cornersOf = new WeakMap();
function corners(geo) {
  if (cornersOf.has(geo)) return cornersOf.get(geo);
  const { array: a } = geo.attributes.position;
  const out = new Map();
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    let [best, far] = [0, -Infinity];
    for (let i = 0; i < a.length; i += 3) { const d = a[i] * x + a[i + 1] * y + a[i + 2] * z; if (d > far) [best, far] = [i, d]; }
    out.set(best, [a[best], a[best + 1], a[best + 2]]);
  }
  cornersOf.set(geo, [...out.values()]);
  return cornersOf.get(geo);
}

/** The height in `root`'s space of the lowest point of what hangs on each of `joints`, the whole of it rolled over by `roll` about z. */
export function lowest(root, joints, roll = 0) {
  const [s, c] = [sin(roll), cos(roll)];
  let low = Infinity;
  for (const g of joints) {
    const mesh = g.children.find((o) => o.isMesh);
    if (!mesh) continue;
    const { elements: e } = placeOf(g, root, _o);
    for (const [x, y, z] of corners(mesh.geometry)) low = min(low, (e[0] * x + e[4] * y + e[8] * z + e[12]) * s + (e[1] * x + e[5] * y + e[9] * z + e[13]) * c);
  }
  return low;
}
