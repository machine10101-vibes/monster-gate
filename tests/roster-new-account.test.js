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
  localStorage.setItem(saveKey(owner), JSON.stringify({ gold: 99, savedAt: Date.now() }));
  const r = new Roster(owner, 'veteran@example.com');
  assert.equal(r.chars.length, 1);
  assert.equal(localStorage.getItem(saveKey(owner)), null);
});
