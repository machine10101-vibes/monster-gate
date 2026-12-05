/**
 * Grimthresh, the Wicker Harvester's weapon set, each piece made from the harvest colossus and his Strawlings: rusted
 * scythe iron honed to a pale, keen edge, hafts of old ash wound in harvest twine, tufts of straw, woven wicker cages
 * round coals from his burning ribcage, carved gourd lanterns and the black feathers of the crows that nest in him.
 *
 * Also his two rare drops: his own Scythe and the Lantern of the Last Sheaf (a necklace).
 */
import { GRIM as P } from '../data/grimthresh.js';
import { J, lerp, shade, hash3, vnoise, sweep, curve, tube, horn, bowShape, crossbowShape, pathBlade } from './monsterKit.js';
import { HILT } from './greatswordKit.js';

/** The Grimthresh theme for the shared weapon builders (hammer grips, shield and book bases). */
export const GRIM_THEME = {
  wrap: P.twine, wrapLo: P.twineLo, wrapHi: P.twineHi, blade: P.iron, edge: P.edge, dark: P.ironLo,
  guard: P.wicker, guardHi: P.wickerHi, glow: P.ember, glow2: P.flameHi, wood: P.wood, string: P.twineHi,
  membrane: P.coat, membraneHi: P.coatHi, claw: P.rust, horn: P.ironMid, hornDark: P.iron,
};

export const G_TINE = { root: P.rustLo, body: P.iron, tip: P.ironHi };
export const G_FIRE = { core: P.flameCore, mid: P.flameHi, skin: P.flame };

/** Rusted iron: grey-brown plate blooming with rust in patches, pitted dark. */
export function rustIron(x, y, z, seed = 3000) {
  const n = vnoise(x * 0.22, y * 0.5, z * 0.16, seed);
  if (n > 0.64) return J(n > 0.74 ? P.rustHi : P.rust, x, y, z, seed + 1, 0.05);
  if (n < 0.24) return J(P.rustLo, x, y, z, seed + 2, 0.05);
  const h = hash3(x, y, z >> 1, seed + 3);
  return J(h > 0.85 ? P.ironMid : h < 0.15 ? P.ironLo : P.iron, x, y, z, seed + 4, 0.04);
}

/** Old ash wood: grain running along z, darker in the knots. */
export function ashWood(x, y, z, seed = 3010) {
  const g = Math.sin(x * 1.7 + y * 0.9 + z * 0.12 + hash3(x, y, 0, seed) * 2);
  return J(g > 0.7 ? P.woodHi : g < -0.6 ? P.woodLo : P.wood, x, y, z, seed + 1, 0.04);
}

/** Harvest twine wound round a grip: two strands crossing diagonally. */
const twine = (x, y, z, seed = 3020) => {
  const a = Math.atan2(y + 0.5, x + 0.5);
  const s = ((Math.round(z + a * 1.6) % 4) + 4) % 4;
  return J(s === 0 ? P.twineLo : s === 2 ? P.twineHi : P.twine, x, y, z, seed, 0.04);
};

/** A grip of ash bound in twine, a band of rusted iron at each end. */
function twineGrip(K, c, z0, z1, r, seed = 3030) {
  K.rod(c, z0, z1, r, (x, y, z) => twine(x, y, z, seed));
  for (const z of [z0, z1]) K.rod(c, z, z, r + 0.4, (x, y, zz) => rustIron(x, y, zz, seed + 1));
}

/** A long ash haft with iron collars every `every` voxels. */
function ashHaft(K, c, z0, z1, r, seed = 3040, every = 0) {
  K.rod(c, z0, z1, r, (x, y, z) => (every && ((z - z0) % every) < 2 ? rustIron(x, y, z, seed + 1) : ashWood(x, y, z, seed)));
}

/** A bead of coal from his ribcage: glowing, with a skin of dark ash. */
function ember(K, c, x, y, z, r = 1.8) {
  K.ball(c, x, y, z, r, (xx, yy, zz, d) => (d < 0.45 ? P.flameCore : d < 0.75 ? P.flameHi : P.flame), true);
}

/**
 * A little woven wicker cage round a burning coal, centred on p, radius r along x/y and h tall along z. The withies
 * spiral in two directions so the lattice reads; the coal glows through the gaps.
 */
export function wickerCage(c, p, r, h, seed = 3050, coal = true) {
  const R = Math.ceil(r) + 1;
  const H = Math.ceil(h) + 1;
  for (let k = -H; k <= H; k++)
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const q = [i + 0.5, j + 0.5, k + 0.5];
        const e = Math.hypot(q[0] / r, q[1] / r, q[2] / h);
        if (e > 1) continue;
        const x = Math.floor(p[0] + i);
        const y = Math.floor(p[1] + j);
        const z = Math.floor(p[2] + k);
        if (e > 0.78) {
          const a = Math.atan2(q[1], q[0]);
          const s1 = ((Math.round(a * 4 / Math.PI + q[2] * 0.55) % 3) + 3) % 3;
          const s2 = ((Math.round(a * 4 / Math.PI - q[2] * 0.55) % 3) + 3) % 3;
          if (s1 && s2) continue;
          c.set(x, y, z, J(!s1 && !s2 ? P.wickerLo : s1 ? P.wickerHi : P.wicker, x, y, z, seed, 0.05));
        } else if (coal && e < 0.55) {
          c.set(x, y, z, e < 0.3 ? P.flameCore : e < 0.45 ? P.flameHi : P.flame, true);
        }
      }
}

/** A straw tuft: strands fanning out from p along dir, pale at the tips. */
function strawTuft(c, p, dir, len, spread, n = 9, seed = 3060) {
  const dl = Math.hypot(...dir) || 1;
  const d = dir.map((v) => v / dl);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash3(i, seed, 0, seed) * 0.6;
    const sx = Math.cos(a) * spread;
    const sy = Math.sin(a) * spread;
    const l = len * (0.7 + hash3(i, 1, seed, seed + 1) * 0.4);
    for (let s = 0; s <= l; s += 0.5) {
      const f = s / l;
      c.set(p[0] + d[0] * s + sx * f, p[1] + d[1] * s + sy * f, p[2] + d[2] * s + (d[2] ? 0 : -f * f * 1.5), f > 0.8 ? P.strawPale : f > 0.4 ? P.strawHi : (i & 1) ? P.straw : P.strawMid);
    }
  }
}

/** A crow feather lying along dir from p, its vane in the plane holding `side`. */
function feather(c, p, dir, side, len, w = 2.2, seed = 3070) {
  const dl = Math.hypot(...dir) || 1;
  const d = dir.map((v) => v / dl);
  for (let s = 0; s <= len; s += 0.5) {
    const f = s / len;
    const ww = Math.sin(Math.min(1, f * 1.2) * Math.PI * 0.5) * w * (1 - f * 0.4);
    for (let q = -ww; q <= ww; q += 0.5) {
      const x = p[0] + d[0] * s + side[0] * q;
      const y = p[1] + d[1] * s + side[1] * q;
      const z = p[2] + d[2] * s + side[2] * q;
      const shaft = Math.abs(q) < 0.5;
      c.set(x, y, z, shaft ? P.beak : J(Math.abs(q) > ww - 0.7 ? P.crowSheen : f > 0.7 ? P.crowHi : P.crow, Math.round(x), Math.round(y), Math.round(z), seed, 0.04));
    }
  }
}

/**
 * A carved gourd lantern at p, r wide, its face (two eyes and a ragged grin) cut through the rind toward +y and
 * glowing from the flame inside.
 */
export function gourdLantern(c, p, r, seed = 3080, face = [0, 1, 0]) {
  const R = Math.ceil(r) + 1;
  const [fx, fy, fz] = face;
  for (let k = -R; k <= R; k++)
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const q = [i + 0.5, j + 0.5, k + 0.5];
        const a = Math.atan2(q[1], q[0]);
        const rib = 1 - Math.abs(Math.cos(a * 4)) * 0.08;
        const e = Math.hypot(q[0] / (r * rib), q[1] / (r * rib), q[2] / (r * 0.82));
        if (e > 1) continue;
        const x = Math.floor(p[0] + i);
        const y = Math.floor(p[1] + j);
        const z = Math.floor(p[2] + k);
        if (e < 0.72) {
          if (e < 0.5) c.set(x, y, z, e < 0.3 ? P.flameCore : P.flameHi, true);
          continue;
        }
        // The face: which way it looks and where on it this voxel sits.
        const out = q[0] * fx + q[1] * fy + q[2] * fz;
        const side = fx ? q[1] : q[0];
        const up = fz ? q[1] : q[2];
        if (out > r * 0.45) {
          const sr = side / r;
          const ur = up / r;
          const eyeHole = Math.abs(Math.abs(sr) - 0.36) < 0.16 && ur > 0.08 && ur < 0.38 - Math.abs(Math.abs(sr) - 0.36);
          const grin = ur < -0.12 && ur > -0.42 + Math.abs(sr) * 0.3 && Math.abs(sr) < 0.56 && !(Math.abs(sr) % 0.3 < 0.08 && ur > -0.22);
          if (eyeHole || grin) { c.set(x, y, z, e > 0.86 ? P.flame : P.flameHi, true); continue; }
        }
        const groove = Math.abs(Math.cos(a * 4)) > 0.9;
        c.set(x, y, z, J(groove ? P.gourdLo : e > 0.9 && hash3(x, y, z, seed) > 0.6 ? P.gourdHi : P.gourd, x, y, z, seed + 1, 0.04));
      }
  // The dried stalk, on the crown (up is +y when the face looks along z, else +z).
  for (let s = 0; s < 3; s++) {
    if (fz) c.set(p[0] + s * 0.4, p[1] + r * 0.82 + s, p[2], s ? P.stalkHi : P.stalk);
    else c.set(p[0] + s * 0.4, p[1], p[2] + r * 0.82 + s, s ? P.stalkHi : P.stalk);
  }
}

/**
 * Paint for a blade of rusted scythe iron: a pale, keen bevel along the cutting edge, rust blooming over the flat
 * and pitted toward the spine.
 */
function ironBlade(p, o = {}) {
  const { seed = 3100, bevel = 2.2, embers = false } = o;
  const { ed, x, y, z, top, bot, u } = p;
  if (ed < 1.1) return J(P.edge, x, y, z, seed, 0.03);
  if (ed < bevel) return J(P.ironHi, x, y, z, seed + 1, 0.04);
  if (embers && u < 0.2 && (top || bot) && z % 9 === 4) return { c: P.flame, g: true };
  const col = rustIron(x, y, z, seed + 2);
  return top || bot ? col : shade(col, 0.88);
}

/* ------------------------------- swords ------------------------------- */

/** Gleaner's Sickle-Sword: a long curved sickle blade of rusted iron, a twine grip and a crow feather at the guard. */
function grimSword(K) {
  const c = K.ctx();
  twineGrip(K, c, -6, 10, 2.1, 3110);
  K.ball(c, 0, 0, -8, 3, (x, y, z) => rustIron(x, y, z, 3111));
  ember(K, c, 0, 0, -10.5, 1.2);
  // A guard of rusted iron bent like a sickle's heel, a coal bound in wicker at the cross.
  K.rod(c, 10, 13, 3.4, (x, y, z) => rustIron(x, y, z, 3112));
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (3 + t * 7), 0, 11.5 - Math.sin(t * Math.PI) * 2 + t * 3], 10), 1.8, 0.6, G_TINE, { ridges: 3, seed: 3113 });
  wickerCage(c, [0, 0, 12], 2.4, 2.2, 3114);
  sweep(c, {
    z0: 14, z1: 96,
    right: (t) => 5.6 * (1 - t ** 2.4) + 0.4,
    left: (t) => 2.4 * (1 - t ** 1.4) + 0.4,
    bend: (t) => 13 * t ** 2.2,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => ironBlade(p, { seed: 3115, embers: true }),
  });
  feather(c, [3, 0, 10], [0.7, 0, -1], [0, 1, 0], 9, 1.6, 3116);
  feather(c, [-3, 0, 10], [-0.7, 0, -1], [0, 1, 0], 8, 1.5, 3117);
  return c.done();
}

/**
 * Harvestfall Greatblade: a broad cleaver of scythe iron on the shared two-handed hilt (greatswordKit HILT), a
 * row of threshing teeth along its back, a coal in a wicker knot at the guard and a pale keen edge down the front.
 */
function grimGreatsword(K) {
  const c = K.ctx();
  // The hilt: ash bound in twine where both fists close, iron at the riser and the ends, nothing wider than the grip.
  K.rod(c, HILT.grip0, HILT.grip1, 2.3, (x, y, z) => twine(x, y, z, 3120));
  for (const z of [HILT.grip0, HILT.grip1, HILT.riser, HILT.riser + 1]) K.rod(c, z, z, 2.75, (x, y, zz) => rustIron(x, y, zz, 3121));
  // The pommel: a coal in a little wicker cage, below the second hand.
  wickerCage(c, [0, 0, HILT.pommel - 3], 3, 3.2, 3122);
  K.rod(c, HILT.pommel - 0, HILT.pommel, 2.75, (x, y, z) => rustIron(x, y, z, 3123));
  // The guard: a bar of iron with sickle hooks curling forward and a wicker knot round a burning coal.
  K.rod(c, HILT.guard, HILT.blade - 1, 3.1, (x, y, z) => rustIron(x, y, z, 3124));
  for (const d of [-1, 1]) {
    horn(c, curve((t) => [d * (3 + t * 11), 0, HILT.guard + 2 + Math.sin(t * 2.6) * 3 + t * 2], 14), 2.2, 0.5, G_TINE, { ridges: 3, seed: 3125 });
  }
  wickerCage(c, [0, 0, HILT.guard + 2.5], 3.6, 3, 3126);
  // The blade: broad and nearly straight, the back stepping in toward a clipped point.
  const z0 = HILT.blade;
  const z1 = 124;
  const right = (t) => (t < 0.82 ? 8.4 - t * 1.2 : (8.4 - 0.82 * 1.2) * (1 - ((t - 0.82) / 0.18) ** 1.1)) + 0.3;
  const left = (t) => (t < 0.7 ? 5.2 : 5.2 * (1 - ((t - 0.7) / 0.3) ** 0.8)) + 0.3;
  sweep(c, {
    z0, z1, right, left,
    bend: (t) => -t * t * 2,
    thick: (t) => Math.round(lerp(7, 3, t)),
    paint: (p) => {
      // A fuller of glowing embers down the flat, as if the iron still remembered the fire.
      if (p.side < 0 && p.u > 0.1 && p.u < 0.45 && p.t > 0.05 && p.t < 0.72 && (p.top || p.bot) && p.z % 8 > 1) return { c: hash3(p.x, p.y, p.z, 3127) < 0.35 ? P.flameHi : P.flame, g: true };
      if (p.side < 0 && p.ed < 1.1) return rustIron(p.x, p.y, p.z, 3128);
      return ironBlade(p, { seed: 3129, bevel: 2.6 });
    },
  });
  // Threshing teeth along the back, like the beater bar of a thresher.
  for (let z = z0 + 6; z <= z0 + 70; z += 7) {
    const t = (z - z0) / (z1 - z0);
    const ex = -t * t * 2 - left(t);
    for (let k = 0; k < 3; k++) for (let q = 0; q < 3 - k; q++) for (const y of [-1, 0]) c.set(Math.round(ex - k - 0.8), y, z + q + k, k > 1 ? P.ironHi : rustIron(0, y, z + q, 3130));
  }
  // Twine bound round the root of the blade with a tuft of straw.
  for (let z = z0; z < z0 + 5; z++) for (const s of [-1, 1]) c.set(s * 9, (z % 2) - 1, z, P.twine);
  strawTuft(c, [-6, 0, z0 + 2], [-0.4, 0, -1], 7, 1.2, 7, 3131);
  return c.done();
}

/** Twin Sickles: a hooked harvest sickle in each hand, rust on the flat, the inside of the hook honed pale. */
function grimDual(K) {
  const c = K.ctx();
  twineGrip(K, c, -4, 8, 1.8, 3140);
  K.ball(c, 0, 0, -6, 2.4, (x, y, z) => ashWood(x, y, z, 3141));
  K.rod(c, 9, 11, 2.8, (x, y, z) => rustIron(x, y, z, 3142));
  ember(K, c, 0, 2.2, 10, 1.1);
  const o = { x0: 0, z0: 12, a0: 0.25, len: 56, turn: 2.6, side: 1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(4, 2, f)),
    width: (f) => 4.6 * (1 - f ** 1.8) + 0.6,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot } = p;
      if (ed < 1.1) return J(f > 0.85 ? P.edge : P.ironHi, x, y, z, 3143, 0.03);
      const col = rustIron(x, y, z, 3144);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  feather(c, [0, 0, -7], [0.3, 0, -1], [1, 0, 0], 7, 1.4, 3145);
  return c.done();
}

/* ------------------------------- polearms ------------------------------ */

/** Hayfork Pike: three long rusted tines off an iron fork, the middle one longest, a straw collar under them. */
function grimSpear(K) {
  const c = K.ctx();
  ashHaft(K, c, -30, 104, 2, 3150, 34);
  twineGrip(K, c, -6, 30, 2.3, 3151);
  K.ball(c, 0, 0, -31, 3, (x, y, z) => rustIron(x, y, z, 3152));
  // The fork: an iron yoke across the head of the haft.
  for (let z = 100; z <= 106; z++) for (let x = -11; x <= 10; x++) for (const y of [-2, -1, 0, 1]) {
    const yo = Math.abs(x + 0.5) * 0.35 + (z - 100) * 0.0;
    if (z - 100 < yo * 0.6 - 1) continue;
    c.set(x, y, z, rustIron(x, y, z, 3153));
  }
  for (const [x, len] of [[-9, 40], [0, 54], [9, 40]]) {
    tube(c, curve((t) => [x * (1 - t * 0.15), 0, 106 + t * len], len), (t) => lerp(1.9, 0.55, t ** 1.2), (t, d, xx, yy, zz) => (t > 0.86 ? P.edge : t > 0.7 ? P.ironHi : rustIron(xx, yy, zz, 3154)));
  }
  // A collar of straw and twine round the socket, a crow feather streaming below.
  for (let z = 92; z <= 99; z++) K.rod(c, z, z, 3.2 + (z % 2) * 0.3, (x, y, zz) => (z === 92 || z === 99 ? P.twineLo : (x + y + zz) % 3 ? P.straw : P.strawHi));
  strawTuft(c, [0, 0, 93], [0, 0, -1], 9, 2.6, 12, 3155);
  feather(c, [3, 0, 90], [0.25, 0, -1], [0, 1, 0], 12, 2, 3156);
  return c.done();
}

/** Gleaning Scythe: a curved scythe blade of rusted iron on an ash snath with a twine-bound nib halfway up. */
function grimScythe(K) {
  const c = K.ctx();
  ashHaft(K, c, -14, 94, 2.1, 3160);
  twineGrip(K, c, -10, 20, 2.3, 3161);
  twineGrip(K, c, 42, 52, 2.3, 3162);
  // The nib: a peg handle standing off the snath.
  tube(c, curve((t) => [t * 8, 0, 47 + t * 2], 8), 1.4, (t, d, x, y, z) => twine(x, y, z, 3163));
  K.ball(c, 0, 0, -15, 3, (x, y, z) => rustIron(x, y, z, 3164));
  K.rod(c, 86, 96, 3.6, (x, y, z) => rustIron(x, y, z, 3165));
  wickerCage(c, [0, 0, 90], 4, 3.4, 3166);
  const o = { x0: -2, z0: 96, a0: -1.2, len: 62, turn: -1.7, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(5, 2, f)),
    width: (f) => 10.5 * (1 - f ** 1.4) + 0.6,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot } = p;
      if (ed < 1.1) return J(f > 0.85 ? P.edge : P.ironHi, x, y, z, 3167, 0.03);
      if (ed < 2.2) return J(P.ironMid, x, y, z, 3168, 0.04);
      const col = rustIron(x, y, z, 3169);
      return top || bot ? col : shade(col, 0.88);
    },
  });
  strawTuft(c, [0, 0, 84], [0, 0, -1], 7, 1.8, 9, 3170);
  return c.done();
}

/* ---------------------------- staff and wand -------------------------- */

/** Wickerheart Staff: an ash staff whose crown is a woven wicker cage round a coal from his ribcage. */
function grimStaff(K) {
  const c = K.ctx();
  ashHaft(K, c, -14, 92, 2, 3180, 30);
  twineGrip(K, c, -6, 26, 2.3, 3181);
  K.ball(c, 0, 0, -15, 3, (x, y, z) => rustIron(x, y, z, 3182));
  // Withies spring up from the head of the staff and bow round to weave the cage.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    tube(c, curve((t) => [Math.cos(a + t * 0.8) * Math.sin(t * Math.PI) * 11, Math.sin(a + t * 0.8) * Math.sin(t * Math.PI) * 11, 90 + t * 30], 34), 0.9, (t, d, x, y, z) => J(i & 1 ? P.wickerHi : P.wicker, x, y, z, 3183, 0.05));
  }
  ember(K, c, 0, 0, 105, 5.4);
  for (const [x, y, z] of [[4, 2, 113], [-3, -4, 110], [-2, 5, 99], [3, -3, 98]]) ember(K, c, x, y, z, 1.1);
  // Straw bound under the cage, two crow feathers hanging off it.
  strawTuft(c, [0, 0, 89], [0, 0, -1], 10, 3, 14, 3184);
  feather(c, [4, 0, 86], [0.3, 0, -1], [0, 1, 0], 11, 1.8, 3185);
  feather(c, [-4, 0, 86], [-0.3, 0, -1], [0, 1, 0], 10, 1.8, 3186);
  return c.done();
}

/** Strawling Wand: a twig of ash bound in twine, a little carved gourd lantern burning at its tip. */
function grimWand(K) {
  const c = K.ctx();
  twineGrip(K, c, -6, 18, 1.9, 3190);
  K.ball(c, 0, 0, -7, 2.4, (x, y, z) => rustIron(x, y, z, 3191));
  tube(c, curve((t) => [Math.sin(t * 2.2) * 1.5, 0, 18 + t * 30], 31), (t) => lerp(1.8, 1.1, t), (t, d, x, y, z) => ashWood(x, y, z, 3192));
  for (const [z, s] of [[26, 1], [34, -1], [40, 1]]) tube(c, curve((t) => [Math.sin(((z - 18) / 30) * 2.2) * 1.5 + s * t * 4, 0, z + t * 3], 5), (t) => lerp(0.9, 0.4, t), (t, d, x, y, zz) => J(P.woodHi, x, y, zz, 3193, 0.04));
  gourdLantern(c, [1, 0, 54], 5.6, 3194, [0, 1, 0]);
  strawTuft(c, [1, 0, 49], [0, 0, -1], 5, 1.6, 8, 3195);
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Ash limbs bound in twine, straw at the grip and a crow feather at each nock. */
function ashBow(K, o) {
  const { L, D, recurve, grip, riser, r0, seed } = o;
  const limbZ = (a) => -Math.round(D * a ** 1.55) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * recurve) : 0);
  return bowShape(K, {
    L, grip,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < riser ? r0 + 0.6 : Math.max(1.2, r0 * (1 - (a - riser) / (1 - riser)) + 0.9), dz: g ? 4 : a < riser ? 4 : a < 0.7 ? 3 : 2 }),
    paint: ({ a, x, y, z, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return twine(x, y, z, seed);
      if (a < riser) return ay % 6 === 0 ? rustIron(x, ay, z, seed + 1) : ashWood(x, z, ay, seed + 2);
      if (a > 0.9) return rustIron(x, ay, z, seed + 3);
      if ((ay + z) % 11 === 0) return J(P.twine, x, y, z, seed + 4, 0.03);
      return ashWood(x, z, ay, seed + 5);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        const z = limbZ(1);
        feather(c, [0, dir * (L - 1), z - 1], [0, -dir * 0.3, -1], [1, 0, 0], 7, 1.4, seed + 6);
        // A sickle hook of iron at each tip.
        horn(c, curve((t) => [0, dir * (L + t * 3), z + 1 + t * 3 - t * t * 4], 6), 1.2, 0.4, G_TINE, { ridges: 2, seed: seed + 7 });
      }
      strawTuft(c, [0, grip + 1, 2], [0, 0.4, 1], 4, 1.4, 6, seed + 8);
      strawTuft(c, [0, -grip - 1, 2], [0, -0.4, 1], 4, 1.4, 6, seed + 9);
      // A coal glowing in the arrow rest.
      for (const y of [-1, 0]) for (let z = 1; z <= 3; z++) c.set(-1, y, z, z === 2 ? P.flameHi : P.flame, true);
      if (o.decor) o.decor(c, limbZ);
    },
    string: { color: P.twineHi, glow: false },
  });
}

/** Gleaner's Shortbow: two short ash limbs off a twine-bound grip. */
function grimShortbow(K) {
  return ashBow(K, { L: 32, D: 14, recurve: 7, grip: 5, riser: 0.36, r0: 2.2, seed: 3200 });
}

/** Crowcaller Longbow: ash limbs with a row of crow feathers fletched along the back of each. */
function grimBow(K) {
  return ashBow(K, {
    L: 46, D: 22, recurve: 9, grip: 6, riser: 0.3, r0: 2.6, seed: 3210,
    decor: (c, limbZ) => {
      for (const dir of [-1, 1]) {
        for (let k = 16; k <= 36; k += 4) {
          const zc = limbZ(k / 46) + 2;
          feather(c, [0, dir * k, zc], [0, dir * 0.6, 1], [1, 0, 0], 6, 1.3, 3211 + k);
        }
      }
    },
  });
}

/** Harrow Arbalest: an ash stock banded in rusted iron, sickle-blade prods and a gourd lantern over the trigger. */
function grimCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => (pistol ? twine(x, y, z, 3220) : z % 12 < 2 ? rustIron(x, y, z, 3221) : ashWood(x, y, z, 3222)),
    prod: (a) => ({ z: 60 - 9 * a ** 1.6 + (a > 0.84 ? ((a - 0.84) / 0.16) * 5 : 0), th: a < 0.2 ? 6 : a < 0.6 ? 5 : a < 0.85 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z }) => {
      if (a > 0.9) return J(P.edge, x, y, z, 3223, 0.02);
      if (a < 0.2) return rustIron(x, y, z, 3224);
      // The prod is two sickle blades: pale along the leading edge.
      if (z >= 60 - 9 * a ** 1.6 + 1) return J(P.ironHi, x, y, z, 3225, 0.03);
      return rustIron(x, y, z, 3226);
    },
    stringCol: P.twineHi,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, z % 8 === 0 ? P.ironHi : rustIron(x, 3, z, 3227));
    },
    decor: (c) => {
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 55; z <= 65; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, (z - 55) % 5 === 0 ? rustIron(x, y, z, 3228) : ashWood(x, y, z, 3229));
      }
      gourdLantern(c, [0, 6.5, 12], 4.2, 3230, [0, 0, 1]);
      K.rod(c, -13, -11, 3.6, (x, y, z) => rustIron(x, y, z, 3231));
      feather(c, [2, 0, -12], [0.3, 0, -1], [0, 1, 0], 8, 1.5, 3232);
      strawTuft(c, [0, 3, 66], [0, 0.3, 1], 6, 1.6, 8, 3233);
    },
  });
}

/* --------------------------- the rare drops --------------------------- */

/**
 * Grimthresh's own Scythe, cut down to a hunter's reach: a great crescent of rusted iron honed bright along its
 * whole inner edge, nicks in the blade glowing like coals, on a long ash snath with two twine-bound nibs. A coal
 * burns in a wicker knot at the heel, a corn dolly and two crow feathers hang from the collar.
 */
export function grimthreshScytheVoxels(K) {
  const c = K.ctx();
  ashHaft(K, c, -16, 96, 2.4, 3300, 36);
  twineGrip(K, c, -10, 18, 2.6, 3301);
  twineGrip(K, c, 40, 50, 2.6, 3302);
  for (const [z, d] of [[44, 1], [70, -1]]) tube(c, curve((t) => [d * t * 9, 0, z + t * 2.5], 9), (t) => lerp(1.6, 1.3, t), (t, dd, x, y, zz) => twine(x, y, zz, 3303));
  wickerCage(c, [0, 0, -19], 3.4, 3.6, 3304);
  // The heel: an iron collar and a wicker knot round a burning coal.
  K.rod(c, 88, 100, 4, (x, y, z) => rustIron(x, y, z, 3305));
  wickerCage(c, [0, 0, 100], 5.4, 4.6, 3306);
  // A corn dolly lashed under the collar, two crow feathers beside it.
  for (let z = 74; z <= 86; z++) {
    const r = z > 82 ? 2.2 : 1.2 + (86 - z) * 0.06;
    K.ball(c, 4.6, 0, z, r, (x, y, zz) => (zz % 3 === 0 ? P.twine : J(P.straw, x, y, zz, 3307, 0.06)));
  }
  strawTuft(c, [4.6, 0, 74], [0.2, 0, -1], 6, 1.8, 9, 3308);
  feather(c, [-4, 0, 86], [-0.3, 0, -1], [0, 1, 0], 13, 2.2, 3309);
  feather(c, [-2, 1, 85], [-0.1, 0.2, -1], [1, 0, 0], 11, 2, 3310);
  // The blade: a great crescent sweeping out and back toward the snath.
  const o = { x0: -3, z0: 100, a0: -1.25, len: 74, turn: -2.1, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(7, 2, f)),
    width: (f) => 13 * (1 - f ** 1.5) + 0.8,
    paint: (p) => {
      const { ed, x, y, z, f, top, bot, u } = p;
      if (ed < 1.2) return J(f > 0.85 ? 0xffffff : P.edge, x, y, z, 3311, 0.03);
      if (ed < 2.6) return J(P.ironHi, x, y, z, 3312, 0.04);
      // A line of coal-bright nicks along the spine, where the fire in his ribs has bitten the iron.
      if (u > 0.72 && (top || bot) && f > 0.05 && f < 0.8 && hash3(x >> 1, 0, z >> 1, 3313) > 0.5) return { c: hash3(x, y, z, 3314) < 0.4 ? P.flameHi : P.flame, g: true };
      const col = rustIron(x, y, z, 3315);
      return top || bot ? col : shade(col, 0.86);
    },
  });
  // Wisps of flame licking off the spine of the blade.
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.75; s += 0.5) {
    if (s > 6 && Math.abs((s % 9) - 4.5) < 0.26) {
      const bx = x;
      const bz = z;
      const nx = Math.cos(a);
      const nz = -Math.sin(a);
      tube(c, curve((t) => [bx + nx * t * 4 + Math.sin(t * 3) * 0.8, 0, bz + nz * t * 4 + t * 2], 5), (t) => lerp(1, 0.3, t), (t) => ({ c: t < 0.4 ? P.flameHi : P.flame, g: true }));
    }
    x += Math.sin(a) * 0.5;
    z += Math.cos(a) * 0.5;
    a += (o.turn * 0.5) / o.len;
  }
  return c.done();
}

/**
 * The Lantern of the Last Sheaf: a little carved gourd burning from inside, caged in woven wicker and hung on a
 * cord of braided harvest twine strung with crow feathers and grains of gold. Flat for the catalog, or worn round
 * the neck. The pendant's face looks along +z.
 */
export function grimthreshLanternVoxels(K, { worn = false } = {}) {
  const c = K.ctx();
  gourdLantern(c, [0, 0, 2], 10, 3320, [0, 0, 1]);
  // The wicker cage over it: hoops round the gourd, bound at the top.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    for (let s = 0; s <= 64; s++) {
      const th = (s / 64) * Math.PI * 2;
      const r = 12.2;
      const x = Math.cos(th) * r * Math.cos(a);
      const z = 2 + Math.cos(th) * r * Math.sin(a);
      const y = Math.sin(th) * r;
      if (z < 2 - 3 && Math.abs(z - 2) > 4) continue;
      c.set(x, y, z, J(i & 1 ? P.wickerHi : P.wicker, s, i, 0, 3321, 0.05));
    }
  }
  // Straw bound round the waist of the cage.
  for (let s = 0; s < 80; s++) {
    const th = (s / 80) * Math.PI * 2;
    c.set(Math.cos(th) * 12.6, Math.sin(th) * 12.6 * 0.2 - 1, 2 + Math.sin(th) * 12.6, s % 3 ? P.straw : P.strawHi);
  }
  // The bail: a loop of twine at the top.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    c.set(Math.cos(a) * 3, 16 + Math.sin(a) * 2.4, 2, P.twineHi);
    c.set(Math.cos(a) * 3, 16 + Math.sin(a) * 2.4, 1, P.twine);
  }
  // Two crow feathers fanning under the lantern.
  feather(c, [-3, -11, 3], [-0.5, -1, 0], [0, 0, 1], 12, 2, 3322);
  feather(c, [3, -11, 3], [0.5, -1, 0], [0, 0, 1], 12, 2, 3323);
  // The cord: braided twine with a grain of gold every so often.
  const pts = [];
  if (!worn) {
    const Rx = 34;
    const Ry = 30;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rx * Math.sin(th), 16 + Ry * (1 - Math.cos(th)), 0 + Math.sin(th * 2) * 0.5]);
    }
  } else {
    const Rn = 22;
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      pts.push([Rn * Math.sin(th), 16 + 8 * (1 - Math.cos(th)) * 0.5, -Rn * (1 - Math.cos(th))]);
    }
  }
  tube(c, pts, worn ? 1.1 : 1.25, (t) => (Math.floor(t * 50) % 2 ? P.twine : P.twineLo));
  for (let k = 1; k < 8; k++) {
    const p = pts[Math.round((k / 8) * 120)];
    K.ball(c, p[0], p[1], p[2], 1.6, (x, y, z, d) => (d < 0.5 ? P.grainHi : P.grain));
  }
  return c.done();
}

/**
 * Threshwheel Maul (Two-Handed): a great woven wicker drum round a burning sheaf, bound in three hoops of rusted
 * iron, pitchfork tines jutting off its crown and a sickle hooked from each face, on a long twine-bound ash haft.
 * Sculpted at the finer voxel of the other boss two-handed hammers, the same length in the hand.
 */
function grimHammerTwo(K) {
  const c = K.ctx();
  K.rod(c, -10, 70, 2.3, (x, y, z) => ashWood(x, y, z, 3400));
  twineGrip(K, c, -8, 36, 2.8, 3401);
  for (let z = 40; z <= 68; z += 7) K.rod(c, z, z + 1, 2.8, (x, y, zz) => rustIron(x, y, zz, 3402));
  K.ball(c, 0, 0, -11, 3.6, (x, y, z) => rustIron(x, y, z, 3403));
  ember(K, c, 0, 0, -14, 1.8);
  const Z0 = 84;
  // The drum: a short wicker cylinder lying across the haft (its axis along x), iron hoops at the faces and middle.
  for (let z = Z0 - 15; z <= Z0 + 15; z++)
    for (let y = -15; y <= 15; y++)
      for (let x = -20; x <= 20; x++) {
        const r = Math.hypot(y + 0.5, z + 0.5 - Z0);
        const bulge = 14 + Math.cos(((x + 0.5) / 20) * Math.PI * 0.5) * 1.2;
        if (r > bulge) continue;
        const shell = r > bulge - 2.2 || Math.abs(x + 0.5) > 18.5;
        if (!shell) {
          if (r < 9 && r > 5 && Math.abs(x + 0.5) < 15) c.set(x, y, z, r < 5 ? P.flameCore : r < 7.5 ? P.flameHi : P.flame, true);
          continue;
        }
        const hoop = Math.abs(Math.abs(x + 0.5) - 18) < 1.6 || Math.abs(x + 0.5) < 1.2;
        if (hoop) { c.set(x, y, z, rustIron(x, y, z, 3404)); continue; }
        // Woven withies with gaps the fire shows through.
        const a = Math.atan2(y + 0.5, z + 0.5 - Z0);
        const s1 = ((Math.round(a * 5 + x * 0.35) % 3) + 3) % 3;
        const s2 = ((Math.round(a * 5 - x * 0.35) % 3) + 3) % 3;
        if (s1 && s2 && Math.abs(x + 0.5) < 17) continue;
        c.set(x, y, z, J(!s1 && !s2 ? P.wickerLo : s1 ? P.wickerHi : P.wicker, x, y, z, 3405, 0.05));
      }
  // Pitchfork tines off the crown, and a sickle hooked from each face.
  for (const [x, l] of [[-10, 10], [0, 13], [10, 10]]) horn(c, curve((t) => [x, 0, Z0 + 14 + t * l], l), 1.8, 0.5, G_TINE, { ridges: 3, seed: 3406 + x });
  for (const d of [-1, 1]) {
    pathBlade(c, {
      x0: d * 20, z0: Z0 + 4, a0: d * 1.1, len: 20, turn: d * -2, side: d,
      thick: 2, width: (f) => 3.6 * (1 - f ** 1.5) + 0.5,
      paint: (p) => (p.ed < 1.1 ? P.edge : rustIron(p.x, p.y, p.z, 3409)),
    });
  }
  strawTuft(c, [0, 0, Z0 - 15], [0, 0, -1], 10, 3, 14, 3410);
  return { ...c.done(), size: K.WEAPON_SIZE * 0.85 };
}

export function grimWeapons(K) {
  return {
    grimhammer_twohand: () => grimHammerTwo(K),
    grimthreshscythe: () => ({ ...grimthreshScytheVoxels(K), size: K.WEAPON_SIZE * 0.85 }),
    grimsword: () => grimSword(K),
    grimgreatsword: () => grimGreatsword(K),
    grimdual: () => grimDual(K),
    grimspear: () => grimSpear(K),
    grimscythe: () => grimScythe(K),
    grimstaff: () => grimStaff(K),
    grimwand: () => grimWand(K),
    grimshortbow: () => grimShortbow(K),
    grimbow: () => grimBow(K),
    grimcrossbow: () => grimCrossbow(K),
  };
}

