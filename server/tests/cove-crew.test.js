import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsterView } from '../protocol.js';
import { STATS, createMonsters } from '../content.js';
import { monsterHitDamage } from '../../src/data/combatStats.js';
import { FEL_BOLT, felBoltMs } from '../../src/data/orcWarband.js';
import { PIRATE_COVE as V, coveCrew, coveGuardId } from '../../src/data/pirateCove.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** Blacktide Cove on World 1: the crews of its caves fall and return together, and the gunners shoot from range. */

const crewOf = (n) => {
  const ids = new Set(coveCrew(n).map(coveGuardId));
  return createMonsters().filter((m) => ids.has(m.id));
};

test('each cave\'s guards share a crew, and the beach\'s drowned belong to none', () => {
  const all = createMonsters();
  for (const n of [1, 2, 3, 4]) {
    const crew = crewOf(n);
    assert.equal(crew.length, coveCrew(n).length);
    for (const m of crew) {
      assert.equal(m.crew, `cove${n}`);
      assert.equal(m.respawn, V.crewRespawn);
    }
  }
  for (const i of coveCrew(0)) assert.equal(all.find((m) => m.id === coveGuardId(i)).crew, undefined);
  assert.equal(all.find((m) => m.type === 'pirateking').crew, undefined, 'the King answers to nobody');
});

test('a crew returns together: nobody while a crewmate stands, all of them once the last one is due', async (t) => {
  let clock = 1_000_000;
  const crew = crewOf(1);
  const other = crewOf(2)[0];
  const srv = await startWorld({ monsters: [...crew, other], now: () => clock });
  // Closed whether or not a check below fails: an open World keeps the test run from ending.
  t.after(() => srv.close());
  const fell = (m, at) => Object.assign(m, { dead: true, hp: 0, respawnAt: at + m.respawn * 1000 });
  const [a, b, ...rest] = crew;
  fell(a, clock);
  clock += V.crewRespawn * 1000 + 5000;
  await srv.world.combatLoot.tick();
  assert.equal(a.dead, true, 'the first to fall does not walk back in while the fight goes on');
  // The rest fall one by one; the last of them a minute later.
  fell(b, clock);
  for (const m of rest) fell(m, clock + 60_000);
  clock += 60_000;
  const due = clock + V.crewRespawn * 1000;
  clock = due - 1000;
  await srv.world.combatLoot.tick();
  assert.ok(crew.every((m) => m.dead), 'the cave stays clear for the whole wait after the last of them fell');
  clock = due;
  await srv.world.combatLoot.tick();
  assert.ok(crew.every((m) => !m.dead && m.hp === m.maxHp), 'and then they all stand again at once');
  assert.ok(crew.every((m) => m.x === m.homeX && m.z === m.homeZ), 'at their posts');
  // Another cave's crew is its own affair.
  fell(other, clock);
  fell(a, clock);
  clock += V.crewRespawn * 1000;
  await srv.world.combatLoot.tick();
  assert.equal(other.dead, false, 'a crew of one (here) returns when it is due');
  assert.equal(a.dead, true);
  // A fight that was walked away from: the fallen return after a long wait, so no cave is left half empty for ever.
  clock += 239_000;
  await srv.world.combatLoot.tick();
  assert.equal(a.dead, true);
  clock += 1000;
  await srv.world.combatLoot.tick();
  assert.equal(a.dead, false);
});

/** Runs World 1 until a gunner of the Powder Store fires at a hunter seven strides off. */
async function untilShot(t) {
  let clock = 10_000;
  const monster = crewOf(1).find((m) => m.type === 'gunner');
  const srv = await startWorld({ monsters: [monster], now: () => clock });
  const ws = await open(srv.url);
  t.after(async () => { ws.close(); await srv.close(); });
  const you = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(you.you.id);
  // Toward the middle of the cave from the gunner's post: open floor all the way.
  const cave = V.caves[0];
  const dx = V.ox + cave.x - monster.x;
  const dz = V.oz + cave.z - monster.z;
  const d = Math.hypot(dx, dz);
  Object.assign(hunter, { x: monster.x + (dx / d) * 7, y: monster.y, z: monster.z + (dz / d) * 7, hp: 400, zone: 'cave' });
  for (let i = 0; i < 80 && monster.state !== 'attack'; i++) {
    clock += 100;
    srv.world.tickUncontrolledMonsters(clock);
  }
  return { srv, ws, monster, hunter, side: [-dz / d, dx / d], tick: (ms) => { clock += ms; srv.world.tickUncontrolledMonsters(clock); } };
}

test('a Blacktide Gunner fires from range, every screen is told where, and the ball strikes a hunter still in its path', async (t) => {
  const { monster, hunter, tick } = await untilShot(t);
  assert.equal(monster.state, 'attack', 'it fires without closing to melee');
  const gap = Math.hypot(monster.x - hunter.x, monster.z - hunter.z);
  assert.ok(gap > FEL_BOLT.near - 0.5, 'it kept its distance');
  assert.deepEqual(monsterView(monster).aim.map((v) => Math.round(v * 100)), [hunter.x, hunter.y + 1, hunter.z].map((v) => Math.round(v * 100)));
  assert.equal(hunter.hp, 400, 'the ball is still in the air');
  tick(felBoltMs(gap) + 20);
  assert.equal(hunter.hp, 400 - monsterHitDamage(STATS.gunner.dmg, STATS.gunner.level));
});

test('a hunter who steps off the line of a gunner\'s shot is not struck', async (t) => {
  const { monster, hunter, side, tick } = await untilShot(t);
  assert.equal(monster.state, 'attack');
  hunter.x += side[0] * (FEL_BOLT.width + 1.5);
  hunter.z += side[1] * (FEL_BOLT.width + 1.5);
  tick(felBoltMs(9) + 50);
  assert.equal(hunter.hp, 400);
  assert.equal(monster.felBolt, null);
});
