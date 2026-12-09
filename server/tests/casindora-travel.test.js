import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode, readMove } from '../protocol.js';
import { applyMove } from '../limits.js';
import { zoneAt, createMonsters } from '../content.js';
import { SHORE_LANDING, FALENSTINE_LANDINGS } from '../../src/data/falenstine.js';
import { CAS_DENS, casDenCell } from '../../src/data/casindoraDens.js';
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

  // Through each instance door: that den's monsters come into view.
  for (const den of Object.values(CAS_DENS)) {
    a.send(encode('move', { x: den.outer.landing.x, y: 2, z: den.outer.landing.z, yaw: 0, move: 0, anim: 0, zone: 'Casindora' }));
    await new Promise((r) => setTimeout(r, 150));
    const sx = den.ox + den.spawn.x;
    const sz = den.oz + den.spawn.z;
    const before = aMsgs.length;
    a.send(encode('move', { x: sx, y: 1, z: sz, yaw: 0, move: 0, anim: 0, zone: 'cave' }));
    const seen = () => aMsgs.slice(before).flatMap((m) => m.entities?.monsters?.upsert || (Array.isArray(m.entities?.monsters) ? m.entities.monsters : []))
      .filter((mon) => String(mon.id).startsWith(`${den.kind}_`) && Math.abs(mon.x - sx) < 96 && Math.abs(mon.z - sz) < 96);
    await waitUntil(() => seen().length > 0, 4000);
    assert.ok(seen().length > 0, `${den.kind} shows its monsters from the landing`);
  }
  assert.ok(!aMsgs.some((m) => m.type === 'error' && m.code === 'teleport'));
  a.close();
  b.close();
  await srv.close();
});

test('a Casindora instance monster chases on open floor and does not walk into lava', async () => {
  const den = CAS_DENS.deeps;
  const magma = den.rooms.find((r) => r.id === 'magma');
  const src = createMonsters().find((m) => m.id.startsWith('deeps_lavabudgedragon_'));
  const dragon = { ...src, state: 'idle' };
  const cx = den.ox + magma.x;
  const cz = den.oz + magma.z;
  const dx = cx - dragon.x;
  const dz = cz - dragon.z;
  const dist = Math.hypot(dx, dz);
  const hx = dragon.x + (dx / dist) * 5;
  const hz = dragon.z + (dz / dist) * 5;
  assert.equal(casDenCell(hx, hz).open, true, 'the hunter stands on the rift shore, short of the lava');
  assert.equal(casDenCell(cx, cz).open, false, 'the middle of the rift is lava');
  let clock = 50_000;
  const srv = await startWorld({ monsters: [dragon], now: () => clock });
  const a = await open(srv.url);
  try {
    const helloMsg = await hello(a, 'ann', { name: 'Ann' });
    const ann = srv.world.players.get(helloMsg.you.id);
    Object.assign(ann, { x: hx, z: hz, y: dragon.y, hp: 40, zone: 'cave' });
    const x0 = dragon.x;
    const z0 = dragon.z;
    for (let i = 0; i < 25; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      const cell = casDenCell(dragon.x, dragon.z);
      assert.equal(cell?.open, true, `step ${i} stays on open floor`);
      assert.equal(dragon.y, cell.floor);
    }
    assert.ok(Math.hypot(dragon.x - x0, dragon.z - z0) > 0.4, 'the dragon chased toward the hunter');
    // A straight step into the lava from here is refused; the dragon is still on the shore.
    Object.assign(ann, { x: cx, z: cz });
    for (let i = 0; i < 30; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      assert.equal(casDenCell(dragon.x, dragon.z).open, true);
    }
  } finally {
    a.close();
    await srv.close();
  }
});
