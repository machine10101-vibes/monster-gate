import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  PENDING_TTL_MS,
  clearPendingIfAccepted,
  clearPendingSave,
  decidePendingSave,
  readPendingSave,
  takePendingOnLoad,
  writePendingSave,
} from '../src/wallet/pendingSave.js';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const session = { kind: 'email', userId: '00000000-0000-4000-8000-000000000009' };
const hunt = { chars: [{ id: 'a', gold: 12 }], savedAt: 5000 };

function pendingAt(at, base = { revision: 4, savedAt: 4000 }) {
  return writePendingSave(session, hunt, { base, buildId: 'abc1234', at });
}

test('a pending copy is tagged with the cloud base it came from, its own time, and the build', () => {
  store.clear();
  const rec = pendingAt(10_000);
  assert.equal(rec.baseRevision, 4);
  assert.equal(rec.baseSavedAt, 4000);
  assert.equal(rec.at, 10_000);
  assert.equal(rec.buildId, 'abc1234');
  const stored = readPendingSave(session);
  assert.equal(stored.baseRevision, 4);
  assert.equal(stored.data.chars[0].gold, 12);
});

test('newer cloud save means discard', () => {
  const pending = {
    data: hunt,
    at: 10_000,
    baseRevision: 4,
    baseSavedAt: 4000,
  };
  const newer = decidePendingSave(pending, { revision: 5, savedAt: 4500 }, 11_000);
  assert.equal(newer.action, 'discard');
  assert.equal(newer.reason, 'cloud_changed');
  const different = decidePendingSave(pending, { revision: 4, savedAt: 3999 }, 11_000);
  assert.equal(different.action, 'discard');
  assert.equal(different.reason, 'cloud_changed');
});

test('same base means upload once', () => {
  store.clear();
  pendingAt(10_000, { revision: 4, savedAt: 4000 });
  const same = takePendingOnLoad(session, { revision: 4, savedAt: 4000 }, 11_000);
  assert.equal(same.action, 'upload');
  assert.equal(same.reason, 'same_base');
  assert.equal(same.pending.data.savedAt, 5000);
  assert.ok(readPendingSave(session), 'not cleared until the normal save is accepted');
  assert.equal(clearPendingIfAccepted(session, { savedAt: 4999 }), false);
  assert.ok(readPendingSave(session));
  assert.equal(clearPendingIfAccepted(session, { savedAt: 5000 }), true);
  assert.equal(readPendingSave(session), null);
});

test('expired means discard', () => {
  store.clear();
  const at = 1_000;
  pendingAt(at);
  const expired = decidePendingSave(readPendingSave(session), { revision: 4, savedAt: 4000 }, at + PENDING_TTL_MS + 1);
  assert.equal(expired.action, 'discard');
  assert.equal(expired.reason, 'expired');
  const still = decidePendingSave(readPendingSave(session), { revision: 4, savedAt: 4000 }, at + PENDING_TTL_MS);
  assert.equal(still.action, 'upload');
  takePendingOnLoad(session, { revision: 4, savedAt: 4000 }, at + PENDING_TTL_MS + 1);
  assert.equal(readPendingSave(session), null);
});

test('tab close writes the pending copy first then keepalive, and login uses the normal save path', () => {
  const main = src('../src/main.js');
  const account = src('../src/wallet/account.js');
  const cloud = src('../src/wallet/cloud.js');
  assert.match(main, /checkpointTabClose\(\)/);
  assert.match(main, /writePendingSave\(this\.wallet, this\.roster\.data/);
  assert.match(main, /scheduleAccountSave\(\{ force: true, keepalive: true \}\)/);
  assert.match(main, /addEventListener\('pagehide'[\s\S]{0,120}checkpointTabClose\(\)/);
  assert.match(main, /if \(document\.hidden\) this\.checkpointTabClose\(\)/);
  assert.match(main, /cloudRevision/);
  assert.match(cloud, /flushCloud\(\{ keepalive = false \} = \{\}\)/);
  assert.match(cloud, /pushHunt\(job\.session, job\.data, keepalive === true\)/);
  assert.match(account, /takePendingOnLoad\(session, remote\)/);
  assert.match(account, /pushEmailHunt\(session, pendingAct\.pending\.data\)/);
  assert.doesNotMatch(account, /expectedRevision|ifMatch|baseRevision|updated_at/);
  assert.match(src('../src/wallet/pendingSave.js'), /reject if newer|expected-revision|Dev #2|#487/i);
});

test('an accepted save for a different snapshot does not drop a newer pending copy', () => {
  store.clear();
  pendingAt(10_000);
  clearPendingIfAccepted(session, { savedAt: 1000 });
  assert.ok(readPendingSave(session));
  clearPendingSave(session);
});
