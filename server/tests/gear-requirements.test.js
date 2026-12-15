import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPersistence } from '../store.js';
import { meetsGear, statLevel, usableArmor } from '../gearGate.js';
import { applyStatOverrides, clearStatOverrides } from '../../src/data/statOverrides.js';
import { gearById } from '../../src/data/catalog.js';
import { xpForLevel } from '../../src/data/gathering.js';
import { startWorld } from './lib/helpers.js';

const atLevel = (lv) => Math.ceil(xpForLevel(lv));

test('World 1 counts a piece only when the hunter meets its level requirements, as the guild master set them', () => {
  try {
    const hunter = { strengthXp: atLevel(40), attackXp: atLevel(50), defenseXp: atLevel(30) };
    assert.equal(statLevel(hunter, 'strength'), 40);
    const chest = gearById('volcchest');
    assert.equal(chest.reqLevel, 40);
    assert.equal(meetsGear(hunter, chest), true, 'Strength 40 wears a Strength 40 chest');
    assert.equal(meetsGear(hunter, null), true, 'nothing worn asks for nothing');
    assert.deepEqual(usableArmor(hunter, { chest: 'volcchest', helm: 'copperhelm' }), { chest: 'volcchest', helm: 'copperhelm' });

    applyStatOverrides({ gear: { volcchest: { reqLevel: 45, reqSpirit: 2 } } });
    assert.equal(meetsGear(hunter, chest), false, 'raised to Strength 45: no longer counts');
    assert.deepEqual(usableArmor(hunter, { chest: 'volcchest', helm: 'copperhelm' }), { helm: 'copperhelm' });
    hunter.strengthXp = atLevel(45);
    assert.equal(meetsGear(hunter, chest), false, 'Spirit 2 is still missing');
    hunter.spiritXp = atLevel(2);
    assert.equal(meetsGear(hunter, chest), true);

    applyStatOverrides({});
    assert.equal(chest.reqLevel, 40, 'removing the override restores the built-in requirement');
  } finally {
    clearStatOverrides();
  }
});

test('a hunter whose armor asks for more than they have takes the blow as if it were not worn', async () => {
  const persist = await openPersistence({ memory: true });
  const srv = await startWorld({ persist });
  try {
    const world = srv.world;
    world._send = () => {};
    world.evadeRandom = () => 1;
    const monster = world.monsters.find((m) => m.level >= 1);
    const hunter = { id: 'h', ws: {}, hp: 1000, maxHp: 1000, armor: { chest: 'volcchest', helm: 'volchelm', legs: 'volclegs', arms: 'volcarms', boots: 'volcboots' },
      strengthXp: atLevel(60), attackXp: atLevel(60), defenseXp: atLevel(1) };
    world.hurtByMonster(monster, hunter, 400, 1);
    const armored = 1000 - hunter.hp;

    hunter.hp = 1000;
    applyStatOverrides({ gear: Object.fromEntries(Object.values(hunter.armor).map((id) => [id, { reqLevel: 99 }])) });
    world.hurtByMonster(monster, hunter, 400, 1);
    const bare = 1000 - hunter.hp;
    assert.ok(bare > armored, `without the armor the blow hurts more (${armored} -> ${bare})`);

    // A lower requirement brings it back.
    hunter.hp = 1000;
    applyStatOverrides({});
    world.hurtByMonster(monster, hunter, 400, 1);
    assert.equal(1000 - hunter.hp, armored);
  } finally {
    clearStatOverrides();
    await srv.close();
  }
});

test('World 1 tells every hunter in the world when it picks up a newer balance, but not at its own start-up', async () => {
  const persist = await openPersistence({ memory: true });
  const srv = await startWorld({ persist });
  try {
    const world = srv.world;
    const sent = [];
    world._send = (ws, type, payload) => sent.push({ ws, type, payload });
    persist.adapter.statOverrides = { version: 7, data: {} };
    world.statVersion = undefined;
    world.players.set('a', { id: 'a', ws: 'wsA' });
    assert.equal(await world.syncStatOverrides(), true);
    assert.equal(sent.filter((s) => s.type === 'balance').length, 0, 'the first load has no one to tell');

    world.players.set('b', { id: 'b', ws: 'wsB' });
    persist.adapter.statOverrides = { version: 8, data: { gear: { volcchest: { reqLevel: 50 } } } };
    assert.equal(await world.syncStatOverrides(), true);
    const told = sent.filter((s) => s.type === 'balance');
    assert.deepEqual(told.map((s) => s.ws).sort(), ['wsA', 'wsB']);
    assert.equal(told[0].payload.version, 8);
    world.players.delete('a');
    world.players.delete('b');
  } finally {
    clearStatOverrides();
    await srv.close();
  }
});
