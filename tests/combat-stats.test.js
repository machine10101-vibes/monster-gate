import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  COMBAT_STATS, MONSTER_HP_MULT, armoredDamage, defendedDamage, defenseReduction, hitChance,
  hunterLevel, monsterArmor, monsterHp, monsterLevel,
} from '../src/data/combatStats.js';
import { LEVEL_SKILLS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { MONSTERS } from '../src/data/catalog.js';
import { Progress } from '../src/systems/progress.js';
import { summarize } from '../src/systems/roster.js';
import { createMonsters, STATS } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the hunter gains one level for every ten combat stat levels', () => {
  assert.deepEqual(COMBAT_STATS, ['strength', 'agility', 'stamina', 'attack', 'defense']);
  assert.equal(hunterLevel(() => 1), 1);
  const levels = { strength: 5, agility: 3, stamina: 2, attack: 2, defense: 2 };
  assert.equal(hunterLevel((id) => levels[id]), 1, '+9 stat levels is still level 1');
  levels.defense = 3;
  assert.equal(hunterLevel((id) => levels[id]), 2, '+10 stat levels is level 2');
  assert.equal(hunterLevel(() => 99), 1 + Math.floor((99 * 5 - 5) / 10));
});

test('hunter level is saved progress: the character list and the stats panel show it', () => {
  const p = new Progress();
  p.loadRaw({ xp: { strength: xpForLevel(11), attack: xpForLevel(11) } });
  assert.equal(p.hunterLevel, 3);
  assert.equal(summarize({ xp: { strength: xpForLevel(11), attack: xpForLevel(11) } }).level, 3);
  assert.equal(summarize({}).level, 1);
  assert.match(src('../src/ui/stats.js'), /Hunter level<\/small><b>\$\{pr\.hunterLevel\}/);
  assert.match(src('../src/systems/gather.js'), /if \(hunterAfter > hunterBefore\) \{\s*game\.hud\.banner\('Hunter level'/);
});

test('Attack and Defense are trained, saved stats', () => {
  for (const id of ['attack', 'defense']) {
    assert.ok(SKILL_ORDER.includes(id), `${id} is saved and shown`);
    assert.ok(LEVEL_SKILLS[id]?.effect(1), `${id} describes itself`);
  }
  const schema = src('../server/persistence/schema.js');
  assert.match(schema, /for \(const id of SKILL_ORDER\)/, 'World 1 saves keep every stat in the skill list');
});

test('Attack sets the hit chance; monsters above the hunter are harder to hit', () => {
  assert.equal(hitChance(1, 1), 0.78);
  assert.ok(hitChance(50, 1) > hitChance(10, 1));
  assert.equal(hitChance(99, 1), 0.97);
  assert.ok(hitChance(10, 80) < hitChance(10, 10));
  assert.equal(hitChance(1, 300), 0.45, 'never below 45%');
});

test('Defense cuts damage taken, up to 40%, and a hit always does at least 1', () => {
  assert.equal(defenseReduction(1), 0);
  assert.ok(Math.abs(defenseReduction(50) - 0.196) < 1e-9);
  assert.ok(defenseReduction(99) <= 0.4);
  assert.equal(defendedDamage(10, 1), 10);
  assert.equal(defendedDamage(10, 99), 6);
  assert.equal(defendedDamage(1, 99), 1);
});

test('every monster has a level, more health and armor that grows with level', () => {
  const listed = new Set(MONSTERS.map((m) => m.id));
  for (const type of Object.keys(MONSTER_STATS)) {
    assert.ok(listed.has(type), `${type} has a catalog level`);
    assert.ok(monsterLevel(type) >= 1);
  }
  assert.equal(monsterLevel('trex'), 200);
  assert.equal(MONSTER_HP_MULT, 1.5);
  assert.equal(monsterHp(18), 27);
  assert.ok(monsterArmor(1) < monsterArmor(8) && monsterArmor(8) < monsterArmor(80));
  assert.equal(monsterArmor(300), 0.45, 'armor is capped');
  assert.equal(armoredDamage(10, 1), 10);
  assert.equal(armoredDamage(100, 200), 55);
  assert.equal(armoredDamage(1, 200), 1);
});

test('World 1 monsters use the same health as solo play', () => {
  for (const m of createMonsters()) {
    assert.equal(m.maxHp, monsterHp(STATS[m.type].hp), `${m.id}`);
    assert.equal(m.hp, m.maxHp);
  }
});

test('the game wires misses, armor, Defense and the level plate', () => {
  const main = src('../src/main.js');
  assert.match(main, /if \(weapon && Math\.random\(\) >= hitChance\(this\.progress\?\.level\?\.\('attack'\) \|\| 1, m\.level \|\| 1\)\) \{[\s\S]{0,160}'Miss', 'miss'\);\s*return false;/);
  assert.match(main, /if \(weapon\) this\.gather\?\.train\?\.\('attack', /);
  const mon = src('../src/entities/monsters.js');
  assert.match(mon, /this\.level = monsterLevel\(type\);\s*this\.armor = monsterArmor\(this\.level\);\s*this\.maxHp = monsterHp\(d\.hp\);/);
  assert.match(mon, /dmg = armoredDamage\(dmg, this\.level\);/);
  assert.match(mon, /<small class="mon-lv">Lv \$\{this\.level\}<\/small>/);
  const player = src('../src/entities/player.js');
  assert.match(player, /dmg = defendedDamage\(dmg, g\.progress\?\.level\?\.\('defense'\) \|\| 1\);/);
  assert.match(player, /const landed = g\.strikeMonster\(/, 'a missed swing trains no Strength');
  const world = src('../server/world.js');
  assert.match(world, /defendedDamage\(Math\.max\(1, monster\.dmg \|\| 2\), levelForXp\(target\.defenseXp \|\| 0\)\)/);
});
