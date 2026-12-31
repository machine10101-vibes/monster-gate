import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PartyDraws } from '../src/ui/partyDraws.js';
import { itemRefs, validLayout, preference, queueTap, takeTap, revealBudget, missingParts, preparation, rangedPrep, recordBlow, defeatLine } from '../src/systems/huntPrep.js';

test('two party drops can be answered independently and in reverse order', () => {
  const make = () => ({ children: [], style: {}, setAttribute() {}, addEventListener() {},
    append(...children) { this.children.push(...children); }, remove() { this.removed = true; } });
  const old = globalThis.document;
  globalThis.document = { createElement: make, body: make() };
  const tray = new PartyDraws();
  try {
    const clicks = [];
    for (const roll_id of ['a', 'b', 'a']) {
      tray.show({ roll_id, auto_roll: roll_id === 'a', members: ['u','v'], ttl_ms: 20000, expires_at: 1 }, (...a) => clicks.push(a));
    }
    assert.equal(tray.rows.size, 2);
    assert.match(tray.rows.get('a').info.textContent, /Auto-roll at zero/);
    assert.match(tray.rows.get('b').info.textContent, /Vote before zero/);
    assert.doesNotMatch(tray.rows.get('b').info.textContent, /Auto-roll/);
    const button = (id, n) => tray.rows.get(id).row.children[2].children[n];
    button('b', 1).onclick();
    button('b', 0).onclick();
    tray.close('b');
    assert.ok(tray.rows.has('a'));
    button('a', 0).onclick();
    assert.deepEqual(clicks, [['b', 'pass'], ['a', 'need']]);
    tray.rows.get('a').end = 0;
    tray.tick();
    assert.equal(tray.tray, null);
  } finally { tray.close(); globalThis.document = old; }
});

test('PvE input buffer fires once at readiness, expires and cancels on context changes', () => {
  let casts = 0;
  const game = { started: true, player: { cds: { bolt: 0.2 } }, progress: { equipped: () => ['bolt'] }, castSlot: () => casts++ };
  const tap = () => queueTap(game, 0, 'bolt', 100);
  assert.equal(tap(), false);
  game.player.cds.bolt = 0.1;
  assert.ok(tap());
  takeTap(game, 130);
  assert.equal(casts, 0);
  game.player.cds.bolt = 0;
  takeTap(game, 210);
  takeTap(game, 220);
  assert.equal(casts, 1);
  for (const cancel of [() => game.player.state = 'roll', () => game.mmo = { pvpMatchId: 'arena' },
    () => game.targeting = { monster: {} }, () => game.player.dead = true, () => {}]) {
    game.player = { cds: { bolt: 0.1 } };
    game.mmo = null;
    assert.ok(tap());
    cancel();
    game.player.cds.bolt = 0;
    takeTap(game, game.targeting && !game.player.dead ? 400 : 210);
    assert.equal(game.waitingTap, null);
    assert.equal(casts, 1);
  }
});

test('scenery keeps teleport budget and always drains during slow movement', () => {
  assert.equal(revealBudget(18, 80, 27, true), 18);
  assert.equal(revealBudget(18, 16, 4, false), 18);
  assert.equal(revealBudget(18, 16, 18, false), 6);
  assert.ok(revealBudget(10, 50, 2, false) > 0);
});

test('account status distinguishes pending, conflict, offline and confirmed writes', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const fn = Function('return ({' + main.match(/  cloudStatusText\(\) \{[\s\S]*?\n  \}/)[0] + '}).cloudStatusText')();
  const game = { wallet: {}, cloudReachable: true, cloudState: 'on', lastConfirmedPush: 1000 };
  assert.match(fn.call(game), /Saved to your account ·/);
  assert.match(fn.call({ ...game, pendingPush: {} }), /pending/);
  assert.match(fn.call({ ...game, cloudConflict: true }), /conflict/);
  assert.match(fn.call({ ...game, cloudReachable: false }), /awaiting/);
});

test('layouts store only references and keep each hunter separate', () => {
  const refs = itemRefs([{ id: 'potion', count: 8 }, { id: 'axe', _equippedWeapon: true }]);
  assert.deepEqual(refs, [{ id: 'potion' }, { id: 'axe', equipped: true }]);
  assert.ok(validLayout(refs, 2));
  assert.ok(!validLayout([refs[0], refs[0]], 2));
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const db = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => db.get(k) || null, setItem: (k,v) => db.set(k,v), removeItem: k => db.delete(k),
  } });
  try {
    preference({ address: 'a' }, 'layout', refs);
    assert.deepEqual(preference({ address: 'a' }, 'layout'), refs);
    assert.equal(preference({ address: 'b' }, 'layout'), null);
    preference({ address: 'a' }, 'relic', 'first');
    assert.equal(preference({ address: 'b' }, 'relic'), null);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else delete globalThis.localStorage;
  }
});

test('selected boss, potion counts, ammunition and learned escapes inform preparation', () => {
  const game = { baseItems: [{ id: 'potion', count: 3 }], progress: { classId: 'ranger', data: { ammo: 'iron_arrow' },
    good: id => Number(id === 'potion_large'), equipped: () => [], hasSkill: () => true, arrowsCarried: () => 83 } };
  const line = preparation(game, [{ suits: true, bossLevel: 20 }, { suits: true, bossLevel: 330 }]);
  assert.match(line, /4 health potions.*330/);
  assert.match(rangedPrep(game), /83 selected arrows.*Slot Disengage/);
  game.progress.classId = 'mage';
  game.progress.equipped = () => ['blink'];
  assert.match(rangedPrep(game), /Keep Blink/);
});

test('a recipe counts only outstanding amounts', () => {
  assert.deepEqual(missingParts({ stockOf: () => 3 }, { recipe: { ore: 6, bars: 2 } }, id => id), ['3 ore']);
});

test('recap ignores evades, expires and contains the latest three hits', () => {
  const p = {};
  for (const n of [1,2,3,4,0]) recordBlow(p, 'Rat', n, 10);
  assert.equal(defeatLine(p, 100), 'Recent hits · Rat −2 › Rat −3 › Rat −4');
  assert.equal(defeatLine(p, 9000), '');
});
