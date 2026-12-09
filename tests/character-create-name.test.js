import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  CHARACTER_CREATE_COPY,
  CHARACTER_CREATE_COPY_DRAFT,
  HUNTER_NAME_MAX,
  HUNTER_NAME_MIN,
  RESERVED_HUNTER_NAMES,
  characterCreateServerMessage,
  hunterNameIssue,
  hunterNameMessage,
  nameServiceErrorCode,
  nameServiceErrorMessage,
} from '../src/content/characterCreate.js';
import { nameProblem } from '../src/systems/roster.js';
import { worldHoldState } from '../src/net/worldHold.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('MG Social server error copy is a draft pending Brandon\'s approval', () => {
  assert.equal(CHARACTER_CREATE_COPY_DRAFT, true);
  assert.equal(
    CHARACTER_CREATE_COPY.slot_limit,
    'All your character slots are full. Buy an extra slot for $5, or delete a character to make room.',
  );
  assert.equal(CHARACTER_CREATE_COPY.name_taken, "That name's already taken. Try another one.");
  assert.equal(
    CHARACTER_CREATE_COPY.name_invalid,
    'Names need 2 to 14 letters. Spaces, apostrophes and hyphens are fine, and a few names are reserved.',
  );
  for (const key of ['slot_limit', 'name_taken', 'name_invalid']) {
    assert.doesNotMatch(CHARACTER_CREATE_COPY[key], /\[placeholder\]/);
  }
  assert.match(src('../src/content/characterCreate.js'), /draft pending Brandon's approval/);
});

test('client-side name-rule copy is still placeholder until MG Social finalizes it', () => {
  for (const key of ['tooShort', 'tooLong', 'charset', 'reserved']) {
    assert.match(CHARACTER_CREATE_COPY[key], /\[placeholder\]/);
  }
});

test('hunter name rules: 2 to 14, letters plus apostrophe space hyphen, reserved blocked', () => {
  assert.equal(HUNTER_NAME_MIN, 2);
  assert.equal(HUNTER_NAME_MAX, 14);
  assert.equal(hunterNameIssue('A'), 'tooShort');
  assert.equal(hunterNameIssue(''), 'tooShort');
  assert.equal(hunterNameIssue('x'.repeat(15)), 'tooLong');
  assert.equal(hunterNameIssue('Bram9'), 'charset');
  assert.equal(hunterNameIssue('-Ash'), 'charset');
  assert.equal(hunterNameIssue(' Lady  Ash '), '');
  assert.equal(hunterNameIssue("O'Neil"), '');
  assert.equal(hunterNameIssue('Lady-Ash'), '');
  assert.equal(hunterNameIssue('Bram'), '');
  for (const name of RESERVED_HUNTER_NAMES) {
    assert.equal(hunterNameIssue(name), 'reserved', name);
    assert.equal(hunterNameIssue(name.toUpperCase()), 'reserved', name);
  }
  assert.equal(hunterNameMessage('gm'), CHARACTER_CREATE_COPY.reserved);
  assert.equal(nameProblem('admin'), CHARACTER_CREATE_COPY.reserved);
  assert.equal(nameProblem('Bram', { chars: [{ id: 'a', name: 'bram' }] }), CHARACTER_CREATE_COPY.duplicate);
  assert.equal(nameProblem('Bram', { chars: [{ id: 'a', name: 'bram' }] }, 'a'), '');
});

test('server error codes slot_limit, name_taken and name_invalid map to content copy', () => {
  assert.equal(characterCreateServerMessage('slot_limit'), CHARACTER_CREATE_COPY.slot_limit);
  assert.equal(characterCreateServerMessage('name_taken'), CHARACTER_CREATE_COPY.name_taken);
  assert.equal(characterCreateServerMessage('name_invalid'), CHARACTER_CREATE_COPY.name_invalid);
  assert.equal(characterCreateServerMessage('other'), '');
  assert.equal(nameServiceErrorCode({ available: true }), '');
  assert.equal(nameServiceErrorCode({ available: false, reason: 'taken' }), 'name_taken');
  assert.equal(nameServiceErrorCode({ available: false, reason: 'invalid' }), 'name_invalid');
  assert.equal(nameServiceErrorMessage({ available: false, reason: 'taken' }), CHARACTER_CREATE_COPY.name_taken);
  const slots = worldHoldState({ started: true, status: 'error', code: 'slot_limit', message: CHARACTER_CREATE_COPY.slot_limit });
  assert.equal(slots.kind, 'slots');
  assert.equal(slots.card, true);
  assert.equal(slots.message, CHARACTER_CREATE_COPY.slot_limit);
  const invalid = worldHoldState({ started: true, status: 'error', code: 'name_invalid' });
  assert.equal(invalid.kind, 'name');
});

test('the create screen validates inline, disables submit, and does not insert into public.characters', () => {
  const cs = src('../src/ui/charselect.js');
  const roster = src('../src/systems/roster.js');
  const mmo = src('../src/net/mmo.js');
  const html = src('../play/index.html');
  const css = src('../src/style.css') + src('../src/ui/charselect.css');
  assert.match(cs, /syncCreateButton\(\)/);
  assert.match(cs, /submit\.disabled = !!problem \|\| !!remoteBad \|\| this\.creating/);
  assert.match(cs, /\$\('cs-form-error'\)\.textContent = problem/);
  assert.match(cs, /nameServiceErrorMessage\(result\)/);
  assert.match(cs, /characterCreateServerMessage\(err\.code\)/);
  assert.match(html, /id="cs-form-submit"[^>]*disabled/);
  assert.match(html, /id="cs-form-error"/);
  assert.match(html, /id="cs-name-input"[^>]*maxlength="14"/);
  assert.match(css, /cs-btn:disabled/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /font-size: 16px/);
  assert.match(mmo, /msg\.code === 'name_taken' \|\| msg\.code === 'name_invalid' \|\| msg\.code === 'slot_limit'/);
  assert.doesNotMatch(cs + roster, /from\(['"]characters['"]\)/);
  assert.doesNotMatch(cs + roster, /\.insert\(/);
  assert.doesNotMatch(src('../server/persistence/adapters/supabase.js'), /\.from\('characters'\)[\s\S]{0,120}\.insert\(/);
});
