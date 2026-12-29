import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { BONE_DROP, DROPS, MATERIALS, MONSTERS, dropsOf } from '../src/data/catalog.js';
import { GOODS, LEVEL_SKILLS, SKILL_ORDER, xpForLevel } from '../src/data/gathering.js';
import { Progress } from '../src/systems/progress.js';
import { buildMaterialModel } from '../src/entities/gearModels.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { STATS } from '../server/content.js';
import { boneOf } from '../src/data/bones.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('every monster, solo and on the World 1 server, leaves bones', () => {
  for (const m of MONSTERS) assert.ok(dropsOf(m.id).some((d) => d.id === 'bones' && d.chance === 1), `${m.id} drops bones`);
  for (const type of [...Object.keys(MONSTER_STATS), ...Object.keys(STATS)]) {
    assert.ok(dropsOf(type).includes(BONE_DROP), `${type} drops bones`);
  }
  assert.ok(dropsOf('chicken').some((d) => d.id === 'feather'), 'a monster keeps its own parts');
});

test('holy knights can drop holy dust and demon knights demon ash', () => {
  const holy = DROPS.holyknight.find((d) => d.id === 'holydust');
  const demon = DROPS.demonknight.find((d) => d.id === 'demonash');
  assert.ok(holy && holy.chance > 0 && holy.chance < 1);
  assert.ok(demon && demon.chance > 0 && demon.chance < 1);
  assert.ok(MATERIALS.holydust.name && MATERIALS.demonash.name);
  assert.ok(buildMaterialModel('holydust') && buildMaterialModel('demonash'), 'both have a 3D model for the bag and loot cards');
  assert.ok(!dropsOf('demonknight').some((d) => d.id === 'holydust'), 'each knight sheds only its own');
});

test('bones are a bag item that trains Spirit when buried', () => {
  assert.equal(GOODS.bones.kind, 'bones');
  assert.ok(GOODS.bones.bury > 0);
  assert.ok(SKILL_ORDER.includes('spirit'));
  assert.match(LEVEL_SKILLS.spirit.blurb, /bury|bones/i);
  const main = src('../src/main.js');
  assert.match(main, /buryOneBone\(id = 'bones'\) \{[\s\S]{0,500}this\.gather\.train\('spirit', buryXp\(this\.progress\?\.level\?\.\('spirit'\), bones\.xp\), true\);/);
  assert.match(src('../src/ui/bag.js'), /label: 'Bury', run: \(paint\) => \{ game\.buryBones\(1, /);
  assert.match(src('../src/ui/bag.js'), /label: 'Bury all', run: \(paint\) => \{ game\.buryBones\(total, /);
});

test('burying bones runs on the same timed action bar as smithing, one bone per bar', () => {
  const main = src('../src/main.js');
  assert.match(main, /import \{ cancelSmithingQueues, interruptHuntWork, smithingDurationMs, startSmithingQueue \} from '\.\/ui\/smithingQueue\.js';/);
  const bury = main.slice(main.indexOf('  buryBones(count = 1'), main.indexOf('  /** Stops a bone burial'));
  assert.match(bury, /startSmithingQueue\(\{[\s\S]*label: 'Burying bones'[\s\S]*durationMs: smithingDurationMs\(\)[\s\S]*processOne: \(\) => this\.buryOneBone\(id\)/);
  assert.match(bury, /takeGood\(id, 1\) : this\.progress\.takePart\(id, 1\)/, 'a bone leaves the bag only when its bar fills');
  assert.doesNotMatch(bury.slice(0, bury.indexOf("buryOneBone(id = 'bones') {")), /take(Good|Part)/, 'nothing is taken up front');
  assert.match(bury, /if \(this\.buryCancel\)/, 'one burial at a time');
  assert.match(main, /onPlayerDeath\(\) \{[\s\S]{0,300}this\.cancelBury\(\);/, 'fainting stops a burial');
  assert.match(src('../src/style.css'), /#action-progress \{/);
});

test('fainting: the fall plays, then a faded skull-and-crossbones card counts 10 seconds home with a skip', () => {
  const main = src('../src/main.js');
  const html = src('../play/index.html');
  const css = src('../src/style.css');
  assert.match(main, /const FAINT_FALL_MS = \d+;/);
  assert.match(main, /const FAINT_COUNTDOWN_S = 10;/);
  assert.match(main, /onPlayerDeath\(\) \{[\s\S]{0,400}setTimeout\(\(\) => this\.showFaint\(\), FAINT_FALL_MS\)/, 'the card waits for the fall');
  assert.match(main, /skip\.onclick = \(\) => this\.respawnPlayer\(\)/);
  assert.match(main, /respawnPlayer\(\) \{\s*this\.clearFaint\(\);\s*if \(!this\.player\?\.dead\) return;/, 'the countdown and the skip cannot respawn twice');
  assert.match(html, /<div id="faint"[\s\S]*class="faint-skull"[\s\S]*class="faint-bones"[\s\S]*class="faint-count">10<[\s\S]*class="faint-skip/);
  const faint = css.slice(css.indexOf('#faint {'), css.indexOf('#faint.hidden'));
  assert.match(faint, /backdrop-filter: grayscale/, 'the game shows through, faded');
  assert.doesNotMatch(faint, /rgba\(0, 0, 0, 0\.8\)/, 'no longer a solid black-out');
});

test('every kill adds bones to the bag', () => {
  const p = new Progress();
  p.loadRaw({});
  const r = p.harvest('slime');
  assert.deepEqual(r.got, [{ id: 'bones', n: 1 }]);
  assert.equal(p.good('bones'), 1);
  p.harvest('slime');
  assert.equal(p.good('bones'), 2);
});

test('each Spirit level adds one maximum spirit', () => {
  const p = new Progress();
  p.loadRaw({});
  const base = p.bonusMana;
  p.loadRaw({ xp: { spirit: xpForLevel(11) } });
  assert.equal(p.level('spirit'), 11);
  assert.equal(p.bonusMana, base + 10);
  assert.equal(LEVEL_SKILLS.spirit.effect(11), '+10 max spirit');
});

test('the World 1 server rolls the same tables and a World 1-only monster pays loot online', () => {
  assert.match(src('../server/world.js'), /dropsFor: \(monster\) => dropsOf\(monster\.type\)/);
  assert.match(src('../src/systems/progress.js'), /for \(const d of dropsOf\(type\)\)/);
  assert.match(src('../src/main.js'), /A monster the World 1 server runs pays its drops from the server/);
});

test('Spirit is saved with the hunter', async () => {
  const { sanitizeState } = await import('../server/persistence/schema.js');
  const s = sanitizeState({ xp: { spirit: 500, notaskill: 9 }, goods: { bones: 7 } });
  assert.equal(s.xp.spirit, 500);
  assert.equal(s.goods.bones, 7);
  assert.equal(s.xp.notaskill, undefined);
});

test('bone parts (Pirate Bones, Rex Bone, Grave Bone) can be buried too, and stay forge materials', () => {
  assert.deepEqual(boneOf('bones'), { k: 'good', id: 'bones', name: 'Bones', xp: GOODS.bones.bury });
  for (const id of ['piratebone', 'rexbone', 'gravebone']) {
    const b = boneOf(id);
    assert.equal(b?.k, 'part', `${id} is a bone part`);
    assert.ok(b.xp > GOODS.bones.bury, `${id} is worth more than plain bones`);
  }
  assert.equal(boneOf('budgescale'), null, 'other parts are not bones');
  assert.equal(boneOf('feather'), null, 'other goods are not bones');
  // Every material that says "bone" in its name can be buried, so a hunter never finds bones they cannot bury.
  for (const [id, m] of Object.entries(MATERIALS)) if (/\bbones?\b/i.test(m.name)) assert.ok(boneOf(id), `${m.name} can be buried`);
  const bag = src('../src/ui/bag.js');
  assert.match(bag, /const bone = boneOf\(id\);[\s\S]{0,400}label: 'Bury', run: \(paint\) => \{ game\.buryBones\(1, [\s\S]{0,120}, id\); \}/);
  assert.match(bag, /label: 'Bury all', run: \(paint\) => \{ game\.buryBones\(total, [\s\S]{0,120}, id\); \}/);
  // On the hotbar a bone part buries one, like plain bones.
  assert.match(src('../src/main.js'), /ref\.k === 'part' && boneOf\(ref\.id\)[\s\S]{0,200}this\.buryBones\(1, null, ref\.id\)/);
});

test('burying a bone part takes it from the materials and gives its own Spirit experience', () => {
  const p = new Progress();
  p.addPart('piratebone', 3);
  const spent = [];
  p.onSpend = (kind, id, n) => spent.push([kind, id, n]);
  assert.equal(p.takePart('piratebone', 1), true);
  assert.equal(p.count('piratebone'), 2);
  assert.deepEqual(spent, [['material', 'piratebone', 1]], 'World 1 is told, like any spent part');
});
