import { test } from 'node:test';
import assert from 'node:assert/strict';

// A small in-memory localStorage so the roster can read and write saves.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
  clear: () => store.clear(),
};

const { Roster } = await import('../src/systems/roster.js');
const { saveKey } = await import('../src/systems/progress.js');

test('a brand-new account starts with no hunters, even when the browser holds a signed-out save', () => {
  store.clear();
  // The game writes this while nobody is signed in (title screen, settings, an old guest session).
  localStorage.setItem(saveKey(null), JSON.stringify({ gold: 12, savedAt: Date.now() }));
  const r = new Roster('acct:11111111-1111-4111-8111-111111111111', 'newplayer@example.com');
  assert.equal(r.chars.length, 0);
  assert.equal(r.hasLocalProgress(), false);
  // The signed-out save is left where it was, not consumed by this account.
  assert.notEqual(localStorage.getItem(saveKey(null)), null);
});

test("an account's own pre-roster hunt still becomes its first character", () => {
  store.clear();
  const owner = 'acct:22222222-2222-4222-8222-222222222222';
  localStorage.setItem(saveKey(owner), JSON.stringify({ gold: 99, savedAt: Date.now(), skills: { v: 2, classId: 'mage' } }));
  const r = new Roster(owner, 'veteran@example.com');
  assert.equal(r.chars.length, 1);
  assert.equal(r.summary(r.chars[0].id).className, 'Mage');
  assert.equal(localStorage.getItem(saveKey(owner)), null);
});

test('a save with no class never turns into an Unsworn hunter the player did not make', () => {
  store.clear();
  const owner = 'acct:33333333-3333-4333-8333-333333333333';
  localStorage.setItem(saveKey(owner), JSON.stringify({ gold: 5, savedAt: Date.now() }));
  const r = new Roster(owner, 'brandnew@example.com');
  assert.equal(r.chars.length, 0, 'a classless account-level save is not adopted');
  assert.notEqual(localStorage.getItem(saveKey(owner)), null, 'and it is left where it was');
  // A new account's record from the server, before any hunter was created, has no roster yet.
  for (const remote of [{}, { savedAt: Date.now() }, { gold: 0, savedAt: Date.now(), skills: { v: 2, classId: null } }]) {
    r.mergeFrom(remote);
    assert.equal(r.chars.length, 0, `no hunter from ${JSON.stringify(remote)}`);
  }
});

test('a hunter made on the create screen starts as the class the player chose', () => {
  store.clear();
  const r = new Roster('acct:44444444-4444-4444-8444-444444444444', 'picker@example.com');
  for (const [name, classId, label] of [['Ann', 'warrior', 'Warrior'], ['Bea', 'ranger', 'Ranger'], ['Cy', 'mage', 'Mage'], ['Di', 'paladin', 'Paladin']]) {
    if (r.full) r.slotLimit = 8;
    const c = r.create({ name, look: {}, classId });
    assert.equal(r.hunt(c.id).skills.classId, classId);
    assert.equal(r.summary(c.id).className, label);
  }
  assert.throws(() => r.create({ name: 'Ed', look: {}, classId: null }), /Choose a class/);
});
