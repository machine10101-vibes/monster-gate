import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { openPersistence } from '../store.js';
import { applyResourceEdits, createNodes, resourceNode } from '../content.js';
import { cleanResources, describeStatChanges, sanitizeStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const fish = { id: 'res_pond1', kind: 'fish', tool: 'net', catches: ['shrimp'], type: 'shrimp', x: 60, z: 100, y: 0.35, standX: 61.5, standZ: 101, standY: 1.2 };

test('the balance document keeps clean resource edits and drops bad ones', () => {
  const out = cleanResources({
    remove: ['ore_iron_40', 'tree_oak_1', 'fish_lake_0', 'custom_x', 'wt:oak:1:2', 'ore_iron_40', 'monster_1'],
    add: [
      { id: 'res_a', kind: 'ore', type: 'mithril', x: -70.04, z: 510 },
      { id: 'res_b', kind: 'tree', type: 'redwood', x: 40, z: 60, y: 3 },
      fish,
      { id: 'res_far', ...fish, standX: 90 },
      { id: 'res_c', kind: 'gem', type: 'ruby', x: 1, z: 1 },
      { id: 'custom_d', kind: 'ore', type: 'iron', x: 1, z: 1 },
      { id: 'res_e', kind: 'ore', type: 'iron', x: 9000, z: 1 },
      { id: 'res_a', kind: 'ore', type: 'iron', x: 1, z: 1 },
    ],
  });
  assert.deepEqual(out.remove, ['ore_iron_40', 'tree_oak_1', 'fish_lake_0']);
  assert.deepEqual(out.add.map((r) => r.id), ['res_a', 'res_b', 'res_pond1']);
  assert.equal(out.add[0].x, -70);
  assert.deepEqual(out.add[2].catches, ['shrimp']);
  const doc = sanitizeStatOverrides({ resources: out });
  assert.deepEqual(doc.resources, out);
  const lines = describeStatChanges({}, doc);
  assert.ok(lines.includes('resources.remove ore_iron_40'));
  assert.ok(lines.includes('resources.add res_a ore mithril at -70,510'));
  assert.equal(sanitizeStatOverrides({}).resources, undefined, 'no edits, no section');
});

test('only real ores, trees and fish for the tool become World 1 nodes', () => {
  assert.equal(resourceNode({ id: 'res_a', kind: 'ore', type: 'mithril', x: 1, z: 1 }).kind, 'mine');
  assert.equal(resourceNode({ id: 'res_b', kind: 'tree', type: 'redwood', x: 1, z: 1 }).kind, 'chop');
  assert.equal(resourceNode(fish).kind, 'net');
  assert.equal(resourceNode({ id: 'res_c', kind: 'ore', type: 'gold', x: 1, z: 1 }), null);
  assert.equal(resourceNode({ id: 'res_d', kind: 'tree', type: 'cactus', x: 1, z: 1 }), null);
  assert.equal(resourceNode({ ...fish, tool: 'rod' }), null, 'shrimp are netted, not rodded');
  const base = createNodes();
  const next = applyResourceEdits(base, { remove: ['ore_iron_40'], add: [{ id: 'res_a', kind: 'ore', type: 'mithril', x: 1, z: 1 }] });
  assert.equal(next.length, base.length);
  assert.ok(!next.some((n) => n.id === 'ore_iron_40'));
  assert.ok(next.some((n) => n.id === 'res_a' && n.custom));
});

test('World 1 applies resource edits, tells every hunter, and lets them gather the new rock', async () => {
  const persist = await openPersistence({ memory: true });
  const srv = await startWorld({ persist });
  const a = await open(srv.url);
  const msgs = []; collect(a, msgs);
  try {
    const world = srv.world;
    const welcome0 = await hello(a, 'ann', { name: 'Ann' });
    assert.deepEqual(welcome0.resources, { remove: [], add: [] });
    const me = world.players.get(welcome0.you.id);
    const iron = world.byNode.get('ore_iron_40');
    iron.ready = false;
    persist.adapter.statOverrides = {
      version: 2,
      data: { resources: { remove: ['ore_iron_40'], add: [{ id: 'res_copper1', kind: 'ore', type: 'copper', x: 90, z: 70 }, { id: 'res_bad', kind: 'ore', type: 'gold', x: 1, z: 1 }] } },
    };
    assert.equal(await world.syncStatOverrides(), true);
    assert.equal(world.byNode.get('ore_iron_40'), undefined, 'the removed rock is gone');
    const rock = world.byNode.get('res_copper1');
    assert.ok(rock?.custom, 'the new rock is a World 1 node');
    await waitUntil(() => msgs.some((m) => m.type === 'resources'));
    const told = msgs.filter((m) => m.type === 'resources').at(-1);
    assert.deepEqual(told.remove, ['ore_iron_40']);
    assert.deepEqual(told.add.map((r) => r.id), ['res_copper1'], 'a point World 1 could not make is not passed on');

    // Mine it.
    Object.assign(me, { x: rock.x + 1, z: rock.z, zone: rock.zone });
    for (let tries = 0; tries < 60 && rock.ready; tries++) {
      const before = msgs.length;
      a.send(encode('gather', { node_id: rock.id, request_id: `c${tries}` }));
      await waitUntil(() => msgs.slice(before).some((m) => m.type === 'gather_result' || m.type === 'error' || m.type === 'reward_update'));
    }
    assert.equal(rock.ready, false, 'the new rock was mined');

    // Taking the edit away brings the built-in rock back with the state it had, and drops the new one.
    persist.adapter.statOverrides = { version: 3, data: {} };
    assert.equal(await world.syncStatOverrides(), true);
    assert.equal(world.byNode.get('ore_iron_40'), iron);
    assert.equal(iron.ready, false, 'it keeps its own state');
    assert.equal(world.byNode.get('res_copper1'), undefined);

    // A hunter arriving later is told on arrival.
    persist.adapter.statOverrides = { version: 4, data: { resources: { remove: ['tree_oak_1'], add: [] } } };
    await world.syncStatOverrides();
    const b = await open(srv.url);
    try {
      const welcome = await hello(b, 'bea', { name: 'Bea' });
      assert.deepEqual(welcome.resources, { remove: ['tree_oak_1'], add: [] });
    } finally {
      b.close();
    }
  } finally {
    a.close();
    await srv.close();
  }
});
