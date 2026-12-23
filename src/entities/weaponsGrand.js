/**
 * Grandiose's weapon set: the tide dragon's craftable weapons, each built from his parts. Teal and deep-blue tide
 * scale, silver edges, pearly nacre crown spikes, pink coral claws, sea-green fin membrane, glowing abyssal pearls
 * and channels of living water.
 *
 * The shared blade, bow and crossbow builders in weaponModels.js lay down the base form in the tide theme; each
 * builder here then sculpts the Grandiose detail on top (fins, coral spurs, nacre spikes, pearls, water channels).
 * The trident, staff and wand are sculpted from scratch.
 */
import { J, lerp, mix, hash3, curve, tube, scaleCol } from './monsterKit.js';
import { HILT, prof, ramp, outline, shape, emboss, bar, any } from './greatswordKit.js';
import { shaft, staffGrip, band, orb, motes } from './staffKit.js';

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


/** An abyssal pearl: a glowing sphere, white at the heart. */
function pearl(K, c, x, y, z, r) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => (d < 0.45 ? P.pearl : d < 0.8 ? P.glowHi : P.glow), true);
}

/* ------------------------------- swords ------------------------------- */


/**
 * Leviathan Greatsword: a broad blade shaped like a breaking wave. Tide scale darkens toward the back, the
 * cutting edge is a band of nacre that shifts colour along its length, living water winds down the fuller, and
 * an abyssal pearl sits in a coral claw between two webbed fins.
 */
function grandGreatsword(K) {
  const c = K.ctx();
  const G = HILT.guard + 2;
  const NACRE = [[0, 0xb9ccd2], [0.25, 0xd88cb4], [0.5, 0x9c98dc], [0.75, 0x7cd0b4], [1, 0xb9ccd2]];
  K.rod(c, HILT.grip0, HILT.grip1, 2.3, (x, y, z) => scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 2, z, 2, 340));
  for (const z of [HILT.grip0, HILT.grip1]) K.rod(c, z, z, 2.75, (x, y, zz) => J(P.silver, x, y, zz, 341, 0.04));
  K.rod(c, HILT.riser, HILT.riser + 1, 2.75, (x, y, z) => J(z === HILT.riser ? P.steel : P.silver, x, y, z, 342, 0.04));
  // Pommel: a tail fluke, with a small pearl caught in the fork.
  emboss(c, shape([-8, 7, -28, -18], any(bar(0, -19.5, -5.6, -26, 2.3, 0.9), bar(0, -19.5, 5.6, -26, 2.3, 0.9))), {
    layers: (p) => (p.d < 0.9 ? 2 : 4),
    paint: (p) => J(p.d < 0.9 ? (p.pz < -24 ? P.nacre : P.scaleHi) : p.pz < -24.5 ? P.mem : P.scale, p.x, p.y, p.z, 343, 0.04),
  });
  pearl(K, c, 0, 0, -22.4, 1.7);
  // Guard: webbed fins on nacre rays, a crown spike rising beside the blade, and the pearl in its coral claw.
  K.rod(c, HILT.guard, HILT.blade - 1, 3.1, (x, y, z) => J(z === HILT.guard || z === HILT.blade - 1 ? P.silver : P.scale, x, y, z, 344, 0.04));
  for (const d of [-1, 1]) {
    fin(c, d * 3, G, [[d * 10, -3], [d * 15, 1], [d * 14, 6], [d * 8, 9]], -1, 2);
    line(K, c, [d * 3, 0, G], [d * 13, 0, G - 3], 1.7, 0.7, (t, x, y, z) => J(t > 0.8 ? P.silverHi : P.nacre, x, y, z, 345, 0.03));
    crownSpike(K, c, [d * 5, 0, G + 2], [d * 0.42, 0, 1, d * 0.5], 11, 1.9, 301);
  }
  pearl(K, c, 0, 0, G, 3.7);
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const prong = (t) => {
      const a = 0.35 + t * 1.75;
      return [dx * 2.83 * Math.sin(a), dy * 2.83 * Math.sin(a), G - 4 * Math.cos(a)];
    };
    tube(c, curve(prong, 8), (t) => lerp(1.15, 0.55, t), (t, q, x, y, z) => J(t > 0.75 ? P.coralHi : P.coral, x, y, z, 346, 0.05));
  }

  const z0 = HILT.blade + 1;
  const z1 = 126;
  const right = prof([0, 3.4], [0.05, 7.2], [0.35, 8.2], [0.7, 9.4], [0.88, 7], [1, 0.4]);
  const left = prof([0, 3.4], [0.05, 6], [0.5, 6.2], [0.8, 5.4], [1, 0.2]);
  const bend = (t) => -2.5 * Math.sin(t * Math.PI) + 5 * t ** 3;
  /** Where the water runs, measured from the centreline. */
  const flow = (z) => -0.8 + 1.5 * Math.sin((z - z0) * 0.15);
  const water = (p) => {
    if (p.t < 0.06 || p.t > 0.8) return 0;
    const a = Math.abs(p.off - flow(p.z));
    const w = p.t > 0.66 ? lerp(1.3, 0.5, (p.t - 0.66) / 0.14) : 1.3;
    return a < w ? 1 : a < w + 1 ? 2 : 0;
  };
  emboss(c, outline({ z0, z1, right, left, bend }), {
    layers: (p) => (p.d < 1.1 ? 2 : water(p) === 1 ? 4 : p.d < 2.6 ? 4 : 6),
    paint: (p) => {
      const { x, y, z, d, side, off } = p;
      if (side > 0 && d < 1.1) return J(P.silverHi, x, y, z, 347, 0.02);
      if (side < 0 && d < 1.1) return J(P.steel, x, y, z, 348, 0.03);
      const W = water(p);
      if (W === 1) {
        if (!(p.top || p.bot)) return P.scaleLo;
        // Brightest on the crest of every bend.
        const crest = Math.abs(Math.sin((z - z0) * 0.15)) > 0.93;
        return { c: crest ? P.glowHi : Math.abs(off - flow(z)) > 0.7 || (z & 3) === 0 ? P.water : P.glow, g: true };
      }
      if (W === 2) return J(P.deep, x, y, z, 349, 0.04);
      const f = (off + p.wl) / (p.wl + p.wr);
      if (f > 0.72) return J(ramp(NACRE, ((((z + off * 2.4) / 22) % 1) + 1) % 1), x, y, z, 350, 0.025);
      if (f > 0.67) return J(P.silver, x, y, z, 354, 0.03);
      return scaleCol(mix(P.deep, P.scaleLo, 0.3 + f * 0.7), mix(P.scaleLo, P.scale, Math.min(1, 0.2 + f)), mix(P.scaleLo, P.scale, Math.min(1, 0.7 + f)), x + 30, y, z, 5, 351);
    },
  });
  // Crown spikes barb the back, hooking up toward the point, and coral has taken hold at the root.
  for (const [t, len] of [[0.28, 9], [0.46, 11], [0.64, 9]]) crownSpike(K, c, [bend(t) - left(t) + 1.2, 0, z0 + t * (z1 - z0)], [-0.72, 0, 0.7, 0.5], len, 2, 352);
  coral(K, c, bend(0.05) - 5.4, 0, z0 + 4, 0.5, 353);
  return c.done();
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

/**
 * Riptide Staff: a shaft of living coral under a cage of five nacre spikes. Inside the cage a ball of sea water
 * turns, a spout winds up out of it, and an abyssal pearl rides the top of the spout. Fins flare at the collar.
 */
function grandStaff(K) {
  const c = K.ctx();
  const silver = (seed, hi = false) => (x, y, z) => J(hi ? P.silverHi : P.silver, x, y, z, seed, 0.04);
  const reef = (x, y, z) => {
    const h = hash3(x >> 1, y >> 1, z >> 1, 353);
    return J(h < 0.22 ? P.coralHi : h < 0.62 ? P.coral : P.coralLo, x, y, z, 354, 0.05);
  };
  // Foot: a silver shoe with three prongs round a small pearl.
  shaft(c, -16, -13, prof([0, 2.4], [0.5, 3.2], [1, 2.6]), silver(355));
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.4;
    tube(c, curve((t) => [Math.cos(a) * (2.6 - t * 1.2), Math.sin(a) * (2.6 - t * 1.2), -16 - t * 6], 6), (t) => lerp(1.1, 0.5, t), (t, d, x, y, z) => silver(356, t > 0.7)(x, y, z));
  }
  pearl(K, c, 0, 0, -18.5, 2);
  // Coral shaft: knobbled, never quite straight-sided.
  shaft(c, -12, 85, (f) => 2 + 0.32 * Math.sin(f * 61) * Math.sin(f * 23) + (f > 0.9 ? (f - 0.9) * 8 : 0), reef);
  staffGrip(c, { wrap: (x, y, z) => scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 2, z, 2, 357), ferrule: P.silver, riser: P.silverHi });
  // Silver bands set with pearls, and coral budding off the shaft between them.
  for (const z of [36, 54, 72]) band(c, z, 2.1, P.silver, { h: 2, studs: 4, stud: { c: P.pearl, g: true }, seed: 358 });
  for (const [x, y, z, s] of [[2, 0, 42, 0.6], [-2, 1, 48, 0.5], [0, -2, 60, 0.6], [-2, -1, 65, 0.5], [2, 1, 77, 0.55]]) coral(K, c, x, y, z, s, 350 + z);
  // Collar: a silver cup, a ring of coral, and a fin flaring to either side.
  shaft(c, 82, 91, prof([0, 2.9], [0.3, 3.6], [0.6, 3.3], [1, 4.6]), (x, y, z) => silver(351, z === 85 || z === 91)(x, y, z));
  for (const dir of [-1, 1]) fin(c, dir * 3, 84, [[dir * 5, 12], [dir * 13, 8], [dir * 13, -3]], -1, 2);
  for (let i = 0; i < 4; i++) coral(K, c, Math.cos(i * 1.571 + 0.785) * 4.2, Math.sin(i * 1.571 + 0.785) * 4.2, 91, 0.5, 359 + i);
  // The cage: five nacre spikes curling up and closing overhead.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.31;
    for (let k = 0; k <= 60; k++) {
      const t = k / 60;
      const r = 4.2 + Math.sin(t * Math.PI * 0.88) * 10.4;
      K.ball(c, Math.cos(a) * r, Math.sin(a) * r, 90 + t * 37, lerp(2.1, 0.55, t ** 0.9), (x, y, z) => J(t > 0.88 ? P.silverHi : (k % 7) === 6 ? P.nacreLo : t > 0.5 ? P.nacreHi : P.nacre, x, y, z, 352, 0.03));
    }
  }
  // The water: a turning ball, a spout rising off it, the pearl on top.
  orb(c, [0, 0, 105], 6.8, [P.glowHi, P.glow, P.water, 0x0c82d0], { kind: 'swirl', arms: 2, twist: 5, seed: 360 });
  whirl(K, c, 117, 1.6, 7.6, 1.5, 15, 110);
  pearl(K, c, 0, 0, 126.5, 2.9);
  motes(c, [0, 0, 116], 9, 14, 12, [P.glowHi, P.glow], 361, 0.4);
  return c.done();
}


/* ----------------------------- bows ---------------------------------- */


export function grandWeapons(K) {
  return {
    grandgreatsword: () => grandGreatsword(K),
    grandstaff: () => grandStaff(K),
  };
}
