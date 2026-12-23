import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MONSTERS } from '../src/data/catalog.js';
import { buildLedger, creatureName, present, setLedgerSkills, ledgerLevels, SKILL_DEFS } from '../supabase/functions/_shared/ledger.js';
import { BUILT_IN_XP, SKILL_IDS } from '../supabase/functions/_shared/statBounds.js';
import { summarizeSubscriptions } from '../supabase/functions/_shared/subscriptions.js';
import { readPages } from '../supabase/functions/_shared/adminRows.js';
import { timedAdmin } from '../supabase/functions/_shared/dbTimeout.js';
import { readSnapshot, refreshQueue } from '../src/admin/snapshot.js';
import { stageHtml, drawerHtml } from '../src/admin/view.js';

const now = Date.UTC(2026, 11, 23);
const id = '11111111-1111-4111-8111-111111111111';
const date = offset => new Date(now + offset).toISOString();
function account(hunt) {
  return { user_id: id, updated_at: date(-1000), klever_address: 'linked123',
    facts: { roster: { chars: [{ id: 'c', name: 'Ash', hunt }] } } };
}

test('combat levels, trade levels, creature totals and path size agree across the ledger', () => {
  const kills = Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['mob' + i, 2]));
  const hunt = { xp: { attack: BUILT_IN_XP[5], mining: BUILT_IN_XP[98], spirit: BUILT_IN_XP[50] },
    kills, skills: { classId: 'warrior', learned: { fortify: true } } };
  const ledger = buildLedger({ accounts: [account(hunt)] }, now);
  const view = present(ledger, { selected: 'acct:' + id, query: 'linked123' });
  assert.equal(view.players[0].level, 2);
  assert.deepEqual(SKILL_DEFS.map(([skill]) => skill), SKILL_IDS);
  assert.equal(view.view.kills, 80);
  assert.equal(view.view.creatures.length, 40);
  assert.match(drawerHtml(view, {}), /Tank 1\/9/);
  assert.match(drawerHtml(view, {}), /Unrecorded/);
  const empty = present(ledger, { query: 'missing', selected: 'acct:' + id });
  assert.equal(empty.selected, null);
  assert.doesNotMatch(stageHtml(empty, { tab: 'ledger' }), /<b>80<\/b>/);
  assert.match(stageHtml(view, { tab: 'bestiary', beastQuery: 'mob39' }), /Mob39/);
});

test('editor and overview share custom XP curves through background refresh', () => {
  setLedgerSkills({ attack: { xp: { 2: 10 } } });
  const editor = ledgerLevels();
  const ledger = buildLedger({ accounts: [account({ xp: { attack: 10 } })] }, now);
  setLedgerSkills({});
  assert.equal(editor.xpForLevel(2, 'attack'), 10);
  assert.equal(editor.levelForXp(10, 'attack'), 2);
  assert.equal(ledger.players[0].roster[0].skills.find(s => s.id === 'attack').level, 2);
});

test('active trial after a paid term is free, missing prices stay unknown', () => {
  const sub = summarizeSubscriptions({ now, memberships: [{ user_id: id, expires_at: date(60000), paid_expires_at: date(-1) }],
    payments: [{ user_id: id, amount_atomic: '10', created_at: date(-60000) },
      { user_id: id, product: 'slot', amount_atomic: '5', created_at: date(-1) }] });
  assert.equal(sub.activePaid, 0);
  assert.equal(sub.activeFree, 1);
  assert.equal(sub.subscribers[0].kind, 'free');
  assert.equal(sub.unpriced, 2);
  assert.equal(sub.purchases[0].usd, null);
});

test('partial feeds are explicit and access loss never publishes a mixed snapshot', async () => {
  const loadLedger = async () => ({ role: 'master', players: [] });
  const down = async () => { throw new Error('offline'); };
  const sales = { subscribers: [], referralPayouts: [] };
  const a = await readSnapshot({}, { loadLedger, loadPassCodes: down, loadSubscriptions: async () => sales });
  assert.equal(a.subscriptions, sales);
  assert.ok(a.passCodesError);
  const b = await readSnapshot({}, { loadLedger, loadPassCodes: async () => [], loadSubscriptions: down });
  assert.equal(b.subscriptions, null);
  assert.ok(b.subscriptionsError);
  const denied = async () => { throw Object.assign(new Error('taken'), { code: 'taken' }); };
  await assert.rejects(readSnapshot({}, { loadLedger, loadPassCodes: denied, loadSubscriptions: down }), /taken/);
  const mod = await readSnapshot({}, { loadLedger: async () => ({ role: 'moderator' }) });
  assert.equal(mod.canPromote, false);
  assert.equal(mod.subscriptions, null);
});

test('late results after edits or signout are discarded and repeat refresh requests coalesce', async () => {
  let done;
  const applied = [];
  const q = refreshQueue(() => new Promise(resolve => { done = resolve; }), x => applied.push(x), assert.fail, () => {});
  const running = q.refresh();
  q.invalidate();
  q.refresh();
  q.refresh();
  done('obsolete');
  await Promise.resolve();
  done('new');
  await running;
  assert.deepEqual(applied, ['new']);
  const last = q.refresh();
  q.invalidate();
  done('signed out');
  await last;
  assert.deepEqual(applied, ['new']);
});

test('ordered reads continue through short pages and reject duplicates or changed counts', async () => {
  const rows = Array.from({ length: 1101 }, (_, i) => ({ id: i }));
  const api = timedAdmin({ rpc: () => ({ order: () => ({
    range: start => Promise.resolve({ data: rows.slice(start, start + 400), count: rows.length }),
  }) }) });
  const page = () => api.rpcQuery('facts');
  assert.deepEqual((await readPages(page, 'id')).rows, rows);
  rows[700].id = 1;
  assert.deepEqual(await readPages(page, 'id'), { rows: [], failed: true });
  const shifted = () => ({ order: () => ({ range: start => ({ data: [{ id: start }], count: start ? 2 : 3 }) }) });
  assert.equal((await readPages(shifted, 'id')).failed, true);
});

test('all creature names follow the catalog and combined filters require a single matching character', () => {
  for (const monster of MONSTERS) assert.equal(creatureName(monster.id), monster.name);
  const row = account({ skills: { classId: 'mage' } });
  row.facts.roster.chars.push({ id: 'd', name: 'Kite', hunt: { skills: { classId: 'rogue' }, kills: { slime: 1 } } });
  const ledger = buildLedger({ accounts: [row] }, now);
  assert.equal(present(ledger, { classId: 'mage', creature: 'slime' }).players.length, 0);
  assert.equal(present(ledger, { classId: 'rogue', creature: 'slime' }).players.length, 1);
});
