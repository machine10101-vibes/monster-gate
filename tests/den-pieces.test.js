import test from 'node:test';
import assert from 'node:assert/strict';
import { sound } from './support/geometry.js';

/**
 * The pieces that furnish the dens, den by den: { builder: [how it is asked for in the den, …] }. `loose` names those with
 * blades of grass, cloth or feathers in them, which take the light of both sides.
 */
const DENS = {
  skyrendProps: {
    loose: /Thrift|Feather|Nest|Scorch/,
    pieces: {
      buildChalkArch: [[1], [2]], buildSpire: [[0, 2.2], [1, 1.9]], buildStack: [[1, 62, 8], [2, 54, 7]], buildSeaArch: [[1]], buildFallenBlock: [[]], buildThrift: [[]],
      buildFeather: [[]], buildWindFeather: [[]], buildNestLedge: [[1], [2]], buildPerchNest: [[]], buildGreatNest: [[]], buildBannerPole: [[1], [2]], buildGalleryRod: [[]],
      buildBrazier: [[]], buildSplitOak: [[3]], buildCairn: [[2]], buildScorch: [[4]], buildStrike: [[3]],
    },
  },
  craterProps: {
    pieces: {
      buildSpoutCone: [[1], [2]], buildClawBowl: [[1]], buildEmberClutch: [[1]], buildFumarole: [[1], [2]], buildFallenHunter: [[1], [2], [3]], buildPillows: [[1], [2]],
      buildShoreCrust: [[1], [2]], buildDragonRibs: [[2]], buildTalon: [[1, 12.5]], buildNestWall: [[1]], buildMoltenHoard: [[1]], buildShedScales: [[1], [2]],
      buildScoriaOutcrop: [[1], [2], [3]], buildFrozenDrip: [[1], [2]], buildTubeArch: [[4.5, 1]], buildRibArch: [[5, 8.4, 1]], buildSkullGate: [[4.8]],
    },
  },
  hollowProps: {
    loose: /Agave|DigCamp/,
    pieces: {
      buildAmberCluster: [[1], [2, {n: 7, tall: 22}]], buildVeinHeart: [[]], buildWindPillar: [[1, 2.5, 13]], buildShedCase: [[1]], buildEggClutch: [[1], [2]],
      buildScarabStele: [[1], [2]], buildRoofSlab: [[1], [2]], buildShellShards: [[1], [2]], buildAgave: [[1], [2]], buildBeastRibs: [[2]], buildDigCamp: [[1]],
      buildSandHeap: [[1], [2]], buildSandOutcrop: [[1], [2], [3]], buildDryRoots: [[1], [2]], buildBurrowMouth: [[1, true], [2]], buildTuskArch: [[4.5, 1]],
    },
  },
  belfryProps: {
    pieces: {
      buildWreck: [[1], [2], [3]],
      buildPier: [[1, 62, [[0, 5.6], [1.571, 4.4], [3.142, 2.6], [4.712, 1.6]]], [2, 46, [], true], [3, 62, [[0, 3.4], [1.571, 2.2], [3.142, 3.6], [4.712, 5]]], [4, 34, [], true], [5, 62, [[0, 6.2], [1.571, 1.6], [3.142, 2], [4.712, 3.4]]]],
      buildPew: [[1], [2], [3]], buildLancet: [[1], [2], [3], [4], [5], [6]], buildSaint: [[1], [2], [3], [4]], buildEastWindow: [[1]], buildAltar: [[1]],
      buildOrgan: [[1]], buildProw: [[1]], buildTomb: [[1], [2]], buildRubble: [[1], [2], [3]], buildFallenBell: [[1]], buildChandelier: [[1]],
      buildVotive: [[1], [2], [3]], buildStormLamp: [[1], [2]], buildBellFrame: [[1], [2]], buildPots: [[1], [2], [3]], buildAnchor: [[1]], buildNetRack: [[1], [2]],
      buildKeelArch: [[4.6, 1], [5.4, 2], [6.2, 3]], buildJawArch: [[4.6, 1], [5.4, 2]], buildPortal: [[5.6, 1], [6.4, 2]],
    },
  },
  barrowProps: {
    pieces: {
      buildTrilithon: [[3.8, 1], [4.6, 2], [5.6, 3]], buildStandingStone: [[1, 30], [2, 36], [3, 33], [4, 28], [5, 34], [11, 52], [12, 58], [13, 46]],
      buildRingStone: [[1], [2], [3]], buildFallenStone: [[1], [2]], buildBarrowGuardian: [[1], [2]], buildKingBier: [[1], [2]], buildBoneNiche: [[1], [2], [3]],
      buildGraveShip: [[1]], buildStagTotem: [[1], [2]], buildSkullHeap: [[1], [2], [3]], buildCandleStone: [[1], [2], [3]], buildHoundBed: [[1], [2]],
      buildGraveSwords: [[1], [2], [3]], buildGraveMound: [[1], [2], [7]], buildBarrowOutcrop: [[1], [2], [3], [4], [5]], buildBarrowRoots: [[1], [2], [3]],
      buildHerdRibs: [[1]], buildShroud: [[1], [2], [3]], buildCairnThrone: [[]],
    },
  },
  gorgeProps: {
    loose: /Cycad|Horsetails|Nest|RibArch|GreatRib|HornSkull|BonePile/,
    pieces: {
      buildRibArch: [[1], [2]], buildNest: [[1], [2], [3]], buildAmber: [[1], [2], [3]], buildCycad: [[1], [2], [3]], buildHorsetails: [[1], [2], [3]],
      buildHornSkull: [[1], [2]], buildBonePile: [[1], [2]], buildGreatRib: [[1], [2]],
    },
  },
  darksycleProps: {
    loose: /RootFall/,
    pieces: {
      buildShedBlade: [[1], [2], [3]], buildDuskCluster: [[1], [2, { n: 7, tall: 22 }], [3, { cold: true }], [4, { n: 5, tall: 24, cold: true }]], buildHornArch: [[4.4, 1], [6.2, 3], [8, 5]], buildClawMarks: [[1], [2]],
      buildGloamcaps: [[1], [2], [3, false], [4, false]], buildDragonRibs: [[1]], buildDragonSkull: [[1]], buildDuskEggs: [[1]], buildFallenHunter: [[1]], buildLairColumn: [[1, 1.7, 15], [2, 1.7, 17], [3, 1.5, 15], [4, 1.5, 17]],
      buildOutcrop: [[1], [2], [3], [4], [5], [6]], buildRootFall: [[1], [2], [3]], buildMoonCleft: [[4.6]],
    },
  },
  nestProps: {
    loose: /NestRun|Uproot|ClutchEgg|HornGate|CloudPine|Lantern|FlagPole|Outcrop|VineFall|OldBones|ClawStone|Litter|Flowers/,
    pieces: {
      buildNestRun: [[1], [2], [3]], buildUproot: [[1], [2], [3]], buildClutchEgg: [[1, 0], [2, 1], [3, 2], [4, 3]], buildHornGate: [[5, 1], [6.4]],
      buildCloudPine: [[1], [2, 6], [3, 5.4], [5, 4.4]], buildStoneLantern: [[1], [2]], buildFlagPole: [[1], [2]], buildAlpineOutcrop: [[1], [2], [3], [4], [5]],
      buildVineFall: [[1], [2], [3], [4]], buildOldBones: [[1], [2]], buildClawStone: [[1], [2]], buildDragonLitter: [[1], [2], [3]],
      buildAlpineFlowers: [[1, 0], [2, 1], [3, 2], [4, 0], [5, 1]], buildFarPeak: [[1], [2], [3]],
    },
  },
  hollowmereProps: {
    pieces: {
      buildPillar: [[1], [2], [3, 9, 3.4], [4, 9, 1.8], [5, 9, 5]], buildButtress: [[1], [2], [3]], buildWindow: [[0], [1], [2]], buildBanner: [[1], [2], [3], [4]],
      buildCandles: [[1], [2], [3]], buildSconce: [[]], buildFallenWheel: [[1], [2]], buildRubble: [[1, 1.3], [2, 1.6], [3, 1.9], [2, 1.4]], buildScraps: [[1], [2], [3]],
      buildGateTower: [[1], [2]], buildKeystone: [[]], buildPortcullis: [[6.7, 6], [8.7, 6]], buildBridgePier: [[1, 4], [2, 4], [1, 6], [2, 6], [3, 6]],
      buildHeadstone: [[1], [2], [3], [4], [5], [6], [7], [8], [9], [10]], buildStatue: [[1], [2]], buildLampPost: [[]], buildMausoleum: [[1], [2]],
      buildTomb: [[1], [2]], buildBoneShelf: [[1], [2], [3]], buildDeadTree: [[1, 6], [2, 7], [3, 8]], buildRailing: [[1], [2], [3]], buildOpenGrave: [[1], [2]],
      buildCoach: [[]], buildWreck: [[1], [2]], buildReeds: [[1], [2], [3]], buildRoseBush: [[1, 0.7], [2, 0.7], [3, 0.7]], buildTopiary: [[0], [1], [2]],
      buildFountain: [[]], buildStall: [[1], [2], [3]], buildFeeder: [[1], [2]], buildGallows: [[]], buildGibbet: [[1], [2], [3]], buildBlock: [[1], [2]],
      buildPillory: [[]], buildFeastTable: [[1], [2], [3]], buildChair: [[]], buildHearth: [[]], buildPortrait: [[1], [2], [3], [4], [5], [6], [7], [8]],
      buildMirror: [[1], [2]], buildBookcase: [[1], [2], [3], [4]], buildLectern: [[]], buildBookPile: [[1], [2], [3]], buildOrrery: [[]], buildBath: [[1], [2]],
      buildSpout: [[]], buildUrns: [[1], [2]], buildBattlement: [[1], [2]], buildBallista: [[]], buildWeaponRack: [[1], [2], [3]], buildArmorStand: [[1], [2]],
      buildForge: [[]], buildSickbed: [[1], [2]], buildScreen: [[1], [2]], buildBench: [[1], [2], [3]], buildStitchTable: [[1], [2]], buildHookRail: [[1], [2], [3]],
      buildReels: [[1], [2]], buildPew: [[1], [2], [3]], buildAltar: [[]], buildOrgan: [[]], buildThrone: [[]], buildStake: [[1], [2]],
    },
  },
  denLifeProps: {
    pieces: {
      buildStalagmite: [[1, 0x3a3a40, 0x8a8a94], [2, 0x3a3a40, 0x8a8a94], [3, 0x3a3a40, 0x8a8a94]], buildPebbles: [[1, 0x3a3a40, 0x8a8a94], [2, 0x3a3a40, 0x8a8a94]],
      buildCandles: [[1], [2]], buildCoral: [[0], [1], [2]], buildShells: [[1], [2]], buildCoinHeap: [[1], [2]], buildBat: [[]], buildGull: [[]],
      buildJelly: [[0], [1], [2]], buildFish: [[]],
    },
  },
  cavernProps: {
    pieces: {
      buildGlowcap: [[1, 0], [2, 1], [3, 2]], buildCrystalCluster: [[1, 0], [2, 1], [3, 2]], buildDrain: [[1], [2], [3]], buildCisternPier: [[1], [2], [3]],
      buildPitPost: [[1], [2], [3]], buildPitCap: [[1, 5.6], [2, 6.4], [3, 6.4]], buildPitLamp: [[1]],
    },
  },
  delveProps: {
    pieces: {
      buildDelvePillar: [[13, 6.5, 1.5], [14, 7, 1.5], [16, 8, 1.5], [20, 10, 1.9]], buildWarBanner: [[5, 5.2], [6, 6], [7, 7]], buildPenCage: [[0], [1], [2], [3]],
      buildDelveAnvil: [[1]], buildCrucible: [[1]], buildDelveSlag: [[1], [2], [3]], buildDelveRack: [[1], [2]], buildBarricade: [[1], [2], [3]],
      buildDelveGate: [[1, 7.4], [2, 7.8]], buildDelveGrille: [[7.4]], buildFurnace: [[true, 1], [true, 0.72], [false, 1], [false, 0.72]],
      buildDelveRelief: [['pens'], ['armoury'], ['watch']], buildSpillway: [[14, 2.3], [8, 1.45]], buildFoundryStack: [[1, 9], [2, 15], [4, 12]], buildBlackThrone: [[]], buildWardStone: [[]],
    },
  },
  velthraProps: {
    pieces: {
      buildRootArch: [[1], [2]], buildVaultRib: [[1], [2]], buildRootColumn: [[1, 2.2], [2, 1.9]], buildWallRoot: [[1, 4.6], [2, 5.6], [3, 6.6]],
      buildRootFringe: [[1], [2], [3], [4]], buildThrone: [[]], buildSapPool: [[3.2, 7], [1.4, 3]],
    },
  },
  mushrooms: {
    pieces: { buildMushroom: [[1], [2, 'brown'], [3, 'purple'], [4, 'glow']], buildBigMushroom: [[1], [2, 'pink'], [3, 'purple'], [4, 'blue']] },
  },
  iceProps: {
    pieces: { buildIcePillar: [[1], [2]], buildIcicleFringe: [[1], [2], [3]], buildIceThrone: [[]], buildFrostBrazier: [[]], buildFrozenBlock: [[1], [2]], buildIceFall: [[1], [2], [3]] },
  },
  loomProps: {
    pieces: {
      buildRootPillar: [[1], [2], [3]], buildWoundPillar: [[1], [2], [1, 9], [2, 7]], buildRootWall: [[1], [2], [3], [4]], buildWeb: [[1], [2], [3], [4]],
      buildCocoon: [[1], [2], [3], [4]], buildHungBundles: [[1], [2], [3]], buildEggs: [[1], [2], [3]], buildShrooms: [[1], [2], [3], [4], [5], [6], [6, 2.6]],
      buildFern: [[1], [2], [3]], buildLint: [[1], [2], [3], [4]], buildTempleBlocks: [[1], [2], [3]], buildIdol: [[1], [2]], buildSilkLamp: [[1], [2]],
      buildAmber: [[1], [2], [3], [4]], buildAmberTeeth: [[1], [2], [3]], buildShell: [[1], [2]], buildReapedGrass: [[1], [2], [3]], buildStook: [[1], [2]],
      buildScythes: [[1], [2]], buildRopePost: [[3], [6], [9]], buildAnchor: [[1], [2]], buildSkep: [[1], [2, 1.2], [3, 0.8]], buildComb: [[1], [2], [3]],
      buildHoneyTable: [[1]], buildPaperNest: [[1], [2], [3]], buildPaperComb: [[1], [2]], buildMoonstone: [[1], [2], [3]], buildPupae: [[1], [2], [3]],
      buildLily: [[1], [2]], buildMoult: [[1], [2, 1.4], [3, 0.7]], buildRemains: [[1], [2], [3]], buildLarderJars: [[1], [2], [3]], buildTangle: [[1], [2], [3]],
      buildSilkArch: [[1], [2]], buildCell: [[1], [2], [3]], buildHammock: [[1], [2]], buildWheel: [[]], buildSpindles: [[1], [2], [3], [4]], buildVats: [[1], [2], [3]],
      buildBales: [[1], [2], [3]], buildGateRoot: [[1], [2]], buildSpiderSign: [[]], buildCurtain: [[1, 12.8], [2, 12.8]], buildLoom: [[]], buildWellHead: [[]],
      buildPrayerPost: [[1], [2], [3]], buildSilkFall: [[1], [2], [3]], buildLoomShoulder: [[1], [2], [3]],
    },
  },
  orreryProps: {
    pieces: {
      buildAnchor: [[]], buildArm: [[2], [3.1], [4.3]], buildAxis: [[]], buildBentRing: [[4.6, 1], [3.4, 3]], buildBollard: [[9], [6]], buildBridge: [[9], [1]], buildBrink: [[1, 9], [2, 9], [3, 9], [4, 9]],
      buildBay: [['window', 7.8, 9, 1], ['dial', 7.8, 9, 1], ['cog', 7.8, 9, 2], ['grille', 7.8, 9, 3], ['pipes', 7.8, 9, 4], ['plain', 2.8, 9, 1], ['pipes', 6.55, 4, 2], ['window', 7.8, 7, 2], ['cog', 6.55, 1, 1], ['plain', 7.8, 3, 3]],
      buildBucketWheel: [[]], buildCasks: [[]], buildChain: [[]], buildClockCase: [[1, 9], [2, 9], [3, 9], [4, 9]], buildCoil: [[0], [1], [2]], buildColumn: [[7.8, 9], [2.8, 9], [7.8, 1]], buildCrack: [[]], buildCrater: [[15.4]],
      buildDraft: [[]], buildEscapeFrame: [[9]], buildEscapeWheel: [[]], buildFallenSphere: [[]], buildFloat: [[]], buildFootbridge: [[4, 2.6], [4, 1.6]], buildGear: [[12], [16, { t: 0.3, spokes: 5 }]],
      buildGlobe: [[0], [1], [2], [3], [4], [5], [0, false], [1, false], [3, false]], buildGreat: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8]], buildGreatRing: [[]],
      buildJamb: [[7.8, 9], [2.8, 9], [7.8, 6]], buildLamp: [[9], [4]], buildLeg: [[6]], buildMainspring: [[]], buildManePillar: [[1], [2], [3]], buildOrbit: [[5, 0], [7.6, 1], [10.4, 2]], buildPan: [[0], [1]],
      buildPatternRack: [[1], [2]], buildPendulum: [[]], buildPlinth: [[9], [0], [4]], buildRail: [[1]], buildRib: [[7.8, 9], [2.8, 9], [7.8, 4], [7.8, 7]], buildRibbon: [[]], buildSconce: [[9], [6]],
      buildShell: [[1, 3], [2, 2.2], [3, 3.6]], buildSpringRack: [[1], [2], [3]], buildStandard: [[0]], buildStar: [[1, 2], [2, 2], [3, 2]], buildStarGlass: [[1], [2], [3]], buildSun: [[]],
      buildSunPylon: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8]], buildTank: [[10]], buildThing: Array.from({ length: 27 }, (_, k) => [Math.floor(k / 3), k % 3, Math.floor(k / 3)]),
      buildTurf: [[1, 4.6], [2, 3.8], [3, 5.2]], buildTwin: [[true], [false]], buildWardHoop: [[5.1, 0], [5.1, 6]], buildWardLeaf: [[0, 0], [1, 0], [2, 0]],
      buildWardPost: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8]], buildWaterClock: [[9]], buildWheel: [[0], [1], [2], [3], [4], [5], [6], [7], [8]], buildWorkbench: [[0], [1], [2], [3], [4]],
    },
  },
  seaProps: {
    loose: /Kelp|WeedFall|Wrack/,
    pieces: {
      buildSeaStack: [[1], [2, 31], [3, 21]], buildSeaOutcrop: [[1], [2], [3], [4], [5], [6]], buildSeaCrystal: [[1], [2, { n: 7, tall: 21 }], [3, { n: 5, tall: 31 }]],
      buildWeedFall: [[1], [2], [3]], buildDripstone: [[1], [2]], buildStaghorn: [[1, 0], [2, 1], [3, 2], [4, 3], [5, 0, 30]], buildSeaFan: [[1, 1], [2, 0], [3, 3], [4, 2]],
      buildTubeSponge: [[1, 3], [2, 2], [3, 1]], buildBrainCoral: [[1], [2, 0], [3, 1]], buildAnemoneBed: [[1, 0], [2, 1], [3, 3], [4, 2]], buildKelp: [[1], [2, 46], [3, 58]],
      buildWrack: [[1], [2]], buildGiantClam: [[1], [2]], buildNautilus: [[1], [2]], buildShellLitter: [[1], [2], [3], [4]],
    },
  },
  tideProps: {
    pieces: {
      buildDragonArch: [[5.2, 1], [5.6, 2], [6, 3]], buildDragonSpout: [[1]], buildSerpentLamp: [[1], [3]], buildKerb: [[1], [2], [3], [4]],
      buildTideColumn: [[1, 52], [2, 40, true], [3, 26, true]], buildFallenColumn: [[1]], buildTideStone: [[1], [2]], buildFallenKing: [[1]],
      buildKingsTrident: [[1]], buildTideHeart: [[]], buildSunkenHoard: [[1], [2]],
    },
  },
  castleProps: {
    pieces: {
      buildPier: [[1, 2, 2, 6.8], [1, 3, 2, 7.4], [1, 3, 3, 8.6], [5, 3, 2, 2.9, { lit: false }], [6, 2.8, 2.8, 8.6, { ribs: 0.7 }]], buildPlinth: [[2, 2], [2.8, 2.8]],
      buildColumn: [[1, 0.76, 6], [2, 0.76, 6], [3, 0.76, 6]],
      buildHedge: [[1, 2, 2, 2.32], [2, 2, 2, 2.2], [3, 2, 2, 2.32], [4, 1, 2, 2.2, 5], [5, 1, 2, 2.2, 5], [6, 1, 2, 2.2, 5], [7, 1, 1, 2.2, 4]],
      buildTopiary: [[1, 2], [2, 1.8, 2.6]], buildRoseArch: [[1, 4], [2, 5], [1, 3]], buildFeast: [[0], [1], [2], [3]], buildTableHead: [[1]],
      buildCandles: [[1], [2, 7, 0.8], [3]], buildCandelabrum: [[1], [2]], buildSconce: [[1]], buildWheel: [[1, 1.5], [1, 1.7]], buildCrystal: [[1, 2.4]], buildShaft: [[1, 5.8]],
      buildLancet: [[0, 1, 5], [0, 2, 5], [1, 1, 5], [1, 2, 5], [1, 3, 5], [1, 1, 5.4], [2, 1, 5], [0, 1, 4.4]],
      buildBanner: [[0, 1], [0, 2, 1.7, 4.4], [1, 4, 1.7, 4], [2, 5, 2.1, 5.6], [3, 2, 1.7, 4.4], [3, 1, 1.3, 2.8], [0, 6, 1.7, 5.4]], buildTapestry: [[0], [1]],
      buildPortrait: [[24], [27], [31], [33], [35], [37], [25], [28]], buildGlass: [[1, 1.5, 4.6], [0, 1.4, 4.4], [2, 1.4, 4], [3, 1.4, 4.4]],
      buildDrapes: [[3.2, 6], [3.2, 5.4], [2, 5]], buildArmour: [[1], [2]], buildHearth: [[7, 1], [7, 2]], buildStatue: [[0], [1], [2], [3]], buildDeadTree: [[1, 5]],
      buildHorse: [[1]], buildCoach: [[1]], buildLanternPost: [[1]], buildBrazier: [[1]], buildKerb: [[0, 1], [1, 1], [2, 1]], buildFallen: [[1], [2, 1.6], [2], [1, 1.7]],
      buildBriar: [[1], [2, 2, 2.2], [4, 2.4, 2.6]], buildPen: [[1, 2, 5], [2, 2, 5]], buildRun: [[1], [2]], buildStraw: [[1, 1.7], [2, 1.7]], buildBones: [[1], [2]],
      buildStalls: [[0], [1]], buildHorseHead: [[0], [1]], buildHay: [[1], [2]], buildTack: [[1], [2]], buildButcher: [[0], [1], [2]], buildHookRail: [[1], [2]],
      buildCasks: [[0, 0], [1, 3], [0, 5]], buildIce: [[1], [2], [3]], buildHide: [[1], [4], [7]], buildShelves: [[0], [1], [2], [3]], buildBench: [[0], [1], [2], [3]],
      buildRange: [[1]], buildPans: [[1], [2]], buildPew: [[1, 2], [2, 2]], buildAltar: [[1]], buildRoseWindow: [[2.7]], buildCenser: [[3.4]], buildVotives: [[1], [2], [3]],
      buildSkulls: [[1], [2], [0]], buildBoneHeap: [[1], [2]], buildBoneLamp: [[1]], buildTomb: [[1]], buildCage: [[1], [2]], buildOubliette: [[]], buildGrille: [[7]],
      buildRack: [[1]], buildBlock: [[]], buildMaiden: [[]], buildShackles: [[1], [2]], buildRampart: [[1], [2], [3], [4, 1]], buildCellWall: [[1]],
      buildStack: [[1, 2, 5, 3.2, { silk: false }], [3, 2, 5, 3.2, { silk: true }], [20, 2, 3, 3.6, { chained: true }], [9, 1, 3, 2.6]],
      buildWallBooks: [[0], [1], [2], [3, true], [4, true]], buildMirrorRun: [[1], [2]], buildManger: [[1], [2]], buildCocoon: [[1], [2]], buildWeb: [[1, 4], [2, 4]],
      buildBell: [[1, 2.2], [1, 1.5], [2, 1.3], [3, 1.2]], buildBellFrame: [[]], buildRope: [[1], [2]], buildHighSeat: [[]], buildLip: [[0], [1]], buildSpout: [[]],
      buildCardStand: [[]], buildMoon: [[3.2]], buildDoorLeaf: [[3.9, 6.4, false], [3.9, 6.4, true]], buildGateway: [[]], buildFontDoor: [[3]],
      buildSunkTower: [[1, 0.9, -0.5, 1], [2, 1.3, 0.5]], buildSunkFront: [[1]], buildLeafHeap: [[1, 1.9]], buildLeafRow: [[1], [2]],
    },
  },
  sheafProps: {
    pieces: {
      buildTimberArch: [[1], [2], [3], [4]], buildPost: [[1], [2], [3], [4], [5], [6]], buildFallenJoist: [[1], [2]], buildLoftCrow: [[1], [2], [3]], buildCornClump: [[1], [2], [3], [4], [5]],
      buildBaleStack: [[1], [2], [3]], buildSacks: [[1], [2], [3]], buildGourds: [[1], [2], [3]], buildStook: [[1], [2], [3]], buildCandles: [[1], [2], [3]], buildLanternPost: [[1], [2], [3]],
      buildCrowPerch: [[1], [2]], buildToolRack: [[1], [2], [3]], buildTitheCart: [[1], [2], [3]], buildBrokenCart: [[1]], buildAltar: [[1]], buildEffigyPit: [[3.2]], buildBarnRuin: [[1]],
      buildStubble: [[1], [2], [3]], buildScarecrow: [[1]],
    },
  },
  foldProps: {
    pieces: {
      buildEyeStone: [[1, 7], [2, 8.6], [3, 10.5]], buildPaintedWall: [[1], [2]], buildBoulderHeap: [[1], [2]], buildBoulder: [[1], [2], [3]], buildHurdle: [[1], [2]], buildTrough: [[1]],
      buildGiantRam: [[1], [2]], buildStraw: [[1], [2]], buildFleeces: [[1], [2]], buildBoneHeap: [[1], [2]], buildTitanRibs: [[3]], buildMeatRack: [[1], [2]], buildCauldron: [[1]],
      buildHideFrame: [[1], [2]], buildSkullTotem: [[1], [2, 7.6]], buildLootHeap: [[1], [2]], buildFirePit: [[1], [2]], buildGreatTorch: [[1], [2]], buildGiantClub: [[1], [2]],
      buildGiantBed: [[1]], buildButcherBlock: [[1]], buildFootprint: [[1], [2]], buildGatePost: [[1], [2]], buildFoldOutcrop: [[1], [2], [3], [4], [5], [6]], buildCreepers: [[1], [2], [3]],
      buildRolledStone: [[4.4]], buildKingSeat: [[]], buildGreatHearth: [[]], buildGreatSpit: [[]],
    },
  },
  emberProps: {
    pieces: {
      buildPoolRim: [[1], [2]], buildVent: [[1], [2, 2.3]], buildAshHeap: [[1], [2], [3]], buildObsidian: [[1], [2, 5.6], [3, 3.4]], buildBasalt: [[1, 5.4], [2, 7.4], [3, 9.4], [4, 12], [5, 14]],
      buildSmokers: [[1], [2]], buildCinders: [[1], [2], [3]], buildGlassTree: [[1], [2]], buildBrimstone: [[1], [2, 32], [3, 18]], buildCharredRibs: [[4]], buildGibbet: [[1]],
      buildMonolith: [[1, 7], [2, 9], [3, 11], [4, 13]], buildBrazier: [[1]], buildAnvil: [[1]], buildChains: [[1], [2], [3]], buildEmberOutcrop: [[1], [2], [3], [4], [5], [6]],
      buildWardHorn: [[1]], buildWardSkull: [[1]], buildCrucible: [[]], buildSlagChute: [[1], [2]],
    },
  },
  fenProps: {
    pieces: {
      buildBoardwalk: [[1], [2], [3]], buildLanternPost: [[1], [2], [3], [4]], buildRootArch: [[1], [2]], buildRootColumn: [[1], [2]], buildVaultRoot: [[1], [2]], buildDrownedTree: [[1], [2], [3]],
      buildStump: [[1], [2]], buildSnag: [[1], [2], [3]], buildReedClump: [[1], [2, 1.2], [3, 0.8], [4, 1.1], [7, 1.3]], buildFoxfire: [[1], [2], [3]], buildFloatLantern: [[1], [2]],
      buildLilyRaft: [[1], [2], [3], [4], [5], [6]], buildEelTrap: [[1], [2], [3]], buildHummock: [[1], [2], [3], [4]], buildSedge: [[1], [2], [3]], buildLipMoss: [[1], [2], [3], [4]],
      buildBankRoot: [[1], [2], [3], [4]], buildBrackets: [[1], [2]], buildTurves: [[1], [2], [3]], buildTurfStack: [[1], [2]],
      buildSunken: [['punt', 1], ['ribs', 2], ['roots', 3]], buildWreck: [[]], buildShrine: [[]], buildMirePool: [[4.6, 901], [2.4, 902], [2, 903], [1.7, 904], [1.5, 905]],
    },
  },
  coveShip: {
    pieces: {
      buildSovereignTide: [[]], buildMizzen: [[]], buildRampSheet: [[]], buildRampWedge: [[]], buildBrokenBow: [[]], buildFallenMast: [[]], buildGoldHeap: [[7], [14], [21], [41], [53]],
    },
  },
  coveProps: {
    pieces: {
      buildPowderKegs: [[0], [1]], buildHammock: [[0], [1]], buildMessTable: [[3]], buildGibbet: [[4]], buildWardFrame: [[9, 1], [8, 2]],
    },
  },
  sunlessProps: {
    pieces: {
      buildWardPylon: [[9, 1], [9, 2], [7, 3]], buildCourtColumn: [[11, 1.3, 1], [11, 1.3, 2], [15, 1.6, 3]], buildColdBrazier: [[1], [2]], buildBlackWell: [[3.6, 1]], buildVeilArch: [[9, 1], [9, 2]],
      buildCourtBanner: [[1], [2]], buildSunlessThrone: [[16, 10, 1]],
    },
  },
  throneProps: {
    pieces: {
      buildHolyColumn: [[9, 1.2, 1], [9, 1.4, 1], [12, 1.4, 1], [13.4, 2.1, 2]], buildHellColumn: [[9, 1.3, 1], [9, 1.4, 1], [9, 1.4, 1, true], [12, 1.4, 1], [13.4, 2.1, 2]], buildForge: [[1.6], [1.8]],
      holyThrone: [[18, 12]], hellThrone: [[20, 11]], roseWall: [[11, 20]], skullWall: [[12, 20]],
      holyBay: [['window', 45], ['cloth', 45], ['niche', 45], ['cross', 45], ['plain', 45]], hellBay: [['window', 45], ['cloth', 45], ['niche', 45], ['cross', 45], ['plain', 45]],
      doorway: [['dawnthrone', 9, 9], ['hellthrone', 9, 9]],
    },
  },
  tombProps: {
    pieces: {
      buildPaintedPillar: [[1, 8], [2, 8], [3, 8], [4, 11], [5, 11], [6, 8], [7, 8]], buildPilaster: [[1], [2], [3]], buildFalseDoor: [[1], [2]], buildHanging: [[1], [2], [3], [4]],
      buildKing: [[1], [2], [3], [4]], buildJackalShrine: [[1]], buildCoffin: [[1], [2], [3], [4, false], [5, false]], buildJars: [[1], [2], [0, 2], [1, 2], [2, 2], [3, 2]], buildCouch: [[1]],
      buildLinenFrame: [[1], [2]], buildSunBowl: [[1], [2, true]], buildObelisk: [[1, 7], [2, 10], [3, 10]], buildAmphorae: [[1], [2], [3], [4]], buildHoard: [[1, 1.5], [2, 1.3], [3, 1.8]],
      buildScale: [[]], buildGreatScarab: [[1]], buildDrift: [[1], [2, 2.6], [3, 2.4], [4, 3]], buildSherds: [[1], [2], [3]], buildSandSpout: [[1]], buildPylon: [[1], [2]], buildWingedSun: [[]],
      buildDoorSlab: [[8.5, 6.6], [8.9, 6.6]], buildDais: [[]], buildBuriedSphinx: [[]],
    },
  },
  hellProps: {
    pieces: {
      buildPitOutcrop: [[1], [2], [3], [4], [5]], buildFangs: [[1], [2, 5.4, 7], [3, 3.2, 5], [5, 7.4, 7], [6, 5.4, 6], [7, 9, 7]], buildGiantRib: [[1, 10], [2, 11.5], [3, 13], [6, 11]],
      buildSkullHeap: [[1], [2, 1.2], [3, 1.8], [4]], buildLitter: [[1], [2], [3]], buildHellBowl: [[1], [2, true]], buildPitPillar: [[1, 7], [2, 8.4]], buildHellCage: [[1], [2]], buildCell: [[1], [2]],
      buildIronRack: [[1]], buildHellChains: [[1], [2], [3]], buildStandard: [[1], [2]], buildTrophyHorn: [[1], [2], [3], [4]], buildPyre: [[1]], buildFirefall: [[1]], buildJaw: [[1, 7], [2, 7]],
      buildGateTusk: [[1, -1], [1]], buildGateMask: [[]], buildPitThrone: [[]], buildSealShard: [[1], [2], [3], [4], [5]], buildFangRim: [[1], [2]], buildRift: [[1]],
    },
  },
  falenstineHangings: {
    pieces: {
      buildWallLight: [[1], [2]], buildTapestry: [[0], [1], [2], [3]], buildPortrait: Array.from({ length: 16 }, (_, k) => [k + 1]), buildMirror: [[1], [2]], buildTrophy: [[0], [1], [2]],
      buildArmsRack: [[0], [1], [2]], buildRoyalArms: [[]], buildPanRail: [[]], buildPegRail: [[0], [1]], buildBookWall: [[1], [2], [3]], buildStrongNiche: [[0], [1], [2], [3]], buildStarDial: [[]],
      buildWarMap: [[]], buildHouseShields: [[]], buildDrapes: [[0x6a2a90], [0x24487a]],
    },
  },
};

for (const [file, { pieces, loose }] of Object.entries(DENS)) {
  test(`${file}: every piece is whole, lit from the right side and the same each time it is built`, async () => {
    const kit = await import(`../src/world/${file}.js`);
    const built = Object.keys(kit).filter((k) => /^build/.test(k)).sort();
    assert.deepEqual(built, Object.keys(pieces).filter((k) => /^build/.test(k)).sort(), 'each builder is listed here');
    for (const [name, asks] of Object.entries(pieces)) for (const ask of asks) {
      const parts = (r) => r.parts ?? r;
      const once = parts(kit[name](...ask));
      const again = parts(kit[name](...ask));
      assert.ok(once.length, name);
      once.forEach((p, k) => {
        const solid = !/glow|window/.test(p.kind);
        sound(p.geo, `${name}(${ask}) ${p.kind}`, solid, loose?.test(name));
        assert.deepEqual(p.geo.attributes.position.array, again[k].geo.attributes.position.array, `${name} is the same for every hunter`);
      });
    }
  });
}
