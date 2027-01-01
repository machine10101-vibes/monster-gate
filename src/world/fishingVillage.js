import * as THREE from 'three';
import { FISHING_CHARTER as C } from '../data/fishingCharter.js';
import { TACKLE_SHOP } from '../data/fishingTackle.js';
import { markGateDressing } from './gateClearing.js';
import { VAULT_SIZE, placeVault, vaultKeeperSpot } from './gilantreVault.js';
import { buildBarrel, buildHouse } from './models.js';
import { addGidraCaptain } from './gidraLanding.js';
import { WATER_Y } from './terrain.js';
import { TACKLE_STALL, buildFishCrates, buildMooringLine, buildNetRack, buildPierPiece, buildPotStack, buildRopeCoil, buildSkiff, buildTackleStall, fishingCutter, pierLamps } from './windwardModels.js';

/** Windward Haven is tucked just behind Coldridge's eastern shore, on tile 19. */

// Weathered slate for the cottage roofs, with the odd rust-brown tile.
const SLATE = [0x52727a, 0x5f8188, 0x48666e, 0x6c9096, 0x7a5a44];
const COTTAGE_WALLS = [0xa0784a, 0x8f6a40, 0xa88458, 0x96703f];

/** A pier is laid in 6 m lengths. */
const PIECE = 6;
/** Half the cutters' beam plus the fenders between hull and pier. */
const BERTH_OFF = 2.7;

/**
 * The three piers, landward end first. `berth`: the lengths ([first, last]) where a cutter lies alongside, and on
 * which side (-1 is north, towards -z). `skiff`: a tender tied to the pile of that length, on that side.
 */
const PIERS = [
  { x0: 673, x1: 715, z0: -495.5, z1: -491.5, y: 1.4, berth: [4, 5, -1], cutter: 'green', bow: -1, skiff: [2, 1] },
  { x0: 673, x1: 715, z0: -479.5, z1: -475.5, y: 1.4, berth: [3, 4, -1], cutter: 'blue', bow: 1 },
  { x0: 673, x1: 715, z0: -463.5, z1: -459.5, y: 1.4, berth: [4, 5, -1], cutter: 'red', bow: 1, skiff: [3, 1] },
];

/** Goods standing on the planks: [pier, metres from its landward end, side (-1 north, 1 south), kind, turn]. Each is solid. */
const CLUTTER = [
  [0, 9.5, 1, 'pots', 0.1], [0, 17.5, 1, 'crates', 0.2], [0, 19.2, 1, 'barrel', 0], [0, 38.5, 1, 'coil', 0],
  [1, 13.5, 1, 'crates', -0.15], [1, 15.4, 1, 'barrel', 0], [1, 33.5, 1, 'pots', 0], [1, 38.6, -1, 'coil', 0],
  [2, 8.5, -1, 'crates', 0.3], [2, 15.5, -1, 'pots', -0.1], [2, 21.5, 1, 'barrel', 0], [2, 38.4, 1, 'coil', 0],
];

/**
 * The Windward Vault, where the headland road comes down to the docks: a walk-in strongroom like Gilantre's, its door
 * on the road. The strand falls away under its seaward end, so it stands on a stone footing there.
 */
export const WINDWARD_VAULT = { x: 658.2, z: -473.4, rot: Math.PI };

function placeWindwardVault(world) {
  const V = WINDWARD_VAULT;
  const vault = placeVault(world, { ...V, y: world.heightAt(V.x, V.z), seed: 47, name: 'Windward Vault', footing: 0.7 });
  world.windwardVault = vault;
  // Trees and rocks of the headland are kept off the hall and its doorway (gateClearing.js).
  (world.clearGrounds ||= []).push({ name: 'windward-vault', x: vault.x, z: vault.z, y: vault.y, yaw: V.rot, r: 4.4 });
  const vw = VAULT_SIZE.w / 2 + 0.3;
  const vd = VAULT_SIZE.d / 2 + 0.3;
  world.mapRoofs?.push({ x0: V.x - vw, x1: V.x + vw, z0: V.z - vd, z1: V.z + vd, color: '#4a5160' });
  const keeper = vaultKeeperSpot(V);
  world.npcSpots.windwardVault = { x: keeper.x, z: keeper.z };
  world.extraFolk.push({
    id: 'windwardVault', spot: 'windwardVault', name: 'Hedda Holt', title: 'Vault Keeper', service: 'storage',
    x: keeper.x, z: keeper.z, yaw: keeper.yaw,
    look: { skin: 0xe0b48e, hair: 0x8a4a2a, hairStyle: 'long', tunic: 0x2f5f6e, sleeve: 0xd9d2c0, pants: 0x2c3438, boots: 0x20262a, belt: true, seed: 471 },
    lines: [
      'Lodge it here and it waits for you in every storage crate in the land. Dry, too, which is more than the boats manage.',
      'Leave the heavy things with me before you sail. The sea keeps what falls in it. I give it back.',
    ],
  });
  return vault;
}

/**
 * The fishing supplies stall, between the headland road and the strand, facing the road. The ground drops half a
 * metre under it, so it stands on a plank footing level with the road. Its keeper stands out front at the corner: under
 * the awning the game's high camera would never show them.
 */
export const STALL = { x: 664.5, z: -486.9, y: 2.5 };
// Turned a quarter, so its depth lies along x. Its front lip meets the road's own level at x 663.
const STALL_DECK = { x0: STALL.x - TACKLE_STALL.hd, x1: STALL.x + TACKLE_STALL.hd, z0: STALL.z - TACKLE_STALL.hw, z1: STALL.z + TACKLE_STALL.hw, y: STALL.y };

function placeTackleStall(world) {
  world.place(buildTackleStall(8), STALL.x, STALL.y, STALL.z, -Math.PI / 2, 1);
  world.box(STALL.x, STALL.z, TACKLE_STALL.hd, TACKLE_STALL.hw);
  world.occupy(STALL.x, STALL.z, 2.8);
  world.lightSpots.push({ x: STALL.x - 0.8, y: STALL.y + 2, z: STALL.z, color: 0xffc766 });
  // Trees and rocks are taken off its ground and the way to its counter; the stall itself stays.
  markGateDressing(world, STALL.x, STALL.z);
  (world.clearGrounds ||= []).push({ name: 'windward-tackle', x: STALL.x, z: STALL.z, y: STALL.y, yaw: -Math.PI / 2, r: 3 });
  world.npcSpots[TACKLE_SHOP.npc] = { x: TACKLE_SHOP.x, z: TACKLE_SHOP.z };
  world.extraFolk.push({
    id: TACKLE_SHOP.npc, spot: TACKLE_SHOP.npc, name: TACKLE_SHOP.keeper, title: 'Fishing Supplies', service: 'tackle', prompt: 'buy fishing tools',
    yaw: -Math.PI / 2,
    look: { skin: 0xd9a47c, hair: 0x8a5a2e, hairStyle: 'short', beard: true, tunic: 0xc06a2c, sleeve: 0xe8dcc0, apron: 0x2f5f6e, pants: 0x3a3f44, boots: 0x2a2018, hat: 'cap', hatColor: 0x2f5f6e, belt: true, seed: 133 },
    lines: [
      'Nets, pots, poles and reels. If it swims, I sell what lands it.',
      'Buy for the fish you can catch today. The rest will still be here when your hands are ready.',
    ],
  });
}

const pieces = new Map();
function piece(opts) {
  const key = JSON.stringify(opts);
  if (!pieces.has(key)) pieces.set(key, buildPierPiece(opts));
  return pieces.get(key);
}

/** Half the cutter's beam at `x` metres forward of midships (its plan narrows to the bow and the stern). */
function cutterHalfBeam(x, L = 12.5, B = 4) {
  const u = x / (L / 2);
  return (B / 2) * (u > 0.1 ? Math.max(0, 1 - ((u - 0.1) / 0.9) ** 2.1) ** 0.72 : u < -0.55 ? 1 - 0.28 * ((-u - 0.55) / 0.45) ** 2 : 1);
}

function layPier(world, dock, index) {
  const zc = (dock.z0 + dock.z1) / 2;
  const n = Math.round((dock.x1 - dock.x0) / PIECE);
  const [b0, b1, side] = dock.berth;
  for (let i = 0; i < n; i++) {
    const x = dock.x0 + PIECE * (i + 0.5);
    const berthed = i >= b0 && i <= b1;
    const opts = i === 0 ? { shore: true, seed: 3 + index }
      : i === n - 1 ? { head: true, seed: 5 + index }
        : berthed ? { berth: side, tie: [i === b0, i === b1], seed: 7 + (i % 2) }
          : { seed: 11 + ((i + index) % 2), ...(i === 2 + (index % 2) && { bird: index % 2 ? -1 : 1 }) };
    world.place(piece(opts), x, dock.y, zc, 0, 1);
    const lamps = pierLamps(opts);
    // One light for each pair of lamps.
    if (lamps.length) world.lightSpots.push({ x: x + lamps[0][0], y: dock.y + lamps[0][1], z: zc, color: 0xffc766 });
  }
  // The cutter alongside, afloat, and her lines to the pier's bollards.
  const bx = dock.x0 + PIECE * ((b0 + b1 + 1) / 2);
  const bz = (side < 0 ? dock.z0 : dock.z1) + side * BERTH_OFF;
  world.place(fishingCutter(dock.cutter), bx, WATER_Y, bz, dock.bow > 0 ? 0 : Math.PI, 1);
  const railY = WATER_Y + 1.5;
  const edge = side < 0 ? dock.z0 : dock.z1;
  for (const [bollard, along] of [[dock.x0 + PIECE * (b0 + 0.5) - 2.1, -5.3], [dock.x0 + PIECE * (b0 + 0.5) + 2.1, -1.5], [dock.x0 + PIECE * (b1 + 0.5) + 2.1, 4.6]]) {
    const from = { x: bollard, y: dock.y + 0.2, z: edge - side * 0.3 };
    const to = { x: bx + along, y: railY, z: bz - side * (cutterHalfBeam(along * dock.bow) - 0.1) };
    const dx = to.x - from.x, dz = to.z - from.z;
    world.place(buildMooringLine(Math.hypot(dx, dz), to.y - from.y, 0.28), from.x, from.y, from.z, Math.atan2(-dz, dx), 1);
  }
  if (dock.skiff) {
    const [at, s] = dock.skiff;
    const sx = dock.x0 + PIECE * (at + 0.5) + 2.6;
    const sz = (s < 0 ? dock.z0 : dock.z1) + s * 1.5;
    world.place(buildSkiff(index ? 'red' : 'blue', 5 + index), sx, WATER_Y, sz, index ? 0.12 : Math.PI - 0.1, 1);
    const from = { x: sx - 2.6, z: (s < 0 ? dock.z0 : dock.z1) + s * 0.3 };
    const to = { x: sx - (index ? 1.9 : -1.9), z: sz };
    world.place(buildMooringLine(Math.hypot(to.x - from.x, to.z - from.z), WATER_Y + 0.5 - dock.y - 0.4, 0.2), from.x, dock.y + 0.4, from.z, Math.atan2(-(to.z - from.z), to.x - from.x), 1);
  }
}

/**
 * The piers' decks, known to the world before the forest round them is planted, so that no bush or stone is put
 * down where a pier will stand and left poking up through its boards.
 */
export function reserveFishingPiers(world) {
  if (world.fishingPiers) return world.fishingPiers;
  const docks = PIERS.map(({ x0, x1, z0, z1, y }) => ({ x0, x1, z0, z1, y }));
  world.docks = [...(world.docks || []), ...docks, STALL_DECK];
  world.fishingPiers = docks;
  return docks;
}

/** Three usable piers with the fleet's cutters moored alongside; the road ends at the quay. */
export function buildFishingVillage(world) {
  const group = new THREE.Group();
  group.name = 'windward-haven';
  const docks = reserveFishingPiers(world);
  PIERS.forEach((dock, i) => layPier(world, dock, i));

  const goods = { pots: buildPotStack(3), crates: [buildFishCrates(2), buildFishCrates(5)], coil: buildRopeCoil(4), barrel: [buildBarrel(1), buildBarrel(2)] };
  CLUTTER.forEach(([pier, along, side, kind, turn], i) => {
    const dock = PIERS[pier];
    const x = dock.x0 + along;
    const z = (dock.z0 + dock.z1) / 2 + side * 1.35;
    if (kind === 'barrel') world.place(goods.barrel[i % 2], x, dock.y, z, turn, 1.1);
    else world.place(kind === 'crates' ? goods.crates[i % 2] : goods[kind], x, dock.y, z, turn + (kind === 'pots' ? Math.PI / 2 : 0), 1);
    if (kind === 'pots') world.box(x, z, 1.0, 0.5);
    else if (kind !== 'coil') world.circle(x, z, kind === 'crates' ? 0.62 : 0.42);
  });
  // Nets drying on the strand between the piers.
  const rack = buildNetRack(6);
  for (const [x, z, rot] of [[668.5, -485.5, Math.PI / 2 + 0.12], [668, -469.3, Math.PI / 2 - 0.1]]) {
    world.putAt(rack, x, z, rot, 1);
    world.box(x, z, 0.5, 2.3);
    world.occupy(x, z, 2.6);
  }

  const yard = [{ x: 648, z: -476 }, { x: 653, z: -502 }, { x: 664, z: -499 }, { x: 646, z: -488 }];
  for (const p of yard) {
    // Voxel cottages like every other village's. They were plain boxes under a flat four-sided cone.
    const i = yard.indexOf(p);
    world.putAt(buildHouse({ w: 5, d: 5, wh: 20, seed: 31 + i, roof: SLATE, wall: COTTAGE_WALLS[i % COTTAGE_WALLS.length], shutters: 0x2f5f6e, pitch: 1 }), p.x, p.z, 0, 1);
    world.box(p.x, p.z, 2.6, 2.3);
  }
  world.npcSpots = world.npcSpots || {};
  world.npcSpots.windwardCaptain = { ...C.captain };
  world.extraFolk = world.extraFolk || [];
  world.extraFolk.push({
    id: 'windwardCaptain', spot: 'windwardCaptain', name: 'Captain Mera',
    title: 'Fishing Charter Captain', service: 'voyage', voyage: 'fishing_charter', prompt: 'book a charter',
    yaw: Math.PI / 2,
    look: { skin: 0xc68a66, hair: 0x363437, tunic: 0x315e73, sleeve: 0x5a808b, pants: 0x273d42, boots: 0x252d31, belt: true, seed: 88 },
    lines: [
      'The Windward grounds have deep water and rare catches. Book a charter when you are ready.',
      'No coin for the fare? Fish the piers. Shrimp and bait fish by the shore, crab and lobster further out, and the big ones off the ends.',
    ],
  });
  addGidraCaptain(world);
  const vault = placeWindwardVault(world);
  placeTackleStall(world);
  world.group.add(group);
  world.fishingVillage = { name: C.village, docks, group, captain: C.captain, vault };
  return world.fishingVillage;
}
