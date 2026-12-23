import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { PAL_DARK_DWARF, PAL_DARK_BOLT, PAL_SLAGMASTER, PAL_BLACK_ROCK } from '../data/blackRock.js';
import { hash3, shade, smoothstep } from '../engine/voxel.js';
import { buildPirateRig, HIP_Y, ARM_X } from './pirates.js';
import { C, DETAIL, GLOW, carve, cell, ell, paintHead, se, usePal } from './piratePaint.js';

/**
 * The dark dwarfs of the Blackrock Delve, built on the pirate's rig (src/entities/pirates.js) so they move as
 * fighting men do, cut down and broadened into dwarfs: legs three fifths as long, a barrel of a chest, thick arms
 * and a big head. Each has ashen skin, eyes like coals, a beard to the belt and its own iron.
 *
 * Blackrock Ironbreaker   a horned iron cap, iron on both shoulders and a bearded axe.
 * Blackrock Arbalest      a leather hood bound in iron and a steel crossbow held in the left hand.
 * The Slagmaster          half as big again: a forge mask with a burning slit, spiked shoulders, a beard like
 *                         forge fire and a two-bladed axe whose edges glow.
 * King Black Rock         twice a dwarf's size: a black helm under a crown of gold spikes, a coal-black beard
 *                         ringed in gold, a blood-dark mantle with an ash-grey collar, and a warhammer as tall as
 *                         he is, its head cut with burning runes.
 */
// Supply the fitted pieces to the rig before it meshes and caches them.
function delve(tag, pal, helm, extras) {
  return buildPirateRig(false, {
    tag, pal, head: paintBareHead,
    torso: () => paintHarness(helm),
    cloth: side => paintHarness(helm, side),
    extras(parts, piece) {
      dwarfHead(parts, piece, helm);
      extras(parts, piece);
    },
  });
}

export const buildDarkDwarfAxe = () => delve('da', PAL_DARK_DWARF, 'horn', axeExtras);
export const buildDarkDwarfBolt = () => delve('db', PAL_DARK_BOLT, 'hood', boltExtras);
export const buildSlagmaster = () => delve('ds', PAL_SLAGMASTER, 'mask', slagExtras);
export const buildBlackRock = () => delve('dk', PAL_BLACK_ROCK, 'crown', kingExtras);

/** How a dwarf differs from a man: the leg's length, the breadth of everything, the height of chest and arm. */
export const DWARF = { leg: 0.6, wide: 1.3, torso: 0.8, arm: 0.82, head: 1.15 };

const IRON = [0x3a3c42, 0x464850, 0x54565e, 0x64666e];
const IRON_HI = [0x74767e, 0x86888e];
const BLACK = [0x141216, 0x1a181c, 0x211e24, 0x29262c];
const WOOD = [0x3a2a1c, 0x463322, 0x523c28];
const EMBER = 0xff7a1a;
const EMBER_HI = 0xffd27a;
const EMBER_DEEP = 0xc8320a;
const tone = (arr, x, y, z, s) => arr[Math.min(arr.length - 1, Math.floor(hash3(x >> 1, y >> 1, z >> 1, s) * arr.length))];

/** The shape of the head the gear is fitted to (src/entities/piratePaint.js paintHead), grown by `g`. */
const skull = (dx, yr, dz, g = 0) => yr >= 0 && yr < 12 + g && se(dx, dz, 6 - Math.max(0, yr - 9.5) * 0.7 + g, 6 - Math.max(0, yr - 9.5) * 0.7 + g, 4);

/**
 * A dwarf's bare head: the pirate's, without the knot of his bandana behind the ear (a helm sits where the band
 * was, and the knot would stand out of it).
 */
function paintBareHead() {
  const part = paintHead(false);
  const { M, ox, oy, oz } = part;
  for (let z = 0; z < M.sz; z++)
    for (let y = 0; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        const dx = (x + 0.5 - ox) / DETAIL;
        const yr = (y + 0.5 - oy) / DETAIL;
        const dz = (z + 0.5 - oz) / DETAIL;
        if (!skull(dx, yr, dz, 1 / DETAIL) && ell(dx - 5.4, yr - 9.6, dz + 6, 3, 2.8, 2.8)) M.data[M.idx(x, y, z)] = 0;
      }
  return part;
}

// Sculpt the cuirass and the articulated hip plates in the unscaled rig space.
// A broad iron rim catches the light even when the beard hides the gorget.
function paintHarness(kind, side = 0) {
  usePal(false);
  const royal = kind === 'crown', forge = kind === 'mask', leather = kind === 'hood';
  const face = royal ? 0x393443 : forge ? 0x473a40 : leather ? 0x61412b : 0x53657b;
  const trim = royal ? 0xffcc6a : leather ? 0x8bb9a3 : 0xd79149;
  const lining = royal ? 0x822b2d : leather ? 0x204642 : forge ? 0x742e21 : 0x233449;
  if (side) {
    return carve(side < 0 ? [-15, 0, -18, 1, -10, 10] : [0, 15, -18, 1, -10, 10], (x, y, z) => {
      const a = Math.abs(x), w = 11.2 - y * 0.17;
      const lip = -y + Math.abs(a - 7) * 0.88;
      if (lip > 17 || !se(x, z, w, 8.8, 3) || se(x, z, w - 1.5, 7, 3)) return 0;
      if (z > 0 && a < 1.3 - y * 0.12) return 0;
      if (lip > 15.5) return trim;
      if (Math.abs(lip - 7) < 0.7) return lining;
      if (Math.abs(a - 7) < 1.3 && lip > 9 && lip < 13) return shade(trim, 0.72);
      if (lip % 7 < 1.4) return BLACK[1];
      return shade(face, a < 7 ? 1 : 0.73);
    });
  }
  return carve([-13, 13, -2, 29, -9, 10], (x, y, z, i, j, k) => {
    const a = Math.abs(x);
    if (y > 26 - Math.max(0, a - 6) * 0.6) return ell(x, y - 25, z, 4, 4, 4) ? BLACK[1] : 0;
    const band = (y - a * 0.5 + 12) % 6;
    const w = 9.8 + smoothstep(4, 18, y) * 2;
    if (y < 4) {
      if (z > 6 && z < 9.6 && a + Math.abs(y - 1) * 0.78 < 3.6) return a + Math.abs(y - 1) < 1.8 ? EMBER | GLOW : trim;
      if (!se(x, z, 11, 8, 3.6)) return 0;
      return y > 3 || y < -0.9 || Math.abs(a - 7) < 0.65 ? trim : C.leather(i, j, k);
    }
    if (!se(x, z, w, 6.5 + band * 0.17, 3)) return 0;
    if (z > 3 && Math.abs(a - 8.4) < 1.25) {
      if (Math.abs(y - 17) < 1 || Math.abs(y - 9) < 1) return trim;
      return C.leather(i, j, k);
    }
    if (band < 1) return BLACK[0];
    if (band > 5) return forge ? EMBER_DEEP | GLOW : y > 16 ? trim : shade(trim, 0.53);
    return shade(face, band > 3 ? 0.8 : 1);
  });
}

/** Eyes like coals under the helm's brow. */
function paintEyes() {
  return carve([-5, 5, 5, 8, 5, 8], (dx, yr, dz) => {
    const ax = Math.abs(dx);
    if (yr < 5.3 || yr >= 7.1 || dz < 5.7 || dz >= 7.45) return 0;
    if (ax >= 1.6 && ax < 4.4) return (ax >= 2.2 && ax < 3.4 ? 0xffefad : 0xff5315) | GLOW;
    return 0;
  });
}

/**
 * A beard from under the nose to `len` below the chin, broad at the cheeks and tapering, with a heavy moustache.
 * `rings` binds it in gold; `burning` lights its ends like embers.
 */
function paintBeard(len, rings = false, burning = false) {
  usePal(false);
  const TOP = 4.5;
  return carve([-9, 9, -len - 1, 6, -2, 14], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    if (yr > TOP || yr < -len) return 0;
    const t = (TOP - yr) / (TOP + len);
    // The moustache curls over three separate plaits. Stagger their
    // bindings so the pointed centre lock stays visible against the belt.
    if (ax < 7 && ell(ax - 3.2, yr - 3.4 + ax * 0.22, dz - 8.3, 3.7, 1.5, 1.8))
      return shade(C.hair(x, y, z), yr > 2.6 ? 1.32 : 0.88);
    const middle = ax < 2.15;
    const u = t / (middle ? 1 : 0.8);
    const curl = Math.sin(u * 25 + (middle ? 0 : 2));
    const cx = middle ? 0 : 4.6 - u * 0.95 + curl * 0.38;
    const rope = Math.hypot(ax - cx, dz - (middle ? 9.6 : 8.4) + Math.max(0, 0.2 - u) * 10);
    const cuff = Math.abs(u - 0.69) < 0.075 || (rings && Math.abs(u - 0.38) < 0.055);
    if (u > 0.1 && u <= 1 && rope < 2.35 - u * 0.85 + (cuff ? 0.42 : 0)) {
      if (cuff) return rings && rope > 1.7 && Math.abs(u - 0.69) < 0.032 ? EMBER | GLOW : C.gold(x, y, z);
      if (burning && u > 0.82) return (u > 0.92 ? EMBER_HI : EMBER) | GLOW;
      return shade(C.hair(x, y, z), ax - cx > curl * 0.8 ? 0.66 : 1.25);
    }
    const w = 6.9 * (1 - t ** 1.5 * 0.7);
    if (ax > w) return 0;
    const front = 6.5 + 2.8 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) - t * 1.4 - (ax / w) ** 2 * 2.4;
    // Round the cheeks to the ears at the top; hanging clear of the chest below.
    const back = t < 0.22 ? (ax > 4.4 ? -1 : 4.6) : 4.4 - t * 0.6;
    if (dz > front || dz < back) return 0;
    // The ends are uneven.
    if (t > 0.9 && cell(dx, 0, 0, 1.4, 33) < (t - 0.9) * 6) return 0;
    if (burning && t > 0.84) return (t > 0.93 ? EMBER_HI : EMBER) | GLOW;
    if (rings && (Math.abs(t - 0.5) < 0.035 || Math.abs(t - 0.74) < 0.035) && dz > front - 1.5) return C.gold(x, y, z);
    // The moustache stands proud and a shade lighter, parted in the middle.
    if (yr > 2.6 && yr <= TOP && ax > 0.4 && ax < 5.2 && dz > front - 1.2) return shade(C.hair(x, y, z), 1.12);
    const strand = cell(dx, 0, 0, 1.4, 31);
    return shade(C.hair(x, y, z), 0.8 + strand * 0.3 - t * 0.08);
  });
}

/**
 * The helm, a shell over the crown of the head from the brow up.
 *   'horn'   an iron cap with a bronze brow band, a nasal, cheek guards and two short horns
 *   'hood'   a leather hood with an iron brow band
 *   'mask'   an iron cap and a forge mask over the whole face, slit for the eyes, with two tall horns
 *   'crown'  a black helm with a nasal and cheek guards, under a crown of gold spikes with a burning stone
 */
function paintHelm(kind) {
  usePal(false);
  const leather = kind === 'hood';
  const black = kind === 'crown';
  const metal = (x, y, z) => (leather ? C.leather(x, y, z) : black ? tone(BLACK, x, y, z, 41) : tone(IRON, x, y, z, 41));
  return carve([-14, 14, 2, 24, -9, 11], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    if (black) {
      // A stepped central diadem and swept gold fins over both temples.
      const gem = ax + Math.abs(yr - 12) * 0.54;
      if (dz > 6 && dz < 9.5 - gem * 0.25 && gem < 2.7)
        return gem < 1.5 ? (dx < 0 ? EMBER_HI : EMBER) | GLOW : C.gold(x, y, z);
      const rise = yr - 9;
      if (rise > 0 && rise < 13 && Math.abs(ax - 6 - rise * 0.43) < 2.1 - rise * 0.12 &&
          Math.abs(dz + rise * 0.25) < 4.6 - rise * 0.29)
        return rise > 10 || dz > 2.8 - rise * 0.5 ? 0xffd77c : C.goldDark(x, y, z);
    }
    if (leather && dz > 5.8 && dz < 9.6) {
      const lens = Math.hypot(dx + 3, yr - 6.6);
      if (lens < 2.6) return lens > 1.7 ? C.gold(x, y, z) : (lens < 0.8 ? 0xcaffdb : 0x24977e) | GLOW;
    }
    if (kind === 'mask' && yr > 3 && yr < 5.3 && ax < 3.9 && dz > 6 && dz < 8.8)
      return ax % 1.6 < 0.79 ? EMBER | GLOW : BLACK[1];
    if (yr > 8 && yr < 12 && Math.abs(ax - 4.3) < 0.65 && dz > 5 && dz < 7.6) return C.gold(x, y, z);
    // The brow band.
    if (!leather && yr >= 7.1 && yr < 7.9 && ax < 5 && dz > 6 && dz < 8) return BLACK[0];
    if (yr >= 7.3 && yr < 8.8 && skull(dx, yr, dz, 1.7) && !skull(dx, yr, dz, 0.2)) return leather ? tone(IRON, x, y, z, 42) : C.gold(x, y, z);
    // The dome.
    if (yr >= 8.8 && skull(dx, yr, dz, 1.4) && !skull(dx, yr, dz, 0.1)) {
      if (!leather && ax < 0.8) return black ? C.gold(x, y, z) : tone(IRON_HI, x, y, z, 43);
      return metal(x, y, z);
    }
    if (yr >= 12 && yr < 13.6 && se(dx, dz, 5.2 - (yr - 12) * 1.2, 5.2 - (yr - 12) * 1.2, 3)) return metal(x, y, z);
    if (leather) {
      // The hood falls to the shoulders behind.
      if (yr >= 1.5 && yr < 7.3 && dz < 0.5 && skull(dx, Math.max(yr, 2), dz, 1.5) && !skull(dx, Math.max(yr, 2), dz, 0.2)) return shade(C.leather(x, y, z), 0.9);
      return 0;
    }
    // Cheek guards and the nasal.
    if (yr >= 2.6 && yr < 7.3 && ax >= 5.2 && dz > -3 && dz < 4.6 && skull(dx, yr, dz, 1.4) && !skull(dx, yr, dz, 0.1)) return metal(x, y, z);
    if (kind !== 'mask' && ax < 0.9 && yr >= 4.4 && yr < 7.3 && dz >= 6 && dz < 7.5) return black ? C.gold(x, y, z) : tone(IRON_HI, x, y, z, 44);
    if (kind === 'mask') {
      // The forge mask: a plate over the face with a slit for the eyes and three breathing slots.
      if (dz > 2 && yr >= 2.4 && yr < 7.3 && skull(dx, yr, dz, 1.4) && !skull(dx, yr, dz, 0.1)) {
        if (yr >= 5.7 && yr < 7.1 && ax >= 1.3 && ax < 4.4) return 0;
        if (yr >= 3 && yr < 4.6 && (Math.abs(ax - 1.6) < 0.45 || ax < 0.45)) return EMBER_DEEP | GLOW;
        return tone(IRON, x, y, z, 45);
      }
    }
    // Horns, out from the temples and up.
    if (kind === 'horn' || kind === 'mask') {
      const tall = kind === 'mask' ? 1.5 : 1;
      for (let k = 0; k <= 18; k++) {
        const s = k / 18;
        const cx = 6.4 + 5.4 * Math.sin(s * 2.2) * (tall > 1 ? 1.15 : 1);
        const cy = 9.6 + 7.1 * s ** 1.3 * tall;
        const r = 2.2 * (1 - s) + 0.61;
        if ((ax - cx) ** 2 + (yr - cy) ** 2 + dz * dz <= r * r) return s < 0.3 ? C.gold(x, y, z) : tall > 1 ? (s > 0.7 ? EMBER | GLOW : 0x847477) : s > 0.6 ? 0xffedca : 0xb58e68;
      }
    }
    if (kind === 'crown') {
      // Eight spikes of gold round the dome, the front one tallest, and a burning stone under it.
      const r = Math.hypot(dx, dz);
      const a = Math.atan2(dx, dz);
      if (yr >= 8.8 && yr < 10.4 && r >= 5.6 && r < 7.6 && skull(dx, 9, dz, 1.9)) return C.gold(x, y, z);
      const seg = Math.abs((((a / (Math.PI / 4)) % 1) + 1) % 1 - 0.5) * 2;
      const front = Math.abs(a) < 0.4 ? 1.5 : 1;
      const top = 10.4 + 5.2 * front * seg ** 1.4;
      if (yr >= 10.4 && yr < top && r >= 5.4 - (yr - 10.4) * 0.12 && r < 7 - (yr - 10.4) * 0.2) return yr > top - 1 ? shade(C.gold(x, y, z), 1.15) : C.gold(x, y, z);
      if (Math.abs(a) < 0.26 && yr >= 8.9 && yr < 10.6 && r >= 7.2 && r < 8) return EMBER | GLOW;
    }
    return 0;
  });
}

/** A plate of iron over the shoulder, rimmed in bronze; `spike` stands a horn on it. */
function paintPauldron(side, spike = false, black = false) {
  usePal(false);
  return carve([-12, 12, -8, 14, -10, 10], (dx, yr, dz, x, y, z) => {
    const o = dx * side;
    // Overlapping lames below a domed cap. A fire diamond on the
    // outer face makes the rank legible even with the arm raised.
    const diamond = Math.abs(o - 2) + Math.abs(yr - 0.5) * 0.79;
    if (dz > 5.8 && dz < 9.6 - diamond * 0.32 && diamond < 3.9)
      return diamond > 2.6 ? C.gold(x, y, z) : diamond > 1.45 ? BLACK[0] : spike ? EMBER | GLOW : 0xb8cee1;
    if (yr < 0 && yr > -6.5) {
      const level = Math.floor(-yr / 2.2);
      const d = Math.hypot(dx - side * (1.1 - level * 0.4), dz);
      if (d < 8.4 - level * 0.38 && d > 6.5 - level * 0.38)
        return -yr % 2.2 > 1.4 ? C.gold(x, y, z) : black ? 0x373342 : 0x47576b;
    }
    if (spike && yr > 2 && yr < 10 && Math.abs(dz) < 1.7 - yr * 0.1 &&
        Math.abs(o - 4.5 - yr * 0.59) < 2.3 - yr * 0.18)
      return black ? C.gold(x, y, z) : yr > 7 ? EMBER | GLOW : 0x817176;
    if (yr < -2.4) return 0;
    const out = ell(dx - side * 0.6, yr + 0.6, dz, 7.6, 6.2, 7.2);
    const inn = ell(dx - side * 0.6, yr + 0.6, dz, 6.4, 5, 6);
    if (out && !inn) {
      if (yr < -1.2) return C.gold(x, y, z);
      if (Math.abs(dz) < 0.8) return black ? C.gold(x, y, z) : tone(IRON_HI, x, y, z, 51);
      return black ? tone(BLACK, x, y, z, 52) : tone(IRON, x, y, z, 52);
    }
    if (spike && yr >= 4.6) {
      const r = 1.9 * (1 - (yr - 4.6) / 6.4);
      if (r > 0 && Math.hypot(o - 1.6 - (yr - 4.6) * 0.25, dz) <= r) return yr > 9 ? shade(C.gold(x, y, z), 1.15) : C.goldDark(x, y, z);
    }
    return 0;
  });
}

/**
 * An axe, carved where the cutlass is (the haft up the blade's line, the edge toward +z). `twin` gives it a second
 * blade behind; `hot` lights the edges.
 */
function paintAxe(twin = false, hot = false) {
  usePal(false);
  const HEAD = 26;
  return carve([-3, 3, -10, 36, -12, 12], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    const az = twin ? Math.abs(uz) : uz;
    const boss = Math.hypot(uy - HEAD, uz);
    if (boss < 3.1 && ax < 2.6) return boss < 1.6 ? (hot ? EMBER | GLOW : 0xcadaef) : C.gold(x, y, z);
    if (ax < 1.65 && Math.abs(uz) < 1.65 && [8, 15, 21].some(h => Math.abs(uy - h) < 0.85)) return C.gold(x, y, z);
    // The blade: narrow at the socket, flaring to a long edge, its lower corner drawn down into a beard.
    if (az >= 1 && az <= 10.5) {
      const k = (az - 1) / 9.5;
      const up = 2.2 + k * 4.6;
      const down = 2.2 + k * 7.4;
      const edge = 10.5 - Math.max(0, Math.abs(uy - HEAD + 1.2) - 2.5) ** 1.6 * 0.16;
      if (uy <= HEAD + up && uy >= HEAD - down && az <= edge && ax < 1.25 - k * 0.7) {
        if (az > edge - 1.3) return hot ? (az > edge - 0.6 ? EMBER_HI : EMBER) | GLOW : tone(IRON_HI, x, y, z, 61);
        if (Math.abs(Math.abs(uy - HEAD) - (az - 3) * 0.68) < 0.68 && k < 0.85) return C.goldDark(x, y, z);
        return tone(IRON, x, y, z, 62);
      }
    }
    // A back-spike on a single axe.
    if (!twin && uz < -1 && uz > -5.5 && ax < 0.9 && Math.abs(uy - HEAD) < 1.9 * (1 + (uz + 1) / 4.5)) return tone(IRON, x, y, z, 63);
    // The socket and a cap above it.
    if (uy >= HEAD - 3.2 && uy < HEAD + 3.2 && ax < 1.6 && Math.abs(uz) < 1.7) return C.gold(x, y, z);
    if (uy >= HEAD + 3.2 && uy < HEAD + 5 && ax < 1 && Math.abs(uz) < 1) return C.goldDark(x, y, z);
    // The haft, bound in leather where it is held, with an iron shoe.
    if (uy >= -8 && uy < HEAD - 3.2 && ax < 1 && Math.abs(uz) < 1.05) {
      if (uy < -6.4) return tone(IRON, x, y, z, 64);
      if (uy >= -4.5 && uy < 7.5) return Math.floor((uy + 5) / 1.5) % 2 ? shade(C.leather(x, y, z), 1.25) : C.leatherDark(x, y, z);
      return tone(WOOD, x, y, z, 65);
    }
    return 0;
  });
}

/**
 * King Black Rock's warhammer, carved where the cutlass is: a long iron-bound haft, a head like an anvil with two
 * square faces (toward +z and -z), runes of fire cut round it and a spike on top.
 */
function paintWarhammer() {
  usePal(false);
  const Y0 = 34;
  const Y1 = 46;
  return carve([-8, 8, -11, 54, -13, 13], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    const az = Math.abs(uz);
    const dy = Math.abs(uy - 40);
    // Chamfered striking dies set into bronze collars and a raised
    // diamond on each cheek, echoing the throne's central seal.
    if (az > 7.4 && az < 11.6 && ax < 6.1 && dy < 7 && ax + dy < 10.7) {
      if (az < 8.6) return C.gold(x, y, z);
      if (az < 9.5) return EMBER | GLOW;
      if (ax + dy > 8.8 || ax > 5 || dy > 5.9) return 0x8794a4;
      return Math.abs(ax + dy - 3.8) < 0.7 ? EMBER | GLOW : 0x393642;
    }
    const seal = az + dy;
    if (seal < 6.3 && ax < 6.3 - seal * 0.16)
      return seal > 4.8 ? C.gold(x, y, z) : seal > 3 ? BLACK[1] : (dy < 1 ? EMBER_HI : EMBER) | GLOW;
    if (uy > 28 && uy < 36 && Math.hypot(ux, uz) < 1.7 + (uy - 28) * 0.29)
      return uy < 30 || uy > 33 ? C.gold(x, y, z) : 0x545564;
    if (uy >= Y0 && uy < Y1) {
      // The head narrows a little at the waist and flares to the faces.
      const waist = 1 - 0.22 * Math.cos(clamp01(az / 9.4) * Math.PI * 0.5) ** 2;
      const hx = 5 * waist;
      const hy = (Y1 - Y0) / 2 * waist;
      const my = (Y0 + Y1) / 2;
      if (az <= 9.4 && ax <= hx && Math.abs(uy - my) <= hy) {
        const skin = ax > hx - 0.8 || Math.abs(uy - my) > hy - 0.8 || az > 8.6;
        if (!skin) return tone(BLACK, x, y, z, 71);
        // The striking faces: a rim of gold and a cross of fire.
        if (az > 8.6) {
          if (ax > hx - 1.1 || Math.abs(uy - my) > hy - 1.1) return C.gold(x, y, z);
          if (ax < 0.7 || Math.abs(uy - my) < 0.7) return EMBER | GLOW;
          return tone(IRON, x, y, z, 72);
        }
        // Bands of gold either side of the waist, and runes of fire between them.
        if (Math.abs(az - 6.4) < 0.7) return C.gold(x, y, z);
        if (az < 5 && ax > hx - 0.8) {
          const rune = cell(uz + 20, uy, 0, 1.45, 73);
          if (Math.abs(uy - my) < 3.4 && rune < 0.42) return (rune < 0.16 ? EMBER_HI : EMBER) | GLOW;
        }
        return tone(BLACK, x, y, z, 74);
      }
    }
    // The spike on top.
    if (uy >= Y1 - 0.5 && uy < Y1 + 6.5) {
      const r = 2.1 * (1 - (uy - Y1 + 0.5) / 7);
      if (Math.hypot(ux, uz) <= r) return uy > Y1 + 4 ? shade(C.gold(x, y, z), 1.15) : C.gold(x, y, z);
    }
    // The haft: iron-shod, bound in leather where it is held, banded in gold below the head.
    if (uy >= -10 && uy < Y0 && Math.hypot(ux, uz) <= 1.35) {
      if (uy < -7.6) return C.gold(x, y, z);
      if (uy >= -5 && uy < 9) return Math.floor((uy + 5) / 1.6) % 2 ? shade(C.leather(x, y, z), 1.25) : C.leatherDark(x, y, z);
      if (Math.abs(uy - 20) < 0.9 || uy > Y0 - 2.4) return C.gold(x, y, z);
      return tone(IRON, x, y, z, 75);
    }
    return 0;
  });
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * A steel crossbow, carved as the gunner's pistol is: +y runs out along the stock to the bow, the butt sits in the
 * fist. Its bolt lies in the groove with a head that glows from the forge.
 */
export const CROSSBOW_MUZZLE = [0, 17, 1.6];
function paintCrossbow() {
  usePal(false);
  return carve([-11, 11, -6, 20, -4, 4], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    const cam = Math.hypot(ax - 8.9, uy - 10);
    if (cam < 1.85 && Math.abs(uz) < 1.65) return cam < 0.79 ? 0x71e8c5 | GLOW : C.gold(x, y, z);
    if (ax < 1.8 && Math.abs(uz) < 1.5 && Math.abs(uy - 8) < 4)
      return ax > 1.1 ? C.gold(x, y, z) : uz < 1 ? tone(WOOD, x, y, z, 82) : 0x637784;
    if (ax > 1 && ax < 9 && Math.abs(uy - 11.4 + ax * 0.18) < 0.61 && Math.abs(uz) < 0.9) return C.gold(x, y, z);
    // The bow: a bar of steel across the end of the stock, its ends swept back.
    const yc = 13.6 - (ax / 10) ** 2 * 4.6;
    if (ax <= 10 && Math.abs(uy - yc) < 0.95 && Math.abs(uz) < 0.85) return ax > 8.8 ? C.gold(x, y, z) : tone(IRON_HI, x, y, z, 81);
    // The string, drawn back to the nut.
    if (ax <= 9.6 && Math.abs(uz - 0.6) < 0.4 && Math.abs(uy - (3.4 + ax * (5.6 / 9.6))) < 0.42) return 0xb8b4a8;
    // The bolt in its groove.
    if (ax < 0.5 && uz >= 1 && uz < 2 && uy >= 3.4 && uy < 17.6) return uy > 15 ? EMBER | GLOW : tone(WOOD, x, y, z, 82);
    // The stock, with an iron stirrup at the nose.
    if (ax < 1.15 && uz >= -1.7 && uz < 1 && uy >= -5 && uy < 15) return uy < -3.6 ? C.goldDark(x, y, z) : tone(WOOD, x, y, z, 83);
    if (uy >= 14.4 && uy < 17.4 && Math.abs(uz) < 0.6 && ax < 2.2 && (ax > 1.3 || uy > 16.4)) return tone(IRON, x, y, z, 84);
    // The lock and its trigger.
    if (ax < 1.5 && uy >= 2.2 && uy < 4.4 && uz >= -0.4 && uz < 1.4) return tone(IRON, x, y, z, 85);
    if (ax < 0.5 && uy >= 0.4 && uy < 2.6 && uz >= -3.2 && uz < -1.7) return tone(IRON, x, y, z, 86);
    return 0;
  });
}

/** The King's mantle: blood-dark wool to the knee with a hem of gold, under a collar of ash-grey fur. */
function paintMantle() {
  usePal(false);
  return carve([-17, 17, -25, 6, -5, 9], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    // The collar, round the back of the neck and forward over both shoulders.
    if (yr >= -1.5 && yr < 4.5) {
      const r = Math.hypot(dx / 1.25, dz - 6);
      if (r >= 6.2 && r < 9.8 && dz < 8.5 && cell(dx, yr, dz, 1.4, 91) > 0.12) {
        const f = cell(dx, yr, dz, 1.4, 92);
        return f < 0.3 ? 0x5e5a56 : f < 0.7 ? 0x8a867e : 0xaeaaa2;
      }
    }
    if (yr >= 0 || yr < -23) return 0;
    const t = -yr / 23;
    const w = 12.5 + t * 3.4;
    if (ax > w) return 0;
    // It wraps forward at the edges and bells out toward the hem.
    const zc = (ax / w) ** 2 * 3.2 - t * 1.2;
    if (Math.abs(dz - zc) > 0.85) return 0;
    if (t > 0.94 && cell(dx, 0, 0, 2.1, 93) < (t - 0.94) * 9) return 0;
    const seal = ax + Math.abs(yr + 11);
    if (Math.abs(seal - 8) < 0.78 || (ax < 4 && Math.abs(yr + 9) < 1.4) ||
        (ax < 0.9 && yr < -9 && yr > -16)) return C.gold(x, y, z);
    if (t > 0.86 && t < 0.92) return C.gold(x, y, z);
    if (ax > w - 1.2) return C.goldDark(x, y, z);
    const fold = 0.82 + 0.26 * smoothstep(-1, 1, Math.sin(dx * 0.9 + t * 2));
    return shade(C.red(x, y, z), fold * 0.8);
  });
}

/** A block of black stone veined with fire, torn out of the floor (the King's `boulder`). */
function paintBoulder() {
  return carve([-9, 9, -8, 8, -9, 9], (dx, dy, dz, x, y, z) => {
    const lump = 7.2 + (cell(dx, dy, dz, 3.2, 95) - 0.5) * 3.2;
    if (!ell(dx, dy, dz, lump + 1, lump - 0.4, lump + 0.4)) return 0;
    const inner = ell(dx, dy, dz, lump - 0.2, lump - 1.6, lump - 0.8);
    if (!inner && cell(dx + dy, dz - dy, 0, 1.45, 96) < 0.13) return (cell(dx, dy, dz, 1.45, 97) < 0.4 ? EMBER_HI : EMBER) | GLOW;
    return tone([0x1c1a20, 0x26232a, 0x302c36, 0x3c3844], x, y, z, 98);
  });
}

function hang(parent, piece, key, make, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x * S, y * S, z * S);
  g.add(piece(key, make));
  parent.add(g);
  return g;
}

/**
 * Cuts the rig down into a dwarf. Only the painted pieces are stretched, never a joint, so nothing shears as a limb
 * turns; the joints move to where the shorter bones end. The animation sets the hip's height as a man's every
 * frame (src/entities/pirateAI.js), so the hip rides in a holder lowered by what the legs lost.
 */
function dwarfBody(parts) {
  const { leg, wide, torso, arm, head } = DWARF;
  const joints = new Set([parts.kneeL, parts.kneeR, parts.elbowL, parts.elbowR, parts.handL, parts.handR, parts.head, parts.armL, parts.armR, parts.sword]);
  const stretch = (group, sx, sy, sz) => {
    for (const ch of group.children) if (!joints.has(ch)) ch.scale.set(ch.scale.x * sx, ch.scale.y * sy, ch.scale.z * sz);
  };
  for (const [thigh, knee] of [[parts.legL, parts.kneeL], [parts.legR, parts.kneeR]]) {
    thigh.position.x *= wide;
    stretch(thigh, wide, leg, wide);
    knee.position.y *= leg;
    stretch(knee, wide, leg, wide);
  }
  stretch(parts.body, wide, torso, wide * 0.96);
  parts.head.position.y *= torso;
  parts.head.scale.setScalar(head);
  for (const [side, shoulder, elbow, hand] of [[-1, parts.armL, parts.elbowL, parts.handL], [1, parts.armR, parts.elbowR, parts.handR]]) {
    shoulder.position.set(side * ARM_X * S * wide, shoulder.position.y * torso, 0);
    stretch(shoulder, wide * 0.96, arm, wide * 0.96);
    elbow.position.y *= arm;
    stretch(elbow, wide * 0.96, arm, wide * 0.96);
    hand.position.y *= arm;
  }
  stretch(parts.clothL, wide, 0.62, wide * 0.96);
  stretch(parts.clothR, wide, 0.62, wide * 0.96);
  const root = parts.hip.parent;
  const holder = new THREE.Group();
  holder.position.y = -HIP_Y * S * (1 - leg);
  root.add(holder);
  holder.add(parts.hip);
  parts.holder = holder;
}

/** What every dark dwarf has: a dwarf's build, no hat, eyes like coals and a helm. */
function dwarfHead(parts, piece, helm) {
  dwarfBody(parts);
  for (const knee of [parts.kneeL, parts.kneeR]) {
    const boot = piece('sabatons', () => {
      usePal(false);
      return carve([-7, 7, -16, 0, -7, 13], (x, y, z, i, j, k) => {
        const a = Math.abs(x);
        const line = y + a * 0.5;
        if (line < -10 || line > -3 || !se(x, z, 6.3, 6.3, 3) || se(x, z, 5.1, 5.1, 3)) return 0;
        if (line < -8.8 || line > -4) return C.gold(i, j, k);
        return a < 1.6 ? 0x9babbc : 0x485468;
      });
    });
    boot.scale.set(DWARF.wide, DWARF.leg, DWARF.wide);
    knee.add(boot);
  }
  // Riveted bracers are on the forearms, so the fists and wrists keep their full travel.
  for (const elbow of [parts.elbowL, parts.elbowR]) {
    elbow.add(piece('bracer', () => carve([-7, 7, -11, 0, -7, 7], (x, y, z, i, j, k) => {
      const t = -y + Math.abs(x) * 0.36;
      if (t < 2 || t > 9) return 0;
      const r = Math.hypot(x, z);
      const rim = t < 3.3 || t > 7.7;
      if (r < 3.1 || r > (rim ? 5.65 : 5.18)) return 0;
      if (rim || (Math.abs(x) < 0.9 && Math.abs(t - 5) < 1)) return C.goldDark(i, j, k);
      return helm === 'hood' ? C.leather(i, j, k) : tone(helm === 'crown' ? BLACK : IRON, i, j, k, 141);
    })));
  }
  parts.hat.clear();
  parts.knot.clear();
  parts.eyes = hang(parts.head, piece, 'eyes', paintEyes);
  parts.helm = hang(parts.head, piece, 'helm-' + helm, () => paintHelm(helm));
}

function axeExtras(parts, piece) {
  parts.beard = hang(parts.head, piece, 'beard', () => paintBeard(13));
  parts.pauldron = hang(parts.armR, piece, 'pauldron', () => paintPauldron(1), 0, 1.2, 0);
  parts.pauldronL = hang(parts.armL, piece, 'pauldron-1', () => paintPauldron(-1), 0, 1.2, 0);
  parts.sword.clear();
  parts.sword.add(piece('axe', () => paintAxe()));
}

function boltExtras(parts, piece) {
  parts.beard = hang(parts.head, piece, 'beard-short', () => paintBeard(9));
  // The crossbow lies along the left forearm, as the gunner's pistol does: the same arm comes up to loose it.
  parts.gun = hang(parts.handL, piece, 'crossbow', paintCrossbow, 0, -1, 0.5);
  parts.gun.rotation.x = Math.PI;
  parts.gun.userData.muzzle = CROSSBOW_MUZZLE;
  // An arbalest carries no axe: the right hand is empty.
  parts.sword.visible = false;
  parts.levelled = true;
}

function slagExtras(parts, piece) {
  parts.beard = hang(parts.head, piece, 'beard-fire', () => paintBeard(15, false, true));
  parts.pauldron = hang(parts.armR, piece, 'pauldron-s', () => paintPauldron(1, true), 0, 1.2, 0);
  parts.pauldronL = hang(parts.armL, piece, 'pauldron-s-1', () => paintPauldron(-1, true), 0, 1.2, 0);
  parts.sword.clear();
  parts.sword.add(piece('axe-twin', () => paintAxe(true, true)));
  parts.sword.scale.setScalar(1.15);
}

function kingExtras(parts, piece) {
  parts.beard = hang(parts.head, piece, 'beard-king', () => paintBeard(18, true));
  parts.pauldron = hang(parts.armR, piece, 'pauldron-k', () => paintPauldron(1, true, true), 0, 1.2, 0);
  parts.pauldronL = hang(parts.armL, piece, 'pauldron-k-1', () => paintPauldron(-1, true, true), 0, 1.2, 0);
  parts.cape = hang(parts.body, piece, 'mantle', paintMantle, 0, 25.5 * DWARF.torso, -7.1 * DWARF.wide - 0.6);
  parts.sword.clear();
  parts.sword.add(piece('warhammer', paintWarhammer));
  parts.shouldered = true;
  // The block he tears out of the floor: hidden until he does (src/entities/blackRockAI.js moves it).
  parts.boulder = hang(parts.holder.parent, piece, 'boulder', paintBoulder);
  parts.boulder.visible = false;
}
