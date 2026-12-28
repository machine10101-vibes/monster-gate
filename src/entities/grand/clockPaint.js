import { clamp01, toneAt } from '../giantForm.js';
import { lit, metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the smaller machines of the Starfall Orrery are carved of (src/entities/grand/cogmiteForm.js, src/entities/grand/clockhoundForm.js):
 * brass, blued steel, copper and enamel the blue of midnight, jewels for the axles to turn in, and the wheels themselves. A shape is
 * painted by its tag.
 */
const { abs, atan2, floor, hypot, max, min, PI } = Math;
const TAU = PI * 2;
export const fract = (v) => v - floor(v);

export const BRASS = [0x331a04, 0x60340a, 0x8f5510, 0xbd7c1a, 0xe0a230, 0xffd878];
export const STEEL = [0x1c222e, 0x323b4c, 0x55617a, 0x8492aa, 0xb8c6da, 0xeef5fc];
export const COPPER = [0x34120c, 0x642616, 0x964424, 0xc0693a, 0xe69a66];
export const ENAMEL = [0x060a26, 0x0c1444, 0x14246e, 0x20399a, 0x3a60cc];
const RUBY = [0x6a0a24, 0xb01c40, 0xf0587c];
export const PIT = 0x120d0a;
export const STAR = 0xdcecff | GLOW;
export const brass = (q, more = 0) => metal(BRASS, q, more);
export const steel = (q, more = 0) => metal(STEEL, q, more);
export const copper = (q, more = 0) => metal(COPPER, q, more);
export const enamel = (q, more = 0) => toneAt(ENAMEL, lit(q, more, { base: 0.44, top: 0.34, front: 0.1, fold: 0.3, mottle: 0.05, size: 5 }));
/** A jewel for an axle to turn in, and a screw blued in the fire. */
export const jewel = (q) => RUBY[q.ny > 0.5 ? 2 : q.ny > -0.2 ? 1 : 0];
export const blued = (q) => ENAMEL[q.ny > 0.3 ? 4 : 3];
export const stuff = (q, more = 0) => {
  switch (q.tag) {
    case 'bright': return brass(q, 0.14 + more);
    case 'steel': return steel(q, more);
    case 'edge': return STEEL[5];
    case 'copper': return copper(q, more);
    case 'enamel': return enamel(q, more);
    case 'jewel': return jewel(q);
    case 'screw': return blued(q);
    case 'pit': return PIT;
    default: return brass(q, more);
  }
};
export const plain = (q) => (q.d > 0 ? 0 : stuff(q));

/** A wheel lying across x: `R` to the tips of its `n` teeth, on `arms` arms; one with none is whole. */
export const wheel = (tag, R, thick, n, arms, { deep = 1.5, rim = 0.74, hub = 0.26, arm = 0.8, saw = 0 } = {}) => ({ tag, hard: true, d(x, y, z) {
  const [r, a] = [hypot(y, z), atan2(z, y)];
  const u = fract((a / TAU) * n);
  // Square teeth for a wheel that turns another; raked ones for a wheel that cuts.
  const tooth = saw ? 1 - u : clamp01(1.6 - abs(u - 0.5) * 5);
  let d = r - (R - deep) - deep * tooth;
  if (arms && r > R * hub && r < R * rim) d = max(d, min(abs(fract((a / TAU) * arms + 0.5) - 0.5) * (TAU / arms) * r - arm, r - R * hub, R * rim - r));
  return max(abs(x) - thick, d);
} });
/** The same on the near side of a leg and on the far one. */
export function pair3(s) { return { ...s, d: (x, y, z) => s.d(x, y, abs(z)) }; }
/** A coil of wire `r` thick wound round the line from `a` to `b`, `R` from it. */
export function helix(tag, a, b, R, r, turns) {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = hypot(...v);
  const u = v.map((n) => n / L);
  // Any two directions across it will do.
  const s = abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let e = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
  const m = hypot(...e);
  e = e.map((n) => n / m);
  const f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
  const pitch = L / turns;
  const lay = 1 / hypot(1, pitch / (TAU * R));
  return {
    tag, hard: true, d(x, y, z) {
      const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
      const t = px * u[0] + py * u[1] + pz * u[2];
      const p = px * e[0] + py * e[1] + pz * e[2];
      const q = px * f[0] + py * f[1] + pz * f[2];
      const off = (fract((t - (atan2(q, p) / TAU) * pitch) / pitch + 0.5) - 0.5) * pitch;
      return max(hypot(hypot(p, q) - R, off * lay) - r, -t - r, t - L - r);
    },
  };
}
