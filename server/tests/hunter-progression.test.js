import test from 'node:test';
import assert from 'node:assert/strict';
import { Progress } from '../../src/systems/progress.js';
import { GEAR, forgeable } from '../../src/data/catalog.js';
import { craftSkillOf } from '../../src/data/bowyer.js';
import { GOODS, LEVEL_SKILLS, MAX_LEVEL, SMELTS, xpForLevel } from '../../src/data/gathering.js';
import { CLASSES, SKILLS } from '../../src/data/skills.js';
import { SPINS, WEAVES } from '../../src/data/weaving.js';
import { TANS } from '../../src/data/leather.js';
import { learnable, learnSkill, learnCost } from '../../src/data/patterns.js';
import { meetsGear, usableArmor } from '../gearGate.js';
import { sanitizeState } from '../persistence/schema.js';

const xp = Object.fromEntries(Object.keys(LEVEL_SKILLS).map(s => [s, xpForLevel(MAX_LEVEL, s)]));
const hunter = (cls) => {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ name: 'Audit', xp: { ...xp }, gold: 1000000 });
  assert.ok(p.setClass(cls));
  return p;
};
const session = p => Object.fromEntries(Object.entries(p.data.xp).map(([id, n]) => [id + 'Xp', n]));

for (const c of Object.values(CLASSES)) {
  test(c.name + ' trainer, every talent tier, attributes, masteries, slots, save and respec', () => {
    const p = hunter(c.id);
    const all = [...c.trainer, ...c.paths.flatMap(path => path.skills)];
    assert.equal(new Set(all.map(s => s.id)).size, all.length);
    for (const other of Object.values(CLASSES)) if (other !== c) {
      assert.equal(p.train(other.trainer[0].id), false);
      assert.equal(p.learn(other.paths[0].skills[0].id), false);
    }
    const novice = hunter(c.id);
    novice.data.xp = {};
    for (const s of c.trainer) {
      if (s.level > 1) assert.equal(novice.train(s.id), false, s.id);
      p.data.gold = s.gold - 1;
      assert.equal(p.train(s.id), false, s.id);
      p.data.gold = s.gold;
      const before = p.gold;
      assert.ok(p.train(s.id), s.id);
      assert.equal(p.train(s.id), false);
      assert.equal(before - p.gold, s.gold);
    }
    for (const path of c.paths) {
      for (const s of path.skills.filter(s => s.tier > 1)) assert.equal(p.learn(s.id), false, s.id);
      for (const s of [...path.skills].sort((a,b) => a.tier - b.tier)) {
        for (let rank = 1; rank <= (s.max || 1); rank++) {
          const before = p.skillPoints().left;
          assert.ok(p.learn(s.id), s.id);
          assert.equal(p.talentRank(s.id), rank);
          assert.equal(before - p.skillPoints().left, s.cost || 1);
        }
        assert.equal(p.learn(s.id), false, s.id);
      }
    }
    for (const [defs, raise] of [[c.attributes,'raiseAttr'], [c.weapons,'raiseWeapon']]) {
      for (const d of defs) {
        for (let i = 0; i < d.max; i++) assert.ok(p[raise](d.id), d.id);
        assert.equal(p[raise](d.id), false);
      }
    }
    for (const [i,s] of all.entries()) {
      assert.equal(SKILLS[s.id].classId, c.id);
      assert.equal(p.equip(i % 5, s.id), s.kind !== 'passive', s.id);
    }
    const saved = sanitizeState(p.data);
    assert.deepEqual(saved.skills, p.data.skills);
    p.loadRaw(saved);
    p.clearLearned();
    assert.equal(p.skillPoints().spent, 0);
    for (const s of c.trainer) assert.ok(p.hasSkill(s.id));
    for (const id of p.equipped().filter(Boolean)) assert.equal(SKILLS[id].source, 'trainer');
  });
}

const roles = { smithing: ['paladin','warrior'], leatherworking: ['ranger','rogue'], weaving: ['mage'] };
for (const [skill, classes] of Object.entries(roles)) {
  const pieces = GEAR.filter(g => g.type === 'armor' && forgeable(g) && craftSkillOf(g) === skill);
  test(skill + ' pays XP for each armor recipe', () => {
    assert.ok(pieces.length);
    assert.deepEqual(pieces.filter(g => !(g.forgeXp > 0)).map(g => g.id), []);
  });
  for (const cls of classes) test(cls + ' crafts, equips and reloads all ' + pieces.length + ' ' + skill + ' armor pieces', () => {
    for (const g of pieces) {
      const p = hunter(cls);
      if (g.pattern) {
        assert.equal(p.craftLock(g), 'pattern', g.id);
        const def = learnable(g.pattern);
        assert.equal(learnSkill(def), skill);
        const gold = p.gold;
        assert.ok(p.learnPattern(g.pattern), g.id);
        assert.equal(gold - p.gold, learnCost(def));
        assert.equal(p.learnPattern(g.pattern), false);
      }
      assert.equal(p.craft(g.id), false, g.id + ' requires materials');
      for (const [id,n] of Object.entries(g.recipe)) (GOODS[id] ? p.data.goods : p.data.materials)[id] = n;
      if (g.reqSmith > 1) {
        p.data.xp[skill] = xpForLevel(g.reqSmith - 1, skill);
        assert.equal(p.craft(g.id), false, g.id + ' level');
      }
      p.data.xp[skill] = xpForLevel(g.reqSmith || 1, skill);
      const before = p.xp(skill);
      assert.ok(p.craft(g.id), g.id);
      if (p.level(skill) < MAX_LEVEL) assert.ok(p.xp(skill) > before, g.id);
      assert.equal(p.craft(g.id), false);
      for (const id of Object.keys(g.recipe)) assert.equal(p.stockOf(id), 0, g.id);
      assert.ok(p.meetsReq(g) && meetsGear(session(p), g), g.id);
      assert.ok(p.worn(g.id), g.id);
      const saved = sanitizeState(p.data);
      assert.equal(usableArmor(session(p), saved.armor)[g.slot], g.id, g.id);
      assert.ok(saved.crafted[g.id], g.id);
    }
  });
}

test('patterns and blueprints survive a World 1 character round trip', () => {
  const p = hunter('mage');
  for (const id of new Set(GEAR.map(g => g.pattern).filter(Boolean))) assert.ok(p.learnPattern(id), id);
  const saved = sanitizeState({ ...p.data, patternsKnown: { ...p.data.patternsKnown, unknown: true } });
  assert.deepEqual(saved.patternsKnown, p.data.patternsKnown);
});

test('spin, weave, tan and smelt never save an intermediate bag lacking both input and output', () => {
  const partial = [];
  for (const [action,table] of [['spin',SPINS],['weave',WEAVES],['tan',TANS],['smelt',SMELTS]]) {
    for (const [key,rec] of Object.entries(table)) {
      const p = hunter('warrior');
      Object.assign(p.data.goods, rec.ins ? Object.fromEntries(rec.ins) : rec.goods);
      Object.assign(p.data.materials, rec.parts);
      p.save = () => { if (!p.good(rec.out)) partial.push(key); };
      const made = rec.ins ? p.smelt(key) : p.runTextile(rec, false, 0, action);
      assert.equal(made, rec.n, key);
      assert.equal(p.good(rec.out), rec.n);
    }
  }
  assert.deepEqual([...new Set(partial)], []);
});

test('every smithing weapon and tool also awards XP', () => {
  const forged = GEAR.filter(g => forgeable(g) && g.type === 'weapon' && craftSkillOf(g) === 'smithing');
  assert.ok(forged.length);
  for (const g of forged) assert.ok(g.forgeXp > 0, g.id);
});
