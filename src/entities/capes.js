// Voxel capes. A cape hangs from the shoulders down the back to the thighs: the top centre is the origin,
// x runs across the back, y down (negative) and the cloth sits behind the body (negative z).
import { CAPE_LOOK } from '../data/capes.js';
import { hash3, jitter, shade } from '../engine/voxel.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

const LEN = 58; // voxels from collar to hem (about 0.87 m at 0.015 m)
const TOP = 13; // half width at the shoulders
const BOT = 19; // half width at the hem

/** The voxel sculpt of a cape, or null for an unknown id. `ctx` is weaponModels.js's voxel context. */
export function capeVoxels(ctx, id) {
  const L = CAPE_LOOK[id];
  if (!L) return null;
  const c = ctx();
  const { main, trim, accent, style, glow } = L;
  for (let d = 0; d <= LEN; d++) {
    const y = -d;
    const t = d / LEN;
    const half = Math.round(TOP + (BOT - TOP) * Math.pow(t, 0.8));
    // The hem shape: how far down each column reaches.
    for (let x = -half; x <= half; x++) {
      const u = x / half;
      let hem = LEN;
      if (style === 'tatter') hem = LEN - (Math.abs(x) % 7 < 3 ? 0 : 6 + (hash3(x, 0, 0, 7) % 5));
      else if (style === 'fur') hem = LEN - (hash3(x, 0, 0, 3) % 4);
      else if (style === 'wave') hem = LEN - Math.round(2 + 2 * Math.sin(x * 0.55));
      else if (style === 'ember') hem = LEN - (Math.abs(x) % 5 === 0 ? 3 : 0);
      if (d > hem) continue;
      // Wraps round the back: the edges come forward, the middle sits furthest back.
      const curve = Math.round((1 - u * u) * 3);
      // Vertical folds that deepen toward the hem.
      const fold = Math.sin(x * 0.7) * (0.4 + t * 1.2);
      const z0 = -1 - curve - Math.round(fold);
      let col = J(shade(main, 0.9 + 0.12 * Math.sin(x * 0.7) + 0.05 * (1 - t)), x, y, 0, 11);
      const edge = Math.abs(x) >= half - 1 || d >= hem - 1;
      if (edge) col = J(trim, x, y, 0, 12, 0.04);
      if (style === 'scale' && !edge && ((d + (Math.floor(x / 3) & 1) * 2) % 4 === 0)) col = J(shade(main, 0.72), x, y, 0, 13);
      if (style === 'ember' && !edge && Math.abs(Math.sin(x * 0.45 + d * 0.21) + Math.sin(d * 0.13 - x * 0.2)) < 0.08) {
        c.set(x, y, z0 - 1, J(trim, x, y, 1, 14, 0.04), true);
      }
      if (style === 'wave' && !edge && (d + Math.round(2 * Math.sin(x * 0.5))) % 9 === 0) col = J(shade(trim, 0.75), x, y, 0, 15);
      const edgeGlow = edge && glow && style !== 'tatter';
      c.set(x, y, z0, col, edgeGlow);
      c.set(x, y, z0 + 1, J(shade(main, 0.6), x, y, 1, 16)); // the lining, darker
    }
  }
  // An emblem between the shoulder blades: a diamond in the accent colour.
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4 + Math.abs(dy); dx <= 4 - Math.abs(dy); dx++) {
      const y = -18 + dy;
      const z = -1 - 3 - Math.round(Math.sin(dx * 0.7) * (0.4 + (18 / LEN) * 1.2)) - 1;
      const rim = Math.abs(dx) + Math.abs(dy) >= 3;
      c.set(dx, y, z, rim ? J(trim, dx, y, 2, 17, 0.03) : J(accent, dx, y, 2, 18, 0.03), !!glow && !rim);
    }
  }
  // The collar across the shoulders: a fur ruff or a stiff band.
  const fur = style === 'fur';
  for (let x = -TOP - 2; x <= TOP + 2; x++) {
    const u = x / (TOP + 2);
    const curve = Math.round((1 - u * u) * 3);
    for (let y = -4; y <= 1; y++) {
      for (let k = 0; k < (fur ? 4 : 2); k++) {
        const z = -curve - k + 1;
        const col = fur ? J(shade(trim, 0.85 + (hash3(x, y, k, 19) % 20) / 100), x, y, k, 20, 0.08) : J(shade(trim, 0.9), x, y, k, 21, 0.04);
        c.set(x, y, z, col);
      }
    }
  }
  return c.done();
}
