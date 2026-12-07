import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startWorld } from './lib/helpers.js';

test('World 1 drops a removed post and places an added one, and a second read changes nothing', async () => {
  const srv = await startWorld();
  try {
    const slime = srv.world.monsters.find((m) => m.type === 'slime' && !m.rift);
    assert.ok(slime);
    const before = srv.world.monsters.length;
    srv.world.persist.adapter.statOverrides = {
      version: 3,
      data: {
        spawns: {
          remove: [slime.id],
          add: [{ id: 'custom_boar1', type: 'boar', x: 71, z: 81, y: 4 }],
        },
      },
    };
    assert.equal(await srv.world.syncStatOverrides(), true);
    assert.equal(srv.world.monsters.some((m) => m.id === slime.id), false);
    const added = srv.world.monsters.find((m) => m.id === 'custom_boar1');
    assert.equal(added?.type, 'boar');
    assert.equal(added?.customSpawn, true);
    assert.equal(added?.homeX, 71);
    assert.equal(srv.world.monsters.length, before);
    const rift = { id: 'rift_keep', type: 'slime', rift: true, riftRunId: 'run' };
    srv.world.monsters.push(rift);
    srv.world.persist.adapter.statOverrides = {
      version: 4,
      data: srv.world.persist.adapter.statOverrides.data,
    };
    assert.equal(await srv.world.syncStatOverrides(), true);
    assert.equal(srv.world.monsters.includes(rift), true);
    assert.equal(srv.world.monsters.filter((m) => m.id === 'custom_boar1').length, 1);
    assert.equal(srv.world.monsters.some((m) => m.id === slime.id), false);
  } finally {
    await srv.close();
  }
});
