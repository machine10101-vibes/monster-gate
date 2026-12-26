/**
 * What stands in Castle Hollowmere (src/world/hollowmere.js) and on the Drowned Road above it: a duke's castle that went
 * down into its own lake with the candles lit. Each room's furniture has a file of its own; what they share is in
 * src/world/hollowmereKit.js. A unit is a metre, y 0 the floor, and what stands against a wall has its back to -z.
 */

/* the fabric of the castle, its gates and its candles */
export {
  buildPillar, buildButtress, buildWindow, buildBanner, buildCandles, buildSconce, buildFallenWheel, buildRubble, buildScraps, buildGateTower, buildKeystone, buildPortcullis, buildBridgePier,
} from './hollowmereStone.js';

/* the Lychyard, the crypts, and what lies along the road */
export {
  buildHeadstone, buildStatue, buildLampPost, buildMausoleum, buildTomb, buildBoneShelf, buildDeadTree, buildRailing, buildOpenGrave, buildCoach, buildWreck, buildReeds,
} from './hollowmereGraves.js';

/* the maze, the Kennels and the Headsman's Yard */
export { buildRoseBush, buildTopiary, buildFountain, buildStall, buildFeeder, buildGallows, buildGibbet, buildBlock, buildPillory } from './hollowmereYards.js';

/* the Great Hall, the gallery and the library */
export { buildFeastTable, buildChair, buildHearth, buildPortrait, buildMirror, buildBookcase, buildLectern, buildBookPile, buildOrrery } from './hollowmereHall.js';

/* the baths and the parapet, the ward and the armory, the Infirmary and the Stitchery */
export {
  buildBath, buildSpout, buildUrns, buildBattlement, buildBallista, buildWeaponRack, buildArmorStand, buildForge, buildSickbed, buildScreen, buildBench, buildStitchTable, buildHookRail, buildReels,
} from './hollowmereWings.js';

/* the chapel and the throne */
export { buildPew, buildAltar, buildOrgan, buildThrone, buildStake } from './hollowmereChapel.js';
