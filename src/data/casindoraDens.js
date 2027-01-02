/**
 * The underground instances of Casindora, each a map of its own at far-off world coordinates like the other
 * dens: the Durnhal Deeps (a giant cave system under the dwarf mountain, entered through the Gate of Durnhal), the
 * Falenstine Sewers (a giant drain network under the royal city, entered by the stair on the harbour quay), the
 * Copperhold Deep Mine (galleries under the mining town holding every ore there is, entered by the town's adit) and
 * the Blackrock Delve (the dark dwarfs' halls under the mountain's south face, entered by the Sundered Door in the
 * cliff beside the King's Road, just below Durnhal Hold; its king and its gates are in src/data/blackRock.js), and
 * the two dens of giants entered from the cyclops camps: the Titan's Fold under Oneye Mesa (the Cyclops King,
 * src/data/cyclopsKing.js) and the Emberdeep under the caldera at Cindereye Camp (the Magma Lord,
 * src/data/magmaLord.js), and two that stand alone in the wilds: the Hellmaw under the Broken Seal in the ash country
 * (the Pit Tyrant, src/data/pitTyrant.js) and the Tomb of Riddles under the Buried Sphinx on the southern dunes (the
 * Great Sphinx, src/data/greatSphinx.js), and the four great ones, larger than any other and with nine lesser bosses each
 * before the master of the place: the Starfall Orrery under the Fallen Sphere in the meadows, and Castle Sangrave under
 * the sunken gatehouse in the dark wood east of Sylvaranth (src/data/grandDens.js); Castle Hollowmere under its lake, and
 * the Loomdeep under the Temple of the Vine (src/data/greatDens.js); and two on Noreldin built the same way, the Rimewake and
 * the Dry Cistern (src/data/lowDens.js), with two of the same kind here, the Undercap and the Squibworks
 * (src/data/lowCasDens.js), and two between those and the great ones, five bosses long: the Midnight Carnival behind the Torn
 * Tent and the Unwritten Tale inside the Open Book (src/data/midCasDens.js).
 *
 * Pure data and plain functions, shared by the client's den builder (src/world/casindoraDens.js), the World 1 server
 * (which spawns the dens' monsters and the mine's ore nodes, and cannot import the world builder) and the tests.
 *
 * Local cells: x across, z along; the hunter enters at the high-z end and walks north. A den is a set of rooms
 * (round chambers, each with a floor level) joined by tunnels. Floors stay below the climb cap, and the slope along
 * every tunnel is gentle enough to walk.
 */
import { PADS, CAS_ORIGIN, CAS_TILE } from './casindora.js';
import { FALENSTINE } from './falenstine.js';
import { ORRERY_DEN, SANGRAVE_DEN } from './grandDens.js';
import { HOLLOWMERE_DEN, LOOMDEEP_DEN } from './greatDens.js';
import { CISTERN_DEN, RIMEWAKE_DEN } from './lowDens.js';
import { SQUIBWORKS_DEN, UNDERCAP_DEN } from './lowCasDens.js';
import { CARNIVAL_DEN, STORYBOOK_DEN } from './midCasDens.js';
import { BONE_DEN, JADE_DEN, PRISM_DEN } from './gidraDens.js';
import { GID_LANDMARKS, gidToWorld } from './gidra.js';

const T = CAS_TILE;
const padOf = (id) => PADS.find((p) => p.id === id);

/** Where the overworld doors are. The Deep Road is the Gate of Durnhal itself (casindoraDress.js); the mine is the
 * adit at the back of Copperhold (casindoraTowns.js); the sewer stair is on Falenstine's harbour quay. */
function durnhalDoor() {
  const p = padOf('durnhal-gate');
  const back = CAS_ORIGIN.z + (p.v - p.hv) * T + 1;
  const x = CAS_ORIGIN.x + p.u * T;
  return { gate: { x, z: back + 1.6, yaw: 0 }, landing: { x, z: back + 6 } };
}
function copperholdDoor() {
  const p = padOf('copperhold');
  const mouth = CAS_ORIGIN.z + (p.v - p.hv) * T + 2.2;
  const x = CAS_ORIGIN.x + p.u * T;
  return { gate: { x, z: mouth + 0.9, yaw: 0 }, landing: { x, z: mouth + 5 } };
}
/** The sewer stair, in Falenstine's local cells, and in the world. */
export const SEWER_STAIR = { lx: 110, lz: 168 };
function sewerDoor() {
  const x = FALENSTINE.ox + SEWER_STAIR.lx;
  const z = FALENSTINE.oz + SEWER_STAIR.lz;
  return { gate: { x, z: z - 0.4, yaw: 0 }, landing: { x, z: z + 5 } };
}

/** The Sundered Door: in the west wall of the bay cut into the cliff beside the King's Road, facing the road. */
function blackrockDoor() {
  const p = padOf('blackrock-door');
  const back = CAS_ORIGIN.x + (p.u - p.hu) * T + 1;
  const z = CAS_ORIGIN.z + p.v * T;
  return { gate: { x: back + 0.4, z, yaw: Math.PI / 2 }, landing: { x: back + 5.2, z }, y: p.level };
}

/**
 * A gate at a cyclops camp: on the west side of the camp's level ground, clear of the huts along its north side
 * and the spit in the middle, facing east into the camp.
 */
function campDoor(id) {
  const p = padOf(id);
  const west = CAS_ORIGIN.x + (p.u - p.hu) * T + 2;
  const z = CAS_ORIGIN.z + p.v * T + 9.8;
  return { gate: { x: west + 0.4, z, yaw: Math.PI / 2 }, landing: { x: west + 5.2, z }, y: p.level };
}

/** A gate standing alone on its own level ground, `dz` metres south of the middle of it and facing south. */
function lonelyDoor(id, dz) {
  const p = padOf(id);
  const x = CAS_ORIGIN.x + p.u * T;
  const z = CAS_ORIGIN.z + p.v * T + dz;
  return { gate: { x, z, yaw: 0 }, landing: { x, z: z + 4.8 }, y: p.level };
}

/** The same on Gidra, at one of its landmarks (src/data/gidra.js). */
function gidraDoor(id) {
  const m = GID_LANDMARKS.find((l) => l.id === id);
  const { x, z } = gidToWorld(m.u, m.v);
  return { gate: { x, z: z - 5, yaw: 0 }, landing: { x, z: z - 0.2 }, y: m.level };
}

export const CAS_DENS = {
  deeps: {
    kind: 'deeps',
    name: 'The Durnhal Deeps',
    banner: ['Beneath Mount Durnhal', 'The Durnhal Deeps'],
    area: 'Durnhal Gate',
    areaBanner: ['Mount Durnhal', 'Durnhal Gate'],
    hint: 'The Deep Road — the Durnhal Deeps lie beyond the Gate. For hunters of level 150 and up. Walk up to the doors to descend.',
    enterNote: 'Caverns older than the Hold. Tusk beetles nest in the dark, and lava dragons in the magma rift.',
    theme: 'cave',
    ox: 800,
    oz: 1300,
    w: 240,
    d: 240,
    wall: 4.4,
    rooms: [
      { id: 'gate', name: 'The Deep Road', x: 120, z: 233, r: 6, h: 2.0, dressed: 'dwarf' },
      { id: 'gatehall', name: 'The Gatehall', x: 120, z: 214, r: 13, h: 2.0, dressed: 'dwarf' },
      { id: 'glowcap', name: 'Glowcap Grotto', x: 62, z: 192, r: 16, h: 2.6, dressed: 'fungus' },
      { id: 'delvings', name: 'The Old Delvings', x: 182, z: 190, r: 15, h: 2.4, dressed: 'dwarf' },
      { id: 'crystal', name: 'The Crystal Vault', x: 120, z: 150, r: 20, h: 3.4, dressed: 'crystal' },
      { id: 'underlake', name: 'The Underlake', x: 50, z: 118, r: 26, h: 3.0, lake: 14, dressed: 'lake' },
      { id: 'magma', name: 'The Magma Rift', x: 190, z: 112, r: 22, h: 4.6, lava: 10, dressed: 'magma' },
      { id: 'fungal', name: 'The Fungal Chasm', x: 52, z: 48, r: 16, h: 4.2, dressed: 'fungus' },
      { id: 'echo', name: 'The Echo Hall', x: 124, z: 54, r: 28, h: 5.2, dressed: 'crystal' },
      { id: 'bonepit', name: 'The Bone Pit', x: 196, z: 34, r: 14, h: 5.6, dressed: 'bones' },
    ],
    tunnels: [
      ['gate', 'gatehall', 3.4], ['gatehall', 'glowcap', 3.2], ['gatehall', 'delvings', 3.2], ['gatehall', 'crystal', 3.6],
      ['glowcap', 'underlake', 3.0], ['glowcap', 'crystal', 2.6], ['crystal', 'underlake', 3.0], ['delvings', 'magma', 3.0],
      ['crystal', 'magma', 2.8], ['underlake', 'fungal', 3.0], ['fungal', 'echo', 3.2], ['crystal', 'echo', 3.4],
      ['magma', 'echo', 3.0], ['magma', 'bonepit', 2.8], ['echo', 'bonepit', 2.8],
    ],
    spawn: { x: 120, z: 230 },
    gate: { x: 120, z: 236.4 },
    posts: [
      // The Gatehall is the first chamber under the Gate. The beetles nest there (the Deep Road quests).
      ['tuskbeetle', 'gatehall', 1.15, 0.62], ['tuskbeetle', 'gatehall', 2.05, 0.58],
      ['tuskbeetle', 'gatehall', 4.25, 0.62], ['tuskbeetle', 'gatehall', 5.15, 0.55],
      ['tuskbeetle', 'glowcap', 0.6, 0.55], ['tuskbeetle', 'glowcap', 3.6, 0.5],
      ['tuskbeetle', 'delvings', 0.4, 0.5], ['tuskbeetle', 'delvings', 3.4, 0.55],
      ['tuskbeetle', 'crystal', 1.0, 0.6], ['tuskbeetle', 'crystal', 4.2, 0.55],
      ['tuskbeetle', 'underlake', 0.0, 0.8], ['tuskbeetle', 'underlake', 3.1, 0.8],
      ['tuskbeetle', 'fungal', 1.2, 0.5], ['tuskbeetle', 'fungal', 4.4, 0.5],
      ['tuskbeetle', 'bonepit', 0.8, 0.4], ['tuskbeetle', 'bonepit', 3.9, 0.45],
      ['lavabudgedragon', 'magma', 2.4, 0.78], ['lavabudgedragon', 'magma', 5.6, 0.78],
      ['lavabudgedragon', 'echo', 0.0, 0.0], ['tuskbeetle', 'echo', 1.6, 0.6], ['tuskbeetle', 'echo', 4.6, 0.6],
    ],
    delay: 60,
    level: 150,
  },
  sewers: {
    kind: 'sewers',
    name: 'The Falenstine Sewers',
    banner: ['Beneath the Royal City', 'The Falenstine Sewers'],
    area: 'Falenstine',
    areaBanner: ['The Royal City', 'Falenstine'],
    hint: 'The Falenstine Sewers — a stair down into the city drains. Slimes, wraiths and a giant rat. A hunt for any level. Walk down the stair to go in.',
    enterNote: 'Follow the green lanterns past the Great Cistern. The giant rat nests between the Slime Warrens and the Outfall.',
    theme: 'sewer',
    ox: 1100,
    oz: 1300,
    w: 200,
    d: 196,
    wall: 4.6,
    rooms: [
      { id: 'stair', name: 'The Quay Stair', x: 100, z: 186, r: 6, h: 2.0, square: true },
      { id: 'hub', name: 'The Overflow Hub', x: 100, z: 146, r: 10, h: 2.0, square: true },
      { id: 'westjunction', name: 'Craftdrain Junction', x: 38, z: 146, r: 8, h: 2.0, square: true },
      { id: 'eastjunction', name: 'Templedrain Junction', x: 162, z: 146, r: 8, h: 2.0, square: true },
      { id: 'cistern', name: 'The Great Cistern', x: 100, z: 88, r: 19, h: 2.0, square: true, pool: 8 },
      { id: 'westvault', name: 'The Old Drain Vault', x: 38, z: 88, r: 10, h: 2.0, square: true },
      { id: 'eastvault', name: "The Smugglers' Cache", x: 162, z: 88, r: 10, h: 2.0, square: true },
      { id: 'outfall', name: 'The Outfall', x: 38, z: 26, r: 10, h: 2.0, square: true },
      { id: 'warrens', name: 'The Slime Warrens', x: 100, z: 26, r: 12, h: 2.0, square: true },
      { id: 'kingsdrain', name: 'The Kingsdrain', x: 162, z: 26, r: 10, h: 2.0, square: true },
      { id: 'sump', name: 'The Brood Sump', x: 69, z: 54, r: 13, h: 2.0, square: true },
    ],
    tunnels: [
      ['warrens', 'sump', 3.6], ['outfall', 'sump', 3.6],
      ['stair', 'hub', 3.4], ['hub', 'cistern', 3.6], ['hub', 'westjunction', 3.4], ['hub', 'eastjunction', 3.4],
      ['westjunction', 'westvault', 3.4], ['eastjunction', 'eastvault', 3.4], ['westvault', 'cistern', 3.4], ['eastvault', 'cistern', 3.4],
      ['westvault', 'outfall', 3.4], ['eastvault', 'kingsdrain', 3.4], ['cistern', 'warrens', 3.6], ['outfall', 'warrens', 3.4], ['kingsdrain', 'warrens', 3.4],
    ],
    channel: 1.3,
    spawn: { x: 100, z: 183 },
    gate: { x: 100, z: 190.6 },
    posts: [
      // The Overflow Hub is the contract chamber at the bottom of the Quay Stair.
      ['slime', 'hub', 0.8, 0.6], ['voidslime', 'hub', 2.3, 0.55], ['wraith', 'hub', 4.1, 0.55],
      ['slime', 'westjunction', 0.5, 0.5], ['slime', 'eastjunction', 3.6, 0.5],
      ['voidslime', 'westvault', 0.6, 0.6], ['voidslime', 'eastvault', 3.7, 0.6], ['slime', 'cistern', 0.6, 0.8],
      ['voidslime', 'cistern', 2.5, 0.8], ['wraith', 'cistern', 4.6, 0.8],
      ['voidslime', 'outfall', 0.8, 0.5], ['wraith', 'kingsdrain', 3.9, 0.5],
      ['slime', 'warrens', 0.3, 0.6], ['voidslime', 'warrens', 1.9, 0.6], ['slime', 'warrens', 3.5, 0.6], ['wraith', 'warrens', 5.0, 0.5],
      ['giantrat', 'sump', 0, 0],
    ],
    delay: 20,
    delays: { giantrat: 60 },
    level: 1,
  },
  mine: {
    kind: 'deepmine',
    name: 'The Copperhold Deep Mine',
    banner: ['Beneath Copperhold', 'The Copperhold Deep Mine'],
    area: 'Copperhold',
    areaBanner: ['The East Way', 'Copperhold'],
    hint: 'The Copperhold Deep Mine — every ore there is, from copper to dragonite. Walk into the adit to go down.',
    enterNote: 'Copper and iron near the shaft; mithril and adamite below; titanium and platinum deeper; rune and dragonite in the Motherlode.',
    theme: 'mine',
    ox: 1400,
    oz: 1300,
    w: 172,
    d: 210,
    wall: 4.4,
    rooms: [
      { id: 'shaft', name: 'Shaft Bottom', x: 86, z: 196, r: 8, h: 2.0, dressed: 'shaft' },
      { id: 'coal', name: 'The Coal Seam', x: 86, z: 156, r: 13, h: 2.6, ore: 'coal' },
      { id: 'copper', name: 'The Copper Gallery', x: 36, z: 168, r: 12, h: 2.2, ore: 'copper' },
      { id: 'iron', name: 'The Iron Gallery', x: 136, z: 168, r: 12, h: 2.4, ore: 'iron' },
      { id: 'mithril', name: 'The Mithril Stope', x: 38, z: 112, r: 13, h: 3.2, ore: 'mithril' },
      { id: 'adamite', name: 'The Adamite Stope', x: 134, z: 112, r: 13, h: 3.4, ore: 'adamite' },
      { id: 'crossing', name: 'The Deep Crossing', x: 86, z: 86, r: 10, h: 3.8, dressed: 'shaft' },
      { id: 'titanium', name: 'The Titanium Reach', x: 32, z: 58, r: 12, h: 4.2, ore: 'titanium' },
      { id: 'platinum', name: 'The Platinum Reach', x: 140, z: 58, r: 12, h: 4.4, ore: 'platinum' },
      { id: 'motherlode', name: 'The Motherlode', x: 86, z: 26, r: 18, h: 5.0, ore: ['rune', 'dragonite'] },
    ],
    tunnels: [
      ['shaft', 'coal', 3.2], ['coal', 'copper', 3.0], ['coal', 'iron', 3.0], ['copper', 'mithril', 3.0], ['iron', 'adamite', 3.0],
      ['mithril', 'crossing', 3.0], ['adamite', 'crossing', 3.0], ['coal', 'crossing', 2.8], ['mithril', 'titanium', 3.0],
      ['adamite', 'platinum', 3.0], ['titanium', 'motherlode', 3.0], ['platinum', 'motherlode', 3.0], ['crossing', 'motherlode', 3.2],
    ],
    spawn: { x: 86, z: 194 },
    gate: { x: 86, z: 202.6 },
    posts: [
      // Shaft Bottom is where a hunter lands. Something is already on the floor.
      ['voidslime', 'shaft', 0.2, 0.7], ['wraith', 'shaft', Math.PI - 0.2, 0.7],
      ['voidslime', 'copper', 0.4, 0.3], ['voidslime', 'iron', 3.4, 0.3], ['voidslime', 'coal', 1.6, 0.35],
      ['wraith', 'mithril', 0.2, 0.3], ['wraith', 'adamite', 3.3, 0.3], ['wraith', 'crossing', 0.8, 0.4],
      ['tuskbeetle', 'titanium', 0.9, 0.3], ['tuskbeetle', 'platinum', 2.6, 0.3], ['tuskbeetle', 'motherlode', 1.2, 0.25], ['tuskbeetle', 'motherlode', 2.0, 0.25],
    ],
    delay: 45,
    level: 1,
  },
  blackrock: {
    kind: 'blackdelve',
    name: 'The Blackrock Delve',
    banner: ['Under Mount Durnhal', 'The Blackrock Delve'],
    area: 'The Sundered Door',
    areaBanner: ["The King's Road", 'The Sundered Door'],
    hint: 'The Sundered Door — the dark dwarfs of King Black Rock hold the halls beyond. For hunters of level 65 and up. Walk into the gate to go down.',
    enterNote: 'Three halls of dark dwarfs lie ahead, each shut by an iron gate that lifts only when every dwarf of that hall is down. King Black Rock waits on his throne beyond them.',
    theme: 'cave',
    // East of every other den's map and more than a screen's reach (96) from the nearest, the Sunless Court.
    ox: 2540,
    oz: 1200,
    w: 150,
    d: 262,
    wall: 5.2,
    rooms: [
      { id: 'door', name: 'The Sundered Door', x: 75, z: 250, r: 6, h: 2.0, dressed: 'blackhall' },
      { id: 'watch', name: 'The Outer Watch', x: 75, z: 222, r: 14, h: 2.0, dressed: 'blackhall' },
      { id: 'pens', name: 'The Thrall Pens', x: 34, z: 212, r: 10, h: 2.2, dressed: 'pens' },
      { id: 'slag', name: 'The Slag Halls', x: 75, z: 168, r: 18, h: 2.6, dressed: 'slag' },
      { id: 'pit', name: 'The Slag Pit', x: 121, z: 176, r: 12, h: 2.6, lava: 6, dressed: 'magma' },
      { id: 'forge', name: 'The Underforge', x: 75, z: 112, r: 18, h: 3.2, dressed: 'forge' },
      { id: 'armoury', name: 'The Armoury', x: 31, z: 104, r: 10, h: 3.2, dressed: 'armoury' },
      { id: 'throne', name: 'The Black Throne', x: 75, z: 50, r: 24, h: 4.0, dressed: 'throne' },
      // A lake of fire lies behind the throne: the hall opens straight onto it.
      { id: 'firelake', name: 'The Lake of Fire', x: 75, z: 16, r: 13, h: 4.0, lava: 9, dressed: 'magma' },
    ],
    tunnels: [
      ['door', 'watch', 3.4], ['watch', 'pens', 3.0], ['watch', 'slag', 3.4], ['slag', 'pit', 3.0],
      ['slag', 'forge', 3.4], ['forge', 'armoury', 3.0], ['forge', 'throne', 3.6],
    ],
    spawn: { x: 75, z: 241 },
    gate: { x: 75, z: 253.4 },
    // [type, room, turn, out, garrison]. A garrison (the dwarfs of one hall and its side chamber) falls and
    // returns together, and its hall's iron gate stands while any of it does (src/data/blackRock.js).
    posts: [
      ['darkdwarfaxe', 'watch', 4.0, 0.5, 1], ['darkdwarfaxe', 'watch', 5.4, 0.5, 1], ['darkdwarfaxe', 'watch', 4.7, 0.15, 1],
      ['darkdwarfbolt', 'watch', 3.5, 0.72, 1], ['darkdwarfbolt', 'watch', 5.9, 0.72, 1],
      ['darkdwarfaxe', 'pens', 2.6, 0.35, 1], ['darkdwarfaxe', 'pens', 3.8, 0.35, 1],
      ['darkdwarfaxe', 'slag', 4.0, 0.55, 2], ['darkdwarfaxe', 'slag', 5.4, 0.55, 2], ['darkdwarfaxe', 'slag', 4.7, 0.2, 2], ['darkdwarfaxe', 'slag', 1.6, 0.4, 2],
      ['darkdwarfbolt', 'slag', 3.3, 0.75, 2], ['darkdwarfbolt', 'slag', 6.1, 0.75, 2],
      ['darkdwarfaxe', 'pit', 2.6, 0.72, 2], ['darkdwarfbolt', 'pit', 3.8, 0.72, 2],
      ['slagmaster', 'forge', 4.71, 0.3, 3], ['darkdwarfaxe', 'forge', 3.9, 0.5, 3], ['darkdwarfaxe', 'forge', 5.5, 0.5, 3], ['darkdwarfaxe', 'forge', 1.57, 0.45, 3],
      ['darkdwarfbolt', 'forge', 3.3, 0.75, 3], ['darkdwarfbolt', 'forge', 6.1, 0.75, 3],
      ['darkdwarfaxe', 'armoury', 2.7, 0.35, 3], ['darkdwarfbolt', 'armoury', 3.7, 0.35, 3],
      ['blackrockking', 'throne', 0, 0],
    ],
    delay: 150,
    level: 65,
  },
  titanfold: {
    kind: 'titanfold',
    name: "The Titan's Fold",
    banner: ['Under Oneye Mesa', "The Titan's Fold"],
    area: 'Oneye Mesa',
    areaBanner: ['The Dunes', 'Oneye Mesa'],
    hint: "The Rolled Stone — Urgoth, the Cyclops King, and his herd of one-eyed giants hold the caves under the mesa. For hunters of level 75 and up. Walk into the gate to go down.",
    enterNote: "Three caves of giants lie ahead, each shut by a great stone that rolls aside only when every giant of that cave is down. The Cyclops King sits at his hearth beyond them.",
    theme: 'cave',
    // East of the Blackrock Delve and more than a screen's reach (96) from it.
    ox: 2790,
    oz: 1200,
    w: 150,
    d: 262,
    wall: 7,
    rooms: [
      { id: 'door', name: 'The Rolled Stone', x: 75, z: 250, r: 6, h: 2.0, dressed: 'foldway' },
      { id: 'fold', name: 'The Fold', x: 75, z: 222, r: 15, h: 2.0, dressed: 'fold' },
      { id: 'bonepit', name: 'The Bone Pit', x: 33, z: 213, r: 10, h: 2.2, dressed: 'bonepit' },
      { id: 'larder', name: 'The Larder', x: 75, z: 166, r: 18, h: 2.6, dressed: 'larder' },
      { id: 'smokehouse', name: 'The Smokehouse', x: 120, z: 174, r: 11, h: 2.6, dressed: 'smokehouse' },
      { id: 'rockery', name: 'The Rockery', x: 75, z: 110, r: 18, h: 3.2, dressed: 'rockery' },
      { id: 'hoard', name: 'The Hoard', x: 31, z: 102, r: 10, h: 3.2, dressed: 'hoard' },
      { id: 'hearth', name: "The King's Hearth", x: 75, z: 48, r: 25, h: 4.0, dressed: 'hearth' },
      // A black tarn lies behind the King's seat: the cave opens straight onto it.
      { id: 'tarn', name: 'The Blind Tarn', x: 75, z: 16, r: 13, h: 4.0, lake: 9, dressed: 'lake' },
    ],
    tunnels: [
      ['door', 'fold', 4.0], ['fold', 'bonepit', 3.4], ['fold', 'larder', 4.0], ['larder', 'smokehouse', 3.4],
      ['larder', 'rockery', 4.0], ['rockery', 'hoard', 3.4], ['rockery', 'hearth', 4.2],
    ],
    spawn: { x: 75, z: 241 },
    gate: { x: 75, z: 253.4 },
    // [type, room, turn, out, herd]. A herd (the giants of one cave and its side chamber) falls and returns
    // together, and its cave's stone stands while any of it does (src/data/cyclopsKing.js).
    posts: [
      ['cyclopsbrute', 'fold', 4.0, 0.5, 1], ['cyclopsbrute', 'fold', 5.4, 0.5, 1], ['cyclopsbrute', 'fold', 4.7, 0.15, 1],
      ['cyclopshurler', 'fold', 3.5, 0.72, 1], ['cyclopshurler', 'fold', 5.9, 0.72, 1],
      ['cyclopsbrute', 'bonepit', 2.6, 0.35, 1], ['cyclopsbrute', 'bonepit', 3.8, 0.35, 1],
      ['herdmaster', 'larder', 4.71, 0.3, 2], ['cyclopsbrute', 'larder', 3.9, 0.5, 2], ['cyclopsbrute', 'larder', 5.5, 0.5, 2], ['cyclopsbrute', 'larder', 1.6, 0.4, 2],
      ['cyclopshurler', 'larder', 3.3, 0.75, 2], ['cyclopshurler', 'larder', 6.1, 0.75, 2],
      ['cyclopsbrute', 'smokehouse', 5.6, 0.35, 2], ['cyclopshurler', 'smokehouse', 0.6, 0.35, 2],
      ['stoneseer', 'rockery', 4.71, 0.3, 3], ['cyclopsbrute', 'rockery', 3.9, 0.5, 3], ['cyclopsbrute', 'rockery', 5.5, 0.5, 3], ['cyclopsbrute', 'rockery', 1.57, 0.45, 3],
      ['cyclopshurler', 'rockery', 3.3, 0.75, 3], ['cyclopshurler', 'rockery', 6.1, 0.75, 3],
      ['cyclopsbrute', 'hoard', 2.7, 0.35, 3], ['cyclopshurler', 'hoard', 3.7, 0.35, 3],
      ['cyclopsking', 'hearth', 0, 0],
    ],
    delay: 150,
    level: 75,
  },
  emberdeep: {
    kind: 'emberdeep',
    name: 'The Emberdeep',
    banner: ['Under the Caldera', 'The Emberdeep'],
    area: 'Cindereye Camp',
    areaBanner: ['The Caldera Rim', 'Cindereye Camp'],
    hint: 'The Scorched Stair — Kharzul, the Magma Lord, has woken in the fire under the caldera. For hunters of level 85 and up. Walk into the gate to go down.',
    enterNote: 'Three halls of living cinder lie ahead, each shut by a curtain of fire that dies only when every one of that hall is down. The Magma Lord stands in the heart of the mountain beyond them.',
    theme: 'cave',
    // East of the Titan's Fold and more than a screen's reach (96) from it.
    ox: 3040,
    oz: 1200,
    w: 150,
    d: 262,
    wall: 7,
    rooms: [
      { id: 'door', name: 'The Scorched Stair', x: 75, z: 250, r: 6, h: 2.0, dressed: 'emberway' },
      { id: 'gallery', name: 'The Cinder Gallery', x: 75, z: 222, r: 15, h: 2.0, dressed: 'gallery' },
      { id: 'ashpits', name: 'The Ash Pits', x: 118, z: 213, r: 10, h: 2.2, dressed: 'ashpits' },
      { id: 'falls', name: 'The Slag Falls', x: 75, z: 166, r: 18, h: 2.6, dressed: 'falls' },
      { id: 'pool', name: 'The Boiling Pool', x: 29, z: 174, r: 12, h: 2.6, lava: 6, dressed: 'magma' },
      { id: 'vault', name: 'The Brimstone Vault', x: 75, z: 110, r: 18, h: 3.2, dressed: 'brimstone' },
      { id: 'garden', name: 'The Obsidian Garden', x: 119, z: 102, r: 10, h: 3.2, dressed: 'obsidian' },
      { id: 'heart', name: 'The Heart of the Mountain', x: 75, z: 48, r: 25, h: 4.0, dressed: 'heart' },
      // A sea of fire lies behind the Magma Lord: the hall opens straight onto it.
      { id: 'sea', name: 'The Burning Sea', x: 75, z: 16, r: 13, h: 4.0, lava: 9, dressed: 'magma' },
    ],
    tunnels: [
      ['door', 'gallery', 4.0], ['gallery', 'ashpits', 3.4], ['gallery', 'falls', 4.0], ['falls', 'pool', 3.2],
      ['falls', 'vault', 4.0], ['vault', 'garden', 3.4], ['vault', 'heart', 4.2],
    ],
    spawn: { x: 75, z: 241 },
    gate: { x: 75, z: 253.4 },
    // [type, room, turn, out, host]. A host (the cinderkin of one hall and its side chamber) falls and returns
    // together, and its hall's curtain of fire stands while any of it does (src/data/magmaLord.js).
    posts: [
      ['cinderthrall', 'gallery', 4.0, 0.5, 1], ['cinderthrall', 'gallery', 5.4, 0.5, 1], ['cinderthrall', 'gallery', 4.7, 0.15, 1],
      ['embercaster', 'gallery', 3.5, 0.72, 1], ['embercaster', 'gallery', 5.9, 0.72, 1],
      ['cinderthrall', 'ashpits', 5.6, 0.35, 1], ['cinderthrall', 'ashpits', 0.6, 0.35, 1],
      ['furnacewarden', 'falls', 4.71, 0.3, 2], ['cinderthrall', 'falls', 3.9, 0.5, 2], ['cinderthrall', 'falls', 5.5, 0.5, 2], ['cinderthrall', 'falls', 1.6, 0.4, 2],
      ['embercaster', 'falls', 3.3, 0.75, 2], ['embercaster', 'falls', 6.1, 0.75, 2],
      ['cinderthrall', 'pool', 5.9, 0.76, 2], ['embercaster', 'pool', 0.5, 0.76, 2],
      ['flamecaller', 'vault', 4.71, 0.3, 3], ['cinderthrall', 'vault', 3.9, 0.5, 3], ['cinderthrall', 'vault', 5.5, 0.5, 3], ['cinderthrall', 'vault', 1.57, 0.45, 3],
      ['embercaster', 'vault', 3.3, 0.75, 3], ['embercaster', 'vault', 6.1, 0.75, 3],
      ['cinderthrall', 'garden', 5.6, 0.35, 3], ['embercaster', 'garden', 0.5, 0.35, 3],
      ['magmalord', 'heart', 0, 0],
    ],
    delay: 150,
    level: 85,
  },
  hellmaw: {
    kind: 'hellmaw',
    name: 'The Hellmaw',
    banner: ['Under the Broken Seal', 'The Hellmaw'],
    area: 'The Broken Seal',
    areaBanner: ['The Ash Country', 'The Broken Seal'],
    hint: 'The Broken Seal — Malzagoth, the Pit Tyrant, has torn open the ground of the ash country from below. For hunters of level 95 and up. Walk into the gate to go down.',
    enterNote: 'Three halls of demons lie ahead, each shut by a jaw of fangs that opens only when every demon of that hall is down. Malzagoth sits on the Pit Throne beyond them.',
    theme: 'cave',
    // East of the two throne halls (src/data/throneHalls.js) and more than a screen's reach (96) from them.
    ox: 3690,
    oz: 1200,
    w: 150,
    d: 262,
    wall: 7,
    // The Red Mere behind the throne burns the colour of blood (src/world/casindoraDens.js buildFluids).
    fluid: 'hellfire',
    rooms: [
      { id: 'door', name: 'The Broken Seal', x: 75, z: 250, r: 6, h: 2.0, dressed: 'breach' },
      { id: 'chains', name: 'The Hall of Chains', x: 75, z: 222, r: 15, h: 2.0, dressed: 'chains' },
      { id: 'cages', name: 'The Cages', x: 118, z: 213, r: 10, h: 2.2, dressed: 'cages' },
      { id: 'nave', name: 'The Bone Nave', x: 75, z: 166, r: 18, h: 2.6, dressed: 'nave' },
      { id: 'pyre', name: 'The Black Pyre', x: 30, z: 174, r: 11, h: 2.6, dressed: 'pyre' },
      { id: 'gaol', name: "The Warden's Gaol", x: 75, z: 110, r: 18, h: 3.2, dressed: 'gaol' },
      { id: 'reliquary', name: 'The Horn Reliquary', x: 119, z: 102, r: 10, h: 3.2, dressed: 'reliquary' },
      { id: 'throne', name: 'The Pit Throne', x: 75, z: 48, r: 25, h: 4.0, dressed: 'throne' },
      { id: 'mere', name: 'The Red Mere', x: 75, z: 16, r: 13, h: 4.0, lava: 9, dressed: 'mere' },
    ],
    tunnels: [
      ['door', 'chains', 4.0], ['chains', 'cages', 3.4], ['chains', 'nave', 4.0], ['nave', 'pyre', 3.4],
      ['nave', 'gaol', 4.0], ['gaol', 'reliquary', 3.4], ['gaol', 'throne', 4.2],
    ],
    spawn: { x: 75, z: 241 },
    gate: { x: 75, z: 253.4 },
    // [type, room, turn, out, host]. A host falls and returns together, and its hall's jaw stays shut while any of it
    // stands (src/data/pitTyrant.js).
    posts: [
      ['hellbrute', 'chains', 4.0, 0.5, 1], ['hellbrute', 'chains', 5.4, 0.5, 1], ['hellbrute', 'chains', 4.7, 0.15, 1],
      ['hellcaller', 'chains', 3.5, 0.72, 1], ['hellcaller', 'chains', 5.9, 0.72, 1],
      ['hellbrute', 'cages', 0.5, 0.35, 1], ['hellbrute', 'cages', 5.6, 0.35, 1],
      ['hellbrute', 'nave', 4.71, 0.3, 2], ['hellbrute', 'nave', 3.9, 0.5, 2], ['hellbrute', 'nave', 5.5, 0.5, 2], ['hellbrute', 'nave', 1.6, 0.4, 2],
      ['hellcaller', 'nave', 3.3, 0.75, 2], ['hellcaller', 'nave', 6.1, 0.75, 2],
      ['hellbrute', 'pyre', 3.7, 0.35, 2], ['hellcaller', 'pyre', 2.5, 0.35, 2],
      ['chainwarden', 'gaol', 4.71, 0.3, 3], ['hellbrute', 'gaol', 3.9, 0.5, 3], ['hellbrute', 'gaol', 5.5, 0.5, 3], ['hellbrute', 'gaol', 1.57, 0.45, 3],
      ['hellcaller', 'gaol', 3.3, 0.75, 3], ['hellcaller', 'gaol', 6.1, 0.75, 3],
      ['hellbrute', 'reliquary', 0.4, 0.35, 3], ['hellcaller', 'reliquary', 5.6, 0.35, 3],
      ['pittyrant', 'throne', 0, 0],
    ],
    delay: 150,
    level: 95,
  },
  riddletomb: {
    kind: 'riddletomb',
    name: 'The Tomb of Riddles',
    banner: ['Under the Buried Sphinx', 'The Tomb of Riddles'],
    area: 'The Buried Sphinx',
    areaBanner: ['The Southern Dunes', 'The Buried Sphinx'],
    hint: 'The Buried Sphinx — Ankharet, the Great Sphinx, keeps the tomb under the southern dunes, and asks her question of everyone who comes. For hunters of level 90 and up. Walk into the gate to go down.',
    enterNote: "Three halls of the tomb's dead guard lie ahead, each shut by a door of stone that sinks only when every guard of that hall is down. Ankharet lies in the Sanctum beyond them.",
    theme: 'cave',
    // Cut halls: square rooms and straight ways between them.
    hewn: true,
    // East of the Hellmaw and more than a screen's reach (96) from it.
    ox: 3940,
    oz: 1200,
    w: 150,
    d: 262,
    wall: 7,
    rooms: [
      { id: 'door', name: 'The Buried Stair', x: 75, z: 250, r: 6, h: 2.0, square: true, dressed: 'stair' },
      { id: 'court', name: 'The Court of Jackals', x: 75, z: 222, r: 14, h: 2.0, square: true, dressed: 'court' },
      { id: 'linen', name: 'The House of Linen', x: 33, z: 222, r: 9, h: 2.2, square: true, dressed: 'linen' },
      { id: 'pillars', name: 'The Hall of Pillars', x: 75, z: 166, r: 17, h: 2.6, square: true, dressed: 'pillars' },
      { id: 'jars', name: 'The Chamber of Jars', x: 119, z: 166, r: 10, h: 2.6, square: true, dressed: 'jars' },
      { id: 'scales', name: 'The Hall of Scales', x: 75, z: 110, r: 17, h: 3.2, square: true, dressed: 'scales' },
      { id: 'treasury', name: 'The Sealed Treasury', x: 31, z: 110, r: 9, h: 3.2, square: true, dressed: 'treasury' },
      { id: 'sanctum', name: 'The Sanctum of the Question', x: 75, z: 48, r: 24, h: 4.0, square: true, dressed: 'sanctum' },
      // The moon pool behind the Sphinx's dais.
      { id: 'mirror', name: 'The Sunken Mirror', x: 75, z: 14, r: 12, h: 4.0, square: true, pool: 8, dressed: 'mirror' },
    ],
    tunnels: [
      ['door', 'court', 4.0], ['court', 'linen', 3.4], ['court', 'pillars', 4.0], ['pillars', 'jars', 3.4],
      ['pillars', 'scales', 4.0], ['scales', 'treasury', 3.4], ['scales', 'sanctum', 4.2],
    ],
    spawn: { x: 75, z: 241 },
    gate: { x: 75, z: 253.4 },
    // [type, room, turn, out, watch]. A watch falls and returns together, and its hall's door stays up while any of it
    // stands (src/data/greatSphinx.js).
    posts: [
      ['tombjackal', 'court', 4.0, 0.55, 1], ['tombjackal', 'court', 5.4, 0.55, 1], ['tombjackal', 'court', 4.7, 0.15, 1],
      ['embalmer', 'court', 3.6, 0.8, 1], ['embalmer', 'court', 5.8, 0.8, 1],
      ['tombjackal', 'linen', 2.6, 0.4, 1], ['embalmer', 'linen', 3.8, 0.45, 1],
      ['tombjackal', 'pillars', 4.71, 0.3, 2], ['tombjackal', 'pillars', 3.9, 0.55, 2], ['tombjackal', 'pillars', 5.5, 0.55, 2], ['tombjackal', 'pillars', 1.6, 0.4, 2],
      ['embalmer', 'pillars', 3.4, 0.8, 2], ['embalmer', 'pillars', 6.0, 0.8, 2],
      ['tombjackal', 'jars', 5.6, 0.4, 2], ['embalmer', 'jars', 0.6, 0.4, 2],
      ['sunvizier', 'scales', 4.71, 0.35, 3], ['tombjackal', 'scales', 3.9, 0.5, 3], ['tombjackal', 'scales', 5.5, 0.5, 3], ['tombjackal', 'scales', 1.57, 0.45, 3],
      ['embalmer', 'scales', 3.4, 0.8, 3], ['embalmer', 'scales', 6.0, 0.8, 3],
      ['tombjackal', 'treasury', 2.7, 0.4, 3], ['tombjackal', 'treasury', 3.7, 0.4, 3],
      ['greatsphinx', 'sanctum', 0, 0],
    ],
    delay: 150,
    level: 90,
  },
  // The two grand instances, each of nine lesser bosses and a master (src/data/grandDens.js).
  orrery: ORRERY_DEN,
  sangrave: SANGRAVE_DEN,
  // Two more as large, under the lake and under the Temple of the Vine (src/data/greatDens.js).
  hollowmere: HOLLOWMERE_DEN,
  loomdeep: LOOMDEEP_DEN,
  // Noreldin's two for younger hunters, built the same way (src/data/lowDens.js).
  rimewake: RIMEWAKE_DEN,
  drycistern: CISTERN_DEN,
  // And Casindora's own two (src/data/lowCasDens.js).
  undercap: UNDERCAP_DEN,
  squibworks: SQUIBWORKS_DEN,
  // And the two between (src/data/midCasDens.js).
  carnival: CARNIVAL_DEN,
  storybook: STORYBOOK_DEN,
  // Gidra's three raids (src/data/gidraDens.js).
  prismvault: PRISM_DEN,
  jadecourt: JADE_DEN,
  bonechoir: BONE_DEN,
};

CAS_DENS.orrery.outer = lonelyDoor('fallen-sphere', 5);
CAS_DENS.sangrave.outer = lonelyDoor('sable-gatehouse', 5);
CAS_DENS.titanfold.outer = campDoor('oneye');
CAS_DENS.emberdeep.outer = campDoor('cindereye');
CAS_DENS.hellmaw.outer = lonelyDoor('broken-seal', -9);
CAS_DENS.riddletomb.outer = lonelyDoor('buried-sphinx', 6);
CAS_DENS.hollowmere.outer = lonelyDoor('drowned-road', -7);
CAS_DENS.loomdeep.outer = lonelyDoor('silent-well', -5);
CAS_DENS.undercap.outer = lonelyDoor('hollow-stump', -4);
CAS_DENS.squibworks.outer = lonelyDoor('powder-door', -5);
CAS_DENS.carnival.outer = lonelyDoor('torn-tent', -5);
CAS_DENS.storybook.outer = lonelyDoor('open-book', -4);
CAS_DENS.prismvault.outer = gidraDoor('cracked-brow');
CAS_DENS.jadecourt.outer = gidraDoor('cloud-stair');
CAS_DENS.bonechoir.outer = gidraDoor('open-throat');
CAS_DENS.blackrock.outer = blackrockDoor();
CAS_DENS.deeps.outer = durnhalDoor();
CAS_DENS.mine.outer = copperholdDoor();
CAS_DENS.sewers.outer = sewerDoor();

/** The first global ore-node index the Deep Mine's nodes use (see addRock in src/world/gatherSite.js). */
export const DEEP_MINE_ORE_BASE = 200;
/** How many of each ore stand in its gallery. */
export const ORES_PER_GALLERY = 4;

/* ------------------------------------------------------------ the plan ------------------------------------------------------------ */

const hash = (x, z, s = 0) => {
  let h = (Math.imul(Math.floor(x) | 0, 374761393) + Math.imul(Math.floor(z) | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth value noise in 0..1. */
export function denNoise(x, z, s = 0) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash(x0, z0, s);
  const b = hash(x0 + 1, z0, s);
  const c = hash(x0, z0 + 1, s);
  const d = hash(x0 + 1, z0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const roomById = (den, id) => den.rooms.find((r) => r.id === id);

/**
 * How far out a room's wall is in the direction of angle a: round rooms wobble, the sewer's square rooms and a
 * `box: [halfWidth, halfDepth]` do not. A square one may be longer than it is wide (`rx`, `rz`), and a cut one may have
 * any number of `sides`, `r` from the middle to each.
 */
function roomReach(room, dx, dz) {
  if (room.box) return Math.max(Math.abs(dx) / room.box[0], Math.abs(dz) / room.box[1]);
  if (room.square) return Math.max(Math.abs(dx) / (room.rx || room.r), Math.abs(dz) / (room.rz || room.r));
  const a = Math.atan2(dz, dx);
  if (room.sides) {
    const step = (Math.PI * 2) / room.sides;
    return (Math.hypot(dx, dz) * Math.cos(a - Math.round(a / step) * step)) / room.r;
  }
  const wob = 1 + (denNoise(Math.cos(a) * 2.2 + room.x, Math.sin(a) * 2.2 + room.z, 11) - 0.5) * 0.24;
  return Math.hypot(dx, dz) / (room.r * wob);
}

/**
 * A maze laid over a `box` room: `maze: { cell, wall, seed, loops, wander, clear }`, ways `cell - wall` wide between walls
 * `wall` thick, `loops` the share of dead ends opened into their neighbour, `wander` how far its walls stray from the
 * straight, `clear` [x, z, r] a round clearing. Every tunnel that reaches the box has a way in. Returns
 * (x, z) -> true where it is wall. The same maze on every screen and on the server.
 */
function layMaze(den, room) {
  const { cell, wall, seed = 1, loops = 0.3, wander = 0, clear } = room.maze;
  const [hw, hd] = room.box;
  const cols = Math.floor((hw * 2) / cell);
  const rows = Math.floor((hd * 2) / cell);
  const x0 = room.x - (cols * cell) / 2;
  const z0 = room.z - (rows * cell) / 2;
  const at = (c, r) => r * cols + c;
  const links = new Set();
  const join = (a, b) => links.add(a < b ? `${a}:${b}` : `${b}:${a}`);
  const joined = (a, b) => links.has(a < b ? `${a}:${b}` : `${b}:${a}`);
  const around = (c, r) => [[c, r - 1], [c + 1, r], [c, r + 1], [c - 1, r]].filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows);
  // Grown from the middle, always from the newest cell that still has an unvisited neighbour.
  const seen = new Set([at(cols >> 1, rows >> 1)]);
  const trail = [[cols >> 1, rows >> 1]];
  for (let n = 0; trail.length; n++) {
    const [c, r] = trail[trail.length - 1];
    const next = around(c, r).filter(([a, b]) => !seen.has(at(a, b)));
    if (!next.length) {
      trail.pop();
      continue;
    }
    const [a, b] = next[Math.floor(hash(c * 7 + n, r * 13 + n, seed) * next.length)];
    join(at(c, r), at(a, b));
    seen.add(at(a, b));
    trail.push([a, b]);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const near = around(c, r);
    const shut = near.filter(([a, b]) => !joined(at(c, r), at(a, b)));
    if (near.length - shut.length === 1 && shut.length && hash(c, r, seed + 5) < loops) join(at(c, r), at(...shut[Math.floor(hash(c, r, seed + 6) * shut.length)]));
  }
  // Where each tunnel comes in: the cell of the rim its line crosses.
  const doors = new Set();
  for (const [a, b] of den.tunnels) {
    if (a !== room.id && b !== room.id) continue;
    const o = roomById(den, a === room.id ? b : a);
    const dx = o.x - room.x;
    const dz = o.z - room.z;
    const k = Math.min(hw / Math.max(0.001, Math.abs(dx)), hd / Math.max(0.001, Math.abs(dz)));
    const c = Math.max(0, Math.min(cols - 1, Math.floor((room.x + dx * k - x0) / cell)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor((room.z + dz * k - z0) / cell)));
    doors.add(Math.abs(dx) * hd > Math.abs(dz) * hw ? `${dx > 0 ? cols : -1}:${r}` : `${c}:${dz > 0 ? rows : -1}`);
  }
  const way = (c, r, a, b) => (a < 0 || b < 0 || a >= cols || b >= rows ? doors.has(`${a}:${b}`) : joined(at(c, r), at(a, b)));
  return (px, pz) => {
    if (clear && Math.hypot(px - clear[0], pz - clear[1]) < clear[2]) return false;
    const x = px + (wander ? (denNoise(px * 0.21, pz * 0.21, seed + 8) - 0.5) * wander : 0) - x0;
    const z = pz + (wander ? (denNoise(px * 0.21, pz * 0.21, seed + 9) - 0.5) * wander : 0) - z0;
    const c = Math.max(0, Math.min(cols - 1, Math.floor(x / cell)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor(z / cell)));
    const u = x - c * cell;
    const v = z - r * cell;
    const e = wall / 2;
    const side = u < e ? -1 : u > cell - e ? 1 : 0;
    const end = v < e ? -1 : v > cell - e ? 1 : 0;
    if (side && end) return true;
    return side ? !way(c, r, c + side, r) : end ? !way(c, r, c, r + end) : false;
  };
}

/** How far a room reaches from its middle, at most. */
export const roomSpan = (r) => Math.max(r.r, r.rx || 0, r.rz || 0);

/** The line a tunnel is walked along: from the middle of one room to the middle of the other, by the bends in it. */
export const tunnelLine = (den, [a, b, , more]) => {
  const A = roomById(den, a);
  const B = roomById(den, b);
  return [[A.x, A.z], ...(more?.via || []), [B.x, B.z]];
};

/** Calls `fn(i)` for every cell of a map `W` by `D` inside a shape: { x, z, r }, { x, z, r0, r, a, w } (a stretch `w`
 * radians to either side of `a`) or { x, z, hw, hd, yaw }. */
function eachCell(shape, W, D, fn) {
  const far = shape.r ?? Math.hypot(shape.hw, shape.hd);
  const [s, c] = [Math.sin(shape.yaw || 0), Math.cos(shape.yaw || 0)];
  for (let z = Math.max(0, Math.floor(shape.z - far)); z <= Math.min(D - 1, Math.ceil(shape.z + far)); z++) {
    for (let x = Math.max(0, Math.floor(shape.x - far)); x <= Math.min(W - 1, Math.ceil(shape.x + far)); x++) {
      const dx = x + 0.5 - shape.x;
      const dz = z + 0.5 - shape.z;
      if (shape.r) {
        const d = Math.hypot(dx, dz);
        if (d > shape.r || d < (shape.r0 || 0)) continue;
        if (shape.w) {
          const off = Math.atan2(dz, dx) - shape.a;
          if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > shape.w) continue;
        }
      } else if (Math.abs(dx * c - dz * s) > shape.hw || Math.abs(dx * s + dz * c) > shape.hd) continue;
      fn(z * W + x);
    }
  }
}

const plans = new Map();
/** A cell or two that something built has cut off from the rest of the floor belongs to what cut it off. */
function fillNooks(den, open, block, W, D) {
  const seen = new Uint8Array(W * D);
  const todo = [Math.floor(den.spawn.z) * W + Math.floor(den.spawn.x)];
  seen[todo[0]] = 1;
  while (todo.length) {
    const i = todo.pop();
    for (const j of [i - 1, i + 1, i - W, i + W]) if (open[j] && !seen[j]) { seen[j] = 1; todo.push(j); }
  }
  for (let i = 0; i < W * D; i++) {
    if (!open[i] || seen[i]) continue;
    open[i] = 0;
    block[i] = block[i - 1] || block[i + 1] || block[i - W] || block[i + W];
  }
}

/**
 * The den's ground plan, made once: `open` (1 where a hunter can stand), `floor` (the floor level of every open or
 * near-open cell), `wet` (1 lake water, 2 lava, 3 sewer channel, 4 cistern pool, 5 a drop with no floor), `room` (the
 * index + 1 of the room a cell is in, 0 in tunnels and walls) and `hedge` (1 on a maze's walls).
 *
 * The dens of src/data/greatDens.js may also set down `hollows`, [wet, x, z, r] or [wet, x, z, halfWidth, halfDepth],
 * ground nobody can stand on, and `bridges`, [halfWidth, [x, z], [x, z], ...], and `islands`, [x, z, r], dry ground left
 * in them.
 *
 * Those of src/data/grandDens.js ask for more. A tunnel's fourth entry is { via, over }: the bends in
 * it, and how far to either side of it the floor has fallen away. `den.pits` are holes in the floor (`wet` 2, or 4
 * where `pool` is set), `den.decks` the ways across them, and `den.blocks` what stands on the floor and has to be
 * walked round ({ k, ...shape }). Their plan also has `deck` (1 on a way across) and `block` (the index + 1, in
 * `den.blockKinds`, of what stands on a cell).
 */
export function planDen(den) {
  if (plans.has(den.kind)) return plans.get(den.kind);
  const { w: W, d: D } = den;
  const open = new Uint8Array(W * D);
  const floor = new Float32Array(W * D).fill(-1);
  const wet = new Uint8Array(W * D);
  const room = new Uint8Array(W * D);
  const hedge = new Uint8Array(W * D);
  const mazes = den.rooms.map((r) => (r.maze ? layMaze(den, r) : null));
  const grand = !!(den.pits || den.decks || den.blocks);
  const deck = grand ? new Uint8Array(W * D) : null;
  const block = grand ? new Uint8Array(W * D) : null;
  // Every straight stretch of every tunnel, `from` metres along the whole of it.
  const tun = den.tunnels.flatMap((t) => {
    const [a, b, hw, more] = t;
    const line = tunnelLine(den, t);
    const total = line.slice(1).reduce((n, p, k) => n + Math.hypot(p[0] - line[k][0], p[1] - line[k][1]), 0);
    const over = more?.over || 0;
    const m = Math.max(hw, over) + 2;
    let from = 0;
    return line.slice(1).map((q, k) => {
      const p = line[k];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const seg = { A: roomById(den, a), B: roomById(den, b), p, q, L, from, total, hw, over, x0: Math.min(p[0], q[0]) - m, x1: Math.max(p[0], q[0]) + m, z0: Math.min(p[1], q[1]) - m, z1: Math.max(p[1], q[1]) + m };
      from += L;
      return seg;
    });
  });
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const px = x + 0.5;
      const pz = z + 0.5;
      // Rooms first: inside one, the floor is its level.
      let best = null;
      for (let k = 0; k < den.rooms.length; k++) {
        const r = den.rooms[k];
        const spanX = r.box ? r.box[0] : roomSpan(r) * 1.15;
        const spanZ = r.box ? r.box[1] : roomSpan(r) * 1.15;
        if (Math.abs(px - r.x) > spanX || Math.abs(pz - r.z) > spanZ) continue;
        const t = roomReach(r, px - r.x, pz - r.z);
        if (t <= 1 && (!best || t < best.t)) best = { r, t, k };
      }
      if (best) {
        const r = best.r;
        if (mazes[best.k]?.(px, pz)) {
          hedge[i] = 1;
          continue;
        }
        open[i] = 1;
        floor[i] = r.h;
        room[i] = best.k + 1;
        const dist = Math.hypot(px - r.x, pz - r.z);
        if (r.lake && dist < r.lake + (denNoise(px * 0.2, pz * 0.2, 3) - 0.5) * 3) wet[i] = 1;
        if (r.lava && dist < r.lava + (denNoise(px * 0.25, pz * 0.25, 4) - 0.5) * 3) wet[i] = 2;
        if (r.pool && Math.max(Math.abs(px - r.x), Math.abs(pz - r.z)) < r.pool) wet[i] = 4;
        continue;
      }
      // Tunnels: the floor eases from one room's level to the other's between their walls.
      for (const t of tun) {
        if (px < t.x0 || px > t.x1 || pz < t.z0 || pz > t.z1) continue;
        const [ax, az] = t.p;
        const dx = t.q[0] - ax;
        const dz = t.q[1] - az;
        const L = t.L;
        const s = Math.max(0, Math.min(L, ((px - ax) * dx + (pz - az) * dz) / L));
        const cx = ax + (dx / L) * s;
        const cz = az + (dz / L) * s;
        const off = Math.hypot(px - cx, pz - cz);
        const wob = den.theme === 'sewer' || den.hewn ? 0 : (denNoise(s * 0.12, t.hw * 7 + t.A.x, 5) - 0.5) * 1.6;
        if (off > Math.max(t.hw + wob, t.over)) continue;
        const edge = roomEdge(t.A, dx / L, dz / L);
        const k = Math.max(0, Math.min(1, (t.from + s - edge) / Math.max(1, t.total - edge - roomEdge(t.B, dx / L, dz / L))));
        const h = t.A.h + (t.B.h - t.A.h) * k;
        if (off > t.hw + wob) {
          // Beside a way over a drop: nothing to stand on.
          if (!open[i]) {
            floor[i] = h;
            wet[i] = 2;
          }
          continue;
        }
        if (!open[i] || h < floor[i]) floor[i] = h;
        open[i] = 1;
        if (t.over) deck[i] = 1;
        if (den.channel && off < den.channel) wet[i] = 3;
        else if (t.over || grand) wet[i] = 0;
      }
    }
  }
  if (grand) {
    for (const s of den.pits || []) eachCell(s, W, D, (i) => { if (open[i]) wet[i] = s.pool ? 4 : 2; });
    for (const s of den.decks || []) eachCell(s, W, D, (i) => { if (open[i] && wet[i]) { wet[i] = 0; deck[i] = 1; } });
    for (const s of den.blocks || []) eachCell(s, W, D, (i) => { if (open[i] && !wet[i]) { open[i] = 0; block[i] = den.blockKinds.indexOf(s.k) + 1; } });
  }
  layPits(den, { open, wet, W, D });
  // Water and lava cannot be stood in; the sewer's channel can (it is shallow).
  for (let i = 0; i < W * D; i++) if (wet[i] === 1 || wet[i] === 2 || wet[i] === 4 || wet[i] === 5) open[i] = 0;
  if (den.hollows) sinkLedges(den, { open, wet, W, D });
  if (grand) fillNooks(den, open, block, W, D);
  const plan = { open, floor, wet, room, hedge, deck, block, W, D };
  plans.set(den.kind, plan);
  return plan;
}

/** How far from its middle a room ends along the unit direction (nx, nz). */
function roomEdge(room, nx, nz) {
  return room.box ? Math.min(room.box[0] / Math.max(0.001, Math.abs(nx)), room.box[1] / Math.max(0.001, Math.abs(nz))) : room.r;
}

/** Slivers of floor a pit has cut off from the way in, between it and a wall, go down with it. */
function sinkLedges(den, { open, wet, W, D }) {
  const near = [1, -1, W, -W];
  const flood = (from, seen, ok) => {
    while (from.length) {
      const i = from.pop();
      for (const o of near) if (ok(i + o) && !seen[i + o]) { seen[i + o] = seen[i]; from.push(i + o); }
    }
  };
  const start = Math.floor(den.spawn.z) * W + Math.floor(den.spawn.x);
  const reached = new Uint8Array(W * D);
  reached[start] = 1;
  flood([start], reached, (i) => open[i]);
  // Each takes the kind of the pit beside it, spread in from its edge.
  const kind = new Uint8Array(W * D);
  const edge = [];
  for (let i = 0; i < W * D; i++) if (!open[i] && [1, 2, 5].includes(wet[i])) { kind[i] = wet[i]; edge.push(i); }
  flood(edge, kind, (i) => open[i] && !reached[i]);
  for (let i = 0; i < W * D; i++) if (open[i] && !reached[i]) { open[i] = 0; wet[i] = kind[i]; }
}

/** Sinks a den's `hollows` into its open floor, all but where its `bridges` cross them. */
function layPits(den, { open, wet, W, D }) {
  for (const [kind, x, z, r, hd] of den.hollows || []) {
    const hw = r + 1;
    const hz = (hd ?? r) + 1;
    for (let lz = Math.max(0, Math.floor(z - hz)); lz < Math.min(D, z + hz); lz++) for (let lx = Math.max(0, Math.floor(x - hw)); lx < Math.min(W, x + hw); lx++) {
      const i = lz * W + lx;
      const [px, pz] = [lx + 0.5, lz + 0.5];
      if (!open[i]) continue;
      const inside = hd === undefined ? Math.hypot(px - x, pz - z) < r + (denNoise(px * 0.23, pz * 0.23, 17) - 0.5) * 1.4 : Math.abs(px - x) < r && Math.abs(pz - z) < hd;
      if (!inside) continue;
      const over = (den.bridges || []).some(([half, ...pts]) => pts.some((a, k) => k && segmentDist(px, pz, pts[k - 1], a) < half));
      if (!over) wet[i] = kind;
    }
  }
  for (const [x, z, r] of den.islands || []) for (let lz = Math.floor(z - r); lz <= z + r; lz++) for (let lx = Math.floor(x - r); lx <= x + r; lx++) {
    if (Math.hypot(lx + 0.5 - x, lz + 0.5 - z) < r) wet[lz * W + lx] = 0;
  }
}
function segmentDist(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * k, pz - az - dz * k);
}

/** True for a world position inside the den's map. */
export function inCasDen(den, x, z) {
  return x >= den.ox && z >= den.oz && x < den.ox + den.w && z < den.oz + den.d;
}

/**
 * The instance cell under a world position, or null when (x, z) is not inside one.
 * `open` is ground a hunter or a monster can stand on (walls, lake, lava and cistern pools are closed).
 */
export function casDenCell(x, z) {
  for (const den of Object.values(CAS_DENS)) {
    if (!inCasDen(den, x, z)) continue;
    const P = planDen(den);
    const lx = Math.floor(x - den.ox);
    const lz = Math.floor(z - den.oz);
    if (lx < 0 || lz < 0 || lx >= P.W || lz >= P.D) return { den, open: false, floor: 2 };
    const i = lz * P.W + lx;
    return { den, open: P.open[i] === 1, floor: P.floor[i] >= 0 ? P.floor[i] : 2 };
  }
  return null;
}

/**
 * Whether a monster whose home is in a Casindora instance may stand at (x, z).
 * Null when the home is not in an instance (overworld and the older dens keep their own rules).
 */
export function casDenStep(homeX, homeZ, x, z) {
  const home = casDenCell(homeX, homeZ);
  if (!home) return null;
  const cell = casDenCell(x, z);
  return !!(cell && cell.den.kind === home.den.kind && cell.open);
}

/** Floor height under a world position (what monsters and the server stand on). */
export function casDenFloor(den, x, z) {
  const P = planDen(den);
  const lx = Math.floor(x - den.ox);
  const lz = Math.floor(z - den.oz);
  if (lx < 0 || lz < 0 || lx >= P.W || lz >= P.D) return 2;
  const f = P.floor[lz * P.W + lx];
  return f >= 0 ? f : 2;
}

/**
 * A spot in a room, in world coordinates: `turn` (radians round the room) and `out` (0 the middle, 1 its wall),
 * nudged to the nearest cell a hunter can stand on and that is not a tunnel mouth's middle.
 */
export function roomSpot(den, roomId, turn, out) {
  const P = planDen(den);
  const r = roomById(den, roomId);
  const want = { x: r.x + Math.cos(turn) * (r.rx || r.r) * out, z: r.z + Math.sin(turn) * (r.rz || r.r) * out };
  let best = null;
  for (let dz = -6; dz <= 6; dz++) {
    for (let dx = -6; dx <= 6; dx++) {
      const lx = Math.floor(want.x) + dx;
      const lz = Math.floor(want.z) + dz;
      if (lx < 1 || lz < 1 || lx >= P.W - 1 || lz >= P.D - 1) continue;
      let ok = true;
      for (let q = -1; q <= 1 && ok; q++) for (let p = -1; p <= 1 && ok; p++) if (!P.open[(lz + q) * P.W + lx + p] || P.wet[(lz + q) * P.W + lx + p] === 3) ok = false;
      if (!ok) continue;
      const d = Math.hypot(dx, dz);
      if (!best || d < best.d) best = { d, x: lx + 0.5, z: lz + 0.5 };
    }
  }
  const at = best || want;
  return { x: den.ox + at.x, z: den.oz + at.z };
}

/** The den's monster posts in world coordinates: { type, x, z, delay }, and `crew` where the den groups them. */
export function denPosts(den) {
  return den.posts.map(([type, roomId, turn, out, crew]) => ({ type, ...roomSpot(den, roomId, turn, out), delay: den.delays?.[type] ?? den.delay, ...(crew ? { crew } : {}) }));
}

/**
 * The Deep Mine's ore nodes, gallery by gallery, in world coordinates, each with its global index: four of each ore
 * round its gallery's wall, away from the tunnel mouths. The client builds rocks here and the server mirrors them.
 */
export function deepMineOres() {
  const den = CAS_DENS.mine;
  const out = [];
  let i = DEEP_MINE_ORE_BASE;
  const mouths = (room) => den.tunnels.filter(([a, b]) => a === room.id || b === room.id).map(([a, b]) => {
    const o = roomById(den, a === room.id ? b : a);
    return Math.atan2(o.z - room.z, o.x - room.x);
  });
  for (const room of den.rooms) {
    if (!room.ore) continue;
    const kinds = Array.isArray(room.ore) ? room.ore : [room.ore];
    const n = kinds.length * ORES_PER_GALLERY;
    const gaps = mouths(room);
    const angles = [];
    const wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v));
    // Even steps round the wall, skipping the tunnel mouths; a crowded gallery takes a tighter spacing.
    for (let spread = 1.6; angles.length < n && spread < 4; spread += 0.3) {
      angles.length = 0;
      for (let k = 0; angles.length < n && k < 720; k++) {
        const a = (k / 720) * Math.PI * 2 * 7.13 + room.x * 0.1;
        if (gaps.some((g) => Math.abs(wrap(a - g)) < 0.42)) continue;
        if (angles.some((b) => Math.abs(wrap(a - b)) < (Math.PI * 2) / (n * spread))) continue;
        angles.push(a);
      }
    }
    angles.forEach((a, k) => {
      const at = roomSpot(den, room.id, a, 0.74);
      out.push({ type: kinds[k % kinds.length], x: at.x, z: at.z, i: i++, room: room.id, cx: den.ox + room.x, cz: den.oz + room.z });
    });
  }
  return out;
}
