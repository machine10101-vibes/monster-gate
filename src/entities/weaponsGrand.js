/**
 * Grandiose's weapon set: the tide dragon's craftable weapons, each built from his parts. Teal and deep-blue tide
 * scale, silver edges, pearly nacre crown spikes, pink coral claws, sea-green fin membrane, glowing abyssal pearls
 * and channels of living water.
 *
 * The shared blade, bow and crossbow builders in weaponModels.js lay down the base form in the tide theme; each
 * builder here then sculpts the Grandiose detail on top (fins, coral spurs, nacre spikes, pearls, water channels).
 * The trident, staff and wand are sculpted from scratch.
 */
import { J, lerp, mix } from './monsterKit.js';

export const TIDE = {
  deep: 0x08243a,
  scaleLo: 0x0d3f58,
  scale: 0x14697c,
  scaleHi: 0x2aa2a8,
  steel: 0x8fc4cc,
  silver: 0xc4d4dc,
  silverHi: 0xf0f7fa,
  nacre: 0xe6eef0,
  nacreHi: 0xf8e6f2,
  nacreLo: 0xa8c4cc,
  coral: 0xe8707e,
  coralHi: 0xffa0a6,
  coralLo: 0xb4435a,
  hide: 0x123044,
  mem: 0x2f9e8a,
  memHi: 0x86e2c4,
  // Saturated: unlit glow is tone mapped.
  water: 0x10b8e8,
  glow: 0x28e0ff,
  glowHi: 0xb6faff,
  pearl: 0xeafcff,
};

/** The tide theme for the shared weapon builders. */
export const TIDE_THEME = {
  wrap: TIDE.scale, wrapLo: TIDE.scaleLo, wrapHi: TIDE.scaleHi, blade: TIDE.steel, edge: TIDE.silverHi, dark: TIDE.deep,
  guard: TIDE.silver, guardHi: TIDE.coral, glow: TIDE.glow, glow2: TIDE.glowHi, wood: TIDE.coralLo, string: TIDE.memHi,
  membrane: TIDE.mem, membraneHi: TIDE.memHi, claw: TIDE.nacre, horn: TIDE.nacre, hornDark: TIDE.coralLo,
};

const P = TIDE;

/** A tapered line of balls from a to b; `col(t, x, y, z)` colours it and `glow(t)` lights it. */
function line(K, c, a, b, r0, r1, col, glow = () => false) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    K.ball(c, p[0], p[1], p[2], lerp(r0, r1, t), (x, y, z) => col(t, x, y, z), glow(t));
  }
}

/** A curved nacre crown spike from base along a bend. */
function crownSpike(K, c, base, dir, len, r0, seed = 300) {
  const pts = [];
  for (let k = 0; k <= len; k++) {
    const t = k / len;
    pts.push([base[0] + dir[0] * k + dir[3] * t * t * len * 0.3, base[1] + dir[1] * k, base[2] + dir[2] * k]);
  }
  for (let k = 0; k < pts.length; k++) {
    const t = k / (pts.length - 1);
    K.ball(c, pts[k][0], pts[k][1], pts[k][2], lerp(r0, 0.55, t ** 0.85), (x, y, z) =>
      J(t > 0.82 ? P.silverHi : (k & 3) === 3 ? P.nacreLo : t > 0.5 ? P.nacreHi : P.nacre, x, y, z, seed, 0.03));
  }
}

/** A flat fin membrane in the x/z plane between bony rays from a root, sea-green with lighter veins. */
function fin(c, x0, z0, rays, y = 0, thick = 1) {
  for (let i = 0; i < rays.length - 1; i++) {
    const [ax, az] = rays[i];
    const [bx, bz] = rays[i + 1];
    const steps = 30;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      for (let v = 0; v <= 1.0001; v += 0.04) {
        const ex = lerp(ax, bx, v);
        const ez = lerp(az, bz, v);
        // A shallow scallop between rays.
        const sc = 1 - 0.18 * Math.sin(v * Math.PI) * u;
        const x = Math.round(x0 + ex * u * sc);
        const z = Math.round(z0 + ez * u * sc);
        const edge = v < 0.06 || v > 0.94;
        const col = edge ? P.nacre : u > 0.9 ? P.memHi : mix(P.mem, P.memHi, u * 0.6);
        for (let k = 0; k < thick; k++) c.set(x, y + k, z, J(col, x, y, z, 310, 0.04));
      }
    }
  }
}

/** Coral growth: a cluster of knobbly pink branches. */
function coral(K, c, x, y, z, s = 1, seed = 320) {
  const tips = [[1.4, 0, 1.6], [-1.2, 0.6, 1.8], [0.4, -1.2, 2.2], [-0.4, 1.3, 1]];
  for (const [dx, dy, dz] of tips) {
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      K.ball(c, x + dx * s * t * 2, y + dy * s * t * 2, z + dz * s * t * 2, lerp(1.4, 0.7, t) * s, (xx, yy, zz) =>
        J(t > 0.75 ? P.coralHi : (k & 1) ? P.coralLo : P.coral, xx, yy, zz, seed, 0.05));
    }
  }
}

/** A glowing water channel straight up z on the blade face (both faces). */
function channel(c, x, z0, z1, ys) {
  for (let z = z0; z <= z1; z++) {
    const wob = Math.round(Math.sin(z * 0.35) * 0.7);
    for (const y of ys) c.set(x + wob, y, z, (z & 3) === 0 ? P.glowHi : P.glow, true);
  }
}

/** An abyssal pearl: a glowing sphere, white at the heart. */
function pearl(K, c, x, y, z, r) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => (d < 0.45 ? P.pearl : d < 0.8 ? P.glowHi : P.glow), true);
}

/* ------------------------------- swords ------------------------------- */

function grandSword(K) {
  const T = K.THEMES.tide;
  return K.sword(T, {
    guardHalf: 10, sweep: 6, cap: 'fang', gem: P.pearl, pgem: P.glow,
    b: { z1: 94, w0: 10, curve: 10, exp: 2, fuller: 'glow', glowEvery: 3, serr: 0, tip: 0.7 },
    after(c) {
      // Fin guards sweeping back off the cross-guard, and coral spurs at its tips.
      fin(c, 0, 13, [[-12, -4], [-15, 4], [-12, 9]], 0);
      fin(c, 0, 13, [[12, -4], [15, 4], [12, 9]], 0);
      coral(K, c, -9, 0, 12, 0.7);
      coral(K, c, 9, 0, 12, 0.7, 321);
      pearl(K, c, 0, 0, 12, 2.2);
    },
  });
}

function grandGreatsword(K) {
  const T = K.THEMES.tide;
  return K.sword(T, {
    g0: -10, g1: 28, gr: 2.4, guardHalf: 16, sweep: 7, cap: 'fang', pommel: 'claw', gem: P.pearl, pgem: P.glow,
    b: { z1: 126, w0: 15, curve: 6, exp: 2.2, fuller: 'glow', glowEvery: 3, serr: 4, tip: 0.78 },
    after(c) {
      pearl(K, c, 0, 0, 31, 3.2);
      // Nacre crown spikes rising from the guard, like Grandiose's back.
      for (const d of [-1, 1]) {
        crownSpike(K, c, [d * 8, 0, 33], [d * 0.35, 0, 1, d * 0.4], 14, 2, 301);
        crownSpike(K, c, [d * 14, 0, 31], [d * 0.6, 0, 0.9, d * 0.5], 10, 1.6, 302);
        fin(c, d * 4, 29, [[d * 8, -10], [d * 16, -6], [d * 18, 2]], 0);
      }
      // A second water channel on each face, beside the fuller.
      channel(c, -4, 40, 108, [-2, 1]);
      channel(c, 4, 40, 108, [-2, 1]);
      for (let z = 6; z <= 24; z += 6) coral(K, c, 0, 0, z, 0.35, 322 + z);
    },
  });
}

function grandDual(K) {
  const T = K.THEMES.tide;
  return K.sword(T, {
    g0: -4, g1: 8, gr: 1.8, guardHalf: 8, sweep: 5, cap: 'fang', pommel: 'ball', pgem: P.glow,
    b: { z1: 64, w0: 7, curve: 16, exp: 1.6, tip: 0.5, thick: 2, fuller: 'glow', glowEvery: 3 },
    after(c) {
      // A hooked coral claw at the back of each blade, and a small fin guard.
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        K.ball(c, -6 - t * 5, 0, 44 + t * 6 - t * t * 8, lerp(1.6, 0.6, t), (x, y, z) => J(t > 0.7 ? P.coralHi : P.coral, x, y, z, 330, 0.05));
      }
      fin(c, 0, 9, [[-6, -2], [-9, 4], [-6, 8]], 0);
      pearl(K, c, 0, 0, 10, 1.6);
    },
  });
}

/* ------------------------------- trident ------------------------------ */

function grandSpear(K) {
  const T = K.THEMES.tide;
  const c = K.ctx();
  // A pale coral haft, wrapped in tide scale at the grips, banded in silver.
  K.haft(c, T, -30, 100, 2, P.coralLo, 0);
  K.wrapRod(c, T, -6, 30, 2.3);
  K.wrapRod(c, T, 56, 70, 2.3);
  for (const z of [-6, 30, 46, 56, 70, 86]) K.ringAt(c, z, 2.4, P.silver, z & 3);
  K.pommelAt(c, T, -30, 'ball', P.glow);
  for (const z of [-14, 40, 78]) coral(K, c, 2, 0, z, 0.5, 340 + z);
  // The socket: a silver collar with a pearl on each face.
  K.rod(c, 96, 104, 3.6, (x, y, z) => J(z === 100 ? P.silverHi : P.silver, x, y, z, 341, 0.04));
  pearl(K, c, 0, 3.4, 100, 1.6);
  pearl(K, c, 0, -3.6, 100, 1.6);
  // Cross-bar the side prongs spring from.
  line(K, c, [-12, 0, 106], [12, 0, 106], 2.2, 2.2, (t, x, y, z) => J(Math.abs(t - 0.5) > 0.42 ? P.silverHi : P.nacre, x, y, z, 342, 0.03));
  // Centre prong: long, tapering, with a glowing channel up its face.
  for (let z = 104; z <= 154; z++) {
    const t = (z - 104) / 50;
    const w = t < 0.8 ? lerp(3.4, 2.4, t / 0.8) : lerp(2.4, 0, (t - 0.8) / 0.2) + (t < 0.86 ? 1.6 : 0);
    for (let x = -Math.ceil(w); x < Math.ceil(w); x++) for (let y = -1; y < 1; y++) {
      if (Math.abs(x + 0.5) > w) continue;
      const rim = Math.abs(x + 0.5) > w - 1;
      c.set(x, y, z, J(rim ? P.silverHi : t > 0.9 ? P.silverHi : P.nacre, x, y, z, 343, 0.03));
    }
  }
  channel(c, 0, 108, 140, [-2, 1]);
  // Side prongs: curve out, then up, each with a barb.
  for (const d of [-1, 1]) {
    for (let k = 0; k <= 30; k++) {
      const t = k / 30;
      const x = d * (12 + Math.sin(t * 1.3) * 3);
      const z = 106 + t * 32;
      K.ball(c, x, 0, z, lerp(2.1, 0.6, t ** 1.2), (xx, yy, zz) => J(t > 0.84 ? P.silverHi : (k & 3) === 3 ? P.nacreLo : P.nacre, xx, yy, zz, 344, 0.03));
    }
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      K.ball(c, d * (13 - t * 4), 0, 128 - t * 5, lerp(1.2, 0.5, t), P.silverHi);
    }
    // Fin membrane streaming below the head.
    fin(c, d * 3, 92, [[d * 8, 12], [d * 12, -2], [d * 9, -14]], 0);
  }
  return c.done();
}

/* ------------------------------- scythe ------------------------------- */

function grandScythe(K) {
  return K.scythe(K.THEMES.tide, {
    after(c) {
      // A fin membrane flag below the blade, coral at the collar, a pearl at the heel and a crown spike on the back.
      fin(c, 2, 74, [[10, 2], [12, -10], [8, -18]], 0);
      coral(K, c, 0, 0, 66, 0.55, 385);
      pearl(K, c, 0, 0, 90, 2.4);
      crownSpike(K, c, [-3, 0, 90], [-0.5, 0, 0.85, -0.3], 10, 1.6, 386);
    },
  });
}

/* ---------------------------- staff and wand -------------------------- */

/** A swirl of glowing water: a two-armed spiral round (0, 0, zc). */
function whirl(K, c, zc, r0, r1, turns, h, n = 80) {
  for (const arm of [0, Math.PI]) {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = arm + t * turns * Math.PI * 2;
      const r = lerp(r1, r0, t);
      K.ball(c, Math.cos(a) * r, Math.sin(a) * r, zc - h / 2 + t * h, lerp(1.4, 0.7, t), t > 0.7 ? P.glowHi : P.water, true);
    }
  }
}

function grandStaff(K) {
  const T = K.THEMES.tide;
  const c = K.ctx();
  K.haft(c, T, -14, 82, 2, P.coralLo, 0);
  K.wrapRod(c, T, -6, 24, 2.2);
  for (const z of [-6, 24, 44, 62, 80]) K.ringAt(c, z, 2.3, P.silver, z & 3);
  K.pommelAt(c, T, -14, 'ball', P.glow);
  for (const z of [34, 54, 70]) coral(K, c, -2, 0, z, 0.5, 350 + z);
  K.rod(c, 80, 88, 3.4, (x, y, z) => J(z === 84 ? P.silverHi : P.silver, x, y, z, 351, 0.04));
  // A cage of nacre spikes curling up round the swirl.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let k = 0; k <= 28; k++) {
      const t = k / 28;
      const r = 4 + Math.sin(t * Math.PI * 0.9) * 9;
      K.ball(c, ca * r, sa * r, 88 + t * 34, lerp(1.8, 0.55, t), (x, y, z) => J(t > 0.86 ? P.silverHi : (k & 3) === 3 ? P.nacreLo : P.nacre, x, y, z, 352, 0.03));
    }
  }
  whirl(K, c, 106, 2, 8, 1.6, 14);
  pearl(K, c, 0, 0, 106, 4.2);
  return c.done();
}

function grandWand(K) {
  const T = K.THEMES.tide;
  const c = K.ctx();
  K.wrapRod(c, T, -6, 20, 1.8);
  K.ringAt(c, -6, 1.8, P.silver, 1);
  K.ringAt(c, 20, 1.8, P.silver, 2);
  K.pommelAt(c, T, -7, 'ball', P.glow);
  // Slender coral shaft with a few knobs.
  for (let z = 21; z <= 52; z++) {
    const t = (z - 21) / 31;
    K.ball(c, Math.sin(t * 2.4) * 1.5, 0, z, lerp(1.7, 1, t), (x, y, zz) => J((z % 6) === 0 ? P.coralHi : P.coral, x, y, zz, 360, 0.05));
  }
  for (const z of [30, 41]) coral(K, c, 1, 0, z, 0.35, 361 + z);
  // Three nacre claws holding the droplet.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const r = 1 + Math.sin(t * Math.PI) * 4;
      K.ball(c, Math.cos(a) * r, Math.sin(a) * r, 52 + t * 12, lerp(1, 0.5, t), t > 0.8 ? P.silverHi : P.nacre);
    }
  }
  // The droplet of the deep: round below, drawn to a point above.
  for (let z = 52; z <= 66; z++) {
    const t = (z - 52) / 14;
    const r = t < 0.5 ? Math.sin((t / 0.5) * Math.PI / 2) * 3.6 : lerp(3.6, 0.4, (t - 0.5) / 0.5);
    K.ball(c, 0, 0, z, r, (x, y, zz, d) => (d < 0.5 ? P.pearl : d < 0.8 ? P.glowHi : P.glow), true, 0.5);
  }
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Fin membrane hanging between the bow's grip and limbs, and coral at the nocks. */
function bowFins(K, L) {
  return (c) => {
    for (const d of [-1, 1]) {
      // Bow limbs run along y; fins hang off the belly (toward -z) for a stretch of each limb.
      for (let s = 8; s < L * 0.6; s++) {
        const y = d * s;
        const depth = Math.round(4 * Math.sin(((s - 8) / (L * 0.6 - 8)) * Math.PI));
        for (let k = 1; k <= depth; k++) c.set(0, y, 2 + k, J(k === depth ? P.memHi : P.mem, 0, y, k, 370, 0.04));
      }
      coral(K, c, 0, d * (L - 2), 0, 0.4, 371 + d);
      crownSpike(K, c, [0, d * (L * 0.45), 2], [0, d * 0.25, 0.9, 0], 7, 1.2, 372);
    }
    pearl(K, c, 0, 0, 3, 1.6);
  };
}

function grandShortbow(K) {
  return K.bow(K.THEMES.tide, { L: 32, D: 14, recurve: 5, style: 'dark', grip: 5, after: bowFins(K, 32) });
}

function grandBow(K) {
  return K.bow(K.THEMES.tide, { L: 46, D: 22, recurve: 7, style: 'dark', after: bowFins(K, 46) });
}

function grandCrossbow(K) {
  return K.crossbow(K.THEMES.tide, 'dark', (c) => {
    pearl(K, c, 0, 3, 18, 1.8);
    for (const z of [0, 12]) coral(K, c, 0, -3, z, 0.4, 380 + z);
  });
}

export function grandWeapons(K) {
  return {
    grandsword: () => grandSword(K),
    grandgreatsword: () => grandGreatsword(K),
    granddual: () => grandDual(K),
    grandspear: () => grandSpear(K),
    grandscythe: () => grandScythe(K),
    grandstaff: () => grandStaff(K),
    grandwand: () => grandWand(K),
    grandshortbow: () => grandShortbow(K),
    grandbow: () => grandBow(K),
    grandcrossbow: () => grandCrossbow(K),
  };
}
