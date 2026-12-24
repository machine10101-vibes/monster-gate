import { forge } from '../forgeKit.js';

/**
 * The frames the grand instances' trinkets are sculpted in, in the units the older ones use: a pendant about 17 across
 * each way from the origin, a ring whose band is 12.5 to 16 from the middle of the finger.
 */
const TAU = Math.PI * 2;
/** A pendant's unit, laid out in the catalogue and hung on a hunter (src/entities/humanoid.js NECKLACE). */
const LAID = 0.015, WORN = 0.0056;

/**
 * A necklace: `sculpt(f, worn)` draws the pendant about the origin (x across, y up, z out to the front), its bail ending
 * at (0, top). `link(t, q, x, y, z)` paints the chain, `r` thick; `bead(f, p, k)` puts something on it at each of
 * `beads` places. The chain is closed round the neck when it is worn, and long when it is laid out.
 */
export function necklace(worn, sculpt, { top = 17, r = 1.15, link, beads = 0, bead = null, K = 2, wide = 26, low = 30 } = {}) {
  const f = forge({ K, x: Math.max(wide, 37), y: [-low, worn ? top + 14 : top + 66], z: [worn ? -50 : -8, 16] });
  const pts = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * TAU;
    pts.push(worn ? [22 * Math.sin(a), top + 4 * (1 - Math.cos(a)), -22 * (1 - Math.cos(a))] : [34 * Math.sin(a), top + 30 * (1 - Math.cos(a)), Math.sin(a * 2) * 0.5]);
  }
  f.tube(pts, r, link, { curve: false });
  if (bead) for (let k = 1; k <= beads; k++) bead(f, pts[Math.round((k / (beads + 1)) * 72)], k);
  sculpt(f, worn);
  return f.done({ size: (worn ? WORN : LAID) / K });
}

/**
 * A ring, stood up: `sculpt(f)` adds to the band whatever sits on it, the bezel on top (y about 14 and up). The band is
 * painted by band(angle, r, z), the angle 0 at the top of the finger and running each way to half a turn below it.
 */
export function finger(band, sculpt, { r0 = 12.5, r1 = 16, half = 4, K = 2, high = 44, wide = 30 } = {}) {
  const f = forge({ K, x: wide, y: [-22, high], z: [-16, 16] });
  const out = typeof r1 === 'function' ? r1 : () => r1, w = typeof half === 'function' ? half : () => half;
  f.fill(-22, -22, -14, 22, 22, 14, (x, y, z) => {
    const r = Math.hypot(x, y), a = Math.atan2(x, y);
    return r < r0 || r > out(a, z) || Math.abs(z) > w(a) ? null : band(a, r, z);
  });
  sculpt?.(f);
  return f.done();
}
