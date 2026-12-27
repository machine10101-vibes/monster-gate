import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MmoClient } from '../src/net/mmo.js';
import { seededRng } from '../src/world/ambientClock.js';

/** The matching as it was: every node searched for every tree, rock, fishing spot and sheep. */
function searched(nodes, local) {
  const kindOf = (n) => n.home || n.type;
  return nodes.find((entry) => entry.id === local.serverId)
    || nodes.find((entry) => kindOf(entry) === kindOf(local) && !String(entry.id).startsWith('wt:') && Math.hypot((entry.x || 0) - local.x, (entry.z || 0) - local.z) < 1.5);
}

test('looking nodes up finds the very same one as searching them all did', () => {
  const kinds = ['copper', 'iron', 'oak', 'pine', 'fish', undefined];
  let byId = 0;
  let byPlace = 0;
  for (let round = 0; round < 200; round++) {
    const rnd = seededRng(7, round);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    // Crowded on purpose: repeated ids, neighbours within reach of one another, deposits, felled world trees.
    const spot = () => ({ x: Math.floor(rnd() * 8), z: Math.floor(rnd() * 8) });
    const nodes = Array.from({ length: 40 }, () => ({
      id: pick([`n${Math.floor(rnd() * 30)}`, `wt:${Math.floor(rnd() * 9)}`, Math.floor(rnd() * 5)]), type: pick(kinds), ready: rnd() < 0.5, ...spot(), ...(rnd() < 0.2 ? { home: pick(kinds) } : {}),
    }));
    const make = () => ({ type: pick(kinds), ...spot(), ...(rnd() < 0.6 ? { serverId: pick([`n${Math.floor(rnd() * 40)}`, Math.floor(rnd() * 6)]) } : {}), ...(rnd() < 0.2 ? { home: pick(kinds) } : {}) });
    const world = { rockNodes: Array.from({ length: 15 }, make), treeNodes: Array.from({ length: 15 }, make), fishSpots: Array.from({ length: 5 }, make), sheepNodes: Array.from({ length: 5 }, make) };
    const all = Object.values(world).flat();
    const want = all.map((local) => {
      const remote = searched(nodes, local);
      if (remote) (remote.id === local.serverId ? byId++ : byPlace++);
      return remote ? [remote.id, remote.ready] : [local.serverId, undefined];
    });
    MmoClient.prototype.syncAuthoritativeNodes.call({ entities: { nodes }, game: { world } });
    assert.deepEqual(all.map((local) => [local.serverId, local.ready]), want);
  }
  assert.ok(byId > 500 && byPlace > 500, 'both ways of matching were tried');
});
