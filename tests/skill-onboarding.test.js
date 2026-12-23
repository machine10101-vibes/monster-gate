import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { OAK_CLASS_TRAINERS, trainerHint } from '../src/data/classTrainers.js';
import { nextPointLevel } from '../src/data/talents.js';
import { SKILL_SLOTS, slotFallback, slotLabel, usesFury } from '../src/data/skillSlots.js';
import { CLASS_LIST, trainerSkills } from '../src/data/skills.js';
import { OAK_TRAINER_CAMPS } from '../src/world/trainerCamps.js';
import { Journal } from '../src/systems/journal.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function progressWith() {
  return { data: { journal: null }, level: 1, classId: 'ranger', save() {}, good() { return 0; }, takeGood() { return true; } };
}

test('the tracker shows the main story before the Hunter Kit errands', () => {
  const j = new Journal(progressWith());
  j.openAvailable();
  j.start('kit-pickaxe');
  j.start('restless');
  assert.equal(j.status('kit-pickaxe'), 'active');
  assert.equal(j.status('restless'), 'active');
  assert.equal(j.tracker(null).questId, 'restless');
});

test('accepting a quest from its giver puts it on the tracker, and TRACK QUEST still picks another', () => {
  const j = new Journal(progressWith());
  j.openAvailable();
  j.start('kit-pickaxe');
  j.start('restless');
  assert.equal(j.track('kit-pickaxe'), true);
  assert.equal(j.tracker(null).questId, 'kit-pickaxe');
  j.completeStep('restless');
  assert.equal(j.trackedQuest(), 'restless');
  assert.equal(j.tracker(null).questId, 'restless');
  assert.notEqual(j.tracker(null).text, 'Speak with Mira at the Hunter Guild');
  assert.equal(j.track('kit-pickaxe'), true);
  assert.equal(j.tracker(null).questId, 'kit-pickaxe');
});

test('a Ranger or Rogue has no Spirit Bolt or Fury on empty slots; other classes keep theirs', () => {
  for (const cls of ['ranger', 'rogue']) {
    for (let i = 0; i < SKILL_SLOTS.length; i++) {
      assert.equal(slotFallback(i, cls), null);
      assert.equal(slotLabel(i, cls), 'Empty');
    }
  }
  assert.equal(slotLabel(0, 'warrior'), 'Spirit Bolt');
  assert.equal(slotLabel(2, 'warrior'), 'Fury');
  assert.equal(slotLabel(1, 'warrior'), 'Empty');
});

test('the Talent Tree, Skill Book, hotbar and cast all read the same slot labels', () => {
  const tree = src('src/ui/skilltree.js');
  const book = src('src/ui/spellbook.js');
  assert.doesNotMatch(tree, /BU(BB|DD)LE_EMPTY|'Spirit Bolt', 'Empty', 'Fury'/);
  assert.match(tree, /slotLabel\(i, game\.progress\.classId\)/);
  assert.match(book, /slotLabel\(i, pr\.classId\)/);
  assert.match(src('src/ui/hud.js'), /slotFallback/);
  assert.match(src('src/main.js'), /slotFallback\(i, this\.progress\.classId\)/);
});

test('every class trainer named in the hint matches the NPC and the camp', () => {
  for (const cls of CLASS_LIST) {
    const t = OAK_CLASS_TRAINERS[cls.id];
    assert.ok(t, cls.id);
    const line = src('src/entities/ambient.js').split('\n').find((l) => l.includes(`id: '${t.npc}'`)) || '';
    assert.ok(line.includes(`name: '${t.name}'`), t.name);
    assert.ok(line.includes(`title: '${t.title}'`), t.title);
    assert.ok(line.includes(`trainerClass: '${cls.id}'`), cls.id);
    assert.equal(OAK_TRAINER_CAMPS.find((c) => c.id === t.npc)?.where, t.where);
  }
});

test('new Rangers are told Wren Halloway teaches Call Pet, and when their next point comes', () => {
  const first = trainerSkills('ranger')[0];
  assert.equal(first.id, 'callwolf');
  const hint = trainerHint('ranger', first);
  assert.match(hint, /Wren Halloway/);
  assert.match(hint, /west of Oakhollow/);
  assert.match(hint, /Call Pet, costs 13 gold at level 1/);
  assert.equal(trainerHint(null), null);
  assert.equal(nextPointLevel(1), 2);
  assert.equal(nextPointLevel(7), 8);
  const tree = src('src/ui/skilltree.js');
  assert.match(tree, /2 starting/);
  assert.match(tree, /next point at Hunter level/);
  assert.match(tree, /trainerLine\(pr\)/);
  assert.match(src('src/ui/spellbook.js'), /trainerHint\(pr\.classId/);
});

test('the reload banner sits at the top, clear of the hotbar and stamina bar', () => {
  const css = src('src/style.css');
  const rule = css.slice(css.indexOf('#build-reload {'), css.indexOf('}', css.indexOf('#build-reload {')));
  assert.match(rule, /top: calc\(12px/);
  assert.doesNotMatch(rule, /bottom:/);
});

test('only Warriors (and classless hunters) have the Fury bar and the empty-slot Fury cast', () => {
  for (const cls of CLASS_LIST) assert.equal(usesFury(cls.id), cls.resource === 'fury', cls.id);
  assert.equal(usesFury(null), true);
  for (const cls of ['mage', 'paladin']) {
    assert.equal(slotLabel(0, cls), 'Spirit Bolt');
    assert.equal(slotFallback(2, cls), null);
    assert.equal(slotLabel(2, cls), 'Empty');
  }
  assert.equal(slotLabel(2, 'warrior'), 'Fury');
  assert.equal(slotLabel(2, null), 'Fury');
  const hud = src('src/ui/hud.js');
  assert.match(hud, /const showFury = usesFury\(kit\)/);
  assert.match(hud, /fury\.hidden = !showFury/);
  assert.match(hud, /\.\.\.\(showFury \? \[\['fury', player\.fury, 100\]\] : \[\]\)/);
  assert.match(src('src/ui/hunterHud.css'), /\.hunter-meter\[hidden\] \{ display: none; \}/);
  assert.doesNotMatch(src('src/ui/spellbook.js'), /an empty 3 is Fury\./);
});

test('the title screen controls offer no class skill (Z Spirit Bolt, V Fury): not every class has them', () => {
  const html = src('play/index.html');
  const how = html.slice(html.indexOf('<div class="how">'), html.indexOf('</div>', html.indexOf('<div class="how">')));
  assert.match(how, /<kbd>WASD<\/kbd> Move/);
  assert.match(how, /<kbd>F<\/kbd> Talk/);
  assert.doesNotMatch(how, /<kbd>[ZV]<\/kbd>|Fury|Spirit Bolt/);
});

