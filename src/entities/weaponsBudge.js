/**
 * Budgefang dragon weapons: grown from fang and horn, wrapped in green scale
 * and hide, fitted in belly-gold, with the dragon's ember-green vein glowing
 * through. Every piece reads as a part of the dragon: fangs become blades,
 * horns become prods and tusks, claws tip the bows.
 */
import { BUDGE as P } from '../data/budge.js';
import { J, lerp, shade, mix, hash3, sweep, curve, tube, horn, teethRow, eyeGem, membrane, scaleCol, scaleGrip, spiralGrip, bowShape, crossbowShape } from './monsterKit.js';
import { HILT, prof, outline, shape, tooth, emboss, poly, inlay, gem } from './greatswordKit.js';
import { shaft, wood, staffGrip, band, coil, orb, motes } from './staffKit.js';

const GRIP = [P.scaleLo, P.scale, P.scaleHi];
const GOLD = P.bellyDark;
const GOLD_HI = P.belly;
const HORN = { root: shade(P.hornDark, 0.7), body: mix(P.horn, P.hornDark, 0.35), tip: P.tooth };
const VEIN = P.vein;
const EMBER = P.ember;

const IVORY = mix(P.horn, P.hornDark, 0.42);
const GUM = P.mouth;

/**
 * Ivory of a fang: it grows out of a red gum line, darkens to old ivory with
 * long growth streaks, carries the glowing vein, and whitens to enamel at the
 * edge and tip.
 */
function fang(p, o = {}) {
  const { vein = true, veinW = 0.16, gum = 0.1, emberEvery = 7 } = o;
  const { t, u, ed, z, y, top, x } = p;
  if (t < gum * 0.55) return J(((x + z) & 1) ? GUM : shade(GUM, 0.78), x, y, z, 299, 0.05);
  if (ed < 1.2) return J(P.tooth, x, y, z, 300, 0.02);
  if (ed < 2.2) return J(mix(P.tooth, P.horn, 0.5), x, y, z, 297, 0.03);
  if (vein && u < veinW && t > gum + 0.02 && t < 0.86) {
    if (top || p.bot) return z % emberEvery === 0 ? { c: EMBER, g: true } : { c: VEIN, g: true };
    return shade(P.scaleLo, 0.8);
  }
  if (vein && u < veinW + 0.1 && t > gum + 0.02 && t < 0.86 && (top || p.bot)) return J(P.scaleLo, x, y, z, 298, 0.04);
  if (t < gum) return J(z % 2 ? P.hornDark : shade(P.hornDark, 0.8), x, y, z, 301, 0.04);
  const streak = hash3(Math.round(x * 0.6), 0, Math.floor(z / 7), 296) < 0.3 ? 0.88 : 1;
  const growth = z % 9 === 0 ? 0.86 : 1;
  const tone = t > 0.78 ? mix(IVORY, P.tooth, (t - 0.78) / 0.22) : mix(IVORY, P.horn, u * 0.6);
  return J(shade(tone, streak * growth * (top ? 1.05 : 0.9)), x, y, z, 302, 0.035);
}

/** Dragon jaw guard: gold bar with a row of teeth biting up the blade and an eye on each face. */
function jawGuard(K, c, z, half, o = {}) {
  const { teeth = 7, tusk = 0 } = o;
  for (let x = -half; x < half; x++) {
    const u = Math.abs(x + 0.5) / half;
    const zz = z + Math.round(u * u * 3);
    const ny = u < 0.3 ? 6 : u < 0.7 ? 5 : 3;
    for (let y = -Math.floor(ny / 2); y < ny - Math.floor(ny / 2); y++)
      for (let d = 0; d < (u < 0.4 ? 4 : 3); d++) c.set(x, y, zz + d, J(d === 0 || u > 0.85 ? GOLD : scaleCol(P.bellyDark, GOLD_HI, P.belly, x, y, zz + d, 2, 303), x, y, zz + d, 304, 0.04));
  }
  teethRow(c, [-half + 2, 0, z + 4], [half - 3, 0, z + 4], teeth, [0, 0, 1], 4, 1.3, { body: P.tooth, tip: 0xffffff });
  for (const sy of [-1, 1]) eyeGem(c, [0, sy * 3.2, z + 1.5], 2.1, P.eye, P.pupil, GOLD);
  if (tusk) {
    for (const dir of [-1, 1]) {
      horn(c, curve((t) => [dir * (half - 1 + t * tusk * 0.45), 0, z + 2 + t * tusk + Math.sin(t * Math.PI) * 2], tusk), 2.4, 0.6, HORN, { ridges: 5 });
    }
  }
}

/** Pommel: a short curled horn. */
function hornPommel(c, z, len = 9) {
  horn(c, curve((t) => [Math.sin(t * 2.2) * 3.5, 0, z - t * len + (1 - Math.cos(t * 2.2)) * 1.5], len), 3.0, 0.7, HORN, { ridges: 4 });
}

function budgeBlade(K) {
  const c = K.ctx();
  scaleGrip(K, c, -6, 10, 2.1, GRIP, GOLD);
  hornPommel(c, -7);
  jawGuard(K, c, 11, 11, { teeth: 7 });
  sweep(c, {
    z0: 16, z1: 94,
    right: (t) => 6 * (1 - t ** 1.7) + 0.4,
    left: (t) => 5 * (1 - t ** 1.25) + 0.4,
    bend: (t) => -7 * t ** 2.2,
    thick: (t) => Math.round(lerp(6, 2, t)),
    paint: (p) => fang(p),
    teeth: [{ side: -1, from: 0.5, to: 0.86, every: 4, len: 3, base: 3, col: P.horn, tip: P.tooth }],
  });
  return c.done();
}

/**
 * Fangreaver: the dragon's own skull for a guard, jaws clenched on the root of a great fang. The fang's back
 * edge is sawn into teeth, the ember vein runs up its fuller, and two tusks sweep out from the jaw.
 */
function budgeGreatsword(K) {
  const c = K.ctx();
  const IV = { lit: 0xe2d7b0, flat: 0xc6b78c, shadow: 0x9c885c };
  scaleGrip(K, c, HILT.grip0, HILT.grip1, 2.3, GRIP, GOLD);
  K.rod(c, HILT.riser, HILT.riser + 1, 2.75, (x, y, z) => J(z === HILT.riser ? GOLD : GOLD_HI, x, y, z, 305, 0.04));
  hornPommel(c, HILT.pommel, 10);
  // The skull, seen from above on either flat: snout up the blade, gold brows over burning eyes.
  const skull = poly([[-5.2, 7.5], [5.2, 7.5], [7.2, 10.5], [6.2, 14.5], [3.6, 20], [2.8, 24.4], [-2.8, 24.4], [-3.6, 20], [-6.2, 14.5], [-7.2, 10.5]]);
  emboss(c, shape([-9, 8, 6, 26], skull), {
    layers: (p) => Math.min(p.pz < 15 ? 10 : p.pz < 19.5 ? 8 : 6, 2 * Math.ceil((p.d + 0.5) * 1.3)),
    paint: (p) => {
      const { x, y, z, px, pz } = p;
      const ax = Math.abs(px);
      const face = p.top || p.bot;
      // Brows slant down toward the snout, the way a dragon scowls.
      if (face && Math.abs(pz - (16.2 - 0.42 * ax)) < 1 && ax > 1.2 && ax < 6.2) return J(GOLD_HI, x, y, z, 320, 0.03);
      if (face && pz > 23) return (x & 1) ? P.tooth : J(GUM, x, y, z, 321, 0.04);
      if (face && pz > 21 && pz < 22 && ax > 0.9 && ax < 2.1) return P.pupil;
      if (ax < 1 && pz > 15.6) return J(P.scaleHi, x, y, z, 322, 0.04);
      if (p.d < 0.9 && pz < 11) return J(GOLD, x, y, z, 323, 0.04);
      return scaleCol(P.scaleLo, P.scale, mix(P.scale, P.scaleHi, 0.5), x + 12, y + 8, z, 3, 324);
    },
  });
  for (const s of [-1, 1]) gem(c, s * 3.5, 11.8, 1.5, { core: 0xfff3a8, mid: P.eye, rim: 0xb07a10, glint: 0xffffff }, { pupil: P.pupil, h: 1 });
  // Fangs standing out of the lip, biting the blade.
  for (const x of [-3, 2]) inlay(c, x, 24, P.tooth, { rise: 1 });
  // Tusks from the hinge of the jaw, out and up.
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (6.4 + 9.6 * Math.sin(t * 1.45)), 0, 10.4 + 14 * t ** 1.6], 20), 2.3, 0.55, HORN, { ridges: 5 });

  // The fang: enamel on the cutting edge, old ivory behind it, a saw of teeth down the back.
  const z0 = 22;
  const z1 = 122;
  const right = prof([0, 3.4], [0.06, 6.4], [0.2, 8.6], [0.62, 9], [0.82, 7], [1, 0.5]);
  const left = prof([0, 3.4], [0.06, 5.4], [0.15, 6.8], [0.75, 6.6], [0.9, 4], [1, 0.3]);
  const bend = (t) => 2.4 * t ** 2.2;
  const cells = outline({ z0, z1, right, left, bend });
  for (let z = z0 + 16; z <= z0 + 76; z += 7) {
    const t = (z - z0) / (z1 - z0);
    tooth(cells, bend(t) - left(t) + 0.6, z, [-1, 0.95], 5.2, 4.4, 'saw');
  }
  const vein = (p) => {
    if (p.tag || p.t < 0.07 || p.t > 0.8) return 0;
    const q = p.x + 1;
    const w = Math.min(1, (0.8 - p.t) * 40);
    return Math.abs(q) < w ? 1 : Math.abs(q) < w + 1 ? 2 : 0;
  };
  emboss(c, cells, {
    layers: (p) => (p.tag ? (p.d < 0.9 ? 2 : 4) : vein(p) === 1 ? 2 : p.side > 0 ? (p.d < 1.1 ? 2 : p.d < 3.1 ? 4 : 6) : p.d < 1.1 ? 4 : 6),
    paint: (p) => {
      const { x, y, z, d, t, side } = p;
      if (p.tag) return J(p.k > 0.62 ? P.tooth : p.d < 0.9 ? IV.lit : IV.flat, x, y, z, 325, 0.03);
      if (t < 0.035) return J(((x + z) & 1) ? GUM : shade(GUM, 0.76), x, y, z, 326, 0.05);
      const v = vein(p);
      if (v === 1) return { c: z % 6 === 0 ? EMBER : hash3(x, y, z, 327) < 0.3 ? 0xc8ff9a : VEIN, g: true };
      if (v === 2) return J(P.scaleLo, x, y, z, 328, 0.04);
      if (d < 1.1) return J(side > 0 ? P.tooth : IV.lit, x, y, z, 329, 0.02);
      if (side > 0 && d < 3.1) return J(mix(IV.lit, P.tooth, d < 2.1 ? 0.55 : 0.15), x, y, z, 330, 0.02);
      // Growth rings bow across the fang, and it darkens toward the gum.
      const ring = (z + Math.round(Math.abs(p.off) * 0.7)) % 12 === 0;
      const streak = hash3(Math.round(x * 0.6), 0, Math.floor(z / 7), 331) < 0.3 ? 0.9 : 1;
      const tone = t < 0.16 ? mix(IV.shadow, IV.flat, t / 0.16) : t > 0.74 ? mix(IV.flat, P.tooth, (t - 0.74) / 0.3) : side < 0 ? mix(IV.flat, IV.shadow, 0.35) : IV.flat;
      return J(shade(ring ? mix(tone, IV.shadow, 0.6) : tone, streak), x, y, z, 332, 0.035);
    },
  });
  return c.done();
}

function budgeDual(K) {
  const c = K.ctx();
  scaleGrip(K, c, -4, 8, 1.8, GRIP, GOLD);
  K.ball(c, 0, 0, -6, 2.4, (x, y, z) => J(GOLD_HI, x, y, z, 306, 0.04));
  // Claw guard: two short claws hooking toward the blade.
  K.rod(c, 9, 11, 3.2, (x, y, z) => J(GOLD, x, y, z, 307, 0.04));
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (3 + t * 4), 0, 10 + t * 5 + t * t * 2], 7), 1.6, 0.5, { root: P.claw, body: P.claw, tip: 0xffffff });
  eyeGem(c, [0, 2.6, 10], 1.5, P.eye, P.pupil, null);
  sweep(c, {
    z0: 12, z1: 64,
    right: (t) => 4 * (1 - t ** 1.5) + 0.4,
    left: (t) => 2.6 * (1 - t ** 1.1) + 0.4,
    bend: (t) => 13 * t ** 1.9,
    thick: (t) => Math.round(lerp(4, 2, t)),
    paint: (p) => fang(p, { veinW: 0.22, gum: 0.08 }),
  });
  return c.done();
}

function budgeMaul(K) {
  const c = K.ctx();
  const T = K.THEMES.budge;
  K.haft(c, T, -14, 62, 2, T.wood, 0);
  scaleGrip(K, c, -12, 26, 2.3, GRIP, GOLD);
  for (const z of [40, 47]) K.ringAt(c, z, 2.3, GOLD, z);
  hornPommel(c, -15, 8);
  // Head: a scaled barrel lying across the haft, belly-gold striking faces.
  for (let z = 52; z <= 80; z++)
    for (let y = -8; y < 8; y++)
      for (let x = -11; x < 11; x++) {
        const ax = Math.abs(x + 0.5) / 11;
        const r = Math.hypot((y + 0.5) / 8, (z - 66) / 14.5);
        if (r > 1) continue;
        const face = ax > 0.86;
        const band = Math.abs(ax - 0.62) < 0.07 || Math.abs(ax - 0.22) < 0.05;
        let col;
        if (face) col = r > 0.82 ? J(GOLD, x, y, z, 308, 0.04) : J(((y + z) & 3) === 0 ? GOLD : GOLD_HI, x, y, z, 309, 0.04);
        else if (band) col = J(GOLD, x, y, z, 310, 0.04);
        else col = scaleCol(P.scaleLo, P.scale, P.scaleHi, x, y, z, 3, 311);
        c.set(x, y, z, col);
      }
  // Teeth ring around each striking face.
  for (const dir of [-1, 1]) {
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      const py = Math.cos(ang) * 6.5;
      const pz = 66 + Math.sin(ang) * 12;
      teethRow(c, [dir * 11, py, pz], [dir * 11, py, pz], 1, [dir, 0, 0], 3, 1.1, { body: P.tooth, tip: 0xffffff }, 312 + a);
    }
    // A great tusk out of each side, curving up and in.
    horn(c, curve((t) => [dir * (10 + t * 13 - t * t * 4), 0, 62 + t * 16 + t * t * 12], 30), 3.6, 0.7, HORN, { ridges: 8 });
  }
  // Eyes on the flats make the head a dragon's.
  for (const sy of [-1, 1]) for (const dx of [-4, 3]) eyeGem(c, [dx, sy * 7.6, 72], 1.9, P.eye, P.pupil, GOLD);
  // Front horn spike with a vein of ember.
  horn(c, curve((t) => [0, 0, 80 + t * 24], 24), 4.0, 0.6, HORN, { ridges: 6, glow: VEIN });
  return c.done();
}

function budgeSpear(K) {
  const c = K.ctx();
  const T = K.THEMES.budge;
  K.haft(c, T, -30, 104, 2, T.wood, 0);
  spiralGrip(K, c, -6, 30, 2.25, P.hornDark, shade(T.wood, 0.8), GOLD);
  for (const z of [52, 53, 74, 75]) K.ringAt(c, z, 2.2, z & 1 ? GOLD_HI : GOLD, z);
  for (let z = 56; z <= 70; z++) K.rod(c, z, z, 2.3, (x, y, zz) => scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 2, zz, 2, 313));
  horn(c, curve((t) => [0, 0, -30 - t * 9], 9), 2.6, 0.5, HORN);
  // Horn collar: four horns sweeping back down the shaft.
  K.rod(c, 99, 106, 3.4, (x, y, z) => J(z === 102 ? GOLD_HI : GOLD, x, y, z, 314, 0.04));
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 2 + Math.PI / 4;
    horn(c, curve((t) => [Math.cos(ang) * (3 + t * 7), Math.sin(ang) * (3 + t * 7), 104 - t * 14 + t * t * 3], 16), 2.2, 0.5, HORN, { ridges: 4 });
  }
  // Fang head, slightly hooked, with a pair of small fang barbs.
  sweep(c, {
    z0: 106, z1: 152,
    right: (t) => 5.6 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.08)) ** 0.8 * (1 - t ** 3) + 0.4,
    left: (t) => 5.6 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.08)) ** 0.8 * (1 - t ** 2) + 0.4,
    bend: (t) => -3 * t ** 2.5,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => fang(p, { veinW: 0.2, gum: 0.07 }),
  });
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (5 + t * 4), 0, 112 - t * 7], 8), 1.6, 0.5, { root: P.horn, body: P.horn, tip: P.tooth });
  return c.done();
}

/**
 * Emberhorn War Staff: a dragon's brow for a socket, two great horns swept out and back in like a lyre, wing
 * membrane webbed between them, and four gilt talons closed on an ember that never goes out.
 */
function budgeStaff(K) {
  const c = K.ctx();
  const T = K.THEMES.budge;
  const scales = (size, seed) => (x, y, z) => scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 6, y + 6, z, size, seed);
  // Foot: a horn spike in a gold shoe.
  horn(c, curve((t) => [0, 0, -14 - t * 10], 10), 2.8, 0.5, HORN, { ridges: 3 });
  shaft(c, -15, -12, prof([0, 3.1], [0.4, 3.4], [1, 2.5]), (x, y, z) => J(z === -14 ? GOLD_HI : GOLD, x, y, z, 330, 0.04));
  // Dragonwood, swelling into the socket, with the ember vein wound up it.
  shaft(c, -11, 86, prof([0, 2], [0.86, 2], [1, 3]), wood(T.wood, 331));
  coil(c, 34, 84, { rad: 2.2, r: 0.85, turns: 3, paint: (f, x, y, z) => ({ c: z % 7 === 0 ? EMBER : VEIN, g: true }) });
  staffGrip(c, { wrap: scales(2, 230), ferrule: GOLD, riser: GOLD_HI });
  // Two sleeves of scaled hide, each between gold bands.
  for (const z0 of [42, 62]) {
    shaft(c, z0, z0 + 9, 2.5, scales(3, 332));
    band(c, z0 - 1, 2.5, GOLD, { seed: 333 });
    band(c, z0 + 10, 2.5, GOLD_HI, { seed: 334 });
  }
  // Socket: a gold cup, then the dragon's scaled brow with an eye on each face.
  shaft(c, 84, 88, prof([0, 3.2], [0.5, 3.6], [1, 4.6]), (x, y, z) => J(z === 86 ? GOLD_HI : GOLD, x, y, z, 336, 0.04));
  shaft(c, 89, 101, (f) => 4 + Math.sin(f * Math.PI) ** 0.8 * 2.7, (x, y, z) => (z === 101 ? J(GUM, x, y, z, 337, 0.05) : scales(3, 340)(x, y, z)));
  for (const sy of [-1, 1]) {
    // A slit-pupilled eye set into the skin of the brow, rimmed in gold.
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx < 3; dx++) {
        const q = Math.hypot(dx + 0.5, (dz + 0.5) * 0.85) / 2.9;
        if (q > 1) continue;
        for (let y = 9; y >= 2; y--) {
          const yy = sy > 0 ? y : -y - 1;
          if (!c.has(dx, yy, 95 + dz)) continue;
          if (q > 0.74) c.set(dx, yy, 95 + dz, J(GOLD_HI, dx, yy, dz, 339, 0.03));
          else if (Math.abs(dx + 0.5) < 0.6 && Math.abs(dz) < 2) c.set(dx, yy, 95 + dz, P.pupil);
          else c.set(dx, yy, 95 + dz, q < 0.4 ? 0xffe060 : P.eye, true);
          break;
        }
      }
    tube(c, curve((t) => [lerp(-4.4, 4.4, t), sy * (6.3 - Math.abs(t - 0.5) * 3.4), 98.6 - Math.abs(t - 0.5) * 2.4], 10), 0.9, (t, d, x, y, z) => J(GOLD_HI, x, y, z, 338, 0.03));
  }
  // A crown of teeth round the cradle.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    tube(c, curve((t) => [Math.cos(a) * (5 + t * 1.6), Math.sin(a) * (5 + t * 1.6), 101 + t * 4.4], 5), (t) => lerp(1.25, 0.4, t), (t, d, x, y, z) => J(t > 0.55 ? 0xffffff : P.tooth, x, y, z, 341, 0.02));
  }
  // The great horns, and the wing membrane webbed from the cradle to each.
  const hx = (s) => 4 + 16 * Math.sin(Math.PI * 0.78 * s);
  for (const dir of [-1, 1]) {
    for (const y of [-1, 0]) {
      membrane(c, 98, 119, (t) => dir * (5 + t * t * 8.5), (t) => dir * (hx((4 + t * 21) / 34) - 1.5), y, { body: P.membrane, edge: P.membraneHi, vein: P.scaleLo }, { vein: 5, seed: 342 });
    }
    horn(c, curve((s) => [dir * hx(s), 0, 94 + s * 34], 46), 4.3, 0.7, HORN, { ridges: 11, seed: 343 });
    // A second, smaller horn behind the first, as on the dragon's own crest.
    horn(c, curve((s) => [dir * (5 + s * 12), 0, 91 + s * 6 - s * s * 9], 14), 2.4, 0.5, HORN, { ridges: 4, seed: 344 });
  }
  // Four gilt talons closed over the ember.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const R = (t) => 3.6 + Math.sin(t * 2.6) * 7.3;
    horn(c, curve((t) => [Math.cos(a) * R(t), Math.sin(a) * R(t), 100 + t * 22], 30), 2.2, 0.5, { root: GOLD, body: P.claw, tip: 0xffffff }, { ridges: 3, seed: 345 });
  }
  orb(c, [0, 0, 113], 7.6, [0xffe070, 0xffb224, 0xff7a12, 0xf04a0a, 0xc02c06], { kind: 'flame', arms: 4, seed: 346 });
  // The ember burns up through the talons: a tongue of fire that ends in the dragon's own green.
  tube(c, curve((t) => [Math.sin(t * 5) * 1.6, Math.cos(t * 4) * 1.2 - 1.2, 119 + t * 12], 14), (t) => lerp(3, 0.5, t ** 0.8), (t, d) => ({ c: t < 0.28 ? 0xfff2a0 : t < 0.6 ? (d < 0.5 ? 0xffd24a : EMBER) : t < 0.82 ? 0xff5a12 : VEIN, g: true }));
  motes(c, [0, 0, 118], 9, 15, 16, [VEIN, EMBER, 0xfff2a0], 347);
  return c.done();
}

function budgeWand(K) {
  const c = K.ctx();
  scaleGrip(K, c, -6, 20, 1.8, GRIP, GOLD);
  hornPommel(c, -7, 6);
  K.rod(c, 21, 25, 2.8, (x, y, z) => J(z === 23 ? GOLD_HI : GOLD, x, y, z, 317, 0.04));
  teethRow(c, [-2, 0, 25], [2, 0, 25], 3, [0, 0, 1], 3, 1, { body: P.tooth, tip: 0xffffff }, 318);
  // A whole fang, root to tip, with the vein glowing up its length.
  tube(c, curve((t) => [-Math.round(t * t * 8), 0, 26 + t * 32], 34), (t) => lerp(2.9, 0.9, t), (t, d, x, y, z) => {
    if (d < 0.4 && t > 0.05 && t < 0.9) return { c: z % 6 === 0 ? EMBER : VEIN, g: true };
    return J(t < 0.12 ? P.hornDark : t > 0.85 ? P.tooth : P.horn, x, y, z, 319, 0.03);
  });
  // Membrane frill where the fang leaves the grip.
  for (const dir of [-1, 1]) membrane(c, 26, 40, () => dir * 2, (t) => dir * (3 + Math.sin(t * Math.PI) * 6), 0, { body: P.membrane, edge: P.membraneHi, vein: P.scaleLo }, { vein: 3 });
  K.orb(c, -8, 0, 62, 4.4, 0xfff2a0, EMBER, 0xff6a12);
  for (const [x, y, z] of [[-12, 2, 66], [-4, -3, 67], [-9, -2, 68], [-6, 3, 70]]) K.ball(c, x, y, z, 0.9, z > 67 ? VEIN : EMBER, true);
  return c.done();
}

/** Hide-wrapped bow limbs in green scale, claws hooking back at the tips. */
function budgeShortbow(K) {
  const L = 32;
  return bowShape(K, {
    L,
    grip: 5,
    limb: (a, g) => ({ z: -Math.round(15 * a ** 1.5) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * 7) : 0), hw: g ? 3 : a < 0.6 ? 2.4 : 1.7, dz: g ? 4 : 3 }),
    paint: ({ a, x, y, z, k, grip }) => {
      if (grip) return J(((y >> 1) + k) & 1 ? GOLD : GOLD_HI, x, y, z, 320, 0.04);
      if (Math.abs(y) % 7 === 0) return J(P.hornDark, x, y, z, 321, 0.04);
      return scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 3, z, y, 2, 322);
    },
    tips: (c, dir, y, z) => {
      horn(c, curve((t) => [0, y + dir * (t * 7), z + 2 - t * 2 + t * t * 7], 10), 1.9, 0.5, { root: P.claw, body: P.claw, tip: 0xffffff });
    },
    decor: (c) => {
      // A fang lashed to the riser, pointing at the target.
      horn(c, curve((t) => [0, 1, 3 + t * 9], 9), 2, 0.5, HORN, { ridges: 3 });
      eyeGem(c, [0, -3, 2], 1.4, P.eye, P.pupil, null);
    },
    string: { color: 0xe8e0c8 },
  });
}

/** Long ridged horn limbs with green membrane fins along their backs. */
function budgeLongbow(K) {
  const L = 42;
  return bowShape(K, {
    L,
    grip: 6,
    limb: (a, g) => ({ z: -Math.round(20 * a ** 1.6) + (a > 0.8 ? Math.round(((a - 0.8) / 0.2) ** 1.4 * 8) : 0), hw: g ? 3 : a < 0.5 ? 2.5 : a < 0.85 ? 2 : 1.4, dz: g ? 4 : a < 0.7 ? 4 : 3 }),
    paint: ({ a, x, y, z, k, grip }) => {
      if (grip) return scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 3, z, y, 2, 323);
      const ridge = Math.floor(Math.abs(y) / 3) % 3 === 0;
      return J(a < 0.2 ? P.hornDark : ridge ? shade(P.horn, 0.84) : k === 0 ? shade(P.horn, 0.95) : P.horn, x, y, z, 324, 0.035);
    },
    tips: (c, dir, y, z) => {
      horn(c, curve((t) => [0, y + dir * (1 + t * 8), z + 1 - t * 3 + t * t * 8], 11), 2.2, 0.5, { root: P.claw, body: P.claw, tip: 0xffffff });
    },
    decor: (c) => {
      // Membrane fins on the back of each limb, veined like the wings.
      for (const dir of [-1, 1]) {
        for (let k = 7; k <= 30; k++) {
          const a = k / L;
          const zc = -Math.round(20 * a ** 1.6);
          const h = Math.round(Math.sin(((k - 7) / 23) * Math.PI) * 6);
          for (let q = 1; q <= h; q++) c.set(0, dir * k, zc + 2 + q, q === h ? P.membraneHi : (k % 5 === 0 ? P.scaleLo : J(P.membrane, k, q, dir, 325, 0.05)));
        }
      }
      for (let z = 1; z <= 4; z++) for (const x of [-2, 1]) c.set(x, 2, z, GOLD);
      eyeGem(c, [0, 0, 3], 1.6, P.eye, P.pupil, GOLD);
      for (const y of [-5, 4]) c.set(0, y, 2, VEIN, true);
    },
    string: { color: 0xe8e0c8 },
  });
}

/** Scale-plated stock, a recurved horn prod, a claw trigger and a jawed nose. */
function budgeCrossbow(K) {
  return crossbowShape(K, {
    span: 23,
    stock: (x, y, z, pistol) => {
      if (pistol) return scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 10, z, 2, 326);
      if (y === 2 && z > 14 && z % 8 === 0) return J(GOLD, x, y, z, 327, 0.04);
      if (z < 14) return scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 4, z, 2, 328);
      return y >= 1 ? scaleCol(P.scaleLo, P.scale, P.scaleHi, x + 2, y + 4, z, 3, 329) : J(shade(P.bellyDark, 0.9), x, y, z, 330, 0.04);
    },
    prod: (a) => ({ z: 60 - 9 * a ** 1.6 + (a > 0.84 ? ((a - 0.84) / 0.16) ** 1.3 * 6 : 0), th: a < 0.2 ? 6 : a < 0.7 ? 5 : 3 }),
    prodPaint: ({ a, x, y, z }) => (a > 0.92 ? J(P.tooth, x, y, z, 331, 0.02) : Math.floor(Math.abs(x) / 3) % 3 === 0 ? J(shade(P.horn, 0.84), x, y, z, 332, 0.03) : J(a < 0.2 ? P.hornDark : P.horn, x, y, z, 333, 0.03)),
    stringCol: 0xe8e0c8,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) {
        c.set(-1, 3, z, z % 6 === 0 ? EMBER : VEIN, true);
        c.set(-2, 3, z, J(GOLD, z, 0, 0, 334, 0.04));
        c.set(0, 3, z, J(GOLD, z, 1, 0, 335, 0.04));
      }
    },
    decor: (c) => {
      // Jawed nose around the prod mount, with eyes either side.
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 56; z <= 64; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, Math.abs(x + 0.5) > 3.6 ? J(GOLD, x, y, z, 336, 0.04) : scaleCol(P.scaleLo, P.scale, P.scaleHi, x, y, z, 2, 337));
      }
      teethRow(c, [-4, 0, 65], [3, 0, 65], 5, [0, 0, 1], 4, 1.2, { body: P.tooth, tip: 0xffffff }, 338);
      for (const sx of [-1, 1]) {
        eyeGem(c, [sx * 5.2, 2, 61], 1.7, P.eye, P.pupil, GOLD);
        // Brow horns sweeping back over the stock.
        horn(c, curve((t) => [sx * (4 + t * 3), 3 + t * 5, 60 - t * 16], 18), 2.2, 0.5, HORN, { ridges: 5 });
        // Membrane fins along the stock.
        for (let z = 18; z <= 44; z++) {
          const h = Math.round(Math.sin(((z - 18) / 26) * Math.PI) * 5);
          for (let q = 1; q <= h; q++) c.set(sx < 0 ? -2 - q : 1 + q, 0, z, q === h ? P.membraneHi : z % 5 === 0 ? P.scaleLo : J(P.membrane, z, q, sx, 342, 0.05));
        }
      }
      // Claw trigger.
      horn(c, curve((t) => [0, -4 - t * 4, 12 - t * 3], 5), 1.3, 0.4, { root: P.claw, body: P.claw, tip: 0xffffff });
      // Horn butt cap.
      horn(c, curve((t) => [0, -1 - t * 2, -11 - t * 5], 6), 3.4, 1.4, HORN, { ridges: 3 });
    },
  });
}

export function budgeWeapons(K) {
  return {
    budgeblade: () => budgeBlade(K),
    budgegreatsword: () => budgeGreatsword(K),
    budgedual: () => budgeDual(K),
    budgemaul: () => budgeMaul(K),
    budgespear: () => budgeSpear(K),
    budgestaff: () => budgeStaff(K),
    budgewand: () => budgeWand(K),
    budgeshortbow: () => budgeShortbow(K),
    budgebow: () => budgeLongbow(K),
    budgecrossbow: () => budgeCrossbow(K),
  };
}

