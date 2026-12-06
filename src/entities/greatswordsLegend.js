/**
 * The ten legendary two-handed swords. Each is forged from the parts of several boss monsters and is sculpted
 * from those parts, so no two share a blade, a guard or a pommel. They are all one type of sword: a slab
 * cleaver with one cutting edge. The back is straight and as thick as a bar, the belly swells toward the tip
 * and sweeps up to a point on the back, a channel is cut down the flat, the cross guard carries a square boss
 * and the grip is long enough for two fists.
 *
 *  stormcinder    Volcanum + Skyrend            knapped obsidian, a lava channel, storm pinions, talons, a storm eye
 *  graveknell     Morrowgaunt + Bellwarden      cast bell bronze gone green, antler tines, a bell for a pommel
 *  rotbriar       Velthra + Quagmaw             gator hide and briar bark, fangs for an edge, a rose for a guard
 *  trenchbreaker  Grandiose + Varkarn           ironhide plate over tide scale, a crown of spikes, beetle tusks
 *  reapingjaw     Grimthresh + Tyrant Rex       hooked scythe iron with a jaw of fangs down the back, coals in the flat
 *  wintereclipse  Dusk Dragon + Yeti King       dusk scale under an edge of glacier ice, a scythe horn, a dark sun
 *  boilingtide    Volcanum + Grandiose          obsidian meeting tide scale, a wave edge, a fin, a channel from lava to sea
 *  titanossuary   Varkarn + Morrowgaunt + Rex   a rib cage over a hollow of grave-fire, a spine of vertebrae, a skull
 *  crowthorn      Skyrend + Velthra + Grimthresh a pinion for a blade, a blackthorn back, crow wings, wicker, lightning
 *  ninegates      all nine greater bosses       a dark slab trimmed in gold, the nine cores set down its channel
 *
 * Built with the greatsword kit: grip at the origin, blade along +z and flat in the x-z plane. The back is on
 * -x and the edge cuts toward +x.
 */
import { shade, mix } from '../engine/voxel.js';
import { J, lerp, hash3, curve, tube, horn, crystal, scaleCol, veins, rime, furRing, rune } from './monsterKit.js';
import { HILT, ramp, prof, outline, shape, tooth, carve, grow, emboss, disc, rect, bar, poly, any, both, lathe, grip, wraps, inlay, stamp, gem } from './greatswordKit.js';

/** Height of the guard's centreline, and where the blade starts. */
const G = HILT.guard + 2;
const Z0 = HILT.blade;
const lit = (c) => ({ c, g: true });
const frac = (v) => v - Math.floor(v);

/**
 * The outline of a slab cleaver, as x positions for t 0 -> 1 up the blade. The back stays at -S until `clip`,
 * then runs in to the point. The edge leaves the guard at `root`, swells to `belly` at `at` and sweeps round to
 * the point: `bow` below 1 swells early, `round` above 2 squares the sweep off.
 */
function cleaver(o = {}) {
  const { S = 6, root = 5, belly = 13, at = 0.66, clip = 0.9, tipIn = 3, choil = 0.06, bow = 0.8, round = 2 } = o;
  const tipX = -S + tipIn;
  const spineX = (t) => (t < clip ? -S : lerp(-S, tipX - 0.4, ((t - clip) / (1 - clip)) ** 1.4));
  const edgeX = (t) => {
    if (t < choil) return root;
    if (t < at) return lerp(root + 1.5, belly, ((t - choil) / (at - choil)) ** bow);
    const f = (t - at) / (1 - at);
    return tipX + 0.4 + (belly - tipX - 0.4) * (1 - f ** round) ** (1 / round);
  };
  return { spineX, edgeX, S, tipX };
}

/** Blade cells between a back and an edge. Each knows sp (voxels in from the back) and eg (in from the edge). */
function slabCells(z0, z1, spineX, edgeX) {
  const half = (t) => (edgeX(t) - spineX(t)) / 2;
  const cells = outline({ z0, z1, bend: (t) => (spineX(t) + edgeX(t)) / 2, right: half, left: half });
  for (const p of cells.values()) {
    p.sp = p.x + 0.5 - spineX(p.t);
    p.eg = edgeX(p.t) - (p.x + 0.5);
  }
  return cells;
}

/**
 * Raise a slab blade. The back is `back` voxels thick for `spineW` in from it, the flat `thick`, the rim and
 * the channel two. cut(p) bites cells out of the outline, add(cells) grows teeth and fins on it (their cells
 * carry a tag), raise(p) gives a cell its own thickness.
 */
function slab(c, o) {
  const { z0 = Z0, z1, spineX, edgeX, spineW = 2.4, chan = null, cut = null, add = null, raise = null, paint, thick = 4, back = 6 } = o;
  const cells = slabCells(z0, z1, spineX, edgeX);
  if (cut) carve(cells, cut);
  if (add) add(cells);
  emboss(c, cells, {
    layers: (p) => {
      if (p.tag) return p.thick || 2;
      const own = raise ? raise(p) : 0;
      if (own) return own;
      if (p.sp < spineW && p.t < 0.97) return p.d < 0.9 ? back - 2 : back;
      return p.d < 1.1 || (chan && chan(p)) ? 2 : thick;
    },
    paint,
  });
  return cells;
}

/** A channel down the flat: `w` voxels wide starting `a` in from the back, between t0 and t1. */
const channel = (a, w, t0, t1) => (p) => !p.tag && p.sp >= a && p.sp < a + w && p.t > t0 && p.t < t1;

/**
 * Paint for a slab blade, in the order a smith would name the parts: grown-on parts (tag), the back (spine),
 * the channel (glow), the honed edge, the ground bevel behind it, and the flat. Every part but edge is a
 * function of the cell.
 */
function skin(o) {
  const { seed, edge, bevel = null, bevelW = 3.6, spine, flat, chan = null, glow = null, tag = null, spineW = 2.4, rim = null } = o;
  return (p) => {
    const { x, y, z, d } = p;
    if (p.tag) return tag ? tag(p) : J(edge, x, y, z, seed, 0.02);
    if (p.sp < spineW && p.t < 0.97) return spine(p);
    if (chan && chan(p)) return glow(p);
    if (d < 1.1) return p.eg < 3 || p.t > 0.9 ? J(edge, x, y, z, seed + 1, 0.02) : rim ? rim(p) : spine(p);
    if (bevel != null && p.eg < bevelW) return typeof bevel === 'function' ? bevel(p) : J(bevel, x, y, z, seed + 2, 0.03);
    return flat(p);
  };
}

/** The square boss at the middle of the guard: a bright rim, a body, and a heart for a gem to sit in. */
function boss(c, o) {
  const { hx = 4.4, hz = 3.4, rim, body, heart = body, seed, z = G, layers = 8, paint = null } = o;
  emboss(c, shape([-Math.ceil(hx) - 1, Math.ceil(hx), z - Math.ceil(hz) - 1, z + Math.ceil(hz)], rect(0, z, hx, hz, 0.5)), {
    layers,
    paint: paint || ((p) => J(p.d < 0.9 ? rim : p.d < 1.9 ? body : heart, p.x, p.y, p.z, seed, 0.04)),
  });
}

/** A square block of a pommel, the way the old cleavers end. */
function block(c, o) {
  const { z = -23.5, h = 3.5, rim, body, seed, paint = null, layers = 8 } = o;
  emboss(c, shape([-5, 4, Math.floor(z - h) - 1, Math.ceil(z + h)], rect(0, z, 3.6, h, 0.7)), {
    layers,
    paint: paint || ((p) => J(p.d < 0.9 ? rim : body, p.x, p.y, p.z, seed, 0.04)),
  });
}

/** Inlay a line through [x, z] points on both flats, each cell once. */
function trace(c, pts, v, o) {
  const seen = new Set();
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let k = 0; k <= n; k++) {
      const x = Math.round(lerp(ax, bx, k / n));
      const z = Math.round(lerp(az, bz, k / n));
      if (seen.has(`${x},${z}`)) continue;
      seen.add(`${x},${z}`);
      inlay(c, x, z, typeof v === 'function' ? v(x, z) : v, o);
    }
  }
}

/** A quillon swept out from the boss and up toward the blade: a horn on each side. */
function quillons(c, cols, o = {}) {
  const { out = 10.5, up = 7.5, r0 = 2.3, r1 = 0.6, x0 = 4, z0 = G - 0.5, seed = 600, turn = Math.PI / 2, glow = null } = o;
  for (const s of [-1, 1]) {
    horn(c, curve((t) => [s * (x0 + out * Math.sin(t * turn)), 0, z0 + up * (1 - Math.cos(t * turn))], out + up), r0, r1, cols, { seed: seed + (s > 0 ? 3 : 0), glow });
  }
}

/* ------------------------------------------------------------------ */
/* 1. Cinderstorm: Volcanum + Skyrend                                  */
/* ------------------------------------------------------------------ */

function stormcinder(K) {
  const c = K.ctx();
  const OB = { lo: 0x101014, mid: 0x1c1c22, hi: 0x3a3a44, sheen: 0x5c5c70 };
  const LAVA = 0xff5a12;
  const HOT = 0xffe08a;
  const BOLT = 0x8ac8ff;
  const GOLD = { root: 0x8a5e14, body: 0xd09a28, tip: 0xffd860 };
  const SLATE = [0x26344a, 0x3c5170, 0x7890b0];
  // Pommel: a block of obsidian split by a seam of lava.
  block(c, { paint: (p) => (Math.abs(p.pz + 23.5) < 0.7 && p.d > 0.9 ? lit(p.skin ? LAVA : HOT) : J(p.d < 0.9 ? OB.hi : OB.mid, p.x, p.y, p.z, 601, 0.04)) });
  grip(K, c, { wrap: wraps.cord(SLATE[1], SLATE[0]), ferrule: GOLD.body, riser: GOLD.tip });
  // Guard: two of Skyrend's talons gripping a block of obsidian, the storm eye set in it.
  quillons(c, GOLD, { out: 10.5, up: 7.5, r0: 2.4, seed: 602 });
  boss(c, { rim: OB.sheen, body: OB.hi, heart: OB.mid, seed: 603 });
  gem(c, 0, G, 2.2, { core: 0xfff6c0, mid: 0xffc828, rim: 0x8a5e14, glint: 0xffffff }, { bezel: GOLD.tip, pupil: 0x16100c });
  // Blade: obsidian knapped to an edge that still glows from the forge, chipped along the back toward the point.
  const z1 = 126;
  const { spineX, edgeX, S } = cleaver({ S: 6, root: 5, belly: 13.5, at: 0.64, clip: 0.86, tipIn: 5 });
  const chan = channel(3.4, 2.2, 0.07, 0.8);
  slab(c, {
    z1, spineX, edgeX, chan,
    cut: (p) => p.t > 0.58 && p.t < 0.97 && p.sp < 2.7 * (1 - frac((p.z - 4) / 9)) - 0.5,
    add: (cells) => {
      // Three storm pinions swept back off the root of the back.
      [[24, 14], [34, 12], [44, 10]].forEach(([z, len], i) => tooth(cells, -S, z, [-0.72, 1], len, 5.6, 'quill', { q: i }));
    },
    paint: skin({
      seed: 604, chan,
      edge: 0xffc060,
      tag: (p) => J(p.k > 0.74 ? SLATE[1] : p.k > 0.62 ? SLATE[2] : hash3(p.x, 0, p.z, 605) < 0.16 ? 0xa8b4c4 : 0xe6ecf4, p.x, p.y, p.z, 606, 0.03),
      spine: (p) => J(p.d < 0.9 ? OB.sheen : OB.hi, p.x, p.y, p.z, 607, 0.04),
      glow: (p) => lit(hash3(p.x, 1, p.z, 608) < 0.3 ? HOT : LAVA),
      bevel: (p) => J(p.eg < 2.2 ? 0xc8481a : 0x6a2414, p.x, p.y, p.z, 609, 0.04),
      // Conchoidal flakes: broad shallow scallops, a little glassy sheen on the crest of each.
      flat: (p) => {
        const q = frac((p.z * 0.7 + p.x * 1.9) / 11);
        return J(q < 0.1 ? OB.sheen : q < 0.55 ? OB.mid : OB.lo, p.x, p.y, p.z, 610, 0.04);
      },
    }),
  });
  veins(c, (x, y, z, col) => z > 22 && z < 116 && x > 0 && x < 11 && col !== 0xffc060, { scale: 0.17, width: 0.019, glow: LAVA, hot: HOT, seed: 611 });
  // Lightning caught in the glass near the point.
  trace(c, [[-2, 108], [2, 101], [-1, 97], [5, 89], [3, 86], [8, 79]], lit(BOLT));
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 2. Graveknell: Morrowgaunt + Bellwarden                             */
/* ------------------------------------------------------------------ */

function graveknell(K) {
  const c = K.ctx();
  const BR = { lo: 0x3e2a14, mid: 0x6a4a22, hi: 0xa87838, pale: 0xdca85a };
  const VERD = [0x3fa58c, 0x24685a];
  const FIRE = 0x3cff8a;
  const FIREHI = 0xc8ffd8;
  const BONE = { root: 0x8a8068, body: 0xbcb294, tip: 0xe0d8bc };
  const STONE = { lo: 0x353f40, mid: 0x56625f, hi: 0x8c9a90 };
  const TEAL = 0x46f0c0;
  // Pommel: a small bell hung mouth down, a clapper of gravelight in it.
  lathe(c, -29, -19, prof([0, 4.7], [0.22, 4.2], [0.6, 2.9], [0.88, 2.3], [1, 2.6]), (x, y, z, q, f) => {
    if (f < 0.16 && q < 0.62) return null;
    return J(f < 0.12 ? BR.pale : f > 0.4 && f < 0.5 ? BR.hi : q > 0.78 ? BR.mid : BR.lo, x, y, z, 620, 0.04);
  });
  K.ball(c, 0, 0, -29.6, 1.7, FIRE, true);
  K.ball(c, 0, 0, -29.6, 0.9, FIREHI, true);
  grip(K, c, { wrap: wraps.cross(0x8e8a80, 0x221d1a, 6), ferrule: BR.mid, riser: BR.pale });
  // Guard: a course of belfry stone with lit windows, a small bronze bell hanging at each end.
  emboss(c, shape([-15, 14, G - 9, G + 3], any(rect(0, G, 12.6, 2.3, 0.6), both(poly([[10.4, G - 2], [13.6, G - 2], [14.6, G - 7.6], [9.4, G - 7.6]])))), {
    layers: (p) => (p.pz < G - 2.4 ? 4 : p.d < 0.9 ? 4 : 6),
    paint: (p) => {
      if (p.pz < G - 2.4) return J(p.pz < G - 6.4 ? BR.pale : p.d < 0.9 ? BR.hi : BR.mid, p.x, p.y, p.z, 621, 0.04);
      if (Math.abs(Math.abs(p.px) - 7.5) < 1 && Math.abs(p.pz - G) < 1.4 && (p.top || p.bot)) return lit(TEAL);
      return J(p.d < 0.9 ? STONE.hi : (p.x + (p.z & 1) * 2) % 4 === 0 ? STONE.lo : STONE.mid, p.x, p.y, p.z, 622, 0.05);
    },
  });
  for (const s of [-1, 1]) K.ball(c, s * 12, 0, G - 8.4, 1.1, TEAL, true);
  boss(c, { rim: STONE.hi, body: STONE.mid, heart: STONE.lo, seed: 623 });
  gem(c, 0, G, 2.2, { core: 0xc8fff0, mid: TEAL, rim: 0x1a9a80, glint: 0xffffff }, { bezel: BR.pale });
  // Blade: cast like a bell, flaring to a lip at the point, a sound hole through it with the gravelight inside.
  const z1 = 124;
  const { spineX, edgeX, S } = cleaver({ S: 6, root: 5, belly: 14, at: 0.8, clip: 0.93, tipIn: 4, bow: 1.5, round: 2.4 });
  const chan = channel(3.4, 2.2, 0.07, 0.7);
  const hz = Z0 + 0.82 * (z1 - Z0);
  slab(c, {
    z1, spineX, edgeX, chan,
    cut: (p) => Math.hypot(p.x + 0.5 - 3, p.z + 0.5 - hz) < 3.6 && !(Math.abs(p.x + 0.5 - 3) < 0.7 && p.z < hz),
    paint: skin({
      seed: 624, chan,
      edge: 0xf2d696,
      spine: (p) => J(p.d < 0.9 ? BR.pale : (p.z % 16) < 2 ? BR.hi : BR.lo, p.x, p.y, p.z, 625, 0.04),
      rim: (p) => J(BR.pale, p.x, p.y, p.z, 626, 0.03),
      glow: (p) => lit(hash3(p.x, 2, p.z, 627) < 0.22 ? FIREHI : FIRE),
      bevel: BR.hi,
      flat: (p) => {
        const { x, y, z } = p;
        // Reinforcing rings, as round the waist of a bell, and verdigris gathered above each one.
        const ring = ((z - Z0) % 16 + 16) % 16;
        if (ring < 1.5) return J(BR.hi, x, y, z, 628, 0.03);
        if (hash3(x, 0, z, 629) < 0.66 * Math.max(0, 1 - ring / 9)) return J(VERD[hash3(x, 3, z, 630) < 0.5 ? 0 : 1], x, y, z, 631, 0.05);
        return J(p.eg < 6 ? BR.mid : shade(BR.mid, 0.82), x, y, z, 632, 0.04);
      },
    }),
  });
  K.ball(c, 3, 0, hz, 1.9, FIRE, true);
  K.ball(c, 3, 0, hz, 1, FIREHI, true);
  // Antler tines off the back, as Morrowgaunt carries them.
  const tine = (z, out, up, r) => horn(c, curve((t) => [-S - out * Math.sin(t * 1.5), 0, z + up * t + 3 * t * t], out + up), r, 0.6, BONE, { seed: 633 + z });
  tine(48, 10.5, 14, 2.8);
  tine(56, 6, 5, 1.9);
  tine(72, 8, 11, 2.3);
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 3. Rotbriar: Velthra + Quagmaw                                      */
/* ------------------------------------------------------------------ */

function rotbriar(K) {
  const c = K.ctx();
  const HIDE = { lo: 0x1a2416, mid: 0x2b3b22, hi: 0x56703c };
  const BARK = { lo: 0x2a1d14, mid: 0x4a3423, hi: 0x80684a };
  const TOOTH = { lo: 0x9a8a5e, mid: 0xd6caa0, hi: 0xf4ecd0 };
  const THORN = 0x26161b;
  const ROSE = 0xff5068;
  const SAP = 0xffa424;
  const SAPHI = 0xffe28c;
  const WISP = 0x4af0c4;
  const PETAL = { lo: 0x7a1024, mid: 0xc4243e, hi: 0xee5a6c, lip: 0xf8a4b0 };
  const LEAF = { lo: 0x1e3c1a, mid: 0x34662a, hi: 0x5e9a3c };
  // Pommel: a wisp lantern, marsh light behind bars of rusted iron.
  K.ball(c, 0, 0, -24, 2.9, WISP, true);
  K.ball(c, 0, 0, -24, 1.6, 0xc4fff0, true);
  K.ball(c, 0, 0, -24, 4.3, (x, y, z, d) => (d > 0.7 && (Math.abs(x + 0.5) < 1 || Math.abs(y + 0.5) < 1 || Math.abs(z + 24.5) < 1) ? J(d > 0.9 ? 0x8e5426 : 0x2e2a26, x, y, z, 640, 0.05) : null));
  K.rod(c, -20, -19, 2.9, (x, y, z) => J(0x4e4840, x, y, z, 641, 0.04));
  grip(K, c, { wrap: wraps.cord(BARK.mid, BARK.lo), ferrule: LEAF.mid, riser: LEAF.hi });
  // Guard: the crimson bloom, open, on two thorned canes.
  emboss(c, shape([-15, 14, G - 4, G + 5], both(bar(4, G, 13.4, G + 1.8, 2.1, 0.7))), {
    layers: (p) => (p.d < 0.9 ? 2 : 4),
    paint: (p) => J(p.d < 0.9 ? LEAF.hi : (p.x & 3) === 0 ? THORN : LEAF.mid, p.x, p.y, p.z, 642, 0.04),
  });
  // The bloom sits a little up the blade, so its lowest petals clear the fist.
  const R = G + 1.6;
  const petals = any(disc(0, R, 3.2), ...[0, 1, 2, 3, 4].map((i) => disc(Math.sin((i / 5) * Math.PI * 2) * 4.2, R + Math.cos((i / 5) * Math.PI * 2) * 4.2, 3.1)));
  emboss(c, shape([-9, 8, R - 6, R + 8], (x, z) => Math.max(petals(x, z), 5.2 - z)), {
    layers: (p) => (Math.hypot(p.px, p.pz - R) < 3.4 ? 8 : p.d < 0.9 ? 4 : 6),
    paint: (p) => {
      const r = Math.hypot(p.px, p.pz - R);
      return J(p.d < 0.9 ? PETAL.lip : r < 3.4 ? PETAL.lo : r < 5.4 ? PETAL.mid : PETAL.hi, p.x, p.y, p.z, 643, 0.04);
    },
  });
  gem(c, 0, R, 2, { core: SAPHI, mid: SAP, rim: 0xc65e10, glint: 0xffffff });
  // Blade: gator hide on a back of briar, a row of Quagmaw's fangs for the edge, set in the gum.
  const z1 = 124;
  const { spineX, edgeX, S } = cleaver({ S: 5.5, root: 4.5, belly: 9.5, at: 0.6, clip: 0.85, tipIn: 4 });
  const chan = channel(3.2, 2, 0.07, 0.8);
  const span = z1 - Z0;
  slab(c, {
    z1, spineX, edgeX, chan, spineW: 3,
    add: (cells) => {
      for (let z = Z0 + 12; z < Z0 + span * 0.92; z += 7) {
        const t = (z - Z0) / span;
        tooth(cells, edgeX(t) - 1, z, [1, 0.38], 4.6 + 3 * Math.sin(Math.min(1, t * 1.25) * Math.PI), 4.4, 'fang', { thick: 4 });
      }
      for (let z = Z0 + 20; z < Z0 + span * 0.84; z += 13) tooth(cells, -S, z, [-1, -0.55], 5.2, 3.2, 'thorn');
    },
    paint: skin({
      seed: 644, chan, spineW: 3,
      edge: 0x6a1c1c,
      tag: (p) => (p.tag === 'thorn' ? J(p.k > 0.66 ? ROSE : THORN, p.x, p.y, p.z, 645, 0.03) : J(p.k > 0.6 ? TOOTH.hi : p.k < 0.18 ? TOOTH.lo : TOOTH.mid, p.x, p.y, p.z, 646, 0.03)),
      // Bark, ridged along the grain.
      spine: (p) => J(hash3(p.x, 0, p.z >> 3, 647) < 0.4 ? BARK.lo : p.d < 0.9 ? BARK.hi : BARK.mid, p.x, p.y, p.z, 648, 0.05),
      glow: (p) => lit(hash3(p.x, 4, p.z, 649) < 0.2 ? SAPHI : SAP),
      bevel: (p) => J(p.eg < 2 ? 0x8a2a2a : 0x6a1c1c, p.x, p.y, p.z, 650, 0.04),
      bevelW: 3,
      flat: (p) => scaleCol(HIDE.lo, HIDE.mid, HIDE.hi, p.x + 40, p.y, p.z, 4, 651),
    }),
  });
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 4. Trenchbreaker: Grandiose + Varkarn                               */
/* ------------------------------------------------------------------ */

function trenchbreaker(K) {
  const c = K.ctx();
  const PLATE = { lo: 0x2e1416, mid: 0x5a1f22, hi: 0x9a3a36 };
  const GOLD = { lo: 0x7a5c22, mid: 0xb8923a, hi: 0xd8b85a };
  const TUSK = { root: 0xb89a5e, body: 0xd8c08a, tip: 0xf0e0b0 };
  const TIDE = { lo: 0x0d3f58, mid: 0x14697c, hi: 0x2aa2a8 };
  const NACRE = 0xe6eef0;
  const ABYSS = 0x28e0ff;
  const RUBY = { core: 0xffb0b8, mid: 0xff3048, rim: 0x8a1020, glint: 0xffffff };
  // Pommel: a vein crystal in a gold collar.
  crystal(c, [0, 0, -25.5], [0, 0, 1], 6.8, 3.7, { core: 0xffe6a0, mid: 0xffb040, skin: 0xc86a18 }, { seed: 660 });
  K.rod(c, -21, -19, 3, (x, y, z) => J(z === -20 ? GOLD.hi : GOLD.mid, x, y, z, 661, 0.04));
  grip(K, c, { wrap: wraps.bands(PLATE.mid, GOLD.mid, 4), ferrule: GOLD.mid, riser: GOLD.hi });
  // Guard: the Colossus's tusks, and the abyssal pearl in a boss of its plate.
  quillons(c, TUSK, { out: 12, up: 10.5, r0: 2.9, r1: 0.7, seed: 662 });
  boss(c, { hx: 4.8, hz: 3.6, rim: GOLD.hi, body: PLATE.hi, heart: PLATE.mid, seed: 663 });
  gem(c, 0, G, 2.4, { core: 0xffffff, mid: 0xf8e6f2, rim: 0xa8c4cc, glint: 0xffffff }, { bezel: GOLD.hi });
  // Blade: the heaviest of the ten. Ironhide plate down the back half, tide scale below it, a crown of spikes.
  const z1 = 122;
  const { spineX, edgeX } = cleaver({ S: 6.5, root: 5.5, belly: 15, at: 0.7, clip: 0.9, tipIn: 6, round: 3 });
  const chan = channel(3, 2, 0.07, 0.84);
  const plate = (p) => p.sp < 9;
  slab(c, {
    z1, spineX, edgeX, chan,
    raise: (p) => (plate(p) && p.sp >= 5.4 && p.d >= 1.1 && p.t < 0.9 ? 6 : 0),
    add: (cells) => {
      tooth(cells, -3, z1 - 6, [-0.12, 1], 13, 5, 'spike', { thick: 4 });
      tooth(cells, 2, z1 - 9, [0.14, 1], 11, 4.6, 'spike', { thick: 4 });
      tooth(cells, 7, z1 - 15, [0.3, 1], 9, 4.2, 'spike', { thick: 4 });
    },
    paint: skin({
      seed: 664, chan,
      edge: 0xf0f7fa,
      tag: (p) => J(p.k > 0.7 ? 0xffffff : p.k < 0.2 ? 0xa8c4cc : NACRE, p.x, p.y, p.z, 665, 0.02),
      spine: (p) => J(p.d < 0.9 ? GOLD.hi : (p.z % 12) < 2 ? GOLD.lo : GOLD.mid, p.x, p.y, p.z, 666, 0.04),
      glow: (p) => lit(hash3(p.x, 5, p.z, 667) < 0.2 ? 0xd8fdff : ABYSS),
      bevel: 0x8fc4cc,
      flat: (p) => {
        const { x, y, z } = p;
        if (!plate(p) || p.t >= 0.9) return scaleCol(TIDE.lo, TIDE.mid, TIDE.hi, x + 40, y, z, 4, 668);
        // Plates lapped like the Colossus's back: a dark seam, a gold rivet at each end of it.
        const seam = ((z - Z0) % 14 + 14) % 14;
        if (seam < 1) return J(PLATE.lo, x, y, z, 669, 0.04);
        if (p.sp > 8) return J(GOLD.mid, x, y, z, 670, 0.04);
        return J(seam < 3 ? PLATE.hi : p.top || p.bot ? PLATE.mid : PLATE.lo, x, y, z, 671, 0.04);
      },
    }),
  });
  // Ruby facets set down the plate.
  for (const z of [40, 62, 84]) gem(c, 1, z, 1.9, RUBY, { bezel: GOLD.hi });
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 5. Reaping Jaw: Grimthresh + Tyrant Rex                             */
/* ------------------------------------------------------------------ */

function reapingjaw(K) {
  const c = K.ctx();
  const IRON = { lo: 0x2e2a28, mid: 0x4a4440, hi: 0x8a827a };
  const RUST = [0x7e3c18, 0xac5c28];
  const BONE = { root: 0xa8996f, body: 0xdccfac, tip: 0xf0e6cc };
  const FANG = { lo: 0xc8b890, mid: 0xf0e6cc, hi: 0xffffff };
  const GUM = [0x8e3a3c, 0x5a1612];
  const WICKER = { lo: 0x3e2612, mid: 0x6e4420, hi: 0xb07c42 };
  const EMBER = [0xf2520e, 0xffc04a, 0xfff2c0];
  // Pommel: a knuckle of rex bone with a claw curling off it.
  lathe(c, -25, -19, prof([0, 3.2], [0.35, 4.3], [0.7, 2.6], [1, 2.7]), (x, y, z, q, f) => J(q > 0.8 ? BONE.body : f < 0.3 ? BONE.root : BONE.tip, x, y, z, 680, 0.04));
  horn(c, curve((t) => [5.5 * Math.sin(t * 1.9), 0, -25 - 7 * t + 3.4 * t * t], 10), 2.3, 0.6, { root: 0x5c5e62, body: 0x8a8c90, tip: 0xc8cace }, { seed: 681 });
  grip(K, c, { wrap: wraps.cross(0xa88456, WICKER.mid, 5), ferrule: BONE.body, riser: 0xcdb084 });
  // Guard: a rex thigh bone lashed across a boss of woven wicker, the tyrant's eye in it.
  emboss(c, shape([-16, 15, G - 5, G + 5], any(rect(0, G, 12, 1.8, 0.8), both(disc(12.8, G + 1.5, 2.4)), both(disc(12.8, G - 1.5, 2.4)))), {
    layers: (p) => (Math.abs(p.px) > 10.6 ? (p.d < 0.9 ? 4 : 6) : 4),
    paint: (p) => J(p.d < 0.9 ? BONE.tip : Math.abs(p.px) > 10.6 ? BONE.body : (p.x & 7) === 0 ? BONE.root : BONE.body, p.x, p.y, p.z, 682, 0.04),
  });
  boss(c, { hx: 4.4, hz: 3.6, seed: 683, paint: (p) => J(p.d < 0.9 ? WICKER.hi : (p.x + p.z + (p.skin ? 0 : 1)) & 1 ? WICKER.mid : WICKER.lo, p.x, p.y, p.z, 683, 0.05) });
  gem(c, 0, G, 2.2, { core: 0xffe8a0, mid: 0xffa818, rim: 0x8a4a08, glint: 0xffffff }, { bezel: BONE.tip, pupil: 0x16100c });
  // Blade: scythe iron hooked forward at the point, a jaw of fangs down the back, a row of coals in the flat.
  const z1 = 122;
  const span = z1 - Z0;
  const spineX = (t) => (t < 0.7 ? -6 : -6 + 13.4 * ((t - 0.7) / 0.3) ** 1.7);
  const edgeX = prof([0, 5], [0.06, 5], [0.1, 7], [0.55, 11.6, 0.8], [0.8, 14.6], [0.92, 14.8], [0.97, 12.6], [1, 8.6]);
  const chan = (p) => !p.tag && p.sp >= 5 && p.sp < 7.6 && p.t > 0.1 && p.t < 0.74 && (p.z - Z0) % 8 < 5;
  slab(c, {
    z1, spineX, edgeX, chan, spineW: 3,
    add: (cells) => {
      for (let z = Z0 + 14; z < Z0 + span * 0.72; z += 10) {
        const t = (z - Z0) / span;
        tooth(cells, -6, z, [-1, 0.3], 6 + 3.4 * Math.sin(t * Math.PI * 1.25), 5.4, 'fang', { thick: 4 });
      }
    },
    paint: skin({
      seed: 684, chan, spineW: 3,
      edge: 0xd2cabc,
      tag: (p) => J(p.k > 0.62 ? FANG.hi : p.k < 0.16 ? FANG.lo : FANG.mid, p.x, p.y, p.z, 685, 0.02),
      // The gum the fangs stand in.
      spine: (p) => (p.t > 0.74 ? J(p.d < 0.9 ? IRON.hi : IRON.mid, p.x, p.y, p.z, 686, 0.04) : J(p.d < 0.9 ? GUM[0] : hash3(p.x, 0, p.z >> 2, 687) < 0.35 ? GUM[1] : GUM[0], p.x, p.y, p.z, 688, 0.05)),
      glow: (p) => lit(EMBER[Math.floor(hash3(p.x, 6, p.z, 689) * 2.6)]),
      bevel: IRON.hi,
      flat: (p) => {
        const { x, y, z } = p;
        // Rust in patches, hammer marks between.
        const r = hash3(x >> 2, 0, z >> 2, 690);
        if (r < 0.2) return J(RUST[hash3(x, 1, z, 691) < 0.4 ? 1 : 0], x, y, z, 692, 0.06);
        return J(r > 0.8 ? shade(IRON.mid, 0.86) : IRON.mid, x, y, z, 693, 0.05);
      },
    }),
  });
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 6. Winter Eclipse: Dusk Dragon + Yeti King                          */
/* ------------------------------------------------------------------ */

function wintereclipse(K) {
  const c = K.ctx();
  const DUSK = { lo: 0x1a1530, mid: 0x2b2450, hi: 0x4b3f8c };
  const ICE = { deep: 0x3f7fc0, mid: 0x86c4f2, hi: 0xd4f0ff };
  const VIOLET = 0xb25cff;
  const VIOLETHI = 0xf0c8ff;
  const HORN = { root: 0x9a93c4, body: 0xd8d3ee, tip: 0xf5f2ff };
  const FUR = [0x7fa6c8, 0xb4d0e6, 0xdcecf8, 0xf2f9ff];
  // Pommel: the gloom core, cut to a point, in a collar of dusk scale.
  crystal(c, [0, 0, -25.5], [0, 0, 1], 6.6, 3.5, { core: VIOLETHI, mid: VIOLET, skin: DUSK.hi }, { seed: 700 });
  K.rod(c, -21, -19, 3, (x, y, z) => J(z === -20 ? 0x8fb4d8 : DUSK.hi, x, y, z, 701, 0.04));
  grip(K, c, { wrap: wraps.cord(0x4b3a2e, 0x2f241c), ferrule: 0x8fb4d8, riser: ICE.mid });
  // Guard: shards of glacier ice out of a boss of dusk scale, the frost heart in it, rime fur under it.
  for (const s of [-1, 1]) {
    crystal(c, [s * 9, 0, G + 0.6], [s, 0, 0.22], 7.6, 2.7, { core: 0xe6fbff, mid: 0x6fd8ff, skin: ICE.mid }, { seed: 702 });
    crystal(c, [s * 6.4, 0, G + 3.4], [s * 0.5, 0, 1], 4.6, 1.8, { core: 0xe6fbff, mid: 0x6fd8ff, skin: ICE.mid }, { seed: 703 });
  }
  boss(c, { rim: 0x8a7ad0, body: DUSK.hi, heart: DUSK.mid, seed: 704 });
  gem(c, 0, G, 2.2, { core: 0xffffff, mid: 0x6fd8ff, rim: 0x4f8fc8, glint: 0xffffff }, { bezel: ICE.hi });
  furRing(c, HILT.grip1 + 2.5, 2.7, 3, FUR, 705, 0.8, 0.25);
  // Blade: dusk scale along the back, and an edge of clear ice grown over it. A dark sun stands near the guard.
  const z1 = 126;
  const { spineX, edgeX, S } = cleaver({ S: 5.5, root: 4.5, belly: 11.5, at: 0.62, clip: 0.8, tipIn: 2.5 });
  const chan = channel(3, 2, 0.24, 0.84);
  const frost = (p) => p.sp > 7.4 + 1.8 * Math.sin(p.z * 0.33) + (hash3(p.x >> 1, 0, p.z >> 1, 706) - 0.5) * 0.9;
  slab(c, {
    z1, spineX, edgeX, chan,
    paint: skin({
      seed: 707, chan,
      edge: 0xf2fbff,
      spine: (p) => J(p.d < 0.9 ? 0x8a7ad0 : DUSK.hi, p.x, p.y, p.z, 708, 0.04),
      glow: (p) => lit(hash3(p.x, 7, p.z, 709) < 0.14 ? 0xffffff : hash3(p.x, 8, p.z, 710) < 0.3 ? VIOLETHI : VIOLET),
      bevel: ICE.hi,
      flat: (p) => {
        const { x, y, z } = p;
        if (!frost(p)) return scaleCol(DUSK.lo, DUSK.mid, DUSK.hi, x + 40, y, z, 3, 711);
        // Ice: clear blue, with deeper flaws running up through it.
        return J(hash3(x, 0, z >> 3, 712) < 0.22 ? ICE.deep : p.eg < 5 ? ICE.hi : ICE.mid, x, y, z, 713, 0.03);
      },
    }),
  });
  rime(c, (x, y, z) => z > 24 && z < 118 && x < 0, [0xdcecf8, 0xf2f9ff], { chance: 0.07, seed: 714 });
  // The eclipse: a black disc with a corona of ice light round it.
  gem(c, 0, 29, 3.1, { core: 0x0c0818, mid: 0x14102a, rim: 0x1a1530, glint: 0x4b3f8c }, { glow: false, h: 1 });
  for (let a = 0; a < 20; a++) inlay(c, Math.round(0 + Math.cos((a / 20) * Math.PI * 2) * 4.3 - 0.5), Math.round(29 + Math.sin((a / 20) * Math.PI * 2) * 4.3 - 0.5), lit(a % 5 === 0 ? 0xffffff : 0xa9dcff), { rise: 1 });
  // The dragon's scythe horn, swept back off the point.
  horn(c, curve((t) => [-S - 11.5 * Math.sin(t * 1.35), 0, 103 - 15 * t - 5 * t * t], 22), 2.5, 0.6, HORN, { seed: 715, glow: VIOLET });
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 7. Boiling Tide: Volcanum + Grandiose                               */
/* ------------------------------------------------------------------ */

function boilingtide(K) {
  const c = K.ctx();
  const OB = { lo: 0x101014, mid: 0x1c1c22, hi: 0x3a3a44, sheen: 0x5c5c70 };
  const TIDE = { lo: 0x0d3f58, mid: 0x14697c, hi: 0x2aa2a8 };
  const CORAL = { root: 0xb8485a, body: 0xe8707e, tip: 0xffc0c4 };
  const LAVA = 0xff5a12;
  const HOT = 0xffe08a;
  const SEA = 0x28e0ff;
  const HEAT = [[0, HOT], [0.14, LAVA], [0.5, 0xff8a24], [0.66, 0xc8f4ff], [1, SEA]];
  // Pommel: the hearth core in a cup of obsidian.
  K.orb(c, 0, 0, -25, 3.7, HOT, LAVA, 0xa82408);
  K.rod(c, -22, -19, 3.4, (x, y, z) => J(z === -19 ? OB.sheen : OB.hi, x, y, z, 720, 0.04));
  grip(K, c, { wrap: wraps.wire(TIDE.mid, TIDE.lo), ferrule: OB.hi, riser: CORAL.body });
  // Guard: branching coral out of a boss of obsidian, a pearl with fire in its heart.
  for (const s of [-1, 1]) {
    horn(c, curve((t) => [s * (4 + 10 * t), 0, G + 2.4 * t * t], 11), 2.2, 1.1, CORAL, { seed: 721, ridges: 3 });
    horn(c, curve((t) => [s * (8 + 1.6 * t), 0, G + 1 + 7 * t], 8), 1.5, 0.6, CORAL, { seed: 722, ridges: 2 });
    horn(c, curve((t) => [s * (12.4 + 3.4 * t), 0, G + 2 + 5.4 * t], 7), 1.3, 0.6, CORAL, { seed: 723, ridges: 2 });
    horn(c, curve((t) => [s * (10 + 2 * t), 0, G - 0.5 - 4.4 * t], 5), 1.2, 0.6, CORAL, { seed: 724, ridges: 2 });
  }
  boss(c, { rim: OB.sheen, body: OB.hi, heart: OB.mid, seed: 725 });
  gem(c, 0, G, 2.3, { core: HOT, mid: SEA, rim: TIDE.lo, glint: 0xffffff }, { bezel: 0xc4d4dc });
  // Blade: obsidian along the back meeting tide scale at the edge, a wave edge, and a channel that runs from
  // lava at the guard to open sea at the point. Grandiose's fin stands off the back on obsidian rays.
  const z1 = 126;
  const span = z1 - Z0;
  const base = cleaver({ S: 6, root: 5, belly: 12.4, at: 0.66, clip: 0.88, tipIn: 4 });
  const spineX = base.spineX;
  const edgeX = (t) => base.edgeX(t) + (t > 0.1 && t < 0.93 ? 1.3 * Math.sin(t * span * 0.4) * Math.min(1, (t - 0.1) * 12) : 0);
  const chan = channel(3, 2, 0.07, 0.84);
  const shore = (p) => 8.6 + 2.4 * Math.sin(p.z * 0.21);
  slab(c, {
    z1, spineX, edgeX, chan,
    add: (cells) => {
      for (let z = 30; z <= 98; z++) {
        const f = (z - 30) / 68;
        const h = 9.5 * Math.sin(Math.PI * f) ** 0.6;
        for (let k = 0; k < h; k++) grow(cells, -7 - k, z, { tag: 'fin', k: k / 9.5, ray: (z + Math.round(k * 0.8)) % 11 === 0, rim: k > h - 1.4 });
      }
    },
    paint: skin({
      seed: 726, chan,
      edge: 0xf0f7fa,
      tag: (p) => (p.ray ? J(OB.hi, p.x, p.y, p.z, 727, 0.04) : p.rim ? lit(p.k > 0.6 ? HOT : LAVA) : J(mix(0x1f8a9a, 0x8a3a1a, Math.max(0, p.k - 0.35) * 1.3), p.x, p.y, p.z, 728, 0.05)),
      spine: (p) => J(p.d < 0.9 ? OB.sheen : OB.hi, p.x, p.y, p.z, 729, 0.04),
      glow: (p) => lit(ramp(HEAT, p.t / 0.84)),
      bevel: 0x8fc4cc,
      flat: (p) => {
        const { x, y, z } = p;
        const q = p.sp - shore(p);
        // Steam where the two meet.
        if (Math.abs(q) < 0.8) return J(hash3(x, 0, z, 730) < 0.5 ? 0xe8fbff : 0x9fb8c4, x, y, z, 731, 0.03);
        if (q > 0) return scaleCol(TIDE.lo, TIDE.mid, TIDE.hi, x + 40, y, z, 4, 732);
        return J(frac((z * 0.7 + x * 1.9) / 11) < 0.12 ? OB.sheen : hash3(x >> 1, 0, z >> 2, 733) < 0.4 ? OB.lo : OB.mid, x, y, z, 734, 0.04);
      },
    }),
  });
  veins(c, (x, y, z) => z > 20 && z < 84 && x > -1 && x < 4, { scale: 0.2, width: 0.026, glow: LAVA, hot: HOT, seed: 735 });
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 8. Ossuary: Varkarn + Morrowgaunt + Tyrant Rex                      */
/* ------------------------------------------------------------------ */

function titanossuary(K) {
  const c = K.ctx();
  const BONE = { root: 0x8a8068, body: 0xbcb294, tip: 0xe0d8bc };
  const TUSK = { root: 0xb89a5e, body: 0xd8c08a, tip: 0xf0e0b0 };
  const PLATE = { lo: 0x1c0c0e, mid: 0x2e1416, hi: 0x5a1f22 };
  const BRONZE = [0x8c6230, 0xc08a48];
  const FIRE = 0x3cff8a;
  const FIREHI = 0xc8ffd8;
  // Pommel: the knuckle of a rex bone.
  lathe(c, -28, -19, prof([0, 2.8], [0.2, 4.4], [0.45, 3.6], [0.62, 2.3], [1, 2.6]), (x, y, z, q, f) => J(q > 0.82 ? BONE.body : f < 0.45 ? BONE.tip : BONE.root, x, y, z, 740, 0.04), 0.8);
  grip(K, c, { wrap: wraps.cord(0x302925, 0x14110f), ferrule: BRONZE[0], riser: BRONZE[1] });
  // Guard: the Colossus's tusks closing like mandibles, and a skull for a boss with grave-fire in its eyes.
  for (const s of [-1, 1]) horn(c, curve((t) => [s * (4 + 11 * Math.sin(t * 2.25)), 0, G - 1 + 12.5 * t ** 1.2], 22), 2.7, 0.7, TUSK, { seed: 741 });
  boss(c, { hx: 4.6, hz: 4.2, z: G + 0.5, rim: BONE.tip, body: BONE.body, heart: BONE.body, seed: 742 });
  stamp(c, ['.GG..GG.', '.GG..GG.', '...nn...', '........', '.t.tt.t.'], -4, G - 2, { G: lit(FIRE), n: 0x3a3428, t: 0x3a3428 }, { sink: 1 });
  // Blade: a cage of ribs over a hollow of dark plate where grave-fire drifts, vertebrae down the back, a
  // honed edge of bone and a fang for a point.
  const z1 = 124;
  const span = z1 - Z0;
  const { spineX, edgeX, S } = cleaver({ S: 6, root: 5, belly: 13, at: 0.68, clip: 0.88, tipIn: 4.5 });
  const inCage = (p) => !p.tag && p.sp >= 2.4 && p.eg >= 3.6 && p.t > 0.06 && p.t < 0.88;
  const rib = (p) => inCage(p) && ((p.z - 0.85 * p.sp - Z0) % 11 + 11) % 11 < 3.2;
  const hollow = (p) => inCage(p) && !rib(p);
  slab(c, {
    z1, spineX, edgeX, chan: hollow,
    raise: (p) => (rib(p) && p.d >= 1.1 ? 6 : 0),
    cut: (p) => p.t > 0.06 && p.t < 0.86 && p.sp < 1.5 && (p.z - Z0) % 9 >= 7,
    add: (cells) => {
      for (let z = Z0 + 10; z < Z0 + span * 0.86; z += 9) tooth(cells, -S, z, [-1, 0.2], 3.6, 4, 'spur');
    },
    paint: skin({
      seed: 743, chan: hollow,
      edge: 0xf0e6cc,
      tag: (p) => J(p.k > 0.6 ? BONE.tip : BONE.body, p.x, p.y, p.z, 744, 0.03),
      spine: (p) => J(p.d < 0.9 ? BONE.tip : (p.z - Z0) % 9 === 3 ? BONE.root : BONE.body, p.x, p.y, p.z, 745, 0.04),
      glow: (p) => (hash3(p.x, 9, p.z, 746) < 0.13 ? lit(hash3(p.x, 10, p.z, 747) < 0.3 ? FIREHI : FIRE) : J(hash3(p.x, 11, p.z, 748) < 0.3 ? PLATE.hi : p.top || p.bot ? PLATE.mid : PLATE.lo, p.x, p.y, p.z, 749, 0.05)),
      bevel: (p) => J(p.t > 0.9 ? 0xffffff : p.eg < 2 ? BONE.tip : BONE.body, p.x, p.y, p.z, 750, 0.03),
      flat: (p) => J(p.t > 0.88 ? 0xf0e6cc : p.top || p.bot ? BONE.body : BONE.root, p.x, p.y, p.z, 751, 0.04),
    }),
  });
  // A bronze rivet where each rib meets the back.
  for (let z = Z0 + 6; z < Z0 + span * 0.84; z += 11) inlay(c, -3, z, BRONZE[1], { rise: 1 });
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 9. Crowthorn: Skyrend + Velthra + Grimthresh                        */
/* ------------------------------------------------------------------ */

function crowthorn(K) {
  const c = K.ctx();
  const SLATE = { lo: 0x26344a, mid: 0x3c5170, hi: 0x7890b0, pale: 0xd8e0ea };
  const CROW = { lo: 0x0e0e16, mid: 0x1c1c28, hi: 0x3a3a52, sheen: 0x4a4a78 };
  const WICKER = { lo: 0x3e2612, mid: 0x6e4420, hi: 0xb07c42 };
  const THORN = 0x26161b;
  const ROSE = 0xff5068;
  const PETAL = { lo: 0x7a1024, mid: 0xc4243e, hi: 0xee5a6c };
  const BOLT = 0x4a9cff;
  const BOLTHI = 0xd8ecff;
  // Pommel: a rose still in bud.
  lathe(c, -29, -19, prof([0, 1.2], [0.35, 4.3], [0.7, 3.5], [1, 2.4]), (x, y, z, q, f) => {
    if (f > 0.86) return J(0x34662a, x, y, z, 760, 0.04);
    const turn = Math.floor(Math.atan2(y + 0.5, x + 0.5) * 1.6 + f * 6) & 1;
    return J(q > 0.86 && turn ? PETAL.hi : turn ? PETAL.mid : PETAL.lo, x, y, z, 761, 0.04);
  });
  grip(K, c, { wrap: wraps.cross(0xa88456, CROW.mid, 5), ferrule: WICKER.mid, riser: WICKER.hi });
  // Guard: a crow's wings spread from a boss of woven wicker, its red eye in the weave.
  emboss(c, shape([-19, 18, G - 4, G + 11], both(poly([[3.5, G - 2.4], [9, G - 2.7], [15.5, G + 1], [18, G + 7.6], [14.2, G + 4.6], [14.7, G + 9.6], [10.8, G + 4.6], [10.3, G + 8.5], [7.4, G + 3.6], [3.5, G + 2.6]]))), {
    layers: (p) => (p.d < 0.9 ? 2 : 4),
    paint: (p) => J(p.d < 0.9 ? CROW.sheen : (p.x + p.z) % 3 === 0 ? CROW.lo : p.top ? CROW.hi : CROW.mid, p.x, p.y, p.z, 762, 0.04),
  });
  boss(c, { seed: 763, paint: (p) => J(p.d < 0.9 ? WICKER.hi : (p.x + p.z + (p.skin ? 0 : 1)) & 1 ? WICKER.mid : WICKER.lo, p.x, p.y, p.z, 763, 0.05) });
  gem(c, 0, G, 2.1, { core: 0xffc0a0, mid: 0xff4a1a, rim: 0x8a1808, glint: 0xffffff }, { bezel: WICKER.hi, pupil: 0x0e0e16 });
  // Blade: one of Skyrend's pinions. The edge steps out feather by feather, crow coverts lie over the back half,
  // the back itself is a blackthorn cane, and lightning runs up the flat. Two bands of wicker bind it.
  const z1 = 126;
  const span = z1 - Z0;
  const base = cleaver({ S: 5.5, root: 4.5, belly: 13, at: 0.6, clip: 0.84, tipIn: 3.5 });
  const spineX = base.spineX;
  const FEATHER = 13;
  const step = (z) => frac((z - Z0 - 4) / FEATHER);
  const edgeX = (t) => base.edgeX(t) - (t > 0.14 && t < 0.95 ? 2.7 * (1 - step(Z0 + t * span)) : 0);
  const zig = (z) => 1.6 * (Math.abs(frac(z / 12) * 2 - 1) * 2 - 1);
  const chan = (p) => !p.tag && p.t > 0.1 && p.t < 0.84 && Math.abs(p.sp - 5.2 - zig(p.z)) < 0.9;
  const band = (p) => !p.tag && p.sp >= 2.4 && ((p.z >= 17 && p.z <= 20) || (p.z >= 62 && p.z <= 65));
  slab(c, {
    z1, spineX, edgeX, chan,
    raise: (p) => (band(p) && p.d >= 1.1 ? 6 : 0),
    add: (cells) => {
      for (let z = Z0 + 14; z < Z0 + span * 0.82; z += 12) tooth(cells, -5.5, z, [-1, -0.5], 5.4, 3.2, 'thorn');
    },
    paint: (p) => {
      const { x, y, z, d } = p;
      if (p.tag) return J(p.k > 0.66 ? ROSE : THORN, x, y, z, 764, 0.03);
      if (band(p) && d >= 1.1) return J((x + (p.skin ? 0 : 1)) & 1 ? WICKER.hi : WICKER.mid, x, y, z, 765, 0.05);
      if (p.sp < 2.4 && p.t < 0.97) return J(d < 0.9 ? 0x48303a : hash3(x, 0, z >> 2, 766) < 0.3 ? 0x140b0e : THORN, x, y, z, 767, 0.04);
      if (chan(p)) return lit(Math.abs(p.sp - 5.2 - zig(z)) < 0.4 ? BOLTHI : BOLT);
      if (d < 1.1) return J(p.eg < 1.6 || p.t > 0.9 ? 0xf4f8fc : SLATE.pale, x, y, z, 768, 0.02);
      // Crow coverts over the back half.
      if (p.sp < 8.6 - 1.4 * step(z)) return scaleCol(CROW.lo, CROW.mid, CROW.sheen, x + 40, y, z, 5, 769);
      // The vane of each primary: barbs slanting off a pale shaft, paler toward the tip of the feather.
      const s = step(z);
      if (s < 0.09) return J(SLATE.pale, x, y, z, 770, 0.03);
      if (p.eg < 2.6) return J(mix(SLATE.hi, SLATE.pale, 0.5), x, y, z, 771, 0.03);
      return J((z + x) % 3 === 0 ? SLATE.lo : s > 0.7 ? SLATE.hi : SLATE.mid, x, y, z, 772, 0.03);
    },
  });
  return c.done();
}

/* ------------------------------------------------------------------ */
/* 10. Gatefall: all nine greater bosses                               */
/* ------------------------------------------------------------------ */

/** The nine cores, guard to point: Volcanum, Varkarn, Morrowgaunt, Bellwarden, Velthra, Skyrend, Quagmaw, Grimthresh, Grandiose. */
const NINE = [
  { core: 0xffe08a, mid: 0xff5a12, rim: 0x8a2408 },
  { core: 0xffb0b8, mid: 0xff3048, rim: 0x8a1020 },
  { core: 0xc8ffd8, mid: 0x3cff8a, rim: 0x0a5a32 },
  { core: 0xc8fff0, mid: 0x46f0c0, rim: 0x1a9a80 },
  { core: 0xffe28c, mid: 0xffa424, rim: 0xc65e10 },
  { core: 0xeaf6ff, mid: 0x5a9cff, rim: 0x26344a },
  { core: 0xd6ff7a, mid: 0x8ed636, rim: 0x46761a },
  { core: 0xfff2c0, mid: 0xffc04a, rim: 0xa82408 },
  { core: 0xffffff, mid: 0xf4c8ea, rim: 0xa8c4cc },
];

function ninegates(K) {
  const c = K.ctx();
  const DARK = { lo: 0x1c1f26, mid: 0x2c3038, hi: 0x4a505c };
  const GOLD = { lo: 0x7a5c22, mid: 0xb8923a, hi: 0xe6c86a };
  const GATE = 0xc15cff;
  // Pommel: a square block, as the old cleavers end, a gate stone in each face.
  block(c, { paint: (p) => (Math.hypot(p.px, p.pz + 23.5) < 1.5 && (p.top || p.bot) ? lit(GATE) : J(p.d < 0.9 ? GOLD.hi : p.d < 1.9 ? GOLD.mid : DARK.mid, p.x, p.y, p.z, 780, 0.04)) });
  grip(K, c, { wrap: wraps.cord(0xd8d0bc, 0xa89c84), ferrule: GOLD.mid, riser: GOLD.hi });
  // Guard: a blocky bar stepped out at each end and turned down, trimmed in gold, the gate itself in the boss.
  emboss(c, shape([-17, 16, G - 7, G + 4], any(rect(0, G, 13, 2.3, 0.4), both(rect(13.8, G - 0.6, 2.3, 3.6, 0.5)), both(rect(14.6, G - 4.6, 1.5, 1.6, 0.4)))), {
    layers: (p) => (Math.abs(p.px) > 11.4 ? 8 : 6),
    paint: (p) => J(p.d < 0.9 ? GOLD.hi : p.d < 1.8 ? GOLD.mid : (p.x & 3) === 0 ? DARK.hi : DARK.mid, p.x, p.y, p.z, 781, 0.04),
  });
  boss(c, { hx: 5, hz: 4.4, layers: 10, rim: GOLD.hi, body: GOLD.mid, heart: DARK.mid, seed: 782 });
  gem(c, 0, G, 2.7, { core: 0xffffff, mid: GATE, rim: 0x4b3f8c, glint: 0xffffff }, { bezel: GOLD.hi });
  // Blade: a dark slab with a line of gold let in round it, and the nine cores set down the channel with a
  // rune between each pair.
  const z1 = 128;
  const span = z1 - Z0;
  const { spineX, edgeX } = cleaver({ S: 6.5, root: 5.5, belly: 14, at: 0.7, clip: 0.9, tipIn: 4 });
  const chan = channel(3.2, 3, 0.06, 0.86);
  slab(c, {
    z1, spineX, edgeX, chan,
    paint: skin({
      seed: 783, chan,
      edge: 0xf6f0de,
      spine: (p) => J(p.d < 0.9 ? GOLD.hi : (p.z - Z0) % 12 === 0 ? GOLD.lo : GOLD.mid, p.x, p.y, p.z, 784, 0.04),
      glow: (p) => J(p.sp < 3.9 || p.sp >= 5.5 ? GOLD.lo : 0x0e1014, p.x, p.y, p.z, 785, 0.03),
      bevel: 0x9aa0ac,
      flat: (p) => {
        const { x, y, z, d } = p;
        if (d > 4.2 && d < 5.2 && p.eg > 4 && p.t > 0.05) return J(GOLD.mid, x, y, z, 786, 0.03);
        return J(frac((z + x * 1.4) / 17) < 0.5 ? DARK.mid : shade(DARK.mid, 0.86), x, y, z, 787, 0.03);
      },
    }),
  });
  NINE.forEach((cols, i) => {
    const z = Math.round(Z0 + (0.105 + i * 0.088) * span);
    gem(c, -1.5, z, 1.7, { ...cols, glint: 0xffffff }, { bezel: GOLD.hi });
    if (i < NINE.length - 1) for (const y of [-1, 0]) rune(c, -2, y, z + 5, 0xc8b0ff, 788 + i);
  });
  return c.done();
}

const SCULPTS = { stormcinder, graveknell, rotbriar, trenchbreaker, reapingjaw, wintereclipse, boilingtide, titanossuary, crowthorn, ninegates };

/** Builders for the legendary greatswords, keyed by held id. */
export function legendGreatswords(K) {
  return Object.fromEntries(Object.entries(SCULPTS).map(([id, fn]) => [id, () => fn(K)]));
}

/** Held ids of the legendary greatswords. */
export const LEGEND_GREATSWORDS = Object.keys(SCULPTS);
