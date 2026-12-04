/**
 * Morrowgaunt's weapon set (Barrowhorn), each piece built from the Barrow Stag itself: blades of old antler and
 * grave bone stained with peat, mossy at the root; peat-black hide grips; cracked barrow bronze for guards and
 * sockets, green with verdigris; burial chain; grey funeral shroud; and the grave-green spirit fire that burns
 * in its ribs, caught in little bronze lanterns.
 */
import { MORROW as P } from '../data/morrowgaunt.js';
import { J, lerp, shade, hash3, sweep, curve, tube, horn, crystal, bowShape, crossbowShape, pathBlade } from './monsterKit.js';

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

/** Paint for a bone blade: bone with a white edge, a dark hide spine and a channel of grave-fire. */
function boneBlade(p, o = {}) {
  const { spine = 0.32, upto = 0.7, seed = 920, fire = true } = o;
  const { ed, u, x, y, z, top, bot, t, side } = p;
  if (ed < 1.2) return J(P.boneHi, x, y, z, seed, 0.02);
  const back = side === undefined ? u < spine : side < 0 && u > 0.1;
  if (fire && (top || bot) && Math.abs(u - spine - 0.12) < 0.07 && t > 0.06 && t < upto && z % 9 > 1) return { c: hash3(x, y, z, seed + 4) < 0.3 ? P.fireHi : P.fire, g: true };
  if (back && t < upto) return J(z % 6 === 0 ? P.bronze : P.hideMid, x, y, z, seed + 1, 0.04);
  return shade(bone(x, y, z, z, seed + 3), top ? 1.04 : 0.93);
}

/* ------------------------------- swords ------------------------------- */

/** Barrowhorn Blade: a long tine of antler ground to an edge, in a bronze guard of two short tines. */
function morrowSword(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 10, 2.1);
  skull(K, c, -7, 3);
  socket(K, c, 10, 15, 3.8, 921);
  for (const d of [-1, 1]) antler(c, curve((t) => [d * (3 + t * 8), 0, 12 + t * t * 8], 12), 2.2, 0.5, 922 + d);
  sweep(c, {
    z0: 16, z1: 100,
    right: (t) => 5.2 * (1 - t ** 2.4) + 0.4,
    left: (t) => 4.4 * (1 - t ** 1.7) + 0.4,
    bend: (t) => 6 * t ** 2,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => boneBlade(p, { spine: 0.3, upto: 0.64 }),
  });
  lantern(c, 6, 0, 14, 0.8, 3, 924);
  return c.done();
}

/** Gravecrown Greatsword: a slab of bone with tines of antler down its back and a lantern at the cross. */
function morrowGreatsword(K) {
  const c = K.ctx();
  hideGrip(K, c, -10, 26, 2.4);
  skull(K, c, -11, 3.6);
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

/** Twin Gravefangs: a hooked fang of the Gloamhounds in a bronze-ringed hilt, one in each hand. */
function morrowDual(K) {
  const c = K.ctx();
  hideGrip(K, c, -4, 8, 1.8);
  skull(K, c, -5, 2.6);
  socket(K, c, 9, 12, 3.2, 934);
  pathBlade(c, {
    x0: 0, z0: 12, a0: 0.1, len: 54, turn: 1.1, side: -1,
    thick: (f) => Math.round(lerp(5, 2, f)),
    width: (f) => 5.4 * (1 - f ** 1.7) + 0.5,
    paint: (p) => boneBlade(p, { spine: 0.36, upto: 0.6, seed: 935 }),
  });
  antler(c, curve((t) => [2 + t * 6, 0, 15 + t * 7], 9), 1.6, 0.4, 936);
  for (let k = 0; k < 4; k++) c.set(-3 - (k % 2), 0, 9 - k, k % 2 ? P.iron : P.ironHi);
  return c.done();
}

/* ------------------------------- polearms ------------------------------ */

/** Antlered Pike: a straight tine for a point between two that branch forward, a lantern hung below. */
function morrowSpear(K) {
  const c = K.ctx();
  chainRod(K, c, -30, 100, 2, 937);
  hideGrip(K, c, -6, 30, 2.3);
  hideGrip(K, c, 52, 66, 2.3);
  skull(K, c, -31, 3);
  socket(K, c, 94, 105, 4, 938);
  antler(c, curve((t) => [0, 0, 104 + t * 52], 52), 3.4, 0.5, 939, 7);
  for (const d of [-1, 1]) {
    antler(c, curve((t) => [d * (3 + Math.sin(t * 1.6) * 10), 0, 101 + t * 28 + t * t * 4], 32), 2.4, 0.5, 940 + d);
    antler(c, curve((t) => [d * (8 + t * 5), 0, 116 + t * 8], 9), 1.5, 0.4, 942 + d);
  }
  lantern(c, 4, 0, 92, 1, 4, 944);
  shroud(c, -3, 2, -4, 93, 10, 945);
  return c.done();
}

/** Morrowreaper: a great curved antler beam for a blade, its tines raking back along it. */
function morrowScythe(K) {
  const c = K.ctx();
  chainRod(K, c, -14, 92, 2.1, 946);
  hideGrip(K, c, -10, 22, 2.3);
  hideGrip(K, c, 40, 54, 2.3);
  skull(K, c, -15, 3);
  socket(K, c, 84, 95, 3.9, 947);
  const o = { x0: -2, z0: 94, a0: -1.15, len: 58, turn: -1.85, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(6, 2, f)),
    width: (f) => 12.5 * (1 - f ** 1.3) + 0.6,
    paint: (p) => boneBlade(p, { spine: 0.28, upto: 0.78, seed: 948 }),
  });
  let { x0: x, z0: z, a0: a } = o;
  for (let s = 0; s <= o.len * 0.7; s += 0.5) {
    if (s > 4 && Math.abs((s % 12) - 6) < 0.26) {
      const nx = Math.cos(a);
      const nz = -Math.sin(a);
      const len = 8 - s * 0.05;
      const [bx, bz] = [x, z];
      antler(c, curve((t) => [bx + nx * t * len + Math.sin(a) * t * 3, 0, bz + nz * t * len + Math.cos(a) * t * 3], len), 2, 0.4, 949 + Math.round(s));
    }
    x += Math.sin(a) * 0.5;
    z += Math.cos(a) * 0.5;
    a += (o.turn * 0.5) / o.len;
  }
  lantern(c, 3, 0, 83, 1, 4, 950);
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

/** Corpse-candle Wand: a finger bone capped in bronze, a flame of grave-fire at its tip. */
function morrowWand(K) {
  const c = K.ctx();
  hideGrip(K, c, -6, 19, 1.9);
  skull(K, c, -7, 2.6);
  socket(K, c, 20, 25, 3, 967);
  tube(c, curve((t) => [-Math.sin(t * 1.1) * 3, 0, 25 + t * 28], 29), (t) => lerp(2.4, 1.2, t), (t, d, x, y, z) => (Math.floor(t * 4) !== Math.floor((t + 0.04) * 4) ? J(P.boneLo, x, y, z, 968, 0.04) : bone(x, y, z, z, 969)));
  tube(c, curve((t) => [-Math.sin(1.1) * 3, 0, 52 + t * 3], 3), 1.8, (t, d, x, y, z) => bronze(x, y, z, 970));
  flame(c, [-3, 0, 60], [-0.05, 0, 1], 7, 2.6, 971);
  for (const [x, y, z] of [[-6, 2, 62], [0, -2, 65], [-4, 3, 68]]) K.ball(c, x, y, z, 0.8, P.fireHi, true);
  return c.done();
}

/* ----------------------------- bows ---------------------------------- */

/** Antler limbs sprung from a bronze riser, a lantern hung from the grip. */
function antlerBow(K, o) {
  const { L, D, recurve, grip, riser, r0, seed } = o;
  const limbZ = (a) => -Math.round(D * a ** 1.55) + (a > 0.78 ? Math.round(((a - 0.78) / 0.22) ** 1.3 * recurve) : 0);
  return bowShape(K, {
    L, grip,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < riser ? r0 + 0.6 : Math.max(1.2, r0 * (1 - (a - riser) / (1 - riser)) + 0.9), dz: g ? 4 : a < riser ? 4 : a < 0.7 ? 3 : 2 }),
    paint: ({ a, x, y, z, grip: g }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      if (g) return J(((ay + x) & 1) ? P.hideLo : P.hide, x, y, z, seed + 1, 0.05);
      if (a < riser) return bronze(x, ay, z, seed + 2);
      if (a > 0.9) return J(P.boneHi, x, y, z, seed + 4, 0.02);
      return bone(x, y, z, ay, seed + 5);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        // A tine branching off each limb, and a glow of fire where the antler meets the bronze.
        const ya = Math.round(L * 0.5);
        antler(c, curve((t) => [0, dir * (ya + t * 4), limbZ(ya / L) + 2 + t * 7], 8), 1.4, 0.4, seed + 7 + dir);
        const yr = Math.round(L * riser);
        for (const x of [-2, 1]) c.set(x, dir * yr, limbZ(riser), P.fire, true);
      }
      for (const y of [-1, 0]) for (let z = 1; z <= 3; z++) c.set(-1, y, z, z === 2 ? P.fireHi : P.fire, true);
      if (o.decor) o.decor(c, limbZ);
    },
    string: { color: P.shroudHi, glow: false },
  });
}

/** Gloamhound Shortbow: two short antler tines on a bronze riser. */
function morrowShortbow(K) {
  return antlerBow(K, {
    L: 32, D: 14, recurve: 7, grip: 5, riser: 0.34, r0: 2.2, seed: 972,
    decor: (c) => {
      for (let k = 0; k < 4; k++) c.set(3, -5 - k, 0, k % 2 ? P.iron : P.ironHi);
      lantern(c, 3, -9, 0, 0.7, 0, 974);
    },
  });
}

/** Barrow Stag Longbow: a longbow whose limbs are a pair of Morrowgaunt's antler beams. */
function morrowBow(K) {
  return antlerBow(K, {
    L: 46, D: 22, recurve: 9, grip: 6, riser: 0.3, r0: 2.6, seed: 975,
    decor: (c, limbZ) => {
      for (const dir of [-1, 1]) {
        const k = 18;
        antler(c, curve((t) => [0, dir * (k + t * 3), limbZ(k / 46) + 2 + t * 6], 7), 1.5, 0.4, 978 + dir);
      }
      shroud(c, -1, 1, 3, 4, 9, 980);
    },
  });
}

/** Cairnlock Crossbow: a stock of dark wood bound in chain, antler prods and a bronze lantern over the rail. */
function morrowCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => {
      if (pistol) return J(((z + y) & 1) ? P.hideLo : P.hide, x, y, z, 981, 0.05);
      if (z % 11 === 0) return J(P.ironHi, x, y, z, 982, 0.04);
      return J(hash3(x, y, z >> 2, 983) > 0.7 ? P.hideHi : P.hideMid, x, y, z, 984, 0.05);
    },
    prod: (a) => ({ z: 60 - 9 * a ** 1.6 + (a > 0.84 ? ((a - 0.84) / 0.16) * 5 : 0), th: a < 0.2 ? 6 : a < 0.6 ? 5 : a < 0.85 ? 4 : 3 }),
    prodPaint: ({ a, x, y, z }) => {
      const ax = Math.floor(Math.abs(x + 0.5));
      if (a > 0.9) return J(P.boneHi, x, y, z, 985, 0.02);
      if (a < 0.2) return bronze(z, y, ax, 986);
      return bone(x, y, z, ax, 987);
    },
    stringCol: P.shroudHi,
    rail: (c) => {
      for (let z = 22; z <= 66; z++) for (const x of [-1, 0]) c.set(x, 3, z, z % 9 === 0 ? P.fire : J(P.bronze, x, z, 0, 988, 0.04), z % 9 === 0);
    },
    decor: (c) => {
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 55; z <= 64; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, z === 55 || z === 64 ? J(P.bronzeHi, x, y, z, 989, 0.04) : bronze(x, y, z, 990));
      }
      // A stag skull on the prod block, green fire in its sockets, tines sweeping forward.
      K.ball(c, 0, 4, 60, 3, (x, y, z) => J(P.bone, x, y, z, 991, 0.04));
      for (const d of [-1, 1]) {
        c.set(d > 0 ? 1 : -2, 6, 61, P.fire, true);
        antler(c, curve((t) => [d * (2 + Math.sin(t * 1.5) * 5), 5 + t * 3, 61 + t * 12], 13), 1.6, 0.4, 992 + d);
      }
      lantern(c, 0, 5, 30, 1, 3, 994);
      K.rod(c, -13, -11, 3.6, (x, y, z) => bronze(x, y, z, 995));
    },
  });
}

/* ----------------------------- the rare drop ------------------------------ */

/**
 * Gravelight, the Barrow Stag's Crown: Morrowgaunt's own antler beam, torn from its skull, for a great scythe.
 * The crown of tines rakes back along the blade, its grave lanterns still hang from it and still burn, the
 * skull's eye sockets blaze at the socket and a funeral shroud streams from the collar. The edge burns green.
 */
export function gravelightVoxels(K) {
  const c = K.ctx();
  chainRod(K, c, -14, 96, 2.3, 996);
  hideGrip(K, c, -10, 22, 2.5);
  hideGrip(K, c, 40, 54, 2.5);
  skull(K, c, -15, 3.2);
  // The stag's skull for the socket: a long bone face with blazing sockets.
  K.ball(c, 0, 0, 96, 5, (x, y, z) => J(z > 98 ? P.boneHi : P.bone, x, y, z, 997, 0.04), false, 1.5, 0.9);
  for (const s of [-1, 1]) for (let z = 96; z <= 98; z++) for (let x = 2; x <= 3; x++) c.set(s * x - (s < 0 ? 1 : 0), 3, z, z === 97 ? P.fireHi : P.fire, true);
  const o = { x0: -3, z0: 100, a0: -1.2, len: 66, turn: -1.9, side: -1 };
  pathBlade(c, {
    ...o,
    thick: (f) => Math.round(lerp(7, 2, f)),
    width: (f) => 14 * (1 - f ** 1.3) + 0.6,
    paint: (p) => {
      const { ed, u, x, y, z } = p;
      if (ed < 1.4) return { c: hash3(x, y, z, 998) < 0.4 ? P.fireHi : P.fire, g: true };
      if (u > 0.78) return J(P.boneHi, x, y, z, 999, 0.02);
      return boneBlade(p, { spine: 0.26, upto: 0.82, seed: 1000 });
    },
  });
  let { x0: x, z0: z, a0: a } = o;
  let lamps = 0;
  for (let s = 0; s <= o.len * 0.8; s += 0.5) {
    if (s > 3 && Math.abs((s % 10) - 5) < 0.26) {
      const nx = Math.cos(a);
      const nz = -Math.sin(a);
      const len = 11 - s * 0.08;
      const [bx, bz] = [x, z];
      antler(c, curve((t) => [bx + nx * t * len + Math.sin(a) * t * 4, 0, bz + nz * t * len + Math.cos(a) * t * 4 + t * t * 3], len), 2.3, 0.5, 1001 + Math.round(s));
      if (lamps < 3 && s > 12) {
        lamps += 1;
        lantern(c, Math.round(bx + nx * len * 0.7), 0, Math.round(bz + nz * len * 0.7) - 1, 1.1, 3, 1050 + lamps);
      }
    }
    x += Math.sin(a) * 0.5;
    z += Math.cos(a) * 0.5;
    a += (o.turn * 0.5) / o.len;
  }
  shroud(c, -3, 3, 4, 90, 16, 1060);
  for (const [fx, fy, fz] of [[6, 0, 104], [-12, 0, 112], [-24, 1, 120]]) flame(c, [fx, fy, fz], [0, 0, 1], 4, 1.5, 1061 + fx);
  return c.done();
}

export function morrowWeapons(K) {
  return {
    morrowsword: () => morrowSword(K),
    morrowgreatsword: () => morrowGreatsword(K),
    morrowdual: () => morrowDual(K),
    morrowspear: () => morrowSpear(K),
    morrowscythe: () => morrowScythe(K),
    morrowstaff: () => morrowStaff(K),
    morrowwand: () => morrowWand(K),
    morrowshortbow: () => morrowShortbow(K),
    morrowbow: () => morrowBow(K),
    morrowcrossbow: () => morrowCrossbow(K),
  };
}
