import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { hello, open, collect, startWorld, waitUntil } from './lib/helpers.js';

test('a defeated hunter cannot gather a node', async () => {
  const srv = await startWorld();
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  try {
    const welcome = await hello(ws, 'ann', { name: 'Ann' });
    const session = srv.world.players.get(welcome.you.id);
    const node = srv.world.nodes.find((n) => n.ready);
    assert.ok(node);
    session.hp = 0;
    ws.send(encode('gather', { node_id: node.id, request_id: 'down' }));
    await waitUntil(() => msgs.some((m) => m.type === 'gather_result' && m.request_id === 'down'));
    const result = msgs.find((m) => m.type === 'gather_result' && m.request_id === 'down');
    assert.equal(result.ok, false);
    assert.match(result.message, /defeated/);
    assert.equal(node.ready, true, 'the node stays up');
  } finally {
    ws.close();
    await srv.close();
  }
});
