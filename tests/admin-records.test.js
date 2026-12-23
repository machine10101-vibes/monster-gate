import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLedger, present } from '../supabase/functions/_shared/ledger.js';
import { recordPage, stageHtml, drawerHtml, leadIndex, toolsNote } from '../src/admin/view.js';

const now = Date.UTC(2026, 11, 23);
const day = 86400000;
function account(i, extra = {}) {
  return { user_id: '11111111-1111-4111-8111-' + String(i).padStart(12, '0'),
    email: `player${i}@example.test`, updated_at: now - i, ...extra };
}

test('each record is reachable once at each page size, including results after 200', () => {
  const ledger = buildLedger({ accounts: Array.from({ length: 205 }, (_, i) => account(i)) }, now);
  for (const tab of ['accounts', 'hunters']) {
    const model = present(ledger, { tab });
    for (const limit of [25, 50, 100, 200]) {
      const ids = [];
      for (let page = 0; page < Math.ceil(205 / limit); page++) {
        ids.push(...recordPage(model, { tab, limit, page }).rows.map(p => p.id));
      }
      assert.deepEqual(ids, model.players.map(p => p.id));
    }
    const end = stageHtml(model, { tab, limit: 200, page: 99 });
    assert.match(end, /201–205 of 205/);
    assert.match(end, /player204@example.test/);
    assert.match(end, /data-page-go="2" disabled/);
    const reduced = stageHtml(present(ledger, { tab, query: 'player0@' }), { tab, page: 4 });
    assert.match(reduced, /1 (account|hunter)<\/em>/);
    assert.doesNotMatch(reduced, /data-limit-pick/);
    assert.doesNotMatch(reduced, /data-page-go/);
  }
});

test('the bestiary uses a common scale on subsequent pages and clamps after a search', () => {
  const creatures = Array.from({ length: 30 }, (_, i) => ({ id: 'c' + i, name: 'Mob' + i, kills: 100 - i, hunters: 1 }));
  const model = { view: { creatures } };
  const ui = { tab: 'bestiary', page: 1, limit: 25 };
  assert.match(stageHtml(model, ui), /26–30 of 30 creatures/);
  assert.match(stageHtml(model, ui), /data-creature="c25" style="--p:75%/);
  assert.equal(recordPage(model, { ...ui, beastQuery: 'Mob29' }).page, 0);
});

test('account access uses the snapshot clock and treats missing information separately', () => {
  const ledger = buildLedger({ accounts: [
    account(1, { membership_expires_at: now, paid_expires_at: now + day, klever_address: null }),
    account(2, { membership_expires_at: now + 7 * day, paid_expires_at: now, klever_address: 'linked' }),
    account(3, { membership_expires_at: now + 7 * day + 1, paid_expires_at: now + day }),
    account(4), account(5, { membership_expires_at: now + 10 * day }),
  ], wallets: [{ address: 'wallet' }] }, now);
  const tab = 'accounts';
  for (const [access, ids] of Object.entries({ active: [2, 3, 5], paid: [3], free: [2], soon: [2], linked: [2], unlinked: [1], inactive: [1] })) {
    const model = present(ledger, { tab, access });
    assert.deepEqual(model.players.map(p => p.userId), ids.map(i => account(i).user_id));
    assert.match(toolsNote(model, { tab }), new RegExp(`${ids.length} of 5 email accounts`));
  }
  const model = present(ledger, { tab, selected: 'acct:' + account(4).user_id });
  assert.match(drawerHtml(model, { tab, hold: true }), /Updates paused/);
  assert.match(drawerHtml(model, { tab }), /Wallet<\/dt><dd>Unavailable/);
  assert.doesNotMatch(stageHtml(model, { tab }), /data-airdrop/);
  assert.match(stageHtml(model, { tab, canPromote: true }), /data-airdrop/);
  assert.equal(present(ledger, { tab: 'hunters', access: 'paid' }).players.length, 6);
});

test('matching hunter drives selection and sort while amounts include the complete roster', () => {
  const row = account(1, { facts: { roster: { chars: [
    { id: 'first', name: 'Ash', hunt: { gold: 20, kills: { slime: 5 }, skills: { classId: 'mage' } } },
    { id: 'second', name: 'Zephyr', hunt: { gold: 10, skills: { classId: 'warrior' } } },
  ] } } });
  const ledger = buildLedger({ accounts: [row, account(2, { facts: { roster: { chars: [
    { id: 'third', name: 'Bee', hunt: { skills: { classId: 'warrior' } } },
  ] } } })] }, now);
  const ui = { tab: 'hunters', query: 'ZEPH', selected: 'acct:' + row.user_id };
  const model = present(ledger, ui);
  assert.equal(leadIndex(model.selected), 1);
  assert.equal(model.selected.gold, 30);
  assert.equal(model.selected.kills, 5);
  assert.match(stageHtml(model, ui), /Zephyr/);
  assert.match(drawerHtml(model, { ...ui, char: 1, refreshError: 'Refresh failed' }), /<b>Zephyr<\/b>[\s\S]*Refresh failed/);
  assert.equal(present(ledger, { ...ui, classId: 'mage' }).players.length, 0);
  const sorted = present(ledger, { tab: 'hunters', classId: 'warrior', sort: 'name', dir: 'asc' });
  assert.deepEqual(sorted.players.map(p => p.name), ['Bee', 'Zephyr']);
  assert.equal(ledger.players[0].name, 'Ash');
});
