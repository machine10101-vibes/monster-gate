import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from '../protocol.js';
import { ANN, collect, hello, open, startWorld, waitUntil } from './lib/helpers.js';

/** A World 1 row whose hunter left the cloud roster must not keep the account's only slot. */
async function fullAccount(rosterNames) {
  const { openPersistence } = await import('../store.js');
  const persist = await openPersistence({ memory: true });
  await persist.createCharacter(ANN, 'Ann');
  persist.adapter.slotLimit = 1;
  persist.adapter.loadRoster = async () => ({ chars: rosterNames.map((name, i) => ({ id: `c${i}`, name })) });
  return persist;
}

test('a World 1 hunter deleted from the roster frees its slot for a new hunter', async () => {
  const persist = await fullAccount(['Bea']);
  const srv = await startWorld({ persist });
  const ws = await open(srv.url);
  const welcome = await hello(ws, 'ann', { name: 'Bea' });
  assert.equal(welcome.you.name, 'Bea');
  // Ann's row is kept whole, only set aside: nothing in the save is changed or deleted.
  const listed = (await persist.listCharacters(ANN)).map((c) => c.name);
  assert.deepEqual(listed, ['Bea']);
  const ann = persist.adapter.ownedRows(ANN).find((r) => r.name === 'Ann');
  assert.ok(ann && ann.retired_at, 'the orphan row still exists, retired');
  assert.ok(ann.state && ann.state.name === 'Ann');
  ws.close();
  await srv.close();
});

test('a hunter still on the roster keeps its slot: the join is refused with slot_limit', async () => {
  const persist = await fullAccount(['Ann', 'Bea']);
  const srv = await startWorld({ persist });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  ws.send(encode('hello', { token: 'ann', name: 'Bea' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'slot_limit'));
  assert.deepEqual((await persist.listCharacters(ANN)).map((c) => c.name), ['Ann']);
  await srv.close();
});

test('no readable roster: nothing is retired', async () => {
  const persist = await fullAccount([]);
  persist.adapter.loadRoster = async () => null;
  const srv = await startWorld({ persist });
  const ws = await open(srv.url);
  const msgs = [];
  collect(ws, msgs);
  ws.send(encode('hello', { token: 'ann', name: 'Bea' }));
  await waitUntil(() => msgs.some((m) => m.type === 'error' && m.code === 'slot_limit'));
  assert.equal(persist.adapter.ownedRows(ANN).some((r) => r.retired_at), false);
  await srv.close();
});

test('a retired hunter restored to the roster comes back only when a slot is free', async () => {
  const persist = await fullAccount(['Bea']);
  await persist.retireCharacters(ANN, ['Bea']);
  await persist.createCharacter(ANN, 'Bea');
  // Both slots-worth used: Ann cannot come back while Bea holds the only slot.
  await assert.rejects(persist.createCharacter(ANN, 'Ann'), (e) => e.code === 'slot_limit');
  persist.adapter.slotLimit = 2;
  const back = await persist.createCharacter(ANN, 'Ann');
  assert.equal(back.name, 'Ann');
  assert.deepEqual((await persist.listCharacters(ANN)).map((c) => c.name).sort(), ['Ann', 'Bea']);
});
