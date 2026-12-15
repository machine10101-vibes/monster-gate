import assert from 'node:assert/strict';
import { test } from 'node:test';
import { xpForLevel } from '../../src/data/gathering.js';
import { nodeView } from '../protocol.js';
import { collect, hello, open, startWorld } from './lib/helpers.js';

/** World 1 rolls once when a mined ore rock grows back: everyone sees the same silver or gold deposit. */
test('a mined rock above copper grows back as gold, silver or its own ore by one World 1 roll', async () => {
  let clock = 1_765_000_000_000;
  const srv = await startWorld({ now: () => clock });
  try {
    const nodes = [...srv.world.byNode.values()];
    const iron = nodes.find((n) => n.type === 'iron');
    const copper = nodes.find((n) => n.type === 'copper');
    const coal = nodes.find((n) => n.type === 'coal');
    assert.equal(iron.home, 'iron');
    assert.equal(copper.home, 'copper');
    assert.equal(nodeView(iron).home, 'iron');
    const regrow = (n, roll) => {
      srv.world.depositRandom = () => roll;
      n.ready = false;
      n.respawnAt = clock - 1;
      srv.world.tick();
      assert.equal(n.ready, true);
    };
    regrow(iron, 0.005);
    assert.equal(iron.type, 'gold');
    assert.equal(nodeView(iron).type, 'gold');
    assert.equal(nodeView(iron).home, 'iron');
    // Mined again, the gold deposit grows back by the same roll from iron.
    regrow(iron, 0.02);
    assert.equal(iron.type, 'silver');
    regrow(iron, 0.5);
    assert.equal(iron.type, 'iron');
    // Copper and coal never turn.
    regrow(copper, 0);
    assert.equal(copper.type, 'copper');
    regrow(coal, 0);
    assert.equal(coal.type, 'coal');
    // Higher ores turn as well.
    for (const type of ['mithril', 'adamite', 'titanium', 'platinum', 'rune', 'dragonite']) {
      const n = nodes.find((x) => x.home === type);
      if (!n) continue;
      regrow(n, 0.015);
      assert.equal(n.type, 'silver', `${type} can grow back as silver`);
      regrow(n, 0.9);
      assert.equal(n.type, type);
    }
  } finally {
    await srv.close();
  }
});

test('upgraded armor evades a monster blow on World 1, 1% a step on the pieces worn', async () => {
  const clock = 1_765_000_000_000;
  const srv = await startWorld({ now: () => clock });
  const a = await open(srv.url);
  const frames = [];
  collect(a, frames);
  try {
    const w = await hello(a, 'ann', { name: 'Ann' });
    const ann = srv.world.players.get(w.you.id);
    const monster = { id: 'm-test', type: 'wolf', dmg: 6 };
    Object.assign(ann, { hp: 100, maxHp: 100, combatArmor: { chest: 'ironchest', helm: 'ironhelm' }, combatUpgrades: { ironchest: 3, ironhelm: 2 }, strengthXp: xpForLevel(4) });
    // 5% evade: a roll under it misses.
    srv.world.evadeRandom = () => 0.049;
    srv.world.hurtByMonster(monster, ann, 6, clock + 100);
    assert.equal(ann.hp, 100, 'the blow was evaded');
    await new Promise((r) => setTimeout(r, 60));
    const hit = frames.filter((f) => f.type === 'monster_hit').at(-1);
    assert.equal(hit?.evaded, true);
    assert.equal(hit?.damage, 0);
    srv.world.evadeRandom = () => 0.05;
    srv.world.hurtByMonster(monster, ann, 6, clock + 200);
    assert.ok(ann.hp < 100, 'a roll at the chance lands');
    // No upgrades: no evade roll at all.
    const hp = ann.hp;
    ann.combatUpgrades = {};
    srv.world.evadeRandom = () => { throw new Error('no roll without upgrades'); };
    srv.world.hurtByMonster(monster, ann, 6, clock + 300);
    assert.ok(ann.hp < hp);
  } finally {
    a.close();
    await srv.close();
  }
});
