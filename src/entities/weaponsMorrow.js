/**
 * Morrowgaunt's weapon set (Barrowhorn), each piece built from the Barrow Stag itself: blades of old antler and
 * grave bone stained with peat, mossy at the root; peat-black hide grips; cracked barrow bronze for guards and
 * sockets, green with verdigris; burial chain; grey funeral shroud; and the grave-green spirit fire that burns
 * in its ribs, caught in little bronze lanterns.
 */
import { MORROW as P } from '../data/morrowgaunt.js';
import { J, lerp, hash3, sweep, curve, horn, crystal } from './monsterKit.js';

/** The Morrowgaunt theme for the shared weapon builders (hammer grips, shield and book bases). */
export const MORROW_THEME = {
  wrap: P.hide, wrapLo: P.hideLo, wrapHi: P.hideHi, blade: P.bone, edge: P.boneHi, dark: P.hideLo,
  guard: P.bronze, guardHi: P.bronzeHi, glow: P.fire, glow2: P.fireHi, wood: P.hideMid, string: P.shroudHi,
  membrane: P.shroud, membraneHi: P.shroudHi, claw: P.boneHi, horn: P.bone, hornDark: P.boneLo,
};

export const M_ANTLER = { root: P.boneLo, body: P.bone, tip: P.boneHi };
export const M_FIRE = { core: P.fireHi, mid: P.fire, skin: P.fireLo };

/** Antler: ringed bone, a little moss near the root. */
export function antler(c, pts, r0, r1 = 0.5, seed = 900, ridges = 5) {
  horn(c, pts, r0, r1, M_ANTLER, { ridges, seed, tipFrom: 0.86 });
  const [x, y, z] = pts[0];
  for (let k = 0; k < 6; k++) if (hash3(k, seed, 1, 901) > 0.35) c.set(x + (k % 3) - 1, y + (k > 2 ? 1 : -1) * Math.ceil(r0 * 0.7), z + (k % 2), J(k % 2 ? P.moss : P.mossHi, x, k, z, seed + 2, 0.05));
}

/** Barrow bronze, cracked, green with verdigris where it has weathered. */
export function bronze(x, y, z, seed = 902) {
  const h = hash3(x >> 1, y >> 1, z >> 1, seed);
  return J(h > 0.8 ? P.verdigris : h < 0.2 ? P.bronzeLo : (x + y + z) % 5 === 0 ? P.bronzeHi : P.bronze, x, y, z, seed + 1, 0.04);
}

/** Old bone, stained with peat in patches and ringed with growth lines. */
const bone = (x, y, z, along, seed = 903) => {
  if (hash3(x >> 1, y, z >> 2, seed) > 0.86) return J(P.boneLo, x, y, z, seed + 1, 0.04);
  return J(along % 7 === 0 ? P.boneLo : along % 7 === 3 ? P.boneHi : P.bone, x, y, z, seed + 2, 0.03);
};

/** A grip of peat-black hide wound in strips, a bronze ring each end. */
function hideGrip(K, c, z0, z1, r) {
  K.rod(c, z0, z1, r, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const strip = Math.floor(z * 0.55 + ang * 1.2) & 1;
    return J(strip ? P.hideLo : hash3(x, y, z, 904) < 0.2 ? P.hideHi : P.hide, x, y, z, 905, 0.05);
  });
  K.ringAt(c, z0, r, P.bronze, 1);
  K.ringAt(c, z1, r, P.bronze, 2);
}

/** A haft of dark wood bound every few voxels with burial chain. */
function chainRod(K, c, z0, z1, r, seed = 906) {
  K.rod(c, z0, z1, r, (x, y, z) => {
    if ((z - z0) % 9 === 0) return J(P.ironHi, x, y, z, seed, 0.04);
    if ((z - z0) % 9 === 1) return J(P.iron, x, y, z, seed + 1, 0.04);
    return J(hash3(x, y, z >> 2, seed + 2) > 0.7 ? P.hideHi : P.hideMid, x, y, z, seed + 3, 0.05);
  });
}

/** A bronze socket ring, cracked, with a green eye of grave-fire on each face. */
function socket(K, c, z0, z1, r, seed = 907) {
  K.rod(c, z0, z1, r, (x, y, z) => (z === z0 || z === z1 ? J(P.bronzeHi, x, y, z, seed, 0.04) : bronze(x, y, z, seed + 1)));
  const zm = Math.round((z0 + z1) / 2);
  for (const s of [-1, 1]) {
    const y = s > 0 ? Math.ceil(r) - 1 : -Math.ceil(r);
    for (let x = -1; x <= 0; x++) for (let z = zm - 1; z <= zm; z++) c.set(x, y, z, x === 0 && z === zm ? P.fireHi : P.fire, true);
  }
}

/** A skull pommel of bone with green fire in the eyes. */
function skull(K, c, z, r = 3) {
  K.ball(c, 0, 0, z - 1, r, (x, y, zz) => J(zz < z - 2 ? P.boneLo : P.bone, x, y, zz, 908, 0.04));
  for (const s of [-1, 1]) c.set(s > 0 ? 1 : -2, Math.ceil(r) - 1, z - 2, P.fire, true);
  c.set(0, Math.ceil(r) - 1, z - 3, P.hideLo);
}

/** A little bronze lantern with a flame of grave-fire, hung at (x, y, z) on `chain` links. */
export function lantern(c, x, y, z, s = 1, chain = 3, seed = 909) {
  for (let k = 0; k < chain; k++) c.set(x, y, z - k, k % 2 ? P.iron : P.ironHi);
  const top = z - chain;
  const h = Math.round(5 * s);
  const w = Math.max(1, Math.round(1.6 * s));
  for (let zz = top - h; zz <= top; zz++)
    for (let yy = y - w; yy <= y + w; yy++)
      for (let xx = x - w; xx <= x + w; xx++) {
        const rim = zz === top || zz === top - h;
        const bar = (xx === x - w || xx === x + w) && (yy === y - w || yy === y + w);
        if (rim || bar) c.set(xx, yy, zz, J(zz === top ? P.verdigris : P.bronze, xx, yy, zz, seed, 0.04));
        else if (Math.abs(xx - x) < w && Math.abs(yy - y) < w) c.set(xx, yy, zz, zz > top - h * 0.5 ? P.fire : P.fireHi, true);
      }
}

/** Strips of grey shroud hanging from z down, ragged at the hem. */
function shroud(c, x0, x1, y, z, len, seed = 910) {
  for (let x = x0; x <= x1; x++) {
    const l = len - Math.round(hash3(x, seed, 0, 911) * len * 0.45);
    for (let k = 0; k < l; k++) c.set(x + Math.round(Math.sin(k * 0.4 + x) * 0.4), y, z - k, J(k > l - 3 ? P.shroudLo : (x + k) % 4 === 0 ? P.shroudHi : P.shroud, x, k, y, seed + 1, 0.05));
  }
}

/** A tongue of grave-fire. */
function flame(c, p, axis, len, r, seed = 912) {
  crystal(c, p, axis, len, r, M_FIRE, { seed, sides: 4, skinGlow: true });
}


/* ------------------------------- swords ------------------------------- */


/** Gravecrown Greatsword: a slab of bone with tines of antler down its back and a lantern at the cross. */
function morrowGreatsword(K) {
  const c = K.ctx();
  hideGrip(K, c, -18, 26, 2.4);
  skull(K, c, -21, 3.6);
  socket(K, c, 27, 33, 4.4, 925);
  for (const d of [-1, 1]) antler(c, curve((t) => [d * (4 + Math.sin(t * 1.4) * 13), 0, 30 + t * t * 16 - Math.sin(t * Math.PI) * 2], 26), 3, 0.6, 926 + d);
  const right = (t) => (t < 0.8 ? 8.4 : 8.4 * (1 - ((t - 0.8) / 0.2) ** 1.2)) + 0.3;
  const left = (t) => (t < 0.76 ? 7 : 7 * (1 - (t - 0.76) / 0.24)) + 0.3;
  sweep(c, {
    z0: 34, z1: 128, right, left,
    thick: (t) => Math.round(lerp(8, 3, t)),
    paint: (p) => {
      const { ed, x, y, z, top, bot, t } = p;
      if (ed < 1.2) return J(P.boneHi, x, y, z, 927, 0.02);
      // Ribs of bone across the flat, grave-fire burning between them.
      if ((top || bot) && Math.abs(p.x - p.xc) < 2.2 && t > 0.04 && t < 0.78) return z % 7 < 2 ? J(P.boneHi, x, y, z, 928, 0.03) : { c: z % 7 === 4 ? P.fireHi : P.fire, g: true };
      if (ed < 2.2) return J(P.bone, x, y, z, 929, 0.03);
      return bone(x, y, z, z, 930);
    },
  });
  for (let z = 44; z <= 104; z += 12) {
    const t = (z - 34) / 94;
    const len = 7 + Math.round(hash3(z, 1, 2, 931) * 4);
    antler(c, curve((s) => [-left(t) + 1 - s * len, 0, z + s * len * 0.8], len), 2.2, 0.5, 932 + z);
  }
  shroud(c, -3, 3, 4, 32, 12, 933);
  return c.done();
}


/* ---------------------------- staff and wand -------------------------- */

/** Gravelight Staff: a crown of antler round a lantern of grave-fire, shrouds hanging from the collar. */
function morrowStaff(K) {
  const c = K.ctx();
  chainRod(K, c, -14, 86, 2, 951);
  hideGrip(K, c, -6, 26, 2.3);
  skull(K, c, -15, 3);
  socket(K, c, 82, 92, 4.2, 952);
  for (let i = 0; i < 5; i++) {
    const ang = i * ((Math.PI * 2) / 5) + 0.3;
    antler(c, curve((t) => [Math.cos(ang) * (3.5 + Math.sin(t * 2.2) * 11), Math.sin(ang) * (3.5 + Math.sin(t * 2.2) * 11), 90 + t * 36], 40), 2.6, 0.5, 953 + i);
    const mid = 0.45;
    const bx = Math.cos(ang) * (3.5 + Math.sin(mid * 2.2) * 11);
    const by = Math.sin(ang) * (3.5 + Math.sin(mid * 2.2) * 11);
    antler(c, curve((t) => [bx + Math.cos(ang) * t * 6, by + Math.sin(ang) * t * 6, 90 + mid * 36 + t * 4], 7), 1.4, 0.4, 958 + i);
  }
  // The great lantern hangs in the middle of the crown.
  lantern(c, 0, 0, 120, 2.2, 6, 963);
  flame(c, [0, 0, 106], [0, 0, 1], 6, 2.2, 964);
  shroud(c, -3, 3, 4, 81, 14, 965);
  shroud(c, -3, 3, -5, 81, 11, 966);
  return c.done();
}


/* ----------------------------- the rare drop ------------------------------ */


export function morrowWeapons(K) {
  return {
    morrowgreatsword: () => morrowGreatsword(K),
    morrowstaff: () => morrowStaff(K),
  };
}
