import assert from 'node:assert/strict';
import test from 'node:test';
import { persistStateFromSession } from '../content.js';
import { FISHING_CHARTER } from '../../src/data/fishingCharter.js';
import { TOWN_RETURN } from '../../src/data/portals.js';
import { encode } from '../protocol.js';
import { ANN, BEA, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

test('a fainted hunter is saved standing at Oakhollow, or at the charter dock', () => {
  const field = persistStateFromSession({
    name: 'Ada', look: {}, armor: {}, zone: 'Brookside', x: 400, y: 3, z: 40, yaw: 1, hp: 0, maxHp: 40,
  });
  assert.equal(field.hunter.x, TOWN_RETURN.x);
  assert.equal(field.hunter.z, TOWN_RETURN.z);
  assert.equal(field.hunter.hp, 40);
  assert.equal(field.hunter.charter, false);
  assert.equal(field.hunter.realm, 'over');

  const boat = persistStateFromSession({
    name: 'Ada', look: {}, armor: {}, zone: 'cave', x: 1477, y: 1.4, z: -715, yaw: 0, hp: 0, maxHp: 28, charterActive: true,
  });
  assert.equal(boat.hunter.x, FISHING_CHARTER.return.x);
  assert.equal(boat.hunter.z, FISHING_CHARTER.return.z);
  assert.equal(boat.hunter.hp, 28);
  assert.equal(boat.hunter.charter, false);

  const living = persistStateFromSession({
    name: 'Ada', look: {}, armor: {}, zone: 'Brookside', x: 400, y: 3, z: 40, yaw: 1, hp: 12,
  });
  assert.equal(living.hunter.x, 400);
  assert.equal(living.hunter.hp, 12);
});

test('signing in at 0 health stands the hunter in Oakhollow', async () => {
  const srv = await startWorld();
  try {
    await srv.persist.createCharacter(ANN, 'Ann', {
      state: { hunter: { x: 400, y: 3.2, z: 40, yaw: 0, hp: 0, realm: 'over' } },
    });
    const ws = await open(srv.url);
    const welcome = await hello(ws, 'ann', { name: 'Ann' });
    assert.equal(welcome.pose.x, TOWN_RETURN.x);
    assert.equal(welcome.pose.z, TOWN_RETURN.z);
    assert.equal(welcome.pose.zone, 'Oakhollow');
    assert.ok(srv.world.byUser.get(ANN).hp > 0);
    ws.close();
  } finally {
    await srv.close();
  }
});

test('neighbors on a tile seam can trade, a den cannot, and a fainted hunter cannot accept', async () => {
  const srv = await startWorld();
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  try {
    const wa = await hello(a, 'ann', { name: 'Ann' });
    const wb = await hello(b, 'bea', { name: 'Bea' });
    const ann = srv.world.players.get(wa.you.id);
    const bea = srv.world.players.get(wb.you.id);
    Object.assign(ann, { x: 80, z: 80, zone: 'Oakhollow', hp: 20 });
    Object.assign(bea, { x: 82, z: 80, zone: 'cave', hp: 20 });
    a.send(encode('trade_request', { target_id: wb.you.id }));
    await waitUntil(() => am.some((m) => m.type === 'trade_error' && m.code === 'trade_far'));

    bea.zone = 'Brookside';
    a.send(encode('trade_request', { target_id: wb.you.id }));
    await waitUntil(() => bm.some((m) => m.type === 'trade_request'));
    ann.hp = 0;
    b.send(encode('trade_respond', { from_id: wa.you.id, accept: true }));
    await waitUntil(() => am.some((m) => m.type === 'trade_cancel' && m.reason === 'trade_dead'));
    assert.equal(am.some((m) => m.type === 'trade_open'), false);
    assert.equal(bm.some((m) => m.type === 'trade_error' && m.code === 'trade_dead'), true);
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('a heal and an inspect stop at a den, the Rift, or an arena', async () => {
  const srv = await startWorld({ monsters: [] });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  const bm = [];
  collect(a, am);
  collect(b, bm);
  try {
    const wa = await hello(a, 'ann', { name: 'Ann' });
    const wb = await hello(b, 'bea', { name: 'Bea' });
    const ann = srv.world.players.get(wa.you.id);
    const bea = srv.world.players.get(wb.you.id);
    Object.assign(ann, { x: 80, z: 80, zone: 'cave', hp: 20 });
    Object.assign(bea, { x: 82, z: 80, zone: 'Oakhollow', hp: 20 });
    a.send(encode('heal_target', { target_id: wb.you.id, amount: 10 }));
    a.send(encode('inspect', { target_id: wb.you.id }));
    await waitUntil(() => am.some((m) => m.type === 'inspect_result'));
    assert.equal(am.find((m) => m.type === 'inspect_result').ok, false);
    assert.equal(bm.some((m) => m.type === 'healed'), false);
    ann.inspectAt = 0;

    bea.zone = 'cave';
    a.send(encode('heal_target', { target_id: wb.you.id, amount: 10 }));
    a.send(encode('inspect', { target_id: wb.you.id }));
    await waitUntil(() => bm.some((m) => m.type === 'healed'));
    await waitUntil(() => am.filter((m) => m.type === 'inspect_result' && m.ok).length >= 1);
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('a world tree cannot be felled from a den, and a fainted dodge grants no invulnerability', async () => {
  const srv = await startWorld({ monsters: [] });
  try {
    const ws = await open(srv.url);
    const welcome = await hello(ws, 'ann', { name: 'Ann' });
    const ann = srv.world.players.get(welcome.you.id);
    Object.assign(ann, { x: 140, z: 40, zone: 'cave', hp: 20 });
    assert.throws(() => srv.world.worldTreeNode(ann, 'wt:oak:140:40'), /cannot fell/);
    ann.zone = 'Oakhollow';
    const node = srv.world.worldTreeNode(ann, 'wt:oak:140:40');
    assert.equal(node.type, 'oak');
    assert.equal(node.zone, 'Oakhollow');

    ann.hp = 0;
    ann.rollUntil = 0;
    srv.world.noteRoll(ann, { s: 'idle', t: 0 }, { s: 'roll', t: 0 });
    assert.equal(ann.rollUntil || 0, 0);
    ann.hp = 20;
    srv.world.noteRoll(ann, { s: 'idle', t: 0 }, { s: 'roll', t: 0 });
    assert.ok(ann.rollUntil > srv.world.now() - 1000);
    ws.close();
  } finally {
    await srv.close();
  }
});

test('a fainted hunter does not broadcast a level-up or a combat flourish', async () => {
  const srv = await startWorld({ monsters: [] });
  const a = await open(srv.url);
  const b = await open(srv.url);
  const am = [];
  collect(a, am);
  try {
    await hello(a, 'ann', { name: 'Ann' });
    const wb = await hello(b, 'bea', { name: 'Bea' });
    const bea = srv.world.players.get(wb.you.id);
    bea.hp = 0;
    b.send(encode('gather_fx', { k: 'lvl', id: 'fishing' }));
    b.send(encode('hunter_fx', { k: 'ench', a: 'burn', p: [bea.x, 3, bea.z] }));
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(am.some((m) => m.type === 'gather_fx' || m.type === 'hunter_fx'), false);
    bea.hp = 20;
    b.send(encode('gather_fx', { k: 'lvl', id: 'fishing' }));
    await waitUntil(() => am.some((m) => m.type === 'gather_fx' && m.k === 'lvl'));
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});
