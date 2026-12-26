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
};

for (const [file, { pieces, loose }] of Object.entries(DENS)) {
  test(`${file}: every piece is whole, lit from the right side and the same each time it is built`, async () => {
    const kit = await import(`../src/world/${file}.js`);
    const built = Object.keys(kit).filter((k) => /^build/.test(k)).sort();
    assert.deepEqual(built, Object.keys(pieces).sort(), 'each builder is listed here');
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
