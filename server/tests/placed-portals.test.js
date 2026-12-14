import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode, readMove } from '../protocol.js';
import { openPersistence } from '../store.js';
import { applyMove } from '../limits.js';
import { arrivalOf, isPortalLanding, setPlacedPortals } from '../../src/data/portals.js';
import { cleanPortals, describeStatChanges, sanitizeStatOverrides } from '../../supabase/functions/_shared/statBounds.js';
import { collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

const SKY = { id: 'tp_sky01', name: 'Sky Gate', place: 'On the ridge', x: 300, z: 300, yaw: 1.57 };

test('the balance document keeps clean guild-placed portals and drops bad ones', () => {
  const out = cleanPortals({
    add: [
      { ...SKY, name: '  Sky   Gate ' },
      { ...SKY },
      { id: 'oasis', name: 'Not mine', x: 1, z: 1 },
      { id: 'tp_x', name: 'Too short id', x: 1, z: 1 },
      { id: 'tp_html1', name: '<script>', x: 1, z: 1 },
      { id: 'tp_noname', name: '', x: 1, z: 1 },
      { id: 'tp_far01', name: 'Far', x: 9000, z: 1 },
      { id: 'tp_spin1', name: 'Spin', x: 1, z: 1, yaw: 9 },
      { id: 'tp_plain', name: 'Plain', x: 5.04, z: 6 },
    ],
  });
  assert.deepEqual(out.add.map((p) => p.id), ['tp_sky01', 'tp_plain']);
  assert.equal(out.add[0].name, 'Sky Gate');
  assert.deepEqual(out.add[1], { id: 'tp_plain', name: 'Plain', place: '', x: 5, z: 6, yaw: 0 });
  const doc = sanitizeStatOverrides({ portals: out });
  assert.deepEqual(doc.portals, out);
  assert.equal(sanitizeStatOverrides({}).portals, undefined, 'no portals, no section');
  const lines = describeStatChanges({}, doc);
  assert.ok(lines.includes('portals.add tp_sky01 "Sky Gate" at 300,300'));
  const moved = sanitizeStatOverrides({ portals: { add: [{ ...SKY, x: 310 }] } });
  assert.ok(describeStatChanges(doc, moved).includes('portals.change tp_sky01 "Sky Gate" at 310,300'));
  assert.ok(describeStatChanges(doc, moved).includes('portals.drop tp_plain "Plain"'));
});

test('a jump to a placed portal is accepted only while it is placed', () => {
  const far = { x: -300, y: 2, z: -300, movedAt: 0 };
  const at = arrivalOf(SKY);
  const m = readMove({ type: 'move', x: at.x, y: 3, z: at.z, yaw: 0, move: 0, anim: 0 });
  try {
    setPlacedPortals([]);
    assert.equal(applyMove(far, m, 5000).teleport, true, 'not a landing before it is placed');
    setPlacedPortals([SKY]);
    assert.ok(isPortalLanding(at.x, at.z));
    assert.equal(applyMove(far, m, 5000).teleport, false, 'accepted once placed');
  } finally {
    setPlacedPortals([]);
  }
});

test('World 1 places the guild\'s portals, tells every hunter, and lets them arrive there', async () => {
  const persist = await openPersistence({ memory: true });
  const srv = await startWorld({ persist });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const aMsgs = [];
  const bMsgs = [];
  collect(a, aMsgs);
  collect(b, bMsgs);
  try {
    const world = srv.world;
    const ann = await hello(a, 'ann', { name: 'Ann' });
    await hello(b, 'bea', { name: 'Bea' });
    assert.deepEqual(ann.portals, { add: [] });
    persist.adapter.statOverrides = { version: 2, data: { portals: { add: [SKY, { id: 'bad', name: 'x', x: 1, z: 1 }] } } };
    assert.equal(await world.syncStatOverrides(), true);
    await waitUntil(() => aMsgs.some((m) => m.type === 'portals') && bMsgs.some((m) => m.type === 'portals'));
    for (const msgs of [aMsgs, bMsgs]) {
      const told = msgs.filter((m) => m.type === 'portals').at(-1);
      assert.deepEqual(told.add, [SKY], 'every hunter is told the same portals');
    }

    // Ann travels there from far away; Bea, standing by the arch, sees her arrive.
    const at = arrivalOf(SKY);
    b.send(encode('move', { x: at.x + 2, y: 3, z: at.z, yaw: 0, move: 0, anim: 0 }));
    a.send(encode('move', { x: 72, y: 3, z: 73, yaw: 0, move: 0, anim: 0 }));
    await new Promise((r) => setTimeout(r, 200));
    a.send(encode('move', { x: at.x, y: 3, z: at.z, yaw: 0, move: 0, anim: 0 }));
    const landed = (m) => [...(m.type === 'delta' ? m.upsert || [] : []), ...(m.type === 'snapshot' ? m.players || [] : [])]
      .some((p) => p.id === ann.you.id && Math.hypot(p.x - at.x, p.z - at.z) < 1);
    await waitUntil(() => bMsgs.some(landed), 4000);
    assert.ok(bMsgs.some(landed), 'Bea sees Ann arrive');
    assert.ok(!aMsgs.some((m) => m.type === 'error' && m.code === 'teleport'), 'the jump was not refused');

    // A hunter arriving later is told on arrival; taking the portal away tells everyone and closes the landing.
    const c = await open(srv.url);
    try {
      const welcome = await hello(c, 'cal', { name: 'Cal' });
      assert.deepEqual(welcome.portals, { add: [SKY] });
    } finally {
      c.close();
    }
    persist.adapter.statOverrides = { version: 3, data: {} };
    assert.equal(await world.syncStatOverrides(), true);
    await waitUntil(() => aMsgs.filter((m) => m.type === 'portals').length >= 2);
    assert.deepEqual(aMsgs.filter((m) => m.type === 'portals').at(-1).add, []);
    assert.equal(isPortalLanding(at.x, at.z), false);
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});
