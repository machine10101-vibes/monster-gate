import test from 'node:test';
import assert from 'node:assert/strict';
import { monsterDamageScale, monsterHitDamage } from '../src/data/combatStats.js';
import { GEAR } from '../src/data/catalog.js';
import { CAPE_GEAR } from '../src/data/capes.js';
import { ENCHANT_CAPS, ENCHANTS } from '../src/data/enchanting.js';
import { ROCKS } from '../src/data/gathering.js';
import { NODE_RESPAWN, NODE_RESPAWN_MAX, createNodes } from '../server/content.js';

test('monster blows grow with the monster level, as much as hunter health has grown', () => {
  assert.equal(monsterDamageScale(1), 1);
  assert.equal(monsterHitDamage(2, 1), 2, 'a level-1 slime still hits a new hunter for 2');
  let last = 1;
  for (let l = 2; l <= 99; l++) {
    const s = monsterDamageScale(l);
    assert.ok(s > last, `scale grows at level ${l}`);
    last = s;
  }
  assert.equal(monsterDamageScale(440), monsterDamageScale(99), 'capped at level 99');
  assert.ok(Math.abs(monsterDamageScale(99) - 1000 / 69) < 1e-9);
  assert.equal(monsterHitDamage(0, 50), 0, 'harmless monsters stay harmless');
  assert.equal(monsterHitDamage(1, 1), 1);
});

test('a fight takes about as many blows to lose as before the Stamina update', () => {
  // Hunter health then: 20 plus about half a point per level; now 20 plus 10 per Stamina level.
  for (const [level, dmg] of [[3, 3], [15, 6], [45, 8], [99, 12], [300, 12]]) {
    const l = Math.min(99, level);
    const before = (20 + (l - 1) / 2) / dmg;
    const now = (20 + 10 * (l - 1)) / monsterHitDamage(dmg, level);
    assert.ok(Math.abs(now - before) / before < 0.15, `level ${level}: ${now.toFixed(1)} vs ${before.toFixed(1)} blows`);
  }
});

test('gear, capes and enchantments give ten times the health they did', () => {
  const pieces = GEAR.filter((g) => g.bonus?.hp);
  assert.ok(pieces.length >= 9);
  for (const g of pieces) assert.equal(g.bonus.hp % 10, 0, `${g.id} health bonus is in the new scale`);
  assert.ok(CAPE_GEAR.filter((c) => c.bonus?.hp).every((c) => c.bonus.hp >= 40));
  assert.equal(ENCHANT_CAPS.hp, 160);
  for (const e of ENCHANTS.filter((x) => x.stats?.hp)) {
    assert.equal(e.stats.hp % 10, 0, e.id);
    assert.match(e.desc, new RegExp(`\\+${e.stats.hp} max health`), `${e.id} says what it gives`);
  }
});

test('dragonite rocks wait 3 to 5 minutes on World 1; other ores keep one wait', () => {
  assert.equal(ROCKS.dragonite.respawn, 180);
  assert.equal(ROCKS.dragonite.respawnMax, 300);
  assert.equal(NODE_RESPAWN.dragonite, 180);
  assert.deepEqual(NODE_RESPAWN_MAX, { dragonite: 300 });
  const nodes = createNodes().filter((n) => n.type === 'dragonite');
  assert.ok(nodes.length > 0);
  for (const n of nodes) assert.deepEqual([n.respawn, n.respawnMax], [180, 300]);
  for (const n of createNodes().filter((x) => x.type === 'platinum')) assert.equal(n.respawnMax, undefined);
});
