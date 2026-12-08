import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { KIT_QUESTS, KIT_TOOL_QUEST } from '../src/data/kitQuests.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { KIT_TOOLS, QUEST_TOOLS } from '../src/data/gathering.js';
import { Journal } from '../src/systems/journal.js';
import { bagTools } from '../src/systems/bagKit.js';
import { CRATE_SCALE, OAK_CRATE } from '../src/world/storageCrate.js';
import { blankState, sanitizeState } from '../server/persistence/schema.js';

const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

function hunter({ journal = null, xp = {}, kills = {}, goods = {}, crafted = {}, stored = [] } = {}) {
  return {
    data: { journal, xp, kills, goods: { ...goods }, crafted: { ...crafted } },
    saves: 0,
    save() { this.saves++; },
    good(id) { return this.data.goods[id] || 0; },
    takeGood(id, n) { this.data.goods[id] = this.good(id) - n; return true; },
    crafted(id) { return !!this.data.crafted[id]; },
    level() { return 1; },
    storedGear(id) { return stored.includes(id); },
  };
}

const gameOf = (journal) => ({ items: [], progress: journal.progress, journal });

test('a new hunter starts with only the Teleportation Tome', () => {
  const j = new Journal(hunter());
  for (const id of [...KIT_TOOLS, 'fishnet']) assert.equal(j.hasTool(id), false, `${id} is not in the starting kit`);
  assert.deepEqual(bagTools(gameOf(j)).map((t) => t.id), ['tome']);
  assert.equal(j.state.kit, 2, 'the rule is applied once and remembered');
});

test("each Hunter's Kit quest is open from the start in Oakhollow and hands over its tool", () => {
  const j = new Journal(hunter());
  const giver = { 'kit-pickaxe': 'smith', 'kit-hatchet': 'smith', 'kit-knife': 'dalla', 'kit-pole': 'child', 'kit-tinderbox': 'farmer' };
  assert.equal(j.status('kit-knife'), 'locked', 'the knife quest chops birch, so it waits for the hatchet');
  for (const q of KIT_QUESTS.filter((x) => x.id !== 'kit-knife')) {
    assert.equal(j.status(q.id), 'active', `${q.id} starts by itself`);
    assert.equal(q.giverNpc, giver[q.id]);
    assert.equal(j.offerFor(q.giverNpc), null, 'already started, so the giver shows the talk step');
    // Bram holds two: the pickaxe first, then the hatchet once the pickaxe talk is done.
    if (q.id !== 'kit-hatchet') assert.equal(j.scriptFor(q.giverNpc)?.questId, q.id);
  }
  assert.equal(j.status('fish-first-net'), 'active', "Mira's net quest is open from the start too");

  // Bram: talk, see Greyrock Pit, talk -> copper pickaxe. Talk, two slimes, talk -> copper hatchet.
  j.finishTalk('kit-pickaxe');
  assert.equal(j.row('kit-pickaxe').step, 1);
  assert.equal(j.scriptFor('smith')?.questId, 'kit-hatchet', 'while the pit visit is pending, Bram talks about the hatchet');
  j.pulse({ x: 300, z: 300 }, { pit: { x: 300, z: 300, r: 14 } });
  assert.equal(j.row('kit-pickaxe').step, 2, 'walking into Greyrock Pit counts');
  const pick = j.finishTalk('kit-pickaxe');
  assert.equal(pick.complete, true);
  assert.equal(pick.gear, 'copperpickaxe', 'the quest reward is the copper pickaxe');
  j.finishTalk('kit-hatchet');
  j.onKill('slime');
  j.onKill('slime');
  const hatchet = j.finishTalk('kit-hatchet');
  assert.equal(hatchet.gear, 'copperhatchet');
  assert.equal(j.status('kit-knife'), 'active', 'with the hatchet quest done, Dalla offers the knife');
  j.progress.data.crafted.copperpickaxe = true;
  j.progress.data.crafted.copperhatchet = true;

  // Dalla: talk, chop three birch logs, talk -> carving knife.
  assert.equal(j.finishTalk('kit-knife').ok, true);
  assert.equal(j.hasTool('knife'), false);
  j.onGather('birch_logs', 2);
  assert.equal(j.row('kit-knife').step, 1);
  j.onGather('birch_logs', 1);
  assert.equal(j.row('kit-knife').step, 2);
  const knife = j.finishTalk('kit-knife');
  assert.equal(knife.complete, true);
  assert.equal(j.hasTool('knife'), true);

  // Pip: talk, hold five feathers, talk -> fishing pole.
  j.finishTalk('kit-pole');
  assert.deepEqual(j.pulse(null, null).filter((e) => e?.questId === 'kit-pole'), [], 'no feathers yet');
  j.progress.data.goods.feather = 5;
  j.pulse(null, null);
  assert.equal(j.row('kit-pole').step, 2);
  j.finishTalk('kit-pole');
  assert.equal(j.hasTool('fishrod'), true);

  // Old Tobin: talk, three slimes, talk -> tinderbox.
  j.finishTalk('kit-tinderbox');
  j.onKill('boar');
  j.onKill('slime');
  j.onKill('voidslime');
  assert.equal(j.row('kit-tinderbox').step, 1, 'boars do not count');
  j.onKill('slime');
  j.finishTalk('kit-tinderbox');
  assert.equal(j.hasTool('tinderbox'), true);

  // Mira: the first talk of her fishing quest hands over the small net.
  assert.equal(j.finishTalk('fish-first-net').tool, 'fishnet');
  assert.deepEqual(bagTools(gameOf(j)).map((t) => t.id), ['tome', 'knife', 'copperpickaxe', 'copperhatchet', 'fishrod', 'fishnet', 'tinderbox']);

  const again = new Journal(j.progress);
  for (const id of ['knife', 'fishrod', 'fishnet', 'tinderbox']) assert.equal(again.hasTool(id), true, `${id} is saved`);
});

test('hunters who played before the rule keep every starting tool, and their kit quests are done', () => {
  for (const before of [
    hunter({ journal: { quests: { restless: { started: true, done: true, step: 3 } } } }),
    hunter({ journal: { quests: {} }, xp: { woodcutting: 40 } }),
    hunter({ journal: { quests: {} }, kills: { slime: 2 } }),
  ]) {
    const j = new Journal(before);
    for (const id of [...KIT_TOOLS, 'fishnet']) assert.equal(j.hasTool(id), true, `${id} kept`);
    for (const q of KIT_QUESTS) assert.equal(j.status(q.id), 'done');
    assert.ok(before.crafted('copperpickaxe') && before.crafted('copperhatchet'), 'they keep mining and chopping');
  }
  // A hunter who already forged an iron pickaxe gets no copper one, only the hatchet they lacked.
  const smith = hunter({ journal: { quests: {} }, xp: { mining: 900 }, crafted: { ironpickaxe: true } });
  new Journal(smith);
  assert.equal(smith.crafted('copperpickaxe'), false);
  assert.equal(smith.crafted('copperhatchet'), true);
  // Once applied, a later load never hands out tools again.
  const fresh = new Journal(hunter());
  fresh.progress.data.xp = { fishing: 500 };
  const reloaded = new Journal(fresh.progress);
  assert.equal(reloaded.hasTool('fishrod'), false);
});

test('the kit tools are quest tools everywhere: data, server save and fishing checks', () => {
  for (const id of KIT_TOOLS) assert.ok(QUEST_TOOLS.includes(id));
  for (const [tool, id] of Object.entries(KIT_TOOL_QUEST)) {
    const q = questById(id);
    assert.ok(q, id);
    assert.ok(q.steps.some((s) => s.toolReward === tool), `${id} hands over ${tool}`);
  }
  assert.ok(QUESTS.slice(0, 3).every((q) => q.line === 'kit'), 'the journal lists the kit first');
  const saved = sanitizeState({ ...blankState('Ann'), journal: { quests: {}, ownedTools: { knife: true, fishrod: true, tinderbox: true, fishnet: true, bogus: true }, kit: 2 } });
  assert.deepEqual(saved.journal.ownedTools, { fishnet: true, knife: true, fishrod: true, tinderbox: true });
  assert.equal(saved.journal.kit, 2);
  const world = src('../server/world.js');
  assert.match(world, /fish\?\.tool === 'rod' \? 'fishrod'/, 'World 1 refuses a rod catch without the pole');
  const gather = src('../src/systems/gather.js');
  assert.match(gather, /hasTool\?\.\('tinderbox'\)/);
  assert.doesNotMatch(gather, /tool === 'fishrod' \|\|/);
  assert.match(src('../src/main.js'), /openCarve\(\) \{[\s\S]{0,120}hasTool\?\.\('knife'\)/);
});

test('the storage crate is drawn at half size, and Oakhollow\'s stands outside town in front of the market stalls', () => {
  assert.equal(CRATE_SCALE, 0.5);
  const world = src('../src/world/world.js');
  const falen = src('../src/world/falenstine.js');
  assert.match(world, /g\.scale\.setScalar\(CRATE_SCALE\)/);
  assert.match(falen, /g\.scale\.setScalar\(CRATE_SCALE\)/);
  // Stalls stand at z 86 (x 67, 72, 77) with their goods facing south, away from the town centre (72, 76).
  assert.ok(OAK_CRATE.z > 87.5 && OAK_CRATE.z < 92, 'on the goods side of the stalls');
  assert.ok(OAK_CRATE.x > 64 && OAK_CRATE.x < 70, 'in front of the stalls, beside the south road');
  assert.ok(Math.hypot(OAK_CRATE.x - 72, OAK_CRATE.z - 76) > 12, 'outside the town square');
});

test('mining needs a pickaxe and chopping a hatchet, carried in the Tools tab', async () => {
  const { bestPickaxe, bestHatchet, NEED_PICKAXE, NEED_HATCHET } = await import('../src/systems/gather.js');
  const { bagSlotsFrom } = await import('../src/systems/stacks.js');
  const { isToolGear, gearById } = await import('../src/data/catalog.js');
  assert.equal(bestPickaxe(hunter()), null);
  assert.equal(bestHatchet(hunter()), null);
  assert.match(NEED_PICKAXE, /Bram/);
  assert.match(NEED_HATCHET, /Bram/);
  const pr = hunter({ crafted: { copperpickaxe: true, mithrilhatchet: true, ironhatchet: true } });
  assert.equal(bestPickaxe(pr).id, 'copperpickaxe');
  assert.equal(bestHatchet(pr).id, 'mithrilhatchet', 'the best metal carried is used');
  assert.equal(bestPickaxe(hunter({ crafted: { copperpickaxe: true }, stored: ['copperpickaxe'] })), null, 'a pick left in storage is not carried');
  // Tools are kept apart from the rest of the inventory: no bag slot, and the storage box does not take them.
  assert.ok(isToolGear(gearById('runehatchet')) && isToolGear(gearById('copperpickaxe')));
  assert.ok(!isToolGear(gearById('coppersword')));
  assert.equal(bagSlotsFrom({ crafted: { copperpickaxe: true, copperhatchet: true } }), 0);
  assert.equal(bagSlotsFrom({ crafted: { copperpickaxe: true, coppersword: true } }), 1);
  const bag = src('../src/ui/bag.js');
  assert.match(bag, /!isToolGear\(g\)\)\.map/, 'the Gear tab leaves the tools out');
  assert.match(src('../src/ui/storage.js'), /isToolGear\(g\)\) continue/);
  const gather = src('../src/systems/gather.js');
  assert.match(gather, /if \(!bestPickaxe\(pr\)\) \{\s*g\.hud\.toast\(NEED_PICKAXE/);
  assert.match(gather, /if \(!bestHatchet\(pr\)\) \{\s*g\.hud\.toast\(NEED_HATCHET/);
  assert.match(src('../server/world.js'), /toolKind && !ownsToolKind\(saved\?\.state\?\.crafted, toolKind\)/);
});

test('a quest pickaxe or hatchet is carried, never put in hand as the weapon, and a full bag cannot refuse it', () => {
  const progress = src('../src/systems/progress.js');
  assert.match(progress, /g\.wtype !== 'pickaxe' && g\.wtype !== 'hatchet'\) this\.data\.weapon = id/);
  assert.match(progress, /if \(!isToolGear\(g\) && !this\.fitsBag/);
});
