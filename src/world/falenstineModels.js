import { buildBollard, buildGangplank, buildHarborCrane, buildQuayEdge, buildRowboat } from './windwardModels.js';
import { KS } from './keepKit.js';
import { buildHall, buildMageTower } from './falenstineHalls.js';
import { buildChain, buildGatehouse, buildHarborArm, buildKeep, buildTower, buildWallPiece } from './falenstineWalls.js';
import {
  buildAltar, buildBanner, buildBannerPole, buildBed, buildBench, buildFountain, buildHearth, buildPortal, buildShelf, buildStairs, buildStall, buildStatue, buildTable, buildTelescope, buildThrone, buildTreasure,
} from './falenstineProps.js';

export { buildHall, buildHouse, buildMageTower } from './falenstineHalls.js';
export { buildChain, buildGatehouse, buildHarborArm, buildKeep, buildTower, buildWallPiece };
export {
  buildAltar, buildBanner, buildBannerPole, buildBed, buildBench, buildFountain, buildHearth, buildPortal, buildShelf, buildStairs, buildStall, buildStatue, buildTable, buildTelescope, buildThrone, buildTreasure,
};

/**
 * The models of Falenstine, gathered: homes and halls (falenstineHalls.js), walls, towers, the harbor arms and the keep
 * (falenstineWalls.js), the square's and the castle's furniture (falenstineProps.js), and here the boats. The rooms inside the
 * castle are falenstineRooms.js. Every building is built with its door on +z; the city builder turns it to face its street.
 */

/** A fishing boat hauled up on the beach: the coast's shared rowboat at 6.7 m, settled a little into the sand. */
export function buildBoat() {
  return buildRowboat({ scale: 1.6, lift: 0.3, seed: 61 });
}

export function buildFalenstineModels() {
  const kinds = {};
  return {
    hall: (spec) => {
      const key = `${spec.kind}:${spec.w}:${spec.d}:${spec.h}:${spec.v || 0}:${spec.sign || ''}`;
      return (kinds[key] ||= spec.kind === 'magetower' ? buildMageTower(spec) : buildHall(spec));
    },
    wall: (len, h) => (kinds[`wall${len}:${h}`] ||= buildWallPiece(len, h)),
    tower: (r, h, roof, banner) => (kinds[`tower${r}:${h}:${roof}:${banner}`] ||= buildTower(r, h, roof, banner)),
    gatehouse: () => (kinds.gatehouse ||= buildGatehouse()),
    armWest: () => (kinds.armW ||= buildHarborArm(false)),
    armEast: () => (kinds.armE ||= buildHarborArm(true)),
    chain: () => (kinds.chain ||= buildChain()),
    keep: () => (kinds.keep ||= buildKeep()),
    stall: (c, g) => (kinds[`stall${c}${g}`] ||= buildStall(c, g)),
    fountain: () => (kinds.fountain ||= buildFountain()),
    statue: () => (kinds.statue ||= buildStatue()),
    gangway: (run, rise) => (kinds[`gangway${run}:${rise}`] ||= buildGangplank({ run, rise, wid: 1.3, seed: 3 })),
    quayEdge: (len, steps, seed) => (kinds[`quay${len}:${steps}:${seed}`] ||= buildQuayEdge({ len, steps, seed })),
    bollard: (v) => (kinds[`bollard${v}`] ||= buildBollard(v, v ? 3 : 1)),
    crane: () => (kinds.crane ||= buildHarborCrane()),
    boat: () => (kinds.boat ||= buildBoat()),
    bannerPole: (c) => (kinds[`pole${c}`] ||= buildBannerPole(c)),
    bench: () => (kinds.bench ||= buildBench()),
    table: (len, cloth) => (kinds[`table${len}${cloth}`] ||= buildTable(len, cloth)),
    throne: () => (kinds.throne ||= buildThrone()),
    shelf: () => (kinds.shelf ||= buildShelf()),
    bed: (c) => (kinds[`bed${c}`] ||= buildBed(c)),
    hearth: () => (kinds.hearth ||= buildHearth()),
    banner: (c) => (kinds[`banner${c}`] ||= buildBanner(c)),
    stairs: () => (kinds.stairs ||= buildStairs()),
    telescope: () => (kinds.telescope ||= buildTelescope()),
    treasure: () => (kinds.treasure ||= buildTreasure()),
    altar: () => (kinds.altar ||= buildAltar()),
    portal: () => (kinds.portal ||= buildPortal()),
  };
}

export { KS };
