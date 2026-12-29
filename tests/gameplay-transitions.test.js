import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { takeGearForDrop } from '../src/systems/bagDrop.js';
import { Player } from '../src/entities/player.js';
import { Hirelings } from '../src/systems/hirelings.js';
import { GEAR, gearById } from '../src/data/catalog.js';
import { GOODS } from '../src/data/gathering.js';
import { Progress, BAG_SLOTS, STORAGE_PAGE_SLOTS } from '../src/systems/progress.js';
import { squareBagWithRecord } from '../src/systems/rewardSync.js';
import { MmoClient } from '../src/net/mmo.js';
import { parseFrame } from '../src/net/worldProtocol.js';

function hunter(over = {}) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, crafted: {}, ...over });
  return p;
}

function connected(p, send = () => {}) {
  const c = Object.create(MmoClient.prototype);
  Object.assign(c, { ws: { readyState: 1, send }, you: { guest: false } });
  p.onSpend = (...args) => c.reportSpend(...args);
  return c;
}

const sword = 'budgeblade';
const shield = GEAR.find((g) => g.slot === 'shield').id;
const forge = (id, extra = 0) => {
  const p = hunter();
  p.level = () => 99;
  for (const [key, n] of Object.entries(gearById(id).recipe)) p.data[GOODS[key] ? 'goods' : 'materials'][key] = n + extra;
  return p;
};

test('crafting spends both bars and monster parts exactly once, even on a reconnect before the next batch', () => {
  const p = forge(sword);
  const snapshot = { join: true, goods: { ...p.data.goods }, materials: { ...p.data.materials } };
  const sent = [];
  const c = connected(p, (f) => sent.push(parseFrame(f)));
  assert.ok(p.craft(sword));
  assert.equal(p.craft(sword), false);
  squareBagWithRecord(p, { ...snapshot, pendingSpend: c.unsentSpend() });
  c.flushSpend();
  for (const id of Object.keys(gearById(sword).recipe)) assert.equal(p.stockOf(id), 0, id);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].goods, snapshot.goods);
  assert.deepEqual(sent[0].materials, snapshot.materials);
});

test('forging a two-handed weapon with one spare slot keeps the current sword and shield on', () => {
  const p = forge('budgegreatsword', 1);
  Object.assign(p.data.crafted, { [sword]: true, [shield]: true });
  p.data.weapon = sword;
  p.data.armor.shield = shield;
  p.data.goods.oak_logs = BAG_SLOTS - p.bagSlotsUsed() - 1;
  assert.ok(p.craft('budgegreatsword'));
  assert.ok(p.crafted('budgegreatsword'));
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.ok(p.worn(sword) && p.worn(shield));
  assert.ok(p.takeGood('oak_logs'));
  assert.ok(p.toggleWear('budgegreatsword'));
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.ok(!p.worn(shield));
});

test('a stored weapon moves to a free tab, remains unique, and cannot be worn from storage', () => {
  const p = hunter({ crafted: { [sword]: true } });
  p.level = () => 99;
  p.addStorageTab();
  p.putStorage('gear', sword, 1, 0);
  p.putStorage('good', 'shrimp', 1, 1);
  assert.equal(p.moveStorage(0, 1), 1);
  assert.equal(p.data.storage[0], null);
  assert.equal(p.data.storage[STORAGE_PAGE_SLOTS + 1].id, sword);
  assert.equal(p.putStorage('gear', sword, 1, 0), false);
  assert.equal(p.toggleWear(sword), false);
  assert.equal(p.bagSlotsUsed(), 0);
  assert.equal(p.moveStorage(STORAGE_PAGE_SLOTS + 1, 2), 0, 'closed tab');
  for (let i = 0; i < STORAGE_PAGE_SLOTS; i++) p.putStorage('good', 'shrimp', 99, 0);
  assert.equal(p.moveStorage(STORAGE_PAGE_SLOTS + 1, 0), 0, 'full tab');
  assert.equal(p.data.storage.filter((s) => s?.id === sword).length, 1);
});

test('reorganizing storage cannot count as another quest deposit or save a half-moved stack', () => {
  const p = hunter();
  p.addStorageTab();
  const acts = [], counts = [];
  p.onAct = (act) => acts.push(act);
  p.save = () => counts.push(p.data.storage.reduce((n, s) => n + (s?.n || 0), 0));
  p.putStorage('good', 'shrimp', 54, 0);
  assert.equal(p.moveStorage(0, 1, 23), 23);
  assert.deepEqual(acts, ['store']);
  assert.deepEqual(counts, [54, 54]);
  assert.equal(p.data.storage[0].n, 31);
  assert.equal(p.data.storage[STORAGE_PAGE_SLOTS].n, 23);
});

const archer = (goods) => hunter({ goods, crafted: { quiver: true }, armor: { quiver: 'quiver' },
  ammo: 'iron_arrow', quiverLoad: { id: 'iron_arrow', n: 90 } });

test('take all shares remaining quiver space across repeated piles of the same arrow only', () => {
  const p = archer({ oak_logs: BAG_SLOTS });
  const items = ['iron_arrow', 'steel_arrow', 'iron_arrow'].map((id, i) => ({ i, id, amount: 6, kind: 'good' }));
  assert.deepEqual(p.roomForBody(items), { 0: 6, 1: 0, 2: 3 });
});

test('removing the quiver needs space for its arrows as well as the quiver', () => {
  const p = archer({ oak_logs: BAG_SLOTS - 1 });
  assert.equal(p.toggleWear('quiver'), false);
  assert.equal(p.data.quiverLoad.n, 90);
  p.takeGood('oak_logs');
  assert.ok(p.toggleWear('quiver'));
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.equal(p.good('iron_arrow'), 90);
});

test('changing ammunition accounts for the stack loaded and the stack returned', () => {
  const p = archer({ oak_logs: BAG_SLOTS - 1, steel_arrow: 50 });
  assert.equal(p.setAmmo('iron_arrow'), false);
  assert.equal(p.data.quiverLoad.n, 90);
  assert.equal(p.setAmmo('steel_arrow'), true);
  assert.equal(p.data.quiverLoad.n, 50);
  assert.equal(p.good('iron_arrow'), 90);
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
});

test('a socket failure keeps the unsent portion of the inventory batch without repeating the sent part', () => {
  const p = hunter();
  const sent = [];
  let fail = 'inv_spend';
  const c = connected(p, (f) => {
    const msg = parseFrame(f);
    if (msg.type === fail) throw Error('closed during send');
    sent.push(msg.type);
  });
  c.reportSpend('material', 'budgefang', 3);
  c.reportEarn(15);
  c.flushSpend();
  assert.deepEqual(c.unsentSpend().materials, { budgefang: 3 });
  fail = 'inv_earn';
  c.flushSpend();
  assert.deepEqual(c.unsentSpend().materials, {});
  assert.equal(c.unsentGold(), 15);
  fail = null;
  c.flushSpend();
  assert.deepEqual(sent, ['inv_spend', 'inv_earn']);
  assert.equal(c.unsentGold(), 0);
});

test('a gear sale pending on reconnect stays sold while unrelated rewards are restored', () => {
  const p = hunter({ crafted: { [sword]: true } });
  const c = connected(p);
  assert.ok(p.releaseCrafted(sword));
  const snapshot = { join: true, crafted: { [sword]: true, [shield]: true }, pendingSpend: c.unsentSpend() };
  c.flushSpend();
  squareBagWithRecord(p, snapshot);
  assert.equal(p.crafted(sword), false);
  assert.equal(p.crafted(shield), true);
});

test('lending a worn quiver cannot overfill the bag or leave a pending exchange', async () => {
  const p = archer({ oak_logs: BAG_SLOTS });
  let message;
  const team = new Hirelings({ marketReady: true, game: { progress: p, hud: { toast: (s) => { message = s; } } } });
  team.available = true;
  team.hires.ashdown = { xp: 0, gear: {} };
  team.ask = () => assert.fail('exchange must not be sent');
  assert.equal(await team.equip('ashdown', 'quiver', 'quiver'), false);
  assert.match(message, /arrows/);
  assert.ok(p.worn('quiver'));
  assert.equal(p.data.quiverLoad.n, 90);
  assert.ok(!p.data.hirePending);
});

test('the shared avatar can leave a hunt without carrying death, movement or class effects to the next hunter', () => {
  const p = Object.assign(Object.create(Player.prototype), {
    state: 'dead', dead: true, deadFx: true, shielding: true, stealthT: 5, invuln: 1, castT: 2,
    warcryT: 12, leapLand: true, deathMark: {}, bufferedAttack: {}, knock: new Vector3(5, 0, 2),
    vel: new Vector3(1, 0, 1), pivot: { rotation: new Vector3(1, 1, 1) },
  });
  p.leaveHunt();
  assert.equal(p.state, 'idle');
  for (const key of ['dead', 'deadFx', 'shielding', 'stealthT', 'invuln', 'castT', 'warcryT', 'leapLand', 'deathMark', 'bufferedAttack']) {
    assert.ok(!p[key], key);
  }
  assert.equal(p.knock.length() + p.vel.length() + p.pivot.rotation.length(), 0);
});

test('a rejected gear drop returns exactly one piece with its original upgrade and enchantment', () => {
  const p = hunter({ crafted: { ironsword: true }, weapon: 'ironsword' });
  p.level = () => 99;
  p.data.upgrades.ironsword = 2;
  p.data.enchants.ironsword = 'sharpness';
  const back = takeGearForDrop(p, 'ironsword');
  assert.ok(!p.crafted('ironsword'));
  assert.ok(back());
  assert.ok(p.worn('ironsword'));
  assert.equal(p.data.upgrades.ironsword, 2);
  assert.equal(p.enchantOf('ironsword').id, 'sharpness');
  assert.ok(p.releaseCrafted('ironsword'));
  assert.equal(back(), false);
  assert.ok(!p.crafted('ironsword'));
});

test('a failed release cannot make a ground drop and a late refusal cannot grant gear to another hunter', () => {
  const p = archer({ oak_logs: BAG_SLOTS });
  assert.equal(takeGearForDrop(p, 'knife'), null);
  assert.equal(takeGearForDrop(p, 'quiver'), null);
  assert.equal(p.data.quiverLoad.n, 90);
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  p.takeGood('oak_logs');
  const back = takeGearForDrop(p, 'quiver');
  assert.equal(p.good('iron_arrow'), 90);
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  p.useCharacter('guest:second');
  assert.equal(back(), false);
  assert.ok(!p.crafted('quiver'));
});
