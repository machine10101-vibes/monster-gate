import assert from 'node:assert/strict';
import test from 'node:test';
import { createMonsters } from '../server/content.js';
import { canStand, clearWalk, denFloor, findWay } from '../server/denPaths.js';
import { World } from '../server/world.js';
import { CAS_DENS, denPosts } from '../src/data/casindoraDens.js';
import { finderInstance, finderLevel } from '../src/data/groupFinder.js';
import { RAT, RAT_KIT, SUMP } from '../src/data/giantRat.js';
import { rollInstanceRelic } from '../src/data/instanceRelicLoot.js';
import { DEFS } from '../src/entities/monsters.js';

const sewer = CAS_DENS.sewers;
const posts = denPosts(sewer);
const boss = posts[SUMP.bossPost];

test('the Brood Sump is an optional two-door loop with a clear combat floor', () => {
  const floor = denFloor('sewers');
  const gate = finderInstance('sewers');
  assert.ok(findWay(floor, gate.x, gate.z, boss.x, boss.z));
  for (const id of ['warrens', 'outfall']) {
    const room = SUMP.room(id);
    assert.ok(clearWalk(floor, sewer.ox + room.x, sewer.oz + room.z, boss.x, boss.z), id);
  }
  for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) {
    if (Math.hypot(x, z) <= SUMP.ring.r + DEFS.giantrat.radius) assert.ok(canStand(floor, boss.x + x, boss.z + z));
  }
  assert.deepEqual(sewer.posts.filter(p => p[1] === 'warrens').map(p => p[0]), ['slime', 'voidslime', 'slime', 'wraith']);
});

test('solo, World 1, group finder and trophy rolls agree about the only sewer boss', () => {
  const rats = createMonsters().filter(m => m.type === 'giantrat');
  assert.equal(rats.length, 1);
  const [rat] = rats;
  assert.deepEqual([rat.id, rat.x, rat.z, rat.level], [SUMP.bossId, boss.x, boss.z, RAT.level]);
  assert.equal(boss.delay, RAT.respawn);
  assert.equal(finderInstance('sewers').boss, rat.type);
  assert.equal(finderLevel('sewers'), RAT.level);
  assert.equal(rollInstanceRelic(rat, () => 0).length, 1);
  assert.deepEqual(rollInstanceRelic({ ...rat, type: 'wraith' }, () => 0), []);
});

test('each regular attack hits everyone in its warning once and leaves a way out', () => {
  const targets = { gnash: [0, 2], tailscourge: [3, 0], gutterrush: [0, 7], rabidpounce: [0, 5] };
  for (const [skill, [dx, dz]] of Object.entries(targets)) {
    const hits = [];
    const party = [[dx, dz], [dx + 0.1, dz], [0, -6], [6, 0]].map(([x, z]) => ({ x: boss.x + x, z: boss.z + z, y: 2, hp: 20 }));
    const world = { fighters: () => party, hurtByMonster: (_, hunter, dmg) => hits.push([party.indexOf(hunter), dmg]) };
    const m = { ...boss, homeX: boss.x, homeZ: boss.z, y: 2, hp: 10, maxHp: 100, state: skill + 'wind', attackAt: 1000, skillYaw: 0 };
    for (const t of [999, 1000, 1001]) {
      World.prototype.tickAreaBoss.call(world, m, RAT_KIT, null, 0, 0, 0, 0.05, t);
      if (t < 1000) assert.deepEqual(hits, []);
    }
    const { dmg } = RAT_KIT.skills[skill];
    assert.deepEqual(hits, [[0, dmg], [1, dmg]], skill);
    assert.ok(Math.hypot(m.x - boss.x, m.z - boss.z) <= SUMP.ring.r);
  }
  assert.equal(RAT_KIT.hits('tailscourge', 0, 0, 0, 0, 0.9), false);
  assert.equal(RAT_KIT.hits('gutterrush', 0, 0, 0, 2, 5), false);
  assert.equal(RAT_KIT.pick(6, 0, 'gutterrush', true), 'rabidpounce');
  assert.equal(RAT_KIT.pick(6, 0, 'gutterrush', false), 'gutterrush');
});
