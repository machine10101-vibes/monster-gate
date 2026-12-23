/**
 * Grimthresh, the Wicker Harvester's weapon set, each piece made from the harvest colossus and his Strawlings: rusted
 * scythe iron honed to a pale, keen edge, hafts of old ash wound in harvest twine, tufts of straw, woven wicker cages
 * round coals from his burning ribcage, carved gourd lanterns and the black feathers of the crows that nest in him.
 *
 * Also his two rare drops: his own Scythe and the Lantern of the Last Sheaf (a necklace).
 */
import { GRIM as P } from '../data/grimthresh.js';
import { J, lerp, shade, hash3, vnoise, sweep, curve, tube, horn, pathBlade } from './monsterKit.js';
import { HILT } from './greatswordKit.js';

/** The Grimthresh theme for the shared weapon builders (hammer grips, shield and book bases). */
export const GRIM_THEME = {
  wrap: P.twine, wrapLo: P.twineLo, wrapHi: P.twineHi, blade: P.iron, edge: P.edge, dark: P.ironLo,
  guard: P.wicker, guardHi: P.wickerHi, glow: P.ember, glow2: P.flameHi, wood: P.wood, string: P.twineHi,
  membrane: P.coat, membraneHi: P.coatHi, claw: P.rust, horn: P.ironMid, hornDark: P.iron,
};

export const G_TINE = { root: P.rustLo, body: P.iron, tip: P.ironHi };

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


/* --------------------------- the rare drops --------------------------- */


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
    grimgreatsword: () => grimGreatsword(K),
    grimstaff: () => grimStaff(K),
  };
}

