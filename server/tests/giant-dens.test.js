import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsterView } from '../protocol.js';
import { STATS, createMonsters } from '../content.js';
import { monsterHitDamage } from '../../src/data/combatStats.js';
import { FEL_BOLT, felBoltMs } from '../../src/data/orcWarband.js';
import { casDenCell } from '../../src/data/casindoraDens.js';
import { FOLD, CYCLOPS_KING, CYCLOPS_KING_RING, CYCLOPS_KING_SKILLS, FOLD_CREW_RESPAWN } from '../../src/data/cyclopsKing.js';
import { DEEP, MAGMA_LORD, MAGMA_LORD_RING, MAGMA_LORD_SKILLS, EMBER_CREW_RESPAWN } from '../../src/data/magmaLord.js';
import { PIT, PIT_TYRANT, PIT_TYRANT_RING, PIT_TYRANT_SKILLS, HELL_CREW_RESPAWN } from '../../src/data/pitTyrant.js';
import { TOMB, GREAT_SPHINX, GREAT_SPHINX_RING, GREAT_SPHINX_SKILLS, TOMB_CREW_RESPAWN } from '../../src/data/greatSphinx.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** The Titan's Fold, the Emberdeep, the Hellmaw and the Tomb of Riddles on World 1: each hall's crew fall and return together, the throwers strike from range, and the bosses fight. */

const DENS = [
  { key: 'titanfold', kit: FOLD, boss: 'cyclopsking', bossKit: CYCLOPS_KING, ring: CYCLOPS_KING_RING, skills: CYCLOPS_KING_SKILLS, rage: 'gaze', shooter: 'cyclopshurler', mini: 'stoneseer', respawn: FOLD_CREW_RESPAWN },
  { key: 'emberdeep', kit: DEEP, boss: 'magmalord', bossKit: MAGMA_LORD, ring: MAGMA_LORD_RING, skills: MAGMA_LORD_SKILLS, rage: 'firestorm', shooter: 'embercaster', mini: 'flamecaller', respawn: EMBER_CREW_RESPAWN },
  { key: 'hellmaw', kit: PIT, boss: 'pittyrant', bossKit: PIT_TYRANT, ring: PIT_TYRANT_RING, skills: PIT_TYRANT_SKILLS, rage: 'hellbreath', shooter: 'hellcaller', mini: 'chainwarden', respawn: HELL_CREW_RESPAWN },
  { key: 'riddletomb', kit: TOMB, boss: 'greatsphinx', bossKit: GREAT_SPHINX, ring: GREAT_SPHINX_RING, skills: GREAT_SPHINX_SKILLS, rage: 'sungaze', shooter: 'embalmer', mini: 'sunvizier', respawn: TOMB_CREW_RESPAWN },
];

for (const D of DENS) {
  const crewOf = (n) => {
    const ids = new Set(D.kit.crew(n).map(D.kit.guardId));
    return createMonsters().filter((m) => ids.has(m.id));
  };

  test(`${D.key}: a hall's crew return together, nobody while one of them stands`, async (t) => {
    let clock = 1_000_000;
    const crew = crewOf(3);
    const srv = await startWorld({ monsters: crew, now: () => clock });
    t.after(() => srv.close());
    const fell = (m, at) => Object.assign(m, { dead: true, hp: 0, respawnAt: at + m.respawn * 1000 });
    const [a, ...rest] = crew;
    fell(a, clock);
    clock += D.respawn * 1000 + 5000;
    await srv.world.combatLoot.tick();
    assert.equal(a.dead, true, 'the first to fall does not walk back in while the fight goes on');
    for (const m of rest) fell(m, clock);
    const due = clock + D.respawn * 1000;
    clock = due - 1000;
    await srv.world.combatLoot.tick();
    assert.ok(crew.every((m) => m.dead), 'the hall stays clear for the whole wait');
    clock = due;
    await srv.world.combatLoot.tick();
    assert.ok(crew.every((m) => !m.dead && m.hp === m.maxHp), 'and then they all stand again at once');
    assert.ok(crew.some((m) => m.type === D.mini), 'their keeper with them');
  });

  test(`${D.key}: a ${D.shooter} strikes from range down a line, and a hunter still on it is hit`, async (t) => {
    let clock = 10_000;
    const monster = crewOf(1).find((m) => m.type === D.shooter);
    const srv = await startWorld({ monsters: [monster], now: () => clock });
    const ws = await open(srv.url);
    t.after(async () => { ws.close(); await srv.close(); });
    const you = await hello(ws, 'ann', { name: 'Ann' });
    const hunter = srv.world.players.get(you.you.id);
    Object.assign(hunter, { x: monster.x, y: monster.y, z: monster.z + 7, hp: 4000, maxHp: 4000, zone: 'cave' });
    assert.ok(casDenCell(hunter.x, hunter.z)?.open, 'the hunter stands on open floor');
    for (let i = 0; i < 80 && monster.state !== 'attack'; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
    }
    assert.equal(monster.state, 'attack', 'it throws without closing to melee');
    const gap = Math.hypot(monster.x - hunter.x, monster.z - hunter.z);
    assert.ok(gap > FEL_BOLT.near - 0.5, 'it kept its distance');
    assert.ok(monsterView(monster).aim, 'every screen is told where');
    assert.equal(hunter.hp, 4000, 'the throw is still in the air');
    clock += felBoltMs(gap) + 20;
    srv.world.tickUncontrolledMonsters(clock);
    assert.equal(hunter.hp, 4000 - monsterHitDamage(STATS[D.shooter].dmg, STATS[D.shooter].level));
  });

  test(`${D.key}: the ${D.boss} fights with attacks of his own, inside his ring, and every screen is sent his state`, async (t) => {
    let clock = 10_000;
    const boss = createMonsters().find((m) => m.type === D.boss);
    const srv = await startWorld({ monsters: [boss], now: () => clock });
    const ws = await open(srv.url);
    t.after(async () => { ws.close(); await srv.close(); });
    const you = await hello(ws, 'ann', { name: 'Ann' });
    const hunter = srv.world.players.get(you.you.id);
    Object.assign(hunter, { x: boss.x, y: boss.y, z: boss.z + 5, hp: 1000000, maxHp: 1000000, zone: 'cave' });
    const seen = new Set();
    for (let i = 0; i < 600; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      if (D.bossKit.states.has(boss.state)) seen.add(monsterView(boss).state);
      assert.ok(Math.hypot(boss.x - D.ring.x, boss.z - D.ring.z) <= D.ring.r, 'he keeps to his ring');
      assert.ok(casDenCell(boss.x, boss.z)?.open, 'on open floor');
    }
    const strikes = [...seen].filter((s) => D.skills[s]);
    assert.ok(strikes.length >= 2, `in a minute he struck with ${strikes.join(', ') || 'nothing'}`);
    assert.ok(!seen.has(D.rage) && !seen.has(`${D.rage}wind`), 'his rage attack waits until he is hurt');
    assert.ok(hunter.hp < 1000000, 'and the hunter standing in front of him was hit');
    // Hurt past half, the rage attack joins the rest.
    boss.hp = Math.floor(boss.maxHp * 0.4);
    for (let i = 0; i < 1800 && !seen.has(D.rage); i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      if (D.bossKit.states.has(boss.state)) seen.add(boss.state);
    }
    assert.ok(seen.has(D.rage), `enraged, he uses ${D.rage}`);
  });
}
