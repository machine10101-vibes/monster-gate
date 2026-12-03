import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { ANN, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const result = (msgs, rid) => msgs.find((m) => m.type === 'gather_result' && m.request_id === rid);
const error = (msgs) => msgs.filter((m) => m.type === 'error' && m.code === 'gather');

test('any world tree near the hunter can be felled in World 1, once, and then regrows', async () => {
  const srv = await startWorld({ nodes: [] });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  await hello(ws, 'ann', { name: 'Ann' });

  ws.send(encode('gather', { node_id: 'wt:birch:73:72.5', request_id: 'w1' }));
  await waitUntil(() => result(msgs, 'w1'));
  assert.equal(result(msgs, 'w1').ok, true);
  await srv.world.idle?.();
  const row = await srv.persist.loadCharacter(ANN);
  assert.equal(row.state.goods.birch_logs, 1);
  const node = srv.world.byNode.get('wt:birch:73:72.5');
  assert.equal(node.ready, false);
  assert.equal(node.dynamic, true);

  // The felled tree refuses a second chop.
  ws.send(encode('gather', { node_id: 'wt:birch:73:72.5', request_id: 'w2' }));
  await waitUntil(() => error(msgs).length >= 1);

  // A tree far away, an unknown type, or a malformed id is not a node.
  ws.send(encode('gather', { node_id: 'wt:birch:900:900', request_id: 'w3' }));
  await waitUntil(() => error(msgs).length >= 2);
  assert.match(error(msgs)[1].message, /Too far/);
  ws.send(encode('gather', { node_id: 'wt:plastic:73:73', request_id: 'w4' }));
  await waitUntil(() => error(msgs).length >= 3);
  assert.match(error(msgs)[2].message, /No such node/);
  ws.send(encode('gather', { node_id: 'wt:birch:73.25:73', request_id: 'w5' }));
  await waitUntil(() => error(msgs).length >= 4);
  assert.match(error(msgs)[3].message, /No such node/);

  // One hunter cannot fell trees back to back faster than a swing allows.
  ws.send(encode('gather', { node_id: 'wt:birch:71:71', request_id: 'w6' }));
  await waitUntil(() => error(msgs).length >= 5);
  assert.match(error(msgs)[4].message, /catching your breath/);

  // Regrown world trees leave the node list once clients have been told.
  node.respawnAt = 1;
  srv.world.tick();
  assert.equal(node.ready, true);
  srv.world.dirtyNodes.clear();
  node.readyAt -= 10000;
  srv.world.tick();
  assert.equal(srv.world.byNode.has('wt:birch:73:72.5'), false);
  assert.ok(!srv.world.nodes.some((n) => n.dynamic));
  ws.close();
  await srv.close();
});
