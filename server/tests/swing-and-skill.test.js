import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../../src/entities/player.js';
import { MmoClient } from '../../src/net/mmo.js';
import { createCombatLoot } from '../combat-loot.js';

/** A hunter's own client sending its hits to World 1's combat code. */
function fight() {
  let time = 10_000;
  const hunter = { id: 'a', userId: 'ua', zone: 'Oakhollow', x: 0, z: 0, hp: 100 };
  const foes = ['m', 'n'].map((id) => ({ id, type: 'slime', zone: 'Oakhollow', x: 2, z: 0, hp: 5000, maxHp: 5000, level: 2, respawn: 10, drops: [] }));
  const engine = createCombatLoot({ monsters: foes, players: new Map([['a', hunter]]), parties: { partyOf: () => null }, now: () => time, hitProfile: () => ({ weaponDmg: 10 }), broadcast() {}, persist: {} });
  const frames = [];
  const player = Object.create(Player.prototype);
  Object.assign(player, { attackId: 7, attackItem: { kind: 'melee' } });
  const client = { game: { player }, ws: { readyState: 1, send: (raw) => frames.push(JSON.parse(raw)) } };
  const strike = (id, damage, kind = 'melee') => MmoClient.prototype.attackMonster.call(client, id, 0, { damage, kind, crit: false });
  return {
    foes, frames, player, strike,
    /** A swing whose contact does `land`. */
    swing(land) {
      player.landAttack = land;
      player.doAttackHit(player.attackItem);
    },
    wait: (ms) => { time += ms; },
    async send() {
      const said = [];
      for (const f of frames.splice(0)) said.push(await engine.attack(hunter, f.monster_id, f.combo, f.attack_id, { damage: f.damage, kind: f.kind }).then((r) => r.damage, (e) => e.message));
      return said;
    },
  };
}

test('a melee skill beside a swing is a blow of its own, on the same foe', async () => {
  const f = fight();
  // Pressed as the swing winds up, just after it lands, and another at once.
  f.strike('m', 30);
  f.swing(() => { f.strike('m', 12); f.strike('n', 13); });
  f.strike('m', 40);
  f.strike('m', 50);
  assert.deepEqual(await f.send(), [30, 12, 13, 40, 50]);
  assert.equal(f.foes[0].hp, 5000 - 132);
  f.wait(300);
  f.player.attackId = 8;
  f.swing(() => f.strike('m', 14));
  assert.deepEqual(await f.send(), [14], 'and the next swing lands');
});

test('the same swing still counts once on each foe', async () => {
  const f = fight();
  f.swing(() => { f.strike('m', 12); f.strike('m', 12); f.strike('n', 12); });
  f.swing(() => f.strike('m', 12));
  assert.deepEqual(await f.send(), [12, 'Attack already resolved.', 12, 'Attack already resolved.']);
});

test('only the contact of a melee swing carries the swing\'s number', () => {
  const f = fight();
  f.swing(() => { f.strike('m', 12); f.strike('m', 5, 'spell'); });
  assert.deepEqual(f.frames.map((x) => x.attack_id), [7, undefined], 'what a swing sets off has none');
  assert.throws(() => f.swing(() => { throw new Error('fault'); }), /fault/);
  f.strike('m', 12);
  f.player.attackItem = { kind: 'ranged' };
  f.swing(() => f.strike('m', 9, 'ranged'));
  assert.deepEqual(f.frames.slice(2).map((x) => x.attack_id), [undefined, undefined], 'nor does anything after a fault, or a shot');
});
