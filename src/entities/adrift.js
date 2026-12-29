import { Float32BufferAttribute } from 'three';
import { spring } from './beastMoves.js';

/**
 * Cloth and hair that hang in water and not in air: they stand where they were made to, and every part of them comes after whatever
 * carries them, the ends last; and a ripple goes down them from where they are held to where they are not.
 *
 * `bendy(mesh, bends)` once: each bend is (x, y, z, out) => how far that point of it goes with one whole unit of it, in the units it is
 * given in (`unit` metres each). They are worked out once for a sculpt and shared by every copy of it. `rippling(phase, by)` is a pair of
 * them: with cos(w) of the one and sin(w) of the other the wave has gone `w` along.
 */
const BENT = new WeakSet();
export function bendy(mesh, unit, bends) {
  bend(mesh.geometry, unit, bends);
  mesh.updateMorphTargets();
  return mesh;
}
/** The same for a geometry that no mesh wears yet, so that the working out can be done ahead of time. */
export function bend(g, unit, bends) {
  if (BENT.has(g)) return;
  BENT.add(g);
  const p = g.getAttribute('position');
  const out = [0, 0, 0];
  g.morphAttributes.position = bends.map((way) => {
    const a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      out[0] = out[1] = out[2] = 0;
      way(p.getX(i) / unit, p.getY(i) / unit, p.getZ(i) / unit, out);
      for (let j = 0; j < 3; j++) a[i * 3 + j] = out[j] * unit;
    }
    return new Float32BufferAttribute(a, 3);
  });
  g.morphTargetsRelative = true;
}
/** `way(x, y, z, out)` puts in `out` which way it goes there and how far, and gives how far round the wave that point is. */
export const rippling = (way) => [
  (x, y, z, out) => { const w = way(x, y, z, out); const k = Math.sin(w); for (let j = 0; j < 3; j++) out[j] *= k; },
  (x, y, z, out) => { const w = way(x, y, z, out); const k = Math.cos(w); for (let j = 0; j < 3; j++) out[j] *= -k; },
];
/** Sets a ripple `w` of the way round, `by` how high it goes: `i` is the first of its pair. */
export function ripple(mesh, i, by, w) {
  mesh.morphTargetInfluences[i] = by * Math.cos(w);
  mesh.morphTargetInfluences[i + 1] = by * Math.sin(w);
}
/** What comes after: `on` keeps how it was left, by name. */
export const after = (on, key, to, stiff, damp, dt) => spring(on[key] || (on[key] = { x: to, v: 0 }), to, stiff, damp, dt);
