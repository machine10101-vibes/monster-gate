import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsterView } from '../protocol.js';
import { STATS, createMonsters } from '../content.js';
import { monsterHitDamage } from '../../src/data/combatStats.js';
import { FEL_BOLT, felBoltMs } from '../../src/data/orcWarband.js';
import { SUNLESS_COURT as V, courtCrew, courtGuardId } from '../../src/data/sunlessCourt.js';
import { DARK_PRINCE_SKILLS, DARK_PRINCE_STATES } from '../../src/data/darkPrince.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** The Sunless Court on World 1: the guard of each hall fall and return together, the hexers throw from range, and the Prince fights. */

const crewOf = (n) => {
  const ids = new Set(courtCrew(n).map(courtGuardId));
  return createMonsters().filter((m) => ids.has(m.id));
};

test('each hall\'s guard share a crew, and the Prince belongs to none', () => {
  const all = createMonsters();
  for (const n of [1, 2, 3]) {
    const crew = crewOf(n);
    assert.equal(crew.length, courtCrew(n).length);
    for (const m of crew) {
      assert.equal(m.crew, `court${n}`);
      assert.equal(m.respawn, V.crewRespawn);
    }
  }
  assert.equal(all.find((m) => m.type === 'darkprince').crew, undefined);
  assert.equal(all.filter((m) => String(m.crew || '').startsWith('court')).length, V.guards.length);
});

test('a hall\'s guard return together: nobody while one of them stands, all of them once the last one is due', async (t) => {
  let clock = 1_000_000;
  const crew = crewOf(3);
  const srv = await startWorld({ monsters: crew, now: () => clock });
  // Closed whether or not a check below fails: an open World keeps the test run from ending.
  t.after(() => srv.close());
  const fell = (m, at) => Object.assign(m, { dead: true, hp: 0, respawnAt: at + m.respawn * 1000 });
  const [a, ...rest] = crew;
  fell(a, clock);
  clock += V.crewRespawn * 1000 + 5000;
  await srv.world.combatLoot.tick();
  assert.equal(a.dead, true, 'the first to fall does not walk back in while the fight goes on');
  for (const m of rest) fell(m, clock);
  const due = clock + V.crewRespawn * 1000;
  clock = due - 1000;
  await srv.world.combatLoot.tick();
  assert.ok(crew.every((m) => m.dead), 'the hall stays clear for the whole wait after the last of them fell');
  clock = due;
  await srv.world.combatLoot.tick();
  assert.ok(crew.every((m) => !m.dead && m.hp === m.maxHp), 'and then they all stand again at once');
  assert.ok(crew.every((m) => m.x === m.homeX && m.z === m.homeZ), 'at their posts');
  assert.ok(crew.some((m) => m.type === 'shadowguard'), 'the Shadowguard with them');
});

/** Runs World 1 until a hexer of the Drowned Gallery throws at a hunter seven strides off. */
async function untilThrown(t) {
  let clock = 10_000;
  const monster = crewOf(1).find((m) => m.type === 'darkelfhexer');
  const srv = await startWorld({ monsters: [monster], now: () => clock });
  const ws = await open(srv.url);
  t.after(async () => { ws.close(); await srv.close(); });
  const you = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(you.you.id);
  // Down the gallery from the hexer's post, toward the entry: open floor between the two rows of columns.
  Object.assign(hunter, { x: monster.x, y: monster.y, z: monster.z + 7, hp: 400, zone: 'cave' });
  for (let i = 0; i < 80 && monster.state !== 'attack'; i++) {
    clock += 100;
    srv.world.tickUncontrolledMonsters(clock);
  }
  return { srv, monster, hunter, tick: (ms) => { clock += ms; srv.world.tickUncontrolledMonsters(clock); } };
}

test('a Sunless Hexer throws from range, every screen is told where, and the bolt strikes a hunter still in its path', async (t) => {
  const { monster, hunter, tick } = await untilThrown(t);
  assert.equal(monster.state, 'attack', 'it throws without closing to melee');
  const gap = Math.hypot(monster.x - hunter.x, monster.z - hunter.z);
  assert.ok(gap > FEL_BOLT.near - 0.5, 'it kept its distance');
  assert.deepEqual(monsterView(monster).aim.map((v) => Math.round(v * 100)), [hunter.x, hunter.y + 1, hunter.z].map((v) => Math.round(v * 100)));
  assert.equal(hunter.hp, 400, 'the bolt is still in the air');
  tick(felBoltMs(gap) + 20);
  assert.equal(hunter.hp, 400 - monsterHitDamage(STATS.darkelfhexer.dmg, STATS.darkelfhexer.level));
});

test('a hunter who steps off the line of a hexer\'s bolt is not struck', async (t) => {
  const { monster, hunter, tick } = await untilThrown(t);
  assert.equal(monster.state, 'attack');
  hunter.x += FEL_BOLT.width + 1.5;
  tick(felBoltMs(9) + 50);
  assert.equal(hunter.hp, 400);
  assert.equal(monster.felBolt, null);
});

test('the Dark Prince meets a hunter in his hall with one of his own attacks, and every screen is sent its state', async (t) => {
  let clock = 10_000;
  const prince = createMonsters().find((m) => m.type === 'darkprince');
  const srv = await startWorld({ monsters: [prince], now: () => clock });
  const ws = await open(srv.url);
  t.after(async () => { ws.close(); await srv.close(); });
  const you = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(you.you.id);
  Object.assign(hunter, { x: prince.x, y: prince.y, z: prince.z + 5, hp: 100000, maxHp: 100000, zone: 'cave' });
  const seen = new Set();
  for (let i = 0; i < 600; i++) {
    clock += 100;
    srv.world.tickUncontrolledMonsters(clock);
    if (DARK_PRINCE_STATES.has(prince.state)) seen.add(monsterView(prince).state);
    assert.ok(Math.hypot(prince.x - V.ring.x, prince.z - V.ring.z) <= V.ring.r, 'he keeps to his ring');
  }
  const strikes = [...seen].filter((s) => DARK_PRINCE_SKILLS[s]);
  assert.ok(strikes.length >= 2, `in a minute he struck with ${strikes.join(', ') || 'nothing'}`);
  assert.ok(!seen.has('nightfall') && !seen.has('nightfallwind'), 'night does not fall while he is unhurt');
  assert.ok(hunter.hp < 100000, 'and the hunter standing in front of him was hit');
});
