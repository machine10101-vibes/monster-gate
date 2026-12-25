import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { craftSkillOf, madeAtForge } from '../src/data/bowyer.js';
import { DROPS, GEAR, MATERIALS, SETS, gearById } from '../src/data/catalog.js';
import { COW_LEVEL, COW_RUN, HERDS, cowPosts, spookCow, stepCow } from '../src/data/cows.js';
import { GOODS, LEVEL_SKILLS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { BLUEPRINTS, HIDES_PER_LEATHER, HIDE_LIST, LEATHER_GEAR, LEATHER_IDS, TANNER, TANS, blueprintGold, isLeatherGear, isLeatherwork, isLightArmor, leatherId, leatherOf } from '../src/data/leather.js';
import { METALS } from '../src/data/metals.js';
import { PLATES_PER_BAR, PLATE_IDS, plateIdFor } from '../src/data/plates.js';
import { SKILL_QUESTS } from '../src/data/skillQuests/index.js';
import { PATTERNS, WEAVES, SPINS } from '../src/data/weaving.js';
import { painterFor } from '../src/entities/armorSets.js';
import { LEATHER_COVER } from '../src/entities/armorLeather.js';
import { Journal } from '../src/systems/journal.js';
import { Progress } from '../src/systems/progress.js';
import { hasGoodsModel } from '../src/world/gatherModels.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const hunter = (raw = {}) => {
  const p = new Progress();
  p.loadRaw({ goods: {}, materials: {}, crafted: {}, xp: {}, ...raw });
  return p;
};
const light = GEAR.filter(isLightArmor);

test('Leatherworking is a skill of its own, with every leather among its unlocks', () => {
  assert.ok(SKILL_ORDER.includes('leatherworking'));
  assert.equal(LEVEL_SKILLS.leatherworking.name, 'Leatherworking');
  assert.equal(LEVEL_SKILLS.leatherworking.unlocks.length, HIDE_LIST.length);
  assert.ok(src('supabase/functions/_shared/statBounds.js').includes("'leatherworking'"), 'the edge functions know the skill');
});

test('every hide drops from a beast, and every leather and metal plate is a good with a model', () => {
  const dropped = new Set(Object.values(DROPS).flat().map((d) => d.id));
  for (const h of HIDE_LIST) {
    assert.ok(MATERIALS[h.hide], `${h.hide} is a monster part`);
    assert.ok(dropped.has(h.hide), `${h.hide} drops from something`);
    assert.equal(GOODS[leatherId(h.id)]?.kind, 'leather');
    assert.ok(hasGoodsModel(leatherId(h.id)), h.id);
  }
  assert.deepEqual(DROPS.cow.map((d) => d.id).includes('cowhide'), true);
  assert.equal(HIDE_LIST[0].hide, 'cowhide', 'cowhide is the first leather of all');
  assert.equal(PLATE_IDS.length, METALS.length);
  for (const m of METALS) {
    assert.equal(GOODS[plateIdFor(m.id)]?.kind, 'plate');
    assert.ok(hasGoodsModel(plateIdFor(m.id)), `${m.id} plate`);
  }
});

test('hides tan into leather at the skill\'s own level, and pay Leatherworking', () => {
  const p = hunter({ materials: { cowhide: 5, hellhide: 4 } });
  assert.equal(p.tanHide('cow', true), 2);
  assert.equal(p.good('cow_leather'), 2);
  assert.equal(p.count('cowhide'), 5 - 2 * HIDES_PER_LEATHER);
  assert.equal(p.data.xp.leatherworking, 2 * TANS.cow.xp);
  assert.equal(p.tanHide('hell', true), 0, 'too high a level');
  assert.equal(p.count('hellhide'), 4, 'and nothing is spent');
});

test('bars are hammered into plates at the metal\'s Smithing level', () => {
  const metal = METALS.find((m) => m.smith > 1);
  const p = hunter({ goods: { copper_bar: 3, [metal.barId]: 2 } });
  assert.equal(p.forgePlates('copper'), PLATES_PER_BAR);
  assert.equal(p.forgePlates('copper', true), 2 * PLATES_PER_BAR);
  assert.equal(p.good('copper_bar'), 0);
  assert.equal(p.good('copper_plate'), 3 * PLATES_PER_BAR);
  assert.equal(p.forgePlates(metal.id, true), 0, 'the smith must be able to work the metal');
  assert.equal(p.good(metal.barId), 2);
});

test('the trainer teaches a blueprint once, for gold, at its level; making the armor needs it', () => {
  const p = hunter({ gold: 1000, goods: { cow_leather: 40, copper_plate: 9 } });
  const boots = gearById('cowstriderboots');
  assert.equal(p.craftLock(boots), 'pattern');
  assert.equal(p.learnPattern('hell_strider'), false, 'too high a level');
  assert.equal(p.learnPattern('cow_strider'), true);
  assert.equal(p.gold, 1000 - blueprintGold({ level: 1 }));
  assert.equal(p.learnPattern('cow_strider'), false, 'never paid for twice');
  assert.equal(p.craftLock(gearById('cowprowlertreads')), 'pattern', 'the rogue\'s blueprint is its own');
  assert.equal(p.craft('cowstriderboots'), true, 'a new leatherworker needs nothing but hides for the boots');
  assert.ok(p.data.xp.leatherworking > 0);
  assert.equal(p.data.xp.smithing || 0, 0, 'and never Smithing');
  assert.ok(hunter(JSON.parse(JSON.stringify(p.data))).knowsPattern('cow_strider'), 'still known after a reload');
  p.data.xp.leatherworking = xpForLevel(10);
  assert.equal(p.craft('cowstriderjerkin'), true);
  assert.equal(p.good('copper_plate'), 7, 'the jerkin takes two plates');
});

test('blueprint and pattern ids never clash: both are kept in one list in the save', () => {
  const ids = [...BLUEPRINTS, ...PATTERNS].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of Object.keys(TANS)) assert.ok(TANS[id].out !== WEAVES[id]?.out && TANS[id].out !== SPINS[id]?.out);
});

test('every blueprint makes five drawn pieces of leather and plate, and they get better leather by leather', () => {
  assert.equal(BLUEPRINTS.length, HIDE_LIST.length * 2);
  assert.equal(LEATHER_GEAR.length, BLUEPRINTS.length * 5);
  for (const g of LEATHER_GEAR) {
    assert.ok(isLeatherGear(gearById(g.id)) && gearById(g.id).monster === TANNER);
    assert.equal(craftSkillOf(g), 'leatherworking');
    assert.equal(madeAtForge(g), false);
    for (const id of Object.keys(g.recipe)) assert.ok(['leather', 'plate'].includes(GOODS[id]?.kind), `${g.id} takes ${id}`);
  }
  const worth = (cut) => HIDE_LIST.map((h) => leatherOf(`${h.id}_${cut}`).reduce((n, g) => n + g.def, 0));
  for (const cut of ['strider', 'prowler']) {
    const list = worth(cut);
    for (let i = 1; i < list.length; i++) assert.ok(list[i] > list[i - 1], `${cut}: ${list}`);
  }
  for (const b of BLUEPRINTS) {
    const id = b.id.replace('_', '');
    assert.deepEqual(leatherOf(b.id).map((g) => g.slot).sort(), ['arms', 'boots', 'chest', 'helm', 'legs']);
    assert.ok(painterFor(id), `${id} is drawn on the hunter`);
    assert.ok(LEATHER_COVER[id], `${id} covers what is under it`);
    const set = SETS.find((s) => s.id === id);
    assert.equal(set.tier, 'leather');
    assert.equal(set.role, b.cut === 'strider' ? 'Ranger' : 'Rogue');
  }
  assert.equal(new Set(GEAR.map((g) => g.id)).size, GEAR.length, 'no id is used twice');
});

test('every ranger and rogue set made from monster parts takes leather and plates, at the leatherworker\'s bench', () => {
  assert.ok(light.length >= 120, `${light.length} pieces`);
  const sets = new Set(SETS.filter((s) => s.tier === 'leather').map((s) => s.id));
  for (const g of GEAR) {
    if (g.type !== 'armor' || !sets.has(g.set) || isLeatherGear(g)) continue;
    const made = !g.found && !g.starter && Object.keys(g.recipe || {}).length > 0;
    assert.equal(isLightArmor(g), made, g.id);
  }
  for (const g of light) {
    const ids = Object.keys(g.recipe);
    assert.equal(ids.filter((id) => LEATHER_IDS.includes(id)).length, 1, `${g.id} takes one leather`);
    assert.equal(ids.filter((id) => PLATE_IDS.includes(id)).length, 1, `${g.id} takes one metal's plates`);
    assert.ok(!ids.some((id) => id.endsWith('_bar')), `${g.id} takes no bars`);
    assert.ok(ids.some((id) => MATERIALS[id]), `${g.id} still takes its monster's parts`);
    const hide = HIDE_LIST.find((h) => ids.includes(leatherId(h.id)));
    assert.ok(hide.level <= g.reqSmith, `${g.id} (level ${g.reqSmith}): ${hide.id} leather can be tanned by then`);
    assert.ok(isLeatherwork(g) && craftSkillOf(g) === 'leatherworking' && !madeAtForge(g));
    assert.ok(g.forgeXp > 0);
  }
  // Cloth from the same monsters is the loom's (tests/three-crafts.test.js): cloth in the recipe, and no bars either.
  const hood = Object.keys(gearById('tigerclothhood').recipe);
  assert.ok(hood.some((id) => id.endsWith('_cloth')) && !hood.some((id) => /_(bar|plate|leather)$/.test(id)));
});

test('a leatherworker makes monster armor with leather and plates; a smith without the skill cannot', () => {
  const g = gearById('tigerleatherhelm');
  const goods = {}, materials = {};
  for (const [id, n] of Object.entries(g.recipe)) (MATERIALS[id] ? materials : goods)[id] = n;
  const raw = { goods, materials, seen: { tiger: true } };
  assert.equal(hunter({ ...raw, xp: { smithing: xpForLevel(99) } }).craft(g.id), false);
  const p = hunter({ ...raw, xp: { leatherworking: xpForLevel(g.reqSmith) } });
  assert.equal(p.craft(g.id), true);
  for (const id of Object.keys(g.recipe)) assert.equal(MATERIALS[id] ? p.count(id) : p.good(id), 0, `${id} was used`);
  assert.ok(p.data.xp.leatherworking > xpForLevel(g.reqSmith));
});

test('the herds stand on farms, each cow in its own pasture, and a cow is level 5', () => {
  assert.equal(COW_LEVEL, 5);
  const posts = cowPosts();
  assert.equal(posts.length, HERDS.reduce((n, h) => n + h.head, 0));
  assert.equal(new Set(posts.map((c) => c.id)).size, posts.length);
  for (const c of posts) assert.ok(Math.abs(c.x - c.pen.cx) <= c.pen.hx && Math.abs(c.z - c.pen.cz) <= c.pen.hz, c.id);
});

test('a cow grazes and ambles, bolts from whoever strikes it, and never leaves its pasture', () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const h of HERDS) {
    const c = { x: h.pen.cx, z: h.pen.cz, yaw: 0, pen: h.pen };
    const states = new Set();
    let t = 0;
    const run = (secs) => { for (let i = 0; i < secs * 20; i++) { t += 50; stepCow(c, t, 0.05, random); states.add(c.state); assert.ok(c.mv <= COW_RUN + 1e-9); assert.ok(Math.abs(c.x - h.pen.cx) <= h.pen.hx + 1e-9 && Math.abs(c.z - h.pen.cz) <= h.pen.hz + 1e-9, h.id); } };
    run(120);
    assert.ok(states.has('graze') && states.has('wander'), `${h.id}: ${[...states]}`);
    const from = { x: c.x - 1, z: c.z };
    const at = { x: c.x, z: c.z };
    spookCow(c, from.x, from.z, t);
    run(2);
    assert.equal(c.state, 'flee');
    assert.ok(Math.hypot(c.x - at.x, c.z - at.z) > 1.5, `${h.id}: it ran`);
    run(4);
    assert.notEqual(c.state, 'flee', 'and calms down again');
  }
});

test('all ten Good Hide quests can be finished in order', () => {
  const p = hunter({ gold: 100000 });
  const j = new Journal(p);
  p.onAct = (act, n, detail) => j.onAct(act, n, detail);
  const line = SKILL_QUESTS.filter((q) => q.skill === 'leatherworking');
  assert.equal(line.length, 10);
  for (const [i, q] of line.entries()) {
    assert.deepEqual(q.requires, i ? [line[i - 1].id] : []);
    p.data.xp.leatherworking = Math.max(p.data.xp.leatherworking || 0, xpForLevel(q.level));
    j.openAvailable();
    if (j.status(q.id) !== 'active') j.start(q.id);
    assert.equal(j.status(q.id), 'active', `${q.id} opens`);
    for (let guard = 0; j.status(q.id) === 'active' && guard < 30; guard++) {
      const step = q.steps[j.row(q.id).step];
      const at = `${q.id} / ${step.id}`;
      for (const id of step.only || []) assert.ok(TANS[id].level <= q.level, `${at}: ${id}`);
      if (step.kind === 'talk') assert.equal(j.finishTalk(q.id).ok, true, at);
      else if (step.kind === 'kill') j.onKill(step.types[0]);
      else if (step.kind === 'skill') { p.data.xp.leatherworking = Math.max(p.data.xp.leatherworking, xpForLevel(step.level)); j.pulse(null, {}); }
      else if (step.kind === 'hold') { for (const g of step.goods) p.addGood(g.id, g.n); j.pulse(null, {}); }
      else if (step.act === 'tan') { const t = TANS[step.only[0]]; for (const [id, n] of Object.entries(t.parts)) p.data.materials[id] = n * step.count; assert.equal(p.tanHide(t.id, step.count), step.count, at); }
      else if (step.act === 'plates') { p.addGood('copper_bar', step.count); assert.equal(p.forgePlates('copper', true), step.count, at); }
      else if (step.act === 'leather') { p.addGood('cow_leather', 4); assert.ok(p.learnPattern('cow_strider') && p.craft('cowstriderboots'), at); }
      else assert.fail(`${at}: no way to do it`);
    }
    assert.equal(j.status(q.id), 'done', q.id);
  }
});
