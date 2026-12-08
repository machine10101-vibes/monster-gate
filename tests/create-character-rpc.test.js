import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { characterRecordId, characterKey } from '../server/persistence/ids.js';
import { hunterNameProblem, RESERVED_HUNTER_NAMES as edgeReserved } from '../supabase/functions/_shared/hunterNames.js';
import { CHARACTER_CREATE_COPY } from '../src/content/characterCreate.js';
import { nameProblem as rosterNameProblem, RESERVED_HUNTER_NAMES as rosterReserved } from '../src/systems/roster.js';

const sql = readFileSync(new URL('../supabase/migrations/20261208100000_create_character_rpc.sql', import.meta.url), 'utf8');
const docs = readFileSync(new URL('../docs/character-api.md', import.meta.url), 'utf8');
const world = readFileSync(new URL('../server/world.js', import.meta.url), 'utf8');
const adapter = readFileSync(new URL('../server/persistence/adapters/supabase.js', import.meta.url), 'utf8');
const ACCOUNT = '0f6d2a3e-8c1b-4f7a-9d2e-1a2b3c4d5e6f';

test('create_character is service_role only and returns slot_limit, name_taken, name_invalid', () => {
  assert.match(sql, /create or replace function public\.create_character\(/);
  assert.match(sql, /p_user uuid/);
  assert.match(sql, /p_name text/);
  assert.match(sql, /p_class text default null/);
  assert.match(sql, /p_look jsonb default null/);
  assert.match(sql, /p_zone text default 'over'/);
  assert.match(sql, /p_x double precision default 72/);
  assert.match(sql, /p_y double precision default 3/);
  assert.match(sql, /p_z double precision default 72\.5/);
  assert.match(sql, /p_state jsonb default null/);
  assert.match(sql, /returns jsonb/);
  assert.match(sql, /language plpgsql\s+security definer/i);
  assert.match(sql, /set search_path = ''/);
  assert.match(sql, /error',\s*'slot_limit'/);
  assert.match(sql, /error',\s*'name_taken'/);
  assert.match(sql, /error',\s*'name_invalid'/);
  assert.match(sql, /pg_advisory_xact_lock\(hashtext\('mg\.character:' \|\| p_user::text\)\)/);
  assert.match(sql, /for update/);
  assert.match(sql, /revoke all on function public\.create_character\([^)]+\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.create_character\([^)]+\) to service_role/);
  assert.doesNotMatch(sql, /grant execute on function public\.create_character\([^)]+\) to (public|anon|authenticated)/);
});

test('list_characters is a companion read, service_role only', () => {
  assert.match(sql, /create or replace function public\.list_characters\(p_user uuid\)/);
  assert.match(sql, /revoke all on function public\.list_characters\(uuid\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.list_characters\(uuid\) to service_role/);
  assert.match(sql, /character_record_id\(p_user, c\.name, v_primary\)/);
});

test('slot capacity uses free base plus recorded slot payments', () => {
  assert.match(sql, /create or replace function public\.character_slot_capacity\(p_user uuid\)/);
  assert.match(sql, /from public\.membership_payments p\s+where p\.user_id = p_user and p\.product = 'slot'/);
  assert.match(sql, /character_slot_limit\(v_base, v_purchased\)/);
  assert.match(sql, /v_count >= v_limit/);
  assert.match(sql, /character_world1_count\(p_user\)/);
});

test('names match the client: trim, 2-14, charset, reserved admin\/support\/gm\/moderator', () => {
  assert.deepEqual(edgeReserved, ['admin', 'support', 'gm', 'moderator']);
  assert.deepEqual(rosterReserved, edgeReserved);
  assert.match(sql, /char_length\(v_name\) < 2 or char_length\(v_name\) > 14/);
  assert.match(sql, /\^\[A-Za-z\]\[A-Za-z'' -\]\*\$/);
  assert.match(sql, /in \('admin', 'support', 'gm', 'moderator'\)/);
  assert.match(sql, /character_name_clean\(p_name\)/);
  for (const name of ['admin', 'ADMIN', 'Support', 'gm', 'Moderator']) {
    assert.equal(hunterNameProblem(name), 'That name is reserved.', name);
    assert.equal(rosterNameProblem(name), CHARACTER_CREATE_COPY.reserved, name);
  }
  assert.equal(hunterNameProblem('Bram'), '');
  assert.equal(hunterNameProblem('Al'), '');
  assert.equal(hunterNameProblem('A'), 'Names need at least 2 letters.');
});

test('duplicate lower(name) groups are reported, never deleted', () => {
  assert.match(sql, /create table if not exists public\.character_name_duplicate_report/);
  assert.match(sql, /having count\(\*\) > 1/);
  assert.match(sql, /Rows were not deleted/);
  assert.match(sql, /if to_regclass\('public\.characters_name_lower_idx'\) is null then/);
  assert.match(sql, /create unique index characters_name_lower_idx/);
  assert.match(sql, /characters_name_lower_lookup_idx/);
  assert.doesNotMatch(sql, /delete from public\.characters/i);
});

test('World 1 record ids in SQL match server\/persistence\/ids.js', () => {
  assert.match(sql, /monster-gate:character:' \|\| p_account::text \|\| ':' \|\| v_key/);
  assert.match(sql, /digest\(convert_to\(v_seed, 'UTF8'\), 'sha1'\)/);
  assert.match(sql, /set_byte\(v_out, 6, \(get_byte\(v_out, 6\) & 15\) \| 80\)/);
  assert.match(sql, /set_byte\(v_out, 8, \(get_byte\(v_out, 8\) & 63\) \| 128\)/);
  const name = 'Lady Ash';
  const hashed = characterRecordId(ACCOUNT, name, 'Ann');
  const key = characterKey(name);
  const h = createHash('sha1').update(`monster-gate:character:${ACCOUNT}:${key}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  const expected = `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
  assert.equal(hashed, expected);
  assert.equal(characterRecordId(ACCOUNT, 'Ann', 'Ann'), ACCOUNT);
});

test('docs tell World 1 to call the RPC with the account id and not to insert', () => {
  assert.match(docs, /public\.create_character/);
  assert.match(docs, /p_user uuid/);
  assert.match(docs, /slot_limit/);
  assert.match(docs, /name_taken/);
  assert.match(docs, /name_invalid/);
  assert.match(docs, /list_characters/);
  assert.match(docs, /xkytkzspqyqjpjsuscbb/);
  assert.match(docs, /wyvhnchwxzviztthoagi/);
  assert.match(docs, /Brandon must approve/);
  assert.match(docs, /Never pass the\s+hashed/);
  assert.match(docs, /only spawn a hunter the function returns/);
  assert.match(docs, /20261208100000_create_character_rpc\.sql/);
});

test('World 1 creates through the RPC with the account id, never a hashed id or a table insert', () => {
  assert.match(world, /persist\.listCharacters\(ident\.userId\)/);
  assert.match(world, /persist\.createCharacter\(ident\.userId, ident\.name/);
  assert.doesNotMatch(world, /persist\.createCharacter\(charId/);
  assert.match(adapter, /rpc\('create_character'/);
  assert.match(adapter, /rpc\('list_characters'/);
  assert.doesNotMatch(adapter, /\.from\('characters'\)[\s\S]{0,120}\.insert\(/);
});
