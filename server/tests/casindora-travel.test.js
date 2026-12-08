import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode, readMove } from '../protocol.js';
import { applyMove } from '../limits.js';
import { zoneAt } from '../content.js';
import { SHORE_LANDING, FALENSTINE_LANDINGS } from '../../src/data/falenstine.js';
import { CAS_DENS } from '../../src/data/casindoraDens.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const QUAY = FALENSTINE_LANDINGS.find((l) => l.id === 'falenstine-quay');

test('a move in Falenstine keeps its x (Casindora lies east of the old 1700 limit)', () => {
  const m = readMove({ type: 'move', x: QUAY.x, y: 2, z: QUAY.z, yaw: 0, move: 0, anim: 0, zone: 'Falenstine' });
  assert.equal(m.x, Math.round(QUAY.x * 20) / 20);
  assert.equal(readMove({ type: 'move', x: 3900, y: 2, z: 100 }).x, 3900);
  const prev = { x: SHORE_LANDING.x, y: 2, z: SHORE_LANDING.z, movedAt: 0 };
  assert.equal(applyMove(prev, m, 5000).teleport, false, 'the galleon lands on the quay');
  assert.equal(zoneAt(QUAY.x, QUAY.z), 'Falenstine');
});

test('every Casindora instance door and exit is an accepted jump', () => {
  for (const d of Object.values(CAS_DENS)) {
    const inside = readMove({ type: 'move', x: d.ox + d.spawn.x, y: 1, z: d.oz + d.spawn.z });
    const out = readMove({ type: 'move', x: d.outer.landing.x, y: 2, z: d.outer.landing.z });
    assert.equal(applyMove({ x: out.x, y: 2, z: out.z, movedAt: 0 }, inside, 5000).teleport, false, `${d.kind} in`);
    assert.equal(applyMove({ x: inside.x, y: 1, z: inside.z, movedAt: 0 }, out, 5000).teleport, false, `${d.kind} out`);
    assert.equal(zoneAt(inside.x, inside.z), 'cave', `${d.kind} is an instance`);
  }
});

test('World 1: two hunters who sail to Falenstine see each other there, and the Deeps has monsters', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const b = await open(srv.url);
  const aMsgs = [];
  const bMsgs = [];
  collect(a, aMsgs);
  collect(b, bMsgs);
  const ann = await hello(a, 'ann', { name: 'Ann' });
  await hello(b, 'bea', { name: 'Bea' });
  const sail = (ws, dx) => {
    ws.send(encode('move', { x: SHORE_LANDING.x, y: 2, z: SHORE_LANDING.z, yaw: 0, move: 0, anim: 0, zone: 'Pirate Shore' }));
    setTimeout(() => ws.send(encode('move', { x: QUAY.x + dx, y: 2, z: QUAY.z, yaw: 0, move: 0, anim: 0, zone: 'Falenstine' })), 150);
  };
  sail(a, 0);
  sail(b, 1.5);
  const annIn = (m) => (m.type === 'delta' && m.upsert?.some((p) => p.id === ann.you.id && p.x > 2300))
    || (m.type === 'snapshot' && m.players?.some((p) => p.id === ann.you.id && p.x > 2300));
  await waitUntil(() => bMsgs.some(annIn), 4000);
  assert.ok(!aMsgs.some((m) => m.type === 'error' && m.code === 'teleport'), 'no move was refused');

  // Into the Durnhal Deeps through its door: the instance's monsters come into view.
  const deeps = CAS_DENS.deeps;
  a.send(encode('move', { x: deeps.outer.landing.x, y: 2, z: deeps.outer.landing.z, yaw: 0, move: 0, anim: 0, zone: 'Casindora' }));
  await new Promise((r) => setTimeout(r, 150));
  a.send(encode('move', { x: deeps.ox + deeps.spawn.x, y: 1, z: deeps.oz + deeps.spawn.z, yaw: 0, move: 0, anim: 0, zone: 'cave' }));
  const seen = () => aMsgs.flatMap((m) => m.entities?.monsters?.upsert || (Array.isArray(m.entities?.monsters) ? m.entities.monsters : []))
    .filter((mon) => Math.abs(mon.x - (deeps.ox + deeps.spawn.x)) < 120 && Math.abs(mon.z - (deeps.oz + deeps.spawn.z)) < 120);
  await waitUntil(() => seen().length > 0, 4000);
  assert.ok(!aMsgs.some((m) => m.type === 'error' && m.code === 'teleport'));
  a.close();
  b.close();
  await srv.close();
});
