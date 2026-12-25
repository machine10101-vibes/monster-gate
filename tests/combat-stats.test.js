import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  COMBAT_STATS, MONSTER_HP_MULT, TRAINABLE, armorDefense, armorReduction, mitigatedDamage, strengthMultiplier, normalizeFocus, splitTraining, armoredDamage, defendedDamage, defenseReduction, hitChance,
  hunterLevel, monsterArmor, monsterHp, monsterLevel,
} from '../src/data/combatStats.js';
import { LEVEL_SKILLS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { gearById, MONSTERS } from '../src/data/catalog.js';
import { Progress } from '../src/systems/progress.js';
import { summarize } from '../src/systems/roster.js';
import { createMonsters, STATS } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the hunter gains one level for every five combat stat levels', () => {
  assert.deepEqual(COMBAT_STATS, ['strength', 'agility', 'stamina', 'attack', 'defense']);
  assert.equal(hunterLevel(() => 1), 1);
  const levels = { strength: 4, agility: 1, stamina: 1, attack: 1, defense: 1 };
  assert.equal(hunterLevel((id) => levels[id]), 1, '+3 stat levels is still level 1');
  levels.strength = 5;
  assert.equal(hunterLevel((id) => levels[id]), 1, '+4 stat levels is still level 1');
  levels.defense = 2;
  assert.equal(hunterLevel((id) => levels[id]), 2, '+5 stat levels is level 2');
  levels.attack = 7;
  assert.equal(hunterLevel((id) => levels[id]), 3, '+10 stat levels is level 3');
  assert.equal(hunterLevel(() => 99), 1 + Math.floor((99 * 5 - 5) / 5));
});

test('hunter level is saved progress: the character list and the stats panel show it', () => {
  const p = new Progress();
  p.loadRaw({ xp: { strength: xpForLevel(11), attack: xpForLevel(11) } });
  assert.equal(p.hunterLevel, 5);
  assert.equal(summarize({ xp: { strength: xpForLevel(11), attack: xpForLevel(11) } }).level, 5);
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
  const strike = main.slice(main.indexOf('  strikeMonster(m, dmg'), main.indexOf('  enterPvpArenaFromServer('));
  assert.match(strike, /const trainLanded = \(\) => \{\s*if \(kind !== 'dot'\) this\.gather\?\.trainCombat\?\.\(2 \+ \(Number\(dmg\) \|\| 0\) \* 0\.8\);/);
  // XP only after the damage is applied: never before the miss roll or a dropped hit.
  assert.equal((strike.match(/trainCombat/g) || []).length, 1, 'one training helper');
  assert.equal((strike.match(/trainLanded\(\);/g) || []).length, 3, 'trained only in the three landed paths');
  assert.match(strike, /m\.takeHit\(dmg, dx, dz, knock, crit\);\s*trainLanded\(\);\s*return true;\s*\}\s*$/, 'a monster the server does not run takes the hit on World 1');
  assert.match(main, /onMonsterKilled\(m, \{ serverAuthoritative = false \} = \{\}\) \{[\s\S]{0,700}?if \(!serverAuthoritative\) \{/, 'a monster the server does not run pays the same loot online as in solo');
  assert.doesNotMatch(main, /!serverAuthoritative && !worldOne/);
  const mon = src('../src/entities/monsters.js');
  assert.match(mon, /this\.level = monsterLevel\(type\);\s*this\.armor = monsterArmor\(this\.level\);\s*this\.maxHp = monsterHp\(d\.hp\);/);
  assert.match(mon, /dmg = armoredDamage\(dmg, this\.level\);/);
  assert.match(mon, /g\.hud\.monsterPlate\(this,/);
  assert.match(src('../src/ui/hud.js'), /textContent = name \+ ' · Lv ' \+ level/);
  const player = src('../src/entities/player.js');
  assert.match(player, /dmg = mitigatedDamage\(dmg, g\.progress\?\.level\?\.\('defense'\) \|\| 1, dr\);/);
  assert.doesNotMatch(player, /train\('strength'|train\?\.\('defense'/, 'Strength and Defense train only through the attack split');
  const world = src('../server/world.js');
  assert.match(world, /this\.hurtByMonster\(monster, target, monster\.dmg, t\);/);
});

test('attack XP goes to the selected stats, split evenly', () => {
  assert.deepEqual(TRAINABLE, ['strength', 'attack', 'defense']);
  assert.deepEqual(splitTraining(12, ['strength', 'attack', 'defense']), [['strength', 4], ['attack', 4], ['defense', 4]]);
  assert.deepEqual(splitTraining(12, ['attack', 'defense']), [['attack', 6], ['defense', 6]]);
  assert.deepEqual(splitTraining(12, ['defense']), [['defense', 12]]);
  assert.deepEqual(normalizeFocus([]), TRAINABLE, 'nothing selected means all three');
  assert.deepEqual(normalizeFocus(['defense', 'strength', 'mining']), ['strength', 'defense'], 'only trainable stats, menu order');
  assert.deepEqual(splitTraining(0, ['attack']), []);
});

test('the selection is saved and the last stat cannot be turned off', () => {
  const p = new Progress();
  p.loadRaw({});
  assert.deepEqual(p.trainFocus, TRAINABLE);
  assert.ok(p.toggleTrainFocus('strength'));
  assert.ok(p.toggleTrainFocus('attack'));
  assert.deepEqual(p.trainFocus, ['defense']);
  assert.equal(p.toggleTrainFocus('defense'), false, 'one must stay selected');
  assert.deepEqual(p.trainFocus, ['defense']);
  assert.equal(p.toggleTrainFocus('mining'), false);
  assert.ok(p.toggleTrainFocus('attack'));
  assert.deepEqual(p.data.trainFocus, ['attack', 'defense']);
});

test('the skills menu offers the training toggle for Strength, Attack and Defense', () => {
  const stats = src('../src/ui/stats.js');
  assert.match(stats, /if \(TRAINABLE\.includes\(id\)\) card\.appendChild\(trainToggle\(id\)\);/);
  assert.match(stats, /pr\.toggleTrainFocus\(id\)/);
  assert.match(stats, /t\.textContent = 'Training';/);
  const gather = src('../src/systems/gather.js');
  assert.match(gather, /for \(const \[id, share\] of splitTraining\(xp, this\.game\.progress\?\.trainFocus\)\) this\.train\(id, share\);/);
});

test('World 1 and cloud saves keep the training selection', async () => {
  const { sanitizeState } = await import('../server/persistence/schema.js');
  assert.deepEqual(sanitizeState({ trainFocus: ['defense', 'bogus'] }).trainFocus, ['defense']);
  assert.deepEqual(sanitizeState({}).trainFocus, TRAINABLE);
});

test('the World 1 database migration only adds Attack and Defense to the XP skills', () => {
  const before = src('../supabase/migrations/20261119005618_world_reward_claims.sql');
  const after = src('../supabase/migrations/20261201025044_world_reward_attack_defense_xp.sql');
  const fn = (s) => s.slice(s.indexOf('create or replace function public.grant_world_reward('));
  const list = "'strength','agility','stamina','mining','smithing','fishing','cooking','woodcutting','firemaking'";
  const next = "'strength','agility','stamina','attack','defense','mining','smithing','fishing','cooking','woodcutting','firemaking'";
  assert.ok(fn(before).includes(list));
  assert.equal(fn(after), fn(before).replace(list, next), 'nothing else in grant_world_reward changes');
  // Spirit is trained locally by burying bones, Fletching by making arrows at the Fletching menu, Enchanting by
  // binding enchantments at the Enchanting window, Leatherworking by tanning and stitching at its own menu, and Weaving
  // at its own menu and by shearing, which World 1 saves straight into the record (addProgress) like every gather; none goes through this function, so none is in the list.
  const LOCAL_ONLY = new Set(['spirit', 'fletching', 'enchanting', 'weaving', 'leatherworking']);
  for (const id of SKILL_ORDER) if (!LOCAL_ONLY.has(id)) assert.ok(next.includes(`'${id}'`), `${id} can be granted`);
});


test('equipped pieces use catalog defense and combine with Defense level in solo and online', () => {
  const weak = { chest: 'budgechest' }, strong = { chest: 'darkchest' };
  const progress = new Progress();
  progress.loadRaw({ armor: strong, xp: { defense: xpForLevel(50) } });
  assert.equal(armorDefense(weak), 3);
  assert.equal(armorDefense(strong), 6);
  assert.equal(progress.reduction, armorReduction(strong));
  assert.equal(mitigatedDamage(100, progress.level('defense'), progress.reduction), 61);
  assert.equal(armorDefense({ helm: 'darkchest', chest: 'darksyceset' }), 0);
  assert.equal(armorDefense({ shield: 'darkshield' }, gearById('darkbow').item), 0);
  assert.equal(armorDefense({ shield: 'darkshield' }, gearById('demonsword').item), 4);
  assert.equal(mitigatedDamage(1, 99, 0.5), 1);
  assert.equal(mitigatedDamage(0, 99, 0.5), 0);
  assert.equal(strengthMultiplier(50), 1.49);
});
