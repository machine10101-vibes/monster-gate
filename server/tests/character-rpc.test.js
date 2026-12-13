import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const adapterSrc = readFileSync(new URL('../persistence/adapters/supabase.js', import.meta.url), 'utf8');
const worldSrc = readFileSync(new URL('../world.js', import.meta.url), 'utf8');
const protocolSrc = readFileSync(new URL('../PROTOCOL.md', import.meta.url), 'utf8');
const mmoSrc = readFileSync(new URL('../../src/net/mmo.js', import.meta.url), 'utf8');

test('World 1 hello lists then creates with the account UUID, never a hashed id insert', () => {
  const helloFn = worldSrc.slice(worldSrc.indexOf('async hello(session, msg)'), worldSrc.indexOf('async admit(session, hello, ident)'));
  const admitFn = worldSrc.slice(worldSrc.indexOf('async admit(session, hello, ident)'));
  assert.doesNotMatch(helloFn, /createCharacter/);
  assert.match(helloFn, /identify\(/);
  assert.match(admitFn, /persist\.listCharacters\(ident\.userId\)/);
  assert.match(admitFn, /persist\.createCharacter\(ident\.userId, ident\.name/);
  assert.doesNotMatch(worldSrc, /persist\.createCharacter\(charId/);
  assert.match(worldSrc, /protocolCreateError/);
  assert.match(adapterSrc, /rpc\('create_character'/);
  assert.match(adapterSrc, /rpc\('list_characters'/);
  assert.doesNotMatch(adapterSrc, /\.from\('characters'\)[\s\S]{0,160}\.insert\(/);
});

test('hello create errors are not skipped for a resume token, and resume never uses hello.name', () => {
  assert.doesNotMatch(worldSrc, /if \(!slot\) \{\s*const mapped = protocolCreateError/);
  assert.match(worldSrc, /const mapped = protocolCreateError\(err\);\s*if \(mapped\)/);
  assert.match(worldSrc, /else if \(!slot\) \{/);
  assert.match(worldSrc, /slot \? \(row\?\.name \|\| slot\.pose\?\.name\)/);
  assert.match(adapterSrc, /const keptName = current\.name/);
  assert.doesNotMatch(adapterSrc, /const patch = \{\s*name: cols\.name/);
});

test('protocol documents slot_limit, name_taken and name_invalid hello errors', () => {
  assert.match(protocolSrc, /"code": "slot_limit"/);
  assert.match(protocolSrc, /"code": "name_taken"/);
  assert.match(protocolSrc, /"code": "name_invalid"/);
  assert.match(mmoSrc, /msg\.code === 'name_taken' \|\| msg\.code === 'name_invalid' \|\| msg\.code === 'slot_limit'/);
});
