import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { summarizeSubscriptions, formatKlv } from '../supabase/functions/_shared/subscriptions.js';
import { ROCK_SPOTS } from '../src/world/gatherSite.js';
import { createNodes } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const now = Date.parse('2026-12-15T12:00:00Z');
const day = 86_400_000;
const KLV = 1_000_000;

test('active and inactive Gate Passes, paid and free', () => {
  const memberships = [
    { user_id: 'a', expires_at: new Date(now + 20 * day).toISOString() },
    { user_id: 'b', expires_at: new Date(now + 3 * day).toISOString() },
    { user_id: 'c', expires_at: new Date(now + 5 * day).toISOString() }, // free pass only
    { user_id: 'd', expires_at: new Date(now - day).toISOString() },
    { user_id: 'e', expires_at: new Date(now - 90 * day).toISOString() },
  ];
  const payments = [
    { user_id: 'a', amount_atomic: 100 * KLV, created_at: '2026-12-02T00:00:00Z' },
    { user_id: 'b', amount_atomic: 250 * KLV + 500_000, created_at: '2026-11-20T00:00:00Z' },
    { user_id: 'd', amount_atomic: 50 * KLV, created_at: '2026-10-05T00:00:00Z' },
  ];
  const s = summarizeSubscriptions({ memberships, payments, now });
  assert.equal(s.active, 3);
  assert.equal(s.activePaid, 2);
  assert.equal(s.activeFree, 1);
  assert.equal(s.inactive, 2);
  assert.equal(s.expiring7d, 2);
  assert.equal(s.total, 5);
  assert.equal(s.payments, 3);
  assert.equal(s.payingAccounts, 3);
  assert.equal(s.totalKlv, '400.50');
  assert.equal(s.monthKlv, '100.00', 'December only');
  assert.equal(s.month, '2026-12');
  assert.deepEqual(s.months.map((m) => m.key), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.equal(s.months.find((m) => m.key === '2026-11').klv, '250.50');
  assert.equal(s.months.find((m) => m.key === '2026-10').klv, '50.00');
});

test('empty records, huge totals and bad rows do not break the tracker', () => {
  const empty = summarizeSubscriptions({ now });
  assert.equal(empty.active, 0);
  assert.equal(empty.totalKlv, '0.00');
  const big = summarizeSubscriptions({
    memberships: [{ user_id: 'x', expires_at: 'not a date' }],
    payments: [
      { user_id: 'x', amount_atomic: 9_000_000_000_000_000, created_at: '2026-12-01T00:00:00Z' },
      { user_id: 'x', amount_atomic: -5, created_at: '2026-12-01T00:00:00Z' },
      { user_id: 'x', amount_atomic: 'junk', created_at: 'also junk' },
    ],
    now,
  });
  assert.equal(big.inactive, 1, 'an unreadable expiry is not active');
  assert.equal(big.totalKlv, '9,000,000,000.00', 'exact, not rounded');
  assert.equal(formatKlv(0), '0.00');
  assert.equal(formatKlv(1_234_567_890), '1,234.5678');
});

test('the admin function serves the tracker to the guild master only, and the ledger shows it', () => {
  const fn = src('../supabase/functions/admin/index.ts');
  assert.match(fn, /if \(body\.op === "subscriptions"\) \{\s*const user = await seatStaff\(admin, body\);[\s\S]*?user\.role !== "master"[\s\S]*?return subscriptions\(admin\);/);
  assert.match(fn, /allRows\(admin, "memberships", "user_id, expires_at, paid_expires_at", "user_id"\)/);
  assert.match(fn, /allRows\(admin, "membership_payments", "tx_hash, user_id, chain, product, amount_atomic::text, quote_id, created_at", "tx_hash"\)/);
  const view = src('../src/admin/view.js');
  for (const label of ['Active subscriptions', 'Inactive subscriptions', 'Total sales', 'Sales this month', 'Paid in ${esc(c.symbol)}', 'Purchase log', 'Subscribers']) assert.ok(view.includes(label), label);
  assert.match(view, /if \(ui\.tab === 'subscriptions'\) return subscriptionsHtml\(ui\);/);
  assert.match(view, /\$\{subscriptionCards\(ui\.subscriptions\)\}/, 'on the dashboard too');
  assert.match(src('../src/admin/main.js'), /readSnapshot\(session, \{ loadLedger, loadPassCodes, loadSubscriptions \}\)/);
  assert.match(src('../admin.html'), /data-tab="subscriptions"/);
});

test('the real KLV logo from KleverScan is shown in the ledger and the Gate Pass window', () => {
  const png = readFileSync(new URL('../public/brand/klv-logo.png', import.meta.url));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), 280);
  assert.equal(png.readUInt32BE(20), 280);
  const gate = src('../src/wallet/membership.js');
  assert.match(gate, /klvLogoImg\(22, 'mg-gatepass-klv'\)/);
  assert.match(gate, /klvLogoImg\(30, 'mg-gatepass-klv lg'\)/);
  assert.match(src('../src/admin/view.js'), /const KLV_LOGO = klvLogoSrc\(\);/);
});

test('Oakhollow mine has a second iron seam on both the client and the server', () => {
  assert.equal(ROCK_SPOTS.filter((r) => r.type === 'iron').length, 2);
  const iron = createNodes().filter((n) => n.kind === 'mine' && n.type === 'iron' && n.zone === 'Oakhollow');
  assert.equal(iron.length, 2);
  assert.deepEqual(iron.map((n) => n.id), ['ore_iron_5', 'ore_iron_6']);
  ROCK_SPOTS.forEach((spot, i) => {
    const node = createNodes().find((n) => n.id === `ore_${spot.type}_${i}`);
    assert.ok(node, `server node for client seam ${i}`);
    assert.ok(Math.abs(node.x - (98 + spot.dx)) < 0.01 && Math.abs(node.z - (66 + spot.dz)) < 0.01, 'same place');
  });
  for (const a of ROCK_SPOTS) for (const b of ROCK_SPOTS) if (a !== b) assert.ok(Math.hypot(a.dx - b.dx, a.dz - b.dz) >= 1.6, 'seams do not overlap (each blocks a 0.78 circle)');
});

test('a hunter whose screen is ahead of the saved account gets a sync and a retry, not a dead end', () => {
  assert.match(src('../server/world.js'), /\(your saved level is \$\{level\}\)/);
  const g = src('../src/systems/gather.js');
  assert.match(g, /\^Requires \.\* \\\(your saved level is \\d\+\\\)/);
  assert.match(g, /g\.scheduleAccountSave\?\.\(\{ force: true \}\)/);
  assert.match(g, /localLevelMeets\(n, catchId\)/);
});

test('every purchase in KLV, CRO or SOL is logged with its dollar price, buyer and transaction, and totals add up', async () => {
  const { purchaseLog } = await import('../supabase/functions/_shared/subscriptions.js');
  const quotes = new Map([
    ['q1', { usd_amount: 5, duration_days: 30 }],
    ['q2', { usd_amount: 3, duration_days: 0 }],
    ['q3', { usd_amount: 48, duration_days: 365 }],
  ]);
  const people = new Map([['a', { email: 'ann@example.com', name: 'Ann' }], ['b', { email: 'bea@example.com', name: 'Bea' }]]);
  const payments = [
    { tx_hash: 'klvtx1', user_id: 'a', chain: 'klv', product: 'gatepass', amount_atomic: '1411290000', quote_id: 'q1', created_at: '2026-11-25T00:00:00Z' },
    { tx_hash: '0xabc', user_id: 'b', chain: 'cro', product: 'slot', amount_atomic: '31280000000000000000', quote_id: 'q2', created_at: '2026-12-05T11:55:53Z' },
    { tx_hash: 'solsig', user_id: 'b', chain: 'sol', product: 'gatepass', amount_atomic: '350000000', quote_id: 'q3', created_at: '2026-12-06T10:00:00Z' },
  ];
  const memberships = [
    { user_id: 'a', expires_at: new Date(now - day).toISOString() },
    { user_id: 'b', expires_at: new Date(now + 300 * day).toISOString() },
    { user_id: 'c', expires_at: new Date(now + 4 * day).toISOString() },
  ];
  const s = summarizeSubscriptions({ memberships, payments, quotes, people, now });
  assert.equal(s.usdTotal, 56);
  assert.equal(s.usdMonth, 51, 'December: the CRO slot and the SOL year');
  assert.equal(s.usdSlots, 3);
  assert.equal(s.usdGatePass, 53);
  assert.equal(s.buysMonth, 2);
  assert.deepEqual(Object.fromEntries(Object.entries(s.chains).map(([id, c]) => [id, [c.symbol, c.payments, c.usd]])), { klv: ['KLV', 1, 5], cro: ['CRO', 1, 3], sol: ['SOL', 1, 48], dash: ['DASH', 0, 0] });
  assert.equal(s.chains.cro.total, '31.28');
  assert.equal(s.chains.sol.total, '0.35');
  const [first, second, third] = s.purchases;
  assert.deepEqual([first.label, first.symbol, first.usd, first.hunter, first.email], ['Gate Pass · 12 months', 'SOL', 48, 'Bea', 'bea@example.com']);
  assert.equal(first.url, 'https://solscan.io/tx/solsig');
  assert.deepEqual([second.label, second.symbol, second.amount, second.usd], ['Character slot', 'CRO', '31.28', 3]);
  assert.equal(second.url, 'https://explorer.cronos.org/tx/0xabc');
  assert.deepEqual([third.label, third.symbol], ['Gate Pass · 1 month', 'KLV']);
  assert.equal(s.usdMonths.find((m) => m.key === '2026-12').usd, 51);
  assert.deepEqual(s.usdMonths.find((m) => m.key === '2026-12').chains, { CRO: 1, SOL: 1 });
  const subs = Object.fromEntries(s.subscribers.map((r) => [r.userId, r]));
  assert.deepEqual([subs.b.status, subs.b.kind, subs.b.usd, subs.b.slotBuys, subs.b.gatepassBuys], ['active', 'paid', 51, 1, 1]);
  assert.deepEqual([subs.a.status, subs.a.kind, subs.a.usd], ['ended', 'paid', 5]);
  assert.deepEqual([subs.c.status, subs.c.kind, subs.c.usd], ['active', 'free', 0]);
  assert.equal(s.subscribers[0].userId, 'c', 'the active pass ending soonest is listed first');
  assert.equal(purchaseLog([{ chain: 'cro', amount_atomic: '0' }]).length, 0, 'empty payments are skipped');

  const { subscriptionsHtml } = await import('../src/admin/view.js');
  const html = subscriptionsHtml({ subscriptions: { ...s, referralPayouts: [] } });
  for (const text of ['Paid in KLV', 'Paid in CRO', 'Paid in SOL', 'cro-logo.png', 'sol-logo.png', 'Purchase log', 'Character slot', 'Gate Pass · 12 months', 'bea@example.com', 'https://explorer.cronos.org/tx/0xabc', 'Subscribers', '$56.00', 'Free pass']) {
    assert.ok(html.includes(text), text);
  }
});
