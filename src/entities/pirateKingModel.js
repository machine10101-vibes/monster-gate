import { headgear, livery, reef, boardingBlade } from './blacktideKit.js';
import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { PAL_KING, PAL_CORSAIR, PAL_DROWNED, PAL_GUNNER, PAL_MATE } from '../data/pirateKing.js';
import { hash3, shade, smoothstep } from '../engine/voxel.js';
import { buildPirateRig } from './pirates.js';
import { C, carve, cell, se, usePal } from './piratePaint.js';

/**
 * The crew of Blacktide Cove, dressed on the pirate's rig (src/entities/pirates.js) so they move as pirates do.
 *
 * Blacktide Corsair   a living pirate in a black coat and a blood-red sash.
 * Drowned Deckhand    a skeleton in sea-rotted green, its brass gone to verdigris.
 * Blacktide Gunner    a pirate in powder grey with a mustard sash, a flintlock pistol in the left hand.
 * First Mate Ironjaw  half as tall again as a deckhand, in a sea-blue greatcoat: a riveted iron jaw, a spiked
 *                     steel pauldron on the sword shoulder and a cutlass to match his size.
 * The Pirate King     a head and a half taller, in a crimson greatcoat heavy with gold: a great black beard in two
 *                     braids, a tall plume in his hat, gold epaulettes, a tattered black cape lined in crimson,
 *                     and a brass blunderbuss in his left hand.
 */
function uniform(job, extra) {
  const trim = { king: 0xe0ad4c, corsair: 0xa33b30, gunner: 0xb58338, mate: 0x91adc8, drowned: 0x468a78 }[job];
  return {
    hat: job === 'drowned' ? undefined : () => headgear(job),
    bootTrim: trim,
    sword: () => boardingBlade(job),
    extras(parts, piece) {
      parts.body.add(piece('livery', () => livery(job)));
      if (job === 'drowned') parts.hat.add(piece('reef', reef));
      extra?.(parts, piece);
    },
  };
}

export const buildCorsair = () => buildPirateRig(false, { tag: 'c', pal: PAL_CORSAIR, ...uniform('corsair') });
export const buildDrownedPirate = () => buildPirateRig(true, { tag: 'd', pal: PAL_DROWNED, ...uniform('drowned') });
export const buildGunner = () => buildPirateRig(false, { tag: 'g', pal: PAL_GUNNER, ...uniform('gunner', gunnerExtras) });
export const buildFirstMate = () => buildPirateRig(false, { tag: 'm', pal: PAL_MATE, ...uniform('mate', mateExtras) });
export const buildPirateKing = () => buildPirateRig(false, { tag: 'k', pal: PAL_KING, ...uniform('king', kingExtras) });

const PLUME = [0x8e1620, 0xb2242a, 0xd23c30, 0xea5a34, 0xf68a48];
const BRASS = [0x8a6a24, 0xb08a34, 0xd0aa48, 0xecc864];
const WOODS = [0x3a2416, 0x4a2e1c, 0x5c3a24];
const BLACK = [0x121016, 0x18161c, 0x201c24, 0x282430];
const tone = (arr, x, y, z, s) => arr[Math.min(arr.length - 1, Math.floor(hash3(x >> 1, y >> 1, z >> 1, s) * arr.length))];

/** The beard: a moustache that droops past the mouth, a great black spade of hair, two braids tied off with gold. */
function paintBeard() {
  usePal(false);
  return carve([-7, 7, -13, 5, 0, 9], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    // Moustache.
    const droop = Math.max(0, ax - 1.8);
    if (dz >= 5.2 && dz < 7.4 && ax < 4.6 && yr >= 2.5 - droop * 1.1 && yr < 3.8 - droop * 0.5) return shade(C.hair(x, y, z), 1.3);
    // The spade: widest at the jaw, narrowing to the chest, standing proud of the chin.
    if (yr < 2.4 && yr >= -8) {
      const k = (2.4 - yr) / 10.4;
      const hw = 5.9 - 3.2 * k ** 1.5;
      const front = 7 - 1.6 * k;
      const back = 1.6 + 2.4 * k;
      if (ax < hw && dz >= back && dz < front && se(dx, dz - 2.6, hw + 0.2, front - 2.4, 2.4)) {
        // A streak of grey down each side of the chin.
        if (Math.abs(ax - 1.9) < 0.5 && yr > -5 && dz > front - 1.2) return 0x5a5660;
        return cell(dx, yr, dz, 1.4, 61) < 0.3 ? shade(C.hair(x, y, z), 1.5) : C.hair(x, y, z);
      }
    }
    // Two braids hang from the point, each bound with a gold bead.
    if (yr < -6 && yr >= -12.4 && Math.abs(ax - 1.7) < 1.05 && dz >= 3.6 && dz < 5.8) {
      if (yr < -9.6 && yr >= -11) return (x + z) % 3 === 0 ? C.goldDark(x, y, z) : C.gold(x, y, z);
      return Math.floor((yr + 20) * 1.1 + (dx > 0 ? 0.5 : 0)) % 2 ? C.hair(x, y, z) : shade(C.hair(x, y, z), 1.6);
    }
    return 0;
  });
}

/** The plume: an ostrich feather pinned at the left of the crown, standing tall and curling back over the brim. */
function paintPlume() {
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const s = i / 26;
    pts.push([-7.5 - 9 * s, 3 + 17 * Math.sin(s * Math.PI * 0.6), -1 - 17 * s ** 1.35, s]);
  }
  return carve([-21, 0, 1, 23, -21, 3], (dx, uy, dz, x, y, z) => {
    let best = 1e9;
    let at = 0;
    for (const [px, py, pz, s] of pts) {
      const d = Math.hypot(dx - px, (uy - py) * 1.15, dz - pz);
      if (d < best) {
        best = d;
        at = s;
      }
    }
    const r = 0.9 + 2.5 * Math.sin(Math.min(1, at * 1.15 + 0.08) * Math.PI) ** 0.7;
    if (best > r) return 0;
    // The quill, then barbs that thin and fray toward the edge.
    if (best < 0.55) return 0xf4e6c8;
    if (best > r - 1 && cell(dx, uy, dz, 0.8, 63) < 0.42) return 0;
    const c = PLUME[Math.min(PLUME.length - 1, Math.floor(at * PLUME.length + (best / r) * 1.2))];
    return hash3(x, y >> 1, z, 64) < 0.25 ? shade(c, 0.84) : c;
  });
}

/** A gold epaulette: a braided pad over the point of the shoulder with a fringe of bullion round its outer edge. */
function paintEpaulette(side) {
  usePal(false);
  return carve([-7, 7, -4, 4, -6.5, 6.5], (dx, uy, dz, x, y, z) => {
    const cx = dx - side * 1.2;
    const inPad = se(cx, dz, 5.6, 5.4, 2.6);
    if (uy >= 1 && uy < 3.2 && inPad) {
      if (uy >= 2.4 && se(cx, dz, 3.6, 3.4, 2.6)) return shade(C.gold(x, y, z), 1.12);
      if (!se(cx, dz, 4.7, 4.5, 2.6)) return (x + z) % 3 === 0 ? C.goldDark(x, y, z) : C.gold(x, y, z);
      return uy < 1.7 ? C.goldDark(x, y, z) : C.gold(x, y, z);
    }
    if (uy >= -3.4 && uy < 1 && inPad && !se(cx, dz, 4.5, 4.3, 2.6) && cx * side > -1.5 && (x + z) % 2 === 0) {
      return uy < -2.4 ? C.goldDark(x, y, z) : shade(C.gold(x, y, z), 0.96);
    }
    return 0;
  });
}

/** The cape: black wool lined in crimson, clasped with a gold chain, its hem long gone to ribbons. */
function paintCape() {
  usePal(false);
  const LEN = 54;
  return carve([-16, 16, -LEN - 1, 3, -6, 3], (dx, uy, dz, x, y, z) => {
    const k = -uy;
    const ax = Math.abs(dx);
    // The chain across the collarbones.
    if (k >= -1.6 && k < 0.2 && ax < 9.5 && dz >= 0.4 && dz < 1.8 && Math.abs(dz - 0.9 - (1 - (ax / 9.5) ** 2) * 0.3) < 0.7) return Math.floor(ax * 1.2) % 2 ? C.gold(x, y, z) : C.goldDark(x, y, z);
    if (k < -1.2 || k > LEN) return 0;
    const hw = 9.2 + k * 0.1;
    if (ax > hw) return 0;
    // It billows back as it falls and wraps forward round the shoulders.
    const zc = -1.6 - 3 * Math.sin((k / LEN) * Math.PI * 0.5) + (ax / hw) ** 2.2 * (2.6 - k * 0.03);
    const off = dz - zc;
    if (Math.abs(off) > 0.8) return 0;
    const lock = cell(dx + 30, 0, 0, 2.2, 66);
    if (k > LEN - 3 - lock * 9) return 0;
    if (cell(dx + 30, k, 0, 3.2, 67) < 0.07 && k > 14) return 0;
    if (off > 0) return k < 2 ? C.navyDark(x, y, z) : shade(C.navy(x, y, z), 0.8);
    if (ax > hw - 1.3 || k < 1.2) return (x + y) % 4 === 0 ? C.goldDark(x, y, z) : C.gold(x, y, z);
    // Anchored gold embroidery on the outer face.
    if (k > 9 && k < 33 && (ax < 1.2 || (k > 16 && k < 18 && ax < 6) ||
      Math.abs(Math.hypot(ax, k - 12) - 3) < 1 || (k > 23 && ax < 9 && Math.abs(k - 31 + ax * ax * .09) < 1.3))) return 0xe9ad40;
    // Black outside, with the odd salt-faded thread.
    return cell(dx + 30, k, 0, 2.4, 68) < 0.14 ? shade(tone(BLACK, x, y, z, 69), 1.5) : tone(BLACK, x, y, z, 69);
  });
}

/** A brass blunderbuss pistol: the barrel runs up +y (forward once it is laid in the fist), the butt curls under. */
function paintBlunderbuss() {
  usePal(false);
  return carve([-4, 4, -7, 25, -6, 5], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    // The butt, curving down out of the fist to a brass cap.
    if (uy >= -6.5 && uy < 3) {
      const zc = uy < 0 ? (-uy) ** 1.3 * 0.42 : 0;
      if (ax < 1.25 && Math.abs(uz - zc) < 1.55) {
        if (uy < -5.3) return tone(BRASS, x, y, z, 71);
        return tone(WOODS, x, y, z, 72);
      }
    }
    // The stock under the lock, the lock plate and the cocked hammer.
    if (uy >= 3 && uy < 10.5 && ax < 1.45 && uz >= -2.9 && uz < 1.3 - (uy - 3) * 0.12) return tone(WOODS, x, y, z, 73);
    if (uy >= 4 && uy < 8.4 && ux >= 1.45 && ux < 2.2 && uz >= -2.6 && uz < 0.2) return tone(BRASS, x, y, z, 74);
    if (uy >= 4.2 && uy < 6.2 && ax < 0.8 && uz >= -4.8 && uz < -2.9) return 0x8c8e98;
    if (uy >= 1.2 && uy < 2.2 && ax < 0.6 && uz >= 1.3 && uz < 3.2) return tone(BRASS, x, y, z, 75);
    // The barrel, belling out to the muzzle.
    if (uy >= 8.5 && uy < 24) {
      const R = 1.5 + (uy > 16.5 ? (uy - 16.5) ** 1.5 * 0.13 : 0);
      const r = Math.hypot(ux, uz + 1.5);
      if (r <= R) {
        if (uy > 21.5 && r < R - 0.8) return 0x0a0808;
        if (uy >= 23 || Math.abs(uy - 10) < 0.7 || Math.abs(uy - 15.5) < 0.6) return shade(tone(BRASS, x, y, z, 76), 1.12);
        return uz + 1.5 < -R * 0.4 ? shade(tone(BRASS, x, y, z, 77), 1.08) : shade(tone(BRASS, x, y, z, 77), 0.86 + 0.14 * smoothstep(-1, 1, ux));
      }
    }
    return 0;
  });
}

function kingExtras(parts, piece) {
  const hang = (parent, key, make, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x * S, y * S, z * S);
    g.add(piece(key, make));
    parent.add(g);
    return g;
  };
  parts.beard = hang(parts.head, 'beard', paintBeard);
  // A grander hat, and the plume in it.
  parts.hat.scale.setScalar(1.08);
  parts.plume = hang(parts.hat, 'plume', paintPlume);
  parts.epauletteL = hang(parts.armL, 'epaulette-1', () => paintEpaulette(-1), 0, 1.4, 0);
  parts.epauletteR = hang(parts.armR, 'epaulette1', () => paintEpaulette(1), 0, 1.4, 0);
  parts.cape = hang(parts.body, 'cape', paintCape, 0, 25.5, -5.6);
  parts.gun = hang(parts.handL, 'blunderbuss', paintBlunderbuss);
  parts.gun.rotation.x = Math.PI / 2;
  // His cutlass is a size larger than a deckhand's.
  parts.sword.scale.setScalar(1.22);
}

const STEEL = [0x5a6068, 0x6c727c, 0x80868f, 0x969ca6];

/** A flintlock pistol: a long steel barrel on a dark stock, brass at the butt and the lock. Laid like the King's gun. */
function paintPistol() {
  usePal(false);
  return carve([-3, 3, -6, 19, -5, 4], (ux, uy, uz, x, y, z) => {
    const ax = Math.abs(ux);
    // The butt, curving down out of the fist to a brass cap.
    if (uy >= -5.5 && uy < 3) {
      const zc = uy < 0 ? (-uy) ** 1.3 * 0.4 : 0;
      if (ax < 1.05 && Math.abs(uz - zc) < 1.3) return uy < -4.4 ? tone(BRASS, x, y, z, 81) : tone(WOODS, x, y, z, 82);
    }
    // The stock under the barrel, the lock and the hammer.
    if (uy >= 3 && uy < 12 && ax < 1.1 && uz >= -2.3 && uz < 0.9 - (uy - 3) * 0.1) return tone(WOODS, x, y, z, 83);
    if (uy >= 3.6 && uy < 7 && ux >= 1.1 && ux < 1.8 && uz >= -2.2 && uz < 0) return tone(BRASS, x, y, z, 84);
    if (uy >= 3.8 && uy < 5.4 && ax < 0.7 && uz >= -3.9 && uz < -2.3) return 0x8c8e98;
    // The barrel.
    if (uy >= 6 && uy < 18) {
      const r = Math.hypot(ux, uz + 1.5);
      if (r <= 1.15) {
        if (uy > 16.4 && r < 0.55) return 0x0a0808;
        return uy >= 17 || Math.abs(uy - 11.5) < 0.6 ? tone(BRASS, x, y, z, 85) : shade(tone(STEEL, x, y, z, 86), 0.82 + 0.18 * smoothstep(-1, 1, ux));
      }
    }
    return 0;
  });
}

function hangOn(parent, piece, key, make, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x * S, y * S, z * S);
  g.add(piece(key, make));
  parent.add(g);
  return g;
}

function gunnerExtras(parts, piece) {
  // The barrel runs on down the line of the arm, so it points where the arm does: at the floor while the gunner
  // walks, and at the hunter once the arm comes up.
  parts.gun = hangOn(parts.handL, piece, 'pistol', paintPistol, 0, -1, 0.5);
  parts.gun.rotation.x = Math.PI;
}

/** The iron jaw: a riveted plate strapped over the chin and both cheeks, with a row of filed teeth cut into it. */
function paintIronJaw() {
  usePal(false);
  return carve([-7, 7, -6, 4, 0, 9], (dx, yr, dz, x, y, z) => {
    const ax = Math.abs(dx);
    if (yr < -4.6 || yr >= 2.6) return 0;
    const k = (2.6 - yr) / 7.2;
    const hw = 5.7 - 1.6 * k ** 1.4;
    const front = 6.9 - 0.9 * k;
    if (ax > hw || dz < 1.2 || dz >= front || !se(dx, dz - 2.4, hw + 0.2, front - 2.2, 2.6)) return 0;
    const shell = !se(dx, dz - 2.4, hw - 0.9, front - 3.2, 2.6) || yr < -3.6;
    if (!shell) return 0;
    // Filed teeth along the top edge at the front, rivets down each cheek, a strap up to the ear.
    if (yr >= 1.5 && dz > front - 1.6 && ax < 3.4) return Math.floor(dx + 20) % 2 ? 0x0c0c10 : shade(tone(STEEL, x, y, z, 91), 1.25);
    if (Math.abs(ax - hw + 0.5) < 0.6 && Math.floor(yr + 20) % 3 === 0) return shade(tone(STEEL, x, y, z, 92), 1.35);
    return shade(tone(STEEL, x, y, z, 93), dz > front - 1.2 ? 1.08 : 0.9);
  });
}

/** A steel pauldron: three lapped plates over the shoulder and a short spike standing from the top one. */
function paintPauldron(side) {
  usePal(false);
  return carve([-8, 8, -4, 9, -7, 7], (dx, uy, dz, x, y, z) => {
    const cx = dx - side * 1.4;
    for (let k = 0; k < 3; k++) {
      const top = 3.4 - k * 2.2;
      const rx = 5.2 + k * 0.9;
      if (uy >= top - 2.4 && uy < top && se(cx - side * k * 0.8, dz, rx, 5.6 + k * 0.5, 2.4) && !se(cx - side * k * 0.8, dz, rx - 1.1, 4.4 + k * 0.5, 2.4)) {
        return uy >= top - 0.8 ? shade(tone(STEEL, x, y, z, 95), 1.22) : tone(STEEL, x, y, z, 96);
      }
    }
    if (uy >= 1 && uy < 3.4 && se(cx, dz, 4.4, 4.6, 2.4)) return shade(tone(STEEL, x, y, z, 97), 1.1);
    // The spike.
    if (uy >= 3.4 && uy < 8.4) {
      const r = 1.5 * (1 - (uy - 3.4) / 5);
      if (Math.hypot(cx - side * 1.2, dz) <= r) return shade(tone(STEEL, x, y, z, 98), 1.3);
    }
    return 0;
  });
}

function mateExtras(parts, piece) {
  parts.ironJaw = hangOn(parts.head, piece, 'ironjaw', paintIronJaw);
  parts.pauldron = hangOn(parts.armR, piece, 'pauldron', () => paintPauldron(1), 0, 1.4, 0);
  parts.armL.add(piece('offPlate', () => paintPauldron(-1)));
  parts.sword.scale.setScalar(1.3);
}
