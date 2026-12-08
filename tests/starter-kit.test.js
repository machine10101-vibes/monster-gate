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

function hunter({ journal = null, xp = {}, kills = {}, goods = {} } = {}) {
  return {
    data: { journal, xp, kills, goods: { ...goods } },
    saves: 0,
    save() { this.saves++; },
    good(id) { return this.data.goods[id] || 0; },
    takeGood(id, n) { this.data.goods[id] = this.good(id) - n; return true; },
  };
}

const gameOf = (journal) => ({ items: [], progress: {}, journal });

test('a new hunter starts with only the Teleportation Tome', () => {
  const j = new Journal(hunter());
  for (const id of [...KIT_TOOLS, 'fishnet']) assert.equal(j.hasTool(id), false, `${id} is not in the starting kit`);
  assert.deepEqual(bagTools(gameOf(j)).map((t) => t.id), ['tome']);
  assert.equal(j.state.kit, 2, 'the rule is applied once and remembered');
});

test("each Hunter's Kit quest is open from the start in Oakhollow and hands over its tool", () => {
  const j = new Journal(hunter());
  const giver = { 'kit-knife': 'dalla', 'kit-pole': 'child', 'kit-tinderbox': 'farmer' };
  for (const q of KIT_QUESTS) {
    assert.equal(j.status(q.id), 'active', `${q.id} starts by itself`);
    assert.equal(q.giverNpc, giver[q.id]);
    assert.equal(j.offerFor(q.giverNpc), null, 'already started, so the giver shows the talk step');
    assert.equal(j.scriptFor(q.giverNpc)?.questId, q.id);
  }
  assert.equal(j.status('fish-first-net'), 'active', "Mira's net quest is open from the start too");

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
  assert.deepEqual(bagTools(gameOf(j)).map((t) => t.id), ['tome', 'knife', 'fishrod', 'fishnet', 'tinderbox']);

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
  }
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
