import { addWoodFire } from './woodFire.js';
import { FOAM_GLSL, SURFACE_GLSL, waterDetail, waterSky, SKY_WATER_GLSL } from './waterDetail.js';
import { cloudPlan } from './sky.js';
import { groundSheets } from '../engine/groundSheet.js';
import { painted } from '../engine/paintShop.js';
import * as THREE from 'three';
import { GeometryBatch, RNG, hash2, fbm, smoothstep, clamp } from '../engine/voxel.js';
import { groundMaterial } from '../engine/ground.js';
import { skinSheets, withSkins } from '../engine/skins.js';
import { relaxLedges, shiftAt } from './relax.js';
import { DetailGrid, SceneryGrid } from './sceneryGrid.js';
import { GroundCover } from './groundCover.js';
import { LEAF_SHARE, LeafRing, bodyOf } from './leafRing.js';
import { CopyCull } from './copyCull.js';
import { layFields, plantFields, weatherRock } from './groundLook.js';
import { shoreField, waterSheet } from './shoreField.js';
import { buildAtlas, toonMaterial, patchHide, patchTerrainGlow, TILE, CLOUD_SHADOW_GLSL, cloudShadowUniforms } from '../engine/materials.js';
import {
  W, CENTER, TOWN, GUILD, GATE, WATER_Y, WATER_SURFACE, MAX_WADE_DEPTH, PLAY_RADIUS, FARM, ZONE, SMOOTH_PATHS,
  generateTile, buildTerrainMeshes,
  rolledCorners,
  rolledHeight,
} from './terrain.js';
import { STARTER, TILES, originOf, tileAt } from './tiles.js';
import { CASINDORA_TX0, CONTINENTS, SEAM_Z, continentAt, continentById } from './continents.js';
import { FAR_MAPS, farPicture, farTiles } from './farMap.js';
import { GidraStream } from './gidraLand.js';
import { inkLand } from './landInk.js';
import { buildGidraCamp } from './gidraCamp.js';
import { buildGidraLanding } from './gidraLanding.js';
import { warmGidra } from './gidraModels.js';
import { framePlaymapCanvas, paintMapDecks, paintNorthSea, rasterPlaymap } from './playmap.js';
import { openSouthPass, generateSouthford, dressSouthford, SOUTH_Z, CAVE_MOUTH } from './southford.js';
import { openSouthfordDesert } from './desert.js';
import { buildDesertModels } from './desertProps.js';
import { openRingPasses, openValeSides, ringLands, sampleLands, dressRing } from './ring.js';
import { enrichWorld } from './enrich.js';
import { buildCave } from './cave.js';
import { buildVolcanoDen } from './volcanoDen.js';
import { buildIceDen } from './iceDen.js';
import { buildBudgeNest } from './budgeNest.js';
import { buildVarkarnDen } from './varkarnDen.js';
import { buildMorrowDen, placeBarrowMoor } from './morrowgauntDen.js';
import { buildBellwardenDen, buildWreck as buildBelfryWreck } from './bellwardenDen.js';
import { buildVelthraDen } from './velthraDen.js';
import { buildSkyrendDen, placeAerieGate } from './skyrendDen.js';
import { buildQuagmawDen, placeFenGate } from './quagmawDen.js';
import { buildGrimthreshDen, placeTitheBarn } from './grimthreshDen.js';
import { buildSobekarDen, placeBasinGate } from './sobekarDen.js';
import { buildPirateCove, placeCoveGate } from './pirateCove.js';
import { buildSunlessCourt, placeSunlessGate } from './sunlessCourt.js';
import { buildDawnThrone, buildHellThrone, placeThroneGates } from './throneHall.js';
import { buildTideDen } from './tideDen.js';
import { buildCasindoraDens } from './casindoraDens.js';
import { CAS_DENS } from '../data/casindoraDens.js';
import { attachInstanceLife } from './instanceLife.js';
import { buildFishingVillage, reserveFishingPiers } from './fishingVillage.js';
import { blendWoodEdges } from './woodEdge.js';
import { characterGround } from './landCharacter.js';
import { dressLands, layFalenstineWays, sowMeadows } from './landDress.js';
import { buildLandModels } from './landModels.js';
import { dressShores } from './shoreLife.js';
import { buildFishingCharterDen, registerCharterFolk } from './fishingCharterDen.js';
import { DEN_CARDS } from './denCards.js';
import { onEntry } from './onEntry.js';
import { TIDE_FALLS, inFallsLake, overLip, buildFallsLake, buildFalls } from './tideFalls.js';
import { dressFalenstine, buildFalenstineKeep } from './falenstine.js';
import { generateFalenstineLands } from './falenstineLand.js';
import { RIFT_CARD, buildRift } from './rift.js';
import { buildColosseum, buildColosseumSignUpBoard } from './colosseum.js';
import * as M from './models.js';
import { buildTree, buildWorldheart, tagTrees, NEW_TREE_TYPES } from './treeModels.js';
import { WorldTrees } from './woodland.js';
import { plantWoodlands } from './woodlandPlant.js';
import { CasindoraStream } from './casindoraStream.js';
import { casFeatures, casMapRaster, codeAt as casCodeAt } from './casindoraTerrain.js';
import { CAS_COLS, CAS_ORIGIN, CAS_ROWS, CAS_TILE } from '../data/casindora.js';
import { VELTHRA_DEN } from '../data/velthraDen.js';
import { QUAGMAW_DEN } from '../data/quagmawDen.js';
import { PIRATE_COVE } from '../data/pirateCove.js';
import { BELLWARDEN_DEN } from '../data/bellwardenDen.js';
import { SKYREND_DEN } from '../data/skyrendDen.js';
import { GRIMTHRESH_DEN } from '../data/grimthreshDen.js';
import { buildArcticModels } from './arcticModels.js';
import { buildVolcanicModels } from './volcanicModels.js';
import { buildJungleModels } from './jungleModels.js';
import { CRATE_SCALE, OAK_CRATE, buildStorageCrate as makeStorageCrate } from './storageCrate.js';
import { placeSmithy } from './smithy.js';
import { buildWeaverCorner } from './weaverCorner.js';
import { buildLeatherShop } from './leatherShop.js';
import { buildTrainerCamps } from './trainerCamps.js';
import { clearGateGrounds, markGateDressing } from './gateClearing.js';
import { placeProwGate, placeWellheadGate } from './lowGates.js';
import { buildKeepModels } from './keeps.js';
import { placeTeleportPortals } from './teleport.js';
import { placeRuneGate } from './runeGate.js';
import { FISH_SPOTS, WOOD_GROVES, buildCasindoraFishing, buildGatherSites, registerCharterSpots, registerWindwardSpots } from './gatherSite.js';
import { seedHash, spotSeed } from './ambientClock.js';
import { blendLandBorders, drawnCell, drawnData } from './landBlend.js';
import { wearGround } from './wearGround.js';
import { blendFalenstineRaster, falenstineArea, falOverlayAlpha } from './falMapBlend.js';

/** Landscape detail chunk size, and how far from the hunter it draws per graphics quality. */
export const DETAIL_CHUNK = 48;
export const DETAIL_RADIUS = { low: 54, medium: 78, high: 100 };

/** A prop's base may not overhang a drop this tall (one terrace step is 1). */
export const LEDGE_DROP = 0.6;
const LEDGE_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];

const CH = 16;
export const MAP_PX = 1;
const GRASS_MAP = [105, 175, 75];
/** The next frame, or a moment later where the page is out of sight and draws none. */
const nextFrame = () => new Promise((r) => {
  const timer = setTimeout(r, 250);
  requestAnimationFrame(() => {
    clearTimeout(timer);
    r();
  });
});
/** What belongs to the continent being made and is put away between its steps (World.within). */
/** Lands built round the hunter (casindoraStream.js): kept last in the world's list. */
const STREAMED = new Set(['casindora', 'gidra']);
const PART_KEYS = ['making', 'lands', 'instances', 'batches', 'rng', 'treeLog', 'treeKeep', 'buildGroundY'];
/** Lists each continent fills for itself, joined to the world's when it is whole. */
const PART_LISTS = ['lightSpots', 'treeDots', 'rockNodes', 'treeNodes', 'fishSpots', 'sheepNodes', 'extraFolk', 'townsfolk', 'farms', 'farmMarks', 'docks', 'mapRoofs'];
const _sphereC = new THREE.Vector3();
const _sphereE = new THREE.Vector3();

/** World-space footprint. Instanced props keep their bounds on the mesh, not the shared geometry. */
function meshSphere(obj) {
  if (!obj) return null;
  let sphere = null;
  if (obj.isInstancedMesh) {
    if (!obj.boundingSphere) obj.computeBoundingSphere();
    sphere = obj.boundingSphere;
  } else if (obj.geometry) {
    if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
    sphere = obj.geometry.boundingSphere;
  }
  if (!sphere) return null;
  obj.updateWorldMatrix(true, false);
  _sphereC.copy(sphere.center).applyMatrix4(obj.matrixWorld);
  _sphereE.setFromMatrixScale(obj.matrixWorld);
  return {
    x: _sphereC.x,
    z: _sphereC.z,
    r: sphere.radius * Math.max(_sphereE.x, _sphereE.y, _sphereE.z),
  };
}

export class World {
  constructor(quality) {
    this.quality = quality;
    this.group = new THREE.Group();
    this.circles = [];
    this.boxes = [];
    this.buckets = new Map();
    this.lightSpots = [];
    this.treeDots = [];
    this.monsterSpawns = [];
    this.animated = [];
    this.occupied = new Map();
    this.batches = new Map();
    this.copies = new CopyCull();
    this.leafRing = new LeafRing((mesh) => this.copies.add(mesh));
    this.instances = new Map();
    // Baking every tree and palm into the chunk mesh is what runs an iPad out of
    // memory as the loading screen finishes. One shared copy, stamped by matrix.
    this.instanceProps = true;
    this.rng = new RNG(20260711);
    this.realm = 'over';
    /** The continents that are made, and those asked for (id -> promise). */
    this.raised = new Set();
    this.raises = new Map();
    this.lastRaise = Promise.resolve();
  }

  /* ------------------------------ queries ------------------------------ */
  idx(x, z) {
    return clamp(Math.floor(z), 0, W - 1) * W + clamp(Math.floor(x), 0, W - 1);
  }
  landAt(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    for (const land of this.lands || []) {
      if (ix >= land.x0 && iz >= land.z0 && ix < land.x0 + W && iz < land.z0 + W) return land;
    }
    return null;
  }
  heightAt(x, z) {
    const deck = this.casindora?.floorAt(x, z);
    if (deck != null) return deck;
    if (this.walkIns) for (const hall of this.walkIns) {
      const f = hall.floorAt(x, z);
      if (f !== null) return f;
    }
    if (this.colosseum?.contains(x, z)) return this.colosseum.heightAt(x, z);
    if (this.rift?.contains(x, z)) return this.rift.heightAt(x, z);
    if (this.cave?.contains(x, z)) return this.cave.heightAt(x, z);
    if (this.volcano?.contains(x, z)) return this.volcano.heightAt(x, z);
    if (this.iceDen?.contains(x, z)) return this.iceDen.heightAt(x, z);
    if (this.budgeNest?.contains(x, z)) return this.budgeNest.heightAt(x, z);
    if (this.varkarnDen?.contains(x, z)) return this.varkarnDen.heightAt(x, z);
    if (this.morrowDen?.contains(x, z)) return this.morrowDen.heightAt(x, z);
    if (this.bellwardenDen?.contains(x, z)) return this.bellwardenDen.heightAt(x, z);
    if (this.velthraDen?.contains(x, z)) return this.velthraDen.heightAt(x, z);
    if (this.skyrendDen?.contains(x, z)) return this.skyrendDen.heightAt(x, z);
    if (this.quagmawDen?.contains(x, z)) return this.quagmawDen.heightAt(x, z);
    if (this.grimthreshDen?.contains(x, z)) return this.grimthreshDen.heightAt(x, z);
    if (this.sobekarDen?.contains(x, z)) return this.sobekarDen.heightAt(x, z);
    if (this.pirateCove?.contains(x, z)) return this.pirateCove.heightAt(x, z);
    if (this.sunlessCourt?.contains(x, z)) return this.sunlessCourt.heightAt(x, z);
    if (this.throneDens) for (const den of this.throneDens) if (den.contains(x, z)) return den.heightAt(x, z);
    if (this.tideDen?.contains(x, z)) return this.tideDen.heightAt(x, z);
    if (this.casDens) for (const den of this.casDens) if (den.contains(x, z)) return den.heightAt(x, z);
    if (this.fishingCharter?.contains(x, z)) return this.fishingCharter.heightAt(x, z);
    if (this.falenstineKeep?.contains(x, z)) return this.falenstineKeep.heightAt(x, z);
    if (this.forestBridge?.contains(x, z)) return this.forestBridge.deckY;
    const d = this.dock;
    if (d && x > d.x0 && x < d.x1 && z > d.z - d.hw && z < d.z + d.hw) return d.y;
    if (this.docks) for (const p of this.docks) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.y;
    const land = this.landAt(x, z);
    // Gidra is the same ground whether it has been built round the hunter yet or not.
    if (!land && z < SEAM_Z) {
      const wild = this.gidra?.groundAt(x, z);
      if (wild != null) return wild;
    }
    // While a wilds gate is being dressed its Casindora tile is not loaded: its pad's level stands in for the ground.
    if (!land && this.buildGroundY != null) return this.buildGroundY;
    return land ? this.landHeight(land, x, z) : 12;
  }
  /** The height of a land's own ground, with nothing built on it. */
  landHeight(land, x, z) {
    const H = land.data.H;
    if (!land.data.smooth) return H[(Math.floor(z) - land.z0) * W + Math.floor(x) - land.x0];
    // Rolling ground is stood on where it is drawn. The corners are worked out once for a land: its heights do not
    // change, and past its edge it reads the ring of cells it was made with, or the land beside it.
    const corners = (land.corners ||= rolledCorners(H, W, W, (cx, cz) => land.data.ring?.get(cx + ',' + cz) ?? sampleLands(this.lands, land.x0 + cx, land.z0 + cz)));
    return rolledHeight(H, land.data.zone, corners, W, W, x - land.x0, z - land.z0);
  }
  /**
   * Where feet stand at a point: the ground's height, and along a shore the beach and the bed as they are drawn
   * (terrain.js slopes the two into each other, which the plan's own heights do not). What can be walked still goes
   * by `heightAt`. It hangs on the world alone, so a hunter stands alike on every screen.
   */
  footAt(x, z) {
    const h = this.heightAt(x, z);
    const land = this.landAt(x, z);
    // A deck, a pier or a hall's floor carries its own height.
    if (!land?.shoreAt || h !== this.landHeight(land, x, z)) return h;
    return land.shoreAt(x - land.x0, z - land.z0) ?? h;
  }
  onDock(x, z, pad = 0) {
    const d = this.dock;
    if (d && x > d.x0 - pad && x < d.x1 + pad && z > d.z - d.hw - pad && z < d.z + d.hw + pad) return true;
    if (this.docks) for (const p of this.docks) if (x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad) return true;
    return false;
  }
  /** Water above the walking surface. Bridges and piers already supply their deck height. */
  waterDepthAt(x, z, h = this.heightAt(x, z), land = this.landAt(x, z)) {
    if (!land) {
      if (this.bellwardenDen?.contains(x, z) && this.bellwardenDen.wet(x, z)) return Math.max(0, BELLWARDEN_DEN.water - h);
      if (this.quagmawDen?.contains(x, z) && this.quagmawDen.wetAt(x, z)) return Math.max(0, QUAGMAW_DEN.water - h);
      if (this.pirateCove?.contains(x, z) && this.pirateCove.wet(x, z)) return Math.max(0, PIRATE_COVE.water - h);
      if (this.sobekarDen?.contains(x, z) && this.sobekarDen.wet(x, z)) return Math.max(0, this.sobekarDen.waterY - h);
      return 0;
    }
    const data = land.data;
    const i = (Math.floor(z) - land.z0) * W + Math.floor(x) - land.x0;
    if (data.dry?.[i] || data.top?.[i] === TILE.LAVA) return 0;
    // Streamed rivers and lakes have local levels. Ice has no water kind.
    if (data.kind && data.water) return data.kind[i] ? Math.max(0, data.water[i] - h) : 0;
    if (h >= WATER_SURFACE - 0.02) return 0;
    const falls = land.kind === 'lagoon' && inFallsLake(Math.floor(x) + 0.5, Math.floor(z) + 0.5);
    return Math.max(0, (falls ? TIDE_FALLS.lake.surface : WATER_SURFACE) - h);
  }
  /** Open water: the sea, a river, a lake. The water on a den's floor is not (it is ground there, and only looks wet). */
  isWater(x, z) {
    const land = this.landAt(x, z);
    return !!land && this.waterDepthAt(x, z, undefined, land) > 0;
  }
  /**
   * True on ground under the water line that the sea is held off: the Drowned Stair off Vinecrest
   * (src/world/northJungle.js sinkDrownedStair). No water is drawn over it and a hunter walks it dry.
   */
  isDry(x, z) {
    const land = this.landAt(x, z);
    return !!land?.data?.dry && land.data.dry[(Math.floor(z) - land.z0) * W + (Math.floor(x) - land.x0)] === 1;
  }
  zoneAt(x, z) {
    if (this.colosseum?.contains(x, z) || this.rift?.contains(x, z) || this.cave?.contains(x, z) || this.volcano?.contains(x, z) || this.iceDen?.contains(x, z) || this.budgeNest?.contains(x, z) || this.varkarnDen?.contains(x, z) || this.morrowDen?.contains(x, z) || this.bellwardenDen?.contains(x, z) || this.velthraDen?.contains(x, z) || this.skyrendDen?.contains(x, z) || this.quagmawDen?.contains(x, z) || this.grimthreshDen?.contains(x, z) || this.sobekarDen?.contains(x, z) || this.pirateCove?.contains(x, z) || this.sunlessCourt?.contains(x, z) || this.tideDen?.contains(x, z) || this.fishingCharter?.contains(x, z) || this.falenstineKeep?.contains(x, z) || this.forestBridge?.contains(x, z) || this.casDens?.some((d) => d.contains(x, z)) || this.throneDens?.some((d) => d.contains(x, z))) return ZONE.FIELD;
    const land = this.landAt(x, z);
    if (!land) return ZONE.MOUNTAIN;
    const lx = Math.floor(x) - land.x0;
    const lz = Math.floor(z) - land.z0;
    return land.data.zone[lz * W + lx];
  }
  nearPath(x, z, r = 1) {
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) if (this.data.pathMask[this.idx(x + dx, z + dz)]) return true;
    return false;
  }
  playable(x, z) {
    if (this.colosseum?.contains(x, z)) return this.colosseum.walkable(x, z);
    if (this.rift?.contains(x, z)) return this.rift.walkable(x, z);
    if (this.cave?.contains(x, z)) return this.cave.walkable(x, z);
    if (this.volcano?.contains(x, z)) return this.volcano.walkable(x, z);
    if (this.iceDen?.contains(x, z)) return this.iceDen.walkable(x, z);
    if (this.budgeNest?.contains(x, z)) return this.budgeNest.walkable(x, z);
    if (this.varkarnDen?.contains(x, z)) return this.varkarnDen.walkable(x, z);
    if (this.morrowDen?.contains(x, z)) return this.morrowDen.walkable(x, z);
    if (this.bellwardenDen?.contains(x, z)) return this.bellwardenDen.walkable(x, z);
    if (this.velthraDen?.contains(x, z)) return this.velthraDen.walkable(x, z);
    if (this.skyrendDen?.contains(x, z)) return this.skyrendDen.walkable(x, z);
    if (this.quagmawDen?.contains(x, z)) return this.quagmawDen.walkable(x, z);
    if (this.grimthreshDen?.contains(x, z)) return this.grimthreshDen.walkable(x, z);
    if (this.sobekarDen?.contains(x, z)) return this.sobekarDen.walkable(x, z);
    if (this.pirateCove?.contains(x, z)) return this.pirateCove.walkable(x, z);
    if (this.sunlessCourt?.contains(x, z)) return this.sunlessCourt.walkable(x, z);
    if (this.throneDens) for (const den of this.throneDens) if (den.contains(x, z)) return den.walkable(x, z);
    if (this.tideDen?.contains(x, z)) return this.tideDen.walkable(x, z);
    if (this.casDens) for (const den of this.casDens) if (den.contains(x, z)) return den.walkable(x, z);
    if (this.fishingCharter?.contains(x, z)) return this.fishingCharter.walkable(x, z);
    if (this.falenstineKeep?.contains(x, z)) return this.falenstineKeep.walkable(x, z);
    if (this.forestBridge?.contains(x, z)) return true;
    if (this.casindora?.floorAt(x, z) != null) return true;
    const h = this.heightAt(x, z);
    // The valley shortcuts also cover the middle of the lake. Test depth first.
    const land = this.landAt(x, z);
    const depth = this.waterDepthAt(x, z, h, land);
    if (depth > MAX_WADE_DEPTH) return false;
    if (depth > 0 && land) return true;
    if (Math.hypot(x - CENTER.x, z - CENTER.z) < PLAY_RADIUS) return true;
    if (z >= 108 && z < SOUTH_Z && x >= 50 && x <= 72) return true;
    if (this.south && z >= SOUTH_Z && z < SOUTH_Z + W && x >= 14 && x <= 130) return h < 8.6;
    // Oakhollow and Southford are open to their edges, as the continents around them are: dry ground under the
    // mountain line. Fixed rectangles here once left strips of open ground closed with nothing to show for it,
    // such as the flat ground east of the Darksycle gate and Oakhollow's corners (tests/invisible-barriers.test.js).
    if (land && (land.role === 'oak' || land.role === 'south')) return h >= WATER_SURFACE - 0.02 && h < 8.6;
    if (!land || land.role !== 'ring') return false;
    if (h < WATER_SURFACE - 0.02) return this.isDry(x, z);
    // Non-water exclusions (including lava) remain closed.
    if (land.data.wet && land.data.wet[(Math.floor(z) - land.z0) * W + (Math.floor(x) - land.x0)]) return false;
    // Cinderfall's cone keeps climbing past the rim cap. The cap is what sealed
    // the hillside at height 9. Lava in the crater stays closed, and so do the
    // north and west rims, which are not part of the cone.
    if (h >= 8.6) return this.onMarkedClimb(land, x, z);
    return true;
  }

  /** Only terrain cells explicitly marked as a climb route may exceed the normal height cap. */
  onMarkedClimb(land, x, z) {
    const climb = land?.data?.climb;
    if (!climb) return false;
    const lx = Math.floor(x) - land.x0;
    const lz = Math.floor(z) - land.z0;
    if (lx < 0 || lz < 0 || lx >= W || lz >= W) return false;
    return climb[lz * W + lx] === 1;
  }

  onCinderSlope(land, x, z) {
    return this.onMarkedClimb(land, x, z);
  }

  /** can a body walk from height `fromY` to (x,z)? */
  canStep(x, z, fromY) {
    const h = this.heightAt(x, z);
    if (h - fromY > 1.01) return false;
    // A one-way drop into a shelf between a cliff and deep water would strand a hunter. A beach slopes down to its bed.
    if (fromY - h > 1.01 && this.waterDepthAt(x, z, h) > 0 && fromY - this.footAt(x, z) > 1.01) return false;
    if (!this.playable(x, z)) return false;
    // The Budge Nest climbs above the overworld height cap; its authored
    // walkable cells already keep hunters on the path and out of the cloud sea.
    if (this.budgeNest?.contains(x, z)) return true;
    if (h < 9 || this.waterDepthAt(x, z, h) > 0) return true;
    return this.onMarkedClimb(this.landAt(x, z), x, z);
  }

  /* ---------------------------- colliders ---------------------------- */
  bucketKey(x, z) {
    return Math.floor(x / 4) + ',' + Math.floor(z / 4);
  }
  addCollider(c) {
    const x0 = c.type === 'c' ? c.x - c.r : c.x - c.hw;
    const x1 = c.type === 'c' ? c.x + c.r : c.x + c.hw;
    const z0 = c.type === 'c' ? c.z - c.r : c.z - c.hd;
    const z1 = c.type === 'c' ? c.z + c.r : c.z + c.hd;
    for (let bz = Math.floor(z0 / 4); bz <= Math.floor(z1 / 4); bz++)
      for (let bx = Math.floor(x0 / 4); bx <= Math.floor(x1 / 4); bx++) {
        const k = bx + ',' + bz;
        if (!this.buckets.has(k)) this.buckets.set(k, []);
        this.buckets.get(k).push(c);
      }
  }
  /** Take out a collider added with addCollider (the same object), e.g. a guild-placed portal's pillars. */
  removeCollider(c) {
    const x0 = c.type === 'c' ? c.x - c.r : c.x - c.hw;
    const x1 = c.type === 'c' ? c.x + c.r : c.x + c.hw;
    const z0 = c.type === 'c' ? c.z - c.r : c.z - c.hd;
    const z1 = c.type === 'c' ? c.z + c.r : c.z + c.hd;
    for (let bz = Math.floor(z0 / 4); bz <= Math.floor(z1 / 4); bz++)
      for (let bx = Math.floor(x0 / 4); bx <= Math.floor(x1 / 4); bx++) {
        const list = this.buckets.get(bx + ',' + bz);
        const i = list ? list.indexOf(c) : -1;
        if (i >= 0) list.splice(i, 1);
      }
  }
  /** `of`: where the prop this collider belongs to is stamped, when that is not (x, z). Clearing a gate's ground takes the collider out with its prop. */
  circle(x, z, r, of = null) {
    this.addCollider(of ? { type: 'c', x, z, r, of: { x: of.x, z: of.z } } : { type: 'c', x, z, r });
  }
  box(x, z, hw, hd) {
    this.addCollider({ type: 'b', x, z, hw, hd });
  }

  /** push a circle (pos, r) out of colliders; mutates pos */
  resolve(pos, r) {
    if (this.colosseum?.contains(pos.x, pos.z)) return this.colosseum.resolve(pos, r);
    const bx0 = Math.floor((pos.x - r) / 4);
    const bx1 = Math.floor((pos.x + r) / 4);
    const bz0 = Math.floor((pos.z - r) / 4);
    const bz1 = Math.floor((pos.z + r) / 4);
    let hit = false;
    for (let bz = bz0; bz <= bz1; bz++)
      for (let bx = bx0; bx <= bx1; bx++) {
        const list = this.buckets.get(bx + ',' + bz);
        if (!list) continue;
        for (const c of list) {
          if (c.type === 'c') {
            const dx = pos.x - c.x;
            const dz = pos.z - c.z;
            const d = Math.hypot(dx, dz);
            const min = r + c.r;
            if (d < min) {
              const nx = d > 1e-5 ? dx / d : 1;
              const nz = d > 1e-5 ? dz / d : 0;
              pos.x = c.x + nx * min;
              pos.z = c.z + nz * min;
              hit = true;
            }
          } else {
            const cx = clamp(pos.x, c.x - c.hw, c.x + c.hw);
            const cz = clamp(pos.z, c.z - c.hd, c.z + c.hd);
            const dx = pos.x - cx;
            const dz = pos.z - cz;
            const d = Math.hypot(dx, dz);
            if (d < r) {
              if (d > 1e-5) {
                pos.x = cx + (dx / d) * r;
                pos.z = cz + (dz / d) * r;
              } else {
                const px = c.hw - Math.abs(pos.x - c.x);
                const pz = c.hd - Math.abs(pos.z - c.z);
                if (px < pz) pos.x = c.x + Math.sign(pos.x - c.x || 1) * (c.hw + r);
                else pos.z = c.z + Math.sign(pos.z - c.z || 1) * (c.hd + r);
              }
              hit = true;
            }
          }
        }
      }
    return hit;
  }

  /* ----------------------------- placement ----------------------------- */
  batchFor(x, z) {
    const k = Math.floor(x / CH) + ',' + Math.floor(z / CH);
    let b = this.batches.get(k);
    if (!b) {
      b = { solid: new GeometryBatch(), cover: new GeometryBatch(), glow: new GeometryBatch(), window: new GeometryBatch() };
      this.batches.set(k, b);
    }
    return b;
  }

  place(parts, x, y, z, rotY = 0, scale = 1, opts = {}) {
    // A model is a list of parts; anything else (a loose part, a missing model) is skipped, never a crashed load.
    if (!Array.isArray(parts)) {
      if (!this.badPlaceWarned) console.warn('MG skipped a prop that is not a model', parts);
      this.badPlaceWarned = true;
      return;
    }
    if (parts.woodFireScale) {
      addWoodFire(opts.fireParent || this.group, this.mats, x, y, z, rotY, scale * parts.woodFireScale);
    }
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
      new THREE.Vector3(scale, opts.scaleY ?? scale, scale)
    );
    if (this.instanceProps && !opts.tint) {
      const refs = this.instancePlace(parts, m, x, z, opts);
      // A tree of a woodcutting type: remember its instances so it can be felled.
      if (parts.treeType && Array.isArray(refs) && refs.length && !opts.noChop) {
        try {
          const node = (this.worldTrees ||= new WorldTrees(this)).add(parts.treeType, x, y, z, rotY, scale, refs);
          // Until the woods' edges are blended, every tree is remembered with the instances that draw it.
          this.treeLog?.push({ parts, x, y, z, rotY, scale, opts, refs, node, keep: !!this.treeKeep });
        } catch (e) {
          console.warn('MG world tree skipped', e);
        }
      }
      return;
    }
    const b = this.batchFor(x, z);
    for (const p of parts) {
      const target = p.kind === 'solid' ? (opts.cover ? b.cover : b.solid) : b[p.kind];
      target.add(p.geo, m, opts.tint || null);
    }
  }

  /** Take a tree that is not yet drawn out of the world again (its place stays taken: another is put there). */
  unplaceTree(t, clear = false) {
    for (const r of t.refs) r.bucket.matrices[r.index].makeScale(0, 0, 0);
    this.worldTrees?.remove(t.node, t.refs);
    t.gone = true;
    if (!clear) return true;
    // Nothing takes its place: its trunk no longer stops anyone, and the ground is free again.
    const near = this.buckets.get(Math.floor(t.x / 4) + ',' + Math.floor(t.z / 4)) || [];
    const trunk = near.find((c) => c.type === 'c' && c.x === t.x && c.z === t.z) || near.find((c) => c.type === 'c' && c.r < 1.5 && (c.x - t.x) ** 2 + (c.z - t.z) ** 2 < 0.36);
    if (trunk) this.removeCollider(trunk);
    const cell = this.occupied.get(Math.floor(t.x / 2) + ',' + Math.floor(t.z / 2));
    const at = cell ? cell.findIndex((o) => o.x === t.x && o.z === t.z) : -1;
    if (at >= 0) cell.splice(at, 1);
    const dot = this.treeDots.findIndex((d) => d.x === t.x && d.z === t.z);
    if (dot >= 0) this.treeDots.splice(dot, 1);
    return !!trunk;
  }

  /** Keep one copy of a prop and stamp it with a matrix. A baked copy of every palm is what runs the tablet out of memory at the loading screen. */
  instancePlace(parts, matrix, x, z, opts) {
    // Landscape detail is grouped in small chunks so only the ground near the hunter draws it.
    const cx = Math.floor(x / DETAIL_CHUNK);
    const cz = Math.floor(z / DETAIL_CHUNK);
    const tile = opts.detail ? 'd' + cx + ',' + cz : Math.floor(x / 144) + ',' + Math.floor(z / 144);
    const refs = [];
    for (const p of parts) {
      if (!p?.geo) continue;
      const kind = p.kind === 'solid' && opts.cover ? 'cover' : p.kind;
      const key = tile + '|' + kind + '|' + p.geo.uuid;
      let bucket = this.instances.get(key);
      if (!bucket) {
        bucket = { geo: p.geo, kind, matrices: [], detail: opts.detail ? { x: (cx + 0.5) * DETAIL_CHUNK, z: (cz + 0.5) * DETAIL_CHUNK } : null };
        this.instances.set(key, bucket);
      }
      refs.push({ bucket, index: bucket.matrices.length });
      bucket.matrices.push(matrix.clone());
    }
    return refs;
  }

  free(x, z, r) {
    // Docks and piers are walkways: nothing stands on them or hangs over their edges.
    if (this.docks) for (const d of this.docks) if (x > d.x0 - r - 0.6 && x < d.x1 + r + 0.6 && z > d.z0 - r - 0.6 && z < d.z1 + r + 0.6) return false;
    const c = 2;
    const reach = Math.ceil((r + 3) / c);
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++) {
        const list = this.occupied.get(Math.floor(x / c) + dx + ',' + (Math.floor(z / c) + dz));
        if (!list) continue;
        for (const o of list) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false;
      }
    return true;
  }
  occupy(x, z, r) {
    const k = Math.floor(x / 2) + ',' + Math.floor(z / 2);
    if (!this.occupied.has(k)) this.occupied.set(k, []);
    this.occupied.get(k).push({ x, z, r });
  }

  /** True when a footprint of radius r around (x, z) hangs over a terrace step (part of its base in the air). */
  overLedge(x, z, r) {
    const h = this.heightAt(x, z);
    for (const [dx, dz] of LEDGE_DIRS) if (h - this.heightAt(x + dx * r, z + dz * r) >= LEDGE_DROP) return true;
    return false;
  }

  /**
   * Whether the ground reaches a tree's roots all round, `r` out from its trunk: no lip they would hang over, no wall
   * they would run into. Water counts as ground just under its surface, for roots that stand in it.
   */
  rootsHold(x, z, r) {
    const floor = (px, pz) => Math.max(this.heightAt(px, pz), WATER_SURFACE - 0.3);
    const h = floor(x, z);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      if (Math.abs(floor(x + Math.cos(a) * r, z + Math.sin(a) * r) - h) > 1.05) return false;
    }
    return true;
  }

  /** putAt for scattered detail: leaves the spot empty rather than hang the prop over a step. */
  putOnGround(parts, x, z, rotY = 0, scale = 1, opts = {}) {
    if (this.overLedge(x, z, 0.45 * scale)) return false;
    this.putAt(parts, x, z, rotY, scale, opts);
    return true;
  }

  putAt(parts, x, z, rotY = 0, scale = 1, opts = {}) {
    // A beach is drawn sloping down to the water: a prop stands on that slope, not on the plan's step above it.
    const y = opts.y ?? (this.isWater(x, z) ? this.heightAt(x, z) : this.footAt(x, z));
    this.place(parts, x, y, z, rotY, scale, opts);
  }

  torch(x, z, color = 0xffa040, parts = this.models.torch) {
    const y = this.heightAt(x, z);
    this.place(parts, x, y, z, 0, 1);
    this.lightSpots.push({ x, y: y + 1.55, z, color });
    this.circle(x, z, 0.12);
  }

  lamp(x, z) {
    const y = this.heightAt(x, z);
    this.place(this.models.lamp, x, y, z, 0, 1.15);
    this.lightSpots.push({ x, y: y + 2.5, z, color: 0xffc870 });
    this.circle(x, z, 0.2);
  }

  fenceLine(x0, z0, x1, z1, gaps = []) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 1.125));
    const dx = (x1 - x0) / n;
    const dz = (z1 - z0) / n;
    const ang = Math.atan2(-dz, dx);
    for (let i = 0; i < n; i++) {
      const x = x0 + dx * i;
      const z = z0 + dz * i;
      if (gaps.some((g) => x >= g[0] && x <= g[1] && z >= g[2] && z <= g[3])) continue;
      const piece = this.models.fence[i % this.models.fence.length];
      const sc = len / n / 1.125;
      this.place(piece, x, this.heightAt(x + dx * 0.5, z + dz * 0.5), z, ang, 1, { scaleY: 1 });
      void sc;
      this.circle(x + dx * 0.5, z + dz * 0.5, 0.3, { x, z });
    }
    const last = this.models.fence[0];
    this.place(last, x1, this.heightAt(x1, z1), z1, ang, 1);
  }

  /* ------------------------------- build ------------------------------- */
  /**
   * Make the world with one continent in it: `first`, the one the hunter is on. The other waits until somebody goes
   * there (raise). `both` makes them all at once, for the guild master's map.
   */
  async build(progress = () => {}, { first = 'noreldin', both = false } = {}) {
    groundSheets();
    waterDetail();
    cloudPlan();
    skinSheets();
    progress(0.1, 'Shaping the land');
    await nextFrame();
    this.tiles = TILES;
    this.activeTile = STARTER;
    this.lands = [];
    const atlas = buildAtlas();
    this.atlas = atlas;
    this.mats = {
      terrain: patchTerrainGlow(toonMaterial({ map: atlas.texture, vertexColors: true })),
      solid: patchHide(toonMaterial({ vertexColors: true }), 'solid'),
      cover: patchHide(toonMaterial({ vertexColors: true }), 'cover'),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      window: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
    groundMaterial(this.mats.terrain);
    const relief = this.quality?.id !== 'low';
    withSkins(this.mats.solid, { relief });
    withSkins(this.mats.cover, { relief });
    this.mats.solid.side = THREE.FrontSide;

    // The rest of Casindora: built around the hunter once they travel there (see casindoraStream.js).
    this.casindora = new CasindoraStream(this);
    // And all of Gidra, north of both (gidraLand.js).
    this.gidra = new GidraStream(this);
    this.whole = both;
    await this.raise(first, { progress, slice: 250 });
    if (both) for (const { id } of CONTINENTS) await this.raise(id, { progress, slice: 250 });
    // The ground, the clouds and the water's detail have been painting beside all this.
    await painted();
    progress(1, 'Ready');
  }

  /** True when the ground at (x, z) of the open world has been made, or is being made this moment. */
  hasGround(x, z) {
    const id = continentAt(x, z);
    return !this.raised || this.raised.has(id) || this.making === id;
  }

  /**
   * Make a continent: its ground, water, woods, towns and gates. Each one is made from its own data alone, so it comes
   * out the same whichever is made first and whether the other is there or not. It is made in steps, giving the page
   * back every `slice` milliseconds, and joins the world only once it is whole: until then nothing outside sees it.
   */
  raise(id, { progress = () => {}, slice = 0 } = {}) {
    const known = this.raises.get(id);
    if (known) return known;
    const job = this.lastRaise.catch(() => {}).then(() => this.makeContinent(id, progress, slice));
    this.lastRaise = job;
    this.raises.set(id, job);
    return job;
  }

  async makeContinent(id, progress, slice) {
    const part = Object.fromEntries(PART_KEYS.map((key) => [key, undefined]));
    Object.assign(part, { making: id, lands: [], instances: new Map(), batches: new Map(), rng: new RNG(20260711) });
    for (const key of PART_LISTS) if (Array.isArray(this[key])) part[key] = [];
    const steps = id === 'casindora' ? this.casindoraSteps() : id === 'gidra' ? this.gidraSteps() : this.noreldinSteps();
    /** How far the making has come, 0 to 1, for the page that waits on it. */
    this.raisedPart = 0;
    let since = performance.now();
    for (;;) {
      const step = this.within(part, () => steps.next());
      if (step.done) break;
      if (step.value) progress(...step.value);
      this.raisedPart = Math.min(1, Math.max(step.value?.[0] || 0, this.raisedPart + 0.002));
      if (!step.value && performance.now() - since < (typeof slice === 'function' ? slice() : slice)) continue;
      await nextFrame();
      since = performance.now();
    }
    // Noreldin's lands stay first in the list, whichever was made first.
    this.lands = id === 'noreldin' ? [...part.lands, ...this.lands] : [...this.lands.filter((l) => !STREAMED.has(l.kind)), ...part.lands, ...this.lands.filter((l) => STREAMED.has(l.kind))];
    for (const key of PART_LISTS) if (part[key]) this[key] = [...(this[key] || []), ...part[key]];
    this.raised.add(id);
    this.raisedPart = 0;
    this.detailAt = null;
    if (this.minimapCanvas) this.addToMap(part.lands, id);
    else this.buildMinimap();
  }

  /** Run one step of a continent's making with that continent's own lands, props and lists in place of the world's. */
  within(part, step) {
    const held = {};
    for (const key of [...PART_KEYS, ...PART_LISTS]) {
      held[key] = this[key];
      this[key] = part[key];
    }
    try {
      return step();
    } finally {
      for (const key of Object.keys(held)) {
        part[key] = this[key];
        this[key] = held[key];
      }
    }
  }

  /** The meshes of the ground, one land at a time. */
  *raiseGround() {
    const lands = this.lands;
    for (const land of lands) {
      const mesh = buildTerrainMeshes(drawnData(land), this.mats.terrain, {
        ox: land.x0,
        oz: land.z0,
        smooth: !!land.data.smooth || !!land.desert,
        feather: true,
        shift: (land.shift = relaxLedges(land.data, { ox: land.x0, oz: land.z0, smooth: !!land.data.smooth || !!land.desert })),
        outside: (x, z) => sampleLands(lands, land.x0 + x, land.z0 + z),
        beyond: (x, z) => drawnCell(lands, land.x0 + x, land.z0 + z),
        waterAt: (x, z) => (inFallsLake(land.x0 + x + 0.5, land.z0 + z + 0.5) ? TIDE_FALLS.lake.surface : WATER_SURFACE),
      });
      this.group.add(mesh);
      land.shoreAt = mesh.userData.shoreAt;
      if (land.role === 'oak') this.terrain = mesh;
      if (land.role === 'south') this.southTerrain = mesh;
      yield;
    }
  }

  /** Noreldin, a step at a time (raise). */
  *noreldinSteps() {
    this.data = generateTile(STARTER);
    if (!this.data) throw new Error('The Oakhollow tile failed to generate');
    openSouthPass(this.data);
    openRingPasses(this.data);
    const northEdge = new Float32Array(W);
    for (let x = 0; x < W; x++) northEdge[x] = this.data.H[(W - 1) * W + x];
    this.south = generateSouthford(northEdge);
    openValeSides(this.south);
    openSouthfordDesert(this.south);
    const southTile = TILES.find((t) => t.kind === 'southford');
    this.lands = [
      { role: 'oak', x0: 0, z0: 0, data: this.data, tileId: STARTER.id, rim: {} },
      { role: 'south', x0: 0, z0: SOUTH_Z, data: this.south, tileId: southTile.id, banner: ['River Vale', 'Southford'], shade: 0, rim: { s: true } },
      ...(yield* ringLands(this.data, this.south)),
    ];
    // Tile borders: each land's ground shades into its neighbour's, so the lands read as one country.
    const fields = layFields(this.lands);
    weatherRock(this.lands);
    // Each land's own ground: flower drifts, dunes, wind-cut snow, embers in the ash, crops in the strips.
    this.landGround = characterGround(this.lands);
    yield;
    blendLandBorders(this.lands);

    yield [0.12, 'Raising the mountains'];
    yield* this.raiseGround();
    this.buildWater();
    if (this.lands?.some((l) => l.kind === 'lagoon')) {
      // Mirrormere Falls: the gorge lake's own water and the waterfall pouring into it.
      this.group.add(buildFallsLake(this));
      this.falls = buildFalls();
      this.group.add(this.falls.group);
    }
    this.buildLavaGlow();
    yield;

    yield [0.3, 'Growing the fairy forest'];
    if (!this.models) this.makeModels();

    yield [0.5, 'Building the village'];
    this.buildTown();
    this.buildGate();
    this.buildFarm();
    this.buildWindmill();
    buildGatherSites(this);

    yield [0.65, 'Scattering flowers and mushrooms'];
    this.treeLog = [];
    this.scatterTrees();
    yield;
    this.scatterCover();
    this.scatterBiomeDetail();
    placeTeleportPortals(this);
    reserveFishingPiers(this);
    dressSouthford(this);
    yield;
    dressRing(this);
    yield;
    this.placeRuneGates();
    // Walls and waymarks along the roads, crags on the bare rock, crops, dunes, drifts and embers: before the woods
    // are filled in, so the trees grow round them.
    this.landDress = {};
    try {
      this.landDress = dressLands(this);
    } catch (e) {
      console.warn('MG land dressing skipped', e);
    }
    // Every tile to Oakhollow's fullness, each in its own biome. Runs last so it only fills free ground.
    yield;
    enrichWorld(this);
    yield;
    plantFields(this, fields);
    // Willows by the water, acacias on the dry plains, frostwillows in the wastes, emberwood by the lava...
    try {
      // These few stand where they belong (by water, on the peaks, beside a mine) and stay as planted.
      this.treeKeep = true;
      plantWoodlands(this);
    } catch (e) {
      console.warn('MG woodland planting skipped', e);
    }
    this.treeKeep = false;
    yield;
    buildFishingVillage(this);
    registerWindwardSpots(this);
    yield;
    this.layInstances();
    // The charter sails from Windward Haven, so its captain and its fishing spots come with this shore.
    registerCharterFolk(this);
    registerCharterSpots(this);
    this.placeGrottoGate();
    this.placeIronhideGate();
    placeProwGate(this);
    placeWellheadGate(this);
    this.placeBasinGate();
    this.placeCoveGate();
    this.placeSunlessGate();
    this.placeThroneGates();
    this.colosseumBoard = buildColosseumSignUpBoard(this);

    yield [0.85, 'Painting the final touches'];
    // Last of all, with everything built: the woods cross the lines between the lands.
    try {
      this.woodEdges = blendWoodEdges(this);
    } catch (e) {
      console.warn('MG wood edges skipped', e);
    }
    this.treeLog = null;
    yield;
    // And the water's edge: reeds, lilies and stones on fresh water, the tide's leavings on the beaches.
    try {
      this.shoreLife = dressShores(this);
    } catch (e) {
      console.warn('MG shore life skipped', e);
    }
    yield;
    // The meadows' flowers go into whatever ground is still open.
    try {
      this.landDress.flowers = sowMeadows(this);
    } catch (e) {
      console.warn('MG meadows skipped', e);
    }
    yield;
    this.finalize();
  }

  /**
   * Falenstine's country on Casindora's south coast, a step at a time (raise). The rest of that continent is made
   * round the hunter as they walk it (casindoraStream.js).
   */
  *casindoraSteps() {
    this.lands = generateFalenstineLands();
    yield;
    weatherRock(this.lands);
    characterGround(this.lands);
    blendLandBorders(this.lands);

    yield [0.12, 'Raising the mountains'];
    yield* this.raiseGround();
    this.buildWater();
    this.buildLavaGlow();

    yield [0.3, 'Growing the fairy forest'];
    if (!this.models) this.makeModels();
    this.treeLog = [];
    buildCasindoraFishing(this);
    placeTeleportPortals(this);
    yield;
    // Walls and waymarks along the roads, crags on the bare rock, crops: before the woods, so the trees grow round them.
    try {
      dressLands(this);
    } catch (e) {
      console.warn('MG land dressing skipped', e);
    }
    try {
      this.treeKeep = true;
      plantWoodlands(this);
    } catch (e) {
      console.warn('MG woodland planting skipped', e);
    }
    this.treeKeep = false;
    yield;
    this.layInstances();

    yield [0.5, 'Building the royal city'];
    this.falenstine = dressFalenstine(this);
    yield;
    this.placeBriarheartGate();
    this.placeFenGate();
    this.placeBarrowGate();
    this.placeBelfryGate();
    this.placeAerieGate();
    this.placeSheafGate();
    yield;
    this.placeDelveGate();
    this.placeCampGate(this.titanFold, CAS_DENS.titanfold, 'titanfold-gate', 0xffc83a);
    this.placeCampGate(this.emberdeep, CAS_DENS.emberdeep, 'emberdeep-gate', 0xff6a12);
    this.placeCampGate(this.hellmaw, CAS_DENS.hellmaw, 'hellmaw-gate', 0xff2a3c);
    this.placeCampGate(this.riddleTomb, CAS_DENS.riddletomb, 'riddletomb-gate', 0xffc84a);
    this.placeCampGate(this.starfallOrrery, CAS_DENS.orrery, 'orrery-gate', 0xffd27a);
    this.placeCampGate(this.castleSangrave, CAS_DENS.sangrave, 'sangrave-gate', 0xff3048);
    this.placeCampGate(this.hollowmere, CAS_DENS.hollowmere, 'hollowmere-gate', 0xff3a44);
    this.placeCampGate(this.loomdeep, CAS_DENS.loomdeep, 'loomdeep-gate', 0xc8a8ff);
    this.placeCampGate(this.undercap, CAS_DENS.undercap, 'undercap-gate', 0x6ab8ff);
    this.placeCampGate(this.squibworks, CAS_DENS.squibworks, 'squibworks-gate', 0xff8a3a);
    this.placeCampGate(this.carnival, CAS_DENS.carnival, 'carnival-gate', 0xff5aa0);
    this.placeCampGate(this.storybook, CAS_DENS.storybook, 'storybook-gate', 0x8ab0ff);
    yield;
    this.falenstineWays = layFalenstineWays(this);

    yield [0.85, 'Painting the final touches'];
    try {
      dressShores(this);
    } catch (e) {
      console.warn('MG shore life skipped', e);
    }
    yield;
    try {
      sowMeadows(this);
    } catch (e) {
      console.warn('MG meadows skipped', e);
    }
    this.treeLog = null;
    yield;
    this.finalize();
  }

  /**
   * Gidra: nothing of it is made at load but what the world needs whichever continent comes first. The ground is made
   * round the hunter from the moment they set foot on it (gidraLand.js).
   */
  *gidraSteps() {
    yield [0.12, 'Raising the mountains'];
    this.makeWaterMat();
    this.buildLavaGlow();
    yield [0.3, 'Growing the fairy forest'];
    if (!this.models) this.makeModels();
    yield;
    // All it is dressed with, so that the ground made round the hunter does not wait on a model (a world made whole, for a
    // test or a picture of the map, makes each as it is wanted).
    if (!this.whole) for (const done of warmGidra()) yield [0.3 + done * 0.5, 'Waking the hydra'];
    placeTeleportPortals(this);
    buildGidraLanding(this);
    buildGidraCamp(this);
    yield;
    this.layInstances();
    // The ways into the three raids, each at a landmark of its own (gidraDress.js).
    this.placeGateOf(this.prismVault, CAS_DENS.prismvault, 'prismvault-gate', 0xb79cff);
    this.placeGateOf(this.jadeCourt, CAS_DENS.jadecourt, 'jadecourt-gate', 0xffb45a);
    this.placeGateOf(this.boneChoir, CAS_DENS.bonechoir, 'bonechoir-gate', 0x5cecd4);
    yield [0.85, 'Painting the final touches'];
    this.finalize();
  }

  /** The instances, the coliseum and the ground cover: the world's own, whichever continent is made first. */
  layInstances() {
    if (this.cave) return;
    // Every instance is only its card until a hunter goes in: its land, props, lights and map are made then (onEntry.js).
    this.cave = onEntry(this, DEN_CARDS.darksycle, buildCave);
    this.volcano = onEntry(this, DEN_CARDS.volcano, buildVolcanoDen);
    this.iceDen = onEntry(this, DEN_CARDS.ice, buildIceDen);
    this.budgeNest = onEntry(this, DEN_CARDS.budge, buildBudgeNest);
    this.varkarnDen = onEntry(this, DEN_CARDS.varkarn, buildVarkarnDen);
    this.morrowDen = onEntry(this, DEN_CARDS.morrowgaunt, buildMorrowDen);
    this.bellwardenDen = onEntry(this, DEN_CARDS.bellwarden, buildBellwardenDen);
    this.velthraDen = onEntry(this, DEN_CARDS.velthra, buildVelthraDen);
    this.skyrendDen = onEntry(this, DEN_CARDS.skyrend, buildSkyrendDen);
    this.quagmawDen = onEntry(this, DEN_CARDS.quagmaw, buildQuagmawDen);
    this.grimthreshDen = onEntry(this, DEN_CARDS.grimthresh, buildGrimthreshDen);
    this.sobekarDen = onEntry(this, DEN_CARDS.sobekar, buildSobekarDen);
    this.pirateCove = onEntry(this, DEN_CARDS.piratecove, buildPirateCove);
    this.sunlessCourt = onEntry(this, DEN_CARDS.sunlesscourt, buildSunlessCourt);
    // The two throne instances of the eternal war, inside Dawnspire and Hellspire.
    this.throneDens = [onEntry(this, DEN_CARDS.dawnthrone, buildDawnThrone), onEntry(this, DEN_CARDS.hellthrone, buildHellThrone)];
    this.tideDen = onEntry(this, DEN_CARDS.tide, buildTideDen);
    // Casindora's underground instances: the Durnhal Deeps, the Falenstine Sewers, the Copperhold Deep Mine and
    // the Blackrock Delve, the two dens of giants under the cyclops camps (the Titan's Fold and the Emberdeep), the
    // Hellmaw under the Broken Seal, the Tomb of Riddles under the Buried Sphinx, and the four largest: the Starfall
    // Orrery under the Fallen Sphere, Castle Sangrave under the Sable Gatehouse, Castle Hollowmere under its lake and the
    // Loomdeep under the Silent Well.
    const cas = buildCasindoraDens(this);
    this.durnhalDeeps = cas.deeps;
    this.falenstineSewers = cas.sewers;
    this.deepMine = cas.mine;
    this.blackrockDelve = cas.blackrock;
    this.titanFold = cas.titanfold;
    this.emberdeep = cas.emberdeep;
    this.hellmaw = cas.hellmaw;
    this.riddleTomb = cas.riddletomb;
    this.starfallOrrery = cas.orrery;
    this.castleSangrave = cas.sangrave;
    this.hollowmere = cas.hollowmere;
    this.loomdeep = cas.loomdeep;
    this.rimewake = cas.rimewake;
    this.dryCistern = cas.drycistern;
    this.undercap = cas.undercap;
    this.squibworks = cas.squibworks;
    this.carnival = cas.carnival;
    this.storybook = cas.storybook;
    this.prismVault = cas.prismvault;
    this.jadeCourt = cas.jadecourt;
    this.boneChoir = cas.bonechoir;
    this.casDens = [cas.deeps, cas.sewers, cas.mine, cas.blackrock, cas.titanfold, cas.emberdeep, cas.hellmaw, cas.riddletomb, cas.orrery, cas.sangrave, cas.hollowmere, cas.loomdeep, cas.rimewake, cas.drycistern, cas.undercap, cas.squibworks, cas.carnival, cas.storybook, cas.prismvault, cas.jadecourt, cas.bonechoir];
    // Theirs too are made on entry, so the gate covers the wait (cave.js, goThrough).
    for (const den of this.casDens) den.opened = false;
    // The mine's ore are World 1 nodes: registered now so node states reach them before anyone goes down.
    cas.mine.registerNodes();
    this.fishingCharter = onEntry(this, DEN_CARDS.charter, buildFishingCharterDen);
    this.falenstineKeep = buildFalenstineKeep(this);
    // Every den's decor and moving air, in its own theme (built the first time the den is shown).
    this.instanceLife = attachInstanceLife(this);
    this.groundCover = new GroundCover(this, typeof Worker === 'function'
      ? () => new Worker(new URL('./coverWorker.js', import.meta.url), { type: 'module' })
      : null);
    this.group.add(this.groundCover.group);
    // Both dens are the 'cave' realm; `den` is the one the hunter is in.
    this.den = this.cave;
    this.rift = onEntry(this, RIFT_CARD, buildRift);
    this.colosseum = buildColosseum(this);
  }

  makeModels() {
    const q = this.quality;
    const seeds = [1, 2, 3, 4];
    this.models = {
      // Every tree carries its woodcutting type, so each one placed in the world can be chopped.
      pines: tagTrees(seeds.map((s) => M.buildPine(s)), 'pine'),
      snowPines: tagTrees([1, 2].map((s) => M.buildPine(s + 10, true)), 'pine'),
      oaks: tagTrees([1, 2, 3].map((s) => M.buildOak(s, 'green')), 'oak'),
      blossoms: tagTrees([4, 5].map((s) => M.buildOak(s, 'birch')), 'birch'),
      autumn: tagTrees([6].map((s) => M.buildOak(s, 'maple')), 'maple'),
      teal: [7, 8].map((s) => buildTree('willow', s)),
      giants: tagTrees([1, 2].map((s) => M.buildGiant(s)), 'redwood'),
      woodland: Object.fromEntries(NEW_TREE_TYPES.map((t) => [t, [1, 2, 3].map((s) => buildTree(t, s))])),
      worldheart: buildWorldheart(1),
      tufts: [1, 2, 3, 4, 5].map((s) => M.buildGrassTuft(s, 'green')),
      tuftsForest: [1, 2, 3].map((s) => M.buildGrassTuft(s + 20, 'forest')),
      tuftsGold: [1, 2].map((s) => M.buildGrassTuft(s + 40, 'gold')),
      flowers: [
        [0xffffff, 0xffd23f], [0xffd23f, 0xff8c1a], [0xff6f91, 0xffe27a], [0x8cc8ff, 0xffffff],
        [0xb678f0, 0xffe27a], [0xff5252, 0xffe27a],
      ].map((c, i) => M.buildFlower(i + 1, c[0], c[1])),
      ferns: [1, 2, 3].map((s) => M.buildFern(s)),
      bushes: [1, 2, 3].map((s) => M.buildBush(s, s === 2)),
      mushRed: [1, 2].map((s) => M.buildMushroom(s, 'red')),
      mushBrown: [1].map((s) => M.buildMushroom(s + 4, 'brown')),
      mushGlow: [1, 2].map((s) => M.buildMushroom(s + 8, 'glow')),
      mushPurple: [1].map((s) => M.buildMushroom(s + 12, 'purple')),
      bigMush: [M.buildBigMushroom(1, 'red'), M.buildBigMushroom(2, 'pink'), M.buildBigMushroom(3, 'purple'), M.buildBigMushroom(4, 'blue')],
      rocks: [1, 2, 3, 4].map((s) => M.buildRock(s)),
      boulders: [1, 2].map((s) => M.buildRock(s + 10, true)),
      stumps: [1, 2].map((s) => M.buildStump(s)),
      logs: [1, 2].map((s) => M.buildLog(s)),
      reeds: [1, 2, 3].map((s) => M.buildReed(s)),
      lily: [M.buildLilyPad(1), M.buildLilyPad(2), M.buildLilyPad(3, true)],
      cattails: [1, 2, 3].map((s) => M.buildCattail(s)),
      pebbles: [1, 2, 3, 4].map((s) => M.buildShorePebbles(s)),
      pebblesSand: [1, 2].map((s) => M.buildShorePebbles(s + 4, 'sand')),
      pebblesDark: [1, 2].map((s) => M.buildShorePebbles(s + 6, 'dark')),
      driftwood: [1, 2, 3].map((s) => M.buildDriftwood(s)),
      beachFinds: [0, 1, 2, 3, 4, 5, 7].map((s) => M.buildBeachFind(s)),
      seaweed: [1, 2].map((s) => M.buildSeaweed(s)),
      torch: M.buildTorch(1),
      torchPurple: M.buildTorch(2, [0xb55cff, 0xe3b8ff]),
      lamp: M.buildStreetLamp(1),
      pots: [0, 1, 2, 3].map((k) => M.buildPot(k + 1, k)),
      crate: [1, 2].map((s) => M.buildCrate(s)),
      barrel: [1, 2].map((s) => M.buildBarrel(s)),
      chest: M.buildChest(1),
      forge: M.buildForge(3),
      anvil: M.buildAnvil(4),
      cauldron: M.buildCauldron(6),
      hay: M.buildHay(1),
      fence: [1, 2, 3].map((s) => M.buildFencePiece(s)),
      sign: M.buildSignpost(1),
      well: M.buildWell(1),
      scarecrow: M.buildScarecrow(1),
      wheat: [1, 2, 3, 4].map((s) => M.buildWheat(s, true)),
      wheatGreen: [1, 2].map((s) => M.buildWheat(s + 8, false)),
      crystals: [1, 2, 3].map((s) => M.buildCrystal(s)),
      orcHuts: [M.buildOrcHut(1, 'long'), M.buildOrcHut(2, 'hut'), M.buildOrcHut(3, 'hut'), M.buildOrcHut(4, 'lean')],
      orcSpikes: [1, 2, 3].map((s) => M.buildOrcSpike(s)),
      orcCross: M.buildOrcCross(1),
      orcLintel: M.buildOrcLintel(1),
      orcBanner: M.buildOrcBanner(1),
      orcFire: M.buildOrcFire(1),
      orcTotem: M.buildOrcTotem(1),
      orcRack: M.buildOrcRack(1),
      orcHide: M.buildOrcHideFrame(1),
      orcBones: [1, 2].map((s) => M.buildOrcBones(s)),
      tentFrost: M.buildTent(9, 0x9ec3e6, 0xf2ead3, { snow: true }),
      arctic: tagArctic(buildArcticModels()),
      volcanic: tagVolcanic(buildVolcanicModels()),
      jungle: tagJungle(buildJungleModels()),
      desert: buildDesertModels(),
      keeps: buildKeepModels(),
      land: buildLandModels(),
      forestBridge: M.buildForestBridge(87),
    };
    void q;
  }

  /* -------------------------------- water -------------------------------- */
  /** The water's material, one for every sheet of it on both continents. */
  makeWaterMat() {
    if (this.waterMat) return this.waterMat;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      fog: false,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uLight: { value: 1 },
          uDeep: { value: new THREE.Color(0x124a78) },
          uShallow: { value: new THREE.Color(0x4eb8c4) },
          uFoam: { value: new THREE.Color(0xffffff) },
          uCloudTime: cloudShadowUniforms.uCloudTime,
          uCloudAmt: cloudShadowUniforms.uCloudAmt,
          uCloudDark: cloudShadowUniforms.uCloudDark,
          uCloudForce: cloudShadowUniforms.uCloudForce,
        },
      ]),
      vertexShader: `
        #include <fog_pars_vertex>
        attribute float aDepth;
        attribute float aShore;
        varying vec3 vWorld;
        varying float vDepth;
        varying float vShore;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vDepth = aDepth;
          vShore = aShore;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <fog_pars_fragment>
        uniform float uTime;
        uniform float uLight;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uFoam;
        uniform float uCloudTime;
        uniform float uCloudAmt;
        uniform float uCloudDark;
        uniform float uCloudForce;
        varying vec3 vWorld;
        varying float vDepth;
        varying float vShore;
        ${CLOUD_SHADOW_GLSL}
        ${SURFACE_GLSL}
        ${FOAM_GLSL}
        ${SKY_WATER_GLSL}
        void main() {
          vec2 p = vWorld.xz;
          float t = uTime;
          float detail = 1.0 - smoothstep(10.0, 54.0, distance(cameraPosition, vWorld));
          float offshore = smoothstep(0.25, 6.0, vShore);
          float macro = waterField(p*.061 + vec2(.012,-.019)*t).x;
          vec3 r = waterRipple(p,t,detail);
          vec2 small = wavelets(p,t);
          r.yz = r.yz*.62 + small*mix(1.35,2.3,offshore);
          r.x += (small.x + small.y)*.10;
          // The line of the deep water wanders with the swell instead of following the bed's plan.
          float depthK = smoothstep(.04, 1.9, vDepth*(.72+.56*macro) + .24*offshore);
          vec3 col = mix(uShallow, uDeep, depthK);
          col *= mix(vec3(.73,1.12,.96),vec3(.48,.83,.95),offshore*depthK);
          col *= .86 + .25*macro;
          float shallows = (1.0 - smoothstep(.18,1.85,vDepth))*detail;
          if (shallows > .001) {
            float caustic = lightNet(p + r.yz*.10,t);
            col += vec3(.15,.27,.20)*caustic*shallows;
          }
          float shadow = cloudShade(p,uCloudTime,uCloudAmt);
          col = waterLight(col,vWorld,r,mix(.067,.17,offshore)*(.48+.52*detail),detail,shadow);
          float foam = 0.0;
          if (vShore < 3.4) {
            // Small waves run in to the shore one after another: each has a bright front and leaves lace behind it.
            float d = vShore + (r.x-.5)*.34 + (macro-.5)*.5;
            float run = d*.62 + t*.21 + macro*1.7 + .12*sin(p.x*.71 + p.y*1.3);
            float phase = fract(run);
            float near = 1.0 - smoothstep(.35,2.9,d);
            float front = smoothstep(.80,.97,phase)*(1.0-smoothstep(.985,1.0,phase));
            float trail = pow(max(phase, 0.0), 2.6);
            float edge = 1.0 - smoothstep(.0,.62,d + .10*sin(t*1.65 + p.x*.71 + p.y * 1.7 + macro*3.2));
            float cover = max(edge*.76, near*(.40*trail + .50*front));
            foam = max((1.0-smoothstep(.015,.075,d))*.9, foamLace(p*.31 + vec2(.011,-.007)*t + r.yz*.006, cover));
          }
          // Out at sea the wind tears a crest white here and there: a short streak that frays downwind.
          float gust = smoothstep(.52,.80,macro)*smoothstep(5.0,8.0,vShore)*smoothstep(1.7,2.5,vDepth);
          if (gust > .01) {
            vec2 q = vec2(p.x*.8+p.y*.6, p.y*.8-p.x*.6);
            float crest = smoothstep(.77,.97,waterField(q*vec2(1.25,.36) + vec2(-.36,.05)*t).x + small.x*.10);
            foam = max(foam, foamLace(q*vec2(.42,.20) + vec2(-.10,.0)*t, crest*gust*.86)*.85);
          }
          col = mix(col,uFoam*(1.0-.78*uWaterNight),foam*.94);
          col *= uLight * mix(1.0,shadow,.42);
          float alpha = mix(0.97, 1.0, depthK);
          // Clear over the shallows, where the bed is drawn (terrain.js), and closed over the deep.
          float clear = 1.0 - smoothstep(.1,1.05,vDepth);
          alpha = mix(alpha - .19*shallows - .3*clear*(.4+.6*detail), 1.0, foam);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    Object.assign(mat.uniforms, waterSky);
    this.waterMat = mat;
    mat.uniforms.uCloudTime = cloudShadowUniforms.uCloudTime;
    mat.uniforms.uCloudAmt = cloudShadowUniforms.uCloudAmt;
    mat.uniforms.uCloudDark = cloudShadowUniforms.uCloudDark;
    mat.uniforms.uCloudForce = cloudShadowUniforms.uCloudForce;
    return mat;
  }

  buildWater() {
    const mat = this.makeWaterMat();
    const seen = new Set();
    const moved = [0, 0];
    // Cells past a land's own edge are read from the land next door, so the shore foam does not
    // draw a line along every tile border. Open sea beyond the built world counts as deep water.
    const byCell = new Map();
    for (const l of this.lands || []) if (l.data) byCell.set(Math.floor(l.x0 / W) * 1000 + Math.floor(l.z0 / W), l);
    const hAt = (land, x, z) => {
      if (x >= 0 && z >= 0 && x < W && z < W) return land.data.H[z * W + x];
      if (!this.lands) return 8;
      const gx = land.x0 + x;
      const gz = land.z0 + z;
      const cx = Math.floor(gx / W);
      const cz = Math.floor(gz / W);
      const other = byCell.get(cx * 1000 + cz);
      if (other) return other.data.H[(gz - other.z0) * W + (gx - other.x0)];
      // Past Falenstine's edge lies streamed Casindora ground: a sea tile there counts as deep water
      // (as Falenstine's own coastline reads it), so no foam line runs down the border.
      const lx = gx - CAS_ORIGIN.x;
      const lz = gz - CAS_ORIGIN.z;
      if (lx >= 0 && lz >= 0 && lx < CAS_COLS * CAS_TILE && lz < CAS_ROWS * CAS_TILE) return casCodeAt(Math.floor(lx / CAS_TILE), Math.floor(lz / CAS_TILE)) === 'S' ? -2.4 : 8;
      const t = tileAt(cx + STARTER.tx, cz + STARTER.tz);
      return t && !t.built && t.biome === 'sea' ? -2.4 : 8;
    };
    const depthAt = (land, x, z) => Math.max(0, WATER_SURFACE - hAt(land, x, z));
    // Ground the sea is held off (the Drowned Stair) has no water over it, and the surf breaks on its edge.
    const dryAt = (land, x, z) => !!land.data.dry && x >= 0 && z >= 0 && x < W && z < W && land.data.dry[z * W + x] === 1;
    const cellLand = (land, xx, zz) => hAt(land, xx, zz) >= WATER_SURFACE || dryAt(land, xx, zz);
    for (const land of this.lands || [{ x0: 0, z0: 0, data: this.data }, { x0: 0, z0: SOUTH_Z, data: this.south }]) {
      const key = land.x0 + ',' + land.z0;
      if (seen.has(key) || !land.data) continue;
      seen.add(key);
      if (!land.data.H.some((h) => h < WATER_SURFACE - 0.02)) continue;
      const field = shoreField(W, W, (x, z) => cellLand(land, x, z), (x, z) => depthAt(land, x, z));
      const cornerDist = field.shore;
      const sheet = waterSheet();
      // On Low open water is laid two cells at a time. Along a shore, and wherever a corner is drawn off the plan,
      // it goes cell by cell: a wide cell beside a moved corner would leave a sliver of the bed showing.
      const wide = this.quality?.id === 'low';
      const openAt = (x, z) => {
        for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) {
          const xx = x + dx;
          const zz = z + dz;
          if (xx < 0 || zz < 0 || xx >= W || zz >= W || hAt(land, xx, zz) >= WATER_SURFACE - 0.02 || dryAt(land, xx, zz)) return false;
        }
        for (let vz = z; land.shift && vz <= z + 2; vz++) for (let vx = x; vx <= x + 2; vx++) {
          const v = (vz * (W + 1) + vx) * 2;
          if (land.shift[v] || land.shift[v + 1]) return false;
        }
        return true;
      };
      for (let z = 0; z < W; z++) {
        for (let x = 0; x < W; x++) {
          const step = wide && openAt(x - (x & 1), z - (z & 1)) ? 2 : 1;
          if (step === 2 && (x & 1 || z & 1)) continue;
          const h = hAt(land, x, z);
          if (h >= WATER_SURFACE - 0.02 || dryAt(land, x, z)) continue;
          const x0 = land.x0 + x;
          const z0 = land.z0 + z;
          // Mirrormere's lake lies in a gorge under sea level and draws its own surface.
          if (inFallsLake(x0 + step / 2, z0 + step / 2) && !overLip(x0 + 0.5, z0 + 0.5, h)) continue;
          let near = 9;
          let mx = 0;
          let mz = 0;
          const corners = [[x, z], [x, z + step], [x + step, z + step], [x + step, z]];
          // A wide cell has a corner halfway along each side it shares with narrow ones, so no crack opens there.
          if (step === 2) {
            if (!openAt(x, z - 2)) corners.push([x + 1, z]);
            if (!openAt(x + 2, z)) corners.splice(3, 0, [x + 2, z + 1]);
            if (!openAt(x, z + 2)) corners.splice(2, 0, [x + 1, z + 2]);
            if (!openAt(x - 2, z)) corners.splice(1, 0, [x, z + 1]);
          }
          const ring = corners.map(([vx, vz]) => {
            // The banks are drawn off the plan by this much (src/world/relax.js); the water's edge goes with them.
            const at = land.shift ? shiftAt(land.shift, W, W, vx, vz, moved) : moved;
            const d = cornerDist(vx, vz);
            near = Math.min(near, d);
            const px = land.x0 + vx + at[0];
            const pz = land.z0 + vz + at[1];
            mx += px / corners.length;
            mz += pz / corners.length;
            return [px, WATER_SURFACE, pz, field.deep(vx, vz), d];
          });
          const mid = corners.length > 4 || (near < 0.9 && step === 1) ? field.middle(x, z) : null;
          sheet.cell(ring, mid && [mx, WATER_SURFACE, mz, mid[1], mid[0]]);
        }
      }
      const { pos, idx } = sheet;
      if (!pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(sheet.deep, 1));
      geo.setAttribute('aShore', new THREE.Float32BufferAttribute(sheet.shore, 1));
      geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'mg-water';
      mesh.renderOrder = 2;
      mesh.frustumCulled = true;
      this.group.add(mesh);
    }
    // Open sea on the unbuilt ocean tiles, so the water runs on past the coasts instead of ending at the last tile.
    if (this.making !== 'casindora') {
      const pos = [];
      const depth = [];
      const shore = [];
      const idx = [];
      // Each tile is a fan from its centre to a rim with a vertex at every cell, the same spacing
      // as the coast water beside it, so the two meet without hairline cracks.
      const rim = [];
      for (let k = 0; k < W; k++) rim.push([k, 0]);
      for (let k = 0; k < W; k++) rim.push([W, k]);
      for (let k = W; k > 0; k--) rim.push([k, W]);
      for (let k = W; k > 0; k--) rim.push([0, k]);
      for (const t of TILES) {
        if (t.built || t.biome !== 'sea') continue;
        const o = originOf(t);
        const centre = pos.length / 3;
        pos.push(o.x + W / 2, WATER_SURFACE, o.z + W / 2);
        for (const [rx, rz] of rim) pos.push(o.x + rx, WATER_SURFACE, o.z + rz);
        for (let k = 0; k <= rim.length; k++) {
          depth.push(3);
          shore.push(8);
        }
        for (let k = 0; k < rim.length; k++) idx.push(centre, centre + 1 + ((k + 1) % rim.length), centre + 1 + k);
      }
      if (pos.length) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
        geo.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
        geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = 'mg-water';
        mesh.userData.openSea = true;
        mesh.renderOrder = 2;
        this.group.add(mesh);
        this.openSea = mesh;
      }
    }
  }

  buildLavaGlow() {
    const glow = this.quality?.glow ?? 1;
    if (glow < 0.15) return;
    const pos = [];
    const col = [];
    const phase = [];
    const skip = glow < 0.7 ? 2 : 1;
    for (const land of this.lands || []) {
      const { top, H } = land.data || {};
      if (!top || !H) continue;
      for (let z = 0; z < W; z += skip) {
        for (let x = 0; x < W; x += skip) {
          const i = z * W + x;
          if (top[i] !== TILE.LAVA) continue;
          pos.push(land.x0 + x + 0.5, H[i] + 0.12, land.z0 + z + 0.5);
          col.push(1.0, 0.42, 0.08);
          phase.push(hash2(x, z, 19) * 10);
        }
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(phase, 1));
    this.lavaHaloMat ||= new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 } },
      vertexShader: `
        attribute vec3 color; attribute float phase; uniform float uTime; uniform float uScale;
        varying vec3 vCol; varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float fl = 0.82 + 0.18 * sin(uTime * 6.0 + phase);
          gl_PointSize = 7.5 * fl * uScale / -mv.z;
          vCol = color; vA = 0.72 * fl;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vA;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
          float a = pow(max(0.0, 1.0 - d), 1.6) * vA;
          gl_FragColor = vec4(vCol * a, a);
        }`,
    });
    const pts = new THREE.Points(g, this.lavaHaloMat);
    pts.frustumCulled = true;
    pts.renderOrder = 5;
    this.group.add(pts);
  }

  /* -------------------------------- town --------------------------------- */
  buildTown() {
    const m = this.models;
    const roofTeal = [0x3f7d79, 0x4a8c86, 0x356b68, 0x59a19a, 0x8a4b38];
    const roofRust = [0xa8452f, 0xb9553a, 0x93402c, 0xc66443, 0x7d3a2b];
    const roofGold = [0xc9a14a, 0xd9b45a, 0xb88f3c, 0xe6c76a, 0xa8802f];
    const roofMoss = [0x4f7f3a, 0x5d9444, 0x44702f, 0x6aa650, 0x3d5f2b];

    const guildParts = M.buildHouse({ w: 6, d: 6, wh: 28, seed: 1, sign: 'GUILD', bigDoor: true, roof: roofTeal, wall: 0x93603a, pitch: 1.15 });
    this.putAt(guildParts, GUILD.x, GUILD.z, 0, 1);
    this.box(GUILD.x, GUILD.z - 0.1, 3.1, 3.1);
    this.mapRoofs = [{ x0: GUILD.x - 3, x1: GUILD.x + 3, z0: GUILD.z - 3, z1: GUILD.z + 3, color: '#3f7d79' }];
    this.guildDoor = { x: GUILD.x, z: GUILD.z + 3.3 };

    const houses = [
      { x: 62.5, z: 72.5, rot: Math.PI / 2, w: 4, d: 5, roof: roofRust, wall: 0x9a6a3c, seed: 2, shutters: 0x4a8c86 },
      { x: 62.5, z: 81, rot: Math.PI / 2, w: 4, d: 5, roof: roofGold, wall: 0x8a5a34, seed: 3, shutters: 0xa8452f },
      { x: 81.5, z: 73, rot: -Math.PI / 2, w: 4, d: 5, roof: roofTeal, wall: 0x9a6a3c, seed: 4, shutters: 0xc66443 },
      { x: 81.5, z: 81.5, rot: -Math.PI / 2, w: 4, d: 5, roof: roofMoss, wall: 0x8a5a34, seed: 5, shutters: 0x4a8c86 },
    ];
    for (const h of houses) {
      const parts = M.buildHouse({ w: h.w, d: h.d, wh: 22, seed: h.seed, roof: h.roof, wall: h.wall, shutters: h.shutters, pitch: 1.05 });
      this.putAt(parts, h.x, h.z, h.rot, 1);
      const sw = h.rot === 0 ? [h.w * 0.5, h.d * 0.5] : [h.d * 0.5, h.w * 0.5];
      this.box(h.x, h.z, sw[0] + 0.1, sw[1] + 0.1);
      this.mapRoofs.push({ x0: h.x - sw[0], x1: h.x + sw[0], z0: h.z - sw[1], z1: h.z + sw[1], color: '#' + h.roof[0].toString(16).padStart(6, '0') });
    }

    const stallA = M.buildStall(1, [0xc8402f, 0xf2ead3], 'apple');
    const stallB = M.buildStall(2, [0x2f8f86, 0xf2ead3], 'pumpkin');
    this.putAt(stallA, 67, 86, 0, 1);
    this.box(67, 85.5, 2.1, 0.9);
    this.putAt(stallB, 77, 86, 0, 1);
    this.box(77, 85.5, 2.1, 0.9);
    this.market = { x: 77, y: this.heightAt(77, 84.2), z: 84.2 };
    const stallC = M.buildStall(3, [0x5b3d86, 0xe4d4f6], 'potion');
    this.putAt(stallC, 72, 86, 0, 1);
    this.box(72, 85.5, 2.1, 0.9);
    const ax = 71.2;
    const az = 83.8;
    const ay = this.heightAt(ax, az);
    this.putAt(m.cauldron, ax, az, 0.3, 1.15);
    this.circle(ax, az, 0.42);
    this.lightSpots.push({ x: ax, y: ay + 0.7, z: az, color: 0x5dffb0 });
    this.alchemy = { x: ax, y: ay, z: az };

    const tentA = M.buildTent(1, 0x2f9a8e);
    const tentB = M.buildTent(2, 0x3c6fb5);
    this.putAt(tentA, 79, 66, 0.15, 1);
    this.box(79, 66, 1.7, 2.1);
    this.putAt(tentB, 64.5, 66.5, -0.2, 1);
    this.box(64.5, 66.5, 1.7, 2.1);

    this.putAt(m.well, TOWN.x, TOWN.z, 0, 1.15);
    this.circle(TOWN.x, TOWN.z, 1.25);

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const lx = TOWN.x + Math.cos(a) * 6.3;
      const lz = TOWN.z + Math.sin(a) * 5.2;
      const blocked = lz < 71.2 || lz > 82;
      if (!blocked) this.lamp(lx, lz);
    }
    this.torch(68.3, 70.9);
    this.torch(75.7, 70.9);

    const gpath = SMOOTH_PATHS.gate;
    for (let i = 4; i < gpath.length - 3; i += 5) {
      const [px, pz] = gpath[i];
      const side = (i / 5) % 2 === 0 ? 1 : -1;
      this.torch(px + side * 2.1, pz, 0xffa040);
    }
    const spath = SMOOTH_PATHS.south;
    for (let i = 8; i < 30; i += 6) {
      const [px, pz] = spath[i];
      this.torch(px + (i % 12 === 8 ? 2.1 : -2.1), pz, 0xffa040);
    }
    // Purple torches flank the Monster Gate, clear of the way in (the opening faces the town, +z).
    for (const [dx, dz] of [[-5.6, 2.4], [5.6, 2.4], [-5.2, -1.6], [5.2, -1.6], [-2.6, -4.6], [2.6, -4.6]]) {
      this.torch(GATE.x + dx, GATE.z + dz, 0xc27bff, m.torchPurple);
      markGateDressing(this, GATE.x + dx, GATE.z + dz);
    }

    this.putAt(m.barrel[0], 76.2, 70.2, 0.3, 1.25);
    this.circle(76.2, 70.2, 0.4);
    this.putAt(m.barrel[1], 76.9, 70.9, 1.1, 1.25);
    this.circle(76.9, 70.9, 0.4);
    this.putAt(m.crate[0], 76.2, 69.4, 0.1, 1.4);
    this.putAt(m.crate[1], 76.3, 69.4, 0.5, 1.2, { y: this.heightAt(76.3, 69.4) + 0.875 });
    this.box(76.3, 69.4, 0.55, 0.55);
    this.putAt(m.chest, 66.2, 70.6, 0.4, 1.3);
    this.circle(66.2, 70.6, 0.5);
    for (const [x, z, k] of [[68.6, 72, 0], [75.5, 72.2, 1], [60.2, 69.5, 2], [60.2, 77.8, 3], [84.2, 70.5, 1], [66.5, 84.3, 0], [79.6, 78.4, 2]]) {
      this.putAt(m.pots[k], x, z, hash2(x, z, 1) * 6, 1.2);
      this.circle(x, z, 0.3);
    }
    this.putAt(m.sign, 71.2, 88.2, 0.2, 1.2);
    this.putAt(m.sign, 83.2, 76.8, Math.PI / 2, 1.1);
    this.putAt(m.crate[0], 70.3, 86.7, 0.3, 1.2);
    this.putAt(m.barrel[0], 64.9, 86.7, 0.3, 1.1);
    this.circle(70.3, 86.7, 0.4);
    this.circle(64.9, 86.7, 0.4);

    this.fenceLine(58.8, 75.5, 58.8, 79);
    this.fenceLine(58.8, 83.5, 58.8, 88);
    this.fenceLine(64.0, 83.2, 66.6, 83.2);

    this.putAt(M.buildWagon(2), 63.8, 84.5, Math.PI * 0.08, 1.15);
    this.box(63.8, 84.5, 1.15, 0.7);
    this.putAt(m.crate[0], 62.4, 85.2, 0.4, 1.15);
    this.putAt(m.crate[1], 62.5, 85.2, 0.2, 1.05, { y: this.heightAt(62.5, 85.2) + 0.82 });
    this.circle(62.4, 85.2, 0.4);
    this.putAt(m.barrel[1], 65.2, 85.4, 0.6, 1.15);
    this.circle(65.2, 85.4, 0.4);
    this.putAt(m.crate[0], 82.8, 84.3, -0.3, 1.2);
    this.putAt(m.barrel[0], 83.6, 84.8, 0.5, 1.1);
    this.circle(82.8, 84.3, 0.4);
    this.circle(83.6, 84.8, 0.38);
    this.putAt(m.hay, 84.4, 78.6, 0.2, 0.95);
    this.circle(84.4, 78.6, 0.55);
    this.putAt(m.pots[2], 80.6, 70.6, 0.8, 1.15);
    this.circle(80.6, 70.6, 0.28);
    this.putAt(m.crate[1], 78.4, 87.3, 0.25, 1.1);
    this.circle(78.4, 87.3, 0.35);

    this.buildStorageCrate();
    this.buildSmithy();

    Object.assign((this.npcSpots ||= {}), {
      guild: { x: GUILD.x - 1.4, z: GUILD.z + 3.5 },
      smith: { x: this.smithy.smith.x, z: this.smithy.smith.z },
      alchemist: { x: 73.4, z: 83.6 },
      farmer: { x: 90, z: 82 },
      child: { x: 72, z: 80.5 },
      dalla: { x: 77, z: 83.8 },
      // Oakhollow's class trainers each keep a camp on the outskirts (src/world/trainerCamps.js).
      ...buildTrainerCamps(this),
      // The Enchanting Trainer, on the cobbles south-west of the well.
      otr_enchanter: { x: 68.0, z: 81.6 },
      // The Weaving Trainer, by her loom on the green above the pond.
      ...buildWeaverCorner(this),
      // The Leatherman Trainer, in the yard of his shop on the west side.
      ...buildLeatherShop(this),
    });
  }

  buildStorageCrate() {
    const kit = makeStorageCrate(7);
    const { x, z } = OAK_CRATE;
    const y = this.heightAt(x, z);
    const g = new THREE.Group();
    g.name = 'storage-crate';
    g.position.set(x, y, z);
    g.rotation.y = Math.PI / 2;
    g.scale.setScalar(CRATE_SCALE);
    const add = (parts, parent) => {
      for (const p of parts) {
        const mat = p.kind === 'solid' ? this.mats.solid : p.kind === 'glow' ? this.mats.glow : this.mats.window;
        const mesh = new THREE.Mesh(p.geo, mat);
        mesh.castShadow = p.kind === 'solid';
        mesh.receiveShadow = p.kind === 'solid';
        parent.add(mesh);
      }
    };
    add(kit.body, g);
    const lid = new THREE.Group();
    lid.position.set(kit.hinge.x, kit.hinge.y, kit.hinge.z);
    add(kit.lid, lid);
    g.add(lid);
    const flag = new THREE.Group();
    flag.position.set(kit.flagAt.x, kit.flagAt.y, kit.flagAt.z);
    add(kit.flag, flag);
    lid.add(flag);
    this.group.add(g);
    this.box(x, z, 1.15 * CRATE_SCALE, 1.35 * CRATE_SCALE);
    this.occupy(x, z, 1.6 * CRATE_SCALE);
    this.lightSpots.push({ x: x + 1.15 * CRATE_SCALE, y: y + 1.15 * CRATE_SCALE, z, color: 0xffc866 });
    this.storage = { x, y, z, group: g, lid, flag, open: false };
  }

  /**
   * Bram's smithy on the south rim of Greyrock Pit, just outside Oakhollow. A hunter walks in through the south
   * door: ore goes into bars at the forge, and bars become gear on the two anvils.
   */
  buildSmithy() {
    const hall = placeSmithy(this, { x: 89.6, z: 72.4, rot: 0, seed: 11, roof: 'teal', name: "Bram's" });
    hall.forge.name = "Bram's Forge";
    this.mapRoofs.push({ x0: hall.x - 4.2, x1: hall.x + 4.2, z0: hall.z - 3.2, z1: hall.z + 3.2, color: '#1f6f66' });
    this.smithy = hall;
    // Kept under the old names for the journal, the map and the forging sparks.
    this.forge = hall.anvils[0];
  }

  /**
   * Oakhollow's Monster Gate: a dark rune gate in the north wood, facing the town. Walk into it to climb to
   * the Budge Nest (src/world/budgeNest.js), the first of the Monster Gates.
   */
  buildGate() {
    this.gateY = this.heightAt(GATE.x, GATE.z);
    this.gatePortal = placeRuneGate(this, { name: 'oakhollow-gate', x: GATE.x, z: GATE.z, yaw: 0 });
    // Crystals growing out of the ground around it, behind and to the sides.
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.62;
      const cx = GATE.x + Math.cos(a) * 6.4;
      const cz = GATE.z + Math.sin(a) * 4.6;
      this.putAt(this.models.crystals[i % 3], cx, cz, a, 1.5);
      this.circle(cx, cz, 0.35);
      markGateDressing(this, cx, cz);
    }
  }

  buildFarm() {
    const m = this.models;
    const rng = new RNG(555);
    for (let z = FARM.z0; z <= FARM.z1; z++) {
      if ((z - FARM.z0) % 2 === 1) continue;
      for (let x = FARM.x0; x <= FARM.x1; x++) {
        const px = x + 0.5 + rng.range(-0.15, 0.15);
        const pz = z + 0.5 + rng.range(-0.1, 0.1);
        const ripe = hash2(x, z, 3) > 0.35;
        const list = ripe ? m.wheat : m.wheatGreen;
        this.putAt(list[Math.floor(rng.next() * list.length)], px, pz, Math.floor(rng.next() * 4) * (Math.PI / 2), 1, { cover: true, y: this.heightAt(px, pz) + 0.02 });
      }
    }
    const cx = (FARM.x0 + FARM.x1 + 1) / 2;
    const cz = (FARM.z0 + FARM.z1 + 1) / 2;
    this.putAt(m.scarecrow, cx, cz + 1.0, 0.3, 1.4);
    this.circle(cx, cz + 1, 0.3);
    const x0 = FARM.x0 - 0.7;
    const x1 = FARM.x1 + 1.7;
    const z0 = FARM.z0 - 0.7;
    const z1 = FARM.z1 + 1.7;
    this.fenceLine(x0, z0, x1, z0);
    this.fenceLine(x1, z0, x1, z1);
    this.fenceLine(x1, z1, x0, z1);
    this.fenceLine(x0, z0, x0, z0 + 4);
    this.fenceLine(x0, z0 + 8, x0, z1);
    for (const [x, z] of [[FARM.x0 - 2, FARM.z1 + 2.5], [FARM.x1 + 3, FARM.z0 + 1.5], [FARM.x1 + 3.7, FARM.z0 + 2.4], [FARM.x0 - 3, FARM.z0 - 2]]) {
      this.putAt(m.hay, x, z, hash2(x, z, 4) * 3, 1.5);
      this.circle(x, z, 0.7);
    }
  }

  buildWindmill() {
    const wm = M.buildWindmill(2);
    const x = 114;
    const z = 71;
    const y = this.heightAt(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = -Math.PI / 2 - 0.25;
    const makeMeshes = (parts, parent) => {
      for (const p of parts) {
        const mat = p.kind === 'solid' ? this.mats.solid : p.kind === 'glow' ? this.mats.glow : this.mats.window;
        const mesh = new THREE.Mesh(p.geo, mat);
        mesh.castShadow = p.kind === 'solid';
        mesh.receiveShadow = p.kind === 'solid';
        parent.add(mesh);
      }
    };
    makeMeshes(wm.body, g);
    const hubG = new THREE.Group();
    hubG.position.set(0, 5.8, 1.55);
    g.add(hubG);
    makeMeshes(wm.hub, hubG);
    const sailG = new THREE.Group();
    sailG.position.set(0, 0, 1.0);
    hubG.add(sailG);
    makeMeshes(wm.sails, sailG);
    this.group.add(g);
    this.windmillSails = sailG;
    this.circle(x, z, 1.9);
    this.windmillPos = { x, z };
  }

  /* ------------------------------ scattering ----------------------------- */
  scatterTrees() {
    const m = this.models;
    const rng = this.rng;
    const D = this.data;
    const dens = this.quality.scatter ?? this.quality.density;
    const step = 2.3;
    let giants = 0;
    const okSpot = (x, z) => {
      if (x < 4 || z < 4 || x > W - 4 || z > W - 4) return false;
      const i = this.idx(x, z);
      const h = D.H[i];
      if (h < 0.9) return false;
      if (this.nearPath(x, z, 2)) return false;
      const zn = D.zone[i];
      if (zn === ZONE.TOWN || zn === ZONE.FARM || zn === ZONE.GATE || zn === ZONE.WATER || zn === ZONE.LAKE || zn === ZONE.MINE) return false;
      if (Math.hypot(x - GATE.x, z - GATE.z) < 9) return false;
      if (Math.hypot(x - TOWN.x, z - TOWN.z) < 15) return false;
      if (WOOD_GROVES.some((g) => Math.hypot(x - g.x, z - g.z) < g.r)) return false;
      return true;
    };
    const addTree = (parts, x, z, scale, r) => {
      const rot = Math.floor(rng.next() * 4) * (Math.PI / 2);
      if (this.overLedge(x, z, 0.45 * scale)) return;
      this.putAt(parts, x, z, rot, scale);
      this.occupy(x, z, r * scale);
      this.circle(x, z, r * scale * 0.7);
      this.treeDots.push({ x, z });
    };
    for (let gz = 8; gz < W - 8; gz += step) {
      for (let gx = 8; gx < W - 8; gx += step) {
        const x = gx + rng.range(-1.1, 1.1);
        const z = gz + rng.range(-1.1, 1.1);
        const d = Math.hypot(x - CENTER.x, z - CENTER.z);
        if (d > 68) continue;
        if (!okSpot(x, z)) continue;
        const i = this.idx(x, z);
        const h = D.H[i];
        const fo = D.forest[i];
        const zn = D.zone[i];
        const roll = rng.next();
        if (zn === ZONE.MOUNTAIN || h > 8) {
          if (h > 15 || roll > 0.55 * dens + 0.1) continue;
          const s = rng.range(1.0, 1.7);
          if (!this.free(x, z, 1.1 * s)) continue;
          const list = h > 10 ? m.snowPines : m.pines;
          addTree(list[Math.floor(rng.next() * list.length)], x, z, s, 0.5);
        } else if (fo > 0.45) {
          if (roll > 0.8 * dens + 0.08) continue;
          const kind = rng.next();
          if (kind < 0.04 && z < 52 && giants < 22) {
            const s = rng.range(0.95, 1.25);
            if (!this.free(x, z, 3 * s)) continue;
            giants++;
            addTree(m.giants[Math.floor(rng.next() * m.giants.length)], x, z, s, 1.6);
          } else if (kind < 0.62) {
            const s = rng.range(0.95, 1.55);
            if (!this.free(x, z, 1.3 * s)) continue;
            addTree(m.pines[Math.floor(rng.next() * m.pines.length)], x, z, s, 0.5);
          } else if (kind < 0.9) {
            const pick = rng.next();
            const list = pick < 0.5 ? m.oaks : pick < 0.75 ? m.teal : pick < 0.92 ? m.blossoms : m.autumn;
            const s = rng.range(0.95, 1.4);
            if (!this.free(x, z, 1.7 * s)) continue;
            addTree(list[Math.floor(rng.next() * list.length)], x, z, s, 0.5);
          }
        } else if (zn === ZONE.FIELD) {
          if (roll > 0.045 * dens) continue;
          const pick = rng.next();
          const list = pick < 0.5 ? m.oaks : pick < 0.8 ? m.blossoms : pick < 0.9 ? m.autumn : m.pines;
          const s = rng.range(1.0, 1.4);
          if (!this.free(x, z, 2 * s)) continue;
          addTree(list[Math.floor(rng.next() * list.length)], x, z, s, 0.5);
        }
      }
    }
  }

  waterClear(x, z) {
    if (this.onDock(x, z, 1.6)) return false;
    return !FISH_SPOTS.some((f) => Math.hypot(f.x - x, f.z - z) < 1.9);
  }

  scatterCover() {
    const m = this.models;
    const rng = new RNG(999);
    const D = this.data;
    const dens = this.quality.scatter ?? this.quality.density;
    const pickOf = (list) => list[Math.floor(rng.next() * list.length)];
    const cover = { cover: true };
    for (let gz = 6; gz < W - 6; gz += 1.15) {
      for (let gx = 6; gx < W - 6; gx += 1.15) {
        const x = gx + rng.range(-0.55, 0.55);
        const z = gz + rng.range(-0.55, 0.55);
        const d = Math.hypot(x - CENTER.x, z - CENTER.z);
        if (d > 62) continue;
        const i = this.idx(x, z);
        const h = D.H[i];
        const zn = D.zone[i];
        if (D.pathMask[i] || zn === ZONE.FARM || zn === ZONE.MINE) continue;
        const fo = D.forest[i];
        const y = h;
        const rot = rng.next() * Math.PI * 2;
        if (h < WATER_Y) {
          if (h <= 0 && rng.next() < 0.035 && d < 55 && this.waterClear(x, z)) {
            const flower = rng.next() < 0.2;
            this.putAt(flower ? m.lily[2] : pickOf(m.lily.slice(0, 2)), x, z, rot, 1, { y: WATER_Y + 0.02, cover: true });
          }
          continue;
        }
        if (h <= 0.5 + 0.01 && h >= WATER_Y) {
          if (rng.next() < 0.16 * dens && this.waterClear(x, z)) this.putAt(pickOf(m.reeds), x, z, rot, 1, cover);
          continue;
        }
        if (zn === ZONE.TOWN || zn === ZONE.GATE) {
          if (!this.free(x, z, 0.5)) continue;
          if (rng.next() < 0.06 * dens) this.putOnGround(pickOf(m.tufts), x, z, rot, 1, cover);
          continue;
        }
        if (zn === ZONE.MOUNTAIN || h > 8) {
          if (h < 12 && rng.next() < 0.06 * dens && this.free(x, z, 0.3)) this.putOnGround(pickOf(m.tuftsForest), x, z, rot, 1, cover);
          if (rng.next() < 0.02) this.rock(x, z, rng, true);
          continue;
        }
        const roll = rng.next();
        if (!this.free(x, z, 0.35)) {
          continue;
        }
        const patch = fbm(x * 0.13 + 5, z * 0.13, 55, 3);
        if (fo > 0.45) {
          if (roll < 0.17 * dens) this.putOnGround(pickOf(m.tuftsForest), x, z, rot, 1, cover);
          else if (roll < 0.17 * dens + 0.1 * dens) this.putOnGround(pickOf(m.ferns), x, z, rot, 1.1, cover);
          else if (roll < 0.3 * dens + 0.026) {
            const r2 = rng.next();
            const list = r2 < 0.38 ? m.mushGlow : r2 < 0.65 ? m.mushRed : r2 < 0.82 ? m.mushBrown : m.mushPurple;
            this.putOnGround(pickOf(list), x, z, rot, 1.25, cover);
          } else if (roll < 0.3 * dens + 0.03 && z < 58) {
            const s = rng.range(0.8, 1.3);
            if (this.free(x, z, 1.2 * s)) {
              const pick = pickOf(m.bigMush);
              if (this.putOnGround(pick, x, z, rot, s)) {
                this.occupy(x, z, 0.8 * s);
                this.circle(x, z, 0.45 * s);
              }
            }
          } else if (roll < 0.3 * dens + 0.035) this.rock(x, z, rng, false);
          else if (roll < 0.3 * dens + 0.045 && this.free(x, z, 0.9)) {
            if (this.putOnGround(pickOf(m.bushes), x, z, rot, 1.1)) {
              this.occupy(x, z, 0.7);
              this.circle(x, z, 0.5);
            }
          }
        } else {
          const flowerPatch = patch > 0.56;
          if (flowerPatch && roll < 0.42 * dens) this.putOnGround(pickOf(m.flowers), x, z, rot, 1, cover);
          else if (roll < 0.27 * dens) this.putOnGround(rng.next() < 0.18 ? pickOf(m.tuftsGold) : pickOf(m.tufts), x, z, rot, 1, cover);
          else if (roll < 0.27 * dens + 0.012) this.rock(x, z, rng, false);
          else if (roll < 0.27 * dens + 0.02 && this.free(x, z, 0.9)) {
            if (this.putOnGround(pickOf(m.bushes), x, z, rot, 1.05)) {
              this.occupy(x, z, 0.7);
              this.circle(x, z, 0.5);
            }
          } else if (roll < 0.27 * dens + 0.024) this.putOnGround(pickOf(m.mushRed), x, z, rot, 1.1, cover);
        }
      }
    }
    for (let i = 0; i < 14; i++) {
      const x = rng.range(20, 124);
      const z = rng.range(14, 56);
      const y = this.heightAt(x, z);
      if (!this.playable(x, z) || y < 1 || this.nearPath(x, z, 2) || !this.free(x, z, 1.2)) continue;
      const stump = rng.next() < 0.5;
      const rotS = rng.next() * 6;
      if (!this.putOnGround(stump ? this.models.stumps[i % 2] : this.models.logs[i % 2], x, z, rotS, 1.3)) continue;
      this.occupy(x, z, 1.1);
      this.circle(x, z, 0.6);
    }
  }

  scatterBiomeDetail() {
    const dens = this.quality.scatter ?? this.quality.density;
    if (dens < 0.12) return;
    const m = this.models;
    const rng = new RNG(404);
    const cover = { cover: true };
    const pickOf = (list) => list[Math.floor(rng.next() * list.length)];
    const budget = Math.round((this.quality.id === 'low' ? 90 : this.quality.id === 'medium' ? 180 : 280) * dens);
    let put = 0;
    for (const land of this.lands || []) {
      const D = land.data;
      if (!D?.top) continue;
      const step = this.quality.id === 'low' ? 4.2 : 2.8;
      for (let gz = 8; gz < W - 8 && put < budget; gz += step) {
        for (let gx = 8; gx < W - 8 && put < budget; gx += step) {
          const x = land.x0 + gx + rng.range(-1.1, 1.1);
          const z = land.z0 + gz + rng.range(-1.1, 1.1);
          const lx = Math.floor(x) - land.x0;
          const lz = Math.floor(z) - land.z0;
          if (lx < 2 || lz < 2 || lx >= W - 2 || lz >= W - 2) continue;
          const i = lz * W + lx;
          if (D.pathMask[i] || D.zone[i] === ZONE.WATER || D.zone[i] === ZONE.FARM || D.zone[i] === ZONE.MINE) continue;
          const h = D.H[i];
          if (h < 0.9 || h > 8.5) continue;
          if (!this.free(x, z, 0.35)) continue;
          const t = D.top[i];
          const rot = rng.next() * Math.PI * 2;
          if (t === TILE.GRASS || t === TILE.FLOWER_GRASS) {
            const roll = rng.next();
            if (roll < 0.55) this.putOnGround(pickOf(m.tufts), x, z, rot, 1, cover);
            else if (roll < 0.82) this.putOnGround(pickOf(m.flowers), x, z, rot, 1, cover);
            else this.putOnGround(pickOf(m.rocks), x, z, rot, rng.range(0.55, 0.9), cover);
            put++;
          } else if (t === TILE.SAND) {
            const Ds = m.desert;
            if (rng.next() < 0.35 && Ds?.cactus) this.putOnGround(pickOf(Ds.cactus), x, z, rot, rng.range(0.7, 1.05));
            else if (Ds?.scrub && rng.next() < 0.7) this.putOnGround(pickOf(Ds.scrub), x, z, rot, rng.range(0.7, 1), cover);
            else this.putOnGround(pickOf(m.rocks), x, z, rot, rng.range(0.5, 0.85), cover);
            put++;
          } else if (t === TILE.SNOW || t === TILE.FROST_GRASS || t === TILE.ICE) {
            const A = m.arctic;
            if (A?.snowMounds && rng.next() < 0.45) this.putOnGround(pickOf(A.snowMounds), x, z, rot, rng.range(0.55, 0.9), cover);
            else if (A?.snowRocks) this.putOnGround(pickOf(A.snowRocks), x, z, rot, rng.range(0.5, 0.85), cover);
            else this.putOnGround(pickOf(m.rocks), x, z, rot, rng.range(0.45, 0.75), cover);
            put++;
          } else if (t === TILE.ASH || t === TILE.BASALT || t === TILE.CINDER) {
            const V = m.volcanic;
            if (V?.rocks && rng.next() < 0.6) this.putOnGround(pickOf(V.rocks), x, z, rot, rng.range(0.55, 0.9), cover);
            else this.putOnGround(pickOf(m.rocks), x, z, rot, rng.range(0.5, 0.8), cover);
            put++;
          }
        }
      }
    }
  }

  rock(x, z, rng, big) {
    const m = this.models;
    const list = big ? m.boulders : m.rocks;
    const s = big ? rng.range(1.4, 2.4) : rng.range(0.8, 1.4);
    if (!this.free(x, z, 0.9 * s)) return;
    const pick = list[Math.floor(rng.next() * list.length)];
    const rot = rng.next() * 6.28;
    if (this.overLedge(x, z, 0.45 * s)) return;
    this.putAt(pick, x, z, rot, s);
    this.occupy(x, z, 0.8 * s);
    this.circle(x, z, 0.5 * s);
  }

  flushInstances() {
    for (const b of this.instances.values()) {
      const mat = b.kind === 'solid' ? this.mats.solid : b.kind === 'cover' ? this.mats.cover : this.mats[b.kind];
      if (!mat || !b.matrices.length) continue;
      const mesh = new THREE.InstancedMesh(bodyOf(b.geo), mat, b.matrices.length);
      for (let i = 0; i < b.matrices.length; i++) mesh.setMatrixAt(i, b.matrices[i]);
      wearGround(mesh, b.geo, this.lands);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = b.kind === 'solid';
      mesh.receiveShadow = b.kind === 'solid' || b.kind === 'cover';
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      b.mesh = mesh;
      this.group.add(mesh);
      this.chunkMeshes.push(mesh);
      this.copies.add(mesh);
      this.leafRing.add(mesh, b.geo);
      if (b.detail) {
        mesh.userData.detail = b.detail;
        (this.detailGrid ||= new DetailGrid(DETAIL_CHUNK)).add(mesh, b.detail);
      }
    }
    this.instances.clear();
    this.detailAt = null;
  }

  /**
   * Show landscape detail only near (x, z). Far ground keeps its terrain and landmark props; the
   * dense groves, meadows and outcrops of the detail pass appear as the hunter approaches.
   */
  updateDetail(x, z, radius = this.detailRadius || DETAIL_RADIUS.high, force = false, motion) {
    if (!force) this.groundCover?.follow(x, z, motion);
    this.leafRing.follow(x, z, radius * LEAF_SHARE);
    if (!this.detailGrid) return;
    const at = this.detailAt;
    if (!force && at && (x - at.x) ** 2 + (z - at.z) ** 2 < 36 && at.r === radius) return;
    this.detailAt = { x, z, r: radius };
    const reach = radius + DETAIL_CHUNK * 0.71;
    this.detailGrid.follow(x, z, reach);
  }

  /** Park land that is now out of range, then reveal what is around the hunter. */
  streamAround(x, z, radius, budget = 24) {
    this.parkBeyond(x, z, radius);
    return this.revealAround(x, z, budget);
  }

  /**
   * Take distant land out of the scene before the first picture.
   * iPadOS kills the tab when the first frame uploads every tile at once.
   */
  parkBeyond(x, z, radius) {
    this.cleanup = null;
    this.parked ||= [];
    this.streamRadius = radius;
    World.prototype.parkRoots.call(this, x, z, radius, [this.group]);
    if (!this.sceneryGrid || this.sceneryGrid.rows !== this.parked) this.sceneryGrid = new SceneryGrid(this.parked);
  }

  /** Boot, teleports and map captures stay synchronous. Walking retires a snapshot in small slices. */
  beginCleanup() {
    this.cleanup = { roots: this.group.children.slice(), at: 0 };
  }

  cleanAround(x, z, deadline) {
    const job = this.cleanup;
    if (!job) return;
    // Use the current position even on a reversal. Newly revealed objects wait for the next sweep.
    while (job.at < job.roots.length && performance.now() < deadline) {
      const end = Math.min(job.at + 32, job.roots.length);
      this.parkRoots(x, z, this.streamRadius, job.roots, job.at, end);
      job.at = end;
    }
    if (job.at === job.roots.length) this.cleanup = null;
  }

  parkRoots(x, z, radius, roots, start = 0, end = roots.length) {
    const pull = (obj) => {
      if (!obj) return;
      if (obj === this.group || obj === this.cave?.group || obj === this.volcano?.group || obj === this.iceDen?.group || obj === this.budgeNest?.group || obj === this.varkarnDen?.group || obj === this.morrowDen?.group || obj === this.bellwardenDen?.group || obj === this.velthraDen?.group || obj === this.skyrendDen?.group || obj === this.quagmawDen?.group || obj === this.grimthreshDen?.group || obj === this.sobekarDen?.group || obj === this.pirateCove?.group || obj === this.sunlessCourt?.group || obj === this.tideDen?.group || this.casDens?.some((d) => d.group === obj) || this.throneDens?.some((d) => d.group === obj) || obj === this.fishingCharter?.group || obj === this.falenstineKeep?.group || obj === this.rift?.group) {
        for (const child of [...obj.children]) pull(child);
        return;
      }
      if (obj.name === 'gilantre-colosseum-signup-board' || obj.name === 'mg-water' || obj.name === 'mirrormere-falls' || obj.name === 'ground-cover') return;
      // Casindora streams its own tiles in and out.
      if (obj === this.casindora?.group || obj === this.gidra?.group) return;
      const sphere = meshSphere(obj);
      if (!sphere) {
        if (obj.children?.length) for (const child of [...obj.children]) pull(child);
        return;
      }
      const flat = Math.hypot(sphere.x - x, sphere.z - z);
      if (flat - sphere.r > radius) {
        const parent = obj.parent;
        obj.removeFromParent();
        const row = { obj, parent, sphere };
        this.parked.push(row);
        if (this.sceneryGrid?.rows === this.parked) this.sceneryGrid.add(row);
      } else if (obj.children?.length) {
        for (const child of [...obj.children]) pull(child);
      }
    };
    for (let i = start; i < end; i++) {
      const obj = roots[i];
      if (obj === this.group || obj.parent === this.group) pull(obj);
    }
  }

  /** Bring back the land around the hunter, a few pieces at a time so the upload stays small. */
  revealAround(x, z, budget = 24) {
    if (!this.parked?.length) return 0;
    const radius = this.streamRadius || 200;
    let grid = this.sceneryGrid;
    if (!grid || grid.rows !== this.parked || grid.order.size !== this.parked.length) {
      grid = this.sceneryGrid = new SceneryGrid(this.parked);
    }
    const region = grid.nearby(x, z, Math.max(6, radius));
    if (region.doneX === x && region.doneZ === z && region.doneRadius === radius) return 0;
    const near = [];
    for (const row of region.candidates) {
      const s = row.sphere || meshSphere(row.obj);
      const distance = s ? Math.hypot(s.x - x, s.z - z) : 0;
      const under = s && distance <= s.r + 6;
      if (!s || under || distance - s.r <= radius) near.push({ row, distance, under });
    }
    near.sort((a, b) => a.distance - b.distance || grid.order.get(a.row) - grid.order.get(b.row));
    let added = 0;
    const pending = [];
    for (const { row, under } of near) {
      grid.remove(row);
      if (!under && added >= budget) {
        pending.push(row);
        continue;
      }
      (row.parent || this.group).add(row.obj);
      if (!under) added++;
    }
    if (near.length) {
      // Keep the original stable tie order: distant rows first, then the sorted backlog.
      // A few new props on the edge should not allocate a copy of the whole continent.
      if (near.length <= 16) {
        for (const { row } of near) {
          this.parked.splice(this.parked.indexOf(row), 1);
        }
      } else {
        const moved = new Set(near.map(({ row }) => row));
        const keep = (row) => !moved.has(row);
        this.parked = grid.rows = this.parked.filter(keep);
      }
      for (const row of pending) {
        this.parked.push(row);
        grid.add(row);
      }
    }
    // A stationary player must keep draining any backlog, including after a teleport.
    if (!pending.length) {
      region.doneX = x;
      region.doneZ = z;
      region.doneRadius = radius;
    }
    return added;
  }

  /* -------------------------------- finalize ------------------------------- */
  finalize() {
    // Nothing stands in a gate's arch or its way in: trees, rocks or a stray camp from an earlier pass.
    this.gateCleared = clearGateGrounds(this);
    this.chunkMeshes ||= [];
    for (const [, b] of this.batches) {
      for (const kind of ['solid', 'cover', 'glow', 'window']) {
        if (b[kind].empty) continue;
        const geo = b[kind].toGeometry();
        b[kind].p = null;
        b[kind].n = null;
        b[kind].c = null;
        b[kind].i = null;
        const mat = kind === 'solid' ? this.mats.solid : kind === 'cover' ? this.mats.cover : this.mats[kind];
        if (!mat) continue;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = kind === 'solid';
        mesh.receiveShadow = kind === 'solid' || kind === 'cover';
        mesh.matrixAutoUpdate = false;
        this.group.add(mesh);
        this.chunkMeshes.push(mesh);
      }
    }
    this.batches.clear();
    this.flushInstances();

    const spots = this.lightSpots;
    const pos = new Float32Array(spots.length * 3);
    const col = new Float32Array(spots.length * 3);
    const phase = new Float32Array(spots.length);
    spots.forEach((s, i) => {
      pos.set([s.x, s.y, s.z], i * 3);
      const c = new THREE.Color(s.color);
      col.set([c.r, c.g, c.b], i * 3);
      // Fixed by the place, so a torch flickers alike on every screen (the halo shader runs on World 1's clock).
      phase[i] = seedHash(spotSeed(s.x, s.z, 0x7c4)) * 10;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
    this.haloMat ||= new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uNight: { value: 0 }, uGlow: { value: this.quality?.glow ?? 1 } },
      vertexShader: `
        attribute vec3 color; attribute float phase; uniform float uTime; uniform float uScale; uniform float uNight; uniform float uGlow;
        varying vec3 vCol; varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float fl = 0.85 + 0.15 * sin(uTime * 9.0 + phase * 3.0) * sin(uTime * 5.3 + phase);
          gl_PointSize = (4.2 + 2.4 * uNight) * fl * uGlow * uScale / -mv.z;
          vCol = color; vA = (0.5 + 0.5 * uNight) * fl * uGlow;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vA;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
          float a = pow(max(0.0, 1.0 - d), 2.2) * vA;
          gl_FragColor = vec4(vCol * a, a);
        }`,
    });
    const halos = new THREE.Points(g, this.haloMat);
    halos.frustumCulled = false;
    halos.renderOrder = 4;
    this.group.add(halos);
  }

  paintLandCanvas(data) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = W;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, W);
    if (data.inked) {
      img.data.set(inkLand(data));
      ctx.putImageData(img, 0, 0);
      return c;
    }
    for (let i = 0; i < W * W; i++) {
      const [r, g, b] = landMapRgb(data.top[i], data.dry?.[i] ? 1 : data.H[i], data.forest[i]);
      const sh = 1;
      img.data[i * 4] = r * sh;
      img.data[i * 4 + 1] = g * sh;
      img.data[i * 4 + 2] = b * sh;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /** Paint each of these lands' own picture (tileCanvas), with the trees, roofs, piers and marks that stand on it. */
  paintLands(lands) {
    for (const land of lands) this.tileCanvas[land.tileId] = this.paintLandCanvas(drawnData(land));
    const on = (p) => lands.find((l) => p.x >= l.x0 && p.z >= l.z0 && p.x < l.x0 + W && p.z < l.z0 + W);
    for (const t of this.treeDots) {
      const land = on(t);
      const canvas = land && this.tileCanvas[land.tileId];
      if (!canvas) continue;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(20,70,30,0.9)';
      ctx.fillRect(Math.floor(t.x - land.x0), Math.floor(t.z - land.z0), 1, 1);
    }
    paintMapDecks(this.tileCanvas, lands, this.mapRoofs || []);
    const bridge = this.forestBridge;
    paintMapDecks(this.tileCanvas, lands, [
      bridge && { x0: bridge.x - bridge.halfX, x1: bridge.x + bridge.halfX, z0: bridge.z - bridge.halfZ, z1: bridge.z + bridge.halfZ },
      this.dock && { x0: this.dock.x0, x1: this.dock.x1, z0: this.dock.z - this.dock.hw, z1: this.dock.z + this.dock.hw },
      ...(this.docks || []),
    ]);
    for (const p of this.teleports || []) {
      const land = on(p);
      const canvas = land && this.tileCanvas[land.tileId];
      if (!canvas) continue;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#5aa8d4';
      ctx.fillRect(Math.floor(p.x - land.x0) - 1, Math.floor(p.z - land.z0) - 1, 3, 3);
    }
    if (!lands.some((l) => l.role === 'oak')) return;
    const oak = this.tileCanvas[STARTER.id];
    const octx = oak.getContext('2d');
    const woodInk = { birch: '#7db24a', oak: '#3f9f47', maple: '#c45a28' };
    for (const n of this.treeNodes || []) {
      octx.fillStyle = woodInk[n.type] || '#7dcc4a';
      octx.fillRect(Math.floor(n.x) - 1, Math.floor(n.z) - 1, 3, 3);
    }
    if (this.waygate) {
      octx.fillStyle = '#7ef6ff';
      octx.fillRect(Math.floor(this.waygate.x) - 2, Math.floor(this.waygate.z) - 2, 4, 4);
    }
    octx.fillStyle = '#6a3d86';
    octx.fillRect(70, 84, 2, 2);
    if (this.dock) {
      octx.fillStyle = '#7a5230';
      octx.fillRect(Math.floor(this.dock.x0), Math.floor(this.dock.z - this.dock.hw), Math.ceil(this.dock.x1 - this.dock.x0), 2);
    }
    if (this.storage) {
      octx.fillStyle = '#3f7d79';
      octx.fillRect(Math.floor(this.storage.x) - 1, Math.floor(this.storage.z) - 1, 3, 3);
    }
    if (this.smithy) {
      octx.fillStyle = '#e07030';
      octx.fillRect(Math.floor(this.smithy.x) - 1, Math.floor(this.smithy.z) - 1, 3, 3);
    }
    octx.fillStyle = '#6b8a42';
    octx.fillRect(Math.floor(GUILD.x) - 1, Math.floor(GUILD.z) - 1, 3, 3);
    const south = this.tileCanvas[TILES.find((t) => t.kind === 'southford').id];
    const sctx = south.getContext('2d');
    sctx.fillStyle = '#b25cff';
    sctx.fillRect(CAVE_MOUTH.x - 2, CAVE_MOUTH.z - SOUTH_Z - 2, 5, 5);
  }

  /** A continent has joined the world: its lands' own pictures, and the map itself if it does not show it yet. */
  addToMap(lands, id) {
    this.paintLands(lands);
    // Gidra is on the map from the start, by its picture (showFar).
    if (id === 'gidra' || this.farShown?.has(id)) return;
    clearTimeout(this.casMapJob);
    this.casMapJob = null;
    this.buildMinimap();
  }

  /**
   * Paint the map: every land's own picture (tileCanvas), then the whole world's (minimapCanvas). `again`: after
   * the browser wiped them (repaintMaps), onto the same canvas, from the ground as it was worked out the first time.
   * A continent that is not made is drawn from its kept picture (showFar).
   */
  buildMinimap(again = false) {
    this.tileCanvas = {};
    this.farShown = new Set();
    this.paintLands(this.lands);
    let minX = 0;
    let minZ = 0;
    let maxX = W;
    let maxZ = W;
    for (const tile of TILES) {
      const o = originOf(tile);
      minX = Math.min(minX, o.x);
      minZ = Math.min(minZ, o.z);
      maxX = Math.max(maxX, o.x + W);
      maxZ = Math.max(maxZ, o.z + W);
    }
    // Casindora, east across the sea: the whole continent's tile grid is on the map, so its outline shows even where
    // nothing is built yet.
    const norMaxX = Math.max(...TILES.map((t) => originOf(t).x + W));
    const cas = continentById('casindora');
    const casX0 = (CASINDORA_TX0 - STARTER.tx) * W;
    const casZ0 = -STARTER.tz * W;
    if (cas) {
      minZ = Math.min(minZ, casZ0);
      maxX = Math.max(maxX, casX0 + cas.cols * W);
      maxZ = Math.max(maxZ, casZ0 + cas.rows * W);
    }
    // Gidra lies in the sea north of both, and is drawn from its picture (showFar): only open sea is painted there.
    const southZ = minZ;
    minZ = Math.min(minZ, FAR_MAPS.gidra.z);
    const px = MAP_PX;
    const mw = (maxX - minX) * px;
    const mh = (maxZ - minZ) * px;
    const north = (southZ - minZ) * px;
    // Working out the ground of the whole world and the far continent's coast takes seconds, so the finished picture
    // is kept (mapBase): painting the map again then costs a fraction of a second, where a hunter in a fight would
    // otherwise stand frozen.
    const kept = again && this.minimapCanvas?.width === mw && this.minimapCanvas.height === mh
      && this.mapBase?.width === mw && this.mapBase.height === mh - north;
    const map = kept ? this.minimapCanvas : document.createElement('canvas');
    if (!kept) {
      map.width = mw;
      map.height = mh;
    }
    const mctx = map.getContext('2d');
    mctx.imageSmoothingEnabled = false;
    const outline = { x0: casX0, z0: casZ0, seaX0: norMaxX - 14, minX, minZ: southZ, maxZ, px, tile: W, top: north };
    if (kept) {
      mctx.putImageData(this.mapBase, 0, north);
      paintNorthSea(mctx, north);
      framePlaymapCanvas(mctx);
      // (Framed already.)
      mctx.putImageData(this.mapBase, 0, north);
    }
    else {
      // Only Noreldin and the sea beside it are worked out here: east of that the far continent's outline covers it all.
      const rw = Math.min(mw, Math.round((outline.seaX0 - minX + 400) * px));
      const made = !this.raised.size || this.raised.has('noreldin');
      if (!made) {
        mctx.fillStyle = 'rgb(21,69,112)';
        mctx.fillRect(0, 0, mw, mh);
      }
      const rgba = made && rasterPlaymap({
        width: rw,
        height: mh - north,
        minX,
        minZ: southZ,
        scale: px,
        tileCanvas: this.tileCanvas,
        frame: false,
      });
      if (rgba) {
        const img = mctx.createImageData(rw, mh - north);
        img.data.set(rgba);
        mctx.putImageData(img, 0, north);
      }
      if (cas) {
        paintContinentOutline(mctx, cas, outline);
      }
      paintNorthSea(mctx, north);
      framePlaymapCanvas(mctx);
      // Casindora's built tiles are not on Noreldin's grid, so the raster above leaves them blank: lay the sea and each
      // painted land canvas straight onto the map at its own corner.
      // Until the continent is painted (paintCasindoraMap), Falenstine shows faded at its edges, never as a square.
      const falArea = falenstineArea(this.lands);
      const falPic = this.falenstineMapOverlay(falArea);
      if (falPic) {
        mctx.imageSmoothingEnabled = true;
        mctx.drawImage(falPic, (falArea.x0 - minX) * px, (falArea.z0 - minZ) * px, falPic.width * px, falPic.height * px);
        mctx.imageSmoothingEnabled = false;
      }
      this.mapBase = null;
      this.keepMapBase(map, !cas);
    }
    this.minimapCanvas = map;
    this.minimapOrigin = { x: minX, z: minZ };
    this.minimapScale = px;
    this.mapNorth = north;
    // The continent's own ground is painted after, over idle moments; the kept picture has it once that is done.
    if (cas && !(kept && this.mapBaseWhole)) {
      this.casMapDone = false;
      this.paintCasindoraMap(cas, outline);
    }
    void this.showFar();
  }

  /**
   * The continents that are not made, on the map all the same: each from its picture, taken from the finished map
   * (scripts/far-map.mjs), with the picture of each of its lands cut out of it.
   */
  async showFar() {
    const map = this.minimapCanvas;
    for (const [id, far] of Object.entries(FAR_MAPS)) {
      const always = id === 'gidra';
      if (!always && this.raised.has(id)) continue;
      let pic;
      try {
        pic = await farPicture(id);
      } catch {
        continue;
      }
      // The map was painted afresh, or the hunter got there, while the picture came.
      if (map !== this.minimapCanvas || (!always && this.raised.has(id))) continue;
      const o = this.minimapOrigin;
      const px = this.minimapScale;
      const ctx = map.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pic, (far.x - o.x) * px, (far.z - o.z) * px, far.w * px, far.h * px);
      for (const [tileId, x0, z0] of farTiles(id)) {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = W;
        c.getContext('2d').drawImage(pic, x0 - far.x, z0 - far.z, W, W, 0, 0, W, W);
        this.tileCanvas[tileId] = c;
      }
      this.farShown.add(id);
      if (!always) this.keepMapBase(map, this.casMapDone !== false);
    }
  }

  /**
   * Keep the map's pixels as they are now, to put back when the browser wipes it (repaintMaps): all but the northern sea,
   * which is quick to paint again. `whole`: the far
   * continent's ground is on it too. A picture with holes in it is not kept: the map was wiped while it was painted.
   */
  keepMapBase(map, whole) {
    let image = null;
    try {
      image = map.getContext('2d').getImageData(0, this.mapNorth || 0, map.width, map.height - (this.mapNorth || 0));
    } catch {
      return false;
    }
    // The ground covers the whole map, so every pixel is solid.
    const d = image?.data;
    if (!d?.length) return false;
    const step = Math.max(1, Math.floor(d.length / 4 / 997)) * 4;
    for (let i = 3; i < d.length; i += step) if (d[i] !== 255) return false;
    this.mapBase = image;
    this.mapBaseWhole = !!whole;
    return true;
  }

  /**
   * Paint the minimap and the world map again, from the ground itself. The browser wipes them when it loses its
   * graphics for a moment (engine/graphicsLoss.js), and they are otherwise painted once, as the world is built.
   */
  repaintMaps() {
    if (typeof document === 'undefined' || !this.minimapCanvas) return false;
    // The continent's painting is spread over idle moments: one that is under way would finish on the wiped map.
    clearTimeout(this.casMapJob);
    this.casMapJob = null;
    this.buildMinimap(true);
    // The tiles of Casindora built round the hunter were painted on as they arrived (casindoraStream.js).
    for (const land of [this.casindora, this.gidra]) for (const tile of land?.tiles?.values?.() || []) land.paintMap(tile);
    return true;
  }

  /**
   * Falenstine's detailed picture (roofs, walls, fields) for the world map, as a canvas one pixel per unit: land
   * only, fading out towards every edge along a wandering line, so it sits in the continent with no square
   * (falMapBlend.js). Null without Falenstine.
   */
  falenstineMapOverlay(fal) {
    if (!fal || typeof document === 'undefined') return null;
    const fw = fal.x1 - fal.x0;
    const fh = fal.z1 - fal.z0;
    const tmp = document.createElement('canvas');
    tmp.width = fw;
    tmp.height = fh;
    const tctx = tmp.getContext('2d');
    for (const l of this.lands) if (l.kind === 'falenstine' && this.tileCanvas[l.tileId]) tctx.drawImage(this.tileCanvas[l.tileId], l.x0 - fal.x0, l.z0 - fal.z0);
    const pix = tctx.getImageData(0, 0, fw, fh);
    for (let lz = 0; lz < fh; lz++)
      for (let lx = 0; lx < fw; lx++) {
        const c = fal.cell(fal.x0 + lx + 0.5, fal.z0 + lz + 0.5);
        pix.data[(lz * fw + lx) * 4 + 3] = c ? Math.round(255 * falOverlayAlpha(fal, lx, lz, c.H < WATER_Y)) : 0;
      }
    tctx.putImageData(pix, 0, 0);
    return tmp;
  }

  /**
   * Casindora's real ground on the world map: the whole continent sampled from the terrain generator, with its
   * rivers, lava and roads stroked on top, so the map is complete before a hunter has walked any of it. The work is
   * spread over idle slices; tiles that have streamed in meanwhile (and Falenstine's country) are drawn back on top.
   */
  paintCasindoraMap(cas, outline) {
    const casX0 = outline.x0;
    const casZ0 = outline.z0;
    if (typeof document === 'undefined' || this.casMapJob) return;
    const it = casMapRaster(2);
    const finish = (r) => {
      const map = this.minimapCanvas;
      if (!map) return;
      // Falenstine is worked into the continent's own painting, as the tiles round it are in the world.
      const fal = falenstineArea(this.lands);
      blendFalenstineRaster(r, casX0, casZ0, fal);
      const base = document.createElement('canvas');
      base.width = r.w;
      base.height = r.h;
      const bctx = base.getContext('2d');
      const img = bctx.createImageData(r.w, r.h);
      for (let i = 0; i < r.w * r.h; i++) {
        const [cr, cg, cb] = landMapRgb(r.top[i], r.water[i] > 0 ? -r.water[i] : Math.max(r.H[i], WATER_Y), r.forest[i]);
        img.data[i * 4] = cr;
        img.data[i * 4 + 1] = cg;
        img.data[i * 4 + 2] = cb;
        // Deep sea is left clear, so the open ocean under it carries on with no edge round the continent.
        img.data[i * 4 + 3] = r.sea[i] ? 255 * (1 - smoothstep(0.5, 2.6, r.water[i])) : 255;
      }
      bctx.putImageData(img, 0, 0);
      const o = this.minimapOrigin;
      const px = this.minimapScale;
      const ctx = map.getContext('2d');
      paintContinentOutline(ctx, cas, { ...outline, seaOnly: true });
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(base, (casX0 - o.x) * px, (casZ0 - o.z) * px, r.w * r.step * px, r.h * r.step * px);
      ctx.translate((casX0 - o.x) * px, (casZ0 - o.z) * px);
      ctx.scale(px, px);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const plan = casFeatures();
      const stroke = (lines, color, widthOf) => {
        for (const ln of lines) {
          const pts = ln.line?.pts;
          if (!pts?.length) continue;
          ctx.strokeStyle = color;
          ctx.lineWidth = widthOf(ln);
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.stroke();
        }
      };
      const mid = (a) => (Array.isArray(a) || ArrayBuffer.isView(a) ? a[Math.floor(a.length / 2)] : a) || 2;
      stroke(plan.rivers, 'rgb(72,134,186)', (r2) => Math.max(2.2, mid(r2.width) * 2));
      stroke(plan.lava, 'rgb(255,110,30)', (r2) => Math.max(2, mid(r2.width) * 2));
      stroke(plan.roads, 'rgb(150,160,92)', (r2) => Math.max(2, r2.half * 1.6));
      ctx.restore();
      ctx.imageSmoothingEnabled = false;
      // Falenstine's detail (roofs, walls, fields) over the ground it was just blended into: land only, fading out
      // towards every edge along a wandering line, so no square shows (falMapBlend.js).
      const overlay = this.falenstineMapOverlay(fal);
      if (overlay) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(overlay, (fal.x0 - o.x) * px, (fal.z0 - o.z) * px, overlay.width * px, overlay.height * px);
        ctx.imageSmoothingEnabled = false;
      }
      for (const [id, at] of this.casMapTiles || []) if (this.tileCanvas[id]) ctx.drawImage(this.tileCanvas[id], (at.x0 - o.x) * px, (at.z0 - o.z) * px, W * px, W * px);
      framePlaymapCanvas(ctx, (outline.seaX0 - o.x) * px, outline.top);
      this.casMapDone = true;
      this.keepMapBase(map, true);
      void this.showFar();
    };
    const slice = () => {
      const until = performance.now() + 7;
      let r = it.next();
      while (!r.done && performance.now() < until) r = it.next();
      if (r.done) finish(r.value);
      else this.casMapJob = setTimeout(slice, 16);
    };
    this.casMapJob = setTimeout(slice, 1500);
  }

  /** Every storage crate in the world: Oakhollow's, the Falenstine Vault's, the Gilantre Vault's, the Deepwell Mining Camp's and the Windward Vault's. They all open one storage box. */
  storageCrates() {
    return [this.storage, this.falenstine?.stations?.storage, this.gilantreVault?.crate, this.deepwellCamp?.crate, this.windwardVault?.crate].filter(Boolean);
  }

  update(dt, t) {
    if (this.windmillSails) this.windmillSails.rotation.z = (t * 0.5) % (Math.PI * 2);
    // Every storage crate: the lid opens while any hunter nearby uses it (main.js).
    for (const crate of this.storageCrates()) {
      if (!crate?.lid) continue;
      const target = crate.open ? -1.12 : 0;
      crate.lid.rotation.x += (target - crate.lid.rotation.x) * Math.min(1, dt * 5);
      if (crate.flag) crate.flag.rotation.y = Math.PI / 2 + Math.sin(t * 1.7) * 0.45;
    }
    this.waterMat.uniforms.uTime.value = t;
    this.groundCover?.tick(t);
    this.falls?.update(t);
    this.waterMat.uniforms.uCloudTime.value = cloudShadowUniforms.uCloudTime.value;
    this.waterMat.uniforms.uCloudAmt.value = cloudShadowUniforms.uCloudAmt.value;
    this.waterMat.uniforms.uCloudDark.value = cloudShadowUniforms.uCloudDark.value;
    this.waterMat.uniforms.uCloudForce.value = cloudShadowUniforms.uCloudForce.value;
    this.haloMat.uniforms.uTime.value = t;
    if (this.lavaHaloMat) this.lavaHaloMat.uniforms.uTime.value = t;
    this.waygate?.tick(t);
    this.rangerStable?.tick(t);
    this.ridingStable?.tick(t, dt);
    for (const g of this.runeGates || []) g.tick(t);
    this.instanceLife?.tick();
    const gate = this.teleportFx;
    if (gate) {
      gate.curtainMat.uniforms.uTime.value = t;
      for (const mat of gate.ringMats) mat.uniforms.uTime.value = t;
      const beat = 0.5 + 0.5 * Math.sin(t * 2.4);
      for (const site of this.teleports) {
        if (!site.light) continue;
        site.light.intensity = 1.4 + beat * 1.1;
        site.light.color.setHex(beat > 0.72 ? 0xffffff : 0xd6f3ff);
      }
    }
  }

  /** The dens, each its own small map: the Darksycle cave, the Volcano Den, the Frozen Throne, the Budge Nest and the castle of Falenstine (the city itself is open world). */
  get dens() {
    return [this.cave, this.volcano, this.iceDen, this.budgeNest, this.tideDen, this.fishingCharter, this.falenstineKeep, this.varkarnDen, this.morrowDen, this.bellwardenDen, this.velthraDen, this.skyrendDen, this.quagmawDen, this.grimthreshDen, this.sobekarDen, this.pirateCove, this.sunlessCourt, ...(this.throneDens || []), ...(this.casDens || [])].filter(Boolean);
  }

  /** The den whose map holds this position, if any. */
  denAt(x, z) {
    return this.dens.find((d) => d.contains(x, z)) || null;
  }

  hideDens() {
    for (const d of this.dens) d.group.visible = false;
  }

  /** Make `den` the one on screen and hide the other. */
  showDen(den) {
    this.hideDens();
    this.den = den || this.cave;
    this.den.prepare?.();
    if (this.den.opened === false) this.den.opened = true;
    this.den.group.visible = true;
  }

  /** Dark rune gates beside Volcanum's lair and on the yeti peak. */
  placeRuneGates() {
    const L = this.volcanumLair;
    if (L) {
      // On the side the hunter climbs from, facing them.
      const t = L.toward || { x: 0, z: 1 };
      placeRuneGate(this, { name: 'volcanum-gate', x: L.x + t.x * 9, z: L.z + t.z * 9, yaw: Math.atan2(t.x, t.z) });
    }
    const P = this.yetiPeak;
    if (P) {
      // At the top of the ramp, facing down it.
      const a = P.ramp ?? 0;
      placeRuneGate(this, { name: 'yeti-gate', x: P.x + Math.cos(a) * 10.5, z: P.z + Math.sin(a) * 10.5, yaw: Math.atan2(Math.cos(a), Math.sin(a)) });
    }
  }

  /** Mirrormere's rune gate on the Lagoon, south of the waterfall lake: the way into the Drowned Grotto. */
  placeGrottoGate() {
    if (!this.tideDen || !this.lands?.some((l) => l.kind === 'lagoon')) return;
    const g = this.tideDen.outerGate;
    placeRuneGate(this, { name: 'grotto-gate', x: g.x, z: g.z, yaw: g.yaw });
  }

  /** The rune gate on the open sand west of the Oasis: the way into the Ironhide Hollow, Varkarn's lair. */
  placeIronhideGate() {
    if (!this.varkarnDen || !this.lands?.some((l) => l.desert)) return;
    const g = this.varkarnDen.outerGate;
    placeRuneGate(this, { name: 'ironhide-gate', x: g.x, z: g.z, yaw: g.yaw });
    // Amber crystals of the living vein break the sand in an arc behind it.
    const amber = [1, 2, 3].map((k) => M.buildCrystal(k + 40, 0xffb040));
    for (let i = 0; i < 7; i++) {
      const a = g.yaw + Math.PI + (i - 3) * 0.5;
      const reach = 6.2 + (i % 2) * 1.4;
      const cx = g.x + Math.sin(a) * reach;
      const cz = g.z + Math.cos(a) * reach;
      this.putAt(amber[i % 3], cx, cz, a, 2.2 + (i % 3) * 0.7);
      this.circle(cx, cz, 0.45);
      markGateDressing(this, cx, cz);
    }
    this.lightSpots.push({ x: g.x + Math.sin(g.yaw) * 2, y: this.heightAt(g.x, g.z) + 2.4, z: g.z + Math.cos(g.yaw) * 2, color: 0xffb040 });
  }

  /** The rune gate in the Southmead jungle, by the Tyrant Rex's ground: the way down into the Primeval Basin, Sobekar's lair. */
  placeBasinGate() {
    if (!this.sobekarDen || !this.jungle?.lands?.length) return;
    placeBasinGate(this);
  }

  /** The rune gate in the cave mouth of Blacktide Rock, on the Shellbeach coast: the way down into Blacktide Cove, the Pirate King's lair. */
  placeCoveGate() {
    if (!this.pirateCove || !this.lands?.some((l) => l.kind === 'shellbeach')) return;
    placeCoveGate(this);
  }

  /** The rune gate on the sea bed off Vinecrest, at the foot of the Drowned Stair: the way into the Sunless Court, the Dark Prince's hall. */
  placeSunlessGate() {
    if (!this.sunlessCourt || !this.lands?.some((l) => l.kind === 'vinecrest')) return;
    placeSunlessGate(this);
  }

  /** The rune gates in the courtyards of Dawnspire and Hellspire: the ways in to the Holy Juggernaut's throne and the Shadow King's. */
  placeThroneGates() {
    if (!this.throneDens || !this.holyKeep || !this.demonKeep) return;
    placeThroneGates(this);
  }

  /** The rune gate on Wyndmere Moor in the Falenstine Marches: the way into the Antlered Barrow, Morrowgaunt's lair. */
  placeBarrowGate() {
    if (!this.morrowDen || !this.lands?.some((l) => l.kind === 'falenstine')) return;
    placeBarrowMoor(this);
  }

  /**
   * The rune gate on Greywatch Strand, where the East Road ends above the shore: the way down into the Sunken
   * Belfry, Bellwarden's lair. A fishing boat lies wrecked beside it and sea-worn rocks stand round it.
   */
  placeBelfryGate() {
    if (!this.bellwardenDen || !this.lands?.some((l) => l.kind === 'falenstine')) return;
    const g = this.bellwardenDen.outerGate;
    this.buildGroundY = BELLWARDEN_DEN.outer.y;
    placeRuneGate(this, { name: 'belfry-gate', x: g.x, z: g.z, yaw: g.yaw });
    // The wreck, heeled over on the seaward side.
    const wreck = buildBelfryWreck(3);
    const side = (d, f) => [g.x + Math.cos(g.yaw) * d + Math.sin(g.yaw) * f, g.z - Math.sin(g.yaw) * d + Math.cos(g.yaw) * f];
    const [wx, wz] = side(8.5, -1.5);
    this.putAt(wreck, wx, wz, g.yaw + 1.25, 0.95);
    for (let d = -2; d <= 2; d++) this.circle(wx + Math.sin(g.yaw + 1.25) * d * 1.25, wz + Math.cos(g.yaw + 1.25) * d * 1.25, 1.1);
    // Sea-worn rocks in an arc behind it, and two by the path.
    const m = this.models;
    for (let i = 0; i < 7; i++) {
      const a = g.yaw + Math.PI + (i - 3) * 0.48;
      const reach = 6.4 + (i % 2) * 1.6;
      const cx = g.x + Math.sin(a) * reach;
      const cz = g.z + Math.cos(a) * reach;
      this.putAt(i % 3 === 0 ? m.boulders[i % 2] : m.rocks[i % 4], cx, cz, a * 3, 1 + (i % 3) * 0.35);
      this.circle(cx, cz, 0.7);
    }
    for (const [d, f, k] of [[-5.5, 3.5, 0], [6, 4.5, 1]]) {
      const [cx, cz] = side(d, f);
      this.putAt(m.boulders[k], cx, cz, d, 0.9);
      this.circle(cx, cz, 0.7);
    }
    this.lightSpots.push({ x: g.x + Math.sin(g.yaw) * 2, y: this.heightAt(g.x, g.z) + 2.4, z: g.z + Math.cos(g.yaw) * 2, color: 0x7affd8 });
    this.buildGroundY = null;
  }

  /**
   * The rune gate in a clearing of Elmstead Wood, the north tile of the Falenstine Marches: the way into the
   * Briarheart Hollow, Velthra's lair under the ancient elm that stands behind it. Briars ring the clearing.
   */
  placeBriarheartGate() {
    if (!this.velthraDen || !this.lands?.some((l) => l.kind === 'falenstine')) return;
    const g = this.velthraDen.outerGate;
    this.buildGroundY = VELTHRA_DEN.outer.y;
    placeRuneGate(this, { name: 'briarheart-gate', x: g.x, z: g.z, yaw: g.yaw });
    // The ancient elm the hollow lies under, just behind the gate.
    const bx = g.x - Math.sin(g.yaw) * 9;
    const bz = g.z - Math.cos(g.yaw) * 9;
    this.putAt(this.models.oaks[2], bx, bz, 0.7, 2.6);
    this.circle(bx, bz, 1.6);
    // Thorny brambles and crimson flowers in an arc round the back of the clearing.
    const m = this.models;
    for (let i = 0; i < 9; i++) {
      const a = g.yaw + Math.PI + (i - 4) * 0.36;
      const reach = 5.6 + (i % 3) * 0.9;
      const cx = g.x + Math.sin(a) * reach;
      const cz = g.z + Math.cos(a) * reach;
      const list = i % 3 === 1 ? m.flowers : m.ferns;
      if (list?.length) this.putAt(list[i % list.length], cx, cz, a, 1.3 + (i % 2) * 0.3);
    }
    this.lightSpots.push({ x: g.x + Math.sin(g.yaw) * 2, y: this.heightAt(g.x, g.z) + 2.4, z: g.z + Math.cos(g.yaw) * 2, color: 0xff6a7a });
    this.buildGroundY = null;
  }

  /**
   * The rune gate on the open down of Highreach Downs, the north-west tile of the Falenstine Marches: the way into
   * the Thunderhold Aerie, Skyrend's lair in the chalk cliffs. A lightning-split oak stands behind it.
   */
  placeAerieGate() {
    if (!this.skyrendDen || !this.lands?.some((l) => l.kind === 'falenstine')) return;
    this.buildGroundY = SKYREND_DEN.outer.y;
    placeAerieGate(this);
    this.buildGroundY = null;
  }

  /**
   * The rune gate among the reeds and mire pools of Saltmarch Hollow, the west tile of the Marches' middle row: the
   * way down into the Drowned Fen, Quagmaw's lair under the salt marsh (dressing in src/world/quagmawDen.js).
   */
  placeFenGate() {
    if (!this.quagmawDen || !this.lands?.some((l) => l.kind === 'falenstine')) return;
    this.buildGroundY = QUAGMAW_DEN.outer.y;
    placeFenGate(this);
    this.buildGroundY = null;
  }

  /**
   * The Sundered Door: the rune gate against the cliff in the bay beside the King's Road, just below Durnhal Hold.
   * It is the way down into the Blackrock Delve, the dark dwarfs' halls (src/world/blackrockDelve.js).
   */
  placeDelveGate() {
    if (!this.blackrockDelve || !this.lands?.some((l) => l.kind === 'falenstine')) return;
    const g = this.blackrockDelve.outerGate;
    const y = CAS_DENS.blackrock.outer.y;
    this.buildGroundY = y;
    placeRuneGate(this, { name: 'blackrock-gate', x: g.x, z: g.z, y, yaw: g.yaw });
    // Nobody walks through the gate's opening and out of its back, into the cliff.
    for (let d = -4.6; d <= 4.61; d += 1.15) this.circle(g.x - Math.sin(g.yaw) * 2.9 + Math.cos(g.yaw) * d, g.z - Math.cos(g.yaw) * 2.9 - Math.sin(g.yaw) * d, 0.9);
    this.lightSpots.push({ x: g.x + 2.6, y: y + 2.6, z: g.z, color: 0xff7a1a });
    this.buildGroundY = null;
  }

  /**
   * A rune gate at the side of a level piece of ground, facing into it: the way down into the Titan's Fold (Oneye
   * Mesa, src/world/titanFold.js), the Emberdeep (Cindereye Camp, src/world/emberdeep.js), the Hellmaw (the Broken
   * Seal, src/world/hellmaw.js), the Tomb of Riddles (the Buried Sphinx, src/world/riddleTomb.js), the Starfall Orrery
   * (the Fallen Sphere, src/world/starfallOrrery.js), Castle Sangrave (the Sable Gatehouse, src/world/castleSangrave.js),
   * Castle Hollowmere (the Drowned Road, src/world/hollowmere.js) or the Loomdeep (the Silent Well, src/world/loomdeep.js).
   */
  placeCampGate(den, def, name, color) {
    if (den && this.lands?.some((l) => l.kind === 'falenstine')) this.placeGateOf(den, def, name, color);
  }

  /** The rune gate of a den, at the door its plan gives it, with a light before it. */
  placeGateOf(den, def, name, color) {
    const g = den.outerGate;
    const y = def.outer.y;
    this.buildGroundY = y;
    placeRuneGate(this, { name, x: g.x, z: g.z, y, yaw: g.yaw });
    // Nobody walks through the gate's opening and out of its back.
    for (let d = -4.6; d <= 4.61; d += 1.15) this.circle(g.x - Math.sin(g.yaw) * 2.9 + Math.cos(g.yaw) * d, g.z - Math.cos(g.yaw) * 2.9 - Math.sin(g.yaw) * d, 0.9);
    this.lightSpots.push({ x: g.x + 2.6, y: y + 2.6, z: g.z, color });
    this.buildGroundY = null;
  }

  /**
   * The rune gate in Hollin Fields, the middle tile east of the King's Road in the Falenstine Marches: it stands in the
   * burned doorway of the old tithe barn off the Farm Road, the way down into the Last Sheaf, Grimthresh's lair.
   */
  placeSheafGate() {
    if (!this.grimthreshDen || !this.lands?.some((l) => l.kind === 'falenstine')) return;
    this.buildGroundY = GRIMTHRESH_DEN.outer.y;
    placeTitheBarn(this);
    this.buildGroundY = null;
  }

}

export { smoothstep };

const mapHexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** The world map's colour for one cell of land: its surface tile, height and tree cover. */
export function landMapRgb(t, h, forest = 0) {
    let r = 90;
    let g = 150;
    let b = 70;
    if (h < WATER_Y) {
      // Water by depth: pale in the shallows, the open sea's deep blue at the sea floor, so a coast's
      // own water runs straight into the open-ocean tiles on the map with no square seam.
      const k = smoothstep(0.1, -2.2, h);
      [r, g, b] = [80 + (21 - 80) * k, 145 + (69 - 145) * k, 195 + (112 - 195) * k];
    }
    else if (t === TILE.SNOW) [r, g, b] = [168, 186, 210];
    else if (t === TILE.ICE) [r, g, b] = [132, 176, 206];
    else if (t === TILE.FROST_GRASS) [r, g, b] = [148, 186, 156];
    else if (t === TILE.BASALT || t === TILE.OBSIDIAN) [r, g, b] = [52, 50, 58];
    else if (t === TILE.ASH) [r, g, b] = [96, 94, 100];
    else if (t === TILE.LAVA) [r, g, b] = [255, 110, 30];
    else if (t === TILE.CINDER) [r, g, b] = [86, 52, 40];
    else if (t === TILE.FLAGSTONE) [r, g, b] = [198, 170, 118];
    else if (t === TILE.STONE || t === TILE.MOSS_STONE || t === TILE.DARK_STONE) [r, g, b] = [138, 124, 98];
    else if (t === TILE.COBBLE) [r, g, b] = [204, 172, 118];
    else if (t === TILE.PATH) [r, g, b] = [190, 160, 110];
    else if (t === TILE.SAND) [r, g, b] = [225, 205, 150];
    else if (t === TILE.GRAVEL) [r, g, b] = [168, 146, 108];
    else if (t === TILE.DIRT) [r, g, b] = [150, 112, 78];
    else if (t === TILE.FARMLAND) [r, g, b] = [200, 170, 70];
    else {
      const fo = forest;
      [r, g, b] = [105 - fo * 28, 175 - fo * 30, 75 - fo * 8];
    }
    // (Under water a gravel bed is not ground: mixing grass into it turned Oakhollow's river and lake green.)
    if (h >= WATER_Y && (t === TILE.FLAGSTONE || t === TILE.COBBLE || t === TILE.PATH || t === TILE.GRAVEL)) {
      const k = 0.62;
      r = r * (1 - k) + GRASS_MAP[0] * k;
      g = g * (1 - k) + GRASS_MAP[1] * k;
      b = b * (1 - k) + GRASS_MAP[2] * k;
    }
    const sh = 0.9 + clamp(h / 18, 0, 1) * 0.08;
  return [r * sh, g * sh, b * sh];
}

const outlineHash = (x, z) => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
function mapNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = outlineHash(ix, iz) + (outlineHash(ix + 1, iz) - outlineHash(ix, iz)) * sx;
  const b = outlineHash(ix, iz + 1) + (outlineHash(ix + 1, iz + 1) - outlineHash(ix, iz + 1)) * sx;
  return a + (b - a) * sz;
}

/**
 * Paints a continent's base outline on the world map: open sea from Noreldin's east edge across to it, then each
 * land tile in its biome colour, with a coastline smoothed between tiles and roughened by noise so it reads as land,
 * not a grid of squares. Built tiles are drawn over this afterwards from their real terrain.
 */
export function paintContinentOutline(ctx, cont, { x0, z0, seaX0, minX, minZ, maxZ, px, tile, seaOnly = false, top = 0 }) {
  const sea = [21, 69, 112];
  const deep = [16, 54, 92];
  const sx0 = Math.max(0, Math.round((seaX0 - minX) * px));
  const w = ctx.canvas.width - sx0;
  const h = Math.round((maxZ - minZ) * px);
  if (w <= 0 || h <= 0) return;
  const img = ctx.getImageData(sx0, top, w, h);
  const d = img.data;
  const land = (tx, tz) => {
    if (seaOnly || tx < 0 || tz < 0 || tx >= cont.cols || tz >= cont.rows) return 0;
    return cont.at(tx, tz).biome === 'sea' ? 0 : 1;
  };
  const colors = new Map();
  const colorOf = (t) => {
    if (!colors.has(t.color)) colors.set(t.color, mapHexRgb(t.color || '#9fbf6a'));
    return colors.get(t.color);
  };
  for (let y = 0; y < h; y++) {
    const wz = minZ + y / px;
    for (let x = 0; x < w; x++) {
      const wx = seaX0 + x / px;
      // Tile-space position (centre of tile = integer + 0.5).
      const u = (wx - x0) / tile;
      const v = (wz - z0) / tile;
      const fu = u - 0.5;
      const fv = v - 0.5;
      const iu = Math.floor(fu);
      const iv = Math.floor(fv);
      const tu = fu - iu;
      const tv = fv - iv;
      const l0 = land(iu, iv) + (land(iu + 1, iv) - land(iu, iv)) * tu;
      const l1 = land(iu, iv + 1) + (land(iu + 1, iv + 1) - land(iu, iv + 1)) * tu;
      const lw = l0 + (l1 - l0) * tv + (mapNoise(wx / 40, wz / 40) - 0.5) * 0.38 + (mapNoise(wx / 11, wz / 11) - 0.5) * 0.12;
      const i = (y * w + x) * 4;
      const under = [d[i], d[i + 1], d[i + 2]];
      let rgb;
      if (lw > 0.5) {
        // Wobble the lookup so biome borders wander instead of following the tile grid.
        const ju = u + (mapNoise(wx / 30 + 7, wz / 30) - 0.5) * 0.7;
        const jv = v + (mapNoise(wx / 30, wz / 30 + 13) - 0.5) * 0.7;
        const t = cont.at(Math.min(cont.cols - 1, Math.max(0, Math.floor(ju))), Math.min(cont.rows - 1, Math.max(0, Math.floor(jv))));
        const c = t.biome === 'sea' ? mapHexRgb('#e4d2a0') : colorOf(t);
        const shade = 0.9 + mapNoise(wx / 9, wz / 9) * 0.16;
        const beach = lw < 0.56 ? 1 : 0;
        rgb = beach ? [228, 210, 160] : [c[0] * shade, c[1] * shade, c[2] * shade];
      } else {
        const k = Math.min(1, Math.max(0, (0.5 - lw) / 0.5));
        rgb = [sea[0] + (deep[0] - sea[0]) * k, sea[1] + (deep[1] - sea[1]) * k, sea[2] + (deep[2] - sea[2]) * k];
        if (lw > 0.44) rgb = [rgb[0] * 0.75 + 70 * 0.25, rgb[1] * 0.75 + 140 * 0.25, rgb[2] * 0.75 + 170 * 0.25];
        // Preserve the existing world ocean at the handoff and feather into
        // Casindora's water. This removes the fixed vertical panel seam.
        const featherNoise = (mapNoise(wx / 37 + 5, wz / 41 + 9) - 0.5) * tile * 0.45;
        const blend = smoothstep(0, tile * 1.15, wx - seaX0 + featherNoise);
        rgb = [
          under[0] + (rgb[0] - under[0]) * blend,
          under[1] + (rgb[1] - under[1]) * blend,
          under[2] + (rgb[2] - under[2]) * blend,
        ];
      }
      d[i] = rgb[0];
      d[i + 1] = rgb[1];
      d[i + 2] = rgb[2];
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, sx0, top);
}

function tagArctic(m) {
  tagTrees(m.frostPines, 'pine');
  tagTrees(m.deadTrees, 'frostwillow');
  return m;
}
function tagVolcanic(m) {
  tagTrees(m.ashTrees, 'emberwood');
  return m;
}
function tagJungle(m) {
  for (const k of ['palms', 'palmsLean', 'palmsShort', 'bananas']) tagTrees(m[k], 'palm');
  tagTrees(m.broadleaf, 'oak');
  tagTrees(m.jungleGiants, 'redwood');
  tagTrees(m.mangrove, 'mangrove');
  return m;
}
