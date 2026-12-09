import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
  clear: () => store.clear(),
};

const { Roster, FREE_SLOTS, MAX_SLOTS, MAX_CHARACTERS } = await import('../src/systems/roster.js');
const { summarizeSubscriptions } = await import('../supabase/functions/_shared/subscriptions.js');

const fakeChars = (r, n) => {
  for (let i = 0; i < n; i++) r.chars.push({ id: `c${i}`, name: `Hunter ${'abcdefgh'[i]}`, look: {}, createdAt: 1, playedAt: 0 });
};

test('slots: 1 free, 5 at most', () => {
  assert.equal(FREE_SLOTS, 1);
  assert.equal(MAX_SLOTS, 5);
});

test('a roster is full once it reaches its slot limit', () => {
  store.clear();
  const r = new Roster('acct:slot-test', 'a@b.c');
  assert.equal(r.limit, MAX_CHARACTERS, 'no limit known yet: developer local hunt keeps the old cap');
  r.slotLimit = 1;
  assert.equal(r.full, false);
  fakeChars(r, 1);
  assert.equal(r.full, true);
  r.slotLimit = 2;
  assert.equal(r.full, false);
  fakeChars(r, 1);
  assert.equal(r.full, true);
  r.slotLimit = 99;
  assert.equal(r.limit, MAX_CHARACTERS);
});

test('a full roster refuses a new character and cannot restore', () => {
  store.clear();
  const r = new Roster('acct:slot-test-2', 'a@b.c');
  r.slotLimit = 1;
  r.create({ name: 'Rowan', look: {}, classId: 'warrior' });
  assert.throws(() => r.create({ name: 'Brynn', look: {}, classId: 'mage' }), /Every character slot/);
  r.deleted.push({ id: 'old', name: 'Old', look: {}, createdAt: 1, playedAt: 0, deletedAt: Date.now(), hunt: {} });
  assert.equal(r.canRestore(), false);
});

test('slot sales are counted apart from Gate Pass members', () => {
  const now = Date.parse('2026-12-05T10:00:00Z');
  const sub = summarizeSubscriptions({
    now,
    memberships: [{ user_id: 'u1', expires_at: '2027-01-01T00:00:00Z' }],
    payments: [
      { user_id: 'u1', chain: 'sol', product: 'gatepass', amount_atomic: '33340000', created_at: '2026-12-05T09:00:00Z' },
      { user_id: 'u2', chain: 'sol', product: 'slot', amount_atomic: '20000000', created_at: '2026-12-05T09:30:00Z' },
      { user_id: 'u2', chain: 'cro', product: 'slot', amount_atomic: '1000000000000000000', created_at: '2026-11-01T09:30:00Z' },
    ],
  });
  assert.deepEqual(sub.slots, { sales: 2, month: 1, accounts: 1 });
  assert.equal(sub.payingAccounts, 1, 'buying a slot does not make an account a paid member');
  assert.equal(sub.chains.sol.payments, 2, 'token totals count every sale');
});

test('the membership function quotes and settles character slots', () => {
  const fn = readFileSync(new URL('../supabase/functions/membership/index.ts', import.meta.url), 'utf8');
  assert.match(fn, /const SLOT_PLAN=\{days:0,usd:5\}/);
  assert.match(fn, /character_slots_for/);
  assert.match(fn, /if\(b\.op==="slots"\)/);
  // KLV transfers are matched to quotes of the same product only, so a slot payment never settles a Gate Pass.
  assert.match(fn, /\.eq\("product",q\.product\|\|"gatepass"\)/);
  assert.match(fn, /insert\(\{user_id:id,chain,product,payer_address/);
  assert.match(fn, /insert\(\{user_id:id,chain:"klv",product,klever_address/);
});

test('a character slot costs $5 everywhere it is shown, and the database accepts 5.00 slot quotes', () => {
  const price = readFileSync(new URL('../supabase/migrations/20261209140000_slot_price_5.sql', import.meta.url), 'utf8');
  assert.match(price, /product = 'slot' and duration_days = 0 and usd_amount in \(3\.00, 5\.00\)/);
  assert.match(price, /duration_days = 30 and usd_amount = 5\.00/, 'Gate Pass prices are unchanged');
  for (const file of ['../src/ui/charselect.js', '../src/wallet/membership.js', '../src/content/characterCreate.js', '../src/admin/view.js']) {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /\$3\b/, `${file} still shows $3`);
    assert.match(text, /\$5/, `${file} shows $5`);
  }
  assert.match(readFileSync(new URL('../src/wallet/membership.js', import.meta.url), 'utf8'), /\{ id: 'slot', days: 0, total: 5, title: '1 character slot', rate: '\$5\.00' \}/);
});

test('the migration prices a slot at $3 and keeps existing characters', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261205230000_character_slots.sql', import.meta.url), 'utf8');
  assert.match(sql, /product = 'slot' and duration_days = 0 and usd_amount = 3\.00/);
  assert.match(sql, /jsonb_array_length\(a\.progress->'roster'->'chars'\)/);
  assert.match(sql, /purchased integer not null default 0 check \(purchased between 0 and 4\)/);
  assert.match(sql, /referral_rewards/);
});
