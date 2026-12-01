import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MmoClient } from '../src/net/mmo.js';

function rock() {
  return { type: 'copper', x: 93.6, z: 63.4, ready: true, respawnT: 0, pop: 0, full: { visible: true }, dead: { visible: false } };
}

function sync(nodes, local) {
  const client = { entities: { nodes }, game: { world: { rockNodes: [local], treeNodes: [], fishSpots: [] } } };
  MmoClient.prototype.syncAuthoritativeNodes.call(client);
}

/** The per-frame rock loop from src/world/gatherSite.js (local respawn countdown). */
function frame(n, dt = 1 / 60) {
  if (!n.ready) {
    n.respawnT -= dt;
    if (n.respawnT <= 0) {
      n.ready = true;
      n.dead.visible = false;
      n.full.visible = true;
    }
  }
}

test('a rock the server depleted stays depleted until the server respawns it (no flashing)', () => {
  const n = rock();
  sync([{ id: 'ore_copper_0', type: 'copper', x: 93.6, z: 63.4, ready: false }], n);
  assert.equal(n.ready, false);
  assert.equal(n.full.visible, false);
  assert.equal(n.dead.visible, true);
  for (let i = 0; i < 600; i++) frame(n);
  assert.equal(n.ready, false, 'ten seconds of frames do not respawn it locally');
  assert.equal(n.full.visible, false);
  // Every further server update keeps it depleted.
  sync([{ id: 'ore_copper_0', type: 'copper', x: 93.6, z: 63.4, ready: false }], n);
  frame(n);
  assert.equal(n.ready, false);
});

test('when the server respawns the rock it grows back', () => {
  const n = rock();
  sync([{ id: 'ore_copper_0', type: 'copper', x: 93.6, z: 63.4, ready: false }], n);
  sync([{ id: 'ore_copper_0', type: 'copper', x: 93.6, z: 63.4, ready: true }], n);
  assert.equal(n.ready, true);
  assert.equal(n.full.visible, true);
  assert.equal(n.dead.visible, false);
  assert.equal(n.respawnT, 0);
  assert.ok(n.pop > 0, 'plays the grow-back animation');
  assert.equal(n.serverId, 'ore_copper_0');
});

test('a ready rock stays ready and does not replay the grow-back', () => {
  const n = rock();
  sync([{ id: 'ore_copper_0', type: 'copper', x: 93.6, z: 63.4, ready: true }], n);
  assert.equal(n.ready, true);
  assert.equal(n.pop, 0);
});
