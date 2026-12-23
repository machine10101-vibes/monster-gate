import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GEAR, MATERIALS, SETS, gearById } from '../src/data/catalog.js';
import { GOODS, LEVEL_SKILLS, QUEST_TOOLS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { SHEEP_SPOTS } from '../src/data/sheep.js';
import { FUR_LIST, PATTERNS, SHEEP, SHEEP_LIST, SPINS, WEAVES, WOVEN_CAPE_LOOK, WOVEN_GEAR, clothId, fleeceId, furId, isWovenGear, patternGold, shearChance, shearSwingTime, wovenOf, woolId } from '../src/data/weaving.js';
import { craftSkillOf, madeAtForge } from '../src/data/bowyer.js';
import { SKILL_QUESTS } from '../src/data/skillQuests/index.js';
import { Journal } from '../src/systems/journal.js';
import { Progress } from '../src/systems/progress.js';
import { hasGoodsModel } from '../src/world/gatherModels.js';
import { WOVEN_ARMOR } from '../src/entities/armorWoven.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const hunter = (raw = {}) => {
  const p = new Progress();
  p.loadRaw({ goods: {}, materials: {}, crafted: {}, xp: {}, ...raw });
  return p;
};

test('Weaving is a skill of its own, with every unlock listed', () => {
  assert.ok(SKILL_ORDER.includes('weaving'));
  assert.equal(LEVEL_SKILLS.weaving.name, 'Weaving');
  assert.equal(LEVEL_SKILLS.weaving.unlocks.length, SHEEP_LIST.length + FUR_LIST.length);
  assert.ok(src('supabase/functions/_shared/statBounds.js').includes("'weaving'"), 'the edge functions know the skill');
});

test('every fleece, wool, cloth and fur is a good with a model', () => {
  for (const s of SHEEP_LIST) for (const id of [fleeceId(s.id), woolId(s.id), clothId(s.id)]) {
    assert.equal(GOODS[id]?.kind, 'textile', id);
    assert.ok(hasGoodsModel(id), `${id} has a model`);
  }
  for (const f of FUR_LIST) {
    assert.ok(hasGoodsModel(furId(f.id)), f.id);
    assert.ok(MATERIALS[f.pelt], `${f.pelt} is a monster part`);
    assert.ok(SHEEP[f.wool].level <= f.level, `${f.id}: its wool can be spun by the level it asks`);
  }
});

test('every breed has a flock in the world, and practice makes the shears surer and quicker', () => {
  for (const s of SHEEP_LIST) {
    assert.ok(SHEEP_SPOTS.some((p) => (p.type || p.breed) === s.id), `${s.id} grazes somewhere`);
    assert.ok(shearChance(s, s.level) >= 0.4);
    assert.ok(shearChance(s, 99) >= shearChance(s, s.level));
  }
  assert.ok(shearSwingTime(99) < shearSwingTime(1));
});

test('fleece spins into wool, wool weaves into cloth, and pelts with wool become fur', () => {
  const p = hunter({ goods: { meadow_fleece: 5 }, materials: { tigerskin: 2 }, xp: { weaving: xpForLevel(10) } });
  const before = p.data.xp.weaving;
  assert.equal(p.spinWool('meadow', true), 5);
  assert.equal(p.good('meadow_fleece'), 0);
  assert.equal(p.weaveCloth('meadow', 2), 2);
  assert.equal(p.good('meadow_wool'), 1);
  assert.equal(p.weaveCloth('tiger'), 1);
  assert.equal(p.good('meadow_cloth'), 2);
  assert.equal(p.good('tiger_fur'), 1);
  assert.equal(p.count('tigerskin'), 0);
  assert.equal(p.data.xp.weaving - before, 5 * SPINS.meadow.xp + 2 * WEAVES.meadow.xp + WEAVES.tiger.xp);
});

test('a wool above the hunter\'s level cannot be spun or woven, and nothing is spent', () => {
  const p = hunter({ goods: { starfleece_fleece: 4, starfleece_wool: 4 } });
  assert.equal(p.textileLock(SPINS.starfleece), 'weave:85');
  assert.equal(p.spinWool('starfleece', true), 0);
  assert.equal(p.weaveCloth('starfleece', true), 0);
  assert.equal(p.good('starfleece_fleece'), 4);
  assert.equal(p.good('starfleece_wool'), 4);
});

test('the trainer teaches a pattern once, for gold, at its level; tailoring needs it', () => {
  const p = hunter({ gold: 1000, goods: { meadow_cloth: 40 } });
  const slippers = gearById('meadowslippers');
  assert.equal(p.craftLock(slippers), slippers.reqSmith > 1 ? `weave:${slippers.reqSmith}` : 'pattern');
  assert.equal(p.learnPattern('starfleece'), false, 'too high a level');
  assert.equal(p.learnPattern('meadow'), true);
  assert.equal(p.gold, 1000 - patternGold({ level: 1 }));
  assert.equal(p.learnPattern('meadow'), false, 'never paid for twice');
  p.data.xp.weaving = xpForLevel(10);
  assert.equal(p.craftLock(slippers), '');
  assert.equal(p.craft('meadowslippers'), true);
  assert.ok(p.crafted('meadowslippers'));
  assert.ok(p.data.xp.weaving > xpForLevel(10), 'sewing pays Weaving');
  assert.equal(p.data.xp.smithing || 0, 0, 'and never Smithing');
  const saved = JSON.parse(JSON.stringify(p.data));
  assert.ok(hunter(saved).knowsPattern('meadow'), 'the pattern is still known after a reload');
  assert.equal(hunter({ patternsKnown: { bogus: true, meadow: true } }).knowsPattern('bogus'), false);
});

test('every woven piece has a pattern, a recipe the Weaving menu makes, a look, and never shows at the forge', () => {
  assert.equal(WOVEN_GEAR.length, SHEEP_LIST.length * 6 + FUR_LIST.length * 3);
  for (const g of WOVEN_GEAR) {
    assert.equal(gearById(g.id)?.id, g.id);
    assert.ok(isWovenGear(gearById(g.id)));
    assert.equal(craftSkillOf(g), 'weaving');
    assert.equal(madeAtForge(g), false);
    assert.ok(PATTERNS.some((p) => p.id === g.pattern), g.id);
    for (const id of Object.keys(g.recipe)) assert.equal(GOODS[id]?.kind, 'textile', `${g.id} takes ${id}`);
    if (g.slot === 'cape') assert.ok(WOVEN_CAPE_LOOK[g.id], `${g.id} is drawn`);
  }
  const drawn = JSON.stringify(Object.keys(WOVEN_ARMOR));
  for (const s of SHEEP_LIST) {
    assert.ok(drawn.includes(s.id), `${s.id} robes are drawn`);
    const set = SETS.find((x) => x.id === `${s.id}robes`);
    assert.ok(set.spell > 0 && set.mana > 0, 'robes are mage armor');
    assert.deepEqual(wovenOf(s.id).map((g) => g.slot).sort(), ['arms', 'boots', 'cape', 'chest', 'helm', 'legs']);
  }
  assert.equal(new Set(GEAR.map((g) => g.id)).size, GEAR.length, 'no id is used twice');
});

test('the quest line starts a new weaver with the shears, and asks only for what a hunter can always make', () => {
  const line = SKILL_QUESTS.filter((q) => q.skill === 'weaving');
  assert.ok(QUEST_TOOLS.includes('shears'));
  assert.equal(line[0].steps[0].toolReward, 'shears');
  assert.equal(line[0].steps[0].npc, 'otr_weaver');
  assert.deepEqual(line[0].requires, []);
  for (let i = 1; i < line.length; i++) {
    assert.deepEqual(line[i].requires, [line[i - 1].id]);
    assert.ok(line[i].level >= line[i - 1].level);
  }
  for (const q of line) for (const st of q.steps) {
    const good = st.good && SHEEP_LIST.find((s) => fleeceId(s.id) === st.good);
    if (good) assert.ok(good.level <= q.level, `${q.id} asks for ${st.good} at its level`);
    for (const id of st.only || []) assert.ok((WEAVES[id] || SPINS[id]).level <= q.level, `${q.id}: ${id}`);
  }
});

test('all ten quests can be finished in order, each on the fleece it has the hunter shear', () => {
  const p = hunter({ gold: 100000 });
  const j = new Journal(p);
  p.onAct = (act, n, detail) => j.onAct(act, n, detail);
  const line = SKILL_QUESTS.filter((q) => q.skill === 'weaving');
  for (const q of line) {
    p.data.xp.weaving = Math.max(p.data.xp.weaving || 0, xpForLevel(q.level));
    j.openAvailable();
    if (j.status(q.id) !== 'active') j.start(q.id);
    assert.equal(j.status(q.id), 'active', `${q.id} opens`);
    for (let guard = 0; j.status(q.id) === 'active' && guard < 20; guard++) {
      const step = q.steps[j.row(q.id).step];
      const at = `${q.id} / ${step.id}`;
      if (step.kind === 'talk') assert.equal(j.finishTalk(q.id).ok, true, at);
      else if (step.kind === 'gather') { p.addGood(step.good, step.count); j.onGather(step.good, step.count); }
      else if (step.kind === 'skill') { p.data.xp.weaving = Math.max(p.data.xp.weaving, xpForLevel(step.level)); j.pulse(null, {}); }
      else if (step.kind === 'hold') { for (const g of step.goods) p.addGood(g.id, g.n); j.pulse(null, {}); }
      else if (step.act === 'spin') p.spinWool(step.only[0], step.count);
      else if (step.act === 'cure') { p.data.materials.tigerskin = 2 * step.count; p.addGood('meadow_wool', step.count); assert.equal(p.weaveCloth('tiger', step.count), step.count, at); }
      else if (step.act === 'weave') {
        const breed = step.only?.[0] || 'meadow';
        if (!step.only) p.addGood(fleeceId(breed), 2 * step.count);
        p.spinWool(breed, true);
        assert.equal(p.weaveCloth(breed, step.count), step.count, at);
      } else if (step.act === 'tailor') { p.addGood('meadow_cloth', 3); assert.ok(p.learnPattern('meadow') && p.craft('meadowslippers'), at); }
      else assert.fail(`${at}: no way to do it`);
    }
    assert.equal(j.status(q.id), 'done', q.id);
    if (q === line[0]) assert.ok(j.hasTool('shears'), 'the first quest leaves the shears with the hunter');
  }
});
