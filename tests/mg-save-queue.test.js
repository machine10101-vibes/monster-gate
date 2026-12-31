import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

/**
 * The account save queue (src/wallet/cloud.js), driven end to end through the real account code
 * against a scripted guild endpoint. Isolated test data only: no network, no live records.
 */

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const calls = [];
let script = [];
globalThis.fetch = async (url, init = {}) => {
  const href = String(url);
  if (href.endsWith('supabase.json')) return { ok: true, json: async () => ({ url: 'https://test.supabase.co', key: 'publishable-test-key' }) };
  if (href.includes('/functions/v1/hunter')) {
    const body = JSON.parse(init.body);
    calls.push(body);
    const next = script.shift() || { status: 200, json: { revision: calls.length, savedAt: body.progress?.savedAt || 1 } };
    if (next.wait) await next.wait;
    if (next.throw) throw new Error(next.throw);
    return { status: next.status, json: async () => next.json };
  }
  return { ok: false, status: 404, json: async () => ({}) };
};

const {
  ACCOUNT_PROGRESS_REGRESSED, huntGuardPrint, isAccountProgressRegressed, logoutCloudFinished, readRefusedCopy,
  resetRefusedSave, saveStillRefused, schedulePush, flushCloud, syncHunt, markSaveRefused, SAVE_REFUSED_MSG, SAVE_REGRESSED_MSG,
} = await import('../src/wallet/cloud.js');

const session = { kind: 'email', userId: '00000000-0000-4000-8000-000000000001', accessToken: 'test-access', expiresAt: new Date(Date.now() + 3600e3).toISOString() };
const OUTBOX = `mg-cloud-outbox:${session.userId}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 6000) => {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await wait(25);
  }
};

test('a save is written to the outbox first, retried after a failure, and acknowledged once stored', async () => {
  calls.length = 0;
  script = [{ status: 503, json: { error: 'The guild record could not be saved.' } }];
  const results = [];
  schedulePush(session, { chars: [{ id: 'a', gold: 10 }], savedAt: 1000 }, (r) => results.push(r));
  // Durable before any network: a crash now still leaves the save on this device.
  assert.deepEqual(JSON.parse(localStorage.getItem(OUTBOX)), { chars: [{ id: 'a', gold: 10 }], savedAt: 1000 });
  await until(() => results.length >= 1);
  assert.equal(results[0].error, true, 'the failed attempt is reported');
  assert.ok(localStorage.getItem(OUTBOX), 'the outbox survives a failed attempt');
  // The queue retries on its own after a short delay.
  await until(() => results.length >= 2);
  assert.equal(calls.length, 2);
  assert.ok(results[1].revision > 0 && !results[1].error, 'the retry is stored');
  assert.equal(localStorage.getItem(OUTBOX), null, 'the outbox is cleared only after the guild acknowledges');
});

test('one save at a time: changes made during a save are sent once, newest only, after it', async () => {
  calls.length = 0;
  script = [];
  const done = [];
  schedulePush(session, { chars: [{ id: 'a', gold: 1 }], savedAt: 2000 }, (r) => done.push(['first', r]));
  const first = flushCloud();
  schedulePush(session, { chars: [{ id: 'a', gold: 2 }], savedAt: 2001 }, (r) => done.push(['second', r]));
  schedulePush(session, { chars: [{ id: 'a', gold: 3 }], savedAt: 2002 }, (r) => done.push(['third', r]));
  await first;
  await until(() => done.length >= 2);
  await wait(300);
  assert.equal(calls.length, 2, 'the in-flight save plus one follow-up, not three');
  assert.equal(calls[1].progress.chars[0].gold, 3, 'the follow-up carries the newest hunt');
  assert.deepEqual(done.map((d) => d[0]), ['second', 'first', 'third']);
  assert.deepEqual(done[0][1], { error: true, superseded: true }, 'replaced save is explicitly rejected, never acknowledged');
  assert.equal(localStorage.getItem(OUTBOX), null);
});

test('a stale save rejected by the guild (409, newer hunt stored) is not retried in a loop', async () => {
  calls.length = 0;
  script = [{ status: 409, json: { error: 'A newer hunt is already saved to this account.', revision: 9, savedAt: 9000, progress: { chars: [{ id: 'a', gold: 99 }] } } }];
  const results = [];
  schedulePush(session, { chars: [{ id: 'a', gold: 1 }], savedAt: 3000 }, (r) => results.push(r));
  await until(() => results.length >= 1);
  await wait(2600);
  assert.equal(calls.length, 1, 'no retry after a conflict');
  assert.equal(results[0].conflict, true);
  assert.deepEqual(results[0].progress, { chars: [{ id: 'a', gold: 99 }] }, 'the newer stored hunt is handed back for merging');
});

test('a network error (offline) keeps the save and sends it when the queue is flushed again', async () => {
  calls.length = 0;
  script = [{ throw: 'Failed to fetch' }];
  const results = [];
  schedulePush(session, { chars: [{ id: 'b', gold: 5 }], savedAt: 4000 }, (r) => results.push(r));
  await until(() => results.length >= 1);
  assert.equal(results[0].error, true);
  assert.ok(localStorage.getItem(OUTBOX), 'still on the device while offline');
  // Back online: the 'online' handler calls flushCloud(); the timer would retry too.
  await flushCloud();
  await until(() => results.length >= 2);
  assert.equal(results[1].error, undefined);
  assert.equal(calls.at(-1).progress.chars[0].id, 'b');
  assert.equal(localStorage.getItem(OUTBOX), null);
});

test('a 409 account_progress_regressed save is not resent until the hunt actually changes', async () => {
  resetRefusedSave(session);
  calls.length = 0;
  script = [{
    status: 409,
    json: {
      error: 'This hunt would lose progress already stored on the account.',
      code: ACCOUNT_PROGRESS_REGRESSED,
      protected: true,
      revision: 4,
      savedAt: 5000,
      progress: { roster: { chars: [{ id: 'a', hunt: { xp: { slayer: 40 } } }] } },
    },
  }];
  const hunt = {
    savedAt: 8000,
    roster: { chars: [{ id: 'a', hunt: { xp: { slayer: 10 }, kills: { slime: 1 }, hunter: { rank: 0 }, skills: {}, crafted: {}, portals: [] } }] },
  };
  const results = [];
  schedulePush(session, hunt, (r) => results.push(r));
  await until(() => results.length >= 1);
  await wait(400);
  assert.equal(calls.length, 1, 'the refused payload is not retried');
  assert.equal(results[0].protected, true);
  assert.equal(results[0].code, ACCOUNT_PROGRESS_REGRESSED);
  assert.equal(saveStillRefused(session, hunt), true);
  const samePrint = huntGuardPrint(hunt);
  const moved = JSON.parse(JSON.stringify(hunt));
  moved.savedAt = 9000;
  moved.roster.chars[0].hunt.hunter = { rank: 0, x: 80, z: 90 };
  assert.equal(huntGuardPrint(moved), samePrint, 'a pose tick is not a passable change');
  schedulePush(session, moved, (r) => results.push(r));
  await wait(200);
  assert.equal(calls.length, 1, '5s capture of the same hunt does not hit the guild again');
  assert.equal(results.at(-1).refused, true);
  const advanced = JSON.parse(JSON.stringify(hunt));
  advanced.roster.chars[0].hunt.xp.slayer = 12;
  schedulePush(session, advanced, (r) => results.push(r));
  await until(() => calls.length >= 2);
  assert.equal(calls.length, 2, 'a real XP gain is allowed through');
  resetRefusedSave(session);
});

test('signed-in hunts checkpoint every 30 seconds and flush as soon as the browser is back online', async () => {
  const { readFileSync } = await import('node:fs');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const cloud = readFileSync(new URL('../src/wallet/cloud.js', import.meta.url), 'utf8');
  assert.match(main, /const CLOUD_AUTOSAVE_MS = 30000;/);
  assert.match(main, /const CLOUD_PUSH_MIN_MS = 30000;/);
  assert.match(main, /const DEVICE_CHECK_MS = 60000;/);
  assert.match(main, /scheduleAccountSave\(\{ force = false, keepalive = false \} = \{\}\)/);
  assert.match(main, /this\.autosaveTimer = setInterval\(\(\) => \{\n\s*this\.autosaveCloud\(\);/);
  assert.match(cloud, /window\.addEventListener\('online', \(\) => \{ flushCloud\(\); \}\)/);
});

test('two successful saves 1s apart are both applied', async () => {
  calls.length = 0;
  script = [
    { status: 200, json: { revision: 2, savedAt: 1000, progress: { chars: [{ id: 'a', gold: 1 }] } } },
    { status: 200, json: { revision: 3, savedAt: 2000, progress: { chars: [{ id: 'a', gold: 2 }] } } },
  ];
  const results = [];
  schedulePush(session, { chars: [{ id: 'a', gold: 1 }], savedAt: 1000 }, (r) => results.push(r));
  await until(() => results.length >= 1);
  assert.equal(results[0].revision, 2);
  assert.equal(results[0].error, undefined);
  await wait(1000);
  schedulePush(session, { chars: [{ id: 'a', gold: 2 }], savedAt: 2000 }, (r) => results.push(r));
  await until(() => results.length >= 2);
  assert.equal(calls.length, 2);
  assert.equal(results[1].revision, 3);
  assert.equal(results[1].error, undefined);
  assert.equal(logoutCloudFinished(results[1]), true);
});

test('a final save right after an autosave is still applied', async () => {
  calls.length = 0;
  script = [
    { status: 200, json: { revision: 8, savedAt: 30000 } },
    { status: 200, json: { revision: 9, savedAt: 30050 } },
  ];
  const results = [];
  schedulePush(session, { chars: [{ id: 'a', gold: 20 }], savedAt: 30000 }, (r) => results.push(r));
  await until(() => results.length >= 1);
  schedulePush(session, { chars: [{ id: 'a', gold: 21 }], savedAt: 30050 }, (r) => results.push(r));
  await until(() => results.length >= 2);
  assert.equal(calls.length, 2, 'the keepalive/final save is sent even immediately after autosave');
  assert.equal(results[0].revision, 8);
  assert.equal(results[1].revision, 9);
  assert.equal(results.every((r) => !r.error && r.revision), true);
});

test('a plain 409 is never a refusal, even when this save is newer by timestamp', async () => {
  resetRefusedSave(session);
  calls.length = 0;
  script = [{ status: 409, json: { error: 'A newer hunt is already saved to this account.', revision: 3, savedAt: 1000, progress: { roster: { chars: [] } } } }];
  const results = [];
  const hunt = { savedAt: 50000, roster: { chars: [{ id: 'a', hunt: { xp: { slayer: 1 } } }] } };
  schedulePush(session, hunt, (r) => results.push(r));
  await until(() => results.length >= 1);
  assert.equal(results[0].conflict, true);
  assert.equal(results[0].protected, false, 'local savedAt >= remote savedAt does not make it a refusal');
  assert.notEqual(results[0].code, ACCOUNT_PROGRESS_REGRESSED);
  assert.equal(saveStillRefused(session, hunt), false, 'the hunt is not frozen as refused');
  assert.equal(readRefusedCopy(session), null);
  assert.equal(logoutCloudFinished(results[0]), false, 'logout merges and retries instead of leaving');
  assert.equal(localStorage.getItem(OUTBOX), null, 'the caller resends the merged hunt, not this one');
});

test('refusal is recognised only by the guard signals', () => {
  assert.equal(isAccountProgressRegressed({ conflict: true, savedAt: 1 }), false);
  assert.equal(isAccountProgressRegressed({ protected: true }), true);
  assert.equal(isAccountProgressRegressed({ code: ACCOUNT_PROGRESS_REGRESSED }), true);
  assert.equal(isAccountProgressRegressed({ error: 'This hunt would lose progress already stored on the account.' }), true);
  assert.equal(isAccountProgressRegressed({ error: 'A newer hunt is already saved to this account.' }), false);
});

test('a refused hunt is kept on the device with its data, and cleared once a save is accepted', async () => {
  resetRefusedSave(session);
  calls.length = 0;
  script = [{ status: 409, json: { error: 'This hunt would lose progress already stored on the account.', revision: 4, savedAt: 1, progress: null } }];
  const hunt = { savedAt: 60000, roster: { chars: [{ id: 'k', hunt: { xp: { slayer: 3 }, gold: 7 } }] } };
  const results = [];
  schedulePush(session, hunt, (r) => results.push(r));
  await until(() => results.length >= 1);
  assert.equal(results[0].protected, true, 'the exact guard message alone is a refusal');
  const kept = readRefusedCopy(session);
  assert.deepEqual(kept.data, hunt, 'the refused hunt itself is kept, not just its print');
  assert.equal(logoutCloudFinished(results[0]), true);
  const changed = JSON.parse(JSON.stringify(hunt));
  changed.roster.chars[0].hunt.gold = 8;
  script = [];
  schedulePush(session, changed, (r) => results.push(r));
  await until(() => results.length >= 2);
  assert.ok(results[1].revision && !results[1].error);
  assert.equal(readRefusedCopy(session), null, 'an accepted save replaces the kept copy');
});

test('the refused-save print follows gold, inventory and gear, but not position', () => {
  const base = {
    roster: {
      chars: [{
        id: 'g',
        hunt: {
          xp: { slayer: 10 }, kills: {}, hunter: { rank: 1, x: 1, z: 2 }, skills: {}, crafted: {}, portals: [],
          gold: 100, goods: { copper_ore: 3 }, stock: { potion: 2 }, materials: { hide: 1 },
          armor: { head: 'iron_helm' }, weapon: 'iron_sword', storage: { slots: [] }, upgrades: {}, enchants: {},
        },
      }],
    },
  };
  const print = huntGuardPrint(base);
  const edit = (fn) => { const d = JSON.parse(JSON.stringify(base)); fn(d.roster.chars[0].hunt); return huntGuardPrint(d); };
  assert.notEqual(edit((h) => { h.gold = 101; }), print, 'gold');
  assert.notEqual(edit((h) => { h.goods.copper_ore = 4; }), print, 'goods');
  assert.notEqual(edit((h) => { h.stock.potion = 1; }), print, 'stock');
  assert.notEqual(edit((h) => { h.materials.hide = 2; }), print, 'materials');
  assert.notEqual(edit((h) => { h.armor.head = 'steel_helm'; }), print, 'armor');
  assert.notEqual(edit((h) => { h.weapon = 'steel_sword'; }), print, 'weapon');
  assert.notEqual(edit((h) => { h.storage = { slots: ['x'] }; }), print, 'storage');
  assert.equal(edit((h) => { h.hunter.x = 50; h.hunter.z = 60; }), print, 'pose ticks do not count');
  assert.equal(edit((h) => { h.goods = { copper_ore: 3, empty: 0 }; }), print, 'an empty stack is not a change');
});


test('real save queue keeps newer status pending, merges a conflict and restores both hunters on a clean sign-in', async () => {
  const { Roster } = await import('../src/systems/roster.js');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const methods = ['onPushed', 'cloudStatusText', 'scheduleAccountSave', 'mergeStoredHunt'].map(name =>
    main.match(new RegExp('  ' + name + '\\([^\\n]*\\) \\{[\\s\\S]*?\\n  \\}'))[0]);
  const fn = Function('schedulePush', 'flushCloud', 'isAccountProgressRegressed', 'markSaveRefused',
    'SAVE_REFUSED_MSG', 'SAVE_REGRESSED_MSG', 'CLOUD_CONFLICT_RETRIES', 'CLOUD_PUSH_MIN_MS',
    'return ({' + methods.join(',') + '})')(schedulePush, flushCloud, isAccountProgressRegressed,
    markSaveRefused, SAVE_REFUSED_MSG, SAVE_REGRESSED_MSG, 2, 30000);
  const owner = 'acct:' + session.userId;
  const roster = new Roster(owner, 'QA');
  const hunter = roster.create({ name: 'Queue Tester', look: {}, classId: 'mage' });
  const snapshot = (gold, stamp) => {
    const data = roster.data;
    data.savedAt = stamp;
    data.roster.chars[0].hunt.gold = gold;
    data.roster.chars[0].hunt.savedAt = stamp;
    return data;
  };
  const now = Date.now();
  roster.loadRaw(snapshot(10, now));
  const remote = new Roster('fixture-remote', 'QA');
  const other = remote.create({ name: 'Remote Tester', look: {}, classId: 'ranger' });
  const stored = remote.data;
  let releaseFirst, releaseConflict, releaseRetry;
  const firstGate = new Promise(r => { releaseFirst = r; });
  const conflictGate = new Promise(r => { releaseConflict = r; });
  const retryGate = new Promise(r => { releaseRetry = r; });
  calls.length = 0;
  script = [
    { wait: firstGate, status: 200, json: { revision: 1, savedAt: now } },
    { wait: conflictGate, status: 409, json: { error: 'A newer hunt is already saved to this account.', revision: 2, progress: stored } },
    { wait: retryGate, status: 200, json: { revision: 3, savedAt: now + 10 } },
  ];
  const game = { ...fn, wallet: session, roster, cloudState: 'on', cloudReachable: true,
    paintCloudStatus() {}, noteCloudFailure() {} };
  try {
    game.scheduleAccountSave({ force: true });
    await until(() => calls.length === 1);
    roster.loadRaw(snapshot(20, now + 5));
    game.scheduleAccountSave({ force: true });
    releaseFirst();
    await until(() => calls.length === 2);
    assert.match(game.cloudStatusText(), /^Account save pending/);
    assert.equal(calls[1].progress.roster.chars[0].hunt.gold, 20);
    assert.ok(localStorage.getItem(OUTBOX));
    releaseConflict();
    await until(() => calls.length === 3);
    const merged = calls[2].progress;
    assert.equal(merged.roster.chars.find(c => c.id === hunter.id).hunt.gold, 20);
    assert.ok(merged.roster.chars.some(c => c.id === other.id));
    assert.match(game.cloudStatusText(), /^Account save pending/);
    releaseRetry();
    await until(() => game.cloudRevision === 3);
    assert.match(game.cloudStatusText(), /^Saved to your account/);
    assert.equal(localStorage.getItem(OUTBOX), null);
    // A fresh device loads the exact acknowledged payload through the real account-load path.
    store.clear();
    script = [{ status: 200, json: { revision: 3, savedAt: now + 10, progress: merged } }];
    const fresh = new Roster(owner, 'QA');
    assert.equal((await syncHunt(session, fresh)).state, 'on');
    assert.equal(fresh.revision, 3);
    assert.equal(fresh.hunt(hunter.id).gold, 20);
    assert.ok(fresh.hunt(other.id));
    assert.equal(calls.at(-1).op, 'account-load');
  } finally {
    releaseFirst(); releaseConflict(); releaseRetry();
    await flushCloud();
  }
});
