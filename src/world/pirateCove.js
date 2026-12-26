import { dressCove } from './blacktideDressing.js';
import { addWoodFire } from './woodFire.js';
import { SURFACE_GLSL } from './waterDetail.js';
import * as THREE from 'three';
import { ClockBits, seedHash, spotSeed } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { rockParts, sculptRock } from './rockSculpt.js';
import { markGateDressing } from './gateClearing.js';
import { bundle, buildTent } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { buildGibbet, buildHammock, buildMessTable, buildPowderKegs, buildWardFrame } from './coveProps.js';
import { PIRATE_COVE as V, planPirateCove, pirateCoveFloorAt, coveGrottoShape, coveRampY, coveCrew, coveGuardId, coveWardDepth, coveWardSide, coveWardStep } from '../data/pirateCove.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr, n) => (arr && arr.length ? arr[n % arr.length] : null);

/* --------------------------------- the wreck --------------------------------- */

/** The wreck is modelled four voxels to the metre, in the cove's own cells: x 34..56, z 8..48, from y 1.25 up. */
const VS = 0.25;
const SHIP = { x0: 34, z0: 8, y0: 1.25, sx: 88, sy: 46, sz: 160 };
const CX = (V.deck.x0 + V.deck.x1) / 2;
const DECK_Y = V.deck.y;
/** The sterncastle's deck, over the Pirate King's cabin. */
const CASTLE_Y = DECK_Y + 3.25;
const Z_STERN = V.castle.z0;
const Z_CASTLE = V.castle.z1;
const Z_BREAK = V.deck.z1;
/** Where the mizzen stands on the sterncastle (local cells). */
const MIZZEN = { x: CX, z: 15.5 };

const HULL = [0x2a2026, 0x33262a, 0x3a2c2c];
const WALE = 0x17131a;
const GOLD = 0xd8a830;
const GOLD_LO = 0xa87a20;
const RED = 0x9a1e28;
const RED_LO = 0x741620;
const DECKC = [0x8a6a44, 0x96744c, 0x7e603c];
const BULK = [0x5a3a26, 0x64422c, 0x503222];
const DOOR = 0x3e2416;
const PANE = 0xffc860;
const LAMP = 0xffb040;
const IRON = 0x2c2e34;
const ROPE = 0x7a6846;
const SAIL = [0x1a1a20, 0x26262e, 0x30303a];
const BONE = 0xd8d2c0;
const WEED = 0x2e4a34;
const BARNACLE = 0x8a8a78;
const FRESH = 0xb89868;
const GLOW = 0x1000000;

/** Half the hull's beam at local z and height y: full at the wale, narrower at the keel and the transom. */
function hullHalf(lz, y) {
  const t = clamp((Z_CASTLE - lz) / (Z_CASTLE - Z_STERN), 0, 1);
  const plan = 10 - 1.2 * t * t;
  const f = y < 4 ? 1 - 0.14 * ((4 - y) / 2.75) ** 2 : y > DECK_Y + 1.1 ? 1 - 0.025 * (y - DECK_Y - 1.1) : 1;
  return plan * f;
}

/** How high the ship's side stands at local z: the castle's rail, sweeping down to the main deck's bulwark. */
function sideTop(lz) {
  if (lz < Z_CASTLE) return CASTLE_Y + 0.85;
  if (lz < Z_CASTLE + 3) return CASTLE_Y + 0.85 - ((lz - Z_CASTLE) / 3) * (CASTLE_Y - DECK_Y - 0.25);
  return DECK_Y + 1.1;
}

const GUNPORTS = [25.5, 29.5, 33.5, 37.5, 41.5];
const RAIL_LAMPS = [28, 36, 44];
const CASTLE_PORTS = [12.5, 15.5, 18.5];

function deckPlank(vx, vz, lx, lz, seed) {
  // A weathered eight-point compass inlaid flush with the fighting deck.
  if (seed === 24) {
    const dx = lx - CX, dz = lz - (V.nest.z - OZ);
    const r = Math.hypot(dx, dz);
    const a = Math.atan2(dx, -dz);
    const ray = Math.round(a * 4 / Math.PI);
    const gap = a - ray * Math.PI / 4;
    const reach = ray % 2 ? 3.65 : 5.1;
    let inlay;
    if (r < .85) inlay = r < .48 ? 0x21687a : GOLD;
    else if (r < reach && Math.abs(Math.sin(gap))*r < 1.22*(1-r/reach)) inlay = gap < 0 ? GOLD : 0x933825;
    else if (Math.abs(r - 5.45) < .16 || Math.abs(r - 4.9) < .13) inlay = GOLD_LO;
    else if (r < 5.5) inlay = r > 4.9 && Math.cos(32*a) > .48 ? GOLD : 0x342632;
    else if (Math.abs(dx) < 2.55) inlay = Math.abs(dx) > 2.22 ? GOLD_LO : Math.abs(dx) > 1.8 ? 0x551627 : RED_LO;
    if (inlay) return J(vx % 2 ? inlay : shade(inlay,.87), vx, 0, vz, seed, .065);
  }
  const px = vx >> 1;
  const run = Math.floor((vz + px * 11) / 28);
  let c = J(DECKC[Math.floor(hash3(px, run, 0, seed) * 3)], vx, 0, vz, seed, 0.05);
  if ((vz + px * 11) % 28 === 0) c = shade(c, 0.68);
  else if (vx % 2 === 0 && hash3(vx, vz >> 2, 1, seed) > 0.45) c = shade(c, 0.84);
  if (vnoise(lx * 0.45, lz * 0.45, seed + 3) > 0.7) c = shade(c, 0.8);
  return c;
}

function hullPlank(vy, vz, side, y) {
  let c = J(HULL[Math.floor(hash3(vz >> 4, vy, side, 11) * 3)], vz, vy, side, 12, 0.05);
  if ((vz + vy * 7) % 24 === 0) c = shade(c, 0.7);
  if (y < 2.9) {
    const h = hash3(vz, vy, side, 13);
    if (h < 0.3 + (2.9 - y) * 0.25) c = J(h < 0.12 ? shade(WEED, 0.7) : WEED, vz, vy, side, 14, 0.08);
    else if (h > 0.9) c = BARNACLE;
    else c = shade(c, 0.8);
  }
  return c;
}

/** One voxel of the wreck: 0 for air, else its colour (with GLOW set for a lit pane or lantern). */
function shipVoxel(vx, vy, vz) {
  const lx = SHIP.x0 + (vx + 0.5) * VS;
  const lz = SHIP.z0 + (vz + 0.5) * VS;
  const y = SHIP.y0 + (vy + 0.5) * VS;
  const sx = lx - CX;
  const d = Math.abs(sx);
  const side = sx < 0 ? 0 : 1;
  if (lz < Z_STERN) return 0;
  const half = hullHalf(lz, y);
  const top = sideTop(lz);

  // The three stern lanterns on the taffrail.
  if (lz < Z_STERN + 0.75 && y > CASTLE_Y + 0.85) {
    for (const c of [-6, 0, 6]) {
      const dd = Math.abs(sx - c);
      const base = CASTLE_Y + 0.85 + (c === 0 ? 0.9 : 0.3);
      if (dd < 0.13 && y < base) return IRON;
      if (dd < 0.38 && y >= base && y < base + 0.75) return LAMP | GLOW;
      if (dd < 0.38 && y >= base + 0.75 && y < base + 1) return GOLD_LO;
    }
    // The carved taffrail: a gold arch across the stern.
    if (lz < Z_STERN + 0.5 && d < half && y < CASTLE_Y + 0.85 + 0.9 * Math.cos((d / half) * Math.PI * 0.5)) return (vx + vy) % 3 === 0 ? GOLD_LO : GOLD;
    return 0;
  }

  // Lanterns on iron posts along the cap rail of the main deck.
  if (lz >= Z_CASTLE + 3 && d > half - 0.5 && d <= half && y > top - 0.1) {
    for (const c of RAIL_LAMPS) {
      if (Math.abs(lz - c) >= 0.25) continue;
      if (y < top + 0.8) return IRON;
      if (y < top + 1.3) return LAMP | GLOW;
      if (y < top + 1.55) return GOLD_LO;
    }
    return 0;
  }

  // The transom: the great cabin's gallery windows, banded in gold, over a red name board.
  if (lz < Z_STERN + 0.5) {
    if (d > half || y < 2 || y > top) return 0;
    if (y >= 5.75 && y < 7.25 && d < 7.6) {
      const u = (((sx + 7.6) % 1.52) + 1.52) % 1.52;
      if (u > 0.26 && u < 1.26 && !(y >= 6.4 && y < 6.6)) return PANE | GLOW;
      return GOLD_LO;
    }
    if ((y >= 5.25 && y < 5.5) || (y >= 7.5 && y < 7.75) || y > top - 0.3) return GOLD;
    if (y >= 4.25 && y < 5 && d < 5) return (vx + vy) % 5 === 0 ? GOLD : RED;
    return hullPlank(vy, vx, 2, y);
  }

  // Muzzles in the gunports.
  if (d > half && d <= half + 0.5) {
    if (lz >= Z_CASTLE + 3 && y >= 3.3 && y < 3.8) for (const c of GUNPORTS) if (Math.abs(lz - c) < 0.25) return IRON;
    return 0;
  }
  if (d > half) return 0;

  // The side: black strakes, two wales, a red bulwark over a gold line, gunports along the waist, and it ends in
  // splinters where her back broke.
  const jag = Math.min(Z_BREAK + 1.2, Z_BREAK + 0.4 + hash3(vy >> 1, side, 0, 7) * 0.8 + clamp((DECK_Y - y) * 0.12, 0, 0.4));
  if (d > half - 0.5 || (y > top - 0.25 && d > half - 0.75)) {
    if (y > top || lz >= jag) return 0;
    if (y > top - 0.25) return lz < Z_CASTLE + 3 ? GOLD : J(0x3a2a1e, vz, vy, side, 15, 0.06);
    if (lz >= Z_CASTLE + 3 && y >= 3.25 && y < 4) for (const c of GUNPORTS) if (Math.abs(lz - c) < 0.4) return 0x0b0a0d;
    if (lz < Z_CASTLE && y >= 6.75 && y < 7.5) for (const c of CASTLE_PORTS) if (Math.abs(lz - c) < 0.5) return Math.abs(lz - c) < 0.38 && y < 7.3 ? PANE | GLOW : GOLD_LO;
    if (y >= 5 && y < 5.25) return GOLD;
    if (y >= 5.25 && y < DECK_Y + 1.1) return J((vz >> 2) % 5 === 0 ? RED_LO : RED, vz, vy, side, 16, 0.05);
    if (lz < Z_CASTLE + 3 && y >= CASTLE_Y && y < CASTLE_Y + 0.25) return GOLD_LO;
    if ((y >= 4 && y < 4.25) || (y >= 2.75 && y < 3)) return WALE;
    if (lz >= jag - 0.26 && hash3(vy, side, vz, 17) > 0.4) return FRESH;
    return hullPlank(vy, vz, side, y);
  }

  // The helm, at the break of the sterncastle.
  if (lz >= 19.5 && lz < 19.75 && y > CASTLE_Y) {
    const r = Math.hypot(sx, y - (CASTLE_Y + 0.95));
    if (r >= 0.55 && r < 0.8) return 0x6a4628;
    if (r < 0.2) return GOLD;
    if (r < 1) {
      const a = (Math.atan2(y - (CASTLE_Y + 0.95), sx) / (Math.PI / 4) + 8.5) % 1;
      if (Math.abs(a - 0.5) < 0.09 + 0.05 / Math.max(0.2, r)) return 0x5a3a22;
    }
    return 0;
  }
  if (lz >= 19.75 && lz < 20 && d < 0.2 && y >= CASTLE_Y && y < CASTLE_Y + 0.95) return 0x4a3020;

  // The sterncastle's front: the cabin doors, lit windows either side, and the balustrade above.
  if (lz >= Z_CASTLE - 0.5 && lz < Z_CASTLE) {
    const front = lz >= Z_CASTLE - 0.25;
    if (y >= CASTLE_Y) {
      if (y >= CASTLE_Y + 0.85 || !front) return 0;
      if (y >= CASTLE_Y + 0.6) return GOLD;
      return vx % 4 === 1 ? J(0x4a3020, vx, vy, 0, 18, 0.06) : 0;
    }
    if (y >= CASTLE_Y - 0.25) return (vx >> 1) % 3 === 0 ? GOLD_LO : GOLD;
    if (y < DECK_Y) return 0;
    if (d < 1.75 && y < 7.75) {
      if (d >= 1.5 || y >= 7.5) return GOLD;
      if (d < 0.13) return 0x1c100a;
      if ((y >= 5.5 && y < 5.75) || (y >= 6.75 && y < 7)) return GOLD_LO;
      if (d >= 0.25 && d < 0.5 && y >= 6 && y < 6.25) return GOLD;
      return J(DOOR, vx >> 1, vy, 0, 19, 0.06);
    }
    if (y >= 6 && y < 7.25 && ((d >= 3 && d < 5.5) || (d >= 6.5 && d < 8.5))) {
      const edge = d < 3.25 || (d >= 5.25 && d < 5.5) || (d >= 6.5 && d < 6.75) || d >= 8.25 || y < 6.25 || y >= 7;
      if (edge) return GOLD_LO;
      if (vx % 3 === 0 || (y >= 6.5 && y < 6.75)) return 0x2a1c12;
      return front ? PANE | GLOW : 0x2a1c12;
    }
    let c = J(BULK[Math.floor(hash3(Math.floor(vx / 3), 0, 0, 20) * 3)], vx, vy, 0, 21, 0.05);
    if (vx % 3 === 0) c = shade(c, 0.78);
    return c;
  }
  // A lantern on a bracket either side of the doors.
  if (lz >= Z_CASTLE && lz < Z_CASTLE + 0.25 && d >= 2.1 && d < 2.6 && y >= 6.6 && y < 7.4) return y >= 7.15 ? GOLD_LO : LAMP | GLOW;

  // The decks.
  if (y >= CASTLE_Y - 0.25 && y < CASTLE_Y && lz < Z_CASTLE) return deckPlank(vx, vz, lx, lz, 22);
  if (y >= DECK_Y - 0.25 && y < DECK_Y && lz >= Z_CASTLE - 0.5) {
    const end = d < 4.25 ? Z_BREAK + 0.25 : Z_BREAK + 0.2 + hash3(vx >> 1, 0, 0, 23) * 0.9;
    if (lz < end) return lz > end - 0.26 && d >= 4.25 ? FRESH : deckPlank(vx, vz, lx, lz, 24);
    return 0;
  }

  // Where she broke: a wall of dark timber and rib ends under the deck, and splintered stumps of planking above
  // it either side of the ramp.
  if (lz >= Z_BREAK + 0.25 && lz < Z_BREAK + 0.5 && y < DECK_Y - 0.25) {
    if (y >= DECK_Y - 0.5) return 0x3a2a1e;
    return vx % 8 < 2 ? J(0x4a3626, vx, vy, 0, 25, 0.06) : J(0x1a1416, vx, vy, 0, 26, 0.04);
  }
  if (lz >= Z_BREAK && lz < Z_BREAK + 0.75 && d >= 4.25 && y >= DECK_Y) {
    const h = hash3(vx >> 1, vz >> 1, 0, 31);
    if (h < 0.3) return 0;
    const hgt = 0.3 + h * 1.2;
    if (y >= DECK_Y + hgt) return 0;
    return y >= DECK_Y + hgt - 0.26 ? FRESH : J(hash3(vx >> 1, 1, 0, 32) > 0.5 ? RED_LO : 0x3a2a1e, vx, vy, vz, 33, 0.06);
  }
  return 0;
}

/** The stern half of the Sovereign Tide: hull, bulwarks, main deck, sterncastle, helm and lanterns. */
export function buildSovereignTide() {
  const M = new VoxelModel(SHIP.sx, SHIP.sy, SHIP.sz);
  for (let vz = 0; vz < SHIP.sz; vz++)
    for (let vy = 0; vy < SHIP.sy; vy++)
      for (let vx = 0; vx < SHIP.sx; vx++) {
        const c = shipVoxel(vx, vy, vz);
        if (c) M.set(vx, vy, vz, c & 0xffffff, (c & GLOW) !== 0);
      }
  return bundle([[M, VS, 0, 0, 0]]);
}

/** The mizzen: mast, crow's nest, a furled topsail, a tattered black course with a skull on it, and a red pennant. */
export function buildMizzen() {
  const M = new VoxelModel(56, 62, 16);
  const cx = 28;
  const cz = 6;
  const wood = (x, y, z) => J(y % 9 === 0 ? 0x3a2a1c : 0x5a4430, x, y, z, 40, 0.06);
  for (let y = 0; y < 58; y++) {
    const r = y < 36 ? 1.7 : 1.25;
    for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, z) <= r) M.set(cx + x, y, cz + z, wood(x, y, z));
  }
  // The yards.
  for (let x = 4; x < 52; x++) for (const [dy, dz] of [[0, 1], [1, 1], [0, 2], [1, 2]]) M.set(x, 34 + dy, cz + dz, wood(x, 34 + dy, dz));
  for (let x = 14; x < 42; x++) for (const dy of [0, 1]) M.set(x, 50 + dy, cz + 2, wood(x, 50 + dy, 2));
  // The topsail, furled on its yard.
  for (let x = 15; x < 41; x++) for (const [dy, dz] of [[-1, 2], [-1, 3], [-2, 2], [0, 3]]) if (x % 6 !== 0) M.set(x, 50 + dy, cz + dz, J(SAIL[1], x, dy, dz, 41, 0.08));
  // The crow's nest.
  for (let a = 0; a < 40; a++) {
    const ang = (a / 40) * Math.PI * 2;
    for (let y = 42; y < 46; y++) M.set(cx + Math.cos(ang) * 3.6, y, cz + Math.sin(ang) * 3.6, y === 45 ? 0x3a2a1c : wood(a, y, 0));
  }
  for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, z) < 3.8) M.set(cx + x, 41, cz + z, wood(x, 41, z));
  // The course: holed, its foot in rags, bellied toward the deck. A skull and crossed bones in the middle of it.
  const skull = ['..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXXX', 'XX..XX..XX', 'XX..XX..XX', 'XXXXXXXXXX', '.XXX..XXX.', '..XXXXXX..', '..X.XX.X..', '..XXXXXX..'];
  for (let x = 6; x < 50; x++) {
    const u = (x - cx) / 22;
    const foot = 7 + Math.floor(hash3(x >> 1, 0, 0, 42) * 9) + (hash3(x >> 2, 1, 0, 43) > 0.7 ? 6 : 0);
    for (let y = Math.abs(x - cx) < 10 ? Math.min(foot, 10) : foot; y < 34; y++) {
      const v = (y - 8) / 26;
      if (Math.abs(x - cx) > 10 && vnoise(x * 0.16, y * 0.16, 44) > 0.74 && y < 30) continue;
      const z = cz + 3 + Math.round(3.2 * Math.sin(Math.PI * clamp(v, 0, 1)) * (1 - u * u));
      let c = J(SAIL[Math.floor(hash3(x >> 2, y >> 2, 0, 45) * 3)], x, y, 0, 46, 0.05);
      if (y % 7 === 0) c = shade(c, 0.8);
      if (Math.abs(u) > .81) c = Math.abs(u) > .94 ? GOLD_LO : RED;
      if (y >= 28 && y < 32 && Math.abs(x-cx) <= 5 && (y < 30 || Math.abs(x-cx) % 5 < 2)) c = GOLD;
      const sxk = x - (cx - 5);
      const syk = 26 - y;
      if (sxk >= 0 && sxk < 10 && syk >= 0 && syk < 10 && skull[syk][sxk] === 'X') c = BONE;
      const bx = Math.abs(x - cx);
      if (y >= 11 && y < 16 && (Math.abs(bx - (y - 11) * 1.6 - 1) < 1.1 || Math.abs(bx - (15 - y) * 1.6 - 1) < 1.1)) c = BONE;
      M.set(x, y, z, c);
    }
  }
  // Shrouds down to the rails, and the pennant.
  for (const s of [-1, 1]) {
    M.line(cx + s * 2, 41, cz, cx + s * 26, 0, cz - 4, ROPE, 1);
    M.line(cx + s * 2, 41, cz, cx + s * 22, 0, cz - 6, ROPE, 1);
  }
  for (let k = 0; k < 14; k++) for (let dy = 0; dy < Math.max(1, 4 - (k >> 2)); dy++) M.set(cx + 2 + k, 57 - dy - (k >> 3), cz + ((k >> 2) & 1), k % 5 === 4 ? RED_LO : RED);
  return bundle([[M, VS, cx, 0, cz]]);
}

/** The sprung planks of her waist: a deck's width of planking, laid flat here and tilted into a ramp when placed. */
function buildRampSheet() {
  const WD = 34;
  const LN = 46;
  const M = new VoxelModel(WD, 7, LN);
  for (let z = 0; z < LN; z++)
    for (let x = 0; x < WD; x++) {
      // The planks end raggedly at the foot.
      if (z > LN - 5 + hash3(x >> 1, 0, 0, 50) * 4) continue;
      let c = deckPlank(x, z, x * VS, z * VS, 51);
      if (z % 4 === 0) c = shade(c, 0.76);
      M.set(x, 1, z, c);
      if (x < 2 || x >= WD - 2 || Math.abs(x - WD / 2) < 1) M.set(x, 0, z, J(0x3a2a1e, x, 0, z, 52, 0.06));
    }
  // A rope rail on posts down the high part of each side.
  for (const x of [0, WD - 1]) {
    for (let z = 1; z < 28; z += 6) for (let y = 2; y < 6; y++) M.set(x, y, z, J(0x4a3020, x, y, z, 53, 0.06));
    for (let z = 1; z < 26; z++) M.set(x, 5 - (Math.abs((z - 1) % 6 - 3) < 2 ? 1 : 0), z, ROPE);
  }
  return bundle([[M, VS, WD / 2, 2, 0]]);
}

/** The heap of broken timber the ramp lies on, a hand under the planks all the way down. */
function buildRampWedge() {
  const x0 = V.ramp.x0 - 1;
  const SX = (V.ramp.x1 + 1 - x0) * 4;
  const SZ = (V.ramp.z1 - V.ramp.z0) * 4 + 2;
  const M = new VoxelModel(SX, 18, SZ);
  for (let vz = 0; vz < SZ; vz++) {
    const lz = V.ramp.z0 + (vz + 0.5) * VS;
    const topY = coveRampY(lz) - 0.3;
    const high = coveRampY(lz) > V.shallows + 1.1;
    for (let vx = 0; vx < SX; vx++) {
      const lx = x0 + (vx + 0.5) * VS;
      // Wide where the rail cells either side are closed, narrower once the ramp is low enough to step off.
      const inset = high ? 0.1 + hash3(vz >> 1, vx < SX / 2 ? 0 : 1, 0, 54) * 0.3 : 0.8;
      if (lx < x0 + inset || lx > V.ramp.x1 + 1 - inset) continue;
      for (let vy = 0; vy < 18; vy++) {
        const y = SHIP.y0 + (vy + 0.5) * VS;
        if (y > topY) break;
        const shell = vx < 4 || vx >= SX - 4 || y > topY - 0.3 || vz >= SZ - 2;
        if (!shell) continue;
        const layer = (vy + (vz >> 3)) % 4;
        let c = layer === 0 ? J(0x1a1416, vx, vy, vz, 55, 0.05) : J(layer === 1 ? HULL[2] : layer === 2 ? DECKC[2] : 0x4a3626, vx, vy >> 1, vz >> 2, 56, 0.07);
        if (hash3(vx >> 2, vy, vz >> 2, 57) > 0.86) c = FRESH;
        M.set(vx, vy, vz, c);
      }
    }
  }
  return bundle([[M, VS, 0, 0, 0]]);
}

/** Her bow, torn off and thrown on its side in the shallows: the stem, a stump of bowsprit, a few strakes of side. */
export function buildBrokenBow() {
  const SX = 40;
  const SY = 34;
  const SZ = 56;
  const M = new VoxelModel(SX, SY, SZ);
  const cx = SX / 2;
  for (let vz = 0; vz < 40; vz++) {
    const u = vz / 40;
    const half = 4.2 * (1 - u ** 1.8);
    const keel = 2.5 * u * u;
    for (let vy = 0; vy < 22; vy++) {
      const y = (vy + 0.5) * VS;
      if (y < keel) continue;
      const wy = half * (0.45 + 0.55 * Math.sqrt(clamp((y - keel) / 3, 0, 1)));
      const side0 = hash3(vy >> 1, 0, 0, 60) * 7;
      const side1 = hash3(vy >> 1, 1, 0, 60) * 7;
      for (let vx = 0; vx < SX; vx++) {
        const d = Math.abs((vx + 0.5 - cx) * VS);
        const side = vx < cx ? 0 : 1;
        if (vz < (side ? side1 : side0)) continue;
        const deck = vy === 19 && d <= wy - 0.4;
        if (!deck && (d > wy || d <= wy - 0.5)) continue;
        let c;
        if (deck) c = deckPlank(vx, vz, vx * VS, vz * VS, 61);
        else if (vy >= 20) c = J(RED, vz, vy, side, 62, 0.05);
        else if (vy === 19) c = GOLD;
        else if (vy === 15 || vy === 9) c = WALE;
        else c = hullPlank(vy, vz, side + 4, 3 + vy * 0.1);
        M.set(vx, vy, vz, c);
      }
    }
  }
  // The stem post and what is left of the bowsprit, with a gilded figurehead under it.
  for (let vy = 0; vy < 26; vy++) for (const dx of [-1, 0]) M.set(cx + dx, vy, 39 - Math.round((1 - vy / 26) ** 2 * 6), J(0x3a2a1e, dx, vy, 0, 63, 0.06));
  M.line(cx, 23, 38, cx, 31, 54, 0x5a4430, 2);
  for (let k = 0; k < 6; k++) for (const dx of [-1, 0]) M.set(cx + dx, 20 - k, 41 + (k < 3 ? k : 5 - k), k === 0 ? GOLD : GOLD_LO);
  return bundle([[M, VS, cx, 2, 20]]);
}

/** The mainmast's top where it came down: a length of mast, its crow's nest stove in, a heap of black sailcloth. */
export function buildFallenMast() {
  const M = new VoxelModel(34, 14, 22);
  for (let x = 1; x < 33; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y < 4; y++) if (Math.hypot(z, y - 1.5) < 2.2) M.set(x, y, 8 + z, J(x % 9 === 0 ? 0x3a2a1c : 0x5a4430, x, y, z, 70, 0.06));
  for (let a = 0; a < 36; a++) {
    const ang = (a / 36) * Math.PI * 2;
    if (a > 22 && a < 29) continue;
    for (let x = 22; x < 26; x++) M.set(x, 1.5 + Math.sin(ang) * 4.5, 8 + Math.cos(ang) * 4.5, J(0x4a3626, a, x, 0, 71, 0.06));
  }
  // The sail, heaped where it fell.
  for (let x = 3; x < 22; x++)
    for (let z = 9; z < 21; z++) {
      const h = 1 + Math.floor(vnoise(x * 0.3, z * 0.3, 72) * 6 * (1 - Math.abs(z - 15) / 7) * (1 - Math.abs(x - 12) / 11));
      for (let y = 0; y < h; y++) M.set(x, y, z, y === h - 1 ? J(SAIL[Math.floor(hash3(x >> 1, z >> 1, 0, 73) * 3)], x, y, z, 74, 0.06) : SAIL[0]);
    }
  M.line(26, 2, 8, 33, 0, 16, ROPE, 1);
  M.line(4, 3, 8, 0, 0, 2, ROPE, 1);
  return bundle([[M, VS, 17, 0, 11]]);
}

/** A heap of the Pirate King's gold: coins, a few gems and a crown, some of it catching the light. */
export function buildGoldHeap(seed) {
  const S = 28;
  const M = new VoxelModel(S, 12, S);
  const c0 = S / 2;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c0, z + 0.5 - c0) / (S / 2);
      const h = Math.floor((1 - d ** 1.6) * 8 + vnoise(x * 0.5, z * 0.5, seed) * 2.5 - 0.6);
      for (let y = 0; y < h; y++) {
        const top = y === h - 1;
        const r = hash3(x, y, z, seed + 1);
        if (!top) M.set(x, y, z, GOLD_LO);
        else if (r > 0.965) M.set(x, y, z, [0xff4a5a, 0x4ad8ff, 0x6aff8a][(x + z) % 3], true);
        else if (r > 0.86) M.set(x, y, z, 0xffe27a, true);
        else M.set(x, y, z, J(r < 0.3 ? GOLD_LO : GOLD, x, y, z, seed + 2, 0.06));
      }
    }
  return bundle([[M, 0.1, c0, 0, c0]]);
}

/* ---------------------------------- the cove ---------------------------------- */

/** The tide: black water with a green heart, slow glints, foam where it meets rock and timber. */
function waterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float aEdge; varying vec2 vP; varying float vEdge;
      void main(){ vP = position.xz; vEdge = aEdge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      ${SURFACE_GLSL}
      varying vec2 vP; varying float vEdge; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vP * 0.5;
        float a = n(p + vec2(uTime * 0.2, uTime * 0.1));
        float b = n(p * 1.7 - vec2(uTime * 0.15, -uTime * 0.18));
        float caustic = 1.0 - smoothstep(0.0, 0.1, abs(a - b));
        vec3 col = mix(vec3(0.02, 0.1, 0.13), vec3(0.08, 0.34, 0.36), a * 0.6 + b * 0.4);
        col += vec3(0.4, 0.85, 0.78) * caustic * 0.16;
        col = poolDetail(col, vP, uTime*.75, vec3(.43,.86,.87), .85);
        float foam = (1.0 - smoothstep(0.22, 0.65, vEdge)) * (0.6 + 0.4 * sin(uTime * 1.5 + vP.x * 1.3 + vP.y));
        col = mix(col, vec3(0.8, 0.95, 0.94), foam * 0.5);
        float wave = sin(vP.y*5.2 + 12.0*a + uTime);
        float shore = 1.0 - smoothstep(0.25,0.88,vEdge);
        col += vec3(.02,.25,.28) * shore * (.55 + .45 * wave);
        col += vec3(.48,.69,.74) * smoothstep(.945,1.0,wave) * caustic;
        gl_FragColor = vec4(col, 0.75 + caustic * 0.06 + foam * 0.18);
      }`,
  });
}

/** Local cells on the wreck or within two cells of it (or its ramp): the instance's own decor keeps off them. */
function nearWreck(lx, lz) {
  return (lx >= V.deck.x0 - 3 && lx < V.deck.x1 + 3 && lz >= V.castle.z0 - 2 && lz < V.deck.z1 + 3) || (lx >= V.ramp.x0 - 3 && lx < V.ramp.x1 + 3 && lz >= V.ramp.z0 && lz < V.ramp.z1 + 2);
}

/**
 * Blacktide Cove. A map of its own, far from the overworld: a tunnel of wet black rock under Blacktide Rock winds
 * north past three smugglers' camps to a sand beach on a great flooded grotto, where the Sovereign Tide lies
 * wrecked in the shallows. The Pirate King holds her deck.
 */
export function buildPirateCove(world) {
  const { open, grotto, wet, deck, ramp, hull } = planPirateCove();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const postAt = (x, z) => {
    for (let k = 0; k < V.posts.length; k++) {
      const [px, pz, pr] = V.posts[k];
      const d = Math.hypot(x + 0.5 - px, z + 0.5 - pz);
      if (d < pr) return { k, t: 1 - d / pr };
    }
    return null;
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 92);
      const patch = vnoise(x * 0.18, z * 0.18, 93) * 0.7 + vnoise(x * 0.5, z * 0.5, 94) * 0.3;
      // The tunnel: wet black rock, gravel and drifts of sand.
      let h = FLOOR + n * 0.05;
      let tile = patch < 0.34 ? TILE.SAND : patch > 0.68 ? TILE.DARK_STONE : TILE.GRAVEL;
      let r = 0.6 + patch * 0.1;
      let g = 0.66 + patch * 0.1;
      let b = 0.7 + patch * 0.08;
      if (grotto[i] && !wet[i]) {
        // The beach.
        tile = TILE.SAND;
        r = 0.86 + patch * 0.1;
        g = 0.8 + patch * 0.08;
        b = 0.66 + patch * 0.06;
      }
      if (wet[i]) {
        h = V.shallows - 0.04 + n * 0.04;
        tile = TILE.SAND;
        r = 0.5;
        g = 0.66;
        b = 0.64;
      }
      if (hull[i] || ramp[i]) h = V.shallows - 0.2;
      if (!open[i] && !hull[i]) {
        const beyond = Math.max(0, coveGrottoShape(x + 0.5, z + 0.5) - 1);
        const strata = vnoise(x * 0.12, z * 0.14, 95) * 0.65 + vnoise(x * 0.4, z * 0.4, 96) * 0.35;
        h = WALL + n * 1.1 + vnoise(x * 0.3, z * 0.3, 97) * 1.4;
        // Round the grotto the cavern wall climbs high in shelves of black rock.
        if (z < V.grotto.cz + V.grotto.rz + 4 && beyond < 0.9) h = (beyond < 0.1 ? 10 : beyond < 0.32 ? 14 : 18) + vnoise(x * 0.3, z * 0.3, 98) * 1.6;
        tile = strata > 0.64 ? TILE.MOSS_STONE : strata < 0.4 ? TILE.DARK_STONE : TILE.BASALT;
        r = (tile === TILE.MOSS_STONE ? 0.56 : 0.58) + strata * 0.08;
        g = (tile === TILE.MOSS_STONE ? 0.7 : 0.6) + strata * 0.08;
        b = (tile === TILE.MOSS_STONE ? 0.66 : 0.68) + strata * 0.06;
        const post = postAt(x, z);
        if (post) {
          // Sea stacks standing out of the shallows; the bow and the fallen mast lie on low rock of their own.
          h = post.k >= 6 ? V.shallows - 0.05 : V.water + 0.6 + post.t * (3.2 + (post.k % 3) * 1.3) + n * 0.5;
          tile = post.k >= 6 ? TILE.SAND : TILE.DARK_STONE;
        } else if (ramp[i - 1] || ramp[i + 1]) h = V.shallows - 0.2;
      }
      // Keep the edges in shadow and warm the worn path through the stores.
      if (open[i] && !wet[i] && !grotto[i]) {
        const light = .48 + .45 * patch;
        r *= light; g *= light * .93; b *= light * .87;
        if (tile === TILE.SAND) { r *= .62; g *= .59; b *= .57; }
      } else if (!open[i] && !hull[i]) {
        r *= .39; g *= .55; b *= .63;
        if (tile === TILE.BASALT) { r *= 1.5; g *= 1.5; b *= 1.5; }
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'pirate-cove';
  group.add(land);
  group.visible = false;

  const cell = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    return lx < 0 || lz < 0 || lx >= W || lz >= D ? -1 : lz * W + lx;
  };
  /** The ground under (x, z): the floor the World 1 server walks its pirates on, and the rock and timber round it. */
  const sample = (x, z) => {
    const i = cell(x, z);
    if (i < 0) return WALL;
    const f = pirateCoveFloorAt(x, z);
    if (f !== null) return f;
    if (hull[i]) return z - OZ < Z_CASTLE ? CASTLE_Y : DECK_Y;
    return H[i];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  /** Open all round, so a prop of radius `r` stands clear of the walls. */
  const roomy = (lx, lz, r) => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (!cellOpen(Math.floor(lx + dx), Math.floor(lz + dz))) return false;
    return true;
  };

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts || []) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, mat));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };

  const lights = [];
  dressCove(add, open, H);
  const m = world.models;
  const JM = m.jungle || {};

  /* ------------------------------ the tide ------------------------------ */
  const waterMat = waterMaterial();
  {
    const pos = [];
    const edge = [];
    const idx = [];
    const wetAt = (x, z) => x >= 0 && z >= 0 && x < W && z < D && wet[z * W + x] === 1;
    const edgeAt = (x, z) => {
      let best = 4;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (!wetAt(x + dx, z + dz)) best = Math.min(best, Math.hypot(dx, dz));
      return best / 4;
    };
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (!wetAt(x, z)) continue;
        const base = pos.length / 3;
        for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(OX + cx, V.water, OZ + cz);
          edge.push(edgeAt(cx, cz));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const water = new THREE.Mesh(geo, waterMat);
    water.name = 'pirate-cove-water';
    water.renderOrder = 3;
    group.add(water);
  }

  /* ------------------------------ the Sovereign Tide ------------------------------ */
  const ship = add(buildSovereignTide(), OX + SHIP.x0, SHIP.y0, OZ + SHIP.z0);
  ship.name = 'pirate-cove-wreck';
  const mizzen = add(buildMizzen(), OX + MIZZEN.x, CASTLE_Y, OZ + MIZZEN.z);
  mizzen.name = 'pirate-cove-mizzen';
  add(buildRampWedge(), OX + V.ramp.x0 - 1, SHIP.y0, OZ + V.ramp.z0);
  const sheet = add(buildRampSheet(), OX + (V.ramp.x0 + V.ramp.x1) / 2, DECK_Y, OZ + V.ramp.z0);
  sheet.rotation.x = Math.atan2(DECK_Y - V.shallows, V.ramp.z1 - V.ramp.z0);
  sheet.name = 'pirate-cove-ramp';
  // Her bow lies on its side to the south-east; the mainmast's top came down on the beach to the south-west.
  {
    const [bx, bz] = V.posts[6];
    const bow = add(buildBrokenBow(), OX + bx, V.shallows - 0.2, OZ + bz, 2.2, 0.82);
    bow.rotation.order = 'YXZ';
    bow.rotation.z = 0.5;
    bow.name = 'pirate-cove-bow';
    const [mx, mz] = V.posts[7];
    add(buildFallenMast(), OX + mx, V.shallows + 0.1, OZ + mz, 0.5, 1).name = 'pirate-cove-mast';
  }
  // Gold: heaped on the sterncastle either side of the helm, and spilled in the shallows by the ramp.
  const heaps = [1, 2, 3].map((s) => buildGoldHeap(s * 7));
  const chest = pick(JM.treasureChest, 0);
  for (const [lx, lz, s, k] of [[39.5, 19.6, 1.3, 0], [50.5, 19.4, 1.5, 1], [45, 13, 1.2, 2]]) {
    add(heaps[k], OX + lx, CASTLE_Y, OZ + lz, k * 1.3, s);
    lights.push({ x: OX + lx, y: CASTLE_Y + 1.4, z: OZ + lz + 1.2, color: 0xffd23f });
  }
  if (chest) add(chest, OX + 42.2, CASTLE_Y, OZ + 20.2, 0, 1.1);
  for (const [lx, lz, s, k] of [[36.8, 51.4, 1.5, 1], [53.4, 50.6, 1.3, 2], [32.6, 37.5, 1.6, 0]]) {
    add(heaps[k], OX + lx, V.shallows - 0.1, OZ + lz, k * 2.1, s);
    world.circle(OX + lx, OZ + lz, 1.05 * s);
    lights.push({ x: OX + lx, y: V.water + 1.2, z: OZ + lz, color: 0xffd23f });
  }
  // Lanterns: either side of the cabin doors, along the rails, and on the taffrail.
  for (const s of [-1, 1]) {
    lights.push({ x: OX + CX + s * 2.4, y: DECK_Y + 2, z: OZ + Z_CASTLE + 0.8, color: 0xffb040 });
    for (const lz of [RAIL_LAMPS[0], RAIL_LAMPS[2]]) lights.push({ x: OX + CX + s * 8.8, y: DECK_Y + 2.4, z: OZ + lz, color: 0xffb040 });
  }
  lights.push({ x: OX + CX, y: DECK_Y + 2.2, z: OZ + Z_CASTLE + 3, color: 0xffc860 });
  lights.push({ x: OX + CX, y: CASTLE_Y + 2.6, z: OZ + Z_STERN + 1, color: 0xffb040 });
  // Moonlight through a hole in the roof, falling on the deck.
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: waterMat.uniforms.uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float ray = 0.5 + 0.5 * sin(vUv.x * 30.0 + sin(uTime * 0.3 + vUv.x * 6.0) * 2.0);
        float a = smoothstep(0.0, 0.35, vUv.y) * (1.0 - vUv.y * 0.3) * ray * 0.07;
        gl_FragColor = vec4(vec3(0.48, 0.74, 1.0), a * 0.6);
      }`,
  });
  for (const [dx, dz, r0, r1, tilt] of [[0, 0, 4, 8, 0.12], [-6, 9, 2, 4.4, 0.2], [7, -4, 1.8, 4, 0.16]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 26, 20, 1, true), shaftMat);
    shaft.position.set(V.nest.x + dx, DECK_Y + 13, V.nest.z + dz);
    shaft.rotation.x = tilt;
    shaft.name = 'pirate-cove-moonlight';
    shaft.renderOrder = 5;
    group.add(shaft);
  }
  lights.push({ x: V.nest.x, y: DECK_Y + 6, z: V.nest.z, color: 0x9fc8ff });
  // Torches at the foot of the ramp, and cold light on the sea stacks.
  for (const lx of [V.ramp.x0 - 2.5, V.ramp.x1 + 2.5]) {
    const x = OX + lx;
    const z = OZ + V.ramp.z1 + 1.5;
    add(pick(JM.tikiTorch, 0) || m.torch, x, V.shallows, z, 0, 1.15);
    world.circle(x, z, 0.2);
    lights.push({ x, y: V.water + 2.5, z, color: 0xffa040 });
  }
  for (let k = 0; k < 6; k++) {
    const [px, pz, pr] = V.posts[k];
    lights.push({ x: OX + px, y: V.water + 1.4, z: OZ + pz + pr + 1, color: k % 2 ? 0x46d8c0 : 0x5a9cff });
  }

  /* ------------------------------ the camps and the tunnel ------------------------------ */
  const pathDist = (lx, lz) => {
    let best = Infinity;
    for (let k = 0; k < V.path.length - 1; k++) best = Math.min(best, segDist(lx, lz, V.path[k][0], V.path[k][1], V.path[k + 1][0], V.path[k + 1][1]));
    return best;
  };
  const guardDist = (lx, lz) => Math.min(...V.guards.map(([, gx, gz]) => Math.hypot(OX + lx - gx, OZ + lz - gz)));
  const tents = [buildTent(31, 0x26262e, 0x9a1e28), buildTent(32, 0x7a1820, 0x1a1a20)];
  const kegs = [buildPowderKegs(0), buildPowderKegs(1)];
  const hammocks = [buildHammock(0), buildHammock(1)];
  const table = buildMessTable(3);
  const gibbet = buildGibbet(4);
  const bigHeaps = [buildGoldHeap(41), buildGoldHeap(53)];
  // What each cave holds, as [parts, collision radius, light, scale, light height]. The first things listed get the
  // best places round the rim; a cave takes as many as fit clear of the way through and of its crew.
  const STOCK = {
    // The Powder Store: kegs under a red lamp, guns waiting for carriages, shot and cargo.
    powder: [
      [kegs[0], 1.5, 0xff5a3a, 1, 2.6], [pick(JM.cannon, 0), 0.9, null, 1.1], [kegs[1], 1.5, null, 1], [pick(JM.cargoStack, 0), 1.3, null, 1],
      [pick(JM.lanternPost, 0), 0.3, 0xffc870, 1, 2.4], [kegs[0], 1.5, null, 0.9], [pick(JM.cannon, 1), 0.9, null, 1.1], [m.crate[0], 0.55, null, 1.2],
      [pick(JM.pirateFlag, 0), 0.3, null, 1], [kegs[1], 1.5, 0xff5a3a, 1, 2.6], [m.barrel[0], 0.5, null, 1.2], [pick(JM.ropeCoil, 0), 0.4, null, 1],
      [pick(JM.lanternPost, 1), 0.3, 0xffc870, 1, 2.4], [m.crate[1], 0.55, null, 1.2],
    ],
    // The Crew's Quarters: tents and hammocks round a cook-fire, the mess table, their sea chests.
    quarters: [
      [tents[0], 1.7, null, 1], [hammocks[0], 1.5, null, 1], [m.orcFire, 0.7, 0xff8a3a, 1.1, 1.2], [table, 1.6, 0xffc860, 1, 1.8],
      [tents[1], 1.7, null, 1], [hammocks[1], 1.5, null, 1], [pick(JM.lanternPost, 0), 0.3, 0xffc870, 1, 2.4], [m.barrel[1], 0.5, null, 1.2],
      [pick(JM.pirateFlag, 1), 0.3, null, 1], [hammocks[0], 1.5, null, 1], [pick(JM.cargoStack, 1), 1.3, null, 1], [m.orcFire, 0.7, 0xff8a3a, 1, 1.2],
      [m.crate[0], 0.55, null, 1.2], [pick(JM.lanternPost, 1), 0.3, 0xffc870, 1, 2.4],
    ],
    // The Hoard: the captain's share in heaps, strongboxes, and a gibbet for whoever last counted it wrong.
    hoard: [
      [bigHeaps[0], 1.7, 0xffd23f, 1.7, 1.6], [chest, 0.7, 0xffd23f, 1.2, 1.4], [gibbet, 0.5, null, 1], [bigHeaps[1], 1.5, 0xffd23f, 1.5, 1.5],
      [pick(JM.skullTotems, 0), 0.5, 0x46d8c0, 1, 2.2], [heaps[0], 1.1, 0xffd23f, 1.1, 1.3], [chest, 0.7, null, 1.1], [pick(JM.lanternPost, 0), 0.3, 0xffc870, 1, 2.4],
      [bigHeaps[0], 1.5, 0xffd23f, 1.4, 1.5], [pick(JM.skullTotems, 1), 0.5, 0x46d8c0, 1, 2.2], [pick(JM.cargoStack, 0), 1.3, null, 1], [heaps[1], 1.1, null, 1.2],
      [pick(JM.pirateFlag, 0), 0.3, null, 1], [chest, 0.7, 0xffd23f, 1.1, 1.4],
    ],
  };
  const wardDist = (lx, lz) => Math.min(...V.wards.map((w) => Math.hypot(OX + lx - w.x, OZ + lz - w.z)));
  V.caves.forEach((cave, c) => {
    const taken = [];
    const stock = STOCK[cave.id] || [];
    let item = 0;
    const put = (lx, lz, face) => {
      if (item >= stock.length) return false;
      const [parts, r, light, scale = 1, lightY = 2.4] = stock[item];
      if (!parts) {
        item++;
        return false;
      }
      if (!roomy(lx, lz, Math.ceil(r)) || pathDist(lx, lz) < 3.6 + r || guardDist(lx, lz) < 1.6 + r || wardDist(lx, lz) < 6) return false;
      if (taken.some(([tx, tz, tr]) => Math.hypot(lx - tx, lz - tz) < tr + r + 0.6)) return false;
      taken.push([lx, lz, r]);
      const x = OX + lx;
      const z = OZ + lz;
      const prop = add(parts, x, FLOOR, z, face, scale);
      if (parts.woodFireScale) addWoodFire(prop, world.mats, 0, 0, 0, 0, parts.woodFireScale);
      world.circle(x, z, r);
      if (light) lights.push({ x, y: FLOOR + lightY, z, color: light });
      item++;
      return true;
    };
    // Round the rim of the main chamber, starting on a different side in each cave, then two rings further in.
    for (const inset of [1.6, 4.6, 7.4]) {
      for (let a = 0; a < 26 && item < stock.length; a++) {
        const ang = c * 1.9 + inset + a * ((Math.PI * 2) / 26) * 7;
        const reach = cave.r - inset - (stock[item]?.[1] || 1);
        const lx = cave.x + Math.cos(ang) * reach;
        const lz = cave.z + Math.sin(ang) * reach;
        put(lx, lz, Math.atan2(cave.x - lx, cave.z - lz));
      }
    }
    // And in the side chambers.
    for (const [px, pz, pr] of cave.lobes) {
      for (let a = 0; a < 10 && item < stock.length; a++) {
        const ang = a * 2.4 + c;
        const reach = a === 0 ? 0 : pr - 1.8 - (stock[item]?.[1] || 1);
        const lx = px + Math.cos(ang) * reach;
        const lz = pz + Math.sin(ang) * reach;
        put(lx, lz, Math.atan2(cave.x - lx, cave.z - lz));
      }
    }
    // The side chambers are lit too: nobody should have to hunt the last gunner in the dark.
    for (const [px, pz] of cave.lobes) lights.push({ x: OX + px, y: FLOOR + 4.5, z: OZ + pz, color: cave.id === 'hoard' ? 0xffd880 : cave.id === 'powder' ? 0xff8a50 : 0xffb870 });
    // A lamp hung high over the middle of each cave, so its crew are seen from the way in.
    lights.push({ x: OX + cave.x, y: FLOOR + 5.5, z: OZ + cave.z, color: cave.id === 'hoard' ? 0xffd880 : cave.id === 'powder' ? 0xffa060 : 0xffb870 });
  });
  // Torches where the tunnel turns, one step in from the nearest wall.
  V.path.slice(1, -1).forEach(([px, pz], k) => {
    let best = null;
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2 + k;
      for (let d = 2; d < 12; d += 0.5) {
        const lx = px + Math.cos(ang) * d;
        const lz = pz + Math.sin(ang) * d;
        if (cellOpen(Math.floor(lx), Math.floor(lz))) continue;
        if (!best || d < best.d) best = { d, x: px + Math.cos(ang) * (d - 1), z: pz + Math.sin(ang) * (d - 1) };
        break;
      }
    }
    if (!best || !cellOpen(Math.floor(best.x), Math.floor(best.z)) || guardDist(best.x, best.z) < 1.5 || wardDist(best.x, best.z) < 4) return;
    const x = OX + best.x;
    const z = OZ + best.z;
    add(m.torch, x, FLOOR, z, 0, 1.2);
    world.circle(x, z, 0.15);
    lights.push({ x, y: FLOOR + 2, z, color: 0xffa040 });
  });
  // Wet rock and boulders along the walls, never in the walking line and never against the wreck.
  let rocks = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || rocks >= 60 || deck[i] || ramp[i] || nearWreck(x, z)) continue;
      const edgeCell = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edgeCell || noise(x, z, 100) > 0.07 || pathDist(x + 0.5, z + 0.5) < 3 || guardDist(x + 0.5, z + 0.5) < 2 || wardDist(x + 0.5, z + 0.5) < 5) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      add(rocks % 3 === 0 ? m.boulders[rocks % 2] : m.rocks[rocks % 4], wx, sample(wx, wz) - 0.05, wz, x * z, 0.8 + (rocks % 3) * 0.3);
      world.circle(wx, wz, 0.5);
      rocks++;
    }
  }
  // Flotsam on the beach: a rowboat hauled up, an anchor, driftwood.
  for (const [parts, lx, lz, rot, r] of [[pick(JM.rowboat, 0), 58.5, 71.5, 0.7, 1.4], [pick(JM.anchor, 0), 31.5, 69.5, 1.1, 0.7], [pick(JM.driftwood, 1), 66.5, 66.5, 2.2, 0.6], [pick(JM.ropeCoil, 0), 37.5, 68.5, 0, 0]]) {
    if (!parts || !roomy(lx, lz, 1) || guardDist(lx, lz) < 2.5) continue;
    add(parts, OX + lx, FLOOR - 0.05, OZ + lz, rot, 1);
    if (r) world.circle(OX + lx, OZ + lz, r);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'pirate-cove-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xffc870 });

  /* --------------------------------- the wards --------------------------------- */
  // A curtain of black tide across the way out of each cave and across the gangway. It stands while any of its crew
  // does (World 1 says who is standing, so it is up or down on every screen at once) and stops a hunter going in.
  const wardMat = () => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: waterMat.uniforms.uTime, uShut: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform float uShut;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        // Water falling in ropes, with a slow sideways drift and a skull-pale glint running down it now and then.
        float fall = n(vec2(vUv.x * 22.0, vUv.y * 2.6 + uTime * 1.7));
        float drift = n(vec2(vUv.x * 5.0 + uTime * 0.2, vUv.y * 1.4 + uTime * 0.6));
        float rope = smoothstep(0.42, 0.9, fall * 0.7 + drift * 0.45);
        vec3 col = mix(vec3(0.0, 0.03, 0.05), vec3(0.06, 0.5, 0.52), rope);
        col += vec3(0.55, 0.95, 0.9) * smoothstep(0.86, 1.0, fall) * 0.5;
        float foot = 1.0 - smoothstep(0.0, 0.13, vUv.y);
        float strands = n(vec2(vUv.x*77.0, vUv.y*5.0+uTime*3.4));
        col += vec3(.18,.59,.58) * smoothstep(.62,.97,strands) * rope;
        col += vec3(.14,.48,.54) * (1.0-smoothstep(.0,.09,min(vUv.x,1.0-vUv.x)));
        col = mix(col, vec3(0.75, 0.95, 0.95), foot * 0.6);
        // As it falls away it drains from the top.
        float gone = smoothstep(uShut * 1.25 - 0.25, uShut * 1.25, vUv.y);
        float a = (0.66 + rope * 0.26 + foot * 0.1) * (1.0 - gone) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
        gl_FragColor = vec4(col, a);
      }`,
  });
  const wards = V.wards.map((w, k) => {
    // The rock either side of the way: the frame's ribs stand against it.
    const side = [-1, 1].map((dir) => {
      let d = 1.5;
      while (d < w.half && cellOpen(Math.floor(w.x - OX + -w.nz * d * dir), Math.floor(w.z - OZ + w.nx * d * dir))) d += 0.25;
      return d;
    });
    const span = Math.max(4, side[0] + side[1] - 0.6);
    const mid = (side[1] - side[0]) / 2;
    const x = w.x + -w.nz * mid;
    const z = w.z + w.nx * mid;
    const y = sample(w.x, w.z);
    const yaw = Math.atan2(-w.nx, -w.nz);
    const frame = add(buildWardFrame(span, k), x, y - 0.1, z, yaw, 1);
    frame.name = `pirate-cove-ward-frame-${w.crew}`;
    const mat = wardMat();
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(span, 6), mat);
    curtain.position.set(x, y + 3, z);
    curtain.rotation.y = yaw;
    curtain.renderOrder = 5;
    curtain.name = `pirate-cove-ward-${w.crew}`;
    group.add(curtain);
    // The skull's eyes: red while the ward stands, sea-green once it has fallen.
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.39, 0.12), new THREE.MeshBasicMaterial({ color: 0xff3a2a, fog: false }));
    eyes.position.set(x + w.nx * -0.72, y + 7.18, z + w.nz * -0.72);
    eyes.rotation.y = yaw;
    group.add(eyes);
    // A lamp on each rib, on the side a hunter comes from, so the frame is seen before the curtain is walked into.
    const lamps = [-1, 1].map((dir) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.34), new THREE.MeshBasicMaterial({ color: 0xffb040, fog: false }));
      const off = (span / 2 - 0.4) * dir;
      lamp.position.set(x + -w.nz * off - w.nx * 0.75, y + 3.6, z + w.nx * off - w.nz * 0.75);
      group.add(lamp);
      return lamp;
    });
    lights.push({ x: x - w.nx * 2.2, y: y + 4.2, z: z - w.nz * 2.2, color: 0x8af0dc });
    return { ...w, mat, curtain, eyes, lamps, ids: coveCrew(w.crew).map(coveGuardId), posts: coveCrew(w.crew), shut: true, left: null, t: 1 };
  });
  let wardCheck = 0;
  let wardSaid = 0;
  const wardFrom = { x: V.spawn.x, z: V.spawn.z };
  /** How many of a ward's crew still stand, by World 1's word where it runs the cove, else by the den's own posts. */
  const crewStanding = (game, ward, den) => {
    const online = game.mmo?.ws?.readyState === 1 && game.mmo.you?.guest === false;
    if (online) {
      const seen = new Map((game.mmo.entities?.monsters || []).map((e) => [e.id, e]));
      // A guard this screen has not been told about yet is taken to be standing.
      return ward.ids.filter((id) => !seen.has(id) || (seen.get(id).alive !== false && seen.get(id).hp > 0)).length;
    }
    return ward.posts.filter((i) => !den.state[i]?.spawned || (game.monsters || []).some((mm) => mm.denPost === `piratecove:${i}` && !mm.dead && !mm.remove)).length;
  };
  /** Keep the wards: who stands, which curtains are up, and the hunter held at one that is. */
  const tendWards = (game, den, dt, at) => {
    wardCheck -= dt;
    if (wardCheck <= 0) {
      wardCheck = 0.25;
      for (const w of wards) {
        const left = crewStanding(game, w, den);
        const shut = left > 0;
        const near = at && Math.hypot(at.x - w.x, at.z - w.z) < 45;
        if (w.left !== null && shut !== w.shut && near) {
          if (!shut) {
            game.hud?.banner?.(w.name, 'The ward falls', 2600);
            game.audio?.tone?.(220, 0.9, 'triangle', 0.1, 330);
            game.fx?.ring?.(w.x, sample(w.x, w.z) + 0.2, w.z, 0x46d8c0, 18, 6, 0.12, 0.8);
          } else game.hud?.toast?.(`${w.name}: the crew stand again, and the ward is back.`, 3200);
        }
        w.shut = shut;
        w.left = left;
        w.eyes.material.color.setHex(shut ? 0xff3a2a : 0x46ffc8);
      }
    }
    for (const w of wards) {
      w.t += ((w.shut ? 1 : 0) - w.t) * Math.min(1, dt * 2.2);
      w.mat.uniforms.uShut.value = w.t;
      w.curtain.visible = w.t > 0.02;
    }
    if (!at) return;
    for (const w of wards) {
      if (!w.shut) continue;
      const held = coveWardStep(w, wardFrom.x, wardFrom.z, at.x, at.z);
      if (!held) continue;
      at.x = held.x;
      at.z = held.z;
      at.y = sample(held.x, held.z);
      wardSaid -= dt;
      if (wardSaid <= 0) {
        wardSaid = 3.5;
        game.hud?.toast?.(`The Blacktide ward holds. ${w.left} of the crew of ${w.name === 'The gangway' ? 'the gangway' : w.name} still stand${w.left === 1 ? 's' : ''}.`, 3000);
        game.fx?.ring?.(held.x, at.y + 0.2, held.z, 0x46d8c0, 10, 2.2, 0.1, 0.4);
      }
    }
    wardFrom.x = at.x;
    wardFrom.z = at.z;
  };

  /* ------------------------------- particles ------------------------------- */
  // Water dripping from the roof all through the cave, and motes of gold light drifting over the grotto.
  const BITS = 280;
  const openCells = [];
  const grottoCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (grotto[i]) grottoCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0xb1ac);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.drip = k % 2 === 0;
    const cells = s.drip ? openCells : grottoCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.floor = sample(s.x, s.z);
    s.y = s.drip ? FLOOR + 9 + R() * 6 : s.floor + 0.4 + R() * 4;
    s.vy = s.drip ? -(5 + R() * 4) : 0.12 + R() * 0.25;
    s.max = s.drip ? 2.6 : 5 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 2 === 0 ? [0.7, 0.9, 1.0] : k % 4 === 1 ? [1.0, 0.82, 0.36] : [1.0, 0.92, 0.6], k * 3);
    size[k] = k % 2 === 0 ? 0.05 + F() * 0.03 : 0.07 + F() * 0.07;
    state[k].phase = F() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const bitMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
      varying vec3 vCol; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; if (abs(c.x) + abs(c.y) > 0.5) discard; gl_FragColor = vec4(vCol * vA, vA); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);
  // Ripple rings where drips land on the water.
  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.8, 1, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  for (let k = 0; k < 16; k++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xc8f0ff, transparent: true, opacity: 0, depthWrite: false });
    const r = new THREE.Mesh(rippleGeo, mat);
    r.visible = false;
    r.renderOrder = 4;
    group.add(r);
    ripples.push({ mesh: r, t: 1 });
  }
  let nextRipple = 0;
  const splash = (x, z) => {
    const r = ripples[nextRipple++ % ripples.length];
    r.mesh.position.set(x, V.water + 0.02, z);
    r.t = 0;
    r.mesh.visible = true;
  };
  /** True over open water: not on the wreck, though the tide runs under her. */
  const wetCell = (x, z) => {
    const i = cell(x, z);
    return i >= 0 && wet[i] === 1 && !hull[i] && !ramp[i];
  };

  const minimap = paintCoveMap(open, wet, hull, deck, ramp);
  let time = 0;

  return {
    kind: 'piratecove',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    minimap,
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Shellbeach',
    areaBanner: ['The Monster Gate', 'Shellbeach'],
    hint: `Blacktide Cove — the lair of Captain Blacktide, the Pirate King. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Three caves of the Pirate King\'s crew lie ahead. A ward of black tide shuts the way out of each until every pirate in that cave is down. The King waits on the deck of his wreck beyond them.',
    /** What stands where: the crew along the way, then the Pirate King on his deck. */
    posts: [
      ...V.guards.map(([type, x, z]) => ({ type, x, z, delay: V.crewRespawn })),
      { type: 'pirateking', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const i = cell(x, z);
      return i >= 0 && open[i] === 1;
    },
    /** True over the shallow water (for splashes). */
    wet: wetCell,
    /** The instance's own decor (stalagmites, shells) keeps off the wreck and the water against her sides. */
    noDecor(x, z) {
      return nearWreck(Math.floor(x - OX), Math.floor(z - OZ)) || V.wards.some((w) => Math.abs(coveWardDepth(w, x, z)) < 2.5 && Math.abs(coveWardSide(w, x, z)) < w.half + 1);
    },
    /** The wards, for the map and for tests: where each hangs, whether it is up and how many of its crew stand. */
    wards,
    /** Drips, motes, ripples, the tide and the wards. Called every frame while the cove is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      time += dt;
      waterMat.uniforms.uTime.value = time;
      if (game) tendWards(game, this, dt, at);
      const T = worldSeconds();
      // A drip that reaches the water ends there (half of them ring it: fixed by where it fell, so on every screen).
      // `live` is false while a bit is run on to where the clock has it, so no ripple is drawn for that.
      const move = (s, dt, live) => {
        s.age += dt;
        if (s.gone) return;
        if (s.drip && s.y < Math.max(V.water, s.floor)) {
          if (live && wetCell(s.x, s.z) && seedHash(spotSeed(s.x, s.z, 0xb1a)) < 0.5) splash(s.x, s.z);
          s.gone = true;
          return;
        }
        if (!s.drip) {
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.2 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase) * 0.2 * dt;
        }
        s.y += s.vy * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        life[k] = s.gone ? 0 : s.drip ? 0.8 : Math.sin(Math.min(1, s.age / s.max) * Math.PI) * 0.8;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      for (const r of ripples) {
        if (r.t >= 1) continue;
        r.t = Math.min(1, r.t + dt * 1.4);
        r.mesh.scale.setScalar(0.15 + r.t * 0.9);
        r.mesh.material.opacity = (1 - r.t) * 0.55;
        if (r.t >= 1) r.mesh.visible = false;
      }
    },
  };
}

function paintCoveMap(open, wet, hull, deck, ramp) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = deck[i] || ramp[i] ? [150, 116, 74] : hull[i] ? [74, 52, 40] : wet[i] && open[i] ? [52, 110, 116] : open[i] ? [104, 100, 92] : [26, 28, 34];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#d8a830';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  // The wards, as short teal bars across the way.
  ctx.strokeStyle = '#46d8c0';
  ctx.lineWidth = 1.5;
  for (const w of V.wards) {
    ctx.beginPath();
    ctx.moveTo(w.x - OX + w.nz * 4, w.z - OZ - w.nx * 4);
    ctx.lineTo(w.x - OX - w.nz * 4, w.z - OZ + w.nx * 4);
    ctx.stroke();
  }
  return c;
}

/** One of the great stones of the cave mouth, sculpted the same on every machine. `whole` builds its underside too. */
function mouthStone(seed, shape, w, d, h, look, whole = false) {
  const rock = sculptRock({ seed, shape, w, d, h, vox: 0.25, look });
  if (!whole) return rockParts(rock);
  const g = rock.M.build(rock.vox, rock.ox, rock.oy, rock.oz, 1);
  return ['solid', 'glow', 'window'].filter((k) => g[k]).map((k) => ({ geo: g[k], kind: k }));
}

/**
 * The cave mouth of Blacktide Rock on the Shellbeach coast, and the rune gate standing in it.
 *
 * The land builder raises the rock and cuts the bay (coveRockAt, src/data/pirateCove.js); a height map cannot hang a
 * roof, so the mouth itself is built here: two standing stones for jambs, a great slab laid across them for the brow,
 * and the dark of the cave behind the gate. In front, where the crew come and go: torches, skull totems, a strongbox
 * and cargo not carried down yet, the boat they came ashore in, and their flag on the rock's crown.
 */
export function placeCoveGate(world) {
  const g = V.outer.gate;
  const R = V.outer.rock;
  const M = R.mouth;
  const JM = world.models.jungle || {};
  // The whole way in from the shore is kept clear, so the mouth can be seen from the beach and the dock, and nothing
  // the jungle's planting passes leave on the rock itself stays: a palm does not root in a sea cliff.
  const site = placeRuneGate(world, { name: 'cove-gate', x: g.x, z: g.z, yaw: g.yaw, clear: { lane: M.inset + 16, half: M.half + 2 }, clearAlso: [{ x: R.x, z: R.z, r: R.r * 1.05 }] });
  const y0 = site?.y ?? world.heightAt(g.x, g.z);
  // `d` strides across the mouth (landward positive), `f` strides out in front of the gate.
  const side = (d, f) => [g.x + Math.cos(g.yaw) * d + Math.sin(g.yaw) * f, g.z - Math.sin(g.yaw) * d + Math.cos(g.yaw) * f];
  const SEA = 0.35;

  // The dark of the cave: nothing behind the gate is lit, and nobody walks round the gate into it.
  if (site?.group) {
    const deep = M.back - 0.4;
    const tall = M.roof + 1.4;
    const dark = new THREE.Mesh(new THREE.BoxGeometry(M.half * 2 + 4, tall, deep), new THREE.MeshBasicMaterial({ color: 0x04060a }));
    dark.name = 'cove-mouth-dark';
    dark.position.set(0, tall / 2 - 0.8, -(2.3 + deep / 2));
    site.group.add(dark);
  }
  for (let d = -M.half; d <= M.half + 0.01; d += 1.5) {
    const [x, z] = side(d, -2.9);
    world.circle(x, z, 1.3);
  }

  const stone = (parts, d, f, y, rot, r) => {
    const [x, z] = side(d, f);
    world.putAt(parts, x, z, rot, 1, { y });
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
  };
  // The jambs stand in the tide on the seaward side and in the sand on the other; the brow lies across them.
  stone(mouthStone(411, 'standing', 5.5, 6.5, M.roof + 4.5, 'beach'), -(M.half + 1.6), 1.4, SEA - 1.4, g.yaw + 0.25, 2.5);
  stone(mouthStone(412, 'standing', 5, 6, M.roof + 3.5, 'beach'), M.half + 1.6, 1.0, SEA - 1.4, g.yaw - 0.2, 2.3);
  stone(mouthStone(413, 'slab', M.half * 2 + 10, M.back + 8, 7, 'jungle', true), 0, (3 - M.back - 5) / 2, y0 + M.roof - 0.4, g.yaw, 0);
  // Two stones wedged under the brow round off the corners of the opening.
  stone(mouthStone(414, 'boulder', 5.5, 4.5, 4.6, 'beach', true), -(M.half - 1), -1.2, y0 + M.roof - 4.1, g.yaw + 0.4, 0);
  stone(mouthStone(415, 'boulder', 5, 4.5, 4.2, 'beach', true), M.half - 0.8, -1.4, y0 + M.roof - 3.7, g.yaw - 0.5, 0);

  const put = (parts, d, f, rot, scale, r, light, afloat = false) => {
    if (!parts) return;
    const [x, z] = side(d, f);
    const h = world.heightAt(x, z);
    // Nothing of the crew's stands in the sea but the boat.
    if (h < SEA && !afloat) return;
    world.putAt(parts, x, z, rot, scale, afloat ? { y: Math.max(h, SEA - 0.2) } : {});
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
    if (light) world.lightSpots.push({ x, y: h + 2.3, z, color: light });
  };
  put(pick(JM.tikiTorch, 0), -3.7, 3.4, 0, 1, 0.15, 0xffa040);
  put(pick(JM.tikiTorch, 0), 3.7, 3.4, 0, 1, 0.15, 0xffa040);
  put(pick(JM.skullTotems, 0), -5, 7.6, g.yaw, 1, 0.4, 0xff7a3a);
  put(pick(JM.skullTotems, 1), 8.6, 7.6, g.yaw, 1, 0.4, 0xff7a3a);
  put(pick(JM.pirateFlag, 1), 11.5, 10.5, g.yaw - 0.3, 1, 0.3);
  put(pick(JM.treasureChest, 0), 6.2, 4.4, g.yaw - 0.6, 1, 0.7, 0xffd23f);
  put(pick(JM.cargoStack, 1), 10.5, 13.5, g.yaw + 0.5, 1, 1.2);
  put(pick(JM.ropeCoil, 0), -3.2, 9.5, 0, 1, 0);
  put(pick(JM.rowboat, 0), -7.5, 14, g.yaw + 1.2, 1, 1.3, null, true);
  // Their colours on the crown of the rock, where a ship can see them from the sea.
  const flag = pick(JM.pirateFlag, 0);
  if (flag) {
    world.putAt(flag, R.x, R.z, g.yaw, 2.4);
    world.circle(R.x, R.z, 0.5);
    markGateDressing(world, R.x, R.z);
  }
  world.lightSpots.push({ x: g.x + Math.sin(g.yaw) * 2, y: y0 + 2.4, z: g.z + Math.cos(g.yaw) * 2, color: 0xffc870 });
}
