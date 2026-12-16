import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode, readMove } from '../protocol.js';
import { applyMove } from '../limits.js';
import { TOME_TOWNS, TOWN_RETURN } from '../../src/data/portals.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const GILANTRE = TOME_TOWNS.find((t) => t.id === 'gilantre-city');

test('a tome jump to any town it can be bound to is accepted; a jump to open country is not', () => {
  const far = { x: -300, y: 2, z: -300, movedAt: 0 };
  for (const town of TOME_TOWNS) {
    const m = readMove({ type: 'move', x: town.x, y: 3, z: town.z, yaw: 0, move: 0, anim: 0 });
    assert.equal(applyMove(far, m, 5000).teleport, false, `${town.name} is an accepted landing`);
  }
  const wild = readMove({ type: 'move', x: 300, y: 2, z: 300, yaw: 0, move: 0, anim: 0 });
  assert.equal(applyMove(far, wild, 5000).teleport, true, 'not a landing');
});

test('World 1: a hunter whose tome is bound to Gilantre arrives there, and a hunter in Gilantre sees them land', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const b = await open(srv.url);
  const aMsgs = [];
  const bMsgs = [];
  collect(a, aMsgs);
  collect(b, bMsgs);
  try {
    const ann = await hello(a, 'ann', { name: 'Ann' });
    await hello(b, 'bea', { name: 'Bea' });
    a.send(encode('move', { x: TOWN_RETURN.x, y: 3, z: TOWN_RETURN.z, yaw: 0, move: 0, anim: 0 }));
    b.send(encode('move', { x: GILANTRE.x + 2, y: 3, z: GILANTRE.z, yaw: 0, move: 0, anim: 0 }));
    await new Promise((r) => setTimeout(r, 200));
    a.send(encode('move', { x: GILANTRE.x, y: 3, z: GILANTRE.z, yaw: 0, move: 0, anim: 0 }));
    const landed = (m) => [...(m.type === 'delta' ? m.upsert || [] : []), ...(m.type === 'snapshot' ? m.players || [] : [])]
      .some((p) => p.id === ann.you.id && Math.hypot(p.x - GILANTRE.x, p.z - GILANTRE.z) < 1);
    await waitUntil(() => bMsgs.some(landed), 4000);
    assert.ok(bMsgs.some(landed), 'Bea sees Ann at the Gilantre landing');
    assert.ok(!aMsgs.some((m) => m.type === 'error' && m.code === 'teleport'), 'the jump was not refused');
    const held = srv.world.players.get(ann.you.id);
    assert.ok(Math.hypot(held.x - GILANTRE.x, held.z - GILANTRE.z) < 1, 'World 1 holds her there');
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});
