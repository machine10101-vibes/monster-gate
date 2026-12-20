import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsterView } from '../protocol.js';
import { STATS } from '../content.js';
import { monsterHitDamage } from '../../src/data/combatStats.js';
import { FEL_BOLT, felBoltMs } from '../../src/data/orcWarband.js';
import { hello, open, startWorld } from './lib/helpers.js';

const warlock = () => ({ id: 'wild_test_orcwarlock_0', type: 'orcwarlock', x: 72, y: 3.2, z: 72, yaw: Math.PI / 2,
  homeX: 72, homeZ: 72, zone: 'Oakhollow', hp: 46, maxHp: 46, level: STATS.orcwarlock.level,
  dmg: STATS.orcwarlock.dmg, speed: STATS.orcwarlock.speed, aggro: STATS.orcwarlock.aggro, respawn: 25, state: 'idle' });

/** Runs World 1 until the warlock lets its bolt go at a hunter 7 lengths off; returns what is needed to go on. */
async function untilThrow(type = 'orcwarlock') {
  let clock = 10_000;
  const monster = { ...warlock(), ...STATS[type], type, id: 'wild_test_' + type + '_0', maxHp: STATS[type].hp };
  const srv = await startWorld({ monsters: [monster], now: () => clock });
  const ws = await open(srv.url);
  const you = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(you.you.id);
  Object.assign(hunter, { x: 79, y: 3.2, z: 72, hp: 40 });
  for (let i = 0; i < 80 && monster.state !== 'attack'; i++) {
    clock += 100;
    srv.world.tickUncontrolledMonsters(clock);
  }
  return { srv, ws, monster, hunter, tick: (ms) => { clock += ms; srv.world.tickUncontrolledMonsters(clock); } };
}

test('the Orc Warlock throws its fel bolt from range, and every screen is told where it was aimed', async () => {
  const { srv, ws, monster, hunter, tick } = await untilThrow();
  assert.equal(monster.state, 'attack', 'it casts from bolt range without closing to melee');
  assert.ok(Math.hypot(monster.x - 79, monster.z - 72) > 2.5 + 0.7, 'it stayed out of melee reach');
  assert.deepEqual(monster.aim, [79, 4.2, 72]);
  assert.deepEqual(monsterView(monster).aim, [79, 4.2, 72]);
  assert.equal(hunter.hp, 40, 'the bolt is still in the air when it is thrown');
  // It lands after the flight the screens draw (felBoltMs) and strikes the hunter who stayed in its path.
  tick(felBoltMs(Math.hypot(79 - monster.x, 72 - monster.z)) + 20);
  assert.equal(hunter.hp, 40 - monsterHitDamage(STATS.orcwarlock.dmg, STATS.orcwarlock.level));
  tick(FEL_BOLT.releaseMs + 20);
  assert.equal(monster.state, 'recover');
  assert.equal(monsterView(monster).aim, undefined, 'the aim goes once the throw is over');
  ws.close(); await srv.close();
});

test('a hunter who steps out of the fel bolt\'s path is not struck', async () => {
  const { srv, ws, monster, hunter, tick } = await untilThrow();
  assert.equal(monster.state, 'attack');
  hunter.z += FEL_BOLT.width + 1.5;
  tick(felBoltMs(9) + 50);
  assert.equal(hunter.hp, 40);
  assert.equal(monster.felBolt, null);
  ws.close(); await srv.close();
});

test('the camps hold warriors and warlocks among the scouts, and World 1 knows both', async () => {
  const { OVERWORLD_POSTS } = await import('../overworld-posts.js');
  const { ROAM_SPOTS } = await import('../roam-spots.js');
  for (const region of ['brookside', 'cas-ashfang', 'cas-emberjaw', 'cas-sandtusk']) {
    const posts = OVERWORLD_POSTS[region];
    const types = posts.map((p) => p[0]);
    for (const type of ['orcscout', 'orcwarrior', 'orcwarlock']) assert.ok(types.includes(type), `${region} has an ${type}`);
    posts.forEach(([type], i) => { if (type === 'orcwarrior' || type === 'orcwarlock') assert.ok(ROAM_SPOTS[`wild_${region}_${type}_${i}`], `${region} ${type} ${i} has roam spots`); });
  }
  for (const type of ['orcwarrior', 'orcwarlock']) assert.ok(STATS[type].level > STATS.orcscout.level && STATS[type].hp > STATS.orcscout.hp);
});

test('Casindora raiders have roaming posts and ranged fire can be dodged', async () => {
  const { OVERWORLD_POSTS } = await import('../overworld-posts.js');
  const { ROAM_SPOTS } = await import('../roam-spots.js');
  for (const camp of ['cas-ashfang', 'cas-emberjaw', 'cas-sandtusk']) {
    const guard = camp === 'cas-emberjaw' ? 'darkelfmage' : 'darkdwarfwarrior';
    for (const type of [guard, 'darkelfscout', 'darkdwarfcannoneer', 'darkelfrogue', 'darkdwarfhunter']) {
      const i = OVERWORLD_POSTS[camp].findIndex(post => post[0] === type);
      assert.ok(i >= 0);
      // Emberjaw's two central sentries have no sampled patrol routes.
      if (camp === 'cas-emberjaw' && (type === 'darkelfrogue' || type === 'darkdwarfhunter')) continue;
      assert.ok(ROAM_SPOTS['wild_' + camp + '_' + type + '_' + i]);
    }
  }
  for (const ranged of ['darkdwarfcannoneer', 'darkdwarfhunter', 'darkelfmage']) for (const dodge of [true, false]) {
    const { srv, ws, monster, hunter, tick } = await untilThrow(ranged);
    try {
      assert.deepEqual(monsterView(monster).aim, [79, 4.2, 72]);
      if (dodge) hunter.z += 4;
      tick(felBoltMs(9) + 50);
      assert.equal(hunter.hp, dodge ? 40 : 40 - monsterHitDamage(monster.dmg, monster.level));
    } finally {
      ws.close();
      await srv.close();
    }
  }
});
