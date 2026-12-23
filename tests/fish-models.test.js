import assert from 'node:assert/strict';
import test from 'node:test';
import { FISH } from '../src/data/gathering.js';
import { goodsVoxels } from '../src/world/gatherModels.js';

test('every catch has a distinct mesh and retains its silhouette through cooking', () => {
  const shapes = new Set();
  for (const id of Object.keys(FISH)) {
    const [raw, ...frame] = goodsVoxels(id);
    const mask = raw.data.map(Boolean);
    assert.ok(mask.some(Boolean), id);
    const key = [raw.sx, raw.sy, raw.sz, mask.join('')].join('/');
    assert.ok(!shapes.has(key), id);
    shapes.add(key);
    for (const state of ['cooked', 'burnt']) {
      const [model, ...pose] = goodsVoxels(state + '_' + id);
      assert.deepEqual(pose, frame, id);
      assert.deepEqual(model.data.map(Boolean), mask, id);
      assert.notDeepEqual(model.data, raw.data, id);
    }
    const { solid } = raw.build(...frame);
    assert.ok(solid.index.count > 0 && solid.index.count < 150000, id);
    solid.dispose();
  }
});
