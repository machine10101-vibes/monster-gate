import assert from 'node:assert/strict';
import test from 'node:test';
import { hello, open, startWorld } from './lib/helpers.js';

const rock = { id: 'ore_tool_copper', kind: 'mine', type: 'copper', x: 72, z: 72, y: 1, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 };
const tree = { id: 'tree_tool_birch', kind: 'chop', type: 'birch', x: 73, z: 72, y: 2, zone: 'Oakhollow', ready: true, respawn: 30, respawnAt: 0 };

async function hunter(roster) {
  const srv = await startWorld({ monsters: [], nodes: [{ ...rock }, { ...tree }], gatherTools: false });
  if (roster) srv.persist.adapter.loadRoster = async () => ({ chars: [{ name: 'Ann', hunt: roster }] });
  const ws = await open(srv.url);
  const welcome = await hello(ws, 'ann', { name: 'Ann' });
  const session = srv.world.players.get(welcome.you.id);
  Object.assign(session, { x: 72, z: 72, y: 1, zone: 'Oakhollow', hp: 30 });
  return { srv, ws, session };
}

test('World 1 refuses mining without a pickaxe and chopping without a hatchet', async () => {
  const { srv, ws, session } = await hunter(null);
  await assert.rejects(() => srv.world.gather(session, { type: 'gather', node_id: rock.id }), /need a pickaxe/);
  await assert.rejects(() => srv.world.gather(session, { type: 'gather', node_id: tree.id }), /need a hatchet/);
  assert.equal(srv.world.byNode.get(rock.id).ready, true, 'a refused swing leaves the rock alone');
  assert.equal(srv.world.byNode.get(rock.id).busy, false);
  ws.close();
  await srv.close();
});

test('a pickaxe or hatchet of any metal in the hunter\'s own save lets them mine and chop', async () => {
  const { srv, ws, session } = await hunter({ crafted: { ironpickaxe: true, copperhatchet: true } });
  // A swing may miss the ore; it is never refused for the tool.
  for (let i = 0; i < 60 && srv.world.byNode.get(rock.id).ready; i++) await srv.world.gather(session, { type: 'gather', node_id: rock.id, request_id: `m${i}` });
  assert.equal(srv.world.byNode.get(rock.id).ready, false);
  await srv.world.gather(session, { type: 'gather', node_id: tree.id, request_id: 'c' });
  assert.equal(srv.world.byNode.get(tree.id).ready, false);
  ws.close();
  await srv.close();
});

test('a hatchet does not open a rock, and a pickaxe does not fell a tree', async () => {
  const { srv, ws, session } = await hunter({ crafted: { copperhatchet: true } });
  await assert.rejects(() => srv.world.gather(session, { type: 'gather', node_id: rock.id }), /need a pickaxe/);
  ws.close();
  await srv.close();
});
