import { VoxelModel, hash3, shade, mix, clamp, smoothstep } from '../engine/voxel.js';
import { PAL as PAL_L, PAL_U } from '../data/pirates.js';

/**
 * Voxel painters for the Pirate and the Cursed Pirate, sculpted to the reference art. Every part is
 * its own grid so the rig can pivot it; `undead` swaps cloth, skin and flesh for rags and bone while
 * keeping the same silhouette.
 *
 * Painters are written in rig units (data/pirates.js `S`) measured from the part's own pivot, and
 * carved at DETAIL voxels per unit, so the level of detail can change without moving a joint. Colours
 * are flat palette tones in small patches: the greedy mesher folds flat tones into few triangles.
 */
export const DETAIL = 1.4;
const K = DETAIL;
/** One voxel, in units. */
const G = 1 / K;

const PAL_UNDEAD = { ...PAL_L, ...PAL_U };
let PAL = PAL_L;
let VARIANT = null;
/**
 * Paints the parts that follow with these tones laid over the pirate's own (the Blacktide Corsair, the Drowned
 * Deckhand and the Pirate King: src/data/pirateKing.js); null goes back to the plain pirate.
 */
export function usePirateVariant(pal) {
  VARIANT = pal || null;
}
export function usePal(undead) {
  const base = undead ? PAL_UNDEAD : PAL_L;
  PAL = VARIANT ? { ...base, ...VARIANT } : base;
}

export const GLOW = 0x2000000;
/** A flat tone from a ramp, in patches two voxels wide and `run` voxels tall. */
const tn = (arr, x, y, z, s, run = 3) => arr[Math.min(arr.length - 1, Math.floor(hash3(Math.floor(x / 3), Math.floor(y / run), Math.floor(z / 3), s) * arr.length))];

export const C = {
  navy: (x, y, z) => tn(PAL.navy, x, y, z, 11, 6),
  navyDark: (x, y, z) => tn(PAL.navyDark, x, y, z, 13, 6),
  gold: (x, y, z) => tn(PAL.gold, x, y, z, 17),
  goldDark: (x, y, z) => tn(PAL.goldDark, x, y, z, 18),
  leather: (x, y, z) => tn(PAL.leather, x, y, z, 19),
  leatherDark: (x, y, z) => tn(PAL.leatherDark, x, y, z, 20),
  pants: (x, y, z) => tn(PAL.pants, x, y, z, 23, 6),
  boot: (x, y, z) => tn(PAL.boot, x, y, z, 29),
  skin: (x, y, z) => tn(PAL.skin, x, y, z, 31, 4),
  hair: (x, y, z) => tn(PAL.hair, x, y, z, 37, 6),
  shirt: (x, y, z) => tn(PAL.shirt, x, y, z, 41, 6),
  red: (x, y, z) => tn(PAL.red, x, y, z, 43),
  hat: (x, y, z) => tn(PAL.hat, x, y, z, 47),
  steel: (x, y, z) => tn(PAL.steel, x, y, z, 53, 6),
  bone: (x, y, z) => tn(PAL.bone, x, y, z, 59),
  boneDark: (x, y, z) => tn(PAL.boneDark, x, y, z, 61),
  blood: (x, y, z) => tn(PAL.blood, x, y, z, 67),
  hatTrim: (x, y, z) => tn(PAL.hatTrim, x, y, z, 71),
  rust: (x, y, z) => tn(PAL.rust, x, y, z, 73),
};
export const DARK = 0x120d0a;
/** The coil at the belt: hemp rope, unless a variant's tones give it its own (`rope`). */
const ROPE = [0x7a6130, 0x9a7c3e, 0xb5964f];

export const se = (dx, dz, rx, rz, p = 3.4) => rx > 0 && rz > 0 && Math.abs(dx / rx) ** p + Math.abs(dz / rz) ** p <= 1;
export const ell = (dx, dy, dz, rx, ry, rz) => (dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2 <= 1;
/** A coarse cell hash in units: one value per `size`-unit block, for rags, holes and hems. */
export const cell = (a, b, c, size, s) => hash3(Math.floor(a / size), Math.floor(b / size), Math.floor(c / size), s);

/**
 * Carves a part. `box` is its extent in units round the pivot; fn(ux, uy, uz, x, y, z) is asked at
 * every voxel centre and returns a colour (optionally with GLOW), or a falsy value for empty space.
 * Returns the grid and the pivot in voxels.
 */
export function carve([x0, x1, y0, y1, z0, z1], fn) {
  const M = new VoxelModel(Math.ceil((x1 - x0) * K), Math.ceil((y1 - y0) * K), Math.ceil((z1 - z0) * K));
  for (let z = 0; z < M.sz; z++)
    for (let y = 0; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        const c = fn(x0 + (x + 0.5) / K, y0 + (y + 0.5) / K, z0 + (z + 0.5) / K, x, y, z);
        if (c) M.set(x, y, z, c & 0xffffff, (c & GLOW) !== 0);
      }
  return { M, ox: -x0 * K, oy: -y0 * K, oz: -z0 * K };
}

/* -------------------------------------------------------------- torso */
export function paintTorso(undead) {
  usePal(undead);
  // `yo` is height above the bottom of the coat body, two units under the hip pivot.
  const hw = (yo) => (undead ? 8.7 + 1.1 * smoothstep(4, 18, yo) : 9.7 + 1.4 * smoothstep(4, 18, yo));
  const hd = (yo) => (undead ? 5.1 + 0.7 * smoothstep(4, 16, yo) : 5.4 + 0.8 * smoothstep(4, 16, yo));
  const op = (yo) => (undead ? 6.2 : 3.2 + 1.4 * smoothstep(7, 24, yo));
  const body = (dx, yo, dz, g = 0) => yo >= 0 && yo < 28 && yo < 27 - Math.max(0, Math.abs(dx) - 6.5) * 0.45 && se(dx, dz, hw(yo) + g, hd(yo) + g, 3.2);
  const yc = (dx) => 17.5 - (dx + 2.5) * 0.95;
  const wr = (yo) => 5.5 + 1.6 * Math.sin(smoothstep(6, 17, yo) * Math.PI * 0.5) - 0.5 * smoothstep(19, 26, yo);
  const coil = { x: 7.4, y: -2.2, z: 9.9, R: 3.3, r: 0.95 };

  return carve([-16, 16, -10, 32, -10, 12], (dx, uy, dz, x, y, z) => {
    const yo = uy + 2;
    const ax = Math.abs(dx);
    // The coil of rope hung from the belt at the left hip.
    const cr = Math.hypot(dx - coil.x, yo - coil.y);
    if (Math.hypot(cr - coil.R, dz - coil.z) < coil.r) return (PAL.rope || ROPE)[Math.floor(((Math.atan2(yo - coil.y, dx - coil.x) + Math.PI) / (Math.PI * 2)) * 16) % 2 ? 0 : cr > coil.R ? 2 : 1];
    if (Math.hypot(cr - coil.R + 1.5, dz - coil.z + 0.9) < 0.75 && yo < coil.y + 1) return (PAL.rope || ROPE)[cr > coil.R - 1.5 ? 1 : 0];
    if (Math.abs(dx - coil.x) < 0.8 && yo > coil.y + coil.R - 0.8 && yo < 3 && dz > coil.z - 1.6 && dz < coil.z + 0.9) return C.leatherDark(x, y, z);

    const front = dz > 0;
    if (front && body(dx, yo, dz, 2 * G)) {
      // Square gold buckles: the big one on the belt, and one on the baldric across the chest.
      if (ax < 4 && yo >= 1 && yo < 8) {
        const hole = ax < 2 && yo >= 3 && yo < 6;
        if (!hole) return ax > 3.3 || yo < 1.7 || yo >= 7.3 ? shade(C.gold(x, y, z), 1.08) : C.gold(x, y, z);
        if (Math.abs(yo - 4.5) < 0.45 && body(dx, yo, dz, G)) return C.goldDark(x, y, z);
      }
      const bx = Math.abs(dx + 2.6);
      const by = Math.abs(yo - 17.6);
      if (bx < 3.5 && by < 3.5) {
        if (bx > 1.7 || by > 1.7) return bx > 2.8 || by > 2.8 ? shade(C.gold(x, y, z), 1.08) : C.gold(x, y, z);
        if (by < 0.45) return C.goldDark(x, y, z);
      }
      // A belt pouch on the right hip.
      if (dx >= 5 && dx < 10 && yo >= 0.8 && yo < 7.6 && !body(dx, yo, dz, 0)) {
        if (Math.abs(dx - 7.5) < 0.6 && Math.abs(yo - 4.6) < 0.6) return C.gold(x, y, z);
        return yo > 5.2 || dx < 5.7 ? C.leatherDark(x, y, z) : C.leather(x, y, z);
      }
    }
    if (body(dx, yo, dz, G)) {
      // Belt.
      if (yo >= 2 && yo < 7) {
        if (yo < 2.7 || yo >= 6.3) return C.leatherDark(x, y, z);
        return Math.abs(yo - 4.5) < 0.4 && cell(dx, 0, dz, G * 2, 81) < 0.35 ? shade(C.leatherDark(x, y, z), 0.8) : C.leather(x, y, z);
      }
      // Baldric: over the right shoulder, down to the left hip.
      const e = Math.abs(yo - yc(dx));
      if (e < 1.9 && yo >= 7 && yo < 28) return e > 1.3 ? C.leatherDark(x, y, z) : C.leather(x, y, z);
    }
    // The stand collar.
    if (yo >= 24 && yo < 30 && se(dx, dz, 6.3, 5, 3) && !se(dx, dz, 4.6, 3.4, 3)) {
      const top = (front ? 27.6 : 29.6) - (undead ? 2 : 0);
      if (!(front && ax < 2.6) && yo < top) {
        if (yo > top - 0.9 || (!undead && front && ax < 3.6)) return undead ? C.goldDark(x, y, z) : C.gold(x, y, z);
        return shade(C.navy(x, y, z), 1.12);
      }
    }
    const inOpen = yo >= 7 && yo <= 26.5 && dz > hd(yo) - 3.4 && ax < op(yo) + (undead ? (cell(dx, yo, 0, G * 3, 3) - 0.5) * 1.6 : 0);
    // Lapels, braid and buttons, a voxel proud of the coat.
    if (dz > 1 && yo >= 7 && yo <= 26.5 && !body(dx, yo, dz, 0) && body(dx, yo, dz, G)) {
      const dxa = ax - op(yo);
      if (dxa >= 0 && dxa < 1.2) {
        if (undead) return cell(dx, yo, 0, G * 2, 74) < 0.35 ? C.goldDark(x, y, z) : shade(C.navyDark(x, y, z), 1.25);
        return C.gold(x, y, z);
      }
      if (!undead) {
        if (dxa >= 1.2 && dxa < 3.8 && yo >= 12.5 + dxa * 1.6) return dxa > 3 ? C.goldDark(x, y, z) : shade(C.navy(x, y, z), 1.16);
        // Buttons, and the looped braid that frames each one.
        const k = (yo - 8.2) % 3.6;
        if (yo < 22 && dxa >= 2 && dxa < 3.2 && k >= 0 && k < 1.2) return C.gold(x, y, z);
        if (yo < 22 && dxa >= 3.2 && dxa < 4.6 && k >= 0 && k < 0.7 && dx > 0) return C.goldDark(x, y, z);
      } else {
        const k = (yo - 8.6) % 3.4;
        if (dxa >= 1.2 && dxa < 2.9 && k >= 0 && k < 1.5 && cell(dx, yo, 0, G * 5, 75) > 0.3) return k < 0.75 === dxa < 2 ? C.gold(x, y, z) : C.goldDark(x, y, z);
      }
    }

    if (!body(dx, yo, dz, 0)) {
      // Neck.
      if (yo >= 24 && yo < 32 && se(dx, dz, 3.4, 3.1, 3)) return undead ? ((y & 3) === 0 ? DARK : C.boneDark(x, y, z)) : shade(C.skin(x, y, z), 0.82);
      return 0;
    }
    if (inOpen && !undead) {
      const depth = hd(yo) - dz;
      if (depth < 1.3) return 0;
      const v = (yo - 19.4) * 0.62;
      if (yo >= 20.6 && ax < v && depth < 2.7) return shade(C.skin(x, y, z), 0.9);
      // The open collar of the shirt, then pleats down the front.
      if (yo >= 19.6 && ax < v + 1.3) return PAL.shirt[2];
      if (ax < 0.5 && yo > 9 && yo < 19 && Math.floor(yo / 1.4) % 2 === 0) return 0x8a7656;
      return shade(C.shirt(x, y, z), Math.floor((dx + 20) * 0.75) % 2 ? 0.9 : 1);
    }
    if (undead && yo >= 7 && yo <= 26.5 && ax < op(yo) + (cell(dx, yo, 0, G * 3, 3) - 0.5) * 1.6 && dz > -4.4) {
      if (dz <= -3.2) return DARK;
      // Ribcage: a spine at the back, ribs hooping round to a breastbone, collarbones over the top.
      const q = Math.hypot(dx / wr(yo), (dz - 0.3) / 4.3);
      if (ax < 1 && dz < -1.7) return yo % 2.6 < 0.7 ? DARK : C.boneDark(x, y, z);
      if (q <= 1) {
        const rib = yo >= 8 && yo < 22.4 && (yo - 8) % 2.6 < 1.35;
        if (q > 0.72 && rib) return dz > 1 ? C.bone(x, y, z) : C.boneDark(x, y, z);
        if (ax < 1.2 && yo >= 12 && yo < 22.6 && dz > 2 && q > 0.6) return C.bone(x, y, z);
        if (yo >= 22.8 && yo < 24.4 && q > 0.66 && dz > 0) return C.bone(x, y, z);
        // What is left of the shirt hangs in strips from the shoulders.
        if (q > 0.8 && dz > 0 && ax > 2.6 && yo > 13 + cell(dx, 0, 0, G * 2, 76) * 9) return yo % 2.6 > 1.4 ? shade(C.shirt(x, y, z), 1.25) : shade(C.shirt(x, y, z), 1.05);
      }
      return 0;
    }
    // The coat itself.
    let c = C.navy(x, y, z);
    if (ax < 0.7 && dz < 0 && yo >= 8 && yo < 26) c = shade(c, 0.78);
    else if (yo < 2 || (yo >= 7 && yo < 7.8)) c = shade(c, 0.8);
    if (undead) {
      // Rot: ragged holes eaten through to the dark, and brown patches where the dye has gone.
      const h = cell(dx + 40, yo, dz + 40, G * 6, 301) * 0.6 + cell(dx + 40, yo, dz + 40, G * 3, 302) * 0.4;
      const shell = !body(dx, yo, dz, -G);
      if (h < 0.3 && yo > 7.5 && yo < 26) {
        if (shell) return 0;
        if (!body(dx, yo, dz, -2 * G)) return h < 0.2 ? DARK : mix(C.leatherDark(x, y, z), DARK, 0.3);
      } else if (h < 0.4 && shell) return mix(C.leather(x, y, z), C.navyDark(x, y, z), 0.35);
      if (yo < 2.4 && shell && cell(dx, 9, dz, G * 3, 303) < 0.4) return 0;
    }
    return c;
  });
}

/* --------------------------------------------------------------- head */
export function paintHead(undead) {
  usePal(undead);
  const BY = undead ? 10 : 8;
  let shape;
  if (!undead) {
    const hwv = (yr) => (yr < 1 ? 4.7 : yr < 2 ? 5.2 : 6) - Math.max(0, yr - 9.5) * 0.7;
    const hdv = (yr) => 6 - Math.max(0, yr - 9.5) * 0.7;
    shape = (dx, yr, dz, g = 0) => yr >= 0 && yr < 12 && se(dx, dz, hwv(yr) + g, hdv(yr) + g, 4);
  } else {
    shape = (dx, yr, dz, g = 0) => {
      if (yr < 2 || yr >= 14) return false;
      if (yr >= 5) return se(dx, dz, 6.4 + g, 6.3 + g, 2.7 + Math.max(0, yr - 11) * 0.35);
      if (yr >= 3) return se(dx, dz, 5.9 + g, 5.6 + g, 3.4);
      return se(dx, dz, 4.7 + g, 5.1 + g, 3.4);
    };
  }
  const knot = (dx, yr, dz) => ell(dx - 5.4, yr - BY - 1.6, dz + 6, 2.5, 2.3, 2.3);

  return carve([-10, 10, -6, 16, -10, 10], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    const inside = shape(dx, yr, dz);
    // The bandana, bound round the brow and knotted behind the left ear.
    if (yr >= BY && yr < BY + 3.7) {
      if (knot(dx, yr, dz)) return ell(dx - 5.4, yr - BY - 1.6, dz + 6, 1.6, 1.5, 1.5) ? C.red(x, y, z) : shade(C.red(x, y, z), 0.8);
      if (shape(dx, yr, dz, G)) {
        if (undead && cell(dx, yr, dz, G * 2, 5) < 0.1 && !inside) return 0;
        if (yr < BY + 0.7 || yr >= BY + 3) return shade(C.red(x, y, z), 0.74);
        return cell(dx + dz, yr, 0, G * 2, 6) < 0.25 ? shade(C.red(x, y, z), 0.86) : C.red(x, y, z);
      }
    }
    const ahead = !inside && shape(dx, yr, dz - G);
    const face = inside && !shape(dx, yr, dz + G) && dz > 0;

    if (!undead) {
      if (ahead) {
        // Stern brows and a blunt nose stand proud of the face.
        const brow = 7.1 + ax * 0.2;
        if (ax >= 0.9 && ax < 4.9 && yr >= brow && yr < brow + 1) return PAL.hair[1];
        if (ax < 1.05 && yr >= 3.5 && yr < 6.2) return shade(C.skin(x, y, z), 1.06);
      }
      if (!inside && shape(dx, yr, dz - 2 * G) && ax < 0.7 && yr >= 3.6 && yr < 5) return shade(PAL.skin[3], 1.08);
      // Hair: over the ears and down the back of the neck in ragged locks.
      if (!inside) {
        const lock = cell(dx, 0, dz, G * 2, 91);
        const shell = shape(dx, clamp(yr, 2.5, 8), dz, 1.2);
        if (dz < -1 && shell && yr < 9 && yr > -3.4 + lock * 3.6) return C.hair(x, y, z);
        if (ax > 5.4 && dz < 3.6 - lock && shell && yr < 9 && yr > 2.2 + lock * 2.4) return C.hair(x, y, z);
        if (ax >= 6 && ax < 7 && Math.abs(dz - 0.6) < 1.3 && yr >= 4 && yr < 7) return shade(C.skin(x, y, z), 0.88);
        return 0;
      }
      if (yr >= 2 && (dz < -2.3 || (ax > 4.9 && dz < 3.2) || yr >= 10)) return C.hair(x, y, z);
      if (face) {
        if (yr >= 5.8 && yr < 7.1 && ax >= 1.5 && ax < 4.3) return ax >= 2.2 && ax < 3.5 ? 0x1c120c : 0xe9e2d2;
        if (yr >= 7.1 && yr < 7.7 && ax >= 1.3 && ax < 4.5) return shade(PAL.skin[0], 0.72);
        if (yr >= 5.1 && yr < 5.8 && ax >= 1.5 && ax < 4.3) return shade(C.skin(x, y, z), 0.86);
        if (yr >= 2.9 && yr < 3.5 && ax < 1.4) return shade(PAL.skin[0], 0.72);
        if (yr >= 1.9 && yr < 2.6 && ax < 2.3) return 0x6a3226;
        if (yr >= 1.2 && yr < 1.9 && ax < 1.6) return shade(C.skin(x, y, z), 0.9);
        if (yr >= 2.6 && yr < 4.6 && ax >= 4.2) return shade(C.skin(x, y, z), 0.84);
      }
      // A shadow of stubble along the jaw.
      if (yr < 2.4 && !shape(dx, yr, dz, -G) && cell(dx, yr, dz, G, 92) < 0.5) return shade(PAL.skin[0], 0.8);
      return shade(C.skin(x, y, z), yr < 1 ? 0.82 : yr < 2 ? 0.92 : 1);
    }

    // The skull.
    if (ax < 1 && yr >= -4 && yr < 2.4 && dz >= -4 && dz < -2) return Math.floor((yr + 4) * 0.8) % 2 ? C.bone(x, y, z) : C.boneDark(x, y, z);
    if (ahead) {
      if (yr >= 7.9 && yr < 8.9 && ax >= 1 && ax < 5.7) return shade(C.bone(x, y, z), 0.9);
      if (yr >= 3 && yr < 4.4 && ax >= 3.8 && ax < 5.8) return shade(PAL.bone[3], 1.06);
    }
    if (!inside) return 0;
    let fz = dz;
    while (shape(dx, yr, fz + G)) fz += G;
    const depth = fz - dz;
    // Eye sockets, each with a mote of cursed light far inside, and the hole of the nose.
    const sock = ((ax - 3.7) / 2.2) ** 2 + ((yr - 6) / 1.95) ** 2;
    if (dz > 0 && sock <= 1) {
      if (depth < 3) return 0;
      if (depth < 4.3) return sock < 0.12 ? (depth < 3.6 ? 0x8cffb4 : 0x2fbf6a) | GLOW : 0x0b0705;
    }
    if (dz > 0 && yr >= 2 && yr < 4.4 && ax < (4.4 - yr) * 0.5 + 0.35) {
      if (depth < 2.6) return 0;
      if (depth < 3.8) return 0x0b0705;
    }
    if (face) {
      // Upper teeth.
      if (yr < 3.3 && ax < 5.3) return Math.floor((dx + 20) * K) % 2 ? (yr < 2.7 ? PAL.bone[3] : PAL.bone[2]) : 0x30261a;
      if (sock <= 1.5 && sock > 1) return C.boneDark(x, y, z);
    }
    const stain = cell(dx + 20, yr, dz + 20, G * 2, 97);
    if (stain < 0.14) return mix(PAL.bone[1], 0x4e4030, 0.42);
    // A crack over the brow.
    if (dz > 2 && yr > 8.6 && Math.abs(dx - 2.2 - (yr - 8.6) * 0.45) < 0.36 && !shape(dx, yr, dz, -G)) return 0x3a3022;
    return shade(C.bone(x, y, z), yr < 3 ? 0.9 : yr >= 11 ? 0.88 : 1);
  });
}

export function paintJaw() {
  usePal(true);
  return carve([-6, 6, -4, 4, -2, 11], (dx, uy, uz, x, y, z) => {
    const ax = Math.abs(dx);
    const dz = uz - 4.8;
    const outer = se(dx, dz, 4.5, 5.6, 3);
    const inner = se(dx, dz, 3.1, 4.3, 3);
    if (uy >= -3.2 && uy < 0.8 && outer && !(uy >= -1.2 && inner)) {
      if (uy >= -0.1) return dz > -1 && Math.floor((dx + dz + 20) * K) % 2 ? 0x2a2218 : PAL.bone[2];
      return shade(C.bone(x, y, z), uy < -2.4 ? 0.85 : 1);
    }
    // Lower teeth, and the hinges that rise to the skull.
    if (uy >= 0.8 && uy < 1.6 && outer && !se(dx, dz, 3.7, 4.8, 3) && dz > 0.5 && Math.floor((dx + dz + 20) * K) % 2 === 0) return PAL.bone[3];
    if (ax >= 2.3 && ax < 3.5 && uy >= 0.8 && uy < 2.8 && uz >= -0.8 && uz < 1.2) return uz < 0.2 ? C.bone(x, y, z) : C.boneDark(x, y, z);
    return 0;
  });
}

/* ---------------------------------------------------------------- hat */
/** A tricorn: point to the front, the three brims turned up between the corners and edged in braid. */
export function paintHat(undead) {
  usePal(undead);
  const V = [[0, 18.4], [-18.6, -10], [18.6, -10]];
  const lift = (px, pz) => {
    let d = 1e9;
    for (let i = 0; i < 3; i++) {
      const [x0, z0] = V[i];
      const [x1, z1] = V[(i + 1) % 3];
      const ex = x1 - x0;
      const ez = z1 - z0;
      d = Math.min(d, ((pz - z0) * ex - (px - x0) * ez) / Math.hypot(ex, ez));
    }
    let dv = 1e9;
    for (const [vx, vz] of V) dv = Math.min(dv, Math.hypot(px - vx, pz - vz));
    // The lift is terraced two voxels at a time, which keeps the brim crisp and cheap to mesh.
    return [d, Math.round((7 * smoothstep(1.5, 9, dv) * clamp(1 - d / 4.8, 0, 1) ** 1.7) / (2 * G)) * 2 * G];
  };
  const trim = (x, y, z) => (undead ? C.hatTrim(x, y, z) : (x + z) % 5 === 0 ? C.goldDark(x, y, z) : C.gold(x, y, z));
  return carve([-20, 20, -2, 10, -12, 20], (dx, uy, dz, x, y, z) => {
    const [d, h] = lift(dx, dz);
    if (d > 0.15) {
      const [, hin] = lift(dx * 0.93, (dz + 0.5) * 0.93 - 0.5);
      if (uy <= h && uy > Math.min(h, hin) - 1.5) {
        if (undead && d < 2.6 && cell(dx, 0, dz, G * 3, 7) < 0.14) return 0;
        if (d < 1.25 && uy > h - 1.4) return trim(x, y, z);
        const c = C.hat(x, y, z);
        return uy > h - 0.75 ? (h > 1.6 ? shade(c, 1.12) : c) : shade(c, 0.82);
      }
    }
    // The crown.
    const r = Math.hypot(dx, dz + 0.4) / 8.4;
    if (r <= 1 && uy >= -1 && uy < 6.8 - r ** 3.2 * 2.3) {
      const c = C.hat(x, y, z);
      return uy >= 1.8 && uy < 3.6 ? shade(c, 0.74) : uy > 5.6 ? shade(c, 1.12) : c;
    }
    return 0;
  });
}

/** The loose tails of the bandana. */
export function paintKnot(undead) {
  usePal(undead);
  const tails = [
    { x0: -1.6, len: 15, tilt: 0.3, w: 3, seed: 1 },
    { x0: 1.4, len: 12, tilt: 0.05, w: 2.8, seed: 2 },
    { x0: 3.6, len: 9, tilt: -0.28, w: 2, seed: 3 },
  ];
  return carve([-6, 10, -24, 2, -2, 2], (ux, uy, uz, x, y, z) => {
    if (Math.abs(uz) > 0.7) return 0;
    const k = -uy;
    if (k < 2.6 && ux > -3.6 && ux < 4.4 && k > -1) return uz > 0 ? shade(C.red(x, y, z), 1.08) : C.red(x, y, z);
    for (const t of tails) {
      if (k < 0 || k > t.len) continue;
      const cx = t.x0 + k * t.tilt + t.w / 2;
      const fray = k > t.len - 4 ? cell(ux, t.seed, 0, G, 5) * 1.4 + (k - t.len + 4) * 0.22 : 0;
      if (Math.abs(ux - cx) < t.w / 2 - fray) return shade(C.red(x, y, z), uz > 0 ? (k > 8 ? 0.84 : 1) : 0.8);
    }
    return 0;
  });
}

/* ---------------------------------------------------------------- arm */
/** Units below the shoulder pivot of the elbow and the grip of the hand. */
export const ARM = { elbow: 13, hand: 26.5 };

export function paintArm(undead, side, grip) {
  usePal(undead);
  // `y` runs up the arm from the fingertips (0) to the shoulder pivot (30), as the rig was first drawn.
  const cut = (dx, y, dz, top) => y + 0.5 > top - (side * dx + 4) * 0.39 - (Math.abs(dz) > 3 ? 0.8 : 0);
  if (!undead)
    return carve([-6, 6, -30, 6, -6, 6], (dx, uy, dz, x, y, z) => {
      const yy = uy + 30;
      const out = dx * side;
      // The wide turned-back cuff, braided top and bottom and set with buttons.
      if (yy >= 9.6 && yy < 15.4 && se(dx, dz, 5.1, 5.1, 3.4)) {
        if (!se(dx, dz, 5.1 - G, 5.1 - G, 3.4)) {
          if (yy >= 14.4 || yy < 10.5) return (x + z) % 4 === 0 ? C.goldDark(x, y, z) : C.gold(x, y, z);
          if (out > 2 && Math.abs(dz) < 3.6 && Math.abs((Math.abs(dz) % 2.4) - 1.2) < 0.45 && yy >= 11.6 && yy < 13.2) return C.gold(x, y, z);
        }
        return yy < 10.5 ? C.navyDark(x, y, z) : shade(C.navy(x, y, z), 1.1);
      }
      if (yy >= 15.4 && yy < 34 && se(dx, dz, 4.05, 4.05, 3.4) && !cut(dx, yy, dz, 32.4)) {
        let f = 1;
        if (yy >= 16 && yy < 19.4) f = yy >= 17 && yy < 18 ? 0.78 : 0.9;
        else if (cell(0, yy, dx + dz, G * 2, 22) < 0.12) f = 0.88;
        return f === 1 ? C.navy(x, y, z) : shade(C.navy(x, y, z), f);
      }
      // A frill of shirt at the wrist, then the fist.
      if (yy >= 6.8 && yy < 9.6 && se(dx, dz, 4.3, 4.3, 3)) {
        if (yy < 7.9 && cell(dx, 0, dz, G, 23) < 0.45) return 0;
        return shade(C.shirt(x, y, z), yy < 7.9 ? 0.84 : 1);
      }
      if (yy >= 5.6 && yy < 7.6 && se(dx, dz, 3.1, 3.1, 3)) return shade(C.skin(x, y, z), 0.9);
      if (yy >= 0 && yy < 6.4 && Math.abs(dx) < 2.7 && Math.abs(dz) < 3.3 && !(Math.abs(dx) > 2 && Math.abs(dz) > 2.6)) {
        if (yy < 0.7) return shade(C.skin(x, y, z), 0.82);
        // Knuckles down the outside of the fist, the thumb folded over the front.
        if (out < -2 && yy < 5 && Math.abs((Math.abs(dz + 0.2) % 1.7) - 0.85) < 0.3) return shade(PAL.skin[0], 0.7);
        if (dz > 2.4 && yy >= 3 && yy < 5 && Math.abs(dx) < 2) return shade(PAL.skin[3], 1.05);
        return C.skin(x, y, z);
      }
      return 0;
    });

  return carve([-6, 6, -30, 6, -6, 6], (dx, uy, dz, x, y, z) => {
    const yy = uy + 30;
    const out = dx * side;
    const r = Math.hypot(dx, dz);
    const col = cell(dx + 9, 0, dz + 9, G * 3, 21);
    // What is left of the coat: a shoulder cap in tatters, a cuff still braided at the wrist.
    if (yy >= 18 && yy < 34 && se(dx, dz, 3.6, 3.6, 3.2) && !cut(dx, yy, dz, 32.6)) {
      const hang = out > -0.6 ? 20.5 + col * 7.5 : 27.5 + col * 3.5;
      if (yy >= hang && !(se(dx, dz, 2.2, 2.2, 3) && yy < 27)) return yy < hang + 0.9 ? C.navyDark(x, y, z) : yy >= 30 ? shade(C.navy(x, y, z), 1.1) : C.navy(x, y, z);
    }
    if (yy >= 8 && yy < 15.4 && se(dx, dz, 4.3, 4.3, 3) && !(se(dx, dz, 2.9, 2.9, 3) && yy < 14.4)) {
      if (yy >= 8 + col * 3) {
        if (yy >= 14.4) return cell(dx, 3, dz, G, 27) < 0.7 ? C.gold(x, y, z) : C.leather(x, y, z);
        if (yy < 9.6 + col * 3) return cell(dx, 4, dz, G, 28) < 0.5 ? C.goldDark(x, y, z) : C.navyDark(x, y, z);
        return cell(dx + 9, yy, dz + 9, G * 3, 29) < 0.22 ? mix(C.leather(x, y, z), C.navyDark(x, y, z), 0.4) : C.navy(x, y, z);
      }
    }
    // A rag of shirt sleeve still clings to the upper arm.
    if (yy >= 19.5 + col * 6 && yy < 29 && r < 3 && r >= 1.75 && cell(dx + 9, yy, dz + 9, G * 2, 30) < 0.72) return shade(C.shirt(x, y, z), yy % 2.8 < 1.4 ? 1.2 : 1);
    // Bone: the ball of the shoulder, the humerus, the knob of the elbow, radius and ulna, the wrist.
    if (ell(dx, yy - 28.5, dz, 2.8, 2.6, 2.6)) return C.bone(x, y, z);
    if (ell(dx, yy - 17.5, dz, 2.7, 2.4, 2.5)) return PAL.bone[3];
    if (yy >= 18 && yy < 28 && r < 1.75) return yy % 5 < 0.8 ? C.boneDark(x, y, z) : C.bone(x, y, z);
    if (yy >= 13.6 && yy < 17 && r < 1.75) return C.boneDark(x, y, z);
    if (yy >= 6 && yy < 16 && (Math.hypot(dx + 1.25, dz + 0.5) < 1.1 || Math.hypot(dx - 1.25, dz - 0.5) < 1.1)) return Math.abs(yy - 11) < 0.5 ? C.boneDark(x, y, z) : C.bone(x, y, z);
    if (yy >= 4.8 && yy < 7.8 && se(dx, dz, 2.7, 2.5, 2.4)) return Math.floor((dx + 9) * K) % 2 === Math.floor(yy * K) % 2 ? PAL.bone[2] : C.boneDark(x, y, z);
    if (grip) {
      // Finger bones locked round the hilt.
      if (yy >= 0 && yy < 5.6 && Math.abs(dx) < 2.7 && Math.abs(dz) < 3.4) {
        if (yy < 0.7) return C.boneDark(x, y, z);
        if (Math.abs((Math.abs(dz + 0.2) % 1.7) - 0.85) < 0.3 && out < 0.2 && yy < 4.8) return 0x1c140e;
        return Math.abs(yy - 2.6) < 0.4 ? C.boneDark(x, y, z) : C.bone(x, y, z);
      }
      if (yy >= 4.6 && yy < 6.6 && Math.abs(dx) < 1.9 && dz > 0.6 && dz < 3.4) return PAL.bone[3];
    } else if (yy >= 3 && yy < 5.6 && Math.abs(dx) < 2.8 && Math.abs(dz) < 2.9) return Math.floor((dx + 9) * K) % 2 === Math.floor((dz + 9) * K) % 2 ? PAL.bone[2] : C.boneDark(x, y, z);
    return 0;
  });
}

/** The loose finger bones of the skeleton's empty hand. */
export function paintFingers(side) {
  usePal(true);
  return carve([-3, 3, -5, 4, -5, 5], (ux, uy, uz, x, y, z) => {
    if (uy >= 2 && uy < 4 && Math.abs(ux) < 2 && uz > -2.6 && uz < 2.6) return Math.floor((ux + 9) * K) % 2 === Math.floor((uz + 9) * K) % 2 ? PAL.bone[2] : C.boneDark(x, y, z);
    if (Math.abs(ux) > 0.75) return 0;
    for (let i = 0; i < 4; i++) {
      const fz = -2.9 + i * 1.95;
      const len = i === 0 || i === 3 ? 4 : 5;
      if (Math.abs(uz - fz) < 0.5 && uy < 3 && uy >= 3 - len) return Math.abs(((3 - uy) % 1.8) - 1.5) < 0.35 ? C.boneDark(x, y, z) : C.bone(x, y, z);
    }
    return 0;
  });
}

/* ---------------------------------------------------------------- leg */
/** Units below the hip pivot of the knee. */
export const LEG = { knee: 21 };

export function paintLeg(undead, seed, trim = null) {
  usePal(undead);
  const holes = [0, 1, 2].map((b) => {
    const a = hash3(b, seed, 1, 9) * Math.PI * 2;
    return [Math.cos(a) * 4.5, 28 + b * 5 + hash3(b, seed, 0, 9) * 2, Math.sin(a) * 4.5];
  });
  // `yy` runs up the leg from the sole (0) to the hip pivot (43); `zf` forward from the heel.
  return carve([-8, 8, -43, 5, -8, 10], (dx, uy, dz, x, y, z) => {
    const yy = uy + 43;
    const ax = Math.abs(dx);
    const zf = dz + 8;
    if (yy < 17.4) {
      // Tall boots: a slouched shaft under a wide turned-down cuff, a blunt toe and a heavy sole.
      const cuff = yy >= 11.6;
      const rr = cuff ? (undead ? 5.4 : 5.7) : undead ? 4.5 : 4.9;
      const shaft = yy >= 5.4 && se(dx, dz, rr, rr, 3.2);
      let foot = false;
      if (yy < 6) {
        const top = 5.8 - Math.max(0, zf - 11.5) * 0.55;
        const wid = 5.1 - Math.max(0, zf - 14) * 0.5;
        foot = yy < top && zf > 2.4 && zf < 17.2 - (yy > 3.4 ? 0.8 : 0) && ax < wid && (zf > 3.4 || ax < 4.3);
      }
      if (trim && (shaft || foot)) {
        if (cuff && yy > 16.1) return trim;
        if (cuff && dz > 4 && ax < 2.4) return ax > 1.25 || Math.abs(yy - 14) > 1.1 ? trim : 0x23181a;
        if (yy > 7.6 && yy < 9.1) return shade(trim, .64);
        if (zf > 14 && yy > 1.8) return shade(trim, .66);
      }
      if (!shaft && !foot) return 0;
      if (yy < 1.1) return shade(C.leatherDark(x, y, z), 0.8);
      if (yy < 1.8) return shade(C.leatherDark(x, y, z), 1.15);
      const c = C.boot(x, y, z);
      if (cuff) return yy < 12.3 ? shade(c, 0.62) : yy >= 16.6 ? shade(c, 1.3) : shade(c, 1.14);
      if (foot && !shaft) return zf > 13 && yy >= 2.4 && ax < 3.6 ? shade(c, 1.14) : Math.abs(zf - 12.6) < 0.4 ? shade(c, 0.7) : c;
      // Wrinkles where the leather sags at the ankle.
      return (Math.abs(yy - 7.4) < 0.4 || Math.abs(yy - 9.6) < 0.4) && cell(dx + 9, yy, dz + 9, G * 2, 31) < 0.7 ? shade(c, 0.72) : c;
    }
    const r = Math.hypot(dx, dz);
    if (undead) {
      // Thigh bone, knee and shin show wherever the trousers have rotted away.
      const bone = () => {
        if (ell(dx, yy - 22.5, dz - 2.2, 1.7, 1.7, 1)) return PAL.bone[3];
        if (ell(dx - 2.5, yy - 19, dz + 0.4, 0.8, 3, 0.8)) return C.bone(x, y, z);
        if (yy <= 27.4 && r < (yy >= 22 ? 2.4 : 2.1)) return Math.abs(yy - 22.4) < 0.4 || Math.abs(yy - 19.4) < 0.4 ? C.boneDark(x, y, z) : C.bone(x, y, z);
        if (yy > 24 && yy < 46 && r < (yy > 40 ? 2.1 : 1.65)) return C.bone(x, y, z);
        return 0;
      };
      const rr = 4.5 + (yy < 24.4 ? 0.25 : 0);
      const hem = 26 + cell(dx + 9, 0, dz + 9, G * 3, 33) * 6 - (cell(dx + 9, 1, dz + 9, G * 4, 35) < 0.25 ? 6.5 : 0);
      if (!se(dx, dz, rr, rr, 3) || yy < hem) return bone();
      if (holes.some(([hx, hy, hz]) => Math.hypot(dx - hx, yy - hy, dz - hz) < 2.9)) return r < 2.2 ? bone() || DARK : 0;
      if (se(dx, dz, 2.6, 2.6, 2.4)) return bone() || DARK;
      return yy < hem + 0.9 ? shade(C.pants(x, y, z), 0.8) : C.pants(x, y, z);
    }
    const rr = yy < 20 ? 5.3 : 4.5 + (yy < 24.4 ? 0.25 : 0);
    if (!se(dx, dz, rr, rr, 3)) return 0;
    // A canvas patch sewn over one knee.
    if (seed === 1 && yy >= 21 && yy < 25.6 && dz > 1 && dx < 0 && dx > -3.6 && !se(dx, dz, rr - G, rr - G, 3)) return shade(PAL.pants[3], Math.abs(yy - 23.3) > 1.7 || dx > -0.7 || dx < -2.9 ? 0.95 : 1.28);
    let f = 1;
    if (yy < 18.2) f = 0.74;
    else if (yy < 20) f = 0.9;
    else if (dz > 0 && yy >= 21.4 && yy < 22.6) f = 0.82;
    else if (cell(0, yy, dx + dz, G * 2, 34) < 0.1) f = 0.86;
    return f === 1 ? C.pants(x, y, z) : shade(C.pants(x, y, z), f);
  });
}

/* -------------------------------------------------------------- cloth */
/** The skirts of the coat, one half at a time so each can swing with its leg. `side` is -1 or 1. */
export function paintCloth(undead, side) {
  usePal(undead);
  return carve(side < 0 ? [-18, 0, -22, 0, -12, 13] : [0, 18, -22, 0, -12, 13], (dx, uy, uz, x, y, z) => {
    const hang = -uy;
    if (hang > 21) return 0;
    const ax = Math.abs(dx);
    const dz = uz - 1;
    const front = dz > 0;
    // The loose end of the sash, hanging under the belt in front of the left skirt.
    const sashLen = undead ? 8 : 12;
    if (dx >= 2.4 && dx < 6.2 && uz >= 5.7 && uz < 7.4 && hang < sashLen - cell(dx, 0, 0, G, 5) * 2.4) {
      if (!(undead && cell(dx, hang, 0, G * 2, 6) < 0.18)) {
        const c = undead ? mix(C.red(x, y, z), 0x2a0a0c, 0.35) : C.red(x, y, z);
        return hang > sashLen - 4 ? shade(c, 0.8) : uz < 6.4 ? shade(c, 0.86) : c;
      }
    }
    const rx = 11.9 + hang * 0.17;
    const rz = 7.2 + hang * 0.15;
    if (!se(dx, dz, rx, rz, 3.4) || se(dx, dz, rx - 1.7, rz - 1.7, 3.4)) return 0;
    const open = 3.4 + hang * 0.4;
    if (front && ax < open) return 0;
    if (!front && ax < 0.9 && hang > 4) return 0;
    const lock = cell(dx + 20, 0, dz + 20, G * 3, 41);
    const hem = 21 - (undead ? lock * 5.5 + (cell(dx + 20, 1, dz + 20, G * 4, 42) < 0.3 ? 2.5 : 0) : lock < 0.25 ? 0.7 : 0);
    if (hang > hem) return 0;
    const inner = se(dx, dz, rx - 0.9, rz - 0.9, 3.4);
    const nearOpen = front && ax - open < 1.3;
    const nearVent = !front && ax < 2.2 && hang > 4;
    const LINING = shade(PAL.navyDark[0], 0.9);
    if (undead) {
      // Holes rotted clean through, brown-edged, and a hem in ribbons.
      const h = cell(dx + 40, hang, dz + 40, G * 6, 311) * 0.6 + cell(dx + 40, hang, dz + 40, G * 3, 312) * 0.4;
      if (h < 0.27 && hang > 2.5 && !nearOpen) return 0;
      if (inner) return LINING;
      if (h < 0.37) return mix(C.leather(x, y, z), C.navyDark(x, y, z), 0.35);
      if (hang > hem - 1.4 || nearOpen) return cell(dx, hang, dz, G, 44) < 0.4 ? C.goldDark(x, y, z) : shade(C.navyDark(x, y, z), 1.2);
      return hang < 1.4 ? shade(C.navy(x, y, z), 0.7) : C.navy(x, y, z);
    }
    if (inner) return LINING;
    if (hang > hem - 1.3 || nearOpen || nearVent) return (x + y + z) % 7 === 0 ? C.goldDark(x, y, z) : C.gold(x, y, z);
    if (hang < 1.4) return shade(C.navy(x, y, z), 0.7);
    return cell(dx + 20, 0, dz + 20, G * 2, 45) < 0.12 ? shade(C.navy(x, y, z), 0.88) : C.navy(x, y, z);
  });
}

/* -------------------------------------------------------------- sword */
/** A broad cutlass: clipped point, a fuller down the flat, a gilt guard and knuckle bow. `bloody` rusts and stains it. */
export function paintSword(bloody) {
  usePal(bloody);
  const L = 43;
  return carve([-3, 3, -11, 53, -18, 9], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    const j = uy - 7.5;
    if (j >= 0 && j <= L) {
      const t = j / L;
      const zc = -9.5 * t ** 1.7;
      let W = 4 + 2.8 * smoothstep(0.1, 0.72, t);
      if (t > 0.88) W *= 1 - ((t - 0.88) / 0.12) * 0.85;
      const spine = zc - W * 0.45 + (t > 0.8 && t < 0.88 ? 1.3 : 0);
      const edge = zc + W * 0.55;
      const u = (uz - spine) / Math.max(0.01, edge - spine);
      if (u >= 0 && u <= 1 && ax < (u > 0.8 ? 0.5 : 1)) {
        let f = u < 0.2 ? 0.8 : u > 0.82 ? 1.22 : Math.abs(u - 0.45) < 0.09 ? 0.84 : 1;
        if (j < 1.6) f *= 0.82;
        if (bloody) {
          const spot = cell(uy, uz + 30, 0, G * 5, 78) * 0.6 + cell(uy, uz + 30, 0, G * 2, 79) * 0.4;
          if (spot < 0.24) return shade(spot < 0.13 ? C.blood(x, y, z) : C.rust(x, y, z), f > 1 ? 1 : f);
          if (u > 0.86 && cell(uy, 0, 0, G * 2, 80) < 0.3) return C.rust(x, y, z);
        }
        return shade(C.steel(x, y, z), f);
      }
    }
    // Grip bound in leather, a gilt pommel, the cross-guard and the knuckle bow.
    if (uy >= -4.5 && uy < 7.5 && ax < 1 && Math.abs(uz) < 1.5) return Math.floor((uy + 5) / 1.5) % 2 ? shade(C.leather(x, y, z), 1.25) : C.leatherDark(x, y, z);
    if (uy >= -7.5 && uy < -4.5 && ax < 2 && uz >= -1.5 && uz < 2.5 && !(uy < -6.6 && ax > 1)) return C.gold(x, y, z);
    if (uy >= -9.5 && uy < -7.5 && ax < 1 && Math.abs(uz) < 1.2) return C.goldDark(x, y, z);
    if (uy >= 5.5 && uy < 7.5 && ax < 2 && uz >= -5.5 && uz < 5.5) return ax > 1.2 || uy > 6.8 ? shade(C.gold(x, y, z), 1.08) : C.gold(x, y, z);
    if (uy >= 6.5 && uy < 9.5 && ax < 2 && uz >= -6.5 && uz < -5.5) return C.gold(x, y, z);
    if (uy >= 7.5 && uy < 8.5 && ax < 1 && uz >= -2.5 && uz < 3.5) return C.goldDark(x, y, z);
    if (uy >= 4.5 && uy < 6.5 && ax < 2 && uz >= 4.5 && uz < 7.5) return C.gold(x, y, z);
    if (ax < 1) {
      const s = (4.5 - uy) / 12;
      if (s >= 0 && s <= 1 && Math.abs(uz - (5.9 + 2.5 * Math.sin(Math.PI * s))) < 0.8) return Math.floor(s * 9) % 2 ? C.goldDark(x, y, z) : C.gold(x, y, z);
    }
    return 0;
  });
}
