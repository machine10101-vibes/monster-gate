import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createSupabaseAdapter } from '../adapters/supabase.js';
import { createMemoryAdapter } from '../adapters/memory.js';
import { createPersistence } from '../api.js';
import {
  NAME_INVALID_MESSAGE,
  NAME_TAKEN_MESSAGE,
  PersistErrorCodes,
  PersistenceError,
  SLOT_LIMIT_MESSAGE,
} from '../errors.js';
import { characterRecordId } from '../ids.js';

const USER = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const adapterSrc = readFileSync(new URL('../adapters/supabase.js', import.meta.url), 'utf8');

const createdRow = {
  user_id: USER,
  name: 'Dara',
  zone: 'over',
  x: 72,
  y: 3,
  z: 72.5,
  gold: 0,
  last_seen: null,
  imported_at: null,
  version: 1,
  state: { name: 'Dara', gold: 0, look: { skin: 2, hair: 1, style: 0, tunic: 0, beard: false } },
  created_at: '2026-12-08T00:00:00.000Z',
  updated_at: '2026-12-08T00:00:00.000Z',
};

function spyClient(rpcImpl) {
  const calls = { rpc: [], insert: [] };
  const client = {
    calls,
    async rpc(fn, args) {
      calls.rpc.push({ fn, args });
      return rpcImpl(fn, args);
    },
    from(table) {
      const q = {
        insert(row) {
          calls.insert.push({ table, row });
          return q;
        },
        update() { return q; },
        select() { return q; },
        eq() { return q; },
        is() { return q; },
        single: async () => ({ data: null, error: { message: 'unexpected table write' } }),
        maybeSingle: async () => ({ data: null, error: null }),
      };
      return q;
    },
  };
  return client;
}

function isCode(code, message) {
  return (err) => err instanceof PersistenceError && err.code === code && (!message || err.message === message);
}

test('supabase adapter source no longer inserts into public.characters', () => {
  assert.match(adapterSrc, /rpc\('create_character'/);
  assert.match(adapterSrc, /rpc\('list_characters'/);
  assert.doesNotMatch(adapterSrc, /\.from\('characters'\)[\s\S]{0,160}\.insert\(/);
});

test('create_character RPC success returns the hunter and never inserts', async () => {
  const client = spyClient(() => ({ data: { ok: true, character: createdRow }, error: null }));
  const adapter = createSupabaseAdapter({ client });
  const row = await adapter.create(USER, 'Dara', { look: { skin: 2 } });
  assert.equal(row.userId, USER);
  assert.equal(row.name, 'Dara');
  assert.equal(client.calls.insert.length, 0);
  assert.equal(client.calls.rpc.length, 1);
  assert.equal(client.calls.rpc[0].fn, 'create_character');
  assert.equal(client.calls.rpc[0].args.p_user, USER);
  assert.equal(client.calls.rpc[0].args.p_name, 'Dara');
  assert.deepEqual(client.calls.rpc[0].args.p_look, { skin: 2 });
});

test('create_character RPC maps slot_limit, name_taken and name_invalid', async () => {
  for (const [code, message] of [
    ['slot_limit', SLOT_LIMIT_MESSAGE],
    ['name_taken', NAME_TAKEN_MESSAGE],
    ['name_invalid', NAME_INVALID_MESSAGE],
  ]) {
    const client = spyClient(() => ({ data: { ok: false, error: code }, error: null }));
    const adapter = createSupabaseAdapter({ client });
    await assert.rejects(() => adapter.create(USER, 'Dara'), isCode(code, message));
    assert.equal(client.calls.insert.length, 0);
  }
});

test('list_characters RPC returns the account roster', async () => {
  const extraId = characterRecordId(USER, 'Bea', 'Dara');
  const client = spyClient(() => ({
    data: {
      ok: true,
      characters: [createdRow, { ...createdRow, user_id: extraId, name: 'Bea', state: { name: 'Bea' } }],
    },
    error: null,
  }));
  const adapter = createSupabaseAdapter({ client });
  const rows = await adapter.list(USER);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'Dara');
  assert.equal(rows[1].name, 'Bea');
  assert.equal(rows[1].userId, extraId);
  assert.equal(client.calls.rpc[0].fn, 'list_characters');
  assert.equal(client.calls.rpc[0].args.p_user, USER);
  assert.equal(client.calls.insert.length, 0);
});

test('createCharacter persistence wrapper uses adapter.create (RPC on supabase)', async () => {
  const client = spyClient(() => ({ data: { ok: true, character: createdRow }, error: null }));
  const db = createPersistence({
    adapter: createSupabaseAdapter({ client }),
    autoStart: false,
    intervalMs: 0,
  });
  const row = await db.createCharacter(USER, 'Dara', { look: { skin: 2 } });
  assert.equal(row.name, 'Dara');
  assert.equal(client.calls.insert.length, 0);
  await db.close();
});

test('memory create is idempotent per account+name and hashes extra hunters', async () => {
  const adapter = createMemoryAdapter();
  const first = await adapter.create(USER, 'Ann');
  const again = await adapter.create(USER, 'Ann');
  assert.equal(first.userId, USER);
  assert.equal(again.userId, USER);
  const second = await adapter.create(USER, 'Bea');
  assert.equal(second.userId, characterRecordId(USER, 'Bea', 'Ann'));
  const listed = await adapter.list(USER);
  assert.equal(listed.length, 2);
  await assert.rejects(() => adapter.create(USER_B, 'Ann'), isCode(PersistErrorCodes.NAME_TAKEN, NAME_TAKEN_MESSAGE));
});

test('memory create enforces a slot cap when set', async () => {
  const adapter = createMemoryAdapter();
  adapter.slotLimit = 1;
  await adapter.create(USER, 'Ann');
  await assert.rejects(() => adapter.create(USER, 'Bea'), isCode(PersistErrorCodes.SLOT_LIMIT, SLOT_LIMIT_MESSAGE));
});

test('memory create rejects reserved names as name_invalid', async () => {
  const adapter = createMemoryAdapter();
  await assert.rejects(() => adapter.create(USER, 'admin'), isCode(PersistErrorCodes.NAME_INVALID));
});
