import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Progress } from '../src/systems/progress.js';
import { Journal } from '../src/systems/journal.js';
import { Bounties } from '../src/systems/bounties.js';
import { Gathering, creditGather } from '../src/systems/gather.js';
import { MmoClient, encode } from '../src/net/mmo.js';
import { Player } from '../src/entities/player.js';
import { GOODS } from '../src/data/gathering.js';

function hunt() {
  const progress = new Progress();
  progress.sessionOnly = true;
  progress.address = 'first';
  const bounties = new Bounties(progress);
  const journal = new Journal(progress);
  journal.finishTalk('fish-first-net');
  bounties.state.slots = [{ id: 'shrimp', kind: 'gather', good: 'shrimp', need: 2, n: 0, gold: 8, xp: 12, skill: 'fishing' }];
  const game = { progress, bounties, journal, applyJournal() {}, hud: { toast() {} } };
  const gather = Object.assign(Object.create(Gathering.prototype), { game });
  return { game, progress, bounties, journal, gather };
}

function link(send = () => {}) {
  return Object.assign(Object.create(MmoClient.prototype), {
    pendingGather: new Map(), ws: { readyState: 1, send }, you: { guest: false },
  });
}

test('fresh shrimp spilled at a full bag advance both tasks but still need to be in hand for turn-in', () => {
  const { gather, journal, progress, bounties } = hunt();
  gather.onSpilled([{ id: 'shrimp', qty: 2 }]);
  const slot = bounties.slot(0);
  assert.equal(journal.row('fish-first-net').step, 2);
  assert.equal(slot.n, 2);
  assert.equal(bounties.ready(slot), false);
  progress.addGood('shrimp', 2);
  assert.ok(bounties.ready(slot));
  assert.ok(bounties.claim(0).ok);
  assert.equal(progress.good('shrimp'), 0);
  assert.equal(bounties.claim(0).ok, false);
});

test('a delayed mining failure cannot cancel a later action', () => {
  const { game, gather } = hunt();
  let reply;
  game.mmo = { gatherNode(id, done) { reply = done; return true; } };
  const old = gather.session = { kind: 'mine', node: { serverId: 'rock1', type: 'copper', ready: true } };
  gather.gatherOnline(old);
  old.node.ready = false;
  const next = gather.session = { kind: 'chop' };
  gather.cancel = () => { gather.session = null; };
  reply({ ok: false, message: 'Depleted' });
  assert.equal(gather.session, next);
  assert.equal(old.serverPending, false);
});

test('a late spill counts after walking away, but cannot advance another hunter', () => {
  const { game, gather, progress, journal } = hunt();
  const replies = [];
  game.mmo = { gatherNode(id, done) { replies.push(done); return true; } };
  const collect = () => {
    gather.session = { kind: 'net', node: { serverId: 'shrimp1', type: 'shrimp' } };
    gather.gatherOnline(gather.session, 'shrimp');
    gather.session = null;
  };
  const result = { ok: true, spilled: [{ id: 'shrimp', qty: 1 }] };
  collect();
  replies[0](result);
  assert.equal(journal.row('fish-first-net').n, 1);
  collect();
  progress.address = 'other';
  replies[1](result);
  assert.equal(journal.row('fish-first-net').step, 1);
});

test('a failed send leaves no request behind or frozen gathering animation', () => {
  const { game, gather } = hunt();
  game.mmo = link(() => { throw Error('socket closing'); });
  const s = gather.session = { kind: 'mine', node: { serverId: 'rock1', type: 'copper' } };
  gather.gatherOnline(s);
  assert.equal(s.serverPending, false);
  assert.equal(game.mmo.pendingGather.size, 0);
});

test('a missing gather reply releases the action once without granting any item', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { game, gather, progress } = hunt();
  game.mmo = link();
  const s = gather.session = { kind: 'mine', node: { serverId: 'rock1', type: 'copper', ready: true } };
  gather.gatherOnline(s);
  assert.ok(s.serverPending);
  gather.gatherOnline(s);
  assert.equal(game.mmo.pendingGather.size, 1);
  t.mock.timers.tick(15000);
  assert.equal(s.serverPending, false);
  assert.equal(game.mmo.pendingGather.size, 0);
  assert.equal(progress.good('copper_ore'), 0);
  assert.equal(gather.session, s);
});

function actor(hp = 98) {
  const floats = [];
  const game = { hud: { toast() {}, floatText(x, y, label) { floats.push(label); } },
    screenOf: () => [1, 1], audio: { potion() {}, tone() {} }, fx: { burst() {} } };
  const player = Object.assign(Object.create(Player.prototype), {
    game, hp, maxHp: 100, state: 'idle', pos: { x: 0, y: 0, z: 0 }, showHeld() {},
  });
  return { player, game, floats };
}

test('bag food and large potions obey the same Colosseum rule as belt potions', () => {
  for (const good of [{ id: 'food', heal: 10 }, GOODS.potion_great]) {
    const { player, game } = actor();
    game.mmo = { pvpMatchId: 'match1' };
    assert.equal(player.tryEat(good), false);
    assert.equal(player.state, 'idle');
    assert.equal(player.hp, 98);
  }
});

test('the healing number is the amount restored, once, even near full health', () => {
  const { player, floats } = actor();
  assert.ok(player.tryEat(GOODS.potion_great));
  player.grantDrink();
  player.grantDrink();
  assert.equal(player.hp, 100);
  assert.deepEqual(floats, ['+2']);
});

test('a split catch credits its kept and spilled portions once, picking up the spill is not a new catch', () => {
  const { game, gather, progress, journal, bounties } = hunt();
  const slot = bounties.slot(0);
  progress.addGood('shrimp', 1);
  creditGather(game, 'shrimp', 1);
  assert.equal(journal.row('fish-first-net').n, 1);
  assert.equal(slot.n, 1);
  gather.onSpilled([{ id: 'shrimp', qty: 1 }]);
  assert.equal(journal.row('fish-first-net').step, 2);
  assert.equal(slot.n, 2);
  assert.equal(bounties.ready(slot), false);
  progress.addGood('shrimp', 1);
  assert.equal(slot.n, 2);
  assert.ok(bounties.ready(slot));
});

test('gather responses complete once and a disconnect only releases outstanding requests', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const mmo = link();
  mmo.finder = mmo.hirelings = { onFrame() { return false; } };
  const results = [];
  mmo.gatherNode('rock', r => results.push(r.ok));
  const [request_id] = mmo.pendingGather.keys();
  const frame = encode('gather_result', { request_id, ok: true });
  mmo.onFrame(frame);
  mmo.onFrame(frame);
  assert.deepEqual(results, [true]);
  mmo.gatherNode('tree', r => results.push(r.code));
  mmo.settleGathers();
  mmo.settleGathers();
  t.mock.timers.tick(15000);
  assert.equal(mmo.pendingGather.size, 0);
  assert.deepEqual(results, [true, 'offline']);
});
