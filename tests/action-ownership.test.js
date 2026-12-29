import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/engine/input.js';
import { Hirelings } from '../src/systems/hirelings.js';
import { takeStackForDrop, takeGearForDrop } from '../src/systems/bagDrop.js';
import { Progress, BAG_SLOTS } from '../src/systems/progress.js';
import { HIRE_PRICE } from '../src/data/hirelings.js';
import { MmoClient } from '../src/net/mmo.js';

function controls(t) {
  function target(act) {
    const handlers = {};
    return {
      closest(selector) { return act && selector === '.tbtn' ? this : null; },
      dataset: { act }, style: {}, classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(type, fn) { (handlers[type] ??= []).push(fn); },
      fire(type, props = {}) {
        const event = { type, target: this, pointerId: 1, pointerType: 'touch', timeStamp: 10,
          clientX: 550, clientY: 100, preventDefault() {}, stopPropagation() {}, ...props };
        for (const f of handlers[type] || []) f(event);
      },
    };
  }
  const buttons = ['talk', 'bolt', 'shield', 'attack'].map(target);
  const win = globalThis.window = { ...target(), innerWidth: 850, innerHeight: 400 };
  globalThis.document = { ...target(), body: target(), querySelectorAll: s => s === '.tbtn' ? buttons : [], getElementById: () => target() };
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const input = new Input(target());
  return { input, win, buttons };
}

test('a vertical swipe in follow camera does not also select the world under the finger', t => {
  const { win, input } = controls(t);
  input.freeCam = false;
  let taps = 0;
  input.onPrimary = () => taps++;
  win.fire('pointerdown');
  win.fire('pointermove', { clientY: 280 });
  win.fire('pointerup', { clientY: 280 });
  assert.equal(taps, 0);
  win.fire('pointerdown');
  win.fire('pointerup');
  assert.equal(taps, 1);
});

test('only the finger that started a button can release a shield or attack, talk or cast', t => {
  const { input, win, buttons } = controls(t);
  for (const b of buttons) {
    const act = b.dataset.act;
    b.fire('pointerdown');
    b.fire('pointerup', { pointerId: 2 });
    if (act === 'shield') assert.ok(input.shieldHeld);
    else if (act === 'attack') assert.ok(input.attackHeld);
    else assert.equal(input.take(act), false);
    win.fire('pointerup', { target: b });
    b.fire('pointerup');
    if (act === 'shield') assert.ok(!input.shieldHeld);
    else if (act === 'attack') assert.ok(!input.attackHeld);
    else assert.ok(input.take(act));
    b.fire('pointerdown');
    win.fire('blur');
    b.fire('pointerup');
    assert.equal(input.take(act), false);
  }
});

test('selecting options and editing text cannot attack, move or evade', t => {
  const { win, input } = controls(t);
  for (const target of [{ tagName: 'SELECT' }, { isContentEditable: true }]) {
    for (const code of ['Enter', 'Space', 'ArrowDown']) win.fire('keydown', { code, target });
    assert.equal(input.pressed.size, 0);
    assert.equal(input.keys.size, 0);
  }
  win.fire('keydown', { code: 'Space' });
  assert.ok(input.take('evade'));
});

function tavern() {
  const p = new Progress();
  p.sessionOnly = true;
  p.address = 'first';
  p.level = () => 99;
  p.loadRaw({ crafted: { steelsword: true }, weapon: 'steelsword', upgrades: { steelsword: 3 } });
  const game = { gold: 1000, progress: p, worldGold(n) { this.gold += n; } };
  const replies = [];
  const book = new Hirelings({ game, marketReady: true, send: () => new Promise(done => replies.push(done)) });
  const welcome = () => book.onWelcome({ hirelings: true, you: { hires: { gunnhild: { xp: 5000000, at: 1, gear: {} } } } });
  welcome();
  return { p, game, replies, book, welcome };
}

test('a refused loan restores the equipped upgraded weapon without an extra equip objective', async () => {
  const { book, p, replies } = tavern();
  const actions = [];
  p.act = (...args) => actions.push(args);
  const result = book.equip('gunnhild', 'weapon', 'steelsword');
  assert.equal(p.crafted('steelsword'), false);
  replies[0]({ ok: false, code: 'refused' });
  assert.equal(await result, false);
  assert.equal(p.data.weapon, 'steelsword');
  assert.equal(p.data.upgrades.steelsword, 3);
  assert.deepEqual(actions, []);
});

test('a delayed hire receipt cannot charge the next hunter or clear their busy flag', async () => {
  const { book, p, game, replies, welcome } = tavern();
  book.onWelcome({ hirelings: true, you: {} });
  const first = book.hire('gunnhild');
  p.address = 'second';
  p.loadRaw({});
  welcome();
  const next = book.hire('gunnhild'); // already hired, no transaction
  assert.equal(await next, false);
  book.onWelcome({ hirelings: true, you: {} });
  const second = book.hire('gunnhild');
  replies[0]({ ok: true, paid: HIRE_PRICE });
  await first;
  assert.equal(game.gold, 1000);
  assert.ok(book.asking);
  replies[1]({ ok: true, paid: HIRE_PRICE });
  await second;
  assert.equal(game.gold, 1000 - HIRE_PRICE);
});

test('an old gear refusal cannot settle a different pending loan', async () => {
  const { book, p, replies } = tavern();
  const result = book.equip('gunnhild', 'weapon', 'steelsword');
  const pending = { give: { id: 'ironsword' }, slot: 'weapon', hire: 'gunnhild' };
  p.address = 'second';
  p.loadRaw({ hirePending: pending });
  replies[0]({ ok: false, code: 'refused' });
  await result;
  assert.deepEqual(p.data.hirePending, pending);
  assert.equal(p.crafted('ironsword'), false);
});

test('Exchange receipts belong to the hunter who sent the request', async () => {
  const c = Object.assign(Object.create(MmoClient.prototype), {
    ws: { readyState: 1, send() {} }, you: { guest: false }, game: { progress: { address: 'first' } },
    pendingMarket: new Map(), marketSeq: 0,
  });
  const result = c.marketRequest('market_collect');
  const [pending] = c.pendingMarket.values();
  clearTimeout(pending.timer);
  c.game.progress.address = 'second';
  pending.resolve({ ok: true, gold: 100 });
  assert.deepEqual(await result, { ok: false, code: 'market_unknown' });
});

test('a refusal after another pickup returns the full original stack once, with no room for more loot', () => {
  for (const [kind, id] of [['good', 'iron_bar'], ['part', 'budgeclaw']]) {
    const { p } = tavern();
    p.data.goods = { oak_logs: BAG_SLOTS - 1 };
    p.data.materials = {};
    const bag = kind === 'good' ? p.data.goods : p.data.materials;
    bag[id] = 4;
    const undo = takeStackForDrop(p, kind, id, 4);
    assert.equal(p.addGood('oak_logs'), 1);
    assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
    assert.ok(undo());
    assert.ok(!undo());
    assert.equal(bag[id], 4);
    assert.equal(p.addGood('oak_logs'), 0);
    const late = takeStackForDrop(p, kind, id, 4);
    p.useCharacter('second');
    assert.equal(late(), false);
    assert.equal(p.stockOf(id), 0);
  }
});

test('invalid spends cannot add items or corrupt the next World 1 spend batch', () => {
  const { p } = tavern();
  p.data.goods.iron_bar = p.data.materials.budgeclaw = 3;
  p.onSpend = () => assert.fail('invalid spend sent');
  for (const n of [-1, 0, 1.5, NaN, Infinity, '2']) {
    assert.equal(p.takeGood('iron_bar', n), false);
    assert.equal(p.takePart('budgeclaw', n), false);
  }
  assert.equal(p.good('iron_bar'), 3);
  assert.equal(p.count('budgeclaw'), 3);
});

test('refusal after reconnect restores a loan but leaves a newer weapon equipped', async () => {
  const { book, p, replies, welcome } = tavern();
  const result = book.equip('gunnhild', 'weapon', 'steelsword');
  replies[0]({ ok: false, code: 'timeout' });
  await result;
  assert.ok(p.data.hirePending);
  p.data.crafted.ironsword = true;
  p.toggleWear('ironsword');
  welcome();
  assert.equal(p.data.weapon, 'ironsword');
  assert.ok(p.crafted('steelsword'));
  assert.equal(p.data.upgrades.steelsword, 3);
});

test('a refused two-handed drop does not unequip a shield put on while waiting', () => {
  const { p } = tavern();
  p.data.crafted.budgegreatsword = true;
  p.data.weapon = 'budgegreatsword';
  const undo = takeGearForDrop(p, 'budgegreatsword');
  p.data.armor.shield = 'coppershield';
  assert.ok(undo());
  assert.equal(p.data.armor.shield, 'coppershield');
  assert.ok(!p.data.weapon);
  assert.ok(p.crafted('budgegreatsword'));
});
