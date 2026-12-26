import { Float32BufferAttribute } from 'three';
import { clamp, spring } from './beastMoves.js';

/**
 * Cloth that hangs from a waist or a shoulder: a skirt, a robe, a coat's tails, a cape. It stays one piece and bends, as
 * morph targets, so that its shadow goes with it: it swings, it opens as he turns, waves run round the hem, and the leg
 * that goes ahead pushes its own side of it out.
 *
 * `drape(mesh, { top, legs, stiff })` once; `stirDrape(d, dt, { fwd, side, open, legs, wave })` a frame. The bends are
 * worked out once for a sculpt and shared by every copy of it.
 */
const { abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const BENT = new WeakSet();

/**
 * How far each point of the cloth goes with one whole unit of each bend; `h` is 0 where it is held and 1 at the hem.
 * In order: forward, sideways, open, two halves of a wave round the hem, and with the left and the right leg.
 */
const bends = (legs, wide) => {
  const by = (leg) => (x, z, h, far, out) => {
    const near = exp(-(((x - leg) / wide) ** 2));
    out[0] = 0;
    out[1] = near * h * far;
  };
  const wave = (f) => (x, z, h, far, out) => {
    const r = max(1e-3, hypot(x, z));
    const w = f(atan2(x, z) * 4 + h * 2.2) * h ** 1.6 * far;
    out[0] = (x / r) * w;
    out[1] = (z / r) * w;
  };
  return [
    (x, z, h, far, out) => { out[0] = 0; out[1] = h ** 1.5 * far; },
    (x, z, h, far, out) => { out[0] = h ** 1.5 * far; out[1] = 0; },
    (x, z, h, far, out) => { const r = max(1e-3, hypot(x, z)); out[0] = (x / r) * h ** 1.4 * far; out[1] = (z / r) * h ** 1.4 * far; },
    wave(sin), wave(cos),
    by(legs[0]), by(legs[1]),
  ];
};

/** `top`: the height, in the mesh's own space, above which it does not move; `legs`: how far out to the side each leg is; `behind`: it hangs behind them, and only a leg going back moves it. */
export function drape(mesh, { top = 0, legs = [-0.2, 0.2], wide = abs(legs[1] - legs[0]) * 0.5, stiff = 70, damp = 7, behind = false } = {}) {
  const g = mesh.geometry;
  if (!BENT.has(g)) {
    BENT.add(g);
    if (!g.boundingBox) g.computeBoundingBox();
    const far = top - g.boundingBox.min.y;
    const p = g.getAttribute('position');
    const out = [0, 0];
    g.morphAttributes.position = bends(legs, wide).map((bend) => {
      const a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const h = clamp((top - p.getY(i)) / far, 0, 1);
        if (!h) continue;
        bend(p.getX(i), p.getZ(i), h, far, out);
        a[i * 3] = out[0];
        a[i * 3 + 2] = out[1];
      }
      return new Float32BufferAttribute(a, 3);
    });
    g.morphTargetsRelative = true;
  }
  mesh.updateMorphTargets();
  return { mesh, stiff, damp, behind, fwd: { x: 0, v: 0 }, side: { x: 0, v: 0 }, open: { x: 0, v: 0 }, legs: [{ x: 0, v: 0 }, { x: 0, v: 0 }] };
}

/** `fwd`, `side`: how far the hem is dragged, by its length; `open`: how far it stands out; `legs`: how far each thigh is ahead; `wave`: [how high, how far round]. */
export function stirDrape(d, dt, { fwd = 0, side = 0, open = 0, legs = [0, 0], wave = [0, 0] } = {}) {
  const w = d.mesh.morphTargetInfluences;
  if (!w) return;
  const far = 0.6;
  w[0] = clamp(spring(d.fwd, fwd, d.stiff, d.damp, dt), -far, far);
  w[1] = clamp(spring(d.side, side, d.stiff, d.damp, dt), -far, far);
  w[2] = clamp(spring(d.open, open, d.stiff, d.damp, dt), -0.12, far);
  w[3] = wave[0] * cos(wave[1]);
  w[4] = wave[0] * sin(wave[1]);
  for (const i of [0, 1]) w[5 + i] = clamp(spring(d.legs[i], d.behind ? min(0, legs[i]) : legs[i], d.stiff * 3.2, d.damp * 2.6, dt), -far, far);
}
