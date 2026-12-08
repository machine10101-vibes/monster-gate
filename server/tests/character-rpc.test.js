import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const adapterSrc = readFileSync(new URL('../persistence/adapters/supabase.js', import.meta.url), 'utf8');
const worldSrc = readFileSync(new URL('../world.js', import.meta.url), 'utf8');
const protocolSrc = readFileSync(new URL('../PROTOCOL.md', import.meta.url), 'utf8');
const mmoSrc = readFileSync(new URL('../../src/net/mmo.js', import.meta.url), 'utf8');

test('World 1 hello lists then creates with the account UUID, never a hashed id insert', () => {
  assert.match(worldSrc, /persist\.listCharacters\(ident\.userId\)/);
  assert.match(worldSrc, /persist\.createCharacter\(ident\.userId, ident\.name/);
  assert.doesNotMatch(worldSrc, /persist\.createCharacter\(charId/);
  assert.match(worldSrc, /protocolCreateError/);
  assert.match(adapterSrc, /rpc\('create_character'/);
  assert.match(adapterSrc, /rpc\('list_characters'/);
  assert.doesNotMatch(adapterSrc, /\.from\('characters'\)[\s\S]{0,160}\.insert\(/);
});

test('protocol documents slot_limit, name_taken and name_invalid hello errors', () => {
  assert.match(protocolSrc, /"code": "slot_limit"/);
  assert.match(protocolSrc, /"code": "name_taken"/);
  assert.match(protocolSrc, /"code": "name_invalid"/);
  assert.match(mmoSrc, /msg\.code === 'name_taken' \|\| msg\.code === 'name_invalid' \|\| msg\.code === 'slot_limit'/);
});
