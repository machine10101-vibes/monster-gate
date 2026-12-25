import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTS, STORY_QUESTS, questById } from '../src/data/quests.js';
import { ACT_NAMES } from '../src/data/story/index.js';
import { QUEST_ACTS } from '../src/data/questActs.js';
import { QUEST_PLACES } from '../src/data/questPlaces.js';
import { questCombatXp, questGold, questSkillXp } from '../src/data/questRewards.js';
import { STATS } from '../server/content.js';
import { Journal } from '../src/systems/journal.js';
import { CLASS_IDS, GATHER_SKILLS, checkQuests, npcIds } from './quest-check.mjs';

/** The first quests are older than the rules: one opens on a hunt, one is a single conversation. */
const GRANDFATHERED = [
  'board: too few steps for its size',
  'board: the first step must be a talk with the quest giver',
  'board: the first talk must be with giverNpc',
  'mark: too few steps for its size',
];

/** Quest ids the game shipped with. A hunter's journal is keyed by them, so none may disappear. */
const SHIPPED = [
  'restless', 'board', 'pit', 'lira', 'fence', 'shiny', 'mark', 'deepdig', 'burntpan', 'keepassault', 'budgenest', 'ironhide',
  'gilan-pick', 'gilan-bowl', 'gilan-roots', 'gilan-timber', 'gilan-reed',
  'fish-first-net', 'fish-fire', 'fish-silverrun', 'fish-pirate-shore', 'fish-frozen-water', 'fish-shark', 'fish-estuary', 'fish-reef',
  'fish-cold-depths', 'fish-offshore', 'fish-abyss',
  ...CLASS_IDS.flatMap((c) => [`${c}-oak-letter`]),
  'warrior-oath', 'warrior-oathkept', 'ranger-path', 'ranger-mark', 'mage-spark', 'mage-gate', 'paladin-vow', 'paladin-vowkept',
  'rogue-rules', 'rogue-noname',
];

const steps = (list = QUESTS) => list.flatMap((q) => q.steps.map((s) => ({ q, s })));

test('every quest step points at something that exists in the world', () => {
  const problems = checkQuests(QUESTS).filter((p) => !GRANDFATHERED.includes(p));
  assert.deepEqual(problems, []);
  assert.ok(npcIds().size > 150, 'the people of both continents are known to the checker');
});

test('no shipped quest id has gone, so every journal still reads', () => {
  for (const id of SHIPPED) assert.ok(questById(id), `${id} is still a quest`);
});

test('every quest can be reached: requirements form a chain back to an opening quest', () => {
  const done = new Set();
  let grew = true;
  while (grew) {
    grew = false;
    for (const q of QUESTS) {
      if (done.has(q.id)) continue;
      if ((q.requires || []).every((r) => done.has(r))) {
        done.add(q.id);
        grew = true;
      }
    }
  }
  assert.deepEqual(QUESTS.filter((q) => !done.has(q.id)).map((q) => q.id), [], 'no quest is locked behind a missing or circular requirement');
  assert.ok(QUESTS.some((q) => !(q.requires || []).length), 'at least one quest starts without requirements');
});

test('the story is one hundred quests in ten acts of ten, from Oakhollow to the closing of the Gate', () => {
  assert.equal(STORY_QUESTS.filter((q) => q.act).length, 100);
  assert.equal(STORY_QUESTS.length, 112);
  for (let act = 1; act <= ACT_NAMES.length; act++) {
    assert.equal(STORY_QUESTS.filter((q) => q.act === act).length, 10, `act ${act} has ten quests`);
  }
  assert.equal(STORY_QUESTS[0].id, 'restless');
  assert.equal(STORY_QUESTS[99].id, 'closing');
  // Acts rise in level, and nothing in the story requires a class or skill line.
  let floor = 0;
  for (let act = 1; act <= 10; act++) {
    const levels = STORY_QUESTS.filter((q) => q.act === act).map((q) => q.level);
    assert.ok(Math.max(...levels) >= floor, `act ${act} reaches at least the level the last act started at`);
    floor = Math.min(...levels);
  }
  assert.ok(STORY_QUESTS[99].level >= 90, 'the story ends at the top of the level range');
  for (const q of STORY_QUESTS) {
    for (const r of q.requires) assert.equal(questById(r).line, 'story', `${q.id} requires only story quests`);
    for (const r of q.requires) assert.ok(questById(r).level <= q.level, `${q.id} is not below ${r}, which it requires`);
  }
  // The finale is only reached through every act's last quest.
  const needs = new Set();
  const walk = (id) => { if (needs.has(id)) return; needs.add(id); questById(id).requires.forEach(walk); };
  walk('closing');
  for (const id of ['hinge-one', 'second-verse', 'black-arch', 'cold-counsel', 'kings-road', 'mountain-oath', 'compact', 'hinge-tide', 'ironhide']) {
    assert.ok(needs.has(id), `the closing of the Gate needs ${id}`);
  }
  assert.ok(needs.size >= 50, 'the spine of the story is at least half of it');
});

test('the Far Milestones and the class roads lead hunters across both continents', () => {
  const roads = STORY_QUESTS.filter((q) => q.series === 'The Far Milestones');
  assert.equal(roads.length, 12);
  assert.deepEqual(roads.slice(1).map((q) => q.requires), roads.slice(0, -1).map((q) => [q.id]));
  const spots = new Set(roads.flatMap((q) => q.steps.filter((s) => s.kind === 'visit').map((s) => s.spot)));
  const pinned = [
    'harefield', 'hayfield', 'longacre', 'northleas', 'mirrormere', 'silverrun-crossing', 'silverrun-reach', 'seawind-leas',
    'southford', 'elderwood', 'budge-door', 'ashfang-camp', 'emberjaw-camp', 'cindereye-camp', 'ashen-lookout',
    'grimhollow', 'ironhearth', 'glasmere-landing', 'mount-durnhal', 'durnhal-gate', 'elandor', 'thalindel',
    'quagmire-hollow', 'briarheart-clearing', 'copperhold', 'redgorge-mining-camp', 'saltmere', 'tithe-barn-field',
    'wreckers-strand', 'thunderhold-shelf', 'frostmere', 'frostvein-camp', 'frostgaze-camp', 'oneye-mesa',
    'deeps-gate', 'deeps-echo', 'deeps-fungal', 'deeps-glowcap', 'deeps-underlake',
    'sewers-stair', 'sewers-kingsdrain', 'sewers-warrens', 'sewers-eastvault', 'sewers-outfall',
    'deepmine-copper', 'deepmine-iron', 'deepmine-crossing', 'deepmine-mithril', 'deepmine-adamite', 'deepmine-motherlode',
    'southmead', 'cinderfall',
  ];
  for (const id of pinned) assert.ok(spots.has(id), `the milestones stand in ${id}`);
  assert.ok(roads.filter((q) => q.steps.some((s) => s.choices)).length >= 4, 'the road keeps offering choices');
  const continent = (id) => (QUEST_PLACES[id].x >= 1100 ? 'cas' : 'nor');
  for (const id of ['warrior-far-posts', 'ranger-unwalked', 'mage-three-heats', 'paladin-far-watches', 'rogue-long-way', 'warrior-two-flanks', 'ranger-side-halls', 'mage-side-drains', 'paladin-two-flocks', 'rogue-two-doors']) {
    const q = questById(id);
    assert.ok(q, id);
    const regs = new Set(q.steps.filter((s) => s.kind === 'visit').map((s) => continent(s.spot)));
    assert.deepEqual([...regs].sort(), ['cas', 'nor'], `${id} walks both continents`);
    assert.ok(q.steps.some((s) => s.choices), `${id} asks the hunter to choose`);
  }
});

test('the story crosses both continents and enters every den', () => {
  const spots = new Set(steps(STORY_QUESTS).filter(({ s }) => s.kind === 'visit').map(({ s }) => s.spot));
  const noreldin = ['gate', 'gilantre', 'silverleaf', 'sunfeather', 'pirate-shore', 'oasis', 'deepwell', 'pinestrand', 'glimmerfrost', 'glacier-bay', 'greystone-summit', 'cinderfall'];
  const casindora = ['falenstine-quay', 'falenstine-castle', 'kragmor', 'durnhal-hold', 'sylvaranth', 'temple-of-the-vine', 'sandtusk-camp', 'ashen-caldera', 'frostvein-gorge', 'sunwell-oasis', 'redgorge-canyon'];
  const dens = ['budgenest', 'darksycle-door', 'ironhide-door', 'volcano-lair', 'frozen-throne', 'drowned-grotto', 'hellspire', 'dawnspire', 'warfield'];
  for (const id of [...noreldin, ...casindora, ...dens]) assert.ok(spots.has(id), `the story visits ${id}`);
  assert.ok([...spots].some((s) => s.startsWith('deeps-')), 'the story goes into the Durnhal Deeps');
  assert.ok([...spots].some((s) => s.startsWith('sewers-')), 'the story goes into the Falenstine Sewers');
  assert.ok([...spots].some((s) => s.startsWith('deepmine-')), 'the story goes into the Copperhold Deep Mine');
  assert.ok(spots.size >= 70, `the story visits at least seventy places (${spots.size})`);
  for (const id of spots) assert.ok(QUEST_PLACES[id] || ['hellspire', 'dawnspire', 'warfield', 'coliseum', 'westwood', 'markoak', 'reed', 'smithy', 'forge'].includes(id));
});

test('between them the quests use every kind of play and hunt every monster on World 1', () => {
  const acts = new Set(steps().filter(({ s }) => s.kind === 'act').map(({ s }) => s.act));
  // Buying a lot needs another hunter to have listed one, so no quest may depend on it.
  assert.ok(!acts.has('market-buy'), 'no quest waits on another hunter selling something');
  for (const act of Object.keys(QUEST_ACTS)) if (act !== 'market-buy') assert.ok(acts.has(act), `some quest asks a hunter to ${act}`);
  const hunted = new Set(steps().filter(({ s }) => s.kind === 'kill').flatMap(({ s }) => s.types || []));
  // The village hens are the one thing on World 1 no quest asks a hunter to kill.
  const huntable = Object.keys(STATS).filter((type) => type !== 'chicken');
  for (const type of huntable) assert.ok(hunted.has(type), `some quest hunts ${type}`);
  // The Barrow Gates' monsters live behind those gates, so their own line hunts them; the story hunts everything else.
  const gateHunted = new Set(steps(QUESTS.filter((q) => q.line === 'gate')).filter(({ s }) => s.kind === 'kill').flatMap(({ s }) => s.types || []));
  const storyHunted = new Set(steps(STORY_QUESTS).filter(({ s }) => s.kind === 'kill').flatMap(({ s }) => s.types || []));
  // The cows are the leatherworker's to send a hunter after, in the Good Hide line.
  for (const type of huntable) if (!gateHunted.has(type) && type !== 'cow') assert.ok(storyHunted.has(type), `the story hunts ${type}`);
  const kinds = new Set(steps().map(({ s }) => s.kind));
  for (const kind of ['talk', 'visit', 'kill', 'hold', 'gather', 'skill', 'act']) assert.ok(kinds.has(kind), `some quest has a ${kind} step`);
});

test('every skill has a quest line that climbs from its first level to its last', () => {
  for (const skill of GATHER_SKILLS) {
    const line = QUESTS.filter((q) => q.skill === skill);
    assert.ok(line.length >= 10, `${skill} has at least ten quests (${line.length})`);
    assert.ok(line[0].level <= 3 && !line[0].requires.length, `${skill} opens at the start`);
    assert.ok(line[line.length - 1].level >= 70, `${skill} reaches the high levels`);
    for (let i = 1; i < line.length; i++) {
      assert.deepEqual(line[i].requires, [line[i - 1].id], `${line[i].id} follows ${line[i - 1].id}`);
      assert.ok(line[i].level >= line[i - 1].level, `${line[i].id} is not below the quest before it`);
    }
    for (const q of line) {
      assert.deepEqual(Object.keys(q.reward.skillXp), [skill], `${q.id} pays ${skill} XP`);
      assert.equal(q.reward.skillXp[skill], questSkillXp(q.level, q.size));
      for (const r of q.requires) assert.equal(questById(r).skill, skill, `${q.id} needs only its own line`);
    }
  }
});

test('every class has a line of its own from level 1 to the top', () => {
  for (const classId of CLASS_IDS) {
    const line = QUESTS.filter((q) => q.classId === classId);
    assert.ok(line.length >= 17, `${classId} has at least seventeen quests (${line.length})`);
    assert.ok(line[line.length - 1].level >= 90, `${classId} ends at the top`);
    for (let i = 1; i < line.length; i++) {
      assert.deepEqual(line[i].requires, [line[i - 1].id], `${line[i].id} follows ${line[i - 1].id}`);
      assert.ok(line[i].level >= line[i - 1].level, `${line[i].id} is not below the quest before it`);
    }
    for (const q of line) assert.equal(q.line, 'class');
  }
});

test('gold and XP follow the level and size of the quest, and nothing pays out of turn', () => {
  for (const q of QUESTS) {
    const goldLevel = q.skill ? Math.max(1, Math.round(q.level * 0.8)) : q.level;
    assert.equal(q.reward.gold, questGold(goldLevel, q.size), `${q.id} pays the gold its level and size earn`);
    if (q.skill) assert.equal(q.reward.xp, undefined, `${q.id} pays skill XP, not combat XP`);
    else assert.equal(q.reward.xp, questCombatXp(q.level, q.size), `${q.id} pays the XP its level and size earn`);
  }
  // A higher level never pays less for the same length of quest; a longer quest never pays less at the same level.
  for (const size of [1, 2, 3, 4]) {
    for (let level = 2; level <= 99; level++) {
      assert.ok(questGold(level, size) >= questGold(level - 1, size));
      assert.ok(questCombatXp(level, size) >= questCombatXp(level - 1, size));
      assert.ok(questSkillXp(level, size) >= questSkillXp(level - 1, size));
    }
  }
  for (let level = 1; level <= 99; level++) {
    for (const size of [2, 3, 4]) {
      assert.ok(questGold(level, size) > questGold(level, size - 1));
      assert.ok(questCombatXp(level, size) > questCombatXp(level, size - 1));
    }
  }
  // Fair, not a windfall: the longest quest at a level pays under four stat levels of XP and under two trainer lessons of gold.
  for (const q of QUESTS.filter((x) => !x.skill)) {
    assert.ok(q.reward.xp <= questCombatXp(q.level, 2) * 2.7);
    assert.ok(q.reward.gold <= 2 * (10 + 3 * q.level * q.level) + 100, `${q.id} gold is in reach of a trainer's fee at its level`);
  }
  const story = STORY_QUESTS;
  const total = story.reduce((n, q) => n + q.reward.gold, 0);
  assert.ok(total > 60000 && total < 250000, `the whole story pays a sensible purse (${total})`);
});

/** A hunter at the top of every level who carries whatever a step asks for. */
function hunter(classId) {
  const goods = {};
  return {
    data: { journal: null }, classId, hunterLevel: 200, goods,
    save() {}, level: () => 99, good: (id) => goods[id] | 0,
    takeGood(id, n) { if ((goods[id] | 0) < n) return false; goods[id] -= n; return true; },
    crafted: () => false, grantFound() { return true; },
  };
}

test('a hunter of each class can walk every quest in the journal from its first talk to its reward', () => {
  const spots = Object.fromEntries([...Object.keys(QUEST_PLACES), 'smithy', 'forge', 'hellspire', 'dawnspire', 'warfield', 'coliseum', 'westwood', 'markoak', 'reed']
    .map((k, i) => [k, { x: i * 1000, z: 0 }]));
  const nowhere = { x: -99999, z: -99999 };
  for (const classId of CLASS_IDS) {
    const p = hunter(classId);
    const j = new Journal(p);
    const mine = QUESTS.filter((q) => !q.classId || q.classId === classId);
    const left = new Set(mine.map((q) => q.id));
    let gold = 0;
    let xp = 0;
    for (let round = 0; round < 120 && left.size; round++) {
      for (const q of mine) {
        if (!left.has(q.id) || j.status(q.id) === 'locked') continue;
        if (j.status(q.id) !== 'active') assert.ok(j.start(q.id, false) !== null, `${q.id} can start`);
        for (let guard = 0; guard < 60 && j.status(q.id) === 'active'; guard++) {
          const step = q.steps[j.row(q.id).step];
          let evs = [];
          if (step.kind === 'talk') {
            for (const d of [step.deliver, step.alsoDeliver].filter(Boolean)) p.goods[d.id] = (p.goods[d.id] | 0) + d.n;
            evs = [j.finishTalk(q.id, step.choices?.[0]?.id)];
            assert.ok(evs[0]?.ok, `${q.id} ${step.id}: the talk finishes`);
          } else if (step.kind === 'kill') {
            for (let n = 0; n < step.count; n++) evs.push(...j.onKill(step.types?.[0] || 'direwolf'));
          } else if (step.kind === 'visit') {
            assert.ok(spots[step.spot], `${q.id} ${step.id}: ${step.spot} is a place`);
            evs = j.pulse(spots[step.spot], spots);
          } else if (step.kind === 'hold') {
            for (const g of step.goods) p.goods[g.id] = (p.goods[g.id] | 0) + g.n;
            evs = j.pulse(nowhere, spots);
          } else if (step.kind === 'gather') {
            evs = j.onGather(step.fish || step.good, step.count);
          } else if (step.kind === 'act') {
            evs = j.onAct(step.act, step.count || 1, [].concat(step.only || [])[0] ?? null);
          } else {
            evs = j.pulse(nowhere, spots);
          }
          for (const e of evs) {
            if (!e?.complete) continue;
            gold += e.gold || 0;
            xp += e.xp || 0;
          }
        }
        assert.equal(j.status(q.id), 'done', `${q.id} completes for a ${classId}`);
        left.delete(q.id);
      }
    }
    assert.deepEqual([...left], [], `a ${classId} finishes every quest`);
    assert.equal(gold, mine.reduce((n, q) => n + q.reward.gold, 0), `a ${classId} is paid every purse`);
    assert.equal(xp, mine.reduce((n, q) => n + (q.reward.xp || 0), 0), `a ${classId} is paid every quest's XP`);
  }
});
