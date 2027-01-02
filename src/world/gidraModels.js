import { buildBigMushroom } from './mushrooms.js';
import * as T from './gidraTrees.js';
import * as P from './gidraGrowth.js';
import * as L from './gidraLandmarks.js';
import * as Prism from './prismProps.js';
import * as Jade from './jadeProps.js';
import * as Bone from './boneProps.js';

/**
 * Every model Gidra is dressed with, each list made the first time it is asked for. `warmGidra` makes them all, one list
 * at a time, while the crossing's card is up (world.js gidraSteps).
 */

const each = (seeds, fn) => () => seeds.map((s) => fn(s));
const PETALS = [0xf6b4ce, 0xffdde8, 0xea8fb2, 0xfff4f7];
const LEAVES = [0xd2451c, 0xf08a24, 0xa8301a, 0xffc24a];
const REEFS = [['branch', 'rose', 1.3], ['branch', 'flame', 1.0], ['fan', 'violet', 1.5], ['brain', 'sea', 0.9], ['pipes', 'flame', 1.1], ['fan', 'rose', 1.2], ['branch', 'white', 1.5], ['brain', 'rose', 0.8], ['pipes', 'violet', 1.3]];

const MAKE = {
  blossoms: () => [T.buildGidTree('blossom', 1), T.buildGidTree('blossom', 2), T.buildGidTree('blossomWhite', 1), T.buildGidTree('blossomDeep', 1), T.buildGidTree('blossom', 3), T.buildGidTree('blossomDeep', 2)],
  weepers: each([1, 2], T.buildWeeper),
  maples: () => [T.buildGidTree('scarlet', 1), T.buildGidTree('amber', 1), T.buildGidTree('scarlet', 2), T.buildGidTree('rust', 1), T.buildGidTree('amber', 2), T.buildGidTree('rust', 2)],
  rowans: each([1, 2], (s) => T.buildGidTree('rowan', s)),
  thorns: each([1, 2, 3], (s) => T.buildGidTree('thorn', s)),
  prismTrees: each([1, 2], T.buildPrismTree),
  towerCaps: () => [T.buildTowerCap(1, 'violet'), T.buildTowerCap(2, 'teal'), T.buildTowerCap(3, 'rose'), T.buildTowerCap(4, 'indigo'), T.buildTowerCap(5, 'violet'), T.buildTowerCap(6, 'teal')],
  midCaps: () => [buildBigMushroom(21, 'purple'), buildBigMushroom(22, 'blue'), buildBigMushroom(23, 'pink')],
  glowCaps: () => [P.buildGlowCaps(1), P.buildGlowCaps(2), P.buildGlowCaps(3, [0x6a2aa0, 0xa85ce0, 0xe8c0ff])],
  glowBlooms: () => [P.buildGlowBloom(1), P.buildGlowBloom(2, 0xc49aff), P.buildGlowBloom(3, 0x8ad8ff)],
  caveGrass: each([1, 2, 3], (s) => P.buildBlades(s, { tones: [0x2c2a58, [0x4a8c9c, 0x6a5ab8, 0x3f9a8c][s - 1]], n: 14, h: [0.3, 0.6] })),
  prisms: () => [P.buildPrisms(1, 'lilac', 1.5), P.buildPrisms(2, 'ice', 1.2), P.buildPrisms(3, 'rose', 1.3), P.buildPrisms(4, 'lilac', 2.1)],
  bigPrisms: () => [P.buildPrisms(11, 'lilac', 5.6, 9), P.buildPrisms(12, 'ice', 4.6, 8), P.buildPrisms(13, 'lilac', 7.4, 10)],
  shards: each([1, 2, 3], P.buildShardGrass),
  lilacGrass: each([1, 2], (s) => P.buildBlades(s + 20, { tones: [0x6a5a9c, s === 1 ? 0xb8a4e8 : 0xd6b8ec], n: 15, h: [0.24, 0.5] })),
  bamboo: () => [P.buildBamboo(1, 7.5, 10), P.buildBamboo(2, 6, 9), P.buildBamboo(3, 9, 11)],
  bambooYoung: () => [P.buildBamboo(7, 2.6, 7), P.buildBamboo(8, 1.9, 6)],
  karst: () => [P.buildKarstRock(1, 2.3), P.buildKarstRock(2, 3.4), P.buildKarstRock(3, 1.3), P.buildKarstRock(4, 5.2)],
  sinter: () => [P.buildSinter(1, 0.9), P.buildSinter(2, 1.4), P.buildSinter(3, 0.6)],
  springGrass: each([1, 2], (s) => P.buildBlades(s + 30, { tones: [0xb0904c, s === 1 ? 0xe8c878 : 0xd89a58], n: 13, h: [0.24, 0.5] })),
  basalt: () => [P.buildBasalt(1, 1.6, 12), P.buildBasalt(2, 2.8, 15, { turf: true }), P.buildBasalt(3, 0.8, 8), P.buildBasalt(4, 4.4, 17)],
  seaGrass: each([1, 2, 3], (s) => P.buildBlades(s + 40, { tones: [0x3c6a3a, 0x86ac5a], n: 18, h: [0.3, 0.62], wind: 1 })),
  goldGrass: () => [1, 2, 3, 4].map((s) => P.buildBlades(s + 50, { tones: [0x9a7a30, [0xe2bc58, 0xd0a444, 0xf0d27c, 0xc8b04c][s - 1]], n: 20, h: [0.6, 1.25], spread: 0.46, droop: 0.5, seedHead: 0xe8c878, wind: s % 2 })),
  termites: each([1, 2], P.buildTermites),
  balanced: each([1, 2], P.buildBalanced),
  moorGrass: each([1, 2], (s) => P.buildBlades(s + 60, { tones: [0x6c6434, s === 1 ? 0xb4a85c : 0x94a056], n: 18, h: [0.34, 0.72], wind: 1 })),
  heather: () => [P.buildHeather(1), P.buildHeather(2), P.buildHeather(3, [0xb45aa0, 0xd07cba, 0xecb0dc])],
  gorse: () => [P.buildHeather(5, [0xf0b81c, 0xffd23e, 0xffe680], [0x3a5a2a, 0x547438])],
  tors: () => [P.buildTor(1, 5, 1.5), P.buildTor(2, 4, 1.1), P.buildTor(3, 7, 1.9), P.buildTor(4, 2, 1.2)],
  ribs: () => [P.buildGreatBone(1, 'rib'), P.buildGreatBone(2, 'rib'), P.buildGreatBone(3, 'tusk')],
  spines: () => [P.buildGreatBone(4, 'spine')],
  bones: () => [P.buildGreatBone(5, 'loose'), P.buildGreatBone(6, 'loose')],
  boneGrass: each([1, 2], (s) => P.buildBlades(s + 70, { tones: [0x9c8c5c, 0xd8c890], n: 15, h: [0.4, 0.86], droop: 0.1, wind: 1 })),
  corals: () => REEFS.map(([k, h, s], i) => P.buildCoral(i + 1, k, h, s)),
  conch: each([1, 2], P.buildConch),
  petals: each([1, 2, 3], (s) => P.buildLitter(s, PETALS, { n: 30, r: 1.5 })),
  leaves: each([1, 2, 3], (s) => P.buildLitter(s + 9, LEAVES, { n: 26, r: 1.4, size: 0.1 })),
  softGrass: each([1, 2, 3], (s) => P.buildBlades(s + 80, { tones: [0x4c8a3c, 0x9ccc62], n: 17, h: [0.24, 0.5] })),
  jadeGrass: each([1, 2, 3], (s) => P.buildBlades(s + 90, { tones: [0x1f6a48, 0x62b47c], n: 17, h: [0.28, 0.6] })),
  rustGrass: each([1, 2], (s) => P.buildBlades(s + 100, { tones: [0x8a5a24, 0xd89c44], n: 16, h: [0.26, 0.58] })),
  alpGrass: each([1, 2], (s) => P.buildBlades(s + 110, { tones: [0x4a7a54, 0x9cc08a], n: 16, h: [0.18, 0.38] })),
  // The landmarks.
  heartstone: () => [L.buildHeartstone()],
  firstPrism: () => [L.buildFirstPrism()],
  emberKing: () => [T.buildEmberKing()],
  jadeGate: () => [L.buildJadeGate()],
  oldBreath: () => [L.buildOldBreath()],
  motherCap: () => [T.buildMotherCap()],
  anvil: () => [L.buildAnvil()],
  greatBaobab: () => [T.buildGreatBaobab()],
  hydraSkull: () => [L.buildHydraSkull()],
  longRibs: () => [L.buildLongRibs()],
  leaningTors: () => [L.buildLeaningTors()],
  coralThrone: () => [L.buildCoralThrone()],
  throneCorals: () => L.throneCorals(),
  brideTree: () => [T.buildBrideTree()],
  // The ways into the three raids, and what is set about them: some of what stands inside each has got out.
  crackedBrow: () => [L.buildCrackedBrow()],
  cloudStair: () => [L.buildCloudStair()],
  openThroat: () => [L.buildOpenThroat()],
  raidPrisms: () => [0, 1, 2, 3, 5, 6].map((hue, k) => Prism.buildCluster(k + 1, hue, 1.5)),
  raidStones: () => [Prism.buildSplitStone(1, 0), Prism.buildSplitStone(2, 0)],
  raidLions: () => [1, 2].map((s) => Jade.buildStoneLion(s)),
  raidLanterns: () => [1, 2].map((s) => Jade.buildLanternPost(s)),
  raidBanners: () => [Jade.buildCourtBanner(1), Jade.buildCourtBanner(3)],
  raidBlossom: () => [Jade.buildPeachTree(1), Jade.buildPeachTree(3)],
  raidWhale: () => [Bone.buildWhaleSkull(2)],
  raidBells: () => [Bone.buildBoneBell(1)],
  raidCoral: () => [0, 1, 2, 3, 4].map((kind) => Bone.buildCoral(kind + 2, kind, 1.1)),
  raidGraves: () => [1, 2, 3].map((s) => Bone.buildHeadstone(s)),
};

const made = {};
export const GIDRA_MODELS = {};
for (const [name, make] of Object.entries(MAKE)) Object.defineProperty(GIDRA_MODELS, name, { enumerable: true, get: () => (made[name] ||= make()) });

/** Make every list, yielding after each: [how much is done, 0 to 1]. */
export function* warmGidra() {
  const names = Object.keys(MAKE);
  for (let k = 0; k < names.length; k++) {
    void GIDRA_MODELS[names[k]];
    yield (k + 1) / names.length;
  }
}
