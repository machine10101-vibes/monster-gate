import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsterView } from '../protocol.js';
import { STATS, createMonsters } from '../content.js';
import { monsterHitDamage } from '../../src/data/combatStats.js';
import { FEL_BOLT, felBoltMs } from '../../src/data/orcWarband.js';
import { DAWN_THRONE, HELL_THRONE, THRONE_CREW_RESPAWN } from '../../src/data/throneHalls.js';
import { THRONE_KITS, THRONE_STATES } from '../../src/data/throneLords.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** The two throne instances on World 1: each company falls and returns together, the casters strike from range, and both lords fight. */

const KEEPS = [
  { V: DAWN_THRONE, caster: 'holylightbearer', marshal: 'dawnmarshal', rage: 'dawnfall' },
  { V: HELL_THRONE, caster: 'demonhellcaster', marshal: 'hellmarshal', rage: 'nightfall' },
];

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

for (const { V, caster, marshal, rage } of KEEPS) {
  const crewOf = (n) => {
    const ids = new Set(V.crew(n).map(V.guardId));
    return createMonsters().filter((m) => ids.has(m.id));
  };

  test(`${V.kind}: a company returns together, nobody while one of them stands`, async (t) => {
    let clock = 1_000_000;
    const crew = crewOf(3);
    const srv = await startWorld({ monsters: crew, now: () => clock });
    t.after(() => srv.close());
    const fell = (m, at) => Object.assign(m, { dead: true, hp: 0, respawnAt: at + m.respawn * 1000 });
    const [a, ...rest] = crew;
    fell(a, clock);
    clock += THRONE_CREW_RESPAWN * 1000 + 5000;
    await srv.world.combatLoot.tick();
    assert.equal(a.dead, true, 'the first to fall does not walk back in while the fight goes on');
    for (const m of rest) fell(m, clock);
    const due = clock + THRONE_CREW_RESPAWN * 1000;
    clock = due - 1000;
    await srv.world.combatLoot.tick();
    assert.ok(crew.every((m) => m.dead), 'the hall stays clear for the whole wait');
    clock = due;
    await srv.world.combatLoot.tick();
    assert.ok(crew.every((m) => !m.dead && m.hp === m.maxHp && m.x === m.homeX && m.z === m.homeZ), 'and then they all stand at their posts again');
    assert.ok(crew.some((m) => m.type === marshal), 'their marshal with them');
  });

  for (const stepsOff of [false, true]) {
    test(`${V.kind}: a ${caster} strikes from range, and ${stepsOff ? 'a hunter who steps off the line is missed' : 'a hunter still on the line is hit'}`, async (t) => {
      let clock = 10_000;
      const monster = crewOf(1).find((m) => m.type === caster);
      const srv = await startWorld({ monsters: [monster], now: () => clock });
      const ws = await open(srv.url);
      t.after(async () => { ws.close(); await srv.close(); });
      const you = await hello(ws, 'ann', { name: 'Ann' });
      const hunter = srv.world.players.get(you.you.id);
      Object.assign(hunter, { x: monster.x, y: monster.y, z: monster.z + 7, hp: 4000, maxHp: 4000, zone: 'cave' });
      assert.equal(V.floorAt(hunter.x, hunter.z), V.floor, 'the hunter stands on open floor');
      for (let i = 0; i < 80 && monster.state !== 'attack'; i++) {
        clock += 100;
        srv.world.tickUncontrolledMonsters(clock);
      }
      assert.equal(monster.state, 'attack', 'it strikes without closing to melee');
      const gap = Math.hypot(monster.x - hunter.x, monster.z - hunter.z);
      assert.ok(gap > FEL_BOLT.near - 0.5);
      assert.deepEqual(monsterView(monster).aim.map((v) => Math.round(v * 100)), [hunter.x, hunter.y + 1, hunter.z].map((v) => Math.round(v * 100)), 'every screen is told where');
      assert.equal(hunter.hp, 4000, 'the bolt is still in the air');
      if (stepsOff) hunter.x += FEL_BOLT.width + 1.5;
      clock += felBoltMs(gap) + 50;
      srv.world.tickUncontrolledMonsters(clock);
      assert.equal(hunter.hp, 4000 - (stepsOff ? 0 : monsterHitDamage(STATS[caster].dmg, STATS[caster].level)));
    });
  }

  test(`${V.kind}: its lord meets a hunter with his own attacks, and every screen is sent each one`, async (t) => {
    // He picks each attack by a roll. The same rolls every time, or once in a few thousand runs the one waited for never comes up.
    t.mock.method(Math, 'random', seeded(7));
    let clock = 10_000;
    const lord = createMonsters().find((m) => m.id === V.bossId);
    const kit = THRONE_KITS[V.boss];
    const srv = await startWorld({ monsters: [lord], now: () => clock });
    const ws = await open(srv.url);
    t.after(async () => { ws.close(); await srv.close(); });
    const you = await hello(ws, 'ann', { name: 'Ann' });
    const hunter = srv.world.players.get(you.you.id);
    Object.assign(hunter, { x: lord.x, y: lord.y, z: lord.z + 6, hp: 1e6, maxHp: 1e6, zone: 'cave' });
    const watch = (hp) => {
      const seen = new Set();
      for (let i = 0; i < 900; i++) {
        clock += 100;
        lord.hp = hp;
        srv.world.tickUncontrolledMonsters(clock);
        if (THRONE_STATES.has(lord.state)) seen.add(monsterView(lord).state);
        assert.ok(Math.hypot(lord.x - V.ring.x, lord.z - V.ring.z) <= V.ring.r, 'he keeps to his ring');
      }
      return seen;
    };
    const calm = watch(lord.maxHp);
    assert.ok([...calm].filter((s) => kit.skills[s]).length >= 2, `he struck with ${[...calm].join(', ')}`);
    assert.ok(!calm.has(rage) && !calm.has(`${rage}wind`), `no ${rage} while he is unhurt`);
    assert.ok(hunter.hp < 1e6, 'and the hunter in front of him was hit');
    assert.ok(watch(Math.floor(lord.maxHp * 0.2)).has(rage), `${rage} once he is badly hurt`);
  });
}
