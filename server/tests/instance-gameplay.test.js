import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { World } from '../world.js';
import { createMonsters, STATS } from '../content.js';
import { createMemoryPersistence } from '../store.js';
import { applyStatOverrides, clearStatOverrides } from '../../src/data/statOverrides.js';
import { INSTANCES, instanceAt, isBossPost, instanceLevel, instanceHint } from '../../src/data/instances.js';
import { finderLevel, ladder } from '../../src/data/groupFinder.js';
import { rollInstanceRelic } from '../../src/data/instanceRelicLoot.js';
import { BOSS_SPECIALS } from '../../src/data/bossSpecials.js';
import { killXp } from '../../src/data/skillXp.js';
import { splitGold, splitXp } from '../../src/social/rewards.js';
import { previewRow, instanceRosters } from '../../src/admin/instances.js';
import { effectiveStatLayer } from '../../supabase/functions/_shared/statBounds.js';
import config from '../../agent-logs/instance-gameplay/world-157.json' with { type: 'json' };

afterEach(clearStatOverrides);
const apply = () => applyStatOverrides(config, { stats: STATS });

test('a partial ladder gives every gate and queue the same recommendation as its encounter', () => {
  assert.equal(finderLevel('budge'), 15);
  apply();
  assert.equal(finderLevel('budge'), 50);
  assert.equal(finderLevel('sobekar'), 99);
  assert.equal(ladder(1).some(i => i.suits), false);
  assert.equal(ladder(89).find(i => i.id === 'orrery').suits, false);
  assert.equal(ladder(89).find(i => i.id === 'deeps').suits, true);
  for (const i of ladder(99)) {
    assert.equal(i.level, Math.min(99, instanceLevel(i.instance)));
    assert.equal(instanceHint('For hunters of level 15 and up', i), 'For hunters of level ' + i.level + ' and up');
    assert.ok(i.suits);
  }
  clearStatOverrides();
  assert.equal(finderLevel('budge'), 15);
  assert.ok(ladder(1).some(i => i.suits));
});

test('guard and relic beetles retain their home rank when pulled across a room boundary', () => {
  apply();
  const posts = createMonsters().filter(m => m.type === 'tuskbeetle');
  const roster = instanceRosters(config, true);
  for (const [id, guards] of [['mine', 2], ['deeps', 16]]) {
    const pack = posts.filter(m => instanceAt(m.homeX, m.homeZ)?.id === id);
    const bosses = pack.filter(m => rollInstanceRelic(m, () => 0).length);
    assert.equal(bosses.length, 2);
    assert.equal(roster.get(id).get('tuskbeetle'), 2);
    assert.equal(roster.get(id).get('tuskbeetle:guard'), guards);
    for (const m of pack) {
      const boss = bosses.includes(m);
      assert.equal(m.level, boss ? 90 : 50);
      const other = pack.find(o => bosses.includes(o) !== boss);
      assert.equal(rollInstanceRelic({ ...m, x: other.x, z: other.z }, () => 0).length, boss ? 1 : 0);
    }
  }
});

test('the actual four-way gold and XP grants agree with the dashboard across the ladder', async () => {
  const layer = effectiveStatLayer(config);
  apply();
  const monsters = createMonsters().filter(m => m.zone === 'cave');
  const persist = createMemoryPersistence();
  const grants = [];
  persist.grantOnce = async r => { grants.push(r); return { granted: true }; };
  const world = new World({ persist, monsters, nodes: [] });
  const members = Array.from({ length: 4 }, (_, i) => ({ id: 'p' + i, joinedAt: i }));
  world.social.parties.partyOf = () => ({ id: 'team', members });
  const roles = new Set();
  const places = new Set();
  for (const m of monsters) {
    const inst = instanceAt(m.homeX, m.homeZ);
    const boss = isBossPost(inst, m.type, m.homeX, m.homeZ);
    const role = [inst.id, m.type, boss].join('/');
    if (roles.has(role)) continue;
    roles.add(role);
    if (boss) places.add(inst.id);
    for (const { id } of members) world.players.set(id, { id, userId: id, hp: 1000, zone: 'cave', x: m.x, y: m.y, z: m.z });
    const row = previewRow(inst, m.type, instanceLevel(inst), layer, config.xpRate, config.monsters, boss);
    assert.equal(m.level, row.level);
    if (boss) {
      assert.equal(row.gold, m.level * 10);
      assert.equal(row.xp, 4 * killXp(m.level));
    }
    grants.length = 0;
    m.hp = 1;
    await world.combatLoot.strike(world.players.get('p0'), m, 1, false);
    const shares = kind => members.map(({ id }) => grants.filter(g => g.kind === kind && g.userId === id).reduce((n, g) => n + g.amount, 0));
    assert.deepEqual(shares('gold'), splitGold(row.gold, 4).shares, role);
    assert.deepEqual(shares('xp'), splitXp(row.xp, 4).shares, role);
  }
  assert.equal(places.size, INSTANCES.length);
});

test('ordinary strikes respect signature and area windups, light monsters still flinch', async () => {
  const world = new World({ persist: createMemoryPersistence(), monsters: [], nodes: [], now: () => 1000 });
  const hit = async (type, state, areaKit) => {
    const m = { id: type, zone: 'cave', type, state, hp: 500, areaKit };
    await world.combatLoot.strike({ id: 'p' }, m, 10, false);
    assert.equal(m.hp, 490);
    return m.stunUntil || 0;
  };
  for (const [type, special] of Object.entries(BOSS_SPECIALS)) {
    assert.equal(await hit(type, special.name + 'wind'), 0, type);
    assert.equal(await hit(type, special.name), 0, type);
  }
  assert.equal(await hit('grandiose', 'windup'), 0);
  assert.equal(await hit('giantrat', 'bitewind', { skills: { bite: {} } }), 0);
  assert.equal(await hit('wraith', 'windup'), 1280);
});
