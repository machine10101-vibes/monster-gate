/**
 * The smith's two-handed swords: one design for each metal tier rather than one blade recoloured nine times.
 * They grow in reach and in ornament as the metal gets rarer.
 *
 *  copper     a cast leaf blade with a raised midrib, a crescent guard and verdigris in the hollows
 *  iron       a plain war sword: straight bar guard, wheel pommel, one broad fuller
 *  steel      a zweihander: leather-bound ricasso, parrying lugs, side rings, a rippling temper line
 *  mithril    a slender ridged blade between two upswept wings, a vine of pale light inlaid up the flat
 *  adamite    a thick-spined cleaver that will not bend: clipped point, crystal facets, an emerald in the guard
 *  titanium   a clean engineered blade: lightening slots, a chisel point, heat-blued at the root
 *  platinum   a court sword: gold-filled fuller set with sapphires, trefoil quillons, a crowned pommel
 *  rune       violet rune metal with a column of runes that never go dark
 *  dragonite  a flame-edged blade that glows along every edge, between dragon wings, an ember in its claw
 *
 * Built with the greatsword kit: grip at the origin, blade along +z and flat in the x-z plane.
 */
import { shade, mix } from '../engine/voxel.js';
import { J, hash3, curve, tube, crystal, scaleCol, veins } from './monsterKit.js';
import { HILT, ramp, prof, outline, shape, tooth, carve, emboss, disc, rect, bar, poly, any, less, both, lathe, grip, wraps, inlay, stamp, gem, streak, forged } from './greatswordKit.js';

/** Height of the guard's centreline. */
const G = HILT.guard + 2;
const LEATHER = { a: 0x5a3a22, b: 0x3a2414 };

/**
 * The tones a forged blade is painted in, drawn from a metal's plate colours. The stage and daylight rigs are
 * bright enough to bleach a pale plate colour to chalk, so the body of the blade is pulled down by k to a mid
 * tone and only the honed edge keeps the metal's full shine.
 */
function tonesOf(t, k, set = null) {
  const flat = shade(t.plate, k);
  return { edge: t.plateHi, lit: shade(t.plate, Math.min(1, k * 1.36)), flat, shadow: mix(shade(t.plateLo, k), shade(flat, 0.62), 0.5), fuller: shade(t.plateLo, k * 0.5), ...set };
}

/** Paint for a flat fitting: a bright chamfer round the rim, the body, and a darker heart. */
const fitting = (rim, body, heart, seed) => (p) => J(p.d < 0.9 ? rim : p.d < 2.1 ? body : heart, p.x, p.y, p.z, seed, 0.04);

/** Studs standing out of both faces at each [x, z]. */
const studs = (c, pts, col) => {
  for (const [x, z] of pts) inlay(c, x, z, col, { rise: 1 });
};

/* ------------------------------------------------------------------ */

function copper(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.7);
  const VERD = [0x4f9a86, 0x35766a];
  // A mushroom cap for a pommel, the way a cast hilt ends.
  lathe(c, -26, -19, prof([0, 2.4], [0.3, 4.7], [0.6, 4.7], [0.8, 3], [1, 2.6]), (x, y, z, q, f) => J(f > 0.74 ? t.trim : q > 0.7 ? tones.lit : tones.flat, x, y, z, 410, 0.04));
  K.ball(c, 0, 0, -26.6, 1.7, (x, y, z) => J(t.plateHi, x, y, z, 411, 0.03));
  grip(K, c, { wrap: wraps.cord(0x2c5348, 0x1b352e), ferrule: tones.lit, riser: t.plateHi });
  // Crescent guard cupping the root of the blade, riveted through.
  emboss(c, shape([-12, 11, 6, 20], less(disc(0, 17, 10), disc(0, 21.4, 10.7))), {
    layers: (p) => (Math.abs(p.px) < 3.2 ? 8 : p.d < 0.9 ? 4 : 6),
    paint: fitting(t.plateHi, tones.lit, tones.flat, 412),
  });
  studs(c, [[-6, 9], [-1, 8], [0, 8], [5, 9]], t.plateHi);
  // Leaf blade: narrow at the waist, broadest two thirds of the way up, a raised rib down the middle.
  const w = prof([0, 4.3], [0.1, 4], [0.3, 5.2], [0.62, 8], [0.78, 7.2], [0.92, 4.2], [1, 0.6]);
  const rib = (p) => p.t < 0.94 && Math.abs(p.off) < 1;
  emboss(c, outline({ z0: 12, z1: 110, right: w }), {
    layers: (p) => (p.d < 1.1 ? 2 : rib(p) ? 6 : 4),
    paint: (p) => {
      const { x, y, z, d, side } = p;
      if (d < 1.1) return J(tones.edge, x, y, z, 413, 0.02);
      if (rib(p)) return J(side > 0 ? t.plateHi : tones.lit, x, y, z, 414, 0.03);
      const a = Math.abs(p.off);
      // Verdigris gathers in the hollows beside the rib, thickest near the guard.
      if (hash3(x, y, z, 415) < 0.62 * Math.max(0, 1 - p.t / 0.34) * (a < 2 ? 1 : 0.3)) return J(VERD[hash3(x, 1, z, 416) < 0.5 ? 0 : 1], x, y, z, 417, 0.05);
      if (a < 2) return J(tones.shadow, x, y, z, 418, 0.03);
      // One line cut along each edge, as the old founders did.
      if (d > 2 && d < 3 && p.t > 0.12) return J(tones.shadow, x, y, z, 419, 0.03);
      return J(d < 2 ? tones.lit : side > 0 ? tones.flat : shade(tones.flat, 0.84), x, y, z, 409, 0.04);
    },
  });
  return c.done();
}

/* ------------------------------------------------------------------ */

function iron(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.45);
  // Wheel pommel with a brass boss and a peened button under it.
  emboss(c, shape([-7, 6, -31, -18], any(disc(0, -24, 4.7), rect(0, -29.6, 1.2, 1.2, 0.4), rect(0, -19.5, 2.2, 1.2))), {
    layers: (p) => (p.pz < -28.6 ? 4 : p.d < 1.2 ? 4 : 6),
    paint: (p) => {
      const r = Math.hypot(p.px, p.pz + 24);
      if (r < 1.7 && (p.top || p.bot)) return J(t.accent, p.x, p.y, p.z, 401, 0.03);
      return J(p.d < 1.2 ? t.trim : r < 2.8 ? shade(t.trimDk, 0.8) : t.trimDk, p.x, p.y, p.z, 402, 0.04);
    },
  });
  grip(K, c, { wrap: wraps.cord(LEATHER.a, LEATHER.b), ferrule: t.trimDk, riser: t.accent });
  // Straight bar guard, flared and squared at the ends, with a short langet up the blade.
  emboss(c, shape([-16, 15, G - 4, G + 9], any(rect(0, G, 12, 1.7, 0.5), both(rect(13.2, G, 1.8, 2.7, 0.6)), poly([[-4.4, G], [4.4, G], [1.2, G + 8], [-1.2, G + 8]]))), {
    layers: (p) => (Math.abs(p.px) < 3.4 && p.pz < G + 2.4 ? 8 : p.pz > G + 2 ? 6 : Math.abs(p.px) > 11 ? (p.d < 1 ? 4 : 6) : 4),
    paint: (p) => J(p.d < 0.9 ? t.trim : Math.abs(p.px) > 11.4 ? mix(t.trim, t.trimDk, 0.5) : t.trimDk, p.x, p.y, p.z, 403, 0.04),
  });
  studs(c, [[-9, G], [-6, G], [5, G], [8, G]], t.accent);
  // The blade: parallel edges, a short ricasso, one broad fuller for two thirds of its length.
  const w = prof([0, 5.4], [0.05, 5.4], [0.085, 6.6], [0.78, 5.6], [0.88, 4.7], [0.95, 3.1], [1, 0.6]);
  const fuller = (p) => {
    if (p.t < 0.06 || p.t > 0.62) return 0;
    const a = Math.abs(p.off);
    const end = Math.min(p.t - 0.06, 0.62 - p.t) * 101;
    return a < Math.min(2, 0.6 + end * 0.7) ? 1 : 0;
  };
  emboss(c, outline({ z0: HILT.blade, z1: 114, right: w }), {
    layers: (p) => (p.d < 1.1 || fuller(p) ? 2 : 4),
    // Hammer marks: iron is left as the forge made it.
    paint: forged(tones, { fuller, streaks: [74], grain: 0.055 }),
  });
  return c.done();
}

/* ------------------------------------------------------------------ */

function steel(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.7);
  const OX = [0x641e1c, 0x3e1211];
  // Fluted pear pommel.
  lathe(c, -29, -19, prof([0, 1.5], [0.2, 3.3], [0.46, 4.3], [0.76, 3.2], [1, 2.5]), (x, y, z, q, f) => {
    const flute = Math.floor((Math.atan2(y + 0.5, x + 0.5) / Math.PI + 1) * 4) & 1;
    return J(f > 0.86 ? t.trimDk : flute ? tones.lit : tones.shadow, x, y, z, 420, 0.04);
  });
  grip(K, c, { wrap: wraps.cord(OX[0], OX[1], 0.8), ferrule: tones.shadow, riser: tones.lit });
  // Long quillons that rise a little and end in a curl, and a ring on each face to guard the knuckles.
  emboss(c, shape([-19, 18, G - 4, G + 8], any(rect(0, G, 3.4, 2.3, 0.7), both(bar(3, G, 10, G + 0.5, 1.75, 1.45)), both(bar(10, G + 0.5, 15.3, G + 3, 1.45, 1.1)), both(disc(16, G + 4.3, 1.95)))), {
    layers: (p) => (Math.abs(p.px) < 3.4 ? 8 : p.d < 0.8 ? 2 : 4),
    paint: fitting(tones.lit, t.trim, t.trimDk, 421),
  });
  for (const s of [1, -1]) tube(c, curve((a) => [Math.cos(Math.PI * a) * 5.6, s * (1.5 + Math.sin(Math.PI * a) * 4.8), G + 0.5], 18), 0.95, (a, d, x, y, z) => J(tones.shadow, x, y, z, 422, 0.04));
  // The blade: a blunt ricasso bound in leather for the forward hand, two lugs to catch a blade, then the edge.
  const z0 = 12;
  const z1 = 118;
  const w = prof([0, 3.8], [0.16, 3.8], [0.2, 6.9], [0.8, 5.7], [0.9, 4.6], [0.96, 3], [1, 0.6]);
  const cells = outline({ z0, z1, right: w });
  for (const s of [1, -1]) tooth(cells, s * 3.4, 27.5, [s, 0.42], 6.6, 5.4, 'lug');
  const ricasso = (p) => !p.tag && p.t < 0.165;
  const bound = (p) => ricasso(p) && p.z >= 16 && p.z <= 25;
  const groove = (p) => p.t > 0.215 && p.t < 0.6 && Math.abs(p.off) > 1 && Math.abs(p.off) < 2;
  const base = forged(tones, { streaks: [78, 84], seed: 423, bevel: 0 });
  emboss(c, cells, {
    layers: (p) => (p.tag ? (p.d < 0.9 ? 2 : 4) : bound(p) ? 6 : ricasso(p) ? 4 : p.d < 1.1 || groove(p) ? 2 : 4),
    paint: (p) => {
      const { x, y, z, d } = p;
      if (p.tag) return J(d < 0.9 ? tones.edge : tones.lit, x, y, z, 424, 0.03);
      if (bound(p)) return J(z === 16 || z === 25 ? shade(OX[1], 0.7) : (z + (x > 0 ? 1 : 0)) % 3 === 0 ? OX[1] : OX[0], x, y, z, 425, 0.05);
      if (ricasso(p)) return J(d < 1.1 ? tones.shadow : tones.flat, x, y, z, 426, 0.03);
      if (d < 1.1) return J(tones.edge, x, y, z, 427, 0.02);
      if (groove(p)) return J(tones.fuller, x, y, z, 428, 0.02);
      // Folded steel: the hardened edge shows as a paler band with a rippling border.
      if (d < 2.4 + 0.95 * Math.sin(z * 0.62)) return J(tones.lit, x, y, z, 429, 0.03);
      return base(p);
    },
  });
  return c.done();
}

/* ------------------------------------------------------------------ */

function mithril(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.6, { lit: 0x6a9cca, flat: 0x47709f, shadow: 0x2f5078 });
  const LIGHT = { c: 0xe6f6ff, g: true };
  // A closed bud for a pommel, with a bead of light at its tip.
  lathe(c, -30, -19, prof([0, 0.9], [0.3, 2.7], [0.55, 3.7], [0.8, 2.7], [1, 2.6]), (x, y, z, q, f) => {
    if (f > 0.84) return J(t.plateHi, x, y, z, 430, 0.03);
    const petal = Math.abs(x + 0.5) < 1 || Math.abs(y + 0.5) < 1;
    return J(petal ? tones.lit : q > 0.6 ? tones.flat : tones.shadow, x, y, z, 430, 0.04);
  });
  K.ball(c, 0, 0, -30.6, 1.25, 0xe6f6ff, true);
  grip(K, c, { wrap: wraps.wire(t.plateLo, t.trim), ferrule: t.plateHi, riser: t.plateHi });
  // Two wings sweep up along the blade, two barbs turn down.
  emboss(c, shape([-15, 14, 6, 23], any(rect(0, G, 3, 2.2, 1), both(bar(2.5, G, 8.5, G + 3.4, 2.1, 1.35)), both(bar(8.5, G + 3.4, 12.2, G + 11, 1.35, 0.5)), both(bar(3, G - 0.4, 8.6, G - 2.6, 1.3, 0.5)))), {
    layers: (p) => (Math.abs(p.px) < 3 ? 8 : p.d < 0.9 ? 2 : 4),
    paint: fitting(t.plateHi, tones.flat, tones.shadow, 431),
  });
  gem(c, 0, G + 0.5, 1.9, { core: 0xf0f9ff, mid: t.accent, rim: t.trim, glint: 0xffffff }, { bezel: t.plateHi });
  // The blade: slender, waisted, a ridge down the middle.
  const z0 = 12;
  const z1 = 120;
  const w = prof([0, 3.3], [0.07, 3.1], [0.22, 4.3], [0.55, 5.6], [0.76, 5], [0.9, 3.3], [1, 0.5]);
  const ridge = (p) => p.t < 0.95 && Math.abs(p.off) < 1;
  emboss(c, outline({ z0, z1, right: w }), {
    layers: (p) => (p.d < 1.1 ? 2 : ridge(p) ? 6 : 4),
    paint: (p) => {
      const { x, y, z, d, side } = p;
      if (d < 1.1) return J(tones.edge, x, y, z, 432, 0.02);
      if (ridge(p)) return J(side > 0 ? t.plateHi : tones.lit, x, y, z, 433, 0.02);
      let col = side > 0 ? tones.lit : tones.flat;
      if (streak(x, z, 86, 2, 1.3) || streak(x, z, 91, 1, 1.3)) col = mix(col, tones.edge, 0.5);
      return J(col, x, y, z, 434, 0.03);
    },
  });
  // Leaves of pale light climb the lower blade, a pair to either side of the ridge.
  for (let z = z0 + 10; z <= z0 + 52; z += 6) {
    for (const s of [1, -1]) {
      const x = s > 0 ? 1 : -2;
      const up = s > 0 ? 0 : 3;
      inlay(c, x, z + up, LIGHT);
      inlay(c, x + s, z + up + 1, LIGHT);
      inlay(c, x + s, z + up + 2, LIGHT);
    }
  }
  return c.done();
}

/* ------------------------------------------------------------------ */

function adamite(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.62);
  const EMERALD = { core: 0xc8ffd8, mid: 0x38d874, rim: 0x14602e, glint: 0xffffff };
  // A cut-crystal pommel.
  lathe(c, -29, -19, prof([0, 0.9], [0.46, 4.3], [0.86, 2.3], [1, 2.6]), (x, y, z, q, f) => {
    if (f > 0.4 && f < 0.52 && q > 0.6) return J(t.plateHi, x, y, z, 440, 0.02);
    return J(((x >= 0) + (y >= 0) + (f > 0.46)) & 1 ? tones.lit : tones.shadow, x, y, z, 441, 0.03);
  });
  grip(K, c, { wrap: wraps.cross(0x121a15, t.plateLo, 5), ferrule: t.trim, riser: tones.lit });
  // A slab of a guard, cut to points.
  emboss(c, shape([-15, 14, 6, 18], any(poly([[-13.5, G], [-9.5, G + 2.6], [9.5, G + 2.6], [13.5, G], [9.5, G - 2.5], [-9.5, G - 2.5]]), poly([[-4.6, G - 2.6], [4.6, G - 2.6], [5.6, G + 1], [0, G + 7], [-5.6, G + 1]]))), {
    layers: (p) => (Math.abs(p.px) < 4.6 ? 8 : p.d < 0.9 ? 4 : 6),
    paint: (p) => J(p.d < 0.9 ? tones.lit : (Math.floor((Math.abs(p.px) + p.pz) / 3) & 1) ? t.trim : t.trimDk, p.x, p.y, p.z, 442, 0.03),
  });
  gem(c, 0, G + 0.6, 2.1, EMERALD, { glow: false, bezel: tones.lit });
  // The blade: one edge, a spine as thick as a bar, the point clipped off square to the spine.
  const z0 = 12;
  const z1 = 118;
  const clip = 0.82;
  const bend = (f) => (f < clip ? 0 : 4.6 * ((f - clip) / (1 - clip)));
  const edgeX = prof([0, 4.6], [0.07, 4.6], [0.11, 8.6], [0.6, 9.6], [0.82, 8.8], [0.94, 7.2], [1, 5.2]);
  const spineX = prof([0, -4.6], [0.07, -4.6], [0.1, -5.6], [clip, -5.6], [1, 4.2]);
  const slot = (p) => p.t > 0.17 && p.t < 0.66 && Math.abs(p.x + 0.5 - 1.5) < Math.min(1.6, (p.t - 0.17) * 106 * 0.5 + 0.6, (0.66 - p.t) * 106 * 0.5 + 0.6);
  const spine = (p) => p.side < 0 && p.ed < 2.3 && p.t > 0.09;
  emboss(c, outline({ z0, z1, bend, right: (f) => edgeX(f) - bend(f), left: (f) => bend(f) - spineX(f) }), {
    layers: (p) => (spine(p) ? 6 : p.d < 1.1 || slot(p) ? 2 : 4),
    paint: (p) => {
      const { x, y, z, d } = p;
      if (spine(p)) return J(p.d < 0.9 ? t.plateHi : p.ed < 1.2 ? tones.lit : tones.flat, x, y, z, 443, 0.03);
      if (d < 1.1) return J(tones.edge, x, y, z, 444, 0.02);
      if (slot(p)) return J(shade(tones.fuller, 0.8), x, y, z, 445, 0.02);
      if (p.side > 0 && p.ed < 3.6) return J(tones.lit, x, y, z, 446, 0.03);
      // Cleavage planes, the way a cut stone shows them.
      return J(Math.floor((z + x * 1.6) / 13) & 1 ? tones.flat : shade(tones.flat, 0.8), x, y, z, 447, 0.03);
    },
  });
  return c.done();
}

/* ------------------------------------------------------------------ */

function titanium(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.6);
  const BLUED = [[0, 0x2f58b8], [0.4, 0x7a48b4], [0.78, 0xc89438], [1, tones.flat]];
  // Ring pommel.
  emboss(c, shape([-6, 5, -31, -18], any(less(disc(0, -24.6, 4.9), disc(0, -24.6, 2.1)), rect(0, -19.6, 2.2, 1.2))), {
    layers: (p) => (p.d < 0.8 && p.pz < -20.6 ? 2 : 4),
    paint: fitting(tones.lit, t.trim, t.trimDk, 450),
  });
  grip(K, c, { wrap: wraps.bands(0x30353c, 0x14171a, 3), ferrule: tones.flat, riser: 0x2f58b8 });
  // A plain machined guard, bolted.
  emboss(c, shape([-14, 13, 6, 17], any(poly([[-13, G - 2], [-10.6, G + 2.1], [10.6, G + 2.1], [13, G - 2]]), rect(0, G + 3.4, 3.6, 1.7, 0.4))), {
    layers: (p) => (Math.abs(p.px) < 3.6 ? 8 : 6),
    paint: fitting(tones.lit, t.trim, t.trimDk, 451),
  });
  studs(c, [[-8, G], [-7, G], [6, G], [7, G]], 0x2f58b8);
  // The blade: straight lines only, three slots milled through it, the spine cut down to a chisel point.
  const z0 = 12;
  const z1 = 120;
  const clip = 0.88;
  const bend = (f) => (f < clip ? 0 : 5.9 * ((f - clip) / (1 - clip)));
  const edgeX = prof([0, 4.8], [0.06, 4.8], [0.09, 7.2], [1, 6.5]);
  const spineX = prof([0, -4.8], [0.06, -4.8], [0.09, -7.2], [clip, -6], [1, 5.4]);
  const cells = outline({ z0, z1, bend, right: (f) => edgeX(f) - bend(f), left: (f) => bend(f) - spineX(f) });
  carve(cells, (p) => (p.x === -1 || p.x === 0) && ((p.z >= 27 && p.z <= 45) || (p.z >= 50 && p.z <= 68) || (p.z >= 73 && p.z <= 87)));
  const base = forged(tones, { streaks: [92, 98], seed: 452, grain: 0.02 });
  emboss(c, cells, {
    layers: (p) => (p.d < 1.1 ? 2 : 4),
    paint: (p) => {
      const col = base(p);
      // Heat blue at the root, running to straw and then to bare metal.
      return p.d >= 1.1 && p.t < 0.2 ? mix(ramp(BLUED, p.t / 0.2), col, 0.2) : col;
    },
  });
  return c.done();
}

/* ------------------------------------------------------------------ */

function platinum(K, t) {
  const c = K.ctx();
  const tones = { edge: t.plateHi, lit: 0xe2d8ae, flat: 0xc0b68c, shadow: 0x978654, fuller: 0xc8922a };
  const GOLD = { hi: 0xf2c858, mid: 0xc8922a, lo: 0x7e5612 };
  const SAPPHIRE = { core: 0xcfe2ff, mid: 0x2f6bff, rim: 0x14307c, glint: 0xffffff };
  // A crowned pommel with a sapphire in its cap.
  lathe(c, -27, -19, prof([0, 2.3], [0.25, 4.4], [0.5, 3.3], [0.76, 4], [1, 2.6]), (x, y, z, q, f) => J(f > 0.4 && f < 0.6 ? GOLD.lo : q > 0.7 ? GOLD.hi : GOLD.mid, x, y, z, 460, 0.04));
  K.ball(c, 0, 0, -28, 2.1, (x, y, z, d) => (d < 0.55 ? SAPPHIRE.core : SAPPHIRE.mid), true);
  grip(K, c, { wrap: wraps.cross(GOLD.mid, 0x2a2e88, 6), ferrule: GOLD.hi, riser: GOLD.hi });
  // Quillons ending in trefoils, a point of gold running up the blade.
  const arm = any(bar(3, G, 11.4, G, 2.1, 1.5), disc(13.6, G, 2.1), bar(11.4, G, 14.6, G + 4.6, 1.3, 0.6), bar(11.4, G, 14.6, G - 3.3, 1.3, 0.6));
  emboss(c, shape([-17, 16, 5, 20], any(rect(0, G, 3.6, 2.6, 0.9), both(arm), poly([[-3.4, G], [3.4, G], [0, G + 9]]))), {
    layers: (p) => (Math.abs(p.px) < 3.6 && p.pz < G + 2.8 ? 8 : p.d < 0.9 ? 4 : 6),
    paint: fitting(GOLD.hi, GOLD.mid, GOLD.lo, 461),
  });
  gem(c, 0, G + 0.4, 2.2, SAPPHIRE, { bezel: GOLD.hi });
  // The blade: broad and bright, its fuller filled with chased gold.
  const z0 = 12;
  const z1 = 122;
  const w = prof([0, 5.2], [0.05, 5.2], [0.09, 7.6], [0.7, 6.8], [0.86, 5.4], [0.95, 3.2], [1, 0.6]);
  const fuller = (p) => {
    if (p.t < 0.1 || p.t > 0.67) return 0;
    const end = Math.min(p.t - 0.1, 0.67 - p.t) * 110;
    return Math.abs(p.off) < Math.min(2, 0.6 + end * 0.6) ? 1 : 0;
  };
  const base = forged(tones, { streaks: [90, 96], seed: 462, grain: 0.02 });
  emboss(c, outline({ z0, z1, right: w }), {
    layers: (p) => (p.d < 1.1 || fuller(p) ? 2 : 4),
    paint: (p) => {
      if (p.d >= 1.1 && fuller(p)) {
        const a = Math.abs(p.off);
        const scroll = (p.z + Math.round(a * 2)) % 6 === 0;
        return J(scroll ? GOLD.lo : a < 1 ? GOLD.hi : GOLD.mid, p.x, p.y, p.z, 463, 0.03);
      }
      return base(p);
    },
  });
  for (const z of [34, 56, 78]) gem(c, 0, z, 1.7, SAPPHIRE, { bezel: GOLD.hi, h: 2 });
  return c.done();
}

/* ------------------------------------------------------------------ */

const RUNES = [
  ['#..#', '#..#', '.##.', '#..#', '#..#'],
  ['.##.', '#..#', '.##.', '.#..', '.#..'],
  ['#...', '##..', '#.#.', '#..#', '#...'],
  ['.##.', '####', '.##.', '.##.', '.##.'],
  ['#..#', '.##.', '#..#', '.##.', '#..#'],
  ['####', '...#', '.##.', '#...', '####'],
];

function rune(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.8);
  const LIGHT = { c: t.accent, g: true };
  const HOT = { c: 0xdcfcff, g: true };
  const EYE = { core: 0xe8ffff, mid: t.accent, rim: 0x1a5f80, glint: 0xffffff };
  // A crystal of the same light for a pommel.
  crystal(c, [0, 0, -24.5], [0, 0, 1], 6.8, 3.9, { core: 0xdcfcff, mid: t.accent, skin: tones.flat }, { sides: 4, seed: 470 });
  lathe(c, -22, -19, prof([0, 3.3], [1, 2.6]), (x, y, z, q) => (q > 0.55 ? J(z === -22 ? t.plateHi : tones.lit, x, y, z, 476, 0.03) : null));
  grip(K, c, { wrap: wraps.cord(0x3c2676, 0x1f1142), ferrule: t.plateHi, riser: t.plateHi });
  // Horns of a guard, with an eye of light between them.
  const horn = any(bar(2.5, G, 8, G + 1.4, 2.3, 1.7), bar(8, G + 1.4, 13.6, G + 8.4, 1.7, 0.5));
  emboss(c, shape([-16, 15, 5, 21], any(rect(0, G, 3.4, 2.5, 0.9), both(horn), both(bar(3, G - 0.4, 9.2, G - 2.8, 1.3, 0.5)))), {
    layers: (p) => (Math.abs(p.px) < 3.4 ? 8 : p.d < 0.9 ? 2 : 4),
    paint: fitting(t.plateHi, tones.flat, t.trim, 471),
  });
  gem(c, 0, G + 0.5, 2.2, EYE, { bezel: t.plateHi });
  // The blade: shouldered at the root, flaring again before the point, a dark field down the middle for the runes.
  const z0 = 12;
  const z1 = 124;
  const w = prof([0, 4.8], [0.06, 4.8], [0.1, 8.2], [0.15, 6.4], [0.66, 6.6], [0.8, 8.4], [0.86, 7.6], [1, 0.6]);
  const field = (p) => p.t > 0.17 && p.t < 0.66 && Math.abs(p.off) < Math.min(3, (p.t - 0.17) * 112 * 0.7 + 0.6, (0.66 - p.t) * 112 * 0.7 + 0.6);
  emboss(c, outline({ z0, z1, right: w }), {
    layers: (p) => (p.d < 1.1 || field(p) ? 2 : 4),
    paint: (p) => {
      const { x, y, z, d, side } = p;
      if (d < 1.1) return J(tones.edge, x, y, z, 472, 0.02);
      if (field(p)) return J(shade(t.trim, 0.9 + 0.2 * hash3(x, 0, z >> 1, 473)), x, y, z, 474, 0.02);
      return J(d < 3.1 ? (side > 0 ? tones.lit : tones.shadow) : tones.flat, x, y, z, 475, 0.03);
    },
  });
  RUNES.forEach((glyph, i) => stamp(c, glyph, -2, z0 + 22 + i * 8, { '#': i % 3 === 1 ? HOT : LIGHT }));
  // A ring of the same light where the blade flares.
  for (let z = 96; z <= 107; z++)
    for (let x = -6; x <= 5; x++) {
      const r = Math.hypot(x + 0.5, z + 0.5 - 101.5);
      if ((r > 2.3 && r < 3.5) || r < 0.9) inlay(c, x, z, r < 0.9 ? HOT : LIGHT);
    }
  return c.done();
}

/* ------------------------------------------------------------------ */

function dragonite(K, t) {
  const c = K.ctx();
  const tones = tonesOf(t, 0.85);
  const GOLD = { hi: 0xffd166, mid: 0xd8962a, lo: 0x8a5210 };
  const EMBER = { c: t.accent, g: true };
  const HOT = { c: 0xffa63a, g: true };
  // An ember held in a claw of gold.
  K.orb(c, 0, 0, -24.4, 3.3, 0xfff0b0, 0xffb347, t.accent);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    tube(c, curve((a) => {
      const r = (2.1 + 3.1 * Math.sin(Math.PI * a)) * (1 - 0.62 * a);
      return [dx * r, dy * r, -19.4 - 9.4 * a];
    }, 14), (a) => 0.95 - 0.4 * a, (a, d, x, y, z) => J(a > 0.82 ? GOLD.hi : GOLD.mid, x, y, z, 480, 0.03));
  }
  K.rod(c, HILT.grip0, HILT.grip1, 2.3, (x, y, z) => scaleCol(0x2a0806, 0x5a1610, 0x8e2618, x + 3, y + 3, z + 30, 2, 481));
  for (const z of [HILT.grip0, HILT.grip1, HILT.riser, HILT.riser + 1]) K.rod(c, z, z, 2.75, (x, y, zz) => J(z === HILT.riser ? GOLD.lo : GOLD.mid, x, y, zz, 482, 0.04));
  // Dragon wings for a guard: gold finger bones with the membrane stretched between.
  const A = [15.6, G + 10.6];
  const B = [17.2, G + 2.6];
  const C = [12.2, G - 2.4];
  const R = [2.4, G];
  const mid = (p, q, k) => [(p[0] + q[0]) / 2 + (((p[0] + q[0]) / 2 - R[0]) * k), (p[1] + q[1]) / 2 + (((p[1] + q[1]) / 2 - R[1]) * k)];
  const s1 = mid(A, B, 0.22);
  const s2 = mid(B, C, 0.22);
  const web = less(poly([R, A, B, C]), disc(s1[0], s1[1], 3.7), disc(s2[0], s2[1], 2.9));
  emboss(c, shape([-19, 18, 5, 23], both(web)), {
    layers: 2,
    paint: (p) => J(p.d < 0.8 ? t.plateLo : (Math.floor(Math.hypot(Math.abs(p.px) - R[0], p.pz - R[1])) % 4 === 0) ? shade(t.plate, 0.62) : shade(t.plate, 0.82), p.x, p.y, p.z, 483, 0.05),
  });
  const bones = any(rect(0, G, 3.4, 2.5, 0.9), both(any(bar(R[0], R[1], A[0], A[1], 2, 0.75), bar(R[0], R[1], B[0], B[1], 1.5, 0.7), bar(R[0], R[1], C[0], C[1], 1.4, 0.6))));
  emboss(c, shape([-19, 18, 5, 23], bones), {
    layers: (p) => (Math.abs(p.px) < 3.4 ? 8 : 4),
    paint: fitting(GOLD.hi, GOLD.mid, GOLD.lo, 484),
  });
  gem(c, 0, G + 0.5, 2.2, { core: 0xfff0b0, mid: 0xffa030, rim: 0x8a2a08, glint: 0xffffff }, { bezel: GOLD.hi, pupil: 0x1c0806 });
  // The blade: a flame edge that glows, crimson scale on the flats, a rib of gold up the middle.
  const z0 = 12;
  const z1 = 126;
  const span = z1 - z0;
  const body = prof([0, 5], [0.05, 5], [0.1, 8.4], [0.5, 7.4], [0.8, 6.4], [0.92, 4.2], [1, 0.6]);
  const wave = (f, ph) => (f > 0.1 && f < 0.93 ? 1.05 * Math.sin(f * span * 0.5 + ph) * Math.min(1, (f - 0.1) * 14) : 0);
  const rib = (p) => p.t < 0.9 && Math.abs(p.off - wave(p.t, 0)) < 1.05;
  emboss(c, outline({ z0, z1, right: (f) => body(f) + wave(f, 0), left: (f) => body(f) + wave(f, Math.PI) }), {
    layers: (p) => (p.d < 1.1 ? 2 : rib(p) ? 6 : 4),
    paint: (p) => {
      const { x, y, z, d } = p;
      if (d < 1.1) return p.t > 0.045 ? (hash3(x, y, z, 485) < 0.18 ? HOT : EMBER) : J(tones.shadow, x, y, z, 486, 0.03);
      if (rib(p)) return J(p.top || p.bot ? GOLD.hi : GOLD.mid, x, y, z, 487, 0.03);
      if (d < 2.3) return J(0xe2581c, x, y, z, 488, 0.03);
      return scaleCol(shade(t.plate, 0.6), shade(t.plate, 0.8), shade(t.plate, 0.92), x + 20, y, z, 4, 489);
    },
  });
  veins(c, (x, y, z, col) => z > 26 && z < 112 && col !== GOLD.hi && Math.abs(x + 0.5) > 1.6 && Math.abs(x + 0.5) < 5, { scale: 0.21, width: 0.034, glow: t.accent, hot: 0xffc24a, seed: 490 });
  return c.done();
}

const SCULPTS = { copper, iron, steel, mithril, adamite, titanium, platinum, rune, dragonite };

/** Voxel model of a metal tier's greatsword. */
export function metalGreatsword(K, metal) {
  return (SCULPTS[metal.id] || iron)(K, metal.theme);
}
