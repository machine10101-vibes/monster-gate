import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { characterRecordId } from '../server/persistence/ids.js';
import { nameProblem as serverNameProblem } from '../server/persistence/names.js';
import { ownedCharacterIds, hunterNameProblem, cleanHunterName } from '../supabase/functions/_shared/hunterNames.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const ACCOUNT = '0f6d2a3e-8c1b-4f7a-9d2e-1a2b3c4d5e6f';

test('the name service knows which World 1 records belong to the asking account', async () => {
  for (const name of ['Bram', 'Lady Ash', "O'Neil"]) {
    const owned = await ownedCharacterIds(ACCOUNT, name);
    assert.equal(owned[0], ACCOUNT);
    assert.equal(owned[1], characterRecordId(ACCOUNT, name, 'Someone Else'));
  }
  const upper = await ownedCharacterIds(ACCOUNT, 'BRAM');
  assert.deepEqual(upper, await ownedCharacterIds(ACCOUNT, ' bram '));
});

test('name rules match World 1', () => {
  for (const n of ['A', 'Bram', 'Bram9', 'x'.repeat(15), "Lady  Ash", '-Ash', 'admin', 'GM']) {
    assert.equal(hunterNameProblem(n), serverNameProblem(n), n);
  }
  assert.equal(cleanHunterName('  Lady   Ash '), 'Lady Ash');
});

test('World 1 names are unique, checked live and reserved when a hunter is made', () => {
  const sql = src('../supabase/migrations/20261206000000_custom_referral_codes_unique_names.sql');
  assert.match(sql, /create table if not exists public\.hunter_name_reservations/);
  assert.match(sql, /lower\(c\.name\) = v_key/);
  assert.match(sql, /r\.user_id <> p_user_id and r\.expires_at > now\(\)/);
  assert.match(sql, /where r\.user_id = excluded\.user_id or r\.expires_at <= now\(\)/, 'a name held by someone else is never taken over');
  assert.match(src('../supabase/migrations/20261115074234_characters.sql'), /characters_name_lower_idx on public\.characters \(lower\(name\)\)/);
  const fn = src('../supabase/functions/membership/index.ts');
  assert.match(fn, /b\.op==="name-check"\|\|b\.op==="name-reserve"\|\|b\.op==="name-release"/);
  assert.match(fn, /That name is already taken in World 1\./);
  const cs = src('../src/ui/charselect.js');
  assert.match(cs, /hunterNameRequest\(session, name, 'name-check'\)/);
  assert.match(cs, /await this\.reserveName\(cleanName\(name\)\)/);
  assert.match(cs, /hunterNameRequest\(session, c\.name, 'name-release'\)/);
  assert.match(cs, /is available\./);
  assert.match(src('../play/index.html'), /id="cs-name-status"/);
});
