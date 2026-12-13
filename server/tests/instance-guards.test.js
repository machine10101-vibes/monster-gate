import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMonsters } from '../content.js';
import { DARKSYCLE_DEN, darksycleFloorAt } from '../../src/data/darksycleDen.js';
import { TIDE_DEN, onTideGround } from '../../src/data/tideDen.js';
import { hello, open, startWorld } from './lib/helpers.js';

/** Run the server's own monster steps (no browser steering) with one hunter standing at (x, z). */
async function chase(monster, hunter, check, { ticks = 90, moveTo = null } = {}) {
  let clock = 50_000;
  const srv = await startWorld({ monsters: [monster], now: () => clock });
  const a = await open(srv.url);
  try {
    const helloMsg = await hello(a, 'ann', { name: 'Ann' });
    const ann = srv.world.players.get(helloMsg.you.id);
    // Hardy enough that no bite ends the chase.
    Object.assign(ann, { x: hunter.x, z: hunter.z, y: monster.y, hp: 1e9, maxHp: 1e9, zone: 'cave' });
    const x0 = monster.x;
    const z0 = monster.z;
    for (let i = 0; i < ticks; i++) {
      clock += 100;
      srv.world.tickUncontrolledMonsters(clock);
      check(monster, i);
    }
    const moved = Math.hypot(monster.x - x0, monster.z - z0);
    if (moveTo) {
      Object.assign(ann, moveTo);
      for (let i = 0; i < ticks; i++) {
        clock += 100;
        srv.world.tickUncontrolledMonsters(clock);
        check(monster, ticks + i);
      }
    }
    return moved;
  } finally {
    a.close();
    await srv.close();
  }
}

test('a Gate Wraith of the Darksycle brood chases a hunter across the cave floor, and not into its wall', async () => {
  const wraith = { ...createMonsters().find((m) => m.id === 'darkbrood_wraith_0'), state: 'idle' };
  const floorCheck = (m, i) => {
    const h = darksycleFloorAt(m.x, m.z);
    assert.notEqual(h, null, `step ${i} at ${m.x.toFixed(2)},${m.z.toFixed(2)} is on the cave floor`);
    assert.equal(m.y, h);
  };
  // The hunter stands a few steps east; then out past the west wall, so the straight way to them is through rock.
  const moved = await chase(wraith, { x: wraith.x + 6, z: wraith.z }, floorCheck, { moveTo: { x: DARKSYCLE_DEN.ox - 1, z: wraith.z } });
  assert.ok(moved > 1, `the wraith came for the hunter (${moved.toFixed(2)} m)`);
});

test('a Shellscuttler in the Drowned Grotto chases along the trail and never steps into the water', async () => {
  const crab = { ...createMonsters().find((m) => m.id === 'tidescuttler_1'), state: 'idle' };
  const dry = (m, i) => {
    assert.ok(onTideGround(m.x, m.z), `step ${i} at ${m.x.toFixed(2)},${m.z.toFixed(2)} is on the trail`);
    assert.equal(m.y, TIDE_DEN.floor);
  };
  // First a hunter up the trail; then one across the water, in a straight line through it.
  let across = null;
  for (let d = 1; d < 14 && !across; d += 0.5) if (!onTideGround(crab.x + d, crab.z)) across = { x: crab.x + d + 6, z: crab.z };
  const moved = await chase(crab, { x: crab.x + 2, z: crab.z + 6 }, dry, { moveTo: across });
  assert.ok(moved > 1, `the Shellscuttler came for the hunter (${moved.toFixed(2)} m)`);
});
