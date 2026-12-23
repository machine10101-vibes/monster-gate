/**
 * Budgefang dragon weapons: grown from fang and horn, wrapped in green scale
 * and hide, fitted in belly-gold, with the dragon's ember-green vein glowing
 * through. Every piece reads as a part of the dragon: fangs become blades,
 * horns become prods and tusks, claws tip the bows.
 */
import { BUDGE as P } from '../data/budge.js';
import { J, lerp, shade, mix, hash3, curve, tube, horn, membrane, scaleCol, scaleGrip } from './monsterKit.js';
import { HILT, prof, outline, shape, tooth, emboss, poly, inlay, gem } from './greatswordKit.js';
import { shaft, wood, staffGrip, band, coil, orb, motes } from './staffKit.js';

const GRIP = [P.scaleLo, P.scale, P.scaleHi];
const GOLD = P.bellyDark;
const GOLD_HI = P.belly;
const HORN = { root: shade(P.hornDark, 0.7), body: mix(P.horn, P.hornDark, 0.35), tip: P.tooth };
const VEIN = P.vein;
const EMBER = P.ember;

const GUM = P.mouth;

/** Pommel: a short curled horn. */
function hornPommel(c, z, len = 9) {
  horn(c, curve((t) => [Math.sin(t * 2.2) * 3.5, 0, z - t * len + (1 - Math.cos(t * 2.2)) * 1.5], len), 3.0, 0.7, HORN, { ridges: 4 });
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

export function budgeWeapons(K) {
  return {
    budgegreatsword: () => budgeGreatsword(K),
    budgestaff: () => budgeStaff(K),
  };
}

