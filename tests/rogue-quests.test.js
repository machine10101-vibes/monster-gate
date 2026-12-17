import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLASS_QUEST_SERIES } from '../src/data/classQuests.js';
import { QUESTS, questById } from '../src/data/quests.js';
import { MONSTERS, gearById } from '../src/data/catalog.js';
import { CLASSES } from '../src/data/skills.js';
import { falenstineFolk } from '../src/data/falenstineFolk.js';
import { OAK_TRAINER_CAMPS } from '../src/world/trainerCamps.js';
import { STATS } from '../server/content.js';
import { MONSTER_MIN_LEVEL, npcIds } from './quest-check.mjs';

const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const line = (cls) => QUESTS.filter((q) => q.classId === cls);
const ROGUE = line('rogue');
const PALADIN = line('paladin');
const steps = ROGUE.flatMap((q) => q.steps.map((s) => ({ q, s })));

test('the rogue has a trainer in Oakhollow, Gilantre and Falenstine', () => {
  const npcs = npcIds();
  for (const id of ['otr_rogue', 'gtr_rogue', 'ftr_rogue']) assert.ok(npcs.has(id), `${id} stands in the world`);

  // Oakhollow: a camp of his own and an NPC standing at it.
  const camp = OAK_TRAINER_CAMPS.find((c) => c.id === 'otr_rogue');
  assert.equal(camp?.cls, 'rogue');
  const oak = src('../src/entities/ambient.js').split('\n').find((l) => l.includes("id: 'otr_rogue'"));
  assert.match(oak, /title: 'Rogue Trainer', spot: 'otr_rogue', service: 'trainer', trainerClass: 'rogue'/);
  assert.match(src('../src/world/trainerCamps.js'), /camp\.cls === 'rogue'/, 'the rogue camp is dressed as its own, not as the shrine');

  // Gilantre: inside the round wall (radius 29.2 about 432, 144) and off both roads.
  const gil = src('../src/world/gilantre.js').split('\n').find((l) => l.includes("id: 'gtr_rogue'"));
  assert.match(gil, /title: 'Rogue Trainer', spot: 'gtr_rogue', service: 'trainer', trainerClass: 'rogue'/);
  const [, gx, gz] = gil.match(/x: ([\d.]+), z: ([\d.]+)/).map(Number);
  assert.ok(Math.hypot(gx - 432, gz - 144) < 27, 'inside the wall');
  assert.ok(Math.abs(gz - 144) > 5.4 && Math.abs(gx - 432) > 4.4, 'off the roads');

  // Falenstine: the plain ftr_ id the quests name, standing where nobody else does.
  const folk = falenstineFolk();
  const emmet = folk.find((p) => p.id === 'ftr_rogue');
  assert.ok(emmet, 'ftr_rogue is one of the Falenstine folk');
  assert.equal(emmet.service, 'trainer');
  assert.equal(emmet.trainerClass, 'rogue');
  assert.equal(emmet.title, 'Rogue Trainer');
  for (const p of folk) if (p !== emmet) assert.ok(Math.hypot(p.x - emmet.x, p.z - emmet.z) > 3, `${p.id} is not standing on the rogue trainer`);

  // The trainers the other classes have are still one each.
  for (const cls of ['warrior', 'ranger', 'mage', 'paladin', 'rogue']) {
    assert.equal(folk.filter((p) => p.trainerClass === cls).length, 1, `one ${cls} trainer in Falenstine`);
    assert.equal(OAK_TRAINER_CAMPS.filter((c) => c.cls === cls).length, 1, `one ${cls} camp at Oakhollow`);
  }
});

test('the rogue line is one unbroken chain under one series', () => {
  assert.ok(CLASSES.rogue, 'the rogue is a class');
  assert.equal(CLASS_QUEST_SERIES.rogue, 'The Quiet Trade');
  assert.ok(ROGUE.length > 0);
  assert.deepEqual(ROGUE[0].requires, []);
  const ids = new Set(ROGUE.map((q) => q.id));
  for (let i = 0; i < ROGUE.length; i++) {
    const q = ROGUE[i];
    assert.match(q.id, /^rogue-/);
    assert.equal(q.series, 'The Quiet Trade');
    assert.equal(q.line, 'class');
    for (const r of q.requires) {
      assert.ok(questById(r), `${q.id} requires ${r}, which exists`);
      assert.ok(ids.has(r), `${q.id} requires only its own line`);
    }
    if (i) assert.deepEqual(q.requires, [ROGUE[i - 1].id], `${q.id} follows ${ROGUE[i - 1].id}`);
  }
  // Nothing in the line is left unreachable from the last quest.
  const reached = new Set();
  const walk = (id) => { if (reached.has(id)) return; reached.add(id); questById(id).requires.forEach(walk); };
  walk(ROGUE[ROGUE.length - 1].id);
  assert.equal(reached.size, ROGUE.length);
});

test('the rogue earns what the paladin earns, quest for quest', () => {
  assert.equal(ROGUE.length, PALADIN.length, 'as many quests');
  const sum = (qs, f) => qs.reduce((n, q) => n + f(q), 0);
  assert.equal(sum(ROGUE, (q) => q.points), sum(PALADIN, (q) => q.points), 'as many points');
  const band = (q) => ({ points: q.points, minLevel: q.minLevel || 0, level: q.level, size: q.size, gear: !!q.reward.gear });
  assert.deepEqual(ROGUE.map(band), PALADIN.map(band), 'the same points, levels, sizes and gear at each rung');
  assert.deepEqual(ROGUE.map((q) => q.reward.gold), PALADIN.map((q) => q.reward.gold), 'the same purse at each rung');
  assert.deepEqual(ROGUE.map((q) => q.reward.xp), PALADIN.map((q) => q.reward.xp), 'the same training at each rung');
  // The one piece of gear is a dagger a rogue is trained to hold.
  const prize = ROGUE.filter((q) => q.reward.gear);
  assert.equal(prize.length, 1);
  const dagger = gearById(prize[0].reward.gear);
  assert.ok(dagger, `${prize[0].reward.gear} is in the catalog`);
  assert.equal(dagger.wtype, 'dagger');
  assert.ok((dagger.reqLevel || 0) <= prize[0].level, 'the hunter who earns it can hold it');
});

test('every person and monster the rogue line names exists', () => {
  const npcs = npcIds();
  const catalog = new Set(MONSTERS.map((m) => m.id));
  for (const q of ROGUE) assert.ok(npcs.has(q.giverNpc), `${q.id}: giver ${q.giverNpc}`);
  for (const { q, s } of steps) {
    if (s.kind === 'talk') assert.ok(npcs.has(s.npc), `${q.id} ${s.id}: nobody called ${s.npc}`);
    if (s.kind !== 'kill') continue;
    for (const t of s.types) {
      assert.ok(catalog.has(t), `${q.id} ${s.id}: no catalog monster ${t}`);
      assert.ok(STATS[t], `${q.id} ${s.id}: the server spawns no ${t}`);
      assert.ok(q.level >= (MONSTER_MIN_LEVEL[t] || 1), `${q.id} ${s.id}: ${t} is too much for level ${q.level}`);
    }
  }
  // All three trainers speak in the line, in the order a hunter meets them.
  const first = (npc) => ROGUE.findIndex((q) => q.steps.some((s) => s.npc === npc));
  assert.ok(first('otr_rogue') === 0 && first('otr_rogue') < first('gtr_rogue') && first('gtr_rogue') < first('ftr_rogue'));
});

test('the rogue line only teaches what the class can do', () => {
  const text = steps.flatMap(({ s }) => [s.objective, s.journal, ...(s.lines || []), ...(s.choices || []).flatMap((c) => [c.reply, c.journal])]).filter(Boolean).join('\n');
  const names = CLASSES.rogue.trainer.map((s) => s.name);
  // The skills the line is meant to teach are named, and they are real trainer skills.
  for (const name of ['Stealth', 'Gouge', 'Kidney Shot', 'Evasion', 'Shadowstep']) {
    assert.ok(names.includes(name), `${name} is a rogue trainer skill`);
    assert.ok(text.includes(name), `the line mentions ${name}`);
  }
  // Any capitalised skill another class owns would be a promise the rogue cannot keep.
  for (const cls of ['warrior', 'ranger', 'mage', 'paladin']) {
    for (const s of CLASSES[cls].trainer) {
      if (names.includes(s.name) || !/ /.test(s.name)) continue;
      assert.ok(!text.includes(s.name), `the rogue line does not promise ${cls}'s ${s.name}`);
    }
  }
  assert.match(text, /six seconds/i, 'stealth is taught as six seconds');
  assert.match(text, /twice as hard/, 'a blow from behind is taught as double');
  assert.doesNotMatch(text, /\u2014/, 'no em dashes');
});
