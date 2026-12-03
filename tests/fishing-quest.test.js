import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTS } from '../src/data/quests.js';
import { Journal } from '../src/systems/journal.js';

function hunter(saved = null, fishingXp = 0) {
  return {
    data: { journal: saved, xp: { fishing: fishingXp } },
    saves: 0,
    save() { this.saves++; },
    good: () => 0,
    takeGood: () => true,
  };
}

test('Mira awards one persistent small-net entitlement; fresh catches advance shrimp, old stock does not', () => {
  const progress = hunter();
  const journal = new Journal(progress);
  assert.equal(journal.hasTool('fishnet'), false);
  const first = journal.finishTalk('fish-first-net');
  assert.equal(first.ok, true);
  assert.equal(first.tool, 'fishnet');
  assert.equal(journal.hasTool('fishnet'), true);
  assert.equal(journal.row('fish-first-net').step, 1);
  assert.deepEqual(journal.pulse(null, null), [], 'bag stock cannot complete a fresh catch');
  assert.deepEqual(journal.onGather('trout', 1), [], 'other fish do not count');
  assert.deepEqual(journal.onGather('shrimp', 0), [], 'failed catch does not count');
  journal.onGather('shrimp', 1);
  assert.equal(journal.objective('fish-first-net').n, 1);
  journal.onGather('shrimp', 1);
  assert.equal(journal.row('fish-first-net').step, 2);
  assert.equal(journal.finishTalk('fish-first-net').complete, true);
  assert.equal(journal.status('fish-fire'), 'active');
  const loaded = new Journal(progress);
  assert.equal(loaded.hasTool('fishnet'), true);
  assert.equal(loaded.row('fish-first-net').done, true);
  assert.equal(loaded.grantTool('fishnet'), false, 'the reward cannot duplicate');
});

test('legacy fishing XP or earlier quest progress keeps net access; a brand-new hunter starts without it', () => {
  assert.equal(new Journal(hunter()).hasTool('fishnet'), false);
  assert.equal(new Journal(hunter(null, 50)).hasTool('fishnet'), true);
  const legacy = { quests: { restless: { started: true, step: 1 } } };
  assert.equal(new Journal(hunter(legacy)).hasTool('fishnet'), true);
});

test('the tide ledger has a complete eleven-chapter route through existing NPCs and fish', () => {
  const chapters = QUESTS.filter((q) => q.series === 'The Tide Ledger');
  assert.deepEqual(chapters.map((q) => q.id), [
    'fish-first-net', 'fish-fire', 'fish-silverrun',
    'fish-pirate-shore', 'fish-frozen-water', 'fish-shark',
    'fish-estuary', 'fish-reef', 'fish-cold-depths', 'fish-offshore', 'fish-abyss',
  ]);
  for (let i = 1; i < chapters.length; i++) {
    assert.deepEqual(chapters[i].requires, [chapters[i - 1].id]);
    assert.ok(chapters[i].steps.some((step) => step.kind === 'gather'));
  }
  assert.deepEqual([...new Set(chapters.flatMap((q) => q.steps.filter((s) => s.kind === 'gather').map((s) => s.fish)))].sort(),
    ['baitfish', 'giant_eel', 'giant_squid', 'grouper', 'jellyfish', 'king_crab', 'lobster', 'pike', 'pikeminnow', 'salmon', 'sea_turtle', 'shrimp', 'stingray', 'sturgeon', 'tigershark', 'trout', 'tuna']);
});

test('each advanced fishing tool belongs to a reachable reward step and is restored on reload', () => {
  const progress = hunter();
  const j = new Journal(progress);
  const tools = {
    'fish-pirate-shore': 'ocean_reel',
    'fish-frozen-water': 'large_reel',
    'fish-reef': 'lobster_pot',
    'fish-cold-depths': 'crab_pot',
    'fish-offshore': 'large_net',
  };
  for (const [id, tool] of Object.entries(tools)) {
    assert.equal(j.hasTool(tool), false);
    for (const prerequisite of QUESTS.find((q) => q.id === id).requires) {
      const q = QUESTS.find((q) => q.id === prerequisite);
      j.state.quests[prerequisite] = { started: true, done: true, step: q.steps.length, pages: [] };
    }
    assert.ok(j.start(id));
    assert.equal(j.finishTalk(id).tool, tool);
    assert.equal(j.hasTool(tool), true);
  }
  const reloaded = new Journal(progress);
  for (const tool of Object.values(tools)) assert.equal(reloaded.hasTool(tool), true);
});
