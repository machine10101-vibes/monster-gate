import test from 'node:test';
import assert from 'node:assert/strict';
import { Roster } from '../src/systems/roster.js';
import { mergeAccountProgress } from '../supabase/functions/hunter/huntMerge.js';

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
}
const character = { id: 'c123', name: 'Training', look: {}, createdAt: 1, playedAt: 1 };
const record = (savedAt, staminaXp, x, otherXp = 0) => ({
  savedAt,
  roster: {
    v: 1, last: character.id, deleted: [],
    chars: [{
      ...character,
      hunt: { savedAt, xp: { stamina: staminaXp, mining: otherXp }, hunter: { x, z: 0 }, gold: x },
    }],
  },
});
const hunt = progress => progress.roster.chars[0].hunt;

test('client: newer position snapshot cannot roll back Stamina progress', () => {
  const before = globalThis.localStorage;
  globalThis.localStorage = storage();
  try {
    const roster = new Roster('acct:test');
    roster.loadRaw(record(200, 81.5, 10, 17));
    const outcome = roster.mergeFrom(record(300, 65, 40, 20));
    assert.equal(roster.hunt(character.id).xp.stamina, 81.5);
    assert.equal(roster.hunt(character.id).xp.mining, 20);
    assert.equal(roster.hunt(character.id).hunter.x, 40, 'position still follows newer hunt');
    assert.equal(outcome.push, true, 'restored XP is sent back to cloud');
  } finally {
    globalThis.localStorage = before;
  }
});

test('client: older remote snapshot cannot roll back Stamina or other skills', () => {
  const before = globalThis.localStorage;
  globalThis.localStorage = storage();
  try {
    const roster = new Roster('acct:another');
    roster.loadRaw(record(300, 81.5, 40, 20));
    const outcome = roster.mergeFrom(record(200, 65, 10, 27));
    assert.equal(roster.hunt(character.id).xp.stamina, 81.5);
    assert.equal(roster.hunt(character.id).xp.mining, 27);
    assert.equal(roster.hunt(character.id).hunter.x, 40);
    assert.equal(outcome.push, true);
  } finally {
    globalThis.localStorage = before;
  }
});

test('client: saves in the same millisecond still keep greatest earned XP', () => {
  const before = globalThis.localStorage;
  globalThis.localStorage = storage();
  try {
    const roster = new Roster('acct:tie');
    roster.loadRaw(record(300, 81.5, 40));
    roster.mergeFrom(record(300, 89, 10));
    assert.equal(roster.hunt(character.id).xp.stamina, 89);
    assert.equal(roster.hunt(character.id).hunter.x, 40);
  } finally {
    globalThis.localStorage = before;
  }
});

test('server: newer movement snapshot retains earlier skill XP', () => {
  const merged = mergeAccountProgress(record(200, 81.5, 10, 17), record(300, 65, 40, 20));
  assert.equal(hunt(merged).xp.stamina, 81.5);
  assert.equal(hunt(merged).xp.mining, 20);
  assert.equal(hunt(merged).hunter.x, 40);
  assert.equal(merged.savedAt, 300);
});

test('server: older incoming snapshot retains newer XP without replacing other fields', () => {
  const merged = mergeAccountProgress(record(300, 65, 40, 20), record(200, 81.5, 10, 17));
  assert.equal(hunt(merged).xp.stamina, 81.5);
  assert.equal(hunt(merged).xp.mining, 20);
  assert.equal(hunt(merged).hunter.x, 40);
  assert.equal(merged.savedAt, 300);
});

test('server: never mix XP between different characters', () => {
  const other = record(300, 500, 10);
  other.roster.chars[0].id = 'cOTHER';
  const merged = mergeAccountProgress(record(200, 81.5, 40), other);
  assert.equal(merged.roster.chars.find(c => c.id === 'c123').hunt.xp.stamina, 81.5);
  assert.equal(merged.roster.chars.find(c => c.id === 'cOTHER').hunt.xp.stamina, 500);
});
