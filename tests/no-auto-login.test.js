import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

function memoryStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

globalThis.sessionStorage = memoryStore();
globalThis.localStorage = memoryStore();
const {
  LEDGER_HANDOFF_MS,
  clearAccount,
  consumeLedgerHandoff,
  markLedgerHandoff,
  saveAccount,
} = await import('../src/wallet/account.js');

const USER = '11111111-1111-4111-8111-111111111111';

test('the ledger takes a hand-off once, and only moments after the sign-in', () => {
  const now = 1_000_000;
  assert.equal(consumeLedgerHandoff(now), false, 'no mark, no sign-in');
  markLedgerHandoff(now);
  assert.equal(consumeLedgerHandoff(now + 1000), true);
  assert.equal(consumeLedgerHandoff(now + 1000), false, 'the mark is spent');
  markLedgerHandoff(now);
  assert.equal(consumeLedgerHandoff(now + LEDGER_HANDOFF_MS + 1), false, 'a stale mark signs nobody in');
  markLedgerHandoff(now);
  assert.equal(consumeLedgerHandoff(now - 5), false, 'a mark from the future is refused');
});

test('clearAccount drops the saved session from both stores', () => {
  saveAccount({ email: 'a@b.co', userId: USER, accessToken: 't' });
  assert.ok(sessionStorage.getItem('monster-gate-account-session'));
  assert.ok(localStorage.getItem('monster-gate-account-session'));
  clearAccount();
  assert.equal(sessionStorage.getItem('monster-gate-account-session'), null);
  assert.equal(localStorage.getItem('monster-gate-account-session'), null);
});

test('a page load of the game drops the saved session before anything reads it', () => {
  const main = src('../src/main.js');
  const clear = main.indexOf("if (typeof location !== 'undefined' && !inTourFrame && !rotationPending) clearAccount();");
  const ledger = main.indexOf('const sendingToLedger');
  assert.ok(clear > 0 && ledger > clear, 'the session is dropped before the ledger check reads it');
  assert.ok(main.indexOf('rotationPending = ') < clear, 'a mid-rotation rebuild is known before the drop');
  // The two fresh sign-ins that send the guild master on mark the hand-off first.
  assert.equal((main.match(/markLedgerHandoff\(\);\n\s+location\.replace\(adminHref\(\)\)/g) || []).length, 2);
});

test('the guild ledger never signs anyone in from a saved session alone', () => {
  const admin = src('../src/admin/main.js');
  const boot = admin.slice(admin.indexOf('async function boot()'));
  assert.match(boot, /const seated = consumeLedgerHandoff\(\) \? readAccount\(\) : null;/);
  assert.match(boot, /\} else \{\s+clearAccount\(\);\s+\}/);
  assert.doesNotMatch(boot.slice(0, boot.indexOf('arm();')), /location\.replace\(gameHref\(\)\)/);
});
