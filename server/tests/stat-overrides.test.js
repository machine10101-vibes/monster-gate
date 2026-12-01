import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPersistence } from '../store.js';
import { STATS, createMonsters, retuneMonster } from '../content.js';
import { clearStatOverrides } from '../../src/data/statOverrides.js';
import { gearById } from '../../src/data/catalog.js';
import { monsterHp } from '../../src/data/combatStats.js';
import { startWorld } from './lib/helpers.js';

test('World 1 takes the guild master balance from the database and retunes live monsters', async () => {
  const persist = await openPersistence({ memory: true });
  const srv = await startWorld({ persist });
  try {
    const world = srv.world;
    const dragon = world.monsters.find((m) => m.type === 'lavabudgedragon');
    const baseHp = STATS.lavabudgedragon.hp;
    dragon.hp = Math.round(dragon.maxHp / 2);
    const sword = gearById('demonsword');
    const was = sword.item.dmg;

    assert.equal(await world.syncStatOverrides(), false, 'nothing saved yet: nothing to apply');
    persist.adapter.statOverrides = {
      version: 3,
      data: {
        monsters: { lavabudgedragon: { hp: 1000, dmg: 20, speed: 5, aggro: 25, level: 160, respawn: 9 } },
        gear: { demonsword: { dmg: 50 } },
      },
    };
    assert.equal(await world.syncStatOverrides(), true);
    assert.equal(STATS.lavabudgedragon.hp, 1000);
    assert.equal(dragon.maxHp, monsterHp(1000));
    assert.equal(dragon.hp, Math.round(monsterHp(1000) / 2), 'a hurt monster keeps its share of health');
    assert.equal(dragon.dmg, 20);
    assert.equal(dragon.speed, 5);
    assert.equal(dragon.aggro, 25);
    assert.equal(dragon.level, 160);
    assert.equal(dragon.respawn, 9);
    assert.equal(sword.item.dmg, 50, 'the damage check and rewards read the same gear');
    assert.equal(await world.syncStatOverrides(), false, 'the same version is not applied twice');

    // New monsters made from the table use it too.
    assert.equal(createMonsters().find((m) => m.type === 'lavabudgedragon').maxHp, monsterHp(1000));

    // Removing the override puts everything back.
    persist.adapter.statOverrides = { version: 4, data: {} };
    assert.equal(await world.syncStatOverrides(), true);
    assert.equal(STATS.lavabudgedragon.hp, baseHp);
    assert.equal(sword.item.dmg, was);
    for (const m of world.monsters) retuneMonster(m);
    assert.equal(dragon.maxHp, monsterHp(baseHp));
  } finally {
    clearStatOverrides();
    await srv.close();
  }
});
