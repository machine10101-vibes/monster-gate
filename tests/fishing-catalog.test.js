import test from 'node:test';
import assert from 'node:assert/strict';
import { FISH, GOODS, LEVEL_SKILLS, TOOLS, pickFish } from '../src/data/gathering.js';
import { goodsVoxels, hasGoodsModel, poseFishingCatch } from '../src/world/gatherModels.js';
import { CHARTER_FISH_SPOTS } from '../src/data/fishingCharter.js';
import { buildWeaponVoxels } from '../src/entities/weaponModels.js';

const catches = {
  sturgeon: ['rod', 'large_reel', 'ice_lake'],
  baitfish: ['net', 'fishnet', 'estuary'],
  grouper: ['rod', 'large_reel', 'reef'],
  lobster: ['net', 'lobster_pot', 'reef_seabed'],
  king_crab: ['net', 'crab_pot', 'cold_seabed'],
  giant_eel: ['rod', 'large_reel', 'deep_reef'],
  jellyfish: ['net', 'large_net', 'offshore'],
  sea_turtle: ['net', 'large_net', 'warm_offshore'],
  giant_squid: ['rod', 'ocean_reel', 'deep_offshore'],
};

test('charter fish have matching requirements, goods and unique catch models', () => {
  for (const [id, [kind, tool, habitat]] of Object.entries(catches)) {
    const fish = FISH[id];
    assert.equal(fish.tool, kind);
    assert.equal(fish.requiredTool || (kind === 'net' ? 'fishnet' : 'fishrod'), tool);
    assert.equal(fish.habitat, habitat);
    assert.ok(fish.level >= 1 && fish.level <= 99);
    assert.equal(pickFish([id], fish.level - 1, 0), null);
    assert.equal(pickFish([id], fish.level, 0)?.id, id);
    for (const good of [id, `cooked_${id}`, `burnt_${id}`]) {
      assert.ok(GOODS[good], good);
      assert.equal(hasGoodsModel(good), true, good);
      const [model] = goodsVoxels(good);
      assert.ok(model.data.some(Boolean), good);
    }
    assert.ok(LEVEL_SKILLS.fishing.unlocks.some(([lvl, text]) => lvl === fish.level && text.includes(fish.name)));
  }
});

test('five advanced gear models and catch motions are registered', () => {
  for (const id of ['large_net', 'lobster_pot', 'crab_pot', 'large_reel', 'ocean_reel']) {
    const tool = TOOLS.find((candidate) => candidate.id === id);
    assert.equal(tool?.held, id);
    assert.ok(buildWeaponVoxels(id), id);
  }
  for (const id of Object.keys(catches)) {
    const mesh = {
      rotation: { x: 0, y: 0, z: 0 },
      position: { y: 0 },
      scale: { x: 1, setScalar(n) { this.x = n; } },
      userData: {},
    };
    poseFishingCatch(mesh, id, 0.5, 0.25);
    assert.ok([mesh.rotation.x, mesh.rotation.y, mesh.rotation.z, mesh.position.y, mesh.scale.x - 1]
      .some((amount) => Number.isFinite(amount) && Math.abs(amount) > 1e-5), id);
  }
});

test('charter spot families and required gear agree with every catch', () => {
  for (const spot of CHARTER_FISH_SPOTS) {
    assert.ok(TOOLS.some((tool) => tool.id === spot.tool));
    for (const id of spot.catches) {
      assert.equal(FISH[id]?.tool, spot.kind, id);
      assert.equal(FISH[id]?.requiredTool, spot.tool, id);
    }
  }
});
