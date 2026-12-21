import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { PAL_DARK_BLADE, PAL_DARK_HEXER, PAL_SHADOWGUARD, PAL_DARK_PRINCE } from '../data/darkPrince.js';
import { hash3, shade, smoothstep } from '../engine/voxel.js';
import { buildPirateRig } from './pirates.js';
import { C, GLOW, carve, cell, ell, se, usePal } from './piratePaint.js';

/**
 * The dark elves of the Sunless Court, dressed on the pirate's rig (src/entities/pirates.js) so they move as
 * swordsmen do: the hat comes off, and each gets pointed ears, eyes that burn violet and their own gear.
 *
 * Sunless Blade     ashen skin, long white hair, an indigo coat faced in black and a silver-white sabre.
 * Sunless Hexer     plum robes under a deep hood, a knot of shadow turning in the left hand.
 * The Shadowguard   half as tall again, in black edged with dull silver: a crested helm, a swept pauldron on the
 *                   sword shoulder and a sabre to match.
 * The Dark Prince   a head and a half taller, in black velvet shot with violet: a crown of night-glass thorns with a
 *                   violet stone, white hair to the waist, swept pauldrons, a long cape lined in violet, a sabre of
 *                   black glass with a burning edge and a black sun held in the left hand.
 */
export const buildDarkBlade = () => buildPirateRig(false, { tag: 'eb', pal: PAL_DARK_BLADE, extras: bladeExtras });
export const buildDarkHexer = () => buildPirateRig(false, { tag: 'eh', pal: PAL_DARK_HEXER, extras: hexerExtras });
export const buildShadowguard = () => buildPirateRig(false, { tag: 'es', pal: PAL_SHADOWGUARD, extras: guardExtras });
export const buildDarkPrince = () => buildPirateRig(false, { tag: 'ep', pal: PAL_DARK_PRINCE, extras: princeExtras });

const GLASS = [0x15121f, 0x1b1728, 0x221d32, 0x2a243c];
const SILVER = [0x8c92a8, 0xa4aac0, 0xbcc2d6, 0xd6daea];
const VIOLET = 0xb06aff;
const VIOLET_HI = 0xe2c4ff;
const VIOLET_DEEP = 0x6a2ad8;
const tone = (arr, x, y, z, s) => arr[Math.min(arr.length - 1, Math.floor(hash3(x >> 1, y >> 1, z >> 1, s) * arr.length))];

/** Long ears, swept up and back to a point past the crown of the head. */
function paintEars() {
  usePal(false);
  return carve([-12, 12, 2, 14, -6, 3], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    if (ax < 5.6) return 0;
    const t = (ax - 5.6) / 5.2;
    if (t > 1) return 0;
    const cy = 5.4 + t * 6;
    const cz = 0.8 - t * 4;
    const hh = 1.7 * (1 - t) ** 0.8 + 0.35;
    if (Math.abs(yr - cy) > hh || Math.abs(dz - cz) > 0.8) return 0;
    return shade(C.skin(x, y, z), dz > cz ? 0.78 : 1.04);
  });
}

/** Eyes with no white in them: two slits of violet light. */
function paintEyes() {
  return carve([-5, 5, 5, 8, 5, 7], (dx, yr, dz) => {
    const ax = Math.abs(dx);
    if (yr < 5.9 || yr >= 7 || dz < 5.7 || dz >= 6.5) return 0;
    if (ax >= 1.6 && ax < 4.1) return (ax >= 2.2 && ax < 3.4 ? VIOLET_HI : VIOLET) | GLOW;
    return 0;
  });
}

/** White hair over the crown and straight down the back to `len` below the chin, its ends uneven. */
function paintMane(len) {
  usePal(false);
  return carve([-8, 8, -len - 1, 14, -9, 4], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    const streak = cell(dx + 20, 0, dz + 20, 1.2, 41) < 0.3;
    const c = streak ? shade(C.hair(x, y, z), 0.86) : C.hair(x, y, z);
    // Over the crown, drawn back from a point on the brow.
    if (yr >= 11.4 && yr < 13.2 && se(dx, dz, 6.5 - (yr - 11.4) * 0.9, 6.5 - (yr - 11.4) * 0.9, 3) && dz < 4.6 - ax * 0.5) return c;
    // A lock down each side of the face, in front of the ear.
    if (ax >= 5.7 && ax < 6.9 && dz >= 1.6 && dz < 3.6 && yr < 11.6 && yr > -3 - cell(dx, 0, 0, 2, 42) * 3) return c;
    // The fall down the back.
    if (dz < -3.2 && yr < 12) {
      const k = 12 - yr;
      const hw = 6.4 + Math.min(1.2, k * 0.05);
      const zc = -6.3 - Math.sin(Math.min(1, k / 22) * Math.PI * 0.5) * 1.4;
      if (ax < hw && Math.abs(dz - zc) < 1.3 && yr > -len + cell(dx + 20, 0, 0, 1.6, 43) * 5) return c;
    }
    return 0;
  });
}

/** A deep hood: a cowl that stands clear of the brow, comes to a point behind and falls in a cape over the shoulders. */
function paintHood() {
  usePal(false);
  return carve([-10, 10, -6, 17, -12, 9], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    // The mantle over the shoulders.
    if (yr < 0 && yr >= -5) {
      const r = 8.2 + (0 - yr) * 0.5;
      if (se(dx, dz, r, r - 1, 2.6) && !se(dx, dz, r - 1.3, r - 2.3, 2.6)) return yr < -4 ? C.gold(x, y, z) : C.navy(x, y, z);
      return 0;
    }
    if (yr < 0 || yr > 16) return 0;
    const top = Math.max(0, yr - 10);
    const rx = 7.7 - top * 0.9;
    // It draws back to a point behind the head as it rises.
    const zc = -top * 0.9;
    const rz = 7.6 - top * 0.75;
    if (rx < 0.8 || !se(dx, dz - zc, rx, rz, 2.6)) return 0;
    const inner = se(dx, dz - zc, rx - 1.2, rz - 1.2, 2.6);
    // The face is open to the front.
    if (dz > 2.2 && ax < 5.1 - Math.max(0, yr - 8.6) * 1.5 && yr < 11.6) return 0;
    if (inner && yr < 11) return 0;
    if (dz > 4.6 && !inner) return C.gold(x, y, z);
    return cell(dx + 20, yr, dz + 20, 2.2, 44) < 0.2 ? shade(C.navy(x, y, z), 0.84) : C.navy(x, y, z);
  });
}

/** A knot of shadow that turns in the open hand: a black heart in a shell of violet light. */
function paintOrb(r = 2.6) {
  return carve([-4, 4, -4, 4, -4, 4], (dx, dy, dz, x, y, z) => {
    const d = Math.hypot(dx, dy, dz);
    if (d > r) return 0;
    if (d < r * 0.55) return 0x08040e;
    return (hash3(x, y, z, 45) < 0.3 ? VIOLET_HI : d > r * 0.85 ? VIOLET_DEEP : VIOLET) | GLOW;
  });
}

/** An open-faced helm of black steel with cheek guards and a tall fin that sweeps back from the brow. */
function paintHelm() {
  usePal(false);
  return carve([-9, 9, 0, 22, -13, 9], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    // The fin.
    if (ax < 0.8 && yr >= 12.5) {
      const k = (yr - 12.5) / 8.5;
      if (k <= 1 && dz < 4 - k * 9 && dz > -4 - k * 8) return dz > 3 - k * 9 ? tone(SILVER, x, y, z, 46) : (Math.floor(yr) % 3 ? VIOLET_DEEP : VIOLET) | 0;
    }
    if (yr > 13.8 || yr < 1) return 0;
    const dome = Math.max(0, yr - 9.5);
    const r = 7.2 - dome * 0.75;
    if (!se(dx, dz, r, r, 3) || se(dx, dz, r - 1.1, r - 1.1, 3)) return 0;
    // Open over the face from the brow down, with a nasal bar; the cheeks are guarded.
    if (dz > 2.4 && yr < 9.4 && ax < 4.6 && !(ax < 0.7 && yr > 4.6)) return 0;
    if (yr < 5 && dz < 2.4 && dz > -3) return 0;
    if (yr < 2.2 && dz <= -3) return 0;
    const edge = (dz > 2 && (Math.abs(yr - 9.6) < 0.6 || Math.abs(ax - 4.9) < 0.5)) || yr < 1.9;
    return edge ? tone(SILVER, x, y, z, 47) : shade(tone(GLASS, x, y, z, 48), yr > 11 ? 1.25 : 1);
  });
}

/** A pauldron in three lapped plates of night-glass edged in silver, the top one swept up to a point. */
function paintPauldron(side) {
  usePal(false);
  return carve([-9, 9, -4, 11, -7, 7], (dx, uy, dz, x, y, z) => {
    const cx = dx - side * 1.4;
    for (let k = 0; k < 3; k++) {
      const top = 3.4 - k * 2.2;
      const rx = 5.2 + k * 0.9;
      const px = cx - side * k * 0.8;
      if (uy >= top - 2.4 && uy < top && se(px, dz, rx, 5.6 + k * 0.5, 2.4) && !se(px, dz, rx - 1.1, 4.4 + k * 0.5, 2.4)) {
        return uy >= top - 0.8 ? tone(SILVER, x, y, z, 49) : tone(GLASS, x, y, z, 50);
      }
    }
    if (uy >= 1 && uy < 3.4 && se(cx, dz, 4.4, 4.6, 2.4)) return shade(tone(GLASS, x, y, z, 51), 1.2);
    // The swept point: a blade of plate rising outward from the top.
    if (uy >= 3.4 && uy < 10) {
      const k = (uy - 3.4) / 6.6;
      const px = cx - side * (1 + k * 3.4);
      if (Math.abs(px) < 1.7 * (1 - k) + 0.3 && Math.abs(dz) < 2.6 * (1 - k) + 0.4) return k > 0.7 || Math.abs(dz) > 2.2 * (1 - k) ? tone(SILVER, x, y, z, 52) : tone(GLASS, x, y, z, 53);
    }
    return 0;
  });
}

/** The crown: a band of night-glass edged in silver, nine thorns rising from it, a violet stone over the brow. */
function paintCrown() {
  return carve([-9, 9, -1, 12, -9, 9], (dx, uy, dz, x, y, z) => {
    const ring = se(dx, dz, 6.9, 6.9, 3) && !se(dx, dz, 5.7, 5.7, 3);
    if (uy >= 0 && uy < 2.4 && ring) {
      if (dz > 5 && Math.abs(dx) < 1.3 && uy >= 0.3) return (Math.abs(dx) < 0.6 ? VIOLET_HI : VIOLET) | GLOW;
      return uy < 0.6 || uy >= 1.8 ? tone(SILVER, x, y, z, 54) : tone(GLASS, x, y, z, 55);
    }
    // The thorns: tallest over the brow, shorter round to the back.
    if (uy >= 2.4 && ring) {
      const a = Math.atan2(dx, dz);
      const slot = Math.round(a / (Math.PI * 2 / 9));
      const off = Math.abs(a - slot * (Math.PI * 2 / 9));
      const h = 8.6 - Math.abs(slot) * 1.5;
      const k = (uy - 2.4) / Math.max(1, h);
      if (k <= 1 && off < 0.2 * (1 - k) + 0.04) return k > 0.72 ? tone(SILVER, x, y, z, 56) : tone(GLASS, x, y, z, 57);
    }
    return 0;
  });
}

/** The cape: black outside and violet within, clasped with a silver chain, falling to two long points. */
function paintCape() {
  usePal(false);
  const LEN = 56;
  return carve([-17, 17, -LEN - 1, 3, -7, 3], (dx, uy, dz, x, y, z) => {
    const k = -uy;
    const ax = Math.abs(dx);
    if (k >= -1.6 && k < 0.2 && ax < 9.5 && dz >= 0.4 && dz < 1.8 && Math.abs(dz - 0.9 - (1 - (ax / 9.5) ** 2) * 0.3) < 0.7) return Math.floor(ax * 1.2) % 2 ? C.gold(x, y, z) : C.goldDark(x, y, z);
    if (k < -1.2 || k > LEN) return 0;
    const hw = 9.4 + k * 0.12;
    if (ax > hw) return 0;
    const zc = -1.6 - 3.2 * Math.sin((k / LEN) * Math.PI * 0.5) + (ax / hw) ** 2.2 * (2.6 - k * 0.03);
    const off = dz - zc;
    if (Math.abs(off) > 0.8) return 0;
    // The hem: two points with a deep notch between them.
    const hem = LEN - 12 * Math.abs(Math.abs(ax / hw) - 0.55) / 0.55;
    if (k > hem) return 0;
    if (off > 0) return k < 2 ? C.navyDark(x, y, z) : cell(dx + 30, k, 0, 3, 58) < 0.2 ? shade(C.red(x, y, z), 0.5) : shade(C.red(x, y, z), 0.62);
    if (ax > hw - 1.2 || k < 1.2 || k > hem - 1.4) return (x + y) % 4 === 0 ? C.goldDark(x, y, z) : C.gold(x, y, z);
    return cell(dx + 30, k, 0, 2.4, 59) < 0.14 ? shade(tone(GLASS, x, y, z, 60), 1.4) : tone(GLASS, x, y, z, 60);
  });
}

/**
 * The Prince's sabre: a long blade of black glass, lightly curved, with an edge that burns violet and a silver
 * guard swept like a crescent. Laid out as the pirate's cutlass is (src/entities/piratePaint.js paintSword), so the
 * same wrist carries it.
 */
function paintNightBlade() {
  usePal(false);
  const L = 46;
  return carve([-3, 3, -11, 56, -16, 9], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    const j = uy - 7.5;
    if (j >= 0 && j <= L) {
      const t = j / L;
      const zc = -7 * t ** 1.8;
      let W = 3.4 + 1.2 * smoothstep(0.1, 0.6, t);
      if (t > 0.8) W *= 1 - ((t - 0.8) / 0.2) * 0.92;
      const spine = zc - W * 0.45;
      const edge = zc + W * 0.55;
      const u = (uz - spine) / Math.max(0.01, edge - spine);
      if (u >= 0 && u <= 1 && ax < (u > 0.75 ? 0.5 : 1)) {
        if (u > 0.78) return (u > 0.9 ? VIOLET_HI : VIOLET) | GLOW;
        if (u < 0.16) return tone(SILVER, x, y, z, 61);
        // Runes down the flat.
        if (ax < 0.5 && Math.abs(u - 0.45) < 0.12 && Math.floor(j / 2.2) % 3 === 0 && t < 0.8) return VIOLET_DEEP | GLOW;
        return tone(GLASS, x, y, z, 62);
      }
    }
    if (uy >= -4.5 && uy < 7.5 && ax < 1 && Math.abs(uz) < 1.5) return Math.floor((uy + 5) / 1.5) % 2 ? shade(C.leather(x, y, z), 1.4) : C.leatherDark(x, y, z);
    if (uy >= -7.5 && uy < -4.5 && ell(ux, uy + 6, uz, 2, 1.6, 2)) return (ax < 0.8 ? VIOLET | GLOW : C.gold(x, y, z));
    // The guard: a crescent with its horns toward the point.
    if (uy >= 5.2 && uy < 9.6 && ax < 1.2) {
      const d = Math.hypot(uy - 9.6, uz);
      if (d < 6.4 && d > 4.6 && uy < 8.6) return C.gold(x, y, z);
    }
    return 0;
  });
}

function hang(parent, piece, key, make, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x * S, y * S, z * S);
  g.add(piece(key, make));
  parent.add(g);
  return g;
}

/** What every dark elf has: no hat and no bandana knot, long ears, burning eyes. */
function elfHead(parts, piece) {
  parts.hat.clear();
  parts.knot.clear();
  parts.ears = hang(parts.head, piece, 'ears', paintEars);
  parts.eyes = hang(parts.head, piece, 'eyes', paintEyes);
}

function bladeExtras(parts, piece) {
  elfHead(parts, piece);
  parts.mane = hang(parts.head, piece, 'mane', () => paintMane(14));
}

function hexerExtras(parts, piece) {
  elfHead(parts, piece);
  parts.hood = hang(parts.head, piece, 'hood', paintHood);
  // The knot of shadow rides a hand's breadth under the open left hand, where the gunner holds a pistol: the same
  // arm comes up to throw it.
  parts.gun = hang(parts.handL, piece, 'orb', () => paintOrb(2.4), 0, -3.4, 0.4);
  parts.orb = parts.gun;
  // A hexer carries no blade: the sword hand is empty.
  parts.sword.visible = false;
}

function guardExtras(parts, piece) {
  elfHead(parts, piece);
  parts.helm = hang(parts.head, piece, 'helm', paintHelm);
  parts.pauldron = hang(parts.armR, piece, 'pauldron', () => paintPauldron(1), 0, 1.4, 0);
  parts.pauldronL = hang(parts.armL, piece, 'pauldron-1', () => paintPauldron(-1), 0, 1.4, 0);
  parts.sword.scale.setScalar(1.3);
}

function princeExtras(parts, piece) {
  elfHead(parts, piece);
  parts.mane = hang(parts.head, piece, 'mane-long', () => paintMane(30));
  parts.crown = hang(parts.head, piece, 'crown', paintCrown, 0, 9.4, 0);
  parts.pauldron = hang(parts.armR, piece, 'pauldron', () => paintPauldron(1), 0, 1.4, 0);
  parts.pauldronL = hang(parts.armL, piece, 'pauldron-1', () => paintPauldron(-1), 0, 1.4, 0);
  parts.cape = hang(parts.body, piece, 'cape', paintCape, 0, 25.5, -5.6);
  // The black sun in his left hand.
  parts.gun = hang(parts.handL, piece, 'sun', () => paintOrb(3.2), 0, -4.4, 0.4);
  parts.orb = parts.gun;
  // His own sabre in place of a pirate's cutlass.
  parts.sword.clear();
  parts.sword.add(piece('nightblade', paintNightBlade));
  parts.sword.scale.setScalar(1.18);
}
