import assert from 'node:assert/strict';
import test from 'node:test';
import { activityPlace } from '../content.js';
import { inAoi, encode } from '../protocol.js';
import { VOLCANO_DEN } from '../../src/data/volcanoDen.js';
import { MORROW_DEN } from '../../src/data/morrowgauntDen.js';
import { ANN, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

test('a Rift run is its own place for sight', () => {
  const one = { zone: 'rift', riftRunId: 'one', x: 1617, z: 830 };
  const two = { zone: 'rift', riftRunId: 'two', x: 1618, z: 831 };
  assert.equal(inAoi(one, two), false);
  two.riftRunId = 'one';
  assert.equal(inAoi(one, two), true);
  assert.equal(activityPlace({ zone: 'cave', x: VOLCANO_DEN.ox + 10, z: VOLCANO_DEN.oz + 10 }), 'volcano');
  assert.equal(activityPlace({ zone: 'cave', x: MORROW_DEN.ox + 10, z: MORROW_DEN.oz + 10 }), 'morrow');
});

test('zone chat stays inside one den', async () => {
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
    // Every party has a copy of a den to itself (server/denCopies.js), and so has a hunter in none: only two of one party share one.
    a.send(encode('party_invite', { id: wb.you.id }));
    await waitUntil(() => bm.some((m) => m.type === 'party_invite'));
    b.send(encode('party_accept', { invite_id: bm.find((m) => m.type === 'party_invite').invite_id }));
    await waitUntil(() => srv.world.social.parties.partyOf(bea.id));
    Object.assign(ann, { x: VOLCANO_DEN.ox + 16, z: VOLCANO_DEN.oz + 20, zone: 'cave', hp: 20 });
    Object.assign(bea, { x: MORROW_DEN.ox + 16, z: MORROW_DEN.oz + 20, zone: 'cave', hp: 20 });
    // (The copies are given out as the world ticks.)
    await waitUntil(() => srv.world.dens.of(ann.id) && srv.world.dens.of(bea.id));
    a.send(encode('chat', { channel: 'zone', text: 'In the volcano' }));
    await waitUntil(() => am.some((m) => m.type === 'chat' && m.text === 'In the volcano'));
    assert.equal(bm.some((m) => m.text === 'In the volcano'), false);
    Object.assign(bea, { x: ann.x + 2, z: ann.z, zone: 'cave' });
    await waitUntil(() => srv.world.dens.of(bea.id) === srv.world.dens.of(ann.id));
    a.send(encode('chat', { channel: 'zone', text: 'Same den' }));
    await waitUntil(() => bm.some((m) => m.type === 'chat' && m.text === 'Same den'));
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('zone chat stays inside one Rift run', async () => {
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
    Object.assign(ann, { x: 1617, z: 830, zone: 'rift', riftRunId: 'run-a', hp: 20 });
    Object.assign(bea, { x: 1618, z: 830, zone: 'rift', riftRunId: 'run-b', hp: 20 });
    a.send(encode('chat', { channel: 'zone', text: 'Other rift' }));
    await waitUntil(() => am.some((m) => m.text === 'Other rift'));
    assert.equal(bm.some((m) => m.text === 'Other rift'), false);
    bea.riftRunId = 'run-a';
    a.send(encode('chat', { channel: 'zone', text: 'Our rift' }));
    await waitUntil(() => bm.some((m) => m.type === 'chat' && m.text === 'Our rift'));
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});

test('a defeated hunter does not change the gear other hunters see', async () => {
  const srv = await startWorld({ monsters: [] });
  const ws = await open(srv.url);
  try {
    const welcome = await hello(ws, 'ann', { name: 'Ann' });
    const ann = srv.world.players.get(welcome.you.id);
    ann.hp = 0;
    ws.send(encode('gear_report', { weapon: 'coppersword', armor: { helm: 'copperhelm' } }));
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(ann.gear, undefined);
    ann.hp = 20;
    ws.send(encode('gear_report', { weapon: 'coppersword', armor: { helm: 'copperhelm' } }));
    await waitUntil(() => ann.gear?.weapon === 'coppersword');
  } finally {
    ws.close();
    await srv.close();
  }
});

test('a whisper to a hunter who is ignoring you says so', async () => {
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
    b.send(encode('ignore', { user_id: ANN, request_id: 'ign' }));
    await waitUntil(() => bm.some((m) => m.request_id === 'ign' && m.ok === true));
    a.send(encode('whisper', { to: wb.you.id, text: 'psst', request_id: 'w' }));
    await waitUntil(() => am.some((m) => m.request_id === 'w'));
    const reply = am.find((m) => m.request_id === 'w');
    assert.equal(reply.ok, false);
    assert.match(reply.message, /ignoring whispers/);
    void wa;
  } finally {
    a.close();
    b.close();
    await srv.close();
  }
});
