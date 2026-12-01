import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Spawner } from '../src/entities/monsters.js';

function makeSpawner() {
  const game = {
    world: {
      chickenNests: [],
      realm: 'over',
      volcanumLair: { x: 120, z: 88 },
    },
    player: { pos: { x: 120, z: 88 } },
    monsters: [],
  };
  const spawner = new Spawner(game);
  spawner.fillChickens = () => {};
  spawner.spawn = (type, x, z) => {
    const monster = { type, x, z, dead: false, home: null };
    game.monsters.push(monster);
    return monster;
  };
  return { game, spawner };
}

test('Volcanum no longer stands outside: he lives in the Volcano Den behind the gate', () => {
  const { game, spawner } = makeSpawner();

  spawner.populate(true);
  spawner.fillVolcanum();
  assert.equal(game.monsters.some((m) => m.type === 'volcanum'), false, 'nothing is spawned at the old lair');

  // Not on a later tick either, however long he has been missing, and wherever the hunter stands.
  game.player.pos.x = 160;
  for (let i = 0; i < 200; i++) spawner.fillVolcanum();
  assert.equal(game.monsters.some((m) => m.type === 'volcanum'), false);
});
