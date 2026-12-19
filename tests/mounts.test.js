import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { HUNTER_LEVEL_MAX, MOUNTS, MOUNT_ORDER, RIDING_LEVEL, isMountKind, mountBlock, mountProduct, normalizeMounts, productMount, rideLevelBlock } from '../src/data/mounts.js';
import { productLabel, purchaseLog, summarizeSubscriptions } from '../supabase/functions/_shared/subscriptions.js';
import { Progress } from '../src/systems/progress.js';
import { captureAct, cleanAct, applyAct } from '../src/net/hunterAct.js';
import { applyMove } from '../server/limits.js';
import { SPEED_MAX, TELEPORT_MAX } from '../server/protocol.js';
import { blankState, sanitizeState } from '../server/persistence/schema.js';
import { BIND_ACTIONS, defaultBindings } from '../src/engine/keybinds.js';
import { gaitWeights, hoofFalls } from '../src/world/horseModels.js';
import { GILANTRE_SPOTS, RIDING_SITE, ridingEdge } from '../src/world/gilantre.js';
import { PADDOCK, ridingColliders, ridingFromWorld, ridingInside } from '../src/world/ridingStable.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the stable sells a horse at level 50 and the alpha at the top level, twice as fast', () => {
  assert.deepEqual(MOUNT_ORDER.slice(0, 2), ['horse', 'alpha'], 'the bay and the alpha come first (the token warhorses follow: token-mounts.test.js)');
  assert.equal(RIDING_LEVEL, 50);
  assert.equal(MOUNTS.horse.level, 50);
  assert.equal(HUNTER_LEVEL_MAX, 99, 'level 100 cannot be reached, so the alpha asks for the top level there is');
  assert.equal(MOUNTS.alpha.level, HUNTER_LEVEL_MAX);
  assert.equal(MOUNTS.alpha.speed, MOUNTS.horse.speed * 2, 'the alpha runs at twice the horse\'s pace');
  assert.ok(MOUNTS.horse.speed > 4.7, 'a horse is faster than a hunter on foot');
  for (const id of MOUNT_ORDER) {
    assert.ok(MOUNTS[id].speed < SPEED_MAX, `${id} stays under World 1's movement limit`);
    assert.ok((MOUNTS[id].drop || MOUNTS[id].gold > 0 || (MOUNTS[id].gold === null && MOUNTS[id].supply > 0)) && MOUNTS[id].name && MOUNTS[id].blurb, `${id}: a drop, a gold price, or a limited run sold for a token`);
  }
  assert.ok(MOUNTS.alpha.gold > MOUNTS.horse.gold);
  assert.ok(isMountKind('horse') && isMountKind('alpha'));
  assert.ok(!isMountKind('toString') && !isMountKind('') && !isMountKind(null) && !isMountKind('unicorn'));
});

test('saved mounts are normalized: known kinds only, in stable order, a ridden one that is owned', () => {
  assert.deepEqual(normalizeMounts(null), { owned: [], active: null });
  assert.deepEqual(normalizeMounts([]), { owned: [], active: null });
  assert.deepEqual(normalizeMounts({ owned: 'horse' }), { owned: [], active: null });
  assert.deepEqual(normalizeMounts({ owned: ['alpha', 'unicorn', 'horse', 'horse'], active: 'horse' }), { owned: ['horse', 'alpha'], active: 'horse' });
  assert.deepEqual(normalizeMounts({ owned: ['horse'], active: 'alpha' }), { owned: ['horse'], active: 'horse' }, 'cannot ride a horse not owned');
  assert.deepEqual(normalizeMounts({ owned: ['horse', 'alpha'] }), { owned: ['horse', 'alpha'], active: 'alpha' });
});

test('mountBlock says why the stable will not sell yet', () => {
  assert.equal(mountBlock('unicorn', { level: 99, gold: 1e9 }), 'No such mount.');
  assert.equal(mountBlock('horse', { level: 49, gold: 1e9 }), 'Requires level 50.');
  assert.equal(mountBlock('horse', { level: 50, gold: 49999 }), 'Costs 50,000 gold.');
  assert.equal(mountBlock('horse', { level: 50, gold: 50000 }), null);
  assert.equal(mountBlock('horse', { level: 99, gold: 1e9, owned: ['horse'] }), 'Already yours.');
  assert.equal(mountBlock('alpha', { level: 98, gold: 1e9 }), 'Requires level 99.');
  assert.equal(mountBlock('alpha', { level: 99, gold: 199999 }), 'Costs 200,000 gold.');
  assert.equal(mountBlock('alpha', { level: 99, gold: 200000 }), null);
});

test('the prices: 50,000 gold or $5 for the horse, 200,000 gold or $15 for the alpha', () => {
  assert.equal(MOUNTS.horse.gold, 50000);
  assert.equal(MOUNTS.alpha.gold, 200000);
  assert.equal(MOUNTS.horse.usd, 5);
  assert.equal(MOUNTS.alpha.usd, 15);
});

test('a crypto sale ignores the purse but not the level or what the hunter owns', () => {
  assert.equal(mountBlock('horse', { level: 50, gold: 0, crypto: true }), null);
  assert.equal(mountBlock('alpha', { level: 99, gold: 0, crypto: true }), null);
  assert.equal(mountBlock('horse', { level: 49, gold: 0, crypto: true }), 'Requires level 50.');
  assert.equal(mountBlock('alpha', { level: 98, gold: 1e9, crypto: true }), 'Requires level 99.');
  assert.equal(mountBlock('horse', { level: 60, gold: 0, owned: ['horse'], crypto: true }), 'Already yours.');
  assert.equal(mountBlock('unicorn', { level: 99, crypto: true }), 'No such mount.');
});

test('the payment products are mount_horse and mount_alpha, and nothing else is read as a mount', () => {
  assert.equal(mountProduct('horse'), 'mount_horse');
  assert.equal(mountProduct('alpha'), 'mount_alpha');
  assert.equal(productMount('mount_horse'), 'horse');
  assert.equal(productMount('mount_alpha'), 'alpha');
  for (const bad of ['slot', 'gatepass', 'mount_', 'mount_unicorn', 'mount___proto__', 'mount_constructor', 'horse', '', null, undefined, 7]) {
    assert.equal(productMount(bad), null, `${String(bad)} is not a mount product`);
  }
});

test('a hunter below a mount\'s level cannot ride it, however it came to the account', () => {
  assert.equal(rideLevelBlock('horse', 50), '');
  assert.equal(rideLevelBlock('horse', 49), 'You need level 50 to ride the Bay Riding Horse.');
  assert.equal(rideLevelBlock('alpha', 98), 'You need level 99 to ride the Alpha Warhorse.');
  assert.equal(rideLevelBlock('alpha', 99), '');
  assert.equal(rideLevelBlock(null, 1), '');
  assert.equal(rideLevelBlock('unicorn', 1), '');
  assert.match(src('../src/main.js'), /const tooLow = rideLevelBlock\(this\.progress\?\.activeMount, this\.progress\?\.hunterLevel\);\s*if \(tooLow\) return tooLow;/);
});

function hunter({ level, gold, mounts } = {}) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, armor: {}, gold: gold ?? 0, ...(mounts ? { mounts } : {}) });
  Object.defineProperty(p, 'hunterLevel', { get: () => level ?? 1, configurable: true });
  const log = { spend: [], acts: [], saves: 0 };
  p.onSpend = (kind, id, n) => log.spend.push([kind, id, n]);
  p.onAct = (name, n, detail) => log.acts.push([name, n, detail]);
  const save = p.save.bind(p);
  p.save = (...a) => {
    log.saves++;
    return save(...a);
  };
  return { p, log };
}

test('buying a horse spends the gold, tells World 1, saves, and makes it the ridden one', () => {
  const { p, log } = hunter({ level: 55, gold: 75000 });
  assert.deepEqual(p.mounts, { owned: [], active: null }, 'an old save without mounts has none');
  assert.equal(p.activeMount, null);
  assert.equal(p.buyMount('alpha'), false, 'level 55 cannot buy the alpha');
  assert.equal(p.gold, 75000);
  assert.equal(p.buyMount('horse'), true);
  assert.equal(p.gold, 25000);
  assert.deepEqual(p.mounts, { owned: ['horse'], active: 'horse' });
  assert.deepEqual(log.spend, [['gold', 'gold', 50000]], 'the World 1 record is told of the spend');
  assert.deepEqual(log.acts, [['mount', 1, 'horse']]);
  assert.ok(log.saves >= 1);
  assert.equal(p.buyMount('horse'), false, 'a horse is bought once');
  assert.equal(p.gold, 25000);
});

test('the alpha at the top level; either owned horse can be made the one the Mount key calls', () => {
  const { p } = hunter({ level: 99, gold: 220000, mounts: { owned: ['horse'], active: 'horse' } });
  assert.equal(p.buyMount('alpha'), true);
  assert.equal(p.gold, 20000);
  // The Mount slot is taken by the bay, so the alpha goes into the bag: the hunter equips the one they want.
  assert.deepEqual(p.mounts, { owned: ['horse', 'alpha'], active: 'horse' });
  assert.equal(p.setActiveMount('alpha'), true);
  assert.equal(p.activeMount, 'alpha');
  assert.equal(p.setActiveMount('alpha'), false, 'already in the slot');
  assert.equal(p.setActiveMount('horse'), true);
  assert.equal(p.activeMount, 'horse');
  assert.equal(p.setActiveMount('unicorn'), false);
  const { p: q } = hunter({ level: 99, gold: 0 });
  assert.equal(q.setActiveMount('horse'), false, 'only an owned horse can be chosen');
});

test('a junk mounts field in a save loads as no mounts', () => {
  const { p } = hunter({ level: 60, mounts: { owned: ['pegasus'], active: 'pegasus' } });
  assert.deepEqual(p.mounts, { owned: [], active: null });
});

test('World 1 persistence keeps mounts additively and drops junk', () => {
  assert.deepEqual(blankState('Ann').mounts, { owned: [], active: null });
  const kept = sanitizeState({ ...blankState('Ann'), mounts: { owned: ['horse', 'alpha'], active: 'horse' } });
  assert.deepEqual(kept.mounts, { owned: ['horse', 'alpha'], active: 'horse' });
  const junk = sanitizeState({ ...blankState('Ann'), mounts: { owned: ['dragon', 7], active: 'dragon' } });
  assert.deepEqual(junk.mounts, { owned: [], active: null });
  const old = blankState('Ann');
  delete old.mounts;
  assert.deepEqual(sanitizeState(old).mounts, { owned: [], active: null }, 'a record from before the stable loads');
});

test('the act carries the horse a hunter rides; the world keeps a known kind and drops anything else', () => {
  const rider = { state: 'idle', stateT: 0, stateDur: 0, combo: 0, heldKind: null, mountKind: 'alpha' };
  const act = captureAct(rider);
  assert.equal(act.mt, 'alpha');
  assert.equal(captureAct({ ...rider, mountKind: null }).mt, undefined, 'a hunter on foot sends no horse');
  assert.equal(cleanAct({ s: 'idle', mt: 'horse' }).mt, 'horse');
  assert.equal(cleanAct({ s: 'idle', mt: 'unicorn' }).mt, undefined);
  assert.equal(cleanAct({ s: 'idle', mt: { evil: 1 } }).mt, undefined);
  assert.equal(cleanAct({ s: 'idle', mt: '__proto__' }).mt, undefined);
  // A remote figure is put up on the horse (or down off it) before anything else in the act.
  const calls = [];
  applyAct({ state: 'idle', stateT: 0 }, cleanAct({ s: 'idle', mt: 'horse' }), { mount: (k) => calls.push(k) });
  applyAct({ state: 'idle', stateT: 0 }, cleanAct({ s: 'idle' }), { mount: (k) => calls.push(k) });
  assert.deepEqual(calls, ['horse', null]);
  const body = { state: 'idle', stateT: 0, setMount(k) { this.mk = k; } };
  applyAct(body, cleanAct({ s: 'idle', mt: 'alpha' }));
  assert.equal(body.mk, 'alpha', 'without a hook the body itself is mounted');
});

test('World 1 accepts a galloping alpha at the client\'s send rate and through a hitch', () => {
  const v = MOUNTS.alpha.speed;
  let pose = { x: 100, y: 3, z: 100, yaw: 0, movedAt: 1000 };
  let now = 1000;
  for (let i = 0; i < 50; i++) {
    now += 100; // MOVE_HZ = 10
    const r = applyMove(pose, { ...pose, x: pose.x + v * 0.1 }, now);
    assert.equal(r.clamped, false, `step ${i} at ${v} m/s`);
    assert.equal(r.teleport, false);
    pose = r.pose;
  }
  // A two second hitch on a slow device: still under the teleport line and the allowance for the gap.
  now += 2000;
  const r = applyMove(pose, { ...pose, x: pose.x + v * 2 }, now);
  assert.ok(v * 2 < TELEPORT_MAX);
  assert.equal(r.clamped, false);
  assert.equal(r.teleport, false);
});

test('hooves: four fall in one stride of each gait, none at a standstill', () => {
  for (const gait of ['walk', 'trot', 'canter', 'gallop']) {
    const model = { gait: { walk: 0, trot: 0, canter: 0, gallop: 0, [gait]: 1 }, phase: 0 };
    let n = 0;
    let ph = 0.013;
    for (let i = 0; i < 40; i++) {
      const next = (ph + 0.025) % 1;
      n += hoofFalls(model, ph, next);
      ph = next;
    }
    assert.equal(n, 4, `${gait}: four hooves a stride`);
  }
  const still = { gait: { walk: 0, trot: 0, canter: 0, gallop: 0 }, phase: 0 };
  assert.equal(hoofFalls(still, 0.1, 0.4), 0);
  assert.deepEqual(gaitWeights(0), { walk: 0, trot: 0, canter: 0, gallop: 0 });
  assert.ok(gaitWeights(MOUNTS.horse.speed).canter > 0.9, 'the bay canters at a full run');
  assert.ok(gaitWeights(MOUNTS.alpha.speed).gallop > 0.9, 'the alpha gallops');
});

test('the Mount key is bound to Y and clashes with no other default key', () => {
  const a = BIND_ACTIONS.find((x) => x.id === 'mount');
  assert.ok(a, 'a Mount action in the keybinding table');
  assert.equal(a.keys[0], 'KeyY');
  const binds = defaultBindings();
  const owners = Object.entries(binds).filter(([, keys]) => keys.includes('KeyY')).map(([id]) => id);
  assert.deepEqual(owners, ['mount']);
});

test('the quest spots moved for the stable stand clear of its walls, paddock and props', () => {
  assert.equal(ridingEdge(RIDING_SITE.x, RIDING_SITE.z), 0, 'the stable is on its own pad');
  const { boxes, circles } = ridingColliders();
  for (const id of ['oak', 'reed']) {
    const s = GILANTRE_SPOTS[id];
    const l = ridingFromWorld(RIDING_SITE, s.x, s.z);
    assert.ok(!ridingInside(l.x, l.z), `${id} is not inside the stable`);
    const inPaddock = Math.abs(l.x - PADDOCK.x) < PADDOCK.hw + 0.6 && Math.abs(l.z - PADDOCK.z) < PADDOCK.hd + 0.6;
    assert.ok(!inPaddock, `${id} is not in the paddock`);
    for (const b of boxes) assert.ok(Math.abs(l.x - b.x) > b.hw + 0.6 || Math.abs(l.z - b.z) > b.hd + 0.6, `${id} clear of a box at ${b.x},${b.z}`);
    for (const c of circles) assert.ok(Math.hypot(l.x - c.x, l.z - c.z) > c.r + 0.6, `${id} clear of a post at ${c.x},${c.z}`);
  }
});

test('riding is wired: dismount on combat, no riding indoors or off the overworld, remotes see it', () => {
  const player = src('../src/entities/player.js');
  assert.match(player, /this\.mountKind && \(this\.dead \|\| \(this\.state !== 'idle' && this\.state !== 'use'\)/);
  assert.match(player, /if \(kind && this\.mountKind\) kind = null;/, 'both hands on the reins');
  const main = src('../src/main.js');
  assert.match(main, /if \(inp\.take\('mount'\) && !blocked\) this\.toggleMount\(\);/);
  assert.match(main, /if \(this\.insideWalkIn\(P\.pos\.x, P\.pos\.z\)\) return 'Lead your horse outside first\.';/);
  assert.match(main, /near\.def\.service === 'stablemaster' && !script\) \{\s*this\.openRidingStable\(near\);/);
  const remote = src('../src/entities/remote.js');
  assert.match(remote, /mount: \(kind\) => this\.mount\(kind\)/);
  assert.match(src('../play/index.html'), /id="tb-mount"[^>]*data-act="mount"/);
});

test('mounts the account paid for in crypto reach every hunter: no gold, no spend report, saved', () => {
  const { p, log } = hunter({ level: 60, gold: 123 });
  assert.equal(p.claimMounts(['horse'], 'horse'), true);
  assert.deepEqual(p.mounts, { owned: ['horse'], active: 'horse' });
  assert.equal(p.gold, 123, 'a paid mount costs no gold');
  assert.deepEqual(log.spend, [], 'and tells World 1 of no gold spend');
  assert.ok(log.saves >= 1, 'it is saved');
  assert.equal(p.claimMounts(['horse']), false, 'nothing new, nothing saved again');
  const saves = log.saves;
  assert.equal(p.claimMounts(['alpha', 'alpha', 'unicorn', '__proto__', 7, null]), true);
  assert.deepEqual(p.mounts, { owned: ['horse', 'alpha'], active: 'horse' }, 'a sync keeps the hunter\'s own choice');
  assert.equal(log.saves, saves + 1);
  assert.equal(p.claimMounts('alpha'), false);
  assert.equal(p.claimMounts(null), false);
  const { p: q } = hunter({ level: 99 });
  assert.equal(q.claimMounts(['horse', 'alpha'], 'alpha'), true);
  assert.deepEqual(q.mounts, { owned: ['horse', 'alpha'], active: 'alpha' }, 'the mount just paid for becomes the ridden one');
  assert.equal(q.claimMounts(['horse', 'alpha'], 'horse'), false, 'already owned: the choice is left alone');
  assert.equal(q.activeMount, 'alpha');
  const { p: r } = hunter({ level: 60 });
  assert.equal(r.claimMounts(['horse', 'alpha']), true);
  assert.equal(r.activeMount, 'horse', 'a sync does not make a level 60 hunter the rider of a level 99 mount');
  const { p: t } = hunter({ level: 20 });
  assert.equal(t.claimMounts(['alpha']), true);
  assert.equal(t.mounts.active, 'alpha', 'the only mount owned is still the chosen one, ridden once the level is there');
});

test('the membership function sells mount_horse for $5 and mount_alpha for $15 like a character slot', () => {
  const fn = src('../supabase/functions/membership/index.ts');
  assert.match(fn, /const MOUNT_PLANS:any=\{"mount_horse":\{days:0,usd:5\},"mount_alpha":\{days:0,usd:15\},/);
  assert.match(fn, /function isMountProduct\(product:any\):boolean\{return typeof product==="string"&&Object\.hasOwn\(MOUNT_PLANS,product\)\}/, 'inherited keys such as "constructor" are not products');
  assert.match(fn, /function productOf\(b:any\):string\{const p=b\?\.product;return p==="slot"\|\|isMountProduct\(p\)\?p:"gatepass"\}/);
  assert.doesNotMatch(fn, /b\.product==="slot"\?"slot":"gatepass"/, 'every quote reads its product through productOf');
  assert.equal((fn.match(/const product=productOf\(b\);/g) || []).length, 3, 'KLV, CRO/SOL and DASH quotes');
  assert.equal((fn.match(/const refused=await productRefusal\(db,id,product,(chain|"dash"|"klv")\)/g) || []).length, 3, 'all three refuse a mount the account owns');
  assert.match(fn, /mounts\.includes\(product\.slice\(6\)\)\)return out\(\{error:"This account already owns that mount\."/);
  assert.match(fn, /if\(b\.op==="mounts"\)/);
  assert.match(fn, /mounts:activated\.mounts\|\|undefined/);
  assert.match(fn, /if\(isMountProduct\(data\.product\)\)/, 'a retried check of a recorded payment answers with the mounts');
  assert.match(fn, /if\(q\.used_at&&isMountProduct\(q\.product\)\)/);
  assert.match(fn, /Object\.hasOwn\(PLANS,String\(b\.plan\|\|"monthly"\)\)/, 'a Gate Pass term is read without inherited keys');
});

test('the mount purchase migration adds the products at $5 and $15, a closed table and the activation branch', () => {
  const sql = src('../supabase/migrations/20261213024508_mount_purchases.sql');
  assert.match(sql, /product in \('gatepass','slot','mount_horse','mount_alpha'\)/);
  assert.match(sql, /product = 'mount_horse' and duration_days = 0 and usd_amount = 5\.00/);
  assert.match(sql, /product = 'mount_alpha' and duration_days = 0 and usd_amount = 15\.00/);
  assert.match(sql, /usd_amount in \(3\.00, 5\.00\)/, 'slot quotes keep their old and new price');
  assert.match(sql, /primary key \(user_id, mount\)/);
  assert.match(sql, /alter table public\.account_mounts enable row level security/);
  assert.match(sql, /revoke all on public\.account_mounts from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.account_mounts_for\(uuid\) to service_role/);
  assert.match(sql, /elsif q\.product in \('mount_horse','mount_alpha'\) then/);
  assert.match(sql, /on conflict \(user_id, mount\) do nothing/);
  assert.match(sql, /p_chain not in \('klv','cro','sol','dash'\)/, 'every chain, DASH included');
  assert.match(sql, /v_reward := floor\(v_quoted \* 5 \/ 100\)/, 'the referrer gets the same 5%');
  assert.doesNotMatch(sql, /drop table|delete from|truncate/i, 'nothing existing is removed');
});

test('the sales ledger names mount sales and does not mistake them for a Gate Pass', () => {
  assert.equal(productLabel('mount_horse', 0), 'Mount · Bay Riding Horse');
  assert.equal(productLabel('mount_alpha', 0), 'Mount · Alpha Warhorse');
  const row = (product, user, quote) => ({ tx_hash: `t${quote}`, user_id: user, chain: 'sol', amount_atomic: '1000000000', product, created_at: '2026-12-10T00:00:00Z', quote_id: quote });
  const payments = [row('mount_horse', 'u1', 'q1'), row('mount_alpha', 'u1', 'q2'), row('slot', 'u2', 'q3'), row('gatepass', 'u3', 'q4')];
  const quotes = new Map([['q1', { usd_amount: 5, duration_days: 0 }], ['q2', { usd_amount: 15, duration_days: 0 }], ['q3', { usd_amount: 5, duration_days: 0 }], ['q4', { usd_amount: 5, duration_days: 30 }]]);
  const log = purchaseLog(payments, quotes);
  assert.deepEqual(log.map((r) => [r.product, r.label, r.usd, r.days]).sort(), [
    ['gatepass', 'Gate Pass · 1 month', 5, 30],
    ['mount_alpha', 'Mount · Alpha Warhorse', 15, 0],
    ['mount_horse', 'Mount · Bay Riding Horse', 5, 0],
    ['slot', 'Character slot', 5, 0],
  ]);
  const sum = summarizeSubscriptions({ memberships: [], payments, quotes, now: Date.parse('2026-12-12T12:00:00Z') });
  assert.equal(sum.payingAccounts, 1, 'only the Gate Pass buyer is a paid member');
  assert.deepEqual(sum.mounts, { sales: 2, month: 2, accounts: 1 });
  assert.deepEqual(sum.slots, { sales: 1, month: 1, accounts: 1 });
  assert.equal(sum.usdMounts, 20);
  assert.equal(sum.usdSlots, 5);
  assert.equal(sum.usdGatePass, 5);
  const buyer = sum.subscribers.find((r) => r.userId === 'u1');
  assert.equal(buyer.kind, 'none', 'mounts do not make a Gate Pass holder');
  assert.equal(buyer.mountBuys, 2);
  assert.equal(buyer.gatepassBuys, 0);
});

test('the pay window and the stable panel are wired for mounts', () => {
  const pay = src('../src/wallet/membership.js');
  assert.match(pay, /export async function buyMountWithCrypto\(session, game, mountId\)/);
  assert.match(pay, /openPayWindow\(currentSession, game, status, mountProduct\(mountId\)\)/);
  assert.match(pay, /export async function accountMounts\(session\)/);
  assert.match(pay, /post\(session, \{ op: 'mounts' \}\)/);
  assert.match(pay, /const mount = mountId \? MOUNTS\[mountId\] : null;/);
  assert.match(pay, /\{ id: product, days: 0, total: mount\.usd, title: mount\.name, rate: `\$\$\{mount\.usd\}\.00` \}/);
  assert.match(pay, /\.\.\.\(oneTime \? \[\] : \[codePanel, referPanel\]\)/, 'no free pass code or referral box on a mount');
  const ui = src('../src/ui/ridingStable.js');
  assert.match(ui, /Pay \$\$\{m\.usd\} in crypto/);
  assert.match(ui, /game\.buyMountWithCrypto\(id\)\.then\(\(\) => paint\(\)\)/);
  assert.match(ui, /buyMountBlock\(id, \{ crypto: true(, left)? \}\)/);
  const main = src('../src/main.js');
  assert.match(main, /async buyMountWithCrypto\(id\)/);
  assert.match(main, /this\.rebindFromProgress\(\);\s*this\.syncAccountMounts\(\);/, 'every hunter who enters the world is given the account\'s mounts');
  assert.match(main, /session\?\.kind === 'email' && session\.userId\) \|\| this\.wallet\?\.kind === 'guest'/, 'guests and signed-out players pay in gold only');
  assert.match(main, /this\.character\?\.id !== who/, 'a late answer is not given to the next hunter');
});
