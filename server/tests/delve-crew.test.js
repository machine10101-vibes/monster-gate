import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsterView } from '../protocol.js';
import { STATS, createMonsters } from '../content.js';
import { monsterHitDamage } from '../../src/data/combatStats.js';
import { FEL_BOLT, felBoltMs } from '../../src/data/orcWarband.js';
import { casDenCell } from '../../src/data/casindoraDens.js';
import { BLACK_ROCK_RING, BLACK_ROCK_SKILLS, BLACK_ROCK_STATES, DELVE_CREW_RESPAWN, delveCrew, delveGuardId, delvePosts } from '../../src/data/blackRock.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** The Blackrock Delve on World 1: each hall's garrison fall and return together, the arbalests shoot from range, and the King fights. */

const crewOf = (n) => {
  const ids = new Set(delveCrew(n).map(delveGuardId));
  return createMonsters().filter((m) => ids.has(m.id));
};

test('each hall\'s garrison share a crew, and the King belongs to none', () => {
  const all = createMonsters();
  for (const n of [1, 2, 3]) {
    const crew = crewOf(n);
    assert.equal(crew.length, delveCrew(n).length);
    for (const m of crew) {
      assert.equal(m.crew, `blackdelve${n}`);
      assert.equal(m.respawn, DELVE_CREW_RESPAWN);
    }
  }
  assert.equal(all.find((m) => m.type === 'blackrockking').crew, undefined);
  assert.equal(all.filter((m) => String(m.crew || '').startsWith('blackdelve')).length, delvePosts().length - 1);
  // The other Casindora instances keep their own ways: no crew was put on them.
  assert.equal(all.filter((m) => /^(deeps|sewers|deepmine)_/.test(m.id) && m.crew).length, 0);
});

test('a hall\'s garrison return together: nobody while one of them stands, all of them once the last one is due', async (t) => {
  let clock = 1_000_000;
  const crew = crewOf(3);
  const srv = await startWorld({ monsters: crew, now: () => clock });
  // Closed whether or not a check below fails: an open World keeps the test run from ending.
  t.after(() => srv.close());
  const fell = (m, at) => Object.assign(m, { dead: true, hp: 0, respawnAt: at + m.respawn * 1000 });
  const [a, ...rest] = crew;
  fell(a, clock);
  clock += DELVE_CREW_RESPAWN * 1000 + 5000;
  await srv.world.combatLoot.tick();
  assert.equal(a.dead, true, 'the first to fall does not walk back in while the fight goes on');
  for (const m of rest) fell(m, clock);
  const due = clock + DELVE_CREW_RESPAWN * 1000;
  clock = due - 1000;
  await srv.world.combatLoot.tick();
  assert.ok(crew.every((m) => m.dead), 'the hall stays clear for the whole wait after the last of them fell');
  clock = due;
  await srv.world.combatLoot.tick();
  assert.ok(crew.every((m) => !m.dead && m.hp === m.maxHp), 'and then they all stand again at once');
  assert.ok(crew.every((m) => m.x === m.homeX && m.z === m.homeZ), 'at their posts');
  assert.ok(crew.some((m) => m.type === 'slagmaster'), 'the Slagmaster with them');
});

/** Runs World 1 until an arbalest of the Outer Watch shoots at a hunter seven strides off. */
async function untilShot(t) {
  let clock = 10_000;
  const monster = crewOf(1).find((m) => m.type === 'darkdwarfbolt');
  const srv = await startWorld({ monsters: [monster], now: () => clock });
  const ws = await open(srv.url);
  t.after(async () => { ws.close(); await srv.close(); });
  const you = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(you.you.id);
  // Down the hall from the arbalest's post, toward the way in.
  Object.assign(hunter, { x: monster.x, y: monster.y, z: monster.z + 7, hp: 400, zone: 'cave' });
  assert.ok(casDenCell(hunter.x, hunter.z)?.open, 'the hunter stands on open floor');
  for (let i = 0; i < 80 && monster.state !== 'attack'; i++) {
    clock += 100;
    srv.world.tickUncontrolledMonsters(clock);
  }
  return { srv, monster, hunter, tick: (ms) => { clock += ms; srv.world.tickUncontrolledMonsters(clock); } };
}

test('a Blackrock Arbalest shoots from range, every screen is told where, and the bolt strikes a hunter still in its path', async (t) => {
  const { monster, hunter, tick } = await untilShot(t);
  assert.equal(monster.state, 'attack', 'it shoots without closing to melee');
  const gap = Math.hypot(monster.x - hunter.x, monster.z - hunter.z);
  assert.ok(gap > FEL_BOLT.near - 0.5, 'it kept its distance');
  assert.deepEqual(monsterView(monster).aim.map((v) => Math.round(v * 100)), [hunter.x, hunter.y + 1, hunter.z].map((v) => Math.round(v * 100)));
  assert.equal(hunter.hp, 400, 'the bolt is still in the air');
  tick(felBoltMs(gap) + 20);
  assert.equal(hunter.hp, 400 - monsterHitDamage(STATS.darkdwarfbolt.dmg, STATS.darkdwarfbolt.level));
});

test('a hunter who steps off the line of an arbalest\'s bolt is not struck', async (t) => {
  const { monster, hunter, tick } = await untilShot(t);
  assert.equal(monster.state, 'attack');
  hunter.x += FEL_BOLT.width + 1.5;
  tick(felBoltMs(9) + 50);
  assert.equal(hunter.hp, 400);
  assert.equal(monster.felBolt, null);
});

test('Black Rock meets a hunter in his hall with attacks of his own, and every screen is sent his state', async (t) => {
  let clock = 10_000;
  const king = createMonsters().find((m) => m.type === 'blackrockking');
  const srv = await startWorld({ monsters: [king], now: () => clock });
  const ws = await open(srv.url);
  t.after(async () => { ws.close(); await srv.close(); });
  const you = await hello(ws, 'ann', { name: 'Ann' });
  const hunter = srv.world.players.get(you.you.id);
  Object.assign(hunter, { x: king.x, y: king.y, z: king.z + 5, hp: 100000, maxHp: 100000, zone: 'cave' });
  const seen = new Set();
  for (let i = 0; i < 600; i++) {
    clock += 100;
    srv.world.tickUncontrolledMonsters(clock);
    if (BLACK_ROCK_STATES.has(king.state)) seen.add(monsterView(king).state);
    assert.ok(Math.hypot(king.x - BLACK_ROCK_RING.x, king.z - BLACK_ROCK_RING.z) <= BLACK_ROCK_RING.r, 'he keeps to his ring');
    assert.ok(casDenCell(king.x, king.z)?.open, 'on open floor');
  }
  const strikes = [...seen].filter((s) => BLACK_ROCK_SKILLS[s]);
  assert.ok(strikes.length >= 2, `in a minute he struck with ${strikes.join(', ') || 'nothing'}`);
  assert.ok(!seen.has('fissures') && !seen.has('fissureswind'), 'the floor does not split while he is unhurt');
  assert.ok(hunter.hp < 100000, 'and the hunter standing in front of him was hit');
});
