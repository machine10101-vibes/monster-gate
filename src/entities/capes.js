// Voxel capes. A cape hangs from the shoulders down the back to the thighs: the top centre is the origin,
// x runs across the back, y down (negative) and the cloth sits behind the body (negative z).
import { CAPE_LOOK } from '../data/capes.js';
import { SHEEP, WOVEN_CAPE_LOOK } from '../data/weaving.js';
import { clothColor } from './armorWoven.js';
import { hash3, jitter, shade } from '../engine/voxel.js';
import { throneCapeVoxels } from './capesThrone.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

const LEN = 58; // voxels from collar to hem (about 0.87 m at 0.015 m)
const TOP = 13; // half width at the shoulders
const BOT = 19; // half width at the hem

/** The voxel sculpt of a cape, or null for an unknown id. `ctx` is weaponModels.js's voxel context. */
export function capeVoxels(ctx, id) {
  const L = CAPE_LOOK[id] || WOVEN_CAPE_LOOK[id];
  if (!L) return null;
  const c = ctx();
  if (L.style === 'throne') return throneCapeVoxels(c, id);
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
      // Chitin: the last row of plates ends in five rounded tips.
      else if (style === 'chitin') hem = LEN - Math.round(5 * Math.abs(Math.sin((x / (BOT + 1)) * Math.PI * 2.5)));
      // Hide: three broad panels, each cut to a blunt point, the hem ragged along them.
      else if (style === 'hide') hem = LEN - Math.floor(hash3(x >> 1, 0, 0, 41) * 2) - Math.round(Math.abs((((x + 6) % 12) + 12) % 12 - 6) < 5 ? Math.abs((((x + 6) % 12) + 12) % 12 - 6) * 0.7 : 6);
      if (d > hem) continue;
      // Wraps round the back: the edges come forward, the middle sits furthest back.
      const curve = Math.round((1 - u * u) * 3);
      // Vertical folds that deepen toward the hem.
      const fold = Math.sin(x * 0.7) * (0.4 + t * 1.2);
      const z0 = -1 - curve - Math.round(fold);
      let col = J(shade(main, 0.9 + 0.12 * Math.sin(x * 0.7) + 0.05 * (1 - t)), x, y, 0, 11);
      const edge = Math.abs(x) >= half - 1 || d >= hem - 1;
      if (edge) col = J(trim, x, y, 0, 12, 0.04);
      if (style === 'chitin' && !edge) {
        // Lapped plates in chevron rows: gold on each leading edge, a red sheen below it, a dark seam under the lip.
        const v = (((d + Math.round(Math.abs(x) * 0.55)) % 9) + 9) % 9;
        if (v === 0) col = J(trim, x, y, 0, 22, 0.04);
        else if (v === 1) col = J(shade(trim, 0.7), x, y, 0, 23, 0.04);
        else if (v === 8) col = J(shade(main, 0.5), x, y, 0, 24, 0.04);
        else col = J(shade(main, v === 2 ? 1.6 : hash3(x >> 1, Math.floor(d / 9), 0, 25) < 0.35 ? 1.3 : 1), x, y, 0, 26, 0.04);
        // A seam of the living vein burns down the spine.
        if (Math.abs(x) <= 1 && d > 24 && d < hem - 3) {
          c.set(x, y, z0 - 1, J(x === 0 ? 0xffe6a0 : accent, x, y, 1, 27, 0.04), true);
        }
      }
      if (style === 'hide') {
        // Three panels of thick hide, each its own shade, stitched edge to edge with pale sinew. Each is lit along
        // its top, where it laps over the one above, and shadowed along its foot; the upright seams are laced with a
        // ladder of sinew, a copper rivet at every corner, and the odd panel carries a scar.
        const u = (((x + 6) % 12) + 12) % 12, v = (((d - 30) % 15) + 15) % 15;
        const sq = hash3(Math.floor((x + 42) / 12), Math.floor((d + 15) / 15), 0, 42);
        const tone = 0.9 + sq * 0.24;
        // The brand keeps its own ground: no seam crosses the eye.
        const brand = Math.hypot(x, d - 18) < 10;
        const border = Math.abs(x) >= half - 2;
        // A mantle of dark pelt lies over the shoulders, deeper at each side than behind the neck.
        const yoke = 7 + Math.round(Math.abs(x) * 0.28) + (hash3(x, 0, 0, 40) < 0.45 ? 1 : 0);
        const fur = (tip) => {
          const n = tip + (hash3(x, d >> 1, 0, 43) - 0.5) * 0.4;
          return J(n < 0.3 ? 0x2c1f17 : n < 0.7 ? 0x46301f : n < 1 ? 0x624429 : 0xa8875a, x, y, 0, 44, 0.03);
        };
        if (d <= yoke) {
          col = fur(d >= yoke - 1 ? 0.95 : 0.2 + d * 0.04);
          c.set(x, y, z0 - 1, fur(d >= yoke - 1 ? 0.8 : 0.3));
        } else if (border) col = fur(Math.abs(x) === half ? 0.75 : 0.3);
        else if (d >= hem - 1) col = J(shade(main, 0.5), x, y, 0, 44, 0.04);
        else if (v === 0 && !brand) col = J(shade(main, 0.52), x, y, 0, 44, 0.04);
        else if (u === 0 && !brand) col = v === 1 || v === 14 ? J(0xf0a060, x, y, 0, 43, 0.02) : v % 2 === 0 ? J(0xb89468, x, y, 0, 43, 0.03) : J(shade(main, 0.55), x, y, 0, 44, 0.04);
        else if (sq > 0.75 && !brand && u + v === 13 && u > 2 && u < 10) col = J(shade(main, tone * 0.68), x, y, 0, 45, 0.03);
        else col = J(shade(main, tone * (brand ? 1 : v === 1 ? 1.16 : v === 2 ? 1.07 : v === 14 ? 0.8 : v === 13 ? 0.9 : 1) * (0.96 + 0.08 * Math.sin(x * 0.7))), x, y, 0, 45, 0.03);
        // A tusk hangs from the point of each panel.
        if (u === 6 && d >= hem - 4 && d <= hem) col = J(d >= hem - 1 ? 0xfffaea : d === hem - 4 ? 0xc8703a : 0xefe6cc, x, y, 0, 47, 0.02);
      }
      if (style === 'cloth' && !edge) {
        // The breed's own weave, as its robe has it, with a second line of trim inside the hem.
        const line = d === hem - 4 || Math.abs(x) === half - 4;
        col = J(line ? shade(trim, 0.9) : shade(clothColor(L.weave, x, -d), 0.94 + 0.09 * Math.sin(x * 0.7)), x, y, 0, 60, 0.03);
      }
      if (L.stripe && !edge && ((d + Math.round(Math.sin(x * 0.5) * 3) + Math.round(Math.abs(x) * 0.4)) % 9) < 3 && Math.abs(x) > 1) col = J(L.stripe, x, y, 0, 61, 0.05);
      if (style === 'scale' && !edge && ((d + (Math.floor(x / 3) & 1) * 2) % 4 === 0)) col = J(shade(main, 0.72), x, y, 0, 13);
      if (style === 'ember' && !edge && Math.abs(Math.sin(x * 0.45 + d * 0.21) + Math.sin(d * 0.13 - x * 0.2)) < 0.08) {
        c.set(x, y, z0 - 1, J(trim, x, y, 1, 14, 0.04), true);
      }
      if (style === 'wave' && !edge && (d + Math.round(2 * Math.sin(x * 0.5))) % 9 === 0) col = J(shade(trim, 0.75), x, y, 0, 15);
      if (id === 'yeticape') {
        const stripe = d + Math.round(Math.abs(x) * 0.68);
        const r = Math.hypot(x, d - 18);
        const flake = Math.abs(Math.sin(3 * Math.atan2(x, d - 18))) * r;
        if (edge || stripe < 18 || stripe > 53) col = 0x1e4168;
        if (stripe === 18 || stripe === 53 || Math.abs(x) === half - 2) col = 0xdcb37d;
        if (r < 12) col = r > 10.8 ? 0xdfba74 : flake < 1.2 ? 0x9af5ff : 0x143058;
        if (stripe > 56 && Math.abs(x) % 5 === 2) col = accent;
      }
      const edgeGlow = edge && glow && style !== 'tatter' && style !== 'hide';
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
  const fleece = style === 'cloth' ? SHEEP[L.weave].look : null;
  const fur = !!fleece || style === 'fur' || style === 'chitin' || style === 'hide';
  for (let x = -TOP - 2; x <= TOP + 2; x++) {
    const u = x / (TOP + 2);
    const curve = Math.round((1 - u * u) * 3);
    for (let y = -4; y <= 1; y++) {
      for (let k = 0; k < (fur ? 4 : 2); k++) {
        const z = -curve - k + 1;
        const col = fleece ? J(hash3(x, y, k, 62) > 0.45 ? fleece.wool : fleece.woolLo, x, y, k, 63, 0.05) : fur ? J(shade(trim, 0.85 + (hash3(x, y, k, 19) % 20) / 100), x, y, k, 20, 0.08) : J(shade(trim, 0.9), x, y, k, 21, 0.04);
        c.set(x, y, z, col);
      }
    }
  }
  if (style === 'chitin') {
    // A deep ruff of tan mammoth fur over the collar, and horn spikes standing along the shoulders.
    for (let x = -TOP - 3; x <= TOP + 3; x++) {
      const u = x / (TOP + 3), curve = Math.round((1 - u * u) * 3);
      for (let y = -8; y <= 2; y++) {
        const drop = Math.floor(hash3(x, 0, 0, 31) * 3);
        if (y < -6 + drop - 2) continue;
        for (let k = 0; k < 5; k++) {
          const tone = [0x7a6842, 0xb09a6a, 0xd0bc8a][(hash3(x, y, k, 32) * 3) | 0] ?? 0xb09a6a;
          c.set(x, y, -curve - k + 1, J(tone, x, y, k, 33, 0.07));
        }
      }
    }
    for (const sx of [-11, -6, 6, 11]) {
      const u = sx / (TOP + 3), curve = Math.round((1 - u * u) * 3), h = Math.abs(sx) > 8 ? 6 : 8;
      for (let i = 0; i < h; i++) {
        const r = i < h * 0.4 ? 1 : 0;
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          c.set(sx + dx, 3 + i, -curve - 2 + dz - Math.round(i * 0.35), J(i > h - 3 ? 0xf0e0b0 : i < 2 ? 0xb89a5e : 0xd8c08a, sx + dx, i, dz, 34, 0.04));
        }
      }
    }
  }
  if (style === 'hide') {
    // The eye burned into the back has a slit for a pupil, and a copper-banded tusk pins the collar at each shoulder.
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const r = Math.hypot(dx, dy);
      if (r > 4.6) continue;
      const z = -1 - 3 - Math.round(Math.sin(dx * 0.7) * (0.4 + (18 / LEN) * 1.2)) - 1;
      if (r > 3.3) c.set(dx, -18 + dy, z, J(dy > 1 ? 0xf0a060 : dy < -1 ? 0x8a4424 : 0xc8703a, dx, dy, 3, 50, 0.03));
      else if (dx === 0 && Math.abs(dy) <= 2) c.set(dx, -18 + dy, z, 0x2a1408);
      else c.set(dx, -18 + dy, z, r < 1.6 ? 0xfff2b0 : dy < -1 ? 0xd8741a : accent, true);
    }
    // Lashes of ochre are painted round it, and a ring of copper nails holds the brand to the hide.
    const half = Math.round(TOP + (BOT - TOP) * Math.pow(18 / LEN, 0.8));
    const face = (x, d) => -1 - Math.round((1 - (x / Math.round(TOP + (BOT - TOP) * Math.pow(d / LEN, 0.8))) ** 2) * 3) - Math.round(Math.sin(x * 0.7) * (0.4 + (d / LEN) * 1.2));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (const r of i % 3 === 0 ? [6, 7, 8, 9] : [6, 7]) {
        const x = Math.round(Math.cos(a) * r), d = 18 - Math.round(Math.sin(a) * r);
        if (Math.abs(x) < half - 1) c.set(x, -d, face(x, d) - 1, r === 9 ? 0xf0a060 : J(hash3(x, d, 0, 48) < 0.3 ? 0x8a4424 : 0xd8741a, x, d, 0, 49, 0.03));
      }
    }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
      const t = i / 11, r = t < 0.5 ? 1 : 0;
      const x = s * (TOP - 1 + Math.sin(t * Math.PI) * 3), y = 1 - i, z = -3 - Math.round(Math.sin(t * Math.PI) * 2);
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) c.set(x + dx, y, z + dz, i < 2 ? 0xc8703a : i > 9 ? 0xfffaea : J(0xefe6cc, i, dx, dz, 46, 0.03));
    }
  }
  return c.done();
}
